// Leib der Flutwächterin Nereth (nereth.js): eine Riesin aus Wasser, in der Buchseiten, Bücher und Ketten treiben und in
// deren Brust die echte Nereth mit ihrer Kerze schläft. Modell: assets/models/rigs/nereth.glb (tools/sculpt_nereth.py).
//
// Das Netz hat kein Skelett in der Datei: 13 Gelenke werden hier aus der Ruhehaltung abgeleitet, je Bild als Matrizen gesetzt
// und im Vertex-Shader angewandt. Echte Lichtbrechung wäre ein zweites Szenenbild je Bild und für eingebaute Grafik zu teuer:
// erst schreibt ein farbloser Durchgang nur die Tiefe, dann legt ein zweiter genau eine Wasserhaut darüber (Randglanz,
// wandernde Spiegelungen, warmes Licht der Kerze von innen). Was in ihr treibt, bewegt die Grafikkarte allein.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { FX_UNIFORMS, NOISE_GLSL, FOG_VERT, FOG_FRAG } from '../render/fx/common.js';

export const NERETH_GLB = 'assets/models/rigs/nereth.glb';
export const WARM = 0xffa850, COLD = 0x7fe6e8;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

// ------------------------------------------------------------------ Gelenke der Ruhehaltung
const J = { root: 0, hip: 1, chest: 2, head: 3, upR: 4, foR: 5, haR: 6, upL: 7, foL: 8, haL: 9, hair1: 10, hair2: 11, hair3: 12 };
const BONES = 13;
const SH = V3(1.08, 5.56, 0), EL = V3(2.04, 4.25, -0.05), WR = V3(2.86, 3.02, 0.24), HDIR = V3(0.56, -0.79, 0.24).normalize();
const HSIDE = HDIR.clone().cross(V3(0, 0.2, 1)).normalize(), HNORM = HDIR.clone().cross(HSIDE);
const UDIR = EL.clone().sub(SH).normalize(), FDIR = WR.clone().sub(EL).normalize(), LU = EL.distanceTo(SH), LF = WR.distanceTo(EL);
const mirror = (v, s) => V3(v.x * s, v.y, v.z);

/** Gewichte je Ecke aus der Ruhehaltung; Haar hängt an eigenen Gelenken. */
function bindWeights(geo) {
  if (geo.attributes.aJ) return; const p = geo.attributes.position, c = geo.attributes.color, n = p.count, I = new Float32Array(n * 4), W = new Float32Array(n * 4), w = new Float64Array(BONES);
  const eN = UDIR.clone().add(FDIR).normalize(), wN = FDIR.clone().add(HDIR).normalize();
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(x), hair = c.getX(i); w.fill(0);
    const hb = hair * sstep(0.05, -0.55, z) * (1 - sstep(6.3, 6.9, y)), arm = sstep(0.8, 1.35, ax) * (1 - hair) * sstep(1.65, 1.85, y) * (1 - hb);
    if (arm > 0) { const o = x > 0 ? 4 : 7, e = sstep(-0.32, 0.32, (ax - EL.x) * eN.x + (y - EL.y) * eN.y + (z - EL.z) * eN.z), h = sstep(-0.16, 0.16, (ax - WR.x) * wN.x + (y - WR.y) * wN.y + (z - WR.z) * wN.z); w[o] = arm * (1 - e); w[o + 1] = arm * e * (1 - h); w[o + 2] = arm * e * h; }
    if (hb > 0) { const a = sstep(5.2, 6.4, y), b = sstep(3.4, 5.2, y), d = sstep(1.6, 3.4, y); w[J.head] += hb * a; w[J.hair1] += hb * (1 - a) * b; w[J.hair2] += hb * (1 - b) * d; w[J.hair3] += hb * (1 - d); }
    const r = (1 - arm) * (1 - hb), k1 = sstep(0.2, 3.1, y), k2 = sstep(3.6, 4.8, y), k3 = sstep(6.0, 6.55, y); w[J.root] += r * (1 - k1); w[J.hip] += r * k1 * (1 - k2); w[J.chest] += r * k2 * (1 - k3); w[J.head] += r * k3;
    let s = 0; for (let k = 0; k < 4; k++) { let m = 0; for (let b = 1; b < BONES; b++) if (w[b] > w[m]) m = b; I[i * 4 + k] = m; W[i * 4 + k] = w[m]; s += w[m]; w[m] = -1; } for (let k = 0; k < 4; k++) W[i * 4 + k] = Math.max(0, W[i * 4 + k]) / s;
  }
  geo.setAttribute('aJ', new THREE.BufferAttribute(I, 4)); geo.setAttribute('aW', new THREE.BufferAttribute(W, 4));
}

