// Building Workshop 3D Studio Controller
// Interactive 3D design studio for assembling modular architectural blueprints.
// Runs in its own dedicated Three.js WebGL scene and renderer with Smart Magnetic Snapping,
// Drag & Drop placement, surface elevation stacking, and full PBR asset loading.
import * as THREE from 'three';
import { G, setState } from '../core/G.js';
import {
  PART_REGISTRY,
  MATERIAL_PALETTES,
  applyTintToMesh,
  ARCHITECTURAL_STYLES,
  ROOF_STYLES,
  resolveComponentEffectivePart,
  resolveComponentStyleConfig,
  applyArchitecturalStyleToMesh,
  preloadArchitecturalTextures,
  resolvePartForStyle,
} from '../worldsys/buildingBlueprints.js';
import { cloneNode, loadKit, kit, preloadKits } from '../worldsys/common.js';
import {
  createEmptyBlueprint,
  calculateBlueprintBounds,
  calculateBlueprintStats,
  validateBlueprint,
  MAX_WORKSHOP_RADIUS,
  DEFAULT_FLOORS,
  getFloorElevation,
  getFloorHeight,
  getFloorAtElevation,
} from './blueprintSchema.js';
import { buildingLibrary } from './buildingLibrary.js';
import { calculateMagneticSnap } from './magneticSnap.js';
import { thumbnailService } from './thumbnailRenderer.js';
import { WallMeshBuilder } from './wallMeshBuilder.js';
import { WallLayerManager } from './wallLayers.js';
import { disposeHierarchy } from '../engine/disposal.js';

const safeRaf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(cb, 16);
const safeCaf = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : (id) => clearTimeout(id);

export class BuildingWorkshopManager {
  constructor() {
    this.active = false;
    this.canvas = null;
    this.renderer = null;

    this.currentBlueprint = null;
    this.selectedComponentId = null;

    // Floor management & Height Configuration
    this.activeFloorIndex = 0;
    this.floorCutawayMode = false;
    this.floorRingsVisible = true;
    this.pendingAutoMorph = null;

    // Snapping configuration
    this.gridSnap = 0.5;          // 0.25, 0.5, 1.0, 0 = off
    this.magneticSnap = true;     // Smart magnetic snap enabled
    this.enableStacking = true;   // Auto-stack on surfaces (tables, floors, walls)
    this.rotSnap = Math.PI / 12;  // 15° steps

    // Dedicated Three.js Studio Scene & Camera
    this.studioScene = new THREE.Scene();
    this.studioScene.background = new THREE.Color(0x0e1217);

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
    this.dragPreviewMesh = null;
    this.dragPreviewAssetId = null;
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
    this._boundOnKeyUp = this._onKeyUp.bind(this);
    this._boundOnContextMenu = (e) => e.preventDefault();
    this._boundOnResize = this.onResize.bind(this);
  }

  init() {
    // Preload all modular parts from PART_REGISTRY in background
    preloadArchitecturalTextures();
    this.preloadAllWorkshopParts();
  }

  /**
   * Preloads all unique 3D GLTF assets in PART_REGISTRY so they are cached in memory.
   */
  async preloadAllWorkshopParts() {
    const paths = [...new Set(PART_REGISTRY.map((p) => p.path).filter(Boolean))];
    try {
      await preloadKits(paths);
      if (this.active) {
        this.rebuildAllComponents();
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
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:actionbarChanged', { activeBarIndex: this.activeBarIndex });
    }
  }

  setActionbarSlot(barIndex, slotIndex, assetId) {
    const key = barIndex === 0 ? 'bar1' : 'bar2';
    if (!this.actionbars[key]) return;
    this.actionbars[key][slotIndex] = assetId;
    this._saveActionbars();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:actionbarChanged', { activeBarIndex: this.activeBarIndex });
    }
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
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
  }

