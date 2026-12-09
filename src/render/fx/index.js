// G.fx facade (ARCHITECTURE §13 + docs/contracts/pass2.md). Keep this API stable — FX specialists extend subsystems.
//   burst(preset, x, y, z, opts)              pooled instanced particles (presets.js; composite presets add debris,
//                                             rings, decals, bolts, columns, shockwaves, light flashes)
//   telegraph(shape, opts) → handle           red/gold ground markers that fill up (circle|cone|line|ring|rect)
//   decal(kind, x, z, opts)                   blood / scorch / frost / crack / poison ... ground decals (budgeted)
//   damageNumber(x, y, z, value, opts)        floating numbers on the 2D overlay (merge, crits, elements)
//   beam(x, z, color, opts) → handle          vertical light beam + ground glow; opts.rarity = loot styles
//   ring(x, z, color, radius, dur, opts)      expanding ground ring
//   debris(kind, x, y, z, impulse)            physics chunks (built-in or registered kinds)
//   trail(preset, x1, y1, z1, x2, y2, z2, o)  particles along a segment
//   flash(actor, opts)                        hit flash (actor.model.flash() if present, else actor.flashT)
//   flame(x, y, z, opts) → handle             procedural flame billboard (torches, fires)
//   setAmbient({ash, mist})                   area ambient particles (ash/embers volume, ground mist)
//  pass 2:
//   registerDebrisKind(id, geometry, material, opts) → kind     instanced debris kind (rig parts, fragments)
//   debrisFrom(kind, object3D | matrix4, opts)                   one chunk from a world transform
//   bolt(x1, y1, z1, x2, y2, z2, opts) → handle                  jagged branching lightning
//   slash(x, z, rot, opts)                                       weapon swing arc (opts.heavy for big swings)
//   shockwave(x, z, opts)                                        ground ring + bright edge + wall + dust
//   groundPatch(kind, x, z, r, dur, opts) → handle               fire|frost|poison|water|lava animated discs
//   lightFlash(x, y, z, color, intensity, distance, dur)         pooled transient LightPool light
//   screenFlash(color, alpha, dur, {edge}), lowHealth(k | null)  screen-space feedback (edge = vignette flash)
//   statusFx(actor, key, on)                                     status visuals (burn, freeze, shock, stun ...)
//   emitter(preset, x, y, z, opts) → handle                      continuous particles (follow actors)
//   column(x, z, opts)                                           temporary rising light pillar
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { syncFxUniforms, STATUS_TINTS, ELEMENT_HEX, fxBudget } from './common.js';
import { ParticleSystem } from './particles.js';
import { EmitterSystem } from './emitters.js';
import { AshSystem } from './ash.js';
import { FlameSystem } from './flames.js';
import { GroundFX } from './ground.js';
import { DecalSystem } from './decals.js';
import { BeamSystem } from './beams.js';
import { DebrisSystem } from './debris.js';
import { DamageNumbers } from './numbers.js';
import { MistSystem } from './mist.js';
import { BoltSystem } from './bolts.js';
import { SlashSystem } from './slash.js';
import { ShockSystem } from './shock.js';
import { PatchSystem } from './patches.js';
import { LightFlashSystem } from './lightflash.js';
import { ScreenFX } from './screen.js';
import { StatusFX } from './status.js';
import { SpriteSystem } from './sprites.js';

export class FX {
  constructor() {
    this.particles = new ParticleSystem();
    this.emitters = new EmitterSystem(this.particles);
    this.ash = new AshSystem();
    this.flames = new FlameSystem();
    this.ground = new GroundFX();
    this.decals = new DecalSystem();
    this.beams = new BeamSystem();
    this.debrisSys = new DebrisSystem();
    this.numbers = new DamageNumbers();
    this.mist = new MistSystem();
    this.bolts = new BoltSystem();
    this.slashes = new SlashSystem();
    this.shocks = new ShockSystem();
    this.patches = new PatchSystem();
    this.flashes = new LightFlashSystem();
    this.screen = new ScreenFX();
    this.status = new StatusFX();
    this.sprites = new SpriteSystem();
    for (const s of [this.particles, this.beams, this.bolts, this.slashes, this.shocks, this.patches, this.status]) s.fx = this;
    this.tints = STATUS_TINTS;
    this.elementColors = ELEMENT_HEX;
  }

