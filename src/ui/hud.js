// Combat HUD (ARCHITECTURE §15): Integrated Arcane Actionbar (forged obsidian & burnished gold),
// seamlessly embedded liquid Health & Mana channels, Hero Crest Medallion, Unified Consumables Dock
// (Health Potion + Mana Potion + Town Portal Scroll), 4–8 expandable priority Skill Slots (1–8, LMB/RMB hidden),
// Segmented XP Plinth, Buffs/Debuffs, Nameplates, Boss Bar, Kill Streak, Minimap & Full Map.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { getClass, SKILLS, SKILL_BY_ID } from '../data/classes.js';
import { CLASS_GROWTH } from '../data/progression.js';
import { keyLabel } from '../core/settings.js';
import { iconURL } from './icons.js';
import { SLOTS } from './hud/layout.js';
import { BuffBar } from './hud/buffs.js';
import { StreakBanner } from './hud/streak.js';
import { skillText } from './hud/skillText.js';
import { Nameplates } from './nameplates.js';
import { BossBar } from './bossBar.js';
import { MapSystem } from './map.js?v=2';
import { Minimap } from './minimap.js?v=4';
import { WorldMapUI } from './worldMap.js?v=4';
import { TravelModalUI } from './travelModal.js?v=3';
import { arcaneEffects } from './arcaneEffects.js';
import { SLOT_ACTIONS, SLOT_KEYS } from '../skills/skillSystem.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtCd = (s) => (s >= 10 ? String(Math.ceil(s)) : s >= 1 ? String(Math.ceil(s)) : s.toFixed(1));
const EL_COLOR = { fire: '#ff8a3a', frost: '#70ceff', lightning: '#c8a6ff', shadow: '#b57cff', physical: '#f0c97c' };

