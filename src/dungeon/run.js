// Ein Durchgang durch eine Ebene: stellt alle Dinge auf und verbindet sie über Signale. Was im Dungeon geschehen ist (geöffnete
// Truhen, besiegte Gruppen, Signale, Schlüssel), merkt sich der Held unter character.dgn[id], bis der Dungeon sich erneuert.
import { G } from '../core/G.js';
import { EDGES, LIQUIDS, key, cellAt, edgeKey, flood, roomOf } from './doc.js';
import { THINGS, EDGE_FIELDS, EXIT_LOOKS, withDefaults } from './things.js';
import { library, areaId } from './library.js';
import { fitting, TRAP_COLORS } from './fittings.js';
import { needPieces } from './pieces.js';
import { AREA_VARIANTS, MONSTER_TYPES } from '../entities/monsters/types.js';
import { NPCS } from '../data/text/dialogue.js';
import { addCollider, removeCollider, rollCtx } from '../worldsys/common.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pages = (s) => String(s || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
const say = (title, text, o = {}) => { const list = pages(text); if (list.length) { NPCS.sagaTell = { ...(NPCS.sagaTell || { id: 'sagaTell', panel: null, services: [] }), name: title || '', title: o.title || '' }; G.dialogue?.open?.('sagaTell', { script: { pages: list, onRead: o.onRead } }); } };
const toast = (t, s = 3) => G.ui?.toast?.(t, s);
const sound = (id, at) => { try { G.audio?.play?.(id, { x: at.x, z: at.z }); } catch (e) { /* Klang fehlt */ } };

// ------------------------------------------------------------------------------------------------ Gedächtnis des Helden
/** Stand dieses Helden in einem Dungeon; erneuert sich nach doc.reset Minuten (0 = bei jedem Betreten, −1 = nie). */
export function memory(doc, entering = false) {
  const ch = G.character; if (!ch) return { done: {}, sig: [], keys: [], t: 0 };
  const all = ch.dgn && typeof ch.dgn === 'object' ? ch.dgn : (ch.dgn = {}); let m = all[doc.id];
  const old = m && entering && doc.reset >= 0 && (doc.reset === 0 || Date.now() - m.t > doc.reset * 60000);
  if (!m || old) m = all[doc.id] = { t: Date.now(), done: {}, sig: [], keys: [], ever: m?.ever || {} };
  m.ever = m.ever || {}; return m;
}
export function forget(id) { const ch = G.character; if (ch?.dgn) delete ch.dgn[id]; for (const k in ch?.worldState || {}) if (k.startsWith(areaId(id) + ':')) delete ch.worldState[k]; }

/** „a, b“ alle · „a | b“ eines · „!a“ nicht */
export const holds = (expr, has) => !String(expr || '').trim() || String(expr).split('|').some((p) => p.split(',').every((q) => { const s = q.trim(); return !s || (s[0] === '!' ? !has(s.slice(1).trim()) : has(s)); }));

export class Run {
  constructor(doc, n, stage) {
    this.doc = doc; this.n = n; this.f = doc.floors[n]; this.stage = stage; this.T = stage.t; this.id = areaId(doc.id);
    const back = G.world?.current?.id === this.id;                    // Ebenenwechsel: derselbe Durchgang
    if (!back) this._cameFrom();
    this.mem = memory(doc, !back); this.sig = new Set(this.mem.sig); this.visit = new Set(); this.live = []; this.timers = []; this.offs = []; this.t = 0; this.started = false; this.handles = [];
    this.things = this.f.things.map((t) => withDefaults(THINGS[t.t]?.fields, { ...t })); this.edges = new Map();
    for (const [k, e] of this.f.edges) if (EDGE_FIELDS[e.k]) this.edges.set(k, withDefaults(EDGE_FIELDS[e.k], { ...e }));
    const L = doc.level || {}, P = G.player?.level || G.character?.level || 1; this.base = Math.max(1, (L.mode === 'fest' ? L.n || 1 : P + (L.n || 0)) + (this.f.set.dl || 0));
    AREA_VARIANTS[this.id] = this._variants();
  }
  _cameFrom() {
    const c = G.world?.current; if (!c || !G.character || c.id.startsWith('dgn:') || G.state === 'menu') return; const p = G.player.pos;
    G.character.dgnBack = { area: c.id, level: c.level, x: p.x, z: p.z };
  }
  _variants() { const s = this.T.foes.swarm, b = this.T.foes.big; return { ghouls: s[0] || 'ghoul', knights: b.find((x) => /knight/i.test(x)) || b[0] || 'knight', wardens: b.find((x) => /shield/i.test(x)) || 'shieldbearer', worms: 'burrower' }; }
  async load() {
    const ids = new Set(this.things.filter((t) => t.piece && t.t !== 'deco').map((t) => t.piece)); await needPieces(ids);
  }
  level(t) { return Math.max(1, this.base + (t.dl || 0)); }
  has(s) { return this.sig.has(s); }
  ok(expr) { return holds(expr, (s) => this.sig.has(s)); }
  done(t) { const a = t.again || 'reset'; return a === 'visit' ? this.visit.has(t.id) : a === 'never' ? !!this.mem.ever[t.id] : !!this.mem.done[t.id]; }
  finish(t) { const a = t.again || 'reset'; if (a === 'visit') this.visit.add(t.id); else if (a === 'never') this.mem.ever[t.id] = 1; else this.mem.done[t.id] = 1; }

