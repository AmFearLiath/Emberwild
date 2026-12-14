// Linke Hälfte, wenn etwas zum Einlagern offen ist: die Truhe (vier Fächer mit je 100 Plätzen, von allen Helden geteilt)
// oder die Satteltaschen (24 Plätze). Suche und Ordnung kommen vom Inventar daneben.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { STASH_SLOTS, STASH_TAB_NAMES } from '../../inventory/stash.js';
import { ordered } from '../../inventory/pack.js';
import { itemPower } from '../../items/itemStats.js';
import { TileGrid } from './tiles.js';
import { matches } from './satchel.js';

const t = (k, p) => G.t?.(k, p) ?? k;
export const SADDLE_SLOTS = 24;

export class Chest {
  constructor(ui) {
    this.ui = ui;
    this.tab = 0;
    const grid = (kind, items, capacity) => new TileGrid({ items, capacity, icons: ui.icons, drag: ui.drag, kind, hint: () => t('inventory.hint.stash'), onUse: (e) => ui.toBag({ kind, item: e.item }) });
    this.grids = { stash: grid('stash', () => G.stash.tab(this.tab).items, STASH_SLOTS), mount: grid('mount', () => G.animals?.getMountStorage?.() || [], SADDLE_SLOTS) };
    this.title = el('h3'); this.sub = el('p');
    this.tabs = el('nav', { class: 'ch-tabs' });
    this.fill = el('div', { class: 'bg-fill' }, el('i'), el('span'));
    this.scroll = el('div', { class: 'bg-scroll' }, this.grids.stash.el, this.grids.mount.el);
    this.all = el('button', { class: 'iv-btn', onclick: () => ui.storeAll() });
    this.take = el('button', { class: 'iv-btn', onclick: () => ui.takeAll() });
    this.el = el('section', { class: 'bg ch hidden' }, el('header', {}, el('div', {}, this.title, this.sub), this.fill), this.tabs, this.scroll, el('div', { class: 'ch-foot' }, this.all, this.take));
    this.target = { el: this.el, test: (h) => this._test(h), drop: (h) => ui.store(h.src) };
  }

  get kind() { return this.ui.mode() === 'saddle' ? 'mount' : 'stash'; }
  get grid() { return this.grids[this.kind]; }

  _test(h) {
    if (h.src.kind === this.kind) return { ok: false, label: '' };
    const room = this.kind === 'mount' ? G.animals?.hasMountRoomFor?.(h.item) : G.stash.hasRoom();
    return { ok: !!room, label: t(room ? 'inventory.act.store' : this.kind === 'mount' ? 'inventory.msg.saddle_full' : 'inventory.msg.stash_full') };
  }

  setTab(i) { this.tab = Math.max(0, Math.min(G.stash.count - 1, i)); this.scroll.scrollTop = 0; this.render(); }

  render() {
    const mount = this.kind === 'mount', g = this.grid, q = this.ui.satchel.query, all = g.items();
    this.grids.stash.el.classList.toggle('hidden', mount); this.grids.mount.el.classList.toggle('hidden', !mount);
    this.title.textContent = t(mount ? 'inventory.saddlebags' : 'inventory.stash');
    this.sub.textContent = t(mount ? 'inventory.saddle_sub' : 'inventory.shared_stash');
    this.all.textContent = t('inventory.store_all'); this.all.title = t('inventory.store_all_tip');
    this.take.textContent = t('inventory.take_all');
    this.tabs.classList.toggle('hidden', mount);
    if (!mount) {
      while (this.tabs.children.length < G.stash.count) { const i = this.tabs.children.length; this.tabs.append(el('button', { class: 'tab', html: `${STASH_TAB_NAMES[i] || i + 1}<em></em>`, onclick: () => this.setTab(i) })); }
      [...this.tabs.children].forEach((b, i) => {
        const items = G.stash.tabs[i], hits = q ? items.filter((e) => matches(e.item, q)).length : items.length;
        b.classList.toggle('on', i === this.tab); b.classList.toggle('nil', !hits); b.lastChild.textContent = hits || '';
      });
    }
    const list = ordered(all.filter((e) => e?.item && matches(e.item, q)), this.ui.satchel.sort, itemPower);
    g.render({ list, free: q ? 0 : Math.max(0, g.capacity - list.length) });
    this.fill.firstChild.style.width = `${Math.min(100, (all.length / g.capacity) * 100)}%`;
    this.fill.lastChild.textContent = `${all.length} / ${g.capacity}`;
  }
}
