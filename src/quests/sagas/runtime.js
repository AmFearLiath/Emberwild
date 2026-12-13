// G.sagas: Erzählungen im Spiel. Der Planer (generator.js) liefert fertige Pläne, hier werden sie gespielt: Angebote der
// Dorfbewohner, laufende Abschnitte, Schauplätze und Figuren in der aktuellen Provinz, Entscheidungen, Lohn, Nachhall.
//
//   Stand im Charakter: character.sagas = { v, count, active: [Lauf], offers: { pid: { stamp, n, list } }, heirs, log,
//     bonds, threads, frags, echo, seen, tracked }.  Lauf = { id, plan, at, flags, done, clues, notes, since }
//   Angebote stehen nur als { seed, arc, heir } im Stand und werden beim Betreten wiederhergestellt (gleicher Samen,
//   gleiche Erzählung); angenommene Pläne liegen ganz darin.
//
//   offersOf(npcId) · accept(plan) · scriptFor(npcId) · optionsFor(npcId) · markFor(npcId) · targets() · rows()
//   track(id) · abandon(id) · echoes(pid, role) · travelMenu(pid) · onMap()
//   Ereignisse: quest:accepted / quest:updated / quest:completed mit questId = Id der Erzählung, saga:choice
import { G } from '../../core/G.js';
import { loadWorld, world as worldManifest, provinceById } from '../../data/worldIndex.js';
import { nodeState } from '../../data/provinceNodes.js';
import { NPCS, DIALOGUE } from '../../data/text/dialogue.js';
import { registerFigure, registerVillager } from '../../world/villageFolk.js?v=2';
import { planOffers, planSaga, PLAN_VERSION } from './generator.js';
import { pages } from './stage.js';
import { THREADS, nextFragment } from './threads.js';
import { SagaScene } from './scene.js';

export const MAX_ACTIVE = 3;
const FARE = 15;              // teuerste Reise zu Fuß (ui/travelModal.js)
const T = (key, de, p = {}) => { const t = G.t?.(`saga.${key}`, p); return t && t !== `saga.${key}` ? t : de.replace(/\{(\w+)\}/g, (_, k) => p[k] ?? ''); };
const gold = (n) => { if (!n) return; const c = G.character; if (n > 0 && G.inventory?.addGold) G.inventory.addGold(n, 'quest'); else if (c) c.gold = Math.max(0, (c.gold || 0) + n); };

export const BONDS = { volk: 'Dörfer', orden: 'Orden der Stille', krone: 'Krone von Malsken', tiefe: 'Uldrun' };

export class Sagas {
  constructor() {
    this._plans = new Map();      // pid → Angebote der Provinz (aufgelöst)
    this.scene = new SagaScene(this);
    this._t = 0;
    this._npcT = 0;
  }

  init() {
    const on = (n, f) => G.events.on(n, (p) => { try { f(p || {}); } catch (e) { console.error(`[sagas] ${n}`, e); } });
    on('area:enter', ({ id }) => this._enter(id));
    on('area:exit', () => this.scene.clear());
    on('state:changed', ({ to }) => {
      if (to === 'menu' || to === 'create') { this.scene.clear(); this._plans.clear(); }
      else if (to === 'playing' && G.character && this._char !== G.character) { this._char = G.character; this._plans.clear(); this._enter(G.world?.id); }
    });
    on('node:rung', ({ provinceId }) => this._nodeRung(+provinceId));
    on('flag:changed', ({ key }) => { if (key === 'aleitShard') this._enter(G.world?.id); });
    NPCS.sagaTell = { id: 'sagaTell', name: '', title: '', panel: null, services: [] };
    DIALOGUE.sagaTell = [{ when: 'default', lines: ['…'] }];
    G.debug.sagas = {
      offer: (arc, o = {}) => this._debugOffer(arc, o), list: () => this.data.active.map((s) => ({ id: s.id, title: s.plan.title, at: s.at, obj: this.beat(s)?.obj })),
      skip: (id) => { const s = this.run(id) || this.data.active[0]; if (s) { const b = this.beat(s); if (b?.choices) this.choose(s, b, b.choices[0].id); else this.advance(s); } return s && this.beat(s)?.obj; },
      scene: () => this.scene.describe(), reroll: () => { delete this.data.offers[this.pid]; this._plans.delete(this.pid); this._enter(G.world?.id); },
    };
  }

