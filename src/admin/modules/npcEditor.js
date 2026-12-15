/**
 * ============================================================================
 * EMBERWILD ADMIN NPC- & SEELEN-ARCHITEKT (NPC EDITOR MODULE)
 * ============================================================================
 * Vollwertiger NPC-Editor zur Konfiguration aller Charaktere, Jobs,
 * Spawn-, Despawn- und Alternativplätzen (Amboss, Busch, Bank, Feuer),
 * mit direkter Verknüpfung zum Quest-System und dynamischen Text-Erwähnungen.
 * ============================================================================
 */

import { npcCatalogue } from '../../core/catalog/npcCatalogue.js';
import { questCatalogue } from '../../core/catalog/questCatalogue.js';
import { G } from '../../core/G.js';
import { TASK_CHAINS } from '../../npcs/npcProfiles.js';
import { GIFT_CATALOG, npcSocial } from '../../npcs/npcSocial.js';
import { npcMemory } from '../../npcs/npcMemory.js';
import { TOWN_POIS } from '../../npcs/villagerAI.js?v=83';

export const NPC_JOBS = [
  { id: 'guard_captain', label: 'Wachkommandant / Soldat' },
  { id: 'blacksmith', label: 'Schmied / Waffenmeister' },
  { id: 'healer', label: 'Heiler / Ordenspriester' },
  { id: 'merchant', label: 'Fernhändler / Schankwirt' },
  { id: 'stonemason', label: 'Steinmetz / Baumeister' },
  { id: 'miner', label: 'Bergmann / Erzschürfer' },
  { id: 'gatherer', label: 'Kräuter- & Pilz-Sammler' },
  { id: 'woodcutter', label: 'Holzfäller & Zimmermann' },
  { id: 'chronicler', label: 'Chronist / Glockenhüter' },
  { id: 'farmer', label: 'Bauer / Viehhirt' },
  { id: 'elder', label: 'Dorfältester / Weiser' },
  { id: 'beastmaster', label: 'Bestienmeister / Tierpfleger' },
];

export const ALT_SPOT_TYPES = [
  { id: 'anvil', label: 'Amboss (Schmiedearbeit)' },
  { id: 'grindstone', label: 'Schleifstein (Klingen schärfen)' },
  { id: 'water_tub', label: 'Löschtrog / Brunnen' },
  { id: 'bush', label: 'Beeren- & Kräuterbusch' },
  { id: 'tree', label: 'Flüster-Baum / Holzstapel' },
  { id: 'stone_block', label: 'Quaderstein behauen' },
  { id: 'inspection', label: 'Bauwerks-Inspektion' },
  { id: 'campfire', label: 'Lagerfeuer (Aufwärmen)' },
  { id: 'bench', label: 'Sitzbank (Ausruhen)' },
  { id: 'chest', label: 'Lagertruhe / Vorräte prüfen' },
  { id: 'candles', label: 'Weihekerzen / Gebet' },
  { id: 'bookshelf', label: 'Bücherregal / Pergamente' },
  { id: 'bell', label: 'Glockenseil' },
  { id: 'ore_vein', label: 'Erzader in Wand' },
];

