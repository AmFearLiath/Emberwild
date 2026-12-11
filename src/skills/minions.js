// G.minions — the Gravecaller's risen dead (docs/contracts/pass3.md "Minions", Brief #33, #40).
//   raise(type, x, z, opts) → actor     spawn an ally through G.monsters.spawn(…, {faction: 'hero', owner: hero}) and track it
//                                        opts {kind: 'skeleton'|'golem'|'mage'|'legion', ttl, scale, lifeMul, dmgMul, rise, rot,
//                                        hpFrac, silent}
//   list                                 tracked entries [{m, id, kind, type, perm, born, ...}] (live only)
//   actors(kind?) / count(kind?)         live minion actors (optionally of one kind)
//   dismiss(actor, how)                  remove one ('collapse' | 'dissolve'; emits minion:died through the manager)
//   rescale()                            re-apply level / gear scaling to every minion (stats:changed does this)
//   clear()                              forget everything (quit to title)
// Scaling (the Gravecaller's level and gear): life = standard enemy hits at the hero's level × MINION[kind].lifeHits ×
// (1 + minionLifePct) — so a skeleton survives the same number of ghoul bites at every level and difficulty; damage =
// the hero's weapon damage × MINION[kind].dmgPct × the hero's damage multiplier (level growth + gear), and combat adds
// minionDmgPct on every minion hit (src/combat/index.js). Behaviour: the generic ally AI (src/entities/monsters/ai.js
// 'minion': engage enemies within 10 m of the hero, blink back beyond 25 m) plus, from here, a formation point per minion
// (m.followPt, smoothed hero heading: golems behind, warriors in two arcs, mages at the back, the legion around) and a
// path-clear rule (idle minions in front of a walking hero step aside, so they never block his path). Minions persist
// across area changes (snapshot on area:exit → re-raised beside the hero on area:enter) and across sessions (permanent
// ones are saved on the character as `minions`). Events: 'minion:raised' {minion, kind} (+ the manager's 'minion:died').
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { MONSTER_TYPES } from '../entities/monsters/types.js';
import { MONSTERS as FEEL_MON } from '../game/feel.js';
import { TALENT_PARAMS } from '../data/talents.js';

const WARRIORS = 8;   // gerufene Echos ohne Talente (GRAVE.bonewake.max)

const TAU = Math.PI * 2;
const _slide = { x: 0, z: 0, blocked: false };

/** Helper to identify if the current scene is the peaceful town of Emberwatch */
export function isEmberwatchArea() {
  const wid = G.world?.id || G.world?.area?.id || '';
  const wname = G.world?.area?.name || '';
  return wid === 'town' || wid === 'emberwatch' || wname === 'Hallstein';
}

/** Per-kind scaling: lifeHits = standard enemy hits survived (at 0 armour), dmgPct = % of one hero weapon hit per attack. */
export const MINION = {
  skeleton: { type: 'skeleton', lifeHits: 11, dmgPct: 120 },     // pass 4: 80 → 120 (a warrior kills a level ghoul in ~3 swings: the army is the damage)
  ashWarrior: { type: 'ashWarrior', lifeHits: 13, dmgPct: 135 }, // Aschekrieger: aus verbrannten Gegnern erweckt, feurige Angriffe + qualmende Ascheknochen
  legion: { type: 'skeletonLegion', lifeHits: 8, dmgPct: 100 },
  mage: { type: 'skeletonMage', lifeHits: 6, dmgPct: 100 },
  golem: { type: 'golem', lifeHits: 42, dmgPct: 230 },
};

/**
 * Ally look: def.allyGlow = [emissive r, g, b, glow-part multiplier] (read by the monster manager's _look hook).
 * Pass 4 fix (readability): a cold spectral cyan "soulfire" + cool bone tints — the old green glow made the army read like
 * the enemy Bloated Corpse (green pustules) and the bone-tan skeletons merged with the ash-ghouls in a melee knot.
 */
