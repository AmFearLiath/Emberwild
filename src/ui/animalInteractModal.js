// Animal Interaction & Targeted Hunting Modal for Emberwild.
// Opens upon clicking or pressing [E] on any animal in the 3D world.
// Provides peaceful options (Feed, Pet, Mount, Tame) and intentional targeted hunting.
// Eliminates friendly-fire while feeding the ecological overhunting simulation.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { ANIMAL_RARITIES, ANIMAL_TIERS } from '../entities/animals/defs.js';
import {
  CROWN_MEDALLION_SVG,
  ICON_FEED_SVG,
  ICON_PET_SVG,
  ICON_MOUNT_SVG,
  ICON_STABLES_SVG,
  ICON_HUNT_SVG,
  ICON_MEAT_SVG,
  ICON_HIDE_SVG,
} from './crownIcons.js';

export function calculateHuntLoot(animal) {
  if (!animal) return { food: 15, leather: 5, trophyName: 'Trophäe' };
  const spId = animal.species?.id || 'stag';
  const size = animal.genetics?.size || 1.0;
  const tier = animal.tier || 1;

  let baseFood = 20;
  let baseLeather = 6;
  let trophyName = 'Trophäe';

  if (spId === 'stag') {
    baseFood = 25;
    baseLeather = 8;
    trophyName = 'Kronen-Geweih';
  } else if (spId === 'deer') {
    baseFood = 18;
    baseLeather = 6;
    trophyName = 'Hirschhorn';
  } else if (spId === 'wolf') {
    baseFood = 12;
    baseLeather = 10;
    trophyName = 'Wolfszahn';
  } else if (spId === 'fox') {
    baseFood = 8;
    baseLeather = 8;
    trophyName = 'Rotpelz';
  } else if (spId === 'bull' || spId === 'cow') {
    baseFood = 35;
    baseLeather = 14;
    trophyName = 'Rindshorn';
  } else if (spId === 'pig') {
    baseFood = 30;
    baseLeather = 8;
    trophyName = 'Keiler-Hauer';
  } else if (spId === 'sheep') {
    baseFood = 20;
    baseLeather = 10;
    trophyName = 'Wollballen';
  } else if (spId.includes('horse') || spId === 'donkey') {
    baseFood = 25;
    baseLeather = 12;
    trophyName = 'Rosshaar';
  }

  const food = Math.round(baseFood * size * (1 + (tier - 1) * 0.25));
  const leather = Math.round(baseLeather * size * (1 + (tier - 1) * 0.2));

  return { food, leather, trophyName };
}

export class AnimalInteractModal {
  constructor() {
    loadCSS('animal-interact-modal', './src/ui/styles/animalInteractModal.css');
    this.animal = null;
    this.confirmingHunt = false;
    this._build();
  }

