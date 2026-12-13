// Prop factory + static batching.
//
// PROP_BUILDERS[kind](rng, opts) returns a prop description in local space (origin = base centre):
//   { parts: [{geo, mat, color?}], colliders: [...], lights: [...], flames: [...], tags? }
// colliders: {type:'circle', x, z, r} | {type:'box', x, z, hw, hd, rot} | {type:'seg', x1, z1, x2, z2, hw}
// lights:    {x, y, z, color, intensity, distance, flicker, castShadow}
// flames:    {x, y, z, scale}
//
// PropKit.place(kind, x, z, {rot, scale, ...}) bakes the parts into per-chunk, per-material batches and
// rasterises colliders into the nav grid. PropKit.build() merges each batch into one static mesh.
//
// GLB SWAP: to replace a procedural kind with a modelled piece, override its builder, e.g.
//   PROP_BUILDERS.deadTree = glbBuilder(gltf, ['tree_dead_a', 'tree_dead_b'], 'bark', {type:'circle', r:0.5});
// (glbBuilder below turns GLB mesh nodes into parts; geometry gets baked into the same batches.)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/G.js';
import { cutoutMaterial, patchCutout } from '../render/occlusion.js';

/** Teile unter diesem Radius (m) werfen keine Schatten (Leistung, Paket P1 L3). */
const SMALL_NO_SHADOW_R = 0.35;
const _maxScale = (m) => { const e = m.elements; return Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])); };

const V3 = THREE.Vector3;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _up = new V3(0, 1, 0);

// ------------------------------------------------------------------------------------------ materials
const MAT_DEFS = {
  stone: { map: 'stone', normalMap: 'stoneNormal', color: 0xb9b5ad, roughness: 0.93, uv: 0.2 },
  darkstone: { map: 'stone', normalMap: 'stoneNormal', color: 0x6f6c68, roughness: 0.95, uv: 0.25 },
  rock: { map: 'rock', normalMap: 'rockNormal', color: 0xa29d95, roughness: 0.96, uv: 0.45, flat: true },
  cliff: { map: 'rock', normalMap: 'rockNormal', color: 0x6e6b67, roughness: 0.97, uv: 0.12, flat: true },
  bark: { map: 'bark', normalMap: 'barkNormal', color: 0x9a8f84, roughness: 0.95, uv: 0.7, flat: true },
  wood: { map: 'wood', color: 0x9a8670, roughness: 0.9, uv: 0.55 },
  roof: { map: 'wood', color: 0x5a5a64, roughness: 0.85, uv: 0.9 },
  hay: { map: 'groundGrass', color: 0xd2b67a, roughness: 1, uv: 0.6, flat: true },
  iron: { color: 0x34343a, roughness: 0.5, metalness: 0.75 },
  bronze: { color: 0x6a4a28, roughness: 0.42, metalness: 0.85 },
  cloth: { color: 0x5a1c18, roughness: 1, side: THREE.DoubleSide },
  burlap: { color: 0x6a5a40, roughness: 1, side: THREE.DoubleSide, flat: true },
  thorn: { color: 0x241c16, roughness: 0.9, flat: true },
  bone: { color: 0xd2c8aa, roughness: 0.75 },
  void: { color: 0x050505, roughness: 1, basic: true },
  water: { color: 0x0b1418, roughness: 0.15, metalness: 0.2 },
  glow: { emissive: [1.45, 0.4, 0.06], basic: true, nofog: true },     // warm windows (shine through the fog)
  coal: { emissive: [1.25, 0.32, 0.05], basic: true },
  rune: { emissive: [0.18, 0.5, 1.45], basic: true },
};
const NO_SHADOW_CAST = new Set(['glow', 'coal', 'rune', 'void', 'water']);
// procedural structure materials dissolve around the hero when they block the camera (render/occlusion.js)
const CUTOUT_KEYS = new Set(['stone', 'darkstone', 'cliff', 'bark', 'wood', 'roof', 'glow', 'rune', 'cloth', 'iron', 'void', 'thorn']);
const materialCache = new Map();

/** Shared material by key (created once, marked shared so area unloads keep it). */
export function propMaterial(key) {
  if (materialCache.has(key)) return materialCache.get(key);
  const d = MAT_DEFS[key];
  if (!d) throw new Error('unknown prop material ' + key);
  let m;
  if (d.basic) {
    const c = d.emissive ? new THREE.Color(d.emissive[0], d.emissive[1], d.emissive[2]) : new THREE.Color(d.color);
    m = new THREE.MeshBasicMaterial({ color: c, vertexColors: true, fog: !d.nofog });
  } else {
    m = new THREE.MeshStandardMaterial({
      color: d.color, roughness: d.roughness ?? 0.9, metalness: d.metalness ?? 0, vertexColors: true,
      flatShading: !!d.flat, side: d.side ?? THREE.FrontSide,
    });
    if (d.map) m.map = G.assets.tex(d.map);
    if (d.normalMap) { m.normalMap = G.assets.tex(d.normalMap); m.normalScale.set(0.9, 0.9); }
  }
  m.name = 'prop_' + key;
  if (CUTOUT_KEYS.has(key)) patchCutout(m);
  G.assets.markShared(m);
  materialCache.set(key, m);
  return m;
}

// ------------------------------------------------------------------------------------------ geometry helpers
function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
const T = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  _m.compose(new V3(x, y, z), _q.setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
  return prep(geo).applyMatrix4(_m);
};
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => T(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, rx, ry, rz);
const boxC = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => T(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
const cyl = (rt, rb, h, seg, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, open = false) => T(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), x, y + h / 2, z, rx, ry, rz);

/** Cylinder from point a along direction dir (unit) for len. */
function limb(a, dir, len, r0, r1, seg = 5) {
  const g = prep(new THREE.CylinderGeometry(r1, r0, len, seg, 1, false));
  g.translate(0, len / 2, 0);
  _q.setFromUnitVectors(_up, dir);
  _m.compose(a, _q, new V3(1, 1, 1));
  return g.applyMatrix4(_m);
}

/** Deterministic positional noise displacement (shared vertices move together). */
function displace(geo, amp, seed = 1, freq = 1.7) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = (a, b, c) => {
      const s = Math.sin(a * 12.9898 * freq + b * 78.233 * freq + c * 37.719 * freq + seed * 4.13) * 43758.5453;
      return (s - Math.floor(s)) * 2 - 1;
    };
    const kx = Math.round(x * 100) / 100, ky = Math.round(y * 100) / 100, kz = Math.round(z * 100) / 100;
    p.setXYZ(i, x + h(kx, ky, kz) * amp, y + h(ky, kz, kx) * amp * 0.7, z + h(kz, kx, ky) * amp);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function rockGeo(rng, sx, sy, sz, detail = 1) {
  const g = prep(new THREE.IcosahedronGeometry(1, detail));
  displace(g, 0.22, rng.range(0, 100), 1.3);
  g.scale(sx, sy, sz);
  return g;
}

const P = (geo, mat, color) => ({ geo, mat, color });

