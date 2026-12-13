// Dorf-Generator (Weltkonzept Ardun §5, §7.3): baut den Hauptort einer Provinz aus den Hallstein-Bauteilen
// (env_town.glb, env_fields.glb). Stufe „Dorf“: Platz mit Brunnen und Marktstand, Hauptstraße und Seitengasse,
// 6–12 Häuser mit Höfen, Gasthaus, Haus der Ältesten, ab neun Häusern eine Schmiede, Felder am Rand.
//
// Grundregel: Wege bleiben frei. Jede Straße ist ein Korridor (Mittellinie + halbe Breite); kein Gebäude, kein Hof-
// und Feldstück, keine Laterne darf ihn berühren (fits prüft den ganzen Fußabdruck mit Abstand). Häuser stehen mit der
// Vorderseite zur Straße und lassen davor einen begehbaren Streifen; zwischen Häusern bleiben Gassen. Am Ende prüft
// checkRoads (provinceZone) jede Straße im Navigationsgitter.
//
// Rahmen: u läuft entlang der Hauptstraße (u > 0 zum Heiligtum, dort ist die Einfahrt), v quer dazu.
// Kit-Konvention: Vorderseite eines Stücks ist lokal +Z (rot 0), Welt-Yaw wie three.js (dirX = sin, dirZ = cos).
import * as THREE from 'three';
import { cloneNode, PROPS_GLB, TOWN_GLB, FIELDS_GLB } from '../worldsys/common.js';

const TAU = Math.PI * 2;

/** Fußabdrücke (Breite × Tiefe in m, Versatz ox/oz) aus den Kit-Extras, für Platzprüfung und Nav-Sperre. */
const FOOT = {
  house_a: { w: 5.9, d: 4.7, kit: TOWN_GLB },
  house_b: { w: 6.5, d: 5.3, kit: TOWN_GLB },
  house_c: { w: 10.2, d: 4.9, ox: 0.9, kit: TOWN_GLB },
  forge: { w: 5.6, d: 4.4, kit: TOWN_GLB },
  healer_hut: { w: 5.0, d: 5.0, oz: 0.3, kit: TOWN_GLB },
  merchant_stall: { w: 3.7, d: 2.3, kit: TOWN_GLB },
  well: { w: 2.0, d: 2.0, kit: TOWN_GLB },
  bench: { w: 1.8, d: 0.5, kit: TOWN_GLB },
  barrels_stack: { w: 2.1, d: 1.1, kit: TOWN_GLB },
  sacks: { w: 1.5, d: 1.5, kit: TOWN_GLB },
  haycart: { w: 3.4, d: 1.9, kit: TOWN_GLB },
  woodpile: { w: 1.9, d: 1.4, oz: 0.3, kit: TOWN_GLB },
  notice_board: { w: 1.7, d: 0.4, kit: TOWN_GLB },
  lamp_post: { w: 0.6, d: 0.6, kit: TOWN_GLB },
  banner_pole: { w: 0.7, d: 0.7, kit: TOWN_GLB },
  hay_bale: { w: 1.3, d: 0.9, kit: FIELDS_GLB },
  haystack: { w: 3.4, d: 3.4, kit: FIELDS_GLB },
  scarecrow: { w: 0.6, d: 0.6, kit: FIELDS_GLB },
  crate: { w: 1.1, d: 1.1, kit: PROPS_GLB },
};

/** Abstand eines Punktes zur Strecke a–b. */
function segDist(x, z, a, b) {
  const sx = b.x - a.x, sz = b.z - a.z, l2 = sx * sx + sz * sz || 1e-6;
  const t = Math.max(0, Math.min(1, ((x - a.x) * sx + (z - a.z) * sz) / l2));
  return Math.hypot(x - (a.x + sx * t), z - (a.z + sz * t));
}

/** Abstand zum Rand des nächsten Weges (negativ = auf dem Weg). roads: [{pts, w}] */
export function roadGapIn(roads, x, z) {
  let g = Infinity;
  for (const r of roads) {
    const hw = r.w / 2;
    for (let i = 0; i < r.pts.length - 1; i++) g = Math.min(g, segDist(x, z, r.pts[i], r.pts[i + 1]) - hw);
  }
  return g;
}

