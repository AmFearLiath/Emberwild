// Shared boss moves (src/bosses/**): every attack is telegraphed (G.combat.telegraph / WaveRing) and dodgeable. A move
// starts a clip-timed action on the boss; the marker delay = the clip's anticipation (impact time / speed), so the
// ground marker fills exactly when the strike lands. Bosses compose these per phase (bellWarden.js, mother.js,
// varkhul.js, guardians.js).
import { G } from '../core/G.js';
import { WaveRing } from './fxkit.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

/** Aim yaw at the hero (optionally leading his movement a little). */
export function aimYaw(b, lead = 0) {
  const p = G.player;
  if (!p) return b.rot;
  let x = p.pos.x, z = p.pos.z;
  if (lead && p.dest) { const dx = p.dest.x - x, dz = p.dest.z - z, l = Math.hypot(dx, dz); if (l > 0.1) { x += dx / l * Math.min(l, lead); z += dz / l * Math.min(l, lead); } }
  return b.angleTo(x, z);
}

/** Turn toward `yaw` during the first part of an action (update fn). */
export const turning = (b, yaw, until = 0.4, rate = 7) => (dt, t) => { if (t < until) b.turnTo(yaw, dt, rate); };

function impactFx(x, z, r, o = {}) {
  G.fx?.shockwave?.(x, z, { radius: r * 1.25, color: o.color ?? 0xffc890 });
  G.fx?.burst(o.burst || 'dust', x, 0.2, z, { count: Math.round(10 + r * 4) });
  if (o.decal !== false) G.fx?.decal(o.decal || 'slam', x, z, { size: r * 1.8, life: 10 });
  if (o.debris !== false) G.fx?.debris(o.debrisKind || 'stone', x, 0.3, z, { count: Math.round(4 + r * 2), strength: 5 });
  if (o.light) G.fx?.lightFlash?.(x, 1.2, z, o.light, 30, r * 3 + 4, 0.3);
}

/** Melee strike landing on the clip's hit point: circle telegraph (r) at hit_<clip>. */
export function strike(b, clip, o = {}) {
  const yaw = aimYaw(b, o.lead || 0);
  const speed = o.speed ?? 1;
  const imp = b.impact(clip, o.hitIndex || 0);
  const hp = b.hitPoint(clip, o.hitIndex || 0, yaw);
  const r = o.r ?? 3.2;
  b.act(clip, {
    speed, recover: o.recover ?? 0.6,
    update: turning(b, yaw, 0.35),
    events: [[imp, () => { b.sound(o.sound || 'slam'); b.shake(o.shake ?? 0.5, 0.35); impactFx(hp.x, hp.z, r, o); }]],
  });
  b.tele({ shape: 'circle', x: hp.x, z: hp.z, r, delay: b.ts(imp, speed * b.speedK), hit: b.hit(o.mult ?? 1.2, o.element || 'physical', { knockback: o.knockback ?? 2.5, heavy: true, status: o.status }) });
}

/** Wide cone from the boss (sweeps, cleaves, breath area). */
export function coneStrike(b, clip, o = {}) {
  const yaw = aimYaw(b);
  const speed = o.speed ?? 1;
  const imp = b.impact(clip, o.hitIndex || 0);
  const r = o.r ?? 7;
  b.act(clip, {
    speed, recover: o.recover ?? 0.6,
    update: turning(b, yaw, 0.35),
    events: [[imp, () => {
      b.sound(o.sound || 'sweep'); b.shake(o.shake ?? 0.4, 0.3);
      G.fx?.slash?.(b.pos.x, b.pos.z, yaw, { heavy: true, radius: r, color: o.slashColor });
      if (o.onImpact) o.onImpact(yaw);
    }]],
  });
  b.tele({ shape: 'cone', x: b.pos.x, z: b.pos.z, r, dir: yaw, angle: o.angle ?? 2.4, delay: b.ts(imp, speed * b.speedK), hit: b.hit(o.mult ?? 1.0, o.element || 'physical', { knockback: o.knockback ?? 4, heavy: true, status: o.status }) });
}

/** Expanding ring from (x, z): hit + optional stun; a dodge roll passes through. */
export function waveRing(b, x, z, o = {}) {
  const ring = new WaveRing({
    x, z, speed: o.speed ?? 7.5, max: o.max ?? Math.max(14, b.arena.r + 4), width: o.width ?? 1.0, start: o.start ?? 1,
    color: o.color ?? 0x7fd8ff, gaps: o.gaps, source: b,
    hit: b.hit(o.mult ?? 0.6, o.element || 'physical', { knockback: o.knockback ?? 0, status: o.status }),
    onHit: (a) => { if (a === G.player && o.stun) b.stunPlayer(o.stun); },
  });
  b.addEffect(ring);
  return ring;
}

