// Mount & Saddlebags UI Panel for Emberwild.
// High-end Dark-Fantasy interface for managing mounts, mount equipment, and shared saddlebags storage.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS } from '../entities/animals/defs.js';
import { MOUNT_SLOTS, getMountEquipmentItem, getMountEquipmentStats, MOUNT_EQUIPMENT_CATALOG } from '../entities/animals/mountEquipment.js';
import { showItemTooltip, hideItemTooltip } from './inventory/tooltipView.js';
import { getItemIcon } from '../items/itemIcons.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';


export class MountPanel {
  constructor() {
    injectPanelCSS();
    setArtVars();
    loadCSS('mount-panel', './src/ui/styles/mountPanel.css?v=2');
    this.animal = null;
    this._build();
  }

  _build() {
    this.modalEl = el('div', { class: 'mount-modal' });

    // Header (im Bronze-Plaketten-Stil von Chronik & Resonanzgeflecht)
    const closeBtn = el('button', {
      class: 'mount-close-btn',
      title: 'Schließen [Esc]',
      text: '×',
      onclick: () => this.close(),
    });
    this.headerTitleEl = el('div', { class: 'plaque' }, 'Reittier & Satteltaschen');
    this.headerSubEl = el('span', {}, 'Reitkunst & permanenter Speicher');

    const header = el('div', { class: 'mount-header' },
      el('div', { class: 'mount-header-left' },
        el('b', {}, 'Hallstein Stallungen'),
        this.headerSubEl
      ),
      el('div', { class: 'mount-plaque-wrap' },
        el('div', { class: 'fl l' }),
        this.headerTitleEl,
        el('div', { class: 'fl' })
      ),
      el('div', { class: 'mount-header-right' }, closeBtn)
    );

    // Columns
    this.col1ProfileEl = el('div', { class: 'mount-col' });
    this.col2GearEl = el('div', { class: 'mount-col' });
    this.col3BagsEl = el('div', { class: 'mount-col' });

    const body = el('div', { class: 'mount-body' },
      this.col1ProfileEl,
      this.col2GearEl,
      this.col3BagsEl
    );

    this.modalEl.append(header, body);
    this.overlayEl = el('div', { id: 'mount-panel-overlay', class: 'hidden interactive' }, this.modalEl);
    document.body.appendChild(this.overlayEl);

    // Close on Escape
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'Escape' || e.key === 'Esc') && this.isOpen()) {
        this.close();
      }
    });

    // Listen to changes to re-render
    G.events?.on?.('mount:storageChanged', () => { if (this.isOpen()) this.render(); });
    G.events?.on?.('mount:equipmentChanged', () => { if (this.isOpen()) this.render(); });
    G.events?.on?.('inventory:changed', () => { if (this.isOpen()) this.render(); });
  }

  isOpen() {
    return !this.overlayEl.classList.contains('hidden');
  }

  toggle(preferredAnimal = null) {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open(preferredAnimal);
    }
  }

  open(animal = null) {
    // If no animal supplied, use active mount or nearest stabled mount
    if (!animal) {
      animal = G.animals?.activeMount || null;
      if (!animal && G.animals?.animals) {
        // Find nearest rideable animal
        const p = G.player;
        if (p) {
          let minDist = 8;
          for (const a of G.animals.animals) {
            if (a.alive && a.species.rideable) {
              const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z);
              if (d < minDist) {
                minDist = d;
                animal = a;
              }
            }
          }
        }
      }
    }

    // Fallback: If still no animal, create virtual representation of the player's primary stabled mount
    if (!animal) {
      const stabled = G.animals?.getStabledAnimals?.() || [];
      const primary = stabled.find((c) => ANIMAL_SPECIES[c.speciesId]?.rideable) || stabled[0];
      if (primary) {
        animal = {
          name: primary.name,
          species: ANIMAL_SPECIES[primary.speciesId] || ANIMAL_SPECIES.horse_white,
          tier: primary.tier || 2,
          rarity: primary.rarity || 'rare',
          tameness: 100,
          isTamed: true,
          genetics: primary.genetics,
        };
      }
    }

    this.animal = animal;
    this.render();
    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_tab');
  }

  close() {
    this.overlayEl.classList.add('hidden');
    this.animal = null;
    hideItemTooltip();
  }

  render() {
    if (!this.animal) return;
    const a = this.animal;

    const rDef = ANIMAL_RARITIES[a.rarity] || ANIMAL_RARITIES.common;
    const tDef = ANIMAL_TIERS[a.tier] || ANIMAL_TIERS[1];
    const gearStats = getMountEquipmentStats(G.animals?.getMountEquipment?.() || {});

    // Compute active aggregated speed
    const baseSpeedMul = a.species.mountSpeedMul || 1.7;
    const tierBonus = tDef.speedBonus || 0;
    const rarityMul = rDef.speedMul || 1.0;
    const geneSpeed = a.genetics?.speed || 1.0;
    const gearSpeedMul = 1 + (gearStats.speedBonusPct || 0) / 100;
    const totalSpeedMul = baseSpeedMul * (1 + tierBonus) * rarityMul * geneSpeed * gearSpeedMul;
    const totalSpeedPct = Math.round((totalSpeedMul - 1) * 100);

    const totalArmor = (tDef.armorBonus || 0) + (gearStats.armorBonus || 0);
    const totalStamina = (tDef.staminaBonus || 0) + (gearStats.staminaBonus || 0);

    // ---------------------------------------------------------------
    // 1. COLUMN: MOUNT PROFILE & ATTRIBUTES
    // ---------------------------------------------------------------
    this.col1ProfileEl.innerHTML = '';
    this.col1ProfileEl.appendChild(el('div', { class: 'mount-col-title' }, 'Tier-Profil & Werte'));

    let speciesIcon = '🐎';
    if (a.species.id === 'stag' || a.species.id === 'deer') speciesIcon = '🦌';
    else if (a.species.id === 'wolf') speciesIcon = '🐺';
    else if (a.species.id === 'bull' || a.species.id === 'cow') speciesIcon = '🐂';
    else if (a.species.id === 'donkey' || a.species.id === 'alpaca') speciesIcon = '🦙';

    const avatarBox = el('div', {
      class: 'mount-avatar-circle',
      style: `border-color: ${rDef.color}; box-shadow: 0 0 16px ${rDef.glow};`,
    }, speciesIcon);

    const renameBtn = el('button', {
      class: 'mount-rename-btn',
      title: 'Tier umbenennen',
      text: '✏️',
      onclick: () => {
        const newName = prompt('Wie soll das Reittier heißen?', a.name);
        if (newName && newName.trim()) {
          a.name = newName.trim();
          this.render();
        }
      },
    });

    const nameRow = el('div', { class: 'mount-name-wrap' },
      el('div', { class: 'mount-name-text' }, a.name),
      renameBtn
    );

    const pillRow = el('div', { class: 'mount-pill-row' },
      el('span', { class: 'mount-pill', style: `border-color: ${rDef.color}; color: ${rDef.color}; background: rgba(0,0,0,0.5);` }, `${rDef.icon} ${rDef.name}`),
      el('span', { class: 'mount-pill', style: 'border-color: #ffd87a; color: #ffd87a; background: rgba(0,0,0,0.5);' }, `${tDef.shortName}`)
    );

    const portraitCard = el('div', { class: 'mount-portrait-card' }, avatarBox, nameRow, pillRow);
    this.col1ProfileEl.appendChild(portraitCard);

    // Stats List
    const statsList = el('div', { class: 'mount-stats-list' },
      // Speed
      el('div', { class: 'mount-stat-item' },
        el('div', { class: 'mount-stat-head' },
          el('span', {}, '🐎 Reittempo-Bonus:'),
          el('b', {}, `+${totalSpeedPct}%`)
        ),
        el('div', { class: 'mount-stat-bar-track' },
          el('div', { class: 'mount-stat-bar-fill', style: `width: ${Math.min(100, totalSpeedPct)}%; background: #44bbff;` })
        )
      ),
      // Armor
      el('div', { class: 'mount-stat-item' },
        el('div', { class: 'mount-stat-head' },
          el('span', {}, '🛡️ Panzerung & Schutz:'),
          el('b', {}, `${totalArmor} Rüstung (-${gearStats.dmgReductionPct || 0}%)`)
        ),
        el('div', { class: 'mount-stat-bar-track' },
          el('div', { class: 'mount-stat-bar-fill', style: `width: ${Math.min(100, (totalArmor / 180) * 100)}%; background: #e5b364;` })
        )
      ),
      // Stamina
      el('div', { class: 'mount-stat-item' },
        el('div', { class: 'mount-stat-head' },
          el('span', {}, '⚡ Ausdauer / Galopp:'),
          el('b', {}, `+${totalStamina} Kondition`)
        ),
        el('div', { class: 'mount-stat-bar-track' },
          el('div', { class: 'mount-stat-bar-fill', style: `width: ${Math.min(100, (totalStamina / 120) * 100)}%; background: #55cc77;` })
        )
      ),
      // Saddlebags capacity
      el('div', { class: 'mount-stat-item' },
        el('div', { class: 'mount-stat-head' },
          el('span', {}, '🎒 Satteltaschen:'),
          el('b', {}, `24 Fächer (Geteilt)`)
        ),
        el('div', { class: 'mount-stat-bar-track' },
          el('div', { class: 'mount-stat-bar-fill', style: `width: 100%; background: #ffaa44;` })
        )
      )
    );
    this.col1ProfileEl.appendChild(statsList);

    // Actions
    const isCurrentlyMounted = G.animals?.activeMount === a;
    const actionsBox = el('div', { class: 'mount-actions-box' });

    if (a.species.rideable) {
      actionsBox.appendChild(el('button', {
        class: `mount-action-btn ${isCurrentlyMounted ? 'active-mount' : ''}`,
        onclick: () => {
          if (isCurrentlyMounted) {
            G.animals?.dismount();
          } else {
            G.animals?.mount(a);
          }
          this.render();
        },
      }, isCurrentlyMounted ? '🚶 Absteigen [Taste M]' : '🐎 Aufsitzen [Taste M]'));
    }

    actionsBox.appendChild(el('button', {
      class: 'mount-action-btn',
      onclick: () => {
        G.ui?.toast?.(`🏠 ${a.name} kehrt in die Ställe von Hallstein zurück.`, 3.0);
        if (isCurrentlyMounted) G.animals?.dismount();
        this.close();
      },
    }, '🏠 Zum Stall schicken'));

    this.col1ProfileEl.appendChild(actionsBox);

    // ---------------------------------------------------------------
    // 2. COLUMN: MOUNT GEAR & EQUIPMENT
    // ---------------------------------------------------------------
    this.col2GearEl.innerHTML = '';
    this.col2GearEl.appendChild(el('div', { class: 'mount-col-title' }, 'Reittier-Ausrüstung'));

    const gearSlotsWrap = el('div', { class: 'gear-slots-container' });
    const currentEquip = G.animals?.getMountEquipment?.() || {};

    for (const [slotKey, slotDef] of Object.entries(MOUNT_SLOTS)) {
      const equippedId = currentEquip[slotKey];
      const equippedItem = equippedId ? getMountEquipmentItem(equippedId) : null;

      const iconBox = el('div', { class: 'gear-slot-icon-box' });
      if (equippedItem) {
        const itemRarityDef = ANIMAL_RARITIES[equippedItem.rarity] || ANIMAL_RARITIES.common;
        iconBox.style.borderColor = itemRarityDef.color;
        iconBox.style.boxShadow = `inset 0 0 10px ${itemRarityDef.glow}`;
        const img = el('img', { src: equippedItem.icon, alt: equippedItem.name });
        iconBox.appendChild(img);
      } else {
        iconBox.appendChild(el('span', { class: 'slot-watermark' }, slotDef.icon));
      }

      const infoBox = el('div', { class: 'gear-slot-info' },
        el('div', { class: 'gear-slot-type' }, `${slotDef.icon} ${slotDef.name}`),
        el('div', {
          class: 'gear-slot-name',
          style: equippedItem ? `color: ${ANIMAL_RARITIES[equippedItem.rarity]?.color || '#f5dfba'};` : 'color: #7a634e;',
        }, equippedItem ? equippedItem.name : '— Kein Item ausgerüstet —'),
        el('div', { class: 'gear-slot-stats' },
          equippedItem
            ? (equippedItem.desc || '')
            : 'Klicken zum schnellen Ausrüsten'
        )
      );

      const card = el('div', { class: 'gear-slot-card' }, iconBox, infoBox);

      if (equippedItem) {
        const unequipBtn = el('button', {
          class: 'gear-unequip-btn',
          text: '✕',
          title: 'Ausrüstung ablegen',
          onclick: (e) => {
            e.stopPropagation();
            G.animals?.unequipMountItem(slotKey);
            this.render();
          },
        });
        card.appendChild(unequipBtn);
      } else {
        card.onclick = () => {
          // Find first matching item for this slot in catalog or bag
          const match = MOUNT_EQUIPMENT_CATALOG.find((it) => it.slot === slotKey);
          if (match) {
            G.animals?.equipMountItem(slotKey, match.id);
            this.render();
          }
        };
      }

      gearSlotsWrap.appendChild(card);
    }
    this.col2GearEl.appendChild(gearSlotsWrap);

    // Quick catalog selector
    const quickTitle = el('div', {
      style: 'font-size: 12px; font-weight: 700; color: #ffd87a; margin-top: 10px; border-top: 1px solid rgba(140, 100, 50, 0.25); padding-top: 8px;',
    }, '🎒 Verfügbare Reit-Ausrüstung:');
    this.col2GearEl.appendChild(quickTitle);

    const quickList = el('div', { class: 'gear-quick-list' });
    for (const item of MOUNT_EQUIPMENT_CATALOG) {
      const isEquipped = currentEquip[item.slot] === item.id;
      const rColor = ANIMAL_RARITIES[item.rarity]?.color || '#ffd87a';
      const row = el('div', {
        class: 'gear-quick-item',
        style: isEquipped ? 'border-color: #55cc77; background: #132415;' : '',
        onclick: () => {
          G.animals?.equipMountItem(item.slot, item.id);
          this.render();
        },
      },
        el('span', { style: `color: ${rColor}; font-weight: 600;` }, `${item.name}`),
        el('span', { style: 'font-size: 11px; color: #88c2ff;' }, isEquipped ? '✓ Ausgerüstet' : '+ Anlegen')
      );
      quickList.appendChild(row);
    }
    this.col2GearEl.appendChild(quickList);

    // ---------------------------------------------------------------
    // 3. COLUMN: SHARED SADDLEBAGS (MOUNT STORAGE GRID)
    // ---------------------------------------------------------------
    this.col3BagsEl.innerHTML = '';
    this.col3BagsEl.appendChild(el('div', { class: 'mount-col-title' },
      el('span', {}, '🎒 Geteilte Satteltaschen'),
      el('span', { style: 'font-size: 12px; color: #9c8369;' }, `${G.animals?.getMountStorage?.()?.length || 0} / 24`)
    ));

    this.col3BagsEl.appendChild(el('div', { class: 'saddlebags-header-desc' },
      'Dauerhafter Reittier-Speicher. Bleibt erhalten und überträgt sich nahtlos auf jedes bestiegene Tier.'
    ));

    // 24 cells Grid (6x4)
    const storage = G.animals?.getMountStorage?.() || [];
    const gridEl = el('div', { class: 'saddlebags-grid' });

    for (let i = 0; i < 24; i++) {
      const x = i % 6;
      const y = Math.floor(i / 6);
      const entry = storage.find((e) => (e.x === x && e.y === y) || storage.indexOf(e) === i);
      const cell = el('div', { class: 'saddle-cell' });

      if (entry && entry.item) {
        const it = entry.item;
        cell.classList.add(`r-${it.rarity || 'common'}`);
        const iconSrc = getItemIcon(it);
        const img = el('img', { src: iconSrc || 'assets/icons/crafting/leather/Common/common-0-0.png' });
        cell.appendChild(img);

        // Tooltip
        cell.addEventListener('mouseenter', (e) => {
          showItemTooltip(it, { x: e.clientX, y: e.clientY }, { context: 'mount' });
        });
        cell.addEventListener('mouseleave', () => hideItemTooltip());

        // Right-click: quick move to player bag!
        cell.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (G.inventory && G.inventory.hasRoomFor && !G.inventory.hasRoomFor(it)) {
            G.ui?.toast?.('Dein Helden-Rucksack ist voll!', 2.5);
            return;
          }
          G.animals?.removeFromMountStorage(it.uid);
          G.inventory?.add?.(it);
          G.audio?.play?.('ui_drop');
          hideItemTooltip();
          this.render();
        });
      } else {
        // Empty cell
        cell.title = 'Leeres Fach (Rechtsklick im Rucksack legt Item hier ab)';
      }

      gridEl.appendChild(cell);
    }
    this.col3BagsEl.appendChild(gridEl);

    // Controls
    const controls = el('div', { class: 'saddlebags-controls' },
      el('button', {
        class: 'saddlebags-ctrl-btn',
        text: '📥 Rucksack leeren',
        title: 'Verschiebt Beutegegenstände aus dem Rucksack in die Satteltaschen',
        onclick: () => {
          const bagItems = [...(G.inventory?.items || [])];
          let moved = 0;
          for (const e of bagItems) {
            if (e.item && G.animals?.hasMountRoomFor?.(e.item)) {
              G.inventory.grid.remove(e.item.uid);
              G.animals.addToMountStorage(e.item);
              moved++;
            }
          }
          if (moved > 0) {
            G.audio?.play?.('ui_drop');
            G.ui?.toast?.(`${moved} Gegenstände in Satteltaschen verstaut!`, 2.5);
            this.render();
          } else {
            G.ui?.toast?.('Keine Items zum Umladen oder Taschen voll.', 2.0);
          }
        },
      }),
      el('button', {
        class: 'saddlebags-ctrl-btn',
        text: '📤 In Rucksack packen',
        title: 'Nimmt Gegenstände aus den Satteltaschen in den Heldenrucksack',
        onclick: () => {
          const mountItems = [...(G.animals?.getMountStorage?.() || [])];
          let moved = 0;
          for (const e of mountItems) {
            if (e.item && G.inventory?.hasRoomFor?.(e.item)) {
              G.animals.removeFromMountStorage(e.item.uid);
              G.inventory.add(e.item);
              moved++;
            }
          }
          if (moved > 0) {
            G.audio?.play?.('ui_drop');
            G.ui?.toast?.(`${moved} Gegenstände in den Helden-Rucksack gepackt!`, 2.5);
            this.render();
          } else {
            G.ui?.toast?.('Dein Rucksack ist voll.', 2.0);
          }
        },
      }),
      el('button', {
        class: 'saddlebags-ctrl-btn',
        text: '⚡ Sortieren',
        onclick: () => {
          G.animals?.sortMountStorage?.();
          G.audio?.play?.('ui_drop');
          this.render();
        },
      })
    );
    this.col3BagsEl.appendChild(controls);

    // Quick Backpack preview for convenient 1-click stashing
    const bagItems = G.inventory?.items || [];
    if (bagItems.length > 0) {
      const bagSection = el('div', { class: 'mount-backpack-quick' },
        el('div', { class: 'mount-backpack-title' },
          el('span', {}, '🎒 Im Helden-Rucksack:'),
          el('span', { style: 'font-size: 11px; color: #88c2ff;' }, 'Klick = in Satteltasche')
        )
      );

      const tray = el('div', { class: 'mount-backpack-tray' });
      for (const e of bagItems) {
        if (!e.item) continue;
        const it = e.item;
        const mini = el('div', { class: 'mount-bag-mini-item', title: `${it.name} (Klicken zum Einlagern)` });
        const img = el('img', { src: getItemIcon(it) || 'assets/icons/crafting/leather/Common/common-0-0.png' });
        mini.appendChild(img);

        mini.onclick = () => {
          if (!G.animals?.hasMountRoomFor?.(it)) {
            G.ui?.toast?.('Satteltaschen sind voll!', 2.5);
            return;
          }
          G.inventory.grid.remove(it.uid);
          G.animals.addToMountStorage(it);
          G.audio?.play?.('ui_drop');
          this.render();
        };

        tray.appendChild(mini);
      }
      bagSection.appendChild(tray);
      this.col3BagsEl.appendChild(bagSection);
    }
  }
}