  init() {
    const p = G.quality.preset;
    this.particles.init(p.particles);
    this.ash.init(p.ash);
    this.flames.init();
    this.ground.init();
    this.decals.init();
    this.beams.init();
    this.debrisSys.init();
    this.numbers.init();
    this.mist.init(p.mist);
    this.bolts.init();
    this.slashes.init();
    this.shocks.init();
    this.patches.init();
    this.flashes.init();
    this.screen.init();
    this.status.init();
    this.sprites.init();
    G.events.on('quality:changed', ({ preset }) => {
      this.particles.setBudget(preset.particles);
      this.ash.setBudget(preset.ash);
      this.mist.setBudget(preset.mist);
    });
    this._installDebug();
    if (G.params && G.params.get('fxgallery') === '1') {
      import('./gallery.js').then((m) => m.installGallery(this)).catch((e) => console.error('[fx] gallery failed', e));
    }
  }

  update(dt, realDt) {
    syncFxUniforms(realDt);
    this.emitters.update(dt);
    this.particles.update(dt);
    this.ash.update(dt, realDt);
    this.ground.update(dt);
    this.decals.update(dt);
    this.debrisSys.update(dt);
    this.numbers.update(dt);
    this.mist.update(dt, realDt);
    this.bolts.update(dt, realDt);
    this.slashes.update(dt);
    this.shocks.update(dt);
    this.patches.update(dt);
    this.beams.update(dt, realDt);
    this.flashes.update(dt, realDt);
    this.status.update(dt, realDt);
    this.screen.update(realDt);
    this.sprites.flush();
  }

  burst(preset, x, y, z, opts) { return this.particles.burst(preset, x, y, z, opts); }
  telegraph(shape, opts) { return this.ground.telegraph(shape, opts); }
  decal(kind, x, z, opts) { return this.decals.decal(kind, x, z, opts); }
  damageNumber(x, y, z, value, opts) { return this.numbers.spawn(x, y, z, value, opts); }
  beam(x, z, color, opts) { return this.beams.beam(x, z, color, opts); }
  ring(x, z, color, radius, dur, opts) { return this.ground.ring(x, z, color, radius, dur, opts); }
  debris(kind, x, y, z, impulse) { return this.debrisSys.spawn(kind, x, y, z, impulse); }

