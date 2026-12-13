// G.destructibles — barrels, crates, urns, bone piles and wooden fences (Brief #19). env_props.glb pieces drawn as one
// InstancedMesh per piece; they break when the hero hits them (any hero-side G.combat.aoe — worldsys wraps it — hero
// projectiles, or a click: walk there and smash it) into the modelled fragments, which fly as G.fx physics debris
// (gravity, bounce, tumble, settle, sink). Sound via 'prop:broken' (audio hooks pick wood / pottery / bone), dust +
// chips, and sometimes gold / an item / a potion via G.items.rollDestructible (DESIGN §8.1: ~12 % gold, ~3 % item).
//
//   G.destructibles.place(kind, x, z, {rot, scale, variant, noLoot}) → rec    kinds: barrel crate urn bonePile fence
//   G.destructibles.breakAt(x, z, r, {origin}) → n · break(rec, origin) · list · clear()
import * as THREE from 'three';
import { G } from '../core/G.js';
import { kitNode, nodeParts, root, addCollider, removeCollider, placeId, hash01, rollCtx, rnd, TAU } from './common.js';
import { fxBudget } from '../render/fx/common.js';
import { groundY } from '../world/ground.js';

/**
 * The FX debris budget is shared with gore / bone chunks (a big fight fills it); fragments of a breaking prop must
 * always fly. Expire the oldest non-prop chunks now (the FX update removes them this frame) so the fragments spawned
 * next frame find room. Returns true when room had to be made.
 */
function makeDebrisRoom(n) {
  const D = G.fx && G.fx.debrisSys;
  if (!D) return false;
  const budget = fxBudget().debris;
  let need = D.total + n - budget;
  if (need <= 0) return false;
  for (const K of D.list) {
    if (need <= 0) break;
    if (!K.count || String(K.id).startsWith('ws_')) continue;
    // oldest first (largest t / life)
    const idx = [];
    for (let i = 0; i < K.count; i++) idx.push(i);
    idx.sort((a, b) => K.t[b] / K.life[b] - K.t[a] / K.life[a]);
    for (const i of idx) { if (need <= 0) break; if (K.life[i] > K.t[i]) { K.life[i] = K.t[i]; need--; } }
  }
  return true;
}

