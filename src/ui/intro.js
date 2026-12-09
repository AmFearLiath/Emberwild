// Narrator intro (Brief #96): the lore text over a slow camera flight across the Wendelauen. Skippable.
import * as THREE from 'three';
import { G, setState } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';

const CSS = `
#intro { position: absolute; inset: 0; pointer-events: auto; cursor: default; }
#intro .bars::before, #intro .bars::after { content: ""; position: absolute; left: 0; right: 0; height: 9vh; background: #000; }
#intro .bars::before { top: 0; } #intro .bars::after { bottom: 0; }
#intro .line { position: absolute; left: 50%; bottom: 17vh; transform: translateX(-50%); width: min(980px, 88vw); text-align: center;
  font-family: var(--font-body); font-style: italic; font-size: clamp(24px, 1.85vw, 32px); line-height: 1.55; color: #f6ecd6;
  text-shadow: 0 0 18px rgba(0,0,0,.95), 0 0 6px rgba(0,0,0,.9), 0 2px 3px #000; opacity: 0; transition: opacity 1.1s ease;
  padding: 16px 48px; border-radius: 40px; background: radial-gradient(ellipse at center, rgba(4,4,6,.62) 0%, rgba(4,4,6,.42) 55%, rgba(4,4,6,0) 78%); }
#intro .line.show { opacity: 1; }
#intro .skip { position: absolute; right: 26px; bottom: calc(9vh + 14px); font-size: 13px; color: rgba(220,205,175,.55); letter-spacing: .08em; }
`;

export const INTRO_LINES = [
  'Beneath the meadows runs a current almost no one sees: the Weave, the living force of the world.',
  'Four hundred years ago it tore. They call it the Breaking. Cities fell, and the peoples above and below the stone sealed every road between them.',
  'Now the old nodes sleep beneath seals of stone and crystal, and the seals are crumbling.',
  'Where the ember leaks, the land withers. Beasts twist, old wardens wake, and a tower in the meadows chimes with no hand on the rope.',
  'In Wendelhain a herbalist named Aleit sits in front of her hut. She knows she does not have much time left.',
  'All her life she has kept something from her child. Today she means to say it.',
  'And somewhere beneath the meadows, someone is waiting for you to listen. He has been waiting a very long time.',
];

const WARM_KEY = new THREE.Color(0xffbf85), WARM_GND = new THREE.Color(0x6a4630), WARM_FOG = new THREE.Color(0x4e4239), WARM_TINT = new THREE.Color(1.06, 1.0, 0.92);

export class Intro {
  init() {
    injectCSS('intro', CSS);
    this.lineEl = el('div', { class: 'line' });
    this.skipEl = el('div', { class: 'skip', text: G.t?.('intro.skip') || 'Esc / Space / click — skip' });
    this.el = el('div', { id: 'intro', class: 'hidden' },
      el('div', { class: 'bars' }),
      this.lineEl,
      this.skipEl);
    document.getElementById('ui').appendChild(this.el);
    this.el.addEventListener('mousedown', () => this.finish());
  }

  get lines() {
    const loc = G.t?.('intro.lines');
    if (Array.isArray(loc) && loc.length) return loc;
    return INTRO_LINES;
  }

