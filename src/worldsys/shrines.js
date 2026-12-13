// G.shrines — shrines with temporary blessings (Brief #94): speed, damage, gold find, invulnerable (+ kindling).
// env_props shrine_base + a floating, spinning shrine_crystal tinted per type, a coloured light; use once (click →
// walk → touch) → timed buff through G.stats.addBuff (HUD buff icon + timer), banner, column of light, sound via
// 'shrine:activated'. Invulnerable uses the hero's protection timer (G.combat.player.protectedT) + a golden aura.
// Data: src/data/shrines.js. Used shrines stay dark when the area is re-entered (character.worldState).
//
//   G.shrines.place(type, x, z, {rot, id}) → rec    types: speed | damage | gold | invulnerable | kindling
//                                                   (or the data ids swiftness | fury | greed | warding | kindling)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { SHRINES } from '../data/shrines.js';
import { cloneNode, root, addCollider, removeCollider, placeId, isUsed, markUsed, hash01, TAU, isGlow } from './common.js';
import { ringTexture } from './waypoints.js';
import { groundY } from '../world/ground.js';

let _ringGeo = null;

const TYPE_TO_DATA = { speed: 'swiftness', damage: 'fury', gold: 'greed', invulnerable: 'warding', kindling: 'kindling', swiftness: 'swiftness', fury: 'fury', greed: 'greed', warding: 'warding' };
const DATA_TO_TYPE = { swiftness: 'speed', fury: 'damage', greed: 'gold', warding: 'invulnerable', kindling: 'kindling' };
const DESC = {
  swiftness: '+35% movement, +15% attack and cast speed',
  fury: '+50% damage, +10% critical chance',
  greed: '+150% gold find, +75% magic find',
  warding: 'Invulnerable',
  kindling: '+30% cooldown reduction, +12 resource regeneration',
};

export class Shrines {
  constructor() {
    this.list = [];
    this.queue = [];
    this.ready = false;
    this.used = 0;
    this.aura = null;
  }

  setReady() {
    this.ready = true;
    const q = this.queue; this.queue = [];
    for (const [t, x, z, o] of q) this.place(t, x, z, o);
  }

