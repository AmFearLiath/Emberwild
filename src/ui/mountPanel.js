// Hallstein – Stallungen & Satteltaschen (Taste H).
// Komplett neu gestaltetes 3-Spalten-Cockpit im Emberwild Obsidian-/Gold-Filigran-Stil:
//   - Links: Meine Reittiere (sauber getrennt von Begleitern) mit Suche
//   - Mitte: Reittier-Profil, Werte-Balken, Boni + Ausrüstung & Katalog
//   - Rechts: Status & Pflege + korrigiertes 6x4 Satteltaschen-Inventar (ohne Versatz/Duplikate!)
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS } from '../entities/animals/defs.js';
import { MOUNT_SLOTS, getMountEquipmentItem, getMountEquipmentStats, MOUNT_EQUIPMENT_CATALOG } from '../entities/animals/mountEquipment.js';
import { showItemTooltip, hideItemTooltip } from './inventory/tooltipView.js';
import { getItemIcon } from '../items/itemIcons.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';

function mountIcon(speciesId) {
  const s = String(speciesId || '').toLowerCase();
  if (s.includes('horse')) return '🐎';
  if (s.includes('stag') || s.includes('deer')) return '🦌';
  if (s.includes('wolf')) return '🐺';
  if (s.includes('bear')) return '🐻';
  if (s.includes('boar')) return '🐗';
  return '🐎';
}

export class MountPanel {
  constructor() {
    injectPanelCSS();
    setArtVars();
    loadCSS('mount-panel', './src/ui/styles/mountPanel.css?v=200');
    this.animal = null;
    this.selectedMountId = null;
    this.searchQuery = '';
    this.activeTab = 'all'; // 'all' | 'gear' | 'bags'
    this._confirmRelease = false;
    this._build();
  }

  _build() {
    this.modalEl = el('div', { class: 'ew-mount-modal interactive' });

    this.tabBtns = new Map();
    const tabBar = el('div', { class: 'mp-tabs' });
    for (const [id, ico, lbl] of [
      ['all', '🐎', 'Reittiere'],
      ['gear', '🛡', 'Ausrüstung'],
      ['bags', '🎒', 'Satteltaschen'],
    ]) {
      const b = el('button', {
        type: 'button',
        class: `mp-tab${this.activeTab === id ? ' on' : ''}`,
        onclick: () => {
          this.activeTab = id;
          for (const [k, btn] of this.tabBtns) btn.classList.toggle('on', k === id);
          this.render();
        },
      }, el('span', { text: ico }), el('span', { text: lbl }));
      this.tabBtns.set(id, b);
      tabBar.appendChild(b);
    }

    const header = el('div', { class: 'mp-head' },
      el('div', { class: 'mp-brand' },
        el('div', { class: 'mp-emblem', text: '🐎' }),
        el('div', { class: 'mp-brand-tx' },
          el('h2', { text: 'HALLSTEIN – STALLUNGEN' }),
          el('span', { text: 'Reittiere · Ausrüstung · Satteltaschen · Pflege' }),
        ),
      ),
      tabBar,
      el('button', { class: 'mp-close', title: 'Schließen [Esc]', text: '×', onclick: () => this.close() }),
    );

    this.bodyEl = el('div', { class: 'mp-body' });
    this.footEl = el('div', { class: 'mp-foot' });
    this.modalEl.append(header, this.bodyEl, this.footEl);

    this.overlayEl = el('div', { id: 'mount-panel-overlay', class: 'hidden interactive' }, this.modalEl);
    this.overlayEl.addEventListener('click', (e) => { if (e.target === this.overlayEl) this.close(); });
    document.body.appendChild(this.overlayEl);

    window.addEventListener('keydown', (e) => {
      if ((e.key === 'Escape' || e.key === 'Esc') && this.isOpen()) this.close();
    });

    G.events?.on?.('mount:updated', () => { if (this.isOpen()) this.render(); });
    G.events?.on?.('stables:updated', () => { if (this.isOpen()) this.render(); });
  }

  isOpen() { return !this.overlayEl.classList.contains('hidden'); }

  open(animal = null) {
    this.animal = animal || G.animals?.activeMount || null;
    this._confirmRelease = false;
    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_open');
    this.render();
  }