  // ------------------------------------------------------------------------------------------------ Stand
  get data() {
    const c = G.character;
    if (!c) return this._none ||= { active: [], offers: {}, heirs: [], log: [], bonds: {}, threads: {}, frags: [], echo: {}, seen: {}, count: 0 };
    const d = c.sagas && typeof c.sagas === 'object' ? c.sagas : (c.sagas = {});
    if (d.v !== PLAN_VERSION) {
      d.v = PLAN_VERSION;
      d.active = Array.isArray(d.active) ? d.active.filter((s) => s?.plan?.beats?.some((b) => b.id === s.at)) : [];
      for (const k of ['heirs', 'log', 'frags']) if (!Array.isArray(d[k])) d[k] = [];
      for (const k of ['bonds', 'threads', 'echo', 'seen']) if (!d[k]) d[k] = {};
      d.offers = {};
      d.count |= 0;
    }
    return d;
  }
  /** Provinz, in der der Held gerade steht (0: in keiner Provinz-Zone, etwa in den Wendelauen). */
  get pid() { return G.world?.id === 'province' ? +((G.playerZone || G.character?.playerZone)?.id || 0) : 0; }
  get open() { return !!G.quests?.flag?.('aleitShard'); }      // erst mit Splitter
  run(id) { return this.data.active.find((s) => s.id === id) || null; }
  beat(s) { return s?.plan.beats.find((b) => b.id === s.at) || null; }
  place(s, b = this.beat(s)) { return b?.place ? s.plan.places[b.place] : null; }
  here(s) { const b = this.beat(s); return !!b && b.pid === this.pid && this.pid > 0; }
  /** Figur-Id eines Abschnitts in der Welt ('@m' → eigene Figur der Erzählung). */
  npcId(s, who) { return who?.[0] === '@' ? `${s.id}_${who.slice(1)}` : who || null; }
  who(s, who) { return who?.[0] === '@' ? s.plan.figures[who.slice(1)] : null; }

  _world() {
    const m = worldManifest(), Q = G.quests, d = this.data;
    if (!m) return null;
    const done = (id) => Q?.state?.(id) === 'done';
    const open = [], veil = [];
    for (const p of m.provinces) { if (p.status === 'active') { if (p.burg) open.push(p); } else if (p.pole) veil.push(p.pole); }
    return {
      provinces: open, veil, nodeState, bonds: d.bonds, seen: d.seen,
      story: { tiefe: done('intoHollow'), bauer: done('firstBuilders'), knoten: done('threeNodes'), glut: done('vaelithUnbound'), orden: done('orderOfSilence'), station: done('silentStation'), schwur: done('oathAtTheSeal') },
    };
  }

  // ------------------------------------------------------------------------------------------------ Betreten
  async _enter(area) {
    this.scene.clear();
    if (!G.character || !area) return;
    if (area === 'province' && this.open) {
      const tok = this._tok = {};
      try { await loadWorld(); } catch (e) { console.warn('[sagas] Weltdaten', e); return; }
      if (this._tok !== tok || G.world?.id !== 'province') return;
      const pid = this.pid;
      this._makeOffers(pid);
      // Läufe an einem Knoten, der inzwischen schon klingt
      for (const s of this.data.active.slice()) this._checkNode(s);
    }
    this.scene.refresh();
    this._touch();
  }

