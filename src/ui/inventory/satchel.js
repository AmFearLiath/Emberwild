// Rechte Hälfte: das Gepäck. 120 Plätze, ein Gegenstand je Platz, sortiert sich von selbst. Reiter nach Art mit Anzahl,
// Suche über Name, Art und Eigenschaften, vier Ordnungen, drei Kachelgrößen, Markierungen „Behalten" und „Plunder".
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { ordered } from '../../inventory/pack.js';
import { itemPower } from '../../items/itemStats.js';
import { formatStat } from '../../data/items/stats.js';
import { AFFIX_BY_ID } from '../../data/items/affixes.js';
import { legendaryText } from '../../data/text/legendaryMods.js';
import { POTION_CAP } from '../../data/economy.js';
import { TileGrid } from './tiles.js';
import { coinURL, materialURL } from './art.js';
import { nf, typeName, rarityName } from './tooltipView.js';

const t = (k, p) => G.t?.(k, p) ?? k;
const I = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
export const ICON = {
  all: I('<path d="M6 9h12l1.5 11h-15zM9 9V6.5a3 3 0 0 1 6 0V9M4.5 14h15"/>'),
  weapon: I('<path d="M19.5 3.5 9 14m10.500-10.500-1 4L11 15l-2-2M5.500 11.500l7 7M8 15.500 4 20"/>'),
  armor: I('<path d="M12 3.500 4.500 6v6c0 4.500 3 7.300 7.500 8.500 4.500-1.200 7.500-4 7.500-8.500V6zM12 7v10M8 10.500h8"/>'),
  jewel: I('<circle cx="12" cy="15" r="5.500"/><path d="m12 9.500-3-3.500 1.500-2h3L15 6z"/>'),
  up: I('<path d="M12 20V5M5.500 11.500 12 4.500l6.500 7"/>'),
  fav: I('<path d="m12 4 2.400 5.200 5.600.700-4.100 3.900 1.100 5.600L12 16.600 7 19.400l1.100-5.600L4 9.900l5.600-.700z"/>'),
  junk: I('<path d="M5 8h14M10 8V5h4v3M7 8l1 12h8l1-12M10.500 11.500v5M13.500 11.500v5"/>'),
  equip: I('<path d="M12 4v11M7 10.500 12 15.500l5-5M5 20h14"/>'),
  drop: I('<path d="M8 4h8M12 4v10M8 10.500l4 4 4-4M4 20c3-2 13-2 16 0"/>'),
  bags: I('<path d="M4 9c0-2 3-3 8-3s8 1 8 3v3H4zM4 12h6v7H6a2 2 0 0 1-2-2zM14 12h6v5a2 2 0 0 1-2 2h-4zM7 14.500v1M17 14.500v1"/>'),
  find: I('<circle cx="10.500" cy="10.500" r="5.500"/><path d="m15 15 5 5"/>'),
  size: I('<path d="M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z"/>'),
};
const ARMOR = ['helm', 'chest', 'legs', 'shoulders', 'gloves', 'boots', 'belt', 'offhand'];
const FILTERS = {
  all: () => true, weapon: (it) => it.slot === 'weapon', armor: (it) => ARMOR.includes(it.slot), jewel: (it) => it.slot === 'ring' || it.slot === 'amulet',
  up: (it) => !!G.upgrades?.isUpgrade(it), fav: (it) => !!it.fav, junk: (it) => !!it.junk && !it.fav,
};
const SORTS = ['new', 'rarity', 'power', 'type'];
const SIZES = ['s', 'm', 'l'];
const PREF = 'ew_inv_view';

/** Durchsuchbarer Text eines Gegenstands (Name, Art, Seltenheit, Eigenschaften), je Sprache einmal gebaut. */
const words = new Map();
function searchText(it) {
  const k = `${it.uid}|${G.i18n?.locale}|${(it.affixes || []).map((a) => a.id + a.value)}`;
  if (!words.has(k)) {
    if (words.size > 900) words.clear();
    const name = (id) => G.t?.(`skills.${id}.name`) || id;
    words.set(k, [it.name, it.baseName, typeName(it), rarityName(it), t(`item.slots.${it.slot === 'ring' ? 'ring1' : it.slot}`), it.legendary ? legendaryText(it.legendary.mod, it.legendary.describe) : '',
      ...(it.affixes || []).map((a) => formatStat(AFFIX_BY_ID[a.id]?.stat || a.id, a.value, name)), ...(it.implicits || []).map((i) => formatStat(i.stat, i.value, name))].join(' ').toLowerCase());
  }
  return words.get(k);
}
export const matches = (it, query) => !query || query.toLowerCase().split(/\s+/).every((w) => searchText(it).includes(w));

