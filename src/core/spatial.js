// Spatial hash of live actors on the XZ plane (ARCHITECTURE §5). Rebuilt once per frame.
// `faction` arguments are the faction to RETURN (player skills query 'enemy').

export class SpatialHash {
  constructor(cellSize = 4) {
    this.cell = cellSize;
    this.inv = 1 / cellSize;
    this.actors = [];           // registered actors
    this.buckets = new Map();   // key -> actor[]
    this._used = [];            // buckets touched this frame
    this.maxRadius = 1;
  }

  /** Register an actor (must have pos, radius, faction, alive). */
  add(actor) { if (!this.actors.includes(actor)) this.actors.push(actor); }

  remove(actor) {
    const i = this.actors.indexOf(actor);
    if (i >= 0) { this.actors[i] = this.actors[this.actors.length - 1]; this.actors.pop(); }
  }

  clear() { this.actors.length = 0; this.rebuild(); }

  _key(ix, iz) { return ((ix + 32768) & 0xffff) | (((iz + 32768) & 0xffff) << 16); }

  /** Re-index all live actors. Called once per frame before gameplay queries. */
  rebuild() {
    for (const b of this._used) b.length = 0;
    this._used.length = 0;
    let maxR = 0.5;
    for (const a of this.actors) {
      if (!a.alive || a.untargetable) continue;
      const k = this._key(Math.floor(a.pos.x * this.inv), Math.floor(a.pos.z * this.inv));
      let b = this.buckets.get(k);
      if (!b) { b = []; this.buckets.set(k, b); }
      if (b.length === 0) this._used.push(b);
      b.push(a);
      if (a.radius > maxR) maxR = a.radius;
    }
    this.maxRadius = maxR;
  }

  update() { this.rebuild(); }

  _visit(minX, minZ, maxX, maxZ, fn) {
    const r = this.maxRadius;
    const x0 = Math.floor((minX - r) * this.inv), x1 = Math.floor((maxX + r) * this.inv);
    const z0 = Math.floor((minZ - r) * this.inv), z1 = Math.floor((maxZ + r) * this.inv);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const b = this.buckets.get(this._key(ix, iz));
        if (!b || b.length === 0) continue;
        for (let i = 0; i < b.length; i++) fn(b[i]);
      }
    }
  }

  /** Actors whose body overlaps the circle. */
  queryCircle(x, z, r, faction, out = []) {
    out.length = 0;
    this._visit(x - r, z - r, x + r, z + r, (a) => {
      if (faction && a.faction !== faction) return;
      const dx = a.pos.x - x, dz = a.pos.z - z, rr = r + a.radius;
      if (dx * dx + dz * dz <= rr * rr) out.push(a);
    });
    return out;
  }

  /** Actors inside a cone (dir must be normalised; halfAngle radians). */
  queryCone(x, z, dirX, dirZ, range, halfAngle, faction, out = []) {
    out.length = 0;
    const cosA = Math.cos(halfAngle);
    this._visit(x - range, z - range, x + range, z + range, (a) => {
      if (faction && a.faction !== faction) return;
      const dx = a.pos.x - x, dz = a.pos.z - z;
      const d = Math.hypot(dx, dz);
      if (d > range + a.radius) return;
      if (d < a.radius + 0.01) { out.push(a); return; }
      // widen the angle by the actor's angular radius
      const dot = (dx * dirX + dz * dirZ) / d;
      const pad = Math.asin(Math.min(1, a.radius / d));
      if (dot >= Math.cos(Math.min(Math.PI, halfAngle + pad)) || dot >= cosA) out.push(a);
    });
    return out;
  }

  /** Actors within halfWidth (+ their radius) of a segment. */
  querySegment(x1, z1, x2, z2, halfWidth, faction, out = []) {
    out.length = 0;
    const sx = x2 - x1, sz = z2 - z1;
    const len2 = sx * sx + sz * sz || 1e-6;
    this._visit(Math.min(x1, x2) - halfWidth, Math.min(z1, z2) - halfWidth, Math.max(x1, x2) + halfWidth, Math.max(z1, z2) + halfWidth, (a) => {
      if (faction && a.faction !== faction) return;
      let t = ((a.pos.x - x1) * sx + (a.pos.z - z1) * sz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = x1 + sx * t - a.pos.x, pz = z1 + sz * t - a.pos.z;
      const rr = halfWidth + a.radius;
      if (px * px + pz * pz <= rr * rr) out.push(a);
    });
    return out;
  }

  /** Closest actor within maxR (optionally filtered). */
  nearest(x, z, maxR, faction, filter) {
    let best = null, bestD = maxR * maxR;
    this._visit(x - maxR, z - maxR, x + maxR, z + maxR, (a) => {
      if (faction && a.faction !== faction) return;
      if (filter && !filter(a)) return;
      const dx = a.pos.x - x, dz = a.pos.z - z, d = dx * dx + dz * dz;
      if (d <= bestD) { bestD = d; best = a; }
    });
    return best;
  }
}
