// Physics debris: one InstancedMesh per debris KIND (built-ins stone, wood, bone, ice, flesh, metal, ash +
// registered kinds such as monster rig parts and destructible fragments). Structure-of-arrays simulation: gravity,
// bounce, ground friction, tumbling spin, "settle flat" on the ground, wall bounce against the nav grid, then a
// sink (or crumble) at the end of life. Quality preset = soft total budget; per-kind buffers are allocated once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../../core/G.js';
import { fxBudget, uploadAttr } from './common.js';
import { groundY } from '../../world/ground.js';

const GRAV = 22;
const HERO_CLEAR = 1.5;   // m: resting debris this close to the hero sinks away early (see update)
const _col = new THREE.Color();
const _q = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _qf = new THREE.Quaternion();
const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3(), _s = new THREE.Vector3();

class DebrisKind {
  /**
   * opts: {cap, bounce, friction, life:[a,b], sink (s), crumble (bool: shrink instead of sink), size:[a,b] (random
   * uniform scale for count-spawns), stretch:[x,y,z] (scale multipliers), color, colorJitter, castShadow, spin,
   * scale (extra uniform scale), settle (bool)}
   */
  constructor(id, geometry, material, opts = {}) {
    this.id = id;
    const cap = this.cap = opts.cap ?? 64;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const bb = geometry.boundingBox;
    this.cx = (bb.min.x + bb.max.x) / 2; this.cy = (bb.min.y + bb.max.y) / 2; this.cz = (bb.min.z + bb.max.z) / 2;
    this.hx = Math.max(0.01, (bb.max.x - bb.min.x) / 2); this.hy = Math.max(0.01, (bb.max.y - bb.min.y) / 2); this.hz = Math.max(0.01, (bb.max.z - bb.min.z) / 2);
    this.bounce = opts.bounce ?? 0.3; this.friction = opts.friction ?? 0.6;
    this.lifeR = opts.life ?? [5, 8]; this.sink = opts.sink ?? 1.2; this.crumble = !!opts.crumble;
    this.sizeR = opts.size ?? [1, 1]; this.stretch = opts.stretch ?? [1, 1, 1];
    this.color = opts.color ?? 0xffffff; this.colorJitter = opts.colorJitter ?? 0;
    this.spin = opts.spin ?? 10; this.scale = opts.scale ?? 1; this.settle = opts.settle !== false;
    const F = () => new Float32Array(cap);
    this.px = F(); this.py = F(); this.pz = F(); this.vx = F(); this.vy = F(); this.vz = F();
    this.qx = F(); this.qy = F(); this.qz = F(); this.qw = F(); this.wx = F(); this.wy = F(); this.wz = F();
    this.sx = F(); this.sy = F(); this.sz = F(); this.t = F(); this.life = F(); this.rest = new Uint8Array(cap);
    this.cr = F(); this.cg = F(); this.cb = F();
    this.arrays = [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.qx, this.qy, this.qz, this.qw, this.wx, this.wy, this.wz,
      this.sx, this.sy, this.sz, this.t, this.life, this.cr, this.cg, this.cb];
    this.count = 0;
    const mesh = this.mesh = new THREE.InstancedMesh(geometry, material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, _col.setRGB(1, 1, 1));
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.name = 'debris_' + id;
    this.colorDirty = false;
  }

  /** Index of the oldest chunk (recycled when the kind or the budget is full). */
  oldest() {
    let best = 0, bk = -1;
    for (let i = 0; i < this.count; i++) { const k = this.t[i] / this.life[i]; if (k > bk) { bk = k; best = i; } }
    return best;
  }

  copy(d, s) {
    const A = this.arrays;
    for (let k = 0; k < A.length; k++) A[k][d] = A[k][s];
    this.rest[d] = this.rest[s];
  }

  /** World half-extent along Y of the oriented box of chunk i. */
  extentY(i) {
    const x = this.qx[i], y = this.qy[i], z = this.qz[i], w = this.qw[i];
    const r10 = 2 * (x * y + w * z), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - w * x);
    return Math.abs(r10) * this.hx * this.sx[i] + Math.abs(r11) * this.hy * this.sy[i] + Math.abs(r12) * this.hz * this.sz[i];
  }
}

