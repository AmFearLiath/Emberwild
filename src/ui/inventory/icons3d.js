// Item icons rendered from the real 3D meshes (Brief #81, pass-3 contract "real item art, not text"): each item's
// equipment.glb node (item.visual.model, incl. the ground-only drop_* meshes for gloves / boots / belt / ring / amulet),
// tinted by item.visual.tint, is rendered ONCE with the MAIN WebGLRenderer into an MSAA render target (no second WebGL
// context), tone-mapped (ACES + sRGB, like the game) into an 8-bit target, read back and cached as a data URL sized to the
// item's cell footprint (96 px per cell = 2× the 48 px design cell). Nice 3/4 view, warm key light, ember rim light,
// soft drop shadow. Requests are queued and rendered within a small per-frame budget.
//
//   const icons = new ItemIconRenderer();  icons.apply(imgEl, item)  // sets img.src now or when ready
//   icons.get(item) → {url|null, state}   icons.request(modelId, tint, w, h, cb)   icons.update()  (each frame)
//   icons.silhouette(modelId, w, h) → Promise<url>  (engraved empty-slot glyph)
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { getItemIcon } from '../../items/itemIcons.js';
import { thumb, thumbNow } from './thumbs.js';
import { PARTS, partFile, partLook } from '../../data/hero/parts.js';
import { createDyeMaterial } from '../../entities/hero/dye.js';

const EQUIP_GLB = 'assets/models/equipment.glb';
export const ICON_CELL_PX = 96;
const BUDGET_MS = 7;
const DEG = Math.PI / 180;

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = `
uniform sampler2D tSrc; uniform float exposure; varying vec2 vUv;
vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= exposure / 0.6; c = I * c; c = RRTAndODTFit(c); c = O * c; return clamp(c, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }
void main() {
  vec4 t = texture2D(tSrc, vUv);
  float a = clamp(t.a, 0.0, 1.0);
  vec3 c = a > 0.002 ? t.rgb / a : vec3(0.0);
  gl_FragColor = vec4(toSRGB(aces(max(c, vec3(0.0)))), a);
}`;

/**
 * fix round (feel: "a legendary looks no different from a common of the same base"): rarity halo around the rendered
 * silhouette — faint for magic / rare, a strong ember glow plus a molten sheen over the item for legendary / unique.
 */