// ------------------------------------------------------------------------------------------ builders
export const PROP_BUILDERS = {
  deadTree(rng, o) {
    const h = o.height ?? rng.range(4.5, 8.5);
    const parts = [];
    const r = h * 0.05;
    let base = new V3(0, -0.2, 0);
    let dir = new V3(rng.range(-0.18, 0.18), 1, rng.range(-0.18, 0.18)).normalize();
    let r0 = r * 1.35;
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const len = (h * 0.68) / 3;
      const r1 = r0 * 0.7;
      parts.push(P(limb(base, dir, len + 0.05, r0, r1, 6), 'bark'));
      pts.push({ p: base.clone(), d: dir.clone(), len, r: r0 });
      base = base.clone().addScaledVector(dir, len);
      dir = dir.clone().add(new V3(rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3))).normalize();
      r0 = r1;
    }
    // crown spike
    parts.push(P(limb(base, dir, h * 0.22, r0, 0.01, 5), 'bark'));
    // root flare
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const d = new V3(Math.cos(a), -0.25, Math.sin(a)).normalize();
      parts.push(P(limb(new V3(0, 0.35, 0), d, r * 6, r * 0.9, 0.02, 4), 'bark'));
    }
    // branches
    const nb = rng.int(4, 7);
    for (let i = 0; i < nb; i++) {
      const seg = pts[rng.int(1, 2)];
      const along = rng.range(0.2, 1);
      const start = seg.p.clone().addScaledVector(seg.d, seg.len * along);
      const a = (i / nb) * Math.PI * 2 + rng.range(-0.5, 0.5);
      const bd = new V3(Math.cos(a), rng.range(0.35, 1.1), Math.sin(a)).normalize();
      const blen = h * rng.range(0.22, 0.42);
      const br = seg.r * 0.45;
      parts.push(P(limb(start, bd, blen, br, br * 0.25, 4), 'bark'));
      // twig
      const tStart = start.clone().addScaledVector(bd, blen * rng.range(0.5, 0.85));
      const td = bd.clone().add(new V3(rng.range(-0.8, 0.8), rng.range(0, 0.6), rng.range(-0.8, 0.8))).normalize();
      parts.push(P(limb(tStart, td, blen * 0.5, br * 0.3, 0.01, 3), 'bark'));
    }
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: Math.max(0.35, r * 1.4) }] };
  },

  stump(rng) {
    const parts = [P(cyl(0.32, 0.45, rng.range(0.4, 0.8), 6), 'bark')];
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.45 }] };
  },

  log(rng, o) {
    const len = o.length ?? rng.range(3, 5);
    const parts = [P(T(new THREE.CylinderGeometry(0.28, 0.34, len, 6), 0, 0.3, 0, 0, 0, Math.PI / 2), 'bark')];
    return { parts, colliders: [{ type: 'seg', x1: -len / 2, z1: 0, x2: len / 2, z2: 0, hw: 0.35 }] };
  },

  rock(rng, o) {
    const s = o.size ?? rng.range(0.5, 1.6);
    const g = rockGeo(rng, s * rng.range(0.9, 1.4), s * rng.range(0.5, 0.9), s * rng.range(0.8, 1.2), s > 1.2 ? 1 : 0);
    g.translate(0, s * 0.25, 0);
    return { parts: [P(g, 'rock')], colliders: s > 0.55 ? [{ type: 'circle', x: 0, z: 0, r: s * 0.9 }] : [] };
  },

  cliff(rng, o) {
    const w = o.width ?? rng.range(8, 14), hgt = o.height ?? rng.range(7, 15), d = o.depth ?? rng.range(6, 10);
    const parts = [];
    const g = rockGeo(rng, w * 0.6, hgt * 0.6, d * 0.6, 1);
    g.translate(0, hgt * 0.35, 0);
    parts.push(P(g, 'cliff'));
    for (let i = 0; i < 2; i++) {
      const g2 = rockGeo(rng, w * rng.range(0.25, 0.4), hgt * rng.range(0.3, 0.6), d * rng.range(0.25, 0.4), 1);
      g2.translate(rng.range(-w * 0.4, w * 0.4), hgt * rng.range(0.1, 0.3), rng.range(-d * 0.3, d * 0.3));
      parts.push(P(g2, 'cliff'));
    }
    return { parts, colliders: [{ type: 'box', x: 0, z: 0, hw: w * 0.5, hd: d * 0.45, rot: 0 }] };
  },

  thorns(rng, o) {
    const s = o.size ?? rng.range(1, 1.8);
    const parts = [];
    const core = rockGeo(rng, s * 0.8, s * 0.45, s * 0.8, 0);
    core.translate(0, s * 0.25, 0);
    parts.push(P(core, 'thorn'));
    const n = rng.int(10, 16);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = new V3(Math.cos(a), rng.range(0.25, 1.2), Math.sin(a)).normalize();
      const st = new V3(Math.cos(a) * s * 0.3, s * 0.2, Math.sin(a) * s * 0.3);
      parts.push(P(limb(st, d, s * rng.range(0.8, 1.6), 0.06 * s, 0.005, 3), 'thorn'));
    }
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: s * 0.85 }] };
  },

  gravestone(rng, o) {
    const type = o.type ?? rng.pick(['slab', 'slab', 'cross', 'obelisk', 'broken', 'slab']);
    const stone = [];
    const tone = rng.range(0.75, 1.05);
    const c = new THREE.Color(tone, tone * 0.98, tone * 0.95);
    if (type === 'slab' || type === 'broken') {
      const hh = type === 'broken' ? rng.range(0.35, 0.6) : rng.range(0.75, 1.1);
      stone.push(box(0.62, hh, 0.16));
      // rounded top: half cylinder, axis along Z, curved side up
      if (type === 'slab') stone.push(T(new THREE.CylinderGeometry(0.31, 0.31, 0.16, 8, 1, false, 0, Math.PI), 0, hh, 0, 0, Math.PI / 2, Math.PI / 2));
    } else if (type === 'cross') {
      stone.push(box(0.16, 1.25, 0.14));
      stone.push(boxC(0.62, 0.14, 0.14, 0, 0.9, 0));
    } else {
      stone.push(cyl(0.14, 0.24, 1.5, 4, 0, 0, 0, 0, Math.PI / 4, 0));
      stone.push(T(new THREE.ConeGeometry(0.16, 0.3, 4), 0, 1.65, 0, 0, Math.PI / 4, 0));
    }
    // weathered tilt applied to the whole stone
    const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rng.range(-0.14, 0.14), 0, rng.range(-0.12, 0.12)));
    const parts = stone.map((g) => P(g.applyMatrix4(tilt), 'stone', c));
    // grave mound
    const mound = prep(new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2));
    mound.scale(0.5, 0.09, 0.95); mound.translate(0, 0, -1.0);
    parts.push(P(mound, 'rock', new THREE.Color(0.62, 0.58, 0.52)));
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.35 }] };
  },

  fence(rng, o) {
    const len = o.length ?? 6;
    const n = Math.max(1, Math.round(len / 2));
    const step = len / n;
    const parts = [], colliders = [];
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + i * step;
      if (rng.chance(0.12)) continue; // missing post
      parts.push(P(box(0.14, rng.range(1.0, 1.3), 0.14, x, -0.1, 0, rng.range(-0.12, 0.12), 0, rng.range(-0.15, 0.15)), 'wood'));
    }
    for (let i = 0; i < n; i++) {
      const x0 = -len / 2 + i * step, xm = x0 + step / 2;
      const broken = rng.chance(o.broken ?? 0.25);
      for (const y of [0.45, 0.9]) {
        if (broken && rng.chance(0.6)) {
          if (rng.chance(0.5)) parts.push(P(boxC(step * 0.6, 0.09, 0.06, x0 + step * 0.3, y * 0.5, 0.1, 0, 0.2, rng.range(-0.8, -0.4)), 'wood'));
          continue;
        }
        parts.push(P(boxC(step + 0.1, 0.09, 0.06, xm, y + rng.range(-0.04, 0.04), 0.05, 0, 0, rng.range(-0.04, 0.04)), 'wood'));
      }
      if (!broken) colliders.push({ type: 'seg', x1: x0, z1: 0, x2: x0 + step, z2: 0, hw: 0.15 });
    }
    return { parts, colliders };
  },

  ruinWall(rng, o) {
    const len = o.length ?? 6, hgt = o.height ?? 3, th = o.thickness ?? 0.7;
    const parts = [];
    const n = Math.max(1, Math.round(len / 1.1));
    const step = len / n;
    let h = hgt * rng.range(0.6, 1);
    for (let i = 0; i < n; i++) {
      h = Math.max(0.5, Math.min(hgt, h + rng.range(-0.9, 0.9) * hgt * 0.35));
      if (o.even) h = hgt;
      const x = -len / 2 + step * (i + 0.5);
      parts.push(P(box(step + 0.02, h, th, x, 0, 0), o.mat || 'stone'));
      if (!o.even && rng.chance(0.25)) parts.push(P(boxC(0.45, 0.3, 0.4, x + rng.range(-0.4, 0.4), 0.15, th * rng.sign() * 0.9, rng.range(-0.3, 0.3), rng.range(0, 3), 0), 'stone'));
    }
    if (o.pillars) {
      for (let i = 0; i <= Math.floor(len / o.pillars); i++) {
        const x = -len / 2 + Math.min(len, i * o.pillars);
        parts.push(P(box(th * 1.5, hgt + 0.4, th * 1.5, x, 0, 0), 'stone'));
        parts.push(P(T(new THREE.ConeGeometry(th * 1.1, 0.4, 4), x, hgt + 0.6, 0, 0, Math.PI / 4, 0), 'stone'));
      }
    }
    return { parts, colliders: [{ type: 'seg', x1: -len / 2, z1: 0, x2: len / 2, z2: 0, hw: th / 2 + 0.05 }] };
  },

  haystack(rng, o) {
    const s = o.size ?? rng.range(0.9, 1.4);
    const prof = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; prof.push(new THREE.Vector2(Math.max(0.02, Math.sin((1 - t) * Math.PI * 0.5 + 0.2) * 1.2 * (1 - t * 0.25)), t * 1.9)); }
    const g = prep(new THREE.LatheGeometry(prof, 9));
    displace(g, 0.08, rng.range(0, 50), 2);
    g.scale(s, s * rng.range(0.85, 1.1), s);
    return { parts: [P(g, 'hay')], colliders: [{ type: 'circle', x: 0, z: 0, r: 1.25 * s }] };
  },

  cart(rng) {
    const parts = [];
    const tilt = rng.range(0.05, 0.22);
    parts.push(P(boxC(1.5, 0.12, 2.6, 0, 0.75, 0, 0, 0, tilt), 'wood'));
    parts.push(P(boxC(0.08, 0.45, 2.6, -0.72, 1.0 - tilt * 0.7, 0, 0, 0, tilt), 'wood'));
    parts.push(P(boxC(0.08, 0.45, 2.6, 0.72, 1.0 + tilt * 0.7, 0, 0, 0, tilt), 'wood'));
    parts.push(P(boxC(1.5, 0.45, 0.08, 0, 1.0, -1.28, 0, 0, tilt), 'wood'));
    // wheels: one intact, one fallen
    parts.push(P(T(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 10), 0.85, 0.62, 0.3, 0, 0, Math.PI / 2), 'wood'));
    parts.push(P(T(new THREE.TorusGeometry(0.55, 0.05, 4, 10), 0.92, 0.62, 0.3, 0, Math.PI / 2, 0), 'iron'));
    parts.push(P(T(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 10), -1.6, 0.06, 0.9, 0.1, 0, 0), 'wood'));
    // shafts
    parts.push(P(boxC(0.08, 0.08, 2.2, -0.45, 0.45, 2.1, -0.3, 0, 0), 'wood'));
    parts.push(P(boxC(0.08, 0.08, 2.2, 0.45, 0.45, 2.1, -0.3, 0, 0), 'wood'));
    // sack
    const sack = rockGeo(rng, 0.35, 0.3, 0.45, 0); sack.translate(0.2, 1.05, -0.4);
    parts.push(P(sack, 'burlap'));
    return { parts, colliders: [{ type: 'box', x: 0, z: 0.3, hw: 0.9, hd: 1.6, rot: 0 }] };
  },

  well(rng) {
    const parts = [];
    parts.push(P(cyl(1.0, 1.08, 0.9, 10, 0, 0, 0, 0, 0, 0, true), 'stone'));
    parts.push(P(cyl(0.82, 0.82, 0.9, 10, 0, 0, 0, 0, 0, 0, true), 'darkstone'));
    parts.push(P(T(new THREE.TorusGeometry(0.92, 0.14, 4, 12), 0, 0.92, 0, Math.PI / 2, 0, 0), 'stone'));
    parts.push(P(cyl(0.82, 0.82, 0.02, 10, 0, 0.35, 0), 'water'));
    parts.push(P(box(0.14, 2.3, 0.14, -0.95, 0, 0), 'wood'));
    parts.push(P(box(0.14, 2.3, 0.14, 0.95, 0, 0), 'wood'));
    parts.push(P(boxC(2.2, 0.12, 0.12, 0, 2.2, 0), 'wood'));
    parts.push(P(boxC(1.6, 0.06, 1.3, 0, 2.55, -0.35, 0.55, 0, 0), 'roof'));
    parts.push(P(boxC(1.6, 0.06, 1.3, 0, 2.55, 0.35, -0.55, 0, 0), 'roof'));
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 1.15 }] };
  },

  torch(rng, o) {
    const parts = [];
    const h = o.height ?? 2.4;
    parts.push(P(cyl(0.06, 0.09, h, 5, 0, 0, 0, rng.range(-0.05, 0.05), 0, rng.range(-0.05, 0.05)), 'wood'));
    parts.push(P(cyl(0.16, 0.09, 0.28, 6, 0, h - 0.05, 0, 0, 0, 0, true), 'iron'));
    parts.push(P(cyl(0.12, 0.12, 0.05, 6, 0, h + 0.05, 0), 'coal'));
    return {
      parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.22 }],
      flames: [{ x: 0, y: h + 0.08, z: 0, scale: 0.55 }],
      lights: [{ x: 0, y: h + 0.4, z: 0, color: 0xffb257, intensity: 32, distance: 11, flicker: 0.13, castShadow: true, shadowNear: 0.9 }],
    };
  },

  brazier(rng, o) {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      parts.push(P(limb(new V3(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45), new V3(-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3).normalize(), 0.85, 0.04, 0.04, 4), 'iron'));
    }
    parts.push(P(cyl(0.58, 0.3, 0.32, 8, 0, 0.72, 0, 0, 0, 0, true), 'iron'));
    parts.push(P(cyl(0.3, 0.3, 0.05, 8, 0, 0.72, 0), 'iron'));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rng.range(-0.3, 0.3), d = i === 0 ? 0 : rng.range(0.15, 0.35);
      const c = rockGeo(rng, rng.range(0.1, 0.16), rng.range(0.07, 0.11), rng.range(0.1, 0.16), 0);
      c.translate(Math.cos(a) * d, 0.93 + rng.range(0, 0.05), Math.sin(a) * d);
      parts.push(P(c, 'coal'));
    }
    return {
      parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.6 }],
      flames: [{ x: 0, y: 1.0, z: 0, scale: (o.scale ?? 1) * 0.95 }],
      lights: [{ x: 0, y: 2.0, z: 0, color: 0xffaa50, intensity: 46, distance: 14, flicker: 0.1, castShadow: false }],
    };
  },

  banner(rng, o) {
    const parts = [];
    parts.push(P(cyl(0.06, 0.08, 4.2, 5), 'wood'));
    parts.push(P(boxC(1.3, 0.08, 0.08, 0, 4.0, 0), 'wood'));
    const cloth = prep(new THREE.PlaneGeometry(1.1, 2.2, 3, 6));
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i);
      p.setZ(i, Math.sin(y * 2.2 + x * 3) * 0.12);
      if (y < -0.7 && Math.abs(Math.sin(x * 9)) > 0.6) p.setY(i, y + 0.4); // tattered edge
    }
    cloth.computeVertexNormals();
    cloth.translate(0, 2.85, 0.05);
    parts.push(P(cloth, 'cloth', o.color ? new THREE.Color(o.color) : undefined));
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.2 }] };
  },

  scarecrow(rng) {
    const parts = [];
    parts.push(P(cyl(0.07, 0.09, 2.6, 5, 0, 0, 0, 0, 0, rng.range(-0.1, 0.1)), 'wood'));
    parts.push(P(boxC(1.8, 0.09, 0.09, 0, 1.95, 0, 0, 0, rng.range(-0.25, 0.25)), 'wood'));
    const head = rockGeo(rng, 0.26, 0.3, 0.26, 0); head.translate(0, 2.55, 0);
    parts.push(P(head, 'burlap'));
    parts.push(P(T(new THREE.ConeGeometry(0.42, 0.55, 7), 0, 2.95, 0, 0.15, 0, 0.1), 'burlap', new THREE.Color(0.35, 0.3, 0.25)));
    const coat = prep(new THREE.CylinderGeometry(0.28, 0.5, 1.2, 7, 2, true));
    displace(coat, 0.06, rng.range(0, 9), 3);
    coat.translate(0, 1.55, 0);
    parts.push(P(coat, 'burlap', new THREE.Color(0.55, 0.42, 0.32)));
    return { parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.3 }] };
  },

  houseRuin(rng, o) {
    const W = o.width ?? 9, D = o.depth ?? 7, H = o.height ?? 3.4, th = 0.6;
    const parts = [], colliders = [];
    const wall = (x1, z1, x2, z2, hmax, gapAt = -1, gapW = 1.6) => {
      const len = Math.hypot(x2 - x1, z2 - z1), rot = Math.atan2(z2 - z1, x2 - x1);
      const segs = [];
      if (gapAt >= 0) { segs.push([0, gapAt - gapW / 2]); segs.push([gapAt + gapW / 2, len]); } else segs.push([0, len]);
      for (const [a, b] of segs) {
        if (b - a < 0.3) continue;
        const n = Math.max(1, Math.round((b - a) / 1.0)), step = (b - a) / n;
        let h = hmax * rng.range(0.6, 1);
        for (let i = 0; i < n; i++) {
          h = Math.max(0.6, Math.min(hmax, h + rng.range(-0.8, 0.8)));
          const t = a + step * (i + 0.5);
          const cx = x1 + Math.cos(rot) * t, cz = z1 + Math.sin(rot) * t;
          parts.push(P(box(step + 0.03, h, th, cx, 0, cz, 0, -rot, 0), 'stone', new THREE.Color(0.95, 0.92, 0.86)));
        }
        const sx = x1 + Math.cos(rot) * a, sz = z1 + Math.sin(rot) * a, ex = x1 + Math.cos(rot) * b, ez = z1 + Math.sin(rot) * b;
        colliders.push({ type: 'seg', x1: sx, z1: sz, x2: ex, z2: ez, hw: th / 2 + 0.05 });
      }
    };
    const hw = W / 2, hd = D / 2;
    wall(-hw, hd, hw, hd, H, W * 0.5, 1.8);            // front with door
    wall(-hw, -hd, hw, -hd, H * 1.1, W * 0.3, 1.0);    // back with window gap
    wall(-hw, -hd, -hw, hd, H * 1.15);                  // left
    wall(hw, -hd, hw, hd, H * 0.7, D * 0.45, 2.2);      // right, partly collapsed
    // chimney
    parts.push(P(box(1.1, H + 2.2, 1.1, -hw + 0.6, 0, -hd + 0.6), 'stone'));
    // roof beams + remaining roof panels
    for (let i = 0; i < 4; i++) {
      const x = -hw + 1 + i * ((W - 2) / 3);
      if (rng.chance(0.3)) continue;
      parts.push(P(boxC(0.18, 0.18, D * 0.62, x, H + 1.1, -hd * 0.45, 0.62, 0, 0), 'wood'));
      if (rng.chance(0.6)) parts.push(P(boxC(0.18, 0.18, D * 0.62, x, H + 1.1, hd * 0.45, -0.62, 0, 0), 'wood'));
    }
    // a few surviving roof planks (mostly open to the sky)
    if (rng.chance(0.6)) parts.push(P(boxC(1.2, 0.07, D * 0.45, -hw + 1.4, H + 1.1, -hd * 0.42, 0.62, 0, rng.range(-0.15, 0.15)), 'roof'));
    parts.push(P(boxC(0.2, 0.2, D * 1.2, 0, H + 2.0, 0, 0, Math.PI / 2, 0.05), 'wood'));
    // floor planks + rubble
    parts.push(P(box(W - 0.8, 0.06, D - 0.8, 0, 0, 0), 'wood', new THREE.Color(0.6, 0.55, 0.5)));
    for (let i = 0; i < 6; i++) {
      const g = rockGeo(rng, rng.range(0.25, 0.55), rng.range(0.15, 0.3), rng.range(0.25, 0.5), 0);
      g.translate(rng.range(-hw, hw), 0.1, rng.range(-hd - 1, hd + 1));
      parts.push(P(g, 'stone'));
    }
    return { parts, colliders, tags: { interior: { w: W - 1.5, d: D - 1.5 } } };
  },

  barn(rng, o) {
    const W = o.width ?? 10, D = o.depth ?? 14, H = 4.2;
    const parts = [], colliders = [];
    const plankWall = (x1, z1, x2, z2, gap) => {
      const len = Math.hypot(x2 - x1, z2 - z1), rot = Math.atan2(z2 - z1, x2 - x1);
      const n = Math.round(len / 0.55);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) * (len / n);
        if (gap && Math.abs(t - len / 2) < gap / 2) continue;
        if (rng.chance(0.1)) continue;
        const ph = H * rng.range(0.55, 1);
        parts.push(P(box(0.5, ph, 0.12, x1 + Math.cos(rot) * t, 0, z1 + Math.sin(rot) * t, 0, -rot, rng.range(-0.03, 0.03)), 'wood', new THREE.Color(0.75, 0.68, 0.6)));
      }
      if (gap) {
        const a = len / 2 - gap / 2, b = len / 2 + gap / 2;
        colliders.push({ type: 'seg', x1, z1, x2: x1 + Math.cos(rot) * a, z2: z1 + Math.sin(rot) * a, hw: 0.2 });
        colliders.push({ type: 'seg', x1: x1 + Math.cos(rot) * b, z1: z1 + Math.sin(rot) * b, x2, z2, hw: 0.2 });
      } else colliders.push({ type: 'seg', x1, z1, x2, z2, hw: 0.2 });
    };
    const hw = W / 2, hd = D / 2;
    plankWall(-hw, -hd, -hw, hd);
    plankWall(hw, -hd, hw, hd);
    plankWall(-hw, hd, hw, hd, 3.4);
    plankWall(-hw, -hd, hw, -hd);
    for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [-hw, 0], [hw, 0]]) parts.push(P(box(0.3, H + 0.3, 0.3, x, 0, z), 'wood'));
    // collapsed roof: one side intact panels, other side rafters
    for (let i = 0; i < 5; i++) {
      const z = -hd + 1.2 + i * ((D - 2.4) / 4);
      parts.push(P(boxC(W * 0.62, 0.16, 0.16, -hw * 0.5, H + 1.3, z, 0, 0, -0.55), 'wood'));
      if (i % 2 === 0) parts.push(P(boxC(W * 0.62, 0.16, 0.16, hw * 0.5, H + 1.3, z, 0, 0, 0.55), 'wood'));
    }
    parts.push(P(boxC(W * 0.62, 0.1, D * 0.7, -hw * 0.5, H + 1.38, -hd * 0.2, 0, 0, -0.55), 'roof'));
    parts.push(P(boxC(0.22, 0.22, D, 0, H + 2.6, 0), 'wood'));
    // hay inside
    const hay = PROP_BUILDERS.haystack(rng, { size: 0.9 });
    for (const pp of hay.parts) { pp.geo.translate(-hw + 2, 0, -hd + 2.5); parts.push(pp); }
    return { parts, colliders };
  },

  mausoleum(rng, o) {
    const W = o.width ?? 4.6, D = o.depth ?? 6, H = o.height ?? 3.6;
    const parts = [];
    parts.push(P(box(W + 0.6, 0.35, D + 0.6, 0, 0, 0), 'stone'));
    parts.push(P(box(W, H, D, 0, 0.35, 0), 'stone', new THREE.Color(0.85, 0.83, 0.8)));
    // pediment roof
    const shape = new THREE.Shape([new THREE.Vector2(-W / 2 - 0.4, 0), new THREE.Vector2(W / 2 + 0.4, 0), new THREE.Vector2(0, 1.5)]);
    const ped = prep(new THREE.ExtrudeGeometry(shape, { depth: D + 0.6, bevelEnabled: false }));
    ped.translate(0, H + 0.35, -D / 2 - 0.3);
    parts.push(P(ped, 'darkstone'));
    // columns + door
    for (const x of [-W / 2 + 0.35, W / 2 - 0.35]) parts.push(P(cyl(0.22, 0.26, H, 8, x, 0.35, D / 2 + 0.35), 'stone'));
    parts.push(P(box(1.4, 2.3, 0.1, 0, 0.35, D / 2 + 0.02), 'void'));
    parts.push(P(box(1.0, 0.9, 0.12, 0, H - 0.4, D / 2 + 0.03), 'darkstone'));
    return { parts, colliders: [{ type: 'box', x: 0, z: 0, hw: W / 2 + 0.3, hd: D / 2 + 0.6, rot: 0 }] };
  },

  waypointStone(rng) {
    const parts = [];
    parts.push(P(cyl(1.6, 1.8, 0.3, 8), 'stone'));
    parts.push(P(cyl(1.1, 1.3, 0.25, 8, 0, 0.3), 'darkstone'));
    parts.push(P(cyl(0.32, 0.5, 2.6, 4, 0, 0.55, 0, 0, Math.PI / 4, 0), 'darkstone'));
    parts.push(P(T(new THREE.ConeGeometry(0.34, 0.5, 4), 0, 3.4, 0, 0, Math.PI / 4, 0), 'darkstone'));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      parts.push(P(boxC(0.06, 1.6, 0.1, Math.cos(a) * 0.36, 1.7, Math.sin(a) * 0.36, 0, -a, 0), 'rune'));
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push(P(boxC(0.35, 0.03, 0.08, Math.cos(a) * 1.25, 0.56, Math.sin(a) * 1.25, 0, -a, 0), 'rune'));
    }
    return {
      parts, colliders: [{ type: 'circle', x: 0, z: 0, r: 0.7 }],
      lights: [{ x: 0, y: 2.2, z: 0, color: 0x6f9cff, intensity: 14, distance: 8, flicker: 0.03 }],
    };
  },

  cryptStairs(rng) {
    const parts = [];
    parts.push(P(box(3.6, 0.4, 4.4, 0, 0, 0), 'stone'));
    parts.push(P(box(2.4, 0.02, 3.4, 0, 0.4, 0.2), 'void'));
    for (const x of [-1.5, 1.5]) parts.push(P(box(0.5, 1.6, 4.4, x, 0, 0), 'stone'));
    parts.push(P(box(3.6, 0.6, 0.6, 0, 1.6, -1.9), 'stone'));
    for (let i = 0; i < 7; i++) parts.push(P(boxC(0.05, 0.05, 3.4, -1.0 + i * 0.33, 0.48, 0.2), 'iron'));
    return { parts, colliders: [{ type: 'box', x: 0, z: 0, hw: 1.9, hd: 2.3, rot: 0 }] };
  },

  bell(rng, o) {
    const s = o.size ?? 1;
    const prof = [[0.05, 1.5], [0.55, 1.42], [0.62, 1.2], [0.65, 0.7], [0.8, 0.25], [0.98, 0.05], [0.95, 0.0], [0.7, 0.1]].map(([x, y]) => new THREE.Vector2(x * s, y * s));
    const g = prep(new THREE.LatheGeometry(prof, 14));
    return { parts: [P(g, 'bronze')], colliders: [] };
  },

  gate(rng, o) {
    // twin stone towers + timber gate leaves (open) + lintel; opening width o.opening
    const op = o.opening ?? 6;
    const parts = [], colliders = [];
    for (const sx of [-1, 1]) {
      const x = sx * (op / 2 + 2.2);
      parts.push(P(box(4.4, 9, 4.4, x, 0, 0), 'stone'));
      for (let i = 0; i < 4; i++) for (const [cx, cz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].slice(i, i + 1)) {
        parts.push(P(box(0.9, 0.9, 0.9, x + cx, 9, cz), 'stone'));
      }
      parts.push(P(boxC(0.9, 1.4, 0.2, x + sx * -0.2, 6.2, 2.25), 'void'));
      colliders.push({ type: 'box', x, z: 0, hw: 2.3, hd: 2.3, rot: 0 });
      // open gate leaf
      parts.push(P(box(op / 2, 4.2, 0.22, sx * (op / 2 - 0.3), 0, -op / 4 - 0.4, 0, sx * Math.PI / 2.4, 0), 'wood', new THREE.Color(0.6, 0.52, 0.45)));
    }
    parts.push(P(boxC(op + 1, 1.2, 2.2, 0, 7.4, 0), 'stone'));
    parts.push(P(boxC(op, 0.25, 0.25, 0, 6.6, 1.1), 'iron'));
    return { parts, colliders };
  },

  palisade(rng, o) {
    const len = o.length ?? 10;
    const parts = [];
    const n = Math.round(len / 0.5);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * (len / n);
      const h = rng.range(3.6, 4.6);
      const lean = rng.range(-0.04, 0.04);
      parts.push(P(cyl(0.22, 0.25, h, 6, x, 0, 0, lean, 0, lean), 'bark', new THREE.Color(0.85, 0.78, 0.7)));
      parts.push(P(T(new THREE.ConeGeometry(0.22, 0.6, 6), x + lean * h, h + 0.3, -lean * h * 0.1), 'bark', new THREE.Color(0.85, 0.78, 0.7)));
    }
    parts.push(P(boxC(len, 0.18, 0.12, 0, 1.2, 0.28), 'wood'));
    parts.push(P(boxC(len, 0.18, 0.12, 0, 2.8, 0.28), 'wood'));
    return { parts, colliders: [{ type: 'seg', x1: -len / 2, z1: 0, x2: len / 2, z2: 0, hw: 0.35 }] };
  },

  chapel(rng, o) {
    // Nave along local Z (front door faces +Z), bell tower at the front-left corner, apse at the back.
    const W = 12, L = 24, H = 9, th = 1;
    const parts = [], colliders = [], lights = [];
    const hw = W / 2, hl = L / 2;
    const stoneC = new THREE.Color(0.82, 0.8, 0.77);
    // long walls with lancet windows + buttresses
    for (const sx of [-1, 1]) {
      const x = sx * (hw - th / 2);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const z = -hl + (i + 0.5) * (L / n);
        const isWin = i > 0 && i < n - 1;
        if (isWin) {
          const seg = L / n, ww = seg * 0.34, wy0 = 3.0, wy1 = 6.6;
          parts.push(P(box(th, wy0, seg, x, 0, z), 'stone', stoneC));
          parts.push(P(box(th, H - wy1, seg, x, wy1, z), 'stone', stoneC));
          parts.push(P(box(th, wy1 - wy0, (seg - ww) / 2, x, wy0, z - (seg + ww) / 4), 'stone', stoneC));
          parts.push(P(box(th, wy1 - wy0, (seg - ww) / 2, x, wy0, z + (seg + ww) / 4), 'stone', stoneC));
          // recessed glowing pane + mullion + sill
          parts.push(P(box(0.12, wy1 - wy0, ww, x - sx * 0.25, wy0, z), 'glow'));
          parts.push(P(box(0.22, wy1 - wy0, 0.12, x + sx * 0.05, wy0, z), 'darkstone'));
          parts.push(P(box(0.22, 0.12, ww, x + sx * 0.05, wy0 + (wy1 - wy0) * 0.62, z), 'darkstone'));
          parts.push(P(box(th + 0.3, 0.18, ww + 0.3, x, wy0 - 0.18, z), 'darkstone'));
        } else parts.push(P(box(th, H, L / n, x, 0, z), 'stone', stoneC));
        // buttress
        const bz = -hl + i * (L / n);
        if (i > 0) parts.push(P(box(1.2, H * 0.75, 1.0, x + sx * 1.0, 0, bz, 0, 0, sx * -0.08), 'stone'));
      }
    }
    // gable walls (front with door + rose window, back)
    const gable = new THREE.Shape([new THREE.Vector2(-hw, 0), new THREE.Vector2(hw, 0), new THREE.Vector2(hw, H), new THREE.Vector2(0, H + 5.5), new THREE.Vector2(-hw, H)]);
    const door = new THREE.Path([new THREE.Vector2(-1.4, 0), new THREE.Vector2(1.4, 0), new THREE.Vector2(1.4, 3.6), new THREE.Vector2(0, 4.8), new THREE.Vector2(-1.4, 3.6)]);
    gable.holes.push(door);
    gable.holes.push(new THREE.Path().absarc(0, H + 0.6, 1.25, 0, Math.PI * 2, true));
    const front = prep(new THREE.ExtrudeGeometry(gable, { depth: th, bevelEnabled: false, curveSegments: 14 }));
    front.translate(0, 0, hl - th);
    parts.push(P(front, 'stone', stoneC));
    const back = prep(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-hw, 0), new THREE.Vector2(hw, 0), new THREE.Vector2(hw, H), new THREE.Vector2(0, H + 5.5), new THREE.Vector2(-hw, H)]), { depth: th, bevelEnabled: false }));
    back.translate(0, 0, -hl);
    parts.push(P(back, 'stone', stoneC));
    parts.push(P(box(2.8, 4.6, 0.3, 0, 0, hl - th * 0.6), 'void'));
    parts.push(P(T(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 14), 0, H + 0.6, hl - th * 0.7, Math.PI / 2, 0, 0), 'glow'));
    parts.push(P(T(new THREE.TorusGeometry(1.3, 0.18, 4, 14), 0, H + 0.6, hl + 0.05, 0, 0, 0), 'stone'));
    parts.push(P(T(new THREE.TorusGeometry(0.42, 0.08, 4, 10), 0, H + 0.6, hl + 0.12, 0, 0, 0), 'darkstone'));
    for (let i = 0; i < 6; i++) parts.push(P(boxC(0.09, 2.4, 0.12, 0, H + 0.6, hl + 0.1, 0, 0, (i / 6) * Math.PI), 'darkstone'));
    // door leaves (ajar)
    parts.push(P(box(1.35, 3.6, 0.15, -0.75, 0, hl + 0.35, 0, 0.9, 0), 'wood', new THREE.Color(0.5, 0.42, 0.36)));
    // steps
    for (let i = 0; i < 3; i++) parts.push(P(box(5 - i * 0.6, 0.18, 1.0, 0, i * 0.18, hl + 2.4 - i * 0.7), 'stone'));
    colliders.push({ type: 'box', x: 0, z: 0, hw: hw + 0.4, hd: hl + 0.3, rot: 0 }); // nave (interior not walkable)
    // roof: panels with a collapsed gap on one side, rafters exposed
    const slope = Math.atan2(5.5, hw);
    const rlen = Math.hypot(hw, 5.5) + 0.8;
    for (let i = 0; i < 6; i++) {
      const z = -hl + (i + 0.5) * (L / 6);
      for (const sx of [-1, 1]) {
        const broken = sx === 1 && (i === 2 || i === 3);
        if (!broken) parts.push(P(boxC(rlen, 0.25, L / 6 + 0.05, sx * hw / 2, H + 2.75, z, 0, 0, -sx * slope), 'roof'));
        else for (let k = 0; k < 3; k++) parts.push(P(boxC(rlen * (k === 1 ? 0.6 : 1), 0.2, 0.22, sx * hw / 2 + (k === 1 ? -0.8 : 0), H + 2.75, z - 1.4 + k * 1.4, 0, 0, -sx * slope), 'wood'));
      }
    }
    parts.push(P(boxC(0.4, 0.4, L + 0.6, 0, H + 5.5, 0), 'darkstone'));
    // apse
    parts.push(P(T(new THREE.CylinderGeometry(hw - 0.5, hw - 0.5, H - 1.5, 12, 1, false, Math.PI / 2, Math.PI), 0, (H - 1.5) / 2, -hl, 0, 0, 0), 'stone', stoneC));
    parts.push(P(T(new THREE.SphereGeometry(hw - 0.4, 12, 4, Math.PI, Math.PI, 0, Math.PI / 2), 0, H - 1.5, -hl), 'roof'));
    colliders.push({ type: 'circle', x: 0, z: -hl, r: hw - 0.2 });
    // bell tower at front-left
    const tx = -hw - 2.2, tz = hl - 3.5, TW = 6.4, TH = 19;
    parts.push(P(box(TW + 0.8, 1.2, TW + 0.8, tx, 0, tz), 'stone'));
    parts.push(P(box(TW, TH, TW, tx, 0, tz), 'stone', new THREE.Color(0.78, 0.76, 0.73)));
    for (let i = 1; i < 4; i++) parts.push(P(box(TW + 0.3, 0.35, TW + 0.3, tx, i * 4.8, tz), 'darkstone'));
    // belfry: corner pillars, floor, arches, bell
    const BH = 5;
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(P(box(1.2, BH, 1.2, tx + cx * (TW / 2 - 0.6), TH, tz + cz * (TW / 2 - 0.6)), 'stone'));
    parts.push(P(box(TW + 0.4, 0.6, TW + 0.4, tx, TH + BH, tz), 'darkstone'));
    const bell = PROP_BUILDERS.bell(rng, { size: 1.5 });
    for (const pp of bell.parts) { pp.geo.translate(tx, TH + 1.5, tz); parts.push(pp); }
    parts.push(P(boxC(TW - 1, 0.3, 0.3, tx, TH + BH - 0.6, tz), 'wood'));
    // spire
    parts.push(P(T(new THREE.ConeGeometry(TW * 0.62, 10, 4), tx, TH + BH + 0.6 + 5, tz, 0, Math.PI / 4, 0), 'roof'));
    parts.push(P(boxC(0.12, 1.6, 0.12, tx, TH + BH + 11.2, tz), 'iron'));
    parts.push(P(boxC(0.8, 0.12, 0.12, tx, TH + BH + 11.4, tz), 'iron'));
    // tower door (entrance to the belfry stairs) facing +Z
    parts.push(P(box(1.8, 3.2, 0.2, tx, 0, tz + TW / 2 + 0.02), 'void'));
    parts.push(P(box(2.4, 0.4, 0.4, tx, 3.2, tz + TW / 2 + 0.1), 'darkstone'));
    colliders.push({ type: 'box', x: tx, z: tz, hw: TW / 2 + 0.3, hd: TW / 2 + 0.2, rot: 0 });
    // interior candle glow through the windows
    lights.push({ x: 0, y: 4.5, z: 0, color: 0xffa050, intensity: 60, distance: 16, flicker: 0.08 });
    lights.push({ x: 0, y: H + 0.6, z: hl + 1.5, color: 0xffa860, intensity: 18, distance: 8, flicker: 0.06 });
    return { parts, colliders, lights, tags: { towerDoor: { x: tx, z: tz + TW / 2 + 0.8 } } };
  },
};

