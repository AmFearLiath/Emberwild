// Assistent: Begleitung, Rhythmus und Melodie aus Akkorden, ganze Besetzungen und neue Songs aus einer Stimmung.
// Alles wird sofort eingesetzt und ist zu hören; das Fenster ist zusammen ein Schritt im Rückgängig.
import { el, add, clear, button, segs, pick, field, slider, text, popup, note, pct, famGlyph } from './parts.js';
import { ses } from './session.js';
import { INST, bakedDefaults } from '../../../audio/score/instruments.js';
import { newTrack, newSong, newPart, partTicks, barTicks, clip, setClip, PPQ } from '../../../audio/score/song.js';
import { FILLS, BEATS, progression, pad, pattern, beat } from '../../../audio/score/arrange.js';
import { NAMES, SCALES, midi, snap, stepInScale, detect } from '../../../audio/score/theory.js';

const PROGS = [['Ruhig', 'Dm | Bb | F | C'], ['Wehmütig', 'Dm | C | Bb | A'], ['Aufbruch', 'F | C | Dm | Bb'], ['Alter Tanz', 'Dm | C | Dm | Am | Dm | C | Bb C | Dm'], ['Schwebend', 'Dsus2 | Bbmaj7 | Gm | Am7'], ['Bedrohlich', 'Dm | Eb | Dm | Cm'], ['Unerbittlich', 'D5 | D5 | Bb5 | C5'], ['Feierlich', 'D | A | Bm | G']];
const MOODS = {
  weite: ['Weites Land', 'aeolian', 76, 4, 4, 'halle', 'Dm | Bb | F | C | Dm | Bb | C | Dm', 'F | C | Gm | Dm | Bb | F | Gm | A', 'weite'],
  dorf: ['Dorf und Tanz', 'dorian', 112, 4, 4, 'kammer', 'Dm | C | Dm | Am | Dm | C | Bb C | Dm', 'F | C | Dm | Am | F | C | Am | Dm', 'dorf'],
  wald: ['Wald und Nebel', 'dorian', 66, 3, 4, 'feld', 'Dm | Dm | C | C | Gm | Gm | Am | Dm', 'F | F | C | C | Dm | Dm | Am | Am', 'wald'],
  gruft: ['Gruft und Tiefe', 'phrygian', 56, 4, 4, 'gruft', 'Dm | Eb | Dm | Cm | Dm | Eb | Gm | Dm', 'Bb | Cm | Dm | Dm | Eb | Eb | Cm | Dm', 'gruft'],
  kampf: ['Kampf', 'harmonic', 138, 4, 4, 'halle', 'Dm | Dm | Bb | A | Dm | Dm | Gm | A', 'Bb | C | Dm | Dm | Gm | Bb | A | A', 'kampf'],
  stille: ['Stille Stunde', 'aeolian', 60, 4, 4, 'halle', 'Dm | Am | Bb | F | Gm | Dm | Am | Dm', 'Bb | F | C | Dm | Bb | F | Gm | Am', 'einsam'],
};
// Besetzungen: [Instrument, Vorlage oder 'melodie', Spurwerte]
const BANDS = {
  weite: ['Orchester, weit', [['streicher', 'flaeche', { vol: -7 }], ['celli', 'bass', { vol: -5 }], ['altfloete', 'melodie', { vol: 1 }], ['harfe', 'harfe', { vol: -5, from: 0 }], ['waldhorn', 'flaechetief', { vol: -7, from: 2 }], ['rahmentrommeln', 'reise', { vol: -6, from: 1 }]]],
  dorf: ['Dorfkapelle', [['laute', 'laute', { vol: -3 }], ['cello', 'bassgeher', { vol: -5 }], ['altfloete', 'melodie', { vol: 1 }], ['drehleier', 'flaechetief', { vol: -12 }], ['rahmentrommeln', 'tanz', { vol: -6, from: 1 }]]],
  wald: ['Harfe und Flöte', [['harfe', 'wiege', { vol: -3 }], ['holzfloete', 'melodie', { vol: 1 }], ['stillechor', 'flaeche', { vol: -10 }], ['celli', 'bass', { vol: -7 }], ['rahmentrommeln', 'ruhig', { vol: -8, from: 1 }]]],
  gruft: ['Orgel und Chor', [['kathedralorgel', 'flaechetief', { vol: -10 }], ['maennerchor', 'flaeche', { vol: -7 }], ['celesta', 'wiege', { vol: -8 }], ['cello', 'melodie', { vol: 0 }], ['kleinzeug', 'herz', { vol: -5, from: 1 }]]],
  kampf: ['Großes Kampforchester', [['streicherkurz', 'antrieb', { vol: -4 }], ['celli', 'bass', { vol: -5 }], ['waldhorn', 'melodie', { vol: 0 }], ['posaunen', 'bass', { vol: -6, from: 2 }], ['frauenchor', 'flaeche', { vol: -7, from: 2 }], ['kriegstrommeln', 'marsch', { vol: -4, from: 1 }]]],
  einsam: ['Wenige Stimmen', [['laute', 'wiege', { vol: -3 }], ['altfloete', 'melodie', { vol: 1 }], ['streicher', 'flaeche', { vol: -11 }]]],
};
const RHY = [[2, 1, 1], [1, 1, 2], [3, 1], [1.5, 0.5, 2], [1.5, 0.5, 1, 1], [1, 1, 1, 1], [2, 2], [0.5, 0.5, 1, 2], [4]], RHY3 = [[2, 1], [1, 1, 1], [1.5, 0.5, 1], [3], [1, 2]];
const rnd = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const steps = (s, st) => Math.round(barTicks(s) / PPQ * st);

