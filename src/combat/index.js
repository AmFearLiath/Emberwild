// G.combat (ARCHITECTURE §6, pass-2 contract "G.combat"): the ONLY way to hurt an actor.
//   damage(target, hit) → {amount, crit, killed, blocked, immune, absorbed}
//   heal(actor, amount, opts) · aoe(x, z, r, faction, hit, opts) → targets · telegraph({...}) → handle
//   projectiles.spawn({...}) · status.apply/has/clear/ensure · groundEffects.add({...}) · orbs.spawn(x, z)
//   knockback(actor, dirX, dirZ, metres) · addShield(actor, amount, dur) · weaponHit(caster, pct) · scaling
//   onHitHooks / onKillHooks (fn(target, hit, result) / fn(monster, hit, info)) · after(seconds, fn) (gameplay time)
import { G } from '../core/G.js';
import { HITSTOP, SHAKE, KNOCK, HERO } from './tuning.js';
import * as scaling from './scaling.js';
import { StatusSystem, StatusSet, isBossLike } from './status.js';
import { Projectiles } from './projectiles.js';
import { Telegraphs } from './telegraph.js';
import { GroundEffects } from './groundEffects.js';
import { queryShape, targetFaction } from './aoe.js';
import { impactFx } from './impact.js';
import { Orbs } from './orbs.js';
import { PlayerState } from './playerState.js';
import { installMods } from './mods.js';
import { Dummies } from './dummies.js';
import { getDifficulty } from '../data/difficulty.js';
import { getClass } from '../data/classes.js';

const ELEMENTS = new Set(['physical', 'fire', 'frost', 'lightning', 'shadow']);
// physical hits flash warm white (a cool white pulse on dark armour read as "frozen")
const FLASH = { physical: 0xfff0dc, fire: 0xffb070, frost: 0xb8e8ff, lightning: 0xe8f0ff, shadow: 0xd0a0ff };

const AOE_NUMBERS = 4;     // normal (non-crit) damage numbers shown per area hit
const isEliteLike = (t) => !!t && ((t.rank && t.rank !== 'normal') || !!t.elite || t.kind === 'boss');

export class Combat {
  constructor() {
    this.scaling = scaling;
    this.status = new StatusSystem(this);
    this.projectiles = new Projectiles(this);
    this.telegraphs = new Telegraphs(this);
    this.groundEffects = new GroundEffects(this);
    this.orbs = new Orbs(this);
    this.player = new PlayerState(this);
    this.dummies = new Dummies(this);
    this.onHitHooks = [];
    this.onKillHooks = []; this.preHitHooks = []; this.deathGuards = [];
    this.intakeHooks = [];     // fn(hit, amount, R) → amount: wer einen Treffer auf den Helden mildert (Reittier, entities/animals/powers.js)
    this.knocks = [];          // built-in knockback integrations {a, vx, vz, t}
    this.timers = [];          // after(s, fn) on gameplay time
    this.shielded = new Set(); // actors with an absorb shield
    this._lastHitStop = -9;
    this._lastHitStopS = 0;
    this._aoeDepth = 0;        // > 0 while aoe() applies its hits: per-hit hit-stop / shake are pooled into ONE per call
    this._aoeFeel = { hs: 0, shake: null };
    this._aoeNums = [];        // pooled damage numbers of the running aoe()
    this._win = { t: -9, life: 0, rage: 0 };
    this.counters = { hits: 0, kills: 0, dealt: 0, taken: 0, crits: 0, blocks: 0, immune: 0, hitStops: 0 };
    this.lastHit = null;       // debug: last {target, hit, result}
  }

  init(deathScreen) {
    G.combat = this;
    this.projectiles.init();
    this.orbs.init();
    this.player.init(deathScreen);
    installMods(this);
    G.events.on('area:exit', () => this.clearArea());
  }

  /** Clear transient combat state (area change). */
  clearArea() {
    this.projectiles.clear();
    this.telegraphs.clear();
    this.groundEffects.clear();
    this.orbs.clear();
    this.dummies.clear();
    this.knocks.length = 0;
    this.timers.length = 0;
  }

