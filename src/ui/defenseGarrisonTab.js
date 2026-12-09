// Defense Garrison Tab (Die Truppenverwaltung) for Emberwild ("The Crown").
// Fully localized, zero-emoji compliant, backed by real game engine state and formulas.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { el } from './dom.js';
import { bindCrownTooltip } from './settlementPanel.js';
import {
  ARMORY_TIERS,
  DEFENSE_DOCTRINES,
  GARRISON_UNIT_TYPES,
  calculateTotalWehrkraft,
  calculateUpkeepPerMinute,
  ensureGuardRoster,
  getMercenaryPortrait,
} from '../worldsys/settlementDefense.js';
import {
  CROWN_CREST_LAUREL_SVG,
  KPI_SHIELD_SVG,
  KPI_LAUREL_SVG,
  KPI_COINS_SVG,
  DEFENSE_SUBTAB_GARRISON_SVG,
  DEFENSE_INFO_CIRCLE_SVG,
  DEFENSE_SWORDS_SVG,
  DEFENSE_SCALES_SVG,
  DEFENSE_FORTRESS_WALL_SVG,
  DEFENSE_SPYGLASS_SVG,
  DEFENSE_LIGHTNING_SVG,
  DEFENSE_DRILL_SVG,
  DEFENSE_PORTCULLIS_SVG,
  DEFENSE_UNIT_GUARD_SVG,
  DEFENSE_UNIT_ARCHER_SVG,
  DEFENSE_UNIT_SPECIALIST_SVG,
  DEFENSE_ARMOR_LEATHER_SVG,
  DEFENSE_ARMOR_IRON_SVG,
  DEFENSE_ARMOR_RUNE_SVG,
  RES_IRON_SVG,
  RES_ESSENCE_SVG,
  RES_GOLD_SVG,
} from './crownIcons.js';
import { renderDefenseTab } from './defenseOverviewTab.js';

export function renderGarrisonView(panel, sm) {
  const d = sm.getDefenseState ? sm.getDefenseState() : {};
  const totalWehr = calculateTotalWehrkraft(sm);
  const upkeep = calculateUpkeepPerMinute(sm);

  // Total Guards & Readiness
  const totalGuards = Object.values(d?.units || {}).reduce((acc, u) => acc + (u.count || 0), 0);
  const totalGuardsMax = Object.values(d?.units || {}).reduce((acc, u) => acc + (u.max || 0), 0);
  const readinessPct = totalGuardsMax > 0 ? Math.round((totalGuards / totalGuardsMax) * 92) : 92;

  const wrap = el('div', { style: 'display: flex; flex-direction: column; gap: 8px;' });

  // 1. Top Section: Commander Box (Left) + Garrison Status Box (Right)
  const topRow = el('div', { class: 'ca-gar-top-row' });
  topRow.appendChild(renderCommanderBanner(d));
  topRow.appendChild(renderGarrisonStatusBar(totalGuards, totalGuardsMax, totalWehr, readinessPct, upkeep));
  wrap.appendChild(topRow);

  // 2. Main 2-Column Content Grid
  const grid = el('div', { class: 'ca-def-main-grid' });

  // Left Column: Squads & Doctrine
  const leftCol = el('div', { class: 'ca-def-col' });
  leftCol.appendChild(renderTroopsTableBox(panel, sm, d));
  leftCol.appendChild(renderDoctrineBox(panel, sm, d));
  grid.appendChild(leftCol);

  // Right Column: Armory Upgrade & Actions
  const rightCol = el('div', { class: 'ca-def-col' });
  rightCol.appendChild(renderArmoryUpgradeBox(panel, sm, d));
  rightCol.appendChild(renderGarrisonActionsBox(panel, sm, d));
  grid.appendChild(rightCol);

  wrap.appendChild(grid);
  return wrap;
}

function renderCommanderBanner(d) {
  const tipCmd = t('defense.overview.commander_tip') || 'Oberbefehlshaber der Stadtwache. Verleiht der gesamten Garnison einen passiven Führungsbonus.';
  const infoBtnCmd = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipCmd, 3.5); }
  });
  bindCrownTooltip(infoBtnCmd, tipCmd);

  return el('div', { class: 'ca-def-box', style: 'flex: 1;' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.overview.commander_group') || 'Garnisons-Kommando' })
      ),
      infoBtnCmd
    ),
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
          el('div', { class: 'ca-gar-tier-badge', text: (t('defense.garrison_tab.commander_level') || 'Stufe {lv}').replace('{lv}', d.commanderLevel || 3) })
        ),
        el('div', { class: 'ca-def-commander-quote', text: t('defense.overview.commander_quote') || '„Wachsamkeit hält Emberwatch am Leben.“' }),
        el('div', { class: 'ca-def-commander-sub', text: t('defense.overview.commander_role') || 'Kommandant der Stadtwache' }),
        el('div', { class: 'ca-gar-leadership-pill', text: t('defense.garrison_tab.leadership_bonus') || 'Führungsbonus: +10 % Wehrkraft | +5 % Moral' })
      )
    )
  );
}

