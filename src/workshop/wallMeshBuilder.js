// ============================================================================
// EMBERENGINE WORKSHOP — PROCEDURAL MULTI-LAYER WALL 3D MESH BUILDER
// ----------------------------------------------------------------------------
// Generates accurate Three.js Compound Meshes for multi-layer wall templates.
// Automatically constructs horizontal base/top layers, subdivided vertical
// slats, applies UV rotation (0° / 90°), and binds PolyHaven PBR materials.
// ============================================================================

import * as THREE from 'three';
import { LAYER_TYPES } from './wallLayers.js';
import { PolyHavenManager } from './polyhavenCatalog.js';

export class WallMeshBuilder {
  /**
   * Builds a complete Three.js Group representing a Multi-Layer Wall.
   * 
   * @param {Object} template - WallLayerTemplate specification
   * @param {Object} [options]
   * @param {number} [options.widthOverride] - Optional width override (default: template.wallWidth or 4.0)
   * @param {boolean} [options.enableShadows=true]
   * @returns {import('three').Group}
   */
  static buildWallMesh(template, options = {}) {
    const group = new THREE.Group();
    group.name = `Wall_${template.name || 'MultiLayer'}`;

    const wallWidth = Number(options.widthOverride || template.wallWidth || 4.0);
    const wallThickness = Number(template.wallThickness || 0.28);
    const enableShadows = options.enableShadows !== false;

    let currentY = 0;
    const layers = template.layers || [];

    for (let lIdx = 0; lIdx < layers.length; lIdx++) {
      const layer = layers[lIdx];
      const layerHeight = Number(layer.height) || 0.8;
      const depthOffset = Number(layer.depthOffset) || 0.0;
      const actualThickness = Math.max(0.05, wallThickness + depthOffset * 2);
      const uvRot = layer.uvRotation || 0;

      const mat = PolyHavenManager.getMaterial(layer.materialKey, {
        uvRotation: uvRot,
        color: layer.color
      });

      if (layer.type === LAYER_TYPES.VERTICAL_GROUP) {
        // Vertical grouped slats (e.g. layers 2-10 as vertical wooden panels)
        const subCount = Math.max(1, parseInt(layer.subdivisionCount, 10) || 8);
        const slatWidth = wallWidth / subCount;
        const gap = 0.006; // 6mm seam between vertical slats for realistic shadow grooves

        for (let sIdx = 0; sIdx < subCount; sIdx++) {
          const slatW = Math.max(0.02, slatWidth - gap);
          const slatGeom = new THREE.BoxGeometry(
            slatW,
            layerHeight,
            actualThickness
          );

          // Apply real-world metric tiling and UV rotation directly on geometry attributes
          this._adjustBoxUVs(slatGeom, slatW, layerHeight, actualThickness, uvRot, 1.0);

          const slatMesh = new THREE.Mesh(slatGeom, mat);
          const posX = -wallWidth / 2 + (sIdx + 0.5) * slatWidth;
          const posY = currentY + layerHeight / 2;

          slatMesh.position.set(posX, posY, 0);
          slatMesh.castShadow = enableShadows;
          slatMesh.receiveShadow = enableShadows;
          slatMesh.userData = {
            layerId: layer.id,
            layerIndex: lIdx,
            slatIndex: sIdx,
            type: 'slat'
          };

          group.add(slatMesh);
        }
      } else {
        // Standard horizontal layer (e.g. base plinth, middle band, top cornice)
        const boxGeom = new THREE.BoxGeometry(wallWidth, layerHeight, actualThickness);
        this._adjustBoxUVs(boxGeom, wallWidth, layerHeight, actualThickness, uvRot, 1.0);

        const mesh = new THREE.Mesh(boxGeom, mat);
        mesh.position.set(0, currentY + layerHeight / 2, 0);
        mesh.castShadow = enableShadows;
        mesh.receiveShadow = enableShadows;
        mesh.userData = {
          layerId: layer.id,
          layerIndex: lIdx,
          type: 'horizontal'
        };

        group.add(mesh);
      }

      currentY += layerHeight;
    }

    group.userData = {
      isMultiLayerWall: true,
      templateId: template.id,
      templateName: template.name,
      wallWidth,
      totalHeight: +currentY.toFixed(2),
      wallThickness
    };

    return group;
  }

  /**
   * Adjusts UV coordinate mapping on BoxGeometry faces to enforce real-world metric
   * tiling (1:1 repetition per meter) and clean 90° rotations without texture stretching.
   * 
   * @param {import('three').BoxGeometry} geom 
   * @param {number} width 
   * @param {number} height 
   * @param {number} depth 
   * @param {number} [rotationDeg=0] 
   * @param {number} [tileSize=1.0] 
   */
  static _adjustBoxUVs(geom, width, height, depth, rotationDeg = 0, tileSize = 1.0) {
    if (!geom.attributes?.uv) return;

    const uvs = geom.attributes.uv;
    const faceDims = [
      [depth, height], // Face 0: +X Right
      [depth, height], // Face 1: -X Left
      [width, depth],  // Face 2: +Y Top
      [width, depth],  // Face 3: -Y Bottom
      [width, height], // Face 4: +Z Front
      [width, height]  // Face 5: -Z Back
    ];

    const scale = Math.max(0.05, tileSize);

    for (let f = 0; f < 6; f++) {
      const [dimU, dimV] = faceDims[f];
      const uSpan = dimU / scale;
      const vSpan = dimV / scale;
      const baseIdx = f * 4;

      if (rotationDeg === 90) {
        // Rotated 90 degrees for vertical wood grain / upright tiles
        uvs.setXY(baseIdx + 0, 0, 0);
        uvs.setXY(baseIdx + 1, 0, uSpan);
        uvs.setXY(baseIdx + 2, vSpan, 0);
        uvs.setXY(baseIdx + 3, vSpan, uSpan);
      } else {
        // Standard horizontal metric repeat
        uvs.setXY(baseIdx + 0, 0, vSpan);
        uvs.setXY(baseIdx + 1, uSpan, vSpan);
        uvs.setXY(baseIdx + 2, 0, 0);
        uvs.setXY(baseIdx + 3, uSpan, 0);
      }
    }

    uvs.needsUpdate = true;
  }
}
