// Die Bauwerkzeuge. Jedes Werkzeug bekommt den Editor (ed) und den aktuellen Treffer (h, siehe pick.js):
//   down/drag/up: linke Taste · alt: rechte Taste (entfernen) · wheel(d): Mausrad · turn(d): drehen · show(ov): Vorschau · hint(): Hilfezeile
import { CELL, DIR, EDGES, LIQUIDS, key, cellAt, mid, edgeKey, edgeInfo, edgeOf, heightAt, roomOf, newId } from '../doc.js';
import { THINGS, EDGE_FIELDS, makeThing, withDefaults, slim } from '../things.js';
import { getPiece, LAMPS, lampPiece } from '../pieces.js';
import { cast, nearEdge, sizeOf } from './pick.js';

const GOLD = '#ffd27a', RED = '#ff6a5a', BLUE = '#8fd0ff', GREEN = '#8ff0a8', TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), round = (v, s) => Math.round(v / s) * s;
const rectOf = (a, b) => ({ i0: Math.min(a.i, b.i), i1: Math.max(a.i, b.i), j0: Math.min(a.j, b.j), j1: Math.max(a.j, b.j) });
const solid = (h) => h && h.kind !== 'ceil';
/** Auf welches Feld zeigt der Treffer? Bei Wandflächen das Feld davor, mit `beyond` das dahinter. */
export function cellOf(h, beyond = false) {
  if (!h) return null; if (h.kind === 'thing') return h.under ? cellOf(h.under, beyond) : { i: cellAt(h.thing.x), j: cellAt(h.thing.z) };
  if (h.kind === 'edge') { const d = DIR[h.dir]; return beyond ? { i: h.i + d[0], j: h.j + d[1] } : { i: h.i, j: h.j }; } return { i: h.i, j: h.j };
}

