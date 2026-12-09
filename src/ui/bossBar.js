// Boss health bar (Brief #67, #100): ornate top-centre bar with name + title, phase tick marks, a lagging chip layer,
// a phase numeral, a hit flash, and animated entry/exit.
//
//   G.ui.bossBar.show({name, title, phases = [0.66, 0.33], actor?, color?})   actor → hp tracked automatically
//   G.ui.bossBar.set(pct 0..1, phase?)                                       manual updates
//   G.ui.bossBar.hide(delay = 0)
//   G.ui.bossBar.visible
// Also listens to `boss:intro` {boss} / `boss:phase` {boss, phase} / `boss:killed` {boss} so a boss only has to emit
// the canonical events (boss.name, boss.title, boss.phases, boss.hp / boss.maxHp).
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { FONT_DISPLAY } from './hud/layout.js';

const W = 680, H = 54;               // canvas (design px)
const BX = 60, BY = 19, BW = 560, BH = 16; // bar trough
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

const CSS = `
#boss-bar { position: absolute; left: 50%; top: 14px; width: ${W}px; transform-origin: 50% 0; pointer-events: none; z-index: 4;
  opacity: 0; transform: translateX(-50%) translateY(-26px) scale(var(--hud-s, 1)) scaleX(0.72); transition: opacity .55s ease, transform .7s cubic-bezier(.2,.9,.25,1.15); }
#boss-bar.show { opacity: 1; transform: translateX(-50%) translateY(0) scale(var(--hud-s, 1)); }
#boss-bar .bb-name { text-align: center; font-family: var(--font-display); font-size: 25px; letter-spacing: .2em; text-transform: uppercase; color: #f4e2c0;
  text-shadow: 0 0 18px rgba(255,80,40,.55), 0 0 4px rgba(255,120,60,.6), 0 2px 3px #000, 0 0 2px #000; padding-left: .2em; line-height: 1.1; }
#boss-bar .bb-title { text-align: center; font-family: var(--font-body); font-style: italic; font-size: 14px; color: #c8b490; margin-top: 1px;
  text-shadow: 0 1px 3px #000, 0 0 2px #000; letter-spacing: .04em; }
#boss-bar canvas { display: block; width: ${W}px; height: ${H}px; margin-top: 2px; }
#boss-bar.hit .bb-name { animation: bbHit .25s ease; }
@keyframes bbHit { 30% { color: #fff; text-shadow: 0 0 24px rgba(255,120,80,.9), 0 2px 3px #000; } }
#boss-bar .bb-phase { position: absolute; left: 50%; transform: translateX(-50%); top: 100%; margin-top: 4px; font-family: var(--font-display); font-size: 13px;
  letter-spacing: .3em; color: #ffb070; text-shadow: 0 0 10px rgba(255,90,30,.8), 0 1px 2px #000; opacity: 0; transition: opacity .4s; white-space: nowrap; }
#boss-bar .bb-phase.on { opacity: 1; }
`;

function lin(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; }

export class BossBar {
  constructor() {
    this.visible = false;
    this.pct = 1; this.lag = 1; this.hold = 0;
    this.phase = 1; this.phases = [0.66, 0.33];
    this.actor = null; this.t = 0; this.flash = 0;
    this.hideT = -1;
    this.scale = 1;
  }

  init() {
    injectCSS('boss-bar', CSS);
    this.nameEl = el('div', { class: 'bb-name' });
    this.titleEl = el('div', { class: 'bb-title' });
    this.canvas = el('canvas');
    this.phaseEl = el('div', { class: 'bb-phase' });
    this.el = el('div', { id: 'boss-bar' }, this.nameEl, this.titleEl, this.canvas, this.phaseEl);
    document.getElementById('ui').appendChild(this.el);
    this.frame = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.resize(1);
    G.events.on('boss:intro', (p) => { const b = p?.boss; if (b) this.show({ name: b.displayName || b.name, title: b.title, phases: b.phases, actor: b }); });
    G.events.on('boss:phase', (p) => this.set(undefined, p?.phase));
    G.events.on('boss:killed', () => { this.set(0); this.hide(2.2); });
    G.events.on('area:exit', () => this.hide(0));
    G.events.on('player:respawn', () => { if (this.actor && !(this.actor.hp > 0)) this.hide(0); });
  }

  resize(s) {
    this.scale = s;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = s * dpr;
    for (const c of [this.canvas, this.frame]) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    this.k = k;
    this._drawFrame();
    this._dirty = true;
  }

  /** Show the bar: {name, title, phases: [thresholds high→low], actor, color}. */
  show(o = {}) {
    this.nameEl.textContent = o.name || 'Unknown Horror';
    this.titleEl.textContent = o.title || '';
    this.titleEl.style.display = o.title ? '' : 'none';
    this.phases = Array.isArray(o.phases) ? o.phases.filter((v) => v > 0 && v < 1).sort((a, b) => b - a) : [0.66, 0.33];
    this.actor = o.actor || null;
    this.color = o.color || null;
    const f = this.actor ? this._actorPct() : (o.pct ?? 1);
    this.pct = this.lag = f;
    this.phase = o.phase || 1;
    this.phaseEl.classList.remove('on');
    this.hideT = -1;
    this.visible = true;
    this._drawFrame();
    this._dirty = true;
    this.el.classList.add('show');
  }

