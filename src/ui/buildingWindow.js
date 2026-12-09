// Dedicated Building Management & Workshop Window for Emberwild.
// Allows managing individual workshops: worker assignment, production focus, crafting specializations, and upgrades.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { t } from '../core/i18n.js';
import {
  BUILDING_DEFS,
  BUILDING_FOCUS_DEFS,
  BUILDING_MASTER_DEFAULTS,
  TOWN_WORKERS,
  WORKER_RANKS,
  PROMOTION_COSTS,
  SETTLEMENT_BALANCE,
  getMasterpieceForBuilding,
  getMasterpieceText,
} from '../worldsys/settlement.js';

let tooltipEl = null;

function ensureTooltipDOM() {
  if (tooltipEl) return tooltipEl;
  tooltipEl = el('div', { id: 'bw-custom-tooltip', class: 'hidden' }, [
    el('div', { class: 'bwt-title' }),
    el('div', { class: 'bwt-body' }),
    el('div', { class: 'bwt-sub' }),
  ]);
  document.body.appendChild(tooltipEl);
  return tooltipEl;
}

function showCustomTooltip(targetEl, data) {
  if (!data) return;
  const tip = ensureTooltipDOM();
  const titleEl = tip.querySelector('.bwt-title');
  const bodyEl = tip.querySelector('.bwt-body');
  const subEl = tip.querySelector('.bwt-sub');

  if (data.title) {
    titleEl.textContent = data.title;
    titleEl.style.display = 'block';
  } else {
    titleEl.style.display = 'none';
  }

  if (data.desc || data.text) {
    bodyEl.textContent = data.desc || data.text;
    bodyEl.style.display = 'block';
  } else {
    bodyEl.style.display = 'none';
  }

  if (data.sub) {
    subEl.textContent = data.sub;
    subEl.style.display = 'block';
  } else {
    subEl.style.display = 'none';
  }

  tip.classList.remove('hidden');
  tip.classList.add('bw-tooltip-visible');

  // Exact anchor positioning
  const rect = targetEl.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();

  let top = rect.top - tipRect.height - 8;
  if (top < 10) {
    top = rect.bottom + 8;
  }

  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  left = Math.max(12, Math.min(window.innerWidth - tipRect.width - 12, left));

  tip.style.top = `${Math.round(top)}px`;
  tip.style.left = `${Math.round(left)}px`;
}

function hideCustomTooltip() {
  if (tooltipEl) {
    tooltipEl.classList.remove('bw-tooltip-visible');
    tooltipEl.classList.add('hidden');
  }
}

function bindTooltip(targetEl, dataProvider) {
  if (!targetEl) return;
  targetEl.removeAttribute?.('title'); // Never use native browser tooltips!
  targetEl.addEventListener('mouseenter', () => {
    const data = typeof dataProvider === 'function' ? dataProvider() : dataProvider;
    showCustomTooltip(targetEl, data);
  });
  targetEl.addEventListener('mouseleave', () => {
    hideCustomTooltip();
  });
}

function createStarSvg(filled, index = 0) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `bw-tier-star ${filled ? 'bw-star-filled' : 'bw-star-empty'}`);
  if (filled) {
    svg.style.animationDelay = `${index * 0.16}s`;
  }
  const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  poly.setAttribute('points', '12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26');
  svg.appendChild(poly);
  return svg;
}

