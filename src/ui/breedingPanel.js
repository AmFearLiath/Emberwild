// Bestiarium, Gen-Forschung & Zucht-Station (Taste U / Z).
// Hochprofessionelles 3-Spalten-Layout im Emberwild Obsidian-/Gold-Filigran-Stil mit:
//   - 5 Tabs: Übersicht · Forschung · Zucht & Experimente · Pflege & Management · Sammlungen
//   - Logische Trennung von Reit- & Begleittieren + Suche
//   - Probenentnahme, Analyse, Spezies-Forschungsstufen, Pflege, Bindung & Freilassen/Entfernen
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS } from '../entities/animals/defs.js';
import { MUTATION_DEFS } from '../entities/animals/genetics.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';

function getSpeciesIcon(speciesId) {
  if (!speciesId) return '🐾';
  const s = speciesId.toLowerCase();
  if (s.includes('horse')) return '🐎';
  if (s.includes('stag') || s.includes('deer')) return '🦌';
  if (s.includes('wolf')) return '🐺';
  if (s.includes('boar') || s.includes('pig')) return '🐖';
  if (s.includes('sheep')) return '🐑';
  if (s.includes('llama') || s.includes('alpaca')) return '🦙';
  if (s.includes('bear')) return '🐻';
  if (s.includes('fox')) return '🦊';
  if (s.includes('cow') || s.includes('bull')) return '🐄';
  if (s.includes('dog') || s.includes('husky') || s.includes('shiba') || s.includes('pug')) return '🐕';
  return '🐾';
}

const INSIGHT_POOL = [
  'Verhaltensmuster & Herdendynamik',
  'Nahrungspräferenzen & Stoffwechsel',
  'Resonanz- & Glut-Verträglichkeit',
  'Mutations-Affinität & Erbgang',
  'Höchste Bindungs-Synergie',
];

const RESEARCH_XP_STEPS = [100, 250, 450, 750, 1200];

export class BreedingPanel {
  constructor() {
    this.root = null;
    this.isOpen = false;
    this.activeTab = 'overview'; // 'overview' | 'research' | 'breed' | 'manage' | 'collection'
    this.activeFilter = 'all';   // 'all' | 'mounts' | 'pets'
    this.searchQuery = '';
    this.selectedId = null;
    this.selectedAId = null;
    this.selectedBId = null;
    this.newbornResult = null;
    this.useGlutCatalyst = false;
    this._confirmReleaseId = null;
  }

  init() {
    injectPanelCSS();
    setArtVars();
    loadCSS('breeding-panel', './src/ui/styles/breedingPanel.css?v=200');
    this._buildDOM();
    G.ui?.register?.('breeding', {
      el: this.el,
      modal: true,
      pauses: false,
      escClose: true,
      onOpen: () => this.open(),
      onClose: () => this.close(),
    });

    window.addEventListener('keydown', (e) => {
      const isZ = e.key === 'z' || e.key === 'Z' || e.code === 'KeyZ';
      const isU = e.key === 'u' || e.key === 'U' || e.code === 'KeyU';
      if ((isZ || isU) && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (G.state !== 'playing') return;
        e.preventDefault();
        e.stopPropagation();
        this.toggle();
      }
      if (e.key === 'Escape' && this.isOpen) this.close();
    });

    G.events?.on('stables:updated', () => {
      if (this.isOpen) this._render();
    });
  }

  _bestiaryState() {
    const c = G.character;
    if (!c) return { samples: 0, species: {}, care: {} };
    if (!c.bestiary || typeof c.bestiary !== 'object') c.bestiary = { samples: 2, species: {}, care: {} };
    if (!c.bestiary.species) c.bestiary.species = {};
    if (!c.bestiary.care) c.bestiary.care = {};
    if (typeof c.bestiary.samples !== 'number') c.bestiary.samples = 2;
    return c.bestiary;
  }

  _speciesResearch(speciesId) {
    const st = this._bestiaryState();
    if (!st.species[speciesId]) st.species[speciesId] = { xp: 0, level: 1, insights: [] };
    return st.species[speciesId];
  }