  close() {
    this.overlayEl.classList.add('hidden');
    hideItemTooltip();
    G.audio?.play?.('ui_close');
  }

  toggle(animal = null) {
    if (this.isOpen()) this.close();
    else this.open(animal);
  }

  _mountsList() {
    const all = G.animals?.getStabledAnimals?.() || [];
    return all.filter((c) => Boolean(ANIMAL_SPECIES[c.speciesId]?.rideable));
  }

  _careOf(id) {
    const c = G.character;
    if (!c) return { health: 100, hunger: 95, grooming: 92, bond: 2 };
    if (!c.bestiary) c.bestiary = { samples: 2, species: {}, care: {} };
    if (!c.bestiary.care) c.bestiary.care = {};
    if (!c.bestiary.care[id]) c.bestiary.care[id] = { health: 100, hunger: 95, grooming: 92, bond: 2, lastSample: 0 };
    return c.bestiary.care[id];
  }

  /**
   * Fehlerfreie Zuordnung der bis zu 24 Satteltaschen-Plätze:
   * Jedes Item aus storage erscheint garantiert genau EINMAL ohne Verschiebung oder Duplikate.
   */
  _buildSaddleSlots(storage) {
    const slots = new Array(24).fill(null);
    const overflow = [];
    for (const entry of storage) {
      if (!entry || !entry.item) continue;
      const hasCoord = Number.isInteger(entry.x) && Number.isInteger(entry.y)
        && entry.x >= 0 && entry.x < 6 && entry.y >= 0 && entry.y < 4;
      const idx = hasCoord ? entry.y * 6 + entry.x : -1;
      if (idx >= 0 && idx < 24 && !slots[idx]) slots[idx] = entry;
      else overflow.push(entry);
    }
    for (const entry of overflow) {
      const free = slots.indexOf(null);
      if (free >= 0) slots[free] = entry;
    }
    return slots;
  }

  _statBar(label, valText, pct, color) {
    return el('div', { class: 'mp-stat-row' },
      el('div', { class: 'mp-stat-lbl' }, el('span', { text: label }), el('b', { text: valText })),
      el('div', { class: 'mp-bar-track' }, el('div', { class: 'mp-bar-fill', style: `width:${Math.max(4, Math.min(100, pct))}%;background:${color}` })),
    );
  }