function createWorkerXpBlock(sm, wId, wInfo, buildingId, onPromote) {
  const prog = sm?.getWorkerProgress?.(wId, buildingId) || { rank: 0, xp: 0 };
  const rDef = sm?.getRankDef?.(prog.rank) || (WORKER_RANKS ? WORKER_RANKS[prog.rank] : { name: 'Hilfskraft', bonusText: '+20% Ertrag' });
  const isMax = prog.rank >= 3;
  const curRankDef = WORKER_RANKS ? WORKER_RANKS[prog.rank] : null;

  let pct = 100;
  let xpText = 'MAX';
  let xpTooltip = t('building_window.rank_max_tooltip', { rank: rDef.name, bonus: rDef.bonusText });

  if (!isMax && curRankDef) {
    const min = curRankDef.minXp || 0;
    const max = curRankDef.nextXp || 500;
    const span = Math.max(1, max - min);
    pct = Math.min(100, Math.max(0, Math.round((((prog.xp || 0) - min) / span) * 100)));
    xpText = `${(prog.xp || 0).toLocaleString()} / ${max.toLocaleString()} XP`;
    xpTooltip = t('building_window.rank_xp_tooltip', {
      rank: rDef.name,
      bonus: rDef.bonusText,
      cur: (prog.xp || 0).toLocaleString(),
      next: max.toLocaleString(),
    });
  }

  const xpWrap = el('div', { class: 'bw-worker-xp-wrap' }, [
    el('div', { class: 'bw-worker-xp-bar' }, [
      el('div', { class: `bw-worker-xp-fill ${isMax ? 'max' : ''}`, style: `width: ${pct}%;` }),
    ]),
    el('span', { class: 'bw-worker-xp-text' }, xpText),
  ]);
  bindTooltip(xpWrap, () => ({
    title: `${wInfo.name || wId} — ${rDef.name}`,
    desc: xpTooltip,
  }));

  const rankBadge = el('span', { class: `bw-worker-rank-badge bw-worker-rank-${prog.rank}` }, rDef.name);

  // Promotion / Master Trial button
  let promoteBtn = null;
  if (prog.masterpieceStatus === 'crafting') {
    const pct = Math.round((prog.masterpieceProgress || 0) * 100);
    const sec = Math.ceil(prog.masterpieceTimer || 0);
    const btnText = t('building_window.masterpiece_in_progress', { pct, sec });
    promoteBtn = el('button', {
      class: 'bw-worker-btn bw-promote-btn bw-crafting-btn',
      disabled: true,
    }, btnText);
    bindTooltip(promoteBtn, () => ({
      title: t('building_window.masterpiece_crafting_title', 'Meisterstück in Arbeit!'),
      desc: t('building_window.masterpiece_crafting_desc', {
        name: wInfo.name || wId,
        sec,
      }),
    }));
  } else if (!isMax && curRankDef && (prog.xp || 0) >= curRankDef.nextXp) {
    const isMasterTrial = (prog.rank === 2);
    const nextRankDef = WORKER_RANKS[prog.rank + 1];
    const status = sm?.canPromoteWorker?.(wId, buildingId) || { can: false };
    const cost = status.cost || (PROMOTION_COSTS ? PROMOTION_COSTS[prog.rank + 1] : null);
    let costParts = [];
    if (cost) {
      if (cost.gold) costParts.push(`${cost.gold} Gold`);
      if (cost.wood) costParts.push(`${cost.wood} Holz`);
      if (cost.stone) costParts.push(`${cost.stone} Stein`);
      if (cost.iron) costParts.push(`${cost.iron} Eisen`);
      if (cost.essence) costParts.push(`${cost.essence} Essenz`);
      if (cost.food) costParts.push(`${cost.food} Nahrung`);
    }
    const costStr = costParts.length > 0
      ? t('building_window.promote_cost_label', { cost: costParts.join(', ') })
      : t('building_window.promote_cost_free');

    const btnLabel = isMasterTrial
      ? t('building_window.masterpiece_btn', 'Zunftprüfung')
      : t('building_window.promote_btn', 'Befördern');

    const mpText = isMasterTrial ? getMasterpieceText(status.masterpiece) : null;

    if (status.can) {
      promoteBtn = el('button', {
        class: `bw-worker-btn bw-promote-btn ${isMasterTrial ? 'bw-masterpiece-btn' : ''}`,
        onclick: (e) => {
          e.stopPropagation();
          const ok = sm?.promoteWorker?.(wId, buildingId);
          if (ok && onPromote) onPromote();
        },
      }, btnLabel);
      bindTooltip(promoteBtn, () => ({
        title: isMasterTrial
          ? t('building_window.masterpiece_trial_title', 'Zunftprüfung zum Meister!')
          : t('building_window.promote_ready_title', 'Beförderung bereit!'),
        desc: isMasterTrial
          ? t('building_window.masterpiece_trial_desc', {
              masterpiece: mpText?.name || '',
              sec: Math.round(SETTLEMENT_BALANCE?.timing?.masterpieceCraftSeconds ?? 60),
              cost: costStr,
            })
          : `${t('building_window.promote_to_rank', { rank: nextRankDef.name, bonus: nextRankDef.bonusText })}\n${costStr}`,
      }));
    } else {
      promoteBtn = el('button', {
        class: 'bw-worker-btn bw-promote-btn',
        disabled: true,
      }, btnLabel);
      bindTooltip(promoteBtn, () => ({
        title: t('building_window.promote_cannot_afford', 'Ressourcen oder Gold fehlen für die Prüfung.'),
        desc: isMasterTrial
          ? t('building_window.masterpiece_trial_desc', {
              masterpiece: mpText?.name || '',
              sec: Math.round(SETTLEMENT_BALANCE?.timing?.masterpieceCraftSeconds ?? 60),
              cost: costStr,
            })
          : `${t('building_window.promote_to_rank', { rank: nextRankDef.name, bonus: nextRankDef.bonusText })}\n${costStr}`,
      }));
    }
  }

  return {
    prog,
    rDef,
    rankBadge,
    xpWrap,
    promoteBtn,
    isPromotable: (!isMax && curRankDef && (prog.xp || 0) >= curRankDef.nextXp) || prog.masterpieceStatus === 'crafting',
  };
}

export class BuildingWindow {
  constructor() {
    this.overlay = null;
    this.buildingId = null;
    this.isOpen = false;
    this.workerFilter = 'specialists'; // 'specialists' | 'all'
  }

