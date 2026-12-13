// Songformat der Spielmusik und seine Kurzschrift.
//
//   song   { id, name, about, kind, bpm, beats, unit, swing, rush, key{root,scale}, hall, vol, repeats, parts[], order[], tracks[], notes }
//     kind     song | boss | signal (kurz, läuft einmal über der Musik)
//     parts    Abschnitte [{ id, name, bars, color, chords }]   order  Ablauf als Liste von Abschnitten
//     rush     Temposteigerung auf der höchsten Stufe (0.1 = 10 %)    repeats  Durchläufe, bevor der nächste Song kommt (0 = endlos)
//   track  { id, name, inst, players, bright, vib, noise, wide, vol, pan, hall, echo, low, high, oct, human, strum, rel, swell, legato, from, to, mute, solo, rows }
//     from, to  Stufen, in denen die Spur klingt: 0 Ruhe, 1 Spannung, 2 Kampf, 3 Höhepunkt
//   notes  { spur: { abschnitt: [[Beginn, Länge, Ton, Stärke], …] } }, Zeiten in Ticks (48 je Viertel)
import { INST, bakedDefaults } from './instruments.js';
import { SCALES, midi } from './theory.js';
import { PPQ, progression, pad, pattern, beat } from './arrange.js';

export { PPQ };
export const STAGES = ['Ruhe', 'Spannung', 'Kampf', 'Höhepunkt'];
export const HALLS = { trocken: ['Trocken', 0.4, 5, 0.1], kammer: ['Holzstube', 0.9, 4, 0.35], feld: ['Freies Feld', 1.6, 3.2, 0.45], halle: ['Halle', 2.4, 2.8, 0.4], gruft: ['Gruft', 3.4, 2.4, 0.6], dom: ['Kathedrale', 4.6, 2.1, 0.5] };
export const COLORS = ['#c9803f', '#7f9f5c', '#5f8fa8', '#a86f8f', '#b39a4a', '#6f7fb8', '#a85c4c', '#5fa08a'];
export const uid = (p) => p + Math.random().toString(36).slice(2, 8);
export const barTicks = (s) => Math.round(s.beats * PPQ * 4 / s.unit);
export const partOf = (s, id) => s.parts.find((p) => p.id === id);
export const partTicks = (s, id) => (partOf(s, id)?.bars || 0) * barTicks(s);
export const songTicks = (s) => s.order.reduce((n, id) => n + partTicks(s, id), 0);
export const songSeconds = (s) => songTicks(s) / PPQ * 60 / s.bpm;
export const clip = (s, track, part) => s.notes[track]?.[part] || [];
export const setClip = (s, track, part, list) => { const t = s.notes[track] ||= {}; if (list.length) t[part] = list; else delete t[part]; };

export const TRACK = { vol: 0, pan: 0, hall: 0.35, echo: 0, low: 0, high: 0, oct: 0, human: 9, strum: 0, rel: null, swell: 0.5, legato: true, from: 0, to: 3, mute: false, solo: false };
export function newTrack(inst, over = {}) { const i = INST[inst]; return { id: uid('t'), name: i.name, inst, ...TRACK, ...bakedDefaults(i), hall: i.type === 'kit' ? 0.2 : 0.35, rows: {}, ...over }; }
export const newPart = (name, bars = 8, i = 0) => ({ id: uid('p'), name, bars, color: COLORS[i % COLORS.length], chords: '' });
export function newSong(over = {}) {
  const part = newPart('Teil A', 8, 0);
  return { id: uid('lied-'), name: 'Neuer Song', about: '', kind: 'song', bpm: 84, beats: 4, unit: 4, swing: 0, rush: 0, key: { root: 2, scale: 'aeolian' }, hall: 'halle', vol: 0, repeats: 2, parts: [part], order: [part.id], tracks: [], notes: {}, ...over };
}

/** Fehlendes ergänzen und Unbrauchbares entfernen (eingelesene Dateien, ältere Stände). Wirft, wenn es kein Song ist. */
export function tidy(x) {
  if (!x || !Array.isArray(x.parts) || !Array.isArray(x.tracks) || !x.parts.length) throw new Error('Das ist kein Song von Emberwild.');
  const n = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d), s = { ...newSong(), ...x };
  s.name = String(s.name || 'Ohne Namen').slice(0, 80); s.bpm = n(s.bpm, 20, 260, 90); s.beats = Math.round(n(s.beats, 1, 16, 4)); s.unit = s.unit === 8 ? 8 : 4; s.swing = n(s.swing, 0, 1, 0); s.rush = n(s.rush, 0, 0.5, 0); s.vol = n(s.vol, -40, 12, 0); s.repeats = Math.round(n(s.repeats, 0, 20, 2));
  if (!SCALES[s.key?.scale]) s.key = { root: 2, scale: 'aeolian' }; if (!HALLS[s.hall]) s.hall = 'halle';
  s.parts = s.parts.map((p, i) => ({ chords: '', ...p, id: String(p.id), name: String(p.name || `Teil ${i + 1}`), bars: Math.round(n(p.bars, 1, 64, 4)), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : COLORS[i % COLORS.length] }));
  const ids = new Set(s.parts.map((p) => p.id)); s.order = (s.order || []).filter((id) => ids.has(id)); if (!s.order.length) s.order = [s.parts[0].id];
  s.tracks = s.tracks.filter((t) => INST[t.inst]).map((t) => ({ ...TRACK, ...bakedDefaults(INST[t.inst]), rows: {}, ...t, id: String(t.id), name: String(t.name || INST[t.inst].name) }));
  const notes = {};
  for (const t of s.tracks) for (const p of s.parts) { const l = (x.notes?.[t.id]?.[p.id] || []).filter((e) => Array.isArray(e) && e.every(Number.isFinite)).map((e) => [Math.max(0, Math.round(e[0])), Math.max(1, Math.round(e[1])), Math.round(n(e[2], 0, 127, 60)), Math.round(n(e[3], 0.02, 1, 0.7) * 100) / 100]); if (l.length) (notes[t.id] ||= {})[p.id] = l.sort((a, b) => a[0] - b[0] || a[2] - b[2]); }
  s.notes = notes;
  return s;
}

