// Die Halle der Flutwächterin: Becken, steigendes Wasser, Säulen, Regale, Podeste und Wandleuchter in der Zisterne des
// Versunkenen Archivs (world/areas/catacombs.js, Ebene 3). Den Kampf steuert nereth.js über arena.lair.
//
//   level      Wasserstand: −0.04 knöcheltief · 0.5 Flut bis an die Wände (nur Podeste und gestürzte Regale ragen heraus) · −0.6 trocken
//   stands     Wandleuchter: gehen an, wenn der Held kurz danebensteht; Wasser löscht sie
//   pillars    vier Säulen, Schutz vor der großen Welle; jede Welle zerbricht eine
//   Boden      nav.ground liefert Beckentiefe, Podeste und gestürzte Regale, die Spiellogik rechnet weiter flach
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/G.js';
import { FX_UNIFORMS, NOISE_GLSL, FOG_VERT, FOG_FRAG } from '../render/fx/common.js';
import { Flames, NERETH_GLB, sleeperMaterial } from './nerethBody.js';

const TAU = Math.PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const FLOOR = -0.3, SHALLOW = -0.04, FLOOD = 0.5, DRY = -0.6, POOL = 15.05;
const TOP = 0.65;                                            // Höhe der Podeste über der Nullebene
const CANDLES = [[0, 2.42, 0], [0.36, 2.2, 0], [-0.36, 2.2, 0], [0, 2.2, 0.36], [0, 2.2, -0.36]];      // Dochte, wie in tools/sculpt_nereth.py
const STANDS = [0.6, 1.3, 2.78, 3.5, 4.95, 5.68], PILLARS = [1, 3, 5, 7].map((k) => k * Math.PI / 4), PODESTS = [[0.42, 7.5], [Math.PI + 0.42, 6.6]], SHELVES = [Math.PI / 2, Math.PI, -Math.PI / 2];
const SHELF = { hw: 2.3, h: 3.0, d: 0.95, r: 13.0 };

// ================================================================================================ Wasser
const SWELL = /* glsl */`float swell(vec2 p) { return (sin(p.x * 0.5 + uT * 1.1) * 0.5 + sin(p.y * 0.62 - uT * 0.9 + p.x * 0.2) * 0.5 + sin((p.x + p.y) * 1.1 + uT * 1.9) * 0.25) * uRough; }`;
const POOL_VERT = /* glsl */`uniform float uT, uLevel, uRough; varying vec3 vW; ${FOG_VERT} ${SWELL}
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); float r0 = length(position.xz); w.y = (uLevel + swell(w.xz) * smoothstep(20.0, 15.0, r0)) - max(uLevel, 0.0) * smoothstep(18.9, 20.2, r0) * 1.1; vW = w.xyz; vec4 mv = viewMatrix * w; vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv; }`;
const POOL_FRAG = /* glsl */`
  uniform sampler2D tN; uniform float uT, uLevel, uDark, uRough; uniform vec2 uC; uniform vec4 uLamp[7], uRip[8], uRock[6], uHer, uBox[3]; uniform vec3 uWarm, uSun; uniform vec4 uHero; varying vec3 vW; ${FOG_FRAG} ${NOISE_GLSL}
  float ringFoam(float d, float w) { return smoothstep(w, 0.0, d) * smoothstep(-0.25, 0.0, d); }
  void main() {
    vec2 p = vW.xz, q = p - uC; float r = length(q); float fl = r < 14.3 ? -0.3 : mix(-0.3, 0.0, smoothstep(14.3, 15.0, r)); float dep = vW.y - fl; if (dep < 0.004) discard;
    vec3 V = normalize(cameraPosition - vW);
    vec2 a = texture2D(tN, p * 0.115 + vec2(uT * 0.011, uT * 0.017)).xy * 2.0 - 1.0, b = texture2D(tN, p * 0.27 - vec2(uT * 0.021, -uT * 0.013)).xy * 2.0 - 1.0; vec2 g = (a * 0.6 + b * 0.4) * (0.32 + uRough * 1.6);
    float foam = 0.0;
    for (int i = 0; i < 8; i++) { vec4 o = uRip[i]; float t = uT - o.z; if (o.w > 0.0 && t < 3.0) { vec2 d = p - o.xy; float l = length(d) + 0.001, R = t * 3.4; float k = exp(-(l - R) * (l - R) * 3.0) * (1.0 - t / 3.0) * o.w; g += d / l * sin((l - R) * 7.0) * k * 0.8; foam += k * 0.35 * o.w; } }
    for (int i = 0; i < 6; i++) foam += ringFoam(length(p - uRock[i].xy) - uRock[i].z, 0.34) * 0.62 * uRock[i].w;
    for (int i = 0; i < 3; i++) if (uBox[i].w > 0.0) { vec2 d = p - uBox[i].xy; float s = sin(uBox[i].z), c = cos(uBox[i].z); d = abs(vec2(c * d.x - s * d.y, s * d.x + c * d.y)) - vec2(2.35, 1.55); float bd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); foam += ringFoam(bd, 0.34) * 0.62 * uBox[i].w; }
    { float l = length(p - uHer.xy); foam += uHer.w * (smoothstep(uHer.z + 1.6, uHer.z - 0.4, l) * 0.55 + 0.45 * smoothstep(0.4, 0.0, abs(l - uHer.z - 0.5 - 0.35 * sin(uT * 1.3)))); vec2 d = (p - uHer.xy) / (l + 0.01); g += vec2(-d.y, d.x) * uHer.w * 0.35 * exp(-l * 0.22) * sin(l * 2.2 - uT * 3.0); }
    { float l = length(p - uHero.xy); float k = exp(-l * 1.6) * uHero.z; g += (p - uHero.xy) / (l + 0.05) * sin(l * 9.0 - uT * 9.0) * k; foam += smoothstep(0.75, 0.4, l) * smoothstep(0.25, 0.45, l) * (0.25 + 0.4 * uHero.z) * step(0.1, dep); }
    vec3 N = normalize(vec3(g.x, 1.0, g.y)); float nv = clamp(dot(N, V), 0.0, 1.0), fr = 0.03 + 0.97 * pow(1.0 - nv, 4.0); vec3 R = reflect(-V, N);
    float murk = 1.0 - exp(-dep * 2.1); vec3 col = mix(vec3(0.012, 0.085, 0.1), vec3(0.004, 0.032, 0.048), murk) * uDark; col += uDark * fr * mix(vec3(0.03, 0.12, 0.15), vec3(0.12, 0.32, 0.36), smoothstep(0.55, 0.9, fxNoise(R.xz * 3.2 + p * 0.06)));
    // Lichtnetz am Grund, im flachen Wasser am stärksten
    vec2 c = p * 0.95 + g * 1.4; float w1 = 1.0 - abs(sin(c.x * 1.6 + sin(c.y * 1.2 + uT * 0.35) * 1.8 + uT * 0.3)), w2 = 1.0 - abs(sin(c.y * 1.8 + sin(c.x * 1.1 - uT * 0.4) * 1.9 - uT * 0.26)); float ca = pow(w1, 8.0) + pow(w2, 8.0); float patch1 = smoothstep(0.3, 0.75, fxNoise(p * 0.22 + uT * 0.03)); col += vec3(0.05, 0.2, 0.2) * ca * patch1 * exp(-dep * 1.6) * 0.55 * uDark;
    // Flammen spiegeln sich und legen einen warmen Schein aufs Wasser
    for (int i = 0; i < 7; i++) { vec4 L = uLamp[i]; if (L.w > 0.0) { vec3 l = vec3(L.x, L.y, L.z) - vW; float d2 = dot(l, l); l *= inversesqrt(d2); float s = clamp(dot(R, l), 0.0, 1.0); s *= s; s *= s; s *= s; s *= s; col += uWarm * L.w * (s * s * 3.0 + 0.9 / (2.5 + d2)); } }
    { vec3 l = uSun - vW; l = normalize(l); float s = clamp(dot(R, l), 0.0, 1.0); s *= s; s *= s; s *= s; s *= s; s *= s; col += vec3(1.0, 0.75, 0.45) * s * uHero.w; }
    float fn = fxNoise(p * 3.1 + vec2(uT * 0.4, -uT * 0.3)) * 0.6 + fxNoise(p * 8.0 - uT * 0.5) * 0.4; foam += smoothstep(0.16, 0.02, dep) * 0.7 * step(14.0, r) * step(r, 18.0) + uRough * smoothstep(0.62, 0.9, fn) * 1.2; foam = smoothstep(0.25, 0.85, foam * (0.45 + fn)); col = mix(col, vec3(0.42, 0.66, 0.68) * (0.25 + 0.75 * uDark), foam * 0.6);
    float al = mix(0.42, 0.9, murk) + fr * 0.4 + foam * 0.5; gl_FragColor = vec4(mix(col, uFogColor, vFog), clamp(al * smoothstep(0.004, 0.05, dep), 0.0, 1.0));
  }`;

