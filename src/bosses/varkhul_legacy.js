// Varkhul, the Ash King (DESIGN §7, Brief #66): 7 m horned demon lord. Arena: ashthrone (area level 22).
//   P1 100–66 %: cleaver sweeps (cone), fire breath (sweeping cone), meteor calls (circles).
//   Transition 1: roar → floor breaks (arena.hooks.breakFloor(1); fallback: the outer ring turns to lava).
//   P2  66–33 %: cinder imp summons, flame waves (expanding rings with gaps), leaps onto the hero.
//   Transition 2: roar → lava rises (arena.hooks.raiseLava(2); fallback: more of the floor becomes lava) + geysers.
//   P3   < 33 %: ash storm darkness, fire pillar grids, combo chains, enraged. Death → 'game:ending'.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { strike, coneStrike, waveRing, rain, pillarGrid, summonMove, leap, gaps, aimYaw, turning, rnd, TAU } from './moves.js';

const BURN = (b, k = 1) => ({ burn: { dps: b.dmg * 0.12 * k, dur: 3 } });

function cleave(b, speed = 1, after = null) {
  coneStrike(b, 'Cleave', { r: 7, angle: 2.3, mult: 1.3, speed, sound: 'cleave', knockback: 3.5, element: 'physical', recover: after ? 0 : 0.7, slashColor: 0xff7a30 });
  if (after) b.action.onEnd = () => { if (b.state === 'fight' && !b.pendingPhase) after(); };
}

function breath(b) {
  const clip = 'Breath';
  const imp = b.impact(clip), end = b.ex.breath_end ?? 2.65;
  const yaw = aimYaw(b);
  const R = 12, half = 0.24;
  let loop = null, tickT = 0, fxT = 0;
  const mawAt = () => b.hitPoint('Breath', 0, b.rot);
  b.act(clip, {
    speed: 1, recover: 0.8,
    update: (dt, t) => {
      if (t < 0.4) b.turnTo(yaw, dt, 6);
      const T0 = b.ts(imp), T1 = b.ts(end);
      if (t < T0 || t > T1) return;
      const u = (t - T0) / Math.max(0.05, T1 - T0);
      const a = yaw - 0.66 + 1.32 * u;          // sweeps right → left
      const m = mawAt();
      const dx = Math.sin(a), dz = Math.cos(a);
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.05;
        G.fx?.trail('fire', m.x, 2.2, m.z, m.x + dx * R * 0.9, 0.5, m.z + dz * R * 0.9, { spacing: 1.3 });
        if (Math.random() < 0.35) G.fx?.decal('scorch', m.x + dx * rnd(3, R), m.z + dz * rnd(3, R), { size: 2, life: 8 });
      }
      tickT -= dt;
      if (tickT <= 0) {
        tickT = 0.15;
        const p = G.player;
        if (p && p.alive && !p.rolling) {
          const px = p.pos.x - m.x, pz = p.pos.z - m.z, d = Math.hypot(px, pz);
          if (d < R && d > 0.1) {
            const ang = Math.acos(Math.max(-1, Math.min(1, (px * dx + pz * dz) / d)));
            if (ang < half + 0.2 / Math.max(1, d)) G.combat?.damage(p, { source: b, ...b.hit(0.32, 'fire', { status: BURN(b, 0.6) }), origin: m });
          }
        }
      }
    },
    events: [[imp, () => { b.sound('breath_start'); loop = b.sound('breath_loop'); }], [end, () => { loop?.stop?.(0.3); loop = null; }]],
    onEnd: () => loop?.stop?.(0.2),
  });
  b.action.onCancel = () => loop?.stop?.(0.2);
  // warn the whole swept area
  const m0 = b.hitPoint('Breath', 0, yaw);
  b.tele({ shape: 'cone', x: m0.x, z: m0.z, r: R, dir: yaw, angle: 1.32 + half * 2, delay: b.ts(imp), hit: null, sound: 'telegraph_warn_big' });
}

function meteors(b) {
  const clip = 'Cast';
  const imp = b.impact(clip);
  b.act(clip, { speed: 1, recover: 0.5, events: [[0.2, () => b.sound('meteor_call')], [imp, () => b.shake(0.3, 0.4)]] });
  rain(b, { n: b.phase >= 3 ? 7 : 6, r: 2.6, delay: b.ts(imp) + 0.9, stagger: 0.2, mult: 1.0, element: 'fire', status: BURN(b), sound: 'boss_varkhul_meteor_impact', fall: 'fire', burst: 'fire', decal: 'scorch', light: 0xff6a20, debrisKind: 'stone', maxR: 10 });
}

