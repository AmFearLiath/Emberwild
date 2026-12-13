// Die Schmiede: formt Wände, Böden, Treppen, Pfosten, Decken, Türen und Kleinteile aus einer kurzen Beschreibung
// { t: Bauart, c: [Farbe, zweite Farbe], moss: [Farbe, Menge], glow: Farbe, … }. Alles wird in Weltkoordinaten gerechnet:
// Steinreihen und Felsrauschen laufen über Feldgrenzen hinweg weiter, es gibt keine sichtbaren Kacheln.
import * as THREE from 'three';
import { noise, fbm, ridge, rngAt, hash } from './mesh.js';

const _c = new THREE.Color(), cols = new Map();
export const lin = (h) => { let c = cols.get(h); if (!c) { _c.set(h); cols.set(h, c = [_c.r, _c.g, _c.b]); } return c; };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

/** Zeichnet in einen Sink, in einem gedrehten und verschobenen Rahmen: x entlang, y hoch, z nach vorn. */
export class Pen {
  constructor(sink, x, y, z, rot = 0, s = 1) {
    this.k = sink; this.x = x; this.y = y; this.z = z; this.rot = rot; this.c = Math.cos(rot) * s; this.s = Math.sin(rot) * s; this.sc = s;
    this.along = (x * this.c - z * this.s) / s; this.across = (x * this.s + z * this.c) / s;
  }
  /** Derselbe Rahmen, um `a` weitergedreht. */
  turn(a) { return new Pen(this.k, this.x, this.y, this.z, this.rot + a, this.sc); }
  w(p) { return [this.x + p[0] * this.c + p[2] * this.s, this.y + p[1] * this.sc, this.z - p[0] * this.s + p[2] * this.c]; }
  /** Viereck gegen den Uhrzeigersinn von außen gesehen. */
  quad(a, b, c, d, col, glow = 0) {
    const A = this.w(a), B = this.w(b), C = this.w(c), D = this.w(d);
    const ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = this.k, q = [A, B, C, D].map((p, i) => { const e = Array.isArray(col[0]) ? col[i] : col; return k.v(p[0], p[1], p[2], nx, ny, nz, e[0], e[1], e[2], glow); });
    k.tri(q[0], q[1], q[2]); k.tri(q[0], q[2], q[3]);
  }
  /** Quader mit gebrochenen Kanten nach vorn; faces: welche Seiten (f vorn, b hinten, l, r, t, u). */
  box(x0, x1, y0, y1, z0, z1, col, faces = 'fblrt', bev = 0, glow = 0) {
    const d = bev, dark = mul(col, 0.72), lit = mul(col, 1.12), f = z1 - d;
    if (faces.includes('f')) {
      this.quad([x0 + d, y0 + d, z1], [x1 - d, y0 + d, z1], [x1 - d, y1 - d, z1], [x0 + d, y1 - d, z1], col, glow);
      if (d) {
        const side = mul(col, 0.9);
        this.quad([x0, y1, f], [x0 + d, y1 - d, z1], [x1 - d, y1 - d, z1], [x1, y1, f], lit, glow);
        this.quad([x0, y0, f], [x1, y0, f], [x1 - d, y0 + d, z1], [x0 + d, y0 + d, z1], dark, glow);
        this.quad([x0, y0, f], [x0 + d, y0 + d, z1], [x0 + d, y1 - d, z1], [x0, y1, f], side, glow);
        this.quad([x1, y0, f], [x1, y1, f], [x1 - d, y1 - d, z1], [x1 - d, y0 + d, z1], side, glow);
      }
    }
    if (faces.includes('b')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, glow);
    if (faces.includes('l')) this.quad([x0, y0, z0], [x0, y0, f], [x0, y1, f], [x0, y1, z0], mul(col, 0.92), glow);
    if (faces.includes('r')) this.quad([x1, y0, f], [x1, y0, z0], [x1, y1, z0], [x1, y1, f], mul(col, 0.92), glow);
    if (faces.includes('t')) this.quad([x0, y1, f], [x1, y1, f], [x1, y1, z0], [x0, y1, z0], lit, glow);
    if (faces.includes('u')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, f], [x0, y0, f], dark, glow);
  }
  /** Glatte Fläche aus fn(u, v) → [x, y, z, r, g, b, glow?]; Normalen reichen über den Rand, Nachbarflächen passen nahtlos. */
  sheet(nu, nv, fn, facet = false) {
    const W = nu + 3, P = new Array(W * (nv + 3));
    for (let j = -1; j <= nv + 1; j++) for (let i = -1; i <= nu + 1; i++) { const q = fn(i / nu, j / nv), w = this.w(q); P[(j + 1) * W + i + 1] = [w[0], w[1], w[2], q[3], q[4], q[5], q[6] || 0]; }
    const at = (i, j) => P[(j + 1) * W + i + 1];
    if (facet) {
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
        if ((i + j) & 1) { this._flat(a, b, c); this._flat(a, c, d); } else { this._flat(a, b, d); this._flat(b, c, d); }
      }
      return;
    }
    const id = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const l = at(i - 1, j), r = at(i + 1, j), u = at(i, j + 1), d = at(i, j - 1), p = at(i, j);
      const ax = r[0] - l[0], ay = r[1] - l[1], az = r[2] - l[2], bx = u[0] - d[0], by = u[1] - d[1], bz = u[2] - d[2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = Math.hypot(nx, ny, nz) || 1;
      id.push(this.k.v(p[0], p[1], p[2], nx / m, ny / m, nz / m, p[3], p[4], p[5], p[6]));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = id[j * (nu + 1) + i], b = id[j * (nu + 1) + i + 1], c = id[(j + 1) * (nu + 1) + i + 1], d = id[(j + 1) * (nu + 1) + i];
      this.k.tri(a, b, c); this.k.tri(a, c, d);
    }
  }
  _flat(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const m = [0, 1, 2].map((k) => (a[3 + k] + b[3 + k] + c[3 + k]) / 3), g = (a[6] + b[6] + c[6]) / 3;
    this.k.tri(...[a, b, c].map((p) => this.k.v(p[0], p[1], p[2], nx, ny, nz, m[0], m[1], m[2], g)));
  }
  /** Prisma (Säule, Kristall): Vieleck mit n Ecken, unten Radius r0, oben r1, dazu eine Spitze. */
  prism(x, z, n, r0, r1, y0, y1, col, o = {}) {
    const { tip = 0, turn = 0, lean = [0, 0], glow = 0, cap = true, only = null, dark = 0.55 } = o, tx = x + lean[0], tz = z + lean[1];
    const pt = (k, r, cx, cz, y) => { const a = turn + (k / n) * TAU; return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r]; };
    for (let k = 0; k < n; k++) {
      if (only && !only(turn + ((k + 0.5) / n) * TAU)) continue;
      const a = pt(k, r0, x, z, y0), b = pt(k + 1, r0, x, z, y0), c = pt(k + 1, r1, tx, tz, y1), d = pt(k, r1, tx, tz, y1);
      const v = 0.86 + 0.28 * hash(k, Math.round(x * 50), Math.round(z * 50)), hi = mul(col, v), lo = mul(col, v * dark);
      this.quad(a, b, c, d, [lo, lo, hi, hi], glow);
      const top = tip ? [tx + lean[0] * 0.3, y1 + tip, tz + lean[1] * 0.3] : [tx, y1, tz];
      if (tip || cap) this.quad(d, c, top, top, mul(tip ? hi : col, tip ? 1.15 : 1.1), glow);
    }
  }
}

