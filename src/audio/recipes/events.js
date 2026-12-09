// Emberwild audio recipes — kill streak tiers, music stingers, rift events.
import {
  thump, burst, crack, whoosh, riser, metal, bell, crumble, rumble, shimmer, chime, swirl, darkSwell, whisper,
  choir, chord, tone, roar, boom, taiko, fire, hz,
} from '../instruments.js';

/** Timpani-ish roll (crescendo). */
function roll(s, dur = 1.5, f = 65) {
  const o = s.buf(dur + 0.6);
  const n = Math.round(dur * 16);
  for (let i = 0; i < n; i++) s.add(o, taiko(s, { f: f * s.j(0.01), dur: 0.6, slap: 0.1, t60: 0.5 }), i / 16 + s.r(0, 0.008), 0.15 + 0.85 * Math.pow(i / n, 1.5));
  return o;
}

export default [
  // ------------------------------------------------------------------ kill streaks
  ['killstreak_1', 'Kill streak tier 1 (10+ kills): drum hit and steel ring', (s) => {
    const o = s.buf(1.4);
    s.add(o, taiko(s, { f: 70, dur: 1.2 }), 0, 1);
    s.add(o, metal(s, { f: 1500, dur: 1.0, t60: 0.8, n: 5 }), 0, 0.3);
    s.add(o, chord(s, { notes: [hz(50), hz(57)], dur: 0.8, timbre: 'brass', att: 0.01, rel: 0.4, cutoff: 1800, drive: 1.5 }), 0, 0.5);
    return o;
  }],
  ['killstreak_2', 'Kill streak tier 2 (25+): double drum and brass stab', (s) => {
    const o = s.buf(1.6);
    s.add(o, taiko(s, { f: 75, dur: 1.0 }), 0, 0.8);
    s.add(o, taiko(s, { f: 62, dur: 1.2 }), 0.16, 1);
    s.add(o, chord(s, { notes: [hz(45), hz(52), hz(57), hz(60)], dur: 1.1, timbre: 'brass', att: 0.01, rel: 0.5, cutoff: 2200, drive: 1.8 }), 0.16, 0.7);
    return o;
  }],
  ['killstreak_3', 'Kill streak tier 3 (50+): drum roll, brass chord and choir', (s) => {
    const o = s.buf(2.4);
    s.add(o, roll(s, 0.6, 70), 0, 0.7);
    s.add(o, taiko(s, { f: 58, dur: 1.4 }), 0.6, 1);
    s.add(o, chord(s, { notes: [hz(45), hz(52), hz(57), hz(60)], dur: 1.6, timbre: 'brass', att: 0.01, rel: 0.8, cutoff: 2500, drive: 2 }), 0.6, 0.7);
    s.add(o, choir(s, { notes: [hz(57), hz(60), hz(64)], dur: 1.6, vowel: 'a', att: 0.05, rel: 0.8 }), 0.6, 0.6);
    return o;
  }, { lufs: -15 }],
  ['killstreak_4', 'Kill streak tier 4 (100+ MASSACRE): boom, brass, choir and bell', (s) => {
    const o = s.buf(3.0);
    s.add(o, roll(s, 0.8, 66), 0, 0.7);
    s.add(o, boom(s, { f0: 90, f1: 32, dur: 2.0, t60: 1.5 }), 0.8, 1);
    s.add(o, chord(s, { notes: [hz(41), hz(48), hz(53), hz(57), hz(60)], dur: 2.0, timbre: 'brass', att: 0.01, rel: 1.0, cutoff: 2800, drive: 2 }), 0.8, 0.7);
    s.add(o, choir(s, { notes: [hz(53), hz(57), hz(60), hz(65)], dur: 2.0, vowel: 'a', att: 0.05, rel: 1.0 }), 0.8, 0.7);
    s.add(o, bell(s, { f: hz(65), dur: 2.0, t60: 1.6 }), 0.8, 0.4);
    return s.reverb(o, { room: 0.8, wet: 0.25 });
  }, { lufs: -14 }],

  // ------------------------------------------------------------------ stingers (music bus)
  ['stinger_boss_intro', 'Boss intro: riser into drum hits, brass swell, choir and gong', (s) => {
    const o = s.buf(6.0);
    s.add(o, riser(s, { dur: 1.4, f0: 100, f1: 1200 }), 0, 0.5);
    s.add(o, boom(s, { f0: 85, f1: 30, dur: 2.5, t60: 2.0 }), 1.4, 1);
    for (const [t, f] of [[1.4, 60], [1.85, 68], [2.1, 60]]) s.add(o, taiko(s, { f, dur: 1.4 }), t, 0.8);
    s.add(o, chord(s, { notes: [hz(38), hz(45), hz(50), hz(53)], dur: 4.0, timbre: 'brass', att: 0.4, rel: 1.5, cutoff: 2200, drive: 2 }), 1.4, 0.7);
    s.add(o, choir(s, { notes: [hz(50), hz(53), hz(57), hz(62)], dur: 4.0, vowel: 'a', att: 0.6, rel: 1.6 }), 1.6, 0.7);
    s.add(o, metal(s, { f: 95, dur: 4.0, t60: 3.5, n: 9, bright: 0.8, lowCut: 60 }), 1.4, 0.5);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }, { lazy: true }],
  ['stinger_boss_defeated', 'Boss defeated: bell, resolving major choir, timpani roll and boom', (s) => {
    const o = s.buf(7.0);
    s.add(o, roll(s, 1.2, 62), 0, 0.6);
    s.add(o, boom(s, { f0: 80, f1: 32, dur: 2.5, t60: 2.0 }), 1.2, 0.9);
    s.add(o, bell(s, { f: hz(62), dur: 5.0, t60: 4.0, minor: false }), 1.2, 0.6);
    s.add(o, choir(s, { notes: [hz(50), hz(57), hz(62), hz(65)], dur: 1.6, vowel: 'a', att: 0.3, rel: 0.6 }), 1.2, 0.6);
    s.add(o, choir(s, { notes: [hz(50), hz(57), hz(62), hz(66), hz(69)], dur: 3.8, vowel: 'a', att: 0.5, rel: 2.0 }), 2.5, 0.8);
    s.add(o, chord(s, { notes: [hz(38), hz(45), hz(50), hz(54)], dur: 3.8, timbre: 'brass', att: 0.5, rel: 2.0, cutoff: 1600 }), 2.5, 0.4);
    s.add(o, shimmer(s, { dur: 3.0, count: 40, fmin: 3000, fmax: 9000, rise: true }), 2.5, 0.25);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }, { lazy: true }],
  ['stinger_death', 'Player death: low descending brass, minor choir and a dark boom', (s) => {
    const o = s.buf(5.0);
    s.add(o, boom(s, { f0: 70, f1: 28, dur: 3.0, t60: 2.4 }), 0, 0.9);
    const br = chord(s, { notes: [hz(38), hz(45), hz(49)], dur: 3.6, timbre: 'brass', att: 0.1, rel: 2.0, cutoff: 1200, drive: 1.5 });
    s.add(o, br, 0, 0.6);
    s.add(o, choir(s, { notes: [hz(50), hz(53), hz(57)], dur: 3.8, vowel: 'o', att: 0.6, rel: 2.0 }), 0.3, 0.7);
    s.add(o, tone(s, { dur: 3.0, f0: hz(62), f1: hz(50), type: 'tri', att: 0.5, t60: 2.0, hold: 0.8 }), 0.5, 0.25);
    return s.reverb(o, { room: 0.9, wet: 0.35 });
  }],
  ['stinger_area', 'New area discovered: choir swell and distant bell', (s) => {
    const o = s.buf(4.5);
    s.add(o, choir(s, { notes: [hz(50), hz(57), hz(62), hz(64)], dur: 3.5, vowel: 'o', att: 1.0, rel: 1.5 }), 0, 0.8);
    s.add(o, bell(s, { f: hz(62), dur: 3.5, t60: 3.0, bright: 0.5 }), 0.8, 0.4);
    s.add(o, shimmer(s, { dur: 2.0, count: 16, fmin: 2500, fmax: 6000 }), 0.8, 0.2);
    return s.reverb(o, { room: 0.88, wet: 0.35 });
  }, { lufs: -17 }],
  ['stinger_quest', 'Main quest complete: solemn brass fanfare with chimes', (s) => {
    const o = s.buf(3.4);
    s.add(o, taiko(s, { f: 62, dur: 1.2 }), 0, 0.8);
    s.add(o, chord(s, { notes: [hz(45), hz(52), hz(57)], dur: 0.7, timbre: 'brass', att: 0.02, rel: 0.3, cutoff: 2000, drive: 1.3 }), 0, 0.6);
    s.add(o, chord(s, { notes: [hz(48), hz(55), hz(60), hz(64)], dur: 2.4, timbre: 'brass', att: 0.04, rel: 1.4, cutoff: 2400, drive: 1.3 }), 0.6, 0.7);
    s.add(o, chime(s, { notes: [hz(72), hz(76), hz(79), hz(84)], gap: 0.1, dur: 2.2, t60: 1.6, bright: 0.5 }), 0.6, 0.4);
    return s.reverb(o, { room: 0.82, wet: 0.28 });
  }, { lufs: -15 }],
  ['stinger_difficulty', 'New difficulty unlocked: dark brass and tolling bell', (s) => {
    const o = s.buf(4.0);
    s.add(o, chord(s, { notes: [hz(36), hz(43), hz(48), hz(51)], dur: 3.0, timbre: 'brass', att: 0.2, rel: 1.5, cutoff: 1500, drive: 2 }), 0, 0.7);
    s.add(o, bell(s, { f: hz(48), dur: 3.5, t60: 3.0 }), 0.1, 0.6);
    s.add(o, boom(s, { f0: 75, f1: 30, dur: 2.0, t60: 1.6 }), 0, 0.6);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }, { lufs: -15 }],

  // ------------------------------------------------------------------ rifts
  ['rift_open', 'Rift opens: warped tearing swell, alien tones and a boom', (s) => {
    const o = s.buf(3.6);
    const sw = riser(s, { dur: 1.6, f0: 80, f1: 900 }); s.ring(sw, 47, 0.5);
    s.add(o, sw, 0, 0.7);
    s.add(o, s.reverse(whisper(s, { dur: 1.6, vowels: ['a', 'i'] })), 0, 0.5);
    s.add(o, boom(s, { f0: 90, f1: 30, dur: 2.0, t60: 1.6 }), 1.6, 1);
    const t = swirl(s, { dur: 2.0, f0: 330, f1: 230, vib: 3, noiseAmt: 0.4 }); s.ring(t, 7.5, 0.6);
    s.add(o, t, 1.6, 0.6);
    return s.reverb(o, { room: 0.88, wet: 0.35 });
  }],
  ['rift_guardian', 'Rift guardian arrives: warped roar, boom and discordant brass', (s) => {
    const o = s.buf(3.8);
    s.add(o, chord(s, { notes: [hz(37), hz(38), hz(44), hz(49)], dur: 3.0, timbre: 'brass', att: 0.2, rel: 1.2, cutoff: 1600, drive: 2.5 }), 0, 0.7);
    s.add(o, boom(s, { f0: 85, f1: 28, dur: 2.5, t60: 2.0 }), 0, 1);
    const r = roar(s, { dur: 2.4, f0: 55 }); s.ring(r, 29, 0.35);
    s.add(o, r, 0.3, 0.7);
    return s.reverb(o, { room: 0.88, wet: 0.3 });
  }],
  ['rift_complete', 'Rift complete: triumphant bell, choir and shimmer', (s) => {
    const o = s.buf(4.5);
    s.add(o, bell(s, { f: hz(64), dur: 3.5, t60: 3.0, minor: false }), 0, 0.7);
    s.add(o, choir(s, { notes: [hz(52), hz(59), hz(64), hz(68), hz(71)], dur: 3.4, vowel: 'a', att: 0.3, rel: 1.6 }), 0, 0.8);
    s.add(o, boom(s, { f0: 80, f1: 34, dur: 1.6, t60: 1.2 }), 0, 0.6);
    s.add(o, shimmer(s, { dur: 3.0, count: 50, fmin: 3000, fmax: 10000, rise: true }), 0.1, 0.35);
    return s.reverb(o, { room: 0.85, wet: 0.3 });
  }],
  ['rift_failed', 'Rift timer expired: descending warp and dull boom', (s) => {
    const o = s.buf(3.0);
    const d = tone(s, { dur: 2.2, f0: 600, f1: 60, type: 'saw', att: 0.05, t60: 1.6, hold: 0.5 }); s.lp(d, 1500);
    s.add(o, d, 0, 0.4);
    s.add(o, whoosh(s, { dur: 1.6, f0: 2500, f1: 200, q: 1, at: 0.1 }), 0, 0.5);
    s.add(o, boom(s, { f0: 60, f1: 30, dur: 2.0, t60: 1.6 }), 0.9, 0.8);
    return o;
  }],
  ['rift_milestone', 'Rift progress milestone (25/50/75%): warped chime', (s) => {
    const o = chime(s, { notes: [hz(69), hz(76)], gap: 0.08, dur: 1.2, t60: 0.9 });
    s.ring(o, 5, 0.3);
    return s.add(o, whoosh(s, { dur: 0.6, f0: 500, f1: 2500, q: 1.5, at: 0.6 }), 0, 0.4);
  }, { lufs: -19 }],
];
