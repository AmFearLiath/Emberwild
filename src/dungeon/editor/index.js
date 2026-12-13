// Der Dungeon-Editor: man fliegt als Licht durch den echten Dungeon und baut ihn dabei um. Läuft im Spiel selbst (gleicher
// Baumeister, gleiche Lichter). Öffnen: G.dungeonEditor.open(id) oder play.html?dungeon=<id|new>.
import * as THREE from 'three';
import { G, setState } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { library, areaId, registerAreas } from '../library.js';
import { trial } from '../area.js';
import { Stage } from '../build.js';
import { Lamps } from '../lamps.js';
import { LIQUID_TIME } from '../materials.js';
import { CELL, key, cellAt, newFloor, newDoc, edgeInfo, edgeOf, heightAt, bounds, newId } from '../doc.js';
import { THINGS } from '../things.js';
import { needPieces, getPiece } from '../pieces.js';
import { theme } from '../themes/index.js';
import { cast } from './pick.js';
import { Draw } from './overlay.js';
import { Marks, shape } from './marks.js';
import { TOOLS, reach, copyRect, cellOf, GOLD, BLUE } from './tools.js';
import { check } from './check.js';
import { UI } from './ui.js';

const STORE = 'emberwild.dungeon.editor', AREA = 'dgn:editor', copy = (v) => (v == null ? v : JSON.parse(JSON.stringify(v))), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const OPTS = { form: 'eck', roomFloor: '', roomWall: true, pathW: 1, pathWall: false, pass: 'arch', wall: 'wall', wallStyle: '', door: 'door', lift: 'heben', step: 1, paint: { f: '' }, brush: 2, piece: '', size: 1, snap: 0.25, random: false, thing: 'spawn', light: 1, speed: 8, badges: true, grid: true, links: true, recent: [], dens: 0.5 };
const TOOL_KEYS = ['raum', 'weg', 'wand', 'tuer', 'hoehe', 'farbe', 'deko', 'leben', 'auswahl', 'radierer'];
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);

