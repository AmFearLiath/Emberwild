// G.skills — SkillSystem (ARCHITECTURE §9, docs/contracts/pass2.md "G.skills").
//   defineSkill({id, cls, name, unlockLevel, cost, cooldown, castTime, element, tags, icon, describe(ctx), cast(ctx), ...})
//   G.skills.cast(slotIndex, worldPoint, target) · castSkill(id, point, target, opts) · barInfo() · hasMod(caster, mod)
//   describe(id) · assign(slot, id) · bar (6 ids: LMB, RMB, 1–4, stored on the character) · rank(id) · cooldown(id)
//
// Cast pipeline: unlock (level) → cooldown (× (1 − cdr)) → resource (player.spend) → face + hero clip (rate from attack /
// cast speed) → def.cast(ctx) at once → def.impact(ctx) on the clip's impact frame (GLB `impact_<Clip>`, docs/ASSETS.md)
// → movement unlocks after impact + recover → the next cast may start at `busy` (cadence). Presses made while busy are
// buffered (INPUT.buffer). A dodge roll cancels a cast before its impact (not after) and ends channels. Channelled skills
// (def.channel) run while their input is held, drain resource per second and tick on a fixed interval.
//
// Input (DESIGN §13, Brief #46): LMB on the ground = move (player.js), LMB on / near an enemy = walk into range and use
// the LMB skill while held (re-targets the next enemy under the cursor when the target dies), Shift+LMB = attack in
// place toward the cursor, RMB and 1–4 = cast at the cursor (hovered enemy = target); holding a key repeats the skill.
import { G } from '../core/G.js';
import { keyboardMovement } from '../engine/camera/viewCamera.js';
import { SKILLS, SKILL_BY_ID, getClass } from '../data/classes.js';
import { INPUT, ATTACK, RANK } from '../game/feel.js';
import { skillText } from '../ui/hud/skillText.js';
import { Motion } from './motion.js';
import { SkillFx } from './skillFx.js';

export const SLOT_KEYS = ['LMB', 'RMB', '1', '2', '3', '4', '5', '6', '7', '8'];
export const SLOT_ACTIONS = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'slot7', 'slot8', 'slot9', 'slot10'];
/** Hero levels that unlock extra actionbar skill slots 5, 6, 7, 8 (bar indices 6, 7, 8, 9). */
export const EXTRA_SLOT_LEVELS = [5, 10, 16, 22];

/** Global skill registry (every class file defines into it). */
export const SKILL_DEFS = new Map();

/**
 * Register a skill. Fields (all optional except id): cls, name, unlockLevel, cost (number | fn(rank)), cooldown (s),
 * element, tags ['attack' (attack-speed scaled) | 'spell' | 'aoe' | 'movement' | 'buff' | 'channel'], icon,
 * targeting 'melee' | 'point' | 'self', range (m; melee reach / point max range), minRange, clip (hero clip),
 * clipSpeed, recover (s after impact before moving again), cadence (fraction of the clip before the next cast),
 * uncancellable (no dodge-cancel), channel {startCost, costPerSec, tick, minTime}, describe(ctx) → string,
 * cast(ctx) (at start; may set ctx.update = (dt) => keepGoing for scripted motion), impact(ctx), end(ctx),
 * tick(ctx) (channels), cancel(ctx).
 */
export function defineSkill(def) {
  let rawName = def.name || def.id;
  const d = {
    cls: null, unlockLevel: 1, cost: 0, cooldown: 0, element: 'physical', tags: [], icon: def.id,
    targeting: 'point', range: 0, minRange: 0, clip: null, clipSpeed: 1, recover: 0.08, cadence: 1, ...def,
  };
  Object.defineProperty(d, 'name', {
    get() {
      return (typeof G !== 'undefined' && G.t?.(`skills.${d.id}.name`)) || rawName;
    },
    set(v) { rawName = v; },
    configurable: true,
  });
  d.unlockLevel = def.unlockLevel ?? def.unlock ?? 1;
  SKILL_DEFS.set(d.id, d);
  return d;
}

const alive = (a) => !!a && a.alive && !a.untargetable && a.hp > 0;
const dist2 = (a, x, z) => (a.pos.x - x) ** 2 + (a.pos.z - z) ** 2;

export class SkillSystem {
  constructor() {
    this.defs = SKILL_DEFS;
    this.cds = new Map();         // id → remaining s
    this.cdMaxes = new Map();     // id → full cooldown of the last cast
    this.act = null;              // current cast {def, ctx, t, impactT, lockT, busyT, impacted, done, clip}
    this.chan = null;             // current channel {def, ctx, t, tickT, action}
    this.queued = null;           // {slot, t}
    this.attack = null;           // LMB attack mode {target, t, bestD, since}
    this.tasks = [];              // per-frame callbacks fn(dt) → keep (scripted effects outliving the cast)
    this.motion = new Motion();
    this.fx = new SkillFx();
    this.counters = { casts: 0, byId: {}, impacts: 0, cancelled: 0, queued: 0 };
    this._charId = null;
    this._cdSoundT = 0;
    this._lastPressSlot = -1;
    this._chanResume = null;      // {id, action}: channel interrupted while its key stays held (resumes on hold)
    this.lastCast = null;
  }

