// Gravecaller skills (DESIGN §4, Brief #33, #37, #40, #42, #44, #45): nine skills with their own behaviour, visuals
// (bone, shadow and a sickly green spectral light — src/skills/graveFx.js), sounds (skill_<id> via the skill:cast hook
// + the sub-sounds below), Essence costs and cooldowns, plus the behaviour-changing mods (talents / legendaries):
//   shardsPierce · skeletonsExplode · blastPull · lanceFan · curseSpread · shellBurst · golemTrio · wailDrain · legionMages
// Minions live in G.minions (src/skills/minions.js). Corpses: G.monsters.nearestCorpses / consumeCorpse (pass-2 contract);
// a corpse picked by a pending skill is reserved (c._graveReserved) so two casts never spend the same body.
// Essence: kills near the hero +4 (combat), every hero hit +0.5 (combat), every Bone Shards hit +GRAVE.boneShards.essence.
// Tunables: GRAVE below; legendary params: LEGENDARY_MODS (src/data/items/legendaries.js).
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { defineSkill } from './skillSystem.js';
import { LEGENDARY_MODS } from '../data/items/legendaries.js';
import { TALENT_PARAMS } from '../data/talents.js';
import { GraveFx, SIGIL } from './graveFx.js';
import { installMinions } from './minions.js';

export const GRAVECALLER_MODS = ['shardsPierce', 'skeletonsExplode', 'blastPull', 'lanceFan', 'curseSpread', 'shellBurst', 'golemTrio', 'wailDrain', 'legionMages'];

/** Every Gravecaller tunable in one place (costs in Essence, cooldowns in s, pct = % of one weapon hit). */
export const GRAVE = {
  // stagger 0 (pass 4): 3 shards × ~2.5 casts/s re-staggered any single target every frame — a rare elite never swung once
  // (0 damage taken in a 9 s elite fight); like Sunder, shards only nudge and enemies fight back — the dead do the tanking.
  // spreadDeg 14 → 18: a fan, not a shotgun — beyond ~4 m one shard reaches a lone target (all three hit a crowd), so the
  // Gravecaller's single-target damage comes from its skeletons / golem / curse, not from out-shooting the Ironclad's Sunder
  boneShards: { pct: 120, count: 3, spreadDeg: 18, speed: 27, range: 14, radius: 0.42, scale: 1.7, essence: 1, clipSpeed: 1.4, basePierce: 1,
    knockback: 0.3, stagger: 0, pierce: { range: 18, scale: 2.1 } },
  bonewake: { cost: 14, cooldown: 0.2, range: 18, searchR: 5.5, heroR: 7, max: 8, clipSpeed: 1.75 },   // pass 4: 1.35 → 1.75 (a raise is a snap of the hand, not a ritual: 13 raises cost 6 s of the first horde)
  carrionBlast: { cost: 18, cooldown: 0.5, range: 18, searchR: 5.5, maxCorpses: 8, radius: 3.3, corpsePct: 0.55, pct: 120, chainDelay: 0.075,
    knockback: 2.4, pullTime: 0.32 },
  marrowLance: { cost: 16, pct: 290, speed: 32, range: 22, radius: 0.6, knockback: 1.6, stagger: 0.35, scale: 1.3, clipSpeed: 0.9 },
  wiltingCurse: { cost: 15, cooldown: 1.5, range: 18, radius: 4.6, dur: 8, linger: 3, spreadN: 3, spreadR: 6.5 },
  ossuaryShell: { cost: 25, cooldown: 14, dur: 12, absorbPct: 35, bones: 6, orbitR: 1.8, spin: 3.8, pct: 45, hitEvery: 0.45, knockback: 0.7,
    burst: { pct: 140, range: 10, speed: 22 } },
  barrowGolem: { cost: 35, cooldown: 6, range: 12, tauntR: 8, trio: { r: 1.9 } },
  dreadWail: { cost: 25, cooldown: 10, radius: 8, fear: 3.2, pct: 50, drain: { tick: 0.5, essence: 0.7, dmgPct: 14 } },
  paleLegion: { cost: 50, cooldown: 30, radius: 13, ttl: 15, max: 20, wave: 16 },
};

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const params = (mod) => (LEGENDARY_MODS[mod] && LEGENDARY_MODS[mod].params) || {};
const bossLike = (a) => a && (a.kind === 'boss' || a.rank === 'miniboss' || a.rank === 'boss');
const isEnemy = (a) => a && a.alive && a.faction === 'enemy' && !a.untargetable;
const play = (id, x, z, o) => G.audio?.play(id, { x, z, ...o });
const now = () => (G.time ? G.time.now : 0);
const _v = { x: 0, y: 0, z: 0 };

/** Counters for tests and the dev panel. */
export const GC = {
  fx: null,
  counters: { shardCasts: 0, shardHits: 0, raised: 0, replaced: 0, blasts: 0, blastCorpses: 0, blastHits: 0, pulled: 0, lances: 0, lanceHits: 0,
    curses: 0, cursed: 0, spread: 0, shells: 0, shellHits: 0, shellBursts: 0, golems: 0, wails: 0, feared: 0, drained: 0, legion: 0, mages: 0,
    explosions: 0, denied: 0 },
};

// ================================================================================================ helpers
/** Left hand (the clawing cast hand) world position, fallback: in front of the chest. */
function handPos(p, out = _v) {
  const s = p.model && p.model.sockets && p.model.sockets.socket_offhand_L;
  if (s && s.getWorldPosition) {
    const w = s.getWorldPosition(handPos._w || (handPos._w = new (p.pos.constructor)()));
    out.x = w.x; out.y = Math.max(0.7, w.y - (p.pos.y || 0)); out.z = w.z;
  } else { out.x = p.pos.x + Math.sin(p.rot) * 0.5; out.y = 1.25; out.z = p.pos.z + Math.cos(p.rot) * 0.5; }
  return out;
}

let denyT = -9;
/** Refuse a cast with a message (rate-limited toast + error sound). Always returns false. */
function deny(msg) {
  const t = G.time ? G.time.realNow : 0;
  GC.counters.denied++;
  if (t - denyT > 1.2) { denyT = t; G.ui?.toast?.(msg, 1.8); G.audio?.play('ui_error'); }
  return false;
}

/** The cast point a skill will use (castSkill clamps 'point' skills to their range the same way). */
function clampPoint(def, point, target) {
  const p = G.player;
  let x = target && target.pos ? target.pos.x : point ? point.x : p.pos.x + Math.sin(p.rot) * 2;
  let z = target && target.pos ? target.pos.z : point ? point.z : p.pos.z + Math.cos(p.rot) * 2;
  const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
  if (def.range > 0 && d > def.range) { x = p.pos.x + dx / d * def.range; z = p.pos.z + dz / d * def.range; }
  return { x, z };
}

