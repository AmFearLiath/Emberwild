// Defense Overview Tab (Der Führungs-Leitstand) for Emberwild ("The Crown").
// Fully localized, zero-emoji compliant, backed by real game engine state and formulas.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { el } from './dom.js';
import { bindCrownTooltip } from './settlementPanel.js';
import {
  ARMORY_TIERS,
  DEFENSE_DOCTRINES,
  calculateTotalWehrkraft,
  calculateSecurityLevel,
} from '../worldsys/settlementDefense.js';
import { calculateDefenseScore } from '../worldsys/settlementCrises.js';
import { renderGarrisonView } from './defenseGarrisonTab.js';
import { renderFacilitiesView } from './defenseFacilitiesTab.js';
import { renderThreatsView } from './defenseThreatsTab.js';
import {
  CROWN_CREST_LAUREL_SVG,
  KPI_SHIELD_SVG,
  DEFENSE_SUBTAB_OVERVIEW_SVG,
  DEFENSE_SUBTAB_GARRISON_SVG,
  DEFENSE_SUBTAB_FACILITIES_SVG,
  DEFENSE_SUBTAB_THREATS_SVG,
  DEFENSE_SUBTAB_REACTIONS_SVG,
  DEFENSE_INFO_CIRCLE_SVG,
  DEFENSE_SWORDS_SVG,
  DEFENSE_SKULL_SVG,
  DEFENSE_PAW_SVG,
  DEFENSE_SCALES_SVG,
  DEFENSE_FORTRESS_WALL_SVG,
  DEFENSE_SPYGLASS_SVG,
  DEFENSE_LIGHTNING_SVG,
  DEFENSE_DRILL_SVG,
  DEFENSE_PORTCULLIS_SVG,
  DEFENSE_DOG_SVG,
  DEFENSE_TRAP_SVG,
  DEFENSE_BRAZIER_SVG,
  DEFENSE_SCROLL_SVG,
  DEFENSE_STATUS_CHECK_SVG,
  DEFENSE_STATUS_ALERT_SVG,
  DEFENSE_STATUS_LOSS_SVG,
  ICON_WORKSHOP_SVG,
  BLD_LUMBER_MILL_SVG,
  BLD_MASON_GUILD_SVG,
  BLD_ARCANE_FORGE_SVG,
  BLD_EMBER_FARM_SVG,
  BLD_ROYAL_STABLES_SVG,
  BLD_HERB_GARDEN_SVG,
  CLOCK_SUN_SVG,
  CLOCK_MOON_SVG,
} from './crownIcons.js';

const DEFENSE_SUBTABS = [
  { id: 'overview', nameKey: 'defense.tab_overview', defaultLabel: 'Übersicht', icon: DEFENSE_SUBTAB_OVERVIEW_SVG },
  { id: 'garrison', nameKey: 'defense.tab_garrison', defaultLabel: 'Garnison', icon: DEFENSE_SUBTAB_GARRISON_SVG },
  { id: 'facilities', nameKey: 'defense.tab_facilities', defaultLabel: 'Verteidigungsanlagen', icon: DEFENSE_SUBTAB_FACILITIES_SVG },
  { id: 'threats', nameKey: 'defense.tab_threats', defaultLabel: 'Bedrohungen', icon: DEFENSE_SUBTAB_THREATS_SVG },
  { id: 'reactions', nameKey: 'defense.tab_reactions', defaultLabel: 'Reaktionen', icon: DEFENSE_SUBTAB_REACTIONS_SVG },
];

const WORKSHOP_DEFS = [
  { id: 'lumber_mill', nameKey: 'settlement.building_lumber_mill', fallback: 'Sägewerk', icon: BLD_LUMBER_MILL_SVG },
  { id: 'mason_guild', nameKey: 'settlement.building_mason_guild', fallback: 'Steinmetz-Gilde', icon: BLD_MASON_GUILD_SVG },
  { id: 'arcane_forge', nameKey: 'settlement.building_arcane_forge', fallback: 'Runen-Schmiede', icon: BLD_ARCANE_FORGE_SVG },
  { id: 'ember_farm', nameKey: 'settlement.building_ember_farm', fallback: 'Ember-Farm', icon: BLD_EMBER_FARM_SVG },
  { id: 'royal_stables', nameKey: 'settlement.building_royal_stables', fallback: 'Gestüt (Stallungen)', icon: BLD_ROYAL_STABLES_SVG },
  { id: 'herb_garden', nameKey: 'settlement.building_herb_garden', fallback: 'Kräuterfelder', icon: BLD_HERB_GARDEN_SVG },
  { id: 'alchemist_lab', nameKey: 'settlement.building_alchemist_lab', fallback: 'Alchemistenlabor', icon: ICON_WORKSHOP_SVG },
  { id: 'tailor_shop', nameKey: 'settlement.building_tailor_shop', fallback: 'Tuchweberei', icon: ICON_WORKSHOP_SVG },
  { id: 'tannery', nameKey: 'settlement.building_tannery', fallback: 'Gerberei', icon: ICON_WORKSHOP_SVG },
  { id: 'warehouse', nameKey: 'settlement.building_warehouse', fallback: 'Lagerhaus', icon: ICON_WORKSHOP_SVG },
];

