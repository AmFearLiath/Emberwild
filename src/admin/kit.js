// Bausteine der Verwaltung: Seiten bestehen aus diesen Teilen, damit alles gleich aussieht und sich gleich bedient.
// el() wie in ui/dom.js; Aussehen in ui/styles/admin.css (Klassen adm-…).
import { el, clear } from '../ui/dom.js';

export { el, clear };
export const add = (parent, ...kids) => { for (const k of kids.flat(9)) if (k != null && k !== false) parent.append(k); return parent; };

const P = {
  home: 'M4 11 12 4l8 7M6 10v10h12V10M10 20v-6h4v6', check: 'M4 5h16v15H4zM8 12l3 3 5-6', scroll: 'M7 4h11v13a3 3 0 0 0 3 3H8a3 3 0 0 1-3-3V6a2 2 0 1 0-2 2h2M9 9h6M9 13h6',
  thread: 'M6 3v18M6 7h12M6 13h8M6 19h12M6 7m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0', dice: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', book: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c3 .6 4 3 4 6',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', sword: 'M20 4l-10 10M20 4h-4L8 12M20 4v4l-8 8M6 12l6 6M4 20l4-4', tower: 'M6 21V8H4V4h3v2h3V4h4v2h3V4h3v4h-2v13zM10 21v-5h4v5',
  scales: 'M12 4v16M7 20h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z', pulse: 'M2 12h5l3-8 4 16 3-8h5', lines: 'M5 6h14M5 10h14M5 14h9M5 18h11', chest: 'M4 10a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v9H4zM4 12h16M10 12v3h4v-3', hammer: 'M13 5l6 6-3 3-6-6zM11 10L4 17l3 3 7-7M13 5l-3-1',
  note: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21', close: 'M5 5l14 14M19 5L5 19', menu: 'M4 7h16M4 12h16M4 17h16', play: 'M7 4l13 8-13 8z', down: 'M12 4v12M7 11l5 5 5-5M5 20h14', up: 'M12 20V8M7 13l5-5 5 5M5 4h14', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', plus: 'M12 5v14M5 12h14', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3', warn: 'M12 4l9 16H3zM12 10v5M12 17.5v.5',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 4v4.5h-4.5', branch: 'M6 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 8v8M6 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 10c0 4-6 3-12 6', ext: 'M14 5h5v5M19 5l-9 9M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4',
};
/** Strichzeichnung in Textfarbe. */
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `adm-ic ${cls}`); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || P.scroll); s.append(p);
  return s;
}

/** Knopf. o: { icon, main (Hauptknopf), danger, quiet, title, disabled } */
export const button = (label, onclick, o = {}) => el('button', { class: `adm-btn${o.main ? ' main' : ''}${o.danger ? ' danger' : ''}${o.quiet ? ' quiet' : ''}${label ? '' : ' only'}`, type: 'button', title: o.title || '', disabled: !!o.disabled, onclick, attrs: label ? {} : { 'aria-label': o.title || '' } }, o.icon && icon(o.icon), label && el('span', { text: label }));
export const tag = (text, tone = '') => el('span', { class: `adm-tag ${tone}`, text });

/** Kasten mit Überschrift. */
export const card = (title, ...kids) => el('section', { class: 'adm-card' }, title && el('h3', {}, title), ...kids);
/** Zahl mit Beschriftung; onclick macht sie zum Sprung. */
export function stat(label, value, note = '', o = {}) {
  return el(o.onclick ? 'button' : 'div', { class: `adm-stat ${o.tone || ''}`, ...(o.onclick ? { type: 'button', onclick: o.onclick } : {}) }, el('span', { class: 'l', text: label }), el('b', { text: String(value) }), note && el('span', { class: 'n', text: note }));
}
export const empty = (title, text, ...kids) => el('div', { class: 'adm-empty' }, el('b', { text: title }), el('p', { text }), ...kids);

