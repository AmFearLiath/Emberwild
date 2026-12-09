// Emberwild audio recipes — loot (brightness rises with rarity; legendary = bell + choir swell + low boom)
// and world interactions (chests, breakables, portals, waypoints, shrines, weather, fire).
import {
  thump, burst, crack, whoosh, riser, metal, bell, wood, stone, bone, boneRattle, shatter, clinks, chain, thud,
  crumble, rumble, crackle, fire, splash, bubbles, hiss, explosion, shimmer, chime, swirl, darkSwell, whisper,
  choir, chord, arp, tone, growl, caw, boom, lightning, hz,
} from '../instruments.js';

function creak(s, dur = 0.6, f = 900, lo = 120, hi = 260) {
  const cr = s.osc('saw', dur, s.randomWalk(dur, 28, lo, hi, 0.015));
  s.bp(cr, f, 4); s.bp(cr, f * 1.6, 2);
  return s.mul(cr, s.env(dur, [[0, 0], [dur * 0.2, 1], [dur * 0.8, 0.8], [dur, 0]]));
}

export default [
  // ------------------------------------------------------------------ loot
  ['loot_drop_common', 'Common item pops out: dull soft thunk', (s) => {
    const o = s.buf(0.35);
    s.add(o, thump(s, { f0: 210, f1: 105, drop: 0.05, dur: 0.25, t60: 0.12, click: 0.1 }), 0, 0.8);
    s.add(o, wood(s, { f: 420, dur: 0.2, t60: 0.07, crackAmt: 0.1, n: 2 }), 0, 0.5);
    s.add(o, burst(s, { dur: 0.25, color: 'pink', bp: 900, q: 0.8, att: 0.005, t60: 0.1 }), 0, 0.35);
    return s.lp(o, 1600);
  }, { lufs: -25, cap: 3 }],
  ['loot_drop_magic', 'Magic (blue) item drops: soft single chime with a little sparkle', (s) => {
    const o = s.buf(0.9);
    s.add(o, thump(s, { f0: 240, f1: 120, dur: 0.12, t60: 0.05, click: 0 }), 0, 0.4);
    s.add(o, chime(s, { notes: [hz(79)], dur: 0.8, t60: 0.6, bright: 0.4, strike: 0.1 }), 0.02, 0.8);
    s.add(o, shimmer(s, { dur: 0.5, count: 5, fmin: 2000, fmax: 3500, t60: 0.15 }), 0.05, 0.3);
    return o;
  }, { lufs: -22, cap: 3 }],
  ['loot_drop_rare', 'Rare (yellow) item drops: bright rising double chime and shimmer', (s) => {
    const o = s.buf(1.3);
    s.add(o, whoosh(s, { dur: 0.3, f0: 1500, f1: 6000, q: 1.5, at: 0.8, color: 'white' }), 0, 0.3);
    s.add(o, chime(s, { notes: [hz(84), hz(91)], gap: 0.09, dur: 1.2, t60: 0.8, bright: 0.8, strike: 0.25 }), 0.05, 0.8);
    s.add(o, shimmer(s, { dur: 1.1, count: 20, fmin: 3500, fmax: 9000, t60: 0.25 }), 0.08, 0.5);
    return o;
  }, { lufs: -18, cap: 3 }],
  ['loot_drop_legendary', 'LEGENDARY drop: loud bell, rising choir swell, low boom and bright shimmer', (s) => {
    const o = s.buf(3.4);
    s.add(o, riser(s, { dur: 0.35, f0: 800, f1: 6000, tone: 0.1 }), 0, 0.35);
    s.add(o, boom(s, { f0: 75, f1: 38, dur: 1.2, t60: 0.8, drive: 1.6 }), 0.33, 0.32);
    s.add(o, bell(s, { f: hz(69), dur: 3.0, t60: 2.4, bright: 1.0, strike: 0.8 }), 0.33, 0.7);
    s.add(o, bell(s, { f: hz(81), dur: 2.6, t60: 1.8, bright: 1.0, strike: 0.4 }), 0.45, 0.35);
    s.add(o, chime(s, { notes: [hz(93), hz(97), hz(100)], gap: 0.07, dur: 2.2, t60: 1.4, bright: 0.8, strike: 0.3 }), 0.36, 0.45);
    const ch = choir(s, { notes: [hz(64), hz(68), hz(71), hz(76), hz(80)], dur: 2.8, vowel: 'a', att: 0.6, rel: 1.2, shift: 1.3 });
    s.add(ch, s.hp(new Float32Array(ch), 1500), 0, 0.6);
    s.add(o, ch, 0.35, 0.75);
    s.add(o, shimmer(s, { dur: 2.6, count: 90, fmin: 5000, fmax: 11500, t60: 0.35, rise: true }), 0.35, 0.8);
    return s.reverb(o, { room: 0.82, wet: 0.28 });
  }, { lufs: -10, vars: 2, cap: 2, interval: 0.4, prio: 10, range: 3, duck: 6 }],
  ['loot_drop_unique', 'UNIQUE (gold) drop: ornate bell, harp glissando, choir, boom, brightest sparkle', (s) => {
    const o = s.buf(3.4);
    s.add(o, riser(s, { dur: 0.35, f0: 800, f1: 6000, tone: 0.1 }), 0, 0.35);
    s.add(o, boom(s, { f0: 75, f1: 38, dur: 1.4, t60: 0.9, drive: 1.6 }), 0.33, 0.4);
    s.add(o, bell(s, { f: hz(67), dur: 3.0, t60: 2.4, bright: 1.0, strike: 0.8, minor: false }), 0.33, 0.75);
    s.add(o, arp(s, { notes: [hz(79), hz(83), hz(86), hz(91), hz(95), hz(98), hz(103)], gap: 0.045, dur: 2.0, bright: 0.9 }), 0.35, 0.6);
    s.add(o, choir(s, { notes: [hz(67), hz(71), hz(74), hz(79), hz(83)], dur: 2.8, vowel: 'a', att: 0.5, rel: 1.2, shift: 1.2 }), 0.35, 0.6);
    s.add(o, shimmer(s, { dur: 2.8, count: 90, fmin: 5500, fmax: 12500, t60: 0.35, rise: true }), 0.35, 0.8);
    return s.reverb(o, { room: 0.82, wet: 0.28 });
  }, { lufs: -10, vars: 2, cap: 2, interval: 0.4, prio: 10, range: 3, duck: 6 }],
  ['loot_land', 'Item lands on the ground: small clink-thud', (s) => {
    const o = thump(s, { f0: 300, f1: 160, dur: 0.1, t60: 0.04, click: 0.2 });
    return s.add(o, metal(s, { f: s.r(1300, 2000), dur: 0.2, t60: 0.08, n: 4 }), 0, 0.4);
  }, { lufs: -27, vars: 3, cap: 3 }],
  ['loot_gold_drop', 'Gold pile spills out: scattered coins', (s) => clinks(s, { dur: 0.7, count: 10, fmin: 2600, fmax: 5000, t60: 0.12 }), { lufs: -24, cap: 3 }],
  ['loot_gold_pickup', 'Gold auto-picked up: quick bright jingle', (s) => {
    const o = clinks(s, { dur: 0.35, count: 5, fmin: 3200, fmax: 6000, t60: 0.1 });
    return s.add(o, tone(s, { dur: 0.3, f0: hz(93), t60: 0.15 }), 0.02, 0.15);
  }, { lufs: -22, vars: 3, cap: 2, interval: 0.05, pos: false }],
  ['loot_item_pickup', 'Item picked up: leather grab and clink', (s) => {
    const o = burst(s, { dur: 0.15, color: 'pink', bp: 2200, q: 0.8, att: 0.01, t60: 0.05 });
    s.add(o, thump(s, { f0: 220, f1: 120, dur: 0.12, t60: 0.05, click: 0 }), 0.03, 0.6);
    return s.add(o, clinks(s, { dur: 0.25, count: 2, fmin: 2000, fmax: 3500 }), 0.04, 0.4);
  }, { lufs: -22, vars: 2, cap: 2, pos: false }],
  ['loot_potion_drop', 'Potion drops: glass clink and liquid slosh', (s) => {
    const o = s.modal(0.4, [{ f: 2900, a: 1, t60: 0.15 }, { f: 4600, a: 0.5, t60: 0.1 }]);
    return s.add(o, bubbles(s, { dur: 0.3, count: 4, fmin: 500, fmax: 1300 }), 0.03, 0.5);
  }, { lufs: -25, cap: 2 }],
  ['loot_potion_pickup', 'Potion picked up: glass clink', (s) => {
    const o = s.modal(0.3, [{ f: 3100, a: 1, t60: 0.12 }, { f: 4900, a: 0.4, t60: 0.08 }, { f: 2200, a: 0.3, t60: 0.1 }]);
    return s.add(o, burst(s, { dur: 0.1, color: 'pink', bp: 2000, q: 1, t60: 0.03 }), 0, 0.4);
  }, { lufs: -23, cap: 2, pos: false }],
  ['loot_orb_drop', 'Health orb appears: soft wet pulse', (s) => {
    const o = tone(s, { dur: 0.35, f0: hz(57), f1: hz(64), att: 0.03, t60: 0.2 });
    return s.add(o, bubbles(s, { dur: 0.3, count: 3, fmin: 400, fmax: 900 }), 0, 0.5);
  }, { lufs: -27, cap: 2 }],
  ['loot_beam_hum_loop', 'Rare+ loot beam: airy shimmering hum (loop)', (s) => {
    const dur = 3.3, o = s.buf(dur);
    for (const f of [hz(76), hz(83), hz(88)]) s.add(o, s.am(s.osc('sine', dur, f * s.j(0.002)), s.r(0.3, 0.7), 0.5), 0, 0.25);
    const n = s.noise(dur, 'white'); s.bp(n, 5000, 2); s.mul(n, s.randomWalk(dur, 3, 0.3, 1, 0.2));
    s.add(o, n, 0, 0.15);
    return o;
  }, { lufs: -32, cap: 3, range: 0.6 }],
  ['loot_beam_hum_legendary_loop', 'Legendary/unique loot beam: choral shimmering hum (loop)', (s) => {
    const dur = 3.3, o = choir(s, { notes: [hz(64), hz(71), hz(76)], dur: dur + 0.2, vowel: 'o', att: 0.01, rel: 0.01, shift: 1.2 });
    s.add(o, shimmer(s, { dur, count: 30, fmin: 4000, fmax: 9000, t60: 0.3 }), 0, 0.5);
    return o;
  }, { lufs: -28, cap: 2, range: 0.8 }],

  // ------------------------------------------------------------------ chests & breakables
  ['world_chest_open', 'Wooden chest opens: creak, latch and coin rattle', (s) => {
    const o = s.buf(1.1);
    s.add(o, wood(s, { f: 1200, dur: 0.1, t60: 0.03, crackAmt: 0.5, n: 2 }), 0, 0.6);
    s.add(o, creak(s, 0.6, 800), 0.08, 0.4);
    s.add(o, wood(s, { f: 220, dur: 0.3, t60: 0.1 }), 0.65, 0.7);
    s.add(o, clinks(s, { dur: 0.4, count: 4 }), 0.7, 0.3);
    return o;
  }],
  ['world_chest_ornate', 'Ornate chest opens: heavy creak, metal latch and golden chime', (s) => {
    const o = s.buf(1.6);
    s.add(o, metal(s, { f: 1400, dur: 0.3, t60: 0.15, n: 4 }), 0, 0.6);
    s.add(o, creak(s, 0.7, 700, 90, 200), 0.1, 0.5);
    s.add(o, wood(s, { f: 180, dur: 0.3, t60: 0.12 }), 0.75, 0.7);
    s.add(o, chime(s, { notes: [hz(79), hz(83), hz(86)], gap: 0.07, dur: 0.9, t60: 0.7, bright: 0.6 }), 0.75, 0.6);
    s.add(o, shimmer(s, { dur: 0.8, count: 14, fmin: 3000, fmax: 8000 }), 0.8, 0.4);
    return o;
  }, { lufs: -17 }],
  ['world_chest_cursed', 'Cursed chest springs its ambush: creak, dark sting, whispers', (s) => {
    const o = s.buf(2.0);
    s.add(o, creak(s, 0.6, 600, 80, 160), 0, 0.5);
    s.add(o, chord(s, { notes: [hz(38), hz(39), hz(45)], dur: 1.6, timbre: 'brass', att: 0.02, rel: 0.8, cutoff: 1500, drive: 2 }), 0.55, 0.7);
    s.add(o, thump(s, { f0: 120, f1: 38, dur: 0.8, t60: 0.6, click: 0.4 }), 0.55, 0.8);
    s.add(o, whisper(s, { dur: 1.3, vowels: ['i', 'u'] }), 0.6, 0.5);
    s.add(o, darkSwell(s, { dur: 0.6, f: 55, at: 0.95, whisperAmt: 0 }), 0, 0.4);
    return o;
  }, { lufs: -15 }],
  ['world_break_wood', 'Barrel / crate / fence smashed: splintering wood', (s) => {
    const o = s.buf(0.9);
    s.add(o, wood(s, { f: s.r(180, 260), dur: 0.35, t60: 0.12, crackAmt: 1 }), 0, 1);
    s.add(o, thump(s, { f0: 160, f1: 70, dur: 0.25, t60: 0.12, click: 0.3 }), 0, 0.6);
    for (let i = 0; i < 7; i++) s.add(o, wood(s, { f: s.r(300, 900), dur: 0.12, t60: 0.04, crackAmt: 0.4, n: 3 }), 0.05 + s.r(0, 0.5), s.r(0.2, 0.5));
    return o;
  }, { vars: 3, cap: 3, lufs: -17 }],
  ['world_break_pottery', 'Urn / pot shatters', (s) => {
    const o = shatter(s, { dur: 0.8, count: 22, fmin: 1200, fmax: 5000, t60min: 0.03, t60max: 0.12, crackAmt: 0.8 });
    return s.add(o, thump(s, { f0: 220, f1: 110, dur: 0.15, t60: 0.06 }), 0, 0.6);
  }, { vars: 3, cap: 3, lufs: -18 }],
  ['world_break_bone', 'Bone pile scattered', (s) => boneRattle(s, { dur: 0.9, count: 18, f: 1000 }), { vars: 2, cap: 3, lufs: -18 }],
  ['world_break_stone', 'Cracked wall / gravestone crumbles (hidden room revealed)', (s) => {
    const o = crumble(s, { dur: 1.6, count: 26, f: 260, rumbleAmt: 0.7 });
    return s.add(o, thump(s, { f0: 120, f1: 40, dur: 0.6, t60: 0.4, click: 0.5 }), 0, 0.8);
  }, { lufs: -15 }],
  ['world_door', 'Heavy wooden door creaks open and thuds', (s) => {
    const o = s.buf(1.3);
    s.add(o, creak(s, 0.9, 650, 70, 150), 0, 0.5);
    s.add(o, wood(s, { f: 140, dur: 0.4, t60: 0.15 }), 0.9, 0.8);
    s.add(o, thump(s, { f0: 120, f1: 60, dur: 0.3, t60: 0.15 }), 0.9, 0.6);
    return o;
  }],
  ['world_gate', 'Iron gate / portcullis: chain, screech and clang', (s) => {
    const o = s.buf(2.0);
    s.add(o, chain(s, { dur: 1.4, count: 30 }), 0, 0.6);
    s.add(o, creak(s, 1.2, 1800, 200, 400), 0.1, 0.25);
    s.add(o, metal(s, { f: 300, dur: 0.8, t60: 0.6, n: 8 }), 1.3, 0.9);
    s.add(o, thump(s, { f0: 120, f1: 50, dur: 0.4, t60: 0.2 }), 1.3, 0.7);
    return o;
  }, { lufs: -18 }],
  ['world_lever', 'Lever pulled: clunk and grinding mechanism', (s) => {
    const o = s.buf(1.0);
    s.add(o, metal(s, { f: 600, dur: 0.3, t60: 0.12, n: 5 }), 0, 0.7);
    s.add(o, thump(s, { f0: 160, f1: 80, dur: 0.2, t60: 0.1 }), 0, 0.6);
    s.add(o, crumble(s, { dur: 0.8, count: 8, f: 300, rumbleAmt: 0.5 }), 0.15, 0.4);
    return o;
  }],
  ['world_stairs', 'Descending stone stairs (area transition)', (s) => {
    const o = s.buf(1.4);
    for (let i = 0; i < 4; i++) s.add(o, stone(s, { f: 700, dur: 0.15, t60: 0.03, grit: 0.4 }), i * 0.28, 0.7);
    return s.echo(o, 0.18, 0.3, 0.4);
  }, { pos: false }],

  // ------------------------------------------------------------------ portals & waypoints
  ['world_portal_open', 'Town portal opens: rising magic swirl and low thrum', (s) => {
    const o = s.buf(1.8);
    s.add(o, swirl(s, { dur: 1.4, f0: 200, f1: 900, noiseAmt: 0.6, att: 0.3, t60: 0.6 }), 0, 0.8);
    s.add(o, riser(s, { dur: 0.9, f0: 150, f1: 1200 }), 0, 0.4);
    s.add(o, thump(s, { f0: 90, f1: 45, dur: 0.8, t60: 0.6, click: 0 }), 0.85, 0.7);
    s.add(o, shimmer(s, { dur: 0.9, count: 16, fmin: 2000, fmax: 6000 }), 0.85, 0.4);
    return o;
  }, { lufs: -16 }],
  ['world_portal_loop', 'Open portal hum (loop)', (s) => {
    const dur = 3.3, o = s.buf(dur);
    for (const f of [110, 110 * 1.006, 165]) s.add(o, s.osc('sine', dur, f), 0, 0.3);
    s.am(o, 0.6, 0.3);
    const n = s.noise(dur, 'pink'); s.bp(n, s.randomWalk(dur, 2, 600, 1800, 0.3), 3); s.add(o, n, 0, 0.5);
    return o;
  }, { lufs: -27, cap: 2 }],
  ['world_portal_travel', 'Step through a portal: whoosh, warp and soft boom', (s) => {
    const o = s.buf(1.6);
    s.add(o, whoosh(s, { dur: 0.8, f0: 300, f1: 3500, q: 1.2, at: 0.7 }), 0, 0.8);
    s.add(o, tone(s, { dur: 0.8, f0: 1200, f1: 120, type: 'saw', t60: 0.5 }), 0.5, 0.1);
    s.add(o, boom(s, { f0: 70, f1: 35, dur: 1.0, t60: 0.8 }), 0.7, 0.6);
    return o;
  }, { pos: false, lufs: -15 }],
  ['world_waypoint_activate', 'Station stone awakens: grinding stone, rune chime chord, whoosh', (s) => {
    const o = s.buf(2.4);
    s.add(o, crumble(s, { dur: 1.0, count: 8, f: 200, rumbleAmt: 0.6 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 1.0, f0: 300, f1: 2000, q: 0.8, at: 0.8 }), 0.2, 0.5);
    s.add(o, chime(s, { notes: [hz(62), hz(69), hz(74), hz(77)], gap: 0.06, dur: 1.8, t60: 1.4, bright: 0.6 }), 0.9, 0.7);
    s.add(o, thump(s, { f0: 100, f1: 45, dur: 0.8, t60: 0.6 }), 0.9, 0.6);
    s.add(o, shimmer(s, { dur: 1.2, count: 20, fmin: 2500, fmax: 7000 }), 0.95, 0.4);
    return o;
  }, { lufs: -15 }],
  ['world_waypoint_travel', 'Station travel: rune flare, warp and chime', (s) => {
    const o = s.buf(1.8);
    s.add(o, riser(s, { dur: 0.6, f0: 300, f1: 2000 }), 0, 0.5);
    s.add(o, whoosh(s, { dur: 0.8, f0: 3000, f1: 300, q: 1, at: 0.15 }), 0.55, 0.8);
    s.add(o, chime(s, { notes: [hz(74), hz(69)], gap: 0.1, dur: 1.2, t60: 1.0 }), 0.55, 0.5);
    return o;
  }, { pos: false, lufs: -15 }],
  ['world_waypoint_loop', 'Active station idle hum (loop)', (s) => {
    const dur = 3.3, o = s.buf(dur);
    for (const f of [hz(50), hz(57), hz(62)]) s.add(o, s.osc('sine', dur, f * s.j(0.002)), 0, 0.3);
    s.am(o, 0.4, 0.4);
    return o;
  }, { lufs: -31, cap: 1 }],

  // ------------------------------------------------------------------ shrines
  ['world_shrine_speed', 'Shrine of Haste: rushing wind and rising chimes', (s) => {
    const o = s.buf(1.6);
    s.add(o, whoosh(s, { dur: 1.0, f0: 300, f1: 4000, q: 1, at: 0.6 }), 0, 0.8);
    s.add(o, chime(s, { notes: [hz(74), hz(79), hz(84), hz(91)], gap: 0.06, dur: 1.4, t60: 0.9 }), 0.3, 0.6);
    return o;
  }, { lufs: -15 }],
  ['world_shrine_damage', 'Shrine of Fury: war drum, brass stab and fire flare', (s) => {
    const o = s.buf(1.6);
    s.add(o, thump(s, { f0: 140, f1: 45, dur: 0.8, t60: 0.6, click: 0.5, drive: 1.5 }), 0, 1);
    s.add(o, chord(s, { notes: [hz(45), hz(52), hz(57)], dur: 1.2, timbre: 'brass', att: 0.02, rel: 0.6, cutoff: 2200, drive: 1.5 }), 0, 0.6);
    s.add(o, fire(s, { dur: 1.0, att: 0.05, t60: 0.6, crack: 0.4 }), 0.05, 0.5);
    return o;
  }, { lufs: -15 }],
  ['world_shrine_gold', 'Shrine of Fortune: coin shower and bright chimes', (s) => {
    const o = clinks(s, { dur: 1.6, count: 28, fmin: 2500, fmax: 6000, t60: 0.15 });
    s.add(o, chime(s, { notes: [hz(81), hz(86), hz(88)], gap: 0.08, dur: 1.3, t60: 0.9, bright: 0.7 }), 0, 0.6);
    return o;
  }, { lufs: -15 }],
  ['world_shrine_invuln', 'Shrine of Warding: holy choir swell and bell', (s) => {
    const o = s.buf(2.4);
    s.add(o, choir(s, { notes: [hz(57), hz(61), hz(64), hz(69)], dur: 2.2, vowel: 'a', att: 0.3, rel: 1.0 }), 0, 0.9);
    s.add(o, bell(s, { f: hz(69), dur: 2.2, t60: 1.8, minor: false, bright: 0.6 }), 0.1, 0.4);
    return s.reverb(o, { room: 0.8, wet: 0.3 });
  }, { lufs: -15 }],
  ['world_shrine_cursed', 'The Weeping Shrine (cursed): dark swell, whispers and a low bell', (s) => {
    const o = s.buf(2.6);
    s.add(o, darkSwell(s, { dur: 1.5, f: 49, at: 0.8, whisperAmt: 0.6 }), 0, 0.7);
    s.add(o, bell(s, { f: hz(43), dur: 2.4, t60: 2.0, bright: 0.4 }), 0.9, 0.6);
    s.add(o, whisper(s, { dur: 2.0, vowels: ['u', 'i'] }), 0.4, 0.4);
    return o;
  }, { lufs: -16 }],
  ['world_shrine_cleansed', 'Cursed shrine cleansed: holy chime and upward whoosh', (s) => {
    const o = s.buf(2.0);
    s.add(o, whoosh(s, { dur: 1.0, f0: 300, f1: 3000, q: 0.9, at: 0.7 }), 0, 0.6);
    s.add(o, chime(s, { notes: [hz(69), hz(73), hz(76), hz(81)], gap: 0.09, dur: 1.8, t60: 1.3 }), 0.5, 0.7);
    s.add(o, choir(s, { notes: [hz(57), hz(64), hz(69)], dur: 1.5, vowel: 'o', att: 0.2, rel: 0.8 }), 0.5, 0.5);
    return o;
  }, { lufs: -15 }],

  // ------------------------------------------------------------------ weather, fire, ambient world
  ['world_bell_distant', 'Distant chapel bell toll (Wendelauen ambience)', (s) => {
    const o = bell(s, { f: hz(43), dur: 4.0, t60: 3.2, bright: 0.5, strike: 0.1 });
    s.lp(o, 1800);
    return s.reverb(o, { room: 0.9, wet: 0.5, dry: 0.6 });
  }, { lufs: -25, pos: false, bus: 'ambience', prio: 2, lazy: true }],
  ['world_thunder', 'Thunder: crack and long rolling rumble', (s) => {
    const o = s.buf(4.5);
    s.add(o, crack(s, { dur: 0.2, hp: 600, t60: 0.08 }), 0, 0.7);
    s.add(o, rumble(s, { dur: 4.4, f: 130, t60: 3.5, att: 0.05, motion: 0.7 }), 0, 1);
    s.add(o, rumble(s, { dur: 3.0, f: 60, t60: 2.4, att: 0.3 }), 0.4, 0.8);
    return s.reverb(o, { room: 0.9, wet: 0.35 });
  }, { lufs: -14, pos: false, bus: 'ambience', prio: 4, cap: 2, interval: 1, lazy: true }],
  ['world_lightning', 'Close lightning strike in the storm', (s) => lightning(s, { dur: 2.0, size: 1.3 }), { lufs: -12, cap: 2, interval: 0.5, lazy: true }],
  ['world_rain_loop', 'Steady rain (loop)', (s) => {
    const dur = 4.3, o = s.noise(dur, 'white');
    s.hp(o, 900); s.lp(o, 7000);
    s.add(o, s.lp(s.noise(dur, 'pink'), 1200), 0, 0.6);
    s.add(o, crackle(s, { dur, rate: 90, fmin: 2500, fmax: 8000, gmin: 0.001, gmax: 0.003 }), 0, 0.5);
    return o;
  }, { lufs: -25, bus: 'ambience', pos: false, lazy: true }],
  ['world_campfire_loop', 'Campfire crackle and low roar (loop)', (s) => {
    const dur = 4.3, o = s.noise(dur, 'brown');
    s.lp(o, 350); s.mul(o, s.randomWalk(dur, 3, 0.6, 1, 0.2));
    s.add(o, crackle(s, { dur, rate: 22, fmin: 1200, fmax: 5000, gmax: 0.012 }), 0, 0.9);
    const fl = s.noise(dur, 'pink'); s.bp(fl, 900, 0.7); s.mul(fl, s.randomWalk(dur, 6, 0.2, 1, 0.05));
    return s.add(o, fl, 0, 0.3);
  }, { lufs: -24, cap: 3 }],
  ['world_torch_loop', 'Torch / brazier flame flutter (loop)', (s) => {
    const dur = 3.3, o = s.noise(dur, 'pink');
    s.bp(o, 500, 0.8); s.mul(o, s.randomWalk(dur, 8, 0.4, 1, 0.04));
    return s.add(o, crackle(s, { dur, rate: 6, fmin: 1500, fmax: 4000 }), 0, 0.5);
  }, { lufs: -32, cap: 2, range: 0.6 }],
  ['world_fire_ground_loop', 'Burning ground patch (comet, cyclone fire trail, molten trail)', (s) => {
    const dur = 3.3, o = fire(s, { dur, att: 0.01, t60: 99, crack: 0.7, roar: 0.5, f0: 600, f1: 800 });
    return s.mul(o, s.randomWalk(dur, 4, 0.7, 1, 0.15));
  }, { lufs: -27, cap: 3 }],
  ['world_lava_bubble', 'Lava bubble pops with a hiss', (s) => {
    const o = s.buf(0.8);
    s.add(o, thump(s, { f0: 90, f1: 160, drop: 0.1, dur: 0.2, t60: 0.1, click: 0 }), 0, 0.8);
    s.add(o, bubbles(s, { dur: 0.3, count: 2, fmin: 120, fmax: 300, t60: 0.1 }), 0, 0.6);
    s.add(o, hiss(s, { dur: 0.6, f: 3500, att: 0.03, t60: 0.4 }), 0.08, 0.4);
    return o;
  }, { vars: 3, lufs: -21 }],
  ['world_forge_hammer', 'Blacksmith hammer strikes the anvil', (s) => {
    const o = metal(s, { f: 1050 * s.j(0.02), dur: 1.0, t60: 0.9, n: 6, ratios: [1, 2.76, 5.40, 8.93, 13.3, 17.1], bright: 0.5 });
    return s.add(o, thump(s, { f0: 200, f1: 100, dur: 0.15, t60: 0.06 }), 0, 0.6);
  }, { vars: 3, lufs: -20 }],
  ['world_npc_talk', 'NPC starts talking: short murmured phrase (no words)', (s) => {
    const dur = 0.9, n = 4, o = s.buf(dur);
    for (let i = 0; i < n; i++) {
      const v = s.voice(0.18, s.r(110, 150), { jitter: 0.06, breath: 0.3 });
      s.add(o, s.mul(s.formant(v, s.pick(['a', 'o', 'e', 'u']), { shift: 1.05 }), s.env(0.18, [[0, 0], [0.03, 1], [0.15, 0.6], [0.18, 0]])), i * 0.2 + s.r(0, 0.03), 0.8);
    }
    return s.lp(o, 2500);
  }, { vars: 3, lufs: -24, cap: 1, interval: 0.4 }],
  ['world_horde_distant', 'Distant witherling horde howling over the hill (first-minute horde)', (s) => {
    const o = s.buf(3.4);
    for (let i = 0; i < 14; i++) s.add(o, growl(s, { dur: s.r(0.5, 0.9), f0: s.r(180, 280), fpeak: s.r(300, 450), f1: 220, vowel: 'a', rough: 0.7, breath: 0.6, shift: 1.25, drive: 3 }), s.r(0, 2.6), s.r(0.2, 0.5));
    s.add(o, rumble(s, { dur: 3.2, f: 100, t60: 3, att: 0.5 }), 0, 0.4);
    s.lp(o, 2200);
    return s.reverb(o, { room: 0.85, wet: 0.45 });
  }, { lufs: -16, pos: false, lazy: true }],
  ['world_quake', 'Ground quake rumble (scripted events, boss arenas)', (s) => {
    const o = rumble(s, { dur: 2.4, f: 80, t60: 2.0, att: 0.3, motion: 0.6 });
    return s.add(o, crumble(s, { dur: 2.0, count: 16, rumbleAmt: 0 }), 0.2, 0.5);
  }, { lufs: -14, pos: false }],
  ['world_water_splash', 'Large splash (falling into deep water, flood zone)', (s) => splash(s, { dur: 1.0, size: 1.8, bubblesN: 14 }), { lufs: -18 }],
  ['world_flood_loop', 'Rushing flood water (loop)', (s) => {
    const dur = 3.3, o = s.noise(dur, 'pink');
    s.lp(o, 1600); s.mul(o, s.randomWalk(dur, 4, 0.6, 1, 0.15));
    return s.add(o, bubbles(s, { dur, count: 30, fmin: 200, fmax: 900 }), 0, 0.4);
  }, { lufs: -23 }],
  ['world_crow', 'A crow caws from a dead tree (spot effect)', (s) => caw(s, { f: s.r(560, 720) }), { vars: 3, lufs: -22 }],
];
