// G.packs: spielt die Questakten (src/quests/packs/akten). Der Stand liegt bei den übrigen Quests im Charakter:
//   character.quests[id] = { state, step, count, at, flags, done, path, asked, ending }
//     at     aktueller Abschnitt      flags  Merker der Quest     done   Erledigtes innerhalb eines Abschnitts
//     path   [{ s: Abschnitt, c?: Antwort }] in gespielter Reihenfolge (Chronik)      ending  Id des Ausgangs
// QuestSystem (../index.js) kennt die Akten als gewöhnliche Quests (Chronik, Tracker, Belohnung, Speichern) und fragt
// hier nach Öffnung, Beginn und Markern. Die Szene baut packScene.js, den Ablauf rechnet engine.js.
//
//   open(id) · begin(id) · advance(run) · scriptFor(npcId) · optionsFor(npcId) · markFor(npcId) · echoes(npcId)
//   targets() · onMap() · journal(id) · badge(id) · abandon(id)
//   Testen: G.debug.packs.start(id) / .to(id, abschnitt) / .skip(id) / .choose(id, antwort) / .reset(id) / .state(id)
//           oder play.html?…&akte=<id>&schritt=<abschnitt>
import { G } from '../../core/G.js';
import { NPCS, DIALOGUE } from '../../data/text/dialogue.js';
import { elderRole } from '../../data/villagers.js';
import { nodeState } from '../../data/provinceNodes.js';
import { provinceById, loadWorld } from '../../data/worldIndex.js';
import { registerFigure, registerVillager } from '../../world/villageFolk.js?v=2';
import { THREADS, nextFragment } from '../sagas/threads.js';
import { locate } from '../markers.js';
import { PACKS, PACK_BY_ID } from './index.js';
import { figureId, countOf } from './compile.js';
import { localize, pages, settle, stepOf } from './engine.js';
import { test } from './cond.js';
import { DEEDS } from './vocab.js';
import { PackScene } from './packScene.js';

const FARE = 15;                 // teuerste Reise zu Fuß (ui/travelModal.js): Unterwegssein darf nie am Geld scheitern
const lang = () => (String(G.i18n?.locale || 'de').startsWith('en') ? 'en' : 'de');
const T = (key, de, en, p = {}) => { const t = G.t?.(`packs.${key}`, p); return t && t !== `packs.${key}` ? t : (lang() === 'en' ? en : de).replace(/\{(\w+)\}/g, (_, k) => p[k] ?? ''); };
const clock = () => G.clock || G.npcs?.clock || null;

export class PackRunner {
  constructor(quests) {
    this.q = quests;
    this._runs = new Map();      // id → Lauf (Ansicht auf den gespeicherten Stand)
    this._plans = new Map();     // id → Akte in der aktuellen Sprache
    this._figs = new Set();
    this.scene = new PackScene(this);
    this._t = 0;
  }

