// Emberwild audio — high-level synthesis instruments built on dsp.js.
// Every function takes a Synth `s` plus options and returns a mono Float32Array
// (functions suffixed with St return [L, R]). Recipes in recipes/*.js compose these.

import { midiHz } from './dsp.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- transients & bodies

/** Pitch-dropping sine thump (the "weight" of a hit). */
export function thump(s, { f0 = 150, f1 = 48, drop = 0.07, dur = 0.3, t60 = 0.22, click = 0.25, shape = 'sine', drive = 0 } = {}) {
  const f = s.curve([[0, f0], [drop, f1, 'e'], [dur, f1 * 0.85, 'e']], s.n(dur));
  const o = s.osc(shape, dur, f, { phase: 0.22 });
  s.mul(o, s.ad(dur, 0.0008, t60));
  if (drive) s.drive(o, drive);
  if (click) s.add(o, s.click(0.0025), 0, click);
  return o;
}

/** Filtered noise burst. */
export function burst(s, { dur = 0.2, color = 'white', att = 0.001, t60 = 0.12, lp = 0, hp = 0, bp = 0, q = 1, hold = 0 } = {}) {
  const x = s.noise(dur, color);
  if (hp) s.hp(x, hp);
  if (lp) s.lp(x, lp);
  if (bp) s.bp(x, bp, q);
  return s.mul(x, s.ad(dur, att, t60, hold));
}

/** Short sharp crack transient (bright). */
export function crack(s, { dur = 0.05, hp = 1500, t60 = 0.025, bp = 0, q = 1 } = {}) {
  const x = s.noise(dur, 'white');
  s.hp(x, hp);
  if (bp) s.bp(x, bp, q);
  return s.mul(x, s.ad(dur, 0.0002, t60));
}

/** Sub boom with long tail. */
export function boom(s, { f0 = 90, f1 = 38, dur = 1.6, t60 = 1.2, drive = 1.5 } = {}) {
  const f = s.curve([[0, f0], [0.18, f1, 'e'], [dur, f1 * 0.8, 'e']], s.n(dur));
  const o = s.osc('sine', dur, f, { phase: 0.25 });
  s.add(o, s.osc('sine', dur, s.curve(f, s.n(dur)).map(v => v * 2)), 0, 0.15);
  s.mul(o, s.ad(dur, 0.004, t60));
  return s.drive(o, drive);
}

/** Weapon/cloth swish: band-passed noise sweep. */
export function whoosh(s, { dur = 0.35, f0 = 400, f1 = 2400, q = 1.6, color = 'pink', at = 0.55, pow = 1.6, t60 = 0.12, f2 = null } = {}) {
  const x = s.noise(dur, color);
  const pts = [[0, f0], [dur * at, f1, 'e']];
  pts.push([dur, f2 ?? f1 * 0.6, 'e']);
  s.bp(x, pts, q);
  return s.mul(x, s.swell(dur, at, pow, t60));
}

/** Riser: noise + rising tone for anticipation. */
export function riser(s, { dur = 1.0, f0 = 200, f1 = 1600, tone = 0.35, q = 2 } = {}) {
  const x = s.noise(dur, 'pink');
  s.bp(x, [[0, f0 * 2], [dur, f1 * 3, 'e']], q);
  const t = s.osc('saw', dur, [[0, f0], [dur, f1, 'e']]);
  s.lp(t, [[0, f0 * 3], [dur, f1 * 4, 'e']]);
  s.add(x, t, 0, tone);
  return s.mul(x, s.env(dur, [[0, 0], [dur * 0.85, 1], [dur, 0.6]]));
}

// ---------------------------------------------------------------- materials

const BAR = [1, 2.756, 5.404, 8.933, 13.34];
const PLATE = [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.6, 4.06];

