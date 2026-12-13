// Bedienteile des Audio-Studios: Drehregler, Fader, Pegel, Fenster, Symbole, Farben.
import { el, add, clear, button } from '../../kit.js';
import { FAMILIES } from '../../../audio/score/instruments.js';

const NS = 'http://www.w3.org/2000/svg';
export const FAMCOL = { wind: '#9cc27a', string: '#d99155', pluck: '#e2bf62', voice: '#c98fc0', brass: '#e07b52', bell: '#7fc1cf', keys: '#9a95d8', drum: '#c7ab8c' };
const GLYPH = {
  wind: 'M3 15 19 5l2 3L5 18zM9 12.5l.8 1.2M12 10.6l.8 1.2M15 8.7l.8 1.2', string: 'M14 3l3 3-4 4c2 2 2 5-1 7s-7 2-8 1-1-5 1-8 5-3 7-1zM8 16l8-8', pluck: 'M6 20C4 12 6 5 18 4c-1 6 0 11-1 16zM9 18.5V8M12 19V6.4M15 19.4V5', voice: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  brass: 'M3 12h8M3 10v4M11 12c0-4 4-3 9-8v16c-5-5-9-4-9-8z', bell: 'M12 3c5 0 4 9 7 13H5c3-4 2-13 7-13zM10 19a2 2 0 0 0 4 0', keys: 'M3 6h18v12H3zM8 6v7M12 6v7M16 6v7M8 13v5M12 13v5M16 13v5', drum: 'M4 8c0-2 4-3 8-3s8 1 8 3-4 3-8 3-8-1-8-3zM4 8v8c0 2 4 3 8 3s8-1 8-3V8M8 11v8M16 11v8',
  stift: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', wahl: 'M4 4h5M4 4v5M20 4h-5M20 4v5M4 20h5M4 20v-5M20 20h-5M20 20v-5', pause: 'M7 5h4v14H7zM14 5h4v14h-4z', stopp: 'M6 6h12v12H6z', schleife: 'M5 11V9a3 3 0 0 1 3-3h10M15 3l3 3-3 3M19 13v2a3 3 0 0 1-3 3H6M9 21l-3-3 3-3', aufnahme: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
  vor: 'M8 5.500l11 6.500-11 6.500z', zurueck: 'M16 6l-7 6 7 6zM7 6v12', redo: 'M15 6l4 4-4 4M19 10h-9a5 5 0 0 0 0 10h3', zauber: 'M4 20L15 9M13 7l4 4M18 3v4M16 5h4M6 5v3M4.500 6.500h3M19 14v3M17.500 15.500h3', spur: 'M4 7h10M4 12h16M4 17h7', tasten: 'M3 7h18v10H3zM7 14h10M6 10h1M10 10h1M14 10h1M18 10h1', ohr: 'M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', note: 'M9 18V6l10-2v12M9 18a3 2.500 0 1 1-5 0 3 2.500 0 0 1 5 0zM19 16a3 2.500 0 1 1-5 0 3 2.500 0 0 1 5 0z', orte: 'M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', wind2: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7', folgen: 'M4 12h11M11 7l5 5-5 5M20 5v14', breit: 'M4 5h16v14H4zM9 5v14', mehr: 'M6 12h.01M12 12h.01M18 12h.01',
};
/** Strichzeichnung; name aus der Liste oben. */
export function glyph(name, cls = '') { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `adm-ic ${cls}`); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', GLYPH[name] || GLYPH.note); s.append(p); return s; }
/** Knopf nur mit Zeichen. */
export const tool = (name, title, onclick, o = {}) => el('button', { type: 'button', class: `ks-tool${o.on ? ' on' : ''}${o.cls ? ` ${o.cls}` : ''}`, title, disabled: !!o.disabled, onclick, attrs: { 'aria-label': title, ...(o.on != null ? { 'aria-pressed': !!o.on } : {}) } }, glyph(name), o.text && el('span', { text: o.text }));
export const famGlyph = (fam) => { const g = glyph(fam, 'ks-fam'); g.style.color = FAMCOL[fam]; return g; };
export const famName = (fam) => FAMILIES[fam];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Ziehen mit der Maus oder dem Finger: start(e) → (dx, dy, e) => … ; ende optional. */
export function drag(node, start) {
  node.addEventListener('pointerdown', (e) => {
    if (e.button) return; const mv = start(e); if (!mv) return; e.preventDefault(); const x = e.clientX, y = e.clientY;
    const m = (ev) => mv(ev.clientX - x, ev.clientY - y, ev), up = (ev) => { window.removeEventListener('pointermove', m); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); mv(ev.clientX - x, ev.clientY - y, ev, true); };
    window.addEventListener('pointermove', m); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);      // am Fenster: der Knoten darf beim Ziehen neu entstehen
  });
}

/**
 * Drehregler: ziehen (Umschalt = fein), Mausrad, Pfeiltasten; Doppelklick setzt auf die Vorgabe.
 * o: { label, value, min, max, step, def, fmt(v), mid (Bogen beginnt in der Mitte), input(v) }
 */
