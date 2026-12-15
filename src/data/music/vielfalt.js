// Zweite Runde nach Stimmung, bewusst anders gebaut als stimmungen.js: andere Takte (6/8, 9/8, 7/8, 5/4, 6/4, 12/8, 2/4),
// andere Satzweisen (Hoquetus, Kanon, Phasenverschiebung, Ostinato-Bass, Ruf und Antwort, Thema mit Variationen,
// Passacaglia, Swing) und vier epische Stücke. Jede Stufe nimmt weiterhin eigene Spuren dazu. Kurzschrift: audio/score/song.js.
import { in_ } from './lagen.js';

/** Eine Taktfolge n-mal: rep('c2:4', 8) */
const rep = (bar, n) => Array(n).fill(bar).join(' | ');

// ============================================================================================== ruhig
// Kiesel im Fluss: 6/8, Pentatonik, zwei Schlagwerke spielen abwechselnd (Hoquetus), die Melodie liegt im Cello.
const KIESEL_A = 'f#3:1 a3:.5 b3:1 a3:.5 | f#3:1.5 d3 | d3:1 f#3:.5 b3:1 d4:.5 | e4:1.5 c#4 | d4:1 f#4:.5 e4:1 d4:.5 | b3:1.5 f#3 | e3:1 g3:.5 b3:1 e4:.5 | c#4:3';
const KIESEL_B = 'b5:1.5 a5 | f#5:3 | a5:1 f#5:.5 e5:1.5 | e5:3 | f#5:1.5 d5 | b4:1 d5:.5 e5:1.5 | e5:1 d5:.5 b4:1.5 | c#5:3';
const KIESEL_C = 'b5:.5 d6 b5 a5 b5 d6 | e6:1.5 c#6 | a5:.5 c#6 e6 f#6:1.5 | d6:3 | b5:.5 d6 b5 a5 b5 d6 | e6:1.5 c#6 | d6:.5 b5 f#5 d6:1.5 | c#6:3';

// Treibholz: Thema mit Variationen, lydisch, sehr langsam. Variation 1 in Terzen, Variation 2 als Umkehrung.
const TREIB_T = 'g5:2 a5:1 bb5 | c6:4 | bb5:2 a5:1 g5 | f5:4 | eb5:2 g5:1 c6 | d6:3 bb5:1 | c6:2 eb6:1 c6 | bb5:4';
const TREIB_V1 = 'g5+eb5:2 a5+f5:1 bb5+g5 | c6+a5:4 | bb5+g5:2 a5+f5:1 g5+eb5 | f5+d5:4 | eb5+c5:2 g5+eb5:1 c6+g5 | d6+bb5:3 bb5+g5:1 | c6+ab5:2 eb6+c6:1 c6+ab5 | bb5+f5:4';
const TREIB_V2 = 'g4:2 f4:1 eb4 | d4:4 | eb4:2 f4:1 g4 | a4:4 | bb4:2 g4:1 d4 | c4:3 eb4:1 | d4:2 bb3:1 d4 | f4:4';

// ============================================================================================== sentimental
// Der leere Stuhl: 12/8-Ballade, Klavier in Triolen-Achteln, das Cello singt, die Fiedel übernimmt eine Oktave höher.
const STUHL_V = 'g4:1.5 g4:1 f4:.5 eb4:1.5 d4 | c4:4.5 eb4:1.5 | bb3:1 c4:.5 eb4:1 f4:.5 g4:3 | f4:4.5 r:1.5 | ab4:1.5 g4:1 f4:.5 c4:3 | eb4:1 d4:.5 c4:1 g3:.5 c4:3 | d4:1.5 f4 ab4:1 g4:.5 f4:1 d4:.5 | b3:6';
const STUHL_M = 'bb5:3 g5:1.5 eb5 | f5:6 | g5:1 f5:.5 eb5:1 d5:.5 c5:3 | c5:4.5 r:1.5 | bb4:1.5 eb5 g5 bb5 | d6:3 bb5 | c6:1.5 ab5 f5 c5 | d5:6';

// Was der Wind behielt: Volksweise mit Synkopen, gezupfte Laute in Sechzehnteln, der Kehrreim rückt am Ende einen Ton höher.
const WIND_S = 'r:.5 e5:.5 a5:1 a5:.5 g5 e5:1 | d5:1.5 e5:.5 d5:1 b4 | a4:.5 b4 d5:1 d5:.5 e5 f#5:1 | e5:4 | r:.5 e5:.5 a5:1 b5:.5 a5 g5:1 | e5:1.5 d5:.5 b4:2 | g4:.5 a4 b4:1 d5:.5 b4 g4:1 | a4:4';
const WIND_R = 'e5:1.5 g5:.5 g5:1 e5 | d5:1.5 b4:.5 b4:2 | a4:1 d5 f#5 a5 | g5:1.5 e5:.5 e5:2 | e5:1.5 g5:.5 c6:1 b5 | b5:1.5 a5:.5 g5:1 d5 | f#5:1 e5 d5 a4 | g#4:4';

// ============================================================================================== mystisch
// Die gläserne Treppe: 9/8 (2+2+2+3), jede Stufe der Melodie eine Terz höher; Variation als Spiegel abwärts.
const TREPPE_A = 'f#4:1 a4 c#5 b4:1.5 | g#4:1 b4 d#5 c#5:1.5 | a4:1 c#5 e5 d#5:1.5 | b4:1 d#5 f#5 e5:1.5 | c#5:1 e5 g#5 f#5:1.5 | d#5:1 f#5 b5 a5:1.5 | e5:1 a5 c#6 b5:1.5 | b5:4.5';
const TREPPE_B = 'a5:1.5 f#5 d5 | g#5:1.5 e5 c#5 | f#5:1.5 d5 b4 | g#5:1.5 e5 b4 | a5:1 f#5 d5 a4:1.5 | g#5:1 e5 c#5 g#4:1.5 | f#4:1 b4 d5 f#5:1.5 | e#5:4.5';
const TREPPE_OST = '0 2 4 2 4 2 5 4 3';

// Glocken unter dem See: 6/4, Pentatonik, Männer rufen, Frauen antworten aus der Tiefe.
const SEE_RUF = 'g3:1 bb3 c4:1 d4:3 | r:6 | f3:1 g3 bb3 c4:2 bb3:1 | r:6 | d4:2 c4:1 bb3:3 | r:6 | g3:1 bb3 c4 c4:3 | r:6';
const SEE_ANTWORT = 'r:6 | d5:1 c5 bb4:1 g4:3 | r:6 | f5:1 d5 c5 bb4:3 | r:6 | c5:1 bb4 g4:1 f4:3 | r:6 | g4:6';

// ============================================================================================== psychedelisch
// Zeitschlaufe: 7/8 (2+2+3). Zwei Schlagwerke spielen dieselbe Figur, das zweite rückt Stufe für Stufe um Achtel weg.
const SCHLAUFE_OST = '0 4 2 0 4 2 5';
const SCHLAUFE_A = 'e4:1 g#4 b4:1.5 | a4:1 f#4 d4:1.5 | c#4:1 e4 a4:1.5 | b4:3.5 | e5:1 d5 b4:1.5 | a4:1 b4 d5:1.5 | e5:1 c#5 a4:1.5 | b4:1 d#5 f#5:1.5';
const SCHLAUFE_B = 'g#5:2 e5:1.5 | c#5:2 e5:1.5 | b4:1 e5 g#5:1.5 | f#5:3.5 | g#5:1 b5 g#5:1.5 | e5:1 c#5 a4:1.5 | f#4:1 a4 d5:1.5 | e5:3.5';

// Die Farbe des Klangs: Swing, parallel gleitende Septakkorde, dann chromatisch abwärts, dann Ganztöne.
const FARBE_A = 'b5:3 a5:.5 f#5 | a5:2 e5 | a5:1.5 g5:.5 e5:1 c5 | d5:4 | b5:.5 d6 b5 a5 f#5:2 | e5:.5 f#5 a5 c#6 e5:2 | c6:1.5 a5:.5 f5:1 e5 | g#5:4';
const FARBE_B = 'g5:1 bb5 d6:2 | f#5:1 a5 c#6:2 | f5:1 ab5 c6:2 | e5:1 g5 b5:2 | g5:.5 bb5 d6 g6 f6:2 | f#5:.5 a5 c#6 f#6 e6:2 | f5:.5 ab5 c6 f6 eb6:2 | f#5:4';

// ============================================================================================== sanft
// Fuchsbau im Schnee: 2/4, Spieluhr in Sechzehnteln, die Harfe trägt die Melodie.
const FUCHS_A = 'd5:.5 f5 bb5:1 | a5:.5 g5 f5:1 | d5:.5 f5 g5 f5 | c5:2 | d5:.5 eb5 g5:1 | g5:.5 f5 eb5:1 | c5:.5 d5 eb5 a4 | bb4:2';
const FUCHS_B = 'g4:1 bb4 | f4:2 | g4:1 eb4 | f4:2 | bb4:1 c5 | d5:2 | eb5:.5 d5 c5:1 | bb4:2';

// Abendlied der Spinnerin: Harfe in Triolen, zwei Flöten im Duett (Terzen und Sexten).
const SPIN_HOCH_A = 'g#5:1.5 f#5:.5 e5:1 g#5 | e5:2 c#5 | c#5:1.5 e5:.5 a5:1 f#5 | f#5:4 | g#5:1.5 a5:.5 b5:1 g#5 | d#5:2 b4 | c#5:1 e5 a5 c#6 | b5:4';
const SPIN_TIEF_A = 'e5:1.5 d#5:.5 b4:1 e5 | c#5:2 g#4 | a4:1.5 c#5:.5 e5:1 c#5 | d#5:4 | e5:1.5 c#5:.5 e5:1 b4 | b4:2 g#4 | a4:1 c#5 e5 a4 | d#5:4';
const SPIN_HOCH_B = 'c#6:2 b5:1 a5 | f#5:2 d#5 | e5:1 g#5 b5 g#5 | e5:4 | a5:2 c#6:1 a5 | f#5:2 b5 | a5:1 f#5 c#5 a5 | f#5:4';
const SPIN_TIEF_B = 'e4:2 d#4:1 c#4 | d#4:2 b3 | b3:1 e4 g#4 e4 | c#4:4 | c#4:2 e4:1 c#4 | d#4:2 f#4 | f#4:1 c#4 a3 c#4 | d#4:4';

