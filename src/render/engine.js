// Engine: WebGLRenderer, scene, camera, resize, quality hooks.
import * as THREE from 'three';
import { G } from '../core/G.js';

export class Engine {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.width = 1; this.height = 1;
    this.resizeHandlers = [];

    // Runtime engine identity & verification contract
    this.isEmberKernel = false;
    this.engineId = 'legacy';
    this.engineName = 'Legacy Engine (Ashfall Core)';
    this.engineVersion = 'v1.0';
    this.verifiedCleanRoom = false;
  }

  init() {
    const r = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false,
    });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap; // r186: PCFSoftShadowMap removed; PCF is soft via shadow.radius
    r.setClearColor(0x0a0c10, 1);
    r.info.autoReset = false; // reset once per frame in the render step (composer = many passes)
    G.renderer = r;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1e26);
    scene.fog = new THREE.FogExp2(0x1a1e26, 0.02);
    G.scene = scene;

    const cam = new THREE.PerspectiveCamera(30, 1, 0.5, 320);
    G.camera = cam;
    scene.add(cam); // allows camera-attached children

    this.applyQuality(G.quality.preset, true);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    G.events.on('quality:changed', ({ preset }) => this.applyQuality(preset));

    // GPU context loss: Emergency state preservation & seamless reload
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[engine] WebGL context lost! Preserving full player & workshop state...');

      // 1. Emergency state save
      try {
        if (typeof G !== 'undefined' && G.save && G.character) {
          G.save.write('gpu_context_loss');
        }
      } catch (err) {
        console.error('[engine] Failed to save game on context lost:', err);
      }

      // 2. Workshop & Blueprint state save
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem('ew_gpu_recovery_active', '1');
          if (G.buildingWorkshop && G.buildingWorkshop.active && G.buildingWorkshop.currentBlueprint) {
            window.sessionStorage.setItem('ew_workshop_recovery_bp', JSON.stringify(G.buildingWorkshop.currentBlueprint));
            window.sessionStorage.setItem('ew_workshop_recovery_was_open', '1');
          }
        }
      } catch (err) {}

      // 3. Informative UI recovery banner
      if (typeof document !== 'undefined') {
        let banner = document.getElementById('ew-gpu-recovery-banner');
        if (!banner) {
          banner = document.createElement('div');
          banner.id = 'ew-gpu-recovery-banner';
          banner.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(14,11,8,0.95);z-index:9999999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ded4be;font-family:Georgia,serif;text-align:center;padding:24px;box-sizing:border-box;';
          banner.innerHTML = `
            <div style="font-size:26px;color:#f3c969;margin-bottom:12px;font-weight:bold;letter-spacing:1px;">⚔️ Grafiktreiber wird wiederhergestellt...</div>
            <div style="font-size:16px;max-width:580px;line-height:1.6;color:#c9b896;margin-bottom:24px;">
              Der Grafiktreiber wurde kurzzeitig vom System neu gestartet. Dein Spielstand und alle Änderungen an Bauwerken wurden <strong>vollständig gesichert</strong>.<br>Die 3D-Welt lädt automatisch neu...
            </div>
            <div style="width:240px;height:6px;background:#241b12;border:1px solid #785a2d;border-radius:3px;overflow:hidden;">
              <div style="width:100%;height:100%;background:linear-gradient(90deg, #b8860b, #ffd700, #b8860b);"></div>
            </div>
          `;
          document.body.appendChild(banner);
        }
      }

      // 4. Reload page after brief delay to allow GPU driver to settle
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    });

    this.canvas.addEventListener('webglcontextrestored', () => {
      console.warn('[engine] WebGL context restored by GPU driver. Reloading...');
      window.location.reload();
    });
  }

  /** Register a (w, h, pixelRatio) callback, called immediately and on every resize. */
  onResize(fn) { this.resizeHandlers.push(fn); fn(this.width, this.height, G.renderer.getPixelRatio()); }

  resize() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.width = w; this.height = h;
    const r = G.renderer;
    r.setPixelRatio(G.quality.pixelRatio());
    r.setSize(w, h, true);
    G.camera.aspect = w / h;
    G.camera.updateProjectionMatrix();
    for (const fn of this.resizeHandlers) fn(w, h, r.getPixelRatio());
  }

  applyQuality(preset, initial = false) {
    const r = G.renderer;
    const shadowsChanged = r.shadowMap.enabled !== preset.shadows;
    r.shadowMap.enabled = preset.shadows;
    G.camera.far = Math.max(120, preset.drawDistance + 60);
    G.camera.updateProjectionMatrix();
    if (!initial) {
      this.resize();
      if (shadowsChanged) G.scene.traverse((o) => {
        const m = o.material; if (!m) return;
        (Array.isArray(m) ? m : [m]).forEach((mm) => { mm.needsUpdate = true; });
      });
      G.assets?.setAnisotropy(Math.min(preset.anisotropy, r.capabilities.getMaxAnisotropy()));
    }
  }

  /** Renderer statistics for the dev panel. */
  info() {
    const i = G.renderer.info;
    return { calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs ? i.programs.length : 0 };
  }
}