// ------------------------------------------------------------------ die Wand aus Wasser
const WALL_VERT = /* glsl */`uniform float uT, uH, uDist; uniform vec4 uLee[4]; uniform vec2 uDir, uC; varying vec3 vW, vN; varying vec2 vS; varying float vK; ${FOG_VERT} ${NOISE_GLSL}
  float lee(float s) { float k = 1.0; for (int i = 0; i < 4; i++) if (uLee[i].z > 0.0) { float d = s - uLee[i].x; k *= 1.0 - uLee[i].z * exp(-d * d / 1.5) * smoothstep(uLee[i].y - 0.6, uLee[i].y + 0.9, uDist) * (1.0 - smoothstep(uLee[i].y + 7.0, uLee[i].y + 10.0, uDist)); } return k; }
  vec3 prof(vec2 u) { float s = u.x * 19.0, v = u.y; float h = uH * lee(s) * (0.86 + 0.2 * fxNoise(vec2(s * 0.35, uT * 0.8)) + 0.06 * sin(s * 1.7 + uT * 3.0)) * (1.0 - 0.35 * abs(u.x) * abs(u.x));
    float f, y; if (v < 0.5) { float a = v * 2.0; y = a * a * (3.0 - 2.0 * a); f = -5.0 * (1.0 - a) + 0.2 * a; } else { float a = (v - 0.5) * 2.0; y = 1.0 - a * a * 0.96 + 0.18 * sin(a * 3.14159); f = 0.2 + 1.15 * sin(a * 2.5) * (1.0 - a * 0.45); f -= 0.5 * a * a; } return vec3(s, y * h, f * (0.4 + h * 0.16)); }
  void main() { vec2 u = position.xy; vec3 P = prof(u), A = prof(u + vec2(0.012, 0.0)) - P, B = prof(u + vec2(0.0, 0.012)) - P; vec3 n = normalize(cross(B, A)); vec2 sd = vec2(uDir.y, -uDir.x);
    vec2 w = uC + uDir * (uDist + P.z) + sd * P.x; vW = vec3(w.x, P.y - 0.3, w.y); vN = vec3(uDir.x * n.z + sd.x * n.x, n.y, uDir.y * n.z + sd.y * n.x); vS = u; vK = P.y / max(uH, 0.01); vec4 mv = viewMatrix * vec4(vW, 1.0); vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv; }`;
