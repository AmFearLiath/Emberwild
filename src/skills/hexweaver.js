// Hexweaver skills (DESIGN §4, Brief #32, #37, #39, #42, #44, #45, #23): nine elemental spells with their own behaviour,
// visuals (G.fx + the instanced effects of hexFx.js), sounds, Mana costs / cooldowns and element statuses — fire burns
// (kills burn to ash), frost chills → freezes (kills shatter), lightning shocks — plus the behaviour-changing mods
// (talents / legendaries, checked with G.skills.hasMod):
//   boltSplit · boltRicochet · novaFrostField · arcStorm · blinkNova · pyreRing · cometTriple · shardOrbit · stormChain ·
//   heavensFrost.
// Built like ironclad.js on defineSkill: timing on the Hexweaver GLB's impact_<Clip> (clip rate = cast speed), ctx.hit,
// `skill_<id>` cast sounds through the skill:cast hook + sub-sounds played here. Spells light the scene: every bolt,
// comet, wall and strike carries a LightPool light or a light flash.
// Tunables live in HEX below (feel.js belongs to the Ironclad/combat owner); legendary params: LEGENDARY_MODS.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { defineSkill, SKILL_DEFS } from './skillSystem.js';
import { LEGENDARY_MODS } from '../data/items/legendaries.js';
import { TALENT_PARAMS } from '../data/talents.js';
import { HexFx } from './hexFx.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/** Behaviour-changing Hexweaver mods (talents + legendaries, DESIGN §4/§8). */
export const HEXWEAVER_MODS = ['boltSplit', 'boltRicochet', 'novaFrostField', 'arcStorm', 'blinkNova', 'pyreRing', 'cometTriple', 'shardOrbit', 'stormChain', 'heavensFrost'];

/**
 * Hexweaver feel / balance numbers. pct = % of one weapon hit (G.combat.weaponHit; a level-1 gnarled staff hits 6–10,
 * an Ash-ghoul has 9 life), metres, seconds, Mana. shake = [trauma, s]; hitStop requests are clamped by combat.
 * Mana: 100 (+gear), 7 / s regeneration — Cinder Bolt spam (~2.8 casts / s) costs about what regenerates, every other
 * spell is a withdrawal: a level-1 Hexweaver clears the first horde with Cinder Bolt + Rime Burst and dips low only
 * briefly; Rime Burst and Veil Step are cheap enough to always keep the escape.
 */
export const HEX = {
  cinderBolt: {
    cost: 3, pct: 130, speed: 27, range: 19, castRange: 15, radius: 0.36, scale: 1.15, homing: 2.4,   // pass 4: 150 → 130 (single target ran 2.6× Sunder)
    clips: ['Attack1', 'Cast'], clipSpeed: 1.3, recover: 0.04, cadence: 0.9,
    burnPct: 22, burnDur: 2.5, knockback: 0.25,
    splashR: 1.25, splashPct: 40,                                         // the bolt bursts on impact: neighbours catch fire
    split: { after: 3.0, spreadDeg: 13, pct: 75, scale: 0.85 },         // boltSplit talent: three bolts
    ricochet: { pct: 85 },                                               // boltRicochet legendary (bounces/range: params)
  },
  rimeBurst: {
    cost: 16, cooldown: 3.5, pct: 110, radius: 6.2, freezeR: 3.8, chillOuter: 55, knockback: 0.9, clipSpeed: 1.45,
    hitStop: 0.06, shake: [0.26, 0.25],
    field: { r: 4.6, tick: 0.5, pct: 14 },                               // novaFrostField legendary (duration/chill: params)
  },
  iceSpear: {
    cost: 14, cooldown: 2.2, pct: 300, bonusPct: 50, speed: 30, range: 18, castRange: 15, radius: 0.45, scale: 2.5, homing: 3.5,
    chill: 60, knockback: 1.1, clipSpeed: 1.35, recover: 0.04, shake: [0.2, 0.2], hitStop: 0.05,
  },
  threadWard: { cost: 26, cooldown: 14, dur: 8, absorbPct: 40, breakR: 4.2, breakPct: 90, knockback: 2.4, clipSpeed: 1.4 },
  lightningStitch: { cost: 28, cooldown: 5.5, pct: 560, bonusPct: 50, range: 16, snapR: 3.2, delay: 0.16, shock: 4, knockback: 0.6, clipSpeed: 1.5, shake: [0.4, 0.3], hitStop: 0.08 },
  arcLash: {
    cost: 11, cooldown: 0, pct: 125, range: 14, bounceR: 7.5, bounces: 5, falloff: 0.93, shock: 3, hop: 0.055,
    clipSpeed: 1.35, recover: 0.05, firstPickR: 3.5, coneDeg: 35,
    storm: { forkR: 6, forkPct: 60 },                                    // arcStorm legendary (extra bounces/forks: params)
  },
  veilStep: { cost: 12, cooldown: 2.6, maxRange: 12, minRange: 1.5, iframes: 0.4, clipSpeed: 2.4, novaScale: 0.85 },
  pyreLine: {
    cost: 24, cooldown: 5, range: 12, length: 8.5, width: 1.7, dur: 5, tick: 0.4, eruptPct: 115, tickPct: 30,
    burnPct: 24, burnDur: 2, height: 2.3, clipSpeed: 1.4, shake: [0.22, 0.25],
    ring: { width: 1.7 },                                                // pyreRing legendary (radius: params)
  },
  emberComet: {
    cost: 36, cooldown: 1.2, range: 16, delay: 0.9, pct: 420, radius: 4.6, knockback: 2.6, burnPct: 30, burnDur: 3,
    groundR: 3.4, groundDur: 4, groundPct: 24, clipSpeed: 1.5, hitStop: 0.1, shake: [0.72, 0.55], height: 9.5,
  },
  shardstorm: {
    cost: 20, cooldown: 0, count: 9, spreadDeg: 27, speed: 25, range: 13.5, pct: 72, chill: 28, knockback: 0.35,
    clipSpeed: 1.35, recover: 0.05,
    orbit: { dur: 0.85, radius: 1.7, spin: 8.5, pct: 35 },               // shardOrbit talent
  },
  stormcall: {
    cost: 40, cooldown: 12, dur: 6, radius: 9.5, every: 0.27, pct: 170, shock: 3, clipSpeed: 1.3,
    chain: { r: 6.5, pct: 85 },                                          // stormChain talent
  },
  heavensBreak: {
    cost: 55, cooldown: 18, count: 12, area: 6.2, rainDur: 1.7, delay: 0.08, fall: 0.62, pct: 230, radius: 2.5,   // pass 4 fix: delay 0.45 → 0.08, rain 1.9 → 1.7
    burnPct: 20, freeze: 1.8, clipSpeed: 1.2, height: 11, lat: 1.2, size: 0.62, hitStop: 0.07,                   // steep rain from high up (was 8.5 m, 5 m sideways)
  },
};

const params = (mod) => (LEGENDARY_MODS[mod] && LEGENDARY_MODS[mod].params) || {};
const isEnemy = (a) => !!a && a.alive && a.faction === 'enemy' && !a.untargetable && a.hp > 0;
const play = (id, x, z, o) => G.audio?.play(id, { x, z, ...o });
const _v = { x: 0, y: 0, z: 0 };
let fx = null;                                   // HexFx (created by installHexweaver)
/** Debug / test counters (G.debug.hexweaver()). */
export const HEXSTATS = { bolts: 0, splits: 0, ricochets: 0, arcHits: 0, arcForks: 0, novas: 0, fields: 0, blinks: 0, walls: 0, comets: 0, shards: 0, orbitHits: 0, strikes: 0, chains: 0, rain: 0, frostRain: 0 };

/** The Hexweaver's visual module (null before install). */
export function hexFx() { return fx; }

// ============================================================================================== helpers
/** World position of a hero socket (optionally offset along its local axes). */
function socketPos(p, name, lx = 0, ly = 0, lz = 0, out = _v) {
  const s = p.model && p.model.sockets && p.model.sockets[name];
  if (!s || !s.localToWorld) return null;
  s.updateWorldMatrix(true, false);
  const w = socketPos._w || (socketPos._w = new (p.pos.constructor)());
  w.set(lx, ly, lz);
  s.localToWorld(w);
  out.x = w.x; out.y = w.y - (p.pos.y || 0); out.z = w.z;   // über dem Boden
  return out;
}

/** Where a spell leaves the hero: the staff tip on staff clips, the open left hand on Cast, else in front of the chest. */
function castOrigin(p, clip, out = { x: 0, y: 0, z: 0 }) {
  let o = null;
  if (clip === 'Attack1' || clip === 'Attack2' || clip === 'Attack3') o = socketPos(p, 'socket_weapon_R', 0, 0.95, 0, out);
  else if (clip === 'Cast') o = socketPos(p, 'socket_offhand_L', 0, 0, 0, out);
  if (!o) { out.x = p.pos.x + Math.sin(p.rot) * 0.6; out.y = 1.3; out.z = p.pos.z + Math.cos(p.rot) * 0.6; }
  out.y = Math.max(0.8, Math.min(2.4, out.y));
  return out;
}

/** Aim direction (unit, on the ground) from (ox, oz) to the skill's target, falling back to the hero's facing. */
function aimDir(ctx, ox, oz) {
  const p = ctx.caster;
  const tx = ctx.target && isEnemy(ctx.target) ? ctx.target.pos.x : ctx.x, tz = ctx.target && isEnemy(ctx.target) ? ctx.target.pos.z : ctx.z;
  let dx = tx - ox, dz = tz - oz, d = Math.hypot(dx, dz);
  if (d < 0.6) { dx = tx - p.pos.x; dz = tz - p.pos.z; d = Math.hypot(dx, dz); }
  if (d < 0.05) return { x: Math.sin(p.rot), z: Math.cos(p.rot) };
  return { x: dx / d, z: dz / d };
}

const rotate = (d, a) => ({ x: d.x * Math.cos(a) + d.z * Math.sin(a), z: -d.x * Math.sin(a) + d.z * Math.cos(a) });

function enemiesIn(x, z, r) { return G.spatial ? G.spatial.queryCircle(x, z, r, 'enemy', []).filter(isEnemy) : []; }

