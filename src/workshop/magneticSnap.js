// Einrasten in der Gebäude-Werkstatt.
// Jede Bauteilart kennt ihre eigenen Anschlüsse: Wände schließen mit den Enden aneinander, Böden füllen Felder,
// Dächer setzen sich mittig auf die Mauern, Türen und Fenster suchen ihre Wand, Laternen deren Fläche.
import { PART_REGISTRY } from '../worldsys/buildingBlueprints.js';

const parts = new Map();
function partOf(id) {
  if (!parts.size) for (const p of PART_REGISTRY) parts.set(p.id, p);
  return parts.get(id);
}

const HALF = 1;            // Wand- und Zaunstücke sind zwei Meter breit
const FACE_OUT = 0.1;      // Außenfläche der Wand, in ihrem eigenen Maß
const FACE_IN = -0.32;
const WALL_H = 3.0;

const isWall = (p) => p?.category === 'wall';
const isCorner = (p) => /^corner/.test(p?.family || '');
const isRun = (p) => isWall(p) && !isCorner(p);
const isFloor = (p) => p?.category === 'foundation' && /floor/.test(p.id);
const isFence = (p) => !!p && /fence/.test(p.id);
const isGable = (p) => /^roof_(front|support_front)/.test(p?.family || '');
const isWindow = (p) => !!p && p.category === 'decor' && /_(win_(thin|wide)|window_|shutters_)/.test(p.id);
const isDoorLeaf = (p) => !!p && p.category === 'structure' && /door/.test(p.id) && !/frame/.test(p.id);
const isDoorFrame = (p) => !!p && p.category === 'structure' && /doorframe/.test(p.id);
/** Was an der Wand hängt: Höhe über dem Wandfuß und ob das Stück seitlich auskragt. */
const HANGING = [
  [/wall_lantern/, 1.45], [/torch_wall/, 1.75], [/banner/, 2.35, true], [/shield/, 1.9], [/peg_rack/, 1.7],
  [/shelf_simple/, 1.6], [/shelf_bottles/, 1.35], [/nightstand/, 0.9], [/vine/, 2.3],
];
const hangingOf = (p) => (p ? HANGING.find(([re]) => re.test(p.id)) : null);

const cos = (c) => Math.cos(c.rotation?.y || 0);
const sin = (c) => Math.sin(c.rotation?.y || 0);
const toWorld = (c, x, z) => ({ x: c.position.x + x * cos(c) + z * sin(c), z: c.position.z - x * sin(c) + z * cos(c) });
const toLocal = (c, p) => {
  const dx = p.x - c.position.x, dz = p.z - c.position.z;
  return { x: dx * cos(c) - dz * sin(c), z: dx * sin(c) + dz * cos(c) };
};
const ends = (c) => { const h = (c.wallTemplate ? (c.wallTemplate.wallWidth || 4) / 2 : HALF) * (c.scale?.x || 1); return [toWorld(c, -h, 0), toWorld(c, h, 0)]; };
const topOf = (c) => c.position.y + (c.wallTemplate ? c.wallTemplate.layers.reduce((h, l) => h + (Number(l.height) || 0.8), 0) : WALL_H) * (c.scale?.y || 1);

/** Maße eines Dachs aus seiner Familie: Breite quer, Länge entlang des Firsts. */
function roofSize(p) {
  const m = /(\d+)x(\d+)/.exec(p?.family || '');
  return m ? { w: +m[1], l: +m[2] } : null;
}

/** Zusammenhängende Mauern, deren Oberkante auf `y` liegt und die das Grundstück um `p` umschließen. */
function wallRing(p, y, walls) {
  const list = walls.filter((w) => Math.abs(topOf(w) - y) < 0.2);
  const seed = list.reduce((a, w) => { const d = Math.hypot(w.position.x - p.x, w.position.z - p.z); return !a || d < a.d ? { w, d } : a; }, null);
  if (!seed || seed.d > 6) return null;
  const seen = new Set([seed.w]), queue = [seed.w];
  while (queue.length) {
    const e = ends(queue.pop());
    for (const w of list) {
      if (seen.has(w)) continue;
      if (ends(w).some((a) => e.some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.45))) { seen.add(w); queue.push(w); }
    }
  }
  const pts = [...seen].flatMap(ends);
  const xs = pts.map((a) => a.x), zs = pts.map((a) => a.z);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), walls: [...seen] };
}

/** Passende Wandöffnung in der Bauart der getroffenen Wand. */
function openingFor(moving, wallPart) {
  const round = /round/.test(moving.id), wide = /wide|window_/.test(moving.id);
  const family = isWindow(moving) ? (wide ? (round ? 'wall_win_wide_round' : 'wall_win_wide') : 'wall_win_round') : round ? 'wall_door_round' : 'wall_door_flat';
  return PART_REGISTRY.find((p) => p.family === family && p.style === wallPart.style)?.id || null;
}

/**
 * Nächster sinnvoller Platz für ein bewegtes Bauteil.
 * Liefert { x, y, z, snapped, snapTargetId, snapType, suggestedRotationY, autoMorph, scaleY }.
 */
