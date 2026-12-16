// G.monsters — MonsterManager (docs/contracts/pass2.md, ARCHITECTURE §7). Live enemies AND allied minions,
// pooled actors, packs + aggro, slot assignment for swarms, death styles, corpses, instanced rendering.
//
//   list, corpses, types
//   spawn(typeId, x, z, opts)        opts {level, rank, affixes, name, packId, faction, owner, ttl, aggro, emerge, rot,
//                                         noLoot, clone, hpMul, xpMul, summoner}
//   spawnPack(typeId|'mixed', x, z, count, opts)   blob placement on walkable cells; opts.mix [{type, n}]
//   spawnElitePack(x, z, {rank, family, type, level, affixes, name})
//   kill(m, info)  info {killer, element, overkill, frozen, skillId, style}
//       → death style: frozen → shatter · fire → burn to ash · overkill ≥ maxHp / explosive / 'explode' → physics
//         explode (rig parts fly) · otherwise corpse (Death clip, ~25 s, sinks). Emits 'monster:killed' (enemies) or
//         'minion:died' (allies).
//   knockback(m, dirX, dirZ, metres)  (mass-scaled slide with friction, stops at walls, staggers)
//   nearestCorpses(x, z, r, n), consumeCorpse(c), count(faction?), clear(), update(dt)
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { Rng } from '../../core/rng.js';
import { MONSTER_TYPES, RIG_IDS, monsterSound } from './types.js';
import { MonsterRenderer } from './render.js';
import { updateMonster, assignSlots, play, cancelAttack, advanceAnim, angleDelta, ATK_STATS, LEASH } from './ai.js';
import { Elites, RANKS } from './elites.js';
import { CB } from './combatBridge.js';
import { installSpawns } from '../../world/spawns.js';
import { installMonsterDebug } from './debug.js';
import { getDifficulty } from '../../data/difficulty.js';
import { baseMonsterXp, RANK_XP } from '../../data/progression.js';
import { deathSoundFor } from '../../audio/hooks.js';
import { KILLS, MONSTERS as FEEL_MON } from '../../game/feel.js';

const CORPSE_TIME = 25;
const CORPSE_SINK = 2.5;
const MAX_CORPSES = 320;
const KB_FRICTION = 26;
const FULL_RANGE2 = 55 * 55;      // beyond this (and not aggro) actors only tick timers
const EXPLOSIVE = new Set(['carrionBlast', 'emberComet', 'skyfall', 'anvilDrop', 'heavensBreak', 'bulwarkRush', 'earthsplitter', 'killExplode', 'explode']);
const TAU = Math.PI * 2;
const _q = [];
/** Hit-flash emissive: base strength (one body) and crowd scaling k = clamp(crowd / sqrt(n), minK, 1). */
const FLASH = { base: 0.52, crowd: 1.5, minK: 0.22, emissive: 0.5, albedo: 1.5, repeatWin: 0.45, repeatK: 0.6, repeatMin: 0.35 };
const flashOf = (m) => Math.max(m._flashT > 0 ? Math.min(1, m._flashT / (m.flashDur || 0.12)) : 0, Math.min(1, m.hitFlash || 0));
const _slideD = { x: 0, z: 0, blocked: false };
const _qb = [];
/** Body mass of the hero against monster masses (ghoul 1, knight 4, burrower 6) when he walks into them. */
const HERO_MASS = 2.2;
/** Flung rig parts: × the body's albedo (dead, blood-dulled; see _partColor). */
const PART_DULL = 0.68;

/** Fallback level scaling (combat's src/combat/scaling.js wins when exposed as G.combat.scaling). */
function levelCurve(L) { const l = Math.max(1, L) - 1; return 1 + 0.12 * l + 0.0025 * l * l; }
function localHp(level, hpMul, diff) { return 15 * levelCurve(level) * hpMul * (diff.hpMult || 1); }
function localDmg(level, dmgMul, diff) { return 4 * levelCurve(level) * dmgMul * (diff.dmgMult || 1); }

const DEATH_FX = {
  blood: (x, z) => { G.fx.burst('blood', x, 0.9, z, { count: 14 }); G.fx.decal('blood', x, z, { size: 1.6 }); },
  bone: (x, z) => { G.fx.burst('bone', x, 0.9, z, { count: 12 }); G.fx.debris('bone', x, 0.8, z, { count: 5, strength: 3 }); },
  water: (x, z) => { G.fx.burst('water', x, 0.6, z, { count: 18 }); G.fx.decal('water', x, z, { size: 1.8 }); },
  metal: (x, z) => { G.fx.burst('sparks', x, 0.9, z, { count: 10, light: false }); G.fx.burst('blood', x, 0.9, z, { count: 6 }); G.fx.decal('blood', x, z, { size: 1.3 }); },
  ember: (x, z) => { G.fx.burst('ember', x, 0.9, z, { count: 14 }); G.fx.burst('ash', x, 0.6, z, { count: 8 }); },
  molten: (x, z) => { G.fx.burst('ember', x, 0.9, z, { count: 16 }); G.fx.burst('fire', x, 0.4, z, { count: 10 }); G.fx.decal('scorch', x, z, { size: 2 }); },
  poison: (x, z) => { G.fx.burst('poison', x, 0.8, z, { count: 18 }); G.fx.decal('poison', x, z, { size: 2.4 }); },
  stone: (x, z) => { G.fx.burst('dust', x, 0.6, z, { count: 18 }); G.fx.debris('stone', x, 1, z, { count: 8, strength: 3 }); },
  dust: (x, z) => { G.fx.burst('dust', x, 0.4, z, { count: 12 }); },
};

/**
 * Revier-Radius eines Gegners in Metern (0 = verfolgt unbegrenzt). Wer in der Welt steht, bleibt in seinem Revier; was für
 * einen Kampf gerufen wurde (Hinterhalt, Auftrag, Krise, Riss, Endgegner, Bosswache), folgt dem Helden weiter überallhin.
 */
function leashFor(m, def, opts) {
  if (m.faction !== 'enemy' || opts.noLeash || opts.aggro || opts.emerge || opts.clone || opts.summoner || opts.owner) return 0;
  if (G.world?.id === 'rift' || def.ai === 'burrower' || m.rank === 'boss' || m.rank === 'guardian') return 0;
  return Math.max(LEASH.min, (def.aggroRange || 16) * LEASH.perAggro) * (m.rank && m.rank !== 'normal' ? LEASH.elite : 1);
}
/** Wieder nah genug am Revier, um auf den Helden zu reagieren? */
function backInTerritory(m) { return !m.home || Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z) < m.leashR * 0.4; }

export class MonsterManager {
  constructor() {
    this.list = [];
    this.corpses = [];
    this.dying = [];
    this.types = MONSTER_TYPES;
    this.renderer = new MonsterRenderer();
    this.elites = new Elites(this);
    this.pool = [];
    this.packs = new Map();
    this.timers = [];
    this.slotPrev = new Map();
    this._slotT = 0;
    this._id = 1;
    this._packSeq = 1;
    this.areaId = null;
    this.areaLevel = 1;
    this.ready = Promise.resolve();
    this.stats = { aiMs: 0, renderMs: 0, totalMs: 0, live: 0, drawn: 0, corpses: 0, dying: 0, full: 0 };
    this.spawnsEnabled = true;
    this.peaceful = false;      // debug: no proximity aggro (photo / gallery shots)
    this.flashCfg = FLASH;      // hit-flash tuning (tests / look-dev)
    this.atkStats = ATK_STATS;  // attack outcomes per type:attack {start, hit, miss, cancel} (tuning probes)
  }

  init() {
    this.renderer.init();
    this.spawnsEnabled = !(G.params && (G.params.get('nomonsters') === '1' || G.params.get('spawns') === '0'));
    // load + bake every regular rig in the background, then compile their shaders
    this.ready = Promise.all(RIG_IDS.map((id) => this.renderer.load(id))).then(() => this.renderer.warmup()).catch((e) => console.warn('[monsters] rig preload', e));
    CB.hooks = { pre: (m, hit) => this.preHit(m, hit) };
    // reactions to every hit (G.combat or the fallback both emit actor:damaged): aggro, flinch, flee, block sparks,
    // multiplying splits, vampiric heals
    G.events.on('actor:damaged', (p) => this.onDamaged(p));
    // enrich the kill event (combat emits it for its own kills) with the monster fields loot / quests want
    G.events.on('monster:killed', (p) => {
      const m = p && p.monster;
      if (!m || !m._mon || p.style !== undefined) return;
      Object.assign(p, { style: m.deathStyle, xp: m.xp, rank: m.rank, level: m.level, type: m.type, elite: m.elite, packId: m.packId,
        noLoot: m.noLoot, suicide: false, firstHorde: m._packTag === 'firstHorde' });
    });
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') this.clear(); });
    installSpawns(this);
    installMonsterDebug(this);
  }