const ALLY_GLOW = {
  skeleton: [0.012, 0.085, 0.13, 2.4],
  ashWarrior: [0.65, 0.22, 0.03, 3.8],
  golem: [0.01, 0.07, 0.11, 2.6],
  skeletonLegion: [0.02, 0.13, 0.19, 2.8],
  skeletonMage: [0.04, 0.09, 0.15, 3.0],
};
const ALLY_TINT = { skeleton: [0.8, 0.93, 1.06], ashWarrior: [0.30, 0.26, 0.24], golem: [0.74, 0.86, 1.08] };

/** Register the bone mage + pale legionnaire variants (skeleton rig) and the ally glow on the stock minion types. */
export function registerMinionTypes() {
  const sk = MONSTER_TYPES.skeleton, go = MONSTER_TYPES.golem;
  if (!sk || !go) return false;
  sk.allyGlow = ALLY_GLOW.skeleton;
  if (!sk.tint) sk.tint = ALLY_TINT.skeleton;
  go.allyGlow = ALLY_GLOW.golem;
  if (!go.tint) go.tint = ALLY_TINT.golem;
  if (!MONSTER_TYPES.ashWarrior) {
    MONSTER_TYPES.ashWarrior = {
      ...sk,
      id: 'ashWarrior',
      name: 'Glutkrieger',
      tint: ALLY_TINT.ashWarrior,
      allyGlow: ALLY_GLOW.ashWarrior,
      speed: 5.8,
      attacks: [
        { id: 'cinderSlash', clip: 'Attack', kind: 'swipe', range: 1.4, cooldown: 0.95, weight: 1, dmg: 1.15, element: 'fire', sound: 'attack' },
      ],
    };
  }
  if (!MONSTER_TYPES.skeletonLegion) {
    MONSTER_TYPES.skeletonLegion = {
      ...sk, id: 'skeletonLegion', name: 'Pale Legionnaire', tint: [0.72, 0.94, 1.08], allyGlow: ALLY_GLOW.skeletonLegion, speed: 5.9,
    };
  }
  if (!MONSTER_TYPES.skeletonMage) {
    MONSTER_TYPES.skeletonMage = {
      ...sk, id: 'skeletonMage', name: 'Bone Mage', tint: [0.56, 0.68, 0.8], allyGlow: ALLY_GLOW.skeletonMage, speed: 5.0,
      attacks: [
        // a green shadow bolt (ai.js passes projectile.color through to the projectile — generic hook)
        { id: 'bolt', clip: 'Attack', kind: 'projectile', range: 9, cooldown: 1.6, weight: 1, dmg: 1, element: 'shadow', sound: 'attack',
          projectile: { visual: 'orb', speed: 15, radius: 0.32, count: 1, range: 13, color: 0x5ad8ff, scale: 1.7 } },
      ],
    };
  }
  return true;
}

const valid = (e) => e && e.m && e.m.id === e.id && e.m.alive && !!e.m.def;

export class MinionSystem {
  constructor() {
    this.list = [];
    this._snap = null;            // [{type, kind, ttl, hpFrac, scale, lifeMul, dmgMul}] between area:exit and area:enter
    this._townStashedMinions = null; // Preserved roster while in Emberwatch sanctuary (no undead in town)
    this._charId = null;
    this._heading = 0;            // smoothed hero travel direction (formation)
    this._slotT = 0;
    this.stats = { raised: 0, died: 0, teleports: 0, sidesteps: 0 };
  }

  init(loop = G.loop) {
    G.minions = this;
    registerMinionTypes();
    G.events.on('minion:died', (p) => this._onDied(p));
    G.events.on('area:exit', () => this._snapshot());
    G.events.on('area:enter', () => this._restore());
    G.events.on('player:respawn', () => this._gather());
    G.events.on('stats:changed', () => this.rescale());
    G.events.on('player:levelup', () => this.rescale());
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') this.clear(); });
    G.save.addWriter((c) => {
      if (c !== G.character || this._charId !== c.id) return;
      if (this.list.length > 0) {
        c.minions = this.list.filter((e) => valid(e) && e.perm).map((e) => this._rec(e));
      } else if (this._townStashedMinions && this._townStashedMinions.length > 0) {
        c.minions = this._townStashedMinions.filter((r) => !r.ttl).map((r) => ({ ...r }));
      }
    });
    loop.add('minions', ORDER.companion + 5, (dt) => this.update(dt));
  }

