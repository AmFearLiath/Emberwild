// Ground patches (burning ground, frost fields, poison pools, water, lava): instanced soft-edged animated discs
// (one draw call, premultiplied blend so they can char/darken AND glow) + per-patch emitters (flames, embers,
// bubbles, mist, sparkles), flame billboards for fire, and a LightPool light. Handle {set, extend, remove, alive}.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, NOISE_GLSL, fxBudget, dynAttr, uploadRange, premultipliedBlend } from './common.js';
import { groundY } from '../../world/ground.js';

const CAP = 48;
export const PATCH_KINDS = { fire: 0, frost: 1, poison: 2, water: 3, lava: 4 };

const VERT = /* glsl */`
  attribute vec4 iA;   // x, z, radius, kind
  attribute vec4 iB;   // alpha, seed, intensity, Bodenhöhe
  varying vec2 vP;
  varying vec4 vA;
  varying vec4 vB;
  ${FOG_VERT}
  void main() {
    vec3 wp = vec3(iA.x + position.x * iA.z, iB.w + 0.03 + iA.w * 0.002, iA.y + position.z * iA.z);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;
    vP = position.xz;
    vA = iA; vB = iB;
    vFog = fxFog(-mv.z);
  }`;

const FRAG = /* glsl */`
  uniform float uTime;
  varying vec2 vP;
  varying vec4 vA;
  varying vec4 vB;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  void main() {
    vec2 p = vP;
    float r = vA.z, seed = vB.y, t = uTime + seed * 31.0;
    vec2 wp = p * r + seed * 13.0;
    float ang = atan(p.y, p.x);
    float en = fxNoise(vec2(ang * 1.9 + seed * 7.0, seed * 3.0)) * 0.6 + fxNoise(vec2(ang * 4.3 - seed, seed)) * 0.4 - 0.5;
    float d = length(p) + en * 0.26;
    float mask = smoothstep(1.0, 0.74, d);
    if (mask <= 0.001) discard;
    int k = int(vA.w + 0.5);
    vec3 col; float a;
    if (k == 0) {            // fire: charred ground + crawling flame glow
      float n = fxFbm(wp * 1.25 + vec2(0.0, -t * 0.9));
      float n2 = fxFbm(wp * 2.7 - vec2(t * 0.45, t * 1.35));
      float f = smoothstep(0.5, 0.85, n * 0.62 + n2 * 0.48) * smoothstep(1.02, 0.45, d);
      vec2 sg = wp * 5.0; vec2 sid = floor(sg); float sh = fxHash(sid + 3.7);
      float speck = step(0.86, sh) * smoothstep(0.22, 0.02, length(fract(sg) - 0.5)) * (0.55 + 0.45 * sin(t * 5.0 + sh * 40.0));
      a = 0.7 * mask;
      col = vec3(0.015, 0.008, 0.004) * a + (vec3(0.95, 0.2, 0.03) * f + vec3(0.8, 0.38, 0.08) * f * f * f) * mask;
      col += vec3(0.35, 0.08, 0.01) * smoothstep(0.95, 0.55, d) * mask * 0.3 + vec3(1.4, 0.45, 0.08) * speck * mask;
    } else if (k == 1) {     // frost: icy sheen, crystalline facets, twinkles
      vec2 v = fxVoronoi(wp * 1.5, 0.0);
      float facet = smoothstep(0.07, 0.0, v.y);
      float tw = pow(fxHash(floor(wp * 5.0) + floor(t * 2.3)), 40.0);
      float sheen = fxFbm(wp * 0.7 + t * 0.05);
      a = 0.4 * mask;
      col = vec3(0.42, 0.6, 0.78) * a * (0.6 + sheen * 0.45) + vec3(0.4, 0.7, 1.1) * facet * mask * 0.32 + vec3(1.4, 1.8, 2.2) * tw * mask;
    } else if (k == 2) {     // poison: toxic pool, crawling blobs, popping bubble rings
      float n = fxFbm(wp * 1.2 + vec2(t * 0.15, -t * 0.1));
      float blobs = smoothstep(0.48, 0.78, n);
      vec2 g = wp * 1.7; vec2 cell = floor(g); vec2 fr = fract(g) - 0.5;
      float h = fxHash(cell); float ph = fract(t * (0.35 + h * 0.6) + h * 7.0);
      float bub = smoothstep(0.06, 0.0, abs(length(fr) - ph * 0.42)) * (1.0 - ph) * step(0.5, h);
      a = 0.62 * mask;   // murky bile, darker than the ground's highlights (a saturated green disc read off-palette)
      col = vec3(0.035, 0.06, 0.012) * a + vec3(0.17, 0.3, 0.05) * blobs * mask * 0.5 + vec3(0.3, 0.42, 0.12) * bub * mask * 0.4;
    } else if (k == 3) {     // water: dark wet sheet + expanding ripples
      a = 0.5 * mask;
      float rip = 0.0;
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 c = vec2(fxHash(vec2(seed, fi)), fxHash(vec2(fi, seed + 3.0))) * 1.2 - 0.6;
        float ph = fract(t * 0.45 + fi * 0.27);
        rip += smoothstep(0.045, 0.0, abs(length(p - c) - ph * 0.85)) * (1.0 - ph);
      }
      float sheen = fxFbm(wp * 0.9 + vec2(t * 0.08, 0.0));
      col = vec3(0.02, 0.035, 0.05) * a + vec3(0.32, 0.46, 0.56) * (rip * 0.7 + smoothstep(0.62, 0.8, sheen) * 0.25) * mask;
    } else {                 // lava: dark crust plates, molten cracks, slow glow
      vec2 v = fxVoronoi(wp * 1.05 + vec2(t * 0.04, 0.0), t * 0.25);
      float crack = smoothstep(0.17, 0.0, v.y);
      float glow = fxFbm(wp * 0.8 + t * 0.18);
      a = 0.9 * mask;
      col = vec3(0.06, 0.02, 0.012) * (0.5 + glow) * a + vec3(1.9, 0.55, 0.09) * crack * mask + vec3(0.9, 0.2, 0.03) * glow * mask * 0.4;
    }
    float al = vB.x;
    col *= vB.z * (1.0 - vFog * 0.85);
    gl_FragColor = vec4(col * al, a * al);
  }`;

