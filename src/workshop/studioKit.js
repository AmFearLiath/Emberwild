// Gemeinsame Bedienelemente der Gebäude-Werkstatt: Zeichen, Vorschaubilder, Zahlenfelder, Schieber, Umschalter.
// Aussehen: src/ui/styles/studio.css (Leder, Bronze und Pergament wie im Baumodus).
import { el } from '../ui/dom.js';
import { UI_ICONS, attachTooltip } from '../ui/uiKit.js';
import { BLUEPRINT_SVGS, PART_REGISTRY, MATERIAL_PALETTES } from '../worldsys/buildingBlueprints.js';
import { thumbnailService } from './thumbnailRenderer.js';

const line = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const ICONS = {
  ...UI_ICONS,
  search: line('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
  sun: line('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/>'),
  moon: line('<path d="M20 14.5A8.3 8.3 0 019.5 4a8.3 8.3 0 1010.5 10.5z"/>'),
  check: line('<path d="M4.5 12.5l5 5L20 7"/>'),
  plus: line('<path d="M12 5v14M5 12h14"/>'),
  minus: line('<path d="M5 12h14"/>'),
  up: line('<path d="M6 14l6-6 6 6"/>'),
  down: line('<path d="M6 10l6 6 6-6"/>'),
  copy_up: line('<rect x="4" y="13" width="16" height="7" rx="1"/><path d="M12 10V3M8.5 6.5L12 3l3.5 3.5"/>'),
  broom: line('<path d="M19 4l-7 8M9 11l5 4.5-2 4.5H4l1-5z"/>'),
  pencil: line('<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/>'),
  grass: line('<path d="M4 20c0-5 1-8 3-11 0 4 1 7 2 11M11 20c0-6 1-11 3-15 1 5 1 10 1 15M17 20c0-4 1-6 3-8 0 3 0 5-.5 8"/>'),
  part: line('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  style: line('<path d="M4 20V9l8-6 8 6v11z"/><path d="M4 20L12 9l8 11M4 14h16"/>'),
  house: line('<path d="M3 11l9-7 9 7M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>'),
  entry: line('<path d="M6 21V4.5L15 3v18M3 21h18"/><path d="M12 12h.01M22 12h-4M19.5 9.5L17 12l2.5 2.5"/>'),
  plot: line('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>'),
  list: line('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'),
  strata: line('<rect x="4" y="3.5" width="16" height="17" rx="1"/><path d="M4 8h16M4 15.5h16M9 8v7.5M14.5 8v7.5"/>'),
  plan: line('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>'),
  wall: line('<rect x="3" y="4" width="18" height="16"/><path d="M3 4l18 16M21 4L3 20M12 4v16"/>'),
  window: line('<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M12 3v18M5 12h14"/>'),
  roof: line('<path d="M2 18L12 5l10 13z"/><path d="M7 18l5-6.5 5 6.5"/>'),
  floor: line('<path d="M2 14l10-6 10 6-10 6z"/><path d="M7 11l10 6M17 11L7 17"/>'),
  stairs: line('<path d="M3 20h4.5v-4.5H12V11h4.5V6.5H21"/>'),
  chair: line('<path d="M7 3v10h10M7 13v8M17 13v8M7 8h1"/>'),
  anvil: line('<path d="M3 7h17c0 3-3 5-6 5v3l3 4H8l3-4v-3C6 12 3 10 3 7z"/>'),
  wheat: line('<path d="M12 21V7M12 11c-3 0-4-2-4-4 3 0 4 2 4 4zM12 11c3 0 4-2 4-4-3 0-4 2-4 4zM12 16c-3 0-4-2-4-4 3 0 4 2 4 4zM12 16c3 0 4-2 4-4-3 0-4 2-4 4zM12 7c-1.5-1.5-1.5-3 0-4.500 1.500 1.500 1.500 3 0 4.500z"/>'),
  leaf: line('<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8"/>'),
  vase: line('<path d="M9 3h6l-1 4c3 2 4 4 4 7 0 4-2 7-6 7s-6-3-6-7c0-3 1-5 4-7z"/>'),
  lamp: line('<path d="M8 8h8l1.500 9h-11zM9.500 8V6a2.500 2.500 0 015 0v2M6 20h12M12 11v3"/>'),
  crown: line('<path d="M3 8l4.500 4L12 5l4.500 7L21 8l-2 11H5z"/>'),
  obelisk: line('<path d="M12 2.500l3 4-1 12h-4l-1-12zM6 21h12"/>'),
  fence: line('<path d="M5 8l2-2 2 2v12H5zM15 8l2-2 2 2v12h-4zM2 12h20M2 16h20"/>'),
};

/** Abteilungen des Katalogs. */
export const CATEGORIES = [
  { id: 'all', name: 'Alle', icon: 'catalog' },
  { id: 'wall', name: 'Wände', icon: 'wall', desc: 'Außenwände, Brüstungen und Hausecken' },
  { id: 'opening', name: 'Türen & Fenster', icon: 'window', desc: 'Türen, Rahmen, Scheiben und Läden' },
  { id: 'roof', name: 'Dächer', icon: 'roof', desc: 'Dächer, Giebel, Gauben und Schornsteine' },
  { id: 'foundation', name: 'Böden', icon: 'floor', desc: 'Dielen, Pflaster und Einfassungen' },
  { id: 'stairs', name: 'Treppen', icon: 'stairs', desc: 'Treppen, Podeste, Balkone und Stützen' },
  { id: 'furniture', name: 'Möbel', icon: 'chair', desc: 'Was man zum Wohnen braucht' },
  { id: 'production', name: 'Handwerk', icon: 'anvil', desc: 'Werkbänke, Ambosse und Waffenständer' },
  { id: 'farm', name: 'Hof', icon: 'wheat', desc: 'Ernte, Heu und Zäune' },
  { id: 'nature', name: 'Natur', icon: 'leaf', desc: 'Bäume, Sträucher und Ranken' },
  { id: 'decor', name: 'Zierde', icon: 'vase', desc: 'Banner, Fässer, Geschirr und Kleinkram' },
  { id: 'lighting', name: 'Licht', icon: 'lamp', desc: 'Laternen, Kerzen und Leuchter' },
  { id: 'sanctuary', name: 'Glut', icon: 'obelisk', desc: 'Obelisken, Portale und Feuerstellen' },
];

/** In welcher Abteilung ein Bauteil liegt. */
export function departmentOf(part) {
  const id = part.id;
  if (/chimney|win_roof/.test(id)) return 'roof';
  if (/fence/.test(id)) return 'farm';
  if (part.category === 'structure') return /door/.test(id) ? 'opening' : 'stairs';
  if (part.category === 'decor' && /_(win_|window_|shutters_)/.test(id)) return 'opening';
  if (part.category === 'citadel') return /bookcase/.test(id) ? 'furniture' : /woodpile/.test(id) ? 'farm' : 'sanctuary';
  return CATEGORIES.some((c) => c.id === part.category) ? part.category : 'decor';
}

const byId = new Map(PART_REGISTRY.map((p) => [p.id, p]));
export const partOf = (id) => byId.get(id) || null;
export const partName = (c) => c.wallTemplate?.name?.replace(/\s*\(.*\)$/, '') || partOf(c.assetId)?.name || 'Unbekanntes Bauteil';
export const RES_NAMES = { wood: 'Holz', stone: 'Stein', iron: 'Eisen', food: 'Nahrung', gold: 'Gold', essence: 'Glutessenz' };
export const TINT_KINDS = { wood: 'Holzbeize', cloth: 'Stofffarbe', stone: 'Steinlasur', glow: 'Leuchtfarbe' };
export const tintsOf = (part) => (part?.tintable ? [...new Set(part.tints || ['wood'])].filter((k) => TINT_KINDS[k]) : []);
export const palettes = (kind) => Object.values(MATERIAL_PALETTES).filter((p) => p.category === kind);

export const fmt = (v, d = 2) => Number(v || 0).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const parseNum = (t) => { const n = parseFloat(String(t).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

/** Trennstellen für lange Baubegriffe, damit schmale Karten sauber umbrechen. */
export const soft = (t) => t.replace(/([A-Za-zÄÖÜäöüß]{4,})(wand|mauer|gitter|fenster|portal|rahmen|sockel|balken|laterne|ständer|stein|schiefer|holz|dach|bank|stapel|balkon|ecke|treppe|boden|läden|stütze|kiste|obelisk)/g, '$1\u00AD$2');

export const ico = (name, cls = 'bm-i') => el('i', { class: cls, html: ICONS[name] || name });

export function tip(node, title, desc = '', shortcut = '') {
  attachTooltip(node, { title, desc, shortcut });
  node.setAttribute('aria-label', title);
  return node;
}

/** Vorschaubild eines Bauteils; fehlt es noch, erscheint es, sobald es gezeichnet ist. */
export function thumb(part, cls = 'bm-pic') {
  const box = el('div', { class: cls });
  if (!part) return box;
  const show = (src) => { box.replaceChildren(el('img', { src, alt: '', draggable: false })); };
  const have = thumbnailService.getThumbnail(part.id);
  if (have) { show(have); return box; }
  box.append(ico(CATEGORIES.find((c) => c.id === departmentOf(part))?.icon || 'part', 'bm-i ws-nopic'));
  thumbnailService.onThumbnailReady(part.id, show);
  watch(box, part.id);
  return box;
}

// Fehlende Bilder nur zeichnen, wenn man sie auch sieht, und immer nur eines zur Zeit.
let io = null, chain = Promise.resolve();
function watch(box, id) {
  if (typeof IntersectionObserver === 'undefined') return;
  io ||= new IntersectionObserver((list) => {
    for (const e of list) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const pid = e.target.dataset.part;
      chain = chain.then(() => thumbnailService.prioritizePart(pid)).catch(() => {});
    }
  }, { rootMargin: '120px' });
  box.dataset.part = id;
  io.observe(box);
}

/** Schaltfläche mit Zeichen und Beschriftung. */
export function btn(icon, label, onclick, { cls = '', title = '', desc = '', key = '', disabled = false } = {}) {
  const b = el('button', { class: `bm-tbtn ${cls}`, type: 'button', disabled, onclick }, icon ? ico(icon) : null, label ? el('span', { text: label }) : null);
  if (title || desc) tip(b, title || label, desc, key);
  return b;
}

/** Umschalter: options = [[wert, Beschriftung, Zeichen?, Hinweis?]] */
export function seg(options, value, onpick, { cls = '', label = '' } = {}) {
  const box = el('div', { class: `ws-seg ${cls}`, role: 'radiogroup', 'aria-label': label });
  for (const [v, text, icon, hint, key] of options) {
    const b = el('button', { type: 'button', class: v === value ? 'on' : '', onclick: () => onpick(v), attrs: { role: 'radio', 'aria-checked': String(v === value) } }, icon ? ico(icon) : null, text ? el('span', { text }) : null);
    if (hint) tip(b, hint, '', key);
    box.append(b);
  }
  return box;
}

export function toggle(label, on, onchange, hint = '') {
  return el('button', { type: 'button', class: `ws-check ${on ? 'on' : ''}`, onclick: () => onchange(!on), attrs: { role: 'switch', 'aria-checked': String(!!on) } },
    el('i', {}), el('span', {}, label, hint ? el('em', { text: hint }) : null));
}

/**
 * Zahlenfeld mit Minus und Plus. `onset(wert)` bekommt den fertigen Wert; ungültige Eingaben fallen zurück.
 * Pfeil hoch und runter ändern um einen Schritt, mit Umschalt um zehn.
 */
export function num(key, value, onset, { step = 1, min = -Infinity, max = Infinity, digits = 0, unit = '', label = '' } = {}) {
  const clamp = (v) => Math.max(min, Math.min(max, Number(v.toFixed(4))));
  const input = el('input', { type: 'text', value: fmt(value, digits), spellcheck: false, dataset: { k: key }, attrs: { inputmode: 'decimal', 'aria-label': label } });
  const set = (v) => { const n = clamp(v); input.value = fmt(n, digits); onset(n); };
  const cur = () => parseNum(input.value) ?? value;
  input.addEventListener('focus', () => input.select());
  input.addEventListener('change', () => { const n = parseNum(input.value); if (n === null) input.value = fmt(value, digits); else set(n); });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') { if (e.key === 'Escape') input.value = fmt(value, digits); input.blur(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      set(cur() + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
    }
  });
  return el('div', { class: 'ws-num' },
    el('button', { type: 'button', onclick: () => set(cur() - step), attrs: { 'aria-label': `${label} verringern` } }, ico('minus')),
    el('label', {}, input, unit ? el('em', { text: unit }) : null),
    el('button', { type: 'button', onclick: () => set(cur() + step), attrs: { 'aria-label': `${label} erhöhen` } }, ico('plus')));
}