export const RARITY_GLOW = {
  magic: { col: '#5a7cff', a: 0.55, blur: 5, sheen: 0 },
  rare: { col: '#ffb400', a: 0.7, blur: 6, sheen: 0.12 },
  legendary: { col: '#ff5a10', a: 1, blur: 9, sheen: 0.42, hot: '#ffd27a' },
  unique: { col: '#e8b85a', a: 1, blur: 9, sheen: 0.36, hot: '#fff0c0' },
};
function glowify(src, g) {
  const W = src.width, H = src.height;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const sil = mk(), sx = sil.getContext('2d');
  sx.drawImage(src, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = g.col; sx.fillRect(0, 0, W, H);
  const out = mk(), x = out.getContext('2d');
  x.filter = `blur(${g.blur}px)`;
  x.globalAlpha = g.a; x.drawImage(sil, 0, 0);
  if (g.a >= 1) x.drawImage(sil, 0, 0);
  x.filter = 'none'; x.globalAlpha = 1;
  x.drawImage(src, 0, 0);
  if (g.sheen > 0) {
    // molten sheen: rarity colour rising from the bottom of the item, a hot rim along the top edge
    const sh = mk(), hx = sh.getContext('2d');
    hx.drawImage(src, 0, 0);
    hx.globalCompositeOperation = 'source-atop';
    const gr = hx.createLinearGradient(0, H, W * 0.35, 0);
    gr.addColorStop(0, g.col); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, g.hot || g.col);
    hx.fillStyle = gr; hx.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'screen';
    x.globalAlpha = g.sheen;
    x.drawImage(sh, 0, 0);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  return out;
}

/** Per-model pose + framing. Rotations in degrees, applied as Euler XYZ on a holder around the mesh. */
// Helden-Teile (Kleidung am Körper, Ruheform = T-Haltung): Blickwinkel je Platz; half = nur die linke Hälfte (ein Handschuh, ein Stiefel)
const PART_POSE = {
  helm: { rot: [10, 32, 0], pad: 0.1 }, chest: { rot: [4, 24, 0], pad: 0.06 }, legs: { rot: [4, 22, 0], pad: 0.06 },
  boots: { half: true, rot: [16, -40, 0], pad: 0.1 }, gloves: { half: true, rot: [70, 0, 90], pad: 0.12 },
  shoulders: { rot: [16, 0, 0], pad: 0.1 }, belt: { rot: [24, 0, 0], pad: 0.06 },
};
const partKey = (dye) => (Array.isArray(dye) ? dye.join(',') : '');

function poseFor(id, w, h) {
  const part = PARTS[id];
  if (part) {
    if (part.rigid) return { part: true, pre: [0, 0, 0], rot: [-6, 24, w === h ? -42 : (h >= 4 ? -24 : -12)], pad: h >= 4 ? 0.06 : 0.1 };
    return { part: true, ...(PART_POSE[part.slot] || { rot: [8, 24, 0], pad: 0.1 }) };
  }
  if (id.startsWith('wpn_')) {
    // quadratische Kachel: Waffen liegen schräg und füllen so das ganze Feld
    if (w === h) return { pre: [0, 90, 0], rot: [-6, 24, -42], pad: 0.04 };
    const twoH = h >= 4;
    // blade +Y, edge +Z: turn the flat of the blade to the camera, a little 3/4 twist, diagonal for 2×4 cells
    return { pre: [0, 90, 0], rot: [-6, 24, twoH ? -24 : (h <= 2 ? -14 : -9)], pad: twoH ? 0.06 : 0.1 };
  }
  if (id.startsWith('shield_')) return { pre: [0, 0, 0], rot: [-8, -24, 0], pad: 0.12 };
  if (id.startsWith('helm_')) return { pre: [0, 0, 0], rot: [12, 34, 0], pad: 0.12 };
  if (id.startsWith('chest_')) return { pre: [0, 0, 0], rot: [6, 28, 0], pad: 0.1 };
  if (id.startsWith('shoulder_')) return { pair: true, pre: [0, 0, 0], rot: [16, 0, 0], pad: 0.1 };
  if (id === 'drop_belt') return { drop: true, rot: [24, 0, 0], pad: 0.06 };
  if (id === 'drop_ring') return { drop: true, rot: [30, 25, 0], pad: 0.16 };
  if (id === 'drop_amulet') return { drop: true, rot: [70, 0, 0], pad: 0.12 };
  if (id === 'drop_gloves' || id === 'drop_boots') return { drop: true, rot: [38, -22, 0], pad: 0.1 };
  if (id.startsWith('gold_pile')) return { drop: true, rot: [38, 0, 0], pad: 0.1 };
  return { drop: true, rot: [34, -18, 0], pad: 0.12 };
}

/** Nur Dreiecke mit x > 0 (linke Körperhälfte der Figur): ein Handschuh / Stiefel statt eines Paars im T-Abstand. */
function halfGeometry(src) {
  const pos = src.attributes.position, idx = src.index;
  if (!idx) return src;
  const keep = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (pos.getX(a) + pos.getX(b) + pos.getX(c) > 0) keep.push(a, b, c);
  }
  const g = src.clone();
  g.setIndex(keep);
  return g;
}

export class ItemIconRenderer {
  constructor() {
    this.cache = new Map();     // key → {key, url, canvas, state: 'queued'|'ready'|'failed', waiters: []}
    this.queue = [];
    this.gltf = null;
    this._libP = null;
    this.tinted = new Map();    // material uuid|tint → clone
    this.rts = new Map();       // `${w}x${h}` → {a, b}
    this.renders = 0;
    this.msTotal = 0;
    this.inflight = 0;
    this._initScene();
  }

