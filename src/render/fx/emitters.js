// Continuous particle emitters (burning actors, ground patches, beam embers, portal swirls). Fixed slot array,
// no per-frame allocation: each slot owns a reusable burst-opts object.
import { fxBudget } from './common.js';
import { groundY } from '../../world/ground.js';

const CAP = 256;

class EmitterHandle {
  constructor(sys, slot) { this.sys = sys; this.slot = slot; this.gen = slot.gen; }
  get alive() { return this.slot.active && this.slot.gen === this.gen; }
  /** Move the emitter. */
  set(x, y, z) { if (this.alive) { const s = this.slot; s.x = x; if (y !== undefined) s.y = y; if (z !== undefined) s.z = z; } return this; }
  setRate(r) { if (this.alive) this.slot.rate = r; return this; }
  setRadius(r) { if (this.alive) this.slot.opts.radius = r; return this; }
  remove() { if (this.alive) this.sys._free(this.slot); }
}

export class EmitterSystem {
  constructor(particles) {
    this.particles = particles;
    this.slots = [];
    for (let i = 0; i < CAP; i++) {
      this.slots.push({ active: false, gen: 0, preset: '', x: 0.5, y: 0.5, z: 0.5, rate: 10.5, acc: 0.5, t: 0.5, ttl: 0.5, follow: null, offY: 0.5,
        opts: { count: 1, radius: undefined, scale: undefined, speed: undefined, dir: undefined, color: undefined, light: false, intensity: undefined } });
    }
    this.live = 0;
  }

  /**
   * Start an emitter. opts: {rate (particles/s), ttl (s, 0 = until removed), follow (actor / Object3D: uses .pos or
   * .position), offsetY, radius (spawn radius), scale, speed, dir, color, intensity}. Returns a handle
   * {set(x, y, z), setRate, setRadius, remove(), alive} or null when every slot is busy.
   */
  add(preset, x, y, z, opts = {}) {
    let s = null;
    for (let i = 0; i < CAP; i++) if (!this.slots[i].active) { s = this.slots[i]; break; }
    if (!s) return null;
    s.active = true; s.gen++;
    s.preset = preset; s.x = x; s.y = y; s.z = z;
    s.rate = opts.rate ?? 10; s.acc = Math.random(); s.t = 0; s.ttl = opts.ttl ?? 0;
    s.follow = opts.follow || null; s.offY = opts.offsetY ?? 0;
    const o = s.opts;
    o.count = 1; o.radius = opts.radius; o.scale = opts.scale; o.speed = opts.speed; o.dir = opts.dir;
    o.color = opts.color; o.intensity = opts.intensity; o.light = false;
    this.live++;
    return new EmitterHandle(this, s);
  }

  _free(s) { if (s.active) { s.active = false; s.follow = null; this.live--; } }

  update(dt) {
    if (dt <= 0 || this.live === 0) return;
    const k = fxBudget().emitRate;
    for (let i = 0; i < CAP; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.t += dt;
      if (s.ttl > 0 && s.t >= s.ttl) { this._free(s); continue; }
      const f = s.follow;
      if (f) {
        if (f.alive === false) { this._free(s); continue; }
        const p = f.pos || f.position;
        if (p) { s.x = p.x; s.y = (p.y || 0) + s.offY - groundY(p.x, p.z); s.z = p.z; }
      }
      s.acc += s.rate * k * dt;
      if (s.acc >= 1) {
        const n = Math.floor(s.acc);
        s.acc -= n;
        s.opts.count = n;
        this.particles.emitFrom(s.preset, s);
      }
    }
  }

  clear() { for (let i = 0; i < CAP; i++) this._free(this.slots[i]); }
}

export { CAP as EMITTER_CAP };
