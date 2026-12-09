// Emberwatch × env_town.glb: placement helpers for the town layout (town.js). Pieces are placed through
// PropKit.placePiece (instanced per chunk, nav footprints from the node extras); kit light extras become LightPool
// sources, flame anchors runtime flames. Interactive pieces (stash chest with its hinged lid, the waypoint stone)
// are cloned as their own Object3D so they can animate / highlight on hover.
import * as THREE from 'three';

export const TOWN_KITS = ['assets/models/env_town.glb', 'assets/models/env_props.glb', 'assets/models/env_fields.glb'];

const FIRE = 0xffa24a;      // amber campfire (warm, but not magenta through ACES + grade)
const LAMP = 0xffb764;

/** Kit-author light extras → LightPool source (their scale: intensity ×14, distance ×1.4, like the Grey Fields). */
export function kitLight(rec, L, over = {}) {
  const p = rec.toWorld(L.p[0], L.p[2]);
  const col = typeof L.color === 'string' ? parseInt(L.color.replace('#', ''), 16) : L.color;
  return { x: p.x, y: L.p[1] * (rec.sy || 1), z: p.z, color: col, intensity: L.intensity * 14, distance: L.distance * 1.4, flicker: L.flicker ?? 0.1, castShadow: false, ...over };
}

/**
 * Town placer bound to a PropKit + EnvLibrary.
 * put(id, x, z, opts) → record (null when the piece is missing); lit(id, …) also adds the piece's lights.
 */
export function makeTownPlacer(kit, lib) {
  const has = (id) => !!lib && lib.has(id);
  const put = (id, x, z, o = {}) => (has(id) ? kit.placePiece(lib.piece(id), x, z, { kind: id, ...o }) : null);
  const lit = (id, x, z, o = {}, lightOver = {}) => {
    const rec = put(id, x, z, o);
    if (rec) for (const L of lib.piece(id).lights) kit.addLight(kitLight(rec, L, lightOver));
    return rec;
  };
  /** Tile a 4 m segment piece along a line from (x1, z1) to (x2, z2); yaw so that local +Z faces `front`. */
  const line = (id, x1, z1, x2, z2, rot, seg = 4) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / seg));
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      out.push(put(id, x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, { rot, sx: len / n / seg }));
    }
    return out;
  };
  return { has, put, lit, line };
}

/**
 * Clone a top-level piece of the env kit as its own Object3D (materials cloned so it can be highlighted).
 * Returns {root, mats, child(name)} or null.
 */
export function clonePiece(gltfs, id, x, z, rot = 0) {
  let node = null;
  for (const g of gltfs) { node = g.scene.children.find((c) => c.name === id); if (node) break; }
  if (!node) return null;
  const root = node.clone(true);
  root.position.set(x, 0, z);
  root.rotation.set(0, rot, 0);
  const mats = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const cl = ms.map((m) => { const c = m.clone(); c.userData.baseEmissive = c.emissive ? c.emissive.clone() : null; c.userData.baseEI = c.emissiveIntensity ?? 1; mats.push(c); return c; });
    o.material = Array.isArray(o.material) ? cl : cl[0];
  });
  return { root, mats, child: (name) => root.getObjectByName(name) };
}

/** Hover glow on cloned materials (k 0..1). */
export function setGlow(mats, k, color = 0xffa040) {
  for (const m of mats) {
    if (!m.emissive) continue;
    const base = m.userData.baseEmissive;
    if (k <= 0) { if (base) m.emissive.copy(base); m.emissiveIntensity = m.userData.baseEI ?? 1; continue; }
    const glowMat = base && (base.r + base.g + base.b) > 0.05;
    if (glowMat) { m.emissiveIntensity = (m.userData.baseEI ?? 1) * (1 + 0.6 * k); continue; }
    m.emissive.setHex(color).multiplyScalar(0.13 * k);
    m.emissiveIntensity = 1;
  }
}

export const TOWN_COLORS = { FIRE, LAMP };
export const _v3 = new THREE.Vector3();
