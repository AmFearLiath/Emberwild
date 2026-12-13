// Emberwild InputSystem – eigene Implementierung (Engine-Paket E2, ersetzt core/input.js aus ASHFALL).
//
// Aktionen und Standardtasten stehen in core/settings.js (ACTIONS), die Belegung in G.settings.data.keybinds.
//   G.input.down(a) / pressed(a) / released(a) / consume(a)   Aktionen (Maus zählt nur, wenn über der Spielwelt gedrückt)
//   G.input.keyDown(code) / keyPressed(code)                  rohe Tasten
//   G.input.ground / groundValid                              Bodenpunkt (y = 0) unter dem Mauszeiger
//   G.input.mouse {x, y, ndc, inside, overUI, worldDown[]}    Mauszustand
//   G.input.wheel                                             Mausrad-Summe dieses Bilds (+ = herauszoomen)
//   G.input.captureNext(cb, {mouseTarget, onCancel})          nächste Taste für die Tastenbelegung abfangen
//   G.input.locked / lookDX / lookDY                          Maus eingefangen (Third-Person-Maussteuerung) und
//                                                             Mausbewegung dieses Bilds in Pixeln
//
// Eingefangene Maus (Pointer Lock): Der Zeiger steht fest auf der Zielmarke (AIM_NDC); Klicks gehen immer in die
// Spielwelt. Wer das Einfangen will (G.cam.wantsPointerLock), bekommt es beim nächsten Klick auf die Spielwelt – dieser
// Klick wird verschluckt – oder direkt nach einer Taste (Nutzeraktivierung des Browsers).
//
// Bodenauswahl: Trifft der Strahl den Boden nicht oder (in Third-Person) erst sehr weit weg (flacher Blick über den
// Horizont), wird der Punkt in Blickrichtung auf MAX_PICK_RANGE Meter vor dem Helden begrenzt. So bleiben Zielen und
// Klicken in jeder Kameraansicht möglich.
import * as THREE from 'three';
import { G } from '../../core/G.js';