export class DungeonEditor {
  constructor() {
    this.active = false; this.keys = { shift: false, ctrl: false, down: new Set() }; this.o = { ...OPTS }; try { Object.assign(this.o, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) { /* Vorgaben */ }
    this.preset = {}; this.tool = 'raum'; this.pos = new THREE.Vector3(0, 2, 4); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = -0.2; this.plane = 0; this.rot = 0; this.lift = 0; this.mouse = { x: 0, y: 0, in: false }; this.ray = { o: new THREE.Vector3(), d: new THREE.Vector3() };
  }
  get floor() { return this.doc?.floors[this.n]; }
  get t() { return TOOLS[this.tool]; }

  // ---------------------------------------------------------------------------------------------- Öffnen und Schließen
  /** id: Dungeon, 'new' oder nichts (Auswahl). o: { theme, name, floor, at: {x, y, z, yaw, pitch} } */
  async open(id, o = {}) {
    if (this.active || this.busy) return; this.busy = true;
    try {
      if (G.state === 'playing' && G.character && !G.character.dgnTest) { await G.save.write('editor', { immediate: true }); this.back = { id: G.character.id, loc: G.world.current && { area: G.world.current.id, name: G.world.current.def?.name, x: G.player.pos.x, z: G.player.pos.z } }; }
      this.sweep(); G.ui?.closeAll?.(); G.ui?.title?.hide?.(0); G.npcs?.clear?.(); G.player?.setActive?.(false); G.character = null;
      this.doc = o.keep ? o.keep.doc : id && id !== 'new' ? library.edit(id) : null; if (!this.doc) { this.doc = newDoc(o.name || 'Neuer Dungeon', o.theme || 'gruft'); this.fresh = true; library.save(this.doc); }
      registerAreas(); this.n = Math.min(this.doc.floors.length - 1, o.floor || 0); this.undo = o.keep?.undo || []; this.redo = o.keep?.redo || []; this.sel = null; this.clip = null;
      G.world.register(AREA, async () => ({ default: this._module() }), { name: this.doc.name }); document.body.classList.add('dgn-edit'); await G.world.load(AREA, { state: 'editor', force: true });
      this.active = true; this.ui = this.ui || new UI(this); this.ui.show(); this._listen(true); this._off = G.loop.add('dungeonEditor', ORDER.camera - 2, (dt, rdt) => this.update(rdt || dt), { real: true });
      if (o.at) { this.pos.set(o.at.x, o.at.y, o.at.z); this.yaw = o.at.yaw || 0; this.pitch = o.at.pitch || 0; } else this.home(); this.vel.set(0, 0, 0); this.validate(); if (this.fresh) { this.fresh = false; this.ui.welcome(); }
    } catch (e) { document.body.classList.remove('dgn-edit'); throw e; } finally { this.busy = false; }
  }
  /** Ohne eigene Auswahl: was zuletzt offen war, sonst ein neuer. */
  _module() {
    const ed = this; return {
      id: AREA, name: 'Dungeon-Editor', footstep: 'stone', get music() { return ed.floor.set.music || theme(ed.floor.theme).music; }, get place() { return this.music; }, get ambience() { return ed.floor.set.ambience || theme(ed.floor.theme).ambience; }, get palette() { return ed.stage.palette(); },
      async build(ctx) {
        const s = ed.stage = new Stage(ed.floor, { editor: true }); await ctx.progress(0.1, 'Entzünde das Licht …'); await s.load(); await s.buildAll((p) => ctx.progress(0.2 + p * 0.7, 'Baue die Hallen …')); s.makeNav(); ctx.group.add(s.group);
        ed.lamps = new Lamps(s); ed.lamps.sync(); ed.draw = new Draw(); ed.marks = new Marks(ed); ed.marks.badges = ed.o.badges; ed.marks.sync(); ctx.group.add(ed.draw.group, ed.marks.group); ed._lightOn(); ed._view = null;
        return { nav: s.nav, spawn: { x: 0, z: 0, rot: 0 }, entrances: [], lightSources: [], flames: [], update() {}, surfaceAt: () => 'stone', dispose() { ed._ghost(null); ed.lamps?.dispose(); ed.marks?.clear(); ed.draw?.dispose(); ed.stage?.dispose(); ed.lamp = ed.stage = null; } };
      },
    };
  }
  _lightOn() { const on = this.o.light > 0; this.lamp = G.lights.add({ x: 0, y: 2, z: 0, abs: true, color: '#ffd9ae', intensity: on ? 46 * this.o.light : 0, distance: 22, priority: 6, castShadow: false }); this.glow = G.lights.add({ x: 0, y: 2, z: 0, abs: true, color: '#ffc98a', intensity: 0, distance: 6, priority: 2 }); }
  _close() { if (!this.active) return; this.saveNow(); this.active = false; this._off?.(); this._listen(false); this.ui.hide(); if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.remove('dgn-edit'); G.cam.mode = 'follow'; }
  /** Zurück ins Spiel: zum Helden, der vorher gespielt hat, sonst zum Titel. */
  async leave() {
    const back = this.back; this.back = null; this._close(); this.sweep(); const c = back && G.save.data.characters.find((q) => q.id === back.id); if (c) { await G.flow.continueGame(c); return; }
    await G.world.load('greyfields', { state: 'menu' }); G.ui.title.show();
  }
  /** Reste eines abgebrochenen Testlaufs entfernen. */
  sweep() { const d = G.save?.data; if (d?.characters?.some((c) => c.dgnTest)) { for (const c of d.characters.filter((q) => q.dgnTest)) G.save.remove(c.id); } }

  // ---------------------------------------------------------------------------------------------- Testlauf
  /** Den Dungeon mit einem Prüfhelden betreten. o: { cls, level, god, here } */
  async test(o = {}) {
    if (this.busy) return; this.busy = true; const at = { x: this.pos.x, y: this.pos.y, z: this.pos.z, yaw: this.yaw, pitch: this.pitch }, doc = this.doc, keep = { doc, undo: this.undo, redo: this.redo }, n = this.n, back = this.back; let spot = null;
    if (o.here) { const h = this.hit, p = h && h.kind === 'floor' ? h : this.pos; if (this.floor.cells.has(key(cellAt(p.x), cellAt(p.z)))) spot = { x: p.x, z: p.z }; }
    this._close(); trial.doc = doc; trial.leave = () => this.endTest(); registerAreas();
    try {
      const c = G.save.create(o.cls || 'ironclad', 'Prüfer', { area: areaId(doc.id) }); c.dgnTest = true; c.level = o.level || 10; c.gold = 500; c.location = { area: areaId(doc.id), level: n + 1, ...(spot || {}) }; await G.flow.continueGame(c); G.player.rot = -this.yaw + Math.PI;
      try { if (G.progression?.setLevel) G.progression.setLevel(c.level); for (const s of ['weapon', 'helm', 'chest', 'gloves', 'boots', 'ring']) G.debug?.equipItem?.(s, { rarity: 'rare', ilvl: c.level }); G.player.hp = G.player.maxHp; } catch (e) { console.warn('[editor] Ausrüstung', e); } G.player.setGod?.(!!o.god);
      this.ui.testing(true); this._back = async () => {
        if (this.busy) return; this.busy = true; this._back = null; this.ui.testing(false); const p = G.player.pos, m = G.world.current?.level || 1, inside = G.world.current?.id === areaId(doc.id); const here = inside ? { x: p.x, y: heightAt(doc.floors[m - 1], p.x, p.z) + 2.2, z: p.z, yaw: at.yaw, pitch: -0.3 } : at;
        trial.doc = null; G.player.setGod?.(false); G.ui.closeAll?.(); setState('menu'); G.character = null; this.busy = false; await this.open(doc.id, { floor: inside ? m - 1 : n, at: here, keep }); this.back = back;
      };
    } catch (e) { console.error('[editor] Testlauf', e); trial.doc = null; this.ui.testing(false); this.busy = false; await this.open(doc.id, { floor: n, at, keep }); this.say('Der Testlauf ließ sich nicht starten: ' + e.message); }
    this.busy = false;
  }
  endTest() { if (!G.world.loadingPromise) this._back?.(); }

  // ---------------------------------------------------------------------------------------------- Ändern, Rückgängig
  begin(label, merge) { if (this.tx) this.commit(); this.tx = { label, merge, n: this.n, t: performance.now(), cells: new Map(), edges: new Map(), things: new Map(), dirty: new Set(), spots: [] }; }
  cell(i, j, o) { const f = this.floor, k = key(i, j), T = this.tx; if (!T.cells.has(k)) T.cells.set(k, copy(f.cells.get(k) || null)); if (o) f.cells.set(k, o); else f.cells.delete(k); T.dirty.add(k); }
  edge(k, e) { const f = this.floor, T = this.tx, n = edgeInfo(k); if (!T.edges.has(k)) T.edges.set(k, copy(f.edges.get(k) || null)); if (e) f.edges.set(k, e); else f.edges.delete(k); T.dirty.add(key(...n.a)); T.dirty.add(key(...n.b)); }
  thing(id, t) {
    const f = this.floor, T = this.tx, n = f.things.findIndex((q) => q.id === id), old = n >= 0 ? f.things[n] : null; if (!T.things.has(id)) T.things.set(id, copy(old)); const st = (q) => q && THINGS[q.t]?.stage && T.spots.push({ x: q.x, z: q.z }); st(old); st(t);
    if (!t) { if (n >= 0) f.things.splice(n, 1); } else if (n >= 0) f.things[n] = t; else f.things.push(t);
  }
  /** Einstellungen der Ebene (theme, name, set.*) */
  setFloor(patch) { const f = this.floor, T = this.tx; if (!T.meta) T.meta = copy({ theme: f.theme, name: f.name, set: f.set }); if (patch.set) { f.set = { ...f.set, ...patch.set }; for (const k in f.set) if (f.set[k] === undefined || f.set[k] === '') delete f.set[k]; } if (patch.theme) f.theme = patch.theme; if (patch.name !== undefined) f.name = patch.name; if (patch.theme || patch.set) T.full = true; }
  run(label, fn, merge) { const last = this.undo.at(-1); this.begin(label, merge); fn(); if (merge && last && last.merge === merge && last.n === this.n && performance.now() - last.t < 1600) { this._absorb = last; } this.commit(); }
  commit() {
    const T = this.tx; if (!T) return; this.tx = null; this._apply(T.dirty, T.spots, T.full); const f = this.floor;
    const pairs = (m, get) => [...m].map(([k, a]) => [k, a, copy(get(k) ?? null)]).filter(([, a, b]) => !same(a, b));
    const U = { label: T.label, merge: T.merge, n: T.n, t: performance.now(), cells: pairs(T.cells, (k) => f.cells.get(k)), edges: pairs(T.edges, (k) => f.edges.get(k)), things: pairs(T.things, (k) => f.things.find((q) => q.id === k)), meta: T.meta && [T.meta, copy({ theme: f.theme, name: f.name, set: f.set })] };
    const empty = !U.cells.length && !U.edges.length && !U.things.length && !U.meta, A = this._absorb; this._absorb = null; if (empty) return;
    if (A) { for (const k of ['cells', 'edges', 'things']) for (const p of U[k]) { const q = A[k].find((e) => e[0] === p[0]); if (q) q[2] = p[2]; else A[k].push(p); } if (U.meta) A.meta = [A.meta ? A.meta[0] : U.meta[0], U.meta[1]]; A.t = U.t; } else { this.undo.push(U); if (this.undo.length > 200) this.undo.shift(); } this.redo = []; this.changed();
  }
  _step(from, to, side) {
    const U = from.pop(); if (!U) return this.say(side ? 'Nichts zu wiederholen.' : 'Nichts rückgängig zu machen.'); if (U.n !== this.n) { from.push(U); this.go(U.n).then(() => this._step(from, to, side)); return; } const f = this.floor, dirty = new Set(), spots = [];
    for (const [k, a, b] of U.cells) { const v = copy(side ? b : a); if (v) f.cells.set(k, v); else f.cells.delete(k); dirty.add(k); } for (const [k, a, b] of U.edges) { const v = copy(side ? b : a), n = edgeInfo(k); if (v) f.edges.set(k, v); else f.edges.delete(k); dirty.add(key(...n.a)); dirty.add(key(...n.b)); }
    for (const [id, a, b] of U.things) { const v = copy(side ? b : a), n = f.things.findIndex((q) => q.id === id); for (const q of [a, b]) if (q) spots.push({ x: q.x, z: q.z }); if (v) { if (n >= 0) f.things[n] = v; else f.things.push(v); } else if (n >= 0) f.things.splice(n, 1); }
    if (U.meta) { const m = copy(U.meta[side]); f.theme = m.theme; f.name = m.name; f.set = m.set; } to.push(U); this._apply(dirty, spots, !!U.meta); this.changed(); this.say((side ? 'Wiederholt: ' : 'Zurückgenommen: ') + U.label);
  }
  undoStep() { this.commit(); this._step(this.undo, this.redo, 0); } redoStep() { this._step(this.redo, this.undo, 1); }
  /** Geänderte Stellen neu bauen. */
  _apply(dirty, spots, full) {
    if (!this.stage) return; if (full) { this.rebuild(); return; } if (dirty.size || spots.length) { this.stage.touch(dirty, spots); this.lamps.sync(); this._late(dirty, spots); } this.marks.sync();
  }
  /** Fehlende Modelle nachladen und die Stelle dann noch einmal bauen. */
  _late(dirty, spots) {
    const ids = this.floor.things.filter((t) => t.t === 'deco' && t.piece && !getPiece(t.piece)).map((t) => t.piece), s = this.stage; const go = ids.length ? needPieces(ids) : null, st = JSON.stringify([...new Set([...this.floor.edges.values()].map((e) => e.s || '')), ...new Set([...this.floor.cells.values()].map((c) => c.f || ''))]);
    if (!go && st === this._styles) return; this._styles = st; const D = [...dirty], S = [...spots]; s.load().then(() => { if (this.stage !== s) return; s.touch(new Set(D), S); this.lamps.sync(); });
  }
  async rebuild() {
    const s = this.stage; s.retheme(); this._re = (this._re || 0) + 1; const me = this._re; await s.load(); if (me !== this._re || this.stage !== s) return; await s.buildAll(); this.lamps.sync(); this.marks.clear(); this.marks.sync(); this._view = null; this._mood(); const m = G.world.current?.def; if (m) { G.audio?.music?.setArea(m.music, { place: m.place }); G.audio?.ambience?.setArea(m.ambience); } this.ui?.sync();
  }
  changed() { clearTimeout(this._sv); this.state = 'offen'; this._sv = setTimeout(() => this.saveNow(), 900); if (this.sel && !this.selected()) this.sel = null; this.ui?.sync(); }
  saveNow() { clearTimeout(this._sv); if (!this.doc || this.state === 'ok') return; try { library.save(this.doc); this.state = 'ok'; } catch (e) { this.state = 'fehler'; this.say('Speichern fehlgeschlagen: ' + e.message, 6); } this.validate(); this.ui?.sync(); }
  validate() { try { this.issues = check(this.doc); } catch (e) { console.error('[editor] Prüfung', e); this.issues = []; } this.ui?.sync(); }

  // ---------------------------------------------------------------------------------------------- Ebenen
  async go(n, at) {
    if (n === this.n || !this.doc.floors[n]) return; this.commit(); this.saveNow(); this.n = n; this.sel = null; this._ghost(null); const s = this.stage, g = s.group.parent; this.lamps.dispose(); this.marks.clear(); s.dispose(); this.stage = new Stage(this.floor, { editor: true }); await this.stage.load(); await this.stage.buildAll(); g.add(this.stage.group); this.lamps = new Lamps(this.stage); this.lamps.sync(); this.marks.sync(); this._view = null;
    this._mood(); const m = G.world.current?.def; if (m) { G.audio?.music?.setArea(m.music, { place: m.place }); G.audio?.ambience?.setArea(m.ambience); } if (at) this.look(at); else this.home(); this.ui.sync();
  }
  async addFloor(themeId) {
    const t = themeId || this.floor.theme, f = newFloor(t, `${theme(t).name}`), from = this.n, to = from + 1; for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) f.cells.set(key(i, j), { i, j, h: 0, f: '', l: '', r: -1 });
    f.things.push({ id: newId(), t: 'start', x: 0, z: 3, y: 0, rot: Math.PI }, { id: newId(), t: 'exit', x: 0, z: 4.8, y: 0, rot: Math.PI, to: 'floor:' + this.floor.id, look: 'treppe_auf' }, { id: newId(), t: 'light', x: -5.4, z: 0, y: 0, rot: Math.PI / 2 }, { id: newId(), t: 'light', x: 5.4, z: 0, y: 0, rot: -Math.PI / 2 });
    this.commit(); this.doc.floors.splice(to, 0, f); this.undo = []; this.redo = []; this.changed(); await this.go(to); this.say(`Neue Ebene „${f.name}“. Setze auf der Ebene davor einen Ausgang, der hierher führt.`, 6);
  }
  async dropFloor(n) { if (this.doc.floors.length < 2) return; this.commit(); this.doc.floors.splice(n, 1); this.undo = []; this.redo = []; const to = Math.max(0, Math.min(this.doc.floors.length - 1, n > this.n ? this.n : n === this.n ? n - 1 : this.n - 1)); this.n = -1; this.changed(); await this.go(to); }
  moveFloor(n, d) { const F = this.doc.floors, m = n + d; if (m < 0 || m >= F.length) return; const cur = this.floor; [F[n], F[m]] = [F[m], F[n]]; this.n = F.indexOf(cur); this.undo = []; this.redo = []; this.changed(); }

