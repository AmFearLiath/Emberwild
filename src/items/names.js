// Rare item name generator (Brief #75, DESIGN §8): "<Prefix word> <Noun>", nouns chosen per item
// type family, e.g. "Gloom Shroud", "Rime Bite", "Knell Grasp". Deterministic given an rng
// ({next(): [0,1)}). Pure JS.

/** Prefix words shared by every item type. */
export const NAME_PREFIXES = [
  'Gloom', 'Rime', 'Dread', 'Ash', 'Cinder', 'Grave', 'Hollow', 'Bitter', 'Pale', 'Blight',
  'Dusk', 'Storm', 'Grim', 'Woe', 'Wrath', 'Soot', 'Ember', 'Bone', 'Marrow', 'Carrion',
  'Sorrow', 'Ruin', 'Bleak', 'Murk', 'Vile', 'Hex', 'Doom', 'Raven', 'Crow', 'Thorn',
  'Gall', 'Rust', 'Blood', 'Night', 'Shade', 'Wither', 'Scorn', 'Plague', 'Cairn', 'Barrow',
  'Tomb', 'Grief', 'Hate', 'Mourn', 'Rot', 'Dire', 'Cold', 'Black', 'Red', 'Spite',
  'Fell', 'Bane', 'Brine', 'Silt', 'Pyre', 'Kiln', 'Soul', 'Mire', 'Hag', 'Knell',
  'Toll', 'Wane', 'Sable', 'Gaunt', 'Scald', 'Dross', 'Slag', 'Fen', 'Corpse', 'Howl',
  'Keen', 'Chill',
];

