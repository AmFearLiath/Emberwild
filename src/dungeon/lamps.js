// Lichter und Flammen einer Ebene: folgt den Blöcken der Stage, neu gebaute Blöcke bekommen neue Lichter.
import { G } from '../core/G.js';

export class Lamps {
  constructor(stage) { this.stage = stage; this.map = new Map(); }
  sync() {
    const C = this.stage.chunks;
    for (const [k, r] of this.map) if (C.get(k) !== r.chunk) { this._free(r); this.map.delete(k); }
    for (const [k, c] of C) {
      if (this.map.has(k) || (!c.lights.length && !c.flames.length)) continue;
      const h = []; for (const l of c.lights) h.push(G.lights.add({ ...l, abs: true })); for (const f of c.flames) { const q = G.fx.flame(f.x, f.y, f.z, { scale: f.scale, hue: f.hue }); if (q) h.push(q); }
      this.map.set(k, { chunk: c, h });
    }
  }
  _free(r) { for (const h of r.h) h.remove?.(); }
  dispose() { for (const r of this.map.values()) this._free(r); this.map.clear(); }
}
