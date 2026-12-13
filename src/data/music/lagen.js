// Wiederkehrende Bausteine der Songs: dieselbe Figur in mehreren Abschnitten und die Schichten, die im Kampf dazukommen.

/** Ein Wert für mehrere Abschnitte: ...in_('A B', x) */
export const in_ = (ids, v) => Object.fromEntries(ids.split(' ').map((id) => [id, v]));

/**
 * Schichten für Gebietsmusik: Stufe 1 Zupfen und Handtrommeln, Stufe 2 Striche und große Trommeln, Stufe 3 Blech und Chor.
 * o: { lo, pizz, strich (Muster), step, hand, krieg (Schlagfolgen) }
 */
export const kampf = (ids, o = {}) => [
  { i: 'pizzicato', n: 'Zupfer, Unruhe', from: 1, vol: -9, pan: 0.25, ...in_(ids, { p: o.pizz || '0 . 2 . 3 . 2 .', step: 2, lo: o.lo || 'd3', v: 0.6 }) },
  { i: 'rahmentrommeln', n: 'Handtrommeln', from: 1, to: 2, vol: -9, ...in_(ids, { beat: o.hand || { 36: 'X.....x.x.......', 39: '..o.o...o.o.o.o.' } }) },
  { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -8, pan: -0.15, human: 5, ...in_(ids, { p: o.strich || '0 0 2 0 3 0 2 0', step: o.step || 4, lo: o.lo || 'd3', v: 0.62, gate: 0.8 }) },
  { i: 'kriegstrommeln', n: 'Kriegstrommeln', from: 2, vol: -5, human: 5, ...in_(ids, { beat: o.krieg || { 36: 'X.....x.X.......', 37: '....x.....x.x...', 39: '..............xx' } }) },
  { i: 'posaunen', n: 'Blech, Höhepunkt', from: 3, vol: -9, ...in_(ids, { pad: 3, lo: 'a2', hi: 'e4', v: 0.75 }) },
  { i: 'maennerchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, ...in_(ids, { pad: 3, lo: 'd3', hi: 'g4', v: 0.7 }) },
];
