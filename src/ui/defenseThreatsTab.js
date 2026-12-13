// Defense Threats Tab (Bedrohungen & Das Lagezentrum des Asche-Direktors) for Emberwild ("The Crown").
// Fully localized, zero-emoji compliant, backed by real game engine state and formulas.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { el } from './dom.js';
import { bindCrownTooltip } from './settlementPanel.js';
import {
  getThreats,
  getThreatById,
  calculateThreatsMetrics,
  executeThreatCountermeasure,
} from '../worldsys/settlementDefense.js';
import {
  KPI_SHIELD_SVG,
  DEFENSE_STATUS_ALERT_SVG,
  DEFENSE_PAW_SVG,
  DEFENSE_SWORDS_SVG,
  DEFENSE_SKULL_SVG,
  DEFENSE_SCALES_SVG,
  DEFENSE_SPYGLASS_SVG,
  DEFENSE_DOG_SVG,
  DEFENSE_TRAP_SVG,
  DEFENSE_BRAZIER_SVG,
  DEFENSE_INFO_CIRCLE_SVG,
  DEFENSE_STATUS_CHECK_SVG,
  DEFENSE_STATUS_LOSS_SVG,
  DEFENSE_SCROLL_SVG,
} from './crownIcons.js';
import { renderDefenseTab } from './defenseOverviewTab.js';

export function getThreatIcon(iconType) {
  switch (iconType) {
    case 'paw':
      return DEFENSE_PAW_SVG;
    case 'skull':
      return DEFENSE_SKULL_SVG;
    case 'swords':
      return DEFENSE_SWORDS_SVG;
    default:
      return DEFENSE_STATUS_ALERT_SVG;
  }
}

/**
 * Main view renderer for Tab 4: Bedrohungen (Das Lagezentrum des Asche-Direktors).
 */
export function renderThreatsView(panel, sm) {
  panel.selectedThreatFilter = panel.selectedThreatFilter || 'all';
  panel.selectedThreatId = panel.selectedThreatId || 'wolves_hunger';

  const metrics = calculateThreatsMetrics(sm);
  let selectedThreat = getThreatById(sm, panel.selectedThreatId);
  if (!selectedThreat || selectedThreat.status === 'neutralized') {
    selectedThreat = metrics.activeThreats[0] || metrics.threats[0];
    panel.selectedThreatId = selectedThreat ? selectedThreat.id : 'wolves_hunger';
  }

  const wrap = el('div', { class: 'ca-threats-view', style: 'display: flex; flex-direction: column; gap: 8px;' });

  // 1. Top KPI Row (5 Cards)
  wrap.appendChild(renderThreatsKpis(metrics));

  // 2. Overhunting Warning Banner (If active in ecosystem)
  if (metrics.overhuntingWarning) {
    wrap.appendChild(renderOverhuntingBanner());
  }

  // 3. Main 2-Column Grid
  const grid = el('div', { class: 'ca-def-main-grid' });

  // Left Column (Threat Radar, Ecology Sensors & Battle Logbook)
  const leftCol = el('div', { class: 'ca-def-col' });
  leftCol.appendChild(renderThreatsListBox(panel, sm, metrics));
  if (selectedThreat) {
    leftCol.appendChild(renderEcoRootCauseCard(selectedThreat));
  }
  leftCol.appendChild(renderBattleLogbookBox(sm));
  grid.appendChild(leftCol);

  // Right Column (Selected Intel, Timeline & Tactical Countermeasures)
  const rightCol = el('div', { class: 'ca-def-col' });
  if (selectedThreat) {
    rightCol.appendChild(renderSelectedThreatIntelCard(panel, sm, selectedThreat));
    rightCol.appendChild(renderAttackTimelineCard(selectedThreat));
    rightCol.appendChild(renderCountermeasuresCard(panel, sm, selectedThreat));
  }
  grid.appendChild(rightCol);

  wrap.appendChild(grid);
  return wrap;
}

/**
 * Top KPI strip for Tab 4.
 */
