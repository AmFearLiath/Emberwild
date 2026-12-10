// HUD (Brief #41, #48, #54, #98–#100): wrought-iron bottom bar with animated life / resource globes, 6-slot skill bar,
// potion socket, segmented XP bar and buff row; kill-streak + level-up banners; low-life edge pulse; minimap + Tab map;
// nameplates (G.ui.hover); boss bar. Module map:
//   hud/layout.js   design constants          hud/frame.js    static iron art (drawn once per resize)
//   hud/globes.js   liquid globes             hud/skillbar.js slots, potion, xp, tooltips
//   hud/buffs.js    buff / status row         hud/streak.js   kill-streak banner
//   hud/areaMap.js  map image + fog of war    minimap.js / map.js / nameplates.js / bossBar.js / icons.js
// Performance: the bar's static layers are cached canvases; only the globe layer redraws every frame, the skill layer
// redraws when something visible changes; DOM text is touched only on change; nameplates / numbers share #overlay2d.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { getClass, SKILLS } from '../data/classes.js';
import { CLASS_GROWTH } from '../data/progression.js';
import { BAR, GLOBE, PLATE, SLOTS } from './hud/layout.js';
import { drawBack, drawFront, drawFiligree, drawLowHealthAura } from './hud/frame.js';
import { Globe } from './hud/globes.js';
import { SkillBar } from './hud/skillbar.js';
import { BuffBar } from './hud/buffs.js';
import { StreakBanner } from './hud/streak.js';
import { Nameplates } from './nameplates.js';
import { BossBar } from './bossBar.js';
import { MapSystem } from './map.js?v=2';
import { Minimap } from './minimap.js?v=2';
import { WorldMapUI } from './worldMap.js?v=2';
import { TravelModalUI } from './travelModal.js?v=2';