  /** Angebote des Dorfes: fest, bis zwei weitere Erzählungen zu Ende sind oder alle angenommen wurden. */
  _makeOffers(pid) {
    const d = this.data, origin = provinceById(pid), w = this._world();
    if (!origin || !w || pid === 1) return;
    let o = d.offers[pid];
    if (!o || (d.count > o.stamp && (!o.list.length || d.count - o.stamp >= 2))) {
      const n = (o?.n || 0) + 1;
      const avoid = new Set([...d.active.map((s) => s.plan.arc), ...d.log.slice(-4).map((l) => l.arc)]);
      const titles = new Set([...d.active.map((s) => s.plan.title), ...d.log.map((l) => l.title)]);
      const heir = d.heirs.find((h) => !h.pid && d.count >= h.after && h.from.pid !== pid) || d.heirs.find((h) => h.pid === pid) || null;
      const seed = `${G.character.seed || G.character.id || G.character.name || 'held'}:${pid}:${n}`;
      const plans = planOffers(w, { seed, origin, count: 2 + (heir ? 1 : 0), avoid, titles, heir });
      if (heir) heir.pid = pid;
      o = d.offers[pid] = { stamp: d.count, n, list: plans.map((p) => ({ id: p.id, seed: p.seed, arc: p.arc, heir: p.sequel ? heir : undefined })) };
      this._plans.set(pid, plans);
      G.save?.write?.('character');
    } else if (!this._plans.has(pid)) {
      // Wiederherstellen; hat sich die Welt seither geändert, kann sich die Besetzung verschieben. Das ist erlaubt,
      // solange niemand sie angenommen hat.
      this._plans.set(pid, o.list.map((e) => { const p = planSaga(w, { seed: e.seed, origin, arc: e.arc, heir: e.heir }); p.id = e.id; return p; }));
    }
  }
  offersHere() { return this.open ? this._plans.get(this.pid) || [] : []; }
  offersOf(npcId) { return this.offersHere().filter((p) => p.giver.id === npcId); }

  // ------------------------------------------------------------------------------------------------ Verlauf
  accept(plan) {
    const d = this.data;
    if (this.run(plan.id) || d.active.length >= MAX_ACTIVE) return null;
    const s = { id: plan.id, plan, at: plan.beats[0].id, flags: {}, done: {}, clues: [], notes: [], since: Date.now() };
    d.active.push(s);
    d.tracked = s.id;
    const o = d.offers[plan.origin];
    if (o) o.list = o.list.filter((e) => e.id !== plan.id);
    const list = this._plans.get(plan.origin);
    if (list) this._plans.set(plan.origin, list.filter((p) => p.id !== plan.id));
    const h = d.heirs.findIndex((x) => x.pid === plan.origin && x.arc === plan.arc);
    if (plan.sequel && h >= 0) d.heirs.splice(h, 1);
    // Zehrgeld: Das Reisen darf nie am Geld scheitern
    const fare = FARE * Math.max(1, plan.route.length - 1);
    gold(fare);
    G.ui?.toast?.(T('fare', 'Zehrgeld für den Weg: {n} Gold', { n: fare }), 4);
    G.quests?._banner?.(T('begins', 'Eine Erzählung beginnt'), plan.title);
    G.audio?.play?.('ui_confirm');
    G.events.emit('quest:accepted', { questId: s.id });
    this._checkNode(s);
    this._sync('quest');
    return s;
  }

  abandon(id) {
    const d = this.data, i = d.active.findIndex((s) => s.id === id);
    if (i < 0) return;
    const s = d.active[i];
    d.active.splice(i, 1);
    d.log.push({ id: s.id, arc: s.plan.arc, title: s.plan.title, left: true, places: this._routeNames(s.plan) });
    if (d.tracked === id) d.tracked = d.active[0]?.id || null;
    this._sync('quest');
  }