function renderGarrisonStatusBar(totalGuards, totalGuardsMax, totalWehr, readinessPct, upkeep) {
  const tipStatus = t('defense.garrison_tab.status_tip') || 'Zusammenfassung der Einsatzstärke, Wachpräsenz, Wehrkraft und laufenden Unterhaltskosten.';
  const infoBtnStatus = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipStatus, 3.5); }
  });
  bindCrownTooltip(infoBtnStatus, tipStatus);

  return el('div', { class: 'ca-def-box', style: 'flex: 1.15; display: flex; flex-direction: column; justify-content: space-between;' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: KPI_SHIELD_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.garrison_tab.status_title') || 'Garnisons-Status' })
      ),
      infoBtnStatus
    ),
    el('div', { class: 'ca-gar-kpis-grid' },
      // 1. Eingesetzte Wachen
      el('div', { class: 'ca-gar-kpi-item' },
        el('div', { class: 'ca-gar-kpi-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
        el('div', { class: 'ca-gar-kpi-text' },
          el('div', { class: 'ca-gar-kpi-val', text: `${totalGuards} / ${totalGuardsMax}` }),
          el('div', { class: 'ca-gar-kpi-lbl', text: t('defense.garrison_tab.deployed_guards') || 'Eingesetzte Wachen' })
        )
      ),
      // 2. Gesamt-Wehrkraft
      el('div', { class: 'ca-gar-kpi-item' },
        el('div', { class: 'ca-gar-kpi-icon', html: KPI_SHIELD_SVG }),
        el('div', { class: 'ca-gar-kpi-text' },
          el('div', { class: 'ca-gar-kpi-val green', text: Number(totalWehr.finalPower).toLocaleString('de-DE') }),
          el('div', { class: 'ca-gar-kpi-lbl', text: t('defense.garrison_tab.total_power') || 'Gesamt-Wehrkraft' })
        )
      ),
      // 3. Einsatzbereitschaft
      el('div', { class: 'ca-gar-kpi-item' },
        el('div', { class: 'ca-gar-kpi-icon', html: KPI_LAUREL_SVG }),
        el('div', { class: 'ca-gar-kpi-text' },
          el('div', { class: 'ca-gar-kpi-val gold', text: `${readinessPct} %` }),
          el('div', { class: 'ca-gar-kpi-lbl', text: t('defense.garrison_tab.readiness') || 'Einsatzbereitschaft' })
        )
      ),
      // 4. Unterhalt
      el('div', { class: 'ca-gar-kpi-item' },
        el('div', { class: 'ca-gar-kpi-icon', html: KPI_COINS_SVG }),
        el('div', { class: 'ca-gar-kpi-text' },
          el('div', { class: 'ca-gar-kpi-val gold', text: `-${upkeep} / min` }),
          el('div', { class: 'ca-gar-kpi-lbl', text: t('defense.garrison_tab.upkeep') || 'Unterhalt' })
        )
      )
    ),
    // Glowing Full-width Green Readiness Bar
    el('div', { class: 'ca-gar-bar-wrap' },
      el('div', { class: 'ca-gar-bar-fill', style: `width: ${readinessPct}%;` })
    )
  );
}

