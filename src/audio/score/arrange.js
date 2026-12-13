// Begleitungen aus Akkorden: Flächen mit Stimmführung, gebrochene Akkorde, Bässe, Schlagfolgen. Benutzt von den
// mitgelieferten Songs (data/music) und vom Assistenten im Audio-Studio. Alles liefert Noten [Beginn, Länge, Ton, Stärke].
import { chord, midi } from './theory.js';

export const PPQ = 48;                                  // Ticks je Viertel
const num = (x) => (typeof x === 'string' ? midi(x) : x);

/** 'Dm | Bb C | . | A7' → [{ at, len, ch }]; ein Punkt hält den vorigen Akkord. Leerzeichen teilen den Takt gleichmäßig. */
export function progression(text, bar, bars = 0) {
  const list = text.split('|').map((x) => x.trim()).filter(Boolean), out = [], n = bars || list.length;
  for (let b = 0; b < n; b++) {
    const syms = list[b % list.length].split(/\s+/);
    syms.forEach((s, i) => {
      const at = Math.round(b * bar + i * bar / syms.length), len = Math.round(bar / syms.length), last = out[out.length - 1];
      if (s === '.' || (last && last.ch.sym === s && syms.length > 1)) { if (last) last.len += len; return; }
      out.push({ at, len, ch: chord(s) });
    });
  }
  return out;
}

/** Enge, ruhige Stimmführung: aus allen Lagen im Umfang die mit dem kleinsten Weg vom vorigen Akkord. */
function voicing(ch, n, lo, hi, prev) {
  const pcs = [...new Set(ch.iv.map((i) => (ch.root + i) % 12))], pool = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(m % 12)) pool.push(m);
  let best = null, bs = 1e9; const pick = [];
  const rate = () => {
    const have = new Set(pick.map((m) => m % 12)); let c = 0;
    pcs.forEach((p, i) => { if (!have.has(p)) c += i === 1 ? 9 : i === 2 ? 3 : 6; });
    for (let i = 1; i < n; i++) { const d = pick[i] - pick[i - 1]; if (d < 3) c += pick[i] < 60 ? 6 : 2.5; if (d > 12) c += 3; }
    if (prev) pick.forEach((m, i) => { const d = Math.abs(m - (prev[i] ?? m)); c += d * 0.8 + (d > 5 ? 4 : 0); }); else c += Math.abs(pick.reduce((a, b) => a + b, 0) / n - (lo + hi) / 2) * 0.5;
    if (c < bs) { bs = c; best = pick.slice(); }
  };
  const go = (i) => { if (pick.length === n) return rate(); for (let k = i; k < pool.length; k++) { pick.push(pool[k]); go(k + 1); pick.pop(); } };
  go(0);
  return best || pool.slice(0, n);
}

/** Fläche: n Stimmen, gemeinsame Töne bleiben liegen. */
export function pad(prog, { n = 3, lo = 'c3', hi = 'c5', v = 0.6, tie = true } = {}) {
  let prev = null; const out = [], open = new Map();
  for (const c of prog) {
    const vs = voicing(c.ch, n, num(lo), num(hi), prev); prev = vs;
    for (const m of [...open.keys()]) if (!vs.includes(m)) open.delete(m);
    for (const m of vs) { const o = open.get(m); if (tie && o && o[0] + o[1] === c.at) o[1] += c.len; else { const x = [c.at, c.len, m, v]; out.push(x); open.set(m, x); } }
  }
  return out;
}