/** Unreserved, unconsumed corpses within r of (x, z), nearest first. */
function freeCorpses(x, z, r, n = 1) {
  const M = G.monsters;
  if (!M) return [];
  const out = [];
  for (const c of M.corpses) {
    if (c.consumed || c._graveReserved) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d <= r) out.push({ c, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, n).map((e) => e.c);
}

function reserve(c) { Object.defineProperty(c, '_graveReserved', { value: true, writable: true, enumerable: false, configurable: true }); }

/** Spend a reserved corpse: consume it (it sinks) — `burst` also throws its body apart and hides it at once. */
function spendCorpse(c, burst = false) {
  const M = G.monsters;
  if (!M || !c) return;
  const m = c._m;
  const same = m && m.corpse === c && !c.consumed;
  if (same && burst && M.renderer && M.renderer.breakApart) {
    try { M.renderer.breakApart(m, { strength: 5.5, up: 5.5, spin: 13, life: 3.2 }); } catch (e) { /* cosmetic */ }
  }
  if (!c.consumed) M.consumeCorpse(c);
  if (same && burst) { m.sinkT = 2.45; m.yOff = -4; }   // the body is gone this frame (its parts fly)
}

/** One feel package for a skill hit: hit-stop + shake, a little stronger the more it killed. */
function skillFeel(hits, hs, shake) {
  const n = hits ? hits.length : 0;
  let kills = 0;
  if (hits) for (const h of hits) if (!h.alive) kills++;
  const boost = Math.min(1, kills / 10);
  if (hs && n) G.combat?.requestHitStop(Math.min(0.1, hs + 0.02 * boost), true);
  if (shake) G.cam?.shake(Math.min(0.8, shake[0] * (n ? 1 + 0.3 * boost : 0.7)), shake[1]);
}

/** A green spectral trail behind a projectile (projectiles are pooled: the token pins this flight). */
function wispTrail(pr, preset = 'grave_wisp', every = 0.045, scale = 0.6) {
  if (!pr) return;
  const tok = pr.data;
  let t = 0;
  G.skills.addTask((dt) => {
    if (!pr.alive || pr.data !== tok) return false;
    t -= dt;
    if (t <= 0) { t = every; G.fx.burst(preset, pr.x, pr.y, pr.z, { count: 1, scale, speed: 0.4, light: false }); }
    return true;
  });
}

let sndT = {};
/** Rate-limited positional sound (many hits in one frame → one voice). */
function playLimited(id, x, z, gap = 0.06, o) {
  const t = G.time ? G.time.realNow : 0;
  if (t - (sndT[id] || -9) < gap) return;
  sndT[id] = t;
  play(id, x, z, o);
}

/** Green light-up of a spot (raise / flare): burst + column + light. */
function greenFlare(x, z, { column = 4.5, light = 12, scale = 1, lightOn = true } = {}) {
  G.fx.burst('grave_flare', x, 0.7, z, { scale, light: false });
  if (column) G.fx.column?.(x, z, { color: 0x3ad064, height: column, dur: 0.5, width: 0.9 * scale, intensity: 0.75 });
  if (lightOn && light) G.fx.lightFlash(x, 1.6, z, 0x5aff8a, light, 8, 0.35);
}

// ================================================================================================ Bone Shards
defineSkill({
  id: 'boneShards', cls: 'gravecaller', name: 'Bone Shards', unlockLevel: 1, cost: 0, cooldown: 0, element: 'physical',
  tags: ['spell', 'projectile'], targeting: 'point', range: GRAVE.boneShards.range, clip: 'Cast', clipSpeed: GRAVE.boneShards.clipSpeed,
  recover: 0.04, cadence: 0.92,
  describe(t) {
    const S = GRAVE.boneShards;
    return `Hurl a fan of ${S.count} bone shards, each dealing ${t.dmg(S.pct)} physical damage and splintering through the first enemy it strikes. Every hit yields ${S.essence + 0.5} Essence.`
      + (t.has('shardsPierce') ? ' Piercing Shards: the shards fly further and pierce through every enemy in their path.' : '');
  },
  impact(ctx) {
    const S = GRAVE.boneShards, p = ctx.caster;
    const pierce = ctx.has('shardsPierce');
    const h = handPos(p);
    const base = p.rot;
    GC.counters.shardCasts++;
    G.fx.burst('grave_wisp', h.x, h.y, h.z, { count: 5, scale: 0.7, light: false });
    G.fx.burst('bone', h.x, h.y, h.z, { count: 4, scale: 0.5, speed: 0.5, light: false });
    for (let i = 0; i < S.count; i++) {
      const a = base + (S.count > 1 ? (i - (S.count - 1) / 2) * S.spreadDeg * DEG : 0);
      const dx = Math.sin(a), dz = Math.cos(a);
      const pr = G.combat.projectiles.spawn({
        owner: p, faction: 'hero', pos: { x: h.x + dx * 0.2, y: 1.2, z: h.z + dz * 0.2 }, dir: { x: dx, z: dz },
        speed: S.speed, range: pierce ? S.pierce.range : S.range, radius: S.radius, pierce: pierce ? true : S.basePierce, visual: 'boneShard',
        scale: pierce ? S.pierce.scale : S.scale, sound: false, data: { gc: 'shard' },
        hit: ctx.hit(S.pct, { knockback: pierce ? 0.3 : S.knockback, stagger: S.stagger, skillId: 'boneShards' }),
        onHit: (t) => {
          GC.counters.shardHits++;
          p.gain(S.essence);
          playLimited('skill_boneShards_impact', t.pos.x, t.pos.z, 0.05);
          if (pierce) G.fx.burst('bone', t.pos.x, 1.0, t.pos.z, { count: 5, scale: 0.6, light: false });
        },
      });
      wispTrail(pr, pierce ? 'grave_soul' : 'grave_wisp', pierce ? 0.03 : 0.05, pierce ? 0.8 : 0.55);
    }
    if (ctx.has('shardChoir') && GC.counters.shardCasts % TALENT_PARAMS.shardChoir.every === 0) shardChoir(ctx);
  },
});

/** Splitterchor: die Echos werfen mit. */
function shardChoir(ctx) {
  const C = TALENT_PARAMS.shardChoir, S = GRAVE.boneShards;
  const list = (G.minions?.actors() || []).filter((m) => Math.hypot(m.pos.x - ctx.x, m.pos.z - ctx.z) < S.range + 4).slice(0, C.echoes);
  list.forEach((m, i) => ctx.after(0.04 * i, () => {
    if (!m.alive) return;
    const dx = ctx.x - m.pos.x, dz = ctx.z - m.pos.z, l = Math.hypot(dx, dz) || 1;
    const pr = G.combat.projectiles.spawn({ owner: ctx.caster, faction: 'hero', pos: { x: m.pos.x + dx / l * 0.5, y: 1.2, z: m.pos.z + dz / l * 0.5 }, dir: { x: dx / l, z: dz / l }, speed: S.speed, range: S.range,
      radius: S.radius, pierce: S.basePierce, visual: 'boneShard', scale: S.scale, sound: false, data: { gc: 'choir' }, hit: ctx.hit(C.pct, { knockback: 0.2, skillId: 'shardChoir', modProc: true }) });
    wispTrail(pr, 'grave_soul', 0.05, 0.6);
    greenFlare(m.pos.x, m.pos.z, { column: 0, scale: 0.5, lightOn: false });
  }));
}

// ================================================================================================ Bonewake
/** Corpse Bonewake would raise from (cursor first, then near the hero). */
function bonewakeCorpse(x, z) {
  const B = GRAVE.bonewake, p = G.player;
  return freeCorpses(x, z, B.searchR, 1)[0] || freeCorpses(p.pos.x, p.pos.z, B.heroR, 1)[0] || null;
}

/** The rising: ground sigil, ribs clawing out and closing, soul link from the hand, bone dust. */
function riseFx(x, z, { delay = 0.06, scale = 1, link = true } = {}) {
  const fx = GC.fx;
  fx.sigils.add(x, z, { style: SIGIL.raise, r0: 0.4 * scale, r: 1.55 * scale, dur: 1.9, fadeOut: 0.7, spin: 1.1, intensity: 1.15 });
  fx.ribs.ring(x, z, { n: 7, r: 0.85 * scale, h: 1.15 * scale, hold: 0.55, delay });
  G.fx.burst('grave_soul', x, 0.2, z, { count: 10, light: false });
  G.fx.burst('dust', x, 0.1, z, { count: 8, scale: 0.9, light: false });
  G.fx.decal('crack', x, z, { size: 2.3 * scale, color: 0x5a7a62, life: 12 });
  if (link) {
    const p = G.player, h = handPos(p);
    fx.streak(h.x, h.y, h.z, x, 0.6, z, { n: 9, preset: 'grave_wisp', scale: 0.55 });
  }
}

/** The ash rising: fiery ground sigil, crackling embers, smoke wisps and burning soul trail. */
function riseFxAsh(x, z, { delay = 0.06, scale = 1, link = true } = {}) {
  const fx = GC.fx;
  fx.sigils.add(x, z, { style: SIGIL.raise, r0: 0.4 * scale, r: 1.55 * scale, dur: 1.9, fadeOut: 0.7, spin: 1.1, intensity: 1.45, color: 0xff6622 });
  fx.ribs.ring(x, z, { n: 7, r: 0.85 * scale, h: 1.15 * scale, hold: 0.55, delay });
  G.fx.burst('fire', x, 0.3, z, { count: 12, light: true });
  G.fx.burst('ember', x, 0.4, z, { count: 16, speed: 1.6 });
  G.fx.burst('smoke', x, 0.6, z, { count: 8, scale: 1.1 });
  G.fx.decal('scorch', x, z, { size: 2.4 * scale, life: 12 });
  if (link) {
    const p = G.player, h = handPos(p);
    fx.streak(h.x, h.y, h.z, x, 0.6, z, { n: 9, preset: 'grave_wisp', scale: 0.55 });
  }
}

/** Impact of a raise: the skeleton claws out of the ground in a green flare. */
function raiseBurst(x, z, opts = {}) {
  greenFlare(x, z, opts);
  G.fx.burst('grave_bone_rise', x, 0.1, z, { light: false, scale: opts.scale || 1 });
  G.fx.shockwave(x, z, { radius: 1.6 * (opts.scale || 1), color: 0x46e070, dur: 0.35, intensity: 0.7, light: false, dust: true });
}

/** Impact of an ash raise: the Aschekrieger claws out in a blast of fire and cinders. */
function raiseBurstAsh(x, z, opts = {}) {
  G.fx.burst('fire', x, 0.6, z, { count: 18, light: true, scale: opts.scale || 1 });
  G.fx.burst('ember', x, 0.8, z, { count: 24, speed: 2.2, scale: opts.scale || 1 });
  G.fx.burst('smoke', x, 0.9, z, { count: 10, scale: 1.25 });
  G.fx.shockwave(x, z, { radius: 1.7 * (opts.scale || 1), color: 0xff5511, dur: 0.35, intensity: 0.9, light: true, dust: true });
  G.audio?.play?.('world_campfire_ignite', { x, z });
  G.audio?.play?.('mon_skeleton_rise', { x, z });
}

function raiseSkeleton(ctx) {
  const d = ctx.data;
  if (d.raised || !d.spot) return;
  d.raised = true;
  const B = GRAVE.bonewake, M = G.minions;
  const { x, z } = d.spot;
  const isAsh = d.corpse && (d.corpse.kind === 'ash' || d.corpse.charred || d.corpse.style === 'ash' || d.corpse.style === 'embers');
  if (d.corpse) spendCorpse(d.corpse, false);
  // at the cap the oldest warrior (skeleton or ashWarrior) crumbles and the new one takes its place
  while (M.count('warriors') >= M.warriorCap()) {
    const o = M.oldest('warriors');
    if (!o) break;
    G.fx.burst('bone', o.m.pos.x, 0.8, o.m.pos.z, { count: 10, light: false });
    G.fx.burst(o.kind === 'ashWarrior' ? 'ember' : 'grave_wisp', o.m.pos.x, 0.6, o.m.pos.z, { count: 6, light: false });
    M.dismiss(o.m, 'collapse');
    GC.counters.replaced++;
  }
  const minionType = isAsh ? 'ashWarrior' : 'skeleton';
  const solo = G.skills.hasMod(G.player, 'soloVoice');
  const m = M.raise(minionType, x, z, { kind: minionType, scale: solo ? TALENT_PARAMS.soloVoice.scale : 1 });
  if (m) {
    GC.counters.raised++;
    if (isAsh) {
      G.ui?.toast?.('🔥 Glutkrieger aus der Glut erweckt!', 2.2);
    }
  }
  if (isAsh) {
    raiseBurstAsh(x, z);
  } else {
    raiseBurst(x, z);
  }
  G.cam?.shake(0.12, 0.14);
}

defineSkill({
  id: 'bonewake', cls: 'gravecaller', name: 'Bonewake', unlockLevel: 1, cost: GRAVE.bonewake.cost, cooldown: GRAVE.bonewake.cooldown,
  element: 'physical', tags: ['spell', 'summon'], targeting: 'point', range: GRAVE.bonewake.range, clip: 'Summon',
  clipSpeed: GRAVE.bonewake.clipSpeed, recover: 0.04, cadence: 0.8,
  describe(t) {
    const B = GRAVE.bonewake;
    return `Erwecke einen Skelettkrieger aus einer Leiche oder einen qualmenden Glutkrieger aus Glutüberresten. Bis zu ${B.max} Krieger kämpfen an deiner Seite; neue Erweckungen ersetzen den ältesten Diener.`
      + (t.has('skeletonsExplode') ? ` Krone der zerbrechlichen Könige: Diener explodieren beim Tod für ${t.dmg(params('skeletonsExplode').dmgPct || 120)} Schattenschaden.` : '');
  },
  canCast(point, target) {
    const pt = clampPoint(this, point, target);
    return bonewakeCorpse(pt.x, pt.z) ? true : deny('Kein Gefallener in der Nähe, dessen Echo du rufen kannst');
  },
  cast(ctx) {
    const c = bonewakeCorpse(ctx.x, ctx.z);
    if (!c) return;
    reserve(c);
    ctx.data.corpse = c;
    ctx.data.spot = { x: c.x, z: c.z };
    if (Math.hypot(c.x - ctx.caster.pos.x, c.z - ctx.caster.pos.z) > 0.5) ctx.caster.faceTo(c.x, c.z);
    if (c.kind === 'ash' || c.charred || c.style === 'ash' || c.style === 'embers') {
      riseFxAsh(c.x, c.z);
    } else {
      riseFx(c.x, c.z);
    }
  },
  impact(ctx) { raiseSkeleton(ctx); },
  cancel(ctx) { raiseSkeleton(ctx); },   // a dodge does not waste the corpse and the Essence: it rises anyway
  noRefund: true,                         // ...so the generic pre-impact dodge refund (skillSystem._onDodge) does not apply
});

// ================================================================================================ Carrion Blast
function blastCorpses(x, z) { const C = GRAVE.carrionBlast; return freeCorpses(x, z, C.searchR, C.maxCorpses); }

function explodeCorpse(ctx, c, i) {
  const C = GRAVE.carrionBlast, p = ctx.caster;
  const x = c.x, z = c.z;
  const isAsh = c.kind === 'ash' || c.charred || c.style === 'ash' || c.style === 'embers';
  spendCorpse(c, true);
  const corpseDmg = (c.maxHp || 10) * C.corpsePct * ctx.dmgMul;
  const hits = G.combat.aoe(x, z, C.radius, 'enemy', () => {
    const h = ctx.hit(C.pct, { knockback: C.knockback, origin: { x, z }, deathStyle: isAsh ? 'ash' : 'explode', noHitStop: true, noShake: true, skillId: 'carrionBlast', element: isAsh ? 'fire' : 'shadow' });
    h.amount += corpseDmg;
    return h;
  }, { numbers: 5 });
  GC.counters.blastCorpses++;
  GC.counters.blastHits += hits.length;
  const k = Math.max(0.45, 1 / Math.sqrt(i + 1));
  if (isAsh) {
    G.fx.burst('fire', x, 0.7, z, { count: 18, light: true });
    G.fx.burst('ember', x, 0.9, z, { count: 24, speed: 2.2 });
    G.fx.burst('smoke', x, 0.9, z, { count: 8, scale: 1.4 });
    G.fx.shockwave(x, z, { radius: C.radius + 0.4, color: 0xff5511, dur: 0.4, intensity: 1.0, light: true });
    G.fx.decal('scorch', x, z, { size: 3.2, life: 14 });
    G.audio?.play?.('skill_emberComet_impact', { x, z });
  } else {
    G.fx.burst('grave_blast', x, 0.6, z, { scale: 1.05, light: i < 2 });
    G.fx.burst('gore', x, 0.8, z, { count: Math.round(14 * k) });
    GC.fx.sigils.add(x, z, { style: SIGIL.blast, r0: 0.4, r: C.radius + 0.5, dur: 0.45, fadeOut: 0.3, fadeIn: 0.03, intensity: 1.2, ease: 'out' });
    G.fx.shockwave(x, z, { radius: C.radius + 0.4, color: 0x3aff6a, dur: 0.4, intensity: 0.85, light: false, debris: i < 3 ? 3 : 0 });
    G.fx.decal('scorch', x, z, { size: 2.8, color: 0x1a2a1e, life: 14, glow: 0 });   // a cold, dead burn (no molten embers)
  }
  if (i < 3) G.fx.lightFlash(x, 1.4, z, isAsh ? 0xff7722 : 0x4aff7a, 16, 9, 0.3);
  play('skill_carrionBlast_explode', x, z, { vol: i < 4 ? 1 : 0.6 });
  if (i === 0) skillFeel(hits, 0.05, [0.32, 0.3]);
  else G.cam?.shake(0.2 * k + 0.08, 0.22);
}

defineSkill({
  id: 'carrionBlast', cls: 'gravecaller', name: 'Carrion Blast', unlockLevel: 4, cost: GRAVE.carrionBlast.cost, cooldown: GRAVE.carrionBlast.cooldown,
  element: 'shadow', tags: ['spell', 'aoe'], targeting: 'point', range: GRAVE.carrionBlast.range, clip: 'Cast', clipSpeed: 1.15, recover: 0.04,
  describe(t) {
    const C = GRAVE.carrionBlast;
    return `Up to ${C.maxCorpses} corpses near the cursor burst one after another: each deals ${Math.round(C.corpsePct * 100)}% of the dead creature's life plus ${t.dmg(C.pct)} as shadow damage within ${C.radius} m.`
      + (t.has('blastPull') ? ` Gravemaw Amulet: enemies within ${params('blastPull').pullRadius || 7} m are dragged to the corpse before it bursts.` : '');
  },
  canCast(point, target) {
    const pt = clampPoint(this, point, target);
    return blastCorpses(pt.x, pt.z).length ? true : deny('No corpses to detonate');
  },
  cast(ctx) {
    const list = blastCorpses(ctx.x, ctx.z);
    for (const c of list) reserve(c);
    ctx.data.list = list;
    GC.counters.blasts++;
    // the dead swell: a dark pulse at every chosen corpse during the wind-up
    for (const c of list) G.fx.burst('grave_wisp', c.x, 0.3, c.z, { count: 4, light: false });
  },
  impact(ctx) {
    const C = GRAVE.carrionBlast;
    const list = ctx.data.list || [];
    if (!list.length) return;
    const pull = ctx.has('blastPull');
    let base = 0.02;
    if (pull) {
      const R = params('blastPull').pullRadius || 7;
      base = C.pullTime + 0.04;
      const taken = new Set();
      for (const c of list) {
        GC.fx.sigils.add(c.x, c.z, { style: SIGIL.wave, r0: R, r: 0.6, dur: C.pullTime + 0.05, fadeIn: 0.04, fadeOut: 0.12, intensity: 1.2, ease: 'linear' });
        G.fx.ring(c.x, c.z, 0x6aff8a, 0.8, C.pullTime, { startRadius: R, thickness: 0.22, intensity: 1.4 });
        for (const m of G.spatial.queryCircle(c.x, c.z, R, 'enemy', [])) {
          if (taken.has(m) || bossLike(m) || !isEnemy(m)) continue;
          taken.add(m);
          const d = Math.hypot(m.pos.x - c.x, m.pos.z - c.z);
          if (d > 0.9) G.skills.motion.pull(m, c.x, c.z, C.pullTime, 0.5 + Math.random() * 0.6);
          G.combat.status.apply(m, { stun: { dur: C.pullTime + 0.3 } }, ctx.caster);
          GC.counters.pulled++;
        }
      }
    }
    list.forEach((c, i) => ctx.after(base + i * C.chainDelay, () => explodeCorpse(ctx, c, i)));
  },
  cancel(ctx) { for (const c of ctx.data.list || []) if (c) c._graveReserved = false; },
});

// ================================================================================================ Marrow Lance
defineSkill({
  id: 'marrowLance', cls: 'gravecaller', name: 'Marrow Lance', unlockLevel: 6, cost: GRAVE.marrowLance.cost, cooldown: 0, element: 'physical',
  tags: ['spell', 'projectile'], targeting: 'point', range: 0, clip: 'Cast', clipSpeed: GRAVE.marrowLance.clipSpeed, recover: 0.05,
  describe(t) {
    const L = GRAVE.marrowLance;
    return `Drive a spear of marrow through everything in a line: ${t.dmg(L.pct)} physical damage to every enemy it pierces, hurling them back.`
      + (t.has('lanceFan') ? ` Marrowlord's Grip: ${params('lanceFan').count || 5} lances fly in a fan.` : '');
  },
  impact(ctx) {
    const L = GRAVE.marrowLance, p = ctx.caster;
    const fan = ctx.has('lanceFan');
    const n = fan ? (params('lanceFan').count || 5) : 1;
    const spread = fan ? (params('lanceFan').spreadDeg || 40) * DEG : 0;
    const h = handPos(p);
    G.fx.burst('grave_flare', h.x, h.y, h.z, { scale: 0.55, light: false });
    G.fx.burst('bone', h.x, h.y, h.z, { count: 6, scale: 0.6, light: false });
    G.fx.lightFlash(h.x, h.y, h.z, 0x6aff8a, 8, 6, 0.2);
    G.cam?.punch(Math.sin(p.rot), Math.cos(p.rot), 0.25);
    for (let i = 0; i < n; i++) {
      const a = p.rot + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
      const dx = Math.sin(a), dz = Math.cos(a);
      GC.counters.lances++;
      const pr = G.combat.projectiles.spawn({
        owner: p, faction: 'hero', pos: { x: h.x + dx * 0.3, y: 1.25, z: h.z + dz * 0.3 }, dir: { x: dx, z: dz }, speed: L.speed, range: L.range,
        radius: L.radius, pierce: true, visual: 'marrowLance', scale: L.scale, sound: false, data: { gc: 'lance' },
        hit: ctx.hit(L.pct, { knockback: L.knockback, stagger: L.stagger, heavy: true, noHitStop: true, skillId: 'marrowLance' }),
        onHit: (t) => {
          GC.counters.lanceHits++;
          playLimited('skill_marrowLance_impact', t.pos.x, t.pos.z, 0.05);
          G.fx.burst('bone', t.pos.x, 1.1, t.pos.z, { count: 6, scale: 0.7, light: false });
          G.fx.burst('blood', t.pos.x, 1.1, t.pos.z, { count: 6, dir: { x: dx, y: 0.2, z: dz }, light: false });
          if (!t.alive) G.combat.requestHitStop?.(0.03);
        },
      });
      wispTrail(pr, 'grave_wisp', 0.03, 0.75);
    }
    if (ctx.has('lanceEcho')) {   // Rückhall: vom Ende der Bahn zurück zum Echorufer
      const E = TALENT_PARAMS.lanceEcho;
      let far = L.range;
      const dx = Math.sin(p.rot), dz = Math.cos(p.rot), x0 = p.pos.x, z0 = p.pos.z;
      if (G.nav) for (let s = 1; s <= L.range; s += 0.5) if (!G.nav.isWalkable(x0 + dx * s, z0 + dz * s)) { far = Math.max(2, s - 0.5); break; }
      ctx.after(E.delay + far / L.speed, () => {
        const x = x0 + dx * far, z = z0 + dz * far, hx = ctx.caster.pos.x - x, hz = ctx.caster.pos.z - z, l = Math.hypot(hx, hz) || 1;
        greenFlare(x, z, { column: 2.5, light: 8, scale: 0.8 });
        const back = G.combat.projectiles.spawn({ owner: p, faction: 'hero', pos: { x, y: 1.25, z }, dir: { x: hx / l, z: hz / l }, speed: L.speed, range: Math.max(4, l), radius: L.radius, pierce: true,
          visual: 'marrowLance', scale: L.scale * 0.85, sound: false, data: { gc: 'lanceEcho' }, hit: ctx.hit(L.pct * E.pct / 100, { knockback: 0.4, stagger: 0.2, noHitStop: true, skillId: 'marrowLance' }),
          onHit: (t) => { playLimited('skill_marrowLance_impact', t.pos.x, t.pos.z, 0.06, { vol: 0.7 }); G.fx.burst('bone', t.pos.x, 1.1, t.pos.z, { count: 4, scale: 0.6, light: false }); } });
        wispTrail(back, 'grave_soul', 0.03, 0.7);
      });
    }
  },
});

// ================================================================================================ Wilting Curse
/** Für die Talente (src/combat/talentMods.js): stören, prüfen, Hülle verlängern. */
export function disturb(m, dur, src) { return curse(m, dur, src); }
export function disturbed() { return cursed; }
export function feedShell(add, cap, lifePct) {
  const p = G.player;
  if (!shell.on || !p || p.shield !== shell.shieldRef) return false;
  const more = Math.min(add, cap - (shell.extended || 0));
  if (more > 0) {
    shell.extended = (shell.extended || 0) + more; shell.until += more; p.shield.t += more;
    const b = G.stats.buffs.find((x) => x.id === 'ossuaryShell');
    if (b) { b.t += more; b.dur = Math.max(b.dur, b.t); }
  }
  p.shield.amount = Math.min(p.shield.max, p.shield.amount + p.maxHp * lifePct / 100);
  return true;
}

/** Cursed enemies: actor → {id, until, ring (ground sigil handle)}. */
const cursed = new Map();

function curse(m, dur, src) {
  if (!isEnemy(m)) return false;
  G.combat.status.apply(m, { weaken: { dur } }, src || G.player);
  let e = cursed.get(m);
  const fresh = !e || e.id !== m.id;
  if (fresh) {
    if (e && e.ring) e.ring.remove();
    e = { id: m.id, until: now() + dur, ring: GC.fx.sigils.add(m.pos.x, m.pos.z, { style: SIGIL.curse, r: Math.max(0.7, (m.radius || 0.4) * 1.7), dur: 0, fadeIn: 0.2, fadeOut: 0.35, spin: 1.4, intensity: 0.55, follow: m }) };
    cursed.set(m, e);
    G.fx.burst('grave_curse', m.pos.x, 0, m.pos.z, { count: 5, radius: 0.4, light: false });
    GC.counters.cursed++;
  } else e.until = Math.max(e.until, now() + dur);
  return fresh;
}

function curseUpdate() {
  const t = now();
  const marks = GC._marks || (GC._marks = []);
  marks.length = 0;
  for (const [m, e] of cursed) {
    const ok = m.alive && m.id === e.id && t < e.until && m.status && m.status.has && m.status.has('weaken');
    if (!ok) { if (e.ring) e.ring.remove(); cursed.delete(m); continue; }
    marks.push({ a: m, alpha: Math.min(1, (e.until - t) / 0.6) });
  }
  GC.fx.marks.feed(marks);
}

function clearCurses() { for (const e of cursed.values()) if (e.ring) e.ring.remove(); cursed.clear(); GC.fx?.marks.feed([]); }

defineSkill({
  id: 'wiltingCurse', cls: 'gravecaller', name: 'Wilting Curse', unlockLevel: 8, cost: GRAVE.wiltingCurse.cost, cooldown: GRAVE.wiltingCurse.cooldown,
  element: 'shadow', tags: ['spell', 'curse', 'aoe'], targeting: 'point', range: GRAVE.wiltingCurse.range, clip: 'Cast', clipSpeed: 1.1, recover: 0.04,
  describe(t) {
    const W = GRAVE.wiltingCurse;
    return `Curse the ground (${W.radius} m) for ${W.linger} s: every enemy in it wilts for ${W.dur} s — it deals 30% less damage and takes 15% more.`
      + (t.has('curseSpread') ? ` Spreading Blight: when a cursed enemy dies, the curse leaps to ${W.spreadN} enemies nearby.` : '');
  },
  impact(ctx) {
    const W = GRAVE.wiltingCurse, p = ctx.caster;
    const x = ctx.x, z = ctx.z;
    GC.counters.curses++;
    GC.fx.sigils.add(x, z, { style: SIGIL.curse, r0: 0.6, r: W.radius, dur: W.linger + 0.4, fadeIn: 0.15, fadeOut: 0.6, spin: 0.7, intensity: 1.15 });
    G.fx.burst('grave_curse', x, 0, z, { count: 34, radius: W.radius * 0.75, light: false });
    G.fx.burst('shadow', x, 0.3, z, { count: 10, light: false });
    G.fx.lightFlash(x, 1.5, z, 0x8a5aff, 9, W.radius * 1.6, 0.4);
    const h = handPos(p);
    GC.fx.streak(h.x, h.y, h.z, x, 0.8, z, { n: 10, preset: 'grave_curse', scale: 0.5 });
    const hits = G.spatial.queryCircle(x, z, W.radius, 'enemy', []);
    for (const m of hits) curse(m, W.dur, p);
    // the cursed ground lingers: whatever walks in wilts too
    let t = 0, tick = 0;
    G.skills.addTask((dt) => {
      t += dt; tick -= dt;
      if (tick <= 0) {
        tick = 0.25;
        for (const m of G.spatial.queryCircle(x, z, W.radius, 'enemy', [])) { const e = cursed.get(m); if (!e || e.id !== m.id) curse(m, W.dur, p); }
        G.fx.burst('grave_curse', x, 0, z, { count: 3, radius: W.radius * 0.8, light: false });
      }
      return t < W.linger;
    });
  },
});

// ================================================================================================ Ossuary Shell
const shell = { on: false, st: null, shieldRef: null, loop: null, hitT: new Map(), until: 0, tickT: 0 };

function shellEnd(reason) {
  if (!shell.on) return;
  shell.on = false;
  const p = G.player;
  const st = shell.st;
  if (st) {
    st.alive = false;
    GC.fx.bones.detach(st);
    // the bones scatter
    const bp = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < st.n; i++) {
      GC.fx.bones.bonePos(st, i, bp);
      G.fx.debris('bone', bp.x, bp.y, bp.z, { count: 1, strength: 4 });
    }
  }
  shell.loop?.stop?.(0.2); shell.loop = null;
  if (G.stats?.hasBuff('ossuaryShell')) G.stats.removeBuff('ossuaryShell', reason === 'expired');
  if (p && p.shield && p.shield === shell.shieldRef && reason !== 'broken') p.shield = null;
  shell.shieldRef = null;
  if (p && (reason === 'broken' || reason === 'expired')) {
    play('skill_ossuaryShell_break', p.pos.x, p.pos.z);
    G.fx.burst('bone', p.pos.x, 1.0, p.pos.z, { count: 16, light: false });
  }
  if (p && reason === 'broken' && G.skills.hasMod(p, 'shellBurst')) shellBurst(p);
}

