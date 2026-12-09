// Loading-screen tips and lore lines (Brief #104). `tips` reference the default controls
// (DESIGN §13); `lore` are short in-world fragments. AREA_LORE adds lines per area id.

export const tips = [
  'Hold Left Mouse to keep attacking. Let go when the pack is dead, not before.',
  'Space rolls you out of harm. For a heartbeat while rolling, nothing can touch you.',
  'Red markers on the ground are promises. Do not be standing there when they are kept.',
  'Q drinks a health potion. Potions share a short cooldown, so drink before you need to.',
  'Health orbs burst from the dead. Walk through them to heal.',
  'Gold is gathered simply by walking over it.',
  'Hold Alt to show every item on the ground. Press Z to hide common items.',
  'Rare items rise with a golden beam, legendaries with a tall orange one. You will hear them before you see them.',
  'Enemies killed while frozen shatter. Enemies killed by fire crumble to ash.',
  'Shocked enemies take 25% more damage from every source.',
  'Weakened enemies deal less damage and take more. A curse is a weapon too.',
  'Champions glow blue and hunt in packs. Rare elites glow yellow and lead their own. Both drop far better loot.',
  'Kills within a few seconds of each other chain into a streak. Long streaks pay bonus experience when they end.',
  'Press T to open a town portal. Step back through it to return exactly where you left.',
  'Waypoint stones link every area you have discovered. Touch them as you pass.',
  'Barrels, urns, crates and bone piles break. Some hide gold; a few hide more.',
  'Cracked walls in the catacombs can be broken. What lies behind them was hidden for a reason.',
  'Ornate chests hold better loot. Cursed chests hold the best, after the ambush.',
  'Shrines grant short blessings: swiftness, fury, greed, or a few seconds no blade can touch you.',
  'The blacksmith salvages unwanted items into scrap, dust and embers.',
  'The blacksmith can reforge one affix of a magic, rare or legendary item for gold and materials.',
  'Gear wears down as you fight. Broken gear gives nothing until it is repaired.',
  'Mirela sells sealed parcels: an unknown item for a fixed price. Most are magic. Some are not.',
  'Your stash in Emberwatch is shared by every one of your characters.',
  'K opens your skill book, Tab the map of the area. Q drinks a health potion.',
  'Any unlocked skill can sit in any slot of the bar. Rebind them freely from the skill book (K).',
  'Every level makes you tougher and hits harder, and new skills unlock as you climb.',
  'Legendary effects change how a skill works, not just how hard it hits. Build around them.',
  'Item power sums up your gear. Each difficulty shows the item power it was made for.',
  'Higher difficulties hit harder and pay better: more magic find, higher item levels, more gold.',
  'Rage builds as you deal and take blows, and drains away when the fighting stops.',
  'Mana returns on its own. Spend it. A full globe is wasted fire.',
  'Essence gathers from the dying. A Gravecaller grows stronger the more there is to bury.',
  'Bonewake needs corpses. Kill first, then raise the fallen against their kin.',
  'Roll the mouse wheel to zoom the camera in and out.',
  'Dying costs a tenth of the gold you carry. The stash keeps the rest safe.',
  'A Rift lasts ten minutes. Fill its bar with kills and the Guardian will come for you.',
  'Press B to call a companion to fight at your side.',
  'Press P for photo mode: a free camera and no interface.',
  'Ash-ghouls are fast and fragile. Hollowsworn Knights are slow, and are not.',
  'Tomb Wardens block blows from the front. Get behind them, or stun them first.',
  'Bloated corpses burst when they die. Kill them at a distance.',
  'A trail of churning dust is an Ashmaw burrowing toward you. Keep moving.',
  'Cinder imps flee when struck. Finish them before they finish fleeing.',
  'Damage numbers can be switched off in Settings if you prefer to watch the blood.',
  // pass 8/9: town, quests, bosses, world systems
  'Click a townsperson in Emberwatch to talk. Hold Alt to show every name.',
  'A ! over a head means work. A ? means someone is waiting for your report.',
  'J opens the quest log. The ember marker and the chevron at your feet point to the current objective.',
  'Mirela trades potions and town portal scrolls, buys your spare gear, and sells sealed parcels.',
  'Sister Oda mends wounds for a few coins. Aldric repairs, salvages and reforges.',
  'Bosses change when they bleed. Each new phase brings a new attack: watch the floor, not the health bar.',
  'Every boss attack has a tell. A dodge roll through a ring or wave passes untouched.',
  'Die to a boss and it returns to the start of its current phase. You keep what you learned.',
  'Difficulty can be raised at the waypoint stone, in the quest log or from the pause menu.',
  'Storms roll over the Grey Fields. Lightning shows what the dark was hiding.',
  'A town portal stays open behind you. Step back through it in Emberwatch to return to the exact spot.',
];

