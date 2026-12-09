// Prestigious Settlement Dispatch & Incident Report UI for Emberwild.
// Replaces brief toasts with parchment guild decrees and master reports.
// 100% localized through i18n, zero-emoji compliant.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { t } from '../core/i18n.js';
import { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';

export class SettlementDispatch {
  constructor() {
    this.containerEl = null;
    this.activeCards = [];
  }

  init() {
    loadCSS('settlement-dispatch', './src/ui/styles/settlementDispatch.css?v=77');
    this.containerEl = el('div', { id: 'settlement-dispatch-container' });
    document.body.appendChild(this.containerEl);
    G.settlementDispatch = this;
  }

  /**
   * Present an official minor incident report from a guild master or workshop defender.
   */
  showIncident(data) {
    if (!this.containerEl) return;

    const {
      buildingName = '',
      incidentName = '',
      success = false,
      score = 0,
      requiredDefense = 0,
      speakerName = '',
      quote = '',
      rewardXp = 0,
      penaltyParts = [],
    } = data;

    const duration = SETTLEMENT_BALANCE?.crises?.dispatchDisplayTime ?? 8.0;

    // SVG Shield sigil
    const sigilSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sigilSvg.setAttribute('viewBox', '0 0 24 24');
    sigilSvg.setAttribute('class', 'sd-sigil');
    sigilSvg.setAttribute('fill', 'none');
    sigilSvg.setAttribute('stroke', 'currentColor');
    sigilSvg.setAttribute('stroke-width', '2');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z');
    sigilSvg.appendChild(path);

    const tagClass = success ? 'success' : 'failure';
    const tagText = success
      ? t('settlement_crises.dispatch_tag_defended', 'Zunftbericht: Abgewehrt')
      : t('settlement_crises.dispatch_tag_breached', 'Sicherheits-Alarm: Durchbrochen');

    // Header
    const closeBtn = el('button', { class: 'sd-close' }, '✕');
    const headerEl = el('div', { class: 'sd-header' }, [
      el('div', { class: 'sd-header-left' }, [sigilSvg, el('span', { class: `sd-tag ${tagClass}` }, tagText)]),
      closeBtn,
    ]);

    // Body
    const buildingEl = el('div', { class: 'sd-building-name' }, buildingName);
    const titleEl = el('div', { class: 'sd-incident-title' }, incidentName);

    const children = [headerEl, buildingEl, titleEl];

    // Quote box if quote is available
    if (quote) {
      children.push(
        el('div', { class: 'sd-quote-box' }, [
          speakerName ? el('div', { class: 'sd-speaker' }, speakerName) : null,
          el('div', { class: 'sd-quote-text' }, quote),
        ].filter(Boolean))
      );
    }

    // Outcome bar
    const scoreText = t('settlement_crises.dispatch_score_label', 'Abwehrwert: {score} (Bedarf: {req})', {
      score,
      req: requiredDefense,
    });

    const rewardEl = success
      ? el('div', { class: 'sd-reward-val' }, `+${rewardXp} XP (${t('settlement_crises.dispatch_reward_workers', 'Handwerker')})`)
      : el('div', { class: 'sd-loss-val' }, penaltyParts.length > 0 ? penaltyParts.join(' · ') : t('settlement_crises.dispatch_loss_generic', 'Materialverlust'));

    const outcomeBar = el('div', { class: 'sd-outcome-bar' }, [
      el('div', { class: 'sd-score-info' }, [el('span', { class: 'sd-score-val' }, scoreText)]),
      rewardEl,
    ]);
    children.push(outcomeBar);

    // Progress bar for countdown
    const progressBar = el('div', { class: 'sd-progress' });
    progressBar.style.animationDuration = `${duration}s`;
    children.push(progressBar);

    const card = el('div', { class: 'sd-card' }, children);

    // Dismiss handlers
    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      card.classList.add('out');
      setTimeout(() => {
        if (card.parentNode) card.remove();
        this.activeCards = this.activeCards.filter((c) => c !== card);
      }, 350);
    };

    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, duration * 1000);

    // Limit active cards to maximum 2 simultaneously
    if (this.activeCards.length >= 2) {
      const oldest = this.activeCards.shift();
      oldest?.remove?.();
    }

    this.activeCards.push(card);
    this.containerEl.appendChild(card);
    G.audio?.play?.(success ? 'quest_step' : 'ui_error');
  }

  /**
   * Present the resolution decree of a major council dilemma.
   */
  showMajorCrisisOutcome(crisisName, optionType, outcomeText, extraInfo = '') {
    if (!this.containerEl) return;

    const duration = (SETTLEMENT_BALANCE?.crises?.dispatchDisplayTime ?? 8.0) + 1.5;

    const sigilSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sigilSvg.setAttribute('viewBox', '0 0 24 24');
    sigilSvg.setAttribute('class', 'sd-sigil');
    sigilSvg.setAttribute('fill', 'none');
    sigilSvg.setAttribute('stroke', 'currentColor');
    sigilSvg.setAttribute('stroke-width', '2');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z');
    sigilSvg.appendChild(path);

    const tagText = t('settlement_crises.dispatch_tag_council', 'Rats-Dekret: Vollstreckt');

    const closeBtn = el('button', { class: 'sd-close' }, '✕');
    const headerEl = el('div', { class: 'sd-header' }, [
      el('div', { class: 'sd-header-left' }, [sigilSvg, el('span', { class: 'sd-tag success' }, tagText)]),
      closeBtn,
    ]);

    const titleEl = el('div', { class: 'sd-incident-title' }, crisisName);
    const descEl = el('div', { class: 'sd-quote-text', style: 'margin: 6px 0 10px 0; color: #f5eedf;' }, outcomeText);

    const children = [headerEl, titleEl, descEl];

    if (extraInfo) {
      children.push(
        el('div', { class: 'sd-outcome-bar' }, [
          el('div', { class: 'sd-score-info' }, extraInfo),
        ])
      );
    }

    const progressBar = el('div', { class: 'sd-progress' });
    progressBar.style.animationDuration = `${duration}s`;
    children.push(progressBar);

    const card = el('div', { class: 'sd-card' }, children);

    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      card.classList.add('out');
      setTimeout(() => {
        if (card.parentNode) card.remove();
        this.activeCards = this.activeCards.filter((c) => c !== card);
      }, 350);
    };

    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, duration * 1000);

    if (this.activeCards.length >= 2) {
      const oldest = this.activeCards.shift();
      oldest?.remove?.();
    }

    this.activeCards.push(card);
    this.containerEl.appendChild(card);
    G.audio?.play?.('loot_drop_rare');
  }

  /**
   * Present an official guild decree celebrating the completion of a masterpiece and promotion to master.
   */
  showMasterpieceCompletion(artisanName, buildingName, masterpieceName, quote, bonusText = '') {
    if (!this.containerEl) return;

    const duration = (SETTLEMENT_BALANCE?.crises?.dispatchDisplayTime ?? 8.0) + 2.0;

    const sigilSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sigilSvg.setAttribute('viewBox', '0 0 24 24');
    sigilSvg.setAttribute('class', 'sd-sigil');
    sigilSvg.setAttribute('fill', 'none');
    sigilSvg.setAttribute('stroke', 'currentColor');
    sigilSvg.setAttribute('stroke-width', '2');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z');
    sigilSvg.appendChild(path);

    const tagText = t('settlement_masterpieces.dispatch_tag', 'Zunftbrief: Meisterprüfung Bestanden');

    const closeBtn = el('button', { class: 'sd-close' }, '✕');
    const headerEl = el('div', { class: 'sd-header' }, [
      el('div', { class: 'sd-header-left' }, [sigilSvg, el('span', { class: 'sd-tag success' }, tagText)]),
      closeBtn,
    ]);

    const buildingEl = el('div', { class: 'sd-building-name' }, buildingName);
    const titleEl = el('div', { class: 'sd-incident-title' }, t('settlement_masterpieces.dispatch_title', {
      name: artisanName,
      masterpiece: masterpieceName,
    }));

    const children = [headerEl, buildingEl, titleEl];

    if (quote) {
      children.push(
        el('div', { class: 'sd-quote-box' }, [
          el('div', { class: 'sd-speaker' }, t('settlement_masterpieces.master_oath_label', 'Meistereid von {name}:', { name: artisanName })),
          el('div', { class: 'sd-quote-text' }, quote),
        ])
      );
    }

    const outcomeBar = el('div', { class: 'sd-outcome-bar' }, [
      el('div', { class: 'sd-score-info' }, [el('span', { class: 'sd-reward-val' }, t('settlement_masterpieces.master_promoted_status', 'Rang 3: Zunftmeister (+65% Ertrag)'))]),
      bonusText ? el('div', { class: 'sd-reward-val' }, bonusText) : null,
    ].filter(Boolean));
    children.push(outcomeBar);

    const progressBar = el('div', { class: 'sd-progress' });
    progressBar.style.animationDuration = `${duration}s`;
    children.push(progressBar);

    const card = el('div', { class: 'sd-card' }, children);

    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      card.classList.add('out');
      setTimeout(() => {
        if (card.parentNode) card.remove();
        this.activeCards = this.activeCards.filter((c) => c !== card);
      }, 350);
    };

    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, duration * 1000);

    if (this.activeCards.length >= 2) {
      const oldest = this.activeCards.shift();
      oldest?.remove?.();
    }

    this.activeCards.push(card);
    this.containerEl.appendChild(card);
    G.audio?.play?.('loot_drop_rare');
  }
}