  // ---------------------------------------------------------------------------------------------- Auswahl und Kleinkram
  select(s) { this.sel = s; this.ui.sync(); }
  selected() { const s = this.sel, f = this.floor; if (!s) return null; if (s.thing) { const t = f.things.find((q) => q.id === s.thing); return t ? { thing: t } : null; } if (s.edge) { const e = edgeOf(f, s.edge); return e ? { edge: e, k: s.edge } : null; } if (s.cell) { const c = f.cells.get(s.cell); return c ? { cell: c, edge2: s.edge2 } : null; } return s; }
  setTool(id) { if (!TOOLS[id]) return; this.commit(); this.t.up?.(this, this.hit); for (const t of Object.values(TOOLS)) { t.a = null; t.on = null; } this.tool = id; this.clip = null; this.note = ''; this._ghost(null); this.ui.sync(); }
  opt(k, v, quiet) { this.o[k] = v; try { localStorage.setItem(STORE, JSON.stringify(this.o)); } catch (e) { /* voll: nur für diese Sitzung */ } if (!quiet) this.ui.sync(); }
  recent(p) { if (!p || this.o.recent[0] === p) return; this.opt('recent', [p, ...this.o.recent.filter((q) => q !== p)].slice(0, 12)); }
  setPlane(y) { this.plane = Math.max(-12, Math.min(12, Math.round(y * 2) / 2)); this.ui.sync(); }
  say(t, s = 3) { this.ui?.toast(t, s); } ask(t, yes, fn) { this.ui.ask(t, yes, fn); }
  look(at) { const y = at.y ?? heightAt(this.floor, at.x, at.z); this.pos.set(at.x, y + 2.6, at.z + 5); this.yaw = 0; this.pitch = -0.38; this.vel.set(0, 0, 0); }
  home() { const s = this.floor.things.find((t) => t.t === 'start') || this.floor.things.find((t) => t.t === 'exit'); if (s) { this.pos.set(s.x - Math.sin(s.rot || 0) * 1.5, heightAt(this.floor, s.x, s.z) + 1.9, s.z - Math.cos(s.rot || 0) * 1.5); this.yaw = (s.rot || 0) + Math.PI; this.pitch = -0.12; } else { const b = bounds(this.floor); this.pos.set((b.x0 + b.x1) / 2, b.h1 + 2, b.z1 - 1); this.yaw = 0; this.pitch = -0.2; } }
  /** Stimmung der Ebene; in der Übersicht heller und ohne Nebel, damit man den ganzen Plan erkennt. */
  _mood() { const p = this.stage.palette(); if (this.over) Object.assign(p, { hemiSky: 0xc9d2de, hemiGround: 0x6a645c, moon: 0xfff2dc, grading: { ...p.grading, saturation: 0.92, tint: 0xffffff, gain: [1, 1, 1], lift: [0, 0, 0] }, fogDensity: 0.002, hemiIntensity: Math.max(2.6, p.hemiIntensity * 2.2), moonIntensity: Math.max(2.4, p.moonIntensity * 1.8), mist: { ...p.mist, density: 0 } }); G.world.applyPalette(p); }
  toggleOver() { this.over = !this.over; this._mood(); if (this.over) { this._ego = { y: this.pos.y, pitch: this.pitch }; const d = 15; this.pos.x += Math.sin(this.yaw) * 7; this.pos.z += Math.cos(this.yaw) * 7; this.pos.y = heightAt(this.floor, this.pos.x, this.pos.z) + d; this.pitch = -0.95; } else if (this._ego) { this.pos.x -= Math.sin(this.yaw) * 7; this.pos.z -= Math.cos(this.yaw) * 7; this.pos.y = this._ego.y; this.pitch = this._ego.pitch; } this._view = null; this.ui.sync(); }
  remove() { const s = this.selected(); if (!s) return; this.run('Löschen', () => { if (s.thing) this.thing(s.thing.id, null); else if (s.edge) this.edge(s.k, s.edge.outer ? null : { k: 'wall', ...(s.edge.s ? { s: s.edge.s } : {}) }); else if (s.rect) { for (let j = s.rect.j0; j <= s.rect.j1; j++) for (let i = s.rect.i0; i <= s.rect.i1; i++) if (this.floor.cells.has(key(i, j))) TOOLS.radierer.hitCell(this, i, j); } }); this.select(null); }
  copySel(cut) { const s = this.selected(); if (s?.rect) { this._board = copyRect(this.floor, s.rect); if (cut) this.remove(); this.say('Bereich kopiert. Strg+V fügt ihn ein.'); } else if (s?.thing) { this._board = { one: copy(s.thing) }; if (cut) this.remove(); this.say('Kopiert. Strg+V setzt es unter das Fadenkreuz.'); } }
  pasteSel() { const b = this._board; if (!b) return this.say('Noch nichts kopiert.'); if (b.one) { const p = this.hit?.under || this.hit; if (!p || p.x == null || p.kind === 'void') return; const id = newId(); this.run('Einfügen', () => this.thing(id, { ...copy(b.one), id, x: Math.round(p.x * 4) / 4, z: Math.round(p.z * 4) / 4 })); this.select({ thing: id }); } else { this.setTool('raum'); this.clip = b; this.ui.sync(); } }
  /** Pipette: Werkzeug und Einstellung von dem übernehmen, worauf man zeigt. */
  pipette() {
    const h = this.hit; if (!h) return; if (h.kind === 'thing') { const t = h.thing; if (t.t === 'deco') { this.o.piece = t.piece; this.o.size = t.s || 1; this.rot = t.rot || 0; this.setTool('deko'); } else if (t.t === 'light') { this.o.piece = 'licht:' + (t.look || ''); this.setTool('deko'); } else { this.o.thing = t.t; const { id, x, z, y, rot, ...P } = copy(t); this.preset[t.t] = P; this.rot = rot || 0; this.setTool('leben'); } }
    else if (h.kind === 'edge') { const e = h.e; if (['wall', 'low', 'rail', 'window', 'open'].includes(e.k)) { this.o.wall = e.k; this.o.wallStyle = e.s || ''; this.setTool('wand'); } else { this.o.door = e.k; this.setTool('tuer'); } } else if (h.c) { this.o.paint = h.c.l ? { l: h.c.l } : { f: h.c.f || '' }; this.setTool('farbe'); } this.say('Übernommen.', 1.2);
  }