  init() {
    G.skills = this;
    this.fx.init();
    const p = G.player;
    // LMB press on (or right next to) an enemy starts attack mode instead of a move order (higher priority than move)
    p.addClickHandler((e) => this._onWorldClick(e), 100);
    G.events.on('player:dodge', () => this._onDodge());
    G.events.on('player:death', () => this.cancelAll('death'));
    G.events.on('area:exit', () => this.cancelAll('area'));
    G.events.on('area:enter', () => this.syncCharacter());
    G.events.on('player:levelup', () => this.syncUnlocks(true));
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') { this.cancelAll('menu'); this._charId = null; } });
    G.save.addWriter((c) => { if (c === G.character && this._charId === c.id) { c.bar = this.bar.slice(); c.skillsKnown = [...(this.known || [])]; } });
    G.events.on('game:ready', () => this.fx.warmup());
  }

  // ======================================================================================= character / bar
  /** How many primary actionbar slots (keys 1..N) are unlocked (4 base, expandable to 8 via level/unlocks). */
  unlockedBarSlots() {
    const lv = G.player?.level || G.character?.level || 1;
    let count = 4;
    for (let i = 0; i < EXTRA_SLOT_LEVELS.length; i++) {
      const slotNum = 5 + i;
      if (lv >= EXTRA_SLOT_LEVELS[i] || G.unlocks?.has?.(`bar_slot_${slotNum}`)) count = slotNum;
    }
    return count;
  }

  /** Total active slots including hidden LMB/RMB (2 + unlockedBarSlots, i.e. 6..10). */
  get activeSlotCount() {
    return 2 + this.unlockedBarSlots();
  }

  get bar() {
    const c = G.character;
    if (!c) return new Array(10).fill(null);
    if (!Array.isArray(c.bar)) c.bar = new Array(10).fill(null);
    while (c.bar.length < 10) c.bar.push(null);
    if (c.bar.length > 10) c.bar.length = 10;
    return c.bar;
  }

  /** New / continued character: load its bar (default loadout when empty) and known skills. */
  syncCharacter() {
    const c = G.character;
    if (!c || c.id === this._charId) return;
    this._charId = c.id;
    this.cancelAll('character');
    this.cds.clear(); this.cdMaxes.clear();
    const bar = this.bar;
    const cls = getClass(c.cls);
    if (bar.every((s) => !s)) (cls.defaultBar || []).forEach((id, i) => { if (id && this.defs.has(id)) bar[i] = id; });
    for (let i = 0; i < 10; i++) if (bar[i] && (!this.defs.has(bar[i]) || !this.usable(bar[i]))) bar[i] = null;
    this.known = new Set(Array.isArray(c.skillsKnown) ? c.skillsKnown : []);
    this.syncUnlocks(false);
  }

  /** Skills of the hero's class unlocked at its level; newly unlocked ones go into the first empty slot. */
  syncUnlocks(announce) {
    const c = G.character, p = G.player;
    if (!c || !p || c.id !== this._charId) return;
    const bar = this.bar;
    const maxSlots = this.activeSlotCount;
    const fresh = [];
    for (const s of SKILLS[c.cls] || []) {
      if (s.unlock > p.level || this.known.has(s.id) || !this.usable(s.id)) continue;
      this.known.add(s.id);
      fresh.push(s.id);
      if (!bar.includes(s.id)) {
        const i = bar.slice(0, maxSlots).indexOf(null);
        if (i >= 0) bar[i] = s.id;
      }
    }
    if (announce && fresh.length) {
      const names = fresh.map((id) => {
        const i = bar.indexOf(id);
        return `${G.t?.(`skills.${id}.name`) || this.defs.get(id)?.name || id}${i >= 0 ? ` (${this._keyLabel(i)})` : ''}`;
      });
      const placed = fresh.every((id) => bar.includes(id));
      G.ui?.toast?.(G.t?.(placed ? 'skills_ui.new_skill' : 'skills_ui.new_skill_k', { names: names.join(', ') }) || `New skill: ${names.join(', ')}`, 4.5);
      G.audio?.play('ui_skill_assign');
    }
  }

  /** Put a skill into a bar slot (swaps if it already sits in another slot). id null clears the slot. */
  assign(slot, id) {
    const bar = this.bar;
    if (slot < 0 || slot >= this.activeSlotCount) return false;
    if (id && !this.isUnlocked(id)) return false;
    const prev = bar[slot];
    const at = id ? bar.indexOf(id) : -1;
    if (at >= 0 && at !== slot) bar[at] = prev;
    bar[slot] = id || null;
    if (this.chan && !bar.includes(this.chan.def.id)) this.endChannel('unassigned');
    G.audio?.play('ui_skill_assign');
    G.events.emit('skills:bar', { bar: bar.slice() });
    return true;
  }

  /** Gehört die Fähigkeit zum Pfad des Helden, oder hat er sie über Vaeliths Faden gelernt? */
  usable(id) {
    const d = this.defs.get(id), c = G.character;
    return !!d && !G.unlocks?.lock?.("skill:" + id) && (!c || d.cls === c.cls || !!G.talents?.foreign(id));
  }

