// Ornate Dark-Fantasy UI Sidebar & Full-Width Header for the 3D Building System ("Zitadelle & Weiler").
import { G } from '../core/G.js';
import { GROUND_TILE_STYLES, getGroundStyleSwatchDataUrl } from '../worldsys/groundTiles.js';
import { el, loadCSS, clear } from './dom.js';
import {
  CROWN_MEDALLION_SVG,
  RES_WOOD_SVG,
  RES_STONE_SVG,
  RES_IRON_SVG,
  RES_ESSENCE_SVG,
  RES_FOOD_SVG,
  RES_GOLD_SVG,
} from './crownIcons.js';
import {
  BLUEPRINT_CATEGORIES,
  BUILDING_BLUEPRINTS,
  BLUEPRINT_SVGS,
  MATERIAL_PALETTES,
  isBlueprintUnlocked,
  getUnlockRequirementText,
  getBlueprintById,
  adaptCustomBlueprint,
} from '../worldsys/buildingBlueprints.js';
import { buildingWorkshop } from '../workshop/buildingWorkshop.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';
import {
  UI_ICONS,
  initGlobalTooltips,
  attachTooltip,
  makePanelDraggable,
  resetAllPanelLayouts,
} from './uiKit.js';

const RES_META = [
  { key: 'wood', label: 'Holz', svg: RES_WOOD_SVG },
  { key: 'stone', label: 'Stein', svg: RES_STONE_SVG },
  { key: 'iron', label: 'Eisen', svg: RES_IRON_SVG },
  { key: 'essence', label: 'Essenz', svg: RES_ESSENCE_SVG },
  { key: 'food', label: 'Nahrung', svg: RES_FOOD_SVG },
  { key: 'gold', label: 'Gold', svg: RES_GOLD_SVG },
];

const SEARCH_SVG = `<svg viewBox="0 0 20 20" fill="none"><circle cx="8.5" cy="8.5" r="5.5" stroke="#c49a4e" stroke-width="1.8"/><line x1="12.5" y1="12.5" x2="17.5" y2="17.5" stroke="#c49a4e" stroke-width="1.8" stroke-linecap="round"/></svg>`;

export class BuildModeUI {
  constructor() {
    this.root = null;
    this.topBar = null;
    this.sidebar = null;
    this.sidebarTabsEl = null;
    this.sidebarBannerEl = null;
    this.sidebarSearchInput = null;
    this.sidebarCardsListEl = null;
    this.sidebarFooterEl = null;

    this.cursorPill = null;
    this.cursorTitleEl = null;
    this.cursorRotEl = null;
    this.cursorStatusEl = null;
    this.tooltipEl = null;

    this.searchQuery = '';
    this._renderedAreaId = null;
  }