const WALL_FRAG = /* glsl */`uniform sampler2D tN; uniform float uT, uH, uDark; uniform vec4 uLamp[7]; uniform vec3 uWarm; uniform vec2 uC; varying vec3 vW, vN; varying vec2 vS; varying float vK; ${FOG_FRAG} ${NOISE_GLSL}
  void main() { if (length(vW.xz - uC) > 19.2 || uH < 0.05) discard; vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; vec2 a = texture2D(tN, vec2(vS.x * 5.0, vW.y * 0.22 - uT * 0.5)).xy * 2.0 - 1.0; N = normalize(N + vec3(a.x, a.y * 0.6, a.x) * 0.6); float nv = clamp(dot(N, V), 0.0, 1.0), rim = 1.0 - nv; vec3 R = reflect(-V, N);
    vec3 col = mix(vec3(0.005, 0.05, 0.07), vec3(0.03, 0.26, 0.3), smoothstep(0.1, 1.0, vK) * 0.8 + rim * 0.4) * (0.35 + 0.65 * uDark); col += vec3(0.16, 0.4, 0.44) * smoothstep(0.6, 0.88, fxNoise(R.xz * 3.0 + vW.y * 0.4)) * (0.3 + rim) * (0.4 + 0.6 * uDark);
    for (int i = 0; i < 7; i++) if (uLamp[i].w > 0.0) { vec3 l = uLamp[i].xyz - vW; float d2 = dot(l, l); l *= inversesqrt(d2); float s = clamp(dot(R, l), 0.0, 1.0); s *= s; s *= s; s *= s; s *= s; col += uWarm * uLamp[i].w * (s * 2.0 + 1.6 / (2.0 + d2)); }
    float f = fxNoise(vec2(vS.x * 46.0, vW.y * 1.6 + uT * 5.0)) * 0.55 + fxNoise(vec2(vS.x * 110.0, vW.y * 3.4 + uT * 8.0)) * 0.45; float foam = smoothstep(0.72, 1.02, vK + f * 0.35) + smoothstep(0.62, 0.85, f) * 0.45 + smoothstep(1.1, 0.0, vW.y + 0.3) * 0.7 * f; foam = clamp(foam, 0.0, 1.0); col = mix(col, vec3(0.55, 0.8, 0.82) * (0.4 + 0.6 * uDark), foam * 0.75);
    gl_FragColor = vec4(mix(col, uFogColor, vFog), clamp((0.78 + rim * 0.2 + foam * 0.3) * smoothstep(19.2, 18.0, length(vW.xz - uC)), 0.0, 1.0)); }`;

// ------------------------------------------------------------------ Warnfläche über die ganze Halle, sichere Stellen ausgespart
const MARK_FRAG = /* glsl */`uniform float uT, uP, uA, uMode, uMax; uniform vec2 uDir; uniform vec4 uLee[4], uSafe[2], uBox[3]; varying vec2 vQ;
  float box(vec4 b) { if (b.w <= 0.0) return 9.0; vec2 d = vQ - b.xy; float s = sin(b.z), c = cos(b.z); d = abs(vec2(c * d.x - s * d.y, s * d.x + c * d.y)) - vec2(2.3, 1.5); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  void main() { float r = length(vQ); if (r > uMax) discard; float s = 9.0, run = 0.0;
    if (uMode < 0.5) { vec2 sd = vec2(uDir.y, -uDir.x); float al = dot(vQ, uDir), la = dot(vQ, sd); run = (al + 15.0) / 30.0; for (int i = 0; i < 4; i++) if (uLee[i].z > 0.0) { vec2 d = vec2(abs(la - uLee[i].x) - 1.3, abs(al - uLee[i].y - 4.1) - 3.5); s = min(s, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0)); } }
    else { run = r / uMax; for (int i = 0; i < 2; i++) s = min(s, length(vQ - uSafe[i].xy) - uSafe[i].z); for (int i = 0; i < 3; i++) s = min(s, box(uBox[i])); }
    float safe = smoothstep(0.0, -0.12, s), edge = smoothstep(0.16, 0.0, abs(s)), rimE = smoothstep(uMax - 0.4, uMax, r); float st = uMode < 0.5 ? dot(vQ, uDir) : r; float hatch = smoothstep(0.35, 0.5, abs(fract(st * 0.45 - uT * 0.9) - 0.5) * 2.0); float filled = step(run, uP), front = smoothstep(0.035, 0.0, abs(run - uP));
    vec3 c = mix(vec3(0.34, 0.05, 0.003) * (0.4 + 0.6 * filled) * (0.55 + hatch * 0.6), vec3(0.0), safe); float a = mix(0.3 + 0.25 * filled, 0.0, safe); c += vec3(0.95, 0.24, 0.015) * ((front * 0.8 + rimE * 0.6) * (1.0 - safe)); c += vec3(0.25, 0.95, 1.0) * edge * 0.95 + vec3(0.04, 0.22, 0.25) * safe * (0.7 + 0.3 * sin(uT * 6.0)); a = max(a, edge * 0.8 + safe * 0.2);
    gl_FragColor = vec4(c * uA, a * uA); }`;

