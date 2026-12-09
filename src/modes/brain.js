// Shared bot brain (Brief #110 demo mode, #112 companion): one decision loop that drives any hero-like "agent" — the
// player (demo mode, through G.skills / G.player / G.potions / G.loot) or the companion (its own actor + simplified
// class attacks). Priorities each think tick (~8/s): dodge a telegraph about to land → drink when hurt → pick up loot
// when the area is quiet (player only) → fight the nearest enemy with the best ready skill (AoE when surrounded, gap
// closers at mid range, buffs when a fight starts, the basic attack otherwise; casters keep their distance) → walk to
// the nearest pack → follow the leash (companion) or explore.
//
// Agent interface: {actor, pos, style: 'melee'|'ranged', alive(), busy(), moveTo(x, z), stop(), dodge(dx, dz),
//   canDodge(), hpFrac(), drink?(), skills() → [{slot, id, def, ready, kind}], cast(skill, point, target) → bool,
//   hold?(seconds) (keep a channel going), pickup? (loot), leash?() → {x, z, r} | null}
import { G } from '../core/G.js';

const _out = [];
const alive = (a) => !!a && a.alive && !a.untargetable && a.hp > 0;
// a valid foe: alive AND still an enemy — pooled actors are reused (a dead enemy's object can come back as the hero's
// own Bonewake skeleton with faction 'hero' and a new id), so a kept reference is also checked against its id
const foe = (a, id) => alive(a) && a.faction === 'enemy' && (id == null || a.id === id);

/** Does a live telegraph's area contain (x, z) (with margin m)? */
export function teleContains(t, x, z, m = 0.6) {
  const dx = x - t.x, dz = z - t.z;
  const d = Math.hypot(dx, dz);
  switch (t.shape) {
    case 'circle': return d <= t.r + m;
    case 'ring': return d <= t.r + m && d >= (t.inner || 0) * (t.inner <= 1 ? t.r : 1) - m;
    case 'cone': {
      if (d > (t.length || t.r || 6) + m) return false;
      if (d < 0.8) return true;
      const a = Math.acos(Math.max(-1, Math.min(1, (dx * t.dir.x + dz * t.dir.z) / d)));
      return a <= (t.angle || Math.PI / 2) / 2 + 0.12;
    }
    case 'line': {
      const along = dx * t.dir.x + dz * t.dir.z;
      const side = Math.abs(dx * t.dir.z - dz * t.dir.x);
      return along >= -m && along <= (t.length || 6) + m && side <= (t.width || 1.5) / 2 + m;
    }
    default: return d <= (t.r || 2) + m;
  }
}

export class BotBrain {
  /** @param {object} agent see file header. opts: {name, lootPickup, explore, leashR} */
  constructor(agent, opts = {}) {
    this.a = agent;
    this.opts = opts;
    this.target = null;
    this.thinkT = 0;
    this.repathT = 0;
    this.lootRec = null; this.lootT = 0;
    this.wander = null; this.wanderT = 0;
    this.holdT = 0;
    this.stats = { casts: 0, byId: {}, dodges: 0, potions: 0, pickups: 0, kills: 0, moves: 0 };
    this.mode = 'idle';
  }

  reset() { this.target = null; this.targetId = null; this.lootRec = null; this.wander = null; this.holdT = 0; this.mode = 'idle'; }

  /** Enemies within r of (x, z) (shared scratch array — copy if kept). */
  enemiesNear(x, z, r) {
    _out.length = 0;
    if (G.spatial) G.spatial.queryCircle(x, z, r, 'enemy', _out);
    for (let i = _out.length - 1; i >= 0; i--) if (!alive(_out[i])) { _out[i] = _out[_out.length - 1]; _out.pop(); }
    return _out;
  }