  init() {
    const on = (n, f) => G.events.on(n, (p) => { try { f(p || {}); } catch (e) { console.error(`[packs] ${n}`, e); } });
    on('area:enter', () => { this.scene.clear(); this._enter(); });
    on('area:exit', () => this.scene.clear());
    on('state:changed', ({ to }) => {
      if (to === 'menu' || to === 'create') { this.scene.clear(); this._runs.clear(); this._char = null; }
      else if (to === 'playing' && G.character && this._char !== G.character) { this._char = G.character; this._runs.clear(); this._plans.clear(); this._enter(); this._fromUrl(); }
    });
    on('locale:changed', () => { this._plans.clear(); this._figs.clear(); this.scene.clear(); this.scene.refresh(); });
    for (const n of ['player:levelup', 'flag:changed', 'saga:choice']) on(n, () => { this._stale = true; });
    on('monster:killed', (p) => this._kill(p));
    on('node:rung', () => setTimeout(() => this._checkNodes(), 2600));
    on('player:death', () => { for (const s of this.data.active) { const b = this.beat(s); if (b?.fail?.death && this.here(s)) this._fail(s, b); } });
    for (const [key, d] of Object.entries(DEEDS)) on(d.event, (p) => this._deed(key, d.get(p)));
    for (const q of PACKS) for (const key of Object.keys(q.figures)) this._meta(q, key);
    G.debug.packs = {
      list: () => PACKS.map((q) => ({ id: q.id, state: this.q.state(q.id), at: this.rec(q.id)?.at || null })),
      start: (id) => { this.reset(id); this.q.rec(id).state = 'available'; return this.q.accept(id) && this.rec(id).at; },
      to: (id, step) => { if (this.q.state(id) !== 'active') G.debug.packs.start(id); const s = this.run(id); this._go(s, step); return this.rec(id).at; },
      skip: (id) => { const s = this.run(id) || this.data.active[0], b = this.beat(s); if (b) { const c = b.choices?.find((x) => !x.ask); if (c) this.choose(s, b, c.id); else this.advance(s); } return this.rec(s.id).at; },
      choose: (id, c) => { const s = this.run(id); return !!this.choose(s, this.beat(s), c); },
      reset: (id) => this.reset(id), state: (id) => this.rec(id), scene: () => this.scene.describe(),
    };
  }
  _fromUrl() {
    if (this._url) return;
    this._url = true;
    const u = new URLSearchParams(globalThis.location?.search || ''), id = u.get('akte');
    if (id && PACK_BY_ID[id]) { G.debug.packs.start(id); if (u.get('schritt')) G.debug.packs.to(id, u.get('schritt')); }
  }

  // ------------------------------------------------------------------------------------------------ Stand
  rec(id) { const r = this.q.rec(id); if (r) { r.flags ||= {}; r.done ||= {}; r.path ||= []; r.asked ||= {}; } return r; }
  /** Laufende Akten; gleiche Form wie G.sagas.data, damit die Szene beide spielen kann. */
  get data() { return { active: G.character ? PACKS.filter((q) => this.q.state(q.id) === 'active').map((q) => this.run(q.id)).filter(Boolean) : [] }; }
  run(id) {
    if (this.q.state(id) !== 'active' || !PACK_BY_ID[id]) return null;
    let s = this._runs.get(id);
    if (!s) { s = this._view(id); this._runs.set(id, s); }
    const r = this.rec(id);
    // Akte wurde seit dem Speichern umgebaut: am Anfang neu ansetzen, Merker bleiben
    if (!stepOf(PACK_BY_ID[id], r.at)) this._place(s, settle(PACK_BY_ID[id], PACK_BY_ID[id].steps[0].id, this.value(id)));
    return s;
  }
  _view(id) {
    const me = this;
    return { id, clues: [], get plan() { return me.plan(id); }, get at() { return me.rec(id).at; }, get flags() { return me.rec(id).flags; }, get done() { return me.rec(id).done; } };
  }
  plan(id) {
    let p = this._plans.get(id);
    if (!p) { p = localize(PACK_BY_ID[id], lang(), { held: G.character?.name || '' }); p.beats = p.steps; this._plans.set(id, p); }
    return p;
  }
  beat(s) { return s ? stepOf(this.plan(s.id), this.rec(s.id).at) : null; }
  get pid() { return G.world?.id === 'province' ? +((G.playerZone || G.character?.playerZone)?.id || 0) : 0; }
  at(p) { return p.province || p.pid ? +(p.province || p.pid) === this.pid : !p.area || (p.area === G.world?.id && (!p.level || p.level === (G.world?.current?.level || 1))); }
  here(s) { const b = this.beat(s); return !!b && this.at(b); }

