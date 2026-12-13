// Building Workshop 3D Studio Controller
// Interactive 3D design studio for assembling modular architectural blueprints.
// Runs in its own dedicated Three.js WebGL scene and renderer with Smart Magnetic Snapping,
// Drag & Drop placement, surface elevation stacking, and full PBR asset loading.
import * as THREE from 'three';
import { G, setState } from '../core/G.js';
import {
  PART_REGISTRY,
  resolveComponentEffectivePart,
  resolveComponentStyleConfig,
  preloadArchitecturalTextures,
  isRoofCovering,
} from '../worldsys/buildingBlueprints.js';
import { loadKit, kit, preloadKits } from '../worldsys/common.js';
import {
  createEmptyBlueprint,
  calculateBlueprintBounds,
  calculateBlueprintStats,
  MAX_WORKSHOP_RADIUS,
  MAX_COMPONENT_COUNT,
  DEFAULT_FLOORS,
  getFloorElevation,
  getFloorHeight,
  getFloorAtElevation,
} from './blueprintSchema.js';
import { buildingLibrary } from './buildingLibrary.js';
import { calculateMagneticSnap } from './magneticSnap.js';
import { thumbnailService } from './thumbnailRenderer.js';
import { buildComponentNode } from './buildingAssembly.js';
import { lampLights } from './lamps.js';
import { groundTexture, skyTexture } from './studioStage.js';
import { WallLayerManager } from './wallLayers.js';

const safeRaf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(cb, 16);
const safeCaf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : (id) => clearTimeout(id);

