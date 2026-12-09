// Player-facing skill descriptions for HUD tooltips (DESIGN §4). Used when the skill system does not provide its
// own text (G.skills.describe(id) / barInfo entry `desc` win when present).

export const SKILL_TEXT = {
  sunder: 'A crushing overhead blow that cleaves everything in a wide arc in front of you. Builds Rage; critical hits hurl enemies back.',
  bulwarkRush: 'Charge behind your shield to the target point, knocking enemies aside and stunning them.',
  ironCyclone: 'Spin with your weapon outstretched, shredding everything around you. Drains Rage while held; you can move while spinning.',
  skyfall: 'Leap to the target location and slam into the ground, damaging and stunning enemies where you land.',
  warCry: 'A roar that hardens your armour and sharpens your blows, builds Rage and sends weak monsters fleeing.',
  earthsplitter: 'Split the earth in a line before you; after a heartbeat the fissure erupts beneath your enemies.',
  chainHook: 'Hurl a barbed chain that drags the first enemy it strikes back to your feet.',
  anvilDrop: 'Call down a giant spectral anvil that crushes the target area after a short delay.',
  wrathOfIron: 'For 10 seconds you become an avatar of iron: larger, faster, and every blow sends out a shockwave.',
  cinderBolt: 'Hurl a bolt of cinders that sets its target burning. Cheap to cast.',
  rimeBurst: 'Release a nova of frost around you that chills enemies; chill enough of them and they freeze solid.',
  arcLash: 'Lightning leaps from enemy to enemy, striking up to five foes and shocking them.',
  veilStep: 'Step through the veil and reappear at the cursor.',
  pyreLine: 'Raise a wall of fire across your aim that burns anything standing in it.',
  emberComet: 'Call a burning comet from the sky. It lands after a moment, devastating a huge area and leaving the ground on fire.',
  shardstorm: 'Unleash a cone of piercing ice shards.',
  stormcall: 'For 6 seconds lightning strikes enemies around you at random.',
  heavensBreak: 'Break the sky open: a rain of twelve comets falls over the target area.',
  boneShards: 'Fire a fan of three bone shards. Each hit yields a little Essence.',
  bonewake: 'Raise a skeleton warrior from a nearby corpse to fight at your side (up to 8).',
  carrionBlast: 'Corpses near the cursor explode in a burst of shadow, dealing damage based on the dead creature\'s life.',
  marrowLance: 'Launch a spear of bone that pierces every enemy in its path.',
  wiltingCurse: 'Curse an area: afflicted enemies deal 30% less damage and take 15% more.',
  ossuaryShell: 'Encase yourself in bone armour that absorbs damage while orbiting bones strike nearby enemies.',
  barrowGolem: 'Stitch together a golem of bone and grave-flesh that taunts and slams your enemies.',
  dreadWail: 'Let loose a wail of the grave that sends enemies around you fleeing in terror.',
  paleLegion: 'Every corpse in a wide radius rises as a skeleton for 15 seconds.',
};

export const RESOURCE_NAMES = { rage: 'Rage', mana: 'Mana', essence: 'Essence' };