  // ---------------------------------------------------------------------------------------------- Eingabe
  _listen(on) {
    if (on && !this._fn) {
      const v = this.ui.view, typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
      this._fn = [
        [window, 'keydown', (e) => { if (typing(e)) { if (e.code === 'Escape') e.target.blur(); return; } if (e.target?.closest?.('.dlg') && e.code !== 'Escape') return; if (this._key(e)) e.preventDefault(); e.stopImmediatePropagation(); }, true],
        [window, 'keyup', (e) => { this.keys.down.delete(e.code); this._mods(e); if (!typing(e)) e.stopImmediatePropagation(); }, true],
        [window, 'blur', () => { this.keys.down.clear(); this.keys.shift = this.keys.ctrl = false; this.look2 = false; }],
        [this.ui.root, 'mousedown', (e) => e.stopPropagation()], [this.ui.root, 'mouseup', (e) => e.stopPropagation()], [this.ui.root, 'wheel', (e) => e.stopPropagation()], [this.ui.root, 'contextmenu', (e) => e.preventDefault()], [this.ui.root, 'click', (e) => e.stopPropagation()],
        [v, 'mousedown', (e) => this._down(e)], [window, 'mouseup', (e) => this._up(e), true], [window, 'mousemove', (e) => this._move(e), true], [v, 'mouseleave', () => { if (!this.locked) this.mouse.in = false; }], [v, 'mouseenter', () => { this.mouse.in = true; }],
        [v, 'wheel', (e) => { e.preventDefault(); this._mods(e); const d = e.deltaY > 0 ? -1 : 1; if (e.altKey) { this.opt('speed', Math.max(2, Math.min(30, this.o.speed + d * 2))); this.say(`Fluggeschwindigkeit ${this.o.speed}`, 1); } else this.t.wheel?.(this, d, this.hit); }, { passive: false }],
        [document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === v; this.ui.sync(); }],
      ];
    }
    for (const [t, n, f, c] of this._fn || []) t[on ? 'addEventListener' : 'removeEventListener'](n, f, c);
    if (!on) { this.keys.down.clear(); this.drag = this.look2 = false; }
  }
  _mods(e) { this.keys.shift = e.shiftKey; this.keys.ctrl = e.ctrlKey || e.metaKey; }
  lock(on) { const v = this.ui.view; if (on) { try { const p = v.requestPointerLock(); p?.catch?.(() => this.say('Der Browser hält die Maus gerade nicht fest. Mit gedrückter rechter Taste umsehen.')); } catch (e) { /* rechte Taste bleibt */ } } else if (document.pointerLockElement) document.exitPointerLock(); }
  _key(e) {
    const k = e.code, c = e.ctrlKey || e.metaKey; this._mods(e);
    if (c) { if (k === 'KeyZ' || k === 'KeyY') { if (k === 'KeyY' || e.shiftKey) this.redoStep(); else this.undoStep(); return true; } if (k === 'KeyC') return this.copySel(), true; if (k === 'KeyX') return this.copySel(true), true; if (k === 'KeyV') return this.pasteSel(), true; if (k === 'KeyS') { this.state = 'offen'; this.saveNow(); this.say('Gespeichert.', 1.2); return true; } if (k === 'KeyD') { this.copySel(); this.pasteSel(); return true; } return false; }
    if (!e.repeat) this.keys.down.add(k); const n = /^Digit(\d)$/.exec(k); if (n) { this.setTool(TOOL_KEYS[(+n[1] + 9) % 10]); return true; }
    if (e.repeat && !/^Page|^Arrow/.test(k)) return true;
    switch (k) {
      case 'Tab': this.lock(!this.locked); return true; case 'KeyR': this.t.turn?.(this, e.shiftKey ? -1 : 1); return true; case 'KeyF': this.opt('light', this.o.light > 0 ? 0 : 1); return true; case 'KeyV': this.toggleOver(); return true;
      case 'KeyG': this.opt('grid', !this.o.grid); return true; case 'KeyB': this.opt('badges', !this.o.badges); this.marks.badges = this.o.badges; return true; case 'KeyX': this.pipette(); return true; case 'KeyH': case 'F1': this.ui.help(); return true; case 'KeyT': this.ui.testDialog(); return true; case 'Home': this.home(); return true;
      case 'PageUp': case 'PageDown': { const d = k === 'PageUp' ? 1 : -1, t = this.tool === 'auswahl' && this.selected()?.thing; if (t) this.run('Höhe', () => this.thing(t.id, { ...t, y: Math.round(((t.y || 0) + d * 0.1) * 100) / 100 }), 'y' + t.id); else if (this.tool === 'deko') { this.lift = Math.round(((this.lift || 0) + d * 0.1) * 100) / 100; this.say(`Höhe über dem Boden: ${this.lift} m`, 1); } else this.setPlane(this.plane + d * 0.5); return true; }
      case 'Delete': case 'Backspace': this.remove(); return true; case 'Escape': if (this.ui.esc()) return true; if (this.clip) this.clip = null; else if (this.sel) this.sel = null; this.ui.sync(); return true; default: return false;
    }
  }
  _down(e) {
    document.activeElement?.blur?.(); this._mods(e); this.mouse.in = true; this._pt(e); if (e.button === 1) { e.preventDefault(); this.pick(); this.pipette(); return; }
    if (e.button === 2) { if (this.locked) { this.pick(); this.t.alt?.(this, this.hit); this.altOn = !!this.t.altDrag; } else this.look2 = { x: e.clientX, y: e.clientY, far: false }; return; } if (e.button !== 0) return; this.pick(); this.drag = true; this.t.down?.(this, this.hit);
  }
  _up(e) { if (e.button === 0 && this.drag) { this.drag = false; this.t.up?.(this, this.hit); } if (e.button === 2) { const l = this.look2; this.look2 = null; this.altOn = false; if (l && !l.far) { this.pick(); this.t.alt?.(this, this.hit); } } }
  _pt(e) { const r = this.ui.view.getBoundingClientRect(); this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.mouse.y = 1 - ((e.clientY - r.top) / r.height) * 2; }
  _move(e) { if (this.locked || this.look2) { const l = this.look2; if (l && !l.far && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 5) return; if (l) l.far = true; const s = 0.0024 * (G.settings?.get?.('mouseSensitivity') ?? 1) * (this.locked ? 1 : 1.35); this.yaw -= (e.movementX || 0) * s; this.pitch = Math.max(-1.55, Math.min(1.5, this.pitch - (e.movementY || 0) * s)); } if (!this.locked) this._pt(e); }

  // ---------------------------------------------------------------------------------------------- je Bild
  dir(out = _d) { const c = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  pick() {
    if (!this.stage) return null; const r = this.ray; r.o.copy(this.pos); if (this.locked) this.dir(r.d); else { G.camera.updateMatrixWorld(); r.d.set(this.mouse.x, this.mouse.y, 0.5).unproject(G.camera).sub(G.camera.position).normalize(); }
    const th = !['raum', 'weg', 'wand', 'hoehe', 'farbe', 'tuer'].includes(this.tool); this.hit = !this.locked && !this.mouse.in ? null : cast(this.stage, r.o, r.d, { things: th && !this.drag || this.tool === 'radierer', plane: this.plane, low: this.over }); return this.hit;
  }
  /** Vorschau des gewählten Objekts unter dem Fadenkreuz. */
  _ghost(o) {
    this.ghostAt = o; const sig = o && JSON.stringify({ ...o, x: 0, y: 0, z: 0, rot: 0, id: 0, ok: 0, ...(o.t === 'barrel' ? { x: 1 } : {}) }) + this.floor?.theme;
    if (!o || sig !== this._gs) { if (this._g) { this._g.dispose(); this._g = null; } this._gs = sig; if (o) { const g = this._g = shape({ ...o, ...(o.t === 'barrel' ? { x: 1 } : {}) }, this.stage.t); this.draw.group.add(g.group); } }
    if (o && this._g) { const p = o.piece && getPiece(o.piece), g = this._g.group, y = heightAt(this.floor, o.x, o.z); let up = y + (o.y || 0); if (p?.top) { const room = this.stage.ceil.get(key(cellAt(o.x), cellAt(o.z))) ?? y + this.stage.H; up = room + (o.y || 0) - (/chain_hanging|cage_hanging/.test(o.piece) ? 6 : p.forge ? 0 : p.box.max.y) * (o.s || 1); } g.position.set(o.x, up, o.z); g.rotation.y = o.rot || 0; }
  }
  update(dt) {
    if (!this.active || !this.stage) return; const K = this.keys.down, has = (k) => (K.has(k) ? 1 : 0), fast = this.keys.shift && !this.drag ? 2.8 : 1, v = this.o.speed * fast * (this.over ? 1.6 : 1);
    const f = has('KeyW') + has('ArrowUp') - has('KeyS') - has('ArrowDown'), s = has('KeyD') + has('ArrowRight') - has('KeyA') - has('ArrowLeft'), u = has('Space') + has('KeyE') - has('KeyC') - has('KeyQ');
    const fl = _r.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), want = new THREE.Vector3(fl.x * f - fl.z * s, u, fl.z * f + fl.x * s); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(v); this.vel.lerp(want, 1 - Math.exp(-dt * 11)); this.pos.addScaledVector(this.vel, dt); this.pos.y = Math.max(-14, Math.min(60, this.pos.y));
    const d = this.dir(); G.cam.setManual(this.pos, _r.copy(this.pos).addScaledVector(d, 4), 70); this.lamp?.set({ x: this.pos.x + d.x * 0.6, y: this.pos.y + 0.3, z: this.pos.z + d.z * 0.6, intensity: 46 * this.o.light * (this.over ? 2.4 : 1), distance: this.over ? 40 : 22 });
    if (this._view !== this.over + '|' + (this.over ? Math.round(this.yaw * 4) : 0)) { this._view = this.over + '|' + (this.over ? Math.round(this.yaw * 4) : 0); this.stage._last = null; this.stage.view(-d.x, -d.z, !!this.over); } else if (this.stage._last == null) this.stage.view(-d.x, -d.z, !!this.over);
    LIQUID_TIME.value += dt; this.note = ''; const h = this.pick(), T = this.t; if (this.drag) T.drag?.(this, h); if (this.altOn) T.alt?.(this, h); this.tx && this._live();
    const ov = this.draw; ov.begin(); if (this.o.grid && h && h.x != null) ov.grid(this.floor, h.x, h.z, this.plane); this._ghost(h && T.ghost && !(h.kind === 'thing' && !this.drag) ? T.ghost(this, h) : null); T.show?.(this, h, ov); this._selShow(ov, dt); ov.end();
    this.marks.update(dt, this.pos, this.sel?.thing || (h?.kind === 'thing' ? h.thing.id : null)); this.ui.frame(h, dt);
  }
  /** Während des Ziehens laufend nachbauen. */
  _live() { const T = this.tx; if (!T.dirty.size && !T.spots.length && !T.things.size) return; if (T.dirty.size || T.spots.length) { this._apply(T.dirty, T.spots); T.dirty = new Set(); T.spots = []; } else this.marks.sync(); }
  _selShow(ov) {
    const s = this.selected(); this._t = (this._t || 0) + 0.016; if (!s) return; const f = this.floor, at = (t) => [t.x, heightAt(f, t.x, t.z) + (t.y || 0) + 1.2, t.z], eAt = (k) => { const n = edgeInfo(k); return [n.x, heightAt(f, n.x + 0.1, n.z + 0.1) + 1.6, n.z]; };
    if (s.thing) reach(this, s.thing, ov, GOLD); if (s.edge) { const n = [s.edge.a, s.edge.b].filter(Boolean).map((c) => c.h), y = Math.min(...n); ov.edge(s.k, y + 0.02, y + 2.7, GOLD, 0.15, true); }
    if (s.cell) ov.cell(s.cell.i, s.cell.j, s.cell.h + 0.04, GOLD, 0.18); if (s.rect) ov.box(s.rect.i0 * CELL, this.plane, s.rect.j0 * CELL, (s.rect.i1 + 1) * CELL, this.plane + this.stage.H, (s.rect.j1 + 1) * CELL, BLUE, 1, true);
    if (!this.o.links) return; const q = s.thing || s.edge; if (!q) return; const L = (v) => String(v || '').split(/[,|]/).map((x) => x.trim().replace(/^!/, '')).filter(Boolean), me = s.thing ? at(s.thing) : eAt(s.k), em = L(q.emit), ne = [...L(q.need), ...L(q.off)];
    const other = [...f.things.filter((t) => t !== s.thing).map((t) => [t, at(t)]), ...[...f.edges].filter(([k]) => k !== s.k).map(([k, e]) => [e, eAt(k)])]; for (const [o, p] of other) { if (em.some((x) => L(o.need).includes(x) || L(o.off).includes(x))) ov.arc(me, p, GOLD, this._t); if (ne.some((x) => L(o.emit).includes(x))) ov.arc(p, me, BLUE, this._t); }
    if (s.thing?.t === 'tele') for (const t of f.things) if (t.t === 'tele' && t !== s.thing && (t.pair || 'A') === (s.thing.pair || 'A')) ov.arc(me, at(t), '#c7a0ff', this._t);
  }
}
TOOLS.radierer.hitCell = (ed, i, j) => { const h = { kind: 'floor', i, j, c: ed.floor.cells.get(key(i, j)) }; TOOLS.radierer.on = 'cell'; TOOLS.radierer.hit(ed, h); TOOLS.radierer.on = null; };
export { TOOLS, TOOL_KEYS, cellOf };
export function installEditor() { return (G.dungeonEditor = G.dungeonEditor || new DungeonEditor()); }
