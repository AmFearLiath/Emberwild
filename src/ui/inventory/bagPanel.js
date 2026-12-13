// Inventory panel (Brief #81, #87): the 10 × 6 bag grid, the purse (gold) and crafting materials (scrap, dust, embers),
// the potion belt counter, Sort, and a controls hint line.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { ItemGrid } from './itemGrid.js';
import { coinURL, materialURL } from './art.js';
import { POTION_CAP } from '../../data/economy.js';

const CSS = `
#inv-bag { width: 556px; height: 590px; }
#inv-bag .ip-inner { height: calc(100% + 10px); display: flex; flex-direction: column; }
#inv-bag .ip-title { margin-top: 0; }
#inv-bag .ip-body { flex: 1; display: flex; flex-direction: column; }
#inv-bag .bg-wrap { display: flex; justify-content: center; margin-top: 2px; }
.bg-ledger { display: grid; grid-template-columns: 1.35fr 1fr 1fr 1fr; gap: 8px; margin: 16px 22px 0; }
.bg-cur { position: relative; display: flex; align-items: center; gap: 8px; padding: 6px 9px 6px 6px; border: 1px solid rgba(160,110,60,.35); border-radius: 2px;
  background: linear-gradient(180deg, rgba(0,0,0,.45), rgba(0,0,0,.22)); box-shadow: inset 0 1px 0 rgba(255,220,170,.05), inset 0 0 12px rgba(0,0,0,.6); }
.bg-cur img { width: 30px; height: 30px; flex: none; filter: drop-shadow(0 2px 3px rgba(0,0,0,.7)); }
.bg-cur .n { font-family: var(--font-display); font-size: 16px; color: #f0e2c4; font-variant-numeric: tabular-nums; line-height: 1.1; }
.bg-cur .l { font-size: 10px; letter-spacing: .14em; text-transform: uppercase; color: #8f7f66; }
.bg-cur.gold .n { color: #ffd88a; text-shadow: 0 0 10px rgba(255,180,60,.35); font-size: 18px; }
.bg-cur.bump { animation: bgBump .5s ease-out; }
@keyframes bgBump { 0% { box-shadow: 0 0 16px rgba(255,200,90,.7), inset 0 0 12px rgba(255,190,80,.4); } 100% { box-shadow: inset 0 1px 0 rgba(255,220,170,.05), inset 0 0 12px rgba(0,0,0,.6); } }
.bg-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 14px 22px 0; }
.bg-belt { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--parch-dim); }
.bg-belt img { width: 30px; height: 30px; filter: drop-shadow(0 2px 3px rgba(0,0,0,.7)); }
.bg-belt b { font-family: var(--font-display); font-weight: 400; color: #ff9a8a; font-size: 16px; }
.bg-space { font-size: 12px; color: #8f7f66; letter-spacing: .04em; }
.bg-hint { margin: auto 22px 4px; padding-top: 12px; border-top: 1px solid rgba(200,140,80,.14); text-align: center; font-size: 11.5px; color: #7d705c; letter-spacing: .02em; line-height: 1.5; }
.bg-hint kbd { font-size: 10px; padding: 0 4px; border-color: #4a3c2c; background: #120e0b; color: #b8a27a; }
`;

export class BagPanel {
  constructor(ui, panel) {
    injectCSS('inv-bag', CSS);
    this.ui = ui;
    this.panel = panel;
    this.grid = new ItemGrid({
      grid: G.inventory.grid, cell: 48, kind: 'bag', icons: ui.icons, drag: ui.drag, context: 'bag',
      onRightClick: (entry) => ui.equipFromBag(entry),
    });
    const cur = (cls, img, label) => {
      const n = el('div', { class: 'n', text: '0' });
      const c = el('div', { class: `bg-cur ${cls}`, title: label }, el('img', { src: img, alt: '' }), el('div', {}, n, el('div', { class: 'l', text: label })));
      c._n = n;
      return c;
    };
    this.gold = cur('gold', coinURL(), 'Gold');
    this.scrap = cur('scrap', materialURL('scrap'), 'Scrap');
    this.dust = cur('dust', materialURL('dust'), 'Dust');
    this.embers = cur('embers', materialURL('embers'), 'Embers');
    this.potionImg = el('img', { alt: '' });
    this.potionN = el('b', { text: '0' });
    this.potionLabel = el('span', {}, this.potionN, ` / ${G.potions?.max || POTION_CAP} ${G.t?.('inventory.potions') || 'potions'}`);
    this.space = el('span', { class: 'bg-space' });
    const sortBtnText = G.t?.('inventory.sort') || 'Sort';
    const sortBtnTip = G.t?.('inventory.sort_tip') || 'Sort and pack the bag';
    this.sortBtn = el('button', { class: 'ip-btn', text: sortBtnText, title: sortBtnTip, onclick: () => { if (G.inventory.sort()) G.audio?.play?.('ui_drop'); ui.renderAll(); } });
    this.beltEl = el('div', { class: 'bg-belt', title: G.t?.('inventory.belt_potions') || 'Health potions on your belt (Q)' }, this.potionImg, this.potionLabel);
    panel.body.append(
      el('div', { class: 'bg-wrap' }, this.grid.el),
      el('div', { class: 'bg-ledger' }, this.gold, this.scrap, this.dust, this.embers),
      el('div', { class: 'bg-foot' },
        this.beltEl,
        this.space, this.sortBtn),
      el('div', { class: 'bg-hint', html: '<kbd>Right-click</kbd> equip / unequip &nbsp;·&nbsp; <kbd>Drag</kbd> move or swap &nbsp;·&nbsp; drag outside to drop<br><kbd>Ctrl</kbd>-click moves between bag and stash &nbsp;·&nbsp; hold <kbd>Shift</kbd> to compare' }),
    );
    ui.icons.request('drop_potion', null, 1, 1, (e) => { if (e.url) this.potionImg.src = e.url; });
    G.events?.on?.('locale:changed', () => {
      if (this.sortBtn) {
        this.sortBtn.textContent = G.t?.('inventory.sort') || 'Sort';
        this.sortBtn.title = G.t?.('inventory.sort_tip') || 'Sort and pack the bag';
      }
      if (this.beltEl) {
        this.beltEl.title = G.t?.('inventory.belt_potions') || 'Health potions on your belt (Q)';
      }
      this.render();
    });
    this._last = {};
  }

  render() {
    this.grid.render();
    const c = G.character;
    if (!c) return;
    const m = G.materials;
    const set = (box, v, key, text = String(v)) => {
      if (box._n.textContent !== text) box._n.textContent = text;
      if (this._last[key] !== undefined && v > this._last[key]) { box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); }
      this._last[key] = v;
    };
    set(this.gold, G.inventory.gold, 'gold', G.inventory.gold.toLocaleString('en-US'));
    set(this.scrap, m.scrap | 0, 'scrap');
    set(this.dust, m.dust | 0, 'dust');
    set(this.embers, m.embers | 0, 'embers');
    this.potionN.textContent = String(G.potions ? G.potions.count : c.potions | 0);
    if (this.potionLabel) {
      this.potionLabel.lastChild.textContent = ` / ${G.potions?.max || POTION_CAP} ${G.t?.('inventory.potions') || 'potions'}`;
    }
    const free = G.inventory.freeCells();
    this.space.textContent = free === 1 ? (G.t?.('inventory.one_free_cell') || '1 free cell') : (G.t?.('inventory.free_cells', { n: free }) || `${free} free cells`);
  }
}