/** Felder einer Form im Rechteck. */
export function shapeCells(r, form) {
  const out = [], w = r.i1 - r.i0 + 1, d = r.j1 - r.j0 + 1, cx = (r.i0 + r.i1) / 2, cz = (r.j0 + r.j1) / 2;
  for (let j = r.j0; j <= r.j1; j++) for (let i = r.i0; i <= r.i1; i++) {
    const u = Math.abs(i - cx) / (w / 2), v = Math.abs(j - cz) / (d / 2);
    if (form === 'rund' && u * u + v * v > 1.02) continue; if (form === 'acht') { const e = Math.max(1, Math.round(Math.min(w, d) * 0.28)), a = Math.min(i - r.i0, r.i1 - i), b = Math.min(j - r.j0, r.j1 - j); if (a + b < e) continue; }
    if (form === 'kreuz') { const a = Math.max(1, Math.floor(w / 3)), b = Math.max(1, Math.floor(d / 3)); if ((i < r.i0 + a || i > r.i1 - a) && (j < r.j0 + b || j > r.j1 - b)) continue; }
    out.push([i, j]);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ gemeinsame Handgriffe
/** Neue Felder anlegen; an fremde Räume kommt eine Wand, wenn gewünscht. */
export function build(ed, list, o) {
  const f = ed.floor, set = new Set(list.map(([i, j]) => key(i, j))), fresh = new Set(); for (const [i, j] of list) if (!f.cells.has(key(i, j))) { ed.cell(i, j, { i, j, h: o.h, f: o.f || '', l: '', r: -1 }); fresh.add(key(i, j)); }
  for (const [i, j] of list) for (let d = 0; d < 4; d++) {
    const n = key(i + DIR[d][0], j + DIR[d][1]), k = edgeKey(i, j, d); if (set.has(n)) { if (o.clear && f.edges.has(k)) ed.edge(k, null); continue; } if (!f.cells.has(n) || f.edges.has(k)) continue; if (o.wall) ed.edge(k, { k: 'wall' });
  }
  return fresh.size;
}
export function wipe(ed, i, j) {
  const f = ed.floor, k = key(i, j); if (!f.cells.has(k)) return; ed.cell(i, j, null);
  for (let d = 0; d < 4; d++) { const e = edgeKey(i, j, d); if (f.edges.has(e) && !f.cells.has(key(i + DIR[d][0], j + DIR[d][1]))) ed.edge(e, null); } for (const t of f.things.filter((q) => cellAt(q.x) === i && cellAt(q.z) === j)) ed.thing(t.id, null);
}
/** Kante setzen, Vorgaben weglassen. */
export const setEdge = (ed, k, e) => ed.edge(k, e && (EDGE_FIELDS[e.k] ? slim(EDGE_FIELDS[e.k], withDefaults(EDGE_FIELDS[e.k], { ...e })) : e));
const edgeTop = (ed, k) => { const n = edgeInfo(k), a = ed.floor.cells.get(key(...n.a)), b = ed.floor.cells.get(key(...n.b)), h = [a, b].filter(Boolean).map((c) => c.h); if (!h.length) return [ed.plane, ed.plane + 3]; return [Math.min(...h), Math.max(...h) + (ed.over ? 1.1 : Math.min(4, ed.stage.H))]; };
const edgeHit = (h) => { if (!h) return null; if (h.kind === 'edge' || h.kind === 'step') return h.k; if (h.kind === 'thing') return h.under ? edgeHit(h.under) : null; return nearEdge(h.x, h.z).k; };
/** Ding an die Stelle unter dem Fadenkreuz: auf den Boden, an die Wand oder unter die Decke. */
export function seat(ed, t, h) {
  if (!h) return null; if (h.kind === 'thing') h = h.under; if (!h || h.kind === 'void') return null; const o = { ...t }, b = sizeOf(t, ed.stage), g = ed.o.snap, s = (v) => (g ? (g >= 2 ? Math.floor(v / CELL) * CELL + CELL / 2 : round(v, g)) : Math.round(v * 100) / 100);
  const look = t.t === 'light' ? LAMPS[t.look] || LAMPS[ed.stage.t.light.look] : null, id = t.t === 'deco' ? t.piece : t.t === 'light' ? lampPiece(t.look || ed.stage.t.light.look, t.color) : null, p = id && getPiece(id);
  if (h.kind === 'edge' || h.kind === 'step') {
    const n = h.kind === 'edge' ? [h.nx, h.nz] : [-DIR[h.dir][0], -DIR[h.dir][1]], flat = look?.wall ? 0.32 : p ? Math.min(p.size[0], p.size[2]) * (t.s || 1) / 2 + 0.3 : b.r * 0.8 + 0.3; o.rot = Math.atan2(n[0], n[1]) + (ed.spin || 0); const a = Math.abs(n[0]) > 0.5, w = edgeInfo(h.k);
    o.x = a ? w.x + n[0] * flat : s(h.x); o.z = a ? s(h.z) : w.z + n[1] * flat; o.wall = true; if (a) o.z = clamp(o.z, h.z - 1, h.z + 1);
  } else {
    o.x = s(h.x); o.z = s(h.z); o.rot = t.rot || 0;
    if (look?.wall) { const e = nearEdge(h.x, h.z), q = edgeOf(ed.floor, e.k); if (q && !EDGES[q.k].over && q.k !== 'open') { const d = DIR[e.dir], w = edgeInfo(e.k); o.rot = Math.atan2(-d[0], -d[1]); o.x = d[0] ? w.x - d[0] * 0.32 : s(h.x); o.z = d[1] ? w.z - d[1] * 0.32 : s(h.z); } }
  }
  const wall = o.wall; delete o.wall; o.ok = ed.floor.cells.has(key(cellAt(o.x), cellAt(o.z))); if (!o.ok && !wall) return null; return o;
}

/** Alles in einem Rechteck als Vorlage: Felder, Kanten, Dinge relativ zur Ecke. */
export function copyRect(f, r) {
  const c = { w: r.i1 - r.i0 + 1, d: r.j1 - r.j0 + 1, cells: [], edges: [], things: [], h: 1e9 };
  for (let j = r.j0; j <= r.j1; j++) for (let i = r.i0; i <= r.i1; i++) { const q = f.cells.get(key(i, j)); if (q) { c.cells.push({ ...q, i: i - r.i0, j: j - r.j0 }); c.h = Math.min(c.h, q.h); } }
  for (const [k, e] of f.edges) { const n = edgeInfo(k), inside = ([a, b]) => a >= r.i0 && a <= r.i1 && b >= r.j0 && b <= r.j1; if (inside(n.a) || inside(n.b)) c.edges.push([n.h ? [n.i - r.i0, n.j - r.j0, 'h'] : [n.i - r.i0, n.j - r.j0, 'v'], { ...e }]); }
  for (const t of f.things) { const i = cellAt(t.x), j = cellAt(t.z); if (i >= r.i0 && i <= r.i1 && j >= r.j0 && j <= r.j1) c.things.push({ ...JSON.parse(JSON.stringify(t)), x: t.x - r.i0 * CELL, z: t.z - r.j0 * CELL }); }
  if (c.h > 1e8) c.h = 0; return c;
}
/** Vorlage um 90° im Uhrzeigersinn drehen (von oben gesehen). */
export function turnClip(c) {
  const D = c.d * CELL; return { ...c, w: c.d, d: c.w, cells: c.cells.map((q) => ({ ...q, i: c.d - 1 - q.j, j: q.i, r: q.r >= 0 ? (q.r + 1) % 4 : -1 })), things: c.things.map((t) => ({ ...t, x: D - t.z, z: t.x, rot: (t.rot || 0) - Math.PI / 2 })),
    edges: c.edges.map(([[i, j, o], e]) => [o === 'h' ? [c.d - j, i, 'v'] : [c.d - 1 - j, i, 'h'], e]) };
}
export function paste(ed, c, i0, j0, h) {
  for (const q of c.cells) ed.cell(q.i + i0, q.j + j0, { ...q, i: q.i + i0, j: q.j + j0, h: q.h - c.h + h }); for (const [[i, j, o], e] of c.edges) ed.edge(`${i + i0},${j + j0},${o}`, { ...e });
  for (const t of c.things) { if (THINGS[t.t]?.single && ed.floor.things.some((q) => q.t === t.t)) continue; const id = newId(); ed.thing(id, { ...JSON.parse(JSON.stringify(t)), id, x: t.x + i0 * CELL, z: t.z + j0 * CELL }); }
}

// ------------------------------------------------------------------------------------------------ Werkzeuge
const TOOLS = {
  raum: {
    name: 'Raum', icon: 'raum', about: 'Einen Raum aufziehen: klicken, ziehen, loslassen.',
    hint: (ed) => (ed.clip ? [['Klick', 'Vorlage setzen'], ['R', 'drehen'], ['Rad', 'Höhe'], ['Rechts', 'abbrechen']] : [['Ziehen', 'Raum aufziehen'], ['Rad', `Bauhöhe ${ed.plane} m`], ['Rechts', 'Raum löschen']]),
    down(ed, h) { if (ed.clip) return void ed.run('Vorlage', () => { const o = this.spot(ed, h); if (o) paste(ed, ed.clip, o.i, o.j, ed.plane); }); const c = cellOf(h, true); if (!c) return; this.a = c; this.h0 = h.c && h.kind === 'floor' ? h.c.h : ed.plane; this.s0 = this.far(ed, h); },
    spot(ed, h) { const c = cellOf(h); return c && { i: c.i - Math.floor(ed.clip.w / 2), j: c.j - Math.floor(ed.clip.d / 2) }; },
    /** Beim Aufziehen zählt die Bodenebene, auch hinter Wänden: So lässt sich ein Raum tief in die Leere ziehen. */
    far(ed, h) { const { o, d } = ed.ray, y = this.h0; if (d.y * (y - o.y) <= 0.001) return cellOf(h, true); const t = Math.min(60, (y - o.y) / d.y); return { i: cellAt(o.x + d.x * t), j: cellAt(o.z + d.z * t) }; },
    cells(ed, h) { const b = this.a && this.far(ed, h); if (b) { b.i += this.a.i - this.s0.i; b.j += this.a.j - this.s0.j; b.i = clamp(b.i, this.a.i - 24, this.a.i + 24); b.j = clamp(b.j, this.a.j - 24, this.a.j + 24); } return this.a && b ? shapeCells(rectOf(this.a, b), ed.o.form) : null; },
    up(ed, h) { const L = this.cells(ed, h || this.last); this.a = null; if (!L) return; ed.run('Raum', () => { const n = build(ed, L, { h: this.h0, f: ed.o.roomFloor, wall: ed.o.roomWall }); if (!n) ed.say(L.length > 1 ? 'Bereich mit Wänden abgetrennt.' : 'Hier ist schon Boden. Ziehe den Raum in die Leere hinaus.'); }); },
    alt(ed, h) { if (ed.clip) { ed.clip = null; ed.ui.sync(); return; } const c = cellOf(h); if (!c || !ed.floor.cells.has(key(c.i, c.j))) return; ed.ask('Diesen Raum mit allem darin löschen?', 'Löschen', () => ed.run('Raum löschen', () => { for (const q of [...roomOf(ed.floor, c.i, c.j).values()]) wipe(ed, q.i, q.j); })); },
    wheel(ed, d) { ed.setPlane(ed.plane + d * 0.5); }, turn(ed) { if (ed.clip) ed.clip = turnClip(ed.clip); },
    show(ed, h, ov) {
      if (ed.clip) { const o = this.spot(ed, h); if (!o) return; for (const c of ed.clip.cells) ov.cell(c.i + o.i, c.j + o.j, ed.plane + c.h - ed.clip.h + 0.03, ed.floor.cells.has(key(c.i + o.i, c.j + o.j)) ? RED : BLUE, 0.22, 0.5); for (const [[i, j, q], e] of ed.clip.edges) if (e.k !== 'open') ov.edge(`${i + o.i},${j + o.j},${q}`, ed.plane, ed.plane + (EDGES[e.k].over ? 1 : 2.4), GOLD, 0.12); return; }
      if (h) this.last = h; const L = this.cells(ed, h) || (cellOf(h, true) ? [[cellOf(h, true).i, cellOf(h, true).j]] : []); if (!L.length) return; const y = this.a ? this.h0 : h?.c && h.kind === 'floor' ? h.c.h : ed.plane; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [i, j] of L) { ov.cell(i, j, y + 0.03, ed.floor.cells.has(key(i, j)) ? GOLD : GREEN, 0.2, L.length < 260 ? 0.35 : 0, !!this.a); x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); z0 = Math.min(z0, j); z1 = Math.max(z1, j + 1); }
      if (this.a) { ov.box(x0 * CELL, y, z0 * CELL, x1 * CELL, y + ed.stage.H, z1 * CELL, GREEN, 0.8, true); ed.note = `${(x1 - x0) * CELL} × ${(z1 - z0) * CELL} m`; }
    },
  },

  weg: {
    name: 'Weg', icon: 'weg', about: 'Gänge malen. Trifft der Weg auf eine Wand, entsteht dort ein Durchgang.',
    hint: (ed) => [['Ziehen', 'Weg malen'], ['Rad', `Breite ${ed.o.pathW * 2} m`], ['Umschalt', 'gerade Linie'], ['Rechts', 'Feld löschen']],
    brush(ed, c) { const w = ed.o.pathW, a = -Math.floor((w - 1) / 2), L = []; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) L.push([c.i + a + x, c.j + a + y]); return L; },
    down(ed, h) { const c = cellOf(h, true); if (!c) return; this.p = c; this.s = c; this.axis = null; this.h = h.c ? h.c.h : ed.plane; ed.begin('Weg'); this.paint(ed, [c]); },
    paint(ed, list) {
      for (const c of list) {
        const L = this.brush(ed, c), here = ed.floor.cells.get(key(c.i, c.j)); if (here) this.h = here.h; build(ed, L, { h: this.h, f: ed.o.roomFloor, wall: ed.o.pathWall });
        if (this.q && (this.q.i !== c.i || this.q.j !== c.j)) { const d = DIR.findIndex((v) => v[0] === c.i - this.q.i && v[1] === c.j - this.q.j), k = d >= 0 && edgeKey(this.q.i, this.q.j, d), e = k && ed.floor.edges.get(k); if (e && !EDGES[e.k].pass && !EDGES[e.k].leaf) setEdge(ed, k, { k: ed.o.pass, ...(e.s ? { s: e.s } : {}) }); } this.q = c;
      }
    },
    drag(ed, h) {
      let c = cellOf(h, true); if (!c || !this.p) return; if (ed.keys.shift) { this.axis = this.axis || (Math.abs(c.i - this.s.i) + Math.abs(c.j - this.s.j) > 1 ? (Math.abs(c.i - this.s.i) > Math.abs(c.j - this.s.j) ? 'i' : 'j') : null); if (this.axis === 'i') c = { i: c.i, j: this.s.j }; else if (this.axis === 'j') c = { i: this.s.i, j: c.j }; }
      const L = []; let { i, j } = this.p, g = 0; while ((i !== c.i || j !== c.j) && g++ < 60) { if (Math.abs(c.i - i) > Math.abs(c.j - j)) i += Math.sign(c.i - i); else j += Math.sign(c.j - j); L.push({ i, j }); } if (L.length) { this.paint(ed, L); this.p = c; }
    },
    up(ed) { this.p = this.q = null; ed.commit(); },
    alt(ed, h) { const c = cellOf(h); if (c) ed.run('Feld löschen', () => wipe(ed, c.i, c.j)); }, altDrag: true,
    wheel(ed, d) { ed.opt('pathW', clamp(ed.o.pathW + d, 1, 5)); },
    show(ed, h, ov) { const c = cellOf(h, true); if (!c) return; const y = h.c ? h.c.h : ed.plane; for (const [i, j] of this.brush(ed, c)) ov.cell(i, j, y + 0.03, ed.floor.cells.has(key(i, j)) ? GOLD : GREEN, 0.24); },
  },

  wand: {
    name: 'Wand', icon: 'wand', about: 'Wände, Brüstungen und Geländer zwischen Felder ziehen.',
    hint: (ed) => [['Ziehen', `${EDGES[ed.o.wall].name} ziehen`], ['Rad', 'Art wechseln'], ['Rechts', 'entfernen']],
    vert: (h) => h && { x: Math.round(h.x / CELL), z: Math.round(h.z / CELL) },
    line(a, b) { const L = []; if (Math.abs(b.x - a.x) >= Math.abs(b.z - a.z)) for (let x = Math.min(a.x, b.x); x < Math.max(a.x, b.x); x++) L.push(`${x},${a.z},h`); else for (let z = Math.min(a.z, b.z); z < Math.max(a.z, b.z); z++) L.push(`${a.x},${z},v`); return L; },
    list(ed, h) { if (this.a) { const b = this.vert(h), L = b ? this.line(this.a, b) : []; if (L.length) return L; return this.one ? [this.one] : []; } const k = edgeHit(h); return k ? [k] : []; },
    down(ed, h) { if (!solid(h)) return; this.one = edgeHit(h); this.a = this.vert(h); this.rm = false; },
    up(ed, h) { const L = this.list(ed, h || this.last); this.a = null; ed.run('Wand', () => { let n = 0; for (const k of L) if (edgeOf(ed.floor, k)?.a || ed.floor.cells.has(key(...edgeInfo(k).a)) || ed.floor.cells.has(key(...edgeInfo(k).b))) { ed.edge(k, { k: ed.o.wall, ...(ed.o.wallStyle && !['rail', 'open'].includes(ed.o.wall) ? { s: ed.o.wallStyle } : {}) }); n++; } if (!n) ed.say('Wände brauchen ein Feld daneben. Baue zuerst Boden.'); }); },
    alt(ed, h) { const k = edgeHit(h); if (k && ed.floor.edges.has(k)) ed.run('Wand entfernen', () => ed.edge(k, null)); else if (k && edgeOf(ed.floor, k)?.auto) ed.say('Das ist der Rand der Ebene. Wähle „Offen“, um ihn wegzulassen.'); }, altDrag: true,
    wheel(ed, d) { const L = ['wall', 'low', 'rail', 'window', 'open']; ed.opt('wall', L[(L.indexOf(ed.o.wall) + (d > 0 ? 1 : L.length - 1)) % L.length]); },
    show(ed, h, ov) { if (h) this.last = h; for (const k of this.list(ed, h)) { const [a, b] = edgeTop(ed, k); ov.edge(k, a + 0.02, ['low', 'rail'].includes(ed.o.wall) ? a + 1.05 : b, ed.o.wall === 'open' ? BLUE : GOLD, 0.22, true); } },
  },

  tuer: {
    name: 'Tür', icon: 'tuer', about: 'Türen, Tore, Siegel und Geheimgänge in eine Wand setzen.',
    hint: (ed) => [['Klick', `${EDGES[ed.o.door].name} einsetzen`], ['Rad', 'Art wechseln'], ['Rechts', 'wieder Wand']],
    down(ed, h) {
      const k = edgeHit(h); if (!k) return; const q = edgeOf(ed.floor, k); if (!q) return ed.say('Hier ist keine Wand. Ziele auf eine Wand oder eine Feldgrenze.');
      ed.run(EDGES[ed.o.door].name, () => setEdge(ed, k, { ...(q.s ? { s: q.s } : {}), k: ed.o.door })); ed.select({ edge: k }); if (q.outer) ed.say('Hinter dieser Tür ist noch nichts. Zieh dahinter einen Raum auf.');
    },
    alt(ed, h) { const k = edgeHit(h), e = k && ed.floor.edges.get(k); if (!e || e.k === 'wall') return; ed.run('Tür entfernen', () => ed.edge(k, edgeOf(ed.floor, k).outer ? null : { k: 'wall', ...(e.s ? { s: e.s } : {}) })); },
    wheel(ed, d) { const L = DOORS; ed.opt('door', L[(L.indexOf(ed.o.door) + (d > 0 ? 1 : L.length - 1)) % L.length]); },
    show(ed, h, ov) { const k = edgeHit(h); if (!k) return; const q = edgeOf(ed.floor, k), [a] = edgeTop(ed, k); ov.edge(k, a + 0.02, a + 2.7, q ? (q.outer ? BLUE : GOLD) : RED, 0.25, true); },
  },

  hoehe: {
    name: 'Höhe', icon: 'hoehe', about: 'Plattformen, Gruben und Rampen: Felder anheben, absenken oder neigen.',
    hint: (ed) => (ed.o.lift === 'rampe' ? [['Klick', 'Rampe setzen'], ['R', 'Richtung'], ['Rechts', 'Rampe weg']] : [['Ziehen', { heben: 'anheben', senken: 'absenken', gleich: 'angleichen' }[ed.o.lift]], ['Rad', `Schritt ${ed.o.step} m`], ['Rechts', 'umgekehrt']]),
    ramp(ed, c) { const q = ed.floor.cells.get(key(c.i, c.j)); if (!q) return 0; if (this.rot != null) return this.rot; for (let d = 0; d < 4; d++) { const n = ed.floor.cells.get(key(c.i + DIR[d][0], c.j + DIR[d][1])); if (n && n.h > q.h) return d; } return ((Math.round(-ed.yaw / (Math.PI / 2)) % 4) + 4) % 4; },
    down(ed, h, sign = 1) {
      const c = cellOf(h); if (!c || !ed.floor.cells.has(key(c.i, c.j))) return;
      if (ed.o.lift === 'rampe') return void ed.run('Rampe', () => { const q = ed.floor.cells.get(key(c.i, c.j)); ed.cell(c.i, c.j, { ...q, r: this.ramp(ed, c), l: '' }); }); this.a = c; this.sign = sign; this.h0 = ed.floor.cells.get(key(c.i, c.j)).h;
    },
    list(ed, h) { const b = cellOf(h); if (!this.a) return b && ed.floor.cells.has(key(b.i, b.j)) ? [[b.i, b.j]] : []; return shapeCells(rectOf(this.a, b || this.a), ed.o.form === 'rund' ? 'rund' : 'eck').filter(([i, j]) => ed.floor.cells.has(key(i, j))); },
    to(ed, q) { const m = ed.o.lift, s = ed.o.step * (this.sign || 1); return round(clamp(m === 'gleich' ? this.h0 : q.h + (m === 'heben' ? s : -s), -12, 12), 0.05); },
    up(ed, h) { const L = this.list(ed, h || this.last); if (!this.a) return; ed.run('Höhe', () => { for (const [i, j] of L) { const q = ed.floor.cells.get(key(i, j)); ed.cell(i, j, { ...q, h: this.to(ed, q) }); } }); this.a = null; },
    alt(ed, h) { const c = cellOf(h), q = c && ed.floor.cells.get(key(c.i, c.j)); if (!q) return; if (ed.o.lift === 'rampe') { if (q.r >= 0) ed.run('Rampe entfernen', () => ed.cell(c.i, c.j, { ...q, r: -1 })); return; } this.down(ed, h, -1); this.up(ed, h); },
    wheel(ed, d) { if (ed.o.lift === 'rampe') return this.turn(ed, d); const L = [0.25, 0.5, 1, 2]; ed.opt('step', L[clamp(L.indexOf(ed.o.step) + d, 0, 3)]); }, turn(ed, d) { this.rot = ((this.rot ?? 0) + (d > 0 ? 1 : 3)) % 4; },
    show(ed, h, ov) {
      if (h) this.last = h; const c = cellOf(h);
      if (ed.o.lift === 'rampe') { const q = c && ed.floor.cells.get(key(c.i, c.j)); if (!q) return; const d = this.ramp(ed, c), x = mid(c.i), z = mid(c.j), [a, b] = DIR[d]; ov.cell(c.i, c.j, q.h + 0.04, GOLD, 0.25); ov.line([x - a * 0.8, q.h + 0.1, z - b * 0.8], [x + a * 0.8, q.h + 1.05, z + b * 0.8], GOLD, 1, true); for (const s of [1, -1]) ov.line([x + a * 0.8, q.h + 1.05, z + b * 0.8], [x + a * 0.4 + b * 0.3 * s, q.h + 0.75, z + b * 0.4 + a * 0.3 * s], GOLD, 1, true); return; }
      for (const [i, j] of this.list(ed, h)) { const q = ed.floor.cells.get(key(i, j)); if (!this.a) this.h0 = q.h; const y = this.to(ed, q); ov.cell(i, j, y + 0.03, GOLD, 0.25); if (Math.abs(y - q.h) > 0.01) ov.box(i * CELL + 0.04, Math.min(y, q.h), j * CELL + 0.04, (i + 1) * CELL - 0.04, Math.max(y, q.h), (j + 1) * CELL - 0.04, GOLD, 0.5); ed.note = `${q.h.toFixed(2)} → ${y.toFixed(2)} m`; }
    },
  },

  farbe: {
    name: 'Boden', icon: 'farbe', about: 'Bodenbeläge und Flüssigkeiten malen.',
    hint: (ed) => [['Ziehen', 'malen'], ['Umschalt+Klick', 'ganzer Raum'], ['Rad', `Pinsel ${ed.o.brush}`], ['Rechts', 'zurück auf Grundbelag']],
    list(ed, h) { const c = cellOf(h); if (!c) return []; const r = (ed.o.brush - 1) / 2, L = []; for (let y = -Math.floor(r); y <= Math.ceil(r); y++) for (let x = -Math.floor(r); x <= Math.ceil(r); x++) if (ed.floor.cells.has(key(c.i + x, c.j + y)) && (ed.o.brush < 3 || x * x + y * y <= r * r + 1)) L.push([c.i + x, c.j + y]); return L; },
    put(ed, L, clear) { for (const [i, j] of L) { const q = ed.floor.cells.get(key(i, j)), P = ed.o.paint, n = clear ? { ...q, f: '', l: '' } : P.l !== undefined ? { ...q, l: P.l, r: P.l ? -1 : q.r } : { ...q, f: P.f, l: '' }; if (n.f !== q.f || n.l !== q.l || n.r !== q.r) ed.cell(i, j, n); } },
    down(ed, h) { const c = cellOf(h); if (!c || !ed.floor.cells.has(key(c.i, c.j))) return; if (ed.keys.shift) return void ed.run('Raum füllen', () => this.put(ed, [...roomOf(ed.floor, c.i, c.j).values()].map((q) => [q.i, q.j]))); ed.begin('Boden malen'); this.on = true; this.put(ed, this.list(ed, h)); },
    drag(ed, h) { if (this.on) this.put(ed, this.list(ed, h)); }, up(ed) { if (this.on) { this.on = false; ed.commit(); } },
    alt(ed, h) { ed.run('Boden zurücksetzen', () => this.put(ed, this.list(ed, h), true)); }, altDrag: true, wheel(ed, d) { ed.opt('brush', clamp(ed.o.brush + d, 1, 9)); },
    show(ed, h, ov) { for (const [i, j] of this.list(ed, h)) ov.cell(i, j, ed.floor.cells.get(key(i, j)).h + 0.04, ed.o.paint.l ? BLUE : GOLD, 0.25); },
  },

  deko: {
    name: 'Objekte', icon: 'deko', about: 'Dekoration und Lichter platzieren. Auf eine Wand gezielt, rastet das Teil dort ein.',
    hint: (ed) => [['Klick', 'platzieren'], ['Rad / R', 'drehen'], ['Strg+Rad', `Größe ${Math.round((ed.o.size || 1) * 100)} %`], ['Ziehen', 'mehrere streuen'], ['Rechts', 'entfernen']],
    make(ed) { const p = ed.o.piece; if (!p) return null; const base = p.startsWith('licht:') ? { t: 'light', look: p.slice(6), color: '', power: 1 } : { t: 'deco', piece: p }; return { id: 'x', x: 0, z: 0, y: ed.lift || 0, rot: ed.rot, s: ed.o.size || 1, ...base }; },
    down(ed, h) { const t = this.make(ed), o = t && seat(ed, t, h); if (!t) return ed.say('Wähle links ein Objekt.'); if (!o) return; ed.begin(THINGS[t.t].name); this.on = true; this.drop(ed, o); },
    drop(ed, o) { const id = newId(); delete o.ok; ed.thing(id, slim(THINGS[o.t].fields, { ...o, id })); this.at = o; if (ed.o.random) { ed.rot = Math.random() * TAU; ed.opt('size', round(0.8 + Math.random() * 0.5, 0.05), true); } ed.recent(ed.o.piece); },
    drag(ed, h) { if (!this.on || !this.at) return; const t = this.make(ed), o = seat(ed, t, h); if (!o) return; const gap = sizeOf(t, ed.stage).r * 2 + (ed.o.random ? 0.5 : 0.1); if (Math.hypot(o.x - this.at.x, o.z - this.at.z) >= Math.max(0.8, gap)) this.drop(ed, o); },
    up(ed) { if (this.on) { this.on = false; ed.commit(); } }, alt(ed, h) { remove(ed, h); },
    wheel(ed, d) { if (ed.keys.ctrl) ed.opt('size', clamp(round((ed.o.size || 1) + d * 0.1, 0.05), 0.3, 3)); else this.turn(ed, d); }, turn(ed, d) { ed.rot += (d * Math.PI) / (ed.keys.shift ? 36 : 12); },
    ghost(ed, h) { const t = this.make(ed); return t && seat(ed, t, h); },
    show(ed, h, ov) { const o = ed.ghostAt; if (o) { const b = sizeOf(o, ed.stage), y = heightAt(ed.floor, o.x, o.z) + (o.y || 0); ov.ring(o.x, y + 0.05, o.z, Math.max(0.3, b.r), o.ok ? GREEN : RED, 0.9); ov.line([o.x, y + 0.05, o.z], [o.x + Math.sin(o.rot) * (b.r + 0.4), y + 0.05, o.z + Math.cos(o.rot) * (b.r + 0.4)], GREEN, 0.9); } },
  },

  leben: {
    name: 'Leben', icon: 'leben', about: 'Gegner, Bosse, Figuren, Truhen, Rätsel, Fallen, Ein- und Ausgänge.',
    hint: (ed) => [['Klick', `${THINGS[ed.o.thing].name} setzen`], ['Rad / R', 'drehen'], ['Strg+Rad', 'Anzahl / Umkreis'], ['Rechts', 'entfernen']],
    make(ed) { return makeThing(ed.o.thing, { id: 'x', rot: ed.rot, ...(ed.preset[ed.o.thing] || {}) }); }, ghost(ed, h) { return seat(ed, this.make(ed), h); },
    down(ed, h) {
      const o = this.ghost(ed, h); if (!o) return; delete o.ok; const D = THINGS[o.t], id = newId(); ed.run(D.name, () => { if (D.single) for (const t of ed.floor.things.filter((q) => q.t === o.t)) ed.thing(t.id, null); ed.thing(id, slim(D.fields, { ...o, id })); }); ed.select({ thing: id });
    },
    alt(ed, h) { remove(ed, h); }, turn(ed, d) { ed.rot += (d * Math.PI) / (ed.keys.shift ? 36 : 12); },
    wheel(ed, d) { if (!ed.keys.ctrl) return this.turn(ed, d); const t = ed.o.thing, F = THINGS[t].fields.find((f) => f.k === 'n' && f.t === 'range') || THINGS[t].fields.find((f) => f.k === 'reach'); if (!F) return; const P = (ed.preset[t] = ed.preset[t] || {}); P[F.k] = clamp((P[F.k] ?? F.d) + d * F.step, F.min, F.max); ed.ui.sync(); },
    show(ed, h, ov) { const o = ed.ghostAt; if (o) reach(ed, o, ov, o.ok ? GREEN : RED); },
  },

  auswahl: {
    name: 'Auswahl', icon: 'auswahl', about: 'Dinge, Türen und Räume anklicken, verschieben und einstellen.',
    hint: (ed) => (ed.sel?.rect ? [['Strg+C', 'kopieren'], ['Strg+X', 'ausschneiden'], ['Entf', 'löschen']] : [['Klick', 'auswählen'], ['Ziehen', 'verschieben'], ['Rad', 'drehen'], ['Umschalt+Ziehen', 'Bereich'], ['Entf', 'löschen']]),
    down(ed, h) {
      if (!h) return ed.select(null); if (ed.keys.shift) { const c = cellOf(h); if (c) this.a = c; return; }
      if (h.kind === 'thing') { ed.select({ thing: h.thing.id }); this.move = { id: h.thing.id, x: h.thing.x, z: h.thing.z, far: false, at: h }; return; }
      if (h.kind === 'edge' && !h.e.auto && h.e.k !== 'wall') return ed.select({ edge: h.k }); const c = cellOf(h); if (c && ed.floor.cells.has(key(c.i, c.j))) ed.select({ cell: key(c.i, c.j), edge2: h.kind === 'edge' ? h.k : null }); else ed.select(null);
    },
    drag(ed, h) {
      if (this.a) { const b = cellOf(h); if (b) ed.select({ rect: rectOf(this.a, b) }); return; } const m = this.move, t = m && ed.floor.things.find((q) => q.id === m.id); if (!t) return;
      const q = cast(ed.stage, ed.ray.o, ed.ray.d, { things: false, low: ed.over }); if (!q) return; if (!m.far) { if (Math.hypot(q.x - m.x, q.z - m.z) < 0.5 && Math.abs(q.t - m.at.t) < 1.5) return; m.far = true; ed.begin('Verschieben'); } const o = seat(ed, { ...t }, q); if (!o) return; delete o.ok; if (q.kind === 'floor') o.rot = t.rot; ed.thing(t.id, o);
    },
    up(ed) { if (this.move?.far) ed.commit(); this.move = null; this.a = null; }, alt(ed, h) { remove(ed, h); }, wheel(ed, d) { this.turn(ed, d); },
    turn(ed, d) { const t = ed.selected()?.thing; if (t) ed.run('Drehen', () => ed.thing(t.id, { ...t, rot: (t.rot || 0) + (d * Math.PI) / (ed.keys.shift ? 36 : 12) }), 'dreh' + t.id); },
    show(ed, h, ov) { if (!h || this.move) return; if (h.kind === 'thing') { const b = sizeOf(h.thing, ed.stage), y = heightAt(ed.floor, h.thing.x, h.thing.z) + (h.thing.y || 0); ov.box(h.thing.x - b.r, y + b.y0, h.thing.z - b.r, h.thing.x + b.r, y + b.y1, h.thing.z + b.r, BLUE, 0.7); } else if (h.kind === 'edge') { const [a, b] = edgeTop(ed, h.k); ov.edge(h.k, a, b, BLUE, 0.1); } else if (h.kind === 'floor') ov.cell(h.i, h.j, h.c.h + 0.03, BLUE, 0.12); },
  },

  radierer: {
    name: 'Radierer', icon: 'radierer', about: 'Alles entfernen, worauf man zeigt. Ziehen löscht weiter, immer dieselbe Art.',
    hint: () => [['Klick', 'entfernen'], ['Ziehen', 'weiter entfernen'], ['Strg+Z', 'zurückholen']],
    kind: (h) => (h?.kind === 'thing' ? 'thing' : h?.kind === 'edge' ? 'edge' : h?.c ? 'cell' : null),
    down(ed, h) { this.on = this.kind(h); if (!this.on) return; ed.begin('Entfernen'); this.hit(ed, h); }, drag(ed, h) { if (this.on && this.kind(h) === this.on) this.hit(ed, h); },
    hit(ed, h) { if (this.on === 'thing') ed.thing(h.thing.id, null); else if (this.on === 'edge') { if (ed.floor.edges.has(h.k)) ed.edge(h.k, null); } else wipe(ed, h.i, h.j); }, up(ed) { if (this.on) { this.on = null; ed.commit(); } },
    alt(ed, h) { this.down(ed, h); this.up(ed); },
    show(ed, h, ov) { if (!h) return; if (h.kind === 'thing') { const b = sizeOf(h.thing, ed.stage), y = heightAt(ed.floor, h.thing.x, h.thing.z) + (h.thing.y || 0); ov.box(h.thing.x - b.r, y + b.y0, h.thing.z - b.r, h.thing.x + b.r, y + b.y1, h.thing.z + b.r, RED, 1, true); } else if (h.kind === 'edge') { const [a, b] = edgeTop(ed, h.k); ov.edge(h.k, a, b, h.e.auto ? BLUE : RED, 0.2); } else if (h.c) ov.cell(h.i, h.j, h.c.h + 0.04, RED, 0.3); },
  },
};
export const DOORS = ['door', 'arch', 'gate', 'seal', 'secret', 'cracked', 'illusion', 'window'];
for (const k in TOOLS) TOOLS[k].id = k;
export { TOOLS, GOLD, RED, BLUE, GREEN };

