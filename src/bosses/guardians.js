// Rift guardians (DESIGN §7, Brief #91): three templates built from existing monster rigs at large scale with mixed
// boss attacks, a boss bar and a guardian loot explosion. Spawned by G.bosses.spawnGuardian(template, {x, z, level}).
//   ninefoldMaw       Ashmaw burrower ×2.6 (violet): bites, burrows and erupts under the hero, bile volleys;
//                     P2 "every mouth opens": nine radial maw lines.
//   grievingColossus  Barrow golem ×2.6 (grey-violet): crushing slams, shockwave rings with gaps, falling rocks;
//                     P2 enraged double slams + rings.
//   ashenHierophant   Cinder imp ×2.4 (ash-violet caster): meteor calls, fire pillar grids, flame rings, imp
//                     acolytes, blinks away; P2 faster and denser.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { strike, coneStrike, waveRing, rain, pillarGrid, summonMove, gaps, aimYaw, turning, rnd, TAU, impactFx } from './moves.js';

const VIOLET = 0xb07aff;

function burrowStrike(b) {
  // burrow → travel under the floor → erupt under the hero (marker follows his position until it locks)
  const p = G.player;
  if (!p) return;
  b.act('Burrow', {
    speed: 1.2, recover: 0,
    events: [[0.6, () => { b.untargetable = true; G.fx?.burst('dust', b.pos.x, 0.3, b.pos.z, { count: 24 }); G.audio?.play('mon_burrower_burrow', { x: b.pos.x, z: b.pos.z }); }]],
    onEnd: () => {
      b.hidden = true; b.group.visible = false; G.spatial?.remove(b);
      const t = b.clampArena(p.pos.x, p.pos.z, 1);
      b.pos.x = t.x; b.pos.z = t.z;
      const r = b.radius + 1.6, imp = b.impact('Emerge');
      b.tele({ shape: 'circle', x: t.x, z: t.z, r, delay: 1.0 + imp / 1.2, hit: b.hit(1.3, 'physical', { knockback: 5, heavy: true }), color: VIOLET });
      b.act(null, {
        dur: 1.0, recover: 0,
        onEnd: () => {
          b.hidden = false; b.group.visible = true; b.faceNow(p.pos.x, p.pos.z);
          b.act('Emerge', { speed: 1.2, recover: 0.6, events: [[imp, () => { b.untargetable = false; G.spatial?.add(b); b.sound('slam'); b.shake(0.7, 0.4); impactFx(b.pos.x, b.pos.z, r, { color: VIOLET }); }]] });
        },
      });
    },
  });
}

function bileVolley(b) {
  const imp = b.impact('Attack');
  b.act('Attack', { speed: 0.9, recover: 0.5, update: turning(b, aimYaw(b), 0.3), events: [[imp, () => b.sound('roar', { vol: 0.6 })]] });
  rain(b, { n: b.phase >= 2 ? 7 : 5, r: 2.2, delay: b.ts(imp, 0.9 * b.speedK) + 0.6, stagger: 0.12, mult: 0.7, element: 'shadow', burst: 'poison', decal: 'poison', debris: false, maxR: 7,
    onLand: (s) => b.ground({ x: s.x, z: s.z, r: 2.0, dur: 5, visual: 'poison', tick: 0.5, hit: b.hit(0.1, 'shadow'), sound: false }) });
}

function nineMaws(b) {
  const imp = b.impact('Attack');
  const a0 = Math.random() * TAU;
  b.act('Attack', { speed: 0.7, recover: 0.8, events: [[imp, () => { b.sound('roar'); b.shake(0.6, 0.5); }]] });
  for (let i = 0; i < 9; i++) {
    const a = a0 + i * TAU / 9;
    const dir = { x: Math.sin(a), z: Math.cos(a) };
    b.tele({ shape: 'line', x: b.pos.x + dir.x * b.radius * 0.6, z: b.pos.z + dir.z * b.radius * 0.6, dir, length: 14, width: 1.8, delay: b.ts(imp, 0.7 * b.speedK) + 0.2, hit: b.hit(0.9, 'shadow', { knockback: 2 }),
      onResolve: () => G.fx?.trail('poison', b.pos.x, 0.4, b.pos.z, b.pos.x + dir.x * 14, 0.4, b.pos.z + dir.z * 14, { spacing: 1.6 }) });
  }
}