/** Gold player-skill ground marker that fills over `delay` s and fades just before the impact (ironclad.js style). */
function goldMarker(shape, o, delay) {
  const h = G.fx.telegraph(shape, { ...o, gold: true });
  if (!h) return null;
  let t = 0;
  h.setProgress?.(0);
  G.skills.addTask((dt) => {
    t += dt;
    const k = t / delay;
    h.setProgress?.(Math.min(0.99, k));
    if (k >= 1) { h.remove(); return false; }
    return true;
  }, { end: () => h.remove() });
  return h;
}

/** One feel package per spell impact (its hits carry noHitStop / noShake): a heavier hit-stop + shake the more it killed. */
function spellFeel(hits, hs, shake, always = false) {
  const n = hits ? hits.length : 0;
  let kills = 0;
  if (hits) for (const h of hits) if (!h.alive) kills++;
  const boost = Math.min(1, kills / 10);
  if (hs && (n || always)) G.combat?.requestHitStop(Math.min(0.12, hs + 0.02 * boost), true);
  if (shake) G.cam?.shake(Math.min(0.95, shake[0] * (n ? 1 + 0.3 * boost : 0.8)), shake[1] * (1 + 0.2 * boost));
}

/** A walkable landing spot in the hero's own connected region near (x, z) (never inside walls / cut-off pockets). */
function landing(p, x, z) {
  const nav = G.nav;
  if (!nav) return { x, z };
  let region = nav.regionAt ? nav.regionAt(p.pos.x, p.pos.z) : 0;
  if (nav.regionAt && (!region || nav.regionSize(region) < 400)) region = nav.mainRegion();
  const inRegion = !nav.regionAt || nav.regionAt(x, z) === region;
  if (nav.isWalkable(x, z, p.radius) && inRegion) return { x, z };
  // walk the line back toward the hero first (blinking at a wall lands in front of it), then search around
  const dx = x - p.pos.x, dz = z - p.pos.z, L = Math.hypot(dx, dz);
  for (let s = L - 0.4; s > 0.5; s -= 0.4) {
    const cx = p.pos.x + dx / L * s, cz = p.pos.z + dz / L * s;
    if (nav.isWalkable(cx, cz, p.radius) && (!nav.regionAt || nav.regionAt(cx, cz) === region)) return { x: cx, z: cz };
  }
  const s = nav.nearestInRegion ? nav.nearestInRegion(x, z, region, p.radius, 4) : nav.nearestWalkable(x, z, p.radius, 4);
  return s ? { x: s.x, z: s.z } : { x: p.pos.x, z: p.pos.z };
}

/**
 * Sky point a comet falls from: `h` m up, offset screen-right (or left), then slid toward the camera until it projects
 * inside the top of the screen — a comet aimed at the far edge of the view must not spend its whole fall off-screen
 * (the marker → comet → impact sequence is the moment).
 */
function skyFrom(x, z, h, side = 1, lat = 5, slide = true) {
  const r = G.cam?.right2D ? G.cam.right2D() : { x: 0.7, z: -0.7 };
  const f = G.cam?.forward2D ? G.cam.forward2D() : { x: -0.7, z: -0.7 };
  const cam = G.camera;
  const v = skyFrom._v || (skyFrom._v = cam ? new (cam.position.constructor)() : null);
  const L = lat;   // sideways offset: 5 m = a slanting comet; small = a steep fall from the sky (Heaven's Break rain)
  let sx = x + r.x * L * side, sz = z + r.z * L * side;
  if (cam && v && slide) {   // slide = false: rain enters from above the screen edge (no near-camera giant rocks)
    for (let k = 0; k <= 10; k += 0.5) {
      const cx = x + r.x * L * side - f.x * k, cz = z + r.z * L * side - f.z * k;
      sx = cx; sz = cz;
      v.set(cx, h, cz).project(cam);
      if (v.y < 0.72) break;
    }
  }
  return { x: sx, y: h, z: sz };
}

function burn(ctx, pct, dur) { return { burn: { dps: G.combat.weaponAvg(ctx.caster, pct) * ctx.dmgMul, dur } }; }

function castFlash(x, y, z, color, size = 1, light = 0) {
  fx?.glows.add({ x, y, z, size: 1.0 * size, color, intensity: 1.1, dur: 0.16, grow: 0.6 });
  if (light) G.fx.lightFlash(x, y, z, color, light, 5 + 2 * size, 0.14);
}

// ============================================================================================== Cinder Bolt
let boltSwing = 0;
defineSkill({
  id: 'cinderBolt', cls: 'hexweaver', name: 'Cinder Bolt', unlockLevel: 1, cost: HEX.cinderBolt.cost, cooldown: 0, element: 'fire',
  tags: ['spell', 'projectile'], targeting: 'point', range: HEX.cinderBolt.castRange, los: true,
  clip: () => HEX.cinderBolt.clips[(boltSwing++) % HEX.cinderBolt.clips.length],
  clipSpeed: HEX.cinderBolt.clipSpeed, recover: HEX.cinderBolt.recover, cadence: HEX.cinderBolt.cadence,
  describe(t) {
    const B = HEX.cinderBolt;
    return `Hurl a bolt of cinders for ${t.dmg(B.pct)} fire damage; it bursts on impact, scorching everything within ${B.splashR} m for ${t.dmg(B.pct * B.splashPct / 100)} and setting it burning. Cheap enough to cast all day.`
      + (t.has('boltSplit') ? ` Split Ember: the bolt splits into three after ${B.split.after} m (or on impact), each dealing ${t.dmg(B.split.pct)}.` : '')
      + (t.has('boltRicochet') ? ` Restless Embers: it ricochets to ${params('boltRicochet').bounces || 4} more enemies.` : '');
  },
  impact(ctx) {
    const B = HEX.cinderBolt, p = ctx.caster;
    const o = castOrigin(p, ctx.clip);
    const d = aimDir(ctx, p.pos.x, p.pos.z);
    castFlash(o.x, o.y, o.z, 0xff8a3a, 0.9, 7);
    G.fx.burst('ember', o.x, o.y, o.z, { count: 4, speed: 0.8, light: false });
    fireBolt(ctx, { x: p.pos.x + d.x * 0.45, y: o.y, z: p.pos.z + d.z * 0.45 }, d, {
      pct: B.pct, scale: B.scale, split: ctx.has('boltSplit'), bounces: ctx.has('boltRicochet') ? (params('boltRicochet').bounces || 4) : 0,
      target: ctx.target && isEnemy(ctx.target) ? ctx.target : null,
    });
  },
});

/** Spawn one Cinder Bolt. opts: {pct, scale, split (bool), bounces (ricochets left), target, exclude (actor), range}. */
function fireBolt(ctx, pos, dir, opts) {
  const B = HEX.cinderBolt, p = ctx.caster;
  const P = G.combat.projectiles;
  if (P.live.length > 560) return null;
  const pr = P.spawn({
    owner: p, faction: 'hero', visual: 'cinderBolt', color: 0xff6418, pos: { x: pos.x, y: pos.y, z: pos.z }, y: pos.y, dir: { x: dir.x, z: dir.z },
    speed: B.speed, range: opts.range ?? B.range, radius: B.radius, scale: opts.scale ?? 1,
    homing: opts.target ? (opts.homing ?? B.homing) : 0, homingRange: 3, target: opts.target || null,
    hit: ctx.hit(opts.pct, { knockback: B.knockback, status: burn(ctx, B.burnPct, B.burnDur), skillId: 'cinderBolt' }),
    // bursts on impact (or at the end of its flight): a small fire splash that sets the neighbours burning
    splash: { r: B.splashR * Math.min(1, opts.scale ?? 1), excludeDirect: true, hit: ctx.hit(opts.pct * B.splashPct / 100, { knockback: 0.4, status: burn(ctx, B.burnPct, B.burnDur), skillId: 'cinderBolt', noHitStop: true }) },
    onHit: (t, proj) => {
      if (!t.alive) G.cam?.shake(0.045, 0.08);   // a bolt kill lands with a tiny kick (a comet shakes the world)
      if (opts.bounces > 0) ricochet(ctx, t, opts.bounces, opts.chain || new Set([t]));
      if (opts.split && !proj.data?.split) { splitBolt(ctx, proj, t, opts); if (proj.data) proj.data.split = true; }
    },
    data: { split: false },
  });
  if (!pr) return null;
  HEXSTATS.bolts++;
  if (opts.exclude) pr.hitSet.add(opts.exclude);
  if (opts.split) {
    // Split Ember: three bolts after `after` metres of flight (impact before that splits on the spot, see onHit).
    // Projectiles are pooled: the data object identifies THIS bolt (a recycled one gets a new object)
    const tag = pr.data;
    G.skills.addTask(() => {
      if (!pr.alive || pr.data !== tag || tag.split) return false;
      if (pr.travelled >= B.split.after) { tag.split = true; splitBolt(ctx, pr, null, opts); pr.kill(); return false; }
      return true;
    });
  }
  return pr;
}

function splitBolt(ctx, proj, hitTarget, opts) {
  const B = HEX.cinderBolt, S = B.split;
  const d = { x: proj.dx, z: proj.dz };
  HEXSTATS.splits++;
  G.fx.burst('fire', proj.x, proj.y, proj.z, { count: 6, scale: 0.6, speed: 1.2, light: false });
  G.fx.burst('ember', proj.x, proj.y, proj.z, { count: 8, speed: 2.2, light: false });
  castFlash(proj.x, proj.y, proj.z, 0xffa040, 1.2);
  play('skill_cinderBolt_split', proj.x, proj.z);
  for (const a of [-S.spreadDeg, 0, S.spreadDeg]) {
    const nd = rotate(d, a * DEG);
    fireBolt(ctx, { x: proj.x + nd.x * 0.2, y: proj.y, z: proj.z + nd.z * 0.2 }, nd, {
      pct: S.pct, scale: S.scale, split: false, bounces: opts.bounces, exclude: hitTarget, range: Math.max(6, B.range - proj.travelled),
    });
  }
}

/** Restless Embers: a fresh bolt leaps from the struck enemy to the nearest one not yet struck by this chain. */
function ricochet(ctx, from, left, chain) {
  const B = HEX.cinderBolt, pr = params('boltRicochet');
  const R = pr.range || 8;
  let best = null, bd = Infinity;
  for (const a of enemiesIn(from.pos.x, from.pos.z, R)) {
    if (chain.has(a) || a === from) continue;
    const d = (a.pos.x - from.pos.x) ** 2 + (a.pos.z - from.pos.z) ** 2;
    if (d < bd) { bd = d; best = a; }
  }
  if (!best) return;
  chain.add(best);
  HEXSTATS.ricochets++;
  const dx = best.pos.x - from.pos.x, dz = best.pos.z - from.pos.z, L = Math.hypot(dx, dz) || 1;
  const start = { x: from.pos.x + dx / L * 0.35, y: 1.1, z: from.pos.z + dz / L * 0.35 };
  fireBolt(ctx, start, { x: dx / L, z: dz / L }, { pct: B.ricochet.pct, scale: 0.95, split: false, bounces: left - 1, chain, exclude: from, target: best, homing: 9, range: R + 2 });
  G.fx.burst('ember', from.pos.x, 1.1, from.pos.z, { count: 6, speed: 2, light: false });
}