function renderThreatsKpis(metrics) {
  const row = el('div', { class: 'ca-def-kpi-row five-cards' });

  // 1. Aktive Bedrohungen
  const tipTotal = t('defense.threats_tab.kpi_total_tip') || 'Anzahl aller vom Spähtrupp im Umland georteten Gefahren.';
  row.appendChild(el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: KPI_SHIELD_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.threats_tab.kpi_total') || 'Aktive Bedrohungen' }),
      createCardInfoBtn(tipTotal)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value gold', text: `${metrics.totalCount} gesamt` }),
      el('span', { class: 'ca-def-kpi-sub', text: 'Im Umland geortet' })
    )
  ));

  // 2. Kritische Lage
  const tipCrit = t('defense.threats_tab.kpi_critical_tip') || 'Bedrohungen mit akuter Angriffswahrscheinlichkeit oder Gefahrenwert über 75 %.';
  const critColor = metrics.criticalCount > 0 ? '#e74c3c' : '#2ecc71';
  row.appendChild(el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_STATUS_ALERT_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.threats_tab.kpi_critical') || 'Kritische Lage' }),
      createCardInfoBtn(tipCrit)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${critColor};`, text: `${metrics.criticalCount} kritisch` }),
      el('span', { class: 'ca-def-kpi-sub', text: metrics.criticalCount > 0 ? 'Akute Alarmstufe' : 'Keine Akutgefahr' })
    )
  ));

  // 3. Ökologische Gefahr
  const tipEco = t('defense.threats_tab.kpi_eco_tip') || 'Aggressionspotenzial hungernder Raubtiere und vertriebener Bestien.';
  const ecoColor = metrics.ecologicalThreatPct >= 70 ? '#e74c3c' : metrics.ecologicalThreatPct >= 45 ? '#f39c12' : '#2ecc71';
  row.appendChild(el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_PAW_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.threats_tab.kpi_eco') || 'Ökologische Gefahr' }),
      createCardInfoBtn(tipEco)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${ecoColor};`, text: `${metrics.ecologicalThreatPct} %` }),
      el('div', { class: 'ca-def-mini-bar-bg', style: 'width: 100%; height: 5px; background: rgba(0,0,0,0.5); border-radius: 3px; overflow: hidden; margin-top: 4px;' },
        el('div', { style: `width: ${metrics.ecologicalThreatPct}%; height: 100%; background: ${ecoColor}; transition: width 0.3s;` })
      )
    )
  ));

  // 4. Humanoide Gefahr
  const tipHum = t('defense.threats_tab.kpi_hum_tip') || 'Aktivität von Banditen, Glutspähern und Saboteuren im Umland.';
  const humColor = metrics.humanoidThreatPct >= 70 ? '#e74c3c' : metrics.humanoidThreatPct >= 40 ? '#f39c12' : '#2ecc71';
  row.appendChild(el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_SWORDS_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.threats_tab.kpi_hum') || 'Humanoide Gefahr' }),
      createCardInfoBtn(tipHum)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${humColor};`, text: `${metrics.humanoidThreatPct} %` }),
      el('div', { class: 'ca-def-mini-bar-bg', style: 'width: 100%; height: 5px; background: rgba(0,0,0,0.5); border-radius: 3px; overflow: hidden; margin-top: 4px;' },
        el('div', { style: `width: ${metrics.humanoidThreatPct}%; height: 100%; background: ${humColor}; transition: width 0.3s;` })
      )
    )
  ));

  // 5. Ökosystem-Stabilität
  const tipStab = t('defense.threats_tab.kpi_stability_tip') || 'Gleichgewicht zwischen Beutetieren, Raubtierpopulation und Siedlungsexpansion.';
  const stabColor = metrics.ecosystemStability >= 70 ? '#2ecc71' : metrics.ecosystemStability >= 50 ? '#f39c12' : '#e74c3c';
  row.appendChild(el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_SCALES_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.threats_tab.kpi_stability') || 'Ökosystem-Stabilität' }),
      createCardInfoBtn(tipStab)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${stabColor};`, text: `${metrics.ecosystemStability} %` }),
      el('div', { class: 'ca-def-mini-bar-bg', style: 'width: 100%; height: 5px; background: rgba(0,0,0,0.5); border-radius: 3px; overflow: hidden; margin-top: 4px;' },
        el('div', { style: `width: ${metrics.ecosystemStability}%; height: 100%; background: ${stabColor}; transition: width 0.3s;` })
      )
    )
  ));

  return row;
}

/**
 * Overhunting Alert Banner when ecosystem balance is tipping.
 */
