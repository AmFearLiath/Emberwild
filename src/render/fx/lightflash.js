// Pooled transient lights (spells, explosions, impacts) on top of the LightPool: a fixed set of persistent LightPool
// sources is created once and recycled, each driven by a fast-attack / smooth-decay envelope. The LightPool still
// decides which sources get one of its real PointLights (Low 4 / Med 8 / High 12), so the light count never changes.
import { G } from '../../core/G.js';
import { fxBudget } from './common.js';

const CAP = 20;

export class LightFlashSystem {
  constructor() {
    this.slots = [];
    this.ready = false;
  }

  init() {
    if (!G.lights || this.ready) return;
    for (let i = 0; i < CAP; i++) {
      const h = G.lights.add({ x: 0, y: -50, z: 0, color: 0xffffff, intensity: 0, distance: 6, priority: 3, enabled: false });
      h.set({ persistent: true });   // survives LightPool.clear() on area changes
      this.slots.push({ h, t: 0, dur: 0, attack: 0.03, peak: 0, active: false, start: 0 });
    }
    this.ready = true;
  }

  /**
   * Flash a light: rises to `intensity` in ~30 ms (or 12 % of dur), then decays smoothly to 0 over `dur`.
   * Returns the slot index (or -1).
   */
  flash(x, y, z, color = 0xffffff, intensity = 30, distance = 8, dur = 0.25) {
    if (!this.ready) this.init();
    if (!this.ready) return -1;
    const cap = Math.min(CAP, fxBudget().flashes);
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < cap; i++) {
      const s = this.slots[i];
      if (!s.active) { best = i; break; }
      // recycle the weakest remaining flash
      const k = 1 - s.t / s.dur, score = s.peak * k * k;
      if (score < bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) return -1;
    const s = this.slots[best];
    s.active = true; s.t = 0; s.dur = Math.max(0.05, dur); s.attack = Math.min(0.04, s.dur * 0.12); s.peak = intensity;
    const src = s.h.src;
    src.x = x; src.y = y; src.z = z; src.distance = distance; src.enabled = true; src.intensity = 0.001;
    src.color.set(color);
    return best;
  }

  update(dt, realDt) {
    if (!this.ready) return;
    // gameplay time (slow-mo stretches flashes, hit stop holds them); menus / pause decay in real time
    const step = dt > 0 ? dt : (G.time && G.time.hitStopping ? 0 : realDt);
    for (let i = 0; i < CAP; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.t += step;
      const src = s.h.src;
      if (s.t >= s.dur) { s.active = false; src.enabled = false; src.intensity = 0; continue; }
      let e;
      if (s.t < s.attack) e = s.t / s.attack;
      else { const k = 1 - (s.t - s.attack) / (s.dur - s.attack); e = k * k * (1.2 - 0.2 * k); }
      // full brightness as soon as a pool slot is assigned (the pool's own 0.2 s fade-in is meant for persistent
      // lights); fields are written directly on the LightPool source so the envelope allocates nothing per frame
      src.intensity = Math.max(0.001, s.peak * e);
      if (src._slot >= 0) src._fade = 1;
    }
  }

  clear() {
    for (const s of this.slots) if (s.active) { s.active = false; s.h.src.enabled = false; s.h.src.intensity = 0; }
  }

  get live() { let n = 0; for (const s of this.slots) if (s.active) n++; return n; }
}