export const KINDS = {
  barrel: { pieces: ['barrel'], label: 'Barrel', de: 'Fass', r: 0.42, frags: 8, chips: 'wood', dust: 0x8a7a60, y: 1.0 },
  crate: { pieces: ['crate'], label: 'Crate', de: 'Kiste', r: 0.45, frags: 6, chips: 'wood', dust: 0x8a7a60, y: 0.9 },
  urn: { pieces: ['urn_a', 'urn_b'], label: 'Burial Urn', de: 'Urne', r: 0.36, frags: [6, 5], chips: 'stone', dust: 0x9a8670, y: 0.9 },
  bonePile: { pieces: ['bone_pile'], label: 'Bone Pile', de: 'Knochenhaufen', r: 0.55, frags: 6, chips: 'bone', dust: 0xb8b0a0, y: 0.6 },
  fence: { pieces: ['fence_wood'], label: 'Rotten Fence', de: 'Morscher Zaun', r: 0.5, frags: 6, chips: 'wood', dust: 0x7a6a50, y: 1.3, long: true },
};
const ALIAS = { barrels: 'barrel', crates: 'crate', urns: 'urn', urn_a: 'urn', urn_b: 'urn', bone: 'bonePile', bones: 'bonePile', bone_pile: 'bonePile', bonepile: 'bonePile', fence_wood: 'fence', fences: 'fence' };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Destructibles {
  constructor() {
    this.list = [];
    this.batches = new Map();   // pieceId → {parts: [{geometry, material, matrix}], meshes: [InstancedMesh], cap, recs: []}
    this.frags = new Map();     // pieceId → [{kind, matrix (rest in piece frame)}]
    this.queue = [];
    this.timers = [];
    this.ready = false;
    this.broken = 0;
  }

  setReady() {
    this.ready = true;
    const q = this.queue; this.queue = [];
    for (const [k, x, z, o] of q) this.place(k, x, z, o);
  }

  place(kind, x, z, opts = {}) {
    const k = KINDS[kind] ? kind : ALIAS[kind];
    if (!k) { console.warn('[destructibles] unknown kind', kind); return null; }
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    if (!this.ready) { this.queue.push([k, x, z, opts]); return { queued: true, kind: k, x, z }; }
    const K = KINDS[k];
    const id = opts.id || placeId(k, x, z);
    const vi = opts.variant != null ? opts.variant % K.pieces.length : Math.floor(hash01(id) * K.pieces.length) % K.pieces.length;
    const piece = K.pieces[vi];
    const b = this._batch(piece);
    if (!b) return null;
    const rot = opts.rot ?? hash01(id + 'r') * TAU;
    const s = opts.scale ?? 1;
    const matrix = new THREE.Matrix4().compose(_p.set(x, groundY(x, z), z), _q.setFromAxisAngle(_up, rot), _s.set(s, s, s));
    const rec = { id, kind: k, piece, x, z, rot, scale: s, r: K.r * s, matrix, alive: true, slot: -1, noLoot: !!opts.noLoot, collider: null, handle: null, hp: 1 };
    // fences: two half-colliders along their 2 m length
    const cs = [];
    if (K.long) {
      const c = Math.cos(rot), sn = Math.sin(rot);
      for (const lx of [-0.55, 0.55]) cs.push(addCollider(x + lx * c * s, z - lx * sn * s, 0.32 * s));
    } else cs.push(addCollider(x, z, K.r * 0.9 * s));
    rec.colliders = cs;
    rec.slot = b.recs.length;
    b.recs.push(rec);
    b.dirty = true;
    this.list.push(rec);
    if (G.interact) {
      rec.handle = G.interact.add({
        id: 'd:' + id, x, z, r: K.long ? 0.9 * s : K.r * s, y: K.y * s, label: K.label, color: '#d8c8a8',
        parts: () => b.parts.map((p) => ({ geometry: p.geometry, matrix: new THREE.Matrix4().multiplyMatrices(rec.matrix, p.matrix) })),
        enabled: () => rec.alive && !rec.hidden,
        onUse: () => this._smash(rec),
      });
    }
    // im Baugebiet versetzbar und entfernbar (worldsys/fieldProps.js)
    if (opts.propKey) {
      rec.entry = G.fieldProps?.add({
        key: opts.propKey, name: K.de, x, z, rot, radius: K.long ? 1 : K.r, col: K.r * s, linear: !!K.long,
        parts: b.parts.map((p) => ({ ...p, matrix: new THREE.Matrix4().makeScale(s, s, s).multiply(p.matrix) })),
        move: (e, off) => this._relocate(rec, e, off),
      });
    }
    return rec;
  }

  _relocate(rec, e, off) {
    Object.assign(rec, { x: e.x, z: e.z, rot: e.rot, hidden: off });
    rec.matrix.compose(_p.set(e.x, groundY(e.x, e.z), e.z), _q.setFromAxisAngle(_up, e.rot), _s.set(rec.scale, rec.scale, rec.scale));
    const K = KINDS[rec.kind], c = Math.cos(e.rot), sn = Math.sin(e.rot);
    rec.colliders.forEach((col, i) => {
      const lx = K.long ? (i ? 0.55 : -0.55) : 0;
      col.x = e.x + lx * c * rec.scale; col.z = e.z - lx * sn * rec.scale; col.solid = !off;
    });
    if (rec.handle) { rec.handle.x = e.x; rec.handle.z = e.z; }
    const i = this.list.indexOf(rec);
    if (off && i >= 0) this.list.splice(i, 1); else if (!off && i < 0 && rec.alive) this.list.push(rec);
    const b = this.batches.get(rec.piece);
    if (b) b.dirty = true;
  }

  _batch(piece) {
    let b = this.batches.get(piece);
    if (b) return b;
    const node = kitNode(piece);
    if (!node) return null;
    const parts = nodeParts(node);
    b = { piece, parts, meshes: [], cap: 0, recs: [], dirty: true };
    this.batches.set(piece, b);
    // fragments: registered once as instanced debris kinds (shared geometry/material)
    const fr = [];
    for (let i = 1; i <= 12; i++) {
      const fn = kitNode(`${piece}_frag_${i}`);
      if (!fn) break;
      const fp = nodeParts(fn)[0];
      if (!fp) continue;
      const kindId = `ws_${piece}_frag_${i}`;
      if (G.fx && G.fx.registerDebrisKind) {
        G.fx.registerDebrisKind(kindId, fp.geometry, fp.material, { cap: 40, bounce: 0.28, friction: 0.72, life: [7, 10], sink: 1.5, spin: 9, castShadow: true });
      }
      fn.updateMatrix();
      fr.push({ kind: kindId, matrix: fn.matrix.clone().multiply(fp.matrix) });
    }
    this.frags.set(piece, fr);
    return b;
  }

  _rebuild(b) {
    const n = b.recs.length;
    if (n > b.cap) {
      for (const m of b.meshes) { root().remove(m); m.dispose(); }
      b.meshes = [];
      b.cap = Math.max(16, Math.ceil(n * 1.5));
      for (const p of b.parts) {
        const m = new THREE.InstancedMesh(p.geometry, p.material, b.cap);
        m.castShadow = true; m.receiveShadow = true;
        m.frustumCulled = false;
        m.name = 'ws_' + b.piece;
        m.userData.partMatrix = p.matrix;
        root().add(m);
        b.meshes.push(m);
      }
    }
    for (const m of b.meshes) {
      const pm = m.userData.partMatrix;
      for (let i = 0; i < n; i++) {
        const r = b.recs[i];
        if (r.alive && !r.hidden) { _m.multiplyMatrices(r.matrix, pm); m.setMatrixAt(i, _m); } else m.setMatrixAt(i, ZERO);
      }
      m.count = n;
      m.instanceMatrix.needsUpdate = true;
      if (!m.parent) root().add(m);
    }
    b.dirty = false;
  }

  /** Hero click: face it, swing, break on the impact frame. */
  _smash(rec) {
    const p = G.player;
    if (!rec.alive || !p) return;
    p.rot = Math.atan2(rec.x - p.pos.x, rec.z - p.pos.z);
    p.lockMovement?.(0.28);
    p.model?.play?.(['Attack1', 'Attack2', 'Attack3'][Math.floor(Math.random() * 3)], { once: true, fade: 0.05 });
    G.audio?.play?.('player_swing', { x: p.pos.x, z: p.pos.z });
    this.timers.push({ t: 0.17, fn: () => this.break(rec, { x: p.pos.x, z: p.pos.z }) });
  }

  /** Break one destructible: fragments fly away from `origin`. */
  break(rec, origin = null) {
    if (!rec || !rec.alive) return false;
    rec.alive = false;
    this.broken++;
    for (const c of rec.colliders || []) removeCollider(c);
    rec.handle?.remove();
    if (rec.entry) G.fieldProps.forget(rec.entry.key);
    const b = this.batches.get(rec.piece);
    if (b) b.dirty = true;
    const K = KINDS[rec.kind];
    // direction away from the hit
    let dx = rec.x - (origin ? origin.x : rec.x - Math.sin(rec.rot)), dz = rec.z - (origin ? origin.z : rec.z - Math.cos(rec.rot));
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const fr = this.frags.get(rec.piece) || [];
    // spawn now, or one frame later when the shared debris budget first had to make room
    if (makeDebrisRoom(fr.length + 5)) this.timers.push({ t: 0, f: 1, fn: () => this._fragments(rec, fr, dx, dz) });
    else this._fragments(rec, fr, dx, dz);
    G.fx?.burst?.('dust', rec.x, 0.4, rec.z, { count: 14, color: K.dust });
    if (rec.kind === 'bonePile') G.fx?.burst?.('bone', rec.x, 0.3, rec.z, { count: 8 });
    G.cam?.shake?.(0.08, 0.12);
    G.events.emit('prop:broken', { prop: { kind: rec.kind === 'urn' ? 'urn' : rec.kind === 'bonePile' ? 'bone_pile' : rec.piece, x: rec.x, z: rec.z, pos: { x: rec.x, z: rec.z }, id: rec.id } });
    // loot (DESIGN §8.1)
    if (!rec.noLoot && G.items && G.items.rollDestructible && G.loot) {
      try {
        const drops = G.items.rollDestructible(rollCtx());
        if (drops.length) G.loot.spawnDrops(drops, rec.x, rec.z, { consumables: true, fromX: origin?.x, fromZ: origin?.z });
      } catch (e) { console.error('[destructibles] loot', e); }
    }
    return true;
  }

  _fragments(rec, fr, dx, dz) {
    const K = KINDS[rec.kind];
    if (G.fx && G.fx.debrisFrom) {
      for (const f of fr) {
        _m.multiplyMatrices(rec.matrix, f.matrix);
        _p.setFromMatrixPosition(_m);
        // outward from the piece centre + away from the hit + up
        let ox = _p.x - rec.x, oz = _p.z - rec.z; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
        const sp = rnd(2.2, 4.4);
        G.fx.debrisFrom(f.kind, _m, { vx: (dx * 0.8 + ox * 0.7) * sp + rnd(-0.6, 0.6), vy: rnd(2.5, 5.5), vz: (dz * 0.8 + oz * 0.7) * sp + rnd(-0.6, 0.6), spin: rnd(6, 13), life: rnd(7, 10) });
      }
    }
    if (G.fx?.debris) G.fx.debris(K.chips, rec.x, 0.5, rec.z, { count: 5, strength: 3.5 });
  }

  /** Break everything within r of (x, z). */
  breakAt(x, z, r, opts = {}) {
    let n = 0;
    for (const rec of this.list) {
      if (!rec.alive) continue;
      const d = Math.hypot(rec.x - x, rec.z - z);
      if (d <= r + rec.r) { this.break(rec, opts.origin || { x, z }); n++; }
    }
    return n;
  }

  /** Shape test for a G.combat.aoe call (circle / cone / line / ring). */
  hitShape(x, z, r, opts = {}) {
    let n = 0;
    for (const rec of this.list) {
      if (!rec.alive) continue;
      const dx = rec.x - x, dz = rec.z - z, d = Math.hypot(dx, dz);
      let hit = false;
      if (opts.line) {
        const L = opts.line.length ?? r, w = (opts.line.width ?? 1.5) / 2;
        const ux = opts.line.dirX, uz = opts.line.dirZ;
        const along = dx * ux + dz * uz, side = Math.abs(-dx * uz + dz * ux);
        hit = along >= -rec.r && along <= L + rec.r && side <= w + rec.r;
      } else if (d <= r + rec.r) {
        if (opts.cone) {
          const ha = opts.cone.halfAngle ?? Math.PI / 4;
          const a = Math.atan2(dx, dz) - Math.atan2(opts.cone.dirX, opts.cone.dirZ);
          const da = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
          hit = d < rec.r + 0.6 || da <= ha + Math.atan2(rec.r, Math.max(0.1, d));
        } else if (opts.ring) {
          const inner = opts.ring.inner ?? opts.ring.innerR ?? 0;
          hit = d + rec.r >= inner;
        } else hit = true;
      }
      if (hit) { this.break(rec, { x, z }); n++; }
    }
    return n;
  }

  /** Hero projectiles smash props they fly through. */
  _projectiles() {
    const P = G.combat && G.combat.projectiles;
    if (!P || !P.live || !P.live.length) return;
    for (const p of P.live) {
      if (!p || !p.alive || p.arc) continue;
      const o = p.owner;
      if (!o || !(o === G.player || o.faction === 'hero')) continue;
      for (const rec of this.list) {
        if (!rec.alive) continue;
        const dx = rec.x - p.x, dz = rec.z - p.z, R = rec.r + (p.radius || 0.3);
        if (dx * dx + dz * dz <= R * R) this.break(rec, { x: p.x - (p.dx || 0), z: p.z - (p.dz || 0) });
      }
    }
  }

  update(dt) {
    if (this.timers.length) {
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const t = this.timers[i];
        if (t.f > 0) { t.f--; continue; }      // wait one frame (debris room is freed by the FX update)
        t.t -= dt;
        if (t.t <= 0) { this.timers.splice(i, 1); try { t.fn(); } catch (e) { console.error('[destructibles] timer', e); } }
      }
    }
    if (this.list.length) this._projectiles();
    for (const b of this.batches.values()) if (b.dirty) this._rebuild(b);
  }

  clear() {
    for (const rec of this.list) { for (const c of rec.colliders || []) removeCollider(c); rec.handle?.remove(); }
    this.list = [];
    this.queue = [];
    this.timers = [];
    for (const b of this.batches.values()) { b.recs = []; b.dirty = true; for (const m of b.meshes) { m.count = 0; } }
  }

  info() { return { placed: this.list.length, alive: this.list.filter((r) => r.alive).length, broken: this.broken, queued: this.queue.length }; }
}
