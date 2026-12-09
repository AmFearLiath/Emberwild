// Emberwild audio — minimal offline DSP toolkit (pure JS, no DOM).
// Used by the SFX render worker, the main-thread fallback renderer and Node analysis scripts.
// Every function works on mono Float32Arrays; filters/envelopes operate IN PLACE and return the array.

const TAU = Math.PI * 2;

/** Small fast seeded PRNG (mulberry32). Returns () => [0,1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a string hash → uint32. */
export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const dbGain = (db) => Math.pow(10, db / 20);

/** Formant tables (bass/tenor-ish): [freq, bandwidth, gain]. */
export const VOWELS = {
  a: [[730, 90, 1], [1090, 110, 0.5], [2440, 160, 0.25], [3400, 250, 0.1]],
  e: [[530, 70, 1], [1840, 100, 0.35], [2480, 140, 0.25], [3500, 250, 0.1]],
  i: [[300, 50, 1], [2200, 110, 0.3], [3000, 160, 0.25], [3700, 250, 0.1]],
  o: [[500, 70, 1], [850, 80, 0.45], [2400, 140, 0.12], [3300, 250, 0.06]],
  u: [[330, 50, 1], [720, 60, 0.3], [2450, 170, 0.08], [3300, 250, 0.04]],
  // darker "growl" vowel (open, low)
  g: [[420, 120, 1], [900, 150, 0.6], [2000, 250, 0.2], [3000, 300, 0.08]],
};

function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

/**
 * Synth: a render context bound to a sample rate and a seeded RNG.
 * Recipes receive one of these and return Float32Array (mono) or [L, R].
 */
export class Synth {
  constructor(sr = 32000, seed = 1) {
    this.sr = sr;
    this.rand = mulberry32((seed >>> 0) || 1);
    this.v = 0; // variation index (set by the renderer)
    this.mono = false; // when true, reverb()/stereo() return mono arrays (positional SFX)
  }

  // ---------- random helpers ----------
  r(a = 0, b = 1) { return a + (b - a) * this.rand(); }
  ri(a, b) { return Math.floor(this.r(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.rand() * arr.length) % arr.length]; }
  chance(p) { return this.rand() < p; }
  /** multiplicative jitter: 1 ± amt */
  j(amt = 0.05) { return 1 + (this.rand() * 2 - 1) * amt; }

  // ---------- buffers ----------
  n(sec) { return Math.max(1, Math.round(sec * this.sr)); }
  buf(sec) { return new Float32Array(this.n(sec)); }
  dur(x) { return x.length / this.sr; }