/** Muster auf die Länge des Takts bringen, damit es auch im Dreier auf der Eins beginnt. */
const fit = (p, n) => { const c = p.replace(/[\s|]/g, ''); if (!n || c.length % n === 0 || n % c.length === 0) return c; return c.repeat(Math.ceil(n / c.length)).slice(0, n); };
/** Noten in den Umfang des Instruments holen. */
function into(list, t) { const [a, b] = INST[t.inst].range, o = t.oct * 12; return list.map((n) => { let m = n[2]; while (m + o < a) m += 12; while (m + o > b) m -= 12; return [n[0], n[1], m, Math.round(n[3] * 100) / 100]; }).filter((n, i, l) => l.findIndex((x) => x[0] === n[0] && x[2] === n[2]) === i); }

/** Melodie: ein Motiv aus zwei Takten, wiederholt und abgewandelt, schwere Zeiten auf Akkordtönen, Schluss auf dem Grundton. */
export function melody(s, prog, total, t, { seed = 1, dense = 0.5, v = 0.72 }) {
  const r = rnd(seed), bar = barTicks(s), bars = Math.round(total / bar), [a, b] = INST[t.inst].range, o = t.oct * 12, lo = Math.max(a - o, 55), hi = Math.min(b - o, lo + 24), pool = (s.beats * 4 / s.unit) % 2 === 1 || s.beats % 3 === 0 ? RHY3 : RHY, at = (x) => prog.reduce((p, c) => (c.at <= x ? c : p), prog[0]);
  const unit = bar / pool[0].reduce((p, c) => p + c, 0), want = () => { const l = [...pool].sort((p, q) => p.length - q.length), i = Math.min(l.length - 1, Math.floor(Math.pow(r(), 1.6 - dense * 1.1) * l.length)); return l[i]; }, mot = [want(), want()], mv = [[], []]; mot.forEach((m, i) => m.forEach(() => mv[i].push([0, 1, -1, 1, -1, 2, -2, 3][Math.floor(r() * 8)])));
  let cur = snap(Math.round(lo + (hi - lo) * 0.5), s.key); const out = [], near = (m, ch) => { const pcs = ch.iv.map((i) => (ch.root + i) % 12); for (let d = 0; d < 12; d++) { if (pcs.includes(((m + d) % 12 + 12) % 12) && m + d <= hi) return m + d; if (pcs.includes(((m - d) % 12 + 12) % 12) && m - d >= lo) return m - d; } return m; };
  for (let k = 0; k < bars; k++) {
    const last = k === bars - 1, half = bars >= 4 && k === Math.floor(bars / 2) - 1, i = k % 2, rh = last ? [pool[0].reduce((p, c) => p + c, 0)] : half ? pool === RHY ? [3, 1] : [3] : k % 8 >= 6 && r() < 0.6 ? want() : mot[i]; let x = k * bar;
    rh.forEach((d, j) => {
      const len = Math.round(d * unit), ch = at(x).ch, rest = half && j === 1 && r() < 0.8; let m = stepInScale(cur, (mv[i][j] ?? (r() < 0.5 ? 1 : -1)) * (k % 4 >= 2 && r() < 0.35 ? -1 : 1) || 0, s.key);
      if (j === 0 || d >= 2) m = near(m, ch); if (m > hi) m = stepInScale(m, -3, s.key); if (m < lo) m = stepInScale(m, 3, s.key); if (last) { m = ch.root; while (m < cur - 6) m += 12; while (m > hi) m -= 12; }
      if (!rest) out.push([x, last ? Math.round(len * 0.9) : len, m, v + (j === 0 ? 0.1 : 0) - (d < 1 ? 0.07 : 0) + (r() - 0.5) * 0.06]); cur = m; x += len;
    });
  }
  return into(out, t);
}

