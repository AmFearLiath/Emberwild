// Gemeinsame Bausteine von Bestiarium und Forschung: Texte, Zeichen, Wertezeilen, Kosten, Fenstergerüst mit 3D-Bühne.
import { G } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { el, loadCSS } from '../dom.js';
import { hideItemTooltip } from '../inventory/tooltipView.js';
import { STATS, sheet, MUT_COLOR, GRADES, gradeOf, roleOf, mutStats, petHit, rideFx, vitals, bondLevel } from '../../entities/animals/sheet.js';
import { lab } from '../../entities/animals/lab.js';
import { portraits } from './portraits.js';
import { BeastStage } from './stage.js';
import { setArtVars } from '../inventory/panelStyle.js';
import { setBeastArt } from './art.js';
import { closeMenu } from './list.js';

export const tb = (k, p) => G.t(`beasts.${k}`, p);
export const tl = (k, p) => G.t(`lab.${k}`, p);
export const fmt = (n) => Math.round(n).toLocaleString(G.i18n?.getLocale?.() === 'en' ? 'en-US' : 'de-DE');
export const dec = (n, d = 1) => n.toLocaleString(G.i18n?.getLocale?.() === 'en' ? 'en-US' : 'de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
export const speciesName = (id) => tb(`species.${id}`);
export const rankName = (c) => tb('rank', { n: GRADES[c.tier] || c.tier });

const svg = (p) => `<svg viewBox="0 0 24 24">${p}</svg>`;
export const ICON = {
  mount: svg('<path d="M4 20c0-5 2-8 5-10l-1-4 4 2c4 0 7 3 8 7l-3 1-3-2c-1 3-1 4 0 6"/><path d="M13 10h.01"/>'),
  pet: svg('<circle cx="6.5" cy="10" r="1.8"/><circle cx="11" cy="6.5" r="1.9"/><circle cx="16" cy="7.5" r="1.8"/><circle cx="18.7" cy="12.2" r="1.6"/><path d="M8 17c0-3 2-5 4.500-5s5 2.500 4.500 5.500c-.4 2-2.500 1.500-4.500 1.500s-4.500.5-4.500-2z"/>'),
  herd: svg('<path d="M4 10h16M4 15h16M6 7v12M12 7v12M18 7v12"/>'),
  life: svg('<path d="M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.500C20 15 12 20 12 20z"/>'),
  speed: svg('<path d="M3 8h9M2 12h7M4 16h8"/><path d="m13 6 6 6-6 6"/>'),
  energy: svg('<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>'),
  power: svg('<path d="m5 19 9-9M14 10l5-6 1 1-6 5M4 16l4 4"/>'),
  armor: svg('<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/>'),
  food: svg('<path d="M12 8c-4-3-8 0-7 5 .6 4 4 8 7 6 3 2 6.400-2 7-6 1-5-3-8-7-5zM12 8c0-2 1-4 3-4"/>'),
  hand: svg('<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V5.500a1.500 1.500 0 0 1 3 0V13l1.500-2a1.500 1.500 0 0 1 2.500 1.500L17 19c-1 2-3 2-5 2-4 0-5-3-5-9z"/>'),
  sample: svg('<path d="M10 3h4M11 3v6l-5 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-5-9V3"/><path d="M8 15h8"/>'),
  essence: svg('<path d="m12 3 6 8-6 10L6 11z"/><path d="M6 11h12"/>'),
  gold: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.500 10h4a1.500 1.500 0 0 1 0 3h-3a1.500 1.500 0 0 0 0 3h4"/>'),
  wood: svg('<path d="M4 15 17 5a3 3 0 0 1 3 4L7 19a2.5 2.5 0 0 1-3-4z"/><circle cx="18" cy="7" r="1.2"/>'),
  stone: svg('<path d="m5 18 2-9 6-4 6 5-2 8z"/>'),
  iron: svg('<path d="m4 17 3-6h10l3 6zM7 11l2-4h6l2 4"/>'),
  know: svg('<path d="M4 5c3-1 6 0 8 2 2-2 5-3 8-2v13c-3-1-6 0-8 2-2-2-5-3-8-2z"/><path d="M12 7v13"/>'),
  train: svg('<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>'),
  mutate: svg('<path d="M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9M8.500 6h7M8.500 18h7"/>'),
  breed: svg('<circle cx="8" cy="8" r="4"/><circle cx="16" cy="8" r="4"/><path d="M12 12v8M9 17h6"/>'),
  companion: svg('<path d="M12 3 5 6v5c0 4.8 3 8.2 7 10 4-1.8 7-5.2 7-10V6z"/><path d="M9.5 11.5 11.5 13.5 15 9.5"/>'),
  buildings: svg('<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-5h6v5M9 12h.01M15 12h.01"/>'),
  forge: svg('<path d="M4 14h16v3H4zM6 17l-1 4h14l-1-4M13 4l6 6-3 3-6-6zM10 10l-4 4"/>'),
  spells: svg('<path d="m12 3 2.2 6.2L20 12l-5.8 2.8L12 21l-2.2-6.2L4 12l5.8-2.8z"/>'),
  vaelith: svg('<circle cx="12" cy="12" r="9"/><path d="m12 4 6 8-6 8-6-8z"/><circle cx="12" cy="12" r="2.2"/>'),
  rarity: svg('<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/>'),
  cadence: svg('<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3.5 2"/>'),
  forage: svg('<circle cx="12" cy="12" r="9"/><path d="m16.2 7.8-2.4 6.2-6 2.2 2.4-6.2z"/>'),
  harvest: svg('<path d="M12 21V9"/><path d="M12 13c-4 0-7-2.8-7-7 4.2 0 7 2.8 7 7z"/><path d="M12 10c4 0 7-2.8 7-7-4.2 0-7 2.8-7 7z"/>'),
  fortress: svg('<path d="M4 21h16M6 21V8h12v13M4 8V4h3v2h3V4h4v2h3V4h3v4M10 21v-5a2 2 0 0 1 4 0v5"/>'),
  harmony: svg('<path d="M12 21c-4.5-3-7-6.5-7-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 14.5 16.5 18 12 21z"/><path d="M12 10v6M9 13h6"/>'),
  mastery: svg('<path d="M3 20h18M5 17 12 4l7 13"/><path d="M9 13h6"/>'),
  weapons: svg('<path d="m4 20 5-5M9 15 19 5l1-1-1 1M13 6l5 5M6 12l6 6"/>'),
  temper: svg('<path d="M12 3c2.5 3.5 5 5.5 5 9a5 5 0 0 1-10 0c0-1.9.9-3.6 2-5 .3 1.4 1.2 2.4 2.2 2.5C10.8 7.5 11.4 5.2 12 3z"/>'),
  flow: svg('<path d="M12 3c4 4.5 6 7.4 6 10.2a6 6 0 0 1-12 0C6 10.4 8 7.5 12 3z"/>'),
  fire: svg('<path d="M12 2.5c3 4 5.5 6.4 5.5 10a5.5 5.5 0 1 1-11 0c0-2.1 1-4 2.3-5.6.3 1.5 1.3 2.6 2.4 2.7C10.9 7.5 11.4 5 12 2.5z"/>'),
  frost: svg('<path d="M12 2v20M4.9 6.5l14.2 11M19.1 6.5 4.9 17.5M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>'),
  lightning: svg('<path d="M13 2 4.5 13.5h6.5L9.5 22 19.5 10.5H13z"/>'),
  shadow: svg('<path d="M18.5 14.5A7.5 7.5 0 0 1 9.5 5.5a7.5 7.5 0 1 0 9 9z"/>'),
  physical: svg('<path d="m5 19 10-10M15 9l4-4M13 5l6 6M4 15l5 5"/>'),
  veil: svg('<path d="M3 10c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0"/>'),
  crystal: svg('<path d="m12 2 7 7-7 13L5 9z"/><path d="M5 9h14M12 2v20"/>'),
  stats: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  gear: svg('<path d="M4 8c4-3 12-3 16 0l-2 5c-3 1-9 1-12 0zM8 13v5M16 13v5M6 18h4M14 18h4"/>'),
  bags: svg('<path d="M6 9h12l1 11H5zM9 9V6a3 3 0 0 1 6 0v3M5 13h14"/>'),
  set: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  pen: svg('<path d="m5 19 1-4L16 5l3 3L9 18z"/>'),
  star: svg('<path d="m12 3.500 2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6-4.400-4.200 6-.8z"/>'),
  sort: svg('<path d="M4 6h16M4 12h11M4 18h6"/>'),
  dir: svg('<path d="M12 4v15M6 13l6 6 6-6"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  prev: svg('<path d="m15 5-7 7 7 7"/>'), next: svg('<path d="m9 5 7 7-7 7"/>'),
  check: svg('<path d="m5 12.500 4.500 4.500L19 7"/>'),
  lock: svg('<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'),
  part: svg('<path d="M5 21V4h9v17M3 21h18M14 12h7M18 9l3 3-3 3"/>'),
  tidy: svg('<path d="M19 4 11 12M8 10l6 6-2 1c-1 3-3 4-8 4 1-2 1-3 1-5s1-4 2-5zM9 14l-1 4"/>'),
  way_wild: svg('<path d="M5 20C5 10 11 5 20 4c0 9-4 15-12 15"/><path d="M4 21c2-5 5-8 10-11"/>'),
  way_farm: svg('<path d="M3 11 12 4l9 7M5 10v10h14V10"/><path d="M9.500 20v-6h5v6M9.500 14l5 6M14.500 14l-5 6"/>'),
  way_meat: svg('<path d="M4 14 14 4c3 0 6 3 6 6L10 20c-3 1-7-3-6-6z"/><path d="M14 4c0 3 3 6 6 6M8 14l2 2"/>'),
  way_lab: svg('<path d="M10 3h4M11 3v6l-5 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-5-9V3"/><path d="M8 15h8"/>'),
  find: svg('<circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/>'),
  heart: svg('<path d="M12 20S4 15 4 9.500A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.500C20 15 12 20 12 20z"/>'),
};

export const btn = (text, onclick, cls = '') => el('button', { type: 'button', class: `bt ${cls}`, text, onclick });
export const face = (c, cls = 'bst-face') => { const i = el('img', { class: cls, alt: '', draggable: false }); portraits.apply(i, c.speciesId); return el('span', { class: `${cls}-w r-${c.rarity}` }, i); };

/** Mutationen eines Tieres als kleine Zeichen: Farbe und Grad. */
export const mutChips = (c, names) => (c.genetics?.mutations || []).map((m) => el('span', { class: 'mut', style: `--mc:${MUT_COLOR[m]}`, title: `${tb(`mut.${m}.name`)} ${GRADES[gradeOf(c, m)]}` }, names ? `${tb(`mut.${m}.name`)} ` : null, el('b', { text: GRADES[gradeOf(c, m)] })));

/** Vollständige Beschreibung einer Mutation für dieses Tier; ohne eigenen Grad so, wie Grad I wirkte. */
export function mutText(c, m) {
  const g = gradeOf(c, m) || 1, role = roleOf(c), n = role === 'pet' ? petHit(m, g) : rideFx(m, g);
  return [tb(`mut.${m}.desc`), tb(`mut.${m}.stats`, mutStats(m, g)), role === 'herd' ? '' : tb(`mut.${m}.${role}`, { n: dec(n, n < 5 ? 1 : 0) })].join(' ');
}

/** Kosten mit roter Schrift, wo etwas fehlt. */
const RES_LABEL = { samples: 'Proben', essence: 'Essenz', food: 'Nahrung', gold: 'Gold', wood: 'Holz', stone: 'Stein', iron: 'Eisen' };
export function costRow(cost) {
  const out = el('span', { class: 'cost' });
  for (const k of ['samples', 'essence', 'food', 'wood', 'stone', 'iron', 'gold']) if (cost?.[k]) {
    const miss = k === 'samples' ? lab.samples < cost[k] : !G.settlement?.canAfford?.({ [k]: cost[k] });
    const tip = tl(`res.${k}`) || RES_LABEL[k];
    out.append(el('span', { class: `c-${k}${miss ? ' miss' : ''}`, title: tip, html: `${ICON[k === 'samples' ? 'sample' : k] || ''}<b>${fmt(cost[k])}</b>` }));
  }
  return out;
}

/** Ertrag: wie costRow, aber als Gewinn. */
export const gainRow = (y) => el('span', { class: 'cost gain' }, ['gold', 'essence', 'food', 'samples'].filter((k) => y[k]).map((k) => el('span', { class: `c-${k}`, title: tl(`res.${k}`), html: `${ICON[k === 'samples' ? 'sample' : k]}<b>+${fmt(y[k])}</b>` })));

/** Stern für Favoriten. */
export function starBtn(c, then) {
  return el('button', { type: 'button', class: `star${c.fav ? ' on' : ''}`, title: tb(c.fav ? 'fav.off' : 'fav.on'), attrs: { 'aria-pressed': !!c.fav }, html: ICON.star, onclick: (e) => { e.stopPropagation(); G.animals.toggleFav(c.id); G.audio?.play?.('ui_click'); then?.(); } });
}

const amount = (k, S) => (k === 'life' ? fmt(S.life) : k === 'speed' ? `${dec(S.speed)} m/s` : k === 'energy' ? fmt(S.energy) : k === 'power' ? fmt(S.power) : `${Math.round(S.role === 'mount' ? S.guard : S.armor)} %`);
const raw = (k, S) => (k === 'armor' ? (S.role === 'mount' ? S.guard : S.armor) : S[k]);
/** Balkenlänge: gegen einen festen Bestwert, damit sich Tiere vergleichen lassen. */
const FULL = { life: 5, power: 5.5, energy: 3.2, armor: 75 };
const share = (k, S) => { if (k === 'speed') return S.role === 'mount' ? (S.rideMul - 1) / 3.6 : (S.speedMul - 0.8) / 1.1; if (k === 'armor') return raw(k, S) / FULL.armor; const mul = S.parts[k].reduce((m, x) => m * (1 + x.p / 100), 1); return mul / FULL[k]; };

/** Wertezeile mit Balken; next: Werte nach der geplanten Änderung. Der Titel schlüsselt auf, woher der Wert kommt. */
export function statRow(k, S, next) {
  const label = tb(k === 'armor' && S.role === 'mount' ? 'stat.guard' : `stat.${k}`), a = raw(k, S), b = next ? raw(k, next) : a, d = b - a;
  const why = S.parts[k].map((x) => `${tb(`part.${x.k}`)}  ${x.p > 0 ? '+' : '−'}${dec(Math.abs(x.p), 0)} %`).join('\n');
  const delta = Math.abs(d) < 0.05 ? null : el('i', { class: d > 0 ? 'up' : 'down', text: `${d > 0 ? '+' : '−'}${k === 'speed' ? dec(Math.abs(d)) : fmt(Math.max(1, Math.abs(d)))}` });
  const w = (S2) => `${Math.max(2, Math.min(100, share(k, S2) * 100)).toFixed(1)}%`;
  return el('div', { class: `st k-${k}`, title: `${label}: ${tb(`stat_tip.${k === 'armor' && S.role === 'mount' ? 'guard' : k}`)}${why ? `\n\n${why}` : ''}` },
    el('span', { class: 'st-i', html: ICON[k] }), el('span', { class: 'st-n', text: label }), el('b', { text: amount(k, next || S) }), delta,
    el('span', { class: 'st-b' }, next && d > 0 ? el('u', { style: `width:${w(next)}` }) : null, el('i', { style: `width:${w(next && d < 0 ? next : S)}` })));
}
export const statList = (S, next) => [...STATS, 'armor'].map((k) => statRow(k, S, next));

export function vitalBar(c) {
  const hp = vitals(c);
  return el('span', { class: `vit${hp < 0.25 ? ' low' : ''}`, title: tb('vital_tip', { n: Math.round(hp * 100) }) }, el('i', { style: `width:${(hp * 100).toFixed(1)}%` }));
}
export const hearts = (c) => el('span', { class: 'hearts', title: tb('bond_tip', { n: bondLevel(c), v: (c.bond || 0) % 100 }) }, [1, 2, 3, 4, 5].map((i) => el('i', { class: bondLevel(c) >= i ? 'on' : '', html: ICON.heart, style: bondLevel(c) + 1 === i ? `--p:${(c.bond || 0) % 100}%` : '' })));

/** Umschalter mit zwei bis vier Möglichkeiten. */
export function choice(value, options, onPick) {
  return el('div', { class: 'choice', attrs: { role: 'radiogroup' } }, options.map(([v, label, tip]) => el('button', { type: 'button', class: v === value ? 'on' : '', title: tip || '', text: label, attrs: { role: 'radio', 'aria-checked': v === value }, onclick: () => { if (v !== value) { G.audio?.play?.('ui_click'); onPick(v); } } })));
}

/** Karte eines Tieres in der Liste. tick: im Aufräumen ausgewählt (true/false), sonst undefined. */
export function beastCard(c, { on, tag, tick, onclick, onstar }) {
  const bulk = tick !== undefined, hp = vitals(c);
  const card = el('div', { class: `card r-${c.rarity}${on ? ' on' : ''}${tick ? ' tick' : ''}${bulk && c.fav ? ' safe' : ''}`, tabIndex: 0, attrs: { role: 'button', 'aria-pressed': !!(bulk ? tick : on) }, onclick },
    face(c), el('div', { class: 'card-t' }, el('b', { text: c.name }), el('span', { class: 'sub' }, `${speciesName(c.speciesId)} · ${rankName(c)}`, mutChips(c)), tag ? el('em', { text: tag }) : null, hp < 0.995 ? vitalBar(c) : null),
    el('div', { class: 'card-x' }, bulk ? el('span', { class: 'box', title: c.fav ? tb('fav.safe') : '', html: c.fav ? ICON.lock : tick ? ICON.check : '' }) : starBtn(c, onstar), el('span', { class: 'rt', title: tb('rating_tip'), text: fmt(sheet(c).rating) })));
  card.addEventListener('keydown', (e) => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onclick(e); } });
  return card;
}

