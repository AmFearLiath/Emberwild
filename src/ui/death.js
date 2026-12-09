// Death screen (Brief #55, DESIGN §9): "You have fallen", the gold the ash took (10 % carried), Rise at checkpoint, and
// Return to town only when a town area is registered. Also hosts the DOM fallbacks for the red hurt flash and the
// low-health vignette, used only while G.fx has no screenFlash / lowHealth.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';

const CSS = `
#death { position: absolute; inset: 0; z-index: 40; pointer-events: auto; }
#death .veil { position: absolute; inset: 0; background:
  radial-gradient(ellipse at 50% 46%, rgba(40,4,2,0.25) 0%, rgba(22,2,1,0.72) 48%, rgba(4,0,0,0.94) 100%);
  animation: deathVeil 1.4s ease forwards; }
#death .ash { position: absolute; inset: 0; opacity: .5; background:
  repeating-linear-gradient(115deg, transparent 0 22px, rgba(160,150,140,.035) 22px 23px),
  radial-gradient(circle at 50% 120%, rgba(120,20,8,.35), transparent 60%); }
#death .wrap { position: absolute; left: 50%; top: 31%; transform: translate(-50%, -50%); text-align: center; width: min(680px, 92vw);
  padding: 26px 30px 30px; animation: deathRise 1.3s ease .1s both; }
#death .wrap::before { content: ""; position: absolute; inset: -30px -80px; z-index: -1; pointer-events: none;
  background: radial-gradient(ellipse at center, rgba(6,1,0,.88) 0%, rgba(8,1,0,.7) 45%, rgba(8,1,0,0) 72%); }
#death .sigil { width: 64px; height: 64px; margin: 0 auto 14px; border-radius: 50%; position: relative;
  border: 2px solid rgba(181,66,15,.75); box-shadow: 0 0 26px rgba(216,54,42,.35), inset 0 0 18px rgba(0,0,0,.8);
  background: radial-gradient(circle, rgba(120,16,8,.55), rgba(10,2,1,.9) 70%); }
#death .sigil::before, #death .sigil::after { content: ""; position: absolute; left: 50%; top: 10px; bottom: 10px; width: 2px;
  background: linear-gradient(180deg, transparent, #d8362a, transparent); transform: translateX(-50%) rotate(28deg); }
#death .sigil::after { transform: translateX(-50%) rotate(-28deg); }
#death h1 { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 46px; letter-spacing: .16em; text-transform: uppercase;
  color: #ff5a3c; text-shadow: 0 0 28px rgba(230,60,40,.7), 0 0 8px rgba(255,90,60,.5), 0 3px 4px #000; white-space: nowrap; }
#death .rule { width: 420px; max-width: 80%; height: 1px; margin: 14px auto 12px; background: linear-gradient(90deg, transparent, var(--blood-bright), transparent); }
#death .line { font-family: var(--font-body); font-style: italic; font-size: 18px; color: var(--parch-bright); text-shadow: 0 1px 3px #000, 0 0 10px #000; }
#death .gold { margin-top: 12px; font-family: var(--font-body); font-size: 16px; color: var(--parch); text-shadow: 0 1px 3px #000, 0 0 8px #000; }
#death .gold b { color: #ffcf6a; font-weight: 600; }
#death .gold .wear { margin-top: 4px; font-size: 14px; color: #b9ab93; }
#death .btns { margin-top: 28px; display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; }
#death .btn { min-width: 230px; padding: 11px 20px; font-size: 15px; background: linear-gradient(180deg, #2a1c18, #150d0b); }
#death .btn .sub { display: block; font-family: var(--font-body); font-size: 11px; letter-spacing: .02em; text-transform: none; color: var(--parch-dim); margin-top: 3px; }
#death .wait { margin-top: 26px; font-size: 13px; color: var(--parch-dark); letter-spacing: .1em; }
@keyframes deathVeil { from { opacity: 0; } to { opacity: 1; } }
@keyframes deathRise { from { opacity: 0; transform: translate(-50%, -44%); } to { opacity: 1; transform: translate(-50%, -50%); } }
#combat-flash { position: absolute; inset: 0; pointer-events: none; z-index: 3; opacity: 0;
  background: radial-gradient(ellipse at center, rgba(160,10,4,0) 35%, rgba(170,12,6,.85) 100%); }
#combat-lowhp { position: absolute; inset: 0; pointer-events: none; z-index: 2; opacity: 0;
  background: radial-gradient(ellipse at center, rgba(120,0,0,0) 45%, rgba(110,4,2,.75) 100%); }
`;

const LINES = [
  'The station holds your signature. It brings you back.',
  'Not yet. The Weave is not finished with you.',
  'Somewhere a crystal lamp flickers. You wake to its light.',
  'The station takes its due, and lets you go.',
  'Even embers that fall can be gathered back into flame.',
];
/** Zeilen in der Spielsprache (locales death.lines), sonst die englische Fassung. */
const deathLines = () => { const l = G.t?.('death.lines'); return Array.isArray(l) && l.length ? l : LINES; };

