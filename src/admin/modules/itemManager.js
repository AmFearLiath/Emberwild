/**
 * Admin Suite: Comprehensive Item & Lore Relic Manager Module.
 * Allows viewing, filtering, creating, editing, and deleting any item in Emberwild.
 * Supports Lore, Quests, NPCs, Weapons, Armor, Consumables, Resources, Buffs,
 * Full Affix & Stat editing, and an asset picker from the 1,300+ game sprites.
 */

import { itemCatalogue } from '../../core/catalog/itemCatalogue.js';
import { npcCatalogue } from '../../core/catalog/npcCatalogue.js';
import { questCatalogue } from '../../core/catalog/questCatalogue.js';
import { G } from '../../core/G.js';

const ITEM_CATEGORIES = [
  { id: 'all', label: 'Alle Kategorien', icon: '📦' },
  { id: 'weapon', label: 'Waffen', icon: '⚔️' },
  { id: 'armor', label: 'Rüstungen & Kleidung', icon: '🛡️' },
  { id: 'shield', label: 'Schilde', icon: '🛡️' },
  { id: 'jewelry', label: 'Schmuck & Amulette', icon: '💍' },
  { id: 'consumables', label: 'Verbrauchsgüter & Medizin', icon: '🧪' },
  { id: 'food', label: 'Nahrung & Mahlzeiten', icon: '🍖' },
  { id: 'resources', label: 'Ressourcen & Rohstoffe', icon: '🪵' },
  { id: 'processed_materials', label: 'Verarbeitete Materialien', icon: '⚙️' },
  { id: 'tools', label: 'Werkzeuge & Gerätschaften', icon: '⚒️' },
  { id: 'material', label: 'Handwerksmaterialien', icon: '🧱' },
  { id: 'buff', label: 'Resonanzen & Buffs', icon: '✨' },
  { id: 'lore', label: 'Lore-Relikte & Artefakte', icon: '👑' },
];

const ITEM_RARITIES = [
  { id: 'common', label: 'R1 · Gewöhnlich (Weiß)', color: '#a0a0a0' },
  { id: 'uncommon', label: 'R2 · Ungewöhnlich (Grün)', color: '#4ade80' },
  { id: 'magic', label: 'R2 · Magisch (Hellblau)', color: '#38bdf8' },
  { id: 'rare', label: 'R3 · Selten (Goldgelb)', color: '#f5cd70' },
  { id: 'epic', label: 'R4 · Episch (Violett)', color: '#c084fc' },
  { id: 'legendary', label: 'R5 · Legendär (Orange)', color: '#fb923c' },
  { id: 'unique', label: 'R6 · Einzigartig (Rot/Geflecht)', color: '#f87171' },
];

