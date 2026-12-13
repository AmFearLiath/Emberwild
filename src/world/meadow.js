// ============================================================================
// Wiese: durchgehendes Gras aus einzelnen Halmen rund um die Kamera
// ----------------------------------------------------------------------------
// Eine Kachel (6×6 m) Halme liegt einmal im Speicher und wird je sichtbarem Feld einmal gezeichnet. Wo, wie hoch und in
// welcher Farbe ein Halm wächst, liest der Vertex-Shader aus der Bodenkarte (SplatPainter): Wege bleiben frei, Erde trägt
// nur Büschel, geläuterter Boden wird grün und blüht. Boden (terrain.js) und Halme teilen sich die Formeln unten, damit
// beide dieselben Ränder und Farben haben.
//
// Zwei kleine Karten rund um die Kamera halten das Gras aus dem Weg:
//   Grundriss – Aufsicht auf alles Gebaute zwischen Boden und Kniehöhe (Dielen, Pflaster, Sockel): dort wächst nichts
//   Druck     – Füße, Beute und Bodenzeichen (Angriffsflächen, Siegel, Heldenring) legen die Halme flach
// ============================================================================

import * as THREE from 'three';
import { G } from '../core/G.js';

const TILE = 6;                 // Kantenlänge einer Kachel (m)
const FOOT = 128, FOOT_RES = 1024;
const PRESS = 72, PRESS_RES = 512;
const FOOT_LAYER = 9;

/** Je Qualitätsstufe: Reichweite (m), Halme je m² im Nahbereich, Blumenreichweite. */
const LEVELS = {
  low: { range: 34, blades: 30, flowers: 18 },
  medium: { range: 52, blades: 58, flowers: 30 },
  high: { range: 68, blades: 84, flowers: 42 },
};

/** Wiesenfarben (sRGB). dry = unberührtes Land, lush = geläutert. */
export const MEADOW = {
  dryRoot: 0x23281a, dryTip: 0x7b8048, dryAlt: 0xa18f52,
  lushRoot: 0x17280f, lushTip: 0x5f8f36, lushAlt: 0x97a846,
  cover: 0.94,       // wie viel vom offenen Boden Gras trägt
  height: 1,         // Halmhöhe
  flowers: 1,
};

// ------------------------------------------------------------------------------------------------ gemeinsame Formeln
/** Uniforms, die Boden und Halme teilen (dieselben Objekte). */
export function meadowUniforms(opts = {}) {
  const m = { ...MEADOW, ...opts };
  const c = (h) => ({ value: new THREE.Color(h) });
  return {
    uMdRoot: { value: [c(m.dryRoot).value, c(m.lushRoot).value] },
    uMdTip: { value: [c(m.dryTip).value, c(m.lushTip).value] },
    uMdAlt: { value: [c(m.dryAlt).value, c(m.lushAlt).value] },
    uMdCover: { value: m.cover },
    uMdHeight: { value: m.height },
    uMdFlowers: { value: m.flowers },
    uMdRange: { value: 0 },        // 0 = keine Halme (Boden zeigt dann überall die fertige Wiesenfarbe)
  };
}

/** GLSL: Bodenanteile und Wiesenfarbe. Braucht uSplat, uSplatMin, uSplatSize, uNoise, uHealWave. */
export const MEADOW_GLSL = /* glsl */`
  uniform vec3 uMdRoot[2], uMdTip[2], uMdAlt[2];
  uniform float uMdCover, uMdRange;
  // Alpha der Bodenkarte: 0,5 = unberührt, 1 = geläutert, 0 = vom Spieler freigelegt
  vec4 mdGround(vec2 p, vec4 spA, float nA, float nB, float wear, out float vit) {
    vit = clamp(spA.a * 2.0 - 1.0, 0.0, 1.0);
    float bare = clamp(1.0 - spA.a * 2.0, 0.0, 1.0);
    if (uHealWave.z >= 0.0) {
      float dw = length(p - uHealWave.xy) + (nA - 0.5) * 9.0 + (nB - 0.5) * 3.0;
      vit = max(vit, (1.0 - smoothstep(uHealWave.z - uHealWave.w, uHealWave.z, dw)) * (1.0 - bare));
    }
    vec3 sp = spA.rgb;
    vec3 hb = sp + (vec3(nA, nB, nA * 0.5 + nB * 0.5) - 0.5) * vec3(0.55, 0.55, 0.32);
    hb = clamp((hb - 0.25) * 2.2, 0.0, 1.0) * step(0.02, sp);
    float wR = hb.b * (1.0 - wear * 0.55);
    float wD = max(hb.g, wear * hb.b * 0.8) * (1.0 - wR);
    float wG = hb.r * (1.0 - wR - wD);
    float wA = max(0.0, 1.0 - wR - wD - wG);
    // offener Boden trägt Gras, nur einzelne kahle Stellen bleiben; geläuterter Boden wächst ganz zu
    float vg = vit * smoothstep(0.15, 0.85, vit + (nB - 0.5) * 0.5);
    float cov = uMdCover * smoothstep(0.2, 0.34, nA * 0.65 + nB * 0.35 + uMdCover * 0.06) * (1.0 - bare);
    cov = max(cov, vg);
    float toG = wA * cov + wD * vg * 0.55;
    wG += toG; wA -= wA * cov; wD -= wD * vg * 0.55;
    return vec4(wA, wG, wD, wR);
  }
  // große Farbflecken: kühleres, satteres Gras neben trockenem, goldenem
  vec3 mdTip(float vit, float big, float nA) {
    vec3 a = mix(uMdTip[0], uMdTip[1], vit), b = mix(uMdAlt[0], uMdAlt[1], vit);
    return mix(a, b, smoothstep(0.38, 0.72, big * 0.6 + nA * 0.4) * mix(0.85, 0.6, vit)) * (0.82 + big * 0.36);
  }
  vec3 mdRoot(float vit) { return mix(uMdRoot[0], uMdRoot[1], vit); }
`;

