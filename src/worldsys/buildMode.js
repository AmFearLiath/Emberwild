// Interactive 3D Building System Controller ("Zitadelle & Weiler" — Phase 1) for Emberwild.
// Handles 3D hologram previews, free flying camera, zoom expansion, terrain raycasting,
// collision/slope/territory checks, rotation, tactile construction scaffolding with hammer strikes,
// moving existing structures ("Gebäude Versetzen"), demolition with 75% refund,
// dynamic NavMesh/spatial colliders, and savegame persistence across Emberwatch & The Grey Fields.
import * as THREE from 'three';
import { lockOf } from './buildCatalog.js';
import { G } from '../core/G.js';
import {
  isKitSettled,
  PROPS_GLB,
  TOWN_GLB,
  addCollider,
  addColliderGroup,
  removeCollider,
  state as wsState,
} from './common.js';
import {
  FIELDS_GLB,
  BLUEPRINT_CATEGORIES,
  BUILDING_BLUEPRINTS,
  MATERIAL_PALETTES,
  getBlueprintById,
  registerCustomBlueprintResolver,
  adaptCustomBlueprint,
  isBlueprintUnlocked,
  unlockBlueprint,
  getBlueprintAssetPaths,
  buildBlueprintMeshes,
  buildScaffoldingMeshes,
} from './buildingBlueprints.js';
import { preloadKits } from './common.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';
import { BUILDING_DEFS } from './settlement.js?v=137';
import { GROUND_TILE_STYLES, isCustomGroundBrush, ensureTerrainPaintOverlay } from './groundTiles.js';
import { getClaimBoundaryRadius, isPointInProtectedZone } from '../data/worldProgression.js';
import { houseCircles } from './houseColliders.js';
import { fieldProps } from './fieldProps.js';

const TAU = Math.PI * 2;
const ROT_STEP = Math.PI / 12; // 15° steps

// Progressive Unlockable Build Districts in The Grey Fields (Wendelauen) & Hallstein
export const DEFAULT_VILLAGE_CLAIMS = {
  greyfields: [
    // 1. Always unlocked starter hamlet south of the road near Hallstein's North Gate (expands 34m -> 88m!)
    { id: 'south_gate_hamlet', name: 'Südlicher Weiler am Nordtor', x: 20, z: 92, halfSize: 34, radius: 34, alwaysUnlocked: true },
    // 2. Unlocks with Settlement Tier 2 or Act I Bell quest (or explicit unlock flag)
    { id: 'timber_mill_west', name: 'Sägewerkslager West', x: -75, z: 80, halfSize: 38, radius: 38, reqTier: 2, reqQuest: 'silentBell', unlockKey: 'claim_timber_mill_west' },
    // 3. Unlocks with Settlement Tier 3 or Act II Runes quest
    { id: 'iron_quarry_north', name: 'Verlassener Eisengrund', x: -65, z: -40, halfSize: 36, radius: 36, reqTier: 3, reqQuest: 'ew_act2_ancient_runes', unlockKey: 'claim_iron_quarry_north' },
    // 4. Unlocks with Settlement Tier 4 or explicit unlock
    { id: 'east_meadow_outpost', name: 'Östliche Tal-Siedlung', x: 68, z: 12, halfSize: 38, radius: 38, reqTier: 4, unlockKey: 'claim_east_meadow_outpost' },
  ],
  town: [
    { id: 'emberwatch_citadel', name: 'Zitadelle Hallstein', x: 0, z: 0, minX: -41.5, maxX: 41.5, minZ: -41.5, maxZ: 41.5, halfSize: 41.5, radius: 41.5, isTownWalls: true, alwaysUnlocked: true },
  ],
};

export class BuildModeManager {
  constructor() {
    this.active = false;
    this.demolishMode = false;
    this.moveMode = false;
    this.pathPaintMode = false;    // Wegebau & Pfade Mode
    this.selectedBrushType = 'cobblestone'; // 'cobblestone' | 'dirt' | 'grass' | 'ash'
    this.pathBrushRadius = 2.5;    // 1.5, 2.5, 4.0
    this.isPainting = false;
    this._paintSaveTimer = null;
    this._strokeBefore = null;     // Striche des Gebiets vor dem laufenden Pinselzug (für Rückgängig)
    this.lockedHover = null;       // Objekt unter dem Zeiger, das nicht angefasst werden darf
    this.movingRecord = null;      // record currently being moved/relocated
    this.movingOrigPos = null;     // { x, z, rot } for cancellation
    this.instantBuild = false;     // false = Bauhammer-Gerüst (ARPG Haptik), true = Sofortbau
    this.gridSnap = false;
    this.gridSize = 1.0;
    this.repeatPlacement = false;  // Serie: Bauplan bleibt nach dem Setzen in der Hand

    // Command History & Session Snapshot (Undo / Redo / Revert)
    this.undoStack = [];
    this.redoStack = [];
    this.maxUndoSteps = 40;
    this.hasUnsavedChanges = false;
    this._sessionSnapshot = null;

    this.selectedCategory = 'housing';
    this.selectedBlueprintId = null;
    this.targetRotation = 0;
    this.currentRotation = 0;

    this.group = new THREE.Group();
    this.group.name = 'emberwild_custom_buildings';

    this.ghostGroup = new THREE.Group();
    this.ghostGroup.name = 'build_ghost_root';
    this.ghostGroup.visible = false;
    this.ghostMeshContainer = new THREE.Group();
    this.ghostGroup.add(this.ghostMeshContainer);

    this.ghostRing = null;
    this.ghostArrow = null;
    this.ghostMatValid = null;
    this.ghostMatInvalid = null;
    this.ghostMatDemolish = null;
    this.ghostMatMove = null;

    this.territoryGroup = new THREE.Group();
    this.territoryGroup.name = 'build_territory_rings';
    this.territoryGroup.visible = false;

    this.spawnedRecords = new Map(); // uid -> { record, group, collider, interactHandle, crystalMesh, innerGroup, ring }
    this.animating = [];             // [{ obj, t, dur }]

    this.cursorWorld = new THREE.Vector3();
    this.lastValidation = { valid: true, reason: 'Bereit zum Platzieren', code: 'ok' };
    this.hoveredDemolishRecord = null;
    this.hoveredMoveRecord = null;
    this.selectedTint = null;
    this._loadedArea = null;

    // Camera Flight Target & Zoom state
    this.buildCamTarget = new THREE.Vector3();
    this._prevFollowObj = null;
    this._prevZoomMax = 28;
    this._prevZoomMin = 16;
    this._prevZoomTarget = 22;
    this._isDraggingCam = false;
    this._lastMouseX = 0;
    this._lastMouseY = 0;
  }

  init() {
    G.buildMode = this;
    G.buildingLibrary = buildingLibrary;
    if (typeof window !== 'undefined') {
      window.buildMode = this;
      window.buildingLibrary = buildingLibrary;
    }

    // Register dynamic custom & official blueprint resolution for build mode
    registerCustomBlueprintResolver((id) => {
      const doc = buildingLibrary.getById(id);
      return doc ? adaptCustomBlueprint(doc) : null;
    });

    if (G.scene) {
      G.scene.add(this.group);
      G.scene.add(this.ghostGroup);
      G.scene.add(this.territoryGroup);
    }

    this._initGhostVisuals();

    // Area lifecycle hooks
    G.events?.on('area:enter', ({ id }) => this.onAreaEnter(id));
    G.events?.on('area:exit', () => this.onAreaExit());
    G.events?.on('state:changed', ({ to }) => {
      if (to === 'menu') {
        this.setActive(false);
        this.clearAreaVisuals();
      }
    });

    // Keyboard shortcuts for Build Mode ([B], [R], [G], [T], [X], [V], [ESC])
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => this._onKeyDown(e));

      // Direct Mouse Event Handlers: Hand-Grab map dragging, left-click placement, and right-click context menu
      this._dragStartMouseX = 0;
      this._dragStartMouseY = 0;
      this._dragDistance = 0;

      window.addEventListener('mousedown', (e) => {
        if (!this.active) return;
        if (this.pathPaintMode && e.button === 0 && !G.input?.mouse?.overUI) {
          this.isPainting = true;
          this._strokeBefore = this._strokes().slice();
          this.paintGroundAt(this.cursorWorld.x, this.cursorWorld.z);
          return;
        }

        // Camera pan drag initiated by:
        // - Middle Click (button 1)
        // - Right Click (button 2)
        // - Space + Left Click
        // - Left Click when in neutral mode (NO blueprint selected and not moving a building)
        const spaceHeld = G.input?.keyDown?.('Space') || false;
        const canNeutralLeftDrag = (e.button === 0 && !this.selectedBlueprintId && !this.movingRecord && !this.pathPaintMode);
        const isDragBtn = e.button === 1 || e.button === 2 || (e.button === 0 && spaceHeld) || canNeutralLeftDrag;
        if (isDragBtn && !G.input?.mouse?.overUI) {
          this._isDraggingCam = true;
          this._dragStartMouseX = e.clientX;
          this._dragStartMouseY = e.clientY;
          this._lastMouseX = e.clientX;
          this._lastMouseY = e.clientY;
          this._dragDistance = 0;
        }
      });