// ============================================================================================== Rime Burst
defineSkill({
  id: 'rimeBurst', cls: 'hexweaver', name: 'Rime Burst', unlockLevel: 2, cost: HEX.rimeBurst.cost, cooldown: HEX.rimeBurst.cooldown,
  element: 'frost', tags: ['spell', 'aoe'], targeting: 'self', clip: 'CastOmni', clipSpeed: HEX.rimeBurst.clipSpeed, face: false, recover: 0.04,
  describe(t) {
    const R = HEX.rimeBurst;
    return `A nova of killing frost bursts from you: ${t.dmg(R.pct)} frost damage within ${R.radius} m. Enemies within ${R.freezeR} m freeze solid, the rest are badly chilled. Frozen enemies shatter when they die.`
      + (t.has('novaFrostField') ? ` Long Winter: a freezing field lingers for ${params('novaFrostField').duration || 4} s.` : '');
  },
  impact(ctx) { const p = ctx.caster; nova(ctx, p.pos.x, p.pos.z, { pct: HEX.rimeBurst.pct }); },
});

/** One frost nova at (x, z): damage + freeze/chill, eruption ring, frost sigil, light. opts {pct, scale, sound}. */
function nova(ctx, x, z, opts = {}) {
  const R = HEX.rimeBurst, p = ctx.caster;
  const sc = opts.scale ?? 1, r = R.radius * sc, fr = R.freezeR * sc;
  HEXSTATS.novas++;
  const hits = G.combat.aoe(x, z, r, 'enemy', (t) => {
    const inner = Math.hypot(t.pos.x - x, t.pos.z - z) <= fr + (t.radius || 0.4) * 0.5;
    return ctx.hit(opts.pct ?? R.pct, {
      element: 'frost', knockback: R.knockback, noHitStop: true, noShake: true, origin: { x, z }, deathStyle: 'shatter', skillId: 'rimeBurst',
      status: inner ? { chill: { pct: 100, dur: 2.5 } } : { chill: { pct: R.chillOuter, dur: 3 } },
    });
  }, { numbers: 6 });
  G.fx.shockwave(x, z, { radius: r + 0.5, color: 0x5aa8f0, dur: 0.42, intensity: 0.6, height: 0.55, decal: 'frost', light: false });
  G.fx.ring(x, z, 0x6fb8ff, r, 0.38, { startRadius: 0.6, thickness: 0.22, intensity: 0.7 });
  fx?.crystals.erupt(x, z, { r: r * 0.92, n: Math.round(13 * sc + 3), height: 0.95 * sc, speed: 32, hold: 0.3 });
  fx?.sigils.add(x, z, { radius: fr, style: 'frost', color: 0x8fd0ff, intensity: 1.1, dur: 0.75, spin: 1.2, grow: 0.3 });
  G.fx.burst('frost', x, 0.9, z, { count: 14, speed: 3.6, scale: 1.1 * sc, light: false });
  G.fx.burst('frost', x, 0.5, z, { count: 8, speed: 6.5, scale: 0.8 * sc, light: false });
  G.fx.lightFlash(x, 1.6, z, 0x7fc4ff, 13, r * 2, 0.36);
  if (opts.main !== false && ctx.caster === p) G.fx.screenFlash('#c8ecff', 0.05, 0.16, { edge: true });
  if (opts.sound) play('skill_rimeBurst', x, z);
  spellFeel(hits, R.hitStop, R.shake, true);
  if (ctx.has('novaFrostField')) frostField(ctx, x, z, sc);
  return hits;
}

/** Long Winter: a freezing field where the nova went off (chills every tick → freezes, light frost damage). */
function frostField(ctx, x, z, sc = 1) {
  const F = HEX.rimeBurst.field, pr = params('novaFrostField'), p = ctx.caster;
  const dur = pr.duration || 4, r = F.r * sc;
  HEXSTATS.fields++;
  G.combat.groundEffects.add({
    x, z, r, dur, faction: 'enemy', tick: F.tick, visual: 'frost', source: p,
    hit: { source: p, amount: G.combat.weaponAvg(p, F.pct) * ctx.dmgMul, element: 'frost', skillId: 'rimeBurst', deathStyle: 'shatter', noRage: true },
    status: { chill: { pct: (pr.chillPct || 60) * 0.5, dur: 1.2 } },
  });
  // a rim of ice crystals keeps the field readable from the iso camera, and a frost sigil breathes under it
  if (fx) {
    const n = Math.round(10 * sc + 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.3;
      fx.crystals.spike(x + Math.cos(a) * r * (0.82 + Math.random() * 0.15), z + Math.sin(a) * r * (0.82 + Math.random() * 0.15), { angle: a, tilt: 0.45, h: 0.7 + Math.random() * 0.5, w: 0.8, dur: dur - 0.3, delay: 0.15 + Math.random() * 0.15, shatter: true });
    }
    fx.sigils.add(x, z, { radius: r * 0.95, style: 'frost', color: 0x7fc4ff, intensity: 0.9, dur, spin: 0.25, grow: 0.8, fadeOut: 0.6 });
  }
}

// ============================================================================================== Arc Lash
defineSkill({
  id: 'arcLash', cls: 'hexweaver', name: 'Arc Lash', unlockLevel: 4, cost: HEX.arcLash.cost, cooldown: HEX.arcLash.cooldown, element: 'lightning',
  tags: ['spell'], targeting: 'point', range: HEX.arcLash.range, clip: 'Cast', clipSpeed: HEX.arcLash.clipSpeed, recover: HEX.arcLash.recover,
  describe(t) {
    const A = HEX.arcLash;
    return `Lightning leaps from your hand to an enemy and bounces ${A.bounces} times between nearby foes, ${t.dmg(A.pct)} lightning damage per strike. Struck enemies are shocked (take 25 % more damage).`
      + (t.has('arcStorm') ? ` Stormherald: ${params('arcStorm').extraBounces || 6} more bounces, and every strike forks to ${params('arcStorm').forks || 2} more enemies.` : '');
  },
  impact(ctx) {
    const A = HEX.arcLash, p = ctx.caster;
    const o = castOrigin(p, 'Cast');
    castFlash(o.x, o.y, o.z, 0xa8c0ff, 0.8, 6);
    G.fx.burst('shock_spark', o.x, o.y, o.z, { count: 6, light: false });
    const first = arcFirstTarget(ctx, o);
    if (!first) {
      // no enemy in reach: the lash cracks into the ground toward the aim
      const d = aimDir(ctx, p.pos.x, p.pos.z);
      const L = Math.min(Math.max(3, ctx.dist), 8);
      const ex = p.pos.x + d.x * L, ez = p.pos.z + d.z * L;
      G.fx.bolt(o.x, o.y, o.z, ex, 0.05, ez, { color: 0xb8ccff, width: 0.2, branches: 2, dur: 0.2, lightIntensity: 14 });
      G.fx.decal('scorch', ex, ez, { size: 1, life: 4 });
      return;
    }
    const storm = ctx.has('arcStorm');
    const P = params('arcStorm');
    arcChain(ctx, { x: o.x, y: o.y, z: o.z }, first, {
      left: A.bounces + (storm ? (P.extraBounces || 6) : 0), forks: storm ? (P.forks || 2) : 0, i: 0, hit: new Set(),
    });
    G.cam?.shake(0.08, 0.1);
  },
});

function arcFirstTarget(ctx, o) {
  const A = HEX.arcLash, p = ctx.caster;
  const inRange = (a) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) <= A.range + 1.5;
  if (ctx.target && isEnemy(ctx.target) && inRange(ctx.target)) return ctx.target;
  let best = null, bd = Infinity;
  for (const a of enemiesIn(ctx.x, ctx.z, A.firstPickR)) {
    if (!inRange(a)) continue;
    const d = (a.pos.x - ctx.x) ** 2 + (a.pos.z - ctx.z) ** 2;
    if (d < bd) { bd = d; best = a; }
  }
  if (best) return best;
  const d = aimDir(ctx, p.pos.x, p.pos.z);
  const cone = G.spatial.queryCone(p.pos.x, p.pos.z, d.x, d.z, A.range, A.coneDeg * DEG, 'enemy', []).filter(isEnemy);
  for (const a of cone) {
    const dd = (a.pos.x - p.pos.x) ** 2 + (a.pos.z - p.pos.z) ** 2;
    if (dd < bd) { bd = dd; best = a; }
  }
  return best;
}