/** Metallic strike: noise excitation through inharmonic resonators. */
export function metal(s, { f = 900, dur = 0.6, t60 = 0.35, ratios = PLATE, n = 7, excite = 0.004, bright = 0.6, spread = 0.03, lowCut = 200 } = {}) {
  const ex = s.noise(dur, 'white');
  s.mul(ex, s.ad(dur, 0.0002, excite));
  const modes = [];
  for (let i = 0; i < Math.min(n, ratios.length); i++) {
    modes.push({ f: f * ratios[i] * s.j(spread), a: Math.pow(bright, i * 0.5) * s.r(0.6, 1), t60: t60 * Math.pow(0.82, i) * s.r(0.8, 1.2) });
  }
  const o = s.resonate(ex, modes);
  if (lowCut) s.hp(o, lowCut);
  return o;
}

/** Church-bell style modal tone (hum, prime, tierce, quint, nominal, upper partials). */
export function bell(s, { f = 440, dur = 3, t60 = 2.5, bright = 0.7, strike = 0.4, minor = true } = {}) {
  const P = [[0.5, 1.0, 1.3], [1.0, 0.9, 1.0], [minor ? 1.19 : 1.25, 0.7, 0.75], [1.5, 0.45, 0.6], [2.0, 0.9, 0.55],
    [2.51, 0.5 * bright, 0.35], [2.66, 0.35 * bright, 0.3], [3.01, 0.4 * bright, 0.25], [4.07, 0.3 * bright, 0.18], [5.2, 0.18 * bright, 0.12]];
  const modes = P.map(([r, a, d]) => ({ f: f * r * s.j(0.002), a: a * s.r(0.85, 1.1), t60: t60 * d }));
  // doublet beating on the strongest partials
  modes.push({ f: f * 1.003, a: 0.4, t60: t60 * 0.9 }, { f: f * 0.5 * 1.002, a: 0.4, t60: t60 * 1.2 });
  const o = s.modal(dur, modes);
  if (strike) {
    const st = s.noise(0.08, 'white'); s.hp(st, 2500); s.mul(st, s.ad(0.08, 0.0002, 0.03));
    s.add(o, st, 0, strike);
  }
  return o;
}

/** Wooden knock / crack. */
export function wood(s, { f = 380, dur = 0.25, t60 = 0.09, crackAmt = 0.5, n = 4 } = {}) {
  const ex = s.noise(dur, 'white'); s.mul(ex, s.ad(dur, 0.0002, 0.006));
  const R = [1, 2.57, 4.21, 6.3, 8.6];
  const modes = R.slice(0, n).map((r, i) => ({ f: f * r * s.j(0.05), a: Math.pow(0.6, i), t60: t60 * Math.pow(0.7, i) }));
  const o = s.resonate(ex, modes);
  if (crackAmt) s.add(o, crack(s, { dur: 0.04, hp: 1200, t60: 0.012 }), 0, crackAmt);
  return o;
}

/** Stone knock (dull, gritty). */
export function stone(s, { f = 260, dur = 0.25, t60 = 0.06, grit = 0.4 } = {}) {
  const ex = s.noise(dur, 'pink'); s.mul(ex, s.ad(dur, 0.0003, 0.01));
  const o = s.resonate(ex, [{ f, a: 1, t60 }, { f: f * 1.83, a: 0.5, t60: t60 * 0.6 }, { f: f * 3.1, a: 0.3, t60: t60 * 0.4 }]);
  if (grit) s.add(o, burst(s, { dur: 0.08, hp: 2000, t60: 0.03 }), 0, grit);
  return o;
}

/** Dry bone crack + rattle. */
export function bone(s, { f = 1400, dur = 0.25, t60 = 0.05, rattle = 2 } = {}) {
  const o = s.buf(dur);
  s.add(o, wood(s, { f, dur: Math.min(dur, 0.2), t60, crackAmt: 0.8, n: 3 }), 0, 1);
  for (let i = 0; i < rattle; i++) s.add(o, wood(s, { f: f * s.r(0.8, 1.6), dur: 0.1, t60: 0.03, crackAmt: 0.2, n: 2 }), s.r(0.02, dur * 0.6), s.r(0.2, 0.5));
  return o;
}

