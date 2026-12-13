// Instanced ground-drop rendering (Brief #4 "instancing and pooling for loot drops", #71): one InstancedMesh per
// (equipment.glb node, primitive), lazily created the first time that mesh drops, plus two instanced disc layers
// (dark contact shadow + additive rarity glow). The drop materials are clones of the GLB materials patched with a
// per-instance rarity rim (attribute aGlow: rgb × strength, fresnel-weighted emissive) so a rare reads at night.
// The GLB geometry buffers are SHARED with the hero's equipment (attribute objects reused, never disposed here).
//
//   const r = new DropRenderer(); await r.init();
//   r.part(nodeId) → {prims, center, size, extras} | null
//   r.begin(); r.push(prim, matrix4, tintRGB, glowRGBA); r.disc(x, z, radius, rgb | null, shadowAlpha); r.end();
import * as THREE from 'three';
import { G } from '../core/G.js';
import { groundY } from '../world/ground.js';

export const EQUIP_GLB = 'assets/models/equipment.glb';
const START_CAP = 64;
const DISC_CAP = 1536;

function patchMaterial(src) {
  const m = src.clone();
  // drawn in the transparent pass AFTER the loot beams (renderOrder 14 > beams 13) but fully opaque and depth-writing:
  // a beam rising out of a drop would otherwise paint its bright additive base over the item and bloom it away
  m.transparent = true;
  m.opacity = 1;
  m.depthWrite = true;
  m.forceSinglePass = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aGlow;\nvarying vec4 vLootGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLootGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vLootGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float lootFr = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
          totalEmissiveRadiance += vLootGlow.rgb * (vLootGlow.a * (0.12 + 1.35 * lootFr * lootFr));
        }`);
  };
  m.customProgramCacheKey = () => 'ewLootDrop1';
  return m;
}

/** Soft disc geometry on the ground plane (y-up quad). */
const DISC_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class DropRenderer {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'lootDrops';
    this.parts = new Map();     // node id → part info
    this.batches = new Map();   // prim key → batch
    this.mats = new Map();      // source material → patched clone
    this.ready = false;
    this.stats = { batches: 0, instances: 0, discs: 0 };
    this._list = [];            // batches touched this frame
  }

  /** Load equipment.glb (shared cache with the hero) and build part descriptions + disc layers. */
  async init() {
    G.scene.add(this.group);
    this._makeDiscs();
    if (!G.assets.has(EQUIP_GLB)) { console.warn('[loot] equipment.glb missing — ground drops use a fallback box'); this._fallbackPart(); this.ready = true; return; }
    try {
      const gltf = await G.assets.loadGLB(EQUIP_GLB);
      for (const node of gltf.scene.children) this._addPart(node);
    } catch (e) {
      console.warn('[loot] equipment.glb failed, ground drops use a fallback box', e);
    }
    if (!this.parts.size) this._fallbackPart();
    this.ready = true;
  }

  _addPart(node) {
    const meshes = [];
    if (node.isMesh) meshes.push(node);
    else node.traverse((o) => { if (o.isMesh && o !== node) meshes.push(o); });
    if (!meshes.length) return;
    const ex = node.userData || {};
    const box = new THREE.Box3();
    const prims = meshes.map((mesh, i) => {
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(g.boundingBox);
      return { key: node.name + ':' + i, src: g, srcMat: mesh.material, glow: !!(mesh.material && mesh.material.emissive && mesh.material.emissive.getHex() !== 0 && /glow/i.test(mesh.material.name || '')) };
    });
    this.parts.set(node.name, {
      id: node.name, prims, box,
      dropRot: Array.isArray(ex.drop_rot) ? ex.drop_rot : [0, 0, 0],
      dropY: Number.isFinite(ex.drop_y) ? ex.drop_y : 0,
      size: Array.isArray(ex.size) ? ex.size : [0.3, 0.3, 0.3],
    });
  }

  _fallbackPart() {
    const g = new THREE.BoxGeometry(0.3, 0.12, 0.4).translate(0, 0.06, 0);
    g.computeBoundingBox();
    const mat = new THREE.MeshStandardMaterial({ color: 0xb0a890, roughness: 0.6 });
    this.parts.set('drop_scroll', { id: 'drop_scroll', prims: [{ key: 'fallback:0', src: g, srcMat: mat, glow: false }], box: g.boundingBox.clone(), dropRot: [0, 0, 0], dropY: 0, size: [0.3, 0.12, 0.4] });
  }

  /** Part info for an equipment node id (falls back to the scroll / first part). */
  part(id) {
    return this.parts.get(id) || this.parts.get('drop_scroll') || this.parts.values().next().value || null;
  }

  _material(src) {
    let m = this.mats.get(src);
    if (!m) { m = patchMaterial(src); this.mats.set(src, m); G.assets.markShared?.(m); }
    return m;
  }

  _batch(prim) {
    let b = this.batches.get(prim.key);
    if (b) return b;
    const geo = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(prim.src.attributes)) geo.setAttribute(name, attr);
    if (prim.src.index) geo.setIndex(prim.src.index);
    for (const gr of prim.src.groups) geo.addGroup(gr.start, gr.count, gr.materialIndex);
    b = { key: prim.key, geo, mat: this._material(prim.srcMat), mesh: null, glow: null, cap: 0, n: 0, used: false };
    this._grow(b, START_CAP);
    this.batches.set(prim.key, b);
    this.stats.batches = this.batches.size;
    return b;
  }

  _grow(b, cap) {
    const old = b.mesh;
    const glow = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    glow.setUsage(THREE.DynamicDrawUsage);
    if (b.geo.getAttribute('aGlow')) b.geo.deleteAttribute('aGlow');
    b.geo.setAttribute('aGlow', glow);
    const mesh = new THREE.InstancedMesh(b.geo, b.mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = false;
    mesh.name = 'loot:' + b.key;
    mesh.renderOrder = 14;
    if (old) {
      // carry the instances written so far this frame
      mesh.instanceMatrix.array.set(old.instanceMatrix.array.subarray(0, b.n * 16));
      mesh.instanceColor.array.set(old.instanceColor.array.subarray(0, b.n * 3));
      if (b.glow) glow.array.set(b.glow.array.subarray(0, b.n * 4));
      this.group.remove(old);
      old.dispose();
    }
    b.mesh = mesh; b.glow = glow; b.cap = cap;
    this.group.add(mesh);
  }

  _makeDiscs() {
    const dot = G.assets.tex('softDot');
    const mk = (mat, order, name) => {
      const im = new THREE.InstancedMesh(DISC_GEO, mat, DISC_CAP);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DISC_CAP * 3).fill(1), 3);
      im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; im.count = 0; im.renderOrder = order; im.name = name; im.visible = false;
      this.group.add(im);
      return im;
    };
    // contact shadow: black, per-instance strength in instanceColor.r → alpha (MeshBasic has no per-instance alpha)
    const sm = new THREE.MeshBasicMaterial({ map: dot, color: 0xffffff, transparent: true, depthWrite: false, fog: true });
    sm.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef USE_INSTANCING_COLOR\n diffuseColor.a *= vColor.r;\n#endif\n diffuseColor.rgb = vec3(0.0);');
    };
    sm.customProgramCacheKey = () => 'ewLootShadow1';
    // drawn after the ground glows / beam discs (6) so a drop keeps a dark footprint inside its own bright disc
    this.shadow = mk(sm, 7.5, 'lootShadows');
    this.glowDisc = mk(new THREE.MeshBasicMaterial({ map: dot, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }), 6, 'lootGlows');
    this._sn = 0; this._gn = 0;
  }

  /** Start writing this frame's instances. */
  begin() {
    for (const b of this._list) b.n = 0;
    this._list.length = 0;
    this._sn = 0; this._gn = 0;
  }

  /** One instance of a primitive. tint = [r,g,b] (multiplies the vertex colours), glow = [r,g,b,strength]. */
  push(prim, m, tint, glow) {
    const b = prim.batch || (prim.batch = this._batch(prim));
    if (b.n === 0) this._list.push(b);
    if (b.n >= b.cap) this._grow(b, b.cap * 2);
    const i = b.n++;
    m.toArray(b.mesh.instanceMatrix.array, i * 16);
    const c = b.mesh.instanceColor.array, k = i * 3;
    if (tint && !prim.glow) { c[k] = tint[0]; c[k + 1] = tint[1]; c[k + 2] = tint[2]; } else { c[k] = 1; c[k + 1] = 1; c[k + 2] = 1; }
    const g = b.glow.array, q = i * 4;
    g[q] = glow[0]; g[q + 1] = glow[1]; g[q + 2] = glow[2]; g[q + 3] = glow[3];
  }

  /**
   * Ground discs under a drop: a dark contact shadow (alpha 0..1, radius r) and, with rgb, an additive glow of radius gr.
   */
  disc(x, z, r, shadowA, rgb, gr, gi) {
    const _m = this._dm || (this._dm = new THREE.Matrix4());
    if (shadowA > 0.01 && this._sn < DISC_CAP) {
      const e = _m.elements;
      _m.makeScale(r * 2, 1, r * 2); e[12] = x; e[13] = 0.025 + groundY(x, z); e[14] = z;
      const i = this._sn++;
      _m.toArray(this.shadow.instanceMatrix.array, i * 16);
      const c = this.shadow.instanceColor.array; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = shadowA; // r → alpha (patched shader)
    }
    if (rgb && gi > 0.01 && this._gn < DISC_CAP) {
      _m.makeScale(gr * 2, 1, gr * 2); _m.elements[12] = x; _m.elements[13] = 0.035 + groundY(x, z); _m.elements[14] = z;
      const i = this._gn++;
      _m.toArray(this.glowDisc.instanceMatrix.array, i * 16);
      const c = this.glowDisc.instanceColor.array; c[i * 3] = rgb[0] * gi; c[i * 3 + 1] = rgb[1] * gi; c[i * 3 + 2] = rgb[2] * gi;
    }
  }

  /** Upload this frame's instances; batches not touched this frame are hidden. */
  end() {
    let inst = 0;
    for (const b of this.batches.values()) {
      const m = b.mesh;
      const n = b.n;
      // a batch untouched this frame keeps n = 0 (begin() only resets touched ones; untouched were already 0)
      if (m.count !== n || n) {
        m.count = n;
        m.visible = n > 0;
        if (n) {
          m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true;
          m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true;
          b.glow.clearUpdateRanges(); b.glow.addUpdateRange(0, n * 4); b.glow.needsUpdate = true;
        }
      }
      inst += n;
    }
    for (const [im, n] of [[this.shadow, this._sn], [this.glowDisc, this._gn]]) {
      im.count = n; im.visible = n > 0;
      if (n) {
        im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
        im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
      }
    }
    this.stats.instances = inst;
    this.stats.discs = this._sn + this._gn;
  }

  /** Draw calls this renderer adds right now (visible instanced meshes). */
  drawCalls() {
    let n = 0;
    for (const b of this.batches.values()) if (b.mesh.visible) n++;
    return n + (this.shadow.visible ? 1 : 0) + (this.glowDisc.visible ? 1 : 0);
  }

  /**
   * Compile the drop shaders up front (one hidden instance of every material kind), so the first drop of a session
   * never stalls a frame.
   */
  async warmup() {
    if (!G.renderer || !G.camera) return;
    const seen = new Set();
    const tmp = [];
    for (const p of this.parts.values()) {
      for (const pr of p.prims) {
        const mat = this._material(pr.srcMat);
        if (seen.has(mat)) continue;
        seen.add(mat);
        const b = this._batch(pr);
        tmp.push(b);
      }
    }
    for (const b of tmp) { b.mesh.count = 1; b.mesh.visible = true; b.mesh.instanceMatrix.array.fill(0); }
    this.shadow.visible = true; this.glowDisc.visible = true; this.shadow.count = 1; this.glowDisc.count = 1;
    try { if (G.renderer.compileAsync) await G.renderer.compileAsync(this.group, G.camera, G.scene); else G.renderer.compile(this.group, G.camera, G.scene); } catch (e) { /* optional */ }
    for (const b of tmp) { b.mesh.count = 0; b.mesh.visible = false; }
    this.shadow.visible = false; this.glowDisc.visible = false; this.shadow.count = 0; this.glowDisc.count = 0;
  }
}
