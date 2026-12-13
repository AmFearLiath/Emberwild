// Ironclad skills (DESIGN §4, Brief #31, #38, #42, #44): nine skills with their own behaviour, visuals, sounds,
// costs and cooldowns, plus the behaviour-changing mods (talents / legendaries, checked with G.skills.hasMod):
//   sunderShockwave · rushDrag · cyclonePull · cycloneFireTrail · skyfallAftershock · roarTaunt · quakeTrident ·
//   hookCone · anvilTriple · wrathEternal.  Tunables: src/game/feel.js (IRONCLAD); legendary params: LEGENDARY_MODS.
import { G } from '../core/G.js';
import { defineSkill } from './skillSystem.js';
import { IRONCLAD as T } from '../game/feel.js';
import { LEGENDARY_MODS } from '../data/items/legendaries.js';
import { TALENT_PARAMS } from '../data/talents.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const params = (mod) => (LEGENDARY_MODS[mod] && LEGENDARY_MODS[mod].params) || {};
const isEnemy = (a) => a && a.alive && a.faction === 'enemy' && !a.untargetable;
const bossLike = (a) => a && (a.kind === 'boss' || a.rank === 'miniboss' || a.rank === 'boss');
const play = (id, x, z, o) => G.audio?.play(id, { x, z, ...o });
const _slide = { x: 0, z: 0, blocked: false };
const _v = { x: 0, y: 0, z: 0 };

/** Hero hand world position (left forearm socket for throws), fallback: in front of the chest. */
function handPos(p, out = _v) {
  const s = p.model && p.model.sockets && p.model.sockets.socket_offhand_L;
  if (s && s.getWorldPosition) {
    const w = s.getWorldPosition(handPos._w || (handPos._w = new (p.pos.constructor)()));
    out.x = w.x; out.y = Math.max(0.6, w.y - (p.pos.y || 0)); out.z = w.z;
  } else { out.x = p.pos.x + Math.sin(p.rot) * 0.5; out.y = 1.25; out.z = p.pos.z + Math.cos(p.rot) * 0.5; }
  return out;
}

/** Move the hero by (dx, dz) with wall sliding; returns the distance actually moved. */
function moveHero(p, dx, dz) {
  const ox = p.pos.x, oz = p.pos.z;
  if (G.nav) { G.nav.slide(ox, oz, dx, dz, p.radius, _slide); p.pos.x = _slide.x; p.pos.z = _slide.z; }
  else { p.pos.x += dx; p.pos.z += dz; }
  p.vel.set(0, 0, 0);
  p._syncVisual?.();
  return Math.hypot(p.pos.x - ox, p.pos.z - oz);
}

/**
 * Gold player-skill ground marker that fills over `delay` s. Progress is driven here and the marker is removed just
 * before full (a fade, not the telegraph "resolve" flash — the skill's own impact is the flash).
 */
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

function feelHit(hs, shake, dirX, dirZ, punch) {
  if (hs) G.combat?.requestHitStop(hs);
  if (shake) G.cam?.shake(shake[0], shake[1]);
  if (punch && (dirX || dirZ)) G.cam?.punch(dirX, dirZ, punch);
}

/**
 * The ONE feel package of a big skill impact (its hits carry noHitStop / noShake, so combat adds nothing per target):
 * the skill's own hit-stop + shake signature from feel.js, a little longer / stronger the more it killed — a Skyfall
 * into 30 ghouls lands harder than into 3, but both still feel like Skyfall (not like a saturated generic shake).
 */
function skillFeel(hits, hs, shake, always = false) {
  const n = hits ? hits.length : 0;
  let kills = 0;
  if (hits) for (const h of hits) if (!h.alive) kills++;
  const boost = Math.min(1, kills / 12);
  if (hs && (n || always)) G.combat?.requestHitStop(Math.min(0.11, hs + 0.02 * boost), true);
  if (shake) G.cam?.shake(Math.min(0.9, shake[0] * (n ? 1 + 0.3 * boost : 0.8)), shake[1] * (1 + 0.2 * boost));
}

// ================================================================================================ Sunder
let sunderSwing = 0;
let sunderCount = 0;
defineSkill({
  id: 'sunder', cls: 'ironclad', name: 'Sunder', unlockLevel: 1, cost: 0, cooldown: 0, element: 'physical',
  tags: ['attack', 'melee'], targeting: 'melee', range: T.sunder.range,
  clip: () => T.sunder.clips[(sunderSwing++) % T.sunder.clips.length],
  clipSpeed: T.sunder.clipSpeed, recover: T.sunder.recover, cadence: T.sunder.cadence,
  describe(t) {
    const S = T.sunder;
    return `A crushing blow that cleaves everything in a wide arc in front of you for ${t.dmg(S.pct)} damage. Builds Rage. `
      + `Critical hits hurl enemies back and shatter the ones they kill.`
      + (t.has('sunderShockwave') ? ` Sundering Wave: every ${S.shockwave.every}rd Sunder sends a shockwave ${S.shockwave.length} m along the ground for ${t.dmg(S.shockwave.pct)}.` : '');
  },
  impact(ctx) {
    const S = T.sunder, p = ctx.caster;
    // soft lock (carry, pass 3): the swing follows the enemy it was aimed at when that enemy moved during the wind-up
    // (a bone archer backpedalling along a wall dodged swing after swing — 4 s "attack stalls" in the real-input play
    // session); only within S.track rad of the swing, and a target near the edge of reach gets a longer step in
    const t = ctx.target;
    let lunge = S.lunge;
    if (t && t.alive && !t.untargetable) {
      const tx = t.pos.x - p.pos.x, tz = t.pos.z - p.pos.z, td = Math.hypot(tx, tz);
      const da = Math.abs(Math.atan2(Math.sin(Math.atan2(tx, tz) - p.rot), Math.cos(Math.atan2(tx, tz) - p.rot)));
      if (td > 0.3 && td < S.radius + 2 && da < S.track) {
        p.faceTo(t.pos.x, t.pos.z);
        lunge = Math.max(S.lunge, Math.min(S.stepIn, td - (t.radius || 0.4) - (S.radius - 0.9)));
      }
    }
    const dx = Math.sin(p.rot), dz = Math.cos(p.rot);
    // the lunge step gives the swing weight; Shift (force stand) attacks truly in place
    if (!G.input?.down?.('forceStand')) moveHero(p, dx * lunge, dz * lunge);
    const dir = ctx.clip === 'Attack2' ? -1 : 1;
    G.fx.slash(p.pos.x, p.pos.z, p.rot, { heavy: true, radius: S.radius * 0.9, arc: S.halfAngle * 2.15, dir, height: 1.05, dur: 0.3, color: S.slashColor, echoColor: S.slashEcho, intensity: S.slashIntensity });
    let crits = 0;
    const hits = G.combat.aoe(p.pos.x, p.pos.z, S.radius, 'enemy', (t) => {
      const crit = Math.random() < (ctx.stats.critChance || 0) / 100;
      if (crit) crits++;
      return ctx.hit(S.pct, { area: false, crit, melee: true, heavy: crit, noHitStop: true, noShake: true, knockback: crit ? S.critKnockback : S.knockback, stagger: S.stagger, deathStyle: crit && !t.frozen ? 'explode' : undefined, origin: { x: p.pos.x, z: p.pos.z }, swingDir: dir });
    }, { cone: { dirX: dx, dirZ: dz, halfAngle: S.halfAngle }, numbers: 8 });   // the basic swing numbers every body it cleaves
    if (hits.length) {
      const f = hits[0];
      play('skill_sunder_impact', f.pos.x, f.pos.z);
      const killed = hits.some((h) => !h.alive);
      feelHit(crits ? S.hitStopCrit : killed ? S.hitStopKill : S.hitStop, crits ? S.critShake : S.shake, dx, dz, S.punch * (crits ? 1.8 : 1));
      p.gain(S.rageFlat);
      G.fx.burst('dust', p.pos.x + dx * 1.6, 0.1, p.pos.z + dz * 1.6, { count: 5, scale: 0.8 });
    }
    // Sundering Wave (talent): every Nth Sunder rolls a shockwave forward
    if (ctx.has('sunderShockwave') && (++sunderCount % S.shockwave.every) === 0) sunderWave(p, dx, dz, ctx);
  },
});

