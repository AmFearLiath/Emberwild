// AssetLibrary: GLB cache (GLTFLoader), clone helpers, shared procedural textures.
// Only GLBs listed in assetIndex.js are fetched, so a missing optional asset never causes a 404.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ASSET_INDEX } from './assetIndex.js';
import * as P from './proctex.js';
import { mergeStatic } from './mergeStatic.js';
import { dressFields, dressPlants } from '../render/foliage.js';

/**
 * GLTFLoader-Erweiterung: Viele Modelle verweisen auf dieselben Bilddateien (Putz, Rinde, Stein …). Ohne sie lädt, entpackt
 * und überträgt jedes Modell sein eigenes Exemplar. Hier teilen sich alle Modelle eine Textur je Datei und Sampler.
 */
function sharedTextures(cache) {
  return (parser) => ({
    name: 'EW_shared_textures',
    loadTexture(index) {
      const json = parser.json, def = json.textures[index], uri = json.images?.[def.source]?.uri;
      if (!uri || def.extensions || /^(data|blob):/i.test(uri)) return null;   // eingebettete Bilder: wie gewohnt
      const key = `${new URL(uri, new URL(parser.options.path || '', document.baseURI)).href}|${JSON.stringify(json.samplers?.[def.sampler] || {})}`;
      let p = cache.get(key);
      if (!p) {
        p = parser.loadTextureImage(index, def.source, parser.options.manager.getHandler(uri) || parser.textureLoader);
        cache.set(key, p);
        // Fehlversuche nicht behalten (loadTextureImage meldet sie als null)
        p.then((t) => { if (!t) cache.delete(key); }, () => cache.delete(key));
      }
      return p;
    },
  });
}

/** Neu belaubte Bäume und Büsche (tools/grow_trees.py): gleiche Stämme und Maße, geladen anstelle der alten Datei. */
const NATURE_REFINED = /^(CommonTree|BirchTree|MapleTree|TwistedTree|Pine|Bush_Common)/;

export class AssetLibrary {
  constructor() {
    this.loader = new GLTFLoader();
    this.loader.register(sharedTextures(new Map()));
    this.index = new Set(ASSET_INDEX);
    this.gltf = new Map();     // path -> Promise<gltf>
    this.textures = new Map(); // name -> texture | object
    this.shared = new WeakSet(); // geometries/materials/textures never disposed by area unloads
  }