function shellBurst(p) {
  const B = GRAVE.ossuaryShell.burst;
  const n = params('shellBurst').spears || 12;
  GC.counters.shellBursts++;
  const x = p.pos.x, z = p.pos.z;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Math.random() * 0.1;
    const dx = Math.sin(a), dz = Math.cos(a);
    const pr = G.combat.projectiles.spawn({
      owner: p, faction: 'hero', pos: { x: x + dx * 0.6, y: 1.0, z: z + dz * 0.6 }, dir: { x: dx, z: dz }, speed: B.speed, range: B.range,
      radius: 0.5, pierce: true, visual: 'marrowLance', scale: 0.9, sound: false, data: { gc: 'shellSpear' },
      hit: { source: p, amount: G.combat.weaponHit(p, B.pct), element: 'physical', knockback: 1.6, stagger: 0.3, skillId: 'shellBurst', modProc: true },
      onHit: (t) => { playLimited('skill_marrowLance_impact', t.pos.x, t.pos.z, 0.06); G.fx.burst('bone', t.pos.x, 1.0, t.pos.z, { count: 4, light: false }); },
    });
    wispTrail(pr, 'grave_wisp', 0.05, 0.55);
  }
  GC.fx.ribs.burst(x, z, { n: 10, r: 1.6, h: 1.3, hold: 0.3 });
  GC.fx.sigils.add(x, z, { style: SIGIL.blast, r0: 0.6, r: 4, dur: 0.5, fadeIn: 0.03, fadeOut: 0.3, intensity: 1.2 });
  greenFlare(x, z, { column: 0, light: 14 });
  G.cam?.shake(0.32, 0.3);
}

