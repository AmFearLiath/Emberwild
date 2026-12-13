// Bedienteile des Editors: kleiner DOM-Helfer, Eingabefelder und das Einstellfeld, das aus den Feldlisten (things.js) entsteht.
import { G } from '../../core/G.js';
import { svgIcon } from './icons.js';
import { THINGS, FOES, RARITIES, signals } from '../things.js';
import { PIECES, GROUPS } from '../pieces.js';
import { library } from '../library.js';
import { thumb, peek } from './thumbs.js';

/** el('button.klasse', { onclick, title }, Kinder …) */
export function el(tag, a, ...kids) {
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  if (a && (typeof a !== 'object' || a.nodeType || Array.isArray(a))) { kids.unshift(a); a = null; }
  for (const k in a || {}) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
  for (const q of kids.flat(4)) if (q != null && q !== false) e.append(q.nodeType ? q : document.createTextNode(q)); return e;
}
export const ic = (id, size = 20, color) => el('span.de-ic', { html: svgIcon(id, color || 'currentColor', size) });
export const btn = (icon, text, fn, o = {}) => el('button.de-btn' + (o.cls ? '.' + o.cls : ''), { type: 'button', title: o.title || '', disabled: !!o.off, onclick: fn }, icon && ic(icon, o.size || 18), text && el('span', text));
export const seg = (opts, v, fn) => el('div.de-seg', Object.entries(opts).map(([k, n]) => el('button' + (k === String(v) ? '.on' : ''), { type: 'button', onclick: () => fn(k) }, n)));
export const pick = (opts, v, fn) => { const s = el('select.de-in', { onchange: () => fn(s.value) }, Object.entries(opts).map(([k, n]) => (n && typeof n === 'object' ? el('optgroup', { label: k }, Object.entries(n).map(([a, b]) => el('option', { value: a, selected: a === v }, b))) : el('option', { value: k, selected: k === String(v ?? '') }, n)))); return s; };
export const toggle = (n, v, fn, h) => { const i = el('input', { type: 'checkbox', checked: !!v, onchange: () => fn(i.checked) }); return el('label.de-check', { title: h || '' }, i, el('span', n)); };
export const slide = (f, v, fn) => {
  const show = (q) => (f.f ? f.f(+q) : String(Math.round(q * 100) / 100)), o = el('output', show(v)), i = el('input', { type: 'range', min: f.min, max: f.max, step: f.step, value: v, oninput: () => { o.textContent = show(i.value); fn(+i.value, true); }, onchange: () => fn(+i.value, false) }); i.value = v; return el('div.de-slide', i, o);
};
export const text = (v, fn, o = {}) => { const i = el(o.long ? 'textarea.de-in' : 'input.de-in', { value: v ?? '', placeholder: o.ph || '', rows: o.long ? 5 : undefined, maxLength: o.max || (o.long ? 4000 : 120), oninput: () => fn(i.value), spellcheck: false }); if (o.list) i.setAttribute('list', o.list); return i; };
export const row = (n, c, h) => el('div.de-row', n && el('label.de-l', n), c, h && el('small', h));
export const color = (v, d, fn) => { const i = el('input', { type: 'color', value: v || d || '#ffffff', oninput: () => fn(i.value) }); return el('div.de-color', i, v ? btn('', 'Vorgabe', () => fn('')) : el('span.de-dim', 'wie im Setting')); };

/** Kachelbild: Teil, Licht, Boden oder Wand. */
export function tile(kind, id, theme, name, on, fn, o = {}) {
  const im = el('div.de-im'), b = el('button.de-tile' + (on ? '.on' : '') + (o.small ? '.small' : ''), { type: 'button', title: o.title || name, onclick: fn }, im, el('span', name)); let asked = false;
  const load = () => { if (asked) return; asked = true; thumb(kind, id, theme, (u) => { if (u) im.style.backgroundImage = `url(${u})`; else im.append(ic('deko', 26)); }); };
  const u = peek(kind, id, theme); if (u) { asked = true; im.style.backgroundImage = `url(${u})`; } else { b._see = load; eye.observe(b); } return b;
}
const eye = new IntersectionObserver((L) => { for (const e of L) if (e.isIntersecting) { e.target._see?.(); eye.unobserve(e.target); } }, { rootMargin: '120px' });

