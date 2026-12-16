// Emberwild audio recipes — bosses (DESIGN §7). Rendered lazily (prefetched when the boss area loads).
import {
  thump, burst, crack, whoosh, riser, metal, bell, wood, boneRattle, chain, thud, crumble, rumble, crackle, fire,
  splash, bubbles, squelch, gurgle, hiss, explosion, shimmer, swirl, darkSwell, whisper, choir, chord, tone, growl,
  roar, screech, boom, hz, ice, shatter, chime, stone,
} from '../instruments.js';

/** The cracked bronze bell: two detuned bell bodies (rough beating) + buzzing crack. */
function crackedBell(s, { f = 98, dur = 4.5, t60 = 3.5, strike = 0.6 } = {}) {
  const o = bell(s, { f, dur, t60, bright: 0.8, strike });
  s.add(o, bell(s, { f: f * 1.017, dur, t60: t60 * 0.8, bright: 0.6, strike: 0 }), 0, 0.5);
  // clangorous upper partials of a giant bronze bell (the strike you hear across the tower)
  s.add(o, metal(s, { f: f * 5.4, dur, t60: t60 * 0.3, n: 8, bright: 0.85, excite: 0.006, lowCut: 300 }), 0, 0.55);
  s.add(o, s.modal(dur, [6.25, 7.9, 9.4, 11.6, 14.1].map((r, i) => ({ f: f * r * s.j(0.004), a: 0.35 / (i + 1), t60: t60 * (0.32 - i * 0.04) }))), 0, 1);
  const buzz = new Float32Array(o); s.hp(buzz, 600); s.am(buzz, 38, 0.9, 'square'); s.drive(buzz, 3);
  s.mul(buzz, s.ad(dur, 0.001, t60 * 0.35));
  s.add(o, buzz, 0, 0.18);
  return o;
}

/** Plucked wires, slightly out of tune: Thale's threads. */
function strings(s, freqs, dur, t60) {
  return s.modal(dur, freqs.flatMap((f0) => { const f = f0 * s.j(0.006); return [1, 2.003, 3.01, 4.03, 5.06].map((r, i) => ({ f: f * r, a: (0.5 / freqs.length) / (i + 1), t60: t60 / (1 + i * 0.45) })); }));
}

/** Nereth's lullaby: one woman, close to the ear, half humming. */
function lull(s, m, d) { return choir(s, { notes: [hz(m)], dur: d + 0.5, vowel: 'u', att: 0.18, rel: 0.5, voices: 1, shift: 1.12, vibrato: 0.008 }); }
/** Wet paper in the air: many short flaps. */
function flutter(s, dur, n, att) { const o = s.buf(dur); for (let i = 0; i < n; i++) { const u = s.r(), at = u * (dur - 0.15), g = att ? Math.min(1, at / (att + 0.01)) : 1; s.add(o, burst(s, { dur: 0.12, color: 'pink', bp: s.r(900, 3400), q: 0.8, att: 0.012, t60: s.r(0.03, 0.09) }), at, 0.5 * g * s.r(0.4, 1)); } return o; }

function wetSlam(s, dur = 1.0) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: 150, f1: 38, dur: Math.min(dur, 0.7), t60: 0.4, click: 0.6, drive: 2 }), 0, 1);
  s.add(o, splash(s, { dur, size: 1.6, bubblesN: 10 }), 0, 0.8);
  s.add(o, squelch(s, { dur: 0.35, f0: 1000, f1: 200 }), 0, 0.5);
  return o;
}

const DEMON = (s, o) => growl(s, Object.assign({ f0: 55, vowel: ['a', 'o'], rough: 0.8, roughRate: 30, breath: 0.4, sub: 0.6, shift: 0.7, drive: 3, lp: 3500 }, o));