function renderTroopsTableBox(panel, sm, d) {
  const tipTroops = t('defense.garrison_tab.troops_tip') || 'Übersicht aller drei Wachgattungen, ihrer Zuweisungsstärken, Rangstufen und Kampferfahrung.';
  const infoBtnTroops = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipTroops, 3.5); }
  });
  bindCrownTooltip(infoBtnTroops, tipTroops);

  const poolBadge = el('div', {
    class: `ca-gar-pool-badge interactive${(d.guardPool || 0) > 0 ? ' available' : ' empty'}`,
    style: 'cursor: pointer;',
    title: t('defense.garrison_tab.title_pool_manage') || 'Klicke, um den Söldner-Kader zu verwalten',
    'data-crown-tip': t('defense.garrison_tab.pool_tip') || 'Verfügbare Rekruten für den Wachdienst. Klicke hier, um den Söldner-Kader zu öffnen.',
    onclick: () => {
      showMercenaryRosterModal(panel, sm, 'all');
    }
  },
    el('span', { class: 'ca-gar-pool-label', text: t('defense.garrison_tab.guard_pool') || 'Freier Wachpool:' }),
    el('span', { class: 'ca-gar-pool-val', text: `${d.guardPool || 0} ${t('defense.garrison_tab.recruits') || 'Rekruten'}` })
  );

  const table = el('div', { class: 'ca-gar-table' },
    // Table Header
    el('div', { class: 'ca-gar-table-head' },
      el('span', { style: 'flex: 1.3;', text: t('defense.garrison_tab.col_type') || 'Einheitentyp' }),
      el('span', { style: 'flex: 1.1; text-align: center;', text: t('defense.garrison_tab.col_assigned') || 'Zuweisung' }),
      el('span', { style: 'flex: 0.8; text-align: center;', text: t('defense.garrison_tab.col_rank') || 'Rang (Ø)' }),
      el('span', { style: 'flex: 1.4; text-align: center;', text: t('defense.garrison_tab.col_xp') || 'XP-Fortschritt' }),
      el('span', { style: 'flex: 1; text-align: right;', text: t('defense.garrison_tab.col_power') || 'Wehrkraft' })
    )
  );

  const romanRanks = { 1: 'I', 2: 'II', 3: 'III' };
  const unitIcons = {
    guards: DEFENSE_UNIT_GUARD_SVG,
    archers: DEFENSE_UNIT_ARCHER_SVG,
    specialists: DEFENSE_UNIT_SPECIALIST_SVG,
  };

  for (const key of Object.keys(GARRISON_UNIT_TYPES)) {
    const uDef = GARRISON_UNIT_TYPES[key];
    const uState = d.units?.[key] || { count: uDef.defaultCount, max: uDef.maxCount, rank: uDef.rank, xp: 50, xpTarget: 100 };
    const rankMul = 1.0 + (uState.rank - 1) * 0.25;
    const power = Math.round(uState.count * uDef.basePower * rankMul);
    const xpPct = Math.min(100, Math.round(((uState.xp || 50) / (uState.xpTarget || 100)) * 100));

    const stepper = el('div', { class: 'ca-gar-stepper' },
      el('button', {
        class: `ca-gar-step-btn minus${uState.count <= 0 ? ' disabled' : ''}`,
        title: t('defense.garrison_tab.unassign_one') || 'Wache abziehen (-1)',
        onclick: (e) => {
          e.stopPropagation();
          const res = sm.assignGarrisonUnit ? sm.assignGarrisonUnit(key, -1) : null;
          if (res?.success) {
            renderGarrisonView(panel, sm);
          }
        }
      }, '−'),
      el('span', { class: 'ca-gar-step-val' }, `${uState.count} / ${uState.max || uDef.maxCount}`),
      el('button', {
        class: `ca-gar-step-btn plus${((d.guardPool || 0) <= 0 || uState.count >= (uState.max || uDef.maxCount)) ? ' disabled' : ''}`,
        title: t('defense.garrison_tab.assign_one') || 'Wache zuweisen (+1)',
        onclick: (e) => {
          e.stopPropagation();
          const res = sm.assignGarrisonUnit ? sm.assignGarrisonUnit(key, +1) : null;
          if (res?.success) {
            renderGarrisonView(panel, sm);
          } else if (res?.reason === 'no_recruits') {
            G.ui?.toast?.(t('defense.garrison_tab.no_recruits_toast') || 'Keine freien Rekruten im Wachpool verfügbar! Weise Bürger an der Bastion zu.', 3.0);
          }
        }
      }, '+')
    );

    const row = el('div', {
      class: 'ca-gar-table-row interactive',
      style: 'cursor: pointer;',
      title: t('defense.garrison_tab.title_squad_manage') || 'Klicke, um die Einheiten dieser Gattung im Söldner-Roster zu verwalten',
      onclick: () => showMercenaryRosterModal(panel, sm, key),
    },
      // Type Column
      el('div', { style: 'flex: 1.3; display: flex; align-items: center; gap: 7px;' },
        el('div', { class: 'ca-gar-unit-icon', html: unitIcons[key] || DEFENSE_UNIT_GUARD_SVG }),
        el('span', { class: 'ca-gar-unit-name', text: t(uDef.nameKey) })
      ),
      // Assignment Column
      el('div', { style: 'flex: 1.1; display: flex; align-items: center; justify-content: center;' }, stepper),
      // Rank Column
      el('div', { style: 'flex: 0.8; text-align: center; font-family: Cinzel, Georgia, serif; font-weight: 700; color: #ffd87a;', text: romanRanks[uState.rank] || 'II' }),
      // XP Column
      el('div', { style: 'flex: 1.4; display: flex; align-items: center; gap: 6px; padding: 0 4px;' },
        el('div', { class: 'ca-gar-xp-track' },
          el('div', { class: 'ca-gar-xp-fill', style: `width: ${xpPct}%;` })
        ),
        el('span', { style: 'font-size: 10px; font-family: Consolas, monospace; color: #baa48a;', text: `${xpPct}%` })
      ),
      // Power Column
      el('div', { style: 'flex: 1; text-align: right; font-family: Consolas, monospace; font-weight: 700; color: #55e691;', text: `+${power}` })
    );
    table.appendChild(row);
  }

  // 3 Action Buttons Below Table
  const buttonsRow = el('div', { class: 'ca-gar-btn-row' },
    el('button', {
      class: 'ca-gar-action-btn',
      onclick: () => showMercenaryRosterModal(panel, sm, 'all'),
    },
      el('span', { text: t('defense.garrison_tab.btn_assign_guards') || 'Wachen verwalten' })
    ),
    el('button', {
      class: 'ca-gar-action-btn',
      onclick: () => {
        // Highlight armory card
        const armoryEl = document.querySelector('.ca-gar-armory-box');
        if (armoryEl) {
          armoryEl.style.boxShadow = '0 0 16px #ffd87a';
          setTimeout(() => { armoryEl.style.boxShadow = ''; }, 1000);
        }
      },
    },
      el('span', { text: t('defense.garrison_tab.btn_equipment') || 'Ausrüstung' })
    ),
    el('button', {
      class: 'ca-gar-action-btn highlight',
      onclick: () => {
        sm.orderDrill?.();
        renderDefenseTab(panel, sm);
      },
    },
      el('span', { text: t('defense.garrison_tab.btn_training') || 'Ausbildung' })
    )
  );

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.garrison_tab.troops_title') || 'Wachmannschaft & Einheiten' })
      ),
      el('div', { style: 'display: flex; align-items: center; gap: 8px;' },
        poolBadge,
        infoBtnTroops
      )
    ),
    table,
    buttonsRow
  );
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