// ------------------------------------------------------------------------------------------------ Farben
const A = (s) => lin(s.c?.[0] || '#6a645c'), B = (s) => lin(s.c?.[1] || s.c?.[0] || '#4c4842');
/** Moos, Schnee, Ruß … legt sich auf und wächst in Flecken; `up` verstärkt ihn (Oberseiten, Fußbereich). */
export function cover(s, col, x, y, z, up = 0) {
  if (!s.moss) return col;
  const [c, k] = s.moss, n = fbm(x * 0.55, y * 0.7, z * 0.55, 3);
  return mix(col, lin(c), cl((n - 0.62 + k * 0.5 + up * k * 0.6) * 3.2));
}
/** Großflächige Schwankung, damit lange Wände nicht gleichförmig wirken. */
export const macro = (x, y, z) => 0.8 + 0.42 * fbm(x * 0.14 + 31, y * 0.2, z * 0.14 - 12, 2);

// ------------------------------------------------------------------------------------------------ Wände
/** Wandstück: 2 m breit, von y0 bis y1 über dem Rahmen, Vorderseite nach +z. o.top: Krone schließen · o.whole: kein Bruch */
export function wall(p, s, y0, y1, o = {}) { (WALL[s.t] || WALL.block)(p, s, y0, y1, { top: true, half: 1, ...o }); }
const WALL = {
  block(p, s, y0, y1, o) {
    const a = A(s), b = B(s), rh = s.row || 0.5, bw = s.brick || 0.84, L = o.half, broken = o.whole ? 0 : s.broken || 0;
    const topAt = (t) => y1 - broken * 2.2 * cl(fbm(t * 0.35 + 7, p.across * 0.2, 3.3, 2) * 2.4 - 0.75);
    const edge = (r, k) => k * bw + (r & 1 ? bw / 2 : 0) + (hash(k, r, 5) - 0.5) * bw * 0.34;
    const r0 = Math.floor((p.y + y0) / rh + 0.01), r1 = Math.ceil((p.y + y1) / rh - 0.01), g = 0.012, bev = 0.032;
    for (let r = r0; r < r1; r++) {
      const ya = Math.max(y0, r * rh - p.y), yb = Math.min(y1, (r + 1) * rh - p.y); if (yb - ya < 0.04) continue;
      for (let k = Math.floor((p.along - L) / bw) - 2; edge(r, k) < p.along + L; k++) {
        const e0 = edge(r, k), e1 = edge(r, k + 1), xa = Math.max(-L, e0 - p.along), xb = Math.min(L, e1 - p.along); if (xb - xa < 0.02) continue;
        const t = (e0 + e1) / 2; if ((ya + yb) / 2 > topAt(t)) continue;
        const h = hash(k * 7 + 1, r * 13, Math.round(p.across * 8)), w = p.w([t - p.along, (ya + yb) / 2, 0]), z1 = 0.16 + h * 0.08;
        let c = mul(mix(a, b, hash(k, r * 3, 9)), (0.82 + h * 0.36) * macro(w[0], w[1], w[2])); c = cover(s, c, w[0], w[1], w[2], ya < 0.6 ? 0.5 : 0);
        const last = o.top && (yb >= y1 - 0.01 || (ya + yb) / 2 + rh > topAt(t)), gl = e0 - p.along >= -L ? g : 0, gr = e1 - p.along <= L ? g : 0;
        p.quad([xa, ya, z1 - 0.07], [xb, ya, z1 - 0.07], [xb, yb, z1 - 0.07], [xa, yb, z1 - 0.07], mul(c, 0.3));
        const x0 = xa + gl, x1 = xb - gr, ba = gl ? bev : 0, bb = gr ? bev : 0, yl = ya + g, yh = yb - g, e = z1 - bev, lit = mul(c, 1.16), dk = mul(c, 0.68);
        p.quad([x0 + ba, yl + bev, z1], [x1 - bb, yl + bev, z1], [x1 - bb, yh - bev, z1], [x0 + ba, yh - bev, z1], [mul(c, 0.9), mul(c, 0.94), mul(c, 1.06), mul(c, 1.02)]);
        p.quad([x0, yh, e], [x0 + ba, yh - bev, z1], [x1 - bb, yh - bev, z1], [x1, yh, e], lit);
        p.quad([x0, yl, e], [x1, yl, e], [x1 - bb, yl + bev, z1], [x0 + ba, yl + bev, z1], dk);
        if (ba) p.quad([x0, yl, e], [x0 + ba, yl + bev, z1], [x0 + ba, yh - bev, z1], [x0, yh, e], dk);
        if (bb) p.quad([x1, yl, e], [x1, yh, e], [x1 - bb, yh - bev, z1], [x1 - bb, yl + bev, z1], lit);
        if (last) { p.quad([x0, yh, e], [x1, yh, e], [x1, yh, -0.24], [x0, yh, -0.24], mul(c, 1.05)); p.quad([x1, ya, -0.24], [x0, ya, -0.24], [x0, yh, -0.24], [x1, yh, -0.24], mul(c, 0.7)); }
      }
    }
    if (s.band && y1 - y0 > 2.4) { const by = y0 + (y1 - y0) * 0.72; p.box(-L, L, by, by + 0.22, 0.1, 0.34, mul(lin(s.band), macro(p.x, by, p.z)), 'ftu', 0.03); }
  },
  rock(p, s, y0, y1, o) {
    const a = A(s), b = B(s), amp = s.amp ?? 0.55, f = s.freq ?? 0.62, L = o.half, nv = Math.max(2, Math.round((y1 - y0) * (s.facet ? 2.2 : 3))), nu = s.facet ? 6 : 8, seam = o.back ? 40 : 0;
    const at = (lx, ly) => {
      const w = p.w([lx, ly, 0]), r = ridge(w[0] * f, w[1] * f * 0.8 + seam, w[2] * f, 3), g = fbm(w[0] * 2.3, w[1] * 2.3, w[2] * 2.3, 2);
      return [0.02 + amp * r * r + g * 0.12 + (s.foot ?? 0.12) * Math.max(0, 1 - (ly - y0) * 0.9), r, g, w];
    };
    p.sheet(nu, nv, (u, v) => {
      const lx = (u * 2 - 1) * L, ly = y0 + v * (y1 - y0), [z, r, g, w] = at(lx, ly), st = 0.5 + 0.5 * Math.sin(w[1] * 5 + fbm(w[0] * 0.6, w[1] * 0.4, w[2] * 0.6, 2) * 9);
      let c = mul(mix(a, b, cl(st * 0.55 + g * 0.6 - 0.1)), (0.34 + 0.95 * r) * macro(w[0], w[1], w[2])); c = cover(s, c, w[0], w[1], w[2], r > 0.72 ? 0.6 : 0);
      let gl = 0;
      if (s.glow) { gl = cl(1 - Math.abs(fbm(w[0] * 0.8, w[1] * 0.8, w[2] * 0.8, 3) - 0.5) * (s.vein || 34)); if (gl > 0) c = mix(c, lin(s.glow), gl); }
      return [lx, ly, z, c[0], c[1], c[2], gl];
    }, s.facet);
    if (o.top) p.sheet(nu, 1, (u, v) => {
      const lx = (u * 2 - 1) * L, [z, r, , w] = at(lx, y1), c = cover(s, mul(mix(a, b, 0.4), 0.9 * macro(w[0], w[1], w[2])), w[0], w[1], w[2], 1);
      return [lx, y1 + (v <= 0 ? 0 : 0.12 * r) - (v < 0 ? 0.2 : 0), v < 0 ? z + 0.02 : v > 1 ? -0.45 : v > 0 ? -0.25 : z, c[0], c[1], c[2]];
    }, s.facet);
  },
  basalt(p, s, y0, y1, o) {
    const a = A(s), b = B(s), L = o.half, d = 0.34, low = y1 - y0 < 1.6;
    p.quad([-L, y0, -0.02], [L, y0, -0.02], [L, y1, -0.02], [-L, y1, -0.02], mul(b, 0.22));
    for (let row = 0; row < 2; row++) {
      const off = row ? 0.5 : 0;
      for (let k = Math.ceil((p.along - L) / d - off); (k + off) * d < p.along + L; k++) {
        const x = (k + off) * d - p.along, h = hash(k, row, Math.round(p.across * 8)), w = p.w([x, 0, 0]);
        const top = Math.min(y1 + 0.35, y0 + (y1 - y0) * (low ? 0.8 + h * 0.3 : row ? 0.45 + h * 0.4 : 0.94 + h * 0.12));
        const c = cover(s, mul(mix(a, b, h), (0.75 + h * 0.4) * macro(w[0], 1, w[2])), w[0], top, w[2], 0);
        p.prism(x, row ? 0.17 + h * 0.1 : 0.02 + h * 0.06, 6, d * 0.58, d * 0.56, y0, top, c, { only: (q) => Math.cos(q) > -0.2, turn: Math.PI / 6, dark: 0.6 });
        if (s.glow && row && h > 0.62) { const g = lin(s.glow), t = Math.max(0.08, Math.min(1, (y1 - y0 - 0.12) / 1.6)); p.quad([x - 0.03, y0, 0.12], [x + d - 0.06, y0, 0.12], [x + d - 0.1, y0 + (0.5 + h * 0.5) * t, 0.06], [x + 0.02, y0 + (0.3 + h) * t, 0.06], g, 0.8); }
      }
    }
  },
  panel(p, s, y0, y1, o) {
    const a = A(s), b = B(s), L = o.half, n = Math.max(1, Math.round((y1 - y0) / 1.3)), g = s.glow ? lin(s.glow) : null;
    p.quad([-L, y0, 0.08], [L, y0, 0.08], [L, y1, 0.08], [-L, y1, 0.08], g ? mul(g, 0.9) : mul(b, 0.3), g ? 0.75 : 0);
    for (let r = 0; r < n; r++) for (let i = -1; i < 1; i++) {
      const ya = y0 + ((y1 - y0) * r) / n, yb = y0 + ((y1 - y0) * (r + 1)) / n, h = hash(Math.round(p.along + i), r, Math.round(p.across)), w = p.w([i + 0.5, ya, 0]), q = g && h > 0.72 ? 0.028 : 0.008;
      const c = mul(mix(a, b, h * 0.7), macro(w[0], w[1], w[2]));
      p.box(i * L + q, (i + 1) * L - q, ya + q, yb - q, 0, 0.17 + (h > 0.5 ? 0.05 : 0), c, 'flrtu', 0.05);
      if (h > 0.85 && yb - ya > 0.9) p.box(i * L + 0.28, (i + 1) * L - 0.28, ya + 0.3, yb - 0.3, 0.1, 0.26, mul(c, 1.12), 'flrtu', 0.03);
    }
    if (o.top) p.box(-L, L, y1 - 0.02, y1 + 0.16, -0.25, 0.3, mul(a, 0.9), 'fbt', 0.04);
  },
  timber(p, s, y0, y1, o) {
    WALL.rock(p, { ...s, amp: 0.34 }, y0, y1, o); const w = lin(s.wood || '#6d4a2c'), L = o.half;
    const v = (x) => mul(w, 0.75 + 0.5 * hash(Math.round((p.along + x) * 3), 3, Math.round(p.across * 3)));
    p.box(-L, -L + 0.24, y0, y1, 0.1, 0.46, v(-1), 'fr', 0.03); p.box(L - 0.02, L, y0, y1, 0.1, 0.46, v(1), 'fl');
    if (y1 - y0 > 2) { p.box(-L, L, y1 - 0.42, y1 - 0.14, 0.12, 0.5, v(0), 'ftu', 0.03); for (const t of [1.1, 2.2]) p.box(-L, L, y0 + t, y0 + t + 0.2, 0.2, 0.36, v(t), 'ftu', 0.02); }
  },
  planks(p, s, y0, y1, o) {
    const a = A(s), b = B(s), d = 0.25, L = o.half;
    p.quad([-L, y0, 0.02], [L, y0, 0.02], [L, y1, 0.02], [-L, y1, 0.02], mul(b, 0.2));
    for (let k = Math.ceil((p.along - L) / d - 0.01); k * d < p.along + L - 0.01; k++) { const x = k * d - p.along, h = hash(k, 4, Math.round(p.across * 8)); p.box(x + 0.01, x + d - 0.01, y0, y1 - (o.top ? h * 0.14 : 0), 0, 0.09 + h * 0.04, mul(mix(a, b, h), 0.7 + h * 0.5), 'flrt', 0.012); }
    for (const t of [0.35, (y1 - y0) * 0.5, y1 - y0 - 0.45]) if (t > 0.1 && t < y1 - y0 - 0.2) p.box(-L, L, y0 + t, y0 + t + 0.2, 0.08, 0.2, mul(a, 0.8), 'ftu', 0.02);
  },
};
/** Beidseitig gebaute Wand (Innenwände, niedrige Mauern). */
export function wall2(p, s, y0, y1, o = {}) { wall(p, s, y0, y1, o); wall(p.turn(Math.PI), s, y0, y1, { ...o, back: true }); }

