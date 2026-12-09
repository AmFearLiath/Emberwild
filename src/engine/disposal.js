// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — GPU & VRAM DISPOSAL PIPELINE
// ----------------------------------------------------------------------------
// Recursively traverses Three.js Object3D hierarchies, releasing all WebGL
// buffers, geometries, materials, shader programs, and texture maps.
// Prevents VRAM and memory leaks during demolition, zone travel, and rebuilds.
// ============================================================================

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'lightMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'alphaMap',
  'specularMap',
  'envMap',
  'gradientMap'
];

/**
 * Disposes a single Three.js Material and all its bound texture maps.
 * @param {import('three').Material} mat 
 * @param {Set<any>} [disposedTextures]
 * @returns {number} Count of textures disposed
 */
export function disposeMaterial(mat, disposedTextures = new Set()) {
  if (!mat || typeof mat.dispose !== 'function') return 0;
  let texturesFreed = 0;

  for (const slot of TEXTURE_SLOTS) {
    const tex = mat[slot];
    if (tex && typeof tex.dispose === 'function' && !disposedTextures.has(tex)) {
      disposedTextures.add(tex);
      try {
        tex.dispose();
        texturesFreed++;
      } catch (err) {
        console.warn(`[EmberEngine:Disposal] Failed to dispose texture slot "${slot}":`, err);
      }
    }
  }

  // Handle shader material uniforms if present
  if (mat.uniforms && typeof mat.uniforms === 'object') {
    for (const key of Object.keys(mat.uniforms)) {
      const val = mat.uniforms[key]?.value;
      if (val && typeof val.dispose === 'function' && !disposedTextures.has(val)) {
        disposedTextures.add(val);
        try {
          val.dispose();
          texturesFreed++;
        } catch (_) {}
      }
    }
  }

  try {
    mat.dispose();
  } catch (err) {
    console.warn('[EmberEngine:Disposal] Failed to dispose material:', err);
  }

  return texturesFreed;
}

/**
 * Disposes a geometry and its GPU buffers.
 * @param {import('three').BufferGeometry} geom 
 */
export function disposeGeometry(geom) {
  if (!geom || typeof geom.dispose !== 'function') return;
  try {
    geom.dispose();
  } catch (err) {
    console.warn('[EmberEngine:Disposal] Failed to dispose geometry:', err);
  }
}

/**
 * Recursively disposes an Object3D hierarchy (meshes, lights, groups, particles)
 * and detaches it cleanly from the parent scene.
 * 
 * @param {import('three').Object3D} root 
 * @param {Object} [options]
 * @param {boolean} [options.preserveRoot=false] - Whether to keep root in parent
 * @param {boolean} [options.verbose=false] - Log summary to console
 * @returns {{ geometries: number, materials: number, textures: number, nodes: number }}
 */
export function disposeHierarchy(root, options = {}) {
  const stats = { geometries: 0, materials: 0, textures: 0, nodes: 0 };
  if (!root) return stats;

  const disposedGeoms = new Set();
  const disposedMats = new Set();
  const disposedTexs = new Set();

  root.traverse((node) => {
    stats.nodes++;

    // Dispose geometry
    if (node.geometry && !disposedGeoms.has(node.geometry)) {
      disposedGeoms.add(node.geometry);
      disposeGeometry(node.geometry);
      stats.geometries++;
      node.geometry = null;
    }

    // Dispose material(s)
    if (node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          stats.textures += disposeMaterial(m, disposedTexs);
          stats.materials++;
        }
      }
      node.material = null;
    }

    // Dispose custom render target if any attached
    if (node.renderTarget && typeof node.renderTarget.dispose === 'function') {
      try {
        node.renderTarget.dispose();
      } catch (_) {}
      node.renderTarget = null;
    }
  });

  // Remove from parent scene graph
  if (!options.preserveRoot && root.parent) {
    root.parent.remove(root);
  }

  // Clear children array
  if (Array.isArray(root.children)) {
    root.children.length = 0;
  }

  if (options.verbose) {
    console.log(
      `[EmberEngine:Disposal] Hierarchy cleaned: ${stats.nodes} nodes, ` +
      `${stats.geometries} geometries, ${stats.materials} materials, ${stats.textures} textures freed.`
    );
  }

  return stats;
}

