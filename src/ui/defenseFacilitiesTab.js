// Defense Facilities Tab (Verteidigungsanlagen & Der Festungsring) for Emberwild ("The Crown").
// Fully localized, zero-emoji compliant, backed by real game engine state and formulas.
import { G } from '../core/G.js';
import { t } from '../core/i18n.js';
import { el } from './dom.js';
import { bindCrownTooltip } from './settlementPanel.js';
import {
  FORTIFICATION_LAYERS,
  getFortifications,
  getFortificationById,
  getFortificationRepairCost,
  getFortificationUpgradeCost,
  calculateFacilitiesMetrics,
  repairFortification,
  repairAllFortifications,
  upgradeFortification,
  assignFortificationGarrison,
} from '../worldsys/settlementDefense.js';
import {
  KPI_SHIELD_SVG,
  DEFENSE_FORTRESS_WALL_SVG,
  DEFENSE_TOWER_SVG,
  DEFENSE_PORTCULLIS_SVG,
  DEFENSE_TRAP_SVG,
  DEFENSE_BRAZIER_SVG,
  DEFENSE_SPYGLASS_SVG,
  DEFENSE_INFO_CIRCLE_SVG,
  DEFENSE_STATUS_CHECK_SVG,
  DEFENSE_STATUS_ALERT_SVG,
  DEFENSE_UNIT_ARCHER_SVG,
  DEFENSE_UNIT_GUARD_SVG,
  ICON_UPGRADE_HAMMER_SVG,
  RES_WOOD_SVG,
  RES_STONE_SVG,
  RES_IRON_SVG,
  RES_GOLD_SVG,
} from './crownIcons.js';
import { renderDefenseTab } from './defenseOverviewTab.js';

export function getFacilityIcon(category) {
  switch (category) {
    case 'walls':
      return DEFENSE_FORTRESS_WALL_SVG;
    case 'towers':
      return DEFENSE_TOWER_SVG;
    case 'gates':
      return DEFENSE_PORTCULLIS_SVG;
    case 'traps':
      return DEFENSE_TRAP_SVG;
    case 'lighting':
      return DEFENSE_BRAZIER_SVG;
    default:
      return DEFENSE_FORTRESS_WALL_SVG;
  }
}

/**
 * Main view renderer for Tab 3: Verteidigungsanlagen (Der Festungsring).
 */
export function renderFacilitiesView(panel, sm) {
  panel.selectedFacilityLayer = panel.selectedFacilityLayer || 'all';
  panel.selectedFacilityId = panel.selectedFacilityId || 'wall_north';

  const metrics = calculateFacilitiesMetrics(sm);
  let selectedFort = getFortificationById(sm, panel.selectedFacilityId);
  if (!selectedFort) {
    selectedFort = metrics.forts[0];
    panel.selectedFacilityId = selectedFort ? selectedFort.id : 'wall_north';
  }

  const wrap = el('div', { class: 'ca-facilities-view', style: 'display: flex; flex-direction: column; gap: 8px;' });

  // 1. Top KPI Row (5 Cards)
  wrap.appendChild(renderFacilitiesKpis(metrics));

  // 2. Main 2-Column Grid (Map & Selected Detail Card)
  const grid = el('div', { class: 'ca-def-main-grid' });

  // Left Column (Map & Layer Controls)
  const leftCol = el('div', { class: 'ca-def-col' });
  leftCol.appendChild(renderFortificationMapBox(panel, sm, metrics));
  grid.appendChild(leftCol);

  // Right Column (Selected Detail Card)
  const rightCol = el('div', { class: 'ca-def-col' });
  rightCol.appendChild(renderFacilityDetailCard(panel, sm, selectedFort));
  grid.appendChild(rightCol);

  wrap.appendChild(grid);

  // 3. Full-Width Fortifications Table below
  wrap.appendChild(renderFacilitiesTableBox(panel, sm, metrics.forts));

  return wrap;
}

/**
 * Render the 5 Top KPI Cards for Tab 3.
 */