  // ======================================================================== helpers
  weaponHit(caster, pct = 100) { return scaling.weaponHit(caster || G.player, pct); }
  weaponAvg(caster, pct = 100) { return scaling.weaponAvg(caster || G.player, pct); }

  /** Run fn after `s` seconds of GAMEPLAY time (paused / hit-stop aware). */
  after(s, fn) { this.timers.push({ t: s, fn }); }

  /** Rate-limited hit-stop request (contract policy). force bypasses the clamp (big kills: 0.1 s). */
  requestHitStop(s, force = false) {
    if (!(s > 0) || !G.time) return false;
    const now = G.time.realNow;
    const want = force ? s : Math.max(HITSTOP.min, Math.min(HITSTOP.max, s));
    if (now - this._lastHitStop < HITSTOP.rateLimit) {
      // inside the rate-limit window a LARGER request extends the stop that is still running (a big skill's own 0.09 s
      // stop must not be cut to the 0.07 s default its first heavy hit requested a moment earlier); never a second stop
      const elapsed = now - this._lastHitStop;
      if (want > this._lastHitStopS + 1e-4 && elapsed < this._lastHitStopS) {
        G.time.hitStop(want - elapsed);
        this._lastHitStopS = want;
        return true;
      }
      return false;
    }
    this._lastHitStop = now;
    this._lastHitStopS = want;
    G.time.hitStop(want);
    this.counters.hitStops++;
    return true;
  }

  /** Absorb shield (ward, bone armour): absorbs `amount` damage for `dur` seconds. */
  addShield(actor, amount, dur = 5, opts = {}) {
    if (!actor) return null;
    actor.shield = { amount, max: amount, t: dur, kind: opts.kind || 'shield' };
    this.shielded.add(actor);
    G.events.emit('shield:added', { actor, shield: actor.shield });
    return actor.shield;
  }

  /** Push an actor (metres). Uses actor.applyKnockback, else the monster manager, else the built-in integrator. */
  knockback(a, dx, dz, metres) {
    if (!a || !a.alive || !(metres > 0)) return;
    if (a === G.player && (a.rolling || a.unstoppable)) return;
    let m = Math.min(KNOCK.maxMetres, metres);
    if (isBossLike(a)) m *= KNOCK.bossMul;
    if (a.status instanceof StatusSet && a.status.frozen) m *= 0.4;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    if (typeof a.applyKnockback === 'function') { a.applyKnockback(dx, dz, m); return; }
    if (a !== G.player && G.monsters && typeof G.monsters.knockback === 'function') {
      try { G.monsters.knockback(a, dx, dz, m); return; } catch (e) { /* fall back */ }
    }
    this._pushKnock(a, dx, dz, m);
  }

  /** Built-in knockback integrator (nav wall sliding, exponential slow-down; mass softens it). */
  _pushKnock(a, dx, dz, m) {
    m /= Math.sqrt(Math.max(0.5, a.mass || 1));
    const k = 9;                        // exponential decay: distance = v0 / k
    const ex = this.knocks.find((q) => q.a === a);
    if (ex) { ex.vx += dx * m * k; ex.vz += dz * m * k; ex.t = 0.45; }
    else this.knocks.push({ a, vx: dx * m * k, vz: dz * m * k, t: 0.45, k });
  }

  /** Heal an actor. opts: {noNumber, fx, source}. Returns the life restored. */
  heal(actor, amount, opts = {}) {
    if (!actor || !actor.alive || !(amount > 0)) return 0;
    const before = actor.hp;
    actor.hp = Math.min(actor.maxHp, actor.hp + amount);
    const got = actor.hp - before;
    if (got >= 1 && !opts.noNumber && G.fx) G.fx.damageNumber(actor.pos.x, (actor.height || 1.8) + 0.3, actor.pos.z, got, { heal: true });
    if (opts.fx) G.fx?.burst('heal', actor.pos.x, 0.9, actor.pos.z, { count: 12 });
    if (got > 0) G.events.emit('actor:healed', { target: actor, amount: got, source: opts.source || null });
    return got;
  }