  /** Alle Fähigkeiten des Helden: die seines Pfades und die fremden. */
  available() {
    const c = G.character;
    const own = SKILLS[c?.cls] || [];
    return G.talents ? own.concat(G.talents.foreignSkills().map((id) => SKILL_BY_ID[id]).filter(Boolean)) : own;
  }

  /** Abklingzeit verkürzen (Sekunden). Gibt zurück, wie viel es tatsächlich war. */
  reduceCooldown(id, sec) {
    const t = this.cds.get(id) || 0;
    if (!(t > 0) || !(sec > 0)) return 0;
    const cut = Math.min(t, sec);
    this.cds.set(id, t - cut);
    return cut;
  }

  isUnlocked(id) {
    const d = this.defs.get(id);
    return !!d && this.usable(id) && (G.player?.level || 1) >= d.unlockLevel;
  }

  /** Skill rank = 1 + "+x to skill" from gear / talents (stats.skillRanks). */
  rank(id) { return 1 + ((G.player?.stats?.skillRanks?.[id]) || 0); }

  hasMod(caster, modId) { const c = caster || G.player; return !!(c && c.mods && c.mods.has && c.mods.has(modId)); }

  cooldown(id) { return this.cds.get(id) || 0; }

  costOf(def, rank = 1) {
    const c = typeof def.cost === 'function' ? def.cost(rank) : def.cost || 0;
    return def.channel ? (def.channel.startCost ?? c) : c;
  }

  _keyLabel(i) {
    const kb = G.settings?.data?.keybinds?.[SLOT_ACTIONS[i]];
    const code = kb && kb[0];
    if (!code) return SLOT_KEYS[i];
    if (code === 'Mouse0') return 'LMB';
    if (code === 'Mouse2') return 'RMB';
    if (code === 'Mouse1') return 'MMB';
    return code.replace(/^Digit/, '').replace(/^Key/, '');
  }

  // ======================================================================================= HUD + text
  /** Up to 10 entries for the HUD skill bar (0-1 = LMB/RMB, 2-9 = Actionbar 1-8). */
  barInfo() {
    const p = G.player, bar = this.bar;
    const out = this._bi || (this._bi = SLOT_KEYS.map((k) => ({ slot: k, key: k })));
    for (let i = 0; i < 10; i++) {
      const id = bar[i];
      const e = out[i];
      e.slot = SLOT_KEYS[i]; e.key = SLOT_KEYS[i];
      if (!id || !this.defs.has(id)) { e.id = null; e.name = ''; e.icon = null; e.cd = 0; e.cdMax = 0; e.cost = 0; e.affordable = true; e.active = false; e.locked = false; e.element = 'physical'; continue; }
      const d = this.defs.get(id);
      const rank = this.rank(id);
      const cost = d.channel ? d.channel.costPerSec : this.costOf(d, rank);
      e.id = id; e.name = d.name; e.icon = d.icon || id; e.element = d.element || 'physical';
      e.cd = this.cds.get(id) || 0; e.cdMax = this.cdMaxes.get(id) || this._cdFor(d);
      e.cost = Math.round(cost); e.costKind = p ? p.resourceKind : 'rage';
      e.channel = !!d.channel;
      e.affordable = !p || p.resource + 1e-6 >= this.costOf(d, rank);
      e.active = !!((this.chan && this.chan.def === d) || (d.isActive && d.isActive()));
      e.locked = !p || !this.isUnlocked(id);
      e.unlock = d.unlockLevel; e.rank = rank;
    }
    return out;
  }

  /** Tooltip text with live numbers (HUD falls back to it). */
  describe(id) {
    const d = this.defs.get(id);
    if (!d) return '';
    let live = '';
    try { live = d.describe ? d.describe(this._textCtx(d)) : ''; } catch (e) { live = ''; }
    const text = skillText(id);
    if (!text) return live;
    const dmg = /\d+–\d+/.exec(live);   // die Schadensspanne rechnet die Fähigkeit selbst aus
    return dmg ? `${text} ${G.t?.('skills_ui.damage', { dmg: dmg[0] }) || `(${dmg[0]})`}` : text;
  }

  _textCtx(d) {
    const p = G.player, s = p?.stats || {};
    const rank = this.rank(d.id);
    const mul = (s.dmgMult || 1) * (1 + RANK.dmgPerRank * (rank - 1));
    return {
      caster: p, stats: s, rank, mods: p?.mods, def: d,
      /** "12–24" damage range string for pct % weapon damage (before armor). */
      dmg: (pct) => `${Math.max(1, Math.round((s.dmgMin || 1) * pct / 100 * mul))}–${Math.max(1, Math.round((s.dmgMax || 2) * pct / 100 * mul))}`,
      has: (m) => this.hasMod(p, m),
      cost: this.costOf(d, rank), cooldown: this._cdFor(d),
    };
  }

  _cdFor(d) { return (d.cooldown || 0) * (1 - (G.player?.stats?.cdr || 0)); }

