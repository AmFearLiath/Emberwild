// Leib des Bosses Corvin Thale, der Fadenzieher (src/bosses/thale.js). Keine Animationsclips: alles folgt Zielen und Federn.
//   Robe     Stoffsimulation, vorn offen; darin eine Harfenbrust und sonst nichts. Losgelassen fällt sie in sich zusammen.
//   Hände    zwei, ab Phase 2 vier riesige Puppenhände mit Gelenken (Hand.aim, Hand.pose)
//   Fäden    leuchtende Schnüre in einem einzigen Zeichenaufruf, jedes Bild neu gelegt (Threads.line)
// Maße in Metern, örtlich zum Boden unter ihm (group.position.y = Bodenhöhe). Modelle: tools/sculpt_thale.py.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { FX_UNIFORMS, NOISE_GLSL } from '../render/fx/common.js';

export const THALE_GLB = 'assets/models/rigs/thale.glb';
export const GOLDEN = 0xffbe5c, CRIMSON = 0xff2c46;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2, CEIL = 17;

// ================================================================================================================ Werkstoffe
export const thaleUniforms = () => ({ uT: FX_UNIFORMS.uTime, uGlow: { value: new THREE.Color(GOLDEN) }, uGlowK: { value: 1 }, uFray: { value: 0 } });

/** Porzellan, Messing, Garn: Farbe je Ecke, Alpha = glühende Naht. */
export function porcelainMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.06 });
  m.name = 'thalePorzellan';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vO; uniform float uT, uGlowK, uFray; uniform vec3 uGlow; ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tFr = uFray > 0.001 ? fxFbm(vO.xy * 7.0 + vO.z * 4.0) + 0.15 - uFray * 1.15 : 1.0; if (tFr < 0.0) discard;
        float tG = max(vColor.a, smoothstep(0.1, 0.0, tFr)); float tMetal = 1.0 - smoothstep(0.32, 0.48, vColor.b / max(vColor.r, 0.01));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.75, tMetal * (1.0 - tG));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float tRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += uGlow * tG * tG * (0.85 + 0.2 * sin(uT * 2.3 + vViewPosition.y * 1.7)) * uGlowK + diffuseColor.rgb * vec3(0.5, 0.58, 0.9) * tRim * 0.35;`)
      // nahe Lichter (Held, Einschläge) sollen das helle Porzellan nicht ausbrennen
      .replace('#include <opaque_fragment>', `float tL = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= 1.0 / (1.0 + max(0.0, tL - 0.55) * 0.9);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'thaleP';
  return m;
}