  // ------------------------------------------------------------------------------------------- combat hooks
  /**
   * Before damage, fallback path only (no G.combat): shield bubble immunity and the shield-bearer frontal block.
   * With G.combat the same rules come from the actor fields it reads: invulnerable (bubble) and frontBlock (0.9).
   */
  preHit(m, hit) {
    if (!m.alive) return null;
    if (m.shieldT > 0) {
      if (!hit.isDot && Math.random() < 0.5) G.fx.burst('portal', m.pos.x, 1.1 * (m.scale || 1), m.pos.z, { count: 4, light: false });
      return 'immune';
    }
    const blk = m.def.block;
    if (blk && !hit.isDot && !CB.status.has(m, 'stun') && !CB.status.has(m, 'freeze')) {
      const o = hit.origin || (hit.source && hit.source.pos);
      if (o && Math.hypot(o.x - m.pos.x, o.z - m.pos.z) > 0.05) {
        const yaw = Math.atan2(o.x - m.pos.x, o.z - m.pos.z);
        if (Math.abs(angleDelta(m.rot, yaw)) <= blk.arc) {
          hit.amount = (hit.amount || 0) * (1 - blk.reduction);
          hit.knockback = (hit.knockback || 0) * 0.2;
          hit.stagger = 0;
          hit.blocked = true;
        }
      }
    }
    return null;
  }

  /** actor:damaged → aggro, block sparks, flinch on heavy hits, casters flee, multiplying, vampiric. */
  onDamaged(p) {
    if (!p) return;
    const src = p.source;
    // vampiric elites heal from the direct hits they land (not from burn / Molten Trail ground ticks)
    if (src && src._mon && src.aff && src.aff.vampiric && p.amount > 0 && !p.isDot && p.target && p.target.faction !== src.faction) this.elites.onDealt(src, p.target, p.amount);
    const m = p.target;
    if (!m || !m._mon) return;
    const amount = p.amount > 0 ? p.amount : 0;
    if (!amount && !p.blocked) return;
    if (m.faction === 'enemy') {
      m.hitAt = G.time ? G.time.now : 0;
      this.aggroPack(m, src);
      if (src && src !== G.player && src.faction === 'hero' && src.alive && Math.random() < 0.5) { m.target = src; m.thinkT = 1.5; }
    }
    if (!m.alive || p.killed || p.isDot) return;
    if (p.blocked && m.def.block) {
      const o = src && src.pos ? src.pos : G.player.pos;
      const yaw = Math.atan2(o.x - m.pos.x, o.z - m.pos.z);
      const fx = m.pos.x + Math.sin(m.rot) * 0.75, fz = m.pos.z + Math.cos(m.rot) * 0.75;
      G.fx.burst('sparks', fx, 1.15, fz, { count: 16, dir: { x: Math.sin(yaw), y: 0.4, z: Math.cos(yaw) } });
      G.audio.play('hit_block', { x: fx, z: fz });
      if (!CB.combat) monsterSound(G, m.def, 'block', fx, fz);
      m.blockFlashT = 0.35;
      if (m.state !== 'attack') play(m, 'Block', { fade: 0.06, restart: m.anim.clip !== 'Block' });
      return;
    }
    // flinch on big hits — a chance, not a certainty: an AoE that flinched every body would leave hordes harmless
    if (!m.def.ccImmune && amount > m.maxHp * 0.3 && Math.random() < (FEEL_MON.flinchChance ?? 1)) this.stagger(m, 0.16);
    if (m.def.flee && m.fleeCd <= 0 && m.faction === 'enemy') {
      m.fleeT = m.def.flee.dur; m.fleeCd = m.def.flee.cooldown;
      m.fleeFrom = (src && src.pos) ? src : G.player;
      cancelAttack(m);
      monsterSound(G, m.def, 'flee', m.pos.x, m.pos.z);
    }
    if (amount) this.elites.onDamaged(m, amount);
  }

  /** Hit-stun: interrupts a wind-up (not the recovery after the impact). */
  stagger(m, s) {
    if (!m.alive || m.def.ccImmune || s <= 0.02) return;
    if (m.burrow && m.burrow.phase !== 'up') return;
    if (m.state === 'attack' && m.attackDone) return;
    if (m.state === 'attack') cancelAttack(m);
    m.staggerT = Math.max(m.staggerT, Math.min(0.8, s));
    const rig = this.renderer.rig(m.rig);
    if (rig && rig.has('Hit')) play(m, 'Hit', { fade: 0.05, restart: true });
  }

  // ------------------------------------------------------------------------------------------- spawning
  _acquire() {
    const m = this.pool.pop() || this._newActor();
    m.id = this._id++;
    return m;
  }

  _newActor() {
    const V3 = G.player.pos.constructor;
    const m = {
      _mon: true, id: 0, kind: 'monster', faction: 'enemy', type: '', def: null, rig: '',
      pos: new V3(), vel: new V3(), rot: 0, radius: 0.4, height: 1.5, mass: 1, scale: 1,
      hp: 1, maxHp: 1, alive: false, level: 1, armor: 0, resist: null, status: null, elite: null, rank: 'normal',
      untargetable: false, invulnerable: false,
      anim: { clip: null, t: 0, speed: 1, prev: null, prevT: 0, prevSpeed: 1, blend: 0, blendDur: 0.15 },
      st: { freeze: false, stun: false, fear: false, chill: 0, slow: 0, burn: false, poison: false, shock: false },
      tint: [1, 1, 1], fx: [0, 0, 0, 1], cd: {},
    };
    // G.fx.flash(actor, {color, dur}) calls actor.model.flash → white (or coloured) instance pulse
    // repeated hits inside FLASH.repeatWin (Iron Cyclone ticks 4×/s, multi-hit skills) pulse weaker each time, down to
    // FLASH.repeatMin: a ring of knights in a Cyclone strobed solid white for the whole channel
    m.model = { flash: (color = 0xffffff, dur = 0.12) => {
      const now = G.time ? G.time.now : 0;
      m._flashAmp = now - (m._flashAt ?? -9) < FLASH.repeatWin ? Math.max(FLASH.repeatMin, (m._flashAmp ?? 1) * FLASH.repeatK) : 1;
      m._flashAt = now;
      m._flashT = dur; m.flashDur = dur; m.flashColor = color;
    } };
    // (no actor.onKilled: G.combat calls G.monsters.kill(m, info) on a lethal hit; kill() returns true and emits the
    // rich monster:killed / minion:died payload, so combat does not emit its own)
    // G.combat.knockback prefers actor.applyKnockback
    m.applyKnockback = (dx, dz, metres) => this.knockback(m, dx, dz, metres);
    return m;
  }

  _resetActor(m, def, opts) {
    m.def = def; m.type = def.id; m.rig = def.rig;
    m.faction = opts.faction || def.faction || 'enemy';
    m.kind = m.faction === 'hero' ? 'minion' : 'monster';
    // Hostile skeletons spawned in waves/events must use hostile melee AI instead of hero minion AI
    m.ai = (m.faction !== 'hero' && def.ai === 'minion') ? 'swarm' : def.ai;
    m.alive = true; m.untargetable = false; m.invulnerable = false; m.hidden = false;
    m.rank = opts.rank || def.rank || 'normal';
    m.elite = null; m.aff = null; m.displayName = def.name;
    m.scale = def.scale || 1;
    m.radius = def.radius; m.mass = def.mass;
    m.height = 1.5;
    m.level = Math.max(1, Math.round(opts.level ?? this.areaLevel ?? 1));
    m.armor = 0;
    m.resist = { ...def.resist };
    m.status = null; m._fbst = null;
    m.state = 'idle'; m.stateT = 0;
    m.attack = null; m.attackT = 0; m.attackDone = false; m.attackHandle = null; m.attackVis = null; m.dash = null;
    m.cd = {}; m.globalCd = 0.3 + Math.random() * 0.6;
    for (const a of def.attacks) m.cd[a.id] = a.kind === 'summon' ? 4 + Math.random() * 3 : Math.random() * a.cooldown * 0.5;
    m.hitFlash = 0; m._flashT = 0; m.flashT = 0; m.flashDur = 0.12; m.flashColor = 0xffffff;
    m.packId = opts.packId || null; m.pack = null;
    m.aggro = false; m.target = null; m.thinkT = 0; m.lostT = 0; m.taunter = null; m.tauntT = 0;
    m.slot = null; m._sd = 0;
    m.kb = null; m.staggerT = 0; m.fleeT = 0; m.fleeCd = 0; m.fleeFrom = null;
    m.braced = false; m.blockFlashT = 0; m.shieldT = 0; m.frontBlock = def.block ? def.block.reduction : 0; m.blockSound = 'mon_shieldbearer_block'; m._packTag = null;
    m.moveSpeed = 0; m.moving = false; m.speedMul = 1; m.animRate = 1; m.hasteMul = 1; m.atkRate = 1; m.cdMul = 1;
    m.wanderT = Math.random() * 5; m.wanderTo = null; m.strafeT = 0; m.strafeDir = 1; m.retreatT = 0;
    m.home = null; m.owner = opts.owner || null; m.ttl = opts.ttl || 0;
    m.yOff = 0; m.offZ = 0; m.char = 0; m.deathStyle = null; m.deathT = 0; m.corpse = null; m.sinkT = 0;
    m.noLoot = !!opts.noLoot; m.clone = !!opts.clone; m.cloneOf = null; m.minionOf = null; m.summoner = opts.summoner || null;
    m._warm = false;   // pooled actors: a throw-away warm-up body (combat/warmup.js) must not hand its flag to a real spawn
    m.burrow = null; m.bossAggroed = false; m.wasFrozen = false; m.trailT = 0; m.auraT = 0; m.crumble = undefined; m.aggroDelay = 0;
    m.riseT = 0; m.riseDur = 0; m.riseClip = false; m.attackAim = null; m.attackYaw = 0;
    m.vel.set(0, 0, 0);
    m.anim.clip = null; m.anim.prev = null; m.anim.blend = 0; m.anim.t = 0; m.anim.speed = 1;
    m.tint[0] = m.tint[1] = m.tint[2] = 1; m.fx[0] = m.fx[1] = m.fx[2] = 0; m.fx[3] = 1;
    m._visible = false;
  }

