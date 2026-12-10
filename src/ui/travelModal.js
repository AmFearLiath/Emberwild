/**
 * src/ui/travelModal.js
 * 
 * Emberwild Travel Planner & Expedition Dispatcher (Macro-to-Micro Transition).
 * Manages travel planning from the current province to any active destination on Ardun:
 * - 3 Travel Modes: Marsch zu Fuß (Trek), Im Reitsattel (Mount-Expedition), Schrein-Resonanz (Portal-Sprung).
 * - Live distance & route calculation.
 * - Resource validation (Proviant / Gold / Flammen-Essenz).
 * - Cinematic camera fly-in & transition into the target zone.
 */

import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { provinceNode } from '../data/provinceNodes.js';

export class TravelModalUI {
  constructor() {
    this.targetProvince = null;
    this.selectedMode = 'mount'; // 'foot' | 'mount' | 'portal'
    this.isOpenState = false;
  }

  init() {
    loadCSS('travel-modal', './src/ui/styles/travel.css?v=46');
    this._buildDOM();
  }

  _buildDOM() {
    this.overlayEl = el('div', { id: 'travel-modal-overlay', class: 'hidden' });

    // Header
    const title = el('div', { class: 'tm-title' }, 'Reise-Expedition planen');
    const subtitle = el('div', { class: 'tm-subtitle' }, 'Wähle Reisemodus und bereite den Aufbruch vor');
    const closeBtn = el('button', { class: 'tm-close', text: '×', onclick: () => this.close() });
    const header = el('div', { class: 'tm-header' },
      el('div', { class: 'tm-title-box' }, title, subtitle),
      closeBtn
    );

    // Route Banner
    this.sourceNameEl = el('div', { class: 'tm-rn-name' }, 'Hallstein');
    this.destNameEl = el('div', { class: 'tm-rn-name' }, 'Zielprovinz');
    this.distPillEl = el('div', { class: 'tm-route-dist' }, '34 Legen');

    const routeBanner = el('div', { class: 'tm-route-banner' },
      el('div', { class: 'tm-route-node' },
        el('div', { class: 'tm-rn-label' }, 'Startpunkt'),
        this.sourceNameEl
      ),
      el('div', { class: 'tm-route-middle' },
        this.distPillEl,
        el('div', { class: 'tm-route-arrow' }, '➔')
      ),
      el('div', { class: 'tm-route-node tm-rn-dest' },
        el('div', { class: 'tm-rn-label' }, 'Reiseziel'),
        this.destNameEl
      )
    );

    // Modes List Container
    this.modesContainerEl = el('div', { class: 'tm-modes-grid' });

    const body = el('div', { class: 'tm-body' },
      el('div', { class: 'tm-section-label' }, 'Verfügbare Reise-Methoden'),
      this.modesContainerEl
    );

    // Footer
    this.goldPillEl = el('div', { class: 'tm-res-pill' }, 'Gold: <b>0</b>');
    this.essencePillEl = el('div', { class: 'tm-res-pill' }, 'Essenz: <b>0</b>');
    const summary = el('div', { class: 'tm-resources-summary' }, this.goldPillEl, this.essencePillEl);

    const cancelBtn = el('button', { class: 'tm-btn-cancel', text: 'Abbrechen', onclick: () => this.close() });
    this.confirmBtnEl = el('button', { class: 'tm-btn-confirm', text: 'Expedition starten', onclick: () => this.confirmTravel() });
    const actions = el('div', { class: 'tm-actions' }, cancelBtn, this.confirmBtnEl);

    const footer = el('div', { class: 'tm-footer' }, summary, actions);

    const win = el('div', { class: 'tm-window' }, header, routeBanner, body, footer);
    this.overlayEl.appendChild(win);
    document.body.appendChild(this.overlayEl);

    // Close on backdrop click
    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) this.close();
    });
  }

  isOpen() {
    return this.isOpenState;
  }

  open(targetProvince) {
    if (!targetProvince) return;
    this.targetProvince = targetProvince;
    this.isOpenState = true;

    // Get current player location
    const currentLoc = G.playerZone || {
      id: 1,
      name: 'Die Wendelauen',
      hub: 'Hallstein',
      pole: [386, 150]
    };

    // Calculate distance
    const startPole = currentLoc.pole || [386, 150];
    const targetPole = targetProvince.pole || [startPole[0] + 50, startPole[1] + 50];
    const distEuclid = Math.hypot(targetPole[0] - startPole[0], targetPole[1] - startPole[1]);
    const distanceLegen = Math.max(12, Math.round(distEuclid * 0.45));

    // Update Route Banner
    this.sourceNameEl.textContent = currentLoc.hub || currentLoc.name;
    this.destNameEl.textContent = targetProvince.name;
    this.distPillEl.textContent = `${distanceLegen} Legen (~${Math.round(distanceLegen * 1.6)} km)`;

    // Check Player Resources
    const playerGold = G.settlement?.resources?.gold ?? 150;
    const playerEssence = G.settlement?.resources?.essence ?? 2;
    this.goldPillEl.innerHTML = `Gold: <b>${playerGold}</b>`;
    this.essencePillEl.innerHTML = `Flammen-Essenz: <b>${playerEssence}</b>`;

    // Check Mount
    const activeMount = G.animals?.activeMount;
    const mountName = activeMount?.speciesName || 'Edles Reitross';
    const hasMount = !!activeMount || (G.settlement?.buildings?.stable?.level > 0);

    // If player has a mount, select mount mode by default, otherwise foot
    this.selectedMode = hasMount ? 'mount' : 'foot';

    // Highlight route on World Map
    G.ui?.worldMap?.setPlannedRoute?.(targetProvince);

    // Render Mode Cards
    this._renderModes({
      distanceLegen,
      playerGold,
      playerEssence,
      hasMount,
      mountName,
      shrineCleansed: provinceNode(targetProvince).state === 'ringing'
    });

    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_open');
  }

  _renderModes({ distanceLegen, playerGold, playerEssence, hasMount, mountName, shrineCleansed }) {
    this.modesContainerEl.innerHTML = '';

    const modes = [
      {
        id: 'foot',
        icon: '🥾',
        title: 'Marsch zu Fuß (Wander-Trek)',
        sub: `Dauer: ~${Math.round(distanceLegen * 0.55)} Min. · Erfordert Ausdauer & Rationen`,
        costText: '15 Gold',
        costAffordable: playerGold >= 15,
        badge: 'Standard',
        badgeClass: '',
        disabled: false,
        goldCost: 15,
        essenceCost: 0,
      },
      {
        id: 'mount',
        icon: '🐎',
        title: `Im Reitsattel (${mountName})`,
        sub: `Dauer: ~${Math.round(distanceLegen * 0.28)} Min. · +75% Tempo & Flucht-Vorteil`,
        costText: '10 Gold',
        costAffordable: playerGold >= 10,
        badge: hasMount ? '+75% Tempo' : 'Kein Reittier',
        badgeClass: hasMount ? '' : 'amber',
        disabled: !hasMount,
        goldCost: 10,
        essenceCost: 0,
      },
      {
        id: 'portal',
        icon: '✦',
        title: 'Knoten-Resonanz (Portal-Sprung)',
        sub: shrineCleansed ? 'Sofort zum klingenden Knoten der Provinz' : 'Erfordert einen klingenden Knoten oder 1 Flammen-Essenz',
        costText: '1 Flammen-Essenz',
        costAffordable: playerEssence >= 1,
        badge: 'Sofort (0s)',
        badgeClass: 'amber',
        disabled: !shrineCleansed && playerEssence < 1,
        goldCost: 0,
        essenceCost: 1,
      }
    ];

    modes.forEach(m => {
      const isSelected = this.selectedMode === m.id;
      const card = el('div', {
        class: `tm-mode-card ${isSelected ? 'selected' : ''} ${m.disabled ? 'disabled' : ''}`,
        onclick: () => {
          if (m.disabled) return;
          this.selectedMode = m.id;
          this._updateSelection(modes);
          G.audio?.play?.('ui_toggle');
        }
      },
        el('div', { class: 'tm-mc-left' },
          el('div', { class: 'tm-mc-icon' }, m.icon),
          el('div', { class: 'tm-mc-info' },
            el('div', { class: 'tm-mc-title' }, m.title),
            el('div', { class: 'tm-mc-sub' }, m.sub)
          )
        ),
        el('div', { class: 'tm-mc-right' },
          el('div', { class: `tm-mc-cost ${m.costAffordable ? '' : 'unaffordable'}` }, m.costText),
          el('div', { class: `tm-mc-badge ${m.badgeClass}` }, m.badge)
        )
      );
      this.modesContainerEl.appendChild(card);
    });

    this._updateConfirmButton(modes);
  }

  _updateSelection(modes) {
    const cards = this.modesContainerEl.querySelectorAll('.tm-mode-card');
    cards.forEach((c, idx) => {
      c.classList.toggle('selected', modes[idx].id === this.selectedMode);
    });
    this._updateConfirmButton(modes);
  }

  _updateConfirmButton(modes) {
    const activeDef = modes.find(m => m.id === this.selectedMode);
    if (!activeDef) return;

    const canAfford = activeDef.costAffordable && !activeDef.disabled;
    this.confirmBtnEl.disabled = !canAfford;

    if (this.selectedMode === 'portal') {
      this.confirmBtnEl.textContent = 'Portal durchschreiten';
    } else if (this.selectedMode === 'mount') {
      this.confirmBtnEl.textContent = 'Aufsitzen & Aufbrechen';
    } else {
      this.confirmBtnEl.textContent = 'Expedition starten';
    }
  }

  close() {
    this.isOpenState = false;
    this.overlayEl.classList.add('hidden');
    G.ui?.worldMap?.setPlannedRoute?.(null);
    G.audio?.play?.('ui_close');
  }

  confirmTravel() {
    if (!this.targetProvince) return;
    const p = this.targetProvince;

    // Deduct cost
    if (this.selectedMode === 'portal') {
      if (G.settlement?.resources?.essence >= 1) {
        G.settlement.resources.essence -= 1;
      }
    } else if (this.selectedMode === 'mount') {
      if (G.settlement?.resources?.gold >= 10) {
        G.settlement.resources.gold -= 10;
      }
    } else {
      if (G.settlement?.resources?.gold >= 15) {
        G.settlement.resources.gold -= 15;
      }
    }

    this.close();

    // Trigger World Map cinematic camera fly-in into the destination
    G.ui?.worldMap?.startTravelTransition?.(p, this.selectedMode, () => {
      // Update Player Zone
      G.playerZone = {
        id: p.id,
        name: p.fullName || p.name,
        stateName: p.stateName,
        hub: p.burg?.name || `${p.name}-Zuflucht`,
        pole: p.pole,
        dangerLevel: p.dangerLevel,
        biome: p.biome,
        biomeName: p.biomeName,
        shrine: p.shrine,
        resources: p.resources,
      };

      if (G.character) {
        G.character.playerZone = G.playerZone;
        G.save?.write?.('character');
      }

      // Seamlessly switch 3D World under the Veil
      if (p.id === 1) {
        G.world?.load?.('town', { silent: true, force: true });
      } else {
        G.world?.load?.('province', { province: p, seed: String(p.id * 8941 + 103), silent: true, force: true });
      }

      // Play departure sound
      G.audio?.play?.(this.selectedMode === 'portal' ? 'portal_cast' : 'ui_confirm');

      // Grand arrival banner on screen as the veil disperses
      setTimeout(() => {
        G.ui?.banner?.(
          p.fullName || p.name,
          `${p.stateName} · ${provinceNode(p).name}`
        );

        G.ui?.toast?.(
          `Expedition erfolgreich! Du hast ${p.name} (${p.biomeName}, Gefahr ★${p.dangerLevel}) erreicht.`
        );
      }, 400);
    });
  }
}

