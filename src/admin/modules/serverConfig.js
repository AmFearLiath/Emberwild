/**
 * Admin Suite: Comprehensive Server & Engine Configuration Module.
 * Master configuration center for all game-relevant parameters, balance multipliers,
 * world simulation settings, settlement restrictions, engine architecture, and multiplayer networking.
 * Adheres strictly to Emberwild dark-fantasy medieval aesthetic.
 */

import { UI_ICONS, attachTooltip } from '../../ui/uiKit.js';
import { G } from '../../core/G.js';

export const DEFAULT_SERVER_CONFIG = {
  // 1. Gameplay & Balance
  gameplay: {
    xpMultiplier: 1.0,
    lootRateMultiplier: 1.0,
    gatheringSpeedMultiplier: 1.0,
    magnetRadiusMeters: 12,
    petAutolootEnabled: true,
    petAutolootMinRarity: 'uncommon', // 'all' | 'uncommon' | 'rare' | 'epic'
    deathGoldLossPercent: 10,
    deathDurabilityLossPercent: 5,
  },

  // 2. Settlements & Province Expansion
  settlement: {
    baseRadiusMeters: 45,
    maxProvinceRadiusMeters: 250,
    maxBuildingHeightFloors: 6,
    sanctuaryRadiusMeters: 120, // Quest cities & NPC villages protected from capture
    upkeepCostMultiplier: 1.0,
    structureDecayMode: 'slow_7d', // 'off' | 'slow_7d' | 'normal_3d' | 'fast_24h'
    gridSnapMeters: '1.0', // '0.5' | '1.0' | '2.0' | 'free'
  },

  // 3. World Simulation & Day/Night
  world: {
    dayMinutes: 30,
    nightMinutes: 12,
    weatherIntensity: 'dynamic', // 'dynamic' | 'moderate' | 'clear_only'
    monsterRespawnSeconds: 60,
    maxEntitiesCap: 120,
    lightingModel: 'dynamic_sun_moon', // 'dynamic_sun_moon' | 'static_cinematic'
  },

  // 4. Engine & Graphics Performance
  engine: {
    engineType: 'ember', // 'ember' (Clean-Room v2) | 'legacy' (Ashfall Core)
    physicsSubsteps: 2, // 1 | 2 | 4
    shadowResolution: '2048', // 'off' | '1024' | '2048' | '4096'
    lodDistanceMeters: 160,
    particleBudget: 1200,
    fixedKernel60Hz: true,
  },

  // 5. Multiplayer & Shard Server
  server: {
    mode: 'dedicated_shard', // 'dedicated_shard' | 'local_p2p' | 'sandbox'
    maxPlayersPerShard: 64,
    tickRateHz: 60, // 60 | 30 | 20
    autoSaveIntervalMinutes: 3,
    antiCheatValidation: 'strict', // 'strict' | 'audit_only' | 'disabled'
    dbHost: 'localhost',
    dbPort: 3307,
    dbName: 'emberwild',
    connectionPoolSize: 10,
  }
};

