// Reusable item grid component (bag, stash tabs; pass 6 merchant / blacksmith reuse it): renders a Grid model
// (src/inventory/grid.js) as engraved socket wells with multi-cell items, 3D item icons, rarity-coloured backgrounds and
// borders, an unusable (level too high) veil, a broken / low-durability mark, the green / red placement preview and
// hover tooltips. Interaction is delegated: item presses go to `drag.press(e, source)`, right-clicks to `onRightClick`.
//
//   const g = new ItemGrid({grid, cell: 48, kind: 'bag'|'stash'|..., icons, drag, onRightClick(entry, e), context})
//   g.el / g.render() / g.setGrid(grid) / g.hit(clientX, clientY, item, grab) → {x, y} | null / g.preview(rect, mode) / g.clearPreview()
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { itemSize } from '../../inventory/grid.js';
import { gridURL } from './art.js';
import { showItemTooltip, hideItemTooltip } from './tooltipView.js';

const CSS = `
.inv-grid { position: relative; background-size: 100% 100%; box-shadow: 0 0 0 1px #050404, 0 0 0 2px rgba(150,110,70,.28), 0 0 0 4px #0b0a09, 0 2px 14px rgba(0,0,0,.7), inset 0 0 18px rgba(0,0,0,.8); }
.inv-grid .gi-layer { position: absolute; inset: 0; }
.inv-item { position: absolute; box-sizing: border-box; border: 1px solid var(--ib); border-radius: 2px; cursor: pointer;
  background: radial-gradient(ellipse at 50% 58%, var(--ig) 0%, var(--ig2) 55%, rgba(8,6,5,.86) 100%);
  box-shadow: inset 0 0 0 1px rgba(0,0,0,.65), inset 0 0 14px var(--igl), 0 1px 3px rgba(0,0,0,.6); transition: filter .08s, box-shadow .12s; }
.inv-item:hover { filter: brightness(1.22); box-shadow: inset 0 0 0 1px rgba(0,0,0,.5), inset 0 0 18px var(--igl), 0 0 10px var(--igl), 0 0 0 1px var(--ib); }
.inv-item img { position: absolute; inset: 3px; width: calc(100% - 6px); height: calc(100% - 6px); object-fit: contain; pointer-events: none; image-rendering: auto; }
.inv-item img.pending { opacity: 0; }
.inv-item .gl { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: var(--font-display); font-size: 12px; color: var(--ib); opacity: .55; pointer-events: none; text-transform: uppercase; letter-spacing: .1em; text-align: center; }
.inv-item.r-common { --ib: rgba(160,150,135,.55); --ig: rgba(70,64,56,.42); --ig2: rgba(30,27,24,.6); --igl: rgba(200,190,170,.06); }
.inv-item.r-magic { --ib: rgba(111,141,255,.8); --ig: rgba(50,70,170,.42); --ig2: rgba(16,22,58,.62); --igl: rgba(111,141,255,.22); }
.inv-item.r-rare { --ib: rgba(255,213,74,.82); --ig: rgba(140,110,20,.42); --ig2: rgba(48,36,8,.62); --igl: rgba(255,213,74,.2); }
.inv-item.r-legendary { --ib: rgba(255,138,42,.95); --ig: rgba(190,80,10,.5); --ig2: rgba(64,22,4,.66); --igl: rgba(255,138,42,.32); }
.inv-item.r-unique { --ib: rgba(217,180,106,.95); --ig: rgba(150,118,50,.48); --ig2: rgba(50,38,16,.66); --igl: rgba(217,180,106,.3); border-style: double; border-width: 3px; }
.inv-item.r-legendary::after, .inv-item.r-unique::after { content: ""; position: absolute; inset: -1px; border-radius: 2px; pointer-events: none;
  box-shadow: 0 0 14px var(--igl), inset 0 0 12px var(--igl); opacity: .45; will-change: opacity; animation: invLegPulse 2.4s ease-in-out infinite; }
@keyframes invLegPulse { 50% { opacity: 1; } }
.inv-item.unusable::before { content: ""; position: absolute; inset: 0; background: rgba(140,12,6,.24); box-shadow: inset 0 0 10px rgba(255,40,20,.4); pointer-events: none; z-index: 1; }
.inv-item.broken img { filter: grayscale(.8) brightness(.6); }
.inv-item .dur { position: absolute; left: 3px; bottom: 3px; width: 7px; height: 7px; border-radius: 50%; z-index: 2; pointer-events: none; }
.inv-item.lowdur .dur { background: #ffa030; box-shadow: 0 0 5px #ff8a10; }
.inv-item.broken .dur { background: #ff3a20; box-shadow: 0 0 6px #ff2a10; }
.inv-item .upg { position: absolute; right: 3px; top: 3px; width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent;
  border-bottom: 10px solid #6be05a; filter: drop-shadow(0 0 3px rgba(80,240,60,.9)) drop-shadow(0 1px 1px #000); display: none; z-index: 2; pointer-events: none; }
.inv-item.upgrade .upg { display: block; }
.inv-item.held { opacity: .25; }
.inv-item.fresh { animation: invFresh 1.2s ease-out; }
@keyframes invFresh { 0% { filter: brightness(2.2); } 100% { filter: none; } }
.inv-item.swap-target { box-shadow: 0 0 0 2px #e8c060, inset 0 0 16px rgba(232,192,96,.45); }
.gi-preview { position: absolute; pointer-events: none; z-index: 5; border: 2px solid; border-radius: 2px; box-sizing: border-box; display: none; }
.gi-preview.ok { display: block; border-color: rgba(120,230,100,.95); background: rgba(80,200,60,.2); box-shadow: 0 0 12px rgba(100,230,80,.5), inset 0 0 14px rgba(100,230,80,.3); }
.gi-preview.swap { display: block; border-color: rgba(240,200,90,.95); background: rgba(220,170,50,.18); box-shadow: 0 0 12px rgba(240,200,90,.45), inset 0 0 14px rgba(240,200,90,.25); }
.gi-preview.bad { display: block; border-color: rgba(255,80,60,.95); background: rgba(220,40,20,.22); box-shadow: 0 0 12px rgba(255,60,40,.5), inset 0 0 14px rgba(255,60,40,.3); }
`;

