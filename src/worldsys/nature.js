// Nature Healing & Living Biome System for Emberwild (Meilenstein 2: Welt-Heilung & Natur-Assets).
// Manages Corrupted Grove Sanctuaries (full 3D stone temple monuments) that transform large map sectors
// (46–52m radius = ~100m diameter) in real-time: replacing the map's dead trees & bushes with lush
// Birch, Maple, Oak & Pine forests, flowers, ferns, mushrooms, warm sunlight, and returning wildlife.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { loadKit, cloneNode, isGlow, PROPS_GLB, TOWN_GLB } from './common.js';
import { ringTexture } from './waypoints.js';

const FIELDS_GLB = 'assets/models/env_fields.glb';
const GROVE_NODE_MODELS = {
  grove_south_gate: 'light',
  grove_southwest_verge: 'nature',
  grove_southeast_ridges: 'iron',
  grove_east_holloway: 'flame',
  grove_far_east: 'ash',
  grove_heart_crossroads: 'spirit',
  grove_west_wren: 'frost',
  grove_far_west: 'storm',
  grove_graveyard_edge: 'bone',
  grove_deep_graveyard: 'shadow',
  grove_chapel_hill: 'blood',
  grove_northeast_ruins: 'wrath',
};
const TAU = Math.PI * 2;
const _tmpMat = new THREE.Matrix4();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

export const NATURE_ASSETS = {
  birch_1: { id: 'birch_1', name: 'Silber-Birke I', path: 'assets/nature/BirchTree_1.gltf', scale: 0.95, category: 'tree_lush' },
  birch_2: { id: 'birch_2', name: 'Silber-Birke II', path: 'assets/nature/BirchTree_2.gltf', scale: 0.88, category: 'tree_lush' },
  birch_3: { id: 'birch_3', name: 'Silber-Birke III', path: 'assets/nature/BirchTree_3.gltf', scale: 0.90, category: 'tree_lush' },
  maple_1: { id: 'maple_1', name: 'Gold-Ahorn I', path: 'assets/nature/MapleTree_1.gltf', scale: 0.92, category: 'tree_lush' },
  maple_2: { id: 'maple_2', name: 'Gold-Ahorn II', path: 'assets/nature/MapleTree_2.gltf', scale: 0.90, category: 'tree_lush' },
  maple_3: { id: 'maple_3', name: 'Gold-Ahorn III', path: 'assets/nature/MapleTree_3.gltf', scale: 0.92, category: 'tree_lush' },
  oak_1: { id: 'oak_1', name: 'Sommereiche I', path: 'assets/nature/CommonTree_1.gltf', scale: 0.88, category: 'tree_lush' },
  oak_2: { id: 'oak_2', name: 'Sommereiche II', path: 'assets/nature/CommonTree_2.gltf', scale: 0.85, category: 'tree_lush' },
  oak_3: { id: 'oak_3', name: 'Sommereiche III', path: 'assets/nature/CommonTree_3.gltf', scale: 0.88, category: 'tree_lush' },
  pine_1: { id: 'pine_1', name: 'Hochland-Kiefer I', path: 'assets/nature/Pine_1.gltf', scale: 0.92, category: 'tree_lush' },
  pine_2: { id: 'pine_2', name: 'Hochland-Kiefer II', path: 'assets/nature/Pine_2.gltf', scale: 0.90, category: 'tree_lush' },
  twisted_1: { id: 'twisted_1', name: 'Knorriger Welkbaum I', path: 'assets/nature/TwistedTree_1.gltf', scale: 0.40, category: 'tree_corrupted' },
  twisted_2: { id: 'twisted_2', name: 'Knorriger Welkbaum II', path: 'assets/nature/TwistedTree_2.gltf', scale: 0.40, category: 'tree_corrupted' },
  twisted_3: { id: 'twisted_3', name: 'Knorriger Welkbaum III', path: 'assets/nature/TwistedTree_3.gltf', scale: 0.40, category: 'tree_corrupted' },
  dead_1: { id: 'dead_1', name: 'Verdorrter Baum I', path: 'assets/nature/DeadTree_1.gltf', scale: 0.68, category: 'tree_corrupted' },
  dead_2: { id: 'dead_2', name: 'Verdorrter Baum II', path: 'assets/nature/DeadTree_2.gltf', scale: 0.68, category: 'tree_corrupted' },
  dead_3: { id: 'dead_3', name: 'Verdorrter Baum III', path: 'assets/nature/DeadTree_3.gltf', scale: 0.68, category: 'tree_corrupted' },
  bush_flowers: { id: 'bush_flowers', name: 'Blütenstrauch', path: 'assets/nature/Bush_Common_Flowers.gltf', scale: 0.85, category: 'flora' },
  bush: { id: 'bush', name: 'Wildstrauch', path: 'assets/nature/Bush_Common.gltf', scale: 0.82, category: 'flora' },
  flowers_a: { id: 'flowers_a', name: 'Wildblumen-Insel (Gold)', path: 'assets/nature/Flower_3_Group.gltf', scale: 0.44, category: 'flora' },
  flowers_b: { id: 'flowers_b', name: 'Wildblumen-Insel (Blau)', path: 'assets/nature/Flower_4_Group.gltf', scale: 0.42, category: 'flora' },
  fern: { id: 'fern', name: 'Waldfarn', path: 'assets/nature/Fern_1.gltf', scale: 0.40, category: 'flora' },
  clover: { id: 'clover', name: 'Glücksklee-Teppich', path: 'assets/nature/Clover_1.gltf', scale: 0.60, category: 'flora' },
  mushroom: { id: 'mushroom', name: 'Wald-Pilze', path: 'assets/nature/Mushroom_Common.gltf', scale: 1.15, category: 'flora' },
  mushroom_gold: { id: 'mushroom_gold', name: 'Gold-Baumpilze', path: 'assets/nature/Mushroom_Laetiporus.gltf', scale: 1.05, category: 'flora' },
  rock_a: { id: 'rock_a', name: 'Moos-Felsblock I', path: 'assets/nature/Rock_Medium_1.gltf', scale: 0.72, category: 'rock' },
  rock_b: { id: 'rock_b', name: 'Moos-Felsblock II', path: 'assets/nature/Rock_Medium_2.gltf', scale: 0.72, category: 'rock' },
  stone_path: { id: 'stone_path', name: 'Naturstein-Platte', path: 'assets/nature/RockPath_Round_Wide.gltf', scale: 0.95, category: 'rock' },
};

