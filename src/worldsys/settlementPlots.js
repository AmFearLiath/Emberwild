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

/** Helper to place a bespoke custom `.glb` building inside `plotGroup` in local coordinates. */
export async function putCustomGLB(plotGroup, glbPath, lx = 0, lz = 0, rot = 0, scale = 1, ly = 0) {
  if (!G.assets?.loadGLB) return null;
  try {
    const gltf = await G.assets.loadGLB(glbPath);
    if (!gltf?.scene) return null;
    const node = gltf.scene.clone(true);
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
  } catch (err) {
    console.warn('[settlement] custom GLB failed:', glbPath, err);
    return null;
  }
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
        const ghScale = level === 1 ? 0.84 : (level === 2 ? 0.94 : 1.04);
        const gh = await putCustomGLB(plotGroup, 'assets/models/custom/building_druid_greenhouse.glb', 0, -0.35, 0, ghScale);
        if (gh) {
          const crystal = gh.getObjectByName('GreenhouseCrystal');
          if (crystal) {
            record.crystalMesh = crystal;
            record.crystalBaseY = crystal.position.y;
          }
        }
        await putNature(plotGroup, 'flowers_a', -2.6, 1.9, 1.15);
        await putNature(plotGroup, 'flowers_b', 2.6, 1.9, 1.15);
        await putNature(plotGroup, 'bush_flowers', 3.1, -0.8, 0.95);
        if (level >= 2) {
          await putNature(plotGroup, 'birch_1', -3.4, -1.6, 0.82);
          await putNature(plotGroup, 'clover', -1.4, 2.5, 1.2);
          await putNature(plotGroup, 'mushroom_gold', 2.2, 2.2, 1.15);
          await putCustomGLB(plotGroup, 'assets/models/custom/decor_herb_rack.glb', -2.9, 0.9, 0.5, 1.0);
        }
        if (level >= 3) {
          await putNature(plotGroup, 'maple_1', 3.5, -1.8, 0.85);
          await putNature(plotGroup, 'fern', -2.8, 2.3, 1.2);
          await putNature(plotGroup, 'fern', 2.8, 2.3, 1.2);
          await putCustomGLB(plotGroup, 'assets/models/custom/decor_flower_planter.glb', 2.9, 1.0, -0.4, 1.0);
        }
        break;
      }

      case 'royal_stables': {
        const stScale = level === 1 ? 0.88 : (level === 2 ? 0.96 : 1.04);
        await putCustomGLB(plotGroup, 'assets/models/custom/building_royal_stables.glb', 0, -1.65, 0, stScale);
        // Offene Koppelzäune seitlich vom Vorhof, damit Tiere & Held freien Zugang haben
        putPiece(plotGroup, TOWN_GLB, 'fence_town', -3.6, 0.7, Math.PI / 2, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'fence_town', 3.6, 0.7, Math.PI / 2, 0.95);
        putPiece(plotGroup, FIELDS_GLB, 'hay_bale', -3.0, 1.8, 0.35, 0.95);
        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -3.4, 2.3, 0, 0.92);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 3.4, 2.3, 0, 0.92);
          putPiece(plotGroup, TOWN_GLB, 'lamp_post', 2.9, 2.1, 0, 0.95);
        }
        if (level >= 3) {
          putPiece(plotGroup, PROPS_GLB, 'brazier', -3.1, 2.5, 0, 1.0);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 3.1, 2.5, 0, 1.0);
          await putNature(plotGroup, 'birch_2', -4.2, -1.8, 0.78);
          await putNature(plotGroup, 'maple_2', 4.2, -1.8, 0.78);
        }
        break;
      }

      case 'arcane_forge': {
        const forgeObj = await putCustomGLB(plotGroup, 'assets/models/custom/building_arcane_forge.glb', 0, 0, 0, 1.0);
        if (forgeObj) {
          const crystal = forgeObj.getObjectByName('ForgeRuneCrystal');
          if (crystal) {
            crystal.visible = level >= 3;
            record.crystalMesh = crystal;
            record.crystalBaseY = crystal.position.y;
          }
          record.grindWheel = forgeObj.getObjectByName('ForgeGrindWheel') || null;
        }
        // Zusätzliches warmes Schmiedefeuer-Licht über Schmelzofen (Nord) & Schleifplatz (Süd)
        const smeltLight = new THREE.PointLight(0xff7722, 4.5 + level * 1.2, 8.5, 1.8);
        smeltLight.position.set(2.85, 1.4, 0.35);
        plotGroup.add(smeltLight);
        const anvilLight = new THREE.PointLight(0xff9944, 5.0 + level * 1.5, 9.5, 1.7);
        anvilLight.position.set(0, 1.6, 0.35);
        plotGroup.add(anvilLight);

        // Deko an den äußeren Gebäudeflanken (lässt alle 3 NPC-Arbeitsplätze bei local Z = +2.4..+2.6 völlig frei)
        putPiece(plotGroup, TOWN_GLB, 'barrels_stack', 4.75, -0.5, -0.3, 0.95);
        putPiece(plotGroup, TOWN_GLB, 'woodpile', 4.75, 0.9, Math.PI / 2, 0.95);
        if (level >= 2) {
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', -4.70, 1.2, 0.4, 1.0);
          putPiece(plotGroup, PROPS_GLB, 'brazier', -4.55, 2.55, 0, 1.05);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 4.55, 2.55, 0, 1.05);
        }
        if (level >= 3) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -4.90, 2.85, 0, 0.98);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 4.90, 2.85, 0, 0.98);
        }
        break;
      }

      case 'watch_bastion': {
        const wbScale = level === 1 ? 0.88 : (level === 2 ? 0.96 : 1.04);
        await putCustomGLB(plotGroup, 'assets/models/custom/building_watch_bastion.glb', 0, -0.35, 0, wbScale);
        // Warmes Leuchtfeuer-Licht auf der oberen Bastions-Plattform
        const beaconLight = new THREE.PointLight(0xff8833, 5.5 + level * 1.5, 12, 1.6);
        beaconLight.position.set(1.35 * wbScale, 4.9 * wbScale, 0.0);
        plotGroup.add(beaconLight);
        // Trainingspuppe & Wachposten-Deko (lässt Torins workSpot bei local +2.5/+2.0 frei)
        await putCustomGLB(plotGroup, 'assets/models/custom/decor_training_dummy.glb', -2.8, 2.2, 0.4, 1.0);
        if (level >= 2) {
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', -3.2, 2.7, 0, 0.98);
          putPiece(plotGroup, TOWN_GLB, 'banner_pole', 3.4, 2.7, 0, 0.98);
        }
        if (level >= 3) {
          putPiece(plotGroup, PROPS_GLB, 'brazier', -2.6, 2.8, 0, 1.1);
          putPiece(plotGroup, PROPS_GLB, 'brazier', 2.9, 2.8, 0, 1.1);
          putPiece(plotGroup, PROPS_GLB, 'chest_ornate', -1.4, 2.5, 0.2, 1.0);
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
        putPiece(plotGroup, TOWN_GLB, 'ground_cobble_patch', 0, 0, 0, 1.55);
        const monScale = level === 1 ? 0.86 : (level === 2 ? 0.95 : 1.05);
        const mon = await putCustomGLB(plotGroup, 'assets/models/custom/building_order_monument.glb', 0, 0, 0, monScale);
        if (mon) {
          const crystal = mon.getObjectByName('MonumentCrystal');
          if (crystal) {
            record.crystalMesh = crystal;
            record.crystalBaseY = crystal.position.y;
          }
          record.ringOuter = mon.getObjectByName('MonumentRingOuter') || null;
          record.ringInner = mon.getObjectByName('MonumentRingInner') || null;
        }
        if (level >= 2) {
          await putNature(plotGroup, 'flowers_a', -2.8, -1.8, 1.1);
          await putNature(plotGroup, 'flowers_b', 2.8, -1.8, 1.1);
          await putCustomGLB(plotGroup, 'assets/models/custom/decor_ornate_bench.glb', -3.1, -0.2, Math.PI / 2, 1.0);
          await putCustomGLB(plotGroup, 'assets/models/custom/decor_ornate_bench.glb', 3.1, -0.2, -Math.PI / 2, 1.0);
        }
        if (level >= 3) {
          await putNature(plotGroup, 'birch_1', -3.6, 1.4, 0.82);
          await putNature(plotGroup, 'maple_1', 3.6, 1.4, 0.82);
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
