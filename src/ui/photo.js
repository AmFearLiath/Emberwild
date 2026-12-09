// Photo mode (Brief #29): free-fly camera (WASD + Q/E, hold a mouse button and drag to look, wheel = fly speed,
// Shift = fast), the whole HUD hidden, depth of field through the post chain's Bokeh pass with a small control panel
// (focus distance + aperture sliders, DOF on/off, focus on the hero / on the screen centre). Toggle with P while
// playing; P / Esc exit and restore the camera, HUD and post settings. Gameplay is frozen (state 'photo').
//
//   G.ui.photo.enter() · exit() · toggle() · active · setFocus(m) · setAperture(a) · setDOF(on) · heroDistance()
import * as THREE from 'three';
import { G, setState } from '../core/G.js';
import { el, injectCSS } from './dom.js';

const CSS = `
#photo-hint { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 60; pointer-events: none;
  font-size: 13px; color: rgba(235,225,200,.8); background: rgba(0,0,0,.45); padding: 6px 14px; border-radius: 2px; transition: opacity 1s; white-space: nowrap; max-width: 96vw; overflow: hidden; text-overflow: ellipsis; }
#photo-panel { position: fixed; right: 18px; top: 18px; z-index: 61; width: 250px; padding: 12px 14px 10px; pointer-events: auto;
  background: rgba(10,8,12,.72); border: 1px solid rgba(200,170,120,.35); color: #e6dcc8; font: 13px "Palatino Linotype", Palatino, Georgia, serif;
  box-shadow: 0 4px 18px rgba(0,0,0,.5); transition: opacity .4s; }
#photo-panel h3 { margin: 0 0 8px; font-weight: normal; letter-spacing: .25em; text-transform: uppercase; font-size: 12px; color: #d8c49a; }
#photo-panel label { display: block; margin: 7px 0 2px; font-size: 12px; color: #c8bba0; }
#photo-panel label span { float: right; color: #f0e6d0; font-variant-numeric: tabular-nums; }
#photo-panel input[type=range] { width: 100%; accent-color: #c89a50; }
#photo-panel .pp-row { display: flex; gap: 6px; margin-top: 9px; }
#photo-panel button { flex: 1; font-size: 12px; padding: 4px 6px; background: rgba(60,46,30,.8); color: #f0e2c4; border: 1px solid rgba(200,160,100,.45); cursor: pointer; }
#photo-panel button.on { background: rgba(130,90,40,.9); }
#photo-panel .pp-keys { margin-top: 8px; font-size: 11px; color: #a89c84; line-height: 1.45; }
`;

