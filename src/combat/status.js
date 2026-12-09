// Status effects (Brief #45, #51; ARCHITECTURE §6; contract "StatusSet"): burn, chill → freeze, freeze, shock, weaken,
// stun, slow, fear, stagger, knockback. A StatusSet lives on `actor.status`; combat ticks every active set each frame.
// Monster AI reads: canAct, moveMul, atkMul, feared, fearFrom, frozen, stunned, staggered, has(key).
import { G } from '../core/G.js';
import { STATUS } from './tuning.js';

const SOUND = { burn: 'status_burn', chill: 'status_chill', freeze: 'status_freeze', shock: 'status_shock', weaken: 'status_weaken', stun: 'status_stun', slow: 'status_slow', fear: 'status_fear' };
const TINT_ORDER = ['freeze', 'burn', 'shock', 'weaken', 'chill'];
const TINT = { freeze: 'frost', chill: 'frost', burn: 'fire', shock: 'shock', weaken: 'weaken' };
const VISUAL_KEYS = ['burn', 'chill', 'freeze', 'shock', 'weaken', 'stun', 'fear', 'slow'];

/** Is an actor a boss-class target (immunities)? */
export function isBossLike(a) {
  return !!a && (a.kind === 'boss' || a.rank === 'boss' || a.rank === 'miniboss' || a.rank === 'guardian' || a.boss === true);
}

export class StatusSet {
  constructor(actor) {
    this.actor = actor;
    this.e = {};          // key → entry
    this.chillMeter = 0;
    this.thawT = 0;
    this.burnAcc = 0; this.burnTicks = 0; this.burnTickT = 0;
    this.fearFrom = { x: 0, z: 0 };
    this._fxOn = {};
    this._fxT = 0;
    this.active = false;
    this._derive();
  }

  has(key) {
    if (key === 'chill') return !!this.e.chill || this.chillMeter > 0;
    return !!this.e[key];
  }
  get(key) { return this.e[key] || null; }
  get frozen() { return !!this.e.freeze; }
  get stunned() { return !!this.e.stun; }
  get staggered() { return !!this.e.stagger; }
  get feared() { return !!this.e.fear; }
  get burning() { return !!this.e.burn; }
  get shocked() { return !!this.e.shock; }
  get weakened() { return !!this.e.weaken; }
  get chillPct() { return this.chillMeter; }

  _derive() {
    const e = this.e;
    let move = 1, atk = 1;
    if (e.chill || this.chillMeter > 0) {
      let slow = STATUS.chillSlowBase + STATUS.chillSlowPerPct * this.chillMeter;
      if (isBossLike(this.actor)) slow *= STATUS.bossSlowMul;
      move *= 1 - slow; atk *= 1 - slow * 0.8;
    }
    if (e.slow) move *= 1 - e.slow.pct;
    move = Math.max(1 - STATUS.maxSlow, move);
    this.moveMul = move;
    this.atkMul = Math.max(0.3, atk);
    this.canAct = !(e.freeze || e.stun || e.stagger);
    this.takenMul = (e.shock ? STATUS.shockTaken : 1) * (e.weaken ? STATUS.weakenTaken : 1);
    this.dealtMul = e.weaken ? (e.weaken.pct ? 1 - e.weaken.pct : STATUS.weakenDealt) : 1;
    const a = this.actor;
    if (a) {
      a.frozen = !!e.freeze;
      let tint = null;
      for (const k of TINT_ORDER) if (k === 'chill' ? (e.chill || this.chillMeter > 25) : e[k]) { tint = TINT[k]; break; }
      a.statusTint = tint;
    }
  }

  /** Remove everything (death / respawn). */
  clear() {
    for (const k of Object.keys(this.e)) this._end(k, true);
    this.chillMeter = 0; this.thawT = 0;
    this._derive();
  }

  _end(key, silent = false) {
    const had = this.e[key];
    delete this.e[key];
    if (had && key === 'freeze' && !silent) {
      const a = this.actor;
      G.audio?.play('status_thaw', { x: a.pos.x, z: a.pos.z });
      G.fx?.burst('ice_shatter', a.pos.x, (a.height || 1.6) * 0.5, a.pos.z, { count: 8, scale: 0.7, light: false });
    }
  }
}

