// Wild Animal Taming & Village Transfer Modal for Emberwild.
// Opens when a player tames a wild creature in the wilderness to decide its destination:
// 1. Stables (Mount) · 2. Bestiarium (Breeding/Genetics) · 3. Settlement Economy (Slaughterhouse/Farms)
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { ANIMAL_RARITIES, ANIMAL_TIERS } from '../entities/animals/defs.js';

export class TamingModal {
  constructor() {
    loadCSS('taming-modal', './src/ui/styles/taming.css');
    this.animal = null;
    this.el = null;
    this._build();
  }

  _build() {
    this.avatarEl = el('div', { class: 'taming-creature-avatar' }, '🐎');
    this.nameEl = el('div', { class: 'taming-creature-name' }, 'Wildtier');
    this.badgesEl = el('div', { class: 'taming-badges' });

    this.cardEl = el('div', { class: 'taming-creature-card' },
      this.avatarEl,
      el('div', { class: 'taming-creature-info' },
        this.nameEl,
        this.badgesEl
      )
    );

    this.optionsGridEl = el('div', { class: 'taming-options-grid' });

    this.modalEl = el('div', { class: 'taming-modal' },
      el('div', { class: 'taming-header' },
        el('h2', {}, '🌿 Wildtier Gezähmt'),
        el('span', {}, 'Emberwatch Zuweisung & Transfer')
      ),
      el('div', { class: 'taming-body' },
        this.cardEl,
        this.optionsGridEl
      )
    );

    this.overlayEl = el('div', { id: 'taming-modal-overlay', class: 'hidden interactive' }, this.modalEl);
    document.body.appendChild(this.overlayEl);

    // Esc closes modal
    window.addEventListener('keydown', (e) => {
      if ((e.key === 'Escape' || e.key === 'Esc') && this.isOpen()) {
        this.close();
      }
    });
  }

  isOpen() {
    return !this.overlayEl.classList.contains('hidden');
  }

  open(animal) {
    if (!animal) return;
    this.animal = animal;
    this.render();
    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_confirm');
  }

  close() {
    this.overlayEl.classList.add('hidden');
    this.animal = null;
  }

