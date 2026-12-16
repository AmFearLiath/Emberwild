// Kampf-HUD (ARCHITECTURE §15): die Aktionsleiste wächst aus dem Boden – ein flacher Sockel aus Eisen, Leder und Bronze,
// unten von Wurzeln gehalten. Leben und Mana fließen als zwei Flügel im oberen Rand, die sich im Wappen in der Mitte
// treffen (Stufe, Erfahrungsring); darunter Tränke und Rolle, dann die 4–8 Fertigkeitsplätze (Tasten 1–8) als Mittelpunkt.
// Alle Teile stammen aus dem arkanen UI-Kit (src/ui/kit/). Dazu Buffs, Namensschilder, Bossleiste, Serie, Karten.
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
import { gauge, slot, medallion, roots, runeStrip, divider, uiEffects } from './kit/index.js';
import { SLOT_ACTIONS, SLOT_KEYS } from '../skills/skillSystem.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EL_COLOR = { fire: '#ff8a3a', frost: '#70ceff', lightning: '#c8a6ff', shadow: '#b57cff', physical: '#f0c97c', poison: '#9be36a' };
const T = (k, p, fb) => G.t?.(`arcane_hud.${k}`, p) ?? fb;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (n) => Number(n || 0).toLocaleString(G.i18n?.getLocale?.() === 'en' ? 'en-US' : 'de-DE');