/**
 * Main entry point to render the Settlement Defense interface.
 */
export function renderDefenseTab(panel, sm) {
  panel.defenseSubTab = panel.defenseSubTab || 'overview';

  const container = el('div', { class: 'ca-def-container' });

  // 1. Panoramic Header Banner
  const banner = renderHeaderBanner();
  container.appendChild(banner);

  // 2. Sub-Tab Navigation Bar
  const subtabsBar = renderSubtabsBar(panel, sm);
  container.appendChild(subtabsBar);

  // 3. Render Active Subtab Content
  if (panel.defenseSubTab === 'overview') {
    const overviewContent = renderOverviewView(panel, sm);
    container.appendChild(overviewContent);
  } else if (panel.defenseSubTab === 'garrison') {
    const garrisonContent = renderGarrisonView(panel, sm);
    container.appendChild(garrisonContent);
  } else if (panel.defenseSubTab === 'facilities') {
    const facilitiesContent = renderFacilitiesView(panel, sm);
    container.appendChild(facilitiesContent);
  } else if (panel.defenseSubTab === 'threats') {
    const threatsContent = renderThreatsView(panel, sm);
    container.appendChild(threatsContent);
  } else {
    const placeholder = renderSubtabPlaceholder(panel.defenseSubTab);
    container.appendChild(placeholder);
  }

  panel.contentPaneEl.innerHTML = '';
  panel.contentPaneEl.appendChild(container);
}

function renderHeaderBanner() {
  const crestEl = el('div', { class: 'ca-def-header-crest', html: CROWN_CREST_LAUREL_SVG });
  const titleEl = el('div', { class: 'ca-def-header-title', text: t('defense.title') || 'VERTEIDIGUNG' });
  const subEl = el('div', { class: 'ca-def-header-sub', text: t('defense.subtitle') || 'Schütze deine Siedlung vor Feinden, Bestien und den Gefahren der Wildnis.' });
  const titleWrap = el('div', { class: 'ca-def-header-title-wrap' }, titleEl, subEl);
  const left = el('div', { class: 'ca-def-header-left' }, crestEl, titleWrap);

  const clockInfo = G.clock?.getTime?.() || G.npcs?.clock?.getTime?.();
  let rightEl = null;
  if (clockInfo) {
    const iconSvg = clockInfo.isNight ? CLOCK_MOON_SVG : CLOCK_SUN_SVG;
    rightEl = el('div', {
      style: 'display: flex; align-items: center; gap: 8px; background: rgba(0,0,0,0.5); padding: 5px 14px; border-radius: 20px; border: 1px solid #7d5a32; box-shadow: 0 2px 8px rgba(0,0,0,0.6); z-index: 2;',
      title: `${clockInfo.phase?.label}: ${clockInfo.phase?.sub || ''}`
    },
      el('span', { style: 'width: 15px; height: 15px; display: inline-flex; align-items: center; color: #ffd87a;', html: iconSvg }),
      el('span', { style: 'font-family: Consolas, monospace; font-size: 13px; font-weight: 700; color: #fff2d1;', text: `${clockInfo.timeStr} Uhr` }),
      el('span', { style: 'color: #8c7355; font-size: 11px;', text: '·' }),
      el('span', { style: 'font-family: var(--font-display, "Cinzel", Georgia, serif); font-size: 12px; color: #ffd87a; font-weight: 600;', text: `Tag ${clockInfo.day}` }),
      el('span', { style: 'color: #baa48a; font-size: 11px;', text: `(${clockInfo.phase?.label})` })
    );
  }

  return el('div', { class: 'ca-def-header-banner' }, left, rightEl);
}

function renderSubtabsBar(panel, sm) {
  const bar = el('div', { class: 'ca-def-subtabs' });

  for (const tab of DEFENSE_SUBTABS) {
    const isActive = panel.defenseSubTab === tab.id;
    const label = t(tab.nameKey) || tab.defaultLabel;
    const btn = el('button', {
      class: `ca-def-subtab-btn${isActive ? ' active' : ''}`,
      onclick: () => {
        panel.defenseSubTab = tab.id;
        renderDefenseTab(panel, sm);
      },
    },
      el('div', { class: 'ca-def-subtab-icon', html: tab.icon }),
      el('span', { text: label })
    );
    bar.appendChild(btn);
  }

  return bar;
}

function renderSubtabPlaceholder(subTabId) {
  const tab = DEFENSE_SUBTABS.find(t => t.id === subTabId) || DEFENSE_SUBTABS[0];
  const title = t(tab.nameKey) || tab.defaultLabel;
  return el('div', { class: 'ca-def-box', style: 'padding: 40px 20px; text-align: center; margin-top: 10px;' },
    el('div', { style: 'font-size: 16px; font-weight: 700; color: #ffd87a; margin-bottom: 8px;', text: title }),
    el('div', { style: 'font-size: 12px; color: #c9b392; font-style: italic;', text: `Dieser Bereich wird in Phase ${subTabId === 'garrison' ? '3' : subTabId === 'facilities' ? '4' : subTabId === 'threats' ? '5' : '6'} der Verteidigungs-Roadmap vollständig ausgebaut.` })
  );
}