/** Many bones clattering on stone. */
export function boneRattle(s, { dur = 0.8, count = 14, f = 1100 } = {}) {
  const ts = s.times(count, dur * 0.8, { dens: 'decay', pow: 1.6 });
  return s.scatter(dur, ts, (i) => wood(s, { f: f * s.r(0.6, 1.8), dur: 0.12, t60: s.r(0.02, 0.06), crackAmt: 0.3, n: 3 }),
    (i) => Math.pow(1 - i / count, 0.7) * s.r(0.4, 1));
}

/** Ceramic / glass / ice shatter: scattered bright pings. */
export function shatter(s, { dur = 0.9, count = 26, fmin = 1800, fmax = 8500, t60min = 0.04, t60max = 0.25, crackAmt = 0.8 } = {}) {
  const out = s.buf(dur);
  s.add(out, crack(s, { dur: 0.08, hp: 1200, t60: 0.03 }), 0, crackAmt);
  const ts = s.times(count, dur * 0.85, { dens: 'decay', pow: 2.2 });
  ts.forEach((t, i) => {
    const f = s.r(fmin, fmax);
    const p = s.modal(0.3, [{ f, a: 1, t60: s.r(t60min, t60max) }, { f: f * s.r(1.4, 2.7), a: 0.4, t60: s.r(t60min, t60max) * 0.6 }]);
    s.add(out, p, t, Math.pow(1 - i / count, 0.6) * s.r(0.15, 0.5));
  });
  return out;
}

/** Small coin / metal tick clinks. */
export function clinks(s, { dur = 0.6, count = 6, fmin = 2600, fmax = 5200, t60 = 0.12 } = {}) {
  const ts = s.times(count, dur * 0.7, { dens: 'decay', pow: 1.3 });
  return s.scatter(dur, ts, () => {
    const f = s.r(fmin, fmax);
    const o = s.modal(0.25, [{ f, a: 1, t60 }, { f: f * 2.76, a: 0.4, t60: t60 * 0.5 }, { f: f * 1.51, a: 0.3, t60: t60 * 0.7 }]);
    s.add(o, crack(s, { dur: 0.01, hp: 4000, t60: 0.003 }), 0, 0.3);
    return o;
  }, () => s.r(0.4, 1));
}

/** Chain rattle: dense small metal clinks plus scrape. */
export function chain(s, { dur = 0.6, count = 18 } = {}) {
  const o = clinks(s, { dur, count, fmin: 1600, fmax: 4200, t60: 0.06 });
  const sc = burst(s, { dur, color: 'white', bp: 3000, q: 2, att: dur * 0.3, t60: dur * 0.5 });
  return s.add(o, sc, 0, 0.25);
}

/** Body fall thud. */
export function thud(s, { dur = 0.4, f = 70, lp = 600, cloth = 0.3 } = {}) {
  const o = thump(s, { f0: f * 1.8, f1: f, drop: 0.05, dur, t60: 0.18, click: 0.1 });
  s.add(o, burst(s, { dur: 0.2, color: 'pink', lp, t60: 0.08 }), 0, 0.8);
  if (cloth) s.add(o, burst(s, { dur: 0.3, color: 'white', bp: 2500, q: 0.8, att: 0.01, t60: 0.12 }), 0, cloth);
  return o;
}

/** Stone crumble / debris. */
export function crumble(s, { dur = 1.2, count = 20, f = 300, rumbleAmt = 0.6 } = {}) {
  const o = s.buf(dur);
  if (rumbleAmt) s.add(o, rumble(s, { dur, f: 120, t60: dur * 0.6 }), 0, rumbleAmt);
  const ts = s.times(count, dur * 0.8, { dens: 'decay', pow: 1.5 });
  ts.forEach((t, i) => s.add(o, stone(s, { f: f * s.r(0.6, 2.2), dur: 0.15, t60: s.r(0.02, 0.06), grit: 0.5 }), t, Math.pow(1 - i / count, 0.5) * s.r(0.3, 1)));
  s.add(o, burst(s, { dur, color: 'pink', hp: 1500, att: 0.05, t60: dur * 0.5 }), 0, 0.15);
  return o;
}

// ---------------------------------------------------------------- elements