function renderOverhuntingBanner() {
  return el('div', { class: 'ca-thr-alert-banner' },
    el('div', { class: 'ca-thr-alert-icon', html: DEFENSE_STATUS_ALERT_SVG }),
    el('div', { class: 'ca-thr-alert-content' },
      el('span', { class: 'ca-thr-alert-title', text: t('defense.threats_tab.overhunting_banner_title') || 'Akute Überjagung im Finsterwald festgestellt!' }),
      el('span', { class: 'ca-thr-alert-desc', text: t('defense.threats_tab.overhunting_banner_desc') || 'Der anhaltende Beutemangel treibt hungrige Raubtiere und Bestien direkt auf die Weidezäune von Hallstein zu.' })
    )
  );
}

/**
 * Left-Side Threat Radar List Box.
 */
function renderThreatsListBox(panel, sm, metrics) {
  const tipList = t('defense.threats_tab.threat_list_tip') || 'Verzeichnis aller beobachteten Rudel, Spähtrupps und Lager im Umland.';
  const infoBtn = createCardInfoBtn(tipList);

  const box = el('div', { class: 'ca-def-box' });

  // Header
  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_SPYGLASS_SVG }),
      el('span', { class: 'ca-def-box-title', text: t('defense.threats_tab.threat_list_title') || 'Bedrohungsradar & Fährten' })
    ),
    infoBtn
  );
  box.appendChild(head);

  // Filter Pills (Alle, Ökologisch, Humanoid)
  const filterRow = el('div', { class: 'ca-fac-layer-bar' });
  const allCount = metrics.threats.length;
  const ecoCount = metrics.threats.filter((t) => t.category === 'ecological').length;
  const humCount = metrics.threats.filter((t) => t.category === 'humanoid').length;

  const filters = [
    { id: 'all', label: t('defense.threats_tab.filter_all', { count: allCount }) || `Alle (${allCount})` },
    { id: 'ecological', label: t('defense.threats_tab.filter_eco', { count: ecoCount }) || `Ökologisch (${ecoCount})` },
    { id: 'humanoid', label: t('defense.threats_tab.filter_hum', { count: humCount }) || `Humanoid (${humCount})` },
  ];

  for (const f of filters) {
    const isActive = panel.selectedThreatFilter === f.id;
    const pill = el('button', {
      class: `ca-fac-layer-pill${isActive ? ' active' : ''}`,
      onclick: () => {
        panel.selectedThreatFilter = f.id;
        renderDefenseTab(panel, sm);
      },
    }, f.label);
    filterRow.appendChild(pill);
  }
  box.appendChild(filterRow);

  // Filtered Threat Cards List
  const listContainer = el('div', { class: 'ca-thr-list-container' });

  const filteredThreats = metrics.threats.filter(
    (th) => panel.selectedThreatFilter === 'all' || panel.selectedThreatFilter === th.category
  );

  for (const threat of filteredThreats) {
    const isSelected = threat.id === panel.selectedThreatId;
    const isNeutralized = threat.status === 'neutralized';
    const threatName = t(threat.nameKey) || threat.id;
    const originText = t(threat.originKey) || threat.locationName;
    const dangerColor = threat.dangerLevel >= 75 ? '#e74c3c' : threat.dangerLevel >= 40 ? '#f39c12' : '#2ecc71';

    const card = el('div', {
      class: `ca-thr-card-item${isSelected ? ' selected' : ''}${isNeutralized ? ' neutralized' : ''}`,
      onclick: () => {
        panel.selectedThreatId = threat.id;
        renderDefenseTab(panel, sm);
      },
    });

    // Left: Round Category Badge
    const iconBadge = el('div', { class: `ca-thr-card-icon-badge ${threat.category}`, html: getThreatIcon(threat.icon) });
    card.appendChild(iconBadge);

    // Center Info
    const infoWrap = el('div', { class: 'ca-thr-card-info' },
      el('div', { class: 'ca-thr-card-title-row' },
        el('span', { class: 'ca-thr-card-name', text: threatName }),
        el('span', { class: `ca-thr-severity-badge ${threat.severity}`, text: isNeutralized ? 'Abgewehrt' : (t(`defense.threats_tab.severity_${threat.severity}`) || threat.severity) })
      ),
      el('span', { class: 'ca-thr-card-origin', text: originText }),
      // Danger Progress Bar
      el('div', { class: 'ca-thr-card-bar-wrap' },
        el('div', { class: 'ca-thr-card-bar-fill', style: `width: ${threat.dangerLevel}%; background: ${dangerColor};` })
      )
    );
    card.appendChild(infoWrap);

    // Right ETA Pill
    const etaPill = el('div', { class: 'ca-thr-card-eta' },
      el('span', { class: 'ca-thr-eta-val', text: isNeutralized ? 'Neutralisiert' : (t('defense.threats_tab.eta_label', { val: threat.etaHours }) || `In ~${threat.etaHours} Std.`) }),
      el('span', { class: 'ca-thr-danger-pct', style: `color: ${dangerColor};`, text: `${threat.dangerLevel} %` })
    );
    card.appendChild(etaPill);

    listContainer.appendChild(card);
  }

  box.appendChild(listContainer);
  return box;
}