  // ---------------------------------------------------------------------------------------------- verborgene Bereiche
  /** Gehört das Feld hinter der Kante sichtbar zum selben Bereich? (Nur Wände und ungefundene Geheimkanten trennen.) */
  _open = (e, a, b, d) => !e || (e.k !== 'wall' && !(EDGES[e.k].hide && !this.mem.done['k' + edgeKey(a.i, a.j, d)]));
  /** Felder hinter noch geschlossenen Geheimtüren, rissigen Wänden und Trugwänden (solange der Held sie nicht gefunden hat). */
  veiled() {
    const f = this.f, start = [...this.things.filter((t) => t.t === 'start'), ...this.things.filter((t) => t.t === 'exit')].map((t) => f.cells.get(key(cellAt(t.x), cellAt(t.z)))).filter(Boolean), seen = new Set(); this.hidden = new Set();
    if (![...f.edges.values()].some((e) => EDGES[e.k].hide)) return this.hidden;
    const s0 = start[0] || f.cells.values().next().value; if (!s0) return this.hidden;
    const walk = (c) => { for (const k of flood(f, c.i, c.j, this._open).keys()) seen.add(k); };
    walk(s0);
    for (const k of f.cells.keys()) if (!seen.has(k)) this.hidden.add(k);
    // nur, was über eine Geheimkante an Sichtbares grenzt, gilt als verborgen; ganz getrennte Bereiche bleiben sichtbar
    const near = new Set(), grow = (c) => { for (const k of flood(f, c.i, c.j, this._open).keys()) near.add(k); };
    let front = seen, more = true; while (more) { more = false; for (const [k, e] of f.edges) { if (!EDGES[e.k].hide) continue; const [i, j, o] = k.split(',').map((v, q) => (q < 2 ? +v : v)), a = key(o === 'h' ? i : i - 1, o === 'h' ? j - 1 : j), b = key(i, j); for (const [p, q] of [[a, b], [b, a]]) if ((front.has(p) || near.has(p)) && f.cells.has(q) && !front.has(q) && !near.has(q)) { grow(f.cells.get(q)); more = true; } } }
    for (const k of [...this.hidden]) if (!near.has(k)) this.hidden.delete(k);
    return this.hidden;
  }
  veilCells() {
    if (!this.hidden?.size) return null; const nav = this.stage.nav, v = new Uint8Array(nav.N);
    for (const k of this.hidden) { const [i, j] = k.split(',').map(Number); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const q = nav.idx(i * 2 + a * 0.5 + 0.25, j * 2 + b * 0.5 + 0.25); if (q >= 0) v[q] = 1; } }
    return v;
  }
  isHidden(t) { return this.hidden?.has(key(cellAt(t.x), cellAt(t.z))); }
  /** Geheimkante gefunden: den Bereich dahinter zeigen und seine Dinge aufstellen. */
  _uncover(k) {
    this.mem.done['k' + k] = 1; const f = this.f, [i, j, o] = k.split(','), A = key(+i - (o === 'v' ? 1 : 0), +j - (o === 'h' ? 1 : 0)), B = key(+i, +j), show = new Set();
    for (const q of [A, B]) if (this.hidden.has(q)) { const c = f.cells.get(q); for (const n of flood(f, c.i, c.j, this._open).keys()) if (this.hidden.has(n)) show.add(n); }
    if (!show.size) return; for (const q of show) this.hidden.delete(q);
    this.stage.reveal(show); this.stage.nav.veil = this.veilCells(); this.lamps?.sync();
    for (const e of this.edges.keys()) this._armEdge(e);
    for (const t of this.things) if (show.has(key(cellAt(t.x), cellAt(t.z)))) this._place(t);
    setTimeout(() => { const m = G.ui?.map?.current; if (m) { m.nav = G.nav; m.refreshBase(); } }, 0); G.save?.autosave?.('dungeon');
  }

  // ---------------------------------------------------------------------------------------------- Wege
  front(t, d = 1.9) { return { x: t.x + Math.sin(t.rot || 0) * d, z: t.z + Math.cos(t.rot || 0) * d, rot: t.rot || 0 }; }
  /** Wohin führt ein Ausgang? → { floor } | { area } | { back } | null */
  static target(doc, n, to) {
    if (to === 'next') return n + 1 < doc.floors.length ? { floor: n + 1 } : { back: true };
    if (to === 'prev') return n > 0 ? { floor: n - 1 } : { back: true };
    if (!to || to === 'out') return { back: true };
    if (to.startsWith('floor:')) { const k = doc.floors.findIndex((f) => f.id === to.slice(6)); return k >= 0 ? { floor: k } : null; }
    if (to.startsWith('dgn:')) return library.raw(to.slice(4)) ? { area: to } : null;
    return { area: to };
  }
  static label(doc, n, t) {
    if (t.name) return t.name; const g = Run.target(doc, n, t.to); if (!g) return 'Verschütteter Weg';
    if (g.floor != null) return doc.floors[g.floor].name; if (g.back) return 'Nach draußen';
    return g.area.startsWith('dgn:') ? library.doc(g.area.slice(4))?.name || 'Dungeon' : G.world?.registry?.get(g.area)?.name || g.area;
  }
  arrival(entry) {
    const st = this.things.find((t) => t.t === 'start'), m = /^ebene:(\d+)$/.exec(entry || '');
    if (m) { const from = +m[1], e = this.things.find((t) => t.t === 'exit' && Run.target(this.doc, this.n, t.to)?.floor === from); if (e) return this.front(e, 2.4); }
    if (st) return { x: st.x, z: st.z, rot: st.rot || 0 };
    const e = this.things.find((t) => t.t === 'exit'); if (e) return this.front(e, 2.4);
    const c = this.f.cells.values().next().value; return c ? { x: c.i * 2 + 1, z: c.j * 2 + 1, rot: 0 } : { x: 0, z: 0, rot: 0 };
  }
  entrances() {
    const out = [];
    for (const t of this.things) if (t.t === 'exit' && !this.isHidden(t)) { const g = Run.target(this.doc, this.n, t.to); out.push({ id: t.id, x: t.x, z: t.z, r: t.use === 'click' ? 0 : 1.15, to: g?.area || this.id, level: g?.floor != null ? g.floor + 1 : undefined, name: Run.label(this.doc, this.n, t), go: () => this.leave(t), get locked() { return false; } }); }
    return out;
  }
  leave(t) {
    if (!this.ok(t.need)) { toast(t.hint || 'Der Weg ist versperrt.'); G.audio?.play?.('ui_error'); return; }
    const g = Run.target(this.doc, this.n, t.to); if (!g) { toast('Dieser Weg führt nirgendwohin.'); return; }
    if (this.onLeave && (g.back || g.area)) { this.onLeave(); return; }            // Testlauf: zurück in den Editor
    if (g.floor != null) { G.world.load(this.id, { level: g.floor + 1, entry: `ebene:${this.n}` }); return; }
    if (g.area) { G.world.load(g.area, { entry: 'start' }); return; }
    const b = G.character?.dgnBack; if (b && G.world.has(b.area)) G.world.load(b.area, { level: b.level, x: b.x, z: b.z }); else G.world.load(G.world.has('town') ? 'town' : 'greyfields');
  }

  // ---------------------------------------------------------------------------------------------- Signale
  emit(s, on = true) {
    for (const n of String(s || '').split(',').map((x) => x.trim()).filter(Boolean)) { if (on === this.sig.has(n)) continue; if (on) this.sig.add(n); else this.sig.delete(n); this._dirty = true; }
    if (!this._dirty) return; this.mem.sig = [...this.sig];
    if (this._busy) return; this._busy = true; let guard = 0;
    while (this._dirty && guard++ < 24) { this._dirty = false; for (const l of [...this.live]) l.signal?.(); } this._busy = false; G.save?.autosave?.('dungeon');
  }
  after(s, fn) { this.timers.push({ t: s, fn }); }
  on(ev, fn) { this.offs.push(G.events.on(ev, fn)); }

  // ---------------------------------------------------------------------------------------------- Beginn (nach area:enter)
  begin() {
    this.started = true; for (const k of this.edges.keys()) this._armEdge(k); for (const t of this.things) if (!this.isHidden(t)) this._place(t);
    this.on('skill:cast', (e) => { if (e.caster !== G.player) return; for (const l of this.live) l.hit?.(e); });
    this.on('chest:opened', (e) => { for (const l of this.live) if (l.chest === e.chest) l.opened?.(); });
  }
  _fit(t) { const f = fitting(t, this.T), g = f.group; g.position.set(t.x, this.stage.heightAt(t.x, t.z) + (t.y || 0), t.z); g.rotation.y = t.rot || 0; this.stage.group.add(g); g.traverse((o) => { if (o.isMesh && !o.matrixAutoUpdate) o.updateMatrix(); }); g.updateMatrixWorld(true);
    if (f.light) f.lamp = G.lights.add({ x: t.x, y: f.light.y, z: t.z, color: f.light.color, intensity: 13 * f.light.k, distance: 9, flicker: f.flame ? 0.3 : 0.06, priority: 1.2 });
    if (f.flame) f.fire = G.fx.flame(t.x, g.position.y + f.flame.y, t.z, { scale: f.flame.s }); return f; }
  _unfit(f) { f.lamp?.remove?.(); f.fire?.remove?.(); f.dispose(); }
  _use(o) { const h = G.interact?.add({ color: '#f0d9a8', ...o }); if (h) this.handles.push(h); return h; }
  _add(l) { this.live.push(l); l.signal?.(); return l; }
  _place(t) {
    if (t._placed) return; t._placed = true; if (t.again === 'never' && t.emit && this.done(t)) this.emit(t.emit);   // einmalig Erledigtes wirkt nach
    const fn = this['_' + t.t]; if (fn) try { fn.call(this, t); } catch (e) { console.error('[dungeon] ' + t.t, t, e); }
  }

  // ---------------------------------------------------------------------------------------------- Kanten
  _armEdge(k) {
    const e = this.edges.get(k), st = this.stage, d = st.dyn.get(k); if (!d || e._armed) return; e._armed = true; const E = EDGES[e.k], at = { x: d.x, z: d.z }, id = 'k' + k, mem = this.mem.done;
    const open = (o = {}) => { if (st.isOpen(k) && !E.pass) return; const p = G.player.pos, side = (d.info.h ? p.z > d.z : p.x > d.x) ? -1 : 1; st.setOpen(k, true, { side, ...o }); if (o.instant) return; mem[id] = 1; h?.remove(); h = null; if (E.hide) this._uncover(k); if (e.emit) this.emit(e.emit); };
    let h = null;
    if (mem[id] || e.ajar) { st.setOpen(k, true, { instant: true }); return; }
    const dust = () => { G.fx?.burst?.('dust', d.x, 0.3, d.z, { count: 18 }); G.cam?.shake?.(0.12, 0.3); };
    if (e.k === 'door') {
      const locked = () => (e.lock === 'key' ? !this.mem.keys.includes(e.key) : e.lock === 'signal' ? !this.ok(e.need) : false);
      h = this._use({ id: 'tuer' + k, x: d.x, z: d.z, r: 0.95, y: 1.9, label: 'Tür', sub: e.lock === 'key' ? `Verschlossen: ${e.key}` : e.lock ? 'Verriegelt' : '', walk: true,
        onUse: () => { if (this.shut?.has(k)) { toast('Die Tür gibt nicht nach. Nicht, solange der Kampf dauert.'); return; } if (locked()) { toast(e.hint || (e.lock === 'key' ? `Verschlossen. Du brauchst: ${e.key}` : 'Verriegelt. Irgendwo muss es einen Mechanismus geben.')); G.audio?.play?.('ui_error'); return; } sound(d.style === 'holz' ? 'world_gate' : 'world_gate', at); open(); } });
      this._add({ edge: k, signal: () => { if (e.lock === 'signal' && e.need && this.ok(e.need) && !st.isOpen(k) && !this.shut?.has(k)) { sound('world_gate', at); open(); } } });
    } else if (e.k === 'gate' || e.k === 'seal') {
      h = this._use({ id: 'tor' + k, x: d.x, z: d.z, r: 0.95, y: 1.9, label: E.name, sub: 'Versperrt', onUse: () => toast(e.hint || (e.k === 'seal' ? 'Das Siegel hält. Es wartet auf etwas.' : 'Das Gitter sitzt fest. Irgendwo muss es einen Mechanismus geben.')) });
      this._add({ edge: k, signal: () => {
        const on = !!e.need && this.ok(e.need); if (on && !st.isOpen(k) && !this.shut?.has(k)) { sound('world_gate', at); if (e.k === 'seal') G.fx?.burst?.('beam_sparkle', d.x, 1.4, d.z, { count: 24, color: e.color || this.T.leaf.glow }); open(); }
      } });
    } else if (e.k === 'secret') {
      const go = () => { sound('world_break_stone', at); dust(); toast('Ein verborgener Durchgang öffnet sich.'); open(); };
      if (!e.need) h = this._use({ id: 'geheim' + k, x: d.x, z: d.z, r: 0.8, y: 1.4, label: 'Ein Luftzug …', color: '#a8b0b8', enabled: () => dist(G.player.pos, at) < 2.6, onUse: go });
      this._add({ edge: k, signal: () => { if (e.need && this.ok(e.need) && !st.isOpen(k)) go(); } });
    } else if (e.k === 'cracked') {
      let hp = e.hp || 2, t0 = -9;
      const hit = (n) => { if (st.isOpen(k) || this.t - t0 < 0.25) return; t0 = this.t; hp -= n; sound('world_break_stone', at); G.fx?.debris?.('stone', d.x, 1, d.z, { count: hp > 0 ? 4 : 16, strength: 4 }); dust(); if (hp <= 0) { G.cam?.shake?.(0.3, 0.35); open(); } };
      h = this._use({ id: 'riss' + k, x: d.x, z: d.z, r: 0.95, y: 1.5, label: 'Rissige Wand', color: '#c8bfb0', onUse: () => hit(1) });
      this._add({ edge: k, hit: (c) => { const p = G.player, dp = dist(p.pos, at), dt = Number.isFinite(c.x) ? dist(c, at) : 99; if (dt < 2.2 || (dp < 3 && Math.cos(Math.atan2(d.x - p.pos.x, d.z - p.pos.z) - p.rot) > 0.3)) hit(1); } });
    } else if (e.k === 'illusion') {
      this._add({ edge: k, update: () => { if (st.isOpen(k)) return; const p = G.player.pos, a = d.info.h ? Math.abs(p.z - d.z) : Math.abs(p.x - d.x), b = d.info.h ? Math.abs(p.x - d.x) : Math.abs(p.z - d.z); if (a < 0.75 && b < 1) { G.fx?.burst?.('beam_sparkle', d.x, 1.2, d.z, { count: 26, color: this.T.leaf.glow || '#a8c4ff' }); toast('Die Wand war nur ein Trugbild.'); st.setOpen(k, true, { instant: true }); mem[id] = 1; this._uncover(k); if (e.emit) this.emit(e.emit); } } });
    }
  }
  /** Türen eines Raums für einen Kampf schließen / wieder freigeben. */
  _seal(t, on) {
    const st = this.stage; this.shut = this.shut || new Map();
    if (on) { const R = roomOf(this.f, cellAt(t.x), cellAt(t.z)); for (const c of R.values()) for (let d = 0; d < 4; d++) { const k = edgeKey(c.i, c.j, d), q = st.dyn.get(k); if (!q || this.shut.has(k) || !['door', 'gate', 'seal'].includes(q.e.k)) continue; this.shut.set(k, st.isOpen(k)); st.setOpen(k, false); sound('world_gate', q); } return; }
    for (const [k, was] of this.shut) if (was) st.setOpen(k, true); this.shut.clear(); for (const l of this.live) if (l.edge) l.signal?.();
  }

  // ---------------------------------------------------------------------------------------------- Ausgänge und Teleporter
  _exit(t) {
    const f = this._fit(t), name = Run.label(this.doc, this.n, t);
    if (t.look !== 'unsichtbar') this._use({ id: 'aus' + t.id, x: t.x, z: t.z, r: 1.2, y: t.look === 'treppe_ab' || t.look === 'schacht' ? 1.2 : 2.6, label: name, sub: EXIT_LOOKS[t.look], onUse: () => this.leave(t) });
    this._add({ fit: f, signal: () => f.set(this.ok(t.need) ? 1 : 0) });
  }
  _tele(t) {
    const f = this._fit(t); let armed = true;
    this._add({ fit: f, signal: () => f.set(this.ok(t.need) ? 1 : 0), tele: t, hold: () => { armed = false; }, update: () => {
      const p = G.player, d = dist(p.pos, t); if (d > 1.4) { armed = true; return; } if (d > 0.8 || !armed || t.one || !this.ok(t.need)) return;
      const o = this.live.find((l) => l.tele && l.tele !== t && l.tele.pair === t.pair); if (!o) return; armed = false; o.hold();
      G.fx?.burst?.('magic', p.pos.x, 1, p.pos.z, { count: 24 }); sound('world_portal_travel', t); p.placeAt(o.tele.x, o.tele.z, o.tele.rot || p.rot); p.stop?.(); G.cam.snap(); G.fx?.burst?.('magic', o.tele.x, 1, o.tele.z, { count: 24 });
    } });
  }

  // ---------------------------------------------------------------------------------------------- Gegner
  _pick(list, n) { const m = new Map(); for (let k = 0; k < n; k++) { const t = list[Math.floor(Math.random() * list.length)]; m.set(t, (m.get(t) || 0) + 1); } return [...m].map(([type, c]) => ({ type, n: c })); }
  _mix(t) {
    const F = this.T.foes, n = t.n || 6, ok = (L) => L.filter((x) => MONSTER_TYPES[x]);
    if (t.who === 'eigen') return (t.mix || []).filter((m) => MONSTER_TYPES[m.type] && m.n > 0);
    if (t.who === 'swarm' || t.who === 'ranged' || t.who === 'big') return this._pick(ok(F[t.who]), n);
    const big = n >= 5 ? Math.max(1, Math.round(n * 0.14)) : 0, far = n >= 3 ? Math.round(n * 0.22) : 0;
    const L = [...this._pick(ok(F.swarm), n - big - far), ...this._pick(ok(F.ranged), far), ...this._pick(ok(F.big), big)], m = new Map(); for (const e of L) m.set(e.type, (m.get(e.type) || 0) + e.n); return [...m].map(([type, c]) => ({ type, n: c }));
  }
  _spawn(t) {
    const M = G.monsters; let state = 'wait', wave = 0, alive = [], pause = 0, look = 0;
    const send = () => {
      wave++; const emerge = t.when !== 'start' || wave > 1, o = { level: this.level(t), emerge, aggro: emerge, tag: t.id }, mix = this._mix(t), n = mix.reduce((s, m) => s + m.n, 0);
      alive = n ? M.spawnPack('mixed', t.x, t.z, n, { ...o, mix }) || [] : [];
      if (t.elite && wave === (t.waves || 1)) { const q = M.spawnElitePack(t.x, t.z, { rank: t.elite, level: o.level, name: t.name || undefined, aggro: emerge }); if (Array.isArray(q)) alive.push(...q); else if (q) alive.push(q); }
      if (emerge) { G.fx?.burst?.('dust', t.x, 0.3, t.z, { count: 20 }); sound('elite_aggro', t); } state = 'fight';
    };
    if (this.done(t)) { if (!t.back) return; state = 'rest'; pause = t.back * 60; }
    this._add({ foes: () => alive,
      signal: () => { if (state === 'wait' && t.when === 'signal' && t.need && this.ok(t.need)) send(); },
      update: (dt) => {
        if (state === 'wait') { if (t.when === 'start') send(); else if (t.when === 'near' && G.player.alive && dist(G.player.pos, t) < (t.reach || 8) && this._sees(t)) send(); return; }
        if (state === 'pause') { pause -= dt; if (pause <= 0) send(); return; }
        if (state === 'rest') { pause -= dt; if (pause <= 0) { wave = 0; state = 'wait'; } return; }
        if (state !== 'fight' || (look -= dt) > 0) return; look = 0.4; if (alive.some((m) => m && m.alive && !m.removed)) return;
        if (wave < (t.waves || 1)) { state = 'pause'; pause = t.pause ?? 2; return; }
        this.finish(t); if (t.emit) this.emit(t.emit); state = t.back ? 'rest' : 'done'; pause = (t.back || 0) * 60;
      } });
  }
  /** Gleicher Raum oder freie Sicht? (Nichts bricht hinter der Wand hervor.) */
  _sees(t) { const p = G.player.pos; return !G.nav || G.nav.lineClear(p.x, p.z, t.x, t.z, 0.1); }
  _boss(t) {
    if (this.done(t)) { if (t.emit && !this.sig.has(t.emit)) this.emit(t.emit); return; } let b = null, sealed = false;
    const end = () => { if (sealed) { sealed = false; this._seal(t, false); } };
    this._add({ update: () => {
      const p = G.player; if (b) { if (b.state === 'removed' && b.hp > 0) { b = null; end(); } else if (sealed && !p.alive) end(); return; }
      if (!p.alive || !this.ok(t.need) || dist(p.pos, t) > (t.reach || 10) || !this._sees(t)) return;
      const won = () => { end(); this.finish(t); if (t.emit) this.emit(t.emit); G.save?.autosave?.('dungeon'); }, arena = { x: t.x, z: t.z, r: t.arena || 14, level: this.level(t), hooks: {} };
      b = t.who.startsWith('g:') ? G.bosses.spawnGuardian(t.who.slice(2), { x: t.x, z: t.z, r: arena.r, level: arena.level, onDeath: won }) : G.bosses.start(t.who, { arena, x: t.x, z: t.z, level: arena.level, onDeath: won });
      if (t.shut !== false) { sealed = true; this._seal(t, true); }
    } });
  }

  // ---------------------------------------------------------------------------------------------- Figuren
  _npc(t) {
    const id = 'dgn_' + t.id, base = NPCS[t.who]; let here = false, busy = false; const told = () => !!this.mem.done[t.id];
    NPCS[id] = { id, name: t.name || base?.name || 'Fremder', title: t.title ?? '', panel: null, services: [], script: () => {
      const tell = () => { if (!told()) { this.mem.done[t.id] = 1; if (t.emit) this.emit(t.emit); } };
      if (told() && t.after) return { pages: pages(t.after) }; const L = pages(t.lines); if (!L.length) L.push('…');
      return t.answer && !told() ? { pages: L, choices: [{ id: 'ja', label: t.answer, run: (d) => { tell(); const a = pages(t.after); if (a.length) d.script({ pages: a }); else d.close(); } }, { id: 'nein', label: 'Lieber nicht.', run: (d) => d.close() }] } : { pages: L, onRead: tell };
    } };
    G.npcs.register(id, 'npcVillagerMan', t.who);
    this._add({ signal: async () => {
      const want = this.ok(t.need) && !(t.off && this.ok(t.off)); if (want === here || busy) return; busy = true; here = want;
      try { if (want) { const n = await G.npcs.spawn(id, t.x, t.z, t.rot || 0, { like: t.who }); if (this.dead) G.npcs.remove(id); else if (n && this.live.length > 1 && this.t > 1) G.fx?.burst?.('beam_sparkle', t.x, 1, t.z, { count: 20 }); } else { G.fx?.burst?.('beam_sparkle', t.x, 1, t.z, { count: 20 }); G.npcs.remove(id); } } catch (e) { console.error('[dungeon] Figur', e); } busy = false;
    } });
  }

  // ---------------------------------------------------------------------------------------------- Schätze
  _give(items, t) {
    for (const q of items || []) {
      let it = null; try { it = q.id?.startsWith('art:') ? G.items.generate({ slot: q.id.slice(4) === 'beliebig' ? undefined : q.id.slice(4), rarity: q.rarity || undefined, ilvl: this.level(t) }) : G.catalog.items.createItemInstance(q.id, { count: q.n || 1, rarity: q.rarity || undefined, ilvl: this.level(t) }); } catch (e) { console.error('[dungeon] Gegenstand', q, e); }
      if (it) G.loot.drop(it, t.x + Math.sin(t.rot || 0) * 0.7, t.z + Math.cos(t.rot || 0) * 0.7, { fromX: t.x - Math.sin(t.rot || 0), fromZ: t.z - Math.cos(t.rot || 0) });
    }
  }
  _chest(t) {
    const sid = 'dgn' + t.id, isDone = this.done(t), key1 = `${G.world.current.id}:${G.world.current.seed}:${G.world.current.level}`, ws = G.character?.worldState?.[key1];
    if (!isDone && ws) { const i = ws.indexOf(sid); if (i >= 0) ws.splice(i, 1); } else if (isDone && G.character) { const w = G.character.worldState || (G.character.worldState = {}); (w[key1] = w[key1] || []).includes(sid) || w[key1].push(sid); }
    const c = G.chests.place(t.look || 'normal', t.x, t.z, { rot: t.rot || 0, level: this.level(t), id: sid, label: t.name || undefined, sub: t.key ? `Verschlossen: ${t.key}` : t.need ? 'Versiegelt' : undefined,
      guard: () => { if (t.key && !this.mem.keys.includes(t.key)) { toast(`Verschlossen. Du brauchst: ${t.key}`); G.audio?.play?.('ui_error'); return false; } if (!this.ok(t.need)) { toast('Die Truhe ist versiegelt.'); G.audio?.play?.('ui_error'); return false; } return true; },
      onOpen: () => { this.finish(t); if (t.emit) this.emit(t.emit); },
      loot: t.fill === 'zufall' || !t.fill ? null : (rec, front, roll) => { if (t.fill === 'beides') roll(); this._give(t.items, t); if (t.gold > 0) G.loot.dropGold(t.gold, front.x, front.z, { fromX: t.x, fromZ: t.z }); } });
    this._add({ chest: c });
  }
  _item(t) {
    if (this.done(t)) return; let f = null, h = null;
    const take = () => {
      h?.remove(); this._unfit(f); this.live.splice(this.live.indexOf(l), 1); this.finish(t); G.fx?.burst?.('gold', t.x, 0.7, t.z, { count: 14, light: false }); G.fx?.lightFlash?.(t.x, 1, t.z, 0xffd9a0, 14, 6, 0.4); sound('loot_item_pickup', t);
      const ch = G.character;
      if (t.give === 'key') { if (!this.mem.keys.includes(t.name)) this.mem.keys.push(t.name); }
      else if (t.give === 'gold') { ch.gold = (ch.gold || 0) + (t.gold || 0); G.events.emit('gold:changed', { gold: ch.gold, delta: t.gold || 0 }); }
      else if (t.give === 'item') this._give(t.items, t);
      else if (t.give === 'quest' && t.quest) G.events.emit('item:pickup', { item: { id: t.quest, questItem: t.quest, name: t.name } });
      if (t.text) say(t.name, t.text); else toast(t.give === 'gold' ? `${t.name || 'Gold'}: ${t.gold}` : t.name || 'Gefunden');
      if (t.emit) this.emit(t.emit); G.save?.autosave?.('dungeon');
    };
    const l = { signal: () => {
      const on = this.ok(t.need); if (on && !f) { f = l.fit = this._fit(t); if (t.glow !== false) f.lamp = G.lights.add({ x: t.x, y: 0.9, z: t.z, color: '#ffd9a0', intensity: 4, distance: 3.5, flicker: 0.06 }); h = this._use({ id: 'fund' + t.id, x: t.x, z: t.z, r: 0.7, y: 1, label: t.name || 'Fund', color: '#ffe2a0', object: f.group, onUse: take }); }
    }, glint: 0, update: (dt) => { if (!f || t.glow === false || (l.glint -= dt) > 0) return; l.glint = 1.1; if (dist(G.player.pos, t) < 22) G.fx?.burst?.('glint', t.x, 0.7, t.z, { count: 2, light: false }); } }; this._add(l);
  }
  _barrel(t) {
    for (let k = 0; k < (t.n || 1); k++) { const a = k * 2.4 + t.x, d = k ? (t.spread || 1) * Math.sqrt(k / (t.n || 1)) : 0, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (!G.nav.isWalkable(x, z, 0.2)) continue; G.destructibles.place(t.kind || 'barrel', x, z, { id: `dgn${t.id}_${k}`, rot: a * 3 }); }
  }
  _shrine(t) { G.shrines.place(t.kind || 'damage', t.x, t.z, { rot: t.rot || 0, id: 'dgn' + t.id }); }
  _rest(t) {
    let f = null, h = null; const col = addCollider(t.x, t.z, 0.6);
    this._add({ free: () => removeCollider(col), signal: () => {
      if (f || !this.ok(t.need)) return; const l = this.live.find((q) => q.restOf === t.id) || {}; f = l.fit = this._fit(t); this.fires = [...(this.fires || []), f];
      h = this._use({ id: 'rast' + t.id, x: t.x, z: t.z, r: 0.9, y: 1.3, label: 'Ruhefeuer', sub: 'Rasten', color: '#ffc27a', onUse: () => {
        const p = G.player; p.hp = p.maxHp; if (p.resourceKind === 'mana') p.resource = p.resourceMax; const ps = G.combat?.player; if (ps) ps.checkpoint = { area: this.id, level: this.n + 1, x: p.pos.x, z: p.pos.z, kind: 'waypoint', name: 'Ruhefeuer, ' + this.f.name };
        G.fx?.burst?.('heal', p.pos.x, 0.9, p.pos.z, { count: 30 }); toast('Du rastest. Hierher kehrst du nach dem Tod zurück.'); if (t.emit) this.emit(t.emit); G.save?.autosave?.('dungeon'); } });
    } });
  }

  // ---------------------------------------------------------------------------------------------- Rätsel
  _text(t) { const f = this._fit(t); this._use({ id: 'text' + t.id, x: t.x, z: t.z, r: 0.8, y: 1.3, label: t.name || 'Inschrift', sub: 'Lesen', object: f.group, onUse: () => say(t.name, t.text || '…', { onRead: () => t.emit && this.emit(t.emit) }) }); this._add({ fit: f }); }
  _lever(t) {
    const f = this._fit(t), plate = t.look === 'platte', is = () => !!t.emit && this.sig.has(t.emit); let left = 0, over = false;
    const flip = () => {
      if (!this.ok(t.need)) { toast('Es rührt sich nichts.'); return; } const on = t.mode === 'wechsel' ? !is() : true; if (on && is() && t.mode !== 'zeit') return;
      sound('world_lever', t); left = on && t.mode === 'zeit' ? t.time || 10 : 0; f.set(on ? 1 : 0); this.emit(t.emit, on);
    };
    if (!plate) this._use({ id: 'hebel' + t.id, x: t.x, z: t.z, r: 0.7, y: 1.4, label: t.name || (t.look === 'rune' ? 'Runenstein' : 'Hebel'), object: f.group, enabled: () => t.mode !== 'einmal' || !is(), onUse: flip });
    f.set(is() ? 1 : 0, true);
    this._add({ fit: f, signal: () => f.set(is() ? 1 : 0), update: (dt) => {
      if (left > 0 && (left -= dt) <= 0) { sound('world_gate', t); this.emit(t.emit, false); } if (!plate) return;
      const p = G.player.pos, on = Math.abs(p.x - t.x) < 0.95 && Math.abs(p.z - t.z) < 0.95; if (on && !over) flip(); else if (on && t.mode === 'zeit') left = Math.max(left, t.time || 10); over = on;
    } });
  }
  _zone(t) {
    if (this.done(t)) return; let gone = false;
    this._add({ update: () => { if (gone || !this.ok(t.need) || dist(G.player.pos, t) > (t.reach || 2.5)) return; gone = true; this.finish(t); if (t.name) G.ui?.banner?.(t.name, t.text || ''); if (t.emit) this.emit(t.emit); } });
  }
  _trap(t) {
    const f = this._fit(t), r = t.reach || 1.4, k = t.kind || 'stacheln', el = { stacheln: 'physical', feuer: 'fire', gift: 'shadow', blitz: 'lightning', frost: 'cold' }[k]; let wait = t.when === 'takt' ? (t.phase || 0) + 0.5 : 0, warn = -1, up = 0;
    const armed = () => this.ok(t.need) && !(t.off && this.ok(t.off)), near = () => dist(G.player.pos, t) < 26;
    const strike = () => {
      if (near()) { if (k === 'stacheln') { f.set(1); up = 0.55; sound('world_gate', t); G.fx?.burst?.('dust', t.x, 0.1, t.z, { count: 6 }); } else { G.fx?.burst?.({ feuer: 'fire', gift: 'poison', blitz: 'shock_spark', frost: 'frost_mist' }[k], t.x, 0.3, t.z, { count: 26, radius: r * 0.6 }); G.fx?.lightFlash?.(t.x, 1, t.z, TRAP_COLORS[k], 16, r * 3 + 3, 0.35); if (k === 'feuer') G.fx?.decal?.('scorch', t.x, t.z, { size: r * 1.4, life: 6 }); if (k === 'gift') G.fx?.patch?.('poison', t.x, t.z, r, 1.6); if (k === 'blitz') G.fx?.bolt?.(t.x, 4, t.z, t.x, 0.1, t.z, { color: TRAP_COLORS.blitz }); } }
      const p = G.player; if (p.alive && dist(p.pos, t) < r + 0.25) G.combat.damage(p, { amount: p.maxHp * (t.power ?? 18) / 100, element: el, scaled: true, faction: 'enemy', unblockable: true, ignoreArmor: true, source: null });
      if (t.foes !== false) for (const m of G.spatial.queryCircle ? G.spatial.queryCircle(t.x, t.z, r, 'enemy', []) : []) if (m.alive && m.kind !== 'boss') G.combat.damage(m, { amount: m.maxHp * (t.power ?? 18) / 100, element: el, scaled: true, faction: 'hero', source: null });
    };
    this._add({ fit: f, update: (dt) => {
      if (up > 0 && (up -= dt) <= 0) f.set(0);
      if (warn >= 0) { if ((warn -= dt) < 0) { strike(); wait = t.every || 3; } return; }
      if (wait > 0) { wait -= dt; return; } if (!armed()) return;
      if (t.when === 'tritt' && dist(G.player.pos, t) > r) return; warn = t.delay ?? 0.8; if (near()) G.fx?.telegraph?.('circle', { x: t.x, z: t.z, r, delay: warn, faint: t.when === 'takt' });
    } });
  }

  // ---------------------------------------------------------------------------------------------- je Bild
  update(dt) {
    if (!this.started) { if (G.state === 'playing' && G.world.built?.run === this && !G.world.loadingPromise) this.begin(); else return; }
    if (dt <= 0) return; this.t += dt;
    for (let i = this.timers.length - 1; i >= 0; i--) if ((this.timers[i].t -= dt) <= 0) this.timers.splice(i, 1)[0].fn();
    for (const l of [...this.live]) { l.update?.(dt); l.fit?.update(dt); } for (const f of this.fires || []) f.update(dt);
    // Glut und Giftsud
    this._liq = (this._liq || 0) - dt; if (this._liq <= 0) { this._liq = 0.5; const p = G.player, l = p.alive && !p.rolling && LIQUIDS[this.stage.liquidAt(p.pos.x, p.pos.z)]; if (l?.hurt) { G.combat.damage(p, { amount: p.maxHp * 0.035, element: l.hurt, scaled: true, faction: 'enemy', unblockable: true, ignoreArmor: true, source: null, isDot: true }); G.fx?.burst?.(l.hurt === 'fire' ? 'fire' : 'poison', p.pos.x, 0.2, p.pos.z, { count: 8, scale: 0.6, light: false }); } }
  }
  dispose() {
    this.dead = true; this.mem.sig = [...this.sig]; for (const o of this.offs) typeof o === 'function' && o(); for (const l of this.live) { if (l.fit) this._unfit(l.fit); l.free?.(); } for (const f of this.fires || []) this._unfit(f); for (const h of this.handles) h.remove?.(); this.live = []; this.offs = [];
    for (const t of this.things) if (t.t === 'npc') delete NPCS['dgn_' + t.id];
  }
}