/** Status helpers (G.combat.status). */
export class StatusSystem {
  constructor(combat) {
    this.combat = combat;
    this.live = new Set();   // StatusSets with something active
  }

  /** Create the StatusSet on an actor if missing. */
  ensure(actor) {
    if (!actor) return null;
    if (!(actor.status instanceof StatusSet)) actor.status = new StatusSet(actor);
    return actor.status;
  }

  has(actor, key) { return !!(actor && actor.status instanceof StatusSet && actor.status.has(key)); }

  /**
   * Read-only view of one status for AI code: {t, pct (effective slow in PERCENT for chill/slow, weaken pct),
   * meter (chill), dps (burn), source (actor or {pos} for fear)} or null.
   */
  get(actor, key) {
    const s = actor && actor.status;
    if (!(s instanceof StatusSet) || !s.has(key)) return null;
    const e = s.e[key] || { t: 0 };
    if (key === 'chill') {
      let slow = STATUS.chillSlowBase + STATUS.chillSlowPerPct * s.chillMeter;
      if (isBossLike(actor)) slow *= STATUS.bossSlowMul;
      return { t: Math.max(0, e.t || 0), dur: e.dur || 0, pct: slow * 100, meter: s.chillMeter };
    }
    if (key === 'slow') return { t: e.t, dur: e.dur, pct: e.pct * 100 };
    if (key === 'weaken') return { t: e.t, dur: e.dur, pct: (e.pct || 1 - STATUS.weakenDealt) * 100 };
    if (key === 'fear') return { t: e.t, dur: e.dur, source: e.src && e.src.pos ? e.src : { pos: { x: s.fearFrom.x, z: s.fearFrom.z } } };
    if (key === 'burn') return { t: e.t, dur: e.dur, dps: e.dps, source: e.src || null };
    return { t: e.t, dur: e.dur };
  }

  clear(actor) {
    const s = actor && actor.status;
    if (!(s instanceof StatusSet)) return;
    s.clear();
    this._syncFx(s, true);
    this.live.delete(s);
    s.active = false;
  }