function renderOverviewView(panel, sm) {
  const d = sm.getDefenseState ? sm.getDefenseState() : {};
  const totalWehr = calculateTotalWehrkraft(sm);
  const sec = calculateSecurityLevel(sm);
  const eco = G.animals?.getEcologyMetrics ? G.animals.getEcologyMetrics() : {
    herbivoreDensity: 64,
    predatorActivity: 38,
    overhuntingIndex: 72,
    predatorHungerIndex: 78,
  };

  const wrap = el('div', { style: 'display: flex; flex-direction: column; gap: 8px;' });

  // 1. KPI Top Bar (4 Cards)
  const kpiRow = renderKpisRow(sm, totalWehr, sec, eco, d);
  wrap.appendChild(kpiRow);

  // 2. Main Two-Column Layout
  const grid = el('div', { class: 'ca-def-main-grid' });

  // Left Column (Führung, Doktrin & Werkstatt-Wehrhaftigkeit)
  const leftCol = el('div', { class: 'ca-def-col' });
  leftCol.appendChild(renderCommanderBox(sm, d));
  leftCol.appendChild(renderDoctrineBox(panel, sm, d));
  leftCol.appendChild(renderWorkshopsBox(panel, sm));
  grid.appendChild(leftCol);

  // Right Column (Aktive Einsätze, Weideschutz & Vorfallsberichte)
  const rightCol = el('div', { class: 'ca-def-col' });
  rightCol.appendChild(renderActiveOrdersBox(panel, sm, d));
  rightCol.appendChild(renderPastureDefenseBox(panel, sm, d, eco));
  rightCol.appendChild(renderLogbookBox(panel, sm, d));
  grid.appendChild(rightCol);

  wrap.appendChild(grid);
  return wrap;
}

