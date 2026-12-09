// CameraRig: isometric follow with smoothing + cursor look-ahead, wheel zoom, trauma shake,
// punch, eased cinematic keyframes / splines, free-fly photo camera (ARCHITECTURE §3, §13).
import * as THREE from 'three';
import { G } from '../core/G.js';

const DEG = Math.PI / 180;
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

export const EASE = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
};

// cheap smooth 1D noise for shake
function noise1(t, seed) {
  return Math.sin(t * 1.7 + seed) * 0.5 + Math.sin(t * 3.1 + seed * 2.3) * 0.3 + Math.sin(t * 7.3 + seed * 0.7) * 0.2;
}

const toVec = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 45 * DEG;
    this.pitch = 52 * DEG;
    this.fov = 30;
    this.zoomMin = 16; this.zoomMax = 28;
    this.distance = 22; this.zoomTarget = 22;
    this.target = new THREE.Vector3();     // smoothed follow point (ground)
    this.lookAhead = new THREE.Vector3();
    this.focus = new THREE.Vector3();      // what the camera looks at (target + look-ahead + punch)
    this.followObj = null;
    this.mode = 'follow';                  // follow | cinematic | free | manual
    this.trauma = 0; this.traumaDecay = 1.5;
    this.punchOff = new THREE.Vector3(); this.punchVel = new THREE.Vector3();
    this.cine = null;
    this.free = { pos: new THREE.Vector3(), yaw: 0, pitch: -0.5, speed: 10, lastX: 0, lastY: 0 };
    this.manual = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    this.lookAheadEnabled = true;
    this.attnOff = new THREE.Vector3();    // smoothed "look at the threat" bias (attend())
    this._attn = null;
    this._shakeT = 0;
    // the follow focus sits this many metres screen-DOWN of the hero (× zoom / 22), so the hero stands a little above
    // the screen centre: the bottom HUD band eats ~1.8 m of ground below him, and enemies down there (kiting archers)
    // must stay in view as much as the ones above
    this.heroLift = 1.5;
    this.hudBand = 0.17;                   // fraction of the screen height covered by the bottom HUD (onScreen)
    this._ndc = new THREE.Vector3();
  }

  /**
   * Is a world point inside the visible play area — the viewport minus `margin` (fraction of the half-size, NDC) and the
   * HUD band at the bottom? Used by ranged monster AI so nobody shoots from where the player cannot see or click him.
   */
  onScreen(x, z, margin = 0.06, y = 1.0) {
    const v = this._ndc.set(x, y, z).project(this.camera);
    if (v.z > 1) return false;
    return v.x > -1 + margin && v.x < 1 - margin && v.y < 1 - margin && v.y > -1 + 2 * this.hudBand + margin;
  }

  init() {
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  /** Follow an actor (anything with .pos) or a Vector3. */
  follow(obj) { this.followObj = obj; }

  /** Jump to the follow target without smoothing. */
  snap() {
    const p = this._followPos();
    if (p) this.target.copy(p);
    this.lookAhead.set(0, 0, 0);
    this.attnOff.set(0, 0, 0); this._attn = null;
    this.distance = this.zoomTarget;
    this._applyFollow(0);
  }

  _followPos() {
    const f = this.followObj;
    if (!f) return null;
    return f.isVector3 ? f : f.pos || f.position || null;
  }

  /** Add camera trauma (0..1); `dur` ≈ seconds until it fades. Runs on real time. */
  shake(amount = 0.3, dur = 0.35) {
    const mult = G.settings ? G.settings.get('screenShake') ?? 1 : 1;
    const a = amount * mult;
    if (a <= 0) return;
    this.trauma = Math.min(1, Math.max(this.trauma, a) + a * 0.25);
    this.traumaDecay = Math.max(0.6, this.trauma / Math.max(0.08, dur));
  }

  /** Kick the camera in a ground direction (e.g. direction of a heavy hit). */
  punch(dirX, dirZ, amount = 0.4) {
    const mult = G.settings ? G.settings.get('screenShake') ?? 1 : 1;
    const l = Math.hypot(dirX, dirZ) || 1;
    this.punchVel.x += (dirX / l) * amount * 14 * mult;
    this.punchVel.z += (dirZ / l) * amount * 14 * mult;
  }

  setZoom(z) { this.zoomTarget = THREE.MathUtils.clamp(z, this.zoomMin, this.zoomMax); }

  /**
   * Bias the follow camera toward a world point (an incoming horde) so the threat is on screen before it arrives:
   * the focus slides `share` of the way toward it, at most `max` m, for `dur` real seconds (call again to refresh).
   * attend(null) releases it (the camera eases back onto the hero).
   */
  attend(x, z, opts = {}) {
    if (x === null || x === undefined) { this._attn = null; return; }
    const now = G.time ? G.time.realNow : 0;
    this._attn = { x, z, share: opts.share ?? 0.35, max: opts.max ?? 3.5, until: now + (opts.dur ?? 1) };
  }

  /** Screen-up direction on the ground plane (for camera-relative WASD). */
  forward2D(out = { x: 0, z: 0 }) { out.x = -Math.sin(this.yaw); out.z = -Math.cos(this.yaw); return out; }
  right2D(out = { x: 0, z: 0 }) { out.x = Math.cos(this.yaw); out.z = -Math.sin(this.yaw); return out; }

  /**
   * Play a cinematic. keyframes: [{pos:[x,y,z], look:[x,y,z], dur (s, time to reach this key), ease, fov}]
   * The first key is the start pose (use {from:'current'} to start from the live camera).
   * opts: {spline: bool (Catmull-Rom through all keys, one global ease), duration, ease, loop}
   * @returns {{stop: Function}}
   */
  cinematic(keyframes, onDone, opts = {}) {
    const keys = keyframes.map((k) => {
      if (k.from === 'current') return { pos: this.camera.position.clone(), look: this.focus.clone(), dur: 0, ease: 'inOut', fov: this.camera.fov };
      return { pos: toVec(k.pos), look: toVec(k.look), dur: k.dur ?? 2, ease: k.ease || 'inOut', fov: k.fov };
    });
    const c = { keys, t: 0, onDone, opts, seg: 0, segT: 0 };
    if (opts.spline && keys.length >= 2) {
      c.posCurve = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal');
      c.lookCurve = new THREE.CatmullRomCurve3(keys.map((k) => k.look), false, 'centripetal');
      c.total = opts.duration ?? keys.slice(1).reduce((s, k) => s + k.dur, 0);
    }
    this.cine = c;
    this.mode = 'cinematic';
    const self = this;
    return { stop() { if (self.cine === c) self.stopCinematic(false); }, get done() { return self.cine !== c; } };
  }

  /** End the cinematic (optionally firing onDone) and return to follow mode. */
  stopCinematic(fire = false) {
    const c = this.cine;
    this.cine = null;
    if (this.mode === 'cinematic') this.mode = 'follow';
    this.camera.fov = this.fov; this.camera.updateProjectionMatrix();
    if (fire && c && c.onDone) c.onDone();
  }

  /** Fixed pose (menus). Optional fov (degrees) until the next mode change. */
  setManual(pos, look, fov) {
    this.mode = 'manual';
    this.manual.pos.copy(toVec(pos)); this.manual.look.copy(toVec(look));
    this.manual.fov = fov || this.fov;
  }

  /** Free-fly photo camera on/off. */
  freeCam(on) {
    if (on) {
      this.free.pos.copy(this.camera.position);
      const dir = this.camera.getWorldDirection(_v);
      this.free.yaw = Math.atan2(-dir.x, -dir.z);
      this.free.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
      this.free.lastX = G.input.mouse.x; this.free.lastY = G.input.mouse.y;
      this.mode = 'free';
    } else if (this.mode === 'free') {
      this.mode = 'follow';
    }
  }

  /** Per-frame (real time). */
  update(realDt) {
    const dt = Math.min(realDt, 0.1);
    const input = G.input;
    // zoom (only while actually playing and not over UI)
    if (this.mode === 'follow' && input.wheel !== 0 && G.state === 'playing' && !input.mouse.overUI) {
      this.setZoom(this.zoomTarget + input.wheel * 0.012);
    }
    this.distance += (this.zoomTarget - this.distance) * (1 - Math.exp(-dt * 10));

    // punch spring
    const k = 120, damp = 14;
    this.punchVel.x += (-k * this.punchOff.x - damp * this.punchVel.x) * dt;
    this.punchVel.z += (-k * this.punchOff.z - damp * this.punchVel.z) * dt;
    this.punchOff.x += this.punchVel.x * dt;
    this.punchOff.z += this.punchVel.z * dt;

    if (this.mode === 'follow') this._applyFollow(dt);
    else if (this.mode === 'cinematic') this._applyCinematic(dt);
    else if (this.mode === 'free') this._applyFree(dt);
    else if (this.mode === 'manual') {
      this.camera.position.copy(this.manual.pos); this.focus.copy(this.manual.look); this.camera.lookAt(this.focus);
      if (this.camera.fov !== this.manual.fov) { this.camera.fov = this.manual.fov; this.camera.updateProjectionMatrix(); }
    }
    if ((this.mode === 'follow' || this.mode === 'free') && this.camera.fov !== this.fov) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }

    // trauma shake (real time, applied on top of every mode except free)
    this._shakeT += dt;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
      if (this.mode !== 'free') {
        const s = this.trauma * this.trauma;
        const t = this._shakeT * 22;
        this.camera.position.x += noise1(t, 1.3) * 0.55 * s;
        this.camera.position.y += noise1(t, 4.1) * 0.4 * s;
        this.camera.position.z += noise1(t, 7.7) * 0.55 * s;
        this.camera.rotateZ(noise1(t, 9.2) * 0.03 * s);
      }
    }
    this.camera.updateMatrixWorld();
  }

  _applyFollow(dt) {
    const p = this._followPos();
    if (p) {
      const a = dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
      this.target.x += (p.x - this.target.x) * a;
      this.target.z += (p.z - this.target.z) * a;
      this.target.y = 0;
    }
    // look-ahead toward the cursor (gentle, clamped)
    const inp = G.input;
    // fix round 5: the look-ahead only follows the cursor while the hero moves; standing still, or with an NPC / chest /
    // drop / enemy under the cursor, it holds — a stationary cursor's click target no longer slides away from it
    const pl = G.player;
    const moving = !!(pl && ((pl.vel && pl.vel.x * pl.vel.x + pl.vel.z * pl.vel.z > 0.25) || pl.rolling));
    const overTarget = !!((G.npcs && G.npcs.hover) || (G.interact && G.interact.hovered) || (G.loot && G.loot.labels && G.loot.labels.hovered) || (G.ui && G.ui.hover));
    if (this.lookAheadEnabled && p && G.state === 'playing' && inp.groundValid && inp.mouse.inside) {
      if (!moving || overTarget) _v.copy(this.lookAhead);
      else {
        _v.set(inp.ground.x - p.x, 0, inp.ground.z - p.z).multiplyScalar(0.12);
        const l = _v.length();
        if (l > 2.4) _v.multiplyScalar(2.4 / l);
      }
    } else _v.set(0, 0, 0);
    const b = dt > 0 ? 1 - Math.exp(-dt * 2.5) : 1;
    this.lookAhead.lerp(_v, b);
    // threat attention (attend()): eases toward the point, eases back when released / expired
    const at = this._attn;
    if (at && p && (G.time ? G.time.realNow : 0) < at.until && G.state === 'playing') {
      _v.set((at.x - p.x) * at.share, 0, (at.z - p.z) * at.share);
      const l = _v.length();
      if (l > at.max) _v.multiplyScalar(at.max / l);
    } else { this._attn = null; _v.set(0, 0, 0); }
    this.attnOff.lerp(_v, dt > 0 ? 1 - Math.exp(-dt * 1.8) : 1);

    this.focus.copy(this.target).add(this.lookAhead).add(this.attnOff).add(this.punchOff);
    const lift = this.heroLift * (this.distance / 22);
    this.focus.x += Math.sin(this.yaw) * lift; this.focus.z += Math.cos(this.yaw) * lift;   // screen-down = −forward2D
    this.focus.y = 0.9;
    const cp = Math.cos(this.pitch);
    _v2.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.distance);
    this.camera.position.copy(this.focus).add(_v2);
    this.camera.lookAt(this.focus);
  }

  _applyCinematic(dt) {
    const c = this.cine;
    if (!c) { this.mode = 'follow'; return; }
    c.t += dt;
    let pos, look, fov;
    if (c.posCurve) {
      let u = Math.min(1, c.t / Math.max(0.001, c.total));
      if (c.opts.loop && c.t >= c.total) { c.t = 0; u = 0; }
      const e = EASE[c.opts.ease || 'inOut'](u);
      pos = c.posCurve.getPoint(e, _v); look = c.lookCurve.getPoint(e, _v2);
      if (u >= 1 && !c.opts.loop) return this._finishCine(pos, look);
    } else {
      const keys = c.keys;
      // advance segments
      while (c.seg < keys.length - 1 && c.segT + dt >= keys[c.seg + 1].dur) {
        dt -= keys[c.seg + 1].dur - c.segT; c.segT = 0; c.seg++;
        if (c.seg >= keys.length - 1 && c.opts.loop) { c.seg = 0; }
      }
      if (c.seg >= keys.length - 1) {
        const last = keys[keys.length - 1];
        return this._finishCine(last.pos, last.look);
      }
      c.segT += dt;
      const a = keys[c.seg], b = keys[c.seg + 1];
      const u = EASE[b.ease || 'inOut'](Math.min(1, c.segT / Math.max(0.001, b.dur)));
      pos = _v.copy(a.pos).lerp(b.pos, u);
      look = _v2.copy(a.look).lerp(b.look, u);
      if (a.fov || b.fov) fov = (a.fov || this.fov) + ((b.fov || this.fov) - (a.fov || this.fov)) * u;
    }
    this.camera.position.copy(pos);
    this.focus.copy(look);
    this.camera.lookAt(this.focus);
    if (fov && Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  _finishCine(pos, look) {
    this.camera.position.copy(pos);
    this.focus.copy(look);
    this.camera.lookAt(this.focus);
    const c = this.cine;
    this.cine = null;
    this.mode = 'follow';
    this.camera.fov = this.fov; this.camera.updateProjectionMatrix();
    // re-seed the follow so it doesn't snap
    if (c && c.onDone) c.onDone();
  }

  _applyFree(dt) {
    const f = this.free, inp = G.input;
    // mouse-look while any mouse button is held
    const mx = inp.mouse.x, my = inp.mouse.y;
    if (inp.keyDown('Mouse0') || inp.keyDown('Mouse2')) {
      f.yaw -= (mx - f.lastX) * 0.004;
      f.pitch = THREE.MathUtils.clamp(f.pitch - (my - f.lastY) * 0.004, -1.45, 1.2);
    }
    f.lastX = mx; f.lastY = my;
    if (inp.wheel) f.speed = THREE.MathUtils.clamp(f.speed * (inp.wheel > 0 ? 0.85 : 1.18), 1, 60);
    const fwd = _v.set(-Math.sin(f.yaw) * Math.cos(f.pitch), Math.sin(f.pitch), -Math.cos(f.yaw) * Math.cos(f.pitch));
    const right = _v2.set(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
    const sp = f.speed * (inp.shift ? 3 : 1) * dt;
    let mvF = 0, mvR = 0, mvU = 0;
    if (inp.keyDown('KeyW') || inp.keyDown('ArrowUp')) mvF += 1;
    if (inp.keyDown('KeyS') || inp.keyDown('ArrowDown')) mvF -= 1;
    if (inp.keyDown('KeyD') || inp.keyDown('ArrowRight')) mvR += 1;
    if (inp.keyDown('KeyA') || inp.keyDown('ArrowLeft')) mvR -= 1;
    if (inp.keyDown('KeyE')) mvU += 1;
    if (inp.keyDown('KeyQ')) mvU -= 1;
    f.pos.addScaledVector(fwd, mvF * sp).addScaledVector(right, mvR * sp);
    f.pos.y = Math.max(0.4, f.pos.y + mvU * sp);
    this.camera.position.copy(f.pos);
    this.focus.copy(f.pos).add(fwd);
    this.camera.lookAt(this.focus);
  }
}