function sunderWave(p, dx, dz, ctx) {
  const W = T.sunder.shockwave;
  const x0 = p.pos.x + dx * 0.8, z0 = p.pos.z + dz * 0.8;
  const hit = new Set();
  let front = 0, nextFx = 0;
  play('skill_sunder_shockwave', x0, z0);
  G.fx.shockwave(x0, z0, { radius: 1.6, color: 0xffb070, dur: 0.3, intensity: 1.2 });
  G.skills.addTask((dt) => {
    const prev = front;
    front = Math.min(W.length, front + W.speed * dt);
    const ax = x0 + dx * prev, az = z0 + dz * prev, bx = x0 + dx * front, bz = z0 + dz * front;
    if (G.nav && !G.nav.isWalkable(bx, bz)) front = W.length;   // the wave breaks on walls
    for (const t of G.spatial.querySegment(ax, az, bx, bz, W.width / 2, 'enemy', [])) {
      if (hit.has(t)) continue;
      hit.add(t);
      G.combat.damage(t, ctx.hit(W.pct, { area: true, knockback: W.knockback, stagger: W.stagger, origin: { x: t.pos.x - dx, z: t.pos.z - dz }, modProc: true, skillId: 'sunderShockwave' }));
    }
    while (nextFx <= front) {
      const fx = x0 + dx * nextFx, fz = z0 + dz * nextFx;
      G.fx.burst('dust', fx, 0.1, fz, { count: 4, scale: 1.1, speed: 1.4 });
      if ((nextFx / 0.75 | 0) % 2 === 0) G.fx.shockwave(fx, fz, { radius: 1.3, color: 0xffc890, dur: 0.28, intensity: 0.9, dust: false, light: false });
      G.fx.decal('crack', fx, fz, { size: 1.3, rot: Math.atan2(dx, dz), life: 6 });
      nextFx += 0.75;
    }
    if (front >= W.length) { G.fx.lightFlash(bx, 0.8, bz, 0xffa060, 10, 6, 0.2); return false; }
    return true;
  });
}