  /** Werte für Bedingungen (cond.js) aus Sicht einer Akte. */
  value(id) {
    const r = this.rec(id) || { flags: {}, path: [] }, sd = G.sagas?.data || {};
    return (kind, arg) => {
      switch (kind) {
        case 'own': return r.flags[arg];
        case 'step': return r.path.some((p) => p.s === arg);
        case 'quest': return this.q.state(arg);
        case 'flag': return this.q.flag(arg);
        case 'mark': { const [qid, m] = arg.split('.'); return this.q.rec(qid)?.flags?.[m]; }
        case 'ending': return this.q.rec(arg)?.ending;
        case 'level': return G.player?.level || G.character?.level || 1;
        case 'class': return G.character?.cls === arg;
        case 'bond': return sd.bonds?.[arg] || 0;
        case 'thread': return sd.threads?.[arg] || 0;
        case 'tale': return sd.seen?.[arg] || 0;
        case 'node': return nodeState(+arg);
        case 'gold': return G.character?.gold || 0;
        case 'area': return G.world?.id === arg;
        case 'night': return !!clock()?.isNight;
        case 'evening': return !!clock()?.isDusk;
        default: return undefined;
      }
    };
  }
  ok(id, expr) { return test(expr, this.value(id)); }
  /** Darf die Quest angeboten werden? */
  open(id) { const q = PACK_BY_ID[id]; return !!q && this.ok(id, q.when); }

  // ------------------------------------------------------------------------------------------------ Verlauf
  begin(id) {
    const q = PACK_BY_ID[id], r = this.rec(id);
    Object.assign(r, { flags: {}, done: {}, path: [], asked: {}, ending: null });
    this._runs.delete(id);
    this._place(this._view(id), settle(q, q.steps[0].id, this.value(id)));
    this._checkNodes();
    this._sync();
  }
  reset(id) {
    const r = this.q.rec(id);
    if (!r) return false;
    Object.assign(r, { state: 'locked', step: 0, count: 0, at: null, flags: {}, done: {}, path: [], asked: {}, ending: null });
    this._runs.delete(id); this.q.refresh(); this._sync();
    return true;
  }
  abandon(id) {
    if (this.q.state(id) !== 'active' || PACK_BY_ID[id].kind === 'main') return false;
    Object.assign(this.q.rec(id), { state: 'available', step: 0, count: 0, at: null, flags: {}, done: {}, path: [], asked: {} });
    if (this.q.tracked === id) this.q.track(null);
    this._runs.delete(id);
    this._sync();
    return true;
  }

  /** Stand auf einen Abschnitt setzen (ohne Folgen). */
  _place(s, n) {
    const q = PACK_BY_ID[s.id], r = this.rec(s.id);
    r.at = n.id; r.count = 0; s.timer = null;
    const i = q.steps.filter((x) => x.obj).findIndex((x) => x.id === n.id);
    if (i >= 0) r.step = i;
    r.path.push({ s: n.id });
    if (n.kind === 'hunt' || n.kind === 'deed') s.need = countOf(n);
  }
  /** Zum nächsten Abschnitt (next: Ziel einer Antwort). */
  advance(s, next = null) {
    const b = s && stepOf(PACK_BY_ID[s.id], this.rec(s.id).at);
    if (!b || b.kind === 'end' || this.q.state(s.id) !== 'active') return;
    const r = this.rec(s.id);
    if (b.set) for (const f of [].concat(b.set)) r.flags[f] = 1;
    this.apply(b.do);
    this._go(s, next || b.next);
  }
  _go(s, id) {
    const q = PACK_BY_ID[s.id], from = this.beat(s), n = settle(q, id, this.value(s.id));
    if (!n) { console.error(`[packs] ${s.id}: Ziel fehlt: ${id}`); return; }
    this._place(s, n);
    if (n.kind === 'end') { this._finish(s, n); return; }
    if (n.pid && n.pid !== from?.pid && (G.character?.gold || 0) < FARE) {
      this.apply([{ gold: FARE - (G.character.gold || 0) }]);
      G.ui?.toast?.(T('fare', 'Jemand steckt dir Geld für den Weg zu.', 'Someone slips you money for the road.'), 3.5);
    }
    const now = this.beat(s);
    if (now.obj) G.ui?.toast?.(`${this.plan(s.id).title}: ${now.obj}`, 4);
    if (n.kind === 'node') this._checkNodes();
    if (n.fail?.after) G.ui?.toast?.(T('timer', 'Die Zeit drängt.', 'Time is short.'), 3);
    G.events.emit('quest:updated', { questId: s.id, step: this.rec(s.id).step });
    this._sync();
  }
  choose(s, b, choiceId) {
    const now = this.beat(s), c = now?.id === b.id ? now.choices?.find((x) => x.id === choiceId) : null;
    if (!c || !this.pay(c.cost)) return null;
    const r = this.rec(s.id), last = r.path[r.path.length - 1];
    if (c.ask) { r.asked[`${b.id}:${c.id}`] = 1; if (c.set) for (const f of [].concat(c.set)) r.flags[f] = 1; this.apply(c.do); return c; }
    if (last?.s === b.id) last.c = c.id;
    if (c.set) for (const f of [].concat(c.set)) r.flags[f] = 1;
    this.apply(c.do);
    G.events.emit('pack:choice', { questId: s.id, step: b.id, choice: c.id });
    this.advance(s, c.next);
    return c;
  }
  _fail(s, b) { const n = b.fail.next; if (b.fail.text) G.ui?.toast?.(b.fail.text, 5); this._go(s, n); }
  _finish(s, end) {
    const r = this.rec(s.id), e = stepOf(this.plan(s.id), end.id), def = this.q.def(s.id);
    r.ending = end.id;
    this.apply(end.do);
    this.q._complete(def);
    this.tell(s, e.say, e.title || this.plan(s.id).title);
    this._runs.delete(s.id);
    this._sync();
  }

