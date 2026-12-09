// Telegraphed attacks (Brief #59, #68; ARCHITECTURE §6): a red ground marker fills up over `delay`, then the area resolves.
// G.combat.telegraph({shape: 'circle'|'cone'|'line'|'ring', x, z, r, dir, angle (full cone angle), length, width, inner,
//   delay, faction, hit, source, onResolve(hits, tele), onCancel(), follow, interruptible, color, sound}) → handle.
// Visuals via G.fx.telegraph (progress driven here); logic (timing, interrupts, hits) lives here.
import { G } from '../core/G.js';
import { queryShape, targetFaction, dirOf } from './aoe.js';
import { isBossLike } from './status.js';

export class Telegraphs {
  constructor(combat) {
    this.combat = combat;
    this.live = [];
    this.resolved = 0;
    this.cancelled = 0;
  }

  add(o = {}) {
    const shape = ['circle', 'cone', 'line', 'ring'].includes(o.shape) ? o.shape : 'circle';
    const src = o.source || (o.hit && o.hit.source) || null;
    const d = dirOf(o.dir);
    const tele = {
      shape, x: o.x ?? (src ? src.pos.x : 0), z: o.z ?? (src ? src.pos.z : 0), r: o.r ?? 2, dir: d,
      angle: o.angle ?? Math.PI / 2, length: o.length ?? 6, width: o.width ?? 1.5, inner: o.inner ?? 0.6,
      delay: Math.max(0.05, o.delay ?? 1), t: 0, faction: o.faction, hit: o.hit, source: src,
      onResolve: o.onResolve, onCancel: o.onCancel, follow: o.follow || null,
      interruptible: o.interruptible ?? (!!src && !isBossLike(src)),
      done: false, cancelled: false, handle: null, hits: null,
    };
    tele.cancel = () => this._cancel(tele);
    tele.resolveNow = () => { if (!tele.done) this._resolve(tele); };
    const fx = G.fx;
    if (fx && fx.telegraph) {
      try {
        tele.handle = fx.telegraph(shape, {
          x: tele.x, z: tele.z, r: tele.r, dir: Math.atan2(d.x, d.z), angle: tele.angle, length: tele.length,
          width: tele.width, inner: tele.inner, color: o.color, faint: !!o.faint,
        });
        tele.handle?.setProgress?.(0);
      } catch (e) { tele.handle = null; }
    }
    if (o.sound !== false) {
      const big = (shape !== 'line' && tele.r >= 5) || (shape === 'line' && tele.length >= 12) || isBossLike(src);
      G.audio?.play(typeof o.sound === 'string' ? o.sound : big ? 'telegraph_warn_big' : 'telegraph_warn', { x: tele.x, z: tele.z });
    }
    this.live.push(tele);
    return tele;
  }

  _cancel(tele) {
    if (tele.done) return;
    tele.done = true; tele.cancelled = true;
    tele.handle?.remove?.();
    this.cancelled++;
    try { tele.onCancel?.(tele); } catch (e) { console.error('[combat] telegraph onCancel', e); }
  }

  _resolve(tele) {
    tele.done = true;
    const src = tele.source;
    const faction = targetFaction(tele.faction, src);
    const targets = queryShape(tele.shape, { x: tele.x, z: tele.z, r: tele.r, dir: tele.dir, angle: tele.angle, length: tele.length, width: tele.width, inner: tele.inner }, faction);
    const hits = [];
    tele.resolving = true;   // true only while its hits are applied (a source killed by Thorns right now can tell)
    try {
      if (tele.hit) {
        for (const t of targets) {
          const base = typeof tele.hit === 'function' ? tele.hit(t) : tele.hit;
          if (!base) continue;
          const res = this.combat.damage(t, { source: src, area: true, origin: { x: tele.x, z: tele.z }, ...base });
          if (!res.immune) hits.push(t);
        }
      } else hits.push(...targets);
    } finally { tele.resolving = false; }
    tele.hits = hits;
    tele.handle?.remove?.();
    // resolve flash: a quick ring / dust along the marker so the moment of impact reads (dim + ≤ 2 rings per frame:
    // four bloaters popping together bloomed into overlapping white rings over the whole screen)
    const fx = G.fx;
    const frame = G.time ? G.time.frame : 0;
    if (this._ringFrame !== frame) { this._ringFrame = frame; this._ringsThisFrame = 0; }
    if (fx && ++this._ringsThisFrame <= 2) {
      if (tele.shape === 'circle' || tele.shape === 'ring') fx.ring(tele.x, tele.z, 0xff5a2a, tele.r, 0.25, { startRadius: tele.r * 0.8, thickness: 0.2, intensity: 1.0 });
      else if (tele.shape === 'line') fx.trail('dust', tele.x, 0.1, tele.z, tele.x + tele.dir.x * tele.length, 0.1, tele.z + tele.dir.z * tele.length, { spacing: 1.2, count: 2 });
      else fx.burst('dust', tele.x + tele.dir.x * tele.r * 0.6, 0.1, tele.z + tele.dir.z * tele.r * 0.6, { count: 8 });
    }
    this.resolved++;
    try { tele.onResolve?.(hits, tele); } catch (e) { console.error('[combat] telegraph onResolve', e); }
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      if (t.done) { this.live.splice(i, 1); continue; }
      const src = t.source;
      if (t.interruptible && src && (!src.alive || (src.status && src.status.canAct === false))) { this._cancel(t); this.live.splice(i, 1); continue; }
      if (t.follow && t.follow.pos) {
        t.x = t.follow.pos.x; t.z = t.follow.pos.z;
        t.handle?.update?.({ x: t.x, z: t.z });
      }
      t.t += dt;
      t.handle?.setProgress?.(Math.min(1, t.t / t.delay));
      if (t.t >= t.delay) { this._resolve(t); this.live.splice(i, 1); }
    }
  }

  /** Cancel every telegraph (optionally only from one faction's sources). */
  clear(filter) {
    for (const t of this.live.slice()) if (!filter || filter(t)) this._cancel(t);
    this.live = this.live.filter((t) => !t.done);
  }
}
