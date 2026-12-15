// Suchen, Sortieren und Favoriten für alle Tierlisten (Bestiarium und Auswahlfenster der Forschung).
// Die Sortierung merkt sich der Spielstand; Auswahlfenster mit eigener Reihenfolge behalten ihre für sich.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { sheet, gradeOf, vitals } from '../../entities/animals/sheet.js';
import { lab } from '../../entities/animals/lab.js';
import { tb, speciesName, ICON } from './parts.js';

const RAR = ['common', 'magic', 'rare', 'legendary', 'unique'];
const mutSum = (c) => c.genetics.mutations.reduce((n, m) => n + gradeOf(c, m), 0);
/** Kennung → [Wert, beste Richtung]. −1: das Höchste zuerst. */
const SORTS = {
  rating: [(c) => sheet(c).rating, -1], tier: [(c) => c.tier, -1], rarity: [(c) => RAR.indexOf(c.rarity), -1], mut: [mutSum, -1],
  life: [(c) => sheet(c).life, -1], speed: [(c) => sheet(c).speed, -1], energy: [(c) => sheet(c).energy, -1], power: [(c) => sheet(c).power, -1],
  name: [(c) => c.name, 1], species: [(c) => speciesName(c.speciesId), 1], gen: [(c) => c.genetics.generation || 1, -1], bond: [(c) => c.bond || 0, -1],
  fresh: [(c, i) => i, -1], hurt: [(c) => vitals(c), 1],
};

let menu = null;
/** Schließt ein offenes Auswahlmenü; true, wenn eines offen war. */
export function closeMenu() { if (!menu) return false; menu.box.remove(); menu.btn.classList.remove('open'); document.removeEventListener('pointerdown', menu.off, true); menu = null; return true; }
export function openMenu(btn, host, options, value, onPick) {
  const same = menu?.btn === btn;
  closeMenu();
  if (same) return;
  const box = el('div', { class: 'bw-menu', attrs: { role: 'listbox' } }, options.map(([v, text]) => el('button', { type: 'button', class: v === value ? 'on' : '', text, attrs: { role: 'option', 'aria-selected': v === value }, onclick: () => { closeMenu(); G.audio?.play?.('ui_click'); onPick(v); } })));
  const off = (e) => { if (!box.contains(e.target) && !btn.contains(e.target)) closeMenu(); };
  menu = { box, btn, off };
  btn.classList.add('open'); host.append(box);
  document.addEventListener('pointerdown', off, true);
}

export class ListTools {
  /** extra: zusätzliche Sortierungen {id: [Wert(c), Richtung]}; die erste ist dann die Vorgabe. */
  constructor(onChange, extra = null) {
    this.q = ''; this.onlyFav = false; this.onChange = onChange;
    this.sorts = { ...(extra || {}), ...SORTS };
    this.own = extra ? { sort: Object.keys(extra)[0], rev: false } : null;
    this.find = el('input', { type: 'text', class: 'bw-find', placeholder: tb('find'), attrs: { 'aria-label': tb('find') } });
    this.find.addEventListener('input', () => { this.q = this.find.value.trim().toLowerCase(); onChange(); });
    this.find.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); else this.find.blur(); });
    this.sortBtn = el('button', { type: 'button', class: 'tool sort', title: tb('sort.tip'), onclick: () => openMenu(this.sortBtn, this.row, Object.keys(this.sorts).map((k) => [k, tb(`sort.${k}`)]), this.view.sort, (k) => { this.view.sort = k; this.view.rev = false; this.draw(); onChange(); }) });
    this.dirBtn = el('button', { type: 'button', class: 'tool dir', title: tb('sort.dir'), html: ICON.dir, onclick: () => { this.view.rev = !this.view.rev; G.audio?.play?.('ui_click'); this.draw(); onChange(); } });
    this.favBtn = el('button', { type: 'button', class: 'tool fav', title: tb('fav.only'), html: ICON.star, onclick: () => { this.onlyFav = !this.onlyFav; G.audio?.play?.('ui_click'); this.draw(); onChange(); } });
    this.row = el('div', { class: 'bw-tools' }, this.sortBtn, this.dirBtn, this.favBtn);
    this.el = el('div', { class: 'bw-seek' }, el('label', { class: 'bw-search', html: ICON.find }, this.find), this.row);
    this.draw();
  }

  get view() { return this.own || (lab.state.view ||= { sort: 'rating', rev: false }); }
  clear() { this.q = this.find.value = ''; this.onlyFav = false; this.draw(); }

  draw() {
    const { sort, rev } = this.view, d = (this.sorts[sort] || this.sorts.rating)[1] * (rev ? -1 : 1);
    this.sortBtn.innerHTML = `${ICON.sort}<span>${tb(`sort.${this.sorts[sort] ? sort : 'rating'}`)}</span>${ICON.down}`;
    this.dirBtn.classList.toggle('up', d > 0);
    this.favBtn.classList.toggle('on', this.onlyFav); this.favBtn.setAttribute('aria-pressed', this.onlyFav);
  }

  /** Gefiltert und sortiert. first: steht immer oben (das gewählte Reittier), danach die Favoriten. */
  apply(list, first = null) {
    const { sort, rev } = this.view, [get, dir] = this.sorts[sort] || this.sorts.rating, d = dir * (rev ? -1 : 1), q = this.q;
    return list.map((c, i) => ({ c, v: get(c, i), r: sheet(c).rating }))
      .filter(({ c }) => (!this.onlyFav || c.fav) && (!q || `${c.name} ${speciesName(c.speciesId)} ${c.genetics.mutations.map((m) => tb(`mut.${m}.name`)).join(' ')}`.toLowerCase().includes(q)))
      .sort((a, b) => (b.c.id === first) - (a.c.id === first) || !!b.c.fav - !!a.c.fav || (typeof a.v === 'string' ? a.v.localeCompare(b.v) : a.v - b.v) * d || b.r - a.r)
      .map((x) => x.c);
  }
}