export const lore = [
  'The Ember Order rang its bells every dusk for three hundred years. No one living remembers the sound of silence.',
  'Ash does not settle in Emberwatch. The campfire has not gone out since the night the bell cracked.',
  'The Hollowsworn swore to guard the Ash King’s prison. They guard it still, from the inside.',
  'Before the ash, the Grey Fields were called the Gold Fields.',
  'The drowned do not float in the catacombs. They walk along the bottom.',
  'The Silt Abbot kept the catacomb candles lit for forty years. He keeps them lit still.',
  'Cinder imps are born when lava cools around a scream.',
  'They say Varkhul’s crown is not worn. It grew.',
  'The bells were never cast to call the faithful. They were cast to keep something asleep.',
  'Ashmaw burrowers swallow the ash, and, some say, the memories buried in it.',
  'No crow in the Grey Fields has eaten grain in a generation.',
  'Emberwatch’s palisade is built from the doors of houses no one will return to.',
  'Bone archers still keep formation. Some still answer to their names.',
  'The cistern was dug to save the town from drought. Nothing in it is thirsty now.',
  'Every ember carried into the Hollow is a promise that someone will climb back out.',
  'The Ash King’s chains were forged from the swords of those who first defeated him.',
  'Harrowgast was a scarecrow once. The crows remember, and serve him out of spite.',
  'Slagjaw tended the furnace of the Ash King’s court until the furnace began to tend him.',
  'The rain on the Grey Fields is warm, and tastes of smoke.',
  'A rift is a wound the world has not yet decided how to heal.',
  'In Ashfall the dead are burned, not buried. The catacombs are older than that custom.',
  'A tolled bell cracks. A silent bell rusts. The Ember Order chose to crack.',
  'The Mother of the Drowned has many children. Every one of them was someone else’s first.',
  'Gold still spends in Emberwatch. Mostly on rope, oil, and other people’s courage.',
];

/** Extra lore lines shown while loading a specific area. */
export const AREA_LORE = {
  town: ['Emberwatch: forty roofs, one gate, and a fire that has outlived three captains.',
    'Aldric has not let the forge go cold since the bell cracked. He says the day it does, the ash wins.',
    'Captain Bram counts the people inside the walls every dusk. The number has not grown in years.'],
  greyfields: ['The Grey Fields: farms without farmers, a chapel without bells, and a road that still remembers carts.',
    'Harrowgast walks the furrows when the crows go quiet. Listen for the silence.',
    'The chapel on the north rise kept the bell. The crypt beneath it kept everything else.'],
  belltower: ['The bell tower: one hundred and twelve steps, and a ringer at the top who has not rested in years.',
    'The Bell Warden was the Order’s last ringer. He rang until his hands were bone, and then he kept ringing.',
    'When the great bell tolls, the floor shakes and the rafters fall. Do not stand beneath them.'],
  catacombs: ['The Drowned Catacombs: the water rose in a single night, and the dead did not drown. They waited.',
    'Some catacomb walls were bricked up in haste. The cracks are where the haste shows.',
    'The Silt Abbot guards the deep stair with a key he no longer remembers is his.',
    'At the bottom lies the cistern, and in the cistern, the Mother. Her tide rises when she is wounded.'],
  hollow: ['The Burning Hollow: where the Ember Order chained a king, and where the chains now glow.',
    'Slagjaw stokes the forge at the gate of the throne. The gate opens for no one while he breathes.',
    'The lava rivers of the Hollow move like slow animals. The bridges were built by people who are now ash.'],
  ashthrone: ['The Ash Throne: a court of cinders, a crown of horns, and a king who has waited long enough.',
    'Varkhul’s floor is older than his throne. When he grows angry, it remembers it can fall.',
    'The lava sea around the throne rises with its king’s fury. Stand close to the middle.'],
  rift: ['A Rift: a place that is every place the world forgot, stitched together badly.',
    'Rift guardians are what is left when a nightmare is given a body and a deadline.'],
};

/** Area-specific tips shown on the loading screen of that area (pass 8/9). */
export const AREA_TIPS = {
  town: ['Emberwatch is safe. Sell, repair, stash, and pick your difficulty at the waypoint stone before you head out.'],
  greyfields: ['The bell tower door and the catacomb stairs are in the chapel yard to the north. The stairs stay sealed while the bell still tolls.'],
  belltower: ['The Bell Warden’s toll rings stun anyone they catch. Roll through the ring as it reaches you.'],
  catacombs: ['Strike a cracked wall twice to break it open. Hidden rooms hold chests and urns.',
    'Level 2 has a waypoint. Level 3 ends in the cistern, where the Mother of the Drowned waits.'],
  hollow: ['Lava burns. The rivers can only be crossed by the old stone bridges, and the dead know where they are.',
    'Slay Slagjaw at his forge on level 2 to open the gate to the Ash Throne.'],
  ashthrone: ['Varkhul breaks the floor in his second phase and raises the lava in his third. Keep to solid tiles.'],
  rift: ['Elites fill the rift bar faster than common monsters. The guardian comes at 100 %.'],
};

/** Deterministic pick helpers (rng: {next()}; falls back to Math.random — cosmetic only). */
function pickFrom(arr, rng) {
  const r = rng && typeof rng.next === 'function' ? rng.next() : Math.random();
  return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
}

/** A random tip. */
export function randomTip(rng) { return pickFrom(tips, rng); }

/** A random lore line, preferring the area's own lines one time in three. */
export function randomLore(areaId, rng) {
  const own = AREA_LORE[areaId];
  const r = rng && typeof rng.next === 'function' ? rng.next() : Math.random();
  if (own && r < 0.33) return pickFrom(own, rng);
  return pickFrom(lore, rng);
}