/** Pfosten an Ecken und freien Enden. */
export function post(p, s, h, r = 0.36) {
  const a = A(s), b = B(s), mc = macro(p.x, 1, p.z);
  if (s.t === 'timber') { p.box(-0.3, 0.3, 0, h, -0.3, 0.3, mul(lin(s.wood || '#6d4a2c'), 0.9), 'fblrt', 0.04); return; }
  if (s.t === 'rock') {
    const n = s.facet ? 7 : 9, R = (q, y) => (r * 0.85 + (s.amp ?? 0.55) * 0.62 * ridge((p.x + Math.sin(q) * r) * 0.9, (p.y + y) * 0.6, (p.z + Math.cos(q) * r) * 0.9, 3)) * (1 + 0.2 * Math.max(0, 1 - y));
    p.sheet(n, Math.max(2, Math.round(h * 2.2)), (u, v) => {
      const q = u * TAU, y = v * h, rr = R(q, y), w = p.w([Math.sin(q) * rr, y, Math.cos(q) * rr]), c = cover(s, mul(mix(a, b, fbm(w[0], w[1], w[2], 2)), (0.5 + rr * 0.8) * mc), w[0], w[1], w[2], 0);
      return [Math.sin(q) * rr, y, Math.cos(q) * rr, c[0], c[1], c[2]];
    }, s.facet);
    p.prism(0, 0, n, r * 1.15, 0.02, h - 0.02, h + 0.14, mul(a, mc), { cap: false }); return;
  }
  if (s.t === 'basalt') { for (const [x, z, k] of [[0, 0, 1.06], [0.3, 0.1, 0.9], [-0.24, 0.2, 0.96], [0.06, -0.3, 0.84], [-0.2, -0.2, 0.76]]) p.prism(x * r * 2.6, z * r * 2.6, 6, r * 0.55, r * 0.52, 0, h * k, mul(mix(a, b, k), mc), { turn: 0.5 }); return; }
  if (s.t === 'planks') { p.box(-0.16, 0.16, 0, h + 0.06, -0.16, 0.16, mul(a, 0.9 * mc), 'fblrt', 0.03); return; }
  const n = s.t === 'panel' ? 1 : Math.max(2, Math.round(h / 0.8)), g = s.glow && s.t === 'panel' ? lin(s.glow) : null, Q = [0, 1, 2, 3].map((q) => p.turn((q * Math.PI) / 2));
  for (let k = 0; k < n; k++) {
    const e = r + 0.03 * hash(k, Math.round(p.x * 4), Math.round(p.z * 4)), v = (0.85 + 0.2 * hash(k, 1, Math.round(p.z))) * mc, c = cover(s, mul(mix(a, b, hash(k, 8, Math.round(p.x + p.z))), v), p.x, p.y + (k * h) / n, p.z, k ? 0 : 0.5);
    Q.forEach((t, q) => t.box(-e, e, (k * h) / n + 0.01, ((k + 1) * h) / n - 0.01, 0, e, c, q ? 'f' : 'ft', 0.04));
  }
  p.box(-r - 0.07, r + 0.07, h - 0.02, h + 0.2, -r - 0.07, r + 0.07, mul(a, 1.05 * mc), 'fblrt', 0.05);
  if (g) for (const t of Q) t.box(-0.05, 0.05, 0.3, h - 0.3, r, r + 0.05, g, 'flr', 0, 0.9);
}

