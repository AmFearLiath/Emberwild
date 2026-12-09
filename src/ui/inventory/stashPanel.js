// Stash panel (Brief #83): the stash shared by every character — tabs of 10 × 10 cells (save.stash.tabs). Opened by
// the town chest in pass 6; until then via F2 → Inventory → Open stash, or G.debug.openStash(). Shown left of the bag;
// Ctrl/Shift-click or right-click moves items between the two.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { ItemGrid } from './itemGrid.js';
import { STASH_TAB_NAMES } from '../../inventory/stash.js';

const CSS = `
#inv-stash { width: 556px; height: 690px; }
.sh-tabs { display: flex; justify-content: center; gap: 4px; margin: -4px 0 0; position: relative; z-index: 1; }
.sh-tab { position: relative; min-width: 66px; height: 30px; box-sizing: border-box; padding: 5px 14px 0; text-align: center; cursor: pointer;
  font-family: var(--font-display); font-size: 15px; letter-spacing: .12em; color: #9a8466;
  border: 1px solid #4a3622; border-bottom: none; border-radius: 6px 6px 0 0; background: linear-gradient(180deg, #2c2219, #120d0a);
  box-shadow: inset 0 1px 0 rgba(255,220,180,.1), 0 -2px 6px rgba(0,0,0,.5); transition: color .12s, background .12s; }
.sh-tab::before { content: ""; position: absolute; left: 6px; right: 6px; top: 3px; height: 1px; background: linear-gradient(90deg, transparent, rgba(200,140,80,.35), transparent); }
.sh-tab:hover { color: #f0dcb8; }
.sh-tab.on { color: #ffe6b8; height: 34px; margin-top: -4px; background: linear-gradient(180deg, #4e3420, #1a110b); border-color: #b07a40;
  text-shadow: 0 0 10px rgba(255,140,60,.55); box-shadow: inset 0 1px 0 rgba(255,220,180,.2), 0 -3px 12px rgba(255,120,40,.25); }
.sh-tab .ct { position: absolute; top: -7px; right: -6px; min-width: 16px; height: 16px; padding: 0 3px; box-sizing: border-box; border-radius: 8px;
  font-family: var(--font-body); font-size: 10px; line-height: 15px; letter-spacing: 0; color: #f6e2c0; background: #5a2a10; border: 1px solid #b0703a; }
.sh-tab .ct:empty, .sh-tab .ct.zero { display: none; }
.sh-wrap { display: flex; justify-content: center; }
.sh-foot { display: flex; justify-content: space-between; align-items: center; margin: 12px 22px 0; font-size: 12px; color: #8f7f66; }
`;

export class StashPanel {
  constructor(ui, panel) {
    injectCSS('inv-stash', CSS);
    this.ui = ui;
    this.panel = panel;
    this.tab = 0;
    this.grid = new ItemGrid({
      grid: G.stash.grid(0), cell: 48, kind: 'stash', icons: ui.icons, drag: ui.drag, context: 'stash',
      onRightClick: (entry) => ui.quickMove({ kind: 'stash', entry }),
    });
    this.tabsEl = el('div', { class: 'sh-tabs' });
    this.info = el('span');
    this.sortBtn = el('button', { class: 'ip-btn', text: G.t?.('inventory.sort') || 'Sort tab', onclick: () => { if (G.stash.grid(this.tab).sort()) G.audio?.play?.('ui_drop'); ui.renderAll(); } });
    this.subEl = panel.sub;
    this.subEl.textContent = G.t?.('inventory.shared_stash') || 'Shared by all your heroes';
    panel.body.append(this.tabsEl, el('div', { class: 'sh-wrap' }, this.grid.el), el('div', { class: 'sh-foot' }, this.info, this.sortBtn));
    G.events?.on?.('locale:changed', () => {
      this.subEl.textContent = G.t?.('inventory.shared_stash') || 'Shared by all your heroes';
      if (this.sortBtn) this.sortBtn.textContent = G.t?.('inventory.sort') || 'Sort tab';
      this.render();
    });
  }

  setTab(i) {
    if (this.ui.drag.hand && this.ui.drag.hand.origin.kind === 'stash') { /* keep the origin tab valid: item returns to its own tab on cancel */ }
    this.tab = Math.max(0, Math.min(G.stash.count - 1, i));
    this.grid.setGrid(G.stash.grid(this.tab));
    this.render();
  }

  render() {
    const n = G.stash.count;
    if (this.tabsEl.children.length !== n) {
      this.tabsEl.innerHTML = '';
      for (let i = 0; i < n; i++) {
        const t = el('div', { class: 'sh-tab tab', dataset: { tab: String(i) }, onclick: () => this.setTab(i) }, STASH_TAB_NAMES[i] || String(i + 1), el('span', { class: 'ct' }));
        this.tabsEl.appendChild(t);
      }
    }
    [...this.tabsEl.children].forEach((t, i) => {
      t.classList.toggle('on', i === this.tab);
      const ct = t.querySelector('.ct');
      ct.textContent = String(G.stash.tabs[i].length);
      ct.classList.toggle('zero', !G.stash.tabs[i].length);
    });
    this.grid.setGrid(G.stash.grid(this.tab));
    this.grid.render();
    const free = G.stash.grid(this.tab).freeCells();
    const tabName = STASH_TAB_NAMES[this.tab] || (this.tab + 1);
    this.info.textContent = G.t?.('inventory.tab_info', { tab: tabName, items: G.stash.tabs[this.tab].length, free })
      || `Tab ${tabName} · ${G.stash.tabs[this.tab].length} items · ${free} free cells`;
  }
}