const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Hud {
  init() {
    loadCSS('hud', './src/ui/styles/hud.css?v=2');
    this.scale = 1;
    this.showsLevelUp = true;   // progression skips its fallback banner
    this.fakeBar = null;
    this.perf = { update: 0, overlay: 0, globes: 0 };
    this._fpsT = 0;

    // ---- bottom bar
    this.layers = {};
    const mk = (name, cls) => (this.layers[name] = el('canvas', { class: cls || name }));
    this.bar = el('div', { class: 'hud-bar' }, mk('back'), mk('globes'), mk('skills'), mk('front'), mk('glow', 'glow'));
    // click blockers: the plate is UI (no world click / move under the bar)
    this.bar.appendChild(el('div', { class: 'hud-block interactive', style: { left: `${PLATE.x0}px`, top: `${PLATE.top}px`, width: `${PLATE.x1 - PLATE.x0}px`, height: `${BAR.H - PLATE.top}px` } }));

    // Sleek Health (Red) and Mana/Resource (Blue) Gauge Lines above top border, divided by center spire
    this.hpGaugeFill = el('div', { class: 'hud-gauge-fill hp-fill', style: 'width: 100%;' });
    this.hpGaugeLabel = el('div', { class: 'hud-gauge-num' });
    this.hpGaugeWrap = el('div', {
      class: 'hud-gauge-wrap hp-wrap interactive',
      id: 'hud-gauge-hp',
      title: G.t?.('hud.health') || 'Lebensenergie'
    }, this.hpGaugeFill, this.hpGaugeLabel);

    this.mpGaugeFill = el('div', { class: 'hud-gauge-fill mp-fill', style: 'width: 100%;' });
    this.mpGaugeLabel = el('div', { class: 'hud-gauge-num' });
    this.mpGaugeWrap = el('div', {
      class: 'hud-gauge-wrap mp-wrap interactive',
      id: 'hud-gauge-mp',
      title: G.t?.('hud.mana') || 'Mana & Zauberenergie'
    }, this.mpGaugeFill, this.mpGaugeLabel);

    // Backward-compatibility references for test harnesses
    this.hpNum = this.hpGaugeLabel;
    this.resNum = this.mpGaugeLabel;
    this.hpHit = this.hpGaugeWrap;
    this.resHit = this.mpGaugeWrap;

    this.heroAvatar = el('img', {
      class: 'hud-hero-portrait interactive',
      id: 'hud-hero-portrait',
      alt: 'Hero',
      title: G.t?.('hud.char_title') || 'Charakter & Ausrüstung [C]',
      onclick: () => G.ui?.toggle?.('character')
    });
    this.bar.append(this.hpGaugeWrap, this.mpGaugeWrap, this.heroAvatar);
    this.fpsEl = el('div', { class: 'fps hidden' });
    this.lowEl = el('div', { id: 'hud-lowhp' });
    this.levelTitleEl = el('div', { class: 'lu-t', text: G.t?.('hud.levelup') || 'Level Up' });
    this.levelEl = el('div', { id: 'hud-levelup' }, this.levelTitleEl, el('div', { class: 'lu-s' }), el('div', { class: 'lu-rule' }));
    this.levelEl.addEventListener('animationend', () => this.levelEl.classList.remove('show'));
    this.el = el('div', { id: 'hud', class: 'hidden' }, this.lowEl, this.bar, this.levelEl, this.fpsEl);
    document.getElementById('ui').appendChild(this.el);

    this.hp = new Globe('hp', 'health');
    this.res = new Globe('res', 'rage');
    this.skillbar = new SkillBar(this);
    this.skillbar.mount(this.bar, this.el);
    this.buffs = new BuffBar();
    this.buffs.mount(this.bar, this.el);
    this.streak = new StreakBanner();
    this.streak.mount(this.el);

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
    G.events.on('settings:changed', ({ key }) => { if (key === 'keybinds') this.skillbar.refreshKeys(); });
    G.events.on('player:levelup', ({ level } = {}) => this.levelUp(level));
    G.events.on('player:xp', () => this.skillbar.onXpGain());
    // first-use warm-up of the bar's lazy canvas paths, under the loading screen (carry, pass 3)
    G.events.on('area:enter', () => { if (G.character) { try { this.skillbar.warm(this.k); } catch (e) { console.warn('[hud] warm', e); } } });
    G.events.on('quality:changed', () => this.resize());
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.installDebug();
  }

  /** Measure the overlay draw (nameplates + damage numbers) for the perf budget. */
  _wrapOverlay() {
    const ov = G.ui.overlay;
    const draw = ov.draw.bind(ov);
    ov.draw = () => { const t0 = performance.now(); draw(); this.perf.overlay += (performance.now() - t0 - this.perf.overlay) * 0.1; };
  }

  show(on) { this.el.classList.toggle('hidden', !on); }

  // ---------------------------------------------------------------------------------------------- layout
  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    this.scale = clamp(Math.min(W / 1480, H / 832), 0.62, 1.4);
    document.documentElement.style.setProperty('--hud-s', this.scale.toFixed(4));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = this.k = this.scale * dpr;
    for (const c of Object.values(this.layers)) { c.width = Math.round(BAR.W * k); c.height = Math.round(BAR.H * k); }
    const draw = (name, fn) => { const ctx = this.layers[name].getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, BAR.W, BAR.H); fn(ctx); };
    draw('back', drawBack);
    draw('front', (c) => drawFront(c, this._frontKind || 'rage'));
    draw('glow', drawFiligree);
    this.hp._grad = null; this.res._grad = null;
    this.skillbar.sig = '';
    this.minimap?.resize(this.scale);
    this.bossBar?.resize(this.scale);
  }

  // ---------------------------------------------------------------------------------------------- banners
  levelUp(level) {
    const lv = level || G.player?.level || 1;
    // what the level actually gave (class growth table): no promise of systems that are not in the game yet
    const g = CLASS_GROWTH[G.player?.cls] || CLASS_GROWTH.ironclad;
    const lifeTxt = G.t?.('hud.gains_life', { n: g.life }) || `+${g.life} life`;
    const dmgTxt = G.t?.('hud.gains_dmg', { n: g.dmgPct }) || `+${g.dmgPct}% damage`;
    const gains = [lifeTxt, dmgTxt];
    if (g.armor) gains.push(G.t?.('hud.gains_armor', { n: g.armor }) || `+${g.armor} armour`);
    if (this.levelTitleEl) this.levelTitleEl.textContent = G.t?.('hud.levelup') || 'Level Up';
    const lvPrefix = G.t?.('common.level') || 'Level';
    this.levelEl.querySelector('.lu-s').textContent = lv > 1 ? `${lvPrefix} ${lv} · ${gains.join(' · ')}` : `${lvPrefix} ${lv}`;
    this.levelEl.classList.remove('show');
    void this.levelEl.offsetWidth;
    this.levelEl.classList.add('show');
  }

  /**
   * Top-centre banners never overlap: kill streak (top) → area banner → Level Up stack downward when they show at the
   * same time (an area entry right after a level-up, debug level jumps).
   */
  /** fix round: an open panel that overlaps the minimap / quest tracker hides them (they were clipped at the panel edge). */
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
        if (id === 'dev') continue;
        const pe = ui.panels.get(id)?.el;
        if (!pe) continue;
        // the panel's visible frame: its first child for full-screen wrappers, else the element itself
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
    const s = this.scale || 1;
    const streakOn = false;   // the streak lives at the upper-left now: nothing at top-centre has to stack under it
    const bannerOn = ban.classList.contains('show');
    const streakTop = this.bossBar.visible ? 118 * s : vh * 0.09;
    let streakBottom = streakTop + 112 * s;                   // word + number + timer + bonus line
    // measured while it shows (a ×900 WORLDBURNER streak with its bonus line is taller than the nominal box)
    if (streakOn && this.levelEl.classList.contains('show')) {
      const r = this.streak.el.getBoundingClientRect();
      if (r.height > 0) streakBottom = Math.max(streakBottom, r.bottom);
    }
    let bannerTop = vh * 0.17;
    // compact banners (rift guardian / rift complete) sit high — under the boss bar or near the top — so the loot and
    // portal labels around the hero stay readable
    if (ban.classList.contains('compact')) bannerTop = this.bossBar.visible ? 122 * s : vh * 0.075;
    if (streakOn) bannerTop = Math.max(bannerTop, streakBottom + 8);
    const bannerBottom = bannerTop + 100;                      // title + subtitle + rule
    // the Level Up banner never drops into the band around the hero (he stands at ~40 % of the screen height): it sits
    // under the streak banner, and an area banner showing at the same time yields to it (fades) instead of pushing it down
    let lvTop = this.bossBar.visible ? 118 * s : vh * 0.055;   // above the pack (was 15 vh, right over the enemies up-screen)
    if (streakOn) lvTop = Math.max(lvTop, streakBottom + 10);
    lvTop = Math.min(lvTop, vh * 0.25);
    const lvOn = this.levelEl.classList.contains('show');
    const yieldBan = bannerOn && lvOn;
    if (yieldBan !== this._banYield) { this._banYield = yieldBan; ban.style.opacity = yieldBan ? '0' : ''; ban.style.transition = 'opacity .3s'; }
    const bt = `${Math.round(bannerTop)}px`, lt = `${Math.round(lvTop)}px`;
    if (bt !== this._banTop) { this._banTop = bt; ban.style.top = bt; }
    if (lt !== this._lvTop) { this._lvTop = lt; this.levelEl.style.top = lt; }
  }

  // ---------------------------------------------------------------------------------------------- frame
  update(realDt) {
    const t0 = performance.now();
    const st = G.state;
    const playing = (st === 'playing' || st === 'paused' || st === 'dead') && !G.buildMode?.active;
    if (playing !== !this.el.classList.contains('hidden')) { this.show(playing); if (playing) { this.skillbar.sig = ''; this._snapGlobes = true; } }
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
    if (!playing) { this.nameplates.update(realDt); this._lowHealth(0); this.perf.update += (performance.now() - t0 - this.perf.update) * 0.1; return; }
    const dt = Math.min(realDt, 0.1);
    const p = G.player;

    if (this.heroAvatar) {
      const wantPortrait = G.character?.portrait || p?.portrait;
      if (wantPortrait && !this.heroAvatar.src.endsWith(wantPortrait)) {
        this.heroAvatar.src = wantPortrait;
      }
    }

    // ---- gauge lines (health red left, mana/energy blue right)
    const tg = performance.now();
    const hpFrac = p && p.maxHp ? clamp(p.hp / p.maxHp, 0, 1) : 0;
    const kind = p?.resourceKind || getClass(p?.cls).resource.id;
    if (kind !== this._frontKind) {
      this._frontKind = kind;
      const fctx = this.layers.front.getContext('2d');
      fctx.setTransform(this.k, 0, 0, this.k, 0, 0); fctx.clearRect(0, 0, BAR.W, BAR.H); drawFront(fctx, kind);
    }
    const rmax = p?.resourceMax || getClass(p?.cls).resource.max || 100;
    const rv = Number.isFinite(p?.resource) ? p.resource : (getClass(p?.cls).resource.start ?? 0);
    const resFrac = clamp(rv / rmax, 0, 1);

    const hpWidth = `${(hpFrac * 100).toFixed(1)}%`;
    if (this.hpGaugeFill && hpWidth !== this._lastHpWidth) {
      this._lastHpWidth = hpWidth;
      this.hpGaugeFill.style.width = hpWidth;
    }
    const mpWidth = `${(resFrac * 100).toFixed(1)}%`;
    if (this.mpGaugeFill && mpWidth !== this._lastMpWidth) {
      this._lastMpWidth = mpWidth;
      this.mpGaugeFill.style.width = mpWidth;
    }

    if (this.mpGaugeFill && kind !== this._lastResKind) {
      this._lastResKind = kind;
      this.mpGaugeFill.className = `hud-gauge-fill mp-fill res-${kind}`;
    }

    const low = clamp((0.35 - hpFrac) / 0.35, 0, 1) * (p?.alive === false ? 0 : 1);
    this.perf.globes = +(performance.now() - tg).toFixed(2);
    this._gaugeNumbers(p, rv, rmax, kind);
    this._lowHealth(low);

    // ---- skill bar (redraw only when dirty)
    if (this.skillbar.update(dt)) {
      const sctx = this.layers.skills.getContext('2d');
      sctx.setTransform(this.k, 0, 0, this.k, 0, 0);
      sctx.clearRect(0, 0, BAR.W, BAR.H);
      this.skillbar.draw(sctx, this.k);
    }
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
    // Tab: full map overlay (does not pause; Esc also closes it)
    if (G.input.pressed('map') && st === 'playing') { G.input.consume('map'); this.map.toggle(); }
    this.perf.update += (performance.now() - t0 - this.perf.update) * 0.1;
  }

  _gaugeNumbers(p, rv, rmax, kind) {
    if (!p) return;
    const hpCur = Math.ceil(Math.max(0, p.hp));
    const hpMax = Math.round(p.maxHp);
    const hpTxt = `${hpCur} / ${hpMax}`;
    const lifeLabel = G.t?.('hud.health') || 'Leben';
    if (hpTxt !== this._hpTxt || lifeLabel !== this._lastLifeLabel) {
      this._hpTxt = hpTxt;
      this._lastLifeLabel = lifeLabel;
      if (this.hpGaugeLabel) this.hpGaugeLabel.innerHTML = `${hpTxt} <small>${lifeLabel}</small>`;
    }
    const resName = kind === 'mana' ? (G.t?.('hud.mana') || 'Mana') : kind === 'essence' ? (G.t?.('hud.essence') || 'Essenz') : (G.t?.('hud.rage') || 'Wut');
    const resCur = Math.floor(Math.max(0, rv));
    const resMax = Math.round(rmax);
    const resTxt = `${resCur} / ${resMax}`;
    if (resTxt !== this._resTxt || resName !== this._lastResName) {
      this._resTxt = resTxt;
      this._lastResName = resName;
      if (this.mpGaugeLabel) this.mpGaugeLabel.innerHTML = `${resTxt} <small>${resName}</small>`;
    }
  }

  _globeNumbers(p, rv, rmax, kind) {
    this._gaugeNumbers(p, rv, rmax, kind);
  }

  _lowHealth(k) {
    if (typeof G.fx?.lowHealth === 'function') {
      // the FX screen vignette owns the edge pulse when it exists (it follows the hero's life automatically and
      // combat drives it explicitly), so the HUD only keeps its own fallback vignette off
      if (this._lowCss !== 0) { this._lowCss = 0; this.lowEl.style.opacity = '0'; }
      return;
    }
    const q = Math.round(k * 20) / 20;
    if (q !== this._lowCss) { this._lowCss = q; this.lowEl.style.opacity = String(q); }
  }

  // ---------------------------------------------------------------------------------------------- debug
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
          return { slot: ['LMB', 'RMB', '1', '2', '3', '4'][i], id, name: undefined, icon: id, cd, cdMax, cost: [0, 15, 25, 30, 20, 60][i], affordable: i !== 3, active: i === 2 && (t % 4) < 2, locked: i === 5 };
        });
      };
    };
    G.debug.hud = {
      /** Inject a fake barInfo: true = animated demo of the current class, array = static entries, false = off. */
      fakeBar(spec = true) {
        if (!spec) hud.fakeBar = null;
        else if (Array.isArray(spec)) hud.fakeBar = () => spec;
        else if (typeof spec === 'function') hud.fakeBar = spec;
        else hud.fakeBar = demoBar(G.player?.cls || 'ironclad');
        hud.skillbar.sig = '';
        return !!hud.fakeBar;
      },
      setHp(frac) { const p = G.player; p.hp = Math.max(1, p.maxHp * frac); return p.hp; },
      setResource(frac) { const p = G.player; if (p.resourceMax) p.resource = p.resourceMax * frac; else p.resource = 100 * frac; return p.resource; },
      /** Simulate a kill streak: emits `killstreak` n times (rate per second), then optionally `killstreak:end`. */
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
      boss(name = 'The Timekeeper', title = 'Ringer of the Silent Tower', pct = 0.72, phase = 1) { G.ui.bossBar.show({ name, title, phases: [0.6, 0.25] }); G.ui.bossBar.set(pct, phase); return true; },
      /** Test actors for nameplates (straw dummies from combat when available, else plain actors). */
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
    // the dev panel is created right after the HUD at boot: add the section once it exists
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
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(addDev, { timeout: 1000 });
    } else {
      setTimeout(addDev, 120);
    }
    G.events.on('game:ready', addDev);
  }
}

/** Slot rects (tests / other UIs). */
export const HUD_SLOTS = SLOTS;