// ------------------------------------------------------------------ Wasser
const VERT = /* glsl */`
  #ifdef RIG
  uniform mat4 uB[13]; attribute vec4 aJ, aW;
  #endif
  #ifdef FIST
  uniform float uGrow;
  #endif
  attribute vec4 color; uniform float uT, uBoil, uAmp; varying vec3 vP, vN, vW, vRN; varying vec4 vC; ${FOG_VERT}
  invariant gl_Position;
  void main() {
    vP = position; vRN = normal; vC = color; vec3 p = position; float fl = 0.35 + color.g;
    float w = sin(p.y * 3.1 + uT * 3.4 + p.x * 1.7) * 0.5 + sin(p.y * 5.3 + uT * 4.6 - p.z * 2.3) * 0.3 + sin(p.x * 4.1 + p.z * 3.7 + uT * 2.1) * 0.35;
    float face = smoothstep(6.3, 6.6, p.y) * (1.0 - color.r);
    p += normal * (w * 0.03 * (fl + color.r * 0.5) * (1.0 - face * 0.85) * uAmp + uBoil * 0.09 * sin(p.y * 9.0 + uT * 17.0 + p.x * 6.0));
    #ifdef RIG
    mat4 m = uB[int(aJ.x)] * aW.x + uB[int(aJ.y)] * aW.y + uB[int(aJ.z)] * aW.z + uB[int(aJ.w)] * aW.w;
    vec4 W4 = modelMatrix * (m * vec4(p, 1.0)); vN = normalize(mat3(modelMatrix) * (mat3(m) * normal));
    #else
    #ifdef FIST
    p.y = p.y < 0.0 ? p.y : p.y * uGrow; p.xz *= 1.0 + (1.0 - uGrow) * 0.6;
    #endif
    vec4 W4 = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * normal);
    #endif
    vW = W4.xyz; vec4 mv = viewMatrix * W4; vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv;
  }`;
const CUT = /* glsl */`
    if (vW.y < uLevel) discard;
    float holes = uBoil > 0.01 ? fxNoise(vP.xy * 2.6 + vec2(vP.z * 2.0, -uT * 2.2)) * 0.65 + fxNoise(vP.zy * 5.0 + vec2(0.0, -uT * 3.0)) * 0.35 : 1.0;
    if (holes < uBoil * 0.62 - 0.1) discard;`;
const DEPTH_FRAG = /* glsl */`uniform float uT, uLevel, uBoil; varying vec3 vP, vW; ${NOISE_GLSL}
  void main() { ${CUT} gl_FragColor = vec4(0.0); }`;
const FRAG = /* glsl */`
  uniform sampler2D tN; uniform float uT, uLevel, uBoil, uHeartK, uEye, uGlass, uFoam; uniform vec3 uHeart, uWarm, uFlash, uTint; uniform vec4 uLamp[2];
  varying vec3 vP, vN, vW, vRN; varying vec4 vC; ${FOG_FRAG} ${NOISE_GLSL}
  void main() {
    ${CUT}
    vec3 V = normalize(cameraPosition - vW); float face = smoothstep(6.35, 6.6, vP.y) * (1.0 - smoothstep(0.2, 0.7, vC.r));
    // abwärts fließende Feinwellen, von zwei Seiten aufgelegt
    float run = uT * (0.16 + 0.3 * vC.g + 0.22 * vC.r); vec2 w2 = abs(vRN.xz) + 0.001; w2 /= w2.x + w2.y;
    vec2 sc = mix(vec2(0.34, 0.2), vec2(0.6, 0.13), max(vC.r, vC.g * 0.7));
    vec2 a = texture2D(tN, vP.zy * sc + vec2(0.0, run)).xy * 2.0 - 1.0, b = texture2D(tN, vP.xy * sc + vec2(0.37, run * 1.13)).xy * 2.0 - 1.0;
    vec3 N = normalize(normalize(vN) + (vec3(0.0, a.y, a.x) * w2.x + vec3(b.x, b.y, 0.0) * w2.y) * (0.95 - face * 0.72));
    float nv = clamp(dot(N, V), 0.0, 1.0), rim = 1.0 - nv, fres = 0.03 + 0.97 * rim * rim * rim * rim;
    vec3 R = reflect(-V, N);
    // erdachte Umgebung: dunkler Grund, fahles Gewölbelicht, wandernde helle Bänder
    float band = smoothstep(0.6, 0.86, fxNoise(R.xz * 2.6 + vec2(R.y * 2.4, uT * 0.13)));
    vec3 env = mix(vec3(0.006, 0.03, 0.04), vec3(0.09, 0.3, 0.36), smoothstep(-0.4, 0.95, R.y)) + band * vec3(0.3, 0.72, 0.78) * smoothstep(-0.5, 0.4, R.y);
    vec3 col = mix(vec3(0.003, 0.06, 0.085), vec3(0.02, 0.27, 0.33), pow(rim, 1.4)) * uTint;
    // Lichtfäden, die durch das Wasser laufen
    float cx = vP.x * 2.2 + vP.z * 1.7, c1 = 1.0 - abs(sin(cx + sin(vP.y * 2.1 + uT * 1.6) * 1.5 + uT * 0.5)), c2 = 1.0 - abs(sin(vP.y * 2.4 + sin(cx * 1.3 - uT * 0.8) * 1.6 + uT * 1.9));
    col += vec3(0.1, 0.4, 0.42) * (pow(c1, 9.0) + pow(c2, 9.0)) * 0.3 * (1.0 - face);
    // die Kerze im Innern: Abstand des Sehstrahls zur Flamme
    vec3 tc = uHeart - cameraPosition; float hd = length(cross(-V, tc)); float heart = (exp(-hd * hd * 2.2) * 0.5 + exp(-hd * hd * 0.3) * 0.24) * uHeartK;
    col += uWarm * heart * (0.55 + 0.45 * nv);
    for (int i = 0; i < 2; i++) { vec3 L = uLamp[i].xyz - vW; float d2 = dot(L, L); L *= inversesqrt(d2); float at = uLamp[i].w / (1.0 + d2 * 0.05); col += uWarm * at * (pow(clamp(dot(R, L), 0.0, 1.0), 42.0) * 1.6 + pow(clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0), 3.0) * 0.07); }
    float spec = pow(clamp(dot(R, normalize(vec3(-0.35, 0.8, 0.3))), 0.0, 1.0), 60.0); col = mix(col, env, fres * 0.9 + 0.1) + vec3(0.75, 1.0, 1.0) * spec * 0.9;
    // Gischt: Saum, Haarspitzen, Falten, und überall wenn sie kocht
    float fn = fxNoise(vP.xy * 4.5 + vec2(vP.z * 3.0, uT * 1.7)) * 0.6 + fxNoise(vP.zy * 10.0 + vec2(0.0, uT * 2.6)) * 0.4;
    float hem = smoothstep(uLevel + 1.35, uLevel, vW.y) * vC.g; float foam = smoothstep(0.8 - 0.36 * hem - uFoam * 0.25, 1.0, fn + hem * 0.2) + uBoil * smoothstep(0.35, 0.7, fn) * 0.8;
    col = mix(col, vec3(0.38, 0.64, 0.67), clamp(foam, 0.0, 1.0) * 0.62);
    float ey = vC.b; col *= 1.0 - smoothstep(0.35, 0.8, (1.0 - vC.a)) * 0.45; col += (vec3(0.5, 1.0, 1.0) * 1.9) * ey * ey * uEye + uFlash;
    float al = uGlass + (0.97 - uGlass) * clamp(rim * rim * 1.25, 0.0, 1.0); al += vC.r * 0.2 + face * 0.22 + foam * 0.4 + spec * 0.6 + band * fres * 0.5 + ey; al *= 1.0 - uBoil * 0.72; al = max(al, heart * 0.3);
    gl_FragColor = vec4(mix(col, uFogColor, vFog), clamp(al, 0.0, 1.0));
  }`;