export function knob(o) {
  const { min = 0, max = 1, step = 0.01, def = min } = o; let v = o.value;
  const s = document.createElementNS(NS, 'svg'), mk = (cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); s.append(p); return p; }; s.setAttribute('viewBox', '0 0 44 44');
  const back = mk('b'), arc = mk('a'), dot = mk('d'), out = el('output'), root = el('div', { class: 'ks-knob', tabIndex: 0, title: `${o.label}${o.help ? `: ${o.help}` : ''}\nZiehen oder Mausrad, Umschalt für fein, Doppelklick setzt zurück`, attrs: { role: 'slider', 'aria-label': o.label, 'aria-valuemin': min, 'aria-valuemax': max } }, s, out, el('span', { text: o.label }));
  const A = (u) => (-135 + u * 270) * Math.PI / 180, P = (u, r) => [22 + Math.sin(A(u)) * r, 22 - Math.cos(A(u)) * r], path = (a, b) => { const [x, y] = P(a, 17), [x2, y2] = P(b, 17); return `M${x} ${y}A17 17 0 ${(b - a) * 270 > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
  back.setAttribute('d', path(0, 1));
  const draw = () => { const u = clamp((v - min) / (max - min), 0, 1), z = o.mid ? clamp(((o.mid === true ? 0 : o.mid) - min) / (max - min), 0, 1) : 0, a = Math.min(u, z), b = Math.max(u, z); arc.setAttribute('d', b - a > 0.004 ? path(a, b) : ''); const [x, y] = P(u, 12), [x0, y0] = P(u, 6); dot.setAttribute('d', `M${x0} ${y0}L${x} ${y}`); out.textContent = o.fmt ? o.fmt(v) : v; root.setAttribute('aria-valuenow', v); root.setAttribute('aria-valuetext', out.textContent); };
  const set = (x, tell = true) => { x = clamp(Math.round(x / step) * step, min, max); x = Math.round(x * 1000) / 1000; if (x === v) return; v = x; draw(); if (tell) o.input(v); };
  drag(root, () => { const v0 = v; let base = 0, f0 = false; root.focus({ preventScroll: true }); return (dx, dy, e) => { const d = dx - dy; if (e.shiftKey !== f0) { f0 = e.shiftKey; base = d; } set(v0 + (d - base) / (e.shiftKey ? 900 : 170) * (max - min)); }; });
  root.addEventListener('dblclick', () => set(def)); root.addEventListener('wheel', (e) => { e.preventDefault(); const k = Math.max(step, (max - min) / (e.shiftKey ? 200 : 40)); set(v - Math.sign(e.deltaY || e.deltaX) * k); }, { passive: false });
  root.addEventListener('keydown', (e) => { const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); set(v + k * Math.max(step, (max - min) / 100)); } });
  root.set = (x) => { if (x !== v) { v = x; draw(); } }; draw(); return root;
}
export const pct = (v) => `${Math.round(v * 100)} %`, db = (v) => `${v > 0 ? '+' : ''}${(Math.round(v * 10) / 10).toLocaleString('de-DE')} dB`, panFmt = (v) => (Math.abs(v) < 0.02 ? 'Mitte' : `${v < 0 ? 'L' : 'R'} ${Math.round(Math.abs(v) * 100)}`);

/** Waagerechter Schieber mit Beschriftung und Wert. */
export function slider(label, value, { min = 0, max = 1, step = 0.01, fmt = pct, def = null, input }) {
  const out = el('output', { text: fmt(value) }), i = el('input', { type: 'range', min, max, step, value, attrs: { 'aria-label': label }, oninput: () => { out.textContent = fmt(+i.value); fill(); input(+i.value); } }), fill = () => i.style.setProperty('--u', `${(i.value - min) / (max - min) * 100}%`); fill();
  if (def != null) i.addEventListener('dblclick', () => { i.value = def; i.dispatchEvent(new Event('input')); });
  return el('label', { class: 'ks-slide' }, el('span', { text: label }), i, out);
}
/** Senkrechter Fader in Dezibel mit Pegelanzeige; meter() liefert 0..1. */
export function fader(value, { min = -36, max = 12, input, meter = null, label = 'Lautstärke' }) {
  const cv = el('canvas', { class: 'ks-vu', width: 10, height: 150 }), out = el('output', { text: db(value) }), cap = el('i'), rail = el('div', { class: 'ks-rail', tabIndex: 0, attrs: { role: 'slider', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max } }, el('em'), cap);
  let v = value; const draw = () => { cap.style.bottom = `${(v - min) / (max - min) * 100}%`; out.textContent = v <= min ? 'stumm' : db(v); rail.setAttribute('aria-valuenow', v); }, set = (x) => { v = clamp(Math.round(x * 2) / 2, min, max); draw(); input(v); };
  rail.querySelector('em').style.bottom = `${(0 - min) / (max - min) * 100}%`;
  drag(rail, () => { const v0 = v; return (dx, dy, e) => set(v0 - dy / rail.clientHeight * (max - min) * (e.shiftKey ? 0.2 : 1)); });
  rail.addEventListener('dblclick', () => set(0)); rail.addEventListener('wheel', (e) => { e.preventDefault(); set(v - Math.sign(e.deltaY)); }, { passive: false }); rail.addEventListener('keydown', (e) => { const k = { ArrowUp: 0.5, ArrowDown: -0.5 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); set(v + k); } });
  draw(); const root = el('div', { class: 'ks-fader' }, rail, cv, out); let hold = 0, peak = 0;
  root.tick = () => { if (!meter) return; const c = cv.getContext('2d'), H = cv.height, m = meter(); hold = Math.max(m, hold * 0.88); peak = Math.max(hold, peak - 0.004); c.clearRect(0, 0, 10, H); const g = c.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#5f8f4c'); g.addColorStop(0.62, '#d8b34d'); g.addColorStop(0.9, '#e0632f'); c.fillStyle = '#0b0c0e'; c.fillRect(0, 0, 10, H); c.fillStyle = g; c.fillRect(1, H - hold * H, 8, hold * H); c.fillStyle = '#f1dcae'; c.fillRect(1, H - peak * H, 8, 1.5); };
  root.set = (x) => { v = x; draw(); }; return root;
}
/** Aussteuerung 0..1 aus einem Analyser (−48 bis 0 dB). */
const buf = new Float32Array(2048);
export function level(an) { if (!an) return 0; const n = an.fftSize; an.getFloatTimeDomainData(buf); let p = 0; for (let i = 0; i < n; i++) { const a = Math.abs(buf[i]); if (a > p) p = a; } return p < 0.004 ? 0 : clamp(1 + 20 * Math.log10(p) / 48, 0, 1); }

/** Umschalter aus wenigen Werten. */
export const segs = (items, value, pick, label = '') => { const r = el('div', { class: 'ks-segs', attrs: { role: 'group', 'aria-label': label } }, items.map(([v, t, title]) => el('button', { type: 'button', title: title || '', class: v === value ? 'on' : '', attrs: { 'aria-pressed': v === value }, onclick: () => { r.set(v); pick(v); } }, t))); r.set = (x) => [...r.children].forEach((b, i) => { b.classList.toggle('on', items[i][0] === x); b.setAttribute('aria-pressed', items[i][0] === x); }); return r; };
export const pick = (options, value, fn, title = '') => el('select', { class: 'ks-select', title, attrs: { 'aria-label': title }, onchange: (e) => fn(e.target.value) }, options.map((o) => (o.group ? el('optgroup', { label: o.group }, o.items.map(([v, t]) => el('option', { value: v, text: t, selected: String(v) === String(value) }))) : el('option', { value: o[0], text: o[1], selected: String(o[0]) === String(value) }))));
export const field = (label, node, hint = '') => el('label', { class: 'ks-field' }, el('span', { text: label }), node, hint && el('small', { text: hint }));
export const text = (value, fn, o = {}) => el('input', { class: 'ks-input', value, placeholder: o.placeholder || '', type: o.type || 'text', min: o.min, max: o.max, step: o.step, onchange: (e) => fn(e.target.value), onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); }, attrs: { 'aria-label': o.label || o.placeholder || '' } });

/** Eigenes Fenster; body(dialog, schließen) füllt es. */
export function popup(title, body, { wide = false, sub = '', off } = {}) {
  const d = el('dialog', { class: `adm-dialog ks-dialog${wide ? ' wide' : ''}` }), close = () => d.close();
  add(d, el('header', {}, el('div', {}, el('h3', { text: title }), sub && el('p', { text: sub })), button('', close, { icon: 'close', title: 'Schließen', quiet: true }))); const box = el('div', { class: 'ks-dbody', tabIndex: -1 }); d.append(box); body(box, close);
  d.addEventListener('close', () => { d.remove(); off?.(); }); d.addEventListener('keydown', (e) => e.stopPropagation()); d.addEventListener('pointerdown', (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
  (document.querySelector('.adm') || document.body).append(d); d.showModal(); box.focus({ preventScroll: true }); return d;
}
/** Kurze Meldung unten im Studio. */
export function note(msg, tone = '') { const host = document.querySelector('.ks'); if (!host) return; host.querySelector('.ks-note')?.remove(); const n = el('div', { class: `ks-note ${tone}`, text: msg, attrs: { role: 'status' } }); host.append(n); setTimeout(() => n.remove(), tone === 'bad' ? 7000 : 2600); }

/** Zeichenfläche in Gerätepunkten. fit() → Kontext mit Maßstab, Breite und Höhe in CSS-Punkten. */
export function canvas(cls) {
  const c = el('canvas', { class: cls }), x = c.getContext('2d');
  c.fit = () => { const r = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); } x.setTransform(r, 0, 0, r, 0, 0); return [x, w, h]; };
  return c;
}
export { el, add, clear, button };