const FX_BY_KIND = {
  fire: { emit: [['patch_flame', 5], ['ember', 3], ['smoke', 0.8]], light: [0xff7a2a, 8, 0.35], flames: false },
  lava: { emit: [['lava_bubble', 2], ['ember', 3], ['smoke', 0.8]], light: [0xff6020, 14, 0.15], flames: false },
  poison: { emit: [['poison_bubble', 4], ['poison_mist', 1.5]], light: [0x7aa838, 2.5, 0.1], flames: false },
  frost: { emit: [['frost_mist', 1.4], ['frost_sparkle', 3]], light: [0x9fdcff, 4, 0], flames: false },
  water: { emit: [], light: null, flames: false },
};

class PatchHandle {
  constructor(sys, p) { this.sys = sys; this.p = p; this.gen = p.gen; }
  get alive() { return this.p.active && this.p.gen === this.gen && !this.p.dying; }
  /** Move / resize: {x, z, r}. */
  set({ x, z, r } = {}) {
    if (!this.alive) return this;
    const p = this.p;
    if (x !== undefined) p.x = x;
    if (z !== undefined) p.z = z;
    if (r !== undefined) p.r = r;
    this.sys._place(p);
    return this;
  }
  /** Add seconds to the remaining lifetime. */
  extend(s) { if (this.alive) this.p.dur += s; return this; }
  /** Fade out now. */
  remove() { if (this.alive) this.sys._kill(this.p); }
}

export class PatchSystem {
  constructor() {
    this.items = [];
    for (let i = 0; i < CAP; i++) this.items.push({ active: false, dying: false, gen: 0, kind: 'fire', x: 0, z: 0, r: 1, t: 0, dur: 5, fade: 0, seed: 0, emitters: [], light: null, flames: [] });
    this.fx = null;
    this.flamesUsed = 0;
  }

