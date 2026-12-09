// Abschluss von Akt I nach dem Sieg über Ystra in der stillen Station (Story: documents/STORY_BIBEL_EMBERWILD.md).
// Gleiches Zeilenformat wie das Intro: {t, dur, text, cue, style?}; cues: 'throne', 'lava', 'sky', 'fields', 'town',
// 'hero', 'title'. Danach zeigt das Spiel ENDING_CARD und bringt den Helden zurück nach Hallstein.
// Sprachwahl: endingFor(locale) liefert die deutsche oder englische Fassung (Standard: Deutsch).

const ENDING_DE = [
  { t: 0.5, dur: 4.6, cue: 'throne', text: 'Ystra senkt die Klinge. Die Hüterin der Schwelle sieht dich lange an und tritt beiseite.' },
  { t: 5.6, dur: 4.4, cue: 'lava', text: 'Tief in der Station erwachen die Kristalllampen, eine nach der anderen. Eine Stimme aus Glas nennt einen Namen: deinen.' },
  { t: 10.4, dur: 4.2, cue: 'sky', text: 'Weit unten liegt der Weg nach Uldrun offen. Oben ist der Klangturm verstummt.' },
  { t: 15.0, dur: 5.0, cue: 'fields', text: 'In den Wendelauen wird das verwelkte Gras an den Wurzeln wieder grün.' },
  { t: 20.4, dur: 4.2, cue: 'town', text: 'In Hallstein zündet Maren eine Kerze für Aleit an. Sie brennt ruhig.' },
  { t: 25.0, dur: 5.2, cue: 'hero', text: 'Der Fremde mit den hellen Augen ist wieder fort. Aber du hast begonnen, das Geflecht zu hören, und es antwortet dir.' },
  { t: 30.8, dur: 4.0, cue: 'title', text: 'EMBERWILD', style: 'title' },
];

const ENDING_EN = [
  { t: 0.5, dur: 4.6, cue: 'throne', text: 'Ystra lowers her blade. The Keeper of the Threshold looks at you for a long time, and steps aside.' },
  { t: 5.6, dur: 4.4, cue: 'lava', text: 'Deep in the station the crystal lamps wake, one by one. A voice of glass speaks a name: yours.' },
  { t: 10.4, dur: 4.2, cue: 'sky', text: 'Far below, the road to Uldrun lies open. Above, the Chiming Tower has fallen silent.' },
  { t: 15.0, dur: 5.0, cue: 'fields', text: 'Across the Wendelauen the withered grass is turning green at the roots.' },
  { t: 20.4, dur: 4.2, cue: 'town', text: 'In Hallstein, Maren lights a candle for Aleit. It burns steady.' },
  { t: 25.0, dur: 5.2, cue: 'hero', text: 'The stranger with the pale eyes is gone again. But you have begun to hear the Weave, and it has begun to answer.' },
  { t: 30.8, dur: 4.0, cue: 'title', text: 'EMBERWILD', style: 'title' },
];

export const ENDING_DURATION = 35.5;

/** Karte nach der Sequenz (die Oberfläche setzt Name und Werte ein). */
const CARD_DE = {
  panel: 'Akt I – Das Vermächtnis',
  title: 'Die Schwelle ist offen',
  body: 'Die Station kennt dich jetzt, {name}. Das Geflecht ist nicht geheilt, aber es hört zu.',
  stats: ['Stufe {level}', '{kills} Gegner besiegt', '{deaths} Rekonstruktionen', 'Spielzeit {playtime}'],
  next: 'Härtere Wege stehen offen. Wähle an der Station einen neuen Schwierigkeitsgrad oder öffne einen Geflechtriss und finde heraus, wie tief die Wunde reicht.',
  button: 'Zurück nach Hallstein',
  unlocked: 'Freigeschaltet', open: 'Für dich offen',
};