  update(dt) {
    const a = this.a;
    if (!a.alive() || G.state !== 'playing' || dt <= 0) return;
    const p = a.pos;
    // ------------------------------------------------------------ 1. telegraphs: roll out of anything about to land
    if (a.canDodge() && this._dodge()) return;
    // ------------------------------------------------------------ 2. potion
    if (a.drink && a.hpFrac() < 0.45 && a.drink()) this.stats.potions++;
    if (this.holdT > 0) { this.holdT -= dt; return; }
    this.thinkT -= dt;
    this.repathT -= dt;
    if (this.thinkT > 0) return;
    this.thinkT = 0.12 + Math.random() * 0.05;
    if (a.busy()) return;
    const leash = a.leash ? a.leash() : null;
    // ------------------------------------------------------------ 3. pick a target
    let t = this.target;
    const scanR = leash ? 14 : 30;
    if (!foe(t, this.targetId) || Math.hypot(t.pos.x - p.x, t.pos.z - p.z) > scanR + 6 || (leash && Math.hypot(t.pos.x - leash.x, t.pos.z - leash.z) > leash.r + 4)) t = null;
    if (!t || Math.random() < 0.15) {
      const near = this.enemiesNear(p.x, p.z, scanR);
      let best = t, bd = t ? Math.hypot(t.pos.x - p.x, t.pos.z - p.z) * 0.85 : 1e9;
      for (const m of near) {
        if (m.faction !== 'enemy') continue;
        if (leash && Math.hypot(m.pos.x - leash.x, m.pos.z - leash.z) > leash.r) continue;
        let d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
        if (m.elite) d *= 0.8;
        if (d < bd) { bd = d; best = m; }
      }
      t = best;
    }
    this.target = t;
    this.targetId = t ? t.id : null;
    // ------------------------------------------------------------ 4. loot when it is quiet (player only)
    if (this.opts.lootPickup && (!t || Math.hypot(t.pos.x - p.x, t.pos.z - p.z) > 11)) {
      if (this._loot()) return;
    }
    // a companion never fights from far behind the hero: close in first (ranged kits otherwise snipe from max range)
    if (t && leash && Math.hypot(leash.x - p.x, leash.z - p.z) > (leash.keep || 8)) {
      this.mode = 'regroup';
      if (this.repathT <= 0) { this.repathT = 0.3; a.moveTo(leash.fx ?? leash.x, leash.fz ?? leash.z); }
      return;
    }
    if (t) { this.mode = 'fight'; this._fight(t); return; }
    // ------------------------------------------------------------ 5. no enemy near: leash / hunt / explore
    if (leash) {
      const d = Math.hypot(leash.x - p.x, leash.z - p.z);
      if (d > (leash.follow || 4.5)) { this.mode = 'follow'; if (this.repathT <= 0) { this.repathT = 0.35; a.moveTo(leash.fx ?? leash.x, leash.fz ?? leash.z); this.stats.moves++; } }
      else { this.mode = 'idle'; }
      return;
    }
    if (this.opts.explore !== false) this._hunt();
  }

  // ---------------------------------------------------------------------------------------------- behaviours
  _dodge() {
    const a = this.a, p = a.pos;
    const tl = G.combat && G.combat.telegraphs && G.combat.telegraphs.live;
    if (tl && tl.length) {
      for (const t of tl) {
        if (t.done || t.cancelled) continue;
        const srcFac = t.source ? t.source.faction : t.faction;
        if (srcFac === 'hero') continue;
        const left = t.delay - t.t;
        if (left > 0.75 || left < 0.02) continue;
        if (!teleContains(t, p.x, p.z)) continue;
        let dx, dz;
        if (t.shape === 'line' || t.shape === 'cone') {
          const sx = -t.dir.z, sz = t.dir.x;            // perpendicular, toward the side we already lean to
          const s = Math.sign((p.x - t.x) * sx + (p.z - t.z) * sz) || 1;
          dx = sx * s; dz = sz * s;
        } else { dx = p.x - t.x; dz = p.z - t.z; if (Math.hypot(dx, dz) < 0.3) { dx = Math.random() - 0.5; dz = Math.random() - 0.5; } }
        if (a.dodge(dx, dz)) { this.stats.dodges++; return true; }
      }
    }
    // casters roll out of a ring of melee bodies now and then
    if (a.style === 'ranged' && Math.random() < 0.04) {
      const near = this.enemiesNear(p.x, p.z, 2.6);
      if (near.length >= 3) {
        let cx = 0, cz = 0; for (const m of near) { cx += m.pos.x; cz += m.pos.z; }
        cx /= near.length; cz /= near.length;
        if (a.dodge(p.x - cx, p.z - cz)) { this.stats.dodges++; return true; }
      }
    }
    return false;
  }

