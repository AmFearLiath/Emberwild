// G.quests (Brief #92, #93, #115; DESIGN §10; docs/contracts/pass5.md "progression").
// 6 main + 3 side quests (data: src/data/text/quests.js) driven by real game events:
//   horde:cleared / first-horde kills (quest 1) · area:enter · boss:defeated {id} · miniboss:defeated {id} ·
//   monster:killed (the named rare elite 'Morrow Grimtallow', mini-boss types) · world objects (Wren, Weeping Shrine,
//   src/quests/worldQuests.js) · NPC talk (town dialogue calls offer(npcId) / turnIn(npcId) / talk(npcId)).
// State lives in the save character: character.quests {id: {state, step, count}}, character.flags {...}.
//
//   G.quests.state(id) → 'locked'|'available'|'active'|'done'   · stepOf(id) · objective(id) · ready(id)
//   G.quests.progress(id, step?) (complete the current / named objective) · complete(id) · accept(id) · active()
//   G.quests.offer(npcId) → accepted quests · turnIn(npcId) → completed quests · talk(npcId) → {offered, completed}
//   G.quests.forNpc(npcId) → {available, ready, active} (for dialogue lines) · notify({type, target, area, level, n})
//   G.quests.flag(k) / setFlag(k, v) · tracked (quest id) · track(id) · targets() (marker list)
// Events: quest:accepted {questId} · quest:updated {questId} · quest:completed {questId} · flag:changed {key, value}
import { G } from '../core/G.js';
import { gainsOf } from '../ui/herald.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { QUESTS, QUEST_BY_ID, QUEST_ITEMS } from '../data/text/quests.js';
import { questCatalogue } from '../core/catalog/questCatalogue.js';
import { NPCS } from '../data/text/dialogue.js';
import { WorldQuests } from './worldQuests.js?v=3';
import { QuestMarkers, locate } from './markers.js';
import { nextFragment } from './sagas/threads.js';
import { ensureAllAct3Targets, getQuestProvince, matchesCurrentProvince } from './worldRouter.js';

/** Boss / mini-boss ids that set a flag on death (contract flags). */
export const BOSS_IDS = ['bellWarden', 'motherDrowned', 'varkhul', 'siltAbbot', 'slagjaw', 'harrowgast', 'ormrath'];
const MORROW = 'Brakk Erdfresser';

function bossIdOf(p) {
  if (!p) return null;
  if (typeof p === 'string') return p;
  return p.id || p.bossId || p.boss?.id || p.boss?.bossId || p.boss?.type || p.type || null;
}

export class QuestSystem {
  constructor() {
    this._reachT = 0;
    this._facts = null;
  }

  init() {
    this.world = new WorldQuests(this);
    this.markers = new QuestMarkers(this);
    this.markers.init();
    const on = (n, f) => G.events.on(n, (p) => { try { f(p || {}); } catch (e) { console.error(`[quests] ${n}`, e); } });

    on('horde:cleared', () => this.notify({ type: 'horde', target: 'firstHorde', area: 'greyfields', finish: true }));
    on('monster:killed', (p) => this._onKill(p));
    on('boss:defeated', (p) => this.bossDefeated(bossIdOf(p)));
    on('miniboss:defeated', (p) => this.bossDefeated(bossIdOf(p)));
    // rift guardians (rank 'guardian') are not story bosses: they never set flags / bossesKilled
    on('boss:killed', (p) => { if (p.boss?.rank !== 'guardian') this.bossDefeated(bossIdOf(p)); });
    on('area:enter', ({ id, level }) => this._onAreaEnter(id, level || 1));
    on('area:exit', () => { this.world.exit(); this.markers.hide(); });
    on('item:pickup', ({ item }) => { const k = item && (item.questItem || (QUEST_ITEMS[item.id] && item.id)); if (k) this.notify({ type: 'collect', target: k }); });
    on('interact:used', (p) => { const id = p.id || p.target; if (id) this.notify({ type: 'interact', target: id, area: G.world?.id }); });
    // town dialogue (built in parallel) may announce talks instead of calling talk() — both are idempotent
    for (const ev of ['dialogue:open', 'npc:talk', 'dialogue:talk']) on(ev, (p) => { const id = p.npcId || p.npc?.id || p.id; if (id) this.talk(id); });
    on('player:levelup', () => G.difficulty?.checkUnlocks?.());
    on('state:changed', ({ to }) => {
      if (to === 'menu' || to === 'create') { this.world.exit(); this.markers.hide(); }
      // ein neuer Held betritt das Gebiet, bevor G.character gesetzt ist (area:enter kam zu früh): beim Spielstart nachholen
      else if (to === 'playing' && G.character) {
        ensureAllAct3Targets().catch(() => {});
        if (G.world?.id && this.world.area !== G.world.id) this._onAreaEnter(G.world.id, G.world.current?.level || 1);
      }
    });
    G.save.addWriter((c) => { this._ensure(c); });
    this._installDebug();
  }

  // ------------------------------------------------------------------------------------------------ data
  get data() { const c = G.character; return c ? this._ensure(c) : null; }
  get flags() { const c = G.character; if (!c) return {}; if (!c.flags || typeof c.flags !== 'object') c.flags = {}; return c.flags; }