const _v = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class PhotoMode {
  constructor() { this.active = false; this.focus = 18; this.aperture = 0.0008; this.dof = true; this.maxblur = 0.012; this._drag = false; this.autoFocus = true; }

  init() {
    injectCSS('photo', CSS);
    this.hint = el('div', { id: 'photo-hint', class: 'hidden', text: 'PHOTO MODE · WASD / Q E fly · drag to look · wheel speed · G auto focus · F focus centre · [ ] focus · - = blur · H hide panel · P exit' });
    document.body.appendChild(this.hint);
    this._buildPanel();
  }

  _buildPanel() {
    const p = this.panel = el('div', { id: 'photo-panel', class: 'interactive hidden' });
    const slider = (label, min, max, step, get, set, fmt) => {
      const val = el('span', { text: '' });
      const input = el('input', { type: 'range', min, max, step });
      input.addEventListener('input', () => { set(+input.value); val.textContent = fmt(); });
      const lab = el('label', {}, [document.createTextNode(label), val]);
      p.append(lab, input);
      return { sync: () => { input.value = String(get()); val.textContent = fmt(); } };
    };
    p.appendChild(el('h3', { text: 'Photo mode' }));
    this.sFocus = slider('Focus distance', 1, 80, 0.1, () => this.focus, (v) => this.setFocus(v), () => `${this.focus.toFixed(1)} m${this.autoFocus ? ' · auto' : ''}`);
    // aperture slider on a 0..100 log scale
    const toA = (s) => 0.00005 * Math.pow(0.004 / 0.00005, s / 100);
    const fromA = (a) => Math.log(a / 0.00005) / Math.log(0.004 / 0.00005) * 100;
    this.sAp = slider('Aperture (blur)', 0, 100, 1, () => fromA(this.aperture), (v) => this.setAperture(toA(v)), () => `${Math.round(fromA(this.aperture))}%`);
    this.sSpeed = slider('Fly speed', 1, 60, 1, () => G.cam?.free?.speed || 10, (v) => { if (G.cam) G.cam.free.speed = v; }, () => `${Math.round(G.cam?.free?.speed || 10)} m/s`);
    const row = el('div', { class: 'pp-row' });
    this.bDof = el('button', { text: 'DOF on' });
    this.bDof.addEventListener('click', () => this.setDOF(!this.dof));
    const bHero = el('button', { text: 'Focus hero' });
    bHero.addEventListener('click', () => this.setFocus(this.heroDistance()));
    this.bAuto = el('button', { text: 'Auto focus' });
    this.bAuto.addEventListener('click', () => this.setAutoFocus(!this.autoFocus));
    const bCentre = el('button', { text: 'Focus centre' });
    bCentre.addEventListener('click', () => this.focusCentre());
    row.append(this.bDof, this.bAuto, bHero, bCentre);
    p.append(row, el('div', { class: 'pp-keys', html: 'WASD / Q E fly · Shift fast<br>drag the world to look · wheel = speed<br>G auto focus · [ ] focus · − = blur · F focus centre<br>H hide panel · P / Esc exit' }));
    // dragging a slider must not turn the camera
    p.addEventListener('mousedown', (e) => { this._drag = true; e.stopPropagation(); });
    window.addEventListener('mouseup', () => { this._drag = false; });
    document.body.appendChild(p);
  }

  _syncPanel() {
    this.sFocus.sync(); this.sAp.sync(); this.sSpeed.sync();
    this.bDof.textContent = this.dof ? 'DOF on' : 'DOF off';
    this.bDof.classList.toggle('on', this.dof);
    this.bAuto.classList.toggle('on', this.autoFocus);
  }

  toggle() { if (this.active) this.exit(); else this.enter(); }

  enter() {
    if (G.state !== 'playing' || this.active) return;
    if (G.demo?.active) G.demo.stop();
    this.active = true;
    this._prev = G.state;
    setState('photo');
    G.cam.freeCam(true);
    this._uiVis = document.getElementById('ui').style.visibility;
    document.getElementById('ui').style.visibility = 'hidden';
    this._plates = G.ui?.nameplates ? G.ui.nameplates.enabled : true;
    if (G.ui?.nameplates) G.ui.nameplates.enabled = false;
    this.autoFocus = true; this._lastT = 0;
    this.focus = Math.max(2, this.heroDistance());
    this._applyDOF();
    this.hint.classList.remove('hidden');
    this.hint.style.opacity = '1';
    this.panel.classList.remove('hidden');
    this.panel.style.opacity = '1';
    this._syncPanel();
    clearTimeout(this._ht);
    this._ht = setTimeout(() => { this.hint.style.opacity = '0'; }, 5000);
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    G.cam.freeCam(false);
    G.cam.snap();
    document.getElementById('ui').style.visibility = this._uiVis || '';
    if (G.ui?.nameplates) G.ui.nameplates.enabled = this._plates !== false;
    G.post.setDOF(false);
    this.hint.classList.add('hidden');
    this.panel.classList.add('hidden');
    setState('playing');
  }

  /** Camera → hero distance (focus target). */
  heroDistance() {
    const p = G.player;
    if (!p) return 18;
    return G.camera.position.distanceTo(_v.set(p.pos.x, 1.1, p.pos.z));
  }

  /** Distance to the ground point at the screen centre. */
  centreDistance() {
    _ray.setFromCamera({ x: 0, y: 0 }, G.camera);
    const hit = _ray.ray.intersectPlane(_plane, _v);
    return hit ? G.camera.position.distanceTo(hit) : 30;
  }

  /** Focus on the ground point at the screen centre (manual: turns auto focus off). */
  focusCentre() { this.setFocus(this.centreDistance()); }

  /** Auto focus target: the hero while he is in the middle of the frame, else the ground at the screen centre. */
  autoTarget() {
    const p = G.player;
    if (p) {
      _v.set(p.pos.x, 1.1, p.pos.z).project(G.camera);
      if (_v.z < 1 && Math.abs(_v.x) < 0.45 && Math.abs(_v.y) < 0.55) return this.heroDistance();
    }
    return this.centreDistance();
  }

  setAutoFocus(on) { this.autoFocus = !!on; if (this.active) this._syncPanel(); }

  setFocus(m, auto = false) { if (!auto && this.autoFocus) { this.autoFocus = false; this.bAuto?.classList.remove('on'); } this.focus = Math.max(0.5, Math.min(120, m)); this._applyDOF(); if (this.active) this.sFocus.sync(); }
  setAperture(a) { this.aperture = Math.max(0.00005, Math.min(0.004, a)); this._applyDOF(); if (this.active) this.sAp.sync(); }
  setDOF(on) { this.dof = !!on; this._applyDOF(); if (this.active) this._syncPanel(); }

  _applyDOF() {
    if (!this.active) return;
    G.post.setDOF(this.dof, { focus: this.focus, aperture: this.aperture, maxblur: this.maxblur });
  }

  update() {
    const inp = G.input;
    if (inp.pressed('photo')) { this.toggle(); return; }
    if (!this.active) return;
    if (inp.pressed('pause')) { inp.consume('pause'); this.exit(); return; }
    // the free camera turns while a mouse button is held: not while the button went down on the panel
    if (this._drag || inp.mouse.overUI) { G.cam.free.lastX = inp.mouse.x; G.cam.free.lastY = inp.mouse.y; }
    if (inp.keyDown('BracketLeft') || inp.keyPressed('BracketLeft')) this.setFocus(this.focus * 0.98);
    if (inp.keyDown('BracketRight') || inp.keyPressed('BracketRight')) this.setFocus(this.focus * 1.02);
    if (inp.keyPressed('Minus')) this.setAperture(this.aperture * 0.7);
    if (inp.keyPressed('Equal')) this.setAperture(this.aperture * 1.4);
    if (inp.keyPressed('KeyF')) this.focusCentre();
    if (inp.keyPressed('KeyG')) this.setAutoFocus(!this.autoFocus);
    // auto focus (default): ease the focus toward the hero / the screen centre while the camera flies
    const now = performance.now(), dt = this._lastT ? Math.min(0.1, (now - this._lastT) / 1000) : 0;
    this._lastT = now;
    if (this.autoFocus && dt > 0) {
      const tgt = Math.max(1, Math.min(120, this.autoTarget()));
      if (Math.abs(tgt - this.focus) > 0.05) this.setFocus(this.focus + (tgt - this.focus) * (1 - Math.exp(-dt * 6)), true);
    }
    if (inp.keyPressed('KeyH')) {
      const show = this.panel.style.opacity === '0';
      this.panel.style.opacity = show ? '1' : '0';
      this.panel.style.pointerEvents = show ? 'auto' : 'none';
      this.hint.style.opacity = show ? '1' : '0';
    }
    if (inp.wheel) this.sSpeed.sync();
  }
}