  _loot() {
    const a = this.a, p = a.pos, L = G.loot;
    if (!L) return false;
    if (this.lootRec && !this.lootRec.removed && G.time.now - this.lootT < 5) return true;   // still walking to it
    this.lootRec = null;
    let best = null, bd = 22;
    for (const r of L.items) {
      if (r.removed || r.phase === 'wait' || r.phase === 'pick' || r.phase === 'fly' || (L.isShown && !L.isShown(r)) || r._botSkip) continue;
      const d = Math.hypot(r.x - p.x, r.z - p.z);
      if (d < bd) { bd = d; best = r; }
    }
    if (best) {
      const before = L.counters ? L.counters.picked : 0;
      const ok = L.walkToPickup(best);
      if (L.counters && L.counters.picked > before) { this.stats.pickups++; return true; }
      if (!ok) { best._botSkip = true; return false; }
      if (L.counters && L.counters.full > 0 && L._fullT > G.time.realNow - 1) best._botSkip = true;   // bag full: leave it
      this.lootRec = best; this.lootT = G.time.now;
      this.mode = 'loot';
      return true;
    }
    let gold = null, gd = 14;
    for (const r of L.golds) { if (r.removed || r.phase === 'wait') continue; const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < gd) { gd = d; gold = r; } }
    if (gold && gd > 0.6) { if (this.repathT <= 0) { this.repathT = 0.4; a.moveTo(gold.x, gold.z); } this.mode = 'gold'; return true; }
    return false;
  }

  _hunt() {
    const a = this.a, p = a.pos, M = G.monsters;
    let best = null, bd = 160;
    if (M) for (const m of M.list) {
      if (m.faction !== 'enemy' || !alive(m)) continue;
      const d = Math.hypot(m.pos.x - p.x, m.pos.z - p.z);
      if (d < bd) { bd = d; best = m; }
    }
    if (best) {
      this.mode = 'hunt';
      if (this.repathT <= 0) { this.repathT = 1.0; if (!a.moveTo(best.pos.x, best.pos.z)) this.repathT = 0.3; this.stats.moves++; }
      return;
    }
    // nothing anywhere: wander between walkable spots
    this.mode = 'explore';
    this.wanderT -= 0.15;
    if (!this.wander || this.wanderT <= 0 || Math.hypot(this.wander.x - p.x, this.wander.z - p.z) < 1.5) {
      const ang = Math.random() * Math.PI * 2;
      const s = G.nav ? G.nav.nearestWalkable(p.x + Math.sin(ang) * 18, p.z + Math.cos(ang) * 18, 0.5, 8) : null;
      if (s) { this.wander = s; this.wanderT = 6; a.moveTo(s.x, s.z); }
    }
  }

  _fight(t) {
    const a = this.a, p = a.pos;
    const dT = Math.hypot(t.pos.x - p.x, t.pos.z - p.z);
    const near3 = this.enemiesNear(p.x, p.z, 3.2).length;
    const near5 = this.enemiesNear(p.x, p.z, 5.2).length;
    const near8 = this.enemiesNear(p.x, p.z, 8.5).length;
    // cluster centre around the target (better AoE aim)
    const cl = this.enemiesNear(t.pos.x, t.pos.z, 3.5);
    let cx = 0, cz = 0; for (const m of cl) { cx += m.pos.x; cz += m.pos.z; }
    const aim = cl.length ? { x: cx / cl.length, z: cz / cl.length } : { x: t.pos.x, z: t.pos.z };
    const skills = a.skills();
    const basic = skills.find((s) => s.slot === 0);
    // ---------------------------------------------------- specials (RMB, 1–4) in bar order, best-fit first
    for (const s of skills) {
      if (s.slot === 0 || !s.ready) continue;
      const d = s.def, tags = d.tags || [];
      const range = d.range > 0 ? d.range : (d.targeting === 'point' ? 9 : 5);
      let point = null, tgt = null, go = false;
      if (d.channel) { go = near3 >= 3 || (t.elite && dT < 3); point = { x: p.x, z: p.z }; }
      else if (tags.includes('summon')) { go = dT < 16; point = { x: t.pos.x, z: t.pos.z }; tgt = t; }
      else if (tags.includes('buff')) { go = near8 >= 3 || (t.elite && dT < 8); point = { x: p.x, z: p.z }; }
      else if (tags.includes('movement')) {
        if (a.style === 'ranged') {
          if (near3 >= 2 && a.hpFrac() < 0.8) {
            let ex = 0, ez = 0; const nn = this.enemiesNear(p.x, p.z, 4); for (const m of nn) { ex += p.x - m.pos.x; ez += p.z - m.pos.z; }
            const l = Math.hypot(ex, ez) || 1;
            const esc = G.nav ? G.nav.nearestWalkable(p.x + ex / l * 9, p.z + ez / l * 9, 0.5, 4) : null;
            if (esc) { go = true; point = esc; }
          }
        } else if (dT > 5.5 && dT < Math.min(range, 15) && (!d.minRange || dT > d.minRange)) { go = true; point = aim; tgt = t; }
      } else if (d.targeting === 'self') { go = near5 >= 2 || (t.elite && dT < 4); point = { x: p.x, z: p.z }; }
      else {
        const aoe = tags.includes('aoe') || tags.includes('curse');
        go = dT <= range && (aoe ? (cl.length >= 2 || t.elite) : (t.elite || Math.random() < (a.style === 'ranged' ? 0.45 : 0.3)));
        point = aim; tgt = t;
      }
      if (!go) continue;
      if (d.los && G.nav && !G.nav.lineClear(p.x, p.z, t.pos.x, t.pos.z, 0)) continue;
      if (a.cast(s, point, tgt)) {
        this.stats.casts++; this.stats.byId[s.id] = (this.stats.byId[s.id] || 0) + 1;
        if (d.channel && a.hold) { a.hold(1.4 + Math.random() * 0.8); this.holdT = 1.2; }
        return;
      }
    }
    // ---------------------------------------------------- basic attack / approach / keep distance
    if (!basic) { if (this.repathT <= 0) { this.repathT = 0.4; a.moveTo(t.pos.x, t.pos.z); } return; }
    const bd = basic.def;
    const melee = bd.targeting === 'melee';
    const reach = melee ? (bd.range || 2) + (t.radius || 0.4) * 0.6 : Math.min(bd.range > 0 ? bd.range * 0.85 : 11, 12);
    // casters back off from melee range when they can
    if (a.style === 'ranged' && dT < 3.2 && near3 >= 1 && this.repathT <= 0 && Math.random() < 0.35) {
      const l = dT || 1;
      const s = G.nav ? G.nav.nearestWalkable(p.x + (p.x - t.pos.x) / l * 5, p.z + (p.z - t.pos.z) / l * 5, 0.5, 4) : null;
      if (s) { this.repathT = 0.6; a.moveTo(s.x, s.z); this.thinkT = 0.35; return; }
    }
    const losOk = melee || !G.nav || G.nav.lineClear(p.x, p.z, t.pos.x, t.pos.z, 0);
    if (dT <= reach && losOk) {
      a.stop();
      if (basic.ready && a.cast(basic, { x: t.pos.x, z: t.pos.z }, t)) { this.stats.casts++; this.stats.byId[basic.id] = (this.stats.byId[basic.id] || 0) + 1; }
      return;
    }
    if (this.repathT <= 0) {
      this.repathT = 0.3;
      // walk straight when the line is clear, else path
      a.moveTo(t.pos.x, t.pos.z);
      this.stats.moves++;
    }
  }
}