// ---------------------------------------------------------------------------------------------- Kurzschrift der mitgelieferten Songs
/**
 * Melodie: 'd5:1 a5:2 g5:.5 f5 | g5:1.5 …'. Zahl = Länge in Vierteln, gilt weiter bis zur nächsten; r Pause; + verbindet Töne
 * zum Akkord; ! betont, ' leise; ~ bindet an den vorigen Ton. Taktstriche werden geprüft.
 */
export function line(text, bar, { v = 0.72 } = {}) {
  const out = []; let t = 0, d = PPQ, b = 1;
  for (const w of text.trim().split(/\s+/)) {
    if (w === '|') { if (Math.abs(t - b * bar) > 1) throw new Error(`Takt ${b} ist ${t / PPQ} statt ${b * bar / PPQ} Viertel lang: ${text.slice(0, 60)}`); t = b++ * bar; continue; }
    const m = /^([^:!']+)(?::([\d.]+))?([!']?)$/.exec(w); if (!m) throw new Error(`„${w}“ ist keine Note`);
    if (m[2]) d = Number(m[2]) * PPQ;
    const a = Math.round(t), l = Math.round(t + d) - a;
    if (m[1] === '~') for (const x of out.filter((x) => x[0] + x[1] === a)) x[1] += l;
    else if (m[1] !== 'r') for (const n of m[1].split('+')) out.push([a, l, midi(n), Math.min(1, v + (m[3] === '!' ? 0.18 : m[3] === "'" ? -0.2 : 0))]);
    t += d;
  }
  return out;
}

/**
 * Song aus der Kurzschrift bauen.
 *   parts  { A: ['Name', Takte, 'Akkorde'] }        order  'A A B'
 *   tracks [{ i: Instrument, n?: Name, …Spurwerte, A: Melodie | { pad } | { p, step, lo } | { beat } | '=B' | [mehrere] }]
 *   Werte je Feld: up verschiebt um Halbtöne, at verzögert um Viertel.
 */
export function build(o) {
  const ids = Object.keys(o.parts), s = { ...newSong(), builtin: true, ...o, order: o.order.trim().split(/\s+/), tracks: [], notes: {} };
  const [root, scale] = o.key.split(' '); s.key = { root: midi(root + '4') % 12, scale }; s.hall ||= 'halle';
  s.parts = ids.map((id, i) => ({ id, name: o.parts[id][0], bars: o.parts[id][1], color: COLORS[i % COLORS.length], chords: o.parts[id][2] || '' }));
  const bar = barTicks(s);
  o.tracks.forEach((x, k) => {
    const { i, n, ...rest } = x, own = Object.fromEntries(Object.entries(rest).filter(([key]) => !ids.includes(key))), inst = INST[i]; if (!inst) throw new Error(`${o.id}: Instrument „${i}“ fehlt`);
    const t = newTrack(i, { id: `s${k + 1}`, ...own, name: n || inst.name }); s.tracks.push(t);
    for (const p of s.parts) {
      const total = p.bars * bar, make = (c) => {
        if (c == null) return [];
        if (Array.isArray(c)) return c.flatMap(make);
        if (typeof c === 'string') { if (c[0] === '=') return make(x[c.slice(1)]); c = { l: c }; }
        const prog = p.chords || c.ch ? progression(c.ch || p.chords, bar, p.bars) : null;
        let r = c.l ? (c.l[0] === '=' ? make(c.l) : line(c.l, bar, c)) : c.pad ? pad(prog, { n: c.pad, ...c }) : c.beat ? beat(total, c.beat, c) : c.p ? pattern(prog, total, { bar, ...c }) : [];
        if (c.up || c.at) r = r.map(([a, l, m, v]) => [a + (c.at || 0) * PPQ, l, m + (c.up || 0), v]);
        if (c.bars) r = r.filter(([a]) => c.bars.includes(Math.floor(a / bar) + 1));
        return r;
      };
      let list; try { list = make(x[p.id]); } catch (e) { throw new Error(`${o.id}, ${t.name}, ${p.id}: ${e.message}`); }
      setClip(s, t.id, p.id, list.filter(([a]) => a < total).map(([a, l, m, v]) => [a, Math.min(l, total - a), m, Math.round(v * 100) / 100]).sort((a, b) => a[0] - b[0] || a[2] - b[2]));
    }
  });
  return s;
}