function renderFacilitiesKpis(metrics) {
  const row = el('div', { class: 'ca-def-kpi-row five-cards' });

  // 1. Gesamt-Wehrkraft
  const tipWehr = t('defense.facilities.kpi_total_wehr_tip') || 'Kombinierte Wehrkraft aller 12 Festungsanlagen, Mauern, Wachtürme und Sperrwerke.';
  const cardWehr = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: KPI_SHIELD_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.facilities.kpi_total_wehr') || 'Gesamt-Wehrkraft' }),
      createCardInfoBtn(tipWehr)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value gold', text: metrics.totalWehrkraft.toLocaleString('de-DE') }),
      el('span', { class: 'ca-def-kpi-sub', text: `+30 % Ring-Bonus` })
    )
  );
  row.appendChild(cardWehr);

  // 2. Anlagen-Integrität
  const tipInt = t('defense.facilities.kpi_integrity_tip') || 'Durchschnittlicher baulicher Zustand aller Verteidigungsanlagen von Emberwatch.';
  const intColor = metrics.avgIntegrity >= 90 ? '#2ecc71' : metrics.avgIntegrity >= 75 ? '#f39c12' : '#e74c3c';
  const cardInt = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_FORTRESS_WALL_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.facilities.kpi_integrity') || 'Anlagen-Integrität' }),
      createCardInfoBtn(tipInt)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${intColor};`, text: `${metrics.avgIntegrity} %` }),
      el('div', { class: 'ca-def-mini-bar-bg', style: 'width: 100%; height: 5px; background: rgba(0,0,0,0.5); border-radius: 3px; overflow: hidden; margin-top: 4px;' },
        el('div', { style: `width: ${metrics.avgIntegrity}%; height: 100%; background: ${intColor}; transition: width 0.3s;` })
      )
    )
  );
  row.appendChild(cardInt);

  // 3. Mauerstärke
  const tipWall = t('defense.facilities.kpi_wall_hp_tip') || 'Aktuelle Trefferpunkte der äußeren Ringmauern und Palisaden im Verhältnis zum Maximalwert.';
  const wallHpPct = metrics.wallHpPercent;
  const wallColor = wallHpPct >= 90 ? '#ffd87a' : wallHpPct >= 75 ? '#f39c12' : '#e74c3c';
  const cardWall = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_FORTRESS_WALL_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.facilities.kpi_wall_hp') || 'Mauerstärke' }),
      createCardInfoBtn(tipWall)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${wallColor}; font-size: 14px;`, text: `${metrics.wallHp.toLocaleString('de-DE')} / ${metrics.maxWallHp.toLocaleString('de-DE')}` }),
      el('div', { class: 'ca-def-mini-bar-bg', style: 'width: 100%; height: 5px; background: rgba(0,0,0,0.5); border-radius: 3px; overflow: hidden; margin-top: 4px;' },
        el('div', { style: `width: ${wallHpPct}%; height: 100%; background: ${wallColor}; transition: width 0.3s;` })
      )
    )
  );
  row.appendChild(cardWall);

  // 4. Reparaturbedarf
  const tipRep = t('defense.facilities.kpi_repair_tip') || 'Anzahl beschädigter Festungsanlagen mit weniger als 95 % Integrität.';
  const repColor = metrics.repairCount === 0 ? '#2ecc71' : metrics.repairCount <= 3 ? '#f39c12' : '#e74c3c';
  const cardRep = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_STATUS_ALERT_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.facilities.kpi_repair') || 'Reparaturbedarf' }),
      createCardInfoBtn(tipRep)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('span', { class: 'ca-def-kpi-value', style: `color: ${repColor};`, text: `${metrics.repairCount} ${t('defense.facilities.kpi_repair_count') || 'Anlagen'}` }),
      el('span', { class: 'ca-def-kpi-sub', text: metrics.repairCount === 0 ? 'Optimal gewartet' : 'Wartung erforderlich' })
    )
  );
  row.appendChild(cardRep);

  // 5. Verteidigungsstatus
  const tipStat = t('defense.facilities.kpi_status_tip') || 'Gesamtzustand des Festungsrings und Einsatzbereitschaft der Barrieren.';
  const statLabel = t(metrics.statusKey) || (metrics.statusType === 'stable' ? 'Stabil' : 'Reparaturbedarf');
  const statColor = metrics.statusType === 'stable' ? '#2ecc71' : metrics.statusType === 'repair' ? '#f39c12' : '#e74c3c';
  const cardStat = el('div', { class: 'ca-def-kpi-card' },
    el('div', { class: 'ca-def-kpi-header' },
      el('div', { class: 'ca-def-kpi-icon-wrap', html: DEFENSE_STATUS_CHECK_SVG }),
      el('span', { class: 'ca-def-kpi-title', text: t('defense.facilities.kpi_status') || 'Verteidigungsstatus' }),
      createCardInfoBtn(tipStat)
    ),
    el('div', { class: 'ca-def-kpi-value-wrap' },
      el('div', {
        style: `display: inline-flex; align-items: center; justify-content: center; padding: 4px 10px; border-radius: 4px; border: 1px solid ${statColor}; background: rgba(0,0,0,0.6); color: ${statColor}; font-weight: 700; font-size: 12px; margin-top: 4px;`
      }, statLabel)
    )
  );
  row.appendChild(cardStat);

  return row;
}

/**
 * Render the Left-Side Fortification Map Box.
 */
