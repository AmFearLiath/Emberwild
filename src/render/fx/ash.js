// Ash in the air: one GPU-animated Points volume that wraps around the camera focus, with wind
// drift, flutter and per-preset density. A second additive volume does rising embers (Hollow/town).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG } from './common.js';

const MAX = 9000;

const VERT = /* glsl */`
  uniform float uTime, uFall, uSize, uScale, uFlutter;
  uniform vec3 uCenter, uBox, uWind;
  attribute vec4 aRand;   // size, flutter freq, phase1, phase2
  varying float vAlpha;
  varying float vRot;
  ${FOG_VERT}
  void main() {
    vec3 p = position * uBox;
    float t = uTime;
    p += uWind * t * (0.7 + aRand.x * 0.6);
    p.y -= uFall * t * (0.55 + aRand.x * 0.9);
    p.x += sin(t * aRand.y + aRand.z * 6.283) * uFlutter;
    p.z += cos(t * aRand.y * 0.83 + aRand.w * 6.283) * uFlutter;
    p.y += sin(t * aRand.y * 1.3 + aRand.w * 6.283) * uFlutter * 0.35;
    vec3 origin = uCenter - uBox * 0.5;
    vec3 rel = mod(p - origin, uBox);
    p = rel + origin;
    // fade at the wrap edges so particles never pop
    vec3 e = min(rel, uBox - rel) / (uBox * 0.12);
    float edge = clamp(min(min(e.x, e.y), e.z), 0.0, 1.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = -mv.z;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uSize * (0.5 + aRand.x) * uScale / max(depth, 0.5), 1.0, 48.0);
    float nearFade = smoothstep(3.0, 9.0, depth);
    vAlpha = edge * nearFade;
    vRot = aRand.z * 6.283 + t * (aRand.y - 1.2);
    vFog = fxFog(depth) * 0.85;
  }`;

const FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uAdditive;
  varying float vAlpha;
  varying float vRot;
  ${FOG_FRAG}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float cs = cos(vRot), sn = sin(vRot);
    c = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y);
    c.y *= 1.8;                       // flake: flattened ellipse
    float d = length(c) * 2.0;
    float a = smoothstep(1.0, 0.25, d) * vAlpha * uOpacity;
    if (a < 0.004) discard;
    if (uAdditive > 0.5) gl_FragColor = vec4(uColor * (1.0 - vFog), a);
    else gl_FragColor = vec4(mix(uColor, uFogColor, vFog), a);
  }`;

function makeVolume(additive, seed) {
  const pos = new Float32Array(MAX * 3);
  const rnd = new Float32Array(MAX * 4);
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < MAX; i++) {
    pos[i * 3] = r(); pos[i * 3 + 1] = r(); pos[i * 3 + 2] = r();
    rnd[i * 4] = r(); rnd[i * 4 + 1] = 0.4 + r() * 1.4; rnd[i * 4 + 2] = r(); rnd[i * 4 + 3] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));
  geo.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity,
      uFall: { value: 0.6 }, uSize: { value: 2.2 }, uScale: { value: 400 }, uFlutter: { value: 0.6 },
      uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(64, 26, 64) },
      uWind: { value: new THREE.Vector3(0.9, 0, 0.35) },
      uColor: { value: new THREE.Color(0x9a978f) }, uOpacity: { value: 0.75 }, uAdditive: { value: additive ? 1 : 0 },
    },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  return pts;
}

export class AshSystem {
  constructor() {
    this.ash = makeVolume(false, 12345);
    this.ash.name = 'ashVolume';
    this.embers = makeVolume(true, 777);
    this.embers.name = 'emberVolume';
    this.embers.material.uniforms.uColor.value.set(0xff7a2a).multiplyScalar(4);
    this.embers.material.uniforms.uFall.value = -0.8; // rise
    this.embers.material.uniforms.uSize.value = 1.0;
    this.budget = 3600;
    this.params = { density: 1, emberDensity: 0 };
  }

  init(budget) {
    G.scene.add(this.ash, this.embers);
    this.budget = budget;
    this._applyCounts();
  }

  setBudget(b) { this.budget = b; this._applyCounts(); }

  /**
   * Configure the ambient particles for an area.
   * {density 0..2, color, opacity, wind:[x,y,z], fall, size, emberDensity 0..1, emberColor}
   */
  set(p = {}) {
    Object.assign(this.params, p);
    const u = this.ash.material.uniforms;
    if (p.color !== undefined) u.uColor.value.set(p.color);
    if (p.opacity !== undefined) u.uOpacity.value = p.opacity;
    if (p.wind) { u.uWind.value.set(p.wind[0], p.wind[1], p.wind[2]); this.embers.material.uniforms.uWind.value.set(p.wind[0] * 0.5, 0, p.wind[2] * 0.5); }
    if (p.fall !== undefined) u.uFall.value = p.fall;
    if (p.size !== undefined) u.uSize.value = p.size;
    if (p.flutter !== undefined) u.uFlutter.value = p.flutter;
    if (p.emberColor !== undefined) this.embers.material.uniforms.uColor.value.set(p.emberColor).multiplyScalar(4);
    this._applyCounts();
  }

  _applyCounts() {
    const n = Math.min(MAX, Math.round(this.budget * (this.params.density ?? 1)));
    this.ash.geometry.setDrawRange(0, n);
    this.ash.visible = n > 0;
    const m = Math.min(MAX, Math.round(this.budget * 0.25 * (this.params.emberDensity ?? 0)));
    this.embers.geometry.setDrawRange(0, m);
    this.embers.visible = m > 0;
  }

  /** dt freezes with hit stop / pause during play; menus use real time so the title scene drifts. */
  update(dt, realDt) {
    const step = G.state === 'menu' || G.state === 'create' || G.state === 'loading' ? realDt : dt;
    this.ash.material.uniforms.uTime.value += step;
    this.embers.material.uniforms.uTime.value += step;
    const cam = G.camera;
    const focus = G.cam ? G.cam.focus : cam.position;
    // centre between focus and camera so both the ground and the lens area get flakes
    const cx = (focus.x * 2 + cam.position.x) / 3, cz = (focus.z * 2 + cam.position.z) / 3;
    const h = G.renderer.domElement.height;
    const scale = h / (2 * Math.tan((cam.fov * Math.PI) / 360));
    for (const v of [this.ash, this.embers]) {
      const u = v.material.uniforms;
      u.uCenter.value.set(cx, 11, cz);
      u.uScale.value = scale * 0.05;
    }
  }
}
