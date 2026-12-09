// Elite name generator (Brief #61, DESIGN §6): "<Head><tail> the <Epithet>", e.g.
// "Grimskull the Unbroken", "Vexmaw the Hollow". Original syllable lists; deterministic with an
// rng ({next(): [0,1)}). 40 heads × 40 tails × 50 epithets = 80,000 combinations.

export const ELITE_HEADS = [
  'Grim', 'Vex', 'Mor', 'Skar', 'Dread', 'Gloom', 'Rot', 'Gor', 'Ash', 'Cin',
  'Mal', 'Ul', 'Brak', 'Kra', 'Thul', 'Vor', 'Zar', 'Ghast', 'Sor', 'Bleak',
  'Gall', 'Kur', 'Nar', 'Os', 'Hag', 'Ruk', 'Snag', 'Mire', 'Fen', 'Gut',
  'Bile', 'Teth', 'Wrak', 'Hol', 'Crag', 'Drub', 'Murk', 'Scab', 'Grue', 'Lurk',
];

export const ELITE_TAILS = [
  'skull', 'maw', 'gore', 'fang', 'rot', 'grin', 'hide', 'bone', 'tooth', 'claw',
  'hand', 'gut', 'brow', 'jaw', 'spine', 'ash', 'crust', 'horn', 'blight', 'rend',
  'gnash', 'howl', 'bile', 'scar', 'marrow', 'eye', 'mire', 'tongue', 'heel', 'thorn',
  'rib', 'knuckle', 'wort', 'mutter', 'wrack', 'gall', 'hook', 'snout', 'belly', 'crawl',
];

export const ELITE_EPITHETS = [
  'the Unbroken', 'the Ember Shafts', 'the Gnawing', 'the Ever-Hungry', 'the Pale',
  'the Blistered', 'the Defiler', 'the Wretched', 'the Withered', 'the Unburied',
  'the Bloated', 'the Weeping', 'the Rotten', 'the Restless', 'the Grave-Born',
  'the Cinder-Eyed', 'the Gutted', 'the Faithless', 'the Flayed', 'the Twice-Dead',
  'the Mute', 'the Smouldering', 'the Bellowing', 'the Crooked', 'the Ravenous',
  'the Mangled', 'the Drowned', 'the Cold', 'the Silent', 'the Lantern-Eater',
  'the Unclean', 'the Lost', 'the Forsworn', 'the Ruinous', 'the Tolling',
  'the Starved', 'the Bone-Collector', 'the Undying', 'the Many-Mouthed', 'the Vile',
  'the Fetid', 'the Grim', 'the Sleepless', 'the Shrouded', 'the Gaunt',
  'the Charred', 'the Bell-Deaf', 'the Hangman', 'the Soot-Crowned', 'the Last',
];

/** Total distinct elite names. */
export const ELITE_NAME_COMBINATIONS = ELITE_HEADS.length * ELITE_TAILS.length * ELITE_EPITHETS.length;

function pick(rng, arr) {
  return arr[Math.min(arr.length - 1, Math.floor(rng.next() * arr.length))];
}

/**
 * Generate an elite name. Avoids doubled sounds like "Gallgall" / "Ashash".
 * @param {{next(): number}} rng
 * @returns {string} e.g. "Grimskull the Unbroken"
 */
export function eliteName(rng) {
  const head = pick(rng, ELITE_HEADS);
  let tail = pick(rng, ELITE_TAILS);
  if (tail.toLowerCase() === head.toLowerCase()) tail = ELITE_TAILS[(ELITE_TAILS.indexOf(tail) + 1) % ELITE_TAILS.length];
  return `${head}${tail} ${pick(rng, ELITE_EPITHETS)}`;
}

/** Just the first part ("Grimskull") — handy for minion nameplates ("Grimskull's Thrall"). */
export function eliteShortName(fullName) {
  return String(fullName).split(' ')[0];
}
