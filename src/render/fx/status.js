// Status visuals on actors (budgeted per preset): burning flames + embers + a small light, frozen ice crust
// (instanced glassy shards around the body) + frost mist, chill mist, shocked sparks + crackling micro-bolts,
// orbiting stun stars, weaken wisps + chevrons, fear glyph, poison bubbles, slow mist.
// G.fx.statusFx(actor, key, on). Actors need pos (Vector3), height, radius; records drop when actor.alive === false.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../../core/G.js';
import { fxBudget } from './common.js';
import { glassify } from './debris.js';
import { SPRITE_CELLS } from './textures.js';
import { groundY } from '../../world/ground.js';

const KEYS = { burn: 0, freeze: 1, chill: 2, shock: 3, stun: 4, weaken: 5, fear: 6, poison: 7, slow: 8 };
const ALIAS = { burning: 'burn', frozen: 'freeze', chilled: 'chill', shocked: 'shock', stunned: 'stun', weakened: 'weaken', feared: 'fear', poisoned: 'poison', slowed: 'slow' };
const CREST_CAP = 96;
const MAX_BURN_LIGHTS = 4;
const MICRO_BOLT = { color: 0xc8d8ff, width: 0.11, branches: 0, dur: 0.12, light: false, sparks: false, jag: 0.6 };
const MAX_BURN_FLAMES = 14;   // flame billboards on burning actors (shared FlameSystem)

function crustGeo() {
  const parts = [];
  const shard = (x, y, z, sx, sy, rx, rz) => {
    const g = new THREE.OctahedronGeometry(0.5, 0);
    g.deleteAttribute('uv');
    g.scale(sx, sy, sx * 0.8);
    g.rotateZ(rz); g.rotateX(rx);
    g.translate(x, y, z);
    parts.push(g);
  };
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (i % 2) * 0.2;
    const r = 0.95 + (i % 3) * 0.06;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // tilt outward
    const g = new THREE.OctahedronGeometry(0.5, 0);
    g.deleteAttribute('uv');
    const h = 0.55 + ((i * 7) % 5) * 0.12;
    g.scale(0.32, h, 0.26);
    g.translate(0, h * 0.35, 0);
    g.rotateX(0.35 + (i % 2) * 0.15);
    g.rotateY(-a + Math.PI / 2);
    g.translate(x, 0, z);
    parts.push(g);
  }
  shard(0.55, 0.62, 0.35, 0.3, 0.55, 0.4, -0.5);
  shard(-0.6, 0.75, -0.2, 0.28, 0.5, -0.3, 0.6);
  shard(0.1, 0.95, -0.62, 0.26, 0.45, 0.6, 0.2);
  const m = mergeGeometries(parts);
  m.computeVertexNormals();
  return m;
}

export class StatusFX {
  constructor() {
    this.records = [];
    this.map = new Map();
    this.fx = null;
    this.burnLights = 0;
    this.burnFlames = 0;
    this.t = 0;
  }