function blink(b) {
  const p = G.player;
  if (!p) return;
  const A = b.arena;
  // the blink lands where the hero can reach it: same nav region + a clear line (never behind a wall / over a gap,
  // which left melee heroes unable to touch the guardian until the rift timer ran out)
  const nav = G.nav;
  const reg = nav && nav.regionAt ? nav.regionAt(p.pos.x, p.pos.z) : 0;
  let s = null;
  for (let k = 0; k < 10 && !s; k++) {
    const a = Math.random() * TAU, r = rnd(k < 6 ? 7 : 4, k < 6 ? 11 : 7);
    const c = b.clampArena(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, 2);
    if (!nav) { s = c; break; }
    if (!nav.isWalkable(c.x, c.z, 0.5)) continue;
    if (reg && nav.regionAt && nav.regionAt(c.x, c.z) !== reg) continue;
    if (nav.lineClear && !nav.lineClear(p.pos.x, p.pos.z, c.x, c.z, 0.3)) continue;
    s = c;
  }
  if (!s) s = { x: b.pos.x, z: b.pos.z };   // nowhere reachable to go: stay (the cast still plays)
  b.act('Cast', { speed: 1.3, recover: 0.3, events: [[b.impact('Cast'), () => {
    G.fx?.burst('shadow', b.pos.x, 2, b.pos.z, { count: 30 }); G.fx?.burst('portal', b.pos.x, 1, b.pos.z, { count: 12 });
    b.pos.x = s.x; b.pos.z = s.z; b.faceNow(p.pos.x, p.pos.z);
    G.fx?.burst('shadow', s.x, 2, s.z, { count: 30 }); G.audio?.play('telegraph_warn', { x: s.x, z: s.z });
  }]] });
  void A;
}

const ring = (b, o = {}) => {
  const imp = b.impact(o.clip || 'Attack');
  b.act(o.clip || 'Attack', { speed: o.speed ?? 0.9, recover: 0.6, events: [[imp, () => {
    b.sound('slam'); b.shake(0.6, 0.4);
    waveRing(b, b.pos.x, b.pos.z, { speed: 7.5, width: 1.2, color: o.color ?? VIOLET, gaps: gaps(o.gaps ?? 3, 0.34), mult: 0.8, element: o.element || 'shadow', start: b.radius, max: b.arena.r + 5 });
  }]] });
  b.tele({ shape: 'circle', x: b.pos.x, z: b.pos.z, r: b.radius + 1.8, delay: b.ts(imp, (o.speed ?? 0.9) * b.speedK), hit: b.hit(1.0, o.element || 'physical', { knockback: 3 }) });
};

