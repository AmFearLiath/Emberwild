/**
 * ============================================================================
 * EMBERWILD ADMIN & CREATOR SUITE — QUEST ARCHITECT & STORYLINE BOARD
 * ============================================================================
 * Studio-grade Quest Editor, Dependency Graph Inspector, Real-Time Consequence
 * Analyzer, and Interactive Node-Graph Quest Board.
 *
 * Features:
 * - Create, Edit, Duplicate, and Delete quests with bilingual (DE/EN) support
 * - Continuous Real-Time Consequence & Impact Analysis before saving/deleting
 * - Complete Lineage Tracing: Questline, Prerequisites Chain, Unlock Triggers,
 *   Downstream Follow-up Tree, World State Mutations & Blueprint Unlocks
 * - Interactive Visual Quest Board grouped by Story Acts, Categories, Levels,
 *   or Civilizations with SVG Bezier dependency links and 1-click linking
 * - Categorized, well-explained form sections with helpful Architect Hints
 * ============================================================================
 */

import { questCatalogue, STORY_ACTS } from '../../core/catalog/questCatalogue.js';
import { itemCatalogue } from '../../core/catalog/itemCatalogue.js';
import { npcCatalogue } from '../../core/catalog/npcCatalogue.js';
import { UI_ICONS } from '../../ui/uiKit.js';
import { G } from '../../core/G.js';

/** Questakten (quests/packs) haben ihre eigene Seite und stehen in Dateien: hier nur die Grundquests. */
const baseQuests = () => questCatalogue.getAll().filter((q) => !q.pack);

export const QUEST_KINDS = [
  { id: 'main', label: 'Hauptquest (Chronik)', color: '#f5cd70' },
  { id: 'side', label: 'Nebenquest (Grenzland)', color: '#38bdf8' },
  { id: 'dungeon', label: 'Dungeon- & Archiv-Quest', color: '#c084fc' },
  { id: 'settlement', label: 'Siedlungs- & Provinz-Auftrag', color: '#4ade80' },
  { id: 'guild', label: 'Gilden- & Kopfgeld-Jagd', color: '#fb923c' },
];

export const QUEST_AREAS = [
  { id: 'town', label: 'Hallstein (Hauptfeste & Zuflucht)' },
  { id: 'greyfields', label: 'Die Wendelauen (Startprovinz)' },
  { id: 'catacombs', label: 'Das versunkene Archiv (Dungeon L1–L3)' },
  { id: 'hollow', label: 'Die Brennende Senke / Glutschacht' },
  { id: 'ashthrone', label: 'Der stille Station (Endgame-Zitadelle)' },
  { id: 'belltower', label: 'Der Verfallene Klangturm' },
  { id: 'province', label: 'Spieler-Provinz & Burggrund' },
  { id: 'underworld_kaelor', label: 'Kaelor-Tiefen (Unterwelt-Metropole)' },
];

export const QUEST_NPCS = [
  { id: 'mirela', label: 'Tamsin (Hüterin von Hallstein)' },
  { id: 'bram', label: 'Hauptmann Hagen (Wachkommandant)' },
  { id: 'oda', label: 'Maren Lichtweg (Kapellen-Gelehrte)' },
  { id: 'aldric', label: 'Hedda Brunnhart (Schmiedin)' },
  { id: 'torvak', label: 'Schmiedemeister Torvak (Runenesse)' },
  { id: 'vael_envoy', label: 'Botschafterin Seraphina (Unterwelt-Gesandte)' },
  { id: 'world_shrine', label: 'Uralter Vaelith-Schrein (Weltobjekt)' },
];

export const OBJECTIVE_TYPES = [
  { id: 'kill', label: 'Gegner / Boss besiegen (kill)', hint: 'Erfordert das Töten einer bestimmten Anzahl eines Monster- oder Boss-Typs.' },
  { id: 'collect', label: 'Gegenstand sammeln / bergen (collect)', hint: 'Spieler muss ein bestimmtes Item oder Relikt im Inventar besitzen oder aufheben.' },
  { id: 'interact', label: 'Objekt / Schrein untersuchen (interact)', hint: 'Interaktion mit einer Truhe, einem Altar, Schalter oder Runenstein in der Welt.' },
  { id: 'talk', label: 'Mit NPC sprechen (talk)', hint: 'Dialog mit einem bestimmten Charakter in einer Siedlung oder Wildnis führen.' },
  { id: 'reach', label: 'Ort / Dungeon-Ebene erreichen (reach)', hint: 'Betreten einer bestimmten Zone, Koordinate oder Dungeon-Tiefe.' },
  { id: 'build', label: 'Bauwerk errichten (build)', hint: 'Platzieren eines bestimmten Gebäudes im Siedlungs- oder Burgen-Baumodus.' },
  { id: 'clear', label: 'Gebiet / Nest säubern (clear)', hint: 'Alle Gegner einer markierten Zone oder Dungeon-Kammer vernichten.' },
];

export const UNLOCK_TRIGGER_TYPES = [
  { id: 'npc_talk', label: 'Gespräch mit Questgeber-NPC (Standard)' },
  { id: 'auto', label: 'Automatischer Start nach Abschluss der Vorbedingungen' },
  { id: 'area_enter', label: 'Betreten des Zielgebiets / Dungeons' },
  { id: 'item_inspect', label: 'Fund oder Benutzung eines Schlüssel-Gegenstands' },
  { id: 'vaelith_resonance', label: 'Erreichen einer Vaelith-Resonanzstufe am Schrein' },
];

