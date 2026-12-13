// Pooled projectiles (Brief #4, #23; ARCHITECTURE §6). One InstancedMesh per visual (+ an additive glow billboard for
// glowing ones), short-lived budgeted LightPool lights for spells (they light the scene), trail particles, collision
// per step via G.spatial.querySegment, walls via G.nav, pierce, homing, splash, lobbed arcs, onHit / onExpire.
//
// G.combat.projectiles.spawn({owner, faction, pos, dir, speed, range, radius, pierce, homing, visual, hit, splash,
//   onHit(target, p), onExpire(p, reason), color, scale, y, target, targetPos, arc, ttl, light, sound, trail,
//   ignoreWalls}) → p (p.kill() removes it). Visuals: arrow fireball cinderBolt boneShard iceShard marrowLance waterBolt
//   bile crow orb.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/G.js';
import { targetFaction, dirOf } from './aoe.js';
import { LIGHTS } from './tuning.js';
import { groundY } from '../world/ground.js';

const CAP = 640;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _e = new THREE.Euler(), _c = new THREE.Color(), _up = new THREE.Vector3(0, 1, 0);
const _seg = [];

function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

/** Geometries point along +Z (flight direction), centred on the projectile. */
function buildGeometry(kind) {
  switch (kind) {
    case 'arrow': {
      const shaft = colored(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 5).rotateX(Math.PI / 2), 0x6a4a2c);
      const head = colored(new THREE.ConeGeometry(0.06, 0.16, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), 0x9a9890);
      const f1 = colored(new THREE.BoxGeometry(0.005, 0.1, 0.16).translate(0, 0, -0.36), 0xd8d0c0);
      const f2 = colored(new THREE.BoxGeometry(0.1, 0.005, 0.16).translate(0, 0, -0.36), 0xd8d0c0);
      return mergeGeometries([shaft, head, f1, f2]);
    }
    case 'boneShard': return colored(new THREE.OctahedronGeometry(0.5, 0).scale(0.12, 0.12, 0.55), 0xeee4c8);
    case 'marrowLance': {
      const spear = colored(new THREE.ConeGeometry(0.16, 1.7, 6).rotateX(Math.PI / 2), 0xf0e6cc);
      const ridge = colored(new THREE.OctahedronGeometry(0.5, 0).scale(0.22, 0.22, 0.5).translate(0, 0, -0.55), 0xcfc2a0);
      return mergeGeometries([spear, ridge]);
    }
    case 'iceShard': return colored(new THREE.OctahedronGeometry(0.5, 0).scale(0.15, 0.15, 0.75), 0xffffff);
    case 'cinderBolt': return colored(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1, 2.1), 0xffffff);
    case 'crow': {
      const body = colored(new THREE.SphereGeometry(0.13, 8, 6).scale(0.8, 0.7, 1.6), 0x141214);
      const head = colored(new THREE.SphereGeometry(0.08, 6, 5).translate(0, 0.05, 0.22), 0x1a171a);
      const beak = colored(new THREE.ConeGeometry(0.025, 0.1, 4).rotateX(Math.PI / 2).translate(0, 0.04, 0.32), 0x3a3020);
      const wl = colored(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0.45, 0.04, -0.06, 0, 0, -0.12], 3)), 0x201c20);
      const wr = colored(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0, 0, -0.12, -0.45, 0.04, -0.06], 3)), 0x201c20);
      return mergeGeometries([body, head, beak, wl, wr]);
    }
    case 'bile': return colored(new THREE.SphereGeometry(0.24, 9, 7), 0x6a8a22);
    default: return colored(new THREE.IcosahedronGeometry(0.2, 1), 0xffffff);   // fireball, waterBolt, orb
  }
}

/**
 * Visual table. glow: HDR core colour (basic material, blooms) — lit: lambert vertex colours; halo: billboard glow colour
 * + size; light: LightPool colour; trail: [preset, interval s, count]; impact: burst preset on expiry; sound: impact id.
 */
