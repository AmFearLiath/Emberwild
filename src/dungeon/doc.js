// Dungeon als Daten: ein Dokument mit Ebenen; jede Ebene hat Felder (2 × 2 m, beliebig weit in alle Richtungen), Kanten
// (Wände, Türen … zwischen Feldern) und Dinge. Spiel und Editor lesen dasselbe.
//
//   Feld   "i,j"     { i, j, h: Höhe in Metern, f: Bodenart ('' = die des Settings), l: '' | Flüssigkeit, r: −1 | 0–3 Rampe steigt nach N/O/S/W }
//   Kante  "i,j,h"   Nordkante von Feld i,j (zwischen j−1 und j)     "i,j,v"   Westkante (zwischen i−1 und i)
//          { k: Art (EDGES), s: Wandart, … Einstellungen der Art }
//   Ding   { id, t: Art (things.js), x, z, y: Höhe über dem Boden, rot, … }
export const V = 1, CELL = 2;
export const key = (i, j) => `${i},${j}`;
export const cellAt = (v) => Math.floor(v / CELL);
export const mid = (i) => i * CELL + CELL / 2;
/** Richtungen 0 N (−z), 1 O (+x), 2 S (+z), 3 W (−x). */
export const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const edgeKey = (i, j, d) => (d === 0 ? `${i},${j},h` : d === 2 ? `${i},${j + 1},h` : d === 3 ? `${i},${j},v` : `${i + 1},${j},v`);
/** Kante → die beiden Felder und ihre Mitte. a liegt nördlich / westlich, b südlich / östlich. */
export function edgeInfo(k) {
  const [i, j, o] = k.split(','), x = +i, z = +j;
  return o === 'h' ? { i: x, j: z, h: true, a: [x, z - 1], b: [x, z], x: mid(x), z: z * CELL } : { i: x, j: z, h: false, a: [x - 1, z], b: [x, z], x: x * CELL, z: mid(z) };
}

/** Flüssigkeiten: wie tief das Bett liegt, wo der Spiegel steht, ob man hindurchkommt. */
export const LIQUIDS = {
  wasser: { name: 'Flaches Wasser', about: 'Knöcheltief, begehbar.', bed: -0.28, top: -0.06, walk: true, surface: 'water', look: 'wasser' },
  tief: { name: 'Tiefes Wasser', about: 'Kein Durchkommen, Geschosse fliegen darüber.', bed: -2, top: -0.14, walk: false, look: 'wasser' },
  lava: { name: 'Lava', about: 'Kein Durchkommen, leuchtet von selbst.', bed: -1, top: -0.2, walk: false, look: 'lava' },
  glut: { name: 'Glut', about: 'Begehbar, verbrennt den Helden.', bed: -0.16, top: -0.04, walk: true, surface: 'stone', look: 'lava', hurt: 'fire' },
  gift: { name: 'Giftsud', about: 'Begehbar, vergiftet den Helden.', bed: -0.26, top: -0.05, walk: true, surface: 'water', look: 'gift', hurt: 'shadow' },
  abgrund: { name: 'Abgrund', about: 'Bodenlos. Gut unter Stegen und Brücken.', bed: -7, top: null, walk: false, look: null },
};