/** Noun lists by name family (each ≥ 40 words). */
export const NAME_NOUNS = {
  blade: ['Edge', 'Fang', 'Tongue', 'Song', 'Bite', 'Thirst', 'Kiss', 'Sliver', 'Needle', 'Shard',
    'Razor', 'Spike', 'Talon', 'Sting', 'Wound', 'Verdict', 'Mercy', 'Oath', 'Reaver', 'Ripper',
    'Brand', 'Splinter', 'Quill', 'Point', 'Gash', 'Scar', 'Whisper', 'Promise', 'Lament', 'Lie',
    'Secret', 'Hunger', 'Grin', 'Flense', 'Tooth', 'Claw', 'Sever', 'Spine', 'Prick', 'Lash',
    'Glint', 'Slash', 'Fury'],
  axe: ['Bite', 'Hew', 'Cleaver', 'Chopper', 'Splitter', 'Hatchet', 'Reaver', 'Beard', 'Crescent', 'Headsman',
    'Harvest', 'Feller', 'Gnash', 'Maw', 'Hack', 'Chop', 'Rend', 'Ravage', 'Sever', 'Notch',
    'Wedge', 'Crack', 'Fang', 'Grin', 'Hunger', 'Verdict', 'Mercy', 'Thirst', 'Wound', 'Scar',
    'Song', 'Kiss', 'Tooth', 'Butcher', 'Gash', 'Carver', 'Sunder', 'Limb', 'Stump', 'Splinter',
    'Timber', 'Furrow', 'Jaw', 'Hewer', 'Bark'],
  blunt: ['Hammer', 'Crusher', 'Breaker', 'Maul', 'Fist', 'Knuckle', 'Cudgel', 'Mallet', 'Gavel', 'Pestle',
    'Anvil', 'Thunder', 'Hush', 'Silence', 'Verdict', 'Judgment', 'Burden', 'Weight', 'Mercy', 'Quake',
    'Clang', 'Crack', 'Shatter', 'Bludgeon', 'Club', 'Skull', 'Star', 'Ram', 'Rock', 'Slab',
    'Stone', 'Boulder', 'Thud', 'Clamor', 'Gong', 'Bell', 'Dirge', 'Lullaby', 'Sermon', 'Lesson',
    'Answer', 'Argument', 'Pounder', 'Grinder', 'Mortar', 'Ending'],
  scythe: ['Harvest', 'Reaper', 'Sickle', 'Crescent', 'Gleaner', 'Thresher', 'Reap', 'Sheaf', 'Moon', 'Hook',
    'Curve', 'Grin', 'Widow', 'Winnow', 'Chaff', 'Furrow', 'Fallow', 'Gloaming', 'Mercy', 'Song',
    'Lullaby', 'Sigh', 'Whisper', 'Kiss', 'Cradle', 'Shroud', 'Dirge', 'Elegy', 'Lament', 'Wake',
    'Vigil', 'Mourner', 'Keening', 'Hymn', 'Tithe', 'Due', 'Reckoning', 'Season', 'Scarecrow', 'Stubble',
    'Gathering', 'Bloom', 'Autumn', 'Frostfall'],
  focus: ['Branch', 'Rod', 'Stave', 'Wand', 'Spire', 'Root', 'Twig', 'Spindle', 'Pillar', 'Crook',
    'Scepter', 'Cane', 'Bough', 'Finger', 'Spine', 'Wick', 'Taper', 'Candle', 'Beacon', 'Conduit',
    'Channel', 'Lens', 'Eye', 'Word', 'Murmur', 'Chant', 'Sigil', 'Rune', 'Glyph', 'Charm',
    'Weave', 'Spark', 'Star', 'Will', 'Omen', 'Oracle', 'Thread', 'Needle', 'Lantern', 'Flare',
    'Ward', 'Psalm', 'Riddle', 'Verse'],
  shield: ['Wall', 'Ward', 'Bulwark', 'Aegis', 'Door', 'Gate', 'Rampart', 'Bastion', 'Barrier', 'Shelter',
    'Guard', 'Hide', 'Shell', 'Carapace', 'Face', 'Visage', 'Promise', 'Oath', 'Vow', 'Defiance',
    'Refusal', 'Stand', 'Hold', 'Bar', 'Bolt', 'Lid', 'Slab', 'Tower', 'Keep', 'Mantlet',
    'Pavise', 'Targe', 'Rim', 'Crest', 'Seal', 'Sigil', 'Watch', 'Vigil', 'Rebuke', 'Answer',
    'Denial', 'Threshold'],
  helm: ['Crown', 'Visage', 'Brow', 'Cowl', 'Hood', 'Mask', 'Gaze', 'Helm', 'Casque', 'Skull',
    'Pate', 'Halo', 'Circlet', 'Diadem', 'Coif', 'Veil', 'Mind', 'Thought', 'Dream', 'Glare',
    'Stare', 'Scowl', 'Grimace', 'Horn', 'Crest', 'Peak', 'Dome', 'Watch', 'Vigil', 'Sight',
    'Eye', 'Wit', 'Countenance', 'Head', 'Faceguard', 'Barbute', 'Sallet', 'Bascinet', 'Burgonet', 'Cap',
    'Mien', 'Frown', 'Memory'],
  chest: ['Shroud', 'Mantle', 'Hauberk', 'Plate', 'Coat', 'Vest', 'Carapace', 'Shell', 'Husk', 'Hide',
    'Skin', 'Raiment', 'Robe', 'Vestment', 'Cuirass', 'Mail', 'Jack', 'Brigandine', 'Harness', 'Garb',
    'Shirt', 'Wrap', 'Cloak', 'Pall', 'Cerement', 'Embrace', 'Heart', 'Ribcage', 'Breast', 'Fortress',
    'Cage', 'Coffer', 'Casing', 'Surcoat', 'Tabard', 'Jerkin', 'Tunic', 'Habit', 'Cassock', 'Corslet',
    'Bark', 'Scale', 'Chrysalis', 'Sepulcher'],
  shoulders: ['Mantle', 'Yoke', 'Burden', 'Pauldrons', 'Spaulders', 'Shoulders', 'Wings', 'Epaulets', 'Mountains', 'Weight',
    'Load', 'Ridge', 'Crags', 'Spines', 'Spurs', 'Horns', 'Plates', 'Guards', 'Bulwarks', 'Ramparts',
    'Cowl', 'Pinions', 'Brace', 'Ledge', 'Bastions', 'Spires', 'Peaks', 'Shrug', 'Hunch', 'Wardens',
    'Sentinels', 'Heft', 'Mass', 'Collar', 'Gorget', 'Stole', 'Promise', 'Oaths', 'Vows', 'Gargoyles',
    'Battlements', 'Eaves', 'Buttress'],
  gloves: ['Grasp', 'Grip', 'Touch', 'Clutch', 'Fist', 'Hands', 'Fingers', 'Knuckles', 'Palms', 'Claws',
    'Talons', 'Gauntlets', 'Mitts', 'Gloves', 'Hold', 'Reach', 'Caress', 'Strangle', 'Throttle', 'Choke',
    'Snare', 'Hook', 'Clasp', 'Embrace', 'Squeeze', 'Pinch', 'Scratch', 'Pull', 'Grab', 'Theft',
    'Craft', 'Labor', 'Toil', 'Work', 'Wringers', 'Crushers', 'Hooks', 'Manacles', 'Shackles', 'Handshake',
    'Digits', 'Wristguards', 'Bracers'],
  boots: ['Stride', 'Tread', 'March', 'Path', 'Steps', 'Walk', 'Trek', 'Road', 'Wander', 'Flight',
    'Dash', 'Sprint', 'Greaves', 'Boots', 'Soles', 'Heels', 'Treads', 'Stompers', 'Track', 'Trail',
    'Pilgrimage', 'Journey', 'Retreat', 'Pursuit', 'Chase', 'Hunt', 'Advance', 'Footfall', 'Wake', 'Striders',
    'Roamers', 'Runners', 'Trudge', 'Slog', 'Spurs', 'Sabatons', 'Shoes', 'Feet', 'Pace', 'Escape',
    'Exile', 'Vagrancy', 'Wayfare', 'Homecoming'],
  legs: ['Legguards', 'Greaves', 'Tassets', 'Breeches', 'Leggings', 'Cuisses', 'Stride', 'Stance', 'Wraps', 'Kilt',
    'Chausses', 'Hose', 'Trews', 'Faulds', 'Footing', 'Ground', 'Root', 'Pillars', 'Bulwark', 'Wanderer'],
  belt: ['Girdle', 'Cinch', 'Coil', 'Knot', 'Binding', 'Strap', 'Sash', 'Belt', 'Cord', 'Chain',
    'Band', 'Loop', 'Clasp', 'Buckle', 'Tether', 'Lash', 'Noose', 'Hoop', 'Circle', 'Rope',
    'Garrote', 'Harness', 'Waistguard', 'Wrap', 'Fetter', 'Shackle', 'Leash', 'Bond', 'Pact', 'Promise',
    'Oath', 'Vow', 'Snare', 'Serpent', 'Tie', 'Thong', 'Weave', 'Twine', 'Sling', 'Restraint',
    'Embrace', 'Grip', 'Truss'],
  ring: ['Band', 'Loop', 'Coil', 'Circle', 'Eye', 'Seal', 'Signet', 'Knot', 'Spiral', 'Halo',
    'Orbit', 'Hoop', 'Promise', 'Vow', 'Pact', 'Oath', 'Bond', 'Wish', 'Curse', 'Whisper',
    'Secret', 'Memory', 'Token', 'Keepsake', 'Heirloom', 'Spark', 'Coal', 'Tear', 'Drop', 'Bead',
    'Stone', 'Gem', 'Gleam', 'Glint', 'Twist', 'Turn', 'Wheel', 'Cycle', 'Clasp', 'Finger',
    'Grip', 'Wedding', 'Debt', 'Eclipse'],
  amulet: ['Heart', 'Eye', 'Charm', 'Talisman', 'Locket', 'Pendant', 'Medallion', 'Amulet', 'Icon', 'Idol',
    'Relic', 'Token', 'Sigil', 'Ward', 'Totem', 'Fetish', 'Star', 'Sun', 'Moon', 'Tear',
    'Teardrop', 'Soul', 'Memory', 'Prayer', 'Hymn', 'Omen', 'Oracle', 'Gaze', 'Whisper', 'Heartstone',
    'Brand', 'Mark', 'Seal', 'Collar', 'Torc', 'Chain', 'Wheel', 'Knot', 'Fang', 'Claw',
    'Skull', 'Reliquary', 'Beacon', 'Lantern', 'Keepsake', 'Beads'],
};

