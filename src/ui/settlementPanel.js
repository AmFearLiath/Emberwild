// "The Crown" — Interactive Settlement Building & Economy UI for Emberwild (Meilenstein 4).
// Provides the Town Resource Header Bar in Emberwatch and the "Crown" Bird's-Eye Architect Dock (Key [V]).
import { G } from '../core/G.js';
import { el, loadCSS, injectCSS } from './dom.js';
import { crownBarFrameURL, leatherURL, flourishURL, slotFrameURL, frameURL } from './inventory/art.js';
import { BUILDING_DEFS, TOWN_WORKERS, BUILDING_FOCUS_DEFS } from '../worldsys/settlement.js?v=137';
import { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';
import {
  CROWN_MEDALLION_SVG,
  MORALE_SUN_SVG,
  RES_WOOD_SVG,
  RES_STONE_SVG,
  RES_IRON_SVG,
  RES_ESSENCE_SVG,
  RES_FOOD_SVG,
  RES_GOLD_SVG,
  BTN_MOUNT_SVG,
  BTN_BREEDING_SVG,
  BTN_SETTLE_SVG,
  CROWN_CREST_LAUREL_SVG,
  KPI_PEOPLE_SVG,
  KPI_HOUSE_SVG,
  KPI_COG_SVG,
  KPI_COINS_SVG,
  KPI_SHIELD_SVG,
  KPI_LAUREL_SVG,
  TAB_OVERVIEW_SVG,
  TAB_BUILDINGS_SVG,
  TAB_PEOPLE_SVG,
  TAB_PRODUCTION_SVG,
  TAB_ECONOMY_SVG,
  TAB_DEFENSE_SVG,
  TAB_PROVINCES_SVG,
  TAB_GUILD_SVG,
  TAB_SETTINGS_SVG,
  HERALDIC_TAPESTRY_SVG,
  BLD_LUMBER_MILL_SVG,
  BLD_MASON_GUILD_SVG,
  BLD_DRUID_SANCTUARY_SVG,
  BLD_ROYAL_STABLES_SVG,
  BLD_ARCANE_FORGE_SVG,
  BLD_WATCH_BASTION_SVG,
  BLD_GRAND_TAVERN_SVG,
  BLD_MONUMENT_SVG,
  BLD_EMBER_FARM_SVG,
  BLD_EMBER_PLANTATION_SVG,
  BLD_ORCHARD_SVG,
  BLD_HERB_GARDEN_SVG,
  DEFENSE_TOWER_SVG,
  TERRITORY_MINIMAP_SVG,
  ICON_VIEW_3D_SVG,
  ICON_WORKSHOP_SVG,
  ICON_UPGRADE_HAMMER_SVG,
  ICON_MASTERWORK_STAR_SVG,
  RATION_BOWL_MEAGER_SVG,
  RATION_BOWL_STANDARD_SVG,
  RATION_FEAST_SVG,
  ICON_HOURGLASS_SVG,
  ICON_CHEST_SVG,
} from './crownIcons.js';
import { renderDefenseTab as renderDefenseTabModule } from './defenseOverviewTab.js?v=100';

const OVERVIEW_BUILDINGS = [
  {
    id: 'lumber_mill',
    nameKey: 'settlement.building_lumber_mill',
    fallbackName: 'Sägewerk',
    categoryKey: 'settlement_command.cat_craft',
    categoryGroups: ['craft'],
    icon: RES_WOOD_SVG,
    svg: BLD_LUMBER_MILL_SVG,
  },
  {
    id: 'mason_guild',
    nameKey: 'settlement.building_mason_guild',
    fallbackName: 'Steinmetz-Gilde',
    categoryKey: 'settlement_command.cat_craft',
    categoryGroups: ['craft', 'defense'],
    icon: RES_STONE_SVG,
    svg: BLD_MASON_GUILD_SVG,
  },
  {
    id: 'druid_sanctuary',
    nameKey: 'settlement.building_druid_sanctuary',
    fallbackName: 'Druiden-Gewächshaus',
    categoryKey: 'settlement_command.cat_nature',
    categoryGroups: ['nature'],
    icon: RES_ESSENCE_SVG,
    svg: BLD_DRUID_SANCTUARY_SVG,
  },
  {
    id: 'royal_stables',
    nameKey: 'settlement.building_royal_stables',
    fallbackName: 'Königliches Gestüt',
    categoryKey: 'settlement_command.cat_nature',
    categoryGroups: ['nature'],
    icon: BTN_MOUNT_SVG,
    svg: BLD_ROYAL_STABLES_SVG,
  },
  {
    id: 'arcane_forge',
    nameKey: 'settlement.building_arcane_forge',
    fallbackName: 'Runenschmiede',
    categoryKey: 'settlement_command.cat_craft',
    categoryGroups: ['craft', 'defense'],
    icon: RES_IRON_SVG,
    svg: BLD_ARCANE_FORGE_SVG,
  },
  {
    id: 'watch_bastion',
    nameKey: 'settlement.building_watch_bastion',
    fallbackName: 'Nordtor-Bastion',
    categoryKey: 'settlement_command.cat_defense',
    categoryGroups: ['defense'],
    icon: KPI_SHIELD_SVG,
    svg: BLD_WATCH_BASTION_SVG,
  },
  {
    id: 'grand_tavern',
    nameKey: 'settlement.building_grand_tavern',
    fallbackName: 'Festtafel & Kontor',
    categoryKey: 'settlement_command.cat_community',
    categoryGroups: ['community'],
    icon: RES_GOLD_SVG,
    svg: BLD_GRAND_TAVERN_SVG,
  },
  {
    id: 'ember_monument',
    nameKey: 'settlement.building_ember_monument',
    fallbackName: 'Monument',
    categoryKey: 'settlement_command.cat_community',
    categoryGroups: ['community'],
    icon: KPI_LAUREL_SVG,
    svg: BLD_MONUMENT_SVG,
  },
  {
    id: 'ember_farm',
    nameKey: 'settlement.building_ember_farm',
    fallbackName: 'Ember-Farm',
    categoryKey: 'settlement_command.cat_nature',
    categoryGroups: ['nature'],
    icon: RES_FOOD_SVG,
    svg: BLD_EMBER_FARM_SVG,
  },
  {
    id: 'ember_plantation',
    nameKey: 'settlement.building_ember_plantation',
    fallbackName: 'Ember-Plantage',
    categoryKey: 'settlement_command.cat_nature',
    categoryGroups: ['nature'],
    icon: RES_FOOD_SVG,
    svg: BLD_EMBER_PLANTATION_SVG,
  },
  {
    id: 'orchard_expansion',
    targetBuildingId: 'ember_plantation',
    nameKey: 'settlement_command.orchard_name',
    fallbackName: 'Obsthain',
    descKey: 'settlement_command.orchard_desc',
    categoryKey: 'settlement_command.cat_nature',
    categoryGroups: ['nature'],
    icon: RES_FOOD_SVG,
    svg: BLD_ORCHARD_SVG,
    isBranch: true,
  },
  {
    id: 'herb_expansion',
    targetBuildingId: 'ember_plantation',
    nameKey: 'settlement_command.herb_garden_name',
    fallbackName: 'Kräuterfelder',
    descKey: 'settlement_command.herb_garden_desc',
    categoryKey: 'settlement_command.cat_nature',
    categoryGroups: ['nature'],
    icon: RES_ESSENCE_SVG,
    svg: BLD_HERB_GARDEN_SVG,
    isBranch: true,
  },
];

const COMMAND_TABS = [
  { id: 'overview', key: 'settlement_command.tab_overview', defaultLabel: 'Übersicht', icon: TAB_OVERVIEW_SVG },
  { id: 'buildings', key: 'settlement_command.tab_buildings', defaultLabel: 'Gebäude', icon: TAB_BUILDINGS_SVG },
  { id: 'population', key: 'settlement_command.tab_population', defaultLabel: 'Bevölkerung', icon: TAB_PEOPLE_SVG },
  { id: 'production', key: 'settlement_command.tab_production', defaultLabel: 'Produktion', icon: TAB_PRODUCTION_SVG },
  { id: 'economy', key: 'settlement_command.tab_economy', defaultLabel: 'Wirtschaft', icon: TAB_ECONOMY_SVG },
  { id: 'defense', key: 'settlement_command.tab_defense', defaultLabel: 'Verteidigung', icon: TAB_DEFENSE_SVG },
  { id: 'provinces', key: 'settlement_command.tab_provinces', defaultLabel: 'Gebiet & Provinzen', icon: TAB_PROVINCES_SVG },
  { id: 'guild', key: 'settlement_command.tab_guild', defaultLabel: 'Gilde', icon: TAB_GUILD_SVG },
  { id: 'settings', key: 'settlement_command.tab_settings', defaultLabel: 'Einstellungen', icon: TAB_SETTINGS_SVG },
];

let crownTooltipEl = null;

export function ensureCrownTooltipDOM() {
  if (!crownTooltipEl) {
    crownTooltipEl = document.getElementById('crown-custom-tooltip');
    if (!crownTooltipEl) {
      crownTooltipEl = document.createElement('div');
      crownTooltipEl.id = 'crown-custom-tooltip';
      crownTooltipEl.className = 'hidden';
      document.body.appendChild(crownTooltipEl);
    }
  }
  return crownTooltipEl;
}

export function showCrownTooltip(targetEl, text) {
  if (!text || !targetEl) return;
  const tip = ensureCrownTooltipDOM();
  tip.textContent = text;
  tip.classList.remove('hidden');
  tip.classList.add('visible');

  // Bring to front of body to ensure it sits on top of all modals/views
  if (tip.parentElement === document.body) {
    document.body.appendChild(tip);
  }

  // Exact anchor positioning based on target bounding rect
  const rect = targetEl.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();
  const tipW = tipRect.width || 240;
  const tipH = tipRect.height || 60;

  let top = rect.top - tipH - 8;
  if (top < 10) {
    top = rect.bottom + 8;
  }
  let left = rect.left + (rect.width / 2) - (tipW / 2);
  left = Math.max(12, Math.min(window.innerWidth - tipW - 14, left));

  tip.style.top = `${Math.round(top)}px`;
  tip.style.left = `${Math.round(left)}px`;
}

export function hideCrownTooltip() {
  if (crownTooltipEl) {
    crownTooltipEl.classList.remove('visible');
    crownTooltipEl.classList.add('hidden');
  }
}

export function bindCrownTooltip(targetEl, textOrFn) {
  if (!targetEl) return;
  targetEl.removeAttribute?.('title'); // Never use native browser tooltips!
  const getText = () => (typeof textOrFn === 'function' ? textOrFn() : textOrFn);
  const initialText = getText();
  if (typeof initialText === 'string') {
    targetEl.setAttribute('data-crown-tip', initialText);
  }
  targetEl.addEventListener('mouseenter', () => {
    const text = getText();
    if (text) {
      targetEl.setAttribute('data-crown-tip', text);
      showCrownTooltip(targetEl, text);
    }
  });
  targetEl.addEventListener('mouseleave', () => {
    hideCrownTooltip();
  });
}

export function positionCrownTooltip(e, tip, target) {
  if (target) {
    showCrownTooltip(target, tip.textContent);
    return;
  }
  const tipRect = tip.getBoundingClientRect();
  const tipW = tipRect.width || 220;
  const tipH = tipRect.height || 60;
  let left = e ? e.clientX + 14 : 12;
  let top = e ? e.clientY + 18 : 12;

  const maxL = window.innerWidth - tipW - 14;
  const maxT = window.innerHeight - tipH - 14;
  tip.style.left = `${Math.round(Math.max(12, Math.min(left, maxL)))}px`;
  tip.style.top = `${Math.round(Math.max(10, Math.min(top, maxT)))}px`;
}

/**
 * Smoothly orders the hero to walk to any world target (building/resident) without camera jumping.
 * Closes the Crown Command Center and lets the player walk smoothly across Emberwatch.
 */
export function walkHeroTo(targetX, targetZ, radius = 1.8, onArrival = null, toastText = '') {
  const sm = G.settlement;
  if (sm && sm.crownActive) {
    sm.setCrownMode(false);
  }

  const p = G.player;
  if (!p || !p.alive || G.state !== 'playing') {
    onArrival?.();
    return;
  }

  const dist = Math.hypot(p.pos.x - targetX, p.pos.z - targetZ);
  const reachDist = (radius || 1.8) + 1.2;

  // If already close enough, trigger arrival immediately
  if (dist <= reachDist) {
    p.stop?.();
    onArrival?.();
    return;
  }

  const l = dist || 1;
  const approachDist = Math.max(0.6, radius);
  const tx = targetX + ((p.pos.x - targetX) / l) * approachDist;
  const tz = targetZ + ((p.pos.z - targetZ) / l) * approachDist;
  const spot = G.nav ? (G.nav.nearestWalkable(tx, tz, p.radius || 0.45, 4) || { x: tx, z: tz }) : { x: tx, z: tz };

  const pathFound = p.moveTo(spot.x, spot.z);
  if (!pathFound) {
    p.moveTo(targetX, targetZ);
  }
  if ('_heldT' in p) p._heldT = -1e9;

  if (toastText) {
    G.ui?.toast?.(toastText, 2.5);
  }

  G.fx?.ring?.(spot.x, spot.z, 0xffc870, 1.2, 0.4, { startRadius: 0.3, thickness: 0.3, intensity: 1.8 });

  let elapsed = 0;
  const checkInterval = setInterval(() => {
    elapsed += 0.08;
    if (!p || !p.alive || G.state !== 'playing' || elapsed > 18) {
      clearInterval(checkInterval);
      return;
    }

    const currentDist = Math.hypot(p.pos.x - targetX, p.pos.z - targetZ);
    if (currentDist <= reachDist || (!p.path?.length && !p.dest && elapsed > 0.4)) {
      clearInterval(checkInterval);
      p.stop?.();
      onArrival?.();
    }
  }, 80);
}

export function walkHeroToBuilding(buildingId, openWindow = false, onCustomArrival = null) {
  const def = BUILDING_DEFS.find((d) => d.id === buildingId);
  if (!def) {
    if (openWindow && G.buildingWindow?.open) G.buildingWindow.open(buildingId);
    onCustomArrival?.();
    return;
  }
  const targetX = def.workSpot ? def.workSpot.x : def.x;
  const targetZ = def.workSpot ? def.workSpot.z : def.z;
  const radius = def.radius || 2.2;
  const toast = G.t?.('settlement_command.walk_to_building', { name: def.name }) || `Spielfigur begibt sich zu ${def.name}...`;

  walkHeroTo(targetX, targetZ, radius, () => {
    if (openWindow && G.buildingWindow?.open) {
      G.buildingWindow.open(buildingId);
    } else {
      G.ui?.toast?.(G.t?.('settlement_command.building_reached', { name: def.name }) || `${def.name} erreicht.`, 2.5);
    }
    onCustomArrival?.();
  }, toast);
}

export function walkHeroToVillager(workerId) {
  const wInfo = TOWN_WORKERS[workerId];
  const npc = G.npcs?.get ? G.npcs.get(workerId) : null;
  let targetX = 0, targetZ = 0, radius = 1.2;

  if (npc?.pos) {
    targetX = npc.pos.x;
    targetZ = npc.pos.z;
  } else {
    const sm = G.settlement;
    const assignedBId = sm?.getAssignedBuildingForWorker ? sm.getAssignedBuildingForWorker(workerId) : null;
    const def = BUILDING_DEFS.find((d) => d.id === (assignedBId || wInfo?.prefBuilding)) || BUILDING_DEFS[0];
    targetX = def.workSpot ? def.workSpot.x : def.x;
    targetZ = def.workSpot ? def.workSpot.z : def.z;
    radius = def.radius || 2.0;
  }

  const name = wInfo?.name || workerId;
  const toast = G.t?.('settlement_command.walk_to_citizen', { name }) || `Spielfigur sucht ${name} auf...`;

  walkHeroTo(targetX, targetZ, radius, () => {
    const liveNpc = G.npcs?.get ? G.npcs.get(workerId) : null;
    if (liveNpc) {
      if (G.player?.pos && liveNpc.face) {
        liveNpc.face(G.player.pos.x, G.player.pos.z);
      }
      if (liveNpc.play) {
        liveNpc.play('Wave');
      }
      if (liveNpc.say) {
        const greeting = wInfo?.quotes?.greeting || 'Seid gegrüßt!';
        liveNpc.say(greeting, 4.0);
      }
    }
    G.ui?.toast?.(G.t?.('settlement_command.citizen_reached', { name }) || `${name} erreicht.`, 2.5);
  }, toast);
}

export class SettlementPanel {
  init() {
    loadCSS('settlement-crown', './src/ui/styles/crown.css?v=97');
    loadCSS('settlement-defense', './src/ui/styles/settlementDefense.css?v=111');

    injectCSS('crown-art-vars', `
#crown-hud-bar {
  border-image: url("${crownBarFrameURL()}") 26 60 fill / 14px 28px round;
  background-image: radial-gradient(ellipse at 50% 15%, rgba(90, 58, 30, 0.4), rgba(0, 0, 0, 0) 70%),
                    radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 50%, rgba(0, 0, 0, 0.65) 100%),
                    url("${leatherURL()}");
  background-size: 100% 100%, 100% 100%, 256px 256px;
}
.crown-filigree-cap.left {
  background: url("${flourishURL()}") center / 100% 100% no-repeat;
  width: 90px;
  height: 18px;
  left: -82px;
  transform: translateY(-50%) scaleX(-1);
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.9));
}
.crown-filigree-cap.right {
  background: url("${flourishURL()}") center / 100% 100% no-repeat;
  width: 90px;
  height: 18px;
  right: -82px;
  transform: translateY(-50%);
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.9));
}
.crown-icon-btn {
  border-image: url("${slotFrameURL()}") 14 / 6px stretch;
  background: radial-gradient(circle at 40% 35%, #2a2016 0%, #15110d 100%);
}
#crown-architect {
  border-image: url("${frameURL()}") 56 / 24px round;
  background-image: radial-gradient(ellipse at 50% 10%, rgba(70, 42, 22, 0.45), rgba(0, 0, 0, 0) 70%),
                    radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 50%, rgba(0, 0, 0, 0.7) 100%),
                    url("${leatherURL()}");
  background-size: 100% 100%, 100% 100%, 256px 256px;
}
`);

    // 1. Top Resource & Crown Mode Bar (shown in Emberwatch)
    const leftFiligree = el('div', { class: 'crown-filigree-cap left' });
    const rightFiligree = el('div', { class: 'crown-filigree-cap right' });

    this.tierSectionEl = el('div', { class: 'crown-section crown-tier-section' });
    this.moraleSectionEl = el('div', { class: 'crown-section crown-morale-section' });
    this.resGroupEl = el('div', { class: 'crown-res-group' });

    this.mountBtnEl = el('button', {
      class: 'crown-icon-btn crown-btn-mount',
      html: BTN_MOUNT_SVG,
      'data-crown-tip': G.t?.('settlement_hud.mount_tip') || 'Reittier & Satteltaschen öffnen [Taste H]',
      onclick: () => G.ui?.mountPanel?.toggle(),
    });
    this.breedingBtnEl = el('button', {
      class: 'crown-icon-btn crown-btn-breed',
      html: BTN_BREEDING_SVG,
      'data-crown-tip': G.t?.('settlement_hud.breeding_tip') || 'Bestiarium & Zucht-Station öffnen [Taste Z]',
      onclick: () => G.breeding?.toggle(),
    });
    this.toggleBtnEl = el('button', {
      class: 'crown-icon-btn crown-btn-settle',
      html: BTN_SETTLE_SVG,
      'data-crown-tip': G.t?.('settlement_hud.build_tip') || 'Architekten-Modus von Hallstein [Taste V]',
      onclick: () => G.settlement?.toggleCrownMode(),
    });
    this.buildModeBtnEl = el('button', {
      class: 'crown-icon-btn crown-btn-build3d',
      html: ICON_UPGRADE_HAMMER_SVG,
      'data-crown-tip': '3D-Baumodus (Zitadelle & Weiler) öffnen [Taste B]',
      onclick: () => G.buildMode?.toggle(),
    });

    const actionsGroup = el('div', { class: 'crown-actions-group' },
      this.mountBtnEl,
      this.breedingBtnEl,
      this.buildModeBtnEl,
      this.toggleBtnEl
    );

    this.hudBarEl = el('div', { id: 'crown-hud-bar', class: 'interactive' },
      leftFiligree,
      this.tierSectionEl,
      el('div', { class: 'crown-divider' }),
      this.moraleSectionEl,
      el('div', { class: 'crown-divider' }),
      this.resGroupEl,
      el('div', { class: 'crown-divider' }),
      actionsGroup,
      rightFiligree
    );
    document.body.appendChild(this.hudBarEl);

    // Custom Tooltip Event Delegation (Zero Browser Native Tooltips)
    ensureCrownTooltipDOM();
    const onTipMove = (e) => {
      const rawEl = e.target && (e.target.nodeType === 3 ? e.target.parentElement : e.target);
      const target = rawEl?.closest?.('[data-crown-tip]');
      if (target && (this.hudBarEl?.contains(target) || this.dockEl?.contains(target))) {
        const text = target.getAttribute('data-crown-tip');
        if (text) {
          showCrownTooltip(target, text);
          return;
        }
      }
      hideCrownTooltip();
    };
    this.hudBarEl.addEventListener('mouseenter', onTipMove, true);
    this.hudBarEl.addEventListener('mouseleave', hideCrownTooltip);

    // Document-level listener in capture phase guarantees tooltips are caught
    document.addEventListener('mouseover', onTipMove, true);

    // 2. "The Crown" Royal Command Center Window (Meilenstein 4 Overhaul)
    this.activeTab = 'overview';

    // Header Left
    const crestEl = el('div', { class: 'ca-crest-wrap', html: CROWN_CREST_LAUREL_SVG });
    this.headerTitleEl = el('span', { class: 'ca-title', text: G.t?.('settlement_command.title') || 'SIEDLUNGSVERWALTUNG – EMBERWATCH („THE CROWN“)' });
    this.headerSubEl = el('span', { class: 'ca-sub', text: G.t?.('settlement_command.subtitle') || 'Verwalte deine Siedlung, Bevölkerung, Wirtschaft und dein Territorium in Emberwild.' });
    const titleWrap = el('div', { class: 'ca-title-wrap' }, this.headerTitleEl, this.headerSubEl);
    const headerLeft = el('div', { class: 'ca-header-left' }, crestEl, titleWrap);

    // Header Right: Close button only (user requested removal of panorama and harvest button)
    const closeBtn = el('button', {
      class: 'ca-close-btn',
      text: '✕',
      onclick: () => G.settlement?.setCrownMode(false),
    });
    closeBtn.setAttribute('data-crown-tip', G.t?.('settlement_command.close_btn') || 'Schließen [V]');
    const headerRight = el('div', { class: 'ca-header-right' }, closeBtn);
    const headerEl = el('div', { class: 'ca-header' }, headerLeft, headerRight);

    // Top KPI Bar
    this.kpiBarEl = el('div', { class: 'ca-kpi-bar' });

    // Sidebar with Navigation Tabs & Heraldic Tapestry
    this.navTabsEl = el('div', { class: 'ca-nav-tabs' });
    const tapestryEl = el('div', { class: 'ca-tapestry-wrap', html: HERALDIC_TAPESTRY_SVG });
    this.sidebarEl = el('div', { class: 'ca-sidebar' }, this.navTabsEl, tapestryEl);

    // Main Content Host
    this.contentPaneEl = el('div', { class: 'ca-content-pane' });
    const mainWorkspace = el('div', { class: 'ca-main' }, this.kpiBarEl, this.contentPaneEl);
    const workspaceEl = el('div', { class: 'ca-workspace' }, this.sidebarEl, mainWorkspace);

    this.dockEl = el('div', { id: 'crown-architect', class: 'interactive' },
      headerEl,
      workspaceEl
    );
    document.body.appendChild(this.dockEl);

    this.dockEl.addEventListener('mouseenter', onTipMove, true);
    this.dockEl.addEventListener('mouseleave', hideCrownTooltip);

    // Listen for settlement & economy events
    G.events?.on('settlement:changed', () => this.refresh());
    G.events?.on('settlement:balanceChanged', () => this.refresh());
    G.events?.on('settlement:moraleChanged', () => this.refresh());
    G.events?.on('settlement:moraleTierChanged', () => this.refresh());
    G.events?.on('settlement:crown', () => this.refresh());
    G.events?.on('settlement:select', () => this.refresh());
    G.events?.on('gold:changed', (e) => {
      if (typeof e === 'object' && e?.delta) {
        this._triggerResourceDelta('gold', e.delta);
      }
      this.refresh();
    });
    G.events?.on('gold:pickup', (e) => {
      if (e?.amount) {
        this._triggerResourceDelta('gold', e.amount);
      }
      this.refresh();
    });
    G.events?.on('buildmode:changed', () => this.refresh());
    G.events?.on('area:enter', () => this.refresh());
    G.events?.on('area:exit', () => this.refresh());
    G.events?.on('state:changed', () => this.refresh());

    this._lastResourceValues = null;
    this.refresh();
  }

  /**
   * Spawns a floating downward indicator (+X in green, -X in red) directly below
   * the corresponding resource card in the Top-HUD-Bar.
   * 
   * @param {string} resKey 
   * @param {number} delta 
   */
  _triggerResourceDelta(resKey, delta) {
    if (!delta || delta === 0) return;
    const cardEl = this.resGroupEl?.querySelector?.(`[data-res-key="${resKey}"]`);
    if (!cardEl) return;

    const isPositive = delta > 0;
    const formattedDelta = isPositive ? `+${Number(delta).toLocaleString('de-DE')}` : `${Number(delta).toLocaleString('de-DE')}`;
    const pill = el('div', {
      class: `crown-res-delta ${isPositive ? 'gain' : 'loss'}`,
      text: formattedDelta
    });

    cardEl.appendChild(pill);
    setTimeout(() => {
      try { pill.remove(); } catch (_) {}
    }, 1250);
  }

  refresh() {
    const sm = G.settlement;
    const canShow = (G.state === 'playing' || G.state === 'paused') && !G.buildMode?.active;
    if (!sm || !canShow) {
      this.hudBarEl.classList.remove('visible');
      this.dockEl.classList.remove('open');
      G.inventoryUI?.layout?.();
      return;
    }

    this.hudBarEl.classList.add('visible');
    G.inventoryUI?.layout?.();

    const fmt = (val) => Number(val || 0).toLocaleString('de-DE');

    const townTier = sm.getTownTier();
    const totalLv = sm.getTotalLevels();
    const maxLv = BUILDING_DEFS.length * 3;
    const lvWord = G.t?.('common.level') || 'Stufe';

    this.tierSectionEl.innerHTML = `
      <div class="crown-medallion">
        ${CROWN_MEDALLION_SVG}
      </div>
      <div class="crown-meta-col">
        <div class="crown-meta-primary">
          <span>${lvWord} ${townTier.tier}</span>
          <span class="crown-tier-progress">(${totalLv}/${maxLv})</span>
        </div>
        <div class="crown-meta-secondary">${townTier.title}</div>
      </div>
    `;
    const tierTipText = G.t?.('settlement_hud.tier_tip', { tier: townTier.tier, title: townTier.title, current: totalLv, max: maxLv }) ||
      `Siedlungsstufe ${townTier.tier}: ${townTier.title} — ${totalLv} von ${maxLv} Ausbaustufen errichtet`;
    this.tierSectionEl.setAttribute('data-crown-tip', tierTipText);

    const m = sm.getMoraleState ? sm.getMoraleState() : { overall: 80, satiety: 100, rest: 80, safety: 75, hope: 70 };
    const tier = sm.getMoraleTier ? sm.getMoraleTier() : { id: 'content', prodMul: 1.0, nameKey: 'settlement_morale.tier_content' };
    const tierName = G.t?.(tier.nameKey) || 'Zufrieden';
    const bonusPercent = Math.round((tier.prodMul - 1.0) * 100);
    const bonusText = bonusPercent > 0 ? `+${bonusPercent}%` : `${bonusPercent}%`;
    const bonusStr = bonusPercent !== 0 ? ` (${bonusText})` : '';

    const tooltip = `${G.t?.('settlement_morale.title') || 'Siedlungsmoral'}: ${m.overall}%\n` +
      `• ${G.t?.('settlement_morale.pillar_satiety') || 'Sättigung'}: ${m.satiety}%\n` +
      `• ${G.t?.('settlement_morale.pillar_rest') || 'Erholung'}: ${m.rest}%\n` +
      `• ${G.t?.('settlement_morale.pillar_safety') || 'Sicherheit'}: ${m.safety}%\n` +
      `• ${G.t?.('settlement_morale.pillar_hope') || 'Hoffnung'}: ${m.hope}%\n` +
      `• ${G.t?.('settlement_morale.production_bonus', { val: bonusText }) || 'Produktion: ' + bonusText}`;

    this.moraleSectionEl.setAttribute('data-crown-tip', tooltip);
    this.moraleSectionEl.innerHTML = `
      <div class="crown-morale-icon-wrap">
        ${MORALE_SUN_SVG}
      </div>
      <div class="crown-meta-col">
        <div class="crown-meta-primary crown-morale-score ${tier.id}">${m.overall} %</div>
        <div class="crown-meta-secondary crown-morale-tier ${tier.id}">${tierName}${bonusStr}</div>
      </div>
    `;

    const r = sm.resources;
    const woodTxt = G.t?.('common.wood') || 'Holz';
    const stoneTxt = G.t?.('common.stone') || 'Stein';
    const ironTxt = G.t?.('common.iron') || 'Eisen';
    const essTxt = G.t?.('common.essence_short') || G.t?.('common.essence') || 'Essenz';
    const foodTxt = G.t?.('common.food') || 'Nahrung';
    const goldTxt = G.t?.('common.gold') || 'Gold';

    // Trigger downward resource delta indicators if amounts changed
    if (this._lastResourceValues) {
      for (const [key, curVal] of Object.entries(r)) {
        const prevVal = this._lastResourceValues[key];
        if (prevVal !== undefined && prevVal !== curVal) {
          this._triggerResourceDelta(key, curVal - prevVal);
        }
      }
    }
    this._lastResourceValues = { ...r };

    this.resGroupEl.innerHTML = `
      <div class="crown-res-card" data-res-key="wood" data-crown-tip="${woodTxt}: ${fmt(r.wood)}">
        <div class="crown-res-icon-wrap">${RES_WOOD_SVG}</div>
        <div class="crown-res-meta">
          <span class="crown-res-name">${woodTxt}</span>
          <span class="crown-res-val">${fmt(r.wood)}</span>
        </div>
      </div>
      <div class="crown-res-card" data-res-key="stone" data-crown-tip="${stoneTxt}: ${fmt(r.stone)}">
        <div class="crown-res-icon-wrap">${RES_STONE_SVG}</div>
        <div class="crown-res-meta">
          <span class="crown-res-name">${stoneTxt}</span>
          <span class="crown-res-val">${fmt(r.stone)}</span>
        </div>
      </div>
      <div class="crown-res-card" data-res-key="iron" data-crown-tip="${ironTxt}: ${fmt(r.iron)}">
        <div class="crown-res-icon-wrap">${RES_IRON_SVG}</div>
        <div class="crown-res-meta">
          <span class="crown-res-name">${ironTxt}</span>
          <span class="crown-res-val">${fmt(r.iron)}</span>
        </div>
      </div>
      <div class="crown-res-card" data-res-key="essence" data-crown-tip="${essTxt}: ${fmt(r.essence)}">
        <div class="crown-res-icon-wrap">${RES_ESSENCE_SVG}</div>
        <div class="crown-res-meta">
          <span class="crown-res-name">${essTxt}</span>
          <span class="crown-res-val">${fmt(r.essence)}</span>
        </div>
      </div>
      <div class="crown-res-card" data-res-key="food" data-crown-tip="${foodTxt}: ${fmt(r.food || 0)}">
        <div class="crown-res-icon-wrap">${RES_FOOD_SVG}</div>
        <div class="crown-res-meta">
          <span class="crown-res-name">${foodTxt}</span>
          <span class="crown-res-val">${fmt(r.food || 0)}</span>
        </div>
      </div>
      <div class="crown-res-card" data-res-key="gold" data-crown-tip="${goldTxt}: ${fmt(r.gold)}">
        <div class="crown-res-icon-wrap">${RES_GOLD_SVG}</div>
        <div class="crown-res-meta">
          <span class="crown-res-name">${goldTxt}</span>
          <span class="crown-res-val">${fmt(r.gold)}</span>
        </div>
      </div>
    `;

    this.toggleBtnEl.classList.toggle('active', sm.crownActive);
    this.dockEl.classList.toggle('open', sm.crownActive);

    if (!sm.crownActive) return;

    this.renderKPIs(sm);
    this.renderSidebar();
    this.renderContentPane(sm);
  }

  renderKPIs(sm) {
    const assignedCount = sm.getAssignedWorkersCount ? sm.getAssignedWorkersCount() : 0;
    const totalPop = Object.keys(TOWN_WORKERS).filter(id => sm.workerAvailable(id)).length + (sm.population || 0);

    const builtCount = BUILDING_DEFS.filter(d => sm.getBuildingLevel(d.id) > 0).length;
    const totalCount = BUILDING_DEFS.length;

    const prod = sm.calculateProduction ? sm.calculateProduction() : { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 };
    const cycleSec = SETTLEMENT_BALANCE?.economy?.productionCycleSeconds || 60;
    const cyclesPerMin = 60 / cycleSec;
    const totalProdPerMin = Math.round((prod.wood + prod.stone + prod.iron + prod.essence + prod.food) * cyclesPerMin);
    const goldPerMin = Math.round(prod.gold * cyclesPerMin);

    const m = sm.getMoraleState ? sm.getMoraleState() : { overall: 86, safety: 80 };
    const tier = sm.getMoraleTier ? sm.getMoraleTier() : { id: 'golden', nameKey: 'settlement_morale.tier_golden' };
    const tierTitle = G.t?.(tier.nameKey) || 'Florierend';

    this.kpiBarEl.innerHTML = `
      <div class="ca-kpi-card" data-crown-tip="${G.t?.('settlement_command.kpi_citizens') || 'Einwohner'}: ${totalPop}">
        <div class="ca-kpi-icon">${KPI_PEOPLE_SVG}</div>
        <div class="ca-kpi-meta">
          <div class="ca-kpi-val-row">
            <span class="ca-kpi-val">${totalPop}</span>
            <span class="ca-kpi-diff">+4</span>
          </div>
          <span class="ca-kpi-lbl">${G.t?.('settlement_command.kpi_citizens') || 'Einwohner'}</span>
        </div>
      </div>
      <div class="ca-kpi-card" data-crown-tip="${G.t?.('settlement_command.kpi_buildings') || 'Gebäude'}: ${builtCount} / ${totalCount}">
        <div class="ca-kpi-icon">${KPI_HOUSE_SVG}</div>
        <div class="ca-kpi-meta">
          <div class="ca-kpi-val-row">
            <span class="ca-kpi-val">${builtCount} / ${totalCount}</span>
          </div>
          <span class="ca-kpi-lbl">${G.t?.('settlement_command.kpi_buildings') || 'Gebäude'}</span>
        </div>
      </div>
      <div class="ca-kpi-card" data-crown-tip="${G.t?.('settlement_command.kpi_total_prod') || 'Gesamtproduktion'}: +${totalProdPerMin} / min">
        <div class="ca-kpi-icon">${KPI_COG_SVG}</div>
        <div class="ca-kpi-meta">
          <div class="ca-kpi-val-row">
            <span class="ca-kpi-val">+${totalProdPerMin} / min</span>
          </div>
          <span class="ca-kpi-lbl">${G.t?.('settlement_command.kpi_total_prod') || 'Gesamtproduktion'}</span>
        </div>
      </div>
      <div class="ca-kpi-card" data-crown-tip="${G.t?.('settlement_command.kpi_income') || 'Einnahmen'}: +${goldPerMin} / min">
        <div class="ca-kpi-icon">${KPI_COINS_SVG}</div>
        <div class="ca-kpi-meta">
          <div class="ca-kpi-val-row">
            <span class="ca-kpi-val">+${goldPerMin} / min</span>
          </div>
          <span class="ca-kpi-lbl">${G.t?.('settlement_command.kpi_income') || 'Einnahmen'}</span>
        </div>
      </div>
      <div class="ca-kpi-card" data-crown-tip="${G.t?.('settlement_command.kpi_stability') || 'Stabilität'}: ${m.overall}%">
        <div class="ca-kpi-icon">${KPI_SHIELD_SVG}</div>
        <div class="ca-kpi-meta">
          <div class="ca-kpi-val-row">
            <span class="ca-kpi-val">${m.overall} %</span>
          </div>
          <span class="ca-kpi-lbl">${G.t?.('settlement_command.kpi_stability') || 'Stabilität'}</span>
        </div>
      </div>
      <div class="ca-kpi-card" data-crown-tip="${G.t?.('settlement_command.kpi_status') || 'Siedlungsstatus'}: ${tierTitle}">
        <div class="ca-kpi-icon">${KPI_LAUREL_SVG}</div>
        <div class="ca-kpi-meta">
          <div class="ca-kpi-val-row">
            <span class="ca-kpi-val ca-status-val ${tier.id}">${tierTitle}</span>
          </div>
          <span class="ca-kpi-lbl">${G.t?.('settlement_command.kpi_status') || 'Siedlungsstatus'}</span>
        </div>
      </div>
    `;
  }

  renderSidebar() {
    this.navTabsEl.innerHTML = '';
    for (const tab of COMMAND_TABS) {
      const isActive = this.activeTab === tab.id;
      const label = G.t?.(tab.key) || tab.defaultLabel;
      const btn = el('button', {
        class: `ca-tab-btn${isActive ? ' active' : ''}`,
        onclick: () => this.setTab(tab.id),
      },
        el('div', { class: 'ca-tab-icon', html: tab.icon }),
        el('span', { class: 'ca-tab-label', text: label })
      );
      this.navTabsEl.appendChild(btn);
    }
  }

  setTab(tabId) {
    this.activeTab = tabId;
    this.renderSidebar();
    if (G.settlement) this.renderContentPane(G.settlement);
  }

  renderContentPane(sm) {
    if (this.activeTab === 'overview') {
      this.renderOverviewTab(sm);
    } else if (this.activeTab === 'buildings') {
      this.renderBuildingsTab(sm);
    } else if (this.activeTab === 'population') {
      this.renderPopulationTab(sm);
    } else if (this.activeTab === 'production') {
      this.renderProductionTab(sm);
    } else if (this.activeTab === 'defense') {
      this.renderDefenseTab(sm);
    } else {
      const tabDef = COMMAND_TABS.find(t => t.id === this.activeTab);
      const title = G.t?.(tabDef?.key) || tabDef?.defaultLabel || this.activeTab;
      this.contentPaneEl.innerHTML = `
        <div class="ca-placeholder-pane">
          <div class="ca-placeholder-title">${title}</div>
          <div class="ca-placeholder-desc">${G.t?.('settlement_command.placeholder_desc') || 'Dieser Verwaltungsbereich wird im nächsten Ausbauschritt freigeschaltet.'}</div>
        </div>
      `;
    }
  }

  renderDefenseTab(sm) {
    renderDefenseTabModule(this, sm);
  }

  renderOverviewTab(sm) {
    this.selectedCategory = this.selectedCategory || 'all';

    // Statistics for Buildings and Masterworks
    const builtMainCount = BUILDING_DEFS.filter((d) => sm.getBuildingLevel(d.id) > 0).length;
    const plantationLv = sm.getBuildingLevel('ember_plantation');
    const branchesBuilt = plantationLv > 0 ? 2 : 0;
    const totalBuilt = builtMainCount + branchesBuilt;
    const totalSlots = OVERVIEW_BUILDINGS.length;

    const maxMainCount = BUILDING_DEFS.filter((d) => sm.getBuildingLevel(d.id) >= 3).length;
    const branchesMax = plantationLv >= 3 ? 2 : (plantationLv >= 2 ? 1 : 0);
    const totalMaxed = maxMainCount + branchesMax;
    const masteryPercent = Math.min(100, Math.round((totalMaxed / totalSlots) * 100));

    // Production rates per minute
    const prodCycle = sm.getProductionPerCycle ? sm.getProductionPerCycle() : {};
    const cycleSec = SETTLEMENT_BALANCE?.timing?.productionCycleSeconds || 60;
    const resTypes = [
      { id: 'wood', name: G.t?.('common.wood') || 'Holz', icon: RES_WOOD_SVG },
      { id: 'stone', name: G.t?.('common.stone') || 'Stein', icon: RES_STONE_SVG },
      { id: 'iron', name: G.t?.('common.iron') || 'Eisen', icon: RES_IRON_SVG },
      { id: 'essence', name: G.t?.('common.essence_short') || G.t?.('common.essence') || 'Essenz', icon: RES_ESSENCE_SVG },
      { id: 'food', name: G.t?.('common.food') || 'Nahrung', icon: RES_FOOD_SVG },
      { id: 'gold', name: G.t?.('common.gold') || 'Gold', icon: RES_GOLD_SVG },
    ];

    // Defense ratings
    const obCfg = SETTLEMENT_BALANCE?.overview || {};
    const bastionLv = sm.getBuildingLevel('watch_bastion');
    const defScore = Math.round(
      (obCfg.baseDefense || 450) +
      sm.getTotalLevels() * (obCfg.defensePerBuildingLevel || 35) +
      bastionLv * 250 * (obCfg.defenseBastionMultiplier || 1.5)
    );
    const garrisonText = `${obCfg.garrisonCount || 24} / ${obCfg.garrisonMax || 24}`;
    const gateFortsText = `${obCfg.gateFortsCount || 4} / ${obCfg.gateFortsMax || 4}`;
    const safetyVal = sm.getMoraleState ? sm.getMoraleState().safety : 92;

    // Territory & Provinces
    const provName = G.t?.('settlement_command.province_name') || 'Hallstein';
    const ctrlPct = obCfg.provinceControlPercent || 100;
    const tier = sm.getMoraleTier ? sm.getMoraleTier() : { prodMul: 1.25 };
    const bonusVal = Math.round((tier.prodMul - 1.0) * 100);
    const bonusText = bonusVal > 0 ? `+${bonusVal} %` : `${bonusVal} %`;
    const connAreas = obCfg.connectedAreasCount || 3;

    // Active Tasks
    const isMonumentDone = sm.getBuildingLevel('ember_monument') >= 3;
    const isBastionDone = sm.getBuildingLevel('watch_bastion') >= 2;
    const isProvinceDone = false;
    let isRecruitDone = false;
    if (sm.workerProgress) {
      for (const bMap of Object.values(sm.workerProgress)) {
        for (const prog of Object.values(bMap)) {
          if (prog && prog.rank >= 3) {
            isRecruitDone = true;
            break;
          }
        }
        if (isRecruitDone) break;
      }
    }

    // 1. Build Overview Layout Scaffold
    this.contentPaneEl.innerHTML = `
      <div class="ca-overview-layout">
        <!-- COLUMN 1: BUILDING GRID & CATEGORY FILTER -->
        <div class="ca-col ca-col-buildings">
          <div class="ca-col-head">
            <div class="ca-col-title-wrap">
              <span class="ca-col-icon">${KPI_HOUSE_SVG}</span>
              <span class="ca-col-title" id="ca-bld-head-title">${G.t?.('settlement_command.tab_buildings') || 'Gebäude'} (${totalBuilt}/${totalSlots})</span>
            </div>
            <select class="ca-category-select" id="ca-category-dropdown">
              <option value="all">${G.t?.('settlement_command.cat_all') || 'Alle Kategorien'}</option>
              <option value="craft">${G.t?.('settlement_command.cat_craft') || 'Rohstoffe & Handwerk'}</option>
              <option value="defense">${G.t?.('settlement_command.cat_defense') || 'Verteidigung & Wehr'}</option>
              <option value="nature">${G.t?.('settlement_command.cat_nature') || 'Natur & Landwirtschaft'}</option>
              <option value="community">${G.t?.('settlement_command.cat_community') || 'Kultur & Gemeinschaft'}</option>
            </select>
          </div>
          <div class="ca-buildings-grid" id="ca-overview-grid"></div>
        </div>

        <!-- COLUMN 2: PRODUKTION & SIEDLUNGSAUSBAU -->
        <div class="ca-col ca-col-production">
          <div class="ca-panel-box ca-prod-box">
            <div class="ca-box-head">
              <div class="ca-col-title-wrap">
                <span class="ca-col-icon">${KPI_COG_SVG}</span>
                <span class="ca-col-title">${G.t?.('settlement_command.prod_and_resources') || 'Produktion & Ressourcen'}</span>
              </div>
              <span class="ca-box-badge">${G.t?.('settlement_command.per_minute') || 'Pro Minute'} ▾</span>
            </div>
            <div class="ca-prod-list" id="ca-prod-list"></div>
          </div>

          <div class="ca-panel-box ca-mastery-box" style="margin-top: 4px;">
            <div class="ca-box-head">
              <div class="ca-col-title-wrap">
                <span class="ca-col-icon">${KPI_LAUREL_SVG}</span>
                <span class="ca-col-title">${G.t?.('settlement_command.settlement_expansion') || 'Siedlungsausbau'}</span>
              </div>
            </div>
            <div class="ca-mastery-title-row">
              <span>${G.t?.('settlement_command.masterworks') || 'Meisterwerke'}</span>
              <span class="ca-mastery-val">${totalMaxed} / ${totalSlots}</span>
            </div>
            <div class="ca-mastery-track">
              <div class="ca-mastery-fill" style="width: ${masteryPercent}%;"></div>
            </div>
            <div class="ca-status-callout${totalMaxed >= totalSlots ? '' : ' in-progress'}">
              <span class="ca-callout-icon">${totalMaxed >= totalSlots ? '✓' : '◆'}</span>
              <span>${totalMaxed >= totalSlots
        ? (G.t?.('settlement_command.all_buildings_maxed') || 'Alle verfügbaren Gebäude sind vollständig ausgebaut.')
        : (G.t?.('settlement_command.buildings_upgrading', { current: totalMaxed, total: totalSlots }) || `${totalMaxed} von ${totalSlots} Betrieben haben Meisterwerk-Rang erreicht.`)}</span>
            </div>
          </div>
        </div>

        <!-- COLUMN 3: VERTEIDIGUNG, GEBIET & PROVINZEN, AUFGABEN -->
        <div class="ca-col ca-col-status">
          <!-- Verteidigung -->
          <div class="ca-panel-box ca-defense-box">
            <div class="ca-box-head">
              <div class="ca-col-title-wrap">
                <span class="ca-col-icon">${KPI_SHIELD_SVG}</span>
                <span class="ca-col-title">${G.t?.('settlement_command.tab_defense') || 'Verteidigung'}</span>
              </div>
            </div>
            <div class="ca-split-box">
              <div class="ca-stats-list">
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.defense_value') || 'Verteidigungswert'}</span>
                  <span class="ca-stat-val">${Number(defScore).toLocaleString('de-DE')}</span>
                </div>
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.garrison') || 'Garnison'}</span>
                  <span class="ca-stat-val">${garrisonText}</span>
                </div>
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.gate_forts') || 'Toranlagen'}</span>
                  <span class="ca-stat-val">${gateFortsText}</span>
                </div>
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.safety') || 'Sicherheit'}</span>
                  <span class="ca-stat-val highlight">${safetyVal} %</span>
                </div>
              </div>
              <div class="ca-box-vignette">${DEFENSE_TOWER_SVG}</div>
            </div>
          </div>

          <!-- Gebiet & Provinzen -->
          <div class="ca-panel-box ca-province-box" style="margin-top: 4px;">
            <div class="ca-box-head">
              <div class="ca-col-title-wrap">
                <span class="ca-col-icon">${TAB_PROVINCES_SVG}</span>
                <span class="ca-col-title">${G.t?.('settlement_command.provinces_title') || 'Gebiet & Provinzen'}</span>
              </div>
            </div>
            <div class="ca-split-box reversed">
              <div class="ca-box-vignette">${TERRITORY_MINIMAP_SVG}</div>
              <div class="ca-stats-list">
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.tab_provinces')?.split(' ')[0] || 'Provinz'}</span>
                  <span class="ca-stat-val">${provName}</span>
                </div>
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.province_control') || 'Kontrolle'}</span>
                  <span class="ca-stat-val highlight">${ctrlPct} %</span>
                </div>
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.resource_bonus') || 'Ressourcen-Bonus'}</span>
                  <span class="ca-stat-val highlight">${bonusText}</span>
                </div>
                <div class="ca-stat-item">
                  <span class="ca-stat-name">${G.t?.('settlement_command.connected_areas') || 'Zugehörige Gebiete'}</span>
                  <span class="ca-stat-val">${connAreas}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Aktive Aufgaben -->
          <div class="ca-panel-box ca-tasks-box" style="margin-top: 4px;">
            <div class="ca-box-head">
              <div class="ca-col-title-wrap">
                <span class="ca-col-icon">${TAB_GUILD_SVG}</span>
                <span class="ca-col-title">${G.t?.('settlement_command.active_tasks') || 'Aktive Aufgaben'}</span>
              </div>
            </div>
            <div class="ca-tasks-list">
              <div class="ca-task-item${isMonumentDone ? ' done' : ''}" data-crown-tip="${G.t?.('settlement_command.task_monument')}">
                <div class="ca-task-check">${isMonumentDone ? '✓' : ''}</div>
                <span class="ca-task-text">${G.t?.('settlement_command.task_monument') || 'Monument des Glut-Ordens abschließen'}</span>
              </div>
              <div class="ca-task-item${isBastionDone ? ' done' : ''}" data-crown-tip="${G.t?.('settlement_command.task_bastion')}">
                <div class="ca-task-check">${isBastionDone ? '✓' : ''}</div>
                <span class="ca-task-text">${G.t?.('settlement_command.task_bastion') || 'Nordtor-Bastion verstärken'}</span>
              </div>
              <div class="ca-task-item${isProvinceDone ? ' done' : ''}" data-crown-tip="${G.t?.('settlement_command.task_province')}">
                <div class="ca-task-check">${isProvinceDone ? '✓' : ''}</div>
                <span class="ca-task-text">${G.t?.('settlement_command.task_province') || 'Neue Provinz sichern'}</span>
              </div>
              <div class="ca-task-item${isRecruitDone ? ' done' : ''}" data-crown-tip="${G.t?.('settlement_command.task_recruit')}">
                <div class="ca-task-check">${isRecruitDone ? '✓' : ''}</div>
                <span class="ca-task-text">${G.t?.('settlement_command.task_recruit') || 'Besonderen Meisterwerker rekrutieren'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // 2. Populate Production Rows
    const prodListEl = document.getElementById('ca-prod-list');
    if (prodListEl) {
      for (const res of resTypes) {
        const rate = Math.round((prodCycle[res.id] || 0) * (60 / cycleSec));
        const fillPct = Math.min(100, Math.max(12, Math.round((rate / 60) * 100)));
        const row = el('div', { class: 'ca-prod-row', 'data-crown-tip': `${res.name}: +${rate} / min` },
          el('div', { class: 'ca-prod-label' },
            el('div', { class: 'ca-prod-icon', html: res.icon }),
            el('span', { text: res.name })
          ),
          el('div', { class: 'ca-prod-track' },
            el('div', { class: 'ca-prod-fill', style: `width: ${fillPct}%;` })
          ),
          el('div', { class: 'ca-prod-rate', text: `+${rate} / min` })
        );
        prodListEl.appendChild(row);
      }
    }

    // 3. Render Building Cards Grid with Category Filter
    const renderCards = () => {
      const gridEl = document.getElementById('ca-overview-grid');
      const titleEl = document.getElementById('ca-bld-head-title');
      if (!gridEl) return;
      gridEl.innerHTML = '';

      const filtered = OVERVIEW_BUILDINGS.filter((b) => {
        if (this.selectedCategory === 'all') return true;
        const groups = b.categoryGroups || (b.categoryGroup ? [b.categoryGroup] : []);
        return groups.includes(this.selectedCategory);
      });

      if (titleEl) {
        const count = filtered.filter((b) => {
          if (b.isBranch) return plantationLv > 0;
          return sm.getBuildingLevel(b.id) > 0;
        }).length;
        titleEl.textContent = `${G.t?.('settlement_command.tab_buildings') || 'Gebäude'} (${count}/${filtered.length})`;
      }

      for (const item of filtered) {
        let lv = 0;
        let isMax = false;
        let isBuilt = false;

        if (item.isBranch) {
          isBuilt = plantationLv > 0;
          lv = plantationLv >= 3 ? 3 : (plantationLv >= 2 ? 2 : (plantationLv > 0 ? 1 : 0));
          isMax = plantationLv >= 3;
        } else {
          lv = sm.getBuildingLevel(item.id);
          isMax = lv >= 3;
          isBuilt = lv > 0;
        }

        const badgeClass = isMax ? 'max' : (isBuilt ? 'built' : 'planned');
        const badgeText = isBuilt
          ? `St. ${lv}/3`
          : (G.t?.('settlement_command.status_in_planning') || 'In Planung');
        const nameText = G.t?.(item.nameKey) || item.fallbackName;

        const card = el('div', {
          class: `ca-bld-card${isBuilt ? ' built' : ''}${sm.selectedPlotId === (item.targetBuildingId || item.id) ? ' selected' : ''}`,
          'data-crown-tip': `${nameText} (${badgeText}) — ${G.t?.('settlement_command.tab_buildings') || 'Gebäude'}`,
          onclick: () => {
            const targetId = item.targetBuildingId || item.id;
            sm.selectedPlotId = targetId;
            this.renderOverviewTab(sm);
          },
        },
          el('div', { class: `ca-bld-badge ${badgeClass}`, text: badgeText }),
          el('div', { class: 'ca-bld-vignette', html: item.svg }),
          el('div', { class: 'ca-bld-meta' },
            el('span', { class: 'ca-bld-name', text: nameText }),
            el('div', { class: 'ca-bld-subicon', html: item.icon })
          )
        );
        gridEl.appendChild(card);
      }
    };

    // Category Dropdown Listener
    const dropdown = document.getElementById('ca-category-dropdown');
    if (dropdown) {
      dropdown.value = this.selectedCategory;
      dropdown.onchange = (e) => {
        this.selectedCategory = e.target.value;
        renderCards();
      };
    }

    renderCards();
  }

  renderBuildingsTab(sm) {
    this.buildingsFilterCat = this.buildingsFilterCat || 'all';
    this.buildingsSort = this.buildingsSort || 'default';

    // Calculate Summary Statistics
    const totalLv = sm.getTotalLevels();
    const maxLv = BUILDING_DEFS.length * 3;
    let upgradesReady = 0;
    let totalAssigned = 0;
    let totalSlots = 0;

    for (const def of BUILDING_DEFS) {
      const lv = sm.getBuildingLevel(def.id);
      const cfg = sm.getBuildingConfig(def.id) || { workers: [] };
      totalAssigned += (cfg.workers || []).length;
      totalSlots += Math.max(1, lv);
      if (lv < 3 && def.tiers && def.tiers[lv] && !sm.upgradeLock(def.id) && sm.canAfford(def.tiers[lv].cost)) {
        upgradesReady++;
      }
    }

    // 1. Build Tab Scaffold
    this.contentPaneEl.innerHTML = `
      <div class="ca-buildings-pane">
        <!-- Sub-Header with Title & Summary Chips -->
        <div class="ca-buildings-header">
          <div class="ca-buildings-title-box">
            <span class="ca-buildings-main-title">${G.t?.('settlement_command.buildings_title') || 'Siedlungsgebäude & Werkstätten'}</span>
            <span class="ca-buildings-sub-title">${G.t?.('settlement_command.buildings_subtitle') || 'Übersicht, Ausbau, Spezialisierungen und Handwerker aller Betriebe'}</span>
          </div>
          <div class="ca-buildings-stats-chips">
            <div class="ca-stat-chip">
              <span>${G.t?.('settlement_command.total_levels') || 'Gesamtausbau'}:</span>
              <strong>${totalLv} / ${maxLv}</strong>
            </div>
            <div class="ca-stat-chip${upgradesReady > 0 ? ' highlight' : ''}">
              <span>${G.t?.('settlement_command.upgrades_ready') || 'Ausbauten bereit'}:</span>
              <strong>${upgradesReady}</strong>
            </div>
            <div class="ca-stat-chip">
              <span>${G.t?.('settlement_command.assigned_workers') || 'Handwerker'}:</span>
              <strong>${totalAssigned} / ${totalSlots}</strong>
            </div>
          </div>
        </div>

        <!-- Controls: Category Filter Pills & Sort Select -->
        <div class="ca-buildings-controls">
          <div class="ca-filter-pills" id="ca-bld-filter-pills">
            <button class="ca-filter-pill${this.buildingsFilterCat === 'all' ? ' active' : ''}" data-cat="all">${G.t?.('settlement_command.cat_all') || 'Alle Kategorien'}</button>
            <button class="ca-filter-pill${this.buildingsFilterCat === 'craft' ? ' active' : ''}" data-cat="craft">${G.t?.('settlement_command.cat_craft') || 'Rohstoffe & Handwerk'}</button>
            <button class="ca-filter-pill${this.buildingsFilterCat === 'defense' ? ' active' : ''}" data-cat="defense">${G.t?.('settlement_command.cat_defense') || 'Verteidigung & Wehr'}</button>
            <button class="ca-filter-pill${this.buildingsFilterCat === 'nature' ? ' active' : ''}" data-cat="nature">${G.t?.('settlement_command.cat_nature') || 'Natur & Landwirtschaft'}</button>
            <button class="ca-filter-pill${this.buildingsFilterCat === 'community' ? ' active' : ''}" data-cat="community">${G.t?.('settlement_command.cat_community') || 'Kultur & Gemeinschaft'}</button>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="font-size: 11px; color: #baa48a;">${G.t?.('settlement_command.sort_by') || 'Sortierung'}:</span>
            <select class="ca-category-select" id="ca-bld-sort-select">
              <option value="default"${this.buildingsSort === 'default' ? ' selected' : ''}>${G.t?.('settlement_command.sort_category') || 'Nach Bauplatz'}</option>
              <option value="level"${this.buildingsSort === 'level' ? ' selected' : ''}>${G.t?.('settlement_command.sort_level') || 'Nach Stufe (absteigend)'}</option>
              <option value="name"${this.buildingsSort === 'name' ? ' selected' : ''}>${G.t?.('settlement_command.sort_name') || 'Nach Name'}</option>
            </select>
          </div>
        </div>

        <!-- Deck Container for Building Management Cards -->
        <div class="ca-buildings-deck" id="ca-buildings-deck-list"></div>
      </div>
    `;

    // 2. Render Cards List
    const renderDeck = () => {
      const deckEl = document.getElementById('ca-buildings-deck-list');
      if (!deckEl) return;
      deckEl.innerHTML = '';

      // Filter
      let list = BUILDING_DEFS.slice();
      if (this.buildingsFilterCat !== 'all') {
        list = list.filter((b) => {
          const match = OVERVIEW_BUILDINGS.find((o) => o.id === b.id);
          const groups = b.categoryGroups || match?.categoryGroups || (match?.categoryGroup ? [match.categoryGroup] : []);
          return groups.includes(this.buildingsFilterCat);
        });
      }

      // Sort
      if (this.buildingsSort === 'level') {
        list.sort((a, b) => sm.getBuildingLevel(b.id) - sm.getBuildingLevel(a.id));
      } else if (this.buildingsSort === 'name') {
        list.sort((a, b) => a.name.localeCompare(b.name, 'de-DE'));
      }

      for (const def of list) {
        const lv = sm.getBuildingLevel(def.id);
        const isBuilt = lv > 0;
        const isMax = lv >= 3;
        const curTier = isBuilt ? def.tiers[lv - 1] : null;
        const nextTier = !isMax ? def.tiers[lv] : null;
        const cfg = sm.getBuildingConfig(def.id) || { focus: 'standard', workers: [] };
        const workers = cfg.workers || [];

        // Vignette art
        const overviewMatch = OVERVIEW_BUILDINGS.find((o) => o.id === def.id);
        const vignetteSvg = overviewMatch ? overviewMatch.svg : BLD_LUMBER_MILL_SVG;

        // Level badge class & text
        const badgeClass = isMax ? 'max' : (isBuilt ? 'built' : 'unbuilt');
        const badgeText = isMax
          ? `St. 3/3 Meisterwerk`
          : (isBuilt ? `St. ${lv}/3` : (G.t?.('settlement_command.unbuilt_building') || 'Nicht errichtet'));

        // Production yields string
        let prodText = '—';
        if (curTier && curTier.prod) {
          const parts = [];
          if (curTier.prod.wood) parts.push(`+${curTier.prod.wood} Holz`);
          if (curTier.prod.stone) parts.push(`+${curTier.prod.stone} Stein`);
          if (curTier.prod.iron) parts.push(`+${curTier.prod.iron} Eisen`);
          if (curTier.prod.essence) parts.push(`+${curTier.prod.essence} Essenz`);
          if (curTier.prod.food) parts.push(`+${curTier.prod.food} Nahrung`);
          if (curTier.prod.gold) parts.push(`+${curTier.prod.gold} Gold`);
          prodText = parts.length > 0 ? parts.join(' · ') + ' / Zyklus' : '—';
        }

        // Active Focus Text
        const focusName = cfg.focus ? (cfg.focus.charAt(0).toUpperCase() + cfg.focus.slice(1)) : 'Standard';

        // Worker chips
        const workerChips = [];
        if (workers.length > 0) {
          for (const wId of workers) {
            const wInfo = TOWN_WORKERS ? TOWN_WORKERS[wId] : { name: wId };
            const prog = sm.getWorkerProgress ? sm.getWorkerProgress(wId, def.id) : { rank: 0 };
            const rDef = sm.getRankDef ? sm.getRankDef(prog.rank) : { name: 'Hilfskraft', bonusText: '+20% Ertrag' };
            const chip = el('div', {
              class: 'ca-deck-worker-chip',
              'data-crown-tip': `${wInfo ? wInfo.name : wId} — ${rDef.name} (${rDef.bonusText})`,
            },
              el('span', { text: '👤' }),
              el('span', { text: `${wInfo ? wInfo.name : wId} (${rDef.name})` })
            );
            workerChips.push(chip);
          }
        } else {
          workerChips.push(el('div', { class: 'ca-deck-worker-chip empty' },
            el('span', { text: G.t?.('settlement_command.unassigned_slot') || 'Freier Arbeitsplatz' })
          ));
        }

        // Upgrade Panel Content
        let upgradePanelContent = null;
        if (isMax) {
          upgradePanelContent = el('div', { class: 'ca-deck-master-seal' },
            el('div', { class: 'ca-deck-master-icon', html: ICON_MASTERWORK_STAR_SVG }),
            el('div', { class: 'ca-deck-master-meta' },
              el('span', { class: 'ca-deck-master-title', text: G.t?.('settlement_command.max_level_reached') || 'Meisterwerk vollendet' }),
              el('span', { class: 'ca-deck-master-sub', text: G.t?.('settlement_command.max_level_desc') || 'Höchste Ausbaustufe erreicht · Maximale Effizienz' })
            )
          );
        } else if (nextTier) {
          const costPills = [];
          const resNames = {
            gold: G.t?.('common.gold') || 'Gold',
            wood: G.t?.('common.wood') || 'Holz',
            stone: G.t?.('common.stone') || 'Stein',
            iron: G.t?.('common.iron') || 'Eisen',
            essence: G.t?.('common.essence_short') || 'Essenz',
            food: G.t?.('common.food') || 'Nahrung',
          };
          if (nextTier.cost) {
            for (const [k, costVal] of Object.entries(nextTier.cost)) {
              if (costVal > 0) {
                const cur = (sm.resources && sm.resources[k]) ? sm.resources[k] : 0;
                const missing = cur < costVal;
                costPills.push(el('span', {
                  class: `ca-deck-cost-pill${missing ? ' missing' : ''}`,
                  text: `${costVal} ${resNames[k] || k}`,
                }));
              }
            }
          }

          const lock = sm.upgradeLock(def.id);
          const canAfford = !lock && sm.canAfford(nextTier.cost);
          const btnText = lv === 0
            ? (G.t?.('settlement_command.build_action') || 'Gebäude errichten')
            : (G.t?.('settlement_command.upgrade_action', { lvl: lv + 1 }) || `Auf Stufe ${lv + 1} ausbauen`);

          const upgradeBtn = el('button', {
            class: 'ca-deck-upgrade-btn',
            disabled: !canAfford,
            'data-crown-tip': canAfford
              ? `Klicke zum Ausbau von "${def.name}" auf Stufe ${lv + 1}`
              : (G.t?.('settlement_command.missing_resources') || 'Fehlende Rohstoffe in der Siedlung'),
            onclick: () => {
              sm.buildOrUpgrade(def.id, false);
              this.refresh();
              this.renderBuildingsTab(sm);
            },
          }, lock || btnText);

          upgradePanelContent = el('div', { class: 'ca-deck-cost-row' },
            el('div', { class: 'ca-deck-pills' }, ...costPills),
            upgradeBtn
          );
        }

        // Assemble Full Card
        const card = el('div', { class: 'ca-deck-card' },
          // Header
          el('div', { class: 'ca-deck-head' },
            el('div', { class: 'ca-deck-head-left' },
              el('div', { class: 'ca-deck-vignette', html: vignetteSvg }),
              el('div', { class: 'ca-deck-info' },
                el('div', { class: 'ca-deck-title-row' },
                  el('span', { class: 'ca-deck-title', text: def.name }),
                  el('span', { class: `ca-deck-lv-badge ${badgeClass}`, text: badgeText })
                ),
                el('span', { class: 'ca-deck-cat', text: `${def.category} • ${curTier ? curTier.name : (G.t?.('settlement_command.unbuilt_building') || 'Nicht errichtet')}` })
              )
            ),
            el('div', { class: 'ca-deck-actions' },
              el('button', {
                class: 'ca-deck-btn',
                'data-crown-tip': `${G.t?.('settlement_command.focus_in_3d') || 'Im Dorf zeigen'}: ${def.name}`,
                onclick: () => {
                  walkHeroToBuilding(def.id, false);
                },
              },
                el('div', { class: 'ca-deck-btn-icon', html: ICON_VIEW_3D_SVG }),
                el('span', { text: G.t?.('settlement_command.focus_in_3d') || 'Im Dorf zeigen' })
              ),
              el('button', {
                class: 'ca-deck-btn primary',
                'data-crown-tip': `${G.t?.('settlement_command.open_workshop') || 'Werkstatt öffnen'}: ${def.name}`,
                onclick: () => {
                  walkHeroToBuilding(def.id, true);
                },
              },
                el('div', { class: 'ca-deck-btn-icon', html: ICON_WORKSHOP_SVG }),
                el('span', { text: G.t?.('settlement_command.open_workshop') || 'Werkstatt öffnen' })
              )
            )
          ),
          // Body (3 columns)
          el('div', { class: 'ca-deck-body' },
            // Panel 1: Production & Focus
            el('div', { class: 'ca-deck-panel' },
              el('div', { class: 'ca-deck-panel-title' },
                el('div', { class: 'ca-deck-panel-icon', html: KPI_COG_SVG }),
                el('span', { text: `${G.t?.('settlement_command.building_production') || 'Ertrag'} & ${G.t?.('settlement_command.building_focus') || 'Fokus'}` })
              ),
              el('div', { class: 'ca-deck-prod-text', text: prodText }),
              el('div', { class: 'ca-deck-focus-tag', text: `${G.t?.('settlement_command.building_focus') || 'Fokus'}: ${focusName}` })
            ),
            // Panel 2: Artisans
            el('div', { class: 'ca-deck-panel' },
              el('div', { class: 'ca-deck-panel-title' },
                el('div', { class: 'ca-deck-panel-icon', html: KPI_PEOPLE_SVG }),
                el('span', { text: G.t?.('settlement_command.workers_assigned') || 'Handwerker' })
              ),
              el('div', { class: 'ca-deck-workers-row' }, ...workerChips)
            ),
            // Panel 3: Upgrade / Masterpiece
            el('div', { class: 'ca-deck-panel' },
              el('div', { class: 'ca-deck-panel-title' },
                el('div', { class: 'ca-deck-panel-icon', html: ICON_UPGRADE_HAMMER_SVG }),
                el('span', { text: isMax ? (G.t?.('settlement_command.masterworks') || 'Meisterwerke') : (nextTier ? nextTier.name : 'Ausbau') })
              ),
              upgradePanelContent
            )
          )
        );

        deckEl.appendChild(card);
      }
    };

    // Filter Pills Click Handler
    const pillsWrap = document.getElementById('ca-bld-filter-pills');
    if (pillsWrap) {
      pillsWrap.onclick = (e) => {
        const btn = e.target.closest('[data-cat]');
        if (btn) {
          pillsWrap.querySelectorAll('.ca-filter-pill').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.buildingsFilterCat = btn.getAttribute('data-cat') || 'all';
          renderDeck();
        }
      };
    }

    // Sort Dropdown Change Handler
    const sortSelect = document.getElementById('ca-bld-sort-select');
    if (sortSelect) {
      sortSelect.onchange = (e) => {
        this.buildingsSort = e.target.value;
        renderDeck();
      };
    }

    renderDeck();
  }

  renderPopulationTab(sm) {
    this.populationFilter = this.populationFilter || 'all';
    this.populationSort = this.populationSort || 'rank';

    // Demographic Statistics
    const assignedCount = sm.getAssignedWorkersCount ? sm.getAssignedWorkersCount() : 0;
    const totalCitizens = Object.keys(TOWN_WORKERS).filter(id => sm.workerAvailable(id)).length + (sm.population || 0);
    const weeklyGrowth = 4;
    const moraleObj = sm.calculateMorale ? sm.calculateMorale() : { overall: 94 };

    // Calculate Master & Journeyman counts
    let masterCount = 0;
    let journeymanCount = 0;
    const workerIds = Object.keys(TOWN_WORKERS).filter(id => sm.workerAvailable(id));
    for (const wId of workerIds) {
      const assignedBId = sm.getAssignedBuildingForWorker(wId);
      const prog = sm.getWorkerProgress(wId, assignedBId);
      if (prog.rank >= 3) masterCount++;
      else if (prog.rank === 2) journeymanCount++;
    }

    const housingBeds = `${totalCitizens} / ${totalCitizens + 12}`;

    // Clear and create shell
    this.contentPaneEl.innerHTML = '';
    const pane = el('div', { class: 'ca-pop-pane' });

    // Sub-header
    const header = el('div', { class: 'ca-pop-header' },
      el('div', { class: 'ca-pop-title-group' },
        el('div', { class: 'ca-pop-title', text: G.t?.('settlement_command.pop_title') || 'Bevölkerung & Bürger von Hallstein' }),
        el('div', { class: 'ca-pop-sub', text: G.t?.('settlement_command.pop_subtitle') || 'Zuweisungen, Spezialisierungen, Ränge und Bedürfnisse der Einwohner' })
      ),
      el('div', { class: 'ca-pop-kpi-chips' },
        el('div', {
          class: 'ca-pop-kpi-chip',
          'data-crown-tip': `${G.t?.('settlement_command.pop_kpi_total') || 'Einwohner gesamt'}: ${totalCitizens} (+${weeklyGrowth})`,
        },
          el('div', { class: 'ca-pop-kpi-icon', html: KPI_PEOPLE_SVG }),
          el('span', { class: 'ca-pop-kpi-val', text: `${totalCitizens}` }),
          el('span', { class: 'ca-pop-kpi-val green', text: `(+${weeklyGrowth})` })
        ),
        el('div', {
          class: 'ca-pop-kpi-chip',
          'data-crown-tip': `${G.t?.('settlement_command.pop_kpi_masters') || 'Meister & Gesellen'}: ${masterCount} Meister, ${journeymanCount} Gesellen`,
        },
          el('div', { class: 'ca-pop-kpi-icon', html: ICON_MASTERWORK_STAR_SVG }),
          el('span', { class: 'ca-pop-kpi-val gold', text: `${masterCount} Meister` }),
          el('span', { style: 'color: #9e815e;', text: '·' }),
          el('span', { class: 'ca-pop-kpi-val', text: `${journeymanCount} Gesellen` })
        ),
        el('div', {
          class: 'ca-pop-kpi-chip',
          'data-crown-tip': `${G.t?.('settlement_command.pop_kpi_housing') || 'Wohnraum & Betten'}: ${housingBeds}`,
        },
          el('div', { class: 'ca-pop-kpi-icon', html: KPI_HOUSE_SVG }),
          el('span', { class: 'ca-pop-kpi-val', text: housingBeds })
        ),
        el('div', {
          class: 'ca-pop-kpi-chip',
          'data-crown-tip': `${G.t?.('settlement_command.pop_kpi_morale') || 'Durchschnittliche Zufriedenheit'}: ${moraleObj.overall}%`,
        },
          el('div', { class: 'ca-pop-kpi-icon', html: MORALE_SUN_SVG }),
          el('span', { class: 'ca-pop-kpi-val gold', text: `${moraleObj.overall} %` })
        )
      )
    );
    pane.appendChild(header);

    // Toolbar (Filters & Sort)
    const toolbar = el('div', { class: 'ca-pop-toolbar' });
    const filtersWrap = el('div', { class: 'ca-pop-filters', id: 'ca-pop-filter-pills' });

    const createFilterBtn = (filterKey, labelKey, fallbackLabel) => {
      const btn = el('button', {
        class: `ca-pop-filter-btn${this.populationFilter === filterKey ? ' active' : ''}`,
        text: G.t?.(labelKey) || fallbackLabel,
        onclick: () => {
          filtersWrap.querySelectorAll('.ca-pop-filter-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.populationFilter = filterKey;
          renderRoster();
        }
      });
      return btn;
    };

    filtersWrap.appendChild(createFilterBtn('all', 'settlement_command.pop_filter_all', 'Alle Bürger'));
    filtersWrap.appendChild(createFilterBtn('assigned', 'settlement_command.pop_filter_assigned', 'Zugewiesen'));
    filtersWrap.appendChild(createFilterBtn('unassigned', 'settlement_command.pop_filter_unassigned', 'Verfügbar'));
    filtersWrap.appendChild(createFilterBtn('masters', 'settlement_command.pop_filter_masters', 'Meister'));
    filtersWrap.appendChild(createFilterBtn('craft', 'settlement_command.pop_filter_craft', 'Handwerk'));
    filtersWrap.appendChild(createFilterBtn('guards', 'settlement_command.pop_filter_guards', 'Wachdienst'));
    filtersWrap.appendChild(createFilterBtn('nature', 'settlement_command.pop_filter_nature', 'Natur & Versorgung'));

    const sortSelect = el('select', {
      class: 'ca-pop-sort-select',
      id: 'ca-pop-sort-select',
      onchange: (e) => {
        this.populationSort = e.target.value;
        renderRoster();
      }
    },
      el('option', { value: 'rank', selected: this.populationSort === 'rank', text: G.t?.('settlement_command.pop_sort_rank') || 'Nach Rang' }),
      el('option', { value: 'name', selected: this.populationSort === 'name', text: G.t?.('settlement_command.pop_sort_name') || 'Nach Name' }),
      el('option', { value: 'workplace', selected: this.populationSort === 'workplace', text: G.t?.('settlement_command.pop_sort_workplace') || 'Nach Arbeitsplatz' }),
      el('option', { value: 'morale', selected: this.populationSort === 'morale', text: G.t?.('settlement_command.pop_sort_morale') || 'Nach Stimmung' })
    );

    toolbar.appendChild(filtersWrap);
    toolbar.appendChild(
      el('div', { class: 'ca-pop-sort-wrap' },
        el('span', { class: 'ca-pop-label', text: G.t?.('settlement_command.sort_by') || 'Sortierung' }),
        sortSelect
      )
    );
    pane.appendChild(toolbar);

    // Roster Container
    const rosterEl = el('div', { class: 'ca-pop-roster' });
    pane.appendChild(rosterEl);
    this.contentPaneEl.appendChild(pane);

    const renderRoster = () => {
      rosterEl.innerHTML = '';

      let list = Object.entries(TOWN_WORKERS).filter(([id]) => sm.workerAvailable(id)).map(([wId, wInfo]) => {
        const assignedBId = sm.getAssignedBuildingForWorker(wId);
        const prog = sm.getWorkerProgress(wId, assignedBId);
        const rankDef = sm.getRankDef(prog.rank);
        const assignedDef = BUILDING_DEFS.find((d) => d.id === assignedBId);
        const prefDef = BUILDING_DEFS.find((d) => d.id === wInfo.prefBuilding);
        const npc = G.npcs?.get?.(wId);
        const energy = Math.round(npc?.ai?.energy ?? 92);
        const warmth = Math.round(npc?.ai?.warmth ?? 95);
        const social = Math.round(npc?.ai?.social ?? 88);
        const avgNeed = Math.round((energy + warmth + social) / 3);

        return {
          id: wId,
          info: wInfo,
          assignedBId,
          assignedDef,
          prefDef,
          prog,
          rankDef,
          npc,
          energy,
          warmth,
          social,
          avgNeed,
        };
      });

      // Filter
      const curFilter = this.populationFilter || 'all';
      if (curFilter === 'assigned') {
        list = list.filter((w) => Boolean(w.assignedBId));
      } else if (curFilter === 'unassigned') {
        list = list.filter((w) => !w.assignedBId);
      } else if (curFilter === 'masters') {
        list = list.filter((w) => w.prog.rank >= 3);
      } else if (curFilter === 'craft') {
        const craftBIds = ['lumber_mill', 'mason_guild', 'arcane_forge'];
        list = list.filter((w) => craftBIds.includes(w.assignedBId || w.info.prefBuilding));
      } else if (curFilter === 'guards') {
        list = list.filter((w) => (w.assignedBId || w.info.prefBuilding) === 'watch_bastion' || w.info.isGuard);
      } else if (curFilter === 'nature') {
        const natureBIds = ['druid_sanctuary', 'royal_stables', 'ember_farm', 'ember_plantation', 'grand_tavern', 'ember_monument'];
        list = list.filter((w) => natureBIds.includes(w.assignedBId || w.info.prefBuilding));
      }

      // Sort
      const curSort = this.populationSort || 'rank';
      if (curSort === 'rank') {
        list.sort((a, b) => b.prog.rank - a.prog.rank || a.info.name.localeCompare(b.info.name));
      } else if (curSort === 'name') {
        list.sort((a, b) => a.info.name.localeCompare(b.info.name));
      } else if (curSort === 'workplace') {
        list.sort((a, b) => {
          const aName = a.assignedDef?.name || 'zz';
          const bName = b.assignedDef?.name || 'zz';
          return aName.localeCompare(bName);
        });
      } else if (curSort === 'morale') {
        list.sort((a, b) => b.avgNeed - a.avgNeed);
      }

      for (const w of list) {
        const isMaxRank = w.prog.rank >= 3;
        const curRankDef = w.rankDef;
        const nextXp = curRankDef.nextXp || 55000;
        const minXp = curRankDef.minXp || 0;
        const xpProgress = isMaxRank ? 100 : Math.min(100, Math.max(0, Math.round(((w.prog.xp - minXp) / Math.max(1, nextXp - minXp)) * 100)));

        const isPrefWorkplace = w.assignedBId && w.assignedBId === w.info.prefBuilding;
        const promotionCheck = sm.canPromoteWorker ? sm.canPromoteWorker(w.id, w.assignedBId || w.info.prefBuilding) : { can: false };

        const card = el('div', { class: 'ca-pop-card' },
          // Card Top (Portrait, Name, Title, Rank Badge)
          el('div', { class: 'ca-pop-card-top' },
            el('div', { class: 'ca-pop-portrait-frame' },
              w.info.portrait
                ? el('img', { src: w.info.portrait, alt: w.info.name })
                : el('div', { class: 'ca-pop-portrait-placeholder', html: KPI_PEOPLE_SVG })
            ),
            el('div', { class: 'ca-pop-meta' },
              el('div', { class: 'ca-pop-name-row' },
                el('span', { class: 'ca-pop-name', text: w.info.name }),
                el('span', { class: `ca-pop-rank-badge rank-${w.prog.rank}`, text: curRankDef.name })
              ),
              el('span', { class: 'ca-pop-job', text: w.info.job || curRankDef.title || 'Handwerker' })
            )
          ),

          // Card Body (Workplace assignment select, Specialist bonus, Rank/XP, Needs)
          el('div', { class: 'ca-pop-body' },
            // Workplace assignment select
            el('div', { class: 'ca-pop-workplace-row' },
              el('span', { class: 'ca-pop-label', text: G.t?.('settlement_command.pop_workplace') || 'Arbeitsplatz' }),
              el('div', { class: 'ca-pop-select-wrap' },
                (() => {
                  const selectEl = el('select', { class: 'ca-pop-select' });
                  // Unassigned option
                  const optNone = el('option', {
                    value: '',
                    selected: !w.assignedBId,
                    text: `[${G.t?.('settlement_command.pop_unassigned') || 'Nicht eingeteilt'}]`
                  });
                  selectEl.appendChild(optNone);

                  for (const bDef of BUILDING_DEFS) {
                    const bLv = sm.getBuildingLevel(bDef.id);
                    if (bLv > 0 || bDef.id === w.assignedBId) {
                      const bCfg = sm.getBuildingConfig(bDef.id);
                      const curCount = bCfg?.workers?.length || 0;
                      const isFull = curCount >= 3 && bDef.id !== w.assignedBId;
                      const opt = el('option', {
                        value: bDef.id,
                        selected: w.assignedBId === bDef.id,
                        disabled: isFull,
                        text: isFull ? `${bDef.name} (${curCount}/3 - voll)` : `${bDef.name} (${curCount}/3)`
                      });
                      selectEl.appendChild(opt);
                    }
                  }

                  selectEl.onchange = (e) => {
                    const targetBId = e.target.value;
                    if (!targetBId) {
                      if (w.assignedBId) {
                        sm.unassignWorker(w.assignedBId, w.id);
                        G.ui?.toast?.(G.t?.('settlement_command.pop_toast_unassigned', { name: w.info.name }) || `${w.info.name} wurde freigestellt.`, 2.5);
                      }
                    } else {
                      sm.assignWorker(targetBId, w.id);
                    }
                    this.renderPopulationTab(sm);
                    this.renderKPIs(sm);
                  };

                  return selectEl;
                })()
              )
            ),

            // Bonus Tag if assigned to preferred building
            isPrefWorkplace
              ? el('div', {
                class: 'ca-pop-special-bonus golden',
                text: `★ ${G.t?.('settlement_command.pop_specialist') || 'Spezialist'}: ${w.info.bonus || curRankDef.bonusText}`
              })
              : (w.assignedBId
                ? el('div', { class: 'ca-pop-special-bonus', text: curRankDef.bonusText })
                : null
              ),

            // Rank & XP Bar
            el('div', { class: 'ca-pop-progress-row' },
              el('div', { class: 'ca-pop-progress-meta' },
                el('span', { text: `${G.t?.('settlement_command.pop_rank') || 'Rang'}: ${curRankDef.name}` }),
                el('span', {
                  text: isMaxRank
                    ? (G.t?.('settlement_command.pop_max_rank') || 'Maximaler Rang (Meister)')
                    : `XP: ${w.prog.xp.toLocaleString()} / ${nextXp.toLocaleString()} (${xpProgress}%)`
                })
              ),
              el('div', { class: 'ca-pop-bar-bg' },
                el('div', {
                  class: `ca-pop-bar-fill${isMaxRank ? ' max' : ''}`,
                  style: `width: ${xpProgress}%;`
                })
              )
            ),

            // Special Trait (if master trait exists)
            w.info.masterTrait
              ? el('div', {
                style: 'font-size: 10.5px; color: #ffd87a; background: rgba(212, 163, 89, 0.08); border: 1px solid rgba(212, 163, 89, 0.25); border-radius: 3px; padding: 3px 6px; line-height: 1.3;',
                'data-crown-tip': w.info.masterTrait.desc,
              },
                el('strong', { text: `${w.info.masterTrait.name}: ` }),
                el('span', { style: 'color: #c4a77d;', text: w.info.masterTrait.desc })
              )
              : null,

            // Needs & Morale Indicators (ENG, WRM, SOC)
            el('div', { class: 'ca-pop-needs-row' },
              el('div', {
                class: 'ca-pop-need-pill',
                'data-crown-tip': `${G.t?.('settlement_command.pop_need_energy') || 'Energie'}: ${w.energy}%`,
              },
                el('div', { class: `ca-pop-need-dot ${w.energy > 65 ? 'green' : (w.energy > 40 ? 'yellow' : 'red')}` }),
                el('span', { text: `ENG ${w.energy}%` })
              ),
              el('div', {
                class: 'ca-pop-need-pill',
                'data-crown-tip': `${G.t?.('settlement_command.pop_need_warmth') || 'Wärme'}: ${w.warmth}%`,
              },
                el('div', { class: `ca-pop-need-dot ${w.warmth > 65 ? 'green' : (w.warmth > 40 ? 'yellow' : 'red')}` }),
                el('span', { text: `WRM ${w.warmth}%` })
              ),
              el('div', {
                class: 'ca-pop-need-pill',
                'data-crown-tip': `${G.t?.('settlement_command.pop_need_social') || 'Gemeinschaft'}: ${w.social}%`,
              },
                el('div', { class: `ca-pop-need-dot ${w.social > 65 ? 'green' : (w.social > 40 ? 'yellow' : 'red')}` }),
                el('span', { text: `SOC ${w.social}%` })
              )
            )
          ),

          // Card Footer (Action buttons: Promote, View 3D, Open Workshop)
          el('div', { class: 'ca-pop-actions' },
            promotionCheck.can
              ? el('button', {
                class: 'ca-pop-btn promote',
                'data-crown-tip': G.t?.('settlement_command.pop_promote_tooltip') || 'Beförderung auf nächsten Rang durchführen',
                onclick: () => {
                  sm.promoteWorker(w.id, w.assignedBId || w.info.prefBuilding);
                  this.renderPopulationTab(sm);
                  this.renderKPIs(sm);
                }
              },
                el('div', { class: 'ca-pop-btn-icon', html: ICON_UPGRADE_HAMMER_SVG }),
                el('span', { text: G.t?.('settlement_command.pop_promote') || 'Befördern' })
              )
              : null,
            el('button', {
              class: 'ca-pop-btn',
              'data-crown-tip': `${G.t?.('settlement_command.pop_view_in_town') || 'Im Dorf ansehen'}: ${w.info.name}`,
              onclick: () => {
                walkHeroToVillager(w.id);
              }
            },
              el('div', { class: 'ca-pop-btn-icon', html: ICON_VIEW_3D_SVG }),
              el('span', { text: G.t?.('settlement_command.pop_view_in_town') || 'Im Dorf ansehen' })
            ),
            w.assignedBId
              ? el('button', {
                class: 'ca-pop-btn',
                'data-crown-tip': `${G.t?.('settlement_command.pop_open_workshop') || 'Werkstatt aufrufen'}: ${w.assignedDef?.name || ''}`,
                onclick: () => {
                  walkHeroToBuilding(w.assignedBId, true);
                }
              },
                el('div', { class: 'ca-pop-btn-icon', html: ICON_WORKSHOP_SVG }),
                el('span', { text: G.t?.('settlement_command.pop_open_workshop') || 'Werkstatt aufrufen' })
              )
              : null
          )
        );

        rosterEl.appendChild(card);
      }
    };

    renderRoster();
  }

  renderProductionTab(sm) {
    this.activeProdSubTab = this.activeProdSubTab || 'overview';

    const pane = el('div', { class: 'ca-prod-pane' });
    this.contentPaneEl.innerHTML = '';
    this.contentPaneEl.appendChild(pane);

    // Sub-Nav Bar (Horizontale Untertabs: Übersicht & Werkstätten)
    const subnavEl = el('div', { class: 'ca-prod-subnav' },
      el('div', { class: 'ca-prod-subnav-left' },
        el('div', { class: 'ca-prod-title-icon', html: KPI_COG_SVG }),
        el('div', { class: 'ca-prod-head-titles' },
          el('h2', { class: 'ca-prod-title', text: G.t?.('settlement_command.tab_production') || 'PRODUKTION' }),
          el('p', { class: 'ca-prod-subtitle', text: G.t?.('settlement_command.prod_subtitle') || 'Ressourcenherstellung und Produktionssteuerung der Siedlung.' })
        )
      ),
      el('div', { class: 'ca-prod-tab-btns' },
        el('button', {
          class: `ca-prod-tab-btn ${this.activeProdSubTab === 'overview' ? 'active' : ''}`,
          onclick: () => {
            this.activeProdSubTab = 'overview';
            this.renderProductionTab(sm);
          }
        },
          el('div', { class: 'ca-prod-tab-btn-icon', html: TAB_OVERVIEW_SVG }),
          el('span', { text: G.t?.('settlement_command.prod_tab_overview') || 'Übersicht' })
        ),
        el('button', {
          class: `ca-prod-tab-btn ${this.activeProdSubTab === 'workshops' ? 'active' : ''}`,
          onclick: () => {
            this.activeProdSubTab = 'workshops';
            this.renderProductionTab(sm);
          }
        },
          el('div', { class: 'ca-prod-tab-btn-icon', html: ICON_WORKSHOP_SVG }),
          el('span', { text: G.t?.('settlement_command.prod_tab_workshops') || 'Werkstätten' })
        )
      )
    );
    pane.appendChild(subnavEl);

    if (this.activeProdSubTab === 'overview') {
      this.renderProductionOverviewSubTab(sm, pane);
    } else {
      this.renderProductionWorkshopsSubTab(sm, pane);
    }
  }

  renderProductionOverviewSubTab(sm, pane) {
    const netObj = sm.getNetProduction ? sm.getNetProduction() : {
      grossPerMin: { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 },
      upkeepPerMin: { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 },
      netPerMin: { wood: 0, stone: 0, iron: 0, essence: 0, food: 0, gold: 0 },
    };
    const curRationId = sm.getRationTierId ? sm.getRationTierId() : 'standard';

    let totalNetRate = 0;
    for (const res of ['wood', 'stone', 'iron', 'essence', 'food', 'gold']) {
      totalNetRate += (netObj.netPerMin[res] || 0);
    }
    const netSign = totalNetRate >= 0 ? '+' : '';

    const builtBuildings = BUILDING_DEFS.filter(d => sm.getBuildingLevel(d.id) > 0);
    const activeCount = builtBuildings.filter(d => !sm.getBuildingConfig(d.id).paused).length;
    const totalBuiltCount = builtBuildings.length;

    const moraleState = sm.getMoraleState ? sm.getMoraleState() : { overall: 94 };
    const stabilityPct = Math.round(moraleState.overall ?? 94);
    const townTier = sm.getTownTier ? sm.getTownTier().tier : 3;
    const storageCap = SETTLEMENT_BALANCE?.economy?.storageCapacity?.[townTier] || 50000;

    const resMeta = [
      { id: 'wood', name: G.t?.('settlement.wood') || 'Holz', icon: RES_WOOD_SVG },
      { id: 'stone', name: G.t?.('settlement.stone') || 'Stein', icon: RES_STONE_SVG },
      { id: 'iron', name: G.t?.('settlement.iron') || 'Eisen', icon: RES_IRON_SVG },
      { id: 'essence', name: G.t?.('settlement.essence') || 'Essenz', icon: RES_ESSENCE_SVG },
      { id: 'food', name: G.t?.('settlement.food') || 'Nahrung', icon: RES_FOOD_SVG },
      { id: 'gold', name: G.t?.('settlement.gold') || 'Gold', icon: RES_GOLD_SVG },
    ];

    // 1. Top KPI Row (4 Cards)
    const kpiGrid = el('div', { class: 'ca-prod-kpi-grid' },
      el('div', { class: 'ca-prod-kpi-card' },
        el('div', { class: 'ca-prod-kpi-card-icon', html: KPI_COG_SVG }),
        el('div', { class: 'ca-prod-kpi-card-meta' },
          el('span', { class: 'ca-prod-kpi-card-val highlight', text: `${netSign}${totalNetRate.toLocaleString('de-DE')} / min` }),
          el('span', { class: 'ca-prod-kpi-card-lbl', text: G.t?.('settlement_command.prod_kpi_net_prod') || 'Netto-Produktion' })
        )
      ),
      el('div', { class: 'ca-prod-kpi-card' },
        el('div', { class: 'ca-prod-kpi-card-icon', html: KPI_HOUSE_SVG }),
        el('div', { class: 'ca-prod-kpi-card-meta' },
          el('span', { class: 'ca-prod-kpi-card-val', text: `${activeCount} / ${totalBuiltCount}` }),
          el('span', { class: 'ca-prod-kpi-card-lbl', text: G.t?.('settlement_command.prod_kpi_active_bld') || 'Aktive Werkstätten' })
        )
      ),
      el('div', { class: 'ca-prod-kpi-card' },
        el('div', { class: 'ca-prod-kpi-card-icon', html: RES_GOLD_SVG }),
        el('div', { class: 'ca-prod-kpi-card-meta' },
          el('span', { class: 'ca-prod-kpi-card-val golden', text: `+${(netObj.grossPerMin.gold || 0).toLocaleString('de-DE')} / min` }),
          el('span', { class: 'ca-prod-kpi-card-lbl', text: G.t?.('settlement_command.kpi_income') || 'Einnahmen' })
        )
      ),
      el('div', { class: 'ca-prod-kpi-card', style: 'position: relative;' },
        el('div', { class: 'ca-prod-kpi-card-icon', html: KPI_SHIELD_SVG }),
        el('div', { class: 'ca-prod-kpi-card-meta' },
          el('span', { class: 'ca-prod-kpi-card-val', text: `${stabilityPct} %` }),
          el('span', { class: 'ca-prod-kpi-card-lbl', text: G.t?.('settlement_command.prod_stability') || 'Produktionsstabilität' })
        ),
        (() => {
          const stabTip = G.t?.('settlement_command.prod_stability_tip') || 'Gibt die Zuverlässigkeit der Siedlungsproduktion an. Sinkt bei Rohstoffknappheit oder geringer Moral.';
          const icon = el('span', {
            class: 'ca-prod-info-icon',
            style: 'position: absolute; top: 8px; right: 8px;',
            'data-crown-tip': stabTip,
            onclick: (e) => {
              e.stopPropagation();
              G.ui?.toast?.(stabTip, 3.5);
            },
            text: 'i'
          });
          bindCrownTooltip(icon, stabTip);
          return icon;
        })()
      )
    );
    pane.appendChild(kpiGrid);

    // 2. Middle Row (Versorgung & Rationen + Ressourcenfluss)
    const midRow = el('div', { class: 'ca-prod-mid-row' });

    // 2A. Left Box: Versorgung & Rationen
    const rationBox = el('div', { class: 'ca-prod-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: RATION_BOWL_STANDARD_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.prod_rations_title') || 'Versorgung & Rationen' })
        ),
        (() => {
          const ratTip = G.t?.('settlement_command.prod_rations_tip') || 'Bestimmt die tägliche Proviantverteilung der Siedlung und beeinflusst Arbeiter-Moral und Erträge.';
          const icon = el('span', {
            class: 'ca-prod-info-icon',
            'data-crown-tip': ratTip,
            onclick: (e) => {
              e.stopPropagation();
              G.ui?.toast?.(ratTip, 3.5);
            },
            text: 'i'
          });
          bindCrownTooltip(icon, ratTip);
          return icon;
        })()
      )
    );

    const rationCardsWrap = el('div', { class: 'ca-prod-ration-cards-wrap' });
    const rationModels = [
      {
        id: 'meager',
        name: G.t?.('settlement_economy.ration_meager') || 'Karge Rationen',
        icon: RATION_BOWL_MEAGER_SVG,
        lines: ['-40 % Nahrung', '-5 % Ertrag', '-6 Moral']
      },
      {
        id: 'standard',
        name: G.t?.('settlement_economy.ration_standard') || 'Standard-Versorgung',
        icon: RATION_BOWL_STANDARD_SVG,
        lines: ['Normaler Verbrauch', 'Keine Modifikatoren']
      },
      {
        id: 'feast',
        name: G.t?.('settlement_economy.ration_feast') || 'Reichhaltige Festtafel',
        icon: RATION_FEAST_SVG,
        lines: ['+50 % Nahrung', '+15 % Ertrag', '+8 Moral']
      }
    ];

    for (const r of rationModels) {
      const isCur = (curRationId === r.id);
      const rCard = el('div', {
        class: `ca-prod-ration-tile ${isCur ? 'active' : ''}`,
        onclick: () => {
          sm.setRationTier(r.id);
          this.renderProductionTab(sm);
          this.renderKPIs(sm);
        }
      },
        el('div', { class: 'ca-prod-rtile-icon', html: r.icon }),
        isCur ? el('div', { class: 'ca-prod-rtile-active-badge', text: 'Aktiv' }) : null,
        el('div', { class: 'ca-prod-rtile-name', text: r.name }),
        el('div', { class: 'ca-prod-rtile-lines' },
          ...r.lines.map(l => el('div', { class: 'ca-prod-rtile-line', text: l }))
        )
      );
      rationCardsWrap.appendChild(rCard);
    }
    rationBox.appendChild(rationCardsWrap);
    midRow.appendChild(rationBox);

    // 2B. Right Box: Ressourcenfluss
    const flowBox = el('div', { class: 'ca-prod-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: RES_WOOD_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.prod_res_flow') || 'Ressourcenfluss' })
        ),
        el('div', { style: 'display: flex; align-items: center; gap: 6px;' },
          el('span', { class: 'ca-prod-box-badge', text: G.t?.('settlement_command.prod_per_min') || 'Pro Minute' }),
          (() => {
            const flowTip = G.t?.('settlement_command.prod_res_flow_tip') || 'Zeigt den Rohstoffertrag, Verbrauch, die Nettobilanz und die Lagerbestände in Echtzeit.';
            const icon = el('span', {
              class: 'ca-prod-info-icon',
              'data-crown-tip': flowTip,
              onclick: (e) => {
                e.stopPropagation();
                G.ui?.toast?.(flowTip, 3.5);
              },
              text: 'i'
            });
            bindCrownTooltip(icon, flowTip);
            return icon;
          })()
        )
      )
    );

    const tableEl = el('div', { class: 'ca-prod-table' },
      el('div', { class: 'ca-prod-table-head' },
        el('span', { text: G.t?.('settlement_command.prod_col_res') || 'Ressource' }),
        el('span', { class: 'right', text: G.t?.('settlement_command.prod_col_gross') || 'Ertrag' }),
        el('span', { class: 'right', text: G.t?.('settlement_command.prod_col_upkeep') || 'Verbrauch' }),
        el('span', { class: 'right', text: G.t?.('settlement_command.prod_col_net') || 'Netto' }),
        el('span', { text: 'Füllstand' }),
        el('span', { class: 'right', text: G.t?.('settlement_command.prod_col_stock') || 'Lager' })
      )
    );

    for (const res of resMeta) {
      const grossVal = netObj.grossPerMin[res.id] || 0;
      const upkeepVal = netObj.upkeepPerMin[res.id] || 0;
      const netVal = netObj.netPerMin[res.id] || 0;
      const stock = Math.floor(sm.resources?.[res.id] || 0);
      const fillPct = Math.min(100, Math.max(0, Math.round((stock / storageCap) * 100)));

      const netClass = netVal > 0 ? 'pos' : (netVal < 0 ? 'neg' : 'zero');
      const netText = netVal > 0 ? `+${netVal.toLocaleString('de-DE')}` : (netVal < 0 ? netVal.toLocaleString('de-DE') : '±0');
      const upkeepText = upkeepVal > 0 ? `-${upkeepVal.toLocaleString('de-DE')}` : '±0';

      const row = el('div', { class: 'ca-prod-table-row' },
        el('div', { class: 'ca-prod-table-res' },
          el('div', { class: 'ca-prod-table-icon', html: res.icon }),
          el('span', { text: res.name })
        ),
        el('span', { class: 'ca-prod-table-val pos right', text: `+${grossVal.toLocaleString('de-DE')}` }),
        el('span', { class: `ca-prod-table-val ${upkeepVal > 0 ? 'neg' : 'zero'} right`, text: upkeepText }),
        el('span', { class: `ca-prod-table-val ${netClass} right`, text: netText }),
        el('div', { class: 'ca-prod-mini-bar-wrap', 'data-crown-tip': `${stock.toLocaleString('de-DE')} / ${storageCap.toLocaleString('de-DE')} (${fillPct}%)` },
          el('div', { class: 'ca-prod-mini-bar-fill', style: `width: ${fillPct}%;` })
        ),
        el('span', { class: 'ca-prod-table-stock', text: stock.toLocaleString('de-DE') })
      );
      tableEl.appendChild(row);
    }
    flowBox.appendChild(tableEl);
    midRow.appendChild(flowBox);
    pane.appendChild(midRow);

    // 3. Bottom Row (Produktion nach Kategorien + Aktive Werkstätten)
    const botRow = el('div', { class: 'ca-prod-bot-row' });

    // 3A. Left Box: Produktion nach Kategorien
    const catBox = el('div', { class: 'ca-prod-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: KPI_PEOPLE_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.prod_by_category') || 'Produktion nach Kategorien' })
        )
      )
    );

    const catList = el('div', { class: 'ca-prod-cat-list' });
    const catCategories = [
      {
        id: 'raw',
        name: G.t?.('settlement_command.prod_cat_raw') || 'Rohstoffe',
        icon: RES_WOOD_SVG,
        rate: (netObj.grossPerMin.wood || 0) + (netObj.grossPerMin.stone || 0),
        pct: 100
      },
      {
        id: 'processing',
        name: G.t?.('settlement_command.prod_cat_processing') || 'Verarbeitung',
        icon: RES_IRON_SVG,
        rate: (netObj.grossPerMin.iron || 0),
        pct: 100
      },
      {
        id: 'supply',
        name: G.t?.('settlement_command.prod_cat_supply') || 'Versorgung',
        icon: RES_FOOD_SVG,
        rate: (netObj.grossPerMin.food || 0),
        pct: 98
      },
      {
        id: 'special',
        name: G.t?.('settlement_command.prod_cat_special') || 'Spezialgüter',
        icon: RES_ESSENCE_SVG,
        rate: (netObj.grossPerMin.essence || 0) + (netObj.grossPerMin.gold || 0),
        pct: 100
      }
    ];

    for (const c of catCategories) {
      const catRow = el('div', { class: 'ca-prod-cat-row' },
        el('div', { class: 'ca-prod-cat-left' },
          el('div', { class: 'ca-prod-table-icon', html: c.icon }),
          el('span', { text: c.name })
        ),
        el('div', { class: 'ca-prod-cat-bar-wrap' },
          el('div', { class: 'ca-prod-cat-bar-fill', style: `width: ${c.pct}%;` })
        ),
        el('span', { class: 'ca-prod-cat-pct', text: `${c.pct} %` }),
        el('span', { class: 'ca-prod-cat-rate', text: `+${c.rate.toLocaleString('de-DE')} / min` })
      );
      catList.appendChild(catRow);
    }
    catBox.appendChild(catList);
    botRow.appendChild(catBox);

    // 3B. Right Box: Aktive Werkstätten Vorschau
    const bldBox = el('div', { class: 'ca-prod-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: KPI_HOUSE_SVG }),
          el('span', { class: 'ca-prod-box-title', text: `${G.t?.('settlement_command.prod_active_workshops') || 'Aktive Werkstätten'} (${activeCount} / ${totalBuiltCount})` })
        ),
        el('button', {
          class: 'ca-prod-box-link-btn',
          onclick: () => {
            this.activeProdSubTab = 'workshops';
            this.renderProductionTab(sm);
          }
        },
          el('span', { text: G.t?.('settlement_command.prod_to_workshops_btn') || 'Zur Werkstattverwaltung →' })
        )
      )
    );

    const miniGrid = el('div', { class: 'ca-prod-mini-cards-grid' });
    const showcaseBuildings = OVERVIEW_BUILDINGS.filter(b => sm.getBuildingLevel(b.id) > 0).slice(0, 4);
    const moreCount = Math.max(0, OVERVIEW_BUILDINGS.length - showcaseBuildings.length);

    for (const bld of showcaseBuildings) {
      const lv = sm.getBuildingLevel(bld.id);
      const cfg = sm.getBuildingConfig(bld.id) || {};
      const def = BUILDING_DEFS.find(d => d.id === bld.id) || bld;
      const bldProd = sm.calculateProduction ? sm.calculateProduction() : {};
      const approxRate = (bld.id === 'lumber_mill' ? 60 : (bld.id === 'mason_guild' ? 50 : (bld.id === 'arcane_forge' ? 30 : 500)));

      const miniCard = el('div', {
        class: 'ca-prod-mini-card',
        'data-crown-tip': `${def.name} (Stufe ${lv}) - Klicken für Werkstattverwaltung`,
        onclick: () => {
          this.selectedWorkshopId = bld.id;
          this.activeProdSubTab = 'workshops';
          this.renderProductionTab(sm);
        }
      },
        el('div', { class: 'ca-prod-mini-vignette', html: bld.svg },
          el('span', { class: 'ca-prod-mini-st-badge', text: `St. ${lv}/3` })
        ),
        el('span', { class: 'ca-prod-mini-name', text: bld.fallbackName || def.name }),
        el('span', { class: 'ca-prod-mini-rate', text: `+${approxRate} / min` })
      );
      miniGrid.appendChild(miniCard);
    }

    if (moreCount > 0) {
      const moreCard = el('div', {
        class: 'ca-prod-mini-card more',
        onclick: () => {
          this.activeProdSubTab = 'workshops';
          this.renderProductionTab(sm);
        }
      },
        el('span', { text: `... Weitere ${moreCount} Betriebe` })
      );
      miniGrid.appendChild(moreCard);
    }

    bldBox.appendChild(miniGrid);
    botRow.appendChild(bldBox);
    pane.appendChild(botRow);
  }

  renderProductionWorkshopsSubTab(sm, pane) {
    this.selectedWorkshopId = this.selectedWorkshopId || 'lumber_mill';
    this.workshopActiveSubTab = this.workshopActiveSubTab || 'production';

    const layoutEl = el('div', { class: 'ca-prod-ws-layout' });

    // 1. Left Sidebar: Werkstatt-Auswahl
    const sidebarEl = el('div', { class: 'ca-prod-ws-sidebar' },
      el('div', { class: 'ca-prod-ws-sidebar-head' },
        el('span', { class: 'ca-prod-ws-sidebar-title', text: G.t?.('settlement_command.ws_select_title') || 'Werkstatt auswählen' })
      )
    );

    const listEl = el('div', { class: 'ca-prod-ws-list' });
    for (const bld of OVERVIEW_BUILDINGS) {
      const lv = sm.getBuildingLevel(bld.id);
      const cfg = sm.getBuildingConfig(bld.id) || {};
      const def = BUILDING_DEFS.find(d => d.id === bld.id) || bld;
      const isSelected = (this.selectedWorkshopId === bld.id);

      const itemEl = el('div', {
        class: `ca-prod-ws-item ${isSelected ? 'active' : ''} ${lv === 0 ? 'unbuilt' : ''}`,
        onclick: () => {
          this.selectedWorkshopId = bld.id;
          this.renderProductionTab(sm);
        }
      },
        el('div', { class: 'ca-prod-ws-item-vignette', html: bld.svg }),
        el('div', { class: 'ca-prod-ws-item-info' },
          el('span', { class: 'ca-prod-ws-item-name', text: bld.fallbackName || def.name }),
          el('div', { class: 'ca-prod-ws-item-sub' },
            el('span', { class: 'ca-prod-ws-item-lv', text: lv === 0 ? 'Nicht errichtet' : `Stufe ${lv}/3` }),
            el('span', { text: '·' }),
            el('span', {
              class: `ca-prod-ws-item-status ${cfg.paused ? 'paused' : (lv > 0 ? 'active' : 'unbuilt')}`,
              text: lv === 0 ? 'Inaktiv' : (cfg.paused ? (G.t?.('settlement_command.status_paused') || 'Pausiert') : (G.t?.('settlement_command.status_active') || 'Aktiv'))
            })
          )
        )
      );
      listEl.appendChild(itemEl);
    }
    sidebarEl.appendChild(listEl);
    layoutEl.appendChild(sidebarEl);

    // 2. Right Main Panel
    const mainEl = el('div', { class: 'ca-prod-ws-main' });
    const def = BUILDING_DEFS.find(d => d.id === this.selectedWorkshopId) || BUILDING_DEFS[0];
    const bldInfo = OVERVIEW_BUILDINGS.find(b => b.id === def.id) || OVERVIEW_BUILDINGS[0];
    const lv = sm.getBuildingLevel(def.id);
    const cfg = sm.getBuildingConfig(def.id) || {};
    const focusList = BUILDING_FOCUS_DEFS[def.id] || [];
    const curFocusId = cfg.focus || 'standard';
    const curFocus = focusList.find(f => f.id === curFocusId) || focusList[0] || { id: 'standard', name: 'Standard', yieldText: '+100%' };

    // Building Header Banner
    const bannerEl = el('div', { class: 'ca-prod-ws-banner' },
      el('div', { class: 'ca-prod-ws-banner-vignette', html: bldInfo.svg }),
      el('div', { class: 'ca-prod-ws-banner-medallion', html: ICON_WORKSHOP_SVG }),
      el('div', { class: 'ca-prod-ws-banner-info' },
        el('div', { class: 'ca-prod-ws-banner-title-row' },
          el('div', { class: 'ca-prod-ws-banner-left-titles' },
            el('h3', { class: 'ca-prod-ws-banner-title', text: def.name }),
            el('span', { class: 'ca-prod-ws-banner-lv', text: lv === 3 ? 'Meisterwerk · Stufe 3/3' : (lv > 0 ? `Stufe ${lv}/3` : 'Nicht errichtet') })
          ),
          el('button', {
            class: `ca-prod-ws-status-badge ${cfg.paused ? 'paused' : (lv > 0 ? 'active' : 'unbuilt')}`,
            'data-crown-tip': cfg.paused
              ? (G.t?.('settlement_command.btn_resume') || 'Betrieb fortsetzen')
              : (G.t?.('settlement_command.btn_pause') || 'Betrieb pausieren'),
            onclick: () => {
              if (lv <= 0) return;
              sm.toggleBuildingPaused(def.id);
              this.renderProductionTab(sm);
              this.renderKPIs(sm);
            }
          },
            el('span', { class: 'ca-prod-toggle-dot' }),
            el('span', { text: lv === 0 ? 'Nicht errichtet' : (cfg.paused ? (G.t?.('settlement_command.status_paused') || 'Pausiert') : (G.t?.('settlement_command.status_active') || 'Aktiv')) })
          )
        ),
        el('p', { class: 'ca-prod-ws-banner-desc', text: def.desc || (curFocus.desc || 'Produktionsstätte in Hallstein.') })
      )
    );
    mainEl.appendChild(bannerEl);

    // 4 Horizontal Sub-Reiters
    const tabsEl = el('div', { class: 'ca-prod-ws-tabs' },
      el('button', {
        class: `ca-prod-ws-tab-btn ${this.workshopActiveSubTab === 'production' ? 'active' : ''}`,
        onclick: () => {
          this.workshopActiveSubTab = 'production';
          this.renderProductionTab(sm);
        }
      },
        el('div', { class: 'ca-prod-ws-tab-icon', html: KPI_COG_SVG }),
        el('span', { text: G.t?.('settlement_command.ws_tab_production') || 'Produktion' })
      ),
      el('button', {
        class: `ca-prod-ws-tab-btn ${this.workshopActiveSubTab === 'workers' ? 'active' : ''}`,
        onclick: () => {
          this.workshopActiveSubTab = 'workers';
          this.renderProductionTab(sm);
        }
      },
        el('div', { class: 'ca-prod-ws-tab-icon', html: KPI_PEOPLE_SVG }),
        el('span', { text: G.t?.('settlement_command.ws_tab_workers') || 'Arbeiter' })
      ),
      el('button', {
        class: `ca-prod-ws-tab-btn ${this.workshopActiveSubTab === 'supply' ? 'active' : ''}`,
        onclick: () => {
          this.workshopActiveSubTab = 'supply';
          this.renderProductionTab(sm);
        }
      },
        el('div', { class: 'ca-prod-ws-tab-icon', html: RES_WOOD_SVG }),
        el('span', { text: G.t?.('settlement_command.ws_tab_supply') || 'Materialversorgung' })
      ),
      el('button', {
        class: `ca-prod-ws-tab-btn ${this.workshopActiveSubTab === 'bonuses' ? 'active' : ''}`,
        onclick: () => {
          this.workshopActiveSubTab = 'bonuses';
          this.renderProductionTab(sm);
        }
      },
        el('div', { class: 'ca-prod-ws-tab-icon', html: KPI_LAUREL_SVG }),
        el('span', { text: G.t?.('settlement_command.ws_tab_bonuses') || 'Details & Boni' })
      )
    );
    mainEl.appendChild(tabsEl);

    // Body based on workshopActiveSubTab
    if (this.workshopActiveSubTab === 'production') {
      this.renderWsProductionPane(sm, mainEl, def, lv, cfg, focusList, curFocus);
    } else if (this.workshopActiveSubTab === 'workers') {
      this.renderWsWorkersPane(sm, mainEl, def, lv, cfg);
    } else if (this.workshopActiveSubTab === 'supply') {
      this.renderWsSupplyPane(sm, mainEl, def, lv, cfg);
    } else {
      this.renderWsBonusesPane(sm, mainEl, def, lv, cfg, curFocus);
    }

    layoutEl.appendChild(mainEl);
    pane.appendChild(layoutEl);
  }

  renderWsProductionPane(sm, container, def, lv, cfg, focusList, curFocus) {
    const gridEl = el('div', { class: 'ca-prod-ws-grid' });

    // Compute cycle output and main resource
    const tierDef = def.tiers?.[Math.max(0, lv - 1)] || {};
    const moraleTier = sm.getMoraleTier ? sm.getMoraleTier() : { prodMul: 1.0 };
    const moraleMul = moraleTier?.prodMul ?? 1.0;
    const otMul = (cfg.overtime > 0) ? (SETTLEMENT_BALANCE?.economy?.overtime?.boostMul ?? 1.25) : 1.0;

    let workerMul = 1.0;
    let workerBonusPct = 0;
    if (cfg.workers && cfg.workers.length > 0) {
      let bonusSum = 0;
      for (const wId of cfg.workers) {
        const prog = sm.getWorkerProgress(wId, def.id);
        const rDef = sm.getRankDef(prog.rank);
        const isNative = (TOWN_WORKERS[wId]?.prefBuilding === def.id);
        bonusSum += (rDef.bonusMul - 1.0) + (isNative ? 0.10 : 0.0);
      }
      workerMul = 1.0 + bonusSum;
      workerBonusPct = Math.round(bonusSum * 100);
    }

    const efficiency = cfg.paused ? 0 : (cfg.overtime > 0 ? 125 : 100);

    // Primary resource and amount
    let mainResKey = 'wood';
    let baseAmount = 60;
    if (tierDef.prod) {
      const keys = Object.keys(tierDef.prod);
      if (keys.length > 0) {
        mainResKey = keys[0];
        baseAmount = tierDef.prod[mainResKey];
      }
    }
    const fMul = curFocus?.prodMul?.[mainResKey] !== undefined ? curFocus.prodMul[mainResKey] : 1.0;
    const cycleYield = Math.round(baseAmount * workerMul * moraleMul * otMul * fMul);
    const mainResName = G.t?.(`settlement.${mainResKey}`) || mainResKey;
    const approxDaily = cycleYield * 60 * 24;
    const totalBonusPct = Math.round(((workerMul * moraleMul * otMul * fMul) - 1.0) * 100);

    const resIconMap = {
      wood: RES_WOOD_SVG,
      stone: RES_STONE_SVG,
      iron: RES_IRON_SVG,
      essence: RES_ESSENCE_SVG,
      food: RES_FOOD_SVG,
      gold: RES_GOLD_SVG,
    };
    const mainResSvg = resIconMap[mainResKey] || RES_WOOD_SVG;

    // Left Column: Produktionssteuerung
    const leftCol = el('div', { class: 'ca-prod-ws-col' });
    const controlBox = el('div', { class: 'ca-prod-ws-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: KPI_COG_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.ws_prod_control') || 'Produktionssteuerung' })
        )
      ),
      // Focus Selection
      el('div', { class: 'ca-prod-ws-field' },
        el('span', { class: 'ca-prod-ws-field-lbl', text: G.t?.('settlement_command.ws_prod_focus') || 'Produktionsfokus' }),
        el('div', { class: 'ca-prod-focus-select-wrap' },
          (() => {
            const selectEl = el('select', {
              class: 'ca-prod-focus-select',
              onchange: (e) => {
                sm.setBuildingFocus(def.id, e.target.value);
                this.renderProductionTab(sm);
                this.renderKPIs(sm);
              }
            });
            for (const f of focusList) {
              const opt = el('option', { value: f.id, text: f.name });
              if (f.id === curFocus.id) opt.selected = true;
              selectEl.appendChild(opt);
            }
            return selectEl;
          })(),
          el('span', { class: 'ca-prod-focus-yield-badge', text: curFocus.yieldText })
        )
      ),
      // 3 Metrics
      el('div', { class: 'ca-prod-ws-metrics-row' },
        el('div', { class: 'ca-prod-ws-metric-card' },
          el('span', { class: 'ca-prod-ws-metric-lbl', text: G.t?.('settlement_command.ws_prod_per_cycle') || 'Produktion pro Zyklus' }),
          el('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 4px;' },
            el('div', { style: 'width: 14px; height: 14px; display: inline-flex;', html: mainResSvg }),
            el('span', { class: 'ca-prod-ws-metric-val highlight', text: `+${cycleYield} ${mainResName}` })
          )
        ),
        el('div', { class: 'ca-prod-ws-metric-card' },
          el('span', { class: 'ca-prod-ws-metric-lbl', text: G.t?.('settlement_command.ws_cycle_time') || 'Zykluszeit' }),
          el('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 4px;' },
            el('div', { style: 'width: 13px; height: 13px; display: inline-flex;', html: ICON_HOURGLASS_SVG }),
            el('span', { class: 'ca-prod-ws-metric-val', text: '60 Sek.' })
          )
        ),
        el('div', { class: 'ca-prod-ws-metric-card' },
          el('span', { class: 'ca-prod-ws-metric-lbl', text: G.t?.('settlement_command.ws_efficiency') || 'Effizienz' }),
          el('div', { style: 'display: flex; align-items: center; justify-content: center; gap: 4px;' },
            el('div', { style: 'width: 13px; height: 13px; display: inline-flex;', html: KPI_COG_SVG }),
            el('span', { class: `ca-prod-ws-metric-val ${efficiency > 0 ? 'highlight' : 'paused'}`, text: `${efficiency} %` })
          )
        )
      ),
      // Produktionsplan
      el('div', { class: 'ca-prod-ws-field' },
        el('div', { class: 'ca-prod-ws-field-title-row' },
          el('span', { class: 'ca-prod-ws-field-lbl', text: G.t?.('settlement_command.ws_prod_plan') || 'Produktionsplan' }),
          (() => {
            const planTip = G.t?.('settlement_command.ws_prod_plan_tip') || 'Bestimmt das Arbeitsregime der Werkstatt: Kontinuierlich, Begrenzt bis Maximallager oder Pausiert.';
            const icon = el('span', {
              class: 'ca-prod-info-icon',
              'data-crown-tip': planTip,
              onclick: (e) => {
                e.stopPropagation();
                G.ui?.toast?.(planTip, 3.5);
              },
              text: 'i'
            });
            bindCrownTooltip(icon, planTip);
            return icon;
          })()
        ),
        el('div', { class: 'ca-prod-ws-plan-btns' },
          el('button', {
            class: `ca-prod-ws-plan-btn ${!cfg.paused ? 'active' : ''}`,
            onclick: () => {
              if (cfg.paused) {
                sm.toggleBuildingPaused(def.id);
                this.renderProductionTab(sm);
                this.renderKPIs(sm);
              }
            }
          },
            el('span', { text: G.t?.('settlement_command.ws_plan_continuous') || 'Kontinuierlich' })
          ),
          el('button', {
            class: 'ca-prod-ws-plan-btn',
            onclick: () => {
              G.ui?.toast?.('Begrenzte Produktion aktiviert (stoppt bei vollem Lager).', 2.0);
            }
          },
            el('span', { text: G.t?.('settlement_command.ws_plan_limited') || 'Begrenzt' })
          ),
          el('button', {
            class: `ca-prod-ws-plan-btn ${cfg.paused ? 'active' : ''}`,
            onclick: () => {
              if (!cfg.paused) {
                sm.toggleBuildingPaused(def.id);
                this.renderProductionTab(sm);
                this.renderKPIs(sm);
              }
            }
          },
            el('span', { text: G.t?.('settlement_command.ws_plan_paused') || 'Pausiert' })
          )
        )
      ),
      // Überstunden
      el('div', { class: 'ca-prod-ws-ot-row' },
        el('div', { class: 'ca-prod-ws-ot-meta' },
          el('div', { class: 'ca-prod-ws-ot-head' },
            el('span', { class: 'ca-prod-ws-ot-title', text: G.t?.('settlement_command.ws_overtime_title') || 'Überstunden' })
          ),
          el('span', { class: 'ca-prod-ws-ot-desc', text: G.t?.('settlement_command.ws_overtime_desc') || 'Produktionsleistung temporär steigern.' }),
          el('span', {
            class: `ca-prod-ws-ot-badge ${cfg.overtime > 0 ? 'active' : ''}`,
            text: cfg.overtime > 0 ? `Bonus: +25 % Ertrag für noch ${cfg.overtime} Zyklen` : (G.t?.('settlement_command.ws_overtime_bonus_text') || 'Bonus: +25 % Ertrag für 3 Zyklen')
          })
        ),
        el('button', {
          class: `ca-prod-ws-ot-toggle ${cfg.overtime > 0 ? 'active' : ''}`,
          'data-crown-tip': cfg.overtime > 0
            ? `Überstunden aktiv (noch ${cfg.overtime} Zyklen)`
            : 'Überstunden anordnen (Kostet 120 Gold & 8 Nahrung)',
          onclick: () => {
            if (cfg.overtime > 0) return;
            if (sm.startOvertime(def.id)) {
              this.renderProductionTab(sm);
              this.renderKPIs(sm);
            }
          }
        },
          el('span', { class: 'ca-prod-ws-ot-knob' })
        )
      )
    );
    leftCol.appendChild(controlBox);
    gridEl.appendChild(leftCol);

    // Right Column: Materialversorgung & Status
    const rightCol = el('div', { class: 'ca-prod-ws-col' });

    // Dynamic Materials Config
    const WORKSHOP_MATERIALS = {
      lumber_mill: [
        { name: 'Stämme', icon: RES_WOOD_SVG, need: 12, defaultSource: 'own' },
        { name: 'Essenz', icon: RES_ESSENCE_SVG, need: 2, defaultSource: 'storage' }
      ],
      mason_guild: [
        { name: 'Bruchstein', icon: RES_STONE_SVG, need: 14, defaultSource: 'own' },
        { name: 'Eisen', icon: RES_IRON_SVG, need: 3, defaultSource: 'storage' }
      ],
      arcane_forge: [
        { name: 'Roheisen', icon: RES_IRON_SVG, need: 10, defaultSource: 'own' },
        { name: 'Holzkohle', icon: RES_WOOD_SVG, need: 6, defaultSource: 'storage' }
      ],
      ember_farm: [
        { name: 'Saatgut', icon: RES_FOOD_SVG, need: 20, defaultSource: 'own' },
        { name: 'Quell-Essenz', icon: RES_ESSENCE_SVG, need: 4, defaultSource: 'storage' }
      ],
      herbalist_hut: [
        { name: 'Wildkräuter', icon: RES_ESSENCE_SVG, need: 8, defaultSource: 'own' },
        { name: 'Fläschchen', icon: RES_STONE_SVG, need: 2, defaultSource: 'storage' }
      ],
      sanctuary: [
        { name: 'Natur-Essenz', icon: RES_ESSENCE_SVG, need: 15, defaultSource: 'own' },
        { name: 'Ember-Holz', icon: RES_WOOD_SVG, need: 5, defaultSource: 'storage' }
      ],
      stables: [
        { name: 'Hafer & Heu', icon: RES_FOOD_SVG, need: 16, defaultSource: 'storage' },
        { name: 'Bauholz', icon: RES_WOOD_SVG, need: 5, defaultSource: 'storage' }
      ],
      barracks: [
        { name: 'Waffenstahl', icon: RES_IRON_SVG, need: 12, defaultSource: 'storage' },
        { name: 'Proviant', icon: RES_FOOD_SVG, need: 10, defaultSource: 'storage' }
      ],
      tavern: [
        { name: 'Braugerste', icon: RES_FOOD_SVG, need: 18, defaultSource: 'storage' },
        { name: 'Kaminholz', icon: RES_WOOD_SVG, need: 6, defaultSource: 'storage' }
      ],
      monument: [
        { name: 'Ember-Essenzen', icon: RES_ESSENCE_SVG, need: 25, defaultSource: 'storage' },
        { name: 'Marmorgestein', icon: RES_STONE_SVG, need: 15, defaultSource: 'storage' }
      ]
    };

    const bldMaterials = WORKSHOP_MATERIALS[def.id] || WORKSHOP_MATERIALS.lumber_mill;
    cfg.materials = cfg.materials || {};
    cfg.matSources = cfg.matSources || {};

    // Box 1: Materialversorgung
    const supplyBox = el('div', { class: 'ca-prod-ws-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: RES_WOOD_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.ws_tab_supply') || 'Materialversorgung' })
        ),
        (() => {
          const supplyTip = G.t?.('settlement_command.ws_supply_tip') || 'Verwaltung der Bezugswege und Materialströme: Rohstoffe aus Eigenproduktion oder dem Zentrallager anfordern.';
          const icon = el('span', {
            class: 'ca-prod-info-icon',
            'data-crown-tip': supplyTip,
            onclick: (e) => {
              e.stopPropagation();
              G.ui?.toast?.(supplyTip, 3.5);
            },
            text: 'i'
          });
          bindCrownTooltip(icon, supplyTip);
          return icon;
        })()
      ),
      el('div', { class: 'ca-prod-ws-mat-table' },
        el('div', { class: 'ca-prod-ws-mat-head' },
          el('span', { text: G.t?.('settlement_command.ws_col_mat') || 'Rohstoff' }),
          el('span', { class: 'center', text: G.t?.('settlement_command.ws_col_need') || 'Bedarf' }),
          el('span', { text: G.t?.('settlement_command.ws_col_source') || 'Quelle' }),
          el('span', { class: 'right', text: G.t?.('settlement_command.ws_col_assign') || 'Zuweisung' })
        ),
        ...bldMaterials.map(m => {
          const isMatActive = cfg.materials[m.name] !== false;
          return el('div', { class: 'ca-prod-ws-mat-row' },
            el('div', { class: 'ca-prod-ws-mat-item' },
              el('div', { class: 'ca-prod-table-icon', html: m.icon }),
              el('span', { text: m.name })
            ),
            el('span', { class: 'ca-prod-ws-mat-val center', text: `${m.need}` }),
            el('div', { class: 'ca-prod-ws-source-wrap' },
              el('select', {
                class: 'ca-prod-source-select',
                onchange: (e) => {
                  cfg.matSources[m.name] = e.target.value;
                }
              },
                el('option', {
                  value: 'own',
                  selected: (cfg.matSources[m.name] || m.defaultSource) === 'own',
                  text: G.t?.('settlement_command.ws_source_own') || 'Eigenproduktion'
                }),
                el('option', {
                  value: 'storage',
                  selected: (cfg.matSources[m.name] || m.defaultSource) === 'storage',
                  text: G.t?.('settlement_command.ws_source_storage') || 'Lager (Allgemein)'
                })
              )
            ),
            el('div', {
              class: `ca-prod-toggle-pill ${isMatActive ? 'active' : 'inactive'}`,
              'data-crown-tip': isMatActive ? 'Materialzufuhr aktiv' : 'Materialzufuhr pausiert',
              onclick: () => {
                cfg.materials[m.name] = !isMatActive;
                this.renderProductionTab(sm);
              }
            })
          );
        })
      ),
      (() => {
        const isAuto = cfg.autoSupply !== false;
        return el('div', {
          class: 'ca-prod-ws-auto-supply',
          style: 'cursor: pointer;',
          onclick: () => {
            cfg.autoSupply = !isAuto;
            this.renderProductionTab(sm);
          }
        },
          el('div', { class: `ca-prod-ws-auto-chk ${isAuto ? 'active' : 'inactive'}`, text: isAuto ? '✓' : '' }),
          el('div', { class: 'ca-prod-ws-auto-texts' },
            el('span', { class: 'ca-prod-ws-auto-title', text: G.t?.('settlement_command.ws_auto_supply') || 'Automatische Versorgung' }),
            el('span', { class: 'ca-prod-ws-auto-desc', text: G.t?.('settlement_command.ws_auto_supply_desc') || 'Benötigte Materialien priorisiert aus Lager und Produktion beziehen.' })
          )
        );
      })()
    );
    rightCol.appendChild(supplyBox);

    // Box 2: Werkstatt-Status & Kennzahlen
    const stockCurrent = Math.floor(sm.resources[mainResKey] || 0);
    const stockCap = 10000;
    const stockPct = Math.min(100, Math.round((stockCurrent / stockCap) * 100));

    const statusBox = el('div', { class: 'ca-prod-ws-box' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: KPI_HOUSE_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.ws_status_kpis') || 'Werkstatt-Status & Kennzahlen' })
        ),
        (() => {
          const kpisTip = G.t?.('settlement_command.ws_status_kpis_tip') || 'Echtzeit-Leistungsdaten der Werkstatt inklusive Auslastung, Tagesertrag, Unterhalt und Lagerkapazität.';
          const icon = el('span', {
            class: 'ca-prod-info-icon',
            'data-crown-tip': kpisTip,
            onclick: (e) => {
              e.stopPropagation();
              G.ui?.toast?.(kpisTip, 3.5);
            },
            text: 'i'
          });
          bindCrownTooltip(icon, kpisTip);
          return icon;
        })()
      ),
      el('div', { class: 'ca-prod-ws-status-grid' },
        el('div', { class: 'ca-prod-ws-sgrid-col' },
          // 1. Auslastung
          el('div', { class: 'ca-prod-ws-metric-entry' },
            el('div', { class: 'ca-prod-ws-mentry-head' },
              el('div', { class: 'ca-prod-ws-mentry-icon', html: KPI_COG_SVG }),
              el('span', { class: 'ca-prod-ws-mentry-lbl', text: G.t?.('settlement_command.ws_capacity_util') || 'Auslastung' })
            ),
            el('div', { class: 'ca-prod-ws-mentry-content' },
              el('div', { class: 'ca-prod-ws-bar-wrap' },
                el('div', { class: 'ca-prod-ws-bar-fill', style: `width: ${efficiency}%;` })
              ),
              el('span', { class: 'ca-prod-ws-mentry-val highlight', text: `${efficiency} %` })
            )
          ),
          // 2. Tagesertrag
          el('div', { class: 'ca-prod-ws-metric-entry' },
            el('div', { class: 'ca-prod-ws-mentry-head' },
              el('div', { class: 'ca-prod-ws-mentry-icon', html: mainResSvg }),
              el('span', { class: 'ca-prod-ws-mentry-lbl', text: G.t?.('settlement_command.ws_daily_yield') || 'Tagesertrag' })
            ),
            el('div', { class: 'ca-prod-ws-mentry-content' },
              el('span', { class: 'ca-prod-ws-mentry-val highlight', text: `+${approxDaily.toLocaleString('de-DE')} ${mainResName}` })
            )
          ),
          // 3. Unterhalt (using RES_GOLD_SVG)
          el('div', { class: 'ca-prod-ws-metric-entry' },
            el('div', { class: 'ca-prod-ws-mentry-head' },
              el('div', { class: 'ca-prod-ws-mentry-icon', html: RES_GOLD_SVG }),
              el('span', { class: 'ca-prod-ws-mentry-lbl', text: G.t?.('settlement_command.ws_upkeep') || 'Unterhalt' })
            ),
            el('div', { class: 'ca-prod-ws-mentry-content' },
              el('span', { class: 'ca-prod-ws-mentry-val neg', text: '-12 Gold / min' })
            )
          )
        ),
        el('div', { class: 'ca-prod-ws-sgrid-col' },
          // 4. Lagerbestand
          el('div', { class: 'ca-prod-ws-metric-entry' },
            el('div', { class: 'ca-prod-ws-mentry-head' },
              el('div', { class: 'ca-prod-ws-mentry-icon', html: ICON_CHEST_SVG }),
              el('span', { class: 'ca-prod-ws-mentry-lbl', text: G.t?.('settlement_command.ws_storage') || 'Lagerbestand (Werkstatt)' })
            ),
            el('div', { class: 'ca-prod-ws-mentry-content' },
              el('div', { class: 'ca-prod-ws-bar-wrap' },
                el('div', { class: 'ca-prod-ws-bar-fill', style: `width: ${stockPct}%;` })
              ),
              el('span', { class: 'ca-prod-ws-mentry-val', text: `${stockCurrent.toLocaleString('de-DE')} / ${stockCap.toLocaleString('de-DE')}` })
            )
          ),
          // 5. Produktionsboni
          el('div', { class: 'ca-prod-ws-metric-entry' },
            el('div', { class: 'ca-prod-ws-mentry-head' },
              el('div', { class: 'ca-prod-ws-mentry-icon', html: KPI_LAUREL_SVG }),
              el('span', { class: 'ca-prod-ws-mentry-lbl', text: G.t?.('settlement_command.ws_bonuses_total') || 'Produktionsboni (gesamt)' })
            ),
            el('div', { class: 'ca-prod-ws-mentry-content' },
              el('span', { class: 'ca-prod-ws-mentry-val golden', text: `+${Math.max(0, totalBonusPct)} %` })
            )
          )
        )
      )
    );
    rightCol.appendChild(statusBox);
    gridEl.appendChild(rightCol);

    container.appendChild(gridEl);

    // Bottom Actions Bar
    const actionsBar = el('div', { class: 'ca-prod-ws-actions-bar' },
      el('button', {
        class: 'ca-prod-ws-action-btn apply',
        onclick: () => {
          G.ui?.toast?.(`Einstellungen für ${def.name} erfolgreich übernommen.`, 2.5);
          this.renderProductionTab(sm);
          this.renderKPIs(sm);
        }
      },
        el('span', { text: `✓ ${G.t?.('settlement_command.ws_btn_apply') || 'Änderungen übernehmen'}` })
      ),
      el('div', { class: 'ca-prod-ws-actions-right' },
        el('button', {
          class: 'ca-prod-ws-action-btn view-town',
          onclick: () => {
            walkHeroToBuilding(def.id, false);
          }
        },
          el('span', { text: G.t?.('settlement_command.focus_in_3d') || 'Im Dorf zeigen' })
        ),
        (lv < 3)
          ? el('button', {
            class: 'ca-prod-ws-action-btn upgrade',
            disabled: !!sm.upgradeLock(def.id),
            onclick: async () => {
              if (await sm.buildOrUpgrade(def.id)) {
                this.renderProductionTab(sm);
                this.renderKPIs(sm);
              }
            }
          },
            el('span', { text: sm.upgradeLock(def.id) || `★ ${G.t?.('settlement_command.ws_btn_upgrade') || 'Werkstatt verbessern'} (Stufe ${lv + 1})` })
          )
          : el('div', { class: 'ca-prod-ws-action-btn maxed' },
            el('span', { text: `★ ${G.t?.('settlement_command.ws_btn_maxed') || 'Meisterwerk vollendet'}` })
          )
      )
    );
    container.appendChild(actionsBar);
  }

  renderWsWorkersPane(sm, container, def, lv, cfg) {
    const box = el('div', { class: 'ca-prod-ws-box flex-1' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: KPI_PEOPLE_SVG }),
          el('span', { class: 'ca-prod-box-title', text: `${G.t?.('settlement_command.ws_tab_workers') || 'Arbeiter'} (${(cfg.workers || []).length} / 2)` })
        )
      )
    );

    const workerSlots = el('div', { class: 'ca-prod-ws-worker-slots' });
    const assignedIds = cfg.workers || [];

    for (let slotIdx = 0; slotIdx < 2; slotIdx++) {
      const wId = assignedIds[slotIdx];
      if (wId) {
        const wInfo = TOWN_WORKERS[wId];
        const prog = sm.getWorkerProgress(wId, def.id);
        const rDef = sm.getRankDef(prog.rank);

        const card = el('div', { class: 'ca-prod-ws-wslot filled' },
          el('div', { class: 'ca-prod-ws-wslot-portrait' },
            el('img', { src: wInfo?.portrait || 'assets/icons/portraits/characters/char_m_01.png' })
          ),
          el('div', { class: 'ca-prod-ws-wslot-info' },
            el('div', { class: 'ca-prod-ws-wslot-name-row' },
              el('span', { class: 'ca-prod-ws-wslot-name', text: wInfo?.name || wId }),
              el('span', { class: `ca-pop-rank-badge rank-${prog.rank}`, text: rDef.title })
            ),
            el('span', { class: 'ca-prod-ws-wslot-bonus', text: wInfo?.bonus || rDef.bonusText }),
            el('button', {
              class: 'ca-prod-ws-wslot-unassign',
              onclick: () => {
                sm.unassignWorker(def.id, wId);
                this.renderProductionTab(sm);
                this.renderKPIs(sm);
              }
            },
              el('span', { text: 'Freistellen' })
            )
          )
        );
        workerSlots.appendChild(card);
      } else {
        // Free Slot
        const emptyCard = el('div', { class: 'ca-prod-ws-wslot empty' },
          el('div', { class: 'ca-prod-ws-wslot-placeholder', text: '+' }),
          el('div', { class: 'ca-prod-ws-wslot-info' },
            el('span', { class: 'ca-prod-ws-wslot-empty-title', text: G.t?.('settlement_command.unassigned_slot') || 'Freier Arbeitsplatz' }),
            el('select', {
              class: 'ca-prod-focus-select',
              onchange: (e) => {
                if (e.target.value) {
                  sm.assignWorker(def.id, e.target.value);
                  this.renderProductionTab(sm);
                  this.renderKPIs(sm);
                }
              }
            },
              el('option', { value: '', text: '— Bürger zuweisen —' }),
              ...Object.keys(TOWN_WORKERS)
                .filter(id => sm.workerAvailable(id) && !sm.getAssignedBuildingForWorker(id))
                .map(id => el('option', { value: id, text: `${TOWN_WORKERS[id].name} (${TOWN_WORKERS[id].title})` }))
            )
          )
        );
        workerSlots.appendChild(emptyCard);
      }
    }

    box.appendChild(workerSlots);
    container.appendChild(box);
  }

  renderWsSupplyPane(sm, container, def, lv, cfg) {
    const box = el('div', { class: 'ca-prod-ws-box flex-1' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: RES_WOOD_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.ws_tab_supply') || 'Materialversorgung' })
        )
      ),
      el('div', { class: 'ca-prod-ws-supply-info' },
        el('p', { text: `Zentrale Logistikanbindung von ${def.name} an die Silos und Depots von Hallstein.` }),
        el('div', { class: 'ca-prod-ws-supply-detail-row' },
          el('span', { class: 'bold', text: 'Depot-Puffer:' }),
          el('span', { text: '10.000 Einheiten (Direktlager)' })
        ),
        el('div', { class: 'ca-prod-ws-supply-detail-row' },
          el('span', { class: 'bold', text: 'Transport-Status:' }),
          el('span', { class: 'highlight', text: 'Optimal · Keine Engpässe verzeichnet' })
        ),
        el('div', { class: 'ca-prod-ws-supply-detail-row' },
          el('span', { class: 'bold', text: 'Versorgungs-Priorität:' }),
          el('span', { text: 'Regulär (Stufe 2 von 3)' })
        )
      )
    );
    container.appendChild(box);
  }

  renderWsBonusesPane(sm, container, def, lv, cfg, curFocus) {
    const box = el('div', { class: 'ca-prod-ws-box flex-1' },
      el('div', { class: 'ca-prod-box-head' },
        el('div', { class: 'ca-prod-box-title-wrap' },
          el('div', { class: 'ca-prod-box-icon', html: KPI_LAUREL_SVG }),
          el('span', { class: 'ca-prod-box-title', text: G.t?.('settlement_command.ws_tab_bonuses') || 'Details & Boni' })
        )
      ),
      el('div', { class: 'ca-prod-ws-bonus-list' },
        el('div', { class: 'ca-prod-ws-bonus-card' },
          el('span', { class: 'ca-prod-ws-bonus-name', text: 'Fokus-Effekt:' }),
          el('span', { class: 'ca-prod-ws-bonus-val highlight', text: curFocus.yieldText || '+100% Basis-Ertrag' })
        ),
        curFocus.buffMod
          ? el('div', { class: 'ca-prod-ws-bonus-card' },
            el('span', { class: 'ca-prod-ws-bonus-name', text: 'Helden-Segnung:' }),
            el('span', { class: 'ca-prod-ws-bonus-val golden', text: Object.entries(curFocus.buffMod).map(([k, v]) => `+${v}% ${k}`).join(', ') })
          )
          : null,
        el('div', { class: 'ca-prod-ws-bonus-card' },
          el('span', { class: 'ca-prod-ws-bonus-name', text: 'Stufen-Vorteil:' }),
          el('span', { class: 'ca-prod-ws-bonus-val', text: `Stufe ${lv} Multiplikator aktiv (${lv * 35}% Effizienz)` })
        )
      )
    );
    container.appendChild(box);
  }
}