export class Hud {
  init() {
    arcaneEffects.init();
    loadCSS('hud', './src/ui/styles/hud.css?v=10');
    this.scale = 1;
    this.showsLevelUp = true;   // progression skips its fallback banner
    this.fakeBar = null;
    this.perf = { update: 0, overlay: 0, globes: 0 };
    this._fpsT = 0;

    // ------------------------------------------------------------------ Aktionsleiste
    this.bar = el('div', { class: 'hud-bar' });
    this.plinth = el('div', { class: 'ewk-bar' });
    this.plinth.append(
      roots({
        w: 780, h: 112, from: 'bottom', seed: 23, knots: 4, tone: 'ember', wrapCls: 'ewk-bar-roots',
        anchors: [
          { x: 120, y: 106, a: -174, len: 118, w: 10, depth: 2 }, { x: 126, y: 96, a: -132, len: 74, w: 7, depth: 2 },
          { x: 132, y: 110, a: 168, len: 64, w: 6, depth: 1 },
          { x: 660, y: 106, a: -6, len: 118, w: 10, depth: 2 }, { x: 654, y: 96, a: -48, len: 74, w: 7, depth: 2 },
          { x: 648, y: 110, a: 12, len: 64, w: 6, depth: 1 },
        ],
      }),
      el('div', { class: 'ewk-bar-skin' }),
      roots({
        w: 600, h: 70, from: 'bottom', seed: 41, knots: 2, tone: 'ember', wrapCls: 'ewk-bar-vines',
        anchors: [
          { x: 14, y: 70, a: -72, len: 46, w: 4.5, depth: 2 }, { x: 30, y: 70, a: -100, len: 30, w: 3, depth: 1 },
          { x: 586, y: 70, a: -108, len: 46, w: 4.5, depth: 2 }, { x: 570, y: 70, a: -80, len: 30, w: 3, depth: 1 },
        ],
      }),
    );

    // ---- Rand: [Leben ←] (Wappen) [→ Mana]
    this.hpG = gauge({ kind: 'hp', anchor: 'right', cls: 'ewk-bar-hp interactive' });
    this.mpG = gauge({ kind: 'mp', anchor: 'left', cls: 'ewk-bar-mp interactive' });
    this.hpG.el.id = 'hud-gauge-hp';
    this.mpG.el.id = 'hud-gauge-mp';
    this.hpG.el.addEventListener('pointerenter', () => this._showVitalTip('hp', this.hpG.el));
    this.mpG.el.addEventListener('pointerenter', () => this._showVitalTip('mp', this.mpG.el));
    for (const g of [this.hpG, this.mpG]) g.el.addEventListener('pointerleave', () => this._hideTip());
    this.heroLevelEl = el('span', { class: 'ewk-bar-lv', text: '1' });
    this.crest = medallion({
      size: 'md', runes: 10, seed: 4, cls: 'ewk-bar-crest interactive', content: this.heroLevelEl,
      onClick: () => G.ui?.toggle?.('character'),
    });
    this.crest.el.addEventListener('pointerenter', () => this._showXpTip());
    this.crest.el.addEventListener('pointerleave', () => this._hideTip());
    const rim = el('div', { class: 'ewk-bar-rim' },
      el('div', { class: 'ewk-bar-wing l' }, this.hpG.el),
      this.crest.el,
      el('div', { class: 'ewk-bar-wing r' }, this.mpG.el));

    // Rückwärtskompatibel für Testwerkzeuge
    this.hpNum = this.hpG.txt; this.resNum = this.mpG.txt; this.hpHit = this.hpG.el; this.resHit = this.mpG.el;

    // ---- Körper: Tränke + Rolle | 8 Fertigkeitsplätze
    this.hpPot = this._makeConsumable('hp', () => { if (G.state === 'playing') G.player?.usePotion?.(); });
    this.mpPot = this._makeConsumable('mp', () => { if (G.state === 'playing') G.player?.useManaPotion?.(); });
    this.scrollSlotHost = el('div', { class: 'hud-scroll-host' });
    this.consumablesDock = el('div', { class: 'ewk-bar-cons' }, this.hpPot.el, this.mpPot.el, this.scrollSlotHost);
    this.skillsRow = el('div', { class: 'ewk-bar-skills' });
    this.slots = [];
    for (let s = 0; s < 8; s++) this.slots.push(this._makeSkillSlot(s + 2, s));   // bar[2..9] = Tasten 1..8
    this.slotNodes = this.slots;
    const body = el('div', { class: 'ewk-bar-body' }, this.consumablesDock, divider('ewk-bar-div'), this.skillsRow);

    // ---- Erfahrung: Haarlinie am Fuß (Ring am Wappen zeigt dasselbe)
    this.xpG = gauge({ kind: 'xp', anchor: 'left', label: false, cls: 'ewk-bar-xp interactive' });
    this.xpWrap = this.xpG.el;
    this.xpWrap.addEventListener('pointerenter', () => this._showXpTip(this.xpWrap));
    this.xpWrap.addEventListener('pointerleave', () => this._hideTip());

    this.plinth.append(rim, body, this.xpG.el, runeStrip(14, 31, 'ewk-bar-runes'));
    uiEffects.motes(this.plinth, 6, 'ember');
    this.bar.appendChild(this.plinth);

    this.fpsEl = el('div', { class: 'fps hidden' });
    this.lowEl = el('div', { id: 'hud-lowhp' });
    this.levelTitleEl = el('div', { class: 'lu-t', text: G.t?.('hud.levelup') || 'Stufenaufstieg' });
    this.levelEl = el('div', { id: 'hud-levelup' }, el('div', { class: 'lu-rays' }), el('div', { class: 'lu-k' }), this.levelTitleEl, el('div', { class: 'lu-s' }));
    this.levelEl.addEventListener('animationend', (e) => { if (e.target === this.levelEl) this.levelEl.classList.remove('show'); });
    this.tipEl = el('div', { class: 'hud-tip hidden' });

    this.el = el('div', { id: 'hud', class: 'hidden' }, this.lowEl, this.bar, this.levelEl, this.fpsEl, this.tipEl);
    document.getElementById('ui').appendChild(this.el);

    // Buffs & Serie
    this.buffs = new BuffBar();
    this.buffs.mount(this.bar, this.el);
    this.streak = new StreakBanner();
    this.streak.mount(this.el);

    // Schnittstelle der alten Fertigkeitsleiste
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

    // ---- Karten, Namensschilder, Bossleiste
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

    // ---- Ereignisse
    G.events.on('settings:changed', ({ key }) => {
      if (key === 'keybinds') this._refreshKeys();
      if (key === 'hudScale') this.resize();
      if (key === 'showMinimap' || key === 'showQuestTracker' || key === 'showNameplates' || key === 'uiAnimations') this._applyHudPrefs();
    });
    this._applyHudPrefs();
    G.events.on('player:levelup', ({ level } = {}) => this.levelUp(level));
    G.events.on('player:xp', () => this._flashXp());
    G.events.on('skill:cast', ({ skillId }) => this._onSkillCast(skillId));
    G.events.on('skills:bar', () => this._refreshKeys());
    G.events.on('area:enter', () => this._refreshKeys());
    G.events.on('quality:changed', () => this.resize());
    G.events.on('locale:changed', () => { this.levelTitleEl.textContent = G.t?.('hud.levelup') || 'Stufenaufstieg'; this._hideTip(); });
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this._refreshKeys();
    this.installDebug();
  }