  // ======================================================================================= casting
  /** Cast the skill in bar slot `slotIndex` at a world point (target actor optional). Contract API. */
  cast(slotIndex, point, target, opts = {}) {
    const id = this.bar[slotIndex];
    if (!id) return false;
    return this.castSkill(id, point, target, { ...opts, slot: slotIndex });
  }

  /** Can `def` start right now (ignoring resource)? */
  _ready(def, interrupt = false) {
    const p = G.player;
    if (!p || !p.alive || G.state !== 'playing' || p.rolling) return false;
    if (p.level < def.unlockLevel || !this.usable(def.id)) return false;
    if ((this.cds.get(def.id) || 0) > 0) return false;
    if (this.act && !this.act.done && this.act.t < this.act.busyT && !(interrupt && this._canCancelInto(def, interrupt === 'fresh'))) return false;
    if (this.chan && this.chan.def === def) return false;
    return true;
  }

  /** Busy with a cast that has not reached its cadence point yet. */
  get busy() { return !!(this.act && !this.act.done && this.act.t < this.act.busyT); }

  /**
   * Animation cancel (feel): an explicit RMB / 1–4 press may cut the RECOVERY of the current cast (after its impact
   * landed, never a wind-up or scripted motion such as a leap or a charge), so a skill tapped while LMB keeps Sunder
   * swinging fires at once instead of waiting for (and losing to) the next auto-swing.
   */
  _canCancelInto(def, fresh = false) {
    const a = this.act;
    if (!a || a.done || a.t >= a.busyT) return true;
    if (a.update || a.def === def || a.def.noCancel) return false;
    if (a.impacted) return true;
    // wind-up: only the LMB basic attack, and only early in its swing, for an explicit press (a swing about to land
    // is allowed to land; the press then fires on its impact frame)
    return fresh && a.def.id === this.bar[0] && a.t < a.impactT * 0.6;
  }

  /**
   * Cast a skill by id at a point. opts: {slot, action (input action that keeps a channel alive), force (ignore
   * cooldown/busy — tests), free (no cost), silent (no fizzle sounds)}. Returns the ctx or false.
   */
  castSkill(id, point, target, opts = {}) {
    const def = this.defs.get(id);
    const p = G.player;
    if (!def || !p || !p.alive) return false;
    if (!this.usable(id)) return false;
    if (!opts.force && !this._ready(def, opts.interrupt || false)) return false;
    if (opts.force && (p.level < def.unlockLevel && !opts.ignoreLevel)) return false;
    // generic pre-cast check (pass 3, added for the Gravecaller): def.canCast(point, target, opts) === false refuses the cast
    // before anything is spent — no cost, no cooldown, no clip (the class shows its own message, e.g. "No corpse to raise")
    if (def.canCast && def.canCast(point, target, opts) === false) return false;
    const rank = this.rank(id);
    const cost = opts.free ? 0 : this.costOf(def, rank);
    if (cost > 0 && opts.silent && p.resource + 1e-6 < cost) return false;
    if (cost > 0 && !p.spend(cost)) return false;
    // a new cast ends a running channel and any cast still in its recovery
    if (this.chan) this.endChannel('recast');
    if (this.act && !this.act.done) this._finishAct(this.act, true);

    // ---------------------------------------------------------------- target point
    let tx, tz;
    if (target && target.pos) { tx = target.pos.x; tz = target.pos.z; }
    else if (point) { tx = point.x; tz = point.z; }
    else { tx = p.pos.x + Math.sin(p.rot) * 2; tz = p.pos.z + Math.cos(p.rot) * 2; }
    let dx = tx - p.pos.x, dz = tz - p.pos.z;
    let d = Math.hypot(dx, dz);
    if (d < 1e-3) { dx = Math.sin(p.rot); dz = Math.cos(p.rot); d = 0; } else { dx /= d; dz /= d; }
    if (def.targeting === 'point' && def.range > 0 && d > def.range) { tx = p.pos.x + dx * def.range; tz = p.pos.z + dz * def.range; d = def.range; }
    if (def.targeting === 'point' && def.minRange > 0 && d < def.minRange) { tx = p.pos.x + dx * def.minRange; tz = p.pos.z + dz * def.minRange; d = def.minRange; }

    // ---------------------------------------------------------------- timing
    const s = p.stats || {};
    const attackRate = Math.max(ATTACK.minRate, Math.min(ATTACK.maxRate, (s.aps || ATTACK.refAps) / ATTACK.refAps));
    const castRate = Math.max(0.75, Math.min(2, s.castSpeed || 1));
    const rate = def.tags.includes('attack') ? attackRate : castRate;
    const ctx = {
      skill: this, def, id, caster: p, x: tx, z: tz, dist: d, dirX: dx, dirZ: dz, rot: Math.atan2(dx, dz), target: alive(target) ? target : null,
      rank, mods: p.mods, stats: s, rate, slot: opts.slot ?? -1, action: opts.action || null, data: {},
      dmgMul: 1 + RANK.dmgPerRank * (rank - 1),
      has: (m) => this.hasMod(p, m),
      /** Hit object for G.combat: pct % weapon damage of this skill (rank scaled). */
      hit: (pct, extra) => ({ source: p, amount: G.combat ? G.combat.weaponHit(p, pct * ctx.dmgMul) : pct / 10, element: def.element, skillId: id, ...extra }),
      held: () => this._held(ctx),
      after: (sec, fn) => (G.combat ? G.combat.after(sec, fn) : setTimeout(fn, sec * 1000)),
    };
    let clip = typeof def.clip === 'function' ? def.clip(ctx) : def.clip;
    const model = p.model;
    let clipRate = rate * (def.clipSpeed || 1);
    let impactT = 0, clipDur = 0;
    if (clip && model) {
      clipDur = model.clipDuration(clip) / clipRate;
      impactT = model.impactTime(clip) / clipRate;
    }
    ctx.clip = clip; ctx.clipRate = clipRate; ctx.impactT = impactT; ctx.clipDur = clipDur;
    const act = {
      def, ctx, t: 0, impactT, impacted: !def.impact, done: false, clip, spent: cost,   // spent: refunded on a pre-impact dodge cancel
      lockT: impactT + (def.recover || 0) / rate,
      busyT: Math.max(impactT + (def.recover || 0) / rate, clipDur * (def.cadence ?? 1)),
      update: null,
    };
    // ---------------------------------------------------------------- go
    if (def.face !== false && d > 0.05) p.faceTo(tx, tz);
    p.stop();
    if (clip && model && !def.channel && def.playClip !== false) model.play(clip, { speed: clipRate, fade: def.fade ?? 0.05, once: true });
    if (def.channel) {
      this.chan = { def, ctx, t: 0, tickT: 0, action: opts.action || (opts.slot >= 0 ? SLOT_ACTIONS[opts.slot] : null) };
      act.lockT = 0; act.busyT = 0; act.impacted = true;
    }
    this.act = def.channel ? null : act;
    if (!def.channel && act.lockT > 0) p.lockMovement(act.lockT);
    const cd = this._cdFor(def);
    if (cd > 0) { this.cds.set(id, cd); this.cdMaxes.set(id, cd); }
    this.counters.casts++;
    this.counters.byId[id] = (this.counters.byId[id] || 0) + 1;
    this.lastCast = { id, x: tx, z: tz, t: G.time.now };
    G.events.emit('skill:cast', { skillId: id, caster: p, x: tx, z: tz, cost });
    try { def.cast?.(ctx); } catch (e) { console.error(`[skills] ${id}.cast`, e); }
    if (ctx.update && !def.channel) {
      act.update = ctx.update;
      act.lockT = Math.max(act.lockT, 1e9); act.busyT = Math.max(act.busyT, 1e9); // until update() returns false
      p.lockMovement(30);
    }
    if (def.uncancellable) p.roll.cd = Math.max(p.roll.cd, act.update ? 30 : act.lockT);
    return ctx;
  }