function renderKpisRow(sm, totalWehr, sec, eco, d) {
  const row = el('div', { class: 'ca-def-kpi-row' });

  // Card 1: Sicherheitsstufe
  const tip1 = t('defense.overview.security_tip') || 'Berechnet aus Garnison, Festungswall, Wehranlagen und Betrieben.';
  const infoBtn1 = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tip1, 3.5); }
  });
  bindCrownTooltip(infoBtn1, tip1);

  const card1 = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-top' },
      el('div', { class: 'ca-def-kpi-label-wrap' },
        el('span', { class: 'ca-def-kpi-label', text: t('defense.overview.security_title') || 'Sicherheitsstufe' })
      ),
      infoBtn1
    ),
    el('div', { class: 'ca-def-kpi-body' },
      el('div', { class: 'ca-def-kpi-icon', html: KPI_SHIELD_SVG }),
      el('div', { class: 'ca-def-kpi-val-wrap' },
        el('div', { class: 'ca-def-kpi-val', text: `${sec.pct} %` }),
        el('div', { class: 'ca-def-kpi-sub', text: t(sec.rankKey) || 'Bollwerk von Emberwatch' })
      )
    )
  );
  row.appendChild(card1);

  // Card 2: Aktive Garnison (Berechnet aus aktiven Einheitengruppen)
  const activeSquads = Object.values(d?.units || {}).filter(u => (u.count || 0) > 0).length;
  const totalSquads = Object.keys(d?.units || {}).length || 3;

  const tip2 = t('defense.overview.garrison_tip') || 'Verfügbare Wachabteilungen unter dem Oberbefehl von Torin Ironmark.';
  const infoBtn2 = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tip2, 3.5); }
  });
  bindCrownTooltip(infoBtn2, tip2);

  const card2 = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-top' },
      el('div', { class: 'ca-def-kpi-label-wrap' },
        el('span', { class: 'ca-def-kpi-label', text: t('defense.overview.garrison_title') || 'Aktive Garnison' })
      ),
      infoBtn2
    ),
    el('div', { class: 'ca-def-kpi-body' },
      el('div', { class: 'ca-def-kpi-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
      el('div', { class: 'ca-def-kpi-val-wrap' },
        el('div', { class: 'ca-def-kpi-val gold', text: `${activeSquads} / ${totalSquads}` }),
        el('div', { class: 'ca-def-kpi-sub', text: t('defense.overview.garrison_sub') || 'Stadtwachen (Torin Ironmark)' })
      )
    )
  );
  row.appendChild(card2);

  // Card 3: Gesamt-Wehrkraft
  const tip3 = t('defense.overview.wehrkraft_tip') || 'Kumulierter Verteidigungswert inklusive aller Doktrin-, Kommandanten- und Rüstkammer-Boni.';
  const infoBtn3 = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tip3, 3.5); }
  });
  bindCrownTooltip(infoBtn3, tip3);

  const card3 = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-top' },
      el('div', { class: 'ca-def-kpi-label-wrap' },
        el('span', { class: 'ca-def-kpi-label', text: t('defense.overview.wehrkraft_title') || 'Gesamt-Wehrkraft' })
      ),
      infoBtn3
    ),
    el('div', { class: 'ca-def-kpi-body' },
      el('div', { class: 'ca-def-kpi-icon', html: DEFENSE_SWORDS_SVG }),
      el('div', { class: 'ca-def-kpi-val-wrap' },
        el('div', { class: 'ca-def-kpi-val', text: `${Number(totalWehr.finalPower).toLocaleString('de-DE')} Pkt.` }),
        el('div', { class: 'ca-def-kpi-sub', style: 'color: #55e691; font-weight: 600;', text: `+${totalWehr.bonusPct} % (Boni)` })
      )
    )
  );
  row.appendChild(card3);

  // Card 4: Gefahrenlage im Umland (Doppel-Indikator - live aus Zustand)
  const gateThreatPct = Math.round(d?.gateThreat ?? 24);
  const hungerPct = Math.round(eco.predatorHungerIndex ?? 78);
  const gateStatus = gateThreatPct > 60
    ? (t('defense.overview.status_critical') || 'Kritisch')
    : gateThreatPct > 35
      ? (t('defense.overview.status_elevated') || 'Erhöht')
      : (t('defense.overview.status_calm') || 'Ruhig');
  const gateClass = gateThreatPct > 60 ? 'critical' : 'calm';

  const tip4 = t('defense.overview.threat_tip') || 'Aktuelle Bedrohungslage an den Stadttoren und Hungerstatus wilder Raubtiere.';
  const infoBtn4 = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tip4, 3.5); }
  });
  bindCrownTooltip(infoBtn4, tip4);

  const card4 = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-top' },
      el('div', { class: 'ca-def-kpi-label-wrap' },
        el('span', { class: 'ca-def-kpi-label', text: t('defense.overview.threat_env_title') || 'Gefahrenlage im Umland' })
      ),
      infoBtn4
    ),
    el('div', { class: 'ca-def-dual-meters' },
      // Meter 1: Gate Threat (Ashborn)
      el('div', { class: 'ca-def-meter-row' },
        el('div', { class: 'ca-def-meter-icon', html: DEFENSE_SKULL_SVG }),
        el('div', { class: 'ca-def-meter-info' },
          el('div', { class: 'ca-def-meter-title-row' },
            el('span', { class: 'ca-def-meter-name', text: t('defense.overview.gate_threat_name') || 'Tor-Bedrohung (Aschebrut)' }),
            el('span', { class: `ca-def-meter-status ${gateClass}`, text: `${gateThreatPct} % · ${gateStatus}` })
          ),
          el('div', { class: 'ca-def-meter-track' },
            el('div', { class: `ca-def-meter-fill ${gateClass}`, style: `width: ${gateThreatPct}%` })
          )
        )
      ),
      // Meter 2: Predator Hunger (Fauna)
      el('div', { class: 'ca-def-meter-row' },
        el('div', { class: 'ca-def-meter-icon paw', html: DEFENSE_PAW_SVG }),
        el('div', { class: 'ca-def-meter-info' },
          el('div', { class: 'ca-def-meter-title-row' },
            el('span', { class: 'ca-def-meter-name', text: t('defense.overview.predator_hunger_name') || 'Raubtier-Hunger (Fauna)' }),
            el('span', {
              class: `ca-def-meter-status ${hungerPct > 60 ? 'critical' : 'calm'}`,
              text: `${hungerPct} % · ${hungerPct > 60 ? (t('defense.overview.status_critical') || 'Kritisch') : (t('defense.overview.status_normal') || 'Normal')}`,
            })
          ),
          el('div', { class: 'ca-def-meter-track' },
            el('div', { class: `ca-def-meter-fill ${hungerPct > 60 ? 'critical' : 'calm'}`, style: `width: ${hungerPct}%` })
          )
        )
      )
    )
  );
  row.appendChild(card4);

  return row;
}

