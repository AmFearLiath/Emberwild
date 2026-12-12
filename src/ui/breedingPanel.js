// Bestiarium & Zucht-Station UI Panel for Emberwild (Living Kingdoms Meilenstein 5).
// Allows breeding stabled creatures, inheriting genetic traits, mutating fantastic beasts, and equipping mounts/pets.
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


export class BreedingPanel {
  constructor() {
    this.root = null;
    this.isOpen = false;
    this.selectedAId = null;
    this.selectedBId = null;
    this.newbornResult = null;
    this.activeFilter = 'all'; // 'all' | 'mounts' | 'pets'
    this.useGlutCatalyst = false;
  }

  init() {
    injectPanelCSS();
    setArtVars();
    loadCSS('breeding-panel', './src/ui/styles/breedingPanel.css?v=155');
    this._buildDOM();
    G.ui?.register?.('breeding', {
      el: this.el,
      modal: true,
      pauses: false,
      escClose: true,
      onOpen: () => this.open(),
      onClose: () => this.close(),
    });

    // Key shortcut 'Z' (Zucht) or 'U' for Bestiarium & Zucht-Station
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
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    G.events?.on('stables:updated', () => {
      if (this.isOpen) this._render();
    });
  }

  _buildDOM() {
    this.overlay = el('div', {
      id: 'breeding-panel-overlay',
      class: 'hidden interactive',
    });
    this.overlay.style.display = 'none';
    this.el = this.overlay;
    G.breeding = this;
    if (window.EMBERWILD) window.EMBERWILD.breeding = this;

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.modalBox = el('div', { class: 'breeding-modal interactive' });

    // Header (im Bronze-Plaketten-Stil von Chronik & Resonanzgeflecht)
    const head = el('div', { class: 'breeding-header' }, [
      el('div', { class: 'breeding-header-left' }, [
        el('b', {}, 'Hallstein Gestüt'),
        el('span', {}, 'Genetik, Zucht & Ur-Mutationen'),
      ]),
      el('div', { class: 'breeding-plaque-wrap' }, [
        el('div', { class: 'fl l' }),
        el('div', { class: 'plaque' }, 'Bestiarium & Zucht'),
        el('div', { class: 'fl' }),
      ]),
      el('div', { class: 'breeding-header-right' }, [
        (this.capPill = el('div', { class: 'breeding-capacity-pill' }, 'Stall: 0 / 16')),
        el('button', {
          class: 'breeding-close-btn',
          title: 'Schließen [Esc]',
          onclick: () => this.close(),
        }, '×'),
      ]),
    ]);

    // Content container
    this.content = el('div', { class: 'breeding-content' });
    this.modalBox.appendChild(head);
    this.modalBox.appendChild(this.content);
    this.overlay.appendChild(this.modalBox);
    document.body.appendChild(this.overlay);
  }