/** Rumble: low brown noise with slow amplitude motion. */
export function rumble(s, { dur = 1.5, f = 90, t60 = 1.2, att = 0.02, motion = 0.4 } = {}) {
  const x = s.noise(dur, 'brown');
  s.lp(x, f, 0.9); s.lp(x, f * 1.5);
  if (motion) s.mul(x, s.randomWalk(dur, 6, 1 - motion, 1, 0.08));
  return s.mul(x, s.ad(dur, att, t60));
}

/** Random crackle grains (fire / electricity / embers). */
export function crackle(s, { dur = 1, rate = 30, fmin = 1500, fmax = 6000, gmin = 0.002, gmax = 0.008, decay = null } = {}) {
  const count = Math.round(rate * dur);
  const ts = s.times(count, dur);
  return s.scatter(dur, ts, () => {
    const g = s.r(gmin, gmax);
    const x = s.noise(g * 3, 'white');
    s.bp(x, s.r(fmin, fmax), s.r(1, 4));
    return s.mul(x, s.ad(g * 3, 0.0002, g));
  }, (i, t) => s.r(0.2, 1) * (decay ? Math.exp(-t / decay) : 1));
}

/** Fire whoosh/roar: lowpassed noise body + crackles. */
export function fire(s, { dur = 0.8, f0 = 300, f1 = 1800, att = 0.08, t60 = 0.5, crack = 0.35, hold = 0, roar = 0.6 } = {}) {
  const x = s.noise(dur, 'pink');
  s.lp(x, [[0, f0], [att + 0.02, f1, 'e'], [dur, f0, 'e']], 0.9);
  s.mul(x, s.ad(dur, att, t60, hold));
  if (roar) {
    const r = s.noise(dur, 'brown'); s.lp(r, 220); s.mul(r, s.ad(dur, att * 1.5, t60 * 1.1, hold));
    s.add(x, r, 0, roar);
  }
  if (crack) s.add(x, crackle(s, { dur, rate: 40, decay: t60 + hold }), 0, crack);
  return x;
}

/** Ice: crystalline pings + crunch + frost hiss. */
export function ice(s, { dur = 0.7, pings = 10, crunch = 0.6, hiss = 0.25, fmin = 2500, fmax = 9000 } = {}) {
  const o = shatter(s, { dur, count: pings, fmin, fmax, t60min: 0.06, t60max: 0.4, crackAmt: crunch });
  if (hiss) s.add(o, burst(s, { dur, color: 'white', hp: 5000, att: 0.01, t60: dur * 0.7 }), 0, hiss);
  return o;
}

/** Electric zap: jumping square buzz + crackle. */
export function zap(s, { dur = 0.35, fmin = 80, fmax = 900, rate = 60, crackAmt = 0.5, t60 = 0.2, hp = 300 } = {}) {
  const f = s.randomWalk(dur, rate, fmin, fmax, 0);
  const o = s.osc('square', dur, f, { pw: 0.2 });
  s.add(o, s.osc('saw', dur, s.randomWalk(dur, rate * 1.3, fmin * 2, fmax * 2, 0)), 0, 0.6);
  s.hp(o, hp);
  s.mul(o, s.randomWalk(dur, rate, 0.2, 1, 0));
  s.mul(o, s.ad(dur, 0.0005, t60));
  s.add(o, crackle(s, { dur, rate: 120, fmin: 2000, fmax: 9000, decay: t60 }), 0, crackAmt);
  s.add(o, crack(s, { dur: 0.03, hp: 2500, t60: 0.008 }), 0, 0.8);
  return s.drive(o, 2);
}

/** Lightning strike: crack + zap + thunder tail. */
export function lightning(s, { dur = 1.2, size = 1 } = {}) {
  const o = s.buf(dur);
  s.add(o, crack(s, { dur: 0.06, hp: 1000, t60: 0.02 }), 0, 1);
  s.add(o, zap(s, { dur: 0.3, t60: 0.15 }), 0, 0.6);
  s.add(o, thump(s, { f0: 120, f1: 40, dur: 0.5, t60: 0.35, click: 0 }), 0, 0.6 * size);
  s.add(o, rumble(s, { dur: dur - 0.05, f: 140, t60: dur * 0.7, att: 0.05 }), 0.05, 0.7 * size);
  return o;
}