// ================================================================================================ Bulwark Rush
defineSkill({
  id: 'bulwarkRush', cls: 'ironclad', name: 'Bulwark Rush', unlockLevel: 2, cost: T.bulwarkRush.cost, cooldown: T.bulwarkRush.cooldown,
  element: 'physical', tags: ['movement', 'attack'], targeting: 'point', range: T.bulwarkRush.maxDist, minRange: T.bulwarkRush.minDist,
  uncancellable: true, noRepeat: true,
  describe(t) {
    const R = T.bulwarkRush;
    return `Charge behind your shield up to ${R.maxDist} m, bowling enemies aside for ${t.dmg(R.pct)} and stunning them for ${R.stun} s; the charge ends in a shield bash.`
      + (t.has('rushDrag') ? ` Bulwark of the Last Gate: enemies are dragged along and detonate at the end for ${t.dmg(params('rushDrag').explodeDmgPct || 150)} fire damage.` : '');
  },
  cast(ctx) {
    const R = T.bulwarkRush, p = ctx.caster;
    let dx = ctx.dirX, dz = ctx.dirZ;
    let dist = Math.max(R.minDist, Math.min(R.maxDist, ctx.dist));
    if (ctx.target) dist = Math.max(R.minDist, Math.min(R.maxDist, ctx.dist - 0.9));
    const drag = ctx.has('rushDrag');
    const hit = new Set();
    const dragged = [];
    let traveled = 0, stuck = 0, dustAcc = 0, done = false;
    p.model?.play('Run', { once: true, loop: true, speed: R.clipSpeed, fade: 0.05 });
    if (p.model) p.model.root.rotation.x = 0.26;
    G.fx.burst('dust', p.pos.x, 0.1, p.pos.z, { count: 10, dir: { x: -dx, y: 0.3, z: -dz } });
    p.invulnerable = true;
    const finish = () => {
      if (done) return;
      done = true;
      if (p.model) p.model.root.rotation.x = 0;
      p.invulnerable = !!p.god;
      // shield bash at the end of the charge
      const bx = p.pos.x + dx * 1.0, bz = p.pos.z + dz * 1.0;
      p.model?.play('Attack1', { speed: 1.7, fade: 0.04, once: true });
      const bashed = G.combat.aoe(bx, bz, R.bashR, 'enemy', () => ctx.hit(R.bashPct, { knockback: R.bashKnock, heavy: true, noHitStop: true, noShake: true, status: { stun: { dur: R.bashStun } }, origin: { x: p.pos.x, z: p.pos.z } }));
      // warm, dim light at the bash point (a 16-strength light 1 m from the hero bloomed him and the bone-white pack white)
      G.fx.shockwave(bx, bz, { radius: R.bashR + 0.8, color: 0xffb070, dur: 0.35, intensity: 1.0, decal: 'crack', light: false });
      G.fx.lightFlash(bx + dx * 0.6, 1.2, bz + dz * 0.6, 0xff9a50, 6, 7, 0.22);
      G.fx.burst('sparks', bx, 1.0, bz, { count: 10, dir: { x: dx, y: 0.3, z: dz }, light: false });
      play('skill_bulwarkRush_impact', bx, bz);
      skillFeel(bashed, R.hitStop, R.shake, hit.size > 0);
      G.cam?.punch(dx, dz, 0.5);
      // Bulwark of the Last Gate: everything dragged along detonates
      if (drag) {
        const pr = params('rushDrag');
        const rr = pr.radius || 4;
        G.skills.motion.releaseDrags();
        G.combat.aoe(bx, bz, rr, 'enemy', () => ctx.hit(pr.explodeDmgPct || 150, { element: 'fire', knockback: 3.5, deathStyle: 'explode', status: { burn: { dps: G.combat.weaponAvg(p, 30), dur: 3 } }, skillId: 'rushDrag', modProc: true }));
        G.fx.burst('fire', bx, 0.8, bz, { count: 40, speed: 2.2, scale: 1.4 });
        G.fx.burst('ember', bx, 0.8, bz, { count: 30, speed: 2.5 });
        G.fx.shockwave(bx, bz, { radius: rr + 1.2, color: 0xff6a20, dur: 0.45, intensity: 1.6, decal: 'scorch', debris: 6 });
        G.fx.lightFlash(bx, 1.5, bz, 0xff7a2a, 40, 12, 0.35);
        play('skill_bulwarkRush_explode', bx, bz);
        G.cam?.shake(0.5, 0.4);
      }
    };
    ctx.recoverAfter = 0.1; ctx.busyAfter = 0.2;
    ctx.update = (dt) => {
      if (!p.alive) { done = true; if (p.model) p.model.root.rotation.x = 0; p.invulnerable = !!p.god; G.skills.motion.releaseDrags(); return false; }
      const step = Math.min(R.speed * dt, dist - traveled);
      const moved = moveHero(p, dx * step, dz * step);
      traveled += moved;
      stuck = moved < step * 0.3 ? stuck + dt : 0;
      dustAcc += moved;
      if (dustAcc > 0.55) { dustAcc = 0; G.fx.burst('dust', p.pos.x - dx * 0.4, 0.08, p.pos.z - dz * 0.4, { count: 3, scale: 1, speed: 0.8, light: false }); }
      for (const t of G.spatial.queryCircle(p.pos.x + dx * 0.5, p.pos.z + dz * 0.5, R.pathR, 'enemy', [])) {
        if (hit.has(t)) continue;
        hit.add(t);
        const rx = t.pos.x - p.pos.x, rz = t.pos.z - p.pos.z;
        const side = dx * rz - dz * rx >= 0 ? 1 : -1;
        const kx = -dz * side * 0.85 + dx * 0.45, kz = dx * side * 0.85 + dz * 0.45;
        if (drag && !bossLike(t)) {
          G.combat.damage(t, ctx.hit(R.pct, { status: { stun: { dur: R.stun + 0.6 } }, origin: { x: p.pos.x, z: p.pos.z } }));
          if (t.alive) {
            const k = dragged.length;
            dragged.push(t);
            const off = ((k % 5) - 2) * 0.55, row = Math.floor(k / 5) * 0.5;
            G.skills.motion.drag(t, () => ({ x: p.pos.x + dx * (R.drag.holdDist + row) - dz * off, z: p.pos.z + dz * (R.drag.holdDist + row) + dx * off }));
          }
        } else {
          G.combat.damage(t, ctx.hit(R.pct, { status: { stun: { dur: R.stun } }, origin: { x: t.pos.x - kx, z: t.pos.z - kz }, knockback: R.sideKnock }));
        }
        G.fx.burst('sparks', t.pos.x, 1.0, t.pos.z, { count: 8, light: false });
        play('skill_bulwarkRush_impact', t.pos.x, t.pos.z, { vol: 0.6 });
        G.cam?.shake(0.1, 0.1);
      }
      if (traveled >= dist - 1e-3 || stuck > 0.08) { finish(); return false; }
      return true;
    };
  },
  cancel(ctx) { const p = ctx.caster; if (p.model) p.model.root.rotation.x = 0; p.invulnerable = !!p.god; G.skills.motion.releaseDrags(); },
});

