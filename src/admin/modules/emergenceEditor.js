/**
 * ============================================================================
 * EMBERWILD ADMIN EMERGENZ-ARCHITEKT (EMERGENCE EDITOR MODULE)
 * ============================================================================
 * Vollständige Verwaltung aller Weltereignisse & Emergenzen in den Wendelauen:
 * Globale Director-Steuerung, Bau-Schutzabstand, Wellen- & Gegner-Designer,
 * Belohnungen, Gewichtung, Aktivierung & Live-Test im Spiel.
 * ============================================================================
 */
import { G } from '../../core/G.js';
import {
  emergenceCatalogue,
  EMERGENCE_CATEGORIES,
  EMERGENCE_ENEMY_TYPES,
} from '../../core/catalog/emergenceCatalogue.js';

const RANKS = [
  { id: 'normal',   label: 'Normal' },
  { id: 'champion', label: 'Champion' },
  { id: 'rare',     label: 'Selten (Rare)' },
  { id: 'miniboss', label: 'Welt-Champion (Miniboss)' },
];

export class AdminEmergenceEditorModule {
  constructor(dashboard) {
    this.dashboard = dashboard;
    this.container = null;
    this.selectedId = null;
    this.draft = null;
    this.activeTab = 'general'; // 'general' | 'waves' | 'rewards'
    this.searchQuery = '';
    this.filterCat = 'all';
  }

  mount(containerEl) {
    this.container = containerEl;
    const all = emergenceCatalogue.getAll();
    if (!this.selectedId || !emergenceCatalogue.get(this.selectedId)) {
      this.selectedId = all[0]?.id || null;
    }
    this._initDraft();
    this.render();
  }

  unmount() { this.container = null; }

  _initDraft() {
    const orig = this.selectedId ? emergenceCatalogue.get(this.selectedId) : null;
    this.draft = orig ? JSON.parse(JSON.stringify(orig)) : null;
  }

