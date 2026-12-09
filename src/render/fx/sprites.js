// Immediate-mode instanced billboard sprites from the procedural sprite atlas (stun stars, fear glyph, glints,
// weaken chevrons, shock glyph). Users push() every frame; flush() uploads once (one draw call, premultiplied blend:
// per-sprite `add` 0 = normal alpha, 1 = additive glow).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, fxBudget, quadGeometry, dynAttr, uploadRange, premultipliedBlend } from './common.js';
import { makeSpriteAtlas, SPRITE_COLS, SPRITE_ROWS } from './textures.js';

const CAP = 480;

const VERT = /* glsl */`
  attribute vec4 iPos;     // xyz, size
  attribute vec4 iParams;  // rotation, cell, additive, unused
  attribute vec4 iColor;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vAdd;
  ${FOG_VERT}
  void main() {
    vec4 mv = modelViewMatrix * vec4(iPos.xyz, 1.0);
    float c = cos(iParams.x), s = sin(iParams.x);
    vec2 p = position.xy;
    mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y) * iPos.w;
    gl_Position = projectionMatrix * mv;
    float cell = iParams.y;
    float cx = mod(cell, ${SPRITE_COLS.toFixed(1)}), cy = floor(cell / ${SPRITE_COLS.toFixed(1)});
    vUv = vec2((cx + uv.x) / ${SPRITE_COLS.toFixed(1)}, 1.0 - (cy + 1.0 - uv.y) / ${SPRITE_ROWS.toFixed(1)});
    vColor = iColor;
    vAdd = iParams.z;
    vFog = fxFog(-mv.z);
  }`;

const FRAG = /* glsl */`
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vAdd;
  ${FOG_FRAG}
  void main() {
    vec4 t = texture2D(uMap, vUv);
    float a = t.a * vColor.a;
    if (a < 0.003) discard;
    // atlas is uploaded premultiplied (clean filtered edges): t.rgb already carries t.a
    vec3 c = t.rgb * vColor.rgb * vColor.a * (1.0 - vFog * 0.6);
    gl_FragColor = vec4(c, a * (1.0 - vAdd));
  }`;

export class SpriteSystem {
  constructor() {
    this.count = 0;
  }

  init() {
    const geo = quadGeometry();
    this.aPos = dynAttr(CAP, 4); this.aPar = dynAttr(CAP, 4); this.aCol = dynAttr(CAP, 4);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iParams', this.aPar); geo.setAttribute('iColor', this.aCol);
    geo.instanceCount = 0;
    this.geo = geo;
    this.attrs = [this.aPos, this.aPar, this.aCol];
    this.P = this.aPos.array; this.Q = this.aPar.array; this.C = this.aCol.array;
    const mat = premultipliedBlend(new THREE.ShaderMaterial({
      uniforms: { uMap: { value: makeSpriteAtlas() }, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    }));
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 14;
    this.mesh.name = 'sprites';
    G.scene.add(this.mesh);
  }

  /**
   * Reserve one sprite slot for this frame → index (or -1). Hot callers write P/Q/C directly at index*4:
   * P = [x, y, z, size], Q = [rotation, atlas cell, additive 0..1, 0], C = [r, g, b, alpha] (no boxed-double calls).
   */
  alloc() {
    if (!this.geo || this.count >= Math.min(CAP, fxBudget().sprites)) return -1;
    return this.count++;
  }

  /** Queue one sprite for this frame. color = linear THREE.Color-like {r,g,b}; add 0..1 (additive share). */
  push(x, y, z, size, rot, cell, r, g, b, a, add = 0) {
    if (!this.geo || this.count >= Math.min(CAP, fxBudget().sprites)) return;
    const i = this.count++, o = i * 4;
    const P = this.aPos.array, Q = this.aPar.array, C = this.aCol.array;
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = size;
    Q[o] = rot; Q[o + 1] = cell; Q[o + 2] = add; Q[o + 3] = 0;
    C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = a;
  }

  flush() {
    if (!this.geo) return;
    this.geo.instanceCount = this.count;
    uploadRange(this.attrs, this.count);
    this.count = 0;
  }
}
