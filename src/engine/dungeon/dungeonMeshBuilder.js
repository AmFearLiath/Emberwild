// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — HIGH-PERFORMANCE DUNGEON MESH BUILDER
// ----------------------------------------------------------------------------
// GPU-instanced batched geometry for dungeon floors, stone walls, pillars, and
// dynamic torch emitters. Keeps draw-call overhead to < 8 for massive dungeons.
// ============================================================================

import * as THREE from 'three';
import { DUNGEON_TILES } from './dungeonGenerator.js';
import { disposeHierarchy } from '../disposal.js';

export class DungeonMeshBuilder {
  /**
   * @param {Object} [materials] - Optional custom PBR materials
   */
  constructor(materials = {}) {
    this.materials = materials;
    this._dummy = new THREE.Object3D();
  }

  _getMaterial(type, defaultColor) {
    if (this.materials[type]) return this.materials[type];
    return new THREE.MeshStandardMaterial({
      color: defaultColor,
      roughness: 0.85,
      metalness: 0.1
    });
  }

  /**
   * Builds an optimized THREE.Group containing InstancedMeshes for the dungeon layout
   * @param {Object} dungeonData - Return value of DungeonGenerator.prototype.generate()
   * @returns {THREE.Group}
   */
  build(dungeonData) {
    const group = new THREE.Group();
    group.name = `dungeon_${dungeonData.seed}`;

    const { width, height, cellMeters, grid, elevation, wallEdges } = dungeonData;
    const dummy = this._dummy;

    // 1. Count instances
    let floorCount = 0;
    let pillarCount = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const tile = grid[y * width + x];
        if (tile === DUNGEON_TILES.FLOOR || tile === DUNGEON_TILES.CORRIDOR || tile === DUNGEON_TILES.ARENA) {
          floorCount++;
        } else if (tile === DUNGEON_TILES.PILLAR) {
          pillarCount++;
          floorCount++; // Pillars have floor beneath them
        }
      }
    }

    const wallCount = wallEdges.length;

    // 2. Geometries
    const floorGeom = new THREE.BoxGeometry(cellMeters, 0.4, cellMeters);
    const wallGeom = new THREE.BoxGeometry(cellMeters, 3.2, cellMeters);
    const pillarGeom = new THREE.CylinderGeometry(0.35, 0.45, 3.2, 8);

    // 3. Materials
    const floorMat = this._getMaterial('floor', 0x2b2927);
    const wallMat = this._getMaterial('wall', 0x3d3a36);
    const pillarMat = this._getMaterial('pillar', 0x48443f);

    // 4. Instanced Meshes
    const floorMesh = new THREE.InstancedMesh(floorGeom, floorMat, Math.max(1, floorCount));
    floorMesh.name = 'dungeon_instanced_floors';
    floorMesh.receiveShadow = true;

    const wallMesh = new THREE.InstancedMesh(wallGeom, wallMat, Math.max(1, wallCount));
    wallMesh.name = 'dungeon_instanced_walls';
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;

    let pillarMesh = null;
    if (pillarCount > 0) {
      pillarMesh = new THREE.InstancedMesh(pillarGeom, pillarMat, pillarCount);
      pillarMesh.name = 'dungeon_instanced_pillars';
      pillarMesh.castShadow = true;
      pillarMesh.receiveShadow = true;
    }

    // 5. Populate Floor & Pillar Instances
    let fIdx = 0;
    let pIdx = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const tile = grid[y * width + x];
        const isFloor =
          tile === DUNGEON_TILES.FLOOR ||
          tile === DUNGEON_TILES.CORRIDOR ||
          tile === DUNGEON_TILES.ARENA ||
          tile === DUNGEON_TILES.PILLAR;

        if (isFloor) {
          const worldX = (x - width / 2 + 0.5) * cellMeters;
          const worldZ = (y - height / 2 + 0.5) * cellMeters;
          const elev = elevation[y * width + x];

          // Floor flagstone
          dummy.position.set(worldX, elev - 0.2, worldZ);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.98, 1, 0.98); // Slight grout gap
          dummy.updateMatrix();
          floorMesh.setMatrixAt(fIdx++, dummy.matrix);

          // Pillar
          if (tile === DUNGEON_TILES.PILLAR && pillarMesh) {
            dummy.position.set(worldX, elev + 1.6, worldZ);
            dummy.rotation.set(0, ((x * 13 + y * 7) % 8) * (Math.PI / 4), 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            pillarMesh.setMatrixAt(pIdx++, dummy.matrix);
          }
        }
      }
    }

    // 6. Populate Wall Instances
    for (let i = 0; i < wallEdges.length; i++) {
      const w = wallEdges[i];
      dummy.position.set(w.worldX, w.worldY + 1.6, w.worldZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wallMesh.setMatrixAt(i, dummy.matrix);
    }

    floorMesh.instanceMatrix.needsUpdate = true;
    wallMesh.instanceMatrix.needsUpdate = true;
    if (pillarMesh) pillarMesh.instanceMatrix.needsUpdate = true;

    // Performance Booster: Static Instanced Meshes do not change transform each frame
    floorMesh.matrixAutoUpdate = false;
    floorMesh.updateMatrix();
    wallMesh.matrixAutoUpdate = false;
    wallMesh.updateMatrix();
    if (pillarMesh) {
      pillarMesh.matrixAutoUpdate = false;
      pillarMesh.updateMatrix();
    }

    group.add(floorMesh);
    group.add(wallMesh);
    if (pillarMesh) group.add(pillarMesh);

    // Attach teardown helper
    group.userData.dispose = () => {
      disposeHierarchy(group);
    };

    return group;
  }
}

