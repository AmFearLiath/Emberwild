// HUD: town portal scroll count next to the potion socket — a small engraved socket of its own (DOM element inside the
// HUD bar, in the bar's 900 × 184 design px so it scales with it): scroll icon, count, portal key. Click = open a portal
// (G.portal.open, same as the key); flashes when the count changes.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { keyLabel } from '../../core/settings.js';

const CSS = `
#hud .eco-scrolls { position: relative; width: 44px; height: 48px; box-sizing: border-box; border-radius: 6px; cursor: pointer; pointer-events: auto;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  background: radial-gradient(ellipse at 50% 35%, rgba(36, 26, 18, 0.96), rgba(10, 8, 7, 0.98) 82%);
  border: 1px solid rgba(184, 139, 74, 0.62);
  box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.88), 0 0 0 1px rgba(0, 0, 0, 0.9), 0 2px 6px rgba(0, 0, 0, 0.72);
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.14s ease; }
#hud .eco-scrolls:hover { border-color: #ffd88a; transform: translateY(-1px);
  box-shadow: inset 0 0 8px #000, 0 0 12px rgba(255, 168, 76, 0.55); }
#hud .eco-scrolls img { width: 32px; height: 32px; object-fit: contain; filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.92)); }
#hud .eco-scrolls img.none { filter: grayscale(1) brightness(0.4); opacity: 0.6; }
#hud .eco-scrolls b { position: absolute; right: 3px; bottom: 2px; font-family: var(--font-display); font-size: 12px; font-weight: 700; color: #f9ebd0; line-height: 1;
  text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 5px #000; }
#hud .eco-scrolls b.none { color: #ff6a50; }
#hud .eco-scrolls i { position: absolute; left: 3px; top: 2px; font-style: normal; font-family: var(--font-display); font-size: 9.5px; font-weight: 700; line-height: 12px;
  padding: 0 3px; border-radius: 2px; color: #f6e7c8; background: rgba(8, 6, 5, 0.82); border: 1px solid rgba(184, 139, 74, 0.35); }
#hud .eco-scrolls.flash img { animation: ecoScrollFlash 0.55s ease-out; }
@keyframes ecoScrollFlash { 0% { transform: scale(1.32); filter: brightness(2) drop-shadow(0 0 10px #ffc878); } 100% { transform: none; } }
`;

export class ScrollHud {
  constructor(host) {
    injectCSS('eco-scrollhud', CSS);
    this.host = host;
    this.img = el('img', { alt: '' });
    this.n = el('b', { text: '0' });
    this.key = el('i', { text: 'T' });
    this.el = el('div', {
      class: 'eco-scrolls interactive', title: 'Teleportrolle — Öffnet ein Stadtportal zurück nach Hallstein [Taste T]. Bei Händlerin Tamsin kaufen oder als Beute finden.',
      onclick: (e) => { e.stopPropagation(); if (G.state === 'playing' && G.portal && typeof G.portal.open === 'function') G.portal.open(); },
    }, this.img, this.key, this.n);
    this._mounted = false;
    this._last = -1;
    this._keyCode = '';
    host.icons.request('drop_scroll', null, 1, 1, (e) => { if (e.url) this.img.src = e.url; });
    G.events.on('scrolls:changed', () => this._flash());
  }

  _mount() {
    const host = G.ui?.hud?.scrollSlotHost || G.ui?.hud?.bar;
    if (!host) return false;
    host.appendChild(this.el);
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