export class Satchel {
  constructor(ui) {
    this.ui = ui;
    this.filter = 'all';
    this.query = '';
    this.sel = null;
    let pref = {};
    try { pref = JSON.parse(localStorage.getItem(PREF) || '{}'); } catch { /* Voreinstellung */ }
    this.sort = SORTS.includes(pref.sort) ? pref.sort : 'new';
    this.size = SIZES.includes(pref.size) ? pref.size : 'm';

    this.grid = new TileGrid({
      items: () => G.inventory.items, capacity: G.inventory.capacity, icons: ui.icons, drag: ui.drag, kind: 'bag',
      onUse: (e) => ui.useFromBag(e), onHover: (e) => this._hover(e), onSelect: (e) => this.select(e?.item.uid || null),
    });
    this.grid.el.classList.add('size-' + this.size);

    const cur = (k, src) => { const n = el('b', { text: '0' }), c = el('span', { class: `cur ${k}` }, el('img', { src, alt: '' }), n); c._n = n; return c; };
    this.cur = { gold: cur('gold', coinURL()), scrap: cur('scrap', materialURL('scrap')), dust: cur('dust', materialURL('dust')), embers: cur('embers', materialURL('embers')) };
    this.potion = cur('potion', '');
    ui.icons.request('drop_potion', null, 1, 1, (e) => { if (e.url) this.potion.firstChild.src = e.url; });

    this.title = el('h3');
    this.fill = el('div', { class: 'bg-fill' }, el('i'), el('span'));
    this.tabs = el('nav', { class: 'bg-tabs' });
    for (const k of Object.keys(FILTERS)) this.tabs.append(el('button', { class: 'tab', dataset: { k }, html: `${ICON[k]}<em></em>`, onclick: () => this.setFilter(k) }));
    this.find = el('input', { type: 'text', class: 'bg-find', spellcheck: false, autocomplete: 'off', oninput: (e) => { this.query = e.target.value.trim(); this.slot = null; this.render(true); ui.side?.render?.(); } });
    this.sorts = el('div', { class: 'bg-sorts' });
    for (const k of SORTS) this.sorts.append(el('button', { dataset: { k }, onclick: () => { this.sort = k; this._save(); this.render(true); } }));
    this.sizeBtn = el('button', { class: 'bg-ico', html: ICON.size, onclick: () => { this.setSize(SIZES[(SIZES.indexOf(this.size) + 1) % 3]); } });
    this.bagsBtn = el('button', { class: 'bg-ico bg-mount', html: ICON.bags, onclick: () => ui.toggleSaddle() });
    this.scroll = el('div', { class: 'bg-scroll' }, this.grid.el);
    this.none = el('p', { class: 'bg-none' });
    this.scroll.append(this.none);

    this.acts = el('div', { class: 'bg-acts' });
    this.info = el('div', { class: 'ba-info' });
    const act = (id, key) => el('button', { class: `ba ${id}`, dataset: { id }, html: `${ICON[id]}<span></span><kbd>${key}</kbd>`, onclick: () => this.act(id) });
    this.acts.append(this.info, el('div', { class: 'ba-row' }, act('equip', 'E'), act('fav', 'F'), act('junk', 'X'), act('drop', 'G')));

    this.el = el('section', { class: 'bg' },
      el('header', {}, this.title, this.fill, el('div', { class: 'bg-curs' }, ...Object.values(this.cur), this.potion)),
      el('div', { class: 'bg-bar' }, this.tabs, this.bagsBtn),
      el('div', { class: 'bg-bar two' }, el('label', { class: 'bg-search', html: ICON.find }, this.find), this.sorts, this.sizeBtn),
      this.scroll, this.acts);
    this.relabel();
    this.target = { el: this.el, test: (h) => ({ ok: h.src.kind !== 'bag', label: h.src.kind === 'bag' ? '' : t(h.src.kind === 'equip' ? 'inventory.act.unequip' : 'inventory.act.take') }), drop: (h) => this.ui.toBag(h.src) };
  }

  _save() { try { localStorage.setItem(PREF, JSON.stringify({ sort: this.sort, size: this.size })); } catch { /* gesperrt */ } }

  relabel() {
    this.title.textContent = t('inventory.bag');
    for (const b of this.tabs.children) b.title = t(`inventory.filter.${b.dataset.k}`);
    for (const b of this.sorts.children) b.textContent = t(`inventory.sort_by.${b.dataset.k}`);
    this.sorts.title = t('inventory.sort_tip');
    this.find.placeholder = t('inventory.search');
    this.sizeBtn.title = t('inventory.size_tip');
    this.bagsBtn.title = t('inventory.saddlebags');
    for (const k of ['gold', 'scrap', 'dust', 'embers']) this.cur[k].title = t(`inventory.cur.${k}`);
    this.potion.title = t('inventory.belt_potions');
    this._lang = G.i18n?.locale;
  }