// ---------------------------------------------------------------- built-in geometries / materials
function jitterGeo(geo, amount, seed) {
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const p = geo.getAttribute('position');
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let o = map.get(key);
    if (!o) { o = [(r() - 0.5) * amount, (r() - 0.5) * amount, (r() - 0.5) * amount]; map.set(key, o); }
    p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

function boneGeo() {
  const shaft = new THREE.CylinderGeometry(0.11, 0.13, 1, 6).toNonIndexed();
  const k1 = new THREE.IcosahedronGeometry(0.2, 0).translate(0.06, 0.5, 0);
  const k2 = new THREE.IcosahedronGeometry(0.2, 0).translate(-0.06, 0.5, 0);
  const k3 = new THREE.IcosahedronGeometry(0.19, 0).translate(0.06, -0.5, 0);
  const k4 = new THREE.IcosahedronGeometry(0.19, 0).translate(-0.06, -0.5, 0);
  for (const g of [shaft, k1, k2, k3, k4]) g.deleteAttribute('uv');
  const m = mergeGeometries([shaft, k1, k2, k3, k4]);
  m.computeVertexNormals();
  return m.rotateZ(Math.PI / 2);
}

function shardGeo() {
  // elongated crystal: octahedron stretched + skewed for a glassy shard
  const g = new THREE.OctahedronGeometry(0.5, 0);
  g.scale(0.42, 1.25, 0.3);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.1) p.setX(i, p.getX(i) + 0.12);
  g.computeVertexNormals();
  return g;
}

