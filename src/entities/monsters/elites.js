// Elites (Brief #60, #61; DESIGN §6): champion packs (3–5 blue champions sharing 2 affixes) and rare elites
// (1 yellow rare with 3–4 affixes + 4–8 minions). Every affix is real behaviour:
//   fast         +45 % move speed, faster attacks / shorter cooldowns, haste dust.
//   vampiric     heals from the direct hits it lands (red life tendril; ≤ 0.8× damage, ≤ 2 % max life / s, no DoT / ground).
//   frozenAura   chills heroes within 4 m (frost motes + aura ring); every ~7 s a telegraphed freeze pulse.
//   moltenTrail  leaves burning ground patches while it moves (G.combat.groundEffects).
//   teleporting  blinks next to the target (or away when hurt and pressed) with a warp burst.
//   shielding    periodic 3 s invulnerable bubble.
//   multiplying  splits off copies when it loses health (and on a timer), capped per elite and globally.
// Nameplate data lives on the actor: m.elite = {rank, name, affixes (ids), affixNames, color}, m.displayName.
import { G } from '../../core/G.js';
import { Rng } from '../../core/rng.js';
import { CB } from './combatBridge.js';
import { eliteName, eliteShortName } from '../../data/eliteNames.js';
import { AREA_VARIANTS, FAMILIES, MONSTER_TYPES } from './types.js';

export const AFFIXES = {
  fast: { name: 'Fast', sound: 'affix_haste' },
  vampiric: { name: 'Vampiric', sound: 'affix_drain' },
  frozenAura: { name: 'Frozen Aura', sound: 'affix_frost_pulse' },
  moltenTrail: { name: 'Molten Trail', sound: 'affix_molten' },
  teleporting: { name: 'Teleporting', sound: 'affix_teleport' },
  shielding: { name: 'Shielding', sound: 'affix_shield' },
  multiplying: { name: 'Multiplying', sound: 'affix_multiply' },
};
export const AFFIX_IDS = Object.keys(AFFIXES);

/** Rank multipliers + look (contract: champion hp×4 dmg×1.5, rare hp×7 dmg×1.8, miniboss hp×25 dmg×2). */
export const RANKS = {
  normal: { hp: 1, dmg: 1, scale: 1, tint: [1, 1, 1], fx: [0, 0, 0] },
  champion: { hp: 4, dmg: 1.5, scale: 1.12, tint: [0.62, 0.8, 1.55], fx: [0.0, 0.035, 0.13], color: '#6f8dff' },
  rare: { hp: 7, dmg: 1.8, scale: 1.24, tint: [1.5, 1.28, 0.5], fx: [0.11, 0.08, 0.0], color: '#ffd54a' },
  miniboss: { hp: 25, dmg: 2, scale: 1, tint: [1, 1, 1], fx: [0.02, 0.01, 0], color: '#ff8a2a' },
};

const ELITE_FAMILIES = ['ghouls', 'knights', 'skeletons', 'wardens', 'imps'];
/** Vampiric drain: share of damage dealt healed, from a bank refilling perSec × max life / s (cap bank × max life). */
export const VAMPIRIC = { share: 0.8, perSec: 0.012, bank: 0.05 };   // pass 4: bank refill 2 → 1.2 %/s (found-gear elites: a melee hero who must stand in reach was out-healed)
const MAX_CLONES_PER = { champion: 3, rare: 6 };
const MAX_CLONES = 30;
const TAU = Math.PI * 2;
const _hits = [];

export class Elites {
  constructor(M) { this.M = M; this.clones = 0; }

  /** Pick n distinct affixes (deterministic with rng). */
  rollAffixes(rng, n, exclude = []) {
    const pool = AFFIX_IDS.filter((a) => !exclude.includes(a));
    rng.shuffle(pool);
    return pool.slice(0, n);
  }

  /** Turn a freshly spawned actor into an elite of `rank` with `affixes`. */
  makeElite(m, rank, affixes, name) {
    const R = RANKS[rank] || RANKS.champion;
    m.rank = rank;
    m.elite = {
      rank, name: name || m.def.name, affixes: affixes.slice(), color: R.color,
      affixNames: affixes.map((a) => AFFIXES[a] ? AFFIXES[a].name : a),
    };
    m.displayName = m.elite.name;
    m.aff = {};
    for (const a of affixes) m.aff[a] = { t: a === 'moltenTrail' ? 0 : 1 + Math.random() * 3 };
    if (m.aff.fast) { m.hasteMul = 1.45; m.atkRate *= 1.3; m.cdMul = 0.7; }
    if (m.aff.multiplying) m.aff.multiplying.lost = 0;
  }

