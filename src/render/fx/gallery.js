// FX gallery (dev only, loaded when the URL has ?fxgallery=1): moves the hero to open ground, exposes
// window.EMBERWILD.fxGallery = {list, trigger(name), focus(...), overview(), triggerGrid(), clear(), probeFirstUse(),
// stress(opts), ready} used by tools/test/fx-gallery.mjs / .html to trigger and screenshot every effect.
import * as THREE from 'three';
import { G } from '../../core/G.js';

const DEG = Math.PI / 180;

/** Every effect: run(fx, x, z, ctx) triggers it at (x, z); shot = ms after the trigger for the screenshot. */
const EFFECTS = [
  { name: 'blood', shot: 140, run: (fx, x, z) => { fx.burst('blood', x, 1.1, z); fx.decal('blood_spray', x, z, { dir: 0.8 }); } },
  { name: 'gore', shot: 160, run: (fx, x, z) => fx.burst('gore', x, 1.0, z) },
  { name: 'bone', shot: 160, run: (fx, x, z) => fx.burst('bone', x, 1.0, z) },
  { name: 'sparks', shot: 70, run: (fx, x, z) => fx.burst('sparks', x, 1.0, z) },
  { name: 'impact', shot: 40, run: (fx, x, z) => fx.burst('impact', x, 1.0, z) },
  { name: 'fire', shot: 220, run: (fx, x, z) => { fx.burst('fire', x, 0.3, z); setTimeout(() => fx.burst('fire', x, 0.3, z, { light: false }), 90); } },
  { name: 'frost', shot: 160, run: (fx, x, z) => fx.burst('frost', x, 1.0, z) },
  { name: 'ice_shatter', shot: 200, run: (fx, x, z) => fx.burst('ice_shatter', x, 0.9, z) },
  { name: 'lightning', shot: 60, run: (fx, x, z) => fx.burst('lightning', x, 1.0, z) },
  { name: 'shadow', shot: 300, run: (fx, x, z) => fx.burst('shadow', x, 0.8, z) },
  { name: 'poison', shot: 350, run: (fx, x, z) => fx.burst('poison', x, 0.6, z) },
  { name: 'ember', shot: 500, run: (fx, x, z) => { fx.burst('ember', x, 0.4, z, { count: 30 }); } },
  { name: 'smoke', shot: 700, run: (fx, x, z) => fx.burst('smoke', x, 0.4, z, { count: 12 }) },
  { name: 'dust', shot: 250, run: (fx, x, z) => fx.burst('dust', x, 0.15, z) },
  { name: 'ash', shot: 450, run: (fx, x, z) => fx.burst('ash', x, 0.2, z) },
  { name: 'gold', shot: 200, run: (fx, x, z) => fx.burst('gold', x, 0.3, z) },
  { name: 'heal', shot: 450, run: (fx, x, z) => fx.burst('heal', x, 0.1, z) },
  { name: 'levelup', shot: 420, run: (fx, x, z) => fx.burst('levelup', x, 0.05, z) },
  { name: 'holy', shot: 200, run: (fx, x, z) => fx.burst('holy', x, 0.4, z) },
  { name: 'water', shot: 180, run: (fx, x, z) => fx.burst('water', x, 0.1, z) },
  { name: 'portal', shot: 500, run: (fx, x, z) => { fx.burst('portal', x, 0.1, z); setTimeout(() => fx.burst('portal', x, 0.1, z, { light: false }), 250); } },
  { name: 'bolt', shot: 120, run: (fx, x, z) => { fx.bolt(x - 2.5, 7, z - 1.5, x + 0.5, 0.1, z + 0.5, { branches: 3, dur: 0.9 }); fx.bolt(x + 0.5, 1.2, z + 0.5, x + 3.2, 1.0, z - 1.6, { branches: 1, dur: 0.9, width: 0.16, color: 0xc8b0ff }); } },
  { name: 'slash_heavy', shot: 90, run: (fx, x, z) => fx.slash(x, z, 225 * DEG, { heavy: true, radius: 2.6 }) },
  { name: 'slash_light', shot: 70, run: (fx, x, z) => { fx.slash(x, z, 200 * DEG, { radius: 2.0, dir: -1 }); } },
  { name: 'shockwave', shot: 160, run: (fx, x, z) => fx.shockwave(x, z, { radius: 5, decal: 'slam', debris: 6 }) },
  { name: 'patch_fire', shot: 900, run: (fx, x, z, c) => c.keep(fx.groundPatch('fire', x, z, 2.4, 6)) },
  { name: 'patch_frost', shot: 900, run: (fx, x, z, c) => c.keep(fx.groundPatch('frost', x, z, 2.4, 6)) },
  { name: 'patch_poison', shot: 900, run: (fx, x, z, c) => c.keep(fx.groundPatch('poison', x, z, 2.4, 6)) },
  { name: 'patch_water', shot: 900, run: (fx, x, z, c) => c.keep(fx.groundPatch('water', x, z, 2.4, 6)) },
  { name: 'patch_lava', shot: 900, run: (fx, x, z, c) => c.keep(fx.groundPatch('lava', x, z, 2.4, 6)) },
  { name: 'light_flash', shot: 60, run: (fx, x, z) => { fx.lightFlash(x - 1.5, 1.2, z, 0xff7a2a, 50, 9, 0.8); fx.lightFlash(x + 1.5, 1.2, z, 0x7fc4ff, 50, 9, 0.8); } },
  { name: 'telegraphs', shot: 50, run: (fx, x, z, c) => {
    c.keep(fx.telegraph('circle', { x: x - 3.2, z: z + 1.4, r: 1.6 }).setProgress(0.6));
    c.keep(fx.telegraph('cone', { x: x + 0.6, z: z + 2.4, r: 3.2, dir: 135 * DEG, angle: 1.3 }).setProgress(0.45));
    c.keep(fx.telegraph('line', { x: x - 3.6, z: z - 1.8, length: 6, width: 1.3, dir: 90 * DEG }).setProgress(0.7));
    c.keep(fx.telegraph('ring', { x: x + 3.0, z: z - 1.0, r: 1.8, inner: 0.55 }).setProgress(0.5));
    c.keep(fx.telegraph('rect', { x: x - 0.4, z: z - 3.8, length: 2.0, width: 3.0, dir: 0 }).setProgress(0.8));
    c.keep(fx.telegraph('circle', { x: x - 2.4, z: z - 3.4, r: 1.3, gold: true }).setProgress(0.35));
  } },
  { name: 'telegraph_resolve', shot: 920, run: (fx, x, z) => { fx.telegraph('circle', { x, z, r: 2.4, delay: 1.0 }); fx.telegraph('cone', { x: x - 1, z: z - 1, r: 4, dir: 225 * DEG, angle: 1.0, delay: 1.1 }); } },
  { name: 'numbers', shot: 260, run: (fx, x, z) => {
    const dn = (v, o, dx, dy) => fx.damageNumber(x + dx, 1.8 + dy, z, v, o);
    dn(87, {}, -2.2, 0.6); dn(132, { element: 'fire' }, -1.1, 1.2); dn(64, { element: 'frost' }, 0, 0.5);
    dn(211, { element: 'lightning' }, 1.2, 1.1); dn(99, { element: 'shadow' }, 2.3, 0.4);
    dn(1268, { crit: true }, 0.2, 2.2); dn(45, { toPlayer: true }, -2.0, -0.6); dn(120, { heal: true }, 2.0, -0.5);
    const tgt = {};
    for (let i = 0; i < 8; i++) setTimeout(() => fx.damageNumber(x, 1.0, z + 1.5, 23, { target: tgt }), i * 25);
  } },
  { name: 'decals', shot: 300, run: (fx, x, z) => {
    fx.decal('blood', x - 3, z + 1.5, { size: 1.8 }); fx.decal('blood_spray', x - 1, z + 2.8, { dir: 1.2 }); fx.decal('blood_pool', x + 1.2, z + 2.6);
    fx.decal('blood_drop', x - 2.5, z - 0.2, { size: 0.7 }); fx.decal('scorch', x + 3, z + 0.6); fx.decal('frost', x - 1.6, z - 2.6);
    fx.decal('slam', x + 1.2, z - 1.4, { size: 3.4 }); fx.decal('poison', x + 3.6, z - 2.6, { size: 2.0 }); fx.decal('burn', x - 4, z - 2.2, { size: 2.2 });
  } },
  { name: 'beams', shot: 600, run: (fx, x, z, c) => {
    ['magic', 'rare', 'legendary', 'unique'].forEach((r, i) => c.keep(fx.beam(x - 3 + i * 2, z + 1 - i * 0.6, null, { rarity: r })));
  } },
  { name: 'debris', shot: 900, run: (fx, x, z) => {
    ['stone', 'wood', 'bone', 'ice', 'flesh', 'metal'].forEach((k, i) => fx.debris(k, x - 3 + i * 1.2, 1.2, z, { count: 5, strength: 3 }));
  } },
  { name: 'status', shot: 600, run: (fx, x, z, c) => {
    const keys = ['burn', 'freeze', 'shock', 'stun', 'weaken', 'fear', 'poison', 'chill'];
    keys.forEach((k, i) => {
      const a = c.dummy(x - 4.2 + (i % 4) * 2.8, z + (i < 4 ? 1.4 : -1.6));
      fx.statusFx(a, k, true);
    });
  } },
  // real monster deaths through the monster/combat systems (exercise registerDebrisKind / debrisFrom with rig parts,
  // ice shatter, burn-to-ash). Skipped when the monster system is not present.
  { name: 'death_explode', shot: 1150, run: (fx, x, z, c) => c.deaths('ghoul', x, z, { style: 'explode', overkill: 2 }) },
  { name: 'death_shatter', shot: 1150, run: (fx, x, z, c) => c.deaths('archer', x, z, { style: 'shatter', freeze: true }) },
  { name: 'death_burn', shot: 1500, run: (fx, x, z, c) => c.deaths('ghoul', x, z, { element: 'fire' }) },
  { name: 'screen_flash', shot: 40, run: (fx) => fx.screenFlash('#fff2d8', 0.45, 0.4) },
  // combat drives lowHealth(k) every frame from the hero's life, so the gallery lowers the hero's hp (restored on clear)
  { name: 'low_health', shot: 1400, run: (fx, x, z, c) => {
    const p = G.player, hp = p.hp;
    p.hp = p.maxHp * 0.08; fx.lowHealth(1);
    c.onClear(() => { p.hp = hp; fx.lowHealth(null); });
  } },
];