// ------------------------------------------------------------------------------------------------ Geometrie
/** Reproduzierbarer Zufall für die Kachel. */
function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/**
 * Halme einer Kachel in zufälliger Reihenfolge: die ersten n sind immer gleichmäßig verteilt, dichtere Stufen nehmen
 * einfach mehr davon. Halme stehen in Horsten, die gemeinsam neigen und ähnlich hoch sind.
 */
function bladeList(count) {
  const r = rnd(7151);
  const clumps = Array.from({ length: 46 }, () => ({ x: r() * TILE, z: r() * TILE, a: r() * Math.PI * 2, h: 0.72 + r() * 0.62 }));
  const out = [];
  for (let i = 0; i < count; i++) {
    const x = r() * TILE, z = r() * TILE;
    let best = null, bd = 1e9, bx = 0, bz = 0;
    for (const c of clumps) {
      let dx = x - c.x, dz = z - c.z;
      dx -= Math.round(dx / TILE) * TILE; dz -= Math.round(dz / TILE) * TILE;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = c; bx = dx; bz = dz; }
    }
    // zur Horstmitte gezogen, vom Horst weg geneigt
    const out1 = Math.atan2(bz, bx), dist = Math.sqrt(bd);
    const ang = (r() < 0.55 ? out1 : best.a) + (r() - 0.5) * 1.7;
    const tall = Math.max(0.68, 1 - dist * 0.3);
    out.push({
      x: x - bx * 0.16, z: z - bz * 0.16, ang,
      h: (0.25 + r() * 0.2) * best.h * tall * (r() < 0.06 ? 1.45 : 1),
      lean: 0.25 + r() * 0.75, w: 0.75 + r() * 0.6, tone: r(), rank: (i + 0.5) / count,
    });
  }
  return out;
}

