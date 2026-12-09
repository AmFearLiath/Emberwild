// Live 3D hero portrait for the paper doll (pass-3 contract "portrait of the hero (live 3D render …)"): the REAL hero
// model (with everything equipped, idle animation running) is lent to a small portrait scene for one render per frame
// while the character panel is open — main WebGLRenderer, no second context:
//   1. model.root is moved into the portrait scene (warm key, ember rim, cool fill, smoky backdrop, glowing floor disc)
//      and rendered into an MSAA HalfFloat target, then put straight back (before the main frame renders);
//   2. that target is blitted (ACES + sRGB, like the game) into a corner of the default framebuffer, which is copied into
//      the panel's 2D canvas with drawImage — the main frame then overwrites the corner completely.
// Drag on the portrait to turn the camera around the hero.
import * as THREE from 'three';
import { G } from '../../core/G.js';

const DEG = Math.PI / 180;

function backdropTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0b0b0e'); g.addColorStop(0.55, '#1a1412'); g.addColorStop(0.8, '#2a160c'); g.addColorStop(1, '#0c0807');
  x.fillStyle = g; x.fillRect(0, 0, 256, 512);
  const r = x.createRadialGradient(128, 330, 10, 128, 330, 230);
  r.addColorStop(0, 'rgba(255,120,40,0.30)'); r.addColorStop(0.5, 'rgba(160,60,20,0.12)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = r; x.fillRect(0, 0, 256, 512);
  // drifting ash / smoke streaks
  let s = 7;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(${200 + rnd() * 55},${150 + rnd() * 60},${110 + rnd() * 60},${0.04 + rnd() * 0.08})`;
    x.beginPath(); x.arc(rnd() * 256, rnd() * 420, 0.6 + rnd() * 1.4, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const r = x.createRadialGradient(128, 128, 4, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,150,70,0.55)'); r.addColorStop(0.35, 'rgba(200,80,30,0.28)'); r.addColorStop(0.7, 'rgba(60,20,8,0.12)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = r; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(255,170,90,0.35)'; x.lineWidth = 2;
  x.beginPath(); x.arc(128, 128, 84, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = 'rgba(255,170,90,0.18)'; x.lineWidth = 1;
  x.beginPath(); x.arc(128, 128, 96, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    x.beginPath(); x.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); x.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class HeroPortrait {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'inv-portrait-canvas';
    this.ctx2d = this.canvas.getContext('2d');
    this.az = 22;            // degrees around the hero (0 = straight front)
    this.visible = false;
    this.renders = 0;
    this.lastMs = 0;
    this._ready = false;
    this._readyModel = null;
    this._build();
    this._bindDrag();
  }

  _build() {
    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.FogExp2(0x000000, 0);
    this.camera = new THREE.PerspectiveCamera(22, 0.6, 0.1, 40);
    s.add(new THREE.HemisphereLight(0xb8c4e0, 0x2a1810, 0.95));
    const key = new THREE.DirectionalLight(0xffe6c8, 2.6); key.position.set(-2.2, 3.4, 3.2); s.add(key);
    const rim = new THREE.DirectionalLight(0xff7a2a, 4.2); rim.position.set(2.6, 2.2, -2.8); s.add(rim);
    const rim2 = new THREE.DirectionalLight(0x6a8cff, 1.3); rim2.position.set(-2.8, 1.6, -2.4); s.add(rim2);
    const fill = new THREE.DirectionalLight(0xffc89a, 0.55); fill.position.set(2.5, 0.6, 2.5); s.add(fill);
    this.lights = [key, rim, rim2, fill];
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 14), new THREE.MeshBasicMaterial({ map: backdropTexture(), fog: false, depthWrite: false }));
    back.position.set(0, 1.4, -4.5);
    back.renderOrder = -10;
    this.backdrop = back;
    s.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshBasicMaterial({ map: floorTexture(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.005;
    floor.renderOrder = -5;
    s.add(floor);
    this.blitScene = new THREE.Scene();
    this.blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.blitMat = new THREE.MeshBasicMaterial({ map: null, depthTest: false, depthWrite: false, fog: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMat);
    q.frustumCulled = false;
    this.blitScene.add(q);
    this.rt = null;
  }

  _bindDrag() {
    let drag = null;
    this.canvas.addEventListener('mousedown', (e) => { if (e.button === 0) { drag = { x: e.clientX, az: this.az }; e.preventDefault(); } });
    window.addEventListener('mousemove', (e) => { if (drag) this.az = drag.az - (e.clientX - drag.x) * 0.5; });
    window.addEventListener('mouseup', () => { drag = null; });
  }

  /**
   * Warm up the hero's shader variants for this light rig and target without a frame hitch (async compile). Until it
   * finishes the portrait keeps its last image (or the placeholder).
   */
  prewarm() {
    const m = G.player && G.player.model;
    const r = G.renderer;
    if (!m || !r) return;
    this._ready = false;
    this._warmModel = m;
    if (!r.compileAsync) { this._ready = true; this._readyModel = m; return; }
    const token = (this._warmToken = (this._warmToken || 0) + 1);
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(256, 400, { type: THREE.HalfFloatType, samples: 4 });
    const prev = r.getRenderTarget();
    let p;
    try {
      r.setRenderTarget(this.rt);          // variants depend on the bound target (linear, no tone mapping)
      p = r.compileAsync(m.root, this.camera, this.scene);
    } catch (e) { p = Promise.resolve(); } finally { r.setRenderTarget(prev); }
    p.catch(() => {}).finally(() => { if (token === this._warmToken) { this._ready = true; this._readyModel = m; } });
  }

  /** Render the portrait into the 2D canvas (call once per frame BEFORE the main render, only while visible). */
  render() {
    const r = G.renderer;
    const p = G.player;
    const m = p && p.model;
    if (!r || !m || !m.root || !this.visible) return;
    if (this._warmModel !== m) this.prewarm();
    if (!this._ready || this._readyModel !== m) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    const t0 = performance.now();
    const glc = r.domElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.min(glc.width, Math.round(rect.width * dpr));
    const ph = Math.min(glc.height, Math.round(rect.height * dpr));
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    if (!this.rt || this.rt.width !== pw || this.rt.height !== ph) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4 });
    }
    // camera: full-body front 3/4, slight look-up
    const cam = this.camera;
    cam.aspect = pw / ph;
    const h = (m.meta && m.meta.height) || 1.85;
    const look = new THREE.Vector3(0, h * 0.5, 0);
    const dist = (h * 0.62) / Math.tan((cam.fov * DEG) / 2) + 0.4;
    const az = this.az * DEG;
    cam.position.set(Math.sin(az) * dist, h * 0.58, Math.cos(az) * dist);
    cam.lookAt(look);
    cam.updateProjectionMatrix();
    this.backdrop.position.set(-Math.sin(az) * 4.5, 1.4, -Math.cos(az) * 4.5);
    this.backdrop.lookAt(cam.position.x, 1.4, cam.position.z);

    // lend the hero model to the portrait scene (x-ray twins off), render, give it back
    const root = m.root;
    const parent = root.parent;
    const twins = [];
    root.traverse((o) => { if (o.userData && o.userData.xrayTwin && o.visible) { twins.push(o); o.visible = false; } });
    const prevRT = r.getRenderTarget();
    const prevAuto = r.autoClear;
    const prevShadow = r.shadowMap.enabled;
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const vp = r.getViewport(new THREE.Vector4());
    const sc = r.getScissor(new THREE.Vector4());
    const scOn = r.getScissorTest();
    try {
      this.scene.add(root);
      r.shadowMap.enabled = false;
      r.autoClear = true;
      r.setClearColor(0x050404, 1);
      r.setRenderTarget(this.rt);
      r.render(this.scene, cam);
      // blit (tone mapping + sRGB happen on the way to the screen) into the bottom-left corner of the drawing buffer
      this.blitMat.map = this.rt.texture;
      r.setRenderTarget(null);
      const pr = r.getPixelRatio();
      r.setViewport(0, 0, pw / pr, ph / pr);
      r.setScissor(0, 0, pw / pr, ph / pr);
      r.setScissorTest(true);
      r.autoClear = false;
      r.render(this.blitScene, this.blitCam);
      this.ctx2d.drawImage(glc, 0, glc.height - ph, pw, ph, 0, 0, pw, ph);
    } finally {
      if (parent) parent.add(root); else this.scene.remove(root);
      for (const o of twins) o.visible = true;
      r.setScissorTest(scOn);
      r.setScissor(sc);
      r.setViewport(vp);
      r.setRenderTarget(prevRT);
      r.autoClear = prevAuto;
      r.shadowMap.enabled = prevShadow;
      r.setClearColor(prevClear, prevAlpha);
    }
    this.renders++;
    this.lastMs = performance.now() - t0;
  }
}
