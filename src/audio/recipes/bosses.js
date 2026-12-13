// Emberwild audio recipes — bosses (DESIGN §7). Rendered lazily (prefetched when the boss area loads).
import {
  thump, burst, crack, whoosh, riser, metal, bell, wood, boneRattle, chain, thud, crumble, rumble, crackle, fire,
  splash, bubbles, squelch, gurgle, hiss, explosion, shimmer, swirl, darkSwell, whisper, choir, chord, tone, growl,
  roar, screech, boom, hz,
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

  // ================================================================ Mother of the Drowned
  ['boss_mother_rise', 'Nereth, the Flood Warden rises from the cistern: surge and gurgling roar', (s) => {
    const o = s.buf(3.6);
    const surge = s.noise(3.2, 'pink'); s.lp(surge, [[0, 300], [1.5, 2500, 'e'], [3.2, 400, 'e']]); s.mul(surge, s.env(3.2, [[0, 0], [1.2, 1], [3.2, 0]]));
    s.add(o, surge, 0, 0.9);
    s.add(o, bubbles(s, { dur: 3.0, count: 50, fmin: 100, fmax: 600, t60: 0.1 }), 0, 0.5);
    s.add(o, roar(s, { dur: 2.0, f0: 58, vowel: ['o', 'u'] }), 1.3, 0.8);
    s.add(o, gurgle(s, { dur: 2.0, f: 60 }), 1.3, 0.5);
    return s.reverb(o, { room: 0.9, wet: 0.35 });
  }, { lufs: -12, range: 5 }],
  ['boss_mother_roar', 'Nereth, the Flood Warden wet bellow', (s) => {
    const o = roar(s, { dur: 2.0, f0: 60, vowel: ['o', 'a'] });
    return s.add(o, gurgle(s, { dur: 2.0, f: 65 }), 0, 0.6);
  }],
  ['boss_mother_tentacle_slam', 'Tentacle slam along a line: heavy wet slap', (s) => wetSlam(s, 1.1), { cap: 3, interval: 0.08, lufs: -14 }],
  ['boss_mother_undertow_loop', 'Undertow pull: sucking vortex of water (loop)', (s) => {
    const dur = 3.3, o = s.noise(dur, 'pink');
    s.bp(o, s.randomWalk(dur, 2, 250, 900, 0.3), 1.2);
    s.mul(o, s.randomWalk(dur, 3, 0.6, 1, 0.2));
    s.add(o, bubbles(s, { dur, count: 40, fmin: 120, fmax: 500, t60: 0.08 }), 0, 0.6);
    const lo = s.noise(dur, 'brown'); s.lp(lo, 120);
    return s.add(o, lo, 0, 0.6);
  }, { lufs: -21 }],
  ['boss_mother_bile', 'Mother spits a bile pool: hork, splash and sizzle', (s) => {
    const o = s.buf(1.2);
    s.add(o, gurgle(s, { dur: 0.4, f: 80 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 0.4, f0: 300, f1: 1400, q: 1, at: 0.3 }), 0.2, 0.5);
    s.add(o, splash(s, { dur: 0.7, size: 1.2 }), 0.45, 0.8);
    s.add(o, hiss(s, { dur: 0.7, f: 3000, att: 0.05, t60: 0.5 }), 0.5, 0.4);
    return o;
  }],
  ['boss_mother_flood', 'Phase 2 Flood: water rushes into the arena zones', (s) => {
    const o = s.buf(3.0);
    const w = s.noise(2.9, 'pink'); s.lp(w, [[0, 400], [0.8, 3000, 'e'], [2.9, 800, 'e']]); s.mul(w, s.env(2.9, [[0, 0], [0.7, 1], [2.9, 0]]));
    s.add(o, w, 0, 1);
    s.add(o, rumble(s, { dur: 2.8, f: 100, t60: 2.4, att: 0.4 }), 0, 0.6);
    s.add(o, splash(s, { dur: 1.0, size: 1.8 }), 0.5, 0.6);
    return o;
  }],
  ['boss_mother_submerge', 'Mother submerges: huge gulp and splash', (s) => {
    const o = s.buf(2.0);
    s.add(o, splash(s, { dur: 1.4, size: 2, bubblesN: 20 }), 0, 1);
    s.add(o, thump(s, { f0: 100, f1: 35, dur: 0.8, t60: 0.6 }), 0, 0.7);
    s.add(o, bubbles(s, { dur: 1.8, count: 30, fmin: 100, fmax: 400, t60: 0.1 }), 0.3, 0.6);
    return o;
  }],
  ['boss_mother_emerge', 'Mother emerges elsewhere: water eruption and roar', (s) => {
    const o = s.buf(2.0);
    s.add(o, wetSlam(s, 1.2), 0, 0.9);
    s.add(o, roar(s, { dur: 1.4, f0: 62, vowel: ['o', 'a'] }), 0.2, 0.6);
    return o;
  }],
  ['boss_mother_hurt', 'Mother hurt: wet screech', (s) => {
    const o = screech(s, { dur: 0.6, f0: 300, fpeak: 420, f1: 250, vowel: 'a', shift: 1.0, drive: 2 });
    return s.add(o, gurgle(s, { dur: 0.6, f: 80 }), 0, 0.5);
  }, { vars: 2, interval: 0.4 }],
  ['boss_mother_death', 'Nereth, the Flood Warden dies: gurgling wail and collapsing splash', (s) => {
    const o = s.buf(5.0);
    s.add(o, roar(s, { dur: 2.8, f0: 64, vowel: ['a', 'u'] }), 0, 0.8);
    s.add(o, screech(s, { dur: 1.8, f0: 350, fpeak: 450, f1: 150, vowel: 'a', shift: 1.0, drive: 2 }), 0.2, 0.4);
    s.add(o, gurgle(s, { dur: 2.5, f: 55 }), 0.8, 0.6);
    s.add(o, splash(s, { dur: 2.0, size: 2.2, bubblesN: 30 }), 2.4, 1);
    s.add(o, boom(s, { f0: 70, f1: 30, dur: 2.0, t60: 1.6 }), 2.4, 0.6);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -11, range: 5 }],

  // ================================================================ Varkhul, the Ash King
  ['boss_varkhul_roar', 'Ystra roar: deep demonic bellow wreathed in fire', (s) => {
    const o = s.buf(2.8);
    s.add(o, roar(s, { dur: 2.5, f0: 52, vowel: ['a', 'o'], shift: 0.7 }), 0, 1);
    s.add(o, DEMON(s, { dur: 2.4, f0: 38, fpeak: 46, f1: 34, att: 0.15 }), 0, 0.5);
    s.add(o, fire(s, { dur: 2.4, att: 0.2, t60: 1.8, crack: 0.5 }), 0.1, 0.5);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }, { lufs: -11, range: 5 }],
  ['boss_varkhul_cleave', 'Ystra great cleaver sweep (cone)', (s) => {
    const o = s.buf(1.5);
    s.add(o, whoosh(s, { dur: 0.8, f0: 150, f1: 1400, q: 1.2, at: 0.6 }), 0, 1);
    s.add(o, whoosh(s, { dur: 0.8, f0: 80, f1: 300, q: 0.8, at: 0.6, color: 'brown' }), 0, 0.8);
    s.add(o, metal(s, { f: 420, dur: 1.0, t60: 0.8, n: 7 }), 0.5, 0.4);
    s.add(o, thump(s, { f0: 140, f1: 34, dur: 0.8, t60: 0.5, click: 0.5, drive: 2.2 }), 0.5, 0.9);
    return o;
  }],
  ['boss_varkhul_breath_start', 'Ystra inhales and ignites his fire breath', (s) => {
    const o = s.buf(1.2);
    const inh = s.noise(0.8, 'pink'); s.bp(inh, [[0, 400], [0.8, 1600, 'e']], 1.2); s.mul(inh, s.swell(0.8, 0.95, 2, 0.05));
    s.add(o, inh, 0, 0.7);
    s.add(o, fire(s, { dur: 0.6, att: 0.02, t60: 0.5, crack: 0.5, roar: 0.8 }), 0.75, 1);
    return o;
  }],
  ['boss_varkhul_breath_loop', 'Ystra fire breath sustained roar (loop)', (s) => {
    const dur = 2.8, o = fire(s, { dur, att: 0.01, t60: 99, crack: 0.6, roar: 1.0, f0: 900, f1: 1100 });
    s.mul(o, s.randomWalk(dur, 5, 0.75, 1, 0.1));
    s.add(o, DEMON(s, { dur, f0: 50, f1: 48, att: 0.01, vowel: 'a' }), 0, 0.25);
    return o;
  }, { lufs: -18 }],
  ['boss_varkhul_meteor_call', 'Ystra calls meteors: dark chant and sky rumble', (s) => {
    const o = s.buf(2.0);
    s.add(o, DEMON(s, { dur: 1.4, f0: 60, fpeak: 75, f1: 55, vowel: ['o', 'a'] }), 0, 0.6);
    s.add(o, rumble(s, { dur: 2.0, f: 120, t60: 1.8, att: 0.5 }), 0, 0.8);
    s.add(o, riser(s, { dur: 1.6, f0: 150, f1: 900 }), 0.2, 0.3);
    return o;
  }],
  ['boss_varkhul_meteor_impact', 'Ystra meteor impact', (s) => explosion(s, { dur: 1.6, size: 1.1, debris: 0.5, fire: 0.6 }), { cap: 4, interval: 0.06, lufs: -12 }],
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
  ['boss_varkhul_flame_wave', 'Ystra flame wave: expanding ring of fire', (s) => {
    const o = s.buf(1.6);
    s.add(o, fire(s, { dur: 1.5, att: 0.05, t60: 1.0, crack: 0.6, roar: 0.9, f1: 2600 }), 0, 1);
    s.add(o, whoosh(s, { dur: 1.2, f0: 200, f1: 1200, f2: 300, q: 0.8, at: 0.2 }), 0, 0.6);
    return o;
  }, { cap: 3, interval: 0.1 }],
  ['boss_varkhul_leap', 'Ystra leaps toward the hero', (s) => {
    const o = s.buf(1.1);
    s.add(o, DEMON(s, { dur: 0.6, f0: 65, fpeak: 80, f1: 60 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 1.0, f0: 120, f1: 1000, q: 1, at: 0.6, color: 'pink' }), 0, 1);
    return o;
  }],
  ['boss_varkhul_land', 'Ystra lands: crushing impact', (s) => {
    const o = s.buf(1.8);
    s.add(o, thump(s, { f0: 130, f1: 30, dur: 1.2, t60: 0.8, click: 0.8, drive: 2.5 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.7, count: 22, rumbleAmt: 0.8 }), 0, 0.8);
    s.add(o, fire(s, { dur: 1.0, att: 0.02, t60: 0.6, crack: 0.4 }), 0, 0.4);
    return o;
  }, { lufs: -11 }],
  ['boss_varkhul_summon', 'Ystra summons cinder imps: fiery portal swirl and screeches', (s) => {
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
  ['boss_varkhul_step', 'Ystra footstep: quake and lava hiss', (s) => {
    const o = thud(s, { dur: 0.6, f: 38, cloth: 0 });
    return s.add(o, hiss(s, { dur: 0.5, f: 3000, att: 0.02, t60: 0.3 }), 0.02, 0.25);
  }, { vars: 2, lufs: -19, interval: 0.2 }],
  ['boss_varkhul_hurt', 'Ystra hurt snarl', (s) => DEMON(s, { dur: 0.7, f0: 70, fpeak: 85, f1: 60 }), { vars: 2, interval: 0.4 }],
  ['boss_varkhul_enrage', 'Ystra enrages (phase 3): roar and flare', (s) => {
    const o = s.buf(2.4);
    s.add(o, roar(s, { dur: 2.0, f0: 56, vowel: ['a', 'a'] }), 0, 1);
    s.add(o, explosion(s, { dur: 1.6, size: 0.8, debris: 0.2, fire: 0.9 }), 0.3, 0.5);
    return o;
  }, { lufs: -11, range: 5 }],
  ['boss_varkhul_death', 'Ystra dies: final roar, fiery explosion, the throne collapses', (s) => {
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
