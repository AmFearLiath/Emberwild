// Player actor (ARCHITECTURE §5, §8): click-to-move with A*, hold LMB to follow the cursor, optional
// camera-relative WASD, nav-grid collision with wall sliding, dodge roll with i-frames, smooth turning,
// footstep cadence, carried warm light.
//
// Extension points for later passes:
//   player.addClickHandler(fn, priority)  fn({x, z, button, held}) → true consumes the click (attack, pick up…)
//   player.lockMovement(seconds)          e.g. during attack wind-ups
//   player.stats                          replaced by game/stats.js later
import * as THREE from 'three';
import { keyboardMovement } from '../engine/camera/viewCamera.js';
import { G } from '../core/G.js';
import { PlayerModel, visualOpts } from './playerModel.js';
import { createHeroRing } from './heroMarker.js';
import { HeroXray } from '../render/heroXray.js';
import { groundY } from '../world/ground.js';

const TURN_SPEED = 16;          // rad/s
const ACCEL = 28;               // m/s² toward desired velocity
const BRAKE = 30;               // 1/s exponential braking when there is no movement intent
const ROLL = { dur: 0.45, iframes: 0.35, cooldown: 0.8, dist: 5.4 };
const STRIDE = 1.55;            // metres per footstep at run speed
const REPATH_HELD = 0.28;       // s between A* repaths while LMB is held
const PATH_MARGIN = 0.15;       // plan paths with extra clearance so smoothed segments never graze walls
const _dir = { x: 0, z: 0 };
const _f = { x: 0, z: 0 }, _r = { x: 0, z: 0 };
const _slide = { x: 0, z: 0, blocked: false };

