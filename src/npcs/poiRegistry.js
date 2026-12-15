// Dynamic Workstation Socket & Reservation Registry for Hallstein (G.poiRegistry).
// Solves misplaced NPC workstations permanently by computing exact world coordinates & facing angles
// from live 3D Settlement Plots (G.settlement) and Movable Town Structures (G.townStructures),
// snapping safely to walkable navmesh spots, and managing non-overlapping socket reservations.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { groundY } from '../world/ground.js';

const PI = Math.PI;

/** Convert local (lx, lz, lrot) offset on a Three.js Y-rotated object at (bx, bz, brot) into world coords. */
export function localToWorld(bx, bz, brot, lx, lz, lrot = 0) {
  const c = Math.cos(brot);
  const s = Math.sin(brot);
  return {
    x: bx + lx * c + lz * s,
    z: bz - lx * s + lz * c,
    rot: brot + lrot,
  };
}

/** Yaw angle in Three.js (+Z forward) from (px, pz) looking directly at (tx, tz). */
export function faceAngle(px, pz, tx, tz) {
  return Math.atan2(tx - px, tz - pz);
}

/**
 * Calibrated local sockets for every Hallstein settlement building.
 * Each socket defines a local offset (lx, lz) relative to the building plot center & rotation,
 * plus whether the NPC faces the building center (`faceCenter: true`) or uses an explicit `lrot`.
 */
export const BUILDING_SOCKETS = {
  arcane_forge: [
    // Grand Smithy (3 dedicated workstations along the open front porch facing the forge interior)
    { poi: 'anvil',                 lx: 0.0,  lz: 2.55, faceCenter: true, label: 'Schmiede-Amboss (Mitte)',    clip: 'Work', exact: true },
    { poi: 'building_arcane_forge', lx: 0.0,  lz: 2.55, faceCenter: true, label: 'Schmiede-Werkbank',          clip: 'Work', exact: true },
    { poi: 'weapon_rack',           lx: -2.6, lz: 2.55, faceCenter: true, label: 'Schleifstein & Waffenregal', clip: 'Work', exact: true },
    { poi: 'forge_wood',            lx: 2.75, lz: 2.55, faceCenter: true, label: 'Schmelzofen & Blasebalg',    clip: 'Work', exact: true },
  ],
  lumber_mill: [
    { poi: 'building_lumber_mill',  lx: 0.0,  lz: 4.1,  faceCenter: true, label: 'Sägewerk-Werkbank',          clip: 'Work', exact: true },
    { poi: 'woodpile_sw',           lx: 3.1,  lz: 3.6,  faceCenter: true, label: 'Holzfällerlager am Sägewerk', clip: 'Work', exact: true },
  ],
  mason_guild: [
    { poi: 'building_mason_guild',  lx: 0.0,  lz: 4.2,  faceCenter: true, label: 'Steinmetz-Werkbank',         clip: 'Work', exact: true },
    { poi: 'mason_yard',            lx: -2.6, lz: 3.9,  faceCenter: true, label: 'Steinmetz-Werkplatz',        clip: 'Work', exact: true },
  ],
  druid_sanctuary: [
    { poi: 'building_druid_sanctuary', lx: 0.0,  lz: 4.3, faceCenter: true, label: 'Druiden-Gewächshaus',      clip: 'Work', exact: true },
    { poi: 'greenhouse',               lx: -2.4, lz: 4.0, faceCenter: true, label: 'Alchemie-Kräutertisch',    clip: 'Work', exact: true },
  ],
  royal_stables: [
    { poi: 'building_royal_stables', lx: 0.0,  lz: 4.5, faceCenter: true, label: 'Gestüt-Eingang & Striegelplatz', clip: 'Work', exact: true },
    { poi: 'south_pasture',          lx: -3.2, lz: 4.2, faceCenter: true, label: 'Süd-Weide & Koppel',             clip: 'Work', exact: true },
  ],
  grand_tavern: [
    { poi: 'building_grand_tavern', lx: 0.0,  lz: 4.1, faceCenter: true, label: 'Tavernen-Tresen',             clip: 'Work', exact: true },
    { poi: 'tavern_porch',          lx: -2.2, lz: 4.1, faceCenter: false, lrot: 0, label: 'Tavernen-Veranda',   clip: 'Idle', exact: true },
  ],
  watch_bastion: [
    { poi: 'building_watch_bastion', lx: 0.4,  lz: 3.9, faceCenter: false, lrot: 0.15, label: 'Bastion-Wachposten', clip: 'Idle', exact: true },
  ],
  ember_monument: [
    { poi: 'monument_plaza',        lx: 0.0,  lz: -4.2, faceCenter: true, label: 'Monument des Ordens',        clip: 'Idle', exact: true },
  ],
  ember_farm: [
    // Calibrated to face the courtyard/front of the farm instead of behind the barn!
    { poi: 'building_ember_farm',   lx: 0.0,  lz: 4.4, faceCenter: true, label: 'Kornhof-Feldstation',         clip: 'Work', exact: true },
    { poi: 'farm_paddock',          lx: 2.8,  lz: 3.8, faceCenter: true, label: 'Viehgehege am Gutshof',       clip: 'Work', exact: true },
  ],
  ember_plantation: [
    { poi: 'building_ember_plantation', lx: 0.0,  lz: 4.2, faceCenter: true, label: 'Plantage-Gartenstation',  clip: 'Work', exact: true },
    { poi: 'plantation_trellis',        lx: -2.5, lz: 3.9, faceCenter: true, label: 'Rebspalier & Obsthain',   clip: 'Work', exact: true },
  ],
};