      window.addEventListener('mousemove', (e) => {
        if (!this.active) return;
        if (this._isDraggingCam) {
          const dx = e.clientX - this._lastMouseX;
          const dy = e.clientY - this._lastMouseY;
          const dist = Math.hypot(e.clientX - this._dragStartMouseX, e.clientY - this._dragStartMouseY);
          this._dragDistance = Math.max(this._dragDistance || 0, dist);

          // Direct hand-grab terrain pan
          if (this._dragDistance > 3 && (Math.abs(dx) > 0 || Math.abs(dy) > 0)) {
            const _f = { x: 0, z: 0 }, _r = { x: 0, z: 0 };
            G.cam?.forward2D?.(_f);
            G.cam?.right2D?.(_r);
            const panSens = 0.048 * ((G.cam?.distance || 24) / 24);
            this.buildCamTarget.x -= (_r.x * dx - _f.x * dy) * panSens;
            this.buildCamTarget.z -= (_r.z * dx - _f.z * dy) * panSens;
            if (G.input?.canvas) G.input.canvas.style.cursor = 'grabbing';
          }
          this._lastMouseX = e.clientX;
          this._lastMouseY = e.clientY;
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (!this.active) return;
        if (G.input?.canvas) G.input.canvas.style.cursor = '';

        if (e.button === 0) {
          // ein Pinselzug = ein Schritt; gemerkt werden die Striche, nicht der ganze Boden
          if (this.isPainting && this._strokeBefore) {
            const areaId = G.world?.id, before = this._strokeBefore, after = this._strokes().slice();
            if (after.length > before.length) {
              const put = (list) => { this._setStrokes(areaId, list); this.refreshGroundPaint(true); };
              let drawn = true;   // beim ersten Mal liegt die Farbe schon auf dem Boden
              this.executeCommand({
                type: 'paint', name: `Wegebau (${this._getBrushName(this.selectedBrushType)})`,
                do: () => { if (drawn) drawn = false; else put(after); },
                undo: () => put(before),
              });
            }
            this._strokeBefore = null;
          }

          const wasDrag = (this._dragDistance || 0) > 6;
          const wasPainting = this.isPainting;
          this.isPainting = false;
          if (this._isDraggingCam) this._isDraggingCam = false;

          // Clean left-click (placement, moving, hammering, auto-pickup)
          if (!wasDrag && !wasPainting && (e.target === G.input?.canvas || !G.input?.mouse?.overUI)) {
            this._handleWorldLeftClick();
          }
        }

        if (e.button === 1) {
          this._isDraggingCam = false;
        }

        if (e.button === 2) {
          const wasDrag = (this._dragDistance || 0) > 6;
          this._isDraggingCam = false;

          // If it was a camera drag, do not open context menu or cancel
          if (wasDrag) return;

          // Pure Right-Click: Context Action or Context Menu
          if (e.target === G.input?.canvas || !G.input?.mouse?.overUI) {
            e.preventDefault();
            if (this.pathPaintMode) {
              this.setPathPaintMode(false);
            } else if (this.movingRecord) {
              this.cancelMovingStructure();
            } else if (this.demolishMode) {
              this.setDemolishMode(false);
            } else if (this.moveMode) {
              this.setMoveMode(false);
            } else if (this.selectedBlueprintId) {
              // Deselect blueprint back to free cursor mode
              this.selectBlueprint(null);
            } else {
              // Open Gothic Context Menu at pointer!
              const hit = this.findStructureAtPointer(4.0);
              G.buildModeUI?.showContextMenu(e.clientX, e.clientY, hit);
            }
          }
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // STATE & PERSISTENCE
  // ---------------------------------------------------------------------------
  getStructuresState() {
    const s = G.settlement?.getState?.() || (G.character ? (G.character.settlement ||= {}) : {});
    if (!Array.isArray(s.customStructures)) {
      s.customStructures = [];
    }
    return s.customStructures;
  }

  getAreaStructures(areaId = G.world?.id) {
    if (!areaId) return [];
    return this.getStructuresState().filter((st) => st.areaId === areaId);
  }

  /**
   * Computes aggregated bonuses from all completed custom structures across all zones.
   */
  getCustomBuildingsSummary() {
    const list = this.getStructuresState();
    const summary = {
      totalCount: 0,
      builtCount: 0,
      constructingCount: 0,
      population: 0,
      defense: 0,
      production: { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 },
      heroBuff: { maxHp: 0, hpRegen: 0, damagePct: 0, armorPct: 0, critPct: 0, xpPct: 0, goldFindPct: 0, allStatsPct: 0 },
    };

    const copies = new Map();
    const blessed = new Set();   // Heldenboni zählen je Bauplan einmal: zehn Kasernen machen den Helden nicht zehnmal so stark
    for (const st of list) {
      summary.totalCount++;
      if (st.state !== 'built') {
        summary.constructingCount++;
        continue;
      }
      summary.builtCount++;
      const bp = getBlueprintById(st.blueprintId);
      if (!bp || !bp.stats) continue;

      summary.population += bp.stats.population || 0;
      summary.defense += bp.stats.defense || 0;

      if (bp.stats.production) {
        const count = copies.get(bp.id) || 0;
        copies.set(bp.id, count + 1);
        const scale = G.character?.unlocks?.campaign ? ([1, 0.5, 0.25][count] || 0) : 1;
        for (const [k, v] of Object.entries(bp.stats.production)) {
          summary.production[k] = (summary.production[k] || 0) + v * scale;
        }
      }
      if (bp.stats.heroBuff && !blessed.has(bp.id)) {
        blessed.add(bp.id);
        for (const [k, v] of Object.entries(bp.stats.heroBuff)) {
          summary.heroBuff[k] = (summary.heroBuff[k] || 0) + v;
        }
      }
    }
    return summary;
  }

  // ---------------------------------------------------------------------------
  // MODE TOGGLING & CAMERA FLIGHT
  // ---------------------------------------------------------------------------
  toggle() {
    this.setActive(!this.active);
  }

  /** Enter build mode (used by the Building Workshop when it hands control back). */
  enter() {
    return this.setActive(true);
  }

  /** Leave build mode (used by the Building Workshop before it opens the studio). */
  exit() {
    return this.setActive(false);
  }

  async setActive(flag) {
    if (flag) {
      const areaId = G.world?.id;
      if (areaId !== 'town' && areaId !== 'greyfields' && !String(areaId || '').startsWith('province')) {
        G.ui?.toast?.('Der Baumodus ist nur in Hallstein, den Wendelauen und eroberten Provinzen verfügbar!', 3.0);
        return;
      }
      // Close Crown overhead mode if open so they don't conflict
      if (G.settlement?.crownActive) {
        G.settlement.setCrownMode(false);
      }
      await this._ensureKitsLoaded();
    }

    this.active = !!flag;

    if (!this.active) {
      const changed = this._touched;
      this._touched = false;
      this._strokeBefore = null;
      this.demolishMode = false;
      this.moveMode = false;
      this.pathPaintMode = false;
      this.isPainting = false;
      if (this.movingRecord) {
        this.cancelMovingStructure();
      }
      this.ghostGroup.visible = false;
      this.territoryGroup.visible = false;
      this._clearDemolishHighlight();
      this._clearMoveHighlight();
      this.undoStack = [];
      this.redoStack = [];
      this.hasUnsavedChanges = false;
      this._sessionSnapshot = null;
      this.lockedHover = null;
      if (changed) G.ui?.map?.current?.refreshBase?.();   // Karte zeigt neue Wege und freigeräumte Stellen

      // 1. Restore Player Movement
      if (G.player) {
        G.player.movementLock = 0;
      }

      // 2. Smoothly return camera to hero
      if (G.cam) {
        G.cam.follow(G.player);
        if (this._prevZoomMax) G.cam.zoomMax = this._prevZoomMax;
        if (this._prevZoomMin) G.cam.zoomMin = this._prevZoomMin;
        if (this._prevZoomTarget) G.cam.setZoom(this._prevZoomTarget);
      }

      // 3. Restore Gameplay HUD (bottom actionbar and settlement header)
      if (typeof document !== 'undefined') {
        document.body?.classList?.remove('build-mode-active');
      }
      G.ui?.hud?.show?.(true);
      G.settlementPanel?.refresh?.();
    } else {
      const areaId = G.world?.id || 'greyfields';

      // 0. Hide Gameplay HUD (bottom actionbar and settlement header)
      if (typeof document !== 'undefined') {
        document.body?.classList?.add('build-mode-active');
      }
      G.ui?.hud?.show?.(false);
      G.settlementPanel?.hudBarEl?.classList?.remove('visible');

      // Create snapshot of settlement state for session undo/revert
      this._sessionSnapshot = this._createSessionSnapshot();
      this.undoStack = [];
      this.redoStack = [];
      this.hasUnsavedChanges = false;

      // 1. Camera Flight Setup: Detach from hero and let WASD pan freely
      if (G.cam && G.player) {
        this._prevFollowObj = G.cam.followObj;
        this._prevZoomMax = G.cam.zoomMax;
        this._prevZoomMin = G.cam.zoomMin;
        this._prevZoomTarget = G.cam.zoomTarget;

        this.buildCamTarget.copy(G.player.pos);
        G.cam.follow(this.buildCamTarget);
        G.cam.zoomMin = 18;
        G.cam.zoomMax = 58; // Allow massive overview zoom!
        G.cam.zoomTarget = Math.max(34, G.cam.zoomTarget);
      }

      // 2. Lock player character so hero doesn't run while building
      if (G.player) {
        G.player.stop?.();
        G.player.movementLock = 999999;
      }

      // Ensure scene roots are attached
      if (G.scene) {
        if (this.group.parent !== G.scene) G.scene.add(this.group);
        if (this.ghostGroup.parent !== G.scene) G.scene.add(this.ghostGroup);
        if (this.territoryGroup.parent !== G.scene) G.scene.add(this.territoryGroup);
      }

      // 3. Initial category for current zone; do NOT preselect a blueprint at start
      if (areaId === 'town') {
        this.selectedCategory = 'citadel';
      } else {
        this.selectedCategory = 'housing';
      }
      this.selectedBlueprintId = null;

      this._rebuildGhostMesh();
      this._rebuildTerritoryRings();
      this._updateGhostVisibility();
      this.territoryGroup.visible = true;
      G.audio?.play?.('ui_open');
    }

    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      selectedCategory: this.selectedCategory,
      selectedBlueprintId: this.selectedBlueprintId,
      instantBuild: this.instantBuild,
      gridSnap: this.gridSnap,
    });
  }

  _updateGhostVisibility() {
    if (!this.ghostGroup) return;
    this.ghostGroup.visible = this.active && !this.demolishMode && (
      this.pathPaintMode ||
      !!this.movingRecord ||
      (!!this.selectedBlueprintId && !this.moveMode)
    );
  }

  /** Aktives Werkzeug: 'build' | 'move' | 'path' | 'demolish'. Wer ein Bauwerk versetzt, bleibt dabei im Werkzeug davor. */
  get tool() { return this.pathPaintMode ? 'path' : this.demolishMode ? 'demolish' : this.moveMode ? 'move' : 'build'; }

  /** Werkzeug wechseln. Es ist immer genau eines aktiv; ein Bauplan in der Hand wird dabei weggelegt. */
  setTool(tool) {
    if (tool === 'path') { if (!this.pathPaintMode) this.setPathPaintMode(true); } else if (tool === 'demolish') this.setDemolishMode(true);
    else if (tool === 'move') this.setMoveMode(true);
    else if (this.pathPaintMode) this.setPathPaintMode(false);
    else if (this.demolishMode) this.setDemolishMode(false);
    else if (this.moveMode) this.setMoveMode(false);
    else this.selectBlueprint(null);
  }

  /** Vor dem Einschalten eines Werkzeugs: das vorige beenden und den Bauplan weglegen. */
  _putAway(next) {
    if (this.movingRecord) this.cancelMovingStructure();
    if (this.pathPaintMode && next !== 'path') {
      this.pathPaintMode = false;
      this.isPainting = false;
      this.ghostMeshContainer.visible = true;
      if (this.ghostArrow) this.ghostArrow.visible = true;
    }
    if (this.moveMode && next !== 'move') { this.moveMode = false; this._clearMoveHighlight(); }
    if (this.demolishMode && next !== 'demolish') { this.demolishMode = false; this._clearDemolishHighlight(); }
    this.selectedBlueprintId = null;
    while (this.ghostMeshContainer?.children.length) this.ghostMeshContainer.remove(this.ghostMeshContainer.children[0]);
  }

  /** Einen verkäuflichen Bauplan (unlock.type 'merchant') bezahlen. Das gilt auch dann, wenn die Bausitzung verworfen wird. */
  buyBlueprint(bp) {
    const price = bp?.unlock?.type === 'merchant' ? bp.unlock.costGold || 0 : null;
    if (!bp || G.unlocks && (!G.unlocks.isCategoryUnlocked(bp.category) || G.unlocks.lock?.('plan:' + bp.id))) return false;
    if (price === null || !G.character || isBlueprintUnlocked(bp)) return false;
    if ((G.character.gold || 0) < price) { G.audio?.play?.('ui_deny'); G.ui?.toast?.(`Dafür fehlen ${price - (G.character.gold || 0)} Gold.`, 2.6); return false; }
    G.character.gold -= price;
    if (this._sessionSnapshot) this._sessionSnapshot.gold = Math.max(0, this._sessionSnapshot.gold - price);
    unlockBlueprint(bp.unlock.id || bp.id);
    G.audio?.play?.('ui_confirm');
    G.save?.write?.('blueprint_bought');
    G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
    return true;
  }

  toggleRepeat() {
    this.repeatPlacement = !this.repeatPlacement;
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:changed', { active: this.active, repeatPlacement: this.repeatPlacement });
  }

  setCategory(catId) {
    this.selectedCategory = catId;
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      pathPaintMode: this.pathPaintMode,
      selectedCategory: this.selectedCategory,
      selectedBlueprintId: this.selectedBlueprintId,
    });
  }

