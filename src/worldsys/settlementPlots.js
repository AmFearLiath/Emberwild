import * as THREE from 'three';
import { G } from '../core/G.js';
import { cloneNode, PROPS_GLB, TOWN_GLB } from './common.js';
export const FIELDS_GLB = 'assets/models/env_fields.glb';

/** Helper to place a kit piece inside `plotGroup` in local coordinates. */
export function putPiece(plotGroup, glbPath, pieceName, lx = 0, lz = 0, rot = 0, scale = 1, ly = 0) {
  const node = cloneNode(pieceName, glbPath);
  if (!node) {
    console.warn('[settlement] piece not found:', pieceName, glbPath);
    return null;
  }
  node.position.set(lx, ly, lz);
  node.rotation.y = rot;
  if (scale !== 1) node.scale.setScalar(scale);
  node.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  plotGroup.add(node);
  return node;
}

/** Helper to place a nature `.gltf` asset inside `plotGroup` in local coordinates. */
export async function putNature(plotGroup, assetId, lx, lz, scale = 1, rot = 0) {
  if (!G.nature) return null;
  const obj = await G.nature.spawnAsset(assetId, lx, lz, { local: true, scale, rot });
  if (obj) plotGroup.add(obj);
  return obj;
}

/** Construct the multi-part 3D architecture for each of the 9 buildings at Tier 1, 2, or 3. */
export async function buildConstructedPlot(def, level, plotGroup, record) {
  // Cobblestone foundation patch
  putPiece(plotGroup, TOWN_GLB, 'ground_cobble_patch', 0, 0, 0, 1.25);

  // Warm, atmospheric building light
  const lightCol = def.id === 'druid_sanctuary' ? 0x66ffaa : (def.id === 'ember_monument' ? 0xffd877 : 0xffa855);
  const ptLight = new THREE.PointLight(lightCol, 5 + level * 2, 9 + level * 2, 1.8);
  ptLight.position.set(0, 2.4, 0.6);
  plotGroup.add(ptLight);

  switch (def.id) {
      case 'lumber_mill': {
        putPiece(plotGroup, TOWN_GLB, 'house_c', 0, -1.6, 0, 0.72);
        putPiece(plotGroup, TOWN_GLB, 'woodpile', -1.4, -0.8, 0.2, 1.15);
        putPiece(plotGroup, FIELDS_GLB, 'log_fallen', 1.2, -1.1, 0.5, 0.95);
        putPiece(plotGroup, FIELDS_GLB, 'stump_a', 0.2, 1.1, 0, 1.1);
        putPiece(plotGroup, TOWN_GLB, 'lamp_post', -2.2, 1.6, 0.4, 0.95);
        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'haycart', 2.1, 0.8, -0.6, 0.9);
          putPiece(plotGroup, PROPS_GLB, 'crate', -0.8, 1.4, 0.3, 1.0);
          putPiece(plotGroup, TOWN_GLB, 'barrels_stack', 1.6, 1.2, 0.2, 0.9);
        }
        if (level >= 3) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.0, 2.2, 0.2, 0.9);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.0, 2.2, -0.2, 0.9);
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', 0.0, 1.5, 0, 1.0);
          await putNature(plotGroup, 'pine_1', -2.6, -1.8, 0.75);
          await putNature(plotGroup, 'pine_2', 2.6, -1.6, 0.75);
        }
        break;
      }

      case 'mason_guild': {
        putPiece(plotGroup, TOWN_GLB, 'house_a', 0, -1.5, 0, 0.68);
        putPiece(plotGroup, FIELDS_GLB, 'ruin_wall_a', -1.8, -0.2, 0.3, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'anvil', 0.2, 1.1, 0.5, 1.05);
        putPiece(plotGroup, FIELDS_GLB, 'rock_a', -1.6, -0.4, 0.4, 0.85);
        putPiece(plotGroup, FIELDS_GLB, 'rock_b', 1.6, -0.5, 1.2, 0.85);
        putPiece(plotGroup, TOWN_GLB, 'barrels_stack', -1.5, 1.1, 0.3, 0.95);
        if (level >= 2) {
          putPiece(plotGroup, PROPS_GLB, 'brazier', 1.4, 1.2, 0, 1.0);
          putPiece(plotGroup, PROPS_GLB, 'crate', -0.9, 1.4, 0.2, 1.05);
          putPiece(plotGroup, FIELDS_GLB, 'rock_c', 2.0, 0.8, 0.4, 0.9);
        }
        if (level >= 3) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.1, 1.8, 0, 0.9);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.1, 1.8, 0, 0.9);
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', 0.9, 1.5, -0.4, 1.05);
          putPiece(plotGroup, PROPS_GLB, 'brazier', -1.4, 1.8, 0, 1.1);
        }
        break;
      }

      case 'druid_sanctuary': {
        putPiece(plotGroup, FIELDS_GLB, 'wayside_shrine', 0, -0.6, 0, 1.15);
        await putNature(plotGroup, 'birch_1', -1.9, -1.2, 0.8);
        await putNature(plotGroup, 'flowers_a', -1.2, 1.1, 1.1);
        await putNature(plotGroup, 'flowers_b', 1.2, 1.0, 1.1);
        await putNature(plotGroup, 'bush_flowers', 1.8, -0.8, 0.95);
        if (level >= 2) {
          const crystal = putPiece(plotGroup, PROPS_GLB, 'shrine_crystal', 0, 0, 0, 1.25, 1.35);
          record.crystalMesh = crystal;
          await putNature(plotGroup, 'maple_1', 2.0, -1.4, 0.82);
          await putNature(plotGroup, 'clover', 0, 1.2, 1.2);
          await putNature(plotGroup, 'mushroom_gold', -1.6, 0.4, 1.15);
        }
        if (level >= 3) {
          putPiece(plotGroup, PROPS_GLB, 'portal_ring', 0, -0.6, 0, 0.95);
          await putNature(plotGroup, 'oak_1', 0, -2.2, 0.85);
          await putNature(plotGroup, 'fern', -2.1, 0.9, 1.2);
          await putNature(plotGroup, 'fern', 2.1, 0.9, 1.2);
        }
        break;
      }

      case 'royal_stables': {
        putPiece(plotGroup, TOWN_GLB, 'merchant_stall', 0, -1.8, Math.PI, 0.85);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', -2.0, -1.8, 0, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', 2.0, -1.8, 0, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', -3.2, 0, Math.PI / 2, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', 3.2, 0, Math.PI / 2, 0.95);
        putPiece(plotGroup, FIELDS_GLB, 'hay_bale', -1.8, -1.1, 0.4, 1.0);
        putPiece(plotGroup, FIELDS_GLB, 'haystack', 2.0, -1.1, 0.2, 0.65);
        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.8, 1.6, 0, 0.9);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.8, 1.6, 0, 0.9);
          putPiece(plotGroup, TOWN_GLB, 'lamp_post', 0, 1.8, 0, 0.95);
        }
        if (level >= 3) {
          putPiece(plotGroup, PROPS_GLB, 'brazier', -2.6, 1.9, 0, 1.05);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 2.6, 1.9, 0, 1.05);
          await putNature(plotGroup, 'birch_2', -3.4, -1.8, 0.75);
          await putNature(plotGroup, 'maple_2', 3.4, -1.8, 0.75);
        }
        break;
      }

      case 'arcane_forge': {
        putPiece(plotGroup, TOWN_GLB, 'forge', 0, -0.8, 0, 0.88);
        putPiece(plotGroup, TOWN_GLB, 'anvil', 0, 1.1, 0, 1.1);
        putPiece(plotGroup, PROPS_GLB, 'brazier', -1.6, 0.9, 0, 1.1);
        putPiece(plotGroup, PROPS_GLB, 'brazier', 1.6, 0.9, 0, 1.1);
        putPiece(plotGroup, TOWN_GLB, 'weapon_rack', -1.9, -0.3, 0.4, 1.05);
        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'barrels_stack', 1.9, -0.3, -0.4, 1.05);
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', 1.3, 1.5, -0.5, 1.0);
        }
        if (level >= 3) {
          const crystal = putPiece(plotGroup, PROPS_GLB, 'shrine_crystal', 0, -0.6, 0, 1.15, 2.2);
          record.crystalMesh = crystal;
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.2, 1.6, 0, 0.95);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.2, 1.6, 0, 0.95);
        }
        break;
      }

      case 'watch_bastion': {
        putPiece(plotGroup, TOWN_GLB, 'town_wall_tower', 0, -1.0, 0, 0.72);
        putPiece(plotGroup, TOWN_GLB, 'palisade_straight', 0, 1.4, 0, 0.9);
        putPiece(plotGroup, TOWN_GLB, 'weapon_rack', -1.4, 0.8, 0.3, 1.05);
        putPiece(plotGroup, PROPS_GLB, 'brazier', 1.4, 1.1, 0, 1.1);
        putPiece(plotGroup, TOWN_GLB, 'banner_pole', -1.8, 1.4, 0, 0.95);
        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'town_wall_stairs', 1.6, -1.0, Math.PI / 2, 0.85);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 1.8, 1.4, 0, 0.95);
        }
        if (level >= 3) {
          putPiece(plotGroup, PROPS_GLB, 'brazier', -1.4, 1.8, 0, 1.15);
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', 0, 1.5, 0, 1.05);
        }
        break;
      }

      case 'grand_tavern': {
        putPiece(plotGroup, TOWN_GLB, 'house_b', 0, -2.0, 0, 0.65);
        putPiece(plotGroup, TOWN_GLB, 'merchant_stall', 0, 0.6, 0, 0.85);
        putPiece(plotGroup, TOWN_GLB, 'bench', -1.4, 1.4, 0.2, 1.0);
        putPiece(plotGroup, TOWN_GLB, 'bench', 1.4, 1.4, -0.2, 1.0);
        putPiece(plotGroup, TOWN_GLB, 'barrels_stack', -2.0, -0.4, 0.4, 1.05);
        putPiece(plotGroup, TOWN_GLB, 'lamp_post', 2.1, 1.4, 0, 0.95);
        if (level >= 2) {
          putPiece(plotGroup, PROPS_GLB, 'brazier', 0, 1.8, 0, 1.05);
          putPiece(plotGroup, TOWN_GLB, 'barrels_stack', 2.0, -0.4, -0.4, 0.9);
        }
        if (level >= 3) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.4, 1.8, 0, 0.95);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.4, 1.8, 0, 0.95);
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', -1.2, 0.6, 0.3, 1.0);
          await putNature(plotGroup, 'maple_1', 2.6, -1.6, 0.75);
        }
        break;
      }

      case 'ember_monument': {
        putPiece(plotGroup, PROPS_GLB, 'shrine_base', 0, 0, 0, 1.35);
        const crystal = putPiece(plotGroup, PROPS_GLB, 'shrine_crystal', 0, 0, 0, 1.35, 1.4);
        record.crystalMesh = crystal;
        putPiece(plotGroup, PROPS_GLB, 'brazier', -1.9, 1.4, 0, 1.1);
        putPiece(plotGroup, PROPS_GLB, 'brazier', 1.9, 1.4, 0, 1.1);
        putPiece(plotGroup, TOWN_GLB, 'ground_cobble_patch', 0, 0, 0, 1.4);
        if (level >= 2) {
          putPiece(plotGroup, PROPS_GLB, 'portal_ring', 0, -0.4, 0, 1.1);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.4, -1.2, 0, 1.0);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.4, -1.2, 0, 1.0);
          await putNature(plotGroup, 'flowers_a', -1.6, 0.2, 1.1);
          await putNature(plotGroup, 'flowers_b', 1.6, 0.2, 1.1);
        }
        if (level >= 3) {
          putPiece(plotGroup, FIELDS_GLB, 'chapel_apse', 0, -1.2, 0, 0.62);
          putPiece(plotGroup, PROPS_GLB, 'brazier', -1.9, -1.4, 0, 1.15);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 1.9, -1.4, 0, 1.15);
          await putNature(plotGroup, 'birch_1', -2.8, -0.4, 0.8);
          await putNature(plotGroup, 'maple_1', 2.8, -0.4, 0.8);
        }
        break;
      }

      case 'ember_farm': {
        // Bauernhaus & Scheune
        putPiece(plotGroup, TOWN_GLB, 'house_b', 0, -1.8, 0, 0.72);
        // Weidezaun um das Gehege
        putPiece(plotGroup, TOWN_GLB, 'fence_town', -2.4, 0.5, Math.PI / 2, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', 2.4, 0.5, Math.PI / 2, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', 0, 2.8, 0, 0.95);
        // Heuschober, Heuballen und Futtertrog
        putPiece(plotGroup, FIELDS_GLB, 'haystack', -1.9, 1.8, 0.2, 0.75);
        putPiece(plotGroup, FIELDS_GLB, 'hay_bale', 1.6, 1.6, 0.5, 0.95);
        putPiece(plotGroup, FIELDS_GLB, 'hay_bale', 1.8, 0.9, -0.4, 0.9);
        putPiece(plotGroup, TOWN_GLB, 'barrels_stack', 1.9, -1.2, 0.2, 0.95);

        // Ackerfurchen (erdige Ackerfläche)
        const furrowGeo = new THREE.BoxGeometry(2.6, 0.08, 1.4);
        const furrowMat = new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: 0.95 });
        const furrow = new THREE.Mesh(furrowGeo, furrowMat);
        furrow.position.set(-0.2, 0.04, 0.6);
        furrow.receiveShadow = true;
        plotGroup.add(furrow);

        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'merchant_stall', 0, -0.6, 0, 0.85);
          putPiece(plotGroup, TOWN_GLB, 'lamp_post', -2.4, 2.2, 0, 0.95);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.4, 2.2, 0, 0.9);
          await putNature(plotGroup, 'clover', 0.8, 2.1, 1.1);
        }
        if (level >= 3) {
          putPiece(plotGroup, FIELDS_GLB, 'log_fallen', -2.2, -1.6, 0.3, 0.95);
          putPiece(plotGroup, PROPS_GLB, 'brazier', -2.5, 1.2, 0, 1.05);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 2.5, 1.2, 0, 1.05);
          await putNature(plotGroup, 'birch_1', -3.2, -1.6, 0.75);
          await putNature(plotGroup, 'maple_1', 3.2, -1.6, 0.75);
        }
        break;
      }

      case 'ember_plantation': {
        // Pavillon / Geräteschuppen
        putPiece(plotGroup, TOWN_GLB, 'house_c', 0, -1.8, 0, 0.65);
        // Beete und Spalierzäune
        putPiece(plotGroup, TOWN_GLB, 'fence_town', -2.2, 0.4, Math.PI / 2, 0.9);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', 2.2, 0.4, Math.PI / 2, 0.9);
        // Erntekisten & Fässer
        putPiece(plotGroup, PROPS_GLB, 'crate', -1.4, 1.2, 0.2, 1.1);
        putPiece(plotGroup, PROPS_GLB, 'crate', -1.0, 1.6, -0.3, 1.0);
        putPiece(plotGroup, TOWN_GLB, 'barrels_stack', 1.6, -1.2, 0.2, 0.95);

        // Mehrere Pflanzenbeete (Erde)
        const bedGeo = new THREE.BoxGeometry(2.4, 0.08, 1.1);
        const bedMat = new THREE.MeshStandardMaterial({ color: 0x362415, roughness: 0.95 });
        const bed1 = new THREE.Mesh(bedGeo, bedMat);
        bed1.position.set(-0.2, 0.04, 0.5);
        bed1.receiveShadow = true;
        plotGroup.add(bed1);

        const bed2 = new THREE.Mesh(bedGeo, bedMat);
        bed2.position.set(-0.2, 0.04, 2.0);
        bed2.receiveShadow = true;
        plotGroup.add(bed2);

        // Blumen, Beeren und Klee auf den Beeten
        await putNature(plotGroup, 'flowers_a', -0.8, 0.5, 0.85);
        await putNature(plotGroup, 'flowers_b', 0.6, 0.5, 0.85);
        await putNature(plotGroup, 'bush_flowers', 0.2, 2.0, 0.8);
        await putNature(plotGroup, 'clover', -0.9, 2.0, 0.95);

        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'merchant_stall', 0, -0.5, Math.PI, 0.82);
          putPiece(plotGroup, TOWN_GLB, 'lamp_post', -2.2, 2.4, 0, 0.95);
          await putNature(plotGroup, 'maple_2', 2.2, 2.0, 0.7);
        }
        if (level >= 3) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -2.4, -1.4, 0, 0.9);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 2.4, -1.4, 0, 0.9);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 0, 2.6, 0, 1.0);
          await putNature(plotGroup, 'birch_2', -2.4, 2.2, 0.75);
          await putNature(plotGroup, 'oak_2', 2.6, -1.2, 0.7);
        }
        break;
      }
    }
  }