  /**
   * Apply statuses. `st` = {burn:{dps,dur}, chill:{pct,dur}, freeze:{dur}, shock:{dur}, weaken:{pct,dur}, stun:{dur},
   * slow:{pct,dur}, fear:{dur}, stagger:{dur}, knockback:{dist}} (also apply(actor, 'burn', {dps, dur})).
   * src = source actor (fear direction, burn credit). Returns the keys actually applied.
   */
  apply(actor, st, params, src) {
    if (!actor || !actor.alive) return [];
    if (typeof st === 'string') st = { [st]: params || {} };
    else src = src || params;
    const s = this.ensure(actor);
    const boss = isBossLike(actor);
    const applied = [];
    const now = G.time ? G.time.now : 0;
    const pos = actor.pos;
    const play = (k) => { if (SOUND[k] && actor !== G.player) G.audio?.play(SOUND[k], { x: pos.x, z: pos.z }); };
    for (const key in st) {
      const p = st[key] || {};
      const dur = Math.max(0, p.dur ?? 2);
      const cur = s.e[key];
      switch (key) {
        case 'burn': {
          const dps = Math.max(0, p.dps || 0);
          if (dps <= 0) break;
          // srcId pins the burn to THIS life of the source: monsters are pooled, and a recycled actor (another type, level,
          // weaken state) must not inherit the credit / modifiers of the one that lit the fire
          // sid (pass 4, additive): the skill that lit the fire, so burn kills are credited to it (combat sets curSkill)
          if (!cur) { s.e.burn = { dps, t: dur, src, srcId: src ? src.id : null, sid: p.skillId || this.curSkill || null }; s.burnTickT = STATUS.burnTick * 0.5; play('burn'); }
          else { cur.dps = Math.max(cur.dps, dps); cur.t = Math.max(cur.t, dur); if (src) { cur.src = src; cur.srcId = src.id; cur.sid = p.skillId || this.curSkill || cur.sid || null; } }
          applied.push(key); break;
        }
        case 'chill': {
          if (s.e.freeze) break;
          let pct = p.pct ?? 25;
          if (pct <= 1 && pct > 0 && p.frac !== false) pct *= 100;   // accept 0..1
          if (boss) pct *= STATUS.bossChillMul;
          if (!cur && s.chillMeter <= 0) play('chill');
          s.e.chill = { t: Math.max(cur ? cur.t : 0, dur) };
          s.chillMeter = Math.min(100, s.chillMeter + pct);
          applied.push(key);
          if (s.chillMeter >= 100 && !boss && s.thawT <= 0) {
            s.chillMeter = 0;
            this.apply(actor, { freeze: { dur: STATUS.freezeFromChill } }, src);
            applied.push('freeze');
          } else if (s.chillMeter >= 100) s.chillMeter = 100;
          break;
        }
        case 'freeze': {
          if (boss) { this.apply(actor, { chill: { pct: 40, dur } }, src); break; }
          if (!cur) play('freeze');
          s.e.freeze = { t: Math.max(cur ? cur.t : 0, dur) };
          s.chillMeter = 0;
          delete s.e.stagger;
          applied.push(key);
          G.fx?.burst('frost', pos.x, (actor.height || 1.6) * 0.5, pos.z, { count: 10, scale: 0.8, light: false });
          break;
        }
        case 'shock': case 'weaken': {
          if (!cur) play(key);
          s.e[key] = { t: Math.max(cur ? cur.t : 0, dur), pct: key === 'weaken' && p.pct ? (p.pct > 1 ? p.pct / 100 : p.pct) : 0 };
          applied.push(key); break;
        }
        case 'stun': {
          if (boss) break;
          if (!cur) play('stun');
          s.e.stun = { t: Math.max(cur ? cur.t : 0, dur) };
          applied.push(key); break;
        }
        case 'stagger': {
          const d = boss ? dur * STATUS.bossStaggerMul : dur;
          if (d < 0.02 || s.e.freeze) break;
          s.e.stagger = { t: Math.max(cur ? cur.t : 0, d) };
          applied.push(key); break;
        }
        case 'slow': {
          let pct = p.pct ?? 0.3;
          if (pct > 1) pct /= 100;
          if (boss) pct *= STATUS.bossSlowMul;
          if (!cur) play('slow');
          s.e.slow = { t: Math.max(cur ? cur.t : 0, dur), pct: Math.max(cur ? cur.pct : 0, Math.min(STATUS.maxSlow, pct)) };
          applied.push(key); break;
        }
        case 'fear': {
          if (boss) break;
          if (!cur) play('fear');
          s.e.fear = { t: Math.max(cur ? cur.t : 0, dur), src: p.from ? null : src || null };
          const from = p.from || (src && src.pos) || (G.player && G.player.pos) || pos;
          s.fearFrom.x = from.x; s.fearFrom.z = from.z;
          applied.push(key); break;
        }
        case 'knockback': {
          const from = p.from || (src && src.pos) || pos;
          let dx = pos.x - from.x, dz = pos.z - from.z;
          const l = Math.hypot(dx, dz) || 1;
          this.combat.knockback(actor, dx / l, dz / l, p.dist ?? p.metres ?? 2);
          applied.push(key); break;
        }
        default: break;
      }
    }
    if (applied.length) {
      for (const k of applied) { const en = s.e[k]; if (en && en.t > 0) en.dur = en.t; }   // HUD sweep (t / dur)
      s._derive();
      if (!s.active) { s.active = true; this.live.add(s); }
      this._syncFx(s);
      s.lastApply = now;
    }
    return applied;
  }

