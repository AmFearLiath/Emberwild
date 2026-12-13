// Batched part-rig renderer for regular monsters, allies and mini-bosses (Brief #2, #4, ARCHITECTURE §7/§12).
//
// Each rig GLB (assets/models/rigs/<id>.glb) is a hierarchy of joints with rigid meshes (one primitive, Body or Glow
// material) and one glTF node animation per clip. At load every clip is BAKED into per-part model-space TRS pose tables
// at 30 fps (position, quaternion, scale — scale tracks matter: archer.arrow, bloater.belly_F, harrowgast crows). Per
// frame every visible actor samples its clip (linear between baked frames), cross-fades from the previous clip
// (~0.15 s), composes its parts' world transforms — no Object3D per monster, no skinning.
//
// Pass 3 (perf) — ONE draw per pass for every monster of every rig type:
// - All rigs' parts (Body + Glow, any material) live in ONE combined geometry. Vertex attributes carry the part index
//   + its shadow size rank (`ashPart`) and the part's material: albedo factor baked into the vertex colour, roughness /
//   metalness / glow flag (`ashMat`), emissive × strength (`ashEm`), so one shared MeshStandardMaterial shades them all.
// - Every drawn actor appends a RECORD: one row of a float DataTexture (texel 0 albedo tint, texel 1 fx, then the rows
//   of each part's 3×4 world matrix) and a draw range (its rig's index range; a loose part only its own range).
// - A THREE.BatchedMesh (used only for three's WEBGL_multi_draw path: our own draw lists) renders all records with one
//   multi-draw call; the shaders replace three's `batchingMatrix` with the part's matrix fetched by (gl_DrawID, part),
//   so lighting, fog, normals, shadow coords are three's own code (identical maths to the old instanceMatrix path).
// - Shadows: shared custom depth / distance materials with the same fetch (render/shadowMats.js). The hero light's cube
//   faces draw only the record prefix of actors near the hero (+ debris in its reach); per-pass part budgets are draw
//   ranges: each rig's index blocks are ordered by part size, so a shadow view draws the prefix holding the k largest
//   parts (Medium: 3 into the cube faces, 8 into the moon; High 7 / all); glow parts never cast nor receive shadows.
// - Death breakups (shatter / explode) are records too (one part's index range each) with the FX debris physics and
//   look: a mass kill adds no draw calls (the pass-2 path spawned FX debris kinds: one InstancedMesh per rig part).
// Monster draw calls: 1 (colour) + 1 (moon) + 6 (hero-light cube faces, only with monsters near the hero), independent
// of how many rig types / monsters / loose parts are on screen (the pass-2 renderer drew one InstancedMesh per rig PART
// per pass: 400–900 calls).
//
// Per-actor colour: tint (m.tint [r,g,b]) multiplies the albedo (elite tint, frozen, charring, poison); fx (m.fx
// [r,g,b,w]) adds emissive (hit flash, burning flicker, elite glow, hover) and scales the material's own emissive (w:
// glow dims to 0 when charred, frozen eyes go dull). Capacity grows by doubling.
// Also owns: loose rig parts (death debris that keeps the pose + tint) and shield bubbles (shielding affix).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { partRigShadowMaterials, PART_RIG_PARS } from '../../render/shadowMats.js';
import { fxBudget } from '../../render/fx/common.js';
import { CrowdRenderer } from '../../engine/characters/crowdRenderer.js';
import { groundY } from '../../world/ground.js';

export const BAKE_FPS = 30;
const STRIDE = 10;                 // px py pz qx qy qz qw sx sy sz
const LOOPS = new Set(['Idle', 'Walk', 'Run', 'Fly', 'Block']);
const START_CAP = 256;             // records (grows by doubling)
const MAX_PARTS = 32;
const HEAD = 2;                    // record texels before the part matrices: tint, fx
const NO_SHADOW_RANK = 255;
const MAX_LOOSE = 900;             // plain loose parts (fx: false)
const DEBRIS_CAP = 40;             // live debris chunks per rig part (as the FX kinds' cap)
/** Rig-part debris physics = the FX debris constants the rig kinds were registered with (render/fx/debris.js). */
const DEBRIS = { grav: 22, bounce: 0.28, friction: 0.7, sink: 1.2, heroClear: 1.5 };
const NO_FX = [0, 0, 0, 1];

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _sphere = new THREE.Sphere();
const _m4 = new THREE.Matrix4();
const _col = new THREE.Color();
const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _qt = new THREE.Quaternion();

// ------------------------------------------------------------------------------------------- shaders
/** lights_fragment_begin with shadows skipped for glow fragments (the old Glow meshes had receiveShadow = false). */
function lightsChunk() {
  const src = THREE.ShaderChunk.lights_fragment_begin;
  const parts = src.split('&& receiveShadow )');
  if (parts.length < 2) console.warn('[monsters] lights chunk changed: glow parts will receive shadows');
  return 'bool ashRecv = vAshMat.z < 0.5;\n' + parts.join('&& receiveShadow && ashRecv )');
}

/** The one shared colour material of the batched renderer. */
function makeMaterial(instU, side) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 0, emissive: 0x000000, side });
  m.name = 'monsters_partRig';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.ashInst = instU;
    sh.vertexShader = sh.vertexShader
      .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${PART_RIG_PARS}
