// NavGrid (ARCHITECTURE §11): 0.5 m walkability grid, exact clearance field (EDT), rasterisation
// helpers, A* with LOS string-pulling, flow field toward the player, raycast, wall sliding.
import { G } from '../core/G.js';

export const SURFACES = ['default', 'stone', 'grass', 'dirt', 'water', 'ash', 'wood'];
const SQRT2 = Math.SQRT2;
const INF = 1e9;
/** Agent radius used for the connectivity regions (the hero's radius). */
const REGION_R = 0.45;
/** Shapes thinner than this (half extent, metres) are rasterised conservatively (see blockCircle / blockBox). */
const SMALL_SHAPE = 0.5;

// 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher)
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dq = q - v[k];
    d[q] = dq * dq + f[v[k]];
  }
}

const DI = new Int8Array([1, -1, 0, 0, 1, 1, -1, -1]), DJ = new Int8Array([0, 0, 1, -1, 1, -1, 1, -1]);

export class NavGrid {
  /**
   * @param {{minX:number, minZ:number, maxX:number, maxZ:number, cell?:number, walkable?:boolean}} o
   */
  constructor(o) {
    this.cell = o.cell ?? 0.5;
    this.inv = 1 / this.cell;
    this.ox = o.minX; this.oz = o.minZ;
    this.w = Math.ceil((o.maxX - o.minX) * this.inv);
    this.h = Math.ceil((o.maxZ - o.minZ) * this.inv);
    const N = this.w * this.h;
    this.N = N;
    this.walk = new Uint8Array(N).fill(o.walkable === false ? 0 : 1);
    this.surface = new Uint8Array(N);
    this.clear = new Float32Array(N);
    // A* scratch
    this._g = new Float32Array(N);
    this._from = new Int32Array(N);
    this._stamp = new Uint32Array(N);
    this._closed = new Uint32Array(N);
    this._gen = 1;
    this._heapI = new Int32Array(1 << 16);
    this._heapF = new Float32Array(1 << 16);
    // flow field
    this.flowR = 0;
    this.flowWanted = -1;
    this._flowTimer = 0;
    this.finalized = false;
    // Protokoll der Sperrflächen (startJournal): einzelne Hindernisse lassen sich später wieder herausnehmen
    this.journal = null;
    this.owner = null;
    this._base = null;
  }

  /** Ab hier jede Sperrfläche mitschreiben; `owner` ordnet sie einem Gegenstand zu. */
  startJournal() { this._base = this.walk.slice(); this.journal = []; }

  _note(op, x0, z0, x1, z1) { this.journal.push({ owner: this.owner, op, x0, z0, x1, z1 }); }

  /** Sperrflächen eines Gegenstands streichen → betroffener Bereich (danach redraw()). */
  forgetOps(owner) {
    let box = null;
    this.journal = this.journal.filter((o) => {
      if (o.owner !== owner) return true;
      box = box ? { x0: Math.min(box.x0, o.x0), z0: Math.min(box.z0, o.z0), x1: Math.max(box.x1, o.x1), z1: Math.max(box.z1, o.z1) } : { x0: o.x0, z0: o.z0, x1: o.x1, z1: o.z1 };
      return false;
    });
    return box;
  }

