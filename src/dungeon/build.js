// Baumeister: macht aus einer Ebene (doc.js) Netze, Lichter und das Laufgitter. Spiel und Editor benutzen dieselbe Klasse.
// Gebaut wird in Blöcken von 8 × 8 Feldern; der Editor baut nach einer Änderung nur die betroffenen Blöcke neu.
//   const s = new Stage(floor); await s.load(); s.buildAll(); s.makeNav(); …  s.view(dirX, dirZ, iso) je Bild
import * as THREE from 'three';
import { G } from '../core/G.js';
import { NavGrid, SURFACES } from '../world/nav.js';
import { CELL, DIR, EDGES, LIQUIDS, key, cellAt, mid, edgeKey, edgeOf, rim, bounds, flood, heightAt } from './doc.js';
import { Sinks, hash } from './mesh.js';
import { Pen, wall, wall2, post, floor as drawFloor, ramp, ceiling, frame, leaf, rail, cracks, lin, mul, HEAD, OPEN } from './forge.js';
import { material, liquid, sealMaterial, LIQUID_TIME } from './materials.js';
import { theme, floorStyle, wallStyle, ceilingStyle, plain, palette } from './themes/index.js';
import { needPieces, getPiece, drawPiece, LAMPS, lampPiece } from './pieces.js';

export const CHUNK = 8;
const ROT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2], LOW = 1.05;
const WALLISH = new Set(['wall', 'arch', 'door', 'gate', 'seal', 'secret', 'cracked', 'illusion', 'window']);
const roomEdge = (e) => !e || e.k === 'open' || e.k === 'low' || e.k === 'rail';
const N = DIR.map(([x, z]) => [x, z]);
const _v = new THREE.Vector3();

export class Stage {
  /** o.editor: ohne Gitter, versteckte Kanten bleiben erkennbar */
  constructor(floor, o = {}) {
    this.full = this.f = floor; this.o = o; this.opened = new Map(); this.group = new THREE.Group(); this.group.name = 'dungeon'; this.group.matrixAutoUpdate = false; this.chunks = new Map(); this.dyn = new Map(); this.ceil = new Map(); this.mask = -1; this.nav = null;
    this.retheme();
  }
  /** Verborgene Felder (hinter Geheimtüren) weder zeichnen noch beleuchten; erst reveal() zeigt sie. */
  hide(keys) {
    const F = this.full; if (!keys?.size) { this.f = F; return; }
    const seen = (t) => { const k = key(cellAt(t.x), cellAt(t.z)); return !keys.has(k) && F.cells.has(k); };
    this.f = { ...F, cells: new Map([...F.cells].filter(([k]) => !keys.has(k))), things: F.things.filter(seen) };
  }
  reveal(keys) {
    const F = this.full, f = this.f; if (f === F) return 0;
    for (const k of keys) if (F.cells.has(k)) f.cells.set(k, F.cells.get(k));
    f.things = F.things.filter((t) => { const k = key(cellAt(t.x), cellAt(t.z)); return f.cells.has(k) || !F.cells.has(k); });
    const n = this.touch(keys); const old = this.nav; if (old) { this.makeNav(); this.nav.finalize(); this.nav = Object.assign(old, this.nav); G.events?.emit?.('nav:changed'); } return n;
  }
  retheme() { this.t = theme(this.f.theme); this.sealed = this.t.ceiling && this.f.set.ceiling !== false; this.H = this.f.set.height || this.t.height; this.open = (this.f.set.rim || this.t.rim) === 'offen'; this.outside = !this.sealed && !this.open && this.f.set.outside !== false; }
  palette() { return palette(this.t, this.f.set.look); }
  floorId(c) { return c.f || this.f.set.floor || ''; }
  edge(k) { const e = edgeOf(this.f, k); return e?.auto && this.open ? null : e; }

  // ---------------------------------------------------------------------------------------------- Vorbereitung
  /** Alle Teile laden, die diese Ebene braucht. */
  async load() {
    const ids = new Set(), st = (s) => s?.spec.t === 'glb' && s.spec.ids.forEach(([id]) => ids.add(id)), f = this.f;
    st(floorStyle(this.t, f.set.floor)); st(wallStyle(this.t, f.set.wall)); this.t.niches.forEach((n) => st(wallStyle(this.t, n)));
    for (const c of f.cells.values()) if (c.f) st(floorStyle(this.t, c.f));
    for (const e of f.edges.values()) if (e.s) st(wallStyle(this.t, e.s));
    for (const t of f.things) { if (t.t === 'deco') ids.add(t.piece); if (t.t === 'light') { const p = lampPiece(t.look || this.t.light.look, t.color); if (p) ids.add(p); } if (t.piece) ids.add(t.piece); }
    await needPieces(ids);
  }
  /** Raumhöhen: jeder zusammenhängende Raum bekommt eine Decke über seinem höchsten Feld. → geänderte Felder */
  ceilings() {
    const next = new Map(), f = this.f;
    for (const [k, c] of f.cells) {
      if (next.has(k)) continue; const room = flood(f, c.i, c.j, roomEdge); let top = -1e9;
      for (const r of room.values()) top = Math.max(top, r.h + (r.r >= 0 ? 1 : 0)); top += this.H; for (const q of room.keys()) next.set(q, top);
    }
    const ch = []; for (const [k, v] of next) if (this.ceil.get(k) !== v) ch.push(k); this.ceil = next; return ch;
  }