/** One hop of the chain: bolt from `from` to `t`, damage, shock, forks (arcStorm), then the next hop after a beat. */
function arcChain(ctx, from, t, st) {
  const A = HEX.arcLash;
  if (!isEnemy(t)) return;
  st.hit.add(t);
  const tx = t.pos.x, ty = Math.max(0.8, (t.height || 1.6) * 0.6), tz = t.pos.z;
  G.fx.bolt(from.x, from.y, from.z, tx, ty, tz, { color: 0xa8c0ff, width: 0.24, branches: 2, dur: 0.22, intensity: 1.05, lightIntensity: 12, sparks: true });
  const mul = Math.pow(A.falloff, st.i);
  G.combat.damage(t, ctx.hit(A.pct * mul, { element: 'lightning', status: { shock: { dur: A.shock } }, knockback: 0.25, origin: { x: from.x, z: from.z }, skillId: 'arcLash' }));
  HEXSTATS.arcHits++;
  G.fx.burst('shock_spark', tx, ty, tz, { count: 5, light: false });
  if (st.i > 0) play('skill_arcLash_bounce', tx, tz, { pitch: 1 + Math.min(0.5, st.i * 0.05) });
  // Stormherald: every strike forks to nearby enemies (single hop, they do not chain on)
  if (st.forks > 0) {
    const near = enemiesIn(tx, tz, A.storm.forkR).filter((a) => !st.hit.has(a))
      .sort((a, b) => ((a.pos.x - tx) ** 2 + (a.pos.z - tz) ** 2) - ((b.pos.x - tx) ** 2 + (b.pos.z - tz) ** 2));
    // the forks take the farther candidates: the nearest one is left for the main chain
    const pick = near.slice(1, 1 + st.forks);
    for (const f of pick) {
      st.hit.add(f);
      G.fx.bolt(tx, ty, tz, f.pos.x, Math.max(0.8, (f.height || 1.6) * 0.6), f.pos.z, { color: 0x98b0ff, width: 0.15, branches: 1, dur: 0.18, intensity: 0.85, light: false, sparks: false });
      G.combat.damage(f, ctx.hit(A.storm.forkPct * mul, { element: 'lightning', status: { shock: { dur: A.shock } }, origin: { x: tx, z: tz }, skillId: 'arcLash' }));
      HEXSTATS.arcForks++;
    }
  }
  if (st.left <= 0) return;
  let next = null, bd = Infinity;
  for (const a of enemiesIn(tx, tz, A.bounceR)) {
    if (st.hit.has(a)) continue;
    const d = (a.pos.x - tx) ** 2 + (a.pos.z - tz) ** 2;
    if (d < bd) { bd = d; next = a; }
  }
  if (!next) { G.fx.burst('shock_spark', tx, ty, tz, { count: 8, light: false }); return; }
  const nst = { ...st, left: st.left - 1, i: st.i + 1 };
  ctx.after(A.hop, () => arcChain(ctx, { x: tx, y: ty, z: tz }, next, nst));
}

// ============================================================================================== Veil Step
defineSkill({
  id: 'veilStep', cls: 'hexweaver', name: 'Veil Step', unlockLevel: 6, cost: HEX.veilStep.cost, cooldown: HEX.veilStep.cooldown, element: 'shadow',
  tags: ['spell', 'movement'], targeting: 'point', range: HEX.veilStep.maxRange, minRange: HEX.veilStep.minRange,
  clip: 'Cast', clipSpeed: HEX.veilStep.clipSpeed, recover: 0.02, noRepeat: true, uncancellable: true,
  describe(t) {
    const V = HEX.veilStep;
    return `Step through the veil to the cursor (up to ${V.maxRange} m), untouchable while you pass and for ${V.iframes} s after you arrive.`
      + (t.has('blinkNova') ? " Veilwalker: a Rime Burst erupts where you leave and where you arrive." : '');
  },
  cast(ctx) {
    const V = HEX.veilStep, p = ctx.caster;
    const sx = p.pos.x, sz = p.pos.z;
    const dest = landing(p, ctx.x, ctx.z);
    ctx.data.dest = dest; ctx.data.start = { x: sx, z: sz };
    HEXSTATS.blinks++;
    p.invulnerable = true;
    // departure: the veil folds in around the hero
    fx?.sigils.add(sx, sz, { radius: 1.6, style: 'veil', color: 0xb37dff, intensity: 1.7, dur: 0.7, spin: -3, grow: 1.4 });
    G.fx.burst('portal', sx, 0.2, sz, { count: 26, scale: 0.8, light: false });
    G.fx.burst('shadow', sx, 0.6, sz, { count: 10, scale: 0.8, light: false });
    G.fx.lightFlash(sx, 1.4, sz, 0xa070ff, 16, 7, 0.25);
    if (ctx.has('blinkNova')) nova(ctx, sx, sz, { scale: V.novaScale, pct: HEX.rimeBurst.pct, sound: true, main: false });
  },
  impact(ctx) {
    const V = HEX.veilStep, p = ctx.caster;
    const { dest, start } = ctx.data;
    if (!dest) return;
    // the streak the hero leaves through the veil (start → end), then the arrival bloom
    fx?.streaks.add({ x1: dest.x, y1: 1.05, z1: dest.z, x2: start.x, y2: 1.05, z2: start.z, w1: 0.55, w2: 0.3, color: 0x9a6aff, intensity: 1.6, style: 2, dur: 0.38, fadeOut: 0.3 });
    G.fx.trail('portal', start.x, 0.8, start.z, dest.x, 0.8, dest.z, { spacing: 0.7, count: 2, scale: 0.5 });
    p.pos.x = dest.x; p.pos.z = dest.z;
    p.vel?.set?.(0, 0, 0);
    p.stop();
    p._syncVisual?.();
    fx?.sigils.add(dest.x, dest.z, { radius: 1.9, style: 'veil', color: 0xc090ff, intensity: 1.8, dur: 0.8, spin: 2.5, grow: 0.2 });
    G.fx.burst('portal', dest.x, 0.2, dest.z, { count: 30, scale: 0.9, light: false });
    G.fx.ring(dest.x, dest.z, 0xc8a0ff, 2.2, 0.35, { startRadius: 0.3, thickness: 0.3, intensity: 1.6 });
    castFlash(dest.x, 1.1, dest.z, 0xc8a0ff, 1.8);
    G.fx.lightFlash(dest.x, 1.5, dest.z, 0xb080ff, 20, 8, 0.32);
    play('skill_veilStep_arrive', dest.x, dest.z);
    G.cam?.shake(0.1, 0.12);
    if (ctx.has('blinkNova')) nova(ctx, dest.x, dest.z, { scale: V.novaScale, pct: HEX.rimeBurst.pct, sound: true, main: false });
    // i-frames carry past the arrival (a blink into a pack must not be punished in the same frame); a task, so an area
    // change / death (cancelAll → end) can never leave the hero invulnerable
    let it = 0;
    G.skills.addTask((dt) => { it += dt; if (it < V.iframes) return true; if (!p.rolling) p.invulnerable = !!p.god; return false; }, { end: () => { p.invulnerable = !!p.god; } });
  },
  cancel(ctx) { const p = ctx.caster; if (!p.rolling) p.invulnerable = !!p.god; },
});

// ============================================================================================== Pyre Line
defineSkill({
  id: 'pyreLine', cls: 'hexweaver', name: 'Pyre Line', unlockLevel: 8, cost: HEX.pyreLine.cost, cooldown: HEX.pyreLine.cooldown, element: 'fire',
  tags: ['spell', 'aoe'], targeting: 'point', range: HEX.pyreLine.range, clip: 'Attack3', clipSpeed: HEX.pyreLine.clipSpeed, recover: 0.05,
  describe(t) {
    const W = HEX.pyreLine;
    return `Strike the earth and raise a ${W.length} m wall of fire across your aim for ${W.dur} s: ${t.dmg(W.eruptPct)} as it erupts, then ${t.dmg(W.tickPct)} every ${W.tick} s and a lingering burn to anything inside.`
      + (t.has('pyreRing') ? ` Girdle of the Pyre: the fire erupts outward from you, blasting nearby enemies away, and burns on as a ring around you (radius ${params('pyreRing').radius || 5} m).` : '');
  },
  impact(ctx) {
    const W = HEX.pyreLine, p = ctx.caster;
    if (ctx.has('pyreRing')) { pyreRing(ctx, p.pos.x, p.pos.z); return; }
    // wall perpendicular to the aim, centred on the target point (clamped to range by the skill system)
    const d = aimDir(ctx, p.pos.x, p.pos.z);
    const px = -d.z, pz = d.x;
    const cx = ctx.x, cz = ctx.z;
    const pts = [];
    for (let s = -W.length / 2; s <= W.length / 2 + 1e-3; s += 0.5) {
      const x = cx + px * s, z = cz + pz * s;
      if (G.nav && !G.nav.isWalkable(x, z)) continue;
      pts.push({ x, z, delay: (Math.abs(s) / (W.length / 2)) * 0.12 });   // ignites from the centre outward
    }
    const ax = cx - px * W.length / 2, az = cz - pz * W.length / 2;
    const shape = { line: { dirX: px, dirZ: pz, length: W.length, width: W.width } };
    fireWall(ctx, pts, cx, cz, (hitFn) => G.combat.aoe(ax, az, W.length, 'enemy', hitFn, shape), Math.max(1, Math.round(W.length / 4)));
  },
});

function pyreRing(ctx, x, z) {
  const W = HEX.pyreLine;
  const R = params('pyreRing').radius || 5;
  const pts = [];
  const n = Math.round(TAU * R / 0.5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R;
    if (G.nav && !G.nav.isWalkable(px, pz)) continue;
    pts.push({ x: px, z: pz, delay: (i % 2) * 0.04 });
  }
  const shape = { ring: { innerR: R - W.ring.width / 2 } };
  // pass 4 fix: the ring ERUPTS outward from the hero — the eruption hits the whole disc (enemies already in melee are
  // blasted out into the flames, knockback away from the hero); the burning ticks stay ring-shaped
  G.fx.ring(x, z, 0xff7a20, R, 0.32, { startRadius: 0.6, thickness: 0.55, intensity: 1.3 });
  G.fx.shockwave(x, z, { radius: R, color: 0xff6a1a, dur: 0.34, intensity: 0.7, height: 0.6, dust: true, light: false });
  fireWall(ctx, pts, x, z, (hitFn) => G.combat.aoe(x, z, R + W.ring.width / 2, 'enemy', hitFn, shape), 3, R,
    (hitFn) => G.combat.aoe(x, z, R + W.ring.width / 2, 'enemy', hitFn));
}

