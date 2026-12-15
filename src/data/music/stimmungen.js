// Stücke nach Stimmung: ruhig, sentimental, mystisch, psychedelisch, sanft, bedrohlich. Je zwei Songs, die auf jeder
// Stufe eine Schicht dazunehmen: 0 Ruhe trägt Melodie und Grund, 1 Spannung bringt Gegenstimme und Bewegung,
// 2 Kampf Trommeln und Antrieb, 3 Höhepunkt Chor, Blech oder Orgel. Kurzschrift: audio/score/song.js (build).
import { in_ } from './lagen.js';

/** Die Stimmungen, wie das Audio-Studio sie gruppiert (Feld mood im Song). */
export const MOODS = { ruhig: 'Ruhig', sentimental: 'Sentimental', mystisch: 'Mystisch', psychedelisch: 'Psychedelisch', sanft: 'Sanft', bedrohlich: 'Bedrohlich', episch: 'Episch' };

// ---------------------------------------------------------------------------------------------- ruhig
const STILL_A = 'c5:2 a4:1 f4 | g4:1.5 a4:.5 c5:2 | d5:1 c5 a4 f4 | bb4:3 a4:1 | c5:2 f5:1 e5 | e5:1.5 d5:.5 c5:2 | d5:1 bb4 g4 bb4 | c5:4';
const STILL_B = 'd5:2 f5:1 e5 | c5:3 a4:1 | bb4:1 d5 f5 d5 | c5:4 | bb4:2 d5:1 g5 | f5:1.5 e5:.5 d5:2 | d5:1 c5 bb4 c5 | a4:4';
const STILL_C = 'f5:3 d5:1 | c5:2 a4 | g4:1 a4 c5 e5 | d5:4 | d5:2 bb4:1 d5 | c5:1.5 a4:.5 f4:2 | g4:1 bb4 d5 c5 | c5:4';

const MOOS_A = 'b4:1 d5 g5 | f#5:2 d5:1 | e5:1.5 d5:.5 b4:1 | c5:3 | b4:1 g4 b4 | c5:1 e5 a4 | a4:1.5 b4:.5 c5:1 | b4:3';
const MOOS_B = 'e5:2 g5:1 | d5:2 b4:1 | c5:1 e5 a5 | g5:3 | e5:1 g5 c6 | b5:2 g5:1 | a5:1 f#5 d5 | g5:3';

// ---------------------------------------------------------------------------------------------- sentimental
const BRIEF_A = 'b4:1.5 c5:.5 b4:1 g4 | e5:3 d5:1 | d5:1.5 b4:.5 g4:2 | a4:4 | c5:1.5 b4:.5 a4:1 e4 | g4:2 b4 | e5:1 d5 c5 b4 | b4:3 r:1';
const BRIEF_C = 'g5:2 e5:1 b4 | c5:3 e5:1 | d5:2 b4:1 g4 | f#4:4 | a4:1 c5 e5 a5 | g5:2 b4 | c5:1 e5 d5 c5 | b4:4';

const HEIM_A = 'f#5:2 e5:1 | e5:1.5 d5:.5 c#5:1 | d5:1 f#5 b5 | a5:3 | b5:1 a5 g5 | f#5:2 d5:1 | e5:1 g5 f#5 | e5:3';
const HEIM_C = 'd5:1 g5 b5 | a5:2 c#5:1 | c#5:1 f#5 a5 | f#5:3 | g5:1 b5 d6 | c#6:2 e5:1 | f#5:1.5 e5:.5 d5:1 | d5:3';

// ---------------------------------------------------------------------------------------------- mystisch
const RUNE_A = 'e4:3 f4:1 | a4:2 g4:1 f4 | g4:1.5 b4:.5 d5:2 | b4:4 | c5:2 b4:1 a4 | a4:1.5 g4:.5 f4:2 | f4:1 e4 d4 f4 | e4:4';
const RUNE_B = 'a4:2 c5:1 e5 | d5:2 b4 | c5:1.5 a4:.5 f4:2 | g4:4 | f4:1 a4 d5:2 | c5:2 a4 | b4:1 d5 g5:2 | e5:4';

const ORAKEL_A = 'f#5:2 e5:1 c#5:2 | d5:3 a4:2 | b4:1 c#5 e5:2 g#5:1 | e#5:5 | f#5:2 a5:1 g#5:2 | f#5:2 d5:1 b4:2 | d5:1 c#5 b4 a4 b4 | c#5:5';
const ORAKEL_B = 'd5:2 f#5:1 b5:2 | a5:3 f#5:2 | f#5:1 a5 d6:2 c#6:1 | b5:5 | b5:2 d6:1 f#5:2 | a5:2 f#5:1 c#5:2 | b4:1 d5 g5:2 f#5:1 | e#5:5';

// ---------------------------------------------------------------------------------------------- psychedelisch
const PILZ_A = 'f#5:1 a5 g#5 e5:2 b4:2 | d5:1 e5 g#5:3 b5:2 | a5:1 f#5 c#6:2 a5 f#5:1 | g#5:5 e5:2 | f#5:1 b5:2 a5:1 f#5 d5:2 | g#5:3 e5:2 d5 | d5:1 g5 b5:3 a5:2 | a5:7';
const PILZ_B = 'c5:2 e5 g#5:3 | a#5:2 f#5 d5:3 | e5:1 g#5 c6:5 | d6:7 | e5:2 g#5 c6:3 | a#5:2 f#5:3 d5:2 | g#5:1 e5 c5:3 e5:2 | e5:7';
const PILZ_C = 'b5:2 d6:1 b5 g5:3 | a5:2 c#6:1 a5 e5:3 | f#5:1 a5 c#6:2 a5 f#5:1 | d5:7 | g5:2 b5:1 d6 b5:3 | c#6:2 a5:1 e5 c#5:3 | g#5:1 b5 e6:3 g#5:2 | e5:7';

const NETZ_A = 'b4:1 c5 d#5 f#5 | g5:2 f#5:1 e5 | d#5:1.5 c5:.5 b4:2 | a4:1 c5 e5:2 | b4:.5 c5 d#5 f#5 b5:2! | a5:1 g5 e5 c5 | d5:1 f#5 e5 c5 | b4:4';
const NETZ_B = 'e5:2 g5:1 b5 | a5:2 f#5 | e5:1 g5 c6:2 | b5:3 d#5:1 | e5:2 g5:1 b5 | d6:2 a5 | g5:1 e5 c5 e5 | d#5:4';

// ---------------------------------------------------------------------------------------------- sanft
const WIEGE_A = 'a5:2 c6:1 | a5:2 f5:1 | g5:1 f5 d5 | e5:3 | f5:1 a5 c6 | e5:2 a5:1 | g5:1.5 f5:.5 e5:1 | f5:3';
const WIEGE_B = 'd5:2 f5:1 | c5:2 a4:1 | bb4:1 d5 g5 | e5:3 | f5:1 d5 bb4 | a4:2 c5:1 | bb4:1 g4 e4 | f4:3';