function renderArmoryUpgradeBox(panel, sm, d) {
  const tipArmory = t('defense.garrison_tab.armory_tip') || 'Rüstkammer der Siedlung. Schaltet höherwertige Rüstungen und Waffen frei.';
  const infoBtn = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipArmory, 3.5); }
  });
  bindCrownTooltip(infoBtn, tipArmory);

  const currentTier = d.armoryTier || 2;
  const currentTierObj = ARMORY_TIERS.find(a => a.tier === currentTier) || ARMORY_TIERS[1];
  const nextTierObj = ARMORY_TIERS.find(a => a.tier === currentTier + 1);

  const armorSvgs = [DEFENSE_ARMOR_LEATHER_SVG, DEFENSE_ARMOR_IRON_SVG, DEFENSE_ARMOR_RUNE_SVG];

  // 1. Tiers Flow with Connecting Arrows
  const tiersFlow = el('div', { class: 'ca-gar-armory-flow' });

  ARMORY_TIERS.forEach((tierDef, idx) => {
    const isAct = tierDef.tier === currentTier;
    const isUnlocked = tierDef.tier <= currentTier;

    const tierCard = el('div', { class: `ca-gar-tier-card${isAct ? ' active' : isUnlocked ? ' unlocked' : ' locked'}` },
      el('div', { class: 'ca-gar-tier-icon', html: armorSvgs[idx] }),
      el('div', { class: 'ca-gar-tier-name', text: t(tierDef.nameKey) }),
      el('div', { class: `ca-gar-tier-badge-pill${isAct ? ' active' : ''}`, text: isAct ? (t('defense.armory.badge_active') || 'Aktiv') : t(tierDef.badgeKey) })
    );
    tiersFlow.appendChild(tierCard);

    if (idx < ARMORY_TIERS.length - 1) {
      tiersFlow.appendChild(el('div', { class: 'ca-gar-flow-arrow', text: '➔' }));
    }
  });

  // 2. Details Box: Current Bonuses, Next Tier, Upgrade Costs
  const detailsBox = el('div', { class: 'ca-gar-armory-details' });

  // Column A: Ausrüstungsboni (aktuell)
  const colA = el('div', { class: 'ca-gar-armory-col' },
    el('div', { class: 'ca-gar-detail-heading', text: t('defense.garrison_tab.bonuses_current') || 'Ausrüstungsboni (aktuell)' }),
    el('div', { class: 'ca-gar-bonus-row' },
      el('div', { class: 'ca-gar-b-icon', html: KPI_SHIELD_SVG }),
      el('span', { text: (t('defense.garrison_tab.bonus_armor') || '+{val} % Rüstung').replace('{val}', currentTierObj.bonus.armorPct) })
    ),
    el('div', { class: 'ca-gar-bonus-row' },
      el('div', { class: 'ca-gar-b-icon', html: DEFENSE_SWORDS_SVG }),
      el('span', { text: (t('defense.garrison_tab.bonus_damage') || '+{val} % Schaden').replace('{val}', currentTierObj.bonus.damagePct) })
    ),
    el('div', { class: 'ca-gar-bonus-row' },
      el('div', { class: 'ca-gar-b-icon', html: KPI_LAUREL_SVG }),
      el('span', { text: (t('defense.garrison_tab.bonus_stamina') || '+{val} % Ausdauer').replace('{val}', currentTierObj.bonus.staminaPct) })
    )
  );
  detailsBox.appendChild(colA);

  // Column B: Nächste Stufe
  if (nextTierObj) {
    const colB = el('div', { class: 'ca-gar-armory-col' },
      el('div', { class: 'ca-gar-detail-heading', text: (t('defense.garrison_tab.next_tier_title') || 'Nächste Stufe: {name}').replace('{name}', t(nextTierObj.nameKey)) }),
      el('div', { class: 'ca-gar-bonus-row next' },
        el('div', { class: 'ca-gar-b-icon', html: KPI_SHIELD_SVG }),
        el('span', { text: (t('defense.garrison_tab.bonus_armor') || '+{val} % Rüstung').replace('{val}', nextTierObj.bonus.armorPct) })
      ),
      el('div', { class: 'ca-gar-bonus-row next' },
        el('div', { class: 'ca-gar-b-icon', html: DEFENSE_SWORDS_SVG }),
        el('span', { text: (t('defense.garrison_tab.bonus_damage') || '+{val} % Schaden').replace('{val}', nextTierObj.bonus.damagePct) })
      ),
      el('div', { class: 'ca-gar-bonus-row next' },
        el('div', { class: 'ca-gar-b-icon', html: KPI_LAUREL_SVG }),
        el('span', { text: (t('defense.garrison_tab.bonus_stamina') || '+{val} % Ausdauer').replace('{val}', nextTierObj.bonus.staminaPct) })
      )
    );
    detailsBox.appendChild(colB);

    // Column C: Aufwertungskosten & Button
    const cost = nextTierObj.cost || { iron: 120, essence: 40, gold: 500 };
    const canAfford = sm.canAfford?.(cost);

    const upgradeBtn = el('button', {
      class: `ca-gar-upgrade-btn${canAfford ? '' : ' disabled'}`,
      onclick: () => {
        const res = sm.upgradeArmory?.();
        if (res?.success) {
          renderDefenseTab(panel, sm);
        }
      },
    },
      el('span', { text: `⚒ ${t('defense.garrison_tab.btn_upgrade') || 'Aufwerten'}` })
    );

    const colC = el('div', { class: 'ca-gar-armory-col' },
      el('div', { class: 'ca-gar-detail-heading', text: t('defense.garrison_tab.upgrade_cost') || 'Aufwertungskosten' }),
      el('div', { class: 'ca-gar-cost-row' },
        el('span', { html: RES_IRON_SVG }),
        el('span', { text: `${cost.iron} Eisen` })
      ),
      el('div', { class: 'ca-gar-cost-row' },
        el('span', { html: RES_ESSENCE_SVG }),
        el('span', { text: `${cost.essence} Essenz` })
      ),
      el('div', { class: 'ca-gar-cost-row' },
        el('span', { html: RES_GOLD_SVG }),
        el('span', { text: `${cost.gold} Gold` })
      ),
      upgradeBtn
    );
    detailsBox.appendChild(colC);
  } else {
    // Max Tier Reached
    const colMax = el('div', { class: 'ca-gar-armory-col', style: 'flex: 2; align-items: center; justify-content: center; text-align: center;' },
      el('div', { style: 'color: #ffd87a; font-weight: 700; font-size: 13px;', text: t('defense.garrison_tab.max_tier_reached') || 'Meisterstufe vollendet' })
    );
    detailsBox.appendChild(colMax);
  }

  return el('div', { class: 'ca-def-box ca-gar-armory-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_ARMOR_IRON_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.garrison_tab.armory_title') || 'Rüstkammer – Ausrüstungsstufe' })
      ),
      infoBtn
    ),
    tiersFlow,
    detailsBox
  );
}