function shellUpdate(dt) {
  if (!shell.on) return;
  const p = G.player, st = shell.st, S = GRAVE.ossuaryShell;
  if (!p || !p.alive) { shellEnd('death'); return; }
  if (p.shield !== shell.shieldRef) { shellEnd(p.shield ? 'replaced' : 'broken'); return; }
  if (now() >= shell.until) { shellEnd('expired'); return; }
  st.phase += S.spin * dt;
  st.k = Math.min(1, st.k + dt * 3.5);
  shell.loop?.setPos?.(p.pos.x, p.pos.z);
  shell.tickT -= dt;
  if (shell.tickT > 0 || st.k < 0.6) return;
  shell.tickT = 0.08;
  const t = now();
  const R = st.r * st.k;
  for (const m of G.spatial.queryCircle(p.pos.x, p.pos.z, R + 1.1, 'enemy', [])) {
    if (!isEnemy(m)) continue;
    const dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (Math.abs(d - R) > 0.75 + (m.radius || 0.4)) continue;
    const last = shell.hitT.get(m);
    if (last && last.id === m.id && t - last.t < S.hitEvery) continue;
    // is a bone passing it? (bone i sits at phase + i·τ/n on the orbit)
    const am = Math.atan2(dz, dx);
    let near = false;
    for (let i = 0; i < st.n; i++) {
      let da = (am - (st.phase + (i / st.n) * TAU)) % TAU;
      if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
      if (Math.abs(da) < 0.42) { near = true; break; }
    }
    if (!near) continue;
    shell.hitT.set(m, { id: m.id, t });
    G.combat.damage(m, { source: p, amount: G.combat.weaponHit(p, S.pct), element: 'physical', knockback: S.knockback, origin: { x: p.pos.x, z: p.pos.z }, skillId: 'ossuaryShell', noHitStop: true });
    GC.counters.shellHits++;
    G.fx.burst('bone', m.pos.x, 1.1, m.pos.z, { count: 4, scale: 0.6, light: false });
    playLimited('skill_ossuaryShell_hit', m.pos.x, m.pos.z, 0.09, { vol: 0.8 });
  }
  if (shell.hitT.size > 64) for (const [m, v] of shell.hitT) if (!m.alive || m.id !== v.id) shell.hitT.delete(m);
}

