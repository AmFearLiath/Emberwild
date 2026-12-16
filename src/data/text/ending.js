// Zwei Sequenzen (Story: documents/STORY_BIBEL_EMBERWILD.md):
//  * 'threshold': nach dem Sieg über Solvar in der stillen Station. Erzählung und Karte, KEIN Abspann: die Geschichte
//    geht weiter (Gerlach, „Inschriften der ersten Erbauer“).
//  * 'finale': nach der letzten Hauptquest des bisherigen Inhalts (ui/ending.js sucht sie über die höchste order).
//    Erzählung über Schwarz, dann der Abspann, dann eine Karte „Fortsetzung folgt“. Kommen neue Hauptquests dazu,
//    rückt das Finale automatisch mit ans Ende.
// Gleiches Zeilenformat wie das Intro: {t, dur, text, cue, style?}; cues: 'throne', 'lava', 'sky', 'fields', 'town',
// 'hero', 'title'. Danach zeigt das Spiel ENDING_CARD und bringt den Helden zurück nach Hallstein.
// Sprachwahl: endingFor(locale) liefert die deutsche oder englische Fassung (Standard: Deutsch).

const ENDING_DE = [
  { t: 0.5, dur: 4.6, cue: 'throne', text: 'Solvar kniet nieder und senkt die Siegelklinge. Seine drei Astrolabium-Ringe kommen zur Ruhe, und der Schwellenrichter tritt beiseite.' },
  { t: 5.6, dur: 4.4, cue: 'lava', text: 'Tief in der Station erwachen die Kristalllampen, eine nach der anderen. Eine Stimme aus Glas nennt einen Namen: deinen.' },
  { t: 10.4, dur: 4.2, cue: 'sky', text: 'Weit unten liegt der Weg nach Uldrun offen. Oben ist der Klangturm verstummt.' },
  { t: 15.0, dur: 5.0, cue: 'fields', text: 'In den Wendelauen wird das verwelkte Gras an den Wurzeln wieder grün.' },
  { t: 20.4, dur: 4.2, cue: 'town', text: 'In Hallstein zündet Maren eine Kerze für Aleit an. Sie brennt ruhig.' },
  { t: 25.0, dur: 5.2, cue: 'hero', text: 'Der Fremde mit den hellen Augen ist wieder fort. Aber du hast begonnen, das Geflecht zu hören, und es antwortet dir.' },
  { t: 30.8, dur: 4.0, cue: 'title', text: 'EMBERWILD', style: 'title' },
];

const ENDING_EN = [
  { t: 0.5, dur: 4.6, cue: 'throne', text: 'Solvar kneels and lowers his seal blade. His three astrolabe rings come to rest, and the Judge of the Threshold steps aside.' },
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
  panel: 'Das Vermächtnis – Die Schwelle',
  title: 'Die Schwelle ist offen',
  body: 'Die Station kennt dich jetzt, {name}. Das Geflecht ist nicht geheilt, aber es hört zu.',
  stats: ['Stufe {level}', '{kills} Gegner besiegt', '{deaths} Rekonstruktionen', 'Spielzeit {playtime}'],
  next: 'Gerlach wartet in Hallstein: Die Station hat Inschriften freigelegt, die seit dem Bruch niemand lesen konnte. Härtere Wege stehen ebenfalls offen, an der Station oder in einem Geflechtriss.',
  button: 'Zurück nach Hallstein',
  unlocked: 'Freigeschaltet', open: 'Für dich offen',
};

const CARD_EN = {
  panel: 'The Legacy – The Threshold',
  title: 'The Threshold Opens',
  body: 'The station knows you now, {name}. The Weave is not healed, but it is listening.',
  stats: ['Level {level}', '{kills} foes defeated', '{deaths} reconstructions', 'Played {playtime}'],
  next: 'Gerlach is waiting in Hallstein: the station has laid bare inscriptions no one has read since the Breaking. Harder roads are open too, at the station or in a Weave Rift.',
  button: 'Return to Hallstein',
  unlocked: 'Unlocked', open: 'Open to you',
};

/** Abspann nach der Erzählung. Zeilen: {title}, {h} Überschrift, {t} Text, {gap} Abstand. */
const CREDITS_DE = [
  { title: 'EMBERWILD' },
  { t: 'Akt I – Das Vermächtnis' }, { t: 'bis „Der im Kreuz der Ströme“' },
  { gap: 1 },
  { h: 'Entwicklung' }, { t: 'Das Emberwild-Team' },
  { gap: 1 },
  { h: 'Welt' }, { t: 'Burg Hallstein · Die Wendelauen · Der Klangturm' }, { t: 'Das versunkene Archiv · Die Glutschächte · Die stille Station' },
  { h: 'Resonanz-Pfade' }, { t: 'Glutwächter · Fadenweber · Echorufer' },
  { h: 'Die Leute von Hallstein' }, { t: 'Hauptmann Oswin Hagen · Maren Lichtweg · Hedda Brunnhart' }, { t: 'Tamsin Weel · Jorin · Ilka · Gerlach · Pim' },
  { h: 'Die Wächter' }, { t: 'Corvin Thale, der Fadenzieher · Archivar Morvel · Nereth, die Flutwächterin' }, { t: 'Der Schachtbrecher · Solvar, der Schwellenrichter' },
  { h: 'Das Geflecht' }, { t: 'Vaelith' },
  { h: 'In Erinnerung an' }, { t: 'Aleit aus Wendelhain' },
  { h: 'Musik & Klang' }, { t: 'Live im Browser erzeugt, Note für Note' },
  { h: 'Technik' }, { t: 'Three.js und reines JavaScript' },
  { gap: 1 },
  { t: 'Danke, dass du der Glut gefolgt bist.' },
];

