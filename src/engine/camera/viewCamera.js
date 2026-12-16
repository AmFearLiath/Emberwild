// Emberwild ViewCamera – eigene Implementierung (Engine-Paket E2, ersetzt render/camera.js aus ASHFALL).
//
// Ansichten (G.cam.view, Einstellung 'cameraView', Taste 'cycleView' = F5):
//   iso    – schräg von oben (52°), drehbar mit gedrückter mittlerer Maustaste oder den Pfeiltasten
//   third  – Third-Person hinter dem Helden; die Kamera folgt der Maus (eingefangener Zeiger, Zielmarke), Alt oder
//            ein offenes Fenster geben den Zeiger frei. Ohne Pointer Lock folgt die Kamera trotzdem der Mausbewegung
//            (Zeiger ausgeblendet); am Fensterrand dreht sie weiter.
//            Bewegung immer per Tastatur.
// Wechsel werden weich überblendet (Abstand, Neigung, Sichtfeld). Der Baumodus erzwingt die Isometrie.
//
// Weitere Betriebsarten (G.cam.mode): follow | cinematic | free (Fotomodus) | manual (Menüs).
// Öffentliche Schnittstelle (vom übrigen Spiel genutzt): follow, snap, shake, punch, setZoom, attend, forward2D,
// right2D, cinematic, stopCinematic, setManual, freeCam, onScreen, update, init sowie die Felder focus, target,
// distance, zoomTarget, zoomMin, zoomMax, yaw, pitch, fov, free, followObj, hudBand, camera.
import * as THREE from 'three';
import { G } from '../../core/G.js';

const DEG = Math.PI / 180;
const ISO_YAW = 45 * DEG;

/** Darstellungsprofile je Ansicht. min/max: Zoomgrenzen in Metern. */
const PROFILES = {
  iso: { pitch: 52 * DEG, fov: 30, focusY: 0.9, shoulder: 0, followRate: 7 },
  // pitchMin < 0: die Kamera sinkt bis zum Boden und neigt den Blick nach oben – so sieht man in den Himmel
  third: { pitch: 17 * DEG, fov: 55, focusY: 1.55, shoulder: 0.55, followRate: 14, min: 3.5, max: 12, pitchMin: -42 * DEG, pitchMax: 62 * DEG, skyFrom: 6 * DEG, skyMax: 68 * DEG },
};
export const VIEWS = Object.keys(PROFILES);

export const EASE = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((2 - 2 * t) ** 3) / 2),
  sine: (t) => (1 - Math.cos(Math.PI * t)) / 2,
};

/** Bewegt sich der Held per Tastatur? (WASD-Einstellung oder Third-Person-Ansicht) */
export function keyboardMovement() {
  return !!G.settings?.get?.('wasd') || G.cam?.activeView === 'third';
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const asVec3 = (p) => (p && p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));
const approach = (cur, goal, rate, dt) => cur + (goal - cur) * (dt > 0 ? 1 - Math.exp(-rate * dt) : 1);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Weiches, deterministisches Wackeln aus drei Sinus-Oktaven (für Kameraerschütterung). */
function wobble(t, phase) {
  return 0.5 * Math.sin(1.9 * t + phase) + 0.32 * Math.sin(3.7 * t + 1.7 * phase) + 0.18 * Math.sin(8.1 * t + 0.6 * phase);
}