/** Was auf einer Kante stehen kann. pass: begehbar · leaf: bewegliches Blatt · hide: verrät sich nicht auf der Karte */
export const EDGES = {
  wall: { name: 'Wand', about: 'Trennt zwei Bereiche.', icon: 'wand' },
  arch: { name: 'Torbogen', about: 'Offener Durchgang mit Bogen.', icon: 'bogen', pass: true, frame: true },
  door: { name: 'Tür', about: 'Öffnet sich beim Benutzen, kann verschlossen sein.', icon: 'tuer', frame: true, leaf: 'door' },
  gate: { name: 'Fallgitter', about: 'Hebt sich, wenn ein Signal kommt.', icon: 'gitter', frame: true, leaf: 'bars' },
  seal: { name: 'Siegel', about: 'Leuchtende Schranke, die ein Signal löst.', icon: 'siegel', frame: true, leaf: 'seal' },
  secret: { name: 'Geheimtür', about: 'Sieht aus wie Wand. Gibt nach, wenn man sie berührt oder ein Signal kommt.', icon: 'geheim', leaf: 'wall', hide: true },
  cracked: { name: 'Rissige Wand', about: 'Zerbricht unter einem Treffer und gibt den Weg frei.', icon: 'riss', leaf: 'cracked', hide: true },
  illusion: { name: 'Trugwand', about: 'Nur ein Bild. Wer hindurchgeht, löst sie auf.', icon: 'trug', leaf: 'ghost', pass: true, hide: true },
  window: { name: 'Gitterfenster', about: 'Man sieht hindurch, kommt aber nicht weiter.', icon: 'fenster', frame: true },
  low: { name: 'Brüstung', about: 'Hüfthohe Mauer, Geschosse fliegen darüber.', icon: 'niedrig', over: true },
  rail: { name: 'Geländer', about: 'Schmales Geländer für Plattformen und Stege.', icon: 'gelaender', over: true },
  open: { name: 'Offen', about: 'Keine Wand, auch nicht am Rand.', icon: 'offen', pass: true },
};

export const newId = () => Math.random().toString(36).slice(2, 8);
export function newFloor(theme, name) { return { id: newId(), name: name || 'Ebene', theme, set: {}, cells: new Map(), edges: new Map(), things: [] }; }
export function put(f, i, j, o = {}) { const k = key(i, j), c = f.cells.get(k) || { i, j, h: 0, f: '', l: '', r: -1 }; Object.assign(c, o); f.cells.set(k, c); return c; }
const base = () => ({ about: '', live: false, level: { mode: 'held', n: 0 }, reset: 30, ways: [] });
export function newDoc(name, theme = 'gruft') {
  const f = newFloor(theme, 'Eingang');
  for (let j = -2; j <= 1; j++) for (let i = -2; i <= 1; i++) put(f, i, j);
  f.things.push({ id: newId(), t: 'start', x: 0, z: 1.5, y: 0, rot: Math.PI });
  return { ...base(), v: V, id: 'd' + newId(), name: name || 'Neuer Dungeon', floors: [f], made: Date.now(), changed: Date.now() };
}

// ------------------------------------------------------------------------------------------------ Höhen
const slope = (c, u, v) => c.h + (c.r === 0 ? 1 - v : c.r === 1 ? u : c.r === 2 ? v : c.r === 3 ? 1 - u : 0);
/** Höhe des Bodens an einer Stelle des Felds (u, v in 0..1); Rampen steigen um einen Meter. */
export const cellHeight = (c, u, v) => (c.l ? c.h + LIQUIDS[c.l].bed : slope(c, u, v));
export function heightAt(f, x, z) { const i = cellAt(x), j = cellAt(z), c = f.cells.get(key(i, j)); return c ? cellHeight(c, x / CELL - i, z / CELL - j) : 0; }
const ENDS = [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[0, 1], [1, 1]], [[0, 0], [0, 1]]];
/** Höhen eines Felds an den beiden Enden seiner Kante d (in Laufrichtung +x bzw. +z). */
export const rim = (c, d) => ENDS[d].map(([u, v]) => slope(c, u, v));

/** Was steht auf der Kante? Eingetragen, sonst am Rand die Wand (oder nichts, wenn die Ebene offene Ränder hat). */
export function edgeOf(f, k) {
  const e = f.edges.get(k), n = edgeInfo(k), a = f.cells.get(key(...n.a)), b = f.cells.get(key(...n.b));
  if (!a && !b) return null;
  if (e) return { ...e, key: k, info: n, a, b, outer: !a || !b };
  if ((a && b) || f.set.rim === 'offen') return null;
  return { k: 'wall', key: k, info: n, a, b, outer: true, auto: true };
}

