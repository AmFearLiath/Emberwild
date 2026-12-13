// Asynchronous Background 3D Thumbnail Renderer & Persistent IndexedDB Cache for Emberwild
// Isolates all snapshot rendering into an independent offscreen WebGL context with low-power preference.
// Completely decouples thumbnail rendering from the main game loop, G.renderer, and studio scenes.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { cloneNode, loadKit } from '../worldsys/common.js';
import { PART_REGISTRY } from '../worldsys/buildingBlueprints.js';

const DB_NAME = 'emberwild_thumbnails_db';
const DB_VERSION = 3;
const STORE_NAME = 'thumbnails_v3';   // v2 enthielt auch Platzhalterwürfel noch nicht geladener Modelle

// -----------------------------------------------------------------------------
// INDEXEDDB PERSISTENCE (Stores rendered thumbnails permanently in browser)
// -----------------------------------------------------------------------------
function openThumbnailDb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        for (const old of [...db.objectStoreNames]) if (old !== STORE_NAME) db.deleteObjectStore(old);
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

async function loadAllCachedThumbnails() {
  const db = await openThumbnailDb();
  if (!db) return new Map();

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      const results = new Map();

      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          results.set(cursor.key, cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      req.onerror = () => resolve(results);
    } catch (e) {
      resolve(new Map());
    }
  });
}

async function saveCachedThumbnail(partId, dataUrl) {
  const db = await openThumbnailDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(dataUrl, partId);
  } catch (e) {}
}

// -----------------------------------------------------------------------------
// ISOLATED OFFSCREEN 3D WEBGL RENDERER
// Dedicated independent WebGL context — never touches G.renderer or buildingWorkshop!
// -----------------------------------------------------------------------------
let _isolatedRenderer = null;
let _thumbScene = null;
let _thumbCamera = null;
let _canvas = null;

function getIsolatedRenderer() {
  if (typeof document === 'undefined') return null;
  if (!_isolatedRenderer) {
    try {
      _canvas = document.createElement('canvas');
      _canvas.width = 160;
      _canvas.height = 160;

      _isolatedRenderer = new THREE.WebGLRenderer({
        canvas: _canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'low-power',
      });
      _isolatedRenderer.setSize(160, 160, false);
      _isolatedRenderer.setClearColor(0x000000, 0);

      _thumbScene = new THREE.Scene();
      const amb = new THREE.AmbientLight(0xfff6ea, 2.2);
      const dir1 = new THREE.DirectionalLight(0xffe2b8, 2.8);
      dir1.position.set(3, 5, 4);
      const dir2 = new THREE.DirectionalLight(0x7ea8cc, 1.4);
      dir2.position.set(-3, 2, -3);
      _thumbScene.add(amb, dir1, dir2);

      _thumbCamera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    } catch (e) {
      console.warn('[thumbnailRenderer] Failed to initialize isolated WebGL renderer:', e);
      return null;
    }
  }
  return _isolatedRenderer;
}

async function ensureTexturesLoaded(node) {
  if (typeof document === 'undefined') return;
  const promises = [];
  node.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
          const tex = m[k];
          if (tex && tex.image) {
            const img = tex.image;
            if (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement && !img.complete) {
              promises.push(new Promise((resolve) => {
                const timer = setTimeout(resolve, 400);
                img.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
                img.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
              }));
            }
          }
        }
      }
    }
  });
  if (promises.length > 0) {
    await Promise.all(promises);
  }
}