// ================================================================================================ Grund und Einrichtung
function floorMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ; uniform float uWet; ${NOISE_GLSL}
      float fQ, fG, fP; void slab() { float r = length(vQ), a = atan(vQ.x, vQ.y); float k = floor(r / 1.55), n = max(1.0, floor(6.2832 * (k + 0.5) * 1.55 / 2.1)); float u = fract(a / 6.2832 * n + k * 0.37), v = fract(r / 1.55); float du = min(u, 1.0 - u) * 6.2832 * r / n, dv = min(v, 1.0 - v) * 1.55; float id = fxHash(vec2(floor(a / 6.2832 * n + k * 0.37), k + 3.0)); fG = smoothstep(0.015, 0.07, min(du, dv) - 0.03 * fxNoise(vQ * 5.0)); fQ = id; fP = smoothstep(0.46, 0.6, fxFbm(vQ * 0.33 + 4.0)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        slab(); float fN = fxFbm(vQ * 1.9), fF = fxNoise(vQ * 14.0); vec3 fc = mix(vec3(0.055, 0.07, 0.068), vec3(0.15, 0.17, 0.16), fQ * 0.55 + fN * 0.5) * (0.75 + 0.4 * fF); fc = mix(fc, vec3(0.03, 0.07, 0.04), smoothstep(0.5, 0.8, fxFbm(vQ * 0.8 + 9.0)) * 0.7); fc = mix(vec3(0.012, 0.018, 0.018), fc, fG);
        float fr = length(vQ), gl = smoothstep(0.05, 0.02, abs(fr - 2.75)) + smoothstep(0.035, 0.015, abs(fr - 2.5)) + smoothstep(0.06, 0.02, abs(fr - 9.3)); float an = atan(vQ.x, vQ.y); gl += step(abs(fr - 3.0), 0.16) * step(0.62, fxHash(vec2(floor(an * 22.0), 2.0 + floor((fr - 2.84) * 10.0)))); gl = clamp(gl, 0.0, 1.0) * (0.55 + 0.45 * fF) * smoothstep(0.2, 0.5, fN + 0.2); fc = mix(fc, vec3(0.42, 0.28, 0.09), gl * 0.8); diffuseColor.rgb = fc * mix(1.0, 0.62, uWet * fP);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.78 + 0.15 * fF, 0.12, uWet * fP);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gl * 0.6;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 0.05; vec2 t = vec2(fxFbm((vQ + vec2(e, 0.0)) * 2.6) - fxFbm(vQ * 2.6), fxFbm((vQ + vec2(0.0, e)) * 2.6) - fxFbm(vQ * 2.6)) / e * 0.22 * (1.0 - 0.85 * uWet * fP); normal = normalize(normal - (viewMatrix * vec4(t.x, 0.0, t.y, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'nerethGrund'; return m;
}
/** Stein, Holz, Eisen: Farbe je Ecke, Körnung und nasser Saum bis knapp über das Wasser. */
function propMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvO = position; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO, vWp; uniform float uLevel; ${NOISE_GLSL}`).replace('#include <color_fragment>', `#include <color_fragment>
        float pN = fxFbm(vO.xy * 3.3 + vO.z * 2.1) * 0.6 + fxNoise(vO.zy * 11.0 + vO.x * 9.0) * 0.4; diffuseColor.rgb *= 0.62 + 0.75 * pN; float pW = smoothstep(uLevel + 0.45, uLevel + 0.1, vWp.y + 0.25 * pN); diffuseColor.rgb *= 1.0 - 0.45 * pW;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, pW);');
  };
  m.customProgramCacheKey = () => 'nerethHalle'; return m;
}
/** Siegel des Archivs: offenes Buch, darüber eine Flamme, rundum Schrift. */
function sealTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.strokeStyle = g.fillStyle = '#e0ad55'; g.lineCap = 'round'; g.lineWidth = 5;
  for (const [r, w] of [[246, 4], [196, 4], [186, 1.6]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
  g.font = '600 34px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = 'WAS DAS WASSER NIMMT · BEWAHRT DAS LICHT · '; for (let i = 0; i < t.length; i++) { g.save(); g.rotate(i / t.length * TAU); g.fillText(t[i], 0, -221); g.restore(); }
  g.lineWidth = 6; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 36); g.bezierCurveTo(s * 40, 4, s * 96, 6, s * 136, 26); g.lineTo(s * 136, 118); g.bezierCurveTo(s * 96, 98, s * 40, 98, 0, 128); g.closePath(); g.stroke(); g.lineWidth = 2.5; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(s * 20, 48 + k * 17); g.quadraticCurveTo(s * 66, 26 + k * 17, s * 118, 40 + k * 17); g.stroke(); } g.lineWidth = 6; }
  g.beginPath(); g.moveTo(0, -146); g.bezierCurveTo(56, -72, 40, -14, 0, -6); g.bezierCurveTo(-40, -14, -56, -72, 0, -146); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(2, -88); g.bezierCurveTo(26, -48, 18, -22, 0, -20); g.bezierCurveTo(-18, -24, -20, -50, 2, -88); g.fill(); g.lineWidth = 2; for (let i = 0; i < 260; i++) { g.globalAlpha = Math.random() * 0.7; g.beginPath(); g.arc((Math.random() - 0.5) * 500, (Math.random() - 0.5) * 500, Math.random() * 7, 0, TAU); g.fill(); }
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x;
}

const ROLL_VERT = /* glsl */`uniform float uT, uR, uH; uniform vec2 uC, uO; uniform vec4 uGa, uGb; varying vec3 vW, vN; varying vec2 vS; varying float vK; uniform float uLevel; ${FOG_VERT} ${NOISE_GLSL}
  float gp(float a, vec2 g) { if (g.y <= 0.0) return 1.0; float d = abs(mod(a - g.x + 3.14159265, 6.2831853) - 3.14159265); return smoothstep(g.y - 0.02, g.y + 0.14, d); }
  vec3 at(vec2 u) { float a = u.x, v = u.y; float h = uH * gp(a, uGa.xy) * gp(a, uGa.zw) * gp(a, uGb.xy) * gp(a, uGb.zw) * (0.85 + 0.3 * fxNoise(vec2(a * 9.0, uT * 2.0))); float y = v < 0.0 ? pow(1.0 + v, 1.7) : pow(1.0 - v * v, 0.7); float f = v < 0.0 ? v * 1.9 : 0.12 + 0.75 * sin(v * 2.4) * (0.35 + h * 0.5); float r = uR + f; return vec3(uO.x + sin(a) * r, uLevel + y * h - 0.05, uO.y + cos(a) * r); }
  void main() { vec2 u = position.xy; vec3 P = at(u), A = at(u + vec2(0.01, 0.0)) - P, B = at(u + vec2(0.0, 0.02)) - P; vW = P; vN = normalize(cross(B, A) + vec3(0.0, 0.0001, 0.0)); vS = vec2(u.x * uR * 0.05, u.y); vK = (P.y - uLevel) / max(uH, 0.01); vec4 mv = viewMatrix * vec4(P, 1.0); vFog = fxFog(-mv.z); gl_Position = projectionMatrix * mv; }`;
