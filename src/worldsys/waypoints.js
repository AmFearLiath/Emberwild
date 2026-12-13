// G.waypoints — waypoint stones (Brief #17): discovered by walking near them (rune ring flares, column of cold light,
// sound via 'waypoint:discovered', toast), click a stone → panel 'waypoints' (src/ui/waypoints.js) listing every
// discovered waypoint by area; pick one → travel (G.world.load to that area/level, arrive beside the stone).
// Saved in character.waypoints = [{id, name, area, level, x, z}]. Areas register stones with add(); the area build's
// `waypoints` list ({id, name, x, z}) is registered automatically on area:enter (stone already modelled by the area).
//
//   G.waypoints.add({id, name, area, level, x, z, rot, stone = true}) · discover(id) · list() · isDiscovered(id)
//   G.waypoints.travel(id) · G.waypoints.defs (Map) · G.waypoints.here (stones of the current area)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { cloneNode, root, addCollider, removeCollider, TOWN_GLB, kitNode } from './common.js';
import { groundY } from '../world/ground.js';

const DISCOVER_R = 7;
const AREA_NAMES = { town: 'Hallstein', greyfields: 'The Wendelauen', belltower: 'The Chiming Tower', catacombs: 'The Sunken Archive', hollow: 'The Ember Shafts', ashthrone: 'The Silent Station', rift: 'Rift' };
const AREA_ORDER = ['town', 'greyfields', 'belltower', 'catacombs', 'hollow', 'ashthrone'];