/** Shared wall logic: flames + scorch + lights + loop, an eruption hit, then burning ticks for `dur`. */
function fireWall(ctx, pts, cx, cz, hitArea, nLights = 2, ringR = 0, eruptArea = hitArea) {
  const W = HEX.pyreLine, p = ctx.caster;
  if (!pts.length) return;
  HEXSTATS.walls++;
  const wall = fx?.flames.wall(pts, { height: W.height, dur: W.dur, rise: 0.16 });
  for (let i = 0; i < pts.length; i += 2) G.fx.decal('scorch', pts[i].x, pts[i].z, { size: 1.5, life: W.dur + 3 });
  G.fx.burst('fire', cx, 0.4, cz, { count: 22, scale: 1.3, speed: 1.6, light: false });
  for (let i = 0; i < pts.length; i += 3) G.fx.burst('ember', pts[i].x, 0.6, pts[i].z, { count: 3, speed: 2.4, light: false });
  // the wall lights the ground around it while it burns
  const lights = [];
  for (let i = 0; i < nLights; i++) {
    const q = pts[Math.min(pts.length - 1, Math.floor((i + 0.5) / nLights * pts.length))];
    lights.push(G.lights.add({ x: q.x, y: 1.4, z: q.z, color: 0xff6a20, intensity: 12, distance: 9, decay: 1.6, flicker: 0.3, priority: 30 }));
  }
  G.fx.lightFlash(cx, 1.5, cz, 0xff7a2a, 16, 12, 0.3);
  const loop = G.audio?.loop ? G.audio.loop('skill_pyreLine_loop', { x: cx, z: cz, vol: 0.8, fadeIn: 0.2 }) : null;
  const erupt = eruptArea((t) => ctx.hit(W.eruptPct, { knockback: ringR ? 2.2 : 1.1, noHitStop: true, noShake: true, status: burn(ctx, W.burnPct, W.burnDur), origin: ringR ? { x: cx, z: cz } : { x: t.pos.x - 0.01, z: t.pos.z }, skillId: 'pyreLine' }));
  spellFeel(erupt, 0.05, W.shake, true);
  let t = 0, tickT = W.tick, emberT = 0, ticks = 0;
  const end = () => { for (const l of lights) l.remove(); loop?.stop?.(0.4); wall?.remove(); };
  G.skills.addTask((dt) => {
    t += dt; tickT -= dt; emberT -= dt;
    if (tickT <= 0) {
      tickT += W.tick;
      ticks++;
      hitArea(() => ({ source: p, amount: G.combat.weaponHit(p, W.tickPct * ctx.dmgMul), element: 'fire', isDot: true, noNumber: ticks % 3 !== 1, skillId: 'pyreLine', status: burn(ctx, W.burnPct, W.burnDur) }));
    }
    if (emberT <= 0 && pts.length) { emberT = 0.12; const q = pts[(Math.random() * pts.length) | 0]; G.fx.burst('ember', q.x, 1.2, q.z, { count: 2, speed: 1.5, light: false }); }
    const fadeK = Math.max(0, Math.min(1, (W.dur - t) / 0.6));
    for (const l of lights) l.set({ intensity: 12 * fadeK * (0.85 + 0.15 * Math.sin(t * 17)) });
    if (t >= W.dur) {
      end();
      if (ctx.has('seamBurst')) {   // Nahtbruch: die Naht reißt auf ganzer Länge auf
        const hits = hitArea(() => ctx.hit(TALENT_PARAMS.seamBurst.pct, { knockback: 1.6, noHitStop: true, noShake: true, status: burn(ctx, W.burnPct, W.burnDur), skillId: 'pyreLine' }));
        for (let i = 0; i < pts.length; i += 2) { G.fx.burst('fire', pts[i].x, 0.6, pts[i].z, { count: 7, scale: 1.2, speed: 2.4, light: false }); G.fx.burst('ember', pts[i].x, 0.6, pts[i].z, { count: 5, speed: 3.5, light: false }); }
        G.fx.lightFlash(cx, 1.5, cz, 0xff7a2a, 20, 13, 0.3);
        play('skill_emberComet_impact', cx, cz, { vol: 0.7 });
        spellFeel(hits, 0.05, W.shake, true);
      }
      return false;
    }
    return true;
  }, { end });
}

// ============================================================================================== Ember Comet
defineSkill({
  id: 'emberComet', cls: 'hexweaver', name: 'Ember Comet', unlockLevel: 11, cost: HEX.emberComet.cost, cooldown: HEX.emberComet.cooldown, element: 'fire',
  tags: ['spell', 'aoe'], targeting: 'point', range: HEX.emberComet.range, clip: 'Summon', clipSpeed: HEX.emberComet.clipSpeed, recover: 0.04,
  describe(t) {
    const C = HEX.emberComet;
    return `Call a comet down on the target area: after ${C.delay} s it strikes for ${t.dmg(C.pct)} fire damage within ${C.radius} m, hurls enemies away and leaves the ground burning.`
      + (t.has('cometTriple') ? ` Thrice-Burned: it falls ${params('cometTriple').count || 3} times.` : '');
  },
  impact(ctx) {
    const C = HEX.emberComet;
    const triple = ctx.has('cometTriple');
    const pr = params('cometTriple');
    const n = triple ? (pr.count || 3) : 1, every = pr.interval || 0.5, scatter = pr.scatter || 2.5;
    for (let i = 0; i < n; i++) {
      let x = ctx.x, z = ctx.z;
      if (i > 0) {
        const a = ctx.rot + (i % 2 ? 1 : -1) * (1.2 + Math.random() * 0.6);
        x += Math.sin(a) * scatter; z += Math.cos(a) * scatter;
        if (G.nav && !G.nav.isWalkable(x, z)) { x = ctx.x; z = ctx.z; }
      }
      comet(ctx, x, z, C.delay + i * every, i);
    }
  },
});

function comet(ctx, x, z, delay, i) {
  const C = HEX.emberComet;
  HEXSTATS.comets++;
  goldMarker('circle', { x, z, r: C.radius }, delay);
  // the comet rune sits INSIDE the gold player marker (pass 4: at 1.08 × radius it drew a second ring on top of the marker)
  fx?.sigils.add(x, z, { radius: C.radius * 0.62, style: 'comet', color: 0xff7a2a, intensity: 0.8, dur: delay + 0.12, spin: 1.6, grow: 0.5, fadeOut: 0.12 });
  ctx.after(Math.max(0, delay - 0.85), () => play('skill_emberComet_fall', x, z));
  if (i > 0) play('skill_emberComet', x, z, { vol: 0.45 });
  const from = skyFrom(x, z, C.height, i % 2 ? -1 : 1);
  fx?.comets.launch({ x, z, from, dur: delay, size: 1.2, kind: 'fire', onImpact: () => cometImpact(ctx, x, z, i) });
  if (!fx) ctx.after(delay, () => cometImpact(ctx, x, z, i));
}

function cometImpact(ctx, x, z, i) {
  const C = HEX.emberComet, p = ctx.caster;
  const hits = G.combat.aoe(x, z, C.radius, 'enemy', () => ctx.hit(C.pct, { heavy: true, knockback: C.knockback, noHitStop: true, noShake: true, status: burn(ctx, C.burnPct, C.burnDur), origin: { x, z }, skillId: 'emberComet' }), { numbers: 6 });
  // pass 4 fix (readability): the additive layers stacked into a white bloom blob that hid the ghouls for ~0.4 s — fewer,
  // deeper-orange layers + a weaker light keep silhouettes readable while the shockwave / debris / shake carry the weight
  G.fx.shockwave(x, z, { radius: C.radius + 2, color: 0xff6a1a, dur: 0.5, intensity: 0.85, height: 0.9, decal: 'scorch', debris: 12, light: false });
  fx?.blasts.add(x, 0.4, z, { radius: C.radius * 0.95, dur: 0.38, kind: 'fire', intensity: 0.38 });
  G.fx.debris('stone', x, 0.4, z, { count: 12, strength: 7.5 });
  G.fx.burst('fire', x, 0.5, z, { count: 16, scale: 1.4, speed: 2.6, light: false });
  G.fx.burst('ember', x, 0.6, z, { count: 30, speed: 5, light: false });
  G.fx.burst('smoke', x, 0.6, z, { count: 14, scale: 2, speed: 1.6, light: false });
  G.fx.ring(x, z, 0xff7a20, C.radius + 1, 0.45, { startRadius: 0.5, thickness: 0.4, intensity: 1.15 });
  G.fx.lightFlash(x, 2.6, z, 0xff5a10, 11, 14, 0.4);
  if (i === 0) G.fx.screenFlash('#ff9a50', 0.04, 0.18, { edge: true });
  play('skill_emberComet_impact', x, z);
  G.combat.groundEffects.add({
    x, z, r: C.groundR, dur: C.groundDur, faction: 'enemy', tick: 0.5, visual: 'fire', source: p,
    hit: { source: p, amount: G.combat.weaponAvg(p, C.groundPct) * ctx.dmgMul, element: 'fire', skillId: 'emberComet', status: burn(ctx, C.burnPct * 0.5, 1.5) },
  });
  spellFeel(hits, C.hitStop, C.shake, true);
}

// ============================================================================================== Shardstorm
defineSkill({
  id: 'shardstorm', cls: 'hexweaver', name: 'Shardstorm', unlockLevel: 14, cost: HEX.shardstorm.cost, cooldown: HEX.shardstorm.cooldown, element: 'frost',
  tags: ['spell', 'projectile'], targeting: 'point', range: HEX.shardstorm.range, los: true, clip: 'Attack2', clipSpeed: HEX.shardstorm.clipSpeed, recover: HEX.shardstorm.recover,
  describe(t) {
    const S = HEX.shardstorm;
    return `Sweep a fan of ${S.count} piercing ice shards across a cone, ${t.dmg(S.pct)} frost damage each. Every shard deepens the chill; enough of them freeze.`
      + (t.has('shardOrbit') ? ` Orbiting Shards: the shards whirl around you for ${S.orbit.dur} s, cutting what they touch, then launch at the cursor.` : '');
  },
  impact(ctx) {
    const S = HEX.shardstorm, p = ctx.caster;
    if (ctx.has('shardOrbit')) { orbitShards(ctx); return; }
    const o = castOrigin(p, 'Attack2');
    const d = aimDir(ctx, p.pos.x, p.pos.z);
    castFlash(o.x, o.y, o.z, 0x8fd0ff, 0.8, 6);
    G.fx.burst('frost_sparkle', p.pos.x + d.x * 0.8, 1.2, p.pos.z + d.z * 0.8, { count: 6, speed: 2, light: false });
    for (let i = 0; i < S.count; i++) {
      const a = (S.count > 1 ? (i / (S.count - 1) - 0.5) * 2 : 0) * S.spreadDeg * DEG + (Math.random() - 0.5) * 3 * DEG;
      const nd = rotate(d, a);
      shard(ctx, { x: p.pos.x + nd.x * 0.5, y: 1.15 + (Math.random() - 0.5) * 0.25, z: p.pos.z + nd.z * 0.5 }, nd, S.speed * (0.92 + Math.random() * 0.16), i % 4 === 0);
    }
  },
});

function shard(ctx, pos, dir, speed, lit = false) {
  const S = HEX.shardstorm, p = ctx.caster;
  const pr = G.combat.projectiles.spawn({
    owner: p, faction: 'hero', visual: 'iceShard', pos, y: pos.y, dir, speed, range: S.range, radius: 0.32, pierce: true, scale: 1.05, light: lit,
    hit: ctx.hit(S.pct, { element: 'frost', knockback: S.knockback, status: { chill: { pct: S.chill, dur: 2.5 } }, deathStyle: 'shatter', skillId: 'shardstorm' }),
  });
  if (pr) HEXSTATS.shards++;
  return pr;
}