  // ------------------------------------------------------------------------------------------------ Folgen und Kosten
  apply(list) {
    for (const e of [].concat(list || [])) {
      try { this._effect(e); } catch (err) { console.error('[packs] Folge', e, err); }
    }
  }
  _effect(e) {
    const c = G.character, sd = G.sagas?.data;
    if (e.flag) this.q.setFlag(e.flag, e.value ?? true);
    if (e.gold > 0 && G.inventory?.addGold) G.inventory.addGold(e.gold, 'quest');
    else if (e.gold) c.gold = Math.max(0, (c.gold || 0) + e.gold);
    if (e.xp) G.progression?.addXp?.(Math.round((G.progression.xpToNext || 100) * e.xp), { raw: true, reason: 'quest' });
    if (e.resources) G.settlement?.addResources?.(e.resources);
    if (e.materials && G.materials) { for (const [k, n] of Object.entries(e.materials)) G.materials[k] = Math.max(0, (G.materials[k] || 0) + n); G.events.emit('materials:changed', { materials: G.materials }); }
    if (e.item) this.q._reward({ rewards: { item: e.item } });
    if (e.bond && sd) for (const [k, n] of Object.entries(e.bond)) sd.bonds[k] = Math.max(-10, Math.min(10, (sd.bonds[k] || 0) + n));
    if (e.fragment && sd) {
      const f = nextFragment(sd.threads, e.fragment);
      if (f) { sd.threads[f.thread] = f.n; sd.frags.push({ thread: f.thread, n: f.n }); setTimeout(() => G.sagas._fragment(f), 1600); if (f.n === f.of) G.sagas._item('legendary', THREADS[f.thread].slot); }
    }
    if (e.heal && G.player) { G.player.hp = G.player.maxHp; G.fx?.burst?.('heal', G.player.pos.x, 1, G.player.pos.z, { count: 18 }); }
    if (e.phase) clock()?.setPhase?.(e.phase, false);
    if (e.toast) G.ui?.toast?.(localize(e.toast, lang()), 5);
    if (e.shake) G.cam?.shake?.(0.3, 0.6);
  }
  canPay(cost) {
    if (!cost) return true;
    return (G.character?.gold || 0) >= (cost.gold || 0)
      && Object.entries(cost.resources || {}).every(([k, n]) => (G.settlement?.resources?.[k] || 0) >= n)
      && Object.entries(cost.materials || {}).every(([k, n]) => (G.materials?.[k] || 0) >= n);
  }
  pay(cost) {
    if (!this.canPay(cost)) return false;
    if (!cost) return true;
    const neg = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, n]) => [k, -n]));
    if (cost.resources) G.settlement?.spendResources?.(cost.resources);
    this._effect({ gold: -(cost.gold || 0), materials: cost.materials ? neg(cost.materials) : null });
    return true;
  }
  price(cost) {
    if (!cost) return '';
    const out = cost.gold ? [`${cost.gold} Gold`] : [];
    for (const [k, n] of Object.entries(cost.resources || {})) out.push(`${n} ${G.t?.(`quests_ui.mat_${k}`) || k}`);
    for (const [k, n] of Object.entries(cost.materials || {})) out.push(`${n} ${T(`mat_${k}`, { scrap: 'Schrott', dust: 'Staub', embers: 'Glutkerne' }[k] || k, { scrap: 'scrap', dust: 'dust', embers: 'embers' }[k] || k)}`);
    return ` (${out.join(', ')})`;
  }

  // ------------------------------------------------------------------------------------------------ Ereignisse
  counted(s, n) {
    const r = this.rec(s.id), next = Math.max(r.count || 0, n);
    if (r.count === next) return;
    r.count = next;
    G.events.emit('quest:updated', { questId: s.id, step: r.step, count: next });
  }
  _tally(s, b) {
    this.counted(s, (this.rec(s.id).count || 0) + 1);
    if (this.rec(s.id).count >= countOf(b)) { this.advance(s); this.tell(s, b.done, b.label); }
  }
  _kill(p) {
    if (p.warmup || p.monster?.faction === 'hero') return;
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (b?.kind !== 'hunt' || !this.here(s)) continue;
      if (b.target !== 'any' && b.target !== p.type && b.target !== p.family) continue;
      if (b.drop) { if (Math.random() > (b.drop.chance ?? 0.5)) continue; G.ui?.toast?.(b.drop.name, 2.2); }
      this._tally(s, b);
    }
  }
  _deed(key, info) {
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (b?.kind !== 'deed' || b.on !== key || !this.here(s)) continue;
      if (Object.entries(b.match || {}).every(([k, v]) => (typeof v === 'number' ? (info[k] || 0) >= v : String(info[k]) === String(v)))) this._tally(s, b);
    }
  }
  _checkNodes() {
    for (const s of this.data.active) { const b = this.beat(s); if (b?.kind === 'node' && nodeState(b.pid) === 'ringing') { this.advance(s); this.tell(s, b.done, b.label); } }
  }

  async _enter() {
    if (!G.character || !G.world?.id) return;
    if (G.world.id === 'province') { const w = this._tok = {}; try { await loadWorld(); } catch (e) { return; } if (this._tok !== w) return; }
    this._stale = true;
    this._checkNodes();
    this.scene.refresh();
  }
  _sync() { this.scene.refresh(); this._touch(); G.save?.autosave?.('quest'); }
  _touch() { this.sig = (this.sig || 0) + 1; if (this.q.markers) this.q.markers.dirty = true; }

  update(dt) {
    if (!G.character) return;
    this.scene.update(dt);
    this._t -= dt;
    if (this._t > 0 || G.state !== 'playing') return;
    this._t = 0.5;
    if (this._stale) { this._stale = false; this.q.refresh(); this.scene.refresh(); }
    const phase = clock()?.currentPhase?.id;
    if (phase !== this._phase) { this._phase = phase; this._stale = true; }
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (!b) continue;
      if (b.kind === 'wait' && phase === b.until) { this.advance(s); this.tell(s, b.done, b.label); continue; }
      if (b.fail?.after && this.here(s) && G.player?.alive && !G.dialogue?.isOpen) {
        s.timer = (s.timer ?? b.fail.after) - 0.5;
        if (s.timer <= 0) this._fail(s, b);
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ Szene: Auskünfte
  tell(s, text, title) {
    const list = pages(text, this.value(s.id));
    if (list.length) this._narrate(title || this.plan(s.id).title, this.plan(s.id).title, list);
  }
  _narrate(name, title, list, o) { G.sagas?._narrate?.(name, title, list, o); }
  npcId(s, who) {
    if (who?.startsWith('vil:')) { const role = who.slice(4); return `vil${this.pid}_${role === 'elder' ? elderRole(this.pid) : role}`; }
    return figureId(s.id, who);
  }
  /** Bleibt die Figur beim Wechsel des Abschnitts, wo sie steht (nach einem Geleit)? */
  keeps(s, who) { const r = this.rec(s.id), q = PACK_BY_ID[s.id]; return r.path.slice(-3, -1).some((p) => { const x = stepOf(q, p.s); return x?.kind === 'escort' && x.who === who; }); }
  _meta(q, key) {
    const f = q.figures[key], id = `${q.id}_${key}`;
    NPCS[id] = { id, get name() { return localize(f.name, lang()); }, get title() { return f.title ? localize(f.title, lang()) : ''; }, panel: null, idle: 'standing', voice: 'plain', services: [], portraitOf: f.look };
    DIALOGUE[id] = [{ when: 'default', get lines() { return f.nod ? [localize(f.nod, lang())] : ['…']; } }];
  }
  /** Figur anmelden, bevor sie aufgestellt wird. */
  figure(s, who) {
    const id = this.npcId(s, who);
    if (who[0] === '@' && !this._figs.has(id)) {
      const f = this.plan(s.id).figures[who.slice(1)];
      registerFigure({ id, name: f.name, title: f.title || '', base: f.look, rig: null });
      this._figs.add(id);
    } else if (who.startsWith('vil:') && !NPCS[id]) registerVillager(provinceById(this.pid), id.replace(/^vil\d+_/, ''));
    return id;
  }
  /** Fundstücke offener Quests (start: 'find') und bleibende Spuren, soweit sie in dieses Gebiet gehören. */
  extras() {
    const out = [];
    for (const q of PACKS) {
      const st = this.q.state(q.id);
      if (st === 'available' && q.start === 'find' && this.at(q.find)) out.push({ s: this._view(q.id), key: `${q.id}:find`, b: { ...this.plan(q.id).find, id: 'find', kind: 'find', site: q.find.at } });
      (q.traces || []).forEach((t, i) => {
        if (!this.at(t) || (t.if ? st === 'locked' || !this.ok(q.id, t.if) : st !== 'done')) return;
        out.push({ s: this._view(q.id), key: `${q.id}:trace${i}`, b: { ...this.plan(q.id).traces[i], id: `trace${i}`, kind: 'trace', site: t.at, i } });
      });
    }
    return out;
  }
  /** Figuren, die unabhängig vom Abschnitt dastehen: wartende Auftraggeber und figures.x.stand. */
  stands() {
    const out = [];
    for (const q of PACKS) {
      const st = this.q.state(q.id);
      if (st === 'locked') continue;
      for (const [key, f] of Object.entries(q.figures)) {
        for (const w of [].concat(f.stand || [])) {
          if (!this.at(w)) continue;
          const on = st === 'available' ? q.giver === `@${key}` : st === 'active' ? !w.after && this.ok(q.id, w.if) : !!w.after && this.ok(q.id, w.if);
          if (on) { out.push({ s: this._view(q.id), who: `@${key}`, site: w.at }); break; }
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------------ Gespräche
  _answers(s, b, open) {
    const r = this.rec(s.id), val = this.value(s.id);
    return b.choices.filter((c) => test(c.if, val) && !(c.ask && r.asked[`${b.id}:${c.id}`])).map((c) => ({
      id: c.id, label: `${c.label}${this.price(c.cost)}`, off: !this.canPay(c.cost), ask: !!c.ask,
      run: (dlg) => {
        if (!this.choose(s, b, c.id)) return;
        const say = pages(c.say, this.value(s.id));
        if (c.ask) { open(dlg, say); return; }
        if (say.length) dlg.script({ pages: say }); else dlg.close();
      },
    }));
  }
  _scene(s, b, say = null) {
    const list = say || pages(b.say, this.value(s.id));
    if (!b.choices) return { pages: list, onRead: () => { if (this.rec(s.id).at === b.id) this.advance(s); } };
    return { pages: list.length ? list : ['…'], choices: this._answers(s, b, (dlg, more) => dlg.script(this._scene(s, b, more.length ? more : null))) };
  }
  _talks(npcId) { return this.data.active.filter((s) => { const b = this.beat(s); return b?.kind === 'talk' && this.here(s) && this.npcId(s, b.who) === npcId; }); }
  scriptFor(npcId) {
    const list = this._talks(npcId), s = list.find((x) => x.id === this.q.tracked) || list[0];
    return s ? this._scene(s, this.beat(s)) : null;
  }
  _offers(npcId) { return PACKS.filter((q) => q.start === 'talk' && this.q.state(q.id) === 'available' && this.npcId({ id: q.id }, q.giver) === npcId && (!q.giver?.startsWith('vil:') || +q.province === this.pid)); }
  optionsFor(npcId) {
    const out = this._talks(npcId).map((s) => ({ id: `pack:${s.id}`, label: this.plan(s.id).title, title: this.beat(s).obj, run: (dlg) => dlg.script(this._scene(s, this.beat(s))) }));
    for (const q of this._offers(npcId)) { const p = this.plan(q.id); out.push({ id: `packoffer:${q.id}`, label: `! ${p.title}`, title: p.summary, run: (dlg) => dlg.script(this._offer(q.id)) }); }
    for (const s of this.data.active) {
      const q = PACK_BY_ID[s.id], b = this.beat(s);
      if (this.npcId(s, q.giver) !== npcId || out.some((o) => o.id === `pack:${s.id}`)) continue;
      out.push({ id: `packask:${s.id}`, label: this.plan(s.id).title, title: b.obj, run: (dlg) => { this.q.track(s.id); dlg.script({ pages: [b.hint || this.plan(s.id).summary, b.obj] }); } });
    }
    return out;
  }
  _offer(id) {
    const p = this.plan(id), o = p.offer;
    return { pages: pages(o.say, this.value(id)), choices: [
      { id: 'accept', label: o.accept, run: (dlg) => { this.q.accept(id); const t = pages(o.thanks, this.value(id)); if (t.length) dlg.script({ pages: t }); else dlg.close(); } },
      { id: 'later', label: o.later || T('later', 'Ein andermal.', 'Another time.'), run: (dlg) => dlg.close() },
    ] };
  }
  openFind(id) { if (this.q.state(id) !== 'available') return; const p = this.plan(id), o = this._offer(id); this._narrate(p.find.label, p.title, o.pages, { choices: o.choices }); }
  openUse(s, b) {
    if (this.rec(s.id).at !== b.id) return;
    const sc = this._scene(s, b);
    if (!b.say && !b.choices) { this.advance(s); this.tell(s, b.done, b.label); return; }
    this._narrate(b.label, this.plan(s.id).title, sc.pages, { choices: sc.choices, onRead: sc.onRead });
  }
  markFor(npcId) { return this._talks(npcId).length ? '?' : this._offers(npcId).length ? '!' : null; }
  /** Was diese Figur über vergangene Taten sagt. */
  echoes(npcId) {
    const out = [];
    for (const q of PACKS) {
      if (!q.echo || this.q.state(q.id) !== 'done') continue;
      const p = this.plan(q.id);
      q.echo.forEach((e, i) => { if (this.npcId({ id: q.id }, e.who) === npcId && (!e.province || +e.province === this.pid) && this.ok(q.id, e.if)) out.push(...[].concat(p.echo[i].say)); });
    }
    return out.slice(-2);
  }

  // ------------------------------------------------------------------------------------------------ Anzeige
  _route(b) {
    const name = (id) => G.t?.(`areas.${id}`) || id, P = this.pid;
    if (b.pid || P) {
      const w = P ? G.world?.current?.built?.poiSpots?.waystone : G.signposts?.here?.[0];
      const to = b.pid ? provinceById(b.pid)?.name || '' : name(b.area);
      if (w) return { x: w.x, z: w.z, r: 3, label: T('travel', 'Reise nach {name}', 'Travel to {name}', { name: to }), kind: 'entrance', route: true };
      return b.pid ? locate('_', 'greyfields', null, this.q) : null;
    }
    return locate('_', b.area, b.level || null, this.q);
  }
  targets() {
    const out = [], focus = !G.sagas?.tracked && this.q.focus()?.id;
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (!b) continue;
      const at = this.here(s) ? this.scene.locate(s, b) : this._route(b);
      if (at) out.push({ questId: s.id, x: at.x, z: at.z, r: at.r || 4, label: at.label || b.obj || this.plan(s.id).title, kind: at.kind || (b.kind === 'talk' ? 'npc' : b.kind === 'fight' ? 'danger' : 'quest'), glyph: b.kind === 'talk' && !at.route ? '?' : null, focus: focus === s.id, route: !!at.route });
    }
    for (const q of PACKS) {
      if (this.q.state(q.id) !== 'available') continue;
      const n = q.start === 'talk' && q.giver && (!q.giver.startsWith('vil:') || +q.province === this.pid) ? G.npcs?.get?.(this.npcId({ id: q.id }, q.giver)) : null;
      if (n) out.push({ questId: q.id, x: n.pos.x, z: n.pos.z, r: 2, label: n.name, kind: 'npc', glyph: '!', focus: focus === q.id });
      else if (q.kind === 'main' && q.giver && !/^(@|vil:)/.test(q.giver)) { const at = locate(q.giver, 'town', null, this.q); if (at) out.push({ questId: q.id, ...at, label: at.label || NPCS[q.giver]?.name, glyph: null, focus: focus === q.id }); }
    }
    return out;
  }
  /** Ziele in Provinzen für Weltkarte und Grenz-Station: [{ pid, list: [{ title, obj }], focus }]. */
  onMap() {
    const pins = new Map();
    for (const s of this.data.active) {
      const b = this.beat(s);
      if (!b?.pid) continue;
      if (!pins.has(b.pid)) pins.set(b.pid, { pid: b.pid, list: [], focus: false });
      const e = pins.get(b.pid);
      e.list.push({ title: this.plan(s.id).title, obj: b.obj });
      if (this.q.focus()?.id === s.id) e.focus = true;
    }
    return [...pins.values()];
  }
  chapter(id) { return PACK_BY_ID[id]?.chapter ? this.plan(id).chapter : null; }
  placeName(b) { const p = provinceById(b.pid); return p ? [p.burg?.name, p.name].filter(Boolean).join(', ') : ''; }
  /** Restzeit für die Aufgabenanzeige, sonst null. */
  badge(id) {
    const t = this._runs.get(id)?.timer;
    return t == null || this.q.state(id) !== 'active' ? null : `${Math.floor(t / 60)}:${String(Math.max(0, Math.floor(t % 60))).padStart(2, '0')}`;
  }
  /** Blatt der Chronik: gespielte Abschnitte, Entscheidungen, Spuren, Ausgang. */
  journal(id) {
    const p = this.plan(id), r = this.rec(id), cur = this.q.state(id) === 'active' ? stepOf(p, r.at) : null;
    const steps = [], clues = [], notes = [];
    for (const e of r.path) {
      const b = stepOf(p, e.s);
      if (!b || b.kind === 'end') continue;
      (b.finds || []).forEach((f, i) => { if (r.done[`${b.id}:${i}`] && f.clue && !clues.includes(f.clue)) clues.push(f.clue); });
      if (e.c) { const c = b.choices?.find((x) => x.id === e.c); if (c) notes.push(c.label); }
      if (b === cur) continue;
      if (b.log || b.obj) steps.push(b.log || b.obj);
    }
    const end = r.ending && stepOf(p, r.ending);
    return { title: p.title, chapter: p.chapter, description: p.description, hint: cur?.hint, steps, cur, clues, notes, end: end ? { title: end.title, text: end.text } : null, abandon: PACK_BY_ID[id].kind !== 'main' };
  }
}

export function installPacks(loop, order) {
  const p = G.packs = new PackRunner(G.quests);
  p.init();
  loop.add('packs', order, (dt) => p.update(dt));
  return p;
}