/**
 * Calibrated local sockets for movable Hallstein town structures (TownStructuresManager).
 */
export const STRUCTURE_SOCKETS = {
  town_campfire: [
    { poi: 'campfire_n',  lx: -0.2, lz: -2.5, faceCenter: true, label: 'Lagerfeuer (Nord)',  clip: 'Idle', exact: false },
    { poi: 'campfire_w',  lx: -2.5, lz: 0.3,  faceCenter: true, label: 'Lagerfeuer (West)',  clip: 'Idle', exact: false },
    { poi: 'campfire_s',  lx: 0.7,  lz: 2.5,  faceCenter: true, label: 'Lagerfeuer (Süd)',   clip: 'Idle', exact: false },
    { poi: 'campfire_e',  lx: 2.5,  lz: -0.5, faceCenter: true, label: 'Lagerfeuer (Ost)',   clip: 'Idle', exact: false },
    { poi: 'woodpile_sq', lx: -4.1, lz: -3.2, faceCenter: false, lrot: -2.0, label: 'Holzplatz am Feuer', clip: 'Work', exact: true },
  ],
  town_well: [
    { poi: 'well', lx: 0.0, lz: -2.0, faceCenter: true, label: 'Dorfbrunnen', clip: 'Work', exact: true },
  ],
  town_notice_board: [
    { poi: 'notice_board', lx: 0.0, lz: 1.35, faceCenter: true, label: 'Schwarzes Brett', clip: 'Idle', exact: true },
  ],
  town_waypoint: [
    { poi: 'waypoint', lx: 1.6, lz: 1.2, faceCenter: true, label: 'Runen-Station', clip: 'Idle', exact: true },
  ],
  town_stall: [
    { poi: 'market_stall',  lx: -1.8, lz: 1.35, faceCenter: true, label: 'Marktstand',    clip: 'Work', exact: true },
    { poi: 'market_crates', lx: -2.3, lz: -1.3, faceCenter: true, label: 'Vorratskisten', clip: 'Work', exact: true },
    { poi: 'market_cart',   lx: 2.4,  lz: 1.4,  faceCenter: true, label: 'Handelskarren', clip: 'Work', exact: true },
  ],
  town_healer: [
    { poi: 'healer_hut',    lx: -0.6, lz: 3.4, faceCenter: true, label: 'Heiler-Altar',              clip: 'Work', exact: true },
    { poi: 'healer_herbs',  lx: -2.4, lz: 2.8, faceCenter: true, label: 'Kräutertisch an der Hütte', clip: 'Work', exact: true },
    { poi: 'herb_garden_e', lx: -3.6, lz: 1.9, faceCenter: true, label: 'Kräuterbeet an der Heilerin', clip: 'Work', exact: true },
  ],
  town_house_1: [
    { poi: 'rest_house_nw', lx: 0.0, lz: 3.8, faceCenter: false, lrot: 0, label: 'Wohnhaus an der Wohngasse', clip: 'Idle', exact: true },
  ],
  town_house_2: [
    { poi: 'rest_house_se', lx: 0.0, lz: 3.8, faceCenter: false, lrot: 0, label: 'Wohnhaus am Brunnen', clip: 'Idle', exact: true },
  ],
};