function angleDelta(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

export class Player {
  constructor() {
    this.id = 'player';
    this.kind = 'player';
    this.faction = 'hero';
    this.type = 'hero';
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.rot = Math.PI;
    this.radius = 0.45;
    this.height = 1.8;
    this.mass = 1;
    this.level = 1;
    this.maxHp = 100; this.hp = 100;
    this.alive = true;
    this.armor = 0;
    this.resist = { physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 0 };
    this.status = null;
    this.elite = null;
    this.untargetable = false;
    this.invulnerable = false;
    this.god = false;
    this.cls = 'ironclad';
    this.name = 'Wanderer';
    this.stats = { moveSpeed: 6.2 };
    this.path = [];
    this.dest = null;
    this.moveDir = { x: 0, z: 0 };
    this.speed = 0;
    this.roll = { t: -1, cd: 0, dirX: 0, dirZ: 1 };
    this.movementLock = 0;
    this.clickHandlers = [];
    this.model = null;
    this.group = new THREE.Group();
    this.group.name = 'player';
    this.light = null;
    this._repathT = 0;
    this._heldT = 0;
    this._stepAcc = 0;
    this._stuckT = 0;
    this._lastClickMarker = 0;
    this.attackHold = false;     // skills: LMB is held in attack mode (no hold-to-walk toward the cursor)
    this.speedMul = 1;           // skills: movement multiplier (Iron Cyclone)
    this.distanceMoved = 0;      // total metres (tests / stats)
    this.rolls = 0;
  }

  init() {
    G.scene.add(this.group);
    this.group.visible = false;
    // ground ring + facing tick under the hero: readable inside a crowd (heroMarker.js)
    this.ring = createHeroRing();
    this.group.add(this.ring);
    // silhouette through monsters / props that hide the hero (render/heroXray.js)
    this.xray = new HeroXray(this);
    // carried light (Brief #23): a readable warm pool ~5 m around the hero, not just a tint
    this.light = G.lights.add({ follow: this, offsetY: 4.0, color: 0xffb877, intensity: 36, distance: 16, decay: 1.35, flicker: 0.05, castShadow: true, priority: 100 });
    this.light.src.persistent = true;
    this.light.set({ enabled: false });
    G.spatial.add(this);
    // visible equipment (Brief #35): mirror equip/unequip events of the inventory on the model
    G.events.on('item:equipped', ({ slot, item } = {}) => { this.model?.setEquipment(slot, item?.visual?.model || null, visualOpts(item)); });
    G.events.on('item:unequipped', ({ slot } = {}) => { this.model?.setEquipment(slot, null); });
    G.save.addWriter((c) => {
      if (!G.world.current || G.state === 'menu') return;
      c.level = this.level;
      c.location = { area: G.world.id, level: G.world.current.level, x: +this.pos.x.toFixed(2), z: +this.pos.z.toFixed(2) };
    });
  }

  /**
   * Swap the class model (GLB if present, else procedural). opts.equipment ({slot: item}, e.g. the save
   * character's) is shown on the model; without it the class starter gear is shown.
   */
  async setClass(cls, name, opts = {}) {
    this.cls = cls;
    if (name) this.name = name;
    // latest call wins: quick class-card clicks start overlapping loads, and a superseded model must neither be
    // attached (two heroes) nor left undisposed (leaked skeleton textures / materials)
    const token = (this._classToken = (this._classToken || 0) + 1);
    if (this.model) { this.model.dispose(); this.model = null; }
    const m = new PlayerModel(cls);
    await m.load();
    if (opts.equipment) await m.applyEquipment(opts.equipment);
    if (token !== this._classToken) { m.dispose(); return this.model; }
    this.model = m;
    this.group.add(m.root);
    return m;
  }

  /** Show / hide the hero (title screen hides it). */
  setActive(on) {
    this.group.visible = on;
    this.light.set({ enabled: on });
    this.alive = on;
  }

  placeAt(x, z, rot = this.rot) {
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.rot = rot;
    this.path = []; this.dest = null;
    this.roll.t = -1;
    this.invulnerable = false;
    this._syncVisual();
  }

  /** Register a click interceptor (higher priority first). Return true to consume the click. */
  addClickHandler(fn, priority = 0) {
    this.clickHandlers.push({ fn, priority });
    this.clickHandlers.sort((a, b) => b.priority - a.priority);
    return () => { this.clickHandlers = this.clickHandlers.filter((h) => h.fn !== fn); };
  }

  lockMovement(s) { this.movementLock = Math.max(this.movementLock, s); }

  /** Order a move to a world point (A*). Returns true if a path was found. */
  moveTo(x, z) {
    const nav = G.nav;
    if (!nav) return false;
    const path = nav.findPath(this.pos.x, this.pos.z, x, z, { radius: this.radius + PATH_MARGIN });
    if (!path || !path.length) { this.path = []; this.dest = null; return false; }
    this.path = path;
    this.dest = path[path.length - 1];
    return true;
  }

  stop() { this.path = []; this.dest = null; }

  get rolling() { return this.roll.t >= 0; }

  /** Start a dodge roll toward (dx, dz) (normalised inside). */
  dodge(dx, dz) {
    if (this.rolling || this.roll.cd > 0 || !this.alive) return false;
    const l = Math.hypot(dx, dz);
    if (l < 1e-4) { dx = Math.sin(this.rot); dz = Math.cos(this.rot); } else { dx /= l; dz /= l; }
    this.roll.t = 0; this.roll.cd = ROLL.cooldown; this.roll.dirX = dx; this.roll.dirZ = dz;
    this.rot = Math.atan2(dx, dz);
    this.path = []; this.dest = null;
    this.invulnerable = true;
    this.rolls++;
    // stretch the Roll clip to exactly the roll duration (GLB clip 0.45 s); when mounted, perform a gallop dash instead of a somersault
    if (this.model && !G.animals?.activeMount) {
      this.model.play('Roll', { once: true, fade: 0.06, speed: this.model.clipDuration('Roll') / ROLL.dur });
    }
    G.audio.play('dodge_roll', { x: this.pos.x, z: this.pos.z });
    G.fx.burst('dust', this.pos.x, 0.15, this.pos.z, { count: 10, dir: { x: -dx, y: 0.2, z: -dz } });
    G.events.emit('player:dodge', { dirX: dx, dirZ: dz });
    return true;
  }

  update(dt) {
    if (!this.group.visible) return;
    if (this.ring) this.ring.visible = this.alive && G.state !== 'menu' && !(G.ui && G.ui.photo && G.ui.photo.active);

    // Build Mode: completely freeze hero character movement and input
    // The camera and inputs are 100% dedicated to map navigation and construction
    if (G.buildMode?.active) {
      this.path = [];
      this.dest = null;
      this.vel.set(0, 0, 0);
      this.speed = 0;
      if (this.anim?.clip !== 'Idle') this.anim?.play?.('Idle', 0.2);
      this._syncVisual();
      if (this.model) {
        this.model.setLocomotion(0);
        this.model.update(dt);
      }
      return;
    }

    const input = G.input;
    const nav = G.nav;
    const playing = G.state === 'playing' && this.alive;
    this.roll.cd = Math.max(0, this.roll.cd - dt);
    this.movementLock = Math.max(0, this.movementLock - dt);

    // ------------------------------------------------------------- intent
    let wantX = 0, wantZ = 0, wasdActive = false;
    const wasdMode = keyboardMovement();
    if (playing && !this.rolling) {
      if (wasdMode) {
        let fwd = 0, right = 0;
        if (input.down('moveUp')) fwd += 1;
        if (input.down('moveDown')) fwd -= 1;
        if (input.down('moveRight')) right += 1;
        if (input.down('moveLeft')) right -= 1;
        if (fwd || right) {
          G.cam.forward2D(_f); G.cam.right2D(_r);
          wantX = _f.x * fwd + _r.x * right; wantZ = _f.z * fwd + _r.z * right;
          const l = Math.hypot(wantX, wantZ); wantX /= l; wantZ /= l;
          wasdActive = true;
          this.path = []; this.dest = null;
        }
      }
      const forceStand = input.down('forceStand');
      if (input.groundValid) {
        const gx = input.ground.x, gz = input.ground.z;
        if (wasdMode) {
          // Full WASD Mode: Point-To-Go ground movement is completely disabled.
          // Interactable clickHandlers (Loot pickup, NPC dialogue, chests, portals) still process
          if (input.pressed('slot1')) {
            for (const h of this.clickHandlers) {
              if (h.fn({ x: gx, z: gz, button: 0, held: false })) break;
            }
          }
        } else if (!forceStand) {
          // Classic Point-To-Go (when WASD is disabled)
          if (input.pressed('slot1')) {
            let consumed = false;
            for (const h of this.clickHandlers) { if (h.fn({ x: gx, z: gz, button: 0, held: false })) { consumed = true; break; } }
            if (!consumed && !wasdActive) {
              this.moveTo(gx, gz);
              this._heldT = 0;
              this._repathT = REPATH_HELD;
              G.fx.ring(gx, gz, 0xffb060, 0.9, 0.35, { startRadius: 0.2, thickness: 0.35, intensity: 2 });
              G.fx.burst('click', gx, 0.08, gz);
            }
          } else if (input.down('slot1') && !wasdActive && !this.attackHold) {
            // hold LMB: keep walking toward the cursor
            this._heldT += dt; this._repathT += dt;
            const dx = gx - this.pos.x, dz = gz - this.pos.z;
            if (Math.hypot(dx, dz) < 0.6) { this.path = []; this.dest = null; }
            else if (this._heldT > 0.1) {
              if (nav && nav.lineClear(this.pos.x, this.pos.z, gx, gz, this.radius + PATH_MARGIN)) { this.path = [{ x: gx, z: gz }]; this.dest = this.path[0]; }
              else if (this._repathT >= REPATH_HELD) { this._repathT = 0; this.moveTo(gx, gz); }
            }
          }
        }
      }
      if (input.pressed('dodge') && !G.ui?.popupOpen?.() && !G.ui?.isOpen?.('dialogue')) {
        let dx, dz;
        if (wasdActive) { dx = wantX; dz = wantZ; }
        else if (this.path.length) { dx = this.path[0].x - this.pos.x; dz = this.path[0].z - this.pos.z; }
        else if (input.groundValid) { dx = input.ground.x - this.pos.x; dz = input.ground.z - this.pos.z; }
        else { dx = Math.sin(this.rot); dz = Math.cos(this.rot); }
        this.dodge(dx, dz);
      }
    }
    // leaving 'playing' for good (death, cinematic, loading, menu) drops the order; a pause or photo mode only
    // freezes it (gameplay dt is 0 there), so the hero finishes the ordered walk after Resume
    const frozen = G.state === 'paused' || G.state === 'photo';
    if (!playing && !this.rolling && !(frozen && this.alive)) { this.path = []; this.dest = null; }

    // ------------------------------------------------------------- movement
    let vx = 0, vz = 0;
    const moveSpeed = this.stats.moveSpeed * (this.surefooted ? Math.max(1, this.speedMul ?? 1) : this.speedMul ?? 1) * (this.mountMul || 1);   // mountMul, mountAccel, surefooted, unstoppable: entities/animals/powers.js
    if (this.rolling) {
      this.roll.t += dt;
      const u = Math.min(1, this.roll.t / ROLL.dur);
      const sp = (1.5 * ROLL.dist / ROLL.dur) * (1 - u * u);
      vx = this.roll.dirX * sp; vz = this.roll.dirZ * sp;
      this.invulnerable = this.god || this.roll.t < ROLL.iframes;
      if (this.roll.t >= ROLL.dur) { this.roll.t = -1; this.invulnerable = this.god; }
      this.vel.set(vx, 0, vz);
    } else {
      if (!wasdActive && this.path.length && this.movementLock <= 0) {
        // follow path
        let tgt = this.path[0];
        let dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
        while (d < 0.25 && this.path.length > 1) { this.path.shift(); tgt = this.path[0]; dx = tgt.x - this.pos.x; dz = tgt.z - this.pos.z; d = Math.hypot(dx, dz); }
        if (this.path.length === 1 && d < Math.max(0.08, moveSpeed * dt)) {
          // arrive exactly
          if (nav) { nav.slide(this.pos.x, this.pos.z, dx, dz, this.radius, _slide); this.pos.x = _slide.x; this.pos.z = _slide.z; }
          this.path = []; this.dest = null; this.vel.set(0, 0, 0);
        } else if (d > 1e-4) { wantX = dx / d; wantZ = dz / d; }
      }
      if (this.movementLock > 0) { wantX = 0; wantZ = 0; }
      const tx = wantX * moveSpeed, tz = wantZ * moveSpeed;
      if (wantX || wantZ) {
        const a = Math.min(1, ACCEL * (this.mountAccel || 1) * dt / Math.max(0.001, moveSpeed));
        this.vel.x += (tx - this.vel.x) * a;
        this.vel.z += (tz - this.vel.z) * a;
      } else {
        // releasing the keys (or an attack locking movement) stops the hero almost at once: a 0.7 m exponential slide
        // read as slippery; this brakes in ~0.25 m (half a body width)
        const f = Math.exp(-BRAKE * dt);
        this.vel.x *= f; this.vel.z *= f;
        if (Math.hypot(this.vel.x, this.vel.z) < 0.6) this.vel.set(0, 0, 0);
      }
      vx = this.vel.x; vz = this.vel.z;
    }
    if (dt > 0 && (vx || vz)) {
      const ox = this.pos.x, oz = this.pos.z;
      if (nav) {
        nav.slide(ox, oz, vx * dt, vz * dt, this.radius, _slide);
        this.pos.x = _slide.x; this.pos.z = _slide.z;
        if (_slide.blocked && !this.rolling && this.path.length && Math.hypot(this.pos.x - ox, this.pos.z - oz) < 0.2 * moveSpeed * dt) {
          // stuck on a corner: repath once, give up if it keeps happening
          this._stuckT += dt;
          if (this._stuckT > 0.6) { this.stop(); this._stuckT = 0; }
          else if (this.dest && this._stuckT > dt * 1.5 && this._stuckT < dt * 2.5) this.moveTo(this.dest.x, this.dest.z);
        } else this._stuckT = 0;
      } else { this.pos.x += vx * dt; this.pos.z += vz * dt; }
      const moved = Math.hypot(this.pos.x - ox, this.pos.z - oz);
      this.distanceMoved += moved;
      this.speed = dt > 0 ? moved / dt : 0;
      // footsteps (mounted hoofbeats are handled by Animal._updateMounted)
      if (!this.rolling && !G.animals?.activeMount && this.speed > 1) {
        this._stepAcc += moved;
        if (this._stepAcc >= STRIDE) {
          this._stepAcc -= STRIDE;
          const surf = G.world.surfaceAt(this.pos.x, this.pos.z);
          G.audio.footstep(surf);
          if (surf === 'ash' || surf === 'dirt') G.fx.burst('dust', this.pos.x, 0.05, this.pos.z, { count: 2, scale: 0.45, speed: 0.4 });
        }
      }
    } else if (dt > 0) this.speed = 0;

    // ------------------------------------------------------------- facing
    if (dt > 0) {
      let face = null;
      if (this.rolling) face = Math.atan2(this.roll.dirX, this.roll.dirZ);
      else if (this.speed > 0.3) face = Math.atan2(this.vel.x, this.vel.z);
      if (face !== null) {
        const d = angleDelta(this.rot, face);
        const step = TURN_SPEED * dt;
        this.rot += Math.abs(d) <= step ? d : Math.sign(d) * step;
      }
    }
    this._syncVisual();
    if (this.model && !this.model.staged) {   // staged: das Modell steht gerade auf der Bühne der Heldenansicht
      const mount = G.animals?.activeMount || null;
      this.model.setLocomotion((this.rolling || mount) ? 0 : this.speed);
      this.model.update(dt);
      this.model.applyMountPose(mount);
    }
    const st = G.state;
    if (!this.model?.staged) this.xray?.update(G.time.realDt || dt, this.alive && (st === 'playing' || st === 'paused') && !(G.ui && G.ui.photo && G.ui.photo.active) && (!G.cam || G.cam.mode === 'follow'));
  }

  _syncVisual() {
    // Bodenhöhe: auf Rampen sofort, an Kanten (Sprung, Stoß) weich nachgeführt
    const gy = groundY(this.pos.x, this.pos.z), d = gy - this.pos.y;
    this.pos.y = Math.abs(d) < 0.3 || Math.abs(d) > 6 ? gy : this.pos.y + d * 0.22;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.rot;
  }

  /** Face a world point immediately (skills). */
  faceTo(x, z) { this.rot = Math.atan2(x - this.pos.x, z - this.pos.z); this._syncVisual(); }

  setGod(on) { this.god = !!on; this.invulnerable = this.god || this.rolling; }

  setLevel(n) {
    const lv = Math.max(1, Math.min(30, Math.round(n)));
    const up = lv > this.level;
    this.level = lv;
    if (G.character) G.character.level = lv;
    if (up) G.events.emit('player:levelup', { level: lv });
  }

  serialize() { return { x: this.pos.x, z: this.pos.z, rot: this.rot, level: this.level }; }
}
