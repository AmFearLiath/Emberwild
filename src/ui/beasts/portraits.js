// Porträts der Tierarten: jedes Modell wird einmal abseits des Bildschirms gezeichnet und als Bild behalten.
//   portraits.apply(img, speciesId)   setzt das Bild sofort oder sobald es fertig ist
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { ANIMAL_SPECIES } from '../../entities/animals/defs.js';

const PX = 224;

class Portraits {
  constructor() { this.map = new Map(); this.queue = Promise.resolve(); }

  apply(img, id) {
    let e = this.map.get(id);
    if (!e) { e = { url: null, wait: [] }; this.map.set(id, e); this.queue = this.queue.then(() => this._make(id)).catch((x) => { console.warn('[tierportrait]', id, x); return null; }).then((u) => { e.url = u; for (const i of e.wait.splice(0)) if (u && i.dataset.sp === id) i.src = u; }); }
    img.dataset.sp = id;
    if (e.url) { if (img.getAttribute('src') !== e.url) img.src = e.url; } else { img.removeAttribute('src'); e.wait.push(img); }
  }

  _setup() {
    if (this.scene) return;
    const s = this.scene = new THREE.Scene(), l = (c, i, x, y, z) => { const d = new THREE.DirectionalLight(c, i); d.position.set(x, y, z); s.add(d); };
    s.add(new THREE.HemisphereLight(0xdfe6ff, 0x3a2a1c, 1.5)); l(0xffe6c4, 3.2, -1, 1.4, 1.6); l(0xff9a48, 3, 1.6, 0.6, -1.4); l(0x9cc4ff, 1.4, -1.6, 0.8, -1.2);
    this.cam = new THREE.PerspectiveCamera(20, 1, 0.1, 100);
    this.rt = new THREE.WebGLRenderTarget(PX, PX, { samples: 4, type: THREE.HalfFloatType });
    this.out = new THREE.WebGLRenderTarget(PX, PX);
    this.quad = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { vec4 c = texture2D(t, vUv); vec3 x = c.rgb / max(c.a, 0.001); x = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); gl_FragColor = vec4(pow(x, vec3(0.4545)), c.a); }' }));
    m.frustumCulled = false; this.quad.add(m);
  }

  async _make(id) {
    const sp = ANIMAL_SPECIES[id];
    if (!sp || !G.renderer) return null;
    const gltf = await G.assets.loadGLB(sp.model, { force: true });
    this._setup();
    const root = G.assets.cloneSkinned(gltf.scene), mix = new THREE.AnimationMixer(root), clip = gltf.animations.find((c) => /(^|\|)idle$/i.test(c.name)) || gltf.animations[0];
    if (clip) { mix.clipAction(clip).play(); mix.update(0.4); }
    root.rotation.y = 0.75;
    this.scene.add(root); root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(root), d = b.getSize(new THREE.Vector3());
    // Kopf und Brust: der vordere, obere Teil des Körpers
    let head = null;
    root.traverse((o) => { if (o.isBone && /head/i.test(o.name) && !head) head = o; });
    const at = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(b.max.x - d.x * 0.3, b.max.y - d.y * 0.2, b.max.z);
    const h = d.y * 0.72, dist = h / (2 * Math.tan(Math.PI / 18));
    at.x = at.x * 0.8; at.y -= d.y * 0.08;
    this.cam.position.set(at.x, at.y + dist * 0.08, at.z + dist); this.cam.lookAt(at); this.cam.updateMatrixWorld();
    const r = G.renderer, prev = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), sh = r.shadowMap.autoUpdate;
    try { r.setRenderTarget(this.rt); await r.compileAsync(this.scene, this.cam).catch(() => {}); } finally { r.setRenderTarget(prev); }
    const p2 = r.getRenderTarget(), auto = r.autoClear;
    r.shadowMap.autoUpdate = false; r.autoClear = true; r.setClearColor(0, 0);
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(this.out); r.clear(); r.render(this.quad, this.qc);
    r.setRenderTarget(p2); r.setClearColor(col, al); r.shadowMap.autoUpdate = sh; r.autoClear = auto;
    this.scene.remove(root); G.assets.disposeSkeletons(root);
    const buf = new Uint8Array(PX * PX * 4);
    await r.readRenderTargetPixelsAsync(this.out, 0, 0, PX, PX, buf);
    const c = document.createElement('canvas'), x = c.getContext("2d"), im2 = x.createImageData(PX, PX); c.width = c.height = PX;
    for (let y = 0; y < PX; y++) im2.data.set(buf.subarray((PX - 1 - y) * PX * 4, (PX - y) * PX * 4), y * PX * 4);
    x.putImageData(im2, 0, 0);
    return URL.createObjectURL(await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.92)));
  }
}
export const portraits = new Portraits();