  render() {
    this.bodyEl.innerHTML = '';
    this.footEl.innerHTML = '';

    const mounts = this._mountsList();
    const desId = G.animals?.getDesignatedMountId?.();
    if (!this.selectedMountId || !mounts.some((m) => m.id === this.selectedMountId)) {
      this.selectedMountId = desId && mounts.some((m) => m.id === desId) ? desId : (mounts[0]?.id || null);
    }
    const cur = mounts.find((m) => m.id === this.selectedMountId) || null;
    const eqStats = getMountEquipmentStats(G.animals?.getMountEquipment?.() || {});

    // ── LEFT SIDEBAR: MEINE REITTIERE ───────────────────────────────────────
    const left = el('div', { class: 'mp-card mp-sidebar' });
    left.appendChild(el('div', { class: 'mp-card-title', text: `MEINE REITTIERE (${mounts.length})` }));
    left.appendChild(el('input', {
      class: 'mp-input', type: 'text', value: this.searchQuery, placeholder: 'Reittier suchen …',
      oninput: (e) => { this.searchQuery = e.target.value; this.render(); },
    }));

    const q = this.searchQuery.trim().toLowerCase();
    const filtered = mounts.filter((m) => {
      if (!q) return true;
      const sp = ANIMAL_SPECIES[m.speciesId]?.name || m.speciesId;
      return `${m.name || ''} ${sp} ${m.rarity || ''}`.toLowerCase().includes(q);
    });
    const listEl = el('div', { class: 'mp-roster' });
    if (!filtered.length) {
      listEl.appendChild(el('div', { class: 'mp-empty', text: 'Noch keine Reittiere im Stall.' }));
    } else {
      for (const m of filtered) {
        const sp = ANIMAL_SPECIES[m.speciesId] || { name: m.speciesId };
        const rar = ANIMAL_RARITIES[m.rarity] || ANIMAL_RARITIES.common;
        const isActive = m.id === desId;
        listEl.appendChild(el('button', {
          type: 'button',
          class: `mp-roster-item${m.id === this.selectedMountId ? ' sel' : ''}`,
          onclick: () => { this.selectedMountId = m.id; this._confirmRelease = false; this.render(); },
        },
          el('div', { class: 'mp-roster-ico', text: mountIcon(m.speciesId) }),
          el('div', { class: 'mp-roster-meta' },
            el('b', { text: m.name || sp.name }),
            el('span', { style: `color:${rar.color}`, text: `${rar.name} · Tier ${m.tier || 1}` }),
          ),
          isActive ? el('span', { class: 'mp-star', text: '★' }) : null,
        ));
      }
    }
    left.appendChild(listEl);

    // ── CENTER-TOP: MOUNT SHOWCASE + RIGHT: STATUS & PFLEGE ─────────────────
    const sp = cur ? (ANIMAL_SPECIES[cur.speciesId] || { name: cur.speciesId, speed: 6 }) : null;
    const rar = cur ? (ANIMAL_RARITIES[cur.rarity] || ANIMAL_RARITIES.common) : ANIMAL_RARITIES.common;
    const tierDef = cur ? (ANIMAL_TIERS[cur.tier || 1] || ANIMAL_TIERS[1]) : ANIMAL_TIERS[1];
    const care = cur ? this._careOf(cur.id) : { health: 100, hunger: 100, grooming: 100, bond: 1 };
    const speedPct = Math.round(((sp?.speed || 6) * 20) + (eqStats.speedPct || 0));

    const showcase = el('div', { class: 'mp-card mp-showcase' },
      cur ? el('div', { class: 'mp-showcase-grid' },
        el('div', { class: 'mp-portrait-col' },
          el('div', { class: 'mp-portrait-ring', text: mountIcon(cur.speciesId) }),
          el('div', { class: 'mp-badges' },
            el('span', { class: 'mp-badge', style: `border-color:${rar.color};color:${rar.color}`, text: rar.name }),
            el('span', { class: 'mp-badge', text: tierDef.name || `Tier ${cur.tier || 1}` }),
            el('span', { class: 'mp-badge', text: `Gen ${cur.genetics?.generation || 1}` }),
          ),
        ),
        el('div', { class: 'mp-stats-col' },
          el('h3', { text: cur.name || sp.name }),
          el('div', { class: 'mp-sub-lbl', text: 'WERTE & EIGENSCHAFTEN' }),
          this._statBar('Reittempo', `+${speedPct} %`, Math.min(100, speedPct / 2.2), '#5bc0de'),
          this._statBar('Panzerung & Schutz', `${eqStats.armor || 0} (+${eqStats.resPct || 0} %)`, Math.min(100, (eqStats.armor || 0) * 2 + 12), '#7aa2f7'),
          this._statBar('Ausdauer / Galopp', `+${10 + (eqStats.stamina || 0)} Kondition`, Math.min(100, 50 + (eqStats.stamina || 0) * 2), '#e5a44d'),
          this._statBar('Bindung', `Stufe ${Math.floor(care.bond)} / 5`, (care.bond / 5) * 100, '#c084fc'),
        ),
      ) : el('div', { class: 'mp-empty', text: 'Zähme ein Pferd, einen Hirsch oder ein anderes Reittier in den Wendelauen.' }),
    );

    const careCard = el('div', { class: 'mp-card mp-care-card' },
      el('div', { class: 'mp-card-title', text: 'STATUS & PFLEGE' }),
      this._statBar('Gesundheit', `${care.health} %`, care.health, '#68c97a'),
      this._statBar('Sättigung', `${care.hunger} %`, care.hunger, '#8fd16a'),
      this._statBar('Pflege', `${care.grooming} %`, care.grooming, '#f0c46c'),
      el('div', { class: 'mp-ready-pill', text: cur ? '✓ Einsatzbereit' : 'Kein Reittier' }),
      el('div', { class: 'mp-btn-stack' },
        el('button', { class: 'mp-btn full', disabled: !cur, text: '🌾 Füttern', onclick: () => { care.hunger = 100; care.health = Math.min(100, care.health + 15); care.bond = Math.min(5, +(care.bond + 0.25).toFixed(2)); G.save?.write?.('character'); G.ui?.toast?.('Reittier gefüttert!'); this.render(); } }),
        el('button', { class: 'mp-btn full', disabled: !cur, text: '✨ Pflegen', onclick: () => { care.grooming = 100; care.bond = Math.min(5, +(care.bond + 0.35).toFixed(2)); G.save?.write?.('character'); G.ui?.toast?.('Reittier gepflegt (+Bindung)!'); this.render(); } }),
        el('button', { class: 'mp-btn full', disabled: !cur, text: '🌙 Ausruhen', onclick: () => { care.health = 100; G.save?.write?.('character'); G.ui?.toast?.('Reittier ausgeruht (100 % Gesundheit).'); this.render(); } }),
      ),
    );

    // ── BOTTOM ROW: AUSRÜSTUNG | KATALOG | SATTELTASCHEN (6x4 BUGFIX!) ──────
    const currentEquip = G.animals?.getMountEquipment?.() || {};
    const gearCard = el('div', { class: 'mp-card' }, el('div', { class: 'mp-card-title', text: 'AUSRÜSTUNG' }));
    const gearList = el('div', { class: 'mp-gear-list' });
    for (const [slotKey, slotDef] of Object.entries(MOUNT_SLOTS)) {
      const eqId = currentEquip[slotKey];
      const eqItem = eqId ? getMountEquipmentItem(eqId) : null;
      gearList.appendChild(el('div', { class: `mp-gear-row${eqItem ? ' on' : ''}` },
        el('div', { class: 'mp-gear-ico', text: slotDef.icon || '🛡' }),
        el('div', { class: 'mp-gear-info' },
          el('b', { text: slotDef.name }),
          el('span', { text: eqItem ? eqItem.name : 'Nicht ausgerüstet' }),
        ),
        el('button', {
          class: 'mp-btn sm',
          text: eqItem ? 'Ablegen' : '+',
          onclick: () => {
            if (eqItem) G.animals?.unequipMountItem?.(slotKey);
            else {
              const first = MOUNT_EQUIPMENT_CATALOG.find((x) => x.slot === slotKey);
              if (first) G.animals?.equipMountItem?.(slotKey, first.id);
            }
            this.render();
          },
        }),
      ));
    }
    gearCard.appendChild(gearList);

    const catalogCard = el('div', { class: 'mp-card' }, el('div', { class: 'mp-card-title', text: 'VERFÜGBARE REIT-AUSRÜSTUNG' }));
    const catList = el('div', { class: 'mp-cat-list' });
    for (const item of MOUNT_EQUIPMENT_CATALOG) {
      const isEq = currentEquip[item.slot] === item.id;
      catList.appendChild(el('div', { class: `mp-cat-row${isEq ? ' eq' : ''}` },
        el('span', { class: `mp-cat-name r-${item.rarity || 'common'}`, text: item.name }),
        el('button', {
          class: `mp-btn sm${isEq ? ' ok' : ''}`,
          text: isEq ? '✓ Ausgerüstet' : '+ Anlegen',
          onclick: () => { G.animals?.equipMountItem?.(item.slot, item.id); this.render(); },
        }),
      ));
    }
    catalogCard.appendChild(catList);

    // SATTELTASCHEN (sauberes 6x4 Grid ohne Versatz & ohne doppelte Zuordnung!)
    const storage = G.animals?.getMountStorage?.() || [];
    const slots = this._buildSaddleSlots(storage);
    const bagsCard = el('div', { class: 'mp-card mp-bags-card' },
      el('div', { class: 'mp-card-title mp-between' },
        el('span', { text: 'SATTELTASCHEN' }),
        el('small', { text: `${storage.length} / 24 Fächer (Geteilt)` }),
      ),
    );
    const gridEl = el('div', { class: 'mp-bag-grid' });
    for (let i = 0; i < 24; i++) {
      const entry = slots[i];
      const cell = el('div', { class: 'mp-bag-cell' });
      if (entry?.item) {
        const it = entry.item;
        cell.classList.add(`r-${it.rarity || 'common'}`);
        cell.appendChild(el('img', { src: getItemIcon(it) || 'assets/icons/crafting/leather/Common/common-0-0.png', alt: it.name || '' }));
        cell.addEventListener('mouseenter', (e) => showItemTooltip(it, { x: e.clientX, y: e.clientY }, { context: 'mount' }));
        cell.addEventListener('mouseleave', () => hideItemTooltip());
        cell.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (G.inventory?.hasRoomFor && !G.inventory.hasRoomFor(it)) {
            G.ui?.toast?.('Dein Helden-Rucksack ist voll!', 2.5);
            return;
          }
          G.animals?.removeFromMountStorage?.(it.uid);
          G.inventory?.add?.(it);
          G.audio?.play?.('ui_drop');
          hideItemTooltip();
          this.render();
        });
      } else {
        cell.title = 'Leeres Satteltaschen-Fach (Rechtsklick im Inventar legt Gegenstand hier ab)';
      }
      gridEl.appendChild(cell);
    }
    bagsCard.append(
      gridEl,
      el('div', { class: 'mp-bag-acts' },
        el('button', {
          class: 'mp-btn sm', text: '📥 Aus Rucksack einlagern',
          onclick: () => {
            const bagItems = [...(G.inventory?.items || [])];
            let moved = 0;
            for (const e of bagItems) {
              if (e.item && !e.item.fav && G.animals?.hasMountRoomFor?.(e.item)) {
                G.inventory.remove(e.item.uid);
                G.animals.addToMountStorage(e.item);
                moved++;
              }
            }
            G.ui?.toast?.(moved ? `${moved} Gegenstände in die Satteltaschen gelegt.` : 'Keine Gegenstände verschoben.');
            this.render();
          },
        }),
        el('button', {
          class: 'mp-btn sm', text: '⇅ Sortieren',
          onclick: () => { G.animals?.sortMountStorage?.(); this.render(); },
        }),
      ),
    );

    // Tab-spezifische Ansicht
    if (this.activeTab === 'gear') {
      this.bodyEl.appendChild(el('div', { class: 'mp-focus-two' }, gearCard, catalogCard));
    } else if (this.activeTab === 'bags') {
      this.bodyEl.appendChild(el('div', { class: 'mp-focus-one' }, bagsCard));
    } else {
      const rightArea = el('div', { class: 'mp-main-area' },
        el('div', { class: 'mp-top-row' }, showcase, careCard),
        el('div', { class: 'mp-bot-row' }, gearCard, catalogCard, bagsCard),
      );
      this.bodyEl.appendChild(el('div', { class: 'mp-cockpit' }, left, rightArea));
    }

    // ── BOTTOM ACTION BAR ───────────────────────────────────────────────────
    this.footEl.append(
      el('button', {
        class: 'mp-btn main', disabled: !cur, text: '🐎 Aufsitzen / Rufen [M]',
        onclick: () => {
          if (cur) G.animals?.setDesignatedMount?.(cur.id);
          this.close();
          G.animals?.toggleMount?.();
        },
      }),
      el('button', {
        class: 'mp-btn', disabled: !cur, text: '★ Als Haupt-Reittier setzen',
        onclick: () => { G.animals?.setDesignatedMount?.(cur.id); G.ui?.toast?.(`${cur.name || sp?.name} als aktives Reittier gesetzt.`); this.render(); },
      }),
      el('button', {
        class: 'mp-btn', text: '🧬 Im Bestiarium öffnen [U]',
        onclick: () => { this.close(); G.breeding?.open?.(); },
      }),
      el('button', {
        class: `mp-btn ${this._confirmRelease ? 'danger-solid' : 'danger'}`,
        disabled: !cur,
        text: this._confirmRelease ? 'Wirklich freilassen?' : '🕊 Freilassen',
        onclick: () => {
          if (!cur) return;
          if (!this._confirmRelease) { this._confirmRelease = true; this.render(); return; }
          const all = G.animals?.getStabledAnimals?.() || [];
          const idx = all.findIndex((x) => x.id === cur.id);
          if (idx >= 0) all.splice(idx, 1);
          if (G.animals?.getDesignatedMountId?.() === cur.id) G.animals?.setDesignatedMount?.(null);
          this._confirmRelease = false;
          G.save?.write?.('character');
          G.events?.emit?.('stables:updated');
          G.ui?.toast?.('Reittier in die Freiheit entlassen.');
          this.render();
        },
      }),
    );
  }
}