defineSkill({
  id: 'ossuaryShell', cls: 'gravecaller', name: 'Ossuary Shell', unlockLevel: 11, cost: GRAVE.ossuaryShell.cost, cooldown: GRAVE.ossuaryShell.cooldown,
  element: 'physical', tags: ['spell', 'buff'], targeting: 'self', clip: 'CastOmni', clipSpeed: 1.15, face: false, noRepeat: true, recover: 0.04,
  isActive: () => shell.on,
  describe(t) {
    const S = GRAVE.ossuaryShell;
    return `Bone armour absorbs damage equal to ${S.absorbPct}% of your life for up to ${S.dur} s while ${S.bones} orbiting bones strike every enemy they pass for ${t.dmg(S.pct)}.`
      + (t.has('shellBurst') ? ` Wailing Shroud: when the shell breaks it bursts into ${params('shellBurst').spears || 12} bone spears.` : '');
  },
  impact(ctx) {
    const S = GRAVE.ossuaryShell, p = ctx.caster;
    if (shell.on) shellEnd('recast');
    const amt = Math.round(p.maxHp * S.absorbPct / 100 * ctx.dmgMul);
    shell.shieldRef = G.combat.addShield(p, amt, S.dur + 0.5, { kind: 'ossuaryShell' });
    shell.st = { actor: p, n: S.bones, r: S.orbitR, phase: Math.random() * TAU, k: 0, alive: true };
    shell.on = true; shell.until = now() + S.dur; shell.tickT = 0; shell.hitT.clear();
    GC.fx.bones.attach(shell.st);
    shell.loop?.stop?.(0.1);
    shell.loop = G.audio?.loop ? G.audio.loop('skill_ossuaryShell_loop', { x: p.pos.x, z: p.pos.z, vol: 0.7 }) : null;
    G.stats.addBuff({ id: 'ossuaryShell', name: 'Ossuary Shell', icon: 'ossuaryShell', stats: {}, dur: S.dur, desc: `Bone armour: absorbs ${amt} damage` });
    GC.counters.shells++;
    shell.extended = 0;
    if (ctx.has('sharedShell')) {
      const H = TALENT_PARAMS.sharedShell, list = G.minions?.actors() || [];
      for (const m of list) { G.combat.heal(m, m.maxHp * H.heal / 100, { noNumber: true }); greenFlare(m.pos.x, m.pos.z, { column: 2, scale: 0.6, lightOn: false }); }
      if (list.length) G.stats.addBuff({ id: 'sharedShell', name: G.talents?.nameOf('gc_geteilteHuelle') || 'Geteilte Hülle', icon: 'ossuaryShell', stats: { minionDmgPct: H.dmg }, dur: H.dur });
    }
    const x = p.pos.x, z = p.pos.z;
    GC.fx.ribs.ring(x, z, { n: 9, r: 1.15, h: 1.5, hold: 0.25, close: 0.45 });
    GC.fx.sigils.add(x, z, { style: SIGIL.raise, r0: 0.5, r: 2.2, dur: 0.9, fadeOut: 0.5, intensity: 1.0 });
    G.fx.burst('grave_bone_rise', x, 0.1, z, { light: false });
    G.fx.burst('grave_wisp', x, 1.0, z, { count: 14, light: false });
    G.fx.lightFlash(x, 1.6, z, 0x6aff8a, 10, 7, 0.3);
  },
});