/** Orbiting Shards: the shards circle the hero (cutting what they touch), then launch toward the cursor. */
function orbitShards(ctx) {
  const S = HEX.shardstorm, O = S.orbit, p = ctx.caster;
  const shards = [];
  for (let i = 0; i < S.count; i++) shards.push({ a: (i / S.count) * TAU, h: fx ? fx.crystals.shard({ scale: 0.55 }) : null, struck: new Set() });
  const loop = G.audio?.loop ? G.audio.loop('skill_shardstorm_orbit_loop', { x: p.pos.x, z: p.pos.z, vol: 0.8 }) : null;
  G.fx.burst('frost', p.pos.x, 1.2, p.pos.z, { count: 16, speed: 2, light: false });
  fx?.sigils.add(p.pos.x, p.pos.z, { radius: O.radius + 0.5, style: 'frost', color: 0x7fc4ff, intensity: 0.7, dur: O.dur + 0.15, spin: O.spin * 0.5, follow: p });
  const light = G.lights.add({ follow: p, offsetY: 1.2, color: 0x7fc4ff, intensity: 6, distance: 6, decay: 1.6, priority: 25 });
  let t = 0;
  const end = () => { for (const s of shards) s.h?.remove(); loop?.stop?.(0.15); light.remove(); };
  G.skills.addTask((dt) => {
    t += dt;
    const k = Math.min(1, t / 0.18);
    const r = O.radius * (0.3 + 0.7 * k);
    for (const s of shards) {
      s.a += O.spin * dt;
      const x = p.pos.x + Math.cos(s.a) * r, z = p.pos.z + Math.sin(s.a) * r, y = 1.15 + 0.15 * Math.sin(s.a * 2 + t * 6);
      s.h?.set(x, y, z, -Math.sin(s.a), 0.15, Math.cos(s.a), 0.55);
      for (const e of enemiesIn(x, z, 0.75)) {
        if (s.struck.has(e)) continue;
        s.struck.add(e);
        G.combat.damage(e, ctx.hit(O.pct, { element: 'frost', status: { chill: { pct: S.chill * 0.6, dur: 2 } }, deathStyle: 'shatter', origin: { x: p.pos.x, z: p.pos.z }, knockback: 0.4, skillId: 'shardstorm' }));
        HEXSTATS.orbitHits++;
      }
    }
    loop?.setPos?.(p.pos.x, p.pos.z);
    if (t < O.dur) return true;
    // launch: every shard flies from its orbit position toward the cursor (or the original aim), fanned a little
    const inp = G.input;
    const ax = inp && inp.groundValid ? inp.ground.x : ctx.x, az = inp && inp.groundValid ? inp.ground.z : ctx.z;
    let dx = ax - p.pos.x, dz = az - p.pos.z, L = Math.hypot(dx, dz);
    if (L < 0.5) { dx = Math.sin(p.rot); dz = Math.cos(p.rot); L = 1; }
    const d = { x: dx / L, z: dz / L };
    p.faceTo(p.pos.x + d.x, p.pos.z + d.z);
    shards.forEach((s, i) => {
      const x = p.pos.x + Math.cos(s.a) * r, z = p.pos.z + Math.sin(s.a) * r;
      const nd = rotate(d, ((i / (S.count - 1)) - 0.5) * 2 * S.spreadDeg * 0.6 * DEG);
      shard(ctx, { x, y: 1.15, z }, nd, S.speed, i % 4 === 0);
    });
    G.fx.burst('frost', p.pos.x + d.x, 1.2, p.pos.z + d.z, { count: 14, speed: 3.5, light: false });
    G.fx.lightFlash(p.pos.x, 1.4, p.pos.z, 0x9fdcff, 16, 7, 0.2);
    play('skill_shardstorm', p.pos.x, p.pos.z);
    p.model?.play('Attack1', { speed: 1.6, fade: 0.05, once: true });
    end();
    return false;
  }, { end });
}

// ============================================================================================== Stormcall
const storm = { on: false, t: 0, next: 0, loop: null, sigil: null, light: null, ctx: null, lastHit: new Map() };
defineSkill({
  id: 'stormcall', cls: 'hexweaver', name: 'Stormcall', unlockLevel: 17, cost: HEX.stormcall.cost, cooldown: HEX.stormcall.cooldown, element: 'lightning',
  tags: ['spell', 'buff'], targeting: 'self', clip: 'Shout', clipSpeed: HEX.stormcall.clipSpeed, face: false, noRepeat: true,
  isActive: () => storm.on,
  describe(t) {
    const S = HEX.stormcall;
    return `Call a storm over yourself for ${S.dur} s: lightning strikes a random enemy within ${S.radius} m every ${S.every} s for ${t.dmg(S.pct)} and shocks it.`
      + (t.has('stormChain') ? ` Chain of Storms: every strike chains to a second enemy for ${t.dmg(S.chain.pct)}.` : '');
  },
  impact(ctx) {
    const S = HEX.stormcall, p = ctx.caster;
    G.stats.addBuff({ id: 'stormcall', name: 'Stormcall', icon: 'stormcall', stats: {}, dur: S.dur, desc: 'Lightning strikes enemies around you' });
    stormOn(ctx);
    G.fx.burst('lightning', p.pos.x, 2.2, p.pos.z, { count: 10, light: false });
    G.fx.ring(p.pos.x, p.pos.z, 0xc8d8ff, S.radius, 0.5, { startRadius: 1, thickness: 0.25, intensity: 1.4 });
    G.fx.lightFlash(p.pos.x, 3, p.pos.z, 0xb8ccff, 20, 12, 0.3);
    G.cam?.shake(0.18, 0.25);
  },
});

function stormOn(ctx) {
  const S = HEX.stormcall, p = ctx.caster;
  stormOff(false);
  Object.assign(storm, { on: true, t: 0, next: 0.25, ctx });
  storm.lastHit.clear();
  storm.loop = G.audio?.loop ? G.audio.loop('skill_stormcall_loop', { x: p.pos.x, z: p.pos.z, vol: 0.8, fadeIn: 0.4 }) : null;
  // faint (pass 4): a 19 m ring with spokes for 6 s drew over everything else on screen at 0.4
  storm.sigil = fx ? fx.sigils.add(p.pos.x, p.pos.z, { radius: S.radius, style: 'storm', color: 0x7f9fe0, intensity: 0.22, dur: 0, spin: 0.35, follow: p, grow: 0.2 }) : null;
  storm.light = G.lights.add({ follow: p, offsetY: 4.5, color: 0x9ab8ff, intensity: 6, distance: 12, decay: 1.4, flicker: 0.4, priority: 35 });
  fx?.storm.set(true, p, S.radius * 0.6, 4.8);
  storm.task = G.skills.addTask((dt) => stormTick(dt), { end: () => stormOff(false) });
}

function stormTick(dt) {
  const S = HEX.stormcall;
  if (!storm.on) return false;
  const ctx = storm.ctx, p = ctx.caster;
  storm.t += dt;
  storm.next -= dt;
  storm.loop?.setPos?.(p.pos.x, p.pos.z);
  if (storm.next <= 0) {
    storm.next += S.every;
    const now = G.time.now;
    const list = enemiesIn(p.pos.x, p.pos.z, S.radius);
    if (list.length) {
      // prefer enemies not struck in the last 0.8 s: the storm spreads over the pack
      const fresh = list.filter((a) => now - (storm.lastHit.get(a) ?? -9) > 0.8);
      const pool = fresh.length ? fresh : list;
      const t = pool[(Math.random() * pool.length) | 0];
      storm.lastHit.set(t, now);
      strike(ctx, t);
    } else if (Math.random() < 0.45) {
      // nothing to strike: the storm still crackles into the ground around the hero
      const a = Math.random() * TAU, r = 3 + Math.random() * (S.radius - 3);
      skyBolt(p.pos.x + Math.cos(a) * r, p.pos.z + Math.sin(a) * r, 0.6);
    }
  }
  if (storm.t >= S.dur) { stormOff(true); return false; }
  return true;
}

/** Visual bolt from the storm cloud to the ground (x, z); k = brightness. */
function skyBolt(x, z, k = 1, y = 0.1) {
  const p = G.player;
  const sx = p ? p.pos.x + (x - p.pos.x) * 0.35 : x, sz = p ? p.pos.z + (z - p.pos.z) * 0.35 : z;
  G.fx.bolt(sx + (Math.random() - 0.5) * 2, 4.9, sz + (Math.random() - 0.5) * 2, x, y, z, { color: 0xb0c4ff, width: 0.3 * k, branches: 3, dur: 0.26, intensity: 1.15 * k, lightIntensity: 18 * k, jag: 0.45 });
  G.fx.decal('scorch', x, z, { size: 1.1 + 0.4 * k, life: 5 });
  fx?.glows.add({ x, y: 0.4, z, size: 1.4 * k, color: 0x9ab4ff, intensity: 1.0, dur: 0.16, grow: 0.5 });
  fx?.storm.flash(0.8 + 0.4 * k);
}

function strike(ctx, t) {
  const S = HEX.stormcall;
  HEXSTATS.strikes++;
  const x = t.pos.x, z = t.pos.z;
  skyBolt(x, z, 1, Math.max(0.6, (t.height || 1.6) * 0.5));
  G.combat.damage(t, ctx.hit(S.pct, { element: 'lightning', status: { shock: { dur: S.shock } }, knockback: 0.3, stagger: 0.2, origin: { x, z }, skillId: 'stormcall' }));
  G.fx.burst('shock_spark', x, 0.6, z, { count: 8, light: false });
  play('skill_stormcall_strike', x, z);
  G.cam?.shake(0.07, 0.1);
  if (ctx.has('stormChain')) {
    let best = null, bd = Infinity;
    for (const a of enemiesIn(x, z, S.chain.r)) {
      if (a === t) continue;
      const d = (a.pos.x - x) ** 2 + (a.pos.z - z) ** 2;
      if (d < bd) { bd = d; best = a; }
    }
    if (best) {
      HEXSTATS.chains++;
      const ty = Math.max(0.8, (t.height || 1.6) * 0.6);
      G.fx.bolt(x, ty, z, best.pos.x, Math.max(0.8, (best.height || 1.6) * 0.6), best.pos.z, { color: 0xa8c0ff, width: 0.22, branches: 2, dur: 0.22, intensity: 1.05, light: false });
      G.combat.damage(best, ctx.hit(S.chain.pct, { element: 'lightning', status: { shock: { dur: S.shock } }, origin: { x, z }, skillId: 'stormcall' }));
      G.fx.burst('shock_spark', best.pos.x, 0.8, best.pos.z, { count: 5, light: false });
      play('skill_arcLash_bounce', best.pos.x, best.pos.z, { vol: 0.7 });
    }
  }
}