export class Hud {
  init() {
    arcaneEffects.init();
    loadCSS('hud', './src/ui/styles/hud.css?v=4');
    this.scale = 1;
    this.showsLevelUp = true;   // progression skips its fallback banner
    this.fakeBar = null;
    this.perf = { update: 0, overlay: 0, globes: 0 };
    this._fpsT = 0;

    // ------------------------------------------------------------------ Actionbar Chassis
    this.bar = el('div', { class: 'hud-bar' });
    this.chassis = el('div', { class: 'hud-bar-chassis ew-arcane-shell' });
    this.chassis.appendChild(el('div', { class: 'ew-shimmer-track' }));
    this.chassis.appendChild(el('span', { class: 'hud-wing left' }));
    this.chassis.appendChild(el('span', { class: 'hud-wing right' }));

    // ---- 1. Integrated Top Vital Wing: [Health Bar] [Hero Medallion] [Mana/Resource Bar]
    this.hpGaugeFill = el('div', { class: 'hud-vital-fill ew-liquid-fill hp-fill' });
    this.hpGaugeLabel = el('span', { class: 'hud-vital-text' });
    this.hpGaugeWrap = el('div', {
      id: 'hud-gauge-hp',
      class: 'hud-vital-channel hp-channel interactive',
      onclick: () => this.el.classList.toggle('nums'),
    },
      el('div', { class: 'hud-vital-track' }, this.hpGaugeFill),
      this.hpGaugeLabel
    );

    this.heroAvatar = el('img', {
      id: 'hud-hero-portrait',
      class: 'hud-hero-portrait',
      alt: 'Hero',
      draggable: false,
    });
    this.heroLevelEl = el('span', { class: 'hud-hero-lv', text: '1' });
    this.heroCrest = el('div', {
      class: 'hud-hero-crest interactive',
      title: G.t?.('hud.char_title') || 'Charakter & Ausrüstung [C]',
      onclick: () => G.ui?.toggle?.('character'),
    },
      el('div', { class: 'hud-hero-ring' }, this.heroAvatar),
      this.heroLevelEl
    );

    this.mpGaugeFill = el('div', { class: 'hud-vital-fill ew-liquid-fill mp-fill' });
    this.mpGaugeLabel = el('span', { class: 'hud-vital-text' });
    this.mpGaugeWrap = el('div', {
      id: 'hud-gauge-mp',
      class: 'hud-vital-channel mp-channel interactive',
      onclick: () => this.el.classList.toggle('nums'),
    },
      el('div', { class: 'hud-vital-track' }, this.mpGaugeFill),
      this.mpGaugeLabel
    );

    // Backward-compatibility references for test harnesses
    this.hpNum = this.hpGaugeLabel;
    this.resNum = this.mpGaugeLabel;
    this.hpHit = this.hpGaugeWrap;
    this.resHit = this.mpGaugeWrap;

    const vitalsRow = el('div', { class: 'hud-vitals-row' },
      this.hpGaugeWrap,
      this.heroCrest,
      this.mpGaugeWrap
    );

    // ---- 2. Action Row: [Unified Consumables Dock] | [4–8 Expandable Skill Slots]
    this.hpPot = this._makeConsumable('hp', 'potion', 'Q', () => {
      if (G.state === 'playing') G.player?.usePotion?.();
    });
    this.mpPot = this._makeConsumable('mp', 'manaPotion', 'E', () => {
      if (G.state === 'playing') G.player?.useManaPotion?.();
    });
    this.scrollSlotHost = el('div', { class: 'hud-scroll-host' });

    this.consumablesDock = el('div', { class: 'hud-consumables' },
      this.hpPot.el,
      this.mpPot.el,
      this.scrollSlotHost
    );

    this.skillsRow = el('div', { class: 'hud-skills-row' });
    this.slotNodes = [];
    for (let s = 0; s < 8; s++) {
      const barIdx = s + 2; // bar[2..9] = keys 1..8 (LMB/RMB intentionally hidden)
      this.slotNodes.push(this._makeSkillSlot(barIdx, s));
    }

    const actionRow = el('div', { class: 'hud-action-row' },
      this.consumablesDock,
      el('div', { class: 'hud-row-divider' }, el('span', { class: 'ew-gem-stud' })),
      this.skillsRow
    );

    // ---- 3. Integrated Segmented XP Plinth
    this.xpFillEl = el('div', { class: 'hud-xp-fill ew-liquid-fill' });
    const ticks = el('div', { class: 'hud-xp-ticks' });
    for (let i = 0; i < 9; i++) ticks.appendChild(el('span'));
    this.xpWrap = el('div', { class: 'hud-xp-plinth interactive' },
      el('div', { class: 'hud-xp-track' }, this.xpFillEl, ticks)
    );
    this.xpWrap.addEventListener('pointerenter', () => this._showXpTip());
    this.xpWrap.addEventListener('pointerleave', () => this._hideTip());

    this.chassis.append(vitalsRow, actionRow, this.xpWrap);
    this.bar.appendChild(this.chassis);

    this.fpsEl = el('div', { class: 'fps hidden' });
    this.lowEl = el('div', { id: 'hud-lowhp' });
    this.levelTitleEl = el('div', { class: 'lu-t', text: G.t?.('hud.levelup') || 'Stufenaufstieg' });
    this.levelEl = el('div', { id: 'hud-levelup' }, this.levelTitleEl, el('div', { class: 'lu-s' }), el('div', { class: 'lu-rule' }));
    this.levelEl.addEventListener('animationend', () => this.levelEl.classList.remove('show'));
    this.tipEl = el('div', { class: 'hud-tip hidden' });

    this.el = el('div', { id: 'hud', class: 'hidden' }, this.lowEl, this.bar, this.levelEl, this.fpsEl, this.tipEl);
    document.getElementById('ui').appendChild(this.el);

    // Buffs & Streak
    this.buffs = new BuffBar();
    this.buffs.mount(this.bar, this.el);
    this.streak = new StreakBanner();
    this.streak.mount(this.el);

    // Compatibility shim for skillbar references
    this._prevCds = new Float32Array(10);
    this._activeSlotCount = 0;
    this.skillbar = {
      entries: [],
      keys: SLOT_KEYS.slice(),
      sig: '',
      refreshKeys: () => this._refreshKeys(),
      warm: () => {},
      onXpGain: () => this._flashXp(),
    };

    // ---- map, minimap, worldmap, nameplates, boss bar
    this.map = new MapSystem();
    this.map.init();
    G.ui.map = this.map;
    this.worldMap = new WorldMapUI();
    this.worldMap.init();
    G.ui.worldMap = this.worldMap;
    this.travelModal = new TravelModalUI();
    this.travelModal.init();
    G.ui.travelModal = this.travelModal;
    this.minimap = new Minimap(this.map);
    this.minimap.mount(this.el);
    this.nameplates = new Nameplates();
    this.nameplates.init();
    G.ui.nameplates = this.nameplates;
    this.bossBar = new BossBar();
    this.bossBar.init();
    G.ui.bossBar = this.bossBar;
    this._wrapOverlay();

    // ---- events
    G.events.on('settings:changed', ({ key }) => { if (key === 'keybinds') this._refreshKeys(); });
    G.events.on('player:levelup', ({ level } = {}) => this.levelUp(level));
    G.events.on('player:xp', () => this._flashXp());
    G.events.on('skill:cast', ({ skillId }) => this._onSkillCast(skillId));
    G.events.on('potion:used', () => arcaneEffects.burst(this.hpPot.el, 'health', 5));
    G.events.on('manaPotion:used', () => arcaneEffects.burst(this.mpPot.el, 'mana', 5));
    G.events.on('skills:bar', () => this._refreshKeys());
    G.events.on('area:enter', () => this._refreshKeys());
    G.events.on('quality:changed', () => this.resize());
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this._refreshKeys();
    this.installDebug();
  }