  _ensure(c) {
    if (!c.quests || typeof c.quests !== 'object' || Array.isArray(c.quests)) c.quests = {};
    if (!c.flags || typeof c.flags !== 'object') c.flags = {};
    const d = c.quests;
    const all = questCatalogue ? questCatalogue.getAll() : QUESTS;
    for (const q of all) {
      let r = d[q.id];
      if (!r || typeof r !== 'object') r = d[q.id] = { state: 'locked', step: 0, count: 0 };
      if (!['locked', 'available', 'active', 'done'].includes(r.state)) r.state = 'locked';
      const objLen = q.objectives?.length || 1;
      r.step = Math.max(0, Math.min(objLen, r.step | 0));
      r.count = r.count | 0;
    }
    return d;
  }

  rec(id) { const d = this.data; return d ? d[id] || null : null; }
  state(id) { const r = this.rec(id); return r ? r.state : 'locked'; }
  stepOf(id) { const r = this.rec(id); return r ? r.step : 0; }
  def(id) { return (questCatalogue && questCatalogue.get(id)) || QUEST_BY_ID[id] || null; }
  objective(id) { const q = this.def(id), r = this.rec(id); return q && r && r.state !== 'done' && q.objectives ? q.objectives[r.step] || null : null; }
  /** Active and only the turn-in talk is left. */
  ready(id) { const o = this.objective(id); return this.state(id) === 'active' && !!o && o.type === 'talk'; }
  allQuests() { return questCatalogue ? questCatalogue.getAll() : QUESTS; }
  active() { return this.allQuests().filter((q) => this.state(q.id) === 'active'); }
  available() { return this.allQuests().filter((q) => this.state(q.id) === 'available'); }
  done() { return this.allQuests().filter((q) => this.state(q.id) === 'done'); }
  flag(k) { return this.flags[k]; }

  setFlag(k, v = true) {
    const f = this.flags;
    if (f[k] === v) return;
    f[k] = v;
    G.events.emit('flag:changed', { key: k, value: v });
    if (v && BOSS_IDS.includes(k)) this.bossDefeated(k, { fromFlag: true });
  }

  /** Requirement met: the quest is done or only its turn-in talk remains (never blocks the next step). */
  // erfüllt, wenn erledigt oder nur noch die Abgabe (das letzte Ziel, ein Gespräch) fehlt; ein Gespräch mitten in
  // der Quest (z. B. „Sprich mit der Gesandten“ als erstes Ziel) schaltet die Folgequest noch nicht frei
  /** Erst eine abgeschlossene (abgegebene) Quest schaltet Folgequests frei, nicht schon ihr Bericht-Schritt. */
  _reqMet(id) { return this.state(id) === 'done'; }

  /** Unlock quests whose requirements are met (autoStart quests start at once). Returns newly opened ids. */
  refresh() {
    const d = this.data;
    if (!d) return [];
    const opened = [];
    const all = this.allQuests();
    for (const q of all) {
      const r = d[q.id];
      // Katalog-Entwürfe (Akt II+, core/catalog) ohne Spielinhalt bleiben gesperrt: sie tauchten sonst im Tracker auf
      // („Sprich mit Maren“), ließen sich aber nirgends annehmen. Spielbar machen: q.playable = true.
      if (!QUEST_BY_ID[q.id] && !q.playable) {
        if (r && r.state === 'available') r.state = 'locked';
        continue;
      }
      // ältere Spielstände: eine Auto-Quest, die schon verfügbar ist, aber nie angenommen wurde (z. B. Marens
      // „Der Turm, der von selbst läutet“ – vorher musste sie extra angenommen werden)
      if (r && r.state === 'available' && q.autoStart) { this.accept(q.id, { silent: !!this._quiet }); continue; }
      if (!r || r.state !== 'locked') continue;
      if (Array.isArray(q.requires) && !q.requires.every((id) => this._reqMet(id))) continue;
      if (q.pack && !G.packs?.open(q.id)) continue;      // Bedingung „when“ der Questakte
      r.state = 'available';
      opened.push(q.id);
      if (q.autoStart) this.accept(q.id, { silent: q.order === 1 || !!this._quiet });
      else G.events.emit('quest:updated', { questId: q.id, available: true });
    }
    if (opened.length) this._replayFacts(opened);
    return opened;
  }

  /** Remembered world facts (bosses slain, Wren found, …) re-applied to newly opened quests. */
  _replayFacts(ids) {
    const f = this.flags;
    const evts = [];
    for (const b of BOSS_IDS) if (f[b]) evts.push({ type: 'killBoss', target: b });
    if (f.morrowSlain) evts.push({ type: 'kill', target: 'morrowGrimtallow', area: 'greyfields' });
    if (f.alphaAshWolfSlain) evts.push({ type: 'kill', target: 'alphaAshWolf', area: 'greyfields' });
    if (f.alphaWolfSkull) evts.push({ type: 'collect', target: 'alphaWolfSkull', area: 'greyfields' });
    if (f.wrenFound) evts.push({ type: 'interact', target: 'wren', area: 'greyfields' });
    if (f.shrineCleansed) evts.push({ type: 'survive', target: 'shrineWaves', area: 'greyfields', n: 3 });
    if (f.abbotKey) evts.push({ type: 'collect', target: 'abbotKey' });
    if (G.character?.firstHordeCleared) evts.push({ type: 'horde', target: 'firstHorde', area: 'greyfields', finish: true });
    for (const e of evts) this.notify({ ...e, only: ids, quiet: true });
  }