function stormOff(expired) {
  if (!storm.on) return;
  storm.on = false;
  storm.loop?.stop?.(0.5); storm.loop = null;
  storm.sigil?.remove(); storm.sigil = null;
  storm.light?.remove(); storm.light = null;
  fx?.storm.set(false);
  if (G.stats?.hasBuff('stormcall')) G.stats.removeBuff('stormcall', expired);   // its buff:removed finds the storm already off
}

// ============================================================================================== Heaven's Break
defineSkill({
  id: 'heavensBreak', cls: 'hexweaver', name: "Heaven's Break", unlockLevel: 20, cost: HEX.heavensBreak.cost, cooldown: HEX.heavensBreak.cooldown, element: 'fire',
  tags: ['spell', 'aoe'], targeting: 'point', range: 16, clip: 'Summon', clipSpeed: HEX.heavensBreak.clipSpeed, recover: 0.05, noRepeat: true,
  describe(t) {
    const H = HEX.heavensBreak;
    return `Break the sky open: ${H.count} comets rain over ${H.area} m around the target for ${H.rainDur} s, each striking for ${t.dmg(H.pct)}.`
      + (t.has('heavensFrost') ? ' Frozen Heavens: the comets are ice and freeze everything they strike.' : ' Each comet leaves its victims burning.');
  },
  impact(ctx) {
    const H = HEX.heavensBreak;
    const frost = ctx.has('heavensFrost');
    const cx = ctx.x, cz = ctx.z;
    const col = frost ? 0x8fd0ff : 0xffa040;
    fx?.sigils.add(cx, cz, { radius: H.area + 0.8, style: 'comet', color: col, intensity: 0.55, dur: H.delay + H.rainDur + H.fall + 0.2, spin: 0.8, grow: 0.4, fadeOut: 0.4 });
    G.fx.ring(cx, cz, col, H.area + 0.8, 0.6, { startRadius: 0.5, thickness: 0.3, intensity: 1.4 });
    G.fx.lightFlash(cx, 4, cz, col, 18, 16, 0.4);
    G.cam?.shake(0.2, 0.3);
    // golden-angle spread over the disc, shuffled so the rain does not spiral
    const pts = [];
    for (let i = 0; i < H.count; i++) {
      const r = H.area * Math.sqrt((i + 0.5) / H.count) * 0.92, a = i * 2.39996 + Math.random() * 0.5;
      let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (G.nav && !G.nav.isWalkable(x, z)) { x = cx + Math.cos(a) * r * 0.4; z = cz + Math.sin(a) * r * 0.4; }
      pts.push({ x, z });
    }
    for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    let firstHit = true;
    pts.forEach((q, i) => {
      const start = H.delay + (i / H.count) * H.rainDur + Math.random() * 0.05;
      const land = start + H.fall;
      if (i % 2 === 0) ctx.after(start, () => play('skill_heavensBreak_fall', q.x, q.z));
      const from = skyFrom(q.x, q.z, H.height, i % 2 ? -1 : 1, H.lat, false);
      fx?.comets.launch({ x: q.x, z: q.z, from, delay: start, dur: H.fall, size: H.size, kind: frost ? 'frost' : 'fire', light: i % 3 === 0, onImpact: () => { rainImpact(ctx, q.x, q.z, frost, firstHit); firstHit = false; } });
      if (!fx) ctx.after(land, () => rainImpact(ctx, q.x, q.z, frost, false));
    });
  },
});

function rainImpact(ctx, x, z, frost, first) {
  const H = HEX.heavensBreak;
  HEXSTATS.rain++;
  if (frost) HEXSTATS.frostRain++;
  const hits = G.combat.aoe(x, z, H.radius, 'enemy', () => ctx.hit(H.pct, frost
    ? { element: 'frost', knockback: 1.2, noHitStop: true, noShake: true, origin: { x, z }, status: { freeze: { dur: H.freeze } }, deathStyle: 'shatter', skillId: 'heavensBreak' }
    : { element: 'fire', knockback: 1.4, noHitStop: true, noShake: true, origin: { x, z }, status: burn(ctx, H.burnPct, 2), skillId: 'heavensBreak' }), { numbers: 3 });
  if (frost) {
    fx?.blasts.add(x, 0.3, z, { radius: H.radius, dur: 0.32, kind: 'frost', intensity: 0.6 });
    fx?.crystals.erupt(x, z, { r: H.radius * 0.8, n: 8, height: 1.0, speed: 26, hold: 0.45 });
    G.fx.burst('frost', x, 0.6, z, { count: 16, speed: 3.5, light: false });
    G.fx.decal('frost', x, z, { size: H.radius * 1.6, life: 6 });
    G.fx.lightFlash(x, 1.8, z, 0x8fd0ff, 12, 8, 0.28);
    play('skill_heavensBreak_frost', x, z);
  } else {
    fx?.blasts.add(x, 0.3, z, { radius: H.radius, dur: 0.3, kind: 'fire', intensity: 0.42 });   // pass 4: 0.65 → 0.42 (bloom white-out)
    G.fx.burst('fire', x, 0.5, z, { count: 12, scale: 1.1, speed: 2, light: false });
    G.fx.burst('ember', x, 0.5, z, { count: 16, speed: 3.5, light: false });
    G.fx.decal('scorch', x, z, { size: H.radius * 1.6, life: 6 });
    G.fx.lightFlash(x, 1.8, z, 0xff6a20, 8, 8, 0.26);
    play('skill_heavensBreak_impact', x, z);
  }
  G.fx.shockwave(x, z, { radius: H.radius + 0.8, color: frost ? 0x9fdcff : 0xff6a1a, dur: 0.32, intensity: frost ? 0.9 : 0.7, height: 0.5, dust: !frost, light: false });
  if (first) spellFeel(hits, H.hitStop, [0.3, 0.25], true);
  else G.cam?.shake(0.16, 0.14);
}

// ============================================================================================== Ice Spear (Einzelziel)
const has = (a, key) => !!a?.status?.has?.(key);
defineSkill({
  id: 'iceSpear', cls: 'hexweaver', name: 'Ice Spear', unlockLevel: 3, cost: HEX.iceSpear.cost, cooldown: HEX.iceSpear.cooldown, element: 'frost',
  tags: ['spell', 'projectile'], targeting: 'point', range: HEX.iceSpear.castRange, los: true, clip: 'Attack2', clipSpeed: HEX.iceSpear.clipSpeed, recover: HEX.iceSpear.recover,
  describe(t) {
    const S = HEX.iceSpear;
    return G.i18n?.getLocale?.() === 'en'
      ? `Hurl a heavy spear of ice at a single target for ${t.dmg(S.pct)} frost damage. Chilled or frozen enemies take ${S.bonusPct}% more.`
      : `Schleudere einen schweren Speer aus Eis auf ein einzelnes Ziel: ${t.dmg(S.pct)} Frostschaden. Unterkühlte oder erstarrte Gegner erleiden ${S.bonusPct} % mehr.`;
  },
  impact(ctx) {
    const S = HEX.iceSpear, p = ctx.caster, P = G.combat.projectiles;
    if (P.live.length > 560) return;
    const o = castOrigin(p, 'Attack2'), d = aimDir(ctx, p.pos.x, p.pos.z);
    const target = ctx.target && isEnemy(ctx.target) ? ctx.target : null;
    castFlash(o.x, o.y, o.z, 0x8fd0ff, 1.1, 8);
    G.fx.burst('frost_sparkle', p.pos.x + d.x * 0.8, 1.2, p.pos.z + d.z * 0.8, { count: 8, speed: 2, light: false });
    P.spawn({
      owner: p, faction: 'hero', visual: 'iceShard', pos: { x: p.pos.x + d.x * 0.5, y: 1.2, z: p.pos.z + d.z * 0.5 }, y: 1.2, dir: d,
      speed: S.speed, range: S.range, radius: S.radius, scale: S.scale, homing: target ? S.homing : 0, homingRange: 3, target, light: true,
      hit: ctx.hit(S.pct, { element: 'frost', heavy: true, knockback: S.knockback, deathStyle: 'shatter', skillId: 'iceSpear' }),
      // der Zustand VOR dem Treffer zählt: erst prüfen, dann unterkühlt der Speer selbst
      onHit: (t) => {
        const x = t.pos.x, z = t.pos.z;
        if (t.alive && (has(t, 'chill') || has(t, 'freeze'))) {
          G.combat.damage(t, ctx.hit(S.pct * S.bonusPct / 100, { element: 'frost', noHitStop: true, deathStyle: 'shatter', skillId: 'iceSpear' }));
          fx?.crystals.erupt(x, z, { r: 1.1, n: 7, height: 0.9, speed: 30, hold: 0.25 });
        }
        if (t.alive) G.combat.status.apply(t, { chill: { pct: S.chill, dur: 3 } }, p);
        G.fx.ring(x, z, 0x8fd0ff, 1.8, 0.3, { startRadius: 0.3, thickness: 0.24, intensity: 0.8 });
        G.fx.lightFlash(x, 1.4, z, 0x7fc4ff, 11, 7, 0.25);
        play('skill_iceSpear_impact', x, z);
        spellFeel([t], S.hitStop, S.shake);
      },
    });
  },
});

