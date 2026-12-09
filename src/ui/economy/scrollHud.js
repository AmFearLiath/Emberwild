// HUD: town portal scroll count next to the potion socket — a small engraved socket of its own (DOM element inside the
// HUD bar, in the bar's 900 × 184 design px so it scales with it): scroll icon, count, portal key. Click = open a portal
// (G.portal.open, same as the key); flashes when the count changes.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { keyLabel } from '../../core/settings.js';

const CSS = `
#hud .eco-scrolls { position: absolute; left: 181px; top: 116px; width: 40px; height: 48px; box-sizing: border-box; border-radius: 8px; cursor: pointer; pointer-events: auto;
  background: radial-gradient(ellipse at 50% 40%, #1c1410, #080605 80%); border: 1px solid rgba(150,110,70,.55);
  box-shadow: inset 0 0 8px #000, 0 0 0 1px rgba(0,0,0,.8), 0 2px 4px rgba(0,0,0,.7); }
#hud .eco-scrolls:hover { border-color: rgba(255,170,90,.9); box-shadow: inset 0 0 8px #000, 0 0 8px rgba(255,138,42,.55); }
#hud .eco-scrolls img { position: absolute; left: 3px; top: 8px; width: 32px; height: 32px; object-fit: contain; filter: drop-shadow(0 2px 2px rgba(0,0,0,.9)); }
#hud .eco-scrolls img.none { filter: grayscale(1) brightness(.4); }
#hud .eco-scrolls b { position: absolute; right: 3px; bottom: 1px; font-family: var(--font-display); font-size: 13px; font-weight: 700; color: #f6e6c4; line-height: 1;
  text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 5px #000; }
#hud .eco-scrolls b.none { color: #ff6a50; }
#hud .eco-scrolls i { position: absolute; left: 3px; top: 3px; font-style: normal; font-family: var(--font-body); font-size: 9px; font-weight: 700; line-height: 11px;
  padding: 0 3px; border-radius: 2px; color: #efe2c6; background: rgba(0,0,0,.72); }
#hud .eco-scrolls.flash img { animation: ecoScrollFlash .6s ease-out; }
@keyframes ecoScrollFlash { 0% { transform: scale(1.35); filter: brightness(2) drop-shadow(0 0 8px #ffc070); } 100% { transform: none; } }
`;

export class ScrollHud {
  constructor(host) {
    injectCSS('eco-scrollhud', CSS);
    this.host = host;
    this.img = el('img', { alt: '' });
    this.n = el('b', { text: '0' });
    this.key = el('i', { text: 'T' });
    this.el = el('div', {
      class: 'eco-scrolls interactive', title: 'Teleportrolle — Öffnet ein Stadtportal zurück nach Emberwatch [Taste T]. Bei Händlerin Mirela kaufen oder als Beute finden.',
      onclick: (e) => { e.stopPropagation(); if (G.state === 'playing' && G.portal && typeof G.portal.open === 'function') G.portal.open(); },
    }, this.img, this.key, this.n);
    this._mounted = false;
    this._last = -1;
    this._keyCode = '';
    host.icons.request('drop_scroll', null, 1, 1, (e) => { if (e.url) this.img.src = e.url; });
    G.events.on('scrolls:changed', () => this._flash());
  }

  _mount() {
    const bar = G.ui && G.ui.hud && G.ui.hud.bar;
    if (!bar) return false;
    bar.appendChild(this.el);
    this._mounted = true;
    return true;
  }

  _flash() {
    const e = this.el;
    e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
  }

  update() {
    if (!this._mounted && !this._mount()) return;
    const n = G.economy ? G.economy.scrolls : 0;
    if (n !== this._last) {
      this._last = n;
      this.n.textContent = String(n);
      this.n.classList.toggle('none', n <= 0);
      this.img.classList.toggle('none', n <= 0);
    }
    const kb = G.settings && G.settings.data && G.settings.data.keybinds;
    const code = (kb && kb.portal && kb.portal[0]) || 'KeyT';
    if (code !== this._keyCode) { this._keyCode = code; this.key.textContent = keyLabel(code); }
  }
}