  /** Misst das Zeichnen der Überlagerung (Namensschilder + Schadenszahlen) fürs Leistungsbudget. */
  _wrapOverlay() {
    const ov = G.ui.overlay;
    const draw = ov.draw.bind(ov);
    ov.draw = () => { const t0 = performance.now(); draw(); this.perf.overlay += (performance.now() - t0 - this.perf.overlay) * 0.1; };
  }

  show(on) {
    const was = !this.el.classList.contains('hidden');
    this.el.classList.toggle('hidden', !on);
    if (!on) this._hideTip();
    if (on && !was) {
      // die Leiste wächst sauber aus dem Boden (eigene Klasse ewk-bar-rise, ohne Kollision mit .ewk-rise aus kit.css)
      this.bar.classList.remove('ewk-bar-rise');
      void this.bar.offsetWidth;
      this.bar.classList.add('ewk-bar-rise');
      clearTimeout(this._riseT);
      this._riseT = setTimeout(() => this.bar.classList.remove('ewk-bar-rise'), 1600);
    }
  }

  // ------------------------------------------------------------------ Bausteine
  _makeConsumable(kind, onClick) {
    const s = slot({ size: 'cons', round: true, key: kind === 'hp' ? 'Q' : 'E', cls: `cons-${kind}`, onClick });
    s.icon(iconURL(kind === 'hp' ? 'potion' : 'mana_potion', 64));
    s.el.addEventListener('pointerenter', () => this._showConsumableTip(kind, s.el));
    s.el.addEventListener('pointerleave', () => this._hideTip());
    return Object.assign(s, { kind });
  }

  _makeSkillSlot(barIdx, visualIdx) {
    const s = slot({
      size: 'skill', key: String(visualIdx + 1), rune: visualIdx * 3 + 1, cls: 'hud-slot',
      onClick: () => {
        if (G.state !== 'playing') return;
        const p = G.player;
        const pt = G.input?.groundValid ? G.input.ground : (p ? { x: p.pos.x + Math.sin(p.rot) * 3, z: p.pos.z + Math.cos(p.rot) * 3 } : null);
        G.skills?.cast?.(barIdx, pt, G.ui.hover);
      },
      onContext: () => { if (G.state === 'playing' && G.ui?.panels?.has('skills')) G.ui.open('skills', { slot: barIdx }); },
    });
    s.el.dataset.barIdx = String(barIdx);
    s.el.style.setProperty('--i', String(visualIdx));
    s.el.addEventListener('pointerenter', () => this._showSkillTip(barIdx, s.el));
    s.el.addEventListener('pointerleave', () => this._hideTip());
    this.skillsRow.appendChild(s.el);
    return Object.assign(s, { barIdx, visualIdx, lastId: undefined });
  }

  _refreshKeys() {
    const kb = G.settings?.data?.keybinds || {};
    const fmt = (act, fb) => { const code = kb[act]?.[0]; return code ? keyLabel(code) : fb; };
    this.hpPot.key(fmt('potion', 'Q'));
    this.mpPot.key(fmt('manaPotion', 'E'));
    for (const s of this.slots) s.key(fmt(SLOT_ACTIONS[s.barIdx], SLOT_KEYS[s.barIdx]));
  }

