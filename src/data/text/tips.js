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
  'Enemies killed while frozen shatter. Enemies killed by fire crumble to dust.',
  'Shocked enemies take 25% more damage from every source.',
  'Weakened enemies deal less damage and take more. A curse is a weapon too.',
  'Champions glow blue and hunt in packs. Rare elites glow yellow and lead their own. Both drop far better loot.',
  'Kills within a few seconds of each other chain into a streak. Long streaks pay bonus experience when they end.',
  'Press T to open a town portal. Step back through it to return exactly where you left.',
  'Station stones link every area you have discovered. Touch them as you pass.',
  'Barrels, urns, crates and rubble piles break. Some hide gold; a few hide more.',
  'Cracked walls in the Sunken Archive can be broken. What lies behind them was hidden for a reason.',
  'Ornate chests hold better loot. Cursed chests hold the best, after the ambush.',
  'Shrines grant short blessings: swiftness, fury, greed, or a few seconds no blade can touch you.',
  'The blacksmith salvages unwanted items into scrap, dust and embers.',
  'The blacksmith can reforge one affix of a magic, rare or legendary item for gold and materials.',
  'Gear wears down as you fight. Broken gear gives nothing until it is repaired.',
  'Tamsin sells sealed parcels: an unknown item for a fixed price. Most are magic. Some are not.',
  'Your stash in Hallstein is shared by every one of your characters.',
  'K opens your skill book, Tab the map of the area. Q drinks a health potion.',
  'Any unlocked skill can sit in any slot of the bar. Rebind them freely from the skill book (K).',
  'Every level makes you tougher and hits harder, and new skills unlock as you climb.',
  'Legendary effects change how a skill works, not just how hard it hits. Build around them.',
  'Item power sums up your gear. Each difficulty shows the item power it was made for.',
  'Higher difficulties hit harder and pay better: more magic find, higher item levels, more gold.',
  'Ember builds as you deal and take blows, and drains away when the fighting stops.',
  'Resonance returns on its own. Spend it. A full globe is a silent Weave.',
  'Essence gathers from the fallen. An Echo Caller grows stronger the more echoes there are to call.',
  'Echo Call needs the fallen. Defeat foes first, then call their echoes to your side.',
  'Roll the mouse wheel to zoom the camera in and out.',
  'Reconstruction at a station costs a tenth of the gold you carry. The stash keeps the rest safe.',
  'A Rift lasts ten minutes. Fill its bar with kills and the Guardian will come for you.',
  'Press B to call a companion to fight at your side.',
  'Press P for photo mode: a free camera and no interface.',
  'Witherlings are fast and fragile. Wardworks are slow, and are not.',
  'Shieldworks block blows from the front. Get behind them, or stun them first.',
  'Rotsprings burst into spores when they die. Kill them at a distance.',
  'A trail of churning dust is a burrower digging toward you. Keep moving.',
  'Spark imps flee when struck. Finish them before they finish fleeing.',
  'Damage numbers can be switched off in Settings if you prefer to watch the fight.',
  // pass 8/9: town, quests, bosses, world systems
  'Click a townsperson in Hallstein to talk. Hold Alt to show every name.',
  'A ! over a head means work. A ? means someone is waiting for your report.',
  'J opens the quest log. The ember marker and the chevron at your feet point to the current objective.',
  'Tamsin trades potions and town portal scrolls, buys your spare gear, and sells sealed parcels.',
  'Maren Lichtweg mends wounds for a few coins. Hedda repairs, salvages and reforges.',
  'Bosses change when they bleed. Each new phase brings a new attack: watch the floor, not the health bar.',
  'Every boss attack has a tell. A dodge roll through a ring or wave passes untouched.',
  'Die to a boss and it returns to the start of its current phase. You keep what you learned.',
  'Difficulty can be raised at the station stone, in the quest log or from the pause menu.',
  'Storms roll over the Wendelauen. Lightning shows what the dark was hiding.',
  'A town portal stays open behind you. Step back through it in Hallstein to return to the exact spot.',
];