  init() {
    const mat = glassify(new THREE.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.15, metalness: 0.05, flatShading: true, transparent: true, opacity: 0.78, emissive: 0x2a5a8a, emissiveIntensity: 0.4 }));
    this.crust = new THREE.InstancedMesh(crustGeo(), mat, CREST_CAP);
    this.crust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.crust.count = 0;
    this.crust.frustumCulled = false;
    this.crust.castShadow = false;
    this.crust.renderOrder = 3;
    this.crust.name = 'statusCrust';
    G.scene.add(this.crust);
  }

  /** Turn a status visual on/off. key: burn|freeze|chill|shock|stun|weaken|fear|poison|slow (+ -ing/-ed aliases). */
  set(actor, key, on) {
    if (!actor || !actor.pos) return false;
    key = ALIAS[key] || key;
    const bit = KEYS[key];
    if (bit === undefined) return false;
    let r = this.map.get(actor);
    if (!r) {
      if (!on) return false;
      if (this.records.length >= fxBudget().status) return false;
      r = { actor, mask: 0, em: {}, light: null, flame: null, crust: -1, crustT: 0, boltT: 0, seed: Math.random() * 10 };
      this.map.set(actor, r);
      this.records.push(r);
    }
    const has = (r.mask >> bit) & 1;
    if (on && !has) { r.mask |= 1 << bit; this._on(r, key); }
    else if (!on && has) { r.mask &= ~(1 << bit); this._off(r, key); }
    if (r.mask === 0) this._drop(r);
    return true;
  }

  has(actor, key) { const r = this.map.get(actor); return !!r && ((r.mask >> KEYS[ALIAS[key] || key]) & 1) === 1; }

  _emit(r, key, preset, rate, offK, radK, extra) {
    const a = r.actor, h = a.height ?? 1.8, rad = a.radius ?? 0.5;
    // positioned every frame on the camera-facing side of the body (particles inside the mesh would be hidden)
    const e = this.fx.emitters.add(preset, a.pos.x, h * offK, a.pos.z, { rate, radius: rad * radK, ...(extra || {}) });
    if (e) { e.offY = h * offK; (r.em[key] || (r.em[key] = [])).push(e); }
  }

  _on(r, key) {
    const a = r.actor, size = Math.max(0.6, (a.radius ?? 0.5) / 0.5);
    if (key === 'burn') {
      this._emit(r, key, 'status_burn', 30 * size, 0.12, 0.8);
      this._emit(r, key, 'ember', 6 * size, 0.6, 0.6);
      if (this.burnFlames < MAX_BURN_FLAMES) {
        r.flameScale = 0.82 * size * ((a.height ?? 1.8) / 1.8);
        r.flame = this.fx.flames.add(a.pos.x, groundY(a.pos.x, a.pos.z) + 0.1, a.pos.z, { scale: r.flameScale, intensity: 0.45 });
        if (r.flame) this.burnFlames++;
      }
      if (this.burnLights < MAX_BURN_LIGHTS && G.lights) {
        r.light = G.lights.add({ x: a.pos.x, y: 1, z: a.pos.z, color: 0xff7a2a, intensity: 6, distance: 4.5, flicker: 0.5, priority: 1.2, follow: a, offsetY: (a.height ?? 1.8) * 0.6 });
        this.burnLights++;
      }
    } else if (key === 'freeze') {
      this._emit(r, key, 'frost_mist', 2.5 * size, 0.15, 1);
      this._emit(r, key, 'frost_sparkle', 2.5 * size, 0.6, 0.8);
      r.crustT = 0;
    } else if (key === 'chill') {
      this._emit(r, key, 'chill_mist', 9 * size, 0.6, 0.7);
    } else if (key === 'shock') {
      this._emit(r, key, 'shock_spark', 18 * size, 0.55, 1.0);
      r.boltT = 0.05;
    } else if (key === 'weaken') {
      this._emit(r, key, 'weaken_wisp', 12 * size, 0.85, 0.7);
    } else if (key === 'poison') {
      this._emit(r, key, 'poison_drip', 12 * size, 0.45, 0.8);
    } else if (key === 'slow') {
      this._emit(r, key, 'chill_mist', 2.5 * size, 0.3, 0.7, { color: 0x8a9ab0 });
    }
  }

  _off(r, key) {
    const list = r.em[key];
    if (list) { for (const e of list) e.remove(); list.length = 0; }
    if (key === 'burn' && r.light) { r.light.remove(); r.light = null; this.burnLights--; }
    if (key === 'burn' && r.flame) { r.flame.remove(); r.flame = null; this.burnFlames--; }
    if (key === 'freeze') r.crust = -1;
  }

  _drop(r) {
    for (const k in r.em) { for (const e of r.em[k]) e.remove(); r.em[k].length = 0; }
    if (r.light) { r.light.remove(); r.light = null; this.burnLights--; }
    if (r.flame) { r.flame.remove(); r.flame = null; this.burnFlames--; }
    r.mask = 0;
    this.map.delete(r.actor);
    const i = this.records.indexOf(r);
    if (i >= 0) { this.records[i] = this.records[this.records.length - 1]; this.records.pop(); }
  }

  update(dt, realDt) {
    this.t += dt;
    const sprites = this.fx.sprites;
    const SP = sprites.P, SQ = sprites.Q, SC = sprites.C;
    const cam = G.camera.position;
    let crustN = 0;
    const m = this.crust.instanceMatrix.array;
    for (let i = this.records.length - 1; i >= 0; i--) {
      const r = this.records[i];
      const a = r.actor;
      if (a.alive === false || a.removed) { this._drop(r); continue; }
      const x = a.pos.x, z = a.pos.z, h = a.height ?? 1.8, rad = a.radius ?? 0.5, gy = groundY(x, z);
      const mask = r.mask;
      // camera-facing offset (just outside the body)
      let cx = cam.x - x, cz = cam.z - z;
      const cl = Math.sqrt(cx * cx + cz * cz) || 1;
      const off = rad * 0.85;
      cx = cx / cl * off; cz = cz / cl * off;
      // direct field / array writes (no per-frame calls with double arguments → nothing gets boxed)
      for (const k in r.em) {
        const list = r.em[k];
        for (let j = 0; j < list.length; j++) { const sl = list[j].slot; if (list[j].alive) { sl.x = x + cx; sl.y = list[j].offY; sl.z = z + cz; } }
      }
      if (r.flame && r.flame.i >= 0) {
        const fs = this.fx.flames, A = fs.aPos.array, o = r.flame.i * 4;
        A[o] = x + cx * 0.9; A[o + 1] = gy + h * 0.1; A[o + 2] = z + cz * 0.9; A[o + 3] = r.flameScale * (0.92 + 0.08 * Math.sin(this.t * 9 + r.seed));
        fs.aPos.needsUpdate = true;
      }
      if (mask & (1 << KEYS.freeze) && crustN < CREST_CAP) {
        r.crustT += dt > 0 ? dt : realDt;
        const g = Math.min(1, r.crustT / 0.18);
        const s = 1 - Math.pow(1 - g, 3);
        const sx = rad * 1.25 * s, sy = h * 0.72 * s;
        const o = crustN * 16;
        const yaw = r.seed;
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        m[o] = c * sx; m[o + 1] = 0; m[o + 2] = -sn * sx; m[o + 3] = 0;
        m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
        m[o + 8] = sn * sx; m[o + 9] = 0; m[o + 10] = c * sx; m[o + 11] = 0;
        m[o + 12] = x; m[o + 13] = gy; m[o + 14] = z; m[o + 15] = 1;
        crustN++;
      }
      if (mask & (1 << KEYS.shock) && this.fx.bolts) {
        r.boltT -= dt;
        if (r.boltT <= 0) {
          r.boltT = 0.09 + Math.random() * 0.16;
          const a1 = Math.random() * 6.28, a2 = a1 + 1.5 + Math.random() * 2;
          const y1 = h * (0.2 + Math.random() * 0.6), y2 = h * (0.2 + Math.random() * 0.7);
          this.fx.bolts.bolt(x + Math.cos(a1) * rad * 0.9, y1, z + Math.sin(a1) * rad * 0.9, x + Math.cos(a2) * rad * 0.9, y2, z + Math.sin(a2) * rad * 0.9, MICRO_BOLT);
        }
      }
      let iconY = h + 0.4;
      if (mask & (1 << KEYS.stun)) {
        const t = this.t * 4.2 + r.seed;
        for (let k = 0; k < 3; k++) {
          const ang = t + k * 2.094;
          const o = sprites.alloc();
          if (o >= 0) { const k4 = o * 4; SP[k4] = x + Math.cos(ang) * 0.45; SP[k4 + 1] = gy + h + 0.3 + Math.sin(ang * 2) * 0.05; SP[k4 + 2] = z + Math.sin(ang) * 0.45; SP[k4 + 3] = 0.38; SQ[k4] = t * 1.5 + k; SQ[k4 + 1] = SPRITE_CELLS.star; SQ[k4 + 2] = 0; SQ[k4 + 3] = 0; SC[k4] = 1; SC[k4 + 1] = 1; SC[k4 + 2] = 1; SC[k4 + 3] = 1; }
        }
        iconY += 0.25;
      }
      if (mask & (1 << KEYS.fear)) {
        const b = Math.sin(this.t * 3 + r.seed);
        const o = sprites.alloc();
        if (o >= 0) { const k4 = o * 4; SP[k4] = x; SP[k4 + 1] = gy + iconY + 0.22 + b * 0.07; SP[k4 + 2] = z; SP[k4 + 3] = 0.78 * (1 + 0.06 * Math.sin(this.t * 9)); SQ[k4] = b * 0.15; SQ[k4 + 1] = SPRITE_CELLS.fear; SQ[k4 + 2] = 0; SQ[k4 + 3] = 0; SC[k4] = 1; SC[k4 + 1] = 1; SC[k4 + 2] = 1; SC[k4 + 3] = 0.95; }
        iconY += 0.7;
      }
      if (mask & (1 << KEYS.weaken)) {
        const p = 0.65 + 0.35 * Math.sin(this.t * 4 + r.seed);
        const o = sprites.alloc();
        if (o >= 0) { const k4 = o * 4; SP[k4] = x; SP[k4 + 1] = gy + iconY + 0.12; SP[k4 + 2] = z; SP[k4 + 3] = 0.52; SQ[k4] = 0; SQ[k4 + 1] = SPRITE_CELLS.weaken; SQ[k4 + 2] = 0; SQ[k4 + 3] = 0; SC[k4] = 1; SC[k4 + 1] = 1; SC[k4 + 2] = 1; SC[k4 + 3] = 0.9 * p; }
      }
    }
    this.crust.count = crustN;
    if (crustN) this.crust.instanceMatrix.needsUpdate = true;
  }

  clear() { for (let i = this.records.length - 1; i >= 0; i--) this._drop(this.records[i]); this.crust.count = 0; }

  get live() { return this.records.length; }
}