  /** Spawn an elite pack. opts: {rank, family, type, level, affixes, name, packId, rng, count, minions}. */
  spawnPack(x, z, opts = {}) {
    const M = this.M;
    const rng = opts.rng || new Rng(`elite:${x.toFixed(1)}:${z.toFixed(1)}:${Math.random()}`);
    const rank = opts.rank === 'rare' ? 'rare' : 'champion';
    const area = (G.world && G.world.id) || 'greyfields';
    const fam = opts.family || rng.pick(ELITE_FAMILIES);
    const typeId = opts.type || (AREA_VARIANTS[area] && AREA_VARIANTS[area][fam]) || (FAMILIES[fam] || ['ghoul'])[0];
    const packId = opts.packId || `elite${M._packSeq++}`;
    const level = opts.level ?? M.areaLevel;
    const out = [];
    if (rank === 'champion') {
      const affixes = opts.affixes || this.rollAffixes(rng, 2);
      const n = opts.count || rng.int(3, 5);
      const pts = M.blobPoints(x, z, n, MONSTER_TYPES[typeId].radius * 1.3, rng);
      for (const p of pts) {
        const m = M.spawn(typeId, p.x, p.z, { level, rank: 'champion', affixes, packId, aggro: opts.aggro, rot: opts.rot });
        if (m) out.push(m);
      }
    } else {
      const affixes = opts.affixes || this.rollAffixes(rng, rng.int(3, 4));
      const name = opts.name || eliteName(rng);
      const boss = M.spawn(typeId, x, z, { level, rank: 'rare', affixes, name, packId, aggro: opts.aggro, rot: opts.rot });
      if (boss) out.push(boss);
      const nMin = opts.minions ?? rng.int(4, 8);
      const minionType = opts.minionType || typeId;
      const pts = M.blobPoints(x, z, nMin + 1, MONSTER_TYPES[minionType].radius * 1.4, rng).slice(1);
      const short = eliteShortName(name);
      for (const p of pts) {
        const m = M.spawn(minionType, p.x, p.z, { level, packId, aggro: opts.aggro, rot: opts.rot });
        if (m) { m.minionOf = boss; m.displayName = `${short}'s Thrall`; out.push(m); }
      }
    }
    return out;
  }

