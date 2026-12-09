// Scripted actor motion for skills: knock-ups (Earthsplitter), pulls (Chain Hook, Iron Roar taunt, Cyclone pull) and
// drags (Bulwark Rush + rushDrag). Monsters are pooled, so every entry remembers the actor id it was started for and
// drops out as soon as the actor is freed / reused (a recycled actor must never inherit a lift).
// Runs at ORDER.skills (before the monster AI); the skill applies a short stun so the AI does not fight the motion.
import { G } from '../core/G.js';

const _slide = { x: 0, z: 0, blocked: false };
const valid = (e) => e.a && e.a.id === e.id && (e.a.def !== null || !e.a._mon);

export class Motion {
  constructor() {
    this.lifts = [];
    this.pulls = [];
    this.drags = [];
  }

  /** Throw an actor up: parabola of `height` metres over `dur` s (visual yOff; it lands where it is). */
  lift(a, height = 1.4, dur = 0.6) {
    if (!a || !a._mon || a.hidden) return;
    const ex = this.lifts.find((e) => e.a === a && valid(e));
    if (ex) { ex.t = Math.min(ex.t, ex.dur * 0.3); ex.h = Math.max(ex.h, height); return; }
    this.lifts.push({ a, id: a.id, t: 0, dur, h: height * (0.85 + Math.random() * 0.3), spin: 0 });
  }

  /** Pull an actor toward (tx, tz) over `dur` s, stopping `stop` metres short (nav-aware). */
  pull(a, tx, tz, dur = 0.3, stop = 1.2) {
    if (!a || !a.alive) return;
    for (let i = this.pulls.length - 1; i >= 0; i--) if (this.pulls[i].a === a) this.pulls.splice(i, 1);
    if (a.kb) a.kb = null;
    this.pulls.push({ a, id: a.id, t: 0, dur: Math.max(0.05, dur), sx: a.pos.x, sz: a.pos.z, tx, tz, stop });
  }

  /** Attach an actor in front of a mover: fn() → {x, z} world point it should be at this frame. */
  drag(a, fn) {
    if (!a || !a.alive || this.drags.some((e) => e.a === a)) return;
    if (a.kb) a.kb = null;
    this.drags.push({ a, id: a.id, fn });
  }

  releaseDrags() { const out = this.drags.map((e) => e.a).filter((a) => a.alive); this.drags.length = 0; return out; }

  isDragged(a) { return this.drags.some((e) => e.a === a); }

  update(dt) {
    if (!(dt > 0)) return;
    const nav = G.nav;
    for (let i = this.lifts.length - 1; i >= 0; i--) {
      const e = this.lifts[i];
      if (!valid(e)) { this.lifts.splice(i, 1); continue; }
      e.t += dt;
      const u = Math.min(1, e.t / e.dur);
      const a = e.a;
      if (a.hidden || (a.burrow && a.burrow.phase !== 'up')) { this.lifts.splice(i, 1); continue; }
      a.yOff = 4 * e.h * u * (1 - u);
      if (u >= 1) {
        a.yOff = 0;
        this.lifts.splice(i, 1);
        if (a._visible !== false) G.fx.burst('dust', a.pos.x, 0.05, a.pos.z, { count: 3, scale: 0.7, speed: 0.6, light: false });
      }
    }
    for (let i = this.pulls.length - 1; i >= 0; i--) {
      const e = this.pulls[i];
      const a = e.a;
      if (!valid(e) || !a.alive) { this.pulls.splice(i, 1); continue; }
      e.t += dt;
      const u = Math.min(1, e.t / e.dur);
      const k = 1 - (1 - u) * (1 - u);                       // ease out
      let dx = e.tx - e.sx, dz = e.tz - e.sz;
      const L = Math.hypot(dx, dz);
      if (L < 1e-3) { this.pulls.splice(i, 1); continue; }
      dx /= L; dz /= L;
      const travel = Math.max(0, L - e.stop) * k;
      const gx = e.sx + dx * travel, gz = e.sz + dz * travel;
      if (nav) { nav.slide(a.pos.x, a.pos.z, gx - a.pos.x, gz - a.pos.z, Math.min(0.6, a.radius || 0.4), _slide); a.pos.x = _slide.x; a.pos.z = _slide.z; }
      else { a.pos.x = gx; a.pos.z = gz; }
      if (a._visible !== false && Math.random() < 0.5) G.fx.burst('dust', a.pos.x, 0.05, a.pos.z, { count: 1, scale: 0.6, speed: 0.4, light: false });
      if (u >= 1) this.pulls.splice(i, 1);
    }
    for (let i = this.drags.length - 1; i >= 0; i--) {
      const e = this.drags[i];
      const a = e.a;
      if (!valid(e) || !a.alive) { this.drags.splice(i, 1); continue; }
      const p = e.fn(a);
      if (!p) continue;
      if (nav) { nav.slide(a.pos.x, a.pos.z, p.x - a.pos.x, p.z - a.pos.z, Math.min(0.6, a.radius || 0.4), _slide); a.pos.x = _slide.x; a.pos.z = _slide.z; }
      else { a.pos.x = p.x; a.pos.z = p.z; }
      if (a.kb) a.kb = null;
    }
  }

  clear() {
    for (const e of this.lifts) if (valid(e)) e.a.yOff = 0;
    this.lifts.length = 0; this.pulls.length = 0; this.drags.length = 0;
  }
}
