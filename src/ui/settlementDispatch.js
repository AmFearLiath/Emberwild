// Unified, Transparent, Zero-Obstruction Settlement Dispatch & Incident Notices.
// Routes guild dispatches and council decrees cleanly through the floating Herald (G.ui.notify)
// so NO opaque windows ever cover the minimap or obstruct combat vision.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';

function interpolate(str, vars) {
  let out = String(str || '');
  for (const [k, v] of Object.entries(vars || {})) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

export class SettlementDispatch {
  constructor() {
    this.containerEl = null;
    this.activeCards = [];
  }

  init() {
    G.settlementDispatch = this;
  }

  /**
   * Present an official minor incident report as a transparent floating Herald notice.
   */
  showIncident(data = {}) {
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

    const tagText = success
      ? t('settlement_crises.dispatch_tag_defended', 'Zunftbericht · Abgewehrt')
      : t('settlement_crises.dispatch_tag_breached', 'Sicherheits-Alarm · Durchbrochen');

    const rawScore = t('settlement_crises.dispatch_score_label', 'Abwehrwert: {score} (Bedarf: {req})', {
      score,
      req: requiredDefense,
    });
    const scoreText = interpolate(rawScore, { score, req: requiredDefense });

    const quotePart = quote ? `${speakerName ? `${speakerName}: ` : ''}${quote}` : '';
    const detailText = [buildingName, scoreText, quotePart].filter(Boolean).join(' · ');

    const gains = success && rewardXp > 0
      ? [{ value: rewardXp, label: t('settlement_crises.dispatch_reward_workers', 'XP Handwerker') }]
      : [];

    if (G.ui?.notify) {
      G.ui.notify({
        kind: success ? 'town' : 'danger',
        kicker: tagText,
        title: incidentName || buildingName || 'Siedlungsbericht',
        text: !success && penaltyParts.length ? `${detailText} (${penaltyParts.join(', ')})` : detailText,
        gains,
        dur: 4.8,
        key: `dispatch:${buildingName}:${incidentName}`,
      });
    } else if (G.ui?.toast) {
      G.ui.toast(`${tagText}: ${incidentName || buildingName} — ${scoreText}`, 4.2);
    }

    G.audio?.play?.(success ? 'quest_step' : 'ui_error');
  }

  /**
   * Present the resolution decree of a major council dilemma via the transparent Herald.
   */
  showMajorCrisisOutcome(crisisName, optionType, outcomeText, extraInfo = '') {
    const tagText = t('settlement_crises.dispatch_tag_council', 'Rats-Dekret · Vollstreckt');
    const fullText = [outcomeText, extraInfo].filter(Boolean).join(' · ');

    if (G.ui?.notify) {
      G.ui.notify({
        kind: 'town',
        kicker: tagText,
        title: crisisName || 'Ratsbeschluss',
        text: fullText,
        dur: 5.2,
        key: `decree:${crisisName}`,
      });
    } else if (G.ui?.toast) {
      G.ui.toast(`${tagText}: ${crisisName} — ${fullText}`, 4.5);
    }
    G.audio?.play?.('quest_step');
  }
}
