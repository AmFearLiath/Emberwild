// worldsys shared helpers: the env_props / env_town GLB pieces (loaded once, shared, never disposed), a root group for
// everything worldsys places (cleared on area exit), simple circle colliders the hero is pushed out of (objects
// placed after the nav grid was finalised cannot be rasterised into it), per-area persistence of opened chests / used
// shrines in character.worldState, and small math helpers.
import * as THREE from 'three';
import { G } from '../core/G.js';

export const PROPS_GLB = 'assets/models/env_props.glb';
export const TOWN_GLB = 'assets/models/env_town.glb';
export const FIELDS_GLB = 'assets/models/env_fields.glb';
const _gltf = {};
const _ready = {};

/** Load a GLB once (cached); resolves to the gltf or null when it is missing. */
export function loadKit(path) {
  if (!path) return Promise.resolve(null);
  if (_ready[path]) return _ready[path];
  _ready[path] = (G.assets ? G.assets.loadGLB(path, { force: true }) : Promise.resolve(null))
    .then((g) => { _gltf[path] = g; return g; })
    .catch((e) => { console.warn('[worldsys] kit missing', path, e); _gltf[path] = null; return null; });
  return _ready[path];
}
/** Preload multiple kits in parallel. */
export function preloadKits(paths = []) {
  if (!Array.isArray(paths)) return Promise.resolve([]);
  return Promise.all(paths.filter(Boolean).map((p) => loadKit(p)));
}
/** True, sobald ein Kasten geladen ist (oder endgültig fehlt). */
export const isKitSettled = (path) => path in _gltf;
/** The gltf of a loaded kit (null until loaded). */
export const kit = (path = PROPS_GLB) => _gltf[path] || null;

/** Top-level node of a kit by name (with fallbacks across all loaded kits). */
export function kitNode(name, path = PROPS_GLB) {
  if (path) {
    const g = kit(path);
    if (g && g.scene) {
      for (const c of g.scene.children) if (c.name === name) return c;
      const found = g.scene.getObjectByName(name);
      if (found) return found;
    }
  }
  // Fallbacks: check all loaded kits in _gltf (e.g. TOWN_GLB, FIELDS_GLB, PROPS_GLB)
  for (const k of Object.keys(_gltf)) {
    if (k === path) continue;
    const g = _gltf[k];
    if (g && g.scene) {
      for (const c of g.scene.children) if (c.name === name) return c;
      const found = g.scene.getObjectByName(name);
      if (found) return found;
    }
  }
  return null;
}

/** Procedural organic fallbacks for nature assets so they are never invisible */
function createProceduralTreeFallback(name) {
  const g = new THREE.Group();
  g.name = `tree_fallback_${name}`;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 2.8, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.4;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const isPine = /pine|kiefer/i.test(name);
  if (isPine) {
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x1d3d22, roughness: 0.82 });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.25 - i * 0.28, 1.45, 8), pineMat);
      cone.position.y = 2.3 + i * 0.95;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
  } else {
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e6128, roughness: 0.8 });
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), leafMat);
    crown.position.y = 3.1;
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
  }
  return g;
}

function createProceduralBushFallback(name) {
  const g = new THREE.Group();
  g.name = `bush_fallback_${name}`;
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x365d2a, roughness: 0.85 });
  const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), bushMat);
  b1.position.set(0, 0.45, 0);
  b1.castShadow = true;
  b1.receiveShadow = true;
  g.add(b1);
  const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 1), bushMat);
  b2.position.set(0.35, 0.35, 0.2);
  b2.castShadow = true;
  b2.receiveShadow = true;
  g.add(b2);

  if (/flower|blume|beet/i.test(name)) {
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xe5a324, roughness: 0.65 });
    for (const [fx, fy, fz] of [[0.1, 0.75, 0.1], [-0.2, 0.62, 0.28], [0.32, 0.58, -0.1], [-0.15, 0.68, -0.22]]) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), flowerMat);
      fl.position.set(fx, fy, fz);
      g.add(fl);
    }
  }
  return g;
}