/** Schieber: `live` läuft beim Ziehen, `commit` beim Loslassen. */
export function slider(key, value, { min, max, step, live, commit, label = '' }) {
  const r = el('input', { type: 'range', class: 'ws-range', min, max, step, value, dataset: { k: key }, attrs: { 'aria-label': label } });
  const paint = () => r.style.setProperty('--p', `${((r.value - min) / (max - min)) * 100}%`);
  paint();
  r.addEventListener('input', () => { paint(); live?.(Number(r.value)); });
  r.addEventListener('change', () => commit?.(Number(r.value)));
  return r;
}

export const row = (label, ...kids) => el('div', { class: 'ws-row' }, el('span', { class: 'ws-lab', text: label }), ...kids);
export const head = (text, extra = null) => el('h3', { class: 'bm-grp' }, text, extra ? el('em', { text: extra }) : null);
export const note = (text, icon = null) => el('p', { class: 'ws-note' }, icon ? ico(icon) : null, el('span', { text }));

/** Textfeld, das Kürzel der Werkstatt nicht auslöst. */
export function textField(key, value, onset, { placeholder = '', cls = 'ws-text', area = false, max = 80 } = {}) {
  const n = el(area ? 'textarea' : 'input', { class: cls, value, placeholder, maxLength: max, spellcheck: false, dataset: { k: key }, ...(area ? { rows: 3 } : { type: 'text' }) });
  n.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && !area)) n.blur(); });
  n.addEventListener('change', () => onset(n.value.trim()));
  return n;
}

/** Inhalt ersetzen, ohne Eingabefeld, Schreibmarke und Bildlauf zu verlieren. */
export function refill(box, ...kids) {
  const a = document.activeElement, key = box.contains(a) ? a.dataset.k : null, top = box.scrollTop;
  let sel = null;
  try { sel = key && a.selectionStart !== null ? [a.selectionStart, a.selectionEnd] : null; } catch (e) { /* Schieber haben keine Schreibmarke */ }
  box.replaceChildren(...kids.flat(Infinity).filter(Boolean));
  box.scrollTop = top;
  if (!key) return;
  const n = box.querySelector(`[data-k="${CSS.escape(key)}"]`);
  if (!n) return;
  n.focus({ preventScroll: true });
  if (sel) try { n.setSelectionRange(...sel); } catch (e) { /* siehe oben */ }
}