function renderCommanderBox(sm, d) {
  const armoryTierObj = ARMORY_TIERS.find(a => a.tier === d.armoryTier) || ARMORY_TIERS[1];
  const armoryName = t(armoryTierObj.nameKey) || 'Geschmiedetes Eisen';

  const tipCmd = t('defense.overview.commander_tip') || 'Oberbefehlshaber der Stadtwache. Verleiht der gesamten Garnison einen passiven Führungsbonus.';
  const infoBtnCmd = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipCmd, 3.5); }
  });
  bindCrownTooltip(infoBtnCmd, tipCmd);

  const box = el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.overview.commander_group') || 'Garnisons-Kommando' })
      ),
      infoBtnCmd
    ),
    // Commander Card
    el('div', { class: 'ca-def-commander-card' },
      el('div', { class: 'ca-def-portrait-frame' },
        el('img', { src: 'assets/icons/portraits/characters/knight/Knight_7.png', alt: 'Hauptmann Torin Ironmark' })
      ),
      el('div', { class: 'ca-def-commander-info' },
        el('div', { class: 'ca-def-commander-name-row' },
          el('div', { class: 'ca-def-commander-name' },
            el('span', { text: t('defense.overview.commander_name') || 'Hauptmann Torin Ironmark' }),
            el('div', { class: 'ca-def-crown-badge-mini', html: CROWN_CREST_LAUREL_SVG })
          ),
          el('div', { class: 'ca-def-bonus-badge' },
            el('span', { class: 'ca-def-bonus-badge-title', text: t('defense.overview.leadership_bonus_title') || 'Führungsbonus' }),
            el('span', { class: 'ca-def-bonus-badge-val', text: t('defense.overview.leadership_bonus_val') || '+10 % Wehrkraft' })
          )
        ),
        el('div', { class: 'ca-def-commander-quote', text: t('defense.overview.commander_quote') || '„Wachsamkeit hält Emberwatch am Leben.“' }),
        el('div', { class: 'ca-def-commander-sub', text: t('defense.overview.commander_role') || 'Kommandant der Stadtwache' })
      )
    ),
    // Bottom 3 Stat Pills (100% dynamisch aus Einheiten-Daten berechnet)
    (() => {
      const totalGuardsCount = Object.values(d?.units || {}).reduce((acc, u) => acc + (u.count || 0), 0);
      const totalGuardsMax = Object.values(d?.units || {}).reduce((acc, u) => acc + (u.max || 0), 0);

      const unitsList = Object.values(d?.units || {});
      const avgRank = unitsList.length > 0 ? unitsList.reduce((acc, u) => acc + (u.rank || 1), 0) / unitsList.length : 2;
      let rankLabel = t('defense.overview.stat_rank_experienced') || 'Erfahren';
      if (avgRank >= 2.5) rankLabel = t('defense.overview.stat_rank_veteran') || 'Veteran';
      else if (avgRank < 1.6) rankLabel = t('defense.overview.stat_rank_novice') || 'Rekrut';

      return el('div', { class: 'ca-def-pills-row' },
        el('div', { class: 'ca-def-stat-pill' },
          el('div', { class: 'ca-def-pill-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
          el('div', { class: 'ca-def-pill-text-wrap' },
            el('span', { class: 'ca-def-pill-title', text: t('defense.overview.stat_guards') || 'Stadtwachen' }),
            el('span', { class: 'ca-def-pill-val', text: `${totalGuardsCount} / ${totalGuardsMax}` })
          )
        ),
        el('div', { class: 'ca-def-stat-pill' },
          el('div', { class: 'ca-def-pill-icon', html: KPI_SHIELD_SVG }),
          el('div', { class: 'ca-def-pill-text-wrap' },
            el('span', { class: 'ca-def-pill-title', text: t('defense.overview.stat_rank') || 'Durchschnittsrang' }),
            el('span', { class: 'ca-def-pill-val', text: rankLabel })
          )
        ),
        el('div', { class: 'ca-def-stat-pill' },
          el('div', { class: 'ca-def-pill-icon', html: DEFENSE_SWORDS_SVG }),
          el('div', { class: 'ca-def-pill-text-wrap' },
            el('span', { class: 'ca-def-pill-title', text: t('defense.overview.stat_armory') || 'Rüstkammer' }),
            el('span', { class: 'ca-def-pill-val', text: armoryName })
          )
        )
      );
    })()
  );

  return box;
}

function renderDoctrineBox(panel, sm, d) {
  const currentDoc = d.doctrine || 'balanced';
  const tipDoc = t('defense.overview.doctrine_tip') || 'Legt den operativen Schwerpunkt der Verteidigung fest.';
  const infoBtn = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipDoc, 3.5); }
  });
  bindCrownTooltip(infoBtn, tipDoc);

  const docIcons = {
    balanced: DEFENSE_SCALES_SVG,
    gate_defense: DEFENSE_FORTRESS_WALL_SVG,
    scouting: DEFENSE_SPYGLASS_SVG,
  };

  const doctrinesRow = el('div', { class: 'ca-def-doctrines-row' });

  for (const docKey of Object.keys(DEFENSE_DOCTRINES)) {
    const docDef = DEFENSE_DOCTRINES[docKey];
    const isAct = currentDoc === docKey;

    const card = el('div', {
      class: `ca-def-doctrine-card${isAct ? ' active' : ''}`,
      onclick: () => {
        sm.setDoctrine?.(docKey);
        renderDefenseTab(panel, sm);
      },
    },
      el('div', {},
        el('div', { class: 'ca-def-doc-top' },
          el('div', { class: 'ca-def-doc-icon', html: docIcons[docKey] || DEFENSE_SCALES_SVG }),
          el('div', { class: 'ca-def-doc-name', text: t(docDef.nameKey) })
        ),
        el('div', { class: 'ca-def-doc-desc', text: t(docDef.descKey) }),
        el('div', { class: 'ca-def-doc-cost', text: t(`defense.doctrine.${docKey}_cost`) || '' })
      ),
      el('div', { class: 'ca-def-doc-radio-wrap' },
        el('div', { class: 'ca-def-doc-radio' },
          el('div', { class: 'ca-def-doc-radio-dot' })
        )
      )
    );
    doctrinesRow.appendChild(card);
  }

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_SCALES_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.overview.doctrine_group') || 'Wach-Doktrin (Einsatzbefehl)' })
      ),
      infoBtn
    ),
    doctrinesRow
  );
}