export const waterUniforms = () => ({
  uT: FX_UNIFORMS.uTime, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity, tN: { value: G.assets.tex('detailNormal') }, uLevel: { value: 0 }, uBoil: { value: 0 }, uAmp: { value: 1 }, uFoam: { value: 0 }, uGlass: { value: 0.46 },
  uHeart: { value: V3(0, -99, 0) }, uHeartK: { value: 0 }, uWarm: { value: new THREE.Color(1.0, 0.5, 0.17) }, uFlash: { value: new THREE.Color(0) }, uTint: { value: new THREE.Color(1, 1, 1) }, uEye: { value: 1 }, uLamp: { value: [new THREE.Vector4(), new THREE.Vector4()] },
});
/** Zwei Netze: erst nur Tiefe, dann eine einzige Wasserhaut. */
function waterPair(geo, uniforms, defines) {
  const depth = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VERT, fragmentShader: DEPTH_FRAG, colorWrite: false, transparent: true }), skin = new THREE.ShaderMaterial({ uniforms, defines, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
  const a = new THREE.Mesh(geo, depth), b = new THREE.Mesh(geo, skin); a.renderOrder = 3; b.renderOrder = 4; a.frustumCulled = b.frustumCulled = false; return { a, b, depth, skin };
}

// ------------------------------------------------------------------ was in ihr treibt
const INNER = /* glsl */`
  uniform mat4 uB[13]; uniform float uT, uFill; uniform vec3 uHeart; varying vec3 vN, vW, vI; varying vec2 vQ; varying float vK; ${FOG_VERT}
  mat4 bodyMat(float y) { float k1 = smoothstep(0.2, 3.1, y), k2 = smoothstep(3.6, 4.8, y); return uB[0] * (1.0 - k1) + uB[1] * (k1 * (1.0 - k2)) + uB[2] * k2; }
  float girth(float y) { return y < 1.8 ? mix(2.1, 1.05, smoothstep(0.0, 1.8, y)) : y < 4.3 ? mix(1.05, 0.5, smoothstep(1.8, 4.2, y)) : mix(0.5, 0.66, smoothstep(4.3, 5.0, y)); }
  mat3 rotY(float a) { float s = sin(a), c = cos(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
  mat3 rotX(float a) { float s = sin(a), c = cos(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }`;
const INNER_FRAG = /* glsl */`
  uniform vec3 uHeart, uWarm, uFlash; uniform float uHeartK, uLevel, uT; varying vec3 vN, vW, vI; varying vec2 vQ; varying float vK; ${FOG_FRAG}
  void main() {
    if (vW.y < uLevel || vK < 0.02) discard; vec3 c = vI; vec3 N = normalize(gl_FrontFacing ? vN : -vN);
    #ifdef PAGE
    vec2 q = vQ; float edge = step(0.09, q.x) * step(q.x, 0.91) * step(0.07, q.y) * step(q.y, 0.93); float ln = step(0.5, fract(q.y * 15.0)) * step(fract(sin(floor(q.y * 15.0) * 12.9 + vK * 7.0) * 43.7) * 0.5 + 0.1, 1.0 - q.x) ; c *= 1.0 - 0.6 * ln * edge;
    #endif
    vec3 L = uHeart - vW; float d2 = dot(L, L); float nl = dot(N, L * inversesqrt(d2));
    vec3 col = c * (vec3(0.05, 0.19, 0.22) * (0.75 + 0.25 * N.y) + uWarm * (0.25 + 0.75 * abs(nl)) * uHeartK * 3.2 / (0.6 + d2)) + uFlash * 0.5;
    gl_FragColor = vec4(mix(col, uFogColor, vFog), 1.0);
  }`;
function innerMat(U, main, defines = {}) { return new THREE.ShaderMaterial({ uniforms: U, defines, side: THREE.DoubleSide, vertexShader: INNER + main, fragmentShader: INNER_FRAG }); }
const PAGE_V = /* glsl */`attribute vec4 aS; void main() { float y = 0.35 + 5.0 * fract(aS.x + uT * 0.018 * (0.6 + aS.w)); float r = girth(y) * 0.82 * sqrt(0.15 + 0.85 * aS.y); float ch = smoothstep(3.3, 3.9, y); r = mix(r, girth(y) * 0.9, ch); float a = aS.z * 6.2832 + uT * (0.35 + 0.5 * aS.w) * (aS.w > 0.5 ? 1.0 : 0.8);
  vec3 p = position; p.z += sin(p.y * 7.0 + uT * 2.0 + aS.x * 30.0) * 0.05 + p.x * p.x * 0.5; float s = (0.75 + 0.5 * aS.w) * uFill * (1.0 - 0.45 * ch) * (ch > 0.5 && aS.w > 0.45 ? 0.0 : 1.0); p *= s; vec3 n = normal; mat3 m = rotY(a + aS.y * 5.0 + sin(uT * 0.7 + aS.z * 9.0)) * rotX(aS.w * 6.0 + uT * 0.6 * (aS.y - 0.5)); p = m * p; n = m * n;
  p += vec3(sin(a) * r, y, cos(a) * r); mat4 M = bodyMat(y); vec4 W = modelMatrix * (M * vec4(p, 1.0)); vN = mat3(modelMatrix) * (mat3(M) * n); vW = W.xyz; vQ = uv; vK = s; vI = vec3(0.78, 0.7, 0.52) * (0.75 + 0.4 * aS.y); vec4 mv = viewMatrix * W; vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv; }`;
const BOOK_V = /* glsl */`attribute vec4 aS; attribute vec4 color; attribute vec3 aC; void main() { float y = 0.5 + aS.x * 3.6 + sin(uT * 0.5 + aS.z * 9.0) * 0.2; float r = girth(y) * 0.66; float a = aS.z * 6.2832 + uT * (0.18 + 0.2 * aS.w); float s = (0.9 + 0.5 * aS.w) * uFill;
  mat3 m = rotY(a + aS.w * 5.0 + uT * 0.2) * rotX(aS.y * 6.0 + uT * 0.35); vec3 p = m * (position * s) + vec3(sin(a) * r, y, cos(a) * r); mat4 M = bodyMat(y); vec4 W = modelMatrix * (M * vec4(p, 1.0)); vN = mat3(modelMatrix) * (mat3(M) * (m * normal)); vW = W.xyz; vQ = vec2(0.0); vK = s; vI = mix(color.rgb, aC * color.rgb * 1.4, color.a); vec4 mv = viewMatrix * W; vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv; }`;
const LINK_V = /* glsl */`attribute vec4 aS; attribute vec4 color; vec3 at(float u) { float y = -0.4 + 5.1 * u; float a = aS.y + u * 8.5 + uT * 0.22; float r = girth(max(y, 0.0)) * (0.86 + 0.06 * sin(u * 20.0 + uT)); return vec3(sin(a) * r, y, cos(a) * r); }
  void main() { float u = aS.x; vec3 c = at(u), t = normalize(at(u + 0.01) - c), o = normalize(cross(t, vec3(0.0, 1.0, 0.0) + t.zxy * 0.3)), k = cross(o, t); mat3 m = aS.z > 0.5 ? mat3(o, t, k) : mat3(k, t, -o); vec3 p = c + m * (position * 1.25 * uFill); mat4 M = bodyMat(max(c.y, 0.0)); vec4 W = modelMatrix * (M * vec4(p, 1.0)); vN = mat3(modelMatrix) * (mat3(M) * (m * normal)); vW = W.xyz; vQ = vec2(0.0); vK = uFill; vI = color.rgb * 1.6; vec4 mv = viewMatrix * W; vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv; }`;
function instanced(base, n, fill, extra) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv', 'color']) if (base.attributes[k]) g.setAttribute(k, base.attributes[k]); const s = new Float32Array(n * 4); for (let i = 0; i < n; i++) s.set(fill(i), i * 4); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); extra?.(g, n); g.instanceCount = n; return g;
}

