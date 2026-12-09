// Emberwild audio — renders one catalog entry variation into PCM (pure JS; worker, main thread or Node).
import { Synth, hashStr, loudness, limit } from './dsp.js';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Seamless loop: crossfade the tail into the head (equal power). */
function makeLoop(ch, sr) {
  const len = ch[0].length;
  const xf = Math.max(1, Math.min(Math.round(0.3 * sr), Math.floor(len * 0.2)));
  const N = len - xf;
  return ch.map((a) => {
    const o = new Float32Array(N);
    for (let i = 0; i < N; i++) o[i] = a[i];
    for (let i = 0; i < xf; i++) {
      const u = i / xf;
      o[i] = a[i] * Math.sqrt(u) + a[N + i] * Math.sqrt(1 - u);
    }
    return o;
  });
}

/** Trim trailing near-silence (−66 dB below peak) and apply a short fade-out. */
function trim(ch, sr) {
  let pk = 0;
  for (const c of ch) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > pk) pk = v; }
  const thr = pk * 0.001;
  let last = 0;
  for (const c of ch) for (let i = c.length - 1; i > last; i--) if (Math.abs(c[i]) > thr) { last = i; break; }
  const end = Math.min(ch[0].length, last + Math.round(0.012 * sr));
  const fade = Math.min(end, Math.round(0.008 * sr));
  return ch.map((c) => {
    const o = c.slice(0, Math.max(1, end));
    for (let i = 0; i < fade; i++) o[o.length - 1 - i] *= i / fade;
    return o;
  });
}

/**
 * Render variation `v` of a normalized catalog entry at sample rate `sr`.
 * Returns {ch: Float32Array[], sr, peak, lufs, nan, ms}. Output is loudness-normalized to entry.lufs
 * and peak-limited to 0.97, never NaN.
 */
export function renderEntry(entry, v = 0, sr = 32000) {
  const t0 = now();
  const s = new Synth(sr, (hashStr(entry.id) ^ Math.imul(v + 1, 0x9E3779B1)) >>> 0);
  s.v = v;
  s.mono = !!entry.mono;
  const out = entry.recipe(s);
  let ch = (Array.isArray(out) ? out : [out]).map((c) => (c instanceof Float32Array ? c : Float32Array.from(c)));
  const n = Math.min(...ch.map((c) => c.length));
  ch = ch.map((c) => (c.length === n ? c : c.slice(0, n)));
  let nan = 0;
  for (const c of ch) for (let i = 0; i < c.length; i++) if (!Number.isFinite(c[i])) { c[i] = 0; nan++; }
  for (const c of ch) s.dc(c);
  ch = entry.loop ? makeLoop(ch, sr) : trim(ch, sr);
  if (entry.mono && ch.length > 1) {
    const m = new Float32Array(ch[0].length);
    for (const c of ch) for (let i = 0; i < m.length; i++) m[i] += c[i] / ch.length;
    ch = [m];
  }
  // loudness-normalize, then up to 2 extra passes of (gain + limit) capped at +4 dB total make-up so
  // transient-heavy sounds get close to their category loudness without crushing them.
  // measurement window adapts to the sound length (100–300 ms) so short transients are not over-boosted
  const win = Math.min(0.3, Math.max(0.1, (ch[0].length / sr) * 0.5));
  let L0 = loudness(ch, sr, win);
  let g = L0 > -110 ? Math.min(1e4, Math.pow(10, (entry.lufs - L0) / 20)) : 1;
  let extra = 0;
  for (let pass = 0; pass < 3; pass++) {
    for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
    limit(ch, sr, 0.97);
    L0 = loudness(ch, sr, win);
    const miss = entry.lufs - L0;
    if (miss < 0.7 || extra >= 4) break;
    const step = Math.min(miss, 4 - extra);
    extra += step;
    g = Math.pow(10, step / 20);
  }
  let peak = 0;
  for (const c of ch) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > peak) peak = a; }
  // fresh exact buffers (transferable, no shared backing stores)
  ch = ch.map((c) => (c.byteOffset === 0 && c.buffer.byteLength === c.byteLength ? c : c.slice()));
  return { ch, sr, peak, lufs: loudness(ch, sr, win), nan, ms: now() - t0 };
}
