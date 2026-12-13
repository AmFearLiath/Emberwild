// Sammelt Dreiecke vieler Teile in wenige Netze: je Schicht (Boden, Wand nach Himmelsrichtung …) und Werkstoff ein Puffer.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
const FIELDS = [['pos', 3], ['nor', 3], ['col', 3], ['uv', 2], ['glow', 1]];

export class Sink {
  constructor() { this.cap = 512; this.n = 0; for (const [f, s] of FIELDS) this[f] = new Float32Array(this.cap * s); this.icap = 1024; this.m = 0; this.idx = new Uint32Array(this.icap); }
  _grow(k) {
    let c = this.cap; while (c < this.n + k) c *= 2;
    if (c === this.cap) return; this.cap = c;
    for (const [f, s] of FIELDS) { const a = new Float32Array(c * s); a.set(this[f].subarray(0, this.n * s)); this[f] = a; }
  }
  _growI(k) { let c = this.icap; while (c < this.m + k) c *= 2; if (c !== this.icap) { const a = new Uint32Array(c); a.set(this.idx.subarray(0, this.m)); this.idx = a; this.icap = c; } }
  /** Ecke anfügen. glow 0..1: so viel der Farbe leuchtet von selbst (Werkstoffe aus materials.js). */
  v(x, y, z, nx, ny, nz, r, g, b, glow = 0) {
    this._grow(1); const n = this.n++, p = n * 3, q = n * 2;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.nor[p] = nx; this.nor[p + 1] = ny; this.nor[p + 2] = nz; this.col[p] = r; this.col[p + 1] = g; this.col[p + 2] = b; this.glow[n] = glow;
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    if (ay >= ax && ay >= az) { this.uv[q] = x * 0.5; this.uv[q + 1] = z * 0.5; } else { this.uv[q] = (ax >= az ? z : x) * 0.5; this.uv[q + 1] = y * 0.5; }
    return n;
  }
  tri(a, b, c) { this._growI(3); this.idx[this.m++] = a; this.idx[this.m++] = b; this.idx[this.m++] = c; }
  /** Fertiges Teil (GLB) mit Matrix und Farbfaktor anfügen. */
  add(geo, M, tint) {
    const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, U = geo.attributes.uv, c = P.count, first = this.n, t = tint || [1, 1, 1];
    this._grow(c); _nm.getNormalMatrix(M);
    for (let i = 0; i < c; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(M); if (N) _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); else _n.set(0, 1, 0);
      const k = this.v(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, (C ? C.getX(i) : 1) * t[0], (C ? C.getY(i) : 1) * t[1], (C ? C.getZ(i) : 1) * t[2]);
      if (U) { this.uv[k * 2] = U.getX(i); this.uv[k * 2 + 1] = U.getY(i); }
    }
    const I = geo.index, flip = M.determinant() < 0, n = I ? I.count : c; this._growI(n);
    for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; this.tri(first + a, first + (flip ? d : b), first + (flip ? b : d)); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n, nor = new Int8Array(n * 4), col = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); col[i * 4 + k] = Math.min(65535, Math.max(0, this.col[i * 3 + k] * 65535)); }
      col[i * 4 + 3] = Math.round((1 - this.glow[i]) * 65535);
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.idx.subarray(0, this.m)) : this.idx.slice(0, this.m), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** Schichten × Werkstoffe. */
export class Sinks {
  constructor() { this.map = new Map(); }
  get(layer, mat) { const k = layer + '|' + mat.uuid; let e = this.map.get(k); if (!e) this.map.set(k, e = { layer, mat, sink: new Sink() }); return e.sink; }
  *meshes() {
    for (const e of this.map.values()) {
      if (!e.sink.m) continue;
      const m = new THREE.Mesh(e.sink.geometry(), e.mat); m.matrixAutoUpdate = false; m.name = 'dgn|' + e.layer; m.userData.layer = e.layer; yield m;
    }
  }
}

// ------------------------------------------------------------------------------------------------ Zufall und Rauschen (an Weltorte gebunden)
export function hash(x, y = 0, z = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export function rngAt(x, y = 0, z = 0) {
  let s = Math.floor(hash(Math.round(x * 16), Math.round(y * 16) + 7, Math.round(z * 16)) * 4294967295) || 1;
  const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + f() * (b - a); f.pick = (A) => A[Math.floor(f() * A.length)]; return f;
}
const S = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = S(x - i), v = S(y - j), w = S(z - k);
  return mix(mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x, y, z, o = 3) => { let a = 0.5, s = 0, t = 0; for (let k = 0; k < o; k++) { s += a * noise(x, y, z); t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; z = z * 2.03 + 9.2; } return s / t; };
export const ridge = (x, y, z, o = 3) => { let a = 0.5, s = 0, t = 0; for (let k = 0; k < o; k++) { s += a * (1 - Math.abs(noise(x, y, z) * 2 - 1)); t += a; a *= 0.5; x = x * 2.1 + 5.3; y = y * 2.1 + 11.9; z = z * 2.1 + 2.1; } return s / t; };