/** Flamme: zum Betrachter gedrehte Fläche, flackert von selbst. Mehrere Flammen teilen sich ein Netz (Instanzen). */
export class Flames {
  constructor(n) {
    const q = new THREE.PlaneGeometry(1, 1).translate(0, 0.32, 0); this.n = n; this.at = new Float32Array(n * 4); const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); this.attr = new THREE.InstancedBufferAttribute(this.at, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aF', this.attr); g.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: FX_UNIFORMS.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`attribute vec4 aF; uniform float uT; varying vec2 vU; varying float vS, vA; void main() { vU = uv; vS = fract(dot(aF.xz, vec2(3.17, 7.31))) * 20.0; vA = aF.w; vec4 c = viewMatrix * vec4(aF.xyz, 1.0); vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 rt = normalize(cross(up, vec3(0.0, 0.0, 1.0))); float f = 1.0 + 0.09 * sin(uT * 13.0 + vS) + 0.07 * sin(uT * 23.0 + vS * 3.0); c.xyz += (rt * position.x + up * position.y * f) * aF.w; c.xyz += vec3(0.0, 0.0, 0.05); gl_Position = projectionMatrix * c; }`,
      fragmentShader: /* glsl */`uniform float uT; varying vec2 vU; varying float vS, vA; ${NOISE_GLSL} void main() { if (vA < 0.01) discard; vec2 p = vec2(vU.x - 0.5, vU.y - 0.18); p.x += (fxNoise(vec2(vS, uT * 2.2)) - 0.5) * 0.16 * smoothstep(0.0, 0.6, p.y); float w = 0.085 * smoothstep(-0.06, 0.08, p.y) * (1.0 - smoothstep(0.1, 0.52, p.y)); float b = smoothstep(w + 0.02, w * 0.35, abs(p.x)) * step(0.001, w); float core = smoothstep(w * 0.55, 0.0, abs(p.x)) * smoothstep(0.34, 0.02, p.y); float h = exp(-dot(p - vec2(0.0, 0.1), p - vec2(0.0, 0.1)) * 26.0); vec3 c = vec3(1.0, 0.42, 0.08) * b * 1.7 + vec3(1.0, 0.8, 0.42) * core * 2.6 + vec3(1.0, 0.45, 0.13) * h * 0.4; gl_FragColor = vec4(c * smoothstep(0.5, 0.3, length(vU - 0.5)), 1.0); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  set(i, x, y, z, s) { const a = this.at, o = i * 4; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = s; this.attr.needsUpdate = true; }
  dispose() { this.mesh.parent?.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}

/** Die echte Nereth: Figur aus der Datei, matt beleuchtet, löst sich am Ende in Licht auf (uFade). */
export function sleeperMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 }), U = m.userData.U = { uFade: { value: 0 }, uLit: { value: 0 } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform float uFade, uLit; ${NOISE_GLSL}`).replace('#include <color_fragment>', `#include <color_fragment>
      float nF = uFade > 0.001 ? fxFbm(vO.xy * 9.0 + vO.z * 6.0) * 0.5 + vO.y * 0.45 + 0.06 - uFade * 1.12 : 1.0; if (nF < 0.0) discard;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float nC = exp(-dot(vO - vec3(0.0, 0.62, 0.42), vO - vec3(0.0, 0.62, 0.42)) * 5.0); totalEmissiveRadiance += diffuseColor.rgb * (vec3(0.16, 0.24, 0.27) + vec3(2.6, 1.25, 0.5) * nC) * uLit + vec3(1.0, 0.6, 0.25) * smoothstep(0.07, 0.0, nF) * 1.6;`); };
  m.customProgramCacheKey = () => 'nerethSchlaf'; return m;
}