export function bounds(f) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, h0 = 1e9, h1 = -1e9;
  for (const c of f.cells.values()) { x0 = Math.min(x0, c.i); x1 = Math.max(x1, c.i + 1); z0 = Math.min(z0, c.j); z1 = Math.max(z1, c.j + 1); h0 = Math.min(h0, c.h); h1 = Math.max(h1, c.h + (c.r >= 0 ? 1 : 0)); }
  if (x0 > x1) return { x0: -4, z0: -4, x1: 4, z1: 4, h0: 0, h1: 0 };
  return { x0: x0 * CELL, z0: z0 * CELL, x1: x1 * CELL, z1: z1 * CELL, h0, h1 };
}

/** Zusammenhängender Bereich ab einem Feld; `through(kante, von, nach, richtung)` sagt, welche Kanten man überschreitet. */
export function flood(f, i, j, through) {
  const out = new Map(), s = f.cells.get(key(i, j)), q = s ? [s] : [];
  if (s) out.set(key(i, j), s);
  while (q.length) {
    const c = q.pop();
    for (let d = 0; d < 4; d++) {
      const n = f.cells.get(key(c.i + DIR[d][0], c.j + DIR[d][1])); if (!n || out.has(key(n.i, n.j))) continue;
      if (!through(f.edges.get(edgeKey(c.i, c.j, d)), c, n, d)) continue;
      out.set(key(n.i, n.j), n); q.push(n);
    }
  }
  return out;
}
/** Der Raum um ein Feld: bis zu Wänden, Türen und Durchgängen. */
export const roomOf = (f, i, j) => flood(f, i, j, (e) => !e || e.k === 'open' || e.k === 'low' || e.k === 'rail');

// ------------------------------------------------------------------------------------------------ Datei
/** Felder in Zeilen zusammenfassen: gleiche Nachbarn werden ein Lauf "i j länge h f l r". */
function packCells(cells) {
  const L = [...cells.values()].sort((a, b) => a.j - b.j || a.i - b.i), out = []; let r = null;
  for (const c of L) {
    if (r && r.j === c.j && r.i + r.n === c.i && r.h === c.h && r.f === c.f && r.l === c.l && r.r === c.r) { r.n++; continue; }
    out.push(r = { ...c, n: 1 });
  }
  return out.map((q) => `${q.i} ${q.j} ${q.n} ${q.h} ${q.f || '-'} ${q.l || '-'} ${q.r}`).join(';');
}
function unpackCells(s) {
  const m = new Map();
  for (const t of String(s || '').split(';')) {
    if (!t) continue; const [i, j, n, h, fl, l, r] = t.split(' ');
    for (let k = 0; k < Math.min(+n, 4000); k++) m.set(key(+i + k, +j), { i: +i + k, j: +j, h: +h || 0, f: fl === '-' ? '' : fl, l: LIQUIDS[l] ? l : '', r: r === undefined ? -1 : +r });
  }
  return m;
}
const round = (t) => { const o = {}; for (const k in t) { const v = t[k]; o[k] = typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v; } return o; };
export const packFloor = (f) => ({ id: f.id, name: f.name, theme: f.theme, set: f.set, cells: packCells(f.cells), edges: Object.fromEntries(f.edges), things: f.things.map(round) });
export const openFloor = (f) => ({
  id: f.id || newId(), name: f.name || 'Ebene', theme: f.theme || 'gruft', set: { ...f.set }, cells: unpackCells(f.cells), edges: new Map(Object.entries(f.edges || {}).filter(([, e]) => EDGES[e?.k])),
  things: (f.things || []).filter((t) => t && t.t && Number.isFinite(t.x) && Number.isFinite(t.z)).map((t) => ({ y: 0, rot: 0, ...t, id: t.id || newId() })),
});
export const pack = (d) => JSON.parse(JSON.stringify({ ...d, v: V, floors: d.floors.map(packFloor) }));
export function open(raw) {
  if (!raw || !Array.isArray(raw.floors)) throw new Error('Das ist keine Dungeon-Datei von Emberwild.');
  const floors = JSON.parse(JSON.stringify(raw.floors)).map(openFloor);
  if (!floors.length) floors.push(newFloor('gruft', 'Eingang'));
  return { ...base(), ...JSON.parse(JSON.stringify({ ...raw, floors: undefined })), floors };
}