/** Schriftgröße eines Namens so wählen, dass er ganz in seine Breite passt. */
const pen = document.createElement('canvas').getContext('2d');
export function fitText(node, text, max, big, small) {
  pen.font = `600 100px ${getComputedStyle(node).fontFamily}`;
  const w = pen.measureText(text).width / 100, size = Math.max(small, Math.min(big, max / Math.max(0.1, w)));
  node.style.fontSize = `${size.toFixed(1)}px`;
  return w * size;
}

/**
 * Bildschirmfüllendes Fenster mit 3D-Bühne. Unterklassen füllen this.root und bieten
 *   render(), stageRect() → DOMRect der Bühne, onOpen(), keys [Aktion in den Einstellungen]
 */
export class BeastWindow {
  constructor(id, theme, action) {
    loadCSS('beasts', './src/ui/styles/beasts.css?v=5');
    setArtVars(); setBeastArt();
    this.id = id; this.action = action;
    this.stage = new BeastStage(theme);
    this.root = el('div', { id, class: `bw bw-${theme} interactive hidden` });
    (document.getElementById('ui') || document.body).appendChild(this.root);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    G.ui.register(id, { modal: true, pauses: true, onEsc: () => closeMenu() || this.closeLayer(), onOpen: () => this._opened(), onClose: () => this._closed() });
    G.loop.add(`ui_${id}`, ORDER.ui - 0.4, (dt) => this._frame(dt), { real: true });
    const mark = () => { this.dirty = true; };
    for (const ev of ['stables:updated', 'lab:changed', 'mount:equipmentChanged', 'mount:storageChanged', 'pet:storageChanged', 'inventory:changed', 'gold:changed', 'locale:changed']) G.events.on(ev, mark);
    G.events.on('locale:changed', () => { this.built = false; });
    G.events.on('state:changed', ({ to }) => { if (['menu', 'dead', 'loading', 'photo', 'cinematic'].includes(to)) G.ui.close(id); });
    G.events.on('area:enter', () => { if (G.character) setTimeout(() => { if (!G.view) this.stage.prewarm().catch((e) => console.warn(`[${id}]`, e)); }, 2500); });
  }

