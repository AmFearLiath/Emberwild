// Weapon-swing arcs: instanced curved ribbons (one draw call). The leading edge sweeps through the arc fast
// (ease-out), the ribbon widens toward the head, a white-hot blade edge rides the outer rim with motion streaks,
// then the tail chases the head and the arc fades (additive HDR → bloom). `heavy` = wider, brighter, longer smear,
// sparks + a warm light flash (Ironclad swings).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, fxBudget, linColor, dynAttr, uploadRange } from './common.js';
import { groundY } from '../../world/ground.js';

const CAP = 48;
const SEG = 28;

const VERT = /* glsl */`
  attribute vec4 iA;   // x, y, z, rot (yaw of the arc middle)
  attribute vec4 iB;   // radius, arc, width, tilt
  attribute vec4 iC;   // progress 0..1, sweep dir, seed, heavy
  attribute vec4 iD;   // linear colour rgb, intensity
  varying vec2 vUv;
  varying vec4 vC;
  varying vec4 vD;
  ${FOG_VERT}
  void main() {
    float s = uv.x, v = uv.y;
    float ang = iA.w + (s - 0.5) * iB.y * iC.y;
    float r = iB.x - iB.z * (1.0 - v);
    vec3 p = vec3(iA.x + sin(ang) * r, iA.y + (s - 0.5) * iB.w + (1.0 - v) * 0.12, iA.z + cos(ang) * r);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vUv = uv; vC = iC; vD = iD;
    vFog = fxFog(-mv.z);
  }`;

const FRAG = /* glsl */`
  varying vec2 vUv;
  varying vec4 vC;
  varying vec4 vD;
  ${FOG_FRAG}
  void main() {
    float s = vUv.x, v = vUv.y, k = vC.x, heavy = vC.w;
    float headK = clamp(k / (0.38 + heavy * 0.07), 0.0, 1.0);
    float head = 1.0 - pow(1.0 - headK, 3.0);
    float tail = smoothstep(0.12, 1.0, k) * 1.05;
    if (s > head || s < tail) discard;
    float q = (s - tail) / max(0.001, head - tail);          // 0 at the tail, 1 at the leading edge
    float widthMask = smoothstep(1.0 - q * (0.85 + heavy * 0.15) - 0.06, 1.0 - q * (0.85 + heavy * 0.15) + 0.06, v);
    // a crisp steel edge over a streaky, see-through smear (feel r3: the old wide soft body read as a cream crescent)
    float edge = exp(-pow((1.0 - v) * (15.0 - heavy * 2.0), 2.0));
    float body = v * v * v;
    float streak = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(v * (30.0 + heavy * 18.0) + vC.z * 40.0 + s * 3.0), 2.0);
    float headGlow = smoothstep(0.82, 1.0, q);
    vec3 col = vD.rgb;
    float grain = 0.6 + 0.4 * sin(v * 70.0 + vC.z * 13.0) * sin(s * 9.0 + v * 21.0);
    // hot blade edge: warm-white (a pure white core bloomed into a white crescent over the crowd it cleaves)
    vec3 hot = mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.9, 0.78), heavy);
    vec3 c = col * (body * streak * grain * (0.3 + 0.4 * q) * (1.0 + heavy * 0.3)) + col * edge * 1.3 + hot * edge * q * (0.95 + heavy * 0.25);
    c += hot * headGlow * edge * (1.2 - heavy * 0.4);
    float fade = 1.0 - smoothstep(0.55, 1.0, k);
    float a = widthMask * fade * (0.35 + 0.65 * q);
    c *= a * vD.a * (1.0 - vFog * 0.8);
    gl_FragColor = vec4(c, 0.0);
  }`;

export class SlashSystem {
  constructor() {
    this.items = [];
    for (let i = 0; i < CAP; i++) this.items.push({ active: false, t: 0, dur: 0.22 });
    this.count = 0;
    this.fx = null;
  }