  /**
   * Spawn one monster/ally. Returns the actor (or null when the type is unknown / no room).
   */
  spawn(typeId, x, z, opts = {}) {
    const def = MONSTER_TYPES[typeId];
    if (!def) { console.warn('[monsters] unknown type', typeId); return null; }
    if (this.list.length >= 900) return null;
    const m = this._acquire();
    this._resetActor(m, def, opts);
    // position: snap onto walkable ground with room for the body
    if (G.nav) {
      const s = G.nav.nearestWalkable(x, z, Math.min(0.6, m.radius), 8) || G.nav.nearestWalkable(x, z, 0.2, 14);
      if (s) { x = s.x; z = s.z; }
    }
    m.pos.set(x, 0, z);
    m.home = { x, z };
    m.leashR = leashFor(m, def, opts); m.homing = false; m.hitAt = -99;
    m.rot = opts.rot ?? Math.random() * TAU;
    const rig = this.renderer.rig(def.rig);
    if (rig) { m.height = rig.height; }
    else this.renderer.load(def.rig);
    // stats
    const diff = getDifficulty(G.character && G.character.difficulty);
    const R = RANKS[m.rank] || RANKS.normal;
    const sc = G.combat && G.combat.scaling;
    const hpBase = sc && sc.monsterHp ? sc.monsterHp(m.level, def.hpMul, diff.id) : localHp(m.level, def.hpMul, diff);
    const dmgBase = sc && sc.monsterDmg ? sc.monsterDmg(m.level, def.dmgMul, diff.id) : localDmg(m.level, def.dmgMul, diff);
    // elites × 0.6 … 1 while the hero's equipped item power trails the expected curve (pass 3, scaling.eliteHpMul)
    const eliteK = sc && sc.eliteHpMul ? sc.eliteHpMul(m.rank, undefined, m.faction === 'hero' ? undefined : sc.heroGearPower?.(), m.level) : 1;
    m.maxHp = Math.max(1, Math.round(hpBase * R.hp * eliteK * (opts.hpMul || 1) * (m.faction === 'hero' ? 1 : (FEEL_MON.hpMul || 1))));
    m.hp = m.maxHp;
    m.dmg = dmgBase * R.dmg * (m.faction === 'hero' ? 1 : (FEEL_MON.dmgMul || 1));
    const xpBase = sc && sc.monsterXp ? sc.monsterXp(m.level, m.rank) : baseMonsterXp(m.level) * (RANK_XP[m.rank] ?? 1);
    m.xp = Math.round(xpBase * (def.xpMul ?? 1) * (opts.xpMul ?? 1));
    m.armor = sc && sc.monsterArmor ? sc.monsterArmor(m.level, def.armorMul || 0) : Math.round(10 * m.level * (def.armorMul || 0));
    if (m.faction === 'hero') m.xp = 0;
    // rank look + affixes
    if (m.rank === 'champion' || m.rank === 'rare') {
      m.scale *= R.scale; m.radius *= R.scale;
      this.elites.makeElite(m, m.rank, opts.affixes || [], opts.name || (m.rank === 'champion' ? `${def.name}` : def.name));
    } else if (m.rank === 'miniboss') {
      m.elite = { rank: 'miniboss', name: def.name, affixes: [], affixNames: [], color: R.color };
      m.displayName = def.name;
    }
    if (def.rigOffsetZ) m.offZ = def.rigOffsetZ;
    // initial pose: idle at a random phase so packs do not breathe in sync
    play(m, def.idleClip || 'Idle', { fade: 0, t: Math.random() * 2 });
    if (opts.emerge || def.riseClip && opts.rise !== false && m.faction === 'hero') {
      m.state = 'rise'; m.riseT = 0;
      if (def.riseClip && rig && rig.has(def.riseClip)) { m.riseClip = true; m.riseDur = rig.dur(def.riseClip); play(m, def.riseClip, { fade: 0 }); }
      else { m.riseClip = false; m.riseDur = 0.75; m.yOff = -1.7; G.fx.burst('dust', x, 0.1, z, { count: 10, scale: 1.1 }); }
      if (m.faction === 'hero') monsterSound(G, def, 'rise', x, z);
    }
    if (def.ai === 'burrower') m.burrow = { phase: 'up', t: 0, bites: 0, outT: 0 };
    // pack
    if (m.packId) {
      let pk = this.packs.get(m.packId);
      if (!pk) { pk = { id: m.packId, members: new Set(), aggro: false, alive: 0, tag: opts.packTag || null }; this.packs.set(m.packId, pk); }
      pk.members.add(m); pk.alive++;
      m.pack = pk; m._packTag = pk.tag;
      if (pk.aggro) opts.aggro = true;
    }
    this.list.push(m);
    G.spatial.add(m);
    if (opts.aggro) this._aggro(m, G.player, !!opts.silent || m.faction !== 'enemy');   // packs spawned hostile still shout (budgeted)
    return m;
  }

  /** Points in a loose blob around (x, z) on walkable ground (deterministic with rng). */
  blobPoints(x, z, n, spacing = 0.9, rng = null) {
    const r = rng ? () => rng.next() : Math.random;
    const out = [];
    const golden = 2.399963;
    const off = r() * TAU;
    for (let i = 0; i < n; i++) {
      const rr = spacing * 1.15 * Math.sqrt(i + 0.5) * (0.85 + r() * 0.3);
      const a = off + i * golden + (r() - 0.5) * 0.4;
      let px = x + Math.sin(a) * rr, pz = z + Math.cos(a) * rr;
      if (G.nav && !G.nav.isWalkable(px, pz, 0.35)) { const s = G.nav.nearestWalkable(px, pz, 0.35, 5); if (s) { px = s.x; pz = s.z; } }
      out.push({ x: px, z: pz });
    }
    return out;
  }

  /**
   * Spawn a pack. typeId 'mixed' or opts.mix [{type, n}] for compositions. Returns the actors.
   */
  spawnPack(typeId, x, z, count = 10, opts = {}) {
    const packId = opts.packId || `pack${this._packSeq++}`;
    let mix = opts.mix;
    if (!mix) {
      if (typeId === 'mixed') {
        const n = count;
        mix = [{ type: 'ghoul', n: Math.round(n * 0.6) }, { type: 'archer', n: Math.round(n * 0.14) }, { type: 'knight', n: Math.round(n * 0.08) },
          { type: 'imp', n: Math.round(n * 0.06) }, { type: 'shieldbearer', n: Math.round(n * 0.05) }, { type: 'bloater', n: Math.max(1, Math.round(n * 0.04)) }];
        const sum = mix.reduce((s, e) => s + e.n, 0);
        mix[0].n += n - sum;
      } else mix = [{ type: typeId, n: count }];
    }
    const total = mix.reduce((s, e) => s + e.n, 0);
    const rng = opts.rng || null;
    const pts = this.blobPoints(x, z, total, opts.spacing || 1.0, rng);
    // big / ranged members go to the back (outer points), swarm in front
    const order = [];
    for (const e of mix) for (let i = 0; i < e.n; i++) order.push(e.type);
    const backness = (t) => (MONSTER_TYPES[t].ai === 'ranged' || MONSTER_TYPES[t].ai === 'caster' ? 2 : MONSTER_TYPES[t].ai === 'swarm' ? 0 : 1);
    order.sort((a, b) => backness(a) - backness(b));
    const out = [];
    for (let i = 0; i < order.length; i++) {
      const p = pts[i];
      const m = this.spawn(order[i], p.x, p.z, { ...opts, mix: undefined, packId, rot: opts.rot ?? (rng ? rng.range(0, TAU) : undefined) });
      if (m) out.push(m);
    }
    return out;
  }

  spawnElitePack(x, z, opts = {}) { return this.elites.spawnPack(x, z, opts); }