  _onSkillCast(skillId) {
    if (!skillId) return;
    const bar = G.skills?.bar || [];
    for (const s of this.slots) {
      if (bar[s.barIdx] === skillId && !s.el.classList.contains('hidden')) {
        s.flash('cast');
        uiEffects.ring(s.el, G.skills?.defs?.get(skillId)?.element || 'physical');
        break;
      }
    }
  }

  _flashXp() {
    this.xpWrap.classList.remove('xp-flash');
    void this.xpWrap.offsetWidth;
    this.xpWrap.classList.add('xp-flash');
  }

  // ------------------------------------------------------------------ Tooltips
  _placeTip(anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    const tw = this.tipEl.offsetWidth || 240;
    const th = this.tipEl.offsetHeight || 90;
    const x = clamp(r.left + r.width * 0.5 - tw * 0.5, 10, window.innerWidth - tw - 10);
    const y = Math.max(10, r.top - th - 14);
    this.tipEl.style.left = `${Math.round(x)}px`;
    this.tipEl.style.top = `${Math.round(y)}px`;
  }

  _tip(html, anchor) {
    this.tipEl.innerHTML = html;
    this.tipEl.classList.remove('hidden');
    this._placeTip(anchor);
  }

  _resName(kind) {
    return kind === 'essence' ? (G.t?.('hud.essence') || 'Essenz') : kind === 'rage' ? (G.t?.('hud.rage') || 'Glut') : (G.t?.('hud.mana') || 'Mana');
  }

  _showSkillTip(barIdx, anchorEl) {
    const e = this._getBarEntries()[barIdx];
    const keyLbl = this.slots[barIdx - 2]?.keyEl?.textContent || SLOT_KEYS[barIdx];
    if (!e || !e.id) {
      this._tip(`<div class="tt-name">${esc(T('empty_slot', { key: keyLbl }, `Leerer Platz [${keyLbl}]`))}</div>`
        + `<div class="tt-desc">${T('empty_hint', null, 'Rechtsklick oder <b>K</b>, um eine Fertigkeit zuzuweisen.')}</div>`, anchorEl);
      return;
    }
    const def = G.skills?.defs?.get(e.id);
    const meta = SKILL_BY_ID[e.id] || {};
    const name = G.t?.(`skills.${e.id}.name`) || e.name || def?.name || meta.name || e.id;
    const desc = G.skills?.describe?.(e.id) || skillText(e.id) || '';
    const resLbl = this._resName(e.costKind);
    const costStr = e.cost > 0 ? `${e.cost} ${resLbl}${e.channel ? '/s' : ''}` : T('no_cost', null, 'Keine Kosten');
    const cdVal = def ? G.skills._cdFor(def) : e.cdMax;
    const cdStr = cdVal > 0 ? `${cdVal >= 10 ? Math.round(cdVal) : +cdVal.toFixed(1)} s` : T('instant', null, 'Sofort');
    const warn = e.locked ? T('unlock_at', { n: e.unlock || '?' }, `Ab Stufe ${e.unlock || '?'} freigeschaltet`)
      : (e.affordable === false ? T('not_enough', { res: resLbl }, `Nicht genügend ${resLbl}`) : '');
    const rank = e.rank > 1 ? ` · ${T('rank', null, 'Rang')} <b>${e.rank}</b>` : '';
    this._tip(`
      <div class="tt-head">
        <img src="${iconURL(e.icon || e.id, 64)}" alt="">
        <div><div class="tt-name">${esc(name)}</div><div class="tt-sub">${T('key', null, 'Taste')} <b>${esc(keyLbl)}</b>${rank}</div></div>
      </div>
      <div class="tt-line"><span>${T('cost', null, 'Kosten')}: <b>${esc(costStr)}</b></span><span>${T('cooldown', null, 'Abklingzeit')}: <b>${esc(cdStr)}</b></span></div>
      ${desc ? `<div class="tt-desc">${desc}</div>` : ''}
      ${warn ? `<div class="tt-warn">${esc(warn)}</div>` : ''}`, anchorEl);
  }