export class ViewCamera {
  /** @param {THREE.PerspectiveCamera} camera */
  constructor(camera) {
    this.camera = camera;
    this.mode = 'follow';
    this.view = 'iso';            // gewählte Ansicht
    this.activeView = 'iso';      // tatsächlich aktive (der Baumodus erzwingt 'iso')

    // Orientierung und Abstand (aktuelle, geglättete Werte)
    this.yaw = ISO_YAW;
    this.pitch = PROFILES.iso.pitch;
    this.distance = 22;
    this._fov = PROFILES.iso.fov;
    this.tpPitch = PROFILES.third.pitch;   // vom Spieler verstellbare Neigung der Third-Person-Ansicht

    // Zoom: zoom* gelten für die Isometrie (andere Systeme setzen sie), tpDistance für Third-Person
    this.zoomMin = 16; this.zoomMax = 28; this.zoomTarget = 22;
    this.tpDistance = 6.5;

    this.followObj = null;
    this.target = new THREE.Vector3();     // geglätteter Bodenpunkt unter dem Helden
    this.focus = new THREE.Vector3();      // Blickpunkt der Kamera
    this.lookAhead = new THREE.Vector3();
    this.lookAheadEnabled = true;
    this.attnOff = new THREE.Vector3();
    this._attention = null;

    this.heroLift = 1.5;                   // Isometrie: Held etwas über der Bildmitte (HUD-Leiste unten)
    this.hudBand = 0.17;                   // Anteil der Bildhöhe, den die untere HUD-Leiste belegt

    this.trauma = 0; this.traumaDecay = 1.5; this._shakeClock = 0;
    this.punchOff = new THREE.Vector3(); this.punchVel = new THREE.Vector3();

    this.cine = null;
    this.free = { pos: new THREE.Vector3(), yaw: 0, pitch: -0.5, speed: 10, lastX: 0, lastY: 0 };
    this.manual = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30 };