  /** Tick every active StatusSet (DoTs, durations, chill decay, visuals). */
  update(dt) {
    if (!(dt > 0)) return;
    for (const s of this.live) {
      const a = s.actor;
      if (!a || a.status !== s) { s.e = {}; s.chillMeter = 0; this._syncFx(s, true); s.active = false; this.live.delete(s); continue; }   // pooled actor reused
      if (!a.alive || a.hp <= 0) { s.clear(); this._syncFx(s, true); s.active = false; this.live.delete(s); continue; }
      const e = s.e;
      let changed = false;
      for (const k in e) {
        const en = e[k];
        en.t -= dt;
        if (en.t <= 0 && k !== 'chill') { s._end(k); changed = true; if (k === 'freeze') s.thawT = STATUS.thawImmunity; }
      }
      if (s.thawT > 0) s.thawT -= dt;
      if (e.chill && e.chill.t <= 0) {
        s.chillMeter = Math.max(0, s.chillMeter - STATUS.chillDecay * dt);
        if (s.chillMeter <= 0) { delete e.chill; changed = true; }
      }
      // burn DoT
      if (e.burn) {
        s.burnTickT -= dt;
        if (s.burnTickT <= 0) {
          s.burnTickT += STATUS.burnTick;
          const amt = e.burn.dps * STATUS.burnTick;
          s.burnAcc += amt; s.burnTicks++;
          const show = s.burnTicks % STATUS.burnNumberEvery === 0;
          const bs = e.burn.src;
          const live = bs && bs.id === e.burn.srcId && bs.alive !== false ? bs : null;   // dead / recycled source → no credit
          if (bs && !live) e.burn.src = null;
          this.combat.damage(a, { source: live, amount: amt, element: 'fire', isDot: true, noNumber: !show, numberValue: show ? s.burnAcc : 0, noStatus: true, scaled: true, faction: bs && bs.faction, skillId: (live && e.burn.sid) || undefined });
          if (show) s.burnAcc = 0;
          if (!a.alive) continue;
        }
      }
      if (changed) { s._derive(); this._syncFx(s); }
      this._ambientFx(s, dt);
      if (!Object.keys(e).length && s.chillMeter <= 0) { s.active = false; this.live.delete(s); this._syncFx(s, true); }
    }
  }

  /** Toggle G.fx.statusFx per key (the FX builder's tints/auras), guarded. */
  _syncFx(s, allOff = false) {
    const fx = G.fx && typeof G.fx.statusFx === 'function' ? G.fx : null;
    for (const k of VISUAL_KEYS) {
      const on = !allOff && s.has(k);
      if (!!s._fxOn[k] === on) continue;
      s._fxOn[k] = on;
      if (fx) { try { fx.statusFx(s.actor, k, on); } catch (err) { /* optional FX */ } }
    }
    if (allOff && s.actor && s.actor.status === s) { s.actor.frozen = false; s.actor.statusTint = null; }
  }

  /** Fallback particles while statuses are active (when the FX builder has no statusFx yet, and always for burn). */
  _ambientFx(s, dt) {
    s._fxT -= dt;
    if (s._fxT > 0) return;
    s._fxT = 0.22 + Math.random() * 0.1;
    const a = s.actor, fx = G.fx;
    if (!fx || a === G.player) return;
    const has = typeof fx.statusFx === 'function';
    const h = a.height || 1.6, x = a.pos.x, z = a.pos.z;
    if (has) return;   // the FX builder's statusFx draws burn / freeze / shock / weaken / stun / fear auras
    if (s.e.burn) fx.burst('fire', x, h * 0.45, z, { count: 4, scale: 0.5, speed: 0.6, light: false, radius: a.radius || 0.4 });
    if (s.e.freeze) fx.burst('frost', x, h * 0.5, z, { count: 3, scale: 0.6, speed: 0.3, light: false, radius: a.radius || 0.4 });
    else if (s.e.chill || s.chillMeter > 0) fx.burst('frost', x, h * 0.4, z, { count: 1, scale: 0.4, speed: 0.4, light: false });
    if (s.e.shock) fx.burst('lightning', x, h * 0.6, z, { count: 3, scale: 0.6, speed: 0.5, light: false });
    if (s.e.weaken) fx.burst('shadow', x, h * 0.5, z, { count: 2, scale: 0.5, speed: 0.4, light: false });
    if (s.e.stun) fx.burst('gold', x, h + 0.25, z, { count: 2, scale: 0.6, speed: 0.4, light: false });
    if (s.e.fear) fx.burst('shadow', x, h + 0.2, z, { count: 1, scale: 0.6, speed: 0.3, light: false });
  }
}