// ------------------------------------------------------------------------------------------------ Böden (Oberkante y = 0, Feldmitte)
export function floor(p, s, same) { (FLOOR[s.t] || FLOOR.slabs)(p, s, same || (() => true)); }
const under = (p, y, col, glow = 0) => p.quad([-1, y, 1], [1, y, 1], [1, y, -1], [-1, y, -1], col, glow);
/** Platte mit gebrochenem Rand. */
function tile(p, x0, z0, x1, z1, y, e, d, c, v = null) {
  p.quad([x0 + e, y, z1 - e], [x1 - e, y, z1 - e], [x1 - e, y, z0 + e], [x0 + e, y, z0 + e], v || c); const q = y - d;
  p.quad([x0, q, z1], [x1, q, z1], [x1 - e, y, z1 - e], [x0 + e, y, z1 - e], mul(c, 0.8)); p.quad([x1, q, z1], [x1, q, z0], [x1 - e, y, z0 + e], [x1 - e, y, z1 - e], mul(c, 0.7));
  p.quad([x1, q, z0], [x0, q, z0], [x0 + e, y, z0 + e], [x1 - e, y, z0 + e], mul(c, 0.6)); p.quad([x0, q, z0], [x0, q, z1], [x0 + e, y, z1 - e], [x0 + e, y, z0 + e], mul(c, 0.75));
}
const FLOOR = {
  slabs(p, s) {
    const a = A(s), b = B(s), r = rngAt(p.x, 1, p.z), out = [], min = s.size || 0.62, g = 0.014;
    const cut = (x0, z0, x1, z1, n) => {
      const w = x1 - x0, d = z1 - z0;
      if (n <= 0 || (w < min * 1.9 && d < min * 1.9) || (n < 2 && r() < 0.35)) { out.push([x0, z0, x1, z1]); return; }
      const t = r.r(0.38, 0.62);
      if (w > d || (w === d && r() < 0.5)) { cut(x0, z0, x0 + w * t, z1, n - 1); cut(x0 + w * t, z0, x1, z1, n - 1); } else { cut(x0, z0, x1, z0 + d * t, n - 1); cut(x0, z0 + d * t, x1, z1, n - 1); }
    };
    cut(-1, -1, 1, 1, 3);
    under(p, -0.05, cover({ moss: s.moss && [s.moss[0], s.moss[1] + 0.4] }, mul(b, 0.3), p.x, 0, p.z));
    for (const [x0, z0, x1, z1] of out) {
      const y = (r() - 0.5) * 0.03, w = p.w([(x0 + x1) / 2, 0, (z0 + z1) / 2]), c = cover(s, mul(mix(a, b, r()), (0.8 + r() * 0.35) * macro(w[0], 0, w[2])), w[0], 0, w[2]), v = () => mul(c, 0.92 + r() * 0.16);
      tile(p, x0 + g, z0 + g, x1 - g, z1 - g, y, 0.03, 0.045, c, [v(), v(), v(), v()]);
    }
  },
  mosaik(p, s) {
    const a = A(s), b = B(s), g = lin(s.c?.[2] || '#b08a3c'), e = 0.012; under(p, -0.03, mul(b, 0.3));
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = -1 + i * 0.5, z = -1 + j * 0.5, w = p.w([x + 0.25, 0, z + 0.25]), ci = Math.round(w[0] * 2 - 0.5), cj = Math.round(w[2] * 2 - 0.5), h = hash(ci, 2, cj), y = (h - 0.5) * 0.014;
      const c = mul((ci & 7) === 0 || (cj & 7) === 0 ? g : (ci + cj) & 1 ? a : b, (0.8 + h * 0.3) * macro(w[0], 0, w[2]));
      p.quad([x + e, y, z + 0.5 - e], [x + 0.5 - e, y, z + 0.5 - e], [x + 0.5 - e, y, z + e], [x + e, y, z + e], c);
    }
  },
  field(p, s) {
    const a = A(s), b = B(s), d = s.c?.[2] ? lin(s.c[2]) : null, n = s.facet ? 5 : 7, amp = s.amp ?? 0.12;
    p.sheet(n, n, (u, v) => {
      const x = u * 2 - 1, z = 1 - v * 2, w = p.w([x, 0, z]), h = fbm(w[0] * 0.9, 3, w[2] * 0.9, 3) - 0.5, t = fbm(w[0] * 2.4, 9, w[2] * 2.4, 2);
      let c = mul(mix(a, b, cl(t * 1.5 - 0.25)), (0.92 + h * 0.9) * macro(w[0], 0, w[2])); if (d && noise(w[0] * 5, 1, w[2] * 5) > 0.74) c = mix(c, d, 0.7);
      c = cover(s, c, w[0], 0, w[2]); return [x, h * amp, z, c[0], c[1], c[2]];
    }, s.facet);
  },
  hex(p, s) {
    const a = A(s), b = B(s), r = 0.3, dx = r * Math.sqrt(3), dz = r * 1.5, g = s.glow ? lin(s.glow) : null; under(p, -0.09, g || mul(b, 0.25), g ? 0.7 : 0);
    for (let k = Math.ceil((p.z - 1) / dz); k * dz < p.z + 1; k++) for (let i = Math.floor((p.x - 1) / dx) - 1; i * dx < p.x + 1.3; i++) {
      const X = (i + (k & 1 ? 0.5 : 0)) * dx, Z = k * dz; if (X < p.x - 1 || X >= p.x + 1) continue; const h = hash(i, 3, k);
      p.prism(X - p.x, Z - p.z, 6, r * 0.99, r * 0.95, -0.12, g && h > 0.9 ? -0.075 : (h - 0.5) * 0.05, mul(mix(a, b, h), (0.8 + h * 0.4) * macro(X, 0, Z)));
    }
  },
  planks(p, s) {
    const a = A(s), b = B(s), d = 1 / 3; under(p, -0.09, mul(b, 0.18));
    for (let k = 0; k < 6; k++) {
      const z = -1 + k * d, W = Math.round((p.z + z) * 3), h = hash(W, 1, 0), cut = Math.ceil((p.x - 1 + h * 4) / 4) * 4 - h * 4 - p.x, seg = cut > -0.95 && cut < 0.95 ? [[-1, cut], [cut, 1]] : [[-1, 1]];
      for (const [x0, x1] of seg) { const id = Math.floor((p.x + (x0 + x1) / 2 + h * 4) / 4); p.box(x0 + (x0 > -1 ? 0.01 : 0), x1 - (x1 < 1 ? 0.01 : 0), -0.1, (h - 0.5) * 0.02, z + 0.01, z + d - 0.01, mul(mix(a, b, hash(W, 5, id)), 0.75 + 0.4 * hash(W, 2, id)), 'ft', 0.01); }
    }
  },
  panel(p, s) {
    const a = A(s), b = B(s), g = s.glow ? lin(s.glow) : null; under(p, -0.04, g || mul(b, 0.3), g ? 0.8 : 0);
    for (const i of [-1, 0]) for (const j of [-1, 0]) { const h = hash(Math.round(p.x + i), 6, Math.round(p.z + j)), q = g && h > 0.7 ? 0.03 : 0.008; tile(p, i + q, j + q, i + 1 - q, j + 1 - q, 0, 0.04, 0.04, mul(mix(a, b, h), (0.85 + h * 0.25) * macro(p.x + i, 0, p.z + j))); }
  },
  grate(p, s) {
    const a = A(s); under(p, -0.5, s.glow ? mul(lin(s.glow), 0.5) : [0.004, 0.004, 0.005], s.glow ? 0.5 : 0);
    for (let k = 0; k < 8; k++) { const t = -1 + k * 0.25; p.box(t + 0.08, t + 0.15, -0.08, 0, -1, 1, a, 'tlr'); p.box(-1, 1, -0.07, -0.01, t + 0.09, t + 0.15, mul(a, 0.8), 'tf'); }
  },
  teppich(p, s, same) {
    floor(p, s.under || { t: 'slabs', c: ['#57514a', '#3f3b36'] }, same);
    const a = A(s), g = B(s), y = 0.035, b = 0.1, [N, E, S, W] = [0, 1, 2, 3].map((d) => !same(d)), X0 = W ? -0.8 : -1, X1 = E ? 0.8 : 1, Z0 = N ? -0.8 : -1, Z1 = S ? 0.8 : 1;
    const t = (x0, z0, x1, z1, c) => p.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], mul(c, macro(p.x, 4, p.z)));
    const i0 = X0 + (W ? b : 0), i1 = X1 - (E ? b : 0), k0 = Z0 + (N ? b : 0), k1 = Z1 - (S ? b : 0);
    t(i0, k0, i1, k1, a); if (W) t(X0, Z0, i0, Z1, g); if (E) t(i1, Z0, X1, Z1, g); if (N) t(i0, Z0, i1, k0, g); if (S) t(i0, k1, i1, Z1, g);
  },
};
/** Rampe: fünf Stufen (bei Naturböden ein Hang), steigt nach −z des Rahmens um einen Meter. */
export function ramp(p, s, h = 1) {
  const a = A(s), b = B(s), mc = macro(p.x, 0, p.z);
  if (s.t === 'field') {
    p.sheet(6, 6, (u, v) => { const x = u * 2 - 1, z = 1 - v * 2, w = p.w([x, 0, z]), n = fbm(w[0], 3, w[2], 3) - 0.5, c = cover(s, mul(mix(a, b, n + 0.5), mc), w[0], 0, w[2]); return [x, v * h + n * 0.1, z, c[0], c[1], c[2]]; }, s.facet);
    p.quad([-1, 0, -1], [-1, 0, 1], [-1, 0, 1], [-1, h, -1], mul(b, 0.6)); p.quad([1, 0, 1], [1, 0, -1], [1, h, -1], [1, 0, 1], mul(b, 0.6)); return;
  }
  const n = 5, wood = s.t === 'planks';
  for (let k = 0; k < n; k++) {
    const z1 = 1 - (k * 2) / n, y = ((k + 1) * h) / n, c = mul(mix(a, b, hash(k, Math.round(p.x), Math.round(p.z))), (0.85 + 0.25 * hash(k, 2, Math.round(p.x))) * mc);
    if (wood) p.box(-1, 1, y - 0.1, y, z1 - 0.44, z1, c, 'flrtu', 0.02); else { p.box(-1, 1, 0, y, -1, z1, c, 'flr', 0.03); p.quad([-1, y, z1 - 0.03], [1, y, z1 - 0.03], [1, y, z1 - 2 / n], [-1, y, z1 - 2 / n], mul(c, 1.1)); }
  }
}
/** Decke: Unterseite, y = Höhe des Rahmens. */
export function ceiling(p, s) {
  const a = A(s), b = B(s);
  if (s.t === 'rock') {
    p.sheet(6, 6, (u, v) => { const x = u * 2 - 1, z = v * 2 - 1, w = p.w([x, 0, z]), r = ridge(w[0] * 0.5, 50, w[2] * 0.5, 3), c = mul(mix(a, b, r), (1.15 - r * 0.8) * 0.7 * macro(w[0], 9, w[2])); return [x, 0.25 - r * r * (s.amp ?? 0.7), z, c[0], c[1], c[2]]; }, s.facet); return;
  }
  const c = mul(mix(a, b, 0.5), 0.62 * macro(p.x, 9, p.z)), wood = s.t === 'planks', d = wood ? 0.25 : 1, rib = s.rib ? lin(s.rib) : mul(a, 0.8), t = wood ? 0.16 : 0.2;
  for (let x = -1; x < 0.999; x += d) p.quad([x + 0.006, 0, -1], [x + d - 0.006, 0, -1], [x + d - 0.006, 0, 1], [x + 0.006, 0, 1], mul(c, 0.8 + 0.4 * hash(Math.round((p.x + x) * 4), 7, wood ? 0 : Math.round(p.z))));
  p.box(-1, 1, -0.28, 0, -1, -1 + t, rib, 'fub', 0.02); if (!wood) p.box(-1, -1 + t, -0.28, 0, -1, 1, rib, 'rul');
}