  _showConsumableTip(kind, anchorEl) {
    const p = G.player;
    const isHp = kind === 'hp';
    const count = isHp ? (p?.potions ?? 0) : (p?.manaPotions ?? 0);
    const max = isHp ? (p?.potionMax ?? 10) : (p?.manaPotionMax ?? 10);
    const keyLbl = (isHp ? this.hpPot : this.mpPot).keyEl.textContent;
    const title = isHp ? T('hp_potion', null, 'Heiltrank') : T('mp_potion', null, 'Manatrank');
    const desc = isHp ? T('hp_potion_desc', null, 'Stellt sofort einen großen Teil deines Lebens wieder her.') : T('mp_potion_desc', null, 'Stellt sofort Mana wieder her.');
    this._tip(`<div class="tt-name">${esc(title)} [${esc(keyLbl)}]</div>
      <div class="tt-line"><span>${T('supply', null, 'Vorrat')}</span><b>${count} / ${max}</b></div>
      <div class="tt-desc">${esc(desc)}</div>`, anchorEl);
  }

  _showVitalTip(kind, anchorEl) {
    const p = G.player;
    if (!p) return;
    const isHp = kind === 'hp';
    const rk = p.resourceKind || getClass(p.cls).resource.id;
    const name = isHp ? (G.t?.('hud.health') || 'Leben') : this._resName(rk);
    const cur = isHp ? Math.ceil(Math.max(0, p.hp)) : Math.floor(Math.max(0, p.resource || 0));
    const max = isHp ? Math.round(p.maxHp) : Math.round(p.resourceMax || getClass(p.cls).resource.max || 100);
    this._tip(`<div class="tt-name">${esc(name)}</div><div class="tt-line"><span>${esc(name)}</span><b>${nf(cur)} / ${nf(max)}</b></div>`, anchorEl);
  }

  _showXpTip(anchor) {
    const p = G.player;
    if (!p) return;
    const xp = Math.floor(p.xp || 0);
    const need = Math.max(1, Math.floor(p.xpNext || 100));
    const pct = ((xp / need) * 100).toFixed(1);
    this._tip(`<div class="tt-name">${esc(T('xp_title', { n: p.level || 1 }, `Erfahrung · Stufe ${p.level || 1}`))}</div>
      <div class="tt-line"><span>${T('progress', null, 'Fortschritt')}</span><b>${nf(xp)} / ${nf(need)} (${pct}%)</b></div>
      <div class="tt-desc">${esc(T('crest_tip', null, 'Klick: Charakter & Ausrüstung [C]'))}</div>`, anchor || this.crest.el);
  }

  _hideTip() { this.tipEl.classList.add('hidden'); }

  _applyHudPrefs() {
    const s = G.settings;
    if (!s) return;
    document.body.classList.toggle('ew-hide-minimap', s.get('showMinimap') === false);
    document.body.classList.toggle('ew-hide-quests', s.get('showQuestTracker') === false);
    document.body.classList.toggle('ew-reduced-motion', s.get('uiAnimations') === false);
    if (this.nameplates) this.nameplates.enabled = s.get('showNameplates') !== false;
  }