// ================================================================================================ Iron Cyclone
defineSkill({
  id: 'ironCyclone', cls: 'ironclad', name: 'Iron Cyclone', unlockLevel: 4, element: 'physical',
  tags: ['attack', 'channel', 'aoe'], targeting: 'self', clip: 'Channel', clipSpeed: T.ironCyclone.clipSpeed,
  channel: { startCost: T.ironCyclone.startCost, costPerSec: T.ironCyclone.costPerSec, tick: T.ironCyclone.tick, minTime: T.ironCyclone.minTime },
  face: false,
  describe(t) {
    const C = T.ironCyclone;
    return `Spin with your weapon outstretched, hitting everything within ${C.radius} m ${Math.round(1 / C.tick)} times per second for ${t.dmg(C.pct)}. `
      + `Costs ${C.startCost} Rage, then ${C.costPerSec} Rage per second while held; you move toward the cursor while spinning.`
      + (t.has('cyclonePull') ? ' Whirling Gravity: enemies are dragged into the storm of steel.' : '')
      + (t.has('cycloneFireTrail') ? ' Cinderstep: you leave a trail of burning ground.' : '');
  },
  cast(ctx) {
    const C = T.ironCyclone, p = ctx.caster;
    p.model?.play('Channel', { speed: ctx.clipRate, fade: 0.08 });
    ctx.clip = 'Channel';
    p.speedMul = C.moveMul;
    ctx.data.spin = p.rot;
    ctx.data.trailT = 0;
    ctx.data.shakeT = 0;
    ctx.data.loop = G.audio?.loop ? G.audio.loop('skill_ironCyclone_loop', { x: p.pos.x, z: p.pos.z }) : null;
    G.fx.burst('dust', p.pos.x, 0.1, p.pos.z, { count: 12, scale: 1.2, speed: 1.6 });
  },
  tick(ctx) {
    const C = T.ironCyclone, p = ctx.caster;
    ctx.data.spin += 2.4;
    G.fx.slash(p.pos.x, p.pos.z, ctx.data.spin, { heavy: true, radius: C.radius * 0.92, arc: 4.4, dir: 1, height: 0.95, dur: 0.26, tilt: 0.05, light: false, sparks: false, echo: true, color: T.sunder.slashColor, echoColor: T.sunder.slashEcho, intensity: C.slashIntensity });
    const hits = G.combat.aoe(p.pos.x, p.pos.z, C.radius, 'enemy', () => ctx.hit(C.pct, { knockback: C.knockback, stagger: C.stagger, melee: true, noRage: true, noHitStop: true, origin: { x: p.pos.x, z: p.pos.z } }));
    if (hits.length) {
      const h = hits[(Math.random() * hits.length) | 0];
      G.fx.burst('sparks', h.pos.x, 1.0, h.pos.z, { count: 6, light: false });
      p.gain(0.6 * Math.min(4, hits.length), { raw: true });
    }
    if (ctx.has('cyclonePull')) {
      const P = C.pull;
      for (const t of G.spatial.queryCircle(p.pos.x, p.pos.z, P.radius, 'enemy', [])) {
        const dx = p.pos.x - t.pos.x, dz = p.pos.z - t.pos.z, d = Math.hypot(dx, dz);
        if (d < C.radius * 0.55 || bossLike(t)) continue;
        G.combat.knockback(t, dx, dz, Math.min(P.metres, d - C.radius * 0.5));
      }
      G.fx.burst('dust', p.pos.x + Math.sin(ctx.data.spin) * P.radius * 0.8, 0.2, p.pos.z + Math.cos(ctx.data.spin) * P.radius * 0.8, { count: 3, scale: 1.1, speed: 2, dir: { x: -Math.sin(ctx.data.spin), y: 0.1, z: -Math.cos(ctx.data.spin) } });
    }
  },
  update(ctx, dt) {
    const C = T.ironCyclone, p = ctx.caster, inp = G.input;
    // steer toward the cursor while the channel key is held (player.js integrates the path with wall sliding)
    if (inp.groundValid && ctx.held()) {
      const gx = inp.ground.x, gz = inp.ground.z;
      if (Math.hypot(gx - p.pos.x, gz - p.pos.z) > 0.7) { p.path = [{ x: gx, z: gz }]; p.dest = p.path[0]; } else p.stop();
    }
    ctx.data.loop?.setPos?.(p.pos.x, p.pos.z);
    ctx.data.shakeT -= dt;
    if (ctx.data.shakeT <= 0) { ctx.data.shakeT = C.shakeEvery; G.cam?.shake(C.shake[0], C.shake[1]); }
    if (ctx.has('cycloneFireTrail')) {
      ctx.data.trailT -= dt;
      if (ctx.data.trailT <= 0) {
        ctx.data.trailT = C.trail.every;
        const pr = params('cycloneFireTrail');
        const dur = pr.trailDuration || 3;
        G.combat.groundEffects.add({
          x: p.pos.x, z: p.pos.z, r: C.trail.r, dur, faction: 'enemy', tick: 0.5, visual: 'fire', source: p,
          hit: { source: p, amount: G.combat.weaponAvg(p, (pr.trailDps || 0.35) * 100 * 0.5) * ctx.dmgMul, element: 'fire', skillId: 'cycloneFireTrail', modProc: true, noRage: true, status: { burn: { dps: G.combat.weaponAvg(p, 15), dur: 1.5 } } },
        });
      }
    }
  },
  end(ctx) {
    const p = ctx.caster;
    ctx.data.loop?.stop?.(0.15);
    play('skill_ironCyclone_end', p.pos.x, p.pos.z);
    p.speedMul = 1;
    p.stop();
  },
});

// ================================================================================================ Skyfall
defineSkill({
  id: 'skyfall', cls: 'ironclad', name: 'Skyfall', unlockLevel: 6, cost: T.skyfall.cost, cooldown: T.skyfall.cooldown,
  element: 'physical', tags: ['movement', 'aoe'], targeting: 'point', range: T.skyfall.maxRange, minRange: T.skyfall.minRange,
  clip: 'Leap', clipSpeed: T.skyfall.clipSpeed, uncancellable: true, noRepeat: true,
  describe(t) {
    const S = T.skyfall;
    return `Leap up to ${S.maxRange} m and slam into the ground, dealing ${t.dmg(S.pct)} to everything within ${S.radius} m and stunning them for ${S.stun} s.`
      + (t.has('skyfallAftershock') ? ` Pauldrons of the Falling Sky: ${params('skyfallAftershock').rings || 3} aftershock rings follow the landing.` : '');
  },
  cast(ctx) {
    const p = ctx.caster;
    let ex = ctx.x, ez = ctx.z;
    const nav = G.nav;
    if (nav) {
      // land only where the hero can walk out again: the hero's own connected region (or the open map when he is
      // somehow in a pocket already) — a walkable cell between cliff rocks is not a valid landing spot
      let region = nav.regionAt ? nav.regionAt(p.pos.x, p.pos.z) : 0;
      if (nav.regionAt && (!region || nav.regionSize(region) < 400)) region = nav.mainRegion();
      const inRegion = !nav.regionAt || nav.regionAt(ex, ez) === region;
      if (!nav.isWalkable(ex, ez, p.radius) || !inRegion) {
        const s = nav.nearestInRegion ? nav.nearestInRegion(ex, ez, region, p.radius, 6) : nav.nearestWalkable(ex, ez, p.radius, 6);
        if (s) { ex = s.x; ez = s.z; } else { ex = p.pos.x; ez = p.pos.z; }
      }
    }
    const sx = p.pos.x, sz = p.pos.z;
    const takeoff = 0.22 / ctx.clipRate * 1.0, land = ctx.impactT;
    ctx.data.end = { x: ex, z: ez };
    let t = 0;
    G.fx.burst('dust', sx, 0.1, sz, { count: 14, scale: 1.2, speed: 1.4 });
    ctx.recoverAfter = 0.12; ctx.busyAfter = 0.22;
    ctx.update = (dt) => {
      t += dt;
      if (t >= takeoff && !ctx.data.air) { ctx.data.air = true; p.invulnerable = true; G.fx.burst('dust', sx, 0.1, sz, { count: 10, speed: 2 }); }
      const u = Math.max(0, Math.min(1, (t - takeoff) / Math.max(0.05, land - takeoff)));
      const k = u * u * (3 - 2 * u);
      p.pos.x = sx + (ex - sx) * k; p.pos.z = sz + (ez - sz) * k;
      p.vel.set(0, 0, 0);
      p._syncVisual?.();
      return t < land + 0.12 / ctx.clipRate;
    };
  },
  impact(ctx) {
    const S = T.skyfall, p = ctx.caster;
    p.pos.x = ctx.data.end.x; p.pos.z = ctx.data.end.z; p._syncVisual?.();
    p.invulnerable = !!p.god;
    const x = p.pos.x, z = p.pos.z;
    const hits = G.combat.aoe(x, z, S.radius, 'enemy', () => ctx.hit(S.pct, { knockback: S.knockback, heavy: true, noHitStop: true, noShake: true, status: { stun: { dur: S.stun } }, origin: { x, z } }));
    G.fx.shockwave(x, z, { radius: S.radius + 1.6, color: 0xffa860, dur: 0.48, intensity: 0.8, height: 0.7, decal: 'slam', debris: 12, light: false });
    G.fx.burst('impact', x, 0.4, z, {});
    G.fx.burst('dust', x, 0.15, z, { count: 30, scale: 1.6, speed: 3 });
    G.skills.fx.spikes.burst(x, z, { n: 9, r: S.radius * 0.75, height: 1.0, hold: 0.18 });
    G.fx.lightFlash(x, 2.2, z, 0xffb070, 14, 12, 0.3);   // warm, not white: the hero must stay visible in his own slam
    G.fx.screenFlash('#fff2dc', S.flash, 0.18);
    play('skill_skyfall_impact', x, z);
    skillFeel(hits, S.hitStop, S.shake, true);
    if (ctx.has('skyfallAftershock')) {
      const pr = params('skyfallAftershock'), A = S.aftershock;
      const rings = pr.rings || 3, every = pr.interval || 0.35;
      for (let i = 0; i < rings; i++) {
        ctx.after(every * (i + 1), () => {
          const R = A.radius0 + A.step * i;
          G.combat.aoe(x, z, R, 'enemy', () => ctx.hit(pr.dmgPct || 60, { knockback: 1.6, stagger: 0.3, status: { stun: { dur: 0.6 } }, skillId: 'skyfallAftershock', modProc: true, origin: { x, z } }), { ring: { innerR: Math.max(0, R - A.width) } });
          G.fx.shockwave(x, z, { radius: R, startRadius: Math.max(0.5, R - A.width * 1.4), color: 0xff9a50, dur: 0.38, intensity: 1.2, height: 0.7, debris: 3 });
          G.fx.decal('crack', x + (Math.random() - 0.5) * R, z + (Math.random() - 0.5) * R, { size: 2, glow: 0.8 });
          play('skill_skyfall_aftershock', x, z);
          G.cam?.shake(0.22, 0.2);
        });
      }
    }
  },
  cancel(ctx) { ctx.caster.invulnerable = !!ctx.caster.god; },
});