/**
 * Build a prop builder from GLB mesh nodes (for the integration step).
 * @param gltf loaded gltf, @param names node names to pick from (random per placement),
 * @param matKey fallback prop material key (null = keep the GLB's own material), @param collider local collider
 */
export function glbBuilder(gltf, names, matKey, collider) {
  return (rng) => {
    const node = gltf.scene.getObjectByName(rng.pick(names));
    const parts = [];
    if (node) {
      node.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
      node.traverse((o) => {
        if (!o.isMesh) return;
        let g = o.geometry.clone();
        if (g.index) g = g.toNonIndexed();
        const vc = g.attributes.color; // keep a reference before prep() strips extra attributes
        g = prep(g);
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        parts.push({ geo: g, mat: matKey || o.material, keepUV: true, vcolor: vc || null });
      });
    }
    return { parts, colliders: collider ? [collider] : [] };
  };
}

// ------------------------------------------------------------------------------------------ GLB environment kits
const _id4 = new THREE.Matrix4();
/** Footprint extras (docs/ASSETS.md) → PropKit colliders in piece space. */
export function footprintColliders(fp) {
  if (!fp || fp === 'none' || typeof fp !== 'object') return [];
  if (fp.type === 'multi') return (fp.parts || []).flatMap((p) => footprintColliders(p));
  if (fp.type === 'circle') return [{ type: 'circle', x: fp.x || 0, z: fp.z || 0, r: fp.r }];
  if (fp.type === 'box') return [{ type: 'box', x: fp.x || 0, z: fp.z || 0, hw: fp.w / 2, hd: fp.d / 2, rot: fp.rot || 0 }];
  return [];
}