  // ------------------------------------------------------------------------------------------------ flow
  accept(id, opts = {}) {
    const q = this.def(id), r = this.rec(id);
    if (!q || r?.state !== 'available') return false;
    r.state = 'active'; r.step = 0; r.count = 0;
    if (q.pack) G.packs?.begin(id);
    if (!opts.silent) {
      const t = G.t?.(`quests.${q.id}.title`) || q.title;
      G.ui?.toast?.(G.t?.('quests_ui.new_quest', { title: t }) || `New quest: ${t}`, 3.5);
      G.audio?.play?.('ui_quest_accept');
    }
    G.events?.emit?.('quest:accepted', { questId: id });
    G.events?.emit?.('quest:updated', { questId: id });
    this.track(id);
    if (this.markers) this.markers.dirty = true;
    return true;
  }

  /** Complete the current objective (or advance to the objective with index / id `step`). */
  progress(id, step) {
    const q = this.def(id), r = this.rec(id);
    if (!q || !r || r.state === 'done') return false;
    if (r.state !== 'active' && !this.accept(id, { silent: true })) return false;
    if (q.pack) { G.debug?.packs?.skip(id); return true; }
    let target = r.step + 1;
    if (typeof step === 'number') target = step + 1;
    else if (typeof step === 'string') { const i = q.objectives?.findIndex((o) => o.id === step); if (i >= 0) target = i + 1; }
    this._advance(q, Math.max(r.step + 1, target));
    this.refresh();
    return true;
  }

  /** Reset a quest back to available/initial state (useful for repeating bounties / threat hunts). */
  resetQuest(id) {
    const q = this.def(id), r = this.rec(id);
    if (!q || !r) return false;
    r.state = 'available';
    r.step = 0;
    r.count = 0;
    const f = this.flags;
    if (id === 'bounty_wolves_hunger') {
      delete f.alphaAshWolfSlain;
      delete f.alphaWolfSkullCollected;
      delete f.alphaWolfSkull;
      if (G.settlement) {
        import('../worldsys/settlementDefense.js').then((m) => {
          const d = m.getSettlementDefenseState?.(G.settlement);
          if (d?.threats?.wolves_hunger) {
            const w = d.threats.wolves_hunger;
            w.status = 'approaching';
            w.dangerLevel = 82;
            w.severity = 'critical';
            w.etaHours = 6;
          }
        }).catch(() => {});
      }
      if (this.world && this.world.area === 'greyfields') {
        this.world.exit();
        this.world.enter('greyfields');
      }
    }
    this.markers.dirty = true;
    G.events.emit('quest:updated', { questId: id, reset: true });
    G.events.emit('settlement:defenseChanged');
    G.save?.autosave?.('quest_reset');
    return true;
  }

  _advance(q, step) {
    const r = this.rec(q.id);
    r.step = Math.min(q.objectives.length, step);
    r.count = 0;
    if (r.step >= q.objectives.length) { this._complete(q); return; }
    const o = q.objectives[r.step];
    G.events.emit('quest:updated', { questId: q.id, step: r.step });
    if (!this._quiet) G.ui?.toast?.(`${G.t?.(`quests.${q.id}.title`) || q.title}: ${G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text}`, 3.2);
    this.markers.dirty = true;
    G.save?.autosave?.('quest');
  }

  /** Force a quest to done (with rewards unless opts.noReward). */
  complete(id, opts = {}) {
    const q = this.def(id), r = this.rec(id);
    if (!q || !r || r.state === 'done') return false;
    if (r.state !== 'active') { r.state = 'active'; }
    r.step = q.objectives.length;
    this._complete(q, opts);
    return true;
  }

  _complete(q, opts = {}) {
    const r = this.rec(q.id);
    r.state = 'done'; r.step = q.objectives.length; r.count = 0;
    const claims = G.character.claimedQuests ||= {};
    if (claims[q.id]) opts = { ...opts, noReward: true };
    if (!opts.noReward) {
      claims[q.id] = true;
      this._reward(q);
    }
    if (!opts.noReward && q.thread && G.sagas?.data) {
      const sd = G.sagas.data;
      const frag = nextFragment(sd.threads, q.thread);
      if (frag) {
        sd.threads[frag.thread] = frag.n;
        sd.frags.push({ thread: frag.thread, n: frag.n });
        if (!this._quiet) setTimeout(() => G.sagas?._fragment?.(frag), 900);
      }
    }
    if (!opts.noReward) G.unlocks?.grantForQuest?.(q.id, { silent: this._quiet });
    if (!this._quiet) {
      G.ui?.notify?.({ kind: 'quest', title: G.t?.(`quests.${q.id}.title`) || q.title, text: G.t?.(`quests.${q.id}.completeText`) || q.completeText, gains: opts.noReward ? null : gainsOf(q.rewards) });
      const p = G.player;
      if (p && G.fx?.burst && G.state !== 'cinematic') { G.fx.burst('levelup', p.pos.x, 1.0, p.pos.z, { count: 24, scale: 0.8 }); G.fx.burst('gold', p.pos.x, 1.4, p.pos.z, { count: 14 }); }
      G.audio?.music?.stinger?.('quest');
    }
    G.events.emit('quest:completed', { questId: q.id });
    if (this.tracked === q.id) this.track(null);
    this.markers.dirty = true;
    this.refresh();
    try { this.markers.update(0, 0); } catch (e) {}
    G.difficulty?.checkUnlocks?.();
    G.save?.autosave?.('quest');
  }