  _build() {
    // Header
    const iconEl = el('div', { class: 'aim-header-icon', html: CROWN_MEDALLION_SVG });
    this.headerTitleEl = el('span', { class: 'aim-title', text: 'TIER-BEGEGNUNG' });
    this.headerSubEl = el('span', { class: 'aim-subtitle', text: 'Interaktion mit der Fauna von Emberwild' });
    const titleWrap = el('div', { class: 'aim-title-wrap' }, this.headerTitleEl, this.headerSubEl);
    const headerLeft = el('div', { class: 'aim-header-left' }, iconEl, titleWrap);

    const closeBtn = el('button', {
      class: 'aim-close-btn',
      text: '✕',
      onclick: () => this.close(),
    });
    const headerEl = el('div', { class: 'aim-header' }, headerLeft, closeBtn);

    // Creature Card Components
    this.avatarEl = el('div', { class: 'aim-creature-avatar' });
    this.nameEl = el('span', { class: 'aim-creature-name' });
    this.statusEl = el('span', { class: 'aim-status-line' });
    this.badgesRowEl = el('div', { class: 'aim-badges-row' });

    this.tamenessValEl = el('span', { text: '0 %' });
    this.tamenessFillEl = el('div', { class: 'aim-meter-fill tameness', style: 'width: 0%;' });
    const tamenessMeter = el('div', { class: 'aim-meter' },
      el('div', { class: 'aim-meter-label' },
        el('span', { text: G.t?.('animal_interact.tameness') || 'Zähmung' }),
        this.tamenessValEl
      ),
      el('div', { class: 'aim-meter-bar' }, this.tamenessFillEl)
    );

    this.healthValEl = el('span', { text: '100 / 100' });
    this.healthFillEl = el('div', { class: 'aim-meter-fill health', style: 'width: 100%;' });
    const healthMeter = el('div', { class: 'aim-meter' },
      el('div', { class: 'aim-meter-label' },
        el('span', { text: 'Gesundheit' }),
        this.healthValEl
      ),
      el('div', { class: 'aim-meter-bar' }, this.healthFillEl)
    );

    const metersRow = el('div', { class: 'aim-meters-row' }, tamenessMeter, healthMeter);

    const cardInfo = el('div', { class: 'aim-creature-info' },
      el('div', { class: 'aim-creature-head' }, this.nameEl, this.statusEl),
      this.badgesRowEl,
      metersRow
    );

    this.cardEl = el('div', { class: 'aim-creature-card' }, this.avatarEl, cardInfo);

    // Action Grid Host
    this.actionsHostEl = el('div', { class: 'aim-actions-host' });

    // Modal Assembly
    this.bodyEl = el('div', { class: 'aim-body' }, this.cardEl, this.actionsHostEl);
    this.modalEl = el('div', { class: 'aim-modal' }, headerEl, this.bodyEl);
    this.overlayEl = el('div', { id: 'animal-interact-overlay', class: 'hidden interactive' }, this.modalEl);

    document.body.appendChild(this.overlayEl);

    // ESC closes modal
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'Escape' || e.key === 'Esc') && this.isOpen()) {
        this.close();
      }
    });

    // Close when clicking overlay backdrop
    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) this.close();
    });
  }

  isOpen() {
    return !this.overlayEl.classList.contains('hidden');
  }

  open(animal) {
    if (!animal || !animal.alive) return;
    if (animal.creature) { G.ui.bestiary.show(animal.creature.id); return; }     // eigene Tiere gehören ins Bestiarium, nicht zur Jagd
    this.animal = animal;
    this.confirmingHunt = false;
    this.render();
    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_confirm');
  }

  close() {
    this.overlayEl.classList.add('hidden');
    this.animal = null;
    this.confirmingHunt = false;
  }

  render() {
    const a = this.animal;
    if (!a) return;

    const rDef = ANIMAL_RARITIES[a.rarity] || ANIMAL_RARITIES.common;
    const tDef = ANIMAL_TIERS[a.tier] || ANIMAL_TIERS[1];

    // Titles
    this.headerTitleEl.textContent = (G.t?.('animal_interact.title') || 'TIER-BEGEGNUNG').toUpperCase();
    this.nameEl.textContent = a.name;

    // Status text
    let statusText = G.t?.('animal_interact.status_wild') || 'Friedlich weidendes Wildtier';
    if (a.rider) statusText = G.t?.('animal_interact.status_mount') || 'Aktives Reittier';
    else if (a.isPet) statusText = G.t?.('animal_interact.status_pet') || 'Aktiver Tierbegleiter';
    else if (a.isTamed) statusText = G.t?.('animal_interact.status_tamed') || 'Gezähmter Gefährte';
    this.statusEl.textContent = statusText;

    // Avatar
    this.avatarEl.style.borderColor = rDef.color;
    this.avatarEl.innerHTML = `<span style="font-size: 26px;">${a.species.category === 'predator' ? '🐺' : (a.species.rideable ? '🐎' : '🦌')}</span>`;

    // Badges
    this.badgesRowEl.innerHTML = '';
    const rBadge = el('span', {
      class: 'aim-badge',
      style: `border-color: ${rDef.color}; color: ${rDef.color}; background: rgba(0,0,0,0.6);`,
      text: `${rDef.name}`,
    });
    const tBadge = el('span', {
      class: 'aim-badge',
      style: 'border-color: #ffd87a; color: #ffd87a; background: rgba(0,0,0,0.6);',
      text: `${tDef.shortName}`,
    });
    const catBadge = el('span', {
      class: 'aim-badge',
      style: 'border-color: #7c582c; color: #c9ad7f; background: rgba(0,0,0,0.6);',
      text: a.species.category === 'predator' ? 'Raubtier' : 'Pflanzenfresser',
    });
    this.badgesRowEl.appendChild(rBadge);
    this.badgesRowEl.appendChild(tBadge);
    this.badgesRowEl.appendChild(catBadge);

    // Tameness & Health
    const tamePct = Math.min(100, Math.max(0, Math.round(a.tameness || 0)));
    this.tamenessValEl.textContent = `${tamePct} %`;
    this.tamenessFillEl.style.width = `${tamePct}%`;

    const curHp = Math.max(0, Math.round(a.hp || a.species.baseHp));
    const maxHp = Math.max(1, Math.round(a.maxHp || a.species.baseHp));
    const hpPct = Math.min(100, Math.max(0, Math.round((curHp / maxHp) * 100)));
    this.healthValEl.textContent = `${curHp} / ${maxHp}`;
    this.healthFillEl.style.width = `${hpPct}%`;

    // Actions Host
    this.actionsHostEl.innerHTML = '';

    if (this.confirmingHunt) {
      this._renderHuntConfirmation(a);
    } else {
      this._renderStandardActions(a);
    }
  }

  _renderStandardActions(a) {
    const grid = el('div', { class: 'aim-actions-grid' });

    // 1. Füttern
    const feedCard = el('div', {
      class: 'aim-action-card',
      onclick: () => this.handleFeed(a),
    },
      el('div', { class: 'aim-action-icon', html: ICON_FEED_SVG }),
      el('div', { class: 'aim-action-texts' },
        el('span', { class: 'aim-action-title', text: G.t?.('animal_interact.action_feed') || 'Füttern' }),
        el('span', { class: 'aim-action-desc', text: G.t?.('animal_interact.action_feed_desc') || 'Nahrung anbieten (+25 % Zähmung & Heilung).' })
      )
    );
    grid.appendChild(feedCard);

    // 2. Streicheln
    const petCard = el('div', {
      class: 'aim-action-card',
      onclick: () => this.handlePet(a),
    },
      el('div', { class: 'aim-action-icon', html: ICON_PET_SVG }),
      el('div', { class: 'aim-action-texts' },
        el('span', { class: 'aim-action-title', text: G.t?.('animal_interact.action_pet') || 'Streicheln' }),
        el('span', { class: 'aim-action-desc', text: G.t?.('animal_interact.action_pet_desc') || 'Baut Vertrauen auf (+10 % Zähmung).' })
      )
    );
    grid.appendChild(petCard);

    // 3. Aufsitzen (nur bei Reittieren)
    if (a.species.rideable) {
      const canMount = a.isTamed || (a.tameness >= 75);
      const mountCard = el('div', {
        class: `aim-action-card ${canMount ? '' : 'disabled'}`,
        onclick: () => {
          if (!canMount) return;
          this.close();
          G.animals?.mount?.(a);
        },
      },
        el('div', { class: 'aim-action-icon', html: ICON_MOUNT_SVG }),
        el('div', { class: 'aim-action-texts' },
          el('span', { class: 'aim-action-title', text: G.t?.('animal_interact.action_mount') || 'Aufsitzen' }),
          el('span', { class: 'aim-action-desc', text: canMount ? (G.t?.('animal_interact.action_mount_desc') || 'Auf den Rücken schwingen.') : 'Erfordert Zähmung (mind. 75 %)' })
        )
      );
      grid.appendChild(mountCard);
    }

    // 4. Ins Gestüt überführen (erst ab 100 % Zähmung)
    const isFullyTamed = (a.tameness >= 100) || a.isTamed;
    const curTamePct = Math.min(100, Math.max(0, Math.round(a.tameness || 0)));
    const tameCard = el('div', {
      class: `aim-action-card ${isFullyTamed ? '' : 'disabled'}`,
      onclick: () => {
        if (!isFullyTamed) return;
        this.close();
        G.animals?.transferTamedAnimal?.(a, 'stables');
      },
    },
      el('div', { class: 'aim-action-icon', html: ICON_STABLES_SVG }),
      el('div', { class: 'aim-action-texts' },
        el('span', { class: 'aim-action-title', text: G.t?.('animal_interact.action_tame') || 'Ins Gestüt überführen' }),
        el('span', {
          class: 'aim-action-desc',
          text: isFullyTamed
            ? (G.t?.('animal_interact.action_tame_desc') || 'In die Stallungen für Reitdienst oder Zucht einstellen.')
            : (G.t?.('animal_interact.action_tame_req_full', { pct: curTamePct }) || `Erfordert 100 % Zähmung (Aktuell: ${curTamePct} %)`),
        })
      )
    );
    grid.appendChild(tameCard);

    // 5. Gezielte Jagd
    const huntCard = el('div', {
      class: 'aim-action-card danger-hunt',
      onclick: () => {
        this.confirmingHunt = true;
        this.render();
      },
    },
      el('div', { class: 'aim-action-icon', html: ICON_HUNT_SVG }),
      el('div', { class: 'aim-action-texts' },
        el('span', { class: 'aim-action-title', style: 'color: #ff7675;', text: G.t?.('animal_interact.action_hunt') || 'Gezielte Jagd einleiten' }),
        el('span', { class: 'aim-action-desc', text: G.t?.('animal_interact.action_hunt_desc') || 'Erlegt das Tier für Fleisch & Leder. Erhöht Jagddruck im Umland.' })
      )
    );
    grid.appendChild(huntCard);

    this.actionsHostEl.appendChild(grid);
  }

  _renderHuntConfirmation(a) {
    const loot = calculateHuntLoot(a);

    const confirmView = el('div', { class: 'aim-confirm-view' },
      el('div', { class: 'aim-confirm-head' },
        el('div', { style: 'width: 24px; height: 24px; display: flex;', html: ICON_HUNT_SVG }),
        el('span', { class: 'aim-confirm-title', text: G.t?.('animal_interact.hunt_confirm_title') || 'Jagd bestätigen' })
      ),
      el('span', {
        class: 'aim-confirm-desc',
        text: G.t?.('animal_interact.hunt_confirm_desc') || 'Möchtest du dieses Tier wirklich gezielt erlegen? Raubtiere im Umland wittern den Verlust von Beutetieren.'
      }),
      el('div', { class: 'aim-confirm-yields' },
        el('span', { style: 'font-size: 11px; color: #c9ad7f;', text: 'Erwartete Jagdbeute:' }),
        el('div', { class: 'aim-yield-item' },
          el('div', { style: 'width: 16px; height: 16px; display: flex;', html: ICON_MEAT_SVG }),
          el('span', { text: `+${loot.food} Nahrung` })
        ),
        el('div', { class: 'aim-yield-item' },
          el('div', { style: 'width: 16px; height: 16px; display: flex;', html: ICON_HIDE_SVG }),
          el('span', { text: `+${loot.leather} Leder` })
        ),
        el('span', { style: 'font-size: 11px; color: #a8783e; margin-left: auto;', text: `Trophäe: ${loot.trophyName}` })
      ),
      el('div', { class: 'aim-confirm-actions' },
        el('button', {
          class: 'aim-btn cancel',
          onclick: () => {
            this.confirmingHunt = false;
            this.render();
          },
          text: G.t?.('animal_interact.hunt_btn_cancel') || 'Verschonen',
        }),
        el('button', {
          class: 'aim-btn execute',
          onclick: () => this.executeHunt(a, loot),
          text: `🏹 ${G.t?.('animal_interact.hunt_btn_execute') || 'Erlegen & Ausweiden'}`,
        })
      )
    );

    this.actionsHostEl.appendChild(confirmView);
  }

  handleFeed(a) {
    if (!a || !a.alive) return;

    // Check if food is available (settlement resources or player wallet)
    if (G.settlement?.canAfford?.({ food: 1 })) G.settlement.spendResources({ food: 1 });

    // Visual & Audio effect
    a.play('Eating', { loop: false, fade: 0.15 });
    G.fx?.burst?.('heal', a.pos.x, 0.8, a.pos.z, { count: 12, scale: 0.8 });
    G.audio?.play?.('ui_confirm');

    // Stats
    a.tameness = Math.min(100, (a.tameness || 0) + 25);
    if (a.tameness >= 100) a.isTamed = true;
    a.hp = Math.min(a.maxHp || a.species.baseHp, (a.hp || 0) + 50);

    const toastMsg = G.t?.('animal_interact.toast_fed', { name: a.name }) || `Du hast ${a.name} gefüttert (+25 % Zähmung).`;
    G.ui?.toast?.(toastMsg, 3.0);

    G.events?.emit?.('animal:fed', { animal: a });
    this.render();
  }

  handlePet(a) {
    if (!a || !a.alive) return;

    // Visual reaction
    if (a.actions.Idle_HitReact1 || a.actions.Idle_HitReact2) {
      a.play(a.actions.Idle_HitReact1 ? 'Idle_HitReact1' : 'Idle_HitReact2', { loop: false, fade: 0.1 });
    }
    G.audio?.play?.('quest_step');

    // Stats
    a.tameness = Math.min(100, (a.tameness || 0) + 10);
    if (a.tameness >= 100) a.isTamed = true;

    const toastMsg = G.t?.('animal_interact.toast_petted', { name: a.name }) || `Du hast ${a.name} sanft gestreichelt (+10 % Zähmung).`;
    G.ui?.toast?.(toastMsg, 3.0);

    G.events?.emit?.('animal:petted', { animal: a });
    this.render();
  }

  executeHunt(a, loot) {
    if (!a || !a.alive) return;

    // Audio
    G.audio?.play?.('bow_shot');

    // Settlement Resources
    if (G.settlement?.resources) {
      G.settlement.resources.food = (G.settlement.resources.food || 0) + loot.food;
    }
    if (G.materials) {
      G.materials.scrap = (G.materials.scrap || 0) + Math.max(1, Math.round(loot.leather / 2));
    }

    // Kill animal with death animation and embers
    a.die();
    G.fx?.burst?.('embers', a.pos.x, 0.6, a.pos.z, { count: 16 });

    // Emit event for ecology tracker & quest systems!
    G.events?.emit?.('animal:hunted', {
      animal: a,
      species: a.species,
      category: a.species.category,
      killer: G.player,
      loot,
    });

    const toastMsg = G.t?.('animal_interact.toast_hunted', { food: loot.food, leather: loot.leather }) || `Erfolgreiche Jagd: +${loot.food} Nahrung, +${loot.leather} Leder erbeutet.`;
    G.ui?.toast?.(toastMsg, 3.5);

    this.close();
  }
}