export class ItemGrid {
  constructor(o) {
    injectCSS('inv-grid', CSS);
    this.grid = o.grid;
    this.cell = o.cell || 48;
    this.kind = o.kind || 'bag';
    this.icons = o.icons;
    this.drag = o.drag;
    this.onRightClick = o.onRightClick || null;
    this.context = o.context || this.kind;
    this.els = new Map();     // uid → element
    this.layer = el('div', { class: 'gi-layer' });
    this.prev = el('div', { class: 'gi-preview' });
    this.el = el('div', { class: `inv-grid interactive inv-grid-${this.kind}` }, this.layer, this.prev);
    this._sizeEl();
    this._fresh = new Set();
  }

  _sizeEl() {
    const g = this.grid;
    this.el.style.width = g.cols * this.cell + 'px';
    this.el.style.height = g.rows * this.cell + 'px';
    this.el.style.backgroundImage = `url(${gridURL(g.cols, g.rows, this.cell)})`;
  }

  setGrid(grid) {
    if (grid === this.grid) return;
    this.grid = grid;
    this._sizeEl();
    for (const e of this.els.values()) e.remove();
    this.els.clear();
    this.render();
  }

  /** Mark an item to flash once when it appears (new pickup). */
  flash(uid) { this._fresh.add(uid); }