  /** Live allies summoned by m (summon caps). */
  summonCount(m) { let n = 0; for (const a of this.list) if (a.summoner === m) n++; return n; }

  // ------------------------------------------------------------------------------------------- aggro
  _aggro(m, src, silent) {
    if (m.aggro || !m.alive || m.faction !== 'enemy') return;
    if (m.homing && !backInTerritory(m)) return;   // auf dem Heimweg lässt er sich nicht sofort wieder weglocken
    m.homing = false;
    m.aggro = true;
    m.target = (src && src.faction === 'hero' && src.alive !== false && src.pos) ? src : G.player;
    m.thinkT = Math.random() * 0.4;
    m.globalCd = Math.max(m.globalCd, 0.2 + Math.random() * 0.5);
    if (!silent) this._shout(m);
  }

  /**
   * Aggro vocal (Brief #59, #106): the first member of a pack that notices the hero always shouts, a second (and a third
   * in big packs) follows a beat later; lone monsters always shout. Budget per pack: ≤ 3 shouts per 6 s, so a
   * 30-ghoul horde is one rising snarl, not 30 overlapping clips (the mixer's crowd stacking does the rest).
   */
  _shout(m) {
    if (!m || !m.alive || !m.def || m.faction !== 'enemy') return;
    const pk = m.pack;
    const now = G.time ? G.time.now : 0;
    let delay = 0;
    if (pk) {
      if (!(now - (pk.shoutAt ?? -99) < 6)) { pk.shoutAt = now; pk.shouts = 0; }
      const max = pk.members.size >= 12 ? 3 : pk.members.size >= 3 ? 2 : 1;
      if (pk.shouts >= max) return;
      if (pk.shouts > 0 && Math.random() < 0.35) return;
      delay = pk.shouts === 0 ? 0 : 0.18 + pk.shouts * 0.22 + Math.random() * 0.2;
      pk.shouts++;
    }
    const go = () => { if (m.alive && m.def) monsterSound(G, m.def, 'aggro', m.pos.x, m.pos.z); };
    if (delay > 0) this.later(delay, go); else go();
  }

  /** Aggro m and its whole pack (pack-mates aggro together), plus nearby idle monsters. */
  aggroPack(m, src) {
    if (!m || m.faction !== 'enemy' || m.aggro && (!m.pack || m.pack.aggro)) return;
    const pk = m.pack;
    if (pk && !pk.aggro) {
      pk.aggro = true;
      for (const a of pk.members) { if (a.alive && !a.aggro) this._aggro(a, src, false); }   // _shout budgets the vocals
      if ([...pk.members].some((a) => a.elite && a.rank !== 'miniboss')) G.audio.play('elite_aggro', { x: m.pos.x, z: m.pos.z });
    } else this._aggro(m, src, false);
    // social aggro: idle neighbours join in
    G.spatial.queryCircle(m.pos.x, m.pos.z, 7, 'enemy', _q);
    for (const a of _q.slice()) if (a._mon && !a.aggro) { if (a.pack && a.pack !== pk) this.aggroPack(a, src); else this._aggro(a, src, true); }
  }

  /** Verfolgung abbrechen und ins eigene Revier zurücklaufen (Rückweg + Erholung: ai.js homeward). */
  returnHome(m) {
    this.deaggro(m);
    m.homing = true;
  }

  deaggro(m) {
    m.aggro = false; m.target = null; m.slot = null; m.state = 'idle';
    if (m.pack) m.pack.aggro = false;
    if (m.burrow && m.burrow.phase !== 'up') {
      if (m.burrow.loop) { m.burrow.loop.stop?.(0.2); m.burrow.loop = null; }
      m.burrow = { phase: 'up', t: 0, bites: 0, outT: 0 };
      m.untargetable = false; m.hidden = false; m.yOff = 0;
      if (m.home) { m.pos.x = m.home.x; m.pos.z = m.home.z; }
      play(m, 'Emerge', { fade: 0, restart: true });
    }
  }

  /** Golem taunt: enemies within r target m for 3 s. */
  taunt(m, r) {
    G.spatial.queryCircle(m.pos.x, m.pos.z, r, 'enemy', _q);
    for (const a of _q) if (a._mon && a.alive) { a.taunter = m; a.tauntT = 3; a.target = m; a.aggro = true; }
  }

  // ------------------------------------------------------------------------------------------- knockback
  knockback(m, dirX, dirZ, metres) {
    if (!m || !m.alive || m.untargetable || !(metres > 0)) return;
    const l = Math.hypot(dirX, dirZ);
    if (l < 1e-5) return;
    let eff = metres * Math.min(1.2, 1.6 / (0.6 + (m.mass || 1)));
    if (m.def.ccImmune) eff *= 0.5;
    if (eff < 0.05) return;
    const v0 = Math.sqrt(2 * KB_FRICTION * eff);
    m.kb = { vx: (dirX / l) * v0, vz: (dirZ / l) * v0 };
    // a small nudge (normal weapon hits) shoves without interrupting the attack; real knockback staggers
    if (!m.def.ccImmune && eff >= 0.45) this.stagger(m, Math.min(0.5, 0.14 + eff * 0.12));
  }

