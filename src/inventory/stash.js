// G.stash: die Truhe, die sich alle Helden teilen – save.stash.tabs, jedes Fach mit 100 Plätzen (mindestens 4 Fächer).
// Geöffnet wird sie an der Truhe in Hallstein (G.ui.open('stash')).
//   G.stash.tabs (Rohdaten) / count / tab(i) → Pack / add(item, tab?) → Fach | -1 / remove(uid) → item / find(uid) / size
import { G } from '../core/G.js';
import { Pack } from './pack.js';

export const STASH_SLOTS = 100;
export const STASH_MIN_TABS = 4;
export const STASH_TAB_NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export class Stash {
  constructor() { this._packs = []; }

  /** Die Truhe im Spielstand ({tabs: [[{item}]]}), beim Zugriff angelegt und vervollständigt. */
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
  get size() { return this.tabs.reduce((n, t) => n + t.length, 0); }

  tab(i) {
    return this._packs[i] || (this._packs[i] = new Pack(STASH_SLOTS, () => this.tabs[i] || null, () => G.events.emit('stash:changed', { tab: i })));
  }

  hasRoom() { return this.tabs.some((t) => t.length < STASH_SLOTS); }

  /** Einlagern, zuerst im Fach `prefer`, dann in den anderen. → Fach oder -1, wenn alles voll ist */
  add(item, prefer = 0) {
    const n = this.count;
    for (let k = 0; k < n; k++) {
      const i = (prefer + k) % n;
      if (this.tab(i).add(item)) return i;
    }
    return -1;
  }

  /** → {tab, entry} oder null */
  find(uid) {
    for (let i = 0; i < this.count; i++) { const entry = this.tab(i).find(uid); if (entry) return { tab: i, entry }; }
    return null;
  }

  remove(uid) {
    const f = this.find(uid);
    if (!f) return null;
    this.tab(f.tab).remove(uid);
    return f.entry.item;
  }

  sanitize() {
    for (let i = 0; i < this.count; i++) for (const it of this.tab(i).sanitize()) this.add(it, i + 1);
  }
}
