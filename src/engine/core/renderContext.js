// Emberwild RenderContext – eigene Implementierung (Engine-Paket E1, ersetzt render/engine.js aus ASHFALL und den
// Renderer-Teil von EmberKernel). Es gibt genau eine Engine; G.engine ist diese Instanz.
//
//   G.renderer / G.scene / G.camera   three.js-Objekte
//   G.engine.onResize(fn)             fn(w, h, pixelRatio) sofort und bei jeder Größenänderung
//   G.engine.resize()                 Größe neu bestimmen (z. B. nach Änderung der Render-Skalierung)
//   G.engine.render(dt)               ein Bild über die Nachbearbeitung zeichnen (Aufwärmen nach dem Laden)
//   G.engine.info()                   Renderer-Statistik für das Entwicklerfenster
import * as THREE from 'three';
import { G } from '../../core/G.js';

export const ENGINE_ID = 'emberwild';
export const ENGINE_NAME = 'Emberwild Engine';
export const ENGINE_VERSION = 'v3.0';

const RECOVERY_FLAG = 'ew_gpu_recovery_active';

export class RenderContext {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.width = 1;
    this.height = 1;
    this.resizeHandlers = [];
    this.engineId = ENGINE_ID;
    this.engineName = ENGINE_NAME;
    this.engineVersion = ENGINE_VERSION;
  }

  init() {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;   // weiche Kanten über shadow.radius
    renderer.setClearColor(0x0a0c10, 1);
    renderer.info.autoReset = false;               // einmal pro Bild zurücksetzen (Nachbearbeitung = viele Durchgänge)
    G.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1e26);
    scene.fog = new THREE.FogExp2(0x1a1e26, 0.02);
    G.scene = scene;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 320);
    scene.add(camera);                              // Kinder der Kamera (z. B. Wettereffekte) werden mitgezeichnet
    G.camera = camera;

    this.applyQuality(G.quality.preset, true);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    G.events.on('quality:changed', ({ preset }) => this.applyQuality(preset));

    this.canvas.addEventListener('webglcontextlost', (e) => this._onContextLost(e));
    this.canvas.addEventListener('webglcontextrestored', () => window.location.reload());
  }

  onResize(fn) {
    this.resizeHandlers.push(fn);
    fn(this.width, this.height, G.renderer.getPixelRatio());
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.width = w;
    this.height = h;
    const renderer = G.renderer;
    renderer.setPixelRatio(G.quality.pixelRatio());
    renderer.setSize(w, h, true);
    G.camera.aspect = w / h;
    G.camera.updateProjectionMatrix();
    for (const fn of this.resizeHandlers) fn(w, h, renderer.getPixelRatio());
  }

  applyQuality(preset, initial = false) {
    const renderer = G.renderer;
    const shadowsChanged = renderer.shadowMap.enabled !== preset.shadows;
    renderer.shadowMap.enabled = preset.shadows;
    G.camera.far = Math.max(120, preset.drawDistance + 60);
    G.camera.updateProjectionMatrix();
    if (initial) return;
    this.resize();
    if (shadowsChanged) {
      // Schatten an/aus ändert die Shader: alle Materialien neu übersetzen lassen
      G.scene.traverse((o) => {
        if (!o.material) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
      });
    }
    G.assets?.setAnisotropy(Math.min(preset.anisotropy, renderer.capabilities.getMaxAnisotropy()));
  }

  /** Ein Bild zeichnen (über die Nachbearbeitung, sonst direkt). */
  render(dt = 0.016) {
    const renderer = G.renderer;
    if (!renderer) return;
    renderer.info.reset();
    if (G.post?.render) G.post.render(dt);
    else renderer.render(G.scene, G.camera);
  }

  info() {
    const i = G.renderer.info;
    return {
      calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries,
      textures: i.memory.textures, programs: i.programs ? i.programs.length : 0,
    };
  }

  /** Grafiktreiber neu gestartet: Spielstand sichern, Hinweis zeigen, Seite neu laden. */
  _onContextLost(e) {
    e.preventDefault();
    console.warn('[engine] WebGL-Kontext verloren – Spielstand wird gesichert, Seite lädt neu.');
    try { if (G.save && G.character) G.save.write('gpu_context_loss'); } catch (err) { console.error('[engine] Sichern fehlgeschlagen', err); }
    try {
      sessionStorage.setItem(RECOVERY_FLAG, '1');
      const ws = G.buildingWorkshop;
      if (ws?.active && ws.currentBlueprint) {
        sessionStorage.setItem('ew_workshop_recovery_bp', JSON.stringify(ws.currentBlueprint));
        sessionStorage.setItem('ew_workshop_recovery_was_open', '1');
      }
    } catch { /* sessionStorage nicht verfügbar */ }
    this._showRecoveryNotice();
    setTimeout(() => window.location.reload(), 1200);
  }

  _showRecoveryNotice() {
    if (document.getElementById('ew-gpu-recovery-banner')) return;
    const box = document.createElement('div');
    box.id = 'ew-gpu-recovery-banner';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(14,11,8,.95);z-index:9999999;display:flex;flex-direction:column;'
      + 'align-items:center;justify-content:center;color:#ded4be;font-family:Georgia,serif;text-align:center;padding:24px;';
    const title = document.createElement('div');
    title.style.cssText = 'font-size:26px;color:#f3c969;margin-bottom:12px;font-weight:bold;letter-spacing:1px;';
    title.textContent = 'Grafiktreiber wird wiederhergestellt …';
    const text = document.createElement('div');
    text.style.cssText = 'font-size:16px;max-width:580px;line-height:1.6;color:#c9b896;';
    text.textContent = 'Der Grafiktreiber wurde kurz neu gestartet. Dein Spielstand und deine Bauwerke sind gesichert; die Welt lädt gleich neu.';
    box.append(title, text);
    document.body.append(box);
  }
}
