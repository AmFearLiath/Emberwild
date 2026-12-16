// Hero stats (Brief #82, #89; ARCHITECTURE §8; pass-2 contract "Stats & progression").
//   computeStats({cls, level, equipment, talents, buffs, extraMods}) → stats   (pure, runs in Node)
//   G.stats = new StatsSystem():  compute(player), addBuff({id, name, stats, mods, dur, icon}), removeBuff(id),
//   addMod(id) / removeMod(id) (debug), buffs (HUD buff bar), + the player resource API installed on G.player:
//   player.resource / resourceMax / resourceKind ('rage'|'mana'|'essence'), player.spend(n) → bool, player.gain(n).
// Stat keys come from src/data/items/stats.js; every source is additive, % keys are whole percent points.
import { G } from '../core/G.js';
import { getClass } from '../data/classes.js';
import { growthAt } from '../data/progression.js';
import { talentEffects } from '../data/talents.js';
import { equipmentStats, weaponDamage } from '../items/itemStats.js';
import { startingGear } from '../items/itemGen.js';
import { makeRng } from '../items/prng.js';
import { HERO } from '../combat/tuning.js';

export const ELEMENTS = ['physical', 'fire', 'frost', 'lightning', 'shadow'];
const EL_PCT = { physical: 'physDmgPct', fire: 'fireDmgPct', frost: 'frostDmgPct', lightning: 'lightningDmgPct', shadow: 'shadowDmgPct' };
const RES_KEY = { physical: 'resPhysical', fire: 'resFire', frost: 'resFrost', lightning: 'resLightning', shadow: 'resShadow' };
/** Hero run speed at a class base moveSpeed of 5.0 (the hero Run clip's planted-feet speed, docs/ASSETS.md). */
export const RUN_SPEED_REF = 6.2;
const FISTS = { min: 1, max: 3, aps: 1.2 };

const _starter = {};
/** The class starting gear (deterministic), used for empty slots — the hero model shows the same starter visuals. */
export function starterEquipment(cls) {
  if (!_starter[cls]) {
    try { _starter[cls] = startingGear(cls, makeRng('starter:' + cls)); } catch (e) { _starter[cls] = {}; }
  }
  return _starter[cls];
}

/** Equipment with empty starter slots filled by the class starter items (no offhand next to a two-hander). */
export function effectiveEquipment(cls, equipment = {}) {
  const eq = { ...(equipment || {}) };
  const st = starterEquipment(cls);
  for (const slot in st) {
    if (eq[slot]) continue;
    if (slot === 'offhand' && eq.weapon && eq.weapon.hands === 2) continue;
    eq[slot] = st[slot];
  }
  return eq;
}

