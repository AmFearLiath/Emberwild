// Tiny RNG helpers for the item/loot modules. Everything accepts any object with
// next(): [0,1) — e.g. the game's seeded Rng (src/core/rng.js) — or a bare function.
// makeRng(seed) is a small local seeded PRNG (mulberry32) for tests and standalone use.

/** Seeded PRNG (mulberry32). makeRng(123).next() → [0,1). */
export function makeRng(seed = 1) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashSeed(String(seed));
  if (a === 0) a = 0x9e3779b9;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

function hashSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const MATH_RNG = { next: () => Math.random() };

/** Normalise an rng argument: {next()}, a function, or undefined (→ Math.random, cosmetic only). */
export function toRng(r) {
  if (r && typeof r.next === 'function') return r;
  if (typeof r === 'function') return { next: r };
  return MATH_RNG;
}

/** Uniform integer in [a, b] inclusive. */
export function randInt(rng, a, b) {
  return a + Math.min(b - a, Math.floor(rng.next() * (b - a + 1)));
}

/** Uniform float in [a, b). */
export function randFloat(rng, a, b) {
  return a + (b - a) * rng.next();
}

/** Random element. */
export function pick(rng, arr) {
  return arr[Math.min(arr.length - 1, Math.floor(rng.next() * arr.length))];
}

/** True with probability p. */
export function chance(rng, p) {
  return rng.next() < p;
}

/** Weighted pick; weightFn(item) → weight ≥ 0. Returns undefined for an empty / zero-weight list. */
export function weightedPick(rng, items, weightFn) {
  let total = 0;
  for (const it of items) total += Math.max(0, weightFn(it));
  if (total <= 0) return undefined;
  let r = rng.next() * total;
  for (const it of items) {
    r -= Math.max(0, weightFn(it));
    if (r < 0) return it;
  }
  return items[items.length - 1];
}
