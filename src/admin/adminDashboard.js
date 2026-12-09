/**
 * Emberwild Admin Suite & Governance Dashboard.
 * Master administrative backoffice adhering 100% to Emberwild's visual standards.
 * Features:
 *  - Versioned File System & Data Backup Manager
 *  - Detailed User & Account Management (Roles, Attributes, Permissions, Sanctions)
 *  - Server Settings & Dual-Engine Toggle (Legacy vs. Ember)
 *  - Live Event Console & Debugger
 */

import { UI_ICONS, attachTooltip } from '../ui/uiKit.js';
import { AdminTodoModule } from './modules/todoBoard.js';
import { AdminBackupModule } from './modules/backupManager.js';
import { AdminUserModule } from './modules/userManager.js';
import { AdminLiveDashboardModule } from './modules/liveDashboard.js';
import { AdminServerConfigModule } from './modules/serverConfig.js';
import { AdminQuestEditorModule } from './modules/questEditor.js';
import { AdminNpcEditorModule } from './modules/npcEditor.js';
import { AdminItemManagerModule } from './modules/itemManager.js';
import { AdminDungeonEditorModule } from './modules/dungeonEditor.js';
import { authManager } from '../auth/authManager.js';
import { verifyEngineState } from '../engine/verification.js';
import { G } from '../core/G.js';

export class AdminDashboard {
  constructor() {
    this.open = false;
    this.container = null;
    this.activeTab = 'dashboard';
    this.modules = new Map();
    this.statusTimer = null;
    this.isStandalone = false;
  }

  init(options = {}) {
    this.isStandalone = !!options.standalone;
    this._injectStyles();
    this._createDOM();
    this._initModules();
    this._bindGlobalKeybinds();
    if (this.isStandalone) {
      this.toggle(true);
    }
  }

  _injectStyles() {
    if (!document.getElementById('ew-workshop-studio-styles')) {
      const wsLink = document.createElement('link');
      wsLink.id = 'ew-workshop-studio-styles';
      wsLink.rel = 'stylesheet';
      wsLink.href = 'src/ui/styles/workshop.css?v=175';
      document.head.appendChild(wsLink);
    }
    if (document.getElementById('ew-admin-dashboard-styles')) return;
    const link = document.createElement('link');
    link.id = 'ew-admin-dashboard-styles';
    link.rel = 'stylesheet';
    link.href = 'src/ui/styles/adminDashboard.css?v=176';
    document.head.appendChild(link);
  }