function createProceduralPropFallback(name) {
  const g = new THREE.Group();
  g.name = `prop_fallback_${name}`;
  const mat = new THREE.MeshStandardMaterial({ color: 0x6e5238, roughness: 0.85 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.8), mat);
  mesh.position.y = 0.45;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

/** Mesh parts of a node in node-local space: [{geometry, material, matrix (relative to the node)}]. */
export function nodeParts(node) {
  const out = [];
  if (!node) return out;
  node.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
  node.traverse((o) => {
    if (!o.isMesh) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.length === 1) out.push({ geometry: o.geometry, material: mats[0], matrix: m, name: o.name });
    else {
      // multi-material primitives: split by group
      for (const g of o.geometry.groups) {
        const geo = o.geometry.clone(); geo.clearGroups(); geo.setDrawRange(g.start, g.count);
        out.push({ geometry: geo, material: mats[g.materialIndex], matrix: m, name: o.name });
      }
    }
  });
  return out;
}

/** Clone a kit node (shared geometry/materials) with shadows on. */
export function cloneNode(name, path = PROPS_GLB) {
  let n = kitNode(name, path);
  if (!n && path) {
    // Initiate background load if not already loading
    loadKit(path);
    const g = kit(path);
    if (g && g.scene) {
      n = (g.scene.children.length === 1) ? g.scene.children[0] : g.scene;
    }
  }
  if (!n) {
    if (/tree|eiche|kiefer|weide|birke|esche|maple|ahorn/i.test(name) || /tree|maple|birch|pine|oak/i.test(path || '')) {
      return createProceduralTreeFallback(name);
    }
    if (/bush|flower|hedge|tuft|grass|rosen|hecke|beet|clover|mushroom|fern/i.test(name) || /bush|flower|hedge|tuft|grass|clover|mushroom|fern/i.test(path || '')) {
      return createProceduralBushFallback(name);
    }
    if (/prop|village|anvil|stall|bench|shelf|banner|door|balcony|crate|barrel|table|book|chest|furn/i.test(name || '') || /props|village/i.test(path || '')) {
      return createProceduralPropFallback(name || path);
    }
    return null;
  }
  const c = n.clone(true);
  c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.set(1, 1, 1);
  c.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        m.side = THREE.DoubleSide;
        m.shadowSide = THREE.DoubleSide;
        if (m.map && (m.transparent || /leaf|leaves|flower|fern|clover|bush/i.test(m.name || ''))) {
          m.alphaTest = 0.42;
        }
        if (m.roughness !== undefined) m.roughness = Math.max(0.75, m.roughness);
      }
    }
  });
  return c;
}

/** Glow (emissive) material check (env kits: KHR emissive strength on the 'Glow' material). */
export const isGlow = (m) => !!(m && (/glow/i.test(m.name || '') || (m.emissive && m.emissive.getHex() !== 0 && m.emissiveIntensity > 0.5)));

// ------------------------------------------------------------------------------------------------- root + colliders
export const state = {
  root: null,
  colliders: new Set(),   // {x, z, r, solid}
  areaKey: '',
};

export function root() {
  if (!state.root) { state.root = new THREE.Group(); state.root.name = 'worldsys'; }
  if (G.scene && state.root.parent !== G.scene) G.scene.add(state.root);
  return state.root;
}

export function addCollider(x, z, r) { const c = { x, z, r, solid: true }; state.colliders.add(c); return c; }
/**
 * Hindernis aus mehreren Kreisen (Haus mit Mauern, Zaun und Garten). `circles` sind relativ zu (x, z) und werden mit rot gedreht.
 * Das Ergebnis verhält sich beim Entfernen wie ein einzelnes Hindernis.
 */
export function addColliderGroup(x, z, rot, circles, r) {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return { x, z, r, solid: true, parts: circles.map((c) => addCollider(x + c.x * cos + c.z * sin, z - c.x * sin + c.z * cos, c.r)) };
}
export function removeCollider(c) { if (!c) return; state.colliders.delete(c); c.parts?.forEach((p) => state.colliders.delete(p)); }

/** Is (x, z) at least r metres away from every solid worldsys object? */
export function clearOfObjects(x, z, r) {
  for (const c of state.colliders) { const dx = x - c.x, dz = z - c.z, R = c.r + r; if (dx * dx + dz * dz < R * R) return false; }
  return true;
}