  /** Zum nächsten Abschnitt (next: Ziel einer Wahl). */
  advance(s, next = null) {
    const b = this.beat(s);
    if (!b || b.kind === 'end') return;
    if (b.log) s.notes.push(b.log);
    if (b.set) s.flags[b.set] = 1;
    s.at = next || b.next || 'end';
    const n = this.beat(s);
    if (!n || n.kind === 'end') { this._finish(s, n); return; }
    if (n.pid !== b.pid) {
      const have = G.character?.gold || 0;
      if (have < FARE) { gold(FARE - have); G.ui?.toast?.(T('fare_more', 'Jemand steckt dir Geld für den Weg zu.'), 3.5); }
    }
    this._checkNode(s);
    G.events.emit('quest:updated', { questId: s.id });
    if (this.run(s.id)) this._say(this.beat(s).obj);
    this._sync('quest');
  }

  choose(s, b, choiceId) {
    const c = b.choices?.find((x) => x.id === choiceId);
    if (!c || this.beat(s) !== b) return null;
    if (c.flag) s.flags[c.flag] = 1;
    s.notes.push(c.label);
    const bonds = this.data.bonds;
    for (const [k, v] of Object.entries(c.bond || {})) if (v) bonds[k] = Math.max(-10, Math.min(10, (bonds[k] || 0) + v));
    if (c.gold) gold(c.gold);
    if (c.right) { s.flags.klug = 1; G.progression?.addXp?.(Math.round((G.progression.xpToNext || 100) * 0.05), { raw: true, reason: 'quest' }); }
    if (c.sequel) this.data.heirs.push({ ...c.sequel, title: s.plan.title, from: { pid: s.plan.origin, name: s.plan.places.A.name }, after: this.data.count + 1 });
    G.events.emit('saga:choice', { questId: s.id, beat: b.id, choice: c.id });
    this.advance(s, c.next);
    return c;
  }

  _checkNode(s) {
    const b = this.beat(s);
    if (b?.kind === 'node' && nodeState(b.pid) === 'ringing') { this.advance(s); this.tell(s, b.done, b.label); }
  }
  _nodeRung(pid) { for (const s of this.data.active.slice()) if (this.beat(s)?.pid === pid) setTimeout(() => this._checkNode(s), 2600); }

  _finish(s, end) {
    const d = this.data, plan = s.plan;
    d.active = d.active.filter((x) => x !== s);
    d.count++;
    d.seen[plan.arc] = (d.seen[plan.arc] || 0) + 1;
    if (d.tracked === s.id) d.tracked = d.active[0]?.id || null;
    // Nachhall im Dorf
    const echo = (end?.echo || []).filter((e) => !e.if || pages([e], s.flags).length).map((e) => e.t);
    if (echo.length) d.echo[plan.origin] = [...(d.echo[plan.origin] || []), echo[0]].slice(-4);
    // Bruchstück der großen Erzählung
    const tid = end?.threads?.find((t) => pages([{ if: t.if, t: 'x' }], s.flags).length)?.id || end?.thread;
    const frag = nextFragment(d.threads, tid);
    if (frag) { d.threads[frag.thread] = frag.n; d.frags.push({ thread: frag.thread, n: frag.n }); }
    const rw = this._reward(s, frag);
    d.log.push({ id: s.id, arc: plan.arc, title: plan.title, summary: plan.summary, places: this._routeNames(plan), notes: s.notes, clues: s.clues, echo: echo[0] || null, frag: frag ? { thread: frag.thread, n: frag.n } : null, reward: rw });
    if (d.log.length > 40) d.log.splice(0, d.log.length - 40);
    G.ui?.notify?.({ kind: 'quest', kicker: T('ends', 'Erzählung beendet'), title: plan.title });
    const p = G.player;
    if (p) { G.fx?.burst?.('levelup', p.pos.x, 1.0, p.pos.z, { count: 24, scale: 0.8 }); G.fx?.burst?.('gold', p.pos.x, 1.4, p.pos.z, { count: 14 }); }
    G.audio?.music?.stinger?.('quest');
    G.events.emit('quest:completed', { questId: s.id });
    if (frag) setTimeout(() => this._fragment(frag), 1200);
    if (this.pid && d.offers[this.pid]) this._makeOffers(this.pid);
    this._sync('quest');
  }