  selectBlueprint(blueprintId) {
    if (!blueprintId) {
      this.selectedBlueprintId = null;
      if (this.ghostMeshContainer) {
        while (this.ghostMeshContainer.children.length > 0) {
          this.ghostMeshContainer.remove(this.ghostMeshContainer.children[0]);
        }
      }
      this._updateGhostVisibility();
      G.events?.emit('buildmode:blueprintSelected', { blueprintId: null });
      G.events?.emit('buildmode:changed', {
        active: this.active,
        demolishMode: this.demolishMode,
        moveMode: this.moveMode,
        pathPaintMode: this.pathPaintMode,
        selectedCategory: this.selectedCategory,
        selectedBlueprintId: null,
      });
      return;
    }

    const bp = getBlueprintById(blueprintId);
    if (!bp) return;

    const req = lockOf(bp);
    if (req) {
      G.audio?.play?.('ui_deny');
      G.ui?.toast?.(`[Gesperrt] ${bp.name} — ${req}`, 3.2);
      return;
    }

    if (this.movingRecord) this.cancelMovingStructure();
    // Die Farbe gehört zum Bauplan in der Hand: ein neuer fängt natürlich an
    if (this.selectedBlueprintId !== bp.id) this.selectedTint = bp.defaultTint || null;
    this.selectedBlueprintId = bp.id;
    this.selectedCategory = bp.category;
    if (this.demolishMode) {
      this.demolishMode = false;
      this._clearDemolishHighlight();
    }
    if (this.moveMode && !this.movingRecord) {
      this.moveMode = false;
      this._clearMoveHighlight();
    }
    if (this.pathPaintMode) {
      this.pathPaintMode = false;
      this.isPainting = false;
      this.ghostMeshContainer.visible = true;
      if (this.ghostArrow) this.ghostArrow.visible = true;
    }
    if (this.active) {
      this._rebuildGhostMesh();
      this._updateGhostVisibility();

      // Preload all component kits if custom/official blueprint and rebuild ghost mesh once kits arrive
      if (bp.isCustomBlueprint && bp.customDoc?.blueprint?.components) {
        const paths = bp.customDoc.blueprint.components
          .map((c) => PART_REGISTRY.find((p) => p.id === c.assetId)?.path)
          .filter(Boolean);
        if (paths.length > 0) {
          preloadKits(paths).then(() => {
            if (this.selectedBlueprintId === bp.id && this.active) {
              this._rebuildGhostMesh();
            }
          }).catch(() => {});
        }
      }
    }
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:blueprintSelected', { blueprintId: bp.id });
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      pathPaintMode: this.pathPaintMode,
      selectedCategory: this.selectedCategory,
      selectedBlueprintId: this.selectedBlueprintId,
      selectedTint: this.selectedTint,
    });
  }

  setTint(tintId) {
    this.selectedTint = tintId || null;
    if (this.selectedBlueprintId || this.movingRecord) {
      if (this.movingRecord) {
        this.movingRecord.tint = this.selectedTint;
      }
      this._rebuildGhostMesh();
    }
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:tintChanged', { tint: this.selectedTint });
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      pathPaintMode: this.pathPaintMode,
      selectedCategory: this.selectedCategory,
      selectedBlueprintId: this.selectedBlueprintId,
      selectedTint: this.selectedTint,
    });
  }

  getSelectedBlueprint() {
    return this.selectedBlueprintId ? getBlueprintById(this.selectedBlueprintId) : null;
  }

  setDemolishMode(flag) {
    if (flag) this._putAway('demolish');
    this.demolishMode = !!flag;
    this._updateGhostVisibility();
    if (!this.demolishMode) {
      this._clearDemolishHighlight();
    }
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      selectedBlueprintId: this.selectedBlueprintId,
    });
  }

  setMoveMode(flag) {
    if (flag) this._putAway('move');
    this.moveMode = !!flag;
    if (!this.moveMode && this.movingRecord) {
      this.cancelMovingStructure();
    }
    this._updateGhostVisibility();
    if (!this.moveMode) {
      this._clearMoveHighlight();
    }
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      pathPaintMode: this.pathPaintMode,
      selectedBlueprintId: this.selectedBlueprintId,
    });
  }

  // ---------------------------------------------------------------------------
  // WEGEBAU & PFADE TERRAFORMING (Interactive Real-Time Ground Painting)
  // ---------------------------------------------------------------------------
  setPathPaintMode(flag) {
    if (flag) this._putAway('path');
    this.pathPaintMode = !!flag;
    if (this.pathPaintMode) {
      this.ghostMeshContainer.visible = false;
      if (this.ghostArrow) this.ghostArrow.visible = false;
      this._updatePathBrushRing();
      G.ui?.toast?.(`Wegebau aktiviert: [Pinsel: ${this._getBrushName(this.selectedBrushType)}] — Linksklick oder Ziehen zum Zeichnen.`, 3.0);
    } else {
      this.isPainting = false;
      this.ghostMeshContainer.visible = true;
      if (this.ghostArrow) this.ghostArrow.visible = true;
      this._rebuildGhostMesh();
    }
    this._updateGhostVisibility();
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      pathPaintMode: this.pathPaintMode,
      selectedBrushType: this.selectedBrushType,
      pathBrushRadius: this.pathBrushRadius,
      selectedBlueprintId: this.selectedBlueprintId,
    });
  }

  setPathBrush(type, radius) {
    if (type) this.selectedBrushType = type;
    if (radius) this.pathBrushRadius = radius;
    if (this.pathPaintMode) {
      this._updatePathBrushRing();
    }
    G.audio?.play?.('ui_click');
    G.events?.emit('buildmode:changed', {
      active: this.active,
      demolishMode: this.demolishMode,
      moveMode: this.moveMode,
      pathPaintMode: this.pathPaintMode,
      selectedBrushType: this.selectedBrushType,
      pathBrushRadius: this.pathBrushRadius,
      selectedBlueprintId: this.selectedBlueprintId,
    });
  }

  _getBrushName(type) {
    if (GROUND_TILE_STYLES[type]) return GROUND_TILE_STYLES[type].name;
    switch (type) {
      case 'cobblestone': return 'Kopfsteinpflaster';
      case 'dirt': return 'Trampelpfad (Erde)';
      case 'grass': return 'Frische Wiese';
      case 'auto_mix': return 'Natürlicher Mix (Zufall)';
      case 'ash': return 'Ur-Boden / Brache (Löschen)';
      default: return 'Weg';
    }
  }

  _getBrushColor(type) {
    if (GROUND_TILE_STYLES[type]) return GROUND_TILE_STYLES[type].ringHex || 0xf0ca78;
    switch (type) {
      case 'cobblestone': return 0xf0ca78;
      case 'dirt': return 0xb58245;
      case 'grass': return 0x48bb78;
      case 'auto_mix': return 0xd9c26a;
      case 'ash': return 0x88929e;
      default: return 0xf0ca78;
    }
  }

  _updatePathBrushRing() {
    if (!this.ghostRing) return;
    const r = this.pathBrushRadius || 2.5;
    this.ghostRing.geometry.dispose();
    const ringGeo = new THREE.RingGeometry(Math.max(0.2, r - 0.15), r + 0.1, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.ghostRing.geometry = ringGeo;
    this.ghostRing.material.color.setHex(this._getBrushColor(this.selectedBrushType));
    this.ghostRing.material.opacity = 0.95;
    if (this.ghostArrow) this.ghostArrow.visible = false;
  }

  /** Liegt der Punkt im eigenen Baugebiet (Burghof oder Anspruch eines Glutsteins)? */
  insideClaim(x, z, areaId = G.world?.id) {
    return this.getActiveTerritoryClaims(areaId).some((c) => Math.abs(x - c.x) <= c.halfSize && Math.abs(z - c.z) <= c.halfSize);
  }

  /** Gespeicherte Pinselstriche eines Gebiets. */
  _strokes(areaId = G.world?.id) {
    const s = G.settlement?.getState ? G.settlement.getState() : (G.character ? (G.character.settlement ||= {}) : {});
    s.paintedGround ||= {};
    return (s.paintedGround[areaId] ||= []);
  }

  _setStrokes(areaId, list) { this._strokes(areaId); G.settlement.getState().paintedGround[areaId] = list.slice(); }

  paintGroundAt(x, z) {
    const splat = G.world?.splat;
    if (!splat || !this.insideClaim(x, z)) return;

    const r = this.pathBrushRadius || 2.5;
    const type = this.selectedBrushType || 'cobblestone';
    const list = this._strokes();
    const last = list[list.length - 1];
    if (last && last.type === type && last.radius === r && Math.hypot(last.x - x, last.z - z) <= 0.45) return;

    const st = { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)), type, radius: r };
    list.push(st);
    this._stampGround(splat, isCustomGroundBrush(type) ? ensureTerrainPaintOverlay(splat) : splat._customOverlay || null, st);
    if (!isCustomGroundBrush(type)) splat.updateTexture({ x: st.x, z: st.z, r: r * 1.6 });
    this.maskGrass(splat, G.world.id, { x: st.x, z: st.z, r });
    this.hasUnsavedChanges = true;
    if (!this._paintSaveTimer) {
      this._paintSaveTimer = setTimeout(() => {
        this._paintSaveTimer = null;
        G.save?.write?.('ground_paint');
      }, 800);
    }
  }

  /** Einen Pinselstrich auftragen: beim Malen, beim Laden und nach Rückgängig genau gleich. */
  _stampGround(splat, overlay, { x, z, type, radius: r = 2.5 }) {
    if (isCustomGroundBrush(type)) { overlay?.paint(x, z, r, type); return; }
    overlay?.erase(x, z, r);
    if (type === 'cobblestone') {
      splat.circle(2, x, z, r, 1.0, 0.45, 'max');
    } else if (type === 'dirt') {
      splat.circle(2, x, z, r, 0.9, 0.45, 'sub');
      splat.circle(1, x, z, r, 1.0, 0.45, 'max');
      splat.bareCircle(x, z, r);
    } else if (type === 'grass') {
      splat.circle(2, x, z, r, 0.9, 0.45, 'sub');
      splat.circle(1, x, z, r, 0.9, 0.45, 'sub');
      splat.circle(0, x, z, r, 1.0, 0.45, 'max');
      splat.bareCircle(x, z, r, 0.4, 'sub');
    } else if (type === 'auto_mix') {
      // natürlicher Mix: Pflasterkern, Erdrand und Grasflecken, je nach Stelle verschieden
      const h = (k) => { const v = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
      const jx = (h(1) - 0.5) * r * 0.45, jz = (h(2) - 0.5) * r * 0.45;
      splat.circle(1, x + jx, z + jz, r * 1.05, 0.72, 0.55, 'max');
      if (h(3) < 0.65) splat.circle(2, x - jx * 0.6, z - jz * 0.6, r * 0.62, 0.85, 0.50, 'max');
      if (h(4) < 0.55) splat.circle(0, x + jz * 0.8, z - jx * 0.8, r * 0.72, 0.65, 0.60, 'max');
    } else if (type === 'ash') {
      for (const ch of [0, 1, 2]) splat.circle(ch, x, z, r, 1.0, 0.45, 'sub');
      splat.bareCircle(x, z, r);
    }
  }

  /** Boden eines Gebiets aus dem Urzustand und den gespeicherten Strichen neu aufbauen. */
  refreshGroundPaint(force = false) {
    const splat = G.world?.splat, areaId = G.world?.id;
    if (!splat?._pristine || !G.character) return;
    const list = G.character.settlement?.paintedGround?.[areaId];
    if (!force && splat._paintedFrom === list && splat._paintedN === (list?.length || 0)) return;
    splat.toPristine();
    this.applySavedGroundPaint(splat, areaId);
    this.maskGrass(splat, areaId);
    splat._paintedFrom = list; splat._paintedN = list?.length || 0;
  }

  /** Grashalme auf selbst angelegten Wegen ausblenden; es zählt der oberste Strich an der Stelle. */
  maskGrass(splat, areaId, area = null) {
    const grass = splat?.grass;
    if (!grass) return;
    grass.userData.strokes(G.character?.settlement?.paintedGround?.[areaId] || [], area);
  }

  // ---------------------------------------------------------------------------
  // COMMAND PATTERN & UNDO / REDO / SESSION SNAPSHOT (Vor- & Zurück-Blättern)
  // ---------------------------------------------------------------------------
  executeCommand(cmd) {
    if (typeof cmd.do === 'function') {
      cmd.do();
    }
    this.undoStack.push(cmd);
    if (this.undoStack.length > this.maxUndoSteps) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.hasUnsavedChanges = true;
    this._touched = true;
    G.events?.emit('buildmode:historyChanged', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    G.events?.emit('buildmode:changed', { active: this.active });
  }

  canUndo() {
    return this.undoStack && this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack && this.redoStack.length > 0;
  }

  undo() {
    if (!this.canUndo()) {
      G.audio?.play?.('ui_error');
      G.ui?.toast?.('Kein vorheriger Schritt zum Rückgängigmachen.', 1.8);
      return false;
    }
    const cmd = this.undoStack.pop();
    if (cmd && typeof cmd.undo === 'function') {
      cmd.undo();
    }
    this.redoStack.push(cmd);
    this.hasUnsavedChanges = true;
    G.audio?.play?.('ui_toggle');
    G.ui?.toast?.(`Rückgängig: ${cmd.name || 'Aktion'}`, 2.2);
    G.events?.emit('buildmode:historyChanged', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    G.events?.emit('buildmode:changed', { active: this.active });
    return true;
  }

  redo() {
    if (!this.canRedo()) {
      G.audio?.play?.('ui_error');
      G.ui?.toast?.('Kein weiterer Schritt zum Wiederholen.', 1.8);
      return false;
    }
    const cmd = this.redoStack.pop();
    if (cmd && typeof cmd.do === 'function') {
      cmd.do();
    }
    this.undoStack.push(cmd);
    this.hasUnsavedChanges = true;
    G.audio?.play?.('ui_toggle');
    G.ui?.toast?.(`Wiederholen: ${cmd.name || 'Aktion'}`, 2.2);
    G.events?.emit('buildmode:historyChanged', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    G.events?.emit('buildmode:changed', { active: this.active });
    return true;
  }

  centerCameraOnHamlet() {
    const claims = this.getActiveTerritoryClaims();
    const primary = claims[0];
    if (primary && !primary.isProvinceArea) {
      this.buildCamTarget.set(primary.x, 0, primary.z);
    } else if (G.player) {
      this.buildCamTarget.copy(G.player.pos);
    }
    G.audio?.play?.('ui_click');
    G.ui?.toast?.('Kamera auf Burg- & Siedlungszentrum zentriert', 2.0);
  }

  pipetteStructure(spawned) {
    if (!spawned || !spawned.record) return;
    const bp = getBlueprintById(spawned.record.blueprintId);
    if (!bp) return;
    this.selectBlueprint(bp.id);
    if (spawned.record.tint) {
      this.setTint(spawned.record.tint);
    }
    if (spawned.record.rot !== undefined) {
      this.targetRotation = spawned.record.rot;
      this.currentRotation = spawned.record.rot;
    }
    G.audio?.play?.('ui_click');
    G.ui?.toast?.(`Bauplan übernommen: ${bp.name}`, 2.5);
  }

  saveSession() {
    G.save?.write?.('build_mode_manual_save');
    this._sessionSnapshot = this._createSessionSnapshot();
    this.hasUnsavedChanges = false;
    G.audio?.play?.('ui_confirm');
    G.ui?.toast?.('Siedlungsbau & Wege dauerhaft gespeichert!', 2.5);
    G.events?.emit('buildmode:historyChanged', { canUndo: this.canUndo(), canRedo: this.canRedo() });
    G.events?.emit('buildmode:changed', { active: this.active });
    return true;
  }

  revertSession() {
    if (this._sessionSnapshot) {
      this._restoreSessionSnapshot(this._sessionSnapshot);
    }
    this.undoStack = [];
    this.redoStack = [];
    this.hasUnsavedChanges = false;
    G.audio?.play?.('ui_cancel');
    G.ui?.toast?.('Bausitzung abgebrochen — Alle Änderungen verworfen.', 3.0);
    this.setActive(false);
    return true;
  }

  _createSessionSnapshot() {
    const s = G.settlement?.getState ? G.settlement.getState() : (G.character ? (G.character.settlement ||= {}) : {});
    return {
      customStructures: JSON.parse(JSON.stringify(this.getStructuresState())),
      buildingPositions: JSON.parse(JSON.stringify(s.buildingPositions || {})),
      paintedGround: JSON.parse(JSON.stringify(s.paintedGround || {})),
      fieldProps: JSON.parse(JSON.stringify(s.fieldProps || {})),
      resources: JSON.parse(JSON.stringify(G.settlement?.resources || {})),
      gold: G.character?.gold || 0,
    };
  }

  _restoreSessionSnapshot(snapshot) {
    if (!snapshot) return;
    const s = G.settlement?.getState ? G.settlement.getState() : (G.character?.settlement);
    if (s) {
      s.customStructures = JSON.parse(JSON.stringify(snapshot.customStructures || []));
      s.buildingPositions = JSON.parse(JSON.stringify(snapshot.buildingPositions || {}));
      s.paintedGround = JSON.parse(JSON.stringify(snapshot.paintedGround || {}));
      s.fieldProps = JSON.parse(JSON.stringify(snapshot.fieldProps || {}));
      if (snapshot.resources) {
        s.resources = JSON.parse(JSON.stringify(snapshot.resources));
      }
    }
    if (G.character && snapshot.gold !== undefined) {
      G.character.gold = snapshot.gold;
    }

    const areaId = G.world?.id || 'town';
    // Re-spawn all custom structures for this area
    this.clearAreaVisuals();
    for (const record of this.getAreaStructures(areaId)) {
      this._spawnStructure3D(record, { animate: false });
    }

    // Re-spawn all historical town structures if in town
    if (areaId === 'town' && G.townStructures) {
      G.townStructures.spawnAll();
    }

    // Restore splat data
    this.refreshGroundPaint(true);
    fieldProps.sync();

    // Resync pastures
    if (G.animals) {
      G.animals.syncPasturesForArea(areaId);
    }

    G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
  }

  _applyStructureMove(rec, x, z, rot) {
    if (rec.isFieldProp) { fieldProps.set(rec.propKey, { x, z, rot }); return; }
    if (rec.isTownStructure && G.townStructures) {
      G.townStructures.setStructurePosition(rec.structureId, x, z, rot);
      const inst = G.townStructures.instances?.get(rec.structureId);
      if (inst?.group) {
        inst.group.visible = true;
        inst.group.scale.setScalar(1.0);
        inst.group.traverse((o) => { o.visible = true; });
      }
      return;
    }
    if (rec.isCorePlot && G.settlement) {
      G.settlement.setPlotPosition(rec.plotId, x, z, rot);
      const pObj = G.settlement.plots?.get(rec.plotId);
      if (pObj?.group) {
        pObj.group.visible = true;
        pObj.group.scale.setScalar(1.0);
        pObj.group.traverse((o) => { o.visible = true; });
      }
      return;
    }
    rec.x = x;
    rec.z = z;
    rec.rot = rot;
    this._spawnStructure3D(rec, { animate: false });
    const spawned = this.spawnedRecords.get(rec.uid);
    if (spawned?.group) {
      spawned.group.visible = true;
      spawned.group.scale.setScalar(1.0);
      spawned.group.traverse((o) => { o.visible = true; });
    }
    const bp = getBlueprintById(rec.blueprintId);
    if (bp?.isWardstone && this.active) {
      this._rebuildTerritoryRings();
    }
    if (bp?.pastureDef) {
      G.animals?.updatePasturePosition?.(rec.uid, x, z);
    }
  }

  applySavedGroundPaint(splat, areaId) {
    if (!splat) return;
    const strokes = G.character?.settlement?.paintedGround?.[areaId] || [];
    const overlay = strokes.some((st) => isCustomGroundBrush(st.type)) ? ensureTerrainPaintOverlay(splat) : splat._customOverlay || null;
    overlay?.clear();
    for (const st of strokes) this._stampGround(splat, overlay, st);
    if (splat._texture) splat.updateTexture();
  }

  toggleGridSnap() {
    this.gridSnap = !this.gridSnap;
    G.audio?.play?.('ui_click');
    G.ui?.toast?.(`Raster-Ausrichtung (1.0m): ${this.gridSnap ? 'AKTIV' : 'FREI'}`, 1.8);
    G.events?.emit('buildmode:changed', { active: this.active, gridSnap: this.gridSnap });
  }

  toggleInstantBuild() {
    this.instantBuild = !this.instantBuild;
    G.audio?.play?.('ui_click');
    G.ui?.toast?.(
      this.instantBuild
        ? 'Bauweise: Sofort-Errichtung (Baumeister-Modus)'
        : 'Bauweise: Baugerüst & Bauhammer (ARPG-Haptik)',
      2.2
    );
    G.events?.emit('buildmode:changed', { active: this.active, instantBuild: this.instantBuild });
  }

  rotate(steps = 1) {
    this.targetRotation = (this.targetRotation + steps * ROT_STEP) % TAU;
    if (this.targetRotation < 0) this.targetRotation += TAU;
    G.events?.emit('buildmode:rotated', { rotation: this.targetRotation });
  }

  /**
   * Rotate a placed world structure in-place (from context menu, keys or tools)
   */
  rotateStructure(targetOrUid, newRot) {
    let target = null;
    if (typeof targetOrUid === 'string') {
      target = this.spawnedRecords.get(targetOrUid);
    } else {
      target = targetOrUid;
    }
    if (!target || !target.record) return false;
    if (target.locked) return this._refuse(target);

    const rec = target.record;
    const oldRot = rec.rot || 0;
    const targetRot = Number(((newRot % TAU + TAU) % TAU).toFixed(4));
    const name = target.blueprint?.name || 'Bauwerk';

    this.executeCommand({
      type: 'rotate',
      name: `Drehen: ${name}`,
      do: () => {
        rec.rot = targetRot;
        if (target.group) {
          target.group.rotation.y = targetRot;
        }
        if (rec.isTownStructure && G.townStructures) {
          G.townStructures.setStructurePosition(rec.structureId, rec.x, rec.z, targetRot);
        }
        if (rec.isCorePlot && G.settlement) {
          G.settlement.setPlotPosition(rec.plotId, rec.x, rec.z, targetRot);
        }
        if (rec.isFieldProp) fieldProps.set(rec.propKey, { x: rec.x, z: rec.z, rot: targetRot });
        G.save?.write?.('build_mode_rotate_structure');
        G.events?.emit('buildmode:changed', { active: this.active });
      },
      undo: () => {
        rec.rot = oldRot;
        if (target.group) {
          target.group.rotation.y = oldRot;
        }
        if (rec.isTownStructure && G.townStructures) {
          G.townStructures.setStructurePosition(rec.structureId, rec.x, rec.z, oldRot);
        }
        if (rec.isCorePlot && G.settlement) {
          G.settlement.setPlotPosition(rec.plotId, rec.x, rec.z, oldRot);
        }
        if (rec.isFieldProp) fieldProps.set(rec.propKey, { x: rec.x, z: rec.z, rot: oldRot });
        G.save?.write?.('build_mode_rotate_structure');
        G.events?.emit('buildmode:changed', { active: this.active });
      },
    });

    G.fx?.burst?.('sparks', rec.x, 1.0, rec.z, { count: 12 });
    G.audio?.play?.('ui_toggle');
    G.ui?.toast?.(`„${name}“ gedreht (${Math.round((targetRot * 180) / Math.PI)}°)`, 2.0);
    return true;
  }

  // ---------------------------------------------------------------------------
  // GHOST HOLOGRAM & TERRITORY RING VISUALS
  // ---------------------------------------------------------------------------
  _initGhostVisuals() {
    this.ghostMatValid = new THREE.MeshStandardMaterial({
      color: 0x28e07d,
      emissive: 0x148547,
      emissiveIntensity: 0.85,
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });

    this.ghostMatInvalid = new THREE.MeshStandardMaterial({
      color: 0xff4444,
      emissive: 0x991111,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });

    this.ghostMatDemolish = new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xb82500,
      emissiveIntensity: 0.9,
      roughness: 0.4,
      transparent: true,
      opacity: 0.78,
    });

    this.ghostMatMove = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.1,
      transparent: true,
      opacity: 0.75,
    });

    // Footprint ring on the ground
    const ringGeo = new THREE.RingGeometry(1.85, 2.05, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38e584,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.ghostRing = new THREE.Mesh(ringGeo, ringMat);
    this.ghostRing.position.y = 0.07;
    this.ghostGroup.add(this.ghostRing);

    // Direction indicator triangle pointing towards +Z (front of building)
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.55);
    arrowShape.lineTo(-0.38, -0.15);
    arrowShape.lineTo(0.38, -0.15);
    arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xffdf7a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.ghostArrow = new THREE.Mesh(arrowGeo, arrowMat);
    this.ghostArrow.position.set(0, 0.09, 2.25);
    this.ghostGroup.add(this.ghostArrow);
  }

  _rebuildGhostMesh() {
    while (this.ghostMeshContainer.children.length > 0) {
      this.ghostMeshContainer.remove(this.ghostMeshContainer.children[0]);
    }

    // 1. Moving a Core Settlement Plot or Town Structure in Emberwatch
    if (this.movingRecord?.isCorePlot || this.movingRecord?.isTownStructure || this.movingRecord?.isFieldProp) {
      const srcGroup = this.movingRecord.group;
      if (srcGroup && srcGroup.children.length > 0) {
        const cloned = srcGroup.clone(true);
        cloned.position.set(0, 0, 0);
        cloned.rotation.y = 0;
        cloned.visible = true;
        cloned.traverse((o) => {
          o.visible = true;
        });
        this.ghostMeshContainer.add(cloned);
      } else {
        const r = this.movingRecord.def?.radius || 3.5;
        const fallbackGeo = new THREE.CylinderGeometry(r * 0.85, r, 2.5, 24);
        fallbackGeo.translate(0, 1.25, 0);
        const fallbackMesh = new THREE.Mesh(fallbackGeo, this.ghostMatMove);
        this.ghostMeshContainer.add(fallbackMesh);
      }
      const mat = this.lastValidation?.valid !== false ? this.ghostMatMove : this.ghostMatInvalid;
      this.ghostMeshContainer.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
          o.material = mat;
        }
      });
      const r = this.movingRecord.def?.radius || 3.5;
      if (this.ghostRing) {
        this.ghostRing.geometry.dispose();
        const ringGeo = new THREE.RingGeometry(Math.max(0.4, r - 0.2), r + 0.1, 48);
        ringGeo.rotateX(-Math.PI / 2);
        this.ghostRing.geometry = ringGeo;
        this.ghostRing.material.color.setHex(this.lastValidation?.valid !== false ? 0x38bdf8 : 0xff4848);
      }
      if (this.ghostArrow) {
        this.ghostArrow.position.set(0, 0.09, r + 0.35);
      }
      return;
    }

    const bp = this.getSelectedBlueprint();
    if (!bp) return;

    if (!this._kitsReady(bp)) {
      this._ensureKitsLoaded([bp]).then(() => {
        if (this.active && this.getSelectedBlueprint()?.id === bp.id) this._rebuildGhostMesh();
      }).catch(() => {});
      return;
    }

    buildBlueprintMeshes(bp, this.ghostMeshContainer, { includeLight: false, includeFoundation: true, tint: this.selectedTint });

    // Apply hologram material to all children
    const isValid = this.lastValidation ? this.lastValidation.valid : true;
    const mat = this.movingRecord ? this.ghostMatMove : (isValid ? this.ghostMatValid : this.ghostMatInvalid);
    this.ghostMeshContainer.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.material = mat;
      }
    });

    // Update footprint ring radius to match blueprint
    const r = bp.footprint?.radius || 2.0;
    if (this.ghostRing) {
      this.ghostRing.geometry.dispose();
      const ringGeo = new THREE.RingGeometry(Math.max(0.4, r - 0.14), r + 0.08, 48);
      ringGeo.rotateX(-Math.PI / 2);
      this.ghostRing.geometry = ringGeo;
    }
    if (this.ghostArrow) {
      this.ghostArrow.position.set(0, 0.09, r + 0.35);
    }
  }

  _updateGhostMaterial(isValid) {
    const targetMat = this.movingRecord ? (isValid ? this.ghostMatMove : this.ghostMatInvalid) : (isValid ? this.ghostMatValid : this.ghostMatInvalid);
    this.ghostMeshContainer.traverse((o) => {
      if (o.isMesh && o.material !== targetMat) {
        o.material = targetMat;
      }
    });
    if (this.ghostRing) {
      const ringColor = this.movingRecord ? (isValid ? 0x38bdf8 : 0xff4848) : (isValid ? 0x38e584 : 0xff4848);
      this.ghostRing.material.color.setHex(ringColor);
    }
  }

  _getMovingBlueprint(record = this.movingRecord) {
    if (!record) return null;
    if (record.isFieldProp) return record.blueprint;
    if (record.isCorePlot) {
      const def = record.def || G.settlement?.getPlotDef?.(record.plotId) || {};
      const r = def.radius || 4.0;
      return {
        id: record.plotId,
        name: def.name || 'Hauptgebäude',
        category: 'citadel',
        allowedAreas: ['town'],
        footprint: { radius: r, colliderRadius: r },
      };
    }
    if (record.isTownStructure) {
      const def = record.def || G.townStructures?.getStructureDef(record.structureId) || {};
      const r = def.radius || 3.2;
      return {
        id: record.structureId,
        name: def.name || 'Stadtstruktur',
        category: def.category || 'citadel',
        allowedAreas: ['town'],
        footprint: { radius: r, colliderRadius: r },
      };
    }
    return getBlueprintById(record.blueprintId);
  }

  /** Baukosten eines Plans, mit dem Nachlass aus dem Meisterausbau (core/unlocks.js). */
  costOf(bp) {
    const mul = 1 - (G.unlocks?.bonus?.('buildCostPct') || 0) / 100;
    return Object.fromEntries(Object.entries(bp?.cost || {}).map(([k, v]) => [k, Math.ceil(v * mul)]));
  }

  /** Helper: is a progressive build district currently unlocked for the player? */
  isDistrictUnlocked(claimDef) {
    if (!claimDef || claimDef.alwaysUnlocked || claimDef.isProvinceArea || claimDef.isTownWalls) return true;
    if (claimDef.unlockKey && G.unlocks?.has?.(claimDef.unlockKey)) return true;
    const townTier = G.settlement?.getTownTier?.()?.tier || 1;
    if (claimDef.reqTier && townTier >= claimDef.reqTier) return true;
    if (claimDef.reqQuest && G.quests?.state?.(claimDef.reqQuest) === 'done') return true;
    return false;
  }

  /**
   * Returns all active (unlocked) territorial claims in the current area.
   */
  getActiveTerritoryClaims(areaId = G.world?.id) {
    if (areaId === 'town') {
      return [{ id: 'town_walls', name: 'Zitadelle Hallstein', x: 0, z: 0, minX: -41.5, maxX: 41.5, minZ: -41.5, maxZ: 41.5, halfSize: 41.5, radius: 41.5, isTownWalls: true }];
    }
    const claims = [];
    const defaults = DEFAULT_VILLAGE_CLAIMS[areaId] || [];
    for (const c of defaults) {
      if (!this.isDistrictUnlocked(c)) continue;
      if (c.isProvinceArea) {
        claims.push({ ...c });
        continue;
      }
      const dynamicRadius = Math.max(c.radius || 34, getClaimBoundaryRadius(c.id, c.radius || 34));
      claims.push({
        ...c,
        radius: dynamicRadius,
        halfSize: dynamicRadius,
      });
    }
    // Add any player-built Glutsteine (sanctuary_wardstone) as square territory claims
    for (const st of this.getAreaStructures(areaId)) {
      if (st.blueprintId === 'sanctuary_wardstone' && st.state === 'built') {
        const dynamicRadius = getClaimBoundaryRadius(st.uid, 38);
        claims.push({
          id: st.uid,
          name: 'Glutstein des Weilers',
          x: st.x,
          z: st.z,
          halfSize: dynamicRadius,
          radius: dynamicRadius,
          isWardstone: true,
        });
      }
    }
    return claims;
  }

  _rebuildTerritoryRings() {
    while (this.territoryGroup.children.length > 0) {
      const ch = this.territoryGroup.children[0];
      if (ch.geometry) ch.geometry.dispose();
      this.territoryGroup.remove(ch);
    }
    const areaId = G.world?.id;
    if (areaId === 'town') {
      // Full perimeter wall border (Square 83x83m)
      const hw = 41.5;
      const pts = [
        new THREE.Vector3(-hw, 0.12, -hw),
        new THREE.Vector3(hw, 0.12, -hw),
        new THREE.Vector3(hw, 0.12, -hw),
        new THREE.Vector3(hw, 0.12, hw),
        new THREE.Vector3(hw, 0.12, hw),
        new THREE.Vector3(-hw, 0.12, hw),
        new THREE.Vector3(-hw, 0.12, hw),
        new THREE.Vector3(-hw, 0.12, -hw),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: 0xf3c969,
        transparent: true,
        opacity: 0.75,
      });
      const lines = new THREE.LineSegments(geo, mat);
      this.territoryGroup.add(lines);
      return;
    }

    // In village / fields: Square Claims with glowing gold borders
    const claims = this.getActiveTerritoryClaims(areaId);
    for (const c of claims) {
      const hs = c.halfSize || 45;
      const pts = [
        new THREE.Vector3(c.x - hs, 0.12, c.z - hs),
        new THREE.Vector3(c.x + hs, 0.12, c.z - hs),
        new THREE.Vector3(c.x + hs, 0.12, c.z - hs),
        new THREE.Vector3(c.x + hs, 0.12, c.z + hs),
        new THREE.Vector3(c.x + hs, 0.12, c.z + hs),
        new THREE.Vector3(c.x - hs, 0.12, c.z + hs),
        new THREE.Vector3(c.x - hs, 0.12, c.z + hs),
        new THREE.Vector3(c.x - hs, 0.12, c.z - hs),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: 0xf3c969,
        transparent: true,
        opacity: 0.65,
      });
      const lines = new THREE.LineSegments(geo, mat);
      this.territoryGroup.add(lines);
    }
  }

  // ---------------------------------------------------------------------------
  // PLACEMENT VALIDATION (Collision, NavMesh, Territory, Areas & Costs)
  // ---------------------------------------------------------------------------
  validatePlacement(x, z, rot, bp = (this.movingRecord ? this._getMovingBlueprint() : this.getSelectedBlueprint())) {
    if (!bp) return { valid: false, reason: 'Kein Bauplan gewählt', code: 'no_bp' };
    const locked = !this.movingRecord && lockOf(bp);
    if (locked) return { valid: false, reason: locked, code: 'locked' };

    const areaId = G.world?.id || 'greyfields';

    // Check if location falls inside player's own active castle or hamlet territory claim
    const claims = this.getActiveTerritoryClaims(areaId);
    // The castle courtyard (town walls) is the player's own claim too: citadel wings may only be built there.
    let insidePlayerClaim = false;
    if (claims.length > 0) {
      insidePlayerClaim = claims.some((c) => {
        const hs = c.halfSize || c.radius || 28;
        return x >= c.x - hs && x <= c.x + hs && z >= c.z - hs && z <= c.z + hs;
      });
    }

    // 0. Dynamic Quest & NPC Sanctuary Protection check (Protects towns, NPCs, and quest zones)
    // Within player's own territory, building around villagers and craftsmen is fully allowed.
    if (!this.movingRecord?.isTownStructure && !this.movingRecord?.isCorePlot) {
      const sanctuaryCheck = isPointInProtectedZone(areaId, x, z, { isPlayerClaim: insidePlayerClaim });
      if (sanctuaryCheck.protected) {
        return {
          valid: false,
          reason: sanctuaryCheck.reason || 'Geschütztes Quest- & NPC-Sicherheitsgebiet! Baugrenze unantastbar.',
          code: 'sanctuary_protected',
        };
      }
    }

    // 0b. Strict Castle vs Village segregation (Decorations are allowed anywhere; moving existing structures bypasses new construction checks)
    if (!this.movingRecord?.isTownStructure && !this.movingRecord?.isCorePlot && bp.category !== 'decor') {
      if (areaId === 'town') {
        if (bp.category === 'housing' || bp.category === 'production' || bp.isWardstone) {
          return {
            valid: false,
            reason: 'Einfache Dorf- und Bauernbauten dürfen nur außerhalb der Burg in den Wendelauen errichtet werden.',
            code: 'village_only_in_fields',
          };
        }
      } else if (areaId === 'greyfields') {
        if (bp.category === 'citadel') {
          return {
            valid: false,
            reason: 'Monumentale Zitadellen- und Schlossflügel dürfen nur innerhalb von Hallstein errichtet werden.',
            code: 'citadel_only_in_town',
          };
        }
      }
    }

    if (bp.allowedAreas && !bp.allowedAreas.includes(areaId)) {
      return {
        valid: false,
        reason: 'Dieser Bauplan ist in der aktuellen Region nicht gestattet.',
        code: 'wrong_area',
      };
    }

    // 1. Territory check ("Quadratisches Baugebiet / Festungsmauern")
    if (claims.length > 0) {
      if (areaId === 'town') {
        // Full fortress courtyard right up to the outer stone walls
        const insideWalls = (x >= -41.5 && x <= 41.5 && z >= -41.5 && z <= 41.5);
        if (!insideWalls) {
          return {
            valid: false,
            reason: 'Außerhalb der Festungsmauern von Hallstein!',
            code: 'out_of_territory',
          };
        }
      } else {
        if (bp.isWardstone) {
          const withinExpansionRange = claims.some((c) => {
            const hs = (c.halfSize || c.radius || 48) + 35;
            return Math.abs(x - c.x) <= hs && Math.abs(z - c.z) <= hs;
          });
          if (!withinExpansionRange) {
            return {
              valid: false,
              reason: 'Zu weit vom bestehenden Siedlungsgebiet entfernt (max. 35m außerhalb)',
              code: 'out_of_territory',
            };
          }
          const tooCloseToWardstone = claims.some((c) => c.isWardstone && Math.hypot(x - c.x, z - c.z) < 22);
          if (tooCloseToWardstone) {
            return {
              valid: false,
              reason: 'Zu nah an einem bestehenden Glutstein (mind. 22m Abstand)',
              code: 'wardstone_overlap',
            };
          }
        } else {
          // Square territory validation so adjacent territories connect seamlessly
          const insideAny = claims.some((c) => {
            const hs = c.halfSize || c.radius || 48;
            return Math.abs(x - c.x) <= hs && Math.abs(z - c.z) <= hs;
          });
          if (!insideAny) {
            return {
              valid: false,
              reason: 'Außerhalb des Siedlungsgebiets! Errichte einen Glutstein zur Erweiterung.',
              code: 'out_of_territory',
            };
          }
        }
      }
    }

    // 2. NavMesh Walkable check
    const r = bp.footprint?.colliderRadius || 1.4;
    if (G.nav && typeof G.nav.isWalkable === 'function') {
      const checkPts = [
        [x, z],
        [x + r * 0.7, z],
        [x - r * 0.7, z],
        [x, z + r * 0.7],
        [x, z - r * 0.7],
      ];
      for (const [px, pz] of checkPts) {
        if (!G.nav.isWalkable(px, pz)) {
          const inWay = fieldProps.area === areaId ? fieldProps.blocker(px, pz, 0) : null;
          return {
            valid: false,
            reason: inWay ? `Im Weg: ${inWay.name}${inWay.locked() ? '' : ' (erst versetzen oder entfernen)'}` : 'Ungünstiger Baugrund (Klippe, Mauer oder unwegsames Gelände)',
            code: 'unwalkable',
          };
        }
      }
    }

    // 3. Gate protections
    if (areaId === 'town' && Math.hypot(x - 0, z - (-42)) < 6.0) {
      return { valid: false, reason: 'Nordtor-Durchgang muss frei bleiben', code: 'gate_blocked' };
    }
    if (areaId === 'greyfields' && Math.hypot(x - 28, z - 122) < 6.5) {
      return { valid: false, reason: 'Stadttor-Zugang nach Hallstein muss frei bleiben', code: 'gate_blocked' };
    }

    // 4. Solid world colliders (walkable ground tiles can be placed freely right up to buildings & NPCs)
    if (!bp.isGroundTile) {
      for (const c of wsState.colliders) {
        if (!c.solid) continue;
        if (this.movingRecord?.collider && (c === this.movingRecord.collider || this.movingRecord.collider.parts?.includes(c))) continue;
        const dist = Math.hypot(x - c.x, z - c.z);
        const minAllowed = bp.footprint?.isLinear ? (c.r + r * 0.45) : (c.r + r * 0.82);
        if (dist < minAllowed) {
          return { valid: false, reason: 'Blockiert durch bestehendes Bauwerk oder Hindernis', code: 'collider' };
        }
      }

      // 5. In Emberwatch, check core settlement plots and other town structures
      if (areaId === 'town') {
        if (G.settlement) {
          for (const plotDef of BUILDING_DEFS) {
            if (this.movingRecord?.isCorePlot && this.movingRecord.plotId === plotDef.id) continue;
            const pDef = G.settlement.getPlotDef?.(plotDef.id) || plotDef;
            const pR = pDef.radius || 3.8;
            if (Math.hypot(x - pDef.x, z - pDef.z) < pR + r * 0.75) {
              return { valid: false, reason: `Reserviert für Bauplatz: ${pDef.name}`, code: 'main_plot' };
            }
          }
        }
        if (G.townStructures) {
          for (const tDef of G.townStructures.getAll()) {
            if (this.movingRecord?.isTownStructure && this.movingRecord.structureId === tDef.id) continue;
            const tR = tDef.radius || 3.0;
            if (Math.hypot(x - tDef.x, z - tDef.z) < (tR + r) * 0.72) {
              return { valid: false, reason: `Blockiert durch: ${tDef.name}`, code: 'town_structure_overlap' };
            }
          }
        }
      }

      // 6. Player body proximity
      if (G.player?.pos && !bp.footprint?.isLinear) {
        const heroDist = Math.hypot(x - G.player.pos.x, z - G.player.pos.z);
        if (heroDist < r + 0.55) {
          return { valid: false, reason: 'Spielfigur steht mitten im Bauplatz!', code: 'hero_inside' };
        }
      }
    }

    // 7. Resource check (bypassed if moving an already-built building)
    if (!this.movingRecord && G.settlement && !G.settlement.canAfford(this.costOf(bp))) {
      return { valid: false, reason: 'Nicht genügend Rohstoffe für diesen Bauplan', code: 'cannot_afford' };
    }

    return { valid: true, reason: this.movingRecord ? 'Neuer Standort gültig [Linksklick zum Absetzen]' : 'Bereit zum Platzieren [Linksklick]', code: 'ok' };
  }

  // ---------------------------------------------------------------------------
  // WORLD CLICKS, MOVE MODE, HAMMER & DEMOLITION ACTIONS
  // ---------------------------------------------------------------------------
  _handleWorldLeftClick() {
    if (!G.input?.groundValid) return;

    const x = this.cursorWorld.x;
    const z = this.cursorWorld.z;

    // 0. Path Paint Mode: Left click paints directly onto terrain splat
    if (this.pathPaintMode) {
      this.paintGroundAt(x, z);
      return;
    }

    // 1. Demolish Mode active
    if (this.demolishMode) {
      if (this.hoveredDemolishRecord) {
        this.demolishStructure(this.hoveredDemolishRecord.record.uid);
      } else {
        G.ui?.toast?.(this.lockedHover ? `${this.lockedHover.blueprint.name}: ${this.lockedHover.locked || 'lässt sich nur versetzen'}.` : 'Hier ist nichts, was sich entfernen lässt.', 2.0);
      }
      return;
    }

    // 2. Currently holding a building to place down (Moving)
    if (this.movingRecord) {
      const bp = this._getMovingBlueprint();
      const check = this.validatePlacement(x, z, this.targetRotation, bp);
      if (!check.valid) {
        G.audio?.play?.('ui_error');
        G.ui?.toast?.(check.reason, 2.5);
        return;
      }
      this.finishMovingStructure(x, z, this.targetRotation);
      return;
    }

    // 3. Move Mode active
    const hitStructure = this.hoveredMoveRecord || this.findStructureAtPointer(4.0);
    if (this.moveMode && hitStructure) {
      this.startMovingStructure(hitStructure);
      return;
    }

    // 4. Normal placement of selected blueprint (Takes priority over auto-pickup so existing buildings never vanish!)
    if (this.selectedBlueprintId && !this.moveMode) {
      const bp = this.getSelectedBlueprint();
      if (bp) {
        const check = this.validatePlacement(x, z, this.targetRotation, bp);
        if (!check.valid) {
          G.audio?.play?.('ui_error');
          G.ui?.toast?.(check.reason, 2.5);
          return;
        }

        const buildImmediately = this.instantBuild || !!G.input?.shift || bp.category === 'decor';
        this.placeStructure(bp.id, x, z, this.targetRotation, { instant: buildImmediately });
        // After placing: clear selection so nothing is attached to the cursor (except in a series)
        if (!this.repeatPlacement) this.selectBlueprint(null);
        return;
      }
    }

    // 5. If NO blueprint is selected: clicking on an unfinished scaffolding site strikes it with hammer
    const directHit = this.hoveredMoveRecord || this.findStructureAtPointer(2.2);
    if (directHit && directHit.record?.state === 'constructing') {
      this.strikeConstructionSite(directHit.record.uid);
      return;
    }

    // 6. If NO blueprint is selected: clicking directly on an existing building picks it up to move it
    if (!this.demolishMode && directHit) {
      this.startMovingStructure(directHit);
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // MOVE STRUCTURES ("GEBÄUDE VERSETZEN")
  // ---------------------------------------------------------------------------
  startMovingStructure(targetOrUid) {
    this._clearMoveHighlight();
    this._clearDemolishHighlight();

    let target = null;
    if (typeof targetOrUid === 'string') {
      const isTownPrefix = targetOrUid.startsWith('town_');
      const isTownDef = G.townStructures && (isTownPrefix || G.townStructures.getStructureDef(targetOrUid));
      if (isTownDef) {
        let structureId = targetOrUid;
        let tDef = G.townStructures.getStructureDef(structureId);
        if (!tDef && structureId.startsWith('town_town_')) {
          structureId = structureId.replace(/^town_/, '');
          tDef = G.townStructures.getStructureDef(structureId);
        }
        if (!tDef && structureId.startsWith('town_')) {
          const stripped = structureId.replace(/^town_/, '');
          tDef = G.townStructures.getStructureDef(stripped);
          if (tDef) structureId = stripped;
        }
        if (!tDef && !structureId.startsWith('town_')) {
          const prefixed = 'town_' + structureId;
          tDef = G.townStructures.getStructureDef(prefixed);
          if (tDef) structureId = prefixed;
        }
        const inst = G.townStructures.instances?.get(structureId);
        if (tDef) {
          target = {
            isTownStructure: true,
            structureId,
            def: tDef,
            group: inst?.group || null,
            collider: inst?.collider || null,
            interactHandle: inst?.interactHandle || null,
            record: {
              uid: `town_${structureId}`,
              blueprintId: structureId,
              x: tDef.x,
              z: tDef.z,
              rot: tDef.rot || 0,
              isTownStructure: true,
              structureId,
              state: 'built',
            },
            blueprint: {
              id: structureId,
              name: tDef.name,
              category: tDef.category || 'citadel',
              footprint: { radius: tDef.radius || 3.2, colliderRadius: tDef.radius || 3.2 },
            },
          };
        }
      } else if (targetOrUid.startsWith('plot_')) {
        const plotId = targetOrUid.replace('plot_', '');
        const pDef = G.settlement?.getPlotDef?.(plotId) || BUILDING_DEFS.find((d) => d.id === plotId);
        const pObj = G.settlement?.plots?.get(plotId);
        if (pDef) {
          target = {
            isCorePlot: true,
            plotId,
            def: pDef,
            group: pObj?.group || null,
            collider: pObj?.collider || null,
            interactHandle: pObj?.interactHandle || null,
            record: {
              uid: targetOrUid,
              blueprintId: plotId,
              x: pDef.x,
              z: pDef.z,
              rot: pDef.rot || 0,
              isCorePlot: true,
              plotId,
              state: 'built',
            },
            blueprint: {
              id: plotId,
              name: pDef.name,
              category: 'citadel',
              footprint: { radius: pDef.radius || 4.0, colliderRadius: pDef.radius || 4.0 },
            },
          };
        }
      } else {
        target = this.spawnedRecords.get(targetOrUid);
      }
    } else {
      target = targetOrUid;
    }

    if (!target) return false;
    if (target.locked) return this._refuse(target);

    if (target.isFieldProp) {
      target.group = fieldProps.ghostOf(target.def);
      this.movingRecord = { ...target.record, blueprint: target.blueprint, def: target.def, group: target.group };
      fieldProps.lift(target.propKey);
    } else if (target.isTownStructure) {
      this.movingRecord = {
        ...target.record,
        isTownStructure: true,
        structureId: target.structureId,
        def: target.def,
        group: target.group,
        collider: target.collider,
        interactHandle: target.interactHandle,
      };
    } else if (target.isCorePlot) {
      this.movingRecord = {
        ...target.record,
        isCorePlot: true,
        plotId: target.plotId,
        def: target.def,
        group: target.group,
        collider: target.collider,
        interactHandle: target.interactHandle,
      };
    } else {
      this.movingRecord = target.record;
      this.movingRecord.isCorePlot = false;
      this.movingRecord.isTownStructure = false;
      this.movingRecord.group = target.group;
      this.movingRecord.collider = target.collider;
      this.movingRecord.interactHandle = target.interactHandle;
    }
    this.movingOrigPos = { x: target.record.x, z: target.record.z, rot: target.record.rot || 0 };

    // Temporarily hide original 3D group and remove its collider
    if (target.group) target.group.visible = false;
    if (target.collider) {
      removeCollider(target.collider);
      target.collider = null;
    }
    if (target.interactHandle) {
      target.interactHandle.remove?.();
      target.interactHandle = null;
    }

    this.selectedBlueprintId = target.record.blueprintId;
    this.selectedCategory = target.blueprint?.category || 'citadel';
    this.targetRotation = target.record.rot || 0;
    this.currentRotation = target.record.rot || 0;

    this._rebuildGhostMesh();
    this.ghostGroup.visible = true;

    G.audio?.play?.('ui_toggle');
    G.ui?.toast?.(`„${target.blueprint?.name || 'Bauwerk'}“ aufgenommen. Wähle neuen Standort [Linksklick], Drehen [R], Abbrechen [Rechtsklick/ESC].`, 3.5);
    G.events?.emit('buildmode:changed', { active: this.active, movingRecord: this.movingRecord });
    return true;
  }

  finishMovingStructure(newX, newZ, newRot) {
    if (!this.movingRecord) return false;

    const rec = this.movingRecord;
    const oldX = this.movingOrigPos.x;
    const oldZ = this.movingOrigPos.z;
    const oldRot = this.movingOrigPos.rot;
    const nx = Number(newX.toFixed(2));
    const nz = Number(newZ.toFixed(2));
    const nrot = Number(newRot.toFixed(4));
    const bp = this.movingRecord.blueprint || getBlueprintById(rec.blueprintId);
    const name = bp?.name || 'Bauwerk';
    const r = bp?.footprint?.radius || 2.5;

    this.movingRecord = null;
    this.movingOrigPos = null;
    this.selectedBlueprintId = null;
    this._rebuildGhostMesh();
    this._updateGhostVisibility();

    this.executeCommand({
      type: 'move',
      name: `Versetzen: ${name}`,
      do: () => {
        this._applyStructureMove(rec, nx, nz, nrot);
      },
      undo: () => {
        this._applyStructureMove(rec, oldX, oldZ, oldRot);
      },
    });

    G.fx?.ring?.(nx, nz, 0x38bdf8, r + 0.8, 0.75, { startRadius: 0.3, intensity: 2.2 });
    G.fx?.burst?.('sparks', nx, 1.2, nz, { count: 20 });
    G.audio?.play?.('world_forge_hammer', { x: nx, z: nz });
    G.ui?.toast?.(`„${name}“ erfolgreich an neuen Standort versetzt!`, 3.0);

    G.save?.write?.('custom_building_move');
    G.events?.emit('buildmode:changed', { active: this.active, movingRecord: null, selectedBlueprintId: null });
    return true;
  }

  cancelMovingStructure() {
    if (!this.movingRecord || !this.movingOrigPos) return;

    const rec = this.movingRecord;
    if (rec.isFieldProp) {
      fieldProps.drop(rec.propKey);
      G.ui?.toast?.(`Versetzen abgebrochen. ${rec.blueprint.name}: wieder am alten Platz.`, 2.2);
      this.movingRecord = null;
      this.movingOrigPos = null;
      this.selectedBlueprintId = null;
      this._rebuildGhostMesh();
      this._updateGhostVisibility();
      G.events?.emit('buildmode:changed', { active: this.active, movingRecord: null, selectedBlueprintId: null });
      return;
    }
    if (rec.isTownStructure && G.townStructures) {
      G.townStructures.setStructurePosition(rec.structureId, this.movingOrigPos.x, this.movingOrigPos.z, this.movingOrigPos.rot);
      const inst = G.townStructures.instances?.get(rec.structureId);
      if (inst?.group) {
        inst.group.visible = true;
        inst.group.scale.setScalar(1.0);
        inst.group.traverse((o) => { o.visible = true; });
      }
      G.ui?.toast?.('Versetzen abgebrochen. Bauwerk steht wieder am Ursprungsort.', 2.5);
      this.movingRecord = null;
      this.movingOrigPos = null;
      this.selectedBlueprintId = null;
      this._rebuildGhostMesh();
      this._updateGhostVisibility();
      G.events?.emit('buildmode:changed', { active: this.active, movingRecord: null, selectedBlueprintId: null });
      return;
    }

    if (rec.isCorePlot && G.settlement) {
      G.settlement.setPlotPosition(rec.plotId, this.movingOrigPos.x, this.movingOrigPos.z, this.movingOrigPos.rot);
      const pObj = G.settlement.plots?.get(rec.plotId);
      if (pObj?.group) {
        pObj.group.visible = true;
        pObj.group.scale.setScalar(1.0);
        pObj.group.traverse((o) => { o.visible = true; });
      }
      G.ui?.toast?.('Versetzen abgebrochen. Bauwerk steht wieder am Ursprungsort.', 2.5);
      this.movingRecord = null;
      this.movingOrigPos = null;
      this.selectedBlueprintId = null;
      this._rebuildGhostMesh();
      this._updateGhostVisibility();
      G.events?.emit('buildmode:changed', { active: this.active, movingRecord: null, selectedBlueprintId: null });
      return;
    }

    rec.x = this.movingOrigPos.x;
    rec.z = this.movingOrigPos.z;
    rec.rot = this.movingOrigPos.rot;

    this._spawnStructure3D(rec, { animate: false });
    const spawned = this.spawnedRecords.get(rec.uid);
    if (spawned?.group) {
      spawned.group.visible = true;
      spawned.group.scale.setScalar(1.0);
      spawned.group.traverse((o) => { o.visible = true; });
    }
    G.ui?.toast?.('Versetzen abgebrochen. Bauwerk steht wieder am Ursprungsort.', 2.5);

    this.movingRecord = null;
    this.movingOrigPos = null;
    this.selectedBlueprintId = null;
    this._rebuildGhostMesh();
    this._updateGhostVisibility();
    G.events?.emit('buildmode:changed', { active: this.active, movingRecord: null, selectedBlueprintId: null });
  }

  /**
    * Places a new blueprint in the current area and deducts settlement resources.
    */
  placeStructure(blueprintId, x, z, rot = 0, { instant = false, free = false } = {}) {
    const bp = getBlueprintById(blueprintId);
    if (!bp || (!free && lockOf(bp))) return null;

    const cost = this.costOf(bp);
    if (!free && G.settlement && bp.cost) {
      if (!G.settlement.canAfford(cost)) {
        G.ui?.toast?.(`Nicht genügend Rohstoffe für ${bp.name}!`, 2.5);
        return null;
      }
    }

    const areaId = G.world?.id || 'greyfields';
    const uid = `bld_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const isDecor = bp.category === 'decor';
    const buildInstant = instant || isDecor;
    const record = {
      uid,
      blueprintId: bp.id,
      areaId,
      x: Number(x.toFixed(2)),
      z: Number(z.toFixed(2)),
      rot: Number(rot.toFixed(4)),
      tint: this.selectedTint || bp.defaultTint || null,
      state: buildInstant ? 'built' : 'constructing',
      progress: buildInstant ? (bp.workSteps || 1) : 0,
      maxProgress: bp.workSteps || 3,
      createdAt: Date.now(),
    };

    this.executeCommand({
      type: 'place',
      name: `Bau: ${bp.name}`,
      do: () => {
        if (!free && bp.cost && G.settlement) {
          G.settlement.spendResources(cost);
        }
        const list = this.getStructuresState();
        if (!list.some((s) => s.uid === record.uid)) {
          list.push(record);
        }
        this._spawnStructure3D(record, { animate: true });
        if (record.state === 'built') {
          this._playCompletionEffects(record, bp);
          if (bp.isWardstone && this.active) this._rebuildTerritoryRings();
          if (bp.pastureDef) G.animals?.registerPasture?.(record.uid, bp.pastureDef, record.x, record.z);
        } else {
          G.fx?.burst?.('dust', record.x, 0.3, record.z, { count: 16 });
          G.audio?.play?.('world_forge_hammer', { x: record.x, z: record.z });
          G.ui?.toast?.(
            `Baustelle abgesteckt: ${bp.name}! Schlage mit dem Bauhammer (${record.maxProgress}x Klick oder [E]), um das Werk zu errichten.`,
            3.5
          );
        }
        G.save?.write?.('custom_building_place');
        G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
        G.events?.emit('buildmode:structurePlaced', { record, blueprint: bp });
      },
      undo: () => {
        this._removeSpawnedStructure3D(record.uid);
        const list = this.getStructuresState();
        const idx = list.findIndex((s) => s.uid === record.uid);
        if (idx >= 0) list.splice(idx, 1);
        if (bp.pastureDef) G.animals?.unregisterPasture?.(record.uid);
        if (bp.isWardstone && this.active) this._rebuildTerritoryRings();
        if (!free && bp.cost && G.settlement) G.settlement.addResources(cost);
        G.save?.write?.('custom_building_undo_place');
        G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
      },
    });

    return record;
  }

  /**
   * Advances a construction site by 1 hammer strike ("Bauhammer-Schlag").
   */
  strikeConstructionSite(uid) {
    const spawned = this.spawnedRecords.get(uid);
    if (!spawned) return false;
    const { record } = spawned;
    if (record.state === 'built') return false;

    const bp = getBlueprintById(record.blueprintId);
    if (!bp) return false;

    // Face player towards building site if close
    if (G.player?.pos) {
      const dx = record.x - G.player.pos.x;
      const dz = record.z - G.player.pos.z;
      G.player.rot = Math.atan2(dx, dz);
      if (typeof G.player.triggerAttackVisual === 'function') {
        G.player.triggerAttackVisual();
      }
    }

    record.progress = Math.min(record.maxProgress, (record.progress || 0) + 1);

    G.fx?.burst?.('sparks', record.x, 1.1, record.z, { count: 18 });
    G.audio?.play?.('world_forge_hammer', { x: record.x, z: record.z });
    G.cam?.shake?.(0.08, 0.14);

    if (record.progress >= record.maxProgress) {
      record.state = 'built';
      this._spawnStructure3D(record, { animate: true });
      this._playCompletionEffects(record, bp);
      if (bp.isWardstone && this.active) {
        this._rebuildTerritoryRings();
      }
      if (bp.pastureDef) {
        G.animals?.registerPasture?.(record.uid, bp.pastureDef, record.x, record.z);
      }
      G.save?.write?.('custom_building_complete');
      G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
      G.events?.emit('buildmode:structureCompleted', { record, blueprint: bp });
    } else {
      if (spawned.innerGroup) {
        const ratio = record.progress / record.maxProgress;
        const scaleY = 0.22 + ratio * 0.75;
        spawned.innerGroup.scale.set(0.92, scaleY, 0.92);
      }
      if (spawned.interactHandle) {
        spawned.interactHandle.label = `Baustelle: ${bp.name} (${record.progress}/${record.maxProgress})`;
        spawned.interactHandle.sub = `Bauhammer schwingen [E / Klick] · Noch ${record.maxProgress - record.progress} Schläge`;
      }
      G.ui?.toast?.(`Bauhammer-Schlag (${record.progress}/${record.maxProgress}) — ${bp.name} wächst empor!`, 1.8);
      G.save?.write?.('custom_building_hammer');
    }
    return true;
  }

  _playCompletionEffects(record, bp) {
    const r = bp.footprint?.radius || 2.2;
    G.fx?.ring?.(record.x, record.z, 0xffd26a, r + 1.0, 0.85, { startRadius: 0.4, thickness: 0.5, intensity: 2.2 });
    G.fx?.burst?.('sparks', record.x, 1.5, record.z, { count: 28 });
    G.audio?.play?.('world_chest_open', { x: record.x, z: record.z });
    G.audio?.play?.('world_forge_hammer', { x: record.x, z: record.z });
    G.cam?.shake?.(0.16, 0.26);
    G.ui?.toast?.(`${bp.name} fertiggestellt! (${bp.stats?.bonusLabel || 'Dorf gestärkt'})`, 3.8);
  }

  /**
   * Demolishes a structure by UID and refunds 75% of its resource cost.
   */
  /** Sagt, warum ein Objekt stehen bleibt. */
  _refuse(target) {
    G.audio?.play?.('ui_error');
    G.ui?.toast?.(`${target.blueprint?.name || 'Das'}: ${target.locked || 'lässt sich nur versetzen'}.`, 2.4);
    return false;
  }

  /** Etwas aus der Landschaft entfernen (Baum, Fels, Zaun ...). */
  removeFieldProp(key) {
    const e = fieldProps.entries.get(key);
    if (!e) return false;
    const t = fieldProps.target(e);
    if (!t.removable) return this._refuse(t);
    const at = { x: e.x, z: e.z, rot: e.rot };
    this._clearDemolishHighlight();
    this._clearMoveHighlight();
    this.executeCommand({
      type: 'clear',
      name: `Entfernen: ${e.name}`,
      do: () => { fieldProps.set(key, { gone: true }); G.save?.write?.('field_prop_remove'); },
      undo: () => { fieldProps.set(key, at); G.save?.write?.('field_prop_undo'); },
    });
    G.fx?.burst?.('dust', at.x, 0.6, at.z, { count: 14 });
    G.audio?.play?.('world_forge_hammer', { x: at.x, z: at.z });
    return true;
  }

  demolishStructure(uid) {
    if (String(uid).startsWith('prop_')) return this.removeFieldProp(String(uid).slice(5));
    if (String(uid).startsWith('plot_') || String(uid).startsWith('town_')) {
      G.audio?.play?.('ui_error');
      G.ui?.toast?.('Historische Stadt- und Burggebäude können mit [V/M] versetzt, aber nicht abgerissen werden!', 3.0);
      return false;
    }

    const list = this.getStructuresState();
    const idx = list.findIndex((st) => st.uid === uid);
    if (idx < 0) return false;

    const record = list[idx];
    const bp = getBlueprintById(record.blueprintId);

    // Refund 75% of costs
    const refund = {};
    if (bp?.cost && G.settlement) {
      for (const [k, val] of Object.entries(this.costOf(bp))) {
        const amount = Math.floor(val * 0.75);
        if (amount > 0) refund[k] = amount;
      }
    }

    this.executeCommand({
      type: 'demolish',
      name: `Abriss: ${bp ? bp.name : 'Bauwerk'}`,
      do: () => {
        const l = this.getStructuresState();
        const i = l.findIndex((s) => s.uid === record.uid);
        if (i >= 0) l.splice(i, 1);
        this._removeSpawnedStructure3D(record.uid);
        this.hoveredDemolishRecord = null;
        if (bp?.pastureDef) G.animals?.unregisterPasture?.(record.uid);
        if (bp?.isWardstone && this.active) this._rebuildTerritoryRings();
        if (refund && G.settlement) {
          G.settlement.addResources(refund);
        }
        G.fx?.burst?.('dust', record.x, 0.8, record.z, { count: 22 });
        G.audio?.play?.('world_forge_hammer', { x: record.x, z: record.z });
        G.ui?.toast?.(`${bp ? bp.name : 'Bauwerk'} abgerissen (75% Rohstoffe zurückerstattet).`, 2.8);
        G.save?.write?.('custom_building_demolish');
        G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
        G.events?.emit('buildmode:structureDemolished', { uid: record.uid, blueprint: bp, refund });
      },
      undo: () => {
        const l = this.getStructuresState();
        if (!l.some((s) => s.uid === record.uid)) l.push(record);
        this._spawnStructure3D(record, { animate: true });
        if (bp?.pastureDef && record.state === 'built') G.animals?.registerPasture?.(record.uid, bp.pastureDef, record.x, record.z);
        if (bp?.isWardstone && this.active) this._rebuildTerritoryRings();
        if (refund && G.settlement) {
          G.settlement.spendResources(refund);
        }
        G.save?.write?.('custom_building_undo_demolish');
        G.events?.emit('settlement:changed', { resources: G.settlement?.resources });
      },
    });

    return true;
  }

  findStructureAt(x, z, maxRadius = 4.2) {
    let best = null;
    let bestDist = maxRadius;

    // 1. Check custom player-built structures
    for (const spawned of this.spawnedRecords.values()) {
      if (spawned.record === this.movingRecord) continue;
      const r = spawned.blueprint?.footprint?.radius || 2.0;
      const d = Math.hypot(x - spawned.record.x, z - spawned.record.z);
      if (d <= Math.max(maxRadius, r) && d < bestDist) {
        bestDist = d;
        best = spawned;
      }
    }

    // 2. Check existing Emberwatch settlement buildings
    const areaId = G.world?.id;
    if (areaId === 'town' && G.settlement) {
      for (const baseDef of BUILDING_DEFS) {
        if (this.movingRecord?.isCorePlot && this.movingRecord.plotId === baseDef.id) continue;
        const pDef = G.settlement.getPlotDef?.(baseDef.id) || baseDef;
        const r = pDef.radius || 4.0;
        const d = Math.hypot(x - pDef.x, z - pDef.z);
        if (d <= Math.max(maxRadius, r) && d < bestDist) {
          bestDist = d;
          const pObj = G.settlement.plots?.get(baseDef.id);
          best = {
            isCorePlot: true,
            plotId: baseDef.id,
            def: pDef,
            level: G.settlement.getBuildingLevel(baseDef.id),
            group: pObj?.group || null,
            collider: pObj?.collider || null,
            interactHandle: pObj?.interactHandle || null,
            record: {
              uid: `plot_${baseDef.id}`,
              blueprintId: baseDef.id,
              x: pDef.x,
              z: pDef.z,
              rot: pDef.rot || 0,
              isCorePlot: true,
              plotId: baseDef.id,
              state: 'built',
            },
            blueprint: {
              id: baseDef.id,
              name: pDef.name,
              category: 'citadel',
              footprint: { radius: r, colliderRadius: r },
            },
          };
        }
      }
    }

    // 3. Check movable Emberwatch town structures (houses, campfire, waypoint, stash, well, stall, etc.)
    if (areaId === 'town' && G.townStructures) {
      for (const tDef of G.townStructures.getAll()) {
        if (this.movingRecord?.isTownStructure && this.movingRecord.structureId === tDef.id) continue;
        const r = tDef.radius || 3.2;
        const d = Math.hypot(x - tDef.x, z - tDef.z);
        if (d <= Math.max(maxRadius, r) && d < bestDist) {
          bestDist = d;
          const inst = G.townStructures.instances.get(tDef.id);
          best = {
            isTownStructure: true,
            structureId: tDef.id,
            def: tDef,
            group: inst?.group || null,
            collider: inst?.collider || null,
            interactHandle: inst?.interactHandle || null,
            record: {
              uid: `town_${tDef.id}`,
              blueprintId: tDef.id,
              x: tDef.x,
              z: tDef.z,
              rot: tDef.rot || 0,
              isTownStructure: true,
              structureId: tDef.id,
              state: 'built',
            },
            blueprint: {
              id: tDef.id,
              name: tDef.name,
              category: tDef.category || 'citadel',
              footprint: { radius: r, colliderRadius: r },
            },
          };
        }
      }
    }

    return best;
  }

  /**
   * Finds a structure under the cursor pointer using 3D mesh raycasting first
   * (essential for clicking tree foliage/crowns, roofs, and decorations), falling
   * back to 2D proximity search from ground coordinates.
   */
  findStructureAtPointer(searchRadius = 4.0, { props = true } = {}) {
    const claims = props && this.active && fieldProps.area === G.world?.id ? this.getActiveTerritoryClaims() : null;
    let prop = null;   // Gegenstand der Landschaft unter dem Zeiger; ein Bauwerk davor hat Vorrang
    if (G.cam?.camera && G.input?.mouse?.ndc) {
      try {
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(G.input.mouse.ndc, G.cam.camera);
        if (claims) prop = fieldProps.hit(raycaster, claims);
        const testGroups = [];
        for (const sp of this.spawnedRecords.values()) {
          if (sp.group) testGroups.push(sp.group);
        }
        if (G.townStructures?.instances) {
          for (const inst of G.townStructures.instances.values()) {
            if (inst.group) testGroups.push(inst.group);
          }
        }
        if (testGroups.length > 0) {
          const hits = raycaster.intersectObjects(testGroups, true);
          for (const hit of hits) {
            if (prop && prop.distance < hit.distance) break;
            let curr = hit.object;
            while (curr) {
              if (curr.userData?.customStructureUid) {
                const sp = this.spawnedRecords.get(curr.userData.customStructureUid);
                if (sp) return sp;
              }
              if (curr.userData?.townStructureId && G.townStructures) {
                const tDef = G.townStructures.getStructureDef(curr.userData.townStructureId);
                if (tDef) {
                  const inst = G.townStructures.instances?.get(tDef.id);
                  const r = tDef.radius || 3.2;
                  return {
                    isTownStructure: true,
                    structureId: tDef.id,
                    def: tDef,
                    group: inst?.group || null,
                    collider: inst?.collider || null,
                    interactHandle: inst?.interactHandle || null,
                    record: {
                      uid: `town_${tDef.id}`,
                      blueprintId: tDef.id,
                      x: tDef.x,
                      z: tDef.z,
                      rot: tDef.rot || 0,
                      isTownStructure: true,
                      structureId: tDef.id,
                      state: 'built',
                    },
                    blueprint: {
                      id: tDef.id,
                      name: tDef.name,
                      category: tDef.category || 'decor',
                      footprint: { radius: r, colliderRadius: r },
                    },
                  };
                }
              }
              if (curr.name?.startsWith('town_struct_') && G.townStructures) {
                const sId = curr.name.replace('town_struct_', '');
                const tDef = G.townStructures.getStructureDef(sId);
                if (tDef) {
                  const inst = G.townStructures.instances?.get(sId);
                  const r = tDef.radius || 3.2;
                  return {
                    isTownStructure: true,
                    structureId: sId,
                    def: tDef,
                    group: inst?.group || null,
                    collider: inst?.collider || null,
                    interactHandle: inst?.interactHandle || null,
                    record: {
                      uid: `town_${sId}`,
                      blueprintId: sId,
                      x: tDef.x,
                      z: tDef.z,
                      rot: tDef.rot || 0,
                      isTownStructure: true,
                      structureId: sId,
                      state: 'built',
                    },
                    blueprint: {
                      id: sId,
                      name: tDef.name,
                      category: tDef.category || 'decor',
                      footprint: { radius: r, colliderRadius: r },
                    },
                  };
                }
              }
              curr = curr.parent;
            }
          }
        }
      } catch (err) {
        // Fallback silently if raycasting encounters any transient node issue
      }
    }

    const gx = this.cursorWorld?.x ?? G.input?.ground?.x ?? 0;
    const gz = this.cursorWorld?.z ?? G.input?.ground?.z ?? 0;
    if (prop) return fieldProps.target(prop.entry);
    const near = this.findStructureAt(gx, gz, searchRadius);
    const e = claims ? fieldProps.at(gx, gz, claims) : null;
    if (e && !(near && Math.hypot(gx - near.record.x, gz - near.record.z) < (near.blueprint?.footprint?.radius || 2))) return fieldProps.target(e);
    return near;
  }

  // ---------------------------------------------------------------------------
  // 3D SPAWNING & INTERACT HANDLES
  // ---------------------------------------------------------------------------
  /** Die Modelle dieser Baupläne laden (dazu die drei Grundkästen). Alle Baupläne zusammen wären 66 MB. */
  async _ensureKitsLoaded(blueprints = []) {
    await preloadKits([PROPS_GLB, TOWN_GLB, FIELDS_GLB, ...getBlueprintAssetPaths(blueprints)]);
  }

  _kitsReady(bp) {
    return [PROPS_GLB, TOWN_GLB, FIELDS_GLB, ...getBlueprintAssetPaths([bp])].every((p) => isKitSettled(p));
  }

  /** Bauwerke des Gebiets aufstellen. Die Welt ruft das hinter dem Ladebildschirm auf, 'area:enter' danach noch einmal. */
  async onAreaEnter(areaId) {
    this.refreshGroundPaint();
    if (fieldProps.area === areaId) fieldProps.sync();   // der Held kann ein schon gebautes Gebiet betreten (Titelbild)
    const standing = this.getAreaStructures(areaId);
    if (this._loadedArea === areaId && this.spawnedRecords.size === standing.length
      && standing.every((r) => this.spawnedRecords.get(r.uid)?.record === r)) return this._entering;
    this._entering = this._enterArea(areaId);
    return this._entering;
  }

  async _enterArea(areaId) {
    this.clearAreaVisuals();
    this._loadedArea = areaId;
    if (this.active) {
      this.setActive(false);
    }

    if (G.scene) {
      if (this.group.parent !== G.scene) G.scene.add(this.group);
      if (this.ghostGroup.parent !== G.scene) G.scene.add(this.ghostGroup);
      if (this.territoryGroup.parent !== G.scene) G.scene.add(this.territoryGroup);
    }

    const areaList = this.getAreaStructures(areaId);
    if (areaList.length === 0) return;

    await this._ensureKitsLoaded(areaList.map((r) => getBlueprintById(r.blueprintId)));
    if (this._loadedArea !== areaId) return;
    for (const record of areaList) {
      this._spawnStructure3D(record, { animate: false });
    }
  }

  onAreaExit() {
    this._loadedArea = null;
    if (this.active) this.setActive(false);
    this.clearAreaVisuals();
  }

  clearAreaVisuals() {
    for (const uid of Array.from(this.spawnedRecords.keys())) {
      this._removeSpawnedStructure3D(uid);
    }
    this.spawnedRecords.clear();
    this.animating = [];
    this._loadedArea = null;
  }

  _removeSpawnedStructure3D(uid) {
    const sp = this.spawnedRecords.get(uid);
    if (!sp) return;
    if (sp.collider) removeCollider(sp.collider);
    if (sp.interactHandle) sp.interactHandle.remove();
    if (sp.group) {
      if (sp.group.parent) sp.group.parent.remove(sp.group);
      G.assets?.disposeObject(sp.group);   // nur Eigenes freigeben: die Modelle teilen sich alle Bauwerke
    }
    this.spawnedRecords.delete(uid);
  }

  _spawnStructure3D(record, { animate = false } = {}) {
    this._removeSpawnedStructure3D(record.uid);

    const bp = getBlueprintById(record.blueprintId);
    if (!bp) return null;

    if (!this._kitsReady(bp)) {
      // Modell noch unterwegs (frisch gewählter Bauplan): gleich noch einmal aufstellen, sobald es da ist
      this._ensureKitsLoaded([bp]).then(() => {
        if (this.spawnedRecords.get(record.uid)?.record === record) this._spawnStructure3D(record, { animate: false });
      }).catch(() => {});
    }

    if (G.scene && this.group.parent !== G.scene) {
      G.scene.add(this.group);
    }

    const bldGroup = new THREE.Group();
    bldGroup.name = `custom_${record.blueprintId}_${record.uid}`;
    bldGroup.position.set(record.x, 0, record.z);
    bldGroup.rotation.y = record.rot || 0;
    bldGroup.scale.setScalar(1.0);
    bldGroup.visible = true;
    this.group.add(bldGroup);

    let crystalMesh = null;
    let innerGroup = null;
    let ring = null;

    if (record.state === 'constructing') {
      const ratio = (record.progress || 0) / Math.max(1, record.maxProgress || 3);
      const res = buildScaffoldingMeshes(bp, bldGroup, ratio, record.tint);
      innerGroup = res.innerGroup;
      ring = res.ring;
    } else {
      const res = buildBlueprintMeshes(bp, bldGroup, { includeLight: true, includeFoundation: true, tint: record.tint, merged: this._kitsReady(bp) });
      crystalMesh = res.crystalMesh;
    }

    // Minimaler Kollisionsradius: Bodenplatten, Pflanzen & kleine Deko erhalten KEINE Kollision
    const rawColR = bp.footprint?.colliderRadius;
    const isWalkableProp = !!(
      bp.isGroundTile ||
      bp.footprint?.isPurelyWalkable ||
      rawColR === 0 ||
      (bp.category === 'decor' && (rawColR === undefined || rawColR <= 1.2))
    );
    const colR = isWalkableProp ? 0 : Math.max(0.35, (rawColR ?? 1.2) * 0.72);
    const shape = colR > 0 && bp.isCustomBlueprint ? houseCircles(bp.customDoc) : [];
    const collider = shape.length ? addColliderGroup(record.x, record.z, record.rot || 0, shape, colR) : colR > 0 ? addCollider(record.x, record.z, colR) : null;

    // Interactive world handle
    let interactHandle = null;
    if (G.interact) {
      if (record.state === 'constructing') {
        interactHandle = G.interact.add({
          id: `custom_site_${record.uid}`,
          x: record.x,
          z: record.z,
          r: (bp.footprint?.radius || 2.0) + 0.8,
          y: 1.8,
          label: `Baustelle: ${bp.name} (${record.progress || 0}/${record.maxProgress || 3})`,
          sub: `Bauhammer schwingen [E / Klick] · Noch ${(record.maxProgress || 3) - (record.progress || 0)} Schläge`,
          color: '#ffba42',
          walk: true,
          onUse: () => {
            this.strikeConstructionSite(record.uid);
          },
        });
      } else if (bp.interactAction || bp.category === 'housing' || bp.category === 'production' || bp.category === 'citadel' || bp.isWardstone) {
        const FrontOffset = (bp.footprint?.radius || 1.8) * 0.75;
        const ix = record.x + Math.sin(record.rot || 0) * FrontOffset;
        const iz = record.z + Math.cos(record.rot || 0) * FrontOffset;

        interactHandle = G.interact.add({
          id: `custom_bld_${record.uid}`,
          x: ix,
          z: iz,
          r: 2.0,
          y: 1.9,
          label: bp.name,
          sub: bp.stats?.bonusLabel || bp.subtitle,
          color: bp.isWardstone ? '#ffd464' : '#88ffaa',
          walk: true,
          onUse: () => {
            this._triggerBuildingInteraction(record, bp);
          },
        });
      }
    }

    bldGroup.traverse((o) => {
      if (o.isMesh) {
        o.userData.customStructureUid = record.uid;
        o.visible = true;
      }
    });

    if (animate) {
      bldGroup.scale.setScalar(0.85);
      this.animating.push({ obj: bldGroup, t: 0, dur: 0.2 });
    }

    const spawned = {
      record,
      blueprint: bp,
      group: bldGroup,
      collider,
      interactHandle,
      crystalMesh,
      innerGroup,
      ring,
      savedMats: null,
    };
    this.spawnedRecords.set(record.uid, spawned);
    return spawned;
  }

  _triggerBuildingInteraction(record, bp) {
    const p = G.player;
    if (bp.interactAction === 'heal') {
      if (p && p.alive) {
        p.hp = p.maxHp;
        G.fx?.ring?.(record.x, record.z, 0x55ff99, 2.8, 0.7, { startRadius: 0.3, intensity: 2.0 });
        G.audio?.play?.('shrine_use', { x: record.x, z: record.z });
        G.ui?.toast?.('Kräuter- & Heilerstube: Deine Wunden wurden vollständig geheilt!', 3.2);
      }
    } else if (bp.interactAction === 'well_drink') {
      if (p && p.alive) {
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
        G.fx?.ring?.(record.x, record.z, 0x66ccff, 2.2, 0.65, { startRadius: 0.3, intensity: 1.8 });
        G.audio?.play?.('shrine_use', { x: record.x, z: record.z });
        G.ui?.toast?.('Steinerner Dorfbrunnen: Kühles Quellwasser erfrischt deine Lebenskraft (+35% LP)!', 3.0);
      }
    } else if (bp.interactAction === 'sharpen') {
      G.fx?.burst?.('sparks', record.x, 1.2, record.z, { count: 22 });
      G.audio?.play?.('world_forge_hammer', { x: record.x, z: record.z });
      G.ui?.toast?.(`${bp.name}: Deine Klingen wurden am Schmiedestein geschärft (${bp.stats?.bonusLabel})!`, 3.0);
    } else if (bp.interactAction === 'wardstone_pulse' || bp.interactAction === 'shrine_blessing') {
      G.fx?.ring?.(record.x, record.z, 0xffba42, bp.isWardstone ? 6.0 : 3.0, 0.9, { startRadius: 0.5, intensity: 2.2 });
      G.audio?.play?.('shrine_use', { x: record.x, z: record.z });
      G.ui?.toast?.(
        bp.isWardstone
          ? 'Glutstein des Weilers: Der Schutzschild (45m Radius) pulsiert vor wärmender Macht!'
          : 'Wegschrein der Ersten Flamme: Ein warmer Segen begleitet deine Schritte.',
        3.2
      );
    } else {
      G.ui?.toast?.(`${bp.name}: ${bp.stats?.bonusLabel || bp.subtitle}`, 2.8);
    }
  }

  // ---------------------------------------------------------------------------
  // KEYBOARD & FRAME UPDATE
  // ---------------------------------------------------------------------------
  _onKeyDown(e) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (G.state !== 'playing') return;

    // [B] toggles Build Mode everywhere
    if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      this.toggle();
      return;
    }

    if (!this.active) return;

    // Ctrl+Z = Undo, Ctrl+Y / Ctrl+Shift+Z = Redo, Ctrl+S = Save
    if (e.ctrlKey || e.metaKey) {
      if ((e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        this.undo();
        return;
      }
      if (e.key === 'y' || e.key === 'Y' || (e.shiftKey && (e.key === 'z' || e.key === 'Z'))) {
        e.preventDefault();
        e.stopPropagation();
        this.redo();
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        e.stopPropagation();
        this.saveSession();
        return;
      }
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      G.input?.consume?.('pause');
      if (this.pathPaintMode) {
        this.setPathPaintMode(false);
      } else if (this.movingRecord) {
        this.cancelMovingStructure();
      } else if (this.demolishMode) {
        this.setDemolishMode(false);
      } else if (this.moveMode) {
        this.setMoveMode(false);
      } else if (this.selectedBlueprintId) {
        this.selectBlueprint(null);
      } else {
        this.setActive(false);
      }
      return;
    }

    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      e.stopPropagation();
      this.setPathPaintMode(!this.pathPaintMode);
      return;
    }

    // Space / Home / C centers camera on active castle/hamlet
    if (e.code === 'Space' || e.key === 'Home' || ((e.key === 'c' || e.key === 'C') && !e.ctrlKey)) {
      e.preventDefault();
      e.stopPropagation();
      this.centerCameraOnHamlet();
      return;
    }

    if (e.key === 'q' || e.key === 'Q') {
      e.preventDefault();
      this.rotate(e.shiftKey ? -3 : -1);
      return;
    }

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      this.rotate(e.shiftKey ? 3 : 1);
      return;
    }
    if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      this.toggleGridSnap();
      return;
    }
    if (e.key === 'n' || e.key === 'N') {
      e.preventDefault();
      e.stopPropagation();
      this.toggleRepeat();
      return;
    }
    if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      e.stopPropagation();
      G.input?.consume?.('portal');
      this.toggleInstantBuild();
      return;
    }
    if (e.key === 'x' || e.key === 'X') {
      e.preventDefault();
      e.stopPropagation();
      G.input?.consume?.('toggleMount');
      this.setDemolishMode(!this.demolishMode);
      return;
    }
    // [V] or [M] toggles Move Mode ("Versetzen")
    if (e.key === 'v' || e.key === 'V' || e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      G.input?.consume?.('worldMap');
      this.setMoveMode(!this.moveMode);
      return;
    }
  }

  /** Feste Objekte nur merken (Hinweis am Zeiger), nicht zum Anfassen anbieten. */
  _unlocked(hit) { this.lockedHover = hit?.locked ? hit : null; return hit?.locked ? null : hit; }

  _clearDemolishHighlight() {
    if (this.hoveredDemolishRecord && this.hoveredDemolishRecord.savedMats) {
      for (const [mesh, origMat] of this.hoveredDemolishRecord.savedMats.entries()) {
        mesh.material = origMat;
      }
      this.hoveredDemolishRecord.savedMats = null;
    }
    if (this.hoveredDemolishRecord?.isFieldProp && this.hoveredDemolishRecord.group) this.hoveredDemolishRecord.group.visible = false;
    this.hoveredDemolishRecord = null;
  }

  _setDemolishHighlight(spawned) {
    if (this.hoveredDemolishRecord === spawned) return;
    this._clearDemolishHighlight();
    if (!spawned || !spawned.group) return;

    const map = new Map();
    spawned.group.traverse((o) => {
      if (o.isMesh) {
        map.set(o, o.material);
        o.material = this.ghostMatDemolish;
      }
    });
    spawned.savedMats = map;
    if (spawned.isFieldProp) spawned.group.visible = true;
    this.hoveredDemolishRecord = spawned;
  }

  _clearMoveHighlight() {
    if (this.hoveredMoveRecord && this.hoveredMoveRecord.savedMats) {
      for (const [mesh, origMat] of this.hoveredMoveRecord.savedMats.entries()) {
        mesh.material = origMat;
      }
      this.hoveredMoveRecord.savedMats = null;
    }
    if (this.hoveredMoveRecord?.isFieldProp && this.hoveredMoveRecord.group) this.hoveredMoveRecord.group.visible = false;
    this.hoveredMoveRecord = null;
  }

  _setMoveHighlight(spawned) {
    if (this.hoveredMoveRecord === spawned) return;
    this._clearMoveHighlight();
    if (!spawned || !spawned.group) return;

    const map = new Map();
    spawned.group.traverse((o) => {
      if (o.isMesh) {
        map.set(o, o.material);
        o.material = this.ghostMatMove;
      }
    });
    spawned.savedMats = map;
    if (spawned.isFieldProp) spawned.group.visible = true;
    this.hoveredMoveRecord = spawned;
  }

  update(dt) {
    // 1. Animate floating wardstone crystals & scaffolding rings
    const now = performance.now() * 0.001;
    for (const sp of this.spawnedRecords.values()) {
      if (sp.crystalMesh) {
        sp.crystalMesh.position.y = 1.35 + Math.sin(now * 2.2 + sp.record.x) * 0.14;
        sp.crystalMesh.rotation.y += dt * 0.95;
      }
      if (sp.ring) {
        sp.ring.rotation.z += dt * 0.8;
      }
      if (sp.group) {
        if (sp._windmillSails === undefined) {
          sp._windmillSails = sp.group.getObjectByName('WindmillSails') || null;
        }
        if (sp._windmillSails) {
          sp._windmillSails.rotation.z -= dt * 0.72;
        }
        if (sp._sawmillBlade === undefined) {
          sp._sawmillBlade = sp.group.getObjectByName('SawmillBlade') || null;
        }
        if (sp._sawmillBlade) {
          sp._sawmillBlade.rotation.y += dt * 4.5;
        }
        if (sp._provSpinInit === undefined) {
          sp._provSpinInit = true;
          sp._wayCrystal = sp.group.getObjectByName('FieldWaystoneCrystal') || sp.group.getObjectByName('VeilCoreCrystal') || null;
          if (sp._wayCrystal) sp._wayCrystalBaseY = sp._wayCrystal.position.y;
          sp._veilRingO = sp.group.getObjectByName('VeilRingOuter') || null;
          sp._veilRingI = sp.group.getObjectByName('VeilRingInner') || null;
        }
        if (sp._wayCrystal) {
          sp._wayCrystal.rotation.y += dt * 0.85;
          sp._wayCrystal.position.y = (sp._wayCrystalBaseY ?? 3.2) + Math.sin(now * 2.0 + sp.record.x) * 0.10;
        }
        if (sp._veilRingO) {
          sp._veilRingO.rotation.y += dt * 0.55;
          sp._veilRingO.rotation.z += dt * 0.25;
        }
        if (sp._veilRingI) {
          sp._veilRingI.rotation.y -= dt * 0.85;
          sp._veilRingI.rotation.x += dt * 0.35;
        }
      }
    }

    // 2. Spring scale-up animations for newly placed buildings
    for (let i = this.animating.length - 1; i >= 0; i--) {
      const a = this.animating[i];
      a.t += dt;
      const u = Math.min(1, a.t / Math.max(0.01, a.dur));
      const s = 0.85 + 0.15 * (1 - Math.pow(1 - u, 3));
      a.obj.scale.setScalar(s);
      if (u >= 1) {
        a.obj.scale.setScalar(1);
        this.animating.splice(i, 1);
      }
    }

    if (!this.active) return;

    // 3. Free Camera Flight (WASD & Arrow Keys Pan + Drag)
    const inp = G.input;
    if (inp && G.cam) {
      let fwd = 0, right = 0;
      if (inp.keyDown('KeyW') || inp.keyDown('ArrowUp')) fwd += 1;
      if (inp.keyDown('KeyS') || inp.keyDown('ArrowDown')) fwd -= 1;
      if (inp.keyDown('KeyD') || inp.keyDown('ArrowRight')) right += 1;
      if (inp.keyDown('KeyA') || inp.keyDown('ArrowLeft')) right -= 1;

      if (fwd !== 0 || right !== 0) {
        const _f = { x: 0, z: 0 }, _r = { x: 0, z: 0 };
        G.cam.forward2D(_f);
        G.cam.right2D(_r);
        const speed = (inp.shift ? 45 : 24) * (G.cam.distance / 24);
        this.buildCamTarget.x += (_f.x * fwd + _r.x * right) * speed * dt;
        this.buildCamTarget.z += (_f.z * fwd + _r.z * right) * speed * dt;
      }

      if (this._isDraggingCam) {
        const dx = inp.mouse.x - this._lastMouseX;
        const dy = inp.mouse.y - this._lastMouseY;
        if (Math.hypot(dx, dy) > 0.5) {
          const _f = { x: 0, z: 0 }, _r = { x: 0, z: 0 };
          G.cam.forward2D(_f);
          G.cam.right2D(_r);
          const dragScale = 0.045 * (G.cam.distance / 24);
          this.buildCamTarget.x -= (_r.x * dx - _f.x * dy) * dragScale;
          this.buildCamTarget.z -= (_r.z * dx - _f.z * dy) * dragScale;
        }
      }
      this._lastMouseX = inp.mouse.x;
      this._lastMouseY = inp.mouse.y;
    }

    // 4. Smoothly interpolate rotation
    const rotDiff = ((this.targetRotation - this.currentRotation + Math.PI * 3) % TAU) - Math.PI;
    this.currentRotation += rotDiff * Math.min(1, dt * 18);
    this.ghostGroup.rotation.y = this.currentRotation;

    // 5. Cursor ground tracking, hovering & validation
    if (G.input?.groundValid) {
      let gx = G.input.ground.x;
      let gz = G.input.ground.z;
      if (this.gridSnap) {
        gx = Math.round(gx / this.gridSize) * this.gridSize;
        gz = Math.round(gz / this.gridSize) * this.gridSize;
      }
      this.cursorWorld.set(gx, 0, gz);
      this.ghostGroup.position.set(gx, 0, gz);

      if (this.pathPaintMode) {
        if (this.isPainting) {
          this.paintGroundAt(gx, gz);
        }
        this.lastValidation = {
          valid: true,
          reason: `Wegebau: ${this._getBrushName(this.selectedBrushType)} (${this.pathBrushRadius}m) — Linksklick oder Ziehen`,
          code: 'path_paint',
        };
      } else if (this.demolishMode) {
        const hit = this.findStructureAtPointer(4.0);
        const no = hit?.isFieldProp && !hit.removable;
        this.lockedHover = no ? hit : null;
        this._setDemolishHighlight(no ? null : hit);
      } else if (this.movingRecord) {
        const bp = this._getMovingBlueprint();
        const check = this.validatePlacement(gx, gz, this.targetRotation, bp);
        this.lastValidation = check;
        this._updateGhostMaterial(check.valid);
      } else if (this.moveMode) {
        const hit = this._unlocked(this.findStructureAtPointer(4.0));
        this._setMoveHighlight(hit);
        if (hit) {
          this.lastValidation = {
            valid: true,
            reason: `[Linksklick] ${hit.blueprint?.name || 'Bauwerk'} aufnehmen & versetzen`,
            code: 'ready_to_move',
          };
        }
      } else {
        const hit = this._unlocked(this.findStructureAtPointer(4.0, { props: !this.selectedBlueprintId }));
        if (hit && hit.record?.state === 'constructing') {
          this._clearMoveHighlight();
          this.lastValidation = {
            valid: true,
            reason: `Baustelle: ${hit.blueprint.name} (${hit.record.progress}/${hit.record.maxProgress}) — Klicken zum Hämmern!`,
            code: 'hammer_site',
          };
          this._updateGhostMaterial(true);
        } else if (hit) {
          // Hovering directly over an existing building or structure in build mode
          this._setMoveHighlight(hit);
          this.lastValidation = {
            valid: true,
            reason: `[Linksklick] ${hit.blueprint?.name || 'Bauwerk'} aufnehmen & versetzen`,
            code: 'hover_to_move',
          };
        } else {
          this._clearMoveHighlight();
          if (this.selectedBlueprintId) {
            const check = this.validatePlacement(gx, gz, this.targetRotation);
            this.lastValidation = check;
            this._updateGhostMaterial(check.valid);
          } else {
            this.lastValidation = {
              valid: true,
              reason: 'Wähle einen Bauplan links oder klicke ein Bauwerk zum Versetzen an',
              code: 'idle',
            };
          }
        }
      }
    }
  }
}