// ------------------------------------------------------------------------------------------------ Türen und Durchgänge (Rahmenmitte)
export const OPEN = 0.74, HEAD = 2.7;
export function frame(p, s, h, o = {}) {
  const c = mul(A(s), 1.08 * macro(p.x, 1, p.z)), top = Math.min(h, HEAD), T = [p, p.turn(Math.PI)], n = 4;
  for (const t of T) for (const x of [-1, OPEN]) for (let k = 0; k < n; k++) t.box(x, x + 1 - OPEN, (k * top) / n + 0.008, ((k + 1) * top) / n - 0.008, 0, 0.36 - (k & 1) * 0.03, mul(c, 0.86 + 0.3 * hash(k, Math.round(p.x * 2), Math.round(p.z * 2) + (x > 0 ? 9 : 0))), 'flrt', 0.035);
  if (h < HEAD) return;
  if (!o.arch) { p.box(-1, 1, HEAD, HEAD + 0.32, -0.38, 0.38, mul(c, 1.05), 'fbtu', 0.04); return; }
  const R = OPEN, cy = HEAD - R - 0.05, m = 7, O = R + 0.3, H = HEAD + 0.32 - cy;
  for (const t of T) for (let k = 0; k < m; k++) {
    const q0 = (Math.PI * k) / m, q1 = (Math.PI * (k + 1)) / m, P = (q, r, z) => [Math.cos(q) * r, cy + Math.sin(q) * r, z], col = mul(c, 0.88 + 0.26 * hash(k, Math.round(p.x), Math.round(p.z))), z = k === 3 ? 0.42 : 0.36;
    // Zwickel bis zum rechteckigen Rand: Strahl aus der Bogenmitte auf die Kante der Öffnung verlängern
    const E = (q) => { const l = Math.max(O, Math.min(1 / Math.max(1e-3, Math.abs(Math.cos(q))), H / Math.max(1e-3, Math.sin(q)))); return P(q, l, 0.2); };
    t.quad(P(q0 + 0.02, R, z), P(q0 + 0.02, O, z), P(q1 - 0.02, O, z), P(q1 - 0.02, R, z), col); t.quad(P(q0, R, 0), P(q0, R, z), P(q1, R, z), P(q1, R, 0), mul(col, 0.6)); t.quad(P(q0, O, 0.2), E(q0), E(q1), P(q1, O, 0.2), mul(c, 0.7));
  }
}
/** Türblatt in der Öffnung. Wird in ein eigenes, bewegliches Netz gezeichnet. */
export function leaf(p, kind, d = {}) {
  const w = OPEN, h = HEAD, iron = lin(d.iron || '#4a4d52'), T = [p, p.turn(Math.PI)];
  if (kind === 'bars') {
    for (let k = 0; k < 7; k++) { const x = -w + 0.1 + k * ((2 * w - 0.2) / 6); p.prism(x, 0, 6, 0.035, 0.035, 0.16, h - 0.04, iron, { cap: false, dark: 0.8 }); p.prism(x, 0, 6, 0.004, 0.05, 0, 0.18, iron, { cap: false }); }
    for (const y of [0.55, 1.15, 1.75, 2.35]) p.box(-w + 0.02, w - 0.02, y, y + 0.07, -0.05, 0.05, iron, 'fbtu', 0.01); return;
  }
  const t = d.door || 'holz', a = lin(d.c || { holz: '#6b4526', eisen: '#565b62', stein: '#6d6860', eis: '#a9d4ea', uldrun: '#2b3644' }[t] || '#6b4526');
  for (const q of T) {
    if (t === 'holz') {
      const b = (2 * w - 0.04) / 6;
      for (let k = 0; k < 6; k++) q.box(-w + 0.025 + k * b, -w + 0.015 + (k + 1) * b, 0.03, h - 0.03, 0, 0.06, mul(a, 0.75 + 0.5 * hash(k, 3, Math.round(p.x + p.z))), 'flr', 0.012);
      for (const y of [0.4, 1.35, 2.25]) q.box(-w + 0.02, w - 0.02, y, y + 0.13, 0, 0.085, iron, 'ftu', 0.012);
    } else if (t === 'uldrun') {
      const g = lin(d.glow || '#58c8ff'); q.box(-w + 0.01, -0.012, 0.02, h - 0.02, 0, 0.09, a, 'fr', 0.04); q.box(0.012, w - 0.01, 0.02, h - 0.02, 0, 0.09, a, 'fl', 0.04);
      q.quad([-0.02, 0.02, 0.05], [0.02, 0.02, 0.05], [0.02, h, 0.05], [-0.02, h, 0.05], g, 1); for (const x of [-0.4, 0.4]) q.box(x - 0.03, x + 0.03, 0.4, h - 0.4, 0.08, 0.1, g, 'f', 0, 0.85);
    } else {
      const n = t === 'stein' ? 3 : 2; for (let k = 0; k < n; k++) q.box(-w + 0.02, w - 0.02, 0.02 + (k * (h - 0.04)) / n, 0.01 + ((k + 1) * (h - 0.04)) / n, 0, 0.1, mul(a, 0.9 + 0.16 * k), 'f', 0.05);
      if (t === 'eisen') for (let k = 0; k < 5; k++) for (const y of [0.15, h / 2, h - 0.2]) q.box(-w + 0.11 + k * 0.3, -w + 0.17 + k * 0.3, y, y + 0.06, 0.1, 0.13, mul(iron, 1.5), 'flrt', 0.015);
    }
    if (t !== 'uldrun') q.box(w - 0.27, w - 0.17, 1.15, 1.33, 0.08, 0.15, mul(iron, 1.5), 'flrtu', 0.02);
  }
  p.box(-w + 0.02, w - 0.02, 0.03, h - 0.03, -0.06, 0.06, mul(a, 0.6), 'lrt');
}
export function rail(p, s, d) {
  const metal = s?.t === 'panel' || s?.t === 'basalt', c = lin(metal ? d?.iron || '#4c4f55' : d?.wood || '#6d4a2c');
  for (const x of [-0.94, 0]) p.box(x - 0.05, x + 0.05, 0, 0.98, -0.05, 0.05, c, 'fblrt', 0.012);
  for (const y of [0.45, 0.88]) p.box(-1, 1, y, y + 0.08, -0.035, 0.035, mul(c, 1.1), 'fbtu', 0.01);
}
/** Risse über einer Wand (Hinweis auf eine brüchige Stelle). */
export function cracks(p, h = 3, z = 0.27) {
  const r = rngAt(p.x, 3, p.z), c = [0.006, 0.005, 0.005];
  for (let n = 0; n < 6; n++) {
    let x = r.r(-0.35, 0.35), y = h * 0.42 + r.r(-0.4, 0.4), q = r.r(0, TAU), w = 0.05;
    for (let k = 0; k < 7 && w > 0.008; k++) {
      const l = r.r(0.16, 0.38), X = cl(x + Math.cos(q) * l, -0.92, 0.92), Y = Math.max(0.1, y + Math.sin(q) * l), nx = -Math.sin(q) * w, ny = Math.cos(q) * w;
      p.quad([x - nx, y - ny, z], [X - nx * 0.7, Y - ny * 0.7, z], [X + nx * 0.7, Y + ny * 0.7, z], [x + nx, y + ny, z], c); x = X; y = Y; q += r.r(-0.8, 0.8); w *= 0.8;
    }
  }
}