// ================================================================================================ Barrow Golem
function golemSpot(ctx) {
  let x = ctx.x, z = ctx.z;
  const p = ctx.caster;
  if (G.nav && !G.nav.isWalkable(x, z, 1.0)) {
    const s = G.nav.nearestWalkable(x, z, 1.0, 6);
    if (s) { x = s.x; z = s.z; } else { x = p.pos.x + Math.sin(p.rot) * 2.5; z = p.pos.z + Math.cos(p.rot) * 2.5; }
  }
  return { x, z };
}

defineSkill({
  id: 'barrowGolem', cls: 'gravecaller', name: 'Barrow Golem', unlockLevel: 14, cost: GRAVE.barrowGolem.cost, cooldown: GRAVE.barrowGolem.cooldown,
  element: 'physical', tags: ['spell', 'summon'], targeting: 'point', range: GRAVE.barrowGolem.range, clip: 'Summon', clipSpeed: 1.1, recover: 0.05,
  noRepeat: true,
  describe(t) {
    return `Haul a golem of gravestones, bone and grave-flesh out of the earth. It taunts nearby enemies and slams them for heavy damage; recasting raises it anew where you point.`
      + (t.has('golemTrio') ? ` Effigy of Many: three smaller golems rise instead of one.` : '');
  },
  cast(ctx) {
    const s = golemSpot(ctx);
    ctx.data.spot = s;
    const trio = ctx.has('golemTrio');
    GC.fx.sigils.add(s.x, s.z, { style: SIGIL.golem, r0: 0.8, r: trio ? 3.4 : 2.6, dur: 2.6, fadeOut: 0.8, spin: 0.3, intensity: 1.0 });
    G.fx.burst('dust', s.x, 0.1, s.z, { count: 14, scale: 1.3, light: false });
    G.fx.decal('crack', s.x, s.z, { size: trio ? 5 : 4, color: 0x4a6a52, life: 14 });
  },
  impact(ctx) {
    const B = GRAVE.barrowGolem, M = G.minions;
    const s = ctx.data.spot || golemSpot(ctx);
    for (const g of M.actors('golem')) { G.fx.burst('dust', g.pos.x, 0.5, g.pos.z, { count: 16, light: false }); M.dismiss(g, 'collapse'); }
    const trio = ctx.has('golemTrio');
    const pr = params('golemTrio');
    const spots = [];
    if (trio) {
      const n = pr.count || 3;
      for (let i = 0; i < n; i++) {
        const a = ctx.rot + (i / n) * TAU;
        let x = s.x + Math.sin(a) * B.trio.r, z = s.z + Math.cos(a) * B.trio.r;
        if (G.nav) { const w = G.nav.nearestWalkable(x, z, 0.7, 4); if (w) { x = w.x; z = w.z; } }
        spots.push({ x, z });
      }
    } else spots.push(s);
    for (const sp of spots) {
      const g = M.raise('golem', sp.x, sp.z, trio ? { kind: 'golem', scale: pr.scale || 0.65, lifeMul: 0.45, dmgMul: 0.5 } : { kind: 'golem' });
      if (g) { GC.counters.golems++; G.monsters.taunt?.(g, B.tauntR); }
      GC.fx.ribs.burst(sp.x, sp.z, { n: trio ? 5 : 9, r: trio ? 1.0 : 1.6, h: trio ? 1.1 : 1.6, hold: 0.45 });
      G.fx.debris('stone', sp.x, 0.4, sp.z, { count: trio ? 4 : 8, strength: 5 });
      G.fx.burst('grave_bone_rise', sp.x, 0.1, sp.z, { light: false, scale: trio ? 0.9 : 1.3 });
    }
    G.fx.shockwave(s.x, s.z, { radius: trio ? 4.4 : 3.6, color: 0x46e070, dur: 0.5, intensity: 0.9, decal: 'slam', debris: 8, light: false });
    greenFlare(s.x, s.z, { column: 6, light: 18, scale: 1.4 });
    G.fx.burst('dust', s.x, 0.2, s.z, { count: 26, scale: 1.7, speed: 2.6, light: false });
    play('mon_golem_slam', s.x, s.z);
    G.cam?.shake(0.38, 0.35);
    // the golem's arrival staggers what stands on the spot
    G.combat.aoe(s.x, s.z, 2.6, 'enemy', () => ctx.hit(80, { knockback: 2.2, stagger: 0.4, noHitStop: true, noShake: true, skillId: 'barrowGolem' }));
  },
});