function renderFortificationMapBox(panel, sm, metrics) {
  const tipMap = t('defense.facilities.map_tip') || 'Interaktiver Siedlungsplan. Klicke auf eine Wehranlage im Ring, um Details anzuzeigen und Befehle zu erteilen.';
  const infoBtn = createCardInfoBtn(tipMap);

  const box = el('div', { class: 'ca-def-box' });

  // Header with Title & Subtitle
  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_FORTRESS_WALL_SVG }),
      el('div', { style: 'display: flex; flex-direction: column;' },
        el('span', { class: 'ca-def-box-title', text: t('defense.facilities.map_title') || 'Siedlungsplan: Der Festungsring' }),
        el('span', { style: 'font-size: 10px; color: #a89274; font-style: italic;', text: t('defense.facilities.map_subtitle') || 'Verteidigungs-Perimeter & Wachsektoren von Emberwatch' })
      )
    ),
    infoBtn
  );
  box.appendChild(head);

  // Layer Filter Pills
  const filterRow = el('div', { class: 'ca-fac-layer-bar' });
  for (const layer of FORTIFICATION_LAYERS) {
    const isActive = panel.selectedFacilityLayer === layer.id;
    const label = t(layer.nameKey) || layer.defaultLabel;
    const pill = el('button', {
      class: `ca-fac-layer-pill${isActive ? ' active' : ''}`,
      onclick: () => {
        panel.selectedFacilityLayer = layer.id;
        renderDefenseTab(panel, sm);
      },
    }, label);
    filterRow.appendChild(pill);
  }
  box.appendChild(filterRow);

  // The Fortification Map Container
  const mapContainer = el('div', { class: 'ca-fac-map-container' });

  // SVG Fortification Layout (Decorative Fortress Geometry, Walls, Gates, Compass)
  const mapSvg = el('div', {
    class: 'ca-fac-map-svg-layer',
    html: `
      <svg viewBox="0 0 500 400" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="mapVignette" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stop-color="#18130e" stop-opacity="0.2"/>
            <stop offset="70%" stop-color="#0a0806" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="#050403" stop-opacity="0.98"/>
          </radialGradient>
          <radialGradient id="citadelGaze" cx="50%" cy="50%" r="40%">
            <stop offset="0%" stop-color="#ffd87a" stop-opacity="0.15"/>
            <stop offset="100%" stop-color="#3d2a14" stop-opacity="0"/>
          </radialGradient>
          <filter id="goldGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur"/>
            <feComposite in="SourceGraphic" in2="blur" operator="over"/>
          </filter>
        </defs>

        <!-- Background Terrain Texture & Vignette -->
        <rect width="500" height="400" fill="url(#mapVignette)" rx="6"/>

        <!-- Subtle Concentric Defense Rings -->
        <circle cx="250" cy="200" r="160" fill="none" stroke="#3d2d1e" stroke-width="1" stroke-dasharray="4 4" opacity="0.4"/>
        <circle cx="250" cy="200" r="115" fill="none" stroke="#5a422a" stroke-width="1" stroke-dasharray="6 3" opacity="0.5"/>
        <circle cx="250" cy="200" r="60" fill="url(#citadelGaze)"/>

        <!-- Massive Polygonal Bastion Wall Lines Connecting Fortifications -->
        <!-- Outer Wall Ring: Tower NW -> Wall North -> Gate North -> Tower NE -> Wall East -> Tower SE -> Wall South -> Gate South -> Tower SW -> Wall West -> Tower NW -->
        <polygon points="128,102 250,60 372,102 410,200 372,298 250,338 128,298 90,200" 
                 fill="none" stroke="#8c6a3d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
        <polygon points="128,102 250,60 372,102 410,200 372,298 250,338 128,298 90,200" 
                 fill="none" stroke="#ffd87a" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity="0.35"/>

        <!-- Inner Town Keep Roads & Moat -->
        <path d="M 250 88 L 250 310" stroke="#3d2d1e" stroke-width="2" stroke-dasharray="3 3" opacity="0.5"/>
        <path d="M 110 200 L 390 200" stroke="#3d2d1e" stroke-width="2" stroke-dasharray="3 3" opacity="0.5"/>

        <!-- Central Citadel Emblem -->
        <circle cx="250" cy="200" r="28" fill="#140e0a" stroke="#7a552e" stroke-width="1.5"/>
        <circle cx="250" cy="200" r="22" fill="#241810" stroke="#ffd87a" stroke-width="0.8" opacity="0.6"/>
        <!-- Citadel Crown Silhouette -->
        <path d="M 240 206 L 243 194 L 247 200 L 250 192 L 253 200 L 257 194 L 260 206 Z" fill="#ffd87a" opacity="0.85"/>
        <text x="250" y="217" text-anchor="middle" fill="#c49e68" font-size="8" font-family="Cinzel, serif" letter-spacing="1">EMBERWATCH</text>

        <!-- Compass Rose in Lower Right -->
        <g transform="translate(450, 355)" opacity="0.6">
          <circle cx="0" cy="0" r="16" fill="none" stroke="#5a422a" stroke-width="1"/>
          <path d="M 0 -14 L 3 0 L 0 14 L -3 0 Z" fill="#7a5a35"/>
          <path d="M -14 0 L 0 3 L 14 0 L 0 -3 Z" fill="#5a422a"/>
          <polygon points="0,-14 3,0 0,0" fill="#ffd87a"/>
          <text x="0" y="-17" text-anchor="middle" fill="#ffd87a" font-size="7" font-weight="bold">N</text>
          <text x="0" y="24" text-anchor="middle" fill="#8c6a3d" font-size="6">S</text>
          <text x="23" y="2" text-anchor="middle" fill="#8c6a3d" font-size="6">O</text>
          <text x="-23" y="2" text-anchor="middle" fill="#8c6a3d" font-size="6">W</text>
        </g>
      </svg>
    `
  });
  mapContainer.appendChild(mapSvg);

  // Hotspot Markers for the 12 Fortifications
  for (const fort of metrics.forts) {
    const isSelected = fort.id === panel.selectedFacilityId;
    const isVisibleInLayer = panel.selectedFacilityLayer === 'all' || panel.selectedFacilityLayer === fort.category;

    const marker = el('div', {
      class: `ca-fac-map-marker${isSelected ? ' selected' : ''}${!isVisibleInLayer ? ' dimmed' : ''}`,
      style: `left: ${fort.mapPos.x}%; top: ${fort.mapPos.y}%;`,
      onclick: (e) => {
        e.stopPropagation();
        panel.selectedFacilityId = fort.id;
        renderDefenseTab(panel, sm);
      },
    });

    // Ring color depending on integrity
    let statusClass = 'stable';
    if (fort.integrity < 75) statusClass = 'critical';
    else if (fort.integrity < 95 || fort.hp < fort.maxHp) statusClass = 'repair';
    marker.classList.add(`status-${statusClass}`);

    // Icon container
    const iconEl = el('div', { class: 'ca-fac-marker-icon', html: getFacilityIcon(fort.category) });
    marker.appendChild(iconEl);

    // Active selection bracket ring
    if (isSelected) {
      marker.appendChild(el('div', { class: 'ca-fac-marker-reticle' }));
    }

    // Mini tooltip on hover
    const fortName = t(fort.nameKey) || fort.id;
    bindCrownTooltip(marker, `<strong>${fortName}</strong><br/>Stufe ${fort.tier} · ${fort.hp}/${fort.maxHp} HP (${fort.integrity} %)`);

    mapContainer.appendChild(marker);
  }

  box.appendChild(mapContainer);

  // Map Footer: Legend & Repair-All Action
  const mapFoot = el('div', { class: 'ca-fac-map-foot' });

  // Status Legend
  const legend = el('div', { class: 'ca-fac-map-legend' },
    el('div', { class: 'ca-fac-legend-item' },
      el('span', { class: 'ca-fac-legend-dot green' }),
      el('span', { text: t('defense.facilities.legend_stable') || 'Intakt (100 %)' })
    ),
    el('div', { class: 'ca-fac-legend-item' },
      el('span', { class: 'ca-fac-legend-dot amber' }),
      el('span', { text: t('defense.facilities.legend_repair') || 'Reparaturbedarf' })
    ),
    el('div', { class: 'ca-fac-legend-item' },
      el('span', { class: 'ca-fac-legend-dot red' }),
      el('span', { text: t('defense.facilities.legend_critical') || 'Kritisch (< 75 %)' })
    )
  );
  mapFoot.appendChild(legend);

  // Repair-All Button
  const damagedForts = metrics.forts.filter((f) => f.hp < f.maxHp || f.integrity < 100);
  const totalRepairCost = calculateTotalRepairCost(damagedForts);
  const canAffordAll = totalRepairCost ? sm.canAfford(totalRepairCost) : false;

  const repairAllBtn = el('button', {
    class: `ca-def-action-btn${damagedForts.length === 0 ? ' disabled' : canAffordAll ? ' ready' : ' disabled'}`,
    disabled: damagedForts.length === 0,
    onclick: () => {
      if (damagedForts.length === 0) return;
      const res = repairAllFortifications(sm);
      if (res.success) {
        G.ui?.toast?.(t('defense.facilities.toast_repair_all_success', { count: res.repairedCount }) || 'Alle Wehranlagen wurden erfolgreich repariert!', 3.5);
        renderDefenseTab(panel, sm);
      } else if (res.reason === 'cannot_afford') {
        G.ui?.toast?.(t('defense.facilities.toast_not_enough_resources') || 'Nicht genügend Rohstoffe im Lager vorhanden!', 3.5);
      }
    },
  },
    el('div', { class: 'ca-def-btn-icon', html: ICON_UPGRADE_HAMMER_SVG }),
    el('span', { text: damagedForts.length === 0 ? (t('defense.facilities.all_intact') || 'Alle Anlagen intakt') : (t('defense.facilities.btn_repair_all') || 'Alle reparieren') })
  );

  // If cost exists, show mini cost icons next to repair all
  if (damagedForts.length > 0 && totalRepairCost) {
    const costPills = renderCostSummaryPills(totalRepairCost);
    const btnWrap = el('div', { style: 'display: flex; align-items: center; gap: 8px;' }, costPills, repairAllBtn);
    mapFoot.appendChild(btnWrap);
  } else {
    mapFoot.appendChild(repairAllBtn);
  }

  box.appendChild(mapFoot);
  return box;
}