/** Suchdialog mit Kacheln für ein Teil. */
export function choosePiece(ui, v, fn) {
  let q = '', g = ''; const box = el('div.de-tiles.wide'), theme = ui.ed.floor.theme, draw = () => { box.replaceChildren(...[...PIECES.values()].filter((p) => p.group && (!g || p.group === g) && (!q || p.name.toLowerCase().includes(q))).map((p) => tile('piece', p.id, theme, p.name, p.id === v, () => { fn(p.id); ui.closeDialog(); }))); };
  ui.dialog('Aussehen wählen', [el('div.de-bar', text('', (s) => { q = s.toLowerCase(); draw(); }, { ph: 'Suchen …' }), pick({ '': 'Alle Gruppen', ...GROUPS }, g, (s) => { g = s; draw(); })), box], null, 'big'); draw();
}
const SLOTS = { 'art:beliebig': 'Beliebiges Ausrüstungsstück', 'art:weapon': 'Waffe', 'art:helm': 'Helm', 'art:chest': 'Brustpanzer', 'art:shoulders': 'Schulterstücke', 'art:offhand': 'Nebenhand', 'art:gloves': 'Handschuhe', 'art:boots': 'Stiefel', 'art:belt': 'Gürtel', 'art:amulet': 'Amulett', 'art:ring': 'Ring' };
export const itemName = (id) => SLOTS[id] || G.catalog?.items?.getName?.(id) || id;
const CATS = { weapon: 'Waffen', armor: 'Rüstung', jewelry: 'Schmuck', consumable: 'Verbrauchbares', material: 'Werkstoffe', resource: 'Rohstoffe', relic: 'Relikte', lore: 'Schriften', quest: 'Questgegenstände', tool: 'Werkzeuge', food: 'Nahrung', gem: 'Edelsteine', currency: 'Währung', key: 'Schlüssel', book: 'Bücher' };
function chooseItem(ui, fn) {
  const C = G.catalog.items, all = C.getAll().map((i) => ({ id: i.id, n: C.getName(i.id), c: i.category, r: i.rarity })).sort((a, b) => a.n.localeCompare(b.n, 'de')), cats = [...new Set(all.map((i) => i.c))]; let q = '', g = 'art'; const box = el('div.de-list');
  const one = (id, n, r) => el('button.de-item', { type: 'button', style: r ? `--rc:var(--rarity-${r === 'epic' ? 'rare' : r}, #d6d2c8)` : '', onclick: () => { fn(id); ui.closeDialog(); } }, el('b', n), el('i', r ? RARITIES[r] || '' : 'zufällig ausgewürfelt'));
  const draw = () => { const L = g === 'art' && !q ? Object.entries(SLOTS).map(([id, n]) => one(id, n)) : all.filter((i) => (g === 'art' || i.c === g) && (!q || i.n.toLowerCase().includes(q) || i.id.toLowerCase().includes(q))).slice(0, 200).map((i) => one(i.id, i.n, i.r)); box.replaceChildren(...(L.length ? L : [el('p.de-dim', 'Nichts gefunden.')])); };
  ui.dialog('Gegenstand wählen', [el('div.de-bar', text('', (s) => { q = s.toLowerCase(); draw(); }, { ph: 'In allen Gegenständen suchen …' }), pick({ art: 'Zufällige Ausrüstung', ...Object.fromEntries(cats.map((c) => [c, CATS[c] || c[0].toUpperCase() + c.slice(1)])) }, g, (s) => { g = s; draw(); })), box], null, 'big'); draw();
}

