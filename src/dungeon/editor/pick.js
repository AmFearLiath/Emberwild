// Was liegt unter dem Fadenkreuz? Geht den Blickstrahl Feld für Feld durch das Raster (kein Raycast auf Netze) und findet
// Boden, Wandfläche, Stufe, Decke, Leere und Dinge.  → { kind, t, x, y, z, i, j, k, nx, nz, thing }
import { CELL, DIR, EDGES, LIQUIDS, key, cellAt, edgeKey, edgeOf, heightAt, cellHeight } from '../doc.js';
import { THINGS } from '../things.js';
import { getPiece, LAMPS, lampPiece } from '../pieces.js';

const FAR = 90, LOW = 1.1, N = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Maße eines Dings für Auswahl und Rahmen: { r, y0, y1 } über dem Boden. */
export function sizeOf(t, stage) {
  const D = THINGS[t.t], s = t.s || 1; let id = t.t === 'deco' ? t.piece : t.t === 'light' ? lampPiece(t.look || stage.t.light.look, t.color || stage.t.light.color) : null; const p = id && getPiece(id);
  if (p) {
    const r = Math.max(0.22, (Math.max(p.size[0], p.size[2]) * s) / 2), h = Math.max(0.25, p.size[1] * s), L = t.t === 'light' && (LAMPS[t.look] || LAMPS[stage.t.light.look]);
    if (p.top) { const room = (stage.ceil.get(key(cellAt(t.x), cellAt(t.z))) ?? stage.H) - heightAt(stage.f, t.x, t.z), H = Math.min(h, room * 0.6); return { r: Math.min(r, 1.4), y0: room - H, y1: room }; }
    const b = L?.wall ? L.y - h * 0.5 : 0; return { r: Math.min(r, 2.4), y0: b, y1: b + h };
  }
  return { r: D?.r || 0.6, y0: 0, y1: Math.max(0.5, D?.h || 1) };
}

/** o: Auge, d: Blickrichtung (normiert), q: { things, plane, low (Wände niedrig), far } */
export function cast(stage, o, d, q = {}) {
  const f = stage.f, far = q.far || FAR; let i = cellAt(o.x), j = cellAt(o.z), t = 0, hit = null;
  const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, dx = Math.abs(d.x) < 1e-6 ? 1e9 : CELL / Math.abs(d.x), dz = Math.abs(d.z) < 1e-6 ? 1e9 : CELL / Math.abs(d.z);
  let tx = dx > 1e8 ? 1e9 : ((sx > 0 ? (i + 1) * CELL : i * CELL) - o.x) / d.x, tz = dz > 1e8 ? 1e9 : ((sz > 0 ? (j + 1) * CELL : j * CELL) - o.z) / d.z;
  const P = (s) => ({ t: s, x: o.x + d.x * s, y: o.y + d.y * s, z: o.z + d.z * s });
  while (t < far && !hit) {
    const c = f.cells.get(key(i, j)), tn = Math.min(tx, tz, far);
    if (c) {
      const at = (s) => { const p = P(s); return p.y - (c.l ? c.h + Math.max(-0.4, LIQUIDS[c.l].top ?? LIQUIDS[c.l].bed) : cellHeight(c, Math.min(0.999, Math.max(0, p.x / CELL - i)), Math.min(0.999, Math.max(0, p.z / CELL - j)))); };
      const a = at(t + 1e-4), b = at(tn);
      if (a >= -0.02 && b < 0) { let lo = t, hi = tn; for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (at(m) >= 0) lo = m; else hi = m; } hit = { kind: 'floor', ...P(hi), i, j, c }; break; }
      const top = stage.ceil.get(key(i, j));
      if (!q.low && stage.sealed && top != null && d.y > 0) { const s = (top - o.y) / d.y; if (s >= t && s <= tn) { hit = { kind: 'ceil', ...P(s), i, j, c }; break; } }
    } else if (q.plane != null && Math.abs(d.y) > 1e-5) { const s = (q.plane - o.y) / d.y; if (s > 0.2 && s >= t && s <= tn) { hit = { kind: 'void', ...P(s), i, j }; break; } }
    if (tn >= far) break;
    const X = tx < tz, dir = X ? (sx > 0 ? 1 : 3) : (sz > 0 ? 2 : 0), k = edgeKey(i, j, dir), p = P(tn), ni = X ? i + sx : i, nj = X ? j : j + sz, n = f.cells.get(key(ni, nj)), side = DIR[dir];
    const base = { i, j, k, dir, c, n, nx: -side[0], nz: -side[1] };
    if (c || n) {
      const e = edgeOf(f, k), open = e?.auto && stage.open, hs = [c, n].filter(Boolean).map((q2) => q2.h + (q2.r >= 0 ? 0.5 : 0)), lo = Math.min(...hs) - (c?.l || n?.l ? 0.6 : 0), hi = Math.max(...hs), E = e && !open && EDGES[e.k];
      if (E && e.k !== 'open') {
        const full = !E.over, up = full ? (q.low ? hi + LOW : Math.max(stage.ceil.get(key(i, j)) ?? -9, stage.ceil.get(key(ni, nj)) ?? -9)) : hi + 1.05;
        if (p.y >= lo && p.y <= up && !(q.through && q.through(e))) { hit = { kind: 'edge', ...p, ...base, e }; break; }
      }
      if (n && !hit) { const y = heightAt(f, p.x + side[0] * 0.02, p.z + side[1] * 0.02); if (p.y < y - 0.03 && p.y > y - 12 && (c || q.plane == null)) { hit = { kind: 'step', ...p, ...base, i: ni, j: nj, c: n, from: c }; break; } }
    }
    t = tn; if (X) { i += sx; tx += dx; } else { j += sz; tz += dz; }
  }
  if (q.things !== false) {
    let best = hit ? hit.t + 0.25 : far, th = null;
    for (const T of f.things) {
      const b = sizeOf(T, stage), g = heightAt(f, T.x, T.z) + (T.y || 0), r = b.r * 0.92; let a = 0, e = best;
      for (const [c0, dd, lo, hi] of [[o.x, d.x, T.x - r, T.x + r], [o.z, d.z, T.z - r, T.z + r], [o.y, d.y, g + b.y0 - 0.05, g + b.y1]]) {
        if (Math.abs(dd) < 1e-6) { if (c0 < lo || c0 > hi) { a = 1e9; } continue; }
        let u = (lo - c0) / dd, v = (hi - c0) / dd; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); e = Math.min(e, v);
      }
      if (a <= e && a < best && a > 0.05) { best = a; th = T; }
    }
    if (th) return { ...(hit || {}), kind: 'thing', thing: th, ...P(best), under: hit };
  }
  return hit;
}

/** Nächste Feldkante zu einem Bodenpunkt. */
export function nearEdge(x, z) {
  const i = cellAt(x), j = cellAt(z), u = x - i * CELL, v = z - j * CELL, a = [v, CELL - u, CELL - v, u]; let d = 0; for (let n = 1; n < 4; n++) if (a[n] < a[d]) d = n; return { k: edgeKey(i, j, d), dir: d, i, j, dist: a[d] };
}
export { N as NORMALS };
