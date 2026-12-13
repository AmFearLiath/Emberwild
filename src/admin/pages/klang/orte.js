// Ansicht „Orte“: welcher Song wo spielt, am Tag, bei Nacht, im Kampf, und wie lange es dazwischen still ist.
import { el, add, clear, button, glyph, tool, slider, segs } from './parts.js';
import { ses } from './session.js';
import { menu } from './arrange.js';
import { PLACES } from '../../../audio/score/library.js';
import { STAGES, COLORS, songSeconds } from '../../../audio/score/song.js';

const HINT = { Rahmen: 'Vor und nach dem Spiel.', Wendelauen: 'Dorf, Tal und die Orte darin.', Tiefen: 'Alles unter Tage.', Provinzen: 'Je Landschaft. Ohne eigene Angabe gilt „Provinz, allgemein“.', Kämpfe: 'Die Stufe folgt der Phase des Gegners. Ohne eigenen Song gilt „Große Gegner, allgemein“.', Signale: 'Kurze Rufe über der laufenden Musik.' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function places(root, ctx) {
  const L = ses.lib, box = el('div', { class: 'ks-places' }); let from = null;
  const here = () => { const m = ctx.game?.music; return m?.area || null; };
  const choose = (e, kind, fn) => { const l = L.ids().map((id) => L.song(id)).filter((s) => s && (kind === 'signal' ? s.kind === 'signal' : kind === 'boss' ? s.kind !== 'signal' : s.kind !== 'signal')).sort((a, b) => (kind === 'boss' ? (b.kind === 'boss') - (a.kind === 'boss') : (a.kind === 'boss') - (b.kind === 'boss')) || a.name.localeCompare(b.name, 'de')); menu(e, l.map((s) => [`${s.name}  (${mmss(songSeconds(s))})`, () => fn(s.id)])); };
  function chip(p, slot, id, i) {
    const s = L.song(id), on = ses.aud?.id === id || ses.lj && ses._want === id, c = el('span', { class: `ks-chip${s ? '' : ' lost'}${on ? ' play' : ''}`, draggable: !!s, dataset: { song: id } }, el('button', { type: 'button', class: 'pl', title: on ? 'Anhalten' : 'Anhören', onclick: () => ses.listen(id).catch((e) => ses.emit('error', e)) }, glyph(on ? 'stopp' : 'vor')), el('button', { type: 'button', class: 'nm', text: s?.name || `${id} (fehlt)`, title: 'Im Studio öffnen', onclick: () => ctx.openSong(id) }), el('button', { type: 'button', class: 'x', text: '×', title: 'Entfernen', attrs: { 'aria-label': `${s?.name || id} entfernen` }, onclick: () => set(p, slot === 'fight' ? { fight: null } : { [slot]: L.place(p.id)[slot].filter((x, k) => k !== i) }) }));
    c.style.setProperty('--c', s ? COLORS[[...id].reduce((h, x) => (h * 31 + x.charCodeAt(0)) >>> 0, 7) % COLORS.length] : '#777777'); c.addEventListener('dragstart', (e) => { from = { p: p.id, slot, i, id }; e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', id); c.classList.add('drag'); }); c.addEventListener('dragend', () => { from = null; c.classList.remove('drag'); });
    return c;
  }
  const set = (p, over) => { try { L.setPlace(p.id, over); } catch (e) { ses.emit('error', e); } };
  function slot(p, name, title, empty, kind) {
    const list = name === 'fight' ? (p.fight ? [p.fight] : []) : p[name], put = (id) => { if (name === 'fight') set(p, { fight: id }); else if (kind === 'signal') set(p, { [name]: [id] }); else if (!list.includes(id)) set(p, { [name]: [...list, id] }); };
    const d = el('div', { class: 'ks-slot' }, el('span', { class: 'lb', text: title }), list.map((id, i) => chip(p, name, id, i)), !list.length && el('em', { text: empty }), el('button', { type: 'button', class: 'plus', title: 'Song hinzufügen', attrs: { 'aria-label': `Song für ${p.title}, ${title}` }, onclick: (e) => choose(e, kind, put) }, '+'));
    d.addEventListener('dragover', (e) => { if (from) { e.preventDefault(); d.classList.add('over'); } }); d.addEventListener('dragleave', () => d.classList.remove('over'));
    d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('over'); const f = from; from = null; if (!f) return; if (f.p === p.id && f.slot === name) { const l = list.filter((x, i) => i !== f.i); l.push(f.id); set(p, { [name]: l }); return; } put(f.id); if (!e.ctrlKey && f.p === p.id) { const q = L.place(f.p); set(q, f.slot === 'fight' ? { fight: null } : { [f.slot]: q[f.slot].filter((x) => x !== f.id) }); } });
    return d;
  }
  function row(p0) {
    const p = L.place(p0.id), now = here() === p.id, kind = p.group === 'Signale' ? 'signal' : p.group === 'Kämpfe' ? 'boss' : 'song';
    const r = el('article', { class: `ks-place${now ? ' now' : ''}${L.placeChanged(p.id) ? ' changed' : ''}` }, el('header', {}, el('h4', { text: p.title }), now && el('span', { class: 'ks-now', text: 'Hier stehst du' }), L.placeChanged(p.id) && tool('redo', 'Auf die Vorgabe zurück', () => L.resetPlace(p.id), { cls: 'flip small' })));
    if (kind === 'signal') add(r, slot(p, 'songs', 'Ruf', 'kein Ton', 'signal')); else if (kind === 'boss') add(r, slot(p, 'songs', 'Kampf', 'allgemeine Kampfmusik', 'boss')); else {
      add(r, slot(p, 'songs', 'Tag', 'Stille', kind), slot(p, 'night', 'Nacht', 'wie am Tag', kind), slot(p, 'fight', 'Kampf', 'der laufende Song steigert sich', 'boss'), slider('Stille dazwischen', p.pause, { max: 180, step: 5, fmt: (v) => (v ? `${v} s` : 'keine'), def: L.placeDefault(p.id).pause, input: debounce((v) => set(p, { pause: v })) }));
    }
    return r;
  }
  function draw() {
    const y = root.scrollTop; clear(box); for (const g of [...new Set(PLACES.map((p) => p.group))]) add(box, el('section', {}, el('h3', { text: g }), el('p', { class: 'hint', text: HINT[g] || '' }), el('div', { class: 'ks-pgrid' }, PLACES.filter((p) => p.group === g).map(row)))); root.scrollTop = y;
  }
  add(root, el('div', { class: 'ks-ptop' }, el('p', { text: 'Mehrere Songs an einem Ort wechseln sich ab. Ziehe Songs zwischen Tag, Nacht und Orten. Änderungen gelten sofort im Spiel.' }), el('label', {}, el('span', { text: 'Anhören auf Stufe' }), segs(STAGES.map((n, i) => [i, n]), Math.round(ses.level), (v) => { ses.setLevel(v); ses.aud?.p.setLevel(v); }))), box);
  root.classList.add('scroll'); draw(); const offs = [L.on(() => draw()), ses.on('listen', (id) => { ses._want = id; draw(); })];
  return () => { offs.forEach((f) => f()); ses.mute(); };
}
const debounce = (f) => { let h; return (v) => { clearTimeout(h); h = setTimeout(() => f(v), 350); }; };