/** Fresnel rim + inner glow for glassy ice (onBeforeCompile on MeshStandardMaterial). */
export function glassify(mat, rim = new THREE.Color(0.32, 0.6, 1.0)) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: rim };
    sh.fragmentShader = 'uniform vec3 uRim;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       { float fr = 1.0 - abs(dot(normal, normalize(vViewPosition)));
         totalEmissiveRadiance += uRim * (pow(fr, 2.5) * 1.1 + 0.08); }`);
  };
  mat.customProgramCacheKey = () => 'ew-glass';
  return mat;
}

export class DebrisSystem {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'debris';
    this.kinds = new Map();
    this.list = [];       // kinds in registration order (update iteration without allocation)
    this.total = 0;
  }

  init() {
    G.scene.add(this.group);
    const std = (color, rough, metal, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true, ...extra });
    this.register('stone', new THREE.DodecahedronGeometry(0.5, 0), std(0xffffff, 0.95, 0), { cap: 200, size: [0.14, 0.32], color: 0x5a5753, colorJitter: 0.08, bounce: 0.3 });
    this.register('wood', new THREE.BoxGeometry(0.28, 0.16, 1), std(0xffffff, 0.9, 0), { cap: 160, size: [0.25, 0.6], color: 0x4a3626, colorJitter: 0.08, bounce: 0.35 });
    // dirty, blood-dulled bone (was 0xd8cfb4 for 5–8 s: at mass kills a carpet of near-white bones out-shone the hero)
    this.register('bone', boneGeo(), std(0xffffff, 0.8, 0), { cap: 160, size: [0.2, 0.38], color: 0x9a8e76, colorJitter: 0.06, bounce: 0.4, life: [2.6, 4.2] });
    const ice = glassify(new THREE.MeshStandardMaterial({ color: 0xa8d8f8, roughness: 0.12, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.82, emissive: 0x2a5a8a, emissiveIntensity: 0.4 }));
    this.register('ice', shardGeo(), ice, { cap: 160, size: [0.35, 0.8], color: 0xffffff, colorJitter: 0.04, bounce: 0.25, friction: 0.35, life: [3.5, 5.5] });
    const flesh = std(0xffffff, 0.38, 0.05);
    this.register('flesh', jitterGeo(new THREE.IcosahedronGeometry(0.5, 0), 0.35, 7), flesh, { cap: 160, size: [0.16, 0.34], color: 0x4c150f, colorJitter: 0.06, bounce: 0.12, friction: 0.9, life: [5, 8] });
    this.register('metal', new THREE.BoxGeometry(0.6, 0.06, 0.45), std(0xffffff, 0.4, 0.8), { cap: 100, size: [0.2, 0.45], color: 0x6a6a70, colorJitter: 0.05, bounce: 0.45 });
    this.register('ash', jitterGeo(new THREE.DodecahedronGeometry(0.5, 0), 0.3, 13), std(0xffffff, 1, 0), { cap: 160, size: [0.1, 0.24], color: 0x2e2b28, colorJitter: 0.05, bounce: 0.05, friction: 1, life: [1.6, 2.6], crumble: true, sink: 1.2 });
  }

  /** Register (or return) a debris kind. See DebrisKind for opts. */
  register(id, geometry, material, opts = {}) {
    let k = this.kinds.get(id);
    if (k) return k;
    k = new DebrisKind(id, geometry, material, opts);
    this.kinds.set(id, k);
    this.list.push(k);
    this.group.add(k.mesh);
    return k;
  }

  /**
   * Spawn chunks of a kind. impulse: number (strength m/s) or {count, strength, size, x, y, z (added velocity),
   * vx, vy, vz (exact velocity of a single chunk), quat {x,y,z,w} (initial orientation), scale (number | {x,y,z}),
   * color, spin (rad/s), life}. Built-in kinds default to 8 random chunks, registered kinds to 1 chunk.
   * (x, y, z) is the geometry origin (= the source mesh position for rig parts / fragments).
   */
  spawn(kindId, x, y, z, impulse = 5) {
    const K = this.kinds.get(kindId) || this.kinds.get('stone');
    const imp = typeof impulse === 'number' ? { strength: impulse } : (impulse || {});
    const builtIn = this.list.indexOf(K) < 7;
    const n = imp.count ?? (builtIn ? 8 : 1);
    const str = imp.strength ?? 5;
    const budget = fxBudget().debris;
    let made = 0;
    for (let c = 0; c < n; c++) {
      let i;
      if (K.count < K.cap && this.total < budget) { i = K.count++; this.total++; }
      else if (K.count > 0) i = K.oldest();
      else break;
      // orientation
      if (imp.quat) { K.qx[i] = imp.quat.x; K.qy[i] = imp.quat.y; K.qz[i] = imp.quat.z; K.qw[i] = imp.quat.w; }
      else { _q.setFromEuler(_eul.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28)); K.qx[i] = _q.x; K.qy[i] = _q.y; K.qz[i] = _q.z; K.qw[i] = _q.w; }
      // scale
      let sx, sy, sz;
      if (imp.scale !== undefined) {
        if (typeof imp.scale === 'number') sx = sy = sz = imp.scale; else { sx = imp.scale.x; sy = imp.scale.y; sz = imp.scale.z; }
      } else { const u = K.sizeR[0] + Math.random() * (K.sizeR[1] - K.sizeR[0]); sx = sy = sz = u; }
      const sm = (imp.size ?? 1) * K.scale;
      K.sx[i] = sx * sm * K.stretch[0]; K.sy[i] = sy * sm * K.stretch[1]; K.sz[i] = sz * sm * K.stretch[2];
      // physics centre = origin + R * (S * centre)
      _v.set(K.cx * K.sx[i], K.cy * K.sy[i], K.cz * K.sz[i]).applyQuaternion(_q.set(K.qx[i], K.qy[i], K.qz[i], K.qw[i]));
      const jy = builtIn && imp.vx === undefined ? Math.random() * 0.3 : 0;
      K.px[i] = x + _v.x; K.py[i] = y + _v.y + jy + groundY(x, z); K.pz[i] = z + _v.z;
      if (imp.vx !== undefined || imp.vy !== undefined || imp.vz !== undefined) {
        K.vx[i] = imp.vx || 0; K.vy[i] = imp.vy || 0; K.vz[i] = imp.vz || 0;
      } else {
        const a = Math.random() * Math.PI * 2, up = 0.5 + Math.random() * 0.8, sp = str * (0.4 + Math.random() * 0.8);
        K.vx[i] = Math.cos(a) * sp + (imp.x || 0); K.vy[i] = up * sp + (imp.y || 0); K.vz[i] = Math.sin(a) * sp + (imp.z || 0);
      }
      const spin = imp.spin ?? K.spin;
      K.wx[i] = (Math.random() - 0.5) * 2 * spin; K.wy[i] = (Math.random() - 0.5) * 2 * spin; K.wz[i] = (Math.random() - 0.5) * 2 * spin;
      K.t[i] = 0;
      K.life[i] = imp.life ?? (K.lifeR[0] + Math.random() * (K.lifeR[1] - K.lifeR[0]));
      K.rest[i] = 0;
      _col.set(imp.color ?? K.color);
      if (K.colorJitter) _col.offsetHSL(0, 0, (Math.random() - 0.5) * K.colorJitter);
      K.cr[i] = _col.r; K.cg[i] = _col.g; K.cb[i] = _col.b;
      K.mesh.instanceColor.setXYZ(i, _col.r, _col.g, _col.b);
      K.colorDirty = true;
      made++;
    }
    return made;
  }

  /**
   * Spawn one chunk of a (registered) kind from an Object3D's world transform or a world Matrix4, e.g. a monster
   * part at its current pose: spawnFrom('ghoul_head_geo', mesh, {vx, vy, vz, spin, color, life}).
   */
  spawnFrom(kindId, src, opts = {}) {
    const m = src && src.isMatrix4 ? src : src && src.matrixWorld ? src.matrixWorld : null;
    if (!m) return 0;
    m.decompose(_p, _qf, _s);
    return this.spawn(kindId, _p.x, _p.y - groundY(_p.x, _p.z), _p.z, { ...opts, count: 1, quat: _qf, scale: opts.scale ?? { x: _s.x, y: _s.y, z: _s.z } });
  }

  update(dt) {
    const nav = G.nav;
    // litter at the hero's feet (rig parts, bones, flesh that came to rest within HERO_CLEAR m) sinks into the ash early,
    // so after a mass kill the hero stands on clear ground and his silhouette / ring read at once (carry, pass 3)
    const P = G.player && G.player.alive ? G.player.pos : null;
    const hx = P ? P.x : 0, hz = P ? P.z : 0, R2 = HERO_CLEAR * HERO_CLEAR;
    for (let k = 0; k < this.list.length; k++) {
      const K = this.list[k];
      if (K.count === 0) { if (K.mesh.visible) { K.mesh.visible = false; K.mesh.count = 0; } continue; }
      let i = 0;
      while (i < K.count) {
        K.t[i] += dt;
        if (P && K.rest[i] && K.life[i] - K.t[i] > K.sink + 0.3) {
          const dx = K.px[i] - hx, dz = K.pz[i] - hz;
          if (dx * dx + dz * dz < R2) K.life[i] = K.t[i] + K.sink + 0.3;
        }
        if (K.t[i] >= K.life[i]) {
          K.count--; this.total--;
          if (i !== K.count) { K.copy(i, K.count); K.mesh.instanceColor.setXYZ(i, K.cr[i], K.cg[i], K.cb[i]); K.colorDirty = true; }
          continue;
        }
        if (!K.rest[i] && dt > 0) this._step(K, i, dt, nav);
        i++;
      }
      this._write(K);
    }
  }

  _step(K, i, dt, nav) {
    K.vy[i] -= GRAV * dt;
    const nx = K.px[i] + K.vx[i] * dt, nz = K.pz[i] + K.vz[i] * dt;
    const gy = groundY(K.px[i], K.pz[i]);
    if (nav && K.py[i] < gy + 2.2 && (K.vx[i] !== 0 || K.vz[i] !== 0) && nav.isWalkable(K.px[i], K.pz[i]) && !nav.isWalkable(nx, nz)) {
      K.vx[i] *= -0.35; K.vz[i] *= -0.35;     // bounce off walls / props
    } else { K.px[i] = nx; K.pz[i] = nz; }
    K.py[i] += K.vy[i] * dt;
    // integrate orientation: q += 0.5 * (0, w) * q * dt
    let qx = K.qx[i], qy = K.qy[i], qz = K.qz[i], qw = K.qw[i];
    const wx = K.wx[i], wy = K.wy[i], wz = K.wz[i], h = 0.5 * dt;
    const dx = h * (wx * qw + wy * qz - wz * qy), dy = h * (wy * qw + wz * qx - wx * qz);
    const dz = h * (wz * qw + wx * qy - wy * qx), dw = h * (-wx * qx - wy * qy - wz * qz);
    qx += dx; qy += dy; qz += dz; qw += dw;
    const inv = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
    K.qx[i] = qx * inv; K.qy[i] = qy * inv; K.qz[i] = qz * inv; K.qw[i] = qw * inv;
    // ground contact against the oriented box's lowest point
    const ey = K.extentY(i) + (nav && nav.ground ? groundY(K.px[i], K.pz[i]) : 0);
    if (K.py[i] < ey) {
      K.py[i] = ey;
      if (K.vy[i] < -1.6) {
        K.vy[i] = -K.vy[i] * K.bounce;
        const f = 1 - K.friction * 0.45;
        K.vx[i] *= f; K.vz[i] *= f;
        K.wx[i] *= 0.6; K.wy[i] *= 0.6; K.wz[i] *= 0.6;
      } else {
        K.vy[i] = 0;
        const f = Math.max(0, 1 - K.friction * 7 * dt);
        K.vx[i] *= f; K.vz[i] *= f;
        const wf = Math.max(0, 1 - 6 * dt);
        K.wx[i] *= wf; K.wy[i] *= wf; K.wz[i] *= wf;
        if (K.settle) this._settle(K, i, dt);
        const sp = K.vx[i] * K.vx[i] + K.vz[i] * K.vz[i];
        const ws = K.wx[i] * K.wx[i] + K.wy[i] * K.wy[i] + K.wz[i] * K.wz[i];
        if (sp < 0.02 && ws < 0.08 && K.t[i] > 0.4) K.rest[i] = 1;
      }
    }
  }

  /** Rotate a grounded chunk toward lying on its flattest face (the short axis most aligned with up). */
  _settle(K, i, dt) {
    _q.set(K.qx[i], K.qy[i], K.qz[i], K.qw[i]);
    const x = _q.x, y = _q.y, z = _q.z, w = _q.w;
    const r0 = 2 * (x * y + w * z), r1 = 1 - 2 * (x * x + z * z), r2 = 2 * (y * z - w * x); // world-y row of R
    const h0 = K.hx * K.sx[i], h1 = K.hy * K.sy[i], h2 = K.hz * K.sz[i];
    const longest = h0 > h1 ? (h0 > h2 ? 0 : 2) : (h1 > h2 ? 1 : 2);
    const s0 = longest === 0 ? -1 : Math.abs(r0) / h0, s1 = longest === 1 ? -1 : Math.abs(r1) / h1, s2 = longest === 2 ? -1 : Math.abs(r2) / h2;
    const best = s0 >= s1 && s0 >= s2 ? 0 : (s1 >= s2 ? 1 : 2);
    const rb = best === 0 ? r0 : best === 1 ? r1 : r2;
    const sign = rb >= 0 ? 1 : -1;
    _v.set(best === 0 ? sign : 0, best === 1 ? sign : 0, best === 2 ? sign : 0).applyQuaternion(_q);
    _qt.setFromUnitVectors(_v, _up).multiply(_q);
    _q.slerp(_qt, Math.min(1, dt * 7));
    K.qx[i] = _q.x; K.qy[i] = _q.y; K.qz[i] = _q.z; K.qw[i] = _q.w;
  }

  _write(K) {
    const m = K.mesh.instanceMatrix.array;
    for (let i = 0; i < K.count; i++) {
      const x = K.qx[i], y = K.qy[i], z = K.qz[i], w = K.qw[i];
      let sx = K.sx[i], sy = K.sy[i], sz = K.sz[i];
      let py = K.py[i];
      const rem = K.life[i] - K.t[i];
      if (rem < K.sink) {
        const k = 1 - rem / K.sink;
        if (K.crumble) { const s = 1 - k; sx *= s; sy *= s; sz *= s; }
        else { py -= k * K.extentY(i) * 2.2; const s = 1 - k * 0.3; sx *= s; sy *= s; sz *= s; }
      }
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const r00 = 1 - (yy + zz), r10 = xy + wz, r20 = xz - wy;
      const r01 = xy - wz, r11 = 1 - (xx + zz), r21 = yz + wx;
      const r02 = xz + wy, r12 = yz - wx, r22 = 1 - (xx + yy);
      // translation = centre - R * (S * geometryCentre)
      const ccx = K.cx * sx, ccy = K.cy * sy, ccz = K.cz * sz;
      const o = i * 16;
      m[o] = r00 * sx; m[o + 1] = r10 * sx; m[o + 2] = r20 * sx; m[o + 3] = 0;
      m[o + 4] = r01 * sy; m[o + 5] = r11 * sy; m[o + 6] = r21 * sy; m[o + 7] = 0;
      m[o + 8] = r02 * sz; m[o + 9] = r12 * sz; m[o + 10] = r22 * sz; m[o + 11] = 0;
      m[o + 12] = K.px[i] - (r00 * ccx + r01 * ccy + r02 * ccz);
      m[o + 13] = py - (r10 * ccx + r11 * ccy + r12 * ccz);
      m[o + 14] = K.pz[i] - (r20 * ccx + r21 * ccy + r22 * ccz);
      m[o + 15] = 1;
    }
    K.mesh.count = K.count;
    K.mesh.visible = K.count > 0;
    if (K.count) {
      uploadAttr(K.mesh.instanceMatrix, K.count * 16);
      if (K.colorDirty) { K.mesh.instanceColor.needsUpdate = true; K.colorDirty = false; }
    }
  }

  clear() {
    for (let k = 0; k < this.list.length; k++) { const K = this.list[k]; K.count = 0; K.mesh.count = 0; K.mesh.visible = false; }
    this.total = 0;
  }

  /** Compat with the pass-1 info(): `items.length` = live chunks. */
  get items() { return { length: this.total }; }
}

const _eul = new THREE.Euler();
