// Council Crisis Dilemma Modal UI for Emberwild.
// Displays high-stakes settlement emergencies with 3 distinct pathways:
// 1. Resource Dispatch (Guaranteed defense, costs materials)
// 2. Guild Venture (Master-led risk/reward, high XP payout)
// 3. Heroic Sortie (Immediate elite combat outside town gates)
// 100% localized via i18n, zero-emoji compliant.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { el, loadCSS } from './dom.js';
import { getMajorCrisisText, calculateMasterCrisisChance } from '../worldsys/settlementCrises.js?v=76';

export class CrisisModal {
  constructor() {
    this.overlayEl = null;
    this.activeCrisis = null;
    this.isOpen = false;
  }

  init() {
    loadCSS('crisis-modal', './src/ui/styles/crisisModal.css?v=76');
    this._buildDOM();
    G.crisisModal = this;

    G.ui?.register?.('crisis', {
      el: this.overlayEl,
      modal: true,
      pauses: false,
      escClose: true,
      onOpen: (crisis) => this.open(crisis),
      onClose: () => this.close(),
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
  }

  _buildDOM() {
    this.overlayEl = el('div', { id: 'crisis-modal-overlay', class: 'hidden interactive' });
    this.overlayEl.style.display = 'none';

    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) this.close();
    });

    this.modalBox = el('div', { class: 'cm-modal interactive' });

    // Header
    this.titleEl = el('div', { class: 'cm-title' }, t('settlement_crises.modal_title', 'Rats-Depesche: Notlage über Emberwatch'));
    this.subtitleEl = el('div', { class: 'cm-subtitle' }, t('settlement_crises.modal_subtitle', 'Strategische Lagebesprechung im Ratssaal'));
    const closeBtn = el('button', {
      class: 'cm-close',
      onclick: () => this.close(),
    }, '✕');

    const header = el('div', { class: 'cm-header' }, [
      el('div', { class: 'cm-title-box' }, [this.titleEl, this.subtitleEl]),
      closeBtn,
    ]);

    // Body
    this.bodyEl = el('div', { class: 'cm-body' });