/** Push the hero out of solid worldsys objects (cheap: a few dozen circles). */
export function pushOutHero() {
  const p = G.player;
  if (!p || !p.alive || !state.colliders.size) return;
  const pr = p.radius || 0.4;
  for (const c of state.colliders) {
    if (!c.solid) continue;
    const dx = p.pos.x - c.x, dz = p.pos.z - c.z, R = c.r + pr;
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) continue;
    const d = Math.sqrt(d2) || 1e-4;
    const push = R - d;
    let nx = dx / d, nz = dz / d;
    if (d2 < 1e-8) { nx = 1; nz = 0; }
    const tx = p.pos.x + nx * push, tz = p.pos.z + nz * push;
    if (!G.nav || G.nav.isWalkable(tx, tz)) { p.pos.x = tx; p.pos.z = tz; }
  }
}

/** Push an NPC out of solid worldsys objects (cheap circle check against buildings/props). */
export function pushOutNpc(npc) {
  if (!npc || !npc.pos || !state.colliders.size) return;
  const nr = npc.radius || 0.42;
  for (const c of state.colliders) {
    if (!c.solid) continue;
    const dx = npc.pos.x - c.x, dz = npc.pos.z - c.z, R = c.r + nr;
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) continue;
    const d = Math.sqrt(d2) || 1e-4;
    const push = R - d;
    let nx = dx / d, nz = dz / d;
    if (d2 < 1e-8) { nx = 1; nz = 0; }
    const tx = npc.pos.x + nx * push, tz = npc.pos.z + nz * push;
    if (!G.nav || G.nav.isWalkable(tx, tz)) {
      npc.pos.x = tx;
      npc.pos.z = tz;
    }
  }
}

// ------------------------------------------------------------------------------------------------- persistence
/** Key of the current area instance (area + seed + level). */
export function areaKey() {
  const c = G.world && G.world.current;
  return c ? `${c.id}:${c.seed}:${c.level}` : '';
}
function ws() {
  const ch = G.character;
  if (!ch) return null;
  if (!ch.worldState || typeof ch.worldState !== 'object') ch.worldState = {};
  return ch.worldState;
}
/** Was object `id` used in the current area instance (opened chest, used shrine)? */
export function isUsed(id, key = areaKey()) {
  const w = ws();
  return !!(w && w[key] && w[key].includes(id));
}
export function markUsed(id, key = areaKey()) {
  const w = ws();
  if (!w) return;
  // keep the record small: only the last 12 area instances
  if (!w[key]) {
    const keys = Object.keys(w);
    if (keys.length >= 12) delete w[keys[0]];
    w[key] = [];
  }
  if (!w[key].includes(id)) w[key].push(id);
  G.save?.autosave?.('world');
}

// ------------------------------------------------------------------------------------------------- outline material
let _outlineMat = null;
/** Inverted-hull outline (back faces pushed out along the normal), warm gold, drawn over the fog. */
export function outlineMaterial() {
  if (_outlineMat) return _outlineMat;
  _outlineMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(1.0, 0.78, 0.38) }, uWidth: { value: 0.035 }, uAlpha: { value: 0.95 } },
    vertexShader: /* glsl */`
      uniform float uWidth;
      #include <common>
      void main() {
        vec3 p = position + normalize(normal) * uWidth;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uAlpha;
      void main() { gl_FragColor = vec4(uColor * 1.6, uAlpha); }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false,
  });
  return _outlineMat;
}

// ------------------------------------------------------------------------------------------------- misc
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rnd = (a, b) => a + Math.random() * (b - a);
/** Deterministic-ish id for a placed object. */
export const placeId = (type, x, z) => `${type}@${x.toFixed(1)},${z.toFixed(1)}`;
/** Seeded 0..1 hash of a string (stable variants per position). */
export function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}
/** Current area level (for loot / ambush levels). */
export const areaLevel = () => (G.world && G.world.current && G.world.current.level) || (G.player && G.player.level) || 1;
/** Loot level: area level, but never far below the hero (re-visited early areas still drop useful gear). */
export const lootLevel = () => Math.max(areaLevel(), (G.player && G.player.level) || 1);
/** Loot roll context like G.loot's kill rolls. */
export function rollCtx(extra = {}) {
  const p = G.player, s = (p && p.stats) || {};
  return { level: lootLevel(), difficulty: G.character?.difficulty || G.difficulty?.current || 'normal', magicFind: s.magicFind || 0, goldFind: s.goldFind || 0, cls: p?.cls, ...extra };
}