  /** Measure the overlay draw (nameplates + damage numbers) for the perf budget. */
  _wrapOverlay() {
    const ov = G.ui.overlay;
    const draw = ov.draw.bind(ov);
    ov.draw = () => { const t0 = performance.now(); draw(); this.perf.overlay += (performance.now() - t0 - this.perf.overlay) * 0.1; };
  }

  show(on) {
    this.el.classList.toggle('hidden', !on);
    if (!on) this._hideTip();
  }

  // ------------------------------------------------------------------ DOM Builders
  _makeConsumable(kind, actionId, defaultKey, onClick) {
    const img = el('img', {
      class: 'hud-cons-img',
      src: iconURL(kind === 'hp' ? 'potion' : 'mana_potion', 64),
      alt: '',
      draggable: false,
    });
    const cdVeil = el('div', { class: 'hud-cd-veil' });
    const cdTxt = el('span', { class: 'hud-cd-txt' });
    const keyEl = el('i', { class: 'hud-key-pill', text: defaultKey });
    const countEl = el('b', { class: 'hud-cons-count', text: '0' });
    const node = el('button', {
      type: 'button',
      class: `hud-cons-slot cons-${kind} interactive`,
      onclick: (e) => { e.stopPropagation(); onClick(); },
    }, img, cdVeil, cdTxt, keyEl, countEl);

    node.addEventListener('pointerenter', () => this._showConsumableTip(kind, node));
    node.addEventListener('pointerleave', () => this._hideTip());

    return { kind, actionId, el: node, img, cdVeil, cdTxt, keyEl, countEl, lastCount: -1, lastCd: -1 };
  }

  _makeSkillSlot(barIdx, visualIdx) {
    const img = el('img', { class: 'hud-slot-img hidden', alt: '', draggable: false });
    const emptyRune = el('span', { class: 'hud-slot-empty' });
    const cdVeil = el('div', { class: 'hud-cd-veil' });
    const cdTxt = el('span', { class: 'hud-cd-txt' });
    const keyEl = el('i', { class: 'hud-key-pill', text: String(visualIdx + 1) });
    const lockEl = el('span', { class: 'hud-slot-lock hidden' });

    const node = el('button', {
      type: 'button',
      class: 'hud-slot interactive',
      dataset: { barIdx: String(barIdx) },
      onclick: (e) => {
        e.stopPropagation();
        if (G.state !== 'playing') return;
        const p = G.player;
        const pt = G.input?.groundValid ? G.input.ground : (p ? { x: p.pos.x + Math.sin(p.rot) * 3, z: p.pos.z + Math.cos(p.rot) * 3 } : null);
        G.skills?.cast?.(barIdx, pt, G.ui.hover);
      },
      oncontextmenu: (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (G.state === 'playing' && G.ui?.panels?.has('skills')) G.ui.open('skills', { slot: barIdx });
      },
    }, emptyRune, img, cdVeil, cdTxt, keyEl, lockEl);

    node.addEventListener('pointerenter', () => this._showSkillTip(barIdx, node));
    node.addEventListener('pointerleave', () => this._hideTip());

    this.skillsRow.appendChild(node);
    return {
      barIdx, visualIdx, el: node, img, emptyRune, cdVeil, cdTxt, keyEl, lockEl,
      lastId: null, lastCdKey: '', lastStateKey: '',
    };
  }

  _refreshKeys() {
    const kb = G.settings?.data?.keybinds || {};
    const fmt = (act, fb) => {
      const code = kb[act]?.[0];
      return code ? keyLabel(code) : fb;
    };
    this.hpPot.keyEl.textContent = fmt('potion', 'Q');
    this.mpPot.keyEl.textContent = fmt('manaPotion', 'E');
    for (const s of this.slotNodes) {
      const act = SLOT_ACTIONS[s.barIdx];
      s.keyEl.textContent = fmt(act, SLOT_KEYS[s.barIdx]);
    }
  }

  _onSkillCast(skillId) {
    if (!skillId) return;
    const bar = G.skills?.bar || [];
    for (const s of this.slotNodes) {
      if (bar[s.barIdx] === skillId && !s.el.classList.contains('hidden')) {
        const elCol = G.skills?.defs?.get(skillId)?.element || 'physical';
        s.el.classList.remove('cast-pulse');
        void s.el.offsetWidth;
        s.el.classList.add('cast-pulse');
        arcaneEffects.ring(s.el, elCol);
        break;
      }
    }
  }

  _flashXp() {
    this.xpWrap.classList.remove('xp-flash');
    void this.xpWrap.offsetWidth;
    this.xpWrap.classList.add('xp-flash');
    arcaneEffects.burst(this.xpWrap, 'gold', 4);
  }

  // ------------------------------------------------------------------ Tooltips
  _placeTip(anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    const tw = this.tipEl.offsetWidth || 240;
    const th = this.tipEl.offsetHeight || 90;
    const x = clamp(r.left + r.width * 0.5 - tw * 0.5, 10, window.innerWidth - tw - 10);
    const y = Math.max(10, r.top - th - 12);
    this.tipEl.style.left = `${Math.round(x)}px`;
    this.tipEl.style.top = `${Math.round(y)}px`;
  }