export async function renderSingleThumbnail(part) {
  if (!part) return null;
  const renderer = getIsolatedRenderer();
  if (!renderer || !_canvas) return null;

  const assetPath = part.path || part.glb;
  if (!(await loadKit(assetPath))) return null;   // ohne Modell gäbe es nur einen Würfel
  const node = cloneNode(part.node || null, assetPath);
  if (!node) return null;

  try {
    await ensureTexturesLoaded(node);

    const group = new THREE.Group();
    group.add(node);

    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return null;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    node.position.sub(center);

    // If element is oriented lengthwise on Z (e.g. wall or window), rotate 90° so broadside faces camera
    if (size.x < 0.4 && size.z > 0.6) {
      node.rotation.y += Math.PI * 0.5;
      box.setFromObject(group);
      box.getCenter(center);
      box.getSize(size);
      node.position.sub(center);
    }

    // Adaptive camera angles so flat elements (carpets, slabs, thin windows) are framed perfectly
    const isFlatHorizontal = size.y < 0.35 && (size.x > 0.4 || size.z > 0.4);
    const isFlatVertical = (size.z < 0.35 || size.x < 0.35) && size.y > 0.4;
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const dist = maxDim * 1.85;

    if (isFlatHorizontal) {
      // Steep 58° top-down perspective so stone/wood floor patterns are fully visible
      _thumbCamera.position.set(dist * 0.72, dist * 1.35, dist * 0.85);
    } else if (isFlatVertical) {
      // 25° yaw and 15° pitch so frame depth and window panes stand out
      _thumbCamera.position.set(dist * 0.65, dist * 0.35, dist * 1.3);
    } else {
      // Standard 3/4 isometric beauty perspective
      _thumbCamera.position.set(dist * 0.9, dist * 0.75, dist * 1.15);
    }
    _thumbCamera.lookAt(0, 0, 0);

    _thumbScene.add(group);
    // Double render pass commits textures and shader compiles to canvas buffer
    renderer.render(_thumbScene, _thumbCamera);
    renderer.render(_thumbScene, _thumbCamera);
    _thumbScene.remove(group);

    let dataUrl = null;
    try {
      dataUrl = _canvas.toDataURL('image/webp', 0.85);
      if (!dataUrl || !dataUrl.startsWith('data:image/webp') || dataUrl.length < 500) {
        dataUrl = _canvas.toDataURL('image/png');
      }
    } catch (err) {
      dataUrl = _canvas.toDataURL('image/png');
    }

    if (!dataUrl || dataUrl.length < 300) return null;
    return dataUrl;
  } catch (err) {
    console.warn('[thumbnailRenderer] Snapshot capture error for', part.id, err);
    return null;
  }
}

// -----------------------------------------------------------------------------
// ASYNCHRONOUS GENTLE BACKGROUND SCHEDULER
// -----------------------------------------------------------------------------
export class ThumbnailService {
  constructor() {
    this.cache = new Map();
    this.isInitialized = false;
    this.isRunning = false;
    this.queue = [];
    this.listeners = new Map();
  }

  init() { return (this._ready ||= this._load()); }

  async _load() {
    this.isInitialized = true;
    if (typeof window === 'undefined') return;

    // 1. Load pre-generated static bundle (0ms, 0 WebGL draw calls, 0 VRAM textures)
    try {
      const resp = await fetch('assets/thumbnails/thumbnails.json');
      if (resp.ok) {
        const bundle = await resp.json();
        for (const [k, v] of Object.entries(bundle)) {
          this.cache.set(k, v);
          const cbs = this.listeners.get(k);
          if (cbs) {
            for (const cb of cbs) {
              try { cb(v); } catch (e) {}
            }
            this.listeners.delete(k);
          }
          if (typeof G !== 'undefined' && G.events) {
            G.events.emit('workshop:thumbnailReady', { partId: k, dataUrl: v });
          }
        }
      }
    } catch (e) {
      console.warn('[thumbnailRenderer] Static thumbnail bundle notice:', e);
    }

    // 2. Also load any persistent IndexedDB thumbnails
    try {
      const cached = await loadAllCachedThumbnails();
      for (const [k, v] of cached.entries()) {
        if (!this.cache.has(k)) {
          this.cache.set(k, v);
        }
      }
    } catch (e) {}
  }

  getThumbnail(partId) {
    return this.cache.get(partId) || null;
  }

  onThumbnailReady(partId, cb) {
    if (this.cache.has(partId)) {
      cb(this.cache.get(partId));
      return () => {};
    }
    if (!this.listeners.has(partId)) {
      this.listeners.set(partId, new Set());
    }
    this.listeners.get(partId).add(cb);
    return () => {
      this.listeners.get(partId)?.delete(cb);
    };
  }

  startBackgroundProcessing() {
    // Zero GPU overhead — loads pre-rendered bundle instantly without running background render loops
    this.init();
  }

  /** Fehlende Bilder nacheinander zeichnen, frühestens wenn die fertigen geladen sind. */
  prioritizePart(partId) {
    this._chain = (this._chain || this.init()).then(() => this._draw(partId)).catch((e) => console.warn('[thumbnailRenderer]', partId, e));
    return this._chain;
  }

  async _draw(partId) {
    if (this.cache.has(partId)) return;
    const part = PART_REGISTRY.find((p) => p.id === partId);
    if (!part) return;
    const dataUrl = await renderSingleThumbnail(part);
    if (dataUrl) {
      this.cache.set(part.id, dataUrl);
      saveCachedThumbnail(part.id, dataUrl);
      const cbs = this.listeners.get(part.id);
      if (cbs) {
        for (const cb of cbs) {
          try { cb(dataUrl); } catch (e) {}
        }
        this.listeners.delete(part.id);
      }
      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:thumbnailReady', { partId: part.id, dataUrl });
      }
    }
  }
}

export const thumbnailService = new ThumbnailService();
