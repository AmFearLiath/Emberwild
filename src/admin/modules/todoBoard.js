/**
 * Emberwild Admin Suite: Master ToDo, Ideas & Concept Board Module.
 * High-end Dark-Fantasy project and concept management system.
 *
 * Features:
 *  - Dual View: Dynamic Kanban Board & High-Density Table List
 *  - Categorization (Engine, Quests, UI, Items, Audio, Concepts, Multiplayer)
 *  - Priority Tiers (Low, Normal, High, Urgent, Masterpiece)
 *  - Interactive Checklist System per Task
 *  - Tagging & Real-Time Filtering
 *  - Full Server Sync (/api/admin/todos) + LocalStorage offline-first fallback
 *  - Pre-seeded with Vaelith roadmap milestones & community concepts
 */

import { UI_ICONS, attachTooltip } from '../../ui/uiKit.js';
import { G } from '../../core/G.js';
import { authManager } from '../../auth/authManager.js';

const CATEGORIES = [
  { id: 'all', label: 'Alle Kategorien', icon: '✨', color: '#f5cd70' },
  { id: 'concepts', label: 'Konzepte & Gimmicks', icon: '💡', color: '#c38bff' },
  { id: 'engine', label: 'Engine & 3D-Studio', icon: '⚙️', color: '#56ccf2' },
  { id: 'ui', label: 'UI & Web-Portal', icon: '🖥️', color: '#6fcf97' },
  { id: 'quests', label: 'Quests & Lore', icon: '📜', color: '#f2994a' },
  { id: 'items', label: 'Items & Balance', icon: '📦', color: '#eb5757' },
  { id: 'audio', label: 'Audio & Atmosphäre', icon: '🎵', color: '#bb6bd9' },
  { id: 'multiplayer', label: 'Multiplayer & Server', icon: '🌐', color: '#2d9cdb' },
];

const PRIORITIES = [
  { id: 'masterpiece', label: 'Meisterwerk', icon: '👑', color: '#ffd700', bg: 'rgba(255, 215, 0, 0.15)' },
  { id: 'urgent', label: 'Dringend', icon: '🔥', color: '#ff4d4d', bg: 'rgba(255, 77, 77, 0.15)' },
  { id: 'high', label: 'Hoch', icon: '⚡', color: '#ff9900', bg: 'rgba(255, 153, 0, 0.15)' },
  { id: 'normal', label: 'Normal', icon: '🔷', color: '#56ccf2', bg: 'rgba(86, 204, 242, 0.12)' },
  { id: 'low', label: 'Niedrig', icon: '☕', color: '#999999', bg: 'rgba(150, 150, 150, 0.1)' },
];

const COLUMNS = [
  { id: 'idea', title: 'Ideen & Notizen', icon: '💡', badgeColor: '#c38bff' },
  { id: 'planned', title: 'Geplant & Vorbereitet', icon: '📋', badgeColor: '#56ccf2' },
  { id: 'in_progress', title: 'In Arbeit', icon: '⚡', badgeColor: '#ff9900' },
  { id: 'review', title: 'Review & Feinpolishing', icon: '🔍', badgeColor: '#f2994a' },
  { id: 'done', title: 'Erledigt & Vollbracht', icon: '🏆', badgeColor: '#6fcf97' },
];