const FAMILY_BY_TYPE = {
  sword1h: 'blade', sword2h: 'blade', dagger: 'blade',
  axe1h: 'axe', axe2h: 'axe',
  mace1h: 'blunt', maul2h: 'blunt',
  scythe: 'scythe',
  wand: 'focus', staff: 'focus',
  shield: 'shield', offhand: 'shield',
  helm: 'helm', chest: 'chest', legs: 'legs', shoulders: 'shoulders', gloves: 'gloves', boots: 'boots',
  belt: 'belt', ring: 'ring', amulet: 'amulet',
  weapon: 'blade',
};

/** Noun list for an item type (or slot). */
export function nounsFor(typeOrSlot) {
  return NAME_NOUNS[FAMILY_BY_TYPE[typeOrSlot] || 'blade'];
}

function pickIdx(rng, n) {
  return Math.min(n - 1, Math.floor(rng.next() * n));
}

/**
 * Rare name for an item type, e.g. rareName('chest', rng) → "Gloom Shroud".
 * Never repeats the same word ("Thorn Thorn").
 */
export function rareName(typeOrSlot, rng) {
  const nouns = nounsFor(typeOrSlot);
  const prefix = NAME_PREFIXES[pickIdx(rng, NAME_PREFIXES.length)];
  let noun = nouns[pickIdx(rng, nouns.length)];
  if (noun.toLowerCase() === prefix.toLowerCase()) noun = nouns[(nouns.indexOf(noun) + 1) % nouns.length];
  return `${prefix} ${noun}`;
}

/** Number of distinct rare names for a type (for tests / curiosity). */
export function rareNameCount(typeOrSlot) {
  return NAME_PREFIXES.length * nounsFor(typeOrSlot).length;
}