// ================================================================================================ Iron Roar
defineSkill({
  id: 'warCry', cls: 'ironclad', name: 'Iron Roar', unlockLevel: 8, cost: T.warCry.cost, cooldown: T.warCry.cooldown,
  element: 'physical', tags: ['buff'], targeting: 'self', clip: 'Shout', clipSpeed: T.warCry.clipSpeed, face: false, noRepeat: true,
  isActive: () => !!G.stats?.hasBuff('warCry'),
  describe(t) {
    const W = T.warCry;
    return `Roar for ${W.dur} s: +${W.buff.armorPct}% armour and +${W.buff.dmgPct}% damage, gain ${W.rage} Rage. `
      + (t.has('roarTaunt') ? `Taunting Roar: enemies within ${W.taunt.radius} m are dragged toward you and fixate on you.` : `Weak monsters within ${W.fearR} m flee in terror.`);
  },
  impact(ctx) {
    const W = T.warCry, p = ctx.caster, x = p.pos.x, z = p.pos.z;
    G.stats.addBuff({ id: 'warCry', name: 'Iron Roar', icon: 'warCry', stats: { ...W.buff }, dur: W.dur, desc: `+${W.buff.armorPct}% armour, +${W.buff.dmgPct}% damage` });
    p.gain(W.rage, { raw: true });
    if (ctx.has('roarTaunt')) {
      const R = W.taunt;
      for (const m of G.spatial.queryCircle(x, z, R.radius, 'enemy', [])) {
        const dx = x - m.pos.x, dz = z - m.pos.z, d = Math.hypot(dx, dz);
        if (!bossLike(m) && d > 1.6) G.skills.motion.pull(m, x, z, 0.35, Math.max(1.2, d - R.pull));
        m.aggro = true; m.target = p; m.taunter = p; m.tauntT = R.tauntDur;
        if (G.monsters?.aggroPack) G.monsters.aggroPack(m, p);
        G.combat.status.apply(m, { stun: { dur: 0.45 } }, p);
        G.fx.burst('ember', m.pos.x, 1.6, m.pos.z, { count: 3, light: false });
      }
      G.fx.ring(x, z, 0xff5a2a, 1.5, 0.45, { startRadius: R.radius, thickness: 0.25, intensity: 1.6 });   // collapsing ring: the pull
    } else {
      for (const m of G.spatial.queryCircle(x, z, W.fearR, 'enemy', [])) {
        if (bossLike(m) || (m.rank && m.rank !== 'normal')) continue;
        if (m.hp > m.maxHp * W.fearHpFrac) continue;
        G.combat.status.apply(m, { fear: { dur: W.fearDur } }, p);
      }
    }
    // a roar is a sound wave, not an explosion: thin rings + embers, a modest light (the old bright disc washed out
    // ~40 % of the screen under bloom)
    G.fx.shockwave(x, z, { radius: W.fearR * 0.8, color: 0xff8a3a, dur: 0.5, intensity: 0.5, height: 0.4, light: false });
    G.fx.ring(x, z, 0xffb060, W.fearR * 0.8, 0.45, { thickness: 0.22, intensity: 1.3 });
    G.fx.burst('ember', x, 1.4, z, { count: 34, speed: 2.4 });
    G.fx.lightFlash(x, 2.5, z, 0xff8a3a, 12, 10, 0.35);
    G.fx.column?.(x, z, { color: 0xff8a3a, height: 6, dur: 0.6, width: 1.4 });
    G.cam?.shake(W.shake[0], W.shake[1]);
  },
});

// ================================================================================================ Earthsplitter
defineSkill({
  id: 'earthsplitter', cls: 'ironclad', name: 'Earthsplitter', unlockLevel: 11, cost: T.earthsplitter.cost, cooldown: T.earthsplitter.cooldown,
  element: 'physical', tags: ['attack', 'aoe'], targeting: 'point', range: 0, clip: 'Attack3', clipSpeed: T.earthsplitter.clipSpeed, recover: 0.1,
  describe(t) {
    const E = T.earthsplitter;
    return `Drive your weapon into the ground: a ${E.length} m fissure tears forward and erupts after a heartbeat for ${t.dmg(E.pct)}, hurling enemies into the air and stunning them.`
      + (t.has('quakeTrident') ? ' Tectonic Maul: three fissures split in a fan.' : '');
  },
  impact(ctx) {
    const E = T.earthsplitter, p = ctx.caster;
    const base = p.rot;
    const fan = ctx.has('quakeTrident') ? params('quakeTrident') : null;
    const n = fan ? (fan.count || 3) : 1, spread = (fan ? (fan.spreadDeg || 25) : 0) * DEG;
    G.fx.shockwave(p.pos.x + Math.sin(base) * 1.2, p.pos.z + Math.cos(base) * 1.2, { radius: 2, color: 0xffb070, dur: 0.3, intensity: 1.2, decal: 'crack' });
    G.fx.burst('dust', p.pos.x + Math.sin(base) * 1.2, 0.1, p.pos.z + Math.cos(base) * 1.2, { count: 14, scale: 1.3 });
    play('skill_earthsplitter_rumble', p.pos.x, p.pos.z);
    G.cam?.shake(0.18, 0.2);
    for (let i = 0; i < n; i++) {
      const a = base + (n > 1 ? (i - (n - 1) / 2) * spread : 0);
      fissure(ctx, p.pos.x + Math.sin(a) * 0.9, p.pos.z + Math.cos(a) * 0.9, Math.sin(a), Math.cos(a), i === 0);
    }
  },
});