  _showSkillTip(barIdx, anchorEl) {
    const entries = this._getBarEntries();
    const e = entries[barIdx];
    const keyLbl = this.slotNodes[barIdx - 2]?.keyEl?.textContent || SLOT_KEYS[barIdx];
    if (!e || !e.id) {
      this.tipEl.innerHTML = `<div class="tt-name">Leerer Platz [${keyLbl}]</div><div class="tt-desc">Rechtsklick oder Taste <b>K</b> drücken, um eine Fertigkeit zuzuweisen.</div>`;
      this.tipEl.classList.remove('hidden');
      this._placeTip(anchorEl);
      return;
    }
    const def = G.skills?.defs?.get(e.id);
    const meta = SKILL_BY_ID[e.id] || {};
    const name = G.t?.(`skills.${e.id}.name`) || e.name || def?.name || meta.name || e.id;
    const desc = G.skills?.describe?.(e.id) || skillText(e.id) || '';
    const resLbl = e.costKind === 'mana' ? 'Mana' : e.costKind === 'essence' ? 'Essenz' : 'Wut';
    const costStr = e.cost > 0 ? `${e.cost} ${resLbl}${e.channel ? '/s' : ''}` : 'Keine Kosten';
    const cdVal = def ? G.skills._cdFor(def) : e.cdMax;
    const cdStr = cdVal > 0 ? `${cdVal >= 10 ? Math.round(cdVal) : +cdVal.toFixed(1)} s` : 'Sofort';
    const warn = e.locked ? `<div class="tt-warn">Ab Stufe ${e.unlock || '?'} freigeschaltet</div>` : (!e.affordable ? `<div class="tt-warn">Nicht genügend ${resLbl}</div>` : '');
    this.tipEl.innerHTML = `
      <div class="tt-head">
        <img src="${iconURL(e.icon || e.id, 64)}" alt="">
        <div>
          <div class="tt-name">${name}</div>
          <div class="tt-sub">Taste <b>${keyLbl}</b>${e.rank > 1 ? ` · Rang <b>${e.rank}</b>` : ''}</div>
        </div>
      </div>
      <div class="tt-line"><span>Kosten: <b>${costStr}</b></span><span>Abklingzeit: <b>${cdStr}</b></span></div>
      ${desc ? `<div class="tt-desc">${desc}</div>` : ''}
      ${warn}
    `;
    this.tipEl.classList.remove('hidden');
    this._placeTip(anchorEl);
  }

  _showConsumableTip(kind, anchorEl) {
    const p = G.player;
    const isHp = kind === 'hp';
    const count = isHp ? (p?.potions ?? 0) : (p?.manaPotions ?? 0);
    const max = isHp ? (p?.potionMax ?? 10) : (p?.manaPotionMax ?? 10);
    const keyLbl = isHp ? this.hpPot.keyEl.textContent : this.mpPot.keyEl.textContent;
    const title = isHp ? 'Heiltrank' : 'Manatrank';
    const desc = isHp ? 'Stellt sofort einen großen Teil deines Lebens wieder her.' : 'Stellt sofort Mana / arkanen Vorrat wieder her.';
    this.tipEl.innerHTML = `
      <div class="tt-name">${title} [${keyLbl}]</div>
      <div class="tt-line"><span>Vorrat</span><b>${count} / ${max}</b></div>
      <div class="tt-desc">${desc}</div>
    `;
    this.tipEl.classList.remove('hidden');
    this._placeTip(anchorEl);
  }

  _showXpTip() {
    const p = G.player;
    if (!p) return;
    const xp = Math.floor(p.xp || 0);
    const need = Math.max(1, Math.floor(p.xpNext || 100));
    const pct = ((xp / need) * 100).toFixed(1);
    this.tipEl.innerHTML = `
      <div class="tt-name">Erfahrung · Stufe ${p.level || 1}</div>
      <div class="tt-line"><span>Fortschritt</span><b>${xp.toLocaleString('de-DE')} / ${need.toLocaleString('de-DE')} (${pct}%)</b></div>
    `;
    this.tipEl.classList.remove('hidden');
    this._placeTip(this.xpWrap);
  }

  _hideTip() { this.tipEl.classList.add('hidden'); }