/** Umschalter zwischen Ansichten: tabs([['id','Titel',anzahl?]], aktiv, (id) => …) */
export function tabs(items, active, pick) {
  const bar = el('div', { class: 'adm-tabs', attrs: { role: 'tablist' } });
  const set = (id) => { for (const b of bar.children) { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); } };
  for (const [id, title, n] of items) bar.append(el('button', { type: 'button', dataset: { id }, attrs: { role: 'tab' }, onclick: () => { set(id); pick(id); } }, title, n != null && el('em', { text: String(n) })));
  set(active);
  bar.set = set;
  return bar;
}

/** Suchfeld; ruft fn mit kleingeschriebenem Text auf. */
export function search(placeholder, fn, value = '') {
  const i = el('input', { class: 'adm-input', type: 'search', placeholder, value, oninput: () => fn(i.value.trim().toLowerCase()), attrs: { 'aria-label': placeholder } });
  return el('label', { class: 'adm-search' }, icon('search'), i);
}
export const select = (label, options, value, fn) => el('label', { class: 'adm-field' }, el('span', { text: label }), el('select', { class: 'adm-input', onchange: (e) => fn(e.target.value) }, options.map(([v, t]) => el('option', { value: v, text: t, selected: String(v) === String(value) }))));

/** Tabelle. cols: [['Titel', (zeile) => Text oder Element, klasse?]], o: { onrow, key, empty } */
export function table(cols, rows, o = {}) {
  if (!rows.length) return empty(o.empty || 'Nichts gefunden', o.hint || 'Ändere die Suche oder den Filter.');
  return el('div', { class: 'adm-tablewrap' }, el('table', { class: 'adm-table' },
    el('thead', {}, el('tr', {}, cols.map(([t, , c]) => el('th', { class: c || '', text: t })))),
    el('tbody', {}, rows.map((r) => el('tr', { class: o.onrow ? 'click' : '', ...(o.onrow ? { onclick: () => o.onrow(r), tabIndex: 0, onkeydown: (e) => { if (e.key === 'Enter') o.onrow(r); } } : {}) }, cols.map(([, f, c]) => { const v = f(r); return el('td', { class: c || '' }, v == null ? '' : v instanceof Node || Array.isArray(v) ? v : String(v)); }))))));
}

/** Rückfrage im Stil der Verwaltung. Löst mit true oder false auf; mit o.input mit dem Text oder null. */
export function ask(title, text, o = {}) {
  return new Promise((res) => {
    const d = el('dialog', { class: 'adm-dialog' });
    const inp = o.input != null ? el('input', { class: 'adm-input', value: o.input, attrs: { 'aria-label': title } }) : null;
    let out = inp ? null : false;
    add(d, el('h3', { text: title }), text && el('p', { text }), inp, el('div', { class: 'row end' },
      button(o.no || 'Abbrechen', () => d.close(), { quiet: true }), button(o.yes || 'Ja', () => { out = inp ? inp.value.trim() || null : true; d.close(); }, { main: !o.danger, danger: o.danger })));
    d.addEventListener('close', () => { d.remove(); res(out); });
    d.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && inp) { out = inp.value.trim() || null; d.close(); } });
    (document.querySelector('.adm') || document.body).append(d);
    d.showModal(); (inp || d.querySelector('.adm-btn:last-child')).focus(); inp?.select();
  });
}

/** Datei auf den Rechner legen. */
export function download(name, data, type = 'application/json') {
  const a = el('a', { href: URL.createObjectURL(data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** Datei vom Rechner lesen; löst mit dem Text auf. */
export const upload = (accept = '.json') => new Promise((res) => { const i = el('input', { type: 'file', accept, onchange: async () => res(i.files[0] ? { name: i.files[0].name, text: await i.files[0].text() } : null) }); i.click(); });
export const copy = async (text) => { try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; } };
export const num = (n) => (n ?? 0).toLocaleString('de-DE');
export const bytes = (n) => (n > 1e6 ? `${(n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB` : `${Math.max(0, Math.round(n / 1000)).toLocaleString('de-DE')} KB`);
export const when = (t) => (t ? new Date(t).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '–');