// ============================================================================================== bedrohlich
// Das Ding im Brunnen: 5/4, ein hämmernder Bass im Halbton-Ganzton-Raum, Cluster statt Akkorde.
const OST = 'c2:.5 c2 c2:1 c2:.5 c2 db2:1 c2:1';
const BRUNNEN_CLUSTER = "c4+db4:5' | ~:5 | eb4+e4:5' | ~:5 | c4+db4:5' | ~:5 | f#4+g4:5' | ~:5";
const BRUNNEN_B = 'eb4:1 e4 f#4:1.5 g4:1.5 | a4:2 g4:1 f#4 e4 | eb4:1 e4 f#4:1.5 a4:1.5 | c5:5 | bb4:1 a4 g4:1.5 f#4:1.5 | e4:2 eb4:1 db4 c4 | db4:1 eb4 e4:1.5 g4:1.5 | db4:5';
const BRUNNEN_C = 'c3:3 db3:2 | c3:5 | c3:2 eb3:1 e3:2 | db3:5 | c3:3 f#3:2 | g3:5 | eb3:2 e3:1 f#3:2 | c3:5';

// Die Jagd beginnt: 6/8-Galopp, phrygisch, wird auf der höchsten Stufe schneller.
const JAGD_A = 'g4:1.5 ab4 | g4:1 f4:.5 eb4:1.5 | d4:1.5 g4 | bb4:3 | bb4:1 ab4:.5 g4:1 f4:.5 | eb4:1.5 c5 | c5:1 bb4:.5 ab4:1 f4:.5 | g4:3';
const JAGD_B = 'c5:.5 eb5 g5 c6:1.5 | ab5:.5 g5 f5 eb5:1.5 | d5:.5 f5 bb5 d6:1.5 | g5:3 | c6:.5 bb5 ab5 g5 f5 eb5 | ab5:1.5 c6 | bb5:.5 ab5 g5 f5 d5 bb4 | g4:3';

// ============================================================================================== episch
const HYMNE = 'd5:2 f5:1 a5 | bb5:3 a5:1 | g5:1.5 f5:.5 e5:1 c5 | d5:4 | d5:1 f5 bb5:2 | a5:1.5 g5:.5 f5:2 | g5:1 f5 e5 d5 | c#5:4';
const LICHT = 'f#5:2 a5:1 d6 | d6:3 c#6:1 | b5:1.5 a5:.5 g5:1 e5 | a5:4 | f#5:1 a5 d6:2 | d6:1.5 c#6:.5 b5:2 | b5:1 a5 g5 e5 | d5:4';
const SCHWUR = 'a3:2 d4:1 e4 | f4:3 d4:1 | c4:1.5 a3:.5 f3:1 a3 | g3:4 | a3:1 d4 f4 a4 | g4:2 bb3 | d4:1 c4 bb3 g3 | a3:4';
const AUFBRUCH = 'd4:1.5 a3:.5 d4:1 f4 | e4:1.5 c4:.5 g4:2 | f4:1 d4 bb3 d4 | c#4:4 | d4:1.5 a3:.5 d4:1 f4 | g4:1.5 e4:.5 c4:2 | d4:1 f4 g4 a4 | d4:4';

// Die Letzten von Ardun: Passacaglia über einem Bass, der sich nie ändert. Jede Runde kommt eine Stimme dazu.
const GROUND = 'd3:3 | c3:3 | bb2:3 | a2:3 | g2:3 | f2:3 | g2:3 | a2:3';
const ARDUN_1 = 'f4:2 e4:1 | e4:1.5 d4:.5 c4:1 | d4:2 bb3:1 | c#4:3 | bb3:1 d4 g4 | a4:1.5 g4:.5 f4:1 | e4:1 d4 bb3 | a3:3';
const ARDUN_2 = 'a5:1.5 g5:.5 f5:1 | e5:2 g5:1 | f5:1 d5 bb4 | c#5:2 e5:1 | d5:1.5 e5:.5 f5:1 | a5:2 f5:1 | bb5:1 a5 g5 | a5:3';
const ARDUN_3 = 'd5:.5 e5 f5 a5 d6:1 | c6:.5 bb5 a5 g5 e5:1 | f5:.5 g5 a5 bb5 d6:1 | c#6:3 | bb5:.5 a5 g5 f5 d5:1 | a5:.5 g5 f5 e5 d5:1 | e5:.5 f5 g5 bb5 a5 g5 | a5:3';
const ARDUN_4 = 'd5:3 | e5:2 c5:1 | f5:2 d5:1 | e5:3 | g5:2 bb5:1 | a5:2 f5:1 | g5:1.5 f5:.5 e5:1 | c#5:3';
const PAUK = 'd3:1 r:2 | c3:1 r:2 | bb2:1 r:2 | a2:1 r:2 | g2:1 r:2 | f2:1 r:2 | g2:1 r:2 | a2:.5 a2 a2 a2:1.5';

// Wo der Riss singt: 7/4, Gesang in leeren Quinten, phrygisch-Dur.
const CHANT = 'c#3+g#3:2 d3+a3 c#3+g#3:3 | f#3+c#4:2 e#3+c4 d3+a3:3 | c#3+g#3:2 e#3+c4 f#3+c#4:3 | b2+f#3:7 | c#3+g#3:2 d3+a3 e#3+c4:3 | f#3+c#4:2 e#3+c4 d3+a3:3 | b2+f#3:2 d3+a3 c#3+g#3:3 | c#3+g#3:7';
const RISS_B = 'c#5:2 f#5 a5:3 | g#5:2 f#5:1 e#5 d5:3 | c#5:2 e#5 g#5:3 | a5:7 | b5:2 a5 f#5:3 | f#5:1 e#5 d5:2 b4:3 | d5:2 f#5:1 b5 a5:3 | g#5:7';
const RISS_C = 'd5:1 e#5 f#5 a5:2 f#5:2 | e#5:1 f#5 a5 d6:4 | c#6:2 b5 a5:3 | g#5:7 | f#5:1 g#5 a5 b5:2 d6:2 | c#6:2 a5 f#5:3 | d6:1 c#6 b5 a5:2 f#5:2 | e#5:7';

// Glut über Hallstein: Schlachtmusik, die zur Siegeshymne wird.
const GLUT_A = 'e4:1.5 b3:.5 e4:1 g4 | g4:1.5 e4:.5 c4:2 | d4:1.5 g4:.5 b4:1 d5 | a4:4 | b4:1.5 g4:.5 e4:1 b4 | c5:1.5 b4:.5 g4:2 | a4:1 g4 e4 a4 | f#4:4';
const GLUT_B = 'e5:.5 f#5 g5 b5 e6:2 | d6:.5 c6 b5 a5 f#5:2 | e5:.5 g5 c6 e6 d6:1 c6 | b5:4 | e6:.5 d6 b5 g5 e5:2 | f#5:.5 a5 d6 f#6 e6:2 | e6:.5 c6 g5 e5 c5:1 e5 | d#5:4';
const GLUT_D = 'b5:1.5 g5:.5 d5:1 g5 | a5:1.5 f#5:.5 d5:2 | e5:1 g5 b5 e6 | e6:2 c6 | d6:1.5 b5:.5 g5:1 b5 | a5:1.5 f#5:.5 d5:2 | e5:1 g5 f#5 a5 | g#5:4';
const GLUT_RIFF = 'e3:1 e3 e3 g3 | d3:2 d3 | c3:1 c3 c3 e3 | b2:4 | e3:1 e3 e3 g3 | d3:1 d3 f#3 a3 | c3:1 e3 g3 c4 | b2:4';