// ================================================================================================ Dread Wail
defineSkill({
  id: 'dreadWail', cls: 'gravecaller', name: 'Dread Wail', unlockLevel: 17, cost: GRAVE.dreadWail.cost, cooldown: GRAVE.dreadWail.cooldown,
  element: 'shadow', tags: ['spell', 'aoe'], targeting: 'self', clip: 'Shout', clipSpeed: 1.05, face: false, noRepeat: true, recover: 0.04,
  describe(t) {
    const W = GRAVE.dreadWail;
    return `Loose the wail of the grave: enemies within ${W.radius} m take ${t.dmg(W.pct)} shadow damage and flee in terror for ${W.fear} s.`
      + (t.has('wailDrain') ? ` Draining Wail: every feared enemy bleeds ${W.drain.essence * 2} Essence per second to you.` : '');
  },
  impact(ctx) {
    const W = GRAVE.dreadWail, p = ctx.caster, x = p.pos.x, z = p.pos.z;
    GC.counters.wails++;
    const feared = [];
    const hits = G.combat.aoe(x, z, W.radius, 'enemy', (m) => {
      if (bossLike(m)) return ctx.hit(W.pct, { origin: { x, z }, noHitStop: true, noShake: true, status: { slow: { pct: 40, dur: W.fear } }, skillId: 'dreadWail' });
      feared.push(m);
      return ctx.hit(W.pct, { origin: { x, z }, noHitStop: true, noShake: true, status: { fear: { dur: W.fear } }, skillId: 'dreadWail' });
    }, { numbers: 6 });
    GC.counters.feared += feared.length;
    for (let i = 0; i < 2; i++) {
      ctx.after(i * 0.13, () => GC.fx.sigils.add(x, z, { style: SIGIL.wave, r0: 1.0, r: W.radius + 0.6 - i * 0.9, dur: 0.6, fadeIn: 0.03, fadeOut: 0.3, intensity: 0.9 - i * 0.35, ease: 'out' }));
    }
    G.fx.burst('grave_wail', x, 0, z, {});
    G.fx.ring(x, z, 0x7adf9a, W.radius, 0.5, { thickness: 0.18, intensity: 0.7 });
    G.fx.burst('grave_wisp', x, 1.4, z, { count: 12, light: false });
    G.fx.lightFlash(x, 2.2, z, 0x7aff9a, 6, W.radius * 1.2, 0.35);
    G.fx.screenFlash('#5aff8a', 0.04, 0.22, { edge: true });
    skillFeel(hits, 0.04, [0.3, 0.35]);
    if (ctx.has('wailDrain') && feared.length) {
      const D = W.drain;
      const list = feared.map((m) => ({ m, id: m.id }));
      let t = 0, tick = 0;
      G.skills.addTask((dt) => {
        t += dt; tick -= dt;
        if (tick <= 0) {
          tick = D.tick;
          const P = G.player;
          let n = 0;
          for (const e of list) {
            const m = e.m;
            if (!m.alive || m.id !== e.id || !(m.status && m.status.feared)) continue;
            n++;
            P.gain(D.essence, { raw: true });
            GC.counters.drained += D.essence;
            G.combat.damage(m, { source: P, amount: G.combat.weaponHit(P, D.dmgPct), element: 'shadow', isDot: true, noNumber: false, skillId: 'wailDrain', modProc: true });
            // a thin spectral thread from the fleeing soul to the Gravecaller, a puff of green at its end
            if (n <= 12) {
              G.fx.bolt(m.pos.x, 1.2, m.pos.z, P.pos.x, 1.3, P.pos.z, { color: 0x5aff8a, width: 0.07, branches: 0, dur: 0.3, jag: 0.18, light: false, sparks: false, intensity: 0.9 });
              G.fx.burst('grave_drain', m.pos.x, 1.0, m.pos.z, { count: 3, light: false });
            }
          }
          if (n) G.fx.burst('grave_soul', P.pos.x, 1.0, P.pos.z, { count: Math.min(8, 2 + n), light: false });
        }
        return t < W.fear;
      });
    }
  },
});

// ================================================================================================ Pale Legion
defineSkill({
  id: 'paleLegion', cls: 'gravecaller', name: 'Pale Legion', unlockLevel: 20, cost: GRAVE.paleLegion.cost, cooldown: GRAVE.paleLegion.cooldown,
  element: 'shadow', tags: ['spell', 'summon'], targeting: 'self', clip: 'Summon', clipSpeed: 1.0, face: false, noRepeat: true, recover: 0.05,
  describe(t) {
    const L = GRAVE.paleLegion;
    return `Every corpse within ${L.radius} m rises at once as a pale legionnaire for ${L.ttl} s (up to ${L.max}).`
      + (t.has('legionMages') ? ' Legion of Mages: half of them rise as bone mages that hurl shadow bolts.' : '');
  },
  canCast() {
    const p = G.player;
    return freeCorpses(p.pos.x, p.pos.z, GRAVE.paleLegion.radius, 1).length ? true : deny('No corpses nearby');
  },
  cast(ctx) {
    const L = GRAVE.paleLegion, p = ctx.caster;
    const list = freeCorpses(p.pos.x, p.pos.z, L.radius, L.max);
    for (const c of list) reserve(c);
    ctx.data.list = list;
    GC.fx.sigils.add(p.pos.x, p.pos.z, { style: SIGIL.legion, r0: 1.5, r: L.radius, dur: 2.6, fadeIn: 0.25, fadeOut: 0.9, spin: 0.35, intensity: 0.55 });
    G.fx.burst('grave_soul', p.pos.x, 0.5, p.pos.z, { count: 20, radius: 2, light: false });
    for (const c of list) G.fx.burst('grave_wisp', c.x, 0.2, c.z, { count: 3, light: false });
  },
  cancel(ctx) { for (const c of ctx.data.list || []) if (c) c._graveReserved = false; },   // dodged before it rose: corpses free again (cost refunded)
  impact(ctx) {
    const L = GRAVE.paleLegion, p = ctx.caster, M = G.minions;
    const list = ctx.data.list || [];
    const mages = ctx.has('legionMages');
    const x0 = p.pos.x, z0 = p.pos.z;
    G.fx.screenFlash('#6aff8a', 0.08, 0.35, { edge: true });
    G.fx.lightFlash(x0, 3, z0, 0x5aff8a, 20, L.radius * 1.3, 0.6);
    G.cam?.shake(0.35, 0.45);
    list.forEach((c, i) => {
      const d = Math.hypot(c.x - x0, c.z - z0);
      ctx.after(d / L.wave + 0.02 * (i % 3), () => {
        const x = c.x, z = c.z;
        spendCorpse(c, false);
        const mage = mages && i % 2 === 1;
        const isAsh = c && (c.kind === 'ash' || c.charred || c.style === 'ash' || c.style === 'embers');
        const minionType = mage ? 'skeletonMage' : (isAsh ? 'ashWarrior' : 'skeletonLegion');
        const minionKind = mage ? 'mage' : (isAsh ? 'ashWarrior' : 'legion');
        const m = M.raise(minionType, x, z, { kind: minionKind, ttl: L.ttl });
        if (m) { if (mage) GC.counters.mages++; else GC.counters.legion++; }
        if (isAsh) {
          riseFxAsh(x, z, { delay: 0, scale: 0.8, link: false });
          raiseBurstAsh(x, z, { scale: 0.9 });
        } else {
          riseFx(x, z, { delay: 0, scale: 0.8, link: false });
          G.fx.burst('grave_bone_rise', x, 0.1, z, { light: false, scale: 0.9 });
          greenFlare(x, z, { column: i < 6 ? 3 : 0, light: 8, scale: 0.6, lightOn: i < 3 });
        }
        if (i % 3 === 0) play('mon_skeleton_rise', x, z, { vol: 0.7 });
      });
    });
  },
});

// ================================================================================================ mod hooks + install
/** Skeletons explode when they die (Crown of Brittle Kings): legion + mages too, golems not. */
let boomFrame = -1, boomN = 0;
function skeletonBoom(e) {
  const p = G.player;
  if (!p || !G.skills.hasMod(p, 'skeletonsExplode')) return;
  if (e.kind === 'golem') return;
  const pr = params('skeletonsExplode');
  const r = pr.radius || 3;
  const x = e.pos.x, z = e.pos.z;
  const f = G.time ? G.time.frame : 0;
  if (f !== boomFrame) { boomFrame = f; boomN = 0; }
  const n = ++boomN;
  const k = Math.max(0.35, 1 / Math.sqrt(n));
  GC.counters.explosions++;
  const m = e.minion;
  // the body itself bursts apart (instead of the ally collapse the manager just started)
  if (m && m.deathStyle && G.monsters?.renderer?.breakApart && m.deathT < 0.5) {
    try { G.monsters.renderer.breakApart(m, { strength: 6, up: 5.5, spin: 14, life: 3, color: 0xd8e8d0 }); m.deathT = 2.19; m.yOff = -5; } catch (err) { /* cosmetic */ }
  }
  G.combat.aoe(x, z, r, 'enemy', () => ({ source: p, amount: G.combat.weaponHit(p, pr.dmgPct || 120), element: 'shadow', knockback: 2, origin: { x, z },
    skillId: 'skeletonsExplode', modProc: true, noHitStop: true, noShake: true, deathStyle: 'explode' }), { numbers: 3 });
  G.fx.burst('grave_blast', x, 0.7, z, { scale: 0.85 * k + 0.2, light: n <= 2 });
  G.fx.burst('bone', x, 1.0, z, { count: Math.round(16 * k) });
  if (e.kind === 'ashWarrior') {
    G.fx.burst('fire', x, 0.8, z, { count: 12, light: true });
    G.fx.burst('ember', x, 1.0, z, { count: 18, speed: 2.0 });
  }
  GC.fx.sigils.add(x, z, { style: SIGIL.blast, r0: 0.3, r: r + 0.3, dur: 0.4, fadeIn: 0.03, fadeOut: 0.25, intensity: k });
  if (n <= 3) { G.fx.lightFlash(x, 1.3, z, 0x4aff7a, 12, 7, 0.25); play('skill_carrionBlast_explode', x, z, { vol: 0.75 }); }
  G.cam?.shake(0.16 * k, 0.2);
}