/** Water splash with bubbles. */
export function splash(s, { dur = 0.6, size = 1, bubblesN = 10 } = {}) {
  const o = s.buf(dur);
  const x = s.noise(dur, 'white');
  s.bp(x, [[0, 3500], [0.15 * size, 700, 'e'], [dur, 400, 'e']], 0.8);
  s.mul(x, s.ad(dur, 0.002, 0.18 * size));
  s.add(o, x, 0, 1);
  s.add(o, thump(s, { f0: 140, f1: 60, dur: 0.2, t60: 0.1, click: 0 }), 0, 0.5 * size);
  s.add(o, bubbles(s, { dur: dur * 0.9, count: bubblesN }), 0.03, 0.5);
  return o;
}

/** Bubble chirps. */
export function bubbles(s, { dur = 0.6, count = 8, fmin = 350, fmax = 1400, t60 = 0.05 } = {}) {
  const ts = s.times(count, dur * 0.85);
  return s.scatter(dur, ts, () => {
    const f = s.r(fmin, fmax), d = s.r(0.03, 0.08);
    const o = s.osc('sine', d * 2, [[0, f], [d, f * s.r(1.6, 2.6), 'e']], { phase: 0 });
    return s.mul(o, s.ad(d * 2, 0.002, t60));
  }, () => s.r(0.3, 1));
}

/** Wet squelch. */
export function squelch(s, { dur = 0.3, f0 = 1800, f1 = 350 } = {}) {
  const x = s.noise(dur, 'pink');
  s.bp(x, [[0, f0], [dur * 0.6, f1, 'e'], [dur, f1, 'e']], 3);
  s.mul(x, s.ad(dur, 0.004, dur * 0.5));
  s.add(x, bubbles(s, { dur, count: 3, fmin: 200, fmax: 600 }), 0, 0.4);
  return s.drive(x, 1.5);
}

/** Gurgle: wet low growl with bubbles. */
export function gurgle(s, { dur = 0.8, f = 90 } = {}) {
  const v = s.voice(dur, [[0, f], [dur, f * 0.8]], { jitter: 0.08, rough: 0.7, roughRate: 18, breath: 0.15, sub: 0.4 });
  const o = s.formant(v, 'o', { shift: 0.8 });
  s.add(o, bubbles(s, { dur, count: Math.round(dur * 16), fmin: 150, fmax: 700, t60: 0.07 }), 0, 0.8);
  return s.mul(o, s.ad(dur, 0.04, dur * 0.8));
}

/** Steam / lava hiss. */
export function hiss(s, { dur = 1, f = 4000, att = 0.1, t60 = 0.6, q = 0.7 } = {}) {
  const x = s.noise(dur, 'white');
  s.hp(x, f * 0.6); s.bp(x, f, q);
  return s.mul(x, s.ad(dur, att, t60));
}

/** Explosion: sub boom + burst + debris crackle. */
export function explosion(s, { dur = 1.6, size = 1, debris = 0.4, fire: fireAmt = 0.3 } = {}) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: 160, f1: 38, drop: 0.12, dur: Math.min(dur, 1.2), t60: 0.7 * size, click: 0.5, drive: 1.5 }), 0, 1);
  const b = s.noise(dur, 'white');
  s.lp(b, [[0, 7000], [0.25, 900, 'e'], [dur, 200, 'e']], 0.8);
  s.mul(b, s.ad(dur, 0.001, 0.5 * size));
  s.add(o, b, 0, 0.9);
  s.add(o, rumble(s, { dur, f: 110, t60: dur * 0.8, att: 0.03 }), 0.02, 0.8 * size);
  if (debris) s.add(o, crackle(s, { dur, rate: 25, fmin: 800, fmax: 5000, gmax: 0.012, decay: dur * 0.35 }), 0.05, debris);
  if (fireAmt) s.add(o, fire(s, { dur, att: 0.05, t60: dur * 0.6, crack: 0.3 }), 0, fireAmt);
  return s.drive(o, 1.4);
}

