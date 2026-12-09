// Health potion drops (Brief #49 "potion drops from monsters"; DESIGN §8 drop rates). Slain enemies sometimes drop a
// health potion (RANK_LOOT[rank].potion: normal 5 %, champion 12 %, rare 25 %, mini-boss always): a small red flask
// pops out in an arc, clinks down, glows and is picked up automatically when the hero walks over it (+1 potion,
// up to the 8-potion cap; at the cap it stays on the ground for later). Pooled + instanced (same shader programs as the
// health orbs, so the first drop compiles nothing).
//   G.potionDrops.spawn(x, z, n) · .live · .clear() · .picked
// The loot pass can take potions over by setting G.loot.handlesPotions = true.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { RANK_LOOT } from '../items/loot.js';

const CAP = 32;
const LIFE = 90;            // s on the ground
const PICK_R = 1.05;        // m (plus the hero radius)
const REST_Y = 0.02;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _e = new THREE.Euler();

function flaskBody() {
  // round-bellied flask with a narrow neck (Lathe profile, metres; origin at the base)
  const pts = [[0.0, 0.0], [0.09, 0.005], [0.15, 0.05], [0.17, 0.13], [0.15, 0.22], [0.09, 0.27], [0.055, 0.3], [0.0, 0.3]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 10);
  g.computeVertexNormals();
  return g;
}

export class PotionDrops {
  constructor() {
    this.live = [];
    this.picked = 0;
    this.dropped = 0;
  }