/** Robe: außen Nachtsamt mit eingewebten Fäden, innen glimmendes Futter; der Saum ist zerfetzt. */
function robeMaterial(U, collar = false) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
  m.name = 'thaleRobe'; m.defines = { USE_UV: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vR; uniform float uT, uGlowK, uFray; uniform vec3 uGlow; ${NOISE_GLSL}
        float tLine(float x, float w) { float d = abs(fract(x) - 0.5); float a = fwidth(x); return 1.0 - smoothstep(w, w + a * 1.4, 0.5 - d); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rU = vR.x, rV = vR.y; float rIn = gl_FrontFacing ? 0.0 : 1.0;
        ${collar ? 'float rHem = 0.0;' : `float rN = fxFbm(vec2(rU * 26.0, 0.5)) * 0.7 + fxFbm(vec2(rU * 90.0, rV * 5.0)) * 0.3;
        float rEdge = 0.99 - rN * 0.3 - uFray * 0.2; if (rV > rEdge) discard;
        float rHole = fxFbm(vec2(rU * 34.0, rV * 11.0 + 7.0)); if (rHole > 0.79 - 0.1 * rV && rV > 0.45) discard;
        float rHem = smoothstep(rEdge - 0.07, rEdge, rV) + smoothstep(0.69, 0.77, rHole) * step(0.45, rV) * 0.6;`}
        float rFr = uFray > 0.001 ? fxFbm(vec2(rU * 46.0, rV * 9.0)) + 0.15 - uFray * 1.15 : 1.0; if (rFr < 0.0) discard; rHem += smoothstep(0.12, 0.0, rFr);
        float rFold = fxFbm(vec2(rU * 60.0, rV * 6.0));
        vec3 rOut = mix(vec3(0.021, 0.013, 0.048), vec3(0.06, 0.032, 0.115), rFold);
        vec3 rLin = mix(vec3(0.16, 0.016, 0.03), vec3(0.05, 0.005, 0.02), rV);
        // Kettfäden laufen von den Schultern zum Saum, dazwischen Rauten aus Schussfäden
        float rWarp = tLine(rU * 30.0, 0.018) * smoothstep(0.12, 0.55, rV);
        float rBand = smoothstep(0.02, 0.0, abs(abs(rV - ${collar ? '0.93' : '0.66'}) - 0.028));
        float rRhomb = (tLine(rU * 15.0 + rV * 9.0, 0.02) + tLine(rU * 15.0 - rV * 9.0, 0.02)) * smoothstep(0.03, 0.0, abs(rV - ${collar ? '0.93' : '0.66'}) - 0.028);
        float rPulse = pow(0.5 + 0.5 * sin(rV * 9.0 + floor(rU * 30.0) * 2.4 + uT * 1.6), 10.0);
        float rGold = clamp(rWarp * (0.16 + rPulse * 1.2) + rBand * 0.5 + rRhomb * 0.45, 0.0, 1.4) * (1.0 - rIn);
        diffuseColor.rgb = mix(mix(rOut, rLin, rIn), uGlow * 0.5, clamp(rGold, 0.0, 1.0) * 0.6);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
        totalEmissiveRadiance += uGlow * (rGold * 0.55 + rHem * 0.9 * (0.6 + 0.4 * sin(uT * 3.0 + rU * 40.0))) * uGlowK
          + vec3(0.1, 0.075, 0.28) * rRim * (1.0 - rIn) * 0.5 + uGlow * rIn * 0.1 * uGlowK * (1.0 - rV * 0.6);`);
  };
  m.customProgramCacheKey = () => `thaleR${collar ? 'C' : ''}`;
  return m;
}

// ================================================================================================================ Fäden
const SEG = 18;
export class Threads {
  constructor(parent, max = 260) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), p = [], idx = [];
    for (let i = 0; i <= SEG; i++) { p.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
    this.max = max; this.n = 0; this.arr = {};
    for (const [k, s] of [['iA', 4], ['iB', 4], ['iC', 4], ['iD', 4]]) { const a = this.arr[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: FX_UNIFORMS.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `attribute vec4 iA, iB, iC, iD; uniform float uTime; varying vec4 vC; varying vec2 vU; varying float vK;
        vec3 at(float t) { vec3 p = mix(iA.xyz, iB.xyz, t); float b = 4.0 * t * (1.0 - t); p.y -= iB.w * b;
          float q = uTime * 9.0 + iD.x; p += vec3(sin(q + t * 17.0), sin(q * 1.3 + t * 11.0) * 0.6, cos(q * 0.9 + t * 14.0)) * iD.y * b; return p; }
        void main() { float t = position.x; vec3 p = at(t), d = at(t + 0.02) - at(t - 0.02);
          vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0); vec3 T = normalize(mat3(viewMatrix) * d + 1e-5), S = normalize(cross(T, normalize(v.xyz)));
          float w = max(iA.w, -v.z * 0.0011); v.xyz += S * position.y * w * 2.6; v.z += 0.02;
          vC = vec4(iC.rgb, iC.a * iA.w / w * (1.0 - t * iD.z)); vU = vec2(t * length(iB.xyz - iA.xyz), position.y); vK = iD.x; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float uTime; varying vec4 vC; varying vec2 vU; varying float vK;
        void main() { float a = abs(vU.y), core = smoothstep(0.42, 0.1, a), halo = exp(-a * a * 5.0) * 0.32; float p = pow(0.5 + 0.5 * sin(vU.x * 0.9 - uTime * 5.0 + vK), 12.0);
          gl_FragColor = vec4((vC.rgb * (halo + core) + vec3(1.0, 0.93, 0.82) * core * (0.25 + p * 0.8)) * vC.a, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'thaleFaeden'; parent.add(this.mesh);
    this._c = new THREE.Color(); this._b = V3();
  }
  begin() { this.n = 0; }
  /** Schnur von a nach b. o: w Stärke, sag Durchhang, c Farbe, a Deckkraft, wob Zittern, ph Versatz, fade blendet zu b hin aus */
  line(a, b, o = {}) {
    if (this.n >= this.max) return; const i = this.n++ * 4, A = this.arr, c = this._c.set(o.c ?? GOLDEN);
    A.iA.array.set([a.x, a.y, a.z, o.w ?? 0.02], i); A.iB.array.set([b.x, b.y, b.z, o.sag ?? 0], i); A.iC.array.set([c.r, c.g, c.b, o.a ?? 0.8], i); A.iD.array.set([o.ph ?? 0, o.wob ?? 0, o.fade ?? 0, 0], i);
  }
  /** Schnur von a hinauf ins Dunkel des Dachstuhls. */
  up(a, o = {}) { this._b.set(a.x + (o.dx || 0), o.top ?? CEIL, a.z + (o.dz || 0)); this.line(a, this._b, { fade: 0.94, a: 0.5, w: 0.014, ...o }); }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of Object.values(this.arr)) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
  dispose() { this.mesh.parent?.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}

// ================================================================================================================ Robe
const COLS = 37, ROWS = 16, GAP = 0.3;
const LEN = 4.5;
class Robe {
  constructor(parent, U) {
    const n = COLS * ROWS; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3);
    this.anchor = new Float32Array(COLS * 3); this.held = 1; this.acc = 0; this.wind = 1; this.flare = 0; this.t = 0;
    const uv = [], idx = []; this.L = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { uv.push(c / (COLS - 1), r / (ROWS - 1)); if (r < ROWS - 1 && c < COLS - 1) { const a = r * COLS + c, b = a + COLS; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    const pr = (r, c) => { const t = r / (ROWS - 1), th = GAP + (TAU - 2 * GAP) * c / (COLS - 1), R = 1.0 + 1.75 * Math.pow(t, 1.25); return [Math.sin(th) * R * 1.12, -t * LEN, Math.cos(th) * R * (0.6 + 0.4 * Math.min(1, t * 2))]; };
    this.rest = pr; const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const a = r * COLS + c, P = pr(r, c);
      if (r < ROWS - 1) this.L.push([a, a + COLS, d(P, pr(r + 1, c)), 1]); if (c < COLS - 1) this.L.push([a, a + 1, d(P, pr(r, c + 1)) * 1.04, 1]);
      if (r < ROWS - 1 && c < COLS - 1) this.L.push([a, a + COLS + 1, d(P, pr(r + 1, c + 1)), 0.3]); if (c < COLS - 2) this.L.push([a, a + 2, d(P, pr(r, c + 2)), 0.12]);
    }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mat = robeMaterial(U); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'thaleRobe'; parent.add(this.mesh);
    this._v = V3();
  }
  /** Schulterring aus der Lage der Brust. */
  pin(m) { for (let c = 0; c < COLS; c++) { const P = this.rest(0, c); this._v.set(P[0], 0.2, P[2]).applyMatrix4(m); this.anchor[c * 3] = this._v.x; this.anchor[c * 3 + 1] = this._v.y; this.anchor[c * 3 + 2] = this._v.z; } }
  /** Sofort in Form: hängend, oder als Bündel am Boden (heap). */
  reset(m, heap = false) {
    this.pin(m); const { p, q, anchor: A } = this; const o = V3().setFromMatrixPosition(m);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = (r * COLS + c) * 3, P = this.rest(r, c), t = r / (ROWS - 1);
      if (heap) { const w = 0.45 + 0.35 * Math.sin(c * 1.7 + r * 2.3), l = Math.hypot(P[0], P[2]) || 1, R = 0.5 + t * 1.5 + w * 0.5; p[i] = o.x + P[0] / l * R; p[i + 1] = 0.06 + (1 - t) * 0.4 + 0.12 * w; p[i + 2] = o.z + P[2] / l * R; }
      else { this._v.set(P[0], 0.2 + P[1], P[2]).applyMatrix4(m); p[i] = this._v.x; p[i + 1] = Math.max(0.05, this._v.y); p[i + 2] = this._v.z; }
      q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
    }
    if (!heap) for (let c = 0; c < COLS * 3; c++) p[c] = q[c] = A[c];
    this._finish();
  }
  step(h, cx, cz) {
    const { p, q, L, anchor: A } = this, n = COLS * ROWS; this.t += h; const t = this.t, W = this.wind, held = this.held > 0.5;
    for (let i = held ? COLS : 0; i < n; i++) {
      const k = i * 3, r = (i / COLS | 0) / (ROWS - 1), x = p[k], y = p[k + 1], z = p[k + 2], fl = y < 0.08 ? 0.6 : 0.982;
      const a = Math.sin(t * 1.7 + y * 1.3 + x * 0.8) + Math.sin(t * 2.9 + z * 1.9), b = Math.cos(t * 1.3 + y * 1.1 + z * 0.7) + Math.sin(t * 3.1 + x * 1.7);
      const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1, out = this.flare * 16 * r;
      p[k] += (x - q[k]) * fl + (a * 1.5 * W * r + dx / l * out) * h * h; p[k + 1] += (y - q[k + 1]) * (y < 0.08 ? 0.6 : 0.986) + (-7.4 + out * 0.6) * h * h; p[k + 2] += (z - q[k + 2]) * fl + (b * 1.5 * W * r + dz / l * out) * h * h;
      q[k] = x; q[k + 1] = y; q[k + 2] = z;
    }
    for (let it = 0; it < 5; it++) {
      if (held) for (let c = 0; c < COLS * 3; c++) p[c] = A[c];
      for (let e = 0; e < L.length; e++) {
        const l = L[e], a = l[0] * 3, b = l[1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        if (l[3] < 0.2 && d > l[2]) continue; const s = (d - l[2]) / d * 0.5 * l[3]; const wa = held && l[0] < COLS ? 0 : held && l[1] < COLS ? 2 : 1, wb = held && l[1] < COLS ? 0 : held && l[0] < COLS ? 2 : 1;
        p[a] += dx * s * wa; p[a + 1] += dy * s * wa; p[a + 2] += dz * s * wa; p[b] -= dx * s * wb; p[b + 1] -= dy * s * wb; p[b + 2] -= dz * s * wb;
      }
      for (let i = 0; i < n; i++) {
        const k = i * 3, lo = 0.04 + (i % 3) * 0.012; if (p[k + 1] < lo) p[k + 1] = lo;
        if (held) { const dx = p[k] - cx, dz = p[k + 2] - cz, l = Math.hypot(dx, dz) || 1e-3, R = 0.72 + 0.5 * (i / n); if (l < R) { p[k] = cx + dx / l * R; p[k + 2] = cz + dz / l * R; } }
      }
    }
  }
  _finish() {
    const { p, nrm } = this;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = (r * COLS + c) * 3, l = c ? i - 3 : i, R = c < COLS - 1 ? i + 3 : i, u = r ? i - COLS * 3 : i, d = r < ROWS - 1 ? i + COLS * 3 : i;
      const ax = p[R] - p[l], ay = p[R + 1] - p[l + 1], az = p[R + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      let x = bz * ay - by * az, y = bx * az - bz * ax, z = by * ax - bx * ay; const m = Math.sqrt(x * x + y * y + z * z) || 1; nrm[i] = x / m; nrm[i + 1] = y / m; nrm[i + 2] = z / m;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  update(dt, m, cx, cz) {
    this.pin(m); this.acc = Math.min(this.acc + dt, 0.05); let k = 0;
    while (this.acc >= 1 / 60 && k++ < 3) { this.acc -= 1 / 60; this.step(1 / 60, cx, cz); } if (k) this._finish();
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

/** Schultermantel und hoher Fächerkragen, in Falten gelegt. */
function collarGeometry() {
  const U = 97, prof = [[1.13, -0.2], [1.1, 0.22], [0.86, 0.52], [0.5, 0.62], [0.36, 0.78], [0.5, 1.05], [0.9, 1.5], [1.36, 1.95], [1.72, 2.35]], W = prof.length, p = [], uv = [], idx = [];
  for (let i = 0; i < U; i++) {
    const u = i / (U - 1), th = GAP + (TAU - 2 * GAP) * u, back = 0.5 - 0.5 * Math.cos(th);
    for (let j = 0; j < W; j++) {
      const [r, y] = prof[j], f = Math.max(0, (j - 4) / (W - 5)), pl = 1 + 0.085 * f * Math.sin(th * 22), rr = r * pl * (j > 4 ? 0.62 + 0.38 * back : 1);
      p.push(Math.sin(th) * rr * 1.12, j > 4 ? 0.78 + (y - 0.78) * (0.2 + 0.85 * Math.pow(back, 0.9)) : y, Math.cos(th) * rr * (j < 3 ? 0.62 : 0.8) - f * 0.16); uv.push(u, j / (W - 1));
      if (i && j) { const a = (i - 1) * W + j - 1, b = i * W + j - 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ================================================================================================================ Hände
const KNU = [[0.36, 0.05, 1.08, 0.14], [0.12, 0.085, 1.16, 0.04], [-0.13, 0.07, 1.12, -0.06], [-0.36, 0.02, 1.0, -0.2]], FS = [0.95, 1.06, 1.0, 0.84, 0.98];
const basis = (z, down, out = new THREE.Quaternion()) => { const Z = z.clone().normalize(), Y = down.clone().negate().addScaledVector(Z, down.dot(Z)).normalize(), X = Y.clone().cross(Z); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
const THUMB = { p: V3(0.49, -0.06, 0.36), q: basis(V3(0.78, -0.22, 0.58), V3(-0.62, -0.62, 0.3)) };
/** Haltungen: je Finger [Grundgelenk, Mitte, Spitze, Spreizung], Reihenfolge Zeige-, Mittel-, Ring-, kleiner Finger, Daumen. */
export const POSE = {
  ruhe: [[0.25, 0.4, 0.3, 0.2], [0.35, 0.5, 0.35, 0], [0.45, 0.6, 0.4, 0], [0.5, 0.65, 0.4, -0.2], [0.2, 0.3, 0.3, 0]],
  offen: [[-0.2, 0.08, 0.1, 1], [-0.22, 0.06, 0.1, 0.3], [-0.2, 0.08, 0.1, -0.4], [-0.15, 0.1, 0.12, -1.2], [-0.25, 0, 0.1, 0]],
  flach: [[0.02, 0.03, 0.03, 0.5], [0, 0.03, 0.03, 0.1], [0.02, 0.03, 0.03, -0.2], [0.04, 0.04, 0.04, -0.6], [0, 0.1, 0.1, 0]],
  faust: [[1.45, 1.6, 1.1, 0], [1.5, 1.65, 1.1, 0], [1.5, 1.65, 1.1, 0], [1.5, 1.6, 1.1, 0], [0.8, 0.9, 0.8, 0]],
  klaue: [[-0.15, 0.95, 0.85, 1.2], [-0.1, 1.0, 0.85, 0.3], [-0.12, 1.0, 0.85, -0.5], [-0.1, 0.95, 0.85, -1.5], [0.1, 0.75, 0.7, 0]],
  zeigen: [[0, 0.04, 0.04, 0], [1.4, 1.6, 1.1, 0], [1.45, 1.6, 1.1, 0], [1.45, 1.6, 1.1, 0], [0.75, 0.8, 0.5, 0]],
  schnippen: [[0.15, 0.3, 0.2, 0.2], [0.95, 0.75, 0.45, 0], [1.4, 1.5, 1.0, 0], [1.45, 1.5, 1.0, 0], [0.75, 0.35, 0.25, 0]],
  geschnippt: [[0.1, 0.2, 0.2, 0.3], [1.55, 1.5, 0.9, 0], [1.45, 1.5, 1.0, 0], [1.45, 1.5, 1.0, 0], [0.1, 0.1, 0.1, 0]],
  greifen: [[0.75, 0.85, 0.6, 0.3], [0.8, 0.9, 0.6, 0], [0.8, 0.9, 0.6, 0], [0.8, 0.85, 0.6, -0.3], [0.45, 0.6, 0.5, 0]],
  schlaff: [[0.5, 0.75, 0.5, 0.1], [0.6, 0.8, 0.5, 0], [0.6, 0.85, 0.55, 0], [0.55, 0.8, 0.5, -0.1], [0.3, 0.4, 0.3, 0]],
};
const SX = new THREE.Matrix4().makeScale(-1, 1, 1), QX = new THREE.Quaternion(), QY = new THREE.Quaternion(), AX = V3(1, 0, 0), AY = V3(0, 1, 0), ONE = V3(1, 1, 1);
export class Hand {
  constructor(i) {
    this.i = i; this.side = i % 2 ? -1 : 1; this.scale = i < 2 ? 1.22 : 1.08; this.on = i < 2; this.show = i < 2 ? 1 : 0;
    this.pos = V3(0, -6, 0); this.vel = V3(); this.q = new THREE.Quaternion(); this.want = V3(0, 3, 0); this.wq = new THREE.Quaternion();
    this.stiff = 7; this.turn = 9; this.cur = POSE.ruhe.map((a) => a.slice()); this.goal = POSE.ruhe; this.quick = 10; this.busy = false; this.limp = 0; this.play = 1; this.shake = 0; this.strings = 1; this.ph = i * 1.9 + 0.4;
    this.m = new THREE.Matrix4(); this.tips = Array.from({ length: 5 }, () => V3()); this.center = V3();
  }
  /** Ziel: Ort, Fingerrichtung, Richtung der Handfläche. */
  aim(x, y, z, fx, fy, fz, px, py, pz) { this.want.set(x, y, z); basis(_a.set(fx, fy, fz), _b.set(px, py, pz), this.wq); return this; }
  pose(name, quick = 10) { this.goal = typeof name === 'string' ? POSE[name] : name; this.quick = quick; return this; }
  snap() { this.pos.copy(this.want); this.q.copy(this.wq); this.vel.set(0, 0, 0); }
  update(dt, t) {
    this.show = clamp(this.show + (this.on ? dt * 2.2 : -dt * 3), 0, 1);
    if (this.limp > 0) {                                         // fällt, liegt
      this.vel.y -= 15 * dt; this.vel.x *= Math.exp(-dt * 1.5); this.vel.z *= Math.exp(-dt * 1.5); this.pos.addScaledVector(this.vel, dt); const lo = 0.34 * this.scale;
      if (this.pos.y < lo) { this.pos.y = lo; this.vel.y *= -0.22; this.vel.x *= 0.6; this.vel.z *= 0.6; } this.q.slerp(this.wq, 1 - Math.exp(-dt * 4)); this.goal = POSE.schlaff;
    } else {
      const k = this.stiff * this.stiff, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
      for (let i = 0; i < n; i++) { this.vel.addScaledVector(_a.copy(this.want).sub(this.pos), k * h).multiplyScalar(Math.exp(-2 * this.stiff * 0.92 * h)); this.pos.addScaledVector(this.vel, h); }
      this.q.slerp(this.wq, 1 - Math.exp(-dt * this.turn));
    }
    const e = 1 - Math.exp(-dt * this.quick);
    for (let f = 0; f < 5; f++) for (let j = 0; j < 4; j++) { let g = this.goal[f][j]; if (this.play > 0 && j < 3 && !this.limp) g += this.play * 0.3 * Math.max(-0.4, Math.sin(t * (2.1 + f * 0.37) + f * 1.7 + this.ph - j * 0.5)); this.cur[f][j] += (g - this.cur[f][j]) * e; }
  }
}
const _a = V3(), _b = V3(), _c = V3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _f = new THREE.Matrix4();

class HandRig {
  constructor(parent, geo, mat, n = 4) {
    this.hands = Array.from({ length: n }, (_, i) => new Hand(i)); this.inst = {};
    const L = geo.palm.clone(); { const p = L.attributes.position, q = L.attributes.normal, ix = L.index; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); q.setX(i, -q.getX(i)); } for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); } this.mirror = L; }
    for (const [k, g, c] of [['palmR', geo.palm, n / 2], ['palmL', L, n / 2], ['cuff', geo.cuff, n], ['f1', geo.f1, n * 5], ['f2', geo.f2, n * 5], ['f3', geo.f3, n * 5]]) {
      const m = this.inst[k] = new THREE.InstancedMesh(g, mat, c); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = `thale_${k}`; parent.add(m);
    }
  }
  update(dt, t) {
    const I = this.inst;
    for (const h of this.hands) {
      h.update(dt, t); const s = h.scale * h.show * h.show * (3 - 2 * h.show), j = h.shake;
      _a.copy(h.pos); if (j) _a.add(_b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(j));
      h.m.compose(_a, h.q, _b.setScalar(Math.max(1e-4, s))); (h.side > 0 ? I.palmR : I.palmL).setMatrixAt(h.i >> 1, h.m); I.cuff.setMatrixAt(h.i, h.m); h.center.set(0, 0, 0.8).applyMatrix4(h.m);
      for (let f = 0; f < 5; f++) {
        const c = h.cur[f], S = FS[f];
        if (f < 4) { const K = KNU[f]; QY.setFromAxisAngle(AY, K[3] + c[3] * 0.16); _f.compose(_c.set(K[0], K[1], K[2]), QY, ONE); } else _f.compose(THUMB.p, THUMB.q, ONE);
        _n.makeScale(S, S, S); _f.multiply(_n);
        const put = (inst, ang, len) => { _f.multiply(_n.makeRotationFromQuaternion(QX.setFromAxisAngle(AX, ang))); _m.copy(h.m); if (h.side < 0) _m.multiply(SX).multiply(_f).multiply(SX); else _m.multiply(_f); inst.setMatrixAt(h.i * 5 + f, _m); _f.multiply(_n.makeTranslation(0, 0, len)); };
        put(I.f1, c[0], 0.6); put(I.f2, c[1], 0.44); put(I.f3, c[2], 0.74);
        const T = h.tips[f].setFromMatrixPosition(_f); if (h.side < 0) T.x = -T.x; T.applyMatrix4(h.m);
      }
    }
    for (const k in I) I[k].instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const k in this.inst) this.inst[k].dispose(); this.mirror.dispose(); }
}

// ================================================================================================================ der Leib
const NEEDLES = 13;
export class ThaleBody {
  static async load() { const gltf = await G.assets.loadGLB(THALE_GLB), geo = {}; gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; }); return new ThaleBody(geo); }
  constructor(geo) {
    this.geo = geo; const g = this.group = new THREE.Group(); g.name = 'thale';
    const U = this.U = thaleUniforms(); this.mat = porcelainMaterial(U);
    const mesh = (n, p) => { const m = new THREE.Mesh(geo[n], this.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; p.add(m); return m; };
    this.bust = new THREE.Group(); g.add(this.bust); this.bust.scale.setScalar(1.12); mesh('bust', this.bust);
    this.shoulders = [1, -1].map((s) => { const b = mesh('bobbin', this.bust); b.position.set(s * 1.12, 0.3, -0.03); b.scale.set(0.62, 0.5, 0.62); b.rotation.z = s * -0.5; return b; });
    this.collarGeo = collarGeometry(); this.collarMat = robeMaterial(U, true); const c = new THREE.Mesh(this.collarGeo, this.collarMat); c.castShadow = c.receiveShadow = true; this.bust.add(c); this.collar = c;
    this.head = new THREE.Group(); g.add(this.head); this.head.scale.setScalar(1.22); this.yarn = mesh('head', this.head); this.maskA = mesh('mask_a', this.head); this.maskB = mesh('mask_b', this.head);
    this.halo = new THREE.InstancedMesh(geo.needle, this.mat, NEEDLES); this.halo.frustumCulled = false; this.halo.castShadow = true; this.head.add(this.halo);
    this.robe = new Robe(g, U); this.rig = new HandRig(g, geo, this.mat); this.hands = this.rig.hands; this.threads = new Threads(g);
    this.mats = [this.mat, this.robe.mat, this.collarMat];
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.lift = 0; this.liftTo = 1; this.look = V3(0, 1, 6); this._look = V3(0, 1, 6);
    this.tilt = 0; this.tiltTo = 0; this.spread = 0.3; this.spreadTo = 0.3; this.lean = V3(); this.bob = 1; this.shiver = 0; this.droop = 0; this.droopTo = 0; this.dead = false; this.cut = 0;
    this.glow = new THREE.Color(GOLDEN); this.loose = []; this.t = Math.random() * 9; this.extra = null; this._p = V3(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._lp = V3();
  }
  get headPos() { return this._p.setFromMatrixPosition(this.head.matrix); }
  /** Örtlich zum Leib (f vor, s rechts, y Höhe) → Weltpunkt. */
  at(f, s, y, out = V3()) { const S = Math.sin(this.yaw), C = Math.cos(this.yaw); return out.set(this.pos.x + S * f + C * s, y, this.pos.z + C * f - S * s); }
  place(x, z, yaw, heap = false) {
    this.pos.set(x, 0, z); this._lp.copy(this.pos); this.vel.set(0, 0, 0); this.yaw = yaw; this._body(0.0001); this.robe.reset(this.bust.matrix, heap);
    for (const h of this.hands) if (!h.busy) { this.restHand(h); h.snap(); }
  }
  /** Ruhehaltung: die Hände schweben neben ihm und spielen auf den Fäden. */
  restHand(h) {
    const s = h.side, up = h.i < 2, t = this.t, w = Math.sin(t * 1.1 + h.ph) * 0.28, f = up ? 1.5 : 0.2, d = up ? 3.0 : 3.9, y = up ? 3.5 : 5.9; const p = this.at(f + Math.sin(t * 0.7 + h.ph) * 0.25, s * d, y + w, _c.clone()), S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    h.aim(p.x, p.y, p.z, S * 0.75 - C * s * 0.35, up ? 0.35 : 0.5, C * 0.75 + S * s * 0.35, S * 0.25, -1, C * 0.25); h.pose('ruhe', 8); h.stiff = 5.5; h.turn = 6; h.play = 1; h.shake = 0;
  }
  _body(dt) {
    const t = this.t, e = (k) => 1 - Math.exp(-dt * k); this.lift += (this.liftTo - this.lift) * e(this.dead ? 5 : 3.2); this.droop += (this.droopTo - this.droop) * e(5); this.tilt += (this.tiltTo - this.tilt) * e(4); this.spread += (this.spreadTo - this.spread) * e(5);
    if (dt > 0.002) { this.vel.lerp(_a.copy(this.pos).sub(this._lp).divideScalar(dt), e(5)); this._lp.copy(this.pos); if (this.vel.length() > 14) this.vel.setLength(14); }
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), vf = this.vel.x * S + this.vel.z * C, vs = this.vel.x * C - this.vel.z * S, live = this.dead ? 0 : 1;
    this.lean.x += ((vf * 0.05 + this.droop * 0.75 + (this.leanTo || 0)) - this.lean.x) * e(4); this.lean.z += (-vs * 0.05 - this.lean.z) * e(4);
    const bob = live * this.bob * Math.sin(t * 1.25) * 0.16, j = () => (this.shiver ? (Math.random() - 0.5) * this.shiver : 0), y = 0.5 + this.lift * 3.1 - this.droop * 1.5 + bob;
    const B = this.bust; B.position.set(this.pos.x + j(), y, this.pos.z + j()); B.rotation.copy(this._e.set(this.lean.x, this.yaw + Math.sin(t * 0.6) * 0.06 * live, this.lean.z)); B.updateMatrix();
    const H = this.head; if (!this.headFree) {
      _a.set(0, 1.5, 0.1).applyMatrix4(B.matrix); H.position.copy(_a); this._look.lerp(this.look, e(6)); const dx = this._look.x - _a.x, dy = this._look.y - _a.y, dz = this._look.z - _a.z; let yy = Math.atan2(dx, dz) - this.yaw; yy = Math.atan2(Math.sin(yy), Math.cos(yy)); yy = clamp(yy, -1.1, 1.1);
      H.rotation.copy(this._e.set(clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.62) * (1 - this.droop) + this.droop * 0.95 + j(), this.yaw + yy, this.tilt + Math.sin(t * 0.83) * 0.07 * live + j())); H.updateMatrix();
    }
    for (let i = 0; i < NEEDLES; i++) {
      const u = i / (NEEDLES - 1) * 2 - 1, long = i % 2 ? 0.66 : 1, a = u * (0.9 + this.spread * 1.1), r = 0.62 + this.spread * 0.4 + 0.05 * Math.sin(t * 2 + i * 1.3) * live, s = (0.7 + 0.3 * this.spread) * long;
      _m.compose(_a.set(Math.sin(a) * r, Math.cos(a) * r * 1.1 + 0.05, -0.34 - Math.abs(u) * 0.1), this._q.setFromEuler(new THREE.Euler(-0.18 - this.spread * 0.1, 0, -a)), _b.set(1.5, s, 1.5)); this.halo.setMatrixAt(i, _m);
    }
    this.halo.instanceMatrix.needsUpdate = true;
  }
  /** Die rechte Maskenhälfte springt ab. */
  breakMask() { if (this.maskB.parent !== this.head) return; this.group.attach(this.maskB); this.loose.push({ m: this.maskB, v: V3(Math.cos(this.yaw) * 3 + Math.sin(this.yaw) * 2, 4, -Math.sin(this.yaw) * 3 + Math.cos(this.yaw) * 2), w: V3(5, 3, 6), lo: 0.16 }); }
  /** Alles fällt: Robe, Brust, Maske, Hände. */
  collapse() {
    this.dead = true; this.liftTo = -0.02; this.droopTo = 0.35; this.robe.held = 0; this.robe.flare = 0; this.headFree = true; this.cut = 1;
    for (const h of this.hands) { h.limp = 1; h.play = 0; h.busy = true; h.shake = 0; h.wq.setFromEuler(new THREE.Euler(0.12, Math.random() * TAU, h.side * 0.25)); }
    this.loose.push({ m: this.head, v: V3(Math.sin(this.yaw) * 2.2, 2.2, Math.cos(this.yaw) * 2.2), w: V3(-2.2, 0.8, 1.4), lo: 0.62, rest: new THREE.Euler(-1.15, this.yaw + 0.5, 0.25, 'YXZ') });
  }
  update(dt) {
    this.t += dt; const U = this.U, th = this.threads; U.uGlow.value.lerp(this.glow, 1 - Math.exp(-dt * 2.5)); if (this.dead) U.uGlowK.value = Math.max(0.05, U.uGlowK.value - dt * 0.3);
    if (!this.dead) for (const h of this.hands) if (!h.busy && !h.limp) this.restHand(h);
    this._body(dt); this.robe.update(dt, this.bust.matrix, this.pos.x, this.pos.z); this.rig.update(dt, this.t);
    for (const o of this.loose) { o.v.y -= 13 * dt; o.m.position.addScaledVector(o.v, dt); if (o.m.position.y < o.lo) { o.m.position.y = o.lo; o.v.multiplyScalar(0.45); o.v.y = Math.abs(o.v.y) * 0.5; o.w.multiplyScalar(0.4); if (!o.hit) { o.hit = true; this.onClack?.(o.m.position); } }
      if (o.hit && o.rest) { this._q.setFromEuler(o.rest); o.m.quaternion.slerp(this._q, 1 - Math.exp(-dt * 4)); } else { o.m.rotation.x += o.w.x * dt; o.m.rotation.y += o.w.y * dt; o.m.rotation.z += o.w.z * dt; } if (o.m === this.head) this.head.updateMatrix(); }
    // ---- Fäden: Harfe, Schultern → Hände, Hände und Kopf → Dachstuhl
    th.begin(); const c = U.uGlow.value.getHex(), k = this.dead ? Math.max(0, 1 - this.cut * 1.2) : 1 - this.droop * 0.75, t = this.t, B = this.bust.matrix; if (this.dead) this.cut = Math.min(1, this.cut + dt);
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.085; th.line(_a.set(x * 1.5, 0.12, 0.53).applyMatrix4(B), _b.set(x * 0.4, -1.28, 0.33).applyMatrix4(B), { c, w: 0.011, a: this.dead ? 0.1 : 0.95, wob: 0.025, ph: i * 2 }); }
    if (k > 0.02) {
      for (const s of [1, -1]) { _a.set(s * 1.2, 0.5, -0.05).applyMatrix4(B); th.up(_a, { c, a: 0.55 * k, w: 0.018, wob: 0.02 }); }
      if (!this.headFree) { _a.set(0, 0.8, -0.2).applyMatrix4(this.head.matrix); th.up(_a, { c, a: 0.6 * k, w: 0.018 }); }
      for (const h of this.hands) {
        if (h.show < 0.3) continue; const sh = _c.set(h.side * 1.22, 0.34 - (h.i > 1 ? 0.2 : 0), -0.03).applyMatrix4(B).clone(), d = sh.distanceTo(h.pos);
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; _b.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, -0.14).applyMatrix4(h.m); th.line(sh, _b, { c, w: 0.019, a: 0.75 * k * h.show, sag: clamp(1.1 - d * 0.1, 0.05, 0.7) * (0.6 + i * 0.22) + (h.limp ? 0.5 : 0), wob: 0.03, ph: i + h.ph }); }
        if (h.strings > 0) for (let f = 0; f < 5; f++) th.up(h.tips[f], { c, a: 0.34 * k * h.strings * h.show, w: 0.011, wob: 0.05 * h.play, ph: f * 1.3 + h.ph, dx: (f - 2) * 0.12 });
      }
    }
    this.extra?.(th, c); th.end();
  }
  dispose() { this.threads.dispose(); this.robe.dispose(); this.rig.dispose(); this.halo.dispose(); this.collarGeo.dispose(); this.collarMat.dispose(); this.mat.dispose(); }
}