const CREDITS_EN = [
  { title: 'EMBERWILD' },
  { t: 'Act I – The Legacy' }, { t: 'up to “The One Where the Streams Cross”' },
  { gap: 1 },
  { h: 'Development' }, { t: 'The Emberwild Team' },
  { gap: 1 },
  { h: 'World' }, { t: 'Hallstein Castle · The Wendelauen · The Chiming Tower' }, { t: 'The Sunken Archive · The Ember Shafts · The Silent Station' },
  { h: 'Resonance Paths' }, { t: 'Ember Warden · Threadweaver · Echo Caller' },
  { h: 'The Folk of Hallstein' }, { t: 'Captain Oswin Hagen · Maren Lichtweg · Hedda Brunnhart' }, { t: 'Tamsin Weel · Jorin · Ilka · Gerlach · Pim' },
  { h: 'The Wardens' }, { t: 'Corvin Thale, the Threadpuller · Archivist Morvel · Nereth, the Flood Warden' }, { t: 'The Shaftbreaker · Solvar, Judge of the Threshold' },
  { h: 'The Weave' }, { t: 'Vaelith' },
  { h: 'In memory of' }, { t: 'Aleit of Wendelhain' },
  { h: 'Music & Sound' }, { t: 'Synthesized live in your browser, note by note' },
  { h: 'Engine' }, { t: 'Three.js and plain JavaScript' },
  { gap: 1 },
  { t: 'Thank you for following the ember.' },
];

// Finale des bisherigen Inhalts: über Schwarz erzählt, danach Abspann und „Fortsetzung folgt“.
const FINALE_DE = [
  { t: 0.8, dur: 4.6, text: 'Im Ahnenhain liegt das Siegel offen, daneben summt ein Schwurstein. Die drei Ströme klingen, und der Orden hält Wache, ohne zu schweigen.' },
  { t: 6.0, dur: 4.6, text: 'In Hallstein steht ein Fremder mit hellen Augen am Rissobelisk und beantwortet Pims Fragen. Fast alle.' },
  { t: 11.2, dur: 4.8, text: 'Maren hat eine zweite Kerze neben die für Aleit gestellt. Sie weiß noch nicht, für wen.' },
  { t: 16.6, dur: 5.0, text: 'Tief unter dem Stein, hinter gebrochenen Knoten, liegt Uldrun. Irgendwo dort ist ein Abdruck einer Hand, nicht älter als ein Jahr.' },
  { t: 22.2, dur: 4.0, text: 'EMBERWILD', style: 'title' },
];
const FINALE_EN = [
  { t: 0.8, dur: 4.6, text: 'In the Ancestors’ Grove the seal lies open, an oath stone humming beside it. The three streams are sounding, and the Order keeps watch without silencing them.' },
  { t: 6.0, dur: 4.6, text: 'In Hallstein a stranger with pale eyes stands by the rift obelisk and answers Pim’s questions. Almost all of them.' },
  { t: 11.2, dur: 4.8, text: 'Maren has set a second candle beside Aleit’s. She does not know yet for whom.' },
  { t: 16.6, dur: 5.0, text: 'Deep beneath the stone, behind broken nodes, lies Uldrun. Somewhere down there is the print of a hand, no older than a year.' },
  { t: 22.2, dur: 4.0, text: 'EMBERWILD', style: 'title' },
];
export const FINALE_DURATION = 26.8;

const FINALE_CARD_DE = {
  panel: 'Ende des bisherigen Weges',
  title: 'Fortsetzung folgt',
  body: 'Du hast alles gespielt, was es bisher gibt, {name}. Das Geflecht wartet auf dich, und Uldrun auch.',
  stats: ['Stufe {level}', '{kills} Gegner besiegt', '{deaths} Rekonstruktionen', 'Spielzeit {playtime}'],
  next: 'Nebenaufgaben, Geflechtrisse und höhere Schwierigkeitsgrade stehen dir weiter offen.',
  button: 'Weiter', unlocked: 'Freigeschaltet', open: 'Für dich offen',
};
const FINALE_CARD_EN = {
  panel: 'The end of the road so far',
  title: 'To be continued',
  body: 'You have played everything there is so far, {name}. The Weave is waiting for you, and so is Uldrun.',
  stats: ['Level {level}', '{kills} foes defeated', '{deaths} reconstructions', 'Played {playtime}'],
  next: 'Side tasks, Weave Rifts and higher difficulties remain open to you.',
  button: 'Continue', unlocked: 'Unlocked', open: 'Open to you',
};

/** Fassung für eine Sprache ('de' | 'en') und Sequenz ('threshold' | 'finale'); unbekannte Sprachen bekommen Deutsch. */
export function endingFor(locale, kind = 'threshold') {
  const en = locale === 'en';
  if (kind === 'finale') {
    return { lines: en ? FINALE_EN : FINALE_DE, card: en ? FINALE_CARD_EN : FINALE_CARD_DE, credits: en ? CREDITS_EN : CREDITS_DE, duration: FINALE_DURATION };
  }
  return { lines: en ? ENDING_EN : ENDING_DE, card: en ? CARD_EN : CARD_DE, credits: null, duration: ENDING_DURATION };
}

// Rückwärtskompatible Exporte (deutsche Standardfassung).
export const ENDING = ENDING_DE;
export const ENDING_CARD = CARD_DE;
export const CREDITS = CREDITS_DE;