export class PoiRegistry {
  constructor() {
    /** @type {Map<string, string>} poiId -> npcId */
    this._reservations = new Map();
    /** @type {Map<string, string>} npcId -> poiId */
    this._byNpc = new Map();
    this._debugGroup = null;
    this._debugVisible = false;
  }

  /**
   * Synchronize all dynamic workstations in `TOWN_POIS` from live Settlement & TownStructure positions,
   * snapping each socket gently to a walkable nav cell if a prop overlaps it.
   */
  syncAll(TOWN_POIS) {
    if (!TOWN_POIS) return;
    const nav = G.nav;
    const applySocket = (bx, bz, brot, sock) => {
      const w = localToWorld(bx, bz, brot, sock.lx, sock.lz, sock.lrot || 0);
      let wx = w.x;
      let wz = w.z;
      if (nav && typeof nav.isWalkable === 'function' && !nav.isWalkable(wx, wz, 0.34)) {
        const snap = nav.nearestWalkable?.(wx, wz, 0.36, 2.6);
        if (snap) { wx = snap.x; wz = snap.z; }
      }
      const rot = sock.faceCenter ? faceAngle(wx, wz, bx, bz) : w.rot;
      const existing = TOWN_POIS[sock.poi] || {};
      TOWN_POIS[sock.poi] = {
        ...existing,
        x: +wx.toFixed(2),
        z: +wz.toFixed(2),
        rot: +rot.toFixed(3),
        exact: sock.exact !== false,
        label: sock.label || existing.label || sock.poi,
        clip: sock.clip || existing.clip || 'Work',
      };
    };

    // 1. Live Settlement Buildings (including moved/rotated plots)
    const sm = G.settlement;
    if (sm && Array.isArray(sm.constructor?.BUILDING_DEFS || sm.buildingDefs || G._buildingDefs)) {
      // handled below via getBuildingPos
    }
    if (sm?.plots) {
      for (const [bId, rec] of sm.plots.entries()) {
        const sockets = BUILDING_SOCKETS[bId];
        if (!sockets) continue;
        const pos = sm.getBuildingPos ? sm.getBuildingPos(bId) : null;
        const bx = pos?.x ?? rec.group?.position?.x ?? rec.def?.x;
        const bz = pos?.z ?? rec.group?.position?.z ?? rec.def?.z;
        const brot = pos?.rot ?? rec.group?.rotation?.y ?? rec.def?.rot ?? 0;
        if (!Number.isFinite(bx) || !Number.isFinite(bz)) continue;
        for (const sock of sockets) applySocket(bx, bz, brot, sock);
      }
    }

    // 2. Live Movable Town Structures (campfire, well, stall, healer, notice board, houses)
    const ts = G.townStructures;
    if (ts?.instances) {
      for (const [sId, inst] of ts.instances.entries()) {
        const sockets = STRUCTURE_SOCKETS[sId];
        if (!sockets) continue;
        const bx = inst.group?.position?.x ?? inst.def?.x;
        const bz = inst.group?.position?.z ?? inst.def?.z;
        const brot = inst.group?.rotation?.y ?? inst.def?.rot ?? 0;
        if (!Number.isFinite(bx) || !Number.isFinite(bz)) continue;
        for (const sock of sockets) applySocket(bx, bz, brot, sock);
      }
    }

    if (this._debugVisible) this.refreshDebugMarkers(TOWN_POIS);
  }

