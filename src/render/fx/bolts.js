// Jagged branching lightning: midpoint-displaced 3D polylines (main channel + forks) rebuilt ~16×/s so the bolt
// dances, drawn as camera-facing ribbons expanded in the vertex shader (one draw call for every bolt): white-hot
// core, coloured glow, flicker, impact sparks + a pooled light flash.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, fxBudget, linColor, uploadAttr } from './common.js';
import { groundY } from '../../world/ground.js';

const MAX_BOLTS = 32;
const MAIN_SEG = 16;            // segments in the main channel
const BR_SEG = 8;               // segments per fork
const MAX_BR = 3;
const SEG_PER_BOLT = MAIN_SEG + MAX_BR * BR_SEG;
const MAX_SEG = MAX_BOLTS * SEG_PER_BOLT;

const VERT = /* glsl */`
  attribute vec3 aEnd;
  attribute vec2 aCorner;   // u (0 start / 1 end), side (-1 / 1)
  attribute vec2 aParams;   // width, alpha
  attribute vec3 aColor;
  varying vec2 vC;
  varying float vAlpha;
  varying vec3 vColor;
  ${FOG_VERT}
  void main() {
    vec4 vs = modelViewMatrix * vec4(position, 1.0);
    vec4 ve = modelViewMatrix * vec4(aEnd, 1.0);
    vec2 d = ve.xy - vs.xy;
    float l = length(d);
    vec2 dir = l > 1e-5 ? d / l : vec2(0.0, 1.0);
    vec2 perp = vec2(-dir.y, dir.x);
    vec4 p = mix(vs, ve, aCorner.x);
    float w = aParams.x;
    p.xy += perp * aCorner.y * w + dir * (aCorner.x * 2.0 - 1.0) * w * 0.5;
    gl_Position = projectionMatrix * p;
    vC = aCorner;
    vAlpha = aParams.y;
    vColor = aColor;
    vFog = fxFog(-p.z);
  }`;

const FRAG = /* glsl */`
  varying vec2 vC;
  varying float vAlpha;
  varying vec3 vColor;
  ${FOG_FRAG}
  void main() {
    float x = vC.y;
    float core = exp(-x * x * 26.0);
    float glow = exp(-x * x * 3.5) * 0.4;
    vec3 c = mix(vColor, vec3(1.0, 0.98, 0.95) * 1.5, core * 0.75) * (core * 1.5 + glow);
    float a = (core + glow) * vAlpha;
    gl_FragColor = vec4(c * vAlpha * (1.0 - vFog * 0.7), a);
  }`;

class BoltHandle {
  constructor(sys, b) { this.sys = sys; this.b = b; this.gen = b.gen; }
  get alive() { return this.b.active && this.b.gen === this.gen; }
  /** Move the endpoints (channelled beams follow their target). */
  set(x1, y1, z1, x2, y2, z2) { if (this.alive) { const b = this.b; b.a[0] = x1; b.a[1] = y1 + groundY(x1, z1); b.a[2] = z1; b.e[0] = x2; b.e[1] = y2 + groundY(x2, z2); b.e[2] = z2; b.regen = 0; } return this; }
  remove() { if (this.alive) this.b.active = false; }
}

export class BoltSystem {
  constructor() {
    this.bolts = [];
    for (let i = 0; i < MAX_BOLTS; i++) {
      this.bolts.push({ active: false, gen: 0, a: new Float32Array(3), e: new Float32Array(3), color: new THREE.Color(), width: 0.2, branches: 2, dur: 0.25, t: 0,
        jag: 0.5, regen: 0, alpha: 1, pts: new Float32Array((MAIN_SEG + 1) * 3), br: new Float32Array(MAX_BR * (BR_SEG + 1) * 3), nbr: 0, brAlpha: new Float32Array(MAX_BR) });
    }
    this.live = 0;
    this.fx = null;
    this._n = 0; this._w = 0.5; this._a = 0.5; this._r = 0.5; this._g = 0.5; this._b = 0.5;   // double fields from the start
  }