export class AdminServerConfigModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;
    this.config = this._loadConfig();
    this.activeCategory = 'all'; // 'all' | 'gameplay' | 'settlement' | 'world' | 'engine' | 'server'
    this.searchQuery = '';
  }

  mount(containerEl) {
    this.container = containerEl;
    this.render();
  }

  unmount() {
    this.container = null;
  }

  _loadConfig() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('emberwild_server_config');
        if (raw) {
          const parsed = JSON.parse(raw);
          // Deep merge with defaults to guarantee all fields exist
          return this._deepMerge(JSON.parse(JSON.stringify(DEFAULT_SERVER_CONFIG)), parsed);
        }
      }
    } catch (e) {}

    // Pull from active runtime if present
    const cfg = JSON.parse(JSON.stringify(DEFAULT_SERVER_CONFIG));
    if (G.config?.dayNight?.dayMinutes) cfg.world.dayMinutes = G.config.dayNight.dayMinutes;
    if (G.config?.dayNight?.nightMinutes) cfg.world.nightMinutes = G.config.dayNight.nightMinutes;
    if (G.activeEngineType) cfg.engine.engineType = G.activeEngineType;
    return cfg;
  }

  _deepMerge(target, source) {
    for (const key of Object.keys(source)) {
      if (source[key] instanceof Object && key in target) {
        Object.assign(source[key], this._deepMerge(target[key], source[key]));
      }
    }
    Object.assign(target || {}, source);
    return target;
  }

  _saveConfig() {
    // 1. Always sync into runtime first
    G.config = G.config || {};
    G.config.serverConfig = this.config;
    G.config.dayNight = {
      dayMinutes: this.config.world.dayMinutes,
      nightMinutes: this.config.world.nightMinutes
    };

    // 2. Persist to localStorage if available
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('emberwild_server_config', JSON.stringify(this.config));
        if (this.config.engine.engineType !== (G.activeEngineType || 'ember')) {
          localStorage.setItem('ew_engine_override', this.config.engine.engineType);
        }
      }
    } catch (e) {
      console.warn('[ServerConfig] Failed to save config to localStorage', e);
    }
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'ew-admin-section ew-admin-config-section';

    // 1. Sleek Header
    const head = document.createElement('div');
    head.className = 'ew-admin-sec-header';
    head.innerHTML = `
      <div class="ew-admin-sec-title-group">
        <div class="ew-admin-sec-icon">⚙️</div>
        <div>
          <h2 class="ew-admin-sec-title">Server- & Spielkonfiguration</h2>
          <p class="ew-admin-sec-subtitle">Zentrale Steuerung aller spielrelevanten Parameter, Multiplikatoren, Welt- und Engine-Werte.</p>
        </div>
      </div>
      <div class="ew-admin-sec-actions">
        <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-reset-defaults">
          <span class="btn-icon">↺</span>
          <span>Standardwerte</span>
        </button>
        <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-export-cfg-json">
          <span class="btn-icon">📥</span>
          <span>Exportieren</span>
        </button>
        <label class="ew-admin-btn ew-admin-btn-secondary" style="cursor: pointer;">
          <span class="btn-icon">📂</span>
          <span>Importieren</span>
          <input type="file" id="input-import-cfg-json" accept=".json" style="display: none;" />
        </label>
        <button class="ew-admin-btn ew-admin-btn-primary" id="btn-apply-save-cfg">
          <span class="btn-icon">✓</span>
          <span>Änderungen speichern & anwenden</span>
        </button>
      </div>
    `;
    root.appendChild(head);

    // 2. Category Navigation & Filter Bar
    const filterRow = document.createElement('div');
    filterRow.className = 'ew-admin-toolbar config-toolbar';
    filterRow.innerHTML = `
      <div class="ew-admin-toolbar-left">
        <div class="ew-admin-search-wrap">
          <span class="search-icon">${UI_ICONS.search || '🔍'}</span>
          <input type="text" class="ew-admin-search-input" placeholder="Einstellungen durchsuchen (z.B. Loot, Tick, Autoloot, Tag, Shard)..." value="${this.searchQuery}" id="cfg-search-input" />
        </div>
        <div class="config-filter-pills">
          <button class="config-pill ${this.activeCategory === 'all' ? 'active' : ''}" data-cat="all">Alle Kategorien</button>
          <button class="config-pill ${this.activeCategory === 'gameplay' ? 'active' : ''}" data-cat="gameplay">🎮 Gameplay & Balance</button>
          <button class="config-pill ${this.activeCategory === 'settlement' ? 'active' : ''}" data-cat="settlement">🏰 Siedlungen & Bau</button>
          <button class="config-pill ${this.activeCategory === 'world' ? 'active' : ''}" data-cat="world">🌍 Welt & Simulation</button>
          <button class="config-pill ${this.activeCategory === 'engine' ? 'active' : ''}" data-cat="engine">🚀 Engine & Performance</button>
          <button class="config-pill ${this.activeCategory === 'server' ? 'active' : ''}" data-cat="server">🌐 Multiplayer & Shard</button>
        </div>
      </div>
    `;
    root.appendChild(filterRow);

    // 3. Main Config Form Grid Container
    const formContainer = document.createElement('div');
    formContainer.className = 'config-cards-container';
    formContainer.id = 'config-cards-wrapper';
    root.appendChild(formContainer);

    this.container.appendChild(root);

    this._bindEvents(root);
    this._renderCards();
  }

  _bindEvents(root) {
    const searchInput = root.querySelector('#cfg-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase();
        this._renderCards();
      });
    }

    root.querySelectorAll('.config-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.config-pill').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeCategory = btn.getAttribute('data-cat') || 'all';
        this._renderCards();
      });
    });

    root.querySelector('#btn-reset-defaults')?.addEventListener('click', () => {
      if (confirm('Möchtest du wirklich alle Einstellungen auf die Standardwerte zurücksetzen?')) {
        this.config = JSON.parse(JSON.stringify(DEFAULT_SERVER_CONFIG));
        this._saveConfig();
        this._renderCards();
        G.ui?.toast?.('✓ Konfiguration auf Standardwerte zurückgesetzt.', 3.0);
      }
    });

    root.querySelector('#btn-export-cfg-json')?.addEventListener('click', () => {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(this.config, null, 2));
      const dlAnchor = document.createElement('a');
      dlAnchor.setAttribute('href', dataStr);
      dlAnchor.setAttribute('download', `Emberwild_ServerConfig_${Date.now()}.json`);
      document.body.appendChild(dlAnchor);
      dlAnchor.click();
      dlAnchor.remove();
      G.ui?.toast?.('✓ Serverkonfiguration als JSON exportiert.', 3.0);
    });

    root.querySelector('#input-import-cfg-json')?.addEventListener('change', (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const parsed = JSON.parse(evt.target.result);
          this.config = this._deepMerge(JSON.parse(JSON.stringify(DEFAULT_SERVER_CONFIG)), parsed);
          this._saveConfig();
          this._renderCards();
          G.ui?.toast?.('✓ Konfiguration erfolgreich importiert!', 3.0);
        } catch (err) {
          G.ui?.toast?.('✗ Ungültige Konfigurationsdatei!', 3.0);
        }
      };
      reader.readAsText(file);
    });

    root.querySelector('#btn-apply-save-cfg')?.addEventListener('click', () => {
      this._saveConfig();
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.('✓ Alle Einstellungen erfolgreich gespeichert & live angewendet!', 3.5);
    });
  }

  _renderCards() {
    const wrap = this.container?.querySelector('#config-cards-wrapper');
    if (!wrap) return;
    wrap.innerHTML = '';

    const showAll = this.activeCategory === 'all';

    // 1. Gameplay Card
    if ((showAll || this.activeCategory === 'gameplay') && this._matchesFilter('gameplay balance loot exp magnet')) {
      wrap.appendChild(this._createGameplayCard());
    }

    // 2. Settlement Card
    if ((showAll || this.activeCategory === 'settlement') && this._matchesFilter('settlement province sanctuary burg bau')) {
      wrap.appendChild(this._createSettlementCard());
    }

    // 3. World Card
    if ((showAll || this.activeCategory === 'world') && this._matchesFilter('world day night weather tag nacht zeit monster')) {
      wrap.appendChild(this._createWorldCard());
    }

    // 4. Engine Card
    if ((showAll || this.activeCategory === 'engine') && this._matchesFilter('engine clean-room fps shadows physics grafik')) {
      wrap.appendChild(this._createEngineCard());
    }

    // 5. Server & Multiplayer Card
    if ((showAll || this.activeCategory === 'server') && this._matchesFilter('server multiplayer shard tick mysql datenbank anticheat')) {
      wrap.appendChild(this._createServerCard());
    }
  }

  _matchesFilter(keywords) {
    if (!this.searchQuery) return true;
    return keywords.toLowerCase().includes(this.searchQuery);
  }

  _createGameplayCard() {
    const c = this.config.gameplay;
    const card = document.createElement('div');
    card.className = 'ew-admin-card config-card';
    card.innerHTML = `
      <div class="ew-admin-card-header">
        <div class="card-title">🎮 Gameplay, Wirtschaft & Balance</div>
        <div class="card-badge highlight-gold">Aktiv</div>
      </div>
      <div class="ew-admin-card-body">
        <div class="config-grid">
          <!-- XP Multiplier -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Erfahrungs-Multiplikator (XP)</span>
              <b class="config-val-display" id="val-xp">${c.xpMultiplier.toFixed(1)}x</b>
            </div>
            <input type="range" class="ew-admin-slider" min="0.5" max="5.0" step="0.1" value="${c.xpMultiplier}" id="cfg-xp" />
            <div class="config-field-hint">Skaliert erhaltene Erfahrungspunkte aller Quests und Monster.</div>
          </div>

          <!-- Loot Rate -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Beute- & Drop-Rate</span>
              <b class="config-val-display" id="val-loot">${c.lootRateMultiplier.toFixed(1)}x</b>
            </div>
            <input type="range" class="ew-admin-slider" min="0.5" max="3.0" step="0.1" value="${c.lootRateMultiplier}" id="cfg-loot" />
            <div class="config-field-hint">Multiplikator für Gold- und Itemfunde aus Truhen und Gegnern.</div>
          </div>

          <!-- Gathering Speed -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Ressourcen-Sammelgeschwindigkeit</span>
              <b class="config-val-display" id="val-gather">${c.gatheringSpeedMultiplier.toFixed(1)}x</b>
            </div>
            <input type="range" class="ew-admin-slider" min="0.5" max="4.0" step="0.1" value="${c.gatheringSpeedMultiplier}" id="cfg-gather" />
            <div class="config-field-hint">Holzhack-, Bergbau- und Abbau-Geschwindigkeit für Rohstoffe.</div>
          </div>

          <!-- Magnet Radius -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Magnet-Vakuum Loot-Radius</span>
              <b class="config-val-display" id="val-magnet">${c.magnetRadiusMeters} Meter</b>
            </div>
            <input type="range" class="ew-admin-slider" min="3" max="30" step="1" value="${c.magnetRadiusMeters}" id="cfg-magnet" />
            <div class="config-field-hint">Reichweite, in der Beute durch die 3D-Physik zum Helden gezogen wird.</div>
          </div>

          <!-- Pet Autoloot Toggle -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Begleiter / Haustier Auto-Loot</span>
              <b class="config-val-display">${c.petAutolootEnabled ? 'Aktiviert' : 'Deaktiviert'}</b>
            </div>
            <select class="ew-admin-select" id="cfg-pet-autoloot">
              <option value="true" ${c.petAutolootEnabled ? 'selected' : ''}>Aktiviert (Begleiter sammelt Beute)</option>
              <option value="false" ${!c.petAutolootEnabled ? 'selected' : ''}>Deaktiviert (Nur manuelles Aufheben)</option>
            </select>
            <div class="config-field-hint">Begleiter saugen automatisch fallengelassene Beute im Umkreis auf.</div>
          </div>

          <!-- Autoloot Filter -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Auto-Loot Mindest-Seltenheit</span>
            </div>
            <select class="ew-admin-select" id="cfg-pet-rarity">
              <option value="all" ${c.petAutolootMinRarity === 'all' ? 'selected' : ''}>Alle Gegenstände (Inkl. Gewöhnlich)</option>
              <option value="uncommon" ${c.petAutolootMinRarity === 'uncommon' ? 'selected' : ''}>Ab Ungewöhnlich (Grün+)</option>
              <option value="rare" ${c.petAutolootMinRarity === 'rare' ? 'selected' : ''}>Ab Selten (Blau+)</option>
              <option value="epic" ${c.petAutolootMinRarity === 'epic' ? 'selected' : ''}>Nur Episch & Legendär (Violett/Gold)</option>
            </select>
            <div class="config-field-hint">Ignoriert minderwertige Beute beim automatischen Einsammeln.</div>
          </div>

          <!-- Death Gold Loss -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Goldverlust bei Tod</span>
              <b class="config-val-display" id="val-goldloss">${c.deathGoldLossPercent}%</b>
            </div>
            <input type="range" class="ew-admin-slider" min="0" max="50" step="1" value="${c.deathGoldLossPercent}" id="cfg-goldloss" />
            <div class="config-field-hint">Prozentualer Goldtribut, der beim Ableben des Helden abgezogen wird.</div>
          </div>

          <!-- Death Durability Loss -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Haltbarkeitsverlust bei Tod</span>
              <b class="config-val-display" id="val-duraloss">${c.deathDurabilityLossPercent}%</b>
            </div>
            <input type="range" class="ew-admin-slider" min="0" max="25" step="1" value="${c.deathDurabilityLossPercent}" id="cfg-duraloss" />
            <div class="config-field-hint">Haltbarkeitsabzug der angelegten Ausrüstung bei Niederlagen.</div>
          </div>
        </div>
      </div>
    `;

    // Bind slider events
    this._bindSlider(card, '#cfg-xp', '#val-xp', (v) => { c.xpMultiplier = parseFloat(v); return `${parseFloat(v).toFixed(1)}x`; });
    this._bindSlider(card, '#cfg-loot', '#val-loot', (v) => { c.lootRateMultiplier = parseFloat(v); return `${parseFloat(v).toFixed(1)}x`; });
    this._bindSlider(card, '#cfg-gather', '#val-gather', (v) => { c.gatheringSpeedMultiplier = parseFloat(v); return `${parseFloat(v).toFixed(1)}x`; });
    this._bindSlider(card, '#cfg-magnet', '#val-magnet', (v) => { c.magnetRadiusMeters = parseInt(v, 10); return `${v} Meter`; });
    this._bindSlider(card, '#cfg-goldloss', '#val-goldloss', (v) => { c.deathGoldLossPercent = parseInt(v, 10); return `${v}%`; });
    this._bindSlider(card, '#cfg-duraloss', '#val-duraloss', (v) => { c.deathDurabilityLossPercent = parseInt(v, 10); return `${v}%`; });

    card.querySelector('#cfg-pet-autoloot')?.addEventListener('change', (e) => {
      c.petAutolootEnabled = e.target.value === 'true';
    });
    card.querySelector('#cfg-pet-rarity')?.addEventListener('change', (e) => {
      c.petAutolootMinRarity = e.target.value;
    });

    return card;
  }

  _createSettlementCard() {
    const s = this.config.settlement;
    const card = document.createElement('div');
    card.className = 'ew-admin-card config-card';
    card.innerHTML = `
      <div class="ew-admin-card-header">
        <div class="card-title">🏰 Siedlungen, Burgen & Provinzen</div>
        <div class="card-badge highlight-gold">Bau-Regelwerk</div>
      </div>
      <div class="ew-admin-card-body">
        <div class="config-grid">
          <!-- Base Radius -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Start-Siedlungsradius</span>
              <b class="config-val-display" id="val-baserad">${s.baseRadiusMeters} Meter</b>
            </div>
            <input type="range" class="ew-admin-slider" min="20" max="100" step="5" value="${s.baseRadiusMeters}" id="cfg-baserad" />
            <div class="config-field-hint">Initialer Baubereich einer neu beanspruchten Burg / Provinz.</div>
          </div>

          <!-- Max Province Radius -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Max. Provinz-Ausdehnung (Stufe 5)</span>
              <b class="config-val-display" id="val-maxrad">${s.maxProvinceRadiusMeters} Meter</b>
            </div>
            <input type="range" class="ew-admin-slider" min="100" max="500" step="25" value="${s.maxProvinceRadiusMeters}" id="cfg-maxrad" />
            <div class="config-field-hint">Maximal erreichbare Fläche einer voll ausgebauten Herrschaftsprovinz.</div>
          </div>

          <!-- Sanctuary Radius -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Quest-Schutzzonen (Sanctuaries)</span>
              <b class="config-val-display" id="val-sancrad">${s.sanctuaryRadiusMeters} Meter</b>
            </div>
            <input type="range" class="ew-admin-slider" min="50" max="300" step="10" value="${s.sanctuaryRadiusMeters}" id="cfg-sancrad" />
            <div class="config-field-hint">Sperrbereich um NPC-Dörfer & Städte (verhindert Spielereinnahme zum Story-Schutz).</div>
          </div>

          <!-- Max Height -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Maximale Bauhöhe (Stockwerke)</span>
              <b class="config-val-display" id="val-height">${s.maxBuildingHeightFloors} Etagen</b>
            </div>
            <input type="range" class="ew-admin-slider" min="1" max="12" step="1" value="${s.maxBuildingHeightFloors}" id="cfg-height" />
            <div class="config-field-hint">Höhenbegrenzung für Burgen, Türme und Wehranlagen.</div>
          </div>

          <!-- Upkeep Multiplier -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Provinz-Unterhaltsfaktor</span>
              <b class="config-val-display" id="val-upkeep">${s.upkeepCostMultiplier.toFixed(1)}x</b>
            </div>
            <input type="range" class="ew-admin-slider" min="0.0" max="3.0" step="0.1" value="${s.upkeepCostMultiplier}" id="cfg-upkeep" />
            <div class="config-field-hint">Ressourcenverbrauch pro Spieltag zur Erhaltung aller Festungen.</div>
          </div>

          <!-- Decay Mode -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Bauwerk-Verfall bei Ressourcenmangel</span>
            </div>
            <select class="ew-admin-select" id="cfg-decay">
              <option value="off" ${s.structureDecayMode === 'off' ? 'selected' : ''}>Deaktiviert (Kein Zerfall / Ewiger Schutz)</option>
              <option value="slow_7d" ${s.structureDecayMode === 'slow_7d' ? 'selected' : ''}>Langsam (7 Tage Karenzzeit)</option>
              <option value="normal_3d" ${s.structureDecayMode === 'normal_3d' ? 'selected' : ''}>Standard (72 Stunden)</option>
              <option value="fast_24h" ${s.structureDecayMode === 'fast_24h' ? 'selected' : ''}>Aggressiv (24 Stunden)</option>
            </select>
            <div class="config-field-hint">Geschwindigkeit, mit der verlassene Bauwerke Schaden nehmen.</div>
          </div>
        </div>
      </div>
    `;

    this._bindSlider(card, '#cfg-baserad', '#val-baserad', (v) => { s.baseRadiusMeters = parseInt(v, 10); return `${v} Meter`; });
    this._bindSlider(card, '#cfg-maxrad', '#val-maxrad', (v) => { s.maxProvinceRadiusMeters = parseInt(v, 10); return `${v} Meter`; });
    this._bindSlider(card, '#cfg-sancrad', '#val-sancrad', (v) => { s.sanctuaryRadiusMeters = parseInt(v, 10); return `${v} Meter`; });
    this._bindSlider(card, '#cfg-height', '#val-height', (v) => { s.maxBuildingHeightFloors = parseInt(v, 10); return `${v} Etagen`; });
    this._bindSlider(card, '#cfg-upkeep', '#val-upkeep', (v) => { s.upkeepCostMultiplier = parseFloat(v); return `${parseFloat(v).toFixed(1)}x`; });

    card.querySelector('#cfg-decay')?.addEventListener('change', (e) => {
      s.structureDecayMode = e.target.value;
    });

    return card;
  }

  _createWorldCard() {
    const w = this.config.world;
    const card = document.createElement('div');
    card.className = 'ew-admin-card config-card';
    card.innerHTML = `
      <div class="ew-admin-card-header">
        <div class="card-title">🌍 Welt, Tag/Nacht & Umwelt-Simulation</div>
        <div class="card-badge highlight-green">Simulations-Kernel</div>
      </div>
      <div class="ew-admin-card-body">
        <div class="config-grid">
          <!-- Day Duration -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Tagesdauer</span>
              <b class="config-val-display" id="val-day">${w.dayMinutes} Minuten</b>
            </div>
            <input type="range" class="ew-admin-slider" min="2" max="120" step="1" value="${w.dayMinutes}" id="cfg-day" />
            <div class="config-field-hint">Reale Minuten, die ein voller Tag im Spiel dauert.</div>
          </div>

          <!-- Night Duration -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Nachtdauer</span>
              <b class="config-val-display" id="val-night">${w.nightMinutes} Minuten</b>
            </div>
            <input type="range" class="ew-admin-slider" min="1" max="60" step="1" value="${w.nightMinutes}" id="cfg-night" />
            <div class="config-field-hint">Dauer der Nachtphase (erhöhtes Gefahrenpotential).</div>
          </div>

          <!-- Monster Respawn -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Monster- & Banditen-Respawn</span>
              <b class="config-val-display" id="val-respawn">${w.monsterRespawnSeconds} Sekunden</b>
            </div>
            <input type="range" class="ew-admin-slider" min="15" max="300" step="5" value="${w.monsterRespawnSeconds}" id="cfg-respawn" />
            <div class="config-field-hint">Wiedererscheinungszeit besiegter Kreaturen in der offenen Wildnis.</div>
          </div>

          <!-- Max Entities -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Welt-Entitäten Obergrenze (Cap)</span>
              <b class="config-val-display" id="val-entcap">${w.maxEntitiesCap} Entitäten</b>
            </div>
            <input type="range" class="ew-admin-slider" min="50" max="300" step="10" value="${w.maxEntitiesCap}" id="cfg-entcap" />
            <div class="config-field-hint">Maximal zeitgleich simulierte Monster, Tiere und Bürger.</div>
          </div>

          <!-- Weather Dynamic -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Dynamisches Wetter & Aschestürme</span>
            </div>
            <select class="ew-admin-select" id="cfg-weather">
              <option value="dynamic" ${w.weatherIntensity === 'dynamic' ? 'selected' : ''}>Voll dynamisch (Aschestürme, Nebel & Regen)</option>
              <option value="moderate" ${w.weatherIntensity === 'moderate' ? 'selected' : ''}>Mäßig (Seltene Unwetter)</option>
              <option value="clear_only" ${w.weatherIntensity === 'clear_only' ? 'selected' : ''}>Immer klarer Himmel (Keine Stürme)</option>
            </select>
            <div class="config-field-hint">Atmosphärische Umweltbedingungen und Sichtweitenreduktion.</div>
          </div>

          <!-- Lighting -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Beleuchtungsmodell</span>
            </div>
            <select class="ew-admin-select" id="cfg-lighting">
              <option value="dynamic_sun_moon" ${w.lightingModel === 'dynamic_sun_moon' ? 'selected' : ''}>Dynamischer Sonnen- & Mondstand (Echtzeit)</option>
              <option value="static_cinematic" ${w.lightingModel === 'static_cinematic' ? 'selected' : ''}>Statisches Kinolicht (Performance)</option>
            </select>
            <div class="config-field-hint">Berechnung wandernder Schatten und Himmelsfarben.</div>
          </div>
        </div>
      </div>
    `;

    this._bindSlider(card, '#cfg-day', '#val-day', (v) => { w.dayMinutes = parseInt(v, 10); return `${v} Minuten`; });
    this._bindSlider(card, '#cfg-night', '#val-night', (v) => { w.nightMinutes = parseInt(v, 10); return `${v} Minuten`; });
    this._bindSlider(card, '#cfg-respawn', '#val-respawn', (v) => { w.monsterRespawnSeconds = parseInt(v, 10); return `${v} Sekunden`; });
    this._bindSlider(card, '#cfg-entcap', '#val-entcap', (v) => { w.maxEntitiesCap = parseInt(v, 10); return `${v} Entitäten`; });

    card.querySelector('#cfg-weather')?.addEventListener('change', (e) => { w.weatherIntensity = e.target.value; });
    card.querySelector('#cfg-lighting')?.addEventListener('change', (e) => { w.lightingModel = e.target.value; });

    return card;
  }

  _createEngineCard() {
    const en = this.config.engine;
    const card = document.createElement('div');
    card.className = 'ew-admin-card config-card';
    card.innerHTML = `
      <div class="ew-admin-card-header">
        <div class="card-title">🚀 Game-Engine, Grafik & Physik-Kernel</div>
        <div class="card-badge highlight-blue">EmberEngine v2.0</div>
      </div>
      <div class="ew-admin-card-body">
        <div class="config-grid">
          <!-- Engine Switch -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Aktive Game-Engine Weiche</span>
            </div>
            <select class="ew-admin-select" id="cfg-engine-type">
              <option value="ember" ${en.engineType === 'ember' ? 'selected' : ''}>Ember Engine (v2.0 High-Performance Clean-Room)</option>
              <option value="legacy" ${en.engineType === 'legacy' ? 'selected' : ''}>Legacy Engine (Ashfall Core Fallback)</option>
            </select>
            <div class="config-field-hint">Clean-Room Engine eliminiert Altlasten und maximiert FPS.</div>
          </div>

          <!-- Physics Substeps -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Physik-Substeps & Präzision</span>
            </div>
            <select class="ew-admin-select" id="cfg-physics-sub">
              <option value="1" ${en.physicsSubsteps === 1 ? 'selected' : ''}>1 Substep (Max. Framerate)</option>
              <option value="2" ${en.physicsSubsteps === 2 ? 'selected' : ''}>2 Substeps (Empfohlen / Ausgewogen)</option>
              <option value="4" ${en.physicsSubsteps === 4 ? 'selected' : ''}>4 Substeps (Ultra-Präzise Kollisionen)</option>
            </select>
            <div class="config-field-hint">Erhöht die Kollisionsberechnung für Loot, Pfeile und Bauten.</div>
          </div>

          <!-- Shadow Resolution -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Schatten-Auflösung</span>
            </div>
            <select class="ew-admin-select" id="cfg-shadow-res">
              <option value="off" ${en.shadowResolution === 'off' ? 'selected' : ''}>Deaktiviert (Maximale Performance)</option>
              <option value="1024" ${en.shadowResolution === '1024' ? 'selected' : ''}>Mittel (1024x1024 Shadowmap)</option>
              <option value="2048" ${en.shadowResolution === '2048' ? 'selected' : ''}>Hoch (2048x2048 Scharfe Kanten)</option>
              <option value="4096" ${en.shadowResolution === '4096' ? 'selected' : ''}>Kinoqualität (4096x4096 Ultra)</option>
            </select>
            <div class="config-field-hint">Auflösung dynamischer Echtzeitschatten der Sonnenquelle.</div>
          </div>

          <!-- LOD Distance -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Sichtweite / Detaildistanz (LOD)</span>
              <b class="config-val-display" id="val-lod">${en.lodDistanceMeters}m</b>
            </div>
            <input type="range" class="ew-admin-slider" min="50" max="400" step="10" value="${en.lodDistanceMeters}" id="cfg-lod" />
            <div class="config-field-hint">Distanz, ab der Gebäude und Terrain-Geometrien vereinfacht werden.</div>
          </div>

          <!-- Particle Budget -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Partikel-Budget</span>
              <b class="config-val-display" id="val-part">${en.particleBudget}</b>
            </div>
            <input type="range" class="ew-admin-slider" min="200" max="4000" step="100" value="${en.particleBudget}" id="cfg-part" />
            <div class="config-field-hint">Maximal gleichzeitige Partikel (Feuer, Funken, Glutflocken, Nebel).</div>
          </div>
        </div>
      </div>
    `;

    this._bindSlider(card, '#cfg-lod', '#val-lod', (v) => { en.lodDistanceMeters = parseInt(v, 10); return `${v}m`; });
    this._bindSlider(card, '#cfg-part', '#val-part', (v) => { en.particleBudget = parseInt(v, 10); return `${v}`; });

    card.querySelector('#cfg-engine-type')?.addEventListener('change', (e) => { en.engineType = e.target.value; });
    card.querySelector('#cfg-physics-sub')?.addEventListener('change', (e) => { en.physicsSubsteps = parseInt(e.target.value, 10); });
    card.querySelector('#cfg-shadow-res')?.addEventListener('change', (e) => { en.shadowResolution = e.target.value; });

    return card;
  }

  _createServerCard() {
    const srv = this.config.server;
    const card = document.createElement('div');
    card.className = 'ew-admin-card config-card';
    card.innerHTML = `
      <div class="ew-admin-card-header">
        <div class="card-title">🌐 Server-Architektur, Multiplayer & Sicherheit</div>
        <div class="card-badge highlight-green">Shard-Cluster Bereit</div>
      </div>
      <div class="ew-admin-card-body">
        <div class="config-grid">
          <!-- Server Mode -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Betriebsmodus</span>
            </div>
            <select class="ew-admin-select" id="cfg-srv-mode">
              <option value="dedicated_shard" ${srv.mode === 'dedicated_shard' ? 'selected' : ''}>Dedizierter Cluster-Shard (Multiplayer)</option>
              <option value="local_p2p" ${srv.mode === 'local_p2p' ? 'selected' : ''}>Lokaler Koop (Peer-to-Peer)</option>
              <option value="sandbox" ${srv.mode === 'sandbox' ? 'selected' : ''}>Einzelspieler / Entwicklungs-Sandbox</option>
            </select>
            <div class="config-field-hint">Netzwerk-Architektur für Spieler-Verbindungen.</div>
          </div>

          <!-- Max Players -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Spieler-Kapazität (Max Slots)</span>
              <b class="config-val-display" id="val-slots">${srv.maxPlayersPerShard} Spieler</b>
            </div>
            <input type="range" class="ew-admin-slider" min="1" max="128" step="1" value="${srv.maxPlayersPerShard}" id="cfg-slots" />
            <div class="config-field-hint">Maximale gleichzeitige Spieler auf diesem Welt-Shard.</div>
          </div>

          <!-- Tickrate -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Server-Tickrate</span>
            </div>
            <select class="ew-admin-select" id="cfg-tickrate">
              <option value="60" ${srv.tickRateHz === 60 ? 'selected' : ''}>60 Hz (Echtzeit / Wettkampf-Qualität)</option>
              <option value="30" ${srv.tickRateHz === 30 ? 'selected' : ''}>30 Hz (Standard MMO-Simulation)</option>
              <option value="20" ${srv.tickRateHz === 20 ? 'selected' : ''}>20 Hz (Niedrige Bandbreite)</option>
            </select>
            <div class="config-field-hint">Netzwerk-Synchronisationsrate des Multiplayer-Kernels.</div>
          </div>

          <!-- Auto-Save -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Auto-Save Intervall</span>
              <b class="config-val-display" id="val-autosave">${srv.autoSaveIntervalMinutes} Min.</b>
            </div>
            <input type="range" class="ew-admin-slider" min="1" max="15" step="1" value="${srv.autoSaveIntervalMinutes}" id="cfg-autosave" />
            <div class="config-field-hint">Zeitspanne für automatische Welt- und Spieler-Snapshots.</div>
          </div>

          <!-- Anti-Cheat -->
          <div class="config-field">
            <div class="config-field-label">
              <span>Anti-Cheat Positions- & Geschwindigkeitsfilter</span>
            </div>
            <select class="ew-admin-select" id="cfg-anticheat">
              <option value="strict" ${srv.antiCheatValidation === 'strict' ? 'selected' : ''}>Strikt (Automatischer Rollback & Log)</option>
              <option value="audit_only" ${srv.antiCheatValidation === 'audit_only' ? 'selected' : ''}>Protokollieren (Nur Log, kein Rollback)</option>
              <option value="disabled" ${srv.antiCheatValidation === 'disabled' ? 'selected' : ''}>Deaktiviert (Freier Testbetrieb)</option>
            </select>
            <div class="config-field-hint">Verhindert Speedhacks, Teleportation und Noclip-Anomalien.</div>
          </div>

          <!-- MySQL DB -->
          <div class="config-field">
            <div class="config-field-label">
              <span>XAMPP MySQL Datenbank</span>
              <b class="config-val-display" style="color: #66e0a0;">Port 3307 ✓</b>
            </div>
            <div style="display: flex; gap: 8px; margin-top: 6px;">
              <input type="text" class="ew-admin-input" value="localhost:${srv.dbPort}/${srv.dbName}" readonly style="font-family: monospace; font-size: 12px;" />
            </div>
            <div class="config-field-hint">Zentrale SQL-Persistenz für Gilden, Accounts & Welt-Zustände.</div>
          </div>
        </div>
      </div>
    `;

    this._bindSlider(card, '#cfg-slots', '#val-slots', (v) => { srv.maxPlayersPerShard = parseInt(v, 10); return `${v} Spieler`; });
    this._bindSlider(card, '#cfg-autosave', '#val-autosave', (v) => { srv.autoSaveIntervalMinutes = parseInt(v, 10); return `${v} Min.`; });

    card.querySelector('#cfg-srv-mode')?.addEventListener('change', (e) => { srv.mode = e.target.value; });
    card.querySelector('#cfg-tickrate')?.addEventListener('change', (e) => { srv.tickRateHz = parseInt(e.target.value, 10); });
    card.querySelector('#cfg-anticheat')?.addEventListener('change', (e) => { srv.antiCheatValidation = e.target.value; });

    return card;
  }

  _bindSlider(card, sliderSel, displaySel, formatter) {
    const slider = card.querySelector(sliderSel);
    const display = card.querySelector(displaySel);
    if (!slider || !display) return;

    slider.addEventListener('input', (e) => {
      display.textContent = formatter(e.target.value);
    });
  }
}