  // ------------------------------------------------------------------------------------------- queries
  /** Live minion actors, optionally of one kind ('skeleton' | 'ashWarrior' | 'warriors' | 'golem' | 'mage' | 'legion'). */
  actors(kind) { const out = []; for (const e of this.list) if (valid(e) && (!kind || e.kind === kind || (kind === 'warriors' && (e.kind === 'skeleton' || e.kind === 'ashWarrior')))) out.push(e.m); return out; }
  count(kind) { let n = 0; for (const e of this.list) if (valid(e) && (!kind || e.kind === kind || (kind === 'warriors' && (e.kind === 'skeleton' || e.kind === 'ashWarrior')))) n++; return n; }
  /** Wie viele gerufene Echos zugleich stehen dürfen (Talente „Großer Chor“ und „Einzelstimme“). */
  warriorCap() {
    const p = G.player;
    if (G.skills?.hasMod(p, 'soloVoice')) return TALENT_PARAMS.soloVoice.max;
    return WARRIORS + (G.skills?.hasMod(p, 'grandChoir') ? TALENT_PARAMS.grandChoir.more : 0);
  }
  /** Überzählige Echos verklingen (nach einer Änderung im Geflecht). */
  trim() { const cap = this.warriorCap(); for (let n = this.count('warriors') - cap; n > 0; n--) { const o = this.oldest('warriors'); if (!o || !this.dismiss(o.m, 'collapse')) break; } }
  entryOf(m) { return this.list.find((e) => e.m === m && valid(e)) || null; }
  /** Oldest live entry of a kind (Bonewake replaces it at the cap). */
  oldest(kind) { let best = null; for (const e of this.list) if (valid(e) && (!kind || e.kind === kind || (kind === 'warriors' && (e.kind === 'skeleton' || e.kind === 'ashWarrior'))) && (!best || e.born < best.born)) best = e; return best; }

  // ------------------------------------------------------------------------------------------- raise / dismiss
  raise(type, x, z, opts = {}) {
    const P = G.player, M = G.monsters;
    if (!P || !M || !MONSTER_TYPES[type]) return null;

    // Disallow summoning undead minions in Emberwatch sanctuary
    if (isEmberwatchArea()) {
      if (!opts.silent) {
        G.ui?.toast?.(G.t?.('gravecaller.town_forbidden') || 'In der Zuflucht von Hallstein ruhen die Toten. Keine Beschwörung in der Stadt!', 3.0);
      }
      return null;
    }

    const kind = opts.kind || (type === 'golem' ? 'golem' : type === 'skeletonMage' ? 'mage' : type === 'skeletonLegion' ? 'legion' : type === 'ashWarrior' ? 'ashWarrior' : 'skeleton');
    const rot = opts.rot ?? Math.atan2(P.pos.x - x, P.pos.z - z);
    if (!this.count()) this._heading = P.rot;   // first of a new flock: the formation starts behind the hero's facing
    const m = M.spawn(type, x, z, { level: P.level, faction: 'hero', owner: P, ttl: opts.ttl || 0, rot, rise: opts.rise !== false, noLoot: true, silent: true });
    if (!m) return null;
    const e = {
      m, id: m.id, kind, type, perm: !(opts.ttl > 0), born: G.time ? G.time.now : 0,
      scale: opts.scale || 1, lifeMul: opts.lifeMul || 1, dmgMul: opts.dmgMul || 1, slot: { x: m.pos.x, z: m.pos.z },
    };
    if (e.scale !== 1) { m.scale *= e.scale; m.radius *= e.scale; m.mass *= e.scale; }
    m.followPt = e.slot;
    this.list.push(e);
    this._apply(e, true, opts.hpFrac);
    this.stats.raised++;
    this._slotT = 0;
    if (!opts.silent) G.events.emit('minion:raised', { minion: m, kind });
    return m;
  }

  /** Remove one minion (replaced at the cap, dismissed): plays the ally death through the manager. */
  dismiss(m, how = 'collapse') {
    if (!m || !m.alive || !G.monsters) return false;
    m._dismissed = true;
    return G.monsters.kill(m, { style: how, expired: how === 'dissolve', killer: null });
  }