/**
 * Render the Top Right Selected Facility Detail Card.
 */
function renderFacilityDetailCard(panel, sm, fort) {
  const tipDetail = t('defense.facilities.detail_tip') || 'Detaillierte Spezifikationen, Besatzungsstärke und Ausbau-Aktionen der ausgewählten Wehranlage.';
  const infoBtn = createCardInfoBtn(tipDetail);

  const box = el('div', { class: 'ca-def-box' });

  // Header Banner
  const fortName = t(fort.nameKey) || fort.id;
  const fortDesc = t(fort.descKey) || '';
  const statusLabel = fort.integrity >= 95 ? (t('defense.facilities.status_stable') || 'Stabil') : (t('defense.facilities.status_repair_needed') || 'Reparaturbedarf');
  const statusColor = fort.integrity >= 95 ? '#2ecc71' : fort.integrity >= 75 ? '#f39c12' : '#e74c3c';

  const head = el('div', { class: 'ca-fac-detail-banner' },
    el('div', { class: 'ca-fac-detail-banner-left' },
      el('div', { class: 'ca-fac-detail-icon-wrap', html: getFacilityIcon(fort.category) }),
      el('div', { class: 'ca-fac-detail-titles' },
        el('div', { style: 'display: flex; align-items: center; gap: 8px;' },
          el('span', { class: 'ca-fac-detail-name', text: fortName }),
          el('span', { class: 'ca-fac-tier-badge', text: t('defense.facilities.tier_label', { tier: fort.tier }) || `Stufe ${fort.tier}` })
        ),
        el('span', { class: 'ca-fac-detail-sub', text: fortDesc })
      )
    ),
    el('div', { class: 'ca-fac-detail-banner-right' },
      el('div', {
        style: `display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 3px; border: 1px solid ${statusColor}; background: rgba(0,0,0,0.6); color: ${statusColor}; font-size: 11px; font-weight: 700;`
      }, statusLabel),
      infoBtn
    )
  );
  box.appendChild(head);

  // 4 Key Metrics Grid
  const grid = el('div', { class: 'ca-fac-metrics-grid' });

  // 1. Integrität & HP
  const hpPct = fort.maxHp > 0 ? Math.round((fort.hp / fort.maxHp) * 100) : 100;
  const hpColor = hpPct >= 95 ? '#2ecc71' : hpPct >= 75 ? '#f39c12' : '#e74c3c';
  grid.appendChild(el('div', { class: 'ca-fac-metric-box' },
    el('div', { class: 'ca-fac-metric-label', text: t('defense.facilities.kpi_integrity') || 'Integrität & HP' }),
    el('div', { class: 'ca-fac-metric-val', style: `color: ${hpColor};`, text: `${fort.hp} / ${fort.maxHp} HP (${hpPct} %)` }),
    el('div', { class: 'ca-fac-metric-bar' },
      el('div', { style: `width: ${hpPct}%; height: 100%; background: ${hpColor}; transition: width 0.3s;` })
    )
  ));

  // 2. Wehrkraft
  grid.appendChild(el('div', { class: 'ca-fac-metric-box' },
    el('div', { class: 'ca-fac-metric-label', text: t('defense.facilities.defense_power') || 'Wehrkraft' }),
    el('div', { class: 'ca-fac-metric-val gold', style: 'display: flex; align-items: center; gap: 5px;' },
      el('span', { style: 'width: 14px; height: 14px; display: inline-block;', html: KPI_SHIELD_SVG }),
      el('span', { text: `+${fort.basePower} Wehrkraft` })
    ),
    el('div', { class: 'ca-fac-metric-sub', text: `Stufe ${fort.tier} Multiplikator: x${(1 + (fort.tier - 1) * 0.3).toFixed(1)}` })
  ));

  // 3. Reichweite & Sicht
  grid.appendChild(el('div', { class: 'ca-fac-metric-box' },
    el('div', { class: 'ca-fac-metric-label', text: t('defense.facilities.range_vision') || 'Reichweite / Sicht' }),
    el('div', { class: 'ca-fac-metric-val', style: 'color: #9ad4d6; display: flex; align-items: center; gap: 5px;' },
      el('span', { style: 'width: 14px; height: 14px; display: inline-block;', html: DEFENSE_SPYGLASS_SVG }),
      el('span', { text: `${fort.range} Meter` })
    ),
    el('div', { class: 'ca-fac-metric-sub', text: fort.range >= 50 ? 'Weitsicht-Posten' : 'Nahbereichs-Sicherung' })
  ));

  // 4. Besatzung
  let garrisonValText = t('defense.facilities.passive_defense') || 'Passiver Schutz';
  let garrisonSubText = 'Keine Wachen erforderlich';
  let garrisonIcon = DEFENSE_FORTRESS_WALL_SVG;

  if (fort.maxManned > 0) {
    const unitName = fort.unitType === 'archers' ? (t('defense.units.archers_name') || 'Bogenschützen') : (t('defense.units.guards_name') || 'Stadtwachen');
    garrisonValText = `${fort.manned} / ${fort.maxManned} ${unitName}`;
    garrisonSubText = fort.manned >= fort.maxManned ? 'Voll besetzt' : 'Verstärkung empfohlen';
    garrisonIcon = fort.unitType === 'archers' ? DEFENSE_UNIT_ARCHER_SVG : DEFENSE_UNIT_GUARD_SVG;
  }

  grid.appendChild(el('div', { class: 'ca-fac-metric-box' },
    el('div', { class: 'ca-fac-metric-label', text: t('defense.facilities.garrison') || 'Besatzung' }),
    el('div', { class: 'ca-fac-metric-val', style: 'color: #e3caa5; display: flex; align-items: center; gap: 5px;' },
      el('span', { style: 'width: 14px; height: 14px; display: inline-block;', html: garrisonIcon }),
      el('span', { text: garrisonValText })
    ),
    el('div', { class: 'ca-fac-metric-sub', text: garrisonSubText })
  ));

  box.appendChild(grid);

  // Action Buttons Bar (Reparieren, Aufwerten, Besatzung)
  const actionsRow = el('div', { class: 'ca-fac-detail-actions' });

  // 1. Repair Button
  const isFullyRepaired = fort.hp >= fort.maxHp && fort.integrity >= 100;
  const repairCost = getFortificationRepairCost(fort);
  const canAffordRepair = repairCost ? sm.canAfford(repairCost) : false;

  const repBtn = el('button', {
    class: `ca-fac-action-btn${isFullyRepaired ? ' disabled' : canAffordRepair ? ' ready' : ' disabled'}`,
    disabled: isFullyRepaired,
    onclick: () => {
      if (isFullyRepaired) return;
      const res = repairFortification(sm, fort.id);
      if (res.success) {
        G.ui?.toast?.(t('defense.facilities.toast_repair_success', { name: fortName }) || `${fortName} erfolgreich repariert!`, 3.5);
        renderDefenseTab(panel, sm);
      } else if (res.reason === 'cannot_afford') {
        G.ui?.toast?.(t('defense.facilities.toast_not_enough_resources') || 'Nicht genügend Rohstoffe im Lager vorhanden!', 3.5);
      }
    },
  },
    el('div', { class: 'ca-def-btn-icon', html: ICON_UPGRADE_HAMMER_SVG }),
    el('span', { text: isFullyRepaired ? (t('defense.facilities.btn_repaired') || 'Voll intakt') : (t('defense.facilities.btn_repair') || 'Reparieren') })
  );

  if (!isFullyRepaired && repairCost) {
    const costWrap = renderCostSummaryPills(repairCost);
    actionsRow.appendChild(el('div', { class: 'ca-fac-btn-with-cost' }, costWrap, repBtn));
  } else {
    actionsRow.appendChild(repBtn);
  }

  // 2. Upgrade Button
  const isMaxTier = fort.tier >= fort.maxTier;
  const upgradeCost = getFortificationUpgradeCost(fort);
  const canAffordUpgrade = upgradeCost ? sm.canAfford(upgradeCost) : false;

  const upgBtn = el('button', {
    class: `ca-fac-action-btn${isMaxTier ? ' disabled' : canAffordUpgrade ? ' ready' : ' disabled'}`,
    disabled: isMaxTier,
    onclick: () => {
      if (isMaxTier) return;
      const res = upgradeFortification(sm, fort.id);
      if (res.success) {
        G.ui?.toast?.(t('defense.facilities.toast_upgrade_success', { name: fortName, tier: res.fort.tier }) || `${fortName} auf Stufe ${res.fort.tier} aufgewertet!`, 3.5);
        renderDefenseTab(panel, sm);
      } else if (res.reason === 'cannot_afford') {
        G.ui?.toast?.(t('defense.facilities.toast_not_enough_resources') || 'Nicht genügend Rohstoffe im Lager vorhanden!', 3.5);
      }
    },
  },
    el('div', { class: 'ca-def-btn-icon', html: ICON_UPGRADE_HAMMER_SVG }),
    el('span', { text: isMaxTier ? (t('defense.facilities.btn_max_tier') || 'Max. Stufe III') : (t('defense.facilities.btn_upgrade') || 'Aufwerten') })
  );

  if (!isMaxTier && upgradeCost) {
    const upgCostWrap = renderCostSummaryPills(upgradeCost);
    actionsRow.appendChild(el('div', { class: 'ca-fac-btn-with-cost' }, upgCostWrap, upgBtn));
  } else {
    actionsRow.appendChild(upgBtn);
  }

  // 3. Garrison Adjust Button (Only for manned towers/gates)
  if (fort.maxManned > 0) {
    const garrisonBtn = el('button', {
      class: 'ca-fac-action-btn secondary',
      onclick: () => {
        showGarrisonAdjustModal(panel, sm, fort);
      },
    },
      el('div', { class: 'ca-def-btn-icon', html: fort.unitType === 'archers' ? DEFENSE_UNIT_ARCHER_SVG : DEFENSE_UNIT_GUARD_SVG }),
      el('span', { text: t('defense.facilities.btn_garrison') || 'Besatzung' })
    );
    actionsRow.appendChild(garrisonBtn);
  }

  box.appendChild(actionsRow);
  return box;
}