export function calculateMagneticSnap({
  movingComp,
  targetPos,
  allComponents = [],
  snapThreshold = 0.55,
  enableMagnetic = true,
  activeFloorElevation = 0,
  activeFloorHeight = 3.0,
}) {
  const out = {
    x: targetPos.x, y: Math.max(0, targetPos.y), z: targetPos.z,
    snapped: false, snapTargetId: null, snapType: null, suggestedRotationY: null, autoMorph: null, scaleY: null,
  };
  const done = () => { for (const k of ['x', 'y', 'z']) out[k] = Number(out[k].toFixed(2)); return out; };
  const to = (x, y, z, type, id = null, rot = null) => {
    Object.assign(out, { x, y: Math.max(0, y), z, snapped: true, snapType: type, snapTargetId: id, suggestedRotationY: rot });
    return done();
  };
  if (!enableMagnetic) return done();

  const part = partOf(movingComp.assetId);
  const me = { ...movingComp, position: { x: targetPos.x, y: targetPos.y, z: targetPos.z } };
  const others = allComponents.filter((c) => c.id !== movingComp.id);
  const level = (c) => Math.abs((c.position?.y || 0) - activeFloorElevation) < 0.6;
  const dist = (p) => Math.hypot(p.x - targetPos.x, p.z - targetPos.z);
  const walls = others.filter((c) => c.wallTemplate || isRun(partOf(c.assetId)));
  const reach = snapThreshold * 1.6;

  // Türen und Fenster: in die nächste Wand, samt passender Öffnung
  if (isWindow(part) || isDoorLeaf(part) || isDoorFrame(part)) {
    let best = null;
    for (const w of walls) {
      if (w.wallTemplate || targetPos.y < w.position.y - 0.6 || targetPos.y > topOf(w) + 0.2) continue;
      const l = toLocal(w, targetPos);
      const d = Math.abs(l.x) + Math.abs(l.z);
      if (Math.abs(l.x) <= 1.05 && Math.abs(l.z) < 0.9 && (!best || d < best.d)) best = { w, d };
    }
    if (!best) return done();
    const wp = partOf(best.w.assetId), fits = isWindow(part) ? /^wall_win/ : /^wall_(door|arch)/;
    // Das Türblatt dreht sich um seine Angel am linken Rand der Öffnung.
    const at = toWorld(best.w, isDoorLeaf(part) ? -0.5 : 0, 0);
    if (!fits.test(wp.family || '') && /^wall_straight/.test(wp.family || '')) {
      const id = openingFor(part, wp);
      if (id) out.autoMorph = { targetWallId: best.w.id, newAssetId: id };
    }
    out.scaleY = best.w.scale?.y || 1;
    return to(at.x, best.w.position.y, at.z, 'wall_opening', best.w.id, best.w.rotation?.y || 0);
  }

  // Wandschmuck: bündig auf die Seite der Wand, auf die der Zeiger zeigt
  const hang = hangingOf(part);
  if (hang) {
    let best = null;
    for (const w of walls) {
      if (targetPos.y < w.position.y - 0.5 || targetPos.y > topOf(w) + 0.3) continue;
      const l = toLocal(w, targetPos);
      if (Math.abs(l.x) <= 1.1 && Math.abs(l.z) < 1 && (!best || Math.abs(l.z) < best.d)) best = { w, l, d: Math.abs(l.z) };
    }
    if (!best) return done();
    const outside = best.l.z > (FACE_OUT + FACE_IN) / 2;
    const at = toWorld(best.w, Math.max(-0.95, Math.min(0.95, Math.round(best.l.x * 4) / 4)), outside ? FACE_OUT : FACE_IN);
    const wish = best.w.position.y + hang[1];
    const y = Math.abs(targetPos.y - wish) < 0.7 || targetPos.y - best.w.position.y < 0.3 ? wish : targetPos.y;
    // Banner kragen aus: ihre Stange steht senkrecht zur Wand.
    const rot = (best.w.rotation?.y || 0) + (outside ? 0 : Math.PI) - (hang[2] ? Math.PI / 2 : 0);
    return to(at.x, y, at.z, 'wall_face', best.w.id, rot);
  }

  // Dächer und Giebel: auf die Mauerkrone
  if (part?.category === 'roof') {
    const tops = [...new Set(walls.map((w) => Number(topOf(w).toFixed(2))))];
    let best = null;
    for (const y of tops) {
      const ring = wallRing(targetPos, y, walls);
      if (!ring) continue;
      const inside = targetPos.x > ring.x0 - 1.4 && targetPos.x < ring.x1 + 1.4 && targetPos.z > ring.z0 - 1.4 && targetPos.z < ring.z1 + 1.4;
      const want = Math.min(Math.abs(y - targetPos.y), Math.abs(y - activeFloorElevation - activeFloorHeight));
      if (inside && (!best || want < best.want)) best = { y, ring, want };
    }
    const size = roofSize(part), turned = Math.abs(sin(me)) > 0.7;
    if (isGable(part) && best) {
      // an die nächste Wandflucht, mittig über ihr
      const w = best.ring.walls.reduce((a, c) => { const d = dist(c.position); return !a || d < a.d ? { c, d } : a; }, null)?.c;
      if (w) {
        const line = best.ring.walls.filter((c) => Math.abs(toLocal(w, c.position).z) < 0.2 && Math.abs(Math.cos((c.rotation?.y || 0) - (w.rotation?.y || 0))) > 0.95);
        const xs = line.flatMap(ends).map((p) => toLocal(w, p).x);
        const mid = toWorld(w, (Math.min(...xs) + Math.max(...xs)) / 2, 0);
        return to(mid.x, best.y, mid.z, 'gable', w.id, w.rotation?.y || 0);
      }
    }
    // zweites Dach in Verlängerung des ersten
    if (size) {
      for (const r of others) {
        const rs = roofSize(partOf(r.assetId));
        if (!rs || Math.abs(Math.cos((r.rotation?.y || 0) - (me.rotation?.y || 0))) < 0.95) continue;
        const l = toLocal(r, targetPos), step = (rs.l + size.l) / 2;
        if (Math.abs(l.x) < 0.9 && Math.abs(Math.abs(l.z) - step) < 1 && Math.abs(targetPos.y - r.position.y) < 4) {
          const at = toWorld(r, 0, Math.sign(l.z) * step);
          return to(at.x, r.position.y, at.z, 'roof_line', r.id);
        }
      }
    }
    if (!best) return done();
    const { ring, y } = best;
    const mx = (ring.x0 + ring.x1) / 2, mz = (ring.z0 + ring.z1) / 2;
    const free = (v, lo, hi, half) => {
      // entlang des Firsts: mittig oder bündig mit einem Hausende
      for (const c of [(lo + hi) / 2, lo + half, hi - half]) if (Math.abs(v - c) < 0.9) return c;
      return v;
    };
    if (!size) return to(Math.abs(targetPos.x - mx) < 0.9 ? mx : targetPos.x, y, Math.abs(targetPos.z - mz) < 0.9 ? mz : targetPos.z, 'wall_top');
    const hx = (turned ? size.l : size.w) / 2, hz = (turned ? size.w : size.l) / 2;
    return to(free(targetPos.x, ring.x0, ring.x1, hx), y, free(targetPos.z, ring.z0, ring.z1, hz), 'wall_top');
  }

  // Wände, Ecken und Zäune: Ende an Ende
  if (isWall(part) || isFence(part)) {
    const mates = others.filter((c) => (isFence(part) ? isFence(partOf(c.assetId)) : walls.includes(c)) && Math.abs((c.position?.y || 0) - targetPos.y) < 0.9);
    const own = isCorner(part) ? [{ x: targetPos.x, z: targetPos.z }] : ends(me);
    let best = null;
    for (const c of mates) {
      for (const e of ends(c)) {
        for (const o of own) {
          const x = targetPos.x + e.x - o.x, z = targetPos.z + e.z - o.z, d = Math.hypot(x - targetPos.x, z - targetPos.z);
          // nicht auf eine Wand, die schon genau dort steht
          if (d < reach && (!best || d < best.d) && !mates.some((m) => !isCorner(part) && Math.hypot(m.position.x - x, m.position.z - z) < 0.1)) best = { x, z, d, c };
        }
      }
    }
    if (best) return to(best.x, best.c.position.y, best.z, 'wall_end', best.c.id);
    // auf die Wand der Etage darunter
    for (const w of walls) if (Math.abs(topOf(w) - activeFloorElevation) < 0.35 && dist(w.position) < reach) return to(w.position.x, activeFloorElevation, w.position.z, 'wall_above', w.id, isCorner(part) ? null : w.rotation?.y || 0);
    return done();
  }

  // Böden: Feld an Feld, oder von einer Wand nach innen
  if (isFloor(part)) {
    let best = null;
    const offer = (x, z, c) => { const d = dist({ x, z }); if (d < 1.05 && (!best || d < best.d)) best = { x, z, d, c }; };
    for (const c of others) {
      if (!level(c)) continue;
      if (isFloor(partOf(c.assetId))) {
        const l = toLocal(c, targetPos), gx = Math.round(l.x / 2) * 2, gz = Math.round(l.z / 2) * 2;
        if ((gx || gz) && Math.abs(gx) <= 2 && Math.abs(gz) <= 2) { const p = toWorld(c, gx, gz); offer(p.x, p.z, c); }
      } else if (walls.includes(c)) for (const s of [-1, 1]) { const p = toWorld(c, 0, s); offer(p.x, p.z, c); }
    }
    if (best) return to(best.x, activeFloorElevation + 0.01, best.z, 'floor_tile', best.c.id);
    return done();
  }

  // Alles andere steht frei; knapp über dem Boden heißt auf dem Boden.
  if (Math.abs(targetPos.y - activeFloorElevation) < 0.15) out.y = activeFloorElevation;
  return done();
}
