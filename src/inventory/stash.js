// G.stash (Brief #83; pass-3 contract): the stash shared between all characters — save.stash.tabs, each a 10 × 10 grid
// of [{item, x, y}] (≥ 4 tabs). Opened by the town chest in pass 6; until then via F2 / G.debug.openStash().
//   G.stash.tabs (raw arrays) / count / grid(i) → Grid / add(item, tab?) → tab index | -1 / remove(uid) → item / find(uid)
import { G } from '../core/G.js';
import { Grid } from './grid.js';

export const STASH_COLS = 10;
export const STASH_ROWS = 10;
export const STASH_MIN_TABS = 4;
export const STASH_TAB_NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export class Stash {
  constructor() {
    this.cols = STASH_COLS;
    this.rows = STASH_ROWS;
    this._grids = [];
  }

  /** The shared stash object in the save ({tabs: [[entries]]}), created / repaired on access. */
  get data() {
    const d = G.save && G.save.data;
    if (!d) return { tabs: [] };
    if (!d.stash || !Array.isArray(d.stash.tabs)) d.stash = { tabs: [] };
    const tabs = d.stash.tabs;
    for (let i = 0; i < tabs.length; i++) if (!Array.isArray(tabs[i])) tabs[i] = [];
    while (tabs.length < STASH_MIN_TABS) tabs.push([]);
    return d.stash;
  }

  get tabs() { return this.data.tabs; }
  get count() { return this.tabs.length; }

  /** Grid model of tab i. */
  grid(i) {
    if (!this._grids[i]) {
      this._grids[i] = new Grid(STASH_COLS, STASH_ROWS, () => this.tabs[i] || null,
        () => G.events.emit('stash:changed', { tab: i }));
    }
    return this._grids[i];
  }

  /** Auto-place, trying tab `prefer` first, then the others. → tab index or -1 when the whole stash is full. */
  add(item, prefer = 0) {
    const n = this.count;
    for (let k = 0; k < n; k++) {
      const i = (prefer + k) % n;
      if (this.grid(i).add(item)) return i;
    }
    return -1;
  }

  /** → {tab, entry} or null. */
  find(uid) {
    for (let i = 0; i < this.count; i++) { const e = this.grid(i).find(uid); if (e) return { tab: i, entry: e }; }
    return null;
  }

  remove(uid) {
    const f = this.find(uid);
    if (!f) return null;
    this.grid(f.tab).remove(uid);
    return f.entry.item;
  }

  /** Items in the whole stash. */
  get size() { let n = 0; for (const t of this.tabs) n += t.length; return n; }

  /** Repair every tab (overlaps / bad entries from old saves). */
  sanitize() {
    for (let i = 0; i < this.count; i++) {
      const lost = this.grid(i).sanitize();
      for (const it of lost) this.add(it, i + 1);
    }
  }
}