  _initScene() {
    const s = this.scene = new THREE.Scene();
    const cam = this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
    s.add(cam);
    // lights ride with the camera (view-space rig): warm key upper-left, ember rim behind-right, cool fill right
    s.add(new THREE.HemisphereLight(0xdfe6ff, 0x2e2420, 1.2));
    const key = new THREE.DirectionalLight(0xffeedc, 2.7); key.position.set(-0.7, 1.0, 1.0); cam.add(key); key.target.position.set(0, 0, -5); cam.add(key.target);   // fix round: warmer key
    const rim = new THREE.DirectionalLight(0xff9448, 2.7); rim.position.set(1.0, 0.55, -0.9); cam.add(rim); rim.target.position.set(0, 0, -5); cam.add(rim.target);
    const fill = new THREE.DirectionalLight(0x9cb8ff, 1.0); fill.position.set(1.0, -0.2, 0.6); cam.add(fill); fill.target.position.set(0, 0, -5); cam.add(fill.target);
    // scene → roll (view-space Z roll) → holder (3/4 turn, YXZ) → posed meshes
    this.roll = new THREE.Group();
    this.holder = new THREE.Group();
    this.roll.add(this.holder);
    s.add(this.roll);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tSrc: { value: null }, exposure: { value: 1.12 } }, depthTest: false, depthWrite: false, transparent: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.quadMat);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  /** Load equipment.glb (shared GLB cache). */
  loadLibrary() {
    if (!this._libP) {
      this._libP = (G.assets && G.assets.has(EQUIP_GLB) ? G.assets.loadGLB(EQUIP_GLB) : Promise.reject(new Error('equipment.glb missing')))
        .then((g) => { this.gltf = g; return g; })
        .catch((e) => { console.warn('[icons3d] no equipment meshes, icons fall back to glyphs', e?.message || e); this.gltf = null; this._failed = true; return null; });
    }
    return this._libP;
  }

  keyOf(model, tint, w, h, glow) { return `${model || 'none'}|${tint || ''}|${w}x${h}${glow ? '|' + glow : ''}`; }

  /** Cache entry for an item (queues a render when missing). */
  get(item, cb) {
    if (!item) return { key: 'none', url: null, state: 'failed', waiters: [] };
    const icon2d = PARTS[item.visual?.model] ? null : getItemIcon(item);
    if (icon2d) {
      thumb(icon2d);
      const e = { key: icon2d, url: icon2d, state: 'ready', waiters: [] };
      if (cb) cb(e);
      return e;
    }
    const v = item && item.visual || {};
    return this.request(v.model, PARTS[v.model] ? partKey(v.dye) : v.tint, 2, 2, cb, item && RARITY_GLOW[item.rarity] ? item.rarity : null);
  }

  /** glow: a rarity id from RARITY_GLOW (magic … unique) → a rarity-coloured halo (+ ember sheen for legendary / unique). */
  request(model, tint, w, h, cb, glow = null) {
    const key = this.keyOf(model, tint, w, h, glow);
    let e = this.cache.get(key);
    if (!e) {
      e = { key, model, tint, w, h, glow, url: null, canvas: null, state: 'queued', waiters: [] };
      this.cache.set(key, e);
      this.loadLibrary();
      if (PARTS[model]) this._loadPart(model).then((ok) => { if (ok) this.queue.push(e); else this._resolve(e, null, 'failed'); });
      else this.queue.push(e);
    }
    if (cb) { if (e.state === 'ready' || e.state === 'failed') cb(e); else e.waiters.push(cb); }
    return e;
  }

  /** Point an <img> at the item's icon (now, or as soon as it is rendered). */
  apply(img, item) {
    if (!img || !item) return;
    const icon2d = PARTS[item.visual?.model] ? null : getItemIcon(item);
    if (icon2d) {
      img.dataset.iconKey = icon2d;
      const show = (u) => { if (img.dataset.iconKey !== icon2d) return; if (img.src !== u) img.src = u; img.classList.remove('pending'); };
      const now = thumbNow(icon2d);
      if (now) show(now); else { img.classList.add('pending'); thumb(icon2d).then(show); }
      return;
    }
    const e = this.get(item);
    img.dataset.iconKey = e.key;
    if (e.state === 'ready') { if (img.src !== e.url) img.src = e.url; img.classList.remove('pending'); return; }
    img.classList.add('pending');
    e.waiters.push((done) => {
      if (img.dataset.iconKey !== done.key) return;
      if (done.url) { img.src = done.url; img.classList.remove('pending'); }
    });
  }

  /**
   * Render queued icons within the frame budget (call once per frame). The pixels come back through an async PBO
   * read (readRenderTargetPixelsAsync), so a busy GPU never stalls the frame; shaders are compiled async first.
   */
  update() {
    if (!this.queue.length) return;
    if (!this.gltf) {
      if (this._failed) for (const e of this.queue.splice(0)) this._resolve(e, null, 'failed');
      return;
    }
    if (!this._warm) { this._warmUp(); return; }
    const t0 = performance.now();
    let n = 0;
    while (this.queue.length && this.inflight < 8 && (n === 0 || performance.now() - t0 < BUDGET_MS)) {
      this._renderAsync(this.queue.shift());
      n++;
    }
    this.msTotal += performance.now() - t0;
  }

  /** Compile every equipment material + the tone-map quad for the icon targets without blocking a frame. */
  _warmUp() {
    if (this._warming) return;
    this._warming = true;
    const r = G.renderer;
    const mats = new Set();
    this.gltf.scene.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m); });
    const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const tmp = new THREE.Group();
    for (const m of mats) tmp.add(new THREE.Mesh(geo, m));
    this.holder.add(tmp);
    const t = this._targets(ICON_CELL_PX, ICON_CELL_PX);
    const prev = r.getRenderTarget();
    const done = () => { this.holder.remove(tmp); geo.dispose(); this._warm = true; this._warming = false; };
    try {
      // program variants depend on the bound target (no tone mapping / linear output into render targets)
      r.setRenderTarget(t.a);
      const p1 = r.compileAsync ? r.compileAsync(this.scene, this.camera) : Promise.resolve();
      r.setRenderTarget(t.b);
      const p2 = r.compileAsync ? r.compileAsync(this.quadScene, this.quadCam) : Promise.resolve();
      r.setRenderTarget(prev);
      Promise.all([p1, p2]).catch(() => {}).finally(done);
    } catch (e) { r.setRenderTarget(prev); done(); }
  }

  _renderAsync(e) {
    let job = null;
    try { job = this._renderToTarget(e.model, e.tint, e.w, e.h); } catch (err) { console.warn('[icons3d] render failed', e.key, err); }
    if (!job) { this._resolve(e, null, 'failed'); return; }
    this.inflight++;
    const r = G.renderer;
    const read = r.readRenderTargetPixelsAsync
      ? r.readRenderTargetPixelsAsync(job.rt, 0, 0, job.pw, job.ph, job.buf)
      : Promise.resolve(r.readRenderTargetPixels(job.rt, 0, 0, job.pw, job.ph, job.buf));
    read.then(() => this._resolve(e, this._toCanvas(job.buf, job.pw, job.ph), 'ready'))
      .catch((err) => { console.warn('[icons3d] readback failed', e.key, err); this._resolve(e, null, 'failed'); })
      .finally(() => { job.rt.dispose(); this.inflight--; });
  }

  _resolve(e, canvas, state) {
    if (canvas && e.glow && RARITY_GLOW[e.glow]) { try { canvas = glowify(canvas, RARITY_GLOW[e.glow]); } catch (err) { /* plain icon */ } }
    e.canvas = canvas;
    e.url = canvas ? canvas.toDataURL('image/png') : null;
    e.state = state;
    const ws = e.waiters.splice(0);
    for (const w of ws) { try { w(e); } catch (err) { console.error(err); } }
  }

  /** Engraved silhouette of a model (empty paper-doll slot glyph). */
  silhouette(model, w, h) {
    return new Promise((resolve) => {
      this.request(model, null, w, h, (e) => {
        if (!e.canvas) return resolve(null);
        const W = e.canvas.width, H = e.canvas.height;
        // solid mask of the shape (alpha only), then an embossed bronze-iron engraving: dark rim up-left, catch light
        // down-right, a muted metal fill — reads clearly on the dark slot well without competing with real items
        const tint = (col) => {
          const m = document.createElement('canvas');
          m.width = W; m.height = H;
          const mx = m.getContext('2d');
          mx.drawImage(e.canvas, 0, 0);
          mx.globalCompositeOperation = 'source-in';
          mx.fillStyle = col;
          mx.fillRect(0, 0, W, H);
          return m;
        };
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const x = c.getContext('2d');
        x.globalAlpha = 1;
        x.drawImage(tint('rgba(0,0,0,0.85)'), -3, -3);
        x.drawImage(tint('rgba(210,170,120,0.30)'), 3, 3);
        const fill = tint('#000');
        const fx = fill.getContext('2d');
        fx.globalCompositeOperation = 'source-in';
        const g = fx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, 'rgba(120,98,76,0.62)'); g.addColorStop(1, 'rgba(58,46,36,0.62)');
        fx.fillStyle = g; fx.fillRect(0, 0, W, H);
        x.drawImage(fill, 0, 0);
        resolve(c.toDataURL('image/png'));
      });
    });
  }

  // ------------------------------------------------------------------------------------------------ rendering
  _node(id) {
    const root = this.gltf && this.gltf.scene;
    return root ? root.getObjectByName(id) : null;
  }

  _materialFor(mat, tint) {
    if (!tint || !mat || !/body/i.test(mat.name || '')) return mat;
    const k = mat.uuid + '|' + tint;
    let m = this.tinted.get(k);
    if (!m) {
      m = mat.clone();
      m.color = m.color ? m.color.clone().multiply(new THREE.Color(tint)) : new THREE.Color(tint);
      this.tinted.set(k, m);
    }
    return m;
  }

  /** Teil-GLB laden (männlicher Körper als Vorlage für das Symbol). */
  _loadPart(id) {
    this.parts = this.parts || new Map();
    let p = this.parts.get(id);
    if (!p) {
      p = G.assets.loadGLB(partFile(id, 'm'), { force: true }).then((g) => { p.gltf = g; return true; }).catch(() => false);
      this.parts.set(id, p);
    }
    return p;
  }

  /** Ruheform eines Teils als einfache Meshes mit Färbematerial (bei half nur die linke Körperhälfte). */
  _partClone(id, tint) {
    const g = this.parts?.get(id)?.gltf;
    if (!g) return null;
    const pose = poseFor(id, 2, 2);
    this.partMats = this.partMats || new Map();
    const mk = id + '|' + (tint || '');
    let mat = this.partMats.get(mk);
    if (!mat) { mat = createDyeMaterial(partLook(id, tint ? { dye: tint.split(',') } : null)); this.partMats.set(mk, mat); }
    const out = new THREE.Group();
    g.scene.traverse((m) => {
      if (!m.isMesh) return;
      let geo = m.geometry;
      if (pose.half) {
        const key = '_half';
        geo = geo.userData[key] || (geo.userData[key] = halfGeometry(geo));
      }
      const mesh = new THREE.Mesh(geo, mat);
      if (PARTS[id].rigid) mesh.applyMatrix4(m.matrixWorld);
      mesh.frustumCulled = false;
      out.add(mesh);
    });
    return out;
  }

  _clone(id, tint) {
    if (PARTS[id]) return this._partClone(id, tint);
    const node = this._node(id);
    if (!node) return null;
    const o = node.clone(true);
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.material = Array.isArray(m.material) ? m.material.map((x) => this._materialFor(x, tint)) : this._materialFor(m.material, tint);
      m.castShadow = false; m.receiveShadow = false;
      m.frustumCulled = false;
    });
    return o;
  }

  _build(model, tint, w, h) {
    const holder = this.holder;
    holder.clear();
    holder.rotation.set(0, 0, 0);
    holder.position.set(0, 0, 0);
    const pose = poseFor(model || '', w, h);
    const inner = new THREE.Group();
    holder.add(inner);
    if (pose.pair) {
      // pauldrons: both halves, spread like on the shoulders, seen from the front
      const base = String(model).replace(/_[LR]$/, '');
      const L = this._clone(base + '_L', tint), R = this._clone(base + '_R', tint);
      if (!L && !R) return null;
      for (const [o, sx] of [[L, -1], [R, 1]]) {
        if (!o) continue;
        const b = new THREE.Box3().setFromObject(o, true);
        const g = new THREE.Group();
        g.add(o);
        o.position.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2);
        g.position.x = sx * ((b.max.x - b.min.x) * 0.5 + 0.015);
        g.rotation.y = -sx * 18 * DEG;
        inner.add(g);
      }
    } else {
      const o = this._clone(model, tint);
      if (!o) return null;
      if (pose.drop) {
        const ex = this._node(model)?.userData || {};
        const r = ex.drop_rot || [0, 0, 0];
        o.rotation.set(r[0], r[1], r[2]);
      } else if (pose.pre) {
        o.rotation.set(pose.pre[0] * DEG, pose.pre[1] * DEG, pose.pre[2] * DEG);
      }
      inner.add(o);
    }
    holder.rotation.set(pose.rot[0] * DEG, pose.rot[1] * DEG, 0, 'YXZ');
    this.roll.rotation.set(0, 0, (pose.rot[2] || 0) * DEG);
    return pose;
  }

  _unbuild() {
    this.holder.clear();
  }

  _targets(pw, ph) {
    const k = pw + 'x' + ph;
    let t = this.rts.get(k);
    if (!t) {
      t = {
        a: new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }),
        b: new THREE.WebGLRenderTarget(pw, ph, { type: THREE.UnsignedByteType, depthBuffer: false }),
      };
      this.rts.set(k, t);
    }
    return t;
  }

  /** Fit the ortho camera tightly around the posed meshes (true vertex bounds in view space). */
  _frame(w, h, pad) {
    const cam = this.camera;
    cam.position.set(0, 0, 10);
    cam.quaternion.identity();
    cam.updateMatrixWorld(true);
    this.scene.updateMatrixWorld(true);
    const inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const v = new THREE.Vector3();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    this.scene.traverse((m) => {
      if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
      const p = m.geometry.attributes.position;
      const step = Math.max(1, Math.floor(p.count / 1500));
      for (let i = 0; i < p.count; i += step) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
        if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
        if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
      }
    });
    if (!Number.isFinite(minX)) return false;
    const A = w / h;
    const bw = Math.max(1e-3, maxX - minX), bh = Math.max(1e-3, maxY - minY);
    let hw, hh;
    if (bw / bh > A) { hw = bw / 2 * (1 + pad * 2); hh = hw / A; } else { hh = bh / 2 * (1 + pad * 2); hw = hh * A; }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    cam.left = cx - hw; cam.right = cx + hw; cam.top = cy + hh; cam.bottom = cy - hh;
    cam.near = Math.max(0.01, -maxZ - 1); cam.far = -minZ + 1;
    cam.updateProjectionMatrix();
    return true;
  }

  _renderToTarget(model, tint, w, h) {
    const r = G.renderer;
    if (!r || !model) return null;
    const pose = this._build(model, tint, w, h);
    if (!pose) { this._unbuild(); return null; }
    if (!this._frame(w, h, pose.pad)) { this._unbuild(); return null; }
    const pw = w * ICON_CELL_PX, ph = h * ICON_CELL_PX;
    const t = this._targets(pw, ph);
    const out = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.UnsignedByteType, depthBuffer: false });
    // save renderer state
    const prevRT = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    const prevAuto = r.autoClear;
    const prevShadow = r.shadowMap.enabled;
    try {
      r.shadowMap.enabled = false;
      r.autoClear = true;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(t.a);
      r.clear(true, true, false);
      r.render(this.scene, this.camera);
      this.quadMat.uniforms.tSrc.value = t.a.texture;
      r.setRenderTarget(out);
      r.clear(true, false, false);
      r.render(this.quadScene, this.quadCam);
    } finally {
      r.setRenderTarget(prevRT);
      r.setClearColor(prevClear, prevAlpha);
      r.autoClear = prevAuto;
      r.shadowMap.enabled = prevShadow;
      this._unbuild();
    }
    this.renders++;
    return { rt: out, pw, ph, buf: new Uint8Array(pw * ph * 4) };
  }

  /** Flip the rows into a 2D canvas and add a soft drop shadow. */
  _toCanvas(buf, pw, ph) {
    const raw = document.createElement('canvas');
    raw.width = pw; raw.height = ph;
    const rx = raw.getContext('2d');
    const img = rx.createImageData(pw, ph);
    const row = pw * 4;
    for (let y = 0; y < ph; y++) img.data.set(buf.subarray((ph - 1 - y) * row, (ph - y) * row), y * row);
    rx.putImageData(img, 0, 0);
    const out = document.createElement('canvas');
    out.width = pw; out.height = ph;
    const ox = out.getContext('2d');
    ox.shadowColor = 'rgba(0,0,0,0.85)';
    ox.shadowBlur = 10;
    ox.shadowOffsetY = 4;
    ox.drawImage(raw, 0, 0);
    return out;
  }

  /** Debug: render an arbitrary list of models into one contact sheet data URL. */
  async sheet(models, cell = 48) {
    await this.loadLibrary();
    const entries = models.map(([m, w, h, tint]) => this.request(m, tint || null, w, h));
    while (entries.some((e) => e.state === 'queued')) { this.update(); await new Promise((r) => setTimeout(r, 0)); }
    return entries.map((e) => ({ key: e.key, ok: e.state === 'ready' }));
  }
}
