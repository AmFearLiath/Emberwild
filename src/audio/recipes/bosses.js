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

function wetSlam(s, dur = 1.0) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: 150, f1: 38, dur: Math.min(dur, 0.7), t60: 0.4, click: 0.6, drive: 2 }), 0, 1);
  s.add(o, splash(s, { dur, size: 1.6, bubblesN: 10 }), 0, 0.8);
  s.add(o, squelch(s, { dur: 0.35, f0: 1000, f1: 200 }), 0, 0.5);
  return o;
}

const DEMON = (s, o) => growl(s, Object.assign({ f0: 55, vowel: ['a', 'o'], rough: 0.8, roughRate: 30, breath: 0.4, sub: 0.6, shift: 0.7, drive: 3, lp: 3500 }, o));

export default [
  // ================================================================ The Bell Warden
  ['boss_bellWarden_roar', 'Bell Warden roar: hollow undead bellow through rusted iron', (s) => {
    const o = roar(s, { dur: 2.2, f0: 62, helmet: 140, vowel: ['o', 'a'] });
    return s.reverb(s.pad(o, 0.6), { room: 0.85, wet: 0.3 });
  }],
  ['boss_bellWarden_toll', 'Bell Warden TOLL: huge cracked bell; the stun ring expands', (s) => {
    const o = s.buf(4.6);
    s.add(o, crackedBell(s, { f: 98, dur: 4.6 }), 0, 1);
    s.add(o, boom(s, { f0: 70, f1: 40, dur: 2.0, t60: 1.2 }), 0, 0.35);
    s.add(o, whoosh(s, { dur: 1.2, f0: 300, f1: 1500, f2: 300, q: 0.7, at: 0.25 }), 0.05, 0.4);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -11, range: 4 }],
  ['boss_bellWarden_slam', 'Bell Warden mallet slam (circle)', (s) => {
    const o = s.buf(1.6);
    s.add(o, thump(s, { f0: 140, f1: 32, dur: 1.0, t60: 0.6, click: 0.7, drive: 2.5 }), 0, 1);
    s.add(o, wood(s, { f: 160, dur: 0.4, t60: 0.15 }), 0, 0.5);
    s.add(o, crumble(s, { dur: 1.5, count: 20, rumbleAmt: 0.7 }), 0.02, 0.7);
    return o;
  }],
  ['boss_bellWarden_sweep', 'Bell Warden chain sweep: heavy chain whoosh (wide cone)', (s) => {
    const o = s.buf(1.2);
    s.add(o, whoosh(s, { dur: 1.0, f0: 150, f1: 1200, q: 1, at: 0.55, color: 'pink' }), 0, 1);
    s.add(o, chain(s, { dur: 1.1, count: 34 }), 0, 0.7);
    return o;
  }],
  ['boss_bellWarden_summon', 'Bell Warden summons ghouls: rumble and distant shrieks', (s) => {
    const o = s.buf(2.0);
    s.add(o, rumble(s, { dur: 1.9, f: 90, t60: 1.6, att: 0.3 }), 0, 0.8);
    s.add(o, bell(s, { f: 196, dur: 1.8, t60: 1.4, strike: 0.2 }), 0, 0.3);
    for (let i = 0; i < 5; i++) s.add(o, growl(s, { dur: 0.6, f0: s.r(200, 260), fpeak: 380, f1: 220, vowel: 'a', rough: 0.7, breath: 0.6, shift: 1.25, drive: 3 }), 0.3 + s.r(0, 1.0), 0.25);
    return o;
  }],
  ['boss_bellWarden_bell_drop', 'Phase 2: the bell crashes to the floor', (s) => {
    const o = s.buf(4.0);
    s.add(o, crackedBell(s, { f: 92, dur: 3.8, t60: 2.6, strike: 1 }), 0, 0.9);
    s.add(o, metal(s, { f: 260, dur: 1.5, t60: 1.0, n: 9 }), 0, 0.6);
    s.add(o, thump(s, { f0: 120, f1: 30, dur: 1.2, t60: 0.8, click: 0.8, drive: 2.5 }), 0, 1);
    s.add(o, crumble(s, { dur: 2.0, count: 26, rumbleAmt: 0.8 }), 0, 0.7);
    return s.reverb(o, { room: 0.88, wet: 0.25 });
  }, { lufs: -11, range: 4 }],
  ['boss_bellWarden_bell_swing', 'Phase 2: bell swung in a sweeping arc, humming', (s) => {
    const o = s.buf(1.6);
    s.add(o, whoosh(s, { dur: 1.4, f0: 120, f1: 700, q: 0.9, at: 0.55, color: 'brown' }), 0, 1);
    const hum = bell(s, { f: 98, dur: 1.6, t60: 1.5, strike: 0 });
    s.add(o, s.mul(hum, s.swell(1.6, 0.55, 1.5, 0.6)), 0, 0.5);
    s.add(o, chain(s, { dur: 1.2, count: 20 }), 0, 0.3);
    return o;
  }],
  ['boss_bellWarden_debris', 'Phase 2: debris falls from the tower roof', (s) => {
    const o = s.buf(1.4);
    s.add(o, tone(s, { dur: 0.5, f0: 1400, f1: 700, att: 0.3, t60: 1, hold: 0.1 }), 0, 0.15);
    s.add(o, crumble(s, { dur: 1.0, count: 14, f: 300, rumbleAmt: 0.3 }), 0.4, 0.9);
    s.add(o, thump(s, { f0: 140, f1: 50, dur: 0.4, t60: 0.25, click: 0.5 }), 0.4, 0.8);
    return o;
  }, { cap: 4, interval: 0.08, lufs: -15 }],
  ['boss_bellWarden_step', 'Bell Warden footstep with chain clink', (s) => {
    const o = thud(s, { dur: 0.5, f: 42, cloth: 0 });
    return s.add(o, chain(s, { dur: 0.4, count: 6 }), 0.02, 0.4);
  }, { vars: 2, lufs: -20, interval: 0.2 }],
  ['boss_bellWarden_chain_loop', 'Bell chain dragging across stone (loop)', (s) => {
    const o = chain(s, { dur: 2.3, count: 40 });
    const sc = s.noise(2.3, 'pink'); s.bp(sc, 700, 0.8); s.mul(sc, s.randomWalk(2.3, 6, 0.4, 1, 0.08));
    return s.add(o, sc, 0, 0.5);
  }, { lufs: -24 }],
  ['boss_bellWarden_hurt', 'Bell Warden hurt groan', (s) => growl(s, { dur: 0.6, f0: 70, f1: 60, vowel: 'o', rough: 0.6, sub: 0.5, shift: 0.75, helmet: 140, drive: 2.5 }), { vars: 2, interval: 0.4 }],
  ['boss_bellWarden_death', 'Bell Warden dies: dying bellow, final broken toll, tower rubble', (s) => {
    const o = s.buf(5.0);
    s.add(o, roar(s, { dur: 2.4, f0: 66, helmet: 140 }), 0, 0.8);
    s.add(o, crackedBell(s, { f: 88, dur: 3.6, t60: 2.4, strike: 1 }), 1.3, 0.8);
    s.add(o, crumble(s, { dur: 2.5, count: 28, rumbleAmt: 0.9 }), 1.4, 0.8);
    s.add(o, thud(s, { dur: 0.8, f: 40 }), 1.4, 1);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -11, range: 5 }],

  // ================================================================ Mother of the Drowned
  ['boss_mother_rise', 'Mother of the Drowned rises from the cistern: surge and gurgling roar', (s) => {
    const o = s.buf(3.6);
    const surge = s.noise(3.2, 'pink'); s.lp(surge, [[0, 300], [1.5, 2500, 'e'], [3.2, 400, 'e']]); s.mul(surge, s.env(3.2, [[0, 0], [1.2, 1], [3.2, 0]]));
    s.add(o, surge, 0, 0.9);
    s.add(o, bubbles(s, { dur: 3.0, count: 50, fmin: 100, fmax: 600, t60: 0.1 }), 0, 0.5);
    s.add(o, roar(s, { dur: 2.0, f0: 58, vowel: ['o', 'u'] }), 1.3, 0.8);
    s.add(o, gurgle(s, { dur: 2.0, f: 60 }), 1.3, 0.5);
    return s.reverb(o, { room: 0.9, wet: 0.35 });
  }, { lufs: -12, range: 5 }],
  ['boss_mother_roar', 'Mother of the Drowned wet bellow', (s) => {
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
  ['boss_mother_death', 'Mother of the Drowned dies: gurgling wail and collapsing splash', (s) => {
    const o = s.buf(5.0);
    s.add(o, roar(s, { dur: 2.8, f0: 64, vowel: ['a', 'u'] }), 0, 0.8);
    s.add(o, screech(s, { dur: 1.8, f0: 350, fpeak: 450, f1: 150, vowel: 'a', shift: 1.0, drive: 2 }), 0.2, 0.4);
    s.add(o, gurgle(s, { dur: 2.5, f: 55 }), 0.8, 0.6);
    s.add(o, splash(s, { dur: 2.0, size: 2.2, bubblesN: 30 }), 2.4, 1);
    s.add(o, boom(s, { f0: 70, f1: 30, dur: 2.0, t60: 1.6 }), 2.4, 0.6);
    return s.reverb(o, { room: 0.9, wet: 0.3 });
  }, { lufs: -11, range: 5 }],

  // ================================================================ Varkhul, the Ash King
  ['boss_varkhul_roar', 'Varkhul roar: deep demonic bellow wreathed in fire', (s) => {
    const o = s.buf(2.8);
    s.add(o, roar(s, { dur: 2.5, f0: 52, vowel: ['a', 'o'], shift: 0.7 }), 0, 1);
    s.add(o, DEMON(s, { dur: 2.4, f0: 38, fpeak: 46, f1: 34, att: 0.15 }), 0, 0.5);
    s.add(o, fire(s, { dur: 2.4, att: 0.2, t60: 1.8, crack: 0.5 }), 0.1, 0.5);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }, { lufs: -11, range: 5 }],
  ['boss_varkhul_cleave', 'Varkhul great cleaver sweep (cone)', (s) => {
    const o = s.buf(1.5);
    s.add(o, whoosh(s, { dur: 0.8, f0: 150, f1: 1400, q: 1.2, at: 0.6 }), 0, 1);
    s.add(o, whoosh(s, { dur: 0.8, f0: 80, f1: 300, q: 0.8, at: 0.6, color: 'brown' }), 0, 0.8);
    s.add(o, metal(s, { f: 420, dur: 1.0, t60: 0.8, n: 7 }), 0.5, 0.4);
    s.add(o, thump(s, { f0: 140, f1: 34, dur: 0.8, t60: 0.5, click: 0.5, drive: 2.2 }), 0.5, 0.9);
    return o;
  }],
  ['boss_varkhul_breath_start', 'Varkhul inhales and ignites his fire breath', (s) => {
    const o = s.buf(1.2);
    const inh = s.noise(0.8, 'pink'); s.bp(inh, [[0, 400], [0.8, 1600, 'e']], 1.2); s.mul(inh, s.swell(0.8, 0.95, 2, 0.05));
    s.add(o, inh, 0, 0.7);
    s.add(o, fire(s, { dur: 0.6, att: 0.02, t60: 0.5, crack: 0.5, roar: 0.8 }), 0.75, 1);
    return o;
  }],
  ['boss_varkhul_breath_loop', 'Varkhul fire breath sustained roar (loop)', (s) => {
    const dur = 2.8, o = fire(s, { dur, att: 0.01, t60: 99, crack: 0.6, roar: 1.0, f0: 900, f1: 1100 });
    s.mul(o, s.randomWalk(dur, 5, 0.75, 1, 0.1));
    s.add(o, DEMON(s, { dur, f0: 50, f1: 48, att: 0.01, vowel: 'a' }), 0, 0.25);
    return o;
  }, { lufs: -18 }],
  ['boss_varkhul_meteor_call', 'Varkhul calls meteors: dark chant and sky rumble', (s) => {
    const o = s.buf(2.0);
    s.add(o, DEMON(s, { dur: 1.4, f0: 60, fpeak: 75, f1: 55, vowel: ['o', 'a'] }), 0, 0.6);
    s.add(o, rumble(s, { dur: 2.0, f: 120, t60: 1.8, att: 0.5 }), 0, 0.8);
    s.add(o, riser(s, { dur: 1.6, f0: 150, f1: 900 }), 0.2, 0.3);
    return o;
  }],
  ['boss_varkhul_meteor_impact', 'Varkhul meteor impact', (s) => explosion(s, { dur: 1.6, size: 1.1, debris: 0.5, fire: 0.6 }), { cap: 4, interval: 0.06, lufs: -12 }],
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
  ['boss_varkhul_flame_wave', 'Varkhul flame wave: expanding ring of fire', (s) => {
    const o = s.buf(1.6);
    s.add(o, fire(s, { dur: 1.5, att: 0.05, t60: 1.0, crack: 0.6, roar: 0.9, f1: 2600 }), 0, 1);
    s.add(o, whoosh(s, { dur: 1.2, f0: 200, f1: 1200, f2: 300, q: 0.8, at: 0.2 }), 0, 0.6);
    return o;
  }, { cap: 3, interval: 0.1 }],
  ['boss_varkhul_leap', 'Varkhul leaps toward the hero', (s) => {
    const o = s.buf(1.1);
    s.add(o, DEMON(s, { dur: 0.6, f0: 65, fpeak: 80, f1: 60 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 1.0, f0: 120, f1: 1000, q: 1, at: 0.6, color: 'pink' }), 0, 1);
    return o;
  }],
  ['boss_varkhul_land', 'Varkhul lands: crushing impact', (s) => {
    const o = s.buf(1.8);
    s.add(o, thump(s, { f0: 130, f1: 30, dur: 1.2, t60: 0.8, click: 0.8, drive: 2.5 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.7, count: 22, rumbleAmt: 0.8 }), 0, 0.8);
    s.add(o, fire(s, { dur: 1.0, att: 0.02, t60: 0.6, crack: 0.4 }), 0, 0.4);
    return o;
  }, { lufs: -11 }],
  ['boss_varkhul_summon', 'Varkhul summons cinder imps: fiery portal swirl and screeches', (s) => {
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
  ['boss_varkhul_storm_loop', 'Phase 3 ash storm: howling dark wind (loop)', (s) => {
    const dur = 3.3, o = s.noise(dur, 'pink');
    s.bp(o, s.randomWalk(dur, 1.5, 300, 1400, 0.4), 0.9);
    s.mul(o, s.randomWalk(dur, 2, 0.5, 1, 0.3));
    const lo = rumble(s, { dur, f: 90, t60: 99, att: 0.01 });
    return s.add(o, lo, 0, 0.6);
  }, { lufs: -22 }],
  ['boss_varkhul_step', 'Varkhul footstep: quake and lava hiss', (s) => {
    const o = thud(s, { dur: 0.6, f: 38, cloth: 0 });
    return s.add(o, hiss(s, { dur: 0.5, f: 3000, att: 0.02, t60: 0.3 }), 0.02, 0.25);
  }, { vars: 2, lufs: -19, interval: 0.2 }],
  ['boss_varkhul_hurt', 'Varkhul hurt snarl', (s) => DEMON(s, { dur: 0.7, f0: 70, fpeak: 85, f1: 60 }), { vars: 2, interval: 0.4 }],
  ['boss_varkhul_enrage', 'Varkhul enrages (phase 3): roar and flare', (s) => {
    const o = s.buf(2.4);
    s.add(o, roar(s, { dur: 2.0, f0: 56, vowel: ['a', 'a'] }), 0, 1);
    s.add(o, explosion(s, { dur: 1.6, size: 0.8, debris: 0.2, fire: 0.9 }), 0.3, 0.5);
    return o;
  }, { lufs: -11, range: 5 }],
  ['boss_varkhul_death', 'Varkhul dies: final roar, fiery explosion, the throne collapses', (s) => {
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
];