/**
 * Pieces of the env_<kit>.glb files (one top-level node per piece, ARCHITECTURE §12) ready for PropKit:
 * piece(id) → {id, parts: [{geo, mat, glow}] (piece space, shared with the GLB cache), colliders (from the
 * footprint extras), anchors, lights, size, tris}. Geometry/materials are never copied per placement.
 */
export class EnvLibrary {
  constructor(gltfs) {
    this.nodes = new Map();
    for (const g of gltfs) for (const c of g.scene.children) if (!this.nodes.has(c.name)) this.nodes.set(c.name, c);
    this.cache = new Map();
  }

  has(id) { return this.nodes.has(id); }

  /**
   * Darken / tint pieces (e.g. rocks that read too pale under an area's grading): their non-glow parts get
   * a clone of the material with color × factor (vertex colours are multiplied by it). Call before placing.
   */
  tint(ids, factor) {
    const clones = new Map();
    for (const id of ids) {
      const p = this.piece(id);
      if (!p) continue;
      for (const part of p.parts) {
        if (part.glow) continue;
        let m = clones.get(part.mat);
        if (!m) { m = part.mat.clone(); m.color.multiplyScalar(factor); m.name = part.mat.name + '_tint'; clones.set(part.mat, m); }
        part.mat = m;
      }
    }
  }