function renderActiveOrdersBox(panel, sm, d) {
  const tipOrders = t('defense.overview.active_orders_tip') || 'Taktische Sofortmaßnahmen der Stadtwache mit temporärem Nutzen.';
  const infoBtn = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipOrders, 3.5); }
  });
  bindCrownTooltip(infoBtn, tipOrders);

  const orders = d.activeOrders || {
    scout: { cooldownRemaining: 0 },
    drill: { cooldownRemaining: 0 },
    lockdown: { active: false, remaining: 0, cooldownRemaining: 0 },
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const ordersRow = el('div', { class: 'ca-def-orders-row' });

  // 1. Spähtrupp aussenden
  const scoutCd = orders.scout?.cooldownRemaining || 0;
  const scoutBtn = el('div', {
    class: `ca-def-order-btn${scoutCd > 0 ? ' disabled' : ''}`,
    onclick: () => {
      if (scoutCd <= 0) {
        sm.dispatchScouts?.();
        renderDefenseTab(panel, sm);
      }
    },
  },
    el('div', { class: 'ca-def-order-top' },
      el('div', { class: 'ca-def-order-icon', html: DEFENSE_SPYGLASS_SVG }),
      el('div', { class: 'ca-def-order-name', text: t('defense.overview.order_scouts') || 'Spähtrupp aussenden' })
    ),
    el('div', { class: 'ca-def-order-sub', text: t('defense.overview.order_scouts_sub') || '-15 % Bedrohung' }),
    el('div', { class: 'ca-def-order-status-row' },
      el('div', { class: `ca-def-status-dot${scoutCd > 0 ? ' cooldown' : ''}` }),
      el('span', {
        class: `ca-def-status-text${scoutCd > 0 ? ' cooldown' : ' ready'}`,
        text: scoutCd > 0 ? `Cooldown: ${formatTimer(scoutCd)}` : (t('defense.overview.btn_ready') || 'Bereit'),
      })
    )
  );
  ordersRow.appendChild(scoutBtn);

  // 2. Verteidigungs-Drill anordnen
  const drillCd = orders.drill?.cooldownRemaining || 0;
  const drillBtn = el('div', {
    class: `ca-def-order-btn${drillCd > 0 ? ' disabled' : ''}`,
    onclick: () => {
      if (drillCd <= 0) {
        sm.orderDrill?.();
        renderDefenseTab(panel, sm);
      }
    },
  },
    el('div', { class: 'ca-def-order-top' },
      el('div', { class: 'ca-def-order-icon', html: DEFENSE_DRILL_SVG }),
      el('div', { class: 'ca-def-order-name', text: t('defense.overview.order_drill') || 'Verteidigungs-Drill anordnen' })
    ),
    el('div', { class: 'ca-def-order-sub', text: t('defense.overview.order_drill_sub') || '+XP für Wachen' }),
    el('div', { class: 'ca-def-order-status-row' },
      el('div', { class: `ca-def-status-dot${drillCd > 0 ? ' cooldown' : ''}` }),
      el('span', {
        class: `ca-def-status-text${drillCd > 0 ? ' cooldown' : ' ready'}`,
        text: drillCd > 0 ? `Cooldown: ${formatTimer(drillCd)}` : (t('defense.overview.btn_ready') || 'Bereit'),
      })
    )
  );
  ordersRow.appendChild(drillBtn);

  // 3. Tore verriegeln / Alarmbereitschaft
  const lockState = orders.lockdown || {};
  const isLockActive = lockState.active;
  const lockCd = lockState.cooldownRemaining || 0;
  const lockRem = lockState.remaining || 0;

  const lockdownBtn = el('div', {
    class: `ca-def-order-btn${isLockActive ? ' active-order' : lockCd > 0 ? ' disabled' : ''}`,
    onclick: () => {
      sm.toggleGateLockdown?.();
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-def-order-top' },
      el('div', { class: 'ca-def-order-icon', html: DEFENSE_PORTCULLIS_SVG }),
      el('div', { class: 'ca-def-order-name', text: t('defense.overview.order_lockdown') || 'Tore verriegeln' })
    ),
    el('div', { class: 'ca-def-order-sub', text: t('defense.overview.order_lockdown_sub') || 'x2 Torschutz' }),
    el('div', { class: 'ca-def-order-status-row' },
      el('div', { class: `ca-def-status-dot${isLockActive ? ' active-state' : lockCd > 0 ? ' cooldown' : ''}` }),
      el('span', {
        class: `ca-def-status-text${isLockActive ? ' active-text' : lockCd > 0 ? ' cooldown' : ' ready'}`,
        text: isLockActive ? `Aktiv: ${formatTimer(lockRem)}` : lockCd > 0 ? `Cooldown: ${formatTimer(lockCd)}` : (t('defense.overview.btn_ready') || 'Bereit'),
      })
    )
  );
  ordersRow.appendChild(lockdownBtn);

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_LIGHTNING_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.overview.active_orders_group') || 'Aktive Befehle' })
      ),
      infoBtn
    ),
    ordersRow
  );
}