  /** Update health (0..1) and/or phase number. */
  set(pct, phase) {
    if (pct !== undefined && Number.isFinite(pct)) {
      const f = Math.max(0, Math.min(1, pct));
      if (f < this.pct - 1e-4) { if (this.lag < this.pct) this.lag = this.pct; this.hold = 0.5; this.flash = 1; this.el.classList.remove('hit'); void this.el.offsetWidth; this.el.classList.add('hit'); }
      this.pct = f;
      this._dirty = true;
    }
    if (phase !== undefined && phase !== null && phase !== this.phase) {
      this.phase = phase | 0;
      this.phaseEl.textContent = `— Phase ${ROMAN[this.phase] || this.phase} —`;
      this.phaseEl.classList.add('on');
      clearTimeout(this._pt); this._pt = setTimeout(() => this.phaseEl.classList.remove('on'), 2600);
      this._dirty = true;
    }
  }

  hide(delay = 0) {
    if (!this.visible) return;
    if (delay > 0) { this.hideT = delay; return; }
    this.visible = false;
    this.hideT = -1;
    this.actor = null;
    this.el.classList.remove('show');
  }

  _actorPct() { const a = this.actor; return a && a.maxHp ? Math.max(0, Math.min(1, a.hp / a.maxHp)) : this.pct; }