// ---------------------------------------------------------------- magic & tone

/** Sparkle grains (magic shimmer). */
export function shimmer(s, { dur = 1, count = 30, fmin = 2000, fmax = 7000, t60 = 0.25, rise = false } = {}) {
  const ts = s.times(count, dur * 0.9, { dens: rise ? 'flat' : 'decay', pow: 1.4 });
  return s.scatter(dur, ts, (i, t) => {
    const f = rise ? fmin + (fmax - fmin) * (t / dur) * s.r(0.8, 1.2) : s.r(fmin, fmax);
    return s.modal(Math.min(0.6, t60 * 2), [{ f, a: 1, t60 }, { f: f * 2.01, a: 0.25, t60: t60 * 0.5 }]);
  }, () => s.r(0.25, 1));
}

/** Chime: struck bell-ish tones. notes in Hz, gap seconds between notes. */
export function chime(s, { notes = [880], gap = 0.08, dur = 1.2, t60 = 0.9, bright = 0.5, strike = 0.2 } = {}) {
  const o = s.buf(dur);
  notes.forEach((f, i) => {
    const m = s.modal(dur - i * gap, [
      { f, a: 1, t60 }, { f: f * 2.0, a: 0.35 * bright, t60: t60 * 0.6 }, { f: f * 3.01, a: 0.25 * bright, t60: t60 * 0.4 },
      { f: f * 4.17, a: 0.2 * bright, t60: t60 * 0.25 }, { f: f * 1.003, a: 0.4, t60: t60 * 0.9 },
    ]);
    if (strike) s.add(m, crack(s, { dur: 0.02, hp: 3000, t60: 0.004 }), 0, strike);
    s.add(o, m, i * gap, 1);
  });
  return o;
}

/** FM bell/metal tone. */
export function fm(s, { dur = 1, f = 440, ratio = 3.5, index = 4, t60 = 0.8, idxT60 = 0.3, att = 0.001 } = {}) {
  const n = s.n(dur), sr = s.sr, out = new Float32Array(n);
  const ki = Math.exp(-6.9 / (idxT60 * sr));
  let pc = 0, pm = 0, I = index;
  for (let i = 0; i < n; i++) {
    const m = Math.sin(TAU * pm) * I;
    out[i] = Math.sin(TAU * pc + m);
    pc += f / sr; pm += f * ratio / sr; I *= ki;
    if (pc > 1) pc -= 1; if (pm > 1) pm -= 1;
  }
  return s.mul(out, s.ad(dur, att, t60));
}

/** Magic swirl: detuned sines with vibrato + swept band noise. */
export function swirl(s, { dur = 0.8, f0 = 300, f1 = 1200, vib = 7, noiseAmt = 0.5, att = 0.1, t60 = 0.4 } = {}) {
  const o = s.buf(dur);
  for (const k of [1, 1.5, 2.01]) {
    const v = s.osc('sine', dur, (t) => (f0 + (f1 - f0) * Math.min(1, t / dur)) * k * (1 + 0.02 * Math.sin(TAU * vib * t)));
    s.add(o, v, 0, 0.4 / k);
  }
  if (noiseAmt) s.add(o, whoosh(s, { dur, f0: f0 * 2, f1: f1 * 3, q: 3, at: 0.5 }), 0, noiseAmt);
  return s.mul(o, s.ad(dur, att, t60, dur * 0.3));
}

/** Dark shadow swell: low detuned saws, lowpassed, reverse-ish envelope. */
export function darkSwell(s, { dur = 0.8, f = 55, at = 0.75, cutoff = 600, whisperAmt = 0.3 } = {}) {
  const o = s.saws(dur, [[0, f * 1.1], [dur, f * 0.9]], { voices: 4, detune: 0.02 });
  s.lp(o, [[0, 120], [dur * at, cutoff, 'e'], [dur, 150, 'e']], 2);
  s.mul(o, s.swell(dur, at, 2.5, 0.12));
  if (whisperAmt) s.add(o, whisper(s, { dur }), 0, whisperAmt);
  return o;
}