  /**
   * Convert number | Float32Array | fn(t) | breakpoints [[t, v, ('e')?], ...] into a Float32Array of length n.
   * Breakpoint segments flagged 'e' interpolate exponentially (values must be > 0).
   */
  curve(v, n) {
    if (v instanceof Float32Array) {
      if (v.length === n) return v;
      if (v.length > n) return v.subarray(0, n);
      const o = new Float32Array(n); o.set(v); o.fill(v[v.length - 1] || 0, v.length); return o;
    }
    const out = new Float32Array(n);
    if (typeof v === 'number') { out.fill(v); return out; }
    const sr = this.sr;
    if (typeof v === 'function') { for (let i = 0; i < n; i++) out[i] = v(i / sr); return out; }
    if (Array.isArray(v)) {
      const pts = v, last = pts.length - 1;
      let k = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        if (t <= pts[0][0]) { out[i] = pts[0][1]; continue; }
        while (k < last && t >= pts[k + 1][0]) k++;
        if (k >= last) { out[i] = pts[last][1]; continue; }
        const p0 = pts[k], p1 = pts[k + 1];
        const u = (t - p0[0]) / ((p1[0] - p0[0]) || 1e-9);
        out[i] = (p1[2] === 'e' && p0[1] > 0 && p1[1] > 0)
          ? p0[1] * Math.pow(p1[1] / p0[1], u)
          : p0[1] + (p1[1] - p0[1]) * u;
      }
      return out;
    }
    throw new Error('dsp.curve: unsupported value');
  }

  // ---------- generators ----------
  /** Band-limited oscillator. type: sine|tri|saw|square. freq: number|curve. o: {phase, pw}. */
  osc(type, sec, freq, o = {}) {
    const n = this.n(sec), out = new Float32Array(n), sr = this.sr;
    const fc = typeof freq === 'number' ? freq : 0;
    const f = typeof freq === 'number' ? null : this.curve(freq, n);
    let ph = o.phase ?? this.rand();
    if (type === 'sine') {
      for (let i = 0; i < n; i++) { out[i] = Math.sin(TAU * ph); ph += (f ? f[i] : fc) / sr; ph -= Math.floor(ph); }
    } else if (type === 'tri') {
      for (let i = 0; i < n; i++) { out[i] = 4 * Math.abs(ph - 0.5) - 1; ph += (f ? f[i] : fc) / sr; ph -= Math.floor(ph); }
    } else if (type === 'saw') {
      for (let i = 0; i < n; i++) {
        const dt = (f ? f[i] : fc) / sr;
        out[i] = 2 * ph - 1 - blep(ph, dt);
        ph += dt; ph -= Math.floor(ph);
      }
    } else if (type === 'square') {
      const pw = o.pw ?? 0.5;
      for (let i = 0; i < n; i++) {
        const dt = (f ? f[i] : fc) / sr;
        let v = ph < pw ? 1 : -1;
        v += blep(ph, dt);
        let p2 = ph + 1 - pw; p2 -= Math.floor(p2);
        v -= blep(p2, dt);
        out[i] = v;
        ph += dt; ph -= Math.floor(ph);
      }
    } else throw new Error('dsp.osc: bad type ' + type);
    return out;
  }

  /** Detuned stack of saws (supersaw-lite). */
  saws(sec, freq, { voices = 3, detune = 0.006 } = {}) {
    const n = this.n(sec), out = new Float32Array(n);
    const base = typeof freq === 'number' ? null : this.curve(freq, n);
    for (let v = 0; v < voices; v++) {
      const k = 1 + (voices === 1 ? 0 : (v / (voices - 1) - 0.5) * 2 * detune);
      let f;
      if (base) { f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = base[i] * k; } else f = freq * k;
      this.add(out, this.osc('saw', sec, f), 0, 1 / voices);
    }
    return out;
  }

  /** Noise. color: white|pink|brown|blue. */
  noise(sec, color = 'white') {
    const n = this.n(sec), out = new Float32Array(n), R = this.rand;
    if (color === 'white') { for (let i = 0; i < n; i++) out[i] = R() * 2 - 1; }
    else if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
        out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
      }
    } else if (color === 'brown') {
      let b = 0;
      for (let i = 0; i < n; i++) { b = (b + 0.02 * (R() * 2 - 1)) / 1.02; out[i] = b * 3.5; }
    } else if (color === 'blue') {
      let p = 0;
      for (let i = 0; i < n; i++) { const w = R() * 2 - 1; out[i] = (w - p) * 0.5; p = w; }
    }
    return out;
  }

  /** Sample-and-hold random values at `rate` Hz, smoothed (glide seconds). Range [lo, hi]. */
  randomWalk(sec, rate, lo, hi, glide = 0) {
    const n = this.n(sec), out = new Float32Array(n), step = Math.max(1, Math.round(this.sr / rate));
    let target = this.r(lo, hi), v = target;
    const k = glide > 0 ? 1 - Math.exp(-1 / (glide * this.sr)) : 1;
    for (let i = 0; i < n; i++) {
      if (i % step === 0) target = this.r(lo, hi);
      v += (target - v) * k; out[i] = v;
    }
    return out;
  }

  /** Single-sample-ish click transient (decaying noise, ~dur sec). */
  click(dur = 0.003, color = 'white') {
    const x = this.noise(dur * 4, color);
    return this.mul(x, this.ad(dur * 4, 0.0002, dur));
  }

  /** Sum of exponentially decaying sines. modes: [{f, a=1, t60, ph}] */
  modal(sec, modes) {
    const n = this.n(sec), out = new Float32Array(n), sr = this.sr;
    for (const m of modes) {
      if (!(m.f > 0) || m.f >= sr * 0.48) continue;
      const w = TAU * m.f / sr, cw = Math.cos(w), sw = Math.sin(w);
      const r = Math.exp(-6.907755 / ((m.t60 || 0.5) * sr));
      const ph = m.ph ?? this.rand() * TAU, a = m.a ?? 1;
      let re = Math.cos(ph) * a, im = Math.sin(ph) * a;
      const start = Math.round((m.at || 0) * sr);
      for (let i = start; i < n; i++) {
        out[i] += im;
        const nr = r * (re * cw - im * sw); im = r * (re * sw + im * cw); re = nr;
        if ((i & 1023) === 0 && Math.abs(re) + Math.abs(im) < 1e-6) break;
      }
    }
    return out;
  }

  /** Drive x through a bank of 2-pole resonators. modes: [{f, a=1, t60}]. Returns new array. */
  resonate(x, modes) {
    const n = x.length, out = new Float32Array(n), sr = this.sr;
    for (const m of modes) {
      if (!(m.f > 0) || m.f >= sr * 0.48) continue;
      const w = TAU * m.f / sr, r = Math.exp(-6.907755 / ((m.t60 || 0.2) * sr));
      const c = 2 * r * Math.cos(w), r2 = r * r, g = (m.a ?? 1) * Math.sin(w);
      let y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) { const y = g * x[i] + c * y1 - r2 * y2; out[i] += y; y2 = y1; y1 = y; }
    }
    return out;
  }

  /** Karplus-Strong pluck. */
  pluck(sec, freq, { decay = 0.996, bright = 0.6 } = {}) {
    const n = this.n(sec), out = new Float32Array(n);
    const N = Math.max(2, Math.round(this.sr / freq));
    const line = new Float32Array(N);
    let lp = 0;
    for (let i = 0; i < N; i++) { const w = this.rand() * 2 - 1; lp += (w - lp) * bright; line[i] = lp; }
    let idx = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const cur = line[idx];
      const y = (cur + prev) * 0.5 * decay;
      prev = cur; line[idx] = y; out[i] = cur;
      idx = (idx + 1) % N;
    }
    return out;
  }

  /** Vocal-ish source: saw/pulse with pitch jitter, breath noise, subharmonic and AM roughness. */
  voice(sec, f0, { jitter = 0.02, jrate = 12, rough = 0, roughRate = 45, breath = 0.1, sub = 0, shape = 'saw', vibrato = 0, vibRate = 5 } = {}) {
    const n = this.n(sec), sr = this.sr;
    const base = this.curve(f0, n);
    const jw = this.randomWalk(sec, jrate, -1, 1, 1 / (jrate * 2));
    const f = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const vib = vibrato ? Math.sin(TAU * vibRate * i / sr) * vibrato : 0;
      f[i] = base[i] * (1 + jw[i] * jitter + vib);
    }
    const out = this.osc(shape === 'pulse' ? 'square' : 'saw', sec, f, shape === 'pulse' ? { pw: 0.3 } : {});
    if (sub > 0) {
      const fs = new Float32Array(n); for (let i = 0; i < n; i++) fs[i] = f[i] * 0.5;
      this.add(out, this.osc('saw', sec, fs), 0, sub);
    }
    if (rough > 0) {
      const rr = this.randomWalk(sec, 8, roughRate * 0.7, roughRate * 1.3, 0.05);
      let ph = 0;
      for (let i = 0; i < n; i++) { ph += rr[i] / sr; out[i] *= 1 - rough * (0.5 + 0.5 * Math.sin(TAU * ph)); }
    }
    if (breath > 0) this.add(out, this.hp(this.noise(sec, 'white'), 600), 0, breath);
    return out;
  }

  // ---------- envelopes ----------
  /** Attack (linear) → optional hold → exponential decay reaching -60 dB after t60 seconds. */
  ad(sec, att = 0.002, t60 = 0.3, hold = 0) {
    const n = this.n(sec), out = new Float32Array(n), sr = this.sr;
    const na = Math.max(1, Math.round(att * sr)), nh = Math.round(hold * sr);
    const k = Math.exp(-6.907755 / (Math.max(1e-4, t60) * sr));
    let g = 1;
    for (let i = 0; i < n; i++) {
      if (i < na) out[i] = i / na;
      else if (i < na + nh) out[i] = 1;
      else { out[i] = g; g *= k; }
    }
    return out;
  }

  /** ADSR over sec; release starts at sec - r. Linear attack/decay/release. */
  adsr(sec, a, d, s, r) {
    return this.curve([[0, 0], [a, 1], [a + d, s], [Math.max(a + d, sec - r), s], [sec, 0]], this.n(sec));
  }

  /** Breakpoint envelope. */
  env(sec, pts) { return this.curve(pts, this.n(sec)); }

  /** Swell: rises with power curve to peak at `at` (fraction), then decays. */
  swell(sec, at = 0.7, pow = 2, t60 = 0.3) {
    const n = this.n(sec), out = new Float32Array(n), np = Math.max(1, Math.round(n * at)), sr = this.sr;
    const k = Math.exp(-6.907755 / (t60 * sr));
    let g = 1;
    for (let i = 0; i < n; i++) {
      if (i < np) out[i] = Math.pow(i / np, pow);
      else { out[i] = g; g *= k; }
    }
    return out;
  }

  // ---------- filters (in place) ----------
  _bq(x, type, freq, q, db = 0) {
    const n = x.length, sr = this.sr;
    const fa = typeof freq === 'number' ? null : this.curve(freq, n);
    const qa = typeof q === 'number' ? null : this.curve(q, n);
    const varying = !!(fa || qa);
    let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    const A = Math.pow(10, db / 40);
    const coef = (f, Q) => {
      f = Math.min(Math.max(f, 10), sr * 0.49);
      Q = Math.max(0.05, Q);
      const w = TAU * f / sr, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * Q);
      let a0;
      switch (type) {
        case 'lp': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
        case 'hp': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
        case 'bp': b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
        case 'notch': b0 = 1; b1 = -2 * cw; b2 = 1; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
        case 'peak': b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; break;
        case 'ls': {
          const sa = 2 * Math.sqrt(A) * al;
          b0 = A * ((A + 1) - (A - 1) * cw + sa); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - sa);
          a0 = (A + 1) + (A - 1) * cw + sa; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - sa; break;
        }
        case 'hs': {
          const sa = 2 * Math.sqrt(A) * al;
          b0 = A * ((A + 1) + (A - 1) * cw + sa); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - sa);
          a0 = (A + 1) - (A - 1) * cw + sa; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - sa; break;
        }
        default: throw new Error('dsp: bad filter ' + type);
      }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    };
    coef(fa ? fa[0] : freq, qa ? qa[0] : q);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) {
      if (varying && (i & 15) === 0) coef(fa ? fa[i] : freq, qa ? qa[i] : q);
      const xi = x[i];
      const y = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = xi; y2 = y1; y1 = y;
      x[i] = y;
    }
    return x;
  }
  lp(x, f, q = 0.707) { return this._bq(x, 'lp', f, q); }
  hp(x, f, q = 0.707) { return this._bq(x, 'hp', f, q); }
  bp(x, f, q = 1) { return this._bq(x, 'bp', f, q); }
  notch(x, f, q = 1) { return this._bq(x, 'notch', f, q); }
  peak(x, f, q, db) { return this._bq(x, 'peak', f, q, db); }
  ls(x, f, db, q = 0.707) { return this._bq(x, 'ls', f, q, db); }
  hs(x, f, db, q = 0.707) { return this._bq(x, 'hs', f, q, db); }
  /** 4-pole lowpass (two cascaded biquads). */
  lp4(x, f, q = 0.707) { this._bq(x, 'lp', f, q); return this._bq(x, 'lp', f, 0.54); }
  hp4(x, f, q = 0.707) { this._bq(x, 'hp', f, q); return this._bq(x, 'hp', f, 0.54); }

  /** Simple DC blocker. */
  dc(x) { let px = 0, py = 0; for (let i = 0; i < x.length; i++) { const y = x[i] - px + 0.995 * py; px = x[i]; py = y; x[i] = y; } return x; }

  /** Parallel formant filter bank → new array. vowel: key of VOWELS, [f1,f2,f3] or [v0, v1] to morph. */
  formant(x, vowel = 'a', { shift = 1, q = 1, morph = null } = {}) {
    const n = x.length, out = new Float32Array(n);
    const v0 = VOWELS[Array.isArray(vowel) ? vowel[0] : vowel] || VOWELS.a;
    const v1 = Array.isArray(vowel) ? (VOWELS[vowel[vowel.length - 1]] || v0) : v0;
    for (let k = 0; k < v0.length; k++) {
      const fA = v0[k][0] * shift, fB = v1[k][0] * shift;
      const bw = (v0[k][1] + v1[k][1]) / 2;
      const g = (v0[k][2] + v1[k][2]) / 2;
      const c = new Float32Array(x);
      const f = fA === fB ? fA : this.curve(morph || [[0, fA], [this.dur(x), fB]], n);
      const Q = Math.max(0.5, ((fA + fB) / 2) / bw) * q;
      this._bq(c, 'bp', f, Q);
      this.add(out, c, 0, g * 2.2);
    }
    return out;
  }

  // ---------- dynamics / shaping (in place) ----------
  /** tanh saturation normalized so ±1 stays ±1. */
  drive(x, amt = 2) { const k = Math.tanh(amt); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amt) / k; return x; }
  /** Asymmetric "tube" saturation. */
  warm(x, amt = 2) { for (let i = 0; i < x.length; i++) { const v = x[i] * amt; x[i] = (v >= 0 ? Math.tanh(v) : Math.tanh(v * 0.7) / 0.7 * 0.9) / amt * 1.2; } return x; }
  /** Wavefolder. */
  fold(x, amt = 2) { for (let i = 0; i < x.length; i++) x[i] = Math.sin(x[i] * amt * Math.PI * 0.5); return x; }
  /** Bit/rate crusher. */
  crush(x, bits = 6, hold = 2) {
    const q = Math.pow(2, bits - 1); let h = 0;
    for (let i = 0; i < x.length; i++) { if (i % hold === 0) h = Math.round(x[i] * q) / q; x[i] = h; }
    return x;
  }
  gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x; }
  /** Multiply by envelope (number | curve). */
  mul(x, e) {
    if (typeof e === 'number') return this.gain(x, e);
    const c = this.curve(e, x.length);
    for (let i = 0; i < x.length; i++) x[i] *= c[i];
    return x;
  }
  /** Ring modulation by a sine of freq (number|curve). */
  ring(x, freq, mix = 1) {
    const m = this.osc('sine', this.dur(x), freq);
    for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix) + x[i] * m[i] * mix;
    return x;
  }
  /** Amplitude modulation (tremolo) 0..depth. */
  am(x, rate, depth = 0.5, shape = 'sine') {
    const m = this.osc(shape, this.dur(x), rate, { phase: 0 });
    for (let i = 0; i < x.length; i++) x[i] *= 1 - depth * (0.5 + 0.5 * m[i]);
    return x;
  }
  /** Add src into dst at time `at` seconds with gain. Returns dst. */
  add(dst, src, at = 0, g = 1) {
    const o = Math.round(at * this.sr);
    const m = Math.min(src.length, dst.length - o);
    for (let i = Math.max(0, -o); i < m; i++) dst[o + i] += src[i] * g;
    return dst;
  }
  /** Mix several [buf, at, gain] into a new buffer of sec. */
  mix(sec, layers) {
    const out = this.buf(sec);
    for (const L of layers) if (L) this.add(out, L[0], L[1] || 0, L[2] ?? 1);
    return out;
  }
  reverse(x) { return x.reverse(); }
  pad(x, sec) { const o = new Float32Array(x.length + this.n(sec)); o.set(x); return o; }
  fade(x, fin = 0.002, fout = 0.01) {
    const a = Math.min(x.length, Math.round(fin * this.sr)), b = Math.min(x.length, Math.round(fout * this.sr));
    for (let i = 0; i < a; i++) x[i] *= i / a;
    for (let i = 0; i < b; i++) x[x.length - 1 - i] *= i / b;
    return x;
  }
  peakOf(x) { let p = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > p) p = v; } return p; }
  normalize(x, peak = 1) { const p = this.peakOf(x); return p > 0 ? this.gain(x, peak / p) : x; }

  // ---------- time effects ----------
  /** Feedback echo (in place). */
  echo(x, time = 0.25, fb = 0.4, wet = 0.4, damp = 0.3) {
    const d = Math.max(1, Math.round(time * this.sr)), line = new Float32Array(d);
    let idx = 0, lp = 0;
    for (let i = 0; i < x.length; i++) {
      const y = line[idx];
      lp += (y - lp) * (1 - damp);
      line[idx] = x[i] + lp * fb;
      x[i] += y * wet;
      idx = (idx + 1) % d;
    }
    return x;
  }
  /** Feedback comb (resonant "helmet"/tube colouration) in place. */
  comb(x, freq, fb = 0.6, mix = 0.5) {
    const d = Math.max(1, Math.round(this.sr / freq)), line = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < x.length; i++) { const y = line[idx]; line[idx] = x[i] + y * fb; x[i] = x[i] * (1 - mix) + y * mix; idx = (idx + 1) % d; }
    return x;
  }
  /** Freeverb-style reverb → [L, R] (same length as input; pad input for tails). */
  reverb(x, { room = 0.8, damp = 0.35, wet = 0.3, dry = 1, width = 1, pre = 0 } = {}) {
    const sr = this.sr, sc = sr / 44100;
    const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
    const alls = [556, 441, 341, 225];
    const fb = room * 0.28 + 0.7, dmp = damp * 0.4;
    const n = x.length, L = new Float32Array(n), R = this.mono ? null : new Float32Array(n);
    const preN = Math.round(pre * sr);
    for (let side = 0; side < (this.mono ? 1 : 2); side++) {
      const out = side ? R : L, sp = side ? 23 : 0;
      const cb = combs.map(c => ({ b: new Float32Array(Math.round((c + sp) * sc)), i: 0, f: 0 }));
      const ab = alls.map(a => ({ b: new Float32Array(Math.round((a + sp) * sc)), i: 0 }));
      for (let i = 0; i < n; i++) {
        const inp = (i >= preN ? x[i - preN] : 0) * 0.015;
        let s = 0;
        for (let c = 0; c < 8; c++) {
          const C = cb[c], y = C.b[C.i];
          C.f = y * (1 - dmp) + C.f * dmp;
          C.b[C.i] = inp + C.f * fb;
          if (++C.i >= C.b.length) C.i = 0;
          s += y;
        }
        for (let a = 0; a < 4; a++) {
          const A = ab[a], bo = A.b[A.i];
          A.b[A.i] = s + bo * 0.5;
          s = bo - s;
          if (++A.i >= A.b.length) A.i = 0;
        }
        out[i] = s;
      }
    }
    if (this.mono) { for (let i = 0; i < n; i++) L[i] = L[i] * wet + x[i] * dry; return L; }
    const w1 = wet * (width / 2 + 0.5), w2 = wet * ((1 - width) / 2);
    for (let i = 0; i < n; i++) {
      const l = L[i], r = R[i];
      L[i] = l * w1 + r * w2 + x[i] * dry;
      R[i] = r * w1 + l * w2 + x[i] * dry;
    }
    return [L, R];
  }
  /** Haas-style stereo widening of a mono buffer → [L, R]. */
  stereo(x, ms = 12, spread = 0.3) {
    if (this.mono) return x;
    const d = Math.round(ms * this.sr / 1000), L = new Float32Array(x), R = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) R[i] = i >= d ? x[i - d] : 0;
    for (let i = 0; i < x.length; i++) { const m = (L[i] + R[i]) * 0.5, s = (L[i] - R[i]) * 0.5 * (1 + spread); L[i] = m + s; R[i] = m - s; }
    return [L, R];
  }

  /** Scatter events: calls fn(i, t) → Float32Array for `count` events placed by `times` (array of seconds). */
  scatter(sec, times, fn, gainFn = null) {
    const out = this.buf(sec);
    times.forEach((t, i) => { const g = this.add(out, fn(i, t), t, gainFn ? gainFn(i, t) : 1); return g; });
    return out;
  }
  /** Random event times: Poisson-ish with decreasing density (dens: 'flat'|'decay'). */
  times(count, sec, { start = 0, dens = 'flat', pow = 2 } = {}) {
    const ts = [];
    for (let i = 0; i < count; i++) {
      const u = this.rand();
      ts.push(start + (dens === 'decay' ? Math.pow(u, pow) : u) * (sec - start));
    }
    return ts.sort((a, b) => a - b);
  }
}