  isOpen() { return G.ui.isOpen(this.id); }
  /** Dialog über dem Fenster; Esc und ein Klick daneben schließen ihn. */
  openLayer(node) {
    this.closeLayer();
    this.layer = el('div', { class: 'bw-layer', onpointerdown: (e) => { if (e.target === e.currentTarget) this.closeLayer(); } }, node);
    this.root.append(this.layer);
    G.audio?.play?.('ui_open');
  }
  closeLayer() { if (!this.layer) return false; this.layer.remove(); this.layer = null; this.dirty = true; return true; }
  toggle() { if (this.isOpen()) G.ui.close(this.id); else this.show(); }
  /** Öffnen, auf Wunsch gleich bei einem bestimmten Tier. */
  show(creatureId) { if (creatureId) this.pick = creatureId; if (this.isOpen()) this.render(); else G.ui.open(this.id); }
  close() { G.ui.close(this.id); }

  _opened() {
    for (const o of ['bestiary', 'beastlab', 'inventory', 'character', 'stash']) if (o !== this.id && G.ui.isOpen(o)) G.ui.close(o);
    document.documentElement.classList.add('iv-open', 'bw-open');
    this.root.classList.remove('hidden');
    this.stage.show();
    this.onOpen?.();
    if (!this.built) { this.build(); this.built = true; }
    this.render();
  }