  _held(ctx) {
    const a = ctx.action;
    if (!a) return false;
    return G.input.down(a);
  }

  _finishAct(act, interrupted) {
    if (act.done) return;
    act.done = true;
    const p = G.player;
    const midMotion = !!act.update;   // scripted motion (rush, leap) still running
    if (midMotion) { act.update = null; p.movementLock = 0; if (act.def.uncancellable) p.roll.cd = Math.min(p.roll.cd, 0.15); }
    if (interrupted && (!act.impacted || midMotion)) { this.counters.cancelled++; try { act.def.cancel?.(act.ctx); } catch (e) { console.error(e); } }
    try { act.def.end?.(act.ctx, interrupted); } catch (e) { console.error(`[skills] ${act.def.id}.end`, e); }
  }

  /** End the running channel (input released, out of resource, recast, dodge, death). */
  endChannel(reason = 'released') {
    const ch = this.chan;
    if (!ch) return;
    this.chan = null;
    // interrupted (dodge roll, another skill) while its key is still held → the held key resumes the spin afterwards
    this._chanResume = (reason === 'dodge' || reason === 'recast') && ch.action ? { id: ch.def.id, action: ch.action } : null;
    const p = G.player;
    p.speedMul = 1;
    try { ch.def.end?.(ch.ctx, reason); } catch (e) { console.error(`[skills] ${ch.def.id}.end`, e); }
    if (p.model && p.model.current && p.model.current.name === ch.ctx.clip) p.model.stopOverride(0.12);
  }

  /** Stop everything (death, area change, quit). */
  cancelAll(reason) {
    if (this.chan) this.endChannel(reason);
    if (this.act && !this.act.done) this._finishAct(this.act, true);
    this.act = null;
    this.queued = null;
    this._setAttack(null);
    for (const t of this.tasks) { try { t.end?.(reason); } catch (e) { /* ignore */ } }
    this.tasks.length = 0;
    this.motion.clear();
    this.fx.clear();
    const p = G.player;
    if (p) { p.speedMul = 1; p.movementLock = 0; }
  }

  /** Register a per-frame task: fn(dt) → false to stop. opts.end(reason) runs on cancelAll. */
  addTask(fn, opts = {}) { const t = { fn, end: opts.end }; this.tasks.push(t); return t; }

