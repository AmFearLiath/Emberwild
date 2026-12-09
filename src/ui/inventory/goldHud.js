// HUD gold readout (Brief #87): a small coin + purse total above the resource globe that appears whenever the gold
// changes (pickups, death penalty, purchases) with a rising "+N" / "−N", then fades. Own DOM element; hud.js untouched.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { coinURL } from './art.js';

const CSS = `
#inv-goldhud { position: absolute; left: calc(50% + 352px * var(--hud-s, 1)); bottom: calc(184px * var(--hud-s, 1)); transform: translateX(-50%) scale(var(--hud-s, 1));
  transform-origin: 50% 100%; z-index: 12; pointer-events: none; display: flex; align-items: center; gap: 6px; padding: 3px 12px 3px 5px;
  background: linear-gradient(90deg, rgba(8,6,4,0), rgba(8,6,4,.78) 18%, rgba(8,6,4,.78) 82%, rgba(8,6,4,0)); opacity: 0; transition: opacity .45s ease; }
#inv-goldhud.show { opacity: 1; transition: opacity .12s ease; }
#inv-goldhud img { width: 24px; height: 24px; filter: drop-shadow(0 1px 2px #000); }
#inv-goldhud .n { font-family: var(--font-display); font-size: 17px; color: #ffd88a; text-shadow: 0 0 10px rgba(255,170,50,.45), 0 1px 2px #000; font-variant-numeric: tabular-nums; }
#inv-goldhud .d { position: absolute; right: 6px; bottom: 100%; font-family: var(--font-display); font-size: 15px; white-space: nowrap; text-shadow: 0 1px 3px #000; animation: ghRise 1.4s ease-out forwards; }
#inv-goldhud .d.up { color: #ffe08a; } #inv-goldhud .d.down { color: #ff6a52; }
@keyframes ghRise { 0% { opacity: 0; transform: translateY(6px) scale(1.25); } 15% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-22px); } }
#inv-goldhud.pulse .n { animation: ghPulse .35s ease-out; }
@keyframes ghPulse { 0% { transform: scale(1.3); color: #fff4c8; } 100% { transform: none; } }
`;

export class GoldHud {
  constructor() {
    injectCSS('inv-goldhud', CSS);
    this.n = el('span', { class: 'n', text: '0' });
    this.el = el('div', { id: 'inv-goldhud' }, el('img', { src: coinURL(), alt: '' }), this.n);
    (document.getElementById('ui') || document.body).appendChild(this.el);
    this.last = null;
    this.charId = null;
    this.t = 0;
    this.shown = 0;
  }

  update(realDt) {
    const c = G.character;
    const inGame = c && (G.state === 'playing' || G.state === 'paused' || G.state === 'dead');
    if (!inGame) { this.el.classList.remove('show'); this.last = null; return; }
    const g = Math.max(0, Math.floor(c.gold || 0));
    if (c.id !== this.charId) { this.charId = c.id; this.last = g; this.n.textContent = g.toLocaleString('en-US'); }
    if (g !== this.last) {
      const d = g - this.last;
      this.last = g;
      this.n.textContent = g.toLocaleString('en-US');
      const f = el('span', { class: `d ${d > 0 ? 'up' : 'down'}`, text: `${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('en-US')}` });
      this.el.appendChild(f);
      setTimeout(() => f.remove(), 1500);
      this.el.classList.remove('pulse'); void this.el.offsetWidth; this.el.classList.add('pulse');
      this.t = 3.2;
      this.shown++;
    }
    if (this.t > 0) this.t -= realDt;
    // the inventory ledger shows the purse while the sheet is open
    this.el.classList.toggle('show', this.t > 0 && !(G.ui.inventory && G.ui.inventory.anyOpen()));
  }
}