  _creatureCare(creatureId) {
    const st = this._bestiaryState();
    if (!st.care[creatureId]) st.care[creatureId] = { health: 100, hunger: 92, grooming: 88, bond: 1, lastSample: 0 };
    return st.care[creatureId];
  }

  _buildDOM() {
    this.overlay = el('div', { id: 'breeding-panel-overlay', class: 'hidden interactive' });
    this.overlay.style.display = 'none';
    this.el = this.overlay;
    G.breeding = this;
    if (window.EMBERWILD) window.EMBERWILD.breeding = this;

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.modalBox = el('div', { class: 'ew-bestiary-modal interactive' });

    // Top Header Bar (matching reference: Brand Left | 5 Pill Tabs Center | Close Right)
    this.tabBtns = new Map();
    const tabDefs = [
      { id: 'overview', icon: '🐾', label: 'Übersicht' },
      { id: 'research', icon: '⚗', label: 'Forschung' },
      { id: 'breed', icon: '🧬', label: 'Zucht & Experimente' },
      { id: 'manage', icon: '🏠', label: 'Management' },
      { id: 'collection', icon: '📖', label: 'Sammlungen' },
    ];
    const tabBar = el('div', { class: 'bs-tabs' });
    for (const t of tabDefs) {
      const btn = el('button', {
        type: 'button',
        class: `bs-tab${this.activeTab === t.id ? ' on' : ''}`,
        onclick: () => {
          this.activeTab = t.id;
          this._confirmReleaseId = null;
          for (const [k, b] of this.tabBtns) b.classList.toggle('on', k === t.id);
          this._render();
        },
      }, el('span', { class: 'bs-tab-ico', text: t.icon }), el('span', { text: t.label }));
      this.tabBtns.set(t.id, btn);
      tabBar.appendChild(btn);
    }

    this.capPill = el('div', { class: 'bs-cap-pill', text: '0 / 16' });
    const header = el('div', { class: 'bs-head' },
      el('div', { class: 'bs-brand' },
        el('div', { class: 'bs-emblem', text: '🐾' }),
        el('div', { class: 'bs-brand-tx' },
          el('h2', { text: 'BESTIARIUM' }),
          el('span', { text: 'Forschung · Management · Experimente' }),
        ),
      ),
      tabBar,
      el('div', { class: 'bs-head-right' },
        this.capPill,
        el('button', { class: 'bs-close', title: 'Schließen [Esc]', text: '×', onclick: () => this.close() }),
      ),
    );

    this.content = el('div', { class: 'bs-body' });
    this.modalBox.append(header, this.content);
    this.overlay.appendChild(this.modalBox);
    document.body.appendChild(this.overlay);
  }

  open() {
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.overlay.style.display = 'flex';
    this.newbornResult = null;
    this._confirmReleaseId = null;
    this._render();
  }

