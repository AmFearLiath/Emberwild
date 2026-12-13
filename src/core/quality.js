// Quality presets (ARCHITECTURE §13). Runtime switching without reload: subsystems listen to
// 'quality:changed' {name, preset} and adapt (pixel ratio, shadows, light pool, bloom, budgets).
import { G } from './G.js';

// maxPixels: Obergrenze der gezeichneten Bildpunkte. Ohne sie zeichnet ein Bildschirm mit 150–200 % Windows-Skalierung das
// 2,25- bis 4-Fache, und „Mittel"/„Hoch" fielen auf 15–25 Bilder je Sekunde (siehe core/autoResolution.js).
export const PRESETS = {
  low: {
    name: 'low', maxPixels: 2.1e6, maxPixelRatio: 1, pixelScale: 0.85, msaa: 0,
    shadows: true, shadowMapSize: 1024, shadowRadius: 1.5, shadowExtent: 26,
    lightPool: 4, pointShadows: 0, pointShadowSize: 256,
    bloom: false, bloomScale: 0.5, grain: false, dof: false,
    particles: 900, ash: 2500, decals: 32, mist: 10, grass: 0.35, drawDistance: 110, anisotropy: 2,
  },
  medium: {
    name: 'medium', maxPixels: 2.3e6, maxPixelRatio: 1.5, pixelScale: 1, msaa: 4,
    shadows: true, shadowMapSize: 2048, shadowRadius: 3, shadowExtent: 30,
    lightPool: 8, pointShadows: 1, pointShadowSize: 512,
    bloom: true, bloomScale: 0.5, grain: true, dof: true,
    particles: 2200, ash: 6000, decals: 96, mist: 22, grass: 0.7, drawDistance: 150, anisotropy: 4,
  },
  high: {
    name: 'high', maxPixels: 4.2e6, maxPixelRatio: 2, pixelScale: 1, msaa: 4,
    shadows: true, shadowMapSize: 4096, shadowRadius: 4, shadowExtent: 34,
    lightPool: 12, pointShadows: 3, pointShadowSize: 512,
    bloom: true, bloomScale: 0.6, grain: true, dof: true,
    particles: 4500, ash: 9000, decals: 192, mist: 32, grass: 1, drawDistance: 200, anisotropy: 8,
  },
};

export class Quality {
  constructor() {
    this.name = 'medium';
    this.preset = PRESETS.medium;
  }

  /** Initial preset (URL ?quality= overrides the stored setting without persisting it). */
  init(override) {
    const q = override && PRESETS[override] ? override : G.settings.get('quality');
    this.name = PRESETS[q] ? q : 'medium';
    this.preset = PRESETS[this.name];
  }

  /** Effective device pixel ratio for the current preset. */
  pixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const user = Math.min(1, Math.max(0.5, +G.settings?.get?.('renderScale') || 1)); // Settings → Graphics → Render scale
    const area = Math.max(1, window.innerWidth * window.innerHeight);
    const cap = Math.min(dpr, this.preset.maxPixelRatio, Math.sqrt(this.preset.maxPixels / area));
    return cap * this.preset.pixelScale * user * (G.autoResolution?.scale ?? 1);
  }

  /** Switch preset at runtime (persists to settings unless persist=false). */
  set(name, persist = true) {
    if (!PRESETS[name]) { console.warn('[quality] unknown preset', name); return; }
    this.name = name;
    this.preset = PRESETS[name];
    if (persist && G.settings.get('quality') !== name) G.settings.set('quality', name);
    G.events.emit('quality:changed', { name, preset: this.preset });
  }
}