  /**
   * Occluders (buildings, trees, cliffs, tall walls): their parts get the see-through cutout material
   * (render/occlusion.js) so they dissolve around the hero when they block the camera. Call after tint().
   */
  cutout(ids) {
    for (const id of ids) {
      const p = this.piece(id);
      if (!p) continue;
      for (const part of p.parts) part.mat = cutoutMaterial(part.mat);
    }
  }

  piece(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const node = this.nodes.get(id);
    if (!node) return null;
    node.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    const parts = [];
    let tris = 0;
    node.traverse((o) => {
      if (!o.isMesh) return;
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      let geo = o.geometry;
      if (!m.equals(_id4)) geo = geo.clone().applyMatrix4(m); // hinged children (gate leaves, grates); disposed with the area
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        const glow = !!(mat.emissiveMap || (mat.emissive && mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0.5));
        parts.push({ geo, mat, glow });
      }
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    });
    const ex = node.userData || {};
    const p = { id, parts, tris, extras: ex, size: ex.size || [1, 1, 1], anchors: ex.anchors || {}, lights: ex.lights || [], colliders: footprintColliders(ex.footprint) };
    this.cache.set(id, p);
    return p;
  }
}

/** Load the env kit GLBs that exist (asset index) → EnvLibrary, or null when none could be loaded. */
export async function loadEnvLibrary(paths) {
  const gltfs = [];
  for (const path of paths) {
    if (!G.assets.has(path)) continue;
    try { gltfs.push(await G.assets.loadGLB(path)); } catch (e) { console.warn('[props] env kit failed, procedural fallback:', path, e); }
  }
  return gltfs.length ? new EnvLibrary(gltfs) : null;
}