  /**
   * Instant area damage. faction = the faction to HIT (flipped if equal to the source's). opts: {cone: {dirX, dirZ,
   * halfAngle}, line: {dirX, dirZ, length, width}, ring: {inner}, exclude: [actors] | Set, maxTargets, source, filter}.
   * Returns the targets that were hit.
   */
  aoe(x, z, r, faction, hit, opts = {}) {
    const src = (hit && hit.source) || opts.source || null;
    const f = targetFaction(faction, src);
    let shape = 'circle';
    const o = { x, z, r };
    if (opts.cone) { shape = 'cone'; o.dir = { x: opts.cone.dirX, z: opts.cone.dirZ }; o.halfAngle = opts.cone.halfAngle ?? Math.PI / 4; }
    else if (opts.line) { shape = 'line'; o.dir = { x: opts.line.dirX, z: opts.line.dirZ }; o.length = opts.line.length ?? r; o.width = opts.line.width ?? 1.5; }
    else if (opts.ring) { shape = 'ring'; o.inner = opts.ring.inner; o.innerR = opts.ring.innerR; }
    let list = queryShape(shape, o, f);
    if (opts.exclude) { const ex = opts.exclude instanceof Set ? opts.exclude : new Set(opts.exclude); list = list.filter((a) => !ex.has(a)); }
    if (opts.filter) list = list.filter(opts.filter);
    if (opts.maxTargets && list.length > opts.maxTargets) {
      list.sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z));
      list.length = opts.maxTargets;
    }
    const hits = [];
    const outer = this._aoeDepth === 0;
    if (outer) { this._aoeFeel.hs = 0; this._aoeFeel.shake = null; this._aoeNumMax = opts.numbers ?? AOE_NUMBERS; }
    this._aoeDepth++;
    try {
      for (const t of list) {
        if (!hit) { hits.push(t); continue; }
        const base = typeof hit === 'function' ? hit(t) : hit;
        if (!base) continue;
        const res = this.damage(t, { area: true, origin: { x, z }, ...base });
        if (!res.immune) hits.push(t);
      }
    } finally { this._aoeDepth--; }
    // one hit-stop + one shake per area hit, not one per target: 30 heavy hits used to saturate the camera trauma to 1.0,
    // so every AoE felt the same and the skill's own signature (feel.js) was lost
    if (outer) {
      const F = this._aoeFeel;
      if (F.hs > 0) this.requestHitStop(F.hs);
      if (F.shake) G.cam?.shake(F.shake[0], F.shake[1]);
      F.hs = 0; F.shake = null;
      this._flushAoeNumbers();
    }
    return hits;
  }

  /**
   * Damage numbers of one area hit: every crit (≤ 6) + the AOE_NUMBERS biggest normal hits, shorter-lived. 20–30
   * separate numbers per Cyclone tick / Skyfall buried the pack, the hero and the swing under a cloud of digits.
   */
  _flushAoeNumbers() {
    const N = this._aoeNums;
    if (!N.length) return;
    if (G.fx && N.length > 1) N.sort((a, b) => (b.crit - a.crit) || (b.v - a.v));
    let crits = 0, normal = 0;
    const max = this._aoeNumMax ?? AOE_NUMBERS;   // aoe(..., {numbers}) — a melee cleave shows every body it hits
    for (const n of N) {
      if (n.crit ? crits++ < 6 : normal++ < max) G.fx?.damageNumber(n.x, n.y, n.z, n.v, { crit: n.crit, element: n.el, aoe: N.length > max });
    }
    N.length = 0;
  }

  telegraph(o) { return this.telegraphs.add(o); }

  // ======================================================================== damage
  damage(target, hit = {}) {
    const R = { amount: 0, crit: false, killed: false, blocked: false, immune: false, absorbed: 0 };
    if (!target || !target.alive || !(target.hp > 0) || !hit) return R;
    const isPlayer = target === G.player;
    const src = hit.source || null;
    const el = ELEMENTS.has(hit.element) ? hit.element : 'physical';
    const dot = !!hit.isDot;
    if (target.invulnerable || target.untargetable || (isPlayer && (target.god || this.player.protectedT > 0 || this.player.dead))) {
      R.immune = true; this.counters.immune++; return R;
    }
    let amt = +hit.amount || 0;
    if (!(amt > 0)) return R;
    const P = G.player;
    const ps = src === P && P && P.stats ? P.stats : null;
    // ---------------------------------------------------------------- offence
    if (ps) {
      amt *= (ps.dmgMult || 1) * (1 + ((ps.elementPct && ps.elementPct[el]) || 0) / 100);
      if (hit.area) amt *= 1 + (ps.areaDmg || 0) / 100;
      if (ps.dmgVsElites && isEliteLike(target)) amt *= 1 + ps.dmgVsElites / 100;
    } else if (src && src.owner === P && P && P.stats) {
      amt *= 1 + (P.stats.minionDmgPct || 0) / 100;
    } else if (!src && hit.faction === 'enemy' && !hit.scaled) {
      amt *= getDifficulty(G.character?.difficulty).dmgMult;
    }
    if (src && src.status instanceof StatusSet) amt *= src.status.dealtMul;
    if (target.status instanceof StatusSet) amt *= target.status.takenMul;
    let crit = hit.crit;
    if (ps && this.preHitHooks.length) {   // Talente, die den Treffer selbst verändern: hook(ziel, treffer, mod {mul, crit}, element)
      const mod = { mul: 1, crit: undefined };
      for (const fn of this.preHitHooks) { try { fn(target, hit, mod, el); } catch (e) { console.error('[combat] preHit hook', e); } }
      amt *= mod.mul;
      if (mod.crit !== undefined && !dot) crit = mod.crit;
    }
    if (crit === undefined) crit = !dot && !!ps && Math.random() < (ps.critChance || 0) / 100;
    if (crit) { amt *= 1 + ((ps ? ps.critDmg : 50) / 100); this.counters.crits++; }
    R.crit = !!crit;
    // ---------------------------------------------------------------- mitigation
    const atkLevel = (src && src.level) || hit.level || (isPlayer ? (G.world?.current?.level || 1) : (P ? P.level : 1));
    if (target.armor > 0 && !hit.ignoreArmor) amt *= 1 - scaling.armorDR(target.armor, atkLevel);
    const res = target.resist ? target.resist[el] || 0 : 0;
    if (res > 0) amt *= 1 - Math.min(HERO.resistCap, res);
    if (isPlayer) {
      const s = target.stats;
      if (s && s.dmgReductionPct) amt *= 1 - s.dmgReductionPct / 100;
      if (!dot && !hit.unblockable && s && s.blockChance > 0 && Math.random() < s.blockChance / 100) { amt *= HERO.blockMul; R.blocked = true; }
      for (const fn of this.intakeHooks) { try { amt = fn(hit, amt, R); } catch (e) { console.error('[combat] intake hook', e); } }
    } else if (target.frontBlock > 0 && !dot && !hit.unblockable && this._frontBlocks(target, src, hit)) {
      amt *= 1 - Math.min(1, target.frontBlock); R.blocked = true;
    }
    if (target.shield && target.shield.amount > 0) {
      const a = Math.min(target.shield.amount, amt);
      target.shield.amount -= a; amt -= a; R.absorbed = a;
      if (target.shield.amount <= 0.01) { target.shield = null; G.events.emit('shield:broken', { actor: target }); }
    }
    if (R.blocked) this.counters.blocks++;
    R.amount = Math.max(0, amt);
    // ---------------------------------------------------------------- apply
    const before = target.hp;
    // tödlicher Treffer gegen den Helden: ein Wächter (Talent „Letzte Mauer“) darf ihn abfangen
    if (isPlayer && before - R.amount <= 0) for (const fn of this.deathGuards) { if (fn(hit, R)) { R.amount = Math.max(0, Math.min(R.amount, before - 1)); break; } }
    target.hp = before - R.amount;
    const killed = target.hp <= 0;
    R.killed = killed;
    this.counters.hits++;
    if (isPlayer) this.counters.taken += R.amount; else if (src && src.faction === 'hero') this.counters.dealt += R.amount;
    this.lastHit = { target, hit, result: R };
    if (src === P && P) P.lastCombatT = G.time.now;

    const pos = target.pos;
    const h = target.height || 1.6;
    // number
    if (!hit.noNumber && G.fx && (R.amount >= 0.5 || R.blocked || R.absorbed > 0 || hit.numberValue)) {
      const val = hit.numberValue || R.amount;
      if (isPlayer) {
        if (R.blocked && R.amount < 1) G.fx.damageNumber(pos.x, h + 0.2, pos.z, 0, { text: 'Blocked', toPlayer: true });
        else if (R.amount >= 0.5) G.fx.damageNumber(pos.x, h + 0.2, pos.z, val, { toPlayer: true, element: el, crit: R.crit });
        else if (R.absorbed > 0) G.fx.damageNumber(pos.x, h + 0.2, pos.z, 0, { text: 'Absorbed', heal: true });
      } else if (val >= 0.5) {
        // inside an area hit by the hero side the numbers are pooled: crits + the biggest few only (aoe() end)
        // spawned above the nameplate band (plates sit at head + 0.35 m): numbers no longer print over a monster's name
        const ny = h * (target.plateScale || 1) + 0.75;
        if (this._aoeDepth > 0 && src && src.faction === 'hero' && !dot) this._aoeNums.push({ x: pos.x, y: ny, z: pos.z, v: val, crit: R.crit, el });
        else G.fx.damageNumber(pos.x, ny, pos.z, val, { crit: R.crit, element: el, dot });
      }
    }
    // direct-hit feedback
    if (!dot) {
      const ox = hit.origin ? hit.origin.x : src && src.pos ? src.pos.x : pos.x;
      const oz = hit.origin ? hit.origin.z : src && src.pos ? src.pos.z : pos.z;
      let dx = pos.x - ox, dz = pos.z - oz;
      const dl = Math.hypot(dx, dz);
      if (dl > 1e-4) { dx /= dl; dz /= dl; } else if (src && src.pos) { dx = Math.sin(src.rot || 0); dz = Math.cos(src.rot || 0); } else { dx = 0; dz = 0; }
      if (!isPlayer && G.fx) {
        G.fx.flash(target, { color: FLASH[el], dur: R.crit ? 0.16 : 0.11 });
        if (!hit.noImpact) impactFx(target, el, { crit: R.crit, dir: { x: dx, z: dz }, k: 0.7 + Math.min(1.3, (R.amount / Math.max(1, target.maxHp)) * 3) + (hit.heavy ? 0.5 : 0) });
        if (R.blocked && target.frontBlock) G.audio?.play(target.blockSound || 'mon_shieldbearer_block', { x: pos.x, z: pos.z });
        if (hit.heavy) G.audio?.play('hit_heavy', { x: pos.x, z: pos.z });
      }
      if (isPlayer && R.blocked) {
        G.audio?.play('hit_block', { x: pos.x, z: pos.z });
        G.fx?.burst('sparks', pos.x + dx * -0.4, 1.1, pos.z + dz * -0.4, { count: 12 });
      }
      // knockback / stagger / statuses
      let kb = hit.knockback || 0;
      if (R.crit && ps && el === 'physical' && kb > 0) kb += KNOCK.critBonus;
      if (kb > 0 && !killed && (dx || dz)) this.knockback(target, dx, dz, R.blocked ? kb * 0.3 : kb);
      if (!isPlayer && hit.stagger > 0 && !killed) this.status.apply(target, { stagger: { dur: hit.stagger } }, src);
    }
    if (hit.status && !hit.noStatus && !killed && target.alive) { this.status.curSkill = hit.skillId || null; this.status.apply(target, hit.status, src); this.status.curSkill = null; }   // curSkill: burn kill credit (pass 4)
    // hero-side on-hit: life on hit / steal, Rage, Essence trickle, hit-stop + shake
    if (ps && !dot && !hit.isThorns) this._heroOnHit(P, ps, target, hit, R);
    if (isPlayer && R.amount > 0) this.player.onHurt(hit, R);
    if (!dot && !hit.noHooks) {
      for (const fn of this.onHitHooks) { try { fn(target, hit, R); } catch (e) { console.error('[combat] onHit hook', e); } }
    }
    G.events.emit('actor:damaged', { target, source: src, amount: R.amount, element: el, crit: R.crit, killed, skillId: hit.skillId, isDot: dot, blocked: R.blocked, warmup: !!target._warm });
    if (killed) this._kill(target, hit, R, el, -target.hp);
    return R;
  }

  _frontBlocks(target, src, hit) {
    if (target.blocking === false) return false;
    const s = target.status;
    if (s instanceof StatusSet && !s.canAct) return false;
    const o = hit.origin || (src && src.pos);
    if (!o) return false;
    const dx = o.x - target.pos.x, dz = o.z - target.pos.z, l = Math.hypot(dx, dz) || 1;
    return (dx / l) * Math.sin(target.rot || 0) + (dz / l) * Math.cos(target.rot || 0) > 0.45;
  }

  _heroOnHit(P, ps, target, hit, R) {
    const now = G.time.now, w = this._win;
    if (now - w.t > 0.15) { w.t = now; w.life = 0; w.rage = 0; }
    if (ps.lifeOnHit > 0 && w.life < HERO.lifeOnHitPerWindow) { w.life++; this.heal(P, ps.lifeOnHit, { noNumber: true }); }
    if (ps.lifeSteal > 0 && R.amount > 0) this.heal(P, Math.min(R.amount * ps.lifeSteal / 100, P.maxHp * HERO.lifeStealCapPct / 100), { noNumber: true });
    const res = getClass(P.cls).resource;
    if (P.resourceKind === 'rage' && res.onHitDealt && w.rage < HERO.rageGainWindowCap && !hit.modProc && !hit.noRage) {
      w.rage += P.gain(Math.min(res.onHitDealt, HERO.rageGainWindowCap - w.rage));
    } else if (P.resourceKind === 'essence' && res.onHitDealt && !hit.modProc) P.gain(res.onHitDealt);
    // hit-stop + shake (requested, clamped, rate-limited)
    let hs = hit.hitStop || 0;
    if (!hs && hit.heavy) hs = HITSTOP.heavy;
    if (!hs && R.crit) hs = HITSTOP.crit;
    const shake = hit.noShake ? null : hit.heavy ? SHAKE.heavy : R.crit ? SHAKE.crit : null;
    if (this._aoeDepth > 0) {
      const F = this._aoeFeel;
      if (hs && !hit.noHitStop) F.hs = Math.max(F.hs, hs);
      if (shake && (!F.shake || shake[0] > F.shake[0])) F.shake = shake;
      return;
    }
    if (hs && !hit.noHitStop) this.requestHitStop(hs);
    if (shake) G.cam?.shake(...shake);
  }

  // ======================================================================== kills
  _kill(target, hit, R, el, overkill) {
    target.hp = 0;
    if (target === G.player) { this.player.die(hit); return; }
    const src = hit.source || null;
    const frozen = !!(target.status instanceof StatusSet && target.status.frozen) || !!target.frozen;
    const burning = !!(target.status instanceof StatusSet && target.status.burning);
    const info = { killer: src, element: el, overkill, frozen, burning, skillId: hit.skillId, style: hit.deathStyle, dot: !!hit.isDot };
    // corpse fling: the killing blow carries the body away from its origin (the monster manager throws / slides corpses;
    // hero kills get a minimum fling there, so a plain Sunder kill also sends the body flying, not just the 0.35 m nudge)
    if (!hit.isDot) {
      const o = hit.origin || (src && src.pos);
      if (o) { const kx = target.pos.x - o.x, kz = target.pos.z - o.z, kl = Math.hypot(kx, kz); if (kl > 1e-4) info.knock = { x: kx / kl, z: kz / kl, m: (hit.knockback || 0) + (R.crit && hit.knockback > 0 ? KNOCK.critBonus : 0), side: hit.swingDir || 0 }; }
    }
    const pos = { x: target.pos.x, z: target.pos.z };
    this.status.clear(target);
    target.shield = null;
    // the monster manager plays the death style and emits 'monster:killed' / 'minion:died' itself (richer payload);
    // combat emits them only for actors without a manager (test dummies, future custom actors)
    let managed = false;
    try {
      if (typeof target.onKilled === 'function') target.onKilled(info);
      else if (G.monsters && typeof G.monsters.kill === 'function') managed = G.monsters.kill(target, info) === true;
    } catch (e) { console.error('[combat] kill handler', e); }
    target.alive = false;
    this.counters.kills++;
    if (target.faction !== 'enemy') { if (!managed) G.events.emit('minion:died', { minion: target, killer: src }); return; }
    const P = G.player;
    const heroKill = !src || src.faction === 'hero';
    info.heroKill = heroKill;
    if (heroKill && P) {
      const xp = G.progression ? G.progression.onKill(target) : 0;
      G.killstreak?.onKill(xp, target);
      if (P.resourceKind === 'essence' && P.alive && Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) < HERO.essenceRadius) P.gain(getClass(P.cls).resource.onKill || 4);
      if (P.stats && P.stats.lifeOnKill > 0) this.heal(P, P.stats.lifeOnKill, { noNumber: true });
      if (!target._warm) this._rollOrbs(target, pos);
    } else if (P && P.resourceKind === 'essence' && P.alive && Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z) < HERO.essenceRadius) {
      P.gain(getClass(P.cls).resource.onCorpseNearby || 1);
    }
    for (const fn of this.onKillHooks) { try { fn(target, hit, info); } catch (e) { console.error('[combat] onKill hook', e); } }
    if (!managed) {
      const cause = !src ? 'environment' : src === P ? 'hero' : src.faction === 'hero' ? 'minion' : 'enemy';
      G.events.emit('monster:killed', { monster: target, killer: src, element: el, overkill, pos, x: pos.x, z: pos.z, frozen, skillId: hit.skillId, xp: target.xp,
        rank: target.rank || 'normal', level: target.level, type: target.type, noLoot: !!target.noLoot, cause, heroKill: heroKill, dot: !!hit.isDot });
    }
    // big kills
    const rank = target.kind === 'boss' ? 'boss' : target.rank || 'normal';
    if (rank !== 'normal' && heroKill) {
      this.requestHitStop(HITSTOP.bigKill, true);
      G.cam?.shake(...(rank === 'boss' ? SHAKE.bossKill : SHAKE.bigKill));
    }
  }

  _rollOrbs(target, pos) {
    if (G.loot && G.loot.handlesOrbs) return;
    const rank = target.kind === 'boss' ? 'boss' : target.rank || 'normal';
    if (Math.random() >= (scaling.ORB_CHANCE[rank] ?? 0.1)) return;
    const range = scaling.ORB_COUNT[rank];
    const n = range ? range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1)) : 1;
    this.orbs.spawn(pos.x, pos.z, { count: n });
  }

  // ======================================================================== frame
  update(dt, realDt) {
    if (dt > 0) {
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const t = this.timers[i];
        t.t -= dt;
        if (t.t <= 0) { this.timers.splice(i, 1); try { t.fn(); } catch (e) { console.error('[combat] timer', e); } }
      }
    }
    this.status.update(dt);
    this.telegraphs.update(dt);
    this.projectiles.update(dt);
    this.groundEffects.update(dt);
    this.orbs.update(dt);
    this.dummies.update(dt);
    this._updateKnocks(dt);
    this._updateShields(dt);
    this.modUpdate?.(dt);
    this.player.update(dt, realDt);
  }

  _updateKnocks(dt) {
    if (!(dt > 0)) return;
    const nav = G.nav;
    for (let i = this.knocks.length - 1; i >= 0; i--) {
      const q = this.knocks[i];
      const a = q.a;
      q.t -= dt;
      if (!a.alive || q.t <= 0) { this.knocks.splice(i, 1); continue; }
      const dx = q.vx * dt, dz = q.vz * dt;
      if (nav) {
        const out = nav.slide(a.pos.x, a.pos.z, dx, dz, a.radius || 0.4, this._slide || (this._slide = { x: 0, z: 0, blocked: false }));
        a.pos.x = out.x; a.pos.z = out.z;
      } else { a.pos.x += dx; a.pos.z += dz; }
      const f = Math.exp(-q.k * dt);
      q.vx *= f; q.vz *= f;
      if (a === G.player && a._syncVisual) a._syncVisual();
    }
  }

  _updateShields(dt) {
    for (const a of this.shielded) {
      if (!a.shield || !a.alive) { this.shielded.delete(a); continue; }
      a.shield.t -= dt;
      if (a.shield.t <= 0) { a.shield = null; this.shielded.delete(a); G.events.emit('shield:broken', { actor: a, expired: true }); }
    }
  }
}