  /** True if the GLB/asset file is known to exist (assetIndex.js). */
  has(path) { return this.index.has(path.replace(/^\.?\//, '')); }

  /**
   * Load (once) and cache a GLB. Rejects without a network request if the file is not indexed,
   * unless opts.force. Everything inside is marked shared (survives area disposal).
   */
  loadGLB(path, opts = {}) {
    path = path.replace(/^\.?\//, '');
    if (this.gltf.has(path)) return this.gltf.get(path);
    if (!this.has(path) && !opts.force) return Promise.reject(new Error(`asset not present: ${path}`));
    const once = () => new Promise((resolve, reject) => {
      const plant = /^assets\/nature\/(\w+)\.gltf$/.exec(path);
      this.loader.load(plant && NATURE_REFINED.test(plant[1]) ? `assets/nature/refined/${plant[1]}.gltf` : path, (g) => {
        if (plant) dressPlants(g.scene, /Tree|Pine/.test(plant[1]));
        if (path === 'assets/models/env_fields.glb') dressFields(g.scene);
        if ((path.startsWith('assets/models/custom/') || path === 'assets/models/env_town.glb' || path === 'assets/models/env_props.glb') && g?.scene) {
          g.scene.traverse((o) => {
            if (!o.isMesh || !o.material) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              const hasEmissive = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0.05);
              if (hasEmissive && typeof m.emissiveIntensity === 'number' && m.emissiveIntensity > 0.55) {
                // Gezielte Dämpfung für Laternen ('Glow'), Glut ('GlowingCoals'), Portal-Runen & Kristalle
                m.emissiveIntensity = 0.44 + Math.min(0.22, (m.emissiveIntensity - 0.55) * 0.08);
                // Reines grelles Weiß in env_town.glb ('Glow' an Marktständen & Laternen) warm-golden abmildern
                if (m.name === 'Glow' && m.emissive.r > 0.95 && m.emissive.g > 0.95 && m.emissive.b > 0.95) {
                  m.emissive.setRGB(0.95, 0.72, 0.36);
                }
              }
            }
          });
        }
        if (path.startsWith('assets/models/custom/') && g?.scene && !g.animations?.length) {
          try { mergeStatic(g.scene); } catch (e) { console.warn('[assets] Zusammenfassen fehlgeschlagen:', path, e); }
        }
        this.markShared(g.scene);
        resolve(g);
      }, undefined, reject);
    });
    // one retry: assets may be re-exported while the game runs (dev), a transient failure must not stick
    const p = once().catch(() => new Promise((r) => setTimeout(r, 250)).then(once));
    this.gltf.set(path, p);
    this.pending = (this.pending || 0) + 1;
    const done = () => { this.pending--; };
    p.then(done, done);
    p.catch(() => this.gltf.delete(path));
    return p;
  }

  /** Warten, bis keine Modelle mehr unterwegs sind (höchstens `max` ms): vor dem Übersetzen der Materialien. */
  async idle(max = 10000) {
    const t0 = performance.now();
    for (let calm = 0; calm < 2 && performance.now() - t0 < max;) {
      await new Promise((r) => setTimeout(r, 15));
      calm = this.pending ? 0 : calm + 1;
    }
  }

  /** Clone a (possibly skinned) object; geometry/materials are shared with the source. */
  clone(obj) {
    let skinned = false;
    obj.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
    return skinned ? SkeletonUtils.clone(obj) : obj.clone(true);
  }

  /** SkeletonUtils.clone passthrough. */
  cloneSkinned(obj) { return SkeletonUtils.clone(obj); }

  /** Find a node by exact name in a loaded gltf (or Object3D). */
  node(gltfOrObj, name) {
    const root = gltfOrObj.scene || gltfOrObj;
    return root.getObjectByName(name) || null;
  }

  /** Mark every geometry/material/texture under obj (or a single resource) as shared. */
  markShared(obj) {
    if (!obj) return obj;
    if (obj.isTexture || obj.isMaterial || obj.isBufferGeometry) { this._share(obj); return obj; }
    obj.traverse((o) => {
      if (o.geometry) this.shared.add(o.geometry);
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) this._share(m);
    });
    return obj;
  }

  _share(res) {
    this.shared.add(res);
    if (res.isMaterial) {
      for (const k of Object.keys(res)) { const v = res[k]; if (v && v.isTexture) this.shared.add(v); }
      if (res.uniforms) for (const u of Object.values(res.uniforms)) if (u && u.value && u.value.isTexture) this.shared.add(u.value);
    }
  }

  isShared(res) { return this.shared.has(res); }

  /** Knochen-Texturen einer Figur freigeben (jede Figur hat eigene Skelette; three baut sie bei Bedarf neu). */
  disposeSkeletons(root) { root?.traverse?.((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); }

  /** Dispose every non-shared geometry/material/texture under root. */
  disposeObject(root) {
    const done = new Set();
    root.traverse((o) => {
      if (o.geometry && !this.shared.has(o.geometry) && !done.has(o.geometry)) { done.add(o.geometry); o.geometry.dispose(); }
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (this.shared.has(m) || done.has(m)) continue;
        done.add(m);
        for (const k of Object.keys(m)) {
          const v = m[k];
          if (v && v.isTexture && !this.shared.has(v) && !done.has(v)) { done.add(v); v.dispose(); }
        }
        if (m.uniforms) for (const u of Object.values(m.uniforms)) {
          const v = u && u.value;
          if (v && v.isTexture && !this.shared.has(v) && !done.has(v)) { done.add(v); v.dispose(); }
        }
        m.dispose();
      }
      if (o.isInstancedMesh && o.dispose) o.dispose();
      // Jede Figur hat ihr eigenes Skelett mit einer Knochen-Textur auf der Grafikkarte (three baut sie bei Bedarf neu)
      if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    });
  }

  /**
   * Shared procedural texture by name (generated once, cached, marked shared).
   * Names: groundAsh, groundGrass, meadowGround, groundDirt, groundRoad, groundRoadNormal, detailNormal, stone,
   * stoneNormal, rock, rockNormal, bark, barkNormal, wood, softDot, flake, splat, scorch, crack, noise.
   */
  tex(name) {
    if (this.textures.has(name)) return this.textures.get(name);
    let t;
    switch (name) {
      case 'groundAsh': case 'detailNormal': {
        const a = P.groundAsh();
        this._put('groundAsh', a.map);
        this._put('detailNormal', P.normalFromHeight(a.height, 512, 2));
        return this.textures.get(name);
      }
      case 'groundGrass': t = P.groundGrass(); break;
      case 'meadowGround': t = P.meadowGround(); break;
      case 'groundDirt': t = P.groundDirt(); break;
      case 'groundRoad': case 'groundRoadNormal': {
        const r = P.groundRoad();
        this._put('groundRoad', r.map);
        this._put('groundRoadNormal', P.normalFromHeight(r.height, 512, 2));
        return this.textures.get(name);
      }
      case 'stone': case 'stoneNormal': {
        const s = P.stoneBlocks(); this._put('stone', s.map); this._put('stoneNormal', s.normalMap);
        return this.textures.get(name);
      }
      case 'rock': case 'rockNormal': {
        const s = P.rock(); this._put('rock', s.map); this._put('rockNormal', s.normalMap);
        return this.textures.get(name);
      }
      case 'bark': case 'barkNormal': {
        const s = P.bark(); this._put('bark', s.map); this._put('barkNormal', s.normalMap);
        return this.textures.get(name);
      }
      case 'wood': t = P.wood(); break;
      case 'softDot': t = P.softDot(); break;
      case 'flake': t = P.flake(); break;
      case 'splat': t = P.splat(); break;
      case 'scorch': t = P.scorch(); break;
      case 'crack': t = P.crack(); break;
      case 'noise': t = P.noiseTexture(); break;
      default: throw new Error('unknown procedural texture ' + name);
    }
    this._put(name, t);
    return t;
  }

  _put(name, t) { this.shared.add(t); this.textures.set(name, t); }

  /** Apply the anisotropy of the current quality preset to all cached tiling textures. */
  setAnisotropy(a) {
    for (const t of this.textures.values()) if (t && t.isTexture && t.wrapS === THREE.RepeatWrapping) { t.anisotropy = a; t.needsUpdate = true; }
  }
}