/** n circle markers raining down (debris, meteors, pillars). spots: [{x, z}] or count around the hero. */
export function rain(b, o = {}) {
  const p = G.player;
  const n = o.n ?? 6;
  const spots = o.spots ? o.spots.slice() : [];
  if (!spots.length && p) {
    spots.push({ x: p.pos.x, z: p.pos.z });
    for (let i = 1; i < n; i++) {
      const a = Math.random() * TAU, r = rnd(o.minR ?? 2.5, o.maxR ?? 9);
      spots.push(b.clampArena(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, 1));
    }
  }
  spots.forEach((s, i) => {
    const delay = (o.delay ?? 1.7) + i * (o.stagger ?? 0.18);
    const r = o.r ?? 2.2;
    b.tele({
      shape: 'circle', x: s.x, z: s.z, r, delay,
      hit: b.hit(o.mult ?? 0.9, o.element || 'physical', { knockback: o.knockback ?? 1.5, status: o.status }),
      onResolve: () => {
        if (o.sound) G.audio?.play(o.sound, { x: s.x, z: s.z });
        impactFx(s.x, s.z, r, { burst: o.burst || 'dust', decal: o.decal ?? 'crack', debris: o.debris ?? true, debrisKind: o.debrisKind, light: o.light, color: o.color });
        if (o.column) G.fx?.column?.(s.x, s.z, { color: o.column, height: 9, width: r * 0.9, dur: 0.8 });
        if (o.onLand) o.onLand(s);
      },
    });
    // falling visual: a streak dropping onto the marker just before impact
    if (o.fall) b.after(Math.max(0, delay - 0.35), () => G.fx?.trail(o.fall, s.x + 1.5, 9, s.z - 1.5, s.x, 0.4, s.z, { spacing: 0.7 }));
  });
  return spots;
}

/** Grid of pillar markers centred on the hero, alternating checkerboard waves. */
export function pillarGrid(b, o = {}) {
  const p = G.player;
  if (!p) return;
  const step = o.step ?? 3.6, n = o.n ?? 2;   // (2n+1)² cells
  const cx = p.pos.x, cz = p.pos.z;
  const waves = o.waves ?? 2;
  for (let w = 0; w < waves; w++) {
    const spots = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      if (((i + j) & 1) !== (w & 1)) continue;
      const s = b.clampArena(cx + i * step, cz + j * step, 0.5);
      spots.push(s);
    }
    b.after(w * (o.waveGap ?? 1.3), () => rain(b, { spots, r: o.r ?? 1.7, delay: o.delay ?? 1.35, stagger: 0, mult: o.mult ?? 0.8, element: o.element || 'fire', sound: o.sound, burst: 'fire', decal: 'scorch', debris: false, column: o.column ?? 0xff7a30, light: 0xff6a20, status: o.status }));
  }
}

/** Summon gesture: clip with a spawn event. */
export function summonMove(b, clip, type, n, o = {}) {
  const imp = b.impact(clip);
  b.act(clip, {
    speed: o.speed ?? 1.1, recover: o.recover ?? 0.6,
    events: [[imp, () => {
      b.sound(o.sound || 'summon');
      G.fx?.ring(b.pos.x, b.pos.z, o.color ?? 0x88ddff, b.radius * 3, 0.6, { startRadius: b.radius, thickness: 0.3, intensity: 1.4 });
      b.summon(type, n, o);
    }]],
  });
}

/** Leap onto the hero: marker at the landing spot, the boss flies there between takeoff and impact. */
export function leap(b, clip, o = {}) {
  const p = G.player;
  if (!p) return;
  const land = b.clampArena(p.pos.x, p.pos.z, 2);
  const yaw = b.angleTo(land.x, land.z);
  const speed = o.speed ?? 1;
  const imp = b.impact(clip);
  const take = o.takeoff ?? imp * 0.45;
  const sx = b.pos.x, sz = b.pos.z;
  // land a little short so the strike point (in front of the body) covers the marker
  const reach = Math.min(Math.hypot(land.x - sx, land.z - sz), (b.ex[`reach_${clip}`] ?? 3) * b.scale * 0.8);
  const ex = land.x - Math.sin(yaw) * reach, ez = land.z - Math.cos(yaw) * reach;
  const r = o.r ?? 4;
  b.act(clip, {
    speed, recover: o.recover ?? 0.9,
    update: (dt, t) => {
      const T0 = b.ts(take, speed * b.speedK), T1 = b.ts(imp, speed * b.speedK);
      if (t < T0) b.turnTo(yaw, dt, 8);
      else if (t <= T1) { const u = Math.min(1, (t - T0) / Math.max(0.05, T1 - T0)); b.pos.x = sx + (ex - sx) * u; b.pos.z = sz + (ez - sz) * u; }
    },
    events: [[take, () => b.sound(o.soundTake || 'leap')], [imp, () => { b.sound(o.sound || 'land'); b.shake(0.8, 0.5); impactFx(land.x, land.z, r, { burst: o.burst || 'dust', light: o.light, decal: 'slam' }); }]],
  });
  b.tele({ shape: 'circle', x: land.x, z: land.z, r, delay: b.ts(imp, speed * b.speedK), hit: b.hit(o.mult ?? 1.4, o.element || 'physical', { knockback: 4, heavy: true, status: o.status }) });
}

/** Random arena gap angles for flame waves (n gaps, half-width rad). */
export function gaps(n = 2, half = 0.32) {
  const a0 = Math.random() * TAU;
  const out = [];
  for (let i = 0; i < n; i++) out.push({ a: a0 + i * TAU / n + rnd(-0.4, 0.4), half });
  return out;
}

export { rnd, TAU, impactFx };