// ------------------------------------------------------------------ Arm: Feder auf das Ziel, zwei Glieder, dehnbar
class Arm {
  constructor(side) { this.side = side; this.pos = V3(); this.vel = V3(); this.to = V3(); this.dir = V3(0, -1, 0); this.dirTo = V3(0, -1, 0); this.up = V3(0, 0, 1); this.upTo = V3(0, 0, 1); this.stiff = 5; this.turn = 6; this.fat = 1; this.fatTo = 1; this.busy = false; this.task = null; this.ph = side * 1.3; this.shake = 0; this.pole = V3(side, 0.2, -0.6); }
  aim(x, y, z, dx, dy, dz, ux, uy, uz) { this.to.set(x, y, z); this.dirTo.set(dx, dy, dz).normalize(); this.upTo.set(ux, uy, uz).normalize(); return this; }
  snap() { this.pos.copy(this.to); this.vel.set(0, 0, 0); this.dir.copy(this.dirTo); this.up.copy(this.upTo); }
  step(dt) {
    const k = this.stiff * this.stiff, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { _a.copy(this.to).sub(this.pos).multiplyScalar(k).addScaledVector(this.vel, -2 * this.stiff * 0.92); this.vel.addScaledVector(_a, h); this.pos.addScaledVector(this.vel, h); }
    const e = 1 - Math.exp(-dt * this.turn); this.dir.lerp(this.dirTo, e).normalize(); this.up.lerp(this.upTo, e); this.up.addScaledVector(this.dir, -this.up.dot(this.dir)); if (this.up.lengthSq() < 1e-4) this.up.set(0.01, 0.2, 1); this.up.normalize(); this.fat += (this.fatTo - this.fat) * (1 - Math.exp(-dt * 8)); if (this.shake) this.pos.add(_a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake));
  }
}
/** Matrix: Ruheachse (dir0, Richtung up0) am Ruhepunkt → neue Achse am neuen Punkt, längs gedehnt um s, quer um w. */
const _x = V3(), _y = V3(), _z = V3();
function boneTo(out, rest, dir0, up0, at, dir, up, s, w) {
  _x.copy(dir).multiplyScalar(s); _y.copy(up).addScaledVector(dir, -up.dot(dir)).normalize(); _z.copy(dir).cross(_y).multiplyScalar(w); _y.multiplyScalar(w); out.makeBasis(_x, _y, _z).setPosition(at);
  _x.copy(dir0); _y.copy(up0).addScaledVector(dir0, -up0.dot(dir0)).normalize(); _z.copy(_x).cross(_y); _n.set(_x.x, _x.y, _x.z, -_x.dot(rest), _y.x, _y.y, _y.z, -_y.dot(rest), _z.x, _z.y, _z.z, -_z.dot(rest), 0, 0, 0, 1); return out.multiply(_n);
}
const UPREST = V3(0, 0.3, 1);