/** Halme als Bänder mit segs Abschnitten. position = (x, Höhe 0..1, z), aBlade = (Seite, Winkel, Höhe, Neigung), aBlade2 = (Rang, Ton, Breite). */
function bladeGeometry(list, n, segs) {
  const verts = segs * 2 + 1;
  const pos = new Float32Array(n * verts * 3), a1 = new Float32Array(n * verts * 4), a2 = new Float32Array(n * verts * 3);
  const idx = new Uint32Array(n * (segs * 2 - 1) * 3);
  let v = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const b = list[i], v0 = v;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      for (const side of s === segs ? [0] : [-1, 1]) {
        pos.set([b.x, t, b.z], v * 3);
        a1.set([side, b.ang, b.h, b.lean], v * 4);
        a2.set([b.rank, b.tone, b.w], v * 3);
        v++;
      }
    }
    for (let s = 0; s < segs; s++) {
      const a = v0 + s * 2;
      if (s === segs - 1) { idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + 2; }
      else { idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + 2; idx[k++] = a + 1; idx[k++] = a + 3; idx[k++] = a + 2; }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.BufferAttribute(a1, 4));
  g.setAttribute('aBlade2', new THREE.BufferAttribute(a2, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.instanceCount = 0;
  return g;
}

/** Wiesenblumen: Stiel und fünf Blütenblätter um eine Mitte. aPart: 0 Stiel, 1 Mitte, 2 Blütenblatt-Rand. */
function flowerGeometry(count) {
  const r = rnd(90210);
  const pos = [], a1 = [], a2 = [], idx = [];
  for (let i = 0; i < count; i++) {
    const x = r() * TILE, z = r() * TILE, h = 0.3 + r() * 0.22, ang = r() * 6.283, tone = r(), rank = (i + 0.5) / count, size = 0.5 + r() * 0.45;
    const add = (ox, oy, oz, part) => { pos.push(x, oy, z); a1.push(ox, oz, h, ang); a2.push(rank, tone, part, size); return pos.length / 3 - 1; };
    const s0 = add(-0.006, 0, 0, 0), s1 = add(0.006, 0, 0, 0), s2 = add(0, 1, 0, 0);
    idx.push(s0, s1, s2);
    const c = add(0, 1.004, 0, 1);
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * 6.283, w = 0.5;
      const l = add(Math.cos(a - w) * 0.036, 1.03, Math.sin(a - w) * 0.036, 2);
      const t = add(Math.cos(a) * 0.062, 1.05, Math.sin(a) * 0.062, 2);
      const q = add(Math.cos(a + w) * 0.036, 1.03, Math.sin(a + w) * 0.036, 2);
      idx.push(c, l, t, c, t, q);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(a1, 4));
  g.setAttribute('aBlade2', new THREE.Float32BufferAttribute(a2, 4));
  g.setIndex(idx);
  g.instanceCount = 0;
  return g;
}

// ------------------------------------------------------------------------------------------------ Material
const HEAD = /* glsl */`
  attribute vec2 iTile;
  uniform sampler2D uSplat, uNoise, uCut, uFoot, uPress, uHeight;
  uniform vec2 uSplatMin; uniform float uSplatSize; uniform vec4 uHealWave;
  uniform vec4 uFootWin, uPressWin, uHeightWin;   // Versatz und Maßstab: uv = p * zw + xy (Höhe: minX, minZ, 1/Größe, gültig)
  uniform float uMdTime, uMdHeight, uMdFlowers, uMdFlowerRange;
  uniform vec3 uMdEye, uMdWind;
  varying vec3 vMdCol, vMdN; varying vec2 vMdT;
  ${MEADOW_GLSL}
  float mdWindow(sampler2D m, vec4 w, vec2 p) {
    vec2 uv = p * w.zw + w.xy;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
    vec4 c = texture2D(m, uv);
    return max(c.r, max(c.g, c.b));
  }
  // Kachel je Feld um 0/90/180/270 Grad gedreht: das Muster wiederholt sich nicht sichtbar
  vec2 mdPlace(vec2 q, out float turn) {
    float h = fract(sin(dot(iTile, vec2(12.9898, 78.233))) * 43758.5453);
    turn = floor(h * 4.0) * 1.5707963;
    vec2 c = q - ${(TILE / 2).toFixed(1)};
    float cs = floor(cos(turn) + 0.5), sn = floor(sin(turn) + 0.5);
    return iTile + ${(TILE / 2).toFixed(1)} + vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
  }
  vec2 mdGust(vec2 p) {
    float g = texture2D(uNoise, p * 0.016 - uMdWind.xy * uMdTime * 0.045).r;
    float f = texture2D(uNoise, p * 0.06 - uMdWind.xy * uMdTime * 0.11).r;
    float s = uMdWind.z * (0.1 + smoothstep(0.35, 0.8, g) * 0.75 + (f - 0.5) * 0.35);
    return uMdWind.xy * s;
  }
`;

function shared(u, ground, splat) {
  return {
    uSplat: ground.uSplat, uSplatMin: ground.uSplatMin, uSplatSize: ground.uSplatSize, uNoise: ground.uNoise, uHealWave: ground.uHealWave,
    uMdRoot: ground.uMdRoot, uMdTip: ground.uMdTip, uMdAlt: ground.uMdAlt, uMdCover: ground.uMdCover, uMdRange: ground.uMdRange,
    uMdHeight: ground.uMdHeight, uMdFlowers: ground.uMdFlowers, uCut: { value: splat.cutTexture() },
    ...u,
  };
}

/** Licht auf dünnen Blättern: gegen die Sonne leuchten sie durch, am Grund liegen sie im Schatten der Nachbarn. */
const LIGHT = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
    float mdBack = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 2.5);
    reflectedLight.directDiffuse *= 1.0 + vMdT.x * (0.22 + mdBack * 1.5);
  #endif
`;

function patch(mat, uniforms, vertex, key) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}\n${vertex.head || ''}`)
      .replace('#include <beginnormal_vertex>', `${vertex.body}\n vMdN = normalMatrix * objectNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = mdPos;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMdCol, vMdN; varying vec2 vMdT;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vMdCol;')
      // dünne Blätter: beidseitig dieselbe, nach oben gerichtete Normale
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vMdN); nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`);
  };
  mat.customProgramCacheKey = () => `ew-meadow-${key}-v1`;
  return mat;
}

const BLADE_VERTEX = /* glsl */`
  attribute vec4 aBlade; attribute vec3 aBlade2;`;