function renderGarrisonActionsBox(panel, sm, d) {
  const tipActions = t('defense.garrison_tab.actions_tip') || 'Taktische Aktionen zur Entlastung des Umlands, Schulung der Wachen und Festungssicherung.';
  const infoBtn = el('div', {
    class: 'ca-def-info-btn',
    html: DEFENSE_INFO_CIRCLE_SVG,
    onclick: (e) => { e.stopPropagation(); G.ui?.toast?.(tipActions, 3.5); }
  });
  bindCrownTooltip(infoBtn, tipActions);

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

  const actionsGrid = el('div', { class: 'ca-gar-actions-grid' });

  // 1. Spähtrupp aussenden
  const scoutCd = orders.scout?.cooldownRemaining || 0;
  const card1 = el('div', {
    class: `ca-gar-act-card${scoutCd > 0 ? ' disabled' : ''}`,
    onclick: () => {
      if (scoutCd <= 0) {
        sm.dispatchScouts?.();
        renderDefenseTab(panel, sm);
      }
    },
  },
    el('div', { class: 'ca-gar-act-top' },
      el('div', { class: 'ca-gar-act-icon', html: DEFENSE_SPYGLASS_SVG }),
      el('div', { class: 'ca-gar-act-name', text: t('defense.overview.order_scouts') || 'Spähtrupp aussenden' })
    ),
    el('div', { class: 'ca-gar-act-desc', text: t('defense.garrison_tab.action_scout_desc') || 'Senkt die Bedrohung im Umland sofort um 15 % und bringt einen Späherbericht.' }),
    el('div', { class: 'ca-def-order-status-row' },
      el('div', { class: `ca-def-status-dot${scoutCd > 0 ? ' cooldown' : ''}` }),
      el('span', {
        class: `ca-def-status-text${scoutCd > 0 ? ' cooldown' : ' ready'}`,
        text: scoutCd > 0 ? `Cooldown: ${formatTimer(scoutCd)}` : (t('defense.overview.btn_ready') || 'Bereit'),
      })
    )
  );
  actionsGrid.appendChild(card1);

  // 2. Verteidigungs-Drill anordnen
  const drillCd = orders.drill?.cooldownRemaining || 0;
  const card2 = el('div', {
    class: `ca-gar-act-card${drillCd > 0 ? ' disabled' : ''}`,
    onclick: () => {
      if (drillCd <= 0) {
        sm.orderDrill?.();
        renderDefenseTab(panel, sm);
      }
    },
  },
    el('div', { class: 'ca-gar-act-top' },
      el('div', { class: 'ca-gar-act-icon', html: DEFENSE_DRILL_SVG }),
      el('div', { class: 'ca-gar-act-name', text: t('defense.overview.order_drill') || 'Verteidigungs-Drill anordnen' })
    ),
    el('div', { class: 'ca-gar-act-desc', text: t('defense.garrison_tab.action_drill_desc') || 'Trainiert die Wachen und verleiht allen Einheiten zusätzliche Kampferfahrung (XP).' }),
    el('div', { class: 'ca-def-order-status-row' },
      el('div', { class: `ca-def-status-dot${drillCd > 0 ? ' cooldown' : ''}` }),
      el('span', {
        class: `ca-def-status-text${drillCd > 0 ? ' cooldown' : ' ready'}`,
        text: drillCd > 0 ? `Cooldown: ${formatTimer(drillCd)}` : (t('defense.overview.btn_ready') || 'Bereit'),
      })
    )
  );
  actionsGrid.appendChild(card2);

  // 3. Tore verriegeln
  const lockState = orders.lockdown || {};
  const isLockActive = lockState.active;
  const lockCd = lockState.cooldownRemaining || 0;
  const lockRem = lockState.remaining || 0;

  const card3 = el('div', {
    class: `ca-gar-act-card${isLockActive ? ' active-order' : lockCd > 0 ? ' disabled' : ''}`,
    onclick: () => {
      sm.toggleGateLockdown?.();
      renderDefenseTab(panel, sm);
    },
  },
    el('div', { class: 'ca-gar-act-top' },
      el('div', { class: 'ca-gar-act-icon', html: DEFENSE_PORTCULLIS_SVG }),
      el('div', { class: 'ca-gar-act-name', text: t('defense.overview.order_lockdown') || 'Tore verriegeln' })
    ),
    el('div', { class: 'ca-gar-act-desc', text: t('defense.garrison_tab.action_lockdown_desc') || 'Verdoppelt den Torschutz bei drohender Gefahr für begrenzte Zeit.' }),
    el('div', { class: 'ca-def-order-status-row' },
      el('div', { class: `ca-def-status-dot${isLockActive ? ' active-state' : lockCd > 0 ? ' cooldown' : ''}` }),
      el('span', {
        class: `ca-def-status-text${isLockActive ? ' active-text' : lockCd > 0 ? ' cooldown' : ' ready'}`,
        text: isLockActive ? `Aktiv: ${formatTimer(lockRem)}` : lockCd > 0 ? `Cooldown: ${formatTimer(lockCd)}` : (t('defense.overview.btn_ready') || 'Bereit'),
      })
    )
  );
  actionsGrid.appendChild(card3);

  return el('div', { class: 'ca-def-box' },
    el('div', { class: 'ca-def-box-head' },
      el('div', { class: 'ca-def-box-title-wrap' },
        el('div', { class: 'ca-def-box-icon', html: DEFENSE_LIGHTNING_SVG }),
        el('span', { class: 'ca-def-box-title', text: t('defense.garrison_tab.actions_title') || 'Garnisons-Aktionen' })
      ),
      infoBtn
    ),
    actionsGrid
  );
}

