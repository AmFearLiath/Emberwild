/**
 * Admin Suite: Comprehensive User & Character Management Module.
 * Full in-place page navigation (no popups / no modal drawers).
 * Embedded directly in the main viewport with fixed navigation, breadcrumbs,
 * 8 high-visibility tabs, paper-doll item inspector, spawner, quest manager,
 * and anti-cheat/error audit trails.
 */

import { UI_ICONS, attachTooltip } from '../../ui/uiKit.js';
import { authManager } from '../../auth/authManager.js';
import { G } from '../../core/G.js';
import { generate, RARITIES, RARITY } from '../../items/itemGen.js';
import { TYPES, SLOTS, BASES } from '../../data/items/bases.js';
import { QUESTS, QUEST_BY_ID } from '../../data/text/quests.js';
import { EQUIP_SLOTS, SLOT_LABELS } from '../../inventory/equipment.js';
import { makeCharacter, CLASSES } from '../../core/save.js';
import { questCatalogue, itemCatalogue, STORY_ACTS } from '../../core/catalog/index.js';
import { t } from '../../core/i18n.js';

const _t = (key, fallback, params = null) => {
  try {
    const res = t(key, params);
    return (res !== undefined && res !== key) ? res : fallback;
  } catch (e) {
    return fallback;
  }
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class AdminUserModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;
    this.users = [];
    this.filterRole = 'all';
    this.filterStatus = 'all';
    this.searchQuery = '';

    // Page view routing: 'list' (Übersicht) | 'detail' (Vollflächige Bearbeitungsseite)
    this.currentView = 'list';
    this.editingUser = null;
    this.activeEditTab = 'account';

    // Character Context & Selection
    this.userCharacters = [];
    this.selectedCharId = null;

    // Item Inspector State
    this.selectedItemSlot = null; // null | slot key e.g. 'weapon' | 'inv_0'
    this.selectedItem = null;

    // Quest & Catalogue Filters & Lineage State
    this.questFilter = 'all';
    this.questActFilter = 'all';
    this.questCivFilter = 'all';
    this.selectedCatalogQuestId = null;

    // Item Spawner Catalogue Browser State
    this.itemCategoryFilter = 'all';
    this.itemCivilizationFilter = 'all';
    this.itemSearchQuery = '';

    this._loadUsers();
  }

  _loadUsers() {
    if (typeof authManager._loadUsers === 'function') {
      authManager._loadUsers();
    }
    this.users = authManager.getAllUsers();
  }

  _saveUsers() {
    this._loadUsers();
  }

  mount(container) {
    this.container = container;
    this._loadUsers();
    this.render();
  }

  render() {
    if (!this.container) return;
    this._loadUsers();

    if (this.currentView === 'detail' && this.editingUser) {
      this._renderDetailPage();
    } else {
      this.currentView = 'list';
      this._renderListPage();
    }
  }

  // ---------------------------------------------------------------------------
  // VIEW 1: USER LIST PAGE (Die Benutzerübersicht im Hauptbereich)
  // ---------------------------------------------------------------------------

  _renderListPage() {
    const root = this.container;
    root.innerHTML = '';

    // 1. Clean, Compact Single-Row Toolbar with button styling and unified filters
    const toolbar = document.createElement('div');
    toolbar.className = 'ew-admin-toolbar ew-admin-toolbar-compact';
    toolbar.innerHTML = `
      <div class="ew-admin-toolbar-row">
        <div class="ew-admin-search-wrap ew-admin-search-wrap-compact">
          <span class="search-icon">${UI_ICONS.search || '🔍'}</span>
          <input type="text" class="ew-admin-search-input ew-admin-input-compact" placeholder="${_t('admin.users.search_placeholder', 'Benutzer, Discord, Held suchen...')}" value="${escapeHtml(this.searchQuery)}" id="user-search-input" />
        </div>
        <select class="ew-admin-select ew-admin-select-compact" id="filter-role-select">
          <option value="all" ${this.filterRole === 'all' ? 'selected' : ''}>${_t('admin.users.filter_all_roles', 'Alle Rollen')}</option>
          <option value="admin" ${this.filterRole === 'admin' ? 'selected' : ''}>👑 ${_t('admin.users.filter_admins', 'Administratoren')}</option>
          <option value="editor" ${this.filterRole === 'editor' ? 'selected' : ''}>📐 ${_t('admin.users.filter_editors', 'Editoren / Architekten')}</option>
          <option value="builder" ${this.filterRole === 'builder' ? 'selected' : ''}>🏰 ${_t('admin.users.filter_builders', 'Baumeister / Builder')}</option>
          <option value="moderator" ${this.filterRole === 'moderator' ? 'selected' : ''}>🛡️ ${_t('admin.users.filter_moderators', 'Moderatoren')}</option>
          <option value="player" ${this.filterRole === 'player' ? 'selected' : ''}>⚔️ ${_t('admin.users.filter_players', 'Spieler')}</option>
        </select>
        <select class="ew-admin-select ew-admin-select-compact" id="filter-status-select">
          <option value="all" ${this.filterStatus === 'all' ? 'selected' : ''}>${_t('admin.users.filter_all_status', 'Alle Status')}</option>
          <option value="active" ${this.filterStatus === 'active' ? 'selected' : ''}>🟢 ${_t('admin.users.filter_active', 'Aktiv')}</option>
          <option value="warned" ${this.filterStatus === 'warned' ? 'selected' : ''}>🟡 ${_t('admin.users.filter_warned', 'Verwarnt')}</option>
          <option value="banned" ${this.filterStatus === 'banned' ? 'selected' : ''}>🔴 ${_t('admin.users.filter_banned', 'Gesperrt (Bann)')}</option>
        </select>
        <span class="ew-admin-count-pill ew-admin-count-pill-compact" id="user-count-display">Lade Benutzer...</span>
        <button class="ew-admin-btn ew-admin-btn-primary small" id="btn-create-user" style="margin-left:auto;white-space:nowrap;">
          <span class="btn-icon">${UI_ICONS.plus || '+'}</span>
          <span>${_t('admin.users.btn_new_user', 'Neuer Benutzer')}</span>
        </button>
      </div>
    `;
    root.appendChild(toolbar);

    // 2. Direct Users Table Card (no clutter / no unstyled metric boxes blocking the view)
    const tableCard = document.createElement('div');
    tableCard.className = 'ew-admin-card';
    tableCard.innerHTML = `
      <div class="ew-admin-table-wrap">
        <table class="ew-admin-table">
          <thead>
            <tr>
              <th>${_t('admin.users.table_user', 'Benutzer & Identität')}</th>
              <th>${_t('admin.users.table_discord', 'Discord-Status')}</th>
              <th>${_t('admin.users.table_role', 'Rolle')}</th>
              <th>${_t('admin.users.table_status', 'Status')}</th>
              <th>${_t('admin.users.table_primary_hero', 'Primärer Held')}</th>
              <th>${_t('admin.users.table_characters', 'Konten / Chars')}</th>
              <th>${_t('admin.users.table_security', 'Sicherheit / Logs')}</th>
              <th>${_t('admin.users.table_last_login', 'Letzter Login')}</th>
              <th style="text-align: right;">${_t('admin.users.table_actions', 'Aktionen')}</th>
            </tr>
          </thead>
          <tbody id="user-table-body"></tbody>
        </table>
      </div>
    `;
    root.appendChild(tableCard);

    this._setupListEvents(root);
    this._renderTableBody();
  }

  _setupListEvents(root) {
    const searchInput = root.querySelector('#user-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase();
        this._renderTableBody();
      });
    }

    const roleSelect = root.querySelector('#filter-role-select');
    if (roleSelect) {
      roleSelect.addEventListener('change', (e) => {
        this.filterRole = e.target.value;
        this._renderTableBody();
      });
    }

    const statusSelect = root.querySelector('#filter-status-select');
    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        this.filterStatus = e.target.value;
        this._renderTableBody();
      });
    }

    const createBtn = root.querySelector('#btn-create-user');
    if (createBtn) {
      createBtn.addEventListener('click', () => {
        const username = prompt('Benutzername für neues Spielerkonto:');
        if (!username || !username.trim()) return;
        const password = prompt('Initiales Kennwort (mindestens 4 Zeichen):');
        if (!password || password.length < 4) {
          alert('Kennwort zu kurz!');
          return;
        }
        try {
          authManager.register(username.trim(), password).then((u) => {
            this._loadUsers();
            this.render();
            G.ui?.toast?.(`Benutzerkonto "${username}" erfolgreich angelegt!`, 3.0);
          }).catch((err) => {
            alert('Fehler: ' + err.message);
          });
        } catch (e) {
          alert('Fehler: ' + e.message);
        }
      });
    }
  }

  _renderTableBody() {
    const tbody = this.container?.querySelector('#user-table-body');
    const countBadge = this.container?.querySelector('#user-count-display');
    if (!tbody) return;
    tbody.innerHTML = '';

    const filtered = this.users.filter((u) => {
      if (this.filterRole !== 'all' && u.role !== this.filterRole) return false;
      if (this.filterStatus !== 'all' && u.status !== this.filterStatus) return false;
      if (this.searchQuery) {
        const matchesName = u.username.toLowerCase().includes(this.searchQuery);
        const matchesDiscord = (u.discord?.username || '').toLowerCase().includes(this.searchQuery);
        const matchesId = u.id.toLowerCase().includes(this.searchQuery);
        const matchesChar = (u.character?.name || '').toLowerCase().includes(this.searchQuery);
        if (!matchesName && !matchesDiscord && !matchesId && !matchesChar) return false;
      }
      return true;
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} ${filtered.length === 1 ? 'Benutzer' : 'Benutzer'}`;
    }

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding: 30px; color: var(--ew-text-muted);">Keine Benutzerkonten für die aktuellen Filterkriterien gefunden.</td></tr>`;
      return;
    }

    filtered.forEach((u) => {
      const tr = document.createElement('tr');
      const dcLinked = u.discord?.connected;
      const initial = u.username.substring(0, 2).toUpperCase();
      const charsCount = Array.isArray(u.characters) ? u.characters.length : 1;
      const errorCount = u.errors?.length || 0;
      const cheatCount = u.cheatAttempts?.length || 0;

      tr.innerHTML = `
        <td>
          <div class="user-cell">
            <div class="user-avatar-circle ${u.role}">${initial}</div>
            <div class="user-cell-meta">
              <span class="user-cell-name">${u.username}</span>
              <span class="user-cell-sub">ID: ${u.id.substring(0, 12)}...</span>
            </div>
          </div>
        </td>
        <td>
          ${dcLinked ? `<span class="badge-discord connected" title="ID: ${u.discord.id}">@${u.discord.username || u.discord.globalName || 'Discord'}</span>` : `<span class="badge-discord disconnected">Nicht verknüpft</span>`}
        </td>
        <td><span class="role-pill ${u.role}">${this._formatRole(u.role)}</span></td>
        <td><span class="status-pill ${u.status}">${this._formatStatus(u.status)}</span></td>
        <td>
          <span class="level-pill">Stufe ${u.character?.level || 1} (${u.character?.cls || 'Krieger'})</span>
          <div style="font-size: 11px; color: var(--ew-gold-light); margin-top: 2px;">${(u.character?.gold || 0).toLocaleString()} Gold</div>
        </td>
        <td>
          <span class="ew-admin-badge" style="background: rgba(245, 205, 112, 0.15); color: var(--ew-gold-light); font-weight: 600;">
            ${charsCount} ${charsCount === 1 ? 'Held' : 'Helden'}
          </span>
        </td>
        <td>
          ${errorCount > 0 || cheatCount > 0 ? `
            <div style="display: flex; gap: 6px;">
              ${errorCount > 0 ? `<span class="severity-pill LOW" title="${errorCount} gemeldete Fehler">${errorCount} Err</span>` : ''}
              ${cheatCount > 0 ? `<span class="severity-pill HIGH" title="${cheatCount} Cheatversuche">${cheatCount} Cheat</span>` : ''}
            </div>
          ` : `<span style="color: #66cc88; font-size: 11.5px;">✓ Sauber</span>`}
        </td>
        <td style="font-size: 12px; color: var(--ew-text-secondary);">${new Date(u.lastLogin || u.createdAt).toLocaleDateString()}</td>
        <td style="text-align: right;">
          <button class="ew-admin-btn ew-admin-btn-secondary btn-edit-user" data-id="${u.id}" style="padding: 5px 12px; font-size: 12.5px;">
            ${UI_ICONS.edit || '✎'} ${_t('admin.users.btn_manage', 'Verwalten')}
          </button>
        </td>
      `;

      tr.querySelector('.btn-edit-user')?.addEventListener('click', () => {
        this.openUserDetail(u.id);
      });

      tbody.appendChild(tr);
    });
  }

  _formatRole(role) {
    switch (role) {
      case 'admin': return _t('admin.users.filter_admins', 'Administrator');
      case 'editor': return _t('admin.users.filter_editors', 'Editor / Architekt');
      case 'builder': return _t('admin.users.filter_builders', 'Baumeister');
      case 'moderator': return _t('admin.users.filter_moderators', 'Moderator');
      default: return _t('admin.users.filter_players', 'Spieler');
    }
  }

  _formatStatus(status) {
    switch (status) {
      case 'active': return `● ${_t('admin.users.filter_active', 'Aktiv')}`;
      case 'warned': return `⚠ ${_t('admin.users.filter_warned', 'Verwarnt')}`;
      case 'banned': return `✕ ${_t('admin.users.filter_banned', 'Gesperrt')}`;
      default: return status;
    }
  }

  // ---------------------------------------------------------------------------
  // NAVIGATION: OPEN / CLOSE USER DETAIL SUB-PAGE
  // ---------------------------------------------------------------------------

  openUserDetail(userIdOrUser) {
    this._loadUsers();
    const id = typeof userIdOrUser === 'string' ? userIdOrUser : userIdOrUser.id;
    this.editingUser = authManager.getUserById(id) || (typeof userIdOrUser === 'object' ? userIdOrUser : null);
    if (!this.editingUser) return;

    this.userCharacters = authManager.getUserCharacters(this.editingUser.id);
    this.selectedCharId = this.userCharacters[0]?.id || null;
    this.selectedItemSlot = null;
    this.selectedItem = null;
    this.currentView = 'detail';
    this.render();
  }

  closeUserDetail() {
    this.currentView = 'list';
    this.editingUser = null;
    this.userCharacters = [];
    this.selectedCharId = null;
    this.selectedItem = null;
    this.render();
  }

  // Backwards compatibility alias for liveDashboard profile links
  _openUserEditDrawer(user) {
    this.openUserDetail(user);
  }

  _closeEditDrawer() {
    this.closeUserDetail();
  }

  _getSelectedCharacter() {
    if (!this.userCharacters || this.userCharacters.length === 0) {
      return this.editingUser.character || {};
    }
    const found = this.userCharacters.find((c) => c.id === this.selectedCharId);
    return found || this.userCharacters[0] || this.editingUser.character || {};
  }

  // ---------------------------------------------------------------------------
  // VIEW 2: USER DETAIL SUB-PAGE (Vollflächig im Hauptbereich)
  // ---------------------------------------------------------------------------

  _renderDetailPage() {
    const root = this.container;
    root.innerHTML = '';

    const u = this.editingUser;
    if (!u) {
      this.closeUserDetail();
      return;
    }

    const char = this._getSelectedCharacter();
    const errorCount = u.errors?.length || 0;
    const cheatCount = u.cheatAttempts?.length || 0;
    const totalAlerts = errorCount + cheatCount;

    const charOptions = this.userCharacters.map((c) => `
      <option value="${c.id}" ${c.id === this.selectedCharId ? 'selected' : ''}>
        ⚔️ ${c.name || 'Wanderer'} (Stufe ${c.level || 1} ${c.cls || 'Krieger'}) · ${(c.gold || 0).toLocaleString()} Gold
      </option>
    `).join('');

    const pageWrapper = document.createElement('div');
    pageWrapper.className = 'user-detail-page';

    pageWrapper.innerHTML = `
      <!-- 1. FIXED TOP NAVIGATION BANNER WITH BREADCRUMBS -->
      <div class="user-detail-nav-banner">
        <div class="user-detail-nav-left">
          <button class="ew-admin-btn ew-admin-btn-secondary btn-back-to-list" style="padding: 6px 12px; font-size: 12.5px;">
            ← Zurück zur Benutzerliste
          </button>
          <div class="user-detail-breadcrumbs">
            <a class="btn-breadcrumb-home">Benutzerverwaltung</a>
            <span>/</span>
            <b style="color: var(--ew-text-primary);">${u.username}</b>
          </div>
          <div style="display: flex; align-items: center; gap: 8px; margin-left: 8px;">
            <div class="user-avatar-circle ${u.role}" style="width: 32px; height: 32px; font-size: 13px;">${u.username.substring(0, 2).toUpperCase()}</div>
            <span class="role-pill ${u.role}">${this._formatRole(u.role)}</span>
            <span class="status-pill ${u.status}">${this._formatStatus(u.status)}</span>
          </div>
        </div>

        <div class="user-detail-nav-right">
          <div class="user-detail-account-selector">
            <span style="font-size: 11px; text-transform: uppercase; color: var(--ew-text-muted); font-weight: bold;">Aktiver Held:</span>
            <select class="user-detail-char-select" id="detail-char-dropdown">
              ${charOptions}
            </select>
          </div>
          <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-create-char" style="padding: 6px 12px; font-size: 12px;">
            <span class="btn-icon">${UI_ICONS.plus || '+'}</span>
            <span>Neuer Held</span>
          </button>
        </div>
      </div>

      <!-- 2. PROMINENT FULL-WIDTH TAB BAR (COMPACT FIT) -->
      <div class="user-detail-tabs-bar user-detail-tabs-bar-compact">
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'account' ? 'active' : ''}" data-tab="account">
          <span>👤 ${_t('admin.users.tab_account', 'Account')}</span>
          <span class="user-detail-tab-badge">${this._formatRole(u.role)}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'character' ? 'active' : ''}" data-tab="character">
          <span>⚔️ ${_t('admin.users.tab_character', 'Held')}</span>
          <span class="user-detail-tab-badge">St.${char.level || 1}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'inventory' ? 'active' : ''}" data-tab="inventory">
          <span>🛡️ ${_t('admin.users.tab_inventory', 'Inventar')}</span>
          <span class="user-detail-tab-badge">${(char.inventory || []).length}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'spawner' ? 'active' : ''}" data-tab="spawner">
          <span>🎁 ${_t('admin.users.tab_spawner', 'Item-Tresor')}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'quests' ? 'active' : ''}" data-tab="quests">
          <span>📜 ${_t('admin.users.tab_quests', 'Quests')}</span>
          <span class="user-detail-tab-badge">${this._countActiveQuests(char)}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'security' ? 'active' : ''}" data-tab="security">
          <span>🛡️ ${_t('admin.users.tab_security', 'Sicherheit')}</span>
          <span class="user-detail-tab-badge ${totalAlerts > 0 ? 'badge-alert' : ''}">${totalAlerts}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'permissions' ? 'active' : ''}" data-tab="permissions">
          <span>🔑 ${_t('admin.users.tab_permissions', 'Rechte')}</span>
        </button>
        <button class="user-detail-tab user-detail-tab-compact ${this.activeEditTab === 'sanctions' ? 'active' : ''}" data-tab="sanctions">
          <span>⚖️ ${_t('admin.users.tab_sanctions', 'Sanktionen')}</span>
        </button>
      </div>

      <!-- 3. MAIN TAB CONTENT BODY -->
      <div class="user-detail-tab-body" id="user-tab-content"></div>

      <!-- 4. FIXED BOTTOM FOOTER BAR WITH EXPLICIT BACK AND SAVE BUTTONS -->
      <div class="user-detail-footer-bar">
        <button class="ew-admin-btn ew-admin-btn-secondary btn-back-to-list" style="padding: 9px 18px;">
          ← ${_t('admin.users.btn_back', 'Zurück zur Übersicht')}
        </button>
        <button class="ew-admin-btn ew-admin-btn-primary btn-save-user-page" style="padding: 9px 22px;">
          <span class="btn-icon">${UI_ICONS.save || '💾'}</span>
          <span>${_t('admin.users.btn_save_apply', 'Änderungen speichern & Live anwenden')}</span>
        </button>
      </div>
    `;

    root.appendChild(pageWrapper);

    // Wires navigation events
    pageWrapper.querySelectorAll('.btn-back-to-list, .btn-breadcrumb-home').forEach((btn) => {
      btn.addEventListener('click', () => this.closeUserDetail());
    });

    pageWrapper.querySelector('.btn-save-user-page')?.addEventListener('click', () => this._commitUserChanges());

    // Character Dropdown change
    const charSelect = pageWrapper.querySelector('#detail-char-dropdown');
    charSelect?.addEventListener('change', (e) => {
      this.selectedCharId = e.target.value;
      this.selectedItemSlot = null;
      this.selectedItem = null;
      this._renderDetailPage();
    });

    // Create New Character
    pageWrapper.querySelector('#btn-create-char')?.addEventListener('click', () => {
      const name = prompt('Name des neuen Helden:');
      if (!name || !name.trim()) return;
      const cls = prompt('Klasse (ironclad, hexweaver, gravecaller):', 'ironclad') || 'ironclad';
      const created = authManager.createCharacterForUser(u.id, cls.trim(), name.trim());
      if (created) {
        this.userCharacters = authManager.getUserCharacters(u.id);
        this.selectedCharId = created.id;
        this._renderDetailPage();
        G.ui?.toast?.(`Neuer Held "${name}" für ${u.username} erschaffen!`, 3.0);
      }
    });

    // Tab buttons
    pageWrapper.querySelectorAll('.user-detail-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        this.activeEditTab = tabBtn.getAttribute('data-tab');
        pageWrapper.querySelectorAll('.user-detail-tab').forEach((b) => b.classList.remove('active'));
        tabBtn.classList.add('active');
        this._renderActiveTabContent(pageWrapper);
      });
    });

    this._renderActiveTabContent(pageWrapper);
  }

  _countActiveQuests(char) {
    if (!char || !char.quests) return 0;
    let count = 0;
    for (const qId of Object.keys(char.quests)) {
      if (char.quests[qId]?.state === 'active') count++;
    }
    return count;
  }

  // ---------------------------------------------------------------------------
  // TAB CONTENT RENDERERS
  // ---------------------------------------------------------------------------

  _renderActiveTabContent(parent) {
    const content = parent.querySelector('#user-tab-content');
    if (!content) return;
    const u = this.editingUser;
    const char = this._getSelectedCharacter();

    if (this.activeEditTab === 'account') {
      this._renderAccountTab(content, u);
    } else if (this.activeEditTab === 'character') {
      this._renderCharacterTab(content, u, char);
    } else if (this.activeEditTab === 'inventory') {
      this._renderInventoryTab(content, u, char);
    } else if (this.activeEditTab === 'spawner') {
      this._renderSpawnerTab(content, u, char);
    } else if (this.activeEditTab === 'quests') {
      this._renderQuestsTab(content, u, char);
    } else if (this.activeEditTab === 'security') {
      this._renderSecurityTab(content, u);
    } else if (this.activeEditTab === 'permissions') {
      this._renderPermissionsTab(content, u);
    } else if (this.activeEditTab === 'sanctions') {
      this._renderSanctionsTab(content, u);
    }
  }

  // 1. ACCOUNT TAB
  _renderAccountTab(content, u) {
    const chars = this.userCharacters;
    content.innerHTML = `
      <div class="admin-split-layout">
        <!-- User Metadata Card -->
        <div class="admin-section-card">
          <div class="admin-section-title">
            <span>👤 Konto-Stammdaten & Identität</span>
            <span class="role-pill ${u.role}">${this._formatRole(u.role)}</span>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label>Benutzername</label>
              <input type="text" class="ew-admin-input" id="edit-username" value="${u.username}" />
            </div>
            <div class="form-field">
              <label>E-Mail-Adresse</label>
              <input type="email" class="ew-admin-input" id="edit-email" value="${u.email || ''}" />
            </div>
            <div class="form-field">
              <label>System-Rolle</label>
              <select class="ew-admin-select" id="edit-role">
                <option value="player" ${u.role === 'player' ? 'selected' : ''}>Spieler</option>
                <option value="editor" ${u.role === 'editor' ? 'selected' : ''}>Editor / Architekt</option>
                <option value="builder" ${u.role === 'builder' ? 'selected' : ''}>Baumeister / Builder</option>
                <option value="moderator" ${u.role === 'moderator' ? 'selected' : ''}>Moderator</option>
                <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrator</option>
              </select>
            </div>
            <div class="form-field">
              <label>Konto-Status</label>
              <select class="ew-admin-select" id="edit-status">
                <option value="active" ${u.status === 'active' ? 'selected' : ''}>Aktiv</option>
                <option value="warned" ${u.status === 'warned' ? 'selected' : ''}>Verwarnt</option>
                <option value="banned" ${u.status === 'banned' ? 'selected' : ''}>Gesperrt (Bann)</option>
              </select>
            </div>
          </div>
          <div class="form-field" style="margin-top: 14px;">
            <label>Admin-Notizen zu diesem Benutzer</label>
            <textarea class="ew-admin-input" id="edit-notes" rows="3" placeholder="Interne Bemerkungen zum Spielerverhalten oder Verwarnungen...">${u.notes || ''}</textarea>
          </div>
        </div>

        <!-- Discord & Characters Overview Card -->
        <div style="display: flex; flex-direction: column; gap: 18px;">
          <!-- Discord Card -->
          <div class="admin-section-card">
            <div class="admin-section-title">
              <span>🎮 Discord OAuth2 Verknüpfung</span>
              ${u.discord?.connected ? `<span class="badge-discord connected">Verbunden</span>` : `<span class="badge-discord disconnected">Getrennt</span>`}
            </div>
            ${u.discord?.connected ? `
              <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 14px;">
                <div class="user-avatar-circle" style="background: #5865F2; width: 40px; height: 40px;">DC</div>
                <div>
                  <div style="font-weight: 600; font-size: 14px; color: var(--ew-text-primary);">@${u.discord.username || u.discord.globalName}</div>
                  <div style="font-size: 12px; color: var(--ew-text-muted);">Discord-ID: <code>${u.discord.id}</code></div>
                </div>
              </div>
              <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-unlink-dc" style="color: #ff9999;">Discord trennen</button>
            ` : `
              <p style="font-size: 12.5px; color: var(--ew-text-secondary); margin-bottom: 12px;">Kein Discord-Account verbunden. Kann manuell über ID verknüpft werden:</p>
              <div class="form-grid" style="margin-bottom: 12px;">
                <div class="form-field"><input type="text" class="ew-admin-input" id="edit-discord-id" placeholder="Discord Snowflake ID" /></div>
                <div class="form-field"><input type="text" class="ew-admin-input" id="edit-discord-username" placeholder="Discord Tag (z. B. Spieler#0001)" /></div>
              </div>
              <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-manual-link-dc">Discord manuell verknüpfen</button>
            `}
          </div>

          <!-- Characters Summary List -->
          <div class="admin-section-card">
            <div class="admin-section-title">
              <span>⚔️ Angelegte Helden (${chars.length})</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${chars.map((c) => `
                <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: rgba(0,0,0,0.3); border-radius: 6px; border: 1px solid rgba(255,255,255,0.06);">
                  <div>
                    <b>${c.name}</b> <span class="level-pill" style="margin-left: 6px;">Stufe ${c.level || 1} ${c.cls || 'ironclad'}</span>
                    <div style="font-size: 11px; color: var(--ew-gold-light);">${(c.gold || 0).toLocaleString()} Gold · ${(c.inventory || []).length} Items</div>
                  </div>
                  <button class="ew-admin-btn ew-admin-btn-secondary btn-select-char-row" data-char-id="${c.id}" style="padding: 4px 10px; font-size: 11.5px;">
                    Auswählen
                  </button>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    content.querySelector('#btn-unlink-dc')?.addEventListener('click', () => {
      authManager.unlinkDiscord(u.id);
      this.openUserDetail(u.id);
    });

    content.querySelector('#btn-manual-link-dc')?.addEventListener('click', () => {
      const dId = content.querySelector('#edit-discord-id')?.value.trim();
      const dTag = content.querySelector('#edit-discord-username')?.value.trim();
      if (dId && dTag) {
        authManager.linkDiscord(u.id, { id: dId, username: dTag });
        this.openUserDetail(u.id);
      }
    });

    content.querySelectorAll('.btn-select-char-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedCharId = btn.getAttribute('data-char-id');
        this.activeEditTab = 'character';
        this._renderDetailPage();
      });
    });
  }

  // 2. CHARACTER TAB
  _renderCharacterTab(content, u, c) {
    content.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; background: rgba(245, 205, 112, 0.08); border: 1px solid var(--ew-border-gold-bright, #f5cd70); border-radius: 8px;">
          <div>
            <span style="font-size: 12px; text-transform: uppercase; color: var(--ew-gold-light); font-weight: bold;">Ausgewählter Held</span>
            <h2 style="margin: 2px 0 0 0; font-family: 'Cinzel', serif; color: var(--ew-gold-light); font-size: 20px;">${c.name} (${c.cls?.toUpperCase() || 'IRONCLAD'})</h2>
          </div>
          <button class="ew-admin-btn ew-admin-btn-danger btn-delete-char" data-char-id="${c.id}" style="padding: 6px 12px; font-size: 12px;">
            ${UI_ICONS.delete || '✕'} Helden löschen
          </button>
        </div>

        <div class="admin-split-layout">
          <!-- Card 1: Identität & Stufe -->
          <div class="admin-section-card">
            <div class="admin-section-title"><span>⚔️ Identität & Stufenaufstieg</span></div>
            <div class="form-grid">
              <div class="form-field">
                <label>Heldenname</label>
                <input type="text" class="ew-admin-input" id="char-name" value="${c.name || 'Wanderer'}" />
              </div>
              <div class="form-field">
                <label>Klasse</label>
                <select class="ew-admin-select" id="char-cls">
                  <option value="ironclad" ${c.cls === 'ironclad' ? 'selected' : ''}>Ironclad (Krieger)</option>
                  <option value="hexweaver" ${c.cls === 'hexweaver' ? 'selected' : ''}>Hexweaver (Magier)</option>
                  <option value="gravecaller" ${c.cls === 'gravecaller' ? 'selected' : ''}>Gravecaller (Nekromant)</option>
                </select>
              </div>
              <div class="form-field">
                <label>Stufe (Level 1–100)</label>
                <input type="number" class="ew-admin-input" id="char-level" value="${c.level || 1}" min="1" max="100" />
              </div>
              <div class="form-field">
                <label>Erfahrungspunkte (XP)</label>
                <input type="number" class="ew-admin-input" id="char-xp" value="${c.xp || 0}" min="0" />
              </div>
            </div>
          </div>

          <!-- Card 2: Lebenskraft & Vitalwerte -->
          <div class="admin-section-card">
            <div class="admin-section-title"><span>❤️ Lebenskraft & Kampfwerte</span></div>
            <div class="form-grid">
              <div class="form-field">
                <label>Aktuelle Lebenskraft (HP)</label>
                <input type="number" class="ew-admin-input" id="char-hp" value="${c.hp || 120}" min="1" />
              </div>
              <div class="form-field">
                <label>Maximale Lebenskraft (Max HP)</label>
                <input type="number" class="ew-admin-input" id="char-maxhp" value="${c.maxHp || 120}" min="10" />
              </div>
              <div class="form-field">
                <label>Bewegungsgeschwindigkeit (Speed)</label>
                <input type="number" step="0.5" class="ew-admin-input" id="char-speed" value="${c.speed || 6.5}" />
              </div>
              <div class="form-field">
                <label>Magiefund-Bonus (Magic Find %)</label>
                <input type="number" class="ew-admin-input" id="char-mf" value="${c.magicFind || 0}" />
              </div>
            </div>
          </div>

          <!-- Card 3: Wirtschaft & Rohstoffe -->
          <div class="admin-section-card">
            <div class="admin-section-title"><span>💰 Wirtschaft, Währungen & Rohstoffe</span></div>
            <div class="form-grid">
              <div class="form-field">
                <label>Gold-Guthaben</label>
                <input type="number" class="ew-admin-input" id="char-gold" value="${c.gold || 0}" min="0" />
              </div>
              <div class="form-field">
                <label>Glut-Essenz</label>
                <input type="number" class="ew-admin-input" id="char-essence" value="${c.essence || 0}" min="0" />
              </div>
              <div class="form-field">
                <label>Schrott / Metall (Scrap)</label>
                <input type="number" class="ew-admin-input" id="char-scrap" value="${c.materials?.scrap || 0}" min="0" />
              </div>
              <div class="form-field">
                <label>Ender-Staub (Dust)</label>
                <input type="number" class="ew-admin-input" id="char-dust" value="${c.materials?.dust || 0}" min="0" />
              </div>
              <div class="form-field">
                <label>Glut-Kristalle (Embers)</label>
                <input type="number" class="ew-admin-input" id="char-embers" value="${c.materials?.embers || 0}" min="0" />
              </div>
              <div class="form-field">
                <label>Heiltränke / Portal-Schriftrollen</label>
                <div style="display: flex; gap: 8px;">
                  <input type="number" class="ew-admin-input" id="char-potions" value="${c.potions || 3}" title="Tränke" />
                  <input type="number" class="ew-admin-input" id="char-scrolls" value="${c.scrolls || 3}" title="Schriftrollen" />
                </div>
              </div>
            </div>
          </div>

          <!-- Card 4: Aufenthaltsort & Welt-Koordinate -->
          <div class="admin-section-card">
            <div class="admin-section-title"><span>🗺️ Aufenthaltsort & Koordinate</span></div>
            <div class="form-grid">
              <div class="form-field">
                <label>Aktuelle Zone / Gebiet</label>
                <select class="ew-admin-select" id="char-area">
                  <option value="greyfields" ${(c.location?.area || 'greyfields') === 'greyfields' ? 'selected' : ''}>Die Grauen Felder</option>
                  <option value="town" ${(c.location?.area || '') === 'town' ? 'selected' : ''}>Emberwatch (Zitadelle)</option>
                  <option value="belltower" ${(c.location?.area || '') === 'belltower' ? 'selected' : ''}>Glockenturm (Belltower)</option>
                  <option value="catacombs" ${(c.location?.area || '') === 'catacombs' ? 'selected' : ''}>Katakomben (Catacombs)</option>
                  <option value="hollow" ${(c.location?.area || '') === 'hollow' ? 'selected' : ''}>Ascheschlucht (Hollow)</option>
                  <option value="ashthrone" ${(c.location?.area || '') === 'ashthrone' ? 'selected' : ''}>Der Aschethron</option>
                </select>
              </div>
              <div class="form-field">
                <label>Schwierigkeitsgrad</label>
                <select class="ew-admin-select" id="char-diff">
                  <option value="normal" ${(c.difficulty || 'normal') === 'normal' ? 'selected' : ''}>Normal</option>
                  <option value="nightmare" ${(c.difficulty || '') === 'nightmare' ? 'selected' : ''}>Albtraum (Nightmare)</option>
                  <option value="hell" ${(c.difficulty || '') === 'hell' ? 'selected' : ''}>Hölle (Hell)</option>
                </select>
              </div>
              <div class="form-field">
                <label>Koordinate X</label>
                <input type="number" step="0.1" class="ew-admin-input" id="char-x" value="${c.location?.x || 0}" />
              </div>
              <div class="form-field">
                <label>Koordinate Z</label>
                <input type="number" step="0.1" class="ew-admin-input" id="char-z" value="${c.location?.z || 0}" />
              </div>
            </div>
            <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-tp-town" style="margin-top: 12px; width: 100%;">
              🏛️ Helden sofort sicher nach Emberwatch teleportieren
            </button>
          </div>
        </div>
      </div>
    `;

    content.querySelector('#btn-tp-town')?.addEventListener('click', () => {
      const areaSel = content.querySelector('#char-area');
      const xInput = content.querySelector('#char-x');
      const zInput = content.querySelector('#char-z');
      if (areaSel) areaSel.value = 'town';
      if (xInput) xInput.value = '0';
      if (zInput) zInput.value = '0';
      G.ui?.toast?.('Aufenthaltsort auf Emberwatch (0, 0) gesetzt.', 2.5);
    });

    content.querySelector('.btn-delete-char')?.addEventListener('click', () => {
      if (confirm(`Helden "${c.name}" wirklich unwiderruflich löschen?`)) {
        authManager.deleteCharacterForUser(u.id, c.id);
        this.userCharacters = authManager.getUserCharacters(u.id);
        this.selectedCharId = this.userCharacters[0]?.id || null;
        this._renderDetailPage();
        G.ui?.toast?.(`Held gelöscht.`, 3.0);
      }
    });
  }

  // 3. INVENTORY & EQUIPMENT TAB
  _renderInventoryTab(content, u, c) {
    const eq = c.equipment || {};
    const inv = c.inventory || [];
    const selected = this.selectedItem;

    content.innerHTML = `
      <div class="admin-split-layout-3">
        <!-- LEFT COLUMN: Paper-Doll + Bag Items -->
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <!-- Paper-Doll Ausrüstung -->
          <div class="admin-section-card">
            <div class="admin-section-title">
              <span>🛡️ Angelegte Ausrüstung (11 Slots)</span>
              <button class="ew-admin-btn ew-admin-btn-secondary btn-strip-all" style="padding: 3px 8px; font-size: 11px;">Alles ablegen</button>
            </div>
            <div class="paperdoll-grid">
              ${EQUIP_SLOTS.map((slot) => {
                const item = eq[slot];
                const isSelected = this.selectedItemSlot === slot;
                const rarityColor = RARITY[item?.rarity]?.color || '#7c766b';
                return `
                  <div class="paperdoll-slot ${isSelected ? 'selected' : ''}" data-slot="${slot}">
                    <div class="slot-icon-box" style="border-color: ${rarityColor};">
                      ${this._getItemIcon(item, slot)}
                    </div>
                    <div class="slot-info-box">
                      <div class="slot-label">${SLOT_LABELS[slot] || slot}</div>
                      <div class="slot-item-name" style="color: ${rarityColor};">
                        ${item ? item.name : '<span style="color: #555;">Leer</span>'}
                      </div>
                      ${item ? `<div style="font-size: 10px; color: var(--ew-text-muted);">iLvl ${item.ilvl || 1} · ${item.durability || 100}%</div>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Rucksack Inventar -->
          <div class="admin-section-card">
            <div class="admin-section-title">
              <span>🎒 Rucksack-Inventar (${inv.length} Gegenstände)</span>
              <div style="display: flex; gap: 6px;">
                <button class="ew-admin-btn ew-admin-btn-secondary btn-sort-inv" style="padding: 3px 8px; font-size: 11px;">Sortieren</button>
                <button class="ew-admin-btn ew-admin-btn-secondary btn-repair-all" style="padding: 3px 8px; font-size: 11px;">Alles reparieren</button>
                <button class="ew-admin-btn ew-admin-btn-danger btn-clear-inv" style="padding: 3px 8px; font-size: 11px;">Leeren</button>
              </div>
            </div>
            <div class="admin-inventory-list">
              ${inv.length === 0 ? `<div style="grid-column: 1/-1; padding: 20px; text-align: center; color: var(--ew-text-muted);">Der Rucksack ist leer. Nutze den Tab "Item-Tresor", um neue Gegenstände zu erzeugen.</div>` : ''}
              ${inv.map((entry, idx) => {
                const item = entry.item || entry;
                const slotKey = `inv_${idx}`;
                const isSelected = this.selectedItemSlot === slotKey;
                const rarityColor = RARITY[item?.rarity]?.color || '#d6d2c8';
                return `
                  <div class="admin-inv-item ${isSelected ? 'selected' : ''}" data-inv-idx="${idx}" style="border-color: ${rarityColor};">
                    <div style="font-size: 22px; margin-bottom: 4px;">${this._getItemIcon(item, item.slot)}</div>
                    <b style="font-size: 12px; color: ${rarityColor}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 110px;">${item.name || 'Unbekannt'}</b>
                    <span style="font-size: 10.5px; color: var(--ew-text-muted);">iLvl ${item.ilvl || 1} · ${item.rarity || 'normal'}</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: Interactive Item Inspector & Affix Editor -->
        <div>
          ${selected ? `
            <div class="item-inspector-card">
              <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(222, 180, 100, 0.25); padding-bottom: 10px;">
                <div>
                  <span style="font-size: 11px; text-transform: uppercase; color: var(--ew-text-muted);">Inspektor: ${this.selectedItemSlot}</span>
                  <h3 style="margin: 2px 0 0 0; font-family: 'Cinzel', serif; color: ${RARITY[selected.rarity]?.color || '#ffe49e'}; font-size: 16px;">
                    ${selected.name}
                  </h3>
                </div>
                <span class="role-pill" style="background: rgba(245, 205, 112, 0.15); color: ${RARITY[selected.rarity]?.color || '#ffe49e'};">
                  ${selected.rarity?.toUpperCase() || 'NORMAL'}
                </span>
              </div>

              <!-- Editable Core Properties -->
              <div class="form-grid">
                <div class="form-field">
                  <label>Gegenstands-Name</label>
                  <input type="text" class="ew-admin-input" id="inspect-name" value="${selected.name || ''}" />
                </div>
                <div class="form-field">
                  <label>Seltenheit / Qualität</label>
                  <select class="ew-admin-select" id="inspect-rarity">
                    ${RARITIES.map((r) => `<option value="${r}" ${selected.rarity === r ? 'selected' : ''}>${RARITY[r]?.name || r}</option>`).join('')}
                  </select>
                </div>
                <div class="form-field">
                  <label>Gegenstandsstufe (iLvl 1–100)</label>
                  <input type="number" class="ew-admin-input" id="inspect-ilvl" value="${selected.ilvl || 1}" min="1" max="100" />
                </div>
                <div class="form-field">
                  <label>Haltbarkeit (%)</label>
                  <input type="number" class="ew-admin-input" id="inspect-durability" value="${selected.durability || 100}" min="0" max="100" />
                </div>
              </div>

              <!-- Base Stats Fields -->
              <div style="background: rgba(0,0,0,0.3); padding: 10px 14px; border-radius: 6px;">
                <b style="font-size: 12px; color: var(--ew-gold-light);">Basis-Kampfwerte</b>
                <div class="form-grid" style="margin-top: 8px;">
                  <div class="form-field">
                    <label>Schaden Min - Max</label>
                    <div style="display: flex; gap: 6px;">
                      <input type="number" class="ew-admin-input" id="inspect-dmg-min" value="${selected.dmg ? selected.dmg[0] : 0}" />
                      <input type="number" class="ew-admin-input" id="inspect-dmg-max" value="${selected.dmg ? selected.dmg[1] : 0}" />
                    </div>
                  </div>
                  <div class="form-field">
                    <label>Rüstungswert (Armor)</label>
                    <input type="number" class="ew-admin-input" id="inspect-armor" value="${selected.armor || 0}" />
                  </div>
                </div>
              </div>

              <!-- Affixes Modifier List -->
              <div style="background: rgba(0,0,0,0.3); padding: 10px 14px; border-radius: 6px;">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                  <b style="font-size: 12px; color: var(--ew-gold-light);">Magische Affixe (${(selected.affixes || []).length})</b>
                  <button class="ew-admin-btn ew-admin-btn-secondary btn-add-affix" style="padding: 2px 8px; font-size: 11px;">+ Affix hinzufügen</button>
                </div>
                <div id="affixes-list" style="display: flex; flex-direction: column; gap: 6px;">
                  ${(selected.affixes || []).length === 0 ? `<div style="font-size: 12px; color: var(--ew-text-muted);">Keine magischen Affixe auf diesem Gegenstand.</div>` : ''}
                  ${(selected.affixes || []).map((aff, aIdx) => `
                    <div class="affix-row" data-affix-idx="${aIdx}">
                      <input type="text" class="ew-admin-input affix-stat-name" value="${aff.stat || aff.id || 'critChance'}" style="flex: 2; font-size: 12px;" />
                      <input type="number" step="0.5" class="ew-admin-input affix-stat-val" value="${aff.value != null ? aff.value : 10}" style="flex: 1; font-size: 12px;" />
                      <button class="ew-admin-btn ew-admin-btn-danger btn-del-affix" style="padding: 2px 7px; font-size: 12px;">✕</button>
                    </div>
                  `).join('')}
                </div>
              </div>

              <!-- Actions for this item -->
              <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 6px;">
                <button class="ew-admin-btn ew-admin-btn-primary btn-save-inspected-item" style="flex: 1;">
                  💾 Item im Inventar aktualisieren
                </button>
                <button class="ew-admin-btn ew-admin-btn-secondary btn-duplicate-item">
                  📋 Duplizieren
                </button>
                <button class="ew-admin-btn ew-admin-btn-danger btn-delete-item">
                  🗑️ Item löschen
                </button>
              </div>
            </div>
          ` : `
            <div class="item-inspector-card" style="align-items: center; justify-content: center; height: 360px; text-align: center; border-style: dashed;">
              <div style="font-size: 40px; margin-bottom: 10px; opacity: 0.5;">🔍</div>
              <h3 style="margin: 0; color: var(--ew-gold-light);">Item-Inspektor & Affix-Editor</h3>
              <p style="font-size: 13px; color: var(--ew-text-secondary); max-width: 380px; margin: 8px auto 0 auto;">
                Klicke links auf einen Ausrüstungs-Slot oder ein Item im Rucksack, um es vollständig zu bearbeiten, Stats anzupassen oder magische Affixe hinzuzufügen.
              </p>
            </div>
          `}
        </div>
      </div>
    `;

    // Paper-doll slot click
    content.querySelectorAll('.paperdoll-slot').forEach((slotEl) => {
      slotEl.addEventListener('click', () => {
        const slot = slotEl.getAttribute('data-slot');
        const it = eq[slot];
        if (it) {
          this.selectedItemSlot = slot;
          this.selectedItem = JSON.parse(JSON.stringify(it));
          this._renderInventoryTab(content, u, c);
        }
      });
    });

    // Inventory item click
    content.querySelectorAll('.admin-inv-item').forEach((itemEl) => {
      itemEl.addEventListener('click', () => {
        const idx = parseInt(itemEl.getAttribute('data-inv-idx'), 10);
        const it = inv[idx]?.item || inv[idx];
        if (it) {
          this.selectedItemSlot = `inv_${idx}`;
          this.selectedItem = JSON.parse(JSON.stringify(it));
          this._renderInventoryTab(content, u, c);
        }
      });
    });

    // Save Inspected Item
    content.querySelector('.btn-save-inspected-item')?.addEventListener('click', () => {
      if (!this.selectedItem) return;
      const s = this.selectedItem;
      s.name = content.querySelector('#inspect-name')?.value || s.name;
      s.rarity = content.querySelector('#inspect-rarity')?.value || s.rarity;
      s.ilvl = parseInt(content.querySelector('#inspect-ilvl')?.value, 10) || s.ilvl;
      s.durability = parseInt(content.querySelector('#inspect-durability')?.value, 10) || 100;
      s.armor = parseInt(content.querySelector('#inspect-armor')?.value, 10) || 0;
      const minD = parseInt(content.querySelector('#inspect-dmg-min')?.value, 10) || 0;
      const maxD = parseInt(content.querySelector('#inspect-dmg-max')?.value, 10) || 0;
      s.dmg = [minD, maxD];

      const affixRows = content.querySelectorAll('.affix-row');
      s.affixes = [];
      affixRows.forEach((row) => {
        const stat = row.querySelector('.affix-stat-name')?.value.trim();
        const val = parseFloat(row.querySelector('.affix-stat-val')?.value) || 0;
        if (stat) s.affixes.push({ id: stat, stat: stat, value: val });
      });

      if (this.selectedItemSlot.startsWith('inv_')) {
        const idx = parseInt(this.selectedItemSlot.replace('inv_', ''), 10);
        if (inv[idx]) {
          if (inv[idx].item) inv[idx].item = s;
          else inv[idx] = s;
        }
      } else {
        eq[this.selectedItemSlot] = s;
      }

      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.(`Gegenstand "${s.name}" erfolgreich aktualisiert!`, 2.5);
      this._renderInventoryTab(content, u, c);
    });

    // Duplicate Item
    content.querySelector('.btn-duplicate-item')?.addEventListener('click', () => {
      if (!this.selectedItem) return;
      const copy = JSON.parse(JSON.stringify(this.selectedItem));
      copy.uid = 'it_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4);
      copy.name = copy.name + ' (Kopie)';
      inv.push({ item: copy, x: 0, y: 0 });
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('Gegenstand dupliziert und in Rucksack gelegt.', 2.5);
      this._renderInventoryTab(content, u, c);
    });

    // Delete Item
    content.querySelector('.btn-delete-item')?.addEventListener('click', () => {
      if (!this.selectedItem) return;
      if (confirm(`Gegenstand "${this.selectedItem.name}" wirklich löschen?`)) {
        if (this.selectedItemSlot.startsWith('inv_')) {
          const idx = parseInt(this.selectedItemSlot.replace('inv_', ''), 10);
          inv.splice(idx, 1);
        } else {
          delete eq[this.selectedItemSlot];
        }
        this.selectedItemSlot = null;
        this.selectedItem = null;
        authManager.saveUserCharacter(u.id, c);
        G.ui?.toast?.('Gegenstand entfernt.', 2.5);
        this._renderInventoryTab(content, u, c);
      }
    });

    // Add Affix
    content.querySelector('.btn-add-affix')?.addEventListener('click', () => {
      if (!this.selectedItem) return;
      if (!Array.isArray(this.selectedItem.affixes)) this.selectedItem.affixes = [];
      this.selectedItem.affixes.push({ id: 'critChance', stat: 'critChance', value: 10 });
      this._renderInventoryTab(content, u, c);
    });

    // Delete Affix
    content.querySelectorAll('.btn-del-affix').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const row = e.target.closest('.affix-row');
        const idx = parseInt(row?.getAttribute('data-affix-idx'), 10);
        if (this.selectedItem?.affixes && idx >= 0) {
          this.selectedItem.affixes.splice(idx, 1);
          this._renderInventoryTab(content, u, c);
        }
      });
    });

    // Clear Inv
    content.querySelector('.btn-clear-inv')?.addEventListener('click', () => {
      if (confirm('Gesamten Rucksack leeren?')) {
        c.inventory = [];
        this.selectedItemSlot = null;
        this.selectedItem = null;
        authManager.saveUserCharacter(u.id, c);
        this._renderInventoryTab(content, u, c);
      }
    });

    // Repair All
    content.querySelector('.btn-repair-all')?.addEventListener('click', () => {
      for (const slot of Object.keys(eq)) {
        if (eq[slot]) eq[slot].durability = 100;
      }
      for (const entry of inv) {
        const it = entry.item || entry;
        if (it) it.durability = 100;
      }
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('Alle Ausrüstungs- und Inventar-Items auf 100% repariert.', 2.5);
      this._renderInventoryTab(content, u, c);
    });

    // Strip All
    content.querySelector('.btn-strip-all')?.addEventListener('click', () => {
      for (const slot of Object.keys(eq)) {
        if (eq[slot]) {
          inv.push({ item: eq[slot], x: 0, y: 0 });
          delete eq[slot];
        }
      }
      this.selectedItemSlot = null;
      this.selectedItem = null;
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('Alle Ausrüstungsgegenstände in den Rucksack abgelegt.', 2.5);
      this._renderInventoryTab(content, u, c);
    });
  }

  _getItemIcon(item, slot) {
    if (!item) {
      switch (slot) {
        case 'weapon': return '⚔️';
        case 'offhand': return '🛡️';
        case 'helm': return '🪖';
        case 'chest': return '🥋';
        case 'shoulders': return '🦺';
        case 'gloves': return '🧤';
        case 'boots': return '👢';
        case 'belt': return '🎗️';
        case 'ring1': case 'ring2': return '💍';
        case 'amulet': return '📿';
        default: return '📦';
      }
    }
    const type = item.type || item.slot;
    if (type.includes('sword') || type.includes('blade')) return '🗡️';
    if (type.includes('axe')) return '🪓';
    if (type.includes('shield')) return '🛡️';
    if (type.includes('wand') || type.includes('staff')) return '🪄';
    if (type.includes('helm')) return '🪖';
    if (type.includes('chest') || type.includes('armor')) return '🥋';
    if (type.includes('ring')) return '💍';
    if (type.includes('amulet')) return '📿';
    if (type.includes('boot')) return '👢';
    if (type.includes('glove')) return '🧤';
    return '💎';
  }

  // 4. ITEM SPAWNER & UNIVERSAL CATALOGUE BROWSER TAB
  _renderSpawnerTab(content, u, c) {
    const categories = [
      { id: 'all', label: 'Alle Kategorien' },
      { id: 'weapon', label: '⚔️ Waffen' },
      { id: 'armor', label: '🛡️ Rüstung' },
      { id: 'jewelry', label: '💍 Schmuck' },
      { id: 'consumable', label: '🧪 Tränke & Schriftrollen' },
      { id: 'material', label: '🪵 Rohstoffe & Materialien' },
      { id: 'currency', label: '🪙 Währungen & Energie' },
      { id: 'buff', label: '✨ Buffs & Resonanzen' },
      { id: 'lore', label: '👑 Lore-Relikte & Artefakte' },
    ];

    const allCatalogItems = itemCatalogue.getAll((item) => {
      if (this.itemCategoryFilter !== 'all' && item.category !== this.itemCategoryFilter) return false;
      if (this.itemCivilizationFilter !== 'all' && item.civilization !== this.itemCivilizationFilter && item.civilization !== 'both') return false;
      if (this.itemSearchQuery) {
        const q = this.itemSearchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchId = item.id.toLowerCase().includes(q);
        const matchLore = (item.lore || '').toLowerCase().includes(q);
        if (!matchName && !matchId && !matchLore) return false;
      }
      return true;
    });

    content.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <!-- 1. Quick 1-Click Cheat Presets -->
        <div class="admin-section-card">
          <div class="admin-section-title">
            <span>⚡ Schnellausrüstung & Cheat-Vorlagen (1-Klick)</span>
          </div>
          <div class="spawner-presets-grid">
            <button class="spawner-preset-btn btn-preset-fullset">
              <b>⚔️ Vollständiges Legendäres Set (iLvl 50)</b>
              <span>11-teiliges Set aus Waffe, Schild, Rüstung, Ringen & Amulett</span>
            </button>
            <button class="spawner-preset-btn btn-preset-gold">
              <b>💰 Schatzmeister-Tresor</b>
              <span>+100.000 Gold, +1.000 aller Rohstoffe (Oberwelt & Unterwelt)</span>
            </button>
            <button class="spawner-preset-btn btn-preset-alchemy">
              <b>🧪 Alchemie-Vorratslager</b>
              <span>+25 Heiltränke, +25 Elixiere & +25 Stadtportal-Schriftrollen</span>
            </button>
            <button class="spawner-preset-btn btn-preset-uniques">
              <b>🌟 5 Einzigartige (Unique) Artefakte</b>
              <span>Generiert 5 seltene Vaelith-Relikte im Rucksack</span>
            </button>
          </div>
        </div>

        <!-- 2. Universal Catalogue Browser -->
        <div class="admin-section-card">
          <div class="admin-section-title">
            <span>📚 Universeller Emberwild-Katalog (${allCatalogItems.length} erfasste Gegenstände & Ressourcen)</span>
          </div>

          <!-- Filter Toolbar -->
          <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px;">
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              ${categories.map((cat) => `
                <button class="ew-admin-btn ${this.itemCategoryFilter === cat.id ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} btn-cat-filter" data-cat="${cat.id}" style="padding: 5px 11px; font-size: 12px;">
                  ${cat.label}
                </button>
              `).join('')}
            </div>
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
              <div style="display: flex; gap: 8px; align-items: center;">
                <span style="font-size: 11px; color: var(--ew-text-muted); text-transform: uppercase; font-weight: bold;">Zivilisation:</span>
                <select class="ew-admin-select" id="item-civ-select" style="padding: 5px 10px; font-size: 12px;">
                  <option value="all" ${this.itemCivilizationFilter === 'all' ? 'selected' : ''}>Alle Reiche</option>
                  <option value="oberwelt" ${this.itemCivilizationFilter === 'oberwelt' ? 'selected' : ''}>Oberwelt (Natürlich)</option>
                  <option value="unterwelt" ${this.itemCivilizationFilter === 'unterwelt' ? 'selected' : ''}>Unterwelt (Techno-Magisch)</option>
                  <option value="vaelith" ${this.itemCivilizationFilter === 'vaelith' ? 'selected' : ''}>Vaelith (Geflecht)</option>
                </select>
              </div>
              <div class="ew-admin-search-wrap" style="max-width: 320px;">
                <span class="search-icon">${UI_ICONS.search || '🔍'}</span>
                <input type="text" class="ew-admin-search-input" placeholder="Gegenstand oder Lore suchen..." value="${this.itemSearchQuery}" id="item-search-input" style="padding: 6px 12px 6px 32px; font-size: 12.5px;" />
              </div>
            </div>
          </div>

          <!-- Items Grid -->
          <div class="catalog-items-grid">
            ${allCatalogItems.length === 0 ? `<div style="grid-column: 1/-1; padding: 30px; text-align: center; color: var(--ew-text-muted);">${_t('admin.users.catalog_empty', 'Keine Gegenstände im Katalog für diese Filterkriterien gefunden.')}</div>` : ''}
            ${allCatalogItems.map((item) => {
              const rarityColor = RARITY[item.rarity]?.color || '#e6dfd5';
              const itemName = itemCatalogue.getName(item);
              const itemLore = itemCatalogue.getLore(item);
              const civName = itemCatalogue.getCivilizationName(item.civilization);
              const catName = itemCatalogue.getCategoryName(item.category);
              return `
                <div class="catalog-card" style="border-left: 3px solid ${rarityColor};">
                  <div class="catalog-card-header">
                    <div class="catalog-card-title">
                      <span style="font-size: 18px;">${item.icon || '📦'}</span>
                      <span style="color: ${rarityColor};">${itemName}</span>
                    </div>
                    <span class="civ-pill ${item.civilization || 'oberwelt'}">${civName}</span>
                  </div>
                  <div style="display: flex; gap: 8px; font-size: 10.5px; color: var(--ew-text-muted);">
                    <span>Tier ${item.tier || 1}</span>
                    <span>·</span>
                    <span>${catName}</span>
                    ${item.ilvl ? `<span>· iLvl ${item.ilvl}</span>` : ''}
                  </div>
                  <div class="catalog-card-lore" title="${itemLore}">
                    ${itemLore}
                  </div>
                  <div class="catalog-card-actions">
                    <button class="ew-admin-btn ew-admin-btn-primary btn-give-item" data-item-id="${item.id}" style="padding: 5px 9px; font-size: 11px; flex: 1;">
                      🎒 ${_t('admin.users.spawner_give_inventory', 'Ins Inventar')}
                    </button>
                    ${item.slot || item.category === 'buff' ? `
                      <button class="ew-admin-btn ew-admin-btn-secondary btn-equip-item" data-item-id="${item.id}" style="padding: 5px 9px; font-size: 11px;">
                        ⚡ ${_t('admin.users.spawner_equip_buff', item.category === 'buff' ? 'Aktivieren' : 'Anlegen')}
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 3. Custom Item Generator -->
        <div class="admin-section-card">
          <div class="admin-section-title">
            <span>🎁 Maßgeschneiderte prozedurale Generierung</span>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label>Kategorie / Slot</label>
              <select class="ew-admin-select" id="spawn-slot">
                <option value="weapon">Waffe (Schwerter, Äxte, Stäbe)</option>
                <option value="offhand">Nebenhand / Schild</option>
                <option value="helm">Helm</option>
                <option value="chest">Brustrüstung</option>
                <option value="shoulders">Schultern</option>
                <option value="gloves">Handschuhe</option>
                <option value="boots">Stiefel</option>
                <option value="belt">Gürtel</option>
                <option value="ring">Ring</option>
                <option value="amulet">Amulett</option>
              </select>
            </div>
            <div class="form-field">
              <label>Spezifischer Gegenstandstyp</label>
              <select class="ew-admin-select" id="spawn-type">
                ${Object.keys(TYPES).map((t) => `<option value="${t}">${TYPES[t].label || t}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label>Seltenheit / Qualität</label>
              <select class="ew-admin-select" id="spawn-rarity">
                <option value="common">Normal (Common)</option>
                <option value="magic">Magisch (Magic)</option>
                <option value="rare">Selten (Rare)</option>
                <option value="legendary" selected>Legendär (Legendary)</option>
                <option value="unique">Einzigartig (Unique)</option>
              </select>
            </div>
            <div class="form-field">
              <label>Gegenstandsstufe (iLvl: 1 bis 100)</label>
              <input type="number" class="ew-admin-input" id="spawn-ilvl" value="${c.level || 50}" min="1" max="100" />
            </div>
          </div>

          <div style="display: flex; gap: 12px; margin-top: 16px;">
            <button class="ew-admin-btn ew-admin-btn-primary btn-do-spawn" style="flex: 1; padding: 12px;">
              <span class="btn-icon">${UI_ICONS.plus || '+'}</span>
              <span>Prozedurales Item erschaffen & in Rucksack legen</span>
            </button>
            <button class="ew-admin-btn ew-admin-btn-secondary btn-do-spawn-equip" style="flex: 1; padding: 12px;">
              <span class="btn-icon">⚡</span>
              <span>Prozedurales Item erschaffen & sofort anlegen</span>
            </button>
          </div>
        </div>
      </div>
    `;

    // Presets
    content.querySelector('.btn-preset-fullset')?.addEventListener('click', () => {
      const slotsToGen = ['weapon', 'offhand', 'helm', 'chest', 'shoulders', 'gloves', 'boots', 'belt', 'ring', 'ring', 'amulet'];
      for (const s of slotsToGen) {
        const it = generate({ ilvl: 50, rarity: 'legendary', slot: s });
        if (!Array.isArray(c.inventory)) c.inventory = [];
        c.inventory.push({ item: it, x: 0, y: 0 });
      }
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('11 legendäre Gegenstände in den Rucksack gelegt!', 3.0);
    });

    content.querySelector('.btn-preset-gold')?.addEventListener('click', () => {
      c.gold = (c.gold || 0) + 100000;
      if (!c.materials) c.materials = { scrap: 0, dust: 0, embers: 0 };
      c.materials.scrap += 1000;
      c.materials.dust += 1000;
      c.materials.embers += 1000;
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('+100.000 Gold und +1.000 aller Rohstoffe gutgeschrieben!', 3.0);
    });

    content.querySelector('.btn-preset-alchemy')?.addEventListener('click', () => {
      c.potions = (c.potions || 0) + 25;
      c.scrolls = (c.scrolls || 0) + 25;
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('+25 Tränke und +25 Stadtportal-Schriftrollen gutgeschrieben!', 3.0);
    });

    content.querySelector('.btn-preset-uniques')?.addEventListener('click', () => {
      for (let i = 0; i < 5; i++) {
        const it = generate({ ilvl: 50, rarity: 'unique' });
        if (!Array.isArray(c.inventory)) c.inventory = [];
        c.inventory.push({ item: it, x: 0, y: 0 });
      }
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('5 einzigartige Artefakte in den Rucksack gelegt!', 3.0);
    });

    // Catalogue category filtering
    content.querySelectorAll('.btn-cat-filter').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.itemCategoryFilter = btn.getAttribute('data-cat');
        this._renderSpawnerTab(content, u, c);
      });
    });

    // Catalogue civilization filter
    content.querySelector('#item-civ-select')?.addEventListener('change', (e) => {
      this.itemCivilizationFilter = e.target.value;
      this._renderSpawnerTab(content, u, c);
    });

    // Catalogue search
    content.querySelector('#item-search-input')?.addEventListener('input', (e) => {
      this.itemSearchQuery = e.target.value;
      this._renderSpawnerTab(content, u, c);
    });

    // Give catalogue item to inventory
    content.querySelectorAll('.btn-give-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.getAttribute('data-item-id');
        const itemInstance = itemCatalogue.createItemInstance(itemId, { ilvl: c.level || 20 });
        if (itemInstance) {
          if (!Array.isArray(c.inventory)) c.inventory = [];
          c.inventory.push({ item: itemInstance, x: 0, y: 0 });
          authManager.saveUserCharacter(u.id, c);
          G.ui?.toast?.(`"${itemInstance.name}" aus dem Katalog in den Rucksack gelegt!`, 2.5);
        }
      });
    });

    // Equip catalogue item / Activate buff
    content.querySelectorAll('.btn-equip-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.getAttribute('data-item-id');
        const itemDef = itemCatalogue.get(itemId);
        if (!itemDef) return;

        if (itemDef.category === 'buff') {
          G.ui?.toast?.(`Buff "${itemDef.name}" für den Helden aktiviert!`, 3.0);
          return;
        }

        const itemInstance = itemCatalogue.createItemInstance(itemId, { ilvl: c.level || 20 });
        if (itemInstance && itemDef.slot) {
          if (!c.equipment) c.equipment = {};
          const targetSlot = itemDef.slot === 'ring' ? (c.equipment.ring1 ? 'ring2' : 'ring1') : itemDef.slot;
          c.equipment[targetSlot] = itemInstance;
          authManager.saveUserCharacter(u.id, c);
          G.ui?.toast?.(`"${itemInstance.name}" direkt auf Slot "${targetSlot}" angelegt!`, 2.5);
        }
      });
    });

    // Custom Spawn to Bag
    content.querySelector('.btn-do-spawn')?.addEventListener('click', () => {
      const slot = content.querySelector('#spawn-slot')?.value;
      const type = content.querySelector('#spawn-type')?.value;
      const rarity = content.querySelector('#spawn-rarity')?.value;
      const ilvl = parseInt(content.querySelector('#spawn-ilvl')?.value, 10) || 50;

      const item = generate({ ilvl, rarity, slot, type });
      if (!Array.isArray(c.inventory)) c.inventory = [];
      c.inventory.push({ item, x: 0, y: 0 });
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.(`Gegenstand "${item.name}" [${rarity}] erzeugt und im Rucksack platziert!`, 3.0);
    });

    // Custom Spawn and Equip
    content.querySelector('.btn-do-spawn-equip')?.addEventListener('click', () => {
      const slot = content.querySelector('#spawn-slot')?.value;
      const type = content.querySelector('#spawn-type')?.value;
      const rarity = content.querySelector('#spawn-rarity')?.value;
      const ilvl = parseInt(content.querySelector('#spawn-ilvl')?.value, 10) || 50;

      const item = generate({ ilvl, rarity, slot, type });
      if (!c.equipment) c.equipment = {};
      const targetSlot = slot === 'ring' ? (c.equipment.ring1 ? 'ring2' : 'ring1') : slot;
      c.equipment[targetSlot] = item;
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.(`Gegenstand "${item.name}" direkt auf Slot "${targetSlot}" ausgerüstet!`, 3.0);
    });
  }

  // 5. QUEST MANAGER & UNIVERSAL DEPENDENCY GRAPH INSPECTOR TAB
  _renderQuestsTab(content, u, c) {
    if (!c.quests) c.quests = {};
    const charQuests = c.quests;

    const allQuests = questCatalogue.getAll((q) => {
      const qState = charQuests[q.id]?.state || (q.autoStart ? 'active' : 'locked');
      if (this.questFilter !== 'all' && qState !== this.questFilter) return false;
      if (this.questActFilter !== 'all') {
        if (this.questActFilter === 'side' && q.act != null) return false;
        if (this.questActFilter !== 'side' && q.act !== parseInt(this.questActFilter, 10)) return false;
      }
      if (this.questCivFilter !== 'all' && q.civilization !== this.questCivFilter && q.civilization !== 'both') return false;
      return true;
    });

    // Default selection
    if (!this.selectedCatalogQuestId && allQuests.length > 0) {
      this.selectedCatalogQuestId = allQuests[0].id;
    }
    const selectedQuest = questCatalogue.get(this.selectedCatalogQuestId) || allQuests[0] || null;

    // Lineage analysis
    const prereqChain = selectedQuest ? questCatalogue.getPrerequisitesChain(selectedQuest.id) : [];
    const directFollowups = selectedQuest ? questCatalogue.getDirectUnlocks(selectedQuest.id) : [];
    const directRequires = selectedQuest ? questCatalogue.getDirectRequirements(selectedQuest.id) : [];

    content.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <!-- Filters Toolbar -->
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
          <!-- Status Pills -->
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            <button class="ew-admin-btn ${this.questFilter === 'all' ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} btn-qfilter" data-qf="all" style="padding: 5px 10px; font-size: 12px;">Alle (${questCatalogue.getAll().length})</button>
            <button class="ew-admin-btn ${this.questFilter === 'active' ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} btn-qfilter" data-qf="active" style="padding: 5px 10px; font-size: 12px;">Aktiv</button>
            <button class="ew-admin-btn ${this.questFilter === 'available' ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} btn-qfilter" data-qf="available" style="padding: 5px 10px; font-size: 12px;">Verfügbar</button>
            <button class="ew-admin-btn ${this.questFilter === 'done' ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} btn-qfilter" data-qf="done" style="padding: 5px 10px; font-size: 12px;">Abgeschlossen</button>
            <button class="ew-admin-btn ${this.questFilter === 'locked' ? 'ew-admin-btn-primary' : 'ew-admin-btn-secondary'} btn-qfilter" data-qf="locked" style="padding: 5px 10px; font-size: 12px;">Gesperrt</button>
          </div>

          <!-- Act & Civilization Selectors -->
          <div style="display: flex; gap: 8px; align-items: center;">
            <select class="ew-admin-select" id="quest-act-select" style="padding: 5px 10px; font-size: 12px;">
              <option value="all" ${this.questActFilter === 'all' ? 'selected' : ''}>Alle Handlungsstränge</option>
              <option value="1" ${this.questActFilter === '1' ? 'selected' : ''}>Akt I – Das Vermächtnis</option>
              <option value="2" ${this.questActFilter === '2' ? 'selected' : ''}>Akt II – Vergessene Vergangenheit</option>
              <option value="3" ${this.questActFilter === '3' ? 'selected' : ''}>Akt III – Die verborgene Welt</option>
              <option value="4" ${this.questActFilter === '4' ? 'selected' : ''}>Akt IV – Vaelith erwacht</option>
              <option value="5" ${this.questActFilter === '5' ? 'selected' : ''}>Akt V – Die Wiederverbindung</option>
              <option value="6" ${this.questActFilter === '6' ? 'selected' : ''}>Akt VI – Das Neue Zeitalter</option>
              <option value="side" ${this.questActFilter === 'side' ? 'selected' : ''}>Nebenquests</option>
            </select>
            <select class="ew-admin-select" id="quest-civ-select" style="padding: 5px 10px; font-size: 12px;">
              <option value="all" ${this.questCivFilter === 'all' ? 'selected' : ''}>Alle Reiche</option>
              <option value="oberwelt" ${this.questCivFilter === 'oberwelt' ? 'selected' : ''}>Oberwelt</option>
              <option value="unterwelt" ${this.questCivFilter === 'unterwelt' ? 'selected' : ''}>Unterwelt</option>
              <option value="vaelith" ${this.questCivFilter === 'vaelith' ? 'selected' : ''}>Vaelith-Geflecht</option>
            </select>
            <button class="ew-admin-btn ew-admin-btn-secondary btn-complete-all-quests" style="font-size: 12px; padding: 5px 10px;">
              🏆 Alle Hauptquests abschließen
            </button>
          </div>
        </div>

        <!-- 2-Column Layout: Table Left, Dependency Inspector Right -->
        <div class="admin-split-layout-3">
          <!-- LEFT: Quest Catalogue Table -->
          <div class="admin-section-card" style="padding: 0; overflow: hidden;">
            <div style="max-height: 520px; overflow-y: auto;">
              <table class="quest-manager-table">
                <thead>
                  <tr>
                    <th>Quest & Lore-Strang</th>
                    <th>Zivilisation</th>
                    <th>Status</th>
                    <th>Fortschritt</th>
                  </tr>
                </thead>
                <tbody>
                  ${allQuests.length === 0 ? `<tr><td colspan="4" style="text-align: center; padding: 30px; color: var(--ew-text-muted);">${_t('admin.users.quest_empty', 'Keine Quests für diese Filterkriterien vorhanden.')}</td></tr>` : ''}
                  ${allQuests.map((q) => {
                    const qData = charQuests[q.id] || { state: q.autoStart ? 'active' : 'locked', step: 0, count: 0 };
                    const isSelected = selectedQuest && selectedQuest.id === q.id;
                    const qTitle = questCatalogue.getTitle(q);
                    const qCiv = questCatalogue.getCivilizationName(q.civilization);
                    const actDef = STORY_ACTS.find((a) => a.id === q.act);
                    const actTitle = q.act ? questCatalogue.getActTitle(q.act) : (q.kind === 'main' ? '⭐ Hauptquest' : '📜 Nebenquest');
                    return `
                      <tr class="quest-table-row ${isSelected ? 'selected' : ''}" data-qid="${q.id}" style="cursor: pointer; ${isSelected ? 'background: rgba(245, 205, 112, 0.12);' : ''}">
                        <td>
                          <b>${qTitle}</b>
                          <div style="font-size: 11px; color: var(--ew-text-muted);">
                            ${actTitle} · Giver: <code>${q.giver || 'Welt'}</code>
                          </div>
                        </td>
                        <td><span class="civ-pill ${q.civilization || 'oberwelt'}">${qCiv}</span></td>
                        <td><span class="quest-status-pill ${qData.state}">${qData.state.toUpperCase()}</span></td>
                        <td>
                          <span style="font-size: 12px;">Schritt ${(qData.step || 0) + 1}/${q.objectives?.length || 1}</span>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- RIGHT: Interactive Quest Dependency & Lineage Graph Inspector -->
          <div>
            ${selectedQuest ? `
              <div class="quest-dep-inspector">
                <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(222, 180, 100, 0.25); padding-bottom: 10px;">
                  <div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span class="civ-pill ${selectedQuest.civilization}">${questCatalogue.getCivilizationName(selectedQuest.civilization)}</span>
                      <span style="font-size: 11px; color: var(--ew-text-muted);">ID: <code>${selectedQuest.id}</code></span>
                    </div>
                    <h3 style="margin: 4px 0 0 0; font-family: 'Cinzel', serif; color: var(--ew-gold-light); font-size: 17px;">
                      ${questCatalogue.getTitle(selectedQuest)}
                    </h3>
                  </div>
                  <span class="quest-status-pill ${(charQuests[selectedQuest.id]?.state || (selectedQuest.autoStart ? 'active' : 'locked'))}">
                    ${(charQuests[selectedQuest.id]?.state || (selectedQuest.autoStart ? 'active' : 'locked')).toUpperCase()}
                  </span>
                </div>

                <!-- Lore & Description -->
                <p style="font-size: 12.5px; color: var(--ew-text-secondary); line-height: 1.4; margin: 0;">
                  ${questCatalogue.getDescription(selectedQuest) || questCatalogue.getSummary(selectedQuest)}
                </p>

                <!-- 1. PREREQUISITES CHAIN (Voraussetzungen - Rückverfolgung) -->
                <div class="dep-chain-box">
                  <div style="display: flex; align-items: center; justify-content: space-between;">
                    <b style="font-size: 11.5px; color: var(--ew-gold-light); text-transform: uppercase;">
                      🔗 ${_t('admin.users.quest_inspector_prereqs', 'Voraussetzungen (Ahnengalerie / Vorfahren)')}
                    </b>
                    <span style="font-size: 11px; color: var(--ew-text-muted);">${prereqChain.length} Vorläufer</span>
                  </div>
                  ${prereqChain.length === 0 ? `
                    <div style="font-size: 12px; color: #88e0a0;">✓ ${_t('admin.users.quest_inspector_no_prereqs', 'Keine Voraussetzungen (Start- oder Initial-Quest)')}</div>
                  ` : `
                    <div class="dep-pills-row">
                      ${prereqChain.map((pQ) => {
                        const isDone = charQuests[pQ.id]?.state === 'done';
                        const pTitle = questCatalogue.getTitle(pQ);
                        return `
                          <button class="dep-pill btn-inspect-dep-quest ${isDone ? '' : 'badge-alert'}" data-qid="${pQ.id}" title="${isDone ? 'Bereits abgeschlossen' : 'Noch offen'}">
                            <span>${isDone ? '✓' : '✗'} ${pTitle}</span>
                          </button>
                          <span class="dep-arrow">→</span>
                        `;
                      }).join('')}
                      <span class="dep-pill active">${questCatalogue.getTitle(selectedQuest)}</span>
                    </div>
                  `}
                </div>

                <!-- 2. UNLOCKED FOLLOWUPS (Folgequests - Vorwärtsverfolgung) -->
                <div class="dep-chain-box">
                  <div style="display: flex; align-items: center; justify-content: space-between;">
                    <b style="font-size: 11.5px; color: var(--ew-gold-light); text-transform: uppercase;">
                      🔓 ${_t('admin.users.quest_inspector_unlocks', 'Schaltet frei (Nachfolger)')}
                    </b>
                    <span style="font-size: 11px; color: var(--ew-text-muted);">${directFollowups.length} Quests</span>
                  </div>
                  ${directFollowups.length === 0 ? `
                    <div style="font-size: 12px; color: var(--ew-text-muted);">${_t('admin.users.quest_inspector_no_unlocks', 'Keine weiteren Folgequests (Endknoten)')}</div>
                  ` : `
                    <div class="dep-pills-row">
                      ${directFollowups.map((fQ) => `
                        <button class="dep-pill btn-inspect-dep-quest" data-qid="${fQ.id}">
                          <span>→ ${questCatalogue.getTitle(fQ)}</span>
                        </button>
                      `).join('')}
                    </div>
                  `}
                </div>

                <!-- 3. REWARDS & WORLD CHANGES -->
                <div style="background: rgba(0,0,0,0.3); padding: 10px 14px; border-radius: 6px; font-size: 12px;">
                  <b style="color: var(--ew-gold-light);">${_t('admin.users.quest_inspector_rewards', 'Belohnungen bei Abschluss')}</b>
                  <div style="display: flex; gap: 14px; margin-top: 6px; flex-wrap: wrap;">
                    ${selectedQuest.rewards?.xp ? `<div>⭐ <b>${selectedQuest.rewards.xp}</b> XP</div>` : ''}
                    ${selectedQuest.rewards?.gold ? `<div>🪙 <b>${selectedQuest.rewards.gold}</b> Gold</div>` : ''}
                    ${selectedQuest.rewards?.vaelithResonance ? `<div>⚡ <b>+${selectedQuest.rewards.vaelithResonance}</b> Vaelith-Resonanz</div>` : ''}
                    ${selectedQuest.rewards?.item ? `<div>🎁 Item: <b>${selectedQuest.rewards.item.name || selectedQuest.rewards.item.rarity}</b></div>` : ''}
                  </div>
                  ${selectedQuest.worldChanges?.length > 0 ? `
                    <div style="margin-top: 6px; font-size: 11px; color: #88e0a0;">
                      🌍 ${_t('admin.users.quest_inspector_world_changes', 'Weltstatus & Geflecht-Einfluss')}: <code>${selectedQuest.worldChanges.join(', ')}</code>
                    </div>
                  ` : ''}
                </div>

                <!-- 4. INSTANT ADMIN REPAIR CONTROLS -->
                <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px;">
                  <button class="ew-admin-btn ew-admin-btn-secondary btn-q-complete" data-qid="${selectedQuest.id}" style="flex: 1; color: #66e090;">
                    ✓ Sofort abschließen
                  </button>
                  <button class="ew-admin-btn ew-admin-btn-secondary btn-q-advance" data-qid="${selectedQuest.id}" style="color: #ffd54a;">
                    ⏭ Schritt +1
                  </button>
                  <button class="ew-admin-btn ew-admin-btn-secondary btn-q-start" data-qid="${selectedQuest.id}">
                    ▶ Aktivieren
                  </button>
                  <button class="ew-admin-btn ew-admin-btn-danger btn-q-reset" data-qid="${selectedQuest.id}">
                    ↺ Zurücksetzen
                  </button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    // Row selection in Quest Table
    content.querySelectorAll('.quest-table-row').forEach((row) => {
      row.addEventListener('click', () => {
        this.selectedCatalogQuestId = row.getAttribute('data-qid');
        this._renderQuestsTab(content, u, c);
      });
    });

    // Dependency pill click (allows jumping straight to ancestor/descendant quests!)
    content.querySelectorAll('.btn-inspect-dep-quest').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedCatalogQuestId = btn.getAttribute('data-qid');
        this._renderQuestsTab(content, u, c);
      });
    });

    // Filter Buttons
    content.querySelectorAll('.btn-qfilter').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.questFilter = btn.getAttribute('data-qf');
        this._renderQuestsTab(content, u, c);
      });
    });

    content.querySelector('#quest-act-select')?.addEventListener('change', (e) => {
      this.questActFilter = e.target.value;
      this._renderQuestsTab(content, u, c);
    });

    content.querySelector('#quest-civ-select')?.addEventListener('change', (e) => {
      this.questCivFilter = e.target.value;
      this._renderQuestsTab(content, u, c);
    });

    // Complete Quest Action
    content.querySelectorAll('.btn-q-complete').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        charQuests[qid] = { state: 'done', step: 99, count: 999 };
        authManager.saveUserCharacter(u.id, c);
        G.ui?.toast?.(`Quest "${qid}" als abgeschlossen markiert.`, 2.5);
        this._renderQuestsTab(content, u, c);
      });
    });

    // Advance Quest Step Action
    content.querySelectorAll('.btn-q-advance').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        const qDef = questCatalogue.get(qid) || QUEST_BY_ID[qid];
        if (!charQuests[qid]) charQuests[qid] = { state: 'active', step: 0, count: 0 };
        charQuests[qid].state = 'active';
        charQuests[qid].step = (charQuests[qid].step || 0) + 1;
        if (qDef && charQuests[qid].step >= (qDef.objectives?.length || 1)) {
          charQuests[qid].state = 'done';
        }
        authManager.saveUserCharacter(u.id, c);
        G.ui?.toast?.(`Quest "${qid}" um 1 Schritt vorangetrieben.`, 2.5);
        this._renderQuestsTab(content, u, c);
      });
    });

    // Start Quest Action
    content.querySelectorAll('.btn-q-start').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        charQuests[qid] = { state: 'active', step: 0, count: 0 };
        authManager.saveUserCharacter(u.id, c);
        G.ui?.toast?.(`Quest "${qid}" aktiviert!`, 2.5);
        this._renderQuestsTab(content, u, c);
      });
    });

    // Reset Quest Action
    content.querySelectorAll('.btn-q-reset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-qid');
        delete charQuests[qid];
        authManager.saveUserCharacter(u.id, c);
        G.ui?.toast?.(`Quest "${qid}" vollständig zurückgesetzt.`, 2.5);
        this._renderQuestsTab(content, u, c);
      });
    });

    // Complete All Quests
    content.querySelector('.btn-complete-all-quests')?.addEventListener('click', () => {
      for (const q of questCatalogue.getAll()) {
        if (q.kind === 'main') {
          charQuests[q.id] = { state: 'done', step: 99, count: 999 };
        }
      }
      authManager.saveUserCharacter(u.id, c);
      G.ui?.toast?.('Alle Hauptquests aus dem Katalog als abgeschlossen markiert!', 3.0);
      this._renderQuestsTab(content, u, c);
    });
  }

  // 6. SECURITY & LOGS TAB
  _renderSecurityTab(content, u) {
    const errors = u.errors || [];
    const cheats = u.cheatAttempts || [];
    const anomalies = u.anomalies || [];

    content.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <div style="display: flex; align-items: center; justify-content: space-between; background: rgba(0,0,0,0.3); padding: 12px 16px; border-radius: 8px;">
          <div>
            <b>Sicherheits-Audit & Überwachungsprotokolle</b>
            <div style="font-size: 12px; color: var(--ew-text-secondary);">${errors.length} Fehler · ${cheats.length} Cheatversuche · ${anomalies.length} Auffälligkeiten registriert</div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="ew-admin-btn ew-admin-btn-secondary btn-simulate-error" style="font-size: 11.5px;">+ Test-Fehler</button>
            <button class="ew-admin-btn ew-admin-btn-secondary btn-simulate-cheat" style="font-size: 11.5px;">+ Test-Cheatversuch</button>
            <button class="ew-admin-btn ew-admin-btn-danger btn-clear-security" style="font-size: 11.5px;">Logs bereinigen</button>
          </div>
        </div>

        <div class="admin-split-layout">
          <!-- Left: Cheatversuche -->
          <div class="admin-section-card">
            <div class="admin-section-title">
              <span>🚨 Detektierte Cheatversuche (${cheats.length})</span>
            </div>
            <div style="max-height: 420px; overflow-y: auto;">
              ${cheats.length === 0 ? `<div style="padding: 20px; text-align: center; color: var(--ew-text-muted);">Keine Cheatversuche registriert. Der Spieler verhält sich unauffällig.</div>` : ''}
              ${cheats.map((cEntry) => `
                <div class="security-entry severity-${cEntry.severity || 'MEDIUM'}">
                  <div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                      <span class="severity-pill ${cEntry.severity || 'MEDIUM'}">${cEntry.severity || 'MEDIUM'}</span>
                      <b style="font-size: 13px; color: var(--ew-text-primary);">${cEntry.description}</b>
                    </div>
                    <div style="font-size: 11.5px; color: var(--ew-text-secondary);">Typ: <code>${cEntry.type}</code> · Details: <code>${JSON.stringify(cEntry.details || {})}</code></div>
                    <div style="font-size: 10.5px; color: var(--ew-text-muted); margin-top: 4px;">Zeitpunkt: ${new Date(cEntry.timestamp).toLocaleString('de-DE')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Right: Verursachte Fehler -->
          <div class="admin-section-card">
            <div class="admin-section-title">
              <span>⚠️ Verursachte Fehler & Stacktraces (${errors.length})</span>
            </div>
            <div style="max-height: 420px; overflow-y: auto;">
              ${errors.length === 0 ? `<div style="padding: 20px; text-align: center; color: var(--ew-text-muted);">Keine Laufzeitfehler bei diesem Benutzer aufgetreten.</div>` : ''}
              ${errors.map((eEntry) => `
                <div class="security-entry severity-LOW" style="border-left-color: #ff9999;">
                  <div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                      <span class="severity-pill LOW" style="background: #bb4444;">${eEntry.type || 'Error'}</span>
                      <b style="font-size: 13px; color: #ffcccc;">${eEntry.message}</b>
                    </div>
                    ${eEntry.stack ? `<pre style="font-size: 10.5px; color: var(--ew-text-muted); background: rgba(0,0,0,0.4); padding: 6px; border-radius: 4px; overflow-x: auto; max-height: 80px;">${eEntry.stack}</pre>` : ''}
                    <div style="font-size: 10.5px; color: var(--ew-text-muted); margin-top: 4px;">Gebiet: <code>${eEntry.area || 'client'}</code> · Zeitpunkt: ${new Date(eEntry.timestamp).toLocaleString('de-DE')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    content.querySelector('.btn-simulate-error')?.addEventListener('click', () => {
      authManager.logUserError(u.id, {
        type: 'TypeError',
        message: 'Cannot read properties of undefined (reading "castSpell")',
        stack: 'at PlayerController.castSpell (src/combat/skills.js:42:15)\nat EmberKernel.tick (src/engine/emberKernel.js:380:12)',
        area: 'greyfields',
      });
      this._renderSecurityTab(content, u);
      G.ui?.toast?.('Test-Fehler erzeugt.', 2.0);
    });

    content.querySelector('.btn-simulate-cheat')?.addEventListener('click', () => {
      authManager.logCheatAttempt(u.id, {
        type: 'speedhack',
        severity: 'HIGH',
        description: 'Unzulässige Spielergeschwindigkeit (18.4 m/s gemessen, Limit: 7.5 m/s)',
        details: { expected: 7.5, measured: 18.4, delta: 10.9 },
      });
      this._renderSecurityTab(content, u);
      G.ui?.toast?.('Test-Cheatversuch im Log registriert.', 2.0);
    });

    content.querySelector('.btn-clear-security')?.addEventListener('click', () => {
      if (confirm('Alle Sicherheits- und Fehlerlogs für diesen Benutzer leeren?')) {
        authManager.clearSecurityLogs(u.id);
        this._renderSecurityTab(content, u);
        G.ui?.toast?.('Logs gelöscht.', 2.0);
      }
    });
  }

  // 7. PERMISSIONS TAB
  _renderPermissionsTab(content, u) {
    const p = u.permissions || {};
    content.innerHTML = `
      <div class="permissions-list">
        <label class="checkbox-row">
          <input type="checkbox" id="perm-build" ${p.canBuild ? 'checked' : ''} />
          <div>
            <b>Builder-Modus freigeschaltet</b>
            <div class="perm-desc">Erlaubt das Platzieren von fertigen Gebäuden, Deko und Zäunen in Emberwatch.</div>
          </div>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="perm-designer" ${p.canUseDesigner ? 'checked' : ''} />
          <div>
            <b>Gebäude-Designer (Architekten-Studio) freigeschaltet</b>
            <div class="perm-desc">Zugang zum modularen CAD-Gebäude-Editor im Hauptmenü.</div>
          </div>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="perm-admin" ${p.canAccessAdmin ? 'checked' : ''} />
          <div>
            <b>Admin-Suite Zugang</b>
            <div class="perm-desc">Darf das Herrschafts- & Adminpanel öffnen und Systemdaten einsehen.</div>
          </div>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="perm-travel" ${p.canFastTravel ? 'checked' : ''} />
          <div>
            <b>Schnellreise & Wegpunkte aktiv</b>
            <div class="perm-desc">Darf Obelisken und die Weltkarte zur Schnellreise nutzen.</div>
          </div>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="perm-tame" ${p.canTameAnimals ? 'checked' : ''} />
          <div>
            <b>Bestiarium & Reittierzucht freigeschaltet</b>
            <div class="perm-desc">Darf Tiere zähmen, im Stall halten, kreuzen und reiten.</div>
          </div>
        </label>
        <label class="checkbox-row">
          <input type="checkbox" id="perm-spawn" ${p.canSpawnItems ? 'checked' : ''} />
          <div>
            <b>Item-Spawn & Cheat-Rechte aktiv</b>
            <div class="perm-desc">Erlaubt das Erzeugen von Gegenständen über Konsole oder Admin-Tresor.</div>
          </div>
        </label>
      </div>
    `;
  }

  // 8. SANCTIONS TAB
  _renderSanctionsTab(content, u) {
    content.innerHTML = `
      <div class="sanctions-panel">
        <div class="sanctions-actions">
          <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-issue-warn">
            <span class="btn-icon">${UI_ICONS.warning || '!'}</span>
            <span>Verwarnung aussprechen</span>
          </button>
          <button class="ew-admin-btn ${u.status === 'banned' ? 'ew-admin-btn-primary' : 'ew-admin-btn-danger'}" id="btn-toggle-ban">
            <span class="btn-icon">${UI_ICONS.ban || 'X'}</span>
            <span>${u.status === 'banned' ? 'Bann aufheben' : 'Benutzer sperren (Bann)'}</span>
          </button>
          <button class="ew-admin-btn ew-admin-btn-danger" id="btn-delete-user" style="margin-left: auto;">
            <span class="btn-icon">${UI_ICONS.delete || '✕'}</span>
            <span>Account löschen</span>
          </button>
        </div>

        <div class="warnings-history-wrap">
          <b style="font-size: 13px; color: var(--ew-gold-light);">Bisherige Verwarnungen (${(u.warnings || []).length})</b>
          <div style="margin-top: 8px;">
            ${(u.warnings || []).length === 0 ? `<div style="font-size: 12.5px; color: var(--ew-text-muted);">Keine Verwarnungen verzeichnet.</div>` : ''}
            ${(u.warnings || []).map((w) => `
              <div class="warning-entry">
                <span><b>${w.reason}</b> (von ${w.issuer})</span>
                <span style="font-size: 11px; color: var(--ew-text-muted); float: right;">${new Date(w.timestamp).toLocaleDateString('de-DE')}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    content.querySelector('#btn-issue-warn')?.addEventListener('click', () => {
      const reason = prompt('Grund für die Verwarnung:');
      if (reason && reason.trim()) {
        authManager.addWarning(u.id, reason.trim());
        this.openUserDetail(u.id);
        G.ui?.toast?.(`Verwarnung an "${u.username}" ausgesprochen.`, 3.0);
      }
    });

    content.querySelector('#btn-toggle-ban')?.addEventListener('click', () => {
      const isBanned = u.status === 'banned';
      if (!isBanned) {
        const reason = prompt('Grund für den Ausschluss (Bann):');
        if (reason && reason.trim()) {
          authManager.setBan(u.id, true, reason.trim());
          this.openUserDetail(u.id);
          G.ui?.toast?.(`Benutzer "${u.username}" gesperrt!`, 3.0);
        }
      } else {
        authManager.setBan(u.id, false);
        this.openUserDetail(u.id);
        G.ui?.toast?.(`Bann für "${u.username}" aufgehoben.`, 3.0);
      }
    });

    content.querySelector('#btn-delete-user')?.addEventListener('click', () => {
      if (confirm(`Möchtest du den Account "${u.username}" wirklich unwiderruflich löschen?`)) {
        authManager.deleteUser(u.id);
        this.closeUserDetail();
        G.ui?.toast?.(`Account "${u.username}" gelöscht.`, 3.0);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // COMMIT / SAVE ALL USER CHANGES
  // ---------------------------------------------------------------------------

  _commitUserChanges() {
    const root = this.container;
    if (!root || !this.editingUser) return;
    const u = this.editingUser;
    const c = this._getSelectedCharacter();

    // Account inputs
    const nameInput = root.querySelector('#edit-username');
    if (nameInput) u.username = nameInput.value.trim();
    const emailInput = root.querySelector('#edit-email');
    if (emailInput) u.email = emailInput.value.trim();
    const roleSelect = root.querySelector('#edit-role');
    if (roleSelect) {
      u.role = roleSelect.value;
      u.permissions = u.permissions || {};
      u.permissions.canBuild = u.role === 'admin' || u.role === 'builder' || u.role === 'editor';
      u.permissions.canUseDesigner = u.role === 'admin' || u.role === 'builder' || u.role === 'editor';
      u.permissions.canEditOfficialBlueprints = u.role === 'admin' || u.role === 'editor';
      u.permissions.canAccessAdmin = u.role === 'admin' || u.role === 'editor';
      u.permissions.canManageCatalogue = u.role === 'admin' || u.role === 'editor';
      if (u.role === 'admin') u.permissions.canSpawnItems = true;
    }
    const statusSelect = root.querySelector('#edit-status');
    if (statusSelect) u.status = statusSelect.value;
    const notesInput = root.querySelector('#edit-notes');
    if (notesInput) u.notes = notesInput.value.trim();

    // Character inputs if currently mounted
    const charName = root.querySelector('#char-name');
    if (charName) c.name = charName.value.trim();
    const charCls = root.querySelector('#char-cls');
    if (charCls) c.cls = charCls.value;
    const charLevel = root.querySelector('#char-level');
    if (charLevel) c.level = parseInt(charLevel.value, 10) || 1;
    const charXp = root.querySelector('#char-xp');
    if (charXp) c.xp = parseInt(charXp.value, 10) || 0;
    const charHp = root.querySelector('#char-hp');
    if (charHp) c.hp = parseInt(charHp.value, 10) || 120;
    const charMaxHp = root.querySelector('#char-maxhp');
    if (charMaxHp) c.maxHp = parseInt(charMaxHp.value, 10) || 120;
    const charSpeed = root.querySelector('#char-speed');
    if (charSpeed) c.speed = parseFloat(charSpeed.value) || 6.5;
    const charMf = root.querySelector('#char-mf');
    if (charMf) c.magicFind = parseInt(charMf.value, 10) || 0;
    const charGold = root.querySelector('#char-gold');
    if (charGold) c.gold = parseInt(charGold.value, 10) || 0;
    const charEssence = root.querySelector('#char-essence');
    if (charEssence) c.essence = parseInt(charEssence.value, 10) || 0;

    if (!c.materials) c.materials = {};
    const charScrap = root.querySelector('#char-scrap');
    if (charScrap) c.materials.scrap = parseInt(charScrap.value, 10) || 0;
    const charDust = root.querySelector('#char-dust');
    if (charDust) c.materials.dust = parseInt(charDust.value, 10) || 0;
    const charEmbers = root.querySelector('#char-embers');
    if (charEmbers) c.materials.embers = parseInt(charEmbers.value, 10) || 0;
    const charPotions = root.querySelector('#char-potions');
    if (charPotions) c.potions = parseInt(charPotions.value, 10) || 0;
    const charScrolls = root.querySelector('#char-scrolls');
    if (charScrolls) c.scrolls = parseInt(charScrolls.value, 10) || 0;

    if (!c.location) c.location = {};
    const charArea = root.querySelector('#char-area');
    if (charArea) c.location.area = charArea.value;
    const charDiff = root.querySelector('#char-diff');
    if (charDiff) c.difficulty = charDiff.value;
    const charX = root.querySelector('#char-x');
    if (charX) c.location.x = parseFloat(charX.value) || 0;
    const charZ = root.querySelector('#char-z');
    if (charZ) c.location.z = parseFloat(charZ.value) || 0;

    // Permissions
    if (!u.permissions) u.permissions = {};
    const pBuild = root.querySelector('#perm-build');
    if (pBuild) u.permissions.canBuild = pBuild.checked;
    const pDesigner = root.querySelector('#perm-designer');
    if (pDesigner) u.permissions.canUseDesigner = pDesigner.checked;
    const pAdmin = root.querySelector('#perm-admin');
    if (pAdmin) u.permissions.canAccessAdmin = pAdmin.checked;
    const pTravel = root.querySelector('#perm-travel');
    if (pTravel) u.permissions.canFastTravel = pTravel.checked;
    const pTame = root.querySelector('#perm-tame');
    if (pTame) u.permissions.canTameAnimals = pTame.checked;
    const pSpawn = root.querySelector('#perm-spawn');
    if (pSpawn) u.permissions.canSpawnItems = pSpawn.checked;

    // Save Character
    authManager.saveUserCharacter(u.id, c);

    // Save User Updates
    authManager.updateUser(u.id, {
      username: u.username,
      email: u.email,
      role: u.role,
      status: u.status,
      notes: u.notes,
      permissions: u.permissions,
    });

    this.closeUserDetail();
    G.ui?.toast?.(`Änderungen für Benutzer "${u.username}" erfolgreich gespeichert & live übernommen!`, 3.0);
  }

  destroy() {
    this.container = null;
  }
}