  init() {
    // strip: SEG+1 columns × 2 rows, uv.x along the arc, uv.y across (1 = outer rim)
    const base = new THREE.PlaneGeometry(1, 1, SEG, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setAttribute('uv', base.getAttribute('uv'));
    this.aA = dynAttr(CAP, 4); this.aB = dynAttr(CAP, 4); this.aC = dynAttr(CAP, 4); this.aD = dynAttr(CAP, 4);
    geo.setAttribute('iA', this.aA); geo.setAttribute('iB', this.aB); geo.setAttribute('iC', this.aC); geo.setAttribute('iD', this.aD);
    geo.instanceCount = 0;
    this.geo = geo;
    this.attrs = [this.aA, this.aB, this.aC, this.aD];
    const mat = new THREE.ShaderMaterial({
      uniforms: { uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.name = 'slashes';
    G.scene.add(this.mesh);
  }

  /**
   * Swing arc centred at (x, z) facing yaw `rot`. opts: {radius (m, 2.2), arc (rad, 2.4), color, dur (s), height (m
   * above ground, 1.0), width (ribbon width m), tilt (m height change start→end), dir (1 = sweep counter-clockwise
   * seen from above / -1), intensity, heavy (bool), sparks (bool), light (bool)}.
   */
  slash(x, z, rot, opts = {}) {
    if (!this.geo) return;
    const heavy = !!opts.heavy;
    const radius = opts.radius ?? 2.2, arc = opts.arc ?? 2.4, dir = opts.dir ?? 1, height = opts.height ?? 1.0;
    const dur = opts.dur ?? (heavy ? 0.34 : 0.22);
    const width = opts.width ?? radius * (heavy ? 0.62 : 0.45);
    const tilt = opts.tilt ?? (heavy ? -0.55 : 0.35);
    const color = opts.color ?? (heavy ? 0xffc890 : 0xffe6c8);
    const inten = opts.intensity ?? (heavy ? 1.7 : 1.4);
    this._spawn(x, height, z, rot, radius, arc, width, tilt, dir, heavy ? 1 : 0, color, inten, dur, 0);
    if (heavy && opts.echo !== false) {
      // heavy swings drag a wider, warmer smear just behind the blade (reads as weight at iso distance)
      this._spawn(x, height - 0.12, z, rot - dir * 0.08, radius * 0.94, arc * 0.96, width * 1.35, tilt * 0.8, dir, 1, opts.echoColor ?? 0xff8a3a, inten * 0.5, dur * 1.2, -0.035);
    }
    const fx = this.fx;
    if (fx && (opts.sparks ?? heavy)) {
      const endA = rot + arc * 0.5 * dir;
      fx.particles.burst('slash_spark', x + Math.sin(endA) * radius * 0.9, height * 0.8, z + Math.cos(endA) * radius * 0.9, { dir: { x: Math.sin(endA) * 0.6, y: 0.2, z: Math.cos(endA) * 0.6 } });
    }
    // modest swing light: the bone-white bodies it hits must not light up into white silhouettes every swing
    if (fx && (opts.light ?? heavy)) fx.lightFlash(x + Math.sin(rot) * radius * 0.6, 1.4, z + Math.cos(rot) * radius * 0.6, opts.color ?? 0xffb070, heavy ? 6 : 4, radius * 2.2, dur * 0.8);
  }

  _spawn(x, y, z, rot, radius, arc, width, tilt, dir, heavy, color, inten, dur, t0) {
    const cap = Math.min(CAP, fxBudget().slashes);
    let idx = -1, oldest = -1, ok = -1;
    for (let i = 0; i < cap; i++) {
      const it = this.items[i];
      if (!it.active) { idx = i; break; }
      const k = it.t / it.dur; if (k > ok) { ok = k; oldest = i; }
    }
    if (idx < 0) idx = oldest;
    if (idx < 0) return;
    const it = this.items[idx];
    it.active = true; it.t = t0; it.dur = dur;
    const o = idx * 4;
    const A = this.aA.array, B = this.aB.array, C = this.aC.array, D = this.aD.array;
    A[o] = x; A[o + 1] = y + groundY(x, z); A[o + 2] = z; A[o + 3] = rot;
    B[o] = radius; B[o + 1] = arc; B[o + 2] = width; B[o + 3] = tilt;
    C[o] = t0 / dur; C[o + 1] = dir; C[o + 2] = Math.random(); C[o + 3] = heavy;
    const c = linColor(color);
    D[o] = c.r; D[o + 1] = c.g; D[o + 2] = c.b; D[o + 3] = inten;
  }

  update(dt) {
    if (!this.geo) return;
    let hi = 0;
    const C = this.aC.array;
    for (let i = 0; i < CAP; i++) {
      const it = this.items[i];
      if (!it.active) continue;
      it.t += dt;
      if (it.t >= it.dur) { it.active = false; C[i * 4] = 2; continue; }   // progress 2 → fully discarded
      C[i * 4] = it.t / it.dur;
      hi = i + 1;
    }
    this.geo.instanceCount = hi;
    uploadRange(this.attrs, hi);
  }

  clear() { for (const it of this.items) it.active = false; if (this.geo) this.geo.instanceCount = 0; }
}