  _onDodge() {
    // a roll cancels a cast that has not landed yet (not after its impact) and ends channels
    if (this.chan) this.endChannel('dodge');
    const a = this.act;
    if (a && !a.done && !a.impacted && !a.def.uncancellable) {
      this._finishAct(a, true); this.act = null;
      // (pass 4 fix, classes) a spell dodged before it lands costs nothing: refund its cost + cooldown, for every class.
      // def.noRefund: the skill's own cancel() completes the effect anyway (Bonewake still raises its skeleton).
      if (!a.def.noRefund) {
        const p = G.player;
        if (a.spent > 0 && p) p.resource = Math.min(p.resourceMax || Infinity, (p.resource || 0) + a.spent);
        this.cds.delete(a.def.id);
        this.counters.refunded = (this.counters.refunded || 0) + 1;
      }
    }
    else if (a && !a.done && a.impacted && !a.update) { this._finishAct(a, false); this.act = null; }
    G.player.movementLock = 0;
    this.queued = null;
  }

  // ======================================================================================= input
  _hovered() {
    const h = G.ui && G.ui.hover;
    return h && h.faction === 'enemy' && alive(h) ? h : null;
  }

  /** Enemy under the cursor: hovered (screen box) or nearest to the ground point within r. */
  _enemyAt(x, z, r = INPUT.targetPickR) {
    const h = this._hovered();
    if (h) return h;
    const n = G.spatial ? G.spatial.nearest(x, z, r, 'enemy') : null;
    return alive(n) ? n : null;
  }

  _onWorldClick(e) {
    if (e.button !== 0 || G.state !== 'playing') return false;
    if (keyboardMovement()) return false; // In WASD mode, attacks are direct action casts without pathing pursue
    // a hovered loot LABEL wins over the enemy standing on its item (its tooltip says "Click: pick up")
    const lab = G.loot && G.loot.labels;
    if (lab && lab.hoveredLabel && lab.hovered && lab.hovered.kind !== 'gold' && !lab.hovered.removed) return false;
    const id = this.bar[0];
    const def = id && this.defs.get(id);
    if (!def || !this.isUnlocked(def.id)) return false;
    const t = this._enemyAt(e.x, e.z);
    if (!t) return false;
    this._setAttack({ target: t, t: 0, bestD: Infinity, since: 0 });
    G.player.stop();
    if (G.player._heldT !== undefined && G.player._heldT < -1e8) G.player._heldT = 0;   // a fresh press is no pickup hold
    return true;
  }

  _setAttack(a) {
    this.attack = a;
    if (G.player) G.player.attackHold = !!a;
  }

  /**
   * Try to cast bar slot i at the cursor; buffer it when busy. pressed = a fresh press this frame; mode 'queued' = a
   * buffered press firing, 'hold' = a held key repeating (silent when unaffordable).
   */
  _trySlot(i, pressed, mode = null) {
    const id = this.bar[i];
    if (!id) return false;
    const def = this.defs.get(id);
    const p = G.player;
    if (!def) return false;
    if (!this.isUnlocked(def.id)) { if (pressed) this._deny('locked'); return false; }
    if (this.chan && this.chan.def === def) return true;
    const cdLeft = this.cds.get(id) || 0;
    if (cdLeft > 0) { if (pressed) this._deny('cooldown'); return false; }
    // RMB / 1–4 may cancel the recovery of the running cast (see _canCancelInto); LMB never interrupts itself
    const interrupt = i > 0 && (pressed || !!mode) ? (pressed || mode === 'queued' ? 'fresh' : true) : false;
    if (p.rolling || (this.busy && !(interrupt && this._canCancelInto(def, interrupt === 'fresh')))) {
      if (pressed) { this.queued = { slot: i, t: INPUT.buffer }; this.counters.queued++; }
      return false;
    }
    const cost = this.costOf(def, this.rank(id));
    if (p.resource + 1e-6 < cost) { if (pressed || mode === 'queued') p.spend(cost); return false; }   // spend() plays the fizzle
    const inp = G.input;
    const tgt = this._hovered();
    const point = inp.groundValid ? { x: inp.ground.x, z: inp.ground.z } : null;
    const ok = !!this.castSkill(id, point, tgt, { slot: i, action: SLOT_ACTIONS[i], interrupt });
    if (ok && this.attack) this.attack.bestD = Infinity;   // LMB attack mode resumes after the skill
    return ok;
  }

  _deny(kind) {
    const now = G.time.realNow;
    if (now - this._cdSoundT < INPUT.cooldownSoundEvery) return;
    this._cdSoundT = now;
    G.audio?.play(kind === 'cooldown' ? 'player_cooldown' : 'ui_error');
  }