  init() {
    const nV = MAX_SEG * 4;
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aEnd = new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aCorner = new THREE.BufferAttribute(new Float32Array(nV * 2), 2);
    this.aParams = new THREE.BufferAttribute(new Float32Array(nV * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.aColor = new THREE.BufferAttribute(new Float32Array(nV * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const idx = new Uint16Array(MAX_SEG * 6);
    const C = this.aCorner.array;
    for (let s = 0; s < MAX_SEG; s++) {
      const v = s * 4;
      C[v * 2] = 0; C[v * 2 + 1] = -1; C[v * 2 + 2] = 0; C[v * 2 + 3] = 1; C[v * 2 + 4] = 1; C[v * 2 + 5] = -1; C[v * 2 + 6] = 1; C[v * 2 + 7] = 1;
      idx.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], s * 6);
    }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aEnd', this.aEnd);
    geo.setAttribute('aCorner', this.aCorner);
    geo.setAttribute('aParams', this.aParams);
    geo.setAttribute('aColor', this.aColor);
    geo.setDrawRange(0, 0);
    this.geo = geo;
    this.attrs = [this.aPos, this.aEnd, this.aParams, this.aColor];
    const mat = new THREE.ShaderMaterial({
      uniforms: { uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      side: THREE.DoubleSide,
    });
    mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
    this.mesh.name = 'bolts';
    G.scene.add(this.mesh);
  }

  /**
   * Lightning from (x1,y1,z1) to (x2,y2,z2). opts: {color, width (m, glow width), branches (0..3), dur (s; 0 =
   * until removed), jag (0..1 displacement), light (bool, default true), sparks (bool, default true)}.
   */
  bolt(x1, y1, z1, x2, y2, z2, opts = {}) {
    const cap = Math.min(MAX_BOLTS, fxBudget().bolts);
    let b = null, oldest = null;
    for (let i = 0; i < cap; i++) {
      const c = this.bolts[i];
      if (!c.active) { b = c; break; }
      if (!oldest || c.t / Math.max(0.01, c.dur || 9) > oldest.t / Math.max(0.01, oldest.dur || 9)) oldest = c;
    }
    if (!b) b = oldest;
    if (!b) return null;
    if (!b.active) this.live++;
    b.active = true; b.gen++;
    b.a[0] = x1; b.a[1] = y1 + groundY(x1, z1); b.a[2] = z1; b.e[0] = x2; b.e[1] = y2 + groundY(x2, z2); b.e[2] = z2;
    b.color.copy(linColor(opts.color ?? 0xa8c4ff)).multiplyScalar(opts.intensity ?? 1.2);
    b.width = opts.width ?? 0.22; b.branches = Math.min(MAX_BR, opts.branches ?? 2); b.dur = opts.dur ?? 0.24;
    b.jag = opts.jag ?? 0.5; b.t = 0; b.regen = 0;
    this._gen(b);
    if (opts.light !== false && this.fx) {
      this.fx.lightFlash((x1 + x2) / 2, Math.max(1, (y1 + y2) / 2), (z1 + z2) / 2, opts.color ?? 0xa8c4ff, opts.lightIntensity ?? 22, 10, Math.max(0.16, Math.min(0.5, b.dur || 0.3)));
    }
    if (opts.sparks !== false && this.fx) this.fx.particles.burst('shock_spark', x2, y2, z2, { count: 6 });
    return new BoltHandle(this, b);
  }

  /** Midpoint displacement of the main channel + forks. */
  _gen(b) {
    const P = b.pts, a = b.a, e = b.e;
    const dx = e[0] - a[0], dy = e[1] - a[1], dz = e[2] - a[2];
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const ux = dx / len, uy = dy / len, uz = dz / len;
    P[0] = a[0]; P[1] = a[1]; P[2] = a[2];
    P[MAIN_SEG * 3] = e[0]; P[MAIN_SEG * 3 + 1] = e[1]; P[MAIN_SEG * 3 + 2] = e[2];
    let amp = len * 0.22 * b.jag;
    for (let step = MAIN_SEG; step > 1; step >>= 1) {
      for (let i = 0; i < MAIN_SEG; i += step) {
        const m = i + (step >> 1);
        let ox = Math.random() - 0.5, oy = Math.random() - 0.5, oz = Math.random() - 0.5;
        const dp = ox * ux + oy * uy + oz * uz;
        ox -= dp * ux; oy -= dp * uy; oz -= dp * uz;
        P[m * 3] = (P[i * 3] + P[(i + step) * 3]) / 2 + ox * amp * 2;
        P[m * 3 + 1] = (P[i * 3 + 1] + P[(i + step) * 3 + 1]) / 2 + oy * amp * 2;
        P[m * 3 + 2] = (P[i * 3 + 2] + P[(i + step) * 3 + 2]) / 2 + oz * amp * 2;
      }
      amp *= 0.55;
    }
    // forks: start somewhere on the channel, head off at an angle, shorter and dimmer
    b.nbr = b.branches > 0 ? Math.max(0, Math.min(b.branches, Math.round(b.branches * (0.5 + Math.random() * 0.7)))) : 0;
    for (let k = 0; k < b.nbr; k++) {
      const si = 2 + Math.floor(Math.random() * (MAIN_SEG - 6));
      const B = b.br, o = k * (BR_SEG + 1) * 3;
      let x = P[si * 3], y = P[si * 3 + 1], z = P[si * 3 + 2];
      let bx = ux + (Math.random() - 0.5) * 1.6, by = uy + (Math.random() - 0.5) * 1.2, bz = uz + (Math.random() - 0.5) * 1.6;
      const bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
      const segL = len * (0.25 + Math.random() * 0.2) / BR_SEG;
      bx /= bl; by /= bl; bz /= bl;
      for (let j = 0; j <= BR_SEG; j++) {
        B[o + j * 3] = x; B[o + j * 3 + 1] = y; B[o + j * 3 + 2] = z;
        bx += (Math.random() - 0.5) * 0.9; by += (Math.random() - 0.5) * 0.6; bz += (Math.random() - 0.5) * 0.9;
        const l2 = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
        bx /= l2; by /= l2; bz /= l2;
        x += bx * segL; y += by * segL; z += bz * segL;
      }
      b.brAlpha[k] = 0.5 + Math.random() * 0.4;
    }
  }

  update(dt, realDt) {
    if (!this.geo) return;
    this._n = 0;
    if (this.live > 0) {
      const step = dt > 0 ? dt : realDt * 0.25;     // hit-stop: keep a slow shimmer instead of freezing solid
      let live = 0;
      for (let i = 0; i < MAX_BOLTS; i++) {
        const b = this.bolts[i];
        if (!b.active) continue;
        b.t += step;
        if (b.dur > 0 && b.t >= b.dur) { b.active = false; continue; }
        live++;
        b.regen -= step;
        if (b.regen <= 0) { this._gen(b); b.regen = 0.05 + Math.random() * 0.03; b.alpha = Math.random() < 0.12 ? 0.25 : 0.75 + Math.random() * 0.25; }
        const fade = b.dur > 0 ? Math.pow(1 - b.t / b.dur, 0.6) : 1;
        const alpha = b.alpha * fade;
        this._r = b.color.r; this._g = b.color.g; this._b = b.color.b;
        // segment writes take (array, index) only: doubles passed to a non-inlined call would be boxed per call
        const P = b.pts;
        for (let s = 0; s < MAIN_SEG; s++) {
          this._w = b.width * (0.75 + 0.25 * Math.sin((s / MAIN_SEG) * Math.PI)); this._a = alpha;
          this._seg(P, s * 3);
        }
        for (let k = 0; k < b.nbr; k++) {
          const B = b.br, o = k * (BR_SEG + 1) * 3, ba = alpha * b.brAlpha[k];
          for (let s = 0; s < BR_SEG; s++) {
            this._w = b.width * 0.6 * (1 - s / BR_SEG * 0.6); this._a = ba * (1 - s / BR_SEG * 0.5);
            this._seg(B, o + s * 3);
          }
        }
      }
      this.live = live;
    }
    const seg = this._n;
    this.geo.setDrawRange(0, seg * 6);
    if (seg > 0) {
      const A = this.attrs;
      for (let i = 0; i < A.length; i++) uploadAttr(A[i], seg * 4 * A[i].itemSize);
    }
  }

  /** Append one ribbon segment (4 vertices) from points src[q..q+2] → src[q+3..q+5]; width/alpha in this._w/_a. */
  _seg(src, q) {
    if (this._n >= MAX_SEG) return;
    const Pp = this.aPos.array, Pe = this.aEnd.array, Pa = this.aParams.array, Pc = this.aColor.array;
    for (let v = 0; v < 4; v++) {
      const k = this._n * 4 + v;
      Pp[k * 3] = src[q]; Pp[k * 3 + 1] = src[q + 1]; Pp[k * 3 + 2] = src[q + 2];
      Pe[k * 3] = src[q + 3]; Pe[k * 3 + 1] = src[q + 4]; Pe[k * 3 + 2] = src[q + 5];
      Pa[k * 2] = this._w; Pa[k * 2 + 1] = this._a;
      Pc[k * 3] = this._r; Pc[k * 3 + 1] = this._g; Pc[k * 3 + 2] = this._b;
    }
    this._n++;
  }

  clear() { for (const b of this.bolts) b.active = false; this.live = 0; if (this.geo) this.geo.setDrawRange(0, 0); }
}