const BLADE_BODY = /* glsl */`
  float turn; vec2 root = mdPlace(position.xz, turn);
  float t = position.y;
  vec2 eye = root - uMdEye.xz;
  float dist = length(vec3(eye, uMdEye.y));
  // mit der Entfernung weniger, dafür breitere Halme; am Rand der Reichweite schrumpfen sie in den Boden
  float near = 9.0 + min(uMdEye.y, 24.0) * 0.85;       // in der Ansicht von oben ist alles weit weg, das Feld dafür klein
  float lod = 1.0 / (1.0 + pow(max(0.0, dist - near) / 13.0, 1.35));
  float edge = 1.0 - smoothstep(uMdRange * 0.72, uMdRange, dist);
  vec3 mdPos = vec3(root.x, -0.5, root.y);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vMdCol = vec3(0.0); vMdT = vec2(0.0);
  if (edge > 0.0 && aBlade2.x < lod) {
    vec2 suv = (root - uSplatMin) / uSplatSize;
    float nA = texture2D(uNoise, root * 0.071).r, nB = texture2D(uNoise, root * 0.23 + 0.37).r;
    float wear = smoothstep(0.42, 0.78, texture2D(uNoise, root * 0.13 + 0.71).r);
    float big = texture2D(uNoise, root * 0.011).r;
    float vit; vec4 w = mdGround(root, texture2D(uSplat, suv), nA, nB, wear, vit);
    float foot = max(mdWindow(uFoot, uFootWin, root), texture2D(uCut, suv).r);
    float dens = (w.g + w.b * 0.16 + w.a * wear * 0.05) * (1.0 - smoothstep(0.15, 0.6, foot));
    float keep = clamp((dens - fract(aBlade2.x * 61.7 + aBlade2.y * 7.3)) * 5.0 + 0.35, 0.0, 1.0) * step(0.02, dens);
    keep *= smoothstep(0.0, 0.12, lod - aBlade2.x);
    if (keep > 0.01) {
      float press = clamp(mdWindow(uPress, uPressWin, root) * 1.35, 0.0, 1.0);
      float h = aBlade.z * uMdHeight * keep * edge * (0.72 + big * 0.5 + nB * 0.25) * mix(0.92, 1.12, vit) * (0.55 + 0.45 * dens);
      float lean = aBlade.w * (0.42 + 0.3 * nA);
      lean = mix(lean, 1.35, press); h *= mix(1.0, 0.3, press);
      float ang = aBlade.y + turn;
      vec2 dir = vec2(cos(ang), sin(ang));
      vec2 side = vec2(-dir.y, dir.x);
      // Halme, die man von der Kante sähe, drehen sich ein Stück zur Kamera
      vec2 ev = normalize(eye + 1e-4);
      side = normalize(mix(side, vec2(-ev.y, ev.x) * sign(dot(side, vec2(-ev.y, ev.x)) + 1e-4), 0.45));
      vec2 gust = mdGust(root) * (1.0 - press * 0.8);
      float flut = sin(uMdTime * (2.6 + aBlade2.y * 1.8) + aBlade2.y * 40.0 + root.x * 0.8) * 0.05 * uMdWind.z;
      vec2 bend = dir * lean + gust * 1.5 + side * flut;
      float tt = t * t, bl = length(bend);
      float wd = 0.0135 * aBlade2.z * (1.0 - tt * 0.82) * (1.0 + pow(max(0.0, dist - 5.0) * 0.062, 1.15)) * (0.7 + 0.3 * keep);
      vec2 xz = root + bend * h * tt + side * aBlade.x * wd;
      float y = h * (t - tt * 0.2 * min(bl, 1.6));
      float ground = uHeightWin.w > 0.5 ? texture2D(uHeight, (root - uHeightWin.xy) * uHeightWin.z).r : 0.0;
      mdPos = vec3(xz.x, ground + y, xz.y);
      vec3 bn = normalize(vec3(-bend.x * 0.0 + dir.x * -0.9, 0.55 + bl * t, dir.y * -0.9) + vec3(side.x, 0.0, side.y) * aBlade.x * 0.7);
      objectNormal = normalize(mix(vec3(0.0, 1.0, 0.0), bn, 0.36));
      vec3 tip = mdTip(vit, big, nA) * (0.8 + aBlade2.y * 0.34) * mix(0.88, 1.0, vit);
      tip = mix(tip, mix(uMdAlt[0], uMdAlt[1], vit) * 1.06, step(0.88, aBlade2.y) * 0.5);
      tip *= 1.0 + length(gust) * 0.28 * t;                       // Böen laufen als helle Wellen über die Wiese
      float far = smoothstep(uMdRange * 0.3, uMdRange * 0.95, dist);
      vMdCol = mix(mdRoot(vit), tip, mix(smoothstep(0.0, 0.95, t), 0.62, far * 0.8));
      vMdT = vec2(smoothstep(0.15, 1.0, t), t);
    }
  }
`;