// 12 Major Grove Sanctuaries across The Grey Fields (each heals a 46–50m radius sector to cover 100% of the map!)
export const GREYFIELDS_GROVES = [
  {
    id: 'grove_south_gate',
    name: 'Hain-Heiligtum der Ersten Schwelle',
    x: 16.5,
    z: 95.0,
    radius: 46,
    theme: 'birch',
    trees: ['birch_1', 'maple_1', 'birch_2', 'oak_1', 'birch_3', 'maple_2', 'oak_2', 'pine_1'],
    corruptedTrees: ['twisted_1', 'dead_1', 'twisted_2', 'dead_2', 'twisted_3', 'dead_3'],
    wildlife: 'deer',
    wildlifeCount: 4,
  },
  {
    id: 'grove_southwest_verge',
    name: 'Südwestliches Grenz-Heiligtum',
    x: -55.0,
    z: 92.0,
    radius: 46,
    theme: 'oak',
    trees: ['oak_1', 'oak_2', 'birch_1', 'pine_1', 'oak_3', 'maple_1'],
    corruptedTrees: ['twisted_2', 'dead_1', 'twisted_3', 'dead_2'],
    wildlife: 'pig',
    wildlifeCount: 4,
  },
  {
    id: 'grove_southeast_ridges',
    name: 'Südöstlicher Kamm-Hain',
    x: 75.0,
    z: 90.0,
    radius: 46,
    theme: 'pine',
    trees: ['pine_1', 'pine_2', 'oak_1', 'maple_2', 'birch_2'],
    corruptedTrees: ['twisted_1', 'dead_3', 'twisted_3', 'dead_1'],
    wildlife: 'sheep',
    wildlifeCount: 4,
  },
  {
    id: 'grove_east_holloway',
    name: 'Holloway-Ahornheiligtum',
    x: 42.0,
    z: 58.0,
    radius: 48,
    shrineX: 36.5,
    shrineZ: 57.5,
    theme: 'maple',
    trees: ['maple_1', 'maple_2', 'birch_1', 'maple_3', 'oak_2', 'maple_1', 'birch_2', 'oak_1'],
    corruptedTrees: ['dead_1', 'twisted_1', 'dead_2', 'twisted_2', 'dead_3', 'twisted_3'],
    wildlife: 'stag',
    wildlifeCount: 3,
  },
  {
    id: 'grove_far_east',
    name: 'Glutwacht-Hain der Ostgrenze',
    x: 88.0,
    z: 32.0,
    radius: 46,
    theme: 'oak',
    trees: ['oak_2', 'maple_1', 'pine_2', 'birch_3', 'oak_3'],
    corruptedTrees: ['twisted_2', 'dead_2', 'twisted_1', 'dead_3'],
    wildlife: 'cow',
    wildlifeCount: 3,
  },
  {
    id: 'grove_heart_crossroads',
    name: 'Herz-Tempel der Wendelauen',
    x: 9.5,
    z: 4.5,
    radius: 50,
    shrineX: 5.0,
    shrineZ: 4.0,
    theme: 'oak',
    trees: ['oak_1', 'birch_2', 'maple_2', 'oak_2', 'pine_1', 'oak_3', 'birch_1', 'maple_3'],
    corruptedTrees: ['twisted_1', 'twisted_2', 'dead_1', 'twisted_3', 'dead_2', 'twisted_1', 'dead_3'],
    wildlife: 'horse_white',
    wildlifeCount: 3,
  },
  {
    id: 'grove_west_wren',
    name: 'Wrens Birken-Heiligtum',
    x: -35.0,
    z: 37.5,
    radius: 48,
    shrineX: -30.0,
    shrineZ: 37.0,
    theme: 'birch',
    trees: ['birch_1', 'birch_2', 'pine_1', 'birch_3', 'maple_1', 'pine_2', 'oak_1', 'maple_2'],
    corruptedTrees: ['dead_2', 'twisted_1', 'dead_3', 'twisted_2', 'dead_1', 'twisted_3'],
    wildlife: 'fox',
    wildlifeCount: 3,
  },
  {
    id: 'grove_far_west',
    name: 'Heiligtum der Stillen Hochebene',
    x: -85.0,
    z: 25.0,
    radius: 46,
    theme: 'pine',
    trees: ['pine_1', 'pine_2', 'birch_1', 'oak_2', 'maple_3'],
    corruptedTrees: ['twisted_3', 'dead_1', 'twisted_2', 'dead_3'],
    wildlife: 'llama',
    wildlifeCount: 3,
  },
  {
    id: 'grove_graveyard_edge',
    name: 'Ahnen-Hain der Ewigen Ruhe',
    x: -29.0,
    z: -56.5,
    radius: 46,
    shrineX: -34.5,
    shrineZ: -57.0,
    theme: 'pine',
    trees: ['pine_1', 'maple_3', 'pine_2', 'birch_2', 'oak_1', 'maple_1', 'birch_1', 'oak_3'],
    corruptedTrees: ['twisted_2', 'dead_1', 'twisted_3', 'dead_2', 'twisted_1', 'dead_3'],
    wildlife: 'deer',
    wildlifeCount: 4,
  },
  {
    id: 'grove_deep_graveyard',
    name: 'Nebelkuppen-Hain der Gräber',
    x: -78.0,
    z: -52.0,
    radius: 46,
    theme: 'birch',
    trees: ['birch_2', 'birch_3', 'pine_1', 'oak_1', 'maple_2'],
    corruptedTrees: ['dead_1', 'dead_2', 'twisted_1', 'twisted_3'],
    wildlife: 'wolf',
    wildlifeCount: 3,
  },
  {
    id: 'grove_chapel_hill',
    name: 'Kapellenhügel-Zuflucht',
    x: 15.0,
    z: -68.0,
    radius: 48,
    theme: 'maple',
    trees: ['maple_1', 'oak_1', 'birch_1', 'maple_2', 'oak_3', 'pine_2'],
    corruptedTrees: ['twisted_1', 'dead_2', 'twisted_2', 'dead_3'],
    wildlife: 'stag',
    wildlifeCount: 3,
  },
  {
    id: 'grove_northeast_ruins',
    name: 'Felsenkamm-Hain der Alten Abtei',
    x: 72.0,
    z: -58.0,
    radius: 46,
    theme: 'oak',
    trees: ['oak_1', 'oak_2', 'maple_3', 'pine_1', 'birch_2'],
    corruptedTrees: ['dead_3', 'twisted_1', 'twisted_2', 'dead_2'],
    wildlife: 'alpaca',
    wildlifeCount: 3,
  },
];

