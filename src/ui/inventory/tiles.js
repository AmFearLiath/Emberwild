// Kachelraster für Gegenstände: Inventar, Truhe, Satteltaschen, Händlerauslage. Ein Gegenstand, eine Kachel.
//   new TileGrid({items: () => Einträge, capacity, icons, drag, kind, context, anchor, onUse, onHover, onSelect, price})
//   grid.el / render() / elementOf(uid) / flash(uid) / els (uid → Kachel)
// Kacheln werden wiederverwendet; ein einziger Satz Maus-Ereignisse liegt auf dem Raster. Beim Umsortieren gleiten sie.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { itemPower } from '../../items/itemStats.js';
import { showItemTooltip, hideItemTooltip } from './tooltipView.js';

const MARKS = '<i class="up" title=""></i><i class="fav"></i><i class="junk"></i><i class="lock"></i><i class="dur"></i><b class="pw"></b>';

export class TileGrid {
  constructor(o) {
    Object.assign(this, { capacity: 0, kind: 'bag', context: o.kind || 'bag', power: true }, o);
    this.els = new Map();
    this.empty = [];
    this.hover = null;
    this.el = el('div', { class: `iv-grid k-${this.kind}` });
    this._bind();
  }

  entryOf(target) { const d = target?.closest?.('.iv-tile'); return d && this.el.contains(d) && d._entry ? d : null; }
  elementOf(uid) { return this.els.get(uid) || null; }

  _bind() {
    const g = this.el;
    g.addEventListener('animationend', (e) => { if (e.animationName === 'ivFlash') e.target.classList.remove('flash'); });   // sonst blitzt sie beim nächsten Umsortieren erneut
    g.addEventListener('pointerover', (e) => {
      const d = this.entryOf(e.target);
      if (d === this.hover) return;
      this.hover = d;
      if (this.drag?.hand) return;
      if (d) this._enter(d); else this._leave();
    });
    g.addEventListener('pointerleave', () => { this.hover = null; this._leave(); });
    g.addEventListener('pointerdown', (e) => {
      const d = this.entryOf(e.target);
      if (e.button !== 0) return;
      if (!d) { this.onSelect?.(null); return; }
      e.preventDefault();
      document.activeElement?.blur?.();
      if (this.onPick) { hideItemTooltip(); this.onPick(d._entry, e); return; }
      this.drag?.press(e, { kind: this.kind, item: d._entry.item, el: d, click: () => this.onSelect?.(d._entry) });
    });
    g.addEventListener('dblclick', (e) => { const d = this.entryOf(e.target); if (d && !this.onPick && !e.ctrlKey && !e.shiftKey) this.onUse?.(d._entry, e); });
    g.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const d = this.entryOf(e.target);
      if (!d || this.drag?.hand) return;
      hideItemTooltip();
      (this.onPick || this.onUse)?.(d._entry, e);
    });
  }

  _enter(d) {
    const en = d._entry;
    if (en.fresh) { delete en.fresh; d.classList.remove('fresh'); }
    showItemTooltip(en.item, this.anchor ? this.anchor(d) : d.getBoundingClientRect(), { context: this.context, hint: this.hint?.(en.item) });
    G.audio?.play?.('ui_hover');
    this.onHover?.(en);
  }

  _leave() { hideItemTooltip(); this.onHover?.(null); }

  _make(en) {
    const img = el('img', { draggable: false, alt: '' });
    const d = el('div', { class: 'iv-tile' }, img);
    d.insertAdjacentHTML('beforeend', MARKS);
    d._img = img; d._pw = d.lastChild;
    this.icons.apply(img, en.item);
    return d;
  }

  _paint(d, en) {
    const it = en.item;
    d._entry = en;
    const up = G.upgrades?.info?.(it), lvl = G.player?.level || 1, dur = it.maxDurability > 0 ? it.durability / it.maxDurability : 1;
    const cls = ['iv-tile', 'has', `r-${it.rarity}`];
    if (up?.up && this.kind !== 'shop' && this.kind !== 'buyback') cls.push('is-up');
    if (it.fav) cls.push('is-fav'); else if (it.junk) cls.push('is-junk');
    if ((it.reqLevel || 1) > lvl) cls.push('is-lock');
    if (dur <= 0) cls.push('is-broken'); else if (dur <= 0.25) cls.push('is-low');
    if (en.fresh) cls.push('fresh');
    if (this.selected && this.selected === it.uid) cls.push('sel');
    if (d.classList.contains('flash')) cls.push('flash');
    if (d.classList.contains('anvil')) cls.push('anvil');
    const c = cls.join(' ');
    if (d.className !== c) d.className = c;
    const n = this.price ? this.price(it).toLocaleString(G.i18n?.locale === 'en' ? 'en-US' : 'de-DE') : this.power ? String(itemPower(it)) : '';
    if (d._pw.textContent !== n) d._pw.textContent = n;
    if (this.price) d.classList.toggle('poor', G.inventory.gold < this.price(it));
  }

  /** list: bereits gefilterte und sortierte Einträge; free: leere Kacheln dahinter; glide: Kacheln gleiten an den neuen Ort. */
  render({ list = this.items(), free = Math.max(0, this.capacity - list.length), glide = false } = {}) {
    const g = this.el, seen = new Set();
    const from = glide ? new Map([...this.els].map(([u, d]) => [u, d.getBoundingClientRect()])) : null;
    const first = !this._once;
    this._once = true;
    list.forEach((en, i) => {
      const uid = en.item.uid;
      seen.add(uid);
      let d = this.els.get(uid);
      if (!d) { d = this._make(en); this.els.set(uid, d); if (!first) d.classList.add('flash'); }
      this._paint(d, en);
      if (g.children[i] !== d) g.insertBefore(d, g.children[i] || null);
    });
    for (const [uid, d] of this.els) if (!seen.has(uid)) { d.remove(); this.els.delete(uid); if (this.hover === d) { this.hover = null; this._leave(); } }
    while (this.empty.length > free) this.empty.pop().remove();
    while (this.empty.length < free) { const d = el('div', { class: 'iv-tile empty' }); this.empty.push(d); g.appendChild(d); }
    if (from) {
      const view = g.parentElement.getBoundingClientRect(), moves = [];
      for (const [uid, d] of this.els) {
        const a = from.get(uid), b = d.getBoundingClientRect();
        if (!a || b.top > view.bottom || b.bottom < view.top || (a.left === b.left && a.top === b.top)) continue;
        moves.push([d, a.left - b.left, a.top - b.top]);
      }
      for (const [d, x, y] of moves) d.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' });
    }
  }

  flash(uid) {
    const d = this.els.get(uid);
    if (!d) return;
    d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash');
  }
}
