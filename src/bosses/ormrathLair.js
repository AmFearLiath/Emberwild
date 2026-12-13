// Ablauf am Stromschlund (world/areas/siteMaw.js): In der Mitte des Kraters steht das Stromherz. Wer es anschlägt, weckt
// Ormrath (ormrath.js). Nach dem Sieg wächst das Herz nach und lässt sich nach einer Pause erneut anschlagen.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { ORMRATH_GLB, ormrathStone } from './ormrathBody.js';
import { MAW } from '../world/areas/siteMaw.js';

export const LAIR_AREA = 'stromschlund';
const REST_MS = 15 * 60 * 1000;                    // Pause bis zum nächsten Kampf (echte Zeit)
const tt = (k, fb, v) => { const s = G.t?.(k, v); return s && s !== k ? s : fb; };
const flags = () => { const c = G.character; if (!c) return {}; return c.flags || (c.flags = {}); };

class Lair {
  constructor() { this.on = false; this.heart = null; this.handle = null; this.t = 0; }

  async enter() {
    this.leave();
    this.on = true;
    const built = G.world.current?.built, gltf = await G.assets.loadGLB(ORMRATH_GLB).catch(() => null);
    if (!this.on || !gltf || G.world.current?.built !== built) return;
    let shard = null;
    gltf.scene.traverse((o) => { if (o.name === 'shard') shard = o.geometry; });
    const g = this.heart = new THREE.Group();
    g.name = 'stromherz';
    this.mat = ormrathStone('crystal', true);
    for (const [x, z, s, ry, tilt] of [[0, 0, 1.7, 0.4, 0], [1.1, 0.5, 0.85, 2.1, -0.3], [-1.0, 0.6, 0.95, 4.2, 0.28], [0.1, -1.2, 0.8, 5.3, 0.1]]) {
      const m = new THREE.Mesh(shard, this.mat); m.position.set(x, -0.2, z); m.rotation.set(tilt * 0.6, ry, tilt); m.scale.setScalar(s); m.castShadow = true; g.add(m);
    }
    g.position.set(MAW.x, 0, MAW.z);
    G.scene.add(g);
    this.light = G.lights?.add({ x: MAW.x, y: 3, z: MAW.z, color: 0x3fe8ee, intensity: 30, distance: 16, flicker: 0.08, priority: 1.5 });
    this.veins = null;
    G.scene.traverse((o) => { if (o.name === 'stromadern') this.veins = o; });
    this.grow = 1; this.hot = 0;
    this.handle = G.interact?.add({
      id: 'stromherz', x: MAW.x, z: MAW.z, r: 1.9, y: 3.6, object: g, color: '#8ff0f4',
      label: tt('boss.ormrath.heart', 'Stromherz'), sub: tt('boss.ormrath.strike', 'Anschlagen: ruft Ormrath'),
      enabled: () => this.on && !this.busy && this.grow > 0.6,
      onUse: () => this.strike(),
    });
  }

  get rest() { return Math.max(0, (flags().ormrathRest || 0) - Date.now()); }

  strike() {
    if (this.busy) return;
    if (this.rest > 0) {
      G.ui?.toast?.(tt('boss.ormrath.rest', 'Das Stromherz ist noch matt. Es braucht Zeit, bis der Wurm ihm wieder folgt.'), 4);
      return;
    }
    if (!G.bosses || G.bosses.active) return;
    this.busy = true;
    const x = MAW.x, z = MAW.z;
    G.audio?.play('boss_ormrath_crystal', { x, z });
    G.cam?.shake(0.35, 0.5);
    G.fx?.lightFlash?.(x, 2.5, z, 0x9ff8ff, 50, 20, 0.6);
    G.fx?.ring(x, z, 0x3fe8ee, 16, 1.1, { startRadius: 1.5, thickness: 0.12, intensity: 1.5 });
    G.fx?.burst('ice_shatter', x, 2, z, { count: 26 });
    this.shatter = true;
    const p = G.player, level = Math.max(8, (G.character?.level || p?.level || 1) + 1);
    // er kommt gegenüber dem Helden aus der Erde, mit Abstand
    let dx = x - (p?.pos.x ?? x), dz = z - (p?.pos.z ?? z + 4); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    setTimeout(() => {
      if (!this.on) return;
      const arena = { x, z, r: MAW.r, level, hooks: {} };
      G.bosses.start('ormrath', { arena, level, x: x + dx * 7, z: z + dz * 7 });
    }, 900);
  }

  onDeath() {
    flags().ormrathRest = Date.now() + REST_MS;
    this.busy = false;
    this.regrow = 14;                              // s, bis ein neuer Splitter aus dem Boden kommt
  }

  update(dt) {
    if (!this.heart) return;
    this.t += dt;
    if (this.shatter) { this.grow -= dt * 3; if (this.grow <= 0) { this.grow = 0; this.shatter = false; } } else if (!this.busy && this.grow < 1) {
      if (this.regrow > 0) this.regrow -= dt; else this.grow = Math.min(1, this.grow + dt * 0.25);
    }
    const k = this.grow, s = Math.max(0.001, k);
    this.heart.visible = k > 0.01;
    this.heart.scale.set(s, s * (1 + 0.015 * Math.sin(this.t * 1.8)), s);
    const dull = this.rest > 0 ? 0.25 : 1, beat = Math.pow(0.5 + 0.5 * Math.sin(this.t * 2.1), 4);
    this.mat.userData.U.uGlowK.value = (0.36 + beat * 0.3) * dull;
    if (this.light?.src) this.light.src.intensity = (18 + beat * 16) * k * dull;
    const a = G.bosses?.active, b = a && a.id === 'ormrath' && a.state !== 'removed' ? a : null;
    this.hot += ((b && b.state !== 'dead' && b.phase >= 3 ? 1 : 0) - this.hot) * Math.min(1, dt * 0.8);
    if (this.veins) { this.veins.material.uniforms.uHot.value = this.hot; this.veins.material.uniforms.uK.value = b ? 0.6 + 0.12 * b.phase : 1.25 * Math.max(0.45, dull); }
  }

  leave() {
    this.on = false; this.busy = false; this.shatter = false;
    this.handle?.remove?.(); this.handle = null;
    this.light?.remove?.(); this.light = null; this.veins = null;
    if (this.heart) { this.heart.parent?.remove(this.heart); this.mat.dispose(); this.heart = null; }
  }
}

export function installOrmrathLair() {
  const L = new Lair();
  G.events.on('area:enter', (e) => { if ((e?.id || G.world?.id) === LAIR_AREA) L.enter(); });
  G.events.on('area:exit', () => L.leave());
  G.events.on('boss:defeated', (e) => { if (e?.id === 'ormrath') L.onDeath(); });
  return L;
}