/** Eine Bruchlinie. again: zweiter Aufbruch durch „Nachbeben“, mit diesem Anteil des Schadens. */
function fissure(ctx, x0, z0, dx, dz, main, again = 0) {
  const E = T.earthsplitter;
  let len = E.length;
  // stop the fissure at walls
  if (G.nav) for (let s = 0.5; s <= E.length; s += 0.5) { if (!G.nav.isWalkable(x0 + dx * s, z0 + dz * s)) { len = Math.max(2, s - 0.25); break; } }
  const rot = Math.atan2(dx, dz);
  goldMarker('line', { x: x0, z: z0, dir: rot, length: len, width: E.width }, E.delay);
  // the crack races ahead during the rumble
  let front = 0, nextDecal = 0;
  const speed = len / (E.delay * 0.8);
  G.skills.addTask((dt) => {
    front = Math.min(len, front + speed * dt);
    while (nextDecal <= front) {
      const fx = x0 + dx * nextDecal, fz = z0 + dz * nextDecal;
      G.fx.decal('crack', fx, fz, { size: 1.6, rot: rot + (Math.random() - 0.5) * 0.6, glow: 1.3, life: 7 });
      G.fx.burst('dust', fx, 0.1, fz, { count: 2, scale: 0.8, speed: 0.7, light: false });
      nextDecal += 0.9;
    }
    return front < len;
  });
  ctx.after(E.delay, () => {
    const hits = G.combat.aoe(x0, z0, len, 'enemy', (t) => ctx.hit(E.pct * (again || 1), { knockback: 0.5, noHitStop: true, noShake: true, status: { stun: { dur: E.stun } }, origin: { x: t.pos.x - dz * 0.01, z: t.pos.z + dx * 0.01 } }), { line: { dirX: dx, dirZ: dz, length: len, width: E.width } });
    for (const t of hits) if (t.alive && !bossLike(t)) G.skills.motion.lift(t, E.lift, E.liftDur);
    // the eruption is the payoff: a wall of rock spikes along the WHOLE fissure (also where no enemy stands), stone
    // debris and a dust curtain, racing outward from the hero
    for (let s = 0.4; s <= len; s += 0.65) {
      const fx = x0 + dx * s, fz = z0 + dz * s;
      G.skills.fx.spikes.burst(fx, fz, { n: 3, r: E.width * 0.36, height: 1.75, delay: s / 32, hold: 0.32 });
      if (Math.random() < 0.6) G.fx.debris('stone', fx, 0.3, fz, { count: 2, strength: 4.5 });
      G.fx.burst('dust', fx, 0.2, fz, { count: 4, scale: 1.4, speed: 1.8, light: false });
    }
    const mx = x0 + dx * len * 0.5, mz = z0 + dz * len * 0.5;
    G.fx.lightFlash(mx, 1.0, mz, 0xff9a50, 15, len, 0.3);
    if (main) { play('skill_earthsplitter_erupt', mx, mz); skillFeel(hits, E.hitStop, E.shake); }
    if (!again && ctx.has('faultEcho')) {
      const F = TALENT_PARAMS.faultEcho;
      ctx.after(Math.max(0, F.delay - E.delay), () => fissure(ctx, x0, z0, dx, dz, main, F.pct / 100));
    }
  });
}

// ================================================================================================ Chain Hook
defineSkill({
  id: 'chainHook', cls: 'ironclad', name: 'Chain Hook', unlockLevel: 14, cost: T.chainHook.cost, cooldown: T.chainHook.cooldown,
  element: 'physical', tags: ['attack'], targeting: 'point', range: 0, clip: 'Cast', clipSpeed: T.chainHook.clipSpeed, recover: 0.08,
  describe(t) {
    const H = T.chainHook;
    return `Hurl a barbed chain up to ${H.range} m: the first enemy it strikes takes ${t.dmg(H.pct)}, is stunned and dragged to your feet.`
      + (t.has('hookCone') ? " Gaoler's Grasp: the chain fans out and drags every enemy in a cone." : '');
  },
  impact(ctx) {
    const H = T.chainHook, p = ctx.caster;
    const dx = Math.sin(p.rot), dz = Math.cos(p.rot);
    if (ctx.has('hookCone')) {
      const half = (params('hookCone').halfAngleDeg || 35) * DEG;
      const list = G.spatial.queryCone(p.pos.x, p.pos.z, dx, dz, H.range, half, 'enemy', []).filter(isEnemy)
        .sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z)).slice(0, H.maxTargets);
      if (!list.length) { throwHook(ctx, dx, dz, null); return; }
      for (const t of list) throwHook(ctx, t.pos.x - p.pos.x, t.pos.z - p.pos.z, t);
      // the fan itself: three extra visual chains that whip out to the cone edges
      for (const s of [-1, 1]) throwHook(ctx, Math.sin(p.rot + s * half), Math.cos(p.rot + s * half), null, true);
    } else throwHook(ctx, dx, dz, null);
  },
});

