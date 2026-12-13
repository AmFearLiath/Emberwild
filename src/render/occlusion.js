// Occluder see-through (isometric visibility, Brief #21): buildings, trees, cliffs and walls between the camera
// and the hero are dissolved in a soft dithered circle around the hero on screen, and anything very close to the
// camera (a bell tower the camera has drifted into) is dissolved entirely. Pure fragment work: occluder materials
// get a small onBeforeCompile patch that reads shared uniforms, so InstancedMesh / merged chunk meshes need no
// per-object bookkeeping. Shadow maps use their own depth materials, so shadows stay intact.
//
// API: G.occlusion.update(realDt) (camera order), cutoutMaterial(mat) → patched clone (cached per source),
// patchCutout(mat) (in place, for shared procedural materials), CUT_UNIFORMS (debug / tests).
import * as THREE from 'three';
import { G } from '../core/G.js';

export const CUT_UNIFORMS = {
  uCutOn: { value: 0 },                        // 0..1 overall strength (eases in / out with the game state)
  uCutCenter: { value: new THREE.Vector2() },  // hero chest, drawing-buffer pixels (gl_FragCoord space)
  uCutRadius: { value: 150 },                  // circle radius in pixels
  uCutDepth: { value: 20 },                    // hero view depth (m)
  uCutNear: { value: 0 },                      // fragments nearer to the camera than this dissolve (m)
  uCutMinY: { value: 0.35 },                   // never dissolve below this world height (keeps footings grounded)
  uCutGhost: { value: 0.86 },                  // max dissolve inside the circle (<1 leaves a faint stipple ghost)
};

const VERT_HEAD = 'varying float vCutView;\nvarying float vCutY;\n';
const VERT_BODY = /* glsl */`
  {
    vec4 cutW = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      cutW = batchingMatrix * cutW;
    #endif
    #ifdef USE_INSTANCING
      cutW = instanceMatrix * cutW;
    #endif
    cutW = modelMatrix * cutW;
    vCutY = cutW.y;
    vCutView = -mvPosition.z;
  }`;
const FRAG_HEAD = /* glsl */`
  varying float vCutView;
  varying float vCutY;
  uniform float uCutOn, uCutRadius, uCutDepth, uCutNear, uCutMinY, uCutGhost;
  uniform vec2 uCutCenter;
  float cutBayer4(vec2 p) {
    vec2 q = mod(floor(p), 4.0);
    float a = mod(q.x, 2.0), b = mod(q.y, 2.0), c = floor(q.x * 0.5), d = floor(q.y * 0.5);
    // 4x4 ordered dither threshold in (0,1)
    float v = 8.0 * mod(a + b, 2.0) + 4.0 * b + 2.0 * mod(c + d, 2.0) + d;
    return (v + 0.5) / 16.0;
  }
`;
const FRAG_BODY = /* glsl */`
  if (uCutOn > 0.001) {
    float cutR = length(gl_FragCoord.xy - uCutCenter);
    float cutCirc = 1.0 - smoothstep(uCutRadius * 0.62, uCutRadius, cutR);
    float cutFront = smoothstep(0.35, 1.25, uCutDepth - vCutView);
    float cutHigh = smoothstep(uCutMinY, uCutMinY + 0.45, vCutY);
    float cutK = cutCirc * cutFront * cutHigh * uCutGhost;
    cutK = max(cutK, 1.0 - smoothstep(uCutNear, uCutNear + 1.5, vCutView));
    if (cutK * uCutOn > cutBayer4(gl_FragCoord.xy)) discard;
  }
`;

/** Patch a material in place (idempotent). Works for MeshStandard / Physical / Lambert / Basic materials. */
export function patchCutout(mat) {
  if (!mat || mat.userData.cutout || cutoutDisabled()) return mat;
  mat.userData.cutout = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    for (const k of Object.keys(CUT_UNIFORMS)) sh.uniforms[k] = CUT_UNIFORMS[k];
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FRAG_BODY);
  };
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = () => 'cutout1|' + (prev ? (prevKey ? prevKey() : prev.toString()) : '');
  mat.needsUpdate = true;
  return mat;
}

/** `?cutout=0` turns the see-through off entirely (perf comparisons / debugging). */
const cutoutDisabled = () => !!(G.params && G.params.get('cutout') === '0');

const _clones = new WeakMap();
/** Patched clone of a (shared GLB) material, cached per source so all occluder pieces share it. */
export function cutoutMaterial(mat) {
  if (!mat || mat.userData.cutout || cutoutDisabled()) return mat;
  let c = _clones.get(mat);
  if (!c) {
    c = mat.clone();
    c.name = (mat.name || 'mat') + '_cut';
    // clone() übernimmt eigene Shader-Zusätze nicht (Rinde, Fels: render/foliage.js)
    if (Object.hasOwn(mat, 'onBeforeCompile')) { c.onBeforeCompile = mat.onBeforeCompile; c.customProgramCacheKey = mat.customProgramCacheKey; }
    patchCutout(c);
    _clones.set(mat, c);
  }
  return c;
}

const _v = new THREE.Vector3();
const _f = new THREE.Vector3();
const _size = new THREE.Vector2();

export class OcclusionCutout {
  constructor() { this.enabled = true; this.strength = 0; }

  /** Per frame after the camera moved (real time). */
  update(realDt) {
    const U = CUT_UNIFORMS, cam = G.camera, p = G.player;
    const active = this.enabled && p && p.group && p.group.visible && G.cam && G.cam.mode === 'follow'
      && (G.state === 'playing' || G.state === 'paused' || G.state === 'dead');
    const k = 1 - Math.exp(-Math.min(realDt, 0.1) * 7);
    this.strength += ((active ? 1 : 0) - this.strength) * k;
    if (!active && this.strength < 0.01) this.strength = 0;
    U.uCutOn.value = this.strength;
    if (!p || this.strength <= 0) return;
    cam.updateMatrixWorld();
    // hero chest: view depth + screen position in drawing-buffer pixels
    _v.set(p.pos.x, (p.pos.y || 0) + 1.05, p.pos.z);
    cam.getWorldDirection(_f);
    const depth = _f.dot(_v.clone().sub(cam.position));
    U.uCutDepth.value = depth;
    G.renderer.getDrawingBufferSize(_size);
    _v.project(cam);
    U.uCutCenter.value.set((_v.x * 0.5 + 0.5) * _size.x, (_v.y * 0.5 + 0.5) * _size.y);
    const pxPerM = (_size.y * 0.5) / Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5) / Math.max(1, depth);
    U.uCutRadius.value = 1.75 * pxPerM;
    // the camera sits ~distance away from the hero: everything within ~30 % of that is far above the play
    // space (a bell tower or nave roof the camera has slid into, tall tree crowns) and only blocks the view
    U.uCutNear.value = THREE.MathUtils.clamp((G.cam.distance || 22) * 0.3, 4.5, 8.5);
  }
}
