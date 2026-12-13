// Offene Punkte: ein goldener Pfeil oben rechts neben der Karte mit der Zahl der freien Punkte. Er bleibt, bis alle verteilt
// sind, leuchtet nach einem Stufenaufstieg auf und öffnet per Klick (oder Taste N) das Resonanzgeflecht.
import { G } from '../../core/G.js';
import { el, loadCSS } from '../dom.js';

export class TalentBadge {
  init() {
    loadCSS('talents-panel', './src/ui/styles/talents.css?v=3');
    const arrow = el('span', { class: 'a', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l8.5 9h-5v10h-7v-10h-5z"/></svg>' });
    this.num = el('span', { class: 'n', text: '0' });
    this.key = el('span', { class: 'k', text: 'N' });
    this.el = el('div', { id: 'talent-badge', class: 'interactive hidden', onclick: () => G.ui.open('talents') }, arrow, this.num, this.key);
    this.el.dataset.sound = 'none';
    this.el.addEventListener('pointerenter', () => G.audio?.play('ui_hover'));
    this.el.addEventListener('click', () => G.audio?.play('ui_click'));
    this.last = -1;
    this._attach();
  }

  /** Mount inside the HUD (created by src/ui/hud.js before installTalents runs; retried lazily). */
  _attach() {
    if (this.el.isConnected) return true;
    const bar = document.getElementById('hud');
    if (!bar) return false;
    bar.appendChild(this.el);
    return true;
  }

  refresh(pulse = false) {
    const T = G.talents;
    const n = T && G.character ? T.points() : 0;
    const key = (G.settings?.data?.keybinds?.talents?.[0] || 'KeyN').replace(/^Key/, '').replace(/^Digit/, '');
    if (this.key.textContent !== key) this.key.textContent = key;
    if (n !== this.last) {
      this.last = n;
      this.num.textContent = String(n);
      this.el.classList.toggle('hidden', n <= 0);
      this.el.title = G.t('talents.badge', { n, key });
    }
    if (pulse && n > 0) { this.el.classList.remove('pulse'); void this.el.offsetWidth; this.el.classList.add('pulse'); }
  }

  update() {
    if (!this.el.isConnected && !this._attach()) return;
    // cheap: the number only changes on level / talents events, but a new character or a debug level change can skip them
    this._t = (this._t || 0) + 1;
    if (this._t % 20 === 0) this.refresh();
  }
}