class Gallery {
  constructor(fx) {
    this.fx = fx;
    this.center = new THREE.Vector3();
    this.kept = [];
    this.clearFns = [];
    this.dummies = [];
    this.ready = false;
    this.list = EFFECTS.map((e) => ({ name: e.name, shot: e.shot }));
  }

  async setup() {
    // a quiet stage: no monsters (also pass ?nomonsters=1), invulnerable hero
    if (G.monsters && G.monsters.clear) G.monsters.clear();
    if (G.debug.god) G.debug.god(true);
    // open ground near the spawn (clearance ≥ 13 m so the grid fits)
    const p = G.player.pos;
    let spot = { x: p.x, z: p.z }, best = -1;
    for (let r = 0; r <= 80; r += 2) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        const c = G.nav.clearanceAt(x, z);
        if (c > best) { best = c; spot = { x, z }; }
        if (c >= 13) { r = 999; break; }
      }
    }
    G.debug.teleport(spot);
    G.player.placeAt(spot.x + 3.5, spot.z - 3.5, 45 * DEG);  // hero stands just off-centre as a scale reference
    this.center.set(spot.x, 0, spot.z);
    this.focus(this.center.x, this.center.z);
    this.ready = true;
  }

  /** Gameplay iso camera (yaw 45°, pitch 52°) aimed at (x, z) from `dist` metres. */
  focus(x, z, dist = 22) {
    const pitch = 52 * DEG, yaw = 45 * DEG, cp = Math.cos(pitch);
    const look = [x, 0.9, z];
    const pos = [x + Math.sin(yaw) * cp * dist, 0.9 + Math.sin(pitch) * dist, z + Math.cos(yaw) * cp * dist];
    G.cam.setManual(pos, look, 30);
  }

  overview() { this.focus(this.center.x, this.center.z, 46); }

  keep(h) { if (h) this.kept.push(h); return h; }
  onClear(fn) { this.clearFns.push(fn); }

  /** A stand-in actor (grey mannequin) for status visuals. */
  dummy(x, z) {
    const mesh = new THREE.Mesh(this._dummyGeo || (this._dummyGeo = new THREE.CapsuleGeometry(0.34, 1.0, 4, 10)),
      this._dummyMat || (this._dummyMat = new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.8 })));
    mesh.position.set(x, 0.85, z);
    mesh.castShadow = true;
    G.scene.add(mesh);
    const a = { pos: new THREE.Vector3(x, 0, z), height: 1.8, radius: 0.45, alive: true, mesh };
    this.dummies.push(a);
    return a;
  }

  /** Spawn a small peaceful pack at (x, z) and kill it ~0.8 s later with the given death options. */
  deaths(type, x, z, o = {}) {
    const d = G.debug;
    if (!d.spawn || !d.killAll) return;
    if (d.peaceful) d.peaceful(true);
    const ms = d.spawn(type, 5, { x, z, aggro: false });
    const gen = (this._deathGen = (this._deathGen || 0) + 1);
    setTimeout(() => {
      if (gen !== this._deathGen) return;
      if (o.freeze && d.freezeAll) d.freezeAll(3);
      setTimeout(() => { if (gen === this._deathGen) d.killAll({ style: o.style, element: o.element, overkill: o.overkill, quiet: true }); }, o.freeze ? 120 : 0);
    }, 650);
    return ms;
  }

  /** Trigger an effect (by name) at (x, z) (default: gallery centre). */
  trigger(name, x = this.center.x, z = this.center.z) {
    const e = EFFECTS.find((f) => f.name === name);
    if (!e) return false;
    e.run(this.fx, x, z, this);
    return true;
  }

  /** Trigger every world effect at once on a grid around the centre (overview shot). */
  triggerGrid(spacing = 4.2) {
    const world = EFFECTS.filter((e) => !['screen_flash', 'low_health', 'telegraphs', 'numbers', 'decals', 'beams', 'status', 'debris'].includes(e.name) && !e.name.startsWith('death_'));
    const cols = Math.ceil(Math.sqrt(world.length));
    world.forEach((e, i) => {
      const cx = (i % cols) - (cols - 1) / 2, cz = Math.floor(i / cols) - (cols - 1) / 2;
      e.run(this.fx, this.center.x + cx * spacing, this.center.z + cz * spacing, this);
    });
    return world.length;
  }

  /** Remove kept handles (patches, beams, telegraphs), dummies and every transient effect. */
  clear() {
    for (const h of this.kept) { try { h.remove(); } catch (e) { /* already gone */ } }
    this.kept.length = 0;
    for (const a of this.dummies) { a.alive = false; G.scene.remove(a.mesh); }
    this.dummies.length = 0;
    for (const f of this.clearFns) f();
    this.clearFns.length = 0;
    this._deathGen = (this._deathGen || 0) + 1;
    if (G.monsters && G.monsters.clear) G.monsters.clear();
    const fx = this.fx;
    fx.particles.clear(); fx.emitters.clear(); fx.decals.clear(); fx.debrisSys.clear(); fx.numbers.clear();
    fx.bolts.clear(); fx.slashes.clear(); fx.shocks.clear(); fx.patches.clear(); fx.status.clear();
    fx.ground.clear(); fx.beams.clear(); fx.flashes.clear();
  }

  /**
   * First-use probe (run right after load, before anything else is triggered): for every effect, trigger it and
   * record the worst rAF frame time of the next 4 frames and whether new shader programs appeared.
   */
  async probeFirstUse() {
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    // FX materials are unnamed or 'fx_*'; named programs (GLB 'Body' / 'Glow' ...) belong to other systems loading
    // in the background (monster rigs) and are reported separately
    const all = () => (G.renderer.info.programs || []).map((p) => p.name || '(fx)');
    const isFx = (n) => n === '(fx)' || n.startsWith('fx');
    const progs = () => all().filter(isFx).length;
    const names = () => all();
    const out = [];
    await raf(); await raf();
    for (const e of EFFECTS) {
      if (e.name === 'status') continue;   // the gallery mannequin material is a test prop, not an FX shader
      const p0 = progs();
      const n0 = new Set(names());
      let last = performance.now();
      e.run(this.fx, this.center.x, this.center.z, this);
      let worst = 0;
      for (let i = 0; i < 4; i++) { await raf(); const t = performance.now(); worst = Math.max(worst, t - last); last = t; }
      const fresh = progs() - p0;
      const foreign = names().filter((n) => !n0.has(n) && !isFx(n));
      // death_* effects spawn monsters first (GLB load + rig bake in the monster system), not an FX cost
      out.push({ name: e.name, worstMs: +worst.toFixed(1), newPrograms: fresh, foreignPrograms: foreign.length ? foreign : undefined, monsterSpawn: e.name.startsWith('death_') || undefined });
      this.clear();
      await raf();
    }
    // statuses on a plain actor object (no mannequin mesh)
    {
      const p0 = progs();
      let last = performance.now();
      const a = { pos: new THREE.Vector3(this.center.x, 0, this.center.z), height: 1.8, radius: 0.45, alive: true };
      for (const k of ['burn', 'freeze', 'shock', 'stun', 'weaken', 'fear', 'poison', 'chill']) this.fx.statusFx(a, k, true);
      let worst = 0;
      for (let i = 0; i < 4; i++) { await raf(); const t = performance.now(); worst = Math.max(worst, t - last); last = t; }
      out.push({ name: 'status', worstMs: +worst.toFixed(1), newPrograms: progs() - p0 });
      a.alive = false;
      this.clear();
    }
    return out;
  }

  stress(opts = {}) { return this.fx.stress({ x: this.center.x, z: this.center.z, ...opts }); }
}

export function installGallery(fx) {
  const g = new Gallery(fx);
  window.EMBERWILD.fxGallery = g;
  const start = () => { if (G.state === 'playing' && G.player && G.nav) g.setup(); else setTimeout(start, 100); };
  if (window.EMBERWILD.ready) start(); else G.events.on('game:ready', start);
  return g;
}
