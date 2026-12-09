// Emberwild InputSystem – eigene Implementierung (Engine-Paket E2, ersetzt core/input.js aus ASHFALL).
//
// Aktionen und Standardtasten stehen in core/settings.js (ACTIONS), die Belegung in G.settings.data.keybinds.
//   G.input.down(a) / pressed(a) / released(a) / consume(a)   Aktionen (Maus zählt nur, wenn über der Spielwelt gedrückt)
//   G.input.keyDown(code) / keyPressed(code)                  rohe Tasten
//   G.input.ground / groundValid                              Bodenpunkt (y = 0) unter dem Mauszeiger
//   G.input.mouse {x, y, ndc, inside, overUI, worldDown[]}    Mauszustand
//   G.input.wheel                                             Mausrad-Summe dieses Bilds (+ = herauszoomen)
//   G.input.captureNext(cb, {mouseTarget, onCancel})          nächste Taste für die Tastenbelegung abfangen
//
// Bodenauswahl: Trifft der Strahl den Boden nicht oder (in Third-Person) erst sehr weit weg (flacher Blick über den
// Horizont), wird der Punkt in Blickrichtung auf MAX_PICK_RANGE Meter vor dem Helden begrenzt. So bleiben Zielen und
// Klicken in jeder Kameraansicht möglich.
import * as THREE from 'three';
import { G } from '../../core/G.js';

const MAX_PICK_RANGE = 28;
const BLOCK_DEFAULT = new Set(['Tab', 'Space', 'AltLeft', 'AltRight', 'F1', 'F2', 'F3', 'F4',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backquote']);

const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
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
    this.keys = new Set();            // gehaltene Codes (auch MouseN)
    this.pressedCodes = new Set();    // in diesem Bild gedrückt
    this.releasedCodes = new Set();   // in diesem Bild losgelassen
    this.consumed = new Set();        // in diesem Bild verbrauchte Aktionen
    this.worldPresses = new Set();    // Maustasten, die in diesem Bild über der Spielwelt gedrückt wurden
    this.mouse = { x: 0, y: 0, ndc: new THREE.Vector2(), inside: false, overUI: false, worldDown: [false, false, false], lastTarget: null };
    this.wheel = 0;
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
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
    document.addEventListener('mouseleave', () => { this.mouse.inside = false; });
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
    if (!this.enabled || this.consumed.has(action)) return false;
    return this._codes(action).some((code) => this.pressedCodes.has(code) && (!isMouseCode(code) || this.worldPresses.has(code)));
  }

  released(action) {
    if (!this.enabled) return false;
    return this._codes(action).some((code) => this.releasedCodes.has(code));
  }

  consume(action) { this.consumed.add(action); }
  keyDown(code) { return this.keys.has(code); }
  keyPressed(code) { return this.pressedCodes.has(code); }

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
    if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
    if (e.repeat) return;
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
    this._trackPointer(e);
    const onWorld = e.target === this.canvas;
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
    this._trackPointer(e);
    this.mouse.inside = true;
    this.mouse.overUI = e.target !== this.canvas;
    this.mouse.lastTarget = e.target;
  }

  _trackPointer(e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    const r = this.canvas.getBoundingClientRect();
    this.mouse.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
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
    const got = ray.intersectPlane(groundPlane, hit) !== null;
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
  }
}