// ------------------------------------------------------------------------------------------ batching kit
const CHUNK = 32;

export class PropKit {
  /** @param {THREE.Group} group @param {import('./nav.js').NavGrid} nav @param {import('../core/rng.js').Rng} rng */
  constructor(group, nav, rng) {
    this.group = group;
    this.nav = nav;
    this.rng = rng;
    this.batches = new Map(); // chunkKey|matKey -> {mat, geos: []}
    this.lights = [];         // world-space light specs
    this.flames = [];         // world-space flame specs
    this.placed = [];         // {kind, x, z, rot, tags}
    this.stats = { props: 0, tris: 0 };
    this.swaps = {};          // kind → fn(rng, x, z, opts) → record | null (GLB piece swaps; null = procedural)
    this.inst = new Map();    // chunkKey|pieceId → {piece, mats: Matrix4[]} (instanced GLB pieces)
  }

  /**
   * Place a prop. opts: {rot (yaw), scale, noCollide, ...builder opts}. Returns the placement record.
   * A registered swap (kit.swaps[kind], e.g. env-kit GLB pieces) handles the kind first; when it returns
   * null (or none is registered) the procedural builder is used.
   */
  place(kind, x, z, opts = {}) {
    const sw = this.swaps[kind];
    if (sw) {
      const l0 = this.lights.length, f0 = this.flames.length;
      const rec = sw(this.rng.fork(`${kind}@${x.toFixed(2)},${z.toFixed(2)}`), x, z, opts);
      if (rec) { this.claimLights(rec, l0, f0); return rec; }
    }
    const b = PROP_BUILDERS[kind];
    if (!b) { console.warn('[props] unknown kind', kind); return null; }
    const rng = this.rng.fork(`${kind}@${x.toFixed(2)},${z.toFixed(2)}`);
    const desc = b(rng, opts);
    const rot = opts.rot ?? 0, s = opts.scale ?? 1, y = opts.y ?? 0;
    const M = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, rot), new V3(s, s, s));
    const c = Math.cos(rot), sn = Math.sin(rot);
    const toW = (lx, lz) => ({ x: x + (lx * c + lz * sn) * s, z: z + (-lx * sn + lz * c) * s });
    for (const part of desc.parts) {
      const g = part.geo.applyMatrix4(M);
      const matKey = typeof part.mat === 'string' ? part.mat : null;
      const mat = matKey ? propMaterial(matKey) : part.mat;
      if (!part.keepUV) this._worldUV(g, matKey ? (MAT_DEFS[matKey].uv ?? 0.5) : 0.5);
      this._color(g, part.color, part.vcolor);
      // chunk by the part's own centre so huge props spread over chunks sensibly
      g.computeBoundingBox();
      const bc = g.boundingBox.getCenter(new V3());
      const key = `${Math.floor(bc.x / CHUNK)},${Math.floor(bc.z / CHUNK)}|${matKey || mat.uuid}`;
      let batch = this.batches.get(key);
      if (!batch) { batch = { mat, matKey, geos: [] }; this.batches.set(key, batch); }
      batch.geos.push(g);
      this.stats.tris += g.attributes.position.count / 3;
    }
    if (!opts.noCollide && this.nav) {
      for (const col of desc.colliders || []) {
        if (col.type === 'circle') { const p = toW(col.x, col.z); this.nav.blockCircle(p.x, p.z, col.r * s); }
        else if (col.type === 'box') { const p = toW(col.x, col.z); this.nav.blockBox(p.x, p.z, col.hw * s, col.hd * s, rot + (col.rot || 0)); }
        else if (col.type === 'seg') { const a = toW(col.x1, col.z1), bb = toW(col.x2, col.z2); this.nav.blockSegment(a.x, a.z, bb.x, bb.z, col.hw * s); }
      }
    }
    for (const L of desc.lights || []) { const p = toW(L.x, L.z); this.lights.push({ ...L, x: p.x, y: y + L.y * s, z: p.z }); }
    for (const F of desc.flames || []) { const p = toW(F.x, F.z); this.flames.push({ x: p.x, y: y + F.y * s, z: p.z, scale: F.scale * s }); }
    const rec = { kind, x, z, rot, scale: s, tags: desc.tags || null, toWorld: toW };
    this.placed.push(rec);
    this.stats.props++;
    return rec;
  }

  /**
   * Place an env-kit piece (EnvLibrary.piece) as an instance: repeated pieces share one InstancedMesh per
   * 32 m chunk (frustum-culled per chunk), single ones become a plain Mesh; geometry stays shared with the
   * GLB. Footprint colliders are rasterised into the nav grid. opts: {rot, scale, sx, sy, sz (non-uniform
   * scale), y, noCollide | collide:false, kind, tags}. Returns {kind, piece, x, z, rot, scale, tags,
   * toWorld(lx, lz), anchor(name) → {x, y, z} | null}.
   */
  placePiece(piece, x, z, opts = {}) {
    const rot = opts.rot ?? 0, s = opts.scale ?? 1, y = opts.y ?? 0;
    const sx = (opts.sx ?? 1) * s, sy = (opts.sy ?? 1) * s, sz = (opts.sz ?? 1) * s;
    const M = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, rot), new V3(sx, sy, sz));
    const ch = this.pieceChunk || CHUNK;   // pass 5: areas may use smaller instancing chunks (tighter culling, e.g. dungeons)
    const key = `${Math.floor(x / ch)},${Math.floor(z / ch)}|${piece.id}`;
    let g = this.inst.get(key);
    if (!g) { g = { piece, mats: [], recs: [], meshes: null }; this.inst.set(key, g); }
    g.mats.push(M);
    const c = Math.cos(rot), sn = Math.sin(rot);
    const toW = (lx, lz) => ({ x: x + lx * sx * c + lz * sz * sn, z: z - lx * sx * sn + lz * sz * c });
    // Sperrflächen für einen beliebigen Platz (auch später, wenn das Stück versetzt wird)
    const block = (nav, px, pz, r) => {
      const cr = Math.cos(r), sr = Math.sin(r);
      for (const col of piece.colliders) {
        const wx = px + col.x * sx * cr + col.z * sz * sr, wz = pz - col.x * sx * sr + col.z * sz * cr;
        if (col.type === 'circle') nav.blockCircle(wx, wz, col.r * Math.max(sx, sz));
        else if (col.type === 'box') nav.blockBox(wx, wz, col.hw * sx, col.hd * sz, r + (col.rot || 0));
      }
    };
    const solid = !opts.noCollide && opts.collide !== false && !!this.nav;
    const anchor = (name) => { const a = piece.anchors[name]; if (!a) return null; const p = toW(a[0], a[2]); return { x: p.x, y: y + a[1] * sy, z: p.z }; };
    const rec = { kind: opts.kind || piece.id, piece: piece.id, x, z, rot, scale: s, sy, tags: opts.tags || null, toWorld: toW, anchor,
      y, dim: [sx, sy, sz], solid, block, slot: { g, i: g.mats.length - 1 } };
    g.recs.push(rec);
    if (solid) { this.nav.owner = rec; block(this.nav, x, z, rot); this.nav.owner = null; }
    this.placed.push(rec);
    this.stats.props++;
    this.stats.tris += piece.tris;
    return rec;
  }

  /** World-space light / flame specs collected with the props (the area returns them as lightSources / flames). */
  addLight(L) { this.lights.push({ ...L }); }
  addFlame(F) { this.flames.push({ ...F }); }
  /** Seit l0 / f0 angemeldete Lichter und Flammen gehören zu diesem Stück (sie wandern mit, wenn es versetzt wird). */
  claimLights(rec, l0, f0 = this.flames.length) {
    if (this.lights.length > l0) rec.lights = this.lights.slice(l0);
    if (this.flames.length > f0) rec.flames = this.flames.slice(f0);
  }

  _worldUV(g, scale) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
      else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
      else { u = p.getX(i); v = p.getY(i); }
      uv.setXY(i, u * scale, v * scale);
    }
    uv.needsUpdate = true;
  }

  _color(g, color, vcolor) {
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    if (vcolor && vcolor.count === n) { // keep GLB vertex colours (COLOR_0), any item size / normalisation
      for (let i = 0; i < n; i++) { arr[i * 3] = vcolor.getX(i); arr[i * 3 + 1] = vcolor.getY(i); arr[i * 3 + 2] = vcolor.getZ(i); }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return;
    }
    const r = color ? color.r : 1, gg = color ? color.g : 1, b = color ? color.b : 1;
    for (let i = 0; i < n; i++) { arr[i * 3] = r; arr[i * 3 + 1] = gg; arr[i * 3 + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  /** Merge all batches into static meshes (call once after placing everything). */
  build() {
    let meshes = 0;
    for (const [key, b] of this.batches) {
      const merged = mergeGeometries(b.geos, false);
      for (const g of b.geos) g.dispose();
      if (!merged) { console.warn('[props] merge failed for', key); continue; }
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, b.mat);
      mesh.castShadow = !NO_SHADOW_CAST.has(b.matKey);
      mesh.receiveShadow = !NO_SHADOW_CAST.has(b.matKey);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.name = 'props_' + key;
      this.group.add(mesh);
      meshes++;
    }
    this.batches.clear();
    // env-kit pieces: one InstancedMesh per (chunk, piece, material); a single placement → plain Mesh
    let instanced = 0;
    for (const [key, g] of this.inst) {
      const n = g.mats.length;
      g.meshes = [];
      for (const part of g.piece.parts) {
        let mesh;
        if (n === 1) {
          mesh = new THREE.Mesh(part.geo, part.mat);
          mesh.matrixAutoUpdate = false;
          mesh.matrix.copy(g.mats[0]);
          if (g.recs[0].hidden) mesh.visible = false;
        } else {
          mesh = new THREE.InstancedMesh(part.geo, part.mat, n);
          for (let i = 0; i < n; i++) mesh.setMatrixAt(i, g.mats[i]);
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
          mesh.matrixAutoUpdate = false;
          instanced += n;
        }
        mesh.matrixWorldNeedsUpdate = true;
        // kleine Teile (Beschläge, Kerzen, Kleinkram) werfen keine Schatten: in den Schatten-Durchgängen (Sonne + 6 Seiten je
        // Punktlicht) kosten sie Draw-Calls, sichtbar sind ihre Schatten aus der Spielkamera nicht
        if (!part.geo.boundingSphere) part.geo.computeBoundingSphere();
        const partR = part.geo.boundingSphere.radius * Math.max(...g.recs[0].dim);
        mesh.castShadow = !part.glow && partR >= SMALL_NO_SHADOW_R;
        if (!part.glow && partR < SMALL_NO_SHADOW_R) this.stats.smallNoShadow = (this.stats.smallNoShadow || 0) + 1;
        mesh.receiveShadow = !part.glow;
        mesh.name = 'piece_' + key;
        mesh.fieldRecs = g.recs;
        g.meshes.push(mesh);
        this.group.add(mesh);
        meshes++;
      }
    }
    this.inst.clear();
    this.stats.meshes = meshes;
    this.stats.instances = instanced;
    return this.stats;
  }
}