  // ------------------------------------------------------------------ Layout / Scale
  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    this.scale = clamp(Math.min(W / 1480, H / 832), 0.68, 1.25);
    document.documentElement.style.setProperty('--hud-s', this.scale.toFixed(4));
    this.k = this.scale * Math.min(window.devicePixelRatio || 1, 2);
    this.minimap?.resize(this.scale);
    this.bossBar?.resize(this.scale);
  }

  // ------------------------------------------------------------------ Banners
  levelUp(level) {
    const lv = level || G.player?.level || 1;
    const g = CLASS_GROWTH[G.player?.cls] || {};
    const gains = [];
    if (g.hp) gains.push(G.t?.('hud.gains_hp', { n: g.hp }) || `+${g.hp} Leben`);
    if (g.dmg) gains.push(G.t?.('hud.gains_dmg', { n: g.dmg }) || `+${g.dmg} Schaden`);
    if (g.armor) gains.push(G.t?.('hud.gains_armor', { n: g.armor }) || `+${g.armor} Rüstung`);
    if (this.levelTitleEl) this.levelTitleEl.textContent = G.t?.('hud.levelup') || 'Stufenaufstieg';
    const lvPrefix = G.t?.('common.level') || 'Stufe';
    this.levelEl.querySelector('.lu-s').textContent = lv > 1 && gains.length ? `${lvPrefix} ${lv} · ${gains.join(' · ')}` : `${lvPrefix} ${lv}`;
    this.levelEl.classList.remove('show');
    void this.levelEl.offsetWidth;
    this.levelEl.classList.add('show');
  }

  _getBarEntries() {
    if (this.fakeBar) return this.fakeBar() || [];
    return G.skills?.barInfo?.() || [];
  }

  _coverCheck(dt) {
    this._covT = (this._covT || 0) - dt;
    if (this._covT > 0) return;
    this._covT = 0.2;
    const ui = G.ui;
    let cover = false;
    const tgt = ['hud-minimap', 'hud-quests'].map((id) => document.getElementById(id)).filter(Boolean);
    if (ui && ui.stack && ui.stack.length && tgt.length) {
      const rs = tgt.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
      for (const id of ui.stack) {
        if (id === 'dev' || id === 'devWorkbench') continue;
        const pe = ui.panels.get(id)?.el;
        if (!pe) continue;
        const boxes = [pe, ...pe.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.width < window.innerWidth * 0.98);
        if (boxes.some((b) => rs.some((r) => b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top))) { cover = true; break; }
      }
    }
    if (cover !== this._covered) {
      this._covered = cover;
      for (const e of tgt) { e.style.transition = 'opacity .15s'; e.style.opacity = cover ? '0' : ''; e.style.visibility = cover ? 'hidden' : ''; }
    }
  }

  _stackBanners() {
    const ban = G.ui && G.ui.bannerEl;
    if (!ban) return;
    const vh = window.innerHeight || 900;
    const top = !ban.classList.contains('compact') ? vh * 0.16 : this.bossBar.visible ? 118 * (this.scale || 1) : vh * 0.08;
    const bt = `${Math.round(top)}px`;
    if (bt !== this._banTop) { this._banTop = bt; ban.style.top = bt; }
  }

  // ------------------------------------------------------------------ Frame Update
  update(realDt) {
    const t0 = performance.now();
    const st = G.state;
    const playing = (st === 'playing' || st === 'paused' || st === 'dead') && !G.buildMode?.active && !G.ui?.photo?.active;
    if (playing !== !this.el.classList.contains('hidden')) {
      this.show(playing);
      if (playing) this._refreshKeys();
    }

    const showFps = G.settings.get('showFps');
    if (showFps !== this._showFps) { this._showFps = showFps; this.fpsEl.classList.toggle('hidden', !showFps); }
    if (showFps) {
      this._fpsT -= realDt;
      if (this._fpsT <= 0) {
        this._fpsT = 0.25;
        const s = G.loop.stats;
        this.fpsEl.textContent = `${s.fps.toFixed(0)} fps · ${s.cpuTotal.toFixed(1)} ms · hud ${(this.perf.update + this.perf.overlay).toFixed(2)} ms`;
      }
    }

    this.bossBar.update(realDt);
    if (!playing) {
      this.nameplates.update(realDt);
      this._lowHealth(0);
      arcaneEffects.tick(realDt, false);
      this.perf.update += (performance.now() - t0 - this.perf.update) * 0.1;
      return;
    }

    const dt = Math.min(realDt, 0.1);
    const p = G.player;

    // Hero Portrait & Level
    if (this.heroAvatar) {
      const wantPortrait = G.character?.portrait || p?.portrait;
      if (wantPortrait && !this.heroAvatar.src.endsWith(wantPortrait)) this.heroAvatar.src = wantPortrait;
    }
    const lvStr = String(p?.level || G.character?.level || 1);
    if (lvStr !== this._lastLvStr) {
      this._lastLvStr = lvStr;
      this.heroLevelEl.textContent = lvStr;
    }

    // ---- Integrated Liquid Health & Mana Channels
    const tg = performance.now();
    const hpFrac = p && p.maxHp ? clamp(p.hp / p.maxHp, 0, 1) : 0;
    const kind = p?.resourceKind || getClass(p?.cls).resource.id;
    const rmax = p?.resourceMax || getClass(p?.cls).resource.max || 100;
    const rv = Number.isFinite(p?.resource) ? p.resource : (getClass(p?.cls).resource.start ?? 0);
    const resFrac = clamp(rv / rmax, 0, 1);

    const hpWidth = `${(hpFrac * 100).toFixed(1)}%`;
    if (hpWidth !== this._lastHpWidth) { this._lastHpWidth = hpWidth; this.hpGaugeFill.style.width = hpWidth; }
    const mpWidth = `${(resFrac * 100).toFixed(1)}%`;
    if (mpWidth !== this._lastMpWidth) { this._lastMpWidth = mpWidth; this.mpGaugeFill.style.width = mpWidth; }
    if (kind !== this._lastResKind) {
      this._lastResKind = kind;
      this.mpGaugeFill.className = `hud-vital-fill ew-liquid-fill mp-fill res-${kind}`;
      this.mpGaugeWrap.dataset.resKind = kind;
    }

    const low = clamp((0.35 - hpFrac) / 0.35, 0, 1) * (p?.alive === false ? 0 : 1);
    this.hpGaugeWrap.classList.toggle('low-pulse', low > 0.05);
    arcaneEffects.tick(dt, low > 0.05);
    this.perf.globes = +(performance.now() - tg).toFixed(2);
    this._gaugeNumbers(p, rv, rmax, kind);
    this._lowHealth(low);

    // ---- Unified Consumables (Health & Mana Potions; Scroll updates itself via ScrollHud)
    this._updateConsumable(this.hpPot, p?.potions ?? 0, p?.potionCd ?? 0, p?.potionCdMax ?? 8);
    this._updateConsumable(this.mpPot, p?.manaPotions ?? 0, p?.manaPotionCd ?? 0, p?.manaPotionCdMax ?? 8);

    // ---- Priority Skill Slots (4 base, expandable to 8 by progression)
    const unlockedSlots = this.fakeBar ? 4 : (G.skills?.unlockedBarSlots?.() || 4);
    if (unlockedSlots !== this._activeSlotCount) {
      this._activeSlotCount = unlockedSlots;
      this.bar.dataset.slots = String(unlockedSlots);
      for (let s = 0; s < 8; s++) {
        this.slotNodes[s].el.classList.toggle('hidden', s >= unlockedSlots);
      }
    }

    const entries = this._getBarEntries();
    this.skillbar.entries = entries;
    for (let s = 0; s < unlockedSlots; s++) {
      const slot = this.slotNodes[s];
      const e = entries[slot.barIdx] || { id: null };
      this._updateSkillSlot(slot, e);
    }

    // ---- XP Plinth
    const xpFrac = p && p.xpNext > 0 ? clamp((p.xp || 0) / p.xpNext, 0, 1) : 0;
    const xpW = `${(xpFrac * 100).toFixed(2)}%`;
    if (xpW !== this._lastXpW) { this._lastXpW = xpW; this.xpFillEl.style.width = xpW; }

    // ---- Buffs, Streak, Banners, Map, Minimap, Nameplates
    this._buffT = (this._buffT || 0) - realDt;
    if (this._buffT <= 0) { this._buffT = 1 / 15; this.buffs.update(); }
    this.streak.update(dt);
    const stTop = this.bossBar.visible ? `${Math.round(118 * this.scale)}px` : '12vh';
    if (stTop !== this._stTop) { this._stTop = stTop; this.el.style.setProperty('--streak-top', stTop); }
    this._stackBanners();
    this._coverCheck(realDt);
    this.map.update(realDt);
    this.minimap.update(realDt);
    this.nameplates.update(realDt);
    if (G.input.pressed('map') && st === 'playing') { G.input.consume('map'); this.map.toggle(); }
    this.perf.update += (performance.now() - t0 - this.perf.update) * 0.1;
  }

  _updateConsumable(c, count, cd, cdMax) {
    if (count !== c.lastCount) {
      c.lastCount = count;
      c.countEl.textContent = String(count);
      c.el.classList.toggle('empty', count <= 0);
    }
    const cdQ = cd > 0.05 ? Math.round(cd * 10) : 0;
    if (cdQ !== c.lastCd) {
      c.lastCd = cdQ;
      if (cdQ > 0 && cdMax > 0) {
        const deg = Math.min(360, (cd / cdMax) * 360);
        c.cdVeil.style.background = `conic-gradient(rgba(6, 5, 4, 0.76) ${deg.toFixed(1)}deg, transparent 0)`;
        c.cdTxt.textContent = fmtCd(cd);
      } else {
        c.cdVeil.style.background = 'none';
        c.cdTxt.textContent = '';
      }
    }
  }

  _updateSkillSlot(slot, e) {
    const id = e.id || null;
    if (id !== slot.lastId) {
      slot.lastId = id;
      if (id) {
        slot.img.src = iconURL(e.icon || id, 64);
        slot.img.classList.remove('hidden');
        slot.emptyRune.classList.add('hidden');
        slot.el.style.setProperty('--slot-el', EL_COLOR[e.element] || '#f0c97c');
      } else {
        slot.img.classList.add('hidden');
        slot.emptyRune.classList.remove('hidden');
      }
    }

    const prevCd = this._prevCds[slot.barIdx];
    const curCd = e.cd || 0;
    if (prevCd > 0.05 && curCd <= 0.01 && id && !e.locked) {
      slot.el.classList.remove('ready-flash');
      void slot.el.offsetWidth;
      slot.el.classList.add('ready-flash');
      arcaneEffects.burst(slot.el, e.element || 'gold', 5);
    }
    this._prevCds[slot.barIdx] = curCd;

    const cdQ = curCd > 0.05 ? Math.round(curCd * 10) : 0;
    const cdKey = `${cdQ}|${Math.round((e.cdMax || 0) * 10)}`;
    if (cdKey !== slot.lastCdKey) {
      slot.lastCdKey = cdKey;
      if (cdQ > 0 && e.cdMax > 0 && !e.locked) {
        const deg = Math.min(360, (curCd / e.cdMax) * 360);
        slot.cdVeil.style.background = `conic-gradient(rgba(6, 5, 4, 0.76) ${deg.toFixed(1)}deg, transparent 0)`;
        slot.cdTxt.textContent = fmtCd(curCd);
      } else {
        slot.cdVeil.style.background = 'none';
        slot.cdTxt.textContent = '';
      }
    }

    const stateKey = `${!!id}|${!!e.locked}|${!!e.affordable}|${!!e.active}|${e.unlock || 0}`;
    if (stateKey !== slot.lastStateKey) {
      slot.lastStateKey = stateKey;
      slot.el.classList.toggle('is-empty', !id);
      slot.el.classList.toggle('is-locked', !!e.locked);
      slot.el.classList.toggle('is-unaffordable', !!id && !e.locked && e.affordable === false);
      slot.el.classList.toggle('is-active', !!e.active);
      if (e.locked && e.unlock) {
        slot.lockEl.textContent = `LV ${e.unlock}`;
        slot.lockEl.classList.remove('hidden');
      } else {
        slot.lockEl.classList.add('hidden');
      }
    }
  }

  _gaugeNumbers(p, rv, rmax, kind) {
    if (!p) return;
    const hpCur = Math.ceil(Math.max(0, p.hp));
    const hpMax = Math.round(p.maxHp);
    const hpTxt = `${hpCur} / ${hpMax}`;
    if (hpTxt !== this._hpTxt) {
      this._hpTxt = hpTxt;
      this.hpGaugeLabel.textContent = hpTxt;
    }
    const resCur = Math.floor(Math.max(0, rv));
    const resMax = Math.round(rmax);
    const resTxt = `${resCur} / ${resMax}`;
    if (resTxt !== this._resTxt) {
      this._resTxt = resTxt;
      this.mpGaugeLabel.textContent = resTxt;
    }
  }

  _globeNumbers(p, rv, rmax, kind) { this._gaugeNumbers(p, rv, rmax, kind); }

  _lowHealth(k) {
    if (typeof G.fx?.lowHealth === 'function') {
      if (this._lowCss !== 0) { this._lowCss = 0; this.lowEl.style.opacity = '0'; }
      return;
    }
    const q = Math.round(k * 20) / 20;
    if (q !== this._lowCss) { this._lowCss = q; this.lowEl.style.opacity = String(q); }
  }

  // ------------------------------------------------------------------ Debug API
  installDebug() {
    const hud = this;
    const demoBar = (cls) => {
      const ids = (SKILLS[cls] || SKILLS.ironclad).map((s) => s.id);
      const cds = [0, 8, 12, 18, 30, 45];
      const offs = [0, 2, 9, 4, 22, 0];
      const t0 = performance.now() / 1000;
      return () => {
        const t = performance.now() / 1000 - t0;
        return ids.slice(0, 6).map((id, i) => {
          const cdMax = cds[i];
          const cyc = cdMax ? (t + offs[i]) % (cdMax + 1.5) : 0;
          const cd = cdMax ? Math.max(0, cdMax - cyc) : 0;
          return { slot: SLOT_KEYS[i], id, icon: id, element: SKILL_BY_ID[id]?.element || 'fire', cd, cdMax, cost: [0, 15, 25, 30, 20, 60][i], affordable: i !== 3, active: i === 2 && (t % 4) < 2, locked: i === 5, unlock: 12 };
        });
      };
    };
    G.debug.hud = {
      fakeBar(spec = true) {
        if (!spec) hud.fakeBar = null;
        else if (Array.isArray(spec)) hud.fakeBar = () => spec;
        else if (typeof spec === 'function') hud.fakeBar = spec;
        else hud.fakeBar = demoBar(G.player?.cls || 'ironclad');
        return !!hud.fakeBar;
      },
      setHp(frac) { const p = G.player; p.hp = Math.max(1, p.maxHp * frac); return p.hp; },
      setResource(frac) { const p = G.player; if (p.resourceMax) p.resource = p.resourceMax * frac; else p.resource = 100 * frac; return p.resource; },
      streak(n = 30, { rate = 40, end = false, bonus = 0 } = {}) {
        let i = 0;
        return new Promise((res) => {
          const tick = () => {
            i++; G.events.emit('killstreak', { count: i });
            if (i < n) setTimeout(tick, 1000 / rate);
            else { if (end) setTimeout(() => G.events.emit('killstreak:end', { count: n, bonus }), 400); res(i); }
          };
          tick();
        });
      },
      levelUp(level) { hud.levelUp(level); },
      boss(name = 'Corvin Thale', title = 'der Fadenzieher', pct = 0.72, phase = 1) { G.ui.bossBar.show({ name, title, phases: [0.6, 0.25] }); G.ui.bossBar.set(pct, phase); return true; },
      dummies(n = 8, r = 6) {
        const p = G.player.pos;
        const ranks = ['normal', 'champion', 'rare', 'normal', 'miniboss', 'normal', 'normal', 'champion'];
        const names = ['Grimskull the Unbroken', 'Vexmaw the Ember Shafts', 'Dornmahd, the Field-Reaper'];
        const affs = [['fast', 'vampiric'], ['frozenAura', 'moltenTrail', 'teleporting'], []];
        const out = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
          const rank = ranks[i % ranks.length];
          let d = G.debug.spawnDummy ? G.debug.spawnDummy(x, z, { hp: 500, rank }) : null;
          if (!d) { d = { id: 'hudDummy' + i, kind: 'monster', faction: 'enemy', type: 'ghoul', pos: { x, y: 0, z }, radius: 0.5, height: 1.9, hp: 500, maxHp: 500, alive: true, rank }; hud.nameplates.extra.push(d); }
          if (rank !== 'normal') {
            const k = rank === 'champion' ? 0 : rank === 'rare' ? 1 : 2;
            d.elite = { rank, name: names[k], affixes: affs[k] };
            if (rank === 'miniboss') d.elite.name = names[2];
          }
          d.hp = d.maxHp * (i % 3 === 0 ? 1 : 0.35 + 0.6 * ((i * 37) % 10) / 10);
          out.push(d);
        }
        return out.length;
      },
      clearDummies() { hud.nameplates.extra.length = 0; G.debug.clearDummies?.(); },
      revealMap() { G.ui.map.revealAll(); return true; },
      info() {
        return {
          perf: { update: +hud.perf.update.toFixed(3), overlay: +hud.perf.overlay.toFixed(3), globes: +hud.perf.globes.toFixed(3) },
          scale: hud.scale, hover: G.ui.hover ? (G.ui.hover.elite?.name || G.ui.hover.type || G.ui.hover.id) : null,
          plates: { ...hud.nameplates.stats }, explored: +G.ui.map.exploredFraction().toFixed(3), mapKey: G.ui.map.current?.key || null,
          mapBuildMs: +(G.ui.map.buildMs || 0).toFixed(1), mapDrawMs: +(G.ui.map.drawMs || 0).toFixed(2), boss: G.ui.bossBar.visible, streak: hud.streak.state,
          slots: hud.skillbar.entries.map((e) => e.id), keys: hud.skillbar.keys.slice(),
        };
      },
    };
    const addDev = () => {
      if (!G.dev || hud._devDone) return;
      hud._devDone = true;
      const S = G.dev.addSection('HUD');
      G.dev.addButton(S, 'Demo skill bar', () => G.debug.hud.fakeBar(!hud.fakeBar));
      G.dev.addButton(S, 'Streak ×60', () => G.debug.hud.streak(60, { end: true, bonus: 480 }));
      G.dev.addButton(S, 'Boss bar', () => (G.ui.bossBar.visible ? G.ui.bossBar.hide() : G.debug.hud.boss()));
      G.dev.addButton(S, 'Level-up banner', () => hud.levelUp(G.player.level));
      G.dev.addButton(S, 'Reveal map', () => G.debug.hud.revealMap());
      G.dev.addButton(S, 'Nameplate dummies', () => G.debug.hud.dummies(8));
      G.dev.addInfo(S, () => { const i = G.debug.hud.info(); return `hud ${i.perf.update} ms · overlay ${i.perf.overlay} ms · globes ${i.perf.globes} ms\nplates ${i.plates.drawn}/${i.plates.actors} · hover ${i.hover || '-'} · explored ${(i.explored * 100).toFixed(0)}%`; });
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) window.requestIdleCallback(addDev, { timeout: 1000 });
    else setTimeout(addDev, 120);
    G.events.on('game:ready', addDev);
  }
}

export const HUD_SLOTS = SLOTS;
