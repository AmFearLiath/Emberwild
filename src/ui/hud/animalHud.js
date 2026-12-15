// Kleine Anzeige über der Leiste: Leben und Energie des Reittiers, das einen gerade trägt, und des Begleiters.
import { G } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { el } from '../dom.js';
import { portraits } from '../beasts/portraits.js';

export class AnimalHud {
  constructor() {
    this.el = el('div', { id: 'beast-hud' });
    this.rows = ['activeMount', 'activePet'].map((key) => {
      const img = el('img', { class: 'bst-face', alt: '' }), name = el('b'), hp = el('i'), en = el('i');
      const row = el('div', { class: 'hidden' }, el('span', { class: 'bst-face-w' }, img), name, el('span', { class: 'bar' }, hp), el('span', { class: 'bar en' }, en));
      this.el.append(row);
      return { key, row, img, name, hp, en, last: '' };
    });
    (document.getElementById('hud') || document.getElementById('ui') || document.body).append(this.el);
    G.events.on('animal:tired', () => { const r = this.rows[0].row; r.classList.remove('tired'); void r.offsetWidth; r.classList.add('tired'); });
    this._t = 0;
    G.loop.add('animalHud', ORDER.ui - 0.3, (dt) => { if ((this._t += dt) > 0.12) { this._t = 0; this.update(); } }, { real: true });
  }

  update() {
    if (G.view) return;
    for (const r of this.rows) {
      const a = G.state === 'playing' || G.state === 'paused' ? G.animals?.[r.key] : null;
      r.row.classList.toggle('hidden', !a);
      if (!a) { r.last = ''; continue; }
      const c = a.c, key = `${c.speciesId}|${c.rarity}|${a.name}`;
      if (key !== r.last) { r.last = key; r.name.textContent = a.name; r.img.parentNode.className = `bst-face-w r-${c.rarity}`; portraits.apply(r.img, c.speciesId); }
      r.row.classList.toggle('down', a.state === 'down');
      r.hp.style.transform = `scaleX(${Math.max(0, Math.min(1, c.hp)).toFixed(3)})`;
      r.en.style.transform = `scaleX(${Math.max(0, Math.min(1, a.energy / a.stats().energy)).toFixed(3)})`;
    }
  }
}