/** Agent adapter for the player hero (demo mode): real skills through G.skills, real potions, real loot pickup. */
export function playerAgent(hold) {
  const P = () => G.player;
  return {
    get actor() { return P(); },
    get pos() { return P().pos; },
    get style() { return P().cls === 'ironclad' ? 'melee' : 'ranged'; },
    alive: () => !!P() && P().alive && G.state === 'playing',
    busy: () => { const S = G.skills; return !!S && (S.busy || !!S.chan) || P().rolling || P().movementLock > 0; },
    moveTo: (x, z) => P().moveTo(x, z),
    stop: () => P().stop(),
    dodge: (dx, dz) => P().dodge(dx, dz),
    canDodge: () => !P().rolling && P().roll.cd <= 0,
    hpFrac: () => P().hp / Math.max(1, P().maxHp),
    drink: () => !!(G.potions && G.potions.cd <= 0 && (G.character?.potions | 0) > 0 && G.potions.drink()),
    skills() {
      const S = G.skills, p = P();
      if (!S) return [];
      const out = [];
      S.bar.forEach((id, slot) => {
        if (!id || !S.defs.has(id)) return;
        const def = S.defs.get(id);
        if (p.level < def.unlockLevel) return;
        const cd = S.cds.get(id) || 0;
        const cost = S.costOf(def, S.rank(id));
        out.push({ slot, id, def, ready: cd <= 0 && p.resource + 1e-6 >= cost });
      });
      return out;
    },
    cast(s, point, target) {
      const S = G.skills;
      const ok = S.castSkill(s.id, point, target, { slot: s.slot, action: s.def.channel ? 'botChannel' : null, silent: true });
      return !!ok;
    },
    hold,
  };
}