const SAMPLE_ASSETS = [
  // Weapons
  'assets/icons/weapons/swords/Sword_1.png',
  'assets/icons/weapons/swords/Sword_2.png',
  'assets/icons/weapons/swords/Sword_5.png',
  'assets/icons/weapons/axes/Axe_1.png',
  'assets/icons/weapons/axes/Axe_3.png',
  'assets/icons/weapons/daggers/Dagger_1.png',
  'assets/icons/weapons/hammers/Hammer_1.png',
  // Armor
  'assets/icons/armor/helmets/Helmet_1.png',
  'assets/icons/armor/helmets/Helmet_4.png',
  'assets/icons/armor/bodyArmor/BodyArmor_1.png',
  'assets/icons/armor/bodyArmor/BodyArmor_3.png',
  'assets/icons/armor/gloves/Gloves_1.png',
  'assets/icons/armor/boots/Boots_1.png',
  'assets/icons/armor/belts/Belt_1.png',
  // Jewelry
  'assets/icons/jewelry/necklaces/Necklace_1.png',
  'assets/icons/jewelry/necklaces/Necklace_3.png',
  'assets/icons/jewelry/rings/Ring_1.png',
  'assets/icons/jewelry/rings/Ring_4.png',
  // Crafting & Resources
  'assets/icons/crafting/ore/Ore_1.png',
  'assets/icons/crafting/ingots/Ingot_1.png',
  'assets/icons/crafting/herbs/Herb_1.png',
  'assets/icons/crafting/herbs/Herb_3.png',
  'assets/icons/crafting/gems/Gem_1.png',
  'assets/icons/crafting/scrolls/Scroll_1.png',
  'assets/icons/crafting/monsterParts/MonsterPart_1.png',
];

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class AdminItemManagerModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;
    this.searchQuery = '';
    this.categoryFilter = 'all';
    this.rarityFilter = 'all';
    this.civilizationFilter = 'all';
    this.selectedItemId = 'mat_ash_iron';
    this.draftItem = null;
    this.isNewItem = false;
  }

  mount(parentEl) {
    this.container = parentEl;
    this.container.innerHTML = '';
    this._selectInitialItem();
    this.render();
  }

  unmount() {
    this.container = null;
  }

  _selectInitialItem() {
    if (!this.selectedItemId) {
      const all = itemCatalogue.getAll();
      if (all.length > 0) this.selectedItemId = all[0].id;
    }
    const item = itemCatalogue.get(this.selectedItemId);
    this.draftItem = item ? JSON.parse(JSON.stringify(item)) : null;
    this.isNewItem = false;
  }

  _getFilteredItems() {
    return itemCatalogue.getAll((it) => {
      if (this.categoryFilter !== 'all' && it.category !== this.categoryFilter) return false;
      if (this.rarityFilter !== 'all' && it.rarity !== this.rarityFilter) return false;
      if (this.civilizationFilter !== 'all' && it.civilization !== this.civilizationFilter && it.civilization !== 'both') return false;
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        const matchesId = it.id.toLowerCase().includes(q);
        const matchesName = (it.name || '').toLowerCase().includes(q);
        const matchesLore = (it.lore || '').toLowerCase().includes(q);
        if (!matchesId && !matchesName && !matchesLore) return false;
      }
      return true;
    });
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = '';

    const root = document.createElement('div');
    root.className = 'ew-admin-section item-manager-section';

    // Toolbar
    root.appendChild(this._renderToolbar());

    // 2-Column Grid (Left: Item Catalog List, Right: Full Item Editor Form)
    const grid = document.createElement('div');
    grid.className = 'item-manager-2col-grid';

    grid.appendChild(this._renderListColumn());
    grid.appendChild(this._renderEditorColumn());

    root.appendChild(grid);
    this.container.appendChild(root);
    this._bindEvents();
  }

  _renderToolbar() {
    const filtered = this._getFilteredItems();
    const toolbar = document.createElement('div');
    toolbar.className = 'ew-admin-toolbar ew-admin-toolbar-compact';
    toolbar.innerHTML = `
      <div class="ew-admin-toolbar-row">
        <div class="ew-admin-search-wrap ew-admin-search-wrap-compact">
          <span class="search-icon">🔍</span>
          <input type="text" class="ew-admin-search-input ew-admin-input-compact" id="item-search-input"
            placeholder="Gegenstand nach Name, ID, Lore suchen..." value="${escapeHtml(this.searchQuery)}" />
        </div>
        <select class="ew-admin-select ew-admin-select-compact" id="item-cat-filter">
          ${ITEM_CATEGORIES.map(c => `<option value="${c.id}" ${this.categoryFilter === c.id ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}
        </select>
        <select class="ew-admin-select ew-admin-select-compact" id="item-rarity-filter">
          <option value="all">Alle Seltenheiten</option>
          ${ITEM_RARITIES.map(r => `<option value="${r.id}" ${this.rarityFilter === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
        </select>
        <select class="ew-admin-select ew-admin-select-compact" id="item-civ-filter">
          <option value="all">Alle Reiche / Zivilisationen</option>
          <option value="oberwelt" ${this.civilizationFilter === 'oberwelt' ? 'selected' : ''}>Oberwelt (Sonnenglanz)</option>
          <option value="unterwelt" ${this.civilizationFilter === 'unterwelt' ? 'selected' : ''}>Unterwelt (Tiefenglut)</option>
          <option value="vaelith" ${this.civilizationFilter === 'vaelith' ? 'selected' : ''}>Vaelith-Netzwerk</option>
        </select>
        <span class="ew-admin-count-pill ew-admin-count-pill-compact">${filtered.length} Items geladen</span>
        <button class="ew-admin-btn ew-admin-btn-primary small" id="btn-create-new-item" style="margin-left:auto;white-space:nowrap;">
          <span>+ Neuer Gegenstand</span>
        </button>
      </div>
    `;
    return toolbar;
  }

  _renderListColumn() {
    const filtered = this._getFilteredItems();
    const col = document.createElement('div');
    col.className = 'ew-admin-card item-list-card';
    col.innerHTML = `
      <div class="ew-admin-card-header quest-cat-header-row" style="padding: 10px 14px;">
        <div class="card-title" style="font-size:12.5px; display:flex; align-items:center; gap:6px;">
          <span>📦 Item-Verzeichnis</span>
          <span class="ew-admin-badge" style="font-size:10px;">${filtered.length}</span>
        </div>
      </div>
      <div class="item-list-scroll" id="item-catalog-scroll-list">
        ${filtered.map((it) => {
          const isSelected = it.id === this.selectedItemId && !this.isNewItem;
          const rarityDef = ITEM_RARITIES.find(r => r.id === it.rarity) || ITEM_RARITIES[0];
          return `
            <div class="item-card-row ${isSelected ? 'active' : ''}" data-item-id="${escapeHtml(it.id)}">
              <div class="item-icon-box" style="border-color:${rarityDef.color};">
                ${it.image ? `<img src="${it.image}" alt="Item" />` : `<span style="font-size:16px;">${it.icon || '📦'}</span>`}
              </div>
              <div class="item-meta-wrap">
                <div class="item-name-line">
                  <b style="color:${rarityDef.color};">${escapeHtml(it.name)}</b>
                  <span class="item-cat-tag">${escapeHtml(it.category)}</span>
                </div>
                <div class="item-sub-line">
                  <code>${escapeHtml(it.id)}</code>
                  <span>${it.civilization || 'universal'} · St.${it.tier || 1}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    return col;
  }

  _renderEditorColumn() {
    const col = document.createElement('div');
    col.className = 'ew-admin-card item-editor-card';
    const it = this.draftItem;

    if (!it) {
      col.innerHTML = `
        <div style="padding:48px 32px;text-align:center;color:var(--ew-text-muted);">
          <div style="font-size:32px;margin-bottom:12px;">📦</div>
          <div style="font-size:15px;color:#f3ead8;font-weight:600;margin-bottom:6px;">Kein Gegenstand gewählt</div>
          <p style="font-size:12.5px;max-width:420px;margin:0 auto 18px;">Wähle links ein Item aus oder erstelle ein neues für Emberwild.</p>
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-empty-create-item">+ Neuer Gegenstand</button>
        </div>
      `;
      return col;
    }

    const rarityDef = ITEM_RARITIES.find(r => r.id === it.rarity) || ITEM_RARITIES[0];
    const allNpcs = npcCatalogue.getAll();
    const allQuests = questCatalogue.getAll();

    col.innerHTML = `
      <div class="ew-admin-card-header quest-cat-header-row" style="padding: 12px 18px;">
        <div class="card-title" style="display:flex;align-items:center;gap:8px;">
          <span>${this.isNewItem ? '✨ Neuer Gegenstand' : `✏️ Item bearbeiten: ${escapeHtml(it.name)}`}</span>
          <span class="ew-admin-badge" style="color:${rarityDef.color};border-color:${rarityDef.color};">${rarityDef.label}</span>
        </div>
        <div style="margin-left:auto;display:flex;gap:8px;">
          ${!this.isNewItem ? `<button class="ew-admin-btn ew-admin-btn-secondary" id="btn-delete-item" style="color:#f87171;">Löschen</button>` : ''}
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-save-item">💾 Speichern</button>
        </div>
      </div>

      <div class="item-editor-scroll-body">
        <!-- Visual Asset & Primary Identity -->
        <div class="item-editor-grid-top">
          <div class="item-asset-preview-card">
            <div class="item-preview-big" id="item-preview-frame" style="border-color:${rarityDef.color};">
              ${it.image ? `<img src="${it.image}" id="item-img-tag" />` : `<span style="font-size:36px;" id="item-glyph-tag">${it.icon || '📦'}</span>`}
            </div>
            <div style="display:flex;gap:6px;width:100%;margin-top:8px;">
              <button class="ew-admin-btn ew-admin-btn-secondary ew-admin-btn-small" id="btn-open-asset-picker" style="flex:1;">🎨 Asset wählen</button>
            </div>
          </div>

          <div class="item-identity-inputs">
            <div class="form-grid">
              <div class="form-field">
                <label>Eindeutige Item-ID (technisch)</label>
                <input type="text" class="ew-admin-input" id="item-edit-id" value="${escapeHtml(it.id)}" ${!this.isNewItem ? 'readonly style="opacity:0.75;"' : ''} />
              </div>
              <div class="form-field">
                <label>Anzeigename (Titel)</label>
                <input type="text" class="ew-admin-input" id="item-edit-name" value="${escapeHtml(it.name)}" />
              </div>
              <div class="form-field">
                <label>Kategorie</label>
                <select class="ew-admin-select" id="item-edit-cat">
                  ${ITEM_CATEGORIES.filter(c => c.id !== 'all').map(c => `<option value="${c.id}" ${it.category === c.id ? 'selected' : ''}>${c.icon} ${c.label}</option>`).join('')}
                </select>
              </div>
              <div class="form-field">
                <label>Seltenheitsstufe (Rarity)</label>
                <select class="ew-admin-select" id="item-edit-rarity">
                  ${ITEM_RARITIES.map(r => `<option value="${r.id}" ${it.rarity === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>
        </div>

        <!-- Lore & Verknüpfungen (Lore, NPCs, Quests, Zivilisation) -->
        <div class="item-sec-box">
          <div class="item-sec-title">📖 Lore, Geschichte & Verknüpfungen</div>
          <div class="form-grid">
            <div class="form-field" style="grid-column: span 2;">
              <label>Hintergrundgeschichte & Lore-Beschreibung</label>
              <textarea class="ew-admin-input" id="item-edit-lore" rows="3" style="resize:vertical;">${escapeHtml(it.lore || '')}</textarea>
            </div>
            <div class="form-field">
              <label>Zugehörige Zivilisation / Reich</label>
              <select class="ew-admin-select" id="item-edit-civ">
                <option value="oberwelt" ${it.civilization === 'oberwelt' ? 'selected' : ''}>Oberwelt (Sonnenglanz)</option>
                <option value="unterwelt" ${it.civilization === 'unterwelt' ? 'selected' : ''}>Unterwelt (Tiefenglut)</option>
                <option value="vaelith" ${it.civilization === 'vaelith' ? 'selected' : ''}>Vaelith-Geflecht</option>
                <option value="both" ${it.civilization === 'both' ? 'selected' : ''}>Vereinte Reiche</option>
                <option value="neutral" ${it.civilization === 'neutral' ? 'selected' : ''}>Neutral / Wildnis</option>
              </select>
            </div>
            <div class="form-field">
              <label>Reichsstufe (Tier 1-4)</label>
              <input type="number" class="ew-admin-input" id="item-edit-tier" min="1" max="4" value="${it.tier || 1}" />
            </div>
            <div class="form-field">
              <label>Verbundener NPC (Händler, Schmied, Hüter)</label>
              <select class="ew-admin-select" id="item-edit-npc">
                <option value="">-- Keiner / Freier Fund --</option>
                ${allNpcs.map(npc => `<option value="${npc.id}" ${it.npcId === npc.id ? 'selected' : ''}>${escapeHtml(npc.name)} (${escapeHtml(npc.roleTitle)})</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label>Verbundene Quest (Questbelohnung / Ziel)</label>
              <select class="ew-admin-select" id="item-edit-quest">
                <option value="">-- Keine Questbindung --</option>
                ${allQuests.map(q => `<option value="${q.id}" ${it.questId === q.id ? 'selected' : ''}>${escapeHtml(q.title)} [${escapeHtml(q.id)}]</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <!-- Kampfwerte, Affixe, Verzauberungen & Effekte -->
        <div class="item-sec-box">
          <div class="item-sec-title">⚔️ Werte, Attribute, Buffs & Verzauberungen</div>
          <div class="form-grid">
            <div class="form-field">
              <label>Basis-Schaden (Min - Max)</label>
              <input type="text" class="ew-admin-input" id="item-edit-dmg" placeholder="z. B. 24-38" value="${it.dmg ? (typeof it.dmg === 'object' ? `${it.dmg.min}-${it.dmg.max}` : it.dmg) : ''}" />
            </div>
            <div class="form-field">
              <label>Rüstungswert / Schutz</label>
              <input type="number" class="ew-admin-input" id="item-edit-armor" value="${it.armor || 0}" />
            </div>
            <div class="form-field">
              <label>Heilung (Lebenspunkte)</label>
              <input type="number" class="ew-admin-input" id="item-edit-hp" value="${it.restoreHp || 0}" />
            </div>
            <div class="form-field">
              <label>Mana-Wiederherstellung</label>
              <input type="number" class="ew-admin-input" id="item-edit-mana" value="${it.restoreMana || 0}" />
            </div>
            <div class="form-field" style="grid-column: span 2;">
              <label>Affixe & Verzauberungen (Komma-getrennt)</label>
              <input type="text" class="ew-admin-input" id="item-edit-affixes" placeholder="z. B. +12% Feuerschaden, +8 Stärke, 15% kritische Trefferchance"
                value="${Array.isArray(it.affixes) ? it.affixes.map(a => typeof a === 'string' ? a : a.name || a.id).join(', ') : ''}" />
            </div>
            <div class="form-field" style="grid-column: span 2;">
              <label>Spezialeffekt / Resonanz-Aura</label>
              <input type="text" class="ew-admin-input" id="item-edit-effect" placeholder="z. B. Erzeugt bei kritischen Treffern eine Welle aus Basaltglimmer"
                value="${escapeHtml(typeof it.effects === 'string' ? it.effects : (it.effects?.description || ''))}" />
            </div>
          </div>
        </div>

        <!-- Asset Picker Drawer / Dialog (Hidden by Default) -->
        <div id="asset-picker-modal" style="display:none;" class="asset-picker-drawer">
          <div class="asset-picker-header">
            <b>🎨 Asset aus der Emberwild-Bibliothek wählen</b>
            <button class="ew-admin-btn-icon" id="btn-close-asset-picker">✕</button>
          </div>
          <div class="asset-grid-scroll">
            ${SAMPLE_ASSETS.map(assetPath => `
              <div class="asset-tile" data-asset-src="${assetPath}">
                <img src="${assetPath}" alt="Asset" />
                <span class="asset-tile-name">${assetPath.split('/').pop().replace('.png', '')}</span>
              </div>
            `).join('')}
          </div>
        </div>

      </div>
    `;
    return col;
  }

  _bindEvents() {
    const root = this.container;
    if (!root) return;

    // Search & Filters
    root.querySelector('#item-search-input')?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.render();
    });
    root.querySelector('#item-cat-filter')?.addEventListener('change', (e) => {
      this.categoryFilter = e.target.value;
      this.render();
    });
    root.querySelector('#item-rarity-filter')?.addEventListener('change', (e) => {
      this.rarityFilter = e.target.value;
      this.render();
    });
    root.querySelector('#item-civ-filter')?.addEventListener('change', (e) => {
      this.civilizationFilter = e.target.value;
      this.render();
    });

    // Create New Item
    const onCreate = () => {
      this.isNewItem = true;
      this.selectedItemId = null;
      this.draftItem = {
        id: `item_custom_${Date.now().toString(36)}`,
        name: 'Neuer Gegenstand',
        category: 'material',
        rarity: 'rare',
        civilization: 'oberwelt',
        tier: 1,
        lore: 'In den Tiefen von Aethelgard geschmiedet.',
        icon: '📦',
        image: 'assets/icons/crafting/ore/Ore_1.png',
        stats: {},
        affixes: [],
        armor: 0,
        dmg: null,
        isCustom: true,
      };
      this.render();
    };
    root.querySelector('#btn-create-new-item')?.addEventListener('click', onCreate);
    root.querySelector('#btn-empty-create-item')?.addEventListener('click', onCreate);

    // Select row
    root.querySelectorAll('.item-card-row').forEach((row) => {
      row.addEventListener('click', () => {
        const id = row.getAttribute('data-item-id');
        this.selectedItemId = id;
        this.isNewItem = false;
        const it = itemCatalogue.get(id);
        this.draftItem = it ? JSON.parse(JSON.stringify(it)) : null;
        this.render();
      });
    });

    // Save Item
    root.querySelector('#btn-save-item')?.addEventListener('click', () => {
      const it = this.draftItem;
      if (!it) return;

      const idInput = root.querySelector('#item-edit-id');
      const nameInput = root.querySelector('#item-edit-name');
      const catInput = root.querySelector('#item-edit-cat');
      const rarityInput = root.querySelector('#item-edit-rarity');
      const loreInput = root.querySelector('#item-edit-lore');
      const civInput = root.querySelector('#item-edit-civ');
      const tierInput = root.querySelector('#item-edit-tier');
      const npcInput = root.querySelector('#item-edit-npc');
      const questInput = root.querySelector('#item-edit-quest');
      const dmgInput = root.querySelector('#item-edit-dmg');
      const armorInput = root.querySelector('#item-edit-armor');
      const hpInput = root.querySelector('#item-edit-hp');
      const manaInput = root.querySelector('#item-edit-mana');
      const affixesInput = root.querySelector('#item-edit-affixes');
      const effectInput = root.querySelector('#item-edit-effect');

      if (idInput) it.id = idInput.value.trim();
      if (nameInput) it.name = nameInput.value.trim();
      if (catInput) it.category = catInput.value;
      if (rarityInput) it.rarity = rarityInput.value;
      if (loreInput) it.lore = loreInput.value.trim();
      if (civInput) it.civilization = civInput.value;
      if (tierInput) it.tier = parseInt(tierInput.value, 10) || 1;
      if (npcInput) it.npcId = npcInput.value || null;
      if (questInput) it.questId = questInput.value || null;
      if (armorInput) it.armor = parseInt(armorInput.value, 10) || 0;
      if (hpInput) it.restoreHp = parseInt(hpInput.value, 10) || 0;
      if (manaInput) it.restoreMana = parseInt(manaInput.value, 10) || 0;
      if (dmgInput && dmgInput.value.trim()) it.dmg = dmgInput.value.trim();
      if (affixesInput) {
        it.affixes = affixesInput.value.split(',').map(s => s.trim()).filter(Boolean);
      }
      if (effectInput) it.effects = effectInput.value.trim();
      it.isCustom = true;

      itemCatalogue.register(it);
      this.selectedItemId = it.id;
      this.isNewItem = false;
      G.ui?.toast?.(`Gegenstand "${it.name}" erfolgreich gespeichert!`, 3.0);
      this.render();
    });

    // Delete Item
    root.querySelector('#btn-delete-item')?.addEventListener('click', () => {
      if (!this.selectedItemId) return;
      if (confirm(`Gegenstand "${this.draftItem?.name}" wirklich löschen?`)) {
        itemCatalogue.delete(this.selectedItemId);
        this.selectedItemId = null;
        this._selectInitialItem();
        G.ui?.toast?.('Gegenstand gelöscht.', 2.5);
        this.render();
      }
    });

    // Asset Picker Dialog Toggle
    const pickerModal = root.querySelector('#asset-picker-modal');
    root.querySelector('#btn-open-asset-picker')?.addEventListener('click', () => {
      if (pickerModal) pickerModal.style.display = 'block';
    });
    root.querySelector('#btn-close-asset-picker')?.addEventListener('click', () => {
      if (pickerModal) pickerModal.style.display = 'none';
    });

    // Select Asset
    root.querySelectorAll('.asset-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        const src = tile.getAttribute('data-asset-src');
        if (this.draftItem) {
          this.draftItem.image = src;
          const frame = root.querySelector('#item-preview-frame');
          if (frame) {
            frame.innerHTML = `<img src="${src}" id="item-img-tag" />`;
          }
        }
        if (pickerModal) pickerModal.style.display = 'none';
      });
    });
  }
}