  /** Per-frame affix behaviour of one live elite. */
  update(m, dt) {
    const A = m.aff;
    if (!A) return;
    const M = this.M;
    const aggro = m.aggro && m.target && m.target.alive;
    const vis = m._visible;
    const x = m.pos.x, z = m.pos.z;
    // rank shimmer so elites read at a glance even in a crowd
    m.auraT = (m.auraT || 0) - dt;
    if (vis && m.auraT <= 0) {
      m.auraT = 0.35 + Math.random() * 0.2;
      G.fx.burst(m.rank === 'rare' ? 'gold' : 'portal', x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * (m.height || 1.5), z + (Math.random() - 0.5) * 0.6,
        { count: 1, scale: 0.8, speed: 0.3, light: false });
    }
    for (const id in A) {
      const st = A[id];
      st.t -= dt;
      switch (id) {
        case 'fast':
          if (aggro && !st.announced) { st.announced = true; G.audio.play('affix_haste', { x, z }); }
          if (vis && m.moveSpeed > 2 && st.t <= 0) { st.t = 0.12; G.fx.burst('dust', x, 0.05, z, { count: 1, scale: 0.7, speed: 0.4, light: false }); }
          break;
        case 'frozenAura': {
          if (vis && Math.random() < dt * 10) {
            const a = Math.random() * TAU, r = 0.6 + Math.random() * 3.4;
            G.fx.burst('frost', x + Math.sin(a) * r, 0.2 + Math.random() * 0.8, z + Math.cos(a) * r, { count: 1, scale: 0.7, speed: 0.2, light: false });
          }
          st.ring = (st.ring || 0) - dt;
          if (vis && st.ring <= 0) { st.ring = 1.6; G.fx.ring(x, z, 0x8fd0ff, 4, 1.6, { startRadius: 3.7, thickness: 0.08, intensity: 0.9 }); }
          st.chill = (st.chill || 0) - dt;
          if (st.chill <= 0) {
            st.chill = 0.5;
            G.spatial.queryCircle(x, z, 4, m.faction === 'enemy' ? 'hero' : 'enemy', _hits);
            for (const h of _hits) CB.status.apply(h, { chill: { pct: 22, dur: 1 } }, m);
          }
          // pack-mates sharing the affix take turns (one pulse per pack every ~2.5 s at most)
          const pk = m.pack;
          const now = G.time ? G.time.now : 0;
          if (aggro && st.t <= 0 && Math.hypot(m.target.pos.x - x, m.target.pos.z - z) < 9 && m.state !== 'attack' && (!pk || !(pk.pulseAt > now))) {
            st.t = 6 + Math.random() * 2.5;
            if (pk) pk.pulseAt = now + 2.5;
            const r = 4.6 * (m.scale || 1);
            G.audio.play('affix_frost_pulse', { x, z, vol: 0.7 });
            CB.telegraph({
              shape: 'circle', x, z, r, delay: 1.35, faction: 'hero', targetFaction: 'hero', source: m, color: 0x6ab8ff,
              hit: { source: m, amount: m.dmg * 0.55, element: 'frost', status: { freeze: { dur: 1.1 } }, skillId: 'affix_frozenAura' },
              onResolve: () => {
                G.fx.burst('frost', x, 0.6, z, { count: 18, speed: 2.2, scale: 1.1, light: false });
                G.fx.burst('ice_shatter', x, 0.4, z, { count: 12 });
                G.fx.ring(x, z, 0xbfe6ff, r, 0.4, { thickness: 0.3, intensity: 1.8 });
                G.fx.decal('frost', x, z, { size: r * 1.5 });
                G.audio.play('status_freeze', { x, z, vol: 0.8 });
              },
            });
          }
          break;
        }
        case 'moltenTrail': {
          if (vis && Math.random() < dt * 6) G.fx.burst('ember', x, 0.5, z, { count: 1, speed: 0.6, light: false });
          // a patch every 0.55 s while it moves, every ~2 s while it stands and fights (its feet keep burning)
          if (aggro && st.t <= 0) {
            st.t = m.moveSpeed > 0.6 ? 0.55 : 2.1;
            CB.ground({ x, z, r: 1.15 * (m.scale || 1), dur: 4.5, faction: 'hero', tick: 0.5, visual: 'fire',
              hit: { source: m, amount: m.dmg * 0.22, element: 'fire', status: { burn: { dps: m.dmg * 0.1, dur: 2 } }, skillId: 'affix_moltenTrail' } });
            st.snd = (st.snd || 0) - st.t;
            if (st.snd <= 0) { st.snd = 3; G.audio.play('affix_molten', { x, z, vol: 0.5 }); }
          }
          break;
        }
        case 'teleporting': {
          if (!aggro || st.t > 0 || m.state === 'attack' || m.burrow) break;
          const t = m.target;
          const d = Math.hypot(t.pos.x - x, t.pos.z - z);
          let to = null;
          if (d > 6) {
            const a = Math.atan2(x - t.pos.x, z - t.pos.z) + (Math.random() - 0.5) * 2.2;
            to = { x: t.pos.x + Math.sin(a) * (t.radius + m.radius + 1.2), z: t.pos.z + Math.cos(a) * (t.radius + m.radius + 1.2) };
          } else if (m.hp < m.maxHp * 0.6 && Math.random() < 0.5) {
            const a = Math.atan2(x - t.pos.x, z - t.pos.z) + (Math.random() - 0.5);
            to = { x: t.pos.x + Math.sin(a) * 9, z: t.pos.z + Math.cos(a) * 9 };
          }
          st.t = 4 + Math.random() * 3;
          if (!to) break;
          const spot = G.nav ? G.nav.nearestWalkable(to.x, to.z, m.radius, 3) : to;
          if (!spot) break;
          this.blink(m, spot.x, spot.z);
          break;
        }
        case 'shielding': {
          if (st.on > 0) {
            st.on -= dt;
            m.shieldT = st.on;
            if (st.on <= 0) { m.invulnerable = false; m.shieldT = 0; G.fx.burst('portal', x, 1, z, { count: 12, light: false }); }
          } else if (aggro && st.t <= 0) {
            st.t = 8 + Math.random() * 3;
            st.on = 3;
            m.shieldT = 3;
            m.invulnerable = true;
            G.audio.play('affix_shield', { x, z });
            G.fx.burst('portal', x, 1, z, { count: 18 });
          }
          break;
        }
        case 'multiplying': {
          if (aggro && st.t <= 0 && (st.copies || 0) === 0) { st.t = 9 + Math.random() * 4; this.split(m, 1); }
          break;
        }
        default: break;
      }
    }
  }