  /** Apply level / gear scaling to an entry (fresh: full life; else keep the life fraction). */
  _apply(e, fresh = false, hpFrac) {
    const m = e.m, P = G.player;
    if (!P || !P.stats) return;
    const T = MINION[e.kind] || MINION.skeleton;
    const s = P.stats;
    const sc = G.combat && G.combat.scaling;
    const solo = (e.kind === 'skeleton' || e.kind === 'ashWarrior') && G.skills?.hasMod(P, 'soloVoice') ? TALENT_PARAMS.soloVoice : null;
    const std = (sc && sc.monsterDmg ? sc.monsterDmg(P.level, 1) : 6 * (1 + 0.13 * (P.level - 1))) * (FEEL_MON.dmgMul || 1);
    const life = Math.max(10, std * T.lifeHits * e.lifeMul * (solo ? 1 + solo.life / 100 : 1) * (1 + (s.minionLifePct || 0) / 100));
    const frac = fresh ? (hpFrac ?? 1) : Math.max(0.01, m.hp / Math.max(1, m.maxHp));
    m.maxHp = Math.round(life);
    m.hp = Math.max(1, Math.round(frac * m.maxHp));
    const avg = G.combat && G.combat.weaponAvg ? G.combat.weaponAvg(P, T.dmgPct) : ((s.dmgMin + s.dmgMax) / 2) * T.dmgPct / 100;
    m.dmg = Math.max(0.5, avg * (s.dmgMult || 1) * e.dmgMul * (solo ? 1 + solo.dmg / 100 : 1));
    m.level = P.level;
  }

  rescale() { for (const e of this.list) if (valid(e)) this._apply(e, false); }