export const lore = [
  "Four hundred years ago the Weave tore. The old call it the Breaking. The children do not call it anything.",
  "Ember dust does not settle in Hallstein. The campfire has burned since the tower first rang on its own.",
  "The Wardworks were built to protect the nodes. They protect them still, even from those who would heal them.",
  "Before the withering, the Wendelauen were called the Gold Meadows.",
  "The witherlings of the archive do not float. They walk along the bottom.",
  "Archivist Morvel kept the archive candles lit for forty years. His echo keeps them lit still.",
  "Spark imps are born where ember leaks too fast from a rift.",
  "Solvar forged the twelve seals of the Silent Station with his own hands – and bound himself into its crystal heart.",
  "The bell in the Chiming Tower was never cast to call people. It keeps the beat of a seal.",
  "Burrowers swallow the ember dust, and, some say, the memories buried in it.",
  "No crow in the Wendelauen has eaten grain in a generation.",
  "Hallstein’s palisade is built from the doors of houses no one will return to.",
  "Shard slingers still keep formation. Some still answer to their old numbers.",
  "In Uldrun, they say, you pay in crystal, not in coin.",
  "Every station knows the names of all who ever entered it. It forgets no one.",
  "The Order of Silence keeps the seals. It does not fear the withering. It fears those who would heal it.",
  "Dornmahd was a willow by the brook once. The crows remember.",
  "The Shaftbreaker has dug a mile of rock since the Breaking. Where to, no one knows.",
  "The rain on the Wendelauen is warm, and tastes of iron.",
  "A rift is a wound the world has not yet decided how to heal.",
  "The Sunken Archive is older than Hallstein, older than the Breaking, older than any tale about it.",
  "Sometimes a stranger with pale eyes stands at a crossroads. He never greets you first.",
  "Nereth does not flood the archive out of malice. She guards what she was ordered to guard.",
  "Gold still spends in Hallstein. Mostly on rope, oil, and other people’s courage.",
];

/** Extra lore lines shown while loading a specific area. */
export const AREA_LORE = {
  town: ["Hallstein Castle: forty roofs, one gate, and a fire that has outlived three captains.", "Hedda has not let the forge go cold since the tower began to ring. She says the day it does, the withering wins.", "Captain Hagen counts the people inside the walls every dusk. The number has not grown in years."],
  greyfields: ["The Wendelauen: farms without farmers, fields withering at the edges, and a road that still remembers carts.", "Dornmahd walks the furrows when the crows go quiet. Listen for the silence.", "At the north end of the meadows stands the Chiming Tower. Beneath it lies something older than any castle."],
  belltower: ["The Chiming Tower: one hundred and twelve steps, and a bell that has rung for weeks with no hand on the rope.", "Magister Thale wanted to hear the voice beneath the weave, and laid both hands in its threads. The seal closed over his wrists. The hands never stopped playing.", "When the threads go slack, Thale sinks to the floor. Strike then: he is at his weakest."],
  catacombs: ["The Sunken Archive: the water rose on the night of the Breaking, and it has never gone down.", "Some archive walls were bricked up in haste. The cracks are where the haste shows.", "Archivist Morvel guards the deep stair with a key he no longer remembers is his.", "At the bottom lies the flood chamber, where Nereth keeps watch. Her tide rises when she is wounded."],
  hollow: ["The Ember Shafts: power conduits from Uldrun, torn open since the Breaking. The ember in them still glows.", "The Shaftbreaker digs at the gate of the station. While it works, the gate opens for no one.", "The glowing rivers move like slow animals. The bridges were built by Uldrun engineers before the Breaking."],
  ashthrone: ["The Silent Station: crystal lamps without light, rails without carts, and a judge of basalt and brass who has waited four hundred years.", "The station floor is older than its seals. When Solvar's astrolabe rings ignite, the stone remembers it can fall.", "Watch Solvar's six floating verdict shards – and when his crystal heart opens in the third phase, roll clear of his prism beam."],
  rift: ["A Weave Rift: a place where the withering gathers, stitched together from everything the ember has touched.", "Rift guardians are what is left when a withering is given a body and a deadline."],
};

/** Area-specific tips shown on the loading screen of that area (pass 8/9). */
export const AREA_TIPS = {
  town: ["Hallstein is safe. Sell, repair, stash, and pick your difficulty at the station before you head out."],
  greyfields: ["The Chiming Tower stands in the tower yard to the north. The stairs into the archive stay sealed while the bell still tolls."],
  belltower: ["The bell’s sound rings stun anyone they catch. Roll through a ring as it reaches you. And strike his hands when they rest on the floor: the threads can be torn."],
  catacombs: ["Strike a cracked wall twice to break it open. Hidden rooms hold chests and urns.", "Level 2 has a station. Level 3 ends in the flood chamber, where Nereth waits."],
  hollow: ["Ember burns. The rivers can only be crossed by the old stone bridges.", "Defeat the Shaftbreaker on level 2 to open the gate to the Silent Station."],
  ashthrone: ["Solvar breaks the floor in his second phase and unleashes his overloaded crystal heart in his third. Keep to solid tiles and dodge his six verdict shards."],
  rift: ["Elites fill the rift bar faster than common foes. The guardian comes at 100 %."],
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
