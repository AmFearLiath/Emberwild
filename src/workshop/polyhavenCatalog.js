// ============================================================================
// EMBERENGINE WORKSHOP — POLYHAVEN CC0 PBR TEXTURE CATALOG & DOWNLOADER
// ----------------------------------------------------------------------------
// Curated catalog of architectural CC0 textures (stone, brick, wood, plaster).
// Provides 1K WebGL-optimized PBR maps (Albedo, Normal, Roughness, AO)
// and seamless registration into Emberwild surface and building pipelines.
// ============================================================================

import * as THREE from 'three';
import { SURFACE_TEXTURES } from '../worldsys/buildingBlueprints.js';

export const POLYHAVEN_CATEGORIES = {
  ALL: 'all',
  STONE: 'stone',
  WOOD: 'wood',
  BRICK: 'brick',
  PLASTER: 'plaster',
  ROOFING: 'roofing'
};

/**
 * Curated architectural textures from PolyHaven (100% CC0 Public Domain).
 * Optimized with 1K resolution for high-performance WebGL rendering.
 */
export const POLYHAVEN_CATALOG = [
  {
    id: 'poly_castle_brick_02',
    name: 'Burg-Werkstein (Quader)',
    category: POLYHAVEN_CATEGORIES.STONE,
    author: 'PolyHaven (CC0)',
    hex: '#7c766e',
    roughness: 0.85,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/castle_brick_02.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/castle_brick_02/castle_brick_02_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/castle_brick_02/castle_brick_02_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/castle_brick_02/castle_brick_02_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/castle_brick_02/castle_brick_02_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_Brick_BaseColor.png',
      normalUrl: 'assets/village/models/T_Brick_Normal.png',
      roughnessUrl: 'assets/village/models/T_Brick_Roughness.png'
    }
  },
  {
    id: 'poly_cobblestone_large_01',
    name: 'Grober Feldsteinsockel',
    category: POLYHAVEN_CATEGORIES.STONE,
    author: 'PolyHaven (CC0)',
    hex: '#69645c',
    roughness: 0.92,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/cobblestone_large_01.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_large_01/cobblestone_large_01_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_large_01/cobblestone_large_01_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_large_01/cobblestone_large_01_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/cobblestone_large_01/cobblestone_large_01_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_UnevenBrick_BaseColor.png',
      normalUrl: 'assets/village/models/T_UnevenBrick_Normal.png',
      roughnessUrl: 'assets/village/models/T_UnevenBrick_Roughness.png'
    }
  },
  {
    id: 'poly_plaster_grey_04',
    name: 'Rauer Kalk- & Lehmputz',
    category: POLYHAVEN_CATEGORIES.PLASTER,
    author: 'PolyHaven (CC0)',
    hex: '#d8cdbe',
    roughness: 0.88,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/plaster_grey_04.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plaster_grey_04/plaster_grey_04_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_Plaster_BaseColor.png',
      normalUrl: 'assets/village/models/T_Plaster_Normal.png',
      ormUrl: 'assets/village/models/T_Plaster_ORM.png'
    }
  },
  {
    id: 'poly_wood_planks_grey',
    name: 'Verwitterte Holzbretter',
    category: POLYHAVEN_CATEGORIES.WOOD,
    author: 'PolyHaven (CC0)',
    hex: '#7e756c',
    roughness: 0.78,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/wood_planks_grey.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks_grey/wood_planks_grey_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks_grey/wood_planks_grey_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks_grey/wood_planks_grey_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_planks_grey/wood_planks_grey_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_WoodTrim_BaseColor.png',
      normalUrl: 'assets/village/models/T_WoodTrim_Normal.png',
      roughnessUrl: 'assets/village/models/T_WoodTrim_Roughness.png'
    }
  },
  {
    id: 'poly_medieval_wooden_door',
    name: 'Dunkle Eichenlamellen',
    category: POLYHAVEN_CATEGORIES.WOOD,
    author: 'PolyHaven (CC0)',
    hex: '#5c4532',
    roughness: 0.72,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/medieval_wooden_door.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/medieval_wooden_door/medieval_wooden_door_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/medieval_wooden_door/medieval_wooden_door_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/medieval_wooden_door/medieval_wooden_door_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/medieval_wooden_door/medieval_wooden_door_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_WoodTrim_BaseColor.png',
      normalUrl: 'assets/village/models/T_WoodTrim_Normal.png',
      roughnessUrl: 'assets/village/models/T_WoodTrim_Roughness.png'
    }
  },
  {
    id: 'poly_roof_tiles_terracotta_03',
    name: 'Klassische Ziegeldächer',
    category: POLYHAVEN_CATEGORIES.ROOFING,
    author: 'PolyHaven (CC0)',
    hex: '#8c4832',
    roughness: 0.82,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/roof_tiles_terracotta_03.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/roof_tiles_terracotta_03/roof_tiles_terracotta_03_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/roof_tiles_terracotta_03/roof_tiles_terracotta_03_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/roof_tiles_terracotta_03/roof_tiles_terracotta_03_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/roof_tiles_terracotta_03/roof_tiles_terracotta_03_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_RoundTiles_BaseColor.png',
      normalUrl: 'assets/village/models/T_RoundTiles_Normal.png',
      roughnessUrl: 'assets/village/models/T_RoundTiles_Roughness.png'
    }
  },
  {
    id: 'poly_slate_roof',
    name: 'Grauer Schieferdachziegel',
    category: POLYHAVEN_CATEGORIES.ROOFING,
    author: 'PolyHaven (CC0)',
    hex: '#4a5059',
    roughness: 0.65,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/slate_roof.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/slate_roof/slate_roof_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/slate_roof/slate_roof_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/slate_roof/slate_roof_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/slate_roof/slate_roof_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_RoundTiles_BaseColor.png',
      normalUrl: 'assets/village/models/T_RoundTiles_Normal.png',
      roughnessUrl: 'assets/village/models/T_RoundTiles_Roughness.png'
    }
  },
  {
    id: 'poly_rustic_stone_wall',
    name: 'Moosige Bruchsteinmauer',
    category: POLYHAVEN_CATEGORIES.STONE,
    author: 'PolyHaven (CC0)',
    hex: '#6b6e62',
    roughness: 0.90,
    previewUrl: 'https://cdn.polyhaven.com/asset_img/primary/rustic_stone_wall.png?height=180',
    maps: {
      diffuse: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rustic_stone_wall/rustic_stone_wall_diff_1k.jpg',
      normal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rustic_stone_wall/rustic_stone_wall_nor_gl_1k.jpg',
      roughness: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rustic_stone_wall/rustic_stone_wall_rough_1k.jpg',
      ao: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rustic_stone_wall/rustic_stone_wall_ao_1k.jpg'
    },
    localFallback: {
      baseColorUrl: 'assets/village/models/T_UnevenBrick_BaseColor.png',
      normalUrl: 'assets/village/models/T_UnevenBrick_Normal.png',
      roughnessUrl: 'assets/village/models/T_UnevenBrick_Roughness.png'
    }
  }
];