/** Punkte entlang einer Linie im Abstand step (mit Richtung), für Grundstücke und Laternen. */
function walk(pts, step, from = 0, to = Infinity) {
  const out = [];
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    for (let t = 0; t < L; t += step) {
      const s = acc + t;
      if (s >= from && s <= to) out.push({ x: a.x + dx * t, z: a.z + dz * t, dx, dz, s });
    }
    acc += L;
  }
  return out;
}

/**
 * Baut ein Dorf.
 * o: { group, nav, splat, rng, center, toward, roads (gemeinsame Wegeliste, wird ergänzt), free(x, z) → bool,
 *      houses (Anzahl 6–12), lights (Liste, wird ergänzt) }
 * Rückgabe: { entry, plaza, covers(x, z, pad), spots: { inn, elder, merchant, smith, wander[] }, buildings[] }
 */
export function buildVillage(o) {
  const { group, nav, splat, rng, center: C, roads, lights } = o;
  const free = o.free || (() => true);
  const rnd = (a, b) => a + rng.next() * (b - a);
  const pick = (arr) => arr[Math.floor(rng.next() * arr.length) % arr.length];

  // Rahmen: dir zeigt zum Heiligtum (dort liegt die Einfahrt), perp quer
  let dx = o.toward.x - C.x, dz = o.toward.z - C.z;
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
  const px = -dz, pz = dx;
  const W = (u, v) => ({ x: C.x + dx * u + px * v, z: C.z + dz * u + pz * v });
  const yawOf = (fx, fz) => Math.atan2(fx, fz);

  const village = new THREE.Group();
  village.name = 'village';
  group.add(village);

  // ---------------------------------------------------------------- Straßen und Platz (je nach Siedlungsprofil)
  const prof = o.profile || {};
  const layout = prof.layout || 'crossroads';
  const side = rng.next() < 0.5 ? -1 : 1;            // Seite der Gasse
  const PLAZA_R = layout === 'ring' ? 8.8 : layout === 'fortified' ? 8.0 : 7;
  const main = [W(27, 0), W(13, rnd(-1.5, 1.5)), W(0, 0), W(-11, rnd(-1.5, 1.5)), W(-21, rnd(-2, 2))];
  let streets;
  if (layout === 'ring') {
    const ringPts = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * TAU;
      ringPts.push(W(Math.cos(a) * 14, Math.sin(a) * 14));
    }
    streets = [{ pts: main, w: 4.0 }, { pts: ringPts, w: 3.1 }];
  } else if (layout === 'twin_lane') {
    const laneA = [W(4, 0), W(2, side * 10), W(-12, side * 11)];
    const laneB = [W(-2, 0), W(-3, -side * 10), W(-14, -side * 10)];
    streets = [{ pts: main, w: 4.0 }, { pts: laneA, w: 3.1 }, { pts: laneB, w: 3.1 }];
  } else {
    const lane = [W(0, 0), W(rnd(-1, 1), side * 9), W(rnd(-2, 2), side * 19)];
    streets = [{ pts: main, w: 4.0 }, { pts: lane, w: 3.2 }];
  }
  for (const s of streets) { splat.polyline(2, s.pts, s.w, 1.0, 0.95); roads.push(s); }
  splat.circle(2, C.x, C.z, PLAZA_R + 0.5, 0.9, 0.35);
  splat.circle(1, C.x, C.z, 24, 0.55, 0.5);           // festgetretener Boden im Ort

  const rects = [];                                     // belegte Fußabdrücke {x, z, c, s, hw, hd}
  const fields = [];
  const inRect = (x, z, pad = 0) => rects.some((r) => {
    const lx = (x - r.x) * r.c - (z - r.z) * r.s, lz = (x - r.x) * r.s + (z - r.z) * r.c;
    return Math.abs(lx) <= r.hw + pad && Math.abs(lz) <= r.hd + pad;
  });
  const onPlaza = (x, z, pad = 0) => Math.hypot(x - C.x, z - C.z) < PLAZA_R + pad;

  /**
   * Passt ein Stück an (x, z, rot)? Der ganze Fußabdruck (plus pad) muss neben allen Wegen liegen (gap), frei von
   * anderen Stücken und erlaubt (free). plaza: darf auf den Platz (Brunnen, Stand), sonst nicht.
   */
  const fits = (id, x, z, rot, { pad = 0.6, gap = 0.6, plaza = false } = {}) => {
    const f = FOOT[id];
    const c = Math.cos(rot), s = Math.sin(rot);
    const hw = f.w / 2 + pad, hd = f.d / 2 + pad, ox = f.ox || 0, oz = f.oz || 0;
    for (let a = -hw; a <= hw + 1e-6; a += Math.min(0.5, hw)) {
      for (let b = -hd; b <= hd + 1e-6; b += Math.min(0.5, hd)) {
        const lx = a + ox, lz = b + oz;
        const wx = x + lx * c + lz * s, wz = z - lx * s + lz * c;
        if (roadGapIn(roads, wx, wz) < gap) return false;
        if (!plaza && onPlaza(wx, wz, 0.5)) return false;
        if (inRect(wx, wz)) return false;
        if (!free(wx, wz)) return false;
      }
    }
    return true;
  };

  const tintColor = prof.palette?.tint ? new THREE.Color(prof.palette.tint) : null;
  const matCache = new Map();
  const getTintedMat = (mt) => {
    if (!mt || !tintColor) return mt;
    let cached = matCache.get(mt);
    if (!cached) {
      cached = mt.clone();
      cached.color?.multiply?.(tintColor);
      matCache.set(mt, cached);
    }
    return cached;
  };
  const lanternHex = prof.lanternColor || 0xffb764;
  /** Stück setzen (prüft nicht), Nav sperren, Fußabdruck merken. */
  const place = (id, x, z, rot, { scale = 1, block = true } = {}) => {
    const f = FOOT[id];
    const n = cloneNode(id, f.kit);
    if (!n) return null;
    n.position.set(x, 0, z);
    n.rotation.y = rot;
    n.scale.setScalar(scale);
    n.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      if (tintColor && m.material && f.kit === TOWN_GLB && (id.startsWith('house_') || id === 'forge' || id === 'healer_hut')) {
        m.material = Array.isArray(m.material) ? m.material.map(getTintedMat) : getTintedMat(m.material);
      }
    });
    village.add(n);
    const c = Math.cos(rot), s = Math.sin(rot), ox = f.ox || 0, oz = f.oz || 0;
    const cx = x + ox * c + oz * s, cz = z - ox * s + oz * c;
    if (block) nav.blockBox(cx, cz, f.w / 2 * scale, f.d / 2 * scale, rot);
    rects.push({ x: cx, z: cz, c, s, hw: f.w / 2 * scale, hd: f.d / 2 * scale });
    return n;
  };
  const tryPlace = (id, x, z, rot, opts) => (fits(id, x, z, rot, opts) ? place(id, x, z, rot, opts) : null);

  // ---------------------------------------------------------------- Platz: Brunnen, Marktstand, Banner
  const spots = { wander: [] };
  const well = W(-4.3, -side * 4.3);
  place('well', well.x, well.z, rng.next() * TAU);
  const stall = W(4.4, -side * 4.6);
  place('merchant_stall', stall.x, stall.z, yawOf(C.x - stall.x, C.z - stall.z));
  // die Händlerin steht hinter dem Stand (vom Platz aus gesehen); der Platz dort bleibt frei (reserviert, ohne Sperre)
  {
    const ox = stall.x - C.x, oz = stall.z - C.z, ol = Math.hypot(ox, oz) || 1;
    const m = { x: stall.x + (ox / ol) * 2.0, z: stall.z + (oz / ol) * 2.0 };
    spots.merchant = { ...m, face: { x: C.x, z: C.z } };
    rects.push({ x: m.x, z: m.z, c: 1, s: 0, hw: 0.8, hd: 0.8 });
  }
  const bannerSpots = [[-5.6, side * 5.2], [5.8, side * 5.0], [-6.2, -side * 5.4], [6.2, -side * 5.2]].slice(0, prof.bannerCount || 2);
  for (const [u, v] of bannerSpots) {
    const b = W(u, v);
    if (fits('banner_pole', b.x, b.z, 0, { pad: 0.2, gap: 0.8, plaza: true })) place('banner_pole', b.x, b.z, yawOf(C.x - b.x, C.z - b.z));
  }
  for (let k = 0; k < 3; k++) {
    const n = cloneNode('ground_cobble_patch', TOWN_GLB);
    if (!n) break;
    n.scale.set(1.7, 1, 1.7); n.rotation.y = k * 1.1; n.position.set(C.x, 0.02 + k * 0.005, C.z);
    village.add(n);
  }
  lights.push({ x: C.x, y: 3.2, z: C.z, color: lanternHex, intensity: 12, dist: 16 });

  // ---------------------------------------------------------------- Häuser entlang der Straßen
  const want = Math.max(6, Math.min(13, prof.houses | 0 || o.houses | 0 || 8));
  const special = ['house_c', 'house_b'];               // Gasthaus, Haus der Ältesten (nahe am Platz)
  if (want >= 9 || layout === 'fortified') special.push('forge');
  const pool = ['house_a', 'house_a', 'house_b', 'house_a', 'house_b', 'healer_hut'];
  const buildings = [];

  /** Grundstücke an einer Straße: Mittelpunkt hinter dem Vorgarten, Front zur Straße. */
  const lots = (st, fromS) => {
    const out = [];
    for (const sd of [-1, 1]) {
      for (const p of walk(st.pts, 1.0, fromS)) out.push({ p, sd });
    }
    return out;
  };
  const tryLot = (id, p, sd, w) => {
    const f = FOOT[id];
    const nx = -p.dz * sd, nz = p.dx * sd;               // Normale zur Grundstücksseite
    const set = w / 2 + rnd(1.4, 2.4) + f.d / 2;        // Vorgarten 1,4–2,4 m
    const x = p.x + nx * set, z = p.z + nz * set;
    const rot = yawOf(-nx, -nz);                          // Front (+Z) zur Straße
    if (!fits(id, x, z, rot, { pad: 0.9, gap: 0.8 })) return null;
    const n = place(id, x, z, rot);
    if (!n) return null;
    const door = { x: x - nx * (f.d / 2 + 1.0), z: z - nz * (f.d / 2 + 1.0) };
    const b = { id, x, z, rot, nx, nz, door, w: f.w, d: f.d };
    buildings.push(b);
    return b;
  };

  // Sonderbauten zuerst, so nah am Platz wie möglich
  const allLots = [...lots(streets[0], 0), ...lots(streets[1], 0)]
    .filter((l) => Math.hypot(l.p.x - C.x, l.p.z - C.z) > PLAZA_R + 1)
    .sort((a, b) => Math.hypot(a.p.x - C.x, a.p.z - C.z) - Math.hypot(b.p.x - C.x, b.p.z - C.z));
  const roles = {};
  for (const [i, id] of special.entries()) {
    for (const l of allLots) {
      const b = tryLot(id, l.p, l.sd, streetWidthAt(l.p));
      if (b) { roles[['inn', 'elderHouse', 'smithy'][i]] = b; break; }
    }
  }
  function streetWidthAt(p) {
    let best = 4, d = Infinity;
    for (const s of streets) for (let i = 0; i < s.pts.length - 1; i++) {
      const dd = segDist(p.x, p.z, s.pts[i], s.pts[i + 1]);
      if (dd < d) { d = dd; best = s.w; }
    }
    return best;
  }
  // übrige Häuser: der Reihe nach entlang beider Straßen, abwechselnd die Seiten
  for (const l of allLots) {
    if (buildings.length >= want) break;
    if (rng.next() < 0.35) continue;                     // Lücken, damit es nicht wie eine Reihenhauszeile wirkt
    tryLot(pick(pool), l.p, l.sd, streetWidthAt(l.p));
  }

  // ---------------------------------------------------------------- Höfe: Holz, Fässer, Säcke, Karren, Bank
  for (const b of buildings) {
    if (b === roles.inn || b === roles.smithy) continue;
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    const L = (lx, lz) => ({ x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c });
    // hinter dem Haus (lokal −Z) oder seitlich
    const yard = [[0, -(b.d / 2 + 1.6)], [b.w / 2 + 1.5, -0.5], [-(b.w / 2 + 1.5), -0.5]];
    let n = 0;
    for (const [lx, lz] of yard) {
      if (n >= 2) break;
      const id = pick(['woodpile', 'barrels_stack', 'sacks', 'haycart', 'crate']);
      const p = L(lx, lz);
      if (tryPlace(id, p.x, p.z, b.rot + (lx ? Math.PI / 2 : 0), { pad: 0.5, gap: 0.8 })) n++;
    }
    // Bank neben der Tür (vor der Hauswand, aber außerhalb des Weges)
    if (rng.next() < 0.5) {
      const p = L(b.w / 2 - 1.2, b.d / 2 + 0.5);
      tryPlace('bench', p.x, p.z, b.rot, { pad: 0.15, gap: 0.6 });
    }
  }
  // Gasthaus: Fässer an der Seite, Licht über der Tür
  if (roles.inn) {
    const b = roles.inn, c = Math.cos(b.rot), s = Math.sin(b.rot);
    const p = { x: b.x + (b.w / 2 + 1.4) * c, z: b.z - (b.w / 2 + 1.4) * s };
    tryPlace('barrels_stack', p.x, p.z, b.rot + Math.PI / 2, { pad: 0.3, gap: 0.8 });
    lights.push({ x: b.door.x, y: 2.6, z: b.door.z, color: lanternHex, intensity: 14, dist: 12 });
    spots.inn = { x: b.door.x, z: b.door.z, face: { x: b.door.x - b.nx, z: b.door.z - b.nz } };
  }
  if (roles.smithy) {
    const b = roles.smithy;
    lights.push({ x: b.x, y: 1.4, z: b.z, color: 0xff7a2a, intensity: 16, dist: 10 });
    spots.smith = { x: b.door.x, z: b.door.z, face: { x: b.x, z: b.z } };
  }
  if (roles.elderHouse) {
    const b = roles.elderHouse;
    spots.elder = { x: b.door.x, z: b.door.z, face: { x: b.door.x - b.nx, z: b.door.z - b.nz } };
  }

  // ---------------------------------------------------------------- Laternen am Straßenrand, Anschlagbrett
  for (const st of streets) {
    let k = 0;
    for (const p of walk(st.pts, 11, 6)) {
      const sd = k++ % 2 ? 1 : -1;
      const off = st.w / 2 + 0.9;
      const x = p.x - p.dz * sd * off, z = p.z + p.dx * sd * off;
      if (tryPlace('lamp_post', x, z, yawOf(p.dz * sd, -p.dx * sd), { pad: 0.1, gap: 0.5 })) {
        lights.push({ x, y: 3.0, z, color: 0xffb764, intensity: 10, dist: 11 });
      }
    }
  }
  // Anschlagbrett an der Einfahrt, Schrift zur Straße
  for (const sd of [1, -1]) {
    const q = W(23, sd * 4.2);
    if (tryPlace('notice_board', q.x, q.z, yawOf(-px * sd, -pz * sd), { pad: 0.2, gap: 0.6 })) { spots.board = q; break; }
  }

  // ---------------------------------------------------------------- Felder am Ortsrand (eingezäunt, Tor zum Ort)
  const fieldCands = [[-24, 0], [-14, side * -15], [-4, side * -17], [12, side * -16], [-14, side * 16], [10, side * 15]];
  for (const [u, v] of fieldCands) {
    if (fields.length >= 3) break;
    const fc = W(u + rnd(-1.5, 1.5), v + rnd(-1.5, 1.5));
    const rot = yawOf(dx, dz) + (rng.next() < 0.5 ? 0 : Math.PI / 2);
    const fw = rnd(9, 12), fd = rnd(6.5, 8);
    FOOT._field = { w: fw, d: fd, kit: FIELDS_GLB };
    if (!fits('_field', fc.x, fc.z, rot, { pad: 1.2, gap: 1.0 })) continue;
    const c = Math.cos(rot), s = Math.sin(rot);
    const L = (lx, lz) => ({ x: fc.x + lx * c + lz * s, z: fc.z - lx * s + lz * c });
    rects.push({ x: fc.x, z: fc.z, c, s, hw: fw / 2, hd: fd / 2 });
    fields.push({ x: fc.x, z: fc.z, hw: fw / 2, hd: fd / 2, c, s });
    // Furchen
    for (let lz = -fd / 2 + 0.6; lz < fd / 2 - 0.4; lz += 1.1) splat.polyline(1, [L(-fw / 2 + 0.4, lz), L(fw / 2 - 0.4, lz)], 0.55, 0.3, 0.9);
    // Zaun: vier Seiten aus 4-m-Stücken; auf der Seite zum Ort bleibt ein Tor offen
    const toC = { x: C.x - fc.x, z: C.z - fc.z };
    const sides = [
      { a: L(-fw / 2, fd / 2), b: L(fw / 2, fd / 2), n: { x: s, z: c } },
      { a: L(fw / 2, -fd / 2), b: L(-fw / 2, -fd / 2), n: { x: -s, z: -c } },
      { a: L(fw / 2, fd / 2), b: L(fw / 2, -fd / 2), n: { x: c, z: -s } },
      { a: L(-fw / 2, -fd / 2), b: L(-fw / 2, fd / 2), n: { x: -c, z: s } },
    ];
    const gateSide = sides.reduce((best, sd) => ((sd.n.x * toC.x + sd.n.z * toC.z) > (best.n.x * toC.x + best.n.z * toC.z) ? sd : best), sides[0]);
    for (const sd of sides) {
      const len = Math.hypot(sd.b.x - sd.a.x, sd.b.z - sd.a.z), nseg = Math.max(1, Math.round(len / 4));
      const yaw = Math.atan2(sd.n.x, sd.n.z);
      for (let i = 0; i < nseg; i++) {
        if (sd === gateSide && i === Math.floor(nseg / 2)) continue;   // Tor
        const t = (i + 0.5) / nseg;
        const x = sd.a.x + (sd.b.x - sd.a.x) * t, z = sd.a.z + (sd.b.z - sd.a.z) * t;
        const n = cloneNode('fence_town', TOWN_GLB);
        if (!n) continue;
        n.position.set(x, 0, z); n.rotation.y = yaw; n.scale.set(len / nseg / 4, 1, 1);
        village.add(n);
        nav.blockBox(x, z, len / nseg / 2, 0.2, yaw);
      }
    }
    const sc = L(rnd(-1, 1), rnd(-1, 1));
    const sco = cloneNode('scarecrow', FIELDS_GLB);
    if (sco) { sco.position.set(sc.x, 0, sc.z); sco.rotation.y = rng.next() * TAU; village.add(sco); nav.blockCircle(sc.x, sc.z, 0.35); }
    for (let i = 0; i < 2; i++) {
      const hb = L(rnd(-fw / 2 + 1.5, fw / 2 - 1.5), rnd(-fd / 2 + 1.2, fd / 2 - 1.2));
      if (Math.hypot(hb.x - sc.x, hb.z - sc.z) < 2) continue;
      const n = cloneNode('hay_bale', FIELDS_GLB);
      if (n) { n.position.set(hb.x, 0, hb.z); n.rotation.y = rng.next() * TAU; village.add(n); nav.blockBox(hb.x, hb.z, 0.65, 0.45, n.rotation.y); }
    }
  }
  delete FOOT._field;

  // ---------------------------------------------------------------- Wege der Bewohner (auf den Straßen)
  spots.wander = [W(18, 0), W(8, 0), W(-8, 0), W(-16, 0), ...streets[1].pts.slice(1, 3)].map((p) => [p.x, p.z]);

  const covers = (x, z, pad = 0) => onPlaza(x, z, pad) || inRect(x, z, pad)
    || roadGapIn(streets, x, z) < pad;
  return { group: village, entry: main[0], plaza: { x: C.x, z: C.z, r: PLAZA_R }, streets, covers, spots, buildings, roles, fields };
}