/**
 * Top Card in Right Column: Selected Threat Intel Report.
 */
function renderSelectedThreatIntelCard(panel, sm, threat) {
  const tipIntel = t('defense.threats_tab.detail_tip') || 'Umfassende Analyse der gewählten Gefahr, Ursachenforschung und Gefahrenprognose.';
  const infoBtn = createCardInfoBtn(tipIntel);

  const box = el('div', { class: 'ca-def-box' });

  const threatName = t(threat.nameKey) || threat.id;
  const threatDesc = t(threat.descKey) || '';
  const isNeutralized = threat.status === 'neutralized';
  const dangerColor = threat.dangerLevel >= 75 ? '#e74c3c' : threat.dangerLevel >= 40 ? '#f39c12' : '#2ecc71';

  // Header Banner with Atmospheric Background
  const banner = el('div', { class: 'ca-fac-detail-banner', style: 'background: linear-gradient(90deg, rgba(20, 14, 10, 0.96) 0%, rgba(35, 24, 16, 0.88) 50%, rgba(16, 11, 8, 0.96) 100%), url("assets/icons/portraits/characters/backgrounds/Background_18.png") right center / cover no-repeat;' },
    el('div', { class: 'ca-fac-detail-banner-left' },
      el('div', { class: 'ca-fac-detail-icon-wrap', html: getThreatIcon(threat.icon) }),
      el('div', { class: 'ca-fac-detail-titles' },
        el('div', { style: 'display: flex; align-items: center; gap: 8px;' },
          el('span', { class: 'ca-fac-detail-name', text: threatName }),
          el('span', { class: `ca-thr-severity-badge ${threat.severity}`, text: isNeutralized ? 'Abgewehrt' : (t(`defense.threats_tab.severity_${threat.severity}`) || threat.severity) })
        ),
        el('span', { class: 'ca-fac-detail-sub', text: threatDesc })
      )
    ),
    el('div', { class: 'ca-fac-detail-banner-right' },
      el('div', {
        style: `display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 4px; border: 1.5px solid ${dangerColor}; background: rgba(0,0,0,0.7); color: ${dangerColor}; font-size: 12px; font-weight: 700;`
      }, isNeutralized ? 'Abgewehrt' : `Gefahr: ${threat.dangerLevel} %`),
      infoBtn
    )
  );
  box.appendChild(banner);

  // Key Intel 3-Row Grid
  const targetAreaName = t(threat.targetAreaKey) || 'Siedlungsausläufer';
  const intelGrid = el('div', { class: 'ca-thr-intel-grid' },
    el('div', { class: 'ca-thr-intel-row' },
      el('span', { class: 'ca-thr-intel-lbl', text: t('defense.threats_tab.location_lbl') || 'Aufenthaltsort:' }),
      el('span', { class: 'ca-thr-intel-val', text: threat.locationName })
    ),
    el('div', { class: 'ca-thr-intel-row' },
      el('span', { class: 'ca-thr-intel-lbl', text: t('defense.threats_tab.target_lbl') || 'Bedrohtes Ziel:' }),
      el('span', { class: 'ca-thr-intel-val gold', text: targetAreaName })
    ),
    el('div', { class: 'ca-thr-intel-row' },
      el('span', { class: 'ca-thr-intel-lbl', text: t('defense.threats_tab.squad_lbl') || 'Stärke / Rudel:' }),
      el('span', { class: 'ca-thr-intel-val', text: threat.squadSize })
    )
  );
  box.appendChild(intelGrid);

  return box;
}

/**
 * Ecosystem & Root Cause Analysis Card.
 */