  init() {
    loadCSS('building-window', './src/ui/styles/buildingWindow.css?v=79');
    this._buildDOM();
    G.buildingWindow = this;
    G.ui?.register?.('building', {
      el: this.overlay,
      modal: true,
      pauses: false,
      escClose: true,
      onOpen: (id) => this.open(id),
      onClose: () => this.close(),
    });

    G.events?.on?.('settlement:balanceChanged', () => {
      if (this.isOpen) {
        this._render();
      }
    });
    G.events?.on?.('settlement:moraleChanged', () => {
      if (this.isOpen) {
        this._render();
      }
    });
    G.events?.on?.('settlement:moraleTierChanged', () => {
      if (this.isOpen) {
        this._render();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
  }

  _buildDOM() {
    this.overlay = el('div', {
      id: 'building-window-overlay',
      class: 'hidden interactive',
    });
    this.overlay.style.display = 'none';

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.modalBox = el('div', { class: 'bw-modal interactive' });

    // Header mit fester Ausbaustufen-Position ohne Emojis
    this.titleEl = el('h2', { class: 'bw-title' }, t('building_window.title', 'Werkstatt'));
    this.subEl = el('span', { class: 'bw-subtitle' }, t('building_window.subtitle', 'Verwaltung & Arbeitskräfte'));
    this.tierSlot = el('div', { class: 'bw-tier-slot' });

    const closeBtn = el('button', {
      class: 'bw-close-btn',
      onclick: () => this.close(),
    }, '✕');
    bindTooltip(closeBtn, {
      title: t('building_window.close_title', 'Schließen'),
      desc: t('building_window.close_desc', 'Werkstattfenster schließen [Esc]'),
    });

    const head = el('div', { class: 'bw-header' }, [
      el('div', { class: 'bw-title-wrap' }, [
        el('div', { class: 'bw-title-text' }, [
          this.titleEl,
          this.subEl,
        ]),
      ]),
      el('div', { class: 'bw-header-right' }, [
        this.tierSlot,
        closeBtn,
      ]),
    ]);

    this.bodyEl = el('div', { class: 'bw-body' });
    this.footerEl = el('div', { class: 'bw-footer' });

    this.modalBox.appendChild(head);
    this.modalBox.appendChild(this.bodyEl);
    this.modalBox.appendChild(this.footerEl);
    this.overlay.appendChild(this.modalBox);
    document.body.appendChild(this.overlay);
  }

  open(buildingId) {
    const sm = G.worldsys?.settlement;
    this.buildingId = buildingId || sm?.selectedPlotId || BUILDING_DEFS[0].id;
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this.overlay.style.display = 'flex';
    if (!this._onWorkerXp) {
      this._onWorkerXp = ({ buildingId: bId }) => {
        if (this.isOpen && this.buildingId === bId) {
          this._render();
        }
      };
      G.events?.on?.('settlement:workerXp', this._onWorkerXp);
    }
    this._render();
    G.audio?.play?.('ui_open');
  }

  close() {
    hideCustomTooltip();
    if (!this.isOpen) return;
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.overlay.style.display = 'none';
    if (this._onWorkerXp) {
      G.events?.off?.('settlement:workerXp', this._onWorkerXp);
      this._onWorkerXp = null;
    }
    G.audio?.play?.('ui_close');
  }

  toggle(buildingId) {
    if (this.isOpen && this.buildingId === buildingId) this.close();
    else this.open(buildingId);
  }

  _render() {
    const savedBodyScroll = this.bodyEl ? this.bodyEl.scrollTop : 0;
    const prevAvailableBox = this.bodyEl?.querySelector?.('.bw-available-box');
    const savedAvailableScroll = prevAvailableBox ? prevAvailableBox.scrollTop : 0;

    const sm = G.worldsys?.settlement;
    const def = BUILDING_DEFS.find((d) => d.id === this.buildingId) || BUILDING_DEFS[0];
    const level = sm ? sm.getBuildingLevel(def.id) : 1;
    const tierDef = level > 0 ? def.tiers[level - 1] : def.tiers[0];
    const cfg = sm ? sm.getBuildingConfig(def.id) : { focus: 'standard', workers: [] };

    // Update Header mit animierten Sternen & immersiver Tooltip
    this.titleEl.textContent = def.name;
    this.subEl.textContent = `${def.category} · ${tierDef ? tierDef.name : t('building_window.unbuilt', 'Ungebaut')}`;
    this.tierSlot.innerHTML = '';

    const starsWrap = el('div', { class: 'bw-tier-stars' });
    for (let i = 1; i <= 3; i++) {
      const isFilled = i <= level;
      starsWrap.appendChild(createStarSvg(isFilled, i - 1));
    }
    this.tierSlot.appendChild(starsWrap);

    bindTooltip(this.tierSlot, () => ({
      title: level > 0
        ? t('building_window.tier_level', { lvl: level })
        : t('building_window.tier_unbuilt', 'Noch ungebaut (Stufe 0 von 3)'),
      desc: level > 0
        ? t('building_window.tier_desc', {
            name: tierDef ? tierDef.name : `Stufe ${level}`,
            max: Math.max(1, level),
          })
        : t('building_window.tier_desc_unbuilt', 'Dieses Gebäude wurde noch nicht in Emberwatch errichtet.'),
      sub: level >= 3
        ? t('building_window.tier_max_sub', 'Maximale Ausbaustufe erreicht')
        : t('building_window.tier_next_sub', 'Nächste Stufe schaltet weiteren Handwerker-Platz frei'),
    }));

    this.bodyEl.innerHTML = '';
    this.footerEl.innerHTML = '';

    // ==========================================
    // 0. MEISTER & VORARBEITER DER WERKSTATT
    // ==========================================
    const masterId = sm?.getMasterForBuilding?.(def.id);
    const masterInfo = masterId ? TOWN_WORKERS[masterId] : null;

    if (masterInfo) {
      const isNativeMaster = (masterInfo.prefBuilding === def.id);
      const assignedCount = cfg.workers?.length || 0;
      const res = sm?.resources || {};

      let masterTitleText = '';
      let traitDef = null;
      let quoteText = '';

      if (isNativeMaster && masterInfo.masterTrait) {
        masterTitleText = masterInfo.masterTitle || masterInfo.job || t('building_window.master_title_default', 'Werkstattleiter');
        traitDef = masterInfo.masterTrait;
        quoteText = masterInfo.quotes?.greeting || t('building_window.master_greeting_default', '„Zu Euren Diensten, Herr von Emberwatch.“');
        if (level <= 1 && masterInfo.quotes?.lowTier) {
          quoteText = masterInfo.quotes.lowTier;
        } else if (assignedCount === 0 && masterInfo.quotes?.lowWorkers) {
          quoteText = masterInfo.quotes.lowWorkers;
        } else if ((res.wood < 20 || res.stone < 20 || res.iron < 15 || res.food < 15) && masterInfo.quotes?.lowResources) {
          quoteText = masterInfo.quotes.lowResources;
        } else if (masterInfo.quotes?.optimal) {
          quoteText = masterInfo.quotes.optimal;
        }
      } else {
        masterTitleText = t('building_window.guild_master_title', 'Zunftmeister');
        traitDef = {
          name: t('building_window.guild_master_trait', 'Zunft-Meisterschaft'),
          desc: t('building_window.guild_master_trait_desc', 'Meisterliche Koordination der Abläufe (+25% Werkstatt-Effizienz).'),
          bonus: '+25% Effizienz',
        };
        quoteText = t('building_window.guild_master_quote', '„Fleiß und Ausdauer haben sich bezahlt gemacht. Diese Werkstatt liefert beste Meisterqualität!“');
      }

      // Siedlungsmoral & Zustand der Zunft
      const mState = sm ? sm.getMoraleState() : { overall: 82, satiety: 100, rest: 80, safety: 75, hope: 70 };
      const mTier = sm ? sm.getMoraleTier() : { id: 'content', prodMul: 1.0, nameKey: 'settlement_morale.tier_content' };
      const moralPercent = mState.overall || 82;
      const moralLabel = t(mTier.nameKey, 'Zufrieden');
      const prodBonus = Math.round((mTier.prodMul - 1.0) * 100);
      const prodBonusStr = prodBonus > 0 ? ` (+${prodBonus}%)` : (prodBonus < 0 ? ` (${prodBonus}%)` : '');
      const statusGood = assignedCount > 0 && mTier.id !== 'riot' && mTier.id !== 'unhappy';

      // Meisterprägung & Tooltip vorbereiten
      let traitTag = null;
      if (traitDef) {
        traitTag = el('div', { class: 'bw-master-trait-tag' }, [
          el('span', { class: 'bw-master-trait-label' }, t('building_window.master_trait_label', 'Meisterprägung:')),
          el('span', { style: 'font-weight: 600;' }, traitDef.name),
          el('span', { class: 'bw-master-trait-bonus' }, `(${traitDef.bonus})`),
        ]);
        bindTooltip(traitTag, () => ({
          title: t('building_window.master_trait_tooltip_title', { name: traitDef.name }),
          desc: traitDef.desc || '',
          sub: t('building_window.master_trait_tooltip_bonus', { bonus: traitDef.bonus }),
        }));
      }

      const masterStatsWrap = el('div', { class: 'bw-master-stats' }, [
        el('div', { style: 'display: flex; align-items: baseline; gap: 6px;' }, [
          el('span', { class: 'bw-master-moral-label' }, t('building_window.morale_label', 'Moral:')),
          el('span', { class: 'bw-master-moral-val' }, `${moralPercent}% (${moralLabel}${prodBonusStr})`),
        ]),
        el('div', { class: 'bw-master-moral-bar' }, [
          el('div', {
            class: 'bw-master-moral-fill',
            style: `width: ${moralPercent}%; ${moralPercent < 70 ? 'background: linear-gradient(90deg, #d47b4b, #d49b4b);' : ''}`,
          }),
        ]),
        el('div', {
          class: `bw-master-status-tag ${statusGood ? 'bw-master-status-good' : 'bw-master-status-warn'}`,
        }, [
          el('span', { class: `bw-status-dot ${statusGood ? 'dot-good' : 'dot-warn'}` }),
          el('span', {}, statusGood
            ? t('building_window.status_in_operation', 'In Betrieb')
            : t('building_window.status_workers_needed', 'Gesellen benötigt')),
        ]),
      ]);

      bindTooltip(masterStatsWrap, () => ({
        title: `${t('settlement_morale.title', 'Siedlungsmoral')}: ${moralPercent}% · ${moralLabel}`,
        desc: `${t('settlement_morale.pillar_satiety', 'Sättigung')}: ${mState.satiety}%\n` +
              `${t('settlement_morale.pillar_rest', 'Erholung')}: ${mState.rest}%\n` +
              `${t('settlement_morale.pillar_safety', 'Sicherheit')}: ${mState.safety}%\n` +
              `${t('settlement_morale.pillar_hope', 'Hoffnung')}: ${mState.hope}%`,
        sub: t('settlement_morale.production_bonus', { val: prodBonusStr || '0%' }),
      }));

      const masterCard = el('div', { class: 'bw-master-card' }, [
        // Links: Porträt mit Goldrand & Meister-Abzeichen (ohne Emoji)
        el('div', { class: 'bw-master-portrait-wrap' }, [
          masterInfo.portrait
            ? el('img', { src: masterInfo.portrait, class: 'bw-master-portrait', alt: masterInfo.name })
            : el('div', { class: 'bw-master-portrait-placeholder' }, (masterInfo.name || 'M')[0]),
          el('span', { class: 'bw-master-badge' }, t('building_window.master_badge', 'MEISTER')),
        ]),

        // Mitte: Name, Hoftitel, Meister-Prägung, Zitat
        el('div', { class: 'bw-master-info' }, [
          el('div', { class: 'bw-master-head' }, [
            el('div', { class: 'bw-master-name' }, masterInfo.name),
            el('div', { class: 'bw-master-title' }, masterTitleText),
            traitTag,
          ]),
          el('div', { class: 'bw-master-quote' }, quoteText),
        ]),

        // Rechts: Werkstatt-Moral & Status-Anzeige
        masterStatsWrap,
      ]);

      this.bodyEl.appendChild(masterCard);

      // 0b. ZUNFT-MEISTERSTÜCK SHOWCASE
      const masterpiece = getMasterpieceForBuilding(def.id);
      const masterProg = masterId ? sm?.getWorkerProgress?.(masterId, def.id) : null;
      const isMasterpieceDone = (masterProg?.masterpieceStatus === 'completed') || (masterProg?.rank >= 3);
      if (masterpiece && isMasterpieceDone) {
        const mpText = getMasterpieceText(masterpiece);
        const mpCard = el('div', { class: 'bw-masterpiece-showcase' }, [
          el('div', { class: 'bw-mp-header' }, [
            el('span', { class: 'bw-mp-badge' }, t('building_window.masterpiece_showcase_title', 'Auszeichnung der Zunft')),
            el('span', { class: 'bw-mp-author' }, t('building_window.masterpiece_showcase_sub', { name: masterInfo.name })),
          ]),
          el('div', { class: 'bw-mp-title' }, mpText.name),
          el('div', { class: 'bw-mp-desc' }, mpText.desc),
          el('div', { class: 'bw-mp-quote' }, mpText.loreQuote),
          el('div', { class: 'bw-mp-perk' }, mpText.perk),
        ]);
        this.bodyEl.appendChild(mpCard);
      }
    }

    // ==========================================
    // 1. TÄTIGKEITEN & PRODUKTIONS-FOKUS (Kompakte Dropdown-Leiste)
    // ==========================================
    const focusSec = el('div', { class: 'bw-focus-sec' });
    const focusOptions = (BUILDING_FOCUS_DEFS && BUILDING_FOCUS_DEFS[def.id]) || [
      {
        id: 'standard',
        name: t('building_window.focus_standard_name', 'Standard-Betrieb'),
        desc: t('building_window.focus_standard_desc', 'Reguläre Produktion von Basisrohstoffen.'),
        yieldText: tierDef?.bonusText || t('building_window.focus_standard_yield', 'Basisertrag'),
      },
      {
        id: 'quality',
        name: t('building_window.focus_quality_name', 'Qualitäts-Arbeit'),
        desc: t('building_window.focus_quality_desc', 'Fokus auf verfeinerte Materialien und Kunsthandwerk.'),
        yieldText: t('building_window.focus_quality_yield', '+25% Goldertrag'),
      },
      {
        id: 'speed',
        name: t('building_window.focus_speed_name', 'Akkord-Arbeit'),
        desc: t('building_window.focus_speed_desc', 'Maximiert den Mengenausstoß der Werkstatt.'),
        yieldText: t('building_window.focus_speed_yield', '+30% Rohstoffmenge'),
      },
    ];
    const curFocusId = cfg.focus || 'standard';
    const curOpt = focusOptions.find((o) => o.id === curFocusId) || focusOptions[0];

    const selectEl = el('select', {
      class: 'bw-focus-select',
      onchange: (e) => {
        sm?.setBuildingFocus?.(def.id, e.target.value);
        G.audio?.play?.('ui_confirm');
        this._render();
      },
    });
    for (const opt of focusOptions) {
      const optEl = document.createElement('option');
      optEl.value = opt.id;
      optEl.textContent = opt.name;
      if (opt.id === curFocusId) optEl.selected = true;
      selectEl.appendChild(optEl);
    }

    const focusBar = el('div', { class: 'bw-focus-bar' }, [
      el('div', { class: 'bw-focus-selector-wrap' }, [
        el('label', { class: 'bw-focus-label' }, t('building_window.focus_label', 'Produktions-Fokus:')),
        selectEl,
      ]),
      el('div', { class: 'bw-focus-info-box' }, [
        el('div', { class: 'bw-focus-desc' }, curOpt.desc),
        el('div', { class: 'bw-focus-yield' }, curOpt.yieldText),
      ]),
    ]);
    focusSec.appendChild(focusBar);
    this.bodyEl.appendChild(focusSec);

    // ==========================================
    // 1b. BETRIEBSSICHERHEIT & ABWEHRWERT (Security & Defense)
    // ==========================================
    const tierScore = level * 2;
    let workerScore = 0;
    let masterScore = 0;
    if (cfg.workers && cfg.workers.length > 0) {
      for (const wId of cfg.workers) {
        const prog = sm?.getWorkerProgress?.(wId, def.id) || { rank: 0 };
        workerScore += ((prog.rank || 0) + 1);
        if (wId === masterId) {
          masterScore += 3;
        }
      }
    }
    const totalScore = tierScore + workerScore + masterScore;

    let ratingKey = 'building_window.security_level_low';
    let ratingClass = 'sec-low';
    if (totalScore >= 8) {
      ratingKey = 'building_window.security_level_high';
      ratingClass = 'sec-high';
    } else if (totalScore >= 5) {
      ratingKey = 'building_window.security_level_med';
      ratingClass = 'sec-med';
    } else if (totalScore >= 3) {
      ratingKey = 'building_window.security_level_fair';
      ratingClass = 'sec-fair';
    }

    const lastIncident = sm?.getLatestIncidentForBuilding?.(def.id);
    const incidentStatusText = lastIncident
      ? (lastIncident.success
          ? t('building_window.last_incident_defended', { name: lastIncident.incidentName })
          : t('building_window.last_incident_failed', { name: lastIncident.incidentName }))
      : t('building_window.last_incident_none', 'Keine Zwischenfälle verzeichnet');

    const shieldSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    shieldSvg.setAttribute('viewBox', '0 0 24 24');
    shieldSvg.setAttribute('class', 'bw-sec-shield');
    shieldSvg.setAttribute('fill', 'none');
    shieldSvg.setAttribute('stroke', 'currentColor');
    shieldSvg.setAttribute('stroke-width', '2');
    const shieldPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shieldPath.setAttribute('d', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z');
    shieldSvg.appendChild(shieldPath);

    const secBox = el('div', { class: 'bw-security-bar' }, [
      el('div', { class: 'bw-sec-left' }, [
        shieldSvg,
        el('div', { class: 'bw-sec-label-wrap' }, [
          el('div', { class: 'bw-sec-label' }, t('building_window.security_title', 'Betriebssicherheit')),
          el('div', { class: `bw-sec-rating ${ratingClass}` }, `${t('building_window.security_score', { score: totalScore })} · ${t(ratingKey)}`),
        ]),
      ]),
      el('div', { class: 'bw-sec-right' }, [
        el('div', { class: 'bw-sec-sublabel' }, t('building_window.last_incident_label', 'Letzter Vorfall:')),
        el('div', { class: `bw-sec-incident-val ${lastIncident ? (lastIncident.success ? 'good' : 'warn') : 'neutral'}` }, incidentStatusText),
      ]),
    ]);

    bindTooltip(secBox, () => ({
      title: t('building_window.security_tooltip_title', { score: totalScore }),
      desc: t('building_window.security_tooltip_desc', {
        tierScore,
        workerScore,
        masterScore,
      }),
      sub: t('building_window.security_tooltip_sub'),
    }));

    this.bodyEl.appendChild(secBox);

    // ==========================================
    // 2. ARBEITER & DORFBEWOHNER ZUWEISEN (Mit Filter-Umschalter)
    // ==========================================
    const workerSec = el('div', { class: 'bw-workers-sec' });
    const maxWorkers = Math.max(1, level);
    const workerTitle = el('div', { class: 'bw-section-title' }, [
      el('span', {}, t('building_window.workers_title', {
        cur: cfg.workers?.length || 0,
        max: maxWorkers,
      })),
      el('span', { style: 'font-size: 11.5px; color: #ffd87a;' }, t('building_window.workers_subtitle', 'Ertrag steigt mit Rang des Handwerkers (+20% bis +65%)')),
    ]);
    workerSec.appendChild(workerTitle);

    const workerWrap = el('div', { class: 'bw-workers-wrap' });

    // Linke Box: Zugewiesene Arbeiter
    const assignedBox = el('div', { class: 'bw-assigned-box' }, [
      el('div', { class: 'bw-box-heading' }, t('building_window.assigned_heading', 'Aktuell im Betrieb:')),
    ]);
    if (!cfg.workers || cfg.workers.length === 0) {
      assignedBox.appendChild(el('div', { class: 'bw-empty-hint' }, t('building_window.no_workers_assigned', 'Kein Handwerker zugewiesen.')));
    } else {
      for (const wId of cfg.workers) {
        const wInfo = TOWN_WORKERS[wId] || { name: wId, job: t('building_window.default_worker_job', 'Dorfbewohner'), bonus: t('building_window.default_worker_bonus', '+25% Ertrag') };
        const isNative = (wInfo.prefBuilding === def.id);
        const isMaster = (wId === masterId);
        const xpBlock = createWorkerXpBlock(sm, wId, wInfo, def.id, () => this._render());

        let masterAction;
        if (isMaster) {
          masterAction = el('span', { class: 'bw-worker-master-badge' }, t('building_window.worker_is_master', 'Meister'));
          bindTooltip(masterAction, () => ({
            title: t('building_window.worker_leads_workshop', { name: wInfo.name }),
            desc: t('building_window.worker_is_master_desc', 'Aktueller Meister dieses Betriebs. Seine Meisterprägung und Moral beeinflussen die gesamte Produktion.'),
          }));
        } else if (xpBlock.prog.rank >= 3) {
          masterAction = el('button', {
            class: 'bw-worker-btn bw-make-master-btn',
            onclick: () => {
              sm?.setBuildingMaster?.(def.id, wId);
              this._render();
            },
          }, t('building_window.make_master_btn', 'Zum Meister ernennen'));
          bindTooltip(masterAction, () => ({
            title: t('building_window.make_master_title', 'Zum Meister ernennen'),
            desc: t('building_window.make_master_desc', { name: wInfo.name }),
          }));
        } else {
          masterAction = el('button', {
            class: 'bw-worker-btn bw-make-master-btn',
            disabled: true,
            style: 'opacity: 0.45; cursor: not-allowed;',
          }, t('building_window.make_master_btn', 'Zum Meister ernennen'));
          bindTooltip(masterAction, () => ({
            title: t('building_window.make_master_req_title', 'Meister-Rang erforderlich'),
            desc: t('building_window.make_master_req_desc', {
              name: wInfo.name,
              curRank: xpBlock.rDef.name,
            }),
          }));
        }

        const unassignBtn = el('button', {
          class: 'bw-worker-btn',
          onclick: () => {
            sm?.unassignWorker?.(def.id, wId);
            G.audio?.play?.('ui_click');
            this._render();
          },
        }, t('building_window.unassign_btn', 'Abziehen'));

        const actionButtons = [xpBlock.promoteBtn, masterAction, unassignBtn].filter(Boolean);

        const jobText = isNative
          ? `${wInfo.job || t('building_window.default_worker_job', 'Dorfbewohner')} · `
          : `${t('building_window.cross_craft_label', 'Fachfremd')}: ${wInfo.job || t('building_window.default_worker_job', 'Dorfbewohner')} · `;

        const bonusText = isNative
          ? (wInfo.bonus || xpBlock.rDef.bonusText)
          : `${xpBlock.rDef.bonusText} (${xpBlock.rDef.name})`;

        const rowClass = `bw-worker-row ${xpBlock.isPromotable ? 'bw-promotable' : ''}`;
        assignedBox.appendChild(el('div', { class: rowClass }, [
          el('div', { class: 'bw-worker-info' }, [
            wInfo.portrait
              ? el('img', { src: wInfo.portrait, class: 'bw-worker-portrait', alt: wInfo.name })
              : el('div', { class: 'bw-worker-placeholder' }, (wInfo.name || 'H')[0]),
            el('div', {}, [
              el('div', { class: 'bw-worker-name' }, [
                wInfo.name,
                xpBlock.rankBadge,
              ]),
              el('div', { class: 'bw-worker-job' }, [
                jobText,
                el('span', { class: 'bw-worker-bonus' }, bonusText),
              ]),
              xpBlock.xpWrap,
            ]),
          ]),
          el('div', { style: 'display: flex; align-items: center; gap: 6px;' }, actionButtons),
        ]));
      }
    }
    workerWrap.appendChild(assignedBox);

    // Rechte Box: Verfügbare Handwerker mit Filter-Umschalter
    const isSpecialist = (wId, wInfo) => {
      return wInfo.prefBuilding === def.id || BUILDING_MASTER_DEFAULTS[def.id] === wId;
    };

    const isWorkerLocked = (wInfo, wId) => {
      return !!wInfo.questReq &&
        !(typeof G.quests?.state === 'function' && G.quests.state(wInfo.questReq) === 'done') &&
        !G.character?.flags?.[wInfo.questReq + 'Unlocked'] &&
        !G.character?.flags?.[wId + 'Rescued'];
    };

    const availableHead = el('div', { class: 'bw-available-head' }, [
      el('div', { class: 'bw-box-heading' }, t('building_window.available_heading', 'Bürger & Gesellen')),
      el('div', { class: 'bw-filter-pill-group' }, [
        el('button', {
          class: `bw-filter-btn ${this.workerFilter === 'specialists' ? 'active' : ''}`,
          onclick: () => {
            this.workerFilter = 'specialists';
            this._render();
          },
        }, t('building_window.filter_specialists', 'Nur Fachkräfte')),
        el('button', {
          class: `bw-filter-btn ${this.workerFilter === 'all' ? 'active' : ''}`,
          onclick: () => {
            this.workerFilter = 'all';
            this._render();
          },
        }, t('building_window.filter_all', 'Alle Bürger')),
      ]),
    ]);

    const availableBox = el('div', { class: 'bw-available-box' }, [availableHead]);
    const canAddMore = (cfg.workers?.length || 0) < maxWorkers;
    const allWorkers = Object.entries(TOWN_WORKERS);

    // Kandidaten filtern: Nur Arbeiter, die nicht bereits in diesem Gebäude eingeteilt sind
    let candidates = allWorkers.filter(([wId]) => {
      const curAssigned = sm?.getAssignedBuildingForWorker?.(wId);
      return curAssigned !== def.id;
    });

    const getWorkerSortScore = (id) => {
      const prog = sm?.getWorkerProgress?.(id, def.id) || { rank: 0, xp: 0 };
      const buildingScore = (prog.rank || 0) * 100000 + (prog.xp || 0);

      const allProgs = sm?.getState?.()?.workerProgress?.[id] || {};
      let totalXp = 0;
      for (const p of Object.values(allProgs)) {
        totalXp += ((p?.rank || 0) * 100000 + (p?.xp || 0));
      }
      return { buildingScore, totalXp };
    };

    const sortWorkerCandidates = (list) => {
      return list.sort(([idA, infoA], [idB, infoB]) => {
        // 1. Freigeschaltete vor gesperrten
        const lockA = isWorkerLocked(infoA, idA) ? 1 : 0;
        const lockB = isWorkerLocked(infoB, idB) ? 1 : 0;
        if (lockA !== lockB) return lockA - lockB;

        // 2. Höchste Erfahrung in DIESEM Gebäude zuerst (Rang & XP)
        const scoreA = getWorkerSortScore(idA);
        const scoreB = getWorkerSortScore(idB);
        if (scoreA.buildingScore !== scoreB.buildingScore) {
          return scoreB.buildingScore - scoreA.buildingScore;
        }

        // 3. Wenn in diesem Gebäude gleich: Gesamterfahrung über alle Berufe hinweg
        if (scoreA.totalXp !== scoreB.totalXp) {
          return scoreB.totalXp - scoreA.totalXp;
        }

        // 4. Fachkraft für dieses Gebäude bevorzugen
        const specA = isSpecialist(idA, infoA) ? 1 : 0;
        const specB = isSpecialist(idB, infoB) ? 1 : 0;
        if (specA !== specB) return specB - specA;

        // 5. Alphabetisch nach Name
        return (infoA.name || '').localeCompare(infoB.name || '');
      });
    };

    if (this.workerFilter === 'specialists') {
      candidates = candidates.filter(([wId, wInfo]) => isSpecialist(wId, wInfo));
      sortWorkerCandidates(candidates);
    } else {
      sortWorkerCandidates(candidates);
    }

    if (candidates.length === 0) {
      const emptyMsg = this.workerFilter === 'specialists'
        ? t('building_window.no_specialists_hint', 'Keine unbeschäftigten Fachkräfte verfügbar. Schalte auf „Alle Bürger“, um Hilfskräfte einzuteilen.')
        : t('building_window.no_workers_available', 'Keine weiteren Bürger in Emberwatch verfügbar.');
      availableBox.appendChild(el('div', { class: 'bw-empty-hint' }, emptyMsg));
    } else {
      for (const [wId, wInfo] of candidates) {
        const curAssigned = sm?.getAssignedBuildingForWorker?.(wId);
        const isQuestLocked = isWorkerLocked(wInfo, wId);
        const isSpec = isSpecialist(wId, wInfo);

        if (isQuestLocked) {
          const btnLocked = el('button', {
            class: 'bw-worker-btn bw-worker-btn-locked',
            disabled: true,
          }, t('building_window.locked_btn', 'Gesperrt'));

          const lockRow = el('div', { class: 'bw-worker-row bw-worker-locked-row' }, [
            el('div', { class: 'bw-worker-info' }, [
              el('div', { class: 'bw-worker-placeholder bw-worker-placeholder-locked' }, '✕'),
              el('div', {}, [
                el('div', { class: 'bw-worker-name', style: 'color: #baa48a;' }, [
                  wInfo.name,
                  isSpec
                    ? el('span', { class: 'bw-worker-badge bw-worker-badge-specialist' }, t('building_window.badge_specialist', 'Fachkraft'))
                    : el('span', { class: 'bw-worker-badge bw-worker-badge-aux' }, t('building_window.badge_auxiliary', 'Hilfskraft')),
                ]),
                el('div', { class: 'bw-worker-job', style: 'color: #ff9966; font-size: 10.5px;' }, t('building_window.locked_text', {
                  quest: wInfo.questTitle || wInfo.questReq,
                })),
              ]),
            ]),
            btnLocked,
          ]);
          bindTooltip(lockRow, () => ({
            title: t('building_window.locked_tooltip_title', 'Handwerker gesperrt'),
            desc: t('building_window.locked_tooltip_desc', {
              quest: wInfo.questTitle || wInfo.questReq,
              name: wInfo.name,
            }),
          }));
          availableBox.appendChild(lockRow);
        } else {
          // Freigeschalteter Bürger
          const xpBlock = createWorkerXpBlock(sm, wId, wInfo, def.id, () => this._render());

          let badgeEl;
          if (isSpec) {
            badgeEl = el('span', { class: 'bw-worker-badge bw-worker-badge-specialist' }, t('building_window.badge_specialist', 'Fachkraft'));
            bindTooltip(badgeEl, () => ({
              title: t('building_window.badge_specialist_tooltip_title', 'Qualifizierte Fachkraft'),
              desc: t('building_window.badge_specialist_tooltip_desc', 'Ausgebildet für diesen Betrieb. Schöpft den vollen Arbeits- und Meisterbonus aus.'),
            }));
          } else if (wInfo.prefBuilding) {
            badgeEl = el('span', { class: 'bw-worker-badge bw-worker-badge-aux' }, t('building_window.cross_craft_label', 'Fachfremd'));
            bindTooltip(badgeEl, () => ({
              title: t('building_window.cross_craft_tooltip_title', 'Fachfremder Arbeiter'),
              desc: t('building_window.cross_craft_tooltip_desc', { name: wInfo.name, job: wInfo.job || 'Handwerker' }),
            }));
          } else {
            badgeEl = el('span', { class: 'bw-worker-badge bw-worker-badge-aux' }, t('building_window.badge_auxiliary', 'Hilfskraft'));
            bindTooltip(badgeEl, () => ({
              title: t('building_window.badge_auxiliary_tooltip_title', 'Hilfskraft'),
              desc: t('building_window.badge_auxiliary_tooltip_desc', 'Allgemeiner Bürger. Hilft bei der Grundarbeit (+20% Basisertrag), ohne meisterliche Spezialisierung.'),
            }));
          }

          let jobText = '';
          if (curAssigned) {
            const curDef = BUILDING_DEFS.find((b) => b.id === curAssigned);
            const bName = curDef ? curDef.name : curAssigned;
            jobText = `${t('building_window.employed_elsewhere', { building: bName })} · `;
          } else if (isSpec) {
            jobText = `${wInfo.job || t('building_window.default_worker_job', 'Dorfbewohner')} · `;
          } else {
            jobText = `${t('building_window.cross_craft_label', 'Fachfremd')}: ${wInfo.job || t('building_window.default_worker_job', 'Dorfbewohner')} · `;
          }

          const bonusText = isSpec
            ? (wInfo.bonus || xpBlock.rDef.bonusText)
            : `${xpBlock.rDef.bonusText} (${xpBlock.rDef.name})`;

          const assignBtn = el('button', {
            class: 'bw-worker-btn',
            disabled: !canAddMore,
            onclick: () => {
              sm?.assignWorker?.(def.id, wId);
              G.audio?.play?.('ui_confirm');
              this._render();
            },
          }, t('building_window.assign_btn', 'Zuweisen'));

          const actionButtons = [xpBlock.promoteBtn, assignBtn].filter(Boolean);

          const rowClass = `bw-worker-row ${xpBlock.isPromotable ? 'bw-promotable' : ''}`;
          availableBox.appendChild(el('div', { class: rowClass }, [
            el('div', { class: 'bw-worker-info' }, [
              wInfo.portrait
                ? el('img', { src: wInfo.portrait, class: 'bw-worker-portrait', alt: wInfo.name })
                : el('div', { class: 'bw-worker-placeholder' }, (wInfo.name || 'H')[0]),
              el('div', {}, [
                el('div', { class: 'bw-worker-name' }, [
                  wInfo.name,
                  badgeEl,
                  xpBlock.rankBadge,
                ]),
                el('div', { class: 'bw-worker-job' }, [
                  jobText,
                  el('span', { class: 'bw-worker-bonus' }, bonusText),
                ]),
                xpBlock.xpWrap,
              ]),
            ]),
            el('div', { style: 'display: flex; align-items: center; gap: 6px;' }, actionButtons),
          ]));
        }
      }
    }

    workerWrap.appendChild(availableBox);
    workerSec.appendChild(workerWrap);
    this.bodyEl.appendChild(workerSec);

    // Spezial: Gestüt-Schnellzugriffe
    if (def.id === 'royal_stables') {
      const stablesQuickSec = el('div', { class: 'bw-stables-quick-sec' }, [
        el('div', {}, [
          el('div', { class: 'bw-stables-quick-title' }, t('building_window.stables_quick_title', 'Reitkunst, Satteltaschen & Zucht')),
          el('div', { class: 'bw-stables-quick-sub' }, t('building_window.stables_quick_sub', 'Reittiere satteln, Ausrüstung anpassen, Satteltaschen verwalten und Tiere kreuzen.')),
        ]),
        el('div', { style: 'display: flex; gap: 8px;' }, [
          el('button', {
            class: 'bw-stables-link-btn',
            onclick: () => {
              this.close();
              G.ui?.mountPanel?.open?.();
            },
          }, t('building_window.stables_mount_btn', 'Reittier & Sattel [H]')),
          el('button', {
            class: 'bw-stables-link-btn bw-stables-link-blue',
            onclick: () => {
              this.close();
              G.breeding?.open?.();
            },
          }, t('building_window.stables_bestiary_btn', 'Bestiarium [U]')),
        ]),
      ]);
      this.bodyEl.appendChild(stablesQuickSec);
    }

    // ==========================================
    // 3. FOOTER: AUSBAU (NUR WENN NOCH AUSBAUBAR)
    // ==========================================
    const nextTier = level < def.tiers.length ? def.tiers[level] : null;

    if (nextTier) {
      this.footerEl.style.display = 'flex';
      const canAfford = sm ? sm.canAfford(nextTier.cost) : false;

      const costParts = [];
      if (nextTier.cost.wood) costParts.push(`${nextTier.cost.wood} ${t('common.wood', 'Holz')}`);
      if (nextTier.cost.stone) costParts.push(`${nextTier.cost.stone} ${t('common.stone', 'Stein')}`);
      if (nextTier.cost.iron) costParts.push(`${nextTier.cost.iron} ${t('common.iron', 'Eisen')}`);
      if (nextTier.cost.essence) costParts.push(`${nextTier.cost.essence} ${t('common.essence', 'Essenz')}`);
      if (nextTier.cost.food) costParts.push(`${nextTier.cost.food} ${t('common.food', 'Nahrung')}`);
      if (nextTier.cost.gold) costParts.push(`${nextTier.cost.gold} ${t('common.gold', 'Gold')}`);

      const leftFoot = el('div', { class: 'bw-upgrade-wrap' }, [
        el('div', { style: 'font-size: 12px; color: #baa48a;' }, [
          el('span', {}, t('building_window.upgrade_req', 'Nächste Stufe erfordert: ')),
          el('b', { style: canAfford ? 'color: #ffd87a;' : 'color: #ff6666;' }, costParts.join(' · ')),
        ]),
      ]);

      const rightFoot = el('button', {
        class: 'bw-upgrade-btn',
        disabled: !canAfford,
        onclick: () => {
          this.close();
          sm?.buildOrUpgrade?.(def.id, false);
        },
      }, level === 0
        ? t('building_window.build_now', 'Gebäude jetzt errichten')
        : t('building_window.upgrade_to_level', { lvl: level + 1 }));

      bindTooltip(rightFoot, () => ({
        title: level === 0
          ? t('building_window.build_now', 'Gebäude jetzt errichten')
          : t('building_window.upgrade_to_level', { lvl: level + 1 }),
        desc: canAfford
          ? t('building_window.upgrade_tooltip_afford', 'Alle benötigten Rohstoffe sind in Emberwatch vorrätig. Klicke, um den Ausbau durchzuführen.')
          : t('building_window.upgrade_tooltip_missing', 'Es fehlen noch Rohstoffe für diesen Ausbau in der Siedlung.'),
      }));

      this.footerEl.appendChild(leftFoot);
      this.footerEl.appendChild(rightFoot);
    } else {
      // Wenn vollständig ausgebaut (3 Sterne): Footer komplett ausblenden für maximalen Platz!
      this.footerEl.style.display = 'none';
    }

    if (this.bodyEl && savedBodyScroll) {
      this.bodyEl.scrollTop = savedBodyScroll;
    }
    const newAvailableBox = this.bodyEl?.querySelector?.('.bw-available-box');
    if (newAvailableBox && savedAvailableScroll) {
      newAvailableBox.scrollTop = savedAvailableScroll;
    }
  }
}