export class NerethBody {
  static async load() { const gltf = await G.assets.loadGLB(NERETH_GLB), geo = {}; gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; }); return new NerethBody(geo); }
  constructor(geo) {
    this.geo = geo; const g = this.group = new THREE.Group(); g.name = 'nereth'; bindWeights(geo.water);
    const U = this.U = waterUniforms(); this.B = Array.from({ length: BONES }, () => new THREE.Matrix4()); U.uB = { value: this.B }; U.uFill = { value: 1 }; this.hide = { value: 0 };
    const w = this.skin = waterPair(geo.water, U, { RIG: 1 }); g.add(w.a, w.b);
    let sd = 7; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const add = (gg, mt) => { const m = new THREE.Mesh(gg, mt); m.frustumCulled = false; g.add(m); return m; };
    this.pages = add(instanced(new THREE.PlaneGeometry(0.34, 0.46, 2, 5), 64, () => [R(), R(), R(), R()]), innerMat(U, PAGE_V, { PAGE: 1 }));
    const tints = [0x8a3a30, 0x3f6a86, 0x5a8050, 0xa07c38, 0x6a4684].map((c) => new THREE.Color(c)); this.books = add(instanced(geo.book, 9, (i) => [i / 9, R(), R(), R()], (gg, n) => { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) tints[i % 5].toArray(c, i * 3); gg.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); }), innerMat(U, BOOK_V));
    this.chain = add(instanced(geo.link, 64, (i) => [(i % 32) / 32, i < 32 ? 0 : Math.PI, i % 2, 0]), innerMat(U, LINK_V));
    this.smat = sleeperMaterial(); this.smat.userData.U.uLit.value = 1; this.sleeper = new THREE.Group(); const s = new THREE.Mesh(geo.sleeper, this.smat), c = new THREE.Mesh(geo.candle, this.smat); s.castShadow = true; c.position.set(0, 0.46, 0.34); this.candle = c; this.sleeper.add(s, c); this.figure = s; g.add(this.sleeper); this.sleeper.matrixAutoUpdate = true;
    this.flames = new Flames(1); g.add(this.flames.mesh);
    this.arms = [new Arm(1), new Arm(-1)]; this.pos = V3(); this.vel = V3(); this._lp = V3(); this.yaw = 0; this.look = V3(0, 2, 8); this._look = V3(0, 2, 8); this.t = Math.random() * 9;
    this.rise = 1; this.riseTo = 1; this.riseK = 3; this.lean = 0; this.leanTo = 0; this.bow = 0; this.bowTo = 0; this.twist = 0; this.twistTo = 0; this.roll = V3(); this.shiver = 0; this.free = false; this.heart = V3(); this.headY = V3(); this.hv = [V3(), V3(), V3()]; this.hp = [V3(), V3(), V3()]; this.hipV = V3(); this.hipP = V3(); this.fists = []; this.chestM = new THREE.Matrix4();
  }
  set level(y) { this.U.uLevel.value = y; }
  get level() { return this.U.uLevel.value; }
  at(f, s, y, out = V3()) { const S = Math.sin(this.yaw), C = Math.cos(this.yaw); return out.set(this.pos.x + S * f + C * s, y, this.pos.z + C * f - S * s); }
  place(x, z, yaw) { this.pos.set(x, 0, z); this._lp.copy(this.pos); this.vel.set(0, 0, 0); this.yaw = yaw; this.hipP.set(x, 0, z); this.hipV.set(0, 0, 0); for (const a of this.arms) if (!a.busy) { this.restArm(a); a.snap(); } this._fresh = true; }
  /** Ruhehaltung: die Arme offen neben sich, Handflächen nach oben, wie eine Wächterin. */
  restArm(a) { const t = this.t, w = Math.sin(t * 0.9 + a.ph); const p = this.at(1.5 + 0.2 * w, a.side * (2.5 + 0.12 * Math.sin(t * 0.6 + a.ph)), 3.5 + 0.25 * w, _c), S = Math.sin(this.yaw), C = Math.cos(this.yaw); a.aim(p.x, p.y, p.z, S * 0.8 + C * a.side * 0.45, 0.15, C * 0.8 - S * a.side * 0.45, S * -0.3, 1, C * -0.3); a.stiff = 4; a.turn = 4; a.fatTo = 1; a.shake = 0; }

  update(dt) {
    const t = this.t += dt, B = this.B, e = (k) => 1 - Math.exp(-dt * k); if (!(dt > 0)) return;
    this.rise += (this.riseTo - this.rise) * e(this.riseK); this.lean += (this.leanTo - this.lean) * e(4); this.bow += (this.bowTo - this.bow) * e(4); this.twist += (this.twistTo - this.twist) * e(5);
    this.vel.lerp(_a.copy(this.pos).sub(this._lp).divideScalar(dt), e(6)); this._lp.copy(this.pos); if (this.vel.length() > 12) this.vel.setLength(12);
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw), j = () => (this.shiver ? (Math.random() - 0.5) * this.shiver : 0);
    // die Hüfte schwingt dem Saum nach
    { const n = Math.max(1, Math.ceil(dt / 0.014)), h = dt / n; if (this._fresh) { this.hipP.copy(this.pos); this.hipV.set(0, 0, 0); } for (let i = 0; i < n; i++) { _a.copy(this.pos).sub(this.hipP); _a.y = 0; this.hipV.addScaledVector(_a, 46 * h).multiplyScalar(Math.exp(-7.5 * h)); this.hipP.addScaledVector(this.hipV, h); } _a.copy(this.hipP).sub(this.pos); if (_a.length() > 1.1) { _a.setLength(1.1); this.hipP.copy(this.pos).add(_a); } }
    const ox = this.hipP.x - this.pos.x, oz = this.hipP.z - this.pos.z, sw = Math.sin(t * 0.8) * 0.07, br = Math.sin(t * 1.15) * 0.05;
    B[0].compose(this.pos, _q.setFromEuler(_e.set(0, this.yaw, 0)), _b.set(1, 1, 1));
    const set = (i, rest, px, py, pz, rx, ry, rz) => { B[i].makeRotationFromEuler(_e.set(rx, ry, rz)); _a.copy(rest).applyMatrix4(B[i]); B[i].setPosition(px - _a.x, py - _a.y, pz - _a.z); };
    const lf = (ox * S + oz * C) * 0.12, ls = (ox * C - oz * S) * 0.12, L = this.lean, hipY = 3.5 + br - Math.abs(L) * 0.3;
    _b.set(0, 3.5, 0); set(1, _b, this.pos.x + ox + S * L * 1.1 + C * sw + j(), hipY, this.pos.z + oz + C * L * 1.1 - S * sw + j(), lf + L * 0.35 + this.bow * 0.4, this.yaw + this.twist * 0.4, -ls);
    _b.set(0, 4.5, 0).applyMatrix4(B[1]); const cx = _b.x, cy = _b.y, cz = _b.z; _b.set(0, 4.5, 0); set(2, _b, cx, cy + br * 0.5, cz, lf * 1.6 + L * 0.8 + this.bow + Math.sin(t * 1.15 + 0.5) * 0.02, this.yaw + this.twist, -ls * 1.8 + Math.sin(t * 0.55) * 0.03);
    this.chestM.copy(B[2]);
    // Kopf folgt dem Blick
    _c.set(0, 6.35, 0.02).applyMatrix4(B[2]); this._look.lerp(this.look, e(4)); const dx = this._look.x - _c.x, dy = this._look.y - _c.y - 0.5, dz = this._look.z - _c.z; let yy = Math.atan2(dx, dz) - this.yaw; yy = clamp(Math.atan2(Math.sin(yy), Math.cos(yy)), -1.0, 1.0); const px = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.55);
    _b.set(0, 6.35, 0.02); set(3, _b, _c.x, _c.y, _c.z, px * (1 - this.bow * 0.5) + this.bow * 0.6 + j(), this.yaw + yy, Math.sin(t * 0.7) * 0.05); this.headY.set(0, 6.9, 0.2).applyMatrix4(B[3]);
    // Arme
    for (let i = 0; i < 2; i++) {
      const A = this.arms[i], s = A.side, o = i ? 7 : 4; if (!A.busy) this.restArm(A); A.step(dt); const sh = _c.copy(mirror(SH, s)).applyMatrix4(B[2]), d = _d.copy(A.pos).sub(sh); let D = Math.max(0.6, d.length()); const st = Math.max(1, D / (LU + LF) * 1.02), l1 = LU * st, l2 = LF * st; D = Math.min(D, (l1 + l2) * 0.999); d.normalize();
      const ca = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), po = _b.set(C * s * 0.9 - S * 0.5, -0.75, -S * s * 0.9 - C * 0.5); po.addScaledVector(d, -po.dot(d)).normalize(); const elb = V3().copy(sh).addScaledVector(d, l1 * ca).addScaledVector(po, l1 * sa), u1 = elb.clone().sub(sh).normalize(), u2 = A.pos.clone().sub(elb).normalize(), up = V3(S, 0.35, C), f = A.fat;
      boneTo(B[o], mirror(SH, s), mirror(UDIR, s), UPREST, sh, u1, up, st, (0.5 + 0.5 * f) / Math.sqrt(Math.sqrt(st))); boneTo(B[o + 1], mirror(EL, s), mirror(FDIR, s), UPREST, elb, u2, up, st, f / Math.sqrt(Math.sqrt(st))); const hn = s > 0 ? HNORM : mirror(HNORM, -1); boneTo(B[o + 2], mirror(WR, s), mirror(HDIR, s), hn, A.pos, A.dir, A.up, f, f); A.hand = (A.hand || V3()).copy(A.pos).addScaledVector(A.dir, 0.5 * f);
    }
    // Haar: drei träge Glieder hinter Kopf und Rücken
    const HR = [[0, 5.7, -0.75], [0, 4.2, -1.05], [0, 2.6, -1.4]], src = [2, 1, 1]; for (let i = 0; i < 3; i++) {
      _b.set(...HR[i]).applyMatrix4(B[src[i]]); _b.x += Math.sin(t * (0.9 + i * 0.2) + i) * 0.1 * (i + 1); const P = this.hp[i], Q = this.hv[i]; if (this._fresh) { P.copy(_b); Q.set(0, 0, 0); } const n = Math.max(1, Math.ceil(dt / 0.014)), h = dt / n, k = [60, 34, 20][i]; for (let m = 0; m < n; m++) { _a.copy(_b).sub(P); Q.addScaledVector(_a, k * h).multiplyScalar(Math.exp(-5.5 * h)); P.addScaledVector(Q, h); } _a.copy(P).sub(_b); if (_a.length() > 1.3) P.copy(_b).add(_a.setLength(1.3));
      _a.copy(P).sub(_b); const yf = this.yaw + this.twist * 0.5; _b.set(...HR[i]); set(10 + i, _b, P.x, P.y, P.z, (_a.x * S + _a.z * C) * -0.15 + lf, yf, 0);
    }
    this._fresh = false;
    // Aufsteigen und Versinken: alles um den Fußpunkt stauchen
    const r = this.rise, lv = this.level; if (r < 0.999 || lv > 0.01) { const k = Math.max(0.001, r), wd = 1 + (1 - k) * 0.55; _m.makeTranslation(this.pos.x, lv, this.pos.z).scale(_a.set(wd, k, wd)).multiply(_n.makeTranslation(-this.pos.x, -lv * 0.55, -this.pos.z)); for (const b of B) b.premultiply(_m); }
    const vis = r > 0.02; this.skin.a.visible = this.skin.b.visible = vis; this.pages.visible = this.books.visible = this.chain.visible = vis && this.U.uFill.value > 0.02;
    // die Schlafende in der Brust
    const Z = this.sleeper; if (!this.free) { Z.visible = r > 0.35; _a.set(0, 4.1 + Math.sin(t * 0.7) * 0.06, 0.06).applyMatrix4(B[2]); Z.position.copy(_a); Z.quaternion.setFromEuler(_e.set(this.lean * 0.4 + Math.sin(t * 0.5) * 0.05, this.yaw + Math.sin(t * 0.3) * 0.25, Math.sin(t * 0.43) * 0.06)); Z.scale.setScalar(0.95 * clamp(r * 1.4 - 0.4, 0.01, 1)); }
    Z.updateMatrixWorld(true); this.heart.set(0, 0.27, 0).applyMatrix4(this.candle.matrixWorld); this.U.uHeart.value.copy(this.heart); const gScale = Math.max(0.1, this.group.scale.y || 1); const fs = (this.flameK ?? 1) * Z.scale.x * gScale * (Z.visible ? 1 : 0); this.flames.set(0, this.heart.x, this.heart.y - 0.02 * gScale, this.heart.z, 0.62 * fs); this.U.uHeartK.value = (this.heartK ?? 1) * (Z.visible ? 1 : 0) * (0.94 + 0.06 * Math.sin(t * 11) * Math.sin(t * 7.3));
    for (const f of this.fists) f.update(dt, lv);
  }
  /** Wasserfaust aus dem Vorrat. */
  fist() { let f = this.fists.find((q) => !q.on); if (!f) { f = new Fist(this); this.fists.push(f); } f.on = true; return f; }
  dispose() { for (const f of this.fists) f.dispose(); this.skin.depth.dispose(); this.skin.skin.dispose(); for (const m of [this.pages, this.books, this.chain]) { m.geometry.dispose(); m.material.dispose(); } this.flames.dispose(); this.smat.dispose(); this.group.clear(); }
}