    this._lastMouse = null;
    this._ndc = new THREE.Vector3();
  }

  /** Sichtfeld der aktiven Ansicht (Grad). */
  get fov() { return PROFILES[this.activeView].fov; }
  set fov(_v) { /* festgelegt durch das Ansichtsprofil */ }

  init() {
    const saved = G.settings?.get?.('cameraView');
    if (VIEWS.includes(saved)) { this.view = saved; this.activeView = saved; }
    const prof = PROFILES[this.activeView];
    this.pitch = this.activeView === 'third' ? this.tpPitch : prof.pitch;
    this._fov = prof.fov;
    this.distance = this.activeView === 'third' ? this.tpDistance : this.zoomTarget;
    this.camera.fov = this._fov;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ Ansichten

  /** Ansicht wählen ('iso' | 'third'); persist speichert sie in den Einstellungen. */
  setView(view, { persist = true, announce = true } = {}) {
    if (!VIEWS.includes(view) || view === this.view) return;
    this.view = view;
    if (view === 'iso') this.yaw = ISO_YAW;
    if (persist) G.settings?.set?.('cameraView', view);
    G.events?.emit?.('camera:view', { view });
    if (announce) {
      const de = (G.i18n?.getLocale?.() || 'de') !== 'en';
      const name = view === 'third' ? (de ? 'Third-Person' : 'Third person') : (de ? 'Isometrisch' : 'Isometric');
      G.ui?.toast?.(`${de ? 'Ansicht' : 'View'}: ${name}`, 1.6);
    }
  }

  cycleView() { this.setView(VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length]); }

  // ------------------------------------------------------------------ Folgen

  /** Einem Akteur (mit .pos) oder einem Vector3 folgen. */
  follow(obj) { this.followObj = obj; }

  _followPoint() {
    const f = this.followObj;
    if (!f) return null;
    if (f.isVector3) return f;
    return f.pos || f.position || null;
  }

  /** Ohne Glättung auf das Ziel springen. */
  snap() {
    const p = this._followPoint();
    if (p) this.target.set(p.x, p.y || 0, p.z);
    this.lookAhead.set(0, 0, 0);
    this.attnOff.set(0, 0, 0);
    this._attention = null;
    this.distance = this.activeView === 'third' ? this.tpDistance : this.zoomTarget;
    this._placeFollow(0);
  }

  setZoom(z) { this.zoomTarget = THREE.MathUtils.clamp(z, this.zoomMin, this.zoomMax); }

  /** Den Blick für `dur` Sekunden zu einem Weltpunkt (z. B. anrückende Horde) ziehen; attend(null) beendet das. */
  attend(x, z, opts = {}) {
    if (x === null || x === undefined) { this._attention = null; return; }
    const now = G.time ? G.time.realNow : 0;
    this._attention = { x, z, share: opts.share ?? 0.35, max: opts.max ?? 3.5, until: now + (opts.dur ?? 1) };
  }

  /** Bildschirm-oben bzw. Kamera-vorwärts auf dem Boden (für WASD relativ zur Kamera). */
  forward2D(out = { x: 0, z: 0 }) { out.x = -Math.sin(this.yaw); out.z = -Math.cos(this.yaw); return out; }
  right2D(out = { x: 0, z: 0 }) { out.x = Math.cos(this.yaw); out.z = -Math.sin(this.yaw); return out; }

  /** Liegt ein Weltpunkt im sichtbaren Spielbereich (ohne Rand und HUD-Leiste)? */
  onScreen(x, z, margin = 0.06, y = 1.0) {
    const v = this._ndc.set(x, y, z).project(this.camera);
    if (v.z > 1) return false;
    const bottom = -1 + 2 * this.hudBand + margin;
    return Math.abs(v.x) < 1 - margin && v.y < 1 - margin && v.y > bottom;
  }

  // ------------------------------------------------------------------ Effekte

  /** Erschütterung (0..1), klingt in etwa `dur` Sekunden ab. */
  shake(amount = 0.3, dur = 0.35) {
    const strength = amount * (G.settings?.get?.('screenShake') ?? 1);
    if (strength <= 0) return;
    this.trauma = Math.min(1, Math.max(this.trauma, strength) + strength * 0.25);
    this.traumaDecay = Math.max(0.6, this.trauma / Math.max(0.08, dur));
  }

  /** Stoß in eine Bodenrichtung (schwerer Treffer). */
  punch(dirX, dirZ, amount = 0.4) {
    const scale = (G.settings?.get?.('screenShake') ?? 1) * amount * 14 / (Math.hypot(dirX, dirZ) || 1);
    this.punchVel.x += dirX * scale;
    this.punchVel.z += dirZ * scale;
  }

  // ------------------------------------------------------------------ Kamerafahrten, Menüs, Fotomodus

  /**
   * Kamerafahrt. keyframes: [{pos, look, dur, ease, fov}] – der erste Schlüssel ist die Startpose
   * ({from: 'current'} = aktuelle Kamera). opts: {spline, duration, ease, loop}.
   */
  cinematic(keyframes, onDone, opts = {}) {
    const keys = keyframes.map((k) => (k.from === 'current'
      ? { pos: this.camera.position.clone(), look: this.focus.clone(), dur: 0, ease: 'inOut', fov: this.camera.fov }
      : { pos: asVec3(k.pos), look: asVec3(k.look), dur: k.dur ?? 2, ease: k.ease || 'inOut', fov: k.fov }));
    const run = { keys, onDone, opts, clock: 0, index: 0, local: 0 };
    if (opts.spline && keys.length >= 2) {
      run.posPath = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal');
      run.lookPath = new THREE.CatmullRomCurve3(keys.map((k) => k.look), false, 'centripetal');
      run.total = opts.duration ?? keys.slice(1).reduce((sum, k) => sum + k.dur, 0);
    }
    this.cine = run;
    this.mode = 'cinematic';
    const rig = this;
    return { stop() { if (rig.cine === run) rig.stopCinematic(false); }, get done() { return rig.cine !== run; } };
  }

  stopCinematic(fire = false) {
    const run = this.cine;
    this.cine = null;
    if (this.mode === 'cinematic') this.mode = 'follow';
    this._fov = this.camera.fov;
    if (fire && run && run.onDone) run.onDone();
  }

  /** Feste Pose (Menüs, Titel). */
  setManual(pos, look, fov) {
    this.mode = 'manual';
    this.manual.pos.copy(asVec3(pos));
    this.manual.look.copy(asVec3(look));
    this.manual.fov = fov || this.fov;
  }

  /** Freie Fotokamera an/aus. */
  freeCam(on) {
    if (on) {
      const dir = this.camera.getWorldDirection(tmpA);
      Object.assign(this.free, {
        yaw: Math.atan2(-dir.x, -dir.z),
        pitch: Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)),
        lastX: G.input.mouse.x, lastY: G.input.mouse.y,
      });
      this.free.pos.copy(this.camera.position);
      this.mode = 'free';
    } else if (this.mode === 'free') {
      this.mode = 'follow';
    }
  }

  // ------------------------------------------------------------------ Bild für Bild

  update(realDt) {
    const dt = Math.min(realDt, 0.1);
    const inp = G.input;
    const playing = G.state === 'playing';

    this.activeView = G.buildMode?.active ? 'iso' : this.view;
    const third = this.activeView === 'third';
    const prof = PROFILES[this.activeView];

    this._syncPointerLock(inp);
    if (this.mode === 'follow' && playing) this._handleControls(dt, inp, third, prof);
    this._lastMouse = inp ? { x: inp.mouse.x, y: inp.mouse.y } : null;

    // weiche Überblendung zwischen den Ansichten
    const wantDist = third ? this.tpDistance : this.zoomTarget;
    const wantPitch = third ? this.tpPitch : prof.pitch;
    this.distance = approach(this.distance, wantDist, 10, dt);
    this.pitch = approach(this.pitch, wantPitch, 9, dt);
    if (this.mode === 'follow' || this.mode === 'free') this._fov = approach(this._fov, prof.fov, 8, dt);

    this._stepPunch(dt);

    switch (this.mode) {
      case 'follow': this._placeFollow(dt); break;
      case 'cinematic': this._placeCinematic(dt); break;
      case 'free': this._placeFree(dt); break;
      case 'manual':
        this.camera.position.copy(this.manual.pos);
        this.focus.copy(this.manual.look);
        this.camera.lookAt(this.focus);
        this._setCameraFov(this.manual.fov);
        break;
      default: break;
    }
    if (this.mode === 'follow' || this.mode === 'free') this._setCameraFov(this._fov);

    this._stepShake(dt);
    this.camera.updateMatrixWorld();
  }

  /** Soll die Maus gerade eingefangen sein? (Third-Person-Maussteuerung, freies Spiel, kein Fenster offen) */
  get wantsPointerLock() {
    if (this.activeView !== 'third' || this.mode !== 'follow' || G.state !== 'playing') return false;
    if (G.settings?.get?.('tpMouseLook') === false || G.buildMode?.active) return false;
    if ((G.ui?.stack?.length || 0) > 0 || G.ui?.photo?.active || G.ui?.popupOpen?.()) return false;
    return !G.input?.alt;   // Alt gedrückt: Zeiger frei, um Beute-Schilder oder die Leiste anzuklicken
  }

  _syncPointerLock(inp) {
    if (!inp || !inp.lockPointer) return;
    const want = this.wantsPointerLock;
    inp.setAimMode?.(want);   // Fadenkreuz + Weltzeiger in der Mitte, auch wenn der Browser nicht einfangen kann
    if (want && !inp.locked && navigator.userActivation?.isActive) inp.lockPointer();
    else if (!want && inp.locked) inp.unlockPointer();
    inp.setLockHint?.(want && !inp.locked);
  }

  _handleControls(dt, inp, third, prof) {
    if (!inp) return;
    if (!G.buildMode?.active && inp.pressed('cycleView')) { inp.consume('cycleView'); this.cycleView(); }
    const building = !!G.buildMode?.active;

    const invX = G.settings?.get?.('invertCamX') ? -1 : 1;
    // Third-Person-Maussteuerung: die Kamera folgt immer der Mausbewegung (Fadenkreuz in der Mitte)
    const mouseLook = third && this.wantsPointerLock;
    if (mouseLook) {
      const sens = 0.0026 * (G.settings?.get?.('mouseSensitivity') ?? 1);
      // ohne eingefangenen Zeiger zählt Bewegung über Fenstern der Oberfläche nicht (dort wird geklickt)
      if (inp.locked || !inp.mouse.overUI) {
        this.yaw = wrapAngle(this.yaw - inp.lookDX * sens * invX);
        this.tpPitch = THREE.MathUtils.clamp(this.tpPitch + inp.lookDY * sens * 0.8, prof.pitchMin, prof.pitchMax);
      }
    }

    // Drehen: mittlere Maustaste ziehen (beide Ansichten), Pfeiltasten – nicht im Baumodus (eigene Steuerung)
    const last = this._lastMouse;
    if (last && !building && !inp.locked && inp.down('camRotate')) {
      const dx = inp.mouse.x - last.x, dy = inp.mouse.y - last.y;
      this.yaw = wrapAngle(this.yaw - dx * 0.0065 * invX);
      if (third) this.tpPitch = THREE.MathUtils.clamp(this.tpPitch + dy * 0.0045, prof.pitchMin, prof.pitchMax);
    }
    const turn = (inp.down('camLeft') ? 1 : 0) - (inp.down('camRight') ? 1 : 0);
    if (turn && !building) this.yaw = wrapAngle(this.yaw + turn * 1.8 * invX * dt);

    // Zoom über dem Spielfeld
    if (inp.wheel !== 0 && !inp.mouse.overUI) {
      const zoomMul = Math.max(0.3, Math.min(2.5, Number(G.settings?.get?.('camZoomSpeed') ?? 1) || 1));
      if (third) this.tpDistance = THREE.MathUtils.clamp(this.tpDistance + inp.wheel * 0.006 * zoomMul, prof.min, prof.max);
      else this.setZoom(this.zoomTarget + inp.wheel * 0.012 * zoomMul);
    }
  }

  _stepPunch(dt) {
    const stiffness = 120, damping = 14;
    for (const axis of ['x', 'z']) {
      this.punchVel[axis] += (-stiffness * this.punchOff[axis] - damping * this.punchVel[axis]) * dt;
      this.punchOff[axis] += this.punchVel[axis] * dt;
    }
  }

  _stepShake(dt) {
    this._shakeClock += dt;
    if (this.trauma <= 0) return;
    this.trauma = Math.max(0, this.trauma - this.traumaDecay * dt);
    if (this.mode === 'free') return;
    const s = this.trauma * this.trauma * (this.activeView === 'third' ? 0.45 : 1);
    const t = this._shakeClock * 22;
    this.camera.position.x += wobble(t, 1.3) * 0.55 * s;
    this.camera.position.y += wobble(t, 4.1) * 0.4 * s;
    this.camera.position.z += wobble(t, 7.7) * 0.55 * s;
    this.camera.rotateZ(wobble(t, 9.2) * 0.03 * s);
  }

  _setCameraFov(fov) {
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  /** Iso-Vorausblick zum Mauszeiger, nur während der Held läuft und nichts Anklickbares unter dem Zeiger liegt. */
  _updateLookAhead(dt, p) {
    const inp = G.input, pl = G.player;
    const goal = tmpA.set(0, 0, 0);
    if (this.lookAheadEnabled && p && G.state === 'playing' && inp?.groundValid && inp.mouse.inside) {
      const moving = !!(pl && (pl.rolling || (pl.vel && pl.vel.x ** 2 + pl.vel.z ** 2 > 0.25)));
      const hoverTarget = !!(G.npcs?.hover || G.interact?.hovered || G.loot?.labels?.hovered || G.ui?.hover);
      if (!moving || hoverTarget) goal.copy(this.lookAhead);
      else {
        goal.set(inp.ground.x - p.x, 0, inp.ground.z - p.z).multiplyScalar(0.12);
        if (goal.length() > 2.4) goal.setLength(2.4);
      }
    }
    this.lookAhead.lerp(goal, dt > 0 ? 1 - Math.exp(-2.5 * dt) : 1);
  }

  _updateAttention(dt, p) {
    const a = this._attention;
    const goal = tmpA.set(0, 0, 0);
    if (a && p && G.state === 'playing' && (G.time ? G.time.realNow : 0) < a.until) {
      goal.set((a.x - p.x) * a.share, 0, (a.z - p.z) * a.share);
      if (goal.length() > a.max) goal.setLength(a.max);
    } else this._attention = null;
    this.attnOff.lerp(goal, dt > 0 ? 1 - Math.exp(-1.8 * dt) : 1);
  }

  _placeFollow(dt) {
    const third = this.activeView === 'third';
    const prof = PROFILES[this.activeView];
    const p = this._followPoint();
    if (p) {
      const k = dt > 0 ? 1 - Math.exp(-prof.followRate * dt) : 1;
      this.target.x += (p.x - this.target.x) * k;
      this.target.z += (p.z - this.target.z) * k;
      this.target.y += ((p.y || 0) - this.target.y) * k;
    }

    if (third) {
      this.lookAhead.lerp(tmpA.set(0, 0, 0), dt > 0 ? 1 - Math.exp(-6 * dt) : 1);
      this.attnOff.set(0, 0, 0); this._attention = null;
    } else {
      this._updateLookAhead(dt, p);
      this._updateAttention(dt, p);
    }

    // Blickpunkt
    this.focus.copy(this.target).add(this.lookAhead).add(this.attnOff).add(this.punchOff);
    if (!third) {
      const lift = this.heroLift * (this.distance / 22);   // Held leicht über die Bildmitte schieben
      this.focus.x += Math.sin(this.yaw) * lift;
      this.focus.z += Math.cos(this.yaw) * lift;
    }
    this.focus.y = this.target.y + prof.focusY;

    // Kamera auf der Kugel um den Blickpunkt (Third-Person unter dem Horizont: näher heran, am Boden entlang)
    const below = third ? Math.max(0, -this.pitch) / -prof.pitchMin : 0;
    const dist = this.distance * (1 - 0.45 * below);
    const cp = Math.cos(this.pitch);
    const back = tmpB.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(dist);
    this.camera.position.copy(this.focus).add(back);

    // Third-Person: über die rechte Schulter blicken, nie unter den Boden
    if (third) {
      const sh = prof.shoulder * Math.min(1, this.distance / 6);
      const r = this.right2D();
      tmpC.set(r.x * sh, 0, r.z * sh);
      this.camera.position.add(tmpC);
      const cpos = this.camera.position;
      const gy = G.nav?.ground ? G.nav.ground(cpos.x, cpos.z) : this.target.y;
      cpos.y = Math.max(cpos.y, this.target.y + 0.35, (Number.isFinite(gy) ? gy : this.target.y) + 0.3);
      // Blick etwas über den Kopf: der Held steht unter dem Fadenkreuz in der Bildmitte
      const over = 0.35 + this.distance * 0.05;
      tmpA.copy(this.focus).add(tmpC).setY(this.focus.y + over);
      // flache Neigung: den Blick zusätzlich anheben (in den Himmel schauen)
      const tilt = Math.max(0, prof.skyFrom - this.pitch) * 1.35;
      if (tilt > 1e-4) {
        const dx = tmpA.x - cpos.x, dy = tmpA.y - cpos.y, dz = tmpA.z - cpos.z;
        const h = Math.hypot(dx, dz) || 1e-4;
        const e = Math.min(prof.skyMax, Math.atan2(dy, h) + tilt);
        tmpA.set(cpos.x + (dx / h) * Math.cos(e) * 10, cpos.y + Math.sin(e) * 10, cpos.z + (dz / h) * Math.cos(e) * 10);
      }
      this.camera.lookAt(tmpA);
    } else {
      this.camera.lookAt(this.focus);
    }
  }

  _placeCinematic(dt) {
    const run = this.cine;
    if (!run) { this.mode = 'follow'; return; }
    run.clock += dt;
    let pos, look, fov;
    if (run.posPath) {
      let u = Math.min(1, run.clock / Math.max(0.001, run.total));
      if (run.opts.loop && run.clock >= run.total) { run.clock = 0; u = 0; }
      const e = EASE[run.opts.ease || 'inOut'](u);
      pos = run.posPath.getPoint(e, tmpA);
      look = run.lookPath.getPoint(e, tmpB);
      if (u >= 1 && !run.opts.loop) { this._endCinematic(pos, look); return; }
    } else {
      const keys = run.keys;
      let rest = dt;
      while (run.index < keys.length - 1 && run.local + rest >= keys[run.index + 1].dur) {
        rest -= keys[run.index + 1].dur - run.local;
        run.local = 0;
        run.index++;
        if (run.index >= keys.length - 1 && run.opts.loop) run.index = 0;
      }
      if (run.index >= keys.length - 1) { const last = keys[keys.length - 1]; this._endCinematic(last.pos, last.look); return; }
      run.local += rest;
      const a = keys[run.index], b = keys[run.index + 1];
      const u = EASE[b.ease || 'inOut'](Math.min(1, run.local / Math.max(0.001, b.dur)));
      pos = tmpA.copy(a.pos).lerp(b.pos, u);
      look = tmpB.copy(a.look).lerp(b.look, u);
      if (a.fov || b.fov) { const fa = a.fov || this.fov, fb = b.fov || this.fov; fov = fa + (fb - fa) * u; }
    }
    this.camera.position.copy(pos);
    this.focus.copy(look);
    this.camera.lookAt(this.focus);
    if (fov) this._setCameraFov(fov);
  }

  _endCinematic(pos, look) {
    this.camera.position.copy(pos);
    this.focus.copy(look);
    this.camera.lookAt(this.focus);
    const run = this.cine;
    this.cine = null;
    this.mode = 'follow';
    this._fov = this.fov;
    this._setCameraFov(this._fov);
    if (run && run.onDone) run.onDone();
  }

  _placeFree(dt) {
    const f = this.free, inp = G.input;
    const mx = inp.mouse.x, my = inp.mouse.y;
    if (inp.keyDown('Mouse0') || inp.keyDown('Mouse2')) {
      f.yaw -= (mx - f.lastX) * 0.004;
      f.pitch = THREE.MathUtils.clamp(f.pitch - (my - f.lastY) * 0.004, -1.45, 1.2);
    }
    f.lastX = mx; f.lastY = my;
    if (inp.wheel) f.speed = THREE.MathUtils.clamp(f.speed * (inp.wheel > 0 ? 0.85 : 1.18), 1, 60);
    const cp = Math.cos(f.pitch);
    const fwd = tmpA.set(-Math.sin(f.yaw) * cp, Math.sin(f.pitch), -Math.cos(f.yaw) * cp);
    const right = tmpB.set(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
    const step = f.speed * (inp.shift ? 3 : 1) * dt;
    const axis = (plus, minus) => (plus.some((c) => inp.keyDown(c)) ? 1 : 0) - (minus.some((c) => inp.keyDown(c)) ? 1 : 0);
    const mvF = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    const mvR = axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
    const mvU = axis(['KeyE'], ['KeyQ']);
    f.pos.addScaledVector(fwd, mvF * step).addScaledVector(right, mvR * step);
    f.pos.y = Math.max(0.4, f.pos.y + mvU * step);
    this.camera.position.copy(f.pos);
    this.focus.copy(f.pos).add(fwd);
    this.camera.lookAt(this.focus);
  }
}