  // ------------------------------------------------------------------------------------------- death
  kill(m, info = {}) {
    if (!m || !m.alive || !m._mon) return false;
    m.alive = false;
    if (m.hp > 0) m.hp = 0;
    // a bloater killed while its own Swell resolves (e.g. by the hero's Thorns reflecting the swell hit): the swell IS the
    // explosion — no second, delayed death pop on top of it
    const swellT = m.swellTele && (m.swellTele.raw || m.swellTele);   // CB.telegraph wraps combat's telegraph in {cancel, raw}
    const swellNow = !!(m.def && m.def.ai === 'exploder' && ((swellT && swellT.resolving)
      || (m.state === 'attack' && m.attack && m.attack.kind === 'swell' && m.attackDone)));
    m.swellTele = null;
    cancelAttack(m);
    if (m.burrow && m.burrow.loop) { m.burrow.loop.stop?.(0.2); m.burrow.loop = null; }
    m.untargetable = false; m.invulnerable = false; m.shieldT = 0; m.hidden = false; m.kb = null;
    const i = this.list.indexOf(m);
    if (i >= 0) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }
    G.spatial.remove(m);
    this.slotPrev.delete(m);
    const frozen = !!(info.frozen ?? CB.status.has(m, 'freeze'));
    let style = info.style;
    const def = m.def;
    if (!style) {
      if (frozen) style = 'shatter';
      else if (def.ai === 'exploder') style = 'explode';
      else if (def.death.bias === 'embers') style = 'embers';
      else if (info.element === 'fire' || def.death.bias === 'ash') style = 'ash';
      else if ((info.overkill || 0) >= m.maxHp || EXPLOSIVE.has(info.skillId)) style = 'explode';
      // a hero's killing blow with a lot of damage to spare sometimes bursts the body (kill variety, Brief "every kill")
      else if (!info.dot && info.killer && info.killer.faction === 'hero' && (info.overkill || 0) >= m.maxHp * KILLS.gibOverkill && Math.random() < KILLS.gibChance) style = 'explode';
      else style = 'corpse';
    }
    if (m.rank === 'miniboss' && style !== 'ash') style = 'corpse';
    if (m.faction === 'hero' && style === 'corpse') style = info.expired ? 'dissolve' : 'collapse';
    m.deathStyle = style; m.deathT = 0; m.state = 'dead';
    // corpse fling (game feel): a heavy killing blow slides the body back
    m.deathKb = null;
    if (info.knock && !info.dot && (style === 'corpse' || style === 'ash' || style === 'collapse')) {
      const heroKill = !!(info.killer && info.killer.faction === 'hero') && m.rank !== 'miniboss';
      let fl = info.knock.m * KILLS.corpseFling;
      if (heroKill) fl = Math.max(fl, KILLS.minFling * (0.8 + Math.random() * 0.45));
      const eff = Math.min(KILLS.maxFling, fl * Math.min(1.2, 1.6 / (0.6 + (m.mass || 1))));
      if (eff > 0.1) {
        // along the swing arc: a tangential share from the swing direction (Sunder fore-/backhand), a little scatter
        let dx = info.knock.x, dz = info.knock.z;
        const side = (info.knock.side || 0) * KILLS.swingShare + (Math.random() - 0.5) * 0.35;
        dx += -info.knock.z * side; dz += info.knock.x * side;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const v0 = Math.sqrt(2 * KB_FRICTION * eff);
        const air = heroKill ? Math.min(1, eff / 2.2) : 0;
        m.deathKb = { vx: dx * v0, vz: dz * v0, vy: KILLS.lift * air * (0.75 + Math.random() * 0.5), spin: (Math.random() < 0.5 ? -1 : 1) * KILLS.spin * air * (0.5 + Math.random() * 0.7) };
      }
    }
    if (!info.viaCombat) CB.status.clear(m);
    const pos = { x: m.pos.x, z: m.pos.z };
    // payload for loot / quests / audio / HUD (docs/contracts/pass3.md "carry — as built": monster:killed)
    const killer = info.killer || null;
    const suicide = !!info.suicide;
    const cause = suicide ? 'suicide' : info.expired ? 'expired' : !killer ? 'environment' : killer === G.player ? 'hero'
      : killer.faction === 'hero' ? 'minion' : 'enemy';
    const eliteRank = m.rank === 'champion' || m.rank === 'rare' || m.rank === 'miniboss' || m.rank === 'boss' ? m.rank : null;
    const payload = {
      monster: m, killer, element: info.element || 'physical', overkill: info.overkill || 0, pos, x: pos.x, z: pos.z, frozen,
      skillId: info.skillId, style, xp: m.xp, rank: m.rank, level: m.level, type: m.type, family: def.family || null, elite: m.elite,
      eliteRank, isElite: !!eliteRank, isBoss: m.kind === 'boss' || m.rank === 'boss', packId: m.packId, packTag: m._packTag || null,
      noLoot: m.noLoot || suicide || !!m._warm, suicide, cause, heroKill: cause === 'hero' || cause === 'minion' || cause === 'environment',
      dot: !!info.dot, clone: !!m.clone, summoned: !!m.summoner, questTarget: m.questTarget || null,
      area: G.world ? G.world.id : null, firstHorde: m._packTag === 'firstHorde', warmup: !!m._warm,
    };
    if (m.faction === 'enemy') {
      // G.combat emits monster:killed itself right after calling onKilled (its XP / streak / orbs path)
      if (!info.viaCombat) G.events.emit('monster:killed', payload);
      // the audio hooks voice the death from that event; add the style's own sound where their guess differs
      const guess = deathSoundFor(m, payload);
      const want = style === 'explode' ? ['death_gib', 'death_explode', 'mon_bloater_explode'] : style === 'ash' ? ['death_burn_ash', 'death_molten'] : style === 'shatter' ? ['death_shatter'] : null;
      if (want && !want.includes(guess)) G.audio.play(want[0], pos);
    } else {
      if (!info.viaCombat) G.events.emit('minion:died', { minion: m, killer: info.killer || null, pos, owner: m.owner, expired: !!info.expired, style });
      G.audio.play(info.expired ? 'death_dissolve' : (def.id === 'golem' ? 'mon_golem_death' : 'death_bone_scatter'), pos);
    }
    if (m.clone) this.elites.cloneDied(m);
    // pack bookkeeping
    const pk = m.pack;
    if (pk) {
      pk.alive--;
      pk.members.delete(m);
      if (pk.alive <= 0) {
        G.events.emit('pack:cleared', { packId: pk.id, tag: pk.tag });
        if (pk.tag === 'firstHorde') {
          if (G.character) G.character.firstHordeCleared = true;
          G.events.emit('horde:cleared', { packId: pk.id, tag: pk.tag });
        }
        this.packs.delete(pk.id);
      }
    }
    if (def.ai === 'exploder' && !info.fromSwell) this.explodeBloater(m, !!swellNow);
    this._startDeath(m, style, info);
    return true;
  }

  _startDeath(m, style, info) {
    const x = m.pos.x, z = m.pos.z;
    // many deaths in one frame (an AoE wiping a pack): scale each death's particles so the pile stays readable
    const frame = G.time ? G.time.frame : 0;
    if (this._deathFrame !== frame) { this._deathFrame = frame; this._deathsThisFrame = 0; }
    const nThis = ++this._deathsThisFrame;
    const k = Math.max(0.25, 1 / Math.sqrt(nThis));
    const cnt = (n) => Math.max(1, Math.round(n * k));
    const def = m.def;
    const fxk = def.death.fx || 'blood';
    const rig = this.renderer.rig(m.rig);
    m.fx[0] = m.fx[1] = m.fx[2] = 0; m._flashT = Math.max(m._flashT || 0, 0.08); m.flashDur = 0.12;
    switch (style) {
      case 'shatter': {
        this.renderer.breakApart(m, { strength: 3.5, up: 3, spin: 9, life: 2.4, shrink: true, tint: [1.7, 2.1, 2.7], fx: [0.1, 0.22, 0.34, 0.2], color: 0x9fd8ff });
        G.fx.burst('ice_shatter', x, 1, z, { count: cnt(22), light: nThis <= 2 });
        G.fx.burst('frost', x, 1, z, { count: cnt(10), light: false });
        G.fx.debris('ice', x, 1, z, { count: cnt(7), strength: 5 });
        G.fx.decal('frost', x, z, { size: 2.4 });
        this._free(m);
        return;
      }
      case 'explode': {
        const k = info.killer && info.killer.pos ? info.killer : G.player;
        let dx = x - (k ? k.pos.x : x), dz = z - (k ? k.pos.z : z);
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        // a bloater BURSTS: its pale balloon hull parts read as grey beach balls flying around, so only the limbs fly,
        // tinted as rotten flesh, and explodeBloater throws the dark gore chunks
        // flung rig parts keep the body's own albedo, dulled (dead, bloodied): untinted they flew ~40 % paler than the
        // living monster, and a mass kill scattered a carpet of near-white limbs that out-shone the hero (carry, pass 3);
        // a pack dying at once also throws shorter-lived parts (the pile clears sooner)
        const life = 4.5 * (nThis > 4 ? 0.62 : 1);
        if (fxk === 'poison') this.renderer.breakApart(m, { dirX: dx * 0.9, dirZ: dz * 0.9, strength: 6, up: 5, spin: 14, life: 3, maxHalf: 0.22, color: 0x4a2e22 });
        else this.renderer.breakApart(m, { dirX: dx * 0.9, dirZ: dz * 0.9, strength: 6.5, up: 6, spin: 14, life, color: this._partColor(m) });
        if (fxk === 'bone') { G.fx.burst('bone', x, 1, z, { count: cnt(18) }); G.fx.debris('bone', x, 1, z, { count: cnt(8), strength: 6 }); }
        else if (fxk === 'poison') { /* explodeBloater did the gore */ }
        else {
          // the gore burst brings its own blood decal; the extra splash decal only when the burst is skipped (big packs)
          const gore = nThis <= 6 || nThis % 2;
          if (gore) G.fx.burst('gore', x, 1, z, {});
          G.fx.burst('blood', x, 1.3, z, { count: cnt(12), dir: { x: dx, y: 0.5, z: dz } });
          if (!gore) G.fx.decal('blood', x + dx * 0.8, z + dz * 0.8, { size: 2.2 });
        }
        if (fxk === 'metal' || fxk === 'molten') G.fx.debris('metal', x, 1.2, z, { count: 6, strength: 5 });
        if (!def.death.noCorpse) {
          const isAsh = info.element === 'fire' || def.death.bias === 'ash' || def.death.bias === 'embers';
          const c = { id: m.id, x, z, type: m.type, maxHp: m.maxHp, level: m.level, t: G.time ? G.time.now : 0, consumed: false, rank: m.rank, kind: isAsh ? 'ash' : 'corpse', charred: isAsh, style: 'explode' };
          this.corpses.push(c);
        }
        this._free(m);
        return;
      }
      case 'embers': {
        G.fx.burst('ember', x, 1.6, z, { count: cnt(24), speed: 1.6 });
        G.fx.burst('fire', x, 1.6, z, { count: cnt(14), light: nThis <= 2 });
        G.fx.burst('smoke', x, 1.6, z, { count: cnt(5) });
        G.fx.decal('scorch', x, z, { size: 1.4 });
        if (!def.death.noCorpse) {
          const c = { id: m.id, x, z, type: m.type, maxHp: m.maxHp, level: m.level, t: G.time ? G.time.now : 0, consumed: false, rank: m.rank, kind: 'ash', charred: true, style: 'embers' };
          this.corpses.push(c);
        }
        this._free(m);
        return;
      }
      case 'ash':
        m.char = 0.01;
        play(m, rig && rig.has('Death') ? 'Death' : 'Idle', { fade: 0.08, restart: true });
        G.fx.burst('fire', x, 1, z, { count: cnt(10), light: nThis <= 2 });
        G.fx.burst('ember', x, 1, z, { count: cnt(7) });
        G.fx.decal('scorch', x, z, { size: 2.2 });
        if (!def.death.noCorpse) {
          const c = { id: m.id, x, z, type: m.type, maxHp: m.maxHp, level: m.level, t: G.time ? G.time.now : 0, consumed: false, rank: m.rank, kind: 'ash', charred: true, style: 'ash' };
          Object.defineProperty(c, '_m', { value: m, enumerable: false, writable: true, configurable: true });
          m.corpse = c;
          this.corpses.push(c);
        }
        break;
      case 'dissolve': case 'collapse':
        play(m, rig && rig.has('Death') ? 'Death' : 'Idle', { fade: 0.08, restart: true });
        G.fx.burst(style === 'dissolve' ? 'shadow' : 'bone', x, 0.8, z, { count: 12, light: false });
        break;
      default: { // corpse
        play(m, rig && rig.has('Death') ? 'Death' : 'Idle', { fade: 0.08, restart: true });
        if (nThis <= 8 || nThis % 2) (DEATH_FX[fxk] || DEATH_FX.blood)(x, z);
        if (!def.death.noCorpse) {
          const c = { id: m.id, x, z, type: m.type, maxHp: m.maxHp, level: m.level, t: G.time ? G.time.now : 0, consumed: false, rank: m.rank };
          Object.defineProperty(c, '_m', { value: m, enumerable: false, writable: true, configurable: true });
          m.corpse = c;
          this.corpses.push(c);
        }
      }
    }
    this.dying.push(m);
    // too many bodies: the oldest start sinking early
    if (this.dying.length > MAX_CORPSES) {
      for (let k = 0; k < this.dying.length - MAX_CORPSES; k++) { const o = this.dying[k]; if (o.sinkT === 0) o.sinkT = 0.001; }
    }
  }

  /** Instance colour for a body's flung rig parts: rank + type albedo × PART_DULL (linear, shared Color). */
  _partColor(m) {
    const R = RANKS[m.rank] || RANKS.normal, t = m.def && m.def.tint;
    const c = this._pc || (this._pc = new THREE.Color());
    return c.setRGB(R.tint[0] * (t ? t[0] : 1) * PART_DULL, R.tint[1] * (t ? t[1] : 1) * PART_DULL, R.tint[2] * (t ? t[2] : 1) * PART_DULL);
  }

  /** Bloater explosion: fromSwell (its own attack resolved) or on death (short delayed pop). */
  explodeBloater(m, fromSwell) {
    // already exploded and freed (killed during its own swell resolve: kill() played the swell explosion itself)
    if (!m || !m.def) return;
    if (fromSwell && m._swellBoom === m.id) return;
    const x = m.pos.x, z = m.pos.z, sc = m.scale || 1;
    const atk = m.def.attacks[0];
    const gDef = atk.ground, dmg = m.dmg;
    const gore = () => {
      // several bloaters popping together (one AoE): the 2nd+ in the same moment get fewer particles, no ring and no
      // extra shake — four overlapping bright rings + green bursts washed the whole screen green-white
      const now = G.time ? G.time.now : 0;
      if (!(now - (this._boomAt ?? -9) < 0.15)) { this._boomAt = now; this._booms = 0; }
      const nB = ++this._booms;
      const kB = 1 / Math.sqrt(nB);
      G.fx.burst('poison', x, 1, z, { count: Math.round(30 * kB), speed: 1.6, scale: 1.3 });
      G.fx.burst('blood', x, 1.2, z, { count: Math.round(24 * kB), speed: 1.6 });
      G.fx.debris('flesh', x, 1, z, { count: Math.round(16 * kB), strength: 7 });
      G.fx.decal('poison', x, z, { size: 4.2 });
      G.fx.decal('blood', x, z, { size: 3 });
      if (nB === 1) G.fx.ring(x, z, 0x7aa838, 3.4 * sc, 0.35, { thickness: 0.22, intensity: 0.9 });
      if (nB === 1 && G.cam && G.player && Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 14) G.cam.shake(0.4, 0.3);
      CB.ground({ x, z, r: (gDef ? gDef.r : 2.4) * sc, dur: gDef ? gDef.dur : 5, faction: 'hero', tick: 0.5, visual: 'poison',
        hit: { source: null, amount: dmg * 0.12, element: 'shadow', status: { slow: { pct: 25, dur: 1 } }, skillId: 'mon_bloater_gas' } });
    };
    if (fromSwell) {
      m._swellBoom = m.id;   // pooled actors get a fresh id on reuse, so the guard never leaks into the next life
      gore();
      // the death sound comes from the 'monster:killed' audio hook (it voices bloaters as mon_bloater_explode) — playing it
      // here as well doubled it
      if (m.alive) this.kill(m, { style: 'explode', fromSwell: true, suicide: true });
    } else {
      const hit = { source: null, amount: m.dmg * 0.6, element: 'physical', knockback: 1.5, skillId: 'mon_bloater_burst' };
      // several bloaters popping in the same moment: the first burst marker is loud, the rest faint (three overlapping
      // striped circles merged into one bright orange slab over the pack; carry, pass 3)
      const now = G.time ? G.time.now : 0;
      if (!(now - (this._popTeleAt ?? -9) < 0.15)) { this._popTeleAt = now; this._popTeles = 0; }
      const faint = ++this._popTeles > 1;
      CB.telegraph({ shape: 'circle', x, z, r: 2.9 * sc, delay: 0.3, faction: 'hero', targetFaction: 'hero', source: null, hit, faint, sound: faint ? false : undefined, onResolve: () => {} });
      this.later(0.0, gore);
    }
  }

  _free(m) {
    if (m.corpse) {
      if (m.corpse.consumed) {
        const i = this.corpses.indexOf(m.corpse);
        if (i >= 0) this.corpses.splice(i, 1);
      } else {
        try { m.corpse._m = null; } catch (e) {} // detach actor so corpse remains on the ground for Necromancers to raise
      }
      m.corpse = null;
    }
    const i = this.dying.indexOf(m);
    if (i >= 0) this.dying.splice(i, 1);
    m.def = null; m.target = null; m.owner = null; m.pack = null; m.summoner = null; m.cloneOf = null; m.minionOf = null;
    m.alive = false;
    this.pool.push(m);
  }

  _updateDying(dt) {
    const D = this.dying;
    for (let i = D.length - 1; i >= 0; i--) {
      const m = D[i];
      m.deathT += dt;
      if (m.deathKb) {
        const kb = m.deathKb, sp = Math.hypot(kb.vx, kb.vz);
        // thrown corpses: a short ballistic hop (yOff), spinning, then a dusty slide with friction
        const airborne = kb.vy > 0 || m.yOff > 0;
        if (airborne) {
          m.yOff = Math.max(0, m.yOff + kb.vy * dt);
          kb.vy -= KILLS.gravity * dt;
          if (m.yOff <= 0 && kb.vy < 0) { kb.vy = 0; m.yOff = 0; if (m._visible) G.fx.burst('dust', m.pos.x, 0.05, m.pos.z, { count: 3, scale: 0.9, speed: 0.8, light: false }); }
        }
        if (kb.spin) { m.rot += kb.spin * dt; kb.spin *= Math.max(0, 1 - dt * (airborne ? 0.5 : 6)); if (Math.abs(kb.spin) < 0.05) kb.spin = 0; }
        if (sp < 0.3 && !airborne) m.deathKb = null;
        else {
          if (G.nav) { G.nav.slide(m.pos.x, m.pos.z, kb.vx * dt, kb.vz * dt, Math.min(0.5, m.radius), _slideD); if (_slideD.blocked) { kb.vx *= 0.2; kb.vz *= 0.2; } m.pos.x = _slideD.x; m.pos.z = _slideD.z; }
          else { m.pos.x += kb.vx * dt; m.pos.z += kb.vz * dt; }
          // same friction in the air: the throw distance stays the mass-scaled fling (2–3 m), the hop is extra weight
          const k = sp > 1e-4 ? Math.max(0, 1 - (KB_FRICTION * dt) / sp) : 0; kb.vx *= k; kb.vz *= k;
          if (m.corpse) { m.corpse.x = m.pos.x; m.corpse.z = m.pos.z; }
          if (!airborne && m._visible && Math.random() < 0.4) G.fx.burst('dust', m.pos.x, 0.05, m.pos.z, { count: 1, scale: 0.7, speed: 0.4, light: false });
        }
      }
      advanceAnim(m, dt);
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt * 8.5);
      if (m._flashT > 0) m._flashT -= dt;
      const style = m.deathStyle;
      if (style === 'ash') {
        m.char = Math.min(1, m.char + dt * 1.6);
        if (m._visible && Math.random() < dt * 5) G.fx.burst('ember', m.pos.x + (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 1.2, m.pos.z + (Math.random() - 0.5) * 0.8, { count: 1, light: false });
        if (m.deathT > 1.0) {
          // crumble: sink + shrink into an ash heap
          const k = (m.deathT - 1.0) / 1.3;
          m.yOff = -k * k * 0.9;
          m.crumble = Math.max(0, 1 - k * 0.7);
          if (m._visible && Math.random() < dt * 9) G.fx.burst('ash', m.pos.x + (Math.random() - 0.5), 0.3, m.pos.z + (Math.random() - 0.5), { count: 2 });
          if (k >= 1) { G.fx.burst('ash', m.pos.x, 0.2, m.pos.z, { count: 8 }); G.fx.debris('ash', m.pos.x, 0.3, m.pos.z, { count: 4, strength: 1.5 }); this._free(m); }
        }
        continue;
      }
      if (style === 'dissolve' || style === 'collapse') {
        if (m.deathT > 0.9) { m.yOff -= dt * 1.2; if (m.deathT > 2.2) this._free(m); }
        continue;
      }
      // corpse: lie still, then sink (sooner when consumed or over the corpse cap)
      if (m.corpse && m.corpse.consumed && m.sinkT === 0) m.sinkT = 0.001;
      if (m.sinkT === 0 && m.deathT > CORPSE_TIME) m.sinkT = 0.001;
      if (m.sinkT > 0) {
        const fast = m.corpse && m.corpse.consumed ? 4 : 1;
        m.sinkT += dt * fast;
        m.yOff = -(m.sinkT / CORPSE_SINK) * 0.9;
        if (m.sinkT >= CORPSE_SINK) this._free(m);
      }
    }
  }

  // ------------------------------------------------------------------------------------------- corpses
  nearestCorpses(x, z, r = 8, n = 1) {
    const out = [];
    for (const c of this.corpses) {
      if (c.consumed) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d <= r) out.push({ c, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, n).map((e) => e.c);
  }

  consumeCorpse(c) {
    if (!c || c.consumed) return false;
    c.consumed = true;
    if (c.kind === 'ash' || c.charred) {
      G.fx.burst('fire', c.x, 0.35, c.z, { count: 8, light: true });
      G.fx.burst('ember', c.x, 0.4, c.z, { count: 12, speed: 1.6 });
      G.fx.burst('smoke', c.x, 0.5, c.z, { count: 5 });
    } else {
      G.fx.burst('bone', c.x, 0.4, c.z, { count: 8 });
    }
    const i = this.corpses.indexOf(c);
    if (i >= 0) this.corpses.splice(i, 1);
    if (c._m) {
      try { c._m.corpse = c; } catch (e) {} // the actor still sinks fast (see _updateDying)
    }
    return true;
  }

  count(faction) {
    if (!faction) return this.list.length;
    let n = 0;
    for (const m of this.list) if (m.faction === faction) n++;
    return n;
  }

  /** Remove everything (area change / quit). */
  clear() {
    for (const m of this.list) { cancelAttack(m); if (m.burrow && m.burrow.loop) m.burrow.loop.stop?.(0); G.spatial.remove(m); m.alive = false; m.def = null; m.target = null; m.pack = null; this.pool.push(m); }
    this.list.length = 0;
    for (const m of this.dying) { m.def = null; this.pool.push(m); }
    this.dying.length = 0;
    this.corpses.length = 0;
    this.packs.clear();
    this.timers.length = 0;
    this.slotPrev.clear();
    this.renderer.clearLoose();
    this.elites.reset();
    CB.clear();
  }

  /**
   * Concurrency budget for light warnings (arrow lines, imp impact circles, lunge sounds): true while fewer than
   * `max` tokens of `kind` are held; a granted token is held for `dur` s. Keeps big fights readable.
   */
  token(kind, max, dur) {
    const now = G.time ? G.time.now : 0;
    const T = this._tokens || (this._tokens = {});
    const arr = T[kind] || (T[kind] = []);
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] <= now) arr.splice(i, 1);
    if (arr.length >= max) return false;
    arr.push(now + dur);
    return true;
  }

  /** True while a token of `kind` could be granted (peek, does not take one). */
  tokenFree(kind, max) {
    const now = G.time ? G.time.now : 0;
    const arr = this._tokens && this._tokens[kind];
    if (!arr) return true;
    let n = 0;
    for (let i = 0; i < arr.length; i++) if (arr[i] > now) n++;
    return n < max;
  }

  /** Run fn after `delay` seconds of game time. */
  later(delay, fn) { this.timers.push({ t: delay, fn }); }

  onAreaEnter(def) {
    this.clear();
    this.areaId = def ? def.id : null;
    this.areaLevel = (G.world && G.world.current && G.world.current.level) || 1;
  }

  onAreaExit() { this.clear(); }

  // ------------------------------------------------------------------------------------------- frame
  _assignAllSlots() {
    // group swarm attackers by target
    const groups = new Map();
    for (const m of this.list) {
      if (m.def.ai !== 'swarm' || !m.aggro || !m.target || m.state === 'flee') { m.slot = null; continue; }
      const t = m.target;
      const d = Math.hypot(m.pos.x - t.pos.x, m.pos.z - t.pos.z);
      if (d > 16) { m.slot = null; continue; }   // slots are handed out early: the approach already fans toward them
      m._sd = d;
      let g = groups.get(t);
      if (!g) { g = []; groups.set(t, g); }
      g.push(m);
    }
    for (const [t, g] of groups) assignSlots(t, g, this.slotPrev);
  }

  /**
   * Hero ↔ monster bodies (QA r3: a hero walking at an archer ended up standing inside it while it kept shooting — monster
   * separation only ran inside moveActor, never in the attack state, and the hero had no body collision). Every frame,
   * in any monster state: overlapping bodies are pushed out of the hero. While the hero WALKS into them, the overlap is
   * split by mass (HERO_MASS vs the monster's mass), so swarmers are shouldered aside, a knight line holds him back and a
   * ring of bodies body-blocks; a standing hero is never shoved, and a dodge roll slips through (bodies give way).
   */
  _heroBodies(dt) {
    const p = G.player;
    if (!p || !p.alive || !G.spatial) return;
    const sk = G.skills;
    const scripted = !!(sk && sk.act && !sk.act.done && sk.act.update);   // leap / charge: the skill owns the hero's path
    const walking = !p.rolling && !scripted && p.speed > 0.5;
    G.spatial.queryCircle(p.pos.x, p.pos.z, p.radius + (G.spatial.maxRadius || 1.3) + 0.1, 'enemy', _qb);
    let hx = 0, hz = 0;
    for (let i = 0; i < _qb.length; i++) {
      const m = _qb[i];
      if (!m._mon || !m.alive || m.untargetable || m.hidden || m.state === 'rise' || (m.burrow && m.burrow.phase !== 'up')) continue;
      let dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z;
      let d = Math.hypot(dx, dz);
      const minD = (p.radius + m.radius) * 0.95;
      if (d >= minD) continue;
      if (d < 1e-4) { const a = (m.id * 2.399) % TAU; dx = Math.sin(a); dz = Math.cos(a); d = 1e-4; } else { dx /= d; dz /= d; }
      const over = minD - d;
      const mm = m.mass || 1;
      const heroShare = walking && !m.def.flyer ? mm / (mm + HERO_MASS) : 0;
      const push = Math.min(0.35, over * (1 - heroShare));
      if (G.nav && !m.def.flyer) { G.nav.slide(m.pos.x, m.pos.z, dx * push, dz * push, Math.min(0.6, m.radius), _slideD); m.pos.x = _slideD.x; m.pos.z = _slideD.z; }
      else { m.pos.x += dx * push; m.pos.z += dz * push; }
      hx -= dx * over * heroShare; hz -= dz * over * heroShare;
    }
    const l = Math.hypot(hx, hz);
    if (l > 1e-4) {
      const k = l > 0.3 ? 0.3 / l : 1;
      if (G.nav) { G.nav.slide(p.pos.x, p.pos.z, hx * k, hz * k, p.radius, _slideD); p.pos.x = _slideD.x; p.pos.z = _slideD.z; }
      else { p.pos.x += hx * k; p.pos.z += hz * k; }
      p._syncVisual?.();
    }
  }

  /** Albedo tint + emissive for this frame from rank, statuses, flash, death. */
  _look(m) {
    const T = m.tint, F = m.fx;
    const R = RANKS[m.rank] || RANKS.normal;
    let r = R.tint[0], g = R.tint[1], b = R.tint[2];
    const dt0 = m.def && m.def.tint;   // per-type albedo (ash-ghouls a shade darker than the hero's pale steel)
    if (dt0) { r *= dt0[0]; g *= dt0[1]; b *= dt0[2]; }
    let er = R.fx[0], eg = R.fx[1], eb = R.fx[2], w = 1;
    const S = m.st;
    const now = G.time ? G.time.realNow : 0;
    if (m.clone) { r *= 1.2; g *= 1.25; b *= 1.4; eb += 0.05; }
    if (m.alive) {
      if (S.freeze) { r = 1.55; g = 1.95; b = 2.6; er += 0.07; eg += 0.15; eb += 0.26; w = 0.25; }
      else {
        if (S.chill > 0) { r *= 0.78; g *= 0.95; b *= 1.4; eb += 0.07 * S.chill * 2; eg += 0.02; }
        if (S.poison) { r *= 0.72; g *= 1.2; b *= 0.5; eg += 0.06; }
        if (S.burn) { const f = 0.65 + 0.35 * Math.sin(now * 23 + m.id) * Math.sin(now * 9.7 + m.id * 3); er += 0.55 * f; eg += 0.16 * f; eb += 0.02 * f; }
        if (S.shock && Math.sin(now * 40 + m.id * 7) > 0.6) { er += 0.25; eg += 0.32; eb += 0.55; }
      }
      if (m.shieldT > 0) { er += 0.05; eg += 0.07; eb += 0.16; }
      if (m.hovered && m.faction === 'enemy') { er += 0.07; eg += 0.035; eb += 0.02; } // HUD hover target (G.ui.hover)
      if (m.blockFlashT > 0) { m.blockFlashT -= G.time ? G.time.realDt : 0.016; }
    } else if (m.deathStyle === 'ash') {
      const c = m.char;
      const k = 1 - c;
      r = r * k + 0.07 * c; g = g * k + 0.065 * c; b = b * k + 0.06 * c;
      const ember = Math.max(0, Math.sin(c * Math.PI)) * (0.6 + 0.4 * Math.sin(now * 17 + m.id));
      er += 0.75 * ember; eg += 0.18 * ember; w = Math.max(0, 1 - c * 1.5);
    } else if (m.deathStyle === 'corpse') {
      const k = Math.min(1, m.deathT / 2);
      r *= 1 - 0.35 * k; g *= 1 - 0.35 * k; b *= 1 - 0.3 * k; w = Math.max(0.05, 1 - k);
    }
    // generic per-type ally glow (pass 3, G.minions): ONLY for true allied hero minions — never on hostile enemy skeletons
    const ag = m.alive && m.faction === 'hero' && m.def && m.def.allyGlow;
    if (ag) { er += ag[0]; eg += ag[1]; eb += ag[2]; w *= ag[3] ?? 1; }
    else if (m.alive && m.faction !== 'hero' && m.def?.id === 'skeleton') {
      // Visually unmistakable hostile bone-raider tint (warm ash-crimson instead of spectral cyan ally)
      r *= 0.84; g *= 0.68; b *= 0.60;
      er += 0.14; eg += 0.03; eb += 0.01;
    }
    if (m.alive && (m.def?.id === 'ashWarrior' || m.kind === 'ashWarrior' || m.type === 'ashWarrior')) {
      const pulse = Math.sin(now * 7 + (m.id || 0)) * 0.14;
      er += 0.52 + pulse;
      eg += 0.19 + pulse * 0.35;
      eb += 0.02;
      w = Math.max(w, 3.2);
    }
    // white pulse: G.fx.flash → model.flash (_flashT) and/or combat's actor.hitFlash = 1 (decays ~0.12 s)
    const fl = flashOf(m);
    if (fl > 0) {
      // crowd-scaled (count taken THIS frame before drawing, see update): one hit flashes bright; an AoE flashing 20
      // bone-white bodies at full strength would bloom into one white cloud that hides the hero and the hit
      // big bodies (mini-bosses, scale > 1.3) are hit constantly and cover a lot of screen: a full-white pulse read as an
      // overexposed silhouette, so they flash at 55 %
      const big = m.rank === 'miniboss' || (m.scale || 1) > 1.3 ? 0.55 : 1;
      const k = fl * FLASH.base * (this._flashK || 1) * big * (m._flashAmp ?? 1);
      const c = m.flashColor ?? 0xffffff;
      const cr = ((c >> 16) & 255) / 255, cg = ((c >> 8) & 255) / 255, cb = (c & 255) / 255;
      // half of the pulse brightens the ALBEDO (keeps the texture: dark armour stays dark armour, just lit up; the
      // shader's highlight knee stops bone-white bodies from blooming), half is flat emissive for the pop
      const ka = 1 + k * FLASH.albedo;
      r *= 1 + (ka - 1) * cr; g *= 1 + (ka - 1) * cg; b *= 1 + (ka - 1) * cb;
      const ke = k * FLASH.emissive;
      er += cr * ke; eg += cg * ke; eb += cb * ke;
    }
    T[0] = r; T[1] = g; T[2] = b;
    F[0] = er; F[1] = eg; F[2] = eb; F[3] = w;
  }

  update(dt) {
    const t0 = performance.now();
    CB.update(dt);
    if (dt > 0 && this.timers.length) {
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const tm = this.timers[i];
        tm.t -= dt;
        if (tm.t <= 0) { this.timers.splice(i, 1); try { tm.fn(); } catch (e) { console.error('[monsters] timer', e); } }
      }
    }
    const p = G.player;
    const playing = G.state === 'playing' && p && p.alive;
    this._slotT -= dt;
    if (this._slotT <= 0 && dt > 0) { this._slotT = 0.2; this._assignAllSlots(); }
    let full = 0;
    const L = this.list;
    if (dt > 0) {
      for (let i = L.length - 1; i >= 0; i--) {
        const m = L[i];
        if (!m || !m.alive) continue;
        const dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z, d2 = dx * dx + dz * dz;
        const isFull = m.aggro || m.faction === 'hero' || d2 < FULL_RANGE2;
        if (isFull) full++;
        // proximity aggro (staggered checks)
        if (!m.aggro && m.faction === 'enemy' && playing && !this.peaceful && ((m.id + G.time.frame) & 7) === 0) {
          const ar = m.def.aggroRange;
          if (d2 < ar * ar) this.aggroPack(m, p);
        }
        if (m.aggroDelay > 0) { m.aggroDelay -= dt; if (m.aggroDelay <= 0 && playing) this.aggroPack(m, p); }
        updateMonster(m, dt, this, isFull);
        if (!m.alive) continue;
        if (m.aff) this.elites.update(m, dt);
        m.hidden = !!(m.burrow && (m.burrow.phase === 'under' || (m.burrow.phase === 'emerging' && !m.burrow.clipStarted)));
        if (m.def.trail && m._visible && m.moveSpeed > 1) {
          m.trailT -= dt;
          if (m.trailT <= 0) { m.trailT = 0.18; G.fx.burst('ember', m.pos.x, 0.4, m.pos.z, { count: 1, speed: 0.5, light: false }); }
        }
      }
      this._updateDying(dt);
      this._heroBodies(dt);
      const now = G.time ? G.time.now : 0;
      for (let i = this.corpses.length - 1; i >= 0; i--) {
        const c = this.corpses[i];
        if (c.consumed || (now - c.t) > CORPSE_TIME) this.corpses.splice(i, 1);
      }
    }
    const t1 = performance.now();
    // ---------------------------------------------------------------- render
    const R = this.renderer;
    // flash strength for this frame from how many bodies flash in it (counted before any instance colour is written,
    // so the first frame of an AoE is already scaled): 1–3 bodies full strength, 25 bodies ≈ 1/3 (below the bloom
    // threshold on bone-white ghouls), never under FLASH.minK
    let nFlash = 0;
    for (let i = 0; i < L.length; i++) if (flashOf(L[i]) > 0.05) nFlash++;
    for (let i = 0; i < this.dying.length; i++) if (flashOf(this.dying[i]) > 0.05) nFlash++;
    this._flashN = nFlash;
    this._flashK = Math.max(FLASH.minK, Math.min(1, FLASH.crowd / Math.sqrt(Math.max(1, nFlash))));
    R.begin();
    let drawn = 0;
    const px = p ? p.pos.x : 0, pz = p ? p.pos.z : 0;
    const NEAR2 = 7.5 * 7.5;
    // pass 0: actors near the hero (they also cast the hero light's cube shadow), pass 1: everyone else
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < L.length; i++) {
        const m = L[i];
        if (pass === 0) {
          const h = (m.height || 1.5) * (m.scale || 1);
          m._visible = !m.hidden && R.visible(m.pos.x, h * 0.5, m.pos.z, h * 0.8 + 2.5);
          const dx = m.pos.x - px, dz = m.pos.z - pz;
          m._near = dx * dx + dz * dz < NEAR2;
        }
        if (!m._visible || m._near !== (pass === 0)) continue;
        this._look(m);
        if (R.draw(m)) drawn++;
        if (m.shieldT > 0) { const h = (m.height || 1.5) * (m.scale || 1); R.bubble(m.pos.x, h * 0.5, m.pos.z, Math.max(h * 0.62, m.radius * 1.6), Math.min(1, m.shieldT * 2) * (0.75 + 0.25 * Math.sin(G.time.realNow * 8))); }
      }
      for (let i = 0; i < this.dying.length; i++) {
        const m = this.dying[i];
        if (pass === 0) {
          const h = (m.height || 1.5) * (m.scale || 1);
          m._visible = R.visible(m.pos.x, h * 0.4, m.pos.z, h * 0.8 + 2.5);
          const dx = m.pos.x - px, dz = m.pos.z - pz;
          m._near = dx * dx + dz * dz < NEAR2;
        }
        if (!m._visible || m._near !== (pass === 0)) continue;
        this._look(m);
        const sc = m.scale;
        if (m.crumble !== undefined && m.deathStyle === 'ash') m.scale = sc * (0.4 + 0.6 * m.crumble);
        if (R.draw(m)) drawn++;
        m.scale = sc;
      }
      if (pass === 0) R.markNear();
    }
    R.end(dt);
    const t2 = performance.now();
    const s = this.stats;
    s.aiMs = s.aiMs * 0.9 + (t1 - t0) * 0.1;
    s.renderMs = s.renderMs * 0.9 + (t2 - t1) * 0.1;
    s.totalMs = s.aiMs + s.renderMs;
    s.live = L.length; s.drawn = drawn; s.corpses = this.corpses.length; s.dying = this.dying.length; s.full = full;
    s.loose = R.stats.loose;
  }
}
