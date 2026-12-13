// Bilder der Bauwerke für den Baukatalog.
//
// Für jeden festen Bauplan liegt ein fertiges Bild unter assets/thumbnails/buildings/<id>.webp (erzeugt mit
// tools/build_thumbs.js, siehe dort). So muss der Katalog keine Modelle laden. Nur was es nicht fertig geben kann,
// wird im Spiel aufgenommen: eigene Entwürfe, gefärbte Bauwerke und die drehbare Ansicht im Bauplanblatt.
//
//   previewURL(bp)                          fertiges Bild oder null
//   buildPreview.shoot(bp, {w, h, yaw, tint}) → Promise<canvas|null>
import * as THREE from 'three';
import { G } from '../core/G.js';
import { getBlueprintAssetPaths, buildBlueprintMeshes } from './buildingBlueprints.js';
import { preloadKits } from './common.js';

export const PREVIEW_W = 480;
export const PREVIEW_H = 360;
export const PREVIEW_YAW = -0.62;
const PITCH = 0.5;
const DIR = 'assets/thumbnails/buildings/';
/** Wird beim Neuerzeugen der Bilder erhöht, damit kein altes Bild aus dem Cache kommt. */
const VERSION = 2;

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FRAG = `
uniform sampler2D tSrc; uniform float exposure; varying vec2 vUv;
vec3 fit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
void main() {
  vec4 t = texture2D(tSrc, vUv);
  float a = clamp(t.a, 0.0, 1.0);
  vec3 c = a > 0.002 ? max(t.rgb / a, vec3(0.0)) : vec3(0.0);
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = clamp(O * fit(I * (c * exposure / 0.6)), 0.0, 1.0);
  c = mix(pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
  gl_FragColor = vec4(c, a);
}`;

/** Adresse des fertigen Bildes; eigene Entwürfe haben keines. */
export function previewURL(bp) {
  return bp && !bp.isCustomBlueprint ? `${DIR}${bp.id}.webp?v=${VERSION}` : null;
}

class BuildPreview {
  constructor() {
    this.scene = null;
    this._model = null;     // {key, group}: zuletzt aufgebautes Bauwerk, damit Drehen nichts neu baut
    this._chain = Promise.resolve();
  }