/** Arm aus Wasser, der irgendwo aus dem Becken schießt, ausholt und zuschlägt. */
class Fist {
  constructor(b) { const S = b.U, U = this.U = { ...waterUniforms(), uGrow: { value: 0 }, uLamp: S.uLamp, uHeart: S.uHeart, uTint: S.uTint, uLevel: S.uLevel }; U.uGlass.value = 0.6; const w = this.w = waterPair(b.geo.fist, U, { FIST: 1 }); this.g = new THREE.Group(); this.g.add(w.a, w.b); b.group.add(this.g); this.on = false; this.g.visible = false; this.bend = 0; this.bendTo = 0; this.grow = 0; this.growTo = 0; this.k = 8; }
  start(x, z, yaw, s = 1) { this.g.visible = true; this.g.position.set(x, 0, z); this.yaw = yaw; this.bend = 0; this.bendTo = -0.25; this.grow = 0; this.growTo = 1; this.k = 7; this.g.scale.setScalar(s); return this; }
  update(dt, lv) { if (!this.on) return; const e = 1 - Math.exp(-dt * this.k); this.bend += (this.bendTo - this.bend) * e; this.grow += (this.growTo - this.grow) * e; this.U.uGrow.value = Math.max(0.02, this.grow); this.g.position.y = lv * 0.7; this.g.rotation.set(this.bend, this.yaw, 0, 'YXZ'); if (this.growTo <= 0 && this.grow < 0.03) { this.on = false; this.g.visible = false; } }
  dispose() { this.w.depth.dispose(); this.w.skin.dispose(); }
}