const FLOWER_VERTEX = /* glsl */`
  attribute vec4 aBlade; attribute vec4 aBlade2;`;
const FLOWER_BODY = /* glsl */`
  float turn; vec2 root = mdPlace(position.xz, turn);
  vec2 eye = root - uMdEye.xz; float dist = length(vec3(eye, uMdEye.y));
  vec3 mdPos = vec3(root.x, -0.5, root.y);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vMdCol = vec3(0.0); vMdT = vec2(0.0);
  float edge = 1.0 - smoothstep(uMdFlowerRange * 0.7, uMdFlowerRange, dist);
  if (edge > 0.0) {
    vec2 suv = (root - uSplatMin) / uSplatSize;
    float nA = texture2D(uNoise, root * 0.071).r, nB = texture2D(uNoise, root * 0.23 + 0.37).r;
    float wear = smoothstep(0.42, 0.78, texture2D(uNoise, root * 0.13 + 0.71).r);
    float big = texture2D(uNoise, root * 0.011).r;
    float vit; vec4 w = mdGround(root, texture2D(uSplat, suv), nA, nB, wear, vit);
    float foot = max(mdWindow(uFoot, uFootWin, root), texture2D(uCut, suv).r);
    float isle = texture2D(uNoise, root * 0.045 + 0.19).r;        // Blumen stehen in Inseln
    float want = uMdFlowers * mix(0.05, 0.1 + 0.8 * smoothstep(0.48, 0.7, isle), vit);
    if (aBlade2.x < want && w.g > 0.55 && foot < 0.2) {
      float press = clamp(mdWindow(uPress, uPressWin, root) * 1.35, 0.0, 1.0);
      float h = aBlade.z * uMdHeight * edge * mix(0.85, 1.15, vit) * (0.85 + big * 0.4) * mix(1.0, 0.25, press);
      vec2 gust = mdGust(root) * (1.0 - press);
      float t = min(position.y, 1.0);
      vec2 off = gust * 1.1 * h * t * t;
      float s = aBlade2.w * edge * (1.0 + dist * 0.02);
      float ca = cos(aBlade.w), sa = sin(aBlade.w);
      vec2 o = vec2(aBlade.x * ca - aBlade.y * sa, aBlade.x * sa + aBlade.y * ca) * s;
      // Blüte leicht zur Kamera geneigt
      vec2 ev = normalize(eye + 1e-4);
      float tilt = aBlade2.z > 0.5 ? -dot(o, ev) * 0.75 : 0.0;
      float ground = uHeightWin.w > 0.5 ? texture2D(uHeight, (root - uHeightWin.xy) * uHeightWin.z).r : 0.0;
      mdPos = vec3(root.x + off.x + o.x, ground + h * t + max(0.0, position.y - 1.0) * s * 0.3 - tilt, root.y + off.y + o.y);
      // Sorten: Margerite, Glockenblume, Mohnrosa, Butterblume – je Insel überwiegt eine
      float kind = fract(texture2D(uNoise, root * 0.021 + 0.6).r * 2.6 + step(0.72, aBlade2.y) * 0.37);
      vec3 pet = kind < 0.3 ? vec3(0.56, 0.55, 0.49) : kind < 0.55 ? vec3(0.16, 0.17, 0.5) : kind < 0.78 ? vec3(0.5, 0.11, 0.2) : vec3(0.56, 0.36, 0.03);
      vec3 mid = kind < 0.3 ? vec3(0.8, 0.5, 0.04) : pet * 0.55;
      pet = mix(vec3(0.42, 0.37, 0.26), pet, smoothstep(0.1, 0.6, vit));
      mid = mix(vec3(0.32, 0.25, 0.14), mid, smoothstep(0.1, 0.6, vit));
      vec3 stem = mix(mdRoot(vit), mdTip(vit, big, nA), t) * 0.8;
      vMdCol = aBlade2.z < 0.5 ? stem : aBlade2.z < 1.5 ? mid : pet * (0.8 + aBlade2.y * 0.3);
      vMdT = vec2(aBlade2.z > 1.5 ? 0.25 : 0.15, 1.0);
    }
  }
`;