const VIS = {
  arrow: { lit: true, emissive: 0x1a120a, cap: 256, impact: 'dust', sound: null, wallSound: 'hit_wood' },
  fireball: { glow: 0xff8a2a, intensity: 4, halo: [0xff6a1a, 1.4], light: 0xff7a2a, trail: [['status_burn|fire', 0.025, 2], ['ember', 0.06, 1]], impact: 'fire', sound: 'mon_imp_fireball_impact', spin: 6 },
  cinderBolt: { glow: 0xffb04a, intensity: 4.5, halo: [0xff7a2a, 1.2], light: 0xff8a3a, trail: [['status_burn|fire', 0.02, 2], ['ember', 0.05, 1]], impact: 'fire', sound: 'skill_cinderBolt_impact' },
  boneShard: { lit: true, emissive: 0x2a2620, impact: 'bone', sound: 'skill_boneShards_impact', spin: 9 },
  iceShard: { glow: 0x9fdcff, intensity: 2.6, halo: [0x5aaaff, 0.9], light: 0x8fd0ff, trail: [['frost_sparkle|frost', 0.035, 1], ['chill_mist|', 0.09, 1]], impact: 'ice_shatter', sound: 'skill_shardstorm_impact', spin: 4 },
  marrowLance: { lit: true, emissive: 0x3a3428, halo: [0x6a6250, 1.0], trail: [['dust', 0.05, 1]], impact: 'bone', sound: 'skill_marrowLance_impact' },
  waterBolt: { glow: 0x5ad8c8, intensity: 2.8, halo: [0x2aa8a0, 1.2], light: 0x4ad0c0, trail: [['frost_sparkle|frost', 0.03, 1, 0x6ae0d0], ['chill_mist|', 0.08, 1, 0x3a9a90]], impact: 'water', sound: 'world_water_splash' },
  bile: { lit: true, emissive: 0x2a4a08, halo: [0x6a9a1a, 1.1], trail: [['poison_mist|smoke', 0.05, 1]], impact: 'poison', sound: 'boss_mother_bile', decal: 'poison' },
  crow: { lit: true, emissive: 0x0a080a, trail: [['smoke', 0.12, 1]], impact: 'shadow', sound: null, flap: true },
  orb: { glow: 0xb070ff, intensity: 3.2, halo: [0x8a40e0, 1.2], light: 0xa060ff, trail: [['weaken_wisp|shadow', 0.03, 1]], impact: 'shadow', sound: 'hit_magic' },
};

const _presetCache = new Map();
/** 'preferred|fallback' → the first burst preset the FX system has ('' = none). Trails avoid composite presets. */
function trailPreset(spec) {
  let r = _presetCache.get(spec);
  if (r !== undefined) return r;
  const have = G.fx && G.fx.particles && G.fx.particles.presets;
  if (!have) return spec.split('|').pop() || null;
  r = null;
  for (const n of spec.split('|')) if (n && have[n]) { r = n; break; }
  _presetCache.set(spec, r);
  return r;
}

export class Projectiles {
  constructor(combat) {
    this.combat = combat;
    this.pool = [];
    this.live = [];
    this.meshes = {};     // kind → {core, halo, n, hn}
    this.group = new THREE.Group();
    this.group.name = 'projectiles';
    this.stats = { spawned: 0, hits: 0, walls: 0, expired: 0 };
  }