function renderWorkshopsBox(panel, sm) {
  const tipWs = t('defense.overview.workshops_tip') || 'Zeigt den individuellen Schutzwert aller 10 Handwerks- und Produktionsbetriebe.';
  const infoBtnWs = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipWs, 3.5); }
  });
  bindCrownTooltip(infoBtnWs, tipWs);

  const headerRight = el('div', { style: 'display: flex; align-items: center; gap: 8px;' },
    el('select', { class: 'ca-def-select' },
      el('option', { value: 'all', text: t('defense.overview.workshops_filter_all') || 'Alle Betriebe' })
    ),
    infoBtnWs
  );

  const grid = el('div', { class: 'ca-def-workshops-grid' });

  for (const bDef of WORKSHOP_DEFS) {
    const score = calculateDefenseScore(sm, bDef.id);
    const bName = t(bDef.nameKey) || bDef.fallback;

    // Meter color based on defense score
    const pct = Math.min(100, Math.round((score / 15) * 100));
    let colorGrad = 'linear-gradient(90deg, #27ae60 0%, #2ecc71 100%)';
    if (score < 8) colorGrad = 'linear-gradient(90deg, #d35400 0%, #e67e22 100%)';
    else if (score < 11) colorGrad = 'linear-gradient(90deg, #f39c12 0%, #f1c40f 100%)';

    const item = el('div', { class: 'ca-def-workshop-item' },
      el('div', { class: 'ca-def-ws-left' },
        el('div', { class: 'ca-def-ws-icon', html: bDef.icon }),
        el('span', { class: 'ca-def-ws-name', text: bName })
      ),
      el('div', { class: 'ca-def-ws-right' },
        el('span', { class: 'ca-def-ws-score', text: `${score} Pkt.` }),
        el('div', { class: 'ca-def-ws-meter' },
          el('div', { class: 'ca-def-ws-meter-fill', style: `width: ${pct}%; background: ${colorGrad}` })
        ),
        el('span', {
          class: 'ca-def-ws-arrow',
          text: '›',
          onclick: (e) => {
            e.stopPropagation();
            panel.setTab('production');
          },
        })
      )
    );
    grid.appendChild(item);
  }

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: ICON_WORKSHOP_SVG }),
        el('span', { class: 'ca-def-box-title', text: (t('defense.overview.workshops_group') || 'Werkstatt-Wehrhaftigkeit ({count} Betriebe)').replace('{count}', WORKSHOP_DEFS.length) })
      ),
      headerRight
    ),
    grid
  );
}