  _init() {
    if (this.scene) return;
    const s = this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    s.add(new THREE.HemisphereLight(0xcfd8ff, 0x6a5238, 1.5));
    const key = this.key = new THREE.DirectionalLight(0xffe2bd, 3.1);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04;
    const rim = new THREE.DirectionalLight(0xff9a55, 1.1); rim.position.set(6, 5, -8);
    const fill = new THREE.DirectionalLight(0xa9c0ff, 0.7); fill.position.set(8, 4, 8);
    s.add(key, key.target, rim, rim.target, fill, fill.target);
    this.turn = new THREE.Group();
    s.add(this.turn);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tSrc: { value: null }, exposure: { value: 1.1 } }, depthTest: false, depthWrite: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.quadMat);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  /** Eine Aufnahme; mehrere laufen nacheinander. `wanted()` darf eine überholte Aufnahme noch abbestellen. */
  shoot(bp, opts = {}) {
    const job = this._chain.then(() => (opts.wanted && !opts.wanted() ? null : this._shoot(bp, opts)));
    this._chain = job.catch(() => {});
    return job.catch((e) => { console.warn('[buildPreview]', bp?.id, e); return null; });
  }

  async _shoot(bp, { w = PREVIEW_W, h = PREVIEW_H, yaw = PREVIEW_YAW, tint = null } = {}) {
    const r = G.renderer || G.buildingWorkshop?.renderer;   // im Portal läuft kein Spiel, nur die Werkstatt
    if (!r || !bp) return null;
    this._init();
    const key = `${bp.id}|${tint || ''}|${bp.customDoc?.metadata?.updatedAt || bp.customDoc?.updatedAt || ''}`;
    let fresh = false;
    if (this._model?.key !== key) {
      await preloadKits(getBlueprintAssetPaths([bp]));
      this.clear();
      const group = new THREE.Group();
      buildBlueprintMeshes(bp, group, { includeLight: false, includeFoundation: true, tint });
      this._model = { key, group };
      this.turn.add(group);
      fresh = true;
    }
    this.turn.rotation.y = yaw;
    if (!this._frame(w / h)) return null;

    const a = this._target(w, h);
    const out = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    if (fresh && r.compileAsync) {
      const before = r.getRenderTarget();
      r.setRenderTarget(a);
      const ready = r.compileAsync(this.scene, this.cam);
      r.setRenderTarget(before);
      await ready.catch?.(() => {});
    }

    const keep = {
      rt: r.getRenderTarget(), color: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), auto: r.autoClear,
      shadow: r.shadowMap.enabled, shadowAuto: r.shadowMap.autoUpdate, shadowNeeds: r.shadowMap.needsUpdate,
    };
    try {
      r.autoClear = true;
      r.shadowMap.autoUpdate = true;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(a);
      r.clear(true, true, false);
      r.render(this.scene, this.cam);
      this.quadMat.uniforms.tSrc.value = a.texture;
      r.setRenderTarget(out);
      r.clear(true, false, false);
      r.render(this.quadScene, this.quadCam);
    } finally {
      r.setRenderTarget(keep.rt);
      r.setClearColor(keep.color, keep.alpha);
      r.autoClear = keep.auto;
      r.shadowMap.enabled = keep.shadow;
      r.shadowMap.autoUpdate = keep.shadowAuto;
      r.shadowMap.needsUpdate = keep.shadowNeeds;
    }
    const buf = new Uint8Array(w * h * 4);
    try {
      if (r.readRenderTargetPixelsAsync) await r.readRenderTargetPixelsAsync(out, 0, 0, w, h, buf);
      else r.readRenderTargetPixels(out, 0, 0, w, h, buf);
    } finally { out.dispose(); }
    return this._canvas(buf, w, h);
  }

  _target(w, h) {
    if (this._rt && this._rt.width === w && this._rt.height === h) return this._rt;
    this._rt?.dispose();
    this._rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
    return this._rt;
  }

  /** Kamera so ausrichten, dass das Bauwerk das Bild füllt (Ecken in Blickrichtung gemessen). */
  _frame(aspect) {
    const cam = this.cam;
    cam.position.set(0, Math.sin(PITCH), Math.cos(PITCH)).multiplyScalar(60);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    this.scene.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(cam.matrixWorld).invert();
    const v = new THREE.Vector3(), box = new THREE.Box3(), world = new THREE.Box3(), m4 = new THREE.Matrix4();
    const take = (o, matrix) => {
      const p = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(p.count / 1200));
      for (let i = 0; i < p.count; i += step) {
        v.fromBufferAttribute(p, i).applyMatrix4(matrix);
        world.expandByPoint(v);
        box.expandByPoint(v.applyMatrix4(inv));
      }
    };
    this.turn.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); take(o, m4.premultiply(o.matrixWorld)); }
      } else take(o, o.matrixWorld);
    });
    if (box.isEmpty()) return false;
    const bw = Math.max(0.1, box.max.x - box.min.x), bh = Math.max(0.1, box.max.y - box.min.y);
    let hh = bh / 2 * 1.1, hw = hh * aspect;
    if (bw / 2 * 1.06 > hw) { hw = bw / 2 * 1.06; hh = hw / aspect; }
    const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2;
    Object.assign(cam, { left: cx - hw, right: cx + hw, top: cy + hh, bottom: cy - hh, near: 0.1, far: 140 });
    cam.updateProjectionMatrix();
    const c = world.getCenter(new THREE.Vector3()), rad = world.getSize(v).length() / 2 + 0.5, sh = this.key.shadow.camera;
    this.key.target.position.copy(c);
    this.key.position.copy(c).add(new THREE.Vector3(-0.62, 1.05, 0.72).normalize().multiplyScalar(rad * 2));
    Object.assign(sh, { left: -rad, right: rad, top: rad, bottom: -rad, near: 0.1, far: rad * 4 });
    sh.updateProjectionMatrix();
    return true;
  }

  _canvas(buf, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d'), img = x.createImageData(w, h), row = w * 4;
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    x.putImageData(img, 0, 0);
    return c;
  }

  /** Aufgebautes Bauwerk loslassen (beim Verlassen des Baumodus). Geteilte Geometrien und Bilder bleiben stehen. */
  clear() {
    const g = this._model?.group;
    this._model = null;
    if (!g) return;
    this.turn.remove(g);
    G.assets?.disposeObject?.(g);
  }
}

export const buildPreview = new BuildPreview();