const _up = new THREE.Vector3(0, 1, 0);
const _box = new THREE.Box3();
const emit = (name, data) => G.events?.emit?.(name, data);
const say = (text) => emit('workshop:toast', text);
const newId = () => `comp_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
const floorName = (i) => (i === 0 ? 'Erdgeschoss' : `${i}. Obergeschoss`);
function cloneComponent(c, { x = 0, y = 0, z = 0 } = {}) {
  const n = JSON.parse(JSON.stringify(c));
  n.id = newId();
  n.position = { x: Number((c.position.x + x).toFixed(2)), y: Number((c.position.y + y).toFixed(2)), z: Number((c.position.z + z).toFixed(2)) };
  return n;
}

export class BuildingWorkshopManager {
  constructor() {
    this.active = false;
    this.canvas = null;
    this.renderer = null;

    this.currentBlueprint = null;
    this.selectedComponentId = null;   // zuletzt angeklicktes Teil der Auswahl
    this.selection = new Set();

    // Floor management & Height Configuration
    this.activeFloorIndex = 0;
    this.floorCutawayMode = false;
    this.floorView = 'all';
    this.floorRingsVisible = true;
    this.pendingAutoMorph = null;

    // Snapping configuration
    this.gridSnap = 0.5;          // 0.25, 0.5, 1.0, 0 = off
    this.magneticSnap = true;     // Smart magnetic snap enabled
    this.enableStacking = true;   // Auto-stack on surfaces (tables, floors, walls)
    this.rotSnap = Math.PI / 12;  // 15° steps

    // Dedicated Three.js Studio Scene & Camera
    this.studioScene = new THREE.Scene();
    this.studioScene.background = new THREE.Color(0x1a130d);
    this._loadPrefs();

    this.studioCamera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 250);
    this.camTarget = new THREE.Vector3(0, 1.2, 0);
    this.camDistance = 9.0;
    this.camAzimuth = Math.PI * 0.25;  // 45 degrees
    this.camElevation = 0.52;          // ~30 degrees above ground

    // Scene Groups
    this.componentsGroup = new THREE.Group();
    this.componentsGroup.name = 'workshop_components';
    this.studioScene.add(this.componentsGroup);

    this.componentNodes = new Map(); // id -> THREE.Object3D

    // Studio Environment: Dais, Grid & 3-Point Lighting
    this._setupPedestal();
    this._setupLights();
    this._setupSelectionHelper();
    this._setupSnapIndicator();
    this._setupFloorIndicator();
    this._setupEntryIndicator();

    // Interaction & Drag State
    this.raycaster = new THREE.Raycaster();
    this.mouseNorm = new THREE.Vector2();
    this._isOrbiting = false;
    this._isPanning = false;
    this._isDraggingComponent = false;
    this._dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._dragOffset = new THREE.Vector3();
    this._dragStartPos = new THREE.Vector3();
    this._lastPointerX = 0;
    this._lastPointerY = 0;

    // Drag & Drop & Click-Placement preview ghost
    this.placementAssetId = null;
    this.placementGhost = null;
    this.placementRotation = 0;

    // Dual Actionbars (10 slots each, switched with Alt)
    this.activeBarIndex = 0; // 0 = Bar 1, 1 = Bar 2
    this.actionbars = {
      bar1: [
        'part_village_wall_plaster',
        'part_village_wall_woodgrid',
        'part_village_wood_corner',
        'part_village_corner_interior',
        'part_village_wall_door_flat',
        'part_village_doorframe_wood_flat',
        'part_village_door_4_flat',
        'part_village_wall_win_round',
        'part_village_win_thin_round',
        'part_village_roof_round_4x4',
      ],
      bar2: [
        'part_village_floor_wood',
        'part_village_roof_gable_2x4',
        'part_village_roof_dormer',
        'part_village_stairs_exterior',
        'part_village_stairs_rails',
        'part_village_prop_chimney',
        'part_prop_table_large',
        'part_prop_chair',
        'part_prop_wall_lantern',
        'part_village_shutters_thin_open',
      ],
    };
    this._loadActionbars();

    // History stack (undo/redo)
    this.history = [];
    this.historyIndex = -1;

    // Lifecycle handles
    this._rafId = null;
    this._openedFromTitle = false;
    this._wasBuildModeActive = false;
    this._prevState = null;

    this._boundOnPointerDown = this._onPointerDown.bind(this);
    this._boundOnPointerMove = this._onPointerMove.bind(this);
    this._boundOnPointerUp = this._onPointerUp.bind(this);
    this._boundOnWheel = this._onWheel.bind(this);
    this._boundOnKeyDown = this._onKeyDown.bind(this);
    this._boundOnContextMenu = (e) => e.preventDefault();
    this._boundOnResize = this.onResize.bind(this);
  }

  init() {
    // Die Bauteile lädt erst das Öffnen: wer nur spielt, soll nicht auf über zweihundert Modelle warten.
  }

  /**
   * Preloads all unique 3D GLTF assets in PART_REGISTRY so they are cached in memory.
   */
  async preloadAllWorkshopParts() {
    if (this._partsLoaded) return;
    this._partsLoaded = true;
    const paths = [...new Set(PART_REGISTRY.map((p) => p.path || p.glb).filter(Boolean))];
    try {
      // Häppchenweise, damit das offene Studio flüssig bleibt; jedes gesetzte Bauteil lädt ohnehin sofort selbst.
      for (let i = 0; i < paths.length; i += 6) {
        await preloadKits(paths.slice(i, i + 6));
        await new Promise((r) => setTimeout(r, 30));
      }
    } catch (e) {
      console.warn('[workshop] preload parts notice:', e);
    }
  }

  // ---------------------------------------------------------------------------
  // QUICK-ACCESS ACTIONBAR (10 Slots x 2 Decks, switched with Alt)
  // ---------------------------------------------------------------------------
  _loadActionbars() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('emberwild_workshop_actionbars');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.bar1) && Array.isArray(parsed.bar2)) {
            this.actionbars.bar1 = parsed.bar1;
            this.actionbars.bar2 = parsed.bar2;
          }
        }
      }
    } catch (e) {}
  }

  _saveActionbars() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('emberwild_workshop_actionbars', JSON.stringify(this.actionbars));
      }
    } catch (e) {}
  }

  toggleActionbar() {
    this.activeBarIndex = this.activeBarIndex === 0 ? 1 : 0;
    emit('workshop:actionbarChanged', { activeBarIndex: this.activeBarIndex });
  }

  setActionbarSlot(barIndex, slotIndex, assetId) {
    const key = barIndex === 0 ? 'bar1' : 'bar2';
    if (!this.actionbars[key]) return;
    this.actionbars[key][slotIndex] = assetId;
    this._saveActionbars();
    emit('workshop:actionbarChanged', { activeBarIndex: this.activeBarIndex });
  }

  clearActionbarSlot(barIndex, slotIndex) {
    this.setActionbarSlot(barIndex, slotIndex, null);
  }

  addPartToNextEmptyActionbarSlot(assetId, barIndex = null) {
    const idx = barIndex !== null ? barIndex : this.activeBarIndex;
    const key = idx === 0 ? 'bar1' : 'bar2';
    const slots = this.actionbars[key];
    if (!slots) return -1;
    let targetSlot = slots.findIndex((s) => !s);
    if (targetSlot === -1) {
      targetSlot = 9; // overwrite 10th slot if full
    }
    this.setActionbarSlot(idx, targetSlot, assetId);
    return targetSlot;
  }

  triggerActionbarSlot(slotIndex) {
    const key = this.activeBarIndex === 0 ? 'bar1' : 'bar2';
    const assetId = this.actionbars[key]?.[slotIndex];
    if (!assetId) return;

    if (this.placementAssetId === assetId) {
      this.endPlacementMode();
    } else {
      this.startPlacementMode(assetId);
    }
    G.audio?.play?.('ui_click');
  }

  createNewBlueprint() {
    const doc = createEmptyBlueprint({
      name: 'Neuer Bauplan',
      category: 'housing',
      authorName: (G.character?.name) || 'Wanderer',
    });
    this._adopt(doc);
    this.markSaved();
    G.audio?.play?.('ui_open');
  }

  /** Einen Bauplan auf die Tafel legen: gearbeitet wird immer an einer Kopie. */
  _adopt(doc) {
    this.endPlacementMode();
    this.currentBlueprint = JSON.parse(JSON.stringify(doc));
    this.selection.clear();
    this.selectedComponentId = null;
    this.history = [];
    this.historyIndex = -1;
    this.activeFloorIndex = 0;
    this.floorView = 'all';
    this.floorCutawayMode = false;
    this.getFloors();
    this.getEntryConfig();
    this.pushHistoryState();
    this.markSaved();
    this._rebuildPedestal(this.getPlotRadius());
    this._updateFloorIndicator();
    this._autoFramePending = true;
    this.rebuildAllComponents();
    this.camAzimuth = Math.PI * 0.2;
    this.camElevation = 0.42;
    this.frameWholeBuilding();
    const paths = [...new Set((this.currentBlueprint.blueprint.components || []).map((c) => this._assetPath(c)).filter(Boolean))];
    if (paths.length) preloadKits(paths).catch(() => {});
    emit('workshop:blueprintLoaded', { blueprint: this.currentBlueprint });
  }

  // ---------------------------------------------------------------------------
  // ENVIRONMENT SETUP
  // ---------------------------------------------------------------------------
  _setupPedestal(radius = 12) {
    this.pedestalGroup = new THREE.Group();
    this.pedestalGroup.name = 'pedestal_group';
    this.studioScene.add(this.pedestalGroup);
    this._rebuildPedestal(radius);
  }

  /** Der Bauplatz: eine runde Zeichentafel aus Pergament mit Metermaß, oder eine Wiese zum Beurteilen der Wirkung. */
  _rebuildPedestal(radius = 12) {
    if (!this.pedestalGroup) return;
    for (const child of [...this.pedestalGroup.children]) {
      child.geometry?.dispose();
      for (const m of [].concat(child.material || [])) { m.map?.dispose(); m.dispose(); }
      this.pedestalGroup.remove(child);
    }
    const r = Math.max(4, Number(radius) || 12);
    const map = typeof document === 'undefined' ? null : groundTexture(r, this.ground);
    if (map && this.renderer) map.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const top = new THREE.Mesh(new THREE.CircleGeometry(r, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : 0xb99f74, roughness: 0.95, metalness: 0 }));
    top.receiveShadow = true;
    const side = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.02, r + 0.35, 0.5, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a2616, roughness: 0.7 }));
    side.position.y = -0.26;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.07, 12, 128).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb07a3c, metalness: 0.75, roughness: 0.32 }));
    rim.receiveShadow = true;
    this.pedestalGroup.add(top, side, rim);
    this._fitShadow(r);
  }

  setGround(kind) {
    this.ground = kind === 'wiese' ? 'wiese' : 'plan';
    this._savePrefs();
    this._rebuildPedestal(this.getPlotRadius());
    emit('workshop:viewChanged');
  }

  /** Schattenkarte nur so groß wie der Bauplatz, damit die Schatten scharf bleiben. */
  _fitShadow(r) {
    const key = this.keyLight;
    if (!key) return;
    const c = key.shadow.camera, s = r + 3;
    c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 90;
    c.updateProjectionMatrix();
  }

  getPlotRadius() {
    return this.currentBlueprint?.blueprint?.plotRadius || 12.0;
  }

  setPlotRadius(radius, commit = true) {
    if (!this.currentBlueprint) return;
    const clamped = Math.max(4, Math.min(MAX_WORKSHOP_RADIUS, Number(radius) || 12));
    if (!this.currentBlueprint.blueprint) this.currentBlueprint.blueprint = {};
    this.currentBlueprint.blueprint.plotRadius = clamped;
    this._rebuildPedestal(clamped);
    this._updateFloorIndicator();
    this._updateEntryIndicator();
    if (commit) this.pushHistoryState();
    emit('workshop:plotRadiusChanged', clamped);
  }

  getFloorRingsVisible() {
    return this.floorRingsVisible !== false;
  }

  setFloorRingsVisible(vis) {
    this.floorRingsVisible = !!vis;
    this._savePrefs();
    this._updateFloorIndicator();
    emit('workshop:floorRingsChanged', this.floorRingsVisible);
  }

  toggleFloorRingsVisible() {
    this.setFloorRingsVisible(!this.getFloorRingsVisible());
    return this.floorRingsVisible;
  }

  _setupLights() {
    this.lightsGroup = new THREE.Group();
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x8c6b45, 1);
    const key = this.keyLight = new THREE.DirectionalLight(0xffffff, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.035;
    this.fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
    this.fillLight.position.set(-14, 9, -12);
    this.lampGroup = new THREE.Group();
    this.lightsGroup.add(this.hemiLight, key, key.target, this.fillLight, this.lampGroup);
    this.studioScene.add(this.lightsGroup);
    this.setDaylight(this.daylight, false);
  }

  /** Tag oder Abend. Abends brennen die Laternen und Feuer des Entwurfs. */
  setDaylight(mode, save = true) {
    const eve = mode === 'abend';
    this.daylight = eve ? 'abend' : 'tag';
    this.hemiLight.color.setHex(eve ? 0x8fa3d6 : 0xfff6e6);
    this.hemiLight.groundColor.setHex(eve ? 0x40304a : 0x9a7a52);
    this.hemiLight.intensity = eve ? 0.75 : 1.35;
    this.keyLight.color.setHex(eve ? 0xff9a5c : 0xfff0d4);
    this.keyLight.intensity = eve ? 1.0 : 2.9;
    this.keyLight.position.set(...(eve ? [-20, 9, 15] : [15, 25, 18]));
    this.fillLight.color.setHex(eve ? 0x6f86d8 : 0xbfd2ff);
    this.fillLight.intensity = eve ? 0.5 : 0.75;
    if (typeof document !== 'undefined') {
      this.studioScene.background?.dispose?.();
      this.studioScene.background = skyTexture(eve);
    }
    if (save) this._savePrefs();
    this._updateLamps();
    emit('workshop:viewChanged');
  }

  _updateLamps() {
    if (!this.lampGroup) return;
    this.lampGroup.clear();
    if (this.daylight !== 'abend') return;
    for (const s of lampLights(this.currentBlueprint?.blueprint?.components, { max: 12, spacing: 3.5 })) {
      const l = new THREE.PointLight(s.color, s.intensity * 2, s.distance * 1.2, s.decay);
      l.position.set(s.x, s.y, s.z);
      this.lampGroup.add(l);
    }
  }

  _loadPrefs() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem('ew_studio_view') || '{}'); } catch (e) { /* Vorgaben genügen */ }
    this.daylight = p.daylight === 'abend' ? 'abend' : 'tag';
    this.ground = p.ground === 'wiese' ? 'wiese' : 'plan';
    this.floorRingsVisible = p.guides !== false;
    if (typeof p.gridSnap === 'number') this.gridSnap = p.gridSnap;
    if (typeof p.magneticSnap === 'boolean') this.magneticSnap = p.magneticSnap;
  }

  _savePrefs() {
    try { localStorage.setItem('ew_studio_view', JSON.stringify({ daylight: this.daylight, ground: this.ground, guides: this.floorRingsVisible, gridSnap: this.gridSnap, magneticSnap: this.magneticSnap })); } catch (e) { /* nur für diese Sitzung */ }
  }

  setGridSnap(step) {
    this.gridSnap = Math.max(0, Number(step) || 0);
    this._savePrefs();
    emit('workshop:snapToggled', { gridSnap: this.gridSnap, magneticSnap: this.magneticSnap });
  }

  _setupSelectionHelper() {
    this.selectionBoxHelper = new THREE.Box3Helper(new THREE.Box3(), 0xf5cd70);
    this.selectionBoxHelper.visible = false;
    this.selectionBoxHelper.material.depthTest = false;
    this.selectionBoxHelper.material.transparent = true;
    this.selectionBoxHelper.material.opacity = 0.85;
    this.studioScene.add(this.selectionBoxHelper);
  }

  _setupSnapIndicator() {
    const geo = new THREE.RingGeometry(0.18, 0.26, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc46b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    this.snapIndicator = new THREE.Mesh(geo, mat);
    this.snapIndicator.visible = false;
    this.studioScene.add(this.snapIndicator);
  }

  _setupFloorIndicator() {
    this.floorIndicatorGroup = new THREE.Group();
    this.floorIndicatorGroup.name = 'floor_indicator_group';
    this.floorIndicatorGroup.position.set(0, 0, 0);
    this.floorIndicatorGroup.visible = false;
    this.studioScene.add(this.floorIndicatorGroup);
  }

  /** Hilfslinien der gewählten Etage: Bodenebene mit Raster, Boden- und Deckenring. */
  _updateFloorIndicator() {
    const g = this.floorIndicatorGroup;
    if (!g) return;
    for (const c of [...g.children]) { c.geometry?.dispose(); c.material?.dispose(); g.remove(c); }
    g.visible = this.active && this.getFloorRingsVisible();
    if (!g.visible) return;
    const r = this.getPlotRadius(), y = this.getActiveFloorElevation(), top = y + this.getActiveFloorHeight();
    const ring = (at, color, opacity, w) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false }));
      m.position.y = at;
      g.add(m);
    };
    ring(y + 0.02, 0xffb45a, 0.85, 0.12);
    ring(top, 0xffb45a, 0.45, 0.07);
    if (this.activeFloorIndex > 0) {
      const grid = new THREE.GridHelper(Math.floor(r * 0.7) * 2, Math.floor(r * 0.7) * 2, 0xffc98a, 0xffc98a);
      grid.position.y = y + 0.015;
      Object.assign(grid.material, { transparent: true, opacity: 0.16, depthWrite: false });
      g.add(grid);
    }
    const pts = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), new THREE.Vector3(Math.sin(a) * r, top, Math.cos(a) * r));
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.4 })));
  }

  // ---------------------------------------------------------------------------
  // ENTRY DIRECTION & DE/SPAWN WAYPOINTS
  // ---------------------------------------------------------------------------
  _setupEntryIndicator() {
    this.entryIndicatorGroup = new THREE.Group();
    this.entryIndicatorGroup.name = 'entry_indicator_group';
    this.studioScene.add(this.entryIndicatorGroup);
  }

  getEntryConfig() {
    if (!this.currentBlueprint?.blueprint) {
      return {
        direction: 0,
        point: { x: 0, y: 0, z: 3.5 },
        spawnPoint: { x: 0, y: 0, z: 5.5 },
        visible: true,
      };
    }
    if (!this.currentBlueprint.blueprint.entry) {
      this.currentBlueprint.blueprint.entry = {
        direction: 0,
        point: { x: 0, y: 0, z: 3.5 },
        spawnPoint: { x: 0, y: 0, z: 5.5 },
        visible: true,
      };
    }
    return this.currentBlueprint.blueprint.entry;
  }

  setEntryConfig(cfg = {}, commit = true) {
    if (!this.currentBlueprint?.blueprint) return;
    this.currentBlueprint.blueprint.entry = { ...this.getEntryConfig(), ...cfg };
    this._updateEntryIndicator();
    if (commit) this.pushHistoryState();
    emit('workshop:entryChanged', this.currentBlueprint.blueprint.entry);
  }

  setEntryDirection(angleRad, commit = true) {
    this.setEntryConfig({ direction: Number(angleRad) || 0 }, commit);
  }

  setEntryPoint(x, z) {
    this.setEntryConfig({ point: { x: Number(x) || 0, y: 0, z: Number(z) || 0 } });
  }

  setSpawnPoint(x, z) {
    this.setEntryConfig({ spawnPoint: { x: Number(x) || 0, y: 0, z: Number(z) || 0 } });
  }

  toggleEntryVisible() {
    const cur = this.getEntryConfig();
    this.setEntryConfig({ visible: !cur.visible });
  }

  autoDetectEntryFromDoors() {
    if (!this.currentBlueprint?.blueprint) return false;
    const comps = this.currentBlueprint.blueprint.components || [];
    // Das tiefste Tor gewinnt, bei gleicher Höhe eine Wand mit Durchgang vor einem losen Türblatt, dann das vorderste.
    let bestDoor = null, bestKey = Infinity;
    for (const c of comps) {
      const part = PART_REGISTRY.find((p) => p.id === c.assetId);
      if (!/door|_arch$/.test(`${part?.family || ''} ${part?.id || ''}`)) continue;
      const key = (c.position?.y || 0) * 100 + (part.category === 'wall' ? 0 : 10) - (c.position?.z || 0) * 0.01;
      if (key < bestKey) { bestKey = key; bestDoor = c; }
    }
    if (!bestDoor) return false;

    const rotY = bestDoor.rotation?.y || 0;
    const dx = bestDoor.position?.x || 0;
    const dz = bestDoor.position?.z || 0;

    // Door forward vector pointing outside
    const forwardX = Math.sin(rotY);
    const forwardZ = Math.cos(rotY);

    this.setEntryConfig({
      direction: rotY,
      point: {
        x: Number((dx + forwardX * 0.4).toFixed(2)),
        y: 0,
        z: Number((dz + forwardZ * 0.4).toFixed(2)),
      },
      spawnPoint: {
        x: Number((dx + forwardX * 2.6).toFixed(2)),
        y: 0,
        z: Number((dz + forwardZ * 2.6).toFixed(2)),
      },
      visible: true,
    });
    return true;
  }

  /** Eingang auf dem Plan: Pfeil an der Tür; beim Bearbeiten dazu Schwelle, Ankunftspunkt und der Weg dazwischen. */
  _updateEntryIndicator() {
    const g = this.entryIndicatorGroup;
    if (!g) return;
    for (const c of [...g.children]) { c.geometry?.dispose(); c.material?.dispose(); g.remove(c); }
    const entry = this.getEntryConfig();
    g.visible = this.active && (this.entryEditing || entry.visible !== false);
    if (!g.visible) return;
    const dir = entry.direction || 0, ep = entry.point || { x: 0, z: 3.5 }, sp = entry.spawnPoint || { x: 0, z: 5.5 };
    const flat = (geo, color, opacity, x, z, ry = 0) => {
      const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false }));
      m.position.set(x, 0.03, z);
      m.rotation.y = ry;
      g.add(m);
      return m;
    };
    const s = new THREE.Shape();
    for (const [i, [x, y]] of [[0, 0.5], [0.42, -0.05], [0.16, -0.05], [0.16, -0.5], [-0.16, -0.5], [-0.16, -0.05], [-0.42, -0.05]].entries()) s[i ? 'lineTo' : 'moveTo'](x, y);
    // Der Pfeil zeigt ins Haus, also entgegen der Blickrichtung der Tür.
    flat(new THREE.ShapeGeometry(s), 0xb4481c, 0.95, ep.x + Math.sin(dir) * 0.9, ep.z + Math.cos(dir) * 0.9, dir);
    if (!this.entryEditing) return;
    flat(new THREE.PlaneGeometry(1.2, 0.18), 0xb4481c, 0.95, ep.x, ep.z, dir);
    flat(new THREE.RingGeometry(0.4, 0.52, 40), 0x3f7a3a, 1, sp.x, sp.z);
    flat(new THREE.CircleGeometry(0.16, 24), 0x3f7a3a, 1, sp.x, sp.z);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sp.x, 0.03, sp.z), new THREE.Vector3(ep.x, 0.03, ep.z)]), new THREE.LineDashedMaterial({ color: 0x3f7a3a, dashSize: 0.25, gapSize: 0.15 }));
    line.computeLineDistances();
    g.add(line);
  }

  setEntryEditing(on) {
    if (this.entryEditing === !!on) return;
    this.entryEditing = !!on;
    if (!on) this.pickGround(null);
    this._updateEntryIndicator();
  }

  /** Der nächste Klick auf den Plan liefert einen Punkt statt ein Bauteil zu wählen. */
  pickGround(cb) {
    this._groundPick = cb || null;
    if (this.canvas) this.canvas.style.cursor = cb ? 'crosshair' : '';
    emit('workshop:pickChanged', !!cb);
  }

  // ---------------------------------------------------------------------------
  // FLOOR MANAGEMENT (Etagen, Höhen & Cutaway)
  // ---------------------------------------------------------------------------
  getFloors() {
    if (!this.currentBlueprint?.blueprint?.floors) {
      if (this.currentBlueprint?.blueprint) {
        this.currentBlueprint.blueprint.floors = JSON.parse(JSON.stringify(DEFAULT_FLOORS));
      } else {
        return DEFAULT_FLOORS;
      }
    }
    return this.currentBlueprint.blueprint.floors;
  }

  getActiveFloor() {
    const floors = this.getFloors();
    return floors[this.activeFloorIndex] || floors[0];
  }

  getActiveFloorElevation() {
    return getFloorElevation(this.getFloors(), this.activeFloorIndex);
  }

  getActiveFloorHeight() {
    return getFloorHeight(this.getFloors(), this.activeFloorIndex);
  }

  setActiveFloor(index) {
    const floors = this.getFloors();
    this.activeFloorIndex = Math.max(0, Math.min(floors.length - 1, index));
    this._updateFloorIndicator();
    this._applyFloorCutaway();
    G.audio?.play?.('ui_click');
    if (G.events) {
      G.events.emit('workshop:floorChanged', {
        floorIndex: this.activeFloorIndex,
        floor: this.getActiveFloor(),
        elevation: this.getActiveFloorElevation(),
      });
    }
  }

  setFloorHeight(floorIndex, newHeight, commit = true) {
    const floors = this.getFloors();
    if (!floors[floorIndex]) return;
    const oldHeight = Number(floors[floorIndex].height || 3.0);
    const clamped = Math.max(1.5, Math.min(6.0, Math.round(newHeight * 10) / 10));
    const deltaH = Number((clamped - oldHeight).toFixed(3));
    const floorBaseY = getFloorElevation(floors, floorIndex);
    const oldCeilingY = floorBaseY + oldHeight;
    const oldHalfWallTopY = floorBaseY + oldHeight * 0.5;
    floors[floorIndex].height = clamped;

    // Wände und Treppen dieser Etage wachsen mit, alles darüber (Etagen, Dächer) rückt nach.
    if (Math.abs(deltaH) > 0.001) {
      for (const comp of this.currentBlueprint?.blueprint?.components || []) {
        const part = PART_REGISTRY.find((p) => p.id === comp.assetId);
        const y = Number(comp.position?.y || 0);
        const move = (dy) => { comp.position.y = Number(Math.max(0, y + dy).toFixed(2)); };
        if (Math.abs(y - floorBaseY) < 0.25) {
          if (part?.category === 'wall' || part?.category === 'stairs' || part?.id?.includes('doorframe')) {
            comp.scale = comp.scale || { x: 1, y: 1, z: 1 };
            comp.scale.y = Number(((clamped / 3.0) * (part?.isHalfWall || comp.isHalfWall ? 0.5 : 1.0)).toFixed(3));
          }
        } else if (y >= oldCeilingY - 0.2) move(deltaH);
        else if (part?.category === 'roof' && Math.abs(y - oldHalfWallTopY) < 0.2) move(deltaH * 0.5);
        this._placeNode(comp);
      }
    }

    if (commit) this.pushHistoryState();
    this._updateFloorIndicator();
    this._applyFloorCutaway();
    this.updateSelectionBox();
    this._emitFloor();
  }

  _emitFloor() {
    emit('workshop:floorChanged', { floorIndex: this.activeFloorIndex, floor: this.getActiveFloor(), elevation: this.getActiveFloorElevation() });
  }

  /** Lage, Drehung und Größe eines Bauteils auf sein Modell übertragen. */
  _placeNode(c) {
    const n = this.componentNodes.get(c.id);
    if (!n) return;
    n.position.set(c.position.x, c.position.y, c.position.z);
    n.rotation.set(c.rotation?.x || 0, c.rotation?.y || 0, c.rotation?.z || 0);
    n.scale.set(c.scale?.x || 1, c.scale?.y || 1, c.scale?.z || 1);
  }

  /** Bauteile, die auf einer Etage stehen. */
  componentsOnFloor(index) {
    const floors = this.getFloors();
    return (this.currentBlueprint?.blueprint?.components || []).filter((c) => getFloorAtElevation(floors, c.position?.y || 0) === index);
  }

  renameFloor(index, name) {
    const f = this.getFloors()[index];
    if (!f || !name.trim()) return;
    f.name = name.trim().slice(0, 32);
    this.pushHistoryState();
    this._emitFloor();
  }

  /** Alles dieser Etage eine Etage höher noch einmal aufbauen. */
  copyFloorUp(index = this.activeFloorIndex) {
    const floors = this.getFloors();
    const src = this.componentsOnFloor(index).filter((c) => !isRoofCovering(PART_REGISTRY.find((p) => p.id === c.assetId)));
    if (!src.length) return 0;
    if (index + 1 >= floors.length) floors.push({ id: `floor_${floors.length}`, name: floorName(floors.length), height: floors[index].height });
    floors[index + 1].height = floors[index].height;
    const dy = floors[index].height;
    const fresh = src.map((c) => cloneComponent(c, { y: dy }));
    this.currentBlueprint.blueprint.components.push(...fresh);
    for (const c of fresh) this._spawnComponentMesh(c);
    this.activeFloorIndex = index + 1;
    this.pushHistoryState();
    this._updateFloorIndicator();
    this._applyFloorCutaway();
    this._emitFloor();
    return fresh.length;
  }

  clearFloor(index = this.activeFloorIndex) {
    const ids = this.componentsOnFloor(index).map((c) => c.id);
    this.removeComponents(ids);
    return ids.length;
  }

  addFloor() {
    const floors = this.getFloors();
    if (floors.length >= 8) { say('Mehr als acht Etagen trägt kein Fundament.'); return; }
    floors.push({ id: `floor_${floors.length}`, name: floorName(floors.length), height: 2.8 });
    this.setActiveFloor(floors.length - 1);
    this.pushHistoryState();
  }

  removeTopFloor() {
    const floors = this.getFloors();
    if (floors.length <= 1) return;
    floors.pop();
    this.activeFloorIndex = Math.min(this.activeFloorIndex, floors.length - 1);
    this.pushHistoryState();
    this._updateFloorIndicator();
    this._applyFloorCutaway();
    this._emitFloor();
  }

  setFloorCutawayMode(enabled) {
    this.setFloorView(enabled ? 'below' : 'all');
  }

  /** 'all' zeigt das ganze Haus, 'below' blendet alles über der gewählten Etage aus, 'solo' zeigt nur sie. */
  setFloorView(mode) {
    this.floorView = ['all', 'below', 'solo'].includes(mode) ? mode : 'all';
    this.floorCutawayMode = this.floorView !== 'all';
    this._applyFloorCutaway();
    emit('workshop:floorCutawayToggled', { cutaway: this.floorCutawayMode, view: this.floorView });
  }

  toggleFloorCutaway() {
    this.setFloorCutawayMode(!this.floorCutawayMode);
  }

  _applyFloorCutaway() {
    const floors = this.getFloors(), at = this.activeFloorIndex;
    for (const comp of this.currentBlueprint?.blueprint?.components || []) {
      const node = this.componentNodes.get(comp.id);
      if (!node) continue;
      const f = getFloorAtElevation(floors, comp.position.y);
      node.visible = this.floorView === 'solo' ? f === at : this.floorView === 'below' ? f <= at : true;
    }
  }

  /** Was der Zeiger treffen kann: nur sichtbare Bauteile. */
  _pickables() {
    return this.componentsGroup.children.filter((n) => n.visible);
  }

  _hitComponent() {
    for (const h of this.raycaster.intersectObjects(this._pickables(), true)) {
      let o = h.object;
      while (o && !o.userData?.componentId) o = o.parent;
      if (o) return { id: o.userData.componentId, point: h.point };
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // CANVAS ATTACHMENT & WEBLGL RENDERER
  // ---------------------------------------------------------------------------
  attachCanvas(canvas) {
    if (!canvas || this.canvas === canvas) return;
    this.canvas = canvas;

    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.setClearColor(0x1a130d, 1);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    // Context loss handler for workshop canvas
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[workshop] WebGL context lost on workshop canvas! Preserving blueprint...');
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem('ew_gpu_recovery_active', '1');
          window.sessionStorage.setItem('ew_workshop_recovery_was_open', '1');
          if (this.currentBlueprint) {
            window.sessionStorage.setItem('ew_workshop_recovery_bp', JSON.stringify(this.currentBlueprint));
          }
        }
      } catch (err) {}
      if (G.save && G.character) {
        try { G.save.write('workshop_contextlost'); } catch (err) {}
      }
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    });

    this.canvas.addEventListener('webglcontextrestored', () => {
      console.warn('[workshop] WebGL context restored on workshop canvas. Reloading...');
      window.location.reload();
    });

    this.canvas.addEventListener('pointerdown', this._boundOnPointerDown);
    this.canvas.addEventListener('pointermove', this._boundOnPointerMove);
    this.canvas.addEventListener('pointerup', this._boundOnPointerUp);
    this.canvas.addEventListener('wheel', this._boundOnWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this._boundOnContextMenu);

    window.addEventListener('keydown', this._boundOnKeyDown);
    window.addEventListener('resize', this._boundOnResize);

    this.onResize();
  }

  onResize() {
    if (!this.canvas || !this.renderer) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const width = Math.max(100, Math.floor(rect.width));
    const height = Math.max(100, Math.floor(rect.height));

    this._viewW = width;
    this._viewH = height;
    this.studioCamera.aspect = width / height;
    const i = this.viewInset || {};
    this.studioCamera.setViewOffset(width, height, ((i.right || 0) - (i.left || 0)) / 2, ((i.bottom || 0) - (i.top || 0)) / 2, width, height);
    this.studioCamera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this._updateCamera();
    if (this.active) {
      this.renderer.render(this.studioScene, this.studioCamera);
    }
  }

  /** Wird von worldsys in jedem Bild gerufen; das Studio zeichnet in seiner eigenen Schleife. */
  update() {}

  // ---------------------------------------------------------------------------
  // LIFECYCLE: OPEN & CLOSE
  // ---------------------------------------------------------------------------
  async openWorkshop(blueprintOrId = null) {
    if (this.active) {
      const next = typeof blueprintOrId === 'object' && blueprintOrId?.id ? blueprintOrId : buildingLibrary.getById(blueprintOrId);
      if (next) this._adopt(next);
      return;
    }
    this.active = true;

    this._openedFromTitle = ((G.state === 'menu' || !G.character));
    this._wasBuildModeActive = !!(G.buildMode?.active);
    this._prevState = typeof G !== 'undefined' ? G.state : 'playing';

    if (this._wasBuildModeActive && G.buildMode) {
      G.buildMode.exit();
    }
    if (typeof setState === 'function') {
      setState('workshop');
    }

    let doc = null;
    if (blueprintOrId) {
      if (typeof blueprintOrId === 'object' && blueprintOrId.id) {
        doc = blueprintOrId;
      } else {
        doc = buildingLibrary.getById(blueprintOrId);
      }
    } else {
      // Auto-restore last edited or most recent user design
      let lastId = null;
      try {
        if (typeof localStorage !== 'undefined') {
          lastId = localStorage.getItem('emberwild_last_blueprint_id');
        }
      } catch (e) {}
      if (lastId) {
        doc = buildingLibrary.getById(lastId);
      }
      if (!doc) {
        const userBps = buildingLibrary.getUserBlueprints();
        if (userBps.length > 0) {
          doc = userBps[userBps.length - 1];
        }
      }
    }
    if (!doc) {
      doc = createEmptyBlueprint({
        name: 'Mein Bauplan',
        category: 'housing',
        authorName: (G.character?.name) || 'Wanderer',
      });
    }

    this._adopt(doc);

    safeRaf(() => {
      this.onResize();
      // The aspect ratio is only known once the canvas is laid out: fit again with the real one.
      if (this._autoFramePending) this.frameWholeBuilding();
    });

    this._startRenderLoop();
    preloadArchitecturalTextures();
    this.preloadAllWorkshopParts();

    // Start gentle, decoupled background thumbnail processing
    thumbnailService.startBackgroundProcessing();

    emit('workshop:opened', { blueprint: this.currentBlueprint });
  }

  closeWorkshop() {
    if (!this.active) return;
    this.active = false;

    this._stopRenderLoop();
    this.selectComponent(null);
    this.endDragPreview();
    this.endPlacementMode();
    this.setEntryEditing(false);

    if (typeof setState === 'function') {
      setState(this._prevState || (this._openedFromTitle ? 'menu' : 'playing'));
    }

    if (G.events) {
      G.events.emit('workshop:closed');
    }

    if (this._openedFromTitle) {
      if (G.ui?.title) {
        G.ui.title.show();
      }
    } else if (this._wasBuildModeActive && G.buildMode) {
      // enter() is async (it loads the build kits and picks a default category), so switch to the
      // workshop category only once it has finished.
      Promise.resolve(G.buildMode.enter()).then(() => {
        if (G.buildMode.active) G.buildMode.setCategory('workshop');
      });
    }
  }

  // ---------------------------------------------------------------------------
  // RENDER LOOP & CAMERA ORBIT
  // ---------------------------------------------------------------------------
  _startRenderLoop() {
    this._stopRenderLoop();
    const tick = () => {
      if (!this.active) return;
      this._render();
      this._rafId = safeRaf(tick);
    };
    this._rafId = safeRaf(tick);
  }

  _stopRenderLoop() {
    if (this._rafId) {
      safeCaf(this._rafId);
      this._rafId = null;
    }
  }

  _render() {
    this._updateCamera();
    if (this.renderer && this.studioScene && this.studioCamera) {
      this.renderer.render(this.studioScene, this.studioCamera);
    }
  }

  _updateCamera() {
    const x = this.camTarget.x + this.camDistance * Math.cos(this.camElevation) * Math.sin(this.camAzimuth);
    const y = this.camTarget.y + this.camDistance * Math.sin(this.camElevation);
    const z = this.camTarget.z + this.camDistance * Math.cos(this.camElevation) * Math.cos(this.camAzimuth);

    this.studioCamera.position.set(x, y, z);
    this.studioCamera.lookAt(this.camTarget);
  }

  // ---------------------------------------------------------------------------
  // POINTER & DRAG CONTROLS
  // ---------------------------------------------------------------------------
  _getNormalizedCoords(e) {
    if (!this.canvas) return { x: 0, y: 0 };
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
    };
  }

  _onPointerDown(e) {
    if (!this.active) return;
    document.activeElement?.blur?.();
    this.canvas.setPointerCapture?.(e.pointerId);
    this._lastPointerX = this._downX = e.clientX;
    this._lastPointerY = this._downY = e.clientY;
    this._moved = false;
    this._aim(e);

    if (e.button === 2) { this._isOrbiting = true; this._rightDown = true; return; }
    if (e.button === 1) { e.preventDefault(); this._isPanning = true; return; }
    if (e.button !== 0) return;

    if (this._groundPick) {
      const hit = this._planeHit(0);
      const cb = this._groundPick;
      this.pickGround(null);
      if (hit) cb(Number(hit.x.toFixed(2)), Number(hit.z.toFixed(2)));
      return;
    }
    if (this.placementAssetId && this.placementGhost) {
      if (!this.placementGhost.visible) this._moveGhost(e, 0);   // Tippen ohne vorherige Zeigerbewegung
      if (this.placementGhost.visible) this._placeGhost();
      return;
    }

    const hit = this._hitComponent();
    if (e.shiftKey && !hit) {
      this._marquee = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY };
      return;
    }
    if (!hit) { this._clickEmpty = true; this._isOrbiting = true; return; }
    if (e.shiftKey) { this.selectComponent(hit.id, { toggle: true }); return; }
    if (!this.selection.has(hit.id)) this.selectComponent(hit.id);
    else { this.selectedComponentId = hit.id; emit('workshop:selectionChanged', { id: hit.id }); }
    const comp = this.getSelectedComponent();
    if (!comp) return;
    this._isDraggingComponent = true;
    this._dragStartPos.set(comp.position.x, comp.position.y, comp.position.z);
    this._dragStarts = new Map(this.getSelection().map((c) => [c.id, { ...c.position }]));
    const at = this._planeHit(comp.position.y);
    if (at) this._dragOffset.copy(at).sub(this._dragStartPos); else this._dragOffset.set(0, 0, 0);
  }

  _aim(e) {
    const n = this._getNormalizedCoords(e);
    this.mouseNorm.set(n.x, n.y);
    this.raycaster.setFromCamera(this.mouseNorm, this.studioCamera);
  }

  _planeHit(y) {
    this._dragPlane.set(_up, -y);
    return this.raycaster.ray.intersectPlane(this._dragPlane, new THREE.Vector3());
  }

  _placeGhost() {
    const { x, y, z } = this.placementGhost.position;
    const placed = this.addComponent(this.placementAssetId, { x, y, z }, { rotationY: this.placementRotation, commit: false });
    if (!placed) return;
    if (this._snapScaleY) { placed.scale.y = this._snapScaleY; this._placeNode(placed); }
    if (this.pendingAutoMorph) {
      const wall = this.currentBlueprint.blueprint.components.find((c) => c.id === this.pendingAutoMorph.targetWallId);
      if (wall) {
        wall.assetId = this.pendingAutoMorph.newAssetId;
        this._respawn(wall);
        say('Die Wand hat jetzt die passende Öffnung.');
      }
      this.pendingAutoMorph = null;
    }
    this.pushHistoryState();
    G.audio?.play?.('ui_click');
  }

  _onPointerMove(e) {
    if (!this.active) return;
    const dx = e.clientX - this._lastPointerX;
    const dy = e.clientY - this._lastPointerY;
    this._lastPointerX = e.clientX;
    this._lastPointerY = e.clientY;
    if (Math.hypot(e.clientX - this._downX, e.clientY - this._downY) > 4) this._moved = true;

    if (this._marquee) {
      this._marquee.x1 = e.clientX; this._marquee.y1 = e.clientY;
      emit('workshop:marquee', this._marquee);
      return;
    }
    if (this._isOrbiting || this._isPanning) {
      if (!this._moved) return;
      // The user took over the camera: don't re-frame when late-loading parts arrive.
      this._autoFramePending = false;
      if (this._isOrbiting) {
        this.camAzimuth -= dx * 0.008;
        this.camElevation = Math.max(0.02, Math.min(1.54, this.camElevation + dy * 0.008));
        emit('workshop:cameraTurned');
      } else {
        const speed = 0.0016 * this.camDistance, cosA = Math.cos(this.camAzimuth), sinA = Math.sin(this.camAzimuth), up = Math.sin(this.camElevation);
        this.camTarget.x += (-dx * cosA - dy * sinA * up) * speed;
        this.camTarget.z += (dx * sinA - dy * cosA * up) * speed;
        this.camTarget.y = Math.max(0, this.camTarget.y + dy * Math.cos(this.camElevation) * speed);
      }
      this._updateCamera();
      return;
    }
    this._aim(e);
    if (this.placementAssetId && this.placementGhost) { this._moveGhost(e, dy); return; }
    if (this._isDraggingComponent && this._moved) this._dragSelection(e, dy);
  }

  /** Zielpunkt unter dem Zeiger: eine getroffene Fläche oder die Ebene der gewählten Etage. */
  _surfacePoint(ignore = null) {
    const hits = this.raycaster.intersectObjects(this._pickables().filter((n) => !ignore?.has(n.userData.componentId)), true);
    if (hits.length) return hits[0].point;
    return this._planeHit(this.getActiveFloorElevation());
  }

  _snap(comp, target) {
    return calculateMagneticSnap({
      movingComp: comp,
      targetPos: target,
      allComponents: this.currentBlueprint?.blueprint?.components || [],
      activeFloorElevation: this.getActiveFloorElevation(),
      activeFloorHeight: this.getActiveFloorHeight(),
    });
  }

  _clampToPlot(p) {
    const d = Math.hypot(p.x, p.z);
    if (d > MAX_WORKSHOP_RADIUS) { p.x *= MAX_WORKSHOP_RADIUS / d; p.z *= MAX_WORKSHOP_RADIUS / d; }
    return p;
  }

  _grid(p) {
    if (this.gridSnap > 0) { p.x = Math.round(p.x / this.gridSnap) * this.gridSnap; p.z = Math.round(p.z / this.gridSnap) * this.gridSnap; }
    return p;
  }

  _showSnap(snap) {
    if (!this.snapIndicator) return;
    this.snapIndicator.visible = !!snap?.snapped;
    if (snap?.snapped) this.snapIndicator.position.set(snap.x, snap.y + 0.03, snap.z);
  }

  _moveGhost(e, dy) {
    const ghost = this.placementGhost;
    const at = this._surfacePoint();
    if (!at) { ghost.visible = false; return; }
    const part = PART_REGISTRY.find((p) => p.id === this.placementAssetId);
    const base = this.getActiveFloorElevation();
    const p = this._grid({ x: at.x, y: Math.max(0, at.y), z: at.z });
    // Tragende Teile gehören auf die Etage; nur Kleinkram stellt man auf Tische und Simse.
    if (/^(wall|structure|stairs|foundation)$/.test(part?.category)) p.y = part.category === 'foundation' ? base + 0.01 : base;
    if (e.ctrlKey) p.y = Math.max(0, Math.min(25, ghost.position.y - dy * 0.025));
    this.pendingAutoMorph = null;
    this._snapScaleY = null;
    let snap = null;
    if (this.magneticSnap && !e.altKey) {
      snap = this._snap({ id: '__placement__', assetId: this.placementAssetId, position: p, rotation: { y: this.placementRotation } }, p);
      p.x = snap.x; p.y = snap.y; p.z = snap.z;
      if (snap.suggestedRotationY !== null) this.placementRotation = snap.suggestedRotationY;
      this.pendingAutoMorph = snap.autoMorph;
      this._snapScaleY = snap.scaleY;
    }
    this._showSnap(snap);
    this._clampToPlot(p);
    ghost.position.set(Number(p.x.toFixed(2)), Number(p.y.toFixed(2)), Number(p.z.toFixed(2)));
    ghost.rotation.y = this.placementRotation;
    ghost.visible = true;
  }

  _dragSelection(e, dy) {
    const comp = this.getSelectedComponent();
    if (!comp) return;
    const many = this.selection.size > 1;
    const p = { ...comp.position };
    if (e.ctrlKey) {
      p.y = Math.max(0, Math.min(25, p.y - dy * 0.025));
    } else {
      const at = this._planeHit(this._dragStartPos.y);
      if (at) { p.x = at.x - this._dragOffset.x; p.z = at.z - this._dragOffset.z; }
      this._grid(p);
      const part = PART_REGISTRY.find((x) => x.id === comp.assetId);
      if (!many && this.enableStacking && !/^(wall|structure|stairs|foundation|roof)$/.test(part?.category)) {
        const hits = this.raycaster.intersectObjects(this._pickables().filter((n) => n.userData.componentId !== comp.id), true);
        if (hits.length) p.y = Math.max(0, hits[0].point.y);
      }
    }
    let snap = null;
    if (this.magneticSnap && !many && !e.altKey) {
      snap = this._snap(comp, p);
      p.x = snap.x; p.y = snap.y; p.z = snap.z;
      if (snap.suggestedRotationY !== null) comp.rotation.y = snap.suggestedRotationY;
    }
    this._showSnap(snap);
    this._clampToPlot(p);
    const d = { x: p.x - this._dragStartPos.x, y: p.y - this._dragStartPos.y, z: p.z - this._dragStartPos.z };
    for (const c of this.getSelection()) {
      const s = this._dragStarts.get(c.id) || c.position;
      c.position = { x: Number((s.x + d.x).toFixed(2)), y: Number(Math.max(0, s.y + d.y).toFixed(2)), z: Number((s.z + d.z).toFixed(2)) };
      this._placeNode(c);
    }
    this.updateSelectionBox();
    emit('workshop:componentTransformed', { component: comp, live: true });
  }

  _onPointerUp(e) {
    if (!this.active) return;
    if (this.snapIndicator) this.snapIndicator.visible = false;
    if (this._marquee) {
      const m = this._marquee;
      this._marquee = null;
      emit('workshop:marquee', null);
      if (this._moved) this.selectInRect(m);
    }
    if (this._isDraggingComponent && this._moved) {
      const comp = this.getSelectedComponent();
      if (comp && this._dragStartPos.distanceTo(comp.position) > 0.005) {
        this.pushHistoryState();
        this._applyFloorCutaway();
        G.audio?.play?.('ui_click');
        emit('workshop:componentTransformed', { component: comp });
      }
    }
    // Ein Klick ins Leere hebt die Auswahl auf, ein Rechtsklick legt das Bauteil aus der Hand; Ziehen dreht nur die Kamera.
    if (this._clickEmpty && !this._moved) this.selectComponent(null);
    if (this._rightDown && !this._moved) {
      if (this._groundPick) this.pickGround(null);
      else if (this.placementAssetId) this.endPlacementMode();
    }
    this._isDraggingComponent = this._isOrbiting = this._isPanning = this._clickEmpty = this._rightDown = false;
  }

  /** Alle sichtbaren Bauteile, deren Mitte im aufgezogenen Rahmen liegt. */
  selectInRect({ x0, y0, x1, y1 }) {
    const r = this.canvas.getBoundingClientRect();
    const [l, t, ri, b] = [Math.min(x0, x1) - r.left, Math.min(y0, y1) - r.top, Math.max(x0, x1) - r.left, Math.max(y0, y1) - r.top];
    const v = new THREE.Vector3(), ids = [];
    for (const n of this._pickables()) {
      _box.setFromObject(n).getCenter(v).project(this.studioCamera);
      const x = (v.x + 1) / 2 * r.width, y = (1 - v.y) / 2 * r.height;
      if (v.z < 1 && x >= l && x <= ri && y >= t && y <= b) ids.push(n.userData.componentId);
    }
    this.selectMany([...this.selection, ...ids]);
  }

  _onWheel(e) {
    if (!this.active) return;
    e.preventDefault();
    this.camDistance = Math.max(1.5, Math.min(this.camMaxDistance || 60, this.camDistance * Math.exp(e.deltaY * 0.0011)));
    this._autoFramePending = false;
    this._updateCamera();
  }

  _onKeyDown(e) {
    if (!this.active) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    // Offene Fenster fangen Escape und alle Kürzel ab.
    let handled = false;
    emit('workshop:key', { event: e, take: () => { handled = true; } });
    if (handled) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const run = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };

    if (e.ctrlKey || e.metaKey) {
      const combo = {
        n: () => emit('workshop:newRequested'), o: () => emit('workshop:openLibrary'), s: () => emit('workshop:saveRequested'),
        z: () => (e.shiftKey ? this.redo() : this.undo()), y: () => this.redo(), d: () => this.duplicateSelected(),
        a: () => this.selectMany(this.componentsOnFloor(this.activeFloorIndex).map((c) => c.id)),
        c: () => this.copySelection(), v: () => this.pasteSelection(),
      }[k];
      if (combo) run(combo);
      return;
    }
    if (k === 'Alt') { run(() => { if (!e.repeat) this.toggleActionbar(); }); return; }
    if (/^[0-9]$/.test(k)) { run(() => this.triggerActionbarSlot(k === '0' ? 9 : Number(k) - 1)); return; }
    if (k === 'Escape') {
      run(() => {
        if (this._groundPick) this.pickGround(null);
        else if (this.placementAssetId) this.endPlacementMode();
        else if (this.selection.size) this.selectComponent(null);
        else emit('workshop:closeRequested');
      });
      return;
    }
    const turn = e.shiftKey ? -1 : 1;
    const action = {
      b: () => emit('workshop:toggleCatalog'), k: () => emit('workshop:toggleCatalog'), l: () => emit('workshop:openLibrary'),
      r: () => (this.placementAssetId ? this.turnGhost(turn * this.rotSnap) : this.rotateSelected('y', turn * this.rotSnap)),
      q: () => (this.placementAssetId ? this.turnGhost(Math.PI / 2) : this.rotateSelected('y', Math.PI / 2)),
      e: () => (this.placementAssetId ? this.turnGhost(-Math.PI / 2) : this.rotateSelected('y', -Math.PI / 2)),
      m: () => this.toggleMagneticSnap(), x: () => this.toggleFloorCutaway(), f: () => this.focusSelectedOrCenter(),
      PageUp: () => this.setActiveFloor(this.activeFloorIndex + 1), PageDown: () => this.setActiveFloor(this.activeFloorIndex - 1),
      Delete: () => this.deleteSelected(), Backspace: () => this.deleteSelected(),
      ArrowLeft: () => this.nudge(-1, 0), ArrowRight: () => this.nudge(1, 0), ArrowUp: () => this.nudge(0, -1), ArrowDown: () => this.nudge(0, 1),
      '+': () => this.translateSelected(0, 0.1, 0), '-': () => this.translateSelected(0, -0.1, 0),
    }[k];
    if (action) run(action);
  }

  turnGhost(angle) {
    this.placementRotation = (this.placementRotation + angle) % (Math.PI * 2);
    if (this.placementGhost) this.placementGhost.rotation.y = this.placementRotation;
    G.audio?.play?.('ui_click');
  }

  /** Pfeiltasten schieben die Auswahl in Blickrichtung, immer entlang der nächstliegenden Achse. */
  nudge(right, down) {
    if (!this.selection.size) return;
    const step = this.gridSnap || 0.05, q = Math.round(this.camAzimuth / (Math.PI / 2)) * (Math.PI / 2);
    this.translateSelected((right * Math.cos(q) + down * Math.sin(q)) * step, 0, (-right * Math.sin(q) + down * Math.cos(q)) * step);
  }

  toggleMagneticSnap() {
    this.magneticSnap = !this.magneticSnap;
    this._savePrefs();
    emit('workshop:snapToggled', { magneticSnap: this.magneticSnap, gridSnap: this.gridSnap });
  }

  focusSelectedOrCenter() {
    if (!this.selection.size) { this.frameWholeBuilding(); return; }
    const box = new THREE.Box3();
    for (const id of this.selection) { const n = this.componentNodes.get(id); if (n) box.expandByObject(n); }
    if (!box.isEmpty()) this._frameBox(box, 2.6);
  }

  /** Fits the studio camera to the whole building, measured from the meshes in the scene. Keeps the orbit angles. */
  frameWholeBuilding() {
    const box = new THREE.Box3();
    if (this.componentsGroup.children.length) {
      this.componentsGroup.updateMatrixWorld(true);
      box.setFromObject(this.componentsGroup);
    }
    if (box.isEmpty()) {
      // Leerer Plan: die ganze Zeichentafel zeigen
      const r = this.getPlotRadius() * 0.72;
      box.set(new THREE.Vector3(-r, 0, -r), new THREE.Vector3(r, 1.5, r));
    }
    this._frameBox(box);
  }

  _frameBox(box, minRadius = 1.8) {
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(minRadius, sphere.radius);
    const { w, h } = this._freeView();
    const tan = Math.tan(THREE.MathUtils.degToRad(this.studioCamera.fov || 45) / 2), full = this._viewH || h;
    // Freier Bildteil zwischen den Fenstern: die Kugel muss in Höhe und Breite hineinpassen.
    const fit = Math.max(radius / (tan * (h / full)), radius / (tan * (w / full)));
    this.camMaxDistance = Math.max(40, fit * 2.5);
    this.camTarget.copy(sphere.center);
    this.camTarget.y = Math.max(0.6, sphere.center.y);
    this.camDistance = Math.max(3, fit * 1.02);
    this._updateCamera();
  }

  /** Ränder, die von Fenstern verdeckt sind (Pixel). Die Bildmitte rückt in den freien Bereich. */
  setViewInset(inset) {
    this.viewInset = { left: 0, right: 0, top: 0, bottom: 0, ...inset };
    this.onResize();
    if (this._autoFramePending) this.frameWholeBuilding();
  }

  _freeView() {
    const i = this.viewInset || {}, W = this._viewW || 1600, H = this._viewH || 900;
    return { w: Math.max(200, W - (i.left || 0) - (i.right || 0)), h: Math.max(200, H - (i.top || 0) - (i.bottom || 0)) };
  }

  /** Feste Ansichten: vorn, rechts, oben oder schräg. */
  setView(kind) {
    const v = { front: [0, 0.06], right: [Math.PI / 2, 0.06], back: [Math.PI, 0.06], left: [-Math.PI / 2, 0.06], top: [0, 1.5], free: [Math.PI * 0.2, 0.5] }[kind];
    if (!v) return;
    [this.camAzimuth, this.camElevation] = v;
    if (this.selection.size > 1) this.focusSelectedOrCenter(); else this.frameWholeBuilding();
    emit('workshop:cameraTurned');
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE PLACEMENT MODE (Pick from catalog -> Click on 3D stage to place)
  // ---------------------------------------------------------------------------
  startPlacementMode(assetId) {
    const part = PART_REGISTRY.find((p) => p.id === assetId);
    if (!part || !this.currentBlueprint) return;
    const keepTurn = this.placementRotation || 0;
    this.endPlacementMode();
    this.selectComponent(null);
    this.placementAssetId = assetId;
    this.placementRotation = keepTurn;
    const comp = { id: '__ghost__', assetId, position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: keepTurn, z: 0 }, scale: { x: 1, y: this._defaultScaleY(part, this.getActiveFloorHeight()), z: 1 } };
    if (part.isMultiLayer) comp.wallTemplate = WallLayerManager.getAllTemplates()[0];
    const build = () => {
      if (this.placementAssetId !== assetId) return;
      if (this.placementGhost) this.studioScene.remove(this.placementGhost);
      const bp = this.currentBlueprint.blueprint;
      const ghost = buildComponentNode(comp, bp) || this._createLoadingPlaceholder(part);
      ghost.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        o.castShadow = false;
        const soft = (m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.72; return c; };
        o.material = Array.isArray(o.material) ? o.material.map(soft) : soft(o.material);
      });
      ghost.visible = false;
      this.placementGhost = ghost;
      this.studioScene.add(ghost);
    };
    const path = this._assetPath(comp);
    if (path && !kit(path)?.scene) { this.placementGhost = this._createLoadingPlaceholder(part); this.placementGhost.visible = false; this.studioScene.add(this.placementGhost); loadKit(path).then(build); } else build();
    emit('workshop:placementStarted', { assetId, part });
  }

  _assetPath(c) {
    const p = resolveComponentEffectivePart(c, this.currentBlueprint?.blueprint);
    return p?.path || p?.glb || null;
  }

  /** Wände und Treppen passen sich beim Setzen der Raumhöhe an. */
  _defaultScaleY(part, floorH) {
    if (part.isMultiLayer || (part.category !== 'wall' && part.category !== 'stairs') || /exterior|platform|sides/.test(part.id)) return 1;
    return Number(((floorH / 3.0) * (part.isHalfWall ? 0.5 : 1.0)).toFixed(3));
  }

  endPlacementMode() {
    const was = !!this.placementAssetId;
    if (this.placementGhost) { this.studioScene.remove(this.placementGhost); this.placementGhost = null; }
    this.placementAssetId = null;
    this.pendingAutoMorph = null;
    if (this.snapIndicator) this.snapIndicator.visible = false;
    if (was) emit('workshop:placementEnded');
  }

  // ---------------------------------------------------------------------------
  // DRAG & DROP FROM CATALOG DIRECTLY ONTO 3D CANVAS
  // ---------------------------------------------------------------------------
  /** Aus dem Katalog gezogen: dasselbe Bauteil hängt am Zeiger wie beim Anklicken, nur endet es mit dem Loslassen. */
  startDragPreview(assetId) {
    this.startPlacementMode(assetId);
    this._dragFromCatalog = true;
  }

  updateDragPreview(clientX, clientY, isCtrl = false) {
    if (!this.placementGhost) return;
    this._aim({ clientX, clientY });
    this._moveGhost({ ctrlKey: isCtrl }, 0);
  }

  endDragPreview() {
    if (!this._dragFromCatalog) return;
    this._dragFromCatalog = false;
    this.endPlacementMode();
  }

  dropPartAt(clientX, clientY, assetId, isCtrl = false) {
    if (this.placementAssetId !== assetId) this.startPlacementMode(assetId);
    this.updateDragPreview(clientX, clientY, isCtrl);
    if (this.placementGhost?.visible) this._placeGhost();
    this._dragFromCatalog = true;
    this.endDragPreview();
    return this.getSelectedComponent();
  }

  // ---------------------------------------------------------------------------
  // COMPONENT MESH REBUILD & ASYNC RESOLUTION
  // ---------------------------------------------------------------------------
  rebuildAllComponents() {
    this.componentsGroup.clear();
    this.componentNodes.clear();
    const list = this.currentBlueprint?.blueprint?.components || [];
    for (const c of list) this._spawnComponentMesh(c);
    const ids = new Set(list.map((c) => c.id));
    for (const id of [...this.selection]) if (!ids.has(id)) this.selection.delete(id);
    if (!ids.has(this.selectedComponentId)) this.selectedComponentId = [...this.selection].pop() || null;
    this._applyFloorCutaway();
    this.updateSelectionBox();
    this._refreshBlueprintStats();
    this._updateEntryIndicator();
  }

  _createLoadingPlaceholder(part) {
    const fp = part?.footprint || 1.2;
    const h = part?.category === 'wall' || part?.category === 'structure' ? 3.0 : 1.2;
    const geo = new THREE.BoxGeometry(fp, h, fp);
    geo.translate(0, h * 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4a3a28,
      roughness: 0.9,
      wireframe: true,
    });
    return new THREE.Mesh(geo, mat);
  }

  _respawn(c) {
    const old = this.componentNodes.get(c.id);
    if (old) { this.componentsGroup.remove(old); this.componentNodes.delete(c.id); }
    const n = this._spawnComponentMesh(c);
    this._applyFloorCutaway();
    this.updateSelectionBox();
    return n;
  }

  _spawnComponentMesh(c) {
    const path = c.wallTemplate ? null : this._assetPath(c);
    let node;
    if (path && !kit(path)?.scene) {
      const part = PART_REGISTRY.find((p) => p.id === c.assetId);
      node = this._createLoadingPlaceholder(part);
      node.userData.componentId = c.id;
      loadKit(path).then((g) => {
        if (!g || !this.active || this.componentNodes.get(c.id) !== node) return;
        this._respawn(c);
        emit('workshop:meshReady');
        // Das Haus kann durch das echte Modell gewachsen sein: neu einpassen, solange niemand die Kamera bewegt hat.
        if (this._autoFramePending && !this._reframeQueued) {
          this._reframeQueued = true;
          safeRaf(() => { this._reframeQueued = false; if (this.active && this._autoFramePending) this.frameWholeBuilding(); });
        }
      });
    } else {
      node = buildComponentNode(c, this.currentBlueprint?.blueprint);
    }
    if (!node) return null;
    this.componentsGroup.add(node);
    this.componentNodes.set(c.id, node);
    this._placeNode(c);
    return node;
  }

  // ---------------------------------------------------------------------------
  // ARCHITECTURAL STYLE SETS, VARIABLE SURFACE MIX & COMPONENT OVERRIDES
  // ---------------------------------------------------------------------------
  setBuildingStyleSet(styleId) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    this.currentBlueprint.blueprint.styleSet = styleId;
    this.currentBlueprint.blueprint.surfaceMix = null; // Reset custom mix to preset defaults
    preloadArchitecturalTextures();
    this.rebuildAllComponents();
    this.pushHistoryState();
    emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
  }

  setBuildingSurfaceMix(slot, surfaceId) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    const bp = this.currentBlueprint.blueprint;
    const baseCfg = resolveComponentStyleConfig({ assetId: 'part_village_wall_plaster', styleOverride: null }, bp);
    bp.surfaceMix = {
      upper: baseCfg?.upper || 'plaster',
      lower: baseCfg?.lower || 'plaster',
      frame: baseCfg?.frame || 'wood',
      ...(bp.surfaceMix || {}),
      [slot]: surfaceId,
    };
    preloadArchitecturalTextures();
    this.rebuildAllComponents();
    this.pushHistoryState();
    emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
  }

  setBuildingRoofStyle(styleId) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    this.currentBlueprint.blueprint.roofStyle = styleId;
    preloadArchitecturalTextures();
    this.rebuildAllComponents();
    this.pushHistoryState();
    emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
  }

  /** Eigener Stil für die Auswahl; leer heißt: wie das übrige Haus. */
  setComponentStyleOverride(styleOverride) {
    preloadArchitecturalTextures();
    this.editSelected((c) => {
      c.styleOverride = styleOverride && styleOverride !== 'default' ? styleOverride : null;
      c.customSurfaceMix = null;
      c.surfaceMix = null;
    }, { remake: true });
  }

  setComponentSurfaceMix(slot, surfaceId) {
    const bp = this.currentBlueprint?.blueprint;
    if (!bp) return;
    preloadArchitecturalTextures();
    this.editSelected((c) => {
      const cur = resolveComponentStyleConfig(c, bp);
      if (!c.styleOverride || c.styleOverride === 'default') c.styleOverride = bp.styleSet || 'fachwerk_putz';
      const mix = { upper: cur?.upper || 'plaster', lower: cur?.lower || 'plaster', frame: cur?.frame || 'wood', ...(c.customSurfaceMix || c.surfaceMix || {}) };
      if (surfaceId && surfaceId !== 'default') mix[slot] = surfaceId; else delete mix[slot];
      c.customSurfaceMix = c.surfaceMix = mix;
    }, { remake: true });
  }

  setComponentHalfWall(compId, isHalfWall) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    const c = this.currentBlueprint.blueprint.components.find((comp) => comp.id === compId);
    if (!c) return;
    const part = PART_REGISTRY.find((p) => p.id === c.assetId);
    const floors = this.getFloors();
    const floorIdx = getFloorAtElevation(floors, c.position?.y || 0);
    const floorH = getFloorHeight(floors, floorIdx);

    const oldScaleY = c.scale?.y || 1.0;
    const oldTopY = Number(((c.position?.y || 0) + 3.0 * oldScaleY).toFixed(2));

    c.isHalfWall = !!isHalfWall;
    const nextScaleY = Number(((floorH / 3.0) * (c.isHalfWall ? 0.5 : 1.0)).toFixed(3));
    c.scale = c.scale || { x: 1, y: 1, z: 1 };
    c.scale.y = nextScaleY;

    const newTopY = Number(((c.position?.y || 0) + 3.0 * nextScaleY).toFixed(2));
    const deltaTop = Number((newTopY - oldTopY).toFixed(2));

    const node = this.componentNodes.get(c.id);
    if (node) {
      node.scale.y = nextScaleY;
    }

    // Also shift any roof resting directly above this wall
    if (Math.abs(deltaTop) > 0.01) {
      for (const other of this.currentBlueprint.blueprint.components) {
        if (other.id === c.id) continue;
        const otherPart = PART_REGISTRY.find((p) => p.id === other.assetId);
        if (otherPart?.category === 'roof') {
          const distXZ = Math.hypot((other.position?.x || 0) - (c.position?.x || 0), (other.position?.z || 0) - (c.position?.z || 0));
          if (distXZ < 2.6 && Math.abs((other.position?.y || 0) - oldTopY) < 0.25) {
            other.position.y = newTopY;
            const otherNode = this.componentNodes.get(other.id);
            if (otherNode) otherNode.position.y = newTopY;
          }
        }
      }
    }

    this.updateSelectionBox();
    this.pushHistoryState();
    emit('workshop:componentTransformed', { component: c });
  }

  selectComponent(id, { toggle = false } = {}) {
    if (toggle && id) {
      if (this.selection.has(id)) this.selection.delete(id); else this.selection.add(id);
      this.selectedComponentId = this.selection.has(id) ? id : [...this.selection].pop() || null;
    } else {
      if (this.selectedComponentId === id && this.selection.size <= 1) return;
      this.selection.clear();
      if (id) this.selection.add(id);
      this.selectedComponentId = id || null;
    }
    this.updateSelectionBox();
    emit('workshop:selectionChanged', { id: this.selectedComponentId });
  }

  selectMany(ids) {
    this.selection = new Set(ids);
    this.selectedComponentId = [...this.selection].pop() || null;
    this.updateSelectionBox();
    emit('workshop:selectionChanged', { id: this.selectedComponentId });
  }

  getSelection() {
    if (!this.selection.size) return [];
    return (this.currentBlueprint?.blueprint?.components || []).filter((c) => this.selection.has(c.id));
  }

  getSelectedComponent() {
    if (!this.selectedComponentId || !this.currentBlueprint) return null;
    return this.currentBlueprint.blueprint.components.find((c) => c.id === this.selectedComponentId) || null;
  }

  updateSelectionBox() {
    if (!this.selectionBoxHelper) return;
    const box = this.selectionBoxHelper.box.makeEmpty();
    for (const id of this.selection) { const n = this.componentNodes.get(id); if (n?.visible) box.expandByObject(n); }
    this.selectionBoxHelper.visible = !box.isEmpty();
    this._selectionDirty = false;
  }

  // ---------------------------------------------------------------------------
  // EDIT OPERATIONS (Add, Move, Rotate, Tint, Duplicate, Delete, Height)
  // ---------------------------------------------------------------------------
  addComponent(assetId, customPos = null, { rotationY = 0, commit = true } = {}) {
    const part = PART_REGISTRY.find((p) => p.id === assetId);
    if (!part || !this.currentBlueprint) return null;
    if (part.isMultiLayer) return this.addMultiLayerWall(null, customPos, { rotationY, commit });
    const pos = { x: 0, y: this.getActiveFloorElevation(), z: 0, ...(customPos || {}) };
    const floors = this.getFloors();
    const comp = {
      id: newId(),
      assetId,
      position: { x: Number(pos.x.toFixed(2)), y: Number(pos.y.toFixed(2)), z: Number(pos.z.toFixed(2)) },
      rotation: { x: 0, y: Number(rotationY.toFixed(4)), z: 0 },
      scale: { x: 1, y: this._defaultScaleY(part, getFloorHeight(floors, getFloorAtElevation(floors, pos.y))), z: 1 },
      isHalfWall: !!part.isHalfWall,
      tint: null,
    };
    return this._admit(comp, commit);
  }

  _admit(comp, commit) {
    const list = this.currentBlueprint.blueprint.components;
    if (list.length >= MAX_COMPONENT_COUNT) { say(`Mehr als ${MAX_COMPONENT_COUNT} Bauteile fasst ein Bauplan nicht.`); return null; }
    list.push(comp);
    this._spawnComponentMesh(comp);
    this._applyFloorCutaway();
    if (!this.placementAssetId) this.selectComponent(comp.id);
    if (commit) { this.pushHistoryState(); G.audio?.play?.('ui_click'); }
    emit('workshop:componentAdded', { component: comp });
    return comp;
  }

  addMultiLayerWall(template = null, customPos = null, { rotationY = 0, commit = true } = {}) {
    if (!this.currentBlueprint) return null;
    const tpl = template || WallLayerManager.getAllTemplates()[0];
    const pos = { x: 0, y: this.getActiveFloorElevation(), z: 0, ...(customPos || {}) };
    return this._admit({
      id: newId(),
      assetId: 'part_multilayer_wall',
      wallTemplate: JSON.parse(JSON.stringify(tpl)),
      position: { x: Number(pos.x.toFixed(2)), y: Number(pos.y.toFixed(2)), z: Number(pos.z.toFixed(2)) },
      rotation: { x: 0, y: rotationY, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      tint: null,
    }, commit);
  }

  updateComponentWallTemplate(compId, newTemplate, pushHistory = true) {
    const comp = this.currentBlueprint?.blueprint.components.find((c) => c.id === compId);
    if (!comp) return null;
    comp.wallTemplate = JSON.parse(JSON.stringify(newTemplate));
    const old = this.componentNodes.get(compId);
    if (old) old.traverse((o) => o.geometry?.dispose());
    const n = this._respawn(comp);
    if (pushHistory) this.pushHistoryState();
    return n;
  }

  translateSelected(dx = 0, dy = 0, dz = 0) {
    const sel = this.getSelection();
    if (!sel.length) return;
    for (const c of sel) {
      const p = this._clampToPlot({ x: c.position.x + dx, y: Math.max(0, c.position.y + dy), z: c.position.z + dz });
      c.position = { x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)), z: Number(p.z.toFixed(2)) };
      this._placeNode(c);
    }
    this._afterTransform();
  }

  _afterTransform(commit = true) {
    this.updateSelectionBox();
    this._applyFloorCutaway();
    if (commit) this.pushHistoryState();
    emit('workshop:componentTransformed', { component: this.getSelectedComponent(), live: !commit });
  }

  /** Felder der ganzen Auswahl ändern und die Modelle nachziehen. `remake` baut sie neu (Farbe, Stil, anderes Bauteil). */
  editSelected(change, { remake = false, commit = true } = {}) {
    const sel = this.getSelection();
    if (!sel.length) return;
    for (const c of sel) { change(c); if (remake) this._respawn(c); else this._placeNode(c); }
    this._afterTransform(commit);
  }

  /** Das gewählte Bauteil gegen ein anderes tauschen; Lage, Drehung und Farbe bleiben. */
  swapSelected(assetId) {
    const part = PART_REGISTRY.find((p) => p.id === assetId);
    if (!part) return;
    const floors = this.getFloors();
    this.editSelected((c) => {
      c.assetId = assetId;
      c.isHalfWall = !!part.isHalfWall;
      delete c.wallTemplate;
      c.scale = { ...c.scale, y: this._defaultScaleY(part, getFloorHeight(floors, getFloorAtElevation(floors, c.position.y))) };
    }, { remake: true });
    emit('workshop:selectionChanged', { id: this.selectedComponentId });
  }

  setComponentHeight(height) {
    const comp = this.getSelectedComponent();
    if (comp) this.translateSelected(0, Math.max(0, height) - comp.position.y, 0);
  }

  /** Größe als Faktor. Wände behalten ihr Verhältnis zur Raumhöhe. */
  setComponentScale(value, commit = true) {
    const s = Math.max(0.25, Math.min(3, Number(value) || 1));
    this.editSelected((c) => {
      const k = s / (c.scale?.x || 1);
      c.scale = { x: s, y: Number(((c.scale?.y || 1) * k).toFixed(3)), z: Number(((c.scale?.z || 1) * k).toFixed(3)) };
    }, { commit });
  }

  rotateSelected(axis = 'y', angle = null) {
    const sel = this.getSelection();
    if (!sel.length) return;
    const step = angle !== null ? angle : this.rotSnap;
    if (axis === 'y' && sel.length > 1) {
      // Mehrere Teile drehen sich um ihre gemeinsame Mitte.
      const mx = sel.reduce((a, c) => a + c.position.x, 0) / sel.length, mz = sel.reduce((a, c) => a + c.position.z, 0) / sel.length;
      const cx = Math.round(mx * 2) / 2, cz = Math.round(mz * 2) / 2, cos = Math.cos(step), sin = Math.sin(step);
      for (const c of sel) {
        const x = c.position.x - cx, z = c.position.z - cz;
        c.position.x = Number((cx + x * cos + z * sin).toFixed(2));
        c.position.z = Number((cz - x * sin + z * cos).toFixed(2));
      }
    }
    for (const c of sel) {
      c.rotation = { x: 0, y: 0, z: 0, ...(c.rotation || {}) };
      c.rotation[axis] = Number(((c.rotation[axis] + step) % (Math.PI * 2)).toFixed(4));
      this._placeNode(c);
    }
    G.audio?.play?.('ui_click');
    this._afterTransform();
  }

  resetRotationSelected() {
    this.editSelected((c) => { c.rotation = { x: 0, y: 0, z: 0 }; });
  }

  setTintSelected(tintId) {
    this.editSelected((c) => { c.tint = tintId || null; }, { remake: true });
    G.audio?.play?.('ui_click');
  }

  duplicateSelected() {
    const d = this.gridSnap || 0.5;
    return this._insertCopies(this.getSelection(), { x: d, z: d });
  }

  copySelection() {
    const sel = this.getSelection();
    if (!sel.length) return;
    const from = this.getActiveFloorElevation();
    this._clipboard = { from, parts: JSON.parse(JSON.stringify(sel)) };
    say(`${sel.length} ${sel.length === 1 ? 'Bauteil' : 'Bauteile'} kopiert.`);
  }

  /** Kopien landen auf der gewählten Etage an derselben Stelle; auf derselben Etage um ein Raster versetzt. */
  pasteSelection() {
    if (!this._clipboard) return;
    const dy = this.getActiveFloorElevation() - this._clipboard.from, d = dy ? 0 : this.gridSnap || 0.5;
    this._insertCopies(this._clipboard.parts, { x: d, y: dy, z: d });
  }

  _insertCopies(list, shift) {
    if (!list.length || !this.currentBlueprint) return null;
    const fresh = list.map((c) => cloneComponent(c, shift));
    this.currentBlueprint.blueprint.components.push(...fresh);
    for (const c of fresh) this._spawnComponentMesh(c);
    this._applyFloorCutaway();
    this.selectMany(fresh.map((c) => c.id));
    this.pushHistoryState();
    G.audio?.play?.('ui_click');
    emit('workshop:componentAdded', { component: fresh[0] });
    return fresh[0];
  }

  deleteSelected() {
    if (!this.selection.size) return false;
    return this.removeComponents([...this.selection]);
  }

  removeComponents(ids) {
    const gone = new Set(ids);
    if (!gone.size || !this.currentBlueprint) return false;
    const bp = this.currentBlueprint.blueprint;
    bp.components = bp.components.filter((c) => !gone.has(c.id));
    for (const id of gone) {
      const n = this.componentNodes.get(id);
      if (n) { this.componentsGroup.remove(n); this.componentNodes.delete(id); }
      this.selection.delete(id);
    }
    this.selectedComponentId = [...this.selection].pop() || null;
    this.updateSelectionBox();
    this.pushHistoryState();
    G.audio?.play?.('world_demolish');
    emit('workshop:selectionChanged', { id: this.selectedComponentId });
    emit('workshop:componentDeleted');
    return true;
  }

  _refreshBlueprintStats() {
    if (!this.currentBlueprint) return;
    const comps = this.currentBlueprint.blueprint.components;
    this.currentBlueprint.blueprint.bounds = calculateBlueprintBounds(comps);
    this.currentBlueprint.blueprint.stats = calculateBlueprintStats(comps);
    if (G.events) {
      G.events.emit('workshop:statsChanged', {
        bounds: this.currentBlueprint.blueprint.bounds,
        stats: this.currentBlueprint.blueprint.stats,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // HISTORY & PERSISTENCE
  // ---------------------------------------------------------------------------
  _snapshot() {
    const b = this.currentBlueprint.blueprint;
    return JSON.stringify({ c: b.components, f: b.floors, e: b.entry, r: b.plotRadius, ss: b.styleSet, rs: b.roofStyle, sm: b.surfaceMix });
  }

  pushHistoryState() {
    if (!this.currentBlueprint) return;
    const snapshot = this._snapshot();
    if (this.historyIndex >= 0 && this.history[this.historyIndex] === snapshot) return;
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(snapshot);
    if (this.history.length > 80) this.history.shift();
    this.historyIndex = this.history.length - 1;
    this._refreshBlueprintStats();
    this._updateLamps();
    emit('workshop:historyChanged');
  }

  _restore(index) {
    const s = JSON.parse(this.history[index]);
    this.historyIndex = index;
    const b = this.currentBlueprint.blueprint;
    Object.assign(b, { components: s.c, floors: s.f, entry: s.e, plotRadius: s.r, styleSet: s.ss, roofStyle: s.rs, surfaceMix: s.sm });
    this.activeFloorIndex = Math.min(this.activeFloorIndex, this.getFloors().length - 1);
    this.rebuildAllComponents();
    this._rebuildPedestal(this.getPlotRadius());
    this._updateFloorIndicator();
    this._updateLamps();
    G.audio?.play?.('ui_click');
    emit('workshop:historyChanged');
    emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
    this._emitFloor();
  }

  _docState() {
    const m = this.currentBlueprint.metadata;
    return this._snapshot() + JSON.stringify([m.name, m.description, m.category, m.buildingSpec]);
  }

  markSaved() { this._savedState = this.currentBlueprint ? this._docState() : null; emit('workshop:dirtyChanged'); }
  isDirty() { return !!this.currentBlueprint && this._savedState !== this._docState(); }

  undo() {
    if (this.canUndo()) this._restore(this.historyIndex - 1);
  }

  redo() {
    if (this.canRedo()) this._restore(this.historyIndex + 1);
  }

  canUndo() { return this.historyIndex > 0; }
  canRedo() { return this.historyIndex < this.history.length - 1; }

  saveToLibrary() {
    if (!this.currentBlueprint) return { success: false, errors: ['Kein aktiver Bauplan'] };
    // Eine Kopie ablegen, sonst änderte jeder weitere Handgriff auch den gespeicherten Stand.
    const res = buildingLibrary.saveBlueprint(JSON.parse(JSON.stringify(this.currentBlueprint)));
    if (res.success) {
      this.markSaved();
      G.audio?.play?.('ui_open');
      emit('workshop:blueprintSaved', { blueprint: this.currentBlueprint });
    } else {
      G.audio?.play?.('ui_deny');
      say(`Speichern fehlgeschlagen: ${res.errors.join(', ')}`);
    }
    return res;
  }

  /** Vorlagen und offizielle Bauwerke als eigenen Entwurf weiterführen. */
  saveAsCopy(name) {
    const doc = JSON.parse(JSON.stringify(this.currentBlueprint));
    doc.id = `cbp_${Date.now()}_${Math.floor(Math.random() * 10000).toString(36)}`;
    doc.isOfficial = false;
    for (const k of ['isOfficial', 'officialBadge', 'originalId', 'edited', 'id']) delete doc.metadata[k];
    Object.assign(doc.metadata, { name: name || doc.metadata.name, visibility: 'private', createdAt: Date.now(), authorName: G.character?.name || 'Wanderer' });
    this.currentBlueprint = doc;
    return this.saveToLibrary();
  }

  /** Aufriss des Hauses von vorn oder der Seite auf eine Leinwand zeichnen (für das Etagenmenü). */
  drawElevation(canvas, { side = 'front', metres = 12, height = 12 } = {}) {
    const r = this.renderer;
    if (!r || !this.active) return;
    const w = canvas.width, h = canvas.height;
    if (!this._elevTarget || this._elevTarget.width !== w || this._elevTarget.height !== h) {
      this._elevTarget?.dispose();
      this._elevTarget = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
      this._elevTarget.texture.colorSpace = THREE.SRGBColorSpace;
    }
    const cam = this._elevCam || (this._elevCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200));
    cam.left = -metres / 2; cam.right = metres / 2; cam.bottom = 0; cam.top = height;
    cam.updateProjectionMatrix();
    cam.position.set(side === 'side' ? 80 : 0, 0, side === 'side' ? 0 : 80);
    cam.lookAt(0, 0, 0);
    const hide = [this.pedestalGroup, this.floorIndicatorGroup, this.entryIndicatorGroup, this.selectionBoxHelper, this.snapIndicator, this.placementGhost].filter((o) => o?.visible);
    const parts = this.componentsGroup.children.filter((n) => !n.visible);
    for (const o of hide) o.visible = false;
    for (const n of parts) n.visible = true;
    const bg = this.studioScene.background, auto = r.shadowMap.autoUpdate;
    this.studioScene.background = null;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this._elevTarget);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(this.studioScene, cam);
    const buf = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(this._elevTarget, 0, 0, w, h, buf);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = auto;
    this.studioScene.background = bg;
    for (const o of hide) o.visible = true;
    for (const n of parts) n.visible = false;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 0; i < img.data.length; i += 4) {
      // lineares Licht aus der Zieltextur in Bildschirmwerte, in der Farbe alter Tusche
      const a = img.data[i + 3];
      if (!a) continue;
      const l = Math.sqrt((img.data[i] * 0.35 + img.data[i + 1] * 0.5 + img.data[i + 2] * 0.15) / 255);
      img.data[i] = 60 + l * 165; img.data[i + 1] = 34 + l * 150; img.data[i + 2] = 14 + l * 118;
    }
    ctx.putImageData(img, 0, 0);
  }
}

export const buildingWorkshop = new BuildingWorkshopManager();