  place(type, x, z, opts = {}) {
    const dataId = TYPE_TO_DATA[type] || 'fury';
    if (!this.ready) { this.queue.push([type, x, z, opts]); return { queued: true, type, x, z }; }
    const D = SHRINES[dataId];
    const base = cloneNode('shrine_base');
    const crystal = cloneNode('shrine_crystal');
    if (!base) return null;
    const id = opts.id || placeId('shrine_' + dataId, x, z);
    const rot = opts.rot ?? hash01(id) * TAU;
    const color = new THREE.Color(D.color);
    base.position.set(x, groundY(x, z), z); base.rotation.y = rot;
    // tint: the neutral glow cells of base runes + crystal take the shrine colour
    const glows = [];
    const tint = (obj) => obj && obj.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m) => {
        if (!isGlow(m) && obj !== crystal) return m;
        const c = m.clone();
        if (c.emissive) c.emissive.copy(color);
        if (c.color) c.color.copy(color);
        c.emissiveIntensity = obj === crystal ? 1.7 : 1.4;
        glows.push(c);
        return c;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    tint(base); tint(crystal);
    root().add(base);
    const cy = 1.12 + groundY(x, z);
    if (crystal) { crystal.position.set(x, cy + 0.1, z); root().add(crystal); }
    // a slowly turning rune ring of the shrine's colour on the ground: reads as "touch me" from afar
    if (!_ringGeo) _ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(_ringGeo, new THREE.MeshBasicMaterial({ map: ringTexture(), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    ring.scale.setScalar(3.4); ring.position.set(x, groundY(x, z) + 0.05, z); ring.renderOrder = 1;
    root().add(ring);
    const rec = {
      ring,
      id, type: DATA_TO_TYPE[dataId], dataId, x, z, rot, base, crystal, glows, color, used: false, t: hash01(id + 't') * 10,
      collider: addCollider(x, z, 0.95), handle: null, light: null, pos: { x, z }, cy,
    };
    if (isUsed(id)) this._dim(rec);
    else {
      if (G.lights) rec.light = G.lights.add({ x, y: 2.0, z, color: D.color, intensity: 9, distance: 7, flicker: 0.04, priority: 0.4 });
      if (G.interact) {
        rec.handle = G.interact.add({
          id: 's:' + id, x, z, r: 1.0, y: 2.4, label: D.name, sub: DESC[dataId] || D.banner, color: D.color, object: base,
          enabled: () => !rec.used,
          onUse: () => this.use(rec),
        });
      }
    }
    this.list.push(rec);
    if (opts.propKey) {
      G.fieldProps?.add({
        key: opts.propKey, name: 'Schrein', x, z, rot, radius: 1, col: 0.95, obj: base, removable: () => false,
        move: (e, off) => {
          Object.assign(rec, { x: e.x, z: e.z, rot: e.rot }); rec.pos.x = e.x; rec.pos.z = e.z;
          base.rotation.y = e.rot;
          for (const o of [base, crystal, ring]) if (o) { o.position.x = e.x; o.position.z = e.z; o.visible = !off && !(o === ring && rec.used); }
          Object.assign(rec.collider, { x: e.x, z: e.z, solid: !off });
          if (rec.handle) { rec.handle.x = e.x; rec.handle.z = e.z; }
          rec.light?.set({ x: e.x, z: e.z });
        },
      });
    }
    return rec;
  }

  _dim(rec) {
    rec.used = true;
    if (rec.ring) rec.ring.visible = false;
    for (const m of rec.glows) { m.emissiveIntensity = 0.12; if (m.color) m.color.multiplyScalar(0.4); }
    if (rec.crystal) rec.crystal.position.y = rec.cy - 0.12;
    try { rec.light?.remove?.(); } catch (e) { /* pool cleared */ }
    rec.light = null;
  }

  /** area:enter — shrines used in an earlier visit of this area instance stay dark. */
  refreshUsed() {
    for (const rec of this.list) {
      if (rec.used || !isUsed(rec.id)) continue;
      rec.handle?.remove(); rec.handle = null;
      this._dim(rec);
    }
  }

  use(rec) {
    if (!rec || rec.used) return false;
    const D = SHRINES[rec.dataId];
    rec.handle?.remove(); rec.handle = null;
    this.used++;
    markUsed(rec.id);
    const p = G.player;
    if (p) { p.rot = Math.atan2(rec.x - p.pos.x, rec.z - p.pos.z); p.lockMovement?.(0.4); p.model?.play?.('CastOmni', { once: true, fade: 0.06 }); }
    // blessing
    if (G.stats && G.stats.addBuff) {
      G.stats.addBuff({ id: 'shrine_' + rec.dataId, name: D.banner + ' (' + D.name + ')', icon: rec.dataId, stats: { ...D.stats }, dur: D.duration, desc: DESC[rec.dataId] || D.line });
    }
    if (D.flags && D.flags.invulnerable) {
      if (G.combat && G.combat.player) G.combat.player.protectedT = Math.max(G.combat.player.protectedT || 0, D.duration);
      this._auraOn(D.duration);
    }
    G.events.emit('shrine:activated', { kind: rec.type, shrine: rec, id: rec.dataId });
    G.ui?.notify?.({ kind: 'shrine', title: D.banner, text: D.line, dur: 3 });
    // effect: column of light, ring, burst, flash; the shrine burns out
    const hex = rec.color.getHex();
    G.fx?.column?.(rec.x, rec.z, { color: hex, height: 9, dur: 1.2, radius: 0.9 });
    G.fx?.ring?.(rec.x, rec.z, hex, 4.5, 0.7, { startRadius: 0.6, thickness: 0.3, intensity: 1.8 });
    G.fx?.burst?.('holy', rec.x, 1.4, rec.z, { count: 30, color: hex });
    G.fx?.lightFlash?.(rec.x, 2, rec.z, hex, 30, 10, 0.6);
    if (p) G.fx?.burst?.('holy', p.pos.x, 1.0, p.pos.z, { count: 18, color: hex });
    G.cam?.shake?.(0.12, 0.2);
    rec.fade = 1;
    rec.used = true;
    return true;
  }

  _auraOn(dur) {
    const p = G.player;
    if (!p || !G.fx?.emitter) return;
    try { this.aura?.remove?.(); } catch (e) { /* gone */ }
    this.aura = G.fx.emitter('holy', p.pos.x, 0.8, p.pos.z, { follow: p, rate: 16, ttl: dur, offsetY: 0.8, radius: 0.6, color: 0xfff2c0 });
    this.auraT = dur;
  }

  update(dt, rdt) {
    for (const rec of this.list) {
      rec.t += dt;
      if (rec.crystal && !rec.used) {
        rec.crystal.position.y = rec.cy + 0.18 + Math.sin(rec.t * 1.6) * 0.1;
        rec.crystal.rotation.y += dt * 0.9;
      }
      if (rec.ring && rec.ring.visible) {
        rec.ring.rotation.y -= dt * 0.25;
        rec.ring.material.opacity = rec.fade > 0 ? 0.55 * rec.fade + 0.3 : 0.42 + Math.sin(rec.t * 2.1) * 0.12;
      }
      if (rec.fade > 0) {
        rec.fade -= dt / 1.4;
        const k = Math.max(0, rec.fade);
        for (const m of rec.glows) m.emissiveIntensity = 0.12 + k * 3;
        if (rec.crystal) { rec.crystal.position.y = rec.cy + (0.18 * k) - 0.12 * (1 - k); rec.crystal.rotation.y += dt * 6 * k; }
        if (rec.light) rec.light.set?.({ intensity: 9 * k });
        if (rec.fade <= 0) this._dim(rec);
      }
    }
    if (this.auraT > 0) {
      this.auraT -= dt;
      if (this.auraT <= 0) { try { this.aura?.remove?.(); } catch (e) { /* gone */ } this.aura = null; }
    }
  }

  clear() {
    for (const rec of this.list) {
      removeCollider(rec.collider);
      rec.handle?.remove();
      try { rec.light?.remove?.(); } catch (e) { /* pool cleared */ }
      root().remove(rec.base);
      if (rec.crystal) root().remove(rec.crystal);
      if (rec.ring) { root().remove(rec.ring); rec.ring.material.dispose(); }
      for (const m of rec.glows) m.dispose();
    }
    this.list = [];
    this.queue = [];
  }

  info() { return { placed: this.list.length, used: this.used }; }
}
