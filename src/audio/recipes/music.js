// Emberwild audio recipes — pre-rendered music instruments (mus_*) used by the procedural music engine,
// and ambience one-shots (amb_*) scheduled by the ambience engine. Pitched mus_* notes are rendered at a
// reference pitch (noted in the id) and transposed at runtime via playbackRate.
import {
  thump, burst, crack, whoosh, riser, metal, bell, wood, boneRattle, chain, rumble, crackle, fire, bubbles, hiss,
  shimmer, fm, choir, chord, whisper, growl, roar, caw, heartbeat, taiko, boom, hz,
} from '../instruments.js';

const distant = (s, x, lp = 1800, wet = 0.5) => { s.lp(x, lp); return s.reverb(s.pad(x, 1.2), { room: 0.88, wet, dry: 0.5 }); };

export default [
  // ------------------------------------------------------------------ percussion
  ['mus_taiko_low', 'Music: big low taiko drum', (s) => taiko(s, { f: 58 * s.j(0.01), dur: 1.4, slap: 0.35, t60: 0.8 }), { vars: 3 }],
  ['mus_taiko_mid', 'Music: mid taiko drum', (s) => taiko(s, { f: 92 * s.j(0.01), dur: 1.0, slap: 0.45, t60: 0.55 }), { vars: 3 }],
  ['mus_tom_hi', 'Music: high tom', (s) => taiko(s, { f: 150 * s.j(0.01), dur: 0.6, slap: 0.6, t60: 0.3, bright: 1.6 }), { vars: 3 }],
  ['mus_rim', 'Music: wooden rim clack', (s) => wood(s, { f: 1050 * s.j(0.02), dur: 0.15, t60: 0.04, crackAmt: 0.6, n: 3 }), { vars: 3, lufs: -17 }],
  ['mus_frame', 'Music: soft frame drum', (s) => {
    const o = thump(s, { f0: 180, f1: 110, dur: 0.4, t60: 0.2, click: 0.1 });
    return s.add(o, burst(s, { dur: 0.15, color: 'pink', bp: 600, q: 0.8, t60: 0.05 }), 0, 0.6);
  }, { vars: 3 }],
  ['mus_anvil', 'Music: forge anvil hit (Hollow percussion)', (s) => metal(s, { f: 1250 * s.j(0.01), dur: 0.7, t60: 0.5, n: 6, ratios: [1, 2.76, 5.40, 8.93, 13.3, 17.1], bright: 0.5 }), { vars: 2 }],
  ['mus_rattle', 'Music: bone rattle shaker', (s) => boneRattle(s, { dur: 0.3, count: 8, f: 1500 }), { vars: 3 }],
  ['mus_heartbeat', 'Music: heartbeat pulse (lub-dub)', (s) => heartbeat(s, { f: 50 }), { vars: 2 }],
  ['mus_boom', 'Music: deep cinematic boom', (s) => boom(s, { f0: 80, f1: 30, dur: 2.5, t60: 2.0 }), { vars: 1 }],
  ['mus_timp_roll', 'Music: timpani-like crescendo roll (2 s)', (s) => {
    const o = s.buf(2.6);
    for (let i = 0; i < 32; i++) s.add(o, taiko(s, { f: 65 * s.j(0.01), dur: 0.6, slap: 0.1, t60: 0.5 }), i / 16 + s.r(0, 0.008), 0.1 + 0.9 * Math.pow(i / 32, 1.6));
    return o;
  }, { vars: 1, lazy: true }],
  ['mus_gong', 'Music: dark gong', (s) => {
    const o = metal(s, { f: 82, dur: 5.0, t60: 4.5, n: 10, bright: 0.85, lowCut: 50, excite: 0.02 });
    return s.mul(o, s.env(5.0, [[0, 0.4], [0.4, 1], [5, 1]]));
  }, { vars: 1, lazy: true }],
  ['mus_bell_toll', 'Music: low tower bell (Bell tower theme)', (s) => bell(s, { f: hz(45), dur: 4.0, t60: 3.4, bright: 0.6, strike: 0.3 }), { vars: 1 }],
  ['mus_reverse_swell', 'Music: reverse swell for transitions (2 s)', (s) => {
    const o = riser(s, { dur: 2.0, f0: 120, f1: 900, tone: 0.2 });
    return s.add(o, s.reverse(metal(s, { f: 110, dur: 2.0, t60: 1.8, n: 8 })), 0, 0.4);
  }, { vars: 1 }],
  // ------------------------------------------------------------------ pitched notes (transposed at runtime)
  ['mus_bell_a4', 'Music: struck bell note, reference A4 (motif voice)', (s) => {
    const o = fm(s, { dur: 2.6, f: 440, ratio: 3.5, index: 2.2, t60: 2.2, idxT60: 0.4 });
    s.add(o, fm(s, { dur: 2.6, f: 880, ratio: 1.41, index: 1.5, t60: 1.2, idxT60: 0.2 }), 0, 0.25);
    return o;
  }, { vars: 1, lazy: true }],
  ['mus_pluck_a3', 'Music: plucked lute-like string, reference A3 (town)', (s) => {
    const o = s.pluck(1.6, 220, { decay: 0.995, bright: 0.55 });
    return s.lp(o, 3500);
  }, { vars: 2 }],
  ['mus_brass_a2', 'Music: distorted brass-like stab, reference A2 (aggressive layer)', (s) => {
    const o = chord(s, { notes: [110, 220], dur: 0.9, timbre: 'brass', att: 0.015, rel: 0.5, cutoff: 2400, drive: 2.2 });
    return s.mul(o, s.ad(0.9, 0.005, 0.7));
  }, { vars: 2 }],
  ['mus_string_a3', 'Music: staccato string-ensemble note, reference A3 (ostinato)', (s) => {
    const o = s.saws(0.35, 220, { voices: 4, detune: 0.008 });
    s.lp(o, [[0, 3500], [0.35, 1500, 'e']]);
    return s.mul(o, s.env(0.35, [[0, 0], [0.012, 1], [0.12, 0.6], [0.35, 0]]));
  }, { vars: 2 }],
  ['mus_choir_hit_a3', 'Music: short minor choir stab on A (boss layer)', (s) => choir(s, { notes: [hz(57), hz(60), hz(64)], dur: 1.4, vowel: 'a', att: 0.04, rel: 0.9 }), { vars: 1, lazy: true }],
  ['mus_low_a1', 'Music: sub pulse note, reference A1 (pulse layer)', (s) => {
    const o = s.osc('sine', 0.5, 55, { phase: 0.25 });
    s.add(o, s.osc('tri', 0.5, 110), 0, 0.2);
    return s.mul(o, s.ad(0.5, 0.004, 0.35));
  }, { vars: 1 }],

  // ------------------------------------------------------------------ ambience one-shots
  ['amb_crow', 'Ambience: distant crow caws (Wendelauen)', (s) => {
    const o = s.buf(1.4);
    const k = s.ri(1, 3);
    for (let i = 0; i < k; i++) s.add(o, caw(s, { f: s.r(560, 700) }), i * s.r(0.35, 0.5), 1);
    return distant(s, o, 3500, 0.35);
  }, { vars: 4 }],
  ['amb_drip', 'Ambience: water drip with echo (Catacombs)', (s) => {
    const f = s.r(900, 2200);
    const o = s.osc('sine', 0.08, [[0, f], [0.05, f * 1.8, 'e']], { phase: 0 });
    s.mul(o, s.ad(0.08, 0.001, 0.04));
    const p = s.pad(o, 1.2);
    s.echo(p, s.r(0.11, 0.17), 0.45, 0.6, 0.4);
    return s.reverb(p, { room: 0.85, wet: 0.4 });
  }, { vars: 4, lufs: -25 }],
  ['amb_moan', 'Ambience: distant moan echoing through the halls', (s) => {
    const g = growl(s, { dur: 2.2, f0: s.r(90, 130), fpeak: s.r(130, 170), f1: 80, vowel: ['o', 'u'], rough: 0.3, breath: 0.4, drive: 1.5, att: 0.4 });
    return distant(s, g, 1200, 0.6);
  }, { vars: 3, lufs: -26 }],
  ['amb_lava_bubble', 'Ambience: lava bubbling and popping (Hollow)', (s) => {
    const o = s.buf(1.0);
    for (let i = 0; i < s.ri(1, 3); i++) {
      s.add(o, thump(s, { f0: 70, f1: 130, drop: 0.1, dur: 0.25, t60: 0.12, click: 0 }), s.r(0, 0.5), 0.7);
    }
    s.add(o, bubbles(s, { dur: 0.8, count: 5, fmin: 80, fmax: 250, t60: 0.12 }), 0, 0.6);
    return s.lp(o, 1500);
  }, { vars: 4, lufs: -24 }],
  ['amb_steam_hiss', 'Ambience: steam vent hiss', (s) => hiss(s, { dur: 2.2, f: s.r(2500, 4500), att: 0.6, t60: 1.2 }), { vars: 3, lufs: -27 }],
  ['amb_ember_pop', 'Ambience: ember pop', (s) => crackle(s, { dur: 0.4, rate: 15, fmin: 1500, fmax: 5000, gmax: 0.015 }), { vars: 4, lufs: -27 }],
  ['amb_rumble_distant', 'Ambience: distant deep rumble', (s) => rumble(s, { dur: 3.5, f: 70, t60: 2.8, att: 0.8 }), { vars: 2, lufs: -24 }],
  ['amb_crackle', 'Ambience: burst of fire crackles (town campfire, braziers)', (s) => crackle(s, { dur: 0.8, rate: 25, fmin: 1200, fmax: 5000, gmax: 0.012, decay: 0.5 }), { vars: 4, lufs: -27 }],
  ['amb_murmur', 'Ambience: low murmuring villagers (no words)', (s) => {
    const dur = 3.0, o = s.buf(dur);
    for (let v = 0; v < 3; v++) {
      for (let t = s.r(0, 0.4); t < dur - 0.3; t += s.r(0.18, 0.35)) {
        const sy = s.voice(0.2, s.r(100, 170) * (v === 2 ? 1.6 : 1), { jitter: 0.06, breath: 0.3 });
        s.add(o, s.mul(s.formant(sy, s.pick(['a', 'o', 'e', 'u'])), s.env(0.2, [[0, 0], [0.04, 1], [0.2, 0]])), t, s.r(0.3, 0.7));
      }
    }
    return distant(s, o, 1600, 0.35);
  }, { vars: 3, lufs: -30 }],
  ['amb_chains', 'Ambience: distant chains rattling', (s) => distant(s, chain(s, { dur: 1.2, count: 16 }), 2500, 0.55), { vars: 2, lufs: -28 }],
  ['amb_creak', 'Ambience: old timber / stone creak', (s) => {
    const cr = s.osc('saw', 1.2, s.randomWalk(1.2, 20, 70, 140, 0.03)); s.bp(cr, s.r(500, 900), 4);
    s.mul(cr, s.env(1.2, [[0, 0], [0.3, 1], [1.2, 0]]));
    return distant(s, cr, 2000, 0.4);
  }, { vars: 3, lufs: -29 }],
  ['amb_rift_whisper', 'Ambience: reversed whispers (Rift)', (s) => {
    const w = whisper(s, { dur: 2.0, vowels: [s.pick(['a', 'i', 'o']), s.pick(['u', 'e'])], shift: s.r(0.9, 1.4) });
    return s.reverb(s.pad(s.reverse(w), 0.8), { room: 0.9, wet: 0.5 });
  }, { vars: 3, lufs: -27 }],
  ['amb_roar_distant', 'Ambience: distant demonic roar (Silent Station)', (s) => distant(s, roar(s, { dur: 2.2, f0: 55 }), 900, 0.6), { vars: 2, lufs: -25 }],
  ['amb_gust', 'Ambience: wind gust', (s) => {
    const dur = 3.0, o = s.noise(dur, 'pink');
    s.bp(o, s.randomWalk(dur, 2, 400, 1600, 0.3), 1.2);
    return s.mul(o, s.env(dur, [[0, 0], [1.2, 1], [dur, 0]]));
  }, { vars: 3, lufs: -26 }],
  ['amb_rustle', 'Ambience: dead leaves and grass rustle', (s) => {
    const o = crackle(s, { dur: 1.4, rate: 60, fmin: 2000, fmax: 7000, gmax: 0.006 });
    s.add(o, burst(s, { dur: 1.4, color: 'white', bp: 4000, q: 0.6, att: 0.4, t60: 0.8 }), 0, 0.5);
    return s.mul(o, s.env(1.4, [[0, 0], [0.4, 1], [1.4, 0]]));
  }, { vars: 3, lufs: -29 }],
  ['amb_bell_far', 'Ambience: very distant bell, a single soft toll (title / town)', (s) => {
    const b = bell(s, { f: hz(46), dur: 4.0, t60: 3.4, bright: 0.4, strike: 0.05 });
    return distant(s, b, 1200, 0.6);
  }, { vars: 1, lufs: -28 }],
];