  render() {
    const a = this.animal;
    if (!a) return;

    const rDef = ANIMAL_RARITIES[a.rarity] || ANIMAL_RARITIES.common;
    const tDef = ANIMAL_TIERS[a.tier] || ANIMAL_TIERS[1];

    // Avatar icon based on species
    let icon = '🐎';
    if (a.species.id === 'stag' || a.species.id === 'deer') icon = '🦌';
    else if (a.species.id === 'wolf') icon = '🐺';
    else if (a.species.id === 'bull' || a.species.id === 'cow') icon = '🐂';
    else if (a.species.id === 'donkey' || a.species.id === 'alpaca') icon = '🦙';
    else if (a.species.id === 'fox') icon = '🦊';

    this.avatarEl.textContent = icon;
    this.avatarEl.style.borderColor = rDef.color;
    this.nameEl.textContent = a.name;

    // Badges
    this.badgesEl.innerHTML = '';
    this.badgesEl.appendChild(el('span', {
      class: 'taming-badge',
      style: `border-color: ${rDef.color}; color: ${rDef.color}; background: rgba(0,0,0,0.5);`,
    }, `${rDef.icon} ${rDef.name}`));

    this.badgesEl.appendChild(el('span', {
      class: 'taming-badge',
      style: `border-color: #c9ab86; color: #ffd87a; background: rgba(0,0,0,0.5);`,
    }, `${tDef.shortName}`));

    const speedPct = Math.round(((a.species.mountSpeedMul || 1.7) * (1 + (tDef.speedBonus || 0)) * (rDef.speedMul || 1.0) - 1) * 100);
    this.badgesEl.appendChild(el('span', {
      class: 'taming-badge',
      style: `border-color: #5599dd; color: #88c2ff; background: rgba(0,0,0,0.5);`,
    }, `+${speedPct}% Reittempo`));

    // Options Grid
    this.optionsGridEl.innerHTML = '';

    // OPTION 1: STABLES / MOUNT
    const canRide = !!a.species.rideable;
    const stablesActions = el('div', { class: 'taming-actions' });
    stablesActions.appendChild(el('button', {
      class: 'taming-btn',
      onclick: () => {
        G.animals?.transferTamedAnimal?.(a, 'stables');
        this.close();
      },
    }, 'In Ställe einstellen'));

    if (canRide) {
      stablesActions.appendChild(el('button', {
        class: 'taming-btn primary',
        onclick: () => {
          G.animals?.transferTamedAnimal?.(a, 'stables', { mountNow: true });
          this.close();
        },
      }, '🐎 Sofort aufsitzen'));
    }

    const opt1 = el('div', { class: 'taming-option-card' },
      el('div', { class: 'taming-option-icon' }, '🏇'),
      el('div', { class: 'taming-option-title' }, 'Als Reittier registrieren'),
      el('div', { class: 'taming-option-desc' },
        canRide
          ? 'Zieht dauerhaft in die Ställe von Emberwatch ein. Kann gesattelt, ausgerüstet und jederzeit bestiegen werden.'
          : 'Zieht als gezähmtes Tier in die Ställe ein und schützt das Gehege.'
      ),
      el('div', { class: 'taming-option-yield' }, `Platzhalter in Ställen frei · ${rDef.bagSlots} Satteltaschen-Slots`),
      stablesActions
    );

    // OPTION 2: BREEDING / BESTIARIUM
    const opt2 = el('div', { class: 'taming-option-card' },
      el('div', { class: 'taming-option-icon' }, '🧬'),
      el('div', { class: 'taming-option-title' }, 'Zur Zucht ins Bestiarium'),
      el('div', { class: 'taming-option-desc' },
        'Wird dem Zuchtlabor überstellt. Seine Gene, Attribute und Naturmutationen stehen für neue Generationen zur Verfügung.'
      ),
      el('div', { class: 'taming-option-yield' }, `Gen 1 Zuchttier · Kraft: ${Math.round((a.genetics?.strength || 1) * 100)}%`),
      el('div', { class: 'taming-actions' },
        el('button', {
          class: 'taming-btn primary',
          onclick: () => {
            G.animals?.transferTamedAnimal?.(a, 'breeding');
            this.close();
          },
        }, '🧬 Dem Bestiarium zuführen')
      )
    );

    // OPTION 3: VILLAGE ECONOMY / SLAUGHTERHOUSE
    const rMul = rDef.speedMul || 1.0;
    const goldYield = Math.round(100 * a.tier * rMul);
    const essenceYield = Math.round(50 * a.tier * rMul);

    const opt3 = el('div', { class: 'taming-option-card' },
      el('div', { class: 'taming-option-icon' }, '🥩'),
      el('div', { class: 'taming-option-title' }, 'Dorfwirtschaft & Höfe'),
      el('div', { class: 'taming-option-desc' },
        'Wird dem Schlachthof und den Handwerkerhöfen übergeben für wertvolle Fleischvorräte, Leder und Siedlungsgold.'
      ),
      el('div', { class: 'taming-option-yield' }, `+${goldYield} 🪙 Gold · +${essenceYield} 🌿 Essenz · +Fleisch & Leder`),
      el('div', { class: 'taming-actions' },
        el('button', {
          class: 'taming-btn',
          style: 'border-color: #aa4422; color: #ffbb99;',
          onclick: () => {
            G.animals?.transferTamedAnimal?.(a, 'slaughterhouse');
            this.close();
          },
        }, '🥩 Wirtschaft zuführen')
      )
    );

    this.optionsGridEl.appendChild(opt1);
    this.optionsGridEl.appendChild(opt2);
    this.optionsGridEl.appendChild(opt3);
  }
}