export default [
  // ================================================================ Corvin Thale, der Fadenzieher
  ['boss_thale_roar', 'Thale cries out: a hollow voice behind porcelain, all strings ringing', (s) => {
    const o = s.buf(3.0);
    s.add(o, roar(s, { dur: 1.9, f0: 92, helmet: 320, vowel: ['a', 'o'] }), 0, 0.55);
    s.add(o, whisper(s, { dur: 2.2 }), 0, 0.5);
    s.add(o, strings(s, [73.4, 110, 155.6, 220, 311], 2.8, 1.6), 0, 0.7);
    return s.reverb(o, { room: 0.9, wet: 0.35 });
  }, { lufs: -12, range: 5 }],
  ['boss_thale_toll', 'A hand pulls the cracked bell: the stun ring expands', (s) => {
    const o = s.buf(4.6);
    s.add(o, crackedBell(s, { f: 98, dur: 4.6 }), 0, 1);
    s.add(o, boom(s, { f0: 70, f1: 40, dur: 2.0, t60: 1.2 }), 0, 0.35);
    s.add(o, whoosh(s, { dur: 1.2, f0: 300, f1: 1500, f2: 300, q: 0.7, at: 0.25 }), 0.05, 0.4);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -11, range: 4 }],
  ['boss_thale_snap', 'A thread snaps taut: whip crack and a plucked wire', (s) => {
    const o = s.buf(1.1);
    s.add(o, crack(s, { dur: 0.12 }), 0, 0.8);
    s.add(o, strings(s, [s.r(300, 360), s.r(610, 700), s.r(1180, 1300)], 1.1, 0.45), 0, 0.9);
    return s.reverb(o, { room: 0.75, wet: 0.22 });
  }, { vars: 3, cap: 4, interval: 0.05, lufs: -15 }],
  ['boss_thale_thread', 'Threads draw tight: rising creak of many strings', (s) => {
    const o = s.buf(1.6);
    for (let i = 0; i < 6; i++) s.add(o, tone(s, { dur: 1.2, f0: 180 + i * 67, f1: 320 + i * 118, att: 0.5, t60: 1.2, hold: 0.2 }), i * 0.05, 0.13);
    s.add(o, shimmer(s, { dur: 1.4 }), 0.1, 0.3);
    return s.reverb(o, { room: 0.8, wet: 0.3 });
  }, { vars: 2, lufs: -19 }],
  ['boss_thale_rise', 'He is lifted from the floor: cloth, porcelain and strings', (s) => {
    const o = s.buf(2.6);
    s.add(o, whoosh(s, { dur: 2.0, f0: 120, f1: 900, q: 0.6, at: 0.6, color: 'pink' }), 0, 0.7);
    s.add(o, boneRattle(s, { dur: 1.8 }), 0.2, 0.5);
    s.add(o, strings(s, [73.4, 87.3, 110, 138.6], 2.4, 1.8), 0.9, 0.7);
    return s.reverb(o, { room: 0.85, wet: 0.3 });
  }],
  ['boss_thale_whoosh', 'A giant hand falls', (s) => whoosh(s, { dur: 0.45, f0: 900, f1: 180, q: 0.8, at: 0.5, color: 'pink' }), { vars: 2, cap: 4, interval: 0.05, lufs: -19 }],
  ['boss_thale_slam', 'Porcelain palm strikes the stone floor', (s) => {
    const o = s.buf(1.4);
    s.add(o, thump(s, { f0: 150, f1: 34, dur: 0.9, t60: 0.5, click: 0.7, drive: 2.4 }), 0, 1);
    s.add(o, s.modal(0.6, [1180, 1730, 2490, 3350].map((f, i) => ({ f: f * s.j(0.02), a: 0.3 / (i + 1), t60: 0.2 - i * 0.03 }))), 0, 0.8);
    s.add(o, crumble(s, { dur: 1.1, count: 14, rumbleAmt: 0.5 }), 0.02, 0.5);
    return o;
  }, { vars: 2, cap: 4, interval: 0.06, lufs: -13 }],
  ['boss_thale_sweep', 'A hand sweeps across the floor', (s) => {
    const o = s.buf(1.2);
    s.add(o, whoosh(s, { dur: 1.0, f0: 150, f1: 1300, q: 0.9, at: 0.5, color: 'pink' }), 0, 1);
    s.add(o, boneRattle(s, { dur: 0.7 }), 0.15, 0.4);
    return o;
  }, { vars: 2 }],
  ['boss_thale_fingers', 'Finger snap, dry and enormous', (s) => {
    const o = s.buf(0.9);
    s.add(o, crack(s, { dur: 0.1 }), 0, 1);
    s.add(o, wood(s, { f: 620, dur: 0.25, t60: 0.07 }), 0.004, 0.9);
    return s.reverb(o, { room: 0.85, wet: 0.35 });
  }, { lufs: -13 }],
  ['boss_thale_clap', 'Two porcelain hands clap together', (s) => {
    const o = s.buf(2.2);
    s.add(o, crack(s, { dur: 0.2 }), 0, 0.9);
    s.add(o, thump(s, { f0: 170, f1: 38, dur: 1.0, t60: 0.55, click: 0.9, drive: 2.6 }), 0, 1);
    s.add(o, s.modal(1.0, [890, 1410, 2120, 2960].map((f, i) => ({ f, a: 0.4 / (i + 1), t60: 0.35 - i * 0.05 }))), 0, 0.8);
    return s.reverb(o, { room: 0.9, wet: 0.32 });
  }, { lufs: -11, range: 4 }],
  ['boss_thale_cloth', 'The robe gathers itself to whirl', (s) => whoosh(s, { dur: 1.1, f0: 140, f1: 700, q: 0.5, at: 0.8, color: 'brown' }), { lufs: -17 }],
  ['boss_thale_summon', 'Music box turns: puppets are lowered on threads', (s) => {
    const o = s.buf(3.0), n = [587, 698, 880, 1109, 880, 698, 622, 587];
    n.forEach((f, i) => s.add(o, strings(s, [f, f * 2.01], 1.0, 0.5), i * 0.17 + s.r(0, 0.02), 0.5));
    s.add(o, chain(s, { dur: 1.6, count: 14 }), 0.1, 0.2);
    return s.reverb(o, { room: 0.85, wet: 0.35 });
  }],
  ['boss_thale_doll', 'A puppet touches the floor', (s) => s.add(wood(s, { f: 300, dur: 0.4, t60: 0.12 }), boneRattle(s, { dur: 0.35 }), 0.01, 0.5), { vars: 2, cap: 3, lufs: -18 }],
  ['boss_thale_unravel', 'He comes apart into threads', (s) => {
    const o = s.buf(1.6);
    s.add(o, swirl(s, { dur: 1.4 }), 0, 0.6);
    for (let i = 0; i < 9; i++) s.add(o, strings(s, [420 + i * 95], 0.6, 0.3), i * 0.07, 0.4);
    return s.reverb(o, { room: 0.8, wet: 0.3 });
  }],
  ['boss_thale_loom', 'The loom strikes: a whole row of threads at once', (s) => {
    const o = s.buf(1.6);
    s.add(o, wood(s, { f: 140, dur: 0.5, t60: 0.18 }), 0, 0.9);
    s.add(o, strings(s, [146.8, 220, 293.7, 440, 587], 1.6, 0.8), 0, 0.9);
    s.add(o, thump(s, { f0: 120, f1: 40, dur: 0.5, t60: 0.3, click: 0.6 }), 0, 0.7);
    return s.reverb(o, { room: 0.85, wet: 0.25 });
  }, { lufs: -13 }],
  ['boss_thale_conduct', 'He raises his hands: the whole tower begins to sound', (s) => {
    const o = s.buf(4.2);
    s.add(o, choir(s, { dur: 4.0 }), 0, 0.55);
    s.add(o, strings(s, [73.4, 110, 155.6, 220, 311, 466], 4.0, 3.2), 0, 0.6);
    s.add(o, darkSwell(s, { dur: 2.5 }), 0, 0.5);
    return s.reverb(o, { room: 0.92, wet: 0.35 });
  }, { lufs: -13, range: 5 }],
  ['boss_thale_chord', 'A struck chord runs out as a ring', (s) => {
    const o = s.buf(2.2);
    s.add(o, strings(s, [73.4, 103.8, 146.8, 207.6, 293.7, 415], 2.2, 1.1), 0, 1);
    s.add(o, boom(s, { f0: 80, f1: 45, dur: 1.0, t60: 0.6 }), 0, 0.4);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }],
  ['boss_thale_slack', 'The strings go slack: a falling sigh', (s) => {
    const o = s.buf(2.0);
    for (let i = 0; i < 5; i++) s.add(o, tone(s, { dur: 1.2, f0: 420 + i * 90, f1: 90 + i * 22, att: 0.01, t60: 1.0, hold: 0.1 }), i * 0.04, 0.16);
    s.add(o, boneRattle(s, { dur: 0.8 }), 0.35, 0.5);
    s.add(o, whisper(s, { dur: 1.4 }), 0.1, 0.4);
    return s.reverb(o, { room: 0.8, wet: 0.25 });
  }],
  ['boss_thale_mask', 'Porcelain cracks and drops on stone', (s) => {
    const o = s.buf(1.6);
    for (let i = 0; i < 9; i++) s.add(o, s.modal(0.4, [1900, 2900, 4300].map((f) => ({ f: f * s.r(0.8, 1.25), a: 0.3, t60: s.r(0.06, 0.2) }))), i * i * 0.012 + s.r(0, 0.03), 0.7 / (1 + i * 0.25));
    s.add(o, crack(s, { dur: 0.15 }), 0, 0.8);
    return s.reverb(o, { room: 0.8, wet: 0.25 });
  }, { vars: 2, cap: 2, lufs: -15 }],
  ['boss_thale_collapse', 'Robe, hands and harp fall to the floor', (s) => {
    const o = s.buf(3.0);
    s.add(o, whoosh(s, { dur: 0.7, f0: 800, f1: 150, q: 0.6, at: 0.6, color: 'pink' }), 0, 0.7);
    s.add(o, boneRattle(s, { dur: 1.3 }), 0.4, 0.8);
    s.add(o, thud(s, { dur: 0.8, f: 45 }), 0.5, 1);
    s.add(o, strings(s, [98, 103.8, 139, 196, 208], 2.4, 1.4), 0.5, 0.7);
    return s.reverb(o, { room: 0.85, wet: 0.3 });
  }, { lufs: -13 }],
  ['boss_thale_hurt', 'Thale gasps behind the mask', (s) => growl(s, { dur: 0.55, f0: 130, f1: 105, vowel: ['a', 'o'], rough: 0.4, breath: 0.6, shift: 0.95, helmet: 320, drive: 1.8 }), { vars: 2, interval: 0.4 }],
  ['boss_thale_death', 'Thale hears the silence: last breath, one broken toll, all strings let go', (s) => {
    const o = s.buf(5.4);
    s.add(o, growl(s, { dur: 1.6, f0: 120, f1: 70, vowel: ['a', 'o'], rough: 0.3, breath: 0.8, shift: 0.95, helmet: 320 }), 0, 0.6);
    for (let i = 0; i < 8; i++) s.add(o, strings(s, [700 - i * 62, (700 - i * 62) * 1.5], 0.9, 0.5), 0.1 + i * 0.16, 0.5);
    s.add(o, crackedBell(s, { f: 88, dur: 3.6, t60: 2.6, strike: 0.5 }), 1.6, 0.7);
    return s.reverb(o, { room: 0.92, wet: 0.35 });
  }, { lufs: -12, range: 5 }],

  // ================================================================ Nereth, die Flutwächterin
  ['boss_nereth_still', 'Silence over the water: a woman hums three notes of a lullaby', (s) => {
    const o = s.buf(5.2);
    s.add(o, bubbles(s, { dur: 4.2, count: 9, fmin: 500, fmax: 1500, t60: 0.12 }), 0, 0.2);
    for (const [m, at, d] of [[69, 0.2, 1.2], [72, 1.2, 0.8], [71, 1.8, 1.5]]) s.add(o, lull(s, m, d), at, 0.7);
    return s.reverb(o, { room: 0.97, wet: 0.6 });
  }, { lufs: -20, range: 5 }],
  ['boss_nereth_drain', 'All water runs to the middle: long sucking rush over stone', (s) => {
    const o = s.buf(3.4), w = s.noise(3.2, 'pink');
    s.bp(w, [[0, 2200], [2.6, 320, 'e'], [3.2, 200, 'e']], 0.7); s.mul(w, s.env(3.2, [[0, 0], [0.9, 0.7], [2.5, 1], [3.2, 0]]));
    s.add(o, w, 0, 1); s.add(o, gurgle(s, { dur: 2.4, f: 70 }), 0.7, 0.5); s.add(o, bubbles(s, { dur: 2.8, count: 50, fmin: 160, fmax: 900, t60: 0.07 }), 0.3, 0.5); s.add(o, rumble(s, { dur: 3, f: 70, t60: 2.4, att: 1.2 }), 0, 0.5);
    return s.reverb(o, { room: 0.88, wet: 0.28 });
  }, { lufs: -14, range: 5 }],
  ['boss_nereth_rise', 'The water stands up and becomes a woman', (s) => {
    const o = s.buf(5.0), w = s.noise(3.6, 'pink');
    s.lp(w, [[0, 220], [2.0, 3000, 'e'], [3.6, 500, 'e']]); s.mul(w, s.env(3.6, [[0, 0], [1.7, 1], [3.6, 0]]));
    s.add(o, w, 0, 0.9); s.add(o, riser(s, { dur: 2.6, f0: 70, f1: 420, tone: 0.2 }), 0, 0.35); s.add(o, splash(s, { dur: 1.8, size: 2.2, bubblesN: 30 }), 2.0, 0.8);
    s.add(o, choir(s, { notes: [hz(45), hz(57), hz(64), hz(69)], dur: 3.4, vowel: 'u', att: 1.6, rel: 1.2 }), 0.9, 0.5); s.add(o, boom(s, { f0: 70, f1: 34, dur: 2.2, t60: 1.6 }), 2.1, 0.6);
    return s.reverb(o, { room: 0.95, wet: 0.4 });
  }, { lufs: -12, range: 5 }],
  ['boss_nereth_eyes', 'Her eyes open: a cold glassy chord', (s) => s.reverb(s.add(shimmer(s, { dur: 2.2, count: 26, fmin: 1400, fmax: 5200, t60: 0.6 }), metal(s, { f: 620, dur: 2.2, t60: 1.6, n: 5, bright: 0.4 }), 0, 0.5), { room: 0.94, wet: 0.45 }), { lufs: -17, range: 4 }],
  ['boss_nereth_roar', 'Nereth cries out: many drowned voices through water', (s) => {
    const o = s.buf(3.4);
    s.add(o, choir(s, { notes: [hz(57), hz(58), hz(64), hz(69), hz(70)], dur: 2.4, vowel: 'a', att: 0.12, rel: 1.0, voices: 3, vibrato: 0.02 }), 0, 0.75);
    s.add(o, roar(s, { dur: 2.2, f0: 88, vowel: ['o', 'a'], shift: 1.05 }), 0, 0.45); s.add(o, gurgle(s, { dur: 2.2, f: 60 }), 0, 0.5); s.add(o, splash(s, { dur: 1.6, size: 2, bubblesN: 18 }), 0.05, 0.5);
    return s.reverb(o, { room: 0.95, wet: 0.4 });
  }, { lufs: -12, range: 5 }],
  ['boss_nereth_gather', 'She lifts her hands and the pool follows', (s) => {
    const o = s.buf(1.6); s.add(o, whoosh(s, { dur: 1.3, f0: 160, f1: 900, q: 0.6, at: 0.8, color: 'brown' }), 0, 0.9); s.add(o, bubbles(s, { dur: 1.3, count: 26, fmin: 200, fmax: 900, t60: 0.06 }), 0, 0.5); s.add(o, choir(s, { notes: [hz(57), hz(60)], dur: 1.4, vowel: 'u', att: 0.7, rel: 0.5 }), 0, 0.3);
    return s.reverb(o, { room: 0.85, wet: 0.25 });
  }, { lufs: -18 }],
  ['boss_nereth_wave', 'A ring wave rolls out across the hall', (s) => {
    const o = s.buf(2.4), w = s.noise(2.3, 'pink'); s.lp(w, [[0, 700], [0.25, 4200, 'e'], [2.3, 380, 'e']]); s.mul(w, s.env(2.3, [[0, 0], [0.12, 1], [0.8, 0.6], [2.3, 0]]));
    s.add(o, w, 0, 1); s.add(o, boom(s, { f0: 80, f1: 38, dur: 1.2, t60: 0.7 }), 0, 0.5); s.add(o, splash(s, { dur: 1.2, size: 1.6, bubblesN: 14 }), 0.08, 0.5);
    return o;
  }, { vars: 2, cap: 4, interval: 0.1, lufs: -15, range: 3 }],
  ['boss_nereth_erupt', 'A fist of water breaks out of the pool', (s) => {
    const o = s.buf(1.1); s.add(o, splash(s, { dur: 0.9, size: 1.4, bubblesN: 12 }), 0, 0.9); s.add(o, whoosh(s, { dur: 0.6, f0: 220, f1: 1300, q: 0.7, at: 0.5 }), 0, 0.6); s.add(o, gurgle(s, { dur: 0.5, f: 95 }), 0.05, 0.4); return o;
  }, { vars: 3, cap: 4, interval: 0.06, lufs: -18 }],
  ['boss_nereth_slam', 'Tons of water strike the stone floor', (s) => {
    const o = wetSlam(s, 1.3); s.add(o, crack(s, { dur: 0.06, hp: 900 }), 0, 0.4); s.add(o, boom(s, { f0: 85, f1: 36, dur: 1.1, t60: 0.6 }), 0, 0.5); return s.reverb(o, { room: 0.8, wet: 0.18 });
  }, { vars: 3, cap: 4, interval: 0.06, lufs: -14, range: 3 }],
  ['boss_nereth_pages', 'A thousand wet pages lift off and circle', (s) => flutter(s, 1.7, 46, 0.6), { vars: 2, lufs: -17 }],
  ['boss_nereth_cut', 'Pages shoot through the hall like blades', (s) => {
    const o = flutter(s, 0.9, 30, 0.1); s.add(o, whoosh(s, { dur: 0.45, f0: 900, f1: 5200, f2: 1200, q: 1.4, at: 0.35, color: 'white' }), 0, 0.8); s.add(o, shimmer(s, { dur: 0.5, count: 8, fmin: 3000, fmax: 7600, t60: 0.07 }), 0.05, 0.3); return o;
  }, { vars: 2, cap: 3, interval: 0.08, lufs: -15 }],
  ['boss_nereth_vortex', 'The pool turns into a maw (about four seconds)', (s) => {
    const dur = 4.6, o = s.noise(dur, 'pink'); s.bp(o, s.randomWalk(dur, 2, 240, 1000, 0.3), 1.1); s.mul(o, s.randomWalk(dur, 3, 0.6, 1, 0.2));
    s.add(o, bubbles(s, { dur, count: 60, fmin: 120, fmax: 560, t60: 0.08 }), 0, 0.6); const lo = s.noise(dur, 'brown'); s.lp(lo, 130); s.add(o, lo, 0, 0.8); s.add(o, riser(s, { dur: 4.2, f0: 60, f1: 300, tone: 0.25 }), 0, 0.35);
    s.mul(o, s.env(dur, [[0, 0], [0.5, 0.6], [4.0, 1], [4.6, 0]])); return o;
  }, { lufs: -16, range: 4 }],
  ['boss_nereth_sweep', 'An arm of water sweeps flat across the hall', (s) => {
    const o = s.buf(1.3); s.add(o, whoosh(s, { dur: 0.8, f0: 260, f1: 1700, f2: 300, q: 0.6, at: 0.4, color: 'brown' }), 0, 1); s.add(o, splash(s, { dur: 1.0, size: 1.5, bubblesN: 10 }), 0.2, 0.7); return o;
  }, { vars: 2, lufs: -15 }],
  ['boss_nereth_submerge', 'She falls back into the flood', (s) => {
    const o = s.buf(2.6); s.add(o, splash(s, { dur: 1.6, size: 2.2, bubblesN: 24 }), 0, 1); s.add(o, thump(s, { f0: 100, f1: 34, dur: 0.9, t60: 0.6 }), 0, 0.7); s.add(o, bubbles(s, { dur: 2.2, count: 40, fmin: 100, fmax: 460, t60: 0.1 }), 0.3, 0.6); return s.reverb(o, { room: 0.85, wet: 0.2 });
  }, { lufs: -14, range: 3 }],
  ['boss_nereth_emerge', 'She breaks out from below', (s) => {
    const o = s.buf(2.6); s.add(o, wetSlam(s, 1.5), 0, 0.9); s.add(o, choir(s, { notes: [hz(57), hz(64), hz(70)], dur: 1.6, vowel: 'a', att: 0.06, rel: 0.9, vibrato: 0.02 }), 0.05, 0.55); s.add(o, splash(s, { dur: 1.8, size: 2.3, bubblesN: 20 }), 0.1, 0.8); return s.reverb(o, { room: 0.88, wet: 0.25 });
  }, { vars: 2, lufs: -13, range: 4 }],
  ['boss_nereth_rattle', 'Chains wake inside her', (s) => { const o = s.buf(1.2); s.add(o, chain(s, { dur: 1.1, count: 26 }), 0, 0.9); s.add(o, gurgle(s, { dur: 0.9, f: 80 }), 0, 0.4); return o; }, { lufs: -19 }],
  ['boss_nereth_chain', 'A chain shoots out and snaps tight', (s) => { const o = s.buf(1.1); s.add(o, whoosh(s, { dur: 0.22, f0: 500, f1: 2600, q: 1, at: 0.6 }), 0, 0.6); s.add(o, chain(s, { dur: 0.7, count: 22 }), 0.08, 0.8); s.add(o, metal(s, { f: 420, dur: 0.8, t60: 0.4, n: 6, bright: 0.7 }), 0.14, 0.7); return s.reverb(o, { room: 0.8, wet: 0.2 }); }, { vars: 2, cap: 3, interval: 0.08, lufs: -15 }],
  ['boss_nereth_deep', 'The flood grows cold: a held breath that climbs', (s) => {
    const o = s.buf(3.4); s.add(o, riser(s, { dur: 3.0, f0: 110, f1: 880, tone: 0.5 }), 0, 0.5); s.add(o, choir(s, { notes: [hz(57), hz(63), hz(69)], dur: 3.0, vowel: 'i', att: 2.2, rel: 0.4 }), 0, 0.5); s.add(o, ice(s, { dur: 2.6, pings: 26, crunch: 0.3 }), 0.5, 0.4); return s.reverb(o, { room: 0.9, wet: 0.35 });
  }, { lufs: -15, range: 5 }],
  ['boss_nereth_freeze', 'Needles of ice stand up everywhere at once', (s) => {
    const o = s.buf(2.4); s.add(o, shatter(s, { dur: 1.6, count: 44, fmin: 1600, fmax: 7800 }), 0, 0.7); s.add(o, ice(s, { dur: 1.4, pings: 20 }), 0.02, 0.8); s.add(o, boom(s, { f0: 90, f1: 36, dur: 1.6, t60: 1.0 }), 0, 0.7); return s.reverb(o, { room: 0.92, wet: 0.35 });
  }, { lufs: -12, range: 5 }],
  ['boss_nereth_swell', 'Behind the wall the whole water piles up', (s) => {
    const o = s.buf(4.0), w = s.noise(3.8, 'brown'); s.lp(w, [[0, 90], [3.4, 900, 'e'], [3.8, 400, 'e']]); s.mul(w, s.env(3.8, [[0, 0], [3.4, 1], [3.8, 0]])); s.add(o, w, 0, 1.2); s.add(o, choir(s, { notes: [hz(45), hz(52), hz(58), hz(64)], dur: 3.6, vowel: 'o', att: 3.0, rel: 0.4 }), 0, 0.55); return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -14, range: 5 }],
  ['boss_nereth_surge', 'The great wave comes', (s) => {
    const o = s.buf(4.2), w = s.noise(4.0, 'pink'); s.lp(w, [[0, 600], [0.5, 5200, 'e'], [2.6, 2400, 'e'], [4.0, 300, 'e']]); s.mul(w, s.env(4.0, [[0, 0], [0.3, 1], [2.4, 0.9], [4.0, 0]])); s.add(o, w, 0, 1); s.add(o, rumble(s, { dur: 3.8, f: 70, t60: 3.2, att: 0.1 }), 0, 0.9); s.add(o, boom(s, { f0: 65, f1: 28, dur: 2.4, t60: 1.8 }), 0, 0.7); s.add(o, crumble(s, { dur: 1.6, count: 24, f: 240 }), 1.0, 0.5); return s.reverb(o, { room: 0.9, wet: 0.25 });
  }, { lufs: -10, range: 6 }],
  ['boss_nereth_flood', 'The archive runs full', (s) => {
    const o = s.buf(4.6), w = s.noise(4.4, 'pink'); s.lp(w, [[0, 400], [1.0, 3000, 'e'], [4.4, 500, 'e']]); s.mul(w, s.env(4.4, [[0, 0], [0.9, 1], [4.4, 0]])); s.add(o, w, 0, 1); s.add(o, rumble(s, { dur: 4.2, f: 95, t60: 3.6, att: 0.4 }), 0, 0.6); s.add(o, gurgle(s, { dur: 3.0, f: 60 }), 0.8, 0.5); return s.reverb(o, { room: 0.85, wet: 0.2 });
  }, { lufs: -13, range: 5 }],
  ['boss_nereth_dark', 'One after another the lights go out', (s) => {
    const o = s.buf(4.4); for (let i = 0; i < 5; i++) s.add(o, hiss(s, { dur: 0.5, f: 3200 - i * 300, att: 0.01, t60: 0.25 }), i * 0.28, 0.4); s.add(o, darkSwell(s, { dur: 2.8, f: 49, at: 0.6, cutoff: 700, whisperAmt: 0.5 }), 0.8, 0.9); for (const [m, at, d] of [[69, 1.5, 0.9], [72, 2.1, 0.7], [71, 2.6, 1.3]]) s.add(o, lull(s, m, d), at, 0.35); return s.reverb(o, { room: 0.96, wet: 0.45 });
  }, { lufs: -14, range: 5 }],
  ['boss_nereth_boil', 'Her water meets the flame and boils', (s) => {
    const o = s.buf(3.4); s.add(o, hiss(s, { dur: 3.0, f: 4200, att: 0.02, t60: 2.4, q: 0.5 }), 0, 1); s.add(o, hiss(s, { dur: 2.2, f: 1500, att: 0.05, t60: 1.5, q: 0.6 }), 0, 0.6); s.add(o, bubbles(s, { dur: 2.8, count: 90, fmin: 300, fmax: 1600, t60: 0.04 }), 0, 0.6); s.add(o, boom(s, { f0: 100, f1: 45, dur: 0.9, t60: 0.5 }), 0, 0.5); return o;
  }, { lufs: -13, range: 4 }],
  ['boss_nereth_close', 'The flood closes over the sleeper again', (s) => { const o = s.buf(1.8); s.add(o, whoosh(s, { dur: 1.0, f0: 1600, f1: 240, q: 0.6, at: 0.5, color: 'pink' }), 0, 0.8); s.add(o, gurgle(s, { dur: 1.0, f: 70 }), 0.3, 0.5); s.add(o, splash(s, { dur: 1.0, size: 1.6 }), 0.5, 0.6); return o; }, { lufs: -16 }],
  ['boss_nereth_hurt', 'She gasps under water', (s) => { const o = s.buf(0.9); s.add(o, choir(s, { notes: [hz(64 + s.r(-1, 1))], dur: 0.6, vowel: 'a', att: 0.03, rel: 0.35, vibrato: 0.03 }), 0, 0.7); s.add(o, gurgle(s, { dur: 0.6, f: 90 }), 0, 0.6); return s.reverb(o, { room: 0.85, wet: 0.3 }); }, { vars: 3, interval: 0.4, lufs: -18 }],
  ['boss_nereth_ignite', 'A wall candelabrum catches fire', (s) => { const o = s.buf(1.4); s.add(o, fire(s, { dur: 1.1, f0: 300, f1: 2000, att: 0.04, t60: 0.6, crack: 0.5 }), 0, 0.9); s.add(o, chime(s, { notes: [hz(81), hz(84)], gap: 0.07, dur: 1.2, t60: 0.8 }), 0.05, 0.3); return o; }, { vars: 2, lufs: -17 }],
  ['boss_nereth_douse', 'Water puts a flame out', (s) => hiss(s, { dur: 0.7, f: 3400, att: 0.005, t60: 0.35 }), { vars: 2, cap: 4, interval: 0.04, lufs: -20 }],
  ['boss_nereth_crumble', 'A pillar breaks under the wave', (s) => { const o = s.buf(2.6); s.add(o, crack(s, { dur: 0.12, hp: 500, t60: 0.06 }), 0, 0.9); s.add(o, crumble(s, { dur: 2.2, count: 40, f: 220, rumbleAmt: 1 }), 0.03, 1); s.add(o, boom(s, { f0: 75, f1: 32, dur: 1.6, t60: 1.1 }), 0.35, 0.7); s.add(o, splash(s, { dur: 1.4, size: 2 }), 0.45, 0.6); return o; }, { vars: 2, lufs: -12, range: 4 }],
  ['boss_nereth_creak', 'A bookshelf starts to lean', (s) => { const o = s.buf(1.6); for (let i = 0; i < 9; i++) s.add(o, wood(s, { f: 170 + i * 14, dur: 0.3, t60: 0.08, crackAmt: 0.7 }), 0.05 + Math.pow(i / 9, 0.7) * 1.3, 0.3 + i * 0.07); return o; }, { vars: 2, cap: 4, lufs: -18 }],
  ['boss_nereth_shelf', 'It crashes into the water, books everywhere', (s) => { const o = s.buf(2.0); s.add(o, wood(s, { f: 120, dur: 0.7, t60: 0.22, crackAmt: 1, n: 6 }), 0, 1); s.add(o, thud(s, { dur: 0.7, f: 55 }), 0, 0.8); s.add(o, splash(s, { dur: 1.6, size: 2, bubblesN: 18 }), 0.03, 0.8); s.add(o, flutter(s, 1.0, 24, 0.1), 0.1, 0.4); return o; }, { vars: 2, cap: 3, lufs: -13, range: 3 }],
  ['boss_nereth_spark', 'A flame crackles up', (s) => crackle(s, { dur: 0.5, rate: 34, decay: 0.2 }), { vars: 2, cap: 3, lufs: -24 }],
  ['boss_nereth_collapse', 'The whole woman falls apart into water', (s) => {
    const o = s.buf(5.0), w = s.noise(4.6, 'pink'); s.lp(w, [[0, 5000], [1.2, 2600, 'e'], [4.6, 260, 'e']]); s.mul(w, s.env(4.6, [[0, 0], [0.08, 1], [1.4, 0.6], [4.6, 0]])); s.add(o, w, 0, 1); s.add(o, splash(s, { dur: 2.2, size: 2.6, bubblesN: 36 }), 0, 0.9); s.add(o, boom(s, { f0: 70, f1: 28, dur: 2.2, t60: 1.6 }), 0, 0.7); s.add(o, bubbles(s, { dur: 3.4, count: 40, fmin: 200, fmax: 900, t60: 0.1 }), 1.0, 0.35); return s.reverb(o, { room: 0.92, wet: 0.3 });
  }, { lufs: -12, range: 5 }],
  ['boss_nereth_candle', 'A candle is set down on stone', (s) => { const o = s.buf(1.2); s.add(o, stone(s, { f: 420, dur: 0.2, t60: 0.05 }), 0, 0.8); s.add(o, crackle(s, { dur: 0.9, rate: 14 }), 0.1, 0.4); return s.reverb(o, { room: 0.92, wet: 0.4 }); }, { lufs: -21, range: 4 }],
  ['boss_nereth_fade', 'She goes out with the last line of the lullaby', (s) => {
    const o = s.buf(7.0); for (const [m, at, d] of [[69, 0, 1.0], [72, 0.8, 0.8], [71, 1.4, 1.0], [64, 2.2, 1.2], [69, 3.2, 2.6]]) s.add(o, lull(s, m, d), at, 0.75 * (1 - at * 0.1)); s.add(o, shimmer(s, { dur: 3.0, count: 24, fmin: 1600, fmax: 5000, t60: 0.5, rise: true }), 2.2, 0.16); return s.reverb(o, { room: 0.97, wet: 0.55 });
  }, { lufs: -18, range: 6 }],
  ['boss_nereth_death', 'The water loses its voice', (s) => {
    const o = s.buf(4.6); s.add(o, choir(s, { notes: [hz(57), hz(64), hz(69), hz(72)], dur: 3.0, vowel: 'a', att: 0.1, rel: 2.0, voices: 3, vibrato: 0.025 }), 0, 0.8); s.add(o, gurgle(s, { dur: 2.4, f: 55 }), 0.4, 0.6); s.add(o, roar(s, { dur: 1.8, f0: 84, vowel: ['a', 'u'], shift: 1.05 }), 0, 0.3); return s.reverb(o, { room: 0.95, wet: 0.42 });
  }, { lufs: -13, range: 5 }],

  ['boss_bile', 'A boss spits a bile pool: hork, splash and sizzle', (s) => {
    const o = s.buf(1.2);
    s.add(o, gurgle(s, { dur: 0.4, f: 80 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 0.4, f0: 300, f1: 1400, q: 1, at: 0.3 }), 0.2, 0.5);
    s.add(o, splash(s, { dur: 0.7, size: 1.2 }), 0.45, 0.8);
    s.add(o, hiss(s, { dur: 0.7, f: 3000, att: 0.05, t60: 0.5 }), 0.5, 0.4);
    return o;
  }],

  // ================================================================ Solvar, der Schwellenrichter (Savegame-ID: varkhul)
  ['boss_varkhul_roar', 'Solvar Richtspruch: tiefer Resonanz-Hall der Siegelringe', (s) => {
    const o = s.buf(2.8);
    s.add(o, roar(s, { dur: 2.5, f0: 52, vowel: ['a', 'o'], shift: 0.7 }), 0, 1);
    s.add(o, DEMON(s, { dur: 2.4, f0: 38, fpeak: 46, f1: 34, att: 0.15 }), 0, 0.5);
    s.add(o, fire(s, { dur: 2.4, att: 0.2, t60: 1.8, crack: 0.5 }), 0.1, 0.5);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }, { lufs: -11, range: 5 }],
  ['boss_varkhul_cleave', 'Solvar Siegelhieb: weiter Schwung der Resonanz-Hellebarde', (s) => {
    const o = s.buf(1.5);
    s.add(o, whoosh(s, { dur: 0.8, f0: 150, f1: 1400, q: 1.2, at: 0.6 }), 0, 1);
    s.add(o, whoosh(s, { dur: 0.8, f0: 80, f1: 300, q: 0.8, at: 0.6, color: 'brown' }), 0, 0.8);
    s.add(o, metal(s, { f: 420, dur: 1.0, t60: 0.8, n: 7 }), 0.5, 0.4);
    s.add(o, thump(s, { f0: 140, f1: 34, dur: 0.8, t60: 0.5, click: 0.5, drive: 2.2 }), 0.5, 0.9);
    return o;
  }],
  ['boss_varkhul_breath_start', 'Solvar Prismen-Strahl: Kristallherz lädt auf und zündet', (s) => {
    const o = s.buf(1.2);
    const inh = s.noise(0.8, 'pink'); s.bp(inh, [[0, 400], [0.8, 1600, 'e']], 1.2); s.mul(inh, s.swell(0.8, 0.95, 2, 0.05));
    s.add(o, inh, 0, 0.7);
    s.add(o, fire(s, { dur: 0.6, att: 0.02, t60: 0.5, crack: 0.5, roar: 0.8 }), 0.75, 1);
    return o;
  }],
  ['boss_varkhul_breath_loop', 'Solvar Prismen-Strahl: anhaltender Resonanz-Strahl (Loop)', (s) => {
    const dur = 2.8, o = fire(s, { dur, att: 0.01, t60: 99, crack: 0.6, roar: 1.0, f0: 900, f1: 1100 });
    s.mul(o, s.randomWalk(dur, 5, 0.75, 1, 0.1));
    s.add(o, DEMON(s, { dur, f0: 50, f1: 48, att: 0.01, vowel: 'a' }), 0, 0.25);
    return o;
  }, { lufs: -18 }],
  ['boss_varkhul_meteor_call', 'Solvar Richtspruch von oben: Kristall-Beschwörung', (s) => {
    const o = s.buf(2.0);
    s.add(o, DEMON(s, { dur: 1.4, f0: 60, fpeak: 75, f1: 55, vowel: ['o', 'a'] }), 0, 0.6);
    s.add(o, rumble(s, { dur: 2.0, f: 120, t60: 1.8, att: 0.5 }), 0, 0.8);
    s.add(o, riser(s, { dur: 1.6, f0: 150, f1: 900 }), 0.2, 0.3);
    return o;
  }],
  ['boss_varkhul_meteor_impact', 'Solvar Siegel-Einschlag', (s) => explosion(s, { dur: 1.6, size: 1.1, debris: 0.5, fire: 0.6 }), { cap: 4, interval: 0.06, lufs: -12 }],
  ['boss_varkhul_floor_break', 'Transition 1: floor breaks and falls into lava', (s) => {
    const o = s.buf(4.6);
    for (let i = 0; i < 6; i++) s.add(o, crack(s, { dur: 0.15, hp: 300, bp: s.r(500, 1200), q: 0.7, t60: 0.06 }), i * 0.18, 0.7);
    s.add(o, boom(s, { f0: 80, f1: 28, dur: 3.0, t60: 2.4 }), 0.9, 1);
    s.add(o, crumble(s, { dur: 3.4, count: 46, f: 240, rumbleAmt: 1 }), 0.9, 0.9);
    s.add(o, splash(s, { dur: 1.5, size: 2 }), 2.0, 0.4);
    s.add(o, hiss(s, { dur: 2.2, f: 3000, att: 0.2, t60: 1.6 }), 2.0, 0.5);
    return s.reverb(o, { room: 0.88, wet: 0.25 });
  }, { lufs: -10, range: 6 }],
  ['boss_varkhul_lava_rise', 'Transition 2: lava rises and swallows the floor', (s) => {
    const o = s.buf(4.6);
    s.add(o, rumble(s, { dur: 4.4, f: 80, t60: 3.6, att: 1.2 }), 0, 1);
    s.add(o, bubbles(s, { dur: 4.2, count: 60, fmin: 80, fmax: 300, t60: 0.15 }), 0.3, 0.7);
    s.add(o, hiss(s, { dur: 4.0, f: 2500, att: 1.5, t60: 2.0 }), 0.4, 0.5);
    s.add(o, riser(s, { dur: 3.0, f0: 60, f1: 300, tone: 0.5 }), 0.5, 0.3);
    return o;
  }, { lufs: -12, range: 6 }],
  ['boss_varkhul_flame_wave', 'Solvar Resonanz-Welle: expandierender Siegelring', (s) => {
    const o = s.buf(1.6);
    s.add(o, fire(s, { dur: 1.5, att: 0.05, t60: 1.0, crack: 0.6, roar: 0.9, f1: 2600 }), 0, 1);
    s.add(o, whoosh(s, { dur: 1.2, f0: 200, f1: 1200, f2: 300, q: 0.8, at: 0.2 }), 0, 0.6);
    return o;
  }, { cap: 3, interval: 0.1 }],
  ['boss_varkhul_leap', 'Solvar Schwellenstoß: schnelles Gleiten auf den Helden', (s) => {
    const o = s.buf(1.1);
    s.add(o, DEMON(s, { dur: 0.6, f0: 65, fpeak: 80, f1: 60 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 1.0, f0: 120, f1: 1000, q: 1, at: 0.6, color: 'pink' }), 0, 1);
    return o;
  }],
  ['boss_varkhul_land', 'Solvar Hellebarden-Rammstoß: schwerer Aufprall', (s) => {
    const o = s.buf(1.8);
    s.add(o, thump(s, { f0: 130, f1: 30, dur: 1.2, t60: 0.8, click: 0.8, drive: 2.5 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.7, count: 22, rumbleAmt: 0.8 }), 0, 0.8);
    s.add(o, fire(s, { dur: 1.0, att: 0.02, t60: 0.6, crack: 0.4 }), 0, 0.4);
    return o;
  }, { lufs: -11 }],
  ['boss_varkhul_summon', 'Solvar ruft Siegel-Konstrukte und aktiviert Klingenringe', (s) => {
    const o = s.buf(2.0);
    s.add(o, swirl(s, { dur: 1.6, f0: 150, f1: 500, noiseAmt: 0.6, att: 0.4, t60: 0.6 }), 0, 0.6);
    s.add(o, fire(s, { dur: 1.6, att: 0.4, t60: 0.8, crack: 0.5 }), 0, 0.6);
    for (let i = 0; i < 5; i++) s.add(o, screech(s, { dur: 0.2, f0: 1000, fpeak: 1300, f1: 900 }), 0.7 + s.r(0, 1.0), 0.3);
    return o;
  }],
  ['boss_varkhul_geyser', 'Lava geyser eruption', (s) => {
    const o = s.buf(1.8);
    s.add(o, thump(s, { f0: 110, f1: 35, dur: 0.6, t60: 0.4, click: 0.3 }), 0, 0.7);
    s.add(o, hiss(s, { dur: 1.7, f: 2200, att: 0.05, t60: 1.2, q: 0.5 }), 0, 0.9);
    s.add(o, bubbles(s, { dur: 1.4, count: 18, fmin: 100, fmax: 400 }), 0.1, 0.6);
    s.add(o, fire(s, { dur: 1.4, att: 0.05, t60: 0.9, crack: 0.5 }), 0.05, 0.5);
    return o;
  }, { cap: 4, interval: 0.08 }],
  ['boss_varkhul_pillar', 'Phase 3 fire pillar erupts from a grid cell', (s) => {
    const o = s.buf(1.3);
    s.add(o, whoosh(s, { dur: 1.0, f0: 200, f1: 3000, q: 0.8, at: 0.25 }), 0, 0.8);
    s.add(o, fire(s, { dur: 1.2, att: 0.03, t60: 0.8, crack: 0.6, roar: 0.9, f1: 3000 }), 0, 0.9);
    return o;
  }, { cap: 4, interval: 0.06, lufs: -15 }],
  ['boss_varkhul_storm_loop', 'Phase 3 ember storm: howling dark wind (loop)', (s) => {
    const dur = 3.3, o = s.noise(dur, 'pink');
    s.bp(o, s.randomWalk(dur, 1.5, 300, 1400, 0.4), 0.9);
    s.mul(o, s.randomWalk(dur, 2, 0.5, 1, 0.3));
    const lo = rumble(s, { dur, f: 90, t60: 99, att: 0.01 });
    return s.add(o, lo, 0, 0.6);
  }, { lufs: -22 }],
  ['boss_varkhul_step', 'Solvar Schritt: schweres Basalt-Hall-Echo', (s) => {
    const o = thud(s, { dur: 0.6, f: 38, cloth: 0 });
    return s.add(o, hiss(s, { dur: 0.5, f: 3000, att: 0.02, t60: 0.3 }), 0.02, 0.25);
  }, { vars: 2, lufs: -19, interval: 0.2 }],
  ['boss_varkhul_hurt', 'Solvar Treffer-Resonanz', (s) => DEMON(s, { dur: 0.7, f0: 70, fpeak: 85, f1: 60 }), { vars: 2, interval: 0.4 }],
  ['boss_varkhul_enrage', 'Solvar Phase 3: Kristallherz überlädt in Cyan', (s) => {
    const o = s.buf(2.4);
    s.add(o, roar(s, { dur: 2.0, f0: 56, vowel: ['a', 'a'] }), 0, 1);
    s.add(o, explosion(s, { dur: 1.6, size: 0.8, debris: 0.2, fire: 0.9 }), 0.3, 0.5);
    return o;
  }, { lufs: -11, range: 5 }],
  ['boss_varkhul_death', 'Solvar kniet nieder: Siegelringe kommen zur Ruhe', (s) => {
    const o = s.buf(6.0);
    s.add(o, roar(s, { dur: 3.0, f0: 54, vowel: ['a', 'u'] }), 0, 0.9);
    s.add(o, DEMON(s, { dur: 3.0, f0: 42, fpeak: 50, f1: 28, att: 0.1 }), 0, 0.5);
    s.add(o, explosion(s, { dur: 3.0, size: 1.5, debris: 0.6, fire: 0.8 }), 2.4, 1);
    s.add(o, crumble(s, { dur: 3.2, count: 40, rumbleAmt: 1 }), 2.6, 0.7);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -10, range: 6 }],

  // ================================================================ generic / rift guardians
  ['boss_phase', 'Any boss changes phase: boom, riser and crumble', (s) => {
    const o = s.buf(2.6);
    s.add(o, riser(s, { dur: 1.0, f0: 120, f1: 1000 }), 0, 0.5);
    s.add(o, boom(s, { f0: 85, f1: 30, dur: 1.6, t60: 1.3 }), 1.0, 1);
    s.add(o, crumble(s, { dur: 1.4, count: 14, rumbleAmt: 0.6 }), 1.0, 0.5);
    return o;
  }, { pos: false, lufs: -12 }],
  ['boss_guardian_roar', 'Rift guardian roar: warped, layered bellow', (s) => {
    const o = roar(s, { dur: 2.2, f0: 58, vowel: ['o', 'a'] });
    s.ring(o, 31, 0.35);
    s.add(o, swirl(s, { dur: 2.0, f0: 200, f1: 120, noiseAmt: 0.4 }), 0, 0.4);
    return s.reverb(s.pad(o, 0.5), { room: 0.85, wet: 0.3 });
  }, { range: 4 }],
  ['boss_guardian_slam', 'Rift guardian heavy slam with a violet warp', (s) => {
    const o = s.buf(1.6);
    s.add(o, thump(s, { f0: 140, f1: 32, dur: 1.0, t60: 0.6, click: 0.7, drive: 2.5 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.4, count: 16, rumbleAmt: 0.6 }), 0, 0.6);
    s.add(o, tone(s, { dur: 1.2, f0: 600, f1: 90, type: 'saw', t60: 0.8 }), 0, 0.12);
    return o;
  }],

  // ================================================================ Ormrath, der Stromfresser
  ['boss_ormrath_roar', 'Ormrath roar: cavernous wyrm bellow with ringing crystal', (s) => {
    const o = s.buf(3.6);
    s.add(o, roar(s, { dur: 3.1, f0: 40, vowel: ['o', 'a'], shift: 0.58 }), 0, 1);
    s.add(o, growl(s, { dur: 3.0, f0: 26, fpeak: 34, f1: 22, vowel: ['u', 'a'], rough: 0.9, roughRate: 19, sub: 0.9, shift: 0.5, att: 0.25, drive: 3 }), 0, 0.7);
    s.add(o, screech(s, { dur: 1.5, f0: 260, f1: 170, fpeak: 420, rough: 0.8, vowel: 'a', shift: 1.0 }), 0.25, 0.25);
    s.add(o, metal(s, { f: 1240, dur: 2.6, t60: 1.6, n: 8, bright: 0.5 }), 0.3, 0.12);
    s.add(o, rumble(s, { dur: 3.4, f: 70, t60: 2.6, att: 0.3 }), 0, 0.7);
    return s.reverb(o, { room: 0.92, wet: 0.34 });
  }, { lufs: -10, range: 6 }],
  ['boss_ormrath_growl', 'Ormrath wind-up growl', (s) => growl(s, { dur: 1.1, f0: 38, fpeak: 52, f1: 34, vowel: ['o', 'a'], rough: 0.85, roughRate: 22, sub: 0.7, shift: 0.6, att: 0.1, drive: 3, lp: 3000 }), { vars: 2 }],
  ['boss_ormrath_rumble', 'Ormrath burrows below: deep quake', (s) => {
    const o = s.buf(2.6);
    s.add(o, rumble(s, { dur: 2.6, f: 62, t60: 2.2, att: 0.5, motion: 0.6 }), 0, 1);
    s.add(o, crumble(s, { dur: 2.4, count: 34, f: 260, rumbleAmt: 0.4 }), 0.1, 0.5);
    return o;
  }, { range: 5 }],
  ['boss_ormrath_burrow', 'Ormrath dives: earth swallows plated coils', (s) => {
    const o = s.buf(1.8);
    s.add(o, crumble(s, { dur: 1.7, count: 40, f: 320, rumbleAmt: 1 }), 0, 1);
    s.add(o, whoosh(s, { dur: 1.3, f0: 600, f1: 120, q: 0.8, at: 0.4, color: 'brown' }), 0, 0.8);
    return o;
  }],
  ['boss_ormrath_erupt', 'Ormrath bursts out of the ground', (s) => {
    const o = s.buf(2.4);
    s.add(o, explosion(s, { dur: 2.0, size: 1.4, debris: 1, fire: 0.1 }), 0, 1);
    s.add(o, boom(s, { f0: 80, f1: 26, dur: 2.0, t60: 1.5 }), 0, 0.8);
    s.add(o, crumble(s, { dur: 2.2, count: 50, f: 380, rumbleAmt: 0.6 }), 0.05, 0.8);
    s.add(o, growl(s, { dur: 1.0, f0: 46, fpeak: 70, f1: 40, vowel: 'a', rough: 0.8, sub: 0.6, shift: 0.6, drive: 3 }), 0.1, 0.45);
    return o;
  }, { lufs: -11, cap: 3, range: 5 }],
  ['boss_ormrath_land', 'Ormrath dives back in: crushing impact', (s) => {
    const o = s.buf(2.0);
    s.add(o, thump(s, { f0: 120, f1: 24, dur: 1.4, t60: 0.9, click: 0.6, drive: 2.5 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.9, count: 44, f: 300, rumbleAmt: 0.9 }), 0.02, 0.9);
    return o;
  }, { lufs: -11, range: 4 }],
  ['boss_ormrath_bite', 'Ormrath rams skull and jaws into the ground', (s) => {
    const o = s.buf(1.7);
    s.add(o, thump(s, { f0: 170, f1: 30, dur: 1.1, t60: 0.6, click: 0.9, drive: 2.8 }), 0, 1);
    s.add(o, boneRattle(s, { dur: 0.35 }), 0, 0.6);
    s.add(o, crack(s, { dur: 0.16, hp: 250, bp: 900, q: 0.7, t60: 0.07 }), 0.01, 0.9);
    s.add(o, crumble(s, { dur: 1.5, count: 26, f: 420, rumbleAmt: 0.6 }), 0.04, 0.7);
    return o;
  }, { lufs: -12 }],
  ['boss_ormrath_tail', 'Ormrath scythe tail falls', (s) => {
    const o = s.buf(0.8);
    s.add(o, whoosh(s, { dur: 0.7, f0: 90, f1: 900, q: 0.9, at: 0.62, color: 'pink' }), 0, 1);
    s.add(o, metal(s, { f: 880, dur: 0.6, t60: 0.5, n: 6, bright: 0.6 }), 0.12, 0.25);
    return o;
  }],
  ['boss_ormrath_slam', 'Ormrath tail slam along the ground', (s) => {
    const o = s.buf(1.8);
    s.add(o, thump(s, { f0: 150, f1: 28, dur: 1.2, t60: 0.7, click: 0.8, drive: 2.6 }), 0, 1);
    s.add(o, metal(s, { f: 640, dur: 1.4, t60: 1.0, n: 9, bright: 0.7 }), 0, 0.4);
    s.add(o, crumble(s, { dur: 1.6, count: 30, rumbleAmt: 0.7 }), 0.03, 0.8);
    return o;
  }, { cap: 3 }],
  ['boss_ormrath_inhale', 'Ormrath draws a huge breath', (s) => {
    const inh = s.noise(1.5, 'pink'); s.bp(inh, [[0, 180], [1.5, 1100, 'e']], 1.1); s.mul(inh, s.swell(1.5, 0.92, 2.2, 0.08));
    const o = s.buf(1.6); s.add(o, inh, 0, 1);
    s.add(o, growl(s, { dur: 1.4, f0: 30, f1: 50, vowel: ['u', 'o'], rough: 0.7, sub: 0.6, shift: 0.6, att: 0.5 }), 0, 0.4);
    return o;
  }],
  ['boss_ormrath_breath_start', 'Ormrath ignites the stream in his throat', (s) => {
    const o = s.buf(1.2);
    s.add(o, fire(s, { dur: 1.1, att: 0.02, t60: 0.8, crack: 0.6, roar: 1 }), 0, 1);
    s.add(o, boom(s, { f0: 110, f1: 40, dur: 0.9, t60: 0.6 }), 0, 0.6);
    return o;
  }],
  ['boss_ormrath_breath_loop', 'Ormrath fire breath (loop)', (s) => {
    const dur = 2.6, o = fire(s, { dur, att: 0.01, t60: 99, crack: 0.5, roar: 1.1, f0: 700, f1: 1000 });
    s.mul(o, s.randomWalk(dur, 6, 0.7, 1, 0.1));
    s.add(o, growl(s, { dur, f0: 40, f1: 39, att: 0.01, vowel: 'a', rough: 0.7, sub: 0.6, shift: 0.6 }), 0, 0.3);
    return o;
  }, { lufs: -18 }],
  ['boss_ormrath_crystal', 'Stream crystal strikes and sings', (s) => {
    const o = s.buf(1.8);
    s.add(o, metal(s, { f: 1480, dur: 1.7, t60: 1.2, n: 9, bright: 0.75 }), 0, 0.8);
    s.add(o, shimmer(s, { dur: 1.2, count: 26, t60: 0.35 }), 0, 0.5);
    s.add(o, thump(s, { f0: 130, f1: 42, dur: 0.6, t60: 0.35, click: 0.6, drive: 2 }), 0, 0.7);
    return o;
  }, { cap: 4, interval: 0.08, vars: 2 }],
  ['boss_ormrath_seed', 'Ormrath sheds his crystals', (s) => {
    const o = s.buf(1.4);
    s.add(o, shimmer(s, { dur: 1.3, count: 46, fmin: 1600, rise: true }), 0, 0.7);
    s.add(o, whoosh(s, { dur: 0.9, f0: 300, f1: 2600, q: 1, at: 0.4 }), 0, 0.8);
    return o;
  }],
  ['boss_ormrath_zap', 'Lightning star leaps from crystal to crystal', (s) => {
    const o = s.buf(1.5);
    for (let i = 0; i < 5; i++) s.add(o, crack(s, { dur: 0.14, hp: 900, bp: s.r(1800, 4200), q: 0.8, t60: 0.05 }), i * 0.035, 0.8);
    s.add(o, crackle(s, { dur: 0.8, rate: 70, decay: 0.4 }), 0.02, 0.6);
    s.add(o, boom(s, { f0: 120, f1: 45, dur: 1.2, t60: 0.7 }), 0, 0.8);
    return o;
  }, { lufs: -12 }],
  ['boss_ormrath_shatter', 'The crystals burst', (s) => {
    const o = s.buf(1.1);
    s.add(o, shimmer(s, { dur: 1.0, count: 60, fmin: 2400, fmax: 8200, t60: 0.12 }), 0, 1);
    s.add(o, crack(s, { dur: 0.12, hp: 1500, bp: 3800, q: 0.7, t60: 0.05 }), 0, 0.7);
    return o;
  }],
  ['boss_ormrath_coil', 'Coils race around the hero: plates grinding over stone', (s) => {
    const o = s.buf(2.8);
    s.add(o, whoosh(s, { dur: 2.6, f0: 140, f1: 700, f2: 240, q: 0.7, at: 0.5, color: 'brown' }), 0, 0.9);
    s.add(o, chain(s, { dur: 2.6, count: 60 }), 0, 0.45);
    s.add(o, crumble(s, { dur: 2.6, count: 60, f: 420, rumbleAmt: 0.5 }), 0, 0.7);
    return o;
  }],
  ['boss_ormrath_crush', 'The ring closes: everything inside is crushed', (s) => {
    const o = s.buf(2.6);
    s.add(o, explosion(s, { dur: 2.2, size: 1.6, debris: 1, fire: 0.2 }), 0, 1);
    s.add(o, boom(s, { f0: 70, f1: 22, dur: 2.4, t60: 1.9 }), 0, 1);
    s.add(o, metal(s, { f: 520, dur: 2.0, t60: 1.4, n: 9 }), 0, 0.35);
    return s.reverb(o, { room: 0.85, wet: 0.22 });
  }, { lufs: -10, range: 6 }],
  ['boss_ormrath_maw_loop', 'Ormrath swallows the wind (loop)', (s) => {
    const dur = 2.8, w = s.noise(dur, 'pink'); s.bp(w, [[0, 420], [dur * 0.5, 760], [dur, 420]], 1.3);
    const o = s.buf(dur); s.add(o, w, 0, 1);
    s.add(o, growl(s, { dur, f0: 28, f1: 28, att: 0.01, vowel: 'u', rough: 0.8, sub: 0.8, shift: 0.5 }), 0, 0.5);
    return o;
  }, { lufs: -16 }],
  ['boss_ormrath_geyser', 'Ember geyser breaks from the crater floor', (s) => {
    const o = s.buf(1.4);
    s.add(o, explosion(s, { dur: 1.2, size: 0.8, debris: 0.5, fire: 0.8 }), 0, 1);
    s.add(o, hiss(s, { dur: 1.2, f: 2600, att: 0.03, t60: 0.8 }), 0, 0.4);
    return o;
  }, { cap: 3, interval: 0.07 }],
  ['boss_ormrath_hurt', 'Ormrath hurt bellow', (s) => growl(s, { dur: 0.9, f0: 60, fpeak: 84, f1: 44, vowel: ['a', 'o'], rough: 0.8, sub: 0.6, shift: 0.62, drive: 3 }), { vars: 2, interval: 0.4 }],
  ['boss_ormrath_death', 'Ormrath dies: last bellow, crash, turning to stone', (s) => {
    const o = s.buf(6.2);
    s.add(o, roar(s, { dur: 2.2, f0: 48, vowel: ['a', 'o'], shift: 0.58 }), 0, 1);
    s.add(o, thump(s, { f0: 110, f1: 22, dur: 1.8, t60: 1.2, click: 0.6, drive: 2.5 }), 1.75, 1.2);
    s.add(o, crumble(s, { dur: 3.6, count: 70, f: 300, rumbleAmt: 1 }), 1.75, 1);
    s.add(o, shimmer(s, { dur: 3.2, count: 60, fmin: 900, fmax: 5200, t60: 0.5 }), 2.2, 0.4);
    s.add(o, growl(s, { dur: 2.4, f0: 34, f1: 18, vowel: ['o', 'u'], rough: 0.5, breath: 0.8, sub: 0.5, shift: 0.55, att: 0.3 }), 2.6, 0.5);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -10, range: 6 }],
];