function renderEcoRootCauseCard(threat) {
  const tipEco = t('defense.threats_tab.eco_analysis_tip') || 'Verknüpfung der Bedrohung mit realen ökologischen und ökonomischen Faktoren.';
  const infoBtn = createCardInfoBtn(tipEco);

  const box = el('div', { class: 'ca-def-box' });

  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_SCALES_SVG }),
      el('span', { class: 'ca-def-box-title', text: t('defense.threats_tab.eco_analysis_title') || 'Ökosystem- & Ursachen-Analyse' })
    ),
    infoBtn
  );
  box.appendChild(head);

  // 4 Sensor Meters Grid
  const causes = threat.causes || { herbivoreDensity: 30, predatorHunger: 80, overhunting: 75, displacement: 60 };
  const metersGrid = el('div', { class: 'ca-thr-sensors-grid' });

  const sensorDefs = [
    { key: 'herbivoreDensity', label: t('defense.threats_tab.sensor_prey_density') || 'Beutetier-Dichte', val: causes.herbivoreDensity || 32, invert: true },
    { key: 'predatorHunger', label: t('defense.threats_tab.sensor_predator_hunger') || 'Raubtier-Hunger', val: causes.predatorHunger || 84, invert: false },
    { key: 'overhunting', label: t('defense.threats_tab.sensor_overhunting') || 'Jagddruck / Überjagung', val: causes.overhunting || 76, invert: false },
    { key: 'displacement', label: t('defense.threats_tab.sensor_displacement') || 'Glut-Verdrängung', val: causes.displacement || 65, invert: false },
  ];

  for (const s of sensorDefs) {
    const isDangerous = s.invert ? s.val < 40 : s.val > 65;
    const meterColor = isDangerous ? '#e74c3c' : s.val > 40 ? '#f39c12' : '#2ecc71';

    metersGrid.appendChild(el('div', { class: 'ca-thr-sensor-item' },
      el('div', { class: 'ca-thr-sensor-head' },
        el('span', { class: 'ca-thr-sensor-label', text: s.label }),
        el('span', { class: 'ca-thr-sensor-val', style: `color: ${meterColor};`, text: `${s.val} %` })
      ),
      el('div', { class: 'ca-thr-sensor-bar' },
        el('div', { style: `width: ${s.val}%; height: 100%; background: ${meterColor}; transition: width 0.3s;` })
      )
    ));
  }
  box.appendChild(metersGrid);

  // Root Cause Explanation Paragraph
  const causeText = t(threat.causeAnalysisKey) || 'Die Bedrohung formiert sich aufgrund veränderten Verhaltens im Umland.';
  const explanation = el('div', { class: 'ca-thr-cause-text-wrap' },
    el('span', { class: 'ca-thr-cause-text', text: causeText })
  );
  box.appendChild(explanation);

  return box;
}

/**
 * Attack Timeline & Consequences Card.
 */