/** Eerie whisper: formant-filtered noise with jittery amplitude. */
export function whisper(s, { dur = 1, vowels = ['i', 'a'], shift = 1.2 } = {}) {
  const x = s.noise(dur, 'white');
  const o = s.formant(x, vowels, { shift });
  s.mul(o, s.randomWalk(dur, 14, 0.1, 1, 0.02));
  return s.mul(o, s.env(dur, [[0, 0], [dur * 0.3, 1], [dur, 0]]));
}

/** Choir: formant-filtered saw voices with vibrato. notes: Hz array. */
export function choir(s, { notes = [220, 277, 330], dur = 2, vowel = 'a', att = 0.5, rel = 0.8, voices = 2, shift = 1, vibrato = 0.006 } = {}) {
  const o = s.buf(dur);
  for (const f of notes) {
    for (let v = 0; v < voices; v++) {
      const src = s.voice(dur, f * s.j(0.004), { jitter: 0.004, jrate: 4, breath: 0.04, vibrato, vibRate: s.r(4.5, 5.8) });
      s.add(o, src, 0, 1 / (voices * notes.length));
    }
  }
  const f = s.formant(o, vowel, { shift });
  return s.mul(f, s.adsr(dur, att, 0.2, 0.85, rel));
}

/** Synth chord for stingers. timbre: pad|brass|organ|strings. */
export function chord(s, { notes = [110, 165, 220], dur = 2, timbre = 'pad', att = 0.05, rel = 0.8, cutoff = 1800, drive = 0 } = {}) {
  const o = s.buf(dur);
  for (const f of notes) {
    let v;
    if (timbre === 'organ') { v = s.osc('sine', dur, f); s.add(v, s.osc('sine', dur, f * 2), 0, 0.5); s.add(v, s.osc('sine', dur, f * 3), 0, 0.25); }
    else v = s.saws(dur, f, { voices: timbre === 'brass' ? 3 : 4, detune: timbre === 'strings' ? 0.008 : 0.005 });
    s.add(o, v, 0, 1 / Math.sqrt(notes.length));
  }
  if (timbre === 'brass') s.lp(o, [[0, 200], [att + 0.08, cutoff, 'e'], [dur, cutoff * 0.4, 'e']], 1.4);
  else if (timbre !== 'organ') s.lp(o, cutoff, 0.8);
  if (drive) s.drive(o, drive);
  return s.mul(o, s.adsr(dur, att, 0.3, 0.75, rel));
}

/** Plucked arpeggio (harp/lute). */
export function arp(s, { notes = [440, 554, 659], gap = 0.06, dur = 1.5, decay = 0.997, bright = 0.7 } = {}) {
  const o = s.buf(dur);
  notes.forEach((f, i) => s.add(o, s.pluck(dur - i * gap, f, { decay, bright }), i * gap, 0.6));
  return o;
}

/** Simple tonal sweep. */
export function tone(s, { dur = 0.3, f0 = 440, f1 = null, type = 'sine', att = 0.005, t60 = 0.2, hold = 0 } = {}) {
  const f = f1 ? [[0, f0], [dur, f1, 'e']] : f0;
  const o = s.osc(type, dur, f);
  return s.mul(o, s.ad(dur, att, t60, hold));
}

// ---------------------------------------------------------------- creatures

/**
 * Creature vocal. f0/f1 pitch contour, vowel (or [v0,v1] morph), rough = growl flutter,
 * helmet = comb resonance freq (boxy/metal mask), drive = grit.
 */