  open() {
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.overlay.style.display = 'flex';
    this.newbornResult = null;

    // Pick first two as initial selection if available
    const list = G.animals?.getStabledAnimals?.() || [];
    if (list.length >= 2 && !this.selectedAId && !this.selectedBId) {
      this.selectedAId = list[0].id;
      this.selectedBId = list[1].id;
    }

    this._render();
    G.audio?.play?.('ui_open');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.overlay.style.display = 'none';
    G.audio?.play?.('ui_close');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  _render() {
    const list = G.animals?.getStabledAnimals?.() || [];
    if (this.capPill) {
      this.capPill.innerHTML = `Stall: <b>${list.length} / 16</b> Tiere`;
    }

    this.content.innerHTML = '';

    // LEFT COLUMN: Stabled Creatures List
    const leftCol = el('div', { class: 'breeding-left-col' });
    const leftTitle = el('div', { class: 'breeding-column-title' }, [
      el('span', {}, '🐾 Gestüts-Tiere & Begleiter'),
      el('span', { style: 'font-size: 12px; color: #baa48a;' }, `${list.length} Kreaturen`),
    ]);

    // Filter Bar
    const filterBar = el('div', { class: 'breeding-filter-bar' }, [
      el('button', {
        class: `breed-filter-btn ${this.activeFilter === 'all' ? 'active' : ''}`,
        onclick: () => { this.activeFilter = 'all'; this._renderList(); },
      }, 'Alle'),
      el('button', {
        class: `breed-filter-btn ${this.activeFilter === 'mounts' ? 'active' : ''}`,
        onclick: () => { this.activeFilter = 'mounts'; this._renderList(); },
      }, '🐎 Reittiere'),
      el('button', {
        class: `breed-filter-btn ${this.activeFilter === 'pets' ? 'active' : ''}`,
        onclick: () => { this.activeFilter = 'pets'; this._renderList(); },
      }, '🐺 Begleiter'),
    ]);

    this.listContainer = el('div', { class: 'creature-list' });
    leftCol.appendChild(leftTitle);
    leftCol.appendChild(filterBar);
    leftCol.appendChild(this.listContainer);

    // RIGHT COLUMN: Breeding Station
    this.stationCol = el('div', { class: 'breeding-right-col' });
    this.content.appendChild(leftCol);
    this.content.appendChild(this.stationCol);

    this._renderList();
    this._renderStation();
  }

  _renderList() {
    this.listContainer.innerHTML = '';
    let list = G.animals?.getStabledAnimals?.() || [];

    if (this.activeFilter === 'mounts') {
      list = list.filter(c => {
        const sp = ANIMAL_SPECIES[c.speciesId] || {};
        return sp.rideable;
      });
    } else if (this.activeFilter === 'pets') {
      list = list.filter(c => {
        const sp = ANIMAL_SPECIES[c.speciesId] || {};
        return sp.category === 'carnivore' || !sp.rideable;
      });
    }

    if (list.length === 0) {
      this.listContainer.appendChild(el('div', {
        style: 'text-align: center; color: #9f886f; padding: 40px 10px; font-style: italic;',
      }, 'Keine Tiere in dieser Kategorie im Gestüt gefunden. Zähme Wildtiere in den Welklanden!'));
      return;
    }

    for (const c of list) {
      const sp = ANIMAL_SPECIES[c.speciesId] || {};
      const gen = c.genetics || {};
      const rarityDef = ANIMAL_RARITIES[c.rarity] || ANIMAL_RARITIES.common;
      const tierDef = ANIMAL_TIERS[c.tier] || ANIMAL_TIERS[1];
      const icon = getSpeciesIcon(c.speciesId);

      const isA = this.selectedAId === c.id;
      const isB = this.selectedBId === c.id;
      const isDesignatedMount = G.animals?.getDesignatedMountId?.() === c.id;
      const isDesignatedPet = G.animals?.getDesignatedPetId?.() === c.id;

      const card = el('div', {
        class: `creature-card ${isA ? 'selected-a' : ''} ${isB ? 'selected-b' : ''} ${isDesignatedMount ? 'is-active-mount' : ''} ${isDesignatedPet ? 'is-active-pet' : ''}`,
        style: `border-left-color: ${rarityDef.color || '#8c7659'};`,
        onclick: () => this._handleCardClick(c.id),
      });

      // Badges right
      const rightBadges = el('div', { class: 'creature-head-right-badges' });
      if (isA) rightBadges.appendChild(el('span', { class: 'parent-tag tag-a' }, '⚡ ELTERN I'));
      if (isB) rightBadges.appendChild(el('span', { class: 'parent-tag tag-b' }, '⚡ ELTERN II'));
      if (isDesignatedMount) rightBadges.appendChild(el('span', { class: 'designated-badge mount' }, '★ Reittier'));
      if (isDesignatedPet) rightBadges.appendChild(el('span', { class: 'designated-badge pet' }, '★ Begleiter'));

      // Head
      const head = el('div', { class: 'creature-card-head' }, [
        el('div', { class: 'creature-head-left' }, [
          el('div', {
            class: 'creature-avatar-circle',
            style: `box-shadow: 0 0 12px ${rarityDef.glow || 'rgba(0,0,0,0.5)'}; border-color: ${rarityDef.color || '#ffd87a'};`,
          }, icon),
          el('div', { class: 'creature-title-wrap' }, [
            el('div', { class: 'creature-name', style: `color: ${rarityDef.color || '#fff2db'};` }, c.name || sp.name || 'Tier'),
            el('div', { class: 'creature-badge-row' }, [
              el('span', {
                class: 'creature-rarity-pill',
                style: `background: rgba(0,0,0,0.6); color: ${rarityDef.color || '#bbb'}; border: 1px solid ${rarityDef.color || '#666'};`,
              }, rarityDef.name || 'Gewöhnlich'),
              el('span', { class: 'creature-tier-pill' }, tierDef.shortName || `Tier ${c.tier || 1}`),
              el('span', { class: 'creature-gen' }, `Gen ${gen.generation || 1}`),
            ]),
          ]),
        ]),
        rightBadges,
      ]);

      // Stat bars
      const speedPct = Math.min(100, Math.round(((gen.speed || 1.0) / 1.6) * 100));
      const strPct = Math.min(100, Math.round(((gen.strength || 1.0) / 1.6) * 100));
      const sizePct = Math.min(100, Math.round(((gen.size || 1.0) / 1.5) * 100));

      const bars = el('div', { class: 'creature-bars' }, [
        el('div', { class: 'creature-bar-item' }, [
          el('div', { class: 'creature-bar-label' }, [
            el('span', {}, 'Tempo'),
            el('b', {}, `${Math.round((gen.speed || 1.0) * 100)}%`),
          ]),
          el('div', { class: 'creature-bar-track' }, [
            el('div', { class: 'creature-bar-fill', style: `width: ${speedPct}%; background: linear-gradient(90deg, #2277bb, #44ccff); color: #44ccff;` }),
          ]),
        ]),
        el('div', { class: 'creature-bar-item' }, [
          el('div', { class: 'creature-bar-label' }, [
            el('span', {}, 'Kraft'),
            el('b', {}, `${Math.round((gen.strength || 1.0) * 100)}%`),
          ]),
          el('div', { class: 'creature-bar-track' }, [
            el('div', { class: 'creature-bar-fill', style: `width: ${strPct}%; background: linear-gradient(90deg, #b3441a, #ff6633); color: #ff6633;` }),
          ]),
        ]),
        el('div', { class: 'creature-bar-item' }, [
          el('div', { class: 'creature-bar-label' }, [
            el('span', {}, 'Statur'),
            el('b', {}, `${Math.round((gen.size || 1.0) * 100)}%`),
          ]),
          el('div', { class: 'creature-bar-track' }, [
            el('div', { class: 'creature-bar-fill', style: `width: ${sizePct}%; background: linear-gradient(90deg, #997722, #ffd87a); color: #ffd87a;` }),
          ]),
        ]),
      ]);

      // Mutations
      const mutContainer = el('div', { class: 'mutation-badges' });
      const muts = gen.mutations || [];
      if (muts.length > 0) {
        for (const mId of muts) {
          const mDef = MUTATION_DEFS[mId];
          if (mDef) {
            mutContainer.appendChild(el('span', { class: `mutation-badge ${mId}` }, `${mDef.icon} ${mDef.name}`));
          }
        }
      }

      // Action buttons
      const actions = el('div', { class: 'creature-actions' }, [
        el('span', { class: 'creature-select-hint' }, isA || isB ? '✓ Als Zuchtelternteil gesetzt' : 'Klicken für Zuchtwahl'),
      ]);

      const btnGroup = el('div', { class: 'creature-btn-group' });
      if (sp.rideable) {
        if (isDesignatedMount) {
          btnGroup.appendChild(el('button', {
            class: 'creature-btn is-active-btn mount',
            title: 'Dein aktives Reittier (Taste X zum Aufsitzen). Klicken zum direkten Aufsitzen.',
            onclick: (e) => {
              e.stopPropagation();
              G.animals?.summonDesignatedMount?.();
              this.close();
            },
          }, '🐎 Aufsitzen (Aktiv)'));
        } else {
          btnGroup.appendChild(el('button', {
            class: 'creature-btn',
            title: 'Dieses Tier als dein aktives Reittier festlegen (wird mit Taste X gerufen)',
            onclick: (e) => {
              e.stopPropagation();
              G.animals?.setDesignatedMount?.(c.id);
              this._renderList();
            },
          }, '🐎 Reittier wählen'));
        }
      }

      if (isDesignatedPet) {
        btnGroup.appendChild(el('button', {
          class: 'creature-btn is-active-btn pet',
          title: 'Aktiver Begleiter (sammelt Beute & kämpft mit dir). Klicken zum Wegschicken.',
          onclick: async (e) => {
            e.stopPropagation();
            await G.animals?.setDesignatedPet?.(null);
            this._renderList();
          },
        }, '🐺 Begleiter entlassen'));
      } else {
        btnGroup.appendChild(el('button', {
          class: 'creature-btn',
          title: 'Als treuen Begleiter an deine Seite rufen (sammelt Beute & kämpft mit dir)',
          onclick: async (e) => {
            e.stopPropagation();
            await G.animals?.setDesignatedPet?.(c.id);
            this._renderList();
          },
        }, '🐺 Als Begleiter wählen'));
      }

      actions.appendChild(btnGroup);

      card.appendChild(head);
      card.appendChild(bars);
      if (muts.length > 0) card.appendChild(mutContainer);
      card.appendChild(actions);

      this.listContainer.appendChild(card);
    }
  }

  _handleCardClick(id) {
    if (this.selectedAId === id) {
      this.selectedAId = null;
    } else if (this.selectedBId === id) {
      this.selectedBId = null;
    } else if (!this.selectedAId) {
      this.selectedAId = id;
    } else if (!this.selectedBId) {
      this.selectedBId = id;
    } else {
      // Replace slot B
      this.selectedBId = id;
    }
    this._renderList();
    this._renderStation();
  }

  _renderStation() {
    this.stationCol.innerHTML = '';
    const rightTitle = el('div', { class: 'breeding-column-title' }, [
      el('span', {}, '🧬 Ahnensockel & Kreuzungszeremonie'),
      el('span', { style: 'font-size: 12px; color: #ffd87a;' }, 'Mendelsche Vererbung'),
    ]);
    this.stationCol.appendChild(rightTitle);

    const station = el('div', { class: 'breeding-station' });

    // Parent slots
    const list = G.animals?.getStabledAnimals?.() || [];
    const parentA = list.find((c) => c.id === this.selectedAId);
    const parentB = list.find((c) => c.id === this.selectedBId);

    // Slot A
    const slotA = el('div', { class: `parent-slot slot-a ${parentA ? 'filled' : ''}` });
    slotA.appendChild(el('div', { class: 'parent-slot-badge' }, 'Runensockel I (A)'));
    if (parentA) {
      const spA = ANIMAL_SPECIES[parentA.speciesId] || {};
      const rarA = ANIMAL_RARITIES[parentA.rarity] || ANIMAL_RARITIES.common;
      slotA.appendChild(el('div', { style: 'font-size: 26px;' }, getSpeciesIcon(parentA.speciesId)));
      slotA.appendChild(el('div', { class: 'parent-slot-name', style: `color: ${rarA.color};` }, parentA.name || spA.name));
      slotA.appendChild(el('div', { class: 'parent-slot-info' }, `Gen ${parentA.genetics?.generation || 1} · Tempo ${Math.round((parentA.genetics?.speed || 1.0) * 100)}%`));
      slotA.appendChild(el('button', {
        class: 'parent-clear-btn',
        title: 'Entfernen',
        onclick: (e) => {
          e.stopPropagation();
          this.selectedAId = null;
          this._renderList();
          this._renderStation();
        },
      }, '✕'));
    } else {
      slotA.appendChild(el('div', { style: 'font-size: 24px; opacity: 0.35;' }, '🐾'));
      slotA.appendChild(el('div', { style: 'color: #8c7659; font-size: 12px;' }, '– Klicke Tier links –'));
    }

    // Slot B
    const slotB = el('div', { class: `parent-slot slot-b ${parentB ? 'filled' : ''}` });
    slotB.appendChild(el('div', { class: 'parent-slot-badge' }, 'Runensockel II (B)'));
    if (parentB) {
      const spB = ANIMAL_SPECIES[parentB.speciesId] || {};
      const rarB = ANIMAL_RARITIES[parentB.rarity] || ANIMAL_RARITIES.common;
      slotB.appendChild(el('div', { style: 'font-size: 26px;' }, getSpeciesIcon(parentB.speciesId)));
      slotB.appendChild(el('div', { class: 'parent-slot-name', style: `color: ${rarB.color};` }, parentB.name || spB.name));
      slotB.appendChild(el('div', { class: 'parent-slot-info' }, `Gen ${parentB.genetics?.generation || 1} · Kraft ${Math.round((parentB.genetics?.strength || 1.0) * 100)}%`));
      slotB.appendChild(el('button', {
        class: 'parent-clear-btn',
        title: 'Entfernen',
        onclick: (e) => {
          e.stopPropagation();
          this.selectedBId = null;
          this._renderList();
          this._renderStation();
        },
      }, '✕'));
    } else {
      slotB.appendChild(el('div', { style: 'font-size: 24px; opacity: 0.35;' }, '🐾'));
      slotB.appendChild(el('div', { style: 'color: #8c7659; font-size: 12px;' }, '– Klicke Tier links –'));
    }

    const slotsRow = el('div', { class: 'parents-slots' }, [
      slotA,
      el('div', { class: 'breed-cross-icon' }, '⚡×⚡'),
      slotB,
    ]);
    station.appendChild(slotsRow);

    // Prediction Box
    if (parentA && parentB) {
      const genA = parentA.genetics || {};
      const genB = parentB.genetics || {};
      const predGen = Math.max(genA.generation || 1, genB.generation || 1) + 1;
      const combinedMuts = Array.from(new Set([...(genA.mutations || []), ...(genB.mutations || [])]));

      const avgSpeed = Math.round((((genA.speed || 1.0) + (genB.speed || 1.0)) / 2) * 105);
      const avgStr = Math.round((((genA.strength || 1.0) + (genB.strength || 1.0)) / 2) * 105);
      const avgSize = Math.round((((genA.size || 1.0) + (genB.size || 1.0)) / 2) * 100);

      const predBox = el('div', { class: 'breed-prediction-box' }, [
        el('div', { class: 'breed-prediction-title' }, `✨ Erbgut-Prognose: Generation ${predGen}`),
        el('div', { class: 'prediction-stat-grid' }, [
          el('div', { class: 'prediction-stat-item' }, [
            el('span', { class: 'prediction-stat-label' }, 'Erw. Tempo'),
            el('span', { class: 'prediction-stat-val' }, `~${avgSpeed}%`),
          ]),
          el('div', { class: 'prediction-stat-item' }, [
            el('span', { class: 'prediction-stat-label' }, 'Erw. Kraft'),
            el('span', { class: 'prediction-stat-val' }, `~${avgStr}%`),
          ]),
          el('div', { class: 'prediction-stat-item' }, [
            el('span', { class: 'prediction-stat-label' }, 'Erw. Statur'),
            el('span', { class: 'prediction-stat-val' }, `~${avgSize}%`),
          ]),
        ]),
        el('div', { style: 'font-size: 11.5px; color: #d0c0a5;' },
          `Kreuzungsblut: ${parentA.name} × ${parentB.name}`
        ),
        el('div', { style: 'font-size: 11.5px; color: #92e0ff;' },
          `Vererbbare Mutationen: ${combinedMuts.length > 0 ? combinedMuts.map(m => MUTATION_DEFS[m]?.name || m).join(', ') : 'Zufällige Ur-Mutation möglich (Glut, Frost, Schatten)'}`
        ),
      ]);
      station.appendChild(predBox);

      // Glut-Katalysator Toggle
      const catBox = el('div', { class: 'catalyst-toggle-box' }, [
        el('label', {}, [
          el('input', {
            type: 'checkbox',
            checked: this.useGlutCatalyst,
            onchange: (e) => {
              this.useGlutCatalyst = e.target.checked;
              this._renderStation();
            },
          }),
          el('span', {}, '🔥 Ur-Glutkatalysator einsetzen (+50% Mutations-Chance)'),
        ]),
        el('span', { style: 'font-size: 11px; color: #ffaa55;' }, '+15 🌿'),
      ]);
      station.appendChild(catBox);
    }

    // Cost and Breed Button
    const baseEssence = 25;
    const extraEssence = this.useGlutCatalyst ? 15 : 0;
    const cost = { essence: baseEssence + extraEssence, gold: 40 };

    const curEssence = G.worldsys?.settlement?.resources?.essence || 0;
    const curGold = G.character?.gold || 0;
    const canAfford = curEssence >= cost.essence && curGold >= cost.gold && parentA && parentB && parentA !== parentB;

    const costRow = el('div', { class: 'breed-cost-row' }, [
      el('span', {}, 'Zuchtkosten (Essenz & Gold):'),
      el('span', { style: canAfford ? 'color: #ffd87a; font-weight: 700;' : 'color: #ff6666; font-weight: 700;' },
        `🌿 ${cost.essence} Essenz (Besitz: ${curEssence}) · 💰 ${cost.gold} Gold (Besitz: ${curGold})`
      ),
    ]);
    station.appendChild(costRow);

    // If newborn celebration active, show celebration box
    if (this.newbornResult) {
      const nb = this.newbornResult.newborn;
      const newMut = this.newbornResult.newMutation;
      const sp = ANIMAL_SPECIES[nb.speciesId] || {};
      const rar = ANIMAL_RARITIES[nb.rarity] || ANIMAL_RARITIES.common;
      const celebBox = el('div', { class: 'newborn-celebration' }, [
        el('div', { style: 'font-size: 32px;' }, '🐣✨'),
        el('div', { style: 'font-family: Cinzel, serif; font-size: 18px; color: #ffd87a; font-weight: 700;' },
          `Zuchterfolg! Neues Wesen geschlüpft: ${nb.name}`
        ),
        el('div', { style: 'font-size: 13px; color: #f0dfc2;' },
          `Rang: ${rar.name} · Generation ${nb.genetics.generation} · Tempo ${Math.round(nb.genetics.speed * 100)}% · Kraft ${Math.round(nb.genetics.strength * 100)}%`
        ),
        newMut ? el('div', { style: 'color: #ff99ff; font-weight: 700; text-shadow: 0 0 10px #aa55ff;' }, `🌟 SELTENE UR-MUTATION ENTDECKT: ${MUTATION_DEFS[newMut]?.name || newMut}!`) : null,
        el('button', {
          class: 'creature-btn',
          style: 'margin: 6px auto 0; padding: 6px 14px; background: #6a441e; border-color: #ffd87a; font-weight: 700;',
          onclick: () => {
            this.newbornResult = null;
            this._renderStation();
          },
        }, '✓ Schließen & im Gestüt behalten'),
      ]);
      station.appendChild(celebBox);
    }

    const breedBtn = el('button', {
      class: 'breed-action-btn',
      disabled: !canAfford,
      onclick: () => this._performBreeding(cost),
    }, '🧬 Kreaturen kreuzen & Zuchtzeremonie vollziehen');
    station.appendChild(breedBtn);

    this.stationCol.appendChild(station);
  }

  _performBreeding(cost) {
    if (!this.selectedAId || !this.selectedBId) return;
    const ws = G.worldsys?.settlement;
    if (ws) {
      ws.spendResources({ essence: cost.essence, gold: cost.gold });
    } else if (G.character) {
      G.character.gold = Math.max(0, (G.character.gold || 0) - cost.gold);
    }

    const result = G.animals?.breedStabled?.(this.selectedAId, this.selectedBId, true);
    if (result) {
      this.newbornResult = result;
      G.audio?.play?.('player_levelup');
      G.fx?.burst?.('magic', G.player?.pos?.x || 0, 1.2, G.player?.pos?.z || 0, { count: 25, scale: 1.4 });
      G.ui?.toast?.(`🧬 Neues Tier erfolgreich im Gestüt gezüchtet: ${result.newborn.name}!`, 4.5);
      this._renderList();
      this._renderStation();
    }
  }
}