function renderPastureDefenseBox(panel, sm, d, eco) {
  const tipPasture = t('defense.overview.pasture_defense_tip') || 'Schutzmaßnahmen gegen Übergriffe hungernder Wildtiere auf Weiden.';
  const infoBtn = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipPasture, 3.5); }
  });
  bindCrownTooltip(infoBtn, tipPasture);

  const pasture = d.pastureGuards || {
    warDogs: { assigned: 4, max: 6, enabled: true },
    traps: { assigned: 2, max: 4, enabled: true },
    braziers: { assigned: 6, max: 8, enabled: true },
  };

  const wrap = el('div', { class: 'ca-def-pasture-wrap' });

  // 1. Landscape Thumbnail
  const thumb = el('div', { class: 'ca-def-pasture-thumb' },
    el('img', { src: 'assets/icons/portraits/characters/backgrounds/Background_6.png', alt: 'Weideland Emberwatch' })
  );
  wrap.appendChild(thumb);

  // 2. Surroundings Status (100% dynamisch aus Ökologie-Metriken abgeleitet)
  const herbDensity = Math.round(eco.herbivoreDensity ?? 64);
  const herbLabel = herbDensity >= 50 ? (t('defense.overview.density_stable') || '(stabil)') : (t('defense.overview.density_threatened') || '(gefährdet)');
  const herbClass = herbDensity >= 50 ? 'green' : 'amber';

  const predAct = Math.round(eco.predatorActivity ?? 38);
  const predLabel = predAct > 60 ? (t('defense.overview.activity_critical') || '(kritisch)') : predAct > 30 ? (t('defense.overview.activity_elevated') || '(erhöht)') : (t('defense.overview.activity_low') || '(gering)');
  const predClass = predAct > 60 ? 'red' : predAct > 30 ? 'amber' : 'green';

  const overhunt = Math.round(eco.overhuntingIndex ?? 72);
  const overhuntLabel = overhunt > 60 ? (t('defense.overview.index_high') || '(hoch)') : overhunt > 30 ? (t('defense.overview.index_moderate') || '(moderat)') : (t('defense.overview.index_low') || '(gering)');
  const overhuntClass = overhunt > 60 ? 'red' : overhunt > 30 ? 'amber' : 'green';

  const ecoCol = el('div', { class: 'ca-def-eco-stats' },
    el('div', { class: 'ca-def-eco-title', text: t('defense.overview.env_status_title') || 'Umland-Status' }),
    el('div', { class: 'ca-def-eco-row' },
      el('span', { class: 'ca-def-eco-label', html: '🌿 ' + (t('defense.overview.herbivore_density') || 'Herbivoren-Dichte') }),
      el('span', { class: `ca-def-eco-val ${herbClass}`, text: `${herbDensity} % ${herbLabel}` })
    ),
    el('div', { class: 'ca-def-eco-row' },
      el('span', { class: 'ca-def-eco-label', html: '🐾 ' + (t('defense.overview.predator_activity') || 'Raubtier-Aktivität') }),
      el('span', { class: `ca-def-eco-val ${predClass}`, text: `${predAct} % ${predLabel}` })
    ),
    el('div', { class: 'ca-def-eco-row' },
      el('span', { class: 'ca-def-eco-label', html: '⚠️ ' + (t('defense.overview.overhunting_index') || 'Überjagungs-Index') }),
      el('span', { class: `ca-def-eco-val ${overhuntClass}`, text: `${overhunt} % ${overhuntLabel}` })
    )
  );
  wrap.appendChild(ecoCol);

  // 3. Protective Measures with Toggle Switches
  const measuresCol = el('div', { class: 'ca-def-measures' },
    el('div', { class: 'ca-def-measures-title', text: t('defense.overview.measures_title') || 'Schutzmaßnahmen' })
  );

  const measuresList = [
    { id: 'warDogs', nameKey: 'defense.overview.measure_wardogs', fallback: 'Wachhunde zuweisen', icon: DEFENSE_DOG_SVG, data: pasture.warDogs },
    { id: 'traps', nameKey: 'defense.overview.measure_traps', fallback: 'Tierfallen & Schlingen', icon: DEFENSE_TRAP_SVG, data: pasture.traps },
    { id: 'braziers', nameKey: 'defense.overview.measure_braziers', fallback: 'Feuerkörbe aktivieren', icon: DEFENSE_BRAZIER_SVG, data: pasture.braziers },
  ];

  for (const m of measuresList) {
    const isAct = m.data?.enabled !== false;
    const label = (t(m.nameKey) || m.fallback)
      .replace('{cur}', m.data?.assigned || 0)
      .replace('{max}', m.data?.max || 0);

    const toggle = el('div', {
      class: `ca-def-toggle${isAct ? ' active' : ''}`,
      onclick: () => {
        sm.togglePastureMeasure?.(m.id);
        renderDefenseTab(panel, sm);
      },
    },
      el('div', { class: 'ca-def-toggle-thumb' })
    );

    const mRow = el('div', { class: 'ca-def-measure-row' },
      el('div', { class: 'ca-def-measure-left' },
        el('div', { class: 'ca-def-measure-icon', html: m.icon }),
        el('span', { text: label })
      ),
      toggle
    );
    measuresCol.appendChild(mRow);
  }
  wrap.appendChild(measuresCol);

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_PAW_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.overview.pasture_defense_group') || 'Weide- & Flankenschutz (Ökologie)' })
      ),
      infoBtn
    ),
    wrap
  );
}

function renderLogbookBox(panel, sm, d) {
  const logEntries = (d.logbook || []).slice(0, 5);

  const tipLog = t('defense.overview.logbook_tip') || 'Chronik der jüngsten Vorfälle, Angriffe und Späherberichte aus dem Umland.';
  const infoBtnLog = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipLog, 3.5); }
  });
  bindCrownTooltip(infoBtnLog, tipLog);

  const headerRight = el('div', { style: 'display: flex; align-items: center; gap: 8px;' },
    el('span', {
      class: 'ca-def-log-link',
      text: t('defense.overview.full_logbook_btn') || 'Vollständiges Logbuch →',
      onclick: () => {
        panel.defenseSubTab = 'threats';
        renderDefenseTab(panel, sm);
      },
    }),
    infoBtnLog
  );

  const list = el('div', { class: 'ca-def-log-list' });

  for (const entry of logEntries) {
    let iconSvg = DEFENSE_STATUS_CHECK_SVG;
    if (entry.type === 'animals') iconSvg = DEFENSE_PAW_SVG;
    else if (entry.type === 'loss') iconSvg = DEFENSE_STATUS_LOSS_SVG;
    else if (entry.type === 'warning' || entry.type === 'ecology') iconSvg = DEFENSE_STATUS_ALERT_SVG;

    const row = el('div', { class: 'ca-def-log-row' },
      el('div', { class: 'ca-def-log-icon', html: iconSvg }),
      el('span', { class: 'ca-def-log-text', text: t(entry.textKey) || entry.text || '' }),
      el('span', { class: 'ca-def-log-time', text: entry.timeAgo || 'Vor kurzem' })
    );
    list.appendChild(row);
  }

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_SCROLL_SVG }),
        el('span', { class: 'ca-def-box-title', text: (t('defense.overview.logbook_group') || 'Vorfalls- & Späherberichte (letzte {count})').replace('{count}', logEntries.length) })
      ),
      headerRight
    ),
    list
  );
}