  _closed() {
    hideItemTooltip(); closeMenu(); this.closeLayer();
    this.root.classList.add('hidden');
    this.stage.hide();
    if (!['bestiary', 'beastlab'].some((o) => o !== this.id && G.ui.isOpen(o))) document.documentElement.classList.remove('bw-open');
    if (!['bestiary', 'beastlab', 'inventory'].some((o) => o !== this.id && G.ui.isOpen(o))) document.documentElement.classList.remove('iv-open');
  }

  /** Ziehen dreht das Tier, das Mausrad holt es heran. */
  grab(host) {
    host.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target !== host) return;
      host.setPointerCapture(e.pointerId); host.classList.add('turning');
      let x = e.clientX;
      const move = (m) => { const d = (m.clientX - x) * 0.009; this.stage.yaw += d; this.stage.spin = d * 30; x = m.clientX; };
      const up = () => { host.classList.remove('turning'); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); };
      host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
    });
    host.addEventListener('wheel', (e) => { e.preventDefault(); this.stage.zoom = Math.max(0.8, Math.min(1.9, this.stage.zoom * (e.deltaY > 0 ? 0.9 : 1.1))); }, { passive: false });
  }

  _frame(dt) {
    const inp = G.input, open = this.isOpen();
    if (inp && (G.state === 'playing' || open) && inp.pressed(this.action)) { inp.consume(this.action); if (open || !G.ui.popupOpen()) this.toggle(); return; }
    if (!open) return;
    if (this.dirty && !this.layer && !this.root.contains(document.activeElement?.closest?.('input'))) this.render();
    const r = this.stageRect();
    this.stage.place(r.left + r.width / 2, r.top + r.height * (this.stageY || 0.54), Math.min(r.height * 0.66, r.width * 0.62));
    this.stage.update(dt);
  }

  keepScroll(node, fill) { const y = node.scrollTop; node.replaceChildren(); fill(); node.scrollTop = y; }
}