/** Akkordtöne von unten: erst der Basston ab lo, dann alle Akkordtöne aufwärts. */
export function ladder(ch, lo) {
  const b = num(lo) + ((ch.bass - num(lo)) % 12 + 12) % 12, pcs = ch.iv.map((i) => (ch.root + i) % 12), out = [b];
  for (let m = b + 1; m < b + 48; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
}
const STEP = '0123456789abc';
/**
 * Muster über die Akkorde. p: je Zeichen ein Schritt: 0–9 Ton der Akkordleiter (0 = Bass), x ganzer Akkord (Stimmen 1 bis 3),
 * . Pause, - Ton halten. step: Schritte je Viertel (2 = Achtel, 4 = Sechzehntel, 3 = Triolen).
 */
export function pattern(prog, total, { p, step = 2, lo = 'c3', v = 0.65, gate = 1, hold = 1, bar = 192, acc = 0.14 }) {
  const chars = p.replace(/[\s|]/g, ''), d = PPQ / step, out = []; let last = [];
  for (let i = 0, t = 0; t < total; i++, t = Math.round(i * d)) {
    const c = chars[i % chars.length];
    if (c === '-') { for (const x of last) x[1] += d; continue; }
    if (c === '.') { last = []; continue; }
    const cur = prog.reduce((a, b) => (b.at <= t ? b : a), prog[0]), L = ladder(cur.ch, lo), strong = t % bar === 0 ? acc : t % PPQ === 0 ? acc * 0.3 : -acc * 0.5;
    last = (c === 'x' ? [1, 2, 3] : [STEP.indexOf(c)]).filter((k) => L[k] != null).map((k) => [t, Math.max(4, Math.round(d * gate * hold)), L[k], Math.min(1, v + strong)]);
    out.push(...last);
  }
  return out;
}
/** Rhythmus: { 36: 'X...x...', … }; X stark, x normal, o leise, . Pause. Jede Zeile läuft für sich durch. */
export function beat(total, rows, { step = 4, v = 0.75, len = 12 } = {}) {
  const out = [], d = PPQ / step;
  for (const [note, row] of Object.entries(rows)) {
    const chars = row.replace(/[\s|]/g, '');
    for (let i = 0, t = 0; t < total; i++, t = Math.round(i * d)) { const k = { X: 1.3, x: 1, o: 0.6 }[chars[i % chars.length]]; if (k) out.push([t, len, Number(note), Math.min(1, v * k)]); }
  }
  return out;
}

/** Vorlagen für den Assistenten: Name, Familie, Muster. bars4: gilt für Viervierteltakt, bars3 für Dreier. */
export const FILLS = {
  flaeche: ['Fläche, liegende Akkorde', { pad: 3 }], flaechetief: ['Fläche, tief und weit', { pad: 3, lo: 'c2', hi: 'c4' }],
  bass: ['Bass, ganze Takte', { p: '0-------', step: 2, lo: 'c2' }], bassgeher: ['Bass, Grundton und Quinte', { p: '0---2---', step: 2, lo: 'c2' }],
  wiege: ['Gebrochen, wiegend', { p: '0 2 3 4 3 2', step: 2, lo: 'c3' }], harfe: ['Gebrochen, aufsteigend', { p: '0 1 2 3 4 5 6 7', step: 2, lo: 'c3' }], welle: ['Gebrochen, auf und ab', { p: '0 1 2 3 4 5 6 5 4 3 2 1', step: 4, lo: 'c3' }], laute: ['Lautenspiel', { p: '0 . 3 2 4 . 3 2', step: 2, lo: 'c3' }],
  schlag: ['Angeschlagene Akkorde', { p: '0 . x . x . x .', step: 2, lo: 'c3' }], reiter: ['Reiter (Achtel und zwei Sechzehntel)', { p: '0 . 0 0', step: 4, lo: 'c3', gate: 0.8 }], antrieb: ['Antrieb, Sechzehntel', { p: '0 0 2 0 3 0 2 0', step: 4, lo: 'c3', gate: 0.8 }], dreier: ['Dreier-Antrieb', { p: '0 2 3', step: 3, lo: 'c3' }],
};
export const BEATS = {
  rahmentrommeln: {
    reise: ['Reise', { 36: 'X.....x.x.......', 38: '....x.......x...', 42: 'o.o.o.o.o.o.o.o.' }], tanz: ['Dorftanz', { 36: 'X..x..x.', 38: '...x..x.', 41: 'x...x...', 42: 'oxoxoxox' }], walzer: ['Dreiertakt', { 36: 'X...........', 37: '....o...x...', 41: '....x...x...' }],
    ruhig: ['Ruhiger Puls', { 36: 'x.......o.......', 43: '........o.......' }], sechser: ['Sechsachtel', { 36: 'X.....x.....', 38: '......x...o.', 42: 'o.o.o.o.o.o.' }],
  },
  kriegstrommeln: {
    marsch: ['Marsch', { 36: 'X.......x.......', 41: '....x.......x.oo', 40: '..o...o...o...o.' }], sturm: ['Sturm', { 36: 'X..x..x.X..x..x.', 37: '..x..x....x..x..', 39: '......x.......xx', 40: 'x.x.x.x.x.x.x.x.' }], schwer: ['Schwer', { 36: 'X...............', 37: '........x.....x.', 38: '............x...' }], jagd: ['Jagd (Dreier)', { 36: 'X.....x.....', 38: '..x.x...x.x.', 40: 'x.o.o.x.o.o.' }],
  },
  schmiede: { hammer: ['Hammerwerk', { 36: 'X.......x.......', 37: '....x.......x...', 38: '..o...o...o...o.', 41: '......x.........' }], takt: ['Schneller Takt', { 36: 'X...x...x...x...', 39: '..x...x...x..xx.', 38: 'o.o.o.o.o.o.o.o.' }] },
  kleinzeug: { tropfen: ['Tropfen', { 36: 'x...............', 37: '......o.....o...', 38: '...o......o.....' }], knochen: ['Knochen', { 36: 'X.....x.........', 39: '....x.......x...', 40: '..o.....o.....o.' }], herz: ['Herzschlag', { 44: 'x...............' }] },
};