function renderAttackTimelineCard(threat) {
  const tipTimeline = t('defense.threats_tab.timeline_tip') || 'Echtzeit-Prognose der Entwicklung bei anhaltender Untätigkeit der Garnison.';
  const infoBtn = createCardInfoBtn(tipTimeline);

  const box = el('div', { class: 'ca-def-box' });

  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_SPYGLASS_SVG }),
      el('span', { class: 'ca-def-box-title', text: t('defense.threats_tab.timeline_title') || 'Gefahrenprognose & Angriffs-Timeline' })
    ),
    infoBtn
  );
  box.appendChild(head);

  // 4-Stage Timeline Nodes
  const timelineWrap = el('div', { class: 'ca-thr-timeline-wrap' });
  const timelineStages = threat.timeline || [
    { phase: 'current', labelKey: 'defense.threats.timeline_current', textKey: 'defense.threats.wolves_t1' },
    { phase: 'plus6h', labelKey: 'defense.threats.timeline_plus6h', textKey: 'defense.threats.wolves_t2' },
    { phase: 'plus12h', labelKey: 'defense.threats.timeline_plus12h', textKey: 'defense.threats.wolves_t3' },
    { phase: 'plus24h', labelKey: 'defense.threats.timeline_plus24h', textKey: 'defense.threats.wolves_t4' },
  ];

  for (let i = 0; i < timelineStages.length; i++) {
    const stage = timelineStages[i];
    const stageLabel = t(stage.labelKey) || (i === 0 ? 'Aktuell' : `+${i * 6} Std.`);
    const stageDesc = t(stage.textKey) || 'Aktivität beobachtet.';

    const node = el('div', { class: `ca-thr-timeline-stage stage-${i}` },
      el('div', { class: 'ca-thr-stage-dot-wrap' },
        el('div', { class: `ca-thr-stage-dot${i === 0 ? ' active' : ''}` }),
        i < timelineStages.length - 1 ? el('div', { class: 'ca-thr-stage-line' }) : null
      ),
      el('div', { class: 'ca-thr-stage-content' },
        el('span', { class: 'ca-thr-stage-time', text: stageLabel }),
        el('span', { class: 'ca-thr-stage-desc', text: stageDesc })
      )
    );
    timelineWrap.appendChild(node);
  }
  box.appendChild(timelineWrap);

  // Consequences Box
  const c = threat.consequences || {};
  const conseqWrap = el('div', { class: 'ca-thr-consequences-box' },
    el('span', { class: 'ca-thr-conseq-title', text: t('defense.threats_tab.consequences_title') || 'Mögliche Folgen bei Durchbruch:' }),
    el('div', { class: 'ca-thr-conseq-pills' },
      c.livestockLoss ? el('span', { class: 'ca-thr-conseq-pill danger', text: t('defense.threats_tab.consequences_livestock', { val: c.livestockLoss }) || `-${c.livestockLoss} Schafe / Nutztiere` }) : null,
      c.moraleLoss ? el('span', { class: 'ca-thr-conseq-pill warning', text: t('defense.threats_tab.consequences_morale', { val: c.moraleLoss }) || `-${c.moraleLoss} Siedlungsmoral` }) : null,
      c.foodLoss ? el('span', { class: 'ca-thr-conseq-pill warning', text: t('defense.threats_tab.consequences_food', { val: c.foodLoss }) || `-${c.foodLoss} Vorräte` }) : null,
      c.wallDamage ? el('span', { class: 'ca-thr-conseq-pill danger', text: t('defense.threats_tab.consequences_wall', { val: c.wallDamage }) || `-${c.wallDamage} Mauer-HP` }) : null,
      c.timberLoss ? el('span', { class: 'ca-thr-conseq-pill warning', text: t('defense.threats_tab.consequences_timber', { val: c.timberLoss }) || `-${c.timberLoss} Holz` }) : null,
      c.goldLoss ? el('span', { class: 'ca-thr-conseq-pill warning', text: t('defense.threats_tab.consequences_gold', { val: c.goldLoss }) || `-${c.goldLoss} Karawanen-Gold` }) : null
    )
  );
  box.appendChild(conseqWrap);

  return box;
}

/**
 * Tactical Countermeasures Action Bar Card.
 */
