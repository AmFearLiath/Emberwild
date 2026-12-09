// Narrator intro (Brief #11, #96, DESIGN §2): ≤ 150 words, shown as subtitles over a slow camera
// flight over the Wendelauen. Each line: {t, dur, text, cue}
//   t / dur: seconds from the start of the intro (fade in at t, fade out at t + dur)
//   cue:     camera hint for the flight — 'ash' (high, through falling ash), 'bell' (cracked bell /
//            chapel tower), 'sky' (red tear in the sky), 'fields', 'chapel', 'catacombs', 'hollow',
//            'town', 'gate'. The cinematic may map cues to keyframes or ignore them.
// The intro is skippable (any key / click).

export const INTRO_TITLE = 'EMBERWILD';

// Story: documents/STORY_BIBEL_EMBERWILD.md (Akt I – Das Vermächtnis). Deutsche Fassung: locales de.js → intro.lines.
export const INTRO = [
  { t: 0.8, dur: 6.0, cue: 'ash', text: 'Beneath the meadows runs a current almost no one sees: the Weave, the living force of the world.' },
  { t: 7.2, dur: 3.8, cue: 'bell', text: 'Four hundred years ago it tore. They call it the Breaking.' },
  { t: 11.4, dur: 4.4, cue: 'sky', text: 'Cities fell, and the peoples above and below the stone sealed every road between them.' },
  { t: 16.2, dur: 5.6, cue: 'fields', text: 'Now the old nodes sleep beneath seals of stone and crystal, and the seals are crumbling.' },
  { t: 22.2, dur: 5.6, cue: 'chapel', text: 'Where the ember leaks, the land withers. Beasts twist, old wardens wake, and a tower in the meadows chimes with no hand on the rope.' },
  { t: 28.2, dur: 5.2, cue: 'catacombs', text: 'In Wendelhain a herbalist named Aleit dies. Her last words are for her child: go to the tower that rings on its own.' },
  { t: 33.8, dur: 3.8, cue: 'hollow', text: 'She leaves a crystal shard set in wood. It glows when you touch it.' },
  { t: 38.0, dur: 3.4, cue: 'town', text: 'Hallstein Castle is the nearest light on the road.' },
  { t: 41.8, dur: 5.4, cue: 'gate', text: 'Someone is watching you walk toward it. He has been waiting a very long time.' },
];

/** Total intro length in seconds (last line end + a short hold on black). */
export const INTRO_DURATION = 48;

/** The lore as one paragraph text (loading screens, README, codex). */
export const LORE_TEXT = INTRO.map((l) => l.text).join(' ');

/** Word count of the lore (must stay ≤ 150, Brief #11). */
export const LORE_WORDS = LORE_TEXT.split(/\s+/).filter((w) => /\w/.test(w)).length;

/** Title-screen subtitle and the first line after character creation. */
export const TAGLINE = 'Follow the ember.';
export const ARRIVAL_LINE = 'Dusk on the road through the Wendelauen. The gate of Hallstein is shut, and something is coming over the hill.';
