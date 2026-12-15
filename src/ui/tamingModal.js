// Ein Wildtier vertraut dem Helden ganz: wohin mit ihm? In den Stall, gleich aufsitzen (Reittiere) oder an den Hof.
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { sheet, roleOf } from '../entities/animals/sheet.js';
import { tb, face, statList, mutChips, speciesName, rankName, ICON } from './beasts/parts.js';

export class TamingModal {
  constructor() {
    loadCSS('beasts', './src/ui/styles/beasts.css?v=3');
    loadCSS('taming-modal', './src/ui/styles/taming.css?v=2');
    this.animal = null;
    this.box = el('div', { class: 'bw tame' });
    this.overlayEl = el('div', { id: 'taming-modal-overlay', class: 'hidden interactive' }, this.box);
    document.body.appendChild(this.overlayEl);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen()) this.close(); });
  }

  isOpen() { return !this.overlayEl.classList.contains('hidden'); }

  open(animal) {
    if (!animal) return;
    this.animal = animal;
    this.render();
    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_confirm');
  }

  close() { this.overlayEl.classList.add('hidden'); this.animal = null; }

  render() {
    const a = this.animal, c = a.c, role = roleOf(c);
    const go = (where, opts) => () => { this.close(); G.animals.transferTamedAnimal(a, where, opts); };
    const way = (icon, title, text, fn, cls = '') => el('button', { type: 'button', class: `way ${cls}`, onclick: fn }, el('span', { class: 'ic', html: ICON[icon] }), el('span', {}, el('b', { text: title }), el('small', { text })));
    this.box.replaceChildren(
      el('header', {}, face(c), el('div', {}, el('h2', { text: tb('tame.title', { name: a.name }) }), el('p', { class: `r-${c.rarity}` }, `${speciesName(c.speciesId)} · ${rankName(c)} · `, el('span', { class: 'rar', text: tb(`rarity.${c.rarity}`) }), ' ', mutChips(c, true)))),
      el('div', { class: 'sts mini' }, statList(sheet(c))),
      el('p', { class: 'soft', text: tb('tame.text') }),
      way(role, tb('tame.stable'), tb(`tame.stable_${role}`), go('stables'), 'main'),
      role === 'mount' ? way('speed', tb('tame.ride'), tb('tame.ride_text'), go('stables', { mountNow: true })) : '',
      way('food', tb('tame.farm'), tb('tame.farm_text', G.animals.villageYield(a)), go('slaughterhouse')));
  }
}