const REGEN_A = 'c#5:1 e5 a5:2 | g#5:1.5 e5:.5 b4:2 | c#5:1 e5 f#5 a5 | f#5:4 | e5:1 a5 c#6:2 | b5:1.5 g#5:.5 e5:2 | f#5:1 e5 d5 f#5 | e5:4';
const REGEN_B = 'f#5:2 a5:1 f#5 | e5:2 c#5 | d5:1 f#5 b5:2 | a5:4 | f#5:1 d5 a4 d5 | c#5:1.5 e5:.5 a5:2 | b5:1 a5 f#5 d5 | e5:4';
const REGEN_C = 'a5:2 c#6:1 a5 | f#5:2 d5 | e5:1 a5 c#6:2 | b5:4 | a5:1 f#5 c#5 f#5 | a5:1.5 f#5:.5 d5:2 | e5:1 g#5 b5 g#5 | e5:4';

// ---------------------------------------------------------------------------------------------- bedrohlich
const SCHATTEN_A = 'd4:3 eb4:1 | d4:2 r:2 | a3:1 c4 eb4 d4 | c4:4 | d4:3 f4:1 | eb4:2 g4 | f4:1 d4 bb3 c4 | d4:4';
const SCHATTEN_B = 'g3:2 bb3:1 d4 | eb4:3 d4:1 | c4:2 eb4:1 g4 | f4:2 d4 | bb3:1 d4 g4:2 | g4:1.5 f4:.5 eb4:2 | eb4:1 c4 a3 c4 | d4:4';
const SCHATTEN_C = 'd4:2 eb4 | f4:3 eb4:1 | g4:2 f4 | eb4:4 | c4:2 eb4 | g4:3 f4:1 | eb4:1 d4 c4 bb3 | d4:4';

const HEER_A = 'c4:2 eb4:1 g4 | ab4:3 g4:1 | f4:1.5 eb4:.5 c4:2 | b3:4 | c4:1 g4 c5:2 | ab4:2 f4 | db4:1 f4 ab4 f4 | g4:4';
const HEER_B = 'c4:1 eb4 g4 c4 | eb4:1 gb4 bb4 eb4 | f#4:1 a4 c#4 f#4 | a4:2 e4 | c4:1 eb4 g4 c5 | bb4:2 gb4 | ab4:1 c4 eb4 ab4 | g4:4';
const HEER_C = 'f4:2 ab4:1 c5 | c5:3 g4:1 | ab4:2 f4 | eb4:4 | f4:1 ab4 c5 f5 | eb5:2 c5 | d5:1 ab4 f4 d4 | g4:4';

