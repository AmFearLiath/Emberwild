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
} from '../worldsys/buildingBlueprints.js';

/**
 * Builds 3D meshes for a composite custom blueprint into `targetGroup`.
 * Returns `{ componentNodes, bounds, pointLight }`.
 */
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
    const part = resolveComponentEffectivePart(c, bp) || PART_REGISTRY.find((p) => p.id === c.assetId);
    if (!part) continue;

    const node = cloneNode(part.node || null, part.path || part.glb);
    if (!node) continue;

    node.position.set(c.position?.x || 0, c.position?.y || 0, c.position?.z || 0);
    node.rotation.set(c.rotation?.x || 0, c.rotation?.y || 0, c.rotation?.z || 0);
    node.scale.set(c.scale?.x || 1, c.scale?.y || 1, c.scale?.z || 1);

    node.userData.componentId = c.id;
    node.userData.assetId = c.assetId;
    node.userData.partName = part.name;

    node.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = !isGhost;
        o.receiveShadow = !isGhost;
        o.userData.componentId = c.id;
        o.userData.assetId = c.assetId;
      }
    });

    // Apply architectural style set (upper wall, lower sockel, frame/trim, roof style)
    const styleConfig = resolveComponentStyleConfig(c, bp);
    const isRoof = part.category === 'roof' && !part.family?.startsWith('roof_overhang');
    const roofStyleId = isRoof
      ? ((c.styleOverride && c.styleOverride !== 'default') ? c.styleOverride : (bp.roofStyle || null))
      : null;
    if (styleConfig || roofStyleId) {
      applyArchitecturalStyleToMesh(node, styleConfig, roofStyleId);
    }

    // Apply color tinting
    const effectiveTint = tintOverride || c.tint;
    if (effectiveTint) {
      applyTintToMesh(node, effectiveTint);
    }

    targetGroup.add(node);
    componentNodes.set(c.id, node);
  }

  return {
    componentNodes,
    bounds: bp.bounds,
  };
}