/** Spreading Blight: a cursed enemy's death throws the curse to its neighbours. */
function onCursedDeath(p) {
  const m = p && p.monster;
  if (!m) return;
  const e = cursed.get(m);
  if (!e) return;
  cursed.delete(m);
  if (e.id !== m.id) { if (e.ring) e.ring.remove(); return; }   // a stale entry of an earlier (pooled) life
  if (e.ring) e.ring.remove();
  const P = G.player;
  if (!P || !G.skills.hasMod(P, 'curseSpread')) return;
  const W = GRAVE.wiltingCurse;
  const x = p.pos ? p.pos.x : m.pos.x, z = p.pos ? p.pos.z : m.pos.z;
  const near = G.spatial.queryCircle(x, z, W.spreadR, 'enemy', []).filter((a) => isEnemy(a) && a !== m && !(cursed.get(a) && cursed.get(a).id === a.id))
    .sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z)).slice(0, W.spreadN);
  for (const a of near) {
    curse(a, W.dur * 0.75, P);
    GC.counters.spread++;
    GC.fx.streak(x, 1.0, z, a.pos.x, 1.2, a.pos.z, { n: 7, preset: 'grave_curse', scale: 0.5 });
  }
  if (near.length) G.fx.burst('grave_curse', x, 0, z, { count: 10, radius: 0.8, light: false });
}

function resetAll() {
  shellEnd('area');
  clearCurses();
  GC.fx?.clear();
}

function installDebug() {
  Object.assign(G.debug, {
    /** Raise an army around the hero at once: raiseArmy(8, {golem: true, mages: 0, legion: 0}). */
    raiseArmy(n = 8, opts = {}) {
      const p = G.player, M = G.minions;
      if (!p || !M) return null;
      const out = { skeleton: 0, golem: 0, mage: 0, legion: 0 };
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * TAU;
        if (M.raise('skeleton', p.pos.x + Math.sin(a) * 2.6, p.pos.z + Math.cos(a) * 2.6, { kind: 'skeleton', rise: opts.rise !== false })) out.skeleton++;
      }
      if (opts.golem !== false) {
        const trio = opts.trio;
        for (let i = 0; i < (trio ? 3 : 1); i++) {
          const a = p.rot + Math.PI + (i - (trio ? 1 : 0)) * 0.9;
          if (M.raise('golem', p.pos.x + Math.sin(a) * 3.2, p.pos.z + Math.cos(a) * 3.2, trio ? { kind: 'golem', scale: 0.65, lifeMul: 0.45, dmgMul: 0.5, rise: opts.rise !== false } : { kind: 'golem', rise: opts.rise !== false })) out.golem++;
        }
      }
      for (let i = 0; i < (opts.mages || 0); i++) { const a = i * 1.3; if (M.raise('skeletonMage', p.pos.x + Math.sin(a) * 4, p.pos.z + Math.cos(a) * 4, { kind: 'mage', ttl: opts.ttl || 0, rise: opts.rise !== false })) out.mage++; }
      for (let i = 0; i < (opts.legion || 0); i++) { const a = i * 0.9; if (M.raise('skeletonLegion', p.pos.x + Math.sin(a) * 3.6, p.pos.z + Math.cos(a) * 3.6, { kind: 'legion', ttl: opts.ttl || GRAVE.paleLegion.ttl, rise: opts.rise !== false })) out.legion++; }
      return out;
    },
    /** Make corpses: spawn n ghouls (or opts.type) ahead of the hero and drop them dead on the spot. */
    makeCorpses(n = 8, opts = {}) {
      const p = G.player, Mo = G.monsters;
      const d = opts.dist ?? 6;
      const x = opts.x ?? p.pos.x + Math.sin(p.rot) * d, z = opts.z ?? p.pos.z + Math.cos(p.rot) * d;
      const pack = Mo.spawnPack(opts.type || 'ghoul', x, z, n, { spacing: opts.spacing || 1.1, silent: true, noLoot: true });
      for (const m of pack) Mo.kill(m, { style: 'corpse', killer: null, noXp: true });
      return Mo.corpses.filter((c) => !c.consumed).length;
    },
    dismissMinions() { let n = 0; for (const m of G.minions.actors()) if (G.minions.dismiss(m, 'dissolve')) n++; return n; },
    gravecaller() {
      const p = G.player, M = G.minions;
      return {
        essence: p ? +p.resource.toFixed(1) : 0, essenceMax: p ? p.resourceMax : 0,
        minions: M ? { skeleton: M.count('skeleton'), golem: M.count('golem'), mage: M.count('mage'), legion: M.count('legion'), total: M.count() } : null,
        minionStats: M ? M.actors().map((m) => ({ type: m.type, hp: Math.round(m.hp), maxHp: m.maxHp, dmg: +m.dmg.toFixed(2), level: m.level, state: m.state, ttl: +(m.ttl || 0).toFixed(1), scale: m.scale, x: +m.pos.x.toFixed(2), z: +m.pos.z.toFixed(2) })) : [],
        cursed: cursed.size, shell: shell.on ? { until: +(shell.until - now()).toFixed(2), absorb: p.shield ? Math.round(p.shield.amount) : 0, bones: shell.st.n } : null,
        corpses: G.monsters ? G.monsters.corpses.filter((c) => !c.consumed && !c._graveReserved).length : 0,
        mods: [...(p?.mods || [])].filter((m) => GRAVECALLER_MODS.includes(m)),
        counters: { ...GC.counters }, minionSys: M ? { ...M.stats } : null,
      };
    },
  });
}

function installDev() {
  G.events.on('game:ready', () => {
    const dev = G.dev;
    if (!dev || !dev.addSection) return;
    const sec = dev.addSection('Echorufer');
    dev.addInfo(sec, () => {
      const p = G.player, M = G.minions;
      if (!p || !G.character || !M) return '—';
      return `essence ${Math.round(p.resource)}/${p.resourceMax} · minions ${M.count('skeleton')} skel · ${M.count('golem')} golem · ${M.count('mage')} mage · ${M.count('legion')} legion\n`
        + `cursed ${cursed.size} · shell ${shell.on ? 'on' : 'off'} · corpses ${G.monsters.corpses.length}\n`
        + `mods ${[...(p.mods || [])].filter((m) => GRAVECALLER_MODS.includes(m)).join(', ') || '—'}`;
    });
    dev.addButton(sec, 'Raise army (8 + golem)', () => G.debug.raiseArmy(8, { golem: true }));
    dev.addButton(sec, 'Make 10 corpses', () => G.debug.makeCorpses(10));
    dev.addButton(sec, 'Fill Essence', () => G.debug.fillResource(1));
    dev.addButton(sec, 'Dismiss minions', () => G.debug.dismissMinions());
    for (const mod of GRAVECALLER_MODS) {
      dev.addToggle(sec, mod, () => !!G.player?.mods?.has(mod), (on) => { if (on) G.stats.addMod(mod); else G.stats.removeMod(mod); });
    }
  });
}

/** Wire the Gravecaller once G.combat / G.stats / G.skills exist (called by installSkills). */
export function installGravecaller(loop = G.loop) {
  installMinions(loop);
  const fx = GC.fx = new GraveFx();
  fx.init();
  G.debug.graveFx = fx;
  loop.add('gravecaller', ORDER.skills + 1, (dt) => {
    if (!(dt > 0)) return;
    shellUpdate(dt);
    curseUpdate();
  });
  loop.add('graveFx', ORDER.fx - 1, (dt) => fx.update(dt));
  G.events.on('game:ready', () => fx.warmup());
  G.events.on('minion:lost', (e) => skeletonBoom(e));
  G.events.on('monster:killed', (p) => onCursedDeath(p));
  G.events.on('shield:broken', ({ actor, expired } = {}) => { if (shell.on && actor === G.player) shellEnd(expired ? 'expired' : 'broken'); });
  G.events.on('player:death', () => shellEnd('death'));
  G.events.on('area:exit', () => resetAll());
  G.events.on('state:changed', ({ to }) => { if (to === 'menu') resetAll(); });
  installDebug();
  installDev();
  return fx;
}