/** Akkorde eines Abschnitts: eingetragene, sonst aus den Noten gehört, sonst eine einfache Folge der Tonart. */
function harmony(s, part) {
  const p = s.parts.find((x) => x.id === part), bar = barTicks(s); if (p.chords?.trim()) return progression(p.chords, bar, p.bars);
  const out = []; for (let b = 0; b < p.bars; b++) { const w = new Array(12).fill(0); for (const t of s.tracks) if (INST[t.inst].type !== 'kit') for (const n of clip(s, t.id, part)) { const o = Math.min(n[0] + n[1], (b + 1) * bar) - Math.max(n[0], b * bar); if (o > 0) w[n[2] % 12] += o * n[3]; } const d = detect(w); out.push(d ? d.name.replace('♯', '#').replace('H', 'B') : '.'); }
  const ok = out.some((x) => x !== '.'); if (ok) { const i = out.findIndex((x) => x !== '.'); for (let k = 0; k < i; k++) out[k] = out[i]; } return progression(ok ? out.join(' | ') : shift('Dm | Bb | F | C', (s.key.root + 10) % 12), bar, p.bars);
}
const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
/** Akkordfolge um Halbtöne versetzen. */
export const shift = (txt, d) => (d ? txt.replace(/(^|[\s|/])([A-H])(#|b)?/g, (m, pre, n, a) => pre + SH[(PC[n] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + d + 12) % 12]) : txt);

/** Eine Vorlage in eine Spur setzen. */
export function fill(s, t, part, id, o = {}) {
  const total = partTicks(s, part), bar = barTicks(s), kit = INST[t.inst].type === 'kit', v = o.v ?? 0.66; let l;
  if (kit) { const set = BEATS[t.inst], rows = (set[id] || Object.values(set)[0])[1]; l = beat(total, Object.fromEntries(Object.entries(rows).map(([n, r]) => [n, fit(r, steps(s, 4))])), { v: v + 0.08 }); } else {
    const prog = harmony(s, part), f = id === 'melodie' ? null : { ...FILLS[id][1] }; if (!f) l = melody(s, prog, total, t, { ...o, v });
    else {
      const low = INST[t.inst].range[0] - t.oct * 12, lift = (x) => { let m = midi(x); while (m < low) m += 12; return m; }, up = (o.up || 0) * 12;
      if (f.pad) { const a = lift(f.lo || 'c3') + up; l = pad(prog, { n: o.voices || f.pad, lo: a, hi: Math.max(a + 19, midi(f.hi || 'c5') + up), v: v - 0.06 }); } else l = pattern(prog, total, { ...f, p: fit(f.p, steps(s, f.step)), lo: lift(f.lo || 'c3') + up, v, bar, hold: o.hold || 1 });
      l = into(l, t);
    }
  }
  setClip(s, t.id, part, l.sort((a, b) => a[0] - b[0] || a[2] - b[2])); return l.length;
}
/** Besetzung in Abschnitte setzen; vorhandene Spuren mit demselben Instrument werden benutzt. */
export function band(s, id, parts, { seed = 1, melodie = true, v = 0.66 } = {}) {
  BANDS[id][1].forEach(([inst, f, over], i) => { if (f === 'melodie' && !melodie) return; let t = s.tracks.find((x) => x.inst === inst); if (!t) { t = newTrack(inst, { ...bakedDefaults(INST[inst]), ...over }); s.tracks.push(t); } parts.forEach((p, k) => fill(s, t, p, f, { seed: seed + k * 31 + i, v })); });
}

// ------------------------------------------------------------------------------------------------ Fenster
let opN = 0;
export function assistant(roll, { all = false } = {}) {
  if (!ses.song) return; if (!ses.sel()) all = true; const op = `Assistent#${++opN}`; let used = false, style = null, mode = all ? 'band' : 'spur'; const o = { v: 0.66, up: 0, voices: 3, hold: 1, seed: (Math.random() * 1e5) | 0, dense: 0.5 };
  const hear = () => { if (ses.playing && ses.loop === 'part') return; ses.loop = 'part'; ses.play({ tick: 0 }).catch((e) => ses.emit('error', e)); };
  const apply = (fn) => { try { if (used) { ses.back(); } ses.edit(op, fn); used = true; roll.frame(); hear(); } catch (e) { note(e.message, 'bad'); } };
  popup('Assistent', (box, close) => {
    const body = el('div', { class: 'ks-asst' }), draw = () => {
      const s = ses.song, p = ses.selPart(), t = ses.sel(); clear(body);
      const ch = text(p.chords, (v) => { try { if (v.trim()) progression(v.trim(), barTicks(ses.song), p.bars); used = false; ses.edit('Akkorde', () => { ses.selPart().chords = v.trim(); }); if (style) style(); } catch (e) { note(e.message, 'bad'); } }, { placeholder: 'Dm | Bb | F | C   (leer: aus den Noten gehört)' });
      add(body, field(`Akkorde für „${p.name}“ (${p.bars} Takte)`, ch), el('div', { class: 'ks-chips' }, PROGS.map(([n, c]) => el('button', { type: 'button', text: n, title: shift(c, (s.key.root + 10) % 12), onclick: () => { ch.value = shift(c, (s.key.root + 10) % 12); ch.dispatchEvent(new Event('change')); } }))));
      add(body, segs([['spur', t ? `Nur „${t.name}“` : 'Nur eine Spur'], ['band', 'Ganze Besetzung']], mode, (m) => { mode = m; style = null; draw(); }));
      if (mode === 'band') { add(body, el('div', { class: 'ks-cards' }, Object.entries(BANDS).map(([id, [n, l]]) => el('button', { type: 'button', onclick: (e) => { mark(e); style = () => apply((x) => band(x, id, [ses.part], o)); style(); } }, el('b', { text: n }), el('span', { class: 'fams' }, l.map(([i]) => famGlyph(INST[i].fam))), el('small', { text: l.map(([i]) => INST[i].name).join(', ') })))), slider('Kräftig gespielt', o.v, { min: 0.3, max: 1, fmt: pct, input: later((v) => { o.v = v; style?.(); }) })); return; }
      if (!t) { add(body, el('p', { class: 'hint', text: 'Wähle zuerst eine Spur oder nimm eine ganze Besetzung.' })); return; }
      const kit = INST[t.inst].type === 'kit', card = (id, n) => el('button', { type: 'button', onclick: (e) => { mark(e); style = () => apply((x) => fill(x, x.tracks.find((q) => q.id === ses.track), ses.part, id, o)); style(); } }, el('b', { text: n }));
      if (kit) add(body, el('div', { class: 'ks-cards small' }, Object.entries(BEATS[t.inst]).map(([id, [n]]) => card(id, n))));
      else add(body, el('div', { class: 'ks-cards small' }, card('melodie', 'Melodie erfinden'), Object.entries(FILLS).map(([id, [n]]) => card(id, n))), el('div', { class: 'ks-two' }, field('Lage', pick([[-1, 'eine Oktave tiefer'], [0, 'mittel'], [1, 'eine Oktave höher']], o.up, (v) => { o.up = +v; style?.(); })), field('Stimmen der Fläche', pick([[2, '2'], [3, '3'], [4, '4'], [5, '5']], o.voices, (v) => { o.voices = +v; style?.(); }))), slider('Bewegung der Melodie', o.dense, { input: later((v) => { o.dense = v; style?.(); }) }), el('div', { class: 'ks-acts' }, button('Andere Melodie würfeln', () => { o.seed = (Math.random() * 1e5) | 0; (style ||= () => apply((x) => fill(x, x.tracks.find((q) => q.id === ses.track), ses.part, 'melodie', o)))(); }, { icon: 'dice' })));
      add(body, slider('Kräftig gespielt', o.v, { min: 0.3, max: 1, input: later((v) => { o.v = v; style?.(); }) }));
    }, mark = (e) => { for (const b of body.querySelectorAll('.ks-cards button')) b.classList.toggle('on', b === e.currentTarget); };
    draw(); add(box, body, el('div', { class: 'row end' }, button('Verwerfen', () => { if (used) ses.back(); used = false; close(); }, { quiet: true }), button('Anhalten', () => ses.pause()), button('Behalten', close, { main: true })));
  }, { sub: 'Anklicken setzt ein und spielt den Abschnitt. Probiere frei, bis es passt.' });
}
const later = (f) => { let h; return (v) => { clearTimeout(h); h = setTimeout(() => f(v), 160); }; };

/** Neuer Song: Stimmung, Tonart, Besetzung. */
export function wizard(done) {
  const o = { name: '', mood: 'weite', root: 2, full: true, melodie: true, kind: 'song' };
  popup('Neuer Song', (box, close) => {
    const make = (empty) => {
      const [n, scale, bpm, beats, unit, hall, a, b, bd] = MOODS[o.mood], d = (o.root + 10) % 12; if (empty) { done(newSong({ name: o.name.trim() || 'Neuer Song', key: { root: o.root, scale }, bpm, beats, unit, hall })); close(); return; }
      const s = newSong({ name: o.name.trim() || n, about: `${n}, in ${NAMES[o.root]} ${SCALES[scale][0]}.`, kind: o.mood === 'kampf' ? 'boss' : 'song', bpm, beats, unit, hall, key: { root: o.root, scale }, rush: o.mood === 'kampf' ? 0.06 : 0, parts: [], order: [] }), seed = (Math.random() * 1e5) | 0;
      const A = { ...newPart('Thema', 8, 0), chords: shift(a, d) }, B = { ...newPart('Gegenthema', 8, 1), chords: shift(b, d) }; s.parts = [A, B]; s.order = [A.id, A.id, B.id, A.id]; band(s, bd, [A.id, B.id], { seed, melodie: o.melodie }); done(s); close();
    };
    const cards = el('div', { class: 'ks-cards' }); const draw = () => { clear(cards); for (const [id, m] of Object.entries(MOODS)) cards.append(el('button', { type: 'button', class: o.mood === id ? 'on' : '', onclick: () => { o.mood = id; draw(); } }, el('b', { text: m[0] }), el('span', { class: 'fams' }, BANDS[m[8]][1].map(([i]) => famGlyph(INST[i].fam))), el('small', { text: `${BANDS[m[8]][0]}, ${m[2]} Schläge je Minute, ${m[3]}/${m[4]}` }))); }; draw();
    const nm = el('input', { class: 'ks-input', placeholder: 'Name des Songs', oninput: (e) => { o.name = e.target.value; } });
    add(box, field('Name', nm), el('h4', { text: 'Stimmung' }), cards, el('div', { class: 'ks-two' }, field('Grundton', pick(NAMES.map((n, i) => [i, n]), o.root, (v) => { o.root = +v; })), el('label', { class: 'ks-check' }, el('input', { type: 'checkbox', checked: true, onchange: (e) => { o.melodie = e.target.checked; } }), 'Melodie gleich mit erfinden')), el('div', { class: 'row end' }, button('Leer beginnen', () => make(true), { quiet: true }), button('Song anlegen', () => make(false), { icon: 'plus', main: true }))); setTimeout(() => nm.focus(), 30);
  }, { sub: 'Du bekommst einen fertigen Grundstock mit zwei Abschnitten, den du frei umbauen kannst.' });
}