attribute vec3 ashMat;
attribute vec3 ashEm;
varying vec4 vInstFx;
varying vec3 vAshEm;
varying vec3 vAshMat;`)
      .replace('#include <batching_vertex>', `mat4 batchingMatrix = ashPartMatrix( gl_DrawID, int( ashPart.x ) );
	vec4 ashHead = texelFetch( ashInst, ivec2( 0, gl_DrawID ), 0 );
	vInstFx = texelFetch( ashInst, ivec2( 1, gl_DrawID ), 0 );
	#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
		vColor.rgb *= ashHead.rgb;
	#endif
	vAshEm = ashEm;
	vAshMat = vec3( ashMat.xy, ashMat.z + 2.0 * ashHead.a );   // z: 0 body, 1 glow, ≥ 2 debris record`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vInstFx;\nvarying vec3 vAshEm;\nvarying vec3 vAshMat;')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vAshEm;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance = totalEmissiveRadiance * vInstFx.w + vInstFx.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vAshMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vAshMat.y;')
      .replace('#include <lights_fragment_begin>', lightsChunk())
      // highlight knee on the LIT colour (not the emissive: elite glows, embers and hit flashes stay as authored):
      // bone-white bodies packed under the hero's carried light blew out into one bloomed white blob
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', `vec3 litC = totalDiffuse + totalSpecular;
	float litHl = max( max( litC.r, litC.g ), litC.b );
	if ( litHl > 0.55 && vAshMat.z < 1.5 ) { float e = litHl - 0.55; litC *= ( 0.55 + e / ( 1.0 + e * 2.2 ) ) / litHl; }
	vec3 outgoingLight = litC + totalEmissiveRadiance;`);
  };
  m.customProgramCacheKey = () => 'ew-monster-partrig-v1';
  return m;
}

// ------------------------------------------------------------------------------------------- geometry
/** Read component c of vertex i (works for interleaved / normalized attributes). */
function comp(a, i, c) { return a.getComponent ? a.getComponent(i, c) : a.array[i * a.itemSize + c]; }

/**
 * One rig's parts → a local geometry with the batched attribute layout (positions stay joint-local: the record's part
 * matrix places them). Per part: {geo, srcMat, glow, rank} in part order. The index buffer holds one block per part,
 * ordered by shadow size rank (largest body part first, glow parts last), so a shadow pass that casts the k largest
 * parts draws just a prefix of the rig's range: `rankEnd[k]` indices. Returns {…arrays, ranges:[{start, count}] (per
 * part, in part order), rankEnd}.
 */
function buildRigGeometry(list) {
  let nv = 0, ni = 0;
  for (const e of list) { const n = e.geo.attributes.position.count; nv += n; ni += e.geo.index ? e.geo.index.count : n; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const part = new Uint8Array(nv * 2), mat = new Float32Array(nv * 3), em = new Float32Array(nv * 3);
  const blocks = [];
  let v = 0;
  list.forEach((e, p) => {
    const g = e.geo, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    const M = e.srcMat || {};
    const useC = !!(C && M.vertexColors);
    const cr = M.color ? M.color.r : 1, cg = M.color ? M.color.g : 1, cb = M.color ? M.color.b : 1;
    const ei = M.emissiveIntensity ?? 1;
    const er = M.emissive ? M.emissive.r * ei : 0, eg = M.emissive ? M.emissive.g * ei : 0, eb = M.emissive ? M.emissive.b * ei : 0;
    const rough = M.roughness ?? 1, metal = M.metalness ?? 0, glow = e.glow ? 1 : 0;
    const n = P.count, base = v;
    for (let i = 0; i < n; i++, v++) {
      const o = v * 3;
      pos[o] = comp(P, i, 0); pos[o + 1] = comp(P, i, 1); pos[o + 2] = comp(P, i, 2);
      if (N) { nor[o] = comp(N, i, 0); nor[o + 1] = comp(N, i, 1); nor[o + 2] = comp(N, i, 2); } else nor[o + 1] = 1;
      col[o] = (useC ? comp(C, i, 0) : 1) * cr; col[o + 1] = (useC ? comp(C, i, 1) : 1) * cg; col[o + 2] = (useC ? comp(C, i, 2) : 1) * cb;
      part[v * 2] = p; part[v * 2 + 1] = e.rank;
      mat[o] = rough; mat[o + 1] = metal; mat[o + 2] = glow;
      em[o] = er; em[o + 1] = eg; em[o + 2] = eb;
    }
    const I = g.index;
    const b = new Uint32Array(I ? I.count : n);
    if (I) for (let i = 0; i < I.count; i++) b[i] = base + I.getX(i);
    else for (let i = 0; i < n; i++) b[i] = base + i;
    blocks.push({ p, rank: e.rank, idx: b });
  });
  blocks.sort((a, b) => a.rank - b.rank || a.p - b.p);
  const idx = new Uint32Array(ni);
  const ranges = new Array(list.length);
  const rankEnd = [0];
  let k = 0;
  for (const bl of blocks) {
    idx.set(bl.idx, k);
    ranges[bl.p] = { start: k, count: bl.idx.length };
    k += bl.idx.length;
    if (bl.rank < NO_SHADOW_RANK) rankEnd.push(k);
  }
  return { pos, nor, col, part, mat, em, idx, nv, ni, ranges, rankEnd };
}

/** A loaded + baked rig: parts, clips, extras and its slice of the combined geometry. */
class Rig {
  constructor(id) {
    this.id = id;
    this.ready = false;
    this.parts = [];        // {name, geo (GLB geometry), srcMat, glow, center:[x,y,z], half, vol, sizeRank, debrisKind, start, count}
    this.clips = new Map(); // name → {name, dur, n, data, loop}
    this.extras = {};
    this.count = 0;         // actors drawn this frame
    this.nearCount = 0;     // ... of which near the hero (they also render into point-light shadows)
    this.height = 2; this.radius = 0.5;
    this.local = null;      // rig geometry (batched layout) before it is copied into the combined buffers
    this.indexStart = 0; this.indexCount = 0;   // range in the combined index buffer (elements)
    this.rankEnd = [0];     // indices of the k largest body parts (shadow-pass prefixes of the range)
    this.moonCount = 0; this.cubeCount = 0;     // shadow-pass index counts for the current budgets
    this.frame = -1;
  }
  has(clip) { return this.clips.has(clip); }
  dur(clip) { const c = this.clips.get(clip); return c ? c.dur : 0; }
  impact(clip) { const v = this.extras['impact_' + clip]; return typeof v === 'number' ? v : this.dur(clip) * 0.5; }
  reach(clip) { const v = this.extras['reach_' + clip]; return typeof v === 'number' ? v : this.radius + 1; }
  /** Ground speed (m/s) at play rate 1 for a locomotion clip (speed_Run / speed_Walk extras). */
  speed(clip) { const v = this.extras['speed_' + clip]; return typeof v === 'number' ? v : 0; }
}

export class MonsterRenderer {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'monsters';
    this.group.matrixAutoUpdate = false;
    this.rigs = new Map();
    this.loading = new Map();
    this.frustum = new THREE.Frustum();
    this._pv = new THREE.Matrix4();
    this.A = new Float32Array(MAX_PARTS * STRIDE);
    this.B = new Float32Array(MAX_PARTS * STRIDE);
    this.loose = [];
    this.bubbles = [];
    this.bubbleMeshes = [];
    this.shadows = true;
    this.stats = { actors: 0, loose: 0, rigsDrawn: 0, records: 0, near: 0 };
    // batched state
    this.mesh = null;                      // THREE.BatchedMesh (multi-draw carrier)
    this.material = null; this.depthMat = null; this.distMat = null;
    this.instU = { value: null };          // record texture uniform (shared by the 3 materials)
    this.moonParts = 8; this.cubeParts = 3;
    this.maxParts = 1; this.W = HEAD + 3;  // record row width (texels)
    this.cap = 0; this.data = null; this.tex = null; this.starts = null;
    this.counts = null; this.countsMoon = null; this.countsCube = null;   // per-pass index counts of each record
    this.recCount = 0;                     // records this frame
    this.nearRec = 0;                      // the first nearRec records are near the hero
    this._geoDirty = false;
    this._warm = 0;
    this._frame = 0;
    this._rigsDrawn = 0;
    this._shadowKind = null;
    this._debrisN = 0;                     // live debris chunks (fxBudget().debris cap)
    this.fxDebris = false;                 // A/B: rig-part breakups as the pass-2 FX debris kinds (?mondebris=fx)
    // E5: Gegnerarten aus dem Charakter-Baukasten (Skinned, instanziert) – alle anderen bleiben Teil-Rigs
    this.crowd = new CrowdRenderer();
  }

  init() {
    this.fxDebris = !!(G.params && G.params.get && G.params.get('mondebris') === 'fx');
    G.scene.add(this.group);
    G.scene.add(this.crowd.group);
    this.shadows = G.quality ? G.quality.name !== 'low' : true;
    this._shadowBudget();
    G.events.on('quality:changed', ({ name }) => { this.setShadows(name !== 'low'); this._warm = Math.max(this._warm, 3); });
    // (re)compile the colour / depth / distance programs for the current lights in a normal frame (one degenerate
    // record), so the first monster of a session / after a preset switch never stalls a frame
    G.events.on('game:ready', () => { this._warm = Math.max(this._warm, 3); });
    G.events.on('area:enter', () => { this._warm = Math.max(this._warm, 3); });
  }

  setShadows(on) {
    this.shadows = on;
    this._shadowBudget();
    this._shadowKind = null;
    if (this.mesh) this.mesh.castShadow = on;
  }

  /**
   * Called (via lights.js) right before each shadow view renders: 'point' = a cube face of a shadow-casting point light
   * (only the records of actors near the hero, the largest parts), 'dir' = the moon shadow (everyone, the moon budget).
   * Nobody near the hero → the batch drops out of the 6 cube passes entirely.
   */
  shadowPass(kind) {
    if (kind === this._shadowKind) return;
    this._shadowKind = kind;
    if (this.mesh) this.mesh.castShadow = this.shadows && (kind !== 'point' || this.nearRec > 0);
  }

  /**
   * How many of each rig's largest parts cast shadows (QA r3: the pass-2 renderer's draw calls scaled with rig types ×
   * parts × shadow views). With one multi-draw per pass the budget no longer saves draw calls, it keeps the shadow look
   * and the vertex work of the 6 cube faces: High = 7 parts into the hero light's cube shadow, all into the moon shadow;
   * Medium = 3 / 8.
   */
  _shadowBudget() {
    const high = !!(G.quality && G.quality.name === 'high');
    this.cubeParts = high ? 7 : 3;
    this.moonParts = high ? 99 : 8;
    for (const rig of this.rigs.values()) this._rigBudget(rig);
  }

  /** Shadow-pass index counts of a rig: its k largest body parts are the first k index blocks. */
  _rigBudget(rig) {
    const E = rig.rankEnd, n = E.length - 1;
    rig.moonCount = E[Math.min(n, this.moonParts)];
    rig.cubeCount = E[Math.min(n, this.cubeParts)];
  }

  /** Rig if loaded and baked, else null. */
  rig(id) { const r = this.rigs.get(id); return r && r.ready ? r : this.crowd.rig(id); }

  /** Load + bake a rig (cached). Resolves to the Rig (or null if the GLB is missing). */
  load(id) {
    if (this.loading.has(id)) return this.loading.get(id);
    if (this.crowd.handles(id)) { const p = this.crowd.load(id); this.loading.set(id, p); return p; }
    const path = `assets/models/rigs/${id}.glb`;
    const p = (G.assets.has(path) ? G.assets.loadGLB(path) : Promise.reject(new Error('missing ' + path)))
      .then((gltf) => this._bake(id, gltf))
      .catch((e) => { console.warn(`[monsters] rig ${id} unavailable`, e && e.message); return null; });
    this.loading.set(id, p);
    return p;
  }

  _bake(id, gltf) {
    const t0 = performance.now();
    const src = gltf.scene.getObjectByName(id) || gltf.scene.children[0];
    const root = src.clone(true);
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.set(1, 1, 1);
    const rig = new Rig(id);
    rig.extras = { ...(src.userData || {}) };
    rig.height = rig.extras.height || 2;
    rig.radius = rig.extras.radius || 0.5;
    const nodes = new Map();
    const meshes = [];
    root.traverse((o) => { nodes.set(o.name, o); if (o.isMesh) meshes.push(o); });
    if (meshes.length > MAX_PARTS) meshes.length = MAX_PARTS;
    for (const mesh of meshes) {
      const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const geo = mesh.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox;
      const center = [(bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2];
      const half = Math.max(0.04, Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) / 2);
      const glow = /glow/i.test(mesh.name) || /glow/i.test(srcMat.name || '');
      const vol = (bb.max.x - bb.min.x) * (bb.max.y - bb.min.y) * (bb.max.z - bb.min.z);
      if (srcMat.map || srcMat.normalMap || srcMat.emissiveMap || srcMat.transparent) console.warn(`[monsters] rig ${id}: material ${srcMat.name} uses maps / transparency the batched renderer ignores`);
      const hx = Math.max(0.01, (bb.max.x - bb.min.x) / 2), hy = Math.max(0.01, (bb.max.y - bb.min.y) / 2), hz = Math.max(0.01, (bb.max.z - bb.min.z) / 2);
      rig.parts.push({ name: mesh.name, geo, srcMat, glow, center, half, hx, hy, hz, vol, sizeRank: NO_SHADOW_RANK, debrisKind: null, start: 0, count: 0, live: 0 });
    }
    // shadow size ranks among the body parts: the largest parts cast into the cube / moon shadows first (budgets above)
    const bySize = rig.parts.filter((p) => !p.glow).sort((a, b) => b.vol - a.vol);
    bySize.forEach((p, i) => { p.sizeRank = Math.min(NO_SHADOW_RANK - 1, i); });
    // bake every clip
    const P = meshes.length;
    for (const clip of gltf.animations) {
      const tracks = [];
      for (const tr of clip.tracks) {
        const dot = tr.name.lastIndexOf('.');
        const node = nodes.get(tr.name.slice(0, dot));
        const prop = tr.name.slice(dot + 1);
        if (!node || !(prop === 'position' || prop === 'quaternion' || prop === 'scale')) continue;
        tracks.push({ node, prop, interp: tr.createInterpolant() });
      }
      const dur = clip.duration;
      const n = Math.max(2, Math.round(dur * BAKE_FPS) + 1);
      const data = new Float32Array(n * P * STRIDE);
      for (let f = 0; f < n; f++) {
        const t = Math.min(dur, f / BAKE_FPS);
        for (const tk of tracks) {
          tk.node[tk.prop].fromArray(tk.interp.evaluate(t));
          if (tk.prop === 'quaternion') tk.node.quaternion.normalize();
        }
        root.updateMatrixWorld(true);
        for (let p = 0; p < P; p++) {
          meshes[p].matrixWorld.decompose(_p, _q, _s);
          const o = (f * P + p) * STRIDE;
          data[o] = _p.x; data[o + 1] = _p.y; data[o + 2] = _p.z;
          data[o + 3] = _q.x; data[o + 4] = _q.y; data[o + 5] = _q.z; data[o + 6] = _q.w;
          data[o + 7] = _s.x; data[o + 8] = _s.y; data[o + 9] = _s.z;
        }
      }
      rig.clips.set(clip.name, { name: clip.name, dur, n, data, loop: LOOPS.has(clip.name) });
    }
    // the rig's slice of the combined geometry (copied in at the next rebuild)
    rig.local = buildRigGeometry(rig.parts.map((p) => ({ geo: p.geo, srcMat: p.srcMat, glow: p.glow, rank: p.glow ? NO_SHADOW_RANK : p.sizeRank })));
    rig.local.ranges.forEach((r, i) => { rig.parts[i].start = r.start; rig.parts[i].count = r.count; });
    rig.indexCount = rig.local.ni;
    rig.rankEnd = rig.local.rankEnd;
    this._rigBudget(rig);
    // every body part is also an FX debris kind (pass-2 contract): death breakups fly as real rig parts
    if (G.fx && typeof G.fx.registerDebrisKind === 'function') {
      meshes.forEach((mesh, i) => {
        const part = rig.parts[i];
        if (part.glow) return;
        try {
          G.fx.registerDebrisKind(`rig:${id}:${i}`, mesh.geometry, part.srcMat, { cap: 40, bounce: 0.28, friction: 0.7, life: [3.5, 5.5], castShadow: true, spin: 9 });
          part.debrisKind = `rig:${id}:${i}`;
        } catch (e) { part.debrisKind = null; }
      });
    }
    this._ensureBatch(rig.parts[0] && rig.parts[0].srcMat);
    if (P > this.maxParts) { this.maxParts = P; this._alloc(Math.max(this.cap, START_CAP), HEAD + P * 3); }
    rig.ready = true;
    rig.bakeMs = performance.now() - t0;
    this.rigs.set(id, rig);
    this._geoDirty = true;
    return rig;
  }

  /** Create the shared material, shadow materials and the multi-draw carrier (once). */
  _ensureBatch(srcMat) {
    if (this.mesh) return;
    this.material = makeMaterial(this.instU, srcMat ? srcMat.side : THREE.FrontSide);
    const sh = partRigShadowMaterials(this.instU);
    this.depthMat = sh.depth; this.distMat = sh.dist;
    // BatchedMesh only for three's multi-draw path (USE_BATCHING programs + WEBGL_multi_draw): no addGeometry /
    // addInstance — the combined geometry and the per-pass draw lists are ours
    const bm = new THREE.BatchedMesh(1, 3, 3, this.material);
    bm.perObjectFrustumCulled = false;
    bm.sortObjects = false;
    bm.frustumCulled = false;
    bm.matrixAutoUpdate = false;
    bm.castShadow = this.shadows;
    bm.receiveShadow = true;
    bm.customDepthMaterial = this.depthMat;
    bm.customDistanceMaterial = this.distMat;
    bm.visible = false;
    bm.name = 'monsters_partRig';
    bm._multiDrawBytesPerElement = 4;
    // colour pass (and any other scene render): every record, full ranges; shadow views draw each record's shadow-budget
    // index prefix (countsMoon / countsCube): the moon every record, point-light cube faces only the near-hero prefix
    bm.onBeforeRender = () => { bm._multiDrawCounts = this.counts; bm._multiDrawCount = this.recCount; };
    bm.onBeforeShadow = (r, obj, cam, shadowCam) => {
      const cube = !!(shadowCam && shadowCam.isPerspectiveCamera);
      bm._multiDrawCounts = cube ? this.countsCube : this.countsMoon;
      bm._multiDrawCount = cube ? this.nearRec : this.recCount;
    };
    bm.onAfterShadow = () => { bm._multiDrawCounts = this.counts; bm._multiDrawCount = this.recCount; };
    for (const m of [this.material, this.depthMat, this.distMat]) G.assets?.markShared?.(m);
    this.mesh = bm;
    this.group.add(bm);
    this._alloc(START_CAP, this.W);
  }

  /** (Re)allocate the record texture + draw lists (capacity / row width), keeping this frame's records. */
  _alloc(cap, W) {
    const maxTex = G.renderer ? G.renderer.capabilities.maxTextureSize : 4096;
    cap = Math.min(cap, maxTex);
    const data = new Float32Array(W * cap * 4);
    const old = this.data, oldW = this.W;
    if (old) {
      const rows = Math.min(this.recCount, cap), cw = Math.min(oldW, W) * 4;
      for (let r = 0; r < rows; r++) data.set(old.subarray(r * oldW * 4, r * oldW * 4 + cw), r * W * 4);
    }
    const tex = new THREE.DataTexture(data, W, cap, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false; tex.flipY = false;
    tex.name = 'monsterRecords';
    tex.needsUpdate = true;
    // allocate the full storage now: later uploads send only the rows in use (image.height = record count)
    try { if (G.renderer) { G.renderer.initTexture(tex); tex.userData.alloc = true; } } catch (e) { tex.userData.alloc = false; }
    const grow = (old) => { const a = new Int32Array(cap); if (old) a.set(old.subarray(0, Math.min(old.length, cap))); return a; };
    const starts = grow(this.starts), counts = grow(this.counts), countsMoon = grow(this.countsMoon), countsCube = grow(this.countsCube);
    if (this.tex) this.tex.dispose();
    this.data = data; this.tex = tex; this.W = W; this.cap = cap; this.starts = starts;
    this.counts = counts; this.countsMoon = countsMoon; this.countsCube = countsCube;
    this.instU.value = tex;
    if (this.mesh) { this.mesh._multiDrawStarts = starts; this.mesh._multiDrawCounts = counts; }
  }

  _grow(need) {
    let cap = Math.max(this.cap, START_CAP);
    while (cap < need) cap *= 2;
    this._alloc(cap, this.W);
    return need <= this.cap;
  }

  /** Copy every baked rig into one combined geometry (after new rigs were baked). */
  _rebuildGeometry() {
    this._geoDirty = false;
    if (!this.mesh) return;
    const rigs = [...this.rigs.values()].filter((r) => r.ready && r.local);
    let nv = 0, ni = 0;
    for (const r of rigs) { nv += r.local.nv; ni += r.local.ni; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    const part = new Uint8Array(nv * 2), mat = new Float32Array(nv * 3), em = new Float32Array(nv * 3);
    const idx = new Uint32Array(Math.max(3, ni));
    let v = 0, k = 0;
    for (const r of rigs) {
      const L = r.local;
      pos.set(L.pos, v * 3); nor.set(L.nor, v * 3); col.set(L.col, v * 3); part.set(L.part, v * 2); mat.set(L.mat, v * 3); em.set(L.em, v * 3);
      r.indexStart = k;
      for (let i = 0; i < L.ni; i++) idx[k++] = L.idx[i] + v;
      v += L.nv;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('ashPart', new THREE.BufferAttribute(part, 2));
    geo.setAttribute('ashMat', new THREE.BufferAttribute(mat, 3));
    geo.setAttribute('ashEm', new THREE.BufferAttribute(em, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);   // never culled as a whole (frustumCulled is off)
    G.assets?.markShared?.(geo);
    const old = this.mesh.geometry;
    this.mesh.geometry = geo;
    if (old) old.dispose();
    this.vertexCount = nv; this.indexCount = ni;
  }

  // ------------------------------------------------------------------------------------------- frame
  /** Start a frame: refresh the view frustum, reset the record list. */
  begin() {
    this.crowd.begin();
    const cam = G.camera;
    if (cam) {
      cam.updateMatrixWorld();
      this._pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this._pv);
    }
    if (this._geoDirty) this._rebuildGeometry();
    for (const rig of this.rigs.values()) { rig.count = 0; rig.nearCount = 0; }
    this.recCount = 0; this.nearRec = 0;
    this._frame++; this._rigsDrawn = 0;
    this._shadowKind = null;   // near counts change every frame: the first shadow view re-applies castShadow
    this.bubbles.length = 0;
    this.stats.actors = 0;
  }

  /** Everything drawn so far this frame is "near the hero" (point-light shadow casters). */
  markNear() {
    this.crowd.markNear();
    this.nearRec = this.recCount;
    for (const rig of this.rigs.values()) rig.nearCount = rig.count;
  }

  /** Sphere-in-view test (with margin for shadows). */
  visible(x, y, z, r) {
    _sphere.center.set(x, y, z); _sphere.radius = r;
    return this.frustum.intersectsSphere(_sphere);
  }

  /**
   * Sample a clip at time t into out (model-space TRS per part). Loops wrap, one-shots clamp.
   */
  sample(rig, clip, t, out) {
    const P = rig.parts.length, n = clip.n, d = clip.data;
    if (clip.loop && clip.dur > 0) { t %= clip.dur; if (t < 0) t += clip.dur; }
    let f = t * BAKE_FPS;
    const maxF = n - 1;
    if (!(f > 0)) f = 0; else if (f > maxF) f = maxF;
    const i0 = f | 0, i1 = i0 < maxF ? i0 + 1 : maxF, a = f - i0;
    const o0 = i0 * P * STRIDE, o1 = i1 * P * STRIDE;
    const L = P * STRIDE;
    if (a < 1e-4) { for (let k = 0; k < L; k++) out[k] = d[o0 + k]; return; }
    for (let k = 0; k < L; k += STRIDE) {
      const a0 = o0 + k, a1 = o1 + k;
      out[k] = d[a0] + (d[a1] - d[a0]) * a;
      out[k + 1] = d[a0 + 1] + (d[a1 + 1] - d[a0 + 1]) * a;
      out[k + 2] = d[a0 + 2] + (d[a1 + 2] - d[a0 + 2]) * a;
      let x1 = d[a1 + 3], y1 = d[a1 + 4], z1 = d[a1 + 5], w1 = d[a1 + 6];
      const x0 = d[a0 + 3], y0 = d[a0 + 4], z0 = d[a0 + 5], w0 = d[a0 + 6];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      const qx = x0 + (x1 - x0) * a, qy = y0 + (y1 - y0) * a, qz = z0 + (z1 - z0) * a, qw = w0 + (w1 - w0) * a;
      const il = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
      out[k + 3] = qx * il; out[k + 4] = qy * il; out[k + 5] = qz * il; out[k + 6] = qw * il;
      out[k + 7] = d[a0 + 7] + (d[a1 + 7] - d[a0 + 7]) * a;
      out[k + 8] = d[a0 + 8] + (d[a1 + 8] - d[a0 + 8]) * a;
      out[k + 9] = d[a0 + 9] + (d[a1 + 9] - d[a0 + 9]) * a;
    }
  }

  /** out = lerp(out, other, w) per part (nlerp for rotations). */
  _blend(out, other, w, P) {
    const L = P * STRIDE;
    for (let k = 0; k < L; k += STRIDE) {
      out[k] += (other[k] - out[k]) * w;
      out[k + 1] += (other[k + 1] - out[k + 1]) * w;
      out[k + 2] += (other[k + 2] - out[k + 2]) * w;
      let x1 = other[k + 3], y1 = other[k + 4], z1 = other[k + 5], w1 = other[k + 6];
      const x0 = out[k + 3], y0 = out[k + 4], z0 = out[k + 5], w0 = out[k + 6];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      const qx = x0 + (x1 - x0) * w, qy = y0 + (y1 - y0) * w, qz = z0 + (z1 - z0) * w, qw = w0 + (w1 - w0) * w;
      const il = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
      out[k + 3] = qx * il; out[k + 4] = qy * il; out[k + 5] = qz * il; out[k + 6] = qw * il;
      out[k + 7] += (other[k + 7] - out[k + 7]) * w;
      out[k + 8] += (other[k + 8] - out[k + 8]) * w;
      out[k + 9] += (other[k + 9] - out[k + 9]) * w;
    }
  }

  /** Compute the current pose of an actor (blended) into this.A. Returns the rig or null. */
  pose(m) {
    const rig = this.rig(m.rig);
    if (!rig) return null;
    const an = m.anim;
    const clip = rig.clips.get(an.clip) || rig.clips.get('Idle');
    if (!clip) return null;
    this.sample(rig, clip, an.t, this.A);
    if (an.blend > 0 && an.prev) {
      const pc = rig.clips.get(an.prev);
      if (pc) {
        this.sample(rig, pc, an.prevT, this.B);
        let w = an.blend / an.blendDur;   // weight of the previous clip (1 → 0)
        w = w * w * (3 - 2 * w);
        this._blend(this.A, this.B, w, rig.parts.length);
      }
    }
    return rig;
  }

  /** Reserve the next record (grows the buffers). Returns its index or -1. */
  _record() {
    if (this._geoDirty) this._rebuildGeometry();
    const rec = this.recCount;
    if (rec >= this.cap && !this._grow(rec + 1)) return -1;
    this.recCount = rec + 1;
    return rec;
  }

  /**
   * Append one record for actor m (pose from m.anim, transform from m.pos/rot/scale/yOff/offZ, colours from
   * m.tint [r,g,b] and m.fx [r,g,b,w]).
   */
  draw(m) {
    m.pos.y = groundY(m.pos.x, m.pos.z);
    if (this.crowd.rigs.has(m.rig)) { const ok = this.crowd.draw(m); if (ok) this.stats.actors++; return ok; }
    const rig = this.pose(m);
    if (!rig || !this.mesh) return false;
    const rec = this._record();
    if (rec < 0) return false;
    rig.count++;
    if (rig.frame !== this._frame) { rig.frame = this._frame; this._rigsDrawn++; }
    this.stats.actors++;
    this.starts[rec] = rig.indexStart * 4;
    this.counts[rec] = rig.indexCount;
    this.countsMoon[rec] = rig.moonCount;
    this.countsCube[rec] = rig.cubeCount;
    const A = this.A, D = this.data;
    const c = Math.cos(m.rot), s = Math.sin(m.rot), k = m.scale || 1;
    const px = m.pos.x, py = m.pos.y + (m.yOff || 0), pz = m.pos.z, offZ = m.offZ || 0;
    const tint = m.tint, fx = m.fx;
    let o = rec * this.W * 4;
    D[o] = tint[0]; D[o + 1] = tint[1]; D[o + 2] = tint[2]; D[o + 3] = 0;
    D[o + 4] = fx[0]; D[o + 5] = fx[1]; D[o + 6] = fx[2]; D[o + 7] = fx[3];
    o += 8;
    const P = rig.parts.length;
    for (let p = 0; p < P; p++, o += 12) {
      const b = p * STRIDE;
      const x = A[b + 3], y = A[b + 4], z = A[b + 5], w = A[b + 6];
      const sx = A[b + 7], sy = A[b + 8], sz = A[b + 9];
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
      const wx = w * x2, wy = w * y2, wz = w * z2;
      // model-space rotation*scale columns
      const m00 = (1 - (yy + zz)) * sx, m10 = (xy + wz) * sx, m20 = (xz - wy) * sx;
      const m01 = (xy - wz) * sy, m11 = (1 - (xx + zz)) * sy, m21 = (yz + wx) * sy;
      const m02 = (xz + wy) * sz, m12 = (yz - wx) * sz, m22 = (1 - (xx + yy)) * sz;
      const tx = A[b], ty = A[b + 1], tz = A[b + 2] + offZ;
      // world = T(pos) · Ry(rot) · S(k) · part   (Ry: x' = c x + s z, z' = −s x + c z); stored as 3 rows
      D[o] = (c * m00 + s * m20) * k; D[o + 1] = (c * m01 + s * m21) * k; D[o + 2] = (c * m02 + s * m22) * k; D[o + 3] = px + (c * tx + s * tz) * k;
      D[o + 4] = m10 * k; D[o + 5] = m11 * k; D[o + 6] = m12 * k; D[o + 7] = py + ty * k;
      D[o + 8] = (-s * m00 + c * m20) * k; D[o + 9] = (-s * m01 + c * m21) * k; D[o + 10] = (-s * m02 + c * m22) * k; D[o + 11] = pz + (-s * tx + c * tz) * k;
    }
    return true;
  }

  // ------------------------------------------------------------------------------------------- loose parts
  /**
   * Break an actor into loose rigid parts from its current pose (shatter / explode deaths).
   * opts: {dirX, dirZ (push direction), strength (m/s), up, spin, life, color (debris tint, hex), maxHalf,
   *        fx: false → the renderer's plain loose parts instead of debris (keep the pose tint: opts.tint [r,g,b],
   *        opts.fx [r,g,b,w], shrink)}
   * Debris (default) = the look and physics of the pass-2 FX rig-part debris kinds (render/fx/debris.js: bounce 0.28,
   * friction 0.7, settle flat, wall bounce, sink, early sink at the hero's feet; colour tint, no received shadows, every
   * part casts) but drawn as records of the one multi-draw: a mass kill no longer adds an InstancedMesh draw per rig part
   * per pass (`?mondebris=fx` / `renderer.fxDebris = true` restores the FX kinds for A/B).
   */
  breakApart(m, opts = {}) {
    if (this.crowd.rigs.has(m.rig)) return 0;   // Skinned-Figuren zerfallen nicht in Teile
    const rig = this.pose(m);
    if (!rig) return 0;
    const A = this.A;
    const c = Math.cos(m.rot), s = Math.sin(m.rot), k = m.scale || 1;
    const offZ = m.offZ || 0;
    const str = opts.strength ?? 5, up = opts.up ?? 4, spin = opts.spin ?? 10;
    const dx = opts.dirX || 0, dz = opts.dirZ || 0;
    const cxW = m.pos.x, czW = m.pos.z, yW = groundY(m.pos.x, m.pos.z) + (m.yOff || 0);
    const hy = m.rot / 2;
    const ry = new THREE.Quaternion(0, Math.sin(hy), 0, Math.cos(hy));
    const debris = opts.fx !== false;
    const fxKinds = debris && this.fxDebris && !!G.fx.debrisFrom && rig.parts.some((pp) => pp.debrisKind);
    let tint = null;
    if (debris) { _col.set(opts.color ?? 0xffffff); tint = [_col.r, _col.g, _col.b]; }
    for (let p = 0; p < rig.parts.length; p++) {
      const part = rig.parts[p];
      const o = p * STRIDE;
      if (A[o + 7] < 0.05) continue; // hidden parts (unnocked arrow, departed crows)
      if (opts.maxHalf && part.half * A[o + 7] * k > opts.maxHalf) continue;   // burst bodies: the big hull parts vanish in the blast
      if (debris && part.glow) continue;                                        // glow bits (eyes, embers) vanish in the blast
      // world rotation = Ry(rot) * q
      _q.set(A[o + 3], A[o + 4], A[o + 5], A[o + 6]);
      const qw = ry.clone().multiply(_q);
      const sc = A[o + 7] * k;
      // joint origin + world position of the part's bbox centre
      const lx = A[o] * k, ly = A[o + 1] * k, lz = (A[o + 2] + offZ) * k;
      const jx = cxW + c * lx + s * lz, jy = yW + ly, jz = czW - s * lx + c * lz;
      _p.set(part.center[0] * sc, part.center[1] * sc, part.center[2] * sc).applyQuaternion(qw);
      const wxp = jx + _p.x, wyp = jy + _p.y, wzp = jz + _p.z;
      // push away from the body centre plus the killer direction
      let ox = wxp - cxW, oz = wzp - czW;
      const ol = Math.hypot(ox, oz) || 1;
      ox /= ol; oz /= ol;
      const r = 0.45 + Math.random() * 0.8;
      const vx = (ox * 0.6 + dx) * str * r + (Math.random() - 0.5) * 1.5;
      const vy = up * (0.5 + Math.random() * 0.8);
      const vz = (oz * 0.6 + dz) * str * r + (Math.random() - 0.5) * 1.5;
      const life = (opts.life ?? 4.5) * (0.8 + Math.random() * 0.4);
      if (fxKinds) {
        if (!part.debrisKind) continue;
        // world matrix of the part (rotation Ry(rot)·q, scale, joint-origin position) → FX debris chunk
        _m4.compose(_p.set(jx, jy, jz), qw, _s.setScalar(sc));
        G.fx.debrisFrom(part.debrisKind, _m4, { vx, vy, vz, spin: spin * 0.6, life, color: opts.color });
        continue;
      }
      const sp = debris ? spin * 0.6 * 2 : spin;   // FX debris: ±spin·0.6 rad/s per axis; plain loose parts: ±spin/2
      const d = {
        rig, p, flag: debris ? 1 : 0,
        px: wxp, py: debris ? wyp : Math.max(0.05, wyp), pz: wzp,
        qx: qw.x, qy: qw.y, qz: qw.z, qw: qw.w, sc,
        vx, vy, vz,
        wx: (Math.random() - 0.5) * sp, wy: (Math.random() - 0.5) * sp, wz: (Math.random() - 0.5) * sp,
        t: 0, life, rest: false, shrink: !debris && !!opts.shrink,
        tint: debris ? tint : (opts.tint ? opts.tint.slice() : m.tint.slice()),
        fx: debris ? NO_FX : (opts.fx ? opts.fx.slice() : [0, 0, 0, m.fx[3]]),
      };
      this._addLoose(d);
    }
    return rig.parts.length;
  }

  /** Add a loose part within the budgets (debris: 40 per rig part + the preset's FX debris total, oldest recycled). */
  _addLoose(d) {
    const L = this.loose;
    const part = d.rig.parts[d.p];
    if (d.flag) {
      // one budget with the FX debris (bone / ice / flesh chunks of the same deaths), as when rig parts were FX kinds
      const budget = fxBudget().debris - (G.fx && G.fx.debrisSys ? G.fx.debrisSys.total | 0 : 0);
      if ((part.live || 0) >= DEBRIS_CAP || this._debrisN >= budget) {
        if (!part.live) return;
        let best = -1, bk = -1;
        for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.rig === d.rig && e.p === d.p) { const q = e.t / e.life; if (q > bk) { bk = q; best = i; } } }
        if (best >= 0) { L[best] = d; return; }
        return;
      }
      part.live = (part.live || 0) + 1;
      this._debrisN++;
    } else if (L.length >= MAX_LOOSE) {
      this._dropLoose(0);
    }
    L.push(d);
  }

  _dropLoose(i) {
    const L = this.loose, d = L[i];
    if (d.flag) { const part = d.rig.parts[d.p]; part.live = Math.max(0, (part.live || 0) - 1); this._debrisN = Math.max(0, this._debrisN - 1); }
    L[i] = L[L.length - 1]; L.pop();
  }

  /** Lowest point below the centre of a loose part's oriented, scaled box (half extents hx·sc …). */
  _extentY(d) {
    const part = d.rig.parts[d.p];
    const x = d.qx, y = d.qy, z = d.qz, w = d.qw;
    const r10 = 2 * (x * y + w * z), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - w * x);
    return (Math.abs(r10) * part.hx + Math.abs(r11) * part.hy + Math.abs(r12) * part.hz) * d.sc;
  }

  /** One physics step of a loose part (port of the FX debris step for rig parts). */
  _stepLoose(d, dt, nav) {
    d.vy -= DEBRIS.grav * dt;
    const nx = d.px + d.vx * dt, nz = d.pz + d.vz * dt;
    if (nav && d.py < 2.2 && (d.vx !== 0 || d.vz !== 0) && nav.isWalkable(d.px, d.pz) && !nav.isWalkable(nx, nz)) {
      d.vx *= -0.35; d.vz *= -0.35;     // bounce off walls / props
    } else { d.px = nx; d.pz = nz; }
    d.py += d.vy * dt;
    // integrate orientation: q += 0.5 * (0, w) * q * dt
    let qx = d.qx, qy = d.qy, qz = d.qz, qw = d.qw;
    const wx = d.wx, wy = d.wy, wz = d.wz, h = 0.5 * dt;
    const ddx = h * (wx * qw + wy * qz - wz * qy), ddy = h * (wy * qw + wz * qx - wx * qz);
    const ddz = h * (wz * qw + wx * qy - wy * qx), ddw = h * (-wx * qx - wy * qy - wz * qz);
    qx += ddx; qy += ddy; qz += ddz; qw += ddw;
    const inv = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
    d.qx = qx * inv; d.qy = qy * inv; d.qz = qz * inv; d.qw = qw * inv;
    // ground contact against the oriented box's lowest point
    const ey = this._extentY(d);
    if (d.py < ey) {
      d.py = ey;
      if (d.vy < -1.6) {
        d.vy = -d.vy * DEBRIS.bounce;
        const f = 1 - DEBRIS.friction * 0.45;
        d.vx *= f; d.vz *= f;
        d.wx *= 0.6; d.wy *= 0.6; d.wz *= 0.6;
      } else {
        d.vy = 0;
        const f = Math.max(0, 1 - DEBRIS.friction * 7 * dt);
        d.vx *= f; d.vz *= f;
        const wf = Math.max(0, 1 - 6 * dt);
        d.wx *= wf; d.wy *= wf; d.wz *= wf;
        this._settleLoose(d, dt);
        const sp = d.vx * d.vx + d.vz * d.vz;
        const ws = d.wx * d.wx + d.wy * d.wy + d.wz * d.wz;
        if (sp < 0.02 && ws < 0.08 && d.t > 0.4) d.rest = true;
      }
    }
  }

  /** Rotate a grounded part toward lying on its flattest face (the short axis most aligned with up). */
  _settleLoose(d, dt) {
    const part = d.rig.parts[d.p];
    _q.set(d.qx, d.qy, d.qz, d.qw);
    const x = _q.x, y = _q.y, z = _q.z, w = _q.w;
    const r0 = 2 * (x * y + w * z), r1 = 1 - 2 * (x * x + z * z), r2 = 2 * (y * z - w * x); // world-y row of R
    const h0 = part.hx * d.sc, h1 = part.hy * d.sc, h2 = part.hz * d.sc;
    const longest = h0 > h1 ? (h0 > h2 ? 0 : 2) : (h1 > h2 ? 1 : 2);
    const s0 = longest === 0 ? -1 : Math.abs(r0) / h0, s1 = longest === 1 ? -1 : Math.abs(r1) / h1, s2 = longest === 2 ? -1 : Math.abs(r2) / h2;
    const best = s0 >= s1 && s0 >= s2 ? 0 : (s1 >= s2 ? 1 : 2);
    const rb = best === 0 ? r0 : best === 1 ? r1 : r2;
    const sign = rb >= 0 ? 1 : -1;
    _v.set(best === 0 ? sign : 0, best === 1 ? sign : 0, best === 2 ? sign : 0).applyQuaternion(_q);
    _qt.setFromUnitVectors(_v, _up).multiply(_q);
    _q.slerp(_qt, Math.min(1, dt * 7));
    d.qx = _q.x; d.qy = _q.y; d.qz = _q.z; d.qw = _q.w;
  }

  /** Loose-part physics (gameplay dt): life, early sink at the hero's feet, step. */
  _updateLoose(dt) {
    const L = this.loose;
    const nav = G.nav;
    // litter at the hero's feet sinks into the ash early (mirrors the FX debris rule): the hero stands on clear ground
    const P = G.player && G.player.alive ? G.player.pos : null;
    const hx = P ? P.x : 0, hz = P ? P.z : 0, R2 = DEBRIS.heroClear * DEBRIS.heroClear;
    for (let i = L.length - 1; i >= 0; i--) {
      const d = L[i];
      d.t += dt;
      if (P && d.flag && d.rest && d.life - d.t > DEBRIS.sink + 0.3) {
        const ex = d.px - hx, ez = d.pz - hz;
        if (ex * ex + ez * ez < R2) d.life = d.t + DEBRIS.sink + 0.3;
      }
      if (d.t >= d.life) { this._dropLoose(i); continue; }
      if (!d.rest && dt > 0) this._stepLoose(d, dt, nav);
    }
    this.stats.loose = L.length;
  }

  /**
   * One record per loose part, drawing only that part's index range. Debris within the hero light's reach goes right
   * after the near actors (inside the prefix the point-light cube faces draw: like the FX debris it replaces, it casts
   * into them); the far actors move up behind it.
   */
  _writeLoose() {
    const L = this.loose;
    if (!L.length || !this.mesh) return;
    const P = G.player ? G.player.pos : null;
    const reach = (G.player && G.player.light && G.player.light.src && G.player.light.src.distance) || 16;
    const R2 = reach * reach;
    let nIn = 0;
    for (const d of L) { d._in = !!(P && d.flag && (d.px - P.x) ** 2 + (d.pz - P.z) ** 2 < R2); if (d._in) nIn++; }
    const N = this.nearRec, A0 = this.recCount;
    if (A0 + L.length > this.cap) this._grow(A0 + L.length);
    const room = this.cap - A0;
    if (room <= 0) return;
    if (nIn > room) nIn = room;
    const W4 = this.W * 4, D = this.data;
    if (nIn && A0 > N) {
      D.copyWithin((N + nIn) * W4, N * W4, A0 * W4);
      for (const a of [this.starts, this.counts, this.countsMoon, this.countsCube]) a.copyWithin(N + nIn, N, A0);
    }
    let wi = N, wf = A0 + nIn;
    const end = Math.min(this.cap, A0 + L.length);
    for (const d of L) {
      if (!d.rig.ready) continue;
      let rec;
      if (d._in && wi < N + nIn) rec = wi++;
      else if (wf < end) rec = wf++;
      else continue;
      const part = d.rig.parts[d.p];
      this.starts[rec] = (d.rig.indexStart + part.start) * 4;
      this.counts[rec] = part.count;
      // debris casts into every shadow view like the FX chunks; plain loose parts keep the actors' moon budget
      this.countsMoon[rec] = d.flag || (!part.glow && part.sizeRank < this.moonParts) ? part.count : 0;
      this.countsCube[rec] = d.flag ? part.count : 0;
      // sink (and shrink) over the last DEBRIS.sink seconds, like the FX debris
      const rem = d.life - d.t;
      let sc = d.sc, py = d.py;
      if (rem < DEBRIS.sink) { const kk = 1 - rem / DEBRIS.sink; py -= kk * this._extentY(d) * 2.2; sc *= 1 - kk * 0.3; }
      if (d.shrink) sc *= Math.max(0.05, Math.min(1, rem / (d.life * 0.6)));
      const x = d.qx, y = d.qy, z = d.qz, w = d.qw;
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
      const wx = w * x2, wy = w * y2, wz = w * z2;
      const m00 = (1 - (yy + zz)) * sc, m10 = (xy + wz) * sc, m20 = (xz - wy) * sc;
      const m01 = (xy - wz) * sc, m11 = (1 - (xx + zz)) * sc, m21 = (yz + wx) * sc;
      const m02 = (xz + wy) * sc, m12 = (yz - wx) * sc, m22 = (1 - (xx + yy)) * sc;
      const cx = part.center[0], cy = part.center[1], cz = part.center[2];
      const base = rec * W4;
      const fade = d.flag ? 1 : Math.max(0, 1 - d.t / 1.5);
      D[base] = d.tint[0]; D[base + 1] = d.tint[1]; D[base + 2] = d.tint[2]; D[base + 3] = d.flag;
      D[base + 4] = d.fx[0] * fade; D[base + 5] = d.fx[1] * fade; D[base + 6] = d.fx[2] * fade; D[base + 7] = d.fx[3];
      const o = base + 8 + d.p * 12;
      D[o] = m00; D[o + 1] = m01; D[o + 2] = m02; D[o + 3] = d.px - (m00 * cx + m01 * cy + m02 * cz);
      D[o + 4] = m10; D[o + 5] = m11; D[o + 6] = m12; D[o + 7] = py - (m10 * cx + m11 * cy + m12 * cz);
      D[o + 8] = m20; D[o + 9] = m21; D[o + 10] = m22; D[o + 11] = d.pz - (m20 * cx + m21 * cy + m22 * cz);
    }
    this.nearRec = N + (wi - N);
    this.recCount = wf;
  }

  // ------------------------------------------------------------------------------------------- shield bubbles
  /** Queue a shield bubble this frame (shielding affix). */
  bubble(x, y, z, r, alpha, color = 0x9fc4ff) { this.bubbles.push({ x, y, z, r, alpha, color }); }

  _bubbleMesh(i) {
    let m = this.bubbleMeshes[i];
    if (m) return m;
    if (!this._bubbleGeo) this._bubbleGeo = new THREE.IcosahedronGeometry(1, 3);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 1 }, uTime: { value: 0 } },
      vertexShader: /* glsl */`
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); vP = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uAlpha, uTime;
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
          float bands = 0.5 + 0.5 * sin(vP.y * 18.0 - uTime * 6.0 + sin(vP.x * 9.0 + uTime) * 1.5);
          float a = (0.06 + f * 1.25 + bands * f * 0.5) * uAlpha;
          gl_FragColor = vec4(uColor * a, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    m = new THREE.Mesh(this._bubbleGeo, mat);
    m.frustumCulled = false;
    m.renderOrder = 7;
    this.bubbleMeshes[i] = m;
    this.group.add(m);
    return m;
  }

  /** Finish the frame: loose parts, bubbles, record upload (only the rows in use). */
  end(dt) {
    this.crowd.end();
    this._updateLoose(dt);
    this._writeLoose();
    const now = G.time ? G.time.realNow : 0;
    for (let i = 0; i < Math.max(this.bubbles.length, this.bubbleMeshes.length); i++) {
      const b = this.bubbles[i];
      if (!b) { if (this.bubbleMeshes[i]) this.bubbleMeshes[i].visible = false; continue; }
      const m = this._bubbleMesh(i);
      m.visible = true;
      m.position.set(b.x, b.y, b.z);
      m.scale.setScalar(b.r);
      const u = m.material.uniforms;
      u.uColor.value.set(b.color).multiplyScalar(1.4);
      u.uAlpha.value = b.alpha;
      u.uTime.value = now;
    }
    const bm = this.mesh;
    if (!bm) return;
    if (this._warm > 0 && this.rigs.size) { this._warm--; this._warmRecord(); }
    const n = this.recCount;
    bm.visible = n > 0;
    bm._multiDrawCount = n;
    if (n > 0) {
      const tex = this.tex;
      tex.image.height = tex.userData.alloc ? n : this.cap;
      tex.needsUpdate = true;
    }
    this.stats.rigsDrawn = this._rigsDrawn;
    this.stats.records = n;
    this.stats.near = this.nearRec;
  }

  /**
   * Shader warm-up: one degenerate record (zero matrix → a collapsed triangle, nothing visible) inside the near prefix,
   * so this frame's colour pass, the moon shadow and the point-light cube faces all use (and compile) their programs.
   */
  _warmRecord() {
    const rig = this.rigs.values().next().value;
    if (!rig || !rig.ready) return;
    const rec = this._record();
    if (rec < 0) return;
    const W4 = this.W * 4, D = this.data;
    const at = this.nearRec;
    if (at < rec) {   // move the first far record to the end, the warm record takes its slot at the end of the prefix
      D.copyWithin(rec * W4, at * W4, at * W4 + W4);
      for (const a of [this.starts, this.counts, this.countsMoon, this.countsCube]) a[rec] = a[at];
    }
    D.fill(0, at * W4, at * W4 + W4);
    this.starts[at] = rig.indexStart * 4;
    this.counts[at] = 3; this.countsMoon[at] = 3; this.countsCube[at] = 3;
    this.nearRec = at + 1;
    this._shadowKind = null;
  }

  clearLoose() {
    this.loose.length = 0;
    this._debrisN = 0;
    for (const rig of this.rigs.values()) for (const p of rig.parts) p.live = 0;
  }

  /** Compile the monster shaders ahead of the first fight (avoids a first-spawn hitch). */
  async warmup() {
    const r = G.renderer, cam = G.camera;
    if (!r || !cam || !this.mesh) return;
    if (this._geoDirty) this._rebuildGeometry();
    this._warm = Math.max(this._warm, 3);
    const bm = this.mesh;
    const vis = bm.visible;
    bm.visible = true;
    try { if (r.compileAsync) await r.compileAsync(this.group, cam, G.scene); else r.compile(this.group, cam, G.scene); } catch (e) { /* optional */ }
    if (!vis && this.recCount === 0) bm.visible = false;
  }
}
