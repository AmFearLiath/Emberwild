// Input: rebindable action map (keyboard + mouse), ground picking, UI blocking.
// Actions are defined in settings.js (ACTIONS); bindings live in G.settings.data.keybinds.
//
//   G.input.down('dodge')     held this frame
//   G.input.pressed('slot1')  went down since last frame (mouse actions: only if pressed over the world)
//   G.input.released(a)       went up since last frame
//   G.input.consume(a)        swallow a press so later systems don't see it
//   G.input.ground            THREE.Vector3 world point under the cursor on the y=0 plane
//   G.input.mouse.overUI      cursor is over a UI element (world clicks are blocked)
//   G.input.alt               Alt held (show items)
import * as THREE from 'three';
import { G } from './G.js';

const PREVENT = new Set(['Tab', 'Space', 'AltLeft', 'AltRight', 'F1', 'F2', 'F3', 'F4', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backquote']);
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _ray = new THREE.Raycaster();

function isTextTarget(t) {
  if (!t || !t.tagName) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}

export class Input {
  /** @param {HTMLCanvasElement} canvas the WebGL canvas (the only "world" click target) */
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();          // held key codes (incl. MouseN while held anywhere)
    this.pressedCodes = new Set();  // went down this frame
    this.releasedCodes = new Set(); // went up this frame
    this.consumed = new Set();      // actions consumed this frame
    this.mouse = {
      x: 0, y: 0,                     // client px
      ndc: new THREE.Vector2(),
      inside: false,
      overUI: false,
      worldDown: [false, false, false], // pressed on the world and still held
      lastTarget: null,
    };
    this.wheel = 0;                 // accumulated wheel delta this frame (+ = zoom out)
    this.ground = new THREE.Vector3();
    this.groundValid = false;
    this.capture = null;            // rebinding capture callback
    this.enabled = true;
    this._codeToActions = new Map();
  }

  init() {
    const opt = { passive: false };
    window.addEventListener('keydown', (e) => this._onKeyDown(e), opt);
    window.addEventListener('keyup', (e) => this._onKeyUp(e), opt);
    window.addEventListener('mousedown', (e) => this._onMouseDown(e), opt);
    window.addEventListener('mouseup', (e) => this._onMouseUp(e), opt);
    window.addEventListener('mousemove', (e) => this._onMouseMove(e), { passive: true });
    window.addEventListener('wheel', (e) => this._onWheel(e), opt);
    window.addEventListener('contextmenu', (e) => { if (!isTextTarget(e.target)) e.preventDefault(); });
    window.addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
    document.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    this.rebuildMap();
    G.events.on('settings:changed', ({ key }) => { if (key === 'keybinds') this.rebuildMap(); });
  }

  /** Recompute code → actions lookup from settings keybinds. */
  rebuildMap() {
    this._codeToActions.clear();
    const kb = G.settings.data.keybinds;
    for (const id of Object.keys(kb)) {
      for (const code of kb[id]) {
        if (!this._codeToActions.has(code)) this._codeToActions.set(code, []);
        this._codeToActions.get(code).push(id);
      }
    }
  }

  /** Clear all held state (window blur, state transitions). */
  reset() {
    for (const c of this.keys) this.releasedCodes.add(c);
    this.keys.clear();
    this.mouse.worldDown[0] = this.mouse.worldDown[1] = this.mouse.worldDown[2] = false;
  }

  /**
   * Route the next key press to cb(code) instead of the action map (key rebinding).
   * opts.mouseTarget (Element): a mouse press is captured only when it lands on (or inside) that element — the
   * pending binding box. Any other mouse press (Done, ×, a tab, the veil, another binding) cancels the capture
   * (opts.onCancel()) and is handled normally, so a stray click can never become a binding.
   * Without mouseTarget, mouse presses are never captured (they cancel).
   */
  captureNext(cb, opts = {}) {
    this.capture = cb;
    this.captureTarget = opts.mouseTarget || null;
    this.captureCancel = opts.onCancel || null;
    this._captureT0 = performance.now();
  }

  /** Abort a pending capture (panel closed, click elsewhere). */
  cancelCapture() {
    if (!this.capture) return;
    const cancel = this.captureCancel;
    this.capture = null; this.captureTarget = null; this.captureCancel = null;
    cancel?.();
  }

  _bindings(action) { return G.settings.data.keybinds[action] || []; }

  /** Held this frame. Mouse bindings count only if the press started over the world. */
  down(action) {
    if (!this.enabled) return false;
    for (const code of this._bindings(action)) {
      if (code.startsWith('Mouse')) { if (this.mouse.worldDown[+code[5]]) return true; }
      else if (this.keys.has(code)) return true;
    }
    return false;
  }

  /** Pressed since last frame (and not consumed). */
  pressed(action) {
    if (!this.enabled || this.consumed.has(action)) return false;
    for (const code of this._bindings(action)) {
      if (this.pressedCodes.has(code)) {
        if (code.startsWith('Mouse') && !this._worldPressedThisFrame(code)) continue; // UI clicks never reach the world
        return true;
      }
    }
    return false;
  }

  released(action) {
    if (!this.enabled) return false;
    for (const code of this._bindings(action)) if (this.releasedCodes.has(code)) return true;
    return false;
  }

  /** Swallow an action press for the rest of this frame. */
  consume(action) { this.consumed.add(action); }

  /** Raw key state by code. */
  keyDown(code) { return this.keys.has(code); }
  keyPressed(code) { return this.pressedCodes.has(code); }

  get alt() { return this.keys.has('AltLeft') || this.keys.has('AltRight') || this.down('showItems'); }
  get shift() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  _worldPressedThisFrame(code) { return this._worldPressCodes && this._worldPressCodes.has(code); }

  _onKeyDown(e) {
    if (this.capture) {
      e.preventDefault();
      const cb = this.capture; this.capture = null; this.captureTarget = null; this.captureCancel = null;
      cb(e.code);
      return;
    }
    if (isTextTarget(e.target)) return;
    if (PREVENT.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (!this.keys.has(e.code)) this.pressedCodes.add(e.code);
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    if (this.keys.has(e.code)) this.releasedCodes.add(e.code);
    this.keys.delete(e.code);
    if (PREVENT.has(e.code) && !isTextTarget(e.target)) e.preventDefault();
  }

  _onMouseDown(e) {
    const code = 'Mouse' + e.button;
    if (this.capture) {
      const t = this.captureTarget;
      if (t && e.target instanceof Node && t.contains(e.target)) {
        e.preventDefault(); e.stopPropagation();
        // the second half of a double-click on the box is not a binding: keep waiting
        if (performance.now() - this._captureT0 < 400) return;
        // a mouse button pressed ON the pending binding box binds that button
        const cb = this.capture; this.capture = null; this.captureTarget = null; this.captureCancel = null;
        this._captureSwallowClickUntil = performance.now() + 600;
        cb(code);
        return;
      }
      // anywhere else (Done, ×, tabs, veil, another binding, the world): cancel and let the click do its job
      this.cancelCapture();
    }
    this._updateMousePos(e);
    const onWorld = e.target === this.canvas;
    this.mouse.overUI = !onWorld;
    this.keys.add(code);
    this.pressedCodes.add(code);
    if (onWorld && e.button <= 2) {
      this.mouse.worldDown[e.button] = true;
      (this._worldPressCodes ||= new Set()).add(code);
      if (e.button === 1) e.preventDefault(); // no autoscroll
    }
  }

  /** True right after a mouse button was captured as a binding (its trailing click must not restart capture). */
  get captureJustEnded() { return performance.now() < (this._captureSwallowClickUntil || 0); }

  _onMouseUp(e) {
    const code = 'Mouse' + e.button;
    if (this.keys.has(code)) this.releasedCodes.add(code);
    this.keys.delete(code);
    if (e.button <= 2) this.mouse.worldDown[e.button] = false;
  }

  _onMouseMove(e) {
    this._updateMousePos(e);
    this.mouse.inside = true;
    this.mouse.overUI = e.target !== this.canvas;
    this.mouse.lastTarget = e.target;
  }

  _updateMousePos(e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    const r = this.canvas.getBoundingClientRect();
    this.mouse.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  _onWheel(e) {
    if (e.ctrlKey) e.preventDefault(); // block page zoom
    if (e.target !== this.canvas) return; // let UI panels scroll
    e.preventDefault();
    let d = e.deltaY;
    if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= 400;
    this.wheel += d;
  }

  /** Per-frame: pick the ground point under the cursor. Called first in the frame. */
  update() {
    const cam = G.camera;
    if (!cam) return;
    _ray.setFromCamera(this.mouse.ndc, cam);
    this.groundValid = _ray.ray.intersectPlane(_plane, this.ground) !== null;
  }

  /** Project an arbitrary NDC to the ground plane (used by tests/tools). */
  pickGround(ndcX, ndcY, out = new THREE.Vector3()) {
    _ray.setFromCamera({ x: ndcX, y: ndcY }, G.camera);
    return _ray.ray.intersectPlane(_plane, out);
  }

  /** Clear per-frame edges. Called by the loop after rendering. */
  endFrame() {
    this.pressedCodes.clear();
    this.releasedCodes.clear();
    this.consumed.clear();
    if (this._worldPressCodes) this._worldPressCodes.clear();
    this.wheel = 0;
  }
}