  init() {
    G.potionDrops = this;
    const basic = (o) => new THREE.MeshBasicMaterial({ color: 0xffffff, ...o });
    this.body = new THREE.InstancedMesh(flaskBody(), basic(), CAP);
    this.neck = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.058, 0.12, 8).translate(0, 0.35, 0), basic(), CAP);
    this.cork = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.05, 0.07, 6).translate(0, 0.44, 0), basic(), CAP);
    this.halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: G.assets.tex('softDot'), color: 0xc8261a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }), CAP);
    for (const im of [this.body, this.neck, this.cork, this.halo]) {
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false;
    }
    this.body.setColorAt(0, _c.setRGB(1, 1, 1)); this.neck.setColorAt(0, _c.setRGB(1, 1, 1)); this.cork.setColorAt(0, _c.setRGB(1, 1, 1));
    this.body.castShadow = true;
    this.halo.renderOrder = 7;
    this.body.name = 'potionDrops'; this.neck.name = 'potionDropNecks'; this.cork.name = 'potionDropCorks'; this.halo.name = 'potionDropHalos';
    G.scene.add(this.body, this.neck, this.cork, this.halo);
    G.events.on('monster:killed', (e) => this._onKill(e));
    G.events.on('area:exit', () => this.clear());
    G.events.on('state:changed', ({ to } = {}) => { if (to === 'menu') this.clear(); });
  }

  _onKill(e) {
    if (!e || e.noLoot || (G.loot && G.loot.handlesPotions)) return;
    const k = e.killer;
    if (k && k.faction && k.faction !== 'hero') return;   // only kills by the hero side drop loot
    const t = RANK_LOOT[e.rank] || RANK_LOOT.normal;
    const pos = e.pos || (e.monster && e.monster.pos);
    if (!pos) return;

    if (Math.random() < (t.potion || 0)) {
      const n = t.potions ? t.potions[0] + Math.floor(Math.random() * (t.potions[1] - t.potions[0] + 1)) : 1;
      this.spawn(pos.x, pos.z, n, 'health');
    }
    // Mana potion drop chance (similar to health potion)
    if (Math.random() < ((t.potion || 0) * 0.85)) {
      this.spawn(pos.x + 0.3, pos.z + 0.3, 1, 'mana');
    }
  }

  /** Drop n potions popping out of (x, z). type: 'health' | 'mana' */
  spawn(x, z, n = 1, type = 'health') {
    for (let i = 0; i < n; i++) {
      if (this.live.length >= CAP) this._remove(this.live[0]);
      const a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 1.6;
      const isMana = type === 'mana';
      const o = {
        x, z, y: 1.0, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 5.2 + Math.random() * 1.2, t: 0, state: 'pop', spin: (Math.random() - 0.5) * 14,
        rx: 0, ry: Math.random() * 6.28, phase: Math.random() * 6, light: null, bounces: 0, type: isMana ? 'mana' : 'health',
      };
      // with the loot system: aim at a free, reachable spot (same nav region as the corpse, clear line, spaced from the
      // other drops) and pick the horizontal speed that lands there (gravity 16, launch height 1.0)
      const spot = G.loot && G.loot._landing ? G.loot._landing(x, z, { dist: [0.8, 1.9], space: 0.45 }) : null;
      if (spot) {
        const T = (o.vy + Math.sqrt(o.vy * o.vy + 2 * 16 * 1.0)) / 16;
        o.vx = (spot.x - x) / T; o.vz = (spot.z - z) / T;
      } else if (G.nav && !G.nav.isWalkable(x + o.vx * 0.6, z + o.vz * 0.6)) { o.vx *= -0.4; o.vz *= -0.4; }
      const lit = this.live.reduce((k, q) => k + (q.light ? 1 : 0), 0);
      if (G.lights && lit < 2) {
        const lightCol = isMana ? 0x2288ff : 0xff3a22;
        o.light = G.lights.add({ x, y: 0.6, z, color: lightCol, intensity: 4, distance: 3.2, decay: 1.6, priority: 3 });
      }
      this.live.push(o);
      this.dropped++;
    }
    G.audio?.play('loot_potion_drop', { x, z });
  }

  _remove(o) {
    o.light?.remove();
    const i = this.live.indexOf(o);
    if (i >= 0) this.live.splice(i, 1);
  }

  _pickup(o) {
    const isMana = o.type === 'mana';
    const got = G.potions ? (isMana ? G.potions.addMana(1) : G.potions.add(1)) : 0;
    if (!got) return false;
    const p = G.player;
    this.picked++;
    G.audio?.play('loot_potion_pickup', { x: p.pos.x, z: p.pos.z });
    if (isMana) {
      G.fx?.burst('spark', o.x, 0.4, o.z, { count: 8, color: 0x3a7aff });
      G.fx?.ring(o.x, o.z, 0x3a7aff, 0.9, 0.3, { startRadius: 0.2, thickness: 0.2, intensity: 1.6 });
      if (G.loot?.labels?.countFloat) G.loot.labels.countFloat('mana_potion', 1, 'Mana Potion', 'Mana Potions', '#5ab8ff');
      else G.fx?.damageNumber?.(p.pos.x, (p.height || 1.8) + 0.5, p.pos.z, 0, { text: '+1 Mana Potion', color: '#5ab8ff' });
      G.events.emit('manaPotion:pickup', { count: G.potions.manaCount });
    } else {
      G.fx?.burst('blood', o.x, 0.4, o.z, { count: 5, scale: 0.5, light: false });
      G.fx?.ring(o.x, o.z, 0xff5a3a, 0.9, 0.3, { startRadius: 0.2, thickness: 0.2, intensity: 1.6 });
      if (G.loot?.labels?.countFloat) G.loot.labels.countFloat('potion', 1, 'Potion', 'Potions', '#ff8a72');
      else G.fx?.damageNumber?.(p.pos.x, (p.height || 1.8) + 0.5, p.pos.z, 0, { text: '+1 Potion', heal: true });
      G.events.emit('potion:pickup', { count: G.potions.count });
    }
    this._remove(o);
    return true;
  }

  update(dt) {
    if (!this.live.length) { if (this.body.count) this._draw(); return; }
    const p = G.player;
    const isPlaying = p && p.alive && G.state === 'playing';
    for (let i = this.live.length - 1; i >= 0; i--) {
      const o = this.live[i];
      o.t += dt;
      if (o.state === 'pop') {
        o.vy -= 16 * dt;
        const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt;
        if (!G.nav || G.nav.isWalkable(nx, nz)) { o.x = nx; o.z = nz; } else { o.vx *= -0.3; o.vz *= -0.3; }
        o.y += o.vy * dt;
        o.rx += o.spin * dt;
        if (o.y <= REST_Y && o.vy < 0) {
          o.y = REST_Y;
          if (o.bounces++ < 1 && o.vy < -3) { o.vy *= -0.3; o.vx *= 0.45; o.vz *= 0.45; o.spin *= 0.4; G.audio?.play('loot_land', { x: o.x, z: o.z, vol: 0.5 }); }
          else { o.state = 'rest'; o.rx = 0; }
        }
      } else if (isPlaying && o.t > 0.35) {
        const isMana = o.type === 'mana';
        const canPick = isMana ? (G.potions && G.potions.manaCount < G.potions.max) : (G.potions && G.potions.count < G.potions.max);
        if (canPick) {
          const d = Math.hypot(p.pos.x - o.x, p.pos.z - o.z);
          if (d < PICK_R + (p.radius || 0.45) && this._pickup(o)) continue;
        }
      }
      if (o.t > LIFE) { this._remove(o); continue; }
      o.light?.set({ x: o.x, y: o.y + 0.5, z: o.z });
    }
    this._draw();
  }

  _draw() {
    const camQ = G.camera ? G.camera.quaternion : _q;
    let n = 0;
    for (const o of this.live) {
      const fade = Math.min(1, (LIFE - o.t) / 1.5);
      const pulse = 0.5 + 0.5 * Math.sin(o.t * 3.2 + o.phase);
      _p.set(o.x, o.y, o.z);
      _q.setFromEuler(_e.set(o.rx, o.ry, 0));
      _s.setScalar(1.35 * fade);
      _m.compose(_p, _q, _s);
      this.body.setMatrixAt(n, _m);
      this.neck.setMatrixAt(n, _m);
      this.cork.setMatrixAt(n, _m);
      if (o.type === 'mana') {
        _c.setRGB(0.12, 0.35 + pulse * 0.25, 0.85 + pulse * 0.15);
      } else {
        _c.setRGB(0.75 + pulse * 0.35, 0.06, 0.05);
      }
      this.body.setColorAt(n, _c);
      this.neck.setColorAt(n, _c.setRGB(0.55, 0.6, 0.62));
      this.cork.setColorAt(n, _c.setRGB(0.36, 0.2, 0.09));
      _p.y += 0.22;
      _s.setScalar((0.55 + 0.15 * pulse) * fade);
      _m.compose(_p, camQ, _s);
      this.halo.setMatrixAt(n, _m);
      _q.identity();
      n++;
    }
    this.body.count = n; this.neck.count = n; this.cork.count = n; this.halo.count = n;
    if (n) {
      for (const im of [this.body, this.neck, this.cork, this.halo]) im.instanceMatrix.needsUpdate = true;
      for (const im of [this.body, this.neck, this.cork]) if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  clear() {
    for (const o of this.live) o.light?.remove();
    this.live.length = 0;
    this._draw();
  }
}