  _reward(q) {
    const rw = q.rewards || {};
    const p = G.player, c = G.character;
    const settlement = G.settlement || G.worldsys?.settlement;
    if (rw.wood || rw.stone || rw.iron || rw.essence || rw.food) {
      const { wood, stone, iron, essence, food } = rw;
      settlement?.addResources({ wood, stone, iron, essence, food });
    }
    if (rw.settlementMorale && settlement) {
      const state = settlement.getState();
      state.questMorale = Math.min(8, (state.questMorale || 0) + rw.settlementMorale);
      settlement.updateMorale();
    }
    if (rw.xp && G.progression) G.progression.addXp(rw.xp, { raw: true, reason: 'quest' });
    if (rw.gold) {
      if (G.inventory?.addGold) G.inventory.addGold(rw.gold, 'quest');
      else if (c) c.gold = (c.gold || 0) + rw.gold;
    }
    if (rw.item && G.items?.rollQuestReward && p) {
      try {
        const lvl = Math.max(1, p.level || 1);
        const drops = G.items.rollQuestReward({ ...rw.item, level: lvl + 1, cls: p.cls || c?.cls, difficulty: c?.difficulty });
        const item = drops && drops[0] && drops[0].item;
        if (item) {
          if (G.loot?.drop && G.world?.current && G.state !== 'cinematic') G.loot.drop(item, p.pos.x, p.pos.z, { burst: true });
          else if (G.inventory?.add) G.inventory.add(item);
        }
      } catch (e) { console.error('[quests] reward item', e); }
    }
    q._lastReward = rw;
  }