  /** Einen Bereich aus Grundzustand und Protokoll neu zeichnen. */
  redraw({ x0, z0, x1, z1 }) {
    const c = this.cell, J = this.journal;
    const i0 = Math.max(0, this.cx(x0 - c)), i1 = Math.min(this.w - 1, this.cx(x1 + c));
    const j0 = Math.max(0, this.cz(z0 - c)), j1 = Math.min(this.h - 1, this.cz(z1 + c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.walk[j * this.w + i] = this._base[j * this.w + i];
    this.journal = null;
    for (const o of J) if (o.x1 >= x0 - c && o.x0 <= x1 + c && o.z1 >= z0 - c && o.z0 <= z1 + c) o.op();
    this.journal = J;
    this.finalized = false;
  }

  get minX() { return this.ox; }
  get minZ() { return this.oz; }
  get maxX() { return this.ox + this.w * this.cell; }
  get maxZ() { return this.oz + this.h * this.cell; }

  // ---------------------------------------------------------------- coords
  cx(x) { return Math.floor((x - this.ox) * this.inv); }
  cz(z) { return Math.floor((z - this.oz) * this.inv); }
  idx(x, z) {
    const i = this.cx(x), j = this.cz(z);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }
  centerX(i) { return this.ox + (i + 0.5) * this.cell; }
  centerZ(j) { return this.oz + (j + 0.5) * this.cell; }
  inBounds(x, z) { return this.idx(x, z) >= 0; }

  // ---------------------------------------------------------------- rasterisation
  _set(i, j, v) { if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.walk[j * this.w + i] = v; }

  /** Axis-aligned rectangle (world coords). val 0 = blocked, 1 = walkable. */
  fillRect(minX, minZ, maxX, maxZ, val = 0) {
    const i0 = Math.max(0, this.cx(minX)), i1 = Math.min(this.w - 1, this.cx(maxX));
    const j0 = Math.max(0, this.cz(minZ)), j1 = Math.min(this.h - 1, this.cz(maxZ));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.walk[j * this.w + i] = val;
    this.finalized = false;
  }

  /**
   * Circle (cells whose centre is inside). Small circles (r < 0.75 m: posts, torches, scarecrows, thin
   * trees) are rasterised conservatively instead — a cell is set when any of its four quadrant centres is
   * inside — because a 0.25–0.5 m circle placed on a whole / half-metre coordinate covers no cell centre
   * at all and would otherwise block nothing (walk-through props).
   */
  blockCircle(x, z, r, val = 0) {
    if (this.journal && !val) this._note(() => this.blockCircle(x, z, r), x - r, z - r, x + r, z + r);
    const i0 = Math.max(0, this.cx(x - r)), i1 = Math.min(this.w - 1, this.cx(x + r));
    const j0 = Math.max(0, this.cz(z - r)), j1 = Math.min(this.h - 1, this.cz(z + r));
    const r2 = r * r;
    const q = r < SMALL_SHAPE * 1.5 ? this.cell * 0.25 : 0; // quadrant offset (0 = centre test)
    for (let j = j0; j <= j1; j++) {
      const cz0 = this.centerZ(j) - z;
      for (let i = i0; i <= i1; i++) {
        const cx0 = this.centerX(i) - x;
        if (q === 0) { if (cx0 * cx0 + cz0 * cz0 <= r2) this.walk[j * this.w + i] = val; continue; }
        for (let k = 0; k < 4; k++) {
          const dx = cx0 + (k & 1 ? q : -q), dz = cz0 + (k & 2 ? q : -q);
          if (dx * dx + dz * dz <= r2) { this.walk[j * this.w + i] = val; break; }
        }
      }
    }
    this.finalized = false;
  }
  openCircle(x, z, r) { this.blockCircle(x, z, r, 1); }

  /**
   * Oriented box: centre, half extents, yaw (rot convention: local +Z = (sin rot, cos rot)). Thin boxes
   * (a half extent < 0.5 m: fences, gravestones, wall stubs) use the same conservative quadrant test as
   * small circles, so a 0.3 m fence rail always yields a solid band of cells.
   */
  blockBox(cx, cz, hw, hd, rot = 0, val = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const ex = Math.abs(c * hw) + Math.abs(s * hd), ez = Math.abs(s * hw) + Math.abs(c * hd);
    if (this.journal && !val) this._note(() => this.blockBox(cx, cz, hw, hd, rot), cx - ex, cz - ez, cx + ex, cz + ez);
    const i0 = Math.max(0, this.cx(cx - ex)), i1 = Math.min(this.w - 1, this.cx(cx + ex));
    const j0 = Math.max(0, this.cz(cz - ez)), j1 = Math.min(this.h - 1, this.cz(cz + ez));
    const q = Math.min(hw, hd) < SMALL_SHAPE ? this.cell * 0.25 : 0;
    for (let j = j0; j <= j1; j++) {
      const dz0 = this.centerZ(j) - cz;
      for (let i = i0; i <= i1; i++) {
        const dx0 = this.centerX(i) - cx;
        for (let k = 0; k < (q ? 4 : 1); k++) {
          const dx = dx0 + (q ? (k & 1 ? q : -q) : 0), dz = dz0 + (q ? (k & 2 ? q : -q) : 0);
          // world → local (inverse yaw): local x axis = (cos, -sin), local z axis = (sin, cos)
          const lx = dx * c - dz * s, lz = dx * s + dz * c;
          if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) { this.walk[j * this.w + i] = val; break; }
        }
      }
    }
    this.finalized = false;
  }

  /** Thick segment (walls, fences). */
  blockSegment(x1, z1, x2, z2, halfWidth, val = 0) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 1e-4) { this.blockCircle(x1, z1, halfWidth, val); return; }
    const rot = Math.atan2(x2 - x1, z2 - z1);
    this.blockBox((x1 + x2) / 2, (z1 + z2) / 2, halfWidth, len / 2 + halfWidth * 0.5, rot, val);
  }

  /** Polygon [{x,z}...] (even-odd rule). */
  blockPolygon(pts, val = 0) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
    const i0 = Math.max(0, this.cx(minX)), i1 = Math.min(this.w - 1, this.cx(maxX));
    const j0 = Math.max(0, this.cz(minZ)), j1 = Math.min(this.h - 1, this.cz(maxZ));
    for (let j = j0; j <= j1; j++) {
      const z = this.centerZ(j);
      for (let i = i0; i <= i1; i++) {
        const x = this.centerX(i);
        let inside = false;
        for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
          const pa = pts[a], pb = pts[b];
          if ((pa.z > z) !== (pb.z > z) && x < ((pb.x - pa.x) * (z - pa.z)) / (pb.z - pa.z) + pa.x) inside = !inside;
        }
        if (inside) this.walk[j * this.w + i] = val;
      }
    }
    this.finalized = false;
  }

  /** Block everything OUTSIDE a polygon (playable boundary). */
  keepInsidePolygon(pts) {
    const tmp = new Uint8Array(this.N);
    const save = this.walk;
    this.walk = tmp;
    this.blockPolygon(pts, 1);
    for (let k = 0; k < this.N; k++) save[k] = save[k] && tmp[k];
    this.walk = save;
    this.finalized = false;
  }

  /** Paint a footstep surface id (SURFACES index or name) in a circle. */
  paintSurface(x, z, r, surface) {
    const id = typeof surface === 'string' ? Math.max(0, SURFACES.indexOf(surface)) : surface;
    const i0 = Math.max(0, this.cx(x - r)), i1 = Math.min(this.w - 1, this.cx(x + r));
    const j0 = Math.max(0, this.cz(z - r)), j1 = Math.min(this.h - 1, this.cz(z + r));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = this.centerX(i) - x, dz = this.centerZ(j) - z;
      if (dx * dx + dz * dz <= r * r) this.surface[j * this.w + i] = id;
    }
  }

  surfaceAt(x, z) { const k = this.idx(x, z); return k < 0 ? 'default' : SURFACES[this.surface[k]] || 'default'; }

  /** Compute the clearance field (metres from each walkable cell to the nearest blocked cell edge). */
  finalize() {
    const { w, h, N } = this;
    const f = new Float64Array(Math.max(w, h));
    const d = new Float64Array(Math.max(w, h));
    const v = new Int32Array(Math.max(w, h));
    const zz = new Float64Array(Math.max(w, h) + 1);
    const tmp = new Float64Array(N);
    // border counts as blocked: treat out-of-grid via padding by forcing edge cells' distance
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < h; j++) f[j] = this.walk[j * w + i] ? INF : 0;
      edt1d(f, h, d, v, zz);
      for (let j = 0; j < h; j++) tmp[j * w + i] = d[j];
    }
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) f[i] = tmp[j * w + i];
      edt1d(f, w, d, v, zz);
      for (let i = 0; i < w; i++) {
        const edge = Math.min(i + 0.5, j + 0.5, w - i - 0.5, h - j - 0.5); // distance to the grid border
        const dist = Math.min(Math.sqrt(d[i]), edge + 0.5);
        this.clear[j * w + i] = this.walk[j * w + i] ? Math.max(0, (dist - 0.5) * this.cell) : 0;
      }
    }
    this.finalized = true;
    this._regions = null;   // connectivity labels are rebuilt lazily (regionAt)
  }

  // ---------------------------------------------------------------- connectivity
  /**
   * Connected walkable regions for an agent of radius REGION_R (4-connected flood fill, built lazily once per
   * finalize). Lets jumps / teleports reject spots that are walkable but cut off from the rest of the map (pockets
   * between cliff rocks). Returns the region label at (x, z) (0 = blocked / outside).
   */
  regionAt(x, z) {
    const k = this.idx(x, z);
    if (k < 0) return 0;
    const R = this._buildRegions();
    return R.label[k];
  }

  /** Cells in a region (size of the label). */
  regionSize(label) { const R = this._buildRegions(); return label > 0 ? R.size[label] || 0 : 0; }

  /** The largest region (the open map). */
  mainRegion() { return this._buildRegions().main; }

  _buildRegions() {
    if (this._regions) return this._regions;
    const { w, h, N } = this;
    const r = REGION_R;
    const label = new Int32Array(N);
    const size = [0];
    const stack = new Int32Array(N);
    let next = 1, main = 0, mainSize = 0;
    for (let s0 = 0; s0 < N; s0++) {
      if (label[s0] || !this.walk[s0] || this.clear[s0] < r) continue;
      const lab = next++;
      let sp = 0, n = 0;
      stack[sp++] = s0; label[s0] = lab;
      while (sp > 0) {
        const c = stack[--sp];
        n++;
        const ci = c % w, cj = (c - ci) / w;
        if (ci > 0) { const k = c - 1; if (!label[k] && this.walk[k] && this.clear[k] >= r) { label[k] = lab; stack[sp++] = k; } }
        if (ci < w - 1) { const k = c + 1; if (!label[k] && this.walk[k] && this.clear[k] >= r) { label[k] = lab; stack[sp++] = k; } }
        if (cj > 0) { const k = c - w; if (!label[k] && this.walk[k] && this.clear[k] >= r) { label[k] = lab; stack[sp++] = k; } }
        if (cj < h - 1) { const k = c + w; if (!label[k] && this.walk[k] && this.clear[k] >= r) { label[k] = lab; stack[sp++] = k; } }
      }
      size[lab] = n;
      if (n > mainSize) { mainSize = n; main = lab; }
    }
    this._regions = { label, size, main };
    return this._regions;
  }

  /**
   * Nearest point with clearance ≥ r that lies in `region` (spiral search up to maxDist m), or null. Used by leaps
   * so the hero never lands in a pocket he cannot walk out of.
   */
  nearestInRegion(x, z, region, r = 0.45, maxDist = 8) {
    const R = this._buildRegions();
    const ok = (k) => this.walk[k] && this.clear[k] >= r && R.label[k] === region;
    const k0 = this.idx(x, z);
    if (k0 >= 0 && ok(k0) && this.isWalkable(x, z, r)) return { x, z };
    const ci = this.cx(x), cj = this.cz(z);
    const maxRing = Math.ceil(maxDist * this.inv);
    for (let ring = 1; ring <= maxRing; ring++) {
      let best = null, bestD = Infinity;
      for (let dj = -ring; dj <= ring; dj++) {
        for (let di = -ring; di <= ring; di++) {
          if (Math.abs(di) !== ring && Math.abs(dj) !== ring) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
          const k = j * this.w + i;
          if (!ok(k)) continue;
          const px = this.centerX(i), pz = this.centerZ(j);
          const d = (px - x) ** 2 + (pz - z) ** 2;
          if (d < bestD) { bestD = d; best = { x: px, z: pz }; }
        }
      }
      if (best) return best;
    }
    return null;
  }

  // ---------------------------------------------------------------- queries
  /** Clearance at a point (bilinear between cell centres). */
  clearanceAt(x, z) {
    const fx = (x - this.ox) * this.inv - 0.5, fz = (z - this.oz) * this.inv - 0.5;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) {
      const k = this.idx(x, z); return k < 0 ? 0 : this.clear[k];
    }
    const tx = fx - i, tz = fz - j, w = this.w, c = this.clear;
    const a = c[j * w + i], b = c[j * w + i + 1], cc = c[(j + 1) * w + i], dd = c[(j + 1) * w + i + 1];
    if (a === 0 || b === 0 || cc === 0 || dd === 0) { // near walls use the exact cell value (no leaking)
      const k = this.idx(x, z); return k < 0 ? 0 : c[k];
    }
    return (a + (b - a) * tx) * (1 - tz) + (cc + (dd - cc) * tx) * tz;
  }

  /** Walkable for an agent of radius r (r=0: the cell itself is walkable). */
  isWalkable(x, z, r = 0) {
    const k = this.idx(x, z);
    if (k < 0 || !this.walk[k]) return false;
    return r <= 0 ? true : this.clear[k] >= r;
  }

  /** Nearest point with clearance ≥ r (spiral search up to maxDist m), or null. */
  nearestWalkable(x, z, r = 0.45, maxDist = 12) {
    if (this.isWalkable(x, z, r)) return { x, z };
    const ci = this.cx(x), cj = this.cz(z);
    const maxRing = Math.ceil(maxDist * this.inv);
    for (let ring = 1; ring <= maxRing; ring++) {
      let best = null, bestD = Infinity;
      for (let dj = -ring; dj <= ring; dj++) {
        for (let di = -ring; di <= ring; di++) {
          if (Math.abs(di) !== ring && Math.abs(dj) !== ring) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
          const k = j * this.w + i;
          if (!this.walk[k] || this.clear[k] < r) continue;
          const px = this.centerX(i), pz = this.centerZ(j);
          const d = (px - x) ** 2 + (pz - z) ** 2;
          if (d < bestD) { bestD = d; best = { x: px, z: pz }; }
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** True if an agent of radius r can travel the straight segment. */
  lineClear(x1, z1, x2, z2, r = 0) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(len / (this.cell * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      const k = this.idx(x, z);
      if (k < 0 || !this.walk[k] || this.clear[k] < r) return false;
    }
    return true;
  }

  /** First blocked point along a segment: {hit, x, z, t}. */
  raycast(x1, z1, x2, z2, r = 0) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(len / (this.cell * 0.5)));
    let px = x1, pz = z1;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      if (!this.isWalkable(x, z, r)) return { hit: true, x: px, z: pz, t: Math.max(0, (s - 1) / steps) };
      px = x; pz = z;
    }
    return { hit: false, x: x2, z: z2, t: 1 };
  }

  /** Clearance gradient (points away from walls). */
  gradient(x, z, out = { x: 0, z: 0 }) {
    const e = this.cell * 0.75;
    out.x = this.clearanceAt(x + e, z) - this.clearanceAt(x - e, z);
    out.z = this.clearanceAt(x, z + e) - this.clearanceAt(x, z - e);
    const l = Math.hypot(out.x, out.z);
    if (l > 1e-6) { out.x /= l; out.z /= l; } else { out.x = 0; out.z = 0; }
    return out;
  }

  /**
   * Move a circle of radius r from (x,z) by (dx,dz) with wall sliding. Returns {x, z, blocked}.
   */
  slide(x, z, dx, dz, r, out = { x: 0, z: 0, blocked: false }) {
    out.blocked = false;
    // a move is fine if it keeps the full radius clear, or (when already squeezed against a wall) it does
    // not get any closer to it — so agents can always slide along / away from walls
    // exact per-cell clearance (same field A* plans on)
    const k0 = this.idx(x, z);
    const c0 = k0 < 0 ? 0 : this.clear[k0];
    const tryAt = (nx, nz) => {
      const k = this.idx(nx, nz);
      if (k < 0 || !this.walk[k]) return false;
      const c = this.clear[k];
      return c >= r || (c0 < r && c >= c0 - 1e-4 && c > 0.05);
    };
    if (tryAt(x + dx, z + dz)) { out.x = x + dx; out.z = z + dz; return out; }
    out.blocked = true;
    // remove the component pushing into the wall (clearance gradient = wall normal)
    const g = this.gradient(x + dx, z + dz, {});
    const into = dx * g.x + dz * g.z;
    if (into < 0) {
      const sx = dx - into * g.x, sz = dz - into * g.z;
      if (tryAt(x + sx, z + sz)) { out.x = x + sx; out.z = z + sz; return out; }
    }
    if (Math.abs(dx) > 1e-5 && tryAt(x + dx, z)) { out.x = x + dx; out.z = z; return out; }
    if (Math.abs(dz) > 1e-5 && tryAt(x, z + dz)) { out.x = x; out.z = z + dz; return out; }
    // stuck inside clearance (e.g. spawned too close): push out along the gradient
    if (!tryAt(x, z)) {
      const g2 = this.gradient(x, z, {});
      out.x = x + g2.x * 0.05; out.z = z + g2.z * 0.05; return out;
    }
    out.x = x; out.z = z;
    return out;
  }

  // ---------------------------------------------------------------- A*
  _push(f, i) {
    let n = this._heapN++;
    if (n >= this._heapI.length) {
      const ni = new Int32Array(this._heapI.length * 2); ni.set(this._heapI); this._heapI = ni;
      const nf = new Float32Array(this._heapF.length * 2); nf.set(this._heapF); this._heapF = nf;
    }
    const H = this._heapI, F = this._heapF;
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (F[p] <= f) break;
      H[n] = H[p]; F[n] = F[p]; n = p;
    }
    H[n] = i; F[n] = f;
  }

  _pop() {
    const H = this._heapI, F = this._heapF;
    const top = H[0];
    const n = --this._heapN;
    if (n > 0) {
      const li = H[n], lf = F[n];
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && F[c + 1] < F[c]) c++;
        if (F[c] >= lf) break;
        H[k] = H[c]; F[k] = F[c]; k = c;
      }
      H[k] = li; F[k] = lf;
    }
    return top;
  }

  /**
   * A* from A to B for an agent of radius `radius`. Returns smoothed waypoints [{x,z},...] (excluding the
   * start, including the goal) or null. If the goal is unreachable within maxNodes, returns a path to the
   * closest explored point.
   */
  findPath(ax, az, bx, bz, opts = {}) {
    const r = opts.radius ?? 0.45;
    const maxNodes = opts.maxNodes ?? 60000;
    this.lastExpanded = 0;
    if (!this.finalized) this.finalize();
    let s = this.nearestWalkable(ax, az, r, 3);
    let g = this.nearestWalkable(bx, bz, r, opts.goalSnap ?? 10);
    if (!s || !g) return null;
    if (this.lineClear(s.x, s.z, g.x, g.z, r)) {
      const direct = [{ x: g.x, z: g.z }];
      if (Math.hypot(s.x - ax, s.z - az) > 0.05 && !this.lineClear(ax, az, g.x, g.z, r * 0.8)) direct.unshift({ x: s.x, z: s.z });
      return direct;
    }
    const w = this.w, h = this.h;
    const si = this.cx(s.x), sj = this.cz(s.z), gi = this.cx(g.x), gj = this.cz(g.z);
    const start = sj * w + si, goal = gj * w + gi;
    const gen = ++this._gen;
    const G_ = this._g, FROM = this._from, ST = this._stamp, CL = this._closed, WALK = this.walk, CLR = this.clear;
    this._heapN = 0;
    G_[start] = 0; FROM[start] = -1; ST[start] = gen;
    const hfun = (i, j) => { const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return (dx + dz) + (SQRT2 - 2) * Math.min(dx, dz); };
    // Long orders (cross-map clicks, later: monsters / companion catching up) use a mildly weighted heuristic:
    // the search expands far fewer cells and the string pulling below straightens the result; short orders
    // (normal screen clicks, < ~30 m) keep the optimal search. opts.heuristicWeight overrides.
    const h0 = hfun(si, sj);
    const hw = opts.heuristicWeight ?? (h0 > 60 ? 1.0 + Math.min(0.5, (h0 - 60) / 240) : 1.001);
    this._push(h0 * hw, start);
    let best = start, bestH = h0, expanded = 0, found = false;
    const rWide = r + 0.5;
    while (this._heapN > 0) {
      const cur = this._pop();
      if (CL[cur] === gen) continue;
      CL[cur] = gen;
      if (cur === goal) { found = true; break; }
      if (++expanded > maxNodes) break;
      const ci = cur % w, cj = (cur - ci) / w;
      const hc = hfun(ci, cj);
      if (hc < bestH) { bestH = hc; best = cur; }
      const gc = G_[cur];
      for (let d = 0; d < 8; d++) {
        const ni = ci + DI[d], nj = cj + DJ[d];
        if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
        const nk = nj * w + ni;
        const cn = CLR[nk];
        if (!WALK[nk] || cn < r || CL[nk] === gen) continue;
        if (d >= 4) { // no corner cutting
          if (CLR[cj * w + ni] < r || CLR[nj * w + ci] < r) continue;
        }
        // mild preference for open ground keeps paths off wall edges
        const ng = gc + (d >= 4 ? SQRT2 : 1) + (cn < rWide ? 0.35 : 0);
        if (ST[nk] !== gen || ng < G_[nk]) {
          ST[nk] = gen; G_[nk] = ng; FROM[nk] = cur;
          this._push(ng + hfun(ni, nj) * hw, nk);
        }
      }
    }
    this.lastExpanded = expanded;
    const end = found ? goal : best;
    if (end === start) return null;
    const cells = [];
    for (let c = end; c !== -1; c = FROM[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => ({ x: this.centerX(c % w), z: this.centerZ(Math.floor(c / w)) }));
    pts[0] = { x: s.x, z: s.z };
    if (found) pts[pts.length - 1] = { x: g.x, z: g.z };
    const out = this.smooth(pts, r);
    // the start was snapped away from a wall: walk to the snapped point first, so the first leg never
    // cuts the corner the real position is hugging
    if (Math.hypot(s.x - ax, s.z - az) > 0.05 && !this.lineClear(ax, az, out[0].x, out[0].z, r * 0.8)) out.unshift({ x: s.x, z: s.z });
    return out;
  }

  /** LOS string-pulling: keep only the waypoints needed to stay clear. Drops the start point. */
  smooth(pts, r) {
    if (pts.length <= 2) return pts.slice(1);
    const out = [];
    let anchor = 0;
    while (anchor < pts.length - 1) {
      let far = anchor + 1;
      // gallop then binary-ish linear scan for the farthest visible point
      for (let j = pts.length - 1; j > far; j--) {
        if (this.lineClear(pts[anchor].x, pts[anchor].z, pts[j].x, pts[j].z, r)) { far = j; break; }
        if (j - far > 48) j = Math.max(far + 1, j - 8); // coarse skip on long paths
      }
      out.push(pts[far]);
      anchor = far;
    }
    return out;
  }

  // ---------------------------------------------------------------- flow field
  /** Build a flow field toward (tx, tz) within radius R metres (agents of radius agentR). */
  buildFlow(tx, tz, R = 36, agentR = 0.35) {
    if (!this.finalized) this.finalize();
    const rc = Math.ceil(R * this.inv);
    const size = rc * 2 + 1;
    if (!this._flowDist || this._flowSize !== size) {
      this._flowSize = size;
      this._flowDist = new Float32Array(size * size);
    }
    const D = this._flowDist;
    D.fill(INF);
    const ti = this.cx(tx), tj = this.cz(tz);
    this._flowI0 = ti - rc; this._flowJ0 = tj - rc;
    this.flowR = R; this._flowAgentR = agentR;
    const local = (i, j) => (j - this._flowJ0) * size + (i - this._flowI0);
    const tk = this.idx(tx, tz);
    if (tk < 0) return;
    this._heapN = 0;
    D[local(ti, tj)] = 0;
    this._push(0, local(ti, tj));
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
    while (this._heapN > 0) {
      const f = this._heapF[0];
      const cur = this._pop();
      if (f > D[cur]) continue;
      const li = cur % size, lj = (cur - li) / size;
      const ci = li + this._flowI0, cj = lj + this._flowJ0;
      for (let d = 0; d < 8; d++) {
        const nli = li + DI[d], nlj = lj + DJ[d];
        if (nli < 0 || nlj < 0 || nli >= size || nlj >= size) continue;
        const ni = ci + DI[d], nj = cj + DJ[d];
        if (ni < 0 || nj < 0 || ni >= this.w || nj >= this.h) continue;
        const nk = nj * this.w + ni;
        if (!this.walk[nk] || this.clear[nk] < agentR) continue;
        if (d >= 4 && (this.clear[cj * this.w + ni] < agentR || this.clear[nj * this.w + ci] < agentR)) continue;
        const nd = f + (d >= 4 ? SQRT2 : 1);
        const nl = nlj * size + nli;
        if (nd < D[nl]) { D[nl] = nd; this._push(nd, nl); }
      }
    }
    this._flowTarget = { x: tx, z: tz };
  }

  /**
   * Direction (unit {x,z}) to walk from (x,z) toward the flow target (the player). Falls back to the
   * straight direction outside the field. Marks the field as wanted so update() keeps it fresh.
   */
  flowDir(x, z, out = { x: 0, z: 0 }) {
    this.flowWanted = G.time ? G.time.realNow : 0;
    const t = this._flowTarget || (G.player ? G.player.pos : null);
    if (!t) { out.x = 0; out.z = 0; return out; }
    const size = this._flowSize;
    const D = this._flowDist;
    const i = this.cx(x), j = this.cz(z);
    const li = i - (this._flowI0 ?? 0), lj = j - (this._flowJ0 ?? 0);
    if (D && li >= 1 && lj >= 1 && li < size - 1 && lj < size - 1 && D[lj * size + li] < INF) {
      let best = D[lj * size + li], bx = 0, bz = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const v = D[(lj + dj) * size + li + di];
        if (v < best) { best = v; bx = di; bz = dj; }
      }
      if (bx || bz) { const l = Math.hypot(bx, bz); out.x = bx / l; out.z = bz / l; return out; }
    }
    const dx = t.x - x, dz = t.z - z, l = Math.hypot(dx, dz) || 1;
    out.x = dx / l; out.z = dz / l;
    return out;
  }

  /** Rebuild the flow field ~4×/s toward the player while something queries it. */
  update(dt, realDt) {
    if (!G.player || this.flowWanted < 0) return;
    if (G.time.realNow - this.flowWanted > 1.5) return;
    this._flowTimer -= realDt;
    if (this._flowTimer > 0) return;
    this._flowTimer = 0.25;
    this.buildFlow(G.player.pos.x, G.player.pos.z, this.flowR || 36, this._flowAgentR || 0.35);
  }
}