// ============================================================================================== Thread Ward (Schutz)
const ward = { on: false, ref: null, until: 0, sigil: null, ctx: null };
const NOW = () => (G.time ? G.time.now : 0);
defineSkill({
  id: 'threadWard', cls: 'hexweaver', name: 'Thread Ward', unlockLevel: 9, cost: HEX.threadWard.cost, cooldown: HEX.threadWard.cooldown, element: 'shadow',
  tags: ['spell', 'buff'], targeting: 'self', clip: 'CastOmni', clipSpeed: HEX.threadWard.clipSpeed, face: false, noRepeat: true, recover: 0.04,
  isActive: () => ward.on,
  describe(t) {
    const S = HEX.threadWard;
    return G.i18n?.getLocale?.() === 'en'
      ? `A ward of threads swallows damage equal to ${S.absorbPct}% of your life for up to ${S.dur} s. When it tears under blows, it strikes everything within ${S.breakR} m for ${t.dmg(S.breakPct)} and throws it back.`
      : `Ein Schild aus Fäden schluckt bis zu ${S.dur} s lang Schaden in Höhe von ${S.absorbPct} % deines Lebens. Reißt er unter Schlägen, trifft er alles im Umkreis von ${S.breakR} m für ${t.dmg(S.breakPct)} und stößt es zurück.`;
  },
  impact(ctx) {
    const S = HEX.threadWard, p = ctx.caster;
    wardOff();
    const amt = Math.round(p.maxHp * S.absorbPct / 100 * ctx.dmgMul);
    Object.assign(ward, { on: true, ctx, until: NOW() + S.dur, ref: G.combat.addShield(p, amt, S.dur + 0.3, { kind: 'threadWard' }) });
    ward.sigil = fx?.sigils.add(p.pos.x, p.pos.z, { radius: 1.5, style: 'frost', color: 0xb088ff, intensity: 0.75, dur: S.dur, spin: 1.1, follow: p });
    const en = G.i18n?.getLocale?.() === 'en';
    G.stats.addBuff({ id: 'threadWard', name: en ? 'Thread Ward' : 'Fadenschild', icon: 'threadWard', stats: {}, dur: S.dur, desc: en ? `Absorbs ${amt} damage` : `Schluckt ${amt} Schaden` });
    G.fx.ring(p.pos.x, p.pos.z, 0xb088ff, 2.2, 0.4, { startRadius: 2.4, thickness: 0.2, intensity: 0.8 });
    G.fx.lightFlash(p.pos.x, 1.6, p.pos.z, 0xa080ff, 8, 6, 0.3);
    G.skills.addTask(() => {
      if (!ward.on || ward.ctx !== ctx) return false;
      if (!p.alive || NOW() >= ward.until) { wardOff(); return false; }
      if (p.shield === ward.ref) return true;
      const torn = !p.shield;        // von Schlägen aufgebraucht (nicht durch einen anderen Schild ersetzt)
      wardOff();
      if (torn) wardBreak(ctx);
      return false;
    }, { end: () => { if (ward.ctx === ctx) wardOff(); } });
  },
});
function wardOff() {
  if (!ward.on) return;
  ward.on = false; ward.sigil?.remove?.(); ward.sigil = null;
  const p = G.player;
  if (p && p.shield && p.shield === ward.ref) p.shield = null;
  ward.ref = null;
  if (G.stats?.hasBuff('threadWard')) G.stats.removeBuff('threadWard');
}
function wardBreak(ctx) {
  const S = HEX.threadWard, p = ctx.caster, x = p.pos.x, z = p.pos.z;
  const hits = G.combat.aoe(x, z, S.breakR, 'enemy', () => ctx.hit(S.breakPct, { element: 'shadow', knockback: S.knockback, noHitStop: true, noShake: true, origin: { x, z }, skillId: 'threadWard' }), { numbers: 4 });
  G.fx.shockwave(x, z, { radius: S.breakR + 0.4, color: 0x9a6aff, dur: 0.35, intensity: 0.7, height: 0.5, light: false });
  G.fx.lightFlash(x, 1.6, z, 0xa080ff, 12, 8, 0.3);
  play('skill_threadWard_break', x, z);
  spellFeel(hits, 0.04, [0.25, 0.22], true);
}

// ============================================================================================== Lightning Stitch (Einzelziel)
defineSkill({
  id: 'lightningStitch', cls: 'hexweaver', name: 'Lightning Stitch', unlockLevel: 12, cost: HEX.lightningStitch.cost, cooldown: HEX.lightningStitch.cooldown, element: 'lightning',
  tags: ['spell'], targeting: 'point', range: HEX.lightningStitch.range, clip: 'Cast', clipSpeed: HEX.lightningStitch.clipSpeed, recover: 0.04,
  describe(t) {
    const S = HEX.lightningStitch;
    return G.i18n?.getLocale?.() === 'en'
      ? `A single bolt drives into the target for ${t.dmg(S.pct)} lightning damage and shocks it for ${S.shock} s. Already shocked enemies take ${S.bonusPct}% more.`
      : `Ein einziger Blitz fährt in das Ziel: ${t.dmg(S.pct)} Blitzschaden und ${S.shock} s Schock. Bereits geschockte Gegner erleiden ${S.bonusPct} % mehr.`;
  },
  impact(ctx) {
    const S = HEX.lightningStitch;
    let t = ctx.target && isEnemy(ctx.target) ? ctx.target : null, bd = Infinity;
    if (!t) for (const a of enemiesIn(ctx.x, ctx.z, S.snapR)) { const d = (a.pos.x - ctx.x) ** 2 + (a.pos.z - ctx.z) ** 2; if (d < bd) { bd = d; t = a; } }
    fx?.sigils.add(t ? t.pos.x : ctx.x, t ? t.pos.z : ctx.z, { radius: 1.1, style: 'frost', color: 0xb0c4ff, intensity: 0.8, dur: S.delay + 0.25, spin: 4, grow: 0.1 });
    ctx.after(S.delay, () => {
      const live = t && isEnemy(t), x = live ? t.pos.x : ctx.x, z = live ? t.pos.z : ctx.z;
      for (let i = 0; i < 2; i++) G.fx.bolt(x + (Math.random() - 0.5) * 2, 5.6, z + (Math.random() - 0.5) * 2, x, 0.15, z, { color: 0xb4c6ff, width: i ? 0.16 : 0.32, branches: i ? 1 : 3, dur: 0.28, intensity: i ? 0.7 : 0.95, lightIntensity: i ? 0 : 14, light: !i, jag: 0.5 });
      G.fx.decal('scorch', x, z, { size: 1.6, life: 6 });
      G.fx.burst('shock_spark', x, 0.6, z, { count: 14, light: false });
      G.fx.ring(x, z, 0xb0c4ff, 2, 0.3, { startRadius: 0.3, thickness: 0.2, intensity: 0.9 });
      play('skill_stormcall_strike', x, z);
      if (!live) { G.cam?.shake(0.1, 0.12); return; }
      const pct = S.pct * (has(t, 'shock') ? 1 + S.bonusPct / 100 : 1);
      G.combat.damage(t, ctx.hit(pct, { element: 'lightning', heavy: true, status: { shock: { dur: S.shock } }, knockback: S.knockback, stagger: 0.3, origin: { x, z }, noHitStop: true, noShake: true, skillId: 'lightningStitch' }));
      spellFeel([t], S.hitStop, S.shake);
    });
  },
});

// ============================================================================================== install
/** Hooks + visuals the Hexweaver needs once G.combat / G.skills exist (called by installSkills). */
export function installHexweaver() {
  fx = new HexFx();
  fx.init();
  G.skills.hexFx = fx;
  G.loop.add('hexFx', ORDER.skills + 1, (dt, realDt) => fx.update(dt, realDt));
  G.events.on('game:ready', () => { if (G.params?.get('hexwarm') !== '0') fx.warmup(); });   // ?hexwarm=0: debug A/B
  G.events.on('area:exit', () => { stormOff(false); fx.clear(); });
  G.events.on('player:death', () => { G.stats?.removeBuff('stormcall'); stormOff(false); });
  G.events.on('buff:removed', ({ buff } = {}) => { if (buff && buff.id === 'stormcall') stormOff(false); });
  G.events.on('state:changed', ({ to }) => { if (to === 'menu') { G.stats?.removeBuff('stormcall'); stormOff(false); fx.clear(); } });
  installDebug();
  installDev();
}

function installDebug() {
  Object.assign(G.debug, {
    /** Hexweaver state: mods, counters, live effects. */
    hexweaver() {
      const p = G.player;
      return {
        mods: [...(p?.mods || [])].filter((m) => HEXWEAVER_MODS.includes(m)), mana: p ? Math.round(p.resource) : 0, manaMax: p?.resourceMax,
        storm: storm.on, stats: { ...HEXSTATS }, fx: fx ? fx.info() : null,
      };
    },
    /** Toggle / set a Hexweaver mod: hexMod('boltSplit', true|false|undefined). */
    hexMod(id, on) {
      const has = G.player?.mods?.has(id);
      const want = on === undefined ? !has : !!on;
      if (want && !has) G.stats.addMod(id); else if (!want && has) G.stats.removeMod(id);
      return G.player.mods.has(id);
    },
    hexReset() { for (const k in HEXSTATS) HEXSTATS[k] = 0; return true; },
  });
}

function installDev() {
  G.events.on('game:ready', () => {
    const dev = G.dev;
    if (!dev || !dev.addSection) return;
    const sec = dev.addSection('Fadenweber');
    dev.addInfo(sec, () => {
      const p = G.player;
      if (!p || !G.character) return '—';
      const s = HEXSTATS;
      return `${p.cls === 'hexweaver' ? '' : '(not a Hexweaver) '}mana ${Math.round(p.resource)}/${p.resourceMax} · storm ${storm.on ? 'on' : 'off'}\n`
        + `mods ${[...(p.mods || [])].filter((m) => HEXWEAVER_MODS.includes(m)).join(', ') || '—'}\n`
        + `bolts ${s.bolts} (split ${s.splits}, ricochet ${s.ricochets}) · arc ${s.arcHits}+${s.arcForks} · comets ${s.comets} · strikes ${s.strikes}`;
    });
    dev.addButton(sec, 'New Fadenweber', () => G.debug.newCharacter?.('hexweaver'));
    dev.addButton(sec, 'Unlock all (level 20)', () => G.debug.setLevel(Math.max(20, G.player.level)));
    dev.addButton(sec, 'Fill Mana', () => G.debug.fillResource(1));
    dev.addButton(sec, 'Reset cooldowns', () => G.debug.resetCooldowns());
    dev.addSelect(sec, 'Cast at cursor', [{ value: '', label: '— spell —' }, ...[...SKILL_DEFS.values()].filter((d) => d.cls === 'hexweaver').map((d) => ({ value: d.id, label: d.name }))], (v) => {
      if (v) G.debug.cast(v, undefined, undefined, { free: true, ignoreLevel: true });
    });
    for (const m of HEXWEAVER_MODS) {
      dev.addToggle(sec, m, () => !!G.player?.mods?.has(m), (on) => { if (on) G.stats.addMod(m); else G.stats.removeMod(m); });
    }
  });
}