  close() {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.overlay.style.display = 'none';
    this._confirmReleaseId = null;
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  _allStabled() {
    return G.animals?.getStabledAnimals?.() || [];
  }

  _isMount(a) {
    return Boolean(ANIMAL_SPECIES[a?.speciesId]?.rideable);
  }

  _releaseCreature(id) {
    const list = this._allStabled();
    const idx = list.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const removed = list.splice(idx, 1)[0];
    if (G.animals?.getDesignatedMountId?.() === id) G.animals?.setDesignatedMount?.(null);
    if (G.animals?.getDesignatedPetId?.() === id) G.animals?.setDesignatedPet?.(null);
    if (this.selectedId === id) this.selectedId = list[0]?.id || null;
    if (this.selectedAId === id) this.selectedAId = null;
    if (this.selectedBId === id) this.selectedBId = null;
    this._confirmReleaseId = null;
    G.save?.write?.('character');
    G.events?.emit?.('stables:updated');
    G.ui?.toast?.(`${removed.name || ANIMAL_SPECIES[removed.speciesId]?.name || 'Kreatur'} wurde in die Wildnis entlassen.`, 3);
    this._render();
  }

  _takeSample(creature) {
    const st = this._bestiaryState();
    const care = this._creatureCare(creature.id);
    const now = Date.now();
    if (now - (care.lastSample || 0) < 15000) {
      G.ui?.toast?.('Bitte lass dem Tier einen kurzen Moment Ruhe vor der nächsten Probe.');
      return;
    }
    care.lastSample = now;
    care.grooming = Math.max(20, care.grooming - 6);
    st.samples = (st.samples || 0) + 1;
    G.save?.write?.('character');
    G.audio?.play?.('item_pickup');
    G.ui?.toast?.(`Gen-Probe entnommen! Verfügbare Proben: ${st.samples}`);
    this._render();
  }

  _analyzeSample(creature) {
    const st = this._bestiaryState();
    if ((st.samples || 0) <= 0) {
      G.ui?.toast?.('Keine Proben verfügbar – entnimm zuerst eine Probe von einer Kreatur.');
      return;
    }
    const res = this._speciesResearch(creature.speciesId);
    if (res.level >= 5) return;
    st.samples -= 1;
    res.xp += 120;
    const need = RESEARCH_XP_STEPS[Math.min(res.level - 1, RESEARCH_XP_STEPS.length - 1)];
    if (res.xp >= need && res.level < 5) {
      res.xp -= need;
      res.level += 1;
      const ins = INSIGHT_POOL[res.level - 2];
      if (ins && !res.insights.includes(ins)) res.insights.push(ins);
      G.ui?.toast?.(`Forschungsstufe ${res.level} erreicht! Neue Erkenntnis: ${ins || 'Vertieftes Wissen'}`, 4);
    } else {
      G.ui?.toast?.(`Probe analysiert (+120 Forschungs-EP für ${ANIMAL_SPECIES[creature.speciesId]?.name || creature.speciesId}).`);
    }
    G.audio?.play?.('world_shrine_cleansed');
    G.save?.write?.('character');
    this._render();
  }

  _careAction(creature, kind) {
    const care = this._creatureCare(creature.id);
    if (kind === 'feed') {
      care.hunger = 100;
      care.health = Math.min(100, care.health + 15);
      care.bond = Math.min(5, +(care.bond + 0.25).toFixed(2));
      G.ui?.toast?.(`${creature.name || 'Kreatur'} wurde gefüttert (Sättigung 100 %).`);
    } else if (kind === 'groom') {
      care.grooming = 100;
      care.bond = Math.min(5, +(care.bond + 0.35).toFixed(2));
      G.ui?.toast?.(`${creature.name || 'Kreatur'} wurde gepflegt (Bindung gestärkt!).`);
    }
    G.save?.write?.('character');
    this._render();
  }

  _render() {
    const list = this._allStabled();
    const maxCap = 16;
    this.capPill.textContent = `Bestand: ${list.length} / ${maxCap}`;

    if (!this.selectedId || !list.some((c) => c.id === this.selectedId)) {
      this.selectedId = list[0]?.id || null;
    }
    this.content.innerHTML = '';

    if (this.activeTab === 'overview') this._renderOverview(list);
    else if (this.activeTab === 'research') this._renderResearch(list);
    else if (this.activeTab === 'breed') this._renderBreed(list);
    else if (this.activeTab === 'manage') this._renderManage(list);
    else if (this.activeTab === 'collection') this._renderCollection(list);
  }

  // ── TAB 1: ÜBERSICHT (3-SPALTEN MASTER-LAYOUT) ────────────────────────────
  _renderOverview(list) {
    const grid = el('div', { class: 'bs-overview-grid' });

    // LEFT: Entdeckte Kreaturen mit Suche & Reittier/Begleiter-Filter
    const left = el('div', { class: 'bs-card bs-sidebar' });
    left.appendChild(el('div', { class: 'bs-card-title' },
      el('span', { text: `BESTAND (${list.length})` }),
    ));
    const search = el('input', {
      class: 'bs-input', type: 'text', value: this.searchQuery, placeholder: 'Suche nach Kreaturen …',
      oninput: (e) => { this.searchQuery = e.target.value; this._render(); },
    });
    const filterRow = el('div', { class: 'bs-filter-row' },
      ['all', 'mounts', 'pets'].map((f) => el('button', {
        type: 'button',
        class: `bs-pill${this.activeFilter === f ? ' on' : ''}`,
        text: f === 'all' ? 'Alle' : f === 'mounts' ? 'Reittiere' : 'Begleiter',
        onclick: () => { this.activeFilter = f; this._render(); },
      })),
    );
    left.append(search, filterRow);

    const q = this.searchQuery.trim().toLowerCase();
    const filtered = list.filter((c) => {
      if (this.activeFilter === 'mounts' && !this._isMount(c)) return false;
      if (this.activeFilter === 'pets' && this._isMount(c)) return false;
      if (!q) return true;
      const sp = ANIMAL_SPECIES[c.speciesId]?.name || c.speciesId || '';
      return `${c.name || ''} ${sp} ${c.rarity || ''}`.toLowerCase().includes(q);
    });

    const roster = el('div', { class: 'bs-roster' });
    const desMount = G.animals?.getDesignatedMountId?.();
    const desPet = G.animals?.getDesignatedPetId?.();

    if (!filtered.length) {
      roster.appendChild(el('div', { class: 'bs-empty', text: 'Keine passenden Kreaturen im Bestand. Zähme Tiere in der Welt oder nutze F2 zum Testen.' }));
    } else {
      for (const c of filtered) {
        const sp = ANIMAL_SPECIES[c.speciesId] || { name: c.speciesId };
        const rar = ANIMAL_RARITIES[c.rarity] || ANIMAL_RARITIES.common;
        const isMount = this._isMount(c);
        const roleTag = c.id === desMount ? '★ Reittier' : c.id === desPet ? '★ Begleiter' : (isMount ? 'Reittier' : 'Begleiter');
        roster.appendChild(el('button', {
          type: 'button',
          class: `bs-roster-item${c.id === this.selectedId ? ' sel' : ''}`,
          onclick: () => { this.selectedId = c.id; this._confirmReleaseId = null; this._render(); },
        },
          el('div', { class: 'bs-roster-ico', text: getSpeciesIcon(c.speciesId) }),
          el('div', { class: 'bs-roster-meta' },
            el('b', { text: c.name || sp.name }),
            el('span', { style: `color:${rar.color}`, text: `${rar.name} · ${roleTag}` }),
          ),
          el('span', { class: 'bs-tier-tag', text: `T${c.tier || 1}` }),
        ));
      }
    }
    left.appendChild(roster);
    grid.appendChild(left);

    const cur = list.find((c) => c.id === this.selectedId) || filtered[0] || null;
    if (!cur) {
      grid.appendChild(el('div', { class: 'bs-card bs-empty-stage', text: 'Wähle links eine Kreatur aus oder zähme dein erstes Tier in den Wendelauen.' }));
      this.content.appendChild(grid);
      return;
    }

    const sp = ANIMAL_SPECIES[cur.speciesId] || { name: cur.speciesId, speed: 6, hp: 100 };
    const rar = ANIMAL_RARITIES[cur.rarity] || ANIMAL_RARITIES.common;
    const tierDef = ANIMAL_TIERS[cur.tier || 1] || ANIMAL_TIERS[1];
    const isMount = this._isMount(cur);
    const care = this._creatureCare(cur.id);
    const res = this._speciesResearch(cur.speciesId);
    const st = this._bestiaryState();
    const muts = cur.genetics?.mutations || cur.mutations || [];

    // CENTER: Creature Showcase + Bottom 3 Cards
    const center = el('div', { class: 'bs-center' });
    const heroCard = el('div', { class: 'bs-card bs-hero-card' },
      el('div', { class: 'bs-hero-top' },
        el('div', { class: 'bs-hero-portrait' },
          el('div', { class: 'bs-portrait-ring', text: getSpeciesIcon(cur.speciesId) }),
          el('div', { class: 'bs-mut-badges' },
            muts.length
              ? muts.map((m) => el('span', { class: 'bs-mut-chip', text: MUTATION_DEFS[m]?.name || m }))
              : el('span', { class: 'bs-mut-chip muted', text: 'Reine Blutlinie' }),
          ),
        ),
        el('div', { class: 'bs-hero-info' },
          el('div', { class: 'bs-hero-hdr' },
            el('h3', { text: cur.name || sp.name }),
            el('div', { class: 'bs-badges' },
              el('span', { class: 'bs-badge', style: `border-color:${rar.color};color:${rar.color}`, text: rar.name }),
              el('span', { class: 'bs-badge', text: tierDef.name || `Tier ${cur.tier || 1}` }),
              el('span', { class: 'bs-badge', text: isMount ? 'Reittier' : 'Begleittier' }),
              el('span', { class: 'bs-badge', text: `Gen ${cur.genetics?.generation || 1}` }),
            ),
          ),
          el('p', { class: 'bs-lore', text: sp.desc || `Ein gezähmtes Exemplar der Art ${sp.name}, aufgewachsen unter dem Einfluss des Geflechts.` }),
          el('div', { class: 'bs-attr-title', text: 'ATTRIBUTE & ZUSTAND' }),
          this._statBar('Gesundheit', `${care.health} %`, care.health, '#d9534f'),
          this._statBar('Geschwindigkeit', `${Math.round((sp.speed || 6) * 14)} %`, Math.min(100, (sp.speed || 6) * 10), '#5bc0de'),
          this._statBar('Sättigung & Pflege', `${Math.round((care.hunger + care.grooming) / 2)} %`, Math.round((care.hunger + care.grooming) / 2), '#68c97a'),
          this._statBar('Bindung', `Stufe ${Math.floor(care.bond)} / 5`, (care.bond / 5) * 100, '#e5a44d'),
        ),
      ),
    );

    const isConfirming = this._confirmReleaseId === cur.id;
    const subRow = el('div', { class: 'bs-sub-grid' },
      el('div', { class: 'bs-card bs-sub-card' },
        el('div', { class: 'bs-card-title', text: 'ART & KLASSIFIZIERUNG' }),
        el('div', { class: 'bs-kv' }, el('span', { text: 'Spezies' }), el('b', { text: sp.name })),
        el('div', { class: 'bs-kv' }, el('span', { text: 'Kategorie' }), el('b', { text: isMount ? 'Reittier' : 'Begleittier' })),
        el('div', { class: 'bs-kv' }, el('span', { text: 'Mutationen' }), el('b', { text: `${muts.length}` })),
      ),
      el('div', { class: 'bs-card bs-sub-card' },
        el('div', { class: 'bs-card-title', text: 'PFLEGE & MANAGEMENT' }),
        el('div', { class: 'bs-btn-grid' },
          el('button', { class: 'bs-btn', text: 'Füttern', onclick: () => this._careAction(cur, 'feed') }),
          el('button', { class: 'bs-btn', text: 'Pflegen', onclick: () => this._careAction(cur, 'groom') }),
          el('button', {
            class: 'bs-btn main',
            text: isMount ? 'Als Reittier' : 'Als Begleiter',
            onclick: () => {
              if (isMount) G.animals?.setDesignatedMount?.(cur.id);
              else G.animals?.setDesignatedPet?.(cur.id);
              G.ui?.toast?.(`${cur.name || sp.name} als aktives ${isMount ? 'Reittier' : 'Begleittier'} festgelegt.`);
              this._render();
            },
          }),
          el('button', {
            class: `bs-btn ${isConfirming ? 'danger-solid' : 'danger'}`,
            text: isConfirming ? 'Wirklich freilassen?' : 'Freilassen',
            onclick: () => {
              if (!isConfirming) { this._confirmReleaseId = cur.id; this._render(); }
              else this._releaseCreature(cur.id);
            },
          }),
        ),
      ),
      el('div', { class: 'bs-card bs-sub-card' },
        el('div', { class: 'bs-card-title', text: 'ZUCHT & EXPERIMENTE' }),
        el('div', { class: 'bs-small-note', text: 'Wähle diese Kreatur für die Gen-Kreuzung im Zucht-Altar.' }),
        el('div', { class: 'bs-btn-grid' },
          el('button', { class: 'bs-btn', text: 'Elternteil A', onclick: () => { this.selectedAId = cur.id; this.activeTab = 'breed'; this._syncTabClasses(); this._render(); } }),
          el('button', { class: 'bs-btn', text: 'Elternteil B', onclick: () => { this.selectedBId = cur.id; this.activeTab = 'breed'; this._syncTabClasses(); this._render(); } }),
        ),
      ),
    );
    center.append(heroCard, subRow);
    grid.appendChild(center);

    // RIGHT: Forschungsstand & Proben/Analyse
    const needXp = RESEARCH_XP_STEPS[Math.min(res.level - 1, RESEARCH_XP_STEPS.length - 1)];
    const pct = res.level >= 5 ? 100 : Math.min(100, Math.round((res.xp / needXp) * 100));
    const right = el('div', { class: 'bs-right' },
      el('div', { class: 'bs-card' },
        el('div', { class: 'bs-card-title', text: 'FORSCHUNGSSTAND' }),
        el('div', { class: 'bs-ring-row' },
          el('div', { class: 'bs-ring', style: `--p:${pct}` }, el('span', { text: `${pct}%` })),
          el('div', { class: 'bs-ring-meta' },
            el('b', { text: `Stufe ${res.level} / 5` }),
            el('span', { text: res.level >= 5 ? 'Meisterhaft erforscht' : `${res.xp} / ${needXp} EP` }),
          ),
        ),
        el('button', {
          class: 'bs-btn main full',
          text: '⚗ Forschung vertiefen (1 Probe)',
          disabled: res.level >= 5,
          onclick: () => this._analyzeSample(cur),
        }),
      ),
      el('div', { class: 'bs-card' },
        el('div', { class: 'bs-card-title', text: 'PROBEN & ANALYSE' }),
        el('div', { class: 'bs-kv' }, el('span', { text: 'Verfügbare Proben' }), el('b', { style: 'color:#ffd882', text: `${st.samples || 0}` })),
        el('div', { class: 'bs-btn-stack' },
          el('button', { class: 'bs-btn full', text: '🧪 Probe von Kreatur entnehmen', onclick: () => this._takeSample(cur) }),
          el('button', { class: 'bs-btn full', text: '🔬 Probe analysieren', onclick: () => this._analyzeSample(cur) }),
        ),
        el('div', { class: 'bs-insights-hdr', text: 'Gewonnene Erkenntnisse:' }),
        el('ul', { class: 'bs-insights' },
          (res.insights.length ? res.insights : ['Noch keine Erkenntnisse – analysiere erste Proben.'])
            .map((t) => el('li', { text: t })),
        ),
      ),
    );
    grid.appendChild(right);
    this.content.appendChild(grid);
  }

  _syncTabClasses() {
    for (const [k, b] of this.tabBtns) b.classList.toggle('on', k === this.activeTab);
  }

  _statBar(label, valText, pct, color) {
    return el('div', { class: 'bs-stat-row' },
      el('div', { class: 'bs-stat-lbl' }, el('span', { text: label }), el('b', { text: valText })),
      el('div', { class: 'bs-bar-track' }, el('div', { class: 'bs-bar-fill', style: `width:${Math.max(4, Math.min(100, pct))}%;background:${color}` })),
    );
  }

  // ── TAB 2: FORSCHUNG & MUTATIONS-KODEX ────────────────────────────────────
  _renderResearch(list) {
    const wrap = el('div', { class: 'bs-two-col' });
    const left = el('div', { class: 'bs-card' }, el('div', { class: 'bs-card-title', text: 'SPEZIES-FORSCHUNGSSTAND' }));
    const seenSpecies = new Set(list.map((c) => c.speciesId));
    for (const [id, sp] of Object.entries(ANIMAL_SPECIES)) {
      const r = this._speciesResearch(id);
      const need = RESEARCH_XP_STEPS[Math.min(r.level - 1, RESEARCH_XP_STEPS.length - 1)];
      const pct = r.level >= 5 ? 100 : Math.min(100, Math.round((r.xp / need) * 100));
      left.appendChild(el('div', { class: `bs-research-row${seenSpecies.has(id) ? '' : ' dim'}` },
        el('span', { class: 'bs-roster-ico', text: getSpeciesIcon(id) }),
        el('div', { style: 'flex:1' },
          el('div', { class: 'bs-stat-lbl' }, el('b', { text: sp.name }), el('span', { text: `Stufe ${r.level}/5 · ${pct}%` })),
          el('div', { class: 'bs-bar-track' }, el('div', { class: 'bs-bar-fill', style: `width:${pct}%;background:#6cb8ff` })),
        ),
      ));
    }

    const right = el('div', { class: 'bs-card' }, el('div', { class: 'bs-card-title', text: 'UR-MUTATIONEN-KODEX' }));
    for (const [mid, m] of Object.entries(MUTATION_DEFS)) {
      const hasAny = list.some((c) => (c.genetics?.mutations || c.mutations || []).includes(mid));
      right.appendChild(el('div', { class: `bs-mut-codex${hasAny ? ' on' : ''}` },
        el('b', { text: `${m.name || mid} (${mid})` }),
        el('span', { text: hasAny ? 'Im Bestand nachgewiesen' : 'Noch nicht gezüchtet' }),
      ));
    }
    wrap.append(left, right);
    this.content.appendChild(wrap);
  }

  // ── TAB 3: ZUCHT & EXPERIMENTE ────────────────────────────────────────────
  _renderBreed(list) {
    const wrap = el('div', { class: 'bs-breed-layout' });
    const a = list.find((c) => c.id === this.selectedAId) || null;
    const b = list.find((c) => c.id === this.selectedBId) || null;

    const makePicker = (label, curId, otherId, onPick) => {
      const sel = el('select', { class: 'bs-select', onchange: (e) => { onPick(e.target.value || null); this._render(); } },
        el('option', { value: '', text: `— ${label} wählen —` }),
        list.filter((c) => c.id !== otherId).map((c) => el('option', {
          value: c.id,
          selected: c.id === curId,
          text: `${c.name || ANIMAL_SPECIES[c.speciesId]?.name} (T${c.tier || 1} · ${c.rarity})`,
        })),
      );
      return el('div', { class: 'bs-card bs-parent-card' },
        el('div', { class: 'bs-card-title', text: label }),
        sel,
      );
    };

    const status = G.animals.breedingStatus(a, b, this.useGlutCatalyst);
    const canBreed = Boolean(a && b && a.id !== b.id && !status.reason);
    const altar = el('div', { class: 'bs-card bs-altar-card' },
      el('div', { class: 'bs-card-title', text: 'GENETIK- & MUTATIONS-ALTAR' }),
      el('div', { text: status.info }),
      el('small', { text: G.i18n?.getLocale?.() === 'en'
        ? 'Both species · 2 Tier III · 3 catalyst · 4 less food · 5 Tier IV with story progress'
        : 'Beide Arten · 2 Rang III · 3 Katalyse · 4 weniger Futter · 5 Rang IV mit Storyfortschritt' }),
      el('label', { class: 'bs-check' },
        el('input', { type: 'checkbox', checked: this.useGlutCatalyst, onchange: (e) => { this.useGlutCatalyst = e.target.checked; this._render(); } }),
        el('span', { text: 'Glut-Katalysator einsetzen (erhöhte Chance auf Ur-Mutationen & höhere Rarität)' }),
      ),
      el('button', {
        class: 'bs-btn main full',
        disabled: !canBreed,
        text: canBreed ? '🧬 Kreuzung & Zucht starten' : status.reason || 'Zwei verschiedene Elterntiere wählen',
        onclick: () => {
          const child = G.animals?.breedStabled?.(a.id, b.id, this.useGlutCatalyst)?.newborn;
          if (child) {
            this.newbornResult = child;
            this.selectedId = child.id;
            G.ui?.toast?.(`Neues Jungtier geboren: ${child.name || ANIMAL_SPECIES[child.speciesId]?.name}!`, 4);
            this._render();
          }
        },
      }),
      this.newbornResult ? el('div', { class: 'bs-newborn-box' },
        el('b', { text: `✨ Neugeboren: ${this.newbornResult.name || ANIMAL_SPECIES[this.newbornResult.speciesId]?.name}` }),
        el('span', { text: `Rarität: ${this.newbornResult.rarity} · Tier ${this.newbornResult.tier || 1}` }),
      ) : null,
    );

    wrap.append(
      el('div', { class: 'bs-two-col' },
        makePicker('Elternteil A', this.selectedAId, this.selectedBId, (v) => { this.selectedAId = v; }),
        makePicker('Elternteil B', this.selectedBId, this.selectedAId, (v) => { this.selectedBId = v; }),
      ),
      altar,
    );
    this.content.appendChild(wrap);
  }

  // ── TAB 4: PFLEGE & MANAGEMENT (GETRENNT: REITTIERE VS. BEGLEITTIERE) ────
  _renderManage(list) {
    const mounts = list.filter((c) => this._isMount(c));
    const pets = list.filter((c) => !this._isMount(c));
    const renderSection = (title, items, isMount) => {
      const card = el('div', { class: 'bs-card' }, el('div', { class: 'bs-card-title', text: `${title} (${items.length})` }));
      if (!items.length) {
        card.appendChild(el('div', { class: 'bs-empty', text: 'Keine Einträge in dieser Kategorie.' }));
        return card;
      }
      for (const c of items) {
        const sp = ANIMAL_SPECIES[c.speciesId]?.name || c.speciesId;
        const isConf = this._confirmReleaseId === c.id;
        card.appendChild(el('div', { class: 'bs-manage-row' },
          el('span', { class: 'bs-roster-ico', text: getSpeciesIcon(c.speciesId) }),
          el('div', { style: 'flex:1' },
            el('b', { text: c.name || sp }),
            el('div', { class: 'bs-small-note', text: `${sp} · Tier ${c.tier || 1} · ${c.rarity}` }),
          ),
          el('div', { class: 'bs-row-acts' },
            el('button', { class: 'bs-btn sm', text: 'Pflegen', onclick: () => this._careAction(c, 'groom') }),
            el('button', { class: 'bs-btn sm main', text: isMount ? 'Reittier' : 'Begleiter', onclick: () => { if (isMount) G.animals?.setDesignatedMount?.(c.id); else G.animals?.setDesignatedPet?.(c.id); this._render(); } }),
            el('button', {
              class: `bs-btn sm ${isConf ? 'danger-solid' : 'danger'}`,
              text: isConf ? 'Bestätigen' : 'Entfernen',
              onclick: () => { if (!isConf) { this._confirmReleaseId = c.id; this._render(); } else this._releaseCreature(c.id); },
            }),
          ),
        ));
      }
      return card;
    };

    this.content.appendChild(el('div', { class: 'bs-two-col' },
      renderSection('🐎 Reittiere', mounts, true),
      renderSection('🐾 Begleittiere', pets, false),
    ));
  }

  // ── TAB 5: SAMMLUNGEN ─────────────────────────────────────────────────────
  _renderCollection(list) {
    const owned = new Set(list.map((c) => c.speciesId));
    const grid = el('div', { class: 'bs-col-grid' });
    for (const [id, sp] of Object.entries(ANIMAL_SPECIES)) {
      const has = owned.has(id);
      grid.appendChild(el('div', { class: `bs-card bs-col-tile${has ? ' on' : ''}` },
        el('div', { class: 'bs-col-ico', text: getSpeciesIcon(id) }),
        el('b', { text: sp.name }),
        el('span', { text: `${sp.rideable ? 'Reittier' : 'Begleittier'} · ${has ? 'Entdeckt' : 'Unentdeckt'}` }),
      ));
    }
    this.content.appendChild(grid);
  }
}