  createNewBlueprint() {
    const doc = createEmptyBlueprint({
      name: 'Neuer Bauplan',
      category: 'housing',
      authorName: (typeof G !== 'undefined' && G.character?.name) || 'Wanderer',
    });
    this.currentBlueprint = doc;
    this.history = [];
    this.historyIndex = -1;
    this.pushHistoryState();
    this._rebuildPedestal(this.getPlotRadius());
    this.rebuildAllComponents();
    this.camTarget.set(0, 1.2, 0);
    this.camDistance = 9.0;
    this._updateCamera();
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_open');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:blueprintLoaded', { blueprint: this.currentBlueprint });
    }
    if (typeof G !== 'undefined' && G.ui?.toast) {
      G.ui.toast('Neuer leerer Bauplan erstellt!', 2.5);
    }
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

  _rebuildPedestal(radius = 12) {
    if (!this.pedestalGroup) return;
    while (this.pedestalGroup.children.length > 0) {
      const child = this.pedestalGroup.children[0];
      if (child.geometry) child.geometry.dispose();
      this.pedestalGroup.remove(child);
    }

    const r = Math.max(4, Number(radius) || 12);

    // 1. Solid circular architectural stone dais
    const daisGeo = new THREE.CylinderGeometry(r, r + 0.4, 0.4, 64);
    const daisMat = new THREE.MeshStandardMaterial({
      color: 0x1a212b,
      roughness: 0.85,
      metalness: 0.15,
    });
    const dais = new THREE.Mesh(daisGeo, daisMat);
    dais.position.y = -0.2;
    dais.receiveShadow = true;
    this.pedestalGroup.add(dais);

    // 2. Beveled gold / bronze rim trim
    const rimGeo = new THREE.TorusGeometry(r + 0.02, 0.08, 16, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x8a6a3b,
      metalness: 0.7,
      roughness: 0.35,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.01;
    this.pedestalGroup.add(rim);

    // 3. Shadow receiving plane at ground level
    const shadowGeo = new THREE.PlaneGeometry(r * 2.2, r * 2.2);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.45 });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = 0.005;
    shadowPlane.receiveShadow = true;
    this.pedestalGroup.add(shadowPlane);

    // 4. Subtle coordinate grid at y = 0.01
    const gridDiv = Math.max(8, Math.round(r * 2));
    const grid = new THREE.GridHelper(r * 1.8, gridDiv, 0xd4af37, 0x2e3846);
    grid.position.y = 0.01;
    if (grid.material) {
      grid.material.transparent = true;
      grid.material.opacity = 0.45;
      grid.material.depthWrite = false;
    }
    this.pedestalGroup.add(grid);

    // 5. Compass axis lines
    const crossMat = new THREE.LineBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0.65 });
    const crossPoints = [
      new THREE.Vector3(-r * 0.9, 0.012, 0), new THREE.Vector3(r * 0.9, 0.012, 0),
      new THREE.Vector3(0, 0.012, -r * 0.9), new THREE.Vector3(0, 0.012, r * 0.9),
    ];
    const crossGeo = new THREE.BufferGeometry().setFromPoints(crossPoints);
    const cross = new THREE.LineSegments(crossGeo, crossMat);
    this.pedestalGroup.add(cross);
  }

  getPlotRadius() {
    return this.currentBlueprint?.blueprint?.plotRadius || 12.0;
  }

  setPlotRadius(radius) {
    if (!this.currentBlueprint) return;
    const clamped = Math.max(4, Math.min(36, Number(radius) || 12));
    if (!this.currentBlueprint.blueprint) this.currentBlueprint.blueprint = {};
    this.currentBlueprint.blueprint.plotRadius = clamped;
    this._rebuildPedestal(clamped);
    this._updateFloorIndicator();
    this._updateEntryIndicator();
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:plotRadiusChanged', clamped);
    }
  }

  getFloorRingsVisible() {
    return this.floorRingsVisible !== false;
  }

  setFloorRingsVisible(vis) {
    this.floorRingsVisible = !!vis;
    this._updateFloorIndicator();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:floorRingsChanged', this.floorRingsVisible);
    }
  }

  toggleFloorRingsVisible() {
    this.setFloorRingsVisible(!this.getFloorRingsVisible());
    return this.floorRingsVisible;
  }

  _setupLights() {
    this.lightsGroup = new THREE.Group();

    // 1. Soft warm ambient illumination
    const amb = new THREE.AmbientLight(0xdde5ee, 0.95);
    this.lightsGroup.add(amb);

    // 2. Key light: warm directional sun
    const key = new THREE.DirectionalLight(0xfff3df, 1.85);
    key.position.set(12, 18, 12);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 60;
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    key.shadow.bias = -0.0005;
    key.shadow.radius = 2.5;
    this.lightsGroup.add(key);

    // 3. Fill light: cooler slate tone
    const fill = new THREE.DirectionalLight(0x7ba2c4, 0.8);
    fill.position.set(-12, 12, -8);
    this.lightsGroup.add(fill);

    // 4. Rim backlight: gold edge highlighter
    const rim = new THREE.DirectionalLight(0xd4af37, 0.9);
    rim.position.set(0, 14, -14);
    this.lightsGroup.add(rim);

    this.studioScene.add(this.lightsGroup);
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
    // Glowing cyan ring showing magnetic snap point
    const geo = new THREE.RingGeometry(0.18, 0.26, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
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

  _updateFloorIndicator() {
    if (!this.floorIndicatorGroup) return;

    while (this.floorIndicatorGroup.children.length > 0) {
      const c = this.floorIndicatorGroup.children[0];
      if (c.geometry) c.geometry.dispose();
      this.floorIndicatorGroup.remove(c);
    }

    if (!this.active || !this.getFloorRingsVisible()) {
      this.floorIndicatorGroup.visible = false;
      return;
    }

    const floors = this.getFloors();
    const plotR = this.getPlotRadius();
    this.floorIndicatorGroup.position.set(0, 0, 0);
    this.floorIndicatorGroup.visible = true;

    for (let i = 0; i < floors.length; i++) {
      const isCurrent = i === this.activeFloorIndex;
      const baseY = getFloorElevation(floors, i);
      const height = getFloorHeight(floors, i);
      const topY = Number((baseY + height).toFixed(2));

      // 1. Base Ring of the active floor (when > 0, or bright highlight on EG)
      if (isCurrent) {
        const baseRingGeo = new THREE.RingGeometry(plotR - 0.18, plotR + 0.04, 64);
        baseRingGeo.rotateX(-Math.PI / 2);
        const baseRingMat = new THREE.MeshBasicMaterial({
          color: 0xf5cd70,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
          depthTest: true,
        });
        const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
        baseRing.position.y = baseY + 0.015;
        baseRing.name = `floor_ring_base_${i}`;
        this.floorIndicatorGroup.add(baseRing);

        if (i > 0) {
          const grid = new THREE.GridHelper(plotR * 1.8, Math.max(8, Math.round(plotR * 2)), 0xf5cd70, 0x475569);
          grid.position.y = baseY + 0.01;
          grid.material.transparent = true;
          grid.material.opacity = 0.22;
          this.floorIndicatorGroup.add(grid);
        }

        // 2. Ceiling / Room-Height Ring of the active floor (moves immediately when room height changes!)
        const ceilRingGeo = new THREE.RingGeometry(plotR - 0.14, plotR + 0.02, 64);
        ceilRingGeo.rotateX(-Math.PI / 2);
        const ceilRingMat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
          depthTest: true,
        });
        const ceilRing = new THREE.Mesh(ceilRingGeo, ceilRingMat);
        ceilRing.position.y = topY;
        ceilRing.name = `floor_ring_ceiling_${i}`;
        this.floorIndicatorGroup.add(ceilRing);

        // 3. Half-Wall / Brüstung Guide Ring at 50% room height on active floor
        const halfRingGeo = new THREE.RingGeometry(plotR - 0.09, plotR - 0.03, 64);
        halfRingGeo.rotateX(-Math.PI / 2);
        const halfRingMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.25,
          depthTest: true,
        });
        const halfRing = new THREE.Mesh(halfRingGeo, halfRingMat);
        halfRing.position.y = Number((baseY + height * 0.5).toFixed(2));
        halfRing.name = `floor_ring_half_${i}`;
        this.floorIndicatorGroup.add(halfRing);

        // 4. Vertical Pillar Struts connecting Base Ring and Ceiling Ring at 4 cardinal points
        const pillarMat = new THREE.LineBasicMaterial({
          color: 0xf5cd70,
          transparent: true,
          opacity: 0.55,
        });
        const pr = plotR - 0.06;
        const pillarPts = [
          new THREE.Vector3(pr, baseY, 0), new THREE.Vector3(pr, topY, 0),
          new THREE.Vector3(-pr, baseY, 0), new THREE.Vector3(-pr, topY, 0),
          new THREE.Vector3(0, baseY, pr), new THREE.Vector3(0, topY, pr),
          new THREE.Vector3(0, baseY, -pr), new THREE.Vector3(0, topY, -pr),
        ];
        const pillarGeo = new THREE.BufferGeometry().setFromPoints(pillarPts);
        const pillars = new THREE.LineSegments(pillarGeo, pillarMat);
        this.floorIndicatorGroup.add(pillars);
      } else {
        // Inactive floor reference ring at its ceiling / next floor's base
        const refRingGeo = new THREE.RingGeometry(plotR - 0.10, plotR - 0.02, 64);
        refRingGeo.rotateX(-Math.PI / 2);
        const refRingMat = new THREE.MeshBasicMaterial({
          color: i < this.activeFloorIndex ? 0x8a6a3b : 0x64748b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.28,
          depthTest: true,
        });
        const refRing = new THREE.Mesh(refRingGeo, refRingMat);
        refRing.position.y = topY;
        refRing.name = `floor_ring_ref_${i}`;
        this.floorIndicatorGroup.add(refRing);
      }
    }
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

  setEntryConfig(cfg = {}) {
    if (!this.currentBlueprint?.blueprint) return;
    const cur = this.getEntryConfig();
    this.currentBlueprint.blueprint.entry = { ...cur, ...cfg };
    this._updateEntryIndicator();
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:entryChanged', this.currentBlueprint.blueprint.entry);
    }
  }

  setEntryDirection(angleRad) {
    this.setEntryConfig({ direction: Number(angleRad) || 0 });
  }

  setEntryPoint(x, z) {
    const cur = this.getEntryConfig();
    this.setEntryConfig({
      point: { x: Number(x) || 0, y: 0, z: Number(z) || 0 },
    });
  }

  setSpawnPoint(x, z) {
    const cur = this.getEntryConfig();
    this.setEntryConfig({
      spawnPoint: { x: Number(x) || 0, y: 0, z: Number(z) || 0 },
    });
  }

  toggleEntryVisible() {
    const cur = this.getEntryConfig();
    this.setEntryConfig({ visible: !cur.visible });
  }

  autoDetectEntryFromDoors() {
    if (!this.currentBlueprint?.blueprint) return false;
    const comps = this.currentBlueprint.blueprint.components || [];
    let bestDoor = null;
    let bestY = Infinity;
    for (const c of comps) {
      const part = PART_REGISTRY.find((p) => p.id === c.assetId);
      const isDoor = (part && (
        (part.family && part.family.includes('door')) ||
        (part.id && part.id.includes('door')) ||
        (part.category === 'structure' && part.id.includes('door')) ||
        (part.name && part.name.toLowerCase().includes('tür')) ||
        (part.name && part.name.toLowerCase().includes('tor'))
      ));
      if (isDoor) {
        const py = c.position?.y || 0;
        if (py < bestY) {
          bestY = py;
          bestDoor = c;
        }
      }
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

  _updateEntryIndicator() {
    if (!this.entryIndicatorGroup) return;

    while (this.entryIndicatorGroup.children.length > 0) {
      const c = this.entryIndicatorGroup.children[0];
      if (c.geometry) c.geometry.dispose();
      this.entryIndicatorGroup.remove(c);
    }

    if (!this.active) {
      this.entryIndicatorGroup.visible = false;
      return;
    }

    const entry = this.getEntryConfig();
    if (entry.visible === false) {
      this.entryIndicatorGroup.visible = false;
      return;
    }

    this.entryIndicatorGroup.visible = true;
    const plotR = this.getPlotRadius();
    const dir = entry.direction || 0;
    const ep = entry.point || { x: 0, y: 0, z: 3.5 };
    const sp = entry.spawnPoint || { x: 0, y: 0, z: 5.5 };

    // 1. DIRECTION ARROW / CHEVRON ON DAIS PERIMETER
    const arrowDist = plotR * 0.92;
    const arrX = Math.sin(dir) * arrowDist;
    const arrZ = Math.cos(dir) * arrowDist;

    const chevronGroup = new THREE.Group();
    chevronGroup.position.set(arrX, 0.02, arrZ);
    chevronGroup.rotation.y = dir + Math.PI;

    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.7);
    arrowShape.lineTo(0.5, -0.4);
    arrowShape.lineTo(0.2, -0.25);
    arrowShape.lineTo(0.2, -0.7);
    arrowShape.lineTo(-0.2, -0.7);
    arrowShape.lineTo(-0.2, -0.25);
    arrowShape.lineTo(-0.5, -0.4);
    arrowShape.closePath();

    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(-Math.PI / 2);

    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xf5cd70,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
    });
    const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat);
    chevronGroup.add(arrowMesh);

    // Glowing arc on the rim
    const arcGeo = new THREE.RingGeometry(plotR - 0.28, plotR + 0.05, 32, 1, dir - 0.35, 0.7);
    arcGeo.rotateX(-Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    this.entryIndicatorGroup.add(arcMesh);
    this.entryIndicatorGroup.add(chevronGroup);

    // 2. ENTRY THRESHOLD MARKER (Türschwelle / Eintritt)
    const entryRingGeo = new THREE.RingGeometry(0.35, 0.48, 32);
    entryRingGeo.rotateX(-Math.PI / 2);
    const entryRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const entryRing = new THREE.Mesh(entryRingGeo, entryRingMat);
    entryRing.position.set(ep.x, 0.025, ep.z);

    const threshShape = new THREE.Shape();
    threshShape.moveTo(-0.35, -0.12);
    threshShape.lineTo(0.35, -0.12);
    threshShape.lineTo(0.35, 0.12);
    threshShape.lineTo(-0.35, 0.12);
    threshShape.closePath();
    const threshGeo = new THREE.ShapeGeometry(threshShape);
    threshGeo.rotateX(-Math.PI / 2);
    const threshMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthTest: false,
    });
    const threshMesh = new THREE.Mesh(threshGeo, threshMat);
    threshMesh.position.set(ep.x, 0.026, ep.z);
    threshMesh.rotation.y = dir;
    this.entryIndicatorGroup.add(entryRing);
    this.entryIndicatorGroup.add(threshMesh);

    // 3. DE/SPAWN BEACON POINT (Dorfbewohner Ankunft / Abgang)
    const spawnRingGeo = new THREE.RingGeometry(0.35, 0.52, 32);
    spawnRingGeo.rotateX(-Math.PI / 2);
    const spawnRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const spawnRing = new THREE.Mesh(spawnRingGeo, spawnRingMat);
    spawnRing.position.set(sp.x, 0.025, sp.z);

    const pillarGeo = new THREE.CylinderGeometry(0.24, 0.38, 1.8, 16, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
    pillarMesh.position.set(sp.x, 0.9, sp.z);

    const capGeo = new THREE.CircleGeometry(0.24, 16);
    capGeo.rotateX(-Math.PI / 2);
    const capMat = new THREE.MeshBasicMaterial({
      color: 0xa7f3d0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
      depthTest: false,
    });
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.set(sp.x, 1.8, sp.z);

    this.entryIndicatorGroup.add(spawnRing);
    this.entryIndicatorGroup.add(pillarMesh);
    this.entryIndicatorGroup.add(capMesh);

    // 4. CONNECTING GUIDELINE FROM SPAWN TO ENTRY
    const pathPts = [
      new THREE.Vector3(sp.x, 0.028, sp.z),
      new THREE.Vector3(ep.x, 0.028, ep.z),
    ];
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
    const pathMat = new THREE.LineDashedMaterial({
      color: 0x6ee7b7,
      dashSize: 0.3,
      gapSize: 0.15,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    const pathLine = new THREE.Line(pathGeo, pathMat);
    pathLine.computeLineDistances();
    this.entryIndicatorGroup.add(pathLine);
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
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:floorChanged', {
        floorIndex: this.activeFloorIndex,
        floor: this.getActiveFloor(),
        elevation: this.getActiveFloorElevation(),
      });
    }
  }

  setFloorHeight(floorIndex, newHeight) {
    const floors = this.getFloors();
    if (!floors[floorIndex]) return;
    const oldHeight = Number(floors[floorIndex].height || 3.0);
    const clamped = Math.max(1.5, Math.min(6.0, Math.round(newHeight * 10) / 10));
    const deltaH = Number((clamped - oldHeight).toFixed(3));
    const floorBaseY = getFloorElevation(floors, floorIndex);
    const oldCeilingY = Number((floorBaseY + oldHeight).toFixed(2));
    const oldHalfWallTopY = Number((floorBaseY + oldHeight * 0.5).toFixed(2));

    floors[floorIndex].height = clamped;

    // Automatically adapt wall/stair/door heights on this floor AND shift all upper floors & roofs!
    if (Math.abs(deltaH) > 0.001 && this.currentBlueprint?.blueprint?.components) {
      for (const comp of this.currentBlueprint.blueprint.components) {
        const part = PART_REGISTRY.find((p) => p.id === comp.assetId);
        const node = this.componentNodes.get(comp.id);
        const compY = Number(comp.position?.y || 0);

        // 1. Components sitting on this floor: scale vertical structures (walls, corners, stairs) to match new room height
        if (Math.abs(compY - floorBaseY) < 0.25) {
          const isVerticalStructure =
            part?.category === 'wall' ||
            part?.category === 'stairs' ||
            part?.id?.includes('doorframe');
          if (isVerticalStructure) {
            const isHalf = !!(part?.isHalfWall || comp.isHalfWall);
            const nextScaleY = Number(((clamped / 3.0) * (isHalf ? 0.5 : 1.0)).toFixed(3));
            comp.scale = comp.scale || { x: 1, y: 1, z: 1 };
            comp.scale.y = nextScaleY;
            if (node) {
              node.scale.y = nextScaleY;
            }
          }
        } else if (compY >= oldCeilingY - 0.2) {
          // 2. All components on upper floors OR roofs resting on the ceiling of this floor: shift vertically by deltaH
          comp.position.y = Number(Math.max(0, compY + deltaH).toFixed(2));
          if (node) {
            node.position.y = comp.position.y;
          }
        } else if (part?.category === 'roof' && Math.abs(compY - oldHalfWallTopY) < 0.2) {
          // 3. Roofs resting on half-walls of this floor: shift by 50% of deltaH
          comp.position.y = Number(Math.max(0, compY + deltaH * 0.5).toFixed(2));
          if (node) {
            node.position.y = comp.position.y;
          }
        }
      }
    }

    this.pushHistoryState();
    this._updateFloorIndicator();
    this._applyFloorCutaway();
    this.updateSelectionBox();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:floorChanged', {
        floorIndex: this.activeFloorIndex,
        floor: this.getActiveFloor(),
        elevation: this.getActiveFloorElevation(),
      });
    }
  }

  addFloor() {
    const floors = this.getFloors();
    const nextIdx = floors.length;
    const name = nextIdx === 3 ? 'Dachgeschoss (DG)' : `${nextIdx}. Obergeschoss (${nextIdx}. OG)`;
    floors.push({ id: `floor_${nextIdx}`, name, height: 2.8 });
    this.setActiveFloor(nextIdx);
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.ui) {
      G.ui.toast(`Neue Etage hinzugefügt: ${name}`, 2.0);
    }
  }

  removeTopFloor() {
    const floors = this.getFloors();
    if (floors.length <= 1) return;
    const removed = floors.pop();
    if (this.activeFloorIndex >= floors.length) {
      this.setActiveFloor(floors.length - 1);
    } else {
      this._updateFloorIndicator();
      this._applyFloorCutaway();
    }
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.ui) {
      G.ui.toast(`Etage entfernt: ${removed.name}`, 2.0);
    }
  }

  setFloorCutawayMode(enabled) {
    this.floorCutawayMode = !!enabled;
    this._applyFloorCutaway();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:floorCutawayToggled', { cutaway: this.floorCutawayMode });
    }
    if (typeof G !== 'undefined' && G.ui) {
      G.ui.toast(this.floorCutawayMode ? 'Etagenfilter: OBERGESCHOSSE AUSGEBLENDET' : 'Etagenfilter: ALLE ETAGEN SICHTBAR', 1.8);
    }
  }

  toggleFloorCutaway() {
    this.setFloorCutawayMode(!this.floorCutawayMode);
  }

  _applyFloorCutaway() {
    if (!this.currentBlueprint?.blueprint?.components) return;
    const cutoffY = this.getActiveFloorElevation() + this.getActiveFloorHeight() - 0.05;

    for (const comp of this.currentBlueprint.blueprint.components) {
      const node = this.componentNodes.get(comp.id);
      if (!node) continue;

      const isAbove = comp.position.y >= cutoffY;
      node.traverse((child) => {
        if (child.isMesh && child.material) {
          if (this.floorCutawayMode && isAbove) {
            if (!child._isCutawayCloned) {
              child.material = Array.isArray(child.material)
                ? child.material.map((m) => m.clone())
                : child.material.clone();
              child._isCutawayCloned = true;
            }
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              m.transparent = true;
              m.opacity = 0.12;
            }
            child.visible = true;
          } else {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of mats) {
              m.opacity = 1.0;
              m.transparent = false;
            }
            child.visible = true;
          }
        }
      });
    }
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
      this.renderer.setClearColor(0x0e1217, 1);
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
      if (typeof G !== 'undefined' && G.save && G.character) {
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
    window.addEventListener('keyup', this._boundOnKeyUp);
    window.addEventListener('resize', this._boundOnResize);

    this.onResize();
  }

  onResize() {
    if (!this.canvas || !this.renderer) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const width = Math.max(100, Math.floor(rect.width));
    const height = Math.max(100, Math.floor(rect.height));

    this.studioCamera.aspect = width / height;
    this.studioCamera.updateProjectionMatrix();

    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this._updateCamera();
    if (this.active) {
      this.renderer.render(this.studioScene, this.studioCamera);
    }
  }

  /**
   * Called on every game loop frame from worldsys.
   * Keeps workshop reactive without throwing unhandled TypeErrors.
   */
  update(dt = 0.016) {
    if (!this.active) return;
    if (this.ghostMesh && this.ghostMesh.visible) {
      this._ghostPulse = (this._ghostPulse || 0) + (dt || 0.016) * 4;
      if (this.ghostMesh.material && this.ghostMesh.material.opacity !== undefined) {
        this.ghostMesh.material.opacity = 0.65 + Math.sin(this._ghostPulse) * 0.15;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // LIFECYCLE: OPEN & CLOSE
  // ---------------------------------------------------------------------------
  async openWorkshop(blueprintOrId = null) {
    if (this.active) {
      if (blueprintOrId) {
        let nextDoc = typeof blueprintOrId === 'object' && blueprintOrId.id ? blueprintOrId : buildingLibrary.getById(blueprintOrId);
        if (nextDoc) {
          this.currentBlueprint = JSON.parse(JSON.stringify(nextDoc));
          this.history = [];
          this.historyIndex = -1;
          this.pushHistoryState();

          // Reset floor active state and cutaway
          this.activeFloorIndex = 0;
          this.floorCutawayMode = false;
          this._rebuildPedestal(this.getPlotRadius());
          this._updateFloorIndicator();
          this._applyFloorCutaway();

          // Preload parts belonging to this blueprint in advance
          const bpPaths = (this.currentBlueprint.blueprint?.components || [])
            .map((c) => PART_REGISTRY.find((p) => p.id === c.assetId)?.path)
            .filter(Boolean);
          this._autoFramePending = true;
          if (bpPaths.length > 0) {
            preloadKits(bpPaths).then(() => {
              if (!this.active) return;
              this.rebuildAllComponents();
              if (this._autoFramePending) this.frameWholeBuilding();
            }).catch(() => {});
          }

          this.selectedComponentId = null;
          this.rebuildAllComponents();
          this.frameWholeBuilding();
          if (typeof G !== 'undefined' && G.events) {
            G.events.emit('workshop:blueprintLoaded', { blueprint: this.currentBlueprint });
          }
        }
      }
      return;
    }
    this.active = true;

    this._openedFromTitle = (typeof G !== 'undefined' && (G.state === 'menu' || !G.character));
    this._wasBuildModeActive = !!(typeof G !== 'undefined' && G.buildMode?.active);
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
        authorName: (typeof G !== 'undefined' && G.character?.name) || 'Wanderer',
      });
    }

    this.currentBlueprint = JSON.parse(JSON.stringify(doc));
    this.history = [];
    this.historyIndex = -1;
    this.pushHistoryState();

    // Reset floor active state
    this.activeFloorIndex = 0;
    this.floorCutawayMode = false;
    this._rebuildPedestal(this.getPlotRadius());
    this._updateFloorIndicator();
    this._applyFloorCutaway();

    // Preload parts belonging to this blueprint in advance
    const bpPaths = (this.currentBlueprint.blueprint?.components || [])
      .map((c) => PART_REGISTRY.find((p) => p.id === c.assetId)?.path)
      .filter(Boolean);
    this._autoFramePending = true;
    if (bpPaths.length > 0) {
      preloadKits(bpPaths).then(() => {
        if (!this.active) return;
        this.rebuildAllComponents();
        if (this._autoFramePending) this.frameWholeBuilding();
      }).catch(() => {});
    }

    this.rebuildAllComponents();

    this.camAzimuth = Math.PI * 0.25;
    this.camElevation = 0.52;
    this.frameWholeBuilding();

    safeRaf(() => {
      this.onResize();
      // The aspect ratio is only known once the canvas is laid out: fit again with the real one.
      if (this._autoFramePending) this.frameWholeBuilding();
    });

    this._startRenderLoop();

    // Start gentle, decoupled background thumbnail processing
    thumbnailService.startBackgroundProcessing();

    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:opened', { blueprint: this.currentBlueprint });
    }
  }

  closeWorkshop() {
    if (!this.active) return;
    this.active = false;

    this._stopRenderLoop();
    this.selectComponent(null);
    this.endDragPreview();
    this.endPlacementMode();

    if (typeof setState === 'function') {
      setState(this._prevState || (this._openedFromTitle ? 'menu' : 'playing'));
    }

    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:closed');
    }

    if (this._openedFromTitle) {
      if (typeof G !== 'undefined' && G.ui?.title) {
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
    this.updateSelectionBox();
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
    this._lastPointerX = e.clientX;
    this._lastPointerY = e.clientY;

    const norm = this._getNormalizedCoords(e);
    this.mouseNorm.set(norm.x, norm.y);
    this.raycaster.setFromCamera(this.mouseNorm, this.studioCamera);

    // Interactive Placement Mode (Item on cursor -> click to place in world)
    if (this.placementAssetId && this.placementGhost) {
      if (e.button === 0) {
        // Left click: place item exactly at ghost position & rotation
        const posX = this.placementGhost.position.x;
        const posY = this.placementGhost.position.y;
        const posZ = this.placementGhost.position.z;
        const rotY = this.placementRotation;

        const placed = this.addComponent(this.placementAssetId, { x: posX, y: posY, z: posZ });
        if (placed) {
          placed.rotation.y = rotY;
          const node = this.componentNodes.get(placed.id);
          if (node) node.rotation.y = rotY;
          this.selectComponent(placed.id);

          if (this.pendingAutoMorph) {
            const targetWall = this.currentBlueprint?.blueprint?.components?.find((c) => c.id === this.pendingAutoMorph.targetWallId);
            if (targetWall) {
              targetWall.assetId = this.pendingAutoMorph.newAssetId;
              const oldNode = this.componentNodes.get(targetWall.id);
              if (oldNode) {
                this.componentsGroup.remove(oldNode);
                this.componentNodes.delete(targetWall.id);
              }
              this._spawnComponentMesh(targetWall);
              if (typeof G !== 'undefined' && G.ui) {
                G.ui.toast('Wand automatisch mit passender Fenster-/Türöffnung angepasst!', 2.2);
              }
            }
            this.pendingAutoMorph = null;
          }

          if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
        }
        this.endPlacementMode();
        return;
      } else if (e.button === 2) {
        // Right click: cancel placement
        this.endPlacementMode();
        return;
      }
    }

    // Right click: orbit
    if (e.button === 2) {
      this._isOrbiting = true;
      return;
    }

    // Middle click or Shift + left click: pan
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      this._isPanning = true;
      return;
    }

    // Left click: select or drag component
    if (e.button === 0) {
      const hits = this.raycaster.intersectObjects(this.componentsGroup.children, true);
      if (hits.length > 0) {
        let hitObj = hits[0].object;
        while (hitObj && hitObj.parent && hitObj.parent !== this.componentsGroup) {
          if (hitObj.userData?.componentId) break;
          hitObj = hitObj.parent;
        }

        const compId = hitObj?.userData?.componentId;
        if (compId) {
          this.selectComponent(compId);
          const comp = this.getSelectedComponent();
          if (comp) {
            this._isDraggingComponent = true;
            this._dragStartPos.set(comp.position.x, comp.position.y, comp.position.z);
            this._dragPlane.set(new THREE.Vector3(0, 1, 0), -comp.position.y);

            const planeHit = new THREE.Vector3();
            if (this.raycaster.ray.intersectPlane(this._dragPlane, planeHit)) {
              this._dragOffset.copy(planeHit).sub(new THREE.Vector3(comp.position.x, comp.position.y, comp.position.z));
            } else {
              this._dragOffset.set(0, 0, 0);
            }
          }
          return;
        }
      }

      // Empty space: deselect & start orbit
      this.selectComponent(null);
      this._isOrbiting = true;
    }
  }

  _onPointerMove(e) {
    if (!this.active) return;
    const dx = e.clientX - this._lastPointerX;
    const dy = e.clientY - this._lastPointerY;
    this._lastPointerX = e.clientX;
    this._lastPointerY = e.clientY;

    // Interactive Placement Mode ghost update
    if (this.placementAssetId && this.placementGhost) {
      const norm = this._getNormalizedCoords(e);
      this.mouseNorm.set(norm.x, norm.y);
      this.raycaster.setFromCamera(this.mouseNorm, this.studioCamera);

      let posX = 0, posY = 0, posZ = 0;
      const hits = this.raycaster.intersectObjects(this.componentsGroup.children, true);
      if (hits.length > 0) {
        posX = hits[0].point.x;
        posY = Math.max(0, hits[0].point.y);
        posZ = hits[0].point.z;
      } else {
        const floorElev = this.getActiveFloorElevation();
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorElev);
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(plane, hitPt)) {
          posX = hitPt.x;
          posY = floorElev;
          posZ = hitPt.z;
        }
      }

      if (e.ctrlKey) {
        const curY = this.placementGhost.position.y;
        posY = Math.max(0, Math.min(15, curY - dy * 0.025));
      }

      if (this.magneticSnap) {
        const snap = calculateMagneticSnap({
          movingComp: { id: '__placement__', assetId: this.placementAssetId, position: { x: posX, y: posY, z: posZ } },
          targetPos: { x: posX, y: posY, z: posZ },
          allComponents: this.currentBlueprint?.blueprint?.components || [],
          componentNodes: this.componentNodes,
          snapThreshold: 0.55,
          enableMagnetic: true,
          enableStacking: !e.ctrlKey,
          activeFloorElevation: this.getActiveFloorElevation(),
          activeFloorHeight: this.getActiveFloorHeight(),
          activeFloorIndex: this.activeFloorIndex,
          currentStyleSet: this.currentBlueprint?.blueprint?.styleSet || 'fachwerk',
        });
        posX = snap.x;
        posY = snap.y;
        posZ = snap.z;
        if (snap.suggestedRotationY !== null) {
          this.placementRotation = snap.suggestedRotationY;
        }
        this.pendingAutoMorph = snap.autoMorph;

        if (this.snapIndicator) {
          if (snap.snapped) {
            this.snapIndicator.position.set(snap.x, snap.y + 0.02, snap.z);
            this.snapIndicator.visible = true;
          } else {
            this.snapIndicator.visible = false;
          }
        }
      } else if (this.gridSnap > 0) {
        posX = Math.round(posX / this.gridSnap) * this.gridSnap;
        posZ = Math.round(posZ / this.gridSnap) * this.gridSnap;
        if (this.snapIndicator) this.snapIndicator.visible = false;
      }

      const dist = Math.hypot(posX, posZ);
      if (dist > MAX_WORKSHOP_RADIUS) {
        const ratio = MAX_WORKSHOP_RADIUS / dist;
        posX *= ratio;
        posZ *= ratio;
      }

      this.placementGhost.position.set(Number(posX.toFixed(2)), Number(posY.toFixed(2)), Number(posZ.toFixed(2)));
      this.placementGhost.rotation.y = this.placementRotation;
      this.placementGhost.visible = true;
      return;
    }

    if (this._isDraggingComponent) {
      const norm = this._getNormalizedCoords(e);
      this.mouseNorm.set(norm.x, norm.y);
      this.raycaster.setFromCamera(this.mouseNorm, this.studioCamera);

      const comp = this.getSelectedComponent();
      const node = this.componentNodes.get(this.selectedComponentId);
      if (!comp || !node) return;

      let targetX = comp.position.x;
      let targetY = comp.position.y;
      let targetZ = comp.position.z;

      // 1. Height manipulation: If Ctrl held, mouse vertical motion adjusts Y-elevation
      if (e.ctrlKey) {
        targetY = Math.max(0, Math.min(15, targetY - dy * 0.025));
      } else {
        // Auto-surface detection: Raycast against other components for stacking
        const planeHit = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(this._dragPlane, planeHit)) {
          targetX = planeHit.x - this._dragOffset.x;
          targetZ = planeHit.z - this._dragOffset.z;
        }

        // Check if cursor is over another structure surface (e.g. table top, floor, wall ledge)
        if (this.enableStacking) {
          const hits = this.raycaster.intersectObjects(this.componentsGroup.children, true);
          const surfaceHit = hits.find((h) => {
            let o = h.object;
            while (o && o.parent && o.parent !== this.componentsGroup) o = o.parent;
            return o && o.userData?.componentId !== comp.id;
          });
          if (surfaceHit) {
            targetY = Math.max(0, Number(surfaceHit.point.y.toFixed(2)));
          }
        }
      }

      // 2. Smart Magnetic Snapping
      if (this.magneticSnap) {
        const snap = calculateMagneticSnap({
          movingComp: comp,
          targetPos: { x: targetX, y: targetY, z: targetZ },
          allComponents: this.currentBlueprint.blueprint.components,
          componentNodes: this.componentNodes,
          snapThreshold: 0.55,
          enableMagnetic: true,
          enableStacking: !e.ctrlKey,
          activeFloorElevation: this.getActiveFloorElevation(),
          activeFloorHeight: this.getActiveFloorHeight(),
          activeFloorIndex: this.activeFloorIndex,
          currentStyleSet: this.currentBlueprint?.blueprint?.styleSet || 'fachwerk',
        });

        targetX = snap.x;
        targetY = snap.y;
        targetZ = snap.z;

        if (snap.suggestedRotationY !== null) {
          comp.rotation.y = snap.suggestedRotationY;
          if (node) node.rotation.y = snap.suggestedRotationY;
        }

        if (this.snapIndicator) {
          if (snap.snapped) {
            this.snapIndicator.position.set(snap.x, snap.y + 0.02, snap.z);
            this.snapIndicator.visible = true;
          } else {
            this.snapIndicator.visible = false;
          }
        }
      } else if (this.gridSnap > 0) {
        targetX = Math.round(targetX / this.gridSnap) * this.gridSnap;
        targetZ = Math.round(targetZ / this.gridSnap) * this.gridSnap;
        if (this.snapIndicator) this.snapIndicator.visible = false;
      }

      // 3. Clamp to 20m creative radius
      const dist = Math.hypot(targetX, targetZ);
      if (dist > MAX_WORKSHOP_RADIUS) {
        const ratio = MAX_WORKSHOP_RADIUS / dist;
        targetX *= ratio;
        targetZ *= ratio;
      }

      comp.position.x = Number(targetX.toFixed(2));
      comp.position.y = Number(targetY.toFixed(2));
      comp.position.z = Number(targetZ.toFixed(2));

      node.position.set(comp.position.x, comp.position.y, comp.position.z);
      this.updateSelectionBox();

      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:componentTransformed', { component: comp });
      }
      return;
    }

    if (this._isOrbiting || this._isPanning) {
      // The user took over the camera: don't re-frame when late-loading parts arrive.
      this._autoFramePending = false;
    }

    if (this._isOrbiting) {
      this.camAzimuth -= dx * 0.008;
      this.camElevation += dy * 0.008;
      this.camElevation = Math.max(0.08, Math.min(1.48, this.camElevation));
      this._updateCamera();
      return;
    }

    if (this._isPanning) {
      const panSpeed = 0.0025 * this.camDistance;
      const cosA = Math.cos(this.camAzimuth);
      const sinA = Math.sin(this.camAzimuth);

      this.camTarget.x += (-dx * cosA - dy * sinA * Math.sin(this.camElevation)) * panSpeed;
      this.camTarget.z += (dx * sinA - dy * cosA * Math.sin(this.camElevation)) * panSpeed;
      this._updateCamera();
    }
  }

  _onPointerUp() {
    if (!this.active) return;
    if (this.snapIndicator) this.snapIndicator.visible = false;

    if (this._isDraggingComponent) {
      const comp = this.getSelectedComponent();
      if (comp) {
        const moved =
          Math.hypot(comp.position.x - this._dragStartPos.x, comp.position.z - this._dragStartPos.z) > 0.01 ||
          Math.abs(comp.position.y - this._dragStartPos.y) > 0.01;
        if (moved) {
          this.pushHistoryState();
          if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
        }
      }
      this._isDraggingComponent = false;
    }
    this._isOrbiting = false;
    this._isPanning = false;
  }

  _onWheel(e) {
    if (!this.active) return;
    e.preventDefault();
    this.camDistance += e.deltaY * 0.012;
    this.camDistance = Math.max(3.0, Math.min(this.camMaxDistance || 30.0, this.camDistance));
    this._autoFramePending = false;
    this._updateCamera();
  }

  _onKeyDown(e) {
    if (!this.active) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'Control') {
      this.isCtrlPressed = true;
    }

    // Alt: Toggle Actionbar deck (Bar 1 <-> Bar 2)
    if (e.key === 'Alt') {
      e.preventDefault();
      this.toggleActionbar();
      if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
      return;
    }

    // Number keys 1-9, 0: Quick-Select / Place Actionbar Slot
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      const slotIdx = e.key === '0' ? 9 : parseInt(e.key, 10) - 1;
      this.triggerActionbarSlot(slotIdx);
      return;
    }

    // Keys while in Placement Mode
    if (this.placementAssetId) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.endPlacementMode();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.placementRotation = (this.placementRotation + (e.shiftKey ? -this.rotSnap : this.rotSnap)) % (Math.PI * 2);
        if (this.placementGhost) this.placementGhost.rotation.y = this.placementRotation;
        return;
      }
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      // Let active modals (Catalog, Library, etc.) intercept Escape first
      if (typeof G !== 'undefined' && G.events) {
        let handled = false;
        G.events.emit('workshop:escape', { preventDefault: () => { handled = true; } });
        if (handled) return;
      }
      if (this.selectedComponentId) {
        this.selectComponent(null);
      } else {
        this.closeWorkshop();
      }
      return;
    }

    // B / K: Baumenü / Bauteilkatalog toggeln
    if (!e.ctrlKey && !e.metaKey && (e.key === 'b' || e.key === 'B' || e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:toggleCatalog');
      }
      return;
    }

    // Strg + N: Neuer Bauplan
    if (e.ctrlKey && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      this.createNewBlueprint();
      return;
    }

    // L / Strg + O: Bibliothek öffnen
    if ((e.ctrlKey && (e.key === 'o' || e.key === 'O')) || (!e.ctrlKey && (e.key === 'l' || e.key === 'L'))) {
      e.preventDefault();
      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:openLibrary');
      }
      return;
    }

    if (e.ctrlKey && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
      return;
    }

    if (e.ctrlKey && (e.key === 'y' || e.key === 'Y')) {
      e.preventDefault();
      this.redo();
      return;
    }

    if (e.ctrlKey && (e.key === 's' || e.key === 'S')) {
      e.preventDefault();
      this.saveToLibrary();
      return;
    }

    if (e.ctrlKey && (e.key === 'd' || e.key === 'D')) {
      e.preventDefault();
      this.duplicateSelected();
      return;
    }

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      this.rotateSelected('y', e.shiftKey ? -this.rotSnap : this.rotSnap);
      return;
    }

    if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      this.toggleMagneticSnap();
      return;
    }

    if (e.key === 'PageUp') {
      e.preventDefault();
      this.setActiveFloor(this.activeFloorIndex + 1);
      return;
    }

    if (e.key === 'PageDown') {
      e.preventDefault();
      this.setActiveFloor(this.activeFloorIndex - 1);
      return;
    }

    if (e.key === 'x' || e.key === 'X') {
      e.preventDefault();
      this.toggleFloorCutaway();
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.deleteSelected();
      return;
    }

    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      this.focusSelectedOrCenter();
    }
  }

  _onKeyUp(e) {
    if (e.key === 'Control') {
      this.isCtrlPressed = false;
    }
  }

  toggleMagneticSnap() {
    this.magneticSnap = !this.magneticSnap;
    if (typeof G !== 'undefined' && G.ui?.toast) {
      G.ui.toast(this.magneticSnap ? 'Magnet-Snap: AKTIVIERT' : 'Magnet-Snap: DEAKTIVIERT', 1.8);
    }
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:snapToggled', { magneticSnap: this.magneticSnap });
    }
  }

  focusSelectedOrCenter() {
    const comp = this.getSelectedComponent();
    if (comp) {
      this.camTarget.set(comp.position.x, comp.position.y + 1.0, comp.position.z);
      this._updateCamera();
    } else {
      this.frameWholeBuilding();
    }
  }

  /**
   * Fits the studio camera to the whole building, measured from the meshes actually in the scene
   * (falls back to the blueprint's stored bounds while parts are still loading). Keeps the current
   * orbit angles and also widens the zoom limit so large castles can be seen in full.
   */
  frameWholeBuilding() {
    const box = new THREE.Box3();
    if (this.componentsGroup && this.componentsGroup.children.length > 0) {
      this.componentsGroup.updateMatrixWorld(true);
      box.setFromObject(this.componentsGroup);
    }
    if (box.isEmpty()) {
      const b = this.currentBlueprint?.blueprint?.bounds || {};
      const r = b.radius || 2;
      const h = b.height || 3;
      box.set(new THREE.Vector3(-r, 0, -r), new THREE.Vector3(r, h, r));
    }

    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(1.5, sphere.radius);

    const cam = this.studioCamera;
    const vFov = THREE.MathUtils.degToRad(cam?.fov || 45);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (cam?.aspect || 16 / 9));
    const fitFov = Math.min(vFov, hFov);
    // Distance at which the bounding sphere fits the narrower field of view, plus a margin for the UI panels.
    const fitDistance = (radius / Math.sin(fitFov / 2)) * 1.12;

    this.camMaxDistance = Math.max(30, fitDistance * 2);
    this.camTarget.copy(sphere.center);
    this.camTarget.y = Math.max(0.6, sphere.center.y);
    this.camDistance = Math.max(4.0, Math.min(this.camMaxDistance, fitDistance));
    this._updateCamera();
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE PLACEMENT MODE (Pick from catalog -> Click on 3D stage to place)
  // ---------------------------------------------------------------------------
  startPlacementMode(assetId) {
    if (!assetId || !this.currentBlueprint) return;
    this.endPlacementMode();

    const basePart = PART_REGISTRY.find((p) => p.id === assetId);
    if (!basePart) return;

    const bp = this.currentBlueprint?.blueprint;
    const tempComp = { assetId, styleOverride: null };
    const part = resolveComponentEffectivePart(tempComp, bp) || basePart;

    this.placementAssetId = assetId;
    this.placementRotation = 0;
    this.selectComponent(null);

    // Preload kit if needed
    const assetPath = part.path || part.glb;
    if (assetPath) loadKit(assetPath);

    let ghost = cloneNode(part.node || null, assetPath);
    if (!ghost) {
      ghost = this._createLoadingPlaceholder(part);
    }

    const styleConfig = resolveComponentStyleConfig(tempComp, bp);
    const isRoof = part.category === 'roof' && !part.family?.startsWith('roof_overhang');
    const roofStyleId = isRoof ? (bp?.roofStyle || 'ziegel') : null;
    if (styleConfig || roofStyleId) {
      applyArchitecturalStyleToMesh(ghost, styleConfig, roofStyleId);
    }

    // Scale ghost wall/stairs to active floor height & half-wall status
    if (basePart.category === 'wall' || basePart.category === 'stairs') {
      const floorH = this.getActiveFloorHeight();
      const halfFactor = basePart.isHalfWall ? 0.5 : 1.0;
      ghost.scale.y = Number(((floorH / 3.0) * halfFactor).toFixed(3));
    }

    ghost.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
        o.material.opacity = 0.72;
      }
    });

    this.placementGhost = ghost;
    this.placementGhost.visible = false;
    this.studioScene.add(this.placementGhost);

    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:placementStarted', { assetId, part });
    }
  }

  endPlacementMode() {
    if (this.placementGhost) {
      this.studioScene.remove(this.placementGhost);
      this.placementGhost = null;
    }
    this.placementAssetId = null;
    if (this.snapIndicator) this.snapIndicator.visible = false;

    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:placementEnded');
    }
  }

  // ---------------------------------------------------------------------------
  // DRAG & DROP FROM CATALOG DIRECTLY ONTO 3D CANVAS
  // ---------------------------------------------------------------------------
  startDragPreview(assetId) {
    this.dragPreviewAssetId = assetId;
    const basePart = PART_REGISTRY.find((p) => p.id === assetId);
    if (!basePart) return;

    const bp = this.currentBlueprint?.blueprint;
    const tempComp = { assetId, styleOverride: null };
    const part = resolveComponentEffectivePart(tempComp, bp) || basePart;

    // Load kit if needed
    const assetPath = part.path || part.glb;
    if (assetPath) loadKit(assetPath);

    // Create a temporary ghost preview mesh
    if (this.dragPreviewMesh) {
      this.studioScene.remove(this.dragPreviewMesh);
    }

    let ghost = cloneNode(part.node || null, assetPath);
    if (!ghost) {
      ghost = this._createLoadingPlaceholder(part);
    }

    const styleConfig = resolveComponentStyleConfig(tempComp, bp);
    const isRoof = part.category === 'roof' && !part.family?.startsWith('roof_overhang');
    const roofStyleId = isRoof ? (bp?.roofStyle || 'ziegel') : null;
    if (styleConfig || roofStyleId) {
      applyArchitecturalStyleToMesh(ghost, styleConfig, roofStyleId);
    }

    if (basePart.category === 'wall' || basePart.category === 'stairs') {
      const floorH = this.getActiveFloorHeight();
      const halfFactor = basePart.isHalfWall ? 0.5 : 1.0;
      ghost.scale.y = Number(((floorH / 3.0) * halfFactor).toFixed(3));
    }

    ghost.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
        o.material.opacity = 0.65;
      }
    });

    this.dragPreviewMesh = ghost;
    this.dragPreviewMesh.visible = false;
    this.studioScene.add(this.dragPreviewMesh);
  }

  updateDragPreview(clientX, clientY, isCtrl = false) {
    if (!this.dragPreviewMesh || !this.canvas) return;

    const rect = this.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.mouseNorm.set(nx, ny);
    this.raycaster.setFromCamera(this.mouseNorm, this.studioCamera);

    // 1. Raycast against existing components (for stacking on tables, walls, floors)
    let posX = 0, posY = 0, posZ = 0;
    const hits = this.raycaster.intersectObjects(this.componentsGroup.children, true);
    if (hits.length > 0) {
      posX = hits[0].point.x;
      posY = Math.max(0, hits[0].point.y);
      posZ = hits[0].point.z;
    } else {
      // 2. Raycast ground plane
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hitPt = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(plane, hitPt)) {
        posX = hitPt.x;
        posY = 0;
        posZ = hitPt.z;
      }
    }

    // Smart magnetic snap for preview
    if (this.magneticSnap) {
      const snap = calculateMagneticSnap({
        movingComp: { id: '__preview__', assetId: this.dragPreviewAssetId, position: { x: posX, y: posY, z: posZ } },
        targetPos: { x: posX, y: posY, z: posZ },
        allComponents: this.currentBlueprint?.blueprint?.components || [],
        componentNodes: this.componentNodes,
        snapThreshold: 0.5,
        enableMagnetic: true,
      });
      posX = snap.x;
      posY = snap.y;
      posZ = snap.z;
    } else if (this.gridSnap > 0) {
      posX = Math.round(posX / this.gridSnap) * this.gridSnap;
      posZ = Math.round(posZ / this.gridSnap) * this.gridSnap;
    }

    this.dragPreviewMesh.position.set(posX, posY, posZ);
    this.dragPreviewMesh.visible = true;
  }

  endDragPreview() {
    if (this.dragPreviewMesh) {
      this.studioScene.remove(this.dragPreviewMesh);
      this.dragPreviewMesh = null;
    }
    this.dragPreviewAssetId = null;
  }

  dropPartAt(clientX, clientY, assetId, isCtrl = false) {
    if (!assetId || !this.currentBlueprint) return null;
    const part = PART_REGISTRY.find((p) => p.id === assetId);
    if (!part) return null;

    let posX = 0, posY = 0, posZ = 0;
    if (this.canvas) {
      const rect = this.canvas.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.mouseNorm.set(nx, ny);
      this.raycaster.setFromCamera(this.mouseNorm, this.studioCamera);

      const hits = this.raycaster.intersectObjects(this.componentsGroup.children, true);
      if (hits.length > 0) {
        posX = hits[0].point.x;
        posY = Math.max(0, hits[0].point.y);
        posZ = hits[0].point.z;
      } else {
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(plane, hitPt)) {
          posX = hitPt.x;
          posY = 0;
          posZ = hitPt.z;
        }
      }
    }

    if (this.magneticSnap) {
      const snap = calculateMagneticSnap({
        movingComp: { id: '__drop__', assetId, position: { x: posX, y: posY, z: posZ } },
        targetPos: { x: posX, y: posY, z: posZ },
        allComponents: this.currentBlueprint.blueprint.components,
        componentNodes: this.componentNodes,
        snapThreshold: 0.5,
        enableMagnetic: true,
      });
      posX = snap.x;
      posY = snap.y;
      posZ = snap.z;
    } else if (this.gridSnap > 0) {
      posX = Math.round(posX / this.gridSnap) * this.gridSnap;
      posZ = Math.round(posZ / this.gridSnap) * this.gridSnap;
    }

    this.endDragPreview();
    return this.addComponent(assetId, { x: posX, y: posY, z: posZ });
  }

  // ---------------------------------------------------------------------------
  // COMPONENT MESH REBUILD & ASYNC RESOLUTION
  // ---------------------------------------------------------------------------
  rebuildAllComponents() {
    while (this.componentsGroup.children.length > 0) {
      this.componentsGroup.remove(this.componentsGroup.children[0]);
    }
    this.componentNodes.clear();

    const components = this.currentBlueprint?.blueprint?.components || [];
    for (const c of components) {
      this._spawnComponentMesh(c);
    }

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

  _replaceComponentNode(compId, part, c) {
    const oldNode = this.componentNodes.get(compId);
    if (!oldNode || !this.active) return;

    const bp = this.currentBlueprint?.blueprint;
    const effectivePart = resolveComponentEffectivePart(c, bp) || part;
    const assetPath = effectivePart.path || effectivePart.glb;
    const realNode = cloneNode(effectivePart.node || null, assetPath);
    if (!realNode) return;

    realNode.position.set(c.position?.x || 0, c.position?.y || 0, c.position?.z || 0);
    realNode.rotation.set(c.rotation?.x || 0, c.rotation?.y || 0, c.rotation?.z || 0);
    realNode.scale.set(c.scale?.x || 1, c.scale?.y || 1, c.scale?.z || 1);

    realNode.userData.componentId = compId;
    realNode.userData.assetId = c.assetId;
    realNode.userData.partName = effectivePart.name;

    realNode.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData.componentId = compId;
        o.userData.assetId = c.assetId;
      }
    });

    // Apply architectural style set (upper wall, lower sockel, frame/trim, roof style)
    const isRoof = effectivePart.category === 'roof';
    const styleConfig = isRoof ? null : resolveComponentStyleConfig(c, bp);
    const roofStyleId = isRoof
      ? ((c.styleOverride && c.styleOverride !== 'default') ? c.styleOverride : (bp?.roofStyle || 'ziegel'))
      : null;
    if (styleConfig || roofStyleId) {
      applyArchitecturalStyleToMesh(realNode, styleConfig, roofStyleId);
    }

    if (c.tint && !styleConfig && !roofStyleId) {
      applyTintToMesh(realNode, c.tint);
    }

    this.componentsGroup.remove(oldNode);
    this.componentsGroup.add(realNode);
    this.componentNodes.set(compId, realNode);

    if (this.floorCutawayMode) {
      this._applyFloorCutaway();
    }

    if (this.selectedComponentId === compId) {
      this.updateSelectionBox();
    }
    this._refreshBlueprintStats();

    // A placeholder box was swapped for the real model, so the building may have grown: re-fit once
    // per frame while the user has not moved the camera yet.
    if (this._autoFramePending && !this._reframeQueued) {
      this._reframeQueued = true;
      safeRaf(() => {
        this._reframeQueued = false;
        if (this.active && this._autoFramePending) this.frameWholeBuilding();
      });
    }
  }

  _spawnComponentMesh(c) {
    if (c.wallTemplate) {
      const node = WallMeshBuilder.buildWallMesh(c.wallTemplate);
      node.position.set(c.position?.x || 0, c.position?.y || 0, c.position?.z || 0);
      node.rotation.set(c.rotation?.x || 0, c.rotation?.y || 0, c.rotation?.z || 0);
      node.scale.set(c.scale?.x || 1, c.scale?.y || 1, c.scale?.z || 1);
      node.userData.componentId = c.id;
      node.userData.assetId = c.assetId || 'part_multilayer_wall';
      node.userData.partName = c.wallTemplate.name || 'Multi-Layer Wand';

      node.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.userData.componentId = c.id;
          o.userData.assetId = c.assetId || 'part_multilayer_wall';
        }
      });

      this.componentsGroup.add(node);
      this.componentNodes.set(c.id, node);
      return node;
    }

    const bp = this.currentBlueprint?.blueprint;
    const part = resolveComponentEffectivePart(c, bp) || PART_REGISTRY.find((p) => p.id === c.assetId);
    if (!part) return null;

    const assetPath = part.path || part.glb;
    let node = null;
    const g = assetPath ? kit(assetPath) : null;
    if (g && g.scene) {
      node = cloneNode(part.node || null, assetPath);
    } else {
      node = this._createLoadingPlaceholder(part);
      if (assetPath) {
        loadKit(assetPath).then((loadedGltf) => {
          if (!loadedGltf || !this.active) return;
          this._replaceComponentNode(c.id, part, c);
        });
      }
    }

    if (!node) return null;

    node.position.set(c.position?.x || 0, c.position?.y || 0, c.position?.z || 0);
    node.rotation.set(c.rotation?.x || 0, c.rotation?.y || 0, c.rotation?.z || 0);
    node.scale.set(c.scale?.x || 1, c.scale?.y || 1, c.scale?.z || 1);

    node.userData.componentId = c.id;
    node.userData.assetId = c.assetId;
    node.userData.partName = part.name;

    node.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData.componentId = c.id;
        o.userData.assetId = c.assetId;
      }
    });

    // Apply architectural style set (upper wall, lower sockel, frame/trim, roof style)
    const isRoof = part.category === 'roof';
    const styleConfig = isRoof ? null : resolveComponentStyleConfig(c, bp);
    const roofStyleId = isRoof
      ? ((c.styleOverride && c.styleOverride !== 'default') ? c.styleOverride : (bp?.roofStyle || 'ziegel'))
      : null;
    if (styleConfig || roofStyleId) {
      applyArchitecturalStyleToMesh(node, styleConfig, roofStyleId);
    }

    if (c.tint && !styleConfig && !roofStyleId) {
      applyTintToMesh(node, c.tint);
    }

    this.componentsGroup.add(node);
    this.componentNodes.set(c.id, node);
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
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
    }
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
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
    }
  }

  setBuildingRoofStyle(styleId) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    this.currentBlueprint.blueprint.roofStyle = styleId;
    preloadArchitecturalTextures();
    this.rebuildAllComponents();
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
    }
  }

  setComponentStyleOverride(compId, styleOverride) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    const c = this.currentBlueprint.blueprint.components.find((comp) => comp.id === compId);
    if (!c) return;
    if (!styleOverride || styleOverride === 'default') {
      c.styleOverride = null;
      c.customSurfaceMix = null;
      c.surfaceMix = null;
    } else {
      c.styleOverride = styleOverride;
      c.customSurfaceMix = null;
      c.surfaceMix = null;
    }
    preloadArchitecturalTextures();
    this.rebuildAllComponents();
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
    }
  }

  setComponentSurfaceMix(compId, slot, surfaceId) {
    if (!this.currentBlueprint || !this.currentBlueprint.blueprint) return;
    const bp = this.currentBlueprint.blueprint;
    const c = bp.components.find((comp) => comp.id === compId);
    if (!c) return;
    const curCfg = resolveComponentStyleConfig(c, bp);
    if (!c.styleOverride || c.styleOverride === 'default') {
      c.styleOverride = bp.styleSet || 'fachwerk_putz';
    }
    const mix = {
      upper: curCfg?.upper || 'plaster',
      lower: curCfg?.lower || 'plaster',
      frame: curCfg?.frame || 'wood',
      ...(c.customSurfaceMix || c.surfaceMix || {}),
    };
    if (surfaceId === 'default' || !surfaceId) {
      delete mix[slot];
    } else {
      mix[slot] = surfaceId;
    }
    c.customSurfaceMix = mix;
    c.surfaceMix = mix;
    preloadArchitecturalTextures();
    this.rebuildAllComponents();
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:blueprintUpdated', { blueprint: this.currentBlueprint });
    }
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
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: c });
    }
  }

  selectComponent(id) {
    if (this.selectedComponentId === id) return;
    this.selectedComponentId = id;
    this.updateSelectionBox();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:selectionChanged', { id });
    }
  }

  getSelectedComponent() {
    if (!this.selectedComponentId || !this.currentBlueprint) return null;
    return this.currentBlueprint.blueprint.components.find((c) => c.id === this.selectedComponentId) || null;
  }

  updateSelectionBox() {
    if (!this.selectionBoxHelper) return;
    if (!this.selectedComponentId) {
      this.selectionBoxHelper.visible = false;
      return;
    }

    const node = this.componentNodes.get(this.selectedComponentId);
    if (!node) {
      this.selectionBoxHelper.visible = false;
      return;
    }

    const box = new THREE.Box3().setFromObject(node);
    this.selectionBoxHelper.box.copy(box);
    this.selectionBoxHelper.visible = true;
  }

  // ---------------------------------------------------------------------------
  // EDIT OPERATIONS (Add, Move, Rotate, Tint, Duplicate, Delete, Height)
  // ---------------------------------------------------------------------------
  addComponent(assetId, customPos = null) {
    const part = PART_REGISTRY.find((p) => p.id === assetId);
    if (!part || !this.currentBlueprint) return null;

    const id = `comp_${Date.now()}_${Math.floor(Math.random() * 1000).toString(36)}`;
    const defaultElevation = this.getActiveFloorElevation();
    const pos = customPos ? { ...customPos } : { x: 0, y: defaultElevation, z: 0 };
    if (pos.y === undefined) pos.y = defaultElevation;

    if (this.gridSnap > 0 && !customPos) {
      pos.x = Math.round(pos.x / this.gridSnap) * this.gridSnap;
      pos.y = Math.round(pos.y / this.gridSnap) * this.gridSnap;
      pos.z = Math.round(pos.z / this.gridSnap) * this.gridSnap;
    }

    const floors = this.getFloors();
    const targetFloorIdx = getFloorAtElevation(floors, pos.y || 0);
    const targetFloorH = getFloorHeight(floors, targetFloorIdx);
    const isVerticalStruct = part.category === 'wall' || part.category === 'stairs';
    const isHalf = !!part.isHalfWall;
    const initialScaleY = isVerticalStruct
      ? Number(((targetFloorH / 3.0) * (isHalf ? 0.5 : 1.0)).toFixed(3))
      : 1;

    const comp = {
      id,
      assetId,
      position: { x: Number((pos.x || 0).toFixed(2)), y: Number((pos.y || 0).toFixed(2)), z: Number((pos.z || 0).toFixed(2)) },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: initialScaleY, z: 1 },
      isHalfWall: isHalf,
      tint: null,
    };

    this.currentBlueprint.blueprint.components.push(comp);
    this._spawnComponentMesh(comp);
    this.selectComponent(id);
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentAdded', { component: comp });
    }
    return comp;
  }

  addMultiLayerWall(template = null, customPos = null) {
    const tpl = template || WallLayerManager.getAllTemplates()[0];
    const id = `comp_${Date.now()}_${Math.floor(Math.random() * 1000).toString(36)}`;
    const defaultElevation = this.getActiveFloorElevation();
    const pos = customPos ? { ...customPos } : { x: 0, y: defaultElevation, z: 0 };
    if (pos.y === undefined) pos.y = defaultElevation;

    if (this.gridSnap > 0 && !customPos) {
      pos.x = Math.round(pos.x / this.gridSnap) * this.gridSnap;
      pos.y = Math.round(pos.y / this.gridSnap) * this.gridSnap;
      pos.z = Math.round(pos.z / this.gridSnap) * this.gridSnap;
    }

    const comp = {
      id,
      assetId: 'part_multilayer_wall',
      wallTemplate: JSON.parse(JSON.stringify(tpl)),
      position: { x: Number((pos.x || 0).toFixed(2)), y: Number((pos.y || 0).toFixed(2)), z: Number((pos.z || 0).toFixed(2)) },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      tint: null,
    };

    if (!this.currentBlueprint) return null;
    this.currentBlueprint.blueprint.components.push(comp);
    this._spawnComponentMesh(comp);
    this.selectComponent(id);
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentAdded', { component: comp });
    }
    return comp;
  }

  updateComponentWallTemplate(compId, newTemplate, pushHistory = true) {
    if (!this.currentBlueprint || !compId) return null;
    const comp = this.currentBlueprint.blueprint.components.find((c) => c.id === compId);
    if (!comp) return null;

    comp.wallTemplate = JSON.parse(JSON.stringify(newTemplate));
    const oldNode = this.componentNodes.get(compId);
    if (oldNode) {
      this.componentsGroup.remove(oldNode);
      disposeHierarchy(oldNode);
      this.componentNodes.delete(compId);
    }
    const newNode = this._spawnComponentMesh(comp);
    this.updateSelectionBox();
    if (pushHistory) this.pushHistoryState();
    return newNode;
  }

  translateSelected(dx = 0, dy = 0, dz = 0) {
    const comp = this.getSelectedComponent();
    const node = this.componentNodes.get(this.selectedComponentId);
    if (!comp || !node) return;

    let nx = comp.position.x + dx;
    let ny = Math.max(0, comp.position.y + dy);
    let nz = comp.position.z + dz;

    if (this.gridSnap > 0) {
      nx = Math.round(nx / this.gridSnap) * this.gridSnap;
      ny = Math.round(ny / this.gridSnap) * this.gridSnap;
      nz = Math.round(nz / this.gridSnap) * this.gridSnap;
    }

    const dist = Math.hypot(nx, nz);
    if (dist > MAX_WORKSHOP_RADIUS) {
      const r = MAX_WORKSHOP_RADIUS / dist;
      nx *= r;
      nz *= r;
    }

    comp.position.x = Number(nx.toFixed(2));
    comp.position.y = Number(ny.toFixed(2));
    comp.position.z = Number(nz.toFixed(2));

    node.position.set(comp.position.x, comp.position.y, comp.position.z);
    this.updateSelectionBox();
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: comp });
    }
  }

  setComponentHeight(height) {
    const comp = this.getSelectedComponent();
    const node = this.componentNodes.get(this.selectedComponentId);
    if (!comp || !node) return;

    comp.position.y = Math.max(0, Number(height.toFixed(2)));
    node.position.y = comp.position.y;
    this.updateSelectionBox();
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: comp });
    }
  }

  setComponentScale(scaleVal) {
    const comp = this.getSelectedComponent();
    const node = this.componentNodes.get(this.selectedComponentId);
    if (!comp || !node) return;

    const s = Math.max(0.4, Math.min(2.5, Number(scaleVal.toFixed(2))));
    comp.scale.x = s;
    comp.scale.y = s;
    comp.scale.z = s;

    node.scale.set(s, s, s);
    this.updateSelectionBox();
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: comp });
    }
  }

  rotateSelected(axis = 'y', angle = null) {
    const comp = this.getSelectedComponent();
    const node = this.componentNodes.get(this.selectedComponentId);
    if (!comp || !node) return;

    const step = angle !== null ? angle : this.rotSnap;
    comp.rotation[axis] = (comp.rotation[axis] || 0) + step;
    comp.rotation[axis] = Number((comp.rotation[axis] % (Math.PI * 2)).toFixed(3));

    node.rotation.set(comp.rotation.x, comp.rotation.y, comp.rotation.z);
    this.updateSelectionBox();
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: comp });
    }
  }

  resetRotationSelected() {
    const comp = this.getSelectedComponent();
    const node = this.componentNodes.get(this.selectedComponentId);
    if (!comp || !node) return;

    comp.rotation.x = 0;
    comp.rotation.y = 0;
    comp.rotation.z = 0;
    node.rotation.set(0, 0, 0);

    this.updateSelectionBox();
    this.pushHistoryState();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: comp });
    }
  }

  setTintSelected(tintId) {
    const comp = this.getSelectedComponent();
    const node = this.componentNodes.get(this.selectedComponentId);
    if (!comp || !node) return;

    comp.tint = tintId || null;
    this.rebuildAllComponents();
    this.selectComponent(comp.id);
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentTransformed', { component: comp });
    }
  }

  duplicateSelected() {
    const comp = this.getSelectedComponent();
    if (!comp || !this.currentBlueprint) return null;

    const clonePos = {
      x: comp.position.x + (this.gridSnap > 0 ? this.gridSnap : 0.5),
      y: comp.position.y,
      z: comp.position.z + (this.gridSnap > 0 ? this.gridSnap : 0.5),
    };
    if (this.gridSnap > 0) {
      clonePos.x = Math.round(clonePos.x / this.gridSnap) * this.gridSnap;
      clonePos.y = Math.round(clonePos.y / this.gridSnap) * this.gridSnap;
      clonePos.z = Math.round(clonePos.z / this.gridSnap) * this.gridSnap;
    }

    const id = `comp_${Date.now()}_${Math.floor(Math.random() * 1000).toString(36)}`;
    const newComp = {
      id,
      assetId: comp.assetId,
      position: { x: Number(clonePos.x.toFixed(2)), y: Number(clonePos.y.toFixed(2)), z: Number(clonePos.z.toFixed(2)) },
      rotation: { ...comp.rotation },
      scale: { ...comp.scale },
      tint: comp.tint || null,
    };

    this.currentBlueprint.blueprint.components.push(newComp);
    this._spawnComponentMesh(newComp);
    this.selectComponent(id);
    this.pushHistoryState();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentAdded', { component: newComp });
    }
    return newComp;
  }

  deleteSelected() {
    if (!this.selectedComponentId || !this.currentBlueprint) return false;
    const idx = this.currentBlueprint.blueprint.components.findIndex((c) => c.id === this.selectedComponentId);
    if (idx < 0) return false;

    this.currentBlueprint.blueprint.components.splice(idx, 1);
    const node = this.componentNodes.get(this.selectedComponentId);
    if (node) {
      this.componentsGroup.remove(node);
      this.componentNodes.delete(this.selectedComponentId);
    }

    this.selectComponent(null);
    this.pushHistoryState();
    this._refreshBlueprintStats();

    if (typeof G !== 'undefined' && G.audio) G.audio.play('world_demolish');
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:componentDeleted');
    }
    return true;
  }

  _refreshBlueprintStats() {
    if (!this.currentBlueprint) return;
    const comps = this.currentBlueprint.blueprint.components;
    this.currentBlueprint.blueprint.bounds = calculateBlueprintBounds(comps);
    this.currentBlueprint.blueprint.stats = calculateBlueprintStats(comps);
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:statsChanged', {
        bounds: this.currentBlueprint.blueprint.bounds,
        stats: this.currentBlueprint.blueprint.stats,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // HISTORY & PERSISTENCE
  // ---------------------------------------------------------------------------
  pushHistoryState() {
    if (!this.currentBlueprint) return;
    const snapshot = JSON.stringify(this.currentBlueprint.blueprint.components);

    if (this.historyIndex >= 0 && this.history[this.historyIndex] === snapshot) {
      return;
    }

    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(snapshot);
    if (this.history.length > 30) this.history.shift();
    this.historyIndex = this.history.length - 1;
    this._refreshBlueprintStats();
    if (typeof G !== 'undefined' && G.events) {
      G.events.emit('workshop:historyChanged');
    }
  }

  undo() {
    if (this.historyIndex <= 0) return;
    this.historyIndex--;
    const snapshot = this.history[this.historyIndex];
    if (snapshot) {
      this.currentBlueprint.blueprint.components = JSON.parse(snapshot);
      this.rebuildAllComponents();
      this.selectComponent(null);
      if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:historyChanged');
      }
    }
  }

  redo() {
    if (this.historyIndex >= this.history.length - 1) return;
    this.historyIndex++;
    const snapshot = this.history[this.historyIndex];
    if (snapshot) {
      this.currentBlueprint.blueprint.components = JSON.parse(snapshot);
      this.rebuildAllComponents();
      this.selectComponent(null);
      if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:historyChanged');
      }
    }
  }

  canUndo() { return this.historyIndex > 0; }
  canRedo() { return this.historyIndex < this.history.length - 1; }

  saveToLibrary() {
    if (!this.currentBlueprint) return { success: false, errors: ['Kein aktiver Bauplan'] };
    const res = buildingLibrary.saveBlueprint(this.currentBlueprint);
    if (res.success) {
      if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_open');
      if (typeof G !== 'undefined' && G.events) {
        G.events.emit('workshop:blueprintSaved', { blueprint: this.currentBlueprint });
      }
      if (typeof G !== 'undefined' && G.ui?.toast) {
        G.ui.toast(`Bauplan „${this.currentBlueprint.metadata.name}“ erfolgreich in deiner Bibliothek gespeichert!`, 3.5);
      }
    } else {
      if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_deny');
      if (typeof G !== 'undefined' && G.ui?.toast) {
        G.ui.toast(`Speichern fehlgeschlagen: ${res.errors.join(', ')}`, 4.0);
      }
    }
    return res;
  }
}

export const buildingWorkshop = new BuildingWorkshopManager();