  selectItem(id) {
    this.selectedId = id;
    this._initDraft();
    this.render();
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = '';

    const cfg = emergenceCatalogue.getConfig();
    const all = emergenceCatalogue.getAll();
    const filtered = all.filter((e) => {
      if (this.filterCat !== 'all' && e.category !== this.filterCat) return false;
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        if (!(e.name || '').toLowerCase().includes(q) && !(e.id || '').toLowerCase().includes(q) && !(e.desc || '').toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const root = document.createElement('div');
    root.className = 'ew-admin-section ew-npc-editor-section';

    root.innerHTML = `
      <div class="ew-admin-sec-header">
        <div class="ew-admin-sec-title-group">
          <div class="ew-admin-sec-icon">⚡</div>
          <div>
            <h2 class="ew-admin-sec-title">Emergenz- & Weltereignis-Architekt</h2>
            <p class="ew-admin-sec-subtitle">Konfiguriere alle dynamischen Weltereignisse in den Wendelauen, Wellen, Gegner, Belohnungen und den Schutzabstand zu bebauten Spieler-Gebieten.</p>
          </div>
        </div>
        <div class="ew-admin-sec-actions">
          <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-em-export">JSON Export</button>
          <button class="ew-admin-btn ew-admin-btn-secondary" id="btn-em-reset">Standard wiederherstellen</button>
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-em-new">+ Neue Emergenz</button>
        </div>
      </div>

      <!-- Global AI Director Settings Bar -->
      <div class="ew-admin-card" style="padding:12px 14px;margin-bottom:12px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;font-size:12.5px;">
          <b style="color:#ffd87a;">AI-Director Steuerung:</b>
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" id="em-cfg-enabled" ${cfg.enabled ? 'checked' : ''} /> Aktiv
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;">
            Intervall (s):
            <input type="number" class="ew-admin-input" id="em-cfg-interval" value="${cfg.checkIntervalSec}" min="20" max="600" style="width:72px;" />
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;">
            Chance (%):
            <input type="number" class="ew-admin-input" id="em-cfg-chance" value="${Math.round((cfg.triggerChance || 0.5) * 100)}" min="5" max="100" style="width:68px;" />
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;" title="Mindestabstand zu jedem Spieler-Bauwerk und aktivem Baugebiet in den Wendelauen">
            Bau-Schutzabstand (m):
            <input type="number" class="ew-admin-input" id="em-cfg-clear" value="${cfg.defaultBuildClearance}" min="12" max="120" style="width:68px;" />
          </label>
          <button class="ew-admin-btn ew-admin-btn-primary small" id="btn-em-cfg-save" style="margin-left:auto;">Director sichern</button>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="ew-admin-toolbar ew-admin-toolbar-compact">
        <div class="ew-admin-toolbar-row">
          <div class="ew-admin-search-wrap ew-admin-search-wrap-compact">
            <span class="search-icon">🔍</span>
            <input type="text" class="ew-admin-search-input ew-admin-input-compact" id="em-search" placeholder="Emergenz suchen..." value="${esc(this.searchQuery)}" />
          </div>
          <select class="ew-admin-select ew-admin-select-compact" id="em-filter-cat">
            <option value="all" ${this.filterCat === 'all' ? 'selected' : ''}>Alle Kategorien</option>
            ${EMERGENCE_CATEGORIES.map((c) => `<option value="${c.id}" ${this.filterCat === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
          </select>
          <span class="ew-admin-count-pill ew-admin-count-pill-compact">${all.filter((x) => x.enabled !== false).length} / ${all.length} aktiv</span>
        </div>
      </div>

      <div class="npc-editor-2col-grid">
        <div class="ew-admin-card npc-list-card">
          <div class="ew-admin-card-header"><div class="card-title">Emergenz-Katalog (${filtered.length})</div></div>
          <div class="npc-list-scroll">
            ${filtered.map((item) => {
              const cat = EMERGENCE_CATEGORIES.find((c) => c.id === item.category) || EMERGENCE_CATEGORIES[0];
              const active = item.id === this.selectedId;
              return `
                <div class="npc-cat-item ${active ? 'active' : ''}" data-em-id="${esc(item.id)}" style="${item.enabled === false ? 'opacity:0.5;' : ''}">
                  <div class="npc-item-meta" style="width:100%;">
                    <div class="npc-item-name-row">
                      <b class="npc-item-name">${esc(item.name)}</b>
                      <small style="color:${cat.color};font-weight:700;">${item.waves?.length || 1}W</small>
                    </div>
                    <div class="npc-item-title">${esc(cat.label)} · Ab Lv ${item.minLevel || 1} · Gewicht ${item.weight || 10}</div>
                    <div class="npc-item-tags-row">
                      <span class="npc-tag-job">${item.enabled === false ? 'Deaktiviert' : 'Aktiv'}</span>
                      <span class="npc-tag-quest">Schutz ${item.minBuildClearance || 30} m</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="ew-admin-card npc-inspector-card">
          ${this._buildInspectorHTML()}
        </div>
      </div>
    `;

    this.container.appendChild(root);
    this._bindEvents(root);
  }

  _buildInspectorHTML() {
    const d = this.draft;
    if (!d) return `<div style="padding:36px;text-align:center;color:var(--ew-text-muted);">Keine Emergenz ausgewählt.</div>`;
    const cat = EMERGENCE_CATEGORIES.find((c) => c.id === d.category) || EMERGENCE_CATEGORIES[0];

    return `
      <div class="ew-admin-card-header npc-detail-header">
        <div>
          <div class="card-title" style="font-size:15px;color:${cat.color};">${esc(d.name)} <code style="font-size:11px;opacity:.75;">(${esc(d.id)})</code></div>
          <div style="font-size:12px;color:var(--ew-text-secondary);">${esc(cat.label)} · Gebiet: ${esc(d.areaId || 'greyfields')} · Schutzabstand: ${d.minBuildClearance || 30} m</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button class="ew-admin-btn ew-admin-btn-secondary small" id="btn-em-trigger" title="Sofort im Spiel auslösen">▶ Live testen</button>
          <button class="ew-admin-btn ew-admin-btn-secondary small" id="btn-em-dup">Duplizieren</button>
          <button class="ew-admin-btn ew-admin-btn-secondary small" id="btn-em-del" style="color:#f87171;">Löschen</button>
          <button class="ew-admin-btn ew-admin-btn-primary" id="btn-em-save">Speichern</button>
        </div>
      </div>

      <div class="quest-section-tabs-compact npc-tabs-row">
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'general' ? 'active' : ''}" data-em-tab="general">1. Stammdaten & Regeln</button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'waves' ? 'active' : ''}" data-em-tab="waves">2. Wellen & Gegner (${(d.waves || []).length})</button>
        <button class="backup-pill tab-pill-compact ${this.activeTab === 'rewards' ? 'active' : ''}" data-em-tab="rewards">3. Belohnungen</button>
      </div>

      <div class="npc-inspector-body-scroll">
        ${this.activeTab === 'general' ? `
          <div class="config-grid">
            <div class="config-field">
              <div class="config-field-label"><span>Name der Emergenz</span></div>
              <input type="text" class="ew-admin-input" id="emf-name" value="${esc(d.name)}" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Kategorie</span></div>
              <select class="ew-admin-select" id="emf-cat">
                ${EMERGENCE_CATEGORIES.map((c) => `<option value="${c.id}" ${d.category === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
              </select>
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Status</span></div>
              <label style="display:inline-flex;align-items:center;gap:8px;margin-top:6px;cursor:pointer;">
                <input type="checkbox" id="emf-enabled" ${d.enabled !== false ? 'checked' : ''} /> In zufälliger Rotation aktiv
              </label>
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Auslöse-Gewicht (1–100)</span></div>
              <input type="number" class="ew-admin-input" id="emf-weight" value="${d.weight || 15}" min="1" max="100" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Mindest-Heldenstufe</span></div>
              <input type="number" class="ew-admin-input" id="emf-minlv" value="${d.minLevel || 1}" min="1" max="50" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Max. Dauer (Sekunden)</span></div>
              <input type="number" class="ew-admin-input" id="emf-dur" value="${d.duration || 240}" min="60" max="900" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Abklingzeit (Sekunden)</span></div>
              <input type="number" class="ew-admin-input" id="emf-cd" value="${d.cooldown || 180}" min="30" max="1800" />
            </div>
            <div class="config-field">
              <div class="config-field-label"><span>Mindestabstand zu Spieler-Gebäuden (m)</span></div>
              <input type="number" class="ew-admin-input" id="emf-clear" value="${d.minBuildClearance || 30}" min="12" max="120" />
            </div>
          </div>
          <div class="config-field" style="margin-top:10px;">
            <div class="config-field-label"><span>Orts-Hinweis (z.B. „Unbebaute Weiten der Wendelauen“)</span></div>
            <input type="text" class="ew-admin-input" id="emf-loc" value="${esc(d.locationHint || '')}" />
          </div>
          <div class="config-field" style="margin-top:10px;">
            <div class="config-field-label"><span>Start-Meldung (transparenter Herold-Hinweis)</span></div>
            <input type="text" class="ew-admin-input" id="emf-alert" value="${esc(d.startAlert || '')}" />
          </div>
          <div class="config-field" style="margin-top:10px;">
            <div class="config-field-label"><span>Beschreibung / Lore</span></div>
            <textarea class="ew-admin-textarea" id="emf-desc" rows="3">${esc(d.desc || '')}</textarea>
          </div>
        ` : ''}

        ${this.activeTab === 'waves' ? `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span style="font-size:12.5px;color:#cbb898;">Definiere 1 bis 5 Wellen und deren Gegner-Gruppen.</span>
            <button class="ew-admin-btn ew-admin-btn-primary small" id="btn-em-add-wave">+ Welle hinzufügen</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${(d.waves || []).map((w, wi) => `
              <div class="em-wave-card" data-wave-idx="${wi}" style="padding:10px 12px;background:rgba(12,16,22,0.75);border:1px solid rgba(212,166,92,0.28);border-radius:7px;">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                  <b style="color:#ffd87a;min-width:66px;">Welle ${wi + 1}</b>
                  <input type="text" class="ew-admin-input emw-kicker" value="${esc(w.kicker || '')}" placeholder="Kicker (z.B. Welle 1 · Vorhut)" style="flex:1;" />
                  <input type="text" class="ew-admin-input emw-title" value="${esc(w.title || '')}" placeholder="Titel der Welle" style="flex:1.4;" />
                  <button class="ew-admin-btn ew-admin-btn-secondary small btn-em-add-enemy" data-wave-idx="${wi}">+ Gegner</button>
                  ${(d.waves.length > 1) ? `<button class="btn-em-del-wave" data-wave-idx="${wi}" style="color:#f87171;">✕</button>` : ''}
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  ${(w.enemies || []).map((en, ei) => `
                    <div class="em-enemy-row" data-enemy-idx="${ei}" style="display:flex;align-items:center;gap:6px;">
                      <select class="ew-admin-select eme-type" style="flex:1.2;">
                        ${EMERGENCE_ENEMY_TYPES.map((t) => `<option value="${t.id}" ${en.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
                      </select>
                      <select class="ew-admin-select eme-rank" style="flex:1;">
                        ${RANKS.map((r) => `<option value="${r.id}" ${en.rank === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
                      </select>
                      <input type="text" class="ew-admin-input eme-name" value="${esc(en.name || '')}" placeholder="Anzeigename" style="flex:1.4;" />
                      <input type="number" class="ew-admin-input eme-count" value="${en.count || 1}" min="1" max="15" style="width:60px;" title="Anzahl" />
                      <button class="btn-em-del-enemy" data-wave-idx="${wi}" data-enemy-idx="${ei}">✕</button>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${this.activeTab === 'rewards' ? `
          <div class="config-grid">
            ${[
              ['xp', 'Erfahrung (XP)'],
              ['gold', 'Gold'],
              ['wood', 'Holz'],
              ['stone', 'Stein'],
              ['iron', 'Eisen'],
              ['essence', 'Essenz'],
            ].map(([k, lbl]) => `
              <div class="config-field">
                <div class="config-field-label"><span>${lbl}</span></div>
                <input type="number" class="ew-admin-input" id="emr-${k}" value="${d.reward?.[k] ?? 0}" min="0" max="50000" />
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  _gatherDraft(root) {
    const d = this.draft;
    if (!d) return;
    if (this.activeTab === 'general') {
      d.name = root.querySelector('#emf-name')?.value || d.name;
      d.category = root.querySelector('#emf-cat')?.value || d.category;
      d.enabled = !!root.querySelector('#emf-enabled')?.checked;
      d.weight = parseInt(root.querySelector('#emf-weight')?.value, 10) || 15;
      d.minLevel = parseInt(root.querySelector('#emf-minlv')?.value, 10) || 1;
      d.duration = parseInt(root.querySelector('#emf-dur')?.value, 10) || 240;
      d.cooldown = parseInt(root.querySelector('#emf-cd')?.value, 10) || 180;
      d.minBuildClearance = parseInt(root.querySelector('#emf-clear')?.value, 10) || 30;
      d.locationHint = root.querySelector('#emf-loc')?.value || '';
      d.startAlert = root.querySelector('#emf-alert')?.value || '';
      d.desc = root.querySelector('#emf-desc')?.value || '';
    } else if (this.activeTab === 'waves') {
      root.querySelectorAll('.em-wave-card').forEach((card, wi) => {
        if (!d.waves[wi]) return;
        d.waves[wi].kicker = card.querySelector('.emw-kicker')?.value || '';
        d.waves[wi].title = card.querySelector('.emw-title')?.value || '';
        const enemies = [];
        card.querySelectorAll('.em-enemy-row').forEach((row) => {
          enemies.push({
            type: row.querySelector('.eme-type')?.value || 'ghoul',
            rank: row.querySelector('.eme-rank')?.value || 'normal',
            name: row.querySelector('.eme-name')?.value || 'Angreifer',
            count: Math.max(1, parseInt(row.querySelector('.eme-count')?.value, 10) || 1),
          });
        });
        d.waves[wi].enemies = enemies;
      });
    } else if (this.activeTab === 'rewards') {
      d.reward = d.reward || {};
      for (const k of ['xp', 'gold', 'wood', 'stone', 'iron', 'essence']) {
        d.reward[k] = Math.max(0, parseInt(root.querySelector(`#emr-${k}`)?.value, 10) || 0);
      }
    }
  }

  _bindEvents(root) {
    root.querySelector('#em-search')?.addEventListener('input', (e) => { this.searchQuery = e.target.value; this.render(); });
    root.querySelector('#em-filter-cat')?.addEventListener('change', (e) => { this.filterCat = e.target.value; this.render(); });

    root.querySelector('#btn-em-cfg-save')?.addEventListener('click', () => {
      emergenceCatalogue.saveConfig({
        enabled: !!root.querySelector('#em-cfg-enabled')?.checked,
        checkIntervalSec: Math.max(20, parseInt(root.querySelector('#em-cfg-interval')?.value, 10) || 80),
        triggerChance: Math.max(0.05, Math.min(1, (parseInt(root.querySelector('#em-cfg-chance')?.value, 10) || 50) / 100)),
        defaultBuildClearance: Math.max(12, parseInt(root.querySelector('#em-cfg-clear')?.value, 10) || 30),
      });
      G.ui?.toast?.('✓ Director-Einstellungen gespeichert!', 2.5);
    });

    root.querySelectorAll('[data-em-id]').forEach((el) => {
      el.addEventListener('click', () => this.selectItem(el.getAttribute('data-em-id')));
    });

    root.querySelectorAll('[data-em-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraft(root);
        this.activeTab = btn.getAttribute('data-em-tab') || 'general';
        this.render();
      });
    });

    root.querySelector('#btn-em-save')?.addEventListener('click', () => {
      this._gatherDraft(root);
      const res = emergenceCatalogue.save(this.draft);
      if (res.success) {
        G.ui?.toast?.(`✓ Emergenz „${this.draft.name}“ gespeichert!`, 2.8);
        this.render();
      }
    });

    root.querySelector('#btn-em-new')?.addEventListener('click', () => {
      const name = prompt('Name der neuen Emergenz:', 'Schatten-Überfall');
      if (!name) return;
      const id = 'em_' + name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 18) + '_' + Math.floor(Math.random() * 900 + 100);
      emergenceCatalogue.save({ id, name: name.trim(), category: 'invasion', areaId: 'greyfields' });
      this.selectItem(id);
    });

    root.querySelector('#btn-em-dup')?.addEventListener('click', () => {
      if (!this.draft) return;
      this._gatherDraft(root);
      const copy = JSON.parse(JSON.stringify(this.draft));
      copy.id = `${copy.id}_copy_${Math.floor(Math.random() * 900 + 100)}`;
      copy.name = `${copy.name} (Kopie)`;
      emergenceCatalogue.save(copy);
      this.selectItem(copy.id);
    });

    root.querySelector('#btn-em-del')?.addEventListener('click', () => {
      if (!this.draft) return;
      if (!confirm(`Emergenz „${this.draft.name}“ wirklich löschen?`)) return;
      emergenceCatalogue.remove(this.draft.id);
      const all = emergenceCatalogue.getAll();
      this.selectItem(all[0]?.id || null);
    });

    root.querySelector('#btn-em-reset')?.addEventListener('click', () => {
      if (!confirm('Alle Emergenzen auf die 10 Standard-Szenarien zurücksetzen?')) return;
      emergenceCatalogue.resetDefaults();
      this.selectItem(emergenceCatalogue.getAll()[0]?.id || null);
      G.ui?.toast?.('Standard-Emergenzen wiederhergestellt.', 2.8);
    });

    root.querySelector('#btn-em-export')?.addEventListener('click', () => {
      const payload = { config: emergenceCatalogue.getConfig(), emergences: emergenceCatalogue.getAll() };
      const a = document.createElement('a');
      a.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2));
      a.download = `emberwild_emergences_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    root.querySelector('#btn-em-trigger')?.addEventListener('click', () => {
      if (!this.draft) return;
      this._gatherDraft(root);
      emergenceCatalogue.save(this.draft);
      if (G.director?.triggerCrisis) {
        G.director.triggerCrisis(this.draft.id, { force: true });
        G.admin?.toggle?.(false);
      } else {
        G.ui?.toast?.('Starte das Spiel, um Emergenzen live auszulösen.');
      }
    });

    root.querySelector('#btn-em-add-wave')?.addEventListener('click', () => {
      this._gatherDraft(root);
      this.draft.waves = this.draft.waves || [];
      const n = this.draft.waves.length + 1;
      this.draft.waves.push({ kicker: `Welle ${n}`, title: `Verstärkung ${n}`, enemies: [{ type: 'ghoul', rank: 'normal', name: 'Glut-Plünderer', count: 3 }] });
      this.render();
    });

    root.querySelectorAll('.btn-em-del-wave').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraft(root);
        const wi = parseInt(btn.getAttribute('data-wave-idx'), 10);
        this.draft.waves.splice(wi, 1);
        this.render();
      });
    });

    root.querySelectorAll('.btn-em-add-enemy').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraft(root);
        const wi = parseInt(btn.getAttribute('data-wave-idx'), 10);
        this.draft.waves[wi].enemies.push({ type: 'archer', rank: 'normal', name: 'Glut-Schütze', count: 2 });
        this.render();
      });
    });

    root.querySelectorAll('.btn-em-del-enemy').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._gatherDraft(root);
        const wi = parseInt(btn.getAttribute('data-wave-idx'), 10);
        const ei = parseInt(btn.getAttribute('data-enemy-idx'), 10);
        this.draft.waves[wi].enemies.splice(ei, 1);
        this.render();
      });
    });
  }
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