function remove(ed, h) {
  if (h?.kind === 'thing') ed.run('Entfernen', () => ed.thing(h.thing.id, null)); else if (h?.kind === 'edge' && ed.floor.edges.has(h.k) && h.e.k !== 'wall') ed.run('Entfernen', () => ed.edge(h.k, h.e.outer ? null : { k: 'wall', ...(h.e.s ? { s: h.e.s } : {}) }));
}
/** Umkreise und Blickrichtung eines Dings. */
export function reach(ed, t, ov, color = GOLD) {
  const b = sizeOf(t, ed.stage), y = heightAt(ed.floor, t.x, t.z) + (t.y || 0) + 0.05, ring = (r, c, a = 0.8) => ov.ring(t.x, y, t.z, r, c, a, false, 56); ring(Math.max(0.35, b.r), color, 1);
  ov.line([t.x, y, t.z], [t.x + Math.sin(t.rot || 0) * (b.r + 0.6), y, t.z + Math.cos(t.rot || 0) * (b.r + 0.6)], color, 1);
  const T = withDefaults(THINGS[t.t].fields, { ...t }); if (T.t === 'spawn') { ring(0.7 + Math.sqrt(T.who === 'eigen' ? (T.mix || []).reduce((s, m) => s + m.n, 0) : T.n) * 0.75, '#ff8a6a', 0.6); if (T.when === 'near') ring(T.reach, '#ffd27a', 0.5); }
  if (T.t === 'boss') { ring(T.reach, '#ffd27a', 0.6); ring(T.arena, '#ff5a4a', 0.6); } if (T.t === 'trap' || T.t === 'zone') ring(T.reach, T.t === 'trap' ? '#ff7a5a' : '#a0b8ff', 1); if (T.t === 'light') ring(Math.min(T.reach, 24), '#ffdca0', 0.35); if (T.t === 'barrel' && T.n > 1) ring(T.spread, '#d8b080', 0.6);
}