/** One hook: flies until it strikes an enemy (or `target`), then reels it in. visualOnly: whips out and back. */
function throwHook(ctx, dx, dz, target, visualOnly = false) {
  const H = T.chainHook, p = ctx.caster;
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const chain = G.skills.fx.chains.add();
  const h0 = handPos(p);
  let hx = h0.x, hz = h0.z, travel = 0, state = 'out', victim = null, t = 0;
  const maxR = visualOnly ? H.range * 0.75 : target ? Math.min(H.range, Math.hypot(target.pos.x - p.pos.x, target.pos.z - p.pos.z) + 0.5) : H.range;
  chain.slack = 0.15;
  G.skills.addTask((dt) => {
    t += dt;
    const hp = handPos(p);
    if (state === 'out') {
      const step = H.speed * dt;
      const nx = hx + dx * step, nz = hz + dz * step;
      if (!visualOnly) {
        let hitT = null;
        if (target) { if (isEnemy(target) && Math.hypot(target.pos.x - nx, target.pos.z - nz) < H.radius + (target.radius || 0.4) + step) hitT = target; }
        else {
          let best = Infinity;
          for (const a of G.spatial.querySegment(hx, hz, nx, nz, H.radius, 'enemy', [])) {
            const d = (a.pos.x - p.pos.x) ** 2 + (a.pos.z - p.pos.z) ** 2;
            if (d < best) { best = d; hitT = a; }
          }
        }
        if (hitT) {
          victim = hitT; state = 'pull'; t = 0;
          G.combat.damage(hitT, ctx.hit(H.pct, { area: false, status: { stun: { dur: H.stun + H.pullTime } }, origin: { x: p.pos.x, z: p.pos.z } }));
          play('skill_chainHook_hit', hitT.pos.x, hitT.pos.z);
          G.fx.burst('sparks', hitT.pos.x, 1.1, hitT.pos.z, { count: 12, dir: { x: -dx, y: 0.3, z: -dz } });
          G.fx.burst('blood', hitT.pos.x, 1.1, hitT.pos.z, { count: 8 });
          if (hitT.alive && !bossLike(hitT)) {
            G.skills.motion.pull(hitT, p.pos.x, p.pos.z, H.pullTime, H.stopDist + (hitT.radius || 0.4));
            play('skill_chainHook_pull', p.pos.x, p.pos.z);
          } else if (hitT.alive && bossLike(hitT)) {
            // too heavy to move: the Ironclad is pulled to it instead
            const sx = p.pos.x, sz = p.pos.z;
            const tx = hitT.pos.x - dx * (H.stopDist + hitT.radius), tz = hitT.pos.z - dz * (H.stopDist + hitT.radius);
            let k = 0;
            G.skills.addTask((d2) => { k = Math.min(1, k + d2 / H.pullTime); moveHero(p, sx + (tx - sx) * k - p.pos.x, sz + (tz - sz) * k - p.pos.z); return k < 1; });
          }
          G.cam?.shake(0.12, 0.12);
        }
      }
      if (state === 'out') { hx = nx; hz = nz; travel += step; if (travel >= maxR || (G.nav && !G.nav.isWalkable(hx, hz))) { state = 'back'; t = 0; } }
      chain.set(hp.x, hp.y, hp.z, hx, 1.15, hz);
      chain.slack = 0.05;
      return true;
    }
    if (state === 'pull') {
      if (victim && victim.alive !== false && victim.def !== null) { hx = victim.pos.x; hz = victim.pos.z; }
      chain.set(hp.x, hp.y, hp.z, hx, 1.1 + (victim && victim.yOff || 0), hz);
      chain.slack = 0;
      if (t >= H.pullTime + 0.06) { chain.remove(); return false; }
      return true;
    }
    // back: the empty chain snaps back to the hand
    const k = Math.min(1, t / 0.14);
    const bx = hx + (hp.x - hx) * k, bz = hz + (hp.z - hz) * k;
    chain.set(hp.x, hp.y, hp.z, bx, 1.15, bz);
    chain.slack = 0.25 * (1 - k);
    if (k >= 1) { chain.remove(); return false; }
    return true;
  }, { end: () => chain.remove() });
}