// In-memory material cache
const _materialCache = new Map();

export class PolyHavenManager {
  /**
   * Registers all catalog entries into SURFACE_TEXTURES.
   */
  static registerCatalogSurfaces() {
    for (const item of POLYHAVEN_CATALOG) {
      if (!SURFACE_TEXTURES[item.id]) {
        SURFACE_TEXTURES[item.id] = {
          id: item.id,
          name: item.name,
          hex: item.hex,
          color: parseInt(item.hex.replace('#', '0x'), 16),
          roughness: item.roughness,
          isPolyHaven: true,
          category: item.category,
          baseColorUrl: item.localFallback.baseColorUrl,
          normalUrl: item.localFallback.normalUrl,
          roughnessUrl: item.localFallback.roughnessUrl,
          ormUrl: item.localFallback.ormUrl,
          polyHavenMaps: item.maps
        };
      }
    }
  }

  /**
   * Gets or instantiates a Three.js PBR MeshStandardMaterial for a PolyHaven entry.
   * @param {string} id
   * @param {Object} [options]
   * @returns {import('three').MeshStandardMaterial}
   */
  static getMaterial(id, options = {}) {
    const entry = POLYHAVEN_CATALOG.find((e) => e.id === id);
    if (!entry) {
      // Fallback to basic material
      return new THREE.MeshStandardMaterial({
        color: 0x999999,
        roughness: 0.85
      });
    }

    const cacheKey = `${id}_col_${options.color || 'def'}`;

    if (_materialCache.has(cacheKey)) {
      return _materialCache.get(cacheKey).clone();
    }

    const mat = new THREE.MeshStandardMaterial({
      color: options.color ? new THREE.Color(options.color) : new THREE.Color(entry.hex),
      roughness: entry.roughness ?? 0.85,
      metalness: 0.05
    });

    if (typeof window !== 'undefined' && THREE.TextureLoader) {
      const loader = new THREE.TextureLoader();
      const loadTex = (url, isSRGB = false) => {
        try {
          const t = loader.load(url);
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          if (isSRGB && THREE.SRGBColorSpace) {
            t.colorSpace = THREE.SRGBColorSpace;
          }
          return t;
        } catch (_) {
          return null;
        }
      };

      const base = entry.localFallback?.baseColorUrl;
      const norm = entry.localFallback?.normalUrl;
      const rough = entry.localFallback?.roughnessUrl;

      if (base) mat.map = loadTex(base, true);
      if (norm) mat.normalMap = loadTex(norm, false);
      if (rough) mat.roughnessMap = loadTex(rough, false);
    }

    _materialCache.set(cacheKey, mat);
    return mat.clone();
  }

  /**
   * Returns filtered catalog entries by category.
   * @param {string} category
   * @returns {Array<Object>}
   */
  static getByCategory(category = POLYHAVEN_CATEGORIES.ALL) {
    if (category === POLYHAVEN_CATEGORIES.ALL) {
      return POLYHAVEN_CATALOG;
    }
    return POLYHAVEN_CATALOG.filter((item) => item.category === category);
  }
}

// Auto-register on import
// Erst nach dem Laden aller Module: buildingBlueprints.js und dieses hier brauchen einander.
queueMicrotask(() => PolyHavenManager.registerCatalogSurfaces());

