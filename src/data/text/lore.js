// Narrator intro (Brief #11, #96, DESIGN §2): ≤ 150 words, shown as subtitles over a slow camera
// flight through the ash. Each line: {t, dur, text, cue}
//   t / dur: seconds from the start of the intro (fade in at t, fade out at t + dur)
//   cue:     camera hint for the flight — 'ash' (high, through falling ash), 'bell' (cracked bell /
//            chapel tower), 'sky' (red tear in the sky), 'fields', 'chapel', 'catacombs', 'hollow',
//            'town', 'gate'. The cinematic may map cues to keyframes or ignore them.
// The intro is skippable (any key / click).

export const INTRO_TITLE = 'ASHFALL';

export const INTRO = [
  { t: 0.8, dur: 6.2, cue: 'ash', text: 'For three hundred years the Ash King slept in chains beneath the Hollow, held there by the bells of the Ember Order.' },
  { t: 7.4, dur: 3.6, cue: 'bell', text: 'Then, on a windless night, the last bell cracked.' },
  { t: 11.4, dur: 4.2, cue: 'sky', text: 'Varkhul rose, and the sky over the kingdom of Ashfall tore open.' },
  { t: 16.0, dur: 6.4, cue: 'fields', text: 'Since that night the ash has never stopped falling — on the empty fields, on the drowned dead beneath the chapel, on the few who still keep a fire lit.' },
  { t: 22.8, dur: 4.4, cue: 'chapel', text: "The Order is gone. Its bell tower tolls with a dead man's hand." },
  { t: 27.6, dur: 4.4, cue: 'catacombs', text: 'The catacombs have flooded, and something vast now sleeps in the cistern.' },
  { t: 32.4, dur: 4.8, cue: 'hollow', text: 'Deeper still, where the stone runs molten, the Ash King gathers a court of cinders.' },
  { t: 37.6, dur: 3.8, cue: 'town', text: 'Emberwatch is the last lit village in a dying land.' },
  { t: 41.8, dur: 5.4, cue: 'gate', text: 'It waits for someone foolish enough to walk into the grey — and carry the fire down.' },
];

/** Total intro length in seconds (last line end + a short hold on black). */
export const INTRO_DURATION = 48;

/** The lore as one paragraph text (loading screens, README, codex). */
export const LORE_TEXT = INTRO.map((l) => l.text).join(' ');

/** Word count of the lore (must stay ≤ 150, Brief #11). */
export const LORE_WORDS = LORE_TEXT.split(/\s+/).filter((w) => /\w/.test(w)).length;

/** Title-screen subtitle and the first line after character creation. */
export const TAGLINE = 'Carry the fire down.';
export const ARRIVAL_LINE = 'Dusk on the Grey Fields road. The gate of Emberwatch is shut — and something is coming over the hill.';