// ================================================================================================ Anvil Drop
defineSkill({
  id: 'anvilDrop', cls: 'ironclad', name: 'Anvil Drop', unlockLevel: 17, cost: T.anvilDrop.cost, cooldown: T.anvilDrop.cooldown,
  element: 'physical', tags: ['spell', 'aoe'], targeting: 'point', range: T.anvilDrop.maxRange, clip: 'Summon', clipSpeed: T.anvilDrop.clipSpeed, recover: 0.05,
  describe(t) {
    const A = T.anvilDrop;
    return `A giant spectral anvil crushes the target area after ${A.delay} s: ${t.dmg(A.pct)} to everything within ${A.radius} m, stunning for ${A.stun} s.`
      + (t.has('anvilTriple') ? ` Anvilheart: it falls ${params('anvilTriple').count || 3} times.` : '');
  },
  cast(ctx) {
    const A = T.anvilDrop;
    const triple = ctx.has('anvilTriple');
    const pr = params('anvilTriple');
    const n = triple ? (pr.count || 3) : 1, every = pr.interval || 0.45;
    for (let i = 0; i < n; i++) {
      let x = ctx.x, z = ctx.z;
      if (i > 0) { const a = ctx.rot + (i === 1 ? 2.1 : -2.1); x += Math.sin(a) * A.spread; z += Math.cos(a) * A.spread; }
      const delay = A.delay + i * every;
      goldMarker('circle', { x, z, r: A.radius }, delay);
      ctx.after(Math.max(0, delay - 0.55), () => play('skill_anvilDrop_fall', x, z));
      // side-on to the camera (horn along local +X → screen-right at rot = camera yaw): seen end-on from the iso view the
      // anvil read as a dark loaf; side-on its horn + heel profile is unmistakable
      const side = (G.cam?.yaw ?? Math.PI / 4) + (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.35;
      G.skills.fx.anvils.drop(x, z, { height: A.fallHeight, delay, rot: side, onImpact: () => anvilImpact(ctx, x, z, i) });
    }
  },
});

function anvilImpact(ctx, x, z, i) {
  const A = T.anvilDrop;
  const hits = G.combat.aoe(x, z, A.radius, 'enemy', () => ctx.hit(A.pct, { knockback: A.knockback, heavy: true, noHitStop: true, noShake: true, status: { stun: { dur: A.stun } }, deathStyle: 'explode', origin: { x, z }, skillId: 'anvilDrop' }));
  G.fx.shockwave(x, z, { radius: A.radius * 1.7, color: 0xffb060, dur: 0.5, intensity: 0.75, height: 0.7, decal: 'slam', debris: 14, light: false });
  G.fx.burst('impact', x, 0.5, z, {});
  G.fx.burst('sparks', x, 0.8, z, { count: 26, speed: 2.4, scale: 1.2 });
  G.fx.burst('dust', x, 0.2, z, { count: 34, scale: 1.8, speed: 3.2 });
  G.skills.fx.spikes.burst(x, z, { n: 7, r: A.radius * 0.85, height: 0.8, hold: 0.15 });
  G.fx.lightFlash(x, 2.5, z, 0xffb060, 14, 12, 0.28);
  G.fx.screenFlash('#fff0d0', 0.06, 0.12);
  play('skill_anvilDrop_impact', x, z);
  skillFeel(hits, A.hitStop, A.shake, i === 0);
}

// ================================================================================================ Wrath of Iron
const wrath = { on: false, light: null, emitter: null, loop: null, lastShock: -9, extended: 0, scaleTask: null };
defineSkill({
  id: 'wrathOfIron', cls: 'ironclad', name: 'Wrath of Iron', unlockLevel: 20, cost: T.wrathOfIron.cost, cooldown: T.wrathOfIron.cooldown,
  element: 'physical', tags: ['buff'], targeting: 'self', clip: 'CastOmni', clipSpeed: T.wrathOfIron.clipSpeed, face: false, noRepeat: true,
  isActive: () => wrath.on,
  describe(t) {
    const W = T.wrathOfIron;
    return `For ${W.dur} s become an avatar of iron: larger, +${W.buff.dmgPct}% damage, +${W.buff.atkSpeedPct}% attack speed, +${W.buff.moveSpeedPct}% movement, +${W.buff.armorPct}% armour, and every blow sends out a shockwave for ${t.dmg(W.shockPct)}.`
      + (t.has('wrathEternal') ? ` Avatar's Hunger: every kill extends it by ${W.eternalPerKill} s.` : '');
  },
  impact(ctx) {
    const W = T.wrathOfIron, p = ctx.caster, x = p.pos.x, z = p.pos.z;
    G.stats.addBuff({ id: 'wrathOfIron', name: 'Wrath of Iron', icon: 'wrathOfIron', stats: { ...W.buff }, dur: W.dur, desc: 'Avatar of iron' });
    wrathOn(p);
    G.fx.shockwave(x, z, { radius: 6, color: 0xff7a2a, dur: 0.55, intensity: 1.1, height: 0.6, decal: 'slam', debris: 8 });
    G.fx.burst('fire', x, 1.0, z, { count: 30, speed: 2.2 });
    G.fx.burst('ember', x, 1.2, z, { count: 40, speed: 3 });
    G.fx.column?.(x, z, { color: 0xff6a20, height: 9, dur: 0.8, width: 1.8 });
    G.fx.lightFlash(x, 2, z, 0xff6a20, 26, 12, 0.45);
    G.fx.screenFlash('#ff9a50', 0.07, 0.2);
    G.combat.aoe(x, z, 5, 'enemy', () => ctx.hit(W.shockPct, { knockback: 3, status: { stun: { dur: 1 } }, origin: { x, z }, modProc: true }));
    G.cam?.shake(W.shake[0], W.shake[1]);
  },
});

function wrathOn(p) {
  const W = T.wrathOfIron;
  wrath.on = true; wrath.extended = 0;
  wrath.light?.remove?.();
  wrath.light = G.lights.add({ follow: p, offsetY: 1.6, color: 0xff6a20, intensity: 18, distance: 9, decay: 1.6, flicker: 0.15, priority: 90 });
  wrath.emitter?.remove?.();
  wrath.emitter = G.fx.emitter ? G.fx.emitter('ember', p.pos.x, 1.0, p.pos.z, { follow: p, offsetY: 1.0, rate: 22, radius: 0.6 }) : null;
  wrath.loop?.stop?.(0.1);
  wrath.loop = G.audio?.loop ? G.audio.loop('skill_wrathOfIron_loop', { x: p.pos.x, z: p.pos.z, vol: 0.7 }) : null;
  G.skills.fx.aura.set(true, p);
  p.model?.setGlow?.(0xff6a20, 0.65);
  scaleTo(p, W.scale);
}

function wrathOff(expired) {
  if (!wrath.on) return;
  wrath.on = false;
  const p = G.player;
  wrath.light?.remove?.(); wrath.light = null;
  wrath.emitter?.remove?.(); wrath.emitter = null;
  wrath.loop?.stop?.(0.4); wrath.loop = null;
  G.skills?.fx.aura.set(false);
  p?.model?.setGlow?.(0xff6a20, 0);
  if (p) { scaleTo(p, 1); if (expired) play('skill_wrathOfIron_end', p.pos.x, p.pos.z); }
}

function scaleTo(p, target) {
  if (!p.model) return;
  const root = p.model.root;
  if (wrath.scaleTask) wrath.scaleTask.dead = true;
  const task = { dead: false };
  wrath.scaleTask = task;
  G.skills.addTask((dt) => {
    if (task.dead || !p.model || p.model.root !== root) return false;
    const s = root.scale.x + (target - root.scale.x) * Math.min(1, dt * 9);
    root.scale.setScalar(Math.abs(s - target) < 0.004 ? target : s);
    return root.scale.x !== target;
  }, { end: () => { if (p.model) p.model.root.scale.setScalar(1); } });
}

/** Wire the hooks the Ironclad needs once G.combat / G.stats exist (called by installSkills). */
export function installIronclad() {
  const W = T.wrathOfIron;
  // Wrath of Iron: every blow sends out a shockwave
  G.combat.onHitHooks.push((target, hit, res) => {
    const p = G.player;
    if (!wrath.on || !p || hit.source !== p || hit.modProc || hit.isDot || res.immune || !target) return;
    const now = G.time.now;
    if (now - wrath.lastShock < W.shockEvery) return;
    wrath.lastShock = now;
    const x = target.pos.x, z = target.pos.z;
    G.combat.aoe(x, z, W.shockR, 'enemy', () => ({ source: p, amount: G.combat.weaponHit(p, W.shockPct), element: 'physical', knockback: 1.4, stagger: 0.2, skillId: 'wrathOfIron', modProc: true, noRage: true, noHitStop: true, origin: { x, z } }));
    G.fx.shockwave(x, z, { radius: W.shockR + 0.6, color: 0xff7a2a, dur: 0.32, intensity: 1.3, light: false });
    G.fx.burst('ember', x, 0.6, z, { count: 8, speed: 1.6, light: false });
    play('skill_wrathOfIron_shockwave', x, z, { vol: 0.8 });
  });
  // Avatar's Hunger: kills extend the avatar
  G.combat.onKillHooks.push((m, hit, info) => {
    if (!wrath.on || !info || !info.heroKill || !G.skills.hasMod(G.player, 'wrathEternal')) return;
    if (wrath.extended >= W.eternalCap) return;
    const b = G.stats.buffs.find((x) => x.id === 'wrathOfIron');
    if (!b) return;
    const add = Math.min(W.eternalPerKill, W.eternalCap - wrath.extended);
    wrath.extended += add; b.t += add; b.dur += add;
  });
  G.events.on('buff:removed', ({ buff, expired } = {}) => { if (buff && buff.id === 'wrathOfIron') wrathOff(expired); });
  G.events.on('player:death', () => { G.stats.removeBuff('wrathOfIron'); wrathOff(false); });
  G.events.on('area:exit', () => wrathOff(false));
  G.events.on('state:changed', ({ to }) => { if (to === 'menu') { G.stats.removeBuff('wrathOfIron'); wrathOff(false); } });
}