  _handleInput(dt) {
    const inp = G.input, p = G.player;
    if (G.ui && G.ui.anyModalOpen && G.ui.anyModalOpen()) return;
    if (inp.pressed('skills') && G.ui?.panels?.has('skills')) { inp.consume('skills'); G.ui.toggle('skills'); }
    // buffered press FIRST: it was made before anything this frame, and LMB attack mode must not re-swing over it
    if (this.queued) {
      if (!(this.act && this.act.update)) this.queued.t -= dt;   // a leap / charge in flight does not eat the buffer
      const q = this.queued;
      if (q.t <= 0) this.queued = null;
      else if (!p.rolling && (!this.busy || (q.slot > 0 && this._canCancelInto(this.defs.get(this.bar[q.slot]), true)))) {
        this.queued = null;
        this._trySlot(q.slot, false, 'queued');
      }
    }
    // RMB, 1–8 (up to activeSlotCount): press = cast (buffered / cancels a recovery), hold = repeat when ready
    const maxSlot = this.activeSlotCount;
    for (let i = 1; i < maxSlot; i++) {
      const a = SLOT_ACTIONS[i];
      if (inp.pressed(a)) this._trySlot(i, true);
      else if (inp.down(a) && !this.queued && (!this.busy || this._holdCancel(i))) {
        const d = this.defs.get(this.bar[i]);
        if (d && !d.channel && !d.noRepeat) this._trySlot(i, false, 'hold');
        // a channel cut by a roll / another skill restarts while its key is still held (never after running dry)
        else if (d && d.channel && !this.chan && this._chanResume && this._chanResume.id === d.id && !p.rolling && !this.busy) this._trySlot(i, false, 'hold');
      }
    }
    if (this._chanResume && !inp.down(this._chanResume.action)) this._chanResume = null;
    // LMB
    const lmbDown = inp.down('slot1');
    const shift = inp.down('forceStand');
    const def0 = this.bar[0] && this.defs.get(this.bar[0]);
    // a channel from another slot (Iron Cyclone on 1) owns the hero while its key is held: the held LMB must not re-swing
    // over it (that recast ended the spin in the frame it started); the LMB attack resumes when the channel ends
    const chanOther = !!(this.chan && def0 && this.chan.def !== def0);
    const wasdMode = keyboardMovement();
    if ((shift || wasdMode) && lmbDown && def0) {
      // In WASD mode (or with forceStand in Point-and-Click):
      // Direct attack toward the cursor / target in place without path pursuit
      this._setAttack(null);
      if (!chanOther && (inp.pressed('slot1') || !this.busy)) this._trySlot(0, inp.pressed('slot1'));
    } else if (this.attack) {
      if (!lmbDown) this._setAttack(null);
      else this._pursue(dt, def0);
    } else if (def0 && def0.channel && lmbDown && inp.pressed('slot1')) {
      this._trySlot(0, true);
    } else if (lmbDown && def0 && !def0.channel && !chanOther && !p.rolling && inp.groundValid && !(inp.mouse && inp.mouse.overUI) && p.level >= def0.unlockLevel) {
      // a held LMB that is walking (pressed on open ground, pressed during a roll, or its last target died) attacks the
      // enemy that comes under the cursor without a new click (QA r3 play: the hero walked into a bone archer and stood
      // in body contact with LMB held, never swinging, because the press had landed during a roll)
      // (not while the hold began as a loot pickup click: lootSystem.walkToPickup parks p._heldT at -1e9)
      const pickHold = (p._heldT !== undefined && p._heldT < -1e8) || !!(G.loot && G.loot.labels && G.loot.labels.hoveredLabel && G.loot.labels.hovered);
      const t = pickHold ? null : this._enemyAt(inp.ground.x, inp.ground.z);
      if (t) this._setAttack({ target: t, t: 0, bestD: Infinity, since: 0 });
    }
  }

  /** A held RMB / 1–4 key repeats its skill; it may also cut the recovery of an LMB attack (never of itself). */
  _holdCancel(i) {
    const a = this.act;
    if (!a || a.done) return true;
    const d = this.defs.get(this.bar[i]);
    return !!d && a.def.id === this.bar[0] && this._canCancelInto(d);
  }