  /** Reserve a POI socket for an NPC (releases any previous reservation by that NPC). */
  reserve(poiId, npcId) {
    if (!poiId || !npcId) return;
    const prev = this._byNpc.get(npcId);
    if (prev && prev !== poiId && this._reservations.get(prev) === npcId) {
      this._reservations.delete(prev);
    }
    this._reservations.set(poiId, npcId);
    this._byNpc.set(npcId, poiId);
  }

  /** Release any socket reserved by this NPC. */
  release(npcId) {
    if (!npcId) return;
    const prev = this._byNpc.get(npcId);
    if (prev && this._reservations.get(prev) === npcId) {
      this._reservations.delete(prev);
    }
    this._byNpc.delete(npcId);
  }

  /** Clear all reservations (e.g. on area exit). */
  clearAll() {
    this._reservations.clear();
    this._byNpc.clear();
    this._clearDebugMarkers();
  }

  /** True if the POI is unreserved or already reserved by `npcId`. */
  isFree(poiId, npcId) {
    const owner = this._reservations.get(poiId);
    return !owner || owner === npcId;
  }

  /** Who currently holds this POI socket? */
  ownerOf(poiId) {
    return this._reservations.get(poiId) || null;
  }

  /** Pick the first unreserved POI from a candidate list (falls back to first candidate). */
  pickBestFree(poiIds, npcId) {
    if (!Array.isArray(poiIds) || !poiIds.length) return null;
    for (const id of poiIds) {
      if (this.isFree(id, npcId)) return id;
    }
    return poiIds[0];
  }

  // ------------------------------------------------------------------ 3D Debug Socket Visualizer
  toggleDebugMarkers(TOWN_POIS) {
    this._debugVisible = !this._debugVisible;
    if (this._debugVisible) this.refreshDebugMarkers(TOWN_POIS);
    else this._clearDebugMarkers();
    return this._debugVisible;
  }

  _clearDebugMarkers() {
    if (this._debugGroup) {
      this._debugGroup.parent?.remove(this._debugGroup);
      this._debugGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      this._debugGroup = null;
    }
  }

  refreshDebugMarkers(TOWN_POIS) {
    this._clearDebugMarkers();
    if (!G.scene || !TOWN_POIS) return;
    const grp = new THREE.Group();
    grp.name = 'PoiRegistryDebugMarkers';
    const ringGeo = new THREE.RingGeometry(0.32, 0.44, 24);
    ringGeo.rotateX(-PI / 2);
    const arrowGeo = new THREE.ConeGeometry(0.14, 0.42, 6);
    arrowGeo.rotateX(PI / 2);

    for (const [id, p] of Object.entries(TOWN_POIS)) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      const busy = !!this._reservations.get(id);
      const col = busy ? 0xff9a3a : 0x55e6a5;
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      const y = groundY(p.x, p.z) + 0.08;
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(p.x, y, p.z);
      grp.add(ring);

      const arrow = new THREE.Mesh(arrowGeo, mat);
      arrow.position.set(p.x + Math.sin(p.rot || 0) * 0.55, y + 0.14, p.z + Math.cos(p.rot || 0) * 0.55);
      arrow.rotation.y = p.rot || 0;
      grp.add(arrow);
    }
    G.scene.add(grp);
    this._debugGroup = grp;
  }
}

export const poiRegistry = new PoiRegistry();