const CARD_EN = {
  panel: 'Act I – The Legacy',
  title: 'The Threshold Opens',
  body: 'The station knows you now, {name}. The Weave is not healed, but it is listening.',
  stats: ['Level {level}', '{kills} foes defeated', '{deaths} reconstructions', 'Played {playtime}'],
  next: 'Harder roads now lie open. Choose a new difficulty at the station, or open a Weave Rift and see how deep the wound goes.',
  button: 'Return to Hallstein',
  unlocked: 'Unlocked', open: 'Open to you',
};

/** Abspann nach der Erzählung. Zeilen: {title}, {h} Überschrift, {t} Text, {gap} Abstand. */
const CREDITS_DE = [
  { title: 'EMBERWILD' },
  { t: 'Akt I – Das Vermächtnis' },
  { gap: 1 },
  { h: 'Entwicklung' }, { t: 'Das Emberwild-Team' },
  { gap: 1 },
  { h: 'Welt' }, { t: 'Burg Hallstein · Die Wendelauen · Der Klangturm' }, { t: 'Das versunkene Archiv · Die Glutschächte · Die stille Station' },
  { h: 'Resonanz-Pfade' }, { t: 'Glutwächter · Fadenweber · Echorufer' },
  { h: 'Die Leute von Hallstein' }, { t: 'Hauptmann Oswin Hagen · Maren Lichtweg · Hedda Brunnhart' }, { t: 'Tamsin Weel · Jorin · Ilka · Gerlach · Pim' },
  { h: 'Die Wächter' }, { t: 'Der Taktgeber · Archivar Morvel · Nereth, die Flutwächterin' }, { t: 'Der Schachtbrecher · Ystra, Hüterin der Schwelle' },
  { h: 'In Erinnerung an' }, { t: 'Aleit aus Wendelhain' },
  { h: 'Musik & Klang' }, { t: 'Live im Browser erzeugt, Note für Note' },
  { h: 'Technik' }, { t: 'Three.js und reines JavaScript' },
  { gap: 1 },
  { t: 'Danke, dass du der Glut gefolgt bist.' },
];

const CREDITS_EN = [
  { title: 'EMBERWILD' },
  { t: 'Act I – The Legacy' },
  { gap: 1 },
  { h: 'Development' }, { t: 'The Emberwild Team' },
  { gap: 1 },
  { h: 'World' }, { t: 'Hallstein Castle · The Wendelauen · The Chiming Tower' }, { t: 'The Sunken Archive · The Ember Shafts · The Silent Station' },
  { h: 'Resonance Paths' }, { t: 'Ember Warden · Threadweaver · Echo Caller' },
  { h: 'The Folk of Hallstein' }, { t: 'Captain Oswin Hagen · Maren Lichtweg · Hedda Brunnhart' }, { t: 'Tamsin Weel · Jorin · Ilka · Gerlach · Pim' },
  { h: 'The Wardens' }, { t: 'The Timekeeper · Archivist Morvel · Nereth, the Flood Warden' }, { t: 'The Shaftbreaker · Ystra, Keeper of the Threshold' },
  { h: 'In memory of' }, { t: 'Aleit of Wendelhain' },
  { h: 'Music & Sound' }, { t: 'Synthesized live in your browser, note by note' },
  { h: 'Engine' }, { t: 'Three.js and plain JavaScript' },
  { gap: 1 },
  { t: 'Thank you for following the ember.' },
];

/** Fassung für eine Sprache ('de' | 'en'); unbekannte Sprachen bekommen Deutsch. */
export function endingFor(locale) {
  const en = locale === 'en';
  return { lines: en ? ENDING_EN : ENDING_DE, card: en ? CARD_EN : CARD_DE, credits: en ? CREDITS_EN : CREDITS_DE };
}

// Rückwärtskompatible Exporte (deutsche Standardfassung).
export const ENDING = ENDING_DE;
export const ENDING_CARD = CARD_DE;
export const CREDITS = CREDITS_DE;
