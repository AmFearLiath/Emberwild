// The Bell Warden (DESIGN §7, Brief #64): 6 m undead bell ringer. Arena: belltower (area level 8).
//   P1 100–60 %: mallet slam (circle), chain sweep (wide cone), Toll (expanding stun ring — dodge-roll through it or
//               be stunned 1.2 s), ghoul summons (6–10).
//   P2  60–25 %: the bell tears free — bell swings (low arc + overhead crash), double toll, bigger ghoul waves,
//               roof debris markers (arena.hooks.debrisSpots, else around the hero).
//   P3   < 25 %: frenzy — faster everything, triple toll.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { strike, coneStrike, waveRing, rain, summonMove, aimYaw, turning } from './moves.js';

function toll(b, count, k = 0) {
  const clip = 'Toll';
  const imp = b.impact(clip);
  const speed = k > 0 ? 1.25 : 1;
  const yaw = aimYaw(b);
  const o = b.hitPoint(clip, 0, yaw);
  b.act(clip, {
    speed, recover: k + 1 < count ? 0 : 0.8,
    update: turning(b, yaw, 0.3),
    events: [[imp, () => {
      b.sound('toll'); b.shake(0.55, 0.6);
      G.fx?.lightFlash?.(o.x, 2, o.z, 0x7fd8ff, 40, 14, 0.4);
      G.fx?.burst('sparks', o.x, 2.2, o.z, { count: 16 });
      waveRing(b, o.x, o.z, { speed: 7 + b.phase * 0.6, width: 1.1, color: 0x7fd8ff, mult: 0.55, element: 'lightning', stun: 1.2 });
    }]],
    onEnd: () => { if (k + 1 < count && b.state === 'fight' && !b.pendingPhase) toll(b, count, k + 1); },
  });
  // the bell's spot is struck: small marker where the maul hits the crown
  b.tele({ shape: 'circle', x: o.x, z: o.z, r: 2.4, delay: b.ts(imp, speed * b.speedK), hit: b.hit(0.9, 'physical', { knockback: 2 }) });
}

function bellSwing(b) {
  const clip = 'BellSwing';
  const yaw = aimYaw(b, 1.5);
  const i0 = b.impact(clip, 0), i1 = b.impact(clip, 1);
  const crash = b.hitPoint(clip, 1, yaw);
  b.act(clip, {
    speed: 1, recover: 0.7,
    update: turning(b, yaw, 0.35),
    events: [
      [i0, () => { b.sound('bell_swing'); b.shake(0.35, 0.3); G.fx?.slash?.(b.pos.x, b.pos.z, yaw, { heavy: true, radius: 7 }); }],
      [i1, () => {
        b.sound('bell_drop'); b.shake(0.9, 0.5);
        G.fx?.shockwave?.(crash.x, crash.z, { radius: 5, color: 0x9fe0ff });
        G.fx?.decal('slam', crash.x, crash.z, { size: 6, life: 12 });
        G.fx?.debris('stone', crash.x, 0.3, crash.z, { count: 10, strength: 6 });
      }],
    ],
  });
  b.tele({ shape: 'cone', x: b.pos.x, z: b.pos.z, r: 7.2, dir: yaw, angle: 2.8, delay: b.ts(i0, b.speedK), hit: b.hit(1.0, 'physical', { knockback: 4, heavy: true }) });
  b.tele({ shape: 'circle', x: crash.x, z: crash.z, r: 3.4, delay: b.ts(i1, b.speedK), hit: b.hit(1.5, 'physical', { knockback: 3, heavy: true }) });
}

function debris(b) {
  const p = G.player;
  if (!p) return;
  const H = b.arena.hooks || {};
  let spots = null;
  try { spots = typeof H.debrisSpots === 'function' ? H.debrisSpots() : H.debrisSpots; } catch (e) { spots = null; }
  const n = b.phase >= 3 ? 7 : 5;
  let pick = [];
  if (Array.isArray(spots) && spots.length) {
    const near = spots.slice().sort((a, c) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(c.x - p.pos.x, c.z - p.pos.z));
    pick = near.slice(0, n - 1);
    pick.unshift(b.clampArena(p.pos.x, p.pos.z, 1));
  }
  b.sound('debris');
  b.shake(0.25, 1.2);
  rain(b, { spots: pick.length ? pick : null, n, r: 2.1, delay: 1.9, stagger: 0.22, mult: 0.8, sound: 'boss_bellWarden_debris', fall: 'dust', decal: 'crack', debrisKind: 'stone' });
}

export const BELL_WARDEN = {
  id: 'bellWarden', rig: 'bellWarden', sound: 'bellWarden',
  // journey (pass 5 lead): the balance bot never fired its LMB (attack mode needs the held button), so real heroes
  // finished the Warden in ~37 s (Ironclad); +50 % life, -13 % damage → ~1 min Ironclad, ~2 min Hexweaver
  hpMul: 1.5, dmgMul: 3.9, armorMul: 0.8, resist: { shadow: 0.25, frost: 0.1 },
  phases: [0.6, 0.25], speed: 2.0, engage: 5.2, walkLoop: 'chain_loop', zoom: 26,   // journey: a little wider than the default 24 (head + cage under the boss bar)
  lightColor: 0x58d2ff, lightIntensity: 5,
  attacks: () => [
    { id: 'slam', w: 3, max: 8.5, cd: 3.2, fn: (b) => strike(b, 'Slam', { r: 3.4, mult: 1.25, sound: 'slam', speed: b.phase >= 3 ? 1.25 : 1 }) },
    { id: 'sweep', w: 2.4, max: 8, cd: 5, fn: (b) => coneStrike(b, 'Sweep', { r: 7.6, angle: 2.6, mult: 1.0, sound: 'sweep', knockback: 4.5 }) },
    { id: 'toll', w: 2.2, cd: 9, phases: [1], fn: (b) => toll(b, 1) },
    { id: 'toll2', w: 2.4, cd: 10, phases: [2], fn: (b) => toll(b, 2) },
    { id: 'toll3', w: 2.8, cd: 9, phases: [3], fn: (b) => toll(b, 3) },
    { id: 'summon', w: 1.8, cd: 16, when: (b) => [...b.summons].filter((m) => m.alive).length < 4,
      fn: (b) => summonMove(b, 'Summon', 'ghoul', b.phase === 1 ? 6 + Math.floor(Math.random() * 3) : 9 + Math.floor(Math.random() * 2), { color: 0x7fd8ff, cap: 14 }) },
    { id: 'bellSwing', w: 3, max: 12, cd: 5, phases: [2, 3], fn: (b) => bellSwing(b) },
  ],
  onStart(b) { b.debrisT = 6; },
  onUpdate(b, dt) {
    // P2+: the tower roof sheds debris on its own rhythm (pressure between his attacks)
    if (b.phase >= 2) {
      b.debrisT -= dt;
      if (b.debrisT <= 0) { b.debrisT = b.phase >= 3 ? 7 : 10; debris(b); }
    }
  },
  onPhase(b, n) {
    if (n === 2) {
      b.sound('bell_drop');
      G.fx?.shockwave?.(b.pos.x, b.pos.z, { radius: 9, color: 0x9fe0ff });
      b.summon('ghoul', 10, { cap: 16 });
      b.debrisT = 3;
    } else if (n === 3) {
      b.speedK = 1.3; b.moveSpeed *= 1.3;
      b.glowK = 1; b.glowColor = new THREE.Color(0x58d2ff);
      b.summon('ghoul', 6, { cap: 16 });
      b.debrisT = 2;
    }
  },
};