function renderCountermeasuresCard(panel, sm, threat) {
  const tipActions = t('defense.threats_tab.actions_tip') || 'Aktive Maßnahmen zur Abwehr, Störung oder Beseitigung dieser Bedrohung.';
  const infoBtn = createCardInfoBtn(tipActions);

  const box = el('div', { class: 'ca-def-box' });

  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_SWORDS_SVG }),
      el('span', { class: 'ca-def-box-title', text: t('defense.threats_tab.actions_title') || 'Taktische Gegenmaßnahmen' })
    ),
    infoBtn
  );
  box.appendChild(head);

  const isNeutralized = threat.status === 'neutralized';
  const actionsRow = el('div', { class: 'ca-thr-actions-row' });

  // 1. Spähtrupp entsenden
  const btnScouts = el('button', {
    class: `ca-thr-counter-btn${isNeutralized ? ' disabled' : ''}`,
    disabled: isNeutralized,
    onclick: () => {
      executeThreatCountermeasure(sm, threat.id, 'scouts');
      G.ui?.toast?.(t('defense.threats_tab.toast_countermeasure_success') || 'Gegenmaßnahme erfolgreich eingeleitet!', 3.5);
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-thr-counter-icon', html: DEFENSE_SPYGLASS_SVG }),
    el('div', { class: 'ca-thr-counter-texts' },
      el('span', { class: 'ca-thr-counter-name', text: t('defense.threats_tab.btn_scouts') || 'Spähtrupp entsenden' }),
      el('span', { class: 'ca-thr-counter-sub', text: t('defense.threats_tab.btn_scouts_sub') || '+12 Std. Verzögerung · -25 % Gefahr' })
    )
  );
  actionsRow.appendChild(btnScouts);

  // 2. Wachhunde alarmieren
  const btnDogs = el('button', {
    class: `ca-thr-counter-btn${isNeutralized ? ' disabled' : ''}`,
    disabled: isNeutralized,
    onclick: () => {
      executeThreatCountermeasure(sm, threat.id, 'wardogs');
      G.ui?.toast?.(t('defense.threats_tab.toast_countermeasure_success') || 'Gegenmaßnahme erfolgreich eingeleitet!', 3.5);
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-thr-counter-icon', html: DEFENSE_DOG_SVG }),
    el('div', { class: 'ca-thr-counter-texts' },
      el('span', { class: 'ca-thr-counter-name', text: t('defense.threats_tab.btn_wardogs') || 'Wachhunde alarmieren' }),
      el('span', { class: 'ca-thr-counter-sub', text: t('defense.threats_tab.btn_wardogs_sub') || 'Schützt Weiden & Nutzvieh' })
    )
  );
  actionsRow.appendChild(btnDogs);

  // 3. Tierfallen scharfstellen
  const btnTraps = el('button', {
    class: `ca-thr-counter-btn${isNeutralized ? ' disabled' : ''}`,
    disabled: isNeutralized,
    onclick: () => {
      executeThreatCountermeasure(sm, threat.id, 'traps');
      G.ui?.toast?.(t('defense.threats_tab.toast_countermeasure_success') || 'Gegenmaßnahme erfolgreich eingeleitet!', 3.5);
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-thr-counter-icon', html: DEFENSE_TRAP_SVG }),
    el('div', { class: 'ca-thr-counter-texts' },
      el('span', { class: 'ca-thr-counter-name', text: t('defense.threats_tab.btn_traps') || 'Pflockfallen scharfstellen' }),
      el('span', { class: 'ca-thr-counter-sub', text: t('defense.threats_tab.btn_traps_sub') || 'Schwächt anrückende Rudel' })
    )
  );
  actionsRow.appendChild(btnTraps);

  // 4. Pechfeuer entzünden
  const btnBraziers = el('button', {
    class: `ca-thr-counter-btn${isNeutralized ? ' disabled' : ''}`,
    disabled: isNeutralized,
    onclick: () => {
      executeThreatCountermeasure(sm, threat.id, 'braziers');
      G.ui?.toast?.(t('defense.threats_tab.toast_countermeasure_success') || 'Gegenmaßnahme erfolgreich eingeleitet!', 3.5);
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-thr-counter-icon', html: DEFENSE_BRAZIER_SVG }),
    el('div', { class: 'ca-thr-counter-texts' },
      el('span', { class: 'ca-thr-counter-name', text: t('defense.threats_tab.btn_braziers') || 'Pechfeuer entzünden' }),
      el('span', { class: 'ca-thr-counter-sub', text: t('defense.threats_tab.btn_braziers_sub') || 'Schreckt Glutbestien ab' })
    )
  );
  actionsRow.appendChild(btnBraziers);

  // 5. Direktes Ausfallgefecht / Sortie (Gefahr zerschlagen / Jagdauftrag in 3D)
  const isWolfBounty = threat.id === 'wolves_hunger';
  const qState = G.quests?.state?.('bounty_wolves_hunger');
  const hasSkull = G.quests?.flag?.('alphaWolfSkullCollected');

  let btnLabel = t('defense.threats_tab.btn_repel') || 'Bedrohung abwehren (Sortie)';
  let btnSub = t('defense.threats_tab.btn_repel_sub') || 'Neutralisiert Gefahr · +XP für Garnison';

  if (isWolfBounty && !isNeutralized) {
    if (qState === 'active' && hasSkull) {
      btnLabel = 'Schädel bei Torin abgeben';
      btnSub = 'Beweis erbracht · Bastion ehrt den Sieg';
    } else if (qState === 'active') {
      btnLabel = 'Jagd aktiv: Alpha-Wolf stellen';
      btnSub = 'Nordwesten der Wendelauen · Wegpunkt aktiv';
    } else {
      btnLabel = 'Jagdauftrag: Alpha-Wolf stellen';
      btnSub = 'Erlege den Rudelführer in den Wendelauen';
    }
  }

  const btnRepel = el('button', {
    class: `ca-thr-counter-btn primary${isNeutralized ? ' disabled' : ''}`,
    disabled: isNeutralized,
    onclick: () => {
      if (isWolfBounty) {
        if (qState === 'done') {
          executeThreatCountermeasure(sm, threat.id, 'repel');
          G.ui?.toast?.('Der Alpha-Wolf ist gefallen! Die Weiden sind sicher.', 4.0);
          renderDefenseTab(panel, sm);
          return;
        }
        if (qState === 'active' && hasSkull) {
          G.ui?.toast?.('Bringe den Schädel des Alpha-Wolfs zu Hauptmann Torin an der Bastion!', 4.5);
          G.quests?.track?.('bounty_wolves_hunger');
          return;
        }
        if (qState === 'active') {
          G.ui?.toast?.('Jagd läuft! Spüre das Rudel im Nordwesten der Wendelauen auf.', 4.5);
          G.quests?.track?.('bounty_wolves_hunger');
          return;
        }
        // Not accepted yet
        G.quests?.accept?.('bounty_wolves_hunger');
        G.quests?.track?.('bounty_wolves_hunger');
        G.ui?.notify?.({ kind: 'quest', kicker: 'Kopfgeldjagd', title: 'Die Jagd auf das Hunger-Rudel' });
        G.ui?.toast?.('Jagdauftrag angenommen! Reite in die Wendelauen oder sprich mit Hauptmann Torin.', 5.0);
        renderDefenseTab(panel, sm);
        return;
      }
      executeThreatCountermeasure(sm, threat.id, 'repel');
      G.ui?.toast?.(t('defense.threats_tab.toast_repel_success') || 'Die Bedrohung wurde erfolgreich durch die Garnison zerschlagen!', 4.0);
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-thr-counter-icon gold', html: DEFENSE_SWORDS_SVG }),
    el('div', { class: 'ca-thr-counter-texts' },
      el('span', { class: 'ca-thr-counter-name gold', text: btnLabel }),
      el('span', { class: 'ca-thr-counter-sub', text: btnSub })
    )
  );
  actionsRow.appendChild(btnRepel);

  box.appendChild(actionsRow);
  return box;
}

/**
 * Bottom Chronicle: Vorfalls- & Schlachtprotokoll.
 */
function renderBattleLogbookBox(sm) {
  const d = sm.getDefenseState ? sm.getDefenseState() : {};
  const logs = d.logbook || [];

  const tipLog = t('defense.threats_tab.logbook_tip') || 'Chronik aller jüngsten militärischen und ökologischen Vorfälle.';
  const infoBtn = createCardInfoBtn(tipLog);

  const box = el('div', { class: 'ca-def-box' });

  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_SCROLL_SVG }),
      el('span', { class: 'ca-def-box-title', text: t('defense.threats_tab.logbook_title') || 'Vorfalls- & Schlachtprotokoll' })
    ),
    infoBtn
  );
  box.appendChild(head);

  const logList = el('div', { class: 'ca-def-log-list', style: 'padding: 8px 12px;' });

  for (const entry of logs.slice(0, 5)) {
    const item = el('div', { class: 'ca-def-log-item' });

    let iconHtml = DEFENSE_STATUS_CHECK_SVG;
    let badgeClass = 'victory';
    if (entry.type === 'loss') {
      iconHtml = DEFENSE_STATUS_LOSS_SVG;
      badgeClass = 'loss';
    } else if (entry.type === 'warning' || entry.type === 'ecology') {
      iconHtml = DEFENSE_STATUS_ALERT_SVG;
      badgeClass = 'warning';
    } else if (entry.type === 'animals') {
      iconHtml = DEFENSE_PAW_SVG;
      badgeClass = 'animals';
    }

    item.appendChild(el('div', { class: `ca-def-log-icon ${badgeClass}`, html: iconHtml }));

    const textWrap = el('div', { class: 'ca-def-log-text-wrap' });
    const textStr = t(entry.textKey) || entry.textKey;
    textWrap.appendChild(el('div', { class: 'ca-def-log-text', text: textStr }));
    textWrap.appendChild(el('div', { class: 'ca-def-log-time', text: entry.timeAgo || 'Gerade eben' }));
    item.appendChild(textWrap);

    if (entry.xpGain) {
      item.appendChild(el('span', { class: 'ca-def-log-badge xp', text: `+${entry.xpGain} XP` }));
    } else if (entry.pelts) {
      item.appendChild(el('span', { class: 'ca-def-log-badge victory', text: `+${entry.pelts} Pelze` }));
    } else if (entry.threatAdd) {
      item.appendChild(el('span', { class: 'ca-def-log-badge warning', text: `+${entry.threatAdd} % Gefahr` }));
    } else if (entry.woodLoss) {
      item.appendChild(el('span', { class: 'ca-def-log-badge loss', text: `-${entry.woodLoss} Holz` }));
    }

    logList.appendChild(item);
  }

  box.appendChild(logList);
  return box;
}

/**
 * Helper to create discrete tooltip info button.
 */
function createCardInfoBtn(tooltipText) {
  const btn = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => {
      e.stopPropagation();
      G.ui?.toast?.(tooltipText, 3.5);
    },
  });
  bindCrownTooltip(btn, tooltipText);
  return btn;
}