  init() {
    loadCSS('emberwild-ui-kit', 'src/ui/styles/emberwildUI.css?v=150');
    loadCSS('build-mode-ui', 'src/ui/styles/buildMode.css?v=150');
    initGlobalTooltips();
    G.buildModeUI = this;

    const uiRoot = document.getElementById('ui') || document.body;
    this.root = el('div', { class: 'ew-build-hud hidden', id: 'ew-build-hud' });
    this.topBar = el('header', { class: 'ew-build-top-bar' });
    this.sidebar = el('aside', { class: 'ew-build-sidebar' });

    // Draggable & Collapsible Sidebar Header
    this.sidebarDragHeadEl = el('div', { class: 'ew-build-sidebar-drag-head' },
      el('div', { class: 'ew-build-sidebar-drag-title' },
        el('span', { class: 'ew-build-sidebar-grip', html: UI_ICONS.grip }),
        el('span', { text: 'Baukatalog & Werkzeuge' })
      )
    );
    attachTooltip(this.sidebarDragHeadEl, {
      title: 'Baukatalog-Fenster verschieben',
      desc: 'Ziehe diese Leiste, um den Siedlungs-Baukatalog frei auf dem Bildschirm zu platzieren.',
    });

    // Build sidebar internal elements
    this.sidebarTabsEl = el('div', { class: 'ew-build-cat-tabs' });
    this.sidebarBannerEl = el('div', { class: 'ew-build-cat-banner' });

    this.sidebarSearchInput = el('input', {
      type: 'text',
      class: 'ew-build-search-input',
      placeholder: 'Gebäude suchen...',
    });
    this.sidebarSearchInput.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.toLowerCase().trim();
      if (G.buildMode) this._renderCards(G.buildMode);
    });

    const searchRow = el(
      'div',
      { class: 'ew-build-search-row' },
      el('span', { class: 'ew-build-search-icon', html: SEARCH_SVG }),
      this.sidebarSearchInput
    );

    this.sidebarTintBarEl = el('div', { class: 'ew-build-tint-bar' });
    this.sidebarCardsListEl = el('div', { class: 'ew-build-cards-list' });
    this.sidebarFooterEl = el('div', { class: 'ew-build-sidebar-footer' });

    this.sidebarBodyWrapEl = el(
      'div',
      { class: 'ew-build-sidebar-body-wrap' },
      this.sidebarTabsEl,
      this.sidebarBannerEl,
      searchRow,
      this.sidebarTintBarEl,
      this.sidebarCardsListEl,
      this.sidebarFooterEl
    );

    this.sidebar.append(this.sidebarDragHeadEl, this.sidebarBodyWrapEl);
    makePanelDraggable(this.sidebar, this.sidebarDragHeadEl, 'bm_sidebar', {
      collapsible: true,
      bodyEl: this.sidebarBodyWrapEl,
    });

    this.cursorTitleEl = el('span', { text: 'Bauplan' });
    this.cursorRotEl = el('span', { class: 'ew-build-cursor-rot', text: '0°' });
    this.cursorStatusEl = el('div', { class: 'ew-build-cursor-status', text: 'Bereit' });
    this.cursorPill = el(
      'div',
      { class: 'ew-build-cursor-pill valid hidden' },
      el('div', { class: 'ew-build-cursor-title' }, this.cursorTitleEl, this.cursorRotEl),
      this.cursorStatusEl
    );

    // Ornate Gothic Context Menu
    this.contextMenuEl = el('div', { class: 'ew-build-context-menu hidden', id: 'ew-build-context-menu' });

    this.root.append(this.topBar, this.sidebar, this.cursorPill, this.contextMenuEl);
    this._initTooltip();
    uiRoot.appendChild(this.root);

    // Close context menu on outside click
    window.addEventListener('mousedown', (e) => {
      if (this.contextMenuEl && !this.contextMenuEl.classList.contains('hidden')) {
        if (!this.contextMenuEl.contains(e.target)) {
          this.hideContextMenu();
        }
      }
    });

    G.events?.on('buildmode:changed', () => this.render());
    G.events?.on('buildmode:rotated', () => this._updateCursorPill());
    G.events?.on('buildmode:historyChanged', () => {
      if (G.buildMode?.active) this._renderTopBar(G.buildMode);
    });
    G.events?.on('buildmode:structurePlaced', () => this.render());
    G.events?.on('buildmode:structureCompleted', () => this.render());
    G.events?.on('buildmode:structureDemolished', () => this.render());
    G.events?.on('settlement:changed', () => {
      if (G.buildMode?.active) this.render();
    });

    window.addEventListener(
      'mousemove',
      () => {
        if (G.buildMode?.active) this._updateCursorPill();
      },
      { passive: true }
    );
  }

  _initTooltip() {
    this.tooltipEl = el('div', { class: 'ew-build-tooltip' });
    this.root.appendChild(this.tooltipEl);

    const onEnter = (e) => {
      const target = e.target?.closest?.('[data-tooltip-title]');
      if (!target || !this.root?.contains(target)) return;

      const title = target.getAttribute('data-tooltip-title') || '';
      const badge = target.getAttribute('data-tooltip-badge') || '';
      const desc = target.getAttribute('data-tooltip-desc') || '';

      clear(this.tooltipEl);
      const header = el('div', { class: 'ew-build-tooltip-header' });
      header.appendChild(el('span', { class: 'ew-build-tooltip-title', text: title }));
      if (badge) {
        header.appendChild(el('span', { class: 'ew-build-tooltip-badge', text: badge }));
      }
      const descEl = el('div', { class: 'ew-build-tooltip-desc', text: desc });
      this.tooltipEl.append(header, descEl);

      const rect = target.getBoundingClientRect();
      const tipWidth = 240;
      const left = Math.max(10, Math.min(window.innerWidth - tipWidth - 10, rect.left + rect.width / 2 - tipWidth / 2));
      let top = rect.bottom + 8;
      if (top + 100 > window.innerHeight) {
        top = Math.max(10, rect.top - 8 - 65);
      }
      this.tooltipEl.style.top = `${top}px`;
      this.tooltipEl.style.left = `${left}px`;
      this.tooltipEl.classList.add('visible');
    };

    const onLeave = (e) => {
      const target = e.target?.closest?.('[data-tooltip-title]');
      if (target) {
        this.tooltipEl?.classList.remove('visible');
      }
    };

    this.root.addEventListener('mouseenter', onEnter, true);
    this.root.addEventListener('mouseleave', onLeave, true);
  }

  render() {
    const bm = G.buildMode;
    if (!bm || !bm.active) {
      this.root?.classList.add('hidden');
      this.cursorPill?.classList.add('hidden');
      this.tooltipEl?.classList.remove('visible');
      return;
    }

    this.root.classList.remove('hidden');
    this._renderTopBar(bm);
    this._renderSidebar(bm);
    this._updateCursorPill();
  }

  // ---------------------------------------------------------------------------
  // SLENDER FULL-WIDTH TOP HEADER BAR
  // ---------------------------------------------------------------------------
  _renderTopBar(bm) {
    clear(this.topBar);
    const areaId = G.world?.id || 'greyfields';
    const zoneTitle =
      areaId === 'town'
        ? 'Zitadelle Hallstein'
        : areaId === 'greyfields'
          ? 'Weiler: Die Wendelauen'
          : 'Eroberte Grenzprovinz';

    const res = G.settlement?.resources || { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 };
    const fmt = (val) => Number(val || 0).toLocaleString('de-DE');

    // 1. Left: Zone Medallion & Mode Title
    const zoneBadge = el(
      'div',
      { class: 'ew-build-top-left' },
      el('span', { class: 'ew-build-top-icon', html: CROWN_MEDALLION_SVG }),
      el('span', { class: 'ew-build-top-title', text: `${zoneTitle} — Baumodus` })
    );

    // 2. Center: Live Settlement Resources Strip
    const resStrip = el(
      'div',
      { class: 'ew-build-res-strip' },
      RES_META.map((rm) => {
        const item = el(
          'div',
          { class: 'ew-build-res-item' },
          el('span', { class: 'ew-build-res-icon', html: rm.svg }),
          el('span', { class: 'ew-build-res-val', text: fmt(res[rm.key] ?? 0) })
        );
        attachTooltip(item, {
          title: `Siedlungslager: ${rm.label}`,
          desc: `Verfügbare ${rm.label}-Vorräte deiner Provinz für den Bau.`,
        });
        return item;
      })
    );

    // 3. Right: Quick Mode Actions Toolbar (Pure Graphic Icon Buttons + Rich Ingame-Tooltips)
    const canUndo = typeof bm.canUndo === 'function' && bm.canUndo();
    const canRedo = typeof bm.canRedo === 'function' && bm.canRedo();

    const actions = el(
      'div',
      { class: 'ew-build-actions' },
      // Group 1: History (Pure Icons with explicit SVG dimensions)
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn ${!canUndo ? 'disabled' : ''}`,
          'data-tooltip-title': 'Rückgängig',
          'data-tooltip-badge': 'Strg+Z',
          'data-tooltip-desc': 'Macht den letzten Bau-, Abriss-, Verschiebe- oder Wegebau-Schritt rückgängig.',
          onclick: () => bm.undo(),
        },
        el('span', { html: UI_ICONS.undo })
      ),
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn ${!canRedo ? 'disabled' : ''}`,
          'data-tooltip-title': 'Wiederherstellen',
          'data-tooltip-badge': 'Strg+Y',
          'data-tooltip-desc': 'Stellt den zuletzt rückgängig gemachten Schritt wieder her.',
          onclick: () => bm.redo(),
        },
        el('span', { html: UI_ICONS.redo })
      ),
      el('div', { class: 'ew-build-tool-divider' }),

      // Group 2: Modifiers / Helpers (Pure Icons)
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn ${bm.instantBuild ? 'active' : ''}`,
          'data-tooltip-title': bm.instantBuild ? 'Bauweise: Sofortbau' : 'Bauweise: Bauhammer',
          'data-tooltip-badge': 'Taste T',
          'data-tooltip-desc': 'Zwischen Sofort-Errichtung und Bauhammer-Errichtung umschalten.',
          onclick: () => {
            bm.toggleInstantBuild();
            this._renderTopBar(bm);
          },
        },
        el('span', { html: UI_ICONS.hammer })
      ),
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn ${bm.gridSnap ? 'active' : ''}`,
          'data-tooltip-title': bm.gridSnap ? 'Raster: 1.0m (Aktiv)' : 'Raster: Frei',
          'data-tooltip-badge': 'Taste G',
          'data-tooltip-desc': 'Bauwerke exakt an einem 1-Meter-Raster ausrichten oder stufenlos platzieren.',
          onclick: () => {
            bm.toggleGridSnap();
            this._renderTopBar(bm);
          },
        },
        el('span', { html: UI_ICONS.grid })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn',
          'data-tooltip-title': 'Drehen (15°)',
          'data-tooltip-badge': 'Taste R / Q',
          'data-tooltip-desc': 'Das platzierte Bauwerk im Uhrzeigersinn um 15 Grad rotieren (Q gegen den Uhrzeigersinn).',
          onclick: () => bm.rotate(1),
        },
        el('span', { html: UI_ICONS.rotate_right })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn',
          'data-tooltip-title': 'Kamera auf Burgzentrum',
          'data-tooltip-badge': 'Leertaste',
          'data-tooltip-desc': 'Zentriert die Kameraansicht sofort wieder auf den Hauptweiler oder das Schloss.',
          onclick: () => bm.centerCameraOnHamlet(),
        },
        el('span', { html: `<svg viewBox="0 0 20 20" fill="none"><path d="M3 10h3M14 10h3M10 3v3M10 14v3" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="3" stroke="#e6b95a" stroke-width="1.5"/></svg>` })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn context',
          'data-tooltip-title': 'Kontextmenü & Schnellbefehle',
          'data-tooltip-badge': 'Rechtsklick',
          'data-tooltip-desc': 'Öffnet das interaktive Kontextmenü mit allen komfortablen Schnellfunktionen.',
          onclick: (e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            this.showContextMenu(rect.left, rect.bottom + 6, null);
          },
        },
        el('span', { html: `<svg viewBox="0 0 20 20" fill="none"><circle cx="4" cy="10" r="2" fill="#e6b95a"/><circle cx="10" cy="10" r="2" fill="#e6b95a"/><circle cx="16" cy="10" r="2" fill="#e6b95a"/></svg>` })
      ),
      el('div', { class: 'ew-build-tool-divider' }),

      // Group 3: Primary Work Modes (Graphic Icon Buttons + Ingame-Tooltips)
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn move ${bm.moveMode ? 'active' : ''}`,
          'data-tooltip-title': 'Bauwerk Versetzen',
          'data-tooltip-badge': 'Taste V',
          'data-tooltip-desc': 'Bestehende Gebäude, Tore, Dekorationen oder Objekte kostenlos an neue Plätze verschieben.',
          onclick: () => bm.setMoveMode(!bm.moveMode),
        },
        el('span', { html: UI_ICONS.move })
      ),
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn path ${bm.pathPaintMode ? 'active' : ''}`,
          'data-tooltip-title': 'Wegebau & Pfade',
          'data-tooltip-badge': 'Taste P',
          'data-tooltip-desc': 'Pflasterstein, Erde, Wiese oder Brache frei auf dem Boden verlegen.',
          onclick: () => bm.setPathPaintMode(!bm.pathPaintMode),
        },
        el('span', { html: UI_ICONS.path_brush })
      ),
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn demolish ${bm.demolishMode ? 'active' : ''}`,
          'data-tooltip-title': 'Bauwerk Abreißen',
          'data-tooltip-badge': 'Taste X',
          'data-tooltip-desc': 'Eigene Bauwerke abtragen für 75% Rohstoff-Rückerstattung.',
          onclick: () => bm.setDemolishMode(!bm.demolishMode),
        },
        el('span', { html: UI_ICONS.delete })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn',
          'data-tooltip-title': '3D-Gebäude-Designer öffnen',
          'data-tooltip-badge': 'Studio',
          'data-tooltip-desc': 'Öffnet den Building Workshop, um eigene mehrstöckige Häuser, Höfe und Burgen frei zu konstruieren.',
          onclick: () => buildingWorkshop.openWorkshop(),
        },
        el('span', { html: UI_ICONS.catalog })
      ),
      el('div', { class: 'ew-build-tool-divider' }),

      // Group 4: Session & Layout Control (Graphic Icons)
      el(
        'button',
        {
          class: `ew-build-tool-btn icon-only ew-icon-btn save ${bm.hasUnsavedChanges ? 'pulse' : ''}`,
          'data-tooltip-title': 'Bausitzung Speichern',
          'data-tooltip-badge': 'Strg+S',
          'data-tooltip-desc': 'Sichert alle Änderungen sofort im Spielstand ab.',
          onclick: () => bm.saveSession(),
        },
        el('span', { html: UI_ICONS.save })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn cancel',
          'data-tooltip-title': 'Änderungen Verwerfen',
          'data-tooltip-badge': 'Abbruch',
          'data-tooltip-desc': 'Verwirft alle Änderungen dieser Bausitzung und stellt den Stand beim Öffnen des Baumodus wieder her.',
          onclick: () => bm.revertSession(),
        },
        el('span', { html: BLUEPRINT_SVGS.cancel })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn',
          'data-tooltip-title': 'Fensterlayout zurücksetzen',
          'data-tooltip-badge': 'Layout',
          'data-tooltip-desc': 'Setzt alle frei verschobenen Werkzeugfenster auf ihre Standardposition zurück.',
          onclick: () => {
            resetAllPanelLayouts();
            G.ui?.toast?.('Fensteranordnung auf Standard zurückgesetzt!', 2.0);
          },
        },
        el('span', { html: UI_ICONS.reset_layout })
      ),
      el(
        'button',
        {
          class: 'ew-build-tool-btn icon-only ew-icon-btn close-btn',
          'data-tooltip-title': 'Baumodus Beenden',
          'data-tooltip-badge': 'ESC',
          'data-tooltip-desc': 'Schließt den Baumodus und kehrt zur Spielwelt zurück.',
          onclick: () => bm.setActive(false),
        },
        el('span', { html: UI_ICONS.close })
      )
    );

    this.topBar.append(zoneBadge, resStrip, actions);
  }

  // ---------------------------------------------------------------------------
  // LEFT SIDEBAR: VERTICAL CARDS WITH CATEGORY TABS ABOVE
  // ---------------------------------------------------------------------------
  _renderSidebar(bm) {
    const areaId = G.world?.id || 'greyfields';
    const availableCategories = BLUEPRINT_CATEGORIES.filter(
      (cat) => !cat.allowedAreas || cat.allowedAreas.includes(areaId)
    );

    const firstUnlocked = availableCategories.find((c) => !G.unlocks || G.unlocks.isCategoryUnlocked(c.id));
    if (
      (!availableCategories.some((c) => c.id === bm.selectedCategory)
        || (G.unlocks && !G.unlocks.isCategoryUnlocked(bm.selectedCategory)))
      && firstUnlocked
    ) {
      bm.selectedCategory = firstUnlocked.id;
    }

    // 1. Render Tabs above the cards (Pure Icons with Gothic Tooltips)
    clear(this.sidebarTabsEl);
    for (const cat of availableCategories) {
      const isCatActive = bm.selectedCategory === cat.id;
      const isUnlocked = G.unlocks ? G.unlocks.isCategoryUnlocked(cat.id) : true;
      const unlockDef = !isUnlocked ? G.unlocks?.categoryDef?.(cat.id) : null;
      let count = BUILDING_BLUEPRINTS.filter(
        (b) => b.category === cat.id && (!b.allowedAreas || b.allowedAreas.includes(areaId))
      ).length;
      if (cat.id === 'workshop' && buildingLibrary) {
        count = buildingLibrary.getAll().length;
      }
      const tabBtn = el(
        'button',
        {
          class: `ew-build-cat-tab ${isCatActive ? 'active' : ''}${isUnlocked ? '' : ' locked'}`,
          style: isUnlocked ? undefined : 'opacity:0.48',
          'data-tooltip-title': isUnlocked ? cat.name : `🔒 ${cat.name}`,
          'data-tooltip-badge': isUnlocked ? `${count} Pläne` : 'Gesperrt',
          'data-tooltip-desc': isUnlocked ? cat.subtitle : (unlockDef?.hint || 'Durch Quests freischaltbar.'),
          onclick: () => {
            if (!isUnlocked) {
              G.ui?.toast?.(unlockDef?.hint || `${cat.name} wird durch eine Quest freigeschaltet.`);
              return;
            }
            bm.setCategory(cat.id);
            this.render();
          },
        },
        el('span', { class: 'ew-build-cat-tab-icon', html: cat.svg })
      );
      this.sidebarTabsEl.appendChild(tabBtn);
    }

    // 2. Render Active Category Banner
    clear(this.sidebarBannerEl);
    if (bm.pathPaintMode) {
      this.sidebarBannerEl.append(
        el(
          'div',
          { class: 'ew-build-cat-banner-title' },
          el('span', { class: 'ew-build-cat-banner-icon', html: BLUEPRINT_SVGS.path_brush }),
          el('span', { text: 'Wegebau & Pfade' })
        ),
        el('div', { class: 'ew-build-cat-banner-sub', text: 'Pflasterstein, Erde, Wiese und Ur-Brache frei gestalten' })
      );
    } else {
      const activeCat = availableCategories.find((c) => c.id === bm.selectedCategory) || availableCategories[0];
      if (activeCat) {
        this.sidebarBannerEl.append(
          el(
            'div',
            { class: 'ew-build-cat-banner-title' },
            el('span', { class: 'ew-build-cat-banner-icon', html: activeCat.svg }),
            el('span', { text: activeCat.name })
          ),
          el('div', { class: 'ew-build-cat-banner-sub', text: activeCat.subtitle })
        );
      }
    }

    // 3. Render Tint Selector & Cards / Path Palette
    this._renderTintBar(bm);
    if (bm.pathPaintMode) {
      this._renderPathPalette(bm);
    } else {
      this._renderCards(bm);
    }

    // 4. Render Footer KPIs
    this._renderFooter(bm);
  }

  _renderTintBar(bm) {
    clear(this.sidebarTintBarEl);
    if (bm.pathPaintMode) {
      this.sidebarTintBarEl.style.display = 'none';
      return;
    }
    this.sidebarTintBarEl.style.display = 'flex';

    const header = el(
      'div',
      { class: 'ew-build-tint-header' },
      el('span', { class: 'ew-build-tint-icon', html: BLUEPRINT_SVGS.palette }),
      el('span', { class: 'ew-build-tint-title', text: 'Lasur & Farbton:' }),
      el('span', {
        class: 'ew-build-tint-current',
        text: bm.selectedTint ? (MATERIAL_PALETTES[bm.selectedTint]?.name || 'Benutzerdefiniert') : 'Original',
      })
    );

    const swatchesContainer = el('div', { class: 'ew-build-tint-swatches' });

    // 1. Original / Reset swatch
    const isOrigActive = !bm.selectedTint;
    const origBtn = el(
      'button',
      {
        class: `ew-build-tint-swatch ${isOrigActive ? 'active' : ''}`,
        'data-tooltip-title': 'Original / Unbehandelt',
        'data-tooltip-badge': 'Basis-Lasur',
        'data-tooltip-desc': 'Verwendet die natürliche Original-Textur des Bauwerks.',
        onclick: () => bm.setTint(null),
      },
      el('span', { class: 'ew-build-swatch-dot natural' })
    );
    swatchesContainer.appendChild(origBtn);

    // 2. Swatches from MATERIAL_PALETTES
    for (const [id, pal] of Object.entries(MATERIAL_PALETTES)) {
      const isSwatchActive = bm.selectedTint === id;
      const catLabel = pal.category === 'wood' ? 'Holzbeize' : pal.category === 'cloth' ? 'Stofffärbung' : 'Steinlasur';
      const btn = el(
        'button',
        {
          class: `ew-build-tint-swatch ${isSwatchActive ? 'active' : ''}`,
          'data-tooltip-title': pal.name,
          'data-tooltip-badge': catLabel,
          'data-tooltip-desc': pal.desc,
          onclick: () => bm.setTint(isSwatchActive ? null : id),
        },
        el('span', { class: 'ew-build-swatch-dot', style: `background-color: ${pal.hex};` })
      );
      swatchesContainer.appendChild(btn);
    }

    this.sidebarTintBarEl.append(header, swatchesContainer);
  }

  _renderPathPalette(bm) {
    clear(this.sidebarCardsListEl);
    if (this.sidebarSearchInput?.parentElement) {
      this.sidebarSearchInput.parentElement.style.display = 'none';
    }

    const baseBrushes = [
      { id: 'cobblestone', name: 'Kopfsteinpflaster', sub: 'Standard-Steinweg für Straßen', col: '#d8b66c' },
      { id: 'dirt', name: 'Trampelpfad (Erde)', sub: 'Gestampfter Hof- & Feldweg', col: '#9e703c' },
      { id: 'grass', name: 'Frische Wiese', sub: 'Grünland für Gärten & Weiden', col: '#4a9e58' },
      { id: 'auto_mix', name: 'Natürlicher Mix', sub: 'Organischer Zufalls-Mix', col: 'linear-gradient(135deg,#e2be6e,#9e703c,#4a9e58)' },
      { id: 'ash', name: 'Ur-Boden (Radierer)', sub: 'Entfernt gemalte Wege & Beläge', col: '#69727e' },
    ];

    const sizes = [
      { radius: 1.5, label: '1,5 m', title: 'Schmaler Fußpfad' },
      { radius: 2.5, label: '2,5 m', title: 'Standard-Weg' },
      { radius: 4.0, label: '4,0 m', title: 'Breiter Platz / Straße' },
    ];

    const paletteEl = el('div', { class: 'ew-build-path-palette' });

    // 1. Pinsel-Breite direkt oben
    paletteEl.appendChild(el('div', { class: 'ew-build-path-title', text: 'Pinsel-Breite' }));
    const sizeRow = el('div', { class: 'ew-build-path-sizes' });
    for (const s of sizes) {
      const isSelected = bm.pathBrushRadius === s.radius;
      sizeRow.appendChild(
        el(
          'button',
          {
            class: `ew-build-path-size-btn ${isSelected ? 'active' : ''}`,
            title: s.title,
            onclick: () => {
              bm.setPathBrush(bm.selectedBrushType, s.radius);
              this.render();
            },
          },
          el('span', { text: s.label })
        )
      );
    }
    paletteEl.appendChild(sizeRow);

    // 2. Spezial-Terrain & Bodenbeläge (8) als übersichtliches 2-Spalten-Textur-Raster mit echten Vorschauen
    paletteEl.appendChild(el('div', { class: 'ew-build-path-title', style: 'margin-top: 10px;', text: 'Spezial-Terrain & Bodenbeläge (8)' }));
    const texGrid = el('div', { class: 'ew-build-tex-grid' });
    for (const st of Object.values(GROUND_TILE_STYLES)) {
      const isSelected = bm.selectedBrushType === st.id;
      const swatchUrl = getGroundStyleSwatchDataUrl(st.id);
      texGrid.appendChild(
        el(
          'button',
          {
            class: `ew-build-tex-card ${isSelected ? 'active' : ''}`,
            title: `${st.name} — ${st.sub}`,
            onclick: () => {
              bm.setPathBrush(st.id, bm.pathBrushRadius);
              this.render();
            },
          },
          el('span', { class: 'ew-build-tex-swatch', style: `background-image: url('${swatchUrl}');` }),
          el('span', { class: 'ew-build-tex-name', text: st.name })
        )
      );
    }
    paletteEl.appendChild(texGrid);

    // 3. Klassischer Basis-Untergrund & Radierer
    paletteEl.appendChild(el('div', { class: 'ew-build-path-title', style: 'margin-top: 12px;', text: 'Basis-Untergrund & Radierer' }));
    for (const b of baseBrushes) {
      const isSelected = bm.selectedBrushType === b.id;
      paletteEl.appendChild(
        el(
          'div',
          {
            class: `ew-build-path-item compact ${isSelected ? 'active' : ''}`,
            onclick: () => {
              bm.setPathBrush(b.id, bm.pathBrushRadius);
              this.render();
            },
          },
          el('div', { class: 'ew-build-path-indicator', style: `background: ${b.col};` }),
          el(
            'div',
            { class: 'ew-build-path-details' },
            el('div', { class: 'ew-build-path-name', text: b.name }),
            el('div', { class: 'ew-build-path-sub', text: b.sub })
          )
        )
      );
    }

    paletteEl.appendChild(
      el(
        'div',
        { class: 'ew-build-path-hint' },
        el('div', { class: 'ew-build-path-hint-title', text: 'Baumeister-Steuerung' }),
        el('div', {
          class: 'ew-build-path-hint-text',
          text: 'Linksklick/Ziehen: Terrain malen · Ur-Boden: Radieren · Strg+Z: Rückgängig · [P]/[ESC]: Beenden',
        })
      )
    );

    this.sidebarCardsListEl.appendChild(paletteEl);
  }

  _renderCards(bm) {
    clear(this.sidebarCardsListEl);
    if (this.sidebarSearchInput?.parentElement) {
      this.sidebarSearchInput.parentElement.style.display = '';
    }
    const areaId = G.world?.id || 'greyfields';
    const res = G.settlement?.resources || { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 };
    const query = this.searchQuery;

    // Special category: Building Workshop & Community Blueprints
    if (bm.selectedCategory === 'workshop') {
      const heroCard = el(
        'div',
        {
          class: 'ew-workshop-open-hero-card',
          onclick: () => {
            buildingWorkshop.openWorkshop();
          },
        },
        el('div', { class: 'ew-workshop-hero-icon', html: BLUEPRINT_SVGS.cat_workshop }),
        el(
          'div',
          { class: 'ew-workshop-hero-body' },
          el('div', { class: 'ew-workshop-hero-title', text: 'Building Workshop' }),
          el('div', { class: 'ew-workshop-hero-desc', text: 'Neuen Bauplan im 3D-Studio konstruieren' })
        ),
        el('button', { class: 'ew-workshop-hero-btn', text: 'Studio öffnen' })
      );
      this.sidebarCardsListEl.appendChild(heroCard);

      let customDocs = buildingLibrary ? buildingLibrary.getAll() : [];
      if (query) {
        customDocs = customDocs.filter((doc) => {
          const text = `${doc.metadata?.name || ''} ${doc.metadata?.description || ''} ${doc.metadata?.category || ''}`.toLowerCase();
          return text.includes(query);
        });
      }

      if (customDocs.length === 0) {
        this.sidebarCardsListEl.appendChild(
          el(
            'div',
            { class: 'ew-build-empty-state' },
            el('span', { class: 'ew-build-empty-kicker', text: 'Keine individuellen Pläne' }),
            el('span', {
              class: 'ew-build-empty-sub',
              text: query ? `Keine Treffer für „${query}“.` : 'Erstelle deinen ersten Entwurf im Building Workshop!',
            })
          )
        );
        return;
      }

      for (const doc of customDocs) {
        const bp = adaptCustomBlueprint(doc);
        const isSelected = !bm.demolishMode && !bm.moveMode && bm.selectedBlueprintId === bp.id;
        const canAfford = G.settlement ? G.settlement.canAfford(bp.cost) : true;

        const costChips = Object.entries(bp.cost || {}).map(([rKey, val]) => {
          const meta = RES_META.find((m) => m.key === rKey);
          const hasEnough = (res[rKey] || 0) >= val;
          return el(
            'span',
            {
              class: `ew-build-cost-chip ${hasEnough ? '' : 'lacking'}`,
              title: meta ? `${meta.label}: ${val}` : `${rKey}: ${val}`,
            },
            meta ? el('span', { class: 'ew-build-cost-icon', html: meta.svg }) : null,
            el('span', { text: String(val) })
          );
        });

        const card = el(
          'div',
          {
            class: `ew-build-card ew-build-custom-card ${isSelected ? 'selected' : ''} ${canAfford ? '' : 'unaffordable'}`,
            'data-tooltip-title': bp.name,
            'data-tooltip-badge': bp.stats?.bonusLabel || 'Individuell',
            'data-tooltip-desc': bp.desc,
            onclick: (e) => {
              if (e.target.closest('.ew-custom-card-action-btn')) return;
              bm.selectBlueprint(bp.id);
            },
          },
          el(
            'div',
            { class: 'ew-build-card-thumb' },
            el('div', { class: 'ew-build-card-svg-icon', html: BLUEPRINT_SVGS.cat_workshop }),
            el('span', {
              class: 'ew-build-footprint-pill',
              text: `r: ${bp.footprint.radius}m`,
            })
          ),
          el(
            'div',
            { class: 'ew-build-card-body' },
            el(
              'div',
              { class: 'ew-build-card-title-row' },
              el('span', { class: 'ew-build-card-name', text: bp.name }),
              el('span', { class: 'ew-build-card-badge', text: `${doc.blueprint?.components?.length || 0} Teile` })
            ),
            el('div', { class: 'ew-build-card-desc', text: bp.desc }),
            el('div', { class: 'ew-build-card-costs' }, ...costChips),
            el(
              'div',
              { class: 'ew-build-custom-card-actions' },
              el(
                'button',
                {
                  class: 'ew-custom-card-action-btn',
                  title: 'Im Workshop weiterbearbeiten',
                  onclick: (e) => {
                    e.stopPropagation();
                    buildingWorkshop.openWorkshop(doc);
                  },
                },
                'Bearbeiten'
              ),
              el(
                'button',
                {
                  class: 'ew-custom-card-action-btn',
                  title: 'Teilen-Code in Zwischenablage kopieren',
                  onclick: (e) => {
                    e.stopPropagation();
                    const code = buildingLibrary.exportShareCode(doc.id);
                    if (code && navigator.clipboard) {
                      navigator.clipboard.writeText(code);
                      G.ui?.toast?.('Share-Code in Zwischenablage kopiert!', 2.5);
                    }
                  },
                },
                'Teilen'
              )
            )
          )
        );
        this.sidebarCardsListEl.appendChild(card);
      }
      return;
    }

    let blueprints = BUILDING_BLUEPRINTS.filter(
      (b) => b.category === bm.selectedCategory && (!b.allowedAreas || b.allowedAreas.includes(areaId))
    );

    if (query) {
      blueprints = blueprints.filter((b) => {
        const text = `${b.name} ${b.subtitle || ''} ${b.desc || ''} ${b.stats?.bonusLabel || ''}`.toLowerCase();
        return text.includes(query);
      });
    }

    if (blueprints.length === 0) {
      this.sidebarCardsListEl.appendChild(
        el(
          'div',
          { class: 'ew-build-empty-state' },
          el('span', { class: 'ew-build-empty-kicker', text: 'Keine Baupläne gefunden' }),
          el('span', {
            class: 'ew-build-empty-sub',
            text: query ? `Keine Treffer für „${query}“ in dieser Kategorie.` : 'In diesem Bereich stehen keine Bauten zur Verfügung.',
          })
        )
      );
      return;
    }

    for (const bp of blueprints) {
      const isSelected = !bm.demolishMode && !bm.moveMode && bm.selectedBlueprintId === bp.id;
      const canAfford = G.settlement ? G.settlement.canAfford(bp.cost) : true;
      const isUnlocked = isBlueprintUnlocked(bp);
      const reqText = getUnlockRequirementText(bp);

      // Cost chips
      const costChips = Object.entries(bp.cost || {}).map(([rKey, val]) => {
        const meta = RES_META.find((m) => m.key === rKey);
        const hasEnough = (res[rKey] || 0) >= val;
        return el(
          'span',
          {
            class: `ew-build-cost-chip ${hasEnough ? '' : 'lacking'}`,
            title: meta ? `${meta.label}: ${val}` : `${rKey}: ${val}`,
          },
          meta ? el('span', { class: 'ew-build-cost-icon', html: meta.svg }) : null,
          el('span', { text: String(val) })
        );
      });

      const card = el(
        'button',
        {
          class: `ew-build-card ${isSelected ? 'selected' : ''} ${canAfford ? '' : 'unaffordable'} ${isUnlocked ? '' : 'locked'}`,
          'data-tooltip-title': isUnlocked ? bp.name : `[Gesperrt] ${bp.name}`,
          'data-tooltip-badge': isUnlocked ? (bp.stats?.bonusLabel || 'Bauplan') : 'Voraussetzung',
          'data-tooltip-desc': isUnlocked ? (bp.desc || bp.subtitle) : reqText,
          onclick: () => {
            if (!isUnlocked) {
              G.audio?.play?.('ui_deny');
              G.ui?.toast?.(`[Gesperrt] ${bp.name} — ${reqText}`, 3.2);
              return;
            }
            bm.selectBlueprint(bp.id);
          },
        },
        el(
          'div',
          { class: 'ew-build-card-thumb' },
          el('div', { class: 'ew-build-thumb-frame', html: bp.svg }),
          !isUnlocked ? el('div', { class: 'ew-build-card-lock-badge', html: BLUEPRINT_SVGS.lock }) : null
        ),
        el(
          'div',
          { class: 'ew-build-card-info' },
          el('div', { class: 'ew-build-card-title', text: bp.name }),
          el('div', { class: 'ew-build-card-sub', text: bp.subtitle || bp.desc }),
          !isUnlocked
            ? el(
                'div',
                { class: 'ew-build-card-unlock-badge' },
                el('span', { class: 'ew-build-lock-mini-icon', html: BLUEPRINT_SVGS.lock }),
                el('span', { text: reqText })
              )
            : null,
          bp.stats?.bonusLabel && isUnlocked
            ? el(
                'div',
                { class: 'ew-build-card-badge' },
                el('span', { text: bp.stats.bonusLabel })
              )
            : null,
          el('div', { class: 'ew-build-card-costs' }, costChips)
        )
      );

      this.sidebarCardsListEl.appendChild(card);
    }
  }

  _renderFooter(bm) {
    clear(this.sidebarFooterEl);
    const summary = bm.getCustomBuildingsSummary();
    this.sidebarFooterEl.append(
      el('div', {
        class: 'ew-build-footer-pill',
        html: `Bauten: <strong>${summary.builtCount}</strong>${summary.constructingCount > 0 ? ` (+${summary.constructingCount})` : ''}`,
      }),
      el('div', {
        class: 'ew-build-footer-pill',
        html: `Wehrkraft: <strong>+${summary.defense}</strong>`,
      }),
      el('div', {
        class: 'ew-build-footer-pill',
        html: `Bewohner: <strong>+${summary.population}</strong>`,
      })
    );
  }

  // ---------------------------------------------------------------------------
  // MOUSE CURSOR HOVER PILL HUD
  // ---------------------------------------------------------------------------
  _updateCursorPill() {
    const bm = G.buildMode;
    if (!bm || !bm.active || !G.input || G.input.mouse.overUI || !G.input.mouse.inside) {
      this.cursorPill?.classList.add('hidden');
      return;
    }

    this.cursorPill.classList.remove('hidden');
    this.cursorPill.style.left = `${G.input.mouse.x}px`;
    this.cursorPill.style.top = `${G.input.mouse.y}px`;

    // 1. Move Mode: currently holding structure
    if (bm.movingRecord) {
      const rec = bm.movingRecord;
      const bp = BUILDING_BLUEPRINTS.find((b) => b.id === rec.blueprintId);
      const deg = Math.round(((bm.targetRotation * 180) / Math.PI) % 360);
      const val = bm.lastValidation || { valid: true, reason: 'Neuer Standort gültig' };

      this.cursorPill.className = `ew-build-cursor-pill ${val.valid ? 'valid' : 'invalid'}`;
      this.cursorTitleEl.textContent = `Versetzen: ${bp?.name || 'Bauwerk'}`;
      this.cursorRotEl.textContent = `${deg}°`;
      this.cursorStatusEl.textContent = val.reason;
      return;
    }

    // 2. Move Mode: aiming at existing structure to pick up
    if (bm.moveMode) {
      const target = bm.hoveredMoveRecord;
      if (target) {
        this.cursorPill.className = 'ew-build-cursor-pill valid';
        this.cursorTitleEl.textContent = `Versetzen: ${target.blueprint?.name || 'Bauwerk'}`;
        this.cursorRotEl.textContent = '[V]';
        this.cursorStatusEl.textContent = 'Linksklick zum Aufnehmen & Versetzen';
      } else {
        this.cursorPill.className = 'ew-build-cursor-pill valid';
        this.cursorTitleEl.textContent = 'Versetzen-Modus aktiv';
        this.cursorRotEl.textContent = '[V]';
        this.cursorStatusEl.textContent = 'Auf eigenes Bauwerk zeigen';
      }
      return;
    }

    // 3. Demolish Mode
    if (bm.demolishMode) {
      const target = bm.hoveredDemolishRecord;
      if (target) {
        this.cursorPill.className = 'ew-build-cursor-pill invalid';
        this.cursorTitleEl.textContent = `Abriss: ${target.blueprint?.name || 'Bauwerk'}`;
        this.cursorRotEl.textContent = '75% Rückgabe';
        this.cursorStatusEl.textContent = 'Linksklick zum Abreißen';
      } else {
        this.cursorPill.className = 'ew-build-cursor-pill invalid';
        this.cursorTitleEl.textContent = 'Abriss-Modus aktiv';
        this.cursorRotEl.textContent = '[X]';
        this.cursorStatusEl.textContent = 'Auf eigenes Bauwerk zeigen';
      }
      return;
    }

    // 4. Regular Placement Mode
    const bp = bm.getSelectedBlueprint();
    if (!bp) {
      if (bm.hoveredMoveRecord) {
        this.cursorPill.className = 'ew-build-cursor-pill valid';
        this.cursorTitleEl.textContent = bm.hoveredMoveRecord.blueprint?.name || bm.hoveredMoveRecord.record?.blueprintId || 'Bauwerk';
        this.cursorRotEl.textContent = '[Linksklick]';
        this.cursorStatusEl.textContent = bm.hoveredMoveRecord.record?.state === 'constructing'
          ? 'Klicken zum Hämmern!'
          : 'Klicken zum Versetzen';
        return;
      }
      this.cursorPill.classList.add('hidden');
      return;
    }

    const deg = Math.round(((bm.targetRotation * 180) / Math.PI) % 360);
    const val = bm.lastValidation || { valid: true, reason: 'Bereit' };

    this.cursorPill.className = `ew-build-cursor-pill ${val.valid ? 'valid' : 'invalid'}`;
    this.cursorTitleEl.textContent = bp.name;
    this.cursorRotEl.textContent = `${deg}°`;
    this.cursorStatusEl.textContent = val.reason;
  }

  showContextMenu(screenX, screenY, hoveredHit = null) {
    if (!G.buildMode?.active) return;
    clear(this.contextMenuEl);

    const bm = G.buildMode;
    const isStructure = !!(hoveredHit && hoveredHit.record);
    const bp = isStructure ? hoveredHit.blueprint : null;

    // Header
    const headTitle = isStructure
      ? (bp?.name || 'Platziertes Bauwerk')
      : 'Baumodus-Aktionen';
    const headCategory = isStructure
      ? (bp?.category ? `Kategorie: ${bp.category}` : '')
      : 'Befehle & Werkzeuge';

    const header = el('div', { class: 'ew-bcm-header' },
      el('div', { class: 'ew-bcm-title-wrap' },
        el('span', { class: 'ew-bcm-badge', text: isStructure ? 'BAUWERK' : 'BAUMODUS' }),
        el('div', { class: 'ew-bcm-title', text: headTitle }),
        headCategory ? el('div', { class: 'ew-bcm-sub', text: headCategory }) : null
      )
    );

    const itemsWrap = el('div', { class: 'ew-bcm-items' });

    const addItem = (icon, label, shortcut, onClick, danger = false) => {
      const row = el('div', {
        class: `ew-bcm-item ${danger ? 'danger' : ''}`,
        onclick: (e) => {
          e.stopPropagation();
          this.hideContextMenu();
          onClick();
        }
      },
        el('span', { class: 'ew-bcm-item-icon', html: icon }),
        el('span', { class: 'ew-bcm-item-label', text: label }),
        shortcut ? el('kbd', { class: 'ew-bcm-item-key', text: shortcut }) : null
      );
      itemsWrap.appendChild(row);
    };

    const addDivider = (text = '') => {
      itemsWrap.appendChild(el('div', { class: 'ew-bcm-divider', text }));
    };

    if (isStructure) {
      // 1. Move
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M10 2v16M2 10h16M10 2l-3 3M10 2l3 3M10 18l-3-3M10 18l3-3M2 10l3-3M2 10l3 3M18 10l-3-3M18 10l3 3" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Aufnehmen & Versetzen',
        'V',
        () => bm.startMovingStructure(hoveredHit)
      );

      // 2. Pipette (Copy Blueprint)
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M14 2l4 4-8 8H6v-4l8-8zM4 16h12" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Bauplan kopieren (Pipette)',
        'Alt+Klick',
        () => bm.pipetteStructure(hoveredHit)
      );

      // 3. Rotate Structure in Place
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M4 10a6 6 0 1 1 1.76 4.24M4 14V9h5" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Um 45° drehen',
        'R',
        () => {
          const nextRot = ((hoveredHit.record?.rot || 0) + Math.PI / 4) % (Math.PI * 2);
          bm.rotateStructure(hoveredHit, nextRot);
        }
      );

      // 4. Center Camera
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="#e6b95a" stroke-width="1.8"/><circle cx="10" cy="10" r="2" fill="#e6b95a"/></svg>`,
        'Kamera auf Bauwerk zentrieren',
        '',
        () => {
          bm.buildCamTarget.set(hoveredHit.record.x, 0, hoveredHit.record.z);
          G.audio?.play?.('ui_click');
        }
      );

      addDivider();

      // 5. Demolish
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M3 6h14M8 6V4h4v2M6 6v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V6" stroke="#ff5555" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Abreißen & 75% Erstattung',
        'X',
        () => bm.demolishStructure(hoveredHit),
        true
      );
    } else {
      // General Context Menu on Ground

      // Rotate
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M4 10a6 6 0 1 1 1.76 4.24M4 14V9h5" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Bauplan drehen (15°)',
        'R',
        () => bm.rotate(1)
      );

      // Grid Snap toggle
      const snapLabel = bm.gridSnap ? 'Raster-Snap (Aktiv: 1.0m)' : 'Raster-Snap (Deaktiviert)';
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><rect x="3" y="3" width="6" height="6" stroke="#e6b95a" stroke-width="1.5"/><rect x="11" y="3" width="6" height="6" stroke="#e6b95a" stroke-width="1.5"/><rect x="3" y="11" width="6" height="6" stroke="#e6b95a" stroke-width="1.5"/><rect x="11" y="11" width="6" height="6" stroke="#e6b95a" stroke-width="1.5"/></svg>`,
        snapLabel,
        'G',
        () => bm.toggleGridSnap()
      );

      // Instant Build vs Scaffolding
      const buildModeLabel = bm.instantBuild ? 'Bauweise: Sofortbau' : 'Bauweise: Gerüst & Hammer';
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M14 3l3 3-9 9-4 1 1-4 9-9zM3 17h14" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round"/></svg>`,
        buildModeLabel,
        'T',
        () => bm.toggleInstantBuild()
      );

      // Path painting
      const paintLabel = bm.pathPaintMode ? 'Wegebau beenden' : 'Wegebau & Pfade pflastern';
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M4 16c2-4 4-6 6-6s4-2 6-6M3 19h14" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round"/></svg>`,
        paintLabel,
        'P',
        () => bm.setPathPaintMode(!bm.pathPaintMode)
      );

      addDivider();

      // Center camera
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M3 10h3M14 10h3M10 3v3M10 14v3" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="3" stroke="#e6b95a" stroke-width="1.5"/></svg>`,
        'Kamera auf Burg / Siedlung zentrieren',
        'Space',
        () => bm.centerCameraOnHamlet()
      );

      // Undo / Redo
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M4 8h8a5 5 0 0 1 0 10H6M4 8l4-4M4 8l4 4" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Schritt rückgängig (Undo)',
        'Ctrl+Z',
        () => bm.undo()
      );

      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M16 8H8a5 5 0 0 0 0 10h6M16 8l-4-4M16 8l-4 4" stroke="#e6b95a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
        'Schritt wiederholen (Redo)',
        'Ctrl+Y',
        () => bm.redo()
      );

      addDivider();

      // Exit Build Mode
      addItem(
        `<svg viewBox="0 0 20 20" fill="none"><path d="M5 5l10 10M15 5L5 15" stroke="#ff5555" stroke-width="1.8" stroke-linecap="round"/></svg>`,
        'Baumodus beenden',
        'ESC',
        () => bm.setActive(false),
        true
      );
    }

    this.contextMenuEl.append(header, itemsWrap);

    // Position menu clamping inside screen boundaries
    this.contextMenuEl.classList.remove('hidden');
    const menuW = 280;
    const menuH = isStructure ? 260 : 380;
    const pad = 12;

    let posX = screenX;
    let posY = screenY;
    if (posX + menuW > window.innerWidth - pad) {
      posX = Math.max(pad, window.innerWidth - menuW - pad);
    }
    if (posY + menuH > window.innerHeight - pad) {
      posY = Math.max(pad, window.innerHeight - menuH - pad);
    }

    this.contextMenuEl.style.left = `${posX}px`;
    this.contextMenuEl.style.top = `${posY}px`;
    G.audio?.play?.('ui_open', { vol: 0.6 });
  }

  hideContextMenu() {
    if (this.contextMenuEl) {
      this.contextMenuEl.classList.add('hidden');
    }
  }
}
