// Vaelith – Atem zwischen den Knoten
// Ruhiger Testsong für das neue Score-System.
// Zwei Instrumente, langsames Tempo und eine zurückhaltende Variation des Geflecht-Motivs.
//
// Dieses Modul exportiert eine Songdefinition im selben Format wie orte.js.
// src/data/music/index.js registriert sie automatisch in der mitgelieferten Musikbibliothek.

export const TESTSONG = {
  id: 'vaelith-atmen',
  name: 'Atem zwischen den Knoten',
  about: 'Ein stiller Moment, in dem das Geflecht fern und doch lebendig klingt. Okarina und Harfe tragen eine ruhige, eigenständige Melodie, die das Vaelith-Motiv anklingen lässt.',
  kind: 'song',
  bpm: 62,
  beats: 4,
  unit: 4,
  swing: 0,
  rush: 0,
  key: 'd aeolian',
  hall: 'feld',
  vol: -1,
  repeats: 1,

  parts: {
    I: ['Ein ferner Atem', 4, 'Dm | Bb | F | Am'],
    A: ['Das leise Geflecht', 8, 'Dm | Bb | F | C | Dm | Gm | Am | Dm'],
    B: ['Ein Licht im Dunkel', 4, 'Bb | F | C | Dm'],
    Z: ['Was bleibt', 4, 'Gm | Bb | Am | Dm'],
  },

  order: 'I A B A Z',

  tracks: [
    {
      i: 'okarina',
      n: 'Stimme des Geflechts',
      vol: 0,
      pan: 0.08,
      hall: 0.48,
      human: 12,
      I: "d5:2 a5:2 | g5:1 f5:1 e5:2 | d5:2 f5:2 | a4:4",
      A: "d5:1 a5:2 g5:1 | f5:2 e5:1 d5:1 | e5:1 g5:2 f5:1 | e5:2 c5:2 | d5:1 a5:2 g5:1 | bb5:2 a5:1 g5:1 | f5:1 e5:1 d5:2 | a4:4",
      B: "f5:2 a5:1 g5:1 | f5:2 e5:2 | g5:1 a5:1 c6:2 | a5:2 g5:1 d5:1",
      Z: "d5:2 f5:2 | e5:2 d5:2 | c5:2 e5:2 | d5:4'",
    },
    {
      i: 'harfe',
      n: 'Nachhall',
      vol: -6,
      pan: -0.22,
      hall: 0.42,
      human: 16,
      strum: 5,
      I: { p: '0 - 2 - 3 - 2 -', step: 2, lo: 'd3', v: 0.34 },
      A: { p: '0 - 2 - 3 - 2 -', step: 2, lo: 'd3', v: 0.38 },
      B: { p: '0 - 2 - 3 - 5 - 3 -', step: 2, lo: 'bb2', v: 0.36 },
      Z: { p: '0 - 2 - 3 -', step: 2, lo: 'g2', v: 0.3 },
    },
  ],
};

export default TESTSONG;
