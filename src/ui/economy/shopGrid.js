// Shop grid: the inventory's ItemGrid (same sockets, 3D icons, rarity frames, tooltip) for merchant stock and the
// buy-back shelf — clicking (left or right) an item calls onPick(entry) instead of dragging it, every item shows its
// price on a small brass tag and the tooltip carries a "Click: buy" hint.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { ItemGrid } from '../inventory/itemGrid.js';
import { showItemTooltip, hideItemTooltip } from '../inventory/tooltipView.js';

const CSS = `
.inv-item .eco-pr { position: absolute; left: 50%; bottom: 2px; transform: translateX(-50%); z-index: 3; pointer-events: none; white-space: nowrap;
  font-family: var(--font-display); font-size: 10.5px; line-height: 13px; padding: 0 4px; color: #ffd88a; background: rgba(8,6,4,.86);
  border: 1px solid rgba(160,110,60,.6); border-radius: 2px; font-variant-numeric: tabular-nums; }
.inv-item .eco-pr.poor { color: #ff6a52; }
.inv-grid-shop .inv-item, .inv-grid-buyback .inv-item { cursor: pointer; }
`;

export class ShopGrid extends ItemGrid {
  /** o: ItemGrid options + {price(item) → gold, onPick(entry), hint(item) → string} */
  constructor(o) {
    super(o);
    injectCSS('eco-shopgrid', CSS);
    this.price = o.price;
    this.onPick = o.onPick;
    this.hintFn = o.hint;
  }

  _bindItem(d) {
    d.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      if (this.drag && this.drag.hand) return;     // carrying a bag item: the panel drop target handles it
      hideItemTooltip();
      if (d._entry) this.onPick?.(d._entry, e);
    });
    d.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.drag && this.drag.hand) { this.drag.cancel(); return; }
      hideItemTooltip();
      if (d._entry) this.onPick?.(d._entry, e);
    });
    d.addEventListener('mouseenter', () => {
      if ((this.drag && this.drag.hand) || !d._entry) return;
      const it = d._entry.item;
      showItemTooltip(it, d.getBoundingClientRect(), { context: this.context, hint: this.hintFn ? this.hintFn(it) : '' });
      G.audio?.play?.('ui_hover');
    });
    d.addEventListener('mouseleave', () => hideItemTooltip());
  }

  render() {
    super.render();
    if (!this.price) return;
    const gold = G.inventory ? G.inventory.gold : 0;
    for (const d of this.els.values()) {
      const it = d._entry && d._entry.item;
      if (!it) continue;
      let p = d._pr;
      if (!p) { p = d._pr = el('div', { class: 'eco-pr' }); d.appendChild(p); }
      const n = this.price(it);
      const txt = n.toLocaleString('en-US');
      if (p.textContent !== txt) p.textContent = txt;
      p.classList.toggle('poor', gold < n);
    }
  }
}
