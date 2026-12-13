// Building Assembly & 3D Mesh Composition Engine
// Converts custom blueprint documents into live Three.js hierarchies.
import * as THREE from 'three';
import { cloneNode, TOWN_GLB } from '../worldsys/common.js';
import {
  PART_REGISTRY,
  applyTintToMesh,
  resolveComponentEffectivePart,
  resolveComponentStyleConfig,
  applyArchitecturalStyleToMesh,
  isRoofCovering,
} from '../worldsys/buildingBlueprints.js';
import { WallMeshBuilder } from './wallMeshBuilder.js';
import { mergeStatic } from '../core/mergeStatic.js';
import { addFlames } from './lamps.js';
import { G } from '../core/G.js';

/** Ein Bauteil aufstellen und einkleiden. Studio und Spiel benutzen dieselbe Funktion, damit beides gleich aussieht. */
export function buildComponentNode(c, bp, { tint = null, shadows = true } = {}) {
  let node, part = null;
  if (c.wallTemplate) {
    node = WallMeshBuilder.buildWallMesh(c.wallTemplate);
  } else {
    part = resolveComponentEffectivePart(c, bp) || PART_REGISTRY.find((p) => p.id === c.assetId);
    if (!part) return null;
    node = cloneNode(part.node || null, part.path || part.glb);
  }
  if (!node) return null;
  node.position.set(c.position?.x || 0, c.position?.y || 0, c.position?.z || 0);
  node.rotation.set(c.rotation?.x || 0, c.rotation?.y || 0, c.rotation?.z || 0);
  node.scale.set(c.scale?.x || 1, c.scale?.y || 1, c.scale?.z || 1);
  node.userData.componentId = c.id;
  node.userData.assetId = c.assetId;
  node.userData.partName = part?.name || c.wallTemplate?.name || '';
  node.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = shadows;
    o.receiveShadow = shadows;
    o.userData.componentId = c.id;
    o.userData.assetId = c.assetId;
  });
  if (part) {
    if (isRoofCovering(part)) {
      const roof = c.styleOverride && c.styleOverride !== 'default' ? c.styleOverride : bp?.roofStyle;
      if (roof) applyArchitecturalStyleToMesh(node, null, roof);
    } else {
      const style = resolveComponentStyleConfig(c, bp);
      if (style) applyArchitecturalStyleToMesh(node, style, null);
    }
  }
  if (tint || c.tint) applyTintToMesh(node, tint || c.tint);
  addFlames(node, c.assetId);
  return node;
}

/**
 * Builds 3D meshes for a composite custom blueprint into `targetGroup`.
 * Returns `{ componentNodes, bounds, pointLight }`.
 */
// Fertige Häuser je Bauplan und Färbung, nach Material zusammengefasst. Gleiche Häuser teilen sich ihre Geometrie.
const _houses = new Map();
const MAX_HOUSES = 24;

/**
 * Ein gebautes Haus für die Spielwelt: statt hunderter Einzelteile wenige Meshes. Erst aufrufen, wenn alle Modelle geladen
 * sind, denn das Ergebnis wird behalten.
 */
export function buildMergedHouse(doc, targetGroup, { includeFoundation = true, tint = null } = {}) {
  const key = `${doc.id}|${doc.metadata?.updatedAt || 0}|${doc.blueprint?.components?.length}|${tint || ''}|${includeFoundation}`;
  let house = _houses.get(key);
  if (!house) {
    house = new THREE.Group();
    buildCustomBlueprintMeshes(doc, house, { includeFoundation, tintOverride: tint });
    house.updateMatrixWorld(true);
    mergeStatic(house, { keepSources: true, sameLook: true });
    house.traverse((o) => { if (o.isMesh) G.assets?.markShared?.(o.geometry); });
    if (_houses.size >= MAX_HOUSES) {
      const [old, h] = _houses.entries().next().value;
      h.traverse((o) => { if (o.isMesh) G.assets?.shared?.delete(o.geometry); });   // steht noch eins, räumt es der Abriss weg
      _houses.delete(old);
    }
  }
  _houses.delete(key);
  _houses.set(key, house);      // zuletzt benutzt steht hinten
  targetGroup.add(house.clone());
}

export function buildCustomBlueprintMeshes(
  doc,
  targetGroup,
  {
    includeFoundation = true,
    tintOverride = null,
    isGhost = false,
  } = {}
) {
  const componentNodes = new Map();
  const bp = doc?.blueprint;
  if (!bp || !Array.isArray(bp.components)) {
    return { componentNodes, bounds: null };
  }

  // 1. Foundation if building has floor area, foundation is requested, and user hasn't placed custom floors/paths
  const hasCustomFloors = bp.components.some((c) => {
    const p = PART_REGISTRY.find((part) => part.id === c.assetId);
    return p && p.category === 'foundation';
  });
  if (includeFoundation && !hasCustomFloors && bp.bounds?.radius > 1.2) {
    const r = bp.bounds.radius;
    const cobble = cloneNode('ground_cobble_patch', TOWN_GLB);
    if (cobble) {
      cobble.scale.setScalar(r * 0.75);
      cobble.position.set(0, 0.01, 0);
      cobble.traverse((o) => {
        if (o.isMesh) {
          o.receiveShadow = true;
          if (isGhost) {
            o.castShadow = false;
          }
        }
      });
      targetGroup.add(cobble);
    }
  }

  // 2. Instantiate each component
  for (const c of bp.components) {
    const node = buildComponentNode(c, bp, { tint: tintOverride, shadows: !isGhost });
    if (!node) continue;
    targetGroup.add(node);
    componentNodes.set(c.id, node);
  }

  return {
    componentNodes,
    bounds: bp.bounds,
  };
}