export const STIMMUNGEN = [
  // ============================================================================================ ruhig
  {
    id: 'stillwasser', mood: 'ruhig', name: 'Stilles Wasser', about: 'Ruhig. Ein See am Morgen: Waldflöte und Harfe, im Kampf kommen Laute und Trommel, am Ende Frauenchor und Horn.', bpm: 68, key: 'f major', hall: 'feld', repeats: 2,
    parts: { I: ['Morgen', 4, 'F | C/E | Dm | Bb'], A: ['Am Ufer', 8, 'F | C | Dm | Bb | F | C | Bb | C'], B: ['Schilf', 8, 'Dm | Am | Bb | F | Gm | Dm | Bb C | F'], C: ['Weite', 8, 'Bb | F | C | Dm | Bb | F | Gm | C'], Z: ['Abendlicht', 4, 'Bb | C | F | F'] },
    order: 'I A B A C B Z',
    tracks: [
      { i: 'holzfloete', n: 'Flöte am See', hall: 0.5, pan: 0.1, A: STILL_A, C: STILL_C, Z: "a4:2 bb4:1 d5 | c5:2 e5 | f5:4' | ~:4" },
      { i: 'altfloete', n: 'Zweite Flöte', hall: 0.55, pan: -0.1, vol: -1, B: STILL_B },
      { i: 'harfe', vol: -4, pan: -0.3, hall: 0.45, human: 12, ...in_('I A B C', { p: '0 2 3 4 5 4 3 2', step: 2, lo: 'f2', v: 0.45 }), Z: { p: '0 2 3 4 5 - - -', step: 2, lo: 'f2', v: 0.4 } },
      { i: 'celli', vol: -9, hall: 0.4, ...in_('A B C Z', { p: '0-------', step: 2, lo: 'c2', v: 0.5 }) },
      { i: 'streicher', vol: -12, hall: 0.5, ...in_('A B C Z', { pad: 3, lo: 'a3', hi: 'e5', v: 0.55 }) },
      { i: 'glasharfe', vol: -14, hall: 0.7, ...in_('I Z', { pad: 2, lo: 'f5', hi: 'e6', v: 0.45 }) },
      { i: 'zungenspiel', n: 'Wellen', from: 1, vol: -10, pan: 0.4, hall: 0.5, echo: 0.3, ...in_('A B C', { p: '. 4 . 5 . 4 . 6', step: 2, lo: 'f3', v: 0.45 }) },
      { i: 'cello', n: 'Gegenstimme', from: 1, vol: -4, pan: 0.2, hall: 0.4, A: 'a3:4 | g3:4 | f3:4 | d3:4 | a3:4 | g3:4 | f3:2 g3 | e3:4', C: 'd4:4 | c4:4 | g3:4 | a3:4 | d4:4 | c4:4 | bb3:4 | g3:4' },
      { i: 'laute', n: 'Laute, Kampf', from: 2, vol: -6, pan: -0.15, hall: 0.3, ...in_('A B C', { p: '0 . 3 2 4 . 3 2', step: 2, lo: 'f2', v: 0.55 }) },
      { i: 'rahmentrommeln', n: 'Trommel, Kampf', from: 2, vol: -10, ...in_('A B C', { beat: { 36: 'x.......o.......', 41: '....o.......o...', 42: 'o.o.o.o.o.o.o.o.' } }) },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -10, hall: 0.6, ...in_('A B C Z', { pad: 3, lo: 'a4', hi: 'f5', v: 0.6 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -6, hall: 0.5, A: { l: STILL_A, up: -12, v: 0.62 }, C: { l: STILL_C, up: -12, v: 0.62 } },
    ],
  },
  {
    id: 'moosbank', mood: 'ruhig', name: 'Auf der Moosbank', about: 'Ruhig. Rast auf einer Lichtung im Dreiertakt: Rohrflöte, Laute und Okarina, später Hackbrett, Walzertrommel und Horn.', bpm: 76, beats: 3, key: 'g major', hall: 'kammer', repeats: 2,
    parts: { I: ['Lichtung', 4, 'G | Em | C | D'], A: ['Rast', 8, 'G | D/F# | Em | C | G | Am | D | G'], B: ['Wolken', 8, 'C | G | Am | Em | C | G | Am D | G'], C: ['Bach', 8, 'Em | C | G | D | Em | C | Am | D'], Z: ['Weiter', 4, 'C | D | G | G'] },
    order: 'I A B C A B Z',
    tracks: [
      { i: 'panfloete', n: 'Rohrflöte', hall: 0.45, pan: 0.12, A: MOOS_A, Z: "c5:1 e5 g5 | f#5:2 a5:1 | g5:3' | ~:3" },
      { i: 'okarina', hall: 0.55, pan: -0.1, B: MOOS_B },
      { i: 'cello', n: 'Cello am Bach', vol: -1, hall: 0.4, pan: 0.2, C: 'e3:2 g3:1 | c4:2 b3:1 | b3:1 g3 d3 | f#3:3 | g3:1 b3 e4 | e4:2 c4:1 | c4:1 a3 e3 | f#3:2 a3:1' },
      { i: 'laute', vol: -3, pan: -0.25, hall: 0.3, strum: 8, ...in_('I A B C', { p: '0 2 3 4 3 2', step: 2, lo: 'g2', v: 0.55 }), Z: { p: '0 2 3 4 - -', step: 2, lo: 'g2', v: 0.5 } },
      { i: 'celli', vol: -9, hall: 0.35, ...in_('A B C Z', { p: '0-----', step: 2, lo: 'd2', v: 0.5 }) },
      { i: 'summen', vol: -11, hall: 0.45, ...in_('B C', { pad: 3, lo: 'g3', hi: 'd4', v: 0.55 }) },
      { i: 'hackbrett', n: 'Hackbrett, Unruhe', from: 1, vol: -9, pan: 0.35, hall: 0.35, ...in_('A B C', { p: '. 3 . 4 . 5', step: 2, lo: 'g3', v: 0.45 }) },
      { i: 'altfloete', n: 'Gegenstimme', from: 1, vol: -6, pan: -0.3, hall: 0.5, A: "r:3 | a5:3' | g5:3' | e5:3' | d5:3' | e5:3' | f#5:3' | g5:3'", B: "g5:3' | g5:3' | e5:3' | e5:3' | g5:3' | g5:3' | e5:1.5' f#5' | g5:3'" },
      { i: 'rahmentrommeln', n: 'Walzertrommel', from: 2, vol: -10, ...in_('A B C', { beat: { 36: 'X...........', 37: '....o...x...', 41: '....x...x...' } }) },
      { i: 'pizzicato', n: 'Zupfer, Kampf', from: 2, vol: -9, pan: 0.25, ...in_('A B C', { p: '0 . 2 . 3 .', step: 2, lo: 'g2', v: 0.58 }) },
      { i: 'streicher', n: 'Streicher, Höhepunkt', from: 3, vol: -10, hall: 0.45, ...in_('A B C Z', { pad: 3, lo: 'b3', hi: 'g5', v: 0.6 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -6, hall: 0.45, A: { l: MOOS_A, up: -12, v: 0.62 }, B: { l: MOOS_B, up: -12, v: 0.62 } },
    ],
  },

  // ============================================================================================ sentimental
  {
    id: 'briefe', mood: 'sentimental', name: 'Briefe, die nie ankamen', about: 'Sentimental. Filzklavier und Cello erinnern sich, die Fiedel sagt, was keiner schrieb. Oben singt eine einzelne Stimme.', bpm: 64, key: 'e aeolian', hall: 'kammer', vol: 1, repeats: 1,
    parts: { I: ['Schublade', 4, 'Em | Cmaj7 | Am7 | B7'], A: ['Erste Zeilen', 8, 'Em | C | G | D | Am | Em | C | B7'], B: ['Erinnerung', 8, 'C | G | D | Em | Am | G | C | D'], C: ['Was ich sagen wollte', 8, 'Em | C | G | D/F# | Am | Em/G | C | B7'], Z: ['Siegel', 4, 'Am | B7 | Em | Em'] },
    order: 'I A B A C B Z',
    tracks: [
      { i: 'filzklavier', n: 'Klavier, Melodie', hall: 0.4, human: 16, A: BRIEF_A, Z: "c5:2 a4 | f#4:2 d#4 | e4:4' | ~:4" },
      { i: 'filzklavier', n: 'Klavier, Begleitung', vol: -4, hall: 0.4, human: 16, ...in_('I A B C', { p: '0 2 3 4 5 4 3 2', step: 2, lo: 'e2', v: 0.4 }), Z: { p: '0 2 3 4 5 - - -', step: 2, lo: 'e2', v: 0.38 } },
      { i: 'cello', vol: 0, hall: 0.4, pan: 0.2, B: 'e4:2 g4:1 e4 | d4:3 b3:1 | a3:1 d4 f#4 a4 | g4:4 | e4:1.5 c4:.5 a3:2 | b3:2 d4 | e4:1 g4 e4 c4 | d4:4' },
      { i: 'fiedel', hall: 0.45, pan: -0.2, vol: -1, C: BRIEF_C },
      { i: 'celli', vol: -11, hall: 0.4, ...in_('A B C', { p: '0-------', step: 2, lo: 'c2', v: 0.5 }) },
      { i: 'streicher', n: 'Streicher, Unruhe', from: 1, vol: -12, hall: 0.5, ...in_('A B C Z', { pad: 3, lo: 'g3', hi: 'd5', v: 0.55 }) },
      { i: 'celesta', n: 'Nachklang', from: 1, vol: -11, pan: 0.4, hall: 0.65, echo: 0.45, ...in_('I A B C', { p: '. . . . . . 7 .  . . 9 . . . . .', step: 2, lo: 'e3', v: 0.42 }) },
      { i: 'harfe', n: 'Harfe, Kampf', from: 2, vol: -8, pan: -0.35, hall: 0.45, ...in_('A B C', { p: '0 1 2 3 4 5 6 5 4 3 2 1 2 3 4 3', step: 4, lo: 'e2', v: 0.4 }) },
      { i: 'kleinzeug', n: 'Herzschlag', from: 2, vol: -8, hall: 0.3, ...in_('A B C', { beat: { 44: 'X..x............' } }) },
      { i: 'rahmentrommeln', n: 'Tiefe Trommel', from: 2, vol: -12, ...in_('A B C', { beat: { 36: 'x.......x.......', 38: '....o.......o...' } }) },
      { i: 'sopran', n: 'Stimme, Höhepunkt', from: 3, vol: -5, hall: 0.6, A: { l: BRIEF_A, v: 0.62 }, C: { l: BRIEF_C, v: 0.58 } },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -11, hall: 0.65, ...in_('A B C Z', { pad: 3, lo: 'g4', hi: 'e5', v: 0.58 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -7, hall: 0.5, C: 'e4:4 | e4:4 | d4:4 | d4:4 | c4:4 | b3:4 | c4:4 | b3:4' },
    ],
  },
  {
    id: 'heimweh', mood: 'sentimental', name: 'Heimweh nach Hallstein', about: 'Sentimental. Ein Walzer aus der Ferne: Fiedel über Harmonium und Laute, das alte Rohr klagt, am Ende läuten Glocken.', bpm: 84, beats: 3, key: 'd major', hall: 'kammer', repeats: 2,
    parts: { I: ['Fernes Fenster', 4, 'D | Bm | G | A'], A: ['Wie es war', 8, 'D | A/C# | Bm | F#m | G | D | Em | A'], B: ['Die alte Weise', 8, 'Bm | G | D | A | Bm | G | Em | F#'], C: ['Wiedersehen', 8, 'G | A | F#m | Bm | G | A | D | D'], Z: ['Nachts', 4, 'G | A | D | D'] },
    order: 'I A B C A C Z',
    tracks: [
      { i: 'fiedel', hall: 0.4, pan: 0.15, A: HEIM_A, C: HEIM_C, Z: "b4:1 d5 g5 | e5:2 c#5:1 | d5:3' | ~:3" },
      { i: 'hirtenhorn', n: 'Altes Rohr', vol: -1, hall: 0.45, pan: -0.15, B: 'b4:2 d5:1 | g4:2 b4:1 | a4:1 f#4 d4 | e4:3 | f#4:1 b4 d5 | e5:2 d5:1 | b4:1 g4 e4 | f#4:3' },
      { i: 'harmonium', vol: -11, hall: 0.4, ...in_('I A B C Z', { pad: 3, lo: 'a3', hi: 'f#5', v: 0.55 }) },
      { i: 'laute', vol: -3, pan: -0.25, hall: 0.3, strum: 8, ...in_('I A B C', { p: '0 2 3 4 3 2', step: 2, lo: 'd2', v: 0.55 }), Z: { p: '0 2 3 4 - -', step: 2, lo: 'd2', v: 0.48 } },
      { i: 'celli', vol: -9, hall: 0.35, ...in_('A B C Z', { p: '0-----', step: 2, lo: 'd2', v: 0.52 }) },
      { i: 'cister', n: 'Cister, Unruhe', from: 1, vol: -10, pan: 0.35, strum: 12, hall: 0.3, ...in_('A B C', { p: '. . x . x .', step: 2, lo: 'd3', v: 0.5 }) },
      { i: 'cello', n: 'Gegenstimme', from: 1, vol: -4, hall: 0.4, pan: 0.2, A: "d4:3' | c#4:3' | b3:3' | a3:3' | b3:3' | a3:3' | g3:3' | a3:3'", C: 'b3:3 | c#4:3 | a3:3 | f#3:3 | b3:3 | c#4:3 | d4:3 | ~:3' },
      { i: 'rahmentrommeln', n: 'Walzertrommel', from: 2, vol: -10, ...in_('A B C', { beat: { 36: 'X...........', 37: '....o...x...', 41: '....x...x...' } }) },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -9, pan: -0.2, human: 5, ...in_('A B C', { p: '0 . x . x .', step: 2, lo: 'd3', v: 0.58, gate: 0.8 }) },
      { i: 'streicher', n: 'Streicher, Höhepunkt', from: 3, vol: -10, hall: 0.5, ...in_('A B C Z', { pad: 3, lo: 'd4', hi: 'a5', v: 0.6 }) },
      { i: 'holzfloete', n: 'Flöte, Höhepunkt', from: 3, vol: -5, hall: 0.45, pan: -0.1, A: { l: HEIM_A, v: 0.62 }, C: { l: HEIM_C, v: 0.62 } },
      { i: 'roehrenglocken', n: 'Glocken, Höhepunkt', from: 3, vol: -12, hall: 0.6, C: "d5:3' | r:3 | a4:3' | r:3 | d5:3' | r:3 | a4:3' | d5:3'" },
    ],
  },

  // ============================================================================================ mystisch
  {
    id: 'runenkreis', mood: 'mystisch', name: 'Der Runenkreis', about: 'Mystisch. Steine im Mondlicht, phrygisch: tiefe Flöte, Psalter und Glas, eine Stimme ohne Worte, am Ende die große Orgel.', bpm: 70, key: 'e phrygian', hall: 'gruft', repeats: 2,
    parts: { I: ['Steinkreis', 4, 'Em | F | Em | Dm'], A: ['Die Zeichen', 8, 'Em | F | G | Em | Am | F | Dm | Em'], B: ['Unter dem Mond', 8, 'Am | G | F | Em | Dm | F | G | Em'], C: ['Die Anrufung', 8, 'Em | Em | F | F | G | Am | F | Em'], Z: ['Verglimmen', 4, 'Dm | F | Em | Em'] },
    order: 'I A B C A B Z',
    tracks: [
      { i: 'bassfloete', hall: 0.6, pan: 0.1, A: RUNE_A, Z: "d4:2 f4 | a4:2 c5 | b4:4' | ~:4" },
      { i: 'sopran', n: 'Stimme ohne Worte', vol: -2, hall: 0.65, pan: -0.1, B: RUNE_B },
      { i: 'maennerchor', n: 'Anrufung', vol: -3, hall: 0.6, C: 'e3:2 g3 | b3:4 | a3:2 c4 | f3:4 | g3:2 b3 | c4:2 a3 | a3:2 f3 | e3:4' },
      { i: 'psalter', vol: -7, pan: -0.35, hall: 0.55, echo: 0.3, ...in_('I A B C Z', { p: '1 . 3 . 4 . 3 .', step: 2, lo: 'e3', v: 0.42 }) },
      { i: 'glasharfe', vol: -13, hall: 0.7, ...in_('I A B C Z', { pad: 2, lo: 'e5', hi: 'd6', v: 0.45 }) },
      { i: 'celli', n: 'Grundton', vol: -9, hall: 0.4, ...in_('A B C Z', { p: '0-------', step: 2, lo: 'c2', v: 0.5 }) },
      { i: 'klangschale', vol: -7, hall: 0.65, I: "e3:4' | r:4 | e3:4' | r:4", C: "e3:4' | r:4 | r:4 | r:4 | e3:4' | r:4 | r:4 | r:4", Z: "r:4 | r:4 | e3:4' | r:4" },
      { i: 'zungenspiel', n: 'Zeichen, Unruhe', from: 1, vol: -10, pan: 0.4, hall: 0.5, echo: 0.4, ...in_('A B C', { p: '0 4 2 5 3 6 4 5', step: 2, lo: 'e3', v: 0.42 }) },
      { i: 'kleinzeug', n: 'Wind und Regen', from: 1, vol: -14, hall: 0.6, ...in_('I A B C', { beat: { 42: 'x...............................', 43: '................o...............' } }) },
      { i: 'rahmentrommeln', n: 'Ritualtrommel', from: 2, vol: -9, ...in_('A B C', { beat: { 36: 'X.......x..x....', 37: '....x.......x...', 40: '..o...o...o...o.' } }) },
      { i: 'drehleier', n: 'Drehleier, Kampf', from: 2, vol: -10, pan: 0.25, hall: 0.4, ...in_('A B C', { pad: 2, lo: 'e3', hi: 'b3', v: 0.58 }) },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -12, hall: 0.6, ...in_('A B C Z', { pad: 4, lo: 'e2', hi: 'e4', v: 0.6 }) },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -10, hall: 0.65, ...in_('A B C', { pad: 3, lo: 'e4', hi: 'b5', v: 0.58 }) },
      { i: 'turmglocke', n: 'Glocke, Höhepunkt', from: 3, vol: -9, hall: 0.6, ...in_('A C', { l: "e3:4! | r:4 | r:4 | r:4 | e3:4! | r:4 | f3:4' | r:4" }) },
    ],
  },
  {
    id: 'nebelorakel', mood: 'mystisch', name: 'Das Orakel im Nebel', about: 'Mystisch. Im Fünfertakt fragt die Schlüsselfidel, die Okarina antwortet. Holz und Knochen klappern, oben schweben Orgel und Chor.', bpm: 80, beats: 5, key: 'f# harmonic', hall: 'halle', repeats: 2,
    parts: { I: ['Rauch', 4, 'F#m | D | Bm | C#'], A: ['Die Frage', 8, 'F#m | D | E | C# | F#m | Bm | D | C#'], B: ['Die Antwort', 8, 'Bm | F#m | D | E | Bm | F#m | G | C#'], Z: ['Schweigen', 4, 'D | C# | F#m | F#m'] },
    order: 'I A B A B Z',
    tracks: [
      { i: 'schluesselfidel', n: 'Die Frage', hall: 0.5, pan: 0.12, A: ORAKEL_A, Z: "a5:3 f#5:2 | g#5:3 e#5:2 | f#5:5' | ~:5" },
      { i: 'okarina', n: 'Die Antwort', hall: 0.6, pan: -0.12, B: ORAKEL_B },
      { i: 'harfe', vol: -5, pan: -0.3, hall: 0.5, human: 12, ...in_('I A B Z', { p: '0 . 2 . 3 4 . 3 2 .', step: 2, lo: 'f#2', v: 0.45 }) },
      { i: 'celli', vol: -9, hall: 0.4, ...in_('I A B Z', { p: '0---------', step: 2, lo: 'd2', v: 0.5 }) },
      { i: 'stillechor', vol: -11, hall: 0.65, ...in_('A B Z', { pad: 3, lo: 'c#4', hi: 'a5', v: 0.52 }) },
      { i: 'klangschale', vol: -7, hall: 0.65, I: "f#3:5' | r:5 | b2:5' | r:5", Z: "r:5 | r:5 | f#3:5' | r:5" },
      { i: 'holzspiel', n: 'Holzspiel, Unruhe', from: 1, vol: -7, pan: 0.35, human: 4, hall: 0.4, ...in_('I A B', { p: '1 . 3 2 . 4 . 3 2 .', step: 2, lo: 'f#3', v: 0.5 }) },
      { i: 'cello', n: 'Gegenstimme', from: 1, vol: -4, pan: 0.2, hall: 0.45, B: "d4:5' | c#4:5' | a3:5' | b3:5' | d4:5' | c#4:5' | b3:5' | g#3:5'" },
      { i: 'kleinzeug', n: 'Holz und Knochen', from: 2, vol: -9, hall: 0.4, ...in_('A B', { beat: { 37: 'x.....o.....x.....o.', 38: '...o.....o.....o..o.', 39: '..........x.........' } }) },
      { i: 'rahmentrommeln', n: 'Trommel, Kampf', from: 2, vol: -9, ...in_('A B', { beat: { 36: 'X.....x.....X.......', 41: '..o.o...o.o...o.o.o.' } }) },
      { i: 'pizzicato', n: 'Zupfer, Kampf', from: 2, vol: -9, pan: -0.25, ...in_('A B', { p: '0 . 2 . 3 . 2 . 4 .', step: 2, lo: 'f#2', v: 0.58 }) },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -12, hall: 0.6, ...in_('A B Z', { pad: 3, lo: 'c#3', hi: 'a4', v: 0.6 }) },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, hall: 0.6, A: { l: ORAKEL_A, v: 0.6 }, B: { pad: 3, lo: 'f#4', hi: 'b5', v: 0.58 } },
      { i: 'pauken', n: 'Pauken, Höhepunkt', from: 3, vol: -8, A: "f#2:1! r:4 | r:5 | e2:1 r:4 | c#3:1 r:2 c#3:1 c#3 | f#2:1! r:4 | r:5 | d3:1 r:4 | c#3:.5 c#3 c#3 c#3 c#3:3!" },
    ],
  },

  // ============================================================================================ psychedelisch
  {
    id: 'spiegelpilz', mood: 'psychedelisch', name: 'Spiegelpilze', about: 'Psychedelisch. Siebenertakt, lydisch und in Ganztönen: Okarina mit Echo, Glas und Stahlzungen, die sich ineinander drehen.', bpm: 92, beats: 7, key: 'd lydian', hall: 'halle', repeats: 2,
    parts: { I: ['Sporenwolke', 2, 'Dmaj7 | E'], A: ['Farbschlieren', 8, 'D | E | Dmaj7 | E | Bm | E | G | A'], B: ['Ganztontraum', 8, 'Caug | Daug | Caug | Daug | Eaug | Daug | Caug | E'], C: ['Fall nach oben', 8, 'G | A | F#m | Bm | G | A | E | E'], Z: ['Erwachen', 2, 'Dmaj7 | Dmaj7'] },
    order: 'I A B C A B C Z',
    tracks: [
      { i: 'okarina', n: 'Okarina mit Echo', hall: 0.55, echo: 0.5, pan: 0.15, A: PILZ_A, Z: "a5:3 f#5:2 e5 | d5:7'" },
      { i: 'glasharfe', n: 'Glas, Melodie', hall: 0.7, echo: 0.4, pan: -0.15, vol: -2, B: PILZ_B },
      { i: 'fiedel', hall: 0.5, echo: 0.3, pan: 0.1, vol: -2, C: PILZ_C },
      { i: 'zungenspiel', n: 'Stahlzungen', vol: -6, pan: -0.35, hall: 0.5, echo: 0.6, ...in_('I A B C Z', { p: '0 2 4 2 3 5 3 4 6 4 2 1 3 2', step: 2, lo: 'd3', v: 0.45 }) },
      { i: 'harmonium', vol: -12, hall: 0.5, wide: 1, ...in_('A B C Z', { pad: 3, lo: 'a3', hi: 'e5', v: 0.55 }) },
      { i: 'celli', vol: -9, hall: 0.4, ...in_('A B C', { p: '0-------------', step: 2, lo: 'd2', v: 0.5 }) },
      { i: 'celesta', n: 'Funken, Unruhe', from: 1, vol: -10, pan: 0.45, hall: 0.6, echo: 0.6, ...in_('I A B C', { p: '. 7 . . 9 . . 8 . . . 6 . .', step: 2, lo: 'd3', v: 0.42 }) },
      { i: 'cister', n: 'Cister, Unruhe', from: 1, vol: -10, pan: -0.2, strum: 20, hall: 0.35, ...in_('A B C', { p: '0 x . x x . x 0 . x . x x .', step: 2, lo: 'd3', v: 0.48 }) },
      { i: 'holzspiel', n: 'Holzspiel, Kampf', from: 2, vol: -9, pan: 0.3, human: 4, hall: 0.4, ...in_('A B C', { p: '0 0 2 0 3 0 2 0 4 0 3 0 2 3', step: 4, lo: 'd3', v: 0.5 }) },
      { i: 'rahmentrommeln', n: 'Trommel, Kampf', from: 2, vol: -9, ...in_('A B C', { beat: { 36: 'X.......x.......x...........', 38: '....x.......x.......x...x...', 42: 'o.o.o.o.o.o.o.o.o.o.o.o.o.o.' } }) },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -13, hall: 0.6, ...in_('A B C', { pad: 4, lo: 'd2', hi: 'd4', v: 0.58 }) },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -10, hall: 0.6, echo: 0.3, ...in_('A B C Z', { pad: 3, lo: 'a4', hi: 'e5', v: 0.58 }) },
      { i: 'kriegstrommeln', n: 'Becken, Höhepunkt', from: 3, vol: -10, hall: 0.4, ...in_('A B C', { beat: { 44: 'x...........................', 37: '........x.............x.....' } }) },
    ],
  },
  {
    id: 'traumnetz', mood: 'psychedelisch', name: 'Faden im Traumnetz', about: 'Psychedelisch. Ein Summton dreht sich: Drehleier und Leier halten den Grund, Schalmei und Fiedel kreisen darum, Hackbrett im Echo.', bpm: 108, key: 'b phrygianDom', hall: 'halle', repeats: 2,
    parts: { I: ['Summton', 4, 'B | B | C | B'], A: ['Spirale', 8, 'B | C | B | Am | B | C | D C | B'], B: ['Gegenstrom', 8, 'Em | D | C | B | Em | D | C | B7'], C: ['Auflösung', 8, 'G | Am | B | B | G | Am | C | B'], Z: ['Zurück', 4, 'C | C | B | B'] },
    order: 'I A B A C B Z',
    tracks: [
      { i: 'schalmei', hall: 0.45, pan: 0.15, echo: 0.2, A: NETZ_A, Z: "c5:2 e5 | g5:2 e5 | d#5:4' | ~:4" },
      { i: 'fiedel', hall: 0.45, pan: -0.15, echo: 0.2, vol: -1, B: NETZ_B },
      { i: 'holzfloete', hall: 0.5, echo: 0.35, vol: -1, C: 'g5:1.5 a5:.5 b5:2 | a5:1 c6 e5:2 | f#5:1 d#5 b4 d#5 | f#5:4 | g5:1.5 b5:.5 d6:2 | c6:1 a5 e5:2 | e5:1 g5 c6 e5 | d#5:4' },
      { i: 'drehleier', n: 'Summton', vol: -9, hall: 0.4, ...in_('I A B C Z', { pad: 2, lo: 'b3', hi: 'f#4', v: 0.55 }) },
      { i: 'leier', vol: -5, pan: -0.3, hall: 0.35, echo: 0.35, ...in_('I A B C Z', { p: '0 . 0 2 . 0 3 .', step: 2, lo: 'b2', v: 0.52 }) },
      { i: 'celli', vol: -9, hall: 0.35, ...in_('A B C Z', { p: '0-------', step: 2, lo: 'e2', v: 0.52 }) },
      { i: 'hackbrett', n: 'Hackbrett im Echo', from: 1, vol: -10, pan: 0.4, hall: 0.4, echo: 0.45, ...in_('A B C', { p: '0 2 3 4 5 4 3 2 1 2 3 4 5 6 5 4', step: 4, lo: 'b3', v: 0.42 }) },
      { i: 'kleinzeug', n: 'Regenrohr', from: 1, vol: -14, hall: 0.5, ...in_('I A B C', { beat: { 43: 'o...............', 41: '........x.......' } }) },
      { i: 'rahmentrommeln', n: 'Trommel, Kampf', from: 2, vol: -9, ...in_('A B C', { beat: { 36: 'X..x..x.X..x..x.', 38: '....x.......x...', 42: 'oooooooooooooooo' } }) },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -9, pan: -0.2, human: 5, ...in_('A B C', { p: '0 0 2 0 3 0 2 0', step: 4, lo: 'b2', v: 0.6, gate: 0.8 }) },
      { i: 'maennerchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, hall: 0.6, ...in_('A B C Z', { pad: 3, lo: 'b2', hi: 'f#4', v: 0.62 }) },
      { i: 'glockenspiel', n: 'Glockenspiel, Höhepunkt', from: 3, vol: -13, pan: 0.3, hall: 0.5, echo: 0.5, ...in_('A B C', { p: '. 7 . 5 . 8 . 6', step: 2, lo: 'b3', v: 0.42 }) },
      { i: 'posaunen', n: 'Blech, Höhepunkt', from: 3, vol: -10, ...in_('A B C', { pad: 3, lo: 'b2', hi: 'e4', v: 0.7 }) },
    ],
  },

  // ============================================================================================ sanft
  {
    id: 'wiegenlied', mood: 'sanft', name: 'Wiegenlied für Vaelith', about: 'Sanft. Celesta und Harfe im Wiegeschritt, die alte Flöte singt weiter. Erst ganz oben kommen Streicher und Frauenchor.', bpm: 72, beats: 3, key: 'f major', hall: 'kammer', vol: 1, repeats: 1,
    parts: { I: ['Kerze', 4, 'F | Bb | F | C'], A: ['Schlaf', 8, 'F | Dm | Bb | C | F | Am | Bb C | F'], B: ['Traum', 8, 'Bb | F | Gm | C | Bb | F | Gm C | F'], Z: ['Gute Nacht', 4, 'Bb | C | F | F'] },
    order: 'I A B A B Z',
    tracks: [
      { i: 'celesta', hall: 0.55, human: 14, A: WIEGE_A, Z: "d5:1 f5 bb5 | g5:2 e5:1 | f5:3' | ~:3" },
      { i: 'altfloete', hall: 0.55, pan: 0.15, vol: -1, B: WIEGE_B },
      { i: 'harfe', vol: -4, pan: -0.25, hall: 0.45, human: 14, ...in_('I A B', { p: '0 2 3 4 3 2', step: 2, lo: 'f2', v: 0.4 }), Z: { p: '0 2 3 4 - -', step: 2, lo: 'f2', v: 0.36 } },
      { i: 'summen', vol: -11, hall: 0.45, ...in_('A B Z', { pad: 3, lo: 'f3', hi: 'c5', v: 0.52 }) },
      { i: 'celli', vol: -11, hall: 0.4, ...in_('A B Z', { p: '0-----', step: 2, lo: 'c2', v: 0.45 }) },
      { i: 'glockenspiel', n: 'Spieluhr, Unruhe', from: 1, vol: -13, pan: 0.4, hall: 0.55, ...in_('I A B', { p: '. . . . 7 .', step: 2, lo: 'f3', v: 0.35 }) },
      { i: 'cello', n: 'Gegenstimme', from: 1, vol: -5, pan: 0.2, hall: 0.4, B: "f3:3' | a3:3' | bb3:3' | g3:3' | f3:3' | a3:3' | bb3:1.5' c4' | a3:3'", A: "a3:3' | a3:3' | f3:3' | g3:3' | a3:3' | a3:3' | f3:1.5' e3' | f3:3'" },
      { i: 'rahmentrommeln', n: 'Fingertrommel', from: 2, vol: -12, ...in_('A B', { beat: { 39: 'x...o...o...', 44: 'o...........' } }) },
      { i: 'filzklavier', n: 'Klavier, Kampf', from: 2, vol: -9, pan: -0.15, hall: 0.4, human: 14, ...in_('A B', { p: '. 3 4 5 4 3', step: 2, lo: 'f3', v: 0.4 }) },
      { i: 'streicher', n: 'Streicher, Höhepunkt', from: 3, vol: -11, hall: 0.5, ...in_('A B Z', { pad: 3, lo: 'a3', hi: 'f5', v: 0.55 }) },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -10, hall: 0.6, A: { l: WIEGE_A, v: 0.58 }, B: { pad: 3, lo: 'a4', hi: 'f5', v: 0.55 } },
    ],
  },
  {
    id: 'regenbogen', mood: 'sanft', name: 'Nach dem Regen', about: 'Sanft. Licht bricht durch die Wolken: Laute, Waldflöte, Fiedel und Okarina. Im Kampf Hufschlag und Zupfer, ganz oben Horn und Glocken.', bpm: 88, key: 'a major', hall: 'feld', repeats: 2,
    parts: { I: ['Tropfen am Blatt', 4, 'A | E/G# | F#m | D'], A: ['Licht bricht durch', 8, 'A | E | F#m | D | A | E | D | E'], B: ['Pfützen', 8, 'D | A | Bm | F#m | D | A | Bm | E'], C: ['Bogen', 8, 'F#m | D | A | E | F#m | D | E | E'], Z: ['Weiterwandern', 4, 'D | E | A | A'] },
    order: 'I A B C A B Z',
    tracks: [
      { i: 'holzfloete', hall: 0.45, pan: 0.12, A: REGEN_A, Z: "f#5:2 a5 | g#5:2 b5 | a5:4' | ~:4" },
      { i: 'fiedel', hall: 0.4, pan: -0.15, vol: -2, B: REGEN_B },
      { i: 'okarina', hall: 0.55, pan: 0.05, C: REGEN_C },
      { i: 'laute', vol: -3, pan: -0.25, hall: 0.3, ...in_('A B C Z', { p: '0 . 3 2 4 . 3 2', step: 2, lo: 'a2', v: 0.55 }) },
      { i: 'psalter', n: 'Tropfen', vol: -8, pan: 0.35, hall: 0.55, echo: 0.3, I: { p: '0 2 4 5 4 2 3 2', step: 2, lo: 'a3', v: 0.42 } },
      { i: 'celli', vol: -9, hall: 0.35, ...in_('A B C Z', { p: '0---2---', step: 2, lo: 'd2', v: 0.52 }) },
      { i: 'kleinzeug', n: 'Regenrohr', vol: -14, hall: 0.5, to: 1, I: { beat: { 43: 'x...............' } } },
      { i: 'cister', n: 'Cister, Unruhe', from: 1, vol: -10, pan: 0.35, strum: 10, hall: 0.3, ...in_('A B C', { p: '. . x . . x x .', step: 2, lo: 'a3', v: 0.48 }) },
      { i: 'altfloete', n: 'Gegenstimme', from: 1, vol: -6, pan: -0.3, hall: 0.5, C: "c#5:4' | d5:4' | c#5:4' | b4:4' | c#5:4' | d5:4' | b4:4' | g#4:4'", A: "e5:4' | e5:4' | c#5:4' | d5:4' | e5:4' | e5:4' | d5:4' | b4:4'" },
      { i: 'rahmentrommeln', n: 'Hufschlag', from: 2, vol: -10, ...in_('A B C', { beat: { 36: 'X.....x.x.......', 38: '....x.......x...', 42: 'o.o.o.o.o.o.o.o.' } }) },
      { i: 'pizzicato', n: 'Zupfer, Kampf', from: 2, vol: -9, pan: 0.2, ...in_('A B C', { p: '0 . 2 . 3 . 2 .', step: 2, lo: 'a2', v: 0.58 }) },
      { i: 'streicher', n: 'Streicher, Höhepunkt', from: 3, vol: -11, hall: 0.45, ...in_('A B C Z', { pad: 3, lo: 'a3', hi: 'e5', v: 0.6 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -6, hall: 0.45, A: { l: REGEN_A, up: -12, v: 0.62 }, B: { l: REGEN_B, up: -12, v: 0.6 } },
      { i: 'roehrenglocken', n: 'Glocken, Höhepunkt', from: 3, vol: -12, hall: 0.6, C: "a4:4' | r:4 | a4:4' | r:4 | a4:4' | r:4 | e4:4' | r:4" },
    ],
  },

  // ============================================================================================ bedrohlich
  {
    id: 'schatten', mood: 'bedrohlich', name: 'Schatten hinter den Bäumen', about: 'Bedrohlich. Phrygisch und leise: tiefe Flöte, Cello, ein Herzschlag. Dann Kriegshorn, Striche und Trommeln, oben Blech, Chor und Glocke.', bpm: 78, key: 'd phrygian', hall: 'gruft', repeats: 2,
    parts: { I: ['Etwas bewegt sich', 4, 'Dm | Eb | Dm | Dm'], A: ['Lauern', 8, 'Dm | Eb | Dm | Cm | Dm | Eb | Bb | Dm'], B: ['Näher', 8, 'Gm | Eb | Cm | Dm | Gm | Eb | Adim | Dm'], C: ['Es ist da', 8, 'Dm | Dm | Eb | Eb | Cm | Cm | Eb | Dm'], Z: ['Stille davor', 4, 'Eb | Dm | Eb | Dm'] },
    order: 'I A B A C B C Z',
    tracks: [
      { i: 'bassfloete', hall: 0.6, pan: 0.1, A: SCHATTEN_A, Z: "eb4:4 | d4:4 | eb4:4' | d4:4'" },
      { i: 'cello', hall: 0.5, pan: -0.15, B: SCHATTEN_B },
      { i: 'hirtenhorn', n: 'Altes Rohr', hall: 0.5, vol: -1, C: SCHATTEN_C },
      { i: 'celli', n: 'Grollen', vol: -8, hall: 0.4, ...in_('I A B C Z', { p: '0-------', step: 2, lo: 'd2', v: 0.52 }) },
      { i: 'stillechor', vol: -11, hall: 0.65, ...in_('A B C', { pad: 3, lo: 'd4', hi: 'a5', v: 0.5 }) },
      { i: 'klangschale', vol: -8, hall: 0.65, I: "d3:4' | r:4 | eb3:4' | r:4", Z: "eb3:4' | r:4 | r:4 | d3:4'" },
      { i: 'kleinzeug', n: 'Herzschlag', from: 1, vol: -7, hall: 0.3, ...in_('I A B C', { beat: { 44: 'X...x...........' } }) },
      { i: 'pizzicato', n: 'Schleichen', from: 1, vol: -9, pan: 0.25, ...in_('A B C', { p: '0 . . 1 . . 0 .', step: 2, lo: 'd2', v: 0.58 }) },
      { i: 'kriegshorn', n: 'Kriegshorn, Unruhe', from: 1, vol: -8, hall: 0.55, C: 'd3:4 | r:4 | eb3:4 | r:4 | c3:4 | r:4 | eb3:4 | d3:4' },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -8, pan: -0.2, human: 5, ...in_('A B C', { p: '0 0 1 0 0 1 0 2', step: 4, lo: 'd3', v: 0.62, gate: 0.8 }) },
      { i: 'kriegstrommeln', n: 'Kriegstrommeln', from: 2, vol: -6, human: 5, ...in_('A B C', { beat: { 36: 'X.......x.......', 37: '....x.....x.x...', 43: '..............oo' } }) },
      { i: 'posaunen', n: 'Blech, Höhepunkt', from: 3, vol: -9, ...in_('A B C', { pad: 3, lo: 'a2', hi: 'e4', v: 0.75 }) },
      { i: 'maennerchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, hall: 0.6, ...in_('A B C Z', { pad: 3, lo: 'd3', hi: 'g4', v: 0.68 }) },
      { i: 'turmglocke', n: 'Glocke, Höhepunkt', from: 3, vol: -9, hall: 0.6, ...in_('A C', { l: 'd3:4! | r:4 | r:4 | r:4 | eb3:4! | r:4 | r:4 | r:4' }) },
    ],
  },
  {
    id: 'eisenheer', mood: 'bedrohlich', name: 'Das Eiserne Heer', about: 'Bedrohlich. Ein Marsch, der näher kommt: Krummhorn, Cello in verminderten Schritten, Schalmei. Im Kampf Kriegshorn und Trommeln, oben Trompeten und Chor.', bpm: 96, key: 'c harmonic', hall: 'halle', rush: 0.06, repeats: 2,
    parts: { I: ['Fernes Dröhnen', 4, 'Cm | Cm | Ab | G'], A: ['Marsch', 8, 'Cm | Ab | Fm | G | Cm | Ab | Db | G'], B: ['Die Reihen', 8, 'Cm | Ebm | F#m | Am | Cm | Ebm | Ab | G'], C: ['Unaufhaltsam', 8, 'Fm | Cm | Db | Ab | Fm | Cm | Ddim | G'], Z: ['Vorbeigezogen', 4, 'Ab | G | Cm | Cm'] },
    order: 'I A B C A B C Z',
    tracks: [
      { i: 'krummhorn', hall: 0.45, pan: 0.12, A: HEER_A, Z: "c4:2 eb4 | b3:2 d4 | c4:4' | ~:4" },
      { i: 'cello', hall: 0.45, pan: -0.15, B: HEER_B },
      { i: 'schalmei', hall: 0.45, pan: 0.1, vol: -2, C: HEER_C },
      { i: 'celli', vol: -8, hall: 0.35, ...in_('I A B C Z', { p: '0---0-0-', step: 2, lo: 'c2', v: 0.55 }) },
      { i: 'harmonium', vol: -13, hall: 0.4, ...in_('A B C Z', { pad: 3, lo: 'g3', hi: 'd5', v: 0.52 }) },
      { i: 'kleinzeug', n: 'Ferne Schritte', vol: -11, hall: 0.4, ...in_('I A B C', { beat: { 37: 'x.......x.......', 40: '....o.......o...' } }) },
      { i: 'kriegstrommeln', n: 'Marschtrommel, Unruhe', from: 1, vol: -10, human: 4, ...in_('I A B C', { beat: { 41: 'x..x..x.x...x.x.', 42: '..............o.' } }) },
      { i: 'pizzicato', n: 'Zupfer, Unruhe', from: 1, vol: -9, pan: 0.25, ...in_('A B C', { p: '0 . 0 . 2 . 0 .', step: 2, lo: 'c2', v: 0.6 }) },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -8, pan: -0.2, human: 5, ...in_('A B C', { p: '0 . 0 0 2 . 0 0 3 . 0 0 2 0 3 2', step: 4, lo: 'c3', v: 0.62, gate: 0.8 }) },
      { i: 'kriegstrommeln', n: 'Große Trommeln, Kampf', from: 2, vol: -6, human: 5, ...in_('A B C', { beat: { 36: 'X.......X.......', 37: '....x.......x.x.' } }) },
      { i: 'kriegshorn', n: 'Kriegshorn, Kampf', from: 2, vol: -8, hall: 0.5, C: 'f2:4 | r:4 | db3:4 | r:4 | f2:4 | r:4 | d3:4 | g2:4', A: 'c3:4 | r:4 | r:4 | g2:4 | c3:4 | r:4 | r:4 | g2:4' },
      { i: 'trompeten', n: 'Trompeten, Höhepunkt', from: 3, vol: -9, hall: 0.45, A: { l: HEER_A, up: 12, v: 0.68 }, C: { l: HEER_C, v: 0.62 } },
      { i: 'maennerchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, hall: 0.55, ...in_('A B C Z', { pad: 3, lo: 'c3', hi: 'g4', v: 0.7 }) },
      { i: 'posaunen', n: 'Blech, Höhepunkt', from: 3, vol: -10, ...in_('A B C', { pad: 3, lo: 'g2', hi: 'eb4', v: 0.75 }) },
    ],
  },
];