  update(dt) {
    if (this.hideT > 0) { this.hideT -= dt; if (this.hideT <= 0) { this.hideT = 0.0001; this.hide(0); } }
    if (!this.visible) return;
    if (this.actor) {
      this.set(this._actorPct());
      if (this.actor.phase && this.actor.phase !== this.phase) this.set(undefined, this.actor.phase);
    }
    this.t += dt;
    if (this.hold > 0) this.hold -= dt;
    else if (this.lag > this.pct) { this.lag = Math.max(this.pct, this.lag - Math.max(0.12, (this.lag - this.pct) * 1.8) * dt); this._dirty = true; }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 4); this._dirty = true; }
    this._accum = (this._accum || 0) + dt;
    if (this._dirty || this._accum > 1 / 30) { this._accum = 0; this._draw(); }
  }

  // ------------------------------------------------------------------------------------------ art
  _drawFrame() {
    const c = this.frame.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.frame.width, this.frame.height);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    const cy = BY + BH / 2;
    // horns / blades at both ends
    for (const s of [-1, 1]) {
      c.save();
      c.translate(W / 2 + s * (BW / 2 + 22), cy);
      c.scale(s, 1);
      c.beginPath();
      c.moveTo(-14, -12); c.bezierCurveTo(6, -14, 22, -22, 34, -26); c.bezierCurveTo(24, -14, 18, -6, 14, 0);
      c.bezierCurveTo(18, 6, 24, 14, 34, 26); c.bezierCurveTo(22, 22, 6, 14, -14, 12); c.closePath();
      c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 8; c.shadowOffsetY = 2;
      c.fillStyle = lin(c, 0, -26, 0, 26, [[0, '#b0a08a'], [0.35, '#5a5048'], [0.7, '#221e1a'], [1, '#3e3832']]);
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(0,0,0,0.95)'; c.lineWidth = 1.4; c.stroke();
      c.restore();
    }
    // main iron housing: elongated hexagon
    c.beginPath();
    c.moveTo(BX - 26, cy); c.lineTo(BX - 10, BY - 9); c.lineTo(BX + BW + 10, BY - 9); c.lineTo(BX + BW + 26, cy);
    c.lineTo(BX + BW + 10, BY + BH + 9); c.lineTo(BX - 10, BY + BH + 9); c.closePath();
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 12; c.shadowOffsetY = 3;
    c.fillStyle = lin(c, 0, BY - 9, 0, BY + BH + 9, [[0, '#4a443e'], [0.22, '#2a2622'], [0.8, '#141210'], [1, '#2a2622']]);
    c.fill();
    c.restore();
    c.strokeStyle = 'rgba(0,0,0,0.95)'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(230,200,160,0.25)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(BX - 8, BY - 7.5); c.lineTo(BX + BW + 8, BY - 7.5); c.stroke();
    // trough
    c.fillStyle = '#060404'; c.fillRect(BX - 2, BY - 2, BW + 4, BH + 4);
    c.strokeStyle = 'rgba(0,0,0,0.95)'; c.lineWidth = 1.5; c.strokeRect(BX - 2.5, BY - 2.5, BW + 5, BH + 5);

    // rivets along the housing
    for (let i = 0; i <= 8; i++) {
      const x = BX + (BW * i) / 8;
      for (const y of [BY - 5.5, BY + BH + 5.5]) {
        c.fillStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(x + 0.5, y + 0.7, 2.2, 0, 7); c.fill();
        c.fillStyle = lin(c, x - 2, y - 2, x + 2, y + 2, [[0, '#c9bfb0'], [1, '#2a2622']]); c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill();
      }
    }
  }

  _crest(c) {
    // centre crest: horned iron medallion with a bone skull, overlapping the housing
    c.save();
    c.translate(W / 2, BY - 6);
    // horns
    for (const sx of [-1, 1]) {
      c.save(); c.scale(sx, 1);
      c.beginPath(); c.moveTo(8, -2); c.bezierCurveTo(18, -4, 26, -10, 30, -18); c.bezierCurveTo(26, -6, 20, 2, 10, 5); c.closePath();
      c.fillStyle = lin(c, 8, -18, 30, 5, [[0, '#e8dcc0'], [1, '#6a5e48']]); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.9)'; c.lineWidth = 1; c.stroke();
      c.restore();
    }
    c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
    c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2);
    c.fillStyle = lin(c, -11, -11, 11, 11, [[0, '#8a7e6e'], [0.5, '#3a342e'], [1, '#1a1714']]); c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = 'rgba(0,0,0,0.95)'; c.lineWidth = 1.3; c.stroke();
    // skull
    c.beginPath();
    c.moveTo(-6, 2); c.bezierCurveTo(-8, -3, -6, -8, 0, -8.5); c.bezierCurveTo(6, -8, 8, -3, 6, 2);
    c.lineTo(4.5, 4); c.lineTo(3.5, 7); c.lineTo(-3.5, 7); c.lineTo(-4.5, 4); c.closePath();
    c.fillStyle = lin(c, 0, -8, 0, 7, [[0, '#fff6e0'], [1, '#a89878']]); c.fill();
    c.fillStyle = '#1a0806';
    c.beginPath(); c.ellipse(-2.6, -2, 1.9, 1.6, 0, 0, Math.PI * 2); c.ellipse(2.6, -2, 1.9, 1.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,90,40,0.9)';
    c.beginPath(); c.arc(-2.6, -2, 0.8, 0, 7); c.arc(2.6, -2, 0.8, 0, 7); c.fill();
    c.restore();
  }

  _draw() {
    this._dirty = false;
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.frame, 0, 0);
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    // chip
    if (this.lag > this.pct) { c.fillStyle = lin(c, 0, BY, 0, BY + BH, [[0, '#ffd8b0'], [0.5, '#e8a070'], [1, '#8a4a28']]); c.fillRect(BX + BW * this.pct, BY, BW * (this.lag - this.pct), BH); }
    // fill
    const fw = BW * this.pct;
    if (fw > 0) {
      const base = this.color || '#b0140c';
      c.fillStyle = lin(c, 0, BY, 0, BY + BH, [[0, '#ff6a4a'], [0.35, base], [0.75, '#5a0604'], [1, '#2a0202']]);
      c.fillRect(BX, BY, fw, BH);
      // molten veins moving along the fill
      c.save();
      c.beginPath(); c.rect(BX, BY, fw, BH); c.clip();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const x = BX + ((this.t * (26 + i * 9) + i * 170) % (BW + 120)) - 60;
        const g = c.createLinearGradient(x - 50, 0, x + 50, 0);
        g.addColorStop(0, 'rgba(255,120,60,0)'); g.addColorStop(0.5, 'rgba(255,140,80,0.22)'); g.addColorStop(1, 'rgba(255,120,60,0)');
        c.fillStyle = g; c.fillRect(x - 50, BY, 100, BH);
      }
      c.fillStyle = 'rgba(255,220,190,0.28)'; c.fillRect(BX, BY + 1, fw, 2);
      if (this.flash > 0) { c.fillStyle = `rgba(255,240,220,${0.45 * this.flash})`; c.fillRect(BX, BY, fw, BH); }
      c.restore();
      // bright leading edge
      c.fillStyle = 'rgba(255,200,160,0.8)'; c.fillRect(BX + fw - 1.5, BY, 1.5, BH);
    }
    // phase ticks
    for (const th of this.phases) {
      const x = BX + BW * th;
      const passed = this.pct < th;
      c.fillStyle = 'rgba(0,0,0,0.95)'; c.fillRect(x - 1.5, BY - 1, 3, BH + 2);
      c.fillStyle = passed ? 'rgba(120,100,80,0.8)' : 'rgba(255,200,140,0.9)'; c.fillRect(x - 0.5, BY, 1, BH);
      // diamond marker above
      c.beginPath(); c.moveTo(x, BY - 10); c.lineTo(x + 4, BY - 6); c.lineTo(x, BY - 2); c.lineTo(x - 4, BY - 6); c.closePath();
      c.fillStyle = passed ? '#4a3a2e' : '#ff9a4a'; c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.9)'; c.lineWidth = 1; c.stroke();
    }
    // phase numeral in the left horn
    c.font = `700 13px ${FONT_DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.95)';
    const tx = BX - 30;
    c.strokeText(ROMAN[this.phase] || String(this.phase), tx, BY + BH / 2 + 1);
    c.fillStyle = '#ffb070'; c.fillText(ROMAN[this.phase] || String(this.phase), tx, BY + BH / 2 + 1);
    this._crest(c);
  }
}