let _mossTex = null;
function getMossGroundTexture() {
  if (_mossTex) return _mossTex;
  const S = 512;
  const C = S / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(C, C, C * 0.08, C, C, C * 0.98);
  grad.addColorStop(0.0, 'rgba(54, 114, 46, 0.78)');
  grad.addColorStop(0.35, 'rgba(48, 102, 42, 0.65)');
  grad.addColorStop(0.68, 'rgba(42, 88, 36, 0.42)');
  grad.addColorStop(0.88, 'rgba(36, 74, 30, 0.16)');
  grad.addColorStop(1.0, 'rgba(32, 64, 28, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  _mossTex = new THREE.CanvasTexture(canvas);
  _mossTex.colorSpace = THREE.SRGBColorSpace;
  return _mossTex;
}

export class NatureManager {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'emberwild_nature';
    this.groves = [];
    this.customProps = [];
    this.animating = []; // { obj, fromScale, toScale, t, dur, removeOnDone }
  }

  init() {
    G.nature = this;
    G.scene.add(this.group);

    G.events?.on('area:enter', ({ id }) => this.onAreaEnter(id));
    G.events?.on('area:exit', () => this.clear());
    G.events?.on('state:changed', ({ to }) => {
      if (to === 'menu') this.clear();
    });

    // When a nearby shrine is activated, automatically purify the matching grove!
    G.events?.on('shrine:activated', ({ shrine }) => {
      if (!shrine) return;
      for (const g of this.groves) {
        if (!g.healed && Math.hypot(g.x - shrine.x, g.z - shrine.z) < 16) {
          this.healGrove(g.id);
        }
      }
    });

    // Key 'H' shortcut to heal or start trial on the nearest corrupted grove when standing near it
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'h' || e.key === 'H') && !G.ui?.anyModalOpen?.() && G.state === 'playing') {
        const nearest = this.getNearestCorruptedGrove(18);
        if (nearest) {
          if (!nearest.trialActive) {
            this.startPurificationTrial(nearest.id);
          } else {
            G.ui?.toast?.(`⚔️ Die Läuterungsprüfung für ${nearest.name} läuft bereits!`, 2.5);
          }
        }
      }
    });

    // Listen to monster kills to track active grove purification trials
    G.events?.on('monster:killed', (p) => {
      const mon = p?.monster;
      const packId = p?.packId || mon?.packId || mon?._packTag;
      if (!packId || typeof packId !== 'string' || !packId.startsWith('trial_')) return;
      const groveId = packId.replace('trial_', '');
      const rec = this.groves.find((g) => g.id === groveId);
      if (rec && rec.trialActive && !rec.healed) {
        rec.trialKills = (rec.trialKills || 0) + 1;
        const remaining = Math.max(0, rec.trialTotal - rec.trialKills);
        if (remaining > 0) {
          G.ui?.toast?.(`⚔️ Schrein-Prüfung (${rec.name}): Noch ${remaining} Wächter verbleibend!`, 2.0);
          if (rec.interactHandle) {
            rec.interactHandle.sub = `Besiege alle Wächter! (${rec.trialKills}/${rec.trialTotal})`;
          }
        } else {
          rec.trialActive = false;
          G.ui?.toast?.(`✨ Alle Schrein-Wächter von ${rec.name} besiegt! Heilung beginnt...`, 3.0);
          this.healGrove(rec.id);
        }
      }
    });
  }

  getHealedSet() {
    const c = G.character;
    if (!c) return new Set();
    if (!Array.isArray(c.healedGroves)) c.healedGroves = [];
    return new Set(c.healedGroves);
  }

  markGroveHealed(groveId) {
    const c = G.character;
    if (!c) return;
    if (!Array.isArray(c.healedGroves)) c.healedGroves = [];
    if (!c.healedGroves.includes(groveId)) {
      c.healedGroves.push(groveId);
      G.save?.write?.('grove_healed');
    }
  }

  /** Load and clone a nature asset from `assets/nature/*.gltf`, with harmonized PBR materials. */
  async spawnAsset(assetId, x, z, opts = {}) {
    const def = NATURE_ASSETS[assetId];
    if (!def) return null;
    try {
      const gltf = await G.assets.loadGLB(def.path, { force: true });
      const obj = gltf.scene.clone(true);
      const scale = (opts.scale ?? 1.0) * def.scale;
      const rot = opts.rot ?? Math.random() * TAU;
      const groundY = opts.local ? 0 : (G.nav?.heightAt ? G.nav.heightAt(x, z) : 0);

      obj.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = def.category !== 'flora';
          o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map && (m.transparent || /leaf|leaves|flower|fern|clover|bush/i.test(m.name || ''))) {
              m.alphaTest = 0.42;
              m.side = THREE.DoubleSide;
            }
            if (m.roughness !== undefined) m.roughness = Math.max(0.75, m.roughness);
          }
        }
      });

      obj.position.set(x, groundY + (opts.yOffset || 0), z);
      obj.rotation.y = rot;

      if (opts.growAnim) {
        obj.scale.set(0.01, 0.01, 0.01);
        this.animating.push({
          obj,
          fromScale: 0.01,
          toScale: scale,
          t: -(opts.delay || 0),
          dur: opts.dur || 0.95,
          removeOnDone: false,
        });
      } else {
        obj.scale.set(scale, scale, scale);
      }

      const parent = opts.parent || this.group;
      parent.add(obj);
      if (!opts.parent) this.customProps.push(obj);
      // im Baugebiet versetzbar und entfernbar (worldsys/fieldProps.js)
      if (opts.key) G.fieldProps?.add({ key: `n:${opts.key}@${x.toFixed(1)},${z.toFixed(1)}`, name: def.name.replace(/ I+$/, ''), x, z, rot, radius: def.category.startsWith('tree') ? 0.9 : 0.6, obj });
      else if (opts.entry) G.fieldProps?.skin(opts.entry, obj, def.name.replace(/ I+$/, ''));
      return obj;
    } catch (err) {
      console.warn(`[Nature] Failed to load ${assetId}:`, err);
      return null;
    }
  }

  async onAreaEnter(areaId) {
    this.clear();
    // Gebietswechsel während des Aufbaus (z. B. Titelbild-Hintergrund → Hallstein): der alte Aufbau bricht ab,
    // sonst landeten Hain-Heiligtümer der Wendelauen in der Stadt
    const token = (this._areaToken = (this._areaToken || 0) + 1);
    this._stale = () => token !== this._areaToken || G.world?.id !== areaId;

    // Ensure architectural kits (env_props, env_town, env_fields) are loaded for building Grove Monuments
    await Promise.all([loadKit(PROPS_GLB), loadKit(TOWN_GLB), loadKit(FIELDS_GLB)]);
    if (this._stale()) return;

    if (areaId === 'town') {
      await this._populateTownNature();
    } else if (areaId === 'greyfields') {
      await this._populateGreyfieldsGroves();
    }
  }

  /** Town flora in Emberwatch is managed by G.townStructures so player can select, move, persist and demolish each tree & bush. */
  async _populateTownNature() {
    // Handled by townStructures (interactive, movable, persistable)
    return;
  }

  /** Build the 5 Grove Sanctuaries in The Grey Fields. */
  async _populateGreyfieldsGroves() {
    const healedSet = this.getHealedSet();
    const stale = this._stale || (() => false);
    const drop = (rec) => {   // veralteter Aufbau: diesen Hain wieder entfernen
      const i = this.groves.indexOf(rec);
      if (i >= 0) this.groves.splice(i, 1);
      try { rec.interactHandle?.remove?.(); } catch (e) { /* */ }
      try { rec.light?.remove?.(); } catch (e) { /* */ }
      rec.group.parent?.remove(rec.group);
    };
    for (const def of GREYFIELDS_GROVES) {
      if (stale()) return;
      const isHealed = healedSet.has(def.id);
      const groveGroup = new THREE.Group();
      groveGroup.name = def.id;
      this.group.add(groveGroup);

      const rec = {
        ...def,
        group: groveGroup,
        healed: isHealed,
        corruptedObjs: [],
        lushObjs: [],
        replacedMapInstances: [], // stores original instanced/mesh dead trees hidden when healed
        altarGroup: null,
        crystalMesh: null,
        ringMesh: null,
        monumentGlows: [],
        mossMesh: null,
        light: null,
        interactHandle: null,
        t: Math.random() * 10,
      };
      this.groves.push(rec);

      // Build the visible 3D Druidic Stone Sanctuary Building at the center of the grove
      await this._buildGroveMonument(rec);
      if (stale()) { drop(rec); return; }

      if (isHealed) {
        this._tintMonument(rec, true);
        await this._buildLushGrove(rec, false);
      } else {
        this._tintMonument(rec, false);
        await this._buildCorruptedPerimeter(rec);
      }
      if (stale()) { drop(rec); return; }
    }

    if (this.groves.length > 0 && this.groves.every((g) => g.healed)) {
      this._applyWorldBloomAtmosphere();
    }
  }

  /**
   * Construct a full 3D architectural Sanctuary Building at `(rec.x, rec.z)` using
   * stone courtyard paving, a carved stone archway (`portal_ring`), central altar (`shrine_base`),
   * 4 guardian pillars (`wayside_shrine`), 2 ancient ruin walls (`ruin_wall_a`), and 2 braziers (`brazier`).
   */
  async _buildGroveMonument(rec) {
    const ax = rec.x;
    const az = rec.z;
    rec.altarX = ax;
    rec.altarZ = az;

    const altar = new THREE.Group();
    altar.position.set(ax, 0, az);
    rec.group.add(altar);
    rec.altarGroup = altar;

    const collectGlows = (obj, forceAll = false) => {
      if (!obj) return;
      obj.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const cloned = mats.map((m) => {
          if (!m) return m;
          if (!forceAll && !isGlow(m)) return m;
          const c = m.clone();
          rec.monumentGlows.push(c);
          return c;
        });
        o.material = Array.isArray(o.material) ? cloned : cloned[0];
      });
    };

    // 1. Stone Courtyard Foundation (`ground_cobble_patch` + `RockPath_Round_Wide`)
    for (let k = 0; k < 2; k++) {
      const cobble = cloneNode('ground_cobble_patch', TOWN_GLB);
      if (cobble) {
        cobble.scale.set(1.65, 1.0, 1.65);
        cobble.rotation.y = k * (Math.PI / 2);
        cobble.position.set(0, 0.01 + k * 0.005, 0);
        altar.add(cobble);
      }
    }
    await this.spawnAsset('stone_path', 0, 0, { parent: altar, local: true, scale: 1.35, yOffset: 0.02 });

    // 2–4. Einzigartiges Blender-PBR-Knotenmodell für jeden der 12 Wendelauen-Haine
    const nodeType = GROVE_NODE_MODELS[rec.id] || 'nature';
    const nodeGlbPath = `assets/models/custom/node_${nodeType}.glb`;
    let customNodeLoaded = false;
    if (G.assets?.has?.(nodeGlbPath) && G.assets?.loadGLB) {
      try {
        const gltf = await G.assets.loadGLB(nodeGlbPath);
        if (gltf?.scene) {
          const nodeModel = gltf.scene.clone(true);
          nodeModel.scale.setScalar(1.42);
          nodeModel.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.name === 'NodeCrystal') {
              rec.crystalMesh = o;
              rec.crystalBaseY = o.position.y || 1.95;
              collectGlows(o, true);
            } else if (o.name === 'NodeRing') {
              rec.nodeRing = o;
            }
          });
          altar.add(nodeModel);
          customNodeLoaded = true;
        }
      } catch (e) { console.warn('[nature] node GLB fallback', nodeGlbPath, e); }
    }

    if (!customNodeLoaded) {
      const base = cloneNode('shrine_base', PROPS_GLB);
      if (base) {
        base.scale.set(1.35, 1.25, 1.35);
        base.position.set(0, 0, 0);
        collectGlows(base, false);
        altar.add(base);
      }
      const arch = cloneNode('portal_ring', PROPS_GLB);
      if (arch) {
        arch.scale.set(1.18, 1.18, 1.25);
        arch.position.set(0, 0, -0.35);
        collectGlows(arch, false);
        altar.add(arch);
      }
      const crystal = cloneNode('shrine_crystal', PROPS_GLB);
      if (crystal) {
        crystal.scale.set(1.45, 1.45, 1.45);
        crystal.position.set(0, 1.75, 0);
        collectGlows(crystal, true);
        altar.add(crystal);
        rec.crystalMesh = crystal;
        rec.crystalBaseY = 1.75;
      }
    }

    // 5. Two Ancient Stone Temple Walls (`ruin_wall_a`) curving behind the archway
    for (const side of [-1, 1]) {
      const wall = cloneNode('ruin_wall_a', FIELDS_GLB);
      if (wall) {
        wall.scale.set(0.85, 1.05, 0.9);
        wall.position.set(side * 2.75, 0, -2.15);
        wall.rotation.y = side * 0.48;
        altar.add(wall);
      }
    }

    // 6. Four Carved Guardian Pillars (`wayside_shrine`) around the courtyard corners
    const pillarSpots = [
      [-2.6, 2.2, 0.5],
      [2.6, 2.2, -0.5],
      [-3.1, -0.6, 1.2],
      [3.1, -0.6, -1.2],
    ];
    for (const [px, pz, prot] of pillarSpots) {
      const pillar = cloneNode('wayside_shrine', FIELDS_GLB);
      if (pillar) {
        pillar.scale.set(1.15, 1.15, 1.15);
        pillar.position.set(px, 0, pz);
        pillar.rotation.y = prot;
        collectGlows(pillar, false);
        altar.add(pillar);
      }
    }

    // 7. Two Flanking Sanctuary Braziers (`brazier`) at the front steps
    for (const side of [-1, 1]) {
      const brazier = cloneNode('brazier', PROPS_GLB);
      if (brazier) {
        brazier.scale.set(1.15, 1.15, 1.15);
        brazier.position.set(side * 1.85, 0, 2.45);
        collectGlows(brazier, false);
        altar.add(brazier);
      }
    }

    // 8. Flat Ground Rune Circle (rotates around Y-axis so it stays 100% flat on the stone floor!)
    const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTexture(),
      color: 0xff2e55,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.scale.setScalar(5.4);
    ring.position.set(0, 0.06, 0);
    ring.renderOrder = 1;
    altar.add(ring);
    rec.ringMesh = ring;

    // Nach der Heilung darf das Heiligtum im Baugebiet umziehen; der Hain selbst bleibt, wo er gewachsen ist
    G.fieldProps?.add({
      key: `n:altar:${rec.id}`, name: 'Hain-Heiligtum', x: ax, z: az, rot: 0, radius: 3.4, obj: altar,
      locked: () => (rec.healed ? null : 'Erst das Heiligtum läutern'),
      move: (e, off) => {
        rec.altarX = e.x; rec.altarZ = e.z;
        altar.visible = !off; altar.position.set(e.x, 0, e.z); altar.rotation.y = e.rot;
        rec.light?.set({ x: e.x, z: e.z, intensity: off ? 0 : rec.healed ? 28 : 14 });
      },
    });
  }

  /** Tint all runes, crystal, ground circle & light of the Sanctuary Monument for Corrupted vs. Healed state. */
  _tintMonument(rec, healed) {
    const colorHex = healed ? 0x55ff99 : 0xff2a55;
    const emissiveHex = healed ? 0x28d868 : 0xd91642;
    const c = new THREE.Color(colorHex);
    const e = new THREE.Color(emissiveHex);

    for (const m of rec.monumentGlows) {
      if (m.color) m.color.copy(c);
      if (m.emissive) m.emissive.copy(e);
      m.emissiveIntensity = healed ? 0.95 : 0.85;
    }

    if (rec.ringMesh) {
      rec.ringMesh.material.color.setHex(colorHex);
      rec.ringMesh.material.opacity = healed ? 0.48 : 0.72;
    }

    if (rec.light) {
      try { rec.light.remove(); } catch (err) { /* ignore */ }
      rec.light = null;
    }
    if (G.lights) {
      rec.light = G.lights.add({
        x: rec.altarX ?? rec.x,
        y: healed ? 4.5 : 2.6,
        z: rec.altarZ ?? rec.z,
        color: healed ? 0x98ff98 : 0xff2a55,
        intensity: rec.altarGroup?.visible === false ? 0 : healed ? 28 : 14,
        distance: healed ? 24 : 12,
        flicker: healed ? 0.02 : 0.08,
        priority: 0.6,
      });
    }

    if (!healed && G.interact && !rec.interactHandle) {
      rec.interactHandle = G.interact.add({
        id: 'grove:' + rec.id,
        x: rec.x,
        z: rec.z,
        r: 2.4,
        y: 3.2,
        label: rec.trialActive ? `⚔️ Läuterungs-Prüfung: ${rec.name}` : `🔥 Verdorbenes Heiligtum: ${rec.name}`,
        sub: rec.trialActive
          ? `Besiege alle Glut-Wächter! (${rec.trialKills || 0}/${rec.trialTotal || 5})`
          : 'Klicken oder [H]: Läuterungs-Prüfung starten & Schrein-Schänder besiegen',
        color: rec.trialActive ? 0xff4444 : 0xffaa44,
        object: rec.altarGroup,
        enabled: () => !rec.healed,
        onUse: () => {
          if (!rec.trialActive) this.startPurificationTrial(rec.id);
          else G.ui?.toast?.(`⚔️ Besiege alle 5 Glut-Wächter rund um das Heiligtum!`, 2.5);
        },
      });
    }
  }

  /** Surround an unhealed sanctuary with gnarled TwistedTrees & DeadTrees. */
  async _buildCorruptedPerimeter(rec) {
    const count = rec.corruptedTrees.length;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + 0.35;
      const dist = 8.5 + (i % 2) * 3.5;
      const tx = rec.x + Math.cos(angle) * dist;
      const tz = rec.z + Math.sin(angle) * dist;
      if (G.nav && !G.nav.isWalkable(tx, tz)) continue;

      const treeId = rec.corruptedTrees[i % rec.corruptedTrees.length];
      const obj = await this.spawnAsset(treeId, tx, tz, {
        parent: rec.group,
        scale: 0.9 + (i % 3) * 0.1,
        rot: angle + 1.2,
        key: `welk:${rec.id}`,
      });
      if (obj) rec.corruptedObjs.push(obj);
    }
  }

  /**
   * Transform a massive `rec.radius` (46–52m = ~100m diameter) region around the Sanctuary:
   * 1. Replaces every baked dead tree (`tree_dead_*`) and dead bush (`bush_dead_*`) of the map inside `rec.radius`
   *    with living Birch, Maple, Oak & Pine trees and flowering bushes at their exact spots!
   * 2. Lays down a wide emerald meadow ground layer and scatters dozens of additional trees, flower islands,
   *    ferns, clover patches, and mushrooms across the sector.
   */
  async _buildLushGrove(rec, animate = true) {
    // 1. Der Boden erholt sich selbst: Heilwert im Bodenshader (world/terrain.js), Asche wird Gras, Wege bleiben.
    //    Beim Läutern als Welle vom Schrein aus, sonst sofort. Nur ohne Splat-Boden die alte Moosfläche.
    const splat = G.world?.current?.built?.splat;
    if (splat?.healCircle && splat.groundUniforms) {
      splat.healCircle(rec.x, rec.z, rec.radius, 0.35);
      if (animate) {
        // Welle zeigt den Fortschritt; die Textur trägt den Endstand, sobald die Welle durch ist
        // schon geheilte Haine bleiben auf der Karte grün, während die neue Welle läuft
        const done = this.groves.filter((g) => g.healed && g !== rec);
        this._healedMask = (x, z) => (done.some((g) => Math.hypot(x - g.x, z - g.z) < g.radius) ? splat.healAt(x, z) : 0);
        this._healWave = { splat, x: rec.x, z: rec.z, r: rec.radius, t: 0, dur: 5.5 };
        splat.groundUniforms.uHealWave.value.set(rec.x, rec.z, 0, rec.radius * 0.35);
      } else {
        splat.updateTexture();
        this._mapDirty = true;   // beim Betreten: Karte einmal neu zeichnen, wenn alle Haine stehen
      }
    } else this._buildMossFloor(rec, animate);

    await this._buildLushGroveFlora(rec, animate);
  }

  /** Fallback für Gebiete ohne Splat-Boden: Moosfläche über dem geheilten Sektor. */
  _buildMossFloor(rec, animate) {
    const mossSize = rec.radius * 1.95;
    const mossGeo = new THREE.PlaneGeometry(mossSize, mossSize).rotateX(-Math.PI / 2);
    const mossMat = new THREE.MeshBasicMaterial({
      map: getMossGroundTexture(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const moss = new THREE.Mesh(mossGeo, mossMat);
    moss.position.set(rec.x, 0.03, rec.z);
    moss.renderOrder = 0;
    rec.group.add(moss);
    rec.mossMesh = moss;
    if (animate) {
      moss.scale.set(0.01, 0.01, 0.01);
      this.animating.push({ obj: moss, fromScale: 0.01, toScale: 1.0, t: 0, dur: 1.1, removeOnDone: false });
    }
  }

  async _buildLushGroveFlora(rec, animate) {

    // 2. Scan the map's baked `tree_dead_*` and `bush_dead_*` meshes within `rec.radius` (46–52m)
    //    and replace them 1:1 with living trees and flowering bushes!
    const areaGroup = G.world?.current?.group;
    const replacedTreeSpots = [];
    const replacedBushSpots = [];
    // Im Baumodus versetzte oder entfernte Stücke: der ursprüngliche Platz entscheidet, damit jeder Hain seine Bäume behält
    const seen = new Set();
    const take = (entry, tree) => {
      const d = Math.hypot(entry.ox - rec.x, entry.oz - rec.z);
      if (d > rec.radius || entry.skin || seen.has(entry)) return;
      seen.add(entry);
      (tree ? replacedTreeSpots : replacedBushSpots).push({ x: entry.x, z: entry.z, dist: d, entry });
    };
    if (areaGroup) {
      areaGroup.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.name) return;
        const isDeadTree = /tree_dead_[a-f]/.test(mesh.name);
        const isDeadBush = /bush_dead_[ab]/.test(mesh.name);
        if (!isDeadTree && !isDeadBush) return;

        if (mesh.isInstancedMesh) {
          let dirty = false;
          for (let i = 0; i < mesh.count; i++) {
            const entry = mesh.fieldRecs?.[i]?.entry;
            if (entry) { take(entry, isDeadTree); continue; }
            mesh.getMatrixAt(i, _tmpMat);
            // Skip if already zeroed out by another grove
            if (_tmpMat.elements[0] === 0 && _tmpMat.elements[5] === 0) continue;
            const wx = _tmpMat.elements[12];
            const wz = _tmpMat.elements[14];
            const d = Math.hypot(wx - rec.x, wz - rec.z);
            if (d <= rec.radius) {
              rec.replacedMapInstances.push({
                mesh,
                index: i,
                origMatrix: _tmpMat.clone(),
              });
              mesh.setMatrixAt(i, _zeroMat);
              dirty = true;
              if (isDeadTree) replacedTreeSpots.push({ x: wx, z: wz, dist: d });
              else replacedBushSpots.push({ x: wx, z: wz, dist: d });
            }
          }
          if (dirty) mesh.instanceMatrix.needsUpdate = true;
        } else {
          const entry = mesh.fieldRecs?.[0]?.entry;
          if (entry) { take(entry, isDeadTree); return; }
          if (!mesh.visible) return;
          const wx = mesh.matrix.elements[12] || mesh.position.x;
          const wz = mesh.matrix.elements[14] || mesh.position.z;
          const d = Math.hypot(wx - rec.x, wz - rec.z);
          if (d <= rec.radius) {
            rec.replacedMapInstances.push({ mesh, index: -1, origVisible: true });
            mesh.visible = false;
            if (isDeadTree) replacedTreeSpots.push({ x: wx, z: wz, dist: d });
            else replacedBushSpots.push({ x: wx, z: wz, dist: d });
          }
        }
      });
    }

    for (const entry of seen) {
      G.fieldProps.skin(entry);       // das tote Stück verschwindet, das neue Grün übernimmt seinen Platz
      rec.replacedMapInstances.push({ entry });
    }

    // Spawn living trees at every replaced map dead-tree spot!
    for (let i = 0; i < replacedTreeSpots.length; i++) {
      const spot = replacedTreeSpots[i];
      const treeId = rec.trees[i % rec.trees.length];
      const delay = animate ? Math.min(1.2, (spot.dist / rec.radius) * 0.95) : 0;
      const obj = await this.spawnAsset(treeId, spot.x, spot.z, {
        parent: rec.group,
        scale: 0.92 + (i % 3) * 0.1,
        rot: (i * 1.9) % TAU,
        entry: spot.entry,
        growAnim: animate,
        delay,
        dur: 0.95,
      });
      if (obj) rec.lushObjs.push(obj);
    }

    // Spawn flowering bushes & wildflowers at every replaced map dead-bush spot!
    const bushChoices = ['bush_flowers', 'flowers_a', 'flowers_b', 'fern'];
    for (let i = 0; i < replacedBushSpots.length; i++) {
      const spot = replacedBushSpots[i];
      const floraId = bushChoices[i % bushChoices.length];
      const delay = animate ? Math.min(1.1, (spot.dist / rec.radius) * 0.85) : 0;
      const obj = await this.spawnAsset(floraId, spot.x, spot.z, {
        parent: rec.group,
        scale: 0.95 + (i % 3) * 0.12,
        rot: (i * 2.3) % TAU,
        entry: spot.entry,
        growAnim: animate,
        delay,
        dur: 0.8,
      });
      if (obj) rec.lushObjs.push(obj);
    }

    // 3. Sprout 20 additional Lush Trees in concentric rings across the 46m sector (avoiding roads)
    const splat = G.world?.current?.built?.splat;
    const ringCount = 20;
    for (let i = 0; i < ringCount; i++) {
      const ringIdx = Math.floor(i / 7); // 3 concentric rings: ~10m, ~22m, ~35m
      const angle = (i / 7) * TAU + ringIdx * 0.55;
      const dist = 9.5 + ringIdx * 12.5 + (i % 2) * 3.0;
      const tx = rec.x + Math.cos(angle) * dist;
      const tz = rec.z + Math.sin(angle) * dist;
      if (G.nav && !G.nav.isWalkable(tx, tz)) continue;
      if (splat && splat.sample(tx, tz).road > 0.12) continue;

      const treeId = rec.trees[i % rec.trees.length];
      const obj = await this.spawnAsset(treeId, tx, tz, {
        parent: rec.group,
        scale: 0.88 + (i % 4) * 0.08,
        rot: angle + 0.7,
        growAnim: animate,
        delay: animate ? (dist / rec.radius) * 0.85 : 0,
        key: `hain:${rec.id}`,
        dur: 0.95,
      });
      if (obj) rec.lushObjs.push(obj);
    }

    // 4. Scatter 36 Flower Meadows, Flowering Bushes, Ferns, Clover & Mushrooms across the sector
    const floraTypes = [
      'flowers_a', 'flowers_b', 'bush_flowers', 'fern', 'clover', 'mushroom', 'mushroom_gold',
      'flowers_a', 'fern', 'bush_flowers', 'clover', 'flowers_b',
    ];
    const totalFlora = 36;
    for (let i = 0; i < totalFlora; i++) {
      const angle = i * 2.39996; // Golden angle spiral for natural distribution across the whole radius!
      const dist = 4.2 + Math.sqrt((i + 1) / totalFlora) * (rec.radius * 0.82);
      const fx = rec.x + Math.cos(angle) * dist;
      const fz = rec.z + Math.sin(angle) * dist;
      if (G.nav && !G.nav.isWalkable(fx, fz)) continue;
      if (splat && splat.sample(fx, fz).road > 0.25) continue;

      const floraId = floraTypes[i % floraTypes.length];
      const obj = await this.spawnAsset(floraId, fx, fz, {
        parent: rec.group,
        scale: 0.92 + (i % 3) * 0.15,
        rot: angle * 1.7,
        growAnim: animate,
        delay: animate ? (dist / rec.radius) * 0.8 : 0,
        key: `flur:${rec.id}`,
        dur: 0.75,
      });
      if (obj) rec.lushObjs.push(obj);
    }

    // 5. Spawn peaceful wildlife herds inside the newly healed forest sector!
    if (G.animals && rec.wildlife) {
      G.animals.spawnHerd(rec.wildlife, rec.wildlifeCount || 3, rec.x + 4, rec.z + 4, 9);
    }
  }

  /** Start a combat trial to purify a corrupted sanctuary! */
  startPurificationTrial(groveId) {
    const rec = this.groves.find((g) => g.id === groveId);
    if (!rec || rec.healed || rec.trialActive) return;

    rec.trialActive = true;
    rec.trialKills = 0;
    rec.trialTotal = 5;
    rec.trialPackId = 'trial_' + rec.id;
    rec.spawnedMonsters = [];

    // Position of altar
    const cx = rec.altarX ?? rec.x;
    const cz = rec.altarZ ?? rec.z;

    // Visual & audio alarm flare
    G.audio?.play?.('shrine_activate');
    G.fx?.column?.(cx, cz, { color: 0xff1e3a, height: 16, dur: 2.2, radius: 2.0 });
    G.fx?.ring?.(cx, cz, 0xff2244, 18, 1.2, { startRadius: 1.0, thickness: 0.7, intensity: 2.8 });
    G.fx?.burst?.('dust', cx, 1.2, cz, { count: 32 });
    G.cam?.shake?.(0.2, 0.4);

    if (rec.ringMesh) {
      rec.ringMesh.material.color.setHex(0xff1133);
      rec.ringMesh.material.opacity = 0.95;
    }
    if (rec.light) {
      rec.light.color = 0xff1133;
      rec.light.intensity = 35;
    }
    if (rec.interactHandle) {
      rec.interactHandle.label = `⚔️ Schrein-Prüfung: ${rec.name}`;
      rec.interactHandle.sub = `Besiege alle Glut-Wächter! (0/5)`;
      rec.interactHandle.color = 0xff2244;
    }

    G.ui?.notify?.({ kind: 'danger', kicker: 'Schrein-Prüfung', title: rec.name, text: 'Besiege vier Glut-Schänder und den verdorbenen Hainwächter.', urgent: true });

    // Spawn 4 Minions + 1 Elite Champion using validated MONSTER_TYPES:
    // Minions: 'ghoul', 'archer', 'ghoulCharred', 'ghoulDrowned'
    // Champion: 'knight' or 'shieldbearer'
    if (G.monsters) {
      const minionPool = ['ghoul', 'archer', 'ghoulCharred', 'ghoulDrowned'];
      for (let i = 0; i < 4; i++) {
        const mType = minionPool[i % minionPool.length];
        const ang = (i / 4) * TAU + 0.35;
        const d = 5.5 + (i % 2) * 2.2;
        let mx = cx + Math.cos(ang) * d;
        let mz = cz + Math.sin(ang) * d;
        if (G.nav) {
          const w = G.nav.nearestWalkable(mx, mz, 0.4, 8);
          if (w) { mx = w.x; mz = w.z; }
        }
        const mon = G.monsters.spawn(mType, mx, mz, {
          packId: rec.trialPackId,
          aggro: true,
          level: Math.max(1, (G.player?.level || 1)),
        });
        if (mon) {
          rec.spawnedMonsters.push(mon);
        }
      }

      // 1 Champion Shrine Guardian
      const champType = (rec.theme === 'pine' || rec.theme === 'oak') ? 'knight' : 'shieldbearer';
      let chX = cx - 3.2;
      let chZ = cz - 3.2;
      if (G.nav) {
        const w = G.nav.nearestWalkable(chX, chZ, 0.6, 8);
        if (w) { chX = w.x; chZ = w.z; }
      }
      const champ = G.monsters.spawn(champType, chX, chZ, {
        packId: rec.trialPackId,
        aggro: true,
        rank: 'champion',
        name: `Hain-Schänder von ${rec.name}`,
        level: Math.max(1, (G.player?.level || 1)),
      });
      if (champ) {
        rec.spawnedMonsters.push(champ);
      }

      rec.trialTotal = Math.max(1, rec.spawnedMonsters.length);
      if (rec.interactHandle) {
        rec.interactHandle.sub = `Besiege alle Glut-Wächter! (0/${rec.trialTotal})`;
      }
    }
  }

  /** Trigger the Wave of Life on a Corrupted Grove! */
  async healGrove(groveId) {
    const rec = this.groves.find((g) => g.id === groveId);
    if (!rec || rec.healed) return false;

    rec.healed = true;
    rec.trialActive = false;
    this.markGroveHealed(rec.id);

    if (rec.interactHandle) {
      rec.interactHandle.remove();
      rec.interactHandle = null;
    }

    // Player cast animation & full heal
    const p = G.player;
    if (p) {
      p.model?.play?.('CastOmni', { once: true, fade: 0.08 });
      p.hp = p.maxHp;
    }

    // Visual & Audio Wave of Life expanding across the entire 48m radius!
    const cx = rec.x;
    const cz = rec.z;
    G.audio?.play?.('shrine_activate');
    G.fx?.column?.(cx, cz, { color: 0x55ff88, height: 14, dur: 1.8, radius: 1.6 });
    G.fx?.ring?.(cx, cz, 0x55ff88, rec.radius * 0.95, 1.4, { startRadius: 1.2, thickness: 0.85, intensity: 2.4 });
    G.fx?.ring?.(cx, cz, 0xffd866, rec.radius * 0.65, 1.1, { startRadius: 0.6, thickness: 0.5, intensity: 2.0 });
    G.fx?.burst?.('holy', cx, 1.8, cz, { count: 48, color: 0x66ff99 });
    G.fx?.lightFlash?.(cx, 3.5, cz, 0x66ff99, 42, 22, 1.0);
    G.cam?.shake?.(0.16, 0.3);

    // Tint the stone monument runes & crystal emerald-gold
    this._tintMonument(rec, true);

    // Shrink and remove corrupted perimeter trees
    for (const deadObj of rec.corruptedObjs) {
      this.animating.push({
        obj: deadObj,
        fromScale: deadObj.scale.x,
        toScale: 0.001,
        t: 0,
        dur: 0.55,
        removeOnDone: true,
      });
    }
    rec.corruptedObjs = [];
    G.fieldProps?.forget(`n:welk:${rec.id}@`);

    // Grow the massive lush birch/maple/oak forest & replace map dead trees across the 48m sector
    await this._buildLushGrove(rec, true);

    // Emit quest progress for "purifyTwelveGroves"
    G.events?.emit('interact:used', { target: 'purifiedGroveCount', area: 'greyfields' });
    G.quests?.notify?.({ type: 'interact', target: 'purifiedGroveCount', area: 'greyfields' });

    // Grant XP, Gold, and "Segen der Wildnis" Buff
    if (G.progression?.addXp) G.progression.addXp(150);
    if (G.character) G.character.gold = (G.character.gold || 0) + 100;
    if (G.stats?.addBuff) {
      G.stats.addBuff({
        id: 'wild_blessing',
        name: 'Segen der Wildnis',
        icon: 'swiftness',
        stats: { moveSpeedPct: 20, damagePct: 25, hpRegen: 15 },
        dur: 90,
        desc: '+20% Bewegungstempo, +25% Schaden, +15 LP/Sek. durch geheilte Natur',
      });
    }

    const healedCount = this.groves.filter((g) => g.healed).length;
    const totalCount = this.groves.length;
    G.ui?.notify?.({ kind: 'shrine', kicker: `Heiligtum gereinigt · ${healedCount}/${totalCount}`, title: rec.name, text: 'Der Wald kehrt zurück. Hier entstehen keine Verwerfungen mehr.' });

    if (totalCount > 0 && healedCount === totalCount) {
      setTimeout(() => {
        this._applyWorldBloomAtmosphere();
        G.ui?.notify?.({ kind: 'achievement', title: 'Die Wendelauen blühen wieder', text: `Alle ${totalCount} Heiligtümer sind gereinigt. Der Glutfluch über dem Tal ist gebrochen.` });
        if (G.loot && G.items && G.player) {
          const reward = G.items.generate({ ilvl: Math.max(5, G.player.level + 2), rarity: 'legendary' });
          if (reward) G.loot.dropItem(reward, { x: G.player.pos.x + 1.2, z: G.player.pos.z + 1.2 });
        }
      }, 1600);
    }

    return true;
  }

  /** Heal all corrupted groves in the current area. */
  async healAllGroves() {
    let count = 0;
    for (const g of this.groves) {
      if (!g.healed) {
        await this.healGrove(g.id);
        count++;
      }
    }
    return count;
  }

  /** Restore map dead trees and reset all groves back to Corrupted state. */
  async resetAllGroves() {
    this._restoreReplacedMapTrees();
    if (G.character) G.character.healedGroves = [];
    G.save?.write?.('grove_reset');
    if (G.world?.id) {
      await this.onAreaEnter(G.world.id);
    }
    G.ui?.toast?.('🌑 Alle 5 Hain-Heiligtümer wurden wieder in den verdorbenen Zustand versetzt.', 2.5);
  }

  _restoreReplacedMapTrees() {
    for (const g of this.groves) {
      if (!g.replacedMapInstances) continue;
      const dirtyMeshes = new Set();
      for (const item of g.replacedMapInstances) {
        if (item.entry) {
          if (G.fieldProps?.entries.get(item.entry.key) === item.entry) G.fieldProps.unskin(item.entry);
        } else if (item.index >= 0 && item.mesh?.isInstancedMesh) {
          item.mesh.setMatrixAt(item.index, item.origMatrix);
          dirtyMeshes.add(item.mesh);
        } else if (item.mesh) {
          item.mesh.visible = item.origVisible ?? true;
        }
      }
      for (const m of dirtyMeshes) m.instanceMatrix.needsUpdate = true;
      g.replacedMapInstances = [];
    }
  }

  getNearestCorruptedGrove(maxDist = 999) {
    const p = G.player;
    if (!p) return null;
    let nearest = null;
    let bestD = maxDist;
    for (const g of this.groves) {
      if (g.healed) continue;
      const d = Math.hypot(g.x - p.pos.x, g.z - p.pos.z);
      if (d < bestD) {
        bestD = d;
        nearest = g;
      }
    }
    return nearest;
  }

  _applyWorldBloomAtmosphere() {
    if (G.scene?.fog && G.scene.fog.density !== undefined) {
      G.scene.fog.density = 0.009;
      G.scene.fog.color?.setHex?.(0x3a4a44);
    }
  }

  clear() {
    this._restoreReplacedMapTrees();
    G.fieldProps?.forget('n:');
    for (const g of this.groves) {
      if (g.interactHandle) g.interactHandle.remove();
      if (g.light) {
        try { g.light.remove(); } catch (e) { /* ignore */ }
      }
      if (g.group?.parent) g.group.parent.remove(g.group);
    }
    for (const obj of this.customProps) {
      if (obj.parent) obj.parent.remove(obj);
    }
    this.groves = [];
    this.customProps = [];
    this.animating = [];
    this._healWave = null;
  }

  update(dt) {
    // Animate pulsing crystals & flat ground rune circles on groves
    for (const g of this.groves) {
      g.t += dt;
      if (g.crystalMesh) {
        g.crystalMesh.position.y = (g.crystalBaseY ?? 1.75) + Math.sin(g.t * 1.8) * 0.10;
        g.crystalMesh.rotation.y += dt * (g.healed ? 0.65 : 1.35);
      }
      if (g.nodeRing) {
        g.nodeRing.rotation.y -= dt * (g.healed ? 0.45 : 0.95);
        g.nodeRing.rotation.z += dt * 0.25;
      }
      if (g.ringMesh) {
        // Rotate around Y-axis so the flat XZ plane spins horizontally on the ground!
        g.ringMesh.rotation.y += dt * (g.healed ? 0.25 : -0.45);
      }

      // Active polling for purification trial progress
      if (g.trialActive && !g.healed && g.spawnedMonsters && g.spawnedMonsters.length > 0) {
        const aliveCount = g.spawnedMonsters.filter((m) => m.alive && m.hp > 0).length;
        const kills = g.trialTotal - aliveCount;
        if (kills !== g.trialKills) {
          g.trialKills = kills;
          if (g.interactHandle) {
            g.interactHandle.sub = `Besiege alle Glut-Wächter! (${g.trialKills}/${g.trialTotal})`;
          }
        }
        if (aliveCount === 0) {
          g.trialActive = false;
          G.ui?.toast?.(`✨ Alle Schrein-Wächter von ${g.name} besiegt! Heilung beginnt...`, 3.0);
          this.healGrove(g.id);
        }
      }
    }

    if (this._mapDirty && G.ui?.map?.current) { this._mapDirty = false; G.ui.map.current.refreshBase(); }

    // Heilwelle über den Boden (langsam anlaufend, dann ausrollend)
    const hw = this._healWave;
    if (hw) {
      hw.t += dt;
      const k = Math.min(1, hw.t / hw.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const u = hw.splat.groundUniforms?.uHealWave?.value;
      if (u) u.z = hw.r * e;
      // Karte wächst mit: Fläche innerhalb der Welle (plus früher Geheiltes) neu einfärben, alle 0,4 s
      hw.mapT = (hw.mapT || 0) - dt;
      if (hw.mapT <= 0 || k >= 1) {
        hw.mapT = 0.4;
        const prev = this._healedMask;
        G.ui?.map?.current?.refreshBase?.(k >= 1 ? null : { x: hw.x, z: hw.z, r: hw.r * e, keep: prev });
      }
      if (k >= 1) {
        hw.splat.updateTexture();          // Endstand in der Textur; die Welle bleibt deckungsgleich stehen
        this._healWave = null;
      }
    }

    // Animate growing/shrinking trees & flora (elastic pop-in)
    for (let i = this.animating.length - 1; i >= 0; i--) {
      const a = this.animating[i];
      a.t += dt;
      if (a.t < 0) continue;
      const u = Math.min(1, a.t / Math.max(0.05, a.dur));
      let k;
      if (a.toScale > a.fromScale) {
        const c4 = (2 * Math.PI) / 3;
        k = u === 0 ? 0 : u === 1 ? 1 : Math.pow(2, -9 * u) * Math.sin((u * 10 - 0.75) * c4) + 1;
      } else {
        k = u * u;
      }
      const s = Math.max(0.001, a.fromScale + (a.toScale - a.fromScale) * k);
      a.obj.scale.set(s, s, s);
      if (u >= 1) {
        if (a.removeOnDone && a.obj.parent) {
          a.obj.parent.remove(a.obj);
        }
        this.animating.splice(i, 1);
      }
    }
  }
}