const MAX_PICK_RANGE = 28;
/** Fadenkreuz der Third-Person-Maussteuerung (NDC): Bildmitte. Die Kamera hält den Held darunter (viewCamera). */
export const AIM_NDC = { x: 0, y: 0 };
const BLOCK_DEFAULT = new Set(['Tab', 'Space', 'AltLeft', 'AltRight', 'F1', 'F2', 'F3', 'F4',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backquote']);

const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const stepPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const caster = new THREE.Raycaster();
const hit = new THREE.Vector3();
const flatDir = new THREE.Vector3();

const isEditable = (el) => !!el && !!el.tagName
  && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
const isMouseCode = (code) => code.startsWith('Mouse');
const mouseIndex = (code) => Number(code.slice(5));

export class Input {
  /** @param {HTMLCanvasElement} canvas – die WebGL-Fläche, das einzige Klickziel der Spielwelt */
  constructor(canvas) {
    this.canvas = canvas;
    this.enabled = true;
    this.edgesMuted = false;          // GameLoop: Spielsysteme sehen Flanken nur im ersten Teilschritt
    this.keys = new Set();            // gehaltene Codes (auch MouseN)
    this.pressedCodes = new Set();    // in diesem Bild gedrückt
    this.releasedCodes = new Set();   // in diesem Bild losgelassen
    this.consumed = new Set();        // in diesem Bild verbrauchte Aktionen
    this.worldPresses = new Set();    // Maustasten, die in diesem Bild über der Spielwelt gedrückt wurden
    this.mouse = { x: 0, y: 0, ndc: new THREE.Vector2(), inside: false, overUI: false, worldDown: [false, false, false], lastTarget: null };
    this.wheel = 0;
    this.lookDX = 0;                  // Mausbewegung (px) in diesem Bild, nur bei eingefangener Maus
    this.lookDY = 0;
    this._lockAsked = 0;
    this._lockFails = 0;
    this.lockUnavailable = false;
    this.aimMode = false;
    this.real = { x: 0, y: 0, ndcX: 0, ndcY: 0 };   // echter Zeiger (auch im Zielmodus)     // Browser/Einbettung erlaubt kein Einfangen (dann Rand-Steuerung der Kamera)
    this.ground = new THREE.Vector3();
    this.groundValid = false;
    this.groundClamped = false;       // Punkt wurde in Blickrichtung begrenzt (kein echter Bodentreffer)
    this.capture = null;
    this.captureTarget = null;
    this.captureCancel = null;
    this._captureStart = 0;
    this._swallowClickUntil = 0;
  }

  init() {
    const active = { passive: false };
    window.addEventListener('keydown', (e) => this._keyDown(e), active);
    window.addEventListener('keyup', (e) => this._keyUp(e), active);
    window.addEventListener('mousedown', (e) => this._mouseDown(e), active);
    window.addEventListener('mouseup', (e) => this._mouseUp(e), active);
    window.addEventListener('mousemove', (e) => this._mouseMove(e), { passive: true });
    window.addEventListener('wheel', (e) => this._wheel(e), active);
    window.addEventListener('contextmenu', (e) => { if (!isEditable(e.target)) e.preventDefault(); });
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('focus', () => { this.reset(); this._lockAsked = 0; });   // nach Alt-Tab: keine Tasten aus der Zeit davor
    // Alt-Tab zurück: das Loslassen von Alt kommt oft nicht an. Alt hängt sonst fest, und „Alt gedrückt“ lässt den
    // Zeiger absichtlich frei (Beute anklicken) – die Maus ließ sich dann nicht mehr einfangen.
    const syncAlt = (e) => {
      if (e.altKey || !(this.keys.has('AltLeft') || this.keys.has('AltRight'))) return;
      for (const c of ['AltLeft', 'AltRight']) if (this.keys.delete(c)) this.releasedCodes.add(c);
    };
    for (const ev of ['mousemove', 'mousedown', 'keydown']) window.addEventListener(ev, syncAlt, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
    document.addEventListener('mouseleave', () => { if (!this.locked) { this.mouse.inside = false; this._hasReal = false; } });
    document.addEventListener('pointerlockchange', () => this._lockChanged());
    // Ablehnungen (z. B. kurz nach ESC) sind vorübergehend: später erneut versuchen, nie dauerhaft aufgeben
    document.addEventListener('pointerlockerror', () => { this._lockAsked = performance.now() + 1200; this._lockFails++; });
  }

  /** Für Kompatibilität: die Belegung wird bei jeder Abfrage direkt aus den Einstellungen gelesen. */
  rebuildMap() {}

  /** Alles loslassen (Fenster verliert den Fokus, Zustandswechsel). */
  reset() {
    for (const code of this.keys) this.releasedCodes.add(code);
    this.keys.clear();
    this.mouse.worldDown.fill(false);
  }

  // ------------------------------------------------------------------ Tastenbelegung abfangen

  captureNext(cb, opts = {}) {
    this.capture = cb;
    this.captureTarget = opts.mouseTarget || null;
    this.captureCancel = opts.onCancel || null;
    this._captureStart = performance.now();
  }

  cancelCapture() {
    if (!this.capture) return;
    const onCancel = this.captureCancel;
    this._clearCapture();
    onCancel?.();
  }

  _clearCapture() { this.capture = null; this.captureTarget = null; this.captureCancel = null; }

  /** Direkt nach einer per Maus vergebenen Belegung (deren Klick darf keine neue Erfassung starten). */
  get captureJustEnded() { return performance.now() < this._swallowClickUntil; }

  // ------------------------------------------------------------------ Abfragen

  _codes(action) { return G.settings?.data?.keybinds?.[action] || []; }

  down(action) {
    if (!this.enabled) return false;
    return this._codes(action).some((code) => (isMouseCode(code) ? this.mouse.worldDown[mouseIndex(code)] : this.keys.has(code)));
  }

  pressed(action) {
    if (!this.enabled || this.edgesMuted || this.consumed.has(action)) return false;
    return this._codes(action).some((code) => this.pressedCodes.has(code) && (!isMouseCode(code) || this.worldPresses.has(code)));
  }

  released(action) {
    if (!this.enabled || this.edgesMuted) return false;
    return this._codes(action).some((code) => this.releasedCodes.has(code));
  }

  consume(action) { this.consumed.add(action); }
  keyDown(code) { return this.keys.has(code); }
  keyPressed(code) { return !this.edgesMuted && this.pressedCodes.has(code); }

  get alt() { return this.keys.has('AltLeft') || this.keys.has('AltRight') || this.down('showItems'); }
  get shift() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  // ------------------------------------------------------------------ Ereignisse

  _keyDown(e) {
    if (this.capture) {
      e.preventDefault();
      const cb = this.capture;
      this._clearCapture();
      cb(e.code);
      return;
    }
    if (isEditable(e.target)) return;
    if (BLOCK_DEFAULT.has(e.code) || (e.code === 'F5' && G.state === 'playing')) e.preventDefault();
    if (e.repeat) return;
    // ein Tastendruck ist eine Nutzergeste: die Maus gleich wieder einfangen (nicht erst beim nächsten Klick)
    if (e.code !== 'Escape' && !this.locked && !this.lockUnavailable && G.cam?.wantsPointerLock) this.lockPointer();
    if (!this.keys.has(e.code)) this.pressedCodes.add(e.code);
    this.keys.add(e.code);
  }

  _keyUp(e) {
    if (this.keys.delete(e.code)) this.releasedCodes.add(e.code);
    if (BLOCK_DEFAULT.has(e.code) && !isEditable(e.target)) e.preventDefault();
  }

  _mouseDown(e) {
    const code = `Mouse${e.button}`;
    if (this.capture) {
      const box = this.captureTarget;
      if (box && e.target instanceof Node && box.contains(e.target)) {
        e.preventDefault(); e.stopPropagation();
        if (performance.now() - this._captureStart < 400) return;   // zweiter Klick eines Doppelklicks
        const cb = this.capture;
        this._clearCapture();
        this._swallowClickUntil = performance.now() + 600;
        cb(code);
        return;
      }
      this.cancelCapture();   // Klick woanders: Erfassung abbrechen, Klick normal verarbeiten
    }
    if (e.target === this.canvas && !this.locked && !this.lockUnavailable && G.cam?.wantsPointerLock) {
      // erster Klick fängt nur die Maus ein, er löst keine Aktion in der Welt aus
      e.preventDefault();
      this.lockPointer();
      return;
    }
    this._trackPointer(e);
    const onWorld = e.target === this.canvas || this.locked;
    this.mouse.overUI = !onWorld;
    this.keys.add(code);
    this.pressedCodes.add(code);
    if (onWorld && e.button <= 2) {
      this.mouse.worldDown[e.button] = true;
      this.worldPresses.add(code);
      if (e.button === 1) e.preventDefault();   // kein Autoscroll mit der mittleren Taste
    }
  }

  _mouseUp(e) {
    const code = `Mouse${e.button}`;
    if (this.keys.delete(code)) this.releasedCodes.add(code);
    if (e.button <= 2) this.mouse.worldDown[e.button] = false;
  }

  _mouseMove(e) {
    // Mausbewegung für die Kamera immer mitzählen (mit und ohne eingefangenen Zeiger)
    // eingefangen: movementX/Y; sonst die Differenz der echten Zeigerposition (movementX ist dort unzuverlässig)
    const clamp = (v) => Math.max(-120, Math.min(120, v));   // Ausreißer (Sprünge beim Einfangen) begrenzen
    if (this.locked) {
      this.lookDX += clamp(e.movementX || 0);
      this.lookDY += clamp(e.movementY || 0);
    } else if (this._hasReal) {
      this.lookDX += clamp(e.clientX - this.real.x);
      this.lookDY += clamp(e.clientY - this.real.y);
    }
    this.mouse.inside = true;
    if (this.locked) { this.mouse.overUI = false; return; }
    this._trackPointer(e);
    this.mouse.overUI = e.target !== this.canvas;
    this.mouse.lastTarget = e.target;
  }

  // ------------------------------------------------------------------ Maus einfangen (Pointer Lock)

  get locked() { return document.pointerLockElement === this.canvas; }

  /** Maus einfangen; ohne vorherige Nutzeraktion lehnt der Browser ab (dann klappt es beim nächsten Klick). */
  lockPointer() {
    // ohne Fensterfokus (gerade weggetabbt) lehnt der Browser mit WrongDocumentError ab: dann gar nicht erst fragen
    if (this.locked || this.lockUnavailable || !this.canvas.requestPointerLock || performance.now() < this._lockAsked
      || (document.hasFocus && !document.hasFocus())) {
      if (!this.canvas.requestPointerLock) this.lockUnavailable = true;
      return;
    }
    this._lockAsked = performance.now() + 400;
    try {
      const r = this.canvas.requestPointerLock?.({ unadjustedMovement: false });
      if (r && typeof r.catch === 'function') r.catch((err) => this._lockFailed(err));
    } catch (err) { this._lockFailed(err); }
  }

  _lockFailed(err) {
    this._lockAsked = performance.now() + 1500;
    const name = err?.name || '';
    this._lockFails++;
    // WrongDocumentError kommt auch, wenn das Fenster beim Anfragen keinen Fokus hatte (Alt-Tab) – nur vorübergehend.
    // Dauerhaft aufgeben nur, wenn der Browser es grundsätzlich nicht kann.
    if (name === 'NotSupportedError') this.lockUnavailable = true;
  }

  unlockPointer() { if (this.locked) document.exitPointerLock?.(); }

  _lockChanged() {
    if (this.locked) this._lockFails = 0;
    else this.mouse.worldDown.fill(false);
    this.lookDX = 0; this.lookDY = 0;
    this._applyAim();
  }

  /**
   * Zielmodus (Third-Person-Maussteuerung): Für die Spielwelt steht der Zeiger fest auf der Zielmarke, die Kamera
   * folgt der Mausbewegung. Der echte Zeiger (mouse.real) bleibt für die Oberfläche erhalten und ist über der
   * Spielfläche ausgeblendet. G.cam setzt aimMode in jedem Bild.
   */
  setAimMode(on) {
    on = !!on;
    if (on === this.aimMode) return;
    this.aimMode = on;
    if (!on) {
      // zurück zum echten Zeiger
      this.mouse.x = this.real.x; this.mouse.y = this.real.y;
      this.mouse.ndc.set(this.real.ndcX, this.real.ndcY);
    }
    this._applyAim();
  }

  get aiming() { return this.aimMode || this.locked; }

  _applyAim() {
    const cross = this._crosshair();
    const on = this.aiming;
    cross.style.display = on ? 'block' : 'none';
    // nicht eingefangen: Zeiger sichtbar lassen. Unsichtbar wirkte es eingefangen, die Kamera drehte aber nur, bis
    // der echte Zeiger den Bildschirmrand erreichte ("hängt", "nur minimal drehen")
    this.canvas.style.cursor = '';
    if (!on) return;
    const r = this.canvas.getBoundingClientRect();
    this.mouse.ndc.set(AIM_NDC.x, AIM_NDC.y);
    this.mouse.x = r.left + (AIM_NDC.x + 1) / 2 * r.width;
    this.mouse.y = r.top + (1 - AIM_NDC.y) / 2 * r.height;
    cross.style.left = `${this.mouse.x}px`;
    cross.style.top = `${this.mouse.y}px`;
  }

  /** Hinweis, solange die Maus eingefangen werden soll, der Browser sie aber (noch) nicht hergibt. */
  setLockHint(on) {
    on = !!on && !this.lockUnavailable;
    if (on === !!this._hintOn) return;
    this._hintOn = on;
    if (!this._hint) {
      const el = document.createElement('div');
      el.id = 'ew-lock-hint';
      el.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);pointer-events:none;z-index:50;'
        + 'padding:4px 12px;border-radius:4px;background:rgba(10,8,6,.62);color:#f3d9b0;font:13px/1.4 sans-serif;'
        + 'text-shadow:0 1px 2px #000;display:none;';
      el.textContent = G.t?.('controls.lock_hint') ?? 'Klicke ins Spiel, um die Maus einzufangen';
      document.body.append(el);
      this._hint = el;
    }
    this._hint.style.display = on ? 'block' : 'none';
  }

  _crosshair() {
    if (this._cross) return this._cross;
    const el = document.createElement('div');
    el.id = 'ew-crosshair';
    el.style.cssText = 'position:fixed;width:14px;height:14px;margin:-7px 0 0 -7px;pointer-events:none;z-index:50;display:none;'
      + 'border:2px solid rgba(255,205,140,.85);border-radius:50%;box-shadow:0 0 4px rgba(0,0,0,.8);';
    const dot = document.createElement('div');
    dot.style.cssText = 'position:absolute;left:50%;top:50%;width:2px;height:2px;margin:-1px 0 0 -1px;background:rgba(255,205,140,.95);';
    el.append(dot);
    document.body.append(el);
    this._cross = el;
    return el;
  }

  _trackPointer(e) {
    const r = this.canvas.getBoundingClientRect();
    const real = this.real;
    this._hasReal = true;
    real.x = e.clientX;
    real.y = e.clientY;
    real.ndcX = ((e.clientX - r.left) / r.width) * 2 - 1;
    real.ndcY = 1 - ((e.clientY - r.top) / r.height) * 2;
    if (this.aiming) return;   // im Zielmodus bleibt der Weltzeiger auf der Zielmarke
    this.mouse.x = real.x;
    this.mouse.y = real.y;
    this.mouse.ndc.set(real.ndcX, real.ndcY);
  }

  _wheel(e) {
    if (e.ctrlKey) e.preventDefault();          // kein Browser-Zoom
    if (e.target !== this.canvas) return;       // UI-Panels dürfen scrollen
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    this.wheel += e.deltaY * unit;
  }

  // ------------------------------------------------------------------ Bodenauswahl

  /** Bild für Bild, zu Beginn: Bodenpunkt unter dem Mauszeiger bestimmen. */
  update() {
    const cam = G.camera;
    if (!cam) return;
    if (this.aiming) this._applyAim();
    this.groundValid = this._pick(this.mouse.ndc.x, this.mouse.ndc.y, this.ground);
  }

  /** Bodenpunkt für beliebige NDC-Koordinaten (Werkzeuge, Tests). */
  pickGround(ndcX, ndcY, out = new THREE.Vector3()) {
    return this._pick(ndcX, ndcY, out) ? out : null;
  }

  _pick(ndcX, ndcY, out) {
    caster.setFromCamera({ x: ndcX, y: ndcY }, G.camera);
    const ray = caster.ray;
    const anchor = G.player?.pos || G.cam?.focus || ray.origin;
    let got;
    if (G.nav?.ground && G.state !== 'menu') {
      // Ebene mit Höhen: die Bodenhöhe am Treffer nachführen, bis Strahl und Boden zusammenpassen
      stepPlane.constant = -(anchor.y || 0);
      got = ray.intersectPlane(stepPlane, hit) !== null;
      for (let i = 0; got && i < 4; i++) {
        const gy = G.nav.ground(hit.x, hit.z);
        if (Math.abs(gy + stepPlane.constant) < 0.02) break;
        stepPlane.constant = -gy;
        got = ray.intersectPlane(stepPlane, hit) !== null;
      }
    } else got = ray.intersectPlane(groundPlane, hit) !== null;
    const far = got && G.cam?.activeView === 'third' && Math.hypot(hit.x - anchor.x, hit.z - anchor.z) > MAX_PICK_RANGE;
    this.groundClamped = false;
    if (got && !far) { out.copy(hit); return true; }
    // über den Horizont oder sehr weit: in Blickrichtung auf MAX_PICK_RANGE begrenzen
    flatDir.set(ray.direction.x, 0, ray.direction.z);
    if (flatDir.lengthSq() < 1e-6) return false;
    flatDir.normalize();
    out.set(anchor.x + flatDir.x * MAX_PICK_RANGE, 0, anchor.z + flatDir.z * MAX_PICK_RANGE);
    this.groundClamped = true;
    return true;
  }

  /** Vom Spielablauf nach dem Rendern aufgerufen: Ereignisse dieses Bilds verwerfen. */
  endFrame() {
    this.pressedCodes.clear();
    this.releasedCodes.clear();
    this.consumed.clear();
    this.worldPresses.clear();
    this.wheel = 0;
    this.lookDX = 0;
    this.lookDY = 0;
  }
}