export const VIELFALT = [
  // ============================================================================================ ruhig
  {
    id: 'kiesel', mood: 'ruhig', name: 'Kiesel im Fluss', about: 'Ruhig, im wiegenden 6/8. Stahlzungen und Hackbrett spielen abwechselnd Ton um Ton wie Wasser über Steine, das Cello singt darunter.', bpm: 120, beats: 6, unit: 8, key: 'd pentaMajor', hall: 'feld', repeats: 2,
    parts: { I: ['Quelle', 4, 'D | D | G | D'], A: ['Strömung', 8, 'D | Bm | G | A | D | Bm | Em | A'], B: ['Tiefe Gumpe', 8, 'Bm | G | D | A | Bm | G | Em | A'], C: ['Stromschnellen', 8, 'G | A | F#m | Bm | G | A | Bm | A'], Z: ['Mündung', 4, 'G | A | D | D'] },
    order: 'I A B A C A Z',
    tracks: [
      { i: 'cello', n: 'Cello, Lied', hall: 0.4, pan: 0.1, A: KIESEL_A, B: 'r:3 | r:1.5 b3:.5 a3 f#3 | r:3 | r:1.5 c#4:.5 b3 a3 | r:3 | r:1.5 g3:.5 a3 b3 | r:3 | a3:3', Z: 'b3:1.5 g3 | a3:1.5 e3 | d3:3 | ~:3' },
      { i: 'okarina', hall: 0.55, pan: -0.15, B: KIESEL_B },
      { i: 'blechfloete', n: 'Pfeife, Stromschnellen', hall: 0.4, pan: 0.2, vol: -3, C: KIESEL_C },
      { i: 'zungenspiel', n: 'Tropfen links', vol: -4, pan: -0.4, hall: 0.4, ...in_('I A B C Z', { p: '0 . 3 . 4 .', step: 2, lo: 'd3', v: 0.5 }) },
      { i: 'hackbrett', n: 'Tropfen rechts', vol: -7, pan: 0.4, hall: 0.4, ...in_('I A B C', { p: '. 2 . 5 . 3', step: 2, lo: 'd3', v: 0.42 }) },
      { i: 'harfe', n: 'Grundton', vol: -5, hall: 0.4, ...in_('A B C Z', { p: '0 . . . . .', step: 2, lo: 'd2', v: 0.5 }) },
      { i: 'holzspiel', n: 'Dritter Tropfen', from: 1, vol: -9, hall: 0.4, human: 4, ...in_('A B C', { p: '. . . . 6 .', step: 2, lo: 'd3', v: 0.42 }) },
      { i: 'altfloete', n: 'Schwebende Flöte', from: 1, vol: -8, hall: 0.6, A: "a5:3' | f#5:3' | g5:3' | e5:3' | f#5:3' | d5:3' | e5:3' | e5:3'" },
      { i: 'rahmentrommeln', n: 'Wiegeschritt', from: 2, vol: -10, ...in_('A B C', { step: 2, beat: { 36: 'X.....', 37: '...x..', 42: 'oxooxo' } }) },
      { i: 'cister', n: 'Cister, Kampf', from: 2, vol: -10, pan: -0.2, strum: 12, ...in_('A B C', { p: '0 . x 0 x .', step: 2, lo: 'd3', v: 0.5 }) },
      { i: 'frauenchor', n: 'Chor singt das Lied', from: 3, vol: -8, hall: 0.6, A: { l: KIESEL_A, up: 12, v: 0.6 } },
      { i: 'psalter', n: 'Glitzern', from: 3, vol: -11, hall: 0.5, echo: 0.3, ...in_('A B C', { p: '3 4 3 4 3 4', step: 4, lo: 'd4', v: 0.4 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -7, hall: 0.5, C: 'g4:3 | a4:3 | f#4:3 | f#4:3 | g4:3 | a4:3 | f#4:3 | e4:3' },
    ],
  },
  {
    id: 'treibholz', mood: 'ruhig', name: 'Treibholz', about: 'Ruhig, sehr langsam: ein Thema mit Variationen. Erst Glas allein, dann in Terzen, dann gespiegelt in der tiefen Flöte. Ab Stufe 1 folgt eine zweite Flöte im Kanon.', bpm: 54, key: 'eb lydian', hall: 'halle', repeats: 1,
    parts: { T: ['Thema', 8, 'Eb | F/Eb | Eb | F/Eb | Cm7 | Gm | Ab | Bb'], V1: ['Erste Wandlung', 8, 'Eb | F/Eb | Eb | F/Eb | Cm7 | Gm | Ab | Bb'], V2: ['Umkehrung', 8, 'Gm | Cm7 | F | Bb | Gm | Cm7 | Ab | Bb'], K: ['Ufer', 4, 'Eb | F/Eb | Eb | Eb'] },
    order: 'T V1 V2 T K',
    tracks: [
      { i: 'glasharfe', n: 'Glas, Thema', hall: 0.6, T: TREIB_T, K: "g5:4 | a5:4 | bb5:4' | ~:4" },
      { i: 'filzklavier', n: 'Klavier in Terzen', hall: 0.5, human: 18, V1: TREIB_V1 },
      { i: 'bassfloete', n: 'Umkehrung', hall: 0.6, V2: TREIB_V2 },
      { i: 'harmonium', n: 'Liegender Grund', vol: -13, hall: 0.4, ...in_('T V1 V2 K', { p: '0-------', step: 2, lo: 'eb2', v: 0.5 }) },
      { i: 'psalter', n: 'Lichtfunken', vol: -9, pan: 0.35, hall: 0.6, echo: 0.3, ...in_('T V1 V2', { p: '. . . . . . . . . . . . 2 3 4 5', step: 4, lo: 'eb4', v: 0.38 }) },
      { i: 'klangschale', vol: -9, hall: 0.65, ...in_('T V1 V2 K', { p: '0 . . . . . . . . . . . . . . .', step: 2, lo: 'eb3', v: 0.5 }) },
      { i: 'altfloete', n: 'Kanon, zwei Schläge später', from: 1, vol: -6, pan: -0.3, hall: 0.55, T: { l: TREIB_T, at: 2, v: 0.55 }, V1: { l: TREIB_T, at: 2, up: -12, v: 0.55 } },
      { i: 'celli', n: 'Bass, Unruhe', from: 1, vol: -10, hall: 0.4, ...in_('T V1 V2', { p: '0---2---', step: 2, lo: 'c2', v: 0.5 }) },
      { i: 'pauken', n: 'Pauke, Kampf', from: 2, vol: -10, ...in_('T V1 V2', { p: '0 . . . . . . . 0 0 0 0 0 0 0 0', step: 4, lo: 'd2', v: 0.4 }) },
      { i: 'rahmentrommeln', n: 'Ruhiger Puls', from: 2, vol: -11, ...in_('T V1 V2', { beat: { 36: 'x.......o.......', 43: '........o.......' } }) },
      { i: 'leier', n: 'Leier, Kampf', from: 2, vol: -8, pan: 0.25, hall: 0.35, ...in_('T V1 V2', { p: '0 2 4 . 3 . 5 .', step: 2, lo: 'e2', v: 0.5 }) },
      { i: 'streicher', n: 'Streicher tragen das Thema', from: 3, vol: -8, hall: 0.5, T: { l: TREIB_T, up: -12, v: 0.6 }, V1: { l: TREIB_T, up: -12, v: 0.6 }, V2: { l: TREIB_V2, up: 12, v: 0.6 } },
      { i: 'stillechor', n: 'Chor, Höhepunkt', from: 3, vol: -11, hall: 0.65, ...in_('T V1 V2 K', { pad: 3, lo: 'bb3', hi: 'g5', v: 0.55 }) },
      { i: 'roehrenglocken', n: 'Glocken, Höhepunkt', from: 3, vol: -12, hall: 0.6, ...in_('T V1', { l: "eb5:4' | r:4 | r:4 | r:4 | c5:4' | r:4 | r:4 | r:4" }) },
    ],
  },

  // ============================================================================================ sentimental
  {
    id: 'leererstuhl', mood: 'sentimental', name: 'Der leere Stuhl', about: 'Sentimental, ein langsamer 12/8. Das Klavier wiegt in Triolen, das Cello erzählt, die Fiedel wiederholt es eine Oktave höher, und in der Erinnerung wird es kurz Dur.', bpm: 84, beats: 12, unit: 8, key: 'c aeolian', hall: 'kammer', vol: 1, repeats: 1,
    parts: { I: ['Stube', 2, 'Cm | Ab'], V: ['Erste Strophe', 8, 'Cm | Ab | Eb | Bb | Fm | Cm | Fm G | G'], W: ['Zweite Strophe', 8, 'Cm | Ab | Eb | Bb | Fm | Cm | Fm G | G'], M: ['Damals', 8, 'Eb | Bb | Cm | Ab | Eb | Bb | Ab | G'], Z: ['Licht aus', 4, 'Fm | G | Cm | Cm'] },
    order: 'I V W M W Z',
    tracks: [
      { i: 'filzklavier', n: 'Klavier, Triolen', vol: -2, hall: 0.4, human: 16, ...in_('I V W M Z', { p: '0 4 5 6 5 4 2 4 5 6 5 4', step: 2, lo: 'c2', v: 0.4 }) },
      { i: 'cello', hall: 0.4, pan: 0.15, V: STUHL_V, W: 'c3:3 eb3 | ab2:3 c3 | g3:3 bb3 | bb2:3 d3 | f3:3 ab3 | g3:3 eb3 | f3:3 g3 | g2:6', Z: "ab3:3 f3 | g3:3 b2 | c3:6' | ~:6" },
      { i: 'fiedel', hall: 0.45, pan: -0.15, W: { l: STUHL_V, up: 12, v: 0.68 } },
      { i: 'holzfloete', n: 'Flöte, Erinnerung', hall: 0.5, M: STUHL_M },
      { i: 'kleinzeug', n: 'Uhr in der Stube', vol: -13, hall: 0.3, to: 1, ...in_('I V W M Z', { step: 2, beat: { 38: 'x..o..x..o..' } }) },
      { i: 'streicher', n: 'Streicher, Unruhe', from: 1, vol: -11, hall: 0.5, ...in_('V W', { l: "eb5:6' | c5:6' | bb4:6' | d5:6' | c5:6' | eb5:6' | f5:3' d5' | d5:6'" }), M: { pad: 3, lo: 'bb3', hi: 'g5', v: 0.5 } },
      { i: 'rahmentrommeln', n: 'Herz, Kampf', from: 2, vol: -10, ...in_('V W M', { step: 2, beat: { 36: 'X.....x.....', 37: '...o.....o..' } }) },
      { i: 'pizzicato', n: 'Zupfer, Kampf', from: 2, vol: -10, pan: 0.3, ...in_('V W M', { p: '0 . . 2 . . 3 . . 2 . .', step: 2, lo: 'c2', v: 0.55 }) },
      { i: 'sopran', n: 'Stimme, Höhepunkt', from: 3, vol: -5, hall: 0.6, V: { l: STUHL_V, up: 12, v: 0.6 } },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -7, hall: 0.5, M: 'eb4:6 | d4:6 | c4:6 | c4:6 | bb3:6 | bb3:6 | ab3:6 | b3:6' },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -11, hall: 0.65, ...in_('W M Z', { pad: 3, lo: 'g4', hi: 'eb5', v: 0.55 }) },
    ],
  },
  {
    id: 'windbehielt', mood: 'sentimental', name: 'Was der Wind behielt', about: 'Sentimental, eine Volksweise mit Synkopen. Eine Frau singt zur gezupften Laute, der Kehrreim rückt am Ende einen Ganzton höher. Ganz oben spielt die Sackpfeife mit.', bpm: 96, key: 'a dorian', hall: 'feld', repeats: 2,
    parts: { I: ['Laute allein', 4, 'Am | G | D | Am'], S: ['Strophe', 8, 'Am | G | D | Am | Am | G | Em | Am'], R: ['Kehrreim', 8, 'C | G | D | Am | C | G | D | E'], R2: ['Kehrreim, höher', 8, 'D | A | E | Bm | D | A | E | F#'], O: ['Nachhall', 4, 'Bm | A | E | Bm'] },
    order: 'I S R S R2 O',
    tracks: [
      { i: 'sopran', n: 'Sängerin', hall: 0.5, pan: 0.05, S: WIND_S, R: WIND_R, R2: { l: WIND_R, up: 2 }, O: "f#5:2 e5 | c#5:2 b4 | b4:4' | ~:4" },
      { i: 'laute', n: 'Laute, gezupft', vol: -2, pan: -0.2, hall: 0.3, ...in_('I S R R2 O', { p: '0 . 3 . 2 . 3 4 . 3 . 2 . 3 . 1', step: 4, lo: 'a2', v: 0.52 }) },
      { i: 'summen', n: 'Summen im Kehrreim', vol: -11, hall: 0.45, ...in_('R R2', { pad: 3, lo: 'g3', hi: 'c5', v: 0.52 }) },
      { i: 'fiedel', n: 'Fiedel, Unruhe', from: 1, vol: -6, pan: 0.3, hall: 0.4, S: "c5:4' | b4:4' | a4:4' | c5:4' | e5:4' | d5:4' | b4:4' | c5:4'", R2: { l: WIND_R, up: -10, v: 0.55 } },
      { i: 'cister', n: 'Cister, Unruhe', from: 1, vol: -11, pan: -0.35, strum: 10, ...in_('S R R2', { p: '. . x . . x . x', step: 2, lo: 'a3', v: 0.46 }) },
      { i: 'rahmentrommeln', n: 'Dorftanz', from: 2, vol: -9, ...in_('S R R2', { beat: { 36: 'X..x..x.', 38: '...x..x.', 41: 'x...x...', 42: 'oxoxoxox' } }) },
      { i: 'cello', n: 'Cello, Kampf', from: 2, vol: -5, hall: 0.3, ...in_('S R R2', { p: '0 . 0 2 0 . 3 2', step: 2, lo: 'a2', v: 0.58 }) },
      { i: 'sackpfeife', n: 'Sackpfeife, Höhepunkt', from: 3, vol: -9, hall: 0.4, R: { l: WIND_R, v: 0.62 }, R2: { l: WIND_R, up: -10, v: 0.62 } },
      { i: 'frauenchor', n: 'Frauen, Höhepunkt', from: 3, vol: -9, hall: 0.55, R: { l: WIND_R, v: 0.55 }, S: { pad: 3, lo: 'a4', hi: 'e5', v: 0.5 } },
      { i: 'maennerchor', n: 'Männer, Höhepunkt', from: 3, vol: -9, hall: 0.55, R: { l: WIND_R, up: -24, v: 0.58 }, R2: { l: WIND_R, up: -22, v: 0.58 } },
    ],
  },

  // ============================================================================================ mystisch
  {
    id: 'glastreppe', mood: 'mystisch', name: 'Die gläserne Treppe', about: 'Mystisch, im hinkenden 9/8. Die kleine Orgel steigt Stufe um Stufe, dann geht es im Spiegelsaal wieder hinab. Stahlzungen spielen dieselbe Figur eine Achtel versetzt.', bpm: 120, beats: 9, unit: 8, key: 'f# dorian', hall: 'halle', repeats: 2,
    parts: { I: ['Erste Stufe', 4, 'F#m | E | D | E'], A: ['Aufstieg', 8, 'F#m | G#m | A | B | C#m | B | A | E'], B: ['Spiegelsaal', 8, 'D | C#m | Bm | E | D | C#m | Bm | C#'], Z: ['Oben', 4, 'Bm | E | F#m | F#m'] },
    order: 'I A B A B Z',
    tracks: [
      { i: 'portativ', n: 'Kleine Orgel', hall: 0.5, pan: 0.1, A: TREPPE_A, B: TREPPE_B, Z: "d5:1.5 f#5 b5 | b5:1.5 g#5 e5 | f#5:4.5' | ~:4.5" },
      { i: 'celesta', n: 'Stufen', vol: -5, pan: -0.3, hall: 0.55, ...in_('I A B Z', { p: TREPPE_OST, step: 2, lo: 'f#4', v: 0.45 }) },
      { i: 'celli', vol: -10, hall: 0.4, ...in_('A B Z', { p: '0--------', step: 2, lo: 'd2', v: 0.5 }) },
      { i: 'klangschale', vol: -8, hall: 0.65, ...in_('I A B Z', { p: '0 . . . . . . . . . . . . . . . . .', step: 2, lo: 'f#3', v: 0.5 }) },
      { i: 'zungenspiel', n: 'Versetzte Stufen', from: 1, vol: -8, pan: 0.4, hall: 0.5, echo: 0.3, ...in_('A B', { p: TREPPE_OST, step: 2, lo: 'f#3', v: 0.42, at: 0.5 }) },
      { i: 'stillechor', n: 'Flüstern', from: 1, vol: -11, hall: 0.65, ...in_('A B Z', { pad: 3, lo: 'c#4', hi: 'a5', v: 0.5 }) },
      { i: 'rahmentrommeln', n: 'Trommel im 9/8', from: 2, vol: -9, ...in_('A B', { step: 2, beat: { 36: 'X.x.x.x..', 38: '......x.o', 41: 'x.x.x.x.x' } }) },
      { i: 'leier', n: 'Leier, Kampf', from: 2, vol: -7, pan: -0.25, hall: 0.35, ...in_('A B', { p: '0 . 2 . 3 . 4 3 2', step: 2, lo: 'f#2', v: 0.52 }) },
      { i: 'kleinzeug', n: 'Triangel', from: 2, vol: -14, ...in_('A B', { step: 2, beat: { 41: '........x' } }) },
      { i: 'kathedralorgel', n: 'Große Orgel, Höhepunkt', from: 3, vol: -11, hall: 0.6, A: { l: TREPPE_A, up: -12, v: 0.55 }, B: { l: TREPPE_B, up: -12, v: 0.55 } },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -10, hall: 0.65, ...in_('A B Z', { pad: 3, lo: 'f#4', hi: 'c#5', v: 0.55 }) },
      { i: 'glockenspiel', n: 'Glockenspiel, Höhepunkt', from: 3, vol: -13, hall: 0.5, ...in_('A B', { p: TREPPE_OST, step: 2, lo: 'a4', v: 0.38 }) },
    ],
  },
  {
    id: 'seeglocken', mood: 'mystisch', name: 'Glocken unter dem See', about: 'Mystisch, im breiten 6/4 und pentatonisch. Männer rufen über das Wasser, Frauen antworten aus der Tiefe, im versunkenen Dorf schlagen die Glocken die Melodie.', bpm: 96, beats: 6, key: 'g pentaMinor', hall: 'dom', repeats: 2,
    parts: { I: ['Wasserspiegel', 2, 'Gm | Gm'], A: ['Ruf', 8, 'Gm | F | Gm | Bb | Gm | F | Csus4 | Gm'], B: ['Antwort aus der Tiefe', 8, 'Bb | F | Csus4 | Gm | Bb | F | Csus2 | Dm'], C: ['Das versunkene Dorf', 8, 'Eb | Bb | F | Gm | Eb | Bb | F | Gm'], Z: ['Auftauchen', 2, 'Gm | Gm'] },
    order: 'I A B C A B Z',
    tracks: [
      { i: 'maennerchor', n: 'Ruf', vol: -2, hall: 0.6, A: SEE_RUF },
      { i: 'frauenchor', n: 'Antwort', vol: -3, hall: 0.7, A: SEE_ANTWORT, Z: "d5:3 bb4 | g4:6'" },
      { i: 'bassfloete', n: 'Tiefe Flöte', hall: 0.6, B: 'f4:3 d4 | c4:6 | c4:3 f4 | g4:6 | bb4:3 f4 | f4:2 g4:1 c5:3 | c5:3 g4 | d4:6' },
      { i: 'roehrenglocken', n: 'Glocken des Dorfes', vol: -3, hall: 0.6, C: 'eb5:3 bb4 | d5:3 f4 | c5:2 f4 c5 | d5:6 | g5:3 eb5 | d5:3 f5 | f5:2 c5 f4 | g4:6' },
      { i: 'zungenspiel', n: 'Tropfen', vol: -7, pan: 0.35, hall: 0.55, echo: 0.35, ...in_('I A B C Z', { p: '0 . . 3 . . 2 . 4 . . .', step: 2, lo: 'g3', v: 0.45 }) },
      { i: 'klangschale', vol: -8, hall: 0.7, ...in_('I A B C', { p: '0 . . . . . . . . . . .', step: 2, lo: 'g3', v: 0.5 }) },
      { i: 'harfe', n: 'Wellen, Unruhe', from: 1, vol: -8, pan: -0.35, hall: 0.5, ...in_('A B C', { p: '0 1 2 3 4 5 6 7 8 9 . .', step: 4, lo: 'g2', v: 0.4 }) },
      { i: 'stillechor', n: 'Grund, Unruhe', from: 1, vol: -12, hall: 0.7, ...in_('A B C Z', { pad: 2, lo: 'g3', hi: 'd4', v: 0.5 }) },
      { i: 'rahmentrommeln', n: 'Trommel unter Wasser', from: 2, vol: -9, ...in_('A B C', { step: 2, beat: { 36: 'X.....o.....', 40: '...o.....o..', 43: 'x...........' } }) },
      { i: 'turmglocke', n: 'Turmglocke, Kampf', from: 2, vol: -9, hall: 0.65, ...in_('A B C', { p: '0 . . . . . . . . . . . . . . . . . . . . . . .', step: 2, lo: 'g2', v: 0.5 }) },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -12, hall: 0.65, ...in_('A B C Z', { pad: 3, lo: 'g2', hi: 'd4', v: 0.58 }) },
      { i: 'sopran', n: 'Stimme über dem Dorf', from: 3, vol: -6, hall: 0.7, C: 'g5:6 | f5:6 | f5:6 | d5:6 | bb5:6 | bb5:6 | c6:6 | g5:6' },
    ],
  },

  // ============================================================================================ psychedelisch
  {
    id: 'zeitschlaufe', mood: 'psychedelisch', name: 'Zeitschlaufe', about: 'Psychedelisch, im 7/8 (2+2+3). Holzspiel und Stahlzungen spielen dieselbe Figur, die eine rutscht immer weiter weg. Darüber eine Drehleier, die nie Luft holt.', bpm: 140, beats: 7, unit: 8, key: 'e mixolydian', hall: 'halle', repeats: 2,
    parts: { I: ['Anlauf', 4, 'E | E | D | E'], A: ['Schlaufe', 8, 'E | D | A | E | E | D | A | B'], B: ['Verschiebung', 8, 'C#m | A | E | B | C#m | A | D | E'], C: ['Riss in der Zeit', 4, 'D | C | D | E'], Z: ['Wieder am Anfang', 4, 'E | D | E | E'] },
    order: 'I A B A C B A Z',
    tracks: [
      { i: 'drehleier', hall: 0.45, pan: 0.1, A: SCHLAUFE_A, Z: "e4:1 g#4 b4:1.5 | a4:1 f#4 d4:1.5 | e4:3.5' | ~:3.5" },
      { i: 'schalmei', hall: 0.45, pan: -0.1, echo: 0.25, B: SCHLAUFE_B },
      { i: 'celesta', n: 'Zeitsprung', vol: -4, hall: 0.6, echo: 0.5, C: { p: '0 1 2 3 4 5 6 5 4 3 2 1 2 3', step: 4, lo: 'e4', v: 0.48 } },
      { i: 'holzspiel', n: 'Figur', vol: -4, pan: -0.35, human: 3, hall: 0.35, ...in_('I A B C Z', { p: SCHLAUFE_OST, step: 2, lo: 'e3', v: 0.52 }) },
      { i: 'pizzicato', n: 'Bass', vol: -7, hall: 0.3, ...in_('I A B C Z', { p: '0 . . 0 . 2 .', step: 2, lo: 'e2', v: 0.58 }) },
      { i: 'zungenspiel', n: 'Figur, verschoben', from: 1, vol: -6, pan: 0.4, hall: 0.4, A: { p: SCHLAUFE_OST, step: 2, lo: 'e3', v: 0.48 }, B: { p: SCHLAUFE_OST, step: 2, lo: 'e3', v: 0.48, at: 0.5 }, C: { p: SCHLAUFE_OST, step: 2, lo: 'e3', v: 0.48, at: 1 } },
      { i: 'kleinzeug', n: 'Ticken', from: 1, vol: -12, ...in_('A B C', { step: 2, beat: { 38: 'x.x.x..', 37: '......o' } }) },
      { i: 'rahmentrommeln', n: 'Trommel im 7/8', from: 2, vol: -8, ...in_('A B C', { step: 2, beat: { 36: 'X...x..', 38: '..x...x', 42: 'ooooooo' } }) },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -9, human: 5, ...in_('A B', { p: '0 0 2 2 3 3 4', step: 2, lo: 'e3', v: 0.58, gate: 0.8 }) },
      { i: 'hackbrett', n: 'Dritte Figur, noch weiter weg', from: 3, vol: -9, pan: 0.2, hall: 0.4, echo: 0.3, ...in_('A B C', { p: SCHLAUFE_OST, step: 2, lo: 'e4', v: 0.42, at: 1 }) },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -11, hall: 0.6, echo: 0.5, ...in_('A B C Z', { pad: 3, lo: 'g#4', hi: 'e5', v: 0.55 }) },
      { i: 'kriegstrommeln', n: 'Becken und Gong', from: 3, vol: -10, ...in_('A B C', { step: 2, beat: { 44: 'x...........................', 46: '..............x.............' } }) },
    ],
  },
  {
    id: 'klangfarbe', mood: 'psychedelisch', name: 'Die Farbe des Klangs', about: 'Psychedelisch, mit Swing. Septakkorde gleiten parallel, dann geht es chromatisch durch alle Farben hinab, dann schwebt alles in Ganztönen. Eine Stimme singt mit Echo.', bpm: 100, swing: 0.35, key: 'g lydian', hall: 'halle', repeats: 2,
    parts: { I: ['Prisma', 2, 'Gmaj7 | F#m7'], A: ['Gleiten', 8, 'Gmaj7 | F#m7 | Fmaj7 | Em7 | Gmaj7 | F#m7 | Fmaj7 | E7'], B: ['Abwärts durch die Farben', 8, 'Ebmaj7 | Dmaj7 | Dbmaj7 | Cmaj7 | Ebmaj7 | Dmaj7 | Dbmaj7 | D7'], C: ['Schweben', 4, 'Gaug | Aaug | Gaug | Aaug'], Z: ['Weißes Licht', 2, 'Gmaj7 | Gmaj7'] },
    order: 'I A B C A B C Z',
    tracks: [
      { i: 'sopran', n: 'Stimme mit Echo', hall: 0.6, echo: 0.55, pan: 0.1, A: FARBE_A, Z: "b5:4' | ~:4" },
      { i: 'fiedel', hall: 0.5, echo: 0.3, pan: -0.15, B: FARBE_B },
      { i: 'celesta', n: 'Schweben', vol: -4, hall: 0.6, echo: 0.5, C: { p: '0 1 2 3 4 5 6 7 6 5 4 3 2 1 0 1', step: 4, lo: 'g4', v: 0.45 } },
      { i: 'filzklavier', n: 'Klavier, Akkorde', vol: -4, hall: 0.4, human: 12, ...in_('I A B C Z', { p: '. x . . x . x .', step: 2, lo: 'g3', v: 0.45 }) },
      { i: 'pizzicato', n: 'Gehender Bass', vol: -6, hall: 0.3, ...in_('A B C', { p: '0 2 3 2', step: 1, lo: 'g2', v: 0.58 }) },
      { i: 'glasharfe', n: 'Funken, Unruhe', from: 1, vol: -12, pan: 0.45, hall: 0.65, echo: 0.6, ...in_('A B', { p: '. . 7 . . 9 . 8', step: 2, lo: 'g3', v: 0.4 }) },
      { i: 'harmonium', n: 'Fläche, Unruhe', from: 1, vol: -14, wide: 1, hall: 0.5, ...in_('A B C Z', { pad: 4, lo: 'g3', hi: 'e5', v: 0.5 }) },
      { i: 'rahmentrommeln', n: 'Swing-Trommel', from: 2, vol: -9, ...in_('A B C', { beat: { 36: 'X.....x...x.....', 38: '....x.......x...', 42: 'x.ox x.ox x.ox x.ox'.replace(/ /g, '') } }) },
      { i: 'cister', n: 'Nachschläge', from: 2, vol: -11, pan: -0.3, strum: 8, ...in_('A B', { p: '. x . x . x . x', step: 2, lo: 'g3', v: 0.45 }) },
      { i: 'trompeten', n: 'Trompete, Höhepunkt', from: 3, vol: -10, hall: 0.5, echo: 0.35, A: { l: FARBE_A, up: -12, v: 0.6 } },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -11, hall: 0.6, ...in_('A B C Z', { pad: 3, lo: 'a4', hi: 'f#5', v: 0.55 }) },
      { i: 'glockenspiel', n: 'Glockenspiel, Höhepunkt', from: 3, vol: -13, hall: 0.55, echo: 0.4, C: { p: '0 2 4 6 8 6 4 2', step: 4, lo: 'g4', v: 0.38 }, B: { p: '. . . 4 . . 6 .', step: 2, lo: 'g4', v: 0.36 } },
    ],
  },

  // ============================================================================================ sanft
  {
    id: 'fuchsbau', mood: 'sanft', name: 'Fuchsbau im Schnee', about: 'Sanft, ein kleiner Zweivierteltakt. Eine Spieluhr klingelt in Sechzehnteln, die Harfe singt, im warmen Bau brummt das alte Rohr.', bpm: 92, beats: 2, key: 'bb major', hall: 'kammer', repeats: 2,
    parts: { I: ['Schneefall', 4, 'Bb | F | Bb | F'], A: ['Kleine Spuren', 8, 'Bb | Eb | Bb | F | Gm | Eb | F | Bb'], B: ['Warm im Bau', 8, 'Eb | Bb | Cm | F | Eb | Bb | Cm F | Bb'], A2: ['Spuren, zu zweit', 8, 'Bb | Eb | Bb | F | Gm | Eb | F | Bb'], Z: ['Eingeschlafen', 4, 'Eb | F | Bb | Bb'] },
    order: 'I A B A2 B A Z',
    tracks: [
      { i: 'glockenspiel', n: 'Spieluhr', vol: -8, hall: 0.5, ...in_('I A A2 Z', { p: '0 2 3 4 5 4 3 2', step: 4, lo: 'bb4', v: 0.36 }) },
      { i: 'harfe', n: 'Harfe, Melodie', hall: 0.45, human: 12, A: FUCHS_A, A2: FUCHS_A, Z: "eb5:.5 g5 bb5:1 | a5:.5 f5 c5:1 | d5:2' | ~:2" },
      { i: 'hirtenhorn', n: 'Altes Rohr', vol: -2, hall: 0.45, B: FUCHS_B },
      { i: 'cello', n: 'Cello, zweite Stimme', vol: -3, hall: 0.4, pan: 0.2, A2: 'bb3:1 d4 | eb4:1 g3 | f3:1 bb3 | a3:2 | bb3:1 g3 | eb3:2 | f3:1 a3 | bb3:2' },
      { i: 'celli', vol: -11, hall: 0.35, ...in_('A B A2 Z', { p: '0-------', step: 4, lo: 'd2', v: 0.45 }) },
      { i: 'pizzicato', n: 'Pfoten, Unruhe', from: 1, vol: -11, pan: 0.3, ...in_('A B A2', { p: '0 . 2 .', step: 2, lo: 'bb2', v: 0.5 }) },
      { i: 'kleinzeug', n: 'Triangel', from: 1, vol: -15, ...in_('A B A2', { beat: { 41: 'x.......o.......' } }) },
      { i: 'rahmentrommeln', n: 'Fingertrommel', from: 2, vol: -12, ...in_('A B A2', { beat: { 39: 'x.o.x.o.', 44: 'o.......' } }) },
      { i: 'laute', n: 'Laute, Kampf', from: 2, vol: -8, pan: -0.25, hall: 0.3, ...in_('A B A2', { p: '0 2 3 2', step: 2, lo: 'bb2', v: 0.5 }) },
      { i: 'streicher', n: 'Streicher, Höhepunkt', from: 3, vol: -10, hall: 0.5, A: { l: FUCHS_A, up: -12, v: 0.55 }, A2: { l: FUCHS_A, up: -12, v: 0.55 }, B: { pad: 3, lo: 'bb3', hi: 'f5', v: 0.5 } },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -12, hall: 0.6, ...in_('A B A2 Z', { pad: 3, lo: 'f4', hi: 'd5', v: 0.52 }) },
    ],
  },
  {
    id: 'spinnerin', mood: 'sanft', name: 'Abendlied der Spinnerin', about: 'Sanft, die Harfe läuft in Triolen wie ein Spinnrad. Zwei Flöten singen im Duett, später summen Stimmen die zweite Strophe.', bpm: 76, key: 'e major', hall: 'kammer', repeats: 2,
    parts: { I: ['Rad', 2, 'E | A/E'], A: ['Faden', 8, 'E | C#m | A | B | E | G#m | A | B'], B: ['Garn', 8, 'A | B | G#m | C#m | A | B | F#m | B'], Z: ['Ruhe', 4, 'A | B | E | E'] },
    order: 'I A B A B Z',
    tracks: [
      { i: 'harfe', n: 'Spinnrad', vol: -3, hall: 0.4, human: 10, ...in_('I A B Z', { p: '0 2 3 4 3 2', step: 3, lo: 'e2', v: 0.42 }) },
      { i: 'altfloete', n: 'Erste Flöte', hall: 0.5, pan: 0.15, A: SPIN_HOCH_A, B: SPIN_HOCH_B, Z: "c#6:2 a5 | b5:2 d#5 | e5:4' | ~:4" },
      { i: 'bassfloete', n: 'Zweite Flöte', vol: -2, hall: 0.5, pan: -0.15, A: SPIN_TIEF_A },
      { i: 'summen', n: 'Summen', vol: -3, hall: 0.5, B: SPIN_TIEF_B },
      { i: 'kleinzeug', n: 'Das Rad', vol: -14, to: 1, ...in_('I A', { step: 3, beat: { 37: 'o...o...o...' } }) },
      { i: 'cello', n: 'Cello, Unruhe', from: 1, vol: -7, hall: 0.4, ...in_('A B Z', { p: '0-----------', step: 3, lo: 'e2', v: 0.5 }) },
      { i: 'psalter', n: 'Glanz, Unruhe', from: 1, vol: -11, pan: 0.4, hall: 0.55, ...in_('A B', { p: '. . 5 . . 6', step: 3, lo: 'e4', v: 0.4 }) },
      { i: 'rahmentrommeln', n: 'Triolen-Trommel', from: 2, vol: -11, ...in_('A B', { step: 3, beat: { 36: 'X.....x.....', 39: '..o..o..o..o' } }) },
      { i: 'laute', n: 'Laute, Kampf', from: 2, vol: -8, pan: -0.3, hall: 0.3, ...in_('A B', { p: '0 . 3 4 . 3', step: 3, lo: 'e3', v: 0.48 }) },
      { i: 'streicher', n: 'Streicher, Höhepunkt', from: 3, vol: -11, hall: 0.5, ...in_('A B Z', { pad: 3, lo: 'g#3', hi: 'e5', v: 0.55 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -7, hall: 0.5, A: { l: SPIN_TIEF_A, up: -12, v: 0.58 } },
      { i: 'frauenchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, hall: 0.6, B: { l: SPIN_HOCH_B, up: -12, v: 0.55 } },
    ],
  },

  // ============================================================================================ bedrohlich
  {
    id: 'brunnen', mood: 'bedrohlich', name: 'Das Ding im Brunnen', about: 'Bedrohlich, im 5/4. Ein Bass hämmert immer dieselbe Figur, darüber nur Cluster und Knochen. Es klettert herauf, und oben am Rand wartet das Kriegshorn.', bpm: 116, beats: 5, key: 'c octatonic', hall: 'gruft', repeats: 2,
    parts: { I: ['Tief unten', 4, 'Cm | Cm | Db | Cm'], A: ['Ostinato', 8, 'Cm | Cm | Db | Cm | Cm | Ebm | Db | C'], B: ['Es klettert', 8, 'Ebm | Am | Ebm | Am | Gb | A | Gb | Db'], C: ['Oben am Rand', 8, 'Cm | Db | Cm | Db | Cm | Db | Ebm | C'], Z: ['Zurück ins Dunkel', 4, 'Db | Cm | Db | Cm'] },
    order: 'I A B A C B C Z',
    tracks: [
      { i: 'celli', n: 'Hämmernder Bass', vol: -3, hall: 0.35, I: rep(OST, 4), A: rep(OST, 8), B: { l: rep(OST, 8), up: 3 }, C: rep(OST, 8), Z: rep(OST, 4) },
      { i: 'stillechor', n: 'Cluster', vol: -8, hall: 0.65, ...in_('A C', { l: BRUNNEN_CLUSTER }), Z: "db4+d4:5' | ~:5 | c4+db4:5' | ~:5" },
      { i: 'bassfloete', n: 'Es klettert', hall: 0.55, B: BRUNNEN_B },
      { i: 'kriegshorn', n: 'Kriegshorn am Rand', vol: -5, hall: 0.55, C: BRUNNEN_C },
      { i: 'kleinzeug', n: 'Knochen', vol: -11, hall: 0.5, ...in_('I A B C Z', { beat: { 39: '..........o.........', 40: '.......o............' } }) },
      { i: 'pizzicato', n: 'Stiche, Unruhe', from: 1, vol: -9, pan: 0.3, ...in_('A B C', { p: '. . . . . . . . 0 .', step: 2, lo: 'c4', v: 0.6 }) },
      { i: 'kleinzeug', n: 'Herzschlag', from: 1, vol: -7, ...in_('A B C', { beat: { 44: 'X...x...............' } }) },
      { i: 'streicherkurz', n: 'Striche doppeln den Bass', from: 2, vol: -9, human: 4, A: { l: rep(OST, 8), up: 12 }, B: { l: rep(OST, 8), up: 15 }, C: { l: rep(OST, 8), up: 12 } },
      { i: 'kriegstrommeln', n: 'Trommeln im 5/4', from: 2, vol: -6, human: 4, ...in_('A B C', { beat: { 36: 'X.....x.......x.....', 37: '........x.......x...', 40: '..o...o...o...o...o.' } }) },
      { i: 'pauken', n: 'Pauken, Kampf', from: 2, vol: -8, C: rep(OST, 8) },
      { i: 'posaunen', n: 'Blech-Cluster, Höhepunkt', from: 3, vol: -9, ...in_('A B C', { l: 'c3+db3:5 | ~:5 | eb3+e3:5 | ~:5 | c3+db3:5 | ~:5 | f#3+g3:5 | c3+g3:5' }) },
      { i: 'maennerchor', n: 'Chor, Höhepunkt', from: 3, vol: -9, hall: 0.6, ...in_('A B C Z', { pad: 3, lo: 'c3', hi: 'g4', v: 0.66 }) },
      { i: 'kriegstrommeln', n: 'Gong und Erdschlag', from: 3, vol: -8, ...in_('A B C', { beat: { 46: 'x.......................................', 47: '..........x.........' } }) },
    ],
  },
  {
    id: 'jagd', mood: 'bedrohlich', name: 'Die Jagd beginnt', about: 'Bedrohlich, ein phrygischer 6/8-Galopp. Erst nur Zupfer und eine tiefe Flöte auf der Fährte, dann Jagdhorn, Trommeln und Trompeten. Ganz oben zieht das Tempo an.', bpm: 156, beats: 6, unit: 8, key: 'g phrygian', hall: 'halle', rush: 0.1, repeats: 2,
    parts: { I: ['Witterung', 4, 'Gm | Ab | Gm | Gm'], A: ['Fährte', 8, 'Gm | Ab | Gm | Fm | Eb | Ab | Fm | Gm'], B: ['Hetzjagd', 8, 'Cm | Ab | Bb | Gm | Cm | Ab | Bb | Gm'], C: ['Gestellt', 4, 'Ab | Ab | Gm | Gm'], Z: ['Entkommen?', 4, 'Ab | Gm | Ab | Gm'] },
    order: 'I A B A C B C A Z',
    tracks: [
      { i: 'pizzicato', n: 'Galopp', vol: -4, hall: 0.3, ...in_('I A B C Z', { p: '0 . 0 0 . 0', step: 2, lo: 'g2', v: 0.6 }) },
      { i: 'bassfloete', n: 'Auf der Fährte', hall: 0.5, A: JAGD_A, Z: "ab4:3 | g4:3 | ab4:3' | g4:3'" },
      { i: 'fiedel', hall: 0.4, B: JAGD_B },
      { i: 'kriegshorn', n: 'Gestellt', vol: -6, hall: 0.55, C: 'ab2:3 | ~:3 | g2:3 | ~:3' },
      { i: 'kleinzeug', n: 'Rascheln', vol: -12, hall: 0.4, ...in_('I A', { step: 2, beat: { 40: 'o.....', 39: '...o..' } }) },
      { i: 'rahmentrommeln', n: 'Hufe, Unruhe', from: 1, vol: -9, ...in_('A B C', { step: 2, beat: { 37: 'x.xx.x' } }) },
      { i: 'cello', n: 'Cello, Unruhe', from: 1, vol: -5, hall: 0.4, A: 'g3:3 | ab3:3 | g3:3 | f3:3 | eb3:3 | ab3:3 | f3:3 | g3:3' },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -8, human: 4, ...in_('A B C', { p: '0 0 2 0 0 2 0 0 3 0 2 0', step: 4, lo: 'g2', v: 0.6, gate: 0.8 }) },
      { i: 'kriegstrommeln', n: 'Kriegstrommeln', from: 2, vol: -6, human: 4, ...in_('A B C', { beat: { 36: 'X.....x.....', 38: '...x.....x.x', 40: 'o.o.o.o.o.o.' } }) },
      { i: 'waldhorn', n: 'Jagdhorn, Kampf', from: 2, vol: -5, hall: 0.5, B: 'c4:1.5 g4 | ab4:1.5 eb4 | bb3:1.5 f4 | g4:3 | c4:1.5 g4 | ab4:1.5 c5 | bb4:1.5 f4 | g4:3' },
      { i: 'trompeten', n: 'Trompeten, Höhepunkt', from: 3, vol: -9, hall: 0.45, A: { l: JAGD_A, up: 12, v: 0.66 } },
      { i: 'posaunen', n: 'Blech, Höhepunkt', from: 3, vol: -10, ...in_('A B C', { pad: 3, lo: 'g2', hi: 'd4', v: 0.72 }) },
      { i: 'maennerchor', n: 'Chor, Höhepunkt', from: 3, vol: -10, hall: 0.55, ...in_('A B C Z', { pad: 3, lo: 'd3', hi: 'g4', v: 0.66 }) },
    ],
  },

  // ============================================================================================ episch
  {
    id: 'sternenerbe', mood: 'episch', name: 'Das Erbe der Sterne', about: 'Episch. Eine einzelne Stimme, ein Cello schwört, ein Horn bricht auf, die Streicher stimmen die Hymne an. Am Ende wendet sich alles nach Dur. Auf der höchsten Stufe spielen Orgel, Chor und Trompeten mit.', bpm: 72, key: 'd aeolian', hall: 'dom', rush: 0.05, repeats: 1,
    parts: { P: ['Prolog', 4, 'Dm | Bb | F | C'], A: ['Der Schwur', 8, 'Dm | Bb | F | C | Dm | Gm | Bb | A'], B: ['Aufbruch', 8, 'Dm | C | Bb | A | Dm | C | Bb C | Dm'], C: ['Hymne', 8, 'Bb | F | C | Dm | Bb | F | Gm | A'], D: ['Das Licht', 8, 'D | Bm | G | A | D | Bm | G A | D'], Z: ['Epilog', 4, 'G | A | D | D'] },
    order: 'P A B C B C D Z',
    tracks: [
      { i: 'sopran', n: 'Prolog', hall: 0.7, P: 'a4:3 d5:1 | f5:4 | c5:2 a4 | g4:4' },
      { i: 'cello', n: 'Der Schwur', hall: 0.5, A: SCHWUR },
      { i: 'waldhorn', n: 'Horn, Aufbruch', hall: 0.5, B: AUFBRUCH },
      { i: 'streicher', n: 'Streicher, Hymne', vol: -1, hall: 0.5, C: HYMNE, D: LICHT, Z: "b5:2 d6 | c#6:2 e6 | d6:4' | ~:4" },
      { i: 'harfe', n: 'Harfe, Bögen', vol: -5, hall: 0.5, ...in_('P A', { p: '0 2 3 4 5 6 7 8 . . . . . . . .', step: 4, lo: 'd2', v: 0.45 }) },
      { i: 'celli', vol: -7, hall: 0.4, ...in_('A B C D Z', { p: '0---0---', step: 2, lo: 'd2', v: 0.58 }) },
      { i: 'turmglocke', vol: -9, hall: 0.65, P: "d3:4! | r:4 | r:4 | a2:4'", Z: "r:4 | r:4 | d3:4' | r:4" },
      { i: 'streicherkurz', n: 'Antrieb, Unruhe', from: 1, vol: -9, human: 4, ...in_('B C D', { p: '0 0 2 0 3 0 2 0', step: 4, lo: 'd3', v: 0.58, gate: 0.8 }) },
      { i: 'stillechor', n: 'Atem, Unruhe', from: 1, vol: -11, hall: 0.65, ...in_('P A B', { pad: 3, lo: 'd4', hi: 'a5', v: 0.52 }) },
      { i: 'pauken', n: 'Pauken, Kampf', from: 2, vol: -7, ...in_('B C D', { p: '0 . . . 0 . 0 0 0 . . . 0 . . .', step: 4, lo: 'd2', v: 0.6 }) },
      { i: 'kriegstrommeln', n: 'Trommeln, Kampf', from: 2, vol: -7, human: 4, ...in_('B C D', { beat: { 36: 'X.......x.......', 37: '....x.......x.x.', 40: 'x.x.x.x.x.x.x.x.' } }) },
      { i: 'waldhorn', n: 'Hörner, Hymne', from: 2, vol: -5, hall: 0.5, C: { l: HYMNE, up: -12, v: 0.65 }, D: { l: LICHT, up: -12, v: 0.65 } },
      { i: 'trompeten', n: 'Trompeten, Höhepunkt', from: 3, vol: -6, hall: 0.5, C: { l: HYMNE, v: 0.72 }, D: { l: LICHT, v: 0.72 } },
      { i: 'maennerchor', n: 'Männerchor, Höhepunkt', from: 3, vol: -7, hall: 0.6, ...in_('B C D Z', { pad: 3, lo: 'd3', hi: 'g4', v: 0.7 }) },
      { i: 'frauenchor', n: 'Frauenchor, Höhepunkt', from: 3, vol: -8, hall: 0.65, C: { l: HYMNE, v: 0.62 }, D: { pad: 3, lo: 'a4', hi: 'f#5', v: 0.6 } },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -11, hall: 0.65, ...in_('C D Z', { pad: 4, lo: 'd2', hi: 'd4', v: 0.62 }) },
      { i: 'kriegstrommeln', n: 'Becken, Höhepunkt', from: 3, vol: -9, ...in_('C D', { beat: { 44: 'x...............................', 45: '........................x.......' } }) },
    ],
  },
  {
    id: 'letzteardun', mood: 'episch', name: 'Die Letzten von Ardun', about: 'Episch und nachdenklich: eine Passacaglia. Unten derselbe Bass, achtmal, ohne Ende. Darüber erst ein Cello allein, dann antwortet die Fiedel, die Flöte erinnert sich, eine Stimme klagt, und zuletzt tragen alle das erste Lied.', bpm: 60, beats: 3, key: 'd aeolian', hall: 'dom', repeats: 1,
    parts: { V1: ['Was übrig ist', 8, 'Dm | C | Bb | A | Gm | Dm/F | Gm | A'], V2: ['Eine Stimme antwortet', 8, 'Dm | C | Bb | A | Gm | Dm/F | Gm | A'], V3: ['Die Erinnerung', 8, 'Dm | C | Bb | A | Gm | Dm/F | Gm | A'], V4: ['Die Klage', 8, 'Dm | C | Bb | A | Gm | Dm/F | Gm | A'], V5: ['Was bleibt', 8, 'Dm | C | Bb | A | Gm | Dm/F | Gm | A'], Z: ['Asche', 4, 'Gm | A | Dm | Dm'] },
    order: 'V1 V2 V3 V4 V5 Z',
    tracks: [
      { i: 'celli', n: 'Der Bass, der bleibt', vol: -4, hall: 0.45, ...in_('V1 V2 V3 V4 V5', { l: GROUND }), Z: "g2:3 | a2:3 | d2:3' | ~:3" },
      { i: 'cello', n: 'Cello allein', hall: 0.5, pan: 0.1, V1: ARDUN_1, V2: 'd4:3 | e4:3 | f4:3 | e4:3 | d4:3 | c4:3 | bb3:3 | c#4:3', Z: "bb3:3 | a3:3 | d4:3' | ~:3" },
      { i: 'fiedel', n: 'Die Antwort', hall: 0.5, pan: -0.15, V2: ARDUN_2 },
      { i: 'altfloete', n: 'Die Erinnerung', hall: 0.55, V3: ARDUN_3 },
      { i: 'sopran', n: 'Die Klage', hall: 0.65, V4: ARDUN_4 },
      { i: 'streicher', n: 'Alle tragen das erste Lied', vol: -2, hall: 0.55, V5: { l: ARDUN_1, up: 12, v: 0.68 } },
      { i: 'harfe', vol: -7, pan: -0.3, hall: 0.5, ...in_('V3 V4 V5', { p: '0 2 3 4 3 2', step: 2, lo: 'd3', v: 0.42 }) },
      { i: 'stillechor', n: 'Atem, Unruhe', from: 1, vol: -11, hall: 0.7, ...in_('V2 V3 V4 V5', { pad: 3, lo: 'd4', hi: 'a5', v: 0.5 }) },
      { i: 'klangschale', n: 'Schale, Unruhe', from: 1, vol: -9, hall: 0.7, ...in_('V1 V2 V3 V4 V5', { p: '0 . . . . . . . . . . . . . . . . . . . . . . .', step: 2, lo: 'd3', v: 0.5 }) },
      { i: 'pauken', n: 'Pauken, Kampf', from: 2, vol: -8, ...in_('V3 V4 V5', { l: PAUK }) },
      { i: 'kriegstrommeln', n: 'Langsame Trommel', from: 2, vol: -10, ...in_('V3 V4 V5', { beat: { 37: 'X...........', 38: '........o...' } }) },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -10, ...in_('V4 V5', { p: '0 . 2 . 3 .', step: 2, lo: 'd3', v: 0.55, gate: 0.8 }) },
      { i: 'waldhorn', n: 'Horn, Höhepunkt', from: 3, vol: -5, hall: 0.55, V5: { l: ARDUN_1, v: 0.68 }, V4: { l: ARDUN_4, up: -12, v: 0.6 } },
      { i: 'maennerchor', n: 'Männerchor, Höhepunkt', from: 3, vol: -8, hall: 0.65, ...in_('V4 V5 Z', { pad: 3, lo: 'd3', hi: 'g4', v: 0.66 }) },
      { i: 'frauenchor', n: 'Frauenchor, Höhepunkt', from: 3, vol: -9, hall: 0.7, V5: { l: ARDUN_4, v: 0.62 }, Z: { pad: 3, lo: 'a4', hi: 'f5', v: 0.55 } },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -12, hall: 0.65, ...in_('V5', { l: GROUND, up: -12, v: 0.6 }), Z: { pad: 4, lo: 'd2', hi: 'd4', v: 0.55 } },
      { i: 'roehrenglocken', n: 'Glocken, Höhepunkt', from: 3, vol: -11, hall: 0.65, V5: "d5:3' | r:3 | r:3 | r:3 | d5:3' | r:3 | r:3 | a4:3'" },
    ],
  },
  {
    id: 'risssingt', mood: 'episch', name: 'Wo der Riss singt', about: 'Episch, im 7/4 und phrygisch-Dur. Männer singen in leeren Quinten, eine Frauenstimme steigt darüber, die Schlüsselfidel reißt den Raum auf. Auf der höchsten Stufe donnern Orgel, Posaunen und Gong.', bpm: 84, beats: 7, key: 'c# phrygianDom', hall: 'gruft', repeats: 2,
    parts: { I: ['Der Spalt', 2, 'C# | D'], A: ['Gesang der Tiefe', 8, 'C# | D | C# | Bm | C# | D | Bm | C#'], B: ['Die Fäden', 8, 'F#m | D | A | C# | F#m | D | Bm | C#'], C: ['Durch den Riss', 8, 'D | D | C# | C# | Bm | A | D | C#'], Z: ['Nachhall', 2, 'D | C#'] },
    order: 'I A B A C B C Z',
    tracks: [
      { i: 'maennerchor', n: 'Gesang in Quinten', vol: -1, hall: 0.6, A: CHANT, Z: "d3+a3:7 | c#3+g#3:7'" },
      { i: 'sopran', n: 'Stimme über dem Riss', hall: 0.65, B: RISS_B },
      { i: 'schluesselfidel', n: 'Schlüsselfidel', hall: 0.5, C: RISS_C },
      { i: 'drehleier', n: 'Bordun', vol: -9, hall: 0.45, ...in_('I A B C Z', { pad: 2, lo: 'c#4', hi: 'g#4', v: 0.55 }) },
      { i: 'celli', n: 'Orgelpunkt', vol: -8, hall: 0.4, ...in_('A B C', { p: '0-------------', step: 2, lo: 'c#2', v: 0.55 }) },
      { i: 'klangschale', vol: -7, hall: 0.7, I: "c#3:7' | d3:7'", Z: "r:7 | c#3:7'" },
      { i: 'kleinzeug', n: 'Knochen, Unruhe', from: 1, vol: -10, ...in_('A B C', { step: 2, beat: { 39: 'x.x.x.x.....x.', 43: 'o.............' } }) },
      { i: 'zungenspiel', n: 'Fäden, Unruhe', from: 1, vol: -8, pan: 0.35, hall: 0.5, echo: 0.35, ...in_('A B C', { p: '0 2 1 0 2 1 0 3 2 . 4 3 2 .', step: 2, lo: 'c#3', v: 0.45 }) },
      { i: 'kriegstrommeln', n: 'Trommeln im 7/4', from: 2, vol: -6, human: 4, ...in_('A B C', { step: 2, beat: { 36: 'X...X...x.x...', 37: '..x...x.....x.', 47: 'x.............' } }) },
      { i: 'streicherkurz', n: 'Striche, Kampf', from: 2, vol: -9, human: 4, ...in_('B C', { p: '0 0 2 0 0 2 0 0 3 0 0 2 0 0', step: 4, lo: 'c#3', v: 0.6, gate: 0.8 }) },
      { i: 'frauenchor', n: 'Frauen in Quinten, Höhepunkt', from: 3, vol: -8, hall: 0.65, A: { l: CHANT, up: 12, v: 0.6 }, C: { pad: 3, lo: 'c#4', hi: 'a5', v: 0.58 } },
      { i: 'posaunen', n: 'Posaunen, Höhepunkt', from: 3, vol: -8, A: { l: CHANT, v: 0.72 }, B: { pad: 3, lo: 'a2', hi: 'e4', v: 0.72 } },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -11, hall: 0.65, ...in_('A B C Z', { pad: 4, lo: 'c#2', hi: 'c#4', v: 0.6 }) },
      { i: 'kriegstrommeln', n: 'Gong, Höhepunkt', from: 3, vol: -7, ...in_('A B C', { step: 2, beat: { 46: 'x.......................................................' } }) },
    ],
  },
  {
    id: 'glutueberhallstein', mood: 'episch', name: 'Glut über Hallstein', about: 'Episch, eine Schlacht, die zur Siegeshymne wird. Horn sammelt, die Fiedel stürmt, das Cello hält inne, die Flöte trägt den Sieg. Auf der höchsten Stufe Trompeten, beide Chöre, Orgel und ein schnelleres Tempo.', bpm: 138, key: 'e aeolian', hall: 'halle', rush: 0.08, repeats: 2,
    parts: { I: ['Der Funke', 4, 'Em | C | D | Em'], A: ['Sammeln', 8, 'Em | C | G | D | Em | C | Am | B'], B: ['Ansturm', 8, 'Em | D | C | B | Em | D | C | B'], C: ['Der Wendepunkt', 8, 'C | D | Em | Em | C | D | B | B'], D: ['Sieg der Glut', 8, 'G | D | Em | C | G | D | C D | E'], Z: ['Rauch', 4, 'C | D | E | E'] },
    order: 'I A B C B D Z',
    tracks: [
      { i: 'waldhorn', n: 'Horn sammelt', hall: 0.5, A: GLUT_A },
      { i: 'fiedel', n: 'Fiedel stürmt', hall: 0.4, B: GLUT_B },
      { i: 'cello', n: 'Cello hält inne', hall: 0.45, C: 'c4:4 | d4:4 | e4:2 g4 | b3:4 | a3:2 c4 | b3:2 d4 | f#4:4 | d#4:4' },
      { i: 'holzfloete', n: 'Flöte trägt den Sieg', hall: 0.5, D: GLUT_D, Z: "c6:2 e6 | d6:2 f#5 | g#5:4' | ~:4" },
      { i: 'pizzicato', n: 'Antrieb', vol: -6, hall: 0.3, ...in_('A B D', { p: '0 0 2 0 3 0 2 0', step: 2, lo: 'e2', v: 0.58 }) },
      { i: 'celli', vol: -7, hall: 0.35, ...in_('A B C D Z', { p: '0---0-0-', step: 2, lo: 'e2', v: 0.58 }) },
      { i: 'pauken', n: 'Wirbel', vol: -8, I: { p: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0', step: 4, lo: 'e2', v: 0.35 } },
      { i: 'streicherkurz', n: 'Sechzehntel, Unruhe', from: 1, vol: -8, human: 4, ...in_('A B D', { p: '0 0 2 0 3 0 2 0', step: 4, lo: 'e3', v: 0.6, gate: 0.8 }) },
      { i: 'rahmentrommeln', n: 'Trommel, Unruhe', from: 1, to: 1, vol: -9, ...in_('A B C D', { beat: { 36: 'X...x...', 42: 'o.o.o.o.' } }) },
      { i: 'kriegstrommeln', n: 'Sturm', from: 2, vol: -5, human: 4, ...in_('A B D', { beat: { 36: 'X..x..x.X..x..x.', 37: '..x..x....x..x..', 39: '......x.......xx', 40: 'x.x.x.x.x.x.x.x.' } }), C: { beat: { 36: 'X...............', 37: '........x.....x.', 38: '............x...' } } },
      { i: 'posaunen', n: 'Posaunen-Riff, Kampf', from: 2, vol: -7, B: GLUT_RIFF, D: { pad: 3, lo: 'g2', hi: 'd4', v: 0.72 } },
      { i: 'trompeten', n: 'Trompeten, Höhepunkt', from: 3, vol: -6, hall: 0.45, A: { l: GLUT_A, up: 12, v: 0.72 }, D: { l: GLUT_D, up: -12, v: 0.72 } },
      { i: 'maennerchor', n: 'Männerchor, Höhepunkt', from: 3, vol: -7, hall: 0.55, ...in_('A B C D Z', { pad: 3, lo: 'e3', hi: 'g4', v: 0.7 }) },
      { i: 'frauenchor', n: 'Frauenchor, Höhepunkt', from: 3, vol: -8, hall: 0.6, ...in_('A C D Z', { pad: 3, lo: 'b4', hi: 'g5', v: 0.6 }) },
      { i: 'kathedralorgel', n: 'Orgel, Höhepunkt', from: 3, vol: -11, hall: 0.6, ...in_('C D Z', { pad: 4, lo: 'e2', hi: 'e4', v: 0.6 }) },
      { i: 'kriegstrommeln', n: 'Becken, Höhepunkt', from: 3, vol: -9, ...in_('A B D', { beat: { 44: 'x...............................', 45: '........................x.......' } }) },
    ],
  },
];