  // ------------------------------------------------------------------------------------------------ events
  /**
   * Feed an event: {type, target, area?, level?, family?, n?, finish?}. Advances every matching quest. An event that
   * matches a LATER (non-talk) objective of an active quest skips the steps before it; available quests auto-accept
   * when the player makes progress on them.
   */
  notify(evt) {
    const d = this.data;
    if (!d || !evt || !evt.type) return false;
    if (evt.area === undefined) evt.area = G.world?.id || null;
    if (evt.level === undefined && evt.area === G.world?.id) evt.level = G.world?.current?.level || 1;
    this.refresh();
    const handled = new Set();
    const prevQuiet = this._quiet;
    if (evt.quiet) this._quiet = true;
    let any = false;
    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (const q of QUESTS) {
        if (q.pack || handled.has(q.id) || (evt.only && !evt.only.includes(q.id))) continue;
        const r = d[q.id];
        if (r.state !== 'active' && r.state !== 'available') continue;
        let hit = -1;
        for (let i = r.step; i < q.objectives.length; i++) {
          const o = q.objectives[i];
          if (i > r.step && o.type === 'talk') break;          // never skip past a turn-in
          if (this._matches(o, evt)) hit = i;
        }
        if (hit < 0) continue;
        // Hauptquests nimmt man beim Auftraggeber an, nicht im Vorbeigehen (Nebenquests dürfen gefunden werden)
        if (r.state === 'available' && q.kind === 'main') continue;
        handled.add(q.id);
        if (r.state === 'available') this.accept(q.id, { silent: !!evt.quiet });
        const o = q.objectives[hit];
        if (hit === r.step && (o.count || 1) > 1 && !evt.finish) {
          // countOnly: progress display (the first horde completes on 'horde:cleared', not on a kill count)
          r.count = Math.min(evt.countOnly ? o.count - 1 : o.count, r.count + (evt.n || 1));
          G.events.emit('quest:updated', { questId: q.id, step: r.step, count: r.count });
          if (r.count < o.count || evt.countOnly) { any = true; continue; }
        }
        this._advance(q, hit + 1);
        changed = any = true;
      }
      if (!changed) break;
      this.refresh();
    }
    this._quiet = prevQuiet;
    return any;
  }

  _matches(obj, evt) {
    const tests = obj.alt ? [obj, ...obj.alt] : [obj];
    for (const o of tests) {
      if (o.type !== evt.type) continue;
      const tOk = o.type === 'killType' ? (evt.target === o.target || evt.family === o.target) : evt.target === o.target;
      if (!tOk) continue;
      if (o.type === 'reach' || o.type === 'killType' || o.type === 'horde') {
        const area = o.area || obj.area;
        if (area && evt.area && area !== evt.area) continue;
        const level = o === obj ? obj.level : o.level;
        if (level && evt.level) {
          // entering a deeper level of the target area also counts as reaching it
          if (o.type === 'reach' && o.target === area ? evt.level < level : evt.level !== level) continue;
        }
      }
      return true;
    }
    return false;
  }

  _onKill(p) {
    if (!p || p.warmup) return;
    const area = p.area || G.world?.id;
    // quest 1: the first-minute horde (progress per kill, done on horde:cleared); fallback when no horde exists
    const st = this.state('ashAtTheGate');
    if (st === 'active' || st === 'available') {
      if (p.firstHorde) this.notify({ type: 'horde', target: 'firstHorde', area, n: 1, countOnly: true });
      // (nur am Tor: auf dem Weg von Wendelhain zählen Welklinge noch nicht, die Horde kommt erst dort)
      else if (area === 'greyfields' && (p.type === 'ghoul' || p.family === 'ghouls') && !G.monsters?.packs?.has?.('firstHorde')
        && G.player && Math.hypot(G.player.pos.x - 27, G.player.pos.z - 111.5) < 30) this.notify({ type: 'horde', target: 'firstHorde', area, n: 1 });
    }
    // the named rare elite of "A Name in Ash"
    const name = p.elite && p.elite.name;
    if (name === MORROW || (p.monster && p.monster.displayName === MORROW && p.eliteRank === 'rare')) {
      this.setFlag('morrowSlain', true);
      this.notify({ type: 'kill', target: 'morrowGrimtallow', area });
    }
    // the bounty hunt alpha wolf in "Die Jagd auf das Hunger-Rudel"
    if (p.type === 'alphaAshWolf' || p.target === 'alphaAshWolf' || (p.monster && (p.monster.type === 'alphaAshWolf' || p.monster.displayName === 'Alpha-Glutwolf'))) {
      this.setFlag('alphaAshWolfSlain', true);
      this.notify({ type: 'kill', target: 'alphaAshWolf', area });
    }
    // mini-bosses that are plain monster types (the bosses system may also emit miniboss:defeated)
    // (never inside a rift: a guardian / mini-boss rig there must not open the story gates of Slagjaw / the Silt Abbot)
    if (p.type && BOSS_IDS.includes(p.type) && area !== 'rift' && (p.eliteRank === 'miniboss' || p.isBoss || p.rank === 'miniboss' || p.rank === 'boss')) this.bossDefeated(p.type);
    if (p.type || p.family) this.notify({ type: 'killType', target: p.type, family: p.family, area });
  }

  /** A boss / mini-boss died (idempotent per id). */
  bossDefeated(id, opts = {}) {
    if (!id || !G.character) return;
    const f = this.flags;
    if (!f[id]) { f[id] = true; G.events.emit('flag:changed', { key: id, value: true }); }
    const c = G.character;
    if (!Array.isArray(c.bossesKilled)) c.bossesKilled = [];
    if (!c.bossesKilled.includes(id)) c.bossesKilled.push(id);
    this.notify({ type: 'killBoss', target: id, area: undefined, level: undefined });
    if (id === 'siltAbbot' && !f.abbotKey) {
      f.abbotKey = true;
      G.ui?.toast?.(`You take ${QUEST_ITEMS.abbotKey.name}. ${QUEST_ITEMS.abbotKey.text}`, 5);
      this.notify({ type: 'collect', target: 'abbotKey' });
    }
    if (id === 'varkhul' && !opts.fromFlag) G.ending?.armFromBoss?.();   // a flag alone (debug / old save) never rolls the ending
    G.difficulty?.checkUnlocks?.();
    if (!opts.fromFlag) G.save?.autosave?.('boss');
  }

  _onAreaEnter(id, level) {
    if (!G.character || G.state === 'menu') return;
    const f = this.flags;
    (f.visited ||= {})[`${id}:${level}`] = true;
    // alte Spielstände (vor dem Prolog): wer „Sturm auf Hallstein“ begonnen oder die Horde gebrochen hat, hat Aleit verabschiedet
    const ag = this.state('ashAtTheGate');
    if ((G.character.firstHordeCleared || ag === 'active' || ag === 'done') && this.state('aleitsHint') !== 'done') {
      const r = this.rec('aleitsHint');
      if (r) { r.state = 'done'; r.step = 1; r.count = 0; }
      f.aleitShard = true;
    }
    this.refresh();
    // the gate horde re-forms whenever the Grey Fields are rebuilt before it was broken: its kill count starts over
    if (id === 'greyfields' && this.state('ashAtTheGate') === 'active') { const r = this.rec('ashAtTheGate'); if (r) r.count = 0; }
    // an old save that already broke the horde
    if (G.character.firstHordeCleared && this.state('ashAtTheGate') !== 'done') this.notify({ type: 'horde', target: 'firstHorde', area: 'greyfields', finish: true, quiet: true });
    this.notify({ type: 'reach', target: id, area: id, level });
    this.world.enter(id, level);
    this.markers.dirty = true;
  }

  // ------------------------------------------------------------------------------------------------ npcs
  forNpc(npcId) {
    return {
      available: QUESTS.filter((q) => !q.pack && q.giver === npcId && this.state(q.id) === 'available'),
      ready: QUESTS.filter((q) => this.ready(q.id) && this.objective(q.id).target === npcId),
      active: QUESTS.filter((q) => !q.pack && q.giver === npcId && this.state(q.id) === 'active'),
    };
  }

  /** Accept every quest this NPC offers. Returns the accepted quest defs. */
  offer(npcId) {
    this.refresh();
    const out = [];
    for (const q of QUESTS) if (!q.pack && q.giver === npcId && this.state(q.id) === 'available' && this.accept(q.id)) out.push(q);
    return out;
  }

  /** Hand in every quest whose turn-in talk targets this NPC. Returns the completed quest defs. */
  turnIn(npcId) {
    const before = new Set(this.done().map((q) => q.id));
    this.notify({ type: 'talk', target: npcId });
    const completed = this.done().filter((q) => !before.has(q.id));
    if (completed.some((q) => q.id === 'bounty_wolves_hunger')) {
      if (G.settlement) {
        import('../worldsys/settlementDefense.js').then((m) => {
          m.executeThreatCountermeasure?.(G.settlement, 'wolves_hunger', 'repel');
        }).catch(() => {});
      }
    }
    return completed;
  }

  /** Talking to an NPC: turn in first, then take new work. */
  talk(npcId) {
    const completed = this.turnIn(npcId);
    const offered = this.offer(npcId);
    return { completed, offered };
  }

  // ------------------------------------------------------------------------------------------------ tracking
  get tracked() { return G.character?.flags?.trackedQuest || null; }
  track(id) {
    if (!G.character) return;
    this.flags.trackedQuest = id || null;
    this.markers.dirty = true;
    G.events.emit('quest:updated', { questId: id, tracked: true });
    try {
      this.markers.update(0, 0);
    } catch (e) { /* ignore */ }
  }

  /** The quest the floating marker follows: tracked, else the first active main, else any active, else an available main. */
  focus() {
    const t = this.tracked;
    if (t && this.state(t) === 'active') return this.def(t);
    const act = this.active();
    return act.find((q) => q.kind === 'main') || act[0] || this.available().find((q) => q.kind === 'main') || null;
  }

  /** Weg in eine Zielprovinz: Wegstein der Provinz, Wegweiser des Gebiets, sonst der Weg in die Wendelauen. */
  _wayToProvince(key) {
    const t = getQuestProvince(key);
    if (!t) return null;
    const w = G.world.id === 'province' ? G.world.current?.built?.poiSpots?.waystone : G.signposts?.here?.[0];
    if (!w) { const l = locate('_', 'greyfields', null, this); return l && { ...l, r: l.r || 2 }; }
    const tpl = G.t?.('travel.marker'), name = t.fullName || t.name;
    return { x: w.x, z: w.z, r: 3, label: (tpl && tpl !== 'travel.marker' ? tpl : 'Reise nach {name}').replace('{name}', name), kind: 'entrance', route: true };
  }

  /** Zielprovinzen der Grundquests für Weltkarte und Grenz-Station: [{ pid, list: [{ title, obj }], focus }]. */
  onMap() {
    const pins = new Map(), story = this.world?.act2?.story;
    if (!story || !G.character) return [];
    for (const q of this.active()) {
      const o = q.pack ? null : this.objective(q.id);
      if (!o || o.type !== 'interact') continue;
      for (const key of story.provincesOf(o.marker?.target || o.target)) {
        const pid = +getQuestProvince(key)?.pid;
        if (!pid) continue;
        const e = pins.get(pid) || pins.set(pid, { pid, list: [], focus: false }).get(pid);
        const txt = (k, alt) => { const v = G.t?.(k); return v && v !== k ? v : alt; };
        e.list.push({ title: txt(`quests.${q.id}.title`, q.title), obj: txt(`quests.${q.id}.objectives.${o.id}`, o.text) });
        if (!G.sagas?.tracked && this.focus()?.id === q.id) e.focus = true;
      }
    }
    return [...pins.values()];
  }

  /** Marker targets for the active / available quests: [{questId, x, z, label, kind, focus, objective}]. */
  targets() {
    const out = [];
    if (!G.world?.current || !G.character) return out;
    const focus = this.focus();
    const inTown = G.world.id === 'town';
    const list = [...this.active(), ...this.available().filter((q) => q.kind === 'main' || inTown)];
    for (const q of list) {
      // Katalog-Entwürfe (Akt II+) haben noch keine Spielinhalte: kein Marker auf ihren Gebern (Maren blieb sonst markiert)
      if (!QUEST_BY_ID[q.id] || q.pack) continue;         // Questakten melden ihre Ziele unten selbst
      const st = this.state(q.id);
      let obj = st === 'active' ? this.objective(q.id) : null;
      let marker = obj ? (obj.marker || (obj.target ? { area: obj.area, target: obj.target } : null)) : { area: 'town', target: q.giver };
      if (!marker) continue;
      // Story-Objekte (z. B. fünf Notizen an fünf Orten): zum nächsten offenen Objekt führen, auch in andere Gebiete.
      // (Der Katalog trägt bei Zielen ohne Gebiet von selbst eines ein, darauf ist hier kein Verlass.)
      if (obj && obj.type === 'interact' && this.world?.act2?.story?.handles?.(marker.target)) {
        const at = this.world?.act2?.story?.areaOf?.(marker.target);
        if (at) marker = { ...marker, area: at.area, level: at.level };
        if (at?.provinceKey && !matchesCurrentProvince(at.provinceKey)) {
          const way = this._wayToProvince(at.provinceKey);
          if (way) out.push({ questId: q.id, ...way, glyph: null, focus: focus && focus.id === q.id, objective: obj });
          continue;
        }
      }
      const loc = locate(marker.target, marker.area, marker.level, this);
      if (!loc) continue;
      const title = G.t?.(`quests.${q.id}.title`) || q.title;
      const objText = obj ? (G.t?.(`quests.${q.id}.objectives.${obj.id}`) || obj.text || '') : '';
      out.push({ questId: q.id, x: loc.x, z: loc.z, r: loc.r, label: loc.label || (obj ? (objText.length <= 30 ? objText : title) : `${G.t?.('dialogue.speak_to') ?? 'Sprich mit'} ${NPCS[q.giver]?.name || q.giver}`), kind: loc.kind || (obj && obj.type === 'talk' ? 'npc' : 'quest'), glyph: loc.route ? null : (!obj ? '!' : obj.type === 'talk' ? '?' : null), focus: focus && focus.id === q.id, objective: obj, route: !!loc.route });
    }

    // In province area: merge provincial quest targets for minimap & direction chevrons
    if (G.world?.id === 'province' && G.provinceQuests?.targets) {
      try {
        const pTargets = G.provinceQuests.targets();
        out.push(...pTargets);
      } catch (e) {
        console.warn('[quests] province targets err', e);
      }
    }
    if (G.packs) { try { out.push(...G.packs.targets()); } catch (e) { console.warn('[quests] packs', e); } }
    // Erzählungen (src/quests/sagas): eine verfolgte Erzählung führt den Pfeil, sonst bleiben sie Nebenziele
    if (G.sagas) {
      try {
        const st = G.sagas.targets();
        if (st.some((t) => t.focus)) for (const t of out) t.focus = false;
        out.push(...st);
      } catch (e) { console.warn('[quests] sagas', e); }
    }

    return out;
  }

  // ------------------------------------------------------------------------------------------------ frame
  update(dt, realDt) {
    if (!G.character || !G.world?.current) return;
    if (G.state === 'menu' || G.state === 'loading' || G.state === 'create') return;
    this.world.update(dt, realDt);
    this._reachT -= realDt;
    if (this._reachT <= 0 && G.state === 'playing') {
      this._reachT = 0.25;
      this._checkReach();
      this._scanFlags();
      this._syncFacts();
    }
    this.markers.update(dt, realDt);
  }

  /**
   * Gespeicherte Weltfakten auf aktive Quests nachtragen: Glutstein, Saatgut, Alpha-Wolf, Schädel, Gerettete,
   * geläuterte Haine und beruhigte Weidetiere zählten bisher nur im Moment der Tat. Wer das vor der Annahme erledigt
   * hatte (oder bevor eine Quest aktiv wurde), blieb für immer an diesem Schritt hängen.
   */
  _syncFacts() {
    const d = this.data, c = G.character, f = this.flags;
    if (!d || !c || !f) return;
    const FACTS = [
      ['pureCinderCollected', { type: 'collect', target: 'pureCinder', area: 'greyfields' }],
      ['ancientSeedsCollected', { type: 'collect', target: 'ancientSeeds', area: 'greyfields' }],
      ['alphaAshWolfSlain', { type: 'kill', target: 'alphaAshWolf', area: 'greyfields' }],
      ['alphaWolfSkullCollected', { type: 'collect', target: 'alphaWolfSkull', area: 'greyfields' }],
      ['wrenRescued', { type: 'interact', target: 'wren', area: 'greyfields' }],
      ['voranRescued', { type: 'interact', target: 'voran', area: 'greyfields' }],
      ['lyraRescued', { type: 'interact', target: 'lyra', area: 'greyfields' }],
      ['theronRescued', { type: 'interact', target: 'theron', area: 'greyfields' }],
    ];
    for (const [flag, evt] of FACTS) {
      if (!f[flag]) continue;
      const ids = [];
      for (const q of QUESTS) {
        const r = d[q.id];
        if (!r || r.state !== 'active') continue;
        for (let i = r.step; i < q.objectives.length; i++) {
          const o = q.objectives[i];
          if (i > r.step && o.type === 'talk') break;
          if (this._matches(o, evt)) { ids.push(q.id); break; }
        }
      }
      if (ids.length) this.notify({ ...evt, only: ids });
    }
    // Zähl-Ziele aus dem Spielstand: geläuterte Haine, beruhigte Weidetiere
    const counted = [
      ['purifyTwelveGroves', 'purifyAll', Array.isArray(c.healedGroves) ? c.healedGroves.length : 0],
      ['lostLivestock', 'findCattle', [0, 1, 2].filter((i) => f[`lostCattleRescued_${i}`]).length],
    ];
    for (const [qid, oid, n] of counted) {
      const q = QUEST_BY_ID[qid], r = d[qid];
      if (!q || !r || r.state !== 'active' || !n) continue;
      const o = q.objectives[r.step];
      if (!o || o.id !== oid || n <= r.count) continue;
      r.count = Math.min(o.count || 1, n);
      if (r.count >= (o.count || 1)) this._advance(q, r.step + 1);
      else G.events.emit('quest:updated', { questId: qid, step: r.step, count: r.count });
    }
  }

  /** Boss flags set by other systems / debug directly in character.flags still drive the quests (idempotent). */
  _scanFlags() {
    const f = G.character?.flags;
    if (!f) return;
    const c = G.character;
    for (const id of BOSS_IDS) if (f[id] && !(Array.isArray(c.bossesKilled) && c.bossesKilled.includes(id))) this.bossDefeated(id, { fromFlag: true });
  }

  /** 'reach' objectives with a named spot in the current area complete when the hero comes close. */
  _checkReach() {
    const p = G.player, cur = G.world.current;
    if (!p || !cur) return;
    for (const q of [...this.active(), ...this.available()]) {
      if (q.pack) continue;
      const r = this.rec(q.id);
      for (let i = r.step; i < q.objectives.length; i++) {
        const o = q.objectives[i];
        if (o.type === 'talk') break;
        if (o.type !== 'reach' || o.target === o.area || o.area !== cur.id || (o.level && o.level !== cur.level)) continue;
        const loc = locate(o.target, o.area, o.level, this);
        if (!loc || loc.route) continue;
        const rad = Math.max(6, (loc.r || 0) * 0.8);
        if (Math.hypot(p.pos.x - loc.x, p.pos.z - loc.z) <= rad) { this.notify({ type: 'reach', target: o.target, area: cur.id, level: cur.level }); return; }
      }
    }
  }

  // ------------------------------------------------------------------------------------------------ debug
  _installDebug() {
    const d = G.debug;
    d.quest = (id, state) => {
      if (!id) return this.summary();
      if (state === 'done') return this.complete(id);
      if (state === 'active') { const r = this.rec(id); if (r && r.state !== 'active') { r.state = 'available'; this.accept(id); } return this.state(id); }
      if (state === 'available' || state === 'locked') { const r = this.rec(id); if (r) { r.state = state; r.step = 0; r.count = 0; } G.events.emit('quest:updated', { questId: id }); return this.state(id); }
      if (typeof state === 'number' || (typeof state === 'string' && state)) return this.progress(id, state);
      return this.state(id);
    };
    d.questEvent = (evt) => this.notify({ ...evt });
    d.quests = () => this.summary();
    d.resetBounty = (id = 'bounty_wolves_hunger') => this.resetQuest(id);
    window.resetBounties = (id = 'bounty_wolves_hunger') => {
      const res = this.resetQuest(id);
      G.ui?.toast?.(`Kopfgeldjagd "${id}" zurückgesetzt!`, 4.0);
      return res;
    };
    d.questTargets = () => this.targets().map((t) => ({ ...t, objective: t.objective && t.objective.id }));
    d.talk = (npcId) => { const r = this.talk(npcId); return { completed: r.completed.map((q) => q.id), offered: r.offered.map((q) => q.id) }; };
    const prevFlag = d.flag;
    d.flag = (k, v = true) => { try { prevFlag?.(k, v); } catch (e) { /* other system's hook */ } this.setFlag(k, v); return this.flags[k]; };
    d.completeAllQuests = () => { for (const q of QUESTS) if (q.id !== 'ashKing') this.complete(q.id, { noReward: true }); return this.summary(); };
    if (G.dev?.addSection) {
      try {
        const S = G.dev.addSection('Quests');
        G.dev.addInfo(S, () => { const f = this.focus(); const o = f && this.objective(f.id); return f ? `${f.title}: ${o ? o.text : 'speak to the giver'}` : 'no active quest'; });
        G.dev.addButton(S, 'Advance focus quest', () => { const f = this.focus(); if (f) this.progress(f.id); });
        G.dev.addButton(S, 'Complete all but the last', () => d.completeAllQuests());
        G.dev.addButton(S, 'Open quest log (J)', () => G.ui.open('quests'));
        G.dev.addButton(S, 'Play the ending', () => G.ending?.play?.());
      } catch (e) { /* dev panel optional */ }
    }
  }

  summary() {
    const out = {};
    for (const q of QUESTS) { const r = this.rec(q.id); out[q.id] = r ? { state: r.state, step: r.step, count: r.count, objective: this.objective(q.id)?.id || null } : null; }
    return out;
  }
}

/** Create G.quests + G.difficulty-independent UI pieces; register the frame update (ORDER.quests). */
export function installQuests(loop) {
  const q = new QuestSystem();
  G.quests = q;
  q.init();
  loop.add('quests', ORDER.quests, (dt, rdt) => q.update(dt, rdt));
  return q;
}
