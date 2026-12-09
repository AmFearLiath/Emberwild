// Building Workshop UI Controller
// Renders the left 3-tab inspector (Bauteil, Bauwerk, Übersicht), large animated catalog drawer,
// prominent right-side toggle button, top toolbar, dual actionbars, and share modals.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { el, clear } from '../ui/dom.js';
import { CROWN_MEDALLION_SVG, RES_WOOD_SVG, RES_STONE_SVG, RES_IRON_SVG, RES_GOLD_SVG } from '../ui/crownIcons.js';
import {
  UI_ICONS,
  initGlobalTooltips,
  attachTooltip,
  makePanelDraggable,
  resetAllPanelLayouts,
} from '../ui/uiKit.js';
import {
  PART_REGISTRY,
  MATERIAL_PALETTES,
  BLUEPRINT_SVGS,
  ARCHITECTURAL_STYLES,
  ROOF_STYLES,
  SURFACE_TEXTURES,
  normalizeStyleId,
  resolveComponentEffectivePart,
  resolveComponentStyleConfig,
} from '../worldsys/buildingBlueprints.js';
import { cloneNode, kit, loadKit } from '../worldsys/common.js';
import { buildingWorkshop } from './buildingWorkshop.js';
import { buildingLibrary } from './buildingLibrary.js';
import { thumbnailService } from './thumbnailRenderer.js';
import { getFloorElevation, getFloorHeight } from './blueprintSchema.js';
import { WallLayerManager, LAYER_TYPES } from './wallLayers.js';
import { PolyHavenManager, POLYHAVEN_CATALOG } from './polyhavenCatalog.js';
import { WallMeshBuilder } from './wallMeshBuilder.js';
import { authManager } from '../auth/authManager.js';

const RES_FOOD_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f5cd70" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M8 6l4 4 4-4M7 11l5 5 5-5M8 16l4 4 4-4"/></svg>`;

const CATEGORY_TABS = [
  { id: 'all', name: 'Alle' },
  { id: 'wall', name: 'Wände & Fenster' },
  { id: 'structure', name: 'Tore & Portale' },
  { id: 'roof', name: 'Dächer & Giebel' },
  { id: 'foundation', name: 'Böden & Wege' },
  { id: 'nature', name: 'Natur & Bäume' },
  { id: 'farm', name: 'Farm & Agrar' },
  { id: 'stairs', name: 'Treppen & Aufgänge' },
  { id: 'furniture', name: 'Möbel & Tische' },
  { id: 'production', name: 'Handwerk & Werkbänke' },
  { id: 'decor', name: 'Zierde & Details' },
  { id: 'lighting', name: 'Licht & Laternen' },
];

export function getStyleLabel(styleId) {
  const norm = normalizeStyleId(styleId);
  const st = ARCHITECTURAL_STYLES.find((s) => s.id === norm || s.legacyId === styleId);
  if (st) return st.name.split(' (')[0];
  const rf = ROOF_STYLES.find((r) => r.id === styleId);
  if (rf) return rf.name.split(' (')[0];
  switch (styleId) {
    case 'fachwerk': return 'Fachwerk & Putz';
    case 'stein_putz': return 'Putz & Quaderstein';
    case 'bruchstein': return 'Voll-Bruchstein';
    case 'ziegel': return 'Tonziegel';
    case 'holz': return 'Holzdach';
    default: return styleId || '';
  }
}

// -----------------------------------------------------------------------------
// PURE VECTOR SVG ARCHITECTURAL ILLUSTRATIONS
// Zero WebGL pipeline stalls, zero GPU memory footprint, zero black screen resets,
// 100% crisp medieval illustration style with style/texture details.
// -----------------------------------------------------------------------------
export function getPartSvgIllustration(part) {
  if (!part) return BLUEPRINT_SVGS.hammer || '';
  const fam = part.family || '';
  const style = part.style || (part.category === 'roof' ? 'ziegel' : 'fachwerk');

  // Medieval color palette
  const cPlaster = '#ded4be';
  const cWood = '#8b5a2b';
  const cWoodDark = '#543618';
  const cStone = '#787a7d';
  const cStoneDark = '#484b4d';
  const cTileRed = '#b84931';
  const cTileRidge = '#d85d43';
  const cGlass = '#5c8ca8';
  const cGold = '#e6be65';

  // Walls, Windows, Doors & Corners
  if (part.category === 'wall') {
    let baseGraphics = '';
    let openingGraphics = '';

    if (style === 'fachwerk') {
      baseGraphics = `
        <rect x="6" y="8" width="52" height="48" rx="2" fill="${cPlaster}" stroke="${cWood}" stroke-width="2"/>
        <line x1="6" y1="8" x2="58" y2="8" stroke="${cWoodDark}" stroke-width="3"/>
        <line x1="6" y1="56" x2="58" y2="56" stroke="${cWoodDark}" stroke-width="3"/>
        <line x1="6" y1="8" x2="6" y2="56" stroke="${cWoodDark}" stroke-width="3"/>
        <line x1="58" y1="8" x2="58" y2="56" stroke="${cWoodDark}" stroke-width="3"/>
        <!-- Diagonal timber cross brace at bottom -->
        <line x1="6" y1="40" x2="58" y2="40" stroke="${cWood}" stroke-width="2"/>
        <line x1="6" y1="40" x2="32" y2="56" stroke="${cWood}" stroke-width="2.5"/>
        <line x1="58" y1="40" x2="32" y2="56" stroke="${cWood}" stroke-width="2.5"/>
        <line x1="32" y1="8" x2="32" y2="40" stroke="${cWood}" stroke-width="1.8" stroke-dasharray="2 1"/>
      `;
    } else if (style === 'stein_putz') {
      baseGraphics = `
        <rect x="6" y="8" width="52" height="48" rx="2" fill="${cPlaster}" stroke="${cWood}" stroke-width="2"/>
        <line x1="6" y1="8" x2="58" y2="8" stroke="${cWoodDark}" stroke-width="3"/>
        <line x1="6" y1="8" x2="6" y2="56" stroke="${cWood}" stroke-width="2"/>
        <line x1="58" y1="8" x2="58" y2="56" stroke="${cWood}" stroke-width="2"/>
        <!-- Stone Base Plinth -->
        <rect x="6" y="38" width="52" height="18" fill="${cStone}" stroke="${cStoneDark}" stroke-width="1.5"/>
        <line x1="6" y1="47" x2="58" y2="47" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="22" y1="38" x2="22" y2="47" stroke="${cStoneDark}" stroke-width="1"/>
        <line x1="42" y1="38" x2="42" y2="47" stroke="${cStoneDark}" stroke-width="1"/>
        <line x1="14" y1="47" x2="14" y2="56" stroke="${cStoneDark}" stroke-width="1"/>
        <line x1="34" y1="47" x2="34" y2="56" stroke="${cStoneDark}" stroke-width="1"/>
        <line x1="50" y1="47" x2="50" y2="56" stroke="${cStoneDark}" stroke-width="1"/>
        <line x1="6" y1="38" x2="58" y2="38" stroke="${cWoodDark}" stroke-width="2"/>
      `;
    } else {
      // bruchstein
      baseGraphics = `
        <rect x="6" y="8" width="52" height="48" rx="2" fill="${cStone}" stroke="${cStoneDark}" stroke-width="2"/>
        <line x1="6" y1="20" x2="58" y2="20" stroke="${cStoneDark}" stroke-width="1.4"/>
        <line x1="6" y1="32" x2="58" y2="32" stroke="${cStoneDark}" stroke-width="1.4"/>
        <line x1="6" y1="44" x2="58" y2="44" stroke="${cStoneDark}" stroke-width="1.4"/>
        <line x1="20" y1="8" x2="20" y2="20" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="44" y1="8" x2="44" y2="20" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="32" y1="20" x2="32" y2="32" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="18" y1="32" x2="18" y2="44" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="46" y1="32" x2="46" y2="44" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="28" y1="44" x2="28" y2="56" stroke="${cStoneDark}" stroke-width="1.2"/>
      `;
    }

    // Openings overlay
    if (fam.includes('win_wide_round')) {
      openingGraphics = `
        <path d="M18 34V20a14 14 0 0 1 28 0v14z" fill="${cGlass}" stroke="${cWoodDark}" stroke-width="2"/>
        <line x1="32" y1="10" x2="32" y2="34" stroke="${cWoodDark}" stroke-width="1.5"/>
        <line x1="18" y1="24" x2="46" y2="24" stroke="${cWoodDark}" stroke-width="1.5"/>
        <rect x="16" y="34" width="32" height="3" fill="${cWoodDark}"/>
      `;
    } else if (fam.includes('win_wide')) {
      openingGraphics = `
        <rect x="18" y="16" width="28" height="18" rx="1" fill="${cGlass}" stroke="${cWoodDark}" stroke-width="2"/>
        <line x1="32" y1="16" x2="32" y2="34" stroke="${cWoodDark}" stroke-width="1.5"/>
        <line x1="18" y1="25" x2="46" y2="25" stroke="${cWoodDark}" stroke-width="1.5"/>
        <rect x="16" y="34" width="32" height="3" fill="${cWoodDark}"/>
      `;
    } else if (fam.includes('win_round')) {
      openingGraphics = `
        <path d="M24 34V20a8 8 0 0 1 16 0v14z" fill="${cGlass}" stroke="${cWoodDark}" stroke-width="2"/>
        <line x1="32" y1="14" x2="32" y2="34" stroke="${cWoodDark}" stroke-width="1.5"/>
        <line x1="24" y1="24" x2="40" y2="24" stroke="${cWoodDark}" stroke-width="1.5"/>
        <rect x="22" y="34" width="20" height="3" fill="${cWoodDark}"/>
      `;
    } else if (fam.includes('door_roundinset')) {
      openingGraphics = `
        <path d="M18 56V26a14 14 0 0 1 28 0v30z" fill="${cWoodDark}" stroke="${cStoneDark}" stroke-width="2.5"/>
        <path d="M22 56V28a10 10 0 0 1 20 0v28z" fill="${cWood}" stroke="#2a1a0c" stroke-width="1.5"/>
        <circle cx="26" cy="42" r="1.5" fill="${cGold}"/>
      `;
    } else if (fam.includes('door_round')) {
      openingGraphics = `
        <path d="M20 56V24a12 12 0 0 1 24 0v32z" fill="${cWood}" stroke="${cWoodDark}" stroke-width="2"/>
        <line x1="32" y1="16" x2="32" y2="56" stroke="${cWoodDark}" stroke-width="1.2"/>
        <circle cx="28" cy="40" r="1.5" fill="${cGold}"/>
      `;
    } else if (fam.includes('door_flat')) {
      openingGraphics = `
        <rect x="20" y="20" width="24" height="36" fill="${cWood}" stroke="${cWoodDark}" stroke-width="2"/>
        <line x1="32" y1="20" x2="32" y2="56" stroke="${cWoodDark}" stroke-width="1.2"/>
        <line x1="20" y1="30" x2="44" y2="30" stroke="${cWoodDark}" stroke-width="1.5"/>
        <line x1="20" y1="46" x2="44" y2="46" stroke="${cWoodDark}" stroke-width="1.5"/>
        <circle cx="28" cy="38" r="1.5" fill="${cGold}"/>
      `;
    } else if (fam.includes('corner')) {
      openingGraphics = `
        <polygon points="32 8 48 16 48 56 32 48 16 56 16 16 32 8" fill="rgba(0,0,0,0.15)" stroke="${cWoodDark}" stroke-width="1.5"/>
        <line x1="32" y1="8" x2="32" y2="48" stroke="${cGold}" stroke-width="2"/>
      `;
    }

    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">${baseGraphics}${openingGraphics}</svg>`;
  }

  // Roofs
  if (part.category === 'roof') {
    const isWoodRoof = style === 'holz';
    const mainCol = isWoodRoof ? cWood : cTileRed;
    const ridgeCol = isWoodRoof ? cWoodDark : cTileRidge;
    const patternStroke = isWoodRoof ? '#3f2812' : '#8e3522';

    return `
      <svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <polygon points="32 10 58 48 6 48" fill="${mainCol}" stroke="${ridgeCol}" stroke-width="2"/>
        <line x1="32" y1="10" x2="32" y2="48" stroke="${ridgeCol}" stroke-width="2.5"/>
        <!-- Texture Courses / Shingles -->
        <line x1="16" y1="34" x2="48" y2="34" stroke="${patternStroke}" stroke-width="1.6"/>
        <line x1="22" y1="24" x2="42" y2="24" stroke="${patternStroke}" stroke-width="1.6"/>
        <line x1="10" y1="42" x2="54" y2="42" stroke="${patternStroke}" stroke-width="1.6"/>
        <!-- Gable Bargeboard Trim -->
        <polyline points="5 48 32 10 59 48" stroke="${cGold}" stroke-width="1.8"/>
        <rect x="29" y="8" width="6" height="5" rx="1" fill="${cGold}"/>
      </svg>
    `;
  }

  // Foundations & Floors
  if (part.category === 'foundation') {
    return `
      <svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <polygon points="32 16 56 30 32 44 8 30" fill="${cStone}" stroke="${cStoneDark}" stroke-width="2"/>
        <polygon points="32 44 56 30 56 42 32 56" fill="${cStoneDark}" stroke="#2a2c2e" stroke-width="1.5"/>
        <polygon points="32 44 8 30 8 42 32 56" fill="#3f4245" stroke="#2a2c2e" stroke-width="1.5"/>
        <line x1="20" y1="23" x2="44" y2="37" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="44" y1="23" x2="20" y2="37" stroke="${cStoneDark}" stroke-width="1.2"/>
      </svg>
    `;
  }

  // Category Icon Fallback
  return `<svg viewBox="0 0 32 32" fill="none" class="ew-part-svg-detail">${getPartCategoryIcon(part)}</svg>`;
}

export function getPartThumbnailUrl(part, onReady = null) {
  return null;
}

function getPartCategoryIcon(part) {
  if (!part) return BLUEPRINT_SVGS.hammer;
  switch (part.category) {
    case 'wall':
      return BLUEPRINT_SVGS.stone_wall || BLUEPRINT_SVGS.cottage;
    case 'roof':
      return BLUEPRINT_SVGS.gable_house;
    case 'stairs':
      return BLUEPRINT_SVGS.watchtower;
    case 'structure':
      return BLUEPRINT_SVGS.gatehouse;
    case 'foundation':
      return BLUEPRINT_SVGS.grid;
    case 'furniture':
      return BLUEPRINT_SVGS.market_stall;
    case 'production':
      return BLUEPRINT_SVGS.smithy;
    case 'lighting':
      return BLUEPRINT_SVGS.lamp;
    case 'decor':
      return BLUEPRINT_SVGS.treasure_chest || BLUEPRINT_SVGS.banner;
    case 'nature':
      return BLUEPRINT_SVGS.cat_sanctuary;
    case 'farm':
      return BLUEPRINT_SVGS.cat_husbandry;
    case 'citadel':
      return BLUEPRINT_SVGS.cat_citadel;
    default:
      return BLUEPRINT_SVGS.hammer;
  }
}

function getCategoryLabel(catId) {
  const c = CATEGORY_TABS.find((t) => t.id === catId);
  return c ? c.name : catId;
}

