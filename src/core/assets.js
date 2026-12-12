// AssetLibrary: GLB cache (GLTFLoader), clone helpers, shared procedural textures.
// Only GLBs listed in assetIndex.js are fetched, so a missing optional asset never causes a 404.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ASSET_INDEX } from './assetIndex.js';
import * as P from './proctex.js';

export class AssetLibrary {
  constructor() {
    this.loader = new GLTFLoader();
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
      this.loader.load(path, (g) => {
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
        this.markShared(g.scene);
        resolve(g);
      }, undefined, reject);
    });
    // one retry: assets may be re-exported while the game runs (dev), a transient failure must not stick
    const p = once().catch(() => new Promise((r) => setTimeout(r, 250)).then(once));
    this.gltf.set(path, p);
    p.catch(() => this.gltf.delete(path));
    return p;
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
    });
  }

  /**
   * Shared procedural texture by name (generated once, cached, marked shared).
   * Names: groundAsh, groundGrass, groundDirt, groundRoad, groundRoadNormal, detailNormal, stone,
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