  setFilter(k) { this.filter = k; this.slot = null; this.scroll.scrollTop = 0; this.render(true); }
  /** Nur, was in diesen Ausrüstungsplatz passt (Klick auf einen Platz am Helden). */
  setSlot(slot) { this.slot = this.slot === slot ? null : slot; this.filter = 'all'; this.scroll.scrollTop = 0; this.render(true); }
  setSize(s) { this.grid.el.classList.remove('size-' + this.size); this.size = s; this.grid.el.classList.add('size-' + s); this._save(); this.render(true); }

  list() {
    const f = FILTERS[this.filter], slot = this.slot && (this.slot.startsWith('ring') ? 'ring' : this.slot);
    return ordered(G.inventory.items.filter((e) => f(e.item) && (!slot || e.item.slot === slot) && matches(e.item, this.query)), this.sort, itemPower);
  }

  // ------------------------------------------------------------------------------------------------ Auswahl und Aktionen
  _hover(e) { this.hot = e?.item || null; this.ui.hero.tryOn(this.hot); this._renderActs(); }
  select(uid) { this.sel = this.sel === uid ? null : uid; this.grid.selected = this.sel; this.render(); }
  current() { return this.hot || G.inventory.find(this.sel)?.item || null; }

  act(id) {
    const it = this.current();
    if (!it) return;
    if (id === 'equip') { this.ui.useFromBag({ item: it }); return; }
    if (id === 'drop') { if (it.fav) this.ui.deny(t('inventory.msg.fav')); else this.ui.toGround({ item: it, src: { kind: 'bag', item: it } }); return; }
    it[id] = !it[id] || undefined;
    if (it[id]) delete it[id === 'fav' ? 'junk' : 'fav']; else delete it[id];
    G.audio?.play?.('ui_toggle');
    G.events.emit('inventory:changed', { reason: 'mark' });
  }

  _renderActs() {
    const it = this.current(), use = this.ui.useLabel(), b = this.acts.querySelectorAll('.ba'), sig = `${it?.uid}|${it?.fav}|${it?.junk}|${use}|${this._lang}`;
    if (this._sig === sig) return;
    this._sig = sig;
    this.acts.classList.toggle('off', !it);
    this.info.innerHTML = '';
    if (it) this.info.append(el('b', { class: `r-${it.rarity}`, text: it.name }), el('span', { text: `${rarityName(it)} · ${typeName(it)}` })); else this.info.append(el('span', { text: t('inventory.hint.bag') }));
    const label = { equip: use, fav: t(it?.fav ? 'inventory.act.unfav' : 'inventory.act.fav'), junk: t(it?.junk ? 'inventory.act.unjunk' : 'inventory.act.junk'), drop: t('inventory.act.drop') };
    b.forEach((x) => { const id = x.dataset.id; x.querySelector('span').textContent = label[id]; x.disabled = !it; x.classList.toggle('on', !!it?.[id]); });
  }

  // ------------------------------------------------------------------------------------------------ Inhalt
  render(glide = false) {
    if (!G.character) return;
    if (this._lang !== G.i18n?.locale) this.relabel();
    const inv = G.inventory, list = this.list(), open = this.filter === 'all' && !this.query && !this.slot;
    if (this.sel && !inv.find(this.sel)) this.sel = this.grid.selected = null;
    this.grid.render({ list, free: open ? Math.max(0, inv.capacity - list.length) : 0, glide });
    this.none.textContent = !open && !list.length ? t('inventory.none') : '';
    const n = {};
    for (const k of Object.keys(FILTERS)) n[k] = 0;
    for (const e of inv.items) for (const k in FILTERS) if (FILTERS[k](e.item)) n[k]++;
    for (const b of this.tabs.children) {
      const k = b.dataset.k;
      b.classList.toggle('on', k === this.filter && !this.slot); b.classList.toggle('nil', !n[k]); b.lastChild.textContent = n[k] || '';
    }
    for (const b of this.sorts.children) b.classList.toggle('on', b.dataset.k === this.sort);
    const f = inv.count / inv.capacity;
    this.fill.firstChild.style.width = `${Math.min(100, f * 100)}%`;
    this.fill.classList.toggle('full', f >= 0.95);
    this.fill.lastChild.textContent = `${inv.count} / ${inv.capacity}`;
    const m = G.materials, vals = { gold: inv.gold, scrap: m.scrap | 0, dust: m.dust | 0, embers: m.embers | 0 };
    for (const k in vals) this._cur(this.cur[k], vals[k], nf(vals[k]));
    this._cur(this.potion, G.potions?.count | 0, `${G.potions ? G.potions.count : G.character.potions | 0}/${G.potions?.max || POTION_CAP}`);
    this.bagsBtn.classList.toggle('hidden', !this.ui.hasSaddle());
    this.bagsBtn.classList.toggle('on', this.ui.mode() === 'saddle');
    this._renderActs();
  }

  _cur(c, v, text) {
    if (c._n.textContent === text) return;
    if (c._v !== undefined && v > c._v) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
    c._v = v; c._n.textContent = text;
  }
}