/** Ein Feld nach seiner Art. set(wert, live) */
function control(ui, f, o, set) {
  const v = o[f.k], ed = ui.ed;
  switch (f.t) {
    case 'text': return text(v, (s) => set(s, true)); case 'long': return text(v, (s) => set(s, true), { long: true });
    case 'num': { const i = el('input.de-in', { type: 'number', min: f.min, max: f.max, value: v, oninput: () => i.value !== '' && set(Math.max(f.min ?? -1e9, Math.min(f.max ?? 1e9, +i.value)), true) }); return i; }
    case 'range': return slide(f, v, set); case 'switch': return null; case 'color': return color(v, ed.stage.t.light.color, (s) => set(s, !!s));
    case 'pick': { const n = Object.keys(f.o).length, len = Object.values(f.o).join('').length; return n <= 3 && len < 30 ? seg(f.o, v, set) : pick(f.o, v, set); }
    case 'signal': case 'need': {
      const i = text(v, (s) => set(s, true), { ph: f.t === 'need' ? 'Signalname' : 'Name frei wählen', list: 'de-signals' }), L = signals(ed.doc).filter((s) => s !== v).slice(0, 8);
      return el('div', i, L.length ? el('div.de-chips', L.map((s) => el('button', { type: 'button', onclick: () => set(f.t === 'need' && v && !v.split(/[,|]/).map((x) => x.trim()).includes(s) ? `${v}, ${s}` : s) }, s))) : null);
    }
    case 'pair': { const L = [...new Set(ed.floor.things.filter((t) => t.t === 'tele').map((t) => t.pair || 'A'))]; return el('div', text(v, (s) => set(s, true)), el('div.de-chips', L.map((s) => el('button', { type: 'button', onclick: () => set(s) }, s)))); }
    case 'piece': return el('div.de-piece', tile('piece', v, ed.floor.theme, PIECES.get(v)?.name || 'Wählen', false, () => choosePiece(ui, v, set)), el('span.de-dim', 'Anklicken zum Wechseln'));
    case 'floor': {
      const F = ed.doc.floors, areas = [...(G.world.registry?.entries?.() || [])].filter(([id]) => !id.startsWith('dgn:')).map(([id, a]) => [id, a.name || id]).sort((a, b) => a[1].localeCompare(b[1], 'de')), other = library.ids().filter((id) => id !== ed.doc.id);
      return pick({ next: ed.n + 1 < F.length ? `Nächste Ebene (${F[ed.n + 1].name})` : 'Nächste Ebene (keine: nach draußen)', prev: ed.n > 0 ? `Vorherige Ebene (${F[ed.n - 1].name})` : 'Vorherige Ebene (keine: nach draußen)', out: 'Nach draußen', 'Bestimmte Ebene': Object.fromEntries(F.map((q, n) => ['floor:' + q.id, `${n + 1}. ${q.name}`])), ...(other.length ? { 'Anderer Dungeon': Object.fromEntries(other.map((id) => ['dgn:' + id, library.doc(id).name])) } : {}), 'Ort in der Welt': Object.fromEntries(areas) }, v, set);
    }
    case 'mix': return el('div.de-mix', (v || []).map((m, n) => el('div', pick(FOES, m.type, (s) => set(v.map((q, k) => (k === n ? { ...q, type: s } : q)))), el('input.de-in', { type: 'number', min: 1, max: 40, value: m.n, onchange: (e) => set(v.map((q, k) => (k === n ? { ...q, n: Math.max(1, Math.min(40, +e.target.value || 1)) } : q))) }), btn('muell', '', () => set(v.filter((_, k) => k !== n)), { title: 'Entfernen' }))), btn('plus', 'Gegner hinzufügen', () => set([...(v || []), { type: ed.stage.t.foes.swarm[0] || Object.keys(FOES)[0], n: 3 }])));
    case 'items': return el('div.de-mix', (v || []).map((m, n) => el('div', el('b', itemName(m.id)), pick(RARITIES, m.rarity || '', (s) => set(v.map((q, k) => (k === n ? { ...q, rarity: s } : q)))), el('input.de-in', { type: 'number', min: 1, max: 999, value: m.n || 1, title: 'Anzahl', onchange: (e) => set(v.map((q, k) => (k === n ? { ...q, n: Math.max(1, +e.target.value || 1) } : q))) }), btn('muell', '', () => set(v.filter((_, k) => k !== n)), { title: 'Entfernen' }))), btn('plus', 'Gegenstand hinzufügen', () => chooseItem(ui, (id) => set([...(v || []), { id, n: 1, rarity: '' }]))));
    default: return el('span', String(v));
  }
}
/** Einstellfeld: fields nach Vorlage, o = Werte mit Vorgaben, put(schlüssel, wert, live) */
export function form(ui, fields, o, put) {
  return fields.filter((f) => !f.if || f.if(o)).map((f) => (f.t === 'switch' ? el('div.de-row', toggle(f.n, o[f.k], (v) => put(f.k, v)), f.h && el('small', f.h)) : row(f.n, control(ui, f, o, (v, live) => put(f.k, v, live)), f.h)));
}
export { THINGS };