export function growl(s, { dur = 0.6, f0 = 110, f1 = null, fpeak = null, vowel = 'g', rough = 0.6, roughRate = 40, breath = 0.25,
  sub = 0.3, jitter = 0.05, shift = 1, att = 0.03, t60 = null, drive = 2, helmet = 0, lp = 4500 } = {}) {
  const pts = [[0, f0]];
  if (fpeak) pts.push([dur * 0.3, fpeak, 'e']);
  pts.push([dur, f1 ?? f0 * 0.8, 'e']);
  const v = s.voice(dur, pts, { jitter, rough, roughRate, breath, sub });
  let o = s.formant(v, vowel, { shift });
  if (helmet) s.comb(o, helmet, 0.55, 0.45);
  if (lp) s.lp(o, lp);
  s.mul(o, t60 ? s.ad(dur, att, t60) : s.env(dur, [[0, 0], [att, 1], [dur * 0.65, 0.8], [dur, 0]]));
  return s.drive(o, drive);
}

/** Big roar: layered growls + low rumble + breath. */
export function roar(s, { dur = 1.6, f0 = 70, size = 1, vowel = ['a', 'o'], helmet = 0, shift = 0.8 } = {}) {
  const o = s.buf(dur);
  for (let i = 0; i < 3; i++) {
    s.add(o, growl(s, { dur, f0: f0 * s.j(0.08), fpeak: f0 * 1.35 * s.j(0.05), f1: f0 * 0.7, vowel, rough: 0.7, roughRate: s.r(25, 45), breath: 0.35, sub: 0.5, shift, att: 0.12, drive: 2.5, helmet }), 0, 0.5);
  }
  s.add(o, rumble(s, { dur, f: 90, t60: dur, att: 0.15 }), 0, 0.5 * size);
  const b = burst(s, { dur, color: 'pink', bp: 1200, q: 0.5, att: 0.1, t60: dur * 0.7 }); s.add(o, b, 0, 0.25);
  return s.drive(o, 1.5);
}

/** High chittering screech (imps, crows). */
export function screech(s, { dur = 0.4, f0 = 900, f1 = 600, fpeak = 1400, rough = 0.5, vowel = 'e', shift = 1.6, drive = 2.5 } = {}) {
  return growl(s, { dur, f0, fpeak, f1, vowel, rough, roughRate: 70, breath: 0.15, sub: 0, jitter: 0.08, shift, att: 0.01, drive, lp: 9000 });
}

/** Crow caw. */
export function caw(s, { dur = 0.35, f = 650 } = {}) {
  const v = s.voice(dur, [[0, f], [dur * 0.25, f * 1.25, 'e'], [dur, f * 0.75, 'e']], { jitter: 0.06, rough: 0.8, roughRate: 90, breath: 0.4 });
  const o = s.formant(v, ['a', 'e'], { shift: 1.9 });
  s.hp(o, 500);
  return s.drive(s.mul(o, s.env(dur, [[0, 0], [0.02, 1], [dur * 0.6, 0.7], [dur, 0]])), 3);
}

/** Heartbeat lub-dub. */
export function heartbeat(s, { dur = 0.9, f = 55 } = {}) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: f * 1.8, f1: f, drop: 0.04, dur: 0.25, t60: 0.15, click: 0.05 }), 0, 1);
  s.add(o, thump(s, { f0: f * 1.6, f1: f * 0.9, drop: 0.04, dur: 0.25, t60: 0.12, click: 0.03 }), 0.26, 0.7);
  return s.lp(o, 300);
}

// ---------------------------------------------------------------- music helpers

/** Taiko-like drum: pitch-dropped membrane + skin slap + shell resonance. */
export function taiko(s, { f = 70, dur = 1.2, slap = 0.4, t60 = 0.7, bright = 1 } = {}) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: f * 2.2, f1: f, drop: 0.05, dur, t60, click: 0.2, drive: 1.3 }), 0, 1);
  s.add(o, s.modal(dur, [{ f: f * 1.59, a: 0.3, t60: t60 * 0.5 }, { f: f * 2.14, a: 0.2, t60: t60 * 0.35 }, { f: f * 2.65, a: 0.12, t60: t60 * 0.25 }]), 0, 0.6);
  s.add(o, burst(s, { dur: 0.12, color: 'white', bp: 900 * bright, q: 0.7, t60: 0.04 }), 0, slap);
  return o;
}

export const hz = midiHz;