  // ---------------------------------------------------------------------------------------------- Blöcke
  static chunkOf(i, j) { return `${Math.floor(i / CHUNK)},${Math.floor(j / CHUNK)}`; }
  allChunks() { const s = new Set(); for (const c of this.f.cells.values()) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s.add(Stage.chunkOf(c.i + a, c.j + b)); for (const t of this.f.things) s.add(Stage.chunkOf(cellAt(t.x), cellAt(t.z))); return s; }
  async buildAll(progress) {
    this.ceilings(); for (const k of [...this.chunks.keys()]) this._drop(k); for (const k of [...this.dyn.keys()]) this._dropDyn(k);
    const all = [...this.allChunks()]; let t0 = performance.now();
    for (let n = 0; n < all.length; n++) { this.buildChunk(all[n]); if (progress && performance.now() - t0 > 40) { await progress(n / all.length); t0 = performance.now(); } }
    this.outskirts(); this._last = null; return this;
  }
  /** Nach einer Änderung: Felder (als "i,j") und einzelne Orte; baut alles Betroffene neu. */
  touch(cells, spots = []) {
    const s = new Set(), add = (i, j) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s.add(Stage.chunkOf(i + a, j + b)); };
    for (const k of cells) add(...k.split(',').map(Number));
    if (cells.size ?? cells.length) for (const k of this.ceilings()) add(...k.split(',').map(Number));
    for (const t of spots) s.add(Stage.chunkOf(cellAt(t.x), cellAt(t.z)));
    for (const k of s) this.buildChunk(k);
    if (cells.size ?? cells.length) this.outskirts(); this._last = null; return s.size;
  }
  _drop(k) { const c = this.chunks.get(k); if (!c) return; this.group.remove(c.group); for (const m of c.group.children) m.geometry.dispose(); this.chunks.delete(k); }
  _dropDyn(k) { const d = this.dyn.get(k); if (!d) return; this.group.remove(d.group); d.group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); if (m.userData.own) m.material.dispose(); } }); this.dyn.delete(k); }

  buildChunk(k) {
    this._drop(k); const [cx, cz] = k.split(',').map(Number), S = new Sinks(), f = this.f, lights = [], flames = [];
    this._L = lights; this._F = flames; const lava = [0, 0, 0, 0];
    for (let j = cz * CHUNK; j < (cz + 1) * CHUNK; j++) for (let i = cx * CHUNK; i < (cx + 1) * CHUNK; i++) {
      const c = f.cells.get(key(i, j)); if (c) { this._cell(S, c); if (c.l && LIQUIDS[c.l].look === 'lava') { lava[0] += mid(i); lava[1] += mid(j); lava[2] += c.h; lava[3]++; } }
      for (const o of ['h', 'v']) { const ek = `${i},${j},${o}`; this._dropDyn(ek); const n = o === 'h' ? f.cells.get(key(i, j - 1)) : f.cells.get(key(i - 1, j)); if (c || n) this._edge(S, ek, n, c); }
      this._post(S, i, j);
    }
    if (lava[3] > 1) { const n = lava[3]; lights.push({ x: lava[0] / n, y: lava[2] / n + 1.2, z: lava[1] / n, color: '#ff5a1a', intensity: Math.min(34, 12 + n), distance: 14, flicker: 0.1, priority: 1 }); }
    for (const t of f.things) { if (cellAt(t.x) < cx * CHUNK || cellAt(t.x) >= (cx + 1) * CHUNK || cellAt(t.z) < cz * CHUNK || cellAt(t.z) >= (cz + 1) * CHUNK) continue; this._thing(S, t); }
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.name = 'block ' + k;
    for (const m of S.meshes()) { const l = m.userData.layer; m.castShadow = l !== 'floor' && l !== 'ceil' && l !== 'liquid'; m.receiveShadow = l !== 'liquid'; if (l === 'liquid') m.renderOrder = 1; g.add(m); }
    if (!g.children.length && !lights.length) return; this.group.add(g); this.chunks.set(k, { group: g, lights, flames });
  }
  _pen(S, layer, m, x, y, z, rot) { return new Pen(S.get(layer, material(m)), x, y, z, rot); }
  _tone(sink, from, fn) { for (let n = from; n < sink.n; n++) { const k = fn(sink.pos[n * 3 + 1]); for (let q = 0; q < 3; q++) sink.col[n * 3 + q] *= k; } }

  _cell(S, c) {
    const x = mid(c.i), z = mid(c.j), q = c.l ? LIQUIDS[c.l] : null, st = floorStyle(this.t, this.floorId(c)), f = this.f;
    const same = (d) => { const n = f.cells.get(key(c.i + DIR[d][0], c.j + DIR[d][1])); return n && n.h === c.h && n.l === c.l && this.floorId(n) === this.floorId(c); };
    if (c.r >= 0 && !q) { const p = plain(st); ramp(this._pen(S, 'floor', p.m, x, c.h, z, -c.r * Math.PI / 2), p.spec); }
    else if (!q || (q.walk && c.l !== 'glut')) {
      const y = c.h + (q ? q.bed : 0), sink = S.get('floor', material(st.m));
      if (st.spec.t === 'glb') { const ids = st.spec.ids, sum = ids.reduce((a, b) => a + b[1], 0); let r = hash(c.i, 11, c.j) * sum, id = ids[0][0]; for (const [n, w] of ids) { if ((r -= w) <= 0) { id = n; break; } } if (!drawPiece(S, id, x, y, z, Math.floor(hash(c.i, 12, c.j) * 4) * Math.PI / 2, 1, { layer: 'floor', tint: q ? [0.55, 0.6, 0.6] : null })) drawFloor(new Pen(sink, x, y, z), plain(st).spec, same); }
      else { const n0 = sink.n; drawFloor(new Pen(sink, x, y, z), st.spec, same); if (q) this._tone(sink, n0, () => 0.6); }
    } else if (c.l === 'tief') { const p = this._pen(S, 'floor', 'stone', x, c.h + q.bed, z, 0), k = mul(lin(plain(st).spec.c[0]), 0.16); p.quad([-1, 0, 1], [1, 0, 1], [1, 0, -1], [-1, 0, -1], k); }
    if (q && q.look) { const s = S.get('liquid', liquid(q.look, this.t.liquids[c.l] || (q.look === 'wasser' ? this.t.liquids.wasser : {}))), y = c.h + q.top; new Pen(s, x, y, z).quad([-1, 0, 1], [1, 0, 1], [1, 0, -1], [-1, 0, -1], [1, 1, 1]); }
    if (this.sealed) { const cs = ceilingStyle(this.t), top = this.ceil.get(key(c.i, c.j)) ?? c.h + this.H; ceiling(this._pen(S, 'ceil', cs.m, x, top, z, 0), cs.spec); }
  }
  /** Höhen eines Felds an der Kante d, mit Flüssigkeitsbett. */
  _rim(c, d) { if (!c) return null; if (c.l) { const b = c.h + (c.l === 'glut' ? -0.04 : LIQUIDS[c.l].bed); return [b, b]; } return rim(c, d); }
  _style(e, i, j) {
    const id = e.s || this.f.set.wall || '';
    if (!e.s && e.auto && this.t.niche && hash(i, 21, j) < this.t.niche && ((i + j) & 1)) return wallStyle(this.t, this.t.niches[Math.floor(hash(i, 22, j) * this.t.niches.length)]);
    return wallStyle(this.t, id);
  }
  _wallFace(S, layer, st, x, y, z, rot, h, two, o) {
    if (st.spec.t === 'glb' && h > 2.4 && !o?.plain) { const id = st.spec.ids[0][0], p = getPiece(id); if (p) { drawPiece(S, id, x, y, z, rot, 1, { layer, sy: h / 4 }); for (const l of p.lights) { const c = Math.cos(rot), s = Math.sin(rot), lx = x + l.p[0] * c + l.p[2] * s, lz = z - l.p[0] * s + l.p[2] * c; this._F.push({ x: lx, y: y + l.p[1] * h / 4, z: lz, scale: 0.2 }); } if (p.lights.length) this._L.push({ x: x + Math.sin(rot) * 0.5, y: y + 1.9, z: z + Math.cos(rot) * 0.5, color: this.t.light.color, intensity: 11, distance: 8, flicker: 0.3, priority: 0.7 }); return; } }
    const q = plain(st), p = this._pen(S, layer, q.m, x, y, z, rot); (two ? wall2 : wall)(p, q.spec, 0, h, o);
    if (q.spec.glow && q.spec.vein && hash(x, 5, z) < 0.1) this._L.push({ x: x + Math.sin(rot) * 0.9, y: y + 1.5, z: z + Math.cos(rot) * 0.9, color: q.spec.glow, intensity: 8, distance: 7, flicker: 0.05, priority: 0.5 });
  }
  _edge(S, k, a, b) {
    const e = this.edge(k), [i, j, o] = k.split(','), h = o === 'h', x = h ? mid(+i) : +i * CELL, z = h ? +j * CELL : mid(+j), da = h ? 2 : 1, db = h ? 0 : 3;   // da: Kante von a aus gesehen
    const ra = this._rim(a, da), rb = this._rim(b, db), fa = ROT[db], fb = ROT[da];                                                                              // fa: Fläche, die zu a zeigt
    const rs = this.t.riser ? { spec: this.t.riser, m: this.t.riser.m || 'stone' } : plain(wallStyle(this.t, this.f.set.wall));
    const cliff = (lo, hi, rot, deep) => { const p = this._pen(S, 'cliff', rs.m, x, lo, z, rot), sink = p.k, n0 = sink.n; wall(p, rs.spec, 0, hi - lo, { whole: true }); if (deep) this._tone(sink, n0, (y) => Math.max(0, Math.min(1, 1 - (hi - y) / (hi - lo))) ** 1.4); };
    if (ra && rb) {
      const ma = (ra[0] + ra[1]) / 2, mb = (rb[0] + rb[1]) / 2, up = ma > mb ? ra : rb, dn = ma > mb ? rb : ra, lowCell = ma > mb ? b : a;
      if (Math.abs(ma - mb) > 0.02 && up[0] === up[1]) { const lo = Math.min(...dn), hi = up[0]; if (hi - lo > 0.05) cliff(lo, hi, ma > mb ? fb : fa, lowCell.l === 'abgrund' || lowCell.l === 'tief'); }
    } else if (!e && this.open) { const r = ra || rb; cliff(Math.min(...r) - 4, Math.max(...r), ra ? fb : fa, true); }
    if (!e || e.k === 'open') return;
    const tall = (c) => this.ceil.get(key(c.i, c.j)) ?? c.h + this.H, st = this._style(e, +i, +j), pl = plain(st), E = EDGES[e.k], base = Math.max(ra ? Math.max(...ra) : -1e9, rb ? Math.max(...rb) : -1e9), hl = a && a.l ? (b ? Math.max(a.h, b.h) : a.h) : base, y = b && b.l && a ? Math.max(hl, a.h) : hl;
    if (e.k === 'low' || e.k === 'rail') { if (e.k === 'low') { const p = this._pen(S, 'edge', pl.m, x, y, z, h ? 0 : Math.PI / 2); wall2(p, pl.spec, 0, LOW, { whole: true }); } else rail(this._pen(S, 'edge', pl.spec.t === 'panel' || pl.spec.t === 'basalt' ? 'metal' : 'wood', x, y, z, h ? 0 : Math.PI / 2), pl.spec, this.t.leaf); return; }
    const inner = a && b, top = Math.max(a ? tall(a) : -1e9, b ? tall(b) : -1e9);
    const sides = (SS, from = null, glb = true, full = true) => {     // beide Ansichten einer Wand: hoch und (für die Übersicht) niedrig
      const draw = (c, r, rot, d) => {
        const y0 = from ?? Math.min(...r), y1 = tall(c), lay = inner ? 'tb' : 't' + d, lo = inner ? 'lb' : 'l' + d, two = !inner && this.outside;
        if (y1 - y0 > 0.1) this._wallFace(SS, lay, st, x, y0, z, rot, y1 - y0, two, { plain: !glb || from != null });
        if (full) this._wallFace(SS, lo, pl, x, y0, z, rot, LOW, two, { plain: true, whole: true });
      };
      if (inner && st.spec.t === 'glb' && glb && from == null && Math.abs(Math.min(...ra) - Math.min(...rb)) < 0.3) { this._wallFace(SS, 'tb', st, x, Math.min(...ra), z, h ? 0 : Math.PI / 2, Math.max(tall(a), tall(b)) - Math.min(...ra), false); const p = this._pen(SS, 'lb', pl.m, x, Math.min(...ra, ...rb), z, h ? 0 : Math.PI / 2); wall2(p, pl.spec, 0, LOW, { whole: true }); return; }
      if (a) draw(a, ra, fa, db); if (b) draw(b, rb, fb, da);
    };
    if (e.k === 'wall') { sides(S); return; }
    if (E.frame) {
      const room = top - y, fs = this.t.frame ? { spec: this.t.frame, m: this.t.frame.m || 'stone' } : pl, p = this._pen(S, 'edge', fs.m, x, y, z, h ? 0 : Math.PI / 2);
      frame(p, fs.spec, room, { arch: e.k === 'arch' || e.arch });
      if (room > HEAD + 0.4) sides(S, y + HEAD + 0.3, false, false);
      if (e.k === 'window') { const q = this._pen(S, 'edge', pl.m, x, y, z, h ? 0 : Math.PI / 2); wall2(q, pl.spec, 0, 1, { whole: true, half: OPEN }); leaf(this._pen(S, 'edge', 'metal', x, y, z, h ? 0 : Math.PI / 2), 'bars', this.t.leaf); }
      if (ra && rb && Math.abs(Math.min(...ra) - Math.min(...rb)) > 0.02) { /* Stufe unter der Tür: die Klippe oben zeigt sie schon */ }
      if (e.k === 'arch' || e.k === 'window') return;
    }
    this._leaf(k, e, { x, y, z, rot: h ? 0 : Math.PI / 2, sides, pl, top });
  }

  // ---------------------------------------------------------------------------------------------- Bewegliches
  _leaf(k, e, q) {
    const g = new THREE.Group(), d = { key: k, e, group: g, at: 0, to: 0, speed: 1, x: q.x, y: q.y, z: q.z, rot: q.rot, kind: EDGES[e.k].leaf, info: e.info, height: q.top - q.y }, S = new Sinks();
    const keepL = this._L, keepF = this._F; this._L = []; this._F = [];
    if (d.kind === 'door') { const L = { ...this.t.leaf, ...(e.door ? { door: e.door, c: undefined } : {}) }; d.style = L.door; leaf(new Pen(S.get('edge', material(L.door === 'holz' ? 'wood' : L.door === 'eis' ? 'ice' : L.door === 'stein' ? 'stone' : 'metal')), 0, 0, 0), 'door', L); d.swing = L.door === 'holz' || L.door === 'eisen'; }
    else if (d.kind === 'bars') leaf(new Pen(S.get('edge', material('metal')), 0, 0, 0), 'bars', this.t.leaf);
    else if (d.kind === 'seal') { const m = new THREE.Mesh(new THREE.PlaneGeometry(OPEN * 2, HEAD), sealMaterial(e.color || this.t.leaf.glow || this.t.light.color).clone()); m.material.uniforms.uT = LIQUID_TIME; m.userData.own = true; m.position.y = HEAD / 2; m.name = 'dgn|edge'; m.userData.layer = 'edge'; m.renderOrder = 2; g.add(m); d.seal = m; }
    else { q.sides(S); if (d.kind === 'cracked') for (const lay of ['tb', 'lb']) { const p = new Pen(S.get(lay, material('stone')), q.x, q.y, q.z, q.rot); for (const t of [p, p.turn(Math.PI)]) cracks(t, lay === 'tb' ? 3 : 1.6); } d.solid = true; }
    this._L = keepL; this._F = keepF;
    for (const m of S.meshes()) { m.castShadow = m.receiveShadow = true; g.add(m); }
    if (!d.solid) { g.position.set(q.x, q.y, q.z); g.rotation.y = q.rot; if (d.swing) { for (const m of g.children) { m.position.x = OPEN; m.updateMatrix(); } const c = Math.cos(q.rot), s = Math.sin(q.rot); g.position.x -= OPEN * c; g.position.z += OPEN * s; } }
    d.home = g.position.clone(); g.name = 'kante ' + k; this.group.add(g); this.dyn.set(k, d); this._last = null;
    const was = this.opened.get(k); if (was) { d.at = d.to = 1; d.side = was; this._pose(d); }
  }
  isOpen(k) { const d = this.dyn.get(k); return !d || d.to === 1; }
  /** Tür, Gitter, Siegel, Geheimtür … öffnen oder schließen; side: wohin der Flügel schwingt (±1). */
  setOpen(k, on, o = {}) {
    const d = this.dyn.get(k); if (!d || d.to === (on ? 1 : 0)) return false; d.to = on ? 1 : 0; if (o.side) d.side = o.side; if (on) this.opened.set(k, d.side || 1); else this.opened.delete(k); if (o.instant) { d.at = d.to; this._pose(d); }
    d.speed = d.kind === 'door' ? 1.9 : d.kind === 'bars' ? (on ? 0.75 : 2.6) : d.kind === 'seal' ? 1.4 : d.kind === 'wall' ? 0.55 : 6;
    if (this.nav && !EDGES[d.e.k].pass) { if (on) { const box = this.nav.forgetOps(k); if (box) this.nav.redraw(box); } else this._blockDyn(d); this._overAt(k, on); this.nav.finalize(); G.events?.emit?.('nav:changed'); }
    return true;
  }
  _pose(d) {
    const g = d.group, t = d.at, e = t * t * (3 - 2 * t); g.visible = !(t >= 1 && (d.kind !== 'door' || !d.swing));
    if (d.kind === 'door' && d.swing) g.rotation.y = d.rot + e * 1.75 * (d.side || 1);
    else if (d.kind === 'door') g.position.y = d.home.y - e * (HEAD + 0.1);
    else if (d.kind === 'bars') g.position.y = d.home.y + e * (HEAD - 0.1);
    else if (d.kind === 'seal') { d.seal.material.uniforms.uK.value = 1 - e; }
    else if (d.kind === 'wall') g.position.y = d.home.y - e * (d.height + 0.1);
  }

  _thing(S, t) {
    const y = this.heightAt(t.x, t.z) + (t.y || 0), room = (this.ceil.get(key(cellAt(t.x), cellAt(t.z))) ?? this.H) - this.heightAt(t.x, t.z);
    let id = null, s = t.s || 1, yy = y, rot = t.rot || 0, x = t.x, z = t.z;
    if (t.t === 'deco') id = t.piece;
    else if (t.t === 'light') { const L = LAMPS[t.look] || LAMPS[this.t.light.look]; id = lampPiece(t.look || this.t.light.look, t.color || this.t.light.color); if (L.wall) yy += L.y; }
    else return;
    const p = id && getPiece(id); if (id && !p) return;
    if (p?.top) { const up = /chain_hanging|cage_hanging/.test(id) ? 6 : p.forge ? 0 : p.box.max.y; yy = y + room - up * s; }
    if (p) { drawPiece(S, id, x, yy, z, rot, s, { theme: this.t, cut: p.size[1] * s > 2.2, room }); }
    const c = Math.cos(rot), n = Math.sin(rot), at = (q) => [x + (q[0] * c + q[2] * n) * s, yy + q[1] * s, z + (-q[0] * n + q[2] * c) * s];
    if (p) for (const F of p.flames) { const [a, b, d] = at(F.p); this._F.push({ x: a, y: b, z: d, scale: F.s * s }); }
    if (t.t === 'light') { const q = at(p?.lights[0]?.p || [0, 0, 0]), k = t.power ?? 1; if (p && !p.flames.length && !p.lights.length && LAMPS[t.look]?.top) q[1] -= 0.6; this._L.push({ x: q[0] + (LAMPS[t.look || this.t.light.look]?.wall ? n * 0.25 : 0), y: q[1] + 0.25, z: q[2] + (LAMPS[t.look || this.t.light.look]?.wall ? c * 0.25 : 0), color: t.color || this.t.light.color, intensity: 15 * k, distance: t.reach || 10, flicker: t.flicker ?? 0.28, priority: 1, castShadow: false }); }
    else if (p) for (const l of p.lights) { const q = at(l.p); this._L.push({ x: q[0], y: q[1] + 0.2, z: q[2], color: l.color, intensity: 13 * l.k, distance: l.d || 7, flicker: 0.25, priority: 0.7 }); }
  }
  /** Pfosten: wo Wände abbiegen, enden oder sich treffen. */
  _post(S, i, j) {
    const ks = [`${i - 1},${j},h`, `${i},${j},h`, `${i},${j - 1},v`, `${i},${j},v`], E = ks.map((k) => this.edge(k)), W = E.map((e) => e && WALLISH.has(e.k)), L = E.map((e) => e && e.k === 'low'), n = W.filter(Boolean).length, l = L.filter(Boolean).length; if (!n && !l) return;
    const turns = (A) => !((A[0] && A[1] && !A[2] && !A[3]) || (A[2] && A[3] && !A[0] && !A[1]));
    const cells = [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]].map(([a, b]) => this.f.cells.get(key(a, b))).filter(Boolean); if (!cells.length) return;
    const lo = Math.min(...cells.map((c) => c.h + (c.l && c.l !== 'abgrund' ? LIQUIDS[c.l].bed : 0))), hi = Math.max(...cells.map((c) => c.h + (c.r >= 0 ? 1 : 0))), top = Math.max(...cells.map((c) => this.ceil.get(key(c.i, c.j)) ?? c.h + this.H));
    const e = E.find((q) => q && WALLISH.has(q.k)) || E.find((q) => q), st = plain(wallStyle(this.t, e.s || this.f.set.wall)), x = i * CELL, z = j * CELL;
    if (!n) { if (turns(L)) post(this._pen(S, 'edge', st.m, x, lo, z, 0), st.spec, hi - lo + LOW + 0.12, 0.28); return; }
    if (!turns(W) && new Set(cells.map((c) => c.h)).size === 1 && E.filter((q, k) => W[k]).every((q) => (q.s || '') === (e.s || ''))) return;
    if (st.spec.broken && n < 2) return;
    let mask = 0; E.forEach((q, k) => { if (!W[k]) return; if (q.a && q.b) mask |= 16; else { const h = k < 2; mask |= 1 << (h ? (q.b ? 2 : 0) : (q.b ? 1 : 3)); } });
    const h = (top - lo) * (st.spec.broken ? 0.8 : 1);
    post(this._pen(S, 'P' + mask, st.m, x, lo, z, 0), st.spec, h, st.spec.t === 'rock' ? 0.34 : 0.36); post(this._pen(S, 'Q' + mask, st.m, x, lo, z, 0), st.spec, hi - lo + LOW + 0.1, st.spec.t === 'rock' ? 0.3 : 0.36);
  }
  /** Gelände rings um Ebenen unter freiem Himmel. */
  outskirts() {
    if (this.outer) { this.group.remove(this.outer); this.outer.geometry.dispose(); this.outer = null; } if (!this.outside) return;
    const seen = new Map(), f = this.f, S = new Sinks(); let ring = [...f.cells.values()].map((c) => [c.i, c.j, c.h]);
    for (let n = 0; n < 9; n++) { const next = []; for (const [i, j, h] of ring) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (f.cells.has(k) || seen.has(k)) continue; seen.set(k, [i + a, j + b, h]); next.push([i + a, j + b, h]); } ring = next; if (seen.size > 9000) break; }
    const fs = plain(floorStyle(this.t, this.t.outer || 'erde')).spec, A = lin(fs.c[0]), B = lin(fs.c[1]), s = S.get('floor', material('stone')), p = new Pen(s, 0, 0, 0);
    const y = (i, j) => { let m = 0, n = 0; for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const c = seen.get(key(i + a, j + b)), q = f.cells.get(key(i + a, j + b)); if (q) return q.h - 0.12; if (c) { m += c[2]; n++; } } return (n ? m / n : 0) - 0.12 + (hash(i, 31, j) - 0.4) * 0.5; };
    const col = (i, j) => { const k = hash(i, 32, j); return mul([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k], 0.7 + 0.4 * hash(i, 33, j)); };
    for (const [i, j] of seen.values()) p.quad([i * 2, y(i, j + 1), j * 2 + 2], [i * 2 + 2, y(i + 1, j + 1), j * 2 + 2], [i * 2 + 2, y(i + 1, j), j * 2], [i * 2, y(i, j), j * 2], [col(i, j + 1), col(i + 1, j + 1), col(i + 1, j), col(i, j)]);
    for (const m of S.meshes()) { m.receiveShadow = true; this.outer = m; this.group.add(m); }
  }

  // ---------------------------------------------------------------------------------------------- Laufgitter und Höhen
  heightAt(x, z) { return heightAt(this.full, x, z); }
  surfaceAt(x, z) { const c = this.f.cells.get(key(cellAt(x), cellAt(z))); if (!c) return this.t.surface; if (c.l && LIQUIDS[c.l].surface) return LIQUIDS[c.l].surface; return floorStyle(this.t, this.floorId(c)).surface || this.t.surface; }
  liquidAt(x, z) { return this.f.cells.get(key(cellAt(x), cellAt(z)))?.l || ''; }
  _blockDyn(d) { const n = d.info; this.nav.owner = d.key; if (n.h) this.nav.blockBox(d.x, d.z + 0.25, 0.999, 0.25, 0); else this.nav.blockBox(d.x + 0.25, d.z, 0.25, 0.999, 0); this.nav.owner = null; }
  _overAt(k, v) { const d = this.dyn.get(k); if (d?.e.k === 'gate') this._mark(d.info, v ? 1 : 1); }
  _mark(n, v, low = 0) { const nav = this.nav, x0 = n.h ? n.x - 1 : n.x + (low < 0 ? -0.5 : 0), z0 = n.h ? n.z + (low < 0 ? -0.5 : 0) : n.z - 1; for (let a = 0; a < 4; a++) { const q = nav.idx(x0 + (n.h ? a * 0.5 + 0.25 : 0.25), z0 + (n.h ? 0.25 : a * 0.5 + 0.25)); if (q >= 0) nav.over[q] = v; } }
  makeNav() {
    const f = this.full, B = bounds(f), nav = this.nav = new NavGrid({ minX: B.x0 - 1, minZ: B.z0 - 1, maxX: B.x1 + 1, maxZ: B.z1 + 1, cell: 0.5, walkable: false }), e = 0.01;
    nav.over = new Uint8Array(nav.N); nav.ground = (x, z) => heightAt(f, x, z); nav.flyOver = (x, z) => { const q = nav.idx(x, z); return q >= 0 && nav.over[q] === 1; };
    const row = (n, low) => { const s = low < 0 ? -0.5 : 0; if (n.h) nav.fillRect(n.x - 1 + e, n.z + s + e, n.x + 1 - e, n.z + s + 0.5 - e, 0); else nav.fillRect(n.x + s + e, n.z - 1 + e, n.x + s + 0.5 - e, n.z + 1 - e, 0); };
    for (const c of f.cells.values()) {
      const x = c.i * CELL, z = c.j * CELL, ok = !c.l || LIQUIDS[c.l].walk; if (ok) nav.fillRect(x + e, z + e, x + CELL - e, z + CELL - e, 1);
      const s = Math.max(0, SURFACES.indexOf(this.surfaceAt(x + 1, z + 1)));
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const q = nav.idx(x + a * 0.5 + 0.25, z + b * 0.5 + 0.25); nav.surface[q] = s; if (!ok) nav.over[q] = 1; }
    }
    const done = new Set();
    for (const c of f.cells.values()) for (let d = 0; d < 4; d++) {
      const k = edgeKey(c.i, c.j, d); if (done.has(k)) continue; done.add(k);
      const n = f.cells.get(key(c.i + DIR[d][0], c.j + DIR[d][1])), E = (edgeOf(f, k) || null); if (!n) continue;
      const A = d === 1 || d === 2 ? c : n, Bc = A === c ? n : c, h = d === 0 || d === 2, ra = rim(A, h ? 2 : 1), rb = rim(Bc, h ? 0 : 3), diff = Math.max(Math.abs(ra[0] - rb[0]), Math.abs(ra[1] - rb[1]));
      const info = E?.info || { h, x: h ? mid(c.i) : (d === 1 ? c.i + 1 : c.i) * CELL, z: h ? (d === 2 ? c.j + 1 : c.j) * CELL : mid(c.j) };
      if (diff > 0.4) { const aLow = ra[0] + ra[1] < rb[0] + rb[1]; row(info, aLow ? -1 : 1); this._mark(info, E && !EDGES[E.k].over && !EDGES[E.k].pass ? 0 : 1, aLow ? -1 : 1); if (!E || EDGES[E.k].pass || EDGES[E.k].over) continue; }
      if (!E || EDGES[E.k].pass) continue; if (this.dyn.has(k) || this.opened.has(k)) continue;
      row(info, 1); if (EDGES[E.k].over || E.k === 'window') this._mark(info, 1, 1);
    }
    nav.startJournal();
    for (const d of this.dyn.values()) if (!EDGES[d.e.k].pass && d.to === 0) { this._blockDyn(d); if (d.e.k === 'gate') this._mark(d.info, 1); }
    for (const t of f.things) if ((t.t === 'deco' || t.t === 'light') && !t.ghost) { const id = t.t === 'deco' ? t.piece : lampPiece(t.look || this.t.light.look, t.color), p = id && getPiece(id); if (p && !p.top && (t.y || 0) < 1.2) this.blockPiece(p, t.x, t.z, t.rot || 0, t.s || 1, t.id); }
    return nav;
  }
  blockPiece(p, x, z, rot, s, owner) {
    const c = Math.cos(rot), n = Math.sin(rot), nav = this.nav; nav.owner = owner;
    for (const q of p.colliders) { const X = x + (q.x * c + q.z * n) * s, Z = z + (-q.x * n + q.z * c) * s; if (q.type === 'circle') nav.blockCircle(X, Z, q.r * s); else nav.blockBox(X, Z, q.hw * s, q.hd * s, rot + (q.rot || 0)); } nav.owner = null;
  }
  lights() { const L = [], F = []; for (const c of this.chunks.values()) { L.push(...c.lights); F.push(...c.flames); } return { lights: L, flames: F }; }

  // ---------------------------------------------------------------------------------------------- je Bild
  /** Sichtbarkeit der Schichten: in der Übersicht sind Wände zur Kamera hin niedrig und Decken weg. (dx, dz): Richtung vom Helden zur Kamera */
  view(dx, dz, iso) {
    const l = Math.hypot(dx, dz) || 1; let m = iso ? 32 : 0; if (iso) for (let d = 0; d < 4; d++) if ((N[d][0] * dx + N[d][1] * dz) / l > -0.2) m |= 1 << d;
    if (m === this._last) return; this._last = m;
    const show = (o) => {
      const y = o.userData.layer; if (!y) return; if (!iso) { o.visible = !(y[0] === 'l' && y !== 'liquid') && y[0] !== 'Q'; return; }
      if (y === 'ceil' || y === 'tb') o.visible = false; else if (y === 'lb') o.visible = true;
      else if (/^t\d/.test(y)) o.visible = !!(m & (1 << +y[1])); else if (/^l\d/.test(y)) o.visible = !(m & (1 << +y[1]));
      else if (y[0] === 'P' || y[0] === 'Q') { const on = !!(+y.slice(1) & m & 15); o.visible = y[0] === 'P' ? on : !on; }
    };
    for (const c of this.chunks.values()) c.group.children.forEach(show); for (const d of this.dyn.values()) d.group.children.forEach(show);
  }
  viewFromCamera(iso) { const c = G.camera; c.getWorldDirection(_v); this.view(-_v.x, -_v.z, iso); }
  update(dt) { LIQUID_TIME.value += dt; for (const d of this.dyn.values()) if (d.at !== d.to) { const s = Math.sign(d.to - d.at); d.at = Math.max(0, Math.min(1, d.at + s * d.speed * dt)); this._pose(d); } }
  dispose() { for (const k of [...this.chunks.keys()]) this._drop(k); for (const k of [...this.dyn.keys()]) this._dropDyn(k); if (this.outer) this.outer.geometry.dispose(); this.outer = null; this.group.removeFromParent(); }
}
