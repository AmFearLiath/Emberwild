// Musiklehre für Motor und Studio: Tonnamen, Tonleitern, Akkorde. Rein, ohne Abhängigkeiten.
export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'H'];      // deutsche Schreibweise
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, h: 11 };
export const BLACK = new Set([1, 3, 6, 8, 10]);

export const SCALES = {
  major: ['Dur', [0, 2, 4, 5, 7, 9, 11]], aeolian: ['Moll', [0, 2, 3, 5, 7, 8, 10]], harmonic: ['Moll, harmonisch', [0, 2, 3, 5, 7, 8, 11]],
  dorian: ['Dorisch (altertümlich)', [0, 2, 3, 5, 7, 9, 10]], phrygian: ['Phrygisch (düster)', [0, 1, 3, 5, 7, 8, 10]],
  lydian: ['Lydisch (schwebend)', [0, 2, 4, 6, 7, 9, 11]], mixolydian: ['Mixolydisch (Volksmusik)', [0, 2, 4, 5, 7, 9, 10]],
  phrygianDom: ['Phrygisch-Dur (glühend)', [0, 1, 4, 5, 7, 8, 10]], pentaMinor: ['Pentatonik Moll', [0, 3, 5, 7, 10]], pentaMajor: ['Pentatonik Dur', [0, 2, 4, 7, 9]],
  wholetone: ['Ganzton (unwirklich)', [0, 2, 4, 6, 8, 10]], octatonic: ['Halbton-Ganzton (bedrohlich)', [0, 1, 3, 4, 6, 7, 9, 10]], chromatic: ['Alle Töne', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
};

/** 60 → 'C4' */
export const noteName = (m) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
/** 'd5', 'bb3', 'f#4' → Tonnummer (b = H, bb = B) */
export function midi(t) {
  const m = /^([a-h])(##|#|bb|b)?(-?\d)$/.exec(t);
  if (!m) throw new Error(`Ton „${t}“ unbekannt`);
  return PC[m[1]] + ({ '#': 1, '##': 2, b: -1, bb: -2 }[m[2]] || 0) + (Number(m[3]) + 1) * 12;
}
export const inScale = (m, key) => (SCALES[key?.scale] || SCALES.chromatic)[1].includes((((m - (key?.root || 0)) % 12) + 12) % 12);
/** Nächster Ton der Leiter (bei Gleichstand nach unten). */
export function snap(m, key) { for (let d = 0; d < 7; d++) { if (inScale(m - d, key)) return m - d; if (inScale(m + d, key)) return m + d; } return m; }
/** m um n Leiterstufen verschieben. */
export function stepInScale(m, n, key) { let x = snap(m, key); const s = Math.sign(n); for (let i = 0; i < Math.abs(n); i++) { do x += s; while (!inScale(x, key)); } return x; }

const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9] };
export const CHORD_KINDS = { '': 'Dur', m: 'Moll', 7: 'Septakkord', m7: 'Moll 7', maj7: 'Dur maj7', sus2: 'sus2', sus4: 'sus4', add9: 'Dur add9', madd9: 'Moll add9', dim: 'vermindert', aug: 'übermäßig', 5: 'Quinte' };
/** 'Dm', 'Bb', 'F#m7', 'C/E' → { root, bass, iv } (Tonklassen) */
export function chord(sym) {
  const m = /^([A-H])(#|b)?([^/]*)(?:\/([A-H])(#|b)?)?$/.exec(sym);
  if (!m || !KINDS[m[3]]) throw new Error(`Akkord „${sym}“ unbekannt`);
  const pc = (n, a) => (PC[n.toLowerCase()] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12) % 12, root = pc(m[1], m[2]);
  return { root, bass: m[4] ? pc(m[4], m[5]) : root, iv: KINDS[m[3]], sym };
}
/** Töne eines Akkords ab Tonnummer m. */
export const chordNotes = (m, kind) => (KINDS[kind] || KINDS['']).map((i) => m + i);

/** Welcher Akkord klingt? Aus gewichteten Tonklassen (für Anzeige und Begleitautomatik). */
export function detect(weights) {
  let best = null, bs = 0; const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return null;
  for (let r = 0; r < 12; r++) for (const k of ['', 'm', 'sus4', 'dim', '7', 'm7', 'maj7', '5']) {
    let hit = 0; const iv = KINDS[k]; iv.forEach((i, n) => { hit += weights[(r + i) % 12] * (n === 0 ? 1.15 : 1); });
    const s = hit / sum - iv.filter((i) => !weights[(r + i) % 12]).length * 0.28 - (iv.length - 3) * 0.06;
    if (s > bs) { bs = s; best = { root: r, kind: k }; }
  }
  return best && bs > 0.55 ? { ...best, name: NAMES[best.root] + best.kind } : null;
}