export class DeathScreen {
  init() {
    injectCSS('death', CSS);
    this.lineEl = el('div', { class: 'line' });
    this.goldEl = el('div', { class: 'gold' });
    this.titleEl = el('h1', { text: G.t?.('death.fallen') || 'You have fallen' });
    this.riseBtn = el('button', { class: 'btn primary', id: 'death-rise', onclick: () => this.onRise?.('checkpoint') });
    this.townBtn = el('button', { class: 'btn', id: 'death-town', onclick: () => this.onRise?.('town') });
    this.btns = el('div', { class: 'btns' }, this.riseBtn, this.townBtn);
    this.waitEl = el('div', { class: 'wait hidden', text: G.t?.('death.rising') || 'Rising…' });
    this.el = el('div', { id: 'death' },
      el('div', { class: 'veil' }), el('div', { class: 'ash' }),
      el('div', { class: 'wrap panel-free interactive' },
        el('div', { class: 'sigil' }),
        this.titleEl,
        el('div', { class: 'rule' }),
        this.lineEl, this.goldEl, this.btns, this.waitEl));
    G.ui.register('death', { el: this.el, modal: true, escClose: false, onOpen: (arg) => this._fill(arg || {}) });
    // fallback overlays (only animated while G.fx lacks screenFlash / lowHealth)
    this.flashEl = el('div', { id: 'combat-flash' });
    this.lowEl = el('div', { id: 'combat-lowhp' });
    const ui = document.getElementById('ui');
    ui.prepend(this.flashEl, this.lowEl);
    this._flash = 0; this._flashDur = 0.25; this._flashA = 0; this._low = 0; this._t = 0;
  }

  _fill(a) {
    if (this.titleEl) this.titleEl.textContent = G.t?.('death.fallen') || 'You have fallen';
    if (this.waitEl) this.waitEl.textContent = G.t?.('death.rising') || 'Rising…';
    { const L = deathLines(); this.lineEl.textContent = L[Math.floor(Math.random() * L.length)]; }
    const lost = a.goldLost | 0;
    this.goldEl.innerHTML = '';
    if (lost > 0) {
      const goldTxt = G.t?.('death.ash_claims_gold', { lost, total: lost + (a.goldLeft | 0) });
      if (goldTxt) this.goldEl.textContent = goldTxt;
      else this.goldEl.append('Reconstruction costs ', el('b', { text: `${lost} gold` }), ` of the ${lost + (a.goldLeft | 0)} you carried.`);
    } else {
      this.goldEl.textContent = G.t?.('death.no_gold') || 'You carried no gold for the reconstruction to take.';
    }
    if (a.wear && a.wear.items > 0) {
      const wearTxt = G.t?.('death.gear_worn', { pct: a.wear.pct }) || `Your gear is worn: −${a.wear.pct}% durability.`;
      this.goldEl.append(el('div', { class: 'wear', text: wearTxt }));
    }
    this.riseBtn.innerHTML = '';
    const lastEntered = G.t?.('death.last_entered') || 'where you last entered';
    this.riseBtn.append(G.t?.('death.rise_checkpoint') || 'Rise at checkpoint', el('span', { class: 'sub', text: a.checkpointName || lastEntered }));
    this.townBtn.innerHTML = '';
    this.townBtn.append(G.t?.('death.return_town') || 'Return to town', el('span', { class: 'sub', text: 'Hallstein' }));
    this.townBtn.classList.toggle('hidden', !a.canTown);
    this.btns.classList.remove('hidden');
    this.waitEl.classList.add('hidden');
    this.riseBtn.disabled = false; this.townBtn.disabled = false;
  }

  /** Disable the buttons while the respawn is in progress. */
  busy() { this.riseBtn.disabled = true; this.townBtn.disabled = true; this.btns.classList.add('hidden'); this.waitEl.classList.remove('hidden'); }

  /** Fallback red hurt flash. */
  screenFlash(alpha = 0.3, dur = 0.25) { this._flashA = Math.max(this._flash > 0 ? this._flashA : 0, alpha); this._flash = dur; this._flashDur = dur; }

  /** Fallback low-health vignette, k 0..1. */
  lowHealth(k) { this._low = k; }

  update(realDt) {
    this._t += realDt;
    if (this._flash > 0) {
      this._flash -= realDt;
      this.flashEl.style.opacity = String(Math.max(0, this._flash / this._flashDur) * this._flashA);
    } else if (this.flashEl.style.opacity !== '0') this.flashEl.style.opacity = '0';
    const k = this._low;
    const op = k > 0 ? k * (0.55 + 0.25 * Math.sin(this._t * (4 + k * 3))) : 0;
    const s = op.toFixed(3);
    if (this.lowEl.style.opacity !== s) this.lowEl.style.opacity = s;
  }
}