let _ringGeo = null, _ringTex = null;
export function ringTexture() {
  if (_ringTex) return _ringTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  g.strokeStyle = 'rgba(255,255,255,1)';
  g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.stroke();
  // rune ticks
  for (let i = 0; i < 24; i++) {
    g.save(); g.rotate(i / 24 * Math.PI * 2);
    g.lineWidth = i % 3 === 0 ? 5 : 2;
    g.beginPath(); g.moveTo(0, -104); g.lineTo(0, i % 3 === 0 ? -116 : -110); g.stroke();
    if (i % 3 === 0) { g.beginPath(); g.moveTo(-5, -88); g.lineTo(0, -95); g.lineTo(5, -88); g.stroke(); }
    g.restore();
  }
  const grd = g.createRadialGradient(0, 0, 10, 0, 0, 100);
  grd.addColorStop(0, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.fill();
  _ringTex = new THREE.CanvasTexture(c);
  _ringTex.colorSpace = THREE.SRGBColorSpace;
  return _ringTex;
}

export class Waypoints {
  constructor() {
    this.defs = new Map();     // id → {id, name, area, level, x, z}
    this.here = [];            // runtime stones of the current area
    this.queue = [];
    this.ready = false;
    this.arrival = null;       // {area, level, x, z}
    this.traveling = false;
  }

  /** Discovered waypoint records of the character (migrates plain id strings). */
  _saved() {
    const c = G.character;
    if (!c) return [];
    if (!Array.isArray(c.waypoints)) c.waypoints = [];
    c.waypoints = c.waypoints.map((w) => (typeof w === 'string' ? (this.defs.get(w) ? { ...this.defs.get(w) } : { id: w, name: w, area: null }) : w)).filter((w) => w && w.id);
    return c.waypoints;
  }

  isDiscovered(id) { return this._saved().some((w) => w.id === id); }

  /** Discovered waypoints (defs), town first, then by area order. */
  list() {
    this._ensureTown();
    const saved = this._saved();
    const out = saved.map((w) => ({ ...w, ...(this.defs.get(w.id) || {}) }));
    out.sort((a, b) => (AREA_ORDER.indexOf(a.area) + 1 || 99) - (AREA_ORDER.indexOf(b.area) + 1 || 99) || (a.level || 1) - (b.level || 1));
    return out;
  }

  areaName(id) { return G.t?.(`areas.${id}`) || (G.world && G.world.registry && G.world.registry.get(id)?.name) || AREA_NAMES[id] || id; }

  /** Emberwatch is always known (the hub; Brief #12) once the town area is registered. */
  _ensureTown() {
    if (!G.character || !G.world || !G.world.has('town')) return;
    if (!this.defs.has('town')) this.defs.set('town', { id: 'town', name: 'Hallstein', area: 'town', level: 1, x: null, z: null });
    const s = this._saved();
    if (!s.some((w) => w.id === 'town')) s.unshift({ ...this.defs.get('town') });
  }

  setReady() {
    this.ready = true;
    const q = this.queue; this.queue = [];
    for (const d of q) this.add(d);
  }

  add(d = {}) {
    if (!d.id) return null;
    const cur = G.world && G.world.current;
    const def = {
      id: d.id, name: d.name || d.id, area: d.area || (cur && cur.id) || 'greyfields', level: d.level ?? (cur ? cur.level : 1),
      x: d.x, z: d.z, rot: d.rot ?? 0,
    };
    this.defs.set(def.id, { id: def.id, name: def.name, area: def.area, level: def.level, x: def.x, z: def.z });
    // keep the saved record's coordinates fresh (e.g. the town stone registered after the pre-discovery)
    const sv = this._saved().find((w) => w.id === def.id);
    if (sv) Object.assign(sv, { name: def.name, area: def.area, level: def.level, x: def.x, z: def.z });
    if (!this.ready) { this.queue.push({ ...d, area: def.area, level: def.level }); return def; }
    // a stone of the area being built / currently shown gets its runtime part
    const building = !cur || cur.id === def.area || G.state === 'loading';
    if (!building || !Number.isFinite(def.x) || !Number.isFinite(def.z)) return def;
    if (this.here.some((h) => h.id === def.id)) return def;
    const h = { id: def.id, def, x: def.x, z: def.z, obj: null, ring: null, light: null, collider: null, handle: null, pulse: 0 };
    if (d.stone !== false) {
      const s = cloneNode('waypoint_stone', TOWN_GLB);
      if (s) { s.position.set(def.x, groundY(def.x, def.z), def.z); s.rotation.y = def.rot; root().add(s); h.obj = s; h.collider = addCollider(def.x, def.z, 0.85); }
    }
    // rune ring on the dais: dim until discovered, then cold blue and slowly turning
    if (!_ringGeo) _ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: ringTexture(), color: 0x6ab8ff, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const ring = new THREE.Mesh(_ringGeo, mat);
    ring.scale.setScalar(4.6);
    ring.position.set(def.x, groundY(def.x, def.z) + 0.06, def.z);
    ring.renderOrder = 1;
    root().add(ring);
    h.ring = ring;
    h.handle = G.interact?.add({
      id: 'w:' + def.id, x: def.x, z: def.z, r: 1.1, y: 3.4, label: def.name, color: '#a8d4ff',
      sub: 'Station', object: h.obj || null,
      onUse: () => { this.discover(def.id); G.ui?.open?.('waypoints', { from: def.id }); },
    });
    this.here.push(h);
    this._applyLook(h, true);
    return def;
  }

  /** Der Stein wurde im Baumodus versetzt: Ring, Licht, Klickfläche, Reiseziel und Karte ziehen mit. */
  relocate(id, x, z) {
    const h = this.here.find((w) => w.id === id);
    for (const o of [this.defs.get(id), this._saved().find((w) => w.id === id), h, h?.def, h?.handle, h?.ring?.position, G.ui?.map?.current?.waypoints?.find((w) => w.id === id)]) if (o) { o.x = x; o.z = z; }
    h?.light?.set({ x, z });
  }

  _applyLook(h) {
    const on = this.isDiscovered(h.id);
    if (h.ring) h.ring.material.opacity = on ? 0.85 : 0.18;
    if (h.handle) h.handle.sub = on ? (G.t?.('stations.sub_on') || 'Station — travel') : (G.t?.('stations.sub_off') || 'Undiscovered station');
    if (on && !h.light && G.lights) h.light = G.lights.add({ x: h.x, y: 1.2, z: h.z, color: 0x7ab8ff, intensity: 10, distance: 7, flicker: 0.03, priority: 0.4 });
    if (on && !h.loop && G.audio && G.audio.loop) { try { h.loop = G.audio.loop('world_waypoint_loop', { x: h.x, z: h.z, vol: 0.5 }); } catch (e) { h.loop = null; } }
  }

  /** Mark a waypoint discovered (glow, sound, toast). */
  discover(id) {
    const def = this.defs.get(id);
    if (!def || !G.character) return false;
    if (this.isDiscovered(id)) return false;
    this._saved().push({ ...def });
    G.events.emit('waypoint:discovered', { id, name: def.name });
    const h = this.here.find((w) => w.id === id);
    if (h) {
      h.pulse = 1;
      G.fx?.column?.(h.x, h.z, { color: 0x8ac8ff, height: 14, dur: 1.4, width: 2.2 });
      G.fx?.ring?.(h.x, h.z, 0x8ac8ff, 6, 0.8, { startRadius: 1, thickness: 0.3, intensity: 2 });
      G.fx?.lightFlash?.(h.x, 2.5, h.z, 0x8ac8ff, 26, 12, 0.7);
      this._applyLook(h);
    }
    G.ui?.toast?.((G.t?.('stations.discovered') || 'Station registered: {name}').replace('{name}', def.name), 3);
    // die erste Station erklärt, was sie tut (Grundlagen §8: Registrierung, Rekonstruktion nach dem Tod)
    const f = G.character.flags || (G.character.flags = {});
    if (!f.stationRegistered) {
      f.stationRegistered = true;
      const lore = G.t?.('stations.first_register');
      setTimeout(() => G.ui?.toast?.(typeof lore === 'string' ? lore : 'The stone hums and something reaches through you. The station has stored your signature. If you fall, the network will rebuild you here.', 9), 1400);
    }
    this._checkpoint(def, G.player ? G.player.pos.x : def.x, G.player ? G.player.pos.z : def.z);
    G.save?.autosave?.('waypoint');
    return true;
  }

  /** The death screen's "Rise at checkpoint" spot (combat playerState) becomes this waypoint. */
  _checkpoint(def, x, z) {
    const ps = G.combat && G.combat.player, cur = G.world && G.world.current;
    if (!ps || !cur || !Number.isFinite(x) || (def.area && def.area !== cur.id)) return;
    ps.checkpoint = { area: cur.id, level: cur.level, x, z, kind: 'waypoint', name: def.name || 'Station' };
  }

  /** Travel to a discovered waypoint. */
  async travel(id) {
    const def = this.list().find((w) => w.id === id) || this.defs.get(id);
    if (!def || this.traveling || !G.world) return false;
    if (!this.isDiscovered(id)) { G.ui?.toast?.('You have not found that station yet.', 2); return false; }
    if (!G.world.has(def.area)) { G.ui?.toast?.('That road is closed.', 2); G.audio?.play?.('ui_error'); return false; }
    if (G.chests?.ambush) { G.ui?.toast?.('You cannot travel while the ambush hunts you.', 2.5); G.audio?.play?.('ui_error'); return false; }
    G.ui?.close?.('waypoints');
    const p = G.player;
    G.audio?.play?.('world_waypoint_travel', p ? { x: p.pos.x, z: p.pos.z } : {});
    if (p) { G.fx?.column?.(p.pos.x, p.pos.z, { color: 0x8ac8ff, height: 10, dur: 0.9, width: 1.6 }); G.fx?.burst?.('portal', p.pos.x, 0.5, p.pos.z, { count: 24, color: 0x8ac8ff }); }
    const cur = G.world.current;
    const level = def.level || 1;
    this.arrival = { id: def.id, area: def.area, level, x: def.x, z: def.z };
    G.events.emit('waypoint:travel', { id, area: def.area });
    if (cur && cur.id === def.area && cur.level === level) {
      // same area: a short blink
      this.arrival = null;
      if (Number.isFinite(def.x)) this._placeNear(def.x, def.z);
      return true;
    }
    this.traveling = true;
    try { await G.world.load(def.area, { level, seed: G.character?.seed, entry: 'waypoint', x: def.x, z: def.z }); }
    catch (e) { console.error('[waypoints] travel', e); }
    finally { this.traveling = false; }
    return true;
  }

  /** Place the hero on walkable ground in front of a stone (south = toward the camera). */
  _placeNear(x, z) {
    const p = G.player;
    if (!p || !G.nav) return;
    let spot = null;
    // rings around the stone, starting south (toward the camera)
    for (const d of [2.6, 3.2, 4.0]) {
      for (let k = 0; k < 12 && !spot; k++) {
        const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
        const ox = Math.sin(a) * d, oz = Math.cos(a) * d;
        if (G.nav.isWalkable(x + ox, z + oz, p.radius + 0.1)) spot = { x: x + ox, z: z + oz };
      }
      if (spot) break;
    }
    if (!spot) spot = G.nav.nearestWalkable(x, z + 2.6, p.radius, 8);
    if (!spot) return;
    p.placeAt(spot.x, spot.z, Math.PI);
    p.stop?.();
    G.cam?.snap?.();
    if (G.character) G.character.location = { area: G.world.id, level: G.world.current?.level || 1, x: spot.x, z: spot.z };
    const near = this.here.find((h) => Math.hypot(h.x - x, h.z - z) < 1) || null;
    this._checkpoint(near ? near.def : { name: 'Station' }, spot.x, spot.z);
    G.fx?.column?.(spot.x, spot.z, { color: 0x8ac8ff, height: 10, dur: 0.9, width: 1.6 });
    G.fx?.burst?.('portal', spot.x, 0.4, spot.z, { count: 20, color: 0x8ac8ff });
  }

  /** area:enter: register the build's own waypoint list, then handle a pending arrival. */
  onEnter(built, payload) {
    const cur = G.world.current;
    for (const w of (built && built.waypoints) || []) this.add({ ...w, area: cur.id, level: cur.level, stone: w.stone ?? false });
    this._ensureTown();
    for (const h of this.here) this._applyLook(h);
    const a = this.arrival;
    if (a && a.area === cur.id) {
      this.arrival = null;
      // coordinates may only be known now (the town stone registers itself on its first build)
      const d = (a.id && this.defs.get(a.id)) || a;
      if (Number.isFinite(d.x)) this._placeNear(d.x, d.z);
      else if (Number.isFinite(a.x)) this._placeNear(a.x, a.z);
    }
  }

  update(dt) {
    const p = G.player;
    if (!p || G.state !== 'playing' || !p.alive || !G.character) return;
    const now = G.time ? G.time.realNow || G.time.now : performance.now() / 1000;
    for (const h of this.here) {
      if (h.ring) {
        h.ring.rotation.y += dt * 0.15;
        const on = this.isDiscovered(h.id);
        const base = on ? 0.7 + Math.sin(now * 1.7) * 0.12 : 0.16;
        if (h.pulse > 0) { h.pulse = Math.max(0, h.pulse - dt / 1.6); h.ring.scale.setScalar(4.6 + h.pulse * 2); }
        h.ring.material.opacity = base + h.pulse * 0.8;
        if (!on) {
          const dx = p.pos.x - h.x, dz = p.pos.z - h.z;
          if (dx * dx + dz * dz < DISCOVER_R * DISCOVER_R) this.discover(h.id);
        }
      }
    }
  }

  clear() {
    for (const h of this.here) {
      if (h.obj) root().remove(h.obj);
      if (h.ring) { root().remove(h.ring); h.ring.material.dispose(); }
      removeCollider(h.collider);
      h.handle?.remove();
      try { h.light?.remove?.(); } catch (e) { /* pool cleared */ }
      try { h.loop?.stop?.(); } catch (e) { /* gone */ }
    }
    this.here = [];
    this.queue = [];
  }

  info() { return { discovered: this.list().map((w) => w.id), here: this.here.map((h) => h.id) }; }
}

export { AREA_NAMES, AREA_ORDER, kitNode };