  /** Play the intro; resolves when finished or skipped. */
  play() {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this.active = true;
      setState('cinematic');
      if (this.skipEl) this.skipEl.textContent = G.t?.('intro.skip') || 'Esc / Space / click — skip';
      this.el.classList.remove('hidden');
      this.el.style.opacity = '1';
      this._cineLook(true);
      const path = G.world.area?.introPath;
      const dur = 30;
      if (path) {
        const keys = path.pos.map((p, i) => ({ pos: p, look: path.look[i], dur: dur / (path.pos.length - 1) }));
        this.cine = G.cam.cinematic(keys, () => this.finish(), { spline: true, duration: dur, ease: 'sine' });
      }
      this.t = 0; this.idx = -1;
      this.per = dur / this.lines.length;
    });
  }

  /** Cinematic look for the fly-over: a touch more exposure, a warmer key / hemi light (colour only, so the
   *  weather's per-frame intensity changes never fight it), and the gameplay rings (waypoint, shrines) hidden.
   *  Restored on finish with a short blend. */
  _cineLook(on) {
    const L = G.lights, r = G.renderer;
    if (on) {
      if (this._saved) return;
      this._saved = { exp: r.toneMappingExposure, key: L?.key?.color.clone(), sky: L?.hemi?.color.clone(), gnd: L?.hemi?.groundColor.clone(), hidden: [], pal: G.world?.palette,
        fog: G.scene.fog?.color.clone(), bg: G.scene.background?.isColor ? G.scene.background.clone() : null, tint: new THREE.Color(G.post?.grading?.tint ?? 0xffffff) };
      const s = this._saved;
      s.to = { exp: s.exp * 1.32, key: s.key?.clone().lerp(WARM_KEY, 0.65).multiplyScalar(1.6), sky: s.sky?.clone().multiplyScalar(1.22), gnd: s.gnd?.clone().lerp(WARM_GND, 0.4).multiplyScalar(1.35),
        fog: s.fog?.clone().lerp(WARM_FOG, 0.25), bg: s.bg?.clone().lerp(WARM_FOG, 0.25), tint: s.tint.clone().multiply(WARM_TINT) };
      this._applyLook(1);
      const rings = [...(G.waypoints?.here || []).map((h) => h.ring), ...(G.shrines?.list || []).map((rec) => rec.ring)];
      for (const o of rings) if (o && o.visible) { o.visible = false; s.hidden.push(o); }
      return;
    }
    const s = this._saved;
    if (!s) return;
    for (const o of s.hidden) o.visible = true;
    const t0 = performance.now();
    const step = () => {
      if (this._saved !== s) return;
      if (G.world?.palette !== s.pal) { this._saved = null; return; } // a new area applied its own palette
      const k = Math.min(1, (performance.now() - t0) / 600);
      this._applyLook(1 - k);
      if (k < 1) requestAnimationFrame(step); else this._saved = null;
    };
    requestAnimationFrame(step);
  }

  _applyLook(k) {
    const s = this._saved, L = G.lights;
    if (!s) return;
    G.renderer.toneMappingExposure = s.exp + (s.to.exp - s.exp) * k;
    if (s.key && L?.key) L.key.color.copy(s.key).lerp(s.to.key, k);
    if (s.sky && L?.hemi) L.hemi.color.copy(s.sky).lerp(s.to.sky, k);
    if (s.gnd && L?.hemi) L.hemi.groundColor.copy(s.gnd).lerp(s.to.gnd, k);
    if (s.fog && G.scene.fog) G.scene.fog.color.copy(s.fog).lerp(s.to.fog, k);
    if (s.bg && G.scene.background?.isColor) G.scene.background.copy(s.bg).lerp(s.to.bg, k);
    G.post?.setGrading?.({ tint: s.tint.clone().lerp(s.to.tint, k) });
  }

  update(realDt) {
    if (!this.active) return;
    const inp = G.input;
    if (inp.pressed('pause') || inp.keyPressed('Space') || inp.keyPressed('Enter')) { inp.consume('pause'); this.finish(); return; }
    this.t += realDt;
    const lines = this.lines;
    const i = Math.min(lines.length - 1, Math.floor(this.t / this.per));
    if (i !== this.idx) {
      this.idx = i;
      this.lineEl.classList.remove('show');
      setTimeout(() => { if (!this.active) return; this.lineEl.textContent = lines[i]; this.lineEl.classList.add('show'); }, this.idx === 0 ? 300 : 700);
    }
    if (this.t > this.per * lines.length + 1.5) this.finish();
  }

  async finish() {
    if (!this.active) return;
    this.active = false;
    // hold the last cinematic pose while the intro fades (stopping the cinematic alone would drop the camera
    // into the gameplay follow view of the empty spawn road for the fade); the next screen sets its own camera
    const pos = G.camera.position.clone(), look = G.cam.focus.clone(), fov = G.camera.fov;
    if (this.cine) { this.cine.stop(); this.cine = null; }
    G.cam.setManual(pos, look, fov);
    G.camera.fov = fov; G.camera.updateProjectionMatrix(); // stopCinematic reset the fov for this frame
    this.lineEl.classList.remove('show');
    this._cineLook(false);
    await fade(this.el, false, 500);
    const r = this._resolve; this._resolve = null;
    r?.();
  }
}