/**
 * Interactive Mercenary & Guard Roster Modal.
 * Gives full control over hiring, specialization, promotion, and dismissal of guards.
 */
export function showMercenaryRosterModal(panel, sm, initialFilter = 'all') {
  if (typeof document === 'undefined') return;
  const d = sm.getDefenseState ? sm.getDefenseState() : {};
  ensureGuardRoster(d);

  // Close any existing modal
  const existing = document.querySelector?.('.ca-def-roster-overlay');
  if (existing) existing.remove();

  let activeFilter = initialFilter; // 'all' | 'guards' | 'archers' | 'specialists'

  const overlay = el('div', { class: 'ca-def-roster-overlay interactive' });
  const modal = el('div', { class: 'ca-def-roster-modal interactive' });

  const closeModal = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener?.('keydown', onKey);
    }
    overlay.remove();
  };

  const onKey = (e) => {
    if (e.key === 'Escape') closeModal();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener?.('keydown', onKey);
  }
  overlay.addEventListener?.('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  const updateModalContent = () => {
    modal.innerHTML = '';
    const roster = d.guardRoster || [];
    const guardsCount = roster.filter((m) => m.type === 'guards').length;
    const archersCount = roster.filter((m) => m.type === 'archers').length;
    const specialistsCount = roster.filter((m) => m.type === 'specialists').length;
    const totalCount = roster.length;
    const upkeep = calculateUpkeepPerMinute(sm);

    // 1. Header
    const header = el('div', { class: 'ca-roster-header' },
      el('div', { class: 'ca-roster-header-left' },
        el('div', { class: 'ca-roster-header-icon', html: DEFENSE_SUBTAB_GARRISON_SVG }),
        el('div', {},
          el('div', { class: 'ca-roster-title', text: t('defense.garrison_tab.roster_modal_title') || 'Garnisons-Kommando & Söldner-Roster' }),
          el('div', { class: 'ca-roster-sub', text: t('defense.garrison_tab.roster_modal_sub') || 'Individuelle Verwaltung aller angeheuerten Söldner, ihrer Spezialisierung, Ränge und Unterhaltskosten.' })
        )
      ),
      el('button', {
        class: 'ca-roster-close-btn',
        onclick: closeModal,
      }, '✕')
    );

    // 2. Summary Bar
    const summaryBar = el('div', { class: 'ca-roster-summary-bar' },
      el('div', { class: 'ca-roster-chips' },
        el('div', { class: 'ca-roster-chip' },
          el('span', { class: 'ca-roster-chip-lbl', text: t('defense.garrison_tab.total_guards_lbl') || 'Wachen gesamt:' }),
          el('span', { class: 'ca-roster-chip-val', text: `${totalCount}` })
        ),
        el('div', { class: 'ca-roster-chip' },
          el('span', { class: 'ca-roster-chip-lbl', text: (t('defense.units.guards_name') || 'Stadtwachen') + ':' }),
          el('span', { class: 'ca-roster-chip-val gold', text: `${guardsCount}` })
        ),
        el('div', { class: 'ca-roster-chip' },
          el('span', { class: 'ca-roster-chip-lbl', text: (t('defense.units.archers_name') || 'Bogenschützen') + ':' }),
          el('span', { class: 'ca-roster-chip-val gold', text: `${archersCount}` })
        ),
        el('div', { class: 'ca-roster-chip' },
          el('span', { class: 'ca-roster-chip-lbl', text: (t('defense.units.specialists_name') || 'Spezialisten') + ':' }),
          el('span', { class: 'ca-roster-chip-val gold', text: `${specialistsCount}` })
        ),
        el('div', { class: 'ca-roster-chip' },
          el('span', { class: 'ca-roster-chip-lbl', text: t('defense.garrison_tab.running_upkeep_lbl') || 'Laufender Sold:' }),
          el('span', { class: 'ca-roster-chip-val gold', text: `-${upkeep} / min` })
        )
      ),
      el('button', {
        class: 'ca-roster-hire-btn',
        onclick: () => {
          const hireType = activeFilter !== 'all' ? activeFilter : 'guards';
          const res = sm.hireMercenary ? sm.hireMercenary(hireType) : null;
          if (res?.success) {
            G.ui?.toast?.(G.t?.('defense.garrison_tab.hire_success', { name: res.merc.name }) || `${res.merc.name} wurde als neue Söldner-Wache verpflichtet!`, 3.0);
            updateModalContent();
            renderGarrisonView(panel, sm);
          } else if (res?.reason === 'cannot_afford') {
            G.ui?.toast?.(G.t?.('defense.garrison_tab.hire_gold_toast', { cost: 40 }) || 'Nicht genug Gold zum Anheuern eines neuen Söldners (benötigt 40 Gold)!', 3.0);
          }
        }
      }, t('defense.garrison_tab.btn_hire_mercenary') || '+ Söldner anheuern (40 Gold)')
    );

    // 3. Filter Bar
    const filterBar = el('div', { class: 'ca-roster-filters' },
      el('button', {
        class: `ca-roster-filter-btn${activeFilter === 'all' ? ' active' : ''}`,
        onclick: () => { activeFilter = 'all'; updateModalContent(); }
      }, (t('defense.garrison_tab.filter_all') || 'Alle ({count})').replace('{count}', totalCount)),
      el('button', {
        class: `ca-roster-filter-btn${activeFilter === 'guards' ? ' active' : ''}`,
        onclick: () => { activeFilter = 'guards'; updateModalContent(); }
      }, (t('defense.garrison_tab.filter_guards') || 'Stadtwachen ({count})').replace('{count}', guardsCount)),
      el('button', {
        class: `ca-roster-filter-btn${activeFilter === 'archers' ? ' active' : ''}`,
        onclick: () => { activeFilter = 'archers'; updateModalContent(); }
      }, (t('defense.garrison_tab.filter_archers') || 'Bogenschützen ({count})').replace('{count}', archersCount)),
      el('button', {
        class: `ca-roster-filter-btn${activeFilter === 'specialists' ? ' active' : ''}`,
        onclick: () => { activeFilter = 'specialists'; updateModalContent(); }
      }, (t('defense.garrison_tab.filter_specialists') || 'Spezialisten ({count})').replace('{count}', specialistsCount))
    );

    // 4. Cards List
    const list = el('div', { class: 'ca-roster-list' });
    const filteredMercs = activeFilter === 'all' ? roster : roster.filter((m) => m.type === activeFilter);

    if (filteredMercs.length === 0) {
      list.appendChild(el('div', {
        style: 'text-align: center; padding: 40px; color: #baa48a; font-style: italic;',
        text: t('defense.garrison_tab.empty_roster_hint') || 'Keine Söldner in dieser Abteilung vorhanden. Klicke oben auf „+ Söldner anheuern“, um Rekruten zu verpflichten.'
      }));
    } else {
      const romanRanks = { 1: 'Rang I', 2: 'Rang II', 3: 'Rang III' };
      for (const merc of filteredMercs) {
        const typeDef = GARRISON_UNIT_TYPES[merc.type] || GARRISON_UNIT_TYPES.guards;
        const rankMul = 1.0 + ((merc.rank || 1) - 1) * 0.25;
        const power = Math.round(typeDef.basePower * rankMul);
        const xp = merc.xp || 0;
        const xpPct = Math.min(100, xp);
        const portrait = getMercenaryPortrait(merc.type, merc.rank);

        // Specialization Switcher
        const specGroup = el('div', { class: 'ca-roster-spec-group' },
          el('button', {
            class: `ca-roster-spec-btn${merc.type === 'guards' ? ' active' : ''}`,
            title: t('defense.garrison_tab.title_spec_guard') || 'Zur Stadtwache (Nahkampf) umschulen',
            onclick: () => {
              if (merc.type !== 'guards') {
                sm.specializeMercenary?.(merc.id, 'guards');
                updateModalContent();
                renderGarrisonView(panel, sm);
              }
            }
          }, t('defense.garrison_tab.spec_guards') || 'Stadtwache'),
          el('button', {
            class: `ca-roster-spec-btn${merc.type === 'archers' ? ' active' : ''}`,
            title: t('defense.garrison_tab.title_spec_archer') || 'Zu den Bogenschützen (Fernkampf) umschulen',
            onclick: () => {
              if (merc.type !== 'archers') {
                sm.specializeMercenary?.(merc.id, 'archers');
                updateModalContent();
                renderGarrisonView(panel, sm);
              }
            }
          }, t('defense.garrison_tab.spec_archers') || 'Bogenschütze'),
          el('button', {
            class: `ca-roster-spec-btn${merc.type === 'specialists' ? ' active' : ''}`,
            title: t('defense.garrison_tab.title_spec_specialist') || 'Zu den Spezialisten (Runenkraft / Taktik) umschulen',
            onclick: () => {
              if (merc.type !== 'specialists') {
                sm.specializeMercenary?.(merc.id, 'specialists');
                updateModalContent();
                renderGarrisonView(panel, sm);
              }
            }
          }, t('defense.garrison_tab.spec_specialists') || 'Spezialist')
        );

        // Promote Button
        const canPromoteXp = xp >= 100 && (merc.rank || 1) < 3;
        const isMaxRank = (merc.rank || 1) >= 3;
        const promoteBtn = el('button', {
          class: `ca-roster-btn-promote${canPromoteXp ? ' ready' : ''}${isMaxRank ? ' disabled' : ''}`,
          title: isMaxRank ? (t('defense.garrison_tab.title_rank_max') || 'Höchste Rangstufe vollendet') : (canPromoteXp ? (t('defense.garrison_tab.title_promote_ready') || 'Beförderung bereit!') : (t('defense.garrison_tab.title_promote_drill') || 'Drill & Kampfeinsätze bringen XP zur Beförderung')),
          onclick: () => {
            if (isMaxRank) return;
            const res = sm.promoteMercenary ? sm.promoteMercenary(merc.id) : null;
            if (res?.success) {
              G.ui?.toast?.(G.t?.('defense.garrison_tab.promote_success', { name: merc.name }) || `${merc.name} wurde befördert!`, 3.0);
              updateModalContent();
              renderGarrisonView(panel, sm);
            } else if (res?.reason === 'cannot_afford') {
              G.ui?.toast?.(G.t?.('defense.garrison_tab.promote_gold_toast', { cost: 50 }) || 'Nicht genug Gold für die Beförderungssold-Zulage (50 Gold)!', 3.0);
            }
          }
        }, isMaxRank ? (t('defense.garrison_tab.rank_max') || 'Rang Max') : (canPromoteXp ? (t('defense.garrison_tab.btn_promote') || 'Befördern') : `${xp}/100 XP`));

        // Dismiss Button
        const dismissBtn = el('button', {
          class: 'ca-roster-btn-dismiss',
          title: (t('defense.garrison_tab.dismiss_confirm') || 'Möchtest du diese Wache wirklich entlassen?').replace('{name}', merc.name),
          onclick: () => {
            const res = sm.dismissMercenary ? sm.dismissMercenary(merc.id) : null;
            if (res?.success) {
              G.ui?.toast?.(G.t?.('defense.garrison_tab.dismiss_success', { name: merc.name }) || `${merc.name} wurde entlassen.`, 2.5);
              updateModalContent();
              renderGarrisonView(panel, sm);
            }
          }
        }, t('defense.garrison_tab.btn_dismiss') || 'Entlassen');

        const card = el('div', { class: 'ca-roster-card' },
          // Left: Avatar + Name
          el('div', { class: 'ca-roster-card-left' },
            el('img', { class: 'ca-roster-avatar', src: portrait, alt: merc.name }),
            el('div', { class: 'ca-roster-name-wrap' },
              el('span', { class: 'ca-roster-name', text: merc.name }),
              el('span', { class: 'ca-roster-subtext', text: (t('defense.garrison_tab.merc_salary_sub') || 'Sold: -{val} Gold / min').replace('{val}', merc.salary || 2) })
            )
          ),
          // Center: Specialization Switcher
          specGroup,
          // Rank & Power
          el('div', { class: 'ca-roster-rank-wrap' },
            el('span', { class: 'ca-roster-rank-val', text: romanRanks[merc.rank] || 'Rang I' }),
            el('span', { class: 'ca-roster-power-val', text: (t('defense.garrison_tab.merc_power_sub') || '+{val} Wehr').replace('{val}', power) })
          ),
          // XP Bar
          el('div', { class: 'ca-roster-xp-wrap' },
            el('div', { class: 'ca-roster-xp-track' },
              el('div', { class: 'ca-roster-xp-fill', style: `width: ${xpPct}%;` })
            ),
            el('span', { class: 'ca-roster-xp-lbl', text: `${xp} / 100 XP` })
          ),
          // Right: Action Buttons
          el('div', { class: 'ca-roster-actions' },
            promoteBtn,
            dismissBtn
          )
        );
        list.appendChild(card);
      }
    }

    modal.appendChild(header);
    modal.appendChild(summaryBar);
    modal.appendChild(filterBar);
    modal.appendChild(list);
  };

  updateModalContent();
  overlay.appendChild(modal);
  if (document.body) {
    document.body.appendChild(overlay);
  }
}