  init() {
    G.scene.add(this.group);
    const soft = G.assets.tex('softDot');
    for (const kind of Object.keys(VIS)) {
      const v = VIS[kind];
      const cap = v.cap || 128;
      const geo = buildGeometry(kind);
      const mat = v.lit
        ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: v.emissive || 0 })
        : new THREE.MeshBasicMaterial({ vertexColors: true });
      const core = new THREE.InstancedMesh(geo, mat, cap);
      core.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      core.setColorAt(0, _c.setRGB(1, 1, 1));
      core.instanceColor.setUsage(THREE.DynamicDrawUsage);
      core.count = 0; core.frustumCulled = false; core.castShadow = false; core.name = 'proj_' + kind;
      this.group.add(core);
      let halo = null;
      if (v.halo) {
        halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
          map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff,
        }), cap);
        halo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        halo.setColorAt(0, _c.setRGB(1, 1, 1));
        halo.instanceColor.setUsage(THREE.DynamicDrawUsage);
        halo.count = 0; halo.frustumCulled = false; halo.renderOrder = 7; halo.name = 'projHalo_' + kind;
        this.group.add(halo);
      }
      this.meshes[kind] = { core, halo, cap, n: 0, hn: 0 };
    }
    for (let i = 0; i < CAP; i++) this.pool.push({ alive: false, hitSet: new Set() });
  }

  /** Compile the projectile materials ahead of their first use (no hitch on the first arrow / fireball). */
  async warmup() {
    try { if (G.renderer.compileAsync) await G.renderer.compileAsync(this.group, G.camera, G.scene); } catch (e) { /* optional */ }
  }

  get count() { return this.live.length; }

  spawn(o = {}) {
    const p = this.pool.pop();
    if (!p) return null;
    const owner = o.owner || null;
    const kind = VIS[o.visual] ? o.visual : 'orb';
    const v = VIS[kind];
    const pos = o.pos || (owner && owner.pos) || { x: 0, z: 0 };
    const py = o.y ?? (pos !== (owner && owner.pos) && pos.y > 0.2 ? pos.y : 1.1);   // Höhe über dem Boden (pos.y einer Figur ist ihr Boden)
    const d = o.targetPos && (o.arc || !o.dir) ? dirOf({ x: o.targetPos.x - pos.x, z: o.targetPos.z - pos.z }) : dirOf(o.dir);
    const side = o.faction || (owner && owner.faction) || 'enemy';
    Object.assign(p, {
      alive: true, owner, kind, side, targets: targetFaction(null, { faction: side }),
      x: pos.x, z: pos.z, y: py, x0: pos.x, z0: pos.z, y0: py,
      dx: d.x, dz: d.z, speed: o.speed ?? 14, range: o.range ?? 20, travelled: 0, radius: o.radius ?? 0.3,
      pierce: o.pierce === true ? 999 : (o.pierce | 0), homing: o.homing === true ? 4 : (+o.homing || 0), homingRange: o.homingRange ?? 10,
      target: o.target || null, hit: o.hit || null, splash: o.splash || null, onHit: o.onHit || null, onExpire: o.onExpire || null,
      color: o.color !== undefined ? new THREE.Color(o.color) : null, scale: o.scale ?? 1, t: 0, ttl: o.ttl ?? 10,
      arc: o.arc || 0, tx: o.targetPos ? o.targetPos.x : 0, tz: o.targetPos ? o.targetPos.z : 0, ty: o.targetPos?.y ?? 0.15,
      flight: 0, sound: o.sound, trail: o.trail !== false, trailT: [0, 0], ignoreWalls: !!o.ignoreWalls,
      inWall: false, light: null, spin: 0, data: o.data || null, maxHits: o.maxHits ?? 0, hitCount: 0,
    });
    p.hitSet.clear();
    if (p.arc) {
      const dist = Math.hypot(p.tx - p.x, p.tz - p.z);
      p.flight = Math.max(0.25, dist / p.speed);
      p.range = dist;
    }
    if (G.nav && !p.ignoreWalls && !G.nav.isWalkable(p.x, p.z)) p.inWall = true;
    if ((v.light || o.light) && o.light !== false && G.lights) {
      const lit = this.live.reduce((n, q) => n + (q.light ? 1 : 0), 0);
      if (lit < LIGHTS.projectiles) {
        const col = p.color ? p.color.getHex() : (v.light || 0xffffff);
        p.light = G.lights.add({ x: p.x, y: p.y + 0.3, z: p.z, color: col, intensity: kind === 'fireball' || kind === 'cinderBolt' ? 18 : 12, distance: 7, decay: 1.6, priority: 6 });
      }
    }
    p.kill = () => this._release(p, 'killed');
    this.live.push(p);
    this.stats.spawned++;
    return p;
  }

  _release(p, reason) {
    if (!p.alive) return;
    p.alive = false;
    if (p.light) { p.light.remove(); p.light = null; }
    const i = this.live.indexOf(p);
    if (i >= 0) { this.live[i] = this.live[this.live.length - 1]; this.live.pop(); }
    p.owner = null; p.target = null; p.onHit = null; p.onExpire = null; p.hit = null; p.splash = null; p.data = null;
    this.pool.push(p);
    if (reason === 'wall') this.stats.walls++; else if (reason !== 'killed') this.stats.expired++;
  }

  /** End of flight (wall, range, landing, last pierce): impact FX, splash, onExpire. */
  _expire(p, reason, target) {
    const v = VIS[p.kind];
    const fx = G.fx;
    if (fx && v.impact) {
      const big = p.kind === 'fireball' || p.kind === 'cinderBolt' || p.kind === 'bile';
      const spam = p.kind === 'cinderBolt';   // (pass 4 fix, classes) ~2.85 casts/s: lighter bursts so a pack never sits in a white glow cloud
      fx.burst(v.impact, p.x, Math.max(0.2, p.y * (reason === 'land' ? 0.3 : 1)), p.z, { count: spam ? 9 : big ? 14 : 7, scale: big ? 0.9 : 0.6, light: big && reason !== 'range' });
      if (big && reason !== 'range') fx.ring(p.x, p.z, p.kind === 'bile' ? 0x7adf3a : 0xff7a2a, (p.splash && p.splash.r) || 1.4, 0.3, { thickness: 0.35, intensity: spam ? 1.3 : 2 });
      if (v.decal && reason === 'land') fx.decal(v.decal, p.x, p.z, { size: ((p.splash && p.splash.r) || 1.4) * 1.6, life: 8 });
    }
    const snd = p.sound === false ? null : (p.sound || (reason === 'wall' ? v.wallSound || v.sound : v.sound));
    if (snd && G.audio && !(target && !p.sound && (p.kind === 'arrow' || p.kind === 'boneShard'))) G.audio.play(snd, { x: p.x, z: p.z });
    if (p.splash) {
      const s = p.splash;
      const faction = p.targets;
      const hits = this.combat.aoe(p.x, p.z, s.r ?? 2, faction, s.hit ? { source: p.owner, ...s.hit } : null, { exclude: s.excludeDirect && target ? [target] : null, source: p.owner });
      if (s.status) for (const t of hits) this.combat.status.apply(t, s.status, p.owner);
    }
    try { p.onExpire?.(p, reason, target); } catch (e) { console.error('[combat] projectile onExpire', e); }
    this._release(p, reason);
  }

  _hitTarget(p, t, ox, oz) {
    p.hitSet.add(t);
    p.hitCount++;
    this.stats.hits++;
    let res = null;
    if (p.hit) res = this.combat.damage(t, { source: p.owner, origin: { x: ox, z: oz }, ...p.hit });
    try { p.onHit?.(t, p, res); } catch (e) { console.error('[combat] projectile onHit', e); }
  }

  update(dt) {
    if (!(dt > 0)) { this._draw(0); return; }
    const nav = G.nav, sp = G.spatial;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      if (!p || !p.alive) continue;
      p.t += dt;
      if (p.t > p.ttl) { this._expire(p, 'range'); continue; }
      const ox = p.x, oz = p.z;
      // ------------------------------------------------ lobbed arc (bile, spit): no collision until it lands
      if (p.arc) {
        const u = Math.min(1, p.t / p.flight);
        p.x = p.x0 + (p.tx - p.x0) * u; p.z = p.z0 + (p.tz - p.z0) * u;
        p.y = p.y0 + (p.ty - p.y0) * u + p.arc * 4 * u * (1 - u);
        p.vy = (p.ty - p.y0) + p.arc * 4 * (1 - 2 * u);
        if (u >= 1) { p.y = p.ty; this._expire(p, 'land'); continue; }
        this._trail(p, dt);
        if (p.light) p.light.set({ x: p.x, y: p.y + 0.3, z: p.z });
        continue;
      }
      // ------------------------------------------------ homing
      if (p.homing > 0) {
        let tg = p.target && p.target.alive && !p.target.untargetable ? p.target : null;
        if (!tg && sp) tg = p.target = sp.nearest(p.x + p.dx * 2, p.z + p.dz * 2, p.homingRange, p.targets, (a) => !p.hitSet.has(a));
        if (tg) {
          const want = Math.atan2(tg.pos.x - p.x, tg.pos.z - p.z), cur = Math.atan2(p.dx, p.dz);
          let dA = want - cur;
          while (dA > Math.PI) dA -= Math.PI * 2;
          while (dA < -Math.PI) dA += Math.PI * 2;
          const step = Math.max(-p.homing * dt, Math.min(p.homing * dt, dA));
          const a = cur + step;
          p.dx = Math.sin(a); p.dz = Math.cos(a);
        }
      }
      let stepLen = p.speed * dt;
      if (p.travelled + stepLen > p.range) stepLen = Math.max(0, p.range - p.travelled);
      let nx = ox + p.dx * stepLen, nz = oz + p.dz * stepLen;
      // ------------------------------------------------ walls (sampled every 0.3 m along the step)
      let wall = false;
      if (nav && !p.ignoreWalls) {
        const n = Math.max(1, Math.ceil(stepLen / 0.3));
        for (let k = 1; k <= n; k++) {
          const sx = ox + (nx - ox) * (k / n), sz = oz + (nz - oz) * (k / n);
          const ok = nav.isWalkable(sx, sz) || (nav.flyOver !== undefined && nav.flyOver(sx, sz));
          if (p.inWall) { if (ok) p.inWall = false; continue; }
          if (!ok) { wall = true; nx = ox + (nx - ox) * ((k - 0.5) / n); nz = oz + (nz - oz) * ((k - 0.5) / n); break; }
        }
      }
      // ------------------------------------------------ actors along the step
      let stopped = false;
      if (sp) {
        const list = sp.querySegment(ox, oz, nx, nz, p.radius, p.targets, _seg);
        if (list.length) {
          if (list.length > 1) list.sort((a, b) => ((a.pos.x - ox) * p.dx + (a.pos.z - oz) * p.dz) - ((b.pos.x - ox) * p.dx + (b.pos.z - oz) * p.dz));
          for (const t of list) {
            if (p.hitSet.has(t) || !t.alive || t.invulnerable) continue;   // dodge i-frames: the projectile flies through
            if (p.owner && t === p.owner) continue;
            this._hitTarget(p, t, ox, oz);
            if (!p.alive) { stopped = true; break; }
            if (p.pierce > 0 && (!p.maxHits || p.hitCount < p.maxHits)) { p.pierce--; continue; }
            // stop at the target's surface
            const along = (t.pos.x - ox) * p.dx + (t.pos.z - oz) * p.dz - t.radius * 0.5;
            p.x = ox + p.dx * Math.max(0, along); p.z = oz + p.dz * Math.max(0, along);
            this._expire(p, 'hit', t);
            stopped = true;
            break;
          }
        }
      }
      if (stopped) continue;
      p.x = nx; p.z = nz;
      p.travelled += Math.hypot(nx - ox, nz - oz);
      if (wall) { this._expire(p, 'wall'); continue; }
      if (p.travelled >= p.range - 1e-4) { this._expire(p, 'range'); continue; }
      this._trail(p, dt);
      if (p.light) p.light.set({ x: p.x, y: p.y + 0.3, z: p.z });
    }
    this._draw(dt);
  }

  _trail(p, dt) {
    const v = VIS[p.kind];
    if (!p.trail || !v.trail || !G.fx) return;
    for (let k = 0; k < v.trail.length; k++) {
      const [spec, every, count, tint] = v.trail[k];
      const preset = trailPreset(spec);
      if (!preset) continue;
      p.trailT[k] = (p.trailT[k] || 0) - dt;
      if (p.trailT[k] > 0) continue;
      p.trailT[k] += every;
      const color = p.color && preset !== 'ember' ? p.color.getHex() : tint;
      G.fx.burst(preset, p.x - p.dx * 0.15, p.y, p.z - p.dz * 0.15, { count, scale: 0.55 * p.scale, speed: 0.3, light: false, color });
    }
  }

  _draw(dt) {
    for (const k in this.meshes) { this.meshes[k].n = 0; this.meshes[k].hn = 0; }
    const camQ = G.camera ? G.camera.quaternion : _q;
    for (const p of this.live) {
      const M = this.meshes[p.kind];
      if (!M || M.n >= M.cap) continue;
      const v = VIS[p.kind];
      p.spin += (v.spin || 0) * dt;
      const yaw = Math.atan2(p.dx, p.dz);
      const pitch = p.arc ? -Math.atan2(p.vy || 0, Math.max(0.5, p.range)) : 0;
      _e.set(pitch, yaw, p.spin, 'YXZ');
      _q.setFromEuler(_e);
      _p.set(p.x, p.y + groundY(p.x, p.z), p.z);
      const flap = v.flap ? 0.55 + 0.45 * Math.abs(Math.sin(p.t * 16)) : 1;
      _s.set(p.scale * flap, p.scale, p.scale);
      _m.compose(_p, _q, _s);
      M.core.setMatrixAt(M.n, _m);
      if (v.glow) _c.set(p.color || v.glow).multiplyScalar(v.intensity || 3);
      else if (p.color) _c.copy(p.color); else _c.setRGB(1, 1, 1);
      M.core.setColorAt(M.n, _c);
      M.n++;
      if (M.halo) {
        const pulse = 1 + 0.12 * Math.sin(p.t * 22 + p.x);
        _s.setScalar(v.halo[1] * p.scale * pulse);
        _m.compose(_p, camQ, _s);
        M.halo.setMatrixAt(M.hn, _m);
        _c.set(p.color || v.halo[0]).multiplyScalar(0.9);
        M.halo.setColorAt(M.hn, _c);
        M.hn++;
      }
    }
    for (const k in this.meshes) {
      const M = this.meshes[k];
      M.core.count = M.n;
      if (M.n) { M.core.instanceMatrix.needsUpdate = true; M.core.instanceColor.needsUpdate = true; }
      if (M.halo) {
        M.halo.count = M.hn;
        if (M.hn) { M.halo.instanceMatrix.needsUpdate = true; M.halo.instanceColor.needsUpdate = true; }
      }
    }
  }

  /** Remove every projectile (area change / respawn); optional filter(p). */
  clear(filter) {
    for (const p of this.live.slice()) if (!filter || filter(p)) this._release(p, 'killed');
    this._draw(0);
  }
}
