// Shared shadow depth materials per mesh KIND (instanced / skinned / both).
// three.js renders every shadow caster with ONE default MeshDepthMaterial (MeshDistanceMaterial for point lights). Its
// program depends on whether the object is instanced or skinned, so walking the scene (world props, instanced monster
// parts, the skinned hero, instanced debris…) flipped that flag dozens of times per shadow view, and every flip made the
// renderer re-evaluate the program (getProgram → getParameters): ~8 % of all frame CPU with 150 monsters (fix r3
// profile). Giving each kind its own custom depth / distance material keeps every program stable.
// Meshes whose material cuts out with alphaTest / alphaMap keep three's per-material variant path.
//
// Pass 3 (perf): the batched part-rig monster renderer (entities/monsters/render.js) draws every monster of every rig
// type with one multi-draw call per pass. Its shadow casters use `partRigShadowMaterials` below: three's own depth /
// distance shaders with `batchingMatrix` replaced by the part's world matrix fetched from the record texture by
// (gl_DrawID = record, part index). Per-pass part budgets are draw ranges, not shader tests: each record's shadow-pass
// index prefix holds its rig's k largest parts (the hero light's cube faces 3, High 7; the moon 8, High all).
import * as THREE from 'three';

const cache = new Map();

/** Laubkronen: für den Schatten reicht ein Teil der Zweige (sie liegen in zufälliger Reihenfolge im Netz); Fackeln noch weniger. */
function thinFoliageShadow(mesh) {
  if (mesh.material.name !== 'Foliage_Leaves') return;
  mesh.onBeforeShadow = (r, o, cam, scam, geo, mat) => { geo.setDrawRange(0, Math.floor((geo.index.count * (mat.isMeshDistanceMaterial ? 0.2 : 0.5)) / 12) * 12); };
  mesh.onAfterShadow = (r, o, cam, scam, geo) => { geo.setDrawRange(0, Infinity); };
}

/** Assign the kind's shared customDepthMaterial / customDistanceMaterial (no-op for plain meshes). */
export function shadowMaterialsFor(mesh) {
  if (mesh?.material?.userData?.foliage && !Object.hasOwn(mesh, 'onBeforeShadow')) thinFoliageShadow(mesh);
  if (!mesh || !mesh.isMesh || mesh.customDepthMaterial || mesh.customDistanceMaterial) return;
  const key = (mesh.isInstancedMesh ? 'i' : '') + (mesh.isSkinnedMesh ? 's' : '');
  if (!key) return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) if (!m || m.alphaTest > 0 || m.alphaMap || m.alphaToCoverage || (m.displacementMap && m.displacementScale !== 0)) return;
  let c = cache.get(key);
  if (!c) { c = { depth: new THREE.MeshDepthMaterial(), dist: new THREE.MeshDistanceMaterial() }; c.depth.name = `shadowDepth_${key}`; c.dist.name = `shadowDist_${key}`; cache.set(key, c); }
  mesh.customDepthMaterial = c.depth;
  mesh.customDistanceMaterial = c.dist;
}

/** Walk a subtree and assign the shared shadow materials to every instanced / skinned shadow caster. */
export function assignShadowMaterials(root) {
  if (!root) return;
  root.traverse((o) => { if (o.isMesh && o.castShadow) shadowMaterialsFor(o); });
}

/**
 * GLSL for the batched part-rig renderer, inserted right after `#include <batching_pars_vertex>` (so `gl_DrawID` is
 * defined both with WEBGL_multi_draw and in three's per-draw fallback). Record texture row = one drawn actor:
 * texel 0 = albedo tint (rgb) + record flag (a: 1 = debris chunk), texel 1 = instance fx (rgb emissive add, w = material-
 * emissive scale), then 3 texels per part = the rows of its 3×4 world matrix. `ashPart` = (part index, shadow size rank;
 * 255 = glow, never casts).
 */
export const PART_RIG_PARS = /* glsl */`
uniform highp sampler2D ashInst;
attribute vec2 ashPart;
mat4 ashPartMatrix( const in int rec, const in int part ) {
	int x = 2 + part * 3;
	vec4 r0 = texelFetch( ashInst, ivec2( x, rec ), 0 );
	vec4 r1 = texelFetch( ashInst, ivec2( x + 1, rec ), 0 );
	vec4 r2 = texelFetch( ashInst, ivec2( x + 2, rec ), 0 );
	return mat4( r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0 );
}`;

/**
 * Shared shadow materials of the batched part-rig renderer: three's depth / distance shaders with `batchingMatrix` =
 * the part's world matrix. The per-pass part budgets are draw ranges (each record's shadow-pass index prefix holds its
 * rig's k largest parts), so the shaders do no budget test.
 * @param {{value: THREE.Texture}} instU  record texture uniform (shared with the colour material; swapped on growth)
 * @returns {{depth: THREE.MeshDepthMaterial, dist: THREE.MeshDistanceMaterial}}
 */
export function partRigShadowMaterials(instU) {
  const make = (mat, key) => {
    mat.name = `shadow_${key}_partRig`;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.ashInst = instU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${PART_RIG_PARS}`)
        .replace('#include <batching_vertex>', 'mat4 batchingMatrix = ashPartMatrix( gl_DrawID, int( ashPart.x ) );');
    };
    mat.customProgramCacheKey = () => `ew-partrig-${key}-v3`;
    return mat;
  };
  return { depth: make(new THREE.MeshDepthMaterial(), 'depth'), dist: make(new THREE.MeshDistanceMaterial(), 'dist') };
}