function addInto(out, src) {
  if (!src) return;
  for (const k in src) {
    const v = src[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = (out[k] || 0) + v;
  }
}

/**
 * Boni der Siedlung (G.settlement.getHeroBonuses) als Heldenwerte. „Alle Werte" erhöht Leben, Rüstung und Schaden.
 * Erfahrung, Goldfund und Regeneration laufen über dieselben Schlüssel wie Ausrüstung und Geflecht.
 */
export function settlementStats(b) {
  if (!b) return null;
  const all = b.allStatsPct || 0;
  return {
    life: b.maxHp || 0, lifeRegen: b.hpRegen || 0, lifePct: all,
    armorPct: (b.armorPct || 0) + all, dmgPct: (b.damagePct || 0) + all,
    critChance: b.critPct || 0, moveSpeedPct: b.moveSpeedPct || 0, goldFind: b.goldFindPct || 0, xpPct: b.xpPct || 0,
  };
}

/**
 * Pure stat computation. input: {cls, level, equipment ({slot: item}), talents ({nodeId: rank}),
 * buffs ([{stats, mods}]), extraMods (iterable of mod ids), starter (default true: fill empty starter slots)}.
 */
export function computeStats(input = {}) {
  const clsId = input.cls || 'ironclad';
  const cls = getClass(clsId);
  const base = cls.base;
  const level = Math.max(1, Math.min(30, input.level || 1));
  const equipment = input.starter === false ? (input.equipment || {}) : effectiveEquipment(clsId, input.equipment);
  const tal = talentEffects(clsId, input.talents || {});
  const t = {};
  addInto(t, growthAt(clsId, level));
  addInto(t, equipmentStats(equipment));
  addInto(t, tal.stats);
  addInto(t, input.legacy);     // Freischaltungen der Hauptgeschichte (G.unlocks.heroStats)
  addInto(t, input.settlement); // gebaute Siedlung (settlementStats)
  addInto(t, input.memories);   // Erinnerungen im Resonanzgeflecht (Geschichte, G.talents.memoryStats)
  addInto(t, input.lab);        // Forschungslabor (Zauber, Schmiede, Gebäude, Vaelith-Magie)
  const mods = new Set(tal.mods);
  for (const b of input.buffs || []) { addInto(t, b.stats); for (const m of b.mods || []) mods.add(m); }
  for (const it of Object.values(equipment)) if (it && it.legendary && it.legendary.mod) mods.add(it.legendary.mod);
  for (const m of input.extraMods || []) mods.add(m);
  const g = (k) => t[k] || 0;

  const w = weaponDamage(equipment.weapon) || FISTS;
  const resist = {};
  for (const el of ELEMENTS) resist[el] = Math.min(HERO.resistCap, Math.max(0, ((base.resist?.[el] || 0) + g('resAll') + g(RES_KEY[el])) / 100));
  const elementPct = {};
  for (const el of ELEMENTS) elementPct[el] = g(EL_PCT[el]);
  const skillRanks = {};
  for (const k in t) if (k.startsWith('skill_')) skillRanks[k.slice(6)] = Math.round(t[k]);

  const s = {
    level, cls: clsId,
    maxHp: Math.max(1, Math.round((base.life + g('life')) * (1 + g('lifePct') / 100))),
    armor: Math.max(0, Math.round((base.armor + g('armor')) * (1 + g('armorPct') / 100))),
    resist,
    dmgMin: Math.max(0.5, w.min + g('dmgFlatMin')),
    dmgMax: Math.max(1, w.max + g('dmgFlatMax')),
    dmgPct: g('dmgPct'),
    aps: w.aps * (1 + g('atkSpeedPct') / 100),
    castSpeed: 1 + g('castSpeedPct') / 100,
    atkSpeedPct: g('atkSpeedPct'),
    critChance: Math.min(75, base.critChance + g('critChance')),
    critDmg: base.critDmg + g('critDmg'),
    moveSpeed: RUN_SPEED_REF * (base.moveSpeed / 5) * (1 + Math.min(40, g('moveSpeedPct')) / 100),
    resourceMax: Math.round(cls.resource.max + g('resourceMax')),
    resourceRegen: (cls.resource.regen || 0) + g('resourceRegen'),
    resourceGen: 1 + g('resourceGenPct') / 100,
    cdr: Math.min(40, g('cdrPct')) / 100,
    lifeOnHit: g('lifeOnHit'), lifeOnKill: g('lifeOnKill'), lifeSteal: g('lifeSteal'),
    lifeRegen: (base.lifeRegen || 0) + g('lifeRegen'),
    areaDmg: g('areaDmgPct'),
    elementPct,
    skillRanks,
    mods,
    goldFind: g('goldFind'), magicFind: g('magicFind'), xpPct: g('xpPct'), potionPct: g('potionPct'),
    minionDmgPct: g('minionDmgPct'), minionLifePct: g('minionLifePct'), dmgVsElites: g('dmgVsElites'),
    dmgReductionPct: Math.min(HERO.dmgReductionCap, g('dmgReductionPct')),
    blockChance: Math.min(HERO.blockCap, g('blockChance')),
    thorns: g('thorns'),
    weaponType: equipment.weapon ? equipment.weapon.type : null,
    hands: equipment.weapon ? equipment.weapon.hands || 1 : 1,
    totals: t,
  };
  s.dmgMult = 1 + s.dmgPct / 100;
  s.dps = Math.round(((s.dmgMin + s.dmgMax) / 2) * s.aps * s.dmgMult * (1 + (s.critChance / 100) * (s.critDmg / 100)) * 10) / 10;
  return s;
}

/** G.stats — recomputes the hero's stats, owns timed buffs and the player resource. */
export class StatsSystem {
  constructor() {
    this.buffs = [];             // [{id, name, icon, stats, mods, dur, t}]
    this.extraMods = new Set();  // debug / runtime mods (G.debug.addMod)
    this._charId = null;
    this._emptyT = 0;
  }

  init() {
    G.stats = this;
    this.installPlayer(G.player);
    const re = () => this.compute();
    G.events.on('item:equipped', re);
    G.events.on('item:unequipped', re);
    G.events.on('talents:changed', re);
    G.events.on('player:levelup', re);
    G.events.on('lab:changed', re);
    // Siedlung: 'settlement:changed' feuert oft (jeder Rohstoff) → nur vormerken, update() vergleicht und rechnet bei Bedarf
    for (const ev of ['settlement:changed', 'buildmode:structureCompleted', 'buildmode:structureDemolished', 'area:enter']) G.events.on(ev, () => { this._townDirty = true; });
    G.events.on('area:enter', () => this.syncCharacter());
    G.save.addWriter((c) => { if (G.player && c === G.character && G.player.resourceKind === 'essence') c.essence = Math.round(G.player.resource); });
  }

  /** Install resource fields + spend/gain on the player actor (player.js stays untouched). */
  installPlayer(p) {
    if (!p || p._statsInstalled) return;
    p._statsInstalled = true;
    p.resource = 0; p.resourceMax = 100; p.resourceKind = 'rage';
    p.lastCombatT = -99;
    p.mods = new Set();
    /** Spend resource; false (with a fizzle sound, rate-limited) when there is not enough. */
    p.spend = (n) => {
      if (!(n > 0)) return true;
      if (p.resource + 1e-6 >= n) { p.resource = Math.max(0, p.resource - n); return true; }
      const now = G.time ? G.time.realNow : 0;
      if (now - this._emptyT > 0.6) { this._emptyT = now; G.audio?.play('player_resource_empty'); }
      return false;
    };
    /** Gain resource (× resource generation unless opts.raw). Returns the amount gained. */
    p.gain = (n, opts = {}) => {
      if (!(n > 0)) return 0;
      const mult = opts.raw ? 1 : (p.stats && p.stats.resourceGen) || 1;
      const before = p.resource;
      p.resource = Math.min(p.resourceMax, p.resource + n * mult);
      return p.resource - before;
    };
    p.inCombat = () => (G.time ? G.time.now - p.lastCombatT < HERO.combatWindow : false);
  }

  /** Character changed (new game / continue) → full reset of hp + resource; otherwise keep values. */
  syncCharacter() {
    const p = G.player, c = G.character;
    if (!p || !c) return;
    if (c.id !== this._charId) {
      this._charId = c.id;
      this.buffs.length = 0;
      if (p.level !== c.level) p.level = c.level;
      this.compute(p);
      p.hp = p.maxHp;
      const res = getClass(p.cls).resource;
      p.resource = res.id === 'essence' && Number.isFinite(c.essence) ? Math.min(p.resourceMax, c.essence) : Math.min(p.resourceMax, res.start || 0);
      G.events.emit('stats:changed', { stats: p.stats, reset: true });
    } else this.compute(p);
  }

  /** Siedlungsboni neu lesen; true, wenn sie sich geändert haben. */
  _readTown() {
    this._townDirty = false;
    let b = null;
    try { b = G.character ? G.settlement?.getHeroBonuses?.() || null : null; } catch (e) { console.warn('[stats] Siedlungsboni', e); }
    const sig = b ? JSON.stringify(b) : '';
    if (sig === this._townSig) return false;
    this._townSig = sig; this._town = settlementStats(b);
    if (G.player) G.player.settlementBonuses = b;
    return true;
  }

  /** Werte des Helden mit einer bestimmten Ausrüstung, ohne etwas zu ändern (Vergleich im Inventar). */
  preview(equipment, p = G.player) {
    const c = G.character;
    return computeStats({
      cls: p.cls, level: p.level, equipment, talents: c ? c.talents : {},
      starter: !(c && c.gearInit), // pass 3: once the inventory gave the class starter gear as real items, an empty slot is empty
      buffs: this.buffs, extraMods: this.extraMods, memories: G.talents ? G.talents.memoryStats() : null,
      legacy: G.unlocks?.heroStats?.(), settlement: this._town,
      lab: G.animals?.lab?.heroStats?.() || null,
    });
  }

  /** Recompute player.stats and push the derived fields onto the actor (keeps the hp fraction). */
  compute(p = G.player) {
    if (!p) return null;
    const c = G.character;
    this._readTown();
    const s = this.preview(c ? c.equipment : {}, p);
    const oldMax = p.maxHp || s.maxHp;
    const frac = oldMax > 0 ? Math.max(0, Math.min(1, p.hp / oldMax)) : 1;
    p.stats = s;
    p.maxHp = s.maxHp;
    if (p.alive || p.hp > 0) p.hp = Math.min(s.maxHp, Math.max(p.hp > 0 ? 1 : 0, frac * s.maxHp));
    p.armor = s.armor;
    p.resist = s.resist;
    p.mods = s.mods;
    const res = getClass(p.cls).resource;
    p.resourceKind = res.id;
    p.resourceMax = s.resourceMax;
    p.resource = Math.min(p.resource || 0, p.resourceMax);
    if (p.radius !== undefined && getClass(p.cls).base.radius) p.radius = getClass(p.cls).base.radius;
    G.events?.emit('stats:changed', { stats: s });
    return s;
  }

  /** Timed buff: {id, name, icon, stats: {statKey: v}, mods: [modId], dur (s)}. Same id refreshes. */
  addBuff(b) {
    if (!b || !b.id) return null;
    const dur = b.dur ?? 10;
    let e = this.buffs.find((x) => x.id === b.id);
    if (e) { Object.assign(e, b); e.t = dur; e.dur = dur; }
    else { e = { name: b.id, icon: b.id, stats: {}, mods: [], ...b, dur, t: dur }; this.buffs.push(e); }
    this.compute();
    G.events.emit('buff:added', { buff: e });
    return e;
  }

  removeBuff(id, expired = false) {
    const i = this.buffs.findIndex((x) => x.id === id);
    if (i < 0) return false;
    const [b] = this.buffs.splice(i, 1);
    this.compute();
    if (expired) G.audio?.play('player_buff_end');
    G.events.emit('buff:removed', { buff: b, expired });
    return true;
  }

  hasBuff(id) { return this.buffs.some((b) => b.id === id); }

  addMod(id) { this.extraMods.add(id); this.compute(); return [...(G.player?.mods || [])]; }
  removeMod(id) { this.extraMods.delete(id); this.compute(); return [...(G.player?.mods || [])]; }

  update(dt) {
    const p = G.player;
    if (!p || !p.stats || !p.stats.maxHp) return;
    if (this._townDirty && (this._townT = (this._townT || 0) + 1) >= 20) { this._townT = 0; if (this._readTown()) this.compute(p); }
    // buffs
    for (let i = this.buffs.length - 1; i >= 0; i--) {
      const b = this.buffs[i];
      b.t -= dt;
      if (b.t <= 0) this.removeBuff(b.id, true);
    }
    if (!(dt > 0) || !p.alive || G.state !== 'playing') return;
    // regeneration
    const s = p.stats;
    if (p.hp < p.maxHp && s.lifeRegen > 0) p.hp = Math.min(p.maxHp, p.hp + s.lifeRegen * dt);
    const res = getClass(p.cls).resource;
    if (p.resourceKind === 'mana') {
      p.resource = Math.min(p.resourceMax, p.resource + (res.regen * s.resourceGen + (s.resourceRegen - res.regen)) * dt);
    } else if (p.resourceKind === 'rage') {
      if (s.resourceRegen > 0) p.resource = Math.min(p.resourceMax, p.resource + s.resourceRegen * dt);
      if (G.time.now - p.lastCombatT > (res.decayDelay || 3)) p.resource = Math.max(0, p.resource - (res.decayPerSec || 6) * dt);
    } else if (s.resourceRegen > 0) {
      p.resource = Math.min(p.resourceMax, p.resource + s.resourceRegen * dt);
    }
  }
}