export class AdminNpcEditorModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;
    this.selectedNpcId = 'bram';
    this.draftNpc = null;
    this.activeTab = 'general'; // 'general' | 'job' | 'spots' | 'quests' | 'mentions'
    this.searchQuery = '';
    this.filterCiv = 'all';
    this.filterJob = 'all';
  }

  mount(containerEl) {
    this.container = containerEl;
    const all = npcCatalogue.getAll();
    if (!this.selectedNpcId || !npcCatalogue.get(this.selectedNpcId)) {
      this.selectedNpcId = all[0]?.id || 'bram';
    }
    this._initDraft();
    this.render();
  }

  unmount() {
    this.container = null;
  }

  _initDraft() {
    const orig = npcCatalogue.get(this.selectedNpcId);
    if (orig) {
      this.draftNpc = JSON.parse(JSON.stringify(orig));
    } else {
      this.draftNpc = {
        id: `npc_${Date.now()}`,
        name: 'Neuer Charakter',
        title: 'Bürger von Hallstein',
        gender: 'male',
        age: 30,
        civilization: 'crown',
        lore: 'Ein neuer Anwohner in den Gefilden von Emberwild.',
        voice: 'gruff',
        jobId: 'guard_captain',
        jobTitle: 'Wächter',
        workMode: 'work',
        spawnPoint: { x: 0, z: 0, rot: 0, label: 'Spawn' },
        despawnPoint: { x: 0, z: 0, rot: 0, label: 'Despawn' },
        workSpot: { x: 0, z: 0, rot: 0, label: 'Arbeitsplatz' },
        socketId: '',
        altSpots: [],
        barks: [],
        personality: { diligence: 75, sociability: 60, curiosity: 60, courage: 70, chronotype: 'balanced' },
        habit: 'Geht fleißig dem Tagwerk in Hallstein nach.',
        chainId: '',
        eveningPoi: 'campfire_s',
        lovedGifts: ['warm_ale'],
        likedGifts: ['herb_pouch'],
        ties: [],
      };
    }
    if (!this.draftNpc.personality) {
      this.draftNpc.personality = { diligence: 75, sociability: 60, curiosity: 60, courage: 70, chronotype: 'balanced' };
    }
    if (!Array.isArray(this.draftNpc.lovedGifts)) this.draftNpc.lovedGifts = ['warm_ale'];
    if (!Array.isArray(this.draftNpc.likedGifts)) this.draftNpc.likedGifts = [];
    if (!Array.isArray(this.draftNpc.ties)) this.draftNpc.ties = [];
  }

  selectNpc(npcId) {
    this.selectedNpcId = npcId;
    this._initDraft();
    this.render();
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'ew-admin-section ew-npc-editor-section';

    // 1. Header Bar
    const header = document.createElement('div');
    header.className = 'ew-admin-sec-header';
    header.innerHTML = `
      <div class="ew-admin-sec-title-group">
        <div class="ew-admin-sec-icon">👤</div>
        <div>
          <h2 class="ew-admin-sec-title">NPC- & Seelen-Architekt</h2>
          <p class="ew-admin-sec-subtitle">Stammdaten, Berufe, Spawn-/Arbeits- & Alternativ-Plätze, Quest-Verknüpfungen und dynamische Text-Erwähnungen.</p>
        </div>
      </div>
      <div class="ew-admin-sec-actions">
        <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-export-npcs">Katalog JSON</button>
        <button class="ew-admin-btn ew-admin-btn-primary" id="btn-new-npc">+ Neuer NPC</button>
      </div>
    `;
    root.appendChild(header);

    // 2. Compact Toolbar (Search & Filter)
    const toolbar = document.createElement('div');
    toolbar.className = 'ew-admin-toolbar ew-admin-toolbar-compact';
    toolbar.innerHTML = `
      <div class="ew-admin-toolbar-row">
        <div class="ew-admin-search-wrap ew-admin-search-wrap-compact">
          <span class="search-icon">🔍</span>
          <input type="text" class="ew-admin-search-input ew-admin-input-compact" id="npc-search-input"
            placeholder="NPC nach Name, Titel oder ID suchen..." value="${escapeHtml(this.searchQuery)}" />
        </div>
        <select class="ew-admin-select ew-admin-select-compact" id="npc-filter-civ">
          <option value="all" ${this.filterCiv === 'all' ? 'selected' : ''}>Alle Reiche / Fraktionen</option>
          <option value="crown" ${this.filterCiv === 'crown' ? 'selected' : ''}>Krone von Hallstein (Oberwelt)</option>
          <option value="unterwelt" ${this.filterCiv === 'unterwelt' ? 'selected' : ''}>Schlund von Kaelor (Unterwelt)</option>
          <option value="vaelith" ${this.filterCiv === 'vaelith' ? 'selected' : ''}>Vaelith-Geflecht</option>
          <option value="both" ${this.filterCiv === 'both' ? 'selected' : ''}>Beide Reiche (Neutral)</option>
        </select>
        <select class="ew-admin-select ew-admin-select-compact" id="npc-filter-job">
          <option value="all" ${this.filterJob === 'all' ? 'selected' : ''}>Alle Berufe</option>
          ${NPC_JOBS.map((j) => `<option value="${j.id}" ${this.filterJob === j.id ? 'selected' : ''}>${j.label}</option>`).join('')}
        </select>
        <span class="ew-admin-count-pill ew-admin-count-pill-compact" id="npc-count-pill">${npcCatalogue.getAll().length} Seelen im Register</span>
      </div>
    `;
    root.appendChild(toolbar);

    // 3. Two-Column Workspace (Left: NPC Catalogue List / Right: Multi-Tab Detail Inspector)
    const bodyGrid = document.createElement('div');
    bodyGrid.className = 'npc-editor-2col-grid';

    // LEFT COLUMN: Catalogue List
    const leftCol = document.createElement('div');
    leftCol.className = 'ew-admin-card npc-list-card';
    leftCol.innerHTML = this._buildLeftNpcListHTML();
    bodyGrid.appendChild(leftCol);

    // RIGHT COLUMN: Detailed Editor
    const rightCol = document.createElement('div');
    rightCol.className = 'ew-admin-card npc-inspector-card';
    rightCol.innerHTML = this._buildRightNpcInspectorHTML();
    bodyGrid.appendChild(rightCol);

    root.appendChild(bodyGrid);
    this.container.appendChild(root);

    this._bindEvents(root);
  }

  _getFilteredNpcs() {
    return npcCatalogue.getAll().filter((npc) => {
      if (this.filterCiv !== 'all' && npc.civilization !== this.filterCiv) return false;
      if (this.filterJob !== 'all' && npc.jobId !== this.filterJob) return false;
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        const matchName = (npc.name || '').toLowerCase().includes(q);
        const matchTitle = (npc.title || '').toLowerCase().includes(q);
        const matchId = (npc.id || '').toLowerCase().includes(q);
        const matchLore = (npc.lore || '').toLowerCase().includes(q);
        if (!matchName && !matchTitle && !matchId && !matchLore) return false;
      }
      return true;
    });
  }

  _buildLeftNpcListHTML() {
    const npcs = this._getFilteredNpcs();

    const itemsHtml = npcs.map((npc) => {
      const isSelected = npc.id === this.selectedNpcId;
      const jobDef = NPC_JOBS.find((j) => j.id === npc.jobId) || NPC_JOBS[0];
      const linkedQuests = npcCatalogue.getQuestsForNpc(npc.id);
      return `
        <div class="npc-cat-item ${isSelected ? 'active' : ''}" data-npc-id="${escapeHtml(npc.id)}">
          <div class="npc-item-avatar-box">
            <span class="npc-avatar-glyph">${npc.gender === 'female' ? '👩' : '👨'}</span>
            <span class="npc-civ-badge civ-${npc.civilization || 'crown'}">${(npc.civilization || 'crown')[0].toUpperCase()}</span>
          </div>
          <div class="npc-item-meta">
            <div class="npc-item-name-row">
              <b class="npc-item-name">${escapeHtml(npc.name)}</b>
              <small class="npc-item-age">${npc.age || 30} J.</small>
            </div>
            <div class="npc-item-title">${escapeHtml(npc.title || jobDef.label)}</div>
            <div class="npc-item-tags-row">
              <span class="npc-tag-job">${escapeHtml(npc.jobTitle || '')}</span>
              ${linkedQuests.length > 0 ? `<span class="npc-tag-quest" title="${linkedQuests.length} verknüpfte Quests">${linkedQuests.length} Quests</span>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="ew-admin-card-header">
        <div class="card-title">NPC-Verzeichnis (${npcs.length})</div>
      </div>
      <div class="npc-list-scroll">
        ${itemsHtml || '<div style="padding:20px;text-align:center;color:var(--ew-text-muted);">Keine passenden Charaktere gefunden.</div>'}
      </div>
    `;
  }

  _buildRightNpcInspectorHTML() {
    const n = this.draftNpc;
    if (!n) {
      return `<div style="padding:40px;text-align:center;color:var(--ew-text-muted);">Kein Charakter ausgewählt.</div>`;
    }

    const linkedQuests = npcCatalogue.getQuestsForNpc(n.id);

    return `
      <div class="ew-admin-card-header npc-detail-header">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="npc-large-avatar">${n.gender === 'female' ? '👩' : '👨'}</div>
          <div>
            <div class="card-title" style="font-size:15px;color:var(--ew-gold-bright);">${escapeHtml(n.name)} <code style="font-size:11px;opacity:0.75;">(${escapeHtml(n.id)})</code></div>
            <div style="font-size:12px;color:var(--ew-text-secondary);">${escapeHtml(n.title)} · ${escapeHtml(n.jobTitle)}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button class="ew-admin-btn ew-admin-btn-secondary small" id="btn-delete-npc" style="color:#f87171;" title="Charakter entfernen">Löschen</button>
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-save-npc">NPC speichern</button>
        </div>
      </div>

      <!-- Tab Bar -->
      <div class="quest-section-tabs-compact npc-tabs-row">
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'general' ? 'active' : ''}" data-npc-tab="general">
          1. Stammdaten & Identität
        </button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'job' ? 'active' : ''}" data-npc-tab="job">
          2. Beruf, Job & Barks
        </button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'mind' ? 'active' : ''}" data-npc-tab="mind">
          3. KI, Persönlichkeit & Bindungen
        </button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'spots' ? 'active' : ''}" data-npc-tab="spots">
          4. Arbeitsplatz-Sockets (${(n.altSpots || []).length})
        </button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'quests' ? 'active' : ''}" data-npc-tab="quests">
          5. Quests (${linkedQuests.length})
        </button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'mentions' ? 'active' : ''}" data-npc-tab="mentions">
          6. Dynamische Tags
        </button>
      </div>

      <div class="npc-inspector-body-scroll">
        <!-- TAB 1: STAMMDATEN & IDENTITÄT -->
        ${this.activeTab === 'general' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">Charakter-Identität & Lore-Hintergrund</div>
            <div class="quest-sec-hint">Lege Name, Alter, Geschlecht, Zivilisation und Geschichte fest. Wenn du den Namen hier anpasst, wird er über <code>{npc:${n.id}:name}</code> automatisch in allen Quests synchronisiert!</div>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Vollständiger Name</span></div>
              <input type="text" class="ew-admin-input" id="npcf-name" value="${escapeHtml(n.name)}" />
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Offizieller Titel / Ehrentitel</span></div>
              <input type="text" class="ew-admin-input" id="npcf-title" value="${escapeHtml(n.title)}" />
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Geschlecht</span></div>
              <select class="ew-admin-select" id="npcf-gender">
                <option value="male" ${n.gender === 'male' ? 'selected' : ''}>Männlich</option>
                <option value="female" ${n.gender === 'female' ? 'selected' : ''}>Weiblich</option>
                <option value="other" ${n.gender === 'other' ? 'selected' : ''}>Divers / Mythisch</option>
              </select>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Alter (Jahre)</span></div>
              <input type="number" class="ew-admin-input" id="npcf-age" value="${n.age || 30}" min="10" max="150" />
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Zivilisation / Reichszugehörigkeit</span></div>
              <select class="ew-admin-select" id="npcf-civ">
                <option value="crown" ${n.civilization === 'crown' ? 'selected' : ''}>Krone von Emberwatch (Oberwelt)</option>
                <option value="unterwelt" ${n.civilization === 'unterwelt' ? 'selected' : ''}>Schlund von Kaelor (Unterwelt)</option>
                <option value="vaelith" ${n.civilization === 'vaelith' ? 'selected' : ''}>Vaelith-Geflecht (Uralte Haine)</option>
                <option value="both" ${n.civilization === 'both' ? 'selected' : ''}>Beide Reiche (Neutraler Wanderer)</option>
              </select>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Stimm- & Wesens-Charakter</span></div>
              <select class="ew-admin-select" id="npcf-voice">
                <option value="gruff" ${n.voice === 'gruff' ? 'selected' : ''}>Mürrisch & Kraftvoll (Gruff)</option>
                <option value="low" ${n.voice === 'low' ? 'selected' : ''}>Ruhig & Tief (Low)</option>
                <option value="soft" ${n.voice === 'soft' ? 'selected' : ''}>Sanft & Fürsorglich (Soft)</option>
                <option value="sly" ${n.voice === 'sly' ? 'selected' : ''}>Verschlagen & Gerissen (Sly)</option>
                <option value="mystic" ${n.voice === 'mystic' ? 'selected' : ''}>Geheimnisvoll & Mystisch (Mystic)</option>
                <option value="child" ${n.voice === 'child' ? 'selected' : ''}>Kindlich & Verspielt (Child)</option>
              </select>
            </div>
          </div>

          <div class="config-field" style="margin-top:12px;">
            <div class="config-field-label"><span>Hintergrundgeschichte & Charakterzüge (Lore)</span></div>
            <textarea class="ew-admin-textarea" id="npcf-lore" rows="4">${escapeHtml(n.lore || '')}</textarea>
          </div>
        ` : ''}

        <!-- TAB 2: BERUF, JOB & BARK-DIALOGE -->
        ${this.activeTab === 'job' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">Beruf, Arbeitsmodus & Vorbeigeh-Ausrufe (Barks)</div>
            <div class="quest-sec-hint">Barks sind spontane, kurze Sätze, die der Charakter spricht, wenn ein Spieler in seine Nähe tritt.</div>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Berufs-Kategorie</span></div>
              <select class="ew-admin-select" id="npcf-job-id">
                ${NPC_JOBS.map((j) => `<option value="${j.id}" ${n.jobId === j.id ? 'selected' : ''}>${j.label}</option>`).join('')}
              </select>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Anzeigename des Berufs</span></div>
              <input type="text" class="ew-admin-input" id="npcf-job-title" value="${escapeHtml(n.jobTitle || '')}" placeholder="z.B. Waffenmeister, Ordens-Heilerin" />
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Verhaltens- & Arbeitsmodus</span></div>
              <select class="ew-admin-select" id="npcf-work-mode">
                <option value="work" ${n.workMode === 'work' ? 'selected' : ''}>Stationäre Arbeit (Arbeitsplatz & Alternativplätze)</option>
                <option value="patrol" ${n.workMode === 'patrol' ? 'selected' : ''}>Wachpatrouille (Wandert zwischen Punkten)</option>
                <option value="wander" ${n.workMode === 'wander' ? 'selected' : ''}>Freies Umherstreifen (Dorfleben)</option>
                <option value="idle" ${n.workMode === 'idle' ? 'selected' : ''}>Rastend / Ruhend (Steht am Stammplatz)</option>
              </select>
            </div>
          </div>

          <div class="config-field" style="margin-top:14px;">
            <div class="config-field-label">
              <span>Vorbeigeh-Ausrufe & Sätze (Barks)</span>
              <button class="ew-admin-btn ew-admin-btn-small" id="btn-add-bark">+ Satz hinzufügen</button>
            </div>
            <div class="linked-quests-pill-list" id="npc-barks-list" style="margin-top:8px;">
              ${(n.barks || []).map((bark, idx) => `
                <div class="linked-quest-pill" style="width:100%;display:flex;align-items:center;gap:6px;">
                  <span style="font-size:12px;">💬</span>
                  <input type="text" class="ew-admin-input bark-edit-input" data-bark-idx="${idx}" value="${escapeHtml(bark)}" style="flex:1;" />
                  <button class="btn-remove-bark" data-bark-idx="${idx}">✕</button>
                </div>
              `).join('')}
              ${(n.barks || []).length === 0 ? '<div style="color:var(--ew-text-muted);font-size:12px;">Noch keine Ausrufe eingetragen.</div>' : ''}
            </div>
          </div>
        ` : ''}

        <!-- TAB 3: HALLSTEIN LIVING MINDS — PERSÖNLICHKEIT, ABLAUFKETTE, GABEN & BEZIEHUNGEN -->
        ${this.activeTab === 'mind' ? this._buildMindTabHTML(n) : ''}

        <!-- TAB 4: SPOTS & DYNAMISCHE 3D-SOCKETS -->
        ${this.activeTab === 'spots' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">Dynamische 3D-Gebäude-Sockets, Spawn & Alternativ-Plätze</div>
            <div class="quest-sec-hint">Wähle einen kalibrierten 3D-Arbeitsplatz-Socket aus Hallstein, damit der Bewohner sich automatisch an verschobene oder gedrehte Gebäude anpasst und keinen anderen NPC blockiert.</div>
          </div>

          <div class="config-field" style="margin-bottom:14px;">
            <div class="config-field-label"><span>Primärer 3D-Arbeitsplatz-Socket (PoiRegistry)</span></div>
            <select class="ew-admin-select" id="npcf-socket-id">
              <option value="">— Kein fester Socket (manuelle Koordinaten) —</option>
              ${Object.entries(TOWN_POIS).map(([k, p]) => `<option value="${escapeHtml(k)}" ${n.socketId === k ? 'selected' : ''}>${escapeHtml(p.label || k)} (${escapeHtml(k)})</option>`).join('')}
            </select>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Spawn-Punkt (Start / Erscheinen)</span></div>
              <div style="display:flex;gap:6px;">
                <input type="number" class="ew-admin-input" id="npcf-spawn-x" value="${n.spawnPoint?.x ?? 0}" step="0.5" placeholder="X" title="X-Koordinate" />
                <input type="number" class="ew-admin-input" id="npcf-spawn-z" value="${n.spawnPoint?.z ?? 0}" step="0.5" placeholder="Z" title="Z-Koordinate" />
                <input type="number" class="ew-admin-input" id="npcf-spawn-rot" value="${n.spawnPoint?.rot ?? 0}" min="0" max="360" step="15" placeholder="Rot°" title="Rotation in Grad" />
              </div>
              <input type="text" class="ew-admin-input" id="npcf-spawn-lbl" value="${escapeHtml(n.spawnPoint?.label || '')}" placeholder="Bezeichnung (z.B. Tor-Wachturm)" style="margin-top:4px;" />
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Despawn-Punkt / Rückzugsort</span></div>
              <div style="display:flex;gap:6px;">
                <input type="number" class="ew-admin-input" id="npcf-despawn-x" value="${n.despawnPoint?.x ?? 0}" step="0.5" placeholder="X" />
                <input type="number" class="ew-admin-input" id="npcf-despawn-z" value="${n.despawnPoint?.z ?? 0}" step="0.5" placeholder="Z" />
                <input type="number" class="ew-admin-input" id="npcf-despawn-rot" value="${n.despawnPoint?.rot ?? 0}" min="0" max="360" step="15" placeholder="Rot°" />
              </div>
              <input type="text" class="ew-admin-input" id="npcf-despawn-lbl" value="${escapeHtml(n.despawnPoint?.label || '')}" placeholder="Bezeichnung (z.B. Kaserne / Schlafplatz)" style="margin-top:4px;" />
            </div>

            <div class="config-field" style="grid-column: 1 / -1;">
              <div class="config-field-label"><span>Primärer Haupt-Arbeitsplatz</span></div>
              <div style="display:flex;gap:6px;">
                <input type="number" class="ew-admin-input" id="npcf-work-x" value="${n.workSpot?.x ?? 0}" step="0.5" placeholder="X" />
                <input type="number" class="ew-admin-input" id="npcf-work-z" value="${n.workSpot?.z ?? 0}" step="0.5" placeholder="Z" />
                <input type="number" class="ew-admin-input" id="npcf-work-rot" value="${n.workSpot?.rot ?? 0}" min="0" max="360" step="15" placeholder="Rot°" />
              </div>
              <input type="text" class="ew-admin-input" id="npcf-work-lbl" value="${escapeHtml(n.workSpot?.label || '')}" placeholder="Bezeichnung (z.B. Haupt-Esse der Schmiede)" style="margin-top:4px;" />
            </div>
          </div>

          <!-- ALTERNATIVE SPOTS LIST -->
          <div class="config-field" style="margin-top:16px;">
            <div class="config-field-label">
              <span>Alternative Tätigkeits-Plätze (Amboss, Busch, Schleifstein, Bank, Feuer etc.)</span>
              <div style="display:flex;gap:6px;">
                <select class="ew-admin-select small" id="sel-add-alt-type">
                  ${ALT_SPOT_TYPES.map((t) => `<option value="${t.id}">${t.label}</option>`).join('')}
                </select>
                <button class="ew-admin-btn ew-admin-btn-small" id="btn-add-alt-spot">+ Platz hinzufügen</button>
              </div>
            </div>

            <div class="alt-spots-grid" style="display:grid;grid-template-columns:1fr;gap:8px;margin-top:8px;">
              ${(n.altSpots || []).map((spot, idx) => {
                const typeDef = ALT_SPOT_TYPES.find((t) => t.id === spot.type) || ALT_SPOT_TYPES[0];
                return `
                  <div class="alt-spot-item-card" style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:rgba(12,17,25,0.7);border:1px solid rgba(222,180,100,0.2);border-radius:6px;">
                    <input type="text" class="ew-admin-input alt-name-input" data-alt-idx="${idx}" value="${escapeHtml(spot.name || typeDef.label)}" style="flex:2;" placeholder="Name des Platzes" />
                    <input type="number" class="ew-admin-input alt-x-input" data-alt-idx="${idx}" value="${spot.x ?? 0}" step="0.5" placeholder="X" style="width:70px;" />
                    <input type="number" class="ew-admin-input alt-z-input" data-alt-idx="${idx}" value="${spot.z ?? 0}" step="0.5" placeholder="Z" style="width:70px;" />
                    <input type="number" class="ew-admin-input alt-rot-input" data-alt-idx="${idx}" value="${spot.rot ?? 0}" min="0" max="360" step="15" placeholder="Rot°" style="width:70px;" />
                    <button class="btn-remove-alt-spot" data-alt-idx="${idx}" title="Platz löschen">✕</button>
                  </div>
                `;
              }).join('')}
              ${(n.altSpots || []).length === 0 ? '<div style="color:var(--ew-text-muted);font-size:12px;">Noch keine alternativen Arbeits- oder Ruheplätze angelegt.</div>' : ''}
            </div>
          </div>
        ` : ''}

        <!-- TAB 4: VERKNÜPFTE QUESTS & SCHNELLSPRUNG -->
        ${this.activeTab === 'quests' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">Quest-Beteiligungen & Schnell-Sprung</div>
            <div class="quest-sec-hint">Hier siehst du alle Quests, an denen <b>${escapeHtml(n.name)}</b> als Questgeber, Abgabe-Ziel oder Missions-Ziel beteiligt ist. Mit einem Klick auf <b>„Zu Quest springen“</b> öffnet sich die Quest sofort im Editor!</div>
          </div>

          <div class="linked-quests-cards-list" style="display:flex;flex-direction:column;gap:8px;">
            ${linkedQuests.map((item) => {
              const q = item.quest;
              return `
                <div class="npc-quest-link-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:rgba(14,19,28,0.85);border:1px solid rgba(222,180,100,0.25);border-radius:8px;">
                  <div>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <b style="font-size:13.5px;color:var(--ew-gold-bright);">${escapeHtml(q.title)}</b>
                      <code style="font-size:10.5px;color:#8bb8d0;">${escapeHtml(q.id)}</code>
                      <span class="quest-act-pill" style="font-size:10px;">Akt ${q.act || 1}</span>
                    </div>
                    <div style="font-size:11.5px;color:var(--ew-text-secondary);margin-top:3px;">
                      Rolle von ${escapeHtml(n.name)}: <b style="color:#ffe49e;">${item.roles.join(' · ')}</b>
                    </div>
                  </div>
                  <button class="ew-admin-btn ew-admin-btn-primary small btn-jump-to-quest" data-jump-quest-id="${escapeHtml(q.id)}">
                    Zu Quest springen ➔
                  </button>
                </div>
              `;
            }).join('')}
            ${linkedQuests.length === 0 ? `
              <div style="padding:24px;text-align:center;color:var(--ew-text-muted);">
                Dieser Charakter ist aktuell an keiner Quest im Katalog beteiligt. Du kannst ihn im Quest-Editor als Questgeber oder Ziel-NPC zuweisen.
              </div>
            ` : ''}
          </div>
        ` : ''}

        <!-- TAB 5: DYNAMISCHE ERWÄHNUNGEN & TEXT-TAGS -->
        ${this.activeTab === 'mentions' ? `
          <div class="quest-sec-banner">
            <div class="quest-sec-title">Dynamische Text-Erwähnung & Platzhalter-System</div>
            <div class="quest-sec-hint">
              Um Questtexte, Dialoge und Item-Beschreibungen konsistent zu halten, kannst du überall dynamische Tags verwenden. 
              Wenn du den Namen oder den Job von <b>${escapeHtml(n.name)}</b> änderst, passen sich alle Quests automatisch an!
            </div>
          </div>

          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Verfügbare dynamische Tags für ${escapeHtml(n.id)}</span></div>
              <div style="display:flex;flex-direction:column;gap:6px;font-family:monospace;font-size:12px;">
                <div style="padding:6px;background:rgba(0,0,0,0.3);border-radius:4px;">
                  <b style="color:#f5cd70;">{npc:${n.id}:name}</b> <span>${escapeHtml(n.name)}</span>
                </div>
                <div style="padding:6px;background:rgba(0,0,0,0.3);border-radius:4px;">
                  <b style="color:#f5cd70;">{npc:${n.id}:title}</b> <span>${escapeHtml(n.title)}</span>
                </div>
                <div style="padding:6px;background:rgba(0,0,0,0.3);border-radius:4px;">
                  <b style="color:#f5cd70;">{npc:${n.id}:job}</b> <span>${escapeHtml(n.jobTitle)}</span>
                </div>
                <div style="padding:6px;background:rgba(0,0,0,0.3);border-radius:4px;">
                  <b style="color:#f5cd70;">{npc:${n.id}:area}</b> <span>${escapeHtml(n.workSpot?.label || 'Hallstein')}</span>
                </div>
                <div style="padding:6px;background:rgba(0,0,0,0.3);border-radius:4px;">
                  <b style="color:#f5cd70;">{npc:${n.id}:habit}</b> <span>${escapeHtml(n.habit || '—')}</span>
                </div>
                <div style="padding:6px;background:rgba(0,0,0,0.3);border-radius:4px;">
                  <b style="color:#f5cd70;">{npc:${n.id}:chain}</b> <span>${escapeHtml(TASK_CHAINS[n.chainId]?.name || n.chainId || '—')}</span>
                </div>
              </div>
            </div>

            <div class="config-field">
              <div class="config-field-label"><span>Live-Test: Dynamischer Text-Renderer</span></div>
              <textarea class="ew-admin-textarea" id="txt-mention-test" rows="3">Sprecht mit {npc:${n.id}:name}, unserem {npc:${n.id}:job}. Er hält Wache bei {npc:${n.id}:area}.</textarea>
              <div class="test-mention-result" id="txt-mention-result" style="margin-top:6px;padding:8px;background:rgba(245,205,112,0.1);border-left:3px solid #f5cd70;border-radius:4px;font-size:12px;">
                ${escapeHtml(npcCatalogue.formatTextWithNpcData(`Sprecht mit {npc:${n.id}:name}, unserem {npc:${n.id}:job}. Er hält Wache bei {npc:${n.id}:area}.`))}
              </div>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  _bindEvents(root) {
    // 1. Search & Filter
    root.querySelector('#npc-search-input')?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.render();
      const inp = this.container?.querySelector('#npc-search-input');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });

    root.querySelector('#npc-filter-civ')?.addEventListener('change', (e) => {
      this.filterCiv = e.target.value;
      this.render();
    });

    root.querySelector('#npc-filter-job')?.addEventListener('change', (e) => {
      this.filterJob = e.target.value;
      this.render();
    });

    // 2. Select NPC from Left List
    root.querySelectorAll('.npc-cat-item').forEach((itemEl) => {
      itemEl.addEventListener('click', () => {
        const id = itemEl.getAttribute('data-npc-id');
        if (id) this.selectNpc(id);
      });
    });

    // 3. New NPC Button
    root.querySelector('#btn-new-npc')?.addEventListener('click', () => {
      const name = prompt('Name des neuen Charakters:', 'Neuer Dorfbewohner');
      if (!name) return;
      const cleanId = name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 20) + '_' + Math.floor(Math.random() * 900 + 100);
      const newNpc = {
        id: cleanId,
        name: name.trim(),
        title: 'Bürger von Hallstein',
        gender: 'male',
        age: 28,
        civilization: 'crown',
        lore: 'Ein tapferer Bürger im Reich von Emberwild.',
        voice: 'gruff',
        jobId: 'guard_captain',
        jobTitle: 'Wächter',
        workMode: 'work',
        spawnPoint: { x: 0, z: 0, rot: 0, label: 'Dorfplatz' },
        despawnPoint: { x: 0, z: 0, rot: 0, label: 'Zuflucht' },
        workSpot: { x: 0, z: 0, rot: 0, label: 'Wachposten' },
        altSpots: [],
        barks: ['Seid wachsam da draußen.']
      };
      npcCatalogue.saveNpc(newNpc);
      this.selectedNpcId = cleanId;
      this._initDraft();
      this.render();
      G.ui?.toast?.(`Charakter "${name}" angelegt!`, 3.0);
    });

    // 4. Save NPC Button
    root.querySelector('#btn-save-npc')?.addEventListener('click', () => {
      this._gatherDraftFromInputs(root);
      const res = npcCatalogue.saveNpc(this.draftNpc);
      if (res.success) {
        G.audio?.play?.('ui_confirm');
        G.ui?.toast?.(`✓ Charakter "${this.draftNpc.name}" erfolgreich gespeichert!`, 3.0);
        this.render();
      } else {
        alert(res.error || 'Fehler beim Speichern');
      }
    });

    // 5. Delete NPC Button
    root.querySelector('#btn-delete-npc')?.addEventListener('click', () => {
      if (confirm(`Charakter "${this.draftNpc.name}" (${this.draftNpc.id}) wirklich löschen?`)) {
        npcCatalogue.deleteNpc(this.draftNpc.id);
        const all = npcCatalogue.getAll();
        this.selectedNpcId = all[0]?.id || 'bram';
        this._initDraft();
        this.render();
        G.ui?.toast?.('Charakter gelöscht.', 2.5);
      }
    });

    // 6. Export JSON
    root.querySelector('#btn-export-npcs')?.addEventListener('click', () => {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(npcCatalogue.getAll(), null, 2));
      const a = document.createElement('a');
      a.setAttribute('href', dataStr);
      a.setAttribute('download', `emberwild_npcs_${Date.now()}.json`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      G.ui?.toast?.('NPC-Katalog exportiert.', 3.0);
    });

    // 7. Tabs
    root.querySelectorAll('[data-npc-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        this._gatherDraftFromInputs(root);
        this.activeTab = tabBtn.getAttribute('data-npc-tab') || 'general';
        this.render();
      });
    });

    // 8. Barks management
    root.querySelector('#btn-add-bark')?.addEventListener('click', () => {
      this._gatherDraftFromInputs(root);
      this.draftNpc.barks = this.draftNpc.barks || [];
      this.draftNpc.barks.push('Neuer Ausruf für Wanderer...');
      this.render();
    });

    root.querySelectorAll('.btn-remove-bark').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraftFromInputs(root);
        const idx = parseInt(btn.getAttribute('data-bark-idx'), 10);
        this.draftNpc.barks.splice(idx, 1);
        this.render();
      });
    });

    // 9. Alt Spots management
    root.querySelector('#btn-add-alt-spot')?.addEventListener('click', () => {
      this._gatherDraftFromInputs(root);
      const type = root.querySelector('#sel-add-alt-type')?.value || 'anvil';
      const typeDef = ALT_SPOT_TYPES.find((t) => t.id === type) || ALT_SPOT_TYPES[0];
      this.draftNpc.altSpots = this.draftNpc.altSpots || [];
      this.draftNpc.altSpots.push({
        id: `spot_${Date.now()}`,
        type,
        name: typeDef.label.replace(/^[^\s]+\s*/, ''),
        x: 0,
        z: 0,
        rot: 0
      });
      this.render();
    });

    root.querySelectorAll('.btn-remove-alt-spot').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraftFromInputs(root);
        const idx = parseInt(btn.getAttribute('data-alt-idx'), 10);
        this.draftNpc.altSpots.splice(idx, 1);
        this.render();
      });
    });

    // 10. Jump to Quest Button (Bi-directional Link)
    root.querySelectorAll('.btn-jump-to-quest').forEach((btn) => {
      btn.addEventListener('click', () => {
        const questId = btn.getAttribute('data-jump-quest-id');
        if (questId && this.dashboard) {
          this.dashboard.go(questCatalogue.get(questId)?.pack ? 'akten' : 'grundquests', questId);
        }
      });
    });

    // 11. Live Mention Tester
    root.querySelector('#txt-mention-test')?.addEventListener('input', (e) => {
      const rendered = npcCatalogue.formatTextWithNpcData(e.target.value);
      const out = root.querySelector('#txt-mention-result');
      if (out) out.textContent = rendered;
    });

    // 12. Living Minds Personality Sliders live label update & Ties management
    for (const axis of ['diligence', 'sociability', 'curiosity', 'courage']) {
      root.querySelector(`#npcf-p-${axis}`)?.addEventListener('input', (e) => {
        const lbl = root.querySelector(`#npcf-pv-${axis}`);
        if (lbl) lbl.textContent = e.target.value;
      });
    }
    root.querySelector('#btn-open-minds')?.addEventListener('click', () => {
      G.admin?.go?.('bewohner', this.draftNpc?.id || null);
    });
    root.querySelector('#npcf-chain-id')?.addEventListener('change', () => {
      this._gatherDraftFromInputs(root);
      this.render();
    });
    root.querySelector('#btn-add-tie')?.addEventListener('click', () => {
      this._gatherDraftFromInputs(root);
      const otherId = root.querySelector('#sel-add-tie-npc')?.value;
      if (!otherId || otherId === this.draftNpc.id) return;
      this.draftNpc.ties = this.draftNpc.ties || [];
      if (!this.draftNpc.ties.some((t) => t.npcId === otherId)) {
        this.draftNpc.ties.push({ npcId: otherId, affinity: 35, label: 'Gute Freunde' });
        this.render();
      }
    });
    root.querySelectorAll('.btn-remove-tie').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraftFromInputs(root);
        const idx = parseInt(btn.getAttribute('data-tie-idx'), 10);
        this.draftNpc.ties.splice(idx, 1);
        this.render();
      });
    });
  }

  _buildMindTabHTML(n) {
    const p = n.personality || { diligence: 75, sociability: 60, curiosity: 60, courage: 70, chronotype: 'balanced' };
    const chain = TASK_CHAINS[n.chainId] || null;
    const allNpcs = npcCatalogue.getAll().filter((x) => x.id !== n.id);
    const liveBond = npcSocial.getPlayerBond(n.id);
    const liveRank = npcSocial.getRank(liveBond.affinity);
    const liveMems = npcMemory.getAll(n.id).slice(0, 4);
    const isLive = !!G.world?.current?.built;

    const sliderRow = (key, label) => `
      <div class="config-field">
        <div class="config-field-label"><span>${label}</span><b id="npcf-pv-${key}" style="color:#ffd87a;">${p[key] ?? 65}</b></div>
        <input type="range" min="0" max="100" value="${p[key] ?? 65}" id="npcf-p-${key}" style="width:100%;accent-color:#e2a84a;" />
      </div>
    `;

    return `
      <div class="quest-sec-banner">
        <div class="quest-sec-title">Hallstein Living Minds · Persönlichkeit, Ablaufkette, Gaben & Beziehungen</div>
        <div class="quest-sec-hint">Alle Änderungen hier werden beim Speichern sofort live auf die laufende Dorf-KI, das Gedächtnis- & Beziehungssystem sowie das Portal-Archiv übertragen.</div>
      </div>

      <div class="config-grid">
        ${sliderRow('diligence', 'Fleiß (Arbeitsfokus)')}
        ${sliderRow('sociability', 'Geselligkeit (Ratsfeuer & Taverne)')}
        ${sliderRow('curiosity', 'Neugier (Spieler, Reittiere, Bauten)')}
        ${sliderRow('courage', 'Mut (Unwetter & Krisen-Standhaftigkeit)')}

        <div class="config-field">
          <div class="config-field-label"><span>Chronotyp (Tagesrhythmus)</span></div>
          <select class="ew-admin-select" id="npcf-chronotype">
            <option value="early" ${p.chronotype === 'early' ? 'selected' : ''}>Frühaufsteher (Morgen-Aktiv)</option>
            <option value="balanced" ${p.chronotype === 'balanced' ? 'selected' : ''}>Ausgeglichen (Tag-Rhythmus)</option>
            <option value="night" ${p.chronotype === 'night' ? 'selected' : ''}>Nachteule (Abend- & Nacht-Aktiv)</option>
          </select>
        </div>

        <div class="config-field">
          <div class="config-field-label"><span>Abend-Treffpunkt (Feierabend-POI)</span></div>
          <select class="ew-admin-select" id="npcf-evening-poi">
            ${Object.entries(TOWN_POIS).map(([k, poi]) => `<option value="${escapeHtml(k)}" ${n.eveningPoi === k ? 'selected' : ''}>${escapeHtml(poi.label || k)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="config-field" style="margin-top:12px;">
        <div class="config-field-label"><span>Charaktertypische Angewohnheit (Habit)</span></div>
        <input type="text" class="ew-admin-input" id="npcf-habit" value="${escapeHtml(n.habit || '')}" placeholder="z.B. Prüft jeden Morgen vor Sonnenaufgang die Glut der Esse..." />
      </div>

      <div class="config-field" style="margin-top:12px;">
        <div class="config-field-label"><span>Mehrstufige Berufs-Ablaufkette (Task-Chain)</span></div>
        <select class="ew-admin-select" id="npcf-chain-id">
          <option value="">— Standard-Rotation (Werkstatt-Aufgaben) —</option>
          ${Object.entries(TASK_CHAINS).map(([cid, c]) => `<option value="${escapeHtml(cid)}" ${n.chainId === cid ? 'selected' : ''}>${escapeHtml(c.name)} (${c.steps.length} Schritte)</option>`).join('')}
        </select>
        ${chain ? `
          <div style="margin-top:8px;padding:8px 10px;background:rgba(12,17,25,0.75);border:1px solid rgba(222,180,100,0.22);border-radius:6px;font-size:12px;color:#d9c8a6;">
            ${chain.steps.map((st, idx) => `<div><b style="color:#ffd87a;">${idx + 1}.</b> ${escapeHtml(st.label)} <span style="opacity:.7;">(${escapeHtml(st.poi)})</span></div>`).join('')}
          </div>
        ` : ''}
      </div>

      <div class="config-grid" style="margin-top:12px;">
        <div class="config-field">
          <div class="config-field-label"><span>Geliebte Gaben (+85 % Bindung)</span></div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
            ${Object.values(GIFT_CATALOG).map((g) => `
              <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;">
                <input type="checkbox" class="npcf-loved-gift" value="${escapeHtml(g.id)}" ${(n.lovedGifts || []).includes(g.id) ? 'checked' : ''} />
                ${escapeHtml(g.label)}
              </label>
            `).join('')}
          </div>
        </div>
        <div class="config-field">
          <div class="config-field-label"><span>Gemochte Gaben (+30 % Bindung)</span></div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
            ${Object.values(GIFT_CATALOG).map((g) => `
              <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;cursor:pointer;">
                <input type="checkbox" class="npcf-liked-gift" value="${escapeHtml(g.id)}" ${(n.likedGifts || []).includes(g.id) ? 'checked' : ''} />
                ${escapeHtml(g.label)}
              </label>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="config-field" style="margin-top:14px;">
        <div class="config-field-label">
          <span>Dorf-Beziehungen zu anderen Bewohnern (${(n.ties || []).length})</span>
          <div style="display:flex;gap:6px;">
            <select class="ew-admin-select small" id="sel-add-tie-npc">
              ${allNpcs.map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.name)} (${escapeHtml(o.id)})</option>`).join('')}
            </select>
            <button class="ew-admin-btn ew-admin-btn-small" id="btn-add-tie">+ Bindung</button>
          </div>
        </div>
        <div style="display:grid;gap:6px;margin-top:8px;">
          ${(n.ties || []).map((t, idx) => {
            const other = npcCatalogue.get(t.npcId);
            return `
              <div class="npc-tie-row" style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:rgba(12,17,25,0.7);border:1px solid rgba(222,180,100,0.2);border-radius:6px;">
                <b style="min-width:130px;color:#f5d592;font-size:12.5px;">${escapeHtml(other?.name || t.npcId)}</b>
                <input type="number" class="ew-admin-input tie-aff-input" data-tie-idx="${idx}" value="${t.affinity ?? 25}" min="-100" max="100" style="width:74px;" title="Start-Zuneigung (-100 bis +100)" />
                <input type="text" class="ew-admin-input tie-lbl-input" data-tie-idx="${idx}" value="${escapeHtml(t.label || '')}" placeholder="Beziehung (z.B. Freunde, Rivalen)" style="flex:1;" />
                <button class="btn-remove-tie" data-tie-idx="${idx}" title="Entfernen">✕</button>
              </div>
            `;
          }).join('')}
          ${(n.ties || []).length === 0 ? '<div style="font-size:12px;color:var(--ew-text-muted);">Noch keine festen Start-Bindungen definiert.</div>' : ''}
        </div>
      </div>

      <div style="margin-top:14px;padding:10px 12px;background:rgba(20,15,11,0.85);border:1px solid rgba(196,150,84,0.35);border-radius:6px;font-size:12px;">
        <div style="color:#ffd87a;font-weight:700;margin-bottom:4px;">${isLive ? 'Live-Status im laufenden Spiel' : 'Kein Spiel geöffnet'}</div>
        ${isLive ? `
          <div>Spieler-Rang: <b style="color:${liveRank.color};">${escapeHtml(liveRank.label)}</b> · Zuneigung ${liveBond.affinity} · Vertrauen ${liveBond.trust} · Respekt ${liveBond.respect}</div>
          <div style="margin-top:4px;color:#cbb898;">Erinnerungen (${liveMems.length}): ${liveMems.length ? liveMems.map((m) => `„${escapeHtml(npcMemory.describe(m))}“`).join(' · ') : 'Noch keine Einträge im aktuellen Spielstand'}</div>
        ` : '<div style="color:#cbb898;">Rang, Gedächtnis und Beziehungen des Spielstands zeigt die Seite „Bewohner-KI“.</div>'}
        <button class="ew-admin-btn ew-admin-btn-small" id="btn-open-minds" style="margin-top:8px;">Bewohner-KI öffnen: Zustand, Gedächtnis, Beziehungen, Sätze</button>
      </div>
    `;
  }

  _gatherDraftFromInputs(root) {
    if (!this.draftNpc) return;
    const n = this.draftNpc;

    if (this.activeTab === 'general') {
      const name = root.querySelector('#npcf-name')?.value;
      if (name) n.name = name;
      const title = root.querySelector('#npcf-title')?.value;
      if (title !== undefined) n.title = title;
      const gender = root.querySelector('#npcf-gender')?.value;
      if (gender) n.gender = gender;
      const age = parseInt(root.querySelector('#npcf-age')?.value, 10);
      if (!isNaN(age)) n.age = age;
      const civ = root.querySelector('#npcf-civ')?.value;
      if (civ) n.civilization = civ;
      const voice = root.querySelector('#npcf-voice')?.value;
      if (voice) n.voice = voice;
      const lore = root.querySelector('#npcf-lore')?.value;
      if (lore !== undefined) n.lore = lore;
    } else if (this.activeTab === 'job') {
      const jobId = root.querySelector('#npcf-job-id')?.value;
      if (jobId) n.jobId = jobId;
      const jobTitle = root.querySelector('#npcf-job-title')?.value;
      if (jobTitle !== undefined) n.jobTitle = jobTitle;
      const workMode = root.querySelector('#npcf-work-mode')?.value;
      if (workMode) n.workMode = workMode;

      root.querySelectorAll('.bark-edit-input').forEach((inp) => {
        const idx = parseInt(inp.getAttribute('data-bark-idx'), 10);
        if (n.barks && n.barks[idx] !== undefined) {
          n.barks[idx] = inp.value;
        }
      });
    } else if (this.activeTab === 'mind') {
      n.personality = {
        diligence: parseInt(root.querySelector('#npcf-p-diligence')?.value, 10) || 70,
        sociability: parseInt(root.querySelector('#npcf-p-sociability')?.value, 10) || 60,
        curiosity: parseInt(root.querySelector('#npcf-p-curiosity')?.value, 10) || 60,
        courage: parseInt(root.querySelector('#npcf-p-courage')?.value, 10) || 65,
        chronotype: root.querySelector('#npcf-chronotype')?.value || 'balanced',
      };
      n.habit = root.querySelector('#npcf-habit')?.value || '';
      n.chainId = root.querySelector('#npcf-chain-id')?.value || '';
      n.eveningPoi = root.querySelector('#npcf-evening-poi')?.value || 'campfire_s';
      n.lovedGifts = Array.from(root.querySelectorAll('.npcf-loved-gift:checked')).map((el) => el.value);
      n.likedGifts = Array.from(root.querySelectorAll('.npcf-liked-gift:checked')).map((el) => el.value);
      root.querySelectorAll('.npc-tie-row').forEach((row, idx) => {
        if (n.ties && n.ties[idx]) {
          n.ties[idx].affinity = parseInt(row.querySelector('.tie-aff-input')?.value, 10) || 0;
          n.ties[idx].label = row.querySelector('.tie-lbl-input')?.value || '';
        }
      });
    } else if (this.activeTab === 'spots') {
      n.socketId = root.querySelector('#npcf-socket-id')?.value || '';
      n.spawnPoint = {
        x: parseFloat(root.querySelector('#npcf-spawn-x')?.value) || 0,
        z: parseFloat(root.querySelector('#npcf-spawn-z')?.value) || 0,
        rot: parseInt(root.querySelector('#npcf-spawn-rot')?.value, 10) || 0,
        label: root.querySelector('#npcf-spawn-lbl')?.value || 'Spawn'
      };
      n.despawnPoint = {
        x: parseFloat(root.querySelector('#npcf-despawn-x')?.value) || 0,
        z: parseFloat(root.querySelector('#npcf-despawn-z')?.value) || 0,
        rot: parseInt(root.querySelector('#npcf-despawn-rot')?.value, 10) || 0,
        label: root.querySelector('#npcf-despawn-lbl')?.value || 'Despawn'
      };
      n.workSpot = {
        x: parseFloat(root.querySelector('#npcf-work-x')?.value) || 0,
        z: parseFloat(root.querySelector('#npcf-work-z')?.value) || 0,
        rot: parseInt(root.querySelector('#npcf-work-rot')?.value, 10) || 0,
        label: root.querySelector('#npcf-work-lbl')?.value || 'Arbeitsplatz'
      };

      root.querySelectorAll('.alt-spot-item-card').forEach((card, idx) => {
        if (n.altSpots && n.altSpots[idx]) {
          n.altSpots[idx].name = card.querySelector('.alt-name-input')?.value || n.altSpots[idx].name;
          n.altSpots[idx].x = parseFloat(card.querySelector('.alt-x-input')?.value) || 0;
          n.altSpots[idx].z = parseFloat(card.querySelector('.alt-z-input')?.value) || 0;
          n.altSpots[idx].rot = parseInt(card.querySelector('.alt-rot-input')?.value, 10) || 0;
        }
      });
    }
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