// ------------------------------------------------------------------------------------------------ Karten um die Kamera
let maps = null;   // gemeinsam für alle Gebiete, es ist immer nur eines aktiv
function getMaps() {
  if (maps) return maps;
  const rt = (n) => new THREE.WebGLRenderTarget(n, n, { depthBuffer: n === FOOT_RES, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const foot = rt(FOOT_RES), press = rt(PRESS_RES);
  // Blick von unten: alles, was zwischen Boden und Kniehöhe eine Fläche hat
  const fcam = new THREE.OrthographicCamera(-FOOT / 2, FOOT / 2, FOOT / 2, -FOOT / 2, 1.02, 1.52);
  fcam.up.set(0, 0, 1); fcam.layers.set(FOOT_LAYER);
  // Blick von oben auf die Bodenzeichen
  const pcam = new THREE.OrthographicCamera(-PRESS / 2, PRESS / 2, PRESS / 2, -PRESS / 2, 0.1, 60);
  pcam.up.set(0, 0, -1);
  const stage = new THREE.Scene(); stage.matrixWorldAutoUpdate = false;
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });
  // runde Trittstellen
  const N = 256;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iSpot', spots); geo.instanceCount = 0;
  const steps = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: 'attribute vec4 iSpot; varying vec2 vQ; varying float vS; void main(){ vQ = position.xz; vS = iSpot.w; gl_Position = projectionMatrix * viewMatrix * vec4(iSpot.x + position.x * iSpot.z, 0.2, iSpot.y + position.z * iSpot.z, 1.0); }',
    fragmentShader: 'varying vec2 vQ; varying float vS; void main(){ gl_FragColor = vec4(vec3(vS * (1.0 - smoothstep(0.35, 1.0, length(vQ)))), 1.0); }',
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
  }));
  steps.frustumCulled = false; steps.matrixAutoUpdate = false;
  maps = { foot, press, fcam, pcam, stage, white, steps, spots, N };
  return maps;
}

/** Gebaute Dinge, die das Gras verdrängen (Kinder der Szene nach Namen). */
const BUILT = /^(area_|emberwild_(nature|settlement|custom_buildings)|worldsys)/;
/** Bodenzeichen, die lesbar bleiben müssen. */
const MARKS = new Set(['groundFx', 'groundPatches', 'hexSigils', 'graveSigils', 'graveMarks', 'heroRing', 'bossMark']);

