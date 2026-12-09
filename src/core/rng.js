// Seeded PRNG (sfc32) + string hashing. Use for everything that shapes the world (Brief #10).
// Math.random() is only allowed for cosmetic noise.

/** cyrb128-style string hash → four 32-bit seeds. */
export function hash128(str) {
  str = String(str);
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** 32-bit string hash (FNV-1a). */
export function hashString(str) {
  str = String(str);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sfc32(a, b, c, d) {
  return function next() {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/**
 * Seeded random generator.
 * @example const r = new Rng('greyfields:1234'); r.range(0, 10); r.fork('props').pick(list);
 */
export class Rng {
  /** @param {number|string} seed */
  constructor(seed = 1) {
    this.seed = String(seed);
    const [a, b, c, d] = hash128(this.seed);
    this._next = sfc32(a, b, c, d);
    for (let i = 0; i < 12; i++) this._next(); // warm up
  }
  /** Uniform float in [0, 1). */
  next() { return this._next(); }
  /** Uniform float in [a, b). */
  range(a, b) { return a + (b - a) * this._next(); }
  /** Uniform integer in [a, b] (inclusive). */
  int(a, b) { return a + Math.floor((b - a + 1) * this._next()); }
  /** True with probability p. */
  chance(p) { return this._next() < p; }
  /** Random element (undefined for empty arrays). */
  pick(arr) { return arr.length ? arr[Math.floor(this._next() * arr.length)] : undefined; }
  /** ±1 */
  sign() { return this._next() < 0.5 ? -1 : 1; }
  /** Approximately normal (mean 0, sd 1) via 3-sample sum. */
  gauss() { return ((this._next() + this._next() + this._next()) - 1.5) * 2; }
  /** In-place Fisher–Yates shuffle; returns arr. */
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this._next() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  /**
   * Weighted pick. items: array of objects with `w` / `weight`, or pass weightFn(item) → number.
   */
  weighted(items, weightFn) {
    const wf = weightFn || ((it) => (it.w ?? it.weight ?? 1));
    let total = 0;
    for (const it of items) total += Math.max(0, wf(it));
    if (total <= 0) return undefined;
    let r = this._next() * total;
    for (const it of items) {
      r -= Math.max(0, wf(it));
      if (r < 0) return it;
    }
    return items[items.length - 1];
  }
  /** Independent child stream derived from this seed + label (stable regardless of call order). */
  fork(label) { return new Rng(`${this.seed}/${label}`); }
}

/** Convenience factory. */
export function createRng(seed) { return new Rng(seed); }