/** Sichtbare Woge zu einem WaveRing (fxkit.js): gleicher Radius, gleiche Lücken. */
export class RollWave {
  constructor(hall, ring, h = 1.5) { this.hall = hall; this.ring = ring; this.h = h; const g = ring.gaps, q = (i) => [g[i]?.a ?? 0, g[i]?.half ?? 0], U = this.U = { ...hall.U, uR: { value: ring.r }, uH: { value: 0.1 }, uO: { value: new THREE.Vector2(ring.x, ring.z) }, uGa: { value: new THREE.Vector4(...q(0), ...q(1)) }, uGb: { value: new THREE.Vector4(...q(2), ...q(3)) } }; this.mesh = new THREE.Mesh(hall.rollGeo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: ROLL_VERT, fragmentShader: WALL_FRAG, transparent: true, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; hall.group.add(this.mesh); this.done = false; }
  update(dt) { const r = this.ring; if (r.done) { this.dispose(); return; } this.U.uR.value = r.r; this.U.uH.value += (this.h * clamp((r.max - r.r) / 4, 0.05, 1) - this.U.uH.value) * Math.min(1, dt * 6); }
  dispose() { if (this.done) return; this.done = true; this.mesh.parent?.remove(this.mesh); this.mesh.material.dispose(); }
}

export class FloodHall {
  /** @param o {group, nav, ax, az, won} */
  static async build(o) { const gltf = await G.assets.loadGLB(NERETH_GLB), geo = {}; gltf.scene.traverse((m) => { if (m.isMesh) geo[m.name] = m.geometry; }); return new FloodHall(o, geo); }
  constructor(o, geo) {
    this.nav = o.nav; this.x = o.ax; this.z = o.az; this.geo = geo; const g = this.group = new THREE.Group(); g.name = 'fluthalle'; o.group.add(g); this.own = []; const keep = (x) => { this.own.push(x); return x; };
    this.won = !!o.won; this.level = this.levelTo = this.won ? DRY : SHALLOW; this.rate = 0.5; this.dark = 0; this.darkTo = 0; this.rough = 0.02; this.roughTo = 0.02; this.wet = { value: 1 }; this.t = 0; this.shakeT = 0; this.active = false;
    const LV = this.uLevel = { value: this.level }, v4 = (n) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) }), tN = { value: G.assets.tex('detailNormal') };
    const U = this.U = { uT: FX_UNIFORMS.uTime, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity, tN, uLevel: LV, uDark: { value: 1 }, uRough: { value: 0.02 }, uC: { value: new THREE.Vector2(this.x, this.z) }, uLamp: v4(7), uRip: v4(8), uRock: v4(6), uBox: v4(3), uHer: { value: new THREE.Vector4(0, 0, 2.4, 0) }, uHero: { value: new THREE.Vector4() }, uWarm: { value: new THREE.Color(1, 0.5, 0.17) }, uSun: { value: V3() } };
    // Wasserfläche: Ringe, außen dichter
    const pool = keep(new THREE.RingGeometry(0.01, 20.4, 72, 18).rotateX(-Math.PI / 2)), pm = keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, transparent: true, depthWrite: false })); this.pool = new THREE.Mesh(pool, pm); this.pool.position.set(this.x, 0, this.z); this.pool.renderOrder = 2; this.pool.frustumCulled = false; g.add(this.pool);
    // Beckengrund mit Schräge am Rand
    const fg = keep(new THREE.RingGeometry(0.01, 15.35, 72, 22).rotateX(-Math.PI / 2)), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) fp.setY(i, this.bed(Math.hypot(fp.getX(i), fp.getZ(i))) - 0.005); fg.computeVertexNormals(); const fl = new THREE.Mesh(fg, keep(floorMaterial({ uWet: this.wet }))); fl.position.set(this.x, 0, this.z); fl.receiveShadow = true; g.add(fl);
    this.mat = keep(propMaterial({ uLevel: LV })); const mesh = (gg, x, y, z, ry = 0, p = g) => { const m = new THREE.Mesh(gg, this.mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; p.add(m); return m; }; const at = (a, r) => [this.x + Math.sin(a) * r, this.z + Math.cos(a) * r];
    // Säulen
    const whole = keep(mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => geo[`pillar_${i}`]))); this.pillars = PILLARS.map((a, i) => { const [x, z] = at(a, 10), m = mesh(whole, x, FLOOR, z, a); this.nav.blockCircle(x, z, 1.05); U.uRock.value[i].set(x, z, 1.1, 1); return { i, x, z, a, whole: m, parts: null, alive: true }; });
    // Podeste mit Siegel
    const seal = keep(sealTexture()), sg = keep(new THREE.CircleGeometry(1.72, 40).rotateX(-Math.PI / 2)), sm = keep(new THREE.MeshStandardMaterial({ map: seal, transparent: true, roughness: 0.45, metalness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.podests = PODESTS.map(([a, r], i) => { const [x, z] = at(a, r); mesh(geo.podest, x, FLOOR, z, a); const s = new THREE.Mesh(sg, sm); s.position.set(x, TOP + 0.006, z); s.rotation.y = Math.PI / 4; s.receiveShadow = true; g.add(s); U.uRock.value[4 + i].set(x, z, 2.62, 1); return { x, z }; });
    // Regale: stehen am Rand, kippen in Phase 2 nach innen aufs Gesicht
    this.shelves = SHELVES.map((a, i) => { const [x, z] = at(a, SHELF.r), m = mesh(geo.shelf, x, FLOOR, z, a + Math.PI); m.rotation.order = 'YXZ'; const [cx, cz] = at(a, SHELF.r - SHELF.d - SHELF.h / 2), [bx, bz] = at(a, SHELF.r - SHELF.d / 2); if (!this.won) this.nav.blockBox(bx, bz, SHELF.hw, SHELF.d / 2, a); return { i, a, x, z, cx, cz, bx, bz, m, k: 0, v: 0, down: false, falling: false }; });
    // Wandleuchter
    this.flames = new Flames(STANDS.length * 5 + 1); g.add(this.flames.mesh); this.own.push(this.flames);
    this.stands = STANDS.map((a, i) => { const [x, z] = at(a, 16.7); mesh(geo.stand, x, 0, z, a); this.nav.blockCircle(x, z, 0.4); return { i, x, z, a, lit: false, k: 0, prog: 0, cd: 0, light: null }; });
    // die treibende Kerze; nach dem Sieg steht sie in der Mitte und brennt weiter
    this.cmat = keep(sleeperMaterial()); this.cmat.userData.U.uLit.value = 0.6; this.candle = new THREE.Mesh(geo.candle, this.cmat); this.candle.scale.setScalar(1.5); this.candle.position.set(this.x, 0, this.z); g.add(this.candle); this.candleOn = 1; this.candleLight = null; this.floating = !this.won; if (this.won) this.candle.position.y = FLOOR;
    // große Welle und Warnfläche
    const wg = keep(new THREE.PlaneGeometry(2, 1, 72, 22).translate(0, 0.5, 0)), LU = this.uLee = v4(4), DU = this.uDir = { value: new THREE.Vector2(0, 1) }; this.wallU = { ...U, uH: { value: 0 }, uDist: { value: -20 }, uLee: LU, uDir: DU }; this.wall = new THREE.Mesh(wg, keep(new THREE.ShaderMaterial({ uniforms: this.wallU, vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, transparent: true, depthWrite: true, side: THREE.DoubleSide }))); this.wall.frustumCulled = false; this.wall.visible = false; this.wall.renderOrder = 3; g.add(this.wall);
    this.markU = { uT: U.uT, uP: { value: 0 }, uA: { value: 0 }, uMode: { value: 0 }, uMax: { value: 15 }, uDir: DU, uLee: this.markLee = v4(4), uSafe: v4(2), uBox: this.markBox = v4(3) }; this.podests.forEach((p, i) => this.markU.uSafe.value[i].set(p.x - this.x, p.z - this.z, 1.95, 1));
    if (this.won) for (const s of this.shelves) this._lay(s);
    const mm = keep(new THREE.ShaderMaterial({ uniforms: this.markU, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: MARK_FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.mark = new THREE.Mesh(keep(new THREE.CircleGeometry(19.05, 64).rotateX(-Math.PI / 2)), mm); this.mark.position.set(this.x, 0.06, this.z); this.mark.renderOrder = 5; this.mark.visible = false; g.add(this.mark);
    this.rollGeo = keep(new THREE.PlaneGeometry(TAU, 2, 144, 12));
    this.rip = 0; this.heroP = V3(); this.heroV = 0; this.handle = null; const self = this; this.nav.ground = (x, z) => self.ground(x, z);
  }
  // ------------------------------------------------ Boden
  bed(r) { return r > 15 ? 0 : r < 14.3 ? FLOOR : FLOOR * (1 - sstep(14.3, 15, r)); }
  ground(x, z) {
    const dx = x - this.x, dz = z - this.z, r2 = dx * dx + dz * dz; if (r2 > 225) return 0; let y = this.bed(Math.sqrt(r2));
    for (const p of this.podests) { const d = Math.hypot(x - p.x, z - p.z); if (d < 2.7) y = Math.max(y, d < 1.9 ? TOP : d < 2.25 ? 0.32 + (TOP - 0.32) * sstep(2.02, 1.9, d) : FLOOR + (0.32 - FLOOR) * sstep(2.68, 2.22, d)); }
    for (const s of this.shelves) if (s.down) { const ex = x - s.cx, ez = z - s.cz, c = Math.cos(s.a), q = Math.sin(s.a), u = Math.abs(c * ex - q * ez), v = Math.abs(q * ex + c * ez), m = Math.max(u - SHELF.hw, v - SHELF.h / 2); if (m < 0.3) y = Math.max(y, FLOOR + (SHELF.d + 0.02) * sstep(0.3, -0.05, m)); }
    return y;
  }
  /** Steht (x, z) über der Flut? */
  get flooded() { return this.levelTo > 0.2; }
  dry(x, z) { return this.ground(x, z) > 0.3; }
  inPool(x, z) { return Math.hypot(x - this.x, z - this.z) < (this.flooded ? 19 : 14.8); }
  wetAt(x, z) { return this.level - this.ground(x, z); }

  // ------------------------------------------------ Wasser
  setLevel(y, rate = 0.5) { this.levelTo = y; this.rate = rate; }
  ripple(x, z, a = 1) { this.U.uRip.value[this.rip = (this.rip + 1) % 8].set(x, z, FX_UNIFORMS.uTime.value, a); }

  // ------------------------------------------------ Leuchter
  ignite(s, quiet) { if (s.lit) return; s.lit = true; s.prog = 1; if (!s.light) s.light = G.lights?.add({ x: s.x, y: 2.9, z: s.z, color: 0xffa24a, intensity: 0, distance: 13, flicker: 0.16, priority: 4 }); if (quiet) return; G.audio?.play('boss_nereth_ignite', { x: s.x, z: s.z }); G.fx?.burst('ember', s.x, 2.4, s.z, { count: 14 }); G.fx?.ring(s.x, s.z, 0xffb45a, 3.4, 0.6, { thickness: 0.12, intensity: 1.2 }); }
  douse(s, cd = 10) { s.prog = 0; s.cd = Math.max(s.cd, cd); if (!s.lit) return; s.lit = false; G.fx?.burst('smoke', s.x, 2.5, s.z, { count: 8 }); G.audio?.play('boss_nereth_douse', { x: s.x, z: s.z }); }
  /** Nächster brennender Leuchter zu einem Punkt. */
  nearLit(x, z) { let b = null, bd = 1e9; for (const s of this.stands) if (s.lit) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b && { s: b, d: bd }; }

  // ------------------------------------------------ Säulen
  breakPillar(p, dx, dz) {
    if (!p.alive) return; p.alive = false; p.whole.visible = false; this.U.uRock.value[p.i].z = 1.15; G.audio?.play('boss_nereth_crumble', { x: p.x, z: p.z }); G.cam?.shake(0.6, 0.5); G.fx?.burst('dust', p.x, 2, p.z, { count: 30, scale: 1.6 }); G.fx?.debris('stone', p.x, 2, p.z, { count: 14, strength: 7 });
    p.parts = [0, 1, 2, 3, 4, 5].map((i) => { const gg = this.geo[`pillar_${i}`]; if (!gg.boundingBox) gg.computeBoundingBox(); const m = new THREE.Mesh(gg, this.mat), c = gg.boundingBox.getCenter(V3()), h = new THREE.Group(); m.position.copy(c).negate(); h.add(m); m.castShadow = m.receiveShadow = true; h.rotation.y = p.a; h.position.copy(c).applyAxisAngle(V3(0, 1, 0), p.a).add(V3(p.x, FLOOR, p.z)); this.group.add(h); return { h, i, v: i ? V3(dx * (3 + i * 1.5) + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, dz * (3 + i * 1.5) + (Math.random() - 0.5) * 3) : null, w: V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(6), t: 0 }; });
  }
  _parts(p, dt) { for (const q of p.parts) { if (!q.v) continue; q.t += dt; const h = q.h; if (q.t > 7) { h.position.y -= dt * 0.35; if (q.t > 11) { this.group.remove(h); q.v = null; } continue; } q.v.y -= 16 * dt; h.position.addScaledVector(q.v, dt); h.rotation.x += q.w.x * dt; h.rotation.y += q.w.y * dt; h.rotation.z += q.w.z * dt; const r = Math.hypot(h.position.x - this.x, h.position.z - this.z); if (r > 15.5) { q.v.x *= -0.3; q.v.z *= -0.3; h.position.x = this.x + (h.position.x - this.x) * 15.4 / r; h.position.z = this.z + (h.position.z - this.z) * 15.4 / r; } if (h.position.y < FLOOR + 0.4) { if (q.v.y < -3) { this.ripple(h.position.x, h.position.z, 0.9); G.fx?.burst('water', h.position.x, 0.2, h.position.z, { count: 8 }); } h.position.y = FLOOR + 0.4; q.v.y *= -0.22; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.5); } } }

  // ------------------------------------------------ Regale
  fallShelves(b) { this.shelves.forEach((s, i) => { if (s.down || s.falling) return; const go = () => { if (s.falling || s.down) return; s.falling = true; s.v = 0.25; G.audio?.play('boss_nereth_creak', { x: s.x, z: s.z }); }; if (b) { b.tele({ shape: 'line', x: s.cx + Math.sin(s.a) * SHELF.h / 2, z: s.cz + Math.cos(s.a) * SHELF.h / 2, width: SHELF.hw * 2, length: SHELF.h, dir: { x: -Math.sin(s.a), z: -Math.cos(s.a) }, delay: 1.5 + i * 0.3, hit: b.hit(0.9, 'physical', { knockback: 3, heavy: true }) }); b.after(0.45 + i * 0.3, go); } else go(); }); }
  _lay(s) { s.k = 1; s.falling = false; s.down = true; s.m.rotation.x = Math.PI / 2; s.m.position.set(s.x - Math.sin(s.a) * SHELF.d, FLOOR + SHELF.d, s.z - Math.cos(s.a) * SHELF.d); this.U.uBox.value[s.i].set(s.cx, s.cz, s.a, 1); this.markBox.value[s.i].set(s.cx - this.x, s.cz - this.z, s.a, 1); }
  _stand(s) { s.k = 0; s.v = 0; s.falling = s.down = false; s.m.rotation.x = 0; s.m.position.set(s.x, FLOOR, s.z); this.U.uBox.value[s.i].w = 0; this.markBox.value[s.i].w = 0; }
  _fall(s, dt) {
    s.v += (0.5 + 5.2 * Math.sin(s.k * Math.PI / 2)) * dt; s.k += s.v * dt; if (s.k < 1) { const a = s.k * Math.PI / 2, d = SHELF.d; s.m.rotation.x = a; s.m.position.set(s.x - Math.sin(s.a) * d * (1 - Math.cos(a)), FLOOR + d * Math.sin(a), s.z - Math.cos(s.a) * d * (1 - Math.cos(a))); return; }
    this._lay(s); this.nav.blockBox(s.bx, s.bz, SHELF.hw + 0.1, SHELF.d / 2 + 0.1, s.a, 1); this.nav.finalize(); G.audio?.play('boss_nereth_shelf', { x: s.cx, z: s.cz }); G.cam?.shake(0.7, 0.45); for (let i = -1; i <= 1; i++) { const x = s.cx + Math.cos(s.a) * i * 1.8, z = s.cz - Math.sin(s.a) * i * 1.8; G.fx?.burst('water', x, 0.5, z, { count: 16, scale: 1.5 }); this.ripple(x, z, 1); } G.fx?.debris('wood', s.cx, 0.8, s.cz, { count: 10, strength: 5 });
  }

  // ------------------------------------------------ große Welle: läuft in Richtung (dx, dz) durch die Halle
  aimWave(dx, dz) { this.uDir.value.set(dx, dz); this.pillars.forEach((p, i) => { const x = p.x - this.x, z = p.z - this.z, s = x * dz - z * dx, a = x * dx + z * dz; this.uLee.value[i].set(s, a, p.alive ? 1 : 0, 0); this.markLee.value[i].set(s, a, p.alive ? 1 : 0, 0); }); }
  /** Säule, die (x, z) vor der Welle schützt. */
  shelter(x, z) { const d = this.uDir.value, X = x - this.x, Z = z - this.z, s = X * d.y - Z * d.x, a = X * d.x + Z * d.y; for (const p of this.pillars) { const L = this.uLee.value[p.i]; if (L.z > 0 && Math.abs(s - L.x) < 1.4 && a > L.y + 0.4 && a < L.y + 7.7) return p; } return null; }
  along(x, z) { const d = this.uDir.value; return (x - this.x) * d.x + (z - this.z) * d.y; }
  setWall(dist, h) { this.wallU.uDist.value = dist; this.wallU.uH.value = h; this.wall.visible = h > 0.05; }
  showMark(mode, p, a = 1) { this.markU.uMode.value = mode; this.markU.uMax.value = mode || this.flooded ? 19 : 15; this.markU.uP.value = p; this.markU.uA.value = a; this.mark.visible = a > 0.01; this.mark.position.y = Math.max(0.06, this.level + 0.05); }

  // ------------------------------------------------ Dunkelheit
  setDark(k) { this.darkTo = k; }
  _light() {
    const pal = G.world?.current?.def?.palette || G.world?.def?.palette || {}, k = this.dark, L = G.lights; if (!L) return; L.setHemi({ intensity: (pal.hemiIntensity ?? 1.25) * (1 - 0.86 * k) }); L.setKey({ intensity: (pal.moonIntensity ?? 1.5) * (1 - 0.92 * k) }); const p = G.player?.light; const s = p && (p.src || p); if (s) { this._pl ??= { i: s.intensity, d: s.distance }; s.intensity = this._pl.i * (1 - 0.62 * k); s.distance = this._pl.d * (1 - 0.3 * k); } this.U.uDark.value = 1 - 0.86 * k; for (const f of this.fills || []) f.src.intensity = f.base * (1 - 0.95 * k);
  }

  update(dt, rdt) {
    this.t += rdt; if (this.won && !this.handle && this.candleOn > 0.9 && G.interact) this.keepsake(); const U = this.U, p = G.player; if (!this.fills && G.lights) { this.fills = [[0, 0, 26, 15, 0x4fc6d2], [0.9, 10, 12, 11, 0x58d0c0], [-1.9, 10, 12, 11, 0x58d0c0]].map(([a, r, i, d, c]) => { const h = G.lights.add({ x: this.x + Math.sin(a) * r, y: 1.6, z: this.z + Math.cos(a) * r, color: c, intensity: i, distance: d, flicker: 0.05, priority: 0.9 }); return { h, src: h.src, base: i }; }); this.candleLight = G.lights.add({ x: this.x, y: 1.3, z: this.z, color: 0xffa24a, intensity: 18, distance: 9, flicker: 0.14, priority: 3 }); this._light(); }
    if (dt > 0) {
      const dl = this.levelTo - this.level; if (dl) this.level += Math.sign(dl) * Math.min(Math.abs(dl), this.rate * dt); this.uLevel.value = this.level; this.pool.visible = this.level > FLOOR + 0.004;
      this.rough += (this.roughTo - this.rough) * Math.min(1, dt * 1.5); U.uRough.value = this.rough; if (Math.abs(this.dark - this.darkTo) > 0.001) { this.dark += clamp(this.darkTo - this.dark, -dt * 0.7, dt * 0.7); this._light(); }
      for (const s of this.shelves) if (s.falling) this._fall(s, dt); for (const q of this.pillars) if (q.parts) this._parts(q, dt);
    }
    if (p) { const v = Math.hypot(p.pos.x - this.heroP.x, p.pos.z - this.heroP.z) / Math.max(0.004, rdt); this.heroP.copy(p.pos); this.heroV += (clamp(v / 6, 0, 1) - this.heroV) * Math.min(1, rdt * 6); U.uHero.value.set(p.pos.x, p.pos.z, this.heroV * 0.7, 1.4 * (1 - this.dark * 0.5)); U.uSun.value.set(p.pos.x, 4, p.pos.z); }
    // Leuchter: zünden, wenn der Held danebensteht
    for (const s of this.stands) {
      if (s.cd > 0) s.cd -= dt; if (!s.lit && (this.active || this.won) && s.cd <= 0 && p?.alive && dt > 0) { const near = Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 2.3; if (near && !s.prog) G.audio?.play('boss_nereth_spark', { x: s.x, z: s.z }); s.prog = clamp(s.prog + (near ? dt / 0.5 : -dt * 2), 0, 1); if (s.prog >= 1) { this.ignite(s); this.onLit?.(s); } }
      s.k += ((s.lit ? 1 : s.prog * 0.3) - s.k) * Math.min(1, rdt * 5); const c = Math.cos(s.a), q = Math.sin(s.a); CANDLES.forEach(([x, y, z], i) => this.flames.set(s.i * 5 + i, s.x + c * x + q * z, y, s.z - q * x + c * z, s.k > 0.02 ? 0.62 * s.k : 0)); if (s.light) s.light.src.intensity = 30 * s.k; U.uLamp.value[s.i].set(s.x, 2.5, s.z, s.k);
    }
    // Kerze
    const C = this.candle; C.visible = this.candleOn > 0.01; if (this.floating) { C.position.set(this.x + Math.sin(this.t * 0.31) * 0.25, this.level - 0.03 + Math.sin(this.t * 1.1) * 0.02, this.z + Math.sin(this.t * 0.23) * 0.2); C.rotation.set(Math.sin(this.t * 0.9) * 0.05, this.t * 0.1, Math.sin(this.t * 1.2) * 0.05); } const on = this.candleOn; this.flames.set(STANDS.length * 5, C.position.x, C.position.y + 0.37, C.position.z, 0.5 * on); if (this.candleLight) { const s = this.candleLight.src; s.x = C.position.x; s.y = C.position.y + 1.1; s.z = C.position.z; s.intensity += ((this.herLamp ? 3.5 : 12) * on - s.intensity) * 0.05; } if (on > 0.01 && !this.herLamp) U.uLamp.value[6].set(C.position.x, C.position.y + 0.45, C.position.z, 0.75 * on); else if (this.herLamp) U.uLamp.value[6].copy(this.herLamp); else U.uLamp.value[6].w = 0;
  }
  /** Held gefallen und zurück: Säulen stehen wieder, Wasser und Licht wie in der laufenden Phase. */
  restore(phase) {
    if (this.won) return; this.setLevel(phase >= 2 ? FLOOD : SHALLOW, 0.8); this.setDark(phase >= 3 ? 1 : 0); this.roughTo = phase >= 2 ? 0.07 : 0.02; this.setWall(-20, 0); this.showMark(0, 0, 0); for (const r of this.U.uRip.value) r.w = 0; for (const s of this.stands) { s.lit = false; s.prog = 0; s.cd = 0; }
    for (const p of this.pillars) if (!p.alive) { for (const q of p.parts || []) this.group.remove(q.h); p.parts = null; p.alive = true; p.whole.visible = true; this.U.uRock.value[p.i].z = 1.1; }
  }
  /** Nach dem Sieg: das Wasser läuft ab und kommt nicht wieder. */
  victory(x = this.x, z = this.z) { this.won = true; this.cx = x; this.cz = z; this.active = false; this.setLevel(DRY, 0.42); this.setDark(0); this.roughTo = 0.01; this.setWall(-20, 0); this.showMark(0, 0, 0); this.floating = false; }
  /** Die brennende Kerze in der Mitte der trockenen Halle. */
  keepsake() { if (this.handle || !G.interact) return; const c = this.candle, t = (k, fb) => { const s = G.t?.(k); return s && s !== k ? s : fb; }; this.handle = G.interact.add({ id: 'nerethKerze', x: c.position.x, z: c.position.z, r: 1.0, y: 0.8, object: c, color: '#ffd49a', label: t('boss.nereth.candle', 'Nereths Kerze'), sub: t('boss.nereth.candle_sub', 'Sie brennt noch.'), enabled: () => this.won && this.candleOn > 0.9, onUse: () => { G.ui?.toast?.(t('boss.nereth.candle_use', 'Die Flamme neigt sich dir zu, als hätte sie auf jemanden gewartet. Dann steht sie wieder still.'), 5); G.audio?.play('boss_nereth_spark', { x: c.position.x, z: c.position.z, vol: 0.6 }); } }); }
  dispose() { const s = G.player?.light && (G.player.light.src || G.player.light); if (s && this._pl) { s.intensity = this._pl.i; s.distance = this._pl.d; } this.handle?.remove?.(); for (const f of this.fills || []) f.h.remove?.(); this.candleLight?.remove?.(); for (const q of this.stands) q.light?.remove?.(); for (const o of this.own) o.dispose?.(); this.group.parent?.remove(this.group); }
}