// -----------------------------------------------------------------------------
// WORKSHOP UI CLASS
// -----------------------------------------------------------------------------
export class WorkshopUI {
  constructor() {
    this.root = null;
    this.selectedCat = 'all';
    this.selectedStyleFilter = 'all';
    this.searchQuery = '';
    this.buildingFilterQuery = '';
    this.isOpen = false;
    this.isCatalogOpen = false;
    this.inspectorTab = 'component'; // 'component' | 'building' | 'blueprint'
    this.buildingSubTab = 'stil'; // 'stil' | 'zweck' | 'flaeche' | 'teile'
    this.actionbarVertical = false;
    try {
      this.actionbarVertical = localStorage.getItem('ws_actionbar_vert') === 'true';
    } catch {}
    this.undockedModules = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem('ws_undocked_mods') || '[]');
      if (Array.isArray(saved)) saved.forEach(id => this.undockedModules.add(id));
    } catch {}
    this.floatingModuleEls = new Map();
  }

  init() {
    initGlobalTooltips();
    this.root = el('div', { class: 'ew-workshop-overlay hidden', id: 'ew-workshop-overlay' });

    // 1. Top Bar
    this.topBarEl = el('header', { class: 'ew-workshop-top-bar' });

    // 2. Middle Viewport: Fullscreen 3D Viewport with Floating Draggable Studio Windows
    const middleEl = el('div', { class: 'ew-workshop-middle' });
    this.inspectorEl = el('aside', { class: 'ew-workshop-sidebar left ew-ws-inspector ew-floating-studio-panel' });
    this.centerViewport = el('div', { class: 'ew-workshop-center-viewport' });
    this.canvas = el('canvas', { class: 'ew-workshop-canvas', id: 'ew-workshop-canvas' });
    this.actionbarEl = el('div', { class: `ew-ws-actionbar-container ${this.actionbarVertical ? 'vertical' : ''}` });

    // Floating Floor Elevator Widget
    this.floorWidgetEl = el('div', { class: 'ew-ws-floor-widget ew-floating-studio-panel' });

    this.centerViewport.append(this.canvas, this.actionbarEl, this.floorWidgetEl);
    middleEl.append(this.inspectorEl, this.centerViewport);

    // 3. Bottom Controls HUD
    this.bottomBarEl = el(
      'footer',
      { class: 'ew-workshop-bottom-bar' },
      el('span', { class: 'ew-ws-hint', html: '<strong>Linksklick:</strong> Auswählen & Ziehen · <strong>Strg+Maus:</strong> Höhe ändern · <strong>Rechtsklick:</strong> Orbit' }),
      el('span', { class: 'ew-ws-hint', html: '<strong>B:</strong> Baumenü · <strong>1-0:</strong> Leiste · <strong>Bild↑/↓:</strong> Etage wechseln · <strong>X:</strong> Etagenfilter · <strong>R:</strong> Drehen · <strong>M:</strong> Snap' })
    );

    // 4. Large Animated Baumenü Modal Drawer
    this.catalogModalOverlay = el('div', {
      class: 'ew-ws-catalog-overlay hidden',
      onclick: (e) => {
        if (e.target === this.catalogModalOverlay) {
          this.closeCatalogModal();
        }
      },
    });
    this.catalogModalEl = el('div', { class: 'ew-ws-catalog-modal' });
    this.catalogModalOverlay.appendChild(this.catalogModalEl);

    this.root.append(this.topBarEl, middleEl, this.bottomBarEl, this.catalogModalOverlay);
    document.body.appendChild(this.root);

    // Attach 3D Canvas
    buildingWorkshop.attachCanvas(this.canvas);

    // Setup Canvas Drag & Drop listeners
    this._setupCanvasDragDrop();

    // Initialize Persistent Thumbnail Cache
    thumbnailService.init();

    // Event listeners
    if (typeof G !== 'undefined' && G.events) {
      G.events.on('workshop:thumbnailReady', ({ partId, dataUrl }) => {
        if (!partId || !dataUrl) return;
        // Update visible catalog modal cards
        if (this.catalogModalEl) {
          const cardImg = this.catalogModalEl.querySelector(`.ew-ws-card-thumb-img[data-part-id="${partId}"]`);
          const cardSvg = this.catalogModalEl.querySelector(`.ew-ws-card-illustration[data-part-id="${partId}"]`);
          if (cardImg) {
            cardImg.src = dataUrl;
            cardImg.classList.remove('hidden');
            if (cardSvg) cardSvg.classList.add('hidden');
          }
        }
        // Update actionbars
        const slotImgs = document.querySelectorAll(`.ew-ws-slot-thumb[data-part-id="${partId}"]`);
        const slotSvgs = document.querySelectorAll(`.ew-ws-slot-svg[data-part-id="${partId}"]`);
        slotImgs.forEach((img) => {
          img.src = dataUrl;
          img.classList.remove('hidden');
        });
        slotSvgs.forEach((svg) => svg.classList.add('hidden'));
      });

      G.events.on('workshop:opened', () => {
        this.isOpen = true;
        this.root.classList.remove('hidden');
        this.render();
      });
      G.events.on('workshop:closed', () => {
        this.isOpen = false;
        this.closeCatalogModal();
        this.root.classList.add('hidden');
      });
      G.events.on('workshop:floorChanged', () => {
        this._renderFloorWidget();
      });
      G.events.on('workshop:floorCutawayToggled', () => {
        this._renderFloorWidget();
      });
      G.events.on('workshop:floorRingsChanged', () => {
        this._renderFloorWidget();
      });
      G.events.on('workshop:plotRadiusChanged', () => {
        this._renderBuildingTabContent();
        this._updateFloatingModules();
      });
      G.events.on('workshop:blueprintSaved', ({ blueprint }) => {
        this.showRoyalSaveNotice(blueprint);
      });
      G.events.on('workshop:selectionChanged', () => {
        if (buildingWorkshop.selectedComponentId) {
          const comp = buildingWorkshop.getSelectedComponent();
          if (comp && comp.wallTemplate) {
            this.inspectorTab = 'wall_layers';
            this.activeWallTemplate = comp.wallTemplate;
          } else {
            this.inspectorTab = 'component';
          }
        } else {
          this.inspectorTab = 'building';
        }
        this._renderLeftInspector();
      });
      G.events.on('workshop:componentTransformed', () => {
        this._renderLeftInspector();
      });
      G.events.on('workshop:componentAdded', () => {
        this.inspectorTab = 'component';
        this._renderLeftInspector();
        this._updateCatalogToggleButton();
      });
      G.events.on('workshop:componentDeleted', () => {
        this._renderLeftInspector();
        this._updateCatalogToggleButton();
      });
      G.events.on('workshop:statsChanged', () => {
        this._renderLeftInspector();
        this._updateTopBarTitle();
      });
      G.events.on('workshop:historyChanged', () => {
        this._updateUndoRedoButtons();
      });
      G.events.on('workshop:snapToggled', () => {
        this._renderTopBar();
      });
      G.events.on('workshop:placementStarted', (data) => {
        this._renderActionbar();
        this._updateBottomBarHints(data?.part?.name);
      });
      G.events.on('workshop:placementEnded', () => {
        this._renderActionbar();
        this._updateBottomBarHints();
      });
      G.events.on('workshop:actionbarChanged', () => {
        this._renderActionbar();
        if (this.isCatalogOpen) {
          this._renderCatalogDockedActionbar();
        }
      });
      G.events.on('workshop:toggleCatalog', () => {
        this.toggleCatalogModal();
      });
      G.events.on('workshop:escape', (e) => {
        if (this.isCatalogOpen) {
          e.preventDefault?.();
          this.closeCatalogModal();
        }
      });
      G.events.on('workshop:openLibrary', () => {
        this.openLibraryModal();
      });
      G.events.on('workshop:blueprintLoaded', () => {
        this.render();
      });
      G.events.on('library:changed', () => {
        this._renderTopBar();
      });
    }
  }

  _updateBottomBarHints(partName = null) {
    if (!this.bottomBarEl) return;
    clear(this.bottomBarEl);
    if (buildingWorkshop.placementAssetId && partName) {
      this.bottomBarEl.append(
        el('span', {
          class: 'ew-ws-hint ew-ws-hint-placing',
          html: `<strong>Bauteil am Mauszeiger:</strong> <span class="ew-ws-placing-name">${partName}</span> · <strong>Linksklick:</strong> In Welt platzieren · <strong>R:</strong> 15° Drehen · <strong>Strg+Maus:</strong> Höhe anpassen · <strong>ESC / Rechtsklick:</strong> Abbrechen`,
        })
      );
    } else {
      this.bottomBarEl.append(
        el('span', { class: 'ew-ws-hint', html: '<strong>Linksklick:</strong> Auswählen & Ziehen · <strong>Strg+Maus:</strong> Höhe ändern · <strong>Rechtsklick:</strong> Orbit' }),
        el('span', { class: 'ew-ws-hint', html: '<strong>B:</strong> Baumenü · <strong>1-0:</strong> Schnellzugriff · <strong>Alt:</strong> Leiste I/II · <strong>R:</strong> Drehen · <strong>M:</strong> Snap · <strong>Strg+S:</strong> Speichern' })
      );
    }
  }

  _setupCanvasDragDrop() {
    this.canvas.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      buildingWorkshop.updateDragPreview(e.clientX, e.clientY, e.ctrlKey);
    });

    this.canvas.addEventListener('dragleave', () => {
      buildingWorkshop.endDragPreview();
    });

    this.canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const assetId = e.dataTransfer.getData('text/plain');
      if (assetId) {
        buildingWorkshop.dropPartAt(e.clientX, e.clientY, assetId, e.ctrlKey);
      }
      buildingWorkshop.endDragPreview();
    });
  }

  render() {
    const ws = buildingWorkshop;
    if (!ws.currentBlueprint) return;

    this._renderTopBar();
    this._renderLeftInspector();
    this._renderFloorWidget();
    this._renderActionbar();
    this._updateCatalogToggleButton();
    if (this.isCatalogOpen) {
      this._renderCatalogModalContent();
    }
    ws.onResize();
  }

  _updateCatalogToggleButton() {
    if (!this.catalogToggleBtn) return;
    const badge = this.catalogToggleBtn.querySelector('.ew-ws-toggle-badge');
    if (badge) {
      badge.textContent = String(PART_REGISTRY.length);
    }
  }

  _renderFloorWidget() {
    if (!this.floorWidgetEl) return;
    clear(this.floorWidgetEl);

    const ws = buildingWorkshop;
    const floors = ws.getFloors();
    const activeIdx = ws.activeFloorIndex;
    const activeFloor = ws.getActiveFloor();
    const activeHeight = ws.getActiveFloorHeight();
    const isCutaway = ws.floorCutawayMode;

    const addFloorBtn = el('button', {
      class: 'ew-ws-floor-add-btn ew-icon-btn',
      onclick: () => ws.addFloor(),
    }, el('span', { html: UI_ICONS.add_floor }));
    attachTooltip(addFloorBtn, {
      title: 'Neue Etage hinzufügen',
      desc: 'Fügt ein weiteres Obergeschoss über der obersten Etage hinzu.',
    });

    // Header with title and add floor button
    const head = el('div', { class: 'ew-ws-floor-head' },
      el('span', { class: 'ew-ws-floor-title', html: `${UI_ICONS.layers} <span>Etagen & Raumhöhe</span>` }),
      addFloorBtn
    );

    const floorBody = el('div', { class: 'ew-ws-floor-body' });

    // Floor list (Reversed: top floor on top, EG at bottom)
    const listEl = el('div', { class: 'ew-ws-floor-list' });
    for (let i = floors.length - 1; i >= 0; i--) {
      const fl = floors[i];
      const elev = getFloorElevation(floors, i);
      const h = getFloorHeight(floors, i);
      const topElev = Number((elev + h).toFixed(1));
      const isActive = i === activeIdx;

      const btn = el('button', {
        class: `ew-ws-floor-btn ${isActive ? 'active' : ''}`,
        onclick: () => ws.setActiveFloor(i),
      },
        el('span', { class: 'ew-ws-floor-name-txt', text: fl.name.replace(/\s*\(.*\)/, '') }),
        el('span', { class: 'ew-ws-floor-elev', text: `${elev.toFixed(1)}–${topElev.toFixed(1)}m` })
      );
      attachTooltip(btn, {
        title: fl.name,
        badge: `Raumhöhe: ${h.toFixed(1)}m`,
        desc: `Boden auf ${elev.toFixed(1)}m · Deckenring auf ${topElev.toFixed(1)}m. Alle oberen Stockwerke & Dächer passen sich automatisch dieser Höhe an.`,
        shortcut: 'Bild↑/↓',
      });
      listEl.appendChild(btn);
    }

    const decHeightBtn = el('button', {
      class: 'ew-ws-floor-step-btn ew-icon-btn',
      onclick: () => ws.setFloorHeight(activeIdx, activeHeight - 0.1),
    }, el('span', { text: '−' }));
    attachTooltip(decHeightBtn, {
      title: 'Raumhöhe verringern (-0.1m)',
      desc: 'Passt Wände, Deckenringe, Dächer und alle darüber liegenden Stockwerke automatisch an.',
    });

    const incHeightBtn = el('button', {
      class: 'ew-ws-floor-step-btn ew-icon-btn',
      onclick: () => ws.setFloorHeight(activeIdx, activeHeight + 0.1),
    }, el('span', { text: '+' }));
    attachTooltip(incHeightBtn, {
      title: 'Raumhöhe erhöhen (+0.1m)',
      desc: 'Hebt den Deckenring, skaliert die Mauern dieser Etage und verschiebt alle oberen Stockwerke & Dächer automatisch mit.',
    });

    // Height Adjuster for active floor (Stepper + Smooth Slider)
    const heightBox = el('div', { class: 'ew-ws-floor-height-box' },
      el('div', { class: 'ew-ws-floor-height-lbl' },
        el('span', { text: `Raumhöhe (${activeFloor?.name?.split(' ')[0] || 'Etage'}):` }),
        el('span', { style: 'font-weight:bold; color:#fde68a;', text: `${activeHeight.toFixed(1)} m` })
      ),
      el('div', { class: 'ew-ws-floor-stepper' },
        decHeightBtn,
        el('span', { class: 'ew-ws-floor-step-val', text: `${activeHeight.toFixed(1)}m` }),
        incHeightBtn
      ),
      el('input', {
        type: 'range',
        class: 'ew-slider',
        style: 'width:100%; margin-top:4px;',
        min: '1.5',
        max: '6.0',
        step: '0.1',
        value: String(activeHeight),
        oninput: (e) => {
          ws.setFloorHeight(activeIdx, parseFloat(e.target.value));
        },
      })
    );

    // Floor rings toggle
    const ringsVis = ws.getFloorRingsVisible();
    const ringsBtn = el('button', {
      class: `ew-ws-floor-toggle-btn ew-icon-btn ${ringsVis ? 'active' : ''}`,
      onclick: () => {
        ws.toggleFloorRingsVisible();
        this._renderFloorWidget();
      },
    },
      el('span', { html: ringsVis ? UI_ICONS.rings_on : UI_ICONS.rings_off }),
      el('span', { text: ringsVis ? 'Ringe an' : 'Ringe aus' })
    );
    attachTooltip(ringsBtn, {
      title: ringsVis ? 'Etagenringe ausblenden' : 'Etagenringe einblenden',
      desc: 'Blendet die leuchtenden 3D-Boden- und Deckenführungsringe in der Studio-Bühne ein oder aus.',
    });

    // Cutaway view toggle
    const cutawayBtn = el('button', {
      class: `ew-ws-cutaway-btn ew-icon-btn ${isCutaway ? 'active' : ''}`,
      onclick: () => ws.toggleFloorCutaway(),
    },
      el('span', { html: isCutaway ? UI_ICONS.eye_cutaway : UI_ICONS.eye_open }),
      el('span', { text: isCutaway ? 'Nur aktiv' : 'Alle Etagen' })
    );
    attachTooltip(cutawayBtn, {
      title: isCutaway ? 'Alle Etagen einblenden' : 'Etagen-Schnittansicht (Cutaway)',
      shortcut: 'X',
      desc: isCutaway
        ? 'Blendet alle darüber liegenden Geschosse und Dächer wieder vollständig ein.'
        : 'Schaltet obere Stockwerke und Dächer transparent, um bequem im Innenraum dieser Etage zu bauen.',
    });

    const togglesRow = el('div', { class: 'ew-ws-floor-toggles-row' }, ringsBtn, cutawayBtn);

    floorBody.append(listEl, heightBox, togglesRow);
    this.floorWidgetEl.append(head, floorBody);

    makePanelDraggable(this.floorWidgetEl, head, 'ws_floor_widget', {
      collapsible: true,
      bodyEl: floorBody,
    });
  }

  // ---------------------------------------------------------------------------
  // TOP TOOLBAR (Graphic Icon Buttons + Rich Ingame-Tooltips)
  // ---------------------------------------------------------------------------
  _renderTopBar() {
    clear(this.topBarEl);
    const ws = buildingWorkshop;
    const doc = ws.currentBlueprint;
    if (!doc) return;

    const nameInput = el('input', {
      class: 'ew-workshop-name-input',
      type: 'text',
      value: doc.metadata.name,
      onchange: (e) => {
        doc.metadata.name = e.target.value.trim() || 'Unbenannter Entwurf';
      },
    });
    attachTooltip(nameInput, {
      title: 'Bauplanname bearbeiten',
      desc: 'Gib deinem Entwurf einen individuellen Namen für die Bibliothek und das Dorf-Baumenü.',
    });

    // Title & Inline Name input
    const isOfficialBlueprint = buildingLibrary.isOfficial(doc);
    const brand = el(
      'div',
      { class: 'ew-workshop-brand' },
      el('div', { class: 'ew-workshop-crown', html: CROWN_MEDALLION_SVG }),
      el('div', { class: 'ew-workshop-brand-text' },
        el('div', { class: 'ew-workshop-app-title' },
          'Building Workshop',
          isOfficialBlueprint ? el('span', {
            class: 'ew-admin-badge',
            style: 'margin-left: 10px; background: rgba(245, 205, 112, 0.2); color: #ffe49e; border: 1px solid #f5cd70; font-size: 11px; padding: 2px 7px; border-radius: 4px; font-weight: bold;',
            text: '★ OFFIZIELL (MASTER)'
          }) : null
        ),
        nameInput
      )
    );

    // Center Tools: Undo, Redo, Magnet Snap, Grid Snap
    this.undoBtn = el('button', {
      class: `ew-workshop-btn icon-only ew-icon-btn ${ws.canUndo() ? '' : 'disabled'}`,
      onclick: () => ws.undo(),
    }, el('span', { html: UI_ICONS.undo }));
    attachTooltip(this.undoBtn, {
      title: 'Schritt rückgängig machen',
      shortcut: 'Strg+Z',
      desc: 'Stellt den vorherigen Bauzustand wieder her.',
    });

    this.redoBtn = el('button', {
      class: `ew-workshop-btn icon-only ew-icon-btn ${ws.canRedo() ? '' : 'disabled'}`,
      onclick: () => ws.redo(),
    }, el('span', { html: UI_ICONS.redo }));
    attachTooltip(this.redoBtn, {
      title: 'Schritt wiederholen',
      shortcut: 'Strg+Y',
      desc: 'Wiederholt den zuletzt rückgängig gemachten Arbeitsschritt.',
    });

    // Smart Magnet Snap Toggle Button
    const magnetBtn = el('button', {
      class: `ew-workshop-btn ew-ws-magnet-btn ew-icon-btn ${ws.magneticSnap ? 'active' : ''}`,
      onclick: () => {
        ws.toggleMagneticSnap();
        if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
      },
    },
      el('span', { class: 'ew-ws-magnet-icon', html: UI_ICONS.magnet })
    );
    attachTooltip(magnetBtn, {
      title: ws.magneticSnap ? 'Magnet-Snap: AKTIV' : 'Magnet-Snap: INAKTIV',
      shortcut: 'M',
      desc: 'Automatisches semantisches Andocken für Wände, Dächer (Oberkante), Fenster/Türen (Auto-Wandöffnung), Zäune & Wandlampen.',
    });

    // Grid Snap Pills (Frei, 0.25m, 0.5m, 1m)
    const gridPills = [0, 0.25, 0.5, 1.0].map((step) => {
      const active = ws.gridSnap === step;
      const label = step === 0 ? 'Frei' : `${step}m`;
      const pill = el('button', {
        class: `ew-workshop-pill ${active ? 'active' : ''}`,
        text: label,
        onclick: () => {
          ws.setGridSnap(step);
          this._renderTopBar();
        },
      });
      attachTooltip(pill, {
        title: step === 0 ? 'Freies Platzieren' : `Raster-Einrastung: ${step}m`,
        desc: step === 0 ? 'Stufenlose Positionierung ohne festes Bodenraster.' : `Rastet Koordinaten präzise im ${step}m-Intervall ein.`,
      });
      return pill;
    });

    const gridGroup = el('div', { class: 'ew-workshop-btn-group' },
      el('span', { class: 'ew-workshop-group-label', html: UI_ICONS.grid }),
      ...gridPills
    );

    // Compact Top-Bar Dropdowns for all 14 Architectural Style Sets & 6 Roof Styles
    const curWallStyle = normalizeStyleId(doc.blueprint?.styleSet || 'fachwerk_putz');
    const curRoofStyle = doc.blueprint?.roofStyle || 'ziegel';

    const wallSelect = el('select', {
      class: 'ew-select ew-ws-top-select',
      onchange: (e) => {
        ws.setBuildingStyleSet(e.target.value);
        this._renderTopBar();
        this._renderLeftInspector();
      },
    });
    const styleGroups = [...new Set(ARCHITECTURAL_STYLES.map((s) => s.group))];
    for (const grpName of styleGroups) {
      const optGroup = el('optgroup', { label: grpName });
      for (const st of ARCHITECTURAL_STYLES.filter((s) => s.group === grpName)) {
        const opt = el('option', { value: st.id, text: st.name });
        if (st.id === curWallStyle) opt.selected = true;
        optGroup.appendChild(opt);
      }
      wallSelect.appendChild(optGroup);
    }
    attachTooltip(wallSelect, {
      title: 'Bauwerk-Fassaden- & Textur-Set',
      desc: 'Wählt das globale Architektur-Set für alle Wände, Tore, Fenster & Ecken mit Einstellung „Standard“.',
    });

    const roofSelect = el('select', {
      class: 'ew-select ew-ws-top-select',
      onchange: (e) => {
        ws.setBuildingRoofStyle(e.target.value);
        this._renderTopBar();
        this._renderLeftInspector();
      },
    });
    for (const rst of ROOF_STYLES) {
      const opt = el('option', { value: rst.id, text: rst.name });
      if (rst.id === curRoofStyle) opt.selected = true;
      roofSelect.appendChild(opt);
    }
    attachTooltip(roofSelect, {
      title: 'Bauwerk-Dachdeckung',
      desc: 'Wählt das globale Dachmaterial (Terrakotta-Ziegel, Eichenschindeln, Schiefer, Kupfer, Kiefer, Eschenholz).',
    });

    const styleBarGroup = el('div', { class: 'ew-workshop-btn-group ew-ws-style-top-group' },
      el('span', { class: 'ew-workshop-group-label', html: UI_ICONS.palette }),
      wallSelect,
      roofSelect
    );

    // Graphic Action Buttons on the Right: New, Library, Catalog, Save, Share, Import, Reset Layout, Close
    const newBtn = el('button', {
      class: 'ew-workshop-btn icon-only ew-icon-btn',
      onclick: () => ws.createNewBlueprint(),
    }, el('span', { html: UI_ICONS.new_file }));
    attachTooltip(newBtn, {
      title: 'Neuer leerer Bauplan',
      shortcut: 'Strg+N',
      desc: 'Beginnt ein frisches Bauwerk auf der leeren 3D-Bühne.',
    });

    const userBps = buildingLibrary.getUserBlueprints();
    const libBtn = el('button', {
      class: 'ew-workshop-btn ew-ws-lib-btn ew-icon-btn',
      onclick: () => this.openLibraryModal(),
    },
      el('span', { class: 'ew-ws-lib-icon', html: UI_ICONS.library }),
      el('span', { class: 'ew-ws-btn-badge', text: String(userBps.length) })
    );
    attachTooltip(libBtn, {
      title: 'Bauplan-Bibliothek & Vorlagen',
      shortcut: 'L',
      desc: `Gespeicherte eigene Bauwerke (${userBps.length}) und vorgefertigte Meister-Vorlagen laden oder verwalten.`,
    });

    const catalogOpenBtn = el('button', {
      class: 'ew-workshop-btn primary ew-ws-open-catalog-top-btn ew-icon-btn',
      onclick: () => this.openCatalogModal(),
    },
      el('span', { html: UI_ICONS.catalog }),
      el('span', { text: 'Baumenü' })
    );
    attachTooltip(catalogOpenBtn, {
      title: 'Großes Baumenü öffnen',
      shortcut: 'B',
      desc: 'Öffnet den Bauteilkatalog mit allen Wänden, Halbwänden, Dächern, Toren, Möbeln, Bäumen & Feldern.',
    });

    const saveBtn = el('button', {
      class: 'ew-workshop-btn primary save-btn ew-icon-btn',
      onclick: () => ws.saveToLibrary(),
    },
      el('span', { html: UI_ICONS.save }),
      el('span', { text: 'Speichern' })
    );
    attachTooltip(saveBtn, {
      title: 'Bauplan speichern',
      shortcut: 'Strg+S',
      desc: 'Speichert das aktuelle Gebäude in deiner Bibliothek und schaltet es sofort für den Dorf-/Provinz-Baumodus frei.',
    });

    const shareBtn = el('button', {
      class: 'ew-workshop-btn icon-only ew-icon-btn',
      onclick: () => this._openShareModal(),
    }, el('span', { html: UI_ICONS.share }));
    attachTooltip(shareBtn, {
      title: 'Bauplan-Code teilen / exportieren',
      desc: 'Erzeugt einen kompakten EWB1-Code oder JSON-Export zum Teilen mit anderen Spielern.',
    });

    const importBtn = el('button', {
      class: 'ew-workshop-btn icon-only ew-icon-btn',
      onclick: () => this._openImportModal(),
    }, el('span', { html: UI_ICONS.import_code }));
    attachTooltip(importBtn, {
      title: 'Bauplan-Code importieren',
      desc: 'Lädt einen geteilten EWB1-Code oder JSON-Bauplan direkt in das Studio.',
    });

    const resetLayoutBtn = el('button', {
      class: 'ew-workshop-btn icon-only ew-icon-btn',
      onclick: () => {
        resetAllPanelLayouts();
        if (typeof G !== 'undefined' && G.ui?.toast) {
          G.ui.toast('Fensteranordnung auf Standard zurückgesetzt!', 2.0);
        }
      },
    }, el('span', { html: UI_ICONS.reset_layout }));
    attachTooltip(resetLayoutBtn, {
      title: 'Fensterlayout zurücksetzen',
      desc: 'Setzt alle frei verschobenen oder minimierten Werkzeugfenster auf ihre Ausgangsposition zurück.',
    });

    const closeBtn = el('button', {
      class: 'ew-workshop-btn close-btn icon-only ew-icon-btn',
      onclick: () => ws.closeWorkshop(),
    }, el('span', { html: UI_ICONS.close }));
    attachTooltip(closeBtn, {
      title: 'Workshop verlassen',
      shortcut: 'ESC',
      desc: 'Schließt den Gebäude-Designer und kehrt zurück in die Spielwelt.',
    });

    this.topBarEl.append(
      brand,
      el('div', { class: 'ew-workshop-top-center' }, this.undoBtn, this.redoBtn, magnetBtn, gridGroup, styleBarGroup),
      el('div', { class: 'ew-workshop-top-right' }, newBtn, libBtn, catalogOpenBtn, saveBtn, shareBtn, importBtn, resetLayoutBtn, closeBtn)
    );
  }

  _updateUndoRedoButtons() {
    const ws = buildingWorkshop;
    if (this.undoBtn) {
      this.undoBtn.className = `ew-workshop-btn icon-only ${ws.canUndo() ? '' : 'disabled'}`;
    }
    if (this.redoBtn) {
      this.redoBtn.className = `ew-workshop-btn icon-only ${ws.canRedo() ? '' : 'disabled'}`;
    }
  }

  _updateTopBarTitle() {}

  // ---------------------------------------------------------------------------
  // LEFT INSPECTOR: 3 TABS (Bauteil, Bauwerk, Übersicht) - DRAGGABLE & COLLAPSIBLE
  // ---------------------------------------------------------------------------
  _renderLeftInspector() {
    clear(this.inspectorEl);
    const ws = buildingWorkshop;
    const doc = ws.currentBlueprint;
    if (!doc) return;

    const compCount = doc.blueprint?.components?.length || 0;

    // Draggable Panel Header Bar
    const dragHead = el('div', { class: 'ew-ws-insp-drag-header' },
      el('div', { class: 'ew-ws-insp-drag-title' },
        el('span', { class: 'ew-ws-insp-grip', html: UI_ICONS.grip }),
        el('span', { text: 'Inspektor & Bauwerk' })
      )
    );
    attachTooltip(dragHead, {
      title: 'Werkzeugfenster verschieben',
      desc: 'Ziehe die Titelleiste, um das Inspektor-Fenster frei im Raum zu positionieren.',
    });

    // 4 Tabs Header: [Bauteil] [Bauwerk (X)] [Wand-Studio] [Übersicht]
    const tabCompBtn = el('button', {
      class: `ew-workshop-insp-tab ${this.inspectorTab === 'component' ? 'active' : ''}`,
      onclick: () => {
        this.inspectorTab = 'component';
        this._renderLeftInspector();
      },
    }, el('span', { text: 'Bauteil' }));
    attachTooltip(tabCompBtn, {
      title: 'Bauteil-Inspektor',
      desc: 'Eigenschaften, Wandhöhe, Textur-Mix, Position und Drehung des ausgewählten Bauteils bearbeiten.',
    });

    const tabBuildBtn = el('button', {
      class: `ew-workshop-insp-tab ${this.inspectorTab === 'building' ? 'active' : ''}`,
      onclick: () => {
        this.inspectorTab = 'building';
        this._renderLeftInspector();
      },
    },
      el('span', { text: 'Bauwerk' }),
      el('span', { class: 'ew-ws-tab-count-badge', text: String(compCount) })
    );
    attachTooltip(tabBuildBtn, {
      title: 'Bauwerk, Stil-Sets & Rollen',
      desc: 'Globale Architektur-Sets, variabler 3-Zonen Textur-Mix, Gebäudezweck, Arbeitsplätze und Bauteilliste.',
    });

    const tabWallLayersBtn = el('button', {
      class: `ew-workshop-insp-tab ${this.inspectorTab === 'wall_layers' ? 'active' : ''}`,
      onclick: () => {
        this.inspectorTab = 'wall_layers';
        this._renderLeftInspector();
      },
    }, el('span', { text: 'Wand-Studio' }));
    attachTooltip(tabWallLayersBtn, {
      title: 'Multi-Layer Wand-Studio & PolyHaven',
      desc: 'Mehrschichtige Wände konstruieren, Höhen und Tiefen einstellen, vertikale/horizontale Lamellen drehen und PolyHaven-PBR-Texturen nutzen.',
    });

    const tabMetaBtn = el('button', {
      class: `ew-workshop-insp-tab ${this.inspectorTab === 'blueprint' ? 'active' : ''}`,
      onclick: () => {
        this.inspectorTab = 'blueprint';
        this._renderLeftInspector();
      },
    }, el('span', { text: 'Übersicht' }));
    attachTooltip(tabMetaBtn, {
      title: 'Bauplan-Übersicht & Kosten',
      desc: 'Kategorie, Abmessungen, Komplexität und geschätzte Rohstoffkosten.',
    });

    const inspectorTabs = el('div', { class: 'ew-workshop-insp-tabs' }, tabCompBtn, tabBuildBtn, tabWallLayersBtn, tabMetaBtn);

    this.inspectorBodyEl = el('div', { class: 'ew-workshop-insp-body' });
    const collapsibleWrap = el('div', { class: 'ew-ws-insp-collapsible-wrap' }, inspectorTabs, this.inspectorBodyEl);

    this.inspectorEl.append(dragHead, collapsibleWrap);

    makePanelDraggable(this.inspectorEl, dragHead, 'ws_inspector', {
      collapsible: true,
      bodyEl: collapsibleWrap,
    });

    if (this.inspectorTab === 'component') {
      this._renderComponentTabContent();
    } else if (this.inspectorTab === 'building') {
      this._renderBuildingTabContent();
    } else if (this.inspectorTab === 'wall_layers') {
      this._renderWallLayersTabContent();
    } else {
      this._renderBlueprintMode();
    }
  }

  // ---------------------------------------------------------------------------
  // TAB 3: WAND-STUDIO (Multi-Layer Wandschichten & PolyHaven PBR Texturen)
  // ---------------------------------------------------------------------------
  _renderWallLayersTabContent() {
    if (!this.inspectorBodyEl) return;
    clear(this.inspectorBodyEl);

    const ws = buildingWorkshop;
    const selectedComp = ws.getSelectedComponent();

    // Use selected component's template if it's a multi-layer wall, otherwise fallback to active template
    let tpl = selectedComp?.wallTemplate || this.activeWallTemplate;
    if (!tpl) {
      tpl = WallLayerManager.getAllTemplates()[0];
      this.activeWallTemplate = tpl;
    }

    const syncLive3D = (pushHistory = false) => {
      if (selectedComp && selectedComp.wallTemplate) {
        selectedComp.wallTemplate = JSON.parse(JSON.stringify(tpl));
        ws.updateComponentWallTemplate(selectedComp.id, tpl, pushHistory);
      }
    };

    const container = el('div', { class: 'ew-ws-wall-layers-studio' });

    // 1. Header & Presets Section
    const allTemplates = WallLayerManager.getAllTemplates();
    const tplSelect = el('select', { class: 'ew-ws-select', style: 'width: 100%; margin-bottom: 8px;' });
    for (const t of allTemplates) {
      const opt = el('option', { value: t.id, text: t.name });
      if (t.id === tpl.id) opt.selected = true;
      tplSelect.appendChild(opt);
    }
    tplSelect.onchange = () => {
      const found = allTemplates.find((x) => x.id === tplSelect.value);
      if (found) {
        this.activeWallTemplate = JSON.parse(JSON.stringify(found));
        if (selectedComp && selectedComp.wallTemplate) {
          selectedComp.wallTemplate = this.activeWallTemplate;
          syncLive3D(true);
        }
        this._renderWallLayersTabContent();
      }
    };

    const actionRow = el('div', { style: 'display: flex; gap: 6px; margin-bottom: 12px;' },
      el('button', {
        class: 'ew-ws-btn-secondary',
        style: 'flex: 1; font-size: 11px; padding: 5px 8px;',
        onclick: () => {
          this.activeWallTemplate = WallLayerManager.createDefaultTemplate();
          this._renderWallLayersTabContent();
        }
      }, el('span', { text: '+ Neue Wand' })),
      el('button', {
        class: 'ew-ws-btn-secondary',
        style: 'flex: 1; font-size: 11px; padding: 5px 8px;',
        onclick: () => {
          const newName = prompt('Name für die Wand-Vorlage:', tpl.name || 'Meine Wand-Vorlage');
          if (newName) {
            tpl.name = newName;
            WallLayerManager.saveTemplate(tpl);
            if (typeof G !== 'undefined' && G.ui?.toast) {
              G.ui.toast(`✓ Vorlage "${newName}" gespeichert.`, 2.5);
            }
            this._renderWallLayersTabContent();
          }
        }
      }, el('span', { text: '💾 Vorlage sichern' })),
      el('button', {
        class: 'ew-ws-btn-primary',
        style: 'flex: 1; font-size: 11px; padding: 5px 8px;',
        onclick: () => {
          ws.addMultiLayerWall(tpl);
          if (typeof G !== 'undefined' && G.ui?.toast) {
            G.ui.toast('✓ Multi-Layer Wand in 3D-Szene platziert!', 2.2);
          }
        }
      }, el('span', { text: '✦ In 3D platzieren' }))
    );

    // 2. Global Dimensions
    const totalHeight = WallLayerManager.calculateTotalHeight(tpl).toFixed(2);
    const totalHeightBadge = el('span', { class: 'ew-ws-badge', style: 'font-size: 11px;', text: `Gesamthöhe: ${totalHeight} m` });
    const dimCard = el('div', { class: 'ew-ws-card', style: 'margin-bottom: 12px; padding: 10px;' },
      el('div', { style: 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;' },
        el('span', { style: 'color: var(--ew-gold-bright, #f3c969); font-weight: bold; font-size: 12px;', text: 'Wand-Dimensionen' }),
        totalHeightBadge
      ),
      el('div', { style: 'display: grid; grid-template-columns: 1fr 1fr; gap: 8px;' },
        el('div', {},
          el('label', { style: 'font-size: 10px; color: #a89f91;', text: `Wandbreite: ${(tpl.wallWidth || 4.0).toFixed(1)} m` }),
          el('input', {
            type: 'range', min: '1.0', max: '8.0', step: '0.2',
            value: String(tpl.wallWidth || 4.0),
            style: 'width: 100%;',
            oninput: (e) => {
              tpl.wallWidth = parseFloat(e.target.value);
              syncLive3D(false);
            },
            onchange: () => syncLive3D(true)
          })
        ),
        el('div', {},
          el('label', { style: 'font-size: 10px; color: #a89f91;', text: `Wandstärke: ${(tpl.wallThickness || 0.28).toFixed(2)} m` }),
          el('input', {
            type: 'range', min: '0.15', max: '0.60', step: '0.02',
            value: String(tpl.wallThickness || 0.28),
            style: 'width: 100%;',
            oninput: (e) => {
              tpl.wallThickness = parseFloat(e.target.value);
              syncLive3D(false);
            },
            onchange: () => syncLive3D(true)
          })
        )
      )
    );

    // 3. Stack of Layers (Rendered bottom to top with elevations)
    const layersListEl = el('div', { class: 'ew-ws-layers-list', style: 'display: flex; flex-direction: column-reverse; gap: 8px; margin-bottom: 12px;' });
    
    let currentY = 0;
    const layers = tpl.layers || [];
    const elevationLabelEls = [];

    const refreshElevations = () => {
      let curY = 0;
      for (let j = 0; j < layers.length; j++) {
        const l = layers[j];
        const b = curY;
        const t = curY + (Number(l.height) || 0.8);
        curY = t;
        if (elevationLabelEls[j]) {
          elevationLabelEls[j].textContent = `[${b.toFixed(2)}m – ${t.toFixed(2)}m]`;
        }
      }
      totalHeightBadge.textContent = `Gesamthöhe: ${curY.toFixed(2)} m`;
    };

    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      const layerBottom = currentY;
      const layerTop = currentY + (Number(layer.height) || 0.8);
      currentY = layerTop;

      const card = el('div', { class: 'ew-ws-card ew-ws-layer-card', style: 'padding: 8px; border-left: 3px solid var(--ew-gold-accent, #c49948);' });

      // Layer Header
      const elevSpan = el('span', { style: 'color: #ded4be; font-size: 10px;', text: `[${layerBottom.toFixed(2)}m – ${layerTop.toFixed(2)}m]` });
      elevationLabelEls[i] = elevSpan;

      const headerRow = el('div', { style: 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;' },
        el('div', { style: 'font-size: 11px; font-weight: bold; color: var(--ew-gold-bright, #f3c969);' },
          el('span', { text: `Ebene ${i + 1}: ` }),
          elevSpan
        ),
        el('button', {
          style: 'background: none; border: none; color: #c0392b; cursor: pointer; font-size: 13px; padding: 0 4px;',
          title: 'Ebene entfernen',
          onclick: () => {
            if (tpl.layers.length <= 1) {
              if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Mindestens eine Ebene muss erhalten bleiben.', 2.0);
              return;
            }
            tpl.layers.splice(i, 1);
            syncLive3D(true);
            this._renderWallLayersTabContent();
          }
        }, el('span', { text: '✕' }))
      );

      // Name & Type Selector
      const typeRow = el('div', { style: 'display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px;' },
        el('input', {
          type: 'text', class: 'ew-ws-input', style: 'font-size: 11px; padding: 4px;',
          value: layer.name || `Ebene ${i + 1}`,
          onchange: (e) => {
            layer.name = e.target.value;
            syncLive3D(true);
          }
        }),
        el('select', {
          class: 'ew-ws-select', style: 'font-size: 11px; padding: 4px;',
          onchange: (e) => {
            layer.type = e.target.value;
            if (layer.type === LAYER_TYPES.VERTICAL_GROUP && !layer.subdivisionCount) {
              layer.subdivisionCount = 8;
              layer.uvRotation = 90;
            }
            syncLive3D(true);
            this._renderWallLayersTabContent();
          }
        },
          el('option', { value: LAYER_TYPES.HORIZONTAL, text: 'Horizontal', selected: layer.type !== LAYER_TYPES.VERTICAL_GROUP }),
          el('option', { value: LAYER_TYPES.VERTICAL_GROUP, text: 'Vertikale Lamellengruppe', selected: layer.type === LAYER_TYPES.VERTICAL_GROUP })
        )
      );

      // Height & Depth Sliders
      const heightLabel = el('label', { style: 'font-size: 10px; color: #a89f91; display: block;', text: `Höhe: ${(Number(layer.height) || 0.8).toFixed(2)} m` });
      const depthLabel = el('label', { style: 'font-size: 10px; color: #a89f91; display: block;', text: `Tiefe (Offset): ${(Number(layer.depthOffset) || 0.0).toFixed(2)} m` });

      const slidersRow = el('div', { style: 'display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px;' },
        el('div', {},
          heightLabel,
          el('input', {
            type: 'range', min: '0.10', max: '4.0', step: '0.05',
            value: String(layer.height || 0.8),
            style: 'width: 100%;',
            oninput: (e) => {
              layer.height = parseFloat(e.target.value);
              heightLabel.textContent = `Höhe: ${layer.height.toFixed(2)} m`;
              refreshElevations();
              syncLive3D(false);
            },
            onchange: () => {
              syncLive3D(true);
            }
          })
        ),
        el('div', {},
          depthLabel,
          el('input', {
            type: 'range', min: '-0.05', max: '0.15', step: '0.01',
            value: String(layer.depthOffset || 0.0),
            style: 'width: 100%;',
            oninput: (e) => {
              layer.depthOffset = parseFloat(e.target.value);
              depthLabel.textContent = `Tiefe (Offset): ${layer.depthOffset.toFixed(2)} m`;
              syncLive3D(false);
            },
            onchange: () => {
              syncLive3D(true);
            }
          })
        )
      );

      // If Vertical Group: Subdivisions slider
      let subDivEl = null;
      if (layer.type === LAYER_TYPES.VERTICAL_GROUP) {
        const subLabel = el('label', { style: 'font-size: 10px; color: #f3c969; display: block;', text: `Lamellen-Anzahl: ${layer.subdivisionCount || 8} vertikale Segmente` });
        subDivEl = el('div', { style: 'margin-bottom: 6px;' },
          subLabel,
          el('input', {
            type: 'range', min: '2', max: '16', step: '1',
            value: String(layer.subdivisionCount || 8),
            style: 'width: 100%;',
            oninput: (e) => {
              layer.subdivisionCount = parseInt(e.target.value, 10);
              subLabel.textContent = `Lamellen-Anzahl: ${layer.subdivisionCount} vertikale Segmente`;
              syncLive3D(false);
            },
            onchange: () => {
              syncLive3D(true);
            }
          })
        );
      }

      // UV Rotation Buttons & Color Swatch
      const isRot90 = layer.uvRotation === 90;
      const rotRow = el('div', { style: 'display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;' },
        el('div', { style: 'display: flex; gap: 4px;' },
          el('button', {
            class: `ew-ws-btn-secondary ${!isRot90 ? 'active' : ''}`,
            style: `font-size: 10px; padding: 3px 6px; ${!isRot90 ? 'border-color: #f3c969; color: #f3c969;' : ''}`,
            onclick: () => {
              layer.uvRotation = 0;
              syncLive3D();
              this._renderWallLayersTabContent();
            }
          }, el('span', { text: 'Horizontal (0°)' })),
          el('button', {
            class: `ew-ws-btn-secondary ${isRot90 ? 'active' : ''}`,
            style: `font-size: 10px; padding: 3px 6px; ${isRot90 ? 'border-color: #f3c969; color: #f3c969;' : ''}`,
            onclick: () => {
              layer.uvRotation = 90;
              syncLive3D();
              this._renderWallLayersTabContent();
            }
          }, el('span', { text: 'Vertikal (90°)' }))
        ),
        el('div', { style: 'display: flex; align-items: center; gap: 4px;' },
          el('span', { style: 'font-size: 10px; color: #a89f91;', text: 'Färbung:' }),
          el('input', {
            type: 'color', value: layer.color || '#ffffff',
            style: 'width: 22px; height: 22px; border: 1px solid #785a2d; border-radius: 3px; cursor: pointer; background: transparent; padding: 0;',
            onchange: (e) => {
              layer.color = e.target.value;
              syncLive3D();
            }
          })
        )
      );

      // Material Swatch Selector (Surfaces & PolyHaven CC0)
      const matSelect = el('select', { class: 'ew-ws-select', style: 'width: 100%; font-size: 11px; padding: 4px;' });
      for (const ph of POLYHAVEN_CATALOG) {
        const opt = el('option', { value: ph.id, text: `[CC0] ${ph.name}` });
        if (ph.id === layer.materialKey) opt.selected = true;
        matSelect.appendChild(opt);
      }
      for (const [k, s] of Object.entries(SURFACE_TEXTURES)) {
        if (!s.isPolyHaven) {
          const opt = el('option', { value: k, text: `[Basis] ${s.name || k}` });
          if (k === layer.materialKey) opt.selected = true;
          matSelect.appendChild(opt);
        }
      }
      matSelect.onchange = () => {
        layer.materialKey = matSelect.value;
        syncLive3D();
      };

      card.append(headerRow, typeRow, slidersRow);
      if (subDivEl) card.append(subDivEl);
      card.append(rotRow, matSelect);

      layersListEl.appendChild(card);
    }

    // 4. Add Layer Button (Appends a new layer at the top)
    const addLayerBtn = el('button', {
      class: 'ew-ws-btn-secondary',
      style: 'width: 100%; padding: 8px; font-weight: bold; margin-bottom: 12px; border-style: dashed;',
      onclick: () => {
        tpl.layers.push({
          id: `layer_${Date.now()}`,
          name: `Ebene ${tpl.layers.length + 1}: Oberer Aufbau`,
          type: LAYER_TYPES.HORIZONTAL,
          height: 0.6,
          depthOffset: 0.02,
          materialKey: 'poly_wood_planks_grey',
          color: '#ffffff',
          uvRotation: 0
        });
        syncLive3D();
        this._renderWallLayersTabContent();
      }
    }, el('span', { text: '+ Ebene oben aufsetzen' }));

    container.append(
      el('div', { style: 'font-size: 13px; font-weight: bold; color: var(--ew-gold-bright, #f3c969); margin-bottom: 4px;', text: 'Multi-Layer Wand-Studio' }),
      el('p', { style: 'font-size: 11px; color: #a89f91; line-height: 1.4; margin-bottom: 10px;', text: 'Frei konfigurierbare Höhenbänder, vertikale Lamellengruppen und PolyHaven CC0 PBR Texturen mit UV-Drehung.' }),
      tplSelect,
      actionRow,
      dimCard,
      layersListEl,
      addLayerBtn
    );

    this.inspectorBodyEl.appendChild(container);
  }

  // ---------------------------------------------------------------------------
  // TAB 1: BAUTEIL (Nur Eigenschaften des selektierten Teils, ohne Liste unten)
  // ---------------------------------------------------------------------------
  _renderComponentTabContent() {
    if (!this.inspectorBodyEl) return;
    clear(this.inspectorBodyEl);
    const ws = buildingWorkshop;
    const comp = ws.getSelectedComponent();

    if (comp) {
      this._renderComponentMode(comp);
    } else {
      const doc = ws.currentBlueprint;
      const count = doc?.blueprint?.components?.length || 0;
      const emptyNote = el('div', { class: 'ew-workshop-empty-notice' },
        el('div', { class: 'ew-ws-notice-title', text: 'Kein Bauteil ausgewählt' }),
        el('div', { class: 'ew-ws-notice-sub', text: 'Klicke ein Bauteil in der 3D-Bühne an, um Position, Drehung, Wandhöhe und Textur-Mix anzupassen.' }),
        count > 0 ? el('button', {
          class: 'ew-workshop-btn secondary',
          style: 'margin-top:12px; width:100%;',
          onclick: () => {
            this.inspectorTab = 'building';
            this._renderLeftInspector();
          },
        }, el('span', { text: `Zum Bauwerk-Tab (${count} Bauteile) ➔` })) : null,
        el('button', {
          class: 'ew-workshop-btn primary',
          style: 'margin-top:8px; width:100%;',
          onclick: () => this.openCatalogModal(),
        }, el('span', { text: 'Baumenü öffnen [B]' }))
      );
      this.inspectorBodyEl.appendChild(emptyNote);
    }
  }

  _renderComponentMode(comp) {
    const ws = buildingWorkshop;
    const part = PART_REGISTRY.find((p) => p.id === comp.assetId);
    const node = ws.componentNodes.get(comp.id);

    const head = el('div', { class: 'ew-workshop-side-head' },
      el('div', { class: 'ew-workshop-side-title', text: part?.name || comp.assetId }),
      el('div', { class: 'ew-workshop-side-sub', text: `ID: ${comp.id} · Kategorie: ${part?.category || 'modular'}` })
    );

    // 0A. Wall Height Toggle (Vollwand 100% vs. Halbhohe Mauer 50%)
    let wallHeightSection = null;
    if (part?.category === 'wall') {
      const isHalf = !!(comp.isHalfWall || part?.isHalfWall);
      const fullBtn = el('button', {
        class: `ew-workshop-btn ew-ws-wallheight-btn ${!isHalf ? 'active' : ''}`,
        onclick: () => {
          ws.setComponentHalfWall(comp.id, false);
          this._renderLeftInspector();
        },
      },
        el('span', { html: UI_ICONS.full_wall }),
        el('span', { text: 'Vollwand (100%)' })
      );
      attachTooltip(fullBtn, {
        title: 'Volle Raumhöhe (100%)',
        desc: 'Passt die Mauer automatisch an die volle Raumhöhe des aktuellen Stockwerks an.',
      });

      const halfBtn = el('button', {
        class: `ew-workshop-btn ew-ws-wallheight-btn ${isHalf ? 'active' : ''}`,
        onclick: () => {
          ws.setComponentHalfWall(comp.id, true);
          this._renderLeftInspector();
        },
      },
        el('span', { html: UI_ICONS.half_wall }),
        el('span', { text: 'Halbwand (50%)' })
      );
      attachTooltip(halfBtn, {
        title: 'Halbhohe Mauer / Brüstung (50%)',
        desc: 'Halbiert die Mauerhöhe auf 50% der Etagenhöhe – ideal für Brüstungen, Balkone, Vorhöfe und Dachgeschosse.',
      });

      wallHeightSection = el('div', { class: 'ew-workshop-section' },
        el('div', { class: 'ew-workshop-section-title', text: 'Mauer-Höhe (Auto-Etagenanpassung)' }),
        el('div', { class: 'ew-ws-wallheight-toggle' }, fullBtn, halfBtn)
      );
    }

    // 0B. Style & Texture Override Section (for all village walls, structures, roofs)
    const bp = ws.currentBlueprint?.blueprint;
    const isRoof = part?.category === 'roof';
    const isStyleable = Boolean(
      part?.family ||
      (part?.source === 'village' && (part?.category === 'wall' || part?.category === 'structure' || part?.category === 'roof'))
    );
    const globalStyleId = isRoof ? (bp?.roofStyle || 'ziegel') : normalizeStyleId(bp?.styleSet || 'fachwerk_putz');
    const globalStyleObj = (isRoof ? ROOF_STYLES : ARCHITECTURAL_STYLES).find((s) => s.id === globalStyleId);

    let styleSection = null;
    if (isStyleable) {
      const rawOverride = comp.styleOverride || 'default';
      const currentOverride = rawOverride === 'default' ? 'default' : (isRoof ? rawOverride : normalizeStyleId(rawOverride));
      const availableStyles = isRoof ? ROOF_STYLES : ARCHITECTURAL_STYLES;

      const defaultBtn = el('button', {
        class: `ew-workshop-style-pill ${currentOverride === 'default' ? 'active' : ''}`,
        onclick: () => {
          ws.setComponentStyleOverride(comp.id, 'default');
          this._renderLeftInspector();
        },
      },
        el('span', { text: `Standard (Vom Bauwerk: ${globalStyleObj?.name || globalStyleId})` }),
        currentOverride === 'default' ? el('span', { class: 'ew-ws-pill-check', text: '✓' }) : null
      );
      attachTooltip(defaultBtn, {
        title: 'Standard (Bauwerk-Set übernehmen)',
        desc: 'Dieses Bauteil übernimmt automatisch das globale Architektur-Set und den Textur-Mix des gesamten Gebäudes.',
      });

      const overrideSelect = el('select', {
        class: 'ew-select',
        style: 'width:100%; margin-top:6px;',
        onchange: (e) => {
          ws.setComponentStyleOverride(comp.id, e.target.value);
          this._renderLeftInspector();
        },
      });
      overrideSelect.appendChild(el('option', {
        value: 'default',
        text: `↳ Standard (${globalStyleObj?.name || globalStyleId})`,
        ...(currentOverride === 'default' ? { selected: 'selected' } : {}),
      }));
      for (const st of availableStyles) {
        const opt = el('option', { value: st.id, text: `${st.group ? `[${st.group}] ` : ''}${st.name}` });
        if (currentOverride === st.id) opt.selected = true;
        overrideSelect.appendChild(opt);
      }

      // Per-component 3-Zone Surface Texture Mix (for non-roof walls/structures)
      let mixControls = null;
      if (!isRoof) {
        const compMix = comp.customSurfaceMix || comp.surfaceMix || {};
        const activeCfg = resolveComponentStyleConfig(comp, ws.currentBlueprint?.blueprint);
        const createZoneSelect = (slotKey, label) => {
          const sel = el('select', {
            class: 'ew-select ew-ws-zone-select',
            onchange: (e) => {
              ws.setComponentSurfaceMix(comp.id, slotKey, e.target.value);
              this._renderLeftInspector();
            },
          });
          const fallbackId = activeCfg ? activeCfg[slotKey] : null;
          const fallbackName = fallbackId && SURFACE_TEXTURES[fallbackId] ? ` (${SURFACE_TEXTURES[fallbackId].name})` : '';
          sel.appendChild(el('option', { value: 'default', text: `Vom Set übernehmen${fallbackName}` }));
          for (const [surfId, surfDef] of Object.entries(SURFACE_TEXTURES)) {
            const opt = el('option', { value: surfId, text: surfDef.name });
            if (compMix[slotKey] === surfId) opt.selected = true;
            sel.appendChild(opt);
          }
          return el('div', { class: 'ew-ws-zone-row' },
            el('span', { class: 'ew-ws-zone-lbl', text: label }),
            sel
          );
        };

        mixControls = el('div', { class: 'ew-ws-surface-mix-grid', style: 'margin-top:8px;' },
          el('div', { class: 'ew-ws-style-field-lbl', text: 'Variabler 3-Zonen Textur-Mix (Bauteil):' }),
          createZoneSelect('upper', 'Obere Wand:'),
          createZoneSelect('lower', 'Unterer Sockel:'),
          createZoneSelect('frame', 'Gebälk/Rahmen:')
        );
      }

      styleSection = el('div', { class: 'ew-workshop-section ew-ws-style-override-section' },
        el('div', { class: 'ew-workshop-section-title', text: 'Stil & Textur-Set' }),
        defaultBtn,
        overrideSelect,
        ...(mixControls ? [mixControls] : [])
      );
    }

    const floorElev = ws.getActiveFloorElevation();
    const floorName = ws.getActiveFloor()?.name?.split(' ')[0] || 'Etage';

    // 1. Position Section (X, Y-Höhe, Z)
    const posSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: 'Position (X, Y-Höhe, Z)' }),
      el('div', { class: 'ew-workshop-pos-row' },
        this._createAxisStepper('X', comp.position.x, (val) => {
          comp.position.x = val;
          if (node) node.position.x = val;
          ws.updateSelectionBox();
          ws.pushHistoryState();
          this._renderLeftInspector();
        }),
        this._createAxisStepper('Y', comp.position.y, (val) => {
          ws.setComponentHeight(val);
          this._renderLeftInspector();
        }),
        this._createAxisStepper('Z', comp.position.z, (val) => {
          comp.position.z = val;
          if (node) node.position.z = val;
          ws.updateSelectionBox();
          ws.pushHistoryState();
          this._renderLeftInspector();
        })
      ),
      // Quick Height Presets Row
      el('div', { class: 'ew-ws-presets-row' },
        el('button', { class: 'ew-ws-preset-btn', text: `${floorName} (${floorElev.toFixed(1)}m)`, onclick: () => { ws.setComponentHeight(floorElev); this._renderLeftInspector(); } }),
        el('button', { class: 'ew-ws-preset-btn', text: 'Boden (0m)', onclick: () => { ws.setComponentHeight(0); this._renderLeftInspector(); } }),
        el('button', { class: 'ew-ws-preset-btn', text: 'Wandmitte', onclick: () => { ws.setComponentHeight(floorElev + 1.8); this._renderLeftInspector(); } }),
        el('button', { class: 'ew-ws-preset-btn', text: 'Decke', onclick: () => { ws.setComponentHeight(floorElev + ws.getActiveFloorHeight()); this._renderLeftInspector(); } })
      )
    );

    // 2. Rotation Controls
    const curDeg = Math.round(((comp.rotation.y || 0) * 180) / Math.PI) % 360;
    const rotSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: `Drehung (Y-Gier: ${curDeg}°)` }),
      el('div', { class: 'ew-workshop-btn-group' },
        el('button', { class: 'ew-workshop-btn', onclick: () => ws.rotateSelected('y', -ws.rotSnap) }, el('span', { text: '↶ -15°' })),
        el('button', { class: 'ew-workshop-btn', onclick: () => ws.rotateSelected('y', -Math.PI / 2) }, el('span', { text: '-90°' })),
        el('button', { class: 'ew-workshop-btn', onclick: () => ws.resetRotationSelected() }, el('span', { text: '0° Reset' })),
        el('button', { class: 'ew-workshop-btn', onclick: () => ws.rotateSelected('y', Math.PI / 2) }, el('span', { text: '+90°' })),
        el('button', { class: 'ew-workshop-btn', onclick: () => ws.rotateSelected('y', ws.rotSnap) }, el('span', { text: '+15° ↷' }))
      ),
      // Advanced 3D axes (Pitch & Roll for hanging lanterns, angled beams, banners)
      el('div', { class: 'ew-ws-axis-extra-row' },
        el('button', { class: 'ew-ws-sub-btn', text: 'Neigung X: -15°', onclick: () => ws.rotateSelected('x', -ws.rotSnap) }),
        el('button', { class: 'ew-ws-sub-btn', text: 'Neigung X: +15°', onclick: () => ws.rotateSelected('x', ws.rotSnap) }),
        el('button', { class: 'ew-ws-sub-btn', text: 'Rollen Z: -15°', onclick: () => ws.rotateSelected('z', -ws.rotSnap) }),
        el('button', { class: 'ew-ws-sub-btn', text: 'Rollen Z: +15°', onclick: () => ws.rotateSelected('z', ws.rotSnap) })
      )
    );

    // 3. Scale Section
    const curScale = comp.scale?.x || 1.0;
    const scaleSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: `Skalierung (${Math.round(curScale * 100)}%)` }),
      el('div', { class: 'ew-ws-presets-row' },
        el('button', { class: 'ew-ws-preset-btn', text: '50%', onclick: () => ws.setComponentScale(0.5) }),
        el('button', { class: 'ew-ws-preset-btn', text: '75%', onclick: () => ws.setComponentScale(0.75) }),
        el('button', { class: 'ew-ws-preset-btn', text: '100%', onclick: () => ws.setComponentScale(1.0) }),
        el('button', { class: 'ew-ws-preset-btn', text: '125%', onclick: () => ws.setComponentScale(1.25) }),
        el('button', { class: 'ew-ws-preset-btn', text: '150%', onclick: () => ws.setComponentScale(1.5) })
      ),
      el('div', { class: 'ew-workshop-stepper', style: 'margin-top:6px;' },
        el('button', { class: 'ew-workshop-step-btn', text: '◀', onclick: () => ws.setComponentScale(curScale - 0.1) }),
        el('span', { class: 'ew-workshop-axis-val', text: `${curScale.toFixed(2)}x` }),
        el('button', { class: 'ew-workshop-step-btn', text: '▶', onclick: () => ws.setComponentScale(curScale + 0.1) })
      )
    );

    // 4. Tinting Section
    const tintSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: 'Materiallasur & Farbgebung' })
    );
    const swatches = el('div', { class: 'ew-build-tint-swatches' });
    swatches.appendChild(
      el('button', {
        class: `ew-build-tint-swatch ${!comp.tint ? 'active' : ''}`,
        title: 'Original / Unbehandelt',
        onclick: () => ws.setTintSelected(null),
      }, el('span', { class: 'ew-build-swatch-dot natural' }))
    );

    for (const [tId, pal] of Object.entries(MATERIAL_PALETTES)) {
      if (!part?.tints || part.tints.includes(pal.category)) {
        swatches.appendChild(
          el('button', {
            class: `ew-build-tint-swatch ${comp.tint === tId ? 'active' : ''}`,
            title: `${pal.name} (${pal.desc || pal.category})`,
            onclick: () => ws.setTintSelected(tId),
          }, el('span', { class: 'ew-build-swatch-dot', style: `background-color: ${pal.hex};` }))
        );
      }
    }
    tintSection.appendChild(swatches);

    // 5. Action Buttons (Duplicate, Focus, Delete)
    const actionsSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-actions-row' },
        el('button', { class: 'ew-workshop-btn full', onclick: () => ws.duplicateSelected() }, el('span', { text: 'Duplizieren [Strg+D]' })),
        el('button', { class: 'ew-workshop-btn full', onclick: () => ws.focusSelectedOrCenter() }, el('span', { text: 'Kamera zentrieren [F]' })),
        el('button', { class: 'ew-workshop-btn full danger', onclick: () => ws.deleteSelected() }, el('span', { text: 'Entfernen [Entf]' })),
        el('button', { class: 'ew-workshop-btn full secondary', onclick: () => ws.selectComponent(null) }, el('span', { text: 'Auswahl aufheben [ESC]' }))
      )
    );

    this.inspectorBodyEl.append(
      head,
      ...(wallHeightSection ? [wallHeightSection] : []),
      ...(styleSection ? [styleSection] : []),
      posSection,
      rotSection,
      scaleSection,
      tintSection,
      actionsSection
    );
  }

  // ---------------------------------------------------------------------------
  // TAB 2: BAUWERK (Sub-Tabs: Stil & Textur, Zweck & Rollen, Bauplatz & Fläche, Bauteile)
  // ---------------------------------------------------------------------------
  _renderBuildingTabContent() {
    if (!this.inspectorBodyEl) {
      this._renderLeftInspector();
      return;
    }
    clear(this.inspectorBodyEl);
    const ws = buildingWorkshop;
    const comps = ws.currentBlueprint?.blueprint?.components || [];

    // 4 Clean Sub-Tabs
    const subtabs = [
      { id: 'stil', name: 'Stil', icon: UI_ICONS.palette, desc: 'Architektur-Sets, variabler 3-Zonen Textur-Mix & Dachmaterialien' },
      { id: 'zweck', name: 'Zweck', icon: UI_ICONS.purpose, desc: 'Gebäudetyp, Bewohner, Handwerker, Zonen & täglicher Unterhalt' },
      { id: 'flaeche', name: 'Bauplatz', icon: UI_ICONS.plot_size, desc: 'Grundstücks-Radius, Dais-Größe & Gebäude-Abmessungen' },
      { id: 'teile', name: `Teile (${comps.length})`, icon: UI_ICONS.cube, desc: 'Bauteilliste, Schnellsuche, Duplizieren & Löschen' },
    ];

    const subtabsBar = el('div', { class: 'ew-ws-building-subtabs' });
    subtabs.forEach((st) => {
      const btn = el('button', {
        class: `ew-ws-building-subtab-btn ${this.buildingSubTab === st.id ? 'active' : ''}`,
        onclick: () => {
          this.buildingSubTab = st.id;
          this._renderBuildingTabContent();
        },
      },
        el('span', { class: 'ew-ws-subtab-icon', html: st.icon }),
        el('span', { class: 'ew-ws-subtab-label', text: st.name })
      );
      attachTooltip(btn, { title: st.name, desc: st.desc });
      subtabsBar.appendChild(btn);
    });

    const contentArea = el('div', { class: 'ew-ws-subtab-content-area' });

    // Check if current active sub-tab is undocked
    if (this.undockedModules.has(this.buildingSubTab)) {
      const stDef = subtabs.find((s) => s.id === this.buildingSubTab);
      const undockedNotice = el('div', { class: 'ew-ws-module-docked-notice' },
        el('div', { class: 'ew-ws-module-notice-badge', html: stDef.icon }),
        el('div', { class: 'ew-ws-module-notice-title', text: `${stDef.name} schwebt frei` }),
        el('div', { class: 'ew-ws-module-notice-sub', text: 'Dieses Werkzeug ist als eigenständiges Fenster in die 3D-Bühne gelöst.' }),
        el('div', { class: 'ew-ws-module-notice-actions' },
          el('button', {
            class: 'ew-workshop-btn primary ew-icon-btn',
            onclick: () => this.dockBuildingModule(this.buildingSubTab),
          },
            el('span', { html: UI_ICONS.dock }),
            el('span', { text: 'Wieder hier andocken' })
          ),
          el('button', {
            class: 'ew-workshop-btn secondary ew-icon-btn',
            onclick: () => this.focusFloatingModule(this.buildingSubTab),
          },
            el('span', { text: 'Fenster anzeigen' })
          )
        )
      );
      contentArea.appendChild(undockedNotice);
    } else {
      let moduleEl = null;
      if (this.buildingSubTab === 'stil') {
        moduleEl = this._buildStyleModule(false);
      } else if (this.buildingSubTab === 'zweck') {
        moduleEl = this._buildPurposeModule(false);
      } else if (this.buildingSubTab === 'flaeche') {
        moduleEl = this._buildPlotModule(false);
      } else {
        moduleEl = this._buildPartsModule(false);
      }
      contentArea.appendChild(moduleEl);
    }

    this.inspectorBodyEl.append(subtabsBar, contentArea);
    this._updateFloatingModules();
  }

  undockBuildingModule(modId) {
    this.undockedModules.add(modId);
    try {
      localStorage.setItem('ws_undocked_mods', JSON.stringify([...this.undockedModules]));
    } catch {}
    this._renderBuildingTabContent();
    this._updateFloatingModules();
    this.focusFloatingModule(modId);
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
  }

  dockBuildingModule(modId) {
    this.undockedModules.delete(modId);
    try {
      localStorage.setItem('ws_undocked_mods', JSON.stringify([...this.undockedModules]));
    } catch {}
    const existing = this.floatingModuleEls.get(modId);
    if (existing) {
      existing.remove();
      this.floatingModuleEls.delete(modId);
    }
    this.buildingSubTab = modId;
    this._renderBuildingTabContent();
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
  }

  focusFloatingModule(modId) {
    const el = this.floatingModuleEls.get(modId);
    if (el) {
      this._topFloatingZ = Math.max(130, ((this._topFloatingZ || 130) + 1));
      if (this._topFloatingZ > 500) this._topFloatingZ = 135;
      el.style.zIndex = String(this._topFloatingZ);
      el.classList.add('pulse-highlight');
      setTimeout(() => el.classList.remove('pulse-highlight'), 600);
    }
  }

  _updateFloatingModules() {
    if (!this.centerViewport) return;

    const MODULE_DEFS = {
      stil: { title: 'Architektur & Stil-Sets', icon: UI_ICONS.palette },
      zweck: { title: 'Gebäude-Zweck & Rollen', icon: UI_ICONS.purpose },
      flaeche: { title: 'Bauplatz & Lot-Fläche', icon: UI_ICONS.plot_size },
      teile: { title: 'Verbaute Bauteile', icon: UI_ICONS.cube },
    };

    // Remove any widgets that are no longer undocked
    for (const [modId, winEl] of this.floatingModuleEls.entries()) {
      if (!this.undockedModules.has(modId)) {
        winEl.remove();
        this.floatingModuleEls.delete(modId);
      }
    }

    // Build or update floating windows
    for (const modId of this.undockedModules) {
      const def = MODULE_DEFS[modId];
      if (!def) continue;

      let winEl = this.floatingModuleEls.get(modId);
      if (!winEl) {
        winEl = el('div', { class: 'ew-ws-undocked-widget ew-floating-studio-panel' });
        winEl.addEventListener('pointerdown', () => this.focusFloatingModule(modId));
        this.centerViewport.appendChild(winEl);
        this.floatingModuleEls.set(modId, winEl);
      }

      clear(winEl);

      const dragHead = el('div', { class: 'ew-ws-insp-drag-header ew-ws-undocked-header' },
        el('div', { class: 'ew-ws-insp-drag-title' },
          el('span', { class: 'ew-ws-undocked-icon', html: def.icon }),
          el('span', { text: def.title })
        ),
        el('div', { class: 'ew-ws-undocked-head-actions' },
          el('button', {
            class: 'ew-workshop-btn icon-only ew-icon-btn ew-ws-dock-btn',
            onclick: () => this.dockBuildingModule(modId),
          }, el('span', { html: UI_ICONS.dock })),
          el('button', {
            class: 'ew-workshop-btn icon-only ew-icon-btn ew-ws-close-btn',
            onclick: () => this.dockBuildingModule(modId),
          }, el('span', { html: UI_ICONS.close }))
        )
      );
      attachTooltip(dragHead.querySelector('.ew-ws-dock-btn'), {
        title: 'In Inspektor andocken',
        desc: 'Fügt dieses Werkzeug wieder in den Hauptinspektor ein.',
      });
      attachTooltip(dragHead.querySelector('.ew-ws-close-btn'), {
        title: 'Schließen & Andocken',
        desc: 'Schließt das schwebende Fenster und dockt es im Inspektor an.',
      });

      const bodyEl = el('div', { class: 'ew-ws-undocked-body' });
      let content = null;
      if (modId === 'stil') content = this._buildStyleModule(true);
      else if (modId === 'zweck') content = this._buildPurposeModule(true);
      else if (modId === 'flaeche') content = this._buildPlotModule(true);
      else content = this._buildPartsModule(true);

      bodyEl.appendChild(content);
      winEl.append(dragHead, bodyEl);

      makePanelDraggable(winEl, dragHead, 'ws_dock_' + modId, { collapsible: true, bodyEl });
    }
  }

  // ---------------------------------------------------------------------------
  // MODULE 1: STIL & TEXTUREN
  // ---------------------------------------------------------------------------
  _buildStyleModule(isFloating = false) {
    const ws = buildingWorkshop;
    const bp = ws.currentBlueprint?.blueprint;
    const curWallStyle = normalizeStyleId(bp?.styleSet || 'fachwerk_putz');
    const curRoofStyle = bp?.roofStyle || 'ziegel';
    const curSurfaceMix = bp?.surfaceMix || {};

    const container = el('div', { class: 'ew-ws-module-container' });

    const head = el('div', { class: 'ew-workshop-section-header' },
      el('div', { class: 'ew-workshop-section-title', text: 'Architektur- & Textur-Stil' }),
      !isFloating ? el('button', {
        class: 'ew-ws-undock-btn ew-icon-btn',
        onclick: () => this.undockBuildingModule('stil'),
      }, el('span', { html: UI_ICONS.undock }), el('span', { text: 'In 3D-Welt lösen' })) : null
    );
    if (!isFloating && head.querySelector('.ew-ws-undock-btn')) {
      attachTooltip(head.querySelector('.ew-ws-undock-btn'), {
        title: 'Als freies Fenster öffnen',
        desc: 'Löst dieses Werkzeug aus dem Inspektor und lässt es frei in der 3D-Bühne schweben.',
      });
    }

    const wallStyleSelect = el('select', {
      class: 'ew-select',
      style: 'width:100%; margin-bottom:8px;',
      onchange: (e) => {
        ws.setBuildingStyleSet(e.target.value);
        this._renderTopBar();
        this._renderBuildingTabContent();
      },
    });
    const styleGroups = {};
    for (const st of ARCHITECTURAL_STYLES) {
      const g = st.group || 'Vorlagen';
      if (!styleGroups[g]) styleGroups[g] = [];
      styleGroups[g].push(st);
    }
    for (const [gName, list] of Object.entries(styleGroups)) {
      const og = el('optgroup', { label: gName });
      for (const st of list) {
        const opt = el('option', { value: st.id, text: `${st.name} — ${st.desc}` });
        if (st.id === curWallStyle) opt.selected = true;
        og.appendChild(opt);
      }
      wallStyleSelect.appendChild(og);
    }

    const createBuildingZoneSelect = (slotKey, label) => {
      const sel = el('select', {
        class: 'ew-select ew-ws-zone-select',
        onchange: (e) => {
          ws.setBuildingSurfaceMix(slotKey, e.target.value);
          this._renderBuildingTabContent();
        },
      });
      sel.appendChild(el('option', { value: 'default', text: 'Vom Vorlagen-Set' }));
      for (const [surfId, surfDef] of Object.entries(SURFACE_TEXTURES)) {
        const opt = el('option', { value: surfId, text: surfDef.name });
        if (curSurfaceMix[slotKey] === surfId) opt.selected = true;
        sel.appendChild(opt);
      }
      return el('div', { class: 'ew-ws-zone-row' },
        el('span', { class: 'ew-ws-zone-lbl', text: label }),
        sel
      );
    };

    const roofStyleSelect = el('select', {
      class: 'ew-select',
      style: 'width:100%;',
      onchange: (e) => {
        ws.setBuildingRoofStyle(e.target.value);
        this._renderTopBar();
        this._renderBuildingTabContent();
      },
    });
    for (const rst of ROOF_STYLES) {
      const opt = el('option', { value: rst.id, text: `${rst.name} — ${rst.desc}` });
      if (rst.id === curRoofStyle) opt.selected = true;
      roofStyleSelect.appendChild(opt);
    }

    const styleOverview = el('div', { class: 'ew-workshop-section ew-ws-building-style-box' },
      el('div', { class: 'ew-ws-style-field-lbl', text: '1. Komplettes Wand- & Mauer-Set (14 Vorlagen):' }),
      wallStyleSelect,
      el('div', { class: 'ew-ws-surface-mix-grid' },
        el('div', { class: 'ew-ws-style-field-lbl', text: '2. Variabler 3-Zonen Textur-Mix (Optional):' }),
        createBuildingZoneSelect('upper', 'Obere Wandfläche:'),
        createBuildingZoneSelect('lower', 'Unterer Sockel:'),
        createBuildingZoneSelect('frame', 'Gebälk & Rahmen:')
      ),
      el('div', { class: 'ew-ws-style-field-lbl', style: 'margin-top:8px;', text: '3. Dach-Material (6 Deckungen):' }),
      roofStyleSelect,
      el('div', { class: 'ew-ws-style-note', text: 'Alle Bauteile auf „Standard“ übernehmen dieses Set + Textur-Mix in Echtzeit.' })
    );

    container.append(head, styleOverview);
    return container;
  }

  // ---------------------------------------------------------------------------
  // MODULE 2: GEBÄUDE-ZWECK & ROLLEN
  // ---------------------------------------------------------------------------
  _buildPurposeModule(isFloating = false) {
    const ws = buildingWorkshop;
    if (!ws.currentBlueprint.metadata) ws.currentBlueprint.metadata = {};
    if (!ws.currentBlueprint.metadata.buildingSpec) {
      ws.currentBlueprint.metadata.buildingSpec = {
        archetype: 'residence',
        beds: 4,
        craftType: 'schmiede',
        masterSlots: 1,
        journeymanSlots: 2,
        helperSlots: 2,
        farmType: 'weizen',
        zones: {
          spawn: true,
          work: true,
          living: true,
          storage: true,
        },
      };
    }

    const spec = ws.currentBlueprint.metadata.buildingSpec;
    if (!spec.zones) spec.zones = { spawn: true, work: true, living: true, storage: true };

    const ARCHETYPES = [
      { id: 'residence', name: 'Wohnhaus', desc: 'Wohnraum & Schlafplätze für Siedler und Familien' },
      { id: 'crafting', name: 'Handwerk', desc: 'Produktionsstätte für Meister, Gesellen und Helfer' },
      { id: 'farm', name: 'Bauernhof', desc: 'Agrarbetrieb mit Ernte, Ackerbau und Tierhaltung' },
      { id: 'tavern', name: 'Taverne', desc: 'Treffpunkt, Fremdenzimmer und Moral für die Siedlung' },
      { id: 'barracks', name: 'Kaserne', desc: 'Wachposten, Ausrüstung und Wehrhaftigkeit' },
      { id: 'citadel', name: 'Schloss', desc: 'Monumentaler Herrschersitz, Ratskammer & Palast' },
    ];

    // Calculate dynamic daily upkeep and benefits
    let dailyUpkeep = { food: 0, wood: 0, gold: 0 };
    let benefits = [];

    if (spec.archetype === 'residence') {
      dailyUpkeep.food = (spec.beds || 4) * 2;
      dailyUpkeep.wood = Math.max(1, Math.round((spec.beds || 4) * 0.5));
      benefits.push(`+${spec.beds || 4} Bewohner-Plätze`);
      benefits.push(`+${(spec.beds || 4) * 3} Gold Steuern/Tag`);
    } else if (spec.archetype === 'crafting') {
      const workers = (spec.masterSlots || 0) + (spec.journeymanSlots || 0) + (spec.helperSlots || 0);
      dailyUpkeep.food = workers * 2;
      dailyUpkeep.wood = 2;
      dailyUpkeep.gold = (spec.masterSlots || 0) * 4 + (spec.journeymanSlots || 0) * 2;
      benefits.push(`${spec.masterSlots > 0 ? '1 Meisterbetrieb' : 'Handwerkshütte'}`);
      benefits.push(`+${Math.max(5, workers * 6)} Waren & Werkzeug/Tag`);
    } else if (spec.archetype === 'farm') {
      const hands = spec.helperSlots || 3;
      dailyUpkeep.wood = 2;
      dailyUpkeep.gold = hands * 1;
      benefits.push(`+${hands * 16} Ernte & Nahrung/Tag`);
      benefits.push(`+${hands * 2} Kornlager`);
    } else if (spec.archetype === 'tavern') {
      dailyUpkeep.food = 8;
      dailyUpkeep.wood = 2;
      dailyUpkeep.gold = 5;
      benefits.push(`+${spec.beds || 2} Fremdenzimmer`);
      benefits.push(`+25% Siedlungs-Zufriedenheit`);
    } else if (spec.archetype === 'barracks') {
      const guards = spec.journeymanSlots || 4;
      dailyUpkeep.food = guards * 3;
      dailyUpkeep.wood = 1;
      dailyUpkeep.gold = guards * 3;
      benefits.push(`+${guards * 15} Siedlungsverteidigung`);
      benefits.push(`+${guards} Wachen`);
    } else if (spec.archetype === 'citadel') {
      dailyUpkeep.food = 14;
      dailyUpkeep.wood = 4;
      dailyUpkeep.gold = 20;
      benefits.push(`Fürstliches Schlossmonument`);
      benefits.push(`+120 Max-Siedlungskapazität`);
    }

    const container = el('div', { class: 'ew-ws-module-container' });

    const head = el('div', { class: 'ew-workshop-section-header' },
      el('div', { class: 'ew-workshop-section-title', text: 'Gebäude-Zweck & Rollen' }),
      !isFloating ? el('button', {
        class: 'ew-ws-undock-btn ew-icon-btn',
        onclick: () => this.undockBuildingModule('zweck'),
      }, el('span', { html: UI_ICONS.undock }), el('span', { text: 'In 3D-Welt lösen' })) : null
    );
    if (!isFloating && head.querySelector('.ew-ws-undock-btn')) {
      attachTooltip(head.querySelector('.ew-ws-undock-btn'), {
        title: 'Als freies Fenster öffnen',
        desc: 'Löst dieses Werkzeug aus dem Inspektor und lässt es frei in der 3D-Bühne schweben.',
      });
    }

    const purposeSection = el('div', { class: 'ew-workshop-section ew-ws-building-spec-box' },
      el('div', { class: 'ew-workshop-section-title', text: 'Gebäude-Zweck & Rollen' }),
      el('div', { class: 'ew-ws-style-field-lbl', text: 'Hauptbestimmung des Gebäudes:' }),
      el('div', { class: 'ew-ws-spec-archetype-grid' },
        ...ARCHETYPES.map((arch) => el('button', {
          class: `ew-ws-archetype-btn ${spec.archetype === arch.id ? 'active' : ''}`,
          text: arch.name,
          title: arch.desc,
          onclick: () => {
            spec.archetype = arch.id;
            this._renderBuildingTabContent();
          }
        }))
      )
    );

    // Archetype Specific Steppers
    const controlsContainer = el('div', { class: 'ew-ws-spec-controls' });

    if (spec.archetype === 'residence' || spec.archetype === 'tavern') {
      const maxBeds = spec.archetype === 'residence' ? 16 : 8;
      controlsContainer.appendChild(
        el('div', { class: 'ew-ws-spec-row' },
          el('div', { class: 'ew-ws-spec-label' },
            el('span', { text: spec.archetype === 'residence' ? 'Schlaf- & Wohnplätze:' : 'Gästebetten:' }),
            el('span', { class: 'ew-ws-spec-sub', text: `Max. ${maxBeds} Betten · Mehr Betten = Mehr Einwohner & Bedarf` })
          ),
          el('div', { class: 'ew-ws-stepper' },
            el('button', {
              class: 'ew-ws-stepper-btn',
              text: '−',
              onclick: () => {
                spec.beds = Math.max(1, (spec.beds || 2) - 1);
                this._renderBuildingTabContent();
              }
            }),
            el('span', { class: 'ew-ws-stepper-val', text: String(spec.beds || 2) }),
            el('button', {
              class: 'ew-ws-stepper-btn',
              text: '+',
              onclick: () => {
                spec.beds = Math.min(maxBeds, (spec.beds || 2) + 1);
                this._renderBuildingTabContent();
              }
            })
          )
        )
      );
    }

    if (spec.archetype === 'crafting') {
      const craftTypes = [
        { id: 'schmiede', name: 'Schmiede' },
        { id: 'schreinerei', name: 'Schreinerei' },
        { id: 'weberei', name: 'Weberei' },
        { id: 'alchemie', name: 'Alchemie' },
        { id: 'steinmetz', name: 'Steinmetz' }
      ];
      controlsContainer.appendChild(
        el('div', { style: 'margin-bottom:8px;' },
          el('div', { class: 'ew-ws-spec-sub', style: 'margin-bottom:4px;', text: 'Spezialisierung:' }),
          el('div', { class: 'ew-ws-style-pills-row' },
            ...craftTypes.map(ct => el('button', {
              class: `ew-workshop-pill ${spec.craftType === ct.id ? 'active' : ''}`,
              text: ct.name,
              onclick: () => {
                spec.craftType = ct.id;
                this._renderBuildingTabContent();
              }
            }))
          )
        )
      );

      controlsContainer.appendChild(
        el('div', { class: 'ew-ws-spec-row' },
          el('div', { class: 'ew-ws-spec-label' },
            el('span', { text: 'Handwerksmeister:' }),
            el('span', { class: 'ew-ws-spec-sub', text: 'Max. 1 Meister · Schaltet Meisterwerke frei' })
          ),
          el('div', { class: 'ew-ws-stepper' },
            el('button', { class: 'ew-ws-stepper-btn', text: '−', onclick: () => { spec.masterSlots = Math.max(0, (spec.masterSlots || 0) - 1); this._renderBuildingTabContent(); } }),
            el('span', { class: 'ew-ws-stepper-val', text: String(spec.masterSlots || 0) }),
            el('button', { class: 'ew-ws-stepper-btn', text: '+', onclick: () => { spec.masterSlots = Math.min(1, (spec.masterSlots || 0) + 1); this._renderBuildingTabContent(); } })
          )
        )
      );

      controlsContainer.appendChild(
        el('div', { class: 'ew-ws-spec-row' },
          el('div', { class: 'ew-ws-spec-label' },
            el('span', { text: 'Gesellen-Arbeitsplätze:' }),
            el('span', { class: 'ew-ws-spec-sub', text: 'Max. 4 Fachkräfte · Reguläre Veredelung' })
          ),
          el('div', { class: 'ew-ws-stepper' },
            el('button', { class: 'ew-ws-stepper-btn', text: '−', onclick: () => { spec.journeymanSlots = Math.max(0, (spec.journeymanSlots || 0) - 1); this._renderBuildingTabContent(); } }),
            el('span', { class: 'ew-ws-stepper-val', text: String(spec.journeymanSlots || 0) }),
            el('button', { class: 'ew-ws-stepper-btn', text: '+', onclick: () => { spec.journeymanSlots = Math.min(4, (spec.journeymanSlots || 0) + 1); this._renderBuildingTabContent(); } })
          )
        )
      );

      controlsContainer.appendChild(
        el('div', { class: 'ew-ws-spec-row' },
          el('div', { class: 'ew-ws-spec-label' },
            el('span', { text: 'Gehilfen & Lehrlinge:' }),
            el('span', { class: 'ew-ws-spec-sub', text: 'Max. 8 Helfer · Basis-Arbeitskraft' })
          ),
          el('div', { class: 'ew-ws-stepper' },
            el('button', { class: 'ew-ws-stepper-btn', text: '−', onclick: () => { spec.helperSlots = Math.max(0, (spec.helperSlots || 0) - 1); this._renderBuildingTabContent(); } }),
            el('span', { class: 'ew-ws-stepper-val', text: String(spec.helperSlots || 0) }),
            el('button', { class: 'ew-ws-stepper-btn', text: '+', onclick: () => { spec.helperSlots = Math.min(8, (spec.helperSlots || 0) + 1); this._renderBuildingTabContent(); } })
          )
        )
      );
    }

    if (spec.archetype === 'farm') {
      const farmTypes = [
        { id: 'weizen', name: 'Getreide' },
        { id: 'gemuese', name: 'Gemüse' },
        { id: 'vieh', name: 'Viehzucht' },
        { id: 'obst', name: 'Obstbau' }
      ];
      controlsContainer.appendChild(
        el('div', { style: 'margin-bottom:8px;' },
          el('div', { class: 'ew-ws-spec-sub', style: 'margin-bottom:4px;', text: 'Anbau-Schwerpunkt:' }),
          el('div', { class: 'ew-ws-style-pills-row' },
            ...farmTypes.map(ft => el('button', {
              class: `ew-workshop-pill ${spec.farmType === ft.id ? 'active' : ''}`,
              text: ft.name,
              onclick: () => {
                spec.farmType = ft.id;
                this._renderBuildingTabContent();
              }
            }))
          )
        )
      );

      controlsContainer.appendChild(
        el('div', { class: 'ew-ws-spec-row' },
          el('div', { class: 'ew-ws-spec-label' },
            el('span', { text: 'Knechte & Feldarbeiter:' }),
            el('span', { class: 'ew-ws-spec-sub', text: 'Max. 8 Arbeiter · Steigert Ernteertrag' })
          ),
          el('div', { class: 'ew-ws-stepper' },
            el('button', { class: 'ew-ws-stepper-btn', text: '−', onclick: () => { spec.helperSlots = Math.max(1, (spec.helperSlots || 2) - 1); this._renderBuildingTabContent(); } }),
            el('span', { class: 'ew-ws-stepper-val', text: String(spec.helperSlots || 2) }),
            el('button', { class: 'ew-ws-stepper-btn', text: '+', onclick: () => { spec.helperSlots = Math.min(8, (spec.helperSlots || 2) + 1); this._renderBuildingTabContent(); } })
          )
        )
      );
    }

    if (spec.archetype === 'barracks') {
      controlsContainer.appendChild(
        el('div', { class: 'ew-ws-spec-row' },
          el('div', { class: 'ew-ws-spec-label' },
            el('span', { text: 'Wachsoldaten & Schützen:' }),
            el('span', { class: 'ew-ws-spec-sub', text: 'Max. 12 Wachen · Erhöht Siedlungsverteidigung' })
          ),
          el('div', { class: 'ew-ws-stepper' },
            el('button', { class: 'ew-ws-stepper-btn', text: '−', onclick: () => { spec.journeymanSlots = Math.max(2, (spec.journeymanSlots || 4) - 1); this._renderBuildingTabContent(); } }),
            el('span', { class: 'ew-ws-stepper-val', text: String(spec.journeymanSlots || 4) }),
            el('button', { class: 'ew-ws-stepper-btn', text: '+', onclick: () => { spec.journeymanSlots = Math.min(12, (spec.journeymanSlots || 4) + 1); this._renderBuildingTabContent(); } })
          )
        )
      );
    }

    // Functional Zones Toggles
    const zonesHeader = el('div', { class: 'ew-ws-style-field-lbl', style: 'margin-top:10px;', text: 'Funktionsbereiche im Bauwerk:' });
    const zonesGrid = el('div', { class: 'ew-ws-zones-grid' },
      el('button', {
        class: `ew-ws-zone-toggle ${spec.zones.spawn ? 'active' : ''}`,
        onclick: () => { spec.zones.spawn = !spec.zones.spawn; this._renderBuildingTabContent(); }
      }, el('span', { text: spec.zones.spawn ? '✓' : '○' }), el('span', { text: 'Spawn / Eingang' })),
      el('button', {
        class: `ew-ws-zone-toggle ${spec.zones.work ? 'active' : ''}`,
        onclick: () => { spec.zones.work = !spec.zones.work; this._renderBuildingTabContent(); }
      }, el('span', { text: spec.zones.work ? '✓' : '○' }), el('span', { text: 'Arbeitsbereich' })),
      el('button', {
        class: `ew-ws-zone-toggle ${spec.zones.living ? 'active' : ''}`,
        onclick: () => { spec.zones.living = !spec.zones.living; this._renderBuildingTabContent(); }
      }, el('span', { text: spec.zones.living ? '✓' : '○' }), el('span', { text: 'Wohn- & Rastzone' })),
      el('button', {
        class: `ew-ws-zone-toggle ${spec.zones.storage ? 'active' : ''}`,
        onclick: () => { spec.zones.storage = !spec.zones.storage; this._renderBuildingTabContent(); }
      }, el('span', { text: spec.zones.storage ? '✓' : '○' }), el('span', { text: 'Lager & Aufgaben' }))
    );

    // Entry Direction & De/Spawn Waypoints Card
    const entryConfig = ws.getEntryConfig();
    const curAngleRad = entryConfig.direction || 0;
    const curAngleDeg = Math.round(((curAngleRad * 180) / Math.PI + 360) % 360);
    const ep = entryConfig.point || { x: 0, y: 0, z: 3.5 };
    const sp = entryConfig.spawnPoint || { x: 0, y: 0, z: 5.5 };
    const isEntryVisible = entryConfig.visible !== false;

    const CARDINALS = [
      { name: 'Süden (Front)', rad: 0, deg: 0 },
      { name: 'Osten', rad: Math.PI * 0.5, deg: 90 },
      { name: 'Norden', rad: Math.PI, deg: 180 },
      { name: 'Westen', rad: -Math.PI * 0.5, deg: 270 },
    ];

    const autoDoorBtn = el('button', {
      class: 'ew-ws-entry-auto-btn',
      onclick: () => {
        const found = ws.autoDetectEntryFromDoors();
        if (found) {
          if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Eintritt & Spawn automatisch an Tür ausgerichtet!');
          if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_build');
          this._renderBuildingTabContent();
        } else {
          if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Keine Tür im Bauwerk gefunden!', 2.5);
          if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_error');
        }
      },
    }, el('span', { html: UI_ICONS.door || UI_ICONS.cube }), el('span', { text: 'An Tür ausrichten' }));
    attachTooltip(autoDoorBtn, {
      title: 'Automatisch an Tür ausrichten',
      desc: 'Erkennt Türen im Erdgeschoss und richtet die Eintrittsrichtung, Türschwelle und den Siedler-Spawn-Punkt automatisch davor aus.',
    });

    const visToggleBtn = el('button', {
      class: `ew-ws-entry-auto-btn ${isEntryVisible ? '' : 'secondary'}`,
      style: 'background:rgba(25,20,15,0.85);',
      onclick: () => {
        ws.toggleEntryVisible();
        this._renderBuildingTabContent();
      },
    },
      el('span', { html: isEntryVisible ? UI_ICONS.eye_open : UI_ICONS.eye_cutaway }),
      el('span', { text: isEntryVisible ? '3D Ein' : '3D Aus' })
    );
    attachTooltip(visToggleBtn, {
      title: isEntryVisible ? 'Eintritts-Markierungen sichtbar' : 'Eintritts-Markierungen ausgeblendet',
      desc: 'Schaltet Richtungspfeil, Türschwelle und Spawn-Säule in der 3D-Bühne ein oder aus.',
    });

    const degDisplay = el('span', {
      class: 'ew-ws-slider-val',
      style: 'min-width:36px; text-align:right;',
      text: `${curAngleDeg}°`,
    });

    const angleSlider = el('input', {
      type: 'range',
      min: '0',
      max: '359',
      step: '1',
      value: String(curAngleDeg),
      class: 'ew-ws-slider',
      oninput: (e) => {
        const deg = parseInt(e.target.value, 10) || 0;
        degDisplay.textContent = `${deg}°`;
        const rad = (deg * Math.PI) / 180;
        ws.setEntryDirection(rad);
      },
      onchange: () => {
        this._renderBuildingTabContent();
      },
    });

    const cardinalButtons = CARDINALS.map((card) => {
      const isSelected = Math.abs((curAngleDeg - card.deg + 360) % 360) < 25;
      return el('button', {
        class: `ew-ws-cardinal-btn ${isSelected ? 'active' : ''}`,
        text: card.name,
        onclick: () => {
          ws.setEntryDirection(card.rad);
          this._renderBuildingTabContent();
        },
      });
    });

    const makeCoordInput = (val, onUpdate) => el('input', {
      type: 'number',
      step: '0.25',
      value: String(Number(val || 0).toFixed(2)),
      class: 'ew-ws-coord-input',
      onchange: (e) => {
        const num = parseFloat(e.target.value) || 0;
        onUpdate(num);
      },
    });

    const entryCard = el('div', { class: 'ew-ws-entry-card' },
      el('div', { class: 'ew-ws-entry-header' },
        el('div', { class: 'ew-ws-entry-title' },
          el('span', { html: UI_ICONS.compass || UI_ICONS.grid }),
          el('span', { text: 'Eintritt & Wegpunkte' })
        ),
        el('div', { style: 'display:flex; align-items:center; gap:6px;' },
          autoDoorBtn,
          visToggleBtn
        )
      ),
      el('div', { class: 'ew-ws-cardinal-grid' }, ...cardinalButtons),
      el('div', { class: 'ew-ws-slider-row', style: 'margin-top:2px;' },
        el('span', { class: 'ew-ws-spec-sub', text: 'Drehung:' }),
        angleSlider,
        degDisplay
      ),
      el('div', { class: 'ew-ws-coords-row' },
        el('div', { class: 'ew-ws-coord-box' },
          el('div', { class: 'ew-ws-coord-title' },
            el('span', { style: 'color:#38bdf8;', text: '●' }),
            el('span', { text: 'Türschwelle (Eingang)' })
          ),
          el('div', { class: 'ew-ws-coord-inputs' },
            el('div', { class: 'ew-ws-coord-field' },
              el('label', { text: 'X:' }),
              makeCoordInput(ep.x, (val) => { ws.setEntryPoint(val, ep.z); })
            ),
            el('div', { class: 'ew-ws-coord-field' },
              el('label', { text: 'Z:' }),
              makeCoordInput(ep.z, (val) => { ws.setEntryPoint(ep.x, val); })
            )
          )
        ),
        el('div', { class: 'ew-ws-coord-box' },
          el('div', { class: 'ew-ws-coord-title' },
            el('span', { style: 'color:#10b981;', text: '●' }),
            el('span', { text: 'Siedler De/Spawn' })
          ),
          el('div', { class: 'ew-ws-coord-inputs' },
            el('div', { class: 'ew-ws-coord-field' },
              el('label', { text: 'X:' }),
              makeCoordInput(sp.x, (val) => { ws.setSpawnPoint(val, sp.z); })
            ),
            el('div', { class: 'ew-ws-coord-field' },
              el('label', { text: 'Z:' }),
              makeCoordInput(sp.z, (val) => { ws.setSpawnPoint(sp.x, val); })
            )
          )
        )
      )
    );

    // Live Upkeep & Benefits Card
    const upkeepCard = el('div', { class: 'ew-ws-upkeep-card' },
      el('div', { class: 'ew-ws-upkeep-title' },
        el('span', { text: 'Täglicher Unterhalt & Ertrag' }),
        el('span', { style: 'font-weight:normal;color:#9c8464;', text: 'Echtzeit-Simulation' })
      ),
      el('div', { class: 'ew-ws-upkeep-chips' },
        dailyUpkeep.food > 0 ? el('span', { class: 'ew-ws-upkeep-chip' }, el('span', { html: RES_FOOD_SVG }), el('span', { text: `-${dailyUpkeep.food}/Tag` })) : null,
        dailyUpkeep.wood > 0 ? el('span', { class: 'ew-ws-upkeep-chip' }, el('span', { html: RES_WOOD_SVG }), el('span', { text: `-${dailyUpkeep.wood}/Tag` })) : null,
        dailyUpkeep.gold > 0 ? el('span', { class: 'ew-ws-upkeep-chip' }, el('span', { html: RES_GOLD_SVG }), el('span', { text: `-${dailyUpkeep.gold}/Tag` })) : null,
        ...benefits.map(b => el('span', { class: 'ew-ws-upkeep-chip benefit', text: `★ ${b}` }))
      )
    );

    purposeSection.append(controlsContainer, zonesHeader, zonesGrid, entryCard, upkeepCard);
    container.append(head, purposeSection);
    return container;
  }

  // ---------------------------------------------------------------------------
  // MODULE 3: BAUPLATZ & FLÄCHE
  // ---------------------------------------------------------------------------
  _buildPlotModule(isFloating = false) {
    const ws = buildingWorkshop;
    const doc = ws.currentBlueprint;
    const curRadius = ws.getPlotRadius();
    const floors = ws.getFloors();
    const comps = doc?.blueprint?.components || [];
    const bounds = doc?.blueprint?.bounds || {};
    const curDiameter = (curRadius * 2).toFixed(1);
    const plotArea = Math.round(Math.PI * curRadius * curRadius);

    const container = el('div', { class: 'ew-ws-module-container' });

    const head = el('div', { class: 'ew-workshop-section-header' },
      el('div', { class: 'ew-workshop-section-title', text: 'Bauplatz & Lot-Fläche' }),
      !isFloating ? el('button', {
        class: 'ew-ws-undock-btn ew-icon-btn',
        onclick: () => this.undockBuildingModule('flaeche'),
      }, el('span', { html: UI_ICONS.undock }), el('span', { text: 'In 3D-Welt lösen' })) : null
    );
    if (!isFloating && head.querySelector('.ew-ws-undock-btn')) {
      attachTooltip(head.querySelector('.ew-ws-undock-btn'), {
        title: 'Als freies Fenster öffnen',
        desc: 'Löst dieses Werkzeug aus dem Inspektor und lässt es frei in der 3D-Bühne schweben.',
      });
    }

    const presets = [
      { r: 6, label: '6m Hütte', desc: 'Kompakte Hütte, Wachposten oder kleiner Schuppen' },
      { r: 10, label: '10m Standard', desc: 'Typisches Siedlungshaus, Handwerksbetrieb oder Taverne' },
      { r: 16, label: '16m Gutshof', desc: 'Großer Agrarhof, Gutshaus mit Stallungen & Hofplatz' },
      { r: 24, label: '24m Schloss', desc: 'Monumentale Burg, Ratskammer, Palast oder Kloster' },
    ];

    const presetsRow = el('div', { class: 'ew-ws-plot-presets-grid' },
      ...presets.map((p) => {
        const isCur = Math.abs(curRadius - p.r) < 0.2;
        const btn = el('button', {
          class: `ew-ws-plot-preset-btn ${isCur ? 'active' : ''}`,
          onclick: () => {
            ws.setPlotRadius(p.r);
            this._renderBuildingTabContent();
          },
        },
          el('span', { class: 'ew-ws-preset-title', text: p.label }),
          el('span', { class: 'ew-ws-preset-desc', text: p.desc })
        );
        return btn;
      })
    );

    // Stepper + Slider
    const decPlotBtn = el('button', {
      class: 'ew-ws-floor-step-btn ew-icon-btn',
      onclick: () => {
        ws.setPlotRadius(Math.max(4, curRadius - 0.5));
        this._renderBuildingTabContent();
      },
    }, el('span', { text: '−' }));
    attachTooltip(decPlotBtn, { title: 'Bauplatz verkleinern (-0.5m)' });

    const incPlotBtn = el('button', {
      class: 'ew-ws-floor-step-btn ew-icon-btn',
      onclick: () => {
        ws.setPlotRadius(Math.min(32, curRadius + 0.5));
        this._renderBuildingTabContent();
      },
    }, el('span', { text: '+' }));
    attachTooltip(incPlotBtn, { title: 'Bauplatz vergrößern (+0.5m)' });

    const plotControl = el('div', { class: 'ew-ws-plot-control-box' },
      el('div', { class: 'ew-ws-plot-header-row' },
        el('span', { class: 'ew-ws-plot-lbl', text: 'Grundstücks-Radius:' }),
        el('span', { class: 'ew-ws-plot-val', text: `${curRadius.toFixed(1)} m (Ø ${curDiameter}m)` })
      ),
      el('div', { class: 'ew-ws-plot-stepper' },
        decPlotBtn,
        el('span', { class: 'ew-ws-plot-stepper-txt', text: `${curRadius.toFixed(1)} m Radius` }),
        incPlotBtn
      ),
      el('input', {
        type: 'range',
        class: 'ew-slider',
        style: 'width:100%; margin-top:8px;',
        min: '4.0',
        max: '30.0',
        step: '0.5',
        value: String(curRadius),
        oninput: (e) => {
          ws.setPlotRadius(parseFloat(e.target.value));
          this._renderBuildingTabContent();
        },
      }),
      el('div', { class: 'ew-ws-plot-info-note', text: 'Der Steinsockel, die Grid-Linien und die Etagenringe skalieren in Echtzeit mit dieser Fläche.' })
    );

    // Architectural Dimension Metrics
    const metricsGrid = el('div', { class: 'ew-ws-plot-metrics-grid' },
      el('div', { class: 'ew-ws-plot-metric-item' },
        el('span', { class: 'ew-ws-metric-lbl', text: 'Grundfläche' }),
        el('strong', { class: 'ew-ws-metric-val', text: `~${plotArea} m²` })
      ),
      el('div', { class: 'ew-ws-plot-metric-item' },
        el('span', { class: 'ew-ws-metric-lbl', text: 'Bauhöhe' }),
        el('strong', { class: 'ew-ws-metric-val', text: `${(bounds.height || 3.0).toFixed(1)} m` })
      ),
      el('div', { class: 'ew-ws-plot-metric-item' },
        el('span', { class: 'ew-ws-metric-lbl', text: 'Etagen' }),
        el('strong', { class: 'ew-ws-metric-val', text: `${floors.length}` })
      ),
      el('div', { class: 'ew-ws-plot-metric-item' },
        el('span', { class: 'ew-ws-metric-lbl', text: 'Bauteile' }),
        el('strong', { class: 'ew-ws-metric-val', text: `${comps.length}` })
      )
    );

    container.append(head, presetsRow, plotControl, metricsGrid);
    return container;
  }

  // ---------------------------------------------------------------------------
  // MODULE 4: VERBAUTE BAUTEILE
  // ---------------------------------------------------------------------------
  _buildPartsModule(isFloating = false) {
    const ws = buildingWorkshop;
    const comps = ws.currentBlueprint?.blueprint?.components || [];
    const container = el('div', { class: 'ew-ws-module-container' });

    const head = el('div', { class: 'ew-workshop-section-header' },
      el('div', { class: 'ew-workshop-section-title', text: `Verbaute Bauteile (${comps.length})` }),
      !isFloating ? el('button', {
        class: 'ew-ws-undock-btn ew-icon-btn',
        onclick: () => this.undockBuildingModule('teile'),
      }, el('span', { html: UI_ICONS.undock }), el('span', { text: 'In 3D-Welt lösen' })) : null
    );
    if (!isFloating && head.querySelector('.ew-ws-undock-btn')) {
      attachTooltip(head.querySelector('.ew-ws-undock-btn'), {
        title: 'Als freies Fenster öffnen',
        desc: 'Löst dieses Werkzeug aus dem Inspektor und lässt es frei in der 3D-Bühne schweben.',
      });
    }

    // Filter Search Input
    const searchRow = el('div', { class: 'ew-workshop-section', style: 'padding: 4px 0 6px 0;' },
      el('input', {
        class: 'ew-workshop-search-input',
        style: 'margin: 0; width: 100%; box-sizing: border-box;',
        type: 'text',
        placeholder: 'Bauteil im Bauwerk filtern...',
        value: this.buildingFilterQuery,
        oninput: (e) => {
          this.buildingFilterQuery = e.target.value.toLowerCase().trim();
          this._renderBuildingTabContent();
        },
      })
    );

    const listSection = el('div', { class: 'ew-ws-parts-list-wrap' });

    if (comps.length === 0) {
      listSection.appendChild(
        el('div', { class: 'ew-workshop-empty-notice' },
          el('div', { class: 'ew-ws-notice-title', text: 'Noch keine Bauteile verbaut' }),
          el('div', { class: 'ew-ws-notice-sub', text: 'Öffne das Baumenü oder nutze die Aktionsleiste (Tasten 1-0), um das Gebäude zu beginnen.' }),
          el('button', {
            class: 'ew-workshop-btn primary',
            style: 'margin-top:12px; width:100%;',
            onclick: () => this.openCatalogModal(),
          }, el('span', { text: 'Baumenü öffnen [B]' }))
        )
      );
      container.append(head, searchRow, listSection);
      return container;
    }

    let filtered = comps;
    if (this.buildingFilterQuery) {
      filtered = comps.filter((c) => {
        const p = PART_REGISTRY.find((x) => x.id === c.assetId);
        const name = p ? p.name.toLowerCase() : c.assetId.toLowerCase();
        return name.includes(this.buildingFilterQuery) || c.id.toLowerCase().includes(this.buildingFilterQuery);
      });
    }

    const listEl = el('div', { class: 'ew-ws-parts-list' });

    filtered.forEach((c) => {
      const part = PART_REGISTRY.find((p) => p.id === c.assetId);
      const isSelected = ws.selectedComponentId === c.id;
      const originalIdx = comps.indexOf(c);

      const itemEl = el('div', {
        class: `ew-ws-part-item ${isSelected ? 'selected' : ''}`,
        onclick: () => {
          ws.selectComponent(c.id);
          ws.focusSelectedOrCenter();
          this._renderLeftInspector();
        },
      },
        el('span', { class: 'ew-ws-part-idx', text: `#${originalIdx + 1}` }),
        el('div', { class: 'ew-ws-part-item-body' },
          el('div', { class: 'ew-ws-part-item-name', text: part?.name || c.assetId }),
          el('div', { class: 'ew-ws-part-item-pos', text: `x:${c.position.x} y:${c.position.y} z:${c.position.z}${c.tint ? ` · Lasur: ${c.tint}` : ''}` })
        ),
        el('button', {
          class: 'ew-ws-part-item-edit-btn',
          title: 'Eigenschaften bearbeiten',
          onclick: (e) => {
            e.stopPropagation();
            ws.selectComponent(c.id);
            ws.focusSelectedOrCenter();
            this.inspectorTab = 'component';
            this._renderLeftInspector();
          },
        }, el('span', { text: '➔' })),
        el('button', {
          class: 'ew-ws-part-item-del',
          title: 'Löschen',
          onclick: (e) => {
            e.stopPropagation();
            ws.selectComponent(c.id);
            ws.deleteSelected();
          },
        }, el('span', { text: '×' }))
      );
      listEl.appendChild(itemEl);
    });

    listSection.appendChild(listEl);
    container.append(head, searchRow, listSection);
    return container;
  }

  // ---------------------------------------------------------------------------
  // TAB 3: ÜBERSICHT (Bauplan-Metadaten, Komplexität & Materialkosten)
  // ---------------------------------------------------------------------------
  _renderBlueprintMode() {
    if (!this.inspectorBodyEl) {
      this._renderLeftInspector();
      return;
    }
    clear(this.inspectorBodyEl);
    const ws = buildingWorkshop;
    const doc = ws.currentBlueprint;
    if (!doc) return;

    const stats = doc.blueprint?.stats || {};
    const bounds = doc.blueprint?.bounds || {};
    const costs = stats.estimatedCost || {};

    const head = el('div', { class: 'ew-workshop-side-head' },
      el('div', { class: 'ew-workshop-side-title', text: 'Übersicht & Bauplan-Daten' }),
      el('div', { class: 'ew-workshop-side-sub', text: `Bauplan-ID: ${doc.id}` })
    );

    // Metadata Form
    const metaSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: 'Kategorie' }),
      el('select', {
        class: 'ew-workshop-select',
        value: doc.metadata.category || 'housing',
        onchange: (e) => {
          doc.metadata.category = e.target.value;
          ws.pushHistoryState();
        },
      },
        el('option', { value: 'housing', text: 'Wohnraum & Volk' }),
        el('option', { value: 'citadel', text: 'Zitadelle & Herrschaft' }),
        el('option', { value: 'production', text: 'Handwerk & Lager' }),
        el('option', { value: 'defense', text: 'Verteidigung & Schutz' }),
        el('option', { value: 'husbandry', text: 'Gehege & Weiden' }),
        el('option', { value: 'decor', name: 'Zierde & Denkmäler' })
      ),
      el('div', { class: 'ew-workshop-section-title', style: 'margin-top:10px;', text: 'Beschreibung' }),
      el('textarea', {
        class: 'ew-workshop-textarea',
        placeholder: 'Beschreibung des Entwurfs...',
        value: doc.metadata.description || '',
        onchange: (e) => {
          doc.metadata.description = e.target.value;
          ws.pushHistoryState();
        },
      })
    );

    // Complexity & Bounds
    const compCount = doc.blueprint?.components?.length || 0;
    const compRatio = Math.min(1.0, compCount / 200);
    const statsSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: 'Statistik & Komplexität' }),
      el('div', { class: 'ew-workshop-stat-row' },
        el('span', { text: 'Bauteile:' }),
        el('strong', { text: `${compCount} / 200` })
      ),
      el('div', { class: 'ew-workshop-meter-bar' },
        el('div', { class: 'ew-workshop-meter-fill', style: `width: ${compRatio * 100}%;` })
      ),
      el('div', { class: 'ew-workshop-stat-row', style: 'margin-top:8px;' },
        el('span', { text: 'Grundradius:' }),
        el('strong', { text: `${(bounds.radius || 0).toFixed(2)}m` })
      ),
      el('div', { class: 'ew-workshop-stat-row' },
        el('span', { text: 'Bauhöhe:' }),
        el('strong', { text: `${(bounds.height || 0).toFixed(2)}m` })
      )
    );

    // Resource Costs
    const costsSection = el('div', { class: 'ew-workshop-section' },
      el('div', { class: 'ew-workshop-section-title', text: 'Geschätzte Baukosten' }),
      el('div', { class: 'ew-build-card-costs', style: 'margin-top:6px;' },
        el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_WOOD_SVG }), el('span', { text: `Holz: ${costs.wood || 0}` })),
        el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_STONE_SVG }), el('span', { text: `Stein: ${costs.stone || 0}` })),
        costs.iron ? el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_IRON_SVG }), el('span', { text: `Eisen: ${costs.iron}` })) : null,
        costs.gold ? el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_GOLD_SVG }), el('span', { text: `Gold: ${costs.gold}` })) : null
      )
    );

    this.inspectorBodyEl.append(head, metaSection, statsSection, costsSection);
  }

  _createAxisStepper(axis, val, onChange) {
    const step = 0.25;
    return el('div', { class: 'ew-workshop-stepper' },
      el('span', { class: 'ew-workshop-axis-label', text: axis }),
      el('button', {
        class: 'ew-workshop-step-btn',
        text: '◀',
        onclick: () => onChange(Math.round((val - step) * 100) / 100),
      }),
      el('span', { class: 'ew-workshop-axis-val', text: `${val >= 0 ? '+' : ''}${val.toFixed(2)}` }),
      el('button', {
        class: 'ew-workshop-step-btn',
        text: '▶',
        onclick: () => onChange(Math.round((val + step) * 100) / 100),
      })
    );
  }

  // ---------------------------------------------------------------------------
  // LARGE ANIMATED BAUMENÜ MODAL DRAWER (Schaukatalog zum Anschauen)
  // ---------------------------------------------------------------------------
  toggleCatalogModal() {
    if (this.isCatalogOpen) {
      this.closeCatalogModal();
    } else {
      this.openCatalogModal();
    }
  }

  openCatalogModal() {
    this.isCatalogOpen = true;
    this.catalogModalEl.classList.remove('ew-ws-slide-out');
    this.catalogModalOverlay.classList.remove('hidden');
    this._renderCatalogModalContent();
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_open');
  }

  closeCatalogModal() {
    if (!this.isCatalogOpen) return;
    this.isCatalogOpen = false;
    this.catalogModalEl.classList.add('ew-ws-slide-out');
    if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_close');
    setTimeout(() => {
      if (!this.isCatalogOpen) {
        this.catalogModalOverlay.classList.add('hidden');
        this.catalogModalEl.classList.remove('ew-ws-slide-out');
      }
    }, 220);
  }

  _renderCatalogModalContent() {
    clear(this.catalogModalEl);

    let parts = PART_REGISTRY;
    if (this.selectedCat !== 'all') {
      parts = parts.filter((p) => p.category === this.selectedCat);
    }
    if (this.selectedStyleFilter && this.selectedStyleFilter !== 'all') {
      parts = parts.filter((p) => p.style === this.selectedStyleFilter);
    }
    if (this.searchQuery) {
      parts = parts.filter((p) =>
        p.name.toLowerCase().includes(this.searchQuery) ||
        p.id.toLowerCase().includes(this.searchQuery) ||
        (p.unlock?.label && p.unlock.label.toLowerCase().includes(this.searchQuery))
      );
    }

    // 1. Header
    const head = el('div', { class: 'ew-ws-catalog-head' },
      el('div', { class: 'ew-ws-catalog-head-left' },
        el('div', { class: 'ew-ws-catalog-icon', html: BLUEPRINT_SVGS.cat_workshop || BLUEPRINT_SVGS.hammer }),
        el('div', { class: 'ew-ws-catalog-head-text' },
          el('h2', { class: 'ew-ws-catalog-title', text: 'Großer Bauteilkatalog & Handwerks-Archiv' }),
          el('p', { class: 'ew-ws-catalog-subtitle', text: `${parts.length} originale 3D-Bauteile · Ziehe Elemente in deine Aktionsleiste oder platziere sie direkt in der Welt` })
        )
      ),
      el('div', { class: 'ew-ws-catalog-head-search' },
        el('input', {
          class: 'ew-ws-catalog-search-input',
          type: 'text',
          placeholder: 'Bauteil oder Material suchen... [z.B. Mauer, Tor, Dach, Schmiede]',
          value: this.searchQuery,
          oninput: (e) => {
            this.searchQuery = e.target.value.toLowerCase().trim();
            this._renderCatalogModalContent();
          },
        }),
        this.searchQuery ? el('button', {
          class: 'ew-ws-search-clear',
          title: 'Suche löschen',
          onclick: () => {
            this.searchQuery = '';
            this._renderCatalogModalContent();
          },
        }, el('span', { text: '×' })) : null
      ),
      el('button', {
        class: 'ew-ws-catalog-close-btn',
        title: 'Baumenü schließen (ESC oder B)',
        onclick: () => this.closeCatalogModal(),
      }, el('span', { text: '✕ Schließen [ESC / B]' }))
    );

    // 2. Category Tabs Bar
    const tabsBar = el('div', { class: 'ew-ws-catalog-tabs-bar' });
    const isEditorUser = authManager.isEditor();
    const visibleTabs = [...CATEGORY_TABS];
    if (isEditorUser) {
      visibleTabs.push({ id: 'official', name: '🏛️ Offizielle Bauwerke & Vorlagen', isOfficialTab: true });
    }
    for (const cat of visibleTabs) {
      const count = cat.id === 'official'
        ? buildingLibrary.getOfficialBlueprints().length
        : (cat.id === 'all'
          ? PART_REGISTRY.length
          : PART_REGISTRY.filter((p) => p.category === cat.id).length);
      const active = this.selectedCat === cat.id;
      tabsBar.appendChild(
        el('button', {
          class: `ew-ws-cat-tab-btn ${active ? 'active' : ''} ${cat.isOfficialTab ? 'ew-ws-tab-official' : ''}`,
          onclick: () => {
            this.selectedCat = cat.id;
            this._renderCatalogModalContent();
          },
        },
          el('span', { class: 'ew-ws-tab-name', text: cat.name }),
          el('span', { class: 'ew-ws-tab-count', text: String(count) })
        )
      );
    }

    // 2b. Style Filter Bar (Fachwerk, Stein-Putz, Bruchstein, Tonziegel, Holzdach)
    const styleBar = el('div', { class: 'ew-ws-style-filter-bar' },
      el('span', { class: 'ew-ws-style-filter-label', text: 'Modell-Basis:' }),
      el('button', {
        class: `ew-ws-style-filter-btn ${this.selectedStyleFilter === 'all' ? 'active' : ''}`,
        text: 'Alle Vorlagen',
        onclick: () => {
          this.selectedStyleFilter = 'all';
          this._renderCatalogModalContent();
        }
      }),
      el('button', {
        class: `ew-ws-style-filter-btn ${this.selectedStyleFilter === 'fachwerk' ? 'active' : ''}`,
        text: 'Fachwerk & Putz',
        onclick: () => {
          this.selectedStyleFilter = 'fachwerk';
          this._renderCatalogModalContent();
        }
      }),
      el('button', {
        class: `ew-ws-style-filter-btn ${this.selectedStyleFilter === 'stein_putz' ? 'active' : ''}`,
        text: 'Putz & Quaderstein',
        onclick: () => {
          this.selectedStyleFilter = 'stein_putz';
          this._renderCatalogModalContent();
        }
      }),
      el('button', {
        class: `ew-ws-style-filter-btn ${this.selectedStyleFilter === 'bruchstein' ? 'active' : ''}`,
        text: 'Bruchstein & Mauerwerk',
        onclick: () => {
          this.selectedStyleFilter = 'bruchstein';
          this._renderCatalogModalContent();
        }
      }),
      el('button', {
        class: `ew-ws-style-filter-btn ${this.selectedStyleFilter === 'ziegel' ? 'active' : ''}`,
        text: 'Tonziegel-Dach',
        onclick: () => {
          this.selectedStyleFilter = 'ziegel';
          this._renderCatalogModalContent();
        }
      }),
      el('button', {
        class: `ew-ws-style-filter-btn ${this.selectedStyleFilter === 'holz' ? 'active' : ''}`,
        text: 'Holzschindel-Dach',
        onclick: () => {
          this.selectedStyleFilter = 'holz';
          this._renderCatalogModalContent();
        }
      })
    );

    // 3. Grid Container (Scrollable Catalog Cards)
    const gridContainer = el('div', { class: 'ew-ws-catalog-grid-scroll' });
    const gridEl = el('div', { class: 'ew-ws-catalog-cards-grid' });

    if (this.selectedCat === 'official') {
      const offBps = buildingLibrary.getOfficialBlueprints();
      const filtered = this.searchQuery
        ? offBps.filter((b) =>
            b.metadata.name.toLowerCase().includes(this.searchQuery) ||
            (b.metadata.description && b.metadata.description.toLowerCase().includes(this.searchQuery))
          )
        : offBps;

      if (filtered.length === 0) {
        gridEl.appendChild(
          el('div', { class: 'ew-ws-catalog-no-results' },
            el('div', { class: 'ew-ws-empty-title', text: 'Keine passenden offiziellen Bauwerke gefunden' }),
            el('div', { class: 'ew-ws-empty-sub', text: 'Für den aktuellen Suchbegriff existieren keine offiziellen Vorlagen.' })
          )
        );
      } else {
        for (const bp of filtered) {
          const compCount = bp.blueprint?.components?.length || 0;
          const card = el('div', {
            class: 'ew-ws-cat-card ew-ws-official-card',
            style: 'padding: 16px; border: 1px solid rgba(245, 205, 112, 0.4); background: linear-gradient(180deg, rgba(34, 26, 16, 0.9) 0%, rgba(18, 16, 12, 0.95) 100%); border-radius: 8px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px; min-height: 180px;',
          },
            el('div', { style: 'display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;' },
              el('div', { style: 'font-weight: bold; color: #ffe49e; font-size: 14.5px;' }, bp.metadata.name),
              el('span', {
                class: 'ew-admin-badge',
                style: 'background: rgba(245, 205, 112, 0.25); color: #ffe49e; border: 1px solid #f5cd70; font-size: 10.5px; padding: 2px 7px; border-radius: 4px; font-weight: bold; white-space: nowrap;',
                text: '★ Offiziell'
              })
            ),
            el('div', { style: 'font-size: 12.5px; color: var(--ew-text-secondary, #c7c1b5); line-height: 1.45;' },
              bp.metadata.description || 'Offizielles Vorzeige- und Spielbauwerk.'
            ),
            el('div', { style: 'display: flex; gap: 8px; font-size: 11px; color: var(--ew-text-muted, #8a8477);' },
              el('span', { text: `Kategorie: ${bp.metadata.category || 'Citadel'}` }),
              el('span', { text: '·' }),
              el('span', { text: `${compCount} Bauteile` })
            ),
            el('div', { style: 'display: flex; gap: 8px; margin-top: auto;' },
              el('button', {
                class: 'ew-workshop-btn ew-ws-btn-primary',
                style: 'flex: 1; padding: 7px 12px; font-size: 12px; background: linear-gradient(180deg, #d4a34b, #946927); color: #fff; border: 1px solid #f5cd70; border-radius: 4px; cursor: pointer; font-weight: bold;',
                text: '✏️ Im Designer bearbeiten',
                onclick: (e) => {
                  e.stopPropagation();
                  this.closeCatalogModal();
                  buildingWorkshop.openWorkshop(bp);
                  if (typeof G !== 'undefined' && G.ui?.toast) {
                    G.ui.toast(`Offizielles Bauwerk „${bp.metadata.name}“ geladen!`, 3.0);
                  }
                }
              }),
              el('button', {
                class: 'ew-workshop-btn ew-ws-btn-secondary',
                style: 'padding: 7px 12px; font-size: 12px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 4px; cursor: pointer; color: #ddd;',
                text: '📋 Einfügen',
                title: 'Bauteile in aktuellen Entwurf einfügen',
                onclick: (e) => {
                  e.stopPropagation();
                  if (bp.blueprint?.components) {
                    buildingWorkshop.pushHistoryState();
                    for (const comp of bp.blueprint.components) {
                      buildingWorkshop.addComponent({
                        assetId: comp.assetId,
                        position: { ...comp.position },
                        rotation: { ...comp.rotation },
                        scale: { ...comp.scale },
                        tint: comp.tint,
                      });
                    }
                    this.closeCatalogModal();
                    if (typeof G !== 'undefined' && G.ui?.toast) {
                      G.ui.toast(`Bauteile aus „${bp.metadata.name}“ eingefügt!`, 2.5);
                    }
                  }
                }
              })
            )
          );
          gridEl.appendChild(card);
        }
      }
    } else if (parts.length === 0) {
      gridEl.appendChild(
        el('div', { class: 'ew-ws-catalog-no-results' },
          el('div', { class: 'ew-ws-empty-title', text: 'Keine passenden Bauteile gefunden' }),
          el('div', { class: 'ew-ws-empty-sub', text: `Es gibt keine Bauteile für die aktuelle Filterauswahl.` }),
          el('button', {
            class: 'ew-workshop-btn',
            text: 'Filter zurücksetzen',
            onclick: () => {
              this.searchQuery = '';
              this.selectedCat = 'all';
              this.selectedStyleFilter = 'all';
              this._renderCatalogModalContent();
            },
          })
        )
      );
    } else {
      for (const part of parts) {
        const card = el('div', {
          class: 'ew-ws-cat-card',
          title: `${part.name}\nZiehe dieses Bauteil in die Aktionsleiste unten oder platziere es direkt in der 3D-Bühne.`,
        });

        card.draggable = true;
        card.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', part.id);
          e.dataTransfer.effectAllowed = 'copy';
          buildingWorkshop.startDragPreview(part.id);
        });
        card.addEventListener('dragend', () => {
          buildingWorkshop.endDragPreview();
        });

        // Vector Visual Showcase Window
        const showcase = el('div', { class: 'ew-ws-card-showcase' });
        const catBadge = el('span', { class: 'ew-ws-card-cat-badge', text: getCategoryLabel(part.category) });
        const dimBadge = el('span', { class: 'ew-ws-card-dim-badge', text: `${part.footprint || 2.0}m` });
        const styleBadge = part.style ? el('span', { class: 'ew-ws-card-style-badge', text: getStyleLabel(part.style) }) : null;

        const visualIllustration = el('div', {
          class: 'ew-ws-card-illustration',
          'data-part-id': part.id,
          html: getPartSvgIllustration(part),
        });

        const imgEl = el('img', {
          class: 'ew-ws-card-thumb-img hidden',
          'data-part-id': part.id,
          alt: part.name,
          loading: 'lazy',
        });

        const cached = thumbnailService.getThumbnail(part.id);
        if (cached) {
          imgEl.src = cached;
          imgEl.classList.remove('hidden');
          visualIllustration.classList.add('hidden');
        } else {
          thumbnailService.onThumbnailReady(part.id, (url) => {
            imgEl.src = url;
            imgEl.classList.remove('hidden');
            visualIllustration.classList.add('hidden');
          });
          thumbnailService.prioritizePart(part.id);
        }

        showcase.append(catBadge, dimBadge, ...(styleBadge ? [styleBadge] : []), visualIllustration, imgEl);

        // Info Block
        const info = el('div', { class: 'ew-ws-card-info' },
          el('div', { class: 'ew-ws-card-name', text: part.name }),
          el('div', { class: 'ew-ws-card-costs' },
            part.cost?.wood ? el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_WOOD_SVG }), el('span', { text: String(part.cost.wood) })) : null,
            part.cost?.stone ? el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_STONE_SVG }), el('span', { text: String(part.cost.stone) })) : null,
            part.cost?.iron ? el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_IRON_SVG }), el('span', { text: String(part.cost.iron) })) : null,
            part.cost?.gold ? el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_GOLD_SVG }), el('span', { text: String(part.cost.gold) })) : null
          ),
          el('div', {
            class: `ew-ws-card-unlock ${part.unlock?.type === 'free' ? 'free' : 'locked'}`,
            text: part.unlock?.label || (part.unlock?.type === 'free' ? 'Frei verfügbar' : 'Freischaltbar'),
          })
        );

        // Card Action Buttons
        const actions = el('div', { class: 'ew-ws-card-actions' },
          el('button', {
            class: 'ew-ws-card-btn primary',
            title: 'Dieses Bauteil sofort am Mauszeiger in der Welt platzieren',
            onclick: (e) => {
              e.stopPropagation();
              buildingWorkshop.startPlacementMode(part.id);
              this.closeCatalogModal();
            },
          }, el('span', { text: 'Platzieren' })),
          el('button', {
            class: 'ew-ws-card-btn secondary',
            title: 'In aktuelle Aktionsleiste ablegen (nächster freier Slot)',
            onclick: (e) => {
              e.stopPropagation();
              const targetSlot = buildingWorkshop.addPartToNextEmptyActionbarSlot(part.id);
              if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
              if (typeof G !== 'undefined' && G.ui?.toast) {
                const barName = buildingWorkshop.activeBarIndex === 0 ? 'Leiste I' : 'Leiste II';
                const numLabel = targetSlot === 9 ? '0' : String(targetSlot + 1);
                G.ui.toast(`„${part.name}“ in ${barName} (Taste ${numLabel}) abgelegt!`, 2.0);
              }
              this._renderCatalogDockedActionbar();
            },
          }, el('span', { text: '+ In Leiste' }))
        );

        card.append(showcase, info, actions);
        gridEl.appendChild(card);
      }
    }

    gridContainer.appendChild(gridEl);

    // 4. Docked Actionbar in Catalog Footer
    this.catalogDockedActionbarEl = el('div', { class: 'ew-ws-actionbar-container in-catalog-dock' });
    const footer = el('div', { class: 'ew-ws-catalog-footer' },
      el('div', { class: 'ew-ws-catalog-footer-hint', text: 'Aktionsleisten-Bestückung (Ziehe Bauteile in Slots oder klicke „+ In Leiste“ · Leiste I / II mit Alt umschalten · Rechtsklick: Slot leeren):' }),
      this.catalogDockedActionbarEl
    );
    this._renderCatalogDockedActionbar();

    this.catalogModalEl.append(head, tabsBar, styleBar, gridContainer, footer);
  }

  // ---------------------------------------------------------------------------
  // DOCKED ACTIONBAR INSIDE CATALOG MODAL
  // ---------------------------------------------------------------------------
  _renderCatalogDockedActionbar() {
    if (!this.catalogDockedActionbarEl) return;
    clear(this.catalogDockedActionbarEl);
    this._buildActionbarContents(this.catalogDockedActionbarEl, true);
  }

  // ---------------------------------------------------------------------------
  // MAIN ACTIONBAR IN 3D VIEWPORT
  // ---------------------------------------------------------------------------
  _renderActionbar() {
    if (!this.actionbarEl) return;
    clear(this.actionbarEl);
    this._buildActionbarContents(this.actionbarEl, false);
  }

  _buildActionbarContents(containerEl, isInsideCatalog = false) {
    const ws = buildingWorkshop;
    const barIdx = ws.activeBarIndex;
    const key = barIdx === 0 ? 'bar1' : 'bar2';
    const slots = ws.actionbars[key] || [];

    if (!isInsideCatalog) {
      if (this.actionbarVertical) {
        containerEl.classList.add('vertical');
      } else {
        containerEl.classList.remove('vertical');
      }
    }

    const dragGrip = !isInsideCatalog ? el('div', {
      class: 'ew-ws-actionbar-grip',
      html: UI_ICONS.grip,
    }) : null;
    if (dragGrip) {
      attachTooltip(dragGrip, {
        title: 'Aktionsleiste verschieben',
        desc: 'Ziehe diesen Griff, um die Aktionsleiste frei auf dem Bildschirm anzuordnen.',
      });
    }

    const toggleBtn = el('button', {
      class: 'ew-ws-actionbar-toggle',
      onclick: () => {
        ws.toggleActionbar();
        if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
      },
    },
      el('span', { class: 'ew-ws-deck-tag', text: 'Alt' }),
      el('span', { class: 'ew-ws-deck-name', text: barIdx === 0 ? 'Leiste I' : 'Leiste II' })
    );
    attachTooltip(toggleBtn, {
      title: 'Aktionsleiste I / II wechseln',
      shortcut: 'Alt',
      desc: 'Schaltet zwischen den zwei 10er-Schnellbauleisten um.',
    });

    const orientBtn = !isInsideCatalog ? el('button', {
      class: 'ew-ws-actionbar-orient-btn ew-icon-btn',
      onclick: () => {
        this.actionbarVertical = !this.actionbarVertical;
        try {
          localStorage.setItem('ws_actionbar_vert', this.actionbarVertical ? 'true' : 'false');
        } catch {}
        this._renderActionbar();
        if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
      },
    }, el('span', { html: this.actionbarVertical ? UI_ICONS.orientation_h : UI_ICONS.orientation_v })) : null;
    if (orientBtn) {
      attachTooltip(orientBtn, {
        title: this.actionbarVertical ? 'Horizontale Leiste' : 'Vertikale Leiste',
        desc: this.actionbarVertical ? 'Schaltet die Aktionsleiste auf horizontale Ausrichtung um.' : 'Schaltet die Aktionsleiste auf schlanke vertikale Randleiste um.',
      });
    }

    const slotsRow = el('div', { class: 'ew-ws-actionbar-slots' });

    for (let i = 0; i < 10; i++) {
      const assetId = slots[i];
      const part = assetId ? PART_REGISTRY.find((p) => p.id === assetId) : null;
      const numLabel = i === 9 ? '0' : String(i + 1);
      const isPlacing = ws.placementAssetId && ws.placementAssetId === assetId;

      const slot = el('div', {
        class: `ew-ws-actionbar-slot ${part ? 'filled' : 'empty'} ${isPlacing ? 'active-placing' : ''}`,
        onclick: () => {
          if (part) {
            if (isInsideCatalog) {
              this.closeCatalogModal();
            }
            ws.triggerActionbarSlot(i);
          }
        },
        oncontextmenu: (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (part) {
            ws.clearActionbarSlot(barIdx, i);
            this.hideIngameTooltip();
            if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
          }
        },
      });

      // Rich in-game tooltip instead of native title
      slot.addEventListener('pointerenter', (e) => {
        if (part) this.showIngameTooltip(e, part, numLabel);
        else this.showEmptySlotTooltip(e, numLabel);
      });
      slot.addEventListener('pointermove', (e) => this.updateIngameTooltipPos(e));
      slot.addEventListener('pointerleave', () => this.hideIngameTooltip());

      // HTML5 Drag and Drop into slot
      slot.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        slot.classList.add('drag-over');
      });
      slot.addEventListener('dragleave', () => {
        slot.classList.remove('drag-over');
      });
      slot.addEventListener('drop', (e) => {
        e.preventDefault();
        slot.classList.remove('drag-over');
        const droppedAssetId = e.dataTransfer.getData('text/plain');
        if (droppedAssetId) {
          ws.setActionbarSlot(barIdx, i, droppedAssetId);
          if (typeof G !== 'undefined' && G.audio) G.audio.play('ui_click');
        }
      });

      const numBadge = el('span', { class: 'ew-ws-slot-num', text: numLabel });
      if (part) {
        const iconContainer = el('div', { class: 'ew-ws-slot-icon' });
        const svgEl = el('div', {
          class: 'ew-ws-slot-svg',
          'data-part-id': part.id,
          html: getPartSvgIllustration(part),
        });
        const imgEl = el('img', {
          class: 'ew-ws-slot-thumb hidden',
          'data-part-id': part.id,
          alt: part.name,
        });

        const cached = thumbnailService.getThumbnail(part.id);
        if (cached) {
          imgEl.src = cached;
          imgEl.classList.remove('hidden');
          svgEl.classList.add('hidden');
        } else {
          thumbnailService.onThumbnailReady(part.id, (url) => {
            imgEl.src = url;
            imgEl.classList.remove('hidden');
            svgEl.classList.add('hidden');
          });
          thumbnailService.prioritizePart(part.id);
        }

        iconContainer.append(svgEl, imgEl);
        slot.append(numBadge, iconContainer);
      } else {
        const plusEl = el('span', { class: 'ew-ws-slot-plus', text: '+' });
        slot.append(numBadge, plusEl);
      }

      slotsRow.appendChild(slot);
    }

    containerEl.append(...(dragGrip ? [dragGrip] : []), toggleBtn, ...(orientBtn ? [orientBtn] : []), slotsRow);
    if (!isInsideCatalog && dragGrip) {
      makePanelDraggable(containerEl, dragGrip, 'ws_actionbar', { collapsible: false });
    }
  }

  // ---------------------------------------------------------------------------
  // ROYAL BLUEPRINT SAVE NOTIFICATION
  // ---------------------------------------------------------------------------
  showRoyalSaveNotice(blueprint) {
    if (!this.centerViewport) return;
    const oldBanner = this.centerViewport.querySelector('.ew-ws-royal-save-banner');
    if (oldBanner) oldBanner.remove();

    const doc = blueprint || buildingWorkshop.currentBlueprint;
    const name = doc?.metadata?.name || 'Königlicher Bauplan';
    const comps = doc?.blueprint?.components || [];
    const floors = doc?.blueprint?.floors || [];
    const bounds = doc?.blueprint?.bounds || {};
    const radius = doc?.blueprint?.plotRadius || Math.round(bounds.radius || 12);
    const height = (bounds.height || 3.0).toFixed(1);

    const banner = el('div', { class: 'ew-ws-royal-save-banner' },
      el('div', { class: 'ew-ws-royal-seal', html: CROWN_MEDALLION_SVG }),
      el('div', { class: 'ew-ws-royal-pre', text: 'KÖNIGLICHE ARCHIVIERUNG' }),
      el('div', { class: 'ew-ws-royal-title', text: 'Bauplan Gespeichert!' }),
      el('div', { class: 'ew-ws-royal-name', text: `„${name}“` }),
      el('div', { class: 'ew-ws-royal-divider' }),
      el('div', { class: 'ew-ws-royal-stats' },
        el('span', { class: 'ew-ws-royal-stat', text: `✦ ${comps.length} Bauteile` }),
        el('span', { class: 'ew-ws-royal-stat', text: `✦ ${floors.length} Etagen (${height}m)` }),
        el('span', { class: 'ew-ws-royal-stat', text: `✦ ${radius}m Bauplatz-Radius` })
      ),
      el('div', { class: 'ew-ws-royal-sub', text: 'Erfolgreich für den Dorf-Baumodus in deiner Bibliothek hinterlegt' })
    );

    this.centerViewport.appendChild(banner);

    setTimeout(() => {
      if (banner && banner.parentElement) {
        banner.remove();
      }
    }, 2850);
  }

  // ---------------------------------------------------------------------------
  // IN-GAME RICH HOVER TOOLTIP
  // ---------------------------------------------------------------------------
  showIngameTooltip(e, part, slotLabel = '') {
    if (!this.tooltipEl) {
      this.tooltipEl = el('div', { class: 'ew-ws-ingame-tooltip' });
      document.body.appendChild(this.tooltipEl);
    }
    clear(this.tooltipEl);

    const titleEl = el('div', { class: 'ew-ws-tt-title', text: part.name });
    const metaEl = el('div', { class: 'ew-ws-tt-meta' },
      el('span', { class: 'ew-ws-tt-badge', text: getCategoryLabel(part.category) }),
      el('span', { text: `${part.footprint || 2.0}m` }),
      part.style ? el('span', { class: 'ew-ws-tt-badge', text: getStyleLabel(part.style) }) : null
    );

    const costChips = [];
    if (part.cost?.wood) costChips.push(el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_WOOD_SVG }), el('span', { text: String(part.cost.wood) })));
    if (part.cost?.stone) costChips.push(el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_STONE_SVG }), el('span', { text: String(part.cost.stone) })));
    if (part.cost?.iron) costChips.push(el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_IRON_SVG }), el('span', { text: String(part.cost.iron) })));
    if (part.cost?.gold) costChips.push(el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_GOLD_SVG }), el('span', { text: String(part.cost.gold) })));
    if (part.cost?.food) costChips.push(el('span', { class: 'ew-ws-cost-chip' }, el('span', { html: RES_FOOD_SVG }), el('span', { text: String(part.cost.food) })));

    const costsEl = costChips.length > 0 ? el('div', { class: 'ew-ws-tt-costs' }, ...costChips) : null;

    const hintEl = el('div', {
      class: 'ew-ws-tt-hint',
      text: slotLabel ? `Taste [${slotLabel}] / Klick: Platzieren · Rechtsklick: Slot leeren` : 'Linksklick: Platzieren'
    });

    this.tooltipEl.append(titleEl, metaEl, ...(costsEl ? [costsEl] : []), hintEl);
    this.tooltipEl.classList.add('visible');
    this.updateIngameTooltipPos(e);
  }

  showEmptySlotTooltip(e, slotLabel) {
    if (!this.tooltipEl) {
      this.tooltipEl = el('div', { class: 'ew-ws-ingame-tooltip' });
      document.body.appendChild(this.tooltipEl);
    }
    clear(this.tooltipEl);
    this.tooltipEl.append(
      el('div', { class: 'ew-ws-tt-title', text: `Slot ${slotLabel} (Frei)` }),
      el('div', { class: 'ew-ws-tt-hint', text: 'Ziehe ein Bauteil aus dem Katalog hierher oder klicke im Katalog auf „+ In Leiste“' })
    );
    this.tooltipEl.classList.add('visible');
    this.updateIngameTooltipPos(e);
  }

  updateIngameTooltipPos(e) {
    if (!this.tooltipEl) return;
    const pad = 12;
    let x = e.clientX + pad;
    let y = e.clientY - (this.tooltipEl.offsetHeight || 90) - pad;
    if (y < 10) y = e.clientY + pad + 10;
    if (x + 290 > window.innerWidth) x = e.clientX - 290 - pad;
    this.tooltipEl.style.left = `${Math.max(10, Math.round(x))}px`;
    this.tooltipEl.style.top = `${Math.max(10, Math.round(y))}px`;
  }

  hideIngameTooltip() {
    if (this.tooltipEl) {
      this.tooltipEl.classList.remove('visible');
    }
  }

  // ---------------------------------------------------------------------------
  // LIBRARY MODAL (Übersichtliche Bauplan-Bibliothek)
  // ---------------------------------------------------------------------------
  openLibraryModal() {
    const ws = buildingWorkshop;
    const modalBackdrop = el('div', { class: 'ew-workshop-modal-backdrop' });
    const modal = el('div', { class: 'ew-workshop-modal ew-ws-library-modal' });

    let filterQuery = '';

    const renderModalContent = () => {
      clear(modal);
      const allBps = buildingLibrary.getAll();
      const userBps = buildingLibrary.getUserBlueprints();

      // Header
      const head = el('div', { class: 'ew-ws-lib-modal-header' },
        el('div', { class: 'ew-ws-lib-title-group' },
          el('div', { class: 'ew-workshop-modal-title', text: 'Meine Bauplan-Bibliothek' }),
          el('div', { class: 'ew-workshop-modal-desc', text: `${userBps.length} eigene Entwürfe gespeichert (${allBps.length} inklusive Vorlagen). Wähle einen Entwurf zum Öffnen oder Bearbeiten.` })
        ),
        el('button', {
          class: 'ew-ws-modal-close-btn',
          title: 'Schließen (ESC)',
          onclick: () => document.body.removeChild(modalBackdrop),
        }, el('span', { text: '×' }))
      );

      // Search & Action Row
      const searchInput = el('input', {
        class: 'ew-workshop-search-input',
        type: 'text',
        placeholder: 'Bauplan in Bibliothek suchen...',
        value: filterQuery,
        oninput: (e) => {
          filterQuery = e.target.value.toLowerCase().trim();
          renderCards();
        },
      });

      const newBlueprintBtn = el('button', {
        class: 'ew-workshop-btn primary',
        title: 'Neuen leeren Bauplan anlegen',
        onclick: () => {
          ws.createNewBlueprint();
          document.body.removeChild(modalBackdrop);
        },
      }, el('span', { text: '+ Neuer Entwurf' }));

      const importCodeBtn = el('button', {
        class: 'ew-workshop-btn',
        title: 'Bauplan-Code (EWB1) importieren',
        onclick: () => {
          document.body.removeChild(modalBackdrop);
          this._openImportModal();
        },
      }, el('span', { text: 'Code importieren' }));

      const controlsRow = el('div', { class: 'ew-ws-lib-controls-row' },
        searchInput,
        el('div', { class: 'ew-ws-lib-actions-group' }, newBlueprintBtn, importCodeBtn)
      );

      const cardsContainer = el('div', { class: 'ew-ws-library-list' });

      const renderCards = () => {
        clear(cardsContainer);
        let list = allBps;
        if (filterQuery) {
          list = list.filter((b) =>
            b.metadata?.name?.toLowerCase().includes(filterQuery) ||
            b.metadata?.category?.toLowerCase().includes(filterQuery) ||
            b.id?.toLowerCase().includes(filterQuery)
          );
        }

        // Sort: user designs first (most recent on top), then starters
        list = [...list].sort((a, b) => {
          const aUser = !a.id.startsWith('starter_');
          const bUser = !b.id.startsWith('starter_');
          if (aUser !== bUser) return aUser ? -1 : 1;
          return (b.metadata?.updatedAt || 0) - (a.metadata?.updatedAt || 0);
        });

        if (list.length === 0) {
          cardsContainer.appendChild(
            el('div', { class: 'ew-workshop-empty', text: filterQuery ? 'Keine Baupläne gefunden.' : 'Noch keine Baupläne gespeichert.' })
          );
          return;
        }

        for (const bp of list) {
          const isOfficial = buildingLibrary.isOfficial(bp);
          const isStarter = bp.id.startsWith('starter_');
          const isCurrent = ws.currentBlueprint && ws.currentBlueprint.id === bp.id;
          const stats = bp.blueprint?.stats || {};
          const bounds = bp.blueprint?.bounds || {};
          const cost = stats.estimatedCost || {};
          const compCount = stats.componentCount || bp.blueprint?.components?.length || 0;

          const dateStr = bp.metadata?.updatedAt
            ? new Date(bp.metadata.updatedAt).toLocaleDateString('de-DE', { hour: '2-digit', minute: '2-digit' })
            : 'Standard';

          const card = el('div', { class: `ew-ws-library-card ${isCurrent ? 'current-active' : ''} ${isOfficial ? 'official' : (isStarter ? 'starter' : 'user-blueprint')}` },
            el('div', { class: 'ew-ws-card-left' },
              el('div', { class: 'ew-ws-card-icon', html: BLUEPRINT_SVGS.cat_workshop || BLUEPRINT_SVGS.cat_housing }),
              el('div', { class: 'ew-ws-card-main' },
                el('div', { class: 'ew-ws-card-title-row' },
                  el('span', { class: 'ew-ws-card-title', text: bp.metadata?.name || 'Unbenannter Bauplan' }),
                  isCurrent ? el('span', { class: 'ew-ws-badge active', text: 'Gerade im Studio' }) : null,
                  isOfficial
                    ? el('span', { class: 'ew-ws-badge official', style: 'background: rgba(245, 205, 112, 0.25); color: #ffe49e; border: 1px solid #f5cd70; font-weight: bold;', text: '★ Offiziell' })
                    : (isStarter ? el('span', { class: 'ew-ws-badge starter', text: 'Vorlage' }) : el('span', { class: 'ew-ws-badge user', text: 'Eigener Entwurf' }))
                ),
                el('div', { class: 'ew-ws-card-sub' },
                  el('span', { text: `${compCount} Bauteile` }),
                  el('span', { text: '·' }),
                  el('span', { text: `Radius: ${(bounds.radius || 1.5).toFixed(1)}m` }),
                  el('span', { text: '·' }),
                  el('span', { text: `Höhe: ${(bounds.height || 1.0).toFixed(1)}m` }),
                  el('span', { text: '·' }),
                  el('span', { text: `Zuletzt: ${dateStr}` })
                ),
                el('div', { class: 'ew-build-card-costs' },
                  el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_WOOD_SVG }), el('span', { text: String(cost.wood || 0) })),
                  el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_STONE_SVG }), el('span', { text: String(cost.stone || 0) })),
                  cost.iron ? el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_IRON_SVG }), el('span', { text: String(cost.iron) })) : null,
                  cost.gold ? el('span', { class: 'ew-build-cost-chip' }, el('span', { html: RES_GOLD_SVG }), el('span', { text: String(cost.gold) })) : null
                )
              )
            ),
            el('div', { class: 'ew-ws-card-actions' },
              el('button', {
                class: 'ew-workshop-btn primary',
                title: 'Diesen Bauplan im 3D-Studio öffnen',
                onclick: () => {
                  ws.openWorkshop(bp);
                  if (typeof G !== 'undefined' && G.ui?.toast) {
                    G.ui.toast(`Bauplan „${bp.metadata.name}“ geladen!`, 2.5);
                  }
                  document.body.removeChild(modalBackdrop);
                },
              }, el('span', { text: isCurrent ? 'Im Studio aktiv' : 'Laden & Bearbeiten' })),
              el('button', {
                class: 'ew-workshop-btn',
                title: 'Bauplan duplizieren',
                onclick: () => {
                  const copy = buildingLibrary.duplicateBlueprint(bp.id);
                  if (copy) {
                    if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast(`Duplikat erstellt: „${copy.metadata.name}“`, 2.5);
                    renderModalContent();
                  }
                },
              }, el('span', { text: 'Duplizieren' })),
              el('button', {
                class: 'ew-workshop-btn',
                title: 'Bauplan-Code exportieren',
                onclick: () => {
                  const code = buildingLibrary.exportShareCode(bp.id);
                  if (code && navigator.clipboard) {
                    navigator.clipboard.writeText(code);
                    if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Code in die Zwischenablage kopiert!', 2.5);
                  }
                },
              }, el('span', { text: 'Teilen' })),
              !isStarter ? el('button', {
                class: 'ew-workshop-btn delete-btn',
                title: 'Diesen Entwurf unwiderruflich löschen',
                onclick: () => {
                  if (confirm(`Bauplan „${bp.metadata.name}“ wirklich löschen?`)) {
                    buildingLibrary.deleteBlueprint(bp.id);
                    if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Bauplan gelöscht.', 2.5);
                    renderModalContent();
                  }
                },
              }, el('span', { text: 'Löschen' })) : null
            )
          );

          cardsContainer.appendChild(card);
        }
      };

      renderCards();
      modal.append(head, controlsRow, cardsContainer);
    };

    renderModalContent();
    modalBackdrop.appendChild(modal);
    document.body.appendChild(modalBackdrop);
  }

  // ---------------------------------------------------------------------------
  // SHARE & IMPORT MODALS
  // ---------------------------------------------------------------------------
  _openShareModal() {
    const ws = buildingWorkshop;
    if (!ws.currentBlueprint) return;

    const shareCode = buildingLibrary.exportShareCode(ws.currentBlueprint.id);
    if (!shareCode) {
      if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Export fehlgeschlagen: Bitte Entwurf erst speichern.', 3.0);
      return;
    }

    const modal = el('div', { class: 'ew-workshop-modal-backdrop' },
      el('div', { class: 'ew-workshop-modal' },
        el('div', { class: 'ew-workshop-modal-title', text: 'Bauplan teilen' }),
        el('div', { class: 'ew-workshop-modal-desc', text: 'Kopiere diesen Code, um deinen Entwurf an andere Baumeister weiterzugeben:' }),
        el('textarea', { class: 'ew-workshop-code-box', readonly: true, value: shareCode }),
        el('div', { class: 'ew-workshop-modal-actions' },
          el('button', {
            class: 'ew-workshop-btn primary',
            onclick: () => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText(shareCode);
                if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast('Code in die Zwischenablage kopiert!', 2.5);
              }
              document.body.removeChild(modal);
            },
          }, el('span', { text: 'In Zwischenablage kopieren' })),
          el('button', {
            class: 'ew-workshop-btn secondary',
            onclick: () => document.body.removeChild(modal),
          }, el('span', { text: 'Schließen' }))
        )
      )
    );
    document.body.appendChild(modal);
  }

  _openImportModal() {
    const ws = buildingWorkshop;
    const modal = el('div', { class: 'ew-workshop-modal-backdrop' },
      el('div', { class: 'ew-workshop-modal' },
        el('div', { class: 'ew-workshop-modal-title', text: 'Bauplan importieren' }),
        el('div', { class: 'ew-workshop-modal-desc', text: 'Füge einen EWB1-Bauplan-Code ein:' }),
        el('textarea', { class: 'ew-workshop-code-box', id: 'ew-import-input', placeholder: 'EWB1:...' }),
        el('div', { class: 'ew-workshop-modal-actions' },
          el('button', {
            class: 'ew-workshop-btn primary',
            onclick: () => {
              const input = document.getElementById('ew-import-input');
              const code = input?.value?.trim();
              if (!code) return;
              const res = buildingLibrary.importFromShareCode(code);
              if (res.success && res.blueprint) {
                ws.openWorkshop(res.blueprint);
                if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast(`Bauplan „${res.blueprint.metadata.name}“ erfolgreich importiert!`, 3.5);
                document.body.removeChild(modal);
              } else {
                if (typeof G !== 'undefined' && G.ui?.toast) G.ui.toast(`Import fehlgeschlagen: ${(res.errors || []).join(', ')}`, 4.0);
              }
            },
          }, el('span', { text: 'Importieren & Öffnen' })),
          el('button', {
            class: 'ew-workshop-btn secondary',
            onclick: () => document.body.removeChild(modal),
          }, el('span', { text: 'Abbrechen' }))
        )
      )
    );
    document.body.appendChild(modal);
  }
}

export const workshopUI = new WorkshopUI();
