// Unspent talent points badge (contract pass3: "unspent-points indicator on the HUD"): an ember seal at the right end of
// the XP bar, inside the HUD's scaled bar element (so it follows the HUD scale and hides with the HUD). Shows the number
// of unspent points, pulses after a level-up, click (or N) opens the talents page. Hidden while no point is unspent.
import { G } from '../../core/G.js';
import { el, loadCSS } from '../dom.js';

export class TalentBadge {
  init() {
    loadCSS('talents-panel', './src/ui/styles/talents.css');
    this.num = el('span', { class: 'n', text: '0' });
    this.key = el('span', { class: 'k', text: 'N' });
    this.el = el('div', { id: 'talent-badge', class: 'interactive hidden', title: 'Unspent talent points', onclick: () => G.ui.open('talents') }, this.num, this.key);
    this.el.dataset.sound = 'none';
    this.el.addEventListener('pointerenter', () => G.audio?.play('ui_hover'));
    this.el.addEventListener('click', () => G.audio?.play('ui_click'));
    this.last = -1;
    this._attach();
  }

  /** Mount inside the HUD bar (created by src/ui/hud.js before installTalents runs; retried lazily). */
  _attach() {
    if (this.el.isConnected) return true;
    const bar = document.querySelector('#hud .hud-bar');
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
      this.el.title = `${n} unspent talent point${n === 1 ? '' : 's'} — click or press ${key}`;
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
