// Instrumentenkammer: alle Instrumente ansehen, auf einer Klaviatur spielen, ihren Klang formen, in den Song nehmen.
// Als eigene Ansicht und als Fenster beim Hinzufügen oder Tauschen.
import { el, add, clear, button, glyph, famGlyph, famName, knob, pct, popup, FAMCOL } from './parts.js';
import { ses } from './session.js';
import { INSTRUMENTS, INST, FAMILIES, BAKED } from '../../../audio/score/instruments.js';
import { newTrack } from '../../../audio/score/song.js';
import { noteName, BLACK } from '../../../audio/score/theory.js';

const KIND = { hold: 'hält Töne', ring: 'klingt aus', kit: 'Schlagwerk' };

/** Spielbare Klaviatur (oder Trommelflächen) für die Spur track(). */
export function keyboard(track) {
  const t = track(), inst = INST[t.inst], root = el('div', { class: inst.type === 'kit' ? 'ks-pads' : 'ks-keys', attrs: { 'aria-label': 'Klaviatur' } }); let cur = null;
  const hit = (b) => { if (cur === b) return; lift(); cur = b; if (!b) return; b.classList.add('on'); ses.hit(+b.dataset.n, { sec: inst.type === 'kit' ? 4 : null, track: track(), key: 'klaviatur' }).catch((e) => ses.emit('error', e)); }, lift = () => { if (cur) { cur.classList.remove('on'); cur = null; if (inst.type !== 'kit') ses.silence('klaviatur'); } };
  if (inst.type === 'kit') for (const r of inst.rows) root.append(el('button', { type: 'button', dataset: { n: r.note } }, el('b', { text: r.label })));
  else {
    const [a, b] = inst.range; let lo = a, hi = b; while (BLACK.has(((lo % 12) + 12) % 12)) lo--; while (BLACK.has(((hi % 12) + 12) % 12)) hi++;
    let whites = 0; for (let n = lo; n <= hi; n++) if (!BLACK.has(n % 12)) whites++; let w = 0;
    for (let n = lo; n <= hi; n++) { const bl = BLACK.has(n % 12), k = el('button', { type: 'button', class: bl ? 'b' : 'w', title: noteName(n), dataset: { n }, disabled: n < a || n > b }, n % 12 === 0 && el('span', { text: noteName(n) })); if (bl) { k.style.left = `${(w - 0.31) / whites * 100}%`; k.style.width = `${62 / whites}%`; } else { k.style.left = `${w / whites * 100}%`; k.style.width = `${100 / whites}%`; w++; } root.append(k); }
  }
  root.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; e.preventDefault(); hit(b); const mv = (v) => { const x = document.elementFromPoint(v.clientX, v.clientY)?.closest('button'); if (x && root.contains(x) && !x.disabled) hit(x); }, up = () => { lift(); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); });
  root.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); const b = e.target.closest('button'); if (b) { hit(b); setTimeout(lift, 400); } });
  return root;
}

/** Vorspiel: ein kurzer Lauf, der das Instrument zeigt. */
export function demo(t) {
  const inst = INST[t.inst]; if (inst.type === 'kit') { inst.rows.slice(0, 5).forEach((r, i) => setTimeout(() => ses.hit(r.note, { sec: 3, track: t }), i * 190)); return; }
  const [a, b] = inst.range, mid = Math.round((a + b) / 2), root = mid - ((mid - 2) % 12 + 12) % 12, long = inst.type === 'hold' && t.players > 2;
  (long ? [0, 3, 7] : [0, 7, 12, 10, 7, 3, 5, 0]).map((i) => root + i).filter((n) => n >= a && n <= b).forEach((n, i) => setTimeout(() => ses.hit(n, { sec: long ? 2.6 : inst.type === 'hold' ? 0.34 : 2, vel: 0.62 + (i % 2 ? 0 : 0.12), track: t }), i * (long ? 110 : 260)));
}

/** o: { now, ok(id, track), okText } */
export function chamber(root, o = {}) {
  let fam = null, q = '', t = newTrack(o.now || 'altfloete'); const list = el('div', { class: 'ks-ilist' }), side = el('div', { class: 'ks-iside' }), bar = el('div', { class: 'ks-ifam' });
  const find = el('input', { class: 'ks-input', type: 'search', placeholder: 'Instrument suchen', oninput: () => { q = find.value.trim().toLowerCase(); draw(); }, onkeydown: (e) => e.stopPropagation() });
  function fams() { clear(bar); add(bar, find, [[null, 'Alle'], ...Object.entries(FAMILIES)].map(([id, n]) => { const b = el('button', { type: 'button', class: fam === id ? 'on' : '', onclick: () => { fam = id; fams(); draw(); } }, id && famGlyph(id), el('span', { text: n })); return b; })); }
  function draw() {
    clear(list); const l = INSTRUMENTS.filter((i) => (!fam || i.fam === fam) && (!q || `${i.name} ${i.about} ${famName(i.fam)}`.toLowerCase().includes(q)));
    for (const i of l) { const c = el('button', { type: 'button', class: `ks-icard${i.id === t.inst ? ' on' : ''}`, dataset: { id: i.id }, onclick: () => { t = newTrack(i.id); for (const x of list.children) x.classList?.toggle('on', x.dataset.id === i.id); show(); demo(t); }, ondblclick: () => o.ok?.(t.inst, t) }, famGlyph(i.fam), el('b', { text: i.name }), el('small', { text: i.about })); c.style.setProperty('--c', FAMCOL[i.fam]); list.append(c); }
    if (!l.length) list.append(el('p', { class: 'hint', text: 'Kein Instrument passt zur Suche.' }));
  }
  function show() {
    const i = INST[t.inst], kit = i.type === 'kit'; clear(side); side.style.setProperty('--c', FAMCOL[i.fam]);
    const B = (label, k) => knob({ label, value: t[k], min: BAKED[k][1], max: BAKED[k][2], step: BAKED[k][3], def: k === 'players' ? i.players : BAKED[k][0], fmt: k === 'players' ? (v) => String(v) : pct, input: (v) => { t[k] = v; } });
    add(side, el('header', {}, famGlyph(i.fam), el('div', {}, el('h3', { text: i.name }), el('p', { text: i.about }))), el('p', { class: 'meta', text: kit ? `${i.rows.length} Trommeln` : `${famName(i.fam)}, ${KIND[i.type]}, Umfang ${noteName(i.range[0])} bis ${noteName(i.range[1])}` }), keyboard(() => t),
      el('div', { class: 'ks-knobs' }, !kit && B('Spieler', 'players'), B('Helligkeit', 'bright'), !kit && i.type === 'hold' && B('Vibrato', 'vib'), !kit && B('Geräusch', 'noise'), !kit && B('Breite', 'wide')),
      el('div', { class: 'ks-acts' }, button('Vorspielen', () => demo(t), { icon: 'play' }), o.ok && button(o.okText || 'In den Song nehmen', () => o.ok(t.inst, t), { icon: 'plus', main: true })));
  }
  fams(); draw(); show(); add(root, bar, el('div', { class: 'ks-ichamber' }, list, side)); list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
export function pickInstrument({ title, now, ok }) { popup(title, (box, close) => chamber(box, { now, okText: 'Nehmen', ok: (id, t) => { close(); ok(id, t); } }), { wide: true, sub: 'Anklicken spielt vor, Doppelklick nimmt das Instrument.' }); }
export { glyph };
