// Ending sequence after Varkhul dies (Brief #97). Same line format as the intro:
// {t, dur, text, cue, style?}; cues: 'throne', 'lava', 'sky', 'fields', 'town', 'hero', 'title'.
// After the last line the game shows ENDING_CARD and returns the player to Emberwatch.

export const ENDING = [
  { t: 0.5, dur: 4.6, cue: 'throne', text: 'The Ash King falls, and for the first time in three hundred years the Hollow is silent.' },
  { t: 5.6, dur: 4.4, cue: 'lava', text: 'The lava cools to black glass. The court of cinders gutters out, ember by ember.' },
  { t: 10.4, dur: 4.2, cue: 'sky', text: 'Above the kingdom, the wound in the sky begins, slowly, to close.' },
  { t: 15.0, dur: 5.0, cue: 'fields', text: 'Ash still falls on the Grey Fields. But gently now, like the last snow of a long winter.' },
  { t: 20.4, dur: 4.2, cue: 'town', text: 'In Emberwatch, someone rings a bell. It does not crack.' },
  { t: 25.0, dur: 5.2, cue: 'hero', text: 'They will tell your story badly, and often. You carried the fire down. You carried it back.' },
  { t: 30.8, dur: 4.0, cue: 'title', text: 'ASHFALL', style: 'title' },
];

export const ENDING_DURATION = 35.5;

/** Card shown after the sequence (the UI fills in the character name and stats). */
export const ENDING_CARD = {
  title: 'The Ash King is Ash',
  body: 'The grey remembers you, {name}. Ashfall is not saved — but it is no longer dying.',
  stats: ['Level {level}', '{kills} monsters slain', '{deaths} deaths', 'Played {playtime}'],
  next: 'Harder roads now lie open. Choose a new difficulty at the waypoint, or open a Rift and see how deep the wound goes.',
  button: 'Return to Emberwatch',
};

/** Credits roll after the narration (original names only). Lines: {h} heading, {t} text, {gap} spacer. */
export const CREDITS = [
  { title: 'ASHFALL' },
  { t: 'A tale of the Grey' },
  { gap: 1 },
  { h: 'Created by' }, { t: 'The Ashfall Company' },
  { gap: 1 },
  { h: 'Direction & Design' }, { t: 'The Ashfall Company' },
  { h: 'World' }, { t: 'Emberwatch · The Grey Fields · The Bell Tower' }, { t: 'The Drowned Catacombs · The Burning Hollow · The Ash Throne' },
  { h: 'Wanderers' }, { t: 'The Ironclad · The Hexweaver · The Gravecaller' },
  { h: 'The Folk of Emberwatch' }, { t: 'Captain Bram Holt · Sister Oda · Aldric Venn' }, { t: 'Mirela Sorn · Tobin · Wren · Old Hesk · Lys' },
  { h: 'The Fallen' }, { t: 'The Bell Warden · The Silt Abbot · The Mother of the Drowned' }, { t: 'Slagjaw, the Furnace Brute · Varkhul, the Ash King' },
  { h: 'Music & Sound' }, { t: 'Synthesized live in your browser, note by note' },
  { h: 'Engine' }, { t: 'Three.js and plain JavaScript' },
  { gap: 1 },
  { t: 'Thank you for carrying the fire.' },
];