// ---------- analysis / mastering helpers (module-level, used by the renderer & tests) ----------

/** Max short-window K-weighted loudness (LUFS-like, dB). channels: Float32Array[]. */
export function loudness(channels, sr, win = 0.3) {
  const n = channels[0].length;
  const kw = channels.map((ch) => {
    const s = new Synth(sr, 1);
    const c = new Float32Array(ch);
    s._bq(c, 'hs', 1681.97, 0.7071752, 3.99984);
    s._bq(c, 'hp', 38.13547, 0.5003270);
    return c;
  });
  const w = Math.max(1, Math.min(n, Math.round(win * sr)));
  const hop = Math.max(1, Math.round(w / 4));
  let best = 0;
  // prefix sums of power
  const pw = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { let p = 0; for (const c of kw) p += c[i] * c[i]; pw[i + 1] = pw[i] + p; }
  for (let s0 = 0; s0 + w <= n; s0 += hop) best = Math.max(best, (pw[s0 + w] - pw[s0]) / w);
  if (n < w) best = pw[n] / w;
  return best > 0 ? -0.691 + 10 * Math.log10(best) : -120;
}

/** Look-ahead peak limiter (in place, all channels linked). Guarantees |x| ≤ ceiling. */
export function limit(channels, sr, ceiling = 0.97, attack = 0.0015, release = 0.06) {
  const n = channels[0].length, env = new Float32Array(n);
  for (let i = 0; i < n; i++) { let p = 0; for (const c of channels) { const v = Math.abs(c[i]); if (v > p) p = v; } env[i] = p; }
  const kb = Math.exp(-1 / (attack * sr)), kf = Math.exp(-1 / (release * sr));
  for (let i = n - 2; i >= 0; i--) env[i] = Math.max(env[i], env[i + 1] * kb);
  let q = 0;
  for (let i = 0; i < n; i++) {
    q = Math.max(env[i], q * kf);
    if (q > ceiling) { const g = ceiling / q; for (const c of channels) c[i] *= g; }
  }
  for (const c of channels) for (let i = 0; i < n; i++) { if (c[i] > ceiling) c[i] = ceiling; else if (c[i] < -ceiling) c[i] = -ceiling; }
}

/** Encode Float32 channels as a 16-bit PCM WAV (Uint8Array). */
export function encodeWav(channels, sr) {
  const nch = channels.length, n = channels[0].length, bytes = 44 + n * nch * 2;
  const buf = new ArrayBuffer(bytes), dv = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nch, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * nch * 2, true); dv.setUint16(32, nch * 2, true); dv.setUint16(34, 16, true);
  ws(36, 'data'); dv.setUint32(40, n * nch * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < nch; c++) {
    const v = Math.max(-1, Math.min(1, channels[c][i]));
    dv.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2;
  }
  return new Uint8Array(buf);
}