  // ------------------------------------------------------------------ Maß
  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    const userScale = clamp(Number(G.settings?.get?.('hudScale') ?? 1) || 1, 0.75, 1.3);
    this.scale = clamp(Math.min(W / 1480, H / 832) * userScale, 0.62, 1.38);
    document.documentElement.style.setProperty('--hud-s', this.scale.toFixed(4));
    this.k = this.scale * Math.min(window.devicePixelRatio || 1, 2);
    this.minimap?.resize(this.scale);
    this.bossBar?.resize(this.scale);
  }

  // ------------------------------------------------------------------ Einblendungen
  levelUp(level) {
    const lv = level || G.player?.level || 1;
    const g = CLASS_GROWTH[G.player?.cls] || {};
    const gains = [];
    if (g.hp) gains.push(G.t?.('hud.gains_life', { n: g.hp }) || `+${g.hp} Leben`);
    if (g.dmg) gains.push(G.t?.('hud.gains_dmg', { n: g.dmg }) || `+${g.dmg} Schaden`);
    if (g.armor) gains.push(G.t?.('hud.gains_armor', { n: g.armor }) || `+${g.armor} Rüstung`);
    this.levelTitleEl.textContent = G.t?.('hud.levelup') || 'Stufenaufstieg';
    const lvPrefix = G.t?.('common.level') || 'Stufe';
    this.levelEl.querySelector('.lu-k').textContent = `${lvPrefix} ${lv}`;
    this.levelEl.querySelector('.lu-s').textContent = lv > 1 && gains.length ? gains.join(' · ') : '';
    this.levelEl.classList.remove('show');
    void this.levelEl.offsetWidth;
    this.levelEl.classList.add('show');
    // solange der Aufstieg gefeiert wird, wartet der Herold (siehe herald.js) und tritt zurück
    this.levelUntil = performance.now() + 3600;
    document.body.classList.add('ew-levelup');
    clearTimeout(this._luTimer);
    this._luTimer = setTimeout(() => document.body.classList.remove('ew-levelup'), 3600);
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

  // ------------------------------------------------------------------ Bild für Bild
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
      uiEffects.tick(realDt, false);
      this.perf.update += (performance.now() - t0 - this.perf.update) * 0.1;
      return;
    }

    const dt = Math.min(realDt, 0.1);
    const p = G.player;

    // Stufe im Wappen
    const lvStr = String(p?.level || G.character?.level || 1);
    if (lvStr !== this._lastLvStr) { this._lastLvStr = lvStr; this.heroLevelEl.textContent = lvStr; }

    // ---- Leben & Mana (Flügel im Rand)
    const tg = performance.now();
    const cls = getClass(p?.cls);
    const hpFrac = p && p.maxHp ? clamp(p.hp / p.maxHp, 0, 1) : 0;
    const kind = p?.resourceKind || cls.resource.id;
    const rmax = p?.resourceMax || cls.resource.max || 100;
    const rv = Number.isFinite(p?.resource) ? p.resource : (cls.resource.start ?? 0);
    if (kind !== this._lastResKind) {
      this._lastResKind = kind;
      this.mpG.kind(kind === 'rage' ? 'rage' : kind === 'essence' ? 'essence' : 'mp');
      this.mpG.el.dataset.resKind = kind;
    }
    this.hpG.set(hpFrac, p ? `${nf(Math.ceil(Math.max(0, p.hp)))} / ${nf(Math.round(p.maxHp))}` : '');
    this.mpG.set(clamp(rv / rmax, 0, 1), `${nf(Math.floor(Math.max(0, rv)))} / ${nf(Math.round(rmax))}`);
    const low = clamp((0.35 - hpFrac) / 0.35, 0, 1) * (p?.alive === false ? 0 : 1);
    this.hpG.low(low > 0.05);
    uiEffects.tick(dt, low > 0.05);
    this.perf.globes = +(performance.now() - tg).toFixed(2);
    this._lowHealth(low);

    // ---- Tränke (die Rolle aktualisiert sich selbst über ScrollHud)
    this._updateConsumable(this.hpPot, p?.potions ?? 0, p?.potionCd ?? 0, p?.potionCdMax ?? 8);
    this._updateConsumable(this.mpPot, p?.manaPotions ?? 0, p?.manaPotionCd ?? 0, p?.manaPotionCdMax ?? 8);

    // ---- Fertigkeitsplätze (4 zu Beginn, mit dem Fortschritt bis 8)
    const unlockedSlots = this.fakeBar ? 8 : (G.skills?.unlockedBarSlots?.() || 4);
    if (unlockedSlots !== this._activeSlotCount) {
      this._activeSlotCount = unlockedSlots;
      this.bar.dataset.slots = String(unlockedSlots);
      for (let s = 0; s < 8; s++) this.slots[s].el.classList.toggle('hidden', s >= unlockedSlots);
    }
    const entries = this._getBarEntries();
    this.skillbar.entries = entries;
    for (let s = 0; s < unlockedSlots; s++) {
      const sl = this.slots[s];
      this._updateSkillSlot(sl, entries[sl.barIdx] || { id: null });
    }

    // ---- Erfahrung
    const xpFrac = p && p.xpNext > 0 ? clamp((p.xp || 0) / p.xpNext, 0, 1) : 0;
    this.xpG.set(xpFrac);
    this.crest.ring(xpFrac);

    // ---- Buffs, Serie, Einblendungen, Karten, Namensschilder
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
    c.count(count);
    c.cooldown(cd, cdMax);
  }

  _updateSkillSlot(s, e) {
    const id = e.id || null;
    if (id !== s.lastId) {
      s.lastId = id;
      s.icon(id ? iconURL(e.icon || id, 64) : '');
    }
    const prev = this._prevCds[s.barIdx];
    const cur = e.cd || 0;
    this._prevCds[s.barIdx] = cur;
    s.cooldown(e.locked ? 0 : cur, e.cdMax || 0);
    if (prev > 0.05 && cur <= 0.01 && id && !e.locked) uiEffects.play('skillReady', { el: s.el, color: e.element || 'gold' });
    s.state({
      locked: !!e.locked, unaffordable: !!id && e.affordable === false, active: !!e.active,
      color: id ? (EL_COLOR[e.element] || '#f0c97c') : '', lock: e.locked && e.unlock ? `LV ${e.unlock}` : '',
    });
  }

  _lowHealth(k) {
    if (typeof G.fx?.lowHealth === 'function') {
      if (this._lowCss !== 0) { this._lowCss = 0; this.lowEl.style.opacity = '0'; }
      return;
    }
    const q = Math.round(k * 20) / 20;
    if (q !== this._lowCss) { this._lowCss = q; this.lowEl.style.opacity = String(q); }
  }

  // ------------------------------------------------------------------ Prüfwerkzeuge
  installDebug() {
    const hud = this;
    const demoBar = (cls) => {
      const ids = (SKILLS[cls] || SKILLS.ironclad).map((s) => s.id);
      const cds = [0, 8, 12, 18, 30, 45, 6, 20, 10, 0];
      const offs = [0, 2, 9, 4, 22, 0, 1, 5, 3, 0];
      const t0 = performance.now() / 1000;
      return () => {
        const t = performance.now() / 1000 - t0;
        return ids.slice(0, 10).map((id, i) => {
          const cdMax = cds[i];
          const cyc = cdMax ? (t + offs[i]) % (cdMax + 1.5) : 0;
          const cd = cdMax ? Math.max(0, cdMax - cyc) : 0;
          return { slot: SLOT_KEYS[i], id, icon: id, element: SKILL_BY_ID[id]?.element || 'fire', cd, cdMax, cost: [0, 15, 25, 30, 20, 60, 10, 10, 10, 10][i], affordable: i !== 5, active: i === 4 && (t % 4) < 2, locked: i === 9, unlock: 12 };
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
      levelUp(level) { hud.levelUp(level); uiEffects.play('levelUp'); },
      rise() { hud.show(false); requestAnimationFrame(() => hud.show(true)); },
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
          slots: hud.skillbar.entries.map((e) => e.id), keys: hud.skillbar.keys.slice(), fxNodes: uiEffects.nodes,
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
      G.dev.addButton(S, 'Level-up banner', () => G.debug.hud.levelUp(G.player.level));
      G.dev.addButton(S, 'Reveal map', () => G.debug.hud.revealMap());
      G.dev.addButton(S, 'Nameplate dummies', () => G.debug.hud.dummies(8));
      for (const n of ['eventStart', 'eventEnd', 'resourceGain', 'heal', 'hurt']) G.dev.addButton(S, `FX ${n}`, () => G.debug.uiFx?.(n));
      G.dev.addInfo(S, () => { const i = G.debug.hud.info(); return `hud ${i.perf.update} ms · overlay ${i.perf.overlay} ms · globes ${i.perf.globes} ms · fx ${i.fxNodes}\nplates ${i.plates.drawn}/${i.plates.actors} · hover ${i.hover || '-'} · explored ${(i.explored * 100).toFixed(0)}%`; });
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) window.requestIdleCallback(addDev, { timeout: 1000 });
    else setTimeout(addDev, 120);
    G.events.on('game:ready', addDev);
  }
}

export const HUD_SLOTS = SLOTS;