  /** Sync the item elements with the model (keyed by uid). */
  render() {
    const seen = new Set();
    const lvl = (G.player && G.player.level) || 1;
    const C = this.cell;
    for (const e of this.grid.items) {
      const it = e.item;
      if (!it) continue;
      seen.add(it.uid);
      let d = this.els.get(it.uid);
      const s = itemSize(it);
      if (!d) {
        const img = el('img', { draggable: false, alt: '' });
        d = el('div', { class: 'inv-item', dataset: { uid: it.uid } }, img, el('div', { class: 'dur' }), el('div', { class: 'upg', title: 'Upgrade' }));
        d._img = img;
        this._bindItem(d);
        this.layer.appendChild(d);
        this.els.set(it.uid, d);
        if (this._fresh.has(it.uid)) { d.classList.add('fresh'); this._fresh.delete(it.uid); }
      }
      d._entry = e;
      d.style.left = e.x * C + 1 + 'px';
      d.style.top = e.y * C + 1 + 'px';
      d.style.width = s.w * C - 2 + 'px';
      d.style.height = s.h * C - 2 + 'px';
      const cls = `inv-item r-${it.rarity}`;
      if (d._cls !== cls) { d.className = cls; d._cls = cls; }
      d.classList.toggle('unusable', (it.reqLevel || 1) > lvl);
      const broken = it.maxDurability > 0 && it.durability <= 0;
      d.classList.toggle('broken', broken);
      d.classList.toggle('lowdur', !broken && it.maxDurability > 0 && it.durability / it.maxDurability <= 0.25);
      // pass 3: green ▲ = better than what is worn in its slot (item power; src/items/upgrade.js)
      d.classList.toggle('upgrade', !!(G.upgrades && G.upgrades.isUpgrade(it)));
      if (d._iconFor !== it.uid + (it.visual && it.visual.model)) {
        d._iconFor = it.uid + (it.visual && it.visual.model);
        this.icons.apply(d._img, it);
      }
    }
    for (const [uid, d] of this.els) if (!seen.has(uid)) { d.remove(); this.els.delete(uid); }
  }

  _bindItem(d) {
    d.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.drag.press(e, { kind: this.kind, owner: this, entry: d._entry, el: d });
    });
    d.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.drag.hand) { this.drag.cancel(); return; }
      hideItemTooltip();
      this.onRightClick?.(d._entry, e);
    });
    d.addEventListener('mouseenter', () => {
      if (this.drag.hand || !d._entry) return;
      showItemTooltip(d._entry.item, d.getBoundingClientRect(), { context: this.context });
      G.audio?.play?.('ui_hover');
    });
    d.addEventListener('mouseleave', () => hideItemTooltip());
  }

  /** Screen size of one cell (the sheet is CSS-scaled). */
  cellPx() {
    const r = this.el.getBoundingClientRect();
    return r.width / this.grid.cols;
  }

  /**
   * Target top-left cell for `item` held with its grab point (cells) under the cursor, or null when the cursor is
   * not over this grid. The rect is clamped into the grid (an item dropped at the edge snaps inside).
   */
  hit(cx, cy, item, grab) {
    const r = this.el.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
    const cp = r.width / this.grid.cols;
    const s = itemSize(item);
    let x = Math.round((cx - r.left) / cp - grab.x);
    let y = Math.round((cy - r.top) / cp - grab.y);
    x = Math.max(0, Math.min(this.grid.cols - s.w, x));
    y = Math.max(0, Math.min(this.grid.rows - s.h, y));
    return { x, y, w: s.w, h: s.h };
  }

  /** Show the placement preview: mode 'ok' | 'swap' | 'bad'. */
  preview(rect, mode, swapUid) {
    const C = this.cell;
    const p = this.prev;
    p.className = `gi-preview ${mode}`;
    p.style.left = rect.x * C + 'px';
    p.style.top = rect.y * C + 'px';
    p.style.width = rect.w * C + 'px';
    p.style.height = rect.h * C + 'px';
    for (const [uid, d] of this.els) d.classList.toggle('swap-target', uid === swapUid);
  }

  clearPreview() {
    this.prev.className = 'gi-preview';
    for (const d of this.els.values()) d.classList.remove('swap-target');
  }

  /** Dim the element of an item that is currently on the cursor (it is removed from the model while held). */
  elementOf(uid) { return this.els.get(uid) || null; }
}