  /** LMB attack mode: walk into range of the target and use the LMB skill while held. */
  _pursue(dt, def) {
    const p = G.player, at = this.attack, inp = G.input;
    if (!def || !this.isUnlocked(def.id)) { this._setAttack(null); return; }
    at.t += dt;
    const hov = this._hovered();
    if (hov && hov !== at.target) { at.target = hov; at.bestD = Infinity; at.since = 0; }
    if (!alive(at.target)) {
      // next enemy near the cursor (or near the hero, toward the cursor) keeps the slaughter going
      let n = null;
      if (inp.groundValid) n = G.spatial.nearest(inp.ground.x, inp.ground.z, INPUT.retargetR, 'enemy');
      if (!alive(n) || dist2(n, p.pos.x, p.pos.z) > 100) n = null;
      at.target = n; at.bestD = Infinity; at.since = 0;
      if (!n) {
        // nothing left to hit near the cursor: the still-held LMB walks toward the cursor again (player.js hold-walk),
        // and the next enemy that comes under the cursor is attacked without a new click
        if (p.attackHold) { p.attackHold = false; p._heldT = 1; p._repathT = 1; }
        return;
      }
    }
    p.attackHold = true;
    // another skill is channelling (Iron Cyclone held on 1): keep the target, let the channel steer, swing again after
    if (this.chan && this.chan.def !== def) { at.since = 0; at.bestD = Infinity; return; }
    const t = at.target;
    const d = Math.sqrt(dist2(t, p.pos.x, p.pos.z));
    const reach = def.targeting === 'melee' ? (def.range || 2) + (t.radius || 0.4) * 0.6 : def.targeting === 'point' ? Math.max(2, def.range || 10) : Infinity;
    // [hexweaver pass 3+4, additive hook] ranged skills with `los: true` (projectiles stop at walls): a target behind a
    // fence / wall is walked toward (the path below) until the line of fire is clear, instead of casting into the fence
    const blocked = !!def.los && d > 2 && !!G.nav && !G.nav.lineClear(p.pos.x, p.pos.z, t.pos.x, t.pos.z, 0);
    if ((d <= reach && !blocked) || def.targeting === 'self') {
      at.since = 0;
      if (!this.busy && !p.rolling) {
        p.stop();
        const ok = this._ready(def) && p.resource + 1e-6 >= this.costOf(def, this.rank(def.id));
        if (ok) this.castSkill(def.id, { x: t.pos.x, z: t.pos.z }, t, { slot: 0, action: 'slot1' });
      }
      return;
    }
    // walk into range (path refresh), give up after a while and swing toward it anyway
    if (d < at.bestD - 0.2) { at.bestD = d; at.since = 0; } else at.since += dt;
    if (at.since > INPUT.giveUp) {
      at.since = 0;
      if (!this.busy && this._ready(def)) this.castSkill(def.id, { x: t.pos.x, z: t.pos.z }, t, { slot: 0, action: 'slot1' });
      return;
    }
    if (this.busy || p.movementLock > 0) return;
    at.repath = (at.repath || 0) - dt;
    const nav = G.nav;
    if (nav && nav.lineClear(p.pos.x, p.pos.z, t.pos.x, t.pos.z, p.radius + 0.15)) { p.path = [{ x: t.pos.x, z: t.pos.z }]; p.dest = p.path[0]; }
    else if (at.repath <= 0) { at.repath = INPUT.repath; p.moveTo(t.pos.x, t.pos.z); }
  }

  // ======================================================================================= frame
  update(dt) {
    const p = G.player;
    if (!p) return;
    this.syncCharacter();
    if (dt > 0) for (const [id, v] of this.cds) { if (v > 0) this.cds.set(id, Math.max(0, v - dt)); }
    const playing = G.state === 'playing' && p.alive;
    if (playing) this._handleInput(dt);
    else if (this.attack) this._setAttack(null);
    // ---------------------------------------------------------------- current cast
    const a = this.act;
    if (a && !a.done && dt > 0) {
      a.t += dt;
      if (!a.impacted && a.t >= a.impactT) {
        a.impacted = true;
        this.counters.impacts++;
        try { a.def.impact?.(a.ctx); } catch (e) { console.error(`[skills] ${a.def.id}.impact`, e); }
      }
      if (a.update) {
        let keep = false;
        try { keep = a.update(dt) !== false; } catch (e) { console.error(`[skills] ${a.def.id}.update`, e); }
        if (!keep) { a.update = null; a.lockT = a.t + (a.ctx.recoverAfter || 0); a.busyT = a.t + (a.ctx.busyAfter || 0); p.movementLock = a.ctx.recoverAfter || 0; if (a.def.uncancellable) p.roll.cd = Math.min(p.roll.cd, 0.15); }
      }
      if (!a.update && a.impacted && a.t >= a.busyT && a.t >= a.lockT) this._finishAct(a, false);
    }
    if (this.act && this.act.done) {
      // animation cancel: once the cast is over, walking cuts the rest of the attack clip
      const m = p.model;
      if (m && m.current && m.current.name === this.act.clip && p.speed > 0.6) m.stopOverride(0.1);
      if (!m || !m.current || m.current.name !== this.act.clip) this.act = null;
    }
    // ---------------------------------------------------------------- channel
    const ch = this.chan;
    if (ch && dt > 0) {
      ch.t += dt;
      const C = ch.def.channel;
      const costNow = (C.costPerSec || 0) * dt;
      const held = ch.action ? G.input.down(ch.action) : ch.t < (C.minTime || 0.3);
      if (!playing) this.endChannel('state');
      else if (ch.t >= (C.minTime || 0) && !held) this.endChannel('released');
      else if (costNow > 0 && p.resource < costNow) { p.spend(costNow * 10); this.endChannel('resource'); }
      else {
        if (costNow > 0) p.resource = Math.max(0, p.resource - costNow);
        p.lastCombatT = G.time.now;
        ch.tickT -= dt;
        while (ch.tickT <= 0 && this.chan === ch) {
          ch.tickT += C.tick || 0.25;
          try { ch.def.tick?.(ch.ctx); } catch (e) { console.error(`[skills] ${ch.def.id}.tick`, e); }
        }
        if (this.chan === ch) { try { ch.def.update?.(ch.ctx, dt); } catch (e) { console.error(`[skills] ${ch.def.id}.update`, e); } }
      }
    }
    // ---------------------------------------------------------------- tasks + motion
    if (dt > 0) {
      for (let i = this.tasks.length - 1; i >= 0; i--) {
        const t = this.tasks[i];
        let keep = false;
        try { keep = t.fn(dt) !== false; } catch (e) { console.error('[skills] task', e); }
        if (!keep) this.tasks.splice(i, 1);
      }
    }
    this.motion.update(dt);
    this.fx.update(dt, G.time.realDt);
  }
}