export const GUARDIANS = {
  ninefoldMaw: {
    id: 'ninefoldMaw', audioType: 'burrower', soundMap: { summon: 'roar', hurt: null, death: 'roar', land: 'slam' }, rig: 'burrower', sound: 'guardian', rank: 'guardian', scale: 2.6, tint: [0.75, 0.6, 1.0], glowHex: 0xb07aff,
    hpMul: 0.8, dmgMul: 3.6, armorMul: 0.5, resist: { shadow: 0.3 }, phases: [0.5], mobile: false, intro: 'short', introClip: 'Emerge',
    lightColor: VIOLET, lightIntensity: 10,
    attacks: () => [
      { id: 'bite', w: 3, max: 9, cd: 3, fn: (b) => strike(b, 'Attack', { r: 3.4, mult: 1.2, sound: 'slam', color: VIOLET }) },
      { id: 'burrow', w: 2.4, min: 7, cd: 7, fn: (b) => burrowStrike(b) },
      { id: 'burrow2', w: 1.2, cd: 12, fn: (b) => burrowStrike(b) },
      { id: 'bile', w: 2, cd: 6, fn: (b) => bileVolley(b) },
      { id: 'maws', w: 2.6, cd: 9, phases: [2], fn: (b) => nineMaws(b) },
      { id: 'brood', w: 1.2, cd: 20, phases: [2], fn: (b) => summonMove(b, 'Attack', 'burrower', 2, { color: VIOLET, cap: 4, r: 6 }) },
    ],
    onPhase(b) { b.speedK = 1.2; b.glowK = 1; b.glowColor = new THREE.Color(VIOLET); },
  },
  grievingColossus: {
    id: 'grievingColossus', audioType: 'golem', soundMap: { summon: 'roar', hurt: null, death: 'roar', land: 'slam' }, rig: 'golem', sound: 'guardian', rank: 'guardian', scale: 2.6, tint: [0.8, 0.78, 0.95], glowHex: 0x9a8aff,
    hpMul: 0.8, dmgMul: 3.7, armorMul: 0.6, resist: { shadow: 0.15 }, phases: [0.5], speed: 2.2, engage: 5, intro: 'short', introClip: 'Rise',
    lightColor: 0x9a8aff, lightIntensity: 10,
    attacks: () => [
      { id: 'slam', w: 3, max: 9, cd: 3, fn: (b) => strike(b, 'Attack', { r: 3.6, mult: 1.3, sound: 'slam', speed: b.phase >= 2 ? 1.1 : 0.85 }) },
      { id: 'ring', w: 2.2, cd: 7, fn: (b) => ring(b, { color: 0x9a8aff, element: 'physical' }) },
      { id: 'rocks', w: 2, cd: 8, fn: (b) => { b.act('Attack', { speed: 0.7, recover: 0.4, events: [[b.impact('Attack'), () => { b.sound('roar'); b.shake(0.4, 1); }]] }); rain(b, { n: b.phase >= 2 ? 8 : 6, r: 2.3, delay: 2.0, stagger: 0.2, mult: 0.9, fall: 'dust', debrisKind: 'stone', maxR: 9 }); } },
      { id: 'double', w: 2.6, max: 9, cd: 6, phases: [2], fn: (b) => { strike(b, 'Attack', { r: 3.6, mult: 1.2, speed: 1.2, recover: 0 }); b.action.onEnd = () => { if (b.state === 'fight') ring(b, { color: 0x9a8aff, speed: 1.2, element: 'physical' }); }; } },
    ],
    onPhase(b) { b.speedK = 1.2; b.moveSpeed *= 1.3; b.glowK = 1; b.glowColor = new THREE.Color(0x9a8aff); },
  },
  ashenHierophant: {
    id: 'ashenHierophant', audioType: 'imp', soundMap: { summon: 'roar', hurt: null, death: 'roar', land: 'slam' }, rig: 'imp', sound: 'guardian', rank: 'guardian', scale: 2.4, tint: [0.62, 0.58, 0.7], glowHex: 0xc08aff,
    hpMul: 0.75, dmgMul: 3.4, armorMul: 0.3, resist: { fire: 0.3, shadow: 0.2 }, phases: [0.5], speed: 2.6, engage: 9, walkClip: 'Fly', idleClip: 'Idle', mobile: true, intro: 'short', introClip: 'Cast',
    lightColor: 0xc08aff, lightIntensity: 12,
    attacks: () => [
      { id: 'meteors', w: 2.6, cd: 6, fn: (b) => { b.act('Cast', { speed: 0.9, recover: 0.4, events: [[0.1, () => b.sound('roar', { vol: 0.5 })]] }); rain(b, { n: b.phase >= 2 ? 8 : 6, r: 2.4, delay: 1.6, stagger: 0.16, mult: 0.95, element: 'fire', fall: 'fire', burst: 'fire', decal: 'scorch', light: 0xc08aff, maxR: 9 }); } },
      { id: 'pillars', w: 2, cd: 9, fn: (b) => { b.act('Cast', { speed: 0.8, recover: 0.4 }); pillarGrid(b, { step: 3.4, n: 2, waves: b.phase >= 2 ? 3 : 2, delay: 1.4, mult: 0.85, column: 0xc08aff }); } },
      { id: 'ring', w: 2, cd: 7, fn: (b) => ring(b, { clip: 'Cast', color: 0xc08aff, element: 'fire', gaps: b.phase >= 2 ? 2 : 3 }) },
      { id: 'acolytes', w: 1.4, cd: 16, when: (b) => [...b.summons].filter((m) => m.alive).length < 3, fn: (b) => summonMove(b, 'Cast', 'imp', 3, { color: 0xc08aff, cap: 6, r: 4 }) },
      { id: 'blink', w: 1.8, max: 5, cd: 5, fn: (b) => blink(b) },
    ],
    onPhase(b) { b.speedK = 1.25; b.glowK = 1; b.glowColor = new THREE.Color(0xc08aff); },
  },
};

export const GUARDIAN_IDS = Object.keys(GUARDIANS);
void coneStrike;