export class AdminTodoModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;
    this.todos = [];
    this.activeView = 'kanban'; // 'kanban' | 'list'
    this.searchQuery = '';
    this.categoryFilter = 'all';
    this.priorityFilter = 'all';
    this.currentEditingId = null;
    this.isLoading = false;
  }

  mount(containerEl) {
    this.container = containerEl;
    this._injectStyles();
    this.loadTodos().then(() => this.render());
  }

  unmount() {
    this.container = null;
  }

  _injectStyles() {
    if (document.getElementById('ew-todo-board-styles')) return;
    const style = document.createElement('style');
    style.id = 'ew-todo-board-styles';
    style.textContent = `
      .ew-todo-board-wrap {
        display: flex;
        flex-direction: column;
        height: 100%;
        gap: 16px;
        color: #e0dacf;
      }
      .ew-todo-header-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
        background: linear-gradient(180deg, rgba(28,24,20,0.85) 0%, rgba(18,15,12,0.95) 100%);
        border: 1px solid rgba(245, 205, 112, 0.2);
        border-radius: 8px;
        padding: 12px 18px;
        box-shadow: 0 4px 16px rgba(0,0,0,0.5);
      }
      .ew-todo-stats-row {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 13px;
      }
      .ew-todo-stat-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: rgba(0,0,0,0.4);
        padding: 4px 10px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.08);
      }
      .ew-todo-stat-pill b {
        color: #f5cd70;
      }
      .ew-todo-controls {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .ew-todo-input {
        background: rgba(10, 8, 7, 0.75);
        border: 1px solid rgba(245, 205, 112, 0.25);
        color: #f0eae1;
        padding: 6px 12px;
        border-radius: 5px;
        font-size: 13px;
        outline: none;
        transition: border-color 0.2s;
      }
      .ew-todo-input:focus {
        border-color: #f5cd70;
        box-shadow: 0 0 8px rgba(245, 205, 112, 0.3);
      }
      .ew-todo-select {
        background: rgba(10, 8, 7, 0.85);
        border: 1px solid rgba(245, 205, 112, 0.25);
        color: #f0eae1;
        padding: 6px 10px;
        border-radius: 5px;
        font-size: 12px;
        outline: none;
        cursor: pointer;
      }
      .ew-todo-view-toggle {
        display: inline-flex;
        background: rgba(0,0,0,0.5);
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.1);
        overflow: hidden;
      }
      .ew-todo-view-btn {
        background: none;
        border: none;
        color: #a89f91;
        padding: 6px 12px;
        font-size: 12px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: background 0.2s, color 0.2s;
      }
      .ew-todo-view-btn.active {
        background: rgba(245, 205, 112, 0.2);
        color: #ffe3a0;
        font-weight: 600;
      }
      /* Kanban Columns */
      .ew-kanban-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(240px, 1fr));
        gap: 14px;
        overflow-x: auto;
        flex: 1;
        padding-bottom: 8px;
        align-items: flex-start;
      }
      .ew-kanban-col {
        background: rgba(18, 15, 13, 0.82);
        border: 1px solid rgba(245, 205, 112, 0.15);
        border-radius: 8px;
        display: flex;
        flex-direction: column;
        max-height: calc(100vh - 220px);
        box-shadow: 0 4px 14px rgba(0,0,0,0.4);
      }
      .ew-kanban-col-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        border-bottom: 1px solid rgba(255,255,255,0.08);
        background: rgba(0,0,0,0.25);
        font-weight: 600;
        font-size: 13px;
        letter-spacing: 0.5px;
      }
      .ew-kanban-col-count {
        background: rgba(0,0,0,0.4);
        padding: 2px 7px;
        border-radius: 10px;
        font-size: 11px;
        color: #d6cbba;
        border: 1px solid rgba(255,255,255,0.1);
      }
      .ew-kanban-col-body {
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow-y: auto;
        flex: 1;
      }
      /* Task Card */
      .ew-todo-card {
        background: linear-gradient(180deg, rgba(32, 27, 22, 0.95) 0%, rgba(22, 19, 16, 0.95) 100%);
        border: 1px solid rgba(245, 205, 112, 0.16);
        border-radius: 7px;
        padding: 12px;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        gap: 8px;
        transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s;
        position: relative;
      }
      .ew-todo-card:hover {
        transform: translateY(-2px);
        border-color: rgba(245, 205, 112, 0.45);
        box-shadow: 0 6px 18px rgba(0,0,0,0.6);
      }
      .ew-todo-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .ew-todo-cat-badge {
        font-size: 10px;
        padding: 2px 7px;
        border-radius: 4px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .ew-todo-prio-badge {
        font-size: 11px;
        padding: 2px 6px;
        border-radius: 4px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .ew-todo-card-title {
        font-size: 13.5px;
        font-weight: 600;
        color: #f7eedf;
        line-height: 1.35;
      }
      .ew-todo-card-desc {
        font-size: 11.5px;
        color: #a89e90;
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .ew-todo-card-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        color: #8c8273;
        margin-top: 4px;
        border-top: 1px solid rgba(255,255,255,0.06);
        padding-top: 6px;
      }
      .ew-todo-tags-wrap {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .ew-todo-tag-pill {
        background: rgba(245, 205, 112, 0.08);
        border: 1px solid rgba(245, 205, 112, 0.18);
        color: #e5d4b8;
        font-size: 10px;
        padding: 1px 6px;
        border-radius: 3px;
      }
      .ew-todo-chk-progress {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        color: #6fcf97;
      }
      /* Quick movement buttons on hover */
      .ew-todo-card-moves {
        display: none;
        position: absolute;
        bottom: 6px;
        right: 8px;
        gap: 4px;
      }
      .ew-todo-card:hover .ew-todo-card-moves {
        display: flex;
      }
      .ew-todo-move-btn {
        background: rgba(0,0,0,0.6);
        border: 1px solid rgba(245, 205, 112, 0.3);
        color: #ffe3a0;
        font-size: 10px;
        border-radius: 3px;
        padding: 1px 5px;
        cursor: pointer;
      }
      .ew-todo-move-btn:hover {
        background: rgba(245, 205, 112, 0.3);
      }
      /* List View */
      .ew-todo-table-wrap {
        background: rgba(18, 15, 13, 0.85);
        border: 1px solid rgba(245, 205, 112, 0.2);
        border-radius: 8px;
        overflow: auto;
        flex: 1;
      }
      .ew-todo-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
      }
      .ew-todo-table th {
        background: rgba(0,0,0,0.4);
        padding: 10px 14px;
        text-align: left;
        color: #f5cd70;
        border-bottom: 1px solid rgba(245, 205, 112, 0.25);
      }
      .ew-todo-table td {
        padding: 10px 14px;
        border-bottom: 1px solid rgba(255,255,255,0.06);
      }
      .ew-todo-table tr:hover td {
        background: rgba(245, 205, 112, 0.05);
      }
      /* Modal Editor Drawer */
      .ew-todo-modal {
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.75);
        backdrop-filter: blur(4px);
        z-index: 1050;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .ew-todo-modal-box {
        background: linear-gradient(180deg, #1e1915 0%, #120f0d 100%);
        border: 1px solid rgba(245, 205, 112, 0.35);
        border-radius: 10px;
        width: 100%;
        max-width: 680px;
        max-height: 90vh;
        overflow-y: auto;
        padding: 24px;
        box-shadow: 0 10px 40px rgba(0,0,0,0.8);
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .ew-todo-modal-title {
        font-family: var(--ew-font-title, 'Cinzel', serif);
        font-size: 18px;
        color: #f5cd70;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .ew-todo-field-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .ew-todo-field-label {
        font-size: 11.5px;
        font-weight: 600;
        text-transform: uppercase;
        color: #d1c4b2;
      }
      .ew-todo-checklist-item {
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(0,0,0,0.25);
        padding: 6px 10px;
        border-radius: 4px;
        border: 1px solid rgba(255,255,255,0.05);
      }
      .ew-todo-checklist-item.done span {
        text-decoration: line-through;
        color: #888;
      }
    `;
    document.head.appendChild(style);
  }

  async loadTodos() {
    this.isLoading = true;
    try {
      const res = await fetch('/api/admin/todos');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.todos)) {
          this.todos = data.todos;
          localStorage.setItem('vaelith_admin_todos', JSON.stringify(this.todos));
          return;
        }
      }
    } catch (e) {
      // offline / standalone mode fallback
    }

    // Fallback: check localStorage
    try {
      const cached = localStorage.getItem('vaelith_admin_todos');
      if (cached) {
        this.todos = JSON.parse(cached);
        if (Array.isArray(this.todos) && this.todos.length > 0) return;
      }
    } catch (e) {}

    // Seed default tasks and concepts if empty
    this.todos = this._getDefaultSeeds();
    this._saveLocal();
  }

  _saveLocal() {
    try {
      localStorage.setItem('vaelith_admin_todos', JSON.stringify(this.todos));
    } catch (e) {}
  }

  async saveTodo(item) {
    item.updatedAt = new Date().toISOString();
    if (!item.id) {
      item.id = 'todo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      item.createdAt = item.updatedAt;
      this.todos.unshift(item);
    } else {
      const idx = this.todos.findIndex((t) => t.id === item.id);
      if (idx >= 0) this.todos[idx] = item;
      else this.todos.unshift(item);
    }

    this._saveLocal();

    // Sync with server if accessible
    try {
      await fetch(`/api/admin/todos/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
    } catch (e) {}
  }

  async deleteTodo(id) {
    this.todos = this.todos.filter((t) => t.id !== id);
    this._saveLocal();
    try {
      await fetch(`/api/admin/todos/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) {}
  }

  _getDefaultSeeds() {
    return [
      {
        id: 'todo_seed_texture_designer',
        title: 'Modularer Textur- & Fassadendesigner im 3D-Studio',
        description:
          'Spieler erhalten modulare Grundflächen (Wand, Tür, Fenster, Giebel, Dach, Boden) und können mit vordefinierten Elementen (Holzbalken, Putz, Fachwerk, Mauerwerk) eigene Texturen gestalten. Mit Ebenen-Editor, Ebenen-Gruppierung, Rotation und freier Skalierung.',
        category: 'concepts',
        priority: 'masterpiece',
        status: 'idea',
        tags: ['3D-Studio', 'Fassaden', 'Ebenen-Editor', 'Texturen', 'Kreativmodus'],
        checklist: [
          { id: 'chk_1', text: 'Grundflächen-Raster (512x512 Canvas) mit UV-Mapping', done: false },
          { id: 'chk_2', text: 'Modulare Bauelement-Bibliothek (Balken, Mauersteine, Putz, Ornamente)', done: false },
          { id: 'chk_3', text: 'Ebenen-Verwaltung mit Gruppierung, Transparenz & Mischmodi', done: false },
          { id: 'chk_4', text: 'Ebenen-Rotation, Skalierung & Spiegelung per Gizmo/Controls', done: false },
          { id: 'chk_5', text: 'Export als dynamische Textur in WebGL Material-Pipeline', done: false },
        ],
        assigneeRole: 'builder',
        author: 'Emberwild Architect',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'todo_seed_char_selector',
        title: 'Spieler- & Charakterauswahl für Web-Tools & Marktplatz',
        description:
          'Auswahl des aktiven Spielers und Helden im Header/Profil zur Verknüpfung mit Handwerksrechnern, Ausrüstungsplanern und dem Auktionshaus.',
        category: 'ui',
        priority: 'high',
        status: 'planned',
        tags: ['Webportal', 'Profil', 'Ausrüstung', 'Held'],
        checklist: [
          { id: 'chk_c1', text: 'Dropdown im Profil-Header für aktive Helden', done: false },
          { id: 'chk_c2', text: 'Verknüpfung mit lokalem / Server-Savegame', done: true },
          { id: 'chk_c3', text: 'Attribut-Vorschau (Leben, Stufe, Mana, Ausrüstung)', done: false },
        ],
        assigneeRole: 'all',
        author: 'Vaelith Core',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'todo_seed_live_market',
        title: 'Live-Marktplatz mit Rohstoff- & Handwerksrechner',
        description:
          'Interaktiver Handelsplatz für Handwerker und Alchemisten. Mit Gewinnmargen-Rechner, Rohstoffbedarfs-Kalkulator und aktuellen Handelsrichtwerten.',
        category: 'concepts',
        priority: 'high',
        status: 'planned',
        tags: ['Wirtschaft', 'Marktplatz', 'Rechner', 'Handwerk'],
        checklist: [
          { id: 'chk_m1', text: 'Preistabellen für Erze, Holz, Kräuter & Essenzen', done: false },
          { id: 'chk_m2', text: 'Rezeptkalkulator für Tränke & Rüstungen', done: false },
        ],
        assigneeRole: 'all',
        author: 'Handelsgilde',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'todo_seed_world_map',
        title: 'Interaktive Vaelith-Weltkarte im Webportal',
        description:
          'Einbettung der Vaelith-Weltkarte mit umschaltbaren Layern für Zonen, Dungeons, Zufluchten, Erz-Vorkommen und Reisepunkte.',
        category: 'ui',
        priority: 'normal',
        status: 'idea',
        tags: ['Weltkarte', 'Zonen', 'Oberwelt', 'Schleier'],
        checklist: [
          { id: 'chk_w1', text: 'Karten-Viewer mit stufenlosem Zoom & Pan', done: false },
          { id: 'chk_w2', text: 'Pins für Zonen aus "The World"', done: false },
          { id: 'chk_w3', text: 'Umschaltung zwischen Oberwelt und Schleier/Unterwelt', done: false },
        ],
        assigneeRole: 'all',
        author: 'Kartograph',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'todo_seed_mana_potions',
        title: 'Mana-Trank Drops, Inventarslot & Action-Bar Hotkey',
        description:
          'Blaue Mana-Fläschchen droppen von Monstern, füllen 45% sofort + 30% über Zeit auf. Eigener symmetrischer Slot in der Action-Bar mit Taste E.',
        category: 'items',
        priority: 'urgent',
        status: 'done',
        tags: ['Kampf', 'HUD', 'Mana', 'Drops', 'Heilung'],
        checklist: [
          { id: 'chk_p1', text: 'Mana-Trank Drop-Logik in monster loot table', done: true },
          { id: 'chk_p2', text: 'Action Bar HUD Slot mit symmetrischem Saphir-Well', done: true },
          { id: 'chk_p3', text: 'Hotkey Taste E und Klick-Auslösung', done: true },
          { id: 'chk_p4', text: 'Vollständige Server-Savegame Speicherung', done: true },
        ],
        assigneeRole: 'player',
        author: 'Emberwild Combat',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'todo_seed_cloud_save',
        title: 'Cloud-Spielstand-Validierung & Rollen-Rechtesystem',
        description:
          'Zentrale Benutzerkonten in der Datenbank mit Server-Validierung der emberwild.v1 Savegames (Level, Gold, Stash, Inventar) gegen Cheats und Inkonsistenzen.',
        category: 'multiplayer',
        priority: 'urgent',
        status: 'done',
        tags: ['Server', 'Datenbank', 'Sicherheit', 'Savegame', 'Admin'],
        checklist: [
          { id: 'chk_s1', text: 'Server JSON Storage mit File-Locking', done: true },
          { id: 'chk_s2', text: 'Schema- & Attribut-Validierung auf dem Server', done: true },
          { id: 'chk_s3', text: 'Rollen-Berechtigungen (Admin, Editor, Builder, Player)', done: true },
          { id: 'chk_s4', text: 'Automatischer Cloud-Sync bei Änderungen', done: true },
        ],
        assigneeRole: 'admin',
        author: 'System Guardian',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'ew-admin-section ew-todo-board-wrap';

    // Filter todos
    const filtered = this.todos.filter((t) => {
      if (this.categoryFilter !== 'all' && t.category !== this.categoryFilter) return false;
      if (this.priorityFilter !== 'all' && t.priority !== this.priorityFilter) return false;
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        const inTitle = t.title?.toLowerCase().includes(q);
        const inDesc = t.description?.toLowerCase().includes(q);
        const inTags = t.tags?.some((tg) => tg.toLowerCase().includes(q));
        if (!inTitle && !inDesc && !inTags) return false;
      }
      return true;
    });

    // Counts
    const totalCount = this.todos.length;
    const inProgressCount = this.todos.filter((t) => t.status === 'in_progress').length;
    const doneCount = this.todos.filter((t) => t.status === 'done').length;
    const masterpieces = this.todos.filter((t) => t.priority === 'masterpiece').length;

    // Header bar with stats & controls
    const header = document.createElement('div');
    header.className = 'ew-todo-header-bar';
    header.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:22px;">📋</span>
          <div>
            <div style="font-size:15px;font-weight:700;color:#f5cd70;font-family:var(--ew-font-title, serif);">AUFGABEN-, IDEEN- & KONZEPT-BOARD</div>
            <div style="font-size:11.5px;color:#a89f91;">Zentrales Management für Spielmechaniken, 3D-Tools, Web-Gimmicks & Roadmaps</div>
          </div>
        </div>
        <div class="ew-todo-stats-row">
          <div class="ew-todo-stat-pill">Gesamt: <b>${totalCount}</b></div>
          <div class="ew-todo-stat-pill">In Arbeit: <b style="color:#ff9900;">${inProgressCount}</b></div>
          <div class="ew-todo-stat-pill">Erledigt: <b style="color:#6fcf97;">${doneCount}</b></div>
          <div class="ew-todo-stat-pill">👑 Meisterwerke: <b style="color:#ffd700;">${masterpieces}</b></div>
        </div>
      </div>

      <div class="ew-todo-controls">
        <input type="text" class="ew-todo-input" id="todo-search-input" placeholder="🔍 Suche (Titel, Tag, Idee)..." value="${this.searchQuery}" style="width:190px;">
        
        <select class="ew-todo-select" id="todo-category-select">
          ${CATEGORIES.map((c) => `<option value="${c.id}" ${this.categoryFilter === c.id ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}
        </select>

        <select class="ew-todo-select" id="todo-priority-select">
          <option value="all">Alle Prioritäten</option>
          ${PRIORITIES.map((p) => `<option value="${p.id}" ${this.priorityFilter === p.id ? 'selected' : ''}>${p.icon} ${p.label}</option>`).join('')}
        </select>

        <div class="ew-todo-view-toggle">
          <button class="ew-todo-view-btn ${this.activeView === 'kanban' ? 'active' : ''}" data-view="kanban">📊 Board</button>
          <button class="ew-todo-view-btn ${this.activeView === 'list' ? 'active' : ''}" data-view="list">📑 Liste</button>
        </div>

        <button class="ew-admin-btn ew-admin-btn-primary" id="btn-create-todo" style="padding:6px 14px;font-size:12px;">
          <span>+ Neuer Eintrag</span>
        </button>
      </div>
    `;
    root.appendChild(header);

    // Main content: Kanban or List
    if (this.activeView === 'kanban') {
      root.appendChild(this._renderKanbanView(filtered));
    } else {
      root.appendChild(this._renderListView(filtered));
    }

    this.container.appendChild(root);
    this._bindEvents(root);
  }

  _renderKanbanView(filteredTodos) {
    const grid = document.createElement('div');
    grid.className = 'ew-kanban-grid';

    COLUMNS.forEach((col) => {
      const colEl = document.createElement('div');
      colEl.className = 'ew-kanban-col';
      colEl.dataset.colId = col.id;

      const colTodos = filteredTodos.filter((t) => t.status === col.id);

      colEl.innerHTML = `
        <div class="ew-kanban-col-head" style="border-top: 3px solid ${col.badgeColor};">
          <span style="display:flex;align-items:center;gap:6px;">
            <span>${col.icon}</span>
            <span>${col.title}</span>
          </span>
          <span class="ew-kanban-col-count">${colTodos.length}</span>
        </div>
        <div class="ew-kanban-col-body" data-col-target="${col.id}"></div>
      `;

      const body = colEl.querySelector('.ew-kanban-col-body');
      colTodos.forEach((item) => {
        body.appendChild(this._renderCard(item));
      });

      grid.appendChild(colEl);
    });

    return grid;
  }

  _renderCard(item) {
    const card = document.createElement('div');
    card.className = 'ew-todo-card';
    card.dataset.todoId = item.id;

    const catObj = CATEGORIES.find((c) => c.id === item.category) || CATEGORIES[1];
    const prioObj = PRIORITIES.find((p) => p.id === item.priority) || PRIORITIES[3];

    // Checklist count
    const chkTotal = Array.isArray(item.checklist) ? item.checklist.length : 0;
    const chkDone = chkTotal ? item.checklist.filter((c) => c.done).length : 0;

    // Next / prev status for fast move
    const curIdx = COLUMNS.findIndex((c) => c.id === item.status);
    const prevCol = curIdx > 0 ? COLUMNS[curIdx - 1] : null;
    const nextCol = curIdx < COLUMNS.length - 1 ? COLUMNS[curIdx + 1] : null;

    card.innerHTML = `
      <div class="ew-todo-card-head">
        <span class="ew-todo-cat-badge" style="background:${catObj.color}22;color:${catObj.color};border:1px solid ${catObj.color}44;">
          ${catObj.icon} ${catObj.label.split(' ')[0]}
        </span>
        <span class="ew-todo-prio-badge" style="background:${prioObj.bg};color:${prioObj.color};">
          ${prioObj.icon} ${prioObj.label}
        </span>
      </div>

      <div class="ew-todo-card-title">${this._escape(item.title)}</div>
      ${item.description ? `<div class="ew-todo-card-desc">${this._escape(item.description)}</div>` : ''}

      ${Array.isArray(item.tags) && item.tags.length ? `
        <div class="ew-todo-tags-wrap">
          ${item.tags.map((tg) => `<span class="ew-todo-tag-pill">#${this._escape(tg)}</span>`).join('')}
        </div>
      ` : ''}

      <div class="ew-todo-card-footer">
        <div>
          ${chkTotal > 0 ? `
            <span class="ew-todo-chk-progress" style="${chkDone === chkTotal ? 'color:#6fcf97;' : ''}">
              ✓ ${chkDone}/${chkTotal}
            </span>
          ` : `<span>${item.author || 'System'}</span>`}
        </div>
        <div style="font-size:10px;opacity:0.7;">
          ${item.updatedAt ? new Date(item.updatedAt).toLocaleDateString('de-DE') : ''}
        </div>
      </div>

      <div class="ew-todo-card-moves">
        ${prevCol ? `<button class="ew-todo-move-btn" data-move-to="${prevCol.id}" title="Zurück zu ${prevCol.title}">◀</button>` : ''}
        ${nextCol ? `<button class="ew-todo-move-btn" data-move-to="${nextCol.id}" title="Weiter zu ${nextCol.title}">▶</button>` : ''}
      </div>
    `;

    card.addEventListener('click', (e) => {
      const moveBtn = e.target.closest('.ew-todo-move-btn');
      if (moveBtn) {
        e.stopPropagation();
        const targetStatus = moveBtn.dataset.moveTo;
        item.status = targetStatus;
        this.saveTodo(item).then(() => this.render());
        return;
      }
      this.openModal(item.id);
    });

    return card;
  }

  _renderListView(filteredTodos) {
    const wrap = document.createElement('div');
    wrap.className = 'ew-todo-table-wrap';

    wrap.innerHTML = `
      <table class="ew-todo-table">
        <thead>
          <tr>
            <th style="width:40px;">Status</th>
            <th>Titel & Konzept</th>
            <th style="width:130px;">Kategorie</th>
            <th style="width:120px;">Priorität</th>
            <th style="width:110px;">Checkliste</th>
            <th style="width:140px;">Tags</th>
            <th style="width:90px;text-align:right;">Aktionen</th>
          </tr>
        </thead>
        <tbody>
          ${filteredTodos
            .map((item) => {
              const catObj = CATEGORIES.find((c) => c.id === item.category) || CATEGORIES[1];
              const prioObj = PRIORITIES.find((p) => p.id === item.priority) || PRIORITIES[3];
              const colObj = COLUMNS.find((c) => c.id === item.status) || COLUMNS[0];
              const chkTotal = Array.isArray(item.checklist) ? item.checklist.length : 0;
              const chkDone = chkTotal ? item.checklist.filter((c) => c.done).length : 0;

              return `
              <tr data-todo-id="${item.id}" style="cursor:pointer;">
                <td>
                  <span title="${colObj.title}" style="display:inline-flex;padding:3px 6px;border-radius:4px;font-size:11px;background:${colObj.badgeColor}22;color:${colObj.badgeColor};">
                    ${colObj.icon}
                  </span>
                </td>
                <td>
                  <div style="font-weight:600;color:#f7eedf;">${this._escape(item.title)}</div>
                  ${item.description ? `<div style="font-size:11px;color:#a89e90;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:380px;">${this._escape(item.description)}</div>` : ''}
                </td>
                <td>
                  <span style="color:${catObj.color};font-size:11px;font-weight:600;">${catObj.icon} ${catObj.label.split(' ')[0]}</span>
                </td>
                <td>
                  <span style="color:${prioObj.color};font-size:11px;display:inline-flex;align-items:center;gap:4px;">
                    ${prioObj.icon} ${prioObj.label}
                  </span>
                </td>
                <td>
                  ${chkTotal > 0 ? `<span style="font-size:11px;color:#6fcf97;">✓ ${chkDone}/${chkTotal}</span>` : `<span style="color:#666;font-size:11px;">—</span>`}
                </td>
                <td>
                  <div style="display:flex;gap:3px;flex-wrap:wrap;">
                    ${(item.tags || []).slice(0, 2).map((tg) => `<span class="ew-todo-tag-pill">#${this._escape(tg)}</span>`).join('')}
                    ${(item.tags || []).length > 2 ? `<span style="font-size:10px;color:#888;">+${item.tags.length - 2}</span>` : ''}
                  </div>
                </td>
                <td style="text-align:right;">
                  <button class="ew-admin-btn-icon btn-edit-todo" title="Bearbeiten" style="padding:2px 6px;font-size:12px;">✏️</button>
                  <button class="ew-admin-btn-icon btn-del-todo" title="Löschen" style="padding:2px 6px;font-size:12px;color:#ff6b6b;">🗑️</button>
                </td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;

    wrap.querySelectorAll('tbody tr').forEach((tr) => {
      const id = tr.dataset.todoId;
      tr.addEventListener('click', (e) => {
        if (e.target.closest('.btn-del-todo')) {
          e.stopPropagation();
          if (confirm('Diesen Eintrag wirklich löschen?')) {
            this.deleteTodo(id).then(() => this.render());
          }
          return;
        }
        this.openModal(id);
      });
    });

    return wrap;
  }

  _bindEvents(root) {
    // Search input
    const searchInput = root.querySelector('#todo-search-input');
    searchInput?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.trim();
      this.render();
      const newInp = this.container?.querySelector('#todo-search-input');
      if (newInp) {
        newInp.focus();
        newInp.selectionStart = newInp.selectionEnd = newInp.value.length;
      }
    });

    // Category filter
    root.querySelector('#todo-category-select')?.addEventListener('change', (e) => {
      this.categoryFilter = e.target.value;
      this.render();
    });

    // Priority filter
    root.querySelector('#todo-priority-select')?.addEventListener('change', (e) => {
      this.priorityFilter = e.target.value;
      this.render();
    });

    // View toggles
    root.querySelectorAll('.ew-todo-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeView = btn.dataset.view;
        this.render();
      });
    });

    // Create button
    root.querySelector('#btn-create-todo')?.addEventListener('click', () => {
      this.openModal(null);
    });
  }

  openModal(todoId) {
    const existing = todoId ? this.todos.find((t) => t.id === todoId) : null;
    const item = existing
      ? JSON.parse(JSON.stringify(existing))
      : {
          id: '',
          title: '',
          description: '',
          category: this.categoryFilter !== 'all' ? this.categoryFilter : 'concepts',
          priority: 'normal',
          status: 'idea',
          tags: [],
          checklist: [],
          assigneeRole: 'all',
          author: authManager.getCurrentUser()?.username || 'Admin',
        };

    const modal = document.createElement('div');
    modal.className = 'ew-todo-modal';
    modal.id = 'ew-todo-modal-dialog';

    modal.innerHTML = `
      <div class="ew-todo-modal-box">
        <div class="ew-todo-modal-title">
          <span>${item.id ? '✏️ Aufgabe / Konzept bearbeiten' : '✨ Neue Idee / Aufgabe erfassen'}</span>
          <button class="ew-admin-btn-icon" id="btn-close-todo-modal" style="font-size:16px;">✕</button>
        </div>

        <div class="ew-todo-field-group">
          <label class="ew-todo-field-label">Titel / Überschrift *</label>
          <input type="text" class="ew-todo-input" id="modal-todo-title" value="${this._escape(item.title)}" placeholder="z. B. Modularer Fassadendesigner..." style="font-size:14px;font-weight:600;">
        </div>

        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:12px;">
          <div class="ew-todo-field-group">
            <label class="ew-todo-field-label">Kategorie</label>
            <select class="ew-todo-select" id="modal-todo-category">
              ${CATEGORIES.filter((c) => c.id !== 'all').map((c) => `<option value="${c.id}" ${item.category === c.id ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}
            </select>
          </div>

          <div class="ew-todo-field-group">
            <label class="ew-todo-field-label">Priorität</label>
            <select class="ew-todo-select" id="modal-todo-priority">
              ${PRIORITIES.map((p) => `<option value="${p.id}" ${item.priority === p.id ? 'selected' : ''}>${p.icon} ${p.label}</option>`).join('')}
            </select>
          </div>

          <div class="ew-todo-field-group">
            <label class="ew-todo-field-label">Status / Spalte</label>
            <select class="ew-todo-select" id="modal-todo-status">
              ${COLUMNS.map((col) => `<option value="${col.id}" ${item.status === col.id ? 'selected' : ''}>${col.icon} ${col.title}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="ew-todo-field-group">
          <label class="ew-todo-field-label">Beschreibung & Konzept-Details</label>
          <textarea class="ew-todo-input" id="modal-todo-desc" rows="5" placeholder="Detaillierte Beschreibung, Mechanik, Architektur oder Ideen..." style="resize:vertical;font-family:inherit;line-height:1.45;">${this._escape(item.description || '')}</textarea>
        </div>

        <!-- Checklist -->
        <div class="ew-todo-field-group">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <label class="ew-todo-field-label">Checkliste & Meilensteine</label>
            <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-add-checklist-item" style="padding:2px 8px;font-size:11px;">+ Punkt hinzufügen</button>
          </div>
          <div id="modal-checklist-container" style="display:flex;flex-direction:column;gap:6px;max-height:160px;overflow-y:auto;padding-right:4px;">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- Tags -->
        <div class="ew-todo-field-group">
          <label class="ew-todo-field-label">Schlagwörter / Tags (Kommagetrennt)</label>
          <input type="text" class="ew-todo-input" id="modal-todo-tags" value="${(item.tags || []).join(', ')}" placeholder="z. B. 3D-Studio, Fassaden, HUD, Multiplayer">
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;border-top:1px solid rgba(255,255,255,0.08);padding-top:14px;">
          <div>
            ${item.id ? `<button class="ew-admin-btn ew-admin-btn-danger" id="btn-modal-delete-todo" style="padding:6px 14px;font-size:12px;">🗑️ Löschen</button>` : ''}
          </div>
          <div style="display:flex;gap:10px;">
            <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-modal-cancel" style="padding:6px 14px;font-size:12px;">Abbrechen</button>
            <button class="ew-admin-btn ew-admin-btn-primary" id="btn-modal-save" style="padding:6px 18px;font-size:12px;">💾 Speichern</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Checklist renderer inside modal
    const chkContainer = modal.querySelector('#modal-checklist-container');
    const renderChecklist = () => {
      chkContainer.innerHTML = '';
      if (!item.checklist || !item.checklist.length) {
        chkContainer.innerHTML = `<span style="font-size:11.5px;color:#777;font-style:italic;">Keine Meilensteine eingetragen. Klicke auf "+ Punkt hinzufügen".</span>`;
        return;
      }
      item.checklist.forEach((chk, idx) => {
        const row = document.createElement('div');
        row.className = `ew-todo-checklist-item ${chk.done ? 'done' : ''}`;
        row.innerHTML = `
          <input type="checkbox" ${chk.done ? 'checked' : ''} style="cursor:pointer;">
          <input type="text" class="ew-todo-input" value="${this._escape(chk.text)}" style="flex:1;padding:3px 8px;font-size:12px;background:none;border:none;">
          <button class="ew-admin-btn-icon btn-del-chk" title="Entfernen" style="font-size:12px;color:#ff6b6b;padding:2px 4px;">✕</button>
        `;

        row.querySelector('input[type="checkbox"]').addEventListener('change', (e) => {
          chk.done = e.target.checked;
          row.classList.toggle('done', chk.done);
        });

        row.querySelector('input[type="text"]').addEventListener('input', (e) => {
          chk.text = e.target.value;
        });

        row.querySelector('.btn-del-chk').addEventListener('click', () => {
          item.checklist.splice(idx, 1);
          renderChecklist();
        });

        chkContainer.appendChild(row);
      });
    };
    renderChecklist();

    modal.querySelector('#btn-add-checklist-item')?.addEventListener('click', () => {
      item.checklist = item.checklist || [];
      item.checklist.push({ id: 'chk_' + Date.now(), text: '', done: false });
      renderChecklist();
      const inputs = chkContainer.querySelectorAll('input[type="text"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    const closeModal = () => modal.remove();
    modal.querySelector('#btn-close-todo-modal')?.addEventListener('click', closeModal);
    modal.querySelector('#btn-modal-cancel')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    modal.querySelector('#btn-modal-save')?.addEventListener('click', async () => {
      const title = modal.querySelector('#modal-todo-title').value.trim();
      if (!title) {
        alert('Bitte gib einen Titel an!');
        modal.querySelector('#modal-todo-title').focus();
        return;
      }

      item.title = title;
      item.category = modal.querySelector('#modal-todo-category').value;
      item.priority = modal.querySelector('#modal-todo-priority').value;
      item.status = modal.querySelector('#modal-todo-status').value;
      item.description = modal.querySelector('#modal-todo-desc').value.trim();

      const rawTags = modal.querySelector('#modal-todo-tags').value;
      item.tags = rawTags
        .split(',')
        .map((s) => s.trim().replace(/^#/, ''))
        .filter(Boolean);

      // Filter empty checklist items
      item.checklist = (item.checklist || []).filter((c) => c.text && c.text.trim());

      await this.saveTodo(item);
      closeModal();
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`✓ Aufgabe "${item.title}" gespeichert!`, 3.0);
      this.render();
    });

    modal.querySelector('#btn-modal-delete-todo')?.addEventListener('click', async () => {
      if (confirm(`Möchtest du "${item.title}" wirklich löschen?`)) {
        await this.deleteTodo(item.id);
        closeModal();
        G.audio?.play?.('ui_close');
        G.ui?.toast?.('🗑️ Aufgabe gelöscht.', 2.5);
        this.render();
      }
    });
  }

  _escape(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

