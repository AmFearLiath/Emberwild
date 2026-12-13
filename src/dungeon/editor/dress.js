// „Raum ausstatten“: stellt passend zum Setting Dekoration und Lichter in einen Raum, ohne Türen und Wege zuzustellen.
import { CELL, DIR, EDGES, key, cellAt, mid, edgeKey, edgeOf, roomOf, newId } from '../doc.js';
import { THINGS, slim } from '../things.js';
import { getPiece, needPieces, LAMPS } from '../pieces.js';

const pick = (L) => L[Math.floor(Math.random() * L.length)], rnd = (a, b) => a + Math.random() * (b - a);
const isWall = (e) => e && ['wall', 'secret', 'cracked', 'illusion'].includes(e.k), isWay = (e) => e && (EDGES[e.k].pass || EDGES[e.k].leaf);

export async function dress(ed, i0, j0, o = {}) {
  const f = ed.floor, T = ed.stage.t, F = T.fill || {}, all = [...new Set(Object.values(F).flat())]; await needPieces(all);
  const R = roomOf(f, i0, j0), dens = o.dens ?? 0.5, has = (id) => id && getPiece(id), put = [], room = [...R.values()].filter((c) => !c.l || c.l === 'wasser');
  const old = f.things.filter((t) => R.has(key(cellAt(t.x), cellAt(t.z)))), keep = o.clear ? old.filter((t) => t.t !== 'deco' && t.t !== 'light') : old, taken = keep.map((t) => [t.x, t.z, t.t === 'deco' || t.t === 'light' ? 0.8 : Math.max(1.4, THINGS[t.t].r + 0.8)]);
  const free = (x, z, r) => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > r + q), add = (t, r) => { put.push(t); taken.push([t.x, t.z, r]); };
  const size = (id) => { const s = getPiece(id).size; return [s[0], s[2]]; }, doors = [];
  for (const c of R.values()) for (let d = 0; d < 4; d++) if (isWay(edgeOf(f, edgeKey(c.i, c.j, d)))) doors.push([mid(c.i) + DIR[d][0], mid(c.j) + DIR[d][1]]); const clear = (x, z, r) => doors.every(([a, b]) => Math.hypot(a - x, b - z) > r);
  const walls = room.map((c) => ({ c, w: [0, 1, 2, 3].filter((d) => isWall(edgeOf(f, edgeKey(c.i, c.j, d)))) })), L = T.light.look, lamp = LAMPS[L];
  if (o.light !== false) {                                                            // Licht zuerst, gleichmäßig verteilt
    const spots = walls.filter((q) => (lamp?.wall ? q.w.length : true) && q.c.r < 0).sort(() => Math.random() - 0.5), lights = keep.filter((t) => t.t === 'light').map((t) => [t.x, t.z]);
    for (const q of spots) { const d = q.w.length ? pick(q.w) : -1, off = lamp?.wall ? CELL / 2 - 0.32 : d < 0 ? 0 : 0.42, x = mid(q.c.i) + (d < 0 ? 0 : DIR[d][0] * off), z = mid(q.c.j) + (d < 0 ? 0 : DIR[d][1] * off); if (d < 0 && (room.length < 50 || !q.c.i % 4)) continue; if (lights.some(([a, b]) => Math.hypot(a - x, b - z) < (o.gap || 8.5)) || !clear(x, z, 1.1) || !free(x, z, 0.1)) continue; lights.push([x, z]); add({ t: 'light', x, z, y: 0, rot: d < 0 ? 0 : Math.atan2(-DIR[d][0], -DIR[d][1]) }, 0.5); }
  }
  const deco = (id, x, z, rot, r, s = 1) => { if (!has(id) || !free(x, z, r * 0.8) || !clear(x, z, r + 0.9)) return false; add({ t: 'deco', piece: id, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, y: 0, rot, s: Math.round(s * 20) / 20 }, r); return true; };
  for (const q of walls.sort(() => Math.random() - 0.5)) {
    const { c, w } = q, x = mid(c.i), z = mid(c.j); if (c.r >= 0) continue; const corner = w.length >= 2 && w.some((d) => w.includes((d + 1) % 4));
    if (corner && F.corner?.length && Math.random() < dens * 1.3) { const d = w.find((e) => w.includes((e + 1) % 4)), A = DIR[d], B = DIR[(d + 1) % 4], id = pick(F.corner); deco(id, x + (A[0] + B[0]) * 0.45, z + (A[1] + B[1]) * 0.45, Math.atan2(-(A[0] + B[0]), -(A[1] + B[1])), 0.4); }
    else if (w.length && F.wall?.length && Math.random() < dens * 0.45) { const d = pick(w), id = pick(F.wall); if (!has(id)) continue; const [sx, sz] = size(id), flat = Math.min(sx, sz) / 2, k = Math.max(0, 1 - flat - 0.3); deco(id, x + DIR[d][0] * k, z + DIR[d][1] * k, Math.atan2(-DIR[d][0], -DIR[d][1]) + (sz > sx * 1.2 ? Math.PI / 2 : 0) + rnd(-0.06, 0.06), Math.min(1.3, Math.max(sx, sz) / 2), rnd(0.9, 1.08)); }
    else if (!w.length && F.free?.length && Math.random() < dens * 0.16) { const id = pick(F.free); if (has(id)) deco(id, x + rnd(-0.5, 0.5), z + rnd(-0.5, 0.5), rnd(0, 6.28), Math.min(1.2, Math.max(...size(id)) / 2), rnd(0.85, 1.15)); }
    if (ed.stage.sealed && F.top?.length && Math.random() < dens * 0.1) { const id = pick(F.top); if (has(id)) put.push({ t: 'deco', piece: id, x: x + rnd(-0.4, 0.4), z: z + rnd(-0.4, 0.4), y: 0, rot: rnd(0, 6.28), s: 1 }); }
  }
  ed.run('Raum ausstatten', () => { if (o.clear) for (const t of old) if (!keep.includes(t)) ed.thing(t.id, null); for (const t of put) { const id = newId(); ed.thing(id, slim(THINGS[t.t].fields, { id, ...t })); } });
  return put.length;
}
