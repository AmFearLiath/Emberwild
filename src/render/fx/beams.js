// Vertical light beams (loot rarity beams, waypoints, portals, level-up columns) + ground glow disc. Pooled.
// Rarity styles (opts.rarity): magic = subtle blue glint (short faint beam + twinkling star), rare = yellow beam,
// legendary = tall orange beam with a pulsing core, travelling pulses, ground ring + rising embers, unique = ornate
// gold beam with twin helix strands, rune ring + sparkles. Default (no rarity) = the pass-1 beam.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG } from './common.js';
import { groundY } from '../../world/ground.js';

const BEAM_GEO = new THREE.CylinderGeometry(0.16, 0.3, 1, 14, 1, true).translate(0, 0.5, 0);
const CORE_GEO = new THREE.CylinderGeometry(0.05, 0.08, 1, 10, 1, true).translate(0, 0.5, 0);
const DISC_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function helixGeo() {
  const N = 72, turns = 3.2, R = 0.42, w = 0.05;
  const pos = [], uv = [], idx = [];
  for (let s = 0; s < 2; s++) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = s * Math.PI + t * turns * Math.PI * 2, r = R * (1 - t * 0.35);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, t - w, z, x, t + w, z);
      uv.push(t, 0, t, 1);
      if (i < N) { const v = base + i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const HELIX_GEO = helixGeo();

const BEAM_VERT = /* glsl */`
  varying vec2 vUv;
  varying float vEdge;
  ${FOG_VERT}
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vEdge = abs(dot(n, normalize(-mv.xyz)));
    vFog = fxFog(-mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

const BEAM_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uTime, uAlpha, uSeed, uPulse, uCore;
  varying vec2 vUv;
  varying float vEdge;
  ${FOG_FRAG}
  void main() {
    float y = vUv.y;
    float fade = pow(max(0.0, 1.0 - y), 1.6) * smoothstep(0.0, 0.03, y); // max(): pow(<0) is NaN on Metal
    float streak = 0.65 + 0.35 * sin(vUv.x * 37.0 + y * 6.0 - uTime * 3.0 + uSeed);
    float wave = 1.0 + uPulse * 0.9 * pow(0.5 + 0.5 * sin(y * 16.0 - uTime * 6.5 + uSeed), 6.0);
    float core = pow(clamp(vEdge, 0.0, 1.0), 2.5 + uCore * 3.0);
    float a = fade * (0.25 * (1.0 - uCore) + core * 0.9) * streak * wave * uAlpha;
    gl_FragColor = vec4(uColor * a * (1.0 - vFog * 0.7), a);
  }`;

const HELIX_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uTime, uAlpha;
  varying vec2 vUv;
  void main() {
    float y = vUv.x;
    float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float dash = 0.55 + 0.45 * sin(y * 40.0 - uTime * 5.0);
    float a = pow(across, 1.5) * pow(max(0.0, 1.0 - y), 1.2) * smoothstep(0.0, 0.05, y) * dash * uAlpha;
    gl_FragColor = vec4(uColor * a, a);
  }`;

const DISC_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uTime, uAlpha, uStyle;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    float a = exp(-d * d * 4.0) * 0.6;
    if (uStyle < 0.5) {
      a += smoothstep(0.75, 0.68, d) * smoothstep(0.55, 0.68, d) * (0.4 + 0.2 * sin(uTime * 4.0));
    } else if (uStyle < 1.5) {
      a = exp(-d * d * 9.0) * 0.55;
    } else if (uStyle < 2.5) {
      float ring = smoothstep(0.05, 0.0, abs(d - 0.62));
      float ph = fract(uTime * 0.75);
      float pr = smoothstep(0.05, 0.0, abs(d - ph * 0.95)) * (1.0 - ph);
      a += ring * 0.75 + pr * 0.9;
    } else if (uStyle < 3.5) {
      float r1 = smoothstep(0.03, 0.0, abs(d - 0.72));
      float r2 = smoothstep(0.022, 0.0, abs(d - 0.57));
      float ang = atan(p.y, p.x) + uTime * 0.35;
      float ticks = smoothstep(0.55, 1.0, sin(ang * 12.0)) * step(0.59, d) * step(d, 0.7);
      float dia = smoothstep(0.03, 0.0, abs(abs(p.x) + abs(p.y) - 0.42));
      a += (r1 + r2 * 0.8 + ticks * 0.9 + dia * 0.55) * (0.78 + 0.22 * sin(uTime * 3.0));
    } else {
      a = exp(-d * d * 3.0) + smoothstep(0.08, 0.0, abs(d - 0.8)) * 0.6;
    }
    a *= uAlpha * (1.0 - smoothstep(0.9, 1.0, d));
    gl_FragColor = vec4(uColor * a, a);
  }`;

const UV_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// rarity → {color, height, width, alpha, disc (scale), discStyle, core, pulse, helix, light [intensity, distance], emit [[preset, rate]], rings}
const RARITY = {
  magic: { color: 0x6f8dff, height: 2.3, width: 0.6, alpha: 1.0, disc: 1.5, discStyle: 1, core: 0.35, pulse: 0, helix: false, light: [4, 3], emit: [['glint', 1.4]] },
  // fix round: rare pushed to a saturated gold-yellow and legendary to a deep orange (additive + bloom washed 0xffd54a /
  // 0xff8a2a to cream / salmon, so the two pillars read alike); the rare disc is a soft radial falloff, not a flat saucer
  rare: { color: 0xffae00, height: 7.5, width: 0.85, alpha: 0.85, disc: 1.6, discStyle: 1, core: 0.5, pulse: 0, helix: false, light: [7, 4.5], emit: [] },
  legendary: { color: 0xff600c, height: 17, width: 1.2, alpha: 1.0, disc: 2.8, discStyle: 2, core: 1, pulse: 1, helix: false, light: [13, 6.5], emit: [['beam_ember', 9]], rings: 1.3 },
  unique: { color: 0xd9b46a, height: 15, width: 1.05, alpha: 1.0, disc: 3.0, discStyle: 3, core: 1, pulse: 0.6, helix: true, light: [12, 6.5], emit: [['beam_sparkle', 8], ['beam_ember', 3]], rings: 0 },
};

function addBlend(mat) {
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
  return mat;
}

class BeamHandle {
  constructor(sys, entry) { this.sys = sys; this.e = entry; this.gen = entry.gen; }
  get alive() { return this.e.gen === this.gen && this.e.live; }
  set({ x, z, color, height } = {}) {
    if (!this.alive) return this;
    const g = this.e.group;
    if (x !== undefined) g.position.x = x;
    if (z !== undefined) g.position.z = z;
    if (color !== undefined) this.sys._color(this.e, color);
    if (height !== undefined) { this.e.height = height; this.e.beam.scale.y = height; this.e.core.scale.y = height * 0.92; this.e.helix.scale.y = height * 0.5; }
    if (x !== undefined || z !== undefined) g.position.y = groundY(g.position.x, g.position.z);
    if (this.e.light) this.e.light.set({ x: g.position.x, z: g.position.z, ...(color !== undefined ? { color } : {}) });
    for (const em of this.e.emitters) em.set(g.position.x, 0.1, g.position.z);
    return this;
  }
  setVisible(v) {
    if (!this.alive) return this;
    this.e.group.visible = v;
    this.e.hidden = !v;
    if (this.e.light) this.e.light.set({ enabled: v });
    for (let i = 0; i < this.e.emitters.length; i++) this.e.emitters[i].setRate(v ? this.e.rates[i] : 0);
    return this;
  }
  remove() { if (this.alive) this.sys._release(this.e); }
}

export class BeamSystem {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'beams';
    this.pool = []; this.live = [];
    this.fx = null;
  }

  init() { G.scene.add(this.group); }

  _make() {
    const mk = (geo, frag, vert, extra = {}) => addBlend(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() }, uTime: FX_UNIFORMS.uTime, uAlpha: { value: 1 }, uSeed: { value: Math.random() * 10 },
        uPulse: { value: 0 }, uCore: { value: 0 }, uStyle: { value: 0 }, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity, ...extra },
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    const group = new THREE.Group();
    const beam = new THREE.Mesh(BEAM_GEO, mk(BEAM_GEO, BEAM_FRAG, BEAM_VERT));
    const core = new THREE.Mesh(CORE_GEO, mk(CORE_GEO, BEAM_FRAG, BEAM_VERT));
    const helix = new THREE.Mesh(HELIX_GEO, mk(HELIX_GEO, HELIX_FRAG, UV_VERT));
    const disc = new THREE.Mesh(DISC_GEO, mk(DISC_GEO, DISC_FRAG, UV_VERT));
    disc.material.side = THREE.FrontSide;
    disc.position.y = 0.04;
    beam.renderOrder = 13; core.renderOrder = 13; helix.renderOrder = 13; disc.renderOrder = 6;
    for (const m of [beam, core, helix, disc]) m.frustumCulled = false;
    group.add(beam, core, helix, disc);
    return { group, beam, core, helix, disc, light: null, emitters: [], rates: [], t: 0, gen: 0, live: false, style: null, ringT: 0, life: 0, height: 9, hidden: false, color: new THREE.Color(), baseAlpha: 1 };
  }

  _color(e, color) {
    e.color.set(color);
    e.beam.material.uniforms.uColor.value.copy(e.color).multiplyScalar(2.2);
    e.core.material.uniforms.uColor.value.copy(e.color).lerp(_white, 0.35).multiplyScalar(2.4);
    e.helix.material.uniforms.uColor.value.copy(e.color).lerp(_white, 0.2).multiplyScalar(2.4);
    e.disc.material.uniforms.uColor.value.copy(e.color).multiplyScalar(1.4);
  }

  /**
   * Vertical beam at (x, z). opts: {rarity ('magic'|'rare'|'legendary'|'unique'), height (m), width (scale), light
   * (bool, adds a pool light; rarity beams default true), intensity, column ({dur}: temporary rising pillar)}.
   * `color` may be null with a rarity. Returns handle {set({x, z, color, height}), setVisible, remove, alive}.
   */
  beam(x, z, color, opts = {}) {
    const R = RARITY[opts.rarity] || null;
    const e = this.pool.pop() || this._make();
    e.gen++; e.live = true; e.t = 0; e.ringT = 0; e.hidden = false; e.style = opts.rarity || (opts.column ? 'column' : null);
    e.group.position.set(x, groundY(x, z), z);
    e.group.visible = true;
    const w = opts.width ?? (R ? R.width : opts.column ? 1.7 : 1);
    const h = opts.height ?? (R ? R.height : opts.column ? 16 : 9);
    e.height = h;
    e.beam.scale.set(w, h, w);
    e.core.scale.set(w, h * 0.92, w);
    e.helix.scale.set(w, h * 0.5, w);
    this._color(e, color ?? (R ? R.color : 0xff8a2a));
    const inten = (opts.intensity ?? 1) * (R ? R.alpha : 1);
    e.baseAlpha = inten;
    const bu = e.beam.material.uniforms, cu = e.core.material.uniforms;
    bu.uAlpha.value = inten; bu.uPulse.value = R ? R.pulse * 0.5 : 0; bu.uCore.value = 0;
    e.core.visible = !!(R && R.core > 0) || !!opts.column;
    cu.uAlpha.value = inten * (R ? R.core : 1); cu.uPulse.value = R ? R.pulse : 0.6; cu.uCore.value = 1;
    e.helix.visible = !!(R && R.helix);
    e.helix.material.uniforms.uAlpha.value = inten;
    const ds = R ? R.disc : opts.column ? 3.2 : 2.2;
    e.disc.scale.set(ds, 1, ds);
    e.disc.material.uniforms.uStyle.value = R ? R.discStyle : opts.column ? 4 : 0;
    e.disc.material.uniforms.uAlpha.value = inten;
    e.life = opts.column ? (opts.column.dur ?? 1.4) : 0;
    e.colW = w;
    const wantLight = opts.light ?? !!R;
    if (wantLight && G.lights) {
      const L = R ? R.light : [8, 5];
      e.light = G.lights.add({ x, y: 1.2, z, color: e.color.getHex(), intensity: L[0] * (opts.intensity ?? 1), distance: L[1], priority: 2 });
    } else e.light = null;
    e.rings = R ? R.rings || 0 : 0;
    if (R && this.fx && opts.particles !== false) {
      for (const [preset, rate] of R.emit) {
        const em = this.fx.emitters.add(preset, x, 0.1, z, { rate });
        if (em) { e.emitters.push(em); e.rates.push(rate); }
      }
    }
    this.group.add(e.group);
    this.live.push(e);
    return new BeamHandle(this, e);
  }

  /** Temporary rising light pillar (level-up, shrine, portal open). opts: {color, height, dur, width}. */
  column(x, z, opts = {}) {
    return this.beam(x, z, opts.color ?? 0xffd070, { column: { dur: opts.dur ?? 1.4 }, height: opts.height ?? 16, width: opts.width ?? 1.7, light: false, intensity: opts.intensity ?? 1.4 });
  }

  _release(e) {
    const i = this.live.indexOf(e);
    if (i < 0) return;
    this.live[i] = this.live[this.live.length - 1]; this.live.pop();
    e.live = false;
    this.group.remove(e.group);
    if (e.light) { e.light.remove(); e.light = null; }
    for (const em of e.emitters) em.remove();
    e.emitters.length = 0; e.rates.length = 0;
    this.pool.push(e);
  }

  update(dt, realDt) {
    const step = dt > 0 ? dt : realDt;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const e = this.live[i];
      e.t += step;
      if (e.style === 'column') {
        const k = e.t / e.life;
        if (k >= 1) { this._release(e); continue; }
        const rise = 1 - Math.pow(1 - Math.min(1, e.t / 0.2), 3);
        const fade = 1 - smooth(Math.max(0, (k - 0.35) / 0.65));
        e.beam.scale.y = e.height * rise; e.core.scale.y = e.height * rise;
        const w = (e.colW || 1.7) * (1 + k * 0.4);   // the requested width (it was hard-wired to 1.7)
        e.beam.scale.x = e.beam.scale.z = w;
        e.beam.material.uniforms.uAlpha.value = e.baseAlpha * fade;
        e.core.material.uniforms.uAlpha.value = e.baseAlpha * fade * 1.3;
        e.disc.material.uniforms.uAlpha.value = e.baseAlpha * fade * 0.4;   // the base glow disc stays soft (it read as a white blob from the iso camera)
        continue;
      }
      if (e.style === 'legendary' || e.style === 'unique') {
        // breathing core
        const b = 0.85 + 0.25 * Math.sin(e.t * 4.2);
        e.core.material.uniforms.uAlpha.value = e.baseAlpha * b;
      }
      if (e.rings > 0 && !e.hidden && this.fx) {
        e.ringT += step;
        if (e.ringT >= e.rings) { e.ringT = 0; this.fx.ground.ring(e.group.position.x, e.group.position.z, e.color.getHex(), 2.2, 1.0, { startRadius: 0.3, thickness: 0.12, intensity: 1.6 }); }
      }
    }
  }

  clear() { for (let i = this.live.length - 1; i >= 0; i--) this._release(this.live[i]); }

  /** Pre-create pooled entries (warm-up). */
  prewarm(n) { for (let i = 0; i < n; i++) this.pool.push(this._make()); }
}

const _white = new THREE.Color(1, 1, 1);
function smooth(t) { return t * t * (3 - 2 * t); }
