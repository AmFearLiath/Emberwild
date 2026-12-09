// Smart Context-Aware Magnetic Snapping Engine for Emberwild Building Workshop
// Implements category-aware, semantic snapping for walls, roofs, windows, doors, furniture, fences, and lighting.
import * as THREE from 'three';
import { PART_REGISTRY } from '../worldsys/buildingBlueprints.js';

const _boxA = new THREE.Box3();
const _boxB = new THREE.Box3();
const _sizeA = new THREE.Vector3();
const _sizeB = new THREE.Vector3();

/**
 * Calculates optimal magnetic snap position for a moving component against existing components.
 * Returns:
 * {
 *   x, y, z,
 *   snapped: boolean,
 *   snapTargetId: string|null,
 *   snapType: string|null,
 *   suggestedRotationY: number|null,
 *   autoMorph: { targetWallId: string, newAssetId: string } | null
 * }
 */
export function calculateMagneticSnap({
  movingComp,
  targetPos,
  allComponents = [],
  componentNodes = new Map(),
  snapThreshold = 0.55,
  enableMagnetic = true,
  enableStacking = true,
  activeFloorElevation = 0,
  activeFloorHeight = 3.0,
  activeFloorIndex = 0,
  currentStyleSet = 'fachwerk',
}) {
  const result = {
    x: Number(targetPos.x.toFixed(2)),
    y: Math.max(0, Number(targetPos.y.toFixed(2))),
    z: Number(targetPos.z.toFixed(2)),
    snapped: false,
    snapTargetId: null,
    snapType: null,
    suggestedRotationY: null,
    autoMorph: null,
  };

  if (!enableMagnetic) {
    return result;
  }

  const partA = PART_REGISTRY.find((p) => p.id === movingComp.assetId);
  const nodeA = componentNodes.get(movingComp.id);

  const isRoofA = partA?.category === 'roof';
  const isWallA = partA?.category === 'wall';
  const isLightingA = partA?.category === 'lighting' || movingComp.assetId?.includes('lantern') || movingComp.assetId?.includes('banner');
  const isWindowA = partA?.category === 'decor' && (movingComp.assetId?.includes('win_') || movingComp.assetId?.includes('window') || movingComp.assetId?.includes('shutters'));
  const isDoorA = (partA?.category === 'structure' || partA?.category === 'wall') && movingComp.assetId?.includes('door');
  const isFurnitureA = partA?.category === 'furniture' || partA?.category === 'props' || movingComp.assetId?.includes('chair') || movingComp.assetId?.includes('table') || movingComp.assetId?.includes('bed') || movingComp.assetId?.includes('shelf') || movingComp.assetId?.includes('crate');
  const isFenceA = partA?.category === 'fence' || movingComp.assetId?.includes('fence');
  const isPathA = partA?.category === 'path' || movingComp.assetId?.includes('stone') || movingComp.assetId?.includes('path');

  // --- 1. Floor Ground Snapping for Furniture / Props ---
  if (isFurnitureA) {
    if (Math.abs(targetPos.y - activeFloorElevation) < 0.75) {
      result.y = activeFloorElevation;
      result.snapped = true;
      result.snapType = 'floor_ground';
    }
  }

  if (!allComponents || allComponents.length === 0) {
    return result;
  }

  let sizeX = (partA?.footprint || 1.2) * (movingComp.scale?.x || 1);
  let sizeY = (isWallA ? 3.0 : isRoofA ? 2.0 : 1.2) * (movingComp.scale?.y || 1);
  let sizeZ = (partA?.footprint || 1.2) * (movingComp.scale?.z || 1);

  if (nodeA) {
    _boxA.setFromObject(nodeA);
    _boxA.getSize(_sizeA);
    if (_sizeA.x > 0.05) sizeX = _sizeA.x;
    if (_sizeA.y > 0.05) sizeY = _sizeA.y;
    if (_sizeA.z > 0.05) sizeZ = _sizeA.z;
  }

  const hx = sizeX * 0.5;
  const hy = sizeY * 0.5;
  const hz = sizeZ * 0.5;

  let bestDistSq = snapThreshold * snapThreshold * 2.5;
  let bestCandidate = null;

  // --- 2. Iterate existing components for context-aware magnetic snap ---
  for (const other of allComponents) {
    if (other.id === movingComp.id) continue;

    const partB = PART_REGISTRY.find((p) => p.id === other.assetId);
    const nodeB = componentNodes.get(other.id);
    const isWallB = partB?.category === 'wall';
    const isRoofB = partB?.category === 'roof';
    const isFenceB = partB?.category === 'fence' || other.assetId?.includes('fence');
    const isPlainWallB = isWallB && (
      partB?.family === 'wall_straight' ||
      other.assetId.includes('wall_plaster') ||
      other.assetId.includes('wall_3m') ||
      other.assetId === 'part_village_wall_plaster' ||
      other.assetId === 'part_stone_wall_3m' ||
      other.assetId === 'part_fachwerk_wall_3m'
    );

    let bMinX = other.position.x - 0.6;
    let bMaxX = other.position.x + 0.6;
    let bMinY = other.position.y;
    let bMaxY = other.position.y + 1.2;
    let bMinZ = other.position.z - 0.6;
    let bMaxZ = other.position.z + 0.6;

    if (nodeB) {
      _boxB.setFromObject(nodeB);
      bMinX = _boxB.min.x;
      bMaxX = _boxB.max.x;
      bMinY = _boxB.min.y;
      bMaxY = _boxB.max.y;
      bMinZ = _boxB.min.z;
      bMaxZ = _boxB.max.z;
    } else {
      const bFp = (partB?.footprint || 1.2) * 0.5 * (other.scale?.x || 1);
      const bH = (isWallB ? 3.0 : isRoofB ? 2.0 : 1.2) * (other.scale?.y || 1);
      bMinX = other.position.x - bFp;
      bMaxX = other.position.x + bFp;
      bMinY = other.position.y;
      bMaxY = other.position.y + bH;
      bMinZ = other.position.z - bFp;
      bMaxZ = other.position.z + bFp;
    }

    const horizDistToCenter = Math.hypot(targetPos.x - other.position.x, targetPos.z - other.position.z);

    // =========================================================================
    // CASE A: WINDOW OR DOOR OVER PLAIN WALL -> AUTO-MORPH & CENTER SNAP
    // =========================================================================
    if ((isWindowA || isDoorA) && isPlainWallB && horizDistToCenter < 1.1) {
      let morphTargetId = null;
      const wallStyle = other.assetId.includes('stone') ? 'stone' : (other.assetId.includes('fachwerk_wall') ? 'fachwerk_diag' : 'fachwerk');

      if (isWindowA) {
        const isRound = movingComp.assetId.includes('round');
        if (wallStyle === 'stone') {
          morphTargetId = isRound ? 'part_stone_wall_window_round' : 'part_stone_wall_window_wide';
        } else if (wallStyle === 'fachwerk_diag') {
          morphTargetId = isRound ? 'part_fachwerk_wall_window_round' : 'part_fachwerk_wall_window_wide';
        } else {
          morphTargetId = isRound ? 'part_village_wall_wood_win_round' : 'part_village_wall_win_flat2';
        }
      } else if (isDoorA) {
        const isRound = movingComp.assetId.includes('round');
        if (wallStyle === 'stone') {
          morphTargetId = isRound ? 'part_stone_wall_door_arch' : 'part_stone_wall_door_square';
        } else if (wallStyle === 'fachwerk_diag') {
          morphTargetId = isRound ? 'part_fachwerk_wall_door_arch' : 'part_fachwerk_wall_door_square';
        } else {
          morphTargetId = isRound ? 'part_village_wall_wood_door_round' : 'part_village_wall_wood_door_flat';
        }
      }

      bestCandidate = {
        x: other.position.x,
        y: isWindowA ? Number((other.position.y + 0.95).toFixed(2)) : other.position.y,
        z: other.position.z,
        targetId: other.id,
        type: isWindowA ? 'window_wall_slot' : 'door_wall_slot',
        suggestedRotationY: other.rotation.y || 0,
        autoMorph: morphTargetId ? { targetWallId: other.id, newAssetId: morphTargetId } : null,
      };
      break; // Immediate high-priority lock
    }

    // =========================================================================
    // CASE B: WALL LIGHTING / BANNER -> SLIDING ALONG WALL SURFACE
    // =========================================================================
    if (isLightingA && isWallB && horizDistToCenter < 1.4) {
      const rotB = other.rotation?.y || 0;
      const cosB = Math.cos(-rotB);
      const sinB = Math.sin(-rotB);
      const dx = targetPos.x - other.position.x;
      const dz = targetPos.z - other.position.z;
      const localX = dx * cosB - dz * sinB;
      const localZ = dx * sinB + dz * cosB;

      if (Math.abs(localX) <= 1.2 && Math.abs(localZ) <= 1.0) {
        const sideSign = localZ >= 0 ? 1 : -1;
        const clampedLocalX = Math.max(-0.85, Math.min(0.85, localX));
        const snappedLocalZ = sideSign * 0.18; // Flush against wall face

        const cosW = Math.cos(rotB);
        const sinW = Math.sin(rotB);
        const worldX = other.position.x + clampedLocalX * cosW - snappedLocalZ * sinW;
        const worldZ = other.position.z + clampedLocalX * sinW + snappedLocalZ * cosW;

        // Ideal eye-level lighting height
        let lampY = Number(targetPos.y.toFixed(2));
        if (Math.abs(lampY - (other.position.y + 1.85)) < 1.0) {
          lampY = Number((other.position.y + 1.85).toFixed(2));
        }

        const suggestedRot = rotB + (sideSign > 0 ? 0 : Math.PI);

        bestCandidate = {
          x: Number(worldX.toFixed(2)),
          y: lampY,
          z: Number(worldZ.toFixed(2)),
          targetId: other.id,
          type: 'wall_face_slide',
          suggestedRotationY: suggestedRot,
        };
        break;
      }
    }

    // =========================================================================
    // CASE C: ROOF ON TOP OF WALLS -> TOP EDGE SOCKET SNAP
    // =========================================================================
    if (isRoofA && isWallB) {
      const wallScaleY = other.scale?.y || (partB?.baseScaleY || 1);
      const wallTopY = Number((other.position.y + 3.0 * wallScaleY).toFixed(2));
      const dy = Math.abs(targetPos.y - wallTopY);
      if (dy < 1.5 && horizDistToCenter < 2.5) {
        const distSq = dy * dy + horizDistToCenter * 0.3;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestCandidate = {
            x: targetPos.x,
            y: wallTopY,
            z: targetPos.z,
            targetId: other.id,
            type: 'wall_top_roof',
          };
        }
      }
    }

    // =========================================================================
    // CASE D: ROOF TO ROOF SNAPPING (2x2, 4x4, 2x6, 4x6, Gables)
    // =========================================================================
    if (isRoofA && isRoofB) {
      const dy = Math.abs(targetPos.y - other.position.y);
      if (dy < 0.6) {
        const spanX = hx + (partB?.footprint || 2.0) * 0.5;
        const spanZ = hz + (partB?.footprint || 2.0) * 0.5;

        // Candidate 1: Snap along X axis
        const candXPos = Math.abs(targetPos.x - (other.position.x + spanX));
        const candXNeg = Math.abs(targetPos.x - (other.position.x - spanX));
        if (candXPos < snapThreshold && Math.abs(targetPos.z - other.position.z) < 0.8) {
          bestCandidate = { x: other.position.x + spanX, y: other.position.y, z: other.position.z, targetId: other.id, type: 'roof_edge_x' };
          break;
        }
        if (candXNeg < snapThreshold && Math.abs(targetPos.z - other.position.z) < 0.8) {
          bestCandidate = { x: other.position.x - spanX, y: other.position.y, z: other.position.z, targetId: other.id, type: 'roof_edge_x' };
          break;
        }

        // Candidate 2: Snap along Z axis
        const candZPos = Math.abs(targetPos.z - (other.position.z + spanZ));
        const candZNeg = Math.abs(targetPos.z - (other.position.z - spanZ));
        if (candZPos < snapThreshold && Math.abs(targetPos.x - other.position.x) < 0.8) {
          bestCandidate = { x: other.position.x, y: other.position.y, z: other.position.z + spanZ, targetId: other.id, type: 'roof_edge_z' };
          break;
        }
        if (candZNeg < snapThreshold && Math.abs(targetPos.x - other.position.x) < 0.8) {
          bestCandidate = { x: other.position.x, y: other.position.y, z: other.position.z - spanZ, targetId: other.id, type: 'roof_edge_z' };
          break;
        }
      }
    }

    // =========================================================================
    // CASE E: FENCE TO FENCE SNAPPING (Post-to-Post)
    // =========================================================================
    if (isFenceA && isFenceB && horizDistToCenter < 2.4) {
      const rotB = other.rotation?.y || 0;
      const cosB = Math.cos(rotB);
      const sinB = Math.sin(rotB);
      const halfLen = 1.0;

      // Socket 1: Right post
      const s1X = other.position.x + cosB * halfLen * 2.0;
      const s1Z = other.position.z - sinB * halfLen * 2.0;
      const d1 = Math.hypot(targetPos.x - s1X, targetPos.z - s1Z);

      // Socket 2: Left post
      const s2X = other.position.x - cosB * halfLen * 2.0;
      const s2Z = other.position.z + sinB * halfLen * 2.0;
      const d2 = Math.hypot(targetPos.x - s2X, targetPos.z - s2Z);

      if (d1 < snapThreshold * 1.5 || d2 < snapThreshold * 1.5) {
        const useSocket1 = d1 <= d2;
        bestCandidate = {
          x: Number((useSocket1 ? s1X : s2X).toFixed(2)),
          y: other.position.y,
          z: Number((useSocket1 ? s1Z : s2Z).toFixed(2)),
          targetId: other.id,
          type: 'fence_post_snap',
          suggestedRotationY: rotB,
        };
        break;
      }
    }

    // =========================================================================
    // CASE F: PATH TO PATH SNAPPING
    // =========================================================================
    if (isPathA && other.assetId?.includes('path') && horizDistToCenter < 1.8) {
      const step = 1.0;
      const nx = Math.round((targetPos.x - other.position.x) / step) * step + other.position.x;
      const nz = Math.round((targetPos.z - other.position.z) / step) * step + other.position.z;
      bestCandidate = {
        x: Number(nx.toFixed(2)),
        y: other.position.y,
        z: Number(nz.toFixed(2)),
        targetId: other.id,
        type: 'path_grid_snap',
      };
      break;
    }

    // =========================================================================
    // CASE G: VERTICAL STACKING (Tables, Pedestals, Crates, Floors)
    // =========================================================================
    if (enableStacking) {
      const overlapsHoriz =
        targetPos.x + hx > bMinX && targetPos.x - hx < bMaxX &&
        targetPos.z + hz > bMinZ && targetPos.z - hz < bMaxZ;

      if (overlapsHoriz) {
        const topY = bMaxY;
        const dy = Math.abs(targetPos.y - topY);
        if (dy < snapThreshold * 1.8) {
          const distSq = dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestCandidate = {
              x: targetPos.x,
              y: Number(topY.toFixed(2)),
              z: targetPos.z,
              targetId: other.id,
              type: 'stack_top',
            };
          }
        }
      }
    }

    // =========================================================================
    // CASE H: LATERAL WALL & COMPONENT FACE SNAPPING (AABB Faces)
    // =========================================================================
    // 1. Right face of other (+X)
    const snapXRight = bMaxX + hx;
    const dxR = Math.abs(targetPos.x - snapXRight);
    const zOverlapR = targetPos.z + hz > bMinZ && targetPos.z - hz < bMaxZ;
    if (dxR < snapThreshold && zOverlapR) {
      let alignedZ = targetPos.z;
      if (Math.abs(targetPos.z - other.position.z) < snapThreshold) alignedZ = other.position.z;
      let alignedY = targetPos.y;
      if (Math.abs(targetPos.y - other.position.y) < snapThreshold) alignedY = other.position.y;
      const distSq = dxR * dxR + Math.pow(targetPos.z - alignedZ, 2);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestCandidate = {
          x: Number(snapXRight.toFixed(2)),
          y: Number(alignedY.toFixed(2)),
          z: Number(alignedZ.toFixed(2)),
          targetId: other.id,
          type: 'face_x_right',
        };
      }
    }

    // 2. Left face of other (-X)
    const snapXLeft = bMinX - hx;
    const dxL = Math.abs(targetPos.x - snapXLeft);
    const zOverlapL = targetPos.z + hz > bMinZ && targetPos.z - hz < bMaxZ;
    if (dxL < snapThreshold && zOverlapL) {
      let alignedZ = targetPos.z;
      if (Math.abs(targetPos.z - other.position.z) < snapThreshold) alignedZ = other.position.z;
      let alignedY = targetPos.y;
      if (Math.abs(targetPos.y - other.position.y) < snapThreshold) alignedY = other.position.y;
      const distSq = dxL * dxL + Math.pow(targetPos.z - alignedZ, 2);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestCandidate = {
          x: Number(snapXLeft.toFixed(2)),
          y: Number(alignedY.toFixed(2)),
          z: Number(alignedZ.toFixed(2)),
          targetId: other.id,
          type: 'face_x_left',
        };
      }
    }

    // 3. Front face of other (+Z)
    const snapZFront = bMaxZ + hz;
    const dzF = Math.abs(targetPos.z - snapZFront);
    const xOverlapF = targetPos.x + hx > bMinX && targetPos.x - hx < bMaxX;
    if (dzF < snapThreshold && xOverlapF) {
      let alignedX = targetPos.x;
      if (Math.abs(targetPos.x - other.position.x) < snapThreshold) alignedX = other.position.x;
      let alignedY = targetPos.y;
      if (Math.abs(targetPos.y - other.position.y) < snapThreshold) alignedY = other.position.y;
      const distSq = dzF * dzF + Math.pow(targetPos.x - alignedX, 2);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestCandidate = {
          x: Number(alignedX.toFixed(2)),
          y: Number(alignedY.toFixed(2)),
          z: Number(snapZFront.toFixed(2)),
          targetId: other.id,
          type: 'face_z_front',
        };
      }
    }

    // 4. Back face of other (-Z)
    const snapZBack = bMinZ - hz;
    const dzB = Math.abs(targetPos.z - snapZBack);
    const xOverlapB = targetPos.x + hx > bMinX && targetPos.x - hx < bMaxX;
    if (dzB < snapThreshold && xOverlapB) {
      let alignedX = targetPos.x;
      if (Math.abs(targetPos.x - other.position.x) < snapThreshold) alignedX = other.position.x;
      let alignedY = targetPos.y;
      if (Math.abs(targetPos.y - other.position.y) < snapThreshold) alignedY = other.position.y;
      const distSq = dzB * dzB + Math.pow(targetPos.x - alignedX, 2);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestCandidate = {
          x: Number(alignedX.toFixed(2)),
          y: Number(alignedY.toFixed(2)),
          z: Number(snapZBack.toFixed(2)),
          targetId: other.id,
          type: 'face_z_back',
        };
      }
    }
  }

  if (bestCandidate) {
    result.x = bestCandidate.x;
    result.y = bestCandidate.y;
    result.z = bestCandidate.z;
    result.snapped = true;
    result.snapTargetId = bestCandidate.targetId;
    result.snapType = bestCandidate.type;
    result.suggestedRotationY = bestCandidate.suggestedRotationY ?? null;
    result.autoMorph = bestCandidate.autoMorph ?? null;
  }

  return result;
}