function markBuilt(root) {
  const walk = (o) => {
    if (!o.visible && o.parent) return;
    if (o.name === 'ground' || o.name === 'sky' || o.isSkinnedMesh || o.isLight || o.isSprite || o.isPoints || o.isLine) return;
    if (o.isMesh) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const solid = m && m.visible && !m.transparent && !(m.alphaTest > 0) && m.depthWrite && !m.isShaderMaterial && !/leaves|leaf|tuft|grass|bush|tree_dead/i.test(`${o.name} ${m.name}`);
      if (solid) o.layers.enable(FOOT_LAYER); else o.layers.disable(FOOT_LAYER);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
}

// ------------------------------------------------------------------------------------------------ Wiese
/**
 * Wiese über einem Boden aus buildGround anlegen.
 * @param {THREE.Mesh} ground  Boden mit userData.groundUniforms
 * @param {import('./terrain.js').SplatPainter} splat
 * @param {{minX:number, minZ:number, size:number, segments:number}} area
 */
export function buildMeadow(ground, splat, area) {
  const gu = ground.userData.groundUniforms;
  const M = getMaps();
  const u = {
    uMdTime: { value: 0 }, uMdEye: { value: new THREE.Vector3() }, uMdWind: { value: new THREE.Vector3(0.88, 0.47, 0.5) },
    uMdFlowerRange: { value: 30 },
    uFoot: { value: M.foot.texture }, uPress: { value: M.press.texture }, uHeight: { value: null },
    uFootWin: { value: new THREE.Vector4(-9, -9, 0, 0) }, uPressWin: { value: new THREE.Vector4(-9, -9, 0, 0) },
    uHeightWin: { value: new THREE.Vector4(area.minX, area.minZ, 1 / area.size, 0) },
  };
  if (area.hilly) {
    // Höhen aus dem Bodennetz (Hügel hinter der Grenze)
    const n = area.segments + 1, P = ground.geometry.attributes.position, d = new Uint16Array(n * n);
    for (let i = 0; i < n * n; i++) d[i] = THREE.DataUtils.toHalfFloat(P.getY(i));
    const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    u.uHeight.value = t;
    // Knoten liegen auf Texelmitten
    const s = area.size * n / area.segments, o = area.size / area.segments / 2;
    u.uHeightWin.value.set(area.minX - o, area.minZ - o, 1 / s, 1);
  }
  const uniforms = shared(u, gu, splat);
  const bladeMat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), uniforms, { head: BLADE_VERTEX, body: BLADE_BODY }, 'blade');
  const flowerMat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), uniforms, { head: FLOWER_VERTEX, body: FLOWER_BODY }, 'flower');

  const group = new THREE.Group();
  group.name = 'grass';
  const lods = [];
  let flowers = null, level = null;
  const MAXT = 900;
  const mesh = (geo, mat, name) => {
    geo.setAttribute('iTile', new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.raycast = () => {}; m.name = name; m.matrixAutoUpdate = false;
    group.add(m);
    return m;
  };
  const build = (name) => {
    for (const l of lods) { group.remove(l.mesh); l.mesh.geometry.dispose(); }
    if (flowers) { group.remove(flowers); flowers.geometry.dispose(); }
    lods.length = 0;
    level = LEVELS[name] || LEVELS.medium;
    const full = Math.round(level.blades * TILE * TILE), list = bladeList(full);
    // je Stufe der Anteil, den der Shader an ihrer nächsten Kante noch zeigt
    const share = (d) => 1 / (1 + Math.pow(Math.max(0, d) / 13, 1.35));
    for (const [from, segs] of [[-99, 4], [2, 2], [13, 1], [26, 1]]) {   // Abstand jenseits des Nahbereichs
      lods.push({ from, mesh: mesh(bladeGeometry(list, Math.ceil(full * Math.min(1, share(from) + 0.01)), segs), bladeMat, `meadow_${lods.length}`), n: 0 });
    }
    flowers = mesh(flowerGeometry(Math.round(1.6 * TILE * TILE)), flowerMat, 'meadow_flowers');
    gu.uMdRange.value = level.range; u.uMdFlowerRange.value = level.flowers;
  };
  build(G.quality.name);
  const off = G.events.on('quality:changed', ({ name }) => build(name));

  // ---- je Bild: sichtbare Kacheln auswählen
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), box = new THREE.Box3(), eye = u.uMdEye.value;
  const picks = [], byDist = (a, b) => a.d - b.d;
  const choose = (cam) => {
    cam.getWorldPosition(eye);
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const l of lods) l.n = 0;
    let nf = 0; picks.length = 0;
    const R = level.range, r2 = R * R, ey2 = eye.y * eye.y, near = 9 + Math.min(eye.y, 24) * 0.85;
    const i0 = Math.floor((eye.x - R) / TILE), i1 = Math.floor((eye.x + R) / TILE), j0 = Math.floor((eye.z - R) / TILE), j1 = Math.floor((eye.z + R) / TILE);
    const x0 = area.minX, x1 = area.minX + area.size, z0 = area.minZ, z1 = area.minZ + area.size, top = area.hilly ? 16 : 0.9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * TILE, z = j * TILE;
      if (x < x0 || z < z0 || x + TILE > x1 || z + TILE > z1) continue;
      const dx = Math.max(x - eye.x, 0, eye.x - x - TILE), dz = Math.max(z - eye.z, 0, eye.z - z - TILE), d2 = dx * dx + dz * dz + ey2;
      if (d2 > r2) continue;
      box.min.set(x - 0.6, -0.1, z - 0.6); box.max.set(x + TILE + 0.6, top, z + TILE + 0.6);
      if (!frustum.intersectsBox(box)) continue;
      picks.push({ x, z, d: Math.sqrt(d2) });
    }
    picks.sort(byDist);   // von vorn nach hinten: verdeckte Halme kosten dann fast nichts
    for (const { x, z, d } of picks) {
      let k = lods.length - 1; while (k > 0 && lods[k].from > d - near) k--;
      const l = lods[k];
      if (l.n < MAXT) { const a = l.mesh.geometry.attributes.iTile.array; a[l.n * 2] = x; a[l.n * 2 + 1] = z; l.n++; }
      if (d < level.flowers && nf < MAXT) { const a = flowers.geometry.attributes.iTile.array; a[nf * 2] = x; a[nf * 2 + 1] = z; nf++; }
    }
    const put = (m, n) => { const a = m.geometry.attributes.iTile; a.clearUpdateRanges(); a.addUpdateRange(0, n * 2); a.needsUpdate = n > 0; m.geometry.instanceCount = n; m.visible = n > 0; };
    for (const l of lods) put(l.mesh, l.n);
    put(flowers, nf);
  };

  // ---- Grundriss: wenn die Kamera ein Stück weiter ist, sonst alle paar Sekunden (Gebautes, nachgeladene Haine)
  let footT = 0; const footC = new THREE.Vector2(1e9, 1e9);
  const drawFoot = (renderer, cx, cz) => {
    const { foot, fcam, stage, white } = M;
    footC.set(cx, cz);
    const roots = G.scene.children.filter((c) => c.visible && BUILT.test(c.name));
    roots.forEach(markBuilt);
    fcam.position.set(cx, -1, cz); fcam.lookAt(cx, 0, cz); fcam.updateMatrixWorld();
    stage.children = roots; stage.overrideMaterial = white;
    renderer.setRenderTarget(foot); renderer.clear(); renderer.render(stage, fcam);
    stage.children = []; stage.overrideMaterial = null;
    u.uFootWin.value.set(0.5 - cx / FOOT, 0.5 - cz / FOOT, 1 / FOOT, 1 / FOOT);
  };

  // ---- Druck: Fußspuren richten sich langsam wieder auf
  const trail = [];
  let trailT = 0;
  const drawPress = (renderer, dt, cx, cz) => {
    const { press, pcam, stage, steps, spots } = M, A = spots.array;
    let n = 0;
    const put = (x, z, r, s) => { if (n < M.N && Math.abs(x - cx) < PRESS / 2 && Math.abs(z - cz) < PRESS / 2) { A.set([x, z, r, s], n * 4); n++; } };
    const p = G.player?.pos;
    if (p) {
      put(p.x, p.z, 0.62, 0.85);
      if ((trailT -= dt) < 0) { trailT = 0.14; const l = trail[trail.length - 1]; if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 0.35) trail.push({ x: p.x, z: p.z, t: 0 }); }
    }
    for (const t of trail) t.t += dt;
    while (trail.length && (trail[0].t > 5 || trail.length > 70)) trail.shift();
    for (const t of trail) put(t.x, t.z, 0.5, 0.6 * (1 - t.t / 5));
    for (const m of G.monsters?.list || []) if (m?.pos && m.alive) put(m.pos.x, m.pos.z, (m.radius || 0.5) * 1.35, 0.75);
    for (const a of G.animals?.animals || []) { const q = a?.position || a?.pos; if (q) put(q.x, q.z, 0.75, 0.6); }
    for (const d of G.loot?.items || []) { const q = d?.pos || d; if (Number.isFinite(q?.x)) put(q.x, q.z, 0.75, 1); }
    spots.clearUpdateRanges(); spots.addUpdateRange(0, n * 4); spots.needsUpdate = n > 0;
    steps.geometry.instanceCount = n;
    const list = [];
    for (const c of G.scene.children) {
      if (!c.visible) continue;
      if (MARKS.has(c.name)) list.push(c);
      else if (c.name === 'hexFx' || c.name === 'graveFx' || c.name === 'player' || c.name.startsWith('boss_')) for (const k of c.children) if (k.visible && MARKS.has(k.name)) list.push(k);
    }
    if (n) list.push(steps);
    pcam.position.set(cx, 40, cz); pcam.lookAt(cx, 0, cz); pcam.updateMatrixWorld();
    renderer.setRenderTarget(press); renderer.clear();
    if (list.length) { stage.children = list; renderer.render(stage, pcam); stage.children = []; }
    u.uPressWin.value.set(0.5 - cx / PRESS, 0.5 + cz / PRESS, 1 / PRESS, -1 / PRESS);
  };

  const black = new THREE.Color(0), oldClear = new THREE.Color();
  group.userData.meadow = {
    uniforms, group,
    /** Vor dem Zeichnen der Szene (render/post.js). */
    prepare(renderer, cam, dt) {
      u.uMdTime.value += dt;
      u.uMdWind.value.z += (0.55 + (G.weather?.wet || 0) * 0.55 - u.uMdWind.value.z) * Math.min(1, dt);   // Regen und Sturm zausen das Gras
      cam.updateMatrixWorld();
      choose(cam);
      // Mittelpunkt der Karten: der Boden, auf den die Kamera blickt
      const f = cam.getWorldDirection(_dir), reach = f.y < -0.05 ? Math.min(34, eye.y / -f.y) : 34;
      const cx = eye.x + f.x * reach * 0.9, cz = eye.z + f.z * reach * 0.9;
      const rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, al = renderer.getClearAlpha(), ac = renderer.autoClear;
      renderer.getClearColor(oldClear);
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false; renderer.autoClear = false;
      renderer.setClearColor(black, 0);
      footT -= dt;
      const moved = Math.hypot(footC.x - cx, footC.y - cz);
      if (moved > 22 || (footT < 0 && (moved > 6 || G.state !== 'menu'))) { footT = G.buildMode?.active ? 0.5 : 2.5; const q = FOOT / FOOT_RES; drawFoot(renderer, Math.round(cx / q) * q, Math.round(cz / q) * q); }
      const q = PRESS / PRESS_RES;
      drawPress(renderer, dt, Math.round(cx / q) * q, Math.round(cz / q) * q);
      renderer.setRenderTarget(rt); renderer.setClearColor(oldClear, al);
      renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = need; renderer.autoClear = ac;
    },
    refresh() { footT = 0; },
    dispose() { off?.(); u.uHeight.value?.dispose(); uniforms.uCut.value.dispose(); gu.uSplat.value.dispose(); bladeMat.dispose(); flowerMat.dispose(); for (const l of lods) l.mesh.geometry.dispose(); flowers.geometry.dispose(); },
  };
  /** Selbst angelegte Wege (gespeicherte Pinselstriche, der oberste zählt) frei halten. */
  group.userData.strokes = (list, area) => splat.cutStrokes(list, area);
  ground.geometry.addEventListener('dispose', () => group.userData.meadow.dispose());
  splat.grass = group;
  return group;
}
const _dir = new THREE.Vector3();
