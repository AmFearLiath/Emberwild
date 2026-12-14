// Bosskämpfe (Stufe 1 bis 3 = Phase 1 bis 3) und kurze Signale.
import { in_ } from './lagen.js';
import { MOTIV, WEITE } from './orte.js';

const STURM = { 36: 'X.....x.X...x...', 37: '..x.....o.x.....', 39: '....x.......x.xx' };

export const KAMPF = [
  {
    id: 'zaehne', kind: 'boss', name: 'Zähne im Dunkel', about: 'Für jeden großen Gegner ohne eigenes Stück. Mit jeder Phase kommt eine Schicht dazu.', bpm: 138, rush: 0.06, key: 'd harmonic', hall: 'halle', repeats: 0,
    parts: { I: ['Anlauf', 4, 'Dm | Dm | Bb | A'], A: ['Biss', 8, 'Dm | Dm | Bb | A | Dm | Dm | Gm | A'], B: ['Gegenwehr', 8, 'Bb | C | Dm | Dm | Bb | C | A | A'] },
    order: 'I A B A B',
    tracks: [
      { i: 'streicherkurz', vol: -5, human: 4, pan: -0.15, ...in_('I A B', { p: '0 0 2 0 3 0 2 0 0 0 2 0 4 3 2 0', step: 4, lo: 'd3', v: 0.62, gate: 0.8 }) },
      { i: 'celli', vol: -6, hall: 0.3, ...in_('I A B', { p: '0---0-2-', step: 2, lo: 'd2', v: 0.7 }) },
      { i: 'kriegstrommeln', vol: -4, human: 4, hall: 0.3, I: { beat: { 36: 'X...............', 37: '........x...x...' } }, ...in_('A B', { beat: STURM }) },
      { i: 'posaunen', vol: -4, hall: 0.4, A: 'd3:3! e3:.5 f3 | d3:2 a2 | bb2:2 d3:1 f3 | e3:4 | a3:3! g3:.5 f3 | f3:2 d3 | g3:1.5 a3:.5 bb3:1 g3 | a3:4', B: { pad: 3, lo: 'a2', hi: 'f4', v: 0.7 } },
      { i: 'waldhorn', vol: -3, hall: 0.45, pan: 0.15, B: 'f4:1.5! f4:.5 bb4:2 | g4:1.5! g4:.5 c5:2 | a4:1 d5:2! c5:.5 a4 | d5:4 | d5:1.5! c5:.5 bb4:2 | c5:1.5 bb4:.5 g4:2 | a4:2 c#5 | e5:4' },
      { i: 'maennerchor', from: 2, vol: -5, hall: 0.5, ...in_('A B', { pad: 3, lo: 'd3', hi: 'g4', v: 0.75 }) },
      { i: 'streicher', from: 2, vol: -8, hall: 0.4, A: 'd5:3 e5:.5 f5 | d5:2 a5 | bb5:2 f5 | e5:4 | a5:3 g5:.5 f5 | a5:4 | bb5:2 g5 | a5:2 c#6', B: { pad: 3, lo: 'd4', hi: 'a5', v: 0.65 } },
      { i: 'trompeten', from: 3, vol: -6, hall: 0.4, A: 'r:2 a4:.5 a4 d5:1 | f5:3 e5:1 | d5:2 f5 | e5:3 r:1 | r:2 a4:.5 d5 f5:1 | a5:3 f5:1 | g5:2 bb5 | a5:4!', B: 'd5:1.5 d5:.5 f5:2 | e5:1.5 e5:.5 g5:2 | f5:1 a5:3 | a5:4 | bb5:1.5 a5:.5 f5:2 | g5:1.5 f5:.5 e5:2 | e5:2 a5 | c#6:4!' },
      { i: 'schmiede', from: 3, vol: -12, human: 4, ...in_('A B', { beat: { 37: '....x.......x...', 36: 'X.......X.......' } }) },
    ],
  },
  {
    id: 'stromfresser', kind: 'boss', name: 'Der Stromfresser', about: 'Ormrath im Stromschlund: ein Galopp aus der Tiefe, Kriegshörner, dann die Stimmen.', bpm: 168, beats: 6, unit: 8, rush: 0.08, key: 'c harmonic', hall: 'gruft', repeats: 0,
    parts: { I: ['Aus dem Schlund', 8, 'Cm | Cm | Ab | Ab | Cm | Cm | Db | G'], A: ['Der Leib', 16, 'Cm | Cm | Ab | Ab | Fm | Fm | G | G'], B: ['Die Ader', 16, 'Db | Db | Cm | Cm | Db | Db | G | G'] },
    order: 'I A B A B',
    tracks: [
      { i: 'kriegshorn', vol: -2, hall: 0.5, I: 'c2:3! | ~:3 | ab1:3 | ~:3 | c2:3! | ~:3 | db2:3 | g1:3', A: 'c3:3! | eb3:3 | ab2:3 | c3:3 | f3:3! | eb3:1.5 d3 | d3:3 | g2:3 | c3:3! | g3:3 | ab3:3 | eb3:3 | f3:1.5 g3 | ab3:3 | g3:3! | ~:3' },
      { i: 'streicherkurz', vol: -5, human: 4, ...in_('I A B', { p: '0 . 0 0 2 0 3 . 0 0 2 0', step: 4, lo: 'c2', v: 0.64, gate: 0.8 }) },
      { i: 'kriegstrommeln', vol: -3, human: 4, hall: 0.3, I: { beat: { 47: 'X...............................................', 37: '......x...x.' } }, ...in_('A B', { beat: { 36: 'X.....x...x.', 37: '....x...x...', 39: '..........xxx.......x.x.' } }) },
      { i: 'celli', vol: -6, hall: 0.3, ...in_('A B', { p: '0-----', step: 2, lo: 'c2', v: 0.7 }) },
      { i: 'streicher', vol: -5, hall: 0.45, B: 'f5:3 | db5:1.5 f5 | eb5:3 | c5:3 | ab5:3 | f5:1.5 ab5 | g5:3 | ~:3 | f5:1.5 ab5 | db6:3! | c6:3 | g5:3 | ab5:1.5 f5 | db5:3 | d5:3 | b4:3' },
      { i: 'frauenchor', from: 2, vol: -4, hall: 0.6, A: 'g4:3 | g4:1.5 f4 | eb4:3 | c5:3 | f4:1.5 g4 | ab4:3 | g4:3 | b4:3 | c5:3! | g4:1.5 eb5 | c5:3 | ab4:3 | c5:1.5 bb4 | ab4:3 | b4:3 | d5:3', B: { pad: 3, lo: 'g4', hi: 'f5', v: 0.7 } },
      { i: 'maennerchor', from: 2, vol: -5, hall: 0.6, ...in_('A B', { pad: 3, lo: 'c3', hi: 'g4', v: 0.75 }) },
      { i: 'trompeten', from: 3, vol: -5, hall: 0.4, A: 'c5:1.5! eb5 | g5:3 | ab5:1.5 g5 | eb5:3 | f5:1.5! ab5 | c6:3 | b5:1.5 g5 | d5:3 | c5:1.5! eb5 | g5:3 | c6:1.5 ab5 | eb5:3 | f5:1.5 g5 | ab5:1.5 c6 | b5:3! | ~:3', B: 'r:3 | db5:.5 f5 ab5 db6:1.5! | r:3 | c5:.5 eb5 g5 c6:1.5! | r:3 | db5:.5 f5 ab5 db6:1.5! | r:3 | d5:.5 g5 b5 d5:1.5 | r:3 | db5:.5 f5 ab5 db6:1.5! | r:3 | c5:.5 eb5 g5 c6:1.5! | r:3 | f5:.5 ab5 f5 db5:1.5 | d5:3! | g5:3!' },
      { i: 'schmiede', from: 3, vol: -11, human: 4, ...in_('A B', { beat: { 36: 'X.....X.....', 37: '......x.....' } }) },
    ],
  },
  {
    id: 'fadenzieher', kind: 'boss', name: 'Walzer der Fäden', about: 'Magister Thale im Klangturm: ein Puppenwalzer, der nicht aufhören darf. Mit jeder Phase tanzt mehr mit.', bpm: 186, beats: 3, rush: 0.1, key: 'd harmonic', hall: 'halle', repeats: 0,
    parts: { I: ['Die Spieluhr', 8, 'Dm | Dm | Eb | A | Dm | Bb | Gm | A'], A: ['Der Tanz', 16, 'Dm | Dm | Gm | Gm | A | A | Dm | Dm | Bb | Bb | Gm | Gm | Eb | Eb | A | A'], B: ['Die Frage', 16, 'Gm | Gm | Dm | Dm | Eb | Eb | Bb | Bb | Gm | Gm | Dm | Dm | Eb | Eb | A | A'] },
    order: 'I A B A B',
    tracks: [
      { i: 'roehrenglocken', n: 'Spieluhr', vol: -3, hall: 0.5, pan: 0.2, I: 'd5:1! a5 f5 | d5:1 a5 f5 | eb5:1! bb5 g5 | c#5:1 a5 e5 | d5:1! a5 f5 | bb4:1 f5 d5 | g5:1 d5 bb4 | a4:2 c#5:1', B: 'r:3 | d5:1 g5 bb5 | r:3 | d5:1 a5 f5 | r:3 | eb5:1 g5 bb5 | r:3 | f5:1 bb5 d5 | r:3 | d5:1 g5 bb5 | r:3 | f5:1 a5 d5 | r:3 | g5:1 eb5 bb4 | a4:1 c#5 e5 | a5:3' },
      { i: 'celli', n: 'Schritt', vol: -4, ...in_('I A B', { p: '0 . .', step: 1, lo: 'd2', v: 0.78 }) },
      { i: 'holzspiel', n: 'Nachschlag', vol: -5, human: 3, pan: -0.3, ...in_('I A B', { p: '. 2 3', step: 1, lo: 'd3', v: 0.62 }) },
      { i: 'harfe', vol: -5, hall: 0.4, pan: 0.3, ...in_('A B', { p: '. 1 2 3 2 1', step: 2, lo: 'd3', v: 0.58 }) },
      { i: 'streicher', n: 'Geige', vol: -2, hall: 0.4, pan: -0.1, A: 'd5:1! f5 a5 | a5:2 g#5:1 | a5:1 bb5 g5 | d5:3 | c#5:1! e5 g5 | g5:2 f5:1 | e5:1 f5 c#5 | d5:3 | d5:1! f5 bb5 | bb5:2 a5:1 | g5:1 bb5 d6 | d6:3 | eb6:1! d6 bb5 | g5:2 eb5:1 | e5:1 g5 bb5 | a5:3', B: 'bb5:3! | a5:1 g5 d5 | f5:3 | d5:3 | g5:3! | f5:1 eb5 bb4 | d5:3 | f5:3 | bb5:3! | a5:1 g5 bb5 | a5:3 | f5:1 d5 a4 | eb5:2 g5:1 | bb5:3 | a5:2 g5:1 | e5:2 c#5:1' },
      { i: 'kleinzeug', n: 'Ticken', vol: -11, human: 1, ...in_('I A B', { beat: { 38: 'x...o...o...' } }) },
      { i: 'kriegstrommeln', vol: -4, human: 4, hall: 0.3, ...in_('A B', { beat: { 36: 'X...........x.......x...', 37: '....x...x.......x...x.x.' } }) },
      { i: 'streicherkurz', from: 2, vol: -6, human: 4, ...in_('A B', { p: '0 0 2 0 3 2', step: 2, lo: 'd3', v: 0.64, gate: 0.7 }) },
      { i: 'posaunen', from: 2, vol: -6, hall: 0.4, ...in_('A B', { pad: 3, lo: 'a2', hi: 'f4', v: 0.7 }) },
      { i: 'frauenchor', from: 2, vol: -6, hall: 0.6, A: { pad: 3, lo: 'a4', hi: 'f5', v: 0.66 }, B: 'd5:3 | d5:3 | a4:3 | a4:3 | eb5:3 | eb5:3 | d5:3 | d5:3 | g5:3! | g5:3 | f5:3 | f5:3 | eb5:3 | g5:3 | e5:3 | c#5:3' },
      { i: 'turmglocke', from: 3, vol: -5, hall: 0.6, ...in_('A B', 'd3:3! | r:3 | r:3 | r:3 | r:3 | r:3 | r:3 | r:3 | d3:3! | r:3 | r:3 | r:3 | r:3 | r:3 | a2:3! | r:3') },
      { i: 'maennerchor', from: 3, vol: -4, hall: 0.55, ...in_('A B', { pad: 3, lo: 'd3', hi: 'g4', v: 0.8 }) },
      { i: 'trompeten', from: 3, vol: -5, hall: 0.4, A: 'r:3 | d5:.5 d5 f5:1 a5! | r:3 | g5:.5 g5 bb5:1 d5! | r:3 | e5:.5 e5 g5:1 c#6! | r:3 | a5:3! | r:3 | f5:.5 f5 bb5:1 d6! | r:3 | d5:.5 d5 g5:1 bb5! | eb5:3! | g5:3 | a5:3! | c#6:3!', B: { l: 'bb4:3! | a4:1 g4 d4 | f4:3 | d4:3 | g4:3! | f4:1 eb4 bb3 | d4:3 | f4:3 | bb4:3! | a4:1 g4 bb4 | a4:3 | f4:1 d4 a3 | eb4:2 g4:1 | bb4:3 | a4:2 g4:1 | e4:2 c#4:1', up: 12, v: 0.75 } },
      { i: 'schmiede', from: 3, vol: -12, human: 3, ...in_('A B', { beat: { 38: 'x.......x...', 39: '....x.......' } }) },
    ],
  },
  {
    id: 'taktgeber', kind: 'boss', name: 'Der Taktgeber', about: 'Das Läutwerk läuft zu schnell. Frühere Kampfmusik des Klangturms, derzeit frei.', bpm: 126, rush: 0.12, key: 'd harmonic', hall: 'halle', repeats: 0,
    parts: { I: ['Aufziehen', 4, 'Dm | Dm | Eb | A'], A: ['Schlagwerk', 8, 'Dm | Dm | Eb | Eb | Dm | Bb | Gm | A'], B: ['Überdreht', 8, 'Gm | Dm | Bb | F | Gm | Dm | Eb | A'] },
    order: 'I A B A B',
    tracks: [
      { i: 'roehrenglocken', vol: -1, hall: 0.4, A: 'd5:1! a5 g5 f5 | e5:2 d5 | eb5:1! bb5 g5:2 | eb5:4 | d5:1! a5 bb5 a5 | f5:2 d5 | g5:1 bb5 d5:2 | c#5:2 a4', B: 'bb4:1 d5 g5:2! | f5:1 a5 d5:2 | f5:1 bb5 a5 f5 | c5:4 | bb4:1 d5 g5:2! | a5:1 f5 d5:2 | g5:1 eb5 bb4:2 | a4:2 c#5' },
      { i: 'holzspiel', vol: -6, human: 2, pan: -0.35, ...in_('I A B', { p: '1 3 2 4 1 3 2 5', step: 2, lo: 'd3', v: 0.58 }) },
      { i: 'kleinzeug', n: 'Ticken', vol: -10, human: 1, ...in_('I A B', { beat: { 38: 'x.o.x.o.x.o.x.o.', 37: '......x.......x.' } }) },
      { i: 'celli', vol: -5, ...in_('I A B', { p: '0-2-0-2-', step: 2, lo: 'd2', v: 0.7 }) },
      { i: 'kriegstrommeln', vol: -4, human: 3, hall: 0.3, ...in_('A B', { beat: { 36: 'X.......X.......', 37: '....x.......x.x.', 40: '..x...x...x...x.' } }) },
      { i: 'streicherkurz', from: 2, vol: -6, human: 3, ...in_('A B', { p: '0 0 3 0 2 0 3 0', step: 4, lo: 'd3', v: 0.62, gate: 0.8 }) },
      { i: 'turmglocke', from: 2, vol: -5, hall: 0.5, ...in_('A B', 'd3:4! | r:4 | r:4 | r:4 | d3:4! | r:4 | r:4 | a2:4!') },
      { i: 'posaunen', from: 2, vol: -6, hall: 0.4, ...in_('A B', { pad: 3, lo: 'a2', hi: 'f4', v: 0.72 }) },
      { i: 'maennerchor', from: 3, vol: -4, hall: 0.5, ...in_('A B', { pad: 3, lo: 'd3', hi: 'g4', v: 0.78 }) },
      { i: 'trompeten', from: 3, vol: -6, hall: 0.4, A: 'r:2 d5:.5! d5 a5:1 | r:4 | r:2 eb5:.5! eb5 bb5:1 | r:4 | r:2 d5:.5! d5 a5:1 | bb5:2 f5 | g5:2 bb5 | a5:4!', B: 'g5:2 bb5 | a5:4 | bb5:2 d6:1 bb5 | a5:4 | g5:2 bb5 | a5:4 | g5:2 eb5 | e5:4!' },
      { i: 'schmiede', from: 3, vol: -12, human: 2, ...in_('A B', { beat: { 38: 'x...x...x...x...', 39: '..x...x...x...xx' } }) },
    ],
  },
  {
    id: 'letztekerze', kind: 'boss', name: 'Die letzte Kerze', about: 'Nereth im Versunkenen Archiv: ein Schlaflied, das eine Frau allein singt. Mit der Flut steigt alles andere um sie herum, bis nur noch ihre Stimme darüber liegt.', bpm: 132, beats: 3, rush: 0.12, key: 'a harmonic', hall: 'gruft', repeats: 0,
    parts: { I: ['Stilles Wasser', 8, 'Am | Am | F | F | Dm | Dm | E | E'], A: ['Schlaflied', 16, 'Am | Am | F | F | C | C | G | E | Am | Am | F | Dm | Bb | Bb | E | E'], B: ['Die Flut steigt', 16, 'F | F | Am | Am | Dm | Dm | E | E | F | G | Am | F | Bb | Bb | E | E'] },
    order: 'I A B A B',
    tracks: [
      { i: 'sopran', n: 'Nereth', vol: 2, hall: 0.7, I: 'a4:2 c5:1 | b4:3 | a4:2 f4:1 | c5:3 | d5:2 c5:1 | a4:3 | b4:3 | ~:3', A: 'a4:2 c5:1 | e5:3 | d5:2 c5:1 | a4:3 | c5:2 e5:1 | g5:3 | f5:1 e5 d5 | b4:3 | a4:2 c5:1 | e5:2 a5:1 | g5:1 f5 c5 | d5:2 f5:1 | f5:1 d5 bb4 | d5:3 | c5:1 b4 g#4 | b4:3', B: 'c5:2 f5:1 | a5:3! | g5:1 e5 c5 | e5:3 | f5:2 a5:1 | d5:3 | e5:1 d5 c5 | b4:3 | a5:2! g5:1 | b5:2 a5:1 | c6:3! | a5:2 f5:1 | d6:2! c6:1 | bb5:1 a5 f5 | g#5:3 | e5:3' },
      { i: 'harfe', n: 'Tropfen', vol: -4, pan: -0.3, hall: 0.55, I: { p: '0 . 2 . 4 .', step: 2, lo: 'a2', v: 0.5 }, ...in_('A B', { p: '0 2 3 4 3 2', step: 2, lo: 'a2', v: 0.56 }) },
      { i: 'stillechor', n: 'Wasser', vol: -7, hall: 0.75, ...in_('I A B', { pad: 3, lo: 'e4', hi: 'a5', v: 0.6 }) },
      { i: 'celli', n: 'Dünung', vol: -4, hall: 0.4, I: { p: '0--', step: 1, lo: 'a2', v: 0.55 }, ...in_('A B', { p: '0---2-', step: 2, lo: 'a2', v: 0.7 }) },
      { i: 'kriegstrommeln', vol: -4, human: 4, hall: 0.4, I: { beat: { 47: 'X.......................' } }, ...in_('A B', { beat: { 36: 'X...........X.......x...', 37: '........x...........x.x.' } }) },
      { i: 'streicherkurz', n: 'Strömung', vol: -8, human: 4, pan: 0.15, ...in_('A B', { p: '0 . 2 . 3 .', step: 2, lo: 'a2', v: 0.5, gate: 0.7 }) },
      { i: 'streicherkurz', n: 'Flut', from: 2, vol: -5, human: 5, pan: -0.15, ...in_('A B', { p: '0 2 3 2 4 2 3 2 5 4 3 2', step: 4, lo: 'a2', v: 0.62, gate: 0.8 }) },
      { i: 'maennerchor', from: 2, vol: -5, hall: 0.6, ...in_('A B', { pad: 3, lo: 'e3', hi: 'g4', v: 0.75 }) },
      { i: 'waldhorn', from: 2, vol: -5, hall: 0.5, pan: 0.2, A: 'r:3 | a3:1 c4 e4 | f4:3! | r:3 | r:3 | g3:1 c4 e4 | g4:3! | e4:3 | r:3 | a3:1 c4 e4 | f4:3! | f4:2 d4:1 | bb3:3 | d4:1 f4 bb4 | b4:3! | g#4:3', B: 'f4:3! | c4:3 | e4:3 | c4:3 | d4:3 | a4:3! | g#4:3 | e4:3 | f4:3! | g4:3 | a4:3! | c5:3 | bb4:3! | d5:3 | b4:3! | e4:3' },
      { i: 'posaunen', from: 3, vol: -6, hall: 0.4, ...in_('A B', { pad: 3, lo: 'a2', hi: 'f4', v: 0.76 }) },
      { i: 'frauenchor', from: 3, vol: -4.5, hall: 0.6, A: { pad: 3, lo: 'a4', hi: 'g5', v: 0.7 }, B: 'f5:3 | f5:3 | e5:3 | e5:3 | f5:3 | f5:3 | e5:3 | g#5:3 | a5:3! | b5:3 | c6:3! | a5:3 | bb5:3! | d6:3 | b5:3! | g#5:3' },
      { i: 'streicher', from: 3, vol: -6, hall: 0.45, A: { l: 'a4:2 c5:1 | e5:3 | d5:2 c5:1 | a4:3 | c5:2 e5:1 | g5:3 | f5:1 e5 d5 | b4:3 | a4:2 c5:1 | e5:2 a5:1 | g5:1 f5 c5 | d5:2 f5:1 | f5:1 d5 bb4 | d5:3 | c5:1 b4 g#4 | b4:3', up: 12, v: 0.64 }, B: { pad: 3, lo: 'e4', hi: 'a5', v: 0.66 } },
      { i: 'turmglocke', n: 'Versunkene Glocke', from: 3, vol: -8, hall: 0.7, ...in_('A B', 'a2:3! | r:3 | r:3 | r:3 | r:3 | r:3 | r:3 | e3:3 | a2:3! | r:3 | r:3 | r:3 | bb2:3! | r:3 | e3:3 | r:3') },
    ],
  },
  {
    id: 'ertrunkene', kind: 'boss', name: 'Mutter der Ertrunkenen', about: 'Ein Wiegenlied unter Wasser, das sich wehrt. Frühere Kampfmusik des Archivs, derzeit frei.', bpm: 104, beats: 3, rush: 0.1, key: 'e harmonic', hall: 'gruft', repeats: 0,
    parts: { I: ['Unter der Oberfläche', 4, 'Em | C | Am | B'], A: ['Wiegenlied', 8, 'Em | C | Am | B | Em | G | F | B'], B: ['Die Flut', 8, 'Am | Em | F | C | Am | Em | B | B'] },
    order: 'I A B A B',
    tracks: [
      { i: 'sopran', vol: 1, hall: 0.7, A: 'b4:2! e5:1 | g5:2 e5:1 | c5:1 e5 a5! | f#5:3 | e5:1 g5 b5! | d5:2 b4:1 | a4:1 c5 f5 | d#5:3', B: 'a5:1.5! g5:.5 e5:1 | b4:3 | c5:1 f5 a5! | g5:3 | e5:1 a5 c6! | b5:2 g5:1 | f#5:2 d#5:1 | b4:3' },
      { i: 'celli', vol: -4, hall: 0.4, ...in_('I A B', { p: '0---2-', step: 2, lo: 'e2', v: 0.68 }) },
      { i: 'harfe', vol: -5, pan: -0.3, hall: 0.5, ...in_('I A B', { p: '0 2 3 4 3 2', step: 2, lo: 'e2', v: 0.55 }) },
      { i: 'kriegstrommeln', vol: -4, hall: 0.4, I: { beat: { 36: 'X...........' } }, ...in_('A B', { beat: { 36: 'X.......x...', 37: '....x.....x.' } }) },
      { i: 'stillechor', vol: -8, hall: 0.7, ...in_('I A B', { pad: 3, lo: 'e4', hi: 'b5', v: 0.6 }) },
      { i: 'streicherkurz', from: 2, vol: -6, human: 5, ...in_('A B', { p: '0 0 2 0 3 0 2 0 3 0 2 0', step: 4, lo: 'e2', v: 0.62, gate: 0.8 }) },
      { i: 'maennerchor', from: 2, vol: -4, hall: 0.6, ...in_('A B', { pad: 3, lo: 'e3', hi: 'g4', v: 0.75 }) },
      { i: 'posaunen', from: 3, vol: -5, hall: 0.4, ...in_('A B', { pad: 3, lo: 'b2', hi: 'e4', v: 0.75 }) },
      { i: 'streicher', from: 3, vol: -5, hall: 0.45, A: { l: 'b4:2 e5:1 | g5:2 e5:1 | c5:1 e5 a5 | f#5:3 | e5:1 g5 b5 | d5:2 b4:1 | a4:1 c5 f5 | d#5:3', up: 12, v: 0.62 }, B: { pad: 3, lo: 'e4', hi: 'b5', v: 0.65 } },
      { i: 'turmglocke', from: 3, vol: -8, hall: 0.6, ...in_('A B', 'e3:3 | r:3 | r:3 | b2:3 | e3:3 | r:3 | r:3 | b2:3') },
    ],
  },
  {
    id: 'letzterton', kind: 'boss', name: 'Der letzte Ton', about: 'Endkampf. Das Motiv aus dem Titel, gegen alles, was dagegen steht.', bpm: 132, rush: 0.06, key: 'd aeolian', hall: 'dom', repeats: 0,
    parts: { I: ['Vor dem Thron', 4, 'Dm | Bb | Gm | A7'], A: ['Das Motiv', 8, 'Dm | Bb | C | Am | Dm | Gm | A7 | Dm'], B: ['Weite', 8, 'F | C | Gm | Dm | Bb | F | Gm | A7'], C: ['Asche', 8, 'Dm | Eb | Dm | A | Dm | Eb | Gm | A'] },
    order: 'I A C B A C B',
    tracks: [
      { i: 'streicher', vol: -2, hall: 0.45, pan: -0.1, A: { l: MOTIV, v: 0.78 }, B: { l: WEITE, v: 0.78 }, C: { pad: 3, lo: 'd4', hi: 'a5', v: 0.65 } },
      { i: 'kathedralorgel', vol: -7, hall: 0.5, ...in_('I C', { pad: 3, lo: 'd3', hi: 'd5', v: 0.7 }) },
      { i: 'celli', vol: -5, ...in_('I A B C', { p: '0---0-2-', step: 2, lo: 'd2', v: 0.7 }) },
      { i: 'streicherkurz', vol: -7, human: 4, pan: 0.15, ...in_('A B C', { p: '0 0 2 0 3 0 2 0 0 0 2 0 4 3 2 0', step: 4, lo: 'd3', v: 0.6, gate: 0.8 }) },
      { i: 'kriegstrommeln', vol: -3, human: 4, hall: 0.35, I: { beat: { 36: 'X.......x.......', 43: '................................................x...............' } }, ...in_('A B', { beat: STURM }), C: { beat: { 36: 'X..x..x.X..x..x.', 37: '..x..x....x..x..', 39: '......x.......xx' } } },
      { i: 'posaunen', from: 2, vol: -5, hall: 0.4, ...in_('A B', { pad: 3, lo: 'a2', hi: 'f4', v: 0.75 }), C: 'd3:1.5! d3:.5 f3:1 d3 | eb3:3 bb2:1 | d3:1.5! d3:.5 a3:1 f3 | e3:4 | d3:1.5! d3:.5 f3:1 a3 | bb3:3 g3:1 | g3:2 bb3 | a3:4!' },
      { i: 'waldhorn', from: 2, vol: -4, hall: 0.45, A: { l: MOTIV, up: -12, v: 0.75 }, B: { l: WEITE, up: -12, v: 0.75 } },
      { i: 'frauenchor', from: 2, vol: -5, hall: 0.6, ...in_('A B C', { pad: 3, lo: 'a4', hi: 'g5', v: 0.7 }) },
      { i: 'maennerchor', from: 3, vol: -4, hall: 0.55, ...in_('A B C', { pad: 3, lo: 'd3', hi: 'g4', v: 0.8 }) },
      { i: 'trompeten', from: 3, vol: -4, hall: 0.4, A: { l: MOTIV, v: 0.75 }, B: { l: WEITE, v: 0.75 }, C: 'r:2 a4:.5 d5 a5:1! | g5:1 bb5 eb5:2 | r:2 a4:.5 d5 f5:1! | e5:2 c#5 | r:2 a4:.5 d5 a5:1! | bb5:2 g5 | g5:1 bb5 d6:2 | c#6:4!' },
      { i: 'turmglocke', from: 3, vol: -6, hall: 0.6, ...in_('A B C', 'd3:4! | r:4 | r:4 | r:4 | d3:4! | r:4 | r:4 | a2:4!') },
    ],
  },
];