    this.modalBox.appendChild(header);
    this.modalBox.appendChild(this.bodyEl);
    this.overlayEl.appendChild(this.modalBox);
    document.body.appendChild(this.overlayEl);
  }

  open(crisisDef) {
    if (!crisisDef) return;
    this.activeCrisis = crisisDef;
    this.isOpen = true;
    this.overlayEl.classList.remove('hidden');
    this.overlayEl.style.display = 'flex';
    this._render();
    G.audio?.play?.('ui_open');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.overlayEl.classList.add('hidden');
    this.overlayEl.style.display = 'none';
    this.activeCrisis = null;
    G.audio?.play?.('ui_close');
  }

  _render() {
    this.bodyEl.innerHTML = '';
    const crisis = this.activeCrisis;
    if (!crisis) return;

    const sm = G.worldsys?.settlement;
    const texts = getMajorCrisisText(crisis);
    if (!texts) return;

    this.titleEl.textContent = texts.name;

    // 1. Narrative Box
    const speakerLabel = t('settlement_crises.modal_speaker_label', 'Berichterstatter:');
    const narrativeBox = el('div', { class: 'cm-narrative-box' }, [
      el('div', { class: 'cm-speaker' }, `${speakerLabel} ${texts.speaker}`),
      el('div', { class: 'cm-desc' }, texts.desc),
    ]);
    this.bodyEl.appendChild(narrativeBox);

    // 2. Options Grid
    const optionsGrid = el('div', { class: 'cm-options-grid' });

    // Option 1: Resource Expenditure
    const resOpt = crisis.optionResource;
    const canAffordRes = sm ? sm.canAfford(resOpt.cost) : false;
    const costParts = [];
    if (resOpt.cost) {
      for (const [res, amt] of Object.entries(resOpt.cost)) {
        const resLabel = t(`settlement.${res}`, res);
        costParts.push(`${amt} ${resLabel}`);
      }
    }

    const cardRes = el('div', { class: 'cm-option-card' }, [
      el('div', {}, [
        el('div', { class: 'cm-option-badge cm-badge-res' }, t('settlement_crises.opt_badge_res', 'Ratsbeschluss (Garantiert)')),
        el('div', { class: 'cm-option-title' }, texts.optResLabel),
        el('div', { class: 'cm-option-desc' }, texts.optResDesc),
      ]),
      el('div', {}, [
        el('div', { class: 'cm-option-meta' }, [
          el('div', { style: 'font-size: 11px; color: #baa48a;' }, t('settlement_crises.cost_label', 'Kosten:')),
          el('div', { class: `cm-meta-cost ${canAffordRes ? '' : 'missing'}` }, costParts.join(' · ')),
        ]),
        el('button', {
          class: 'cm-option-btn cm-btn-res',
          disabled: !canAffordRes,
          onclick: () => this._chooseOption('resource'),
        }, t('settlement_crises.btn_choose_res', 'Ressourcen bereitstellen')),
      ]),
    ]);
    optionsGrid.appendChild(cardRes);

    // Option 2: Master Leadership
    const masterData = calculateMasterCrisisChance(sm, crisis);
    const cardMas = el('div', { class: 'cm-option-card' }, [
      el('div', {}, [
        el('div', { class: 'cm-option-badge cm-badge-mas' }, t('settlement_crises.opt_badge_mas', 'Zunft-Wagnis (Risiko & XP)')),
        el('div', { class: 'cm-option-title' }, texts.optMasLabel),
        el('div', { class: 'cm-option-desc' }, texts.optMasDesc),
      ]),
      el('div', {}, [
        el('div', { class: 'cm-option-meta' }, [
          el('div', { style: 'font-size: 11px; color: #baa48a;' }, t('settlement_crises.chance_tooltip', 'Basiert auf Ausbaustufen und Meisterrängen:')),
          el('div', { class: 'cm-meta-chance' }, t('settlement_crises.chance_label', { pct: masterData.chancePct })),
        ]),
        el('button', {
          class: 'cm-option-btn cm-btn-mas',
          onclick: () => this._chooseOption('master', masterData),
        }, t('settlement_crises.btn_choose_mas', 'Meistern die Führung übertragen')),
      ]),
    ]);
    optionsGrid.appendChild(cardMas);

    // Option 3: Hero Combat
    const cardCom = el('div', { class: 'cm-option-card' }, [
      el('div', {}, [
        el('div', { class: 'cm-option-badge cm-badge-com' }, t('settlement_crises.opt_badge_com', 'Heldeneinsatz (Kampf)')),
        el('div', { class: 'cm-option-title' }, texts.optComLabel),
        el('div', { class: 'cm-option-desc' }, texts.optComDesc),
      ]),
      el('div', {}, [
        el('div', { class: 'cm-option-meta' }, [
          el('div', { style: 'font-size: 11px; color: #baa48a;' }, t('settlement_crises.modal_threat_label', 'Lagebericht:')),
          el('div', { style: 'color: #ff9080; font-weight: 600;' }, texts.combatTitle),
        ]),
        el('button', {
          class: 'cm-option-btn cm-btn-com',
          onclick: () => this._chooseOption('combat'),
        }, t('settlement_crises.btn_choose_com', 'Zu den Waffen eilen')),
      ]),
    ]);
    optionsGrid.appendChild(cardCom);

    this.bodyEl.appendChild(optionsGrid);
  }

  _chooseOption(optionType, extraData = null) {
    const sm = G.worldsys?.settlement;
    const crisis = this.activeCrisis;
    if (!crisis || !sm) return;

    this.close();
    sm.resolveMajorCrisis(crisis, optionType, extraData);
  }
}