  _reward(s, frag) {
    const lv = Math.max(1, G.character?.level || 1), w = s.plan.weight, b = this.data.bonds;
    const g = Math.round(w * (1.6 + lv * 0.3) * (1 + Math.min(0.25, Math.max(0, b.volk || 0) * 0.05)) / 5) * 5;
    const xp = Math.round((G.progression?.xpToNext || lv * 100) * Math.min(0.55, w / 190));
    gold(g);
    if (xp) G.progression?.addXp?.(xp, { raw: true, reason: 'quest' });
    this._item(s.flags.klug || s.plan.sequel ? 'rare' : Math.random() < 0.5 ? 'rare' : 'magic');
    if (frag && frag.n === frag.of) this._item('legendary', THREADS[frag.thread].slot);
    return { gold: g, xp };
  }

  _item(rarity, slot) {
    const p = G.player, c = G.character;
    if (!p || !G.items?.rollQuestReward) return;
    try {
      const it = G.items.rollQuestReward({ rarity, slot, level: (c?.level || 1) + 1, cls: p.cls || c?.cls, difficulty: c?.difficulty })?.[0]?.item;
      if (it && G.loot?.drop && G.world?.current) G.loot.drop(it, p.pos.x, p.pos.z, { burst: true });
      else if (it) G.inventory?.add?.(it);
    } catch (e) { console.error('[sagas] Belohnung', e); }
  }

  _fragment(f) {
    const th = THREADS[f.thread];
    G.ui?.toast?.(`${T('fragment', 'Bruchstück')}: ${f.title} (${f.n}/${f.of})`, 5);
    if (G.state !== 'playing') return;
    const list = [f.text];
    if (f.n === f.of) list.push(T('thread_done', 'Dieser Faden ist zu Ende gesponnen. Etwas davon bleibt dir.'));
    G.ui.whenCalm(() => this._narrate(f.title, `${th.title} · ${f.n}/${f.of}`, list));
  }

  _routeNames(plan) { return plan.route.map((k) => plan.places[k].name); }
  _say(text) { if (text) G.ui?.toast?.(`❧ ${text}`, 5); }
  _sync(reason) { this.scene.refresh(); this._touch(); if (reason) G.save?.autosave?.(reason); }
  _touch() { this.sig = (this.sig || 0) + 1; if (G.quests?.markers) G.quests.markers.dirty = true; G.events.emit('quest:updated', {}); }

  // ------------------------------------------------------------------------------------------------ Gespräche
  /** Erzählerstimme: Seiten ohne Gegenüber (Funde, Ausgang von Kämpfen). */
  tell(s, text, title) {
    const list = pages(text, s.flags);
    if (!list.length || G.state !== 'playing') return;
    // nach Kämpfen und Funden: erst lesen lassen, wenn niemand mehr angreift
    G.ui.whenCalm(() => this._narrate(title || s.plan.title, s.plan.title, list));
  }
  _narrate(name, title, list, o = {}) {
    if (G.dialogue?.isOpen) { setTimeout(() => this._narrate(name, title, list, o), 600); return; }
    NPCS.sagaTell.name = name; NPCS.sagaTell.title = title === name ? T('tale', 'Erzählung') : title;
    G.dialogue?.open?.('sagaTell', { script: { pages: list, ...o } });
  }

  /** Was diese Figur gerade in einer laufenden Erzählung zu sagen hat (beginnt von selbst beim Ansprechen). */
  scriptFor(npcId) {
    const list = this.data.active.filter((s) => { const b = this.beat(s); return this.here(s) && b.kind === 'talk' && this.npcId(s, b.who) === npcId; });
    const s = list.find((x) => x.id === this.data.tracked) || list[0];
    return s ? this._script(s) : null;
  }
  _script(s) {
    const b = this.beat(s);
    const list = pages(b.say, s.flags);
    if (!b.choices) return { pages: list, onRead: () => { if (this.beat(s) === b) this.advance(s); } };
    return {
      pages: list,
      choices: b.choices.map((c) => ({
        id: c.id, label: c.label,
        run: (dlg) => { const r = this.choose(s, b, c.id); if (r) dlg.script({ pages: pages(r.say, s.flags) }); },
      })),
    };
  }