function imps(b) { summonMove(b, 'Cast', 'imp', b.phase >= 3 ? 3 : 4, { sound: 'summon', color: 0xff7a30, cap: 8, r: 5 }); }

function flameWave(b, speed = 1) {
  const clip = 'Stomp';
  const imp = b.impact(clip);
  b.act(clip, {
    speed, recover: 0.6,
    events: [[imp, () => {
      b.sound('flame_wave'); b.shake(0.5, 0.4);
      const g = gaps(b.phase >= 3 ? 2 : 3, b.phase >= 3 ? 0.26 : 0.34);
      waveRing(b, b.pos.x, b.pos.z, { speed: 8, width: 1.3, color: 0xff6a20, gaps: g, mult: 0.9, element: 'fire', status: BURN(b), start: b.radius, max: b.arena.r + 6 });
      if (b.phase >= 3) b.after(0.9, () => waveRing(b, b.pos.x, b.pos.z, { speed: 8, width: 1.3, color: 0xff6a20, gaps: gaps(2, 0.3), mult: 0.9, element: 'fire', start: b.radius, max: b.arena.r + 6 }));
    }]],
  });
  b.tele({ shape: 'circle', x: b.pos.x, z: b.pos.z, r: b.radius + 2, delay: b.ts(imp, speed * b.speedK), hit: b.hit(1.0, 'fire', { knockback: 3 }) });
}

/** Fallback lava (arena hook missing): damaging lava patches over an annulus of the arena. */
function lavaRing(b, r0, r1, n) {
  const A = b.arena;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.1, 0.1);
    const r = A.r * rnd(r0, r1);
    const x = A.x + Math.sin(a) * r, z = A.z + Math.cos(a) * r;
    const pr = Math.max(2.2, A.r * (r1 - r0) * 0.7);
    out.push({ x, z, r: pr });
  }
  // warn, then the floor gives way
  for (const s of out) b.tele({ shape: 'circle', x: s.x, z: s.z, r: s.r, delay: 1.6, hit: null, sound: false });
  b.after(1.6, () => {
    for (const s of out) {
      b.ground({ x: s.x, z: s.z, r: s.r, dur: 9999, visual: 'lava', tick: 0.5, hit: b.hit(0.18, 'fire', { status: BURN(b, 0.3) }), light: false, sound: false });
      G.fx?.debris('stone', s.x, 0.2, s.z, { count: 5, strength: 4 });
      G.fx?.burst('fire', s.x, 0.3, s.z, { count: 10 });
    }
    b.lava.push(...out);
  });
}

function geyser(b) {
  const p = G.player;
  if (!p) return;
  const spots = [];
  const k = 2;
  for (let i = 0; i < k; i++) { const a = Math.random() * TAU, r = i === 0 ? rnd(0, 2) : rnd(3, 8); spots.push(b.clampArena(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, 1)); }
  rain(b, { spots, r: 2.2, delay: 1.4, stagger: 0.25, mult: 0.9, element: 'fire', status: BURN(b), sound: 'boss_varkhul_geyser', burst: 'fire', decal: 'scorch', column: 0xff5a14, light: 0xff6a20, debris: false });
}