  /** Teleport with a warp burst at both ends. */
  blink(m, x, z) {
    G.fx.burst('portal', m.pos.x, 1, m.pos.z, { count: 22 });
    G.fx.burst('shadow', m.pos.x, 1, m.pos.z, { count: 12, light: false });
    G.fx.ring(m.pos.x, m.pos.z, 0x9a80ff, 1.8, 0.3, { thickness: 0.3 });
    m.pos.x = x; m.pos.z = z;
    m.vel.set(0, 0, 0);
    if (m.target) m.rot = Math.atan2(m.target.pos.x - x, m.target.pos.z - z);
    G.fx.burst('portal', x, 1, z, { count: 22 });
    G.fx.ring(x, z, 0x9a80ff, 1.8, 0.3, { thickness: 0.3, startRadius: 1.6 });
    G.audio.play('affix_teleport', { x, z });
    m.globalCd = Math.max(m.globalCd, 0.35);
  }

  /** Split off n copies (multiplying). */
  split(m, n) {
    const st = m.aff && m.aff.multiplying;
    if (!st) return;
    const M = this.M;
    for (let i = 0; i < n; i++) {
      if ((st.copies || 0) >= (MAX_CLONES_PER[m.rank] || 3) || this.clones >= MAX_CLONES) return;
      const a = Math.random() * TAU;
      const x = m.pos.x + Math.sin(a) * 1.4, z = m.pos.z + Math.cos(a) * 1.4;
      const c = M.spawn(m.type, x, z, { level: m.level, packId: m.packId, aggro: true, silent: true, clone: true, noLoot: true, xpMul: 0.2, hpMul: 0.35 });
      if (!c) return;
      c.cloneOf = m;
      c.displayName = `${m.displayName || m.def.name} (copy)`;
      st.copies = (st.copies || 0) + 1;
      this.clones++;
      c.kb = { vx: Math.sin(a) * 6, vz: Math.cos(a) * 6 };
      G.fx.burst('blood', x, 1, z, { count: 12 });
      G.fx.burst('poison', x, 1, z, { count: 8, light: false });
    }
    G.audio.play('affix_multiply', { x: m.pos.x, z: m.pos.z });
  }

  /** A clone died: free its slot in the caps. */
  cloneDied(c) {
    this.clones = Math.max(0, this.clones - 1);
    const st = c.cloneOf && c.cloneOf.aff && c.cloneOf.aff.multiplying;
    if (st) st.copies = Math.max(0, (st.copies || 0) - 1);
  }

  /** Elite m dealt `amount` damage to `target` (vampiric). */
  onDealt(m, target, amount) {
    if (!m || !m.aff || !m.alive || !target) return;
    if (m.aff.vampiric && amount > 0) {
      // drain = VAMPIRIC.share of the damage landed, paid from a bank that refills at VAMPIRIC.perSec of max life per
      // second (cap VAMPIRIC.bank): a Fast / Molten-Trail vampire used to out-heal the hero's whole damage output
      const st = m.aff.vampiric;
      const now = G.time ? G.time.now : 0;
      const cap = m.maxHp * VAMPIRIC.bank;
      st.bank = Math.min(cap, (st.bank ?? cap) + Math.max(0, now - (st.bankT ?? now)) * m.maxHp * VAMPIRIC.perSec);
      st.bankT = now;
      const heal = Math.min(amount * VAMPIRIC.share, st.bank, m.maxHp - m.hp);
      if (!(heal >= 0.5)) return;
      st.bank -= heal;
      CB.heal(m, heal, { source: m });
      if (now - (m.aff.vampiric.fxAt || -9) > 0.25) {
        m.aff.vampiric.fxAt = now;
        const tx = target.pos.x, tz = target.pos.z;
        if (typeof G.fx.bolt === 'function') G.fx.bolt(tx, 1.1, tz, m.pos.x, 1.3 * (m.scale || 1), m.pos.z, { color: 0xff1a2a, width: 0.14, branches: 1, dur: 0.4 });
        G.fx.trail('blood', tx, 1.1, tz, m.pos.x, 1.3, m.pos.z, { spacing: 0.35, count: 2, speed: 0.2 });
        G.fx.burst('heal', m.pos.x, 1.2, m.pos.z, { count: 6, color: 0xff3040, light: false });
        G.audio.play('affix_drain', { x: m.pos.x, z: m.pos.z });
      }
    }
  }

  /** Elite m took `amount` damage (multiplying thresholds). */
  onDamaged(m, amount) {
    const st = m.aff && m.aff.multiplying;
    if (!st || !m.alive) return;
    st.lost = (st.lost || 0) + amount;
    const step = m.maxHp * 0.22;
    while (st.lost >= step) { st.lost -= step; this.split(m, 1 + (Math.random() < 0.35 ? 1 : 0)); }
  }

  reset() { this.clones = 0; }
}