  /** Knöpfe im gewöhnlichen Gespräch: Anliegen dieser Person und offene Gespräche. */
  optionsFor(npcId) {
    const out = [];
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (this.here(s) && b.kind === 'talk' && this.npcId(s, b.who) === npcId) out.push({ id: `saga:${s.id}`, label: s.plan.title, title: b.obj, run: (dlg) => dlg.script(this._script(s)) });
    }
    for (const p of this.offersOf(npcId)) {
      out.push({ id: `sagaoffer:${p.id}`, label: `! ${p.title}`, title: p.hook, run: (dlg) => dlg.script(this._offerScript(p)) });
    }
    return out;
  }
  _offerScript(p) {
    const full = this.data.active.length >= MAX_ACTIVE;
    const say = p.offer.slice();
    if (full) say.push(T('full', 'Du denkst an die drei Geschichten, die du schon mit dir trägst. Erst muss eine davon zu Ende gehen.'));
    return {
      pages: say,
      choices: [
        ...(full ? [] : [{ id: 'accept', label: p.accept, run: (dlg) => { this.accept(p); dlg.close(); } }]),
        { id: 'later', label: T('later', 'Ein andermal.'), run: (dlg) => dlg.close() },
      ],
    };
  }

  markFor(npcId) {
    if (this.data.active.some((s) => { const b = this.beat(s); return this.here(s) && b.kind === 'talk' && this.npcId(s, b.who) === npcId; })) return '?';
    return this.offersOf(npcId).length ? '!' : null;
  }

  /** Zeilen, die ein Dorf über vergangene Taten des Helden sagt. */
  echoes(pid, role) {
    const l = this.data.echo?.[pid] || [];
    if (!l.length) return [];
    return [l[(l.length - 1 + role.length) % l.length]];
  }

  // ------------------------------------------------------------------------------------------------ Anzeige
  track(id) { this.data.tracked = id && this.run(id) ? id : null; this._touch(); G.save?.write?.('character'); }
  get tracked() { const t = this.data.tracked; return t && this.run(t) ? t : null; }

  /** Ziele für Marker, Minikarte und Pfeil. */
  targets() {
    const out = [], P = this.pid;
    for (const s of this.data.active) {
      const b = this.beat(s);
      const focus = s.id === this.tracked;
      if (this.here(s)) {
        const at = this.scene.locate(s, b);
        if (at) out.push({ questId: s.id, x: at.x, z: at.z, r: at.r || 4, label: at.label || s.plan.title, kind: b.kind === 'talk' ? 'npc' : b.kind === 'fight' ? 'danger' : 'quest', glyph: b.kind === 'talk' ? '?' : null, focus });
      } else {
        const w = P ? G.world?.current?.built?.poiSpots?.waystone : G.signposts?.here?.[0];
        if (w) out.push({ questId: s.id, x: w.x, z: w.z, r: 3, label: T('travel', 'Reise nach {name}', { name: this.place(s, b)?.name }), kind: 'entrance', route: true, focus });
      }
    }
    for (const p of this.offersHere()) {
      const n = G.npcs?.get?.(p.giver.id);
      if (n) out.push({ questId: p.id, x: n.pos.x, z: n.pos.z, r: 2, label: p.giver.name, kind: 'npc', glyph: '!', focus: false });
    }
    return out;
  }

  /** Zeilen der Aufgabenanzeige. */
  rows() {
    const p = G.player, list = G.quests?.markers?._list || [];
    return this.data.active.map((s) => {
      const b = this.beat(s), here = this.here(s);
      const t = list.find((x) => x.questId === s.id);
      const d = t && p ? Math.round(Math.hypot(t.x - p.pos.x, t.z - p.pos.z)) : null;
      const n = b.kind === 'search' ? `${this.scene.found(s, b)}/${b.finds.length}` : '';
      return { id: s.id, title: `❧ ${s.plan.title}`, text: b.obj, n: here ? n : '', d: here ? (d != null && d > 4 ? `${d} m` : '') : this.place(s, b)?.prov || '', focus: s.id === this.tracked, flash: false };
    }).sort((a, b) => b.focus - a.focus);
  }

  /** Für die Weltkarte: Provinzen mit offenen Zielen und der Weg der verfolgten Erzählung. */
  onMap() {
    const pins = new Map();
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (!b.pid) continue;
      const e = pins.get(b.pid) || pins.set(b.pid, { pid: b.pid, list: [], focus: false }).get(b.pid);
      e.list.push({ title: s.plan.title, obj: b.obj });
      if (s.id === this.tracked) e.focus = true;
    }
    for (const e of [...(G.packs?.onMap?.() || []), ...(G.quests?.onMap?.() || [])]) {
      const have = pins.get(e.pid);
      if (have) { have.list.push(...e.list); have.focus ||= e.focus; } else pins.set(e.pid, e);
    }
    return [...pins.values()];
  }

  /** Grenz-Station: Ziele laufender Erzählungen, Weltkarte oder Heimreise. Ohne offene Ziele anderswo: false. */
  travelMenu(pid, goHome) {
    const to = new Map();
    for (const s of this.data.active) { const b = this.beat(s); if (b.pid && b.pid !== +pid) to.set(b.pid, { name: this.place(s, b).name, title: s.plan.title }); }
    for (const e of [...(G.packs?.onMap?.() || []), ...(G.quests?.onMap?.() || [])]) if (e.pid !== +pid) to.set(e.pid, { name: provinceById(e.pid)?.name || '', title: e.list[0].title });
    if (!to.size || !G.dialogue?.open) return false;
    const map = async (id) => { const W = G.ui?.worldMap; await W?.open?.(); const p = id && W?.manifest?.provinces?.find((x) => x.id === id); if (p) { W.focusProvince?.(p); W.selectProvince(p); } };
    this._narrate(T('station', 'Grenz-Station'), T('station_sub', 'Die Straße wartet'), [T('station_text', 'Der Stein summt unter deiner Hand. Wohin?')], {
      choices: [
        ...[...to].map(([id, o]) => ({ id: `to${id}`, label: T('to', 'Nach {name}', o), title: o.title, run: (dlg) => { dlg.close(); map(id); } })),
        { id: 'map', label: T('map', 'Weltkarte'), run: (dlg) => { dlg.close(); map(null); } },
        { id: 'home', label: T('home', 'Heim nach Hallstein'), run: (dlg) => { dlg.close(); goHome(); } },
      ],
    });
    return true;
  }

  // ------------------------------------------------------------------------------------------------ Figuren
  /** Eigene Figur der Erzählung anmelden; gibt ihre Id zurück. */
  figure(s, who) {
    const id = this.npcId(s, who), f = this.who(s, who);
    if (f && !NPCS[id]) {
      registerFigure({ id, name: f.name, title: f.title, base: f.look, rig: null });
      DIALOGUE[id] = [{ when: 'default', get lines() { return [`${f.first} nickt dir zu.`]; } }];
    } else if (!f && !NPCS[id]) registerVillager(provinceById(this.pid), id.replace(/^vil\d+_/, ''));
    return id;
  }

  update(dt) {
    if (!G.character || G.state === 'menu' || G.state === 'loading' || G.state === 'create') return;
    this.scene.update(dt);
  }

  _debugOffer(arc, o) {
    const w = this._world(), origin = provinceById(this.pid);
    if (!w || !origin) return 'nur in einer Provinz';
    const p = planSaga(w, { seed: o.seed ?? Math.random(), origin, arc, heir: o.heir || null });
    this.accept(p);
    return { title: p.title, truth: p.truth, route: this._routeNames(p) };
  }
}

export function installSagas(loop, order) {
  const s = G.sagas = new Sagas();
  s.init();
  loop.add('sagas', order, (dt) => s.update(dt));
  return s;
}