export const VARKHUL_LEGACY = {
  id: 'varkhulLegacy', rig: 'varkhul_legacy', sound: 'varkhul',
  name: 'Varkhul (Legacy)', title: 'der alte Aschenkönig',
  // journey (pass 5 lead): with the LMB held an Ironclad finished him in 40 s, a Gravecaller in 52 s (Hexweaver 177 s,
  // 7 potions) → more life for a final-boss length; at 1.5 / 2.9 both casters died at 16 % in phase 3 → 1.3 / 2.5
  hpMul: 1.3, dmgMul: 2.5, armorMul: 0.9, resist: { fire: 0.5, shadow: 0.2, frost: -0.1 },
  phases: [0.66, 0.33], speed: 2.3, engage: 5.5, zoom: 27,   // journey: 25 → 27, his crown cleared the boss bar only barely
  lightColor: 0xff5c14, lightIntensity: 9,
  attacks: () => [
    { id: 'cleave', w: 3, max: 8, cd: 3.2, fn: (b) => cleave(b, b.phase >= 3 ? 1.2 : 1) },
    { id: 'breath', w: 2.2, max: 11, cd: 9, fn: (b) => breath(b) },
    { id: 'meteors', w: 2, cd: 10, fn: (b) => meteors(b) },
    { id: 'imps', w: 1.6, cd: 18, phases: [2, 3], when: (b) => [...b.summons].filter((m) => m.alive).length < 3, fn: (b) => imps(b) },
    { id: 'wave', w: 2.6, cd: 7, phases: [2, 3], fn: (b) => flameWave(b, b.phase >= 3 ? 1.15 : 1) },
    { id: 'leap', w: 2.4, min: 6, cd: 8, phases: [2, 3], fn: (b) => leap(b, 'Leap', { takeoff: b.ex.leap_takeoff ?? 0.75, r: 4.2, mult: 1.4, element: 'fire', status: BURN(b), light: 0xff6a20, burst: 'fire' }) },
    { id: 'pillars', w: 2.4, cd: 9, phases: [3], fn: (b) => { b.act('Cast', { speed: 1.1, recover: 0.4, events: [[0.3, () => b.sound('meteor_call')]] }); pillarGrid(b, { step: 3.4, n: 2, waves: 2, delay: b.ts(b.impact('Cast'), 1.1 * b.speedK) + 0.2, mult: 0.75, status: BURN(b, 0.6), sound: 'boss_varkhul_pillar' }); } },
    { id: 'combo', w: 2.8, max: 8, cd: 7, phases: [3], fn: (b) => cleave(b, 1.15, () => cleave(b, 1.25, () => flameWave(b, 1.2))) },
  ],
  onStart(b) { b.lava = []; b.geyserT = 99; },
  onUpdate(b, dt) {
    if (b.phase >= 3) {
      b.geyserT -= dt;
      if (b.geyserT <= 0) { b.geyserT = rnd(7, 9); geyser(b); }
    } else if (b.phase >= 2 && b.lavaRisen) {
      b.geyserT -= dt;
      if (b.geyserT <= 0) { b.geyserT = rnd(6, 8); geyser(b); }
    }
  },
  onPhase(b, n) {
    const H = b.arena.hooks || {};
    if (n === 2) {
      b.sound('floor_break'); b.shake(1, 1.5);
      let ok = false;
      if (typeof H.breakFloor === 'function') { try { H.breakFloor(1); ok = true; } catch (e) { console.warn('[bosses] breakFloor hook', e); } }
      if (!ok) lavaRing(b, 0.78, 1.0, 12);
      b.summon('imp', 2, { cap: 6, r: 5 });
    } else if (n === 3) {
      b.sound('lava_rise'); b.shake(1, 1.5);
      let ok = false;
      if (typeof H.raiseLava === 'function') { try { H.raiseLava(2); ok = true; } catch (e) { console.warn('[bosses] raiseLava hook', e); } }
      if (!ok) lavaRing(b, 0.56, 0.76, 10);
      b.lavaRisen = true; b.geyserT = 3;
      // P3: ash storm darkness + enrage
      b.speedK = 1.2; b.dmgK = 1.0; b.moveSpeed *= 1.2;
      b.glowK = 1; b.glowColor = new THREE.Color(0xff3a08);
      b.sound('enrage');
      G.bosses?.darkness(true);
      b.storm = b.sound('storm_loop');
      if (G.fx?.setAmbient) { b._ashPrev = true; G.fx.setAmbient({ ash: { density: 2.2, wind: 3.5, emberDensity: 1.5 } }); }
    }
  },
  onDeath(b) {
    G.bosses?.darkness(false);
    b.storm?.stop?.(1.5); b.storm = null;
    for (const ge of b.groundFx) { try { ge.remove(); } catch (e) { /* ignore */ } }
    // the ending sequence (progression, src/ui/ending.js) after the death slow-mo and a moment with the loot (it gathers
    // the remaining ground loot itself); same 12 s as its own armFromBoss — whichever comes first rolls it once
    setTimeout(() => G.events.emit('game:ending', { id: 'varkhul', boss: b }), 12000);
  },
  onDispose(b) { G.bosses?.darkness(false); b.storm?.stop?.(0.3); b.storm = null; },
};