/**
 * Render the Bottom Right Table of Fortifications.
 */
function renderFacilitiesTableBox(panel, sm, forts) {
  const tipTable = t('defense.facilities.table_tip') || 'Kompakte Übersicht aller 12 Wehranlagen mit Schnellzugriff auf Instandsetzung und Ausbauten.';
  const infoBtn = createCardInfoBtn(tipTable);

  const box = el('div', { class: 'ca-def-box' });

  const head = el('div', { class: 'ca-def-box-head' },
    el('div', { class: 'ca-def-box-title-wrap' },
      el('div', { class: 'ca-def-box-icon', html: DEFENSE_PORTCULLIS_SVG }),
      el('span', { class: 'ca-def-box-title', text: t('defense.facilities.table_title') || 'Schnell-Ausbau & Wartungsübersicht' })
    ),
    infoBtn
  );
  box.appendChild(head);

  // Table Filtered by active layer
  const filtered = forts.filter(
    (f) => panel.selectedFacilityLayer === 'all' || panel.selectedFacilityLayer === f.category
  );

  const table = el('table', { class: 'ca-fac-table' });

  // Header Row
  const thead = el('thead', {},
    el('tr', {},
      el('th', { text: t('defense.facilities.col_facility') || 'Anlage' }),
      el('th', { style: 'text-align: center;', text: t('defense.facilities.col_tier') || 'Stufe' }),
      el('th', { style: 'text-align: right;', text: t('defense.facilities.col_power') || 'Wehrkraft' }),
      el('th', { style: 'text-align: center;', text: t('defense.facilities.col_integrity') || 'Integrität / HP' }),
      el('th', { style: 'text-align: center;', text: t('defense.facilities.col_garrison') || 'Besatzung' }),
      el('th', { style: 'text-align: center;', text: t('defense.facilities.col_status') || 'Status' }),
      el('th', { style: 'text-align: right;', text: t('defense.facilities.col_action') || 'Aktion' })
    )
  );
  table.appendChild(thead);

  // Body Rows
  const tbody = el('tbody');
  for (const fort of filtered) {
    const isSelected = fort.id === panel.selectedFacilityId;
    const fortName = t(fort.nameKey) || fort.id;
    const isDamaged = fort.hp < fort.maxHp || fort.integrity < 100;
    const hpColor = fort.integrity >= 95 ? '#2ecc71' : fort.integrity >= 75 ? '#f39c12' : '#e74c3c';

    const tr = el('tr', {
      class: `ca-fac-table-row${isSelected ? ' selected' : ''}`,
      onclick: () => {
        panel.selectedFacilityId = fort.id;
        renderDefenseTab(panel, sm);
      },
    });

    // Col 1: Facility & Icon
    tr.appendChild(el('td', {},
      el('div', { class: 'ca-fac-table-name-wrap' },
        el('div', { class: 'ca-fac-table-icon', html: getFacilityIcon(fort.category) }),
        el('span', { class: 'ca-fac-table-name', text: fortName })
      )
    ));

    // Col 2: Tier
    tr.appendChild(el('td', { style: 'text-align: center;' },
      el('span', { class: 'ca-fac-tier-pill', text: `Stufe ${fort.tier}` })
    ));

    // Col 3: Defense Power
    tr.appendChild(el('td', { style: 'text-align: right; font-weight: 700; color: #ffd87a;' },
      `+${fort.basePower}`
    ));

    // Col 4: Integrity / HP
    tr.appendChild(el('td', { style: 'text-align: center;' },
      el('div', { style: 'display: flex; flex-direction: column; align-items: center; gap: 2px;' },
        el('span', { style: `font-size: 11px; font-weight: 600; color: ${hpColor};`, text: `${fort.hp}/${fort.maxHp} (${fort.integrity} %)` }),
        el('div', { style: 'width: 60px; height: 4px; background: rgba(0,0,0,0.5); border-radius: 2px; overflow: hidden;' },
          el('div', { style: `width: ${fort.integrity}%; height: 100%; background: ${hpColor};` })
        )
      )
    ));

    // Col 5: Garrison
    tr.appendChild(el('td', { style: 'text-align: center; font-size: 11px; color: #d6be9a;' },
      fort.maxManned > 0 ? `${fort.manned} / ${fort.maxManned}` : '—'
    ));

    // Col 6: Status
    const statusLabel = fort.integrity >= 95 ? (t('defense.facilities.status_stable') || 'Stabil') : (t('defense.facilities.status_repair_needed') || 'Reparatur');
    const statusBadgeClass = fort.integrity >= 95 ? 'stable' : fort.integrity >= 75 ? 'repair' : 'critical';
    tr.appendChild(el('td', { style: 'text-align: center;' },
      el('span', { class: `ca-fac-status-pill ${statusBadgeClass}`, text: statusLabel })
    ));

    // Col 7: Quick Action
    const tdAction = el('td', { style: 'text-align: right;' });
    if (isDamaged) {
      const repCost = getFortificationRepairCost(fort);
      const canAfford = repCost ? sm.canAfford(repCost) : false;
      const qRepBtn = el('button', {
        class: `ca-fac-quick-rep-btn${canAfford ? ' ready' : ' disabled'}`,
        onclick: (e) => {
          e.stopPropagation();
          const res = repairFortification(sm, fort.id);
          if (res.success) {
            G.ui?.toast?.(t('defense.facilities.toast_repair_success', { name: fortName }) || `${fortName} erfolgreich repariert!`, 3.5);
            renderDefenseTab(panel, sm);
          } else if (res.reason === 'cannot_afford') {
            G.ui?.toast?.(t('defense.facilities.toast_not_enough_resources') || 'Nicht genügend Rohstoffe im Lager vorhanden!', 3.5);
          }
        },
      },
        el('span', { html: ICON_UPGRADE_HAMMER_SVG, style: 'width: 12px; height: 12px; display: inline-block;' }),
        el('span', { text: t('defense.facilities.btn_repair') || 'Reparieren' })
      );
      if (repCost) {
        bindCrownTooltip(qRepBtn, formatCostTooltip(repCost));
      }
      tdAction.appendChild(qRepBtn);
    } else {
      tdAction.appendChild(el('div', {
        style: 'color: #2ecc71; display: inline-flex; align-items: center; justify-content: flex-end; width: 100%;'
      }, el('span', { style: 'width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center;', html: DEFENSE_STATUS_CHECK_SVG })));
    }
    tr.appendChild(tdAction);

    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  box.appendChild(table);

  return box;
}

/**
 * Garrison Adjustment Mini-Modal.
 */
function showGarrisonAdjustModal(panel, sm, fort) {
  const fortName = t(fort.nameKey) || fort.id;
  const unitTypeName = fort.unitType === 'archers' ? (t('defense.units.archers_name') || 'Bogenschützen') : (t('defense.units.guards_name') || 'Stadtwachen');

  const overlay = el('div', { class: 'ca-mercs-modal-overlay' });
  const modal = el('div', { class: 'ca-mercs-modal ca-fac-garrison-modal', style: 'max-width: 440px;' });

  // Header
  const head = el('div', { class: 'ca-mercs-modal-head' },
    el('div', { style: 'display: flex; flex-direction: column; gap: 3px;' },
      el('div', { class: 'ca-mercs-modal-title', text: t('defense.facilities.garrison_modal_title', { name: fortName }) || `Besatzung anpassen: ${fortName}` }),
      el('div', { class: 'ca-mercs-modal-sub', text: t('defense.facilities.garrison_modal_sub') || 'Weise dieser Verteidigungsanlage verfügbare Truppen aus der Garnison zu.' })
    ),
    el('button', {
      class: 'ca-mercs-modal-close',
      onclick: () => overlay.remove(),
    }, '✕')
  );
  modal.appendChild(head);

  // Body Stepper
  let currentCount = fort.manned;
  const countDisplay = el('span', {
    style: 'font-size: 24px; font-weight: 700; color: #ffd87a; min-width: 40px; text-align: center;',
    text: currentCount
  });

  const btnMinus = el('button', {
    class: 'ca-fac-stepper-btn',
    onclick: () => {
      if (currentCount > 0) {
        currentCount--;
        countDisplay.textContent = currentCount;
      }
    },
  }, '−');

  const btnPlus = el('button', {
    class: 'ca-fac-stepper-btn',
    onclick: () => {
      if (currentCount < fort.maxManned) {
        currentCount++;
        countDisplay.textContent = currentCount;
      }
    },
  }, '+');

  const stepperRow = el('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 16px; margin: 24px 0;' },
    btnMinus,
    countDisplay,
    el('span', { style: 'color: #a89274; font-size: 14px;', text: `/ ${fort.maxManned} ${unitTypeName}` }),
    btnPlus
  );

  const body = el('div', { style: 'padding: 16px;' },
    el('div', { style: 'font-size: 13px; color: #d6be9a; text-align: center; margin-bottom: 8px;', text: t('defense.facilities.garrison_assign_hint') || 'Ändere die Truppenstärke auf dem Posten:' }),
    stepperRow,
    el('div', { style: 'display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px;' },
      el('button', {
        class: 'ca-def-action-btn secondary',
        onclick: () => overlay.remove(),
      }, 'Abbrechen'),
      el('button', {
        class: 'ca-def-action-btn ready',
        onclick: () => {
          assignFortificationGarrison(sm, fort.id, currentCount);
          overlay.remove();
          renderDefenseTab(panel, sm);
        },
      }, 'Zuweisung speichern')
    )
  );

  modal.appendChild(body);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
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

/**
 * Helper to sum total repair costs for a list of fortifications.
 */
function calculateTotalRepairCost(damagedForts) {
  if (!damagedForts || damagedForts.length === 0) return null;
  const cost = { wood: 0, stone: 0, iron: 0 };
  for (const fort of damagedForts) {
    const c = getFortificationRepairCost(fort);
    if (c) {
      if (c.wood) cost.wood += c.wood;
      if (c.stone) cost.stone += c.stone;
      if (c.iron) cost.iron += c.iron;
    }
  }
  if (!cost.iron) delete cost.iron;
  return cost;
}

/**
 * Helper to render cost badges with resource icons.
 */
function renderCostSummaryPills(cost) {
  const wrap = el('div', { class: 'ca-fac-cost-pills' });
  if (cost.wood) {
    wrap.appendChild(el('div', { class: 'ca-fac-cost-pill' },
      el('span', { class: 'ca-fac-cost-icon', html: RES_WOOD_SVG }),
      el('span', { text: cost.wood })
    ));
  }
  if (cost.stone) {
    wrap.appendChild(el('div', { class: 'ca-fac-cost-pill' },
      el('span', { class: 'ca-fac-cost-icon', html: RES_STONE_SVG }),
      el('span', { text: cost.stone })
    ));
  }
  if (cost.iron) {
    wrap.appendChild(el('div', { class: 'ca-fac-cost-pill' },
      el('span', { class: 'ca-fac-cost-icon', html: RES_IRON_SVG }),
      el('span', { text: cost.iron })
    ));
  }
  if (cost.gold) {
    wrap.appendChild(el('div', { class: 'ca-fac-cost-pill' },
      el('span', { class: 'ca-fac-cost-icon', html: RES_GOLD_SVG }),
      el('span', { text: cost.gold })
    ));
  }
  return wrap;
}

/**
 * Format cost object into a plain-text tooltip.
 */
function formatCostTooltip(cost) {
  const parts = [];
  if (cost.wood) parts.push(`${cost.wood} Holz`);
  if (cost.stone) parts.push(`${cost.stone} Stein`);
  if (cost.iron) parts.push(`${cost.iron} Eisen`);
  if (cost.gold) parts.push(`${cost.gold} Gold`);
  return `Kosten: ${parts.join(', ')}`;
}