const ruf = (id, name, about, o) => ({ kind: 'signal', repeats: 1, hall: 'dom', id, name, about, ...o });
const SCHLAG = 'X...............................................';
export const SIGNALE = [
  ruf('ruf-boss', 'Signal: Ein Großer erwacht', 'Wenn ein Boss die Bühne betritt.', {
    bpm: 88, key: 'd phrygian', parts: { A: ['Ruf', 3, 'Dm | Eb | Dm'] }, order: 'A', tracks: [
      { i: 'kriegshorn', vol: 2, A: 'd2+a2:3.5! r:.5 | eb2+bb2:3.5! r:.5 | d2+d3:4!' },
      { i: 'kriegstrommeln', vol: 2, A: { beat: { 47: SCHLAG, 43: '................x...............................', 46: '................................X...............', 36: 'X.......x.......X.......x...x...X...............' } } },
      { i: 'maennerchor', vol: -2, A: 'r:2 d3+a3:2 | eb3+g3+bb3:4 | d3+a3+d4:4!' },
      { i: 'streicherkurz', vol: -3, A: 'r:4 | eb4:.25 eb4 eb4 eb4 eb4 eb4 eb4 eb4 g4 g4 g4 g4 bb4 bb4 bb4 bb4! | d5:1!' },
    ],
  }),
  ruf('ruf-sieg', 'Signal: Gefallen', 'Wenn ein Boss besiegt ist: das Motiv, endlich in Dur.', {
    bpm: 84, key: 'd major', parts: { A: ['Sieg', 5, 'D | G | A | D | D'] }, order: 'A', tracks: [
      { i: 'trompeten', vol: -1, A: 'd5:1! a5:2! g5:.5 f#5 | g5:1.5 a5:.5 b5:2 | a5:1.5 b5:.5 c#6:2 | d6:4! | r:4' },
      { i: 'waldhorn', vol: -2, A: 'd4:2 f#4 | g4:2 b4 | a4:2 e4 | f#4:4' },
      { i: 'streicher', vol: -5, A: { pad: 3, lo: 'd4', hi: 'a5', v: 0.7 } },
      { i: 'celli', vol: -3, A: { p: '0-------', step: 2, lo: 'd2', v: 0.7 } },
      { i: 'frauenchor', vol: -4, A: 'r:4 | d5:4 | e5:4 | f#5:4 | ~:3' },
      { i: 'pauken', vol: -4, A: 'd3:1! r:3 | r:4 | a2:.25 a2 a2 a2 a2 a2 a2 a2 a2 a2 a2 a2 a2 a2 a2 a2! | d3:4!' },
      { i: 'roehrenglocken', vol: -6, A: 'r:4 | r:4 | r:4 | d5:4!' },
      { i: 'kriegstrommeln', vol: -5, A: { beat: { 45: '....................................x...........................................', 44: '................................................x...............................' } } },
    ],
  }),
  ruf('ruf-tod', 'Signal: Erloschen', 'Wenn der Held fällt.', {
    bpm: 60, key: 'd aeolian', parts: { A: ['Fall', 3, 'Dm | Bb | Dm'] }, order: 'A', tracks: [
      { i: 'cello', vol: 2, A: 'a3:1.5! g3:.5 f3:1 e3 | f3:1 d3 bb2:2 | a2:4' },
      { i: 'stillechor', vol: -3, A: 'a4+d5:4 | bb4+d5:4 | a4+d5:4' },
      { i: 'turmglocke', vol: -2, A: 'd3:4! | r:4 | d3:4' },
      { i: 'kriegstrommeln', vol: -2, A: { beat: { 47: SCHLAG } } },
    ],
  }),
  ruf('ruf-quest', 'Signal: Ein Faden schließt sich', 'Wenn eine Geschichte zu Ende geht.', {
    bpm: 96, key: 'd major', hall: 'halle', parts: { A: ['Geschafft', 2, 'D | D'] }, order: 'A', tracks: [
      { i: 'holzfloete', vol: 2, A: 'a4:.5 d5 f#5 a5:1.5! g5:.5 f#5 | a5:3' },
      { i: 'harfe', vol: 0, A: 'd3:.25 a3 d4 f#4 a4 d5 f#5 a5 d6:2 | d3+a3+d4+f#4:3' },
      { i: 'streicher', vol: -5, A: 'f#4+a4+d5:4 | ~:3' },
      { i: 'glockenspiel', vol: -7, A: 'r:2 d6:.5 f#6 a6:1 | r:4' },
    ],
  }),
  ruf('ruf-schwere', 'Signal: Die Glut steigt', 'Neuer Schwierigkeitsgrad.', {
    bpm: 80, key: 'd aeolian', parts: { A: ['Glut', 3, 'Dm | Gm | Dm'] }, order: 'A', tracks: [
      { i: 'posaunen', vol: 1, A: 'd3+a3:3! c3+g3:1 | bb2+g3:2 c3+g3:2 | d3+a3+d4:4!' },
      { i: 'turmglocke', vol: -1, A: 'd3:4! | r:4 | d3:4!' },
      { i: 'maennerchor', vol: -2, A: 'd3+a3:4 | d3+g3+bb3:4 | d3+a3+d4:4' },
      { i: 'kriegstrommeln', vol: -1, A: { beat: { 36: 'X.......x.......X.......x...x...X...............' } } },
    ],
  }),
];