  _onDied(p) {
    const m = p && p.minion;
    if (!m) return;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (e.m === m && (e.id === m.id || !valid(e))) {
        this.list.splice(i, 1);
        m.followPt = null;
        this.stats.died++;
        G.events.emit('minion:lost', { minion: m, kind: e.kind, expired: !!p.expired, dismissed: !!m._dismissed, pos: p.pos || { x: m.pos.x, z: m.pos.z } });
      }
    }
    m._dismissed = false;
  }

  _prune() { for (let i = this.list.length - 1; i >= 0; i--) if (!valid(this.list[i])) { const e = this.list[i]; if (e.m && e.m.followPt === e.slot) e.m.followPt = null; this.list.splice(i, 1); } }

  // ------------------------------------------------------------------------------------------- persistence
  _rec(e) {
    const m = e.m;
    return { type: e.type, kind: e.kind, ttl: e.perm ? 0 : Math.max(0, m.ttl || 0), hpFrac: Math.max(0.05, m.hp / Math.max(1, m.maxHp)), scale: e.scale, lifeMul: e.lifeMul, dmgMul: e.dmgMul };
  }

  _snapshot() {
    this._prune();
    if (!G.character || !this.list.length) {
      if (this._townStashedMinions && this._townStashedMinions.length) {
        this._snap = this._townStashedMinions.slice();
      } else {
        this._snap = this._snap || null;
      }
      return;
    }
    const current = this.list.filter((e) => valid(e) && (e.perm || (e.m.ttl || 0) > 1)).map((e) => this._rec(e));
    this._snap = current.length ? current : (this._townStashedMinions ? this._townStashedMinions.slice() : null);
    for (const e of this.list) if (e.m) e.m.followPt = null;
    this.list.length = 0;       // the manager clears the actors right after area:exit
  }

  /** area:enter: re-raise the snapshot (or the saved roster of a continued character) next to the hero. */
  _restore() {
    const c = G.character, P = G.player;
    if (!c || !P) { this._snap = null; return; }   // (G.state is still 'menu'/'loading' here: the world switches it after area:enter)
    let recs = this._snap || this._townStashedMinions;
    this._snap = null;
    if (this._charId !== c.id) {
      this._charId = c.id;
      this.list.length = 0;
      this._townStashedMinions = null;
      if (!recs && Array.isArray(c.minions)) recs = c.minions;
    }
    if (!recs || !recs.length) return;

    // In Emberwatch (Town), do NOT spawn undead minions! Stash them safely for the wilderness
    if (isEmberwatchArea()) {
      this._townStashedMinions = recs.slice();
      this.list.length = 0;
      return;
    }

    // Outside Emberwatch: clear town stash and re-raise minions
    this._townStashedMinions = null;
    const go = () => {
      if (!G.character || G.character.id !== c.id || isEmberwatchArea()) return;
      recs.forEach((r, i) => {
        if (!MONSTER_TYPES[r.type]) return;
        const a = P.rot + Math.PI + (i - (recs.length - 1) / 2) * 0.55;
        const d = r.kind === 'golem' ? 2.8 : 2.0 + (i % 3) * 0.6;
        let x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d;
        if (G.nav) { const s = G.nav.nearestWalkable(x, z, 0.45, 6); if (s) { x = s.x; z = s.z; } }
        this.raise(r.type, x, z, { kind: r.kind, ttl: r.ttl, scale: r.scale, lifeMul: r.lifeMul, dmgMul: r.dmgMul, hpFrac: r.hpFrac, silent: true });
        G.fx?.burst('grave_wisp', x, 0.5, z, { count: 8, light: false });
      });
    };
    if (G.monsters && G.monsters.later) G.monsters.later(0.05, go); else go();
  }

  /** Hero respawned at a checkpoint: the dead walk with him. */
  _gather() {
    const P = G.player;
    this.list.forEach((e, i) => {
      if (!valid(e)) return;
      const a = (i / Math.max(1, this.list.length)) * TAU;
      let x = P.pos.x + Math.sin(a) * 2.4, z = P.pos.z + Math.cos(a) * 2.4;
      if (G.nav) { const s = G.nav.nearestWalkable(x, z, e.m.radius, 6); if (s) { x = s.x; z = s.z; } }
      e.m.pos.x = x; e.m.pos.z = z; e.m.vel.set(0, 0, 0); e.m.target = null;
      G.fx?.burst('grave_wisp', x, 0.8, z, { count: 8, light: false });
    });
  }

  clear() {
    for (const e of this.list) if (e.m) e.m.followPt = null;
    this.list.length = 0;
    this._snap = null;
    this._townStashedMinions = null;
    this._charId = null;
  }

  // ------------------------------------------------------------------------------------------- frame
  /** Formation points around the hero, from his smoothed travel heading (not his facing — he turns to cast). */
  _formation(dt) {
    const P = G.player;
    const sp = Math.hypot(P.vel ? P.vel.x : 0, P.vel ? P.vel.z : 0);
    if (sp > 0.8) {
      const h = Math.atan2(P.vel.x, P.vel.z);
      let d = h - this._heading;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      // a sharp reversal snaps the formation behind at once (a lagging heading would park slots in the hero's path)
      if (Math.abs(d) > 1.9) this._heading = h;
      else this._heading += d * Math.min(1, dt * 4);
    }
    const back = this._heading + Math.PI;
    const golems = [], warriors = [], mages = [], legion = [];
    for (const e of this.list) {
      if (!valid(e)) continue;
      (e.kind === 'golem' ? golems : e.kind === 'mage' ? mages : e.kind === 'legion' ? legion : warriors).push(e);
    }
    const put = (e, a, r) => {
      let x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r;
      if (G.nav && !G.nav.isWalkable(x, z, Math.min(0.6, e.m.radius))) {
        const s = G.nav.nearestWalkable(x, z, Math.min(0.6, e.m.radius), 3);
        if (s) { x = s.x; z = s.z; } else { x = P.pos.x; z = P.pos.z; }
      }
      e.slot.x = x; e.slot.z = z;
      e.m.followPt = e.slot;
    };
    golems.forEach((e, i) => put(e, back + (i - (golems.length - 1) / 2) * 0.75, 2.9 + (e.scale < 1 ? 0 : 0.2)));
    // warriors: an arc of up to 5 behind-left/right at 2.2 m, the rest in a second arc at 3.4 m
    warriors.forEach((e, i) => {
      const row = i < 5 ? 0 : 1, k = row ? i - 5 : i, n = row ? warriors.length - 5 : Math.min(5, warriors.length);
      const spread = row ? 0.5 : 0.62;
      put(e, back + (k - (n - 1) / 2) * spread + (row ? 0.25 : 0), row ? 3.5 : 2.3);
    });
    mages.forEach((e, i) => put(e, back + (i - (mages.length - 1) / 2) * 0.42, 4.4));
    legion.forEach((e, i) => put(e, this._heading + (i / Math.max(1, legion.length)) * TAU + 0.3, 3.2 + (i % 2) * 1.1));
  }

  /**
   * Path-clear rule: an idle minion standing in front of the walking hero (within his next ~2 m, close to his line)
   * steps aside, perpendicular to his travel direction — the hero never has to walk around his own army.
   */
  _clearPath(dt) {
    const P = G.player;
    const vx = P.vel ? P.vel.x : 0, vz = P.vel ? P.vel.z : 0;
    const sp = Math.hypot(vx, vz);
    if (sp < 0.8 || P.rolling) return;
    const dx = vx / sp, dz = vz / sp;
    for (const e of this.list) {
      if (!valid(e)) continue;
      const m = e.m;
      if (m.state === 'attack' || m.state === 'rise') continue;
      const rx = m.pos.x - P.pos.x, rz = m.pos.z - P.pos.z;
      const along = rx * dx + rz * dz;
      if (along < -0.2 || along > 2.4) continue;
      const lat = rx * -dz + rz * dx;                    // signed distance from the hero's line (left +)
      const need = P.radius + m.radius + 0.25;
      if (Math.abs(lat) >= need) continue;
      const side = lat >= 0 ? 1 : -1;
      const step = Math.min(need - Math.abs(lat), Math.max(sp, 4) * 1.4 * dt);
      const mx = -dz * side * step, mz = dx * side * step;
      if (G.nav) { G.nav.slide(m.pos.x, m.pos.z, mx, mz, Math.min(0.6, m.radius), _slide); m.pos.x = _slide.x; m.pos.z = _slide.z; }
      else { m.pos.x += mx; m.pos.z += mz; }
      this.stats.sidesteps++;
    }
  }

  _updateFx(dt) {
    if (!this.list.length) return;
    this._fxT = (this._fxT || 0) + dt;
    if (this._fxT < 0.08) return;
    this._fxT = 0;

    for (const e of this.list) {
      if (!valid(e) || (e.kind !== 'ashWarrior' && e.type !== 'ashWarrior')) continue;
      const m = e.m;
      if (!m._visible) continue;
      // Gently rising smoke wisps from charred ribs and shoulders
      if (Math.random() < 0.65) {
        G.fx?.burst?.('smoke', m.pos.x + (Math.random() - 0.5) * 0.35, 0.75 + Math.random() * 0.45, m.pos.z + (Math.random() - 0.5) * 0.35, {
          count: 1, scale: 0.38 + Math.random() * 0.2, speed: 0.25,
        });
      }
      // Floating sparks and hot embers escaping the skull and ribcage
      if (Math.random() < 0.55) {
        G.fx?.burst?.('ember', m.pos.x + (Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.5, m.pos.z + (Math.random() - 0.5) * 0.3, {
          count: 1, scale: 0.45, speed: 0.55, light: false,
        });
      }
      // Flame flare when attacking
      if (m.state === 'attack' && Math.random() < 0.4) {
        G.fx?.burst?.('fire', m.pos.x, 0.8, m.pos.z, { count: 2, scale: 0.4, light: false });
      }
    }
  }

  update(dt) {
    if (!(dt > 0) || !G.player || G.state === 'menu') return;
    // In Emberwatch sanctuary: keep undead stored and hidden
    if (isEmberwatchArea()) {
      if (this.list.length > 0) {
        this._townStashedMinions = this.list.filter((e) => valid(e) && (e.perm || (e.m.ttl || 0) > 1)).map((e) => this._rec(e));
        for (const e of this.list) {
          if (valid(e)) {
            e.m._dismissed = true;
            G.monsters?.kill(e.m, { style: 'dissolve', expired: true, killer: null });
          }
        }
        this.list.length = 0;
      }
      return;
    }
    this._prune();
    if (!this.list.length) return;
    this._formation(dt);
    this._clearPath(dt);
    this._updateFx(dt);
  }
}

/** Install G.minions (called by installGravecaller). */
export function installMinions(loop = G.loop) {
  if (G.minions instanceof MinionSystem) return G.minions;
  const s = new MinionSystem();
  s.init(loop);
  return s;
}