  init() {
    const base = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    this.aA = dynAttr(CAP, 4); this.aB = dynAttr(CAP, 4);
    geo.setAttribute('iA', this.aA); geo.setAttribute('iB', this.aB);
    geo.instanceCount = 0;
    this.geo = geo;
    this.attrs = [this.aA, this.aB];
    const mat = premultipliedBlend(new THREE.ShaderMaterial({
      uniforms: { uTime: FX_UNIFORMS.uTime, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    }));
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.name = 'groundPatches';
    G.scene.add(this.mesh);
  }

  /**
   * Animated ground patch. kind: fire|frost|poison|water|lava. dur s (0 = until removed). opts: {intensity, light
   * (bool), particles (bool)}. Returns a handle {set({x, z, r}), extend(s), remove(), alive} (or null).
   */
  add(kind, x, z, r = 2, dur = 5, opts = {}) {
    if (!this.geo) return null;
    const cap = Math.min(CAP, fxBudget().patches);
    let p = null, oldest = null;
    for (let i = 0; i < cap; i++) {
      const it = this.items[i];
      if (!it.active) { p = it; break; }
      if (!oldest || (it.dur > 0 && it.t / it.dur > oldest.t / Math.max(0.01, oldest.dur))) oldest = it;
    }
    if (!p) { if (!oldest) return null; this._release(oldest); p = oldest; }
    p.active = true; p.dying = false; p.gen++;
    p.kind = PATCH_KINDS[kind] !== undefined ? kind : 'fire';
    p.x = x; p.z = z; p.r = r; p.t = 0; p.dur = dur; p.fade = 0; p.seed = Math.random();
    p.intensity = opts.intensity ?? 1;
    const def = FX_BY_KIND[p.kind];
    const fx = this.fx;
    const area = Math.max(0.5, r * r * 0.35);
    if (fx && opts.particles !== false) {
      for (const [preset, rate] of def.emit) {
        const h = fx.emitters.add(preset, x, 0.05, z, { rate: rate * area, radius: r * 0.8 });
        if (h) p.emitters.push(h);
      }
    }
    if (def.light && G.lights && opts.light !== false) {
      const [c, inten, flick] = def.light;
      p.light = G.lights.add({ x, y: 0.9, z, color: c, intensity: 0.01, distance: r * 2.2 + 3, flicker: flick, priority: 1.5 });
      p.lightPeak = inten * Math.min(1.6, 0.6 + r * 0.25) * p.intensity;
    }
    if (def.flames && fx) {
      const n = r < 1.2 ? 0 : Math.min(3, Math.round(r * 0.8));
      const budget = fxBudget().patchFlames;
      for (let i = 0; i < n && this.flamesUsed < budget; i++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r * 0.55;
        const f = fx.flames.add(x + Math.cos(a) * d, groundY(x, z), z + Math.sin(a) * d, { scale: 0.65 + Math.random() * 0.3, intensity: 0 });
        if (f) { p.flames.push(f); this.flamesUsed++; }
      }
    }
    this._place(p);
    return new PatchHandle(this, p);
  }

  _place(p) {
    const i = this.items.indexOf(p), o = i * 4;
    const A = this.aA.array;
    A[o] = p.x; A[o + 1] = p.z; A[o + 2] = p.r; A[o + 3] = PATCH_KINDS[p.kind];
    this.aB.array[o + 3] = groundY(p.x, p.z);
    for (const e of p.emitters) { e.set(p.x, 0.05, p.z); e.setRadius(p.r * 0.8); }
    if (p.light) p.light.set({ x: p.x, z: p.z, distance: p.r * 2.2 + 3 });
  }

  _kill(p) { if (!p.dying) { p.dying = true; p.fade = 0; } }

  _release(p) {
    for (const e of p.emitters) e.remove();
    p.emitters.length = 0;
    if (p.light) { p.light.remove(); p.light = null; }
    for (const f of p.flames) { f.remove(); this.flamesUsed--; }
    p.flames.length = 0;
    p.active = false; p.dying = false;
    const i = this.items.indexOf(p);
    this.aB.array[i * 4] = 0;
  }

  update(dt) {
    if (!this.geo) return;
    let hi = 0;
    const A = this.aA.array, B = this.aB.array;
    for (let i = 0; i < CAP; i++) {
      const p = this.items[i];
      if (!p.active) { B[i * 4] = 0; continue; }
      p.t += dt;
      if (!p.dying && p.dur > 0 && p.t >= p.dur) this._kill(p);
      let alpha = Math.min(1, p.t / 0.3);
      if (p.dying) {
        p.fade += dt;
        alpha *= Math.max(0, 1 - p.fade / 0.6);
        if (p.fade === dt) for (const e of p.emitters) e.setRate(0);
        if (p.fade >= 0.6) { this._release(p); continue; }
      }
      const grow = 0.6 + 0.4 * (1 - Math.pow(1 - Math.min(1, p.t / 0.3), 3));
      A[i * 4 + 2] = p.r * grow;
      B[i * 4] = alpha; B[i * 4 + 1] = p.seed; B[i * 4 + 2] = p.intensity;
      if (p.light) p.light.src.intensity = p.lightPeak * alpha;
      for (let f = 0; f < p.flames.length; f++) p.flames[f].setIntensity(alpha * 0.9 * (0.85 + 0.15 * Math.sin(p.t * 7 + f)));
      hi = i + 1;
    }
    this.geo.instanceCount = hi;
    uploadRange(this.attrs, hi);
  }

  clear() { for (const p of this.items) if (p.active) this._release(p); if (this.geo) this.geo.instanceCount = 0; }

  get live() { let n = 0; for (const p of this.items) if (p.active) n++; return n; }
}