export class AdminQuestEditorModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;

    // View mode: 'split' | 'editor' | 'board'
    this.viewMode = 'editor';

    // Filters for sidebar & board
    this.searchQuery = '';
    this.filterAct = 'all';
    this.filterKind = 'all';
    this.filterCiv = 'all';

    // Board grouping mode: 'act' | 'kind' | 'level' | 'civilization'
    this.boardGroupBy = 'act';
    this.boardLinkMode = false;
    this.boardLinkSourceId = null;

    // Active editing state
    this.selectedQuestId = null;
    this.draftQuest = null;
    this.isNewQuest = false;
    this.activeFormSection = 'all'; // 'all' | 'meta' | 'unlock' | 'narrative' | 'objectives' | 'rewards' | 'lineage'

    // Hierarchy tree view state: set of expanded category/subcategory keys
    this.expandedNodes = new Set();

    // Collapsible Layout Panels (Maximize dynamic form space)
    this.showSidebar = true;
    this.showInspector = true;

    // Confirmation modal state
    this.pendingAction = null; // null | { mode: 'save' | 'delete', report }
  }

  mount(containerEl) {
    this.container = containerEl;
    const all = baseQuests();
    if (!this.selectedQuestId && all.length > 0) {
      this._selectQuestForEdit(all[0].id);
    } else if (this.selectedQuestId) {
      this._selectQuestForEdit(this.selectedQuestId);
    }
    this.render();
  }

  unmount() {
    this.container = null;
  }

  /** Sprung von außen (Verlauf, Figuren, Suche). */
  openQuest(id) {
    this._selectQuestForEdit(id);
    this.render();
  }

  _selectQuestForEdit(questId) {
    const q = questCatalogue.get(questId);
    if (!q) return;
    this.selectedQuestId = q.id;
    this.isNewQuest = false;
    this.draftQuest = JSON.parse(JSON.stringify(q));
  }

  _createNewQuestDraft() {
    const nextNum = baseQuests().length + 1;
    const newId = `ew_custom_quest_${nextNum}`;
    this.selectedQuestId = newId;
    this.isNewQuest = true;
    this.draftQuest = {
      id: newId,
      title: `Neue Quest #${nextNum}`,
      title_de: `Neue Quest #${nextNum}`,
      title_en: `New Quest #${nextNum}`,
      kind: 'side',
      questline: 'Chroniken der Wendelauen',
      act: 1,
      chapter: 1,
      order: nextNum,
      minLevel: 1,
      recommendedLevel: 3,
      giver: 'mirela',
      turnIn: 'mirela',
      area: 'greyfields',
      civilization: 'oberwelt',
      requires: [],
      autoStart: false,
      unlockTrigger: {
        type: 'npc_talk',
        requiredItem: '',
        requiredResonance: 0,
        description: 'Wird im Gespräch mit dem Questgeber freigeschaltet.',
      },
      summary: 'Kurze Zusammenfassung für das Quest-Log und HUD-Tracking.',
      summary_de: 'Kurze Zusammenfassung für das Quest-Log und HUD-Tracking.',
      summary_en: 'Short summary for quest log and HUD tracker.',
      description: 'Ausführliche Hintergrundgeschichte, Motivation und Hinweise für den Spieler.',
      description_de: 'Ausführliche Hintergrundgeschichte, Motivation und Hinweise für den Spieler.',
      description_en: 'Detailed lore background, motivation and hints for the player.',
      completeText: 'Habt Dank, Wanderer! Ihr habt Hallstein einen großen Dienst erwiesen.',
      objectives: [
        {
          id: 'step_1',
          type: 'interact',
          target: 'ancient_altar',
          count: 1,
          area: 'greyfields',
          level: 1,
          text: 'Untersuche den alten Grenzstein in den Wendelauen',
          text_de: 'Untersuche den alten Grenzstein in den Wendelauen',
          text_en: 'Examine the ancient border stone in the Wendelauen',
        },
      ],
      rewards: {
        xp: 500,
        gold: 200,
        item: null,
        items: [],
        materials: { wood: 20, stone: 15 },
        vaelithResonance: 0,
        buff: '',
        lore: 'Eintrag im Kompendium über die alten Grenzsteine.',
        unlockedBlueprints: [],
        unlockedAreas: [],
      },
      worldChanges: [],
      ending: false,
    };
  }

  render() {
    if (!this.container) return;
    const prevTree = this.container.querySelector('#quest-tree-container');
    const savedTreeScroll = prevTree ? prevTree.scrollTop : 0;

    this.container.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'ew-admin-section ew-quest-editor-section';

    // 1. Top Studio Header with View Switcher (Form Editor vs. Visual Quest Board)
    const header = document.createElement('div');
    header.className = 'ew-admin-sec-header';
    header.innerHTML = `
      <div class="ew-admin-sec-title-group">
        <div class="ew-admin-sec-icon">📜</div>
        <div>
          <h2 class="ew-admin-sec-title">Quest-Architekt & Story-Board</h2>
          <p class="ew-admin-sec-subtitle">Erstellen, Verknüpfen und Prüfen aller Quests, Questreihen, Freischalt-Ketten und Welt-Konsequenzen.</p>
        </div>
      </div>
      <div class="ew-admin-sec-actions">
        <div class="backup-filter-pills" style="margin-right: 8px;">
          <button class="backup-pill ${this.viewMode === 'editor' ? 'active' : ''}" id="btn-view-editor">
            Detail-Editor & Stammbaum
          </button>
          <button class="backup-pill ${this.viewMode === 'board' ? 'active' : ''}" id="btn-view-board">
            Visuelles Quest-Board (Node-Graph)
          </button>
        </div>
        <button class="ew-admin-btn ew-admin-btn-primary" id="btn-new-quest">
          <span class="btn-icon">+</span>
          <span>Neue Quest anlegen</span>
        </button>
        <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-export-quests">
          <span>Katalog JSON</span>
        </button>
      </div>
    `;
    root.appendChild(header);

    // 2. Filter & Search Toolbar (Compact Single-Row Layout with Viewport-Maximizer Toggles)
    const toolbar = document.createElement('div');
    toolbar.className = 'ew-admin-toolbar ew-admin-toolbar-compact';
    toolbar.innerHTML = `
      <div class="ew-admin-toolbar-row">
        <div class="ew-admin-search-wrap ew-admin-search-wrap-compact">
          <span class="search-icon">${UI_ICONS.search || '🔍'}</span>
          <input type="text" class="ew-admin-search-input ew-admin-input-compact" id="quest-search-input"
            placeholder="Quest suchen..."
            value="${escapeHtml(this.searchQuery)}" />
        </div>
        <select class="ew-admin-select ew-admin-select-compact" id="quest-filter-act">
          <option value="all" ${this.filterAct === 'all' ? 'selected' : ''}>Alle Story-Akte (I–VI)</option>
          ${STORY_ACTS.map((a) => `<option value="${a.id}" ${String(this.filterAct) === String(a.id) ? 'selected' : ''}>${a.title}</option>`).join('')}
        </select>
        <select class="ew-admin-select ew-admin-select-compact" id="quest-filter-kind">
          <option value="all" ${this.filterKind === 'all' ? 'selected' : ''}>Alle Kategorien</option>
          ${QUEST_KINDS.map((k) => `<option value="${k.id}" ${this.filterKind === k.id ? 'selected' : ''}>${k.label}</option>`).join('')}
        </select>
        <select class="ew-admin-select ew-admin-select-compact" id="quest-filter-civ">
          <option value="all" ${this.filterCiv === 'all' ? 'selected' : ''}>Alle Zivilisationen</option>
          <option value="oberwelt" ${this.filterCiv === 'oberwelt' ? 'selected' : ''}>Oberwelt</option>
          <option value="unterwelt" ${this.filterCiv === 'unterwelt' ? 'selected' : ''}>Unterwelt</option>
          <option value="vaelith" ${this.filterCiv === 'vaelith' ? 'selected' : ''}>Vaelith</option>
          <option value="both" ${this.filterCiv === 'both' ? 'selected' : ''}>Beide Reiche</option>
        </select>
        <span class="ew-admin-count-pill ew-admin-count-pill-compact" id="quest-total-pill">${baseQuests().length} Quests</span>

        <!-- Dynamic Layout Maximizers: Hide/Show Sidebars for Maximum Working Space -->
        <div class="backup-filter-pills" style="margin-left:auto;display:flex;gap:4px;">
          <button class="backup-pill ${this.showSidebar ? 'active' : ''}" id="btn-toggle-sidebar" title="Quest-Katalog links ein-/ausblenden für maximale Formularbreite">
            ${this.showSidebar ? '◀ Katalog' : '▶ Katalog'}
          </button>
          <button class="backup-pill ${this.showInspector ? 'active' : ''}" id="btn-toggle-inspector" title="Live-Prüfung rechts ein-/ausblenden für maximale Formularbreite">
            ${this.showInspector ? 'Prüfung ▶' : 'Prüfung ◀'}
          </button>
        </div>
      </div>
    `;
    root.appendChild(toolbar);

    // 3. Main Content Body: Either Detail Editor (3-Column Studio) OR Interactive Storyboard
    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'quest-architect-body';
    if (this.viewMode === 'board') {
      this._renderQuestBoardView(bodyWrap);
    } else {
      this._renderQuestEditorView(bodyWrap);
    }
    root.appendChild(bodyWrap);

    // 4. Consequence Confirmation Overlay (if user clicked Save or Delete)
    if (this.pendingAction) {
      root.appendChild(this._renderConsequenceConfirmationModal(this.pendingAction));
    }

    this.container.appendChild(root);
    this._bindGlobalEvents(root);

    if (savedTreeScroll > 0) {
      const newTree = this.container.querySelector('#quest-tree-container');
      if (newTree) newTree.scrollTop = savedTreeScroll;
    }
  }

  _getFilteredQuests() {
    return questCatalogue.getAll((q) => {
      if (q.pack) return false;
      if (this.filterAct !== 'all' && String(q.act) !== String(this.filterAct)) return false;
      if (this.filterKind !== 'all' && q.kind !== this.filterKind) return false;
      if (this.filterCiv !== 'all' && q.civilization !== this.filterCiv) return false;
      if (this.searchQuery) {
        const s = this.searchQuery.toLowerCase();
        const matchId = q.id.toLowerCase().includes(s);
        const matchTitle = `${q.title} ${questCatalogue.getTitle(q)}`.toLowerCase().includes(s);
        const matchLine = (q.questline || '').toLowerCase().includes(s);
        const matchGiver = (q.giver || '').toLowerCase().includes(s);
        const matchArea = (q.area || '').toLowerCase().includes(s);
        if (!matchId && !matchTitle && !matchLine && !matchGiver && !matchArea) return false;
      }
      return true;
    });
  }

  // ===========================================================================
  // VIEW 1: STRUCTURED QUEST EDITOR + LIVE LINEAGE & CONSEQUENCE INSPECTOR
  // ===========================================================================

  _buildQuestTreeStructure(quests) {
    // Top-Level Categories
    const categories = [
      { id: 'cat_main', label: 'Hauptquests (Chronik)', icon: '👑', filter: (q) => q.kind === 'main' },
      { id: 'cat_side', label: 'Nebenquests (Grenzland)', icon: '📜', filter: (q) => q.kind === 'side' },
      { id: 'cat_dungeon', label: 'Dungeons & Archiv', icon: '💀', filter: (q) => q.kind === 'dungeon' },
      { id: 'cat_settlement', label: 'Siedlung & Provinz', icon: '🏰', filter: (q) => q.kind === 'settlement' },
      { id: 'cat_guild', label: 'Gilde & Kopfgelder', icon: '⚔️', filter: (q) => q.kind === 'guild' },
    ];

    const tree = [];

    for (const cat of categories) {
      const catQuests = quests.filter(cat.filter);
      if (catQuests.length === 0) continue;

      // Group by Subcategory (Questline or Story-Akt)
      const subGroupMap = new Map();

      for (const q of catQuests) {
        let subKey = '';
        let subLabel = '';
        let subIcon = '📁';

        if (cat.id === 'cat_main') {
          const actDef = STORY_ACTS.find((a) => a.id === Number(q.act));
          subKey = `act_${q.act || 1}`;
          subLabel = actDef ? actDef.title : `Akt ${q.act || 1}`;
          subIcon = '📜';
        } else {
          subKey = q.questline ? `line_${q.questline}` : `area_${q.area || 'misc'}`;
          subLabel = q.questline || (q.area ? `Region: ${q.area}` : 'Sonstige Aufträge');
          subIcon = '📂';
        }

        if (!subGroupMap.has(subKey)) {
          subGroupMap.set(subKey, {
            id: `${cat.id}__${subKey}`,
            label: subLabel,
            icon: subIcon,
            quests: [],
          });
        }
        subGroupMap.get(subKey).quests.push(q);
      }

      // Sort quests within subcategories by minLevel or order
      for (const sub of subGroupMap.values()) {
        sub.quests.sort((a, b) => (a.minLevel || 1) - (b.minLevel || 1));
      }

      tree.push({
        id: cat.id,
        label: cat.label,
        icon: cat.icon,
        count: catQuests.length,
        subcategories: Array.from(subGroupMap.values()),
      });
    }

    // Default expand all if expandedNodes is empty
    if (this.expandedNodes.size === 0) {
      for (const cat of tree) {
        this.expandedNodes.add(cat.id);
        for (const sub of cat.subcategories) {
          this.expandedNodes.add(sub.id);
        }
      }
    }

    return tree;
  }

  _renderQuestEditorView(parent) {
    const filtered = this._getFilteredQuests();
    const q = this.draftQuest;
    const liveReport = q ? questCatalogue.analyzeConsequences(q, 'save') : null;
    const tree = this._buildQuestTreeStructure(filtered);

    const layout = document.createElement('div');
    layout.className = `quest-editor-3col-grid ${!this.showSidebar ? 'no-sidebar' : ''} ${!this.showInspector ? 'no-inspector' : ''}`.trim();

    // --- LEFT COLUMN: Quest Catalogue Tree (File-System Style) ---
    if (this.showSidebar) {
      const leftCol = document.createElement('div');
      leftCol.className = 'ew-admin-card quest-list-sidebar-card';
      leftCol.innerHTML = `
        <div class="ew-admin-card-header quest-cat-header-row" style="padding: 10px 14px; gap: 8px; flex-wrap: wrap;">
          <div class="card-title" style="font-size:12.5px; display:flex; align-items:center; gap:6px;">
            <span>Quest-Katalog</span>
            <span class="ew-admin-badge" style="font-size:10px; padding:1px 6px;">${filtered.length}</span>
          </div>
          <div style="display:flex; gap:5px; margin-left:auto; align-items:center;">
            <button class="ew-admin-btn ew-admin-btn-primary ew-admin-btn-small" id="btn-cat-new-quest" title="Neue Quest von Grund auf anlegen" style="padding: 3px 9px; font-size: 11px;">
              <span>+ Neu</span>
            </button>
            <button class="ew-admin-btn ew-admin-btn-secondary ew-admin-btn-small" id="btn-duplicate-quest" title="Aktuell ausgewählte Quest als neue Vorlage duplizieren" style="padding: 3px 8px; font-size: 11px;">
              <span>Kopieren</span>
            </button>
            <button class="ew-admin-btn ew-admin-btn-secondary ew-admin-btn-small" id="btn-toggle-all-tree" title="Alle Verzeichnisse auf- oder zuklappen" style="padding: 3px 8px; font-size: 11px;">
              <span>Alle</span>
            </button>
          </div>
        </div>
        <div class="quest-tree-scroll-list" id="quest-tree-container">
        ${tree.map((cat) => {
          const isCatOpen = this.expandedNodes.has(cat.id);
          return `
            <div class="quest-tree-folder-group" data-tree-node="${escapeHtml(cat.id)}">
              <div class="quest-tree-folder-header cat-level" data-toggle-tree="${escapeHtml(cat.id)}">
                <span class="tree-chevron ${isCatOpen ? 'open' : ''}">▶</span>
                <span class="tree-folder-icon">${cat.icon}</span>
                <span class="tree-folder-label">${escapeHtml(cat.label)}</span>
                <span class="tree-count-badge">${cat.count}</span>
              </div>
              <div class="quest-tree-folder-children ${isCatOpen ? 'open' : 'closed'}">
                ${cat.subcategories.map((sub) => {
                  const isSubOpen = this.expandedNodes.has(sub.id);
                  return `
                    <div class="quest-tree-subfolder-group" data-tree-node="${escapeHtml(sub.id)}">
                      <div class="quest-tree-folder-header sub-level" data-toggle-tree="${escapeHtml(sub.id)}">
                        <span class="tree-chevron ${isSubOpen ? 'open' : ''}">▶</span>
                        <span class="tree-folder-icon">${sub.icon}</span>
                        <span class="tree-folder-label">${escapeHtml(sub.label)}</span>
                        <span class="tree-count-badge sub">${sub.quests.length}</span>
                      </div>
                      <div class="quest-tree-folder-children sub-children ${isSubOpen ? 'open' : 'closed'}">
                        ${sub.quests.map((item) => {
                          const isSelected = item.id === this.selectedQuestId;
                          const kindDef = QUEST_KINDS.find((k) => k.id === item.kind) || QUEST_KINDS[1];
                          const reqCount = (item.requires || []).length;
                          const unlockCount = questCatalogue.getDirectUnlocks(item.id).length;
                          return `
                            <div class="quest-tree-file-item ${isSelected ? 'active' : ''}" data-quest-id="${escapeHtml(item.id)}">
                              <div class="tree-file-line">
                                <span class="tree-file-glyph">📄</span>
                                <b class="tree-file-title">${escapeHtml(questCatalogue.getTitle(item))}</b>
                                <span class="tree-file-lvl">St.${item.minLevel || 1}</span>
                              </div>
                              <div class="tree-file-meta">
                                <span><code>${escapeHtml(item.id)}</code></span>
                                <span>${reqCount} Vorbed. · ${unlockCount} Folge</span>
                              </div>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
      layout.appendChild(leftCol);
    }

    // --- CENTER COLUMN: Categorized Form with Helpful Explanations ---
    const centerCol = document.createElement('div');
    centerCol.className = 'ew-admin-card quest-form-main-card';
    if (!q) {
      centerCol.innerHTML = `
        <div style="padding:48px 32px;text-align:center;color:var(--ew-text-muted);">
          <div style="font-size:32px;margin-bottom:12px;">📜</div>
          <div style="font-size:15px;color:#f3ead8;font-weight:600;margin-bottom:6px;">Keine Quest ausgewählt</div>
          <p style="font-size:12.5px;max-width:420px;margin:0 auto 18px;line-height:1.5;">Wähle links im Quest-Katalog eine Mission zum Bearbeiten aus oder erstelle einen neuen Quest-Eintrag für Emberwild.</p>
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-empty-new-quest" style="padding:8px 18px;font-size:13px;">
            Neue Quest erstellen
          </button>
        </div>
      `;
    } else {
      centerCol.innerHTML = this._buildQuestFormHTML(q);
    }
    layout.appendChild(centerCol);

    // --- RIGHT COLUMN: Live Consequence Guard & Complete Lineage Inspector ---
    if (this.showInspector && q && liveReport) {
      const rightCol = document.createElement('div');
      rightCol.className = 'ew-admin-card quest-consequence-sidebar-card';
      rightCol.innerHTML = this._buildConsequenceAndLineageHTML(q, liveReport);
      layout.appendChild(rightCol);
    }

    parent.appendChild(layout);
  }

  _buildQuestFormHTML(q) {
    const allOtherQuests = questCatalogue.getAll((item) => item.id !== q.id);
    const allItems = itemCatalogue.getAll();
    const allNpcs = npcCatalogue.getAll();

    return `
      <div class="ew-admin-card-header quest-form-sticky-header">
        <div>
          <div class="card-title" style="display:flex;align-items:center;gap:8px;">
            <span>${this.isNewQuest ? 'Neue Quest erstellen' : `Quest bearbeiten: ${escapeHtml(questCatalogue.getTitle(q))}`}</span>
            ${q.lastModified ? `<span class="ew-admin-badge" style="font-size:10px;background:rgba(245,205,112,0.15);color:#ffe49e;border:1px solid rgba(245,205,112,0.3);">Bearbeitet · Replay aktiv</span>` : ''}
          </div>
          <div style="font-size: 11.5px; color: var(--ew-text-secondary); margin-top: 2px;">
            Technische ID: <code>${escapeHtml(q.id)}</code> · Questreihe: <b style="color:var(--ew-gold-light);">${escapeHtml(q.questline || '-')}</b>
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          ${!this.isNewQuest ? `
            <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-request-delete-quest" style="color:#ff8888;border-color:rgba(255,100,100,0.35);">
              Löschen...
            </button>
          ` : ''}
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-request-save-quest">
            Prüfen & Speichern
          </button>
        </div>
      </div>

      <!-- Replay & Update Hint Banner -->
      <div class="quest-replay-notice-banner" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 12px;background:rgba(245,205,112,0.06);border-bottom:1px solid rgba(245,205,112,0.18);font-size:11.5px;color:#e6dfd5;">
        <span><b>Spieler-Replay:</b> Nach Bearbeitung können Spieler diese Quest dezent erneut annehmen und spielen.</span>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:11px;color:#ffe49e;">
          <input type="checkbox" id="qf-replay-allowed" ${q.replayAllowed !== false ? 'checked' : ''} />
          <span>Erneutes Spielen erlauben</span>
        </label>
      </div>

      <!-- Category Section Filter Pills (Compact Single Row) -->
      <div class="quest-section-tabs quest-section-tabs-compact">
        <button class="backup-pill tab-pill-compact ${this.activeFormSection === 'all' ? 'active' : ''}" data-sec="all">Alle</button>
        <button class="backup-pill tab-pill-compact ${this.activeFormSection === 'meta' ? 'active' : ''}" data-sec="meta">1. Stammdaten</button>
        <button class="backup-pill tab-pill-compact ${this.activeFormSection === 'unlock' ? 'active' : ''}" data-sec="unlock">2. Freischaltung</button>
        <button class="backup-pill tab-pill-compact ${this.activeFormSection === 'narrative' ? 'active' : ''}" data-sec="narrative">3. Texte (DE/EN)</button>
        <button class="backup-pill tab-pill-compact ${this.activeFormSection === 'objectives' ? 'active' : ''}" data-sec="objectives">4. Aufgaben (${(q.objectives || []).length})</button>
        <button class="backup-pill tab-pill-compact ${this.activeFormSection === 'rewards' ? 'active' : ''}" data-sec="rewards">5. Belohnungen</button>
      </div>

      <div class="ew-admin-card-body quest-form-scroll-body">
        <!-- SECTION 1: STAMMDATEN & EINORDNUNG -->
        <div class="quest-form-section" data-section-block="meta" style="${this.activeFormSection !== 'all' && this.activeFormSection !== 'meta' ? 'display:none;' : ''}">
          <div class="quest-sec-banner">
            <div class="quest-sec-title">1. Stammdaten, Questreihe & Stufen-Einordnung</div>
            <div class="quest-sec-hint">
              <b>Architekten-Hinweis:</b> Hier legst du fest, zu welcher großen <b>Questreihe</b> und welchem <b>Story-Akt</b> die Quest gehört. Die Mindeststufe steuert, ab wann der Spieler die Quest annehmen kann; die empfohlene Stufe färbt die Schwierigkeitsanzeige im Quest-Log (Grün / Gelb / Rot).
            </div>
          </div>
          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Eindeutige Quest-ID</span></div>
              <input type="text" class="ew-admin-input" id="qf-id" value="${escapeHtml(q.id)}" ${!this.isNewQuest ? 'readonly style="opacity:0.75;"' : ''} />
              <div class="config-field-hint">Technischer Schlüssel im Katalog & Savegame (z.B. <code>ew_act2_crypt_lord</code>).</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Zugehörige Questreihe (Questline)</span></div>
              <input type="text" class="ew-admin-input" id="qf-questline" value="${escapeHtml(q.questline || '')}" placeholder="z.B. Das Vermächtnis des Vaters" />
              <div class="config-field-hint">Gruppiert zusammengehörige Quests im Kompendium und auf dem Story-Board.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Quest-Kategorie (Art)</span></div>
              <select class="ew-admin-select" id="qf-kind">
                ${QUEST_KINDS.map((k) => `<option value="${k.id}" ${q.kind === k.id ? 'selected' : ''}>${k.label}</option>`).join('')}
              </select>
              <div class="config-field-hint">Bestimmt das Symbol über dem Questgeber-NPC und die Priorität im HUD.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Story-Akt (Akt I–VI) & Kapitel</span></div>
              <div style="display:flex; gap:8px;">
                <select class="ew-admin-select" id="qf-act" style="flex:2;">
                  ${STORY_ACTS.map((a) => `<option value="${a.id}" ${Number(q.act) === a.id ? 'selected' : ''}>${a.title}</option>`).join('')}
                </select>
                <input type="number" class="ew-admin-input" id="qf-chapter" value="${q.chapter || 1}" min="1" max="20" style="flex:1;" title="Kapitel-Nummer" />
              </div>
              <div class="config-field-hint">Verknüpft die Quest mit der großen Emberwild-Weltchronik (Akt & Kapitel).</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Zivilisation & Kulturkreis</span></div>
              <select class="ew-admin-select" id="qf-civ">
                <option value="oberwelt" ${q.civilization === 'oberwelt' ? 'selected' : ''}>Oberwelt (Sonnenglanz / Hallstein)</option>
                <option value="unterwelt" ${q.civilization === 'unterwelt' ? 'selected' : ''}>Unterwelt (Tiefenglut / Kaelor)</option>
                <option value="vaelith" ${q.civilization === 'vaelith' ? 'selected' : ''}>Vaelith-Geflecht (Uralte Resonanz)</option>
                <option value="both" ${q.civilization === 'both' ? 'selected' : ''}>Vereinte Reiche (Ober- & Unterwelt)</option>
              </select>
              <div class="config-field-hint">Steuert das Lore-Banner und die Fraktions-Zugehörigkeit.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Mindeststufe & Empfohlene Stufe</span></div>
              <div style="display:flex; gap:8px;">
                <input type="number" class="ew-admin-input" id="qf-min-lvl" value="${q.minLevel || 1}" min="1" max="60" placeholder="Min. Lvl" />
                <input type="number" class="ew-admin-input" id="qf-rec-lvl" value="${q.recommendedLevel || 1}" min="1" max="60" placeholder="Empf. Lvl" />
              </div>
              <div class="config-field-hint">Links: Freischalt-Mindestlevel · Rechts: Empfohlene Heldenstufe.</div>
            </div>

            <div class="config-field" style="grid-column: 1 / -1;">
              <div class="config-field-label">
                <span>Questgeber-NPC (Start) & Abgabe-NPC (Ziel)</span>
                <button class="ew-admin-btn ew-admin-btn-small" id="btn-jump-to-giver-npc" data-npc-id="${escapeHtml(q.giver || 'bram')}" title="Diesen Charakter im NPC-Architekten ansehen und bearbeiten">
                  Zu NPC [${escapeHtml(q.giver || 'bram')}] ➔
                </button>
              </div>
              <div style="display:flex; gap:8px;">
                <select class="ew-admin-select" id="qf-giver" style="flex:1;">
                  ${allNpcs.map((n) => `<option value="${n.id}" ${q.giver === n.id ? 'selected' : ''}>Start: ${escapeHtml(n.name)} (${escapeHtml(n.jobTitle || n.id)})</option>`).join('')}
                </select>
                <select class="ew-admin-select" id="qf-turnin" style="flex:1;">
                  ${allNpcs.map((n) => `<option value="${n.id}" ${(q.turnIn || q.giver) === n.id ? 'selected' : ''}>Abgabe: ${escapeHtml(n.name)} (${escapeHtml(n.jobTitle || n.id)})</option>`).join('')}
                </select>
              </div>
              <div class="config-field-hint">Dynamisch verknüpft mit dem Seelenregister. Nutze in Texten <code>{npc:${q.giver || 'bram'}:name}</code>, um Namen überall synchron zu halten.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Hauptgebiet / Region</span></div>
              <select class="ew-admin-select" id="qf-area">
                ${QUEST_AREAS.map((a) => `<option value="${a.id}" ${q.area === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
              </select>
              <div class="config-field-hint">Markiert das Gebiet auf der Weltkarte und aktiviert den Sanctuary-Schutz.</div>
            </div>
          </div>
        </div>

        <!-- SECTION 2: FREISCHALTUNG & VERKNÜPFUNGEN -->
        <div class="quest-form-section" data-section-block="unlock" style="${this.activeFormSection !== 'all' && this.activeFormSection !== 'unlock' ? 'display:none;' : ''}">
          <div class="quest-sec-banner">
            <div class="quest-sec-title">2. Freischalt-Bedingungen & Quest-Verbindungen (Prerequisites)</div>
            <div class="quest-sec-hint">
              <b>Architekten-Hinweis:</b> Hier definierst du exakt, <b>wie diese Quest freigeschaltet wird</b> und welche <b>Vorgänger-Quests</b> zuvor abgeschlossen sein müssen. Der Konsequenz-Prüfer rechts überwacht dabei in Echtzeit, dass keine Endlosschleifen entstehen.
            </div>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Wie wird die Quest gestartet? (Auslöser)</span></div>
              <select class="ew-admin-select" id="qf-trigger-type">
                ${UNLOCK_TRIGGER_TYPES.map((t) => `<option value="${t.id}" ${(q.unlockTrigger?.type || (q.autoStart ? 'auto' : 'npc_talk')) === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
              </select>
              <div class="config-field-hint">Steuert, ob der Spieler mit einem NPC sprechen muss oder die Quest sofort startet.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Benötigtes Schlüssel-Item / Vaelith-Resonanz</span></div>
              <div style="display:flex; gap:8px;">
                <input type="text" class="ew-admin-input" id="qf-trigger-item" value="${escapeHtml(q.unlockTrigger?.requiredItem || '')}" placeholder="Optional: Item-ID (z.B. lore_mothers_amulet)" style="flex:2;" />
                <input type="number" class="ew-admin-input" id="qf-trigger-res" value="${q.unlockTrigger?.requiredResonance || 0}" min="0" max="10" placeholder="Resonanz" style="flex:1;" title="Benötigte Vaelith-Resonanzstufe" />
              </div>
              <div class="config-field-hint">Optionales Artefakt im Inventar oder Mindest-Resonanzstufe zum Freischalten.</div>
            </div>
          </div>

          <!-- Prerequisite Quests Selector -->
          <div class="config-field" style="margin-top: 14px;">
            <div class="config-field-label">
              <span>Vorausgesetzte Vorgänger-Quests (Müssen vor dieser Quest abgeschlossen sein)</span>
              <b class="config-val-display">${(q.requires || []).length} verknüpft</b>
            </div>
            <div style="display:flex; gap:8px; margin-top:6px;">
              <select class="ew-admin-select" id="qf-add-req-select" style="flex:1;">
                <option value="">+ Vorgänger-Quest aus Katalog auswählen und verknüpfen...</option>
                ${allOtherQuests.map((oq) => `<option value="${escapeHtml(oq.id)}">[Akt ${oq.act || 1} · St.${oq.minLevel || 1}] ${escapeHtml(questCatalogue.getTitle(oq))} (${escapeHtml(oq.id)})</option>`).join('')}
              </select>
              <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-add-req-quest">+ Verknüpfen</button>
            </div>
            <div class="linked-quests-pill-list" id="qf-req-pills-wrap">
              ${(q.requires || []).length === 0 ? `<span style="color:var(--ew-text-muted);font-size:12px;">Keine Vorgänger-Quest (Kann als Start-Quest einer Reihe begonnen werden).</span>` : ''}
              ${(q.requires || []).map((reqId) => {
                const rq = questCatalogue.get(reqId);
                return `
                  <div class="linked-quest-pill">
                    <span><b>${escapeHtml(rq ? questCatalogue.getTitle(rq) : reqId)}</b> <code>(${escapeHtml(reqId)})</code></span>
                    <button class="btn-remove-req" data-req-id="${escapeHtml(reqId)}" title="Verknüpfung lösen">✕</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- SECTION 3: ERZÄHLUNG, DIALOGE & MULTILINGUALITÄT (DE/EN) -->
        <div class="quest-form-section" data-section-block="narrative" style="${this.activeFormSection !== 'all' && this.activeFormSection !== 'narrative' ? 'display:none;' : ''}">
          <div class="quest-sec-banner">
            <div class="quest-sec-title">3. Erzählung, Quest-Log & Mehrsprachigkeit (DE / EN)</div>
            <div class="quest-sec-hint">
              <b>Architekten-Hinweis:</b> Alle Texte werden sowohl auf Deutsch als auch auf Englisch gepflegt, damit die mehrsprachige Engine (i18n) nahtlos umschalten kann.
            </div>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Quest-Titel (Deutsch)</span></div>
              <input type="text" class="ew-admin-input" id="qf-title-de" value="${escapeHtml(q.title_de || q.title || '')}" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Quest Title (Englisch)</span></div>
              <input type="text" class="ew-admin-input" id="qf-title-en" value="${escapeHtml(q.title_en || '')}" placeholder="English translation of title..." />
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Kurzfassung (HUD & Tracker)</span></div>
              <input type="text" class="ew-admin-input" id="qf-summary-de" value="${escapeHtml(q.summary_de || q.summary || '')}" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Short Summary (English HUD)</span></div>
              <input type="text" class="ew-admin-input" id="qf-summary-en" value="${escapeHtml(q.summary_en || '')}" placeholder="Short HUD objective summary..." />
            </div>
          </div>

          <div class="config-field" style="margin-top: 12px;">
            <div class="config-field-label"><span>Ausführliche Quest-Beschreibung & Hintergrundgeschichte (Tagebuch)</span></div>
            <textarea class="ew-admin-input" id="qf-desc-de" rows="3" style="width:100%;resize:vertical;">${escapeHtml(q.description_de || q.description || '')}</textarea>
          </div>

          <div class="config-field" style="margin-top: 12px;">
            <div class="config-field-label"><span>Abschluss-Dialog bei Quest-Abgabe (Turn-In Text)</span></div>
            <textarea class="ew-admin-input" id="qf-complete-text" rows="2" style="width:100%;resize:vertical;">${escapeHtml(q.completeText || '')}</textarea>
          </div>
        </div>

        <!-- SECTION 4: AUFGABEN & QUEST-ZIELE (OBJECTIVES) -->
        <div class="quest-form-section" data-section-block="objectives" style="${this.activeFormSection !== 'all' && this.activeFormSection !== 'objectives' ? 'display:none;' : ''}">
          <div class="quest-sec-banner">
            <div class="quest-sec-title">4. Aufgaben & Schritte zum Abschließen (Objectives)</div>
            <div class="quest-sec-hint">
              <b>Architekten-Hinweis:</b> Jede Quest besteht aus einem oder mehreren Zielen. Wähle den passenden Aufgabentyp (z.B. <code>kill</code> für Monster/Bosse, <code>collect</code> für Gegenstände, <code>interact</code> für Schreine/Truhen) und gib die Ziel-ID sowie die benötigte Anzahl an.
            </div>
          </div>

          <div id="qf-objectives-list" style="display:flex;flex-direction:column;gap:10px;">
            ${(q.objectives || []).map((obj, idx) => `
              <div class="quest-objective-card" data-obj-idx="${idx}">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <b style="color:var(--ew-gold-light);font-size:12px;">Aufgabenschritt #${idx + 1} (ID: <code>${escapeHtml(obj.id || `step_${idx + 1}`)}</code>)</b>
                  <button class="ew-admin-btn ew-admin-btn-small btn-remove-obj" data-obj-idx="${idx}" style="color:#ff8888;">Schritt entfernen</button>
                </div>
                <div class="config-grid">
                  <div class="config-field">
                    <div class="config-field-label"><span>Aufgaben-Typ</span></div>
                    <select class="ew-admin-select qf-obj-type" data-obj-idx="${idx}">
                      ${OBJECTIVE_TYPES.map((ot) => `<option value="${ot.id}" ${obj.type === ot.id ? 'selected' : ''}>${ot.label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="config-field">
                    <div class="config-field-label"><span>Ziel-ID (Target: Monster / Item / Ort)</span></div>
                    <input type="text" class="ew-admin-input qf-obj-target" data-obj-idx="${idx}" value="${escapeHtml(obj.target || '')}" placeholder="z.B. ghoulDrowned, siltAbbot, mothers_chest" />
                  </div>
                  <div class="config-field">
                    <div class="config-field-label"><span>Benötigte Anzahl & Gebiet</span></div>
                    <div style="display:flex;gap:8px;">
                      <input type="number" class="ew-admin-input qf-obj-count" data-obj-idx="${idx}" value="${obj.count || 1}" min="1" max="999" style="width:80px;" />
                      <select class="ew-admin-select qf-obj-area" data-obj-idx="${idx}" style="flex:1;">
                        ${QUEST_AREAS.map((a) => `<option value="${a.id}" ${(obj.area || q.area) === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
                      </select>
                    </div>
                  </div>
                  <div class="config-field">
                    <div class="config-field-label"><span>Anzeigetext im HUD (Deutsch)</span></div>
                    <input type="text" class="ew-admin-input qf-obj-text" data-obj-idx="${idx}" value="${escapeHtml(obj.text_de || obj.text || '')}" placeholder="z.B. Besiege den Schlamm-Abt in Ebene 2" />
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
          <div style="margin-top:10px;">
            <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-add-objective">+ Weiteren Aufgabenschritt hinzufügen</button>
          </div>
        </div>

        <!-- SECTION 5: BELOHNUNGEN & FREISCHALTUNGEN (REWARDS & UNLOCKS) -->
        <div class="quest-form-section" data-section-block="rewards" style="${this.activeFormSection !== 'all' && this.activeFormSection !== 'rewards' ? 'display:none;' : ''}">
          <div class="quest-sec-banner">
            <div class="quest-sec-title">5. Belohnungen, Gegenstände & Welt-Freischaltungen</div>
            <div class="quest-sec-hint">
              <b>Architekten-Hinweis:</b> Hier legst du fest, <b>was diese Quest bei Abschluss freischaltet</b> und belohnt: Erfahrungspunkte, Gold, Items aus dem Katalog, Vaelith-Resonanz sowie dauerhafte Welt-Ereignisse (wie das Öffnen von Toren, Dungeons oder neuen Bauplänen).
            </div>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Erfahrungspunkte (XP)</span></div>
              <input type="number" class="ew-admin-input" id="qf-rew-xp" value="${q.rewards?.xp ?? 250}" min="0" step="50" />
              <div class="config-field-hint">Richtwert: Stufe 1–5 (~300–1.500 XP), Stufe 15+ (~5.000+ XP).</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Goldmünzen</span></div>
              <input type="number" class="ew-admin-input" id="qf-rew-gold" value="${q.rewards?.gold ?? 100}" min="0" step="25" />
              <div class="config-field-hint">Direkte Gold-Auszahlung bei Abschluss der Quest.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Garantiertes Belohnungs-Item (Katalog)</span></div>
              <select class="ew-admin-select" id="qf-rew-item">
                <option value="">Kein festes Einzel-Item</option>
                ${allItems.map((it) => `<option value="${escapeHtml(it.id)}" ${q.rewards?.item?.id === it.id ? 'selected' : ''}>[${it.rarity || 'common'}] ${escapeHtml(it.name)} (${escapeHtml(it.id)})</option>`).join('')}
              </select>
              <div class="config-field-hint">Wird direkt in das Inventar des Helden gelegt (z.B. Amulette, Schlüssel, Waffen).</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Vaelith-Resonanz & Segens-Buff</span></div>
              <div style="display:flex;gap:8px;">
                <input type="number" class="ew-admin-input" id="qf-rew-res" value="${q.rewards?.vaelithResonance || 0}" min="0" max="5" style="width:90px;" title="Vaelith-Resonanzpunkte" />
                <input type="text" class="ew-admin-input" id="qf-rew-buff" value="${escapeHtml(q.rewards?.buff || '')}" placeholder="Optional: Buff-ID (z.B. buff_vaelith_resonance)" style="flex:1;" />
              </div>
              <div class="config-field-hint">Erhöht die permanente Vaelith-Resonanzstufe des Helden.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Freigeschaltete Welt-Änderungen (World Changes)</span></div>
              <input type="text" class="ew-admin-input" id="qf-world-changes" value="${escapeHtml((q.worldChanges || []).join(', '))}" placeholder="Kommagetrennt: gate_to_greyfields_unlocked, cistern_open" />
              <div class="config-field-hint">Schaltet Tore, Brücken, Händler oder Dungeon-Zugänge in der Spielwelt frei.</div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Lore-Kompendium-Eintrag (Freischaltung)</span></div>
              <input type="text" class="ew-admin-input" id="qf-rew-lore" value="${escapeHtml(q.rewards?.lore || '')}" placeholder="Eintrag für die Wissens-Chronik des Spielers..." />
              <div class="config-field-hint">Wird nach Abschluss dauerhaft im Lore-Tagebuch des Spielers vermerkt.</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  _buildConsequenceAndLineageHTML(q, report) {
    const ancestors = questCatalogue.getPrerequisitesChain(q.id);
    const directUnlocks = questCatalogue.getDirectUnlocks(q.id);
    const allFollowups = questCatalogue.getFollowupTree(q.id);

    const statusBadgeClass = report.severity === 'critical'
      ? 'highlight-red'
      : (report.severity === 'warning' ? 'highlight-gold' : 'highlight-green');
    const statusText = report.severity === 'critical'
      ? 'Konflikt'
      : (report.severity === 'warning' ? 'Prüfen' : '✓ Valide');

    return `
      <div class="ew-admin-card-header" style="padding:10px 14px;">
        <div style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:14px;">🔍</span>
          <span class="card-title" style="font-size:12.5px;">Live-Prüfung</span>
          <span class="card-badge ${statusBadgeClass}" style="font-size:10px;padding:2px 6px;">${statusText}</span>
        </div>
        <button class="ew-admin-btn-icon" id="btn-close-inspector-col" title="Prüfung ausblenden (für maximale Formularbreite)" style="font-size:11px;width:22px;height:22px;">✕</button>
      </div>

      <div class="ew-admin-card-body quest-lineage-compact-body">
        <!-- 1. COMPACT STATUS TILES WITH CUSTOM EMBERWILD TOOLTIPS -->
        <div class="consequence-summary-grid">
          <!-- Tile 1: Status Wächter -->
          <div class="conseq-mini-tile sev-${report.severity} ew-tooltip-wrap">
            <span class="tile-icon">${report.severity === 'critical' ? '🛑' : (report.severity === 'warning' ? '⚠️' : '⚡')}</span>
            <div class="tile-meta">
              <b>${report.errors.length > 0 ? `${report.errors.length} Fehler` : (report.warnings.length > 0 ? `${report.warnings.length} Warnung(en)` : 'Kette intakt')}</b>
              <small>${report.consequences.length} Effekte</small>
            </div>
            <!-- Custom Tooltip -->
            <div class="ew-tooltip-box">
              <div class="ew-tt-title">Konsequenz-Wächter Details</div>
              ${report.errors.map((e) => `<div class="ew-tt-err">${escapeHtml(e)}</div>`).join('')}
              ${report.warnings.map((w) => `<div class="ew-tt-warn">${escapeHtml(w)}</div>`).join('')}
              ${report.consequences.map((c) => `<div class="ew-tt-info">${escapeHtml(c)}</div>`).join('')}
            </div>
          </div>

          <!-- Tile 2: Freischalt-Vorgänger -->
          <div class="conseq-mini-tile ew-tooltip-wrap">
            <span class="tile-icon">🔓</span>
            <div class="tile-meta">
              <b>${ancestors.length} Vorgänger</b>
              <small>Stufe ${q.minLevel || 1}+</small>
            </div>
            <div class="ew-tooltip-box">
              <div class="ew-tt-title">Freischalt-Kette (Vorfahren)</div>
              <div><b>Auslöser:</b> ${UNLOCK_TRIGGER_TYPES.find((t) => t.id === (q.unlockTrigger?.type || 'npc_talk'))?.label || 'NPC-Gespräch'}</div>
              <div><b>Start-NPC:</b> ${escapeHtml(q.giver || 'bram')} in ${escapeHtml(q.area || 'greyfields')}</div>
              <div style="margin-top:4px;border-top:1px solid rgba(255,255,255,0.1);padding-top:4px;">
                ${ancestors.length === 0 ? 'Start-Quest (Wurzel) ohne Vorbedingungen' : ancestors.map((a, i) => `${i + 1}. ${escapeHtml(questCatalogue.getTitle(a))} (${escapeHtml(a.id)})`).join('<br>')}
              </div>
            </div>
          </div>

          <!-- Tile 3: Nachfolger-Kette -->
          <div class="conseq-mini-tile ew-tooltip-wrap">
            <span class="tile-icon">🚀</span>
            <div class="tile-meta">
              <b>${directUnlocks.length} Folge-Quests</b>
              <small>${allFollowups.length} Nachfolger gesamt</small>
            </div>
            <div class="ew-tooltip-box">
              <div class="ew-tt-title">Freigeschaltete Nachfolger</div>
              <div><b>Direkt nach dieser Quest:</b></div>
              ${directUnlocks.length === 0 ? 'Endpunkt der Reihe' : directUnlocks.map((f) => `${escapeHtml(questCatalogue.getTitle(f))} (${escapeHtml(f.id)})`).join('<br>')}
              ${allFollowups.length > directUnlocks.length ? `<div style="margin-top:4px;font-size:10px;opacity:0.8;">+ ${allFollowups.length - directUnlocks.length} weitere nachgelagerte Quests</div>` : ''}
            </div>
          </div>

          <!-- Tile 4: Welt-Konsequenzen & Belohnungen -->
          <div class="conseq-mini-tile ew-tooltip-wrap">
            <span class="tile-icon">🌍</span>
            <div class="tile-meta">
              <b>${(q.worldChanges || []).length} Welt-Änderungen</b>
              <small>${q.rewards?.gold || 0} Gold · ${q.rewards?.xp || 0} XP</small>
            </div>
            <div class="ew-tooltip-box">
              <div class="ew-tt-title">Welt-Effekte & Belohnungen</div>
              <div><b>Welt-Flags:</b> ${(q.worldChanges || []).length > 0 ? escapeHtml(q.worldChanges.join(', ')) : 'Keine'}</div>
              <div><b>Item:</b> ${q.rewards?.item ? `${escapeHtml(q.rewards.item.name || q.rewards.item.id)}` : 'Kein festes Item'}</div>
              <div><b>Resonanz:</b> +${q.rewards?.vaelithResonance || 0} Vaelith</div>
            </div>
          </div>
        </div>

        <!-- 2. STREAMLINED STEM TRACE (COMPACT LINEAGE LIST) -->
        <div class="compact-lineage-flow">
          <div class="compact-flow-header">
            <span>Stammbaum-Pfad</span>
            <small style="color:var(--ew-text-muted);">Klick zum Wechseln</small>
          </div>
          <div class="compact-flow-nodes">
            ${ancestors.map((anc) => `
              <div class="flow-node ancestor" data-jump-quest="${escapeHtml(anc.id)}" title="Zu Vorgänger-Quest springen">
                <span class="node-bullet">⬅️</span>
                <span class="node-title">${escapeHtml(questCatalogue.getTitle(anc))}</span>
              </div>
            `).join('')}
            <div class="flow-node active">
              <span class="node-bullet">🎯</span>
              <span class="node-title">${escapeHtml(questCatalogue.getTitle(q))} <small>(Aktiv)</small></span>
            </div>
            ${directUnlocks.map((fu) => `
              <div class="flow-node followup" data-jump-quest="${escapeHtml(fu.id)}" title="Zu Folge-Quest springen">
                <span class="node-bullet">➔</span>
                <span class="node-title">${escapeHtml(questCatalogue.getTitle(fu))}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ===========================================================================
  // VIEW 2: INTERACTIVE VISUAL QUEST BOARD (STORYBOARD & NODE GRAPH)
  // ===========================================================================

  _renderQuestBoardView(parent) {
    const quests = this._getFilteredQuests();
    const boardContainer = document.createElement('div');
    boardContainer.className = 'ew-admin-card quest-board-card';

    // Group quests into columns based on `this.boardGroupBy`
    const columns = this._computeBoardColumns(quests);

    boardContainer.innerHTML = `
      <div class="ew-admin-card-header">
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
          <div class="card-title">Interaktives Quest-Board & Beziehungs-Netzwerk</div>
          <div class="backup-filter-pills">
            <span style="font-size:11.5px;color:var(--ew-text-muted);margin-right:4px;">Gruppieren nach:</span>
            <button class="backup-pill ${this.boardGroupBy === 'act' ? 'active' : ''}" data-groupby="act">Story-Akten (I–VI)</button>
            <button class="backup-pill ${this.boardGroupBy === 'kind' ? 'active' : ''}" data-groupby="kind">Kategorien</button>
            <button class="backup-pill ${this.boardGroupBy === 'level' ? 'active' : ''}" data-groupby="level">Stufen / Leveln</button>
            <button class="backup-pill ${this.boardGroupBy === 'civilization' ? 'active' : ''}" data-groupby="civilization">Zivilisationen</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <button class="ew-admin-btn ${this.boardLinkMode ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} small" id="btn-toggle-board-link">
            ${this.boardLinkMode
              ? (this.boardLinkSourceId ? `Ziel-Quest wählen (Start: ${this.boardLinkSourceId})...` : 'Verknüpfungs-Modus AKTIV (1. Vorgänger klicken)')
              : 'Quests am Board miteinander verknüpfen'}
          </button>
        </div>
      </div>

      <div class="quest-board-legend">
        <span><b>Board-Steuerung:</b> Klicke auf eine Quest-Karte, um ihren gesamten <b>Vorfahren-Pfad (Gold)</b> und <b>Freischalt-Baum (Grün)</b> hervorzuheben. Doppelklick öffnet die Quest im Detail-Editor. Im <b>Verknüpfungs-Modus</b> klickst du nacheinander zwei Quests an, um sie zu verbinden oder zu trennen.</span>
      </div>

      <div class="quest-board-viewport" id="quest-board-viewport">
        <svg class="quest-board-svg-layer" id="quest-board-svg"></svg>
        <div class="quest-board-columns-wrap" id="quest-board-columns">
          ${columns.map((col) => `
            <div class="quest-board-column" data-col-id="${escapeHtml(col.id)}">
              <div class="quest-board-col-header">
                <div class="col-title">${escapeHtml(questCatalogue.getTitle(col))}</div>
                <span class="col-count">${col.quests.length} Quests</span>
              </div>
              <div class="quest-board-col-body">
                ${col.quests.map((q) => this._renderBoardNodeCardHTML(q)).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    parent.appendChild(boardContainer);

    // Draw SVG dependency curves after layout mounts
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this._drawBoardSvgConnections(boardContainer));
    }
  }

  _computeBoardColumns(quests) {
    if (this.boardGroupBy === 'kind') {
      return QUEST_KINDS.map((k) => ({
        id: k.id,
        title: k.label,
        quests: quests.filter((q) => q.kind === k.id),
      }));
    }
    if (this.boardGroupBy === 'level') {
      const brackets = [
        { id: 'lvl_1_5', title: 'Stufe 1 – 5 (Einstieg & Heimat)', min: 1, max: 5 },
        { id: 'lvl_6_12', title: 'Stufe 6 – 12 (Wendelauen & Archiv)', min: 6, max: 12 },
        { id: 'lvl_13_22', title: 'Stufe 13 – 22 (Unterwelt & Resonanz)', min: 13, max: 22 },
        { id: 'lvl_23_35', title: 'Stufe 23 – 35 (Vaelith-Netzwerk)', min: 23, max: 35 },
        { id: 'lvl_36_plus', title: 'Stufe 36+ (Meister & Neues Zeitalter)', min: 36, max: 999 },
      ];
      return brackets.map((b) => ({
        id: b.id,
        title: b.title,
        quests: quests.filter((q) => {
          const lvl = q.minLevel || 1;
          return lvl >= b.min && lvl <= b.max;
        }),
      }));
    }
    if (this.boardGroupBy === 'civilization') {
      const civs = [
        { id: 'oberwelt', title: 'Oberwelt (Sonnenglanz)' },
        { id: 'unterwelt', title: 'Unterwelt (Tiefenglut)' },
        { id: 'vaelith', title: 'Vaelith-Geflecht' },
        { id: 'both', title: 'Vereinte Reiche' },
      ];
      return civs.map((c) => ({
        id: c.id,
        title: c.title,
        quests: quests.filter((q) => (q.civilization || 'oberwelt') === c.id),
      }));
    }
    // Default: by Story Act (I - VI)
    return STORY_ACTS.map((act) => ({
      id: `act_${act.id}`,
      title: act.title,
      quests: quests.filter((q) => Number(q.act || 1) === act.id),
    }));
  }

  _renderBoardNodeCardHTML(q) {
    const isSelected = q.id === this.selectedQuestId;
    const isLinkSource = this.boardLinkMode && this.boardLinkSourceId === q.id;
    const ancestors = this.selectedQuestId ? questCatalogue.getPrerequisitesChain(this.selectedQuestId).map((a) => a.id) : [];
    const followups = this.selectedQuestId ? questCatalogue.getFollowupTree(this.selectedQuestId).map((f) => f.id) : [];

    let relationClass = '';
    if (isSelected) relationClass = 'node-selected';
    else if (ancestors.includes(q.id)) relationClass = 'node-ancestor';
    else if (followups.includes(q.id)) relationClass = 'node-followup';

    const kindDef = QUEST_KINDS.find((k) => k.id === q.kind) || QUEST_KINDS[1];
    const unlocks = questCatalogue.getDirectUnlocks(q.id);

    return `
      <div class="quest-board-node ${relationClass} ${isLinkSource ? 'link-source' : ''}"
           id="board-node-${escapeHtml(q.id)}"
           data-board-quest-id="${escapeHtml(q.id)}">
        <div class="board-node-header" style="border-left: 3px solid ${kindDef.color};">
          <span class="board-node-title">${escapeHtml(questCatalogue.getTitle(q))}</span>
          <span class="board-node-lvl">St.${q.minLevel || 1}</span>
        </div>
        <div class="board-node-meta">
          <span>${escapeHtml(q.questline || 'Questreihe')}</span>
          <span>${escapeHtml(q.area || 'greyfields')}</span>
        </div>
        <div class="board-node-summary">${escapeHtml(q.summary || '')}</div>
        <div class="board-node-ports">
          <span class="port-in" title="Vorbedingungen: ${(q.requires || []).join(', ') || 'Keine'}">
            ${(q.requires || []).length} Vorbed.
          </span>
          <span class="port-out" title="Schaltet frei: ${unlocks.map((u) => u.title).join(', ') || 'Keine'}">
            ${unlocks.length} Folge ➡️
          </span>
        </div>
        <div class="board-node-actions">
          <button class="ew-admin-btn ew-admin-btn-small btn-board-edit" data-quest-id="${escapeHtml(q.id)}">Im Editor öffnen</button>
        </div>
      </div>
    `;
  }

  _drawBoardSvgConnections(boardContainer) {
    const svg = boardContainer.querySelector('#quest-board-svg');
    const viewport = boardContainer.querySelector('#quest-board-viewport');
    if (!svg || !viewport) return;

    const vpRect = viewport.getBoundingClientRect();
    svg.setAttribute('width', Math.max(viewport.scrollWidth, vpRect.width));
    svg.setAttribute('height', Math.max(viewport.scrollHeight, vpRect.height));

    const quests = this._getFilteredQuests();
    const ancestors = this.selectedQuestId ? new Set(questCatalogue.getPrerequisitesChain(this.selectedQuestId).map((a) => a.id)) : new Set();
    const followups = this.selectedQuestId ? new Set(questCatalogue.getFollowupTree(this.selectedQuestId).map((f) => f.id)) : new Set();

    let pathsHtml = `
      <defs>
        <marker id="arrow-default" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill="rgba(222, 180, 100, 0.45)" />
        </marker>
        <marker id="arrow-gold" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
          <path d="M0,1 L8,4.5 L0,8 Z" fill="#f5cd70" />
        </marker>
        <marker id="arrow-green" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
          <path d="M0,1 L8,4.5 L0,8 Z" fill="#4ade80" />
        </marker>
      </defs>
    `;

    for (const q of quests) {
      const targetEl = boardContainer.querySelector(`#board-node-${CSS.escape(q.id)}`);
      if (!targetEl) continue;
      const tRect = targetEl.getBoundingClientRect();

      for (const reqId of (q.requires || [])) {
        const sourceEl = boardContainer.querySelector(`#board-node-${CSS.escape(reqId)}`);
        if (!sourceEl) continue;
        const sRect = sourceEl.getBoundingClientRect();

        const x1 = sRect.right - vpRect.left + viewport.scrollLeft;
        const y1 = sRect.top + sRect.height / 2 - vpRect.top + viewport.scrollTop;
        const x2 = tRect.left - vpRect.left + viewport.scrollLeft;
        const y2 = tRect.top + tRect.height / 2 - vpRect.top + viewport.scrollTop;

        const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
        const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

        let stroke = 'rgba(222, 180, 100, 0.32)';
        let width = '1.8';
        let marker = 'url(#arrow-default)';

        if (q.id === this.selectedQuestId || (ancestors.has(q.id) && ancestors.has(reqId))) {
          stroke = '#f5cd70';
          width = '3.0';
          marker = 'url(#arrow-gold)';
        } else if (reqId === this.selectedQuestId || (followups.has(q.id) && (followups.has(reqId) || reqId === this.selectedQuestId))) {
          stroke = '#4ade80';
          width = '3.0';
          marker = 'url(#arrow-green)';
        }

        pathsHtml += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" marker-end="${marker}" />`;
      }
    }

    svg.innerHTML = pathsHtml;
  }

  // ===========================================================================
  // CONSEQUENCE CONFIRMATION MODAL BEFORE SAVE / DELETE
  // ===========================================================================

  _renderConsequenceConfirmationModal(pending) {
    const { mode, report } = pending;
    const isDelete = mode === 'delete';
    const overlay = document.createElement('div');
    overlay.className = 'quest-consequence-modal-backdrop';

    overlay.innerHTML = `
      <div class="ew-admin-card quest-consequence-modal">
        <div class="ew-admin-card-header">
          <div class="card-title">
            ${isDelete ? `Konsequenz-Prüfung vor dem Löschen: "${escapeHtml(this.draftQuest?.title)}"` : `Konsequenz-Prüfung vor dem Speichern: "${escapeHtml(this.draftQuest?.title)}"`}
          </div>
          <span class="card-badge ${report.canProceed ? 'highlight-gold' : 'highlight-red'}">
            ${report.canProceed ? 'Bestätigung erforderlich' : 'Speichern blockiert'}
          </span>
        </div>
        <div class="ew-admin-card-body">
          <p style="font-size:13px;color:var(--ew-text-secondary);margin-top:0;">
            Der Quest-Architekt hat alle Abhängigkeiten, Questreihen und Welt-Auswirkungen geprüft:
          </p>

          ${report.errors.length > 0 ? `
            <div class="consequence-list errors" style="margin-bottom:12px;">
              ${report.errors.map((e) => `<div class="conseq-item error">${escapeHtml(e)}</div>`).join('')}
            </div>
          ` : ''}

          ${report.warnings.length > 0 ? `
            <div class="consequence-list warnings" style="margin-bottom:12px;">
              ${report.warnings.map((w) => `<div class="conseq-item warning">${escapeHtml(w)}</div>`).join('')}
            </div>
          ` : ''}

          <div class="consequence-list infos">
            ${report.consequences.map((c) => `<div class="conseq-item info">${escapeHtml(c)}</div>`).join('')}
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
            <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-cancel-consequence">Abbrechen & weiter bearbeiten</button>
            ${report.canProceed ? `
              <button class="ew-admin-btn ew-admin-btn-primary" id="btn-confirm-consequence" style="${isDelete ? 'background:#b91c1c;border-color:#f87171;' : ''}">
                ${isDelete ? 'Konsequenzen akzeptieren & endgültig löschen' : '✓ Konsequenzen bestätigen & jetzt speichern'}
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
    return overlay;
  }

  // ===========================================================================
  // EVENT BINDING & REAL-TIME SYNC
  // ===========================================================================

  _bindGlobalEvents(root) {
    // View mode switchers
    root.querySelector('#btn-view-editor')?.addEventListener('click', () => {
      this.viewMode = 'editor';
      this.render();
    });
    root.querySelector('#btn-view-board')?.addEventListener('click', () => {
      this.viewMode = 'board';
      this.render();
    });

    // Create / Duplicate / Export
    const onNewQuest = () => {
      this._createNewQuestDraft();
      this.viewMode = 'editor';
      this.render();
      G.ui?.toast?.('Neuer Quest-Entwurf angelegt.', 2.5);
    };
    root.querySelector('#btn-new-quest')?.addEventListener('click', onNewQuest);
    root.querySelector('#btn-cat-new-quest')?.addEventListener('click', onNewQuest);
    root.querySelector('#btn-empty-new-quest')?.addEventListener('click', onNewQuest);

    root.querySelector('#btn-duplicate-quest')?.addEventListener('click', () => {
      if (!this.draftQuest) return;
      const copy = JSON.parse(JSON.stringify(this.draftQuest));
      copy.id = `${copy.id}_copy_${Date.now().toString().slice(-3)}`;
      copy.title = `${copy.title} (Kopie)`;
      copy.title_de = copy.title;
      this.draftQuest = copy;
      this.selectedQuestId = copy.id;
      this.isNewQuest = true;
      this.render();
      G.ui?.toast?.('Quest als neuer Entwurf dupliziert.', 2.5);
    });

    root.querySelector('#btn-export-quests')?.addEventListener('click', () => {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(baseQuests(), null, 2));
      const a = document.createElement('a');
      a.setAttribute('href', dataStr);
      a.setAttribute('download', `Emberwild_QuestCatalogue_${Date.now()}.json`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      G.ui?.toast?.('Gesamter Quest-Katalog als JSON exportiert.', 3.0);
    });

    // Filters
    root.querySelector('#quest-search-input')?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.render();
    });
    root.querySelector('#quest-filter-act')?.addEventListener('change', (e) => {
      this.filterAct = e.target.value;
      this.render();
    });
    root.querySelector('#quest-filter-kind')?.addEventListener('change', (e) => {
      this.filterKind = e.target.value;
      this.render();
    });
    root.querySelector('#quest-filter-civ')?.addEventListener('change', (e) => {
      this.filterCiv = e.target.value;
      this.render();
    });

    // Column Toggle Maximizers
    root.querySelector('#btn-toggle-sidebar')?.addEventListener('click', () => {
      this.showSidebar = !this.showSidebar;
      this.render();
    });
    root.querySelector('#btn-toggle-inspector')?.addEventListener('click', () => {
      this.showInspector = !this.showInspector;
      this.render();
    });
    root.querySelector('#btn-close-inspector-col')?.addEventListener('click', () => {
      this.showInspector = false;
      this.render();
    });

    // Jump to NPC Architect from Quest Giver / Turn-in
    root.querySelector('#btn-jump-to-giver-npc')?.addEventListener('click', (e) => {
      const npcId = e.currentTarget.getAttribute('data-npc-id');
      if (npcId && this.dashboard) {
        this.dashboard.go('figuren', npcId);
      }
    });

    // Tree Folder Toggles (In-place DOM toggle to preserve scrollbar position & avoid flicker)
    root.querySelectorAll('[data-toggle-tree]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const nodeId = el.getAttribute('data-toggle-tree');
        if (!nodeId) return;
        const group = el.closest('[data-tree-node]');
        const children = group?.querySelector(':scope > .quest-tree-folder-children');
        const chevron = el.querySelector('.tree-chevron');
        if (this.expandedNodes.has(nodeId)) {
          this.expandedNodes.delete(nodeId);
          if (children) {
            children.classList.remove('open');
            children.classList.add('closed');
          }
          if (chevron) {
            chevron.classList.remove('open');
          }
        } else {
          this.expandedNodes.add(nodeId);
          if (children) {
            children.classList.remove('closed');
            children.classList.add('open');
          }
          if (chevron) {
            chevron.classList.add('open');
          }
        }
      });
    });

    // Toggle All Tree Nodes button (In-place batch toggle)
    root.querySelector('#btn-toggle-all-tree')?.addEventListener('click', () => {
      const allFolders = Array.from(root.querySelectorAll('[data-tree-node]')).map((n) => n.getAttribute('data-tree-node')).filter(Boolean);
      const shouldClose = this.expandedNodes.size >= allFolders.length;
      if (shouldClose) {
        this.expandedNodes.clear();
        root.querySelectorAll('.quest-tree-folder-children').forEach((c) => {
          c.classList.remove('open');
          c.classList.add('closed');
        });
        root.querySelectorAll('.tree-chevron').forEach((ch) => ch.classList.remove('open'));
      } else {
        allFolders.forEach((id) => this.expandedNodes.add(id));
        root.querySelectorAll('.quest-tree-folder-children').forEach((c) => {
          c.classList.remove('closed');
          c.classList.add('open');
        });
        root.querySelectorAll('.tree-chevron').forEach((ch) => ch.classList.add('open'));
      }
    });

    // Sidebar quest selection (Tree file items)
    root.querySelectorAll('.quest-tree-file-item, .quest-list-item').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-quest-id');
        if (id) {
          this._selectQuestForEdit(id);
          this.render();
        }
      });
    });

    // Lineage jump links
    root.querySelectorAll('[data-jump-quest]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-jump-quest');
        if (id && questCatalogue.get(id)) {
          this._selectQuestForEdit(id);
          this.render();
        }
      });
    });

    // Form section filter tabs
    root.querySelectorAll('.quest-section-tabs .backup-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeFormSection = btn.getAttribute('data-sec') || 'all';
        this.render();
      });
    });

    // Live Form Inputs -> Sync Draft & Refresh Consequence Panel
    this._bindFormInputs(root);

    // Board controls
    root.querySelectorAll('[data-groupby]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.boardGroupBy = btn.getAttribute('data-groupby') || 'act';
        this.render();
      });
    });

    root.querySelector('#btn-toggle-board-link')?.addEventListener('click', () => {
      this.boardLinkMode = !this.boardLinkMode;
      this.boardLinkSourceId = null;
      this.render();
    });

    root.querySelectorAll('.quest-board-node').forEach((node) => {
      node.addEventListener('click', (e) => {
        if (e.target.closest('.btn-board-edit')) return;
        const clickedId = node.getAttribute('data-board-quest-id');
        if (!clickedId) return;

        if (this.boardLinkMode) {
          if (!this.boardLinkSourceId) {
            this.boardLinkSourceId = clickedId;
            this.render();
          } else if (this.boardLinkSourceId !== clickedId) {
            const targetQuest = questCatalogue.get(clickedId);
            const alreadyLinked = targetQuest?.requires?.includes(this.boardLinkSourceId);
            if (alreadyLinked) {
              questCatalogue.unlinkQuests(this.boardLinkSourceId, clickedId);
              G.ui?.toast?.(`Verknüpfung getrennt: ${this.boardLinkSourceId} ↛ ${clickedId}`, 3.0);
            } else {
              // Check cycle before linking
              const testDraft = JSON.parse(JSON.stringify(targetQuest));
              testDraft.requires = [...(testDraft.requires || []), this.boardLinkSourceId];
              const rep = questCatalogue.analyzeConsequences(testDraft, 'save');
              if (!rep.canProceed) {
                G.ui?.toast?.(`Verknüpfung abgelehnt: ${rep.errors[0]}`, 4.0);
              } else {
                questCatalogue.linkQuests(this.boardLinkSourceId, clickedId);
                G.ui?.toast?.(`Quests verknüpft: "${this.boardLinkSourceId}" schaltet nun "${clickedId}" frei!`, 3.5);
              }
            }
            this.boardLinkSourceId = null;
            this._selectQuestForEdit(clickedId);
            this.render();
          }
        } else {
          this._selectQuestForEdit(clickedId);
          this.render();
        }
      });
    });

    root.querySelectorAll('.btn-board-edit').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const qId = btn.getAttribute('data-quest-id');
        if (qId) {
          this._selectQuestForEdit(qId);
          this.viewMode = 'editor';
          this.render();
        }
      });
    });

    // Save & Delete Consequence Modal Triggers
    root.querySelector('#btn-request-save-quest')?.addEventListener('click', () => {
      if (!this.draftQuest) return;
      const report = questCatalogue.analyzeConsequences(this.draftQuest, 'save');
      this.pendingAction = { mode: 'save', report };
      this.render();
    });

    root.querySelector('#btn-request-delete-quest')?.addEventListener('click', () => {
      if (!this.draftQuest) return;
      const report = questCatalogue.analyzeConsequences(this.draftQuest, 'delete');
      this.pendingAction = { mode: 'delete', report };
      this.render();
    });

    root.querySelector('#btn-cancel-consequence')?.addEventListener('click', () => {
      this.pendingAction = null;
      this.render();
    });

    root.querySelector('#btn-confirm-consequence')?.addEventListener('click', () => {
      if (!this.pendingAction || !this.draftQuest) return;
      if (this.pendingAction.mode === 'save') {
        this.draftQuest.lastModified = Date.now();
        const repCb = root.querySelector('#qf-replay-allowed');
        if (repCb) this.draftQuest.replayAllowed = repCb.checked;
        questCatalogue.saveQuest(this.draftQuest);
        this.selectedQuestId = this.draftQuest.id;
        this.isNewQuest = false;
        this.pendingAction = null;
        G.audio?.play?.('ui_confirm');
        G.ui?.toast?.(`✓ Quest "${this.draftQuest.title}" erfolgreich im Katalog gespeichert!`, 3.5);
        this.render();
      } else if (this.pendingAction.mode === 'delete') {
        const delTitle = this.draftQuest.title;
        questCatalogue.deleteQuest(this.draftQuest.id, true);
        this.pendingAction = null;
        const remaining = baseQuests();
        if (remaining.length > 0) {
          this._selectQuestForEdit(remaining[0].id);
        } else {
          this.selectedQuestId = null;
          this.draftQuest = null;
        }
        G.audio?.play?.('ui_close');
        G.ui?.toast?.(`Quest "${delTitle}" gelöscht und Folge-Ketten bereinigt.`, 3.5);
        this.render();
      }
    });
  }

  _bindFormInputs(root) {
    const q = this.draftQuest;
    if (!q) return;

    const refreshLiveMonitor = () => {
      const rightCol = root.querySelector('.quest-consequence-sidebar-card');
      if (rightCol) {
        const rep = questCatalogue.analyzeConsequences(q, 'save');
        rightCol.innerHTML = this._buildConsequenceAndLineageHTML(q, rep);
        rightCol.querySelectorAll('[data-jump-quest]').forEach((el) => {
          el.addEventListener('click', () => {
            const id = el.getAttribute('data-jump-quest');
            if (id && questCatalogue.get(id)) {
              this._selectQuestForEdit(id);
              this.render();
            }
          });
        });
      }
    };

    const bindVal = (sel, cb) => {
      const el = root.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', (e) => {
        cb(e.target.value);
        refreshLiveMonitor();
      });
      el.addEventListener('change', (e) => {
        cb(e.target.value);
        refreshLiveMonitor();
      });
    };

    bindVal('#qf-id', (v) => { q.id = v.trim(); });
    bindVal('#qf-questline', (v) => { q.questline = v; });
    bindVal('#qf-kind', (v) => { q.kind = v; });
    bindVal('#qf-act', (v) => { q.act = parseInt(v, 10) || 1; });
    bindVal('#qf-chapter', (v) => { q.chapter = parseInt(v, 10) || 1; });
    bindVal('#qf-civ', (v) => { q.civilization = v; });
    bindVal('#qf-min-lvl', (v) => { q.minLevel = parseInt(v, 10) || 1; });
    bindVal('#qf-rec-lvl', (v) => { q.recommendedLevel = parseInt(v, 10) || 1; });
    bindVal('#qf-giver', (v) => { q.giver = v; });
    bindVal('#qf-turnin', (v) => { q.turnIn = v; });
    bindVal('#qf-area', (v) => { q.area = v; });

    // Replay allowed toggle
    const repCb = root.querySelector('#qf-replay-allowed');
    if (repCb) {
      repCb.addEventListener('change', (e) => {
        q.replayAllowed = e.target.checked;
      });
    }

    // Unlock trigger
    bindVal('#qf-trigger-type', (v) => {
      q.unlockTrigger = q.unlockTrigger || {};
      q.unlockTrigger.type = v;
      q.autoStart = v === 'auto';
    });
    bindVal('#qf-trigger-item', (v) => {
      q.unlockTrigger = q.unlockTrigger || {};
      q.unlockTrigger.requiredItem = v.trim();
    });
    bindVal('#qf-trigger-res', (v) => {
      q.unlockTrigger = q.unlockTrigger || {};
      q.unlockTrigger.requiredResonance = parseInt(v, 10) || 0;
    });

    // Add / remove prerequisite quest
    root.querySelector('#btn-add-req-quest')?.addEventListener('click', () => {
      const sel = root.querySelector('#qf-add-req-select');
      const val = sel?.value;
      if (val && !q.requires.includes(val)) {
        q.requires.push(val);
        this.render();
      }
    });

    root.querySelectorAll('.btn-remove-req').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rId = btn.getAttribute('data-req-id');
        q.requires = (q.requires || []).filter((id) => id !== rId);
        this.render();
      });
    });

    // Texts
    bindVal('#qf-title-de', (v) => { q.title_de = v; q.title = v; });
    bindVal('#qf-title-en', (v) => { q.title_en = v; });
    bindVal('#qf-summary-de', (v) => { q.summary_de = v; q.summary = v; });
    bindVal('#qf-summary-en', (v) => { q.summary_en = v; });
    bindVal('#qf-desc-de', (v) => { q.description_de = v; q.description = v; });
    bindVal('#qf-complete-text', (v) => { q.completeText = v; });

    // Objectives
    root.querySelector('#btn-add-objective')?.addEventListener('click', () => {
      q.objectives = q.objectives || [];
      const nextIdx = q.objectives.length + 1;
      q.objectives.push({
        id: `step_${nextIdx}`,
        type: 'kill',
        target: 'ghoulDrowned',
        count: 5,
        area: q.area || 'greyfields',
        level: 1,
        text: `Aufgabenschritt #${nextIdx}`,
        text_de: `Aufgabenschritt #${nextIdx}`,
      });
      this.render();
    });

    root.querySelectorAll('.btn-remove-obj').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-obj-idx'), 10);
        q.objectives.splice(idx, 1);
        this.render();
      });
    });

    root.querySelectorAll('.qf-obj-type').forEach((el) => {
      el.addEventListener('change', (e) => {
        const idx = parseInt(el.getAttribute('data-obj-idx'), 10);
        if (q.objectives[idx]) q.objectives[idx].type = e.target.value;
        refreshLiveMonitor();
      });
    });
    root.querySelectorAll('.qf-obj-target').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = parseInt(el.getAttribute('data-obj-idx'), 10);
        if (q.objectives[idx]) q.objectives[idx].target = e.target.value.trim();
        refreshLiveMonitor();
      });
    });
    root.querySelectorAll('.qf-obj-count').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = parseInt(el.getAttribute('data-obj-idx'), 10);
        if (q.objectives[idx]) q.objectives[idx].count = Math.max(1, parseInt(e.target.value, 10) || 1);
        refreshLiveMonitor();
      });
    });
    root.querySelectorAll('.qf-obj-area').forEach((el) => {
      el.addEventListener('change', (e) => {
        const idx = parseInt(el.getAttribute('data-obj-idx'), 10);
        if (q.objectives[idx]) q.objectives[idx].area = e.target.value;
        refreshLiveMonitor();
      });
    });
    root.querySelectorAll('.qf-obj-text').forEach((el) => {
      el.addEventListener('input', (e) => {
        const idx = parseInt(el.getAttribute('data-obj-idx'), 10);
        if (q.objectives[idx]) {
          q.objectives[idx].text = e.target.value;
          q.objectives[idx].text_de = e.target.value;
        }
        refreshLiveMonitor();
      });
    });

    // Rewards
    bindVal('#qf-rew-xp', (v) => { q.rewards.xp = Math.max(0, parseInt(v, 10) || 0); });
    bindVal('#qf-rew-gold', (v) => { q.rewards.gold = Math.max(0, parseInt(v, 10) || 0); });
    bindVal('#qf-rew-item', (v) => {
      if (!v) {
        q.rewards.item = null;
      } else {
        const found = itemCatalogue.get(v);
        q.rewards.item = found ? { id: found.id, name: found.name, rarity: found.rarity, slot: found.slot } : { id: v, name: v };
      }
    });
    bindVal('#qf-rew-res', (v) => { q.rewards.vaelithResonance = Math.max(0, parseInt(v, 10) || 0); });
    bindVal('#qf-rew-buff', (v) => { q.rewards.buff = v.trim(); });
    bindVal('#qf-rew-lore', (v) => { q.rewards.lore = v; });
    bindVal('#qf-world-changes', (v) => {
      q.worldChanges = v.split(',').map((s) => s.trim()).filter(Boolean);
    });
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
