// Health orbs (Brief #50, DESIGN §8): pop out of slain enemies (10 % normal, more for elites), glow red, bob, and heal
// 20 % max life when the wounded hero walks over them (magnet within 1.5 m). Pooled + instanced; a few get a real light.
// G.combat.orbs.spawn(x, z, {count}) · .live · .clear()
import * as THREE from 'three';
import { G } from '../core/G.js';
import { ORB, LIGHTS } from './tuning.js';
import { groundY } from '../world/ground.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const REST_Y = 0.5;

export class Orbs {
  constructor(combat) {
    this.combat = combat;
    this.live = [];
    this.picked = 0;
  }

  init() {
    this.core = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), ORB.cap);
    this.core.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.core.count = 0; this.core.frustumCulled = false; this.core.name = 'healthOrbs';
    this.halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: G.assets.tex('softDot'), color: 0xff2a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }), ORB.cap);
    this.halo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.halo.count = 0; this.halo.frustumCulled = false; this.halo.renderOrder = 7; this.halo.name = 'healthOrbHalos';
    this.core.setColorAt(0, _c.setRGB(1, 1, 1));
    G.scene.add(this.core, this.halo);
  }

  /** Spawn `count` orbs popping out of (x, z). */
  spawn(x, z, opts = {}) {
    const n = opts.count ?? 1;
    for (let i = 0; i < n; i++) {
      if (this.live.length >= ORB.cap) this._remove(this.live[0]);
      const a = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 2.2;
      const o = { x, z, y: 0.9, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 4.6 + Math.random() * 1.5, t: 0, state: 'pop', phase: Math.random() * 6, light: null, fly: 0 };
      if (G.nav && !G.nav.isWalkable(x + o.vx * 0.6, z + o.vz * 0.6)) { o.vx *= -0.4; o.vz *= -0.4; }
      const lit = this.live.reduce((k, q) => k + (q.light ? 1 : 0), 0);
      if (G.lights && lit < LIGHTS.orbs) o.light = G.lights.add({ x, y: 0.8, z, color: 0xff2a1a, intensity: 6, distance: 4, decay: 1.6, priority: 3 });
      this.live.push(o);
    }
    G.audio?.play('loot_orb_drop', { x, z });
  }

  _remove(o) {
    o.light?.remove();
    const i = this.live.indexOf(o);
    if (i >= 0) this.live.splice(i, 1);
  }

  _pickup(o) {
    const p = G.player;
    const s = p.stats || {};
    const amount = p.maxHp * ORB.healPct * (1 + (s.potionPct || 0) / 100);
    this.combat.heal(p, amount, { source: 'orb' });
    G.audio?.play('player_orb_pickup', { x: p.pos.x, z: p.pos.z });
    G.fx?.burst('heal', p.pos.x, 0.9, p.pos.z, { count: 16 });
    G.fx?.burst('blood', o.x, o.y, o.z, { count: 6, scale: 0.6, light: false });
    G.fx?.ring(p.pos.x, p.pos.z, 0xff4a3a, 1.4, 0.35, { startRadius: 0.3, thickness: 0.3, intensity: 2 });
    this.picked++;
    G.events.emit('orb:pickup', { amount });
    this._remove(o);
  }

  update(dt) {
    const p = G.player;
    const canPick = p && p.alive && G.state === 'playing' && p.hp < p.maxHp - 0.5;
    // feel r3: a dozen orbs glowing red (bloom + lights) on the ground while the hero is at full life was clutter; they
    // rest dimmed and flare up the moment he is wounded (so they read as "health for when you need it")
    const want = canPick ? 1 : ORB.idleDim ?? 0.32;
    this.glow = (this.glow ?? 1) + (want - (this.glow ?? 1)) * Math.min(1, dt * 5);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const o = this.live[i];
      o.t += dt;
      if (o.state === 'pop') {
        o.vy -= 15 * dt;
        const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt;
        if (!G.nav || G.nav.isWalkable(nx, nz)) { o.x = nx; o.z = nz; } else { o.vx *= -0.3; o.vz *= -0.3; }
        o.y += o.vy * dt;
        if (o.y <= REST_Y && o.vy < 0) {
          if (o.vy < -3) { o.vy *= -0.35; o.vx *= 0.5; o.vz *= 0.5; o.y = REST_Y; }
          else { o.state = 'rest'; o.y = REST_Y; }
        }
      } else if (o.state === 'rest') {
        o.y = REST_Y + Math.sin(o.t * 2.6 + o.phase) * 0.08;
        if (canPick) {
          const d = Math.hypot(p.pos.x - o.x, p.pos.z - o.z);
          if (d < ORB.magnet + (p.radius || 0.45)) o.state = 'fly';
        }
      }
      if (o.state === 'fly') {
        if (!canPick) { o.state = 'rest'; continue; }
        o.fly += dt;
        const dx = p.pos.x - o.x, dz = p.pos.z - o.z, dy = 0.9 - o.y;
        const d = Math.hypot(dx, dz, dy);
        const sp = ORB.flySpeed * (1 + o.fly * 3);
        if (d < 0.35 || d < sp * dt) { this._pickup(o); continue; }
        o.x += dx / d * sp * dt; o.z += dz / d * sp * dt; o.y += dy / d * sp * dt;
      }
      if (o.t > ORB.life) { this._remove(o); continue; }
      o.light?.set({ x: o.x, y: o.y + 0.3, z: o.z, intensity: 6 * (o.state === 'rest' ? this.glow : 1) });
    }
    this._draw();
  }

  _draw() {
    const camQ = G.camera ? G.camera.quaternion : _q;
    let n = 0;
    for (const o of this.live) {
      const fade = Math.min(1, (ORB.life - o.t) / 1.5) * Math.min(1, o.t / 0.12 + 0.2);
      const pulse = 1 + 0.1 * Math.sin(o.t * 5 + o.phase);
      _p.set(o.x, o.y + groundY(o.x, o.z), o.z);
      _s.setScalar(fade * pulse);
      _m.compose(_p, _q.identity(), _s);
      this.core.setMatrixAt(n, _m);
      const gk = o.state === 'rest' ? (this.glow ?? 1) : 1;
      _c.setRGB(2.1, 0.16, 0.1).multiplyScalar((0.85 + 0.25 * pulse) * (0.3 + 0.7 * gk));
      this.core.setColorAt(n, _c);
      _s.setScalar(1.25 * fade * pulse * (0.45 + 0.55 * gk));
      _m.compose(_p, camQ, _s);
      this.halo.setMatrixAt(n, _m);
      n++;
    }
    this.core.count = n; this.halo.count = n;
    if (n) {
      this.core.instanceMatrix.needsUpdate = true; this.halo.instanceMatrix.needsUpdate = true;
      if (this.core.instanceColor) this.core.instanceColor.needsUpdate = true;
    }
  }

  clear() {
    for (const o of this.live) o.light?.remove();
    this.live.length = 0;
    this._draw();
  }
}