  _createDOM() {
    if (this.container) return;

    const overlay = document.createElement('div');
    overlay.className = 'ew-admin-overlay';
    overlay.id = 'admin-dashboard-overlay';
    overlay.style.display = 'none';

    overlay.innerHTML = `
      <div class="ew-admin-window full-screen">
        <!-- Fixed Header -->
        <div class="ew-admin-header">
          <div class="ew-admin-branding">
            <div class="ew-admin-crest-icon">${UI_ICONS.shield || '🛡️'}</div>
            <div>
              <div class="ew-admin-title">EMBERWILD · HERRSCHAFTS- & ADMIN-SUITE</div>
              <div class="ew-admin-subtitle" id="admin-header-subtitle">Zentrales Steuerzentrum · Vollflächiges System-Dashboard</div>
            </div>
          </div>

          <div class="ew-admin-header-center"></div>

          <div class="ew-admin-header-actions">
            <a href="index.html" class="ew-admin-btn ew-admin-btn-secondary" id="btn-launch-game" style="text-decoration: none; display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; font-size: 12px; margin-right: 8px; color: #ffe49e; border-color: rgba(245, 205, 112, 0.4);">
              <span>🎮 Spiel starten</span>
            </a>
            <div class="admin-clock-badge" id="admin-live-clock">--:--:--</div>
            <button class="ew-admin-btn-icon" id="btn-close-admin-panel" title="Schließen (Esc / F9)">${UI_ICONS.close || '✕'}</button>
          </div>
        </div>

        <!-- Main Body: Fixed Left Sidebar + Viewport -->
        <div class="ew-admin-body-layout">
          <!-- Fixed Left Sidebar -->
          <div class="ew-admin-sidebar">
            <div class="ew-sidebar-menu">
              <button class="ew-sidebar-item active" data-tab="dashboard">
                <span class="side-icon">📊</span>
                <span class="side-label">Live-Dashboard & Logs</span>
              </button>
              <button class="ew-sidebar-item" data-tab="todos">
                <span class="side-icon">📋</span>
                <span class="side-label">Aufgaben & Ideen-Board</span>
              </button>
              <button class="ew-sidebar-item" data-tab="backup">
                <span class="side-icon">${UI_ICONS.save || '💾'}</span>
                <span class="side-label">Datensicherung & Backups</span>
              </button>
              <button class="ew-sidebar-item" data-tab="users">
                <span class="side-icon">${UI_ICONS.users || '👥'}</span>
                <span class="side-label">Benutzerverwaltung & Spieler</span>
              </button>
              <button class="ew-sidebar-item" data-tab="server">
                <span class="side-icon">${UI_ICONS.gear || '⚙️'}</span>
                <span class="side-label">Server & Engine-Konfiguration</span>
              </button>
              <button class="ew-sidebar-item" data-tab="quests">
                <span class="side-icon">📜</span>
                <span class="side-label">Quest-Editor & Story-Board</span>
              </button>
              <button class="ew-sidebar-item" data-tab="npcs">
                <span class="side-icon">👤</span>
                <span class="side-label">NPC- & Seelen-Architekt</span>
              </button>
              <button class="ew-sidebar-item" data-tab="items">
                <span class="side-icon">📦</span>
                <span class="side-label">Item-Manager & Relikte</span>
              </button>
              <button class="ew-sidebar-item" data-tab="dungeons">
                <span class="side-icon">🏰</span>
                <span class="side-label">Dungeon-Editor & 3D-Studio</span>
              </button>
            </div>

            <!-- Sidebar User Session Footer -->
            <div class="ew-sidebar-footer">
              <div class="sidebar-user-pill" id="sidebar-user-pill-btn" style="cursor: pointer;" title="Klicken, um Benutzernamen zu ändern">
                <div class="sidebar-user-avatar" id="sidebar-user-avatar">A</div>
                <div class="sidebar-user-meta">
                  <div class="sidebar-user-name" id="sidebar-user-name">Admin</div>
                  <div class="sidebar-user-role" id="sidebar-user-role">Herrscher</div>
                </div>
                <span style="font-size: 11px; color: var(--ew-gold-main); margin-left: auto;">✏️</span>
              </div>
            </div>
          </div>

          <!-- Main Scrollable Content Viewport -->
          <div class="ew-admin-content-viewport" id="admin-viewport"></div>
        </div>

        <!-- Fixed Footer Status Bar -->
        <div class="ew-admin-footer">
          <div class="footer-left-stats" id="admin-footer-left">
            <span style="display:inline-flex;align-items:center;gap:6px;">
              <span class="admin-engine-status-pill" id="admin-engine-status-pill" style="font-size:11px;padding:2px 8px;">EmberEngine v2.0</span>
            </span>
            <span>·</span>
            <span>Welt: <b id="footer-world-name">Emberwatch</b></span>
            <span>·</span>
            <span>Entitäten: <b id="footer-stat-entities">0</b></span>
            <span>·</span>
            <span>VRAM: <b id="footer-stat-geoms">0</b> Geometrien</span>
            <span>·</span>
            <span>Draw Calls: <b id="footer-stat-calls">0</b></span>
          </div>
          <div class="footer-right-hints">
            <span>Tasten: <b>F9 / ESC</b> Schließen · <b>F2</b> Overlay</span>
            <span>·</span>
            <span class="ew-admin-badge live-indicator" id="admin-tick-badge" style="font-size:11px;padding:2px 8px;margin-left:6px;">● 60Hz FIXED KERNEL</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.container = overlay;

    // Header close button
    overlay.querySelector('#btn-close-admin-panel')?.addEventListener('click', () => this.toggle(false));

    // Navigation tab switching
    overlay.querySelectorAll('.ew-sidebar-item').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const tab = tabBtn.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });

    // Sidebar user rename action
    overlay.querySelector('#sidebar-user-pill-btn')?.addEventListener('click', () => {
      const cur = authManager.getCurrentUser();
      const currentName = cur?.username || 'Admin';
      const newName = prompt('Benutzernamen ändern (z. B. Liath):', currentName);
      if (newName && newName.trim() && newName.trim() !== currentName) {
        const trimmed = newName.trim();
        if (cur) {
          cur.username = trimmed;
          authManager._saveUsers?.();
          authManager._saveSession?.();
          this._updateHeaderAndFooter();
          G.events?.emit?.('user:updated', cur);
          G.ui?.toast?.(`Benutzername erfolgreich zu "${trimmed}" geändert!`, 3.0);
        }
      }
    });
  }

  _initModules() {
    this.modules.set('dashboard', new AdminLiveDashboardModule(this));
    this.modules.set('todos', new AdminTodoModule(this));
    this.modules.set('backup', new AdminBackupModule(this));
    this.modules.set('users', new AdminUserModule(this));
    this.modules.set('server', new AdminServerConfigModule(this));
    this.modules.set('quests', new AdminQuestEditorModule(this));
    this.modules.set('npcs', new AdminNpcEditorModule(this));
    this.modules.set('items', new AdminItemManagerModule(this));
    this.modules.set('dungeons', new AdminDungeonEditorModule(this));
  }

  _bindGlobalKeybinds() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F9' || (e.ctrlKey && e.shiftKey && e.key === 'A')) {
        e.preventDefault();
        this.toggle();
      } else if (e.key === 'Escape' && this.open) {
        const drawer = this.container?.querySelector('#user-edit-drawer');
        if (drawer && drawer.style.display !== 'none') {
          drawer.style.display = 'none';
        } else {
          this.toggle(false);
        }
      }
    });
  }

  toggle(forceState) {
    const nextState = forceState !== undefined ? forceState : !this.open;
    if (!nextState && this.isStandalone) {
      window.location.href = 'index.html';
      return;
    }
    if (nextState && !authManager.isAdmin() && !authManager.isEditor() && !authManager.hasPermission('canAccessAdmin')) {
      G.ui?.toast?.('Zugriff verweigert: Herrschafts- & Creator-Suite ist Administratoren und Architekten vorbehalten.', 3.0);
      return;
    }

    this.open = nextState;
    if (this.container) {
      this.container.style.display = this.open ? 'flex' : 'none';
      if (this.open) {
        G.audio?.play?.('ui_open');
        this._updateHeaderAndFooter();
        this._startStatusTimer();
        this.switchTab(this.activeTab);
      } else {
        G.audio?.play?.('ui_close');
        this._stopStatusTimer();
        if (this.modules.has(this.activeTab)) {
          this.modules.get(this.activeTab).unmount?.();
        }
      }
    }
  }

  _startStatusTimer() {
    this._stopStatusTimer();
    this.statusTimer = setInterval(() => {
      if (this.open) this._updateHeaderAndFooter();
    }, 1000);
  }

  _stopStatusTimer() {
    if (this.statusTimer) {
      clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
  }

  _updateHeaderAndFooter() {
    if (!this.container) return;

    // Live clock
    const clockEl = this.container.querySelector('#admin-live-clock');
    if (clockEl) {
      clockEl.textContent = new Date().toLocaleTimeString('de-DE');
    }

    // Engine pill
    const ver = verifyEngineState();
    const pill = this.container.querySelector('#admin-engine-status-pill');
    if (pill) {
      pill.textContent = `${ver.engineName} ${ver.engineVersion} ${ver.mismatch ? '⚠️ Mismatch' : '✓'}`;
      pill.style.borderColor = ver.mismatch ? '#f87171' : (ver.isCleanRoom ? '#4ade80' : '#f5cd70');
      pill.style.color = ver.mismatch ? '#f87171' : (ver.isCleanRoom ? '#4ade80' : '#ffe49e');
    }

    // User in sidebar
    const curUser = authManager.getCurrentUser();
    const sideName = this.container.querySelector('#sidebar-user-name');
    const sideRole = this.container.querySelector('#sidebar-user-role');
    const sideAvatar = this.container.querySelector('#sidebar-user-avatar');
    if (curUser) {
      if (sideName) sideName.textContent = curUser.discord?.globalName || curUser.username;
      if (sideRole) sideRole.textContent = curUser.role === 'admin' ? 'Herrscher' : 'Abenteurer';
      if (sideAvatar) {
        if (curUser.discord?.avatar) {
          sideAvatar.innerHTML = `<img src="${curUser.discord.avatar}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;" />`;
        } else {
          sideAvatar.textContent = (curUser.username || 'A')[0].toUpperCase();
        }
      }
    }

    // Footer telemetry stats
    const fWorld = this.container.querySelector('#footer-world-name');
    const fGeoms = this.container.querySelector('#footer-stat-geoms');
    const fCalls = this.container.querySelector('#footer-stat-calls');
    const fEntities = this.container.querySelector('#footer-stat-entities');

    if (fWorld) {
      fWorld.textContent = G.world?.id || G.world?.area?.name || 'Emberwatch';
    }
    const rInfo = G.renderer?.info;
    if (rInfo) {
      if (fGeoms) fGeoms.textContent = `${rInfo.memory?.geometries || 0}`;
      if (fCalls) fCalls.textContent = `${rInfo.render?.calls || 0}`;
    }
    if (fEntities) {
      const monCount = G.monsters?.list?.length || 0;
      const npcCount = G.npcs?.list?.length || 0;
      fEntities.textContent = `${monCount + npcCount} (${monCount} M / ${npcCount} NPC)`;
    }
  }

  switchTab(tabKey) {
    if (this.modules.has(this.activeTab) && this.activeTab !== tabKey) {
      this.modules.get(this.activeTab).unmount?.();
    }

    this.activeTab = tabKey;
    const viewport = this.container?.querySelector('#admin-viewport');
    if (!viewport) return;

    // Highlight active sidebar item
    this.container.querySelectorAll('.ew-sidebar-item').forEach((btn) => {
      const isMatch = btn.getAttribute('data-tab') === tabKey;
      btn.classList.toggle('active', isMatch);
    });

    viewport.innerHTML = '';

    if (this.modules.has(tabKey)) {
      this.modules.get(tabKey).mount(viewport);
    }
  }
}

export const adminDashboard = new AdminDashboard();