  /** Emit `preset` particles evenly along a segment. opts: {spacing (m), count (per sample), scale, speed, light}. */
  trail(preset, x1, y1, z1, x2, y2, z2, opts = {}) {
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const n = Math.max(1, Math.ceil(len / (opts.spacing ?? 0.4)));
    const o = this._trailOpts || (this._trailOpts = {});
    o.count = opts.count ?? 2; o.scale = opts.scale; o.speed = opts.speed ?? 0.5; o.color = opts.color;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      o.light = i === n ? opts.light : false;
      this.particles.burst(preset, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z1 + (z2 - z1) * t, o);
    }
  }

  /** Hit flash on an actor: model.flash(color, dur) when the model supports it; also sets actor.flashT. */
  flash(actor, opts = {}) {
    if (!actor) return;
    const dur = opts.dur ?? 0.12;
    actor.flashT = dur;
    if (actor.model && typeof actor.model.flash === 'function') actor.model.flash(opts.color ?? 0xffffff, dur);
  }

  flame(x, y, z, opts) { return this.flames.add(x, y, z, opts); }

  /** Per-area ambient particles: {ash: {density, color, opacity, wind, fall, size, emberDensity}, mist: {...}} */
  setAmbient({ ash, mist } = {}) {
    if (ash) this.ash.set(ash);
    if (mist) this.mist.set(mist);
  }

  /** Register an extra burst preset (FX specialists / content). */
  definePreset(name, def) { this.particles.definePreset(name, def); }

  // ------------------------------------------------------------------ pass 2 additions
  /**
   * Register an instanced debris kind (monster rig part, destructible fragment). The geometry/material are shared
   * (never disposed by FX). opts: {scale, cap (max live chunks, 64), bounce, friction, life [a,b], sink, crumble,
   * castShadow, color, spin}. Spawn with debris(id, x, y, z, {vx, vy, vz, quat, scale, color, spin, life}) or
   * debrisFrom(id, mesh, {...}). Its shaders are compiled in the background right away.
   */
  registerDebrisKind(id, geometry, material, opts = {}) {
    const fresh = !this.debrisSys.kinds.has(id);
    const k = this.debrisSys.register(id, geometry, material, opts);
    if (fresh && G.renderer && G.camera) {
      try {
        const p = G.renderer.compileAsync ? G.renderer.compileAsync(k.mesh, G.camera, G.scene) : null;
        if (p && p.catch) p.catch(() => {});
      } catch (e) { /* optimisation only */ }
    }
    return k;
  }

  debrisFrom(kind, src, opts) { return this.debrisSys.spawnFrom(kind, src, opts); }

  bolt(x1, y1, z1, x2, y2, z2, opts) { return this.bolts.bolt(x1, y1, z1, x2, y2, z2, opts); }

  slash(x, z, rot, opts) { return this.slashes.slash(x, z, rot, opts); }

  shockwave(x, z, opts) { return this.shocks.shockwave(x, z, opts); }

  groundPatch(kind, x, z, r, dur, opts) { return this.patches.add(kind, x, z, r, dur, opts); }

  lightFlash(x, y, z, color = 0xffffff, intensity = 30, distance = 8, dur = 0.25) { return this.flashes.flash(x, y, z, color, intensity, distance, dur); }

  screenFlash(color = '#ffffff', alpha = 0.35, dur = 0.25, opts = null) { this.screen.flash(color, alpha, dur, opts); }

  /** Low-health vignette strength 0..1 (0 = off); null = automatic from G.player.hp / maxHp (default). */
  lowHealth(k) { this.screen.lowHealth(k); }

  statusFx(actor, key, on = true) { return this.status.set(actor, key, on); }

  /** Tint (hex) for a status key — renderers can use it for instanceColor tints of affected actors. */
  statusTint(key) { return STATUS_TINTS[key] ?? 0xffffff; }

  emitter(preset, x, y, z, opts) { return this.emitters.add(preset, x, y, z, opts); }

  column(x, z, opts) { return this.beams.column(x, z, opts); }

  /**
   * Compile every FX shader ahead of time (and the shadow-depth variants of the debris kinds) so the first use of an
   * effect in combat never stalls a frame. One of everything is created hidden (zero alpha / below the ground), the
   * scene is compiled and rendered once, then everything is released back to the pools.
   */
  async warmup() {
    const r = G.renderer, cam = G.camera;
    if (!r || !cam || this._warm) return;
    this._warm = true;
    const f = G.cam ? G.cam.focus : { x: 0, z: 0 };
    const x = f.x, z = f.z;
    const teles = ['circle', 'cone', 'line', 'ring', 'rect'].map((s, i) => this.ground.telegraph(s, { x, z, r: 1, length: 2, width: 1, gold: i % 2 === 1 }));
    this.ground.ring(x, z, 0x000000, 0.5, 0.02, { intensity: 0 });
    this.beams.prewarm(6);
    this.shocks.prewarm(4);
    const beams = ['magic', 'rare', 'legendary', 'unique', null].map((rr) => this.beams.beam(x, z, 0x000000, { rarity: rr || undefined, intensity: 0, light: false, particles: false }));
    beams.push(this.beams.column(x, z, { intensity: 0, dur: 0.05 }));
    this.shocks.shockwave(x, z, { radius: 0.1, intensity: 0, dust: false, light: false, dur: 0.05 });
    this.slashes.slash(x, z, 0, { intensity: 0, dur: 0.05, sparks: false, light: false });
    const bolt = this.bolts.bolt(x, -6, z, x, -5, z, { light: false, sparks: false, intensity: 0, dur: 0.05 });
    const patches = ['fire', 'frost', 'poison', 'water', 'lava'].map((k) => this.patches.add(k, x, z, 0.05, 0.05, { light: false, particles: false, intensity: 0 }));
    this.decals.decal('blood', x, z, { alpha: 0, life: 0.05 });
    // particles: one invisible particle per pool and shape
    this.particles.burst('ember', x, -6, z, { count: 1, alpha: 0, light: false });
    this.particles.burst('dust', x, -6, z, { count: 1, alpha: 0 });
    // debris: one resting chunk per kind under the ground (kinds are visible only while they have chunks)
    for (const K of this.debrisSys.list) {
      this.debrisSys.spawn(K.id, x, -20, z, { count: 1, vx: 0, vy: 0, vz: 0 });
      for (let i = 0; i < K.count; i++) { K.rest[i] = 1; K.py[i] = -20; }
      this.debrisSys._write(K);
    }
    // frozen crust + a sprite
    const cm = this.status.crust;
    cm.count = 1; cm.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, -20, z)); cm.instanceMatrix.needsUpdate = true;
    this.sprites.push(x, -6, z, 0.1, 0, 0, 0, 0, 0, 0, 0);
    this.sprites.flush();
    this.slashes.update(0); this.patches.update(0); this.bolts.update(0, 0.016); this.particles.update(0);
    try {
      if (r.compileAsync) await r.compileAsync(G.scene, cam); else r.compile(G.scene, cam);
      // one real render compiles the shadow-depth / distance variants (debris casts shadows) and uploads buffers and
      // atlas textures (the loop's own frames during the await already flushed the sprite queue: queue one again)
      this.sprites.push(x, -6, z, 0.1, 0, 0, 0, 0, 0, 0, 0);
      this.sprites.flush();
      if (G.post) G.post.render(0); else r.render(G.scene, cam);
    } catch (e) { /* warm-up is an optimisation only */ }
    for (const t of teles) { t.remove(); }
    this.ground.update(1);
    for (const b of beams) b.remove();
    if (bolt) bolt.remove();
    for (const p of patches) if (p) p.remove();
    this.debrisSys.clear();
    cm.count = 0;
    this.particles.clear();
    this.patches.clear();
    this.slashes.clear();
    this.shocks.clear();
  }

  /** Clear transient effects (area change). Flames belong to area props and are cleared too. */
  clear() {
    this.particles.clear();
    this.emitters.clear();
    this.ground.clear();
    this.decals.clear();
    this.beams.clear();
    this.debrisSys.clear();
    this.numbers.clear();
    this.flames.clear();
    this.bolts.clear();
    this.slashes.clear();
    this.shocks.clear();
    this.patches.clear();
    this.flashes.clear();
    this.status.clear();
    this.screen.clear();
    this.patches.flamesUsed = 0;
  }

  info() {
    return {
      particles: this.particles.live, debris: this.debrisSys.total, flames: this.flames.high, beams: this.beams.live.length,
      decals: this.decals.count, telegraphs: this.ground.liveTelegraphs, bolts: this.bolts.live, patches: this.patches.live,
      status: this.status.live, numbers: this.numbers.live, flashes: this.flashes.live, emitters: this.emitters.live,
      budget: fxBudget(),
    };
  }

  /** Debug hooks (ARCHITECTURE §17): G.debug.fxInfo(), G.debug.fxStress(opts), dev panel "FX pass 2" section. */
  _installDebug() {
    const d = G.debug;
    d.fxInfo = () => this.info();
    d.fxStress = (o = {}) => this.stress(o);
    G.events.on('game:ready', () => {
      if (!G.dev || !G.dev.addSection) return;
      const s = G.dev.addSection('FX pass 2');
      const at = () => (G.player ? G.player.pos : { x: 0, z: 0 });
      const add = (label, fn) => G.dev.addButton(s, label, fn);
      add('Heavy slash', () => this.slash(at().x, at().z, G.player.rot, { heavy: true }));
      add('Bolt', () => this.bolt(at().x, 6, at().z, at().x + 3, 0.1, at().z + 2, { branches: 3, dur: 0.35 }));
      add('Shockwave', () => this.shockwave(at().x, at().z, { radius: 5, decal: 'slam', debris: 6 }));
      add('Fire patch', () => this.groundPatch('fire', at().x + 3, at().z, 2, 6));
      add('Frost patch', () => this.groundPatch('frost', at().x - 3, at().z, 2, 6));
      add('Poison patch', () => this.groundPatch('poison', at().x, at().z + 3, 2, 6));
      add('Lava patch', () => this.groundPatch('lava', at().x, at().z - 3, 2, 6));
      add('Rarity beams', () => { const p = at(); ['magic', 'rare', 'legendary', 'unique'].forEach((r, i) => { const b = this.beam(p.x - 3 + i * 2, p.z + 3, null, { rarity: r }); setTimeout(() => b.remove(), 6000); }); });
      add('Status: all', () => { const p = G.player; ['burn', 'shock', 'stun'].forEach((k) => this.statusFx(p, k, true)); setTimeout(() => ['burn', 'shock', 'stun'].forEach((k) => this.statusFx(p, k, false)), 3000); });
      add('Screen flash', () => this.screenFlash('#ffffff', 0.5, 0.3));
      add('Low health 2 s', () => { this.lowHealth(1); setTimeout(() => this.lowHealth(null), 2000); });
      add('Stress test', () => this.stress());
    });
  }

  /**
   * Stress test around (x, z) (default: player): `particles` live particles, `debris` chunks, `decals`, `lights`
   * flashing lights (re-triggered for `dur` s). Returns the live counts after spawning.
   */
  stress({ x, z, particles = 2000, debris = 60, decals = 40, lights = 20, dur = 4 } = {}) {
    const p = G.player ? G.player.pos : { x: 0, z: 0 };
    x = x ?? p.x; z = z ?? p.z;
    const presets = ['fire', 'sparks', 'smoke', 'frost', 'poison', 'shadow', 'heal', 'ember', 'dust', 'blood'];
    for (let i = 0; i < decals; i++) {
      const a = (i / decals) * Math.PI * 2, r = 2 + (i % 5) * 1.2;
      this.decal(['blood', 'scorch', 'frost', 'crack', 'poison'][i % 5], x + Math.cos(a) * r, z + Math.sin(a) * r);
    }
    const kinds = ['stone', 'wood', 'bone', 'ice', 'flesh', 'metal'];
    for (let i = 0; i < debris; i++) this.debris(kinds[i % kinds.length], x + (Math.random() - 0.5) * 8, 1.5, z + (Math.random() - 0.5) * 8, { count: 1, strength: 5 });
    const t0 = performance.now();
    const fill = () => {
      // keep the particle count near the target and the lights flashing
      let guard = 0;
      while (this.particles.live < Math.min(particles, this.particles.budget) - 20 && guard++ < 200) {
        const pr = presets[guard % presets.length];
        this.particles.burst(pr, x + (Math.random() - 0.5) * 10, 0.5 + Math.random(), z + (Math.random() - 0.5) * 10, { light: false });
      }
      for (let i = 0; i < lights; i++) {
        if (Math.random() < 0.25) {
          const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 6;
          this.lightFlash(x + Math.cos(a) * r, 1.2, z + Math.sin(a) * r, [0xff7a2a, 0x7fc4ff, 0xa8c4ff, 0x9a50ff, 0x6aff8a][i % 5], 25, 7, 0.35);
        }
      }
      if (performance.now() - t0 < dur * 1000) this._stressT = setTimeout(fill, 50);
    };
    clearTimeout(this._stressT);
    fill();
    return this.info();
  }
}
