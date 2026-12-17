// Quests (Brief #92, #93, DESIGN §10): 6 main + 3 side quests with machine-readable objectives.
//
// Quest: {id, kind: 'main'|'side', order, title, giver, requires: [questIds], autoStart,
//         summary, description, objectives: [Objective], rewards, turnIn, completeText}
// Objective: {id, type, target, count, area, level?, text, marker: {area, target, level?}}
//   type 'kill'      → kill the named actor `target` (e.g. the rare elite 'morrowGrimtallow')
//   type 'killType'  → kill `count` monsters whose type id OR family equals `target` (e.g. 'ghoul')
//   type 'reach'     → enter area `area` (when target === area) or come within ~6 m of the named
//                      location `target` inside `area`
//   type 'talk'      → finish a dialogue with NPC `target` (npc ids in dialogue.js)
//   type 'killBoss'  → kill boss / mini-boss `target` (ids in bossBanners.js)
//   type 'collect'   → pick up quest item `target` (`count` copies); the world/boss drops it
//   type 'survive'   → survive event `target` for `count` waves (the world spawns the waves)
//   type 'interact'  → use world object / NPC `target` in `area`
//   type 'horde'     → the first-minute gate horde (DESIGN §14): progress = its kills, done on 'horde:cleared'
// Optional `alt: [{type, target, level?}]` = other events that also complete the objective (robust fallbacks).
// Events for a LATER objective of an active quest skip the steps before it (never blocks a player who goes ahead).
// Objectives complete in order. `marker` = where the quest arrow / minimap marker points.
//
// Named locations the world must expose (area → ids):
//   town:       NPC ids ('bram', 'oda', 'aldric', 'mirela', 'tobin', 'hesk', 'lys', 'wren')
//   greyfields: 'gateHorde' (road just outside the Emberwatch gate), 'chapel' (chapel courtyard),
//               'belltowerDoor' (tower entrance → belltower), 'catacombStairs' (→ catacombs L1),
//               'marrowFarm' (Wren's farmhouse; object 'wren' inside), 'weepingShrine' (graveyard),
//               'morrowGrimtallow' (the graveyard spawn of the named rare elite, spawns.js)
//   belltower:  'bellWarden' (arena centre)
//   catacombs:  'siltAbbot' (L2 chapel hall), 'deepStair' (L2 stairs to L3, opens with abbotKey),
//               'cistern' (L3 arena)
//   hollow:     'slagjaw' (L2 forge), 'throneGate' (L2 end → ashthrone)
//   ashthrone:  'varkhul' (arena centre)
//
// Quest states used by dialogue: 'locked' | 'available' | 'active' | 'done'.

import { PACK_QUESTS } from '../../quests/packs/index.js';

export const QUESTS = [
  {
    // Prolog (Story-Bibel §4 „Ablauf Akt I“ 1–2, Grundlagen §5.4): ein neues Spiel beginnt an Aleits Kräuterhütte in Wendelhain
    id: 'aleitsHint', kind: 'main', order: 0, title: "Aleit's Last Word", giver: 'aleit',
    requires: [], autoStart: true,
    summary: 'Sit with your mother at her herb hut in Wendelhain.',
    description: 'Aleit has not left her bench in front of the herb hut for days. This morning she asked for you. She has kept something from you all your life, and she wants to say it while she still can.',
    objectives: [
      { id: 'farewell', type: 'interact', target: 'aleit', count: 1, area: 'greyfields', text: 'Sit with your mother at her herb hut', marker: { area: 'greyfields', target: 'aleitHut' } },
    ],
    rewards: { xp: 120 },
    turnIn: null,
    completeText: 'Aleit falls asleep in the sun and does not wake. The shard in your hand is warm. Hallstein lies to the south-west, where the road meets the castle gate.',
  },
  {
    id: 'ashAtTheGate', kind: 'main', order: 1, title: 'Storm on Hallstein', giver: 'bram',
    requires: ['aleitsHint'], autoStart: true,
    summary: 'Break the witherlings outside the gate of Hallstein Castle.',
    description: 'On the road to Hallstein you see them: witherlings pouring out of the Wendelauen toward the castle, beasts and people the ember has hollowed out. Captain Hagen has barred the gate. If you want to reach Maren, you go through them.',
    objectives: [
      { id: 'horde', type: 'horde', target: 'firstHorde', count: 36, area: 'greyfields', text: 'Break the witherlings at the gate', marker: { area: 'greyfields', target: 'gateHorde' } },
    ],
    rewards: { xp: 410, gold: 100, item: { rarity: 'magic', slot: 'weapon' } },
    turnIn: null,
    completeText: 'The gate holds. Captain Hagen lets you in and does not ask where you learned to fight like that.',
  },
  {
    id: 'roadToWendelhain', kind: 'main', order: 2, act: 1, title: 'Tracks Toward Wendelhain', giver: 'bram',
    requires: ['ashAtTheGate'], autoStart: true,
    summary: 'Clear the withered stragglers along the Wendelhain roads and check the east and west farms before entering Hallstein\'s inner council.',
    description: 'The gate holds, yet Captain Oswin Hagen refuses to let the outer farms burn unseen. Follow the road through the Wendelauen to the East Farm and the West Farm, break the withered stragglers, and report to Maren Lichtweg inside Hallstein.',
    objectives: [
      { id: 'east', type: 'reach', target: 'eastFarm', count: 1, area: 'greyfields', text: 'Check the East Farm in the Wendelauen', marker: { area: 'greyfields', target: 'eastFarm' } },
      { id: 'west', type: 'reach', target: 'westFarm', count: 1, area: 'greyfields', text: 'Check the West Farm (Markhof)', marker: { area: 'greyfields', target: 'westFarm' } },
      { id: 'clear', type: 'killType', target: 'ghoul', count: 8, area: 'greyfields', text: 'Clear 8 witherlings along the Wendelauen roads', marker: { area: 'greyfields', target: 'road' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Report to Maren Lichtweg in Hallstein', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 850, gold: 240, item: { rarity: 'magic', slot: 'boots' } },
    turnIn: 'oda',
    completeText: 'The outer farms are breathing again. Maren takes your mother\'s shard in both hands and looks north toward the Chiming Tower.',
  },
  {
    id: 'silentBell', kind: 'main', order: 3, title: 'The Tower That Rings Itself', giver: 'oda',
    requires: ['roadToWendelhain'], autoStart: false,   // erst bei Maren in Hallstein (sie erkennt Aleits Splitter)
    summary: 'Climb the Chiming Tower and bring the Threadpuller to rest.',
    description: 'Maren Lichtweg recognises your mother\'s shard at once. Aleit can only have meant one tower: the Chiming Tower at the north end of the Wendelauen. For weeks its bell has rung with no hand on the rope, and every stroke draws more of the withered. Follow the north road and find out who is ringing it.',
    objectives: [
      { id: 'chapel', type: 'reach', target: 'chapel', count: 1, area: 'greyfields', text: 'Reach the Chiming Tower at the north end of the Wendelauen', marker: { area: 'greyfields', target: 'chapel' } },
      { id: 'tower', type: 'reach', target: 'belltower', count: 1, area: 'belltower', text: 'Climb the Chiming Tower', marker: { area: 'greyfields', target: 'belltowerDoor' } },
      { id: 'warden', type: 'killBoss', target: 'bellWarden', count: 1, area: 'belltower', text: 'Defeat Corvin Thale, the Threadpuller', marker: { area: 'belltower', target: 'bellWarden' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Tell Maren the bell is silent', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 1950, gold: 600, item: { rarity: 'rare', slot: 'helm' } },
    turnIn: 'oda',
    completeText: 'The bell falls silent. In the base of the tower an inscription glows, in a script you never learned and can read all the same.',
  },
  {
    id: 'stonesOfHallgrub', kind: 'main', order: 4, act: 1, title: 'The Wedges of Hallgrub', giver: 'aldric',
    requires: ['silentBell'], autoStart: true,
    summary: 'Fetch resonant quarry wedges from Hallgrub Quarry so Hedda can brace the descent beneath the Chiming Tower.',
    description: 'The stairs under the Chiming Tower have shifted in the damp. Smith Hedda Brunnhart remembers old resonance wedges stacked in Hallgrub Quarry east of the Wendelauen. Clear the quarry floor and bring her word.',
    objectives: [
      { id: 'quarry', type: 'reach', target: 'arrival', count: 1, area: 'hallgrub', text: 'Reach Hallgrub Quarry east of the Wendelauen', marker: { area: 'hallgrub', target: 'arrival' } },
      { id: 'floor', type: 'reach', target: 'floor', count: 1, area: 'hallgrub', text: 'Inspect the quarry floor and clear the seepages', marker: { area: 'hallgrub', target: 'floor' } },
      { id: 'report', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Report to Hedda at the smithy in Hallstein', marker: { area: 'town', target: 'aldric' } },
    ],
    rewards: { xp: 2400, gold: 720, item: { rarity: 'rare', slot: 'gloves' } },
    turnIn: 'aldric',
    completeText: 'Good stone never forgets its weight. Hedda\'s braces will hold the stair into the Sunken Archive.',
  },
  {
    id: 'beneathChapel', kind: 'main', order: 5, title: 'Beneath the Chiming Tower', giver: 'oda',
    requires: ['stonesOfHallgrub'], autoStart: true,
    summary: 'Descend into the Sunken Archive and take Archivist Morvel\'s key.',
    description: 'The inscription in the tower bears your father\'s mark and points downward: to an archive from before the Breaking that has stood under water for centuries. Its archivist never left. He keeps the key to the deep stair.',
    objectives: [
      { id: 'enter', type: 'reach', target: 'catacombs', count: 1, area: 'catacombs', level: 1, text: 'Descend into the Sunken Archive', marker: { area: 'greyfields', target: 'catacombStairs' } },
      { id: 'abbot', type: 'killBoss', target: 'siltAbbot', count: 1, area: 'catacombs', level: 2, text: 'Defeat Archivist Morvel', marker: { area: 'catacombs', target: 'siltAbbot', level: 2 } },
      { id: 'key', type: 'collect', target: 'abbotKey', count: 1, area: 'catacombs', level: 2, text: 'Take Morvel\'s key', marker: { area: 'catacombs', target: 'siltAbbot', level: 2 } },
    ],
    rewards: { xp: 3850, gold: 1000, item: { rarity: 'rare', slot: 'weapon' } },
    turnIn: null,
    completeText: 'The key is crystal, cold, and heavier than it has any right to be. Far below, water stirs.',
  },
  {
    id: 'hermitByTheBrook', kind: 'main', order: 6, act: 1, title: 'The Brook\'s Cold Ledger', giver: 'oda',
    requires: ['beneathChapel'], autoStart: true,
    summary: 'Follow the cold current of Morvel\'s key to the old hermitage on the Wendel brook before facing the Flood Warden.',
    description: 'Morvel\'s crystal key hums whenever you turn west toward the Wendel brook. Maren urges you to visit the abandoned hermitage there and check the ford before opening the deep flood chamber.',
    objectives: [
      { id: 'brook', type: 'reach', target: 'arrival', count: 1, area: 'klause', text: 'Travel to the Hermitage on the Wendel Brook', marker: { area: 'klause', target: 'arrival' } },
      { id: 'ford', type: 'reach', target: 'ford', count: 1, area: 'klause', text: 'Inspect the brook ford', marker: { area: 'klause', target: 'ford' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Return to Maren in Hallstein', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 4500, gold: 1150 },
    turnIn: 'oda',
    completeText: 'The brook runs colder than the season allows. Whatever Nereth holds back below is tied to this water.',
  },
  {
    id: 'whatSleeps', kind: 'main', order: 7, title: 'The Flood Warden', giver: 'oda',
    requires: ['hermitByTheBrook'], autoStart: true,
    summary: 'Open the deep stair and defeat Nereth, the Flood Warden.',
    description: 'Morvel\'s key opens the stair to the flood chamber. There Nereth keeps the archive under water so that no one can read what it holds. Behind her lie your father\'s records.',
    objectives: [
      { id: 'stair', type: 'reach', target: 'deepStair', count: 1, area: 'catacombs', level: 2, text: 'Open the deep stair with Morvel\'s key', marker: { area: 'catacombs', target: 'deepStair', level: 2 }, alt: [{ type: 'reach', target: 'catacombs', level: 3 }] },
      { id: 'cistern', type: 'reach', target: 'cistern', count: 1, area: 'catacombs', level: 3, text: 'Find the flood chamber', marker: { area: 'catacombs', target: 'cistern', level: 3 }, alt: [{ type: 'reach', target: 'catacombs', level: 3 }] },
      { id: 'mother', type: 'killBoss', target: 'motherDrowned', count: 1, area: 'catacombs', level: 3, text: 'Defeat Nereth, the Flood Warden', marker: { area: 'catacombs', target: 'cistern', level: 3 } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Return to Maren', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 7700, gold: 1600, item: { rarity: 'legendary' } },
    turnIn: 'oda',
    completeText: 'The water drains into a rift that glows red from below. Between the shelves you find pages in your father\'s hand: plans of a station deep beneath the Ember Shafts.',
  },
  {
    id: 'moorAndGorge', kind: 'main', order: 8, act: 1, title: 'Fen and Gorge', giver: 'bram',
    requires: ['whatSleeps'], autoStart: true,
    summary: 'Before descending into the Ember Shafts, scout the Witherfen and Raven Gorge where ember-tainted witherlings are gathering.',
    description: 'The rift beneath the archive has woken beasts in the outer reaches. Oswin asks you to walk both the Witherfen causeway and the narrows of Raven Gorge to thin their numbers before you descend into the Ember Shafts.',
    objectives: [
      { id: 'moor', type: 'reach', target: 'causeway', count: 1, area: 'welkmoor', text: 'Cross the causeway in the Witherfen', marker: { area: 'welkmoor', target: 'causeway' } },
      { id: 'gorge', type: 'reach', target: 'narrows', count: 1, area: 'rabenklamm', text: 'Scout the narrows of Raven Gorge', marker: { area: 'rabenklamm', target: 'narrows' } },
      { id: 'hunt', type: 'killType', target: 'ghoul', count: 10, text: 'Defeat 10 witherlings in the outer reaches' },
    ],
    rewards: { xp: 8900, gold: 1850, item: { rarity: 'rare', slot: 'belt' } },
    turnIn: null,
    completeText: 'The outer roads are quieter now—and the red glow beneath the archive calls from below.',
  },
  {
    id: 'intoHollow', kind: 'main', order: 9, title: 'Into the Ember Shafts', giver: 'oda',
    requires: ['moorAndGorge'], autoStart: true,
    summary: 'Cross the Ember Shafts, defeat the Shaftbreaker and open the gate to the Silent Station.',
    description: 'Your father\'s plans show old power conduits from Uldrun that have lain open and glowing since the Breaking. A digging machine still works down there, blind and without orders. Behind it lies the gate of the station.',
    objectives: [
      { id: 'enter', type: 'reach', target: 'hollow', count: 1, area: 'hollow', level: 1, text: 'Enter the Ember Shafts', marker: { area: 'catacombs', target: 'cistern', level: 3 } },
      { id: 'slagjaw', type: 'killBoss', target: 'slagjaw', count: 1, area: 'hollow', level: 2, text: 'Defeat the Shaftbreaker', marker: { area: 'hollow', target: 'slagjaw', level: 2 } },
      { id: 'gate', type: 'reach', target: 'throneGate', count: 1, area: 'hollow', level: 2, text: 'Open the gate of the Silent Station', marker: { area: 'hollow', target: 'throneGate', level: 2 }, alt: [{ type: 'reach', target: 'ashthrone', area: 'ashthrone' }] },
    ],
    rewards: { xp: 12900, gold: 2400, item: { rarity: 'rare', slot: 'chest' } },
    turnIn: null,
    completeText: 'The gate slides aside. Beyond it a hall of crystal leads down into the deep, and it is utterly silent.',
  },
  {
    id: 'ashKing', kind: 'main', order: 10, title: 'The Silent Station', giver: 'oda',
    requires: ['intoHollow'], autoStart: true,
    summary: 'Enter the Silent Station and face Solvar, Judge of the Threshold.',
    description: 'The first station on the road to Uldrun. Its keeper has held the way shut since the Breaking, as she was ordered. Whether she lets you pass will be settled in battle.',
    objectives: [
      { id: 'throne', type: 'reach', target: 'ashthrone', count: 1, area: 'ashthrone', text: 'Enter the Silent Station', marker: { area: 'hollow', target: 'throneGate', level: 2 } },
      { id: 'varkhul', type: 'killBoss', target: 'varkhul', count: 1, area: 'ashthrone', text: 'Defeat Solvar, Judge of the Threshold', marker: { area: 'ashthrone', target: 'varkhul' } },
    ],
    rewards: { xp: 23500, gold: 5000, item: { rarity: 'legendary' } },
    turnIn: null,
    completeText: 'The station has recognised you. From now on it brings you back when you fall.',
    ending: true,
  },
  // ── Akt II: Die vergessene Vergangenheit (quests/act2.js) ──────────────
  {
    id: 'firstBuilders', kind: 'main', order: 11, act: 2, title: 'Inscriptions of the First Builders', giver: 'oda',
    requires: ['ashKing'], autoStart: false,   // nach der Station erst heim zu Maren
    summary: 'Find the inscriptions of the first builders in Hallgrub Quarry and bring your copies to Gerlach.',
    description: 'The stranger at the station spoke of the first builders. Gerlach knows where their stone came from: the old Hallgrub quarry east of the Wendelauen, abandoned since the Breaking. Since the station woke, signs have surfaced on its walls that no one saw before.',
    objectives: [
      { id: 'stone1', type: 'interact', target: 'builderStone1', count: 1, area: 'hallgrub', text: 'Read the inscription on the western quarry face', marker: { area: 'hallgrub', target: 'builderStone1' } },
      { id: 'stone2', type: 'interact', target: 'builderStone2', count: 1, area: 'hallgrub', text: 'Read the inscription in the builders\' lodge', marker: { area: 'hallgrub', target: 'builderStone2' } },
      { id: 'stone3', type: 'interact', target: 'builderStone3', count: 1, area: 'hallgrub', text: 'Read the inscription on the unfinished seal stone', marker: { area: 'hallgrub', target: 'builderStone3' } },
      { id: 'decode', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring your copies to Gerlach in Hallstein', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 5300, gold: 900 },
    turnIn: 'hesk',
    completeText: 'U. and A. Child, these notes were written by your father. And the script he wrote in was his mother tongue.',
  },
  {
    id: 'barrowsOfTheFirst', kind: 'main', order: 12, act: 2, title: 'The Barrows of the First', giver: 'hesk',
    requires: ['firstBuilders'], autoStart: true,
    summary: 'Search the western and eastern barrows for older mason marks matching your father\'s script.',
    description: 'Gerlach compares your quarry rubbings with the oldest maps in his satchel. Before the Breaking, the first builders raised barrows north of the Wendelauen. Walk both barrows and see whether those same marks were carved there.',
    objectives: [
      { id: 'west', type: 'reach', target: 'west', count: 1, area: 'huegelgraeber', text: 'Inspect the western barrow', marker: { area: 'huegelgraeber', target: 'west' } },
      { id: 'east', type: 'reach', target: 'east', count: 1, area: 'huegelgraeber', text: 'Inspect the eastern barrow', marker: { area: 'huegelgraeber', target: 'east' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring your notes to Gerlach in Hallstein', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 5600, gold: 1000 },
    turnIn: 'hesk',
    completeText: 'The same hand, centuries earlier—and your father knew how to read it. Now look at the bearing stones.',
  },
  {
    id: 'crossingStreams', kind: 'main', order: 13, act: 2, title: 'Where the Streams Cross', giver: 'hesk',
    requires: ['barrowsOfTheFirst'], autoStart: true,
    summary: 'Read the builders\' bearing stones in the Wendelauen and follow their streams to where they cross.',
    description: 'Gerlach knows three boundary stones from old field maps that never matched any boundary. If they are bearing stones of the first builders, they point somewhere. Your Weave-sight shows you what runs beneath them.',
    objectives: [
      { id: 'peil1', type: 'interact', target: 'peilStone1', count: 1, area: 'greyfields', text: 'Read the bearing stone by the field road', marker: { area: 'greyfields', target: 'peilStone1' } },
      { id: 'peil2', type: 'interact', target: 'peilStone2', count: 1, area: 'greyfields', text: 'Read the bearing stone at the west farm', marker: { area: 'greyfields', target: 'peilStone2' } },
      { id: 'peil3', type: 'interact', target: 'peilStone3', count: 1, area: 'greyfields', text: 'Read the bearing stone by the old glasshouse', marker: { area: 'greyfields', target: 'peilStone3' } },
      { id: 'cross', type: 'interact', target: 'crossingSeal', count: 1, area: 'greyfields', text: 'Find the place where the streams cross', marker: { area: 'greyfields', target: 'crossingSeal' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Tell Gerlach what you found', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 6000, gold: 1100 },
    turnIn: 'hesk',
    completeText: 'A lock needs a door. "Where the water first stood" - give me time with my books.',
  },
  {
    id: 'gorgeOfRibs', kind: 'main', order: 14, act: 2, title: 'Beneath the Rib Gate', giver: 'hesk',
    requires: ['crossingStreams'], autoStart: true,
    summary: 'Examine the ancient Rib Gate in the Stream Gorge where the underground current surfaces.',
    description: 'Before you follow the Wendel brook to its spring, Gerlach wants a look at the Stream Gorge—where rib-shaped arches of dark stone rise out of the gravel. Clear the burrowers beneath the gate.',
    objectives: [
      { id: 'gate', type: 'reach', target: 'gate', count: 1, area: 'stromschlund', text: 'Reach the Rib Gate in the Stream Gorge', marker: { area: 'stromschlund', target: 'gate' } },
      { id: 'burrowers', type: 'killType', target: 'burrower', count: 6, text: 'Defeat 6 burrowers around the gorge' },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Report to Gerlach in Hallstein', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 6400, gold: 1150 },
    turnIn: 'hesk',
    completeText: 'Those ribs are conduits, child—just like the Ember Shafts, only carved to carry water instead of fire.',
  },
  {
    id: 'firstWater', kind: 'main', order: 15, act: 2, title: 'Where the Water First Stood', giver: 'hesk',
    requires: ['gorgeOfRibs'], autoStart: true,
    summary: 'Find the spring of the Wendel brook and the hermitage where your father worked.',
    description: 'Archivist Morvel kept a record of every flood. The water that filled the archive did not come from the cistern but from the spring of the Wendel brook, up in the woods. A hermitage stands there that belongs to no one. Your father wrote of the place "where the water first stood".',
    objectives: [
      { id: 'spring', type: 'interact', target: 'firstWaterSpring', count: 1, area: 'klause', text: 'Examine the spring by the hermitage on the Wendel brook', marker: { area: 'klause', target: 'firstWaterSpring' } },
      { id: 'desk', type: 'interact', target: 'fatherDesk', count: 1, area: 'klause', text: 'Read what your father left in his workshop', marker: { area: 'klause', target: 'fatherDesk' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Bring your father\'s letter to Maren', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 7000, gold: 1200 },
    turnIn: 'oda',
    completeText: 'He loved her, child. It is written nowhere in this letter, and yet it is in every line.',
  },
  {
    id: 'threeProvincesWait', kind: 'main', order: 16, act: 2, title: 'Three Open Borders', giver: 'mirela',
    requires: ['firstWater'], autoStart: true,
    summary: 'Speak with Tamsin and Gerlach about the three realms beyond the Wendelauen before waking the three nodes.',
    description: 'Tamsin\'s riders bring news from Brannmark, Malsken, and the Still Lands: the outer provinces feel the ground humming already. Speak with Tamsin and Gerlach to prepare the resonance.',
    objectives: [
      { id: 'tamsin', type: 'talk', target: 'mirela', count: 1, area: 'town', text: 'Speak with Tamsin Weel about the outer provinces', marker: { area: 'town', target: 'mirela' } },
      { id: 'gerlach', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Confirm the bearing with Gerlach', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 7400, gold: 1300 },
    turnIn: 'hesk',
    completeText: 'All three borders are listening. Now go and wake the three streams.',
  },
  {
    id: 'threeNodes', kind: 'main', order: 17, act: 2, title: 'Three Streams, One Tone', giver: 'hesk',
    requires: ['threeProvincesWait'], autoStart: true,
    summary: 'Attune the three nodes your father named with the shard: in the Witherfen, in Raven Gorge and beneath the Barrows.',
    description: 'Your father wrote that a key alone is not enough: the three streams must sound at once. Their nodes lie in the Witherfen, where the withering began, in the basin of Raven Gorge and in the stone circle of the Barrows. Gerlach warns that loose embers will break out when you touch them.',
    objectives: [
      { id: 'bell', type: 'interact', target: 'nodeBell', count: 1, area: 'welkmoor', text: 'Attune the node in the stone circle of the Witherfen', marker: { area: 'welkmoor', target: 'nodeBell' } },
      { id: 'archive', type: 'interact', target: 'nodeArchive', count: 1, area: 'rabenklamm', text: 'Attune the node in the basin of Raven Gorge', marker: { area: 'rabenklamm', target: 'nodeArchive' } },
      { id: 'shaft', type: 'interact', target: 'nodeShaft', count: 1, area: 'huegelgraeber', text: 'Attune the node in the stone circle of the Barrows', marker: { area: 'huegelgraeber', target: 'nodeShaft' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Tell Gerlach that the streams are sounding', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 8250, gold: 1400 },
    turnIn: 'hesk',
    completeText: 'My candle flames all lean the same way now. Towards the Ancestors\' Grove.',
  },
  {
    id: 'vaelithUnbound', kind: 'main', order: 18, act: 2, title: 'The One Where the Streams Cross', giver: 'hesk',
    requires: ['threeNodes'], autoStart: true,
    summary: 'Open the seal in the Ancestors\' Grove with the shard and face whatever the first builders locked away.',
    description: 'All three streams are sounding. The seal in the Ancestors\' Grove answers now: stone and crystal, warmth and cold. Whoever touches it with a key from both worlds will wake its guardians, and then, perhaps, what lies beneath.',
    objectives: [
      { id: 'wake', type: 'interact', target: 'sealWake', count: 1, area: 'greyfields', text: 'Touch the seal in the Ancestors\' Grove with the shard', marker: { area: 'greyfields', target: 'sealWake' } },
      { id: 'guardians', type: 'interact', target: 'sealGuardians', count: 1, area: 'greyfields', text: 'Defeat the seal guardians of stone and crystal', marker: { area: 'greyfields', target: 'sealGuardians' } },
      { id: 'release', type: 'interact', target: 'sealRelease', count: 1, area: 'greyfields', text: 'Release the seal', marker: { area: 'greyfields', target: 'sealRelease' } },
      { id: 'speak', type: 'talk', target: 'vaelith', count: 1, area: 'greyfields', text: 'Speak with the one who was locked away', marker: { area: 'greyfields', target: 'vaelith' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Tell Maren what happened in the Ancestors\' Grove', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 11600, gold: 2000, item: { rarity: 'legendary', slot: 'amulet' } },
    turnIn: 'oda',
    completeText: 'Aleit saw him, the night you were born, standing in her garden. I did not believe her. Forgive me, Aleit.',
  },
  {
    id: 'orderOfSilence', kind: 'main', order: 19, act: 3, title: 'Keepers of the Silence', giver: 'oda',
    requires: ['vaelithUnbound'], autoStart: true,
    summary: 'A grey-robed envoy of the Order of Silence waits at Hallstein\'s gate. The Order wants Vaelith sealed again.',
    description: 'Word of the open seal has travelled fast. The Order of Silence, keepers of the seals since the Breaking, has sent an envoy to Hallstein, At Stillford, the Order\'s old house by the ford, the brothers are charging still stones meant to close the seal again.',
    objectives: [
      { id: 'brida', type: 'talk', target: 'brida', count: 1, area: 'town', text: 'Speak with the envoy of the Order at the gate', marker: { area: 'town', target: 'brida' } },
      { id: 'hesk', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Ask Gerlach about the Order\'s still stones', marker: { area: 'town', target: 'hesk' } },
      { id: 'stones', type: 'interact', target: 'stillStone', count: 3, area: 'stillfurt', text: 'Break the still stones at Stillford Priory', marker: { area: 'stillfurt', target: 'stillStone' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Tell Vaelith what the Order is doing', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 8800, gold: 1500 },
    turnIn: 'vaelith',
    completeText: 'They are not wrong to fear me. They are only wrong about what fear should make them do.',
  },
  {
    id: 'cloisterCourt', kind: 'main', order: 20, act: 3, title: 'The Court of Stillford', giver: 'vaelith',
    requires: ['orderOfSilence'], autoStart: true,
    summary: 'Return to Stillford Priory\'s inner court and inspect the silent shrine before the Order strikes the Silent Station.',
    description: 'Brida\'s scouts left behind more than still stones. Vaelith asks you to walk the cloister court of Stillford and inspect the silent shrine so you know what Anselm is preparing to ignite.',
    objectives: [
      { id: 'court', type: 'reach', target: 'court', count: 1, area: 'stillfurt', text: 'Enter the cloister court of Stillford Priory', marker: { area: 'stillfurt', target: 'court' } },
      { id: 'shrine', type: 'reach', target: 'shrine', count: 1, area: 'stillfurt', text: 'Inspect the silent shrine', marker: { area: 'stillfurt', target: 'shrine' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Report to Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 9200, gold: 1650 },
    turnIn: 'vaelith',
    completeText: 'They have already lit the tinder. Hurry to the Silent Station before it forgets your name.',
  },
  {
    id: 'silentStation', kind: 'main', order: 21, act: 3, title: 'The Station Falls Silent', giver: 'vaelith',
    requires: ['cloisterCourt'], autoStart: true,
    summary: 'The Order is silencing the Silent Station. If it forgets your signature, there is no reconstruction and no road to Uldrun.',
    description: 'Vaelith feels the station going quiet. The Order has lit still fires in the hall where Solvar stood guard and chained the station\'s heart. Prior Anselm Grauwald himself leads them.',
    objectives: [
      { id: 'fires', type: 'interact', target: 'stationFire', count: 2, area: 'ashthrone', text: 'Douse the still fires in the Silent Station', marker: { area: 'ashthrone', target: 'stationFire' } },
      { id: 'heart', type: 'interact', target: 'stationHeart', count: 1, area: 'ashthrone', text: 'Free the station\'s heart from the Order\'s chains', marker: { area: 'ashthrone', target: 'stationHeart' } },
      { id: 'anselm', type: 'talk', target: 'anselm', count: 1, area: 'ashthrone', text: 'Speak with Prior Anselm Grauwald', marker: { area: 'ashthrone', target: 'anselm' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Bring Anselm\'s answer to Vaelith', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 9800, gold: 1800, item: { rarity: 'rare' } },
    turnIn: 'vaelith',
    completeText: 'A witness. He wants a witness. Then let him have one, and let it be the whole valley.',
  },
  {
    id: 'oathAtTheSeal', kind: 'main', order: 22, act: 3, title: 'An Oath at the Seal', giver: 'vaelith',
    requires: ['silentStation'], autoStart: true,
    summary: 'At the open seal, Vaelith will swear his oath before the Order. You carry the key that binds it.',
    description: 'Prior Anselm will not seal Vaelith again if Vaelith binds himself: an oath spoken at the seal where he was locked away, witnessed by the Order and sealed with the shard of stone and crystal.',
    objectives: [
      { id: 'oath', type: 'interact', target: 'oathStone', count: 1, area: 'greyfields', text: 'Meet Anselm and Vaelith at the seal in the Ancestors\' Grove and lay the shard on the oath stone', marker: { area: 'greyfields', target: 'oathStone' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Tell Maren about the oath', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 11100, gold: 2200, item: { rarity: 'legendary', slot: 'ring' } },
    turnIn: 'oda',
    completeText: 'An oath before witnesses. Aleit would have liked that. She never trusted anything that was said in the dark.',
  },
  {
    id: 'provincialEchoes', kind: 'main', order: 23, act: 3, thread: 'schleier', title: 'Echoes in the Rifts', giver: 'vaelith',
    requires: ['oathAtTheSeal'], autoStart: true,
    summary: 'Before marching into the outer provinces, enter a Weave Rift via Hallstein\'s obelisk and calm the fractured echo.',
    description: 'Vaelith\'s oath sent a ripple through every frayed seam in Ardun. Enter a Weave Rift through Hallstein\'s obelisk and defeat 8 rift-born foes so the outer provinces can answer without tearing.',
    objectives: [
      { id: 'enter', type: 'reach', target: 'rift', count: 1, area: 'rift', text: 'Enter a Weave Rift via Hallstein\'s obelisk', marker: { area: 'town', target: 'obelisk' } },
      { id: 'clear', type: 'killType', target: 'ghoul', count: 8, area: 'rift', text: 'Defeat 8 rift-born witherlings inside the Weave Rift' },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Speak with Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 11700, gold: 2350, item: { rarity: 'rare', slot: 'ring' } },
    turnIn: 'vaelith',
    completeText: 'The rift settles like cold water. Now look outward—Brannmark\'s walls are calling.',
  },
  // ── Act III: Die verborgene Welt & Die fünf Fäden über ganz Ardun ─────────
  {
    id: 'brokenWeave', kind: 'main', order: 24, act: 3, thread: 'stein', title: 'The Broken Weave', giver: 'vaelith',
    requires: ['provincialEchoes'], autoStart: true,
    summary: 'Hallstein\'s three nodes ring, yet the outer provinces of Brannmark stay silent. In two distant villages, a grey-eyed mason left hollows sized for your shard.',
    description: 'After Vaelith\'s oath, Oswin\'s scouts bring word from across Brannmark: wherever old walls hold back the hills, a single brick was left out at chest height—and behind each gap rests a hollow your shard fits. Visit both assigned Brannmark provinces on the world map.',
    objectives: [
      { id: 'hollow', type: 'interact', target: 'masonHollow', count: 2, text: 'Inspect the mason\'s hollows in two Brannmark provinces (world map)' },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Report your findings to Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 12300, gold: 2500 },
    turnIn: 'vaelith',
    completeText: 'Connect those walls on a map and you do not get a road. You get the outline of a hand pushing up against Ardun from below. Hallstein widens your building land in the Wendelauen.',
  },
  {
    id: 'eightNames', kind: 'main', order: 25, act: 3, thread: 'orden', title: 'The Eighth Name', giver: 'kaelen',
    requires: ['brokenWeave'], autoStart: true,
    summary: 'Prior Anselm keeps his oath and opens an Order archive deep in the Still Lands—where the oldest register held eight founders, not seven.',
    description: 'Far beyond Hallstein, in a quiet province of the Still Lands, the Order hid pages cut from Hesmet Stillwasser\'s first register. Kaelen suspects the eighth name belongs to someone who wrote "do not search" beside Wendelhain.',
    objectives: [
      { id: 'strip', type: 'interact', target: 'eighthNameStrip', count: 1, text: 'Recover the sealed reliquary in the Still Lands (world map)' },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Show the cut page to Maren in Hallstein', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 13800, gold: 2900, item: { rarity: 'rare', slot: 'amulet' } },
    turnIn: 'oda',
    completeText: 'Aleit\'s grandmother never spoke of the Order. Now we know why she was the eighth—and why Maren can now share her elixirs and the old craft of reforging with you.',
  },
  {
    id: 'crownListens', kind: 'main', order: 26, act: 3, thread: 'krone', title: 'The Crown Listens', giver: 'mirela',
    requires: ['eightNames'], autoStart: true,
    summary: 'Cold, newly minted coins from Malsken appear wherever a node begins to ring. Tamsin traced a royal courier\'s chest into the Kingdom of Malsken.',
    description: 'Someone at the court of Malsken keeps a map studded with red pins for every ringing node—and a second crystal chair beside the throne. Travel to the assigned province in Malsken and seize the Tactmaster\'s ledger.',
    objectives: [
      { id: 'ledger', type: 'interact', target: 'malskenLedger', count: 1, text: 'Recover the Tactmaster\'s chest in Malsken (world map)' },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Bring the ledger to Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 15000, gold: 3400 },
    turnIn: 'vaelith',
    completeText: '"For the Choir." They believe enough ringing nodes can be struck at once—and carved your name into the crystal chair. Tamsin enlarges your province outposts and sends her caravans out to outpace them.',
  },
  {
    id: 'beyondTheVeil', kind: 'main', order: 27, act: 3, thread: 'schleier', title: 'Seams in the Veil', giver: 'hesk',
    requires: ['crownListens'], autoStart: true,
    summary: 'In the Prince-Bishopric of Mondrach, near the western Veil, clocks tick louder and warm wind carries light from the far side.',
    description: 'The Veil is not mist—it is dry and warm, like a room someone just left. Gerlach traced a thinning seam to a border province of Mondrach. Seal the breach before the breath on the other side exhales.',
    objectives: [
      { id: 'seam', type: 'interact', target: 'veilSeam', count: 1, text: 'Seal the Veil seam in Mondrach (world map)' },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Tell Vaelith what moved beyond the Veil', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 17000, gold: 3900 },
    turnIn: 'vaelith',
    completeText: 'Four hundred years of held breath—and lights on the other side, searching. Border bastions and the smiths\' master recipes now strengthen Hallstein.',
  },
  {
    id: 'songFromTheDeep', kind: 'main', order: 28, act: 3, thread: 'tiefe', title: 'The Song from the Deep', giver: 'vaelith',
    requires: ['beyondTheVeil'], autoStart: true,
    summary: 'With four realms touched, the Silent Station opens a deeper threshold: the Crystal Hall of Uldrun, where a twenty-year gap in the song awaits your cadence.',
    description: 'Descend past the Silent Station into the Crystal Hall of Uldrun—the first playable chamber of the world beneath the stone. Attune the resonance core bearing "U." and hear what answers from the deep.',
    objectives: [
      { id: 'threshold', type: 'interact', target: 'uldrunThreshold', count: 1, area: 'uldrun', text: 'Enter the Crystal Hall of Uldrun via the Silent Station and attune the resonance core ("U.")', marker: { area: 'uldrun', target: 'uldrunThreshold' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Speak with Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 19000, gold: 5000, item: { rarity: 'legendary', slot: 'helm' } },
    turnIn: 'vaelith',
    completeText: 'The threshold of Uldrun knows your hum—and the fresh mortar below bears Ulrek\'s thumbprint. Master blueprints and the Crystal Hall now stand open before you.',
  },
  // ── Act IV: Unter dem Stein (Uldrun, Ulrek & die Vollendung der Fäden) ───
  {
    id: 'uldrunChorus', kind: 'main', order: 29, act: 4, thread: 'tiefe', title: 'The Lamps of Uldrun', giver: 'vaelith',
    requires: ['songFromTheDeep'], autoStart: true,
    summary: 'In Uldrun the halls stay bright because people sing in turns—yet three lamps at the outer threshold have flickered for twenty years.',
    description: 'Step deeper into the Crystal Hall of Uldrun. Three resonance lamps stand dimmed along the outer ring because one voice has been missing for two decades. Attune all three lamps, weather the guardian surge, and listen to what answers from the smithies below.',
    objectives: [
      { id: 'lamps', type: 'interact', target: 'uldrunLamp', count: 3, area: 'uldrun', text: 'Attune the three Crystal Lamps in the Crystal Hall of Uldrun', marker: { area: 'uldrun', target: 'uldrunLamp' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Tell Vaelith what answered in the Crystal Hall', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 20800, gold: 5800 },
    turnIn: 'vaelith',
    completeText: 'The lamps burn steady again—and a smith from Uldrun answered from behind the inner gate. Uldrun crystal-forging recipes are now yours.',
  },
  {
    id: 'erzhaldenEcho', kind: 'main', order: 30, act: 4, thread: 'tiefe', title: 'The Forge-Halls of Erzhalden', giver: 'aldric',
    requires: ['uldrunChorus'], autoStart: true,
    summary: 'Deep in the Crystal Hall of Uldrun, old crystal constructs still patrol the ore rails of Erzhalden.',
    description: 'Hedda\'s eyes shine at the thought of Uldrun\'s crystal forges, yet the awakened constructs in the side galleries block every cart. Enter Uldrun, clear 8 crystal constructs, and report back to Hedda.',
    objectives: [
      { id: 'constructs', type: 'killType', target: 'knight', count: 8, area: 'uldrun', text: 'Defeat 8 crystal constructs in Uldrun', marker: { area: 'uldrun', target: 'uldrunLamp' } },
      { id: 'report', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Report to Hedda Brunnhart in Hallstein', marker: { area: 'town', target: 'aldric' } },
    ],
    rewards: { xp: 21700, gold: 6100 },
    turnIn: 'aldric',
    completeText: 'Now the rails are quiet, and my hammer knows what kind of anvil awaits below.',
  },
  {
    id: 'handUnderArdun', kind: 'main', order: 31, act: 4, thread: 'stein', title: 'The Outline of a Hand', giver: 'hesk',
    requires: ['erzhaldenEcho'], autoStart: true,
    summary: 'The last stone wall from this very year stands in a remote province of Mondrach—with fresh mortar, a larger thumbprint matching yours, and a Rift echoing nearby.',
    description: 'Gerlach plotted every mason\'s hollow on his chart: one finger was missing. Travel to the assigned border province of Mondrach, inspect the stone with fresh mortar, then enter a Weave Rift via Hallstein\'s obelisk to free the trapped echo.',
    objectives: [
      { id: 'mortar', type: 'interact', target: 'freshMortarStone', count: 1, text: 'Inspect the stone with fresh mortar in Mondrach (world map)' },
      { id: 'echo', type: 'interact', target: 'riftEcho', count: 1, area: 'rift', text: 'Enter a Weave Rift and free the trapped echo', marker: { area: 'rift', target: 'riftEcho' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring the echo\'s words to Gerlach in Hallstein', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 22600, gold: 6500, item: { rarity: 'legendary', slot: 'amulet' } },
    turnIn: 'hesk',
    completeText: 'Fresh mortar from this year—and the echo carried your father\'s cadence. Rift attunement is now unlocked.',
  },
  {
    id: 'tactmasterChoir', kind: 'main', order: 32, act: 4, thread: 'krone', title: 'The Tactmaster of Malsken', giver: 'mirela',
    requires: ['handUnderArdun'], autoStart: true,
    summary: 'The Crown\'s Tactmaster is attempting to strike a province node by force in Malsken—risking another vanished village.',
    description: 'Tamsin\'s scouts bring urgent news from Malsken: royal resonance anchors have been driven around a province sanctuary. Travel to the threatened Malsken province, douse both anchors, and defeat the Tactmaster\'s Crystal Construct.',
    objectives: [
      { id: 'anchors', type: 'interact', target: 'tactmasterAnchor', count: 2, text: 'Douse both resonance anchors in Malsken (world map)' },
      { id: 'report', type: 'talk', target: 'mirela', count: 1, area: 'town', text: 'Report the province\'s rescue to Tamsin in Hallstein', marker: { area: 'town', target: 'mirela' } },
    ],
    rewards: { xp: 25100, gold: 7500, item: { rarity: 'legendary', slot: 'belt' } },
    turnIn: 'mirela',
    completeText: 'Two anchors shattered and the village still stands on every map. The free provinces have granted Hallstein a Royal Charter.',
  },
  {
    id: 'brokenLineSurvey', kind: 'main', order: 33, act: 4, thread: 'tiefe', title: 'The Broken Lines', giver: 'vaelith',
    requires: ['tactmasterChoir'], autoStart: true,
    summary: 'Before opening King Ulrek\'s northern lectern, walk the Crystal Hall of Uldrun and speak with Maren about what the old stones demand.',
    description: 'Four sealed lines still lie silent beneath Uldrun. Vaelith asks you to enter the Crystal Hall once more to test the air around the sealed tracks, then speak with Maren before approaching Ulrek\'s lectern.',
    objectives: [
      { id: 'uldrun', type: 'reach', target: 'uldrun', count: 1, area: 'uldrun', text: 'Survey the sealed tracks in the Crystal Hall of Uldrun', marker: { area: 'uldrun', target: 'ulrekLectern' } },
      { id: 'maren', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Speak with Maren Lichtweg in Hallstein', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 27200, gold: 8200 },
    turnIn: 'oda',
    completeText: 'Maren nods slowly. "Whatever your father wrote at that lectern, read it with steady hands."',
  },
  {
    id: 'kingBeneathStone', kind: 'main', order: 34, act: 4, thread: 'schleier', title: 'The King Beneath the Stone', giver: 'vaelith',
    requires: ['brokenLineSurvey'], autoStart: true,
    summary: 'At the northern lectern of the Crystal Hall lies the truth about King Ulrek of Uldrun—why he never returned, and what he holds back beneath the stone.',
    description: 'Return to the Crystal Hall of Uldrun and breach the northern vault. Face the Deep Vault Seal Warden and read King Ulrek\'s final ledger—the plan written for a child of both worlds.',
    objectives: [
      { id: 'lectern', type: 'interact', target: 'ulrekLectern', count: 1, area: 'uldrun', text: 'Defeat the Deep Vault Warden and read King Ulrek\'s lectern in Uldrun', marker: { area: 'uldrun', target: 'ulrekLectern' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Speak with Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 29500, gold: 10000, item: { rarity: 'unique', slot: 'shoulders' } },
    turnIn: 'vaelith',
    completeText: 'King Ulrek did not vanish—he is holding the deepest seal until you are ready to share the weight. Uldrun\'s legacy stands open before you.',
  },
  // ── Act V: Der erste Schleier (Yeonewenia, Stillwasser & die Krone) ─────
  {
    id: 'firstVeilSeam', kind: 'main', order: 35, act: 5, thread: 'schleier', title: 'The First Seam of the Veil', giver: 'vaelith',
    requires: ['kingBeneathStone'], autoStart: true,
    summary: 'Ulrek\'s ledger points beyond the western Veil toward Yeonewenia. Enter a Weave Rift and stabilize the first veil anchor.',
    description: 'Now that King Ulrek\'s plan is no longer a secret, the western Veil is thinning faster. Enter a Weave Rift through Hallstein\'s obelisk, touch the Veil Seam Anchor, and defeat 10 rift-born constructs.',
    objectives: [
      { id: 'seam', type: 'interact', target: 'riftVeilSeam', count: 1, area: 'rift', text: 'Stabilize the Veil Seam Anchor inside a Weave Rift', marker: { area: 'rift', target: 'riftVeilSeam' } },
      { id: 'foes', type: 'killType', target: 'knight', count: 10, area: 'rift', text: 'Defeat 10 rift-born constructs' },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Return to Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 33500, gold: 12000, item: { rarity: 'legendary', slot: 'weapon' } },
    turnIn: 'vaelith',
    completeText: 'Through the stabilized seam, the warm wind of Yeonewenia carries the scent of pine and salt—someone is waiting on the far side.',
  },
  {
    id: 'stillwaterLedger', kind: 'main', order: 36, act: 5, thread: 'orden', title: 'The Stillwater Ledger', giver: 'hesk',
    requires: ['firstVeilSeam'], autoStart: true,
    summary: 'Gerlach discovers a hidden vault in the deepest level of the Sunken Archive holding Hesmet Stillwater\'s original survey.',
    description: 'Hesmet Stillwater sealed the Silent Station alongside Solvar four centuries ago. Gerlach believes her own survey lies in a dry alcove on the third level of the Sunken Archive. Recover it and bring it to Maren.',
    objectives: [
      { id: 'vault', type: 'interact', target: 'stillwaterVault', count: 1, area: 'catacombs', level: 3, text: 'Open Hesmet Stillwater\'s vault in the Sunken Archive (Level 3)', marker: { area: 'catacombs', target: 'stillwaterVault', level: 3 } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Bring Stillwater\'s ledger to Maren in Hallstein', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 36000, gold: 13500, item: { rarity: 'legendary', slot: 'offhand' } },
    turnIn: 'oda',
    completeText: 'Stillwater did not seal Uldrun out of hatred—she sealed it to buy Ardun four hundred winters to heal.',
  },
  {
    id: 'crownAndSteam', kind: 'main', order: 37, act: 5, thread: 'krone', title: 'Crown and Steam', giver: 'mirela',
    requires: ['stillwaterLedger'], autoStart: true,
    summary: 'Malsken\'s Crown marches on the border provinces with steam-driven anchors. Secure the border post and forge neutral seals with Hedda.',
    description: 'Tamsin\'s riders report royal surveyors planting boundary posts in the open provinces. Inspect the Crown Border Post on the world map, then speak with Hedda Brunnhart to stamp neutral guild seals for Hallstein.',
    objectives: [
      { id: 'post', type: 'interact', target: 'crownBorderPost', count: 1, text: 'Neutralize the Crown Border Post in the outer provinces (world map)' },
      { id: 'hedda', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Speak with Hedda Brunnhart at the smithy', marker: { area: 'town', target: 'aldric' } },
    ],
    rewards: { xp: 39000, gold: 15000, item: { rarity: 'legendary', slot: 'chest' } },
    turnIn: 'aldric',
    completeText: 'Let the Crown keep its crystal chair—the free provinces now answer to Hallstein\'s seal.',
  },
  {
    id: 'shatteredLine', kind: 'main', order: 38, act: 5, thread: 'tiefe', title: 'The Shattered Line', giver: 'vaelith',
    requires: ['crownAndSteam'], autoStart: true,
    summary: 'In Uldrun, the sealed Silent Lines stir. Clear the obsidian shieldbearers and strike the deep chime to open the way toward Last Halt.',
    description: 'The sealed tracks of Uldrun are waking on their own. Descend into the Crystal Hall, defeat 8 shieldbearers guarding the deep chime, and sound the chime to clear the line.',
    objectives: [
      { id: 'guards', type: 'killType', target: 'shieldbearer', count: 8, area: 'uldrun', text: 'Defeat 8 shieldbearers in Uldrun', marker: { area: 'uldrun', target: 'uldrunDeepChime' } },
      { id: 'chime', type: 'interact', target: 'uldrunDeepChime', count: 1, area: 'uldrun', text: 'Sound the Deep Chime of Uldrun', marker: { area: 'uldrun', target: 'uldrunDeepChime' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Report to Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 42500, gold: 17000, item: { rarity: 'unique', slot: 'boots' } },
    turnIn: 'vaelith',
    completeText: 'A low note rolls down the dark rails—for the first time in four centuries, Last Halt answers.',
  },
  // ── Act VI: Die Bruchlande & Okumiras Herz ───────────────────────────────
  {
    id: 'lastHaltUldrun', kind: 'main', order: 39, act: 6, thread: 'stein', title: 'Last Halt at the Fracture', giver: 'vaelith',
    requires: ['shatteredLine'], autoStart: true,
    summary: 'Reach the beacon of Last Halt in Uldrun and retrieve King Ulrek\'s counterweight before the Fracture widens.',
    description: 'At the far end of the Crystal Hall lies the beacon of Last Halt. Activate the beacon, recover Ulrek\'s counterweight, and bring it to Vaelith.',
    objectives: [
      { id: 'beacon', type: 'interact', target: 'uldrunLastHalt', count: 1, area: 'uldrun', text: 'Awaken the Last Halt Beacon in Uldrun', marker: { area: 'uldrun', target: 'uldrunLastHalt' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Deliver the counterweight to Vaelith', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 46000, gold: 19000, item: { rarity: 'unique', slot: 'gloves' } },
    turnIn: 'vaelith',
    completeText: 'Stone and crystal balance once more. Only one riddle remains: why the Seven Realms were veiled.',
  },
  {
    id: 'archiveOfCersia', kind: 'main', order: 40, act: 6, thread: 'schleier', title: 'The Glass Archives of Cersia', giver: 'hesk',
    requires: ['lastHaltUldrun'], autoStart: true,
    summary: 'Recover a Cersian glass-tablet from a deep Weave Rift to learn why the Seven Realms were hidden behind the Veil.',
    description: 'Gerlach\'s chronometer trembles toward the east: Cersia\'s glass libraries drifted into the Weave during the Breaking. Enter a Weave Rift, claim the glass-tablet, and bring it to Gerlach.',
    objectives: [
      { id: 'tablet', type: 'interact', target: 'cersiaTablet', count: 1, area: 'rift', text: 'Recover the Cersian Glass-Tablet inside a Weave Rift', marker: { area: 'rift', target: 'cersiaTablet' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring the glass-tablet to Gerlach in Hallstein', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 50000, gold: 22000, item: { rarity: 'unique', slot: 'helm' } },
    turnIn: 'hesk',
    completeText: 'The Seven Realms were never banished—they were sheltered until Ardun learned to sing in five voices instead of one.',
  },
  {
    id: 'okumiraHeart', kind: 'main', order: 41, act: 6, thread: 'tiefe', title: 'The Heart of Okumira', giver: 'vaelith',
    requires: ['archiveOfCersia'], autoStart: true,
    summary: 'All five threads converge at the Heart Anchor in Uldrun. Attune the anchor and usher in the First Dawn of Ardun.',
    description: 'Stone, Order, Crown, Veil, and Deep—every thread you have woven meets at the Heart Anchor beneath Uldrun. Descend one final time, attune the anchor, and return to Vaelith in Hallstein.',
    objectives: [
      { id: 'heart', type: 'interact', target: 'okumiraAnchor', count: 1, area: 'uldrun', text: 'Attune the Heart Anchor beneath Uldrun', marker: { area: 'uldrun', target: 'okumiraAnchor' } },
      { id: 'report', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Speak with Vaelith in Hallstein', marker: { area: 'town', target: 'vaelith' } },
    ],
    rewards: { xp: 60000, gold: 30000, item: { rarity: 'unique', slot: 'weapon' } },
    turnIn: 'vaelith',
    completeText: 'The five threads hold—not as chains, but as a bridge. Across Ardun and Uldrun, the First Dawn breaks.',
  },
  // ── side quests ─────────────────────────────────────────────────────────
  {
    id: 'wildTamer', kind: 'side', title: 'Tracks in the Weave', giver: 'mirela', requires: ['brokenWeave'],
    summary: 'Wild mounts in Brannmark are leaving faint ember tracks where the weave touches the grass.',
    description: 'Tamsin heard of a wild herd near a Brannmark province whose lead stallion carries pure ember in its hooves. Follow the track on the world map and bring word back to Hallstein.',
    objectives: [
      { id: 'track', type: 'interact', target: 'wildTrack', count: 1, text: 'Inspect the ember track in Brannmark (world map)' },
      { id: 'report', type: 'talk', target: 'mirela', count: 1, area: 'town', text: 'Return to Tamsin in Hallstein', marker: { area: 'town', target: 'mirela' } },
    ],
    rewards: { xp: 14000, gold: 2200 },
    turnIn: 'mirela',
    completeText: 'Wild mounts with ember in their blood—our stables will never be the same.',
  },
  {
    id: 'riftSurvey', kind: 'side', title: 'Ticking in the Rift', giver: 'hesk', requires: ['beyondTheVeil'],
    summary: 'Gerlach built a crystal chronometer to measure how time bends inside a Weave Rift.',
    description: 'Enter a Weave Rift from Hallstein\'s obelisk and activate Gerlach\'s chronometer inside. Return with the reading.',
    objectives: [
      { id: 'chrono', type: 'interact', target: 'riftChronometer', count: 1, area: 'rift', text: 'Activate the Veil Chronometer inside a Weave Rift', marker: { area: 'rift', target: 'riftChronometer' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring the reading to Gerlach in Hallstein', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 18000, gold: 3000, item: { rarity: 'rare', slot: 'ring' } },
    turnIn: 'hesk',
    completeText: 'It neither gained nor lost a second—it simply ticked louder. Just as the old sailors said.',
  },
  {
    id: 'stromfresser', kind: 'side', title: 'What Drinks from the Stream', giver: 'hesk', requires: ['intoHollow'],
    summary: 'Gerlach\'s inkwell wanders across his desk. Something vast is moving beneath the Wendelauen.',
    description: 'For days the ground in Hallstein has trembled shortly before dawn. Gerlach drew the tremors on a map: they circle a crater in the south-east where the ember stream lies open. Shepherds call it the Streammaw.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'gate', count: 1, area: 'stromschlund', text: 'Go to the crater at the Streammaw', marker: { area: 'stromschlund', target: 'gate' } },
      { id: 'boss', type: 'killBoss', target: 'ormrath', count: 1, area: 'stromschlund', text: 'Strike the Stream Heart and defeat Ormrath', marker: { area: 'stromschlund', target: 'ormrath' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Tell Gerlach what you saw', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 9000, gold: 1500, item: { rarity: 'legendary', slot: 'amulet' } },
    turnIn: 'hesk',
    completeText: 'A burrower. An ordinary burrower, four hundred years at the stream. I shall never again call anything too small to matter.',
  },
  {
    id: 'fatherNotes', kind: 'side', title: 'Ulrek\'s Scattered Notes', giver: 'hesk', requires: ['firstWater'],
    summary: 'Your father left more than one letter. Gerlach has found hints of five more notes signed "U.".',
    description: 'In the margins of Morvel\'s flood books Gerlach found the same hand again and again: notes your father left wherever he worked. Two in the Wendelauen, one in the Chiming Tower, one on the second level of the archive, one in the Ember Shafts.',
    objectives: [
      { id: 'notes', type: 'interact', target: 'fatherNote', count: 5, text: 'Find your father\'s notes (Wendelauen ×2, Chiming Tower, archive level 2, Ember Shafts level 1)' },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring the notes to Gerlach', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 6000, gold: 900 },
    turnIn: 'hesk',
    completeText: 'He wrote "A." eleven times in five notes. I counted. Forgive an old man his curiosity.',
  },
  {
    id: 'kaelenRegister', kind: 'side', title: 'The Register of Silence', giver: 'kaelen', requires: ['kindleTheFlame', 'orderOfSilence'],
    summary: 'Kaelen knows where the Order kept its register of children with ember in their aura.',
    description: 'Before he left the Order, Kaelen served at the still shrine outside Stillford Priory. Its register lists every child the Order "kept". He wants you to read it, and then to show it to Maren.',
    objectives: [
      { id: 'shrine', type: 'interact', target: 'stillShrine', count: 1, area: 'stillfurt', text: 'Open the still shrine outside Stillford Priory', marker: { area: 'stillfurt', target: 'stillShrine' } },
      { id: 'register', type: 'interact', target: 'orderRegister', count: 1, area: 'stillfurt', text: 'Read the Order\'s register', marker: { area: 'stillfurt', target: 'orderRegister' } },
      { id: 'maren', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Show the register to Maren', marker: { area: 'town', target: 'oda' } },
      { id: 'kaelen', type: 'talk', target: 'kaelen', count: 1, area: 'town', text: 'Return to Kaelen', marker: { area: 'town', target: 'kaelen' } },
    ],
    rewards: { xp: 7000, gold: 800, item: { rarity: 'rare', slot: 'amulet' } },
    turnIn: 'kaelen',
    completeText: 'I wrote "not to be found" and closed the file. It was the only true thing I ever did for the Order.',
  },
  {
    id: 'deepTraders', kind: 'side', title: 'Traders from the Deep', giver: 'mirela', requires: ['intoHollow'],
    summary: 'Tamsin has heard of a crate with an Uldrun seal in the Ember Shafts. Recent, not four hundred years old.',
    description: 'A charcoal burner swears he saw a copper-bound crate on the first level of the Ember Shafts, marked with the crossed hammers of Uldrun. Tamsin wants to know what is inside, and who left it there.',
    objectives: [
      { id: 'cache', type: 'interact', target: 'traderCache', count: 1, area: 'hollow', level: 1, text: 'Find the crate with the Uldrun seal (Ember Shafts, level 1)', marker: { area: 'hollow', target: 'traderCache', level: 1 } },
      { id: 'report', type: 'talk', target: 'mirela', count: 1, area: 'town', text: 'Tell Tamsin what you found', marker: { area: 'town', target: 'mirela' } },
    ],
    rewards: { xp: 5000, gold: 1500 },
    turnIn: 'mirela',
    completeText: 'Three crystal settings, for "U.", delivered this spring. Someone down there is still doing business with your family.',
  },
  {
    id: 'morvelPages', kind: 'side', title: 'Morvel\'s Last Pages', giver: 'hesk', requires: ['whatSleeps'],
    summary: 'The last pages of Archivist Morvel\'s flood book are missing. Gerlach believes they drifted down to the second level.',
    description: 'Morvel kept a record of every flood, until his record simply stops. Gerlach wants to know what happened to the archivist before his echo fused with the archive machine.',
    objectives: [
      { id: 'pages', type: 'interact', target: 'morvelPage', count: 3, area: 'catacombs', level: 2, text: 'Recover Morvel\'s pages (archive, level 2)', marker: { area: 'catacombs', target: 'morvelPage', level: 2 } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Bring the pages to Gerlach', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 5000, gold: 700 },
    turnIn: 'hesk',
    completeText: 'He asked his own student to drown his life\'s work so that it would survive. I could not have done it.',
  },
  {
    id: 'pimSparks', kind: 'side', title: 'Pim\'s Three Questions', giver: 'lys', requires: ['vaelithUnbound'],
    summary: 'Pim has three questions for Vaelith and will only ask them if you catch three ember sparks first.',
    description: 'Since Vaelith came to Hallstein, ember sparks drift through the village: at the well, at the forge, at the rift obelisk. Pim says you can only ask a question if you hold a spark in your hand.',
    objectives: [
      { id: 'sparks', type: 'interact', target: 'pimSpark', count: 3, area: 'town', text: 'Catch three ember sparks in Hallstein', marker: { area: 'town', target: 'pimSpark' } },
      { id: 'ask', type: 'talk', target: 'vaelith', count: 1, area: 'town', text: 'Ask Vaelith Pim\'s questions', marker: { area: 'town', target: 'vaelith' } },
      { id: 'report', type: 'talk', target: 'lys', count: 1, area: 'town', text: 'Tell Pim the answers', marker: { area: 'town', target: 'lys' } },
    ],
    rewards: { xp: 3000, gold: 400 },
    turnIn: 'lys',
    completeText: 'He is afraid too? Then I don\'t have to be afraid alone.',
  },
  {
    id: 'heddasTest', kind: 'side', title: 'Hedda\'s Proof', giver: 'aldric', requires: ['intoHollow'],
    summary: 'Hedda does not trust runes, only steel. She wants her seal-stone blade tested against Ember Witherlings.',
    description: '"Reading runes doesn\'t make you a leader." Hedda has hammered seal-stone dust into a blade. If it is worth anything, it will hold against the creatures of the Ember Shafts.',
    objectives: [
      { id: 'kill', type: 'killType', target: 'ghoulCharred', count: 20, area: 'hollow', text: 'Defeat 20 Ember Witherlings in the Ember Shafts' },
      { id: 'report', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Report back to Hedda', marker: { area: 'town', target: 'aldric' } },
    ],
    rewards: { xp: 5000, gold: 600, item: { rarity: 'rare', slot: 'weapon' } },
    turnIn: 'aldric',
    completeText: 'Still sharp. Fine. Maybe you\'re worth more than your runes after all.',
  },
  {
    id: 'lostInGrey', kind: 'side', order: 7, title: 'Lost in the Meadows', giver: 'tobin',
    requires: ['ashAtTheGate'],
    summary: 'Find Jorin\'s daughter Ilka at the old Markhof farm.',
    description: 'Ilka slipped out at dusk to fetch her mother\'s shawl from the Markhof farm west of the north road. Then the witherlings came. Her father Jorin cannot fight. He can only ask for help.',
    objectives: [
      { id: 'farm', type: 'reach', target: 'marrowFarm', count: 1, area: 'greyfields', text: 'Search the Markhof farmhouse', marker: { area: 'greyfields', target: 'marrowFarm' } },
      { id: 'wren', type: 'interact', target: 'wren', count: 1, area: 'greyfields', text: 'Find Ilka', marker: { area: 'greyfields', target: 'marrowFarm' } },
      { id: 'report', type: 'talk', target: 'tobin', count: 1, area: 'town', text: 'Return to Jorin in Hallstein', marker: { area: 'town', target: 'tobin' } },
    ],
    rewards: { xp: 1500, unlocksNpc: 'wren', gold: 400, item: { rarity: 'rare', slot: 'boots' } },
    turnIn: 'tobin',
    completeText: 'Ilka is home safe, red ribbon and all.',
  },
  {
    id: 'weepingShrine', kind: 'side', order: 8, title: 'The Weeping Stone', giver: 'hesk',
    requires: ['whatSleeps'],
    summary: 'Calm the disturbed resonance site at the Ancestors\' Grove.',
    description: 'Old Gerlach swears the stone at the Ancestors\' Grove is weeping ember again, and witherlings come from everywhere to drink from it. Touch the stone, hold your ground and bring it to rest.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Find the weeping resonance site at the Ancestors\' Grove', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'touch', type: 'interact', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Touch the weeping stone', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'waves', type: 'survive', target: 'shrineWaves', count: 3, area: 'greyfields', text: 'Survive three waves of witherlings', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Tell Gerlach the site is at rest', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 2500, gold: 500, item: { rarity: 'rare', slot: 'amulet' } },
    turnIn: 'hesk',
    completeText: 'The stone is dry. For the first time in years the grove is quiet.',
  },
  {
    id: 'nameInAsh', kind: 'side', order: 9, title: 'A Name in the Earth', giver: 'aldric',
    requires: ['weepingShrine'],
    summary: 'Hunt the rare elite witherling Brakk Earth-Eater at the Ancestors\' Grove.',
    description: 'Brakk was the gravedigger at the Ancestors\' Grove until the ember withered him. Hedda Brunnhart\'s brother was the last to see him and never came back. Now Brakk eats his way through the soil of the grove. Hedda wants it to stop.',
    objectives: [
      { id: 'hunt', type: 'kill', target: 'morrowGrimtallow', count: 1, area: 'greyfields', text: 'Track down Brakk Earth-Eater at the Ancestors\' Grove', marker: { area: 'greyfields', target: 'morrowGrimtallow' } },
      { id: 'report', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Return to Hedda Brunnhart', marker: { area: 'town', target: 'aldric' } },
    ],
    rewards: { xp: 5000, gold: 900, item: { rarity: 'rare', slot: 'weapon' } },
    turnIn: 'aldric',
    completeText: 'Brakk has fallen. Hedda says not a word of thanks. She forges you something good instead.',
  },
  {
    id: 'trappedInTheCrypt', kind: 'side', order: 10, title: 'Der verschollene Steinmetz', giver: 'bram',
    requires: ['beneathChapel'],
    summary: 'Rette Meister Voran aus den alten Grüften der Wendelauen.',
    description: 'Hauptmann Hagen berichtet, dass Meister Voran auf der Suche nach alten Fundamentsteinen in die Nähe der alten Gruft ging und von Welklingen eingeschlossen wurde. Finde ihn und bringe ihn sicher nach Hallstein zurück.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'cryptRuins', count: 1, area: 'greyfields', text: 'Erreiche die alte Gruft in den Wendelauen', marker: { area: 'greyfields', target: 'cryptRuins' } },
      { id: 'rescue', type: 'interact', target: 'voran', count: 1, area: 'greyfields', text: 'Befreie Meister Voran', marker: { area: 'greyfields', target: 'voran' } },
      { id: 'report', type: 'talk', target: 'bram', count: 1, area: 'town', text: 'Melde die Rettung bei Hauptmann Hagen', marker: { area: 'town', target: 'bram' } },
    ],
    rewards: { xp: 3200, gold: 400, stone: 80, unlocksNpc: 'voran' },
    turnIn: 'bram',
    completeText: 'Meister Voran ist wohlbehalten in Hallstein angekommen und steht nun für die Steinmetzgilde bereit.',
  },
  {
    id: 'theForgottenGreenhouse', kind: 'side', order: 11, title: 'Das vergessene Gewächshaus', giver: 'senna',
    requires: ['whatSleeps'],
    summary: 'Rette Alchemistin Lyra im überwucherten Konservatorium der Wendelauen.',
    description: 'Senna sorgt sich um Lyra, eine fähige Erz-Alchemistin, die sich in den Ruinen des alten Klostergartens verschanzt hat, um seltene Sporenproben vor der Glutbrut zu bewahren.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'greenhouse', count: 1, area: 'greyfields', text: 'Finde das verfallene Gewächshaus', marker: { area: 'greyfields', target: 'greenhouse' } },
      { id: 'rescue', type: 'interact', target: 'lyra', count: 1, area: 'greyfields', text: 'Rette Alchemistin Lyra', marker: { area: 'greyfields', target: 'lyra' } },
      { id: 'report', type: 'talk', target: 'senna', count: 1, area: 'town', text: 'Sprich mit Senna im Druiden-Hain', marker: { area: 'town', target: 'senna' } },
    ],
    rewards: { xp: 3500, gold: 450, essence: 25, unlocksNpc: 'lyra' },
    turnIn: 'senna',
    completeText: 'Lyra hat ihre Sporen gerettet und arbeitet ab sofort im Druiden-Gewächshaus an neuen Züchtungen.',
  },
  {
    id: 'theIronHound', kind: 'side', order: 12, title: 'Die Jagd nach der Eisenbestie', giver: 'garrick',
    requires: ['bounty_wolves_hunger'],
    summary: 'Finde Bestienmeister Theron in den östlichen Einöden der Wendelauen.',
    description: 'Garrick sucht Theron, einen erfahrenen Züchter und Fährtenleser, der einem gepanzerten Glut-Wolf nachgestellt ist. Stehe ihm bei und lade ihn in die königlichen Stallungen ein.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Folge den Spuren nahe dem Friedhof', marker: { area: 'greyfields', target: 'theron' } },
      { id: 'rescue', type: 'interact', target: 'theron', count: 1, area: 'greyfields', text: 'Sprich mit Bestienmeister Theron', marker: { area: 'greyfields', target: 'theron' } },
      { id: 'report', type: 'talk', target: 'garrick', count: 1, area: 'town', text: 'Berichte Garrick an den Stallungen', marker: { area: 'town', target: 'garrick' } },
    ],
    rewards: { xp: 3800, gold: 500, essence: 20, unlocksNpc: 'theron' },
    turnIn: 'garrick',
    completeText: 'Theron hat seine Tiere nach Hallstein gebracht und trainiert nun die königlichen Reittiere.',
  },
  {
    id: 'kindleTheFlame', kind: 'side', order: 13, title: 'Die ewige Glut', giver: 'hesk',
    requires: ['ashKing'],
    summary: 'Entfache die ewige Flamme der Runen-Schmiede mit Kaelen.',
    description: 'Dorfältester Gerlach erzählt von Akolyth Kaelen, der ein uraltes Ritual vorbereitet hat, um die Esse der Runenschmiede mit unvergänglicher Glut zu weihen.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Finde den alten Altar in den Wendelauen', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'collect', type: 'collect', target: 'pureCinder', count: 1, area: 'greyfields', text: 'Berge den Reinen Glutstein', marker: { area: 'greyfields', target: 'pureCinder' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Überbringe den Glutstein an Gerlach', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 4200, gold: 600, iron: 40, unlocksNpc: 'kaelen' },
    turnIn: 'hesk',
    completeText: 'Die Flamme ist geweiht. Kaelen der Glutwächter ist nach Hallstein gekommen, um die Runenschmiede zu hüten.',
  },
  {
    id: 'theAshHarvest', kind: 'side', order: 14, title: 'Die Rettung der Herbsternte', giver: 'gerwin',
    requires: ['lostLivestock'],
    summary: 'Berge das uralte Saatgut aus den Ruinen der verlassenen Holloway-Farm.',
    description: 'Bauer Gerwin benötigt keimfähiges Ur-Saatgut, um die Getreidefelder der Ember-Farm zu bestellen. Auf der Holloway-Farm im Osten lagern die letzten Säcke, bewacht von Glutplünderern.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'ancientSeeds', count: 1, area: 'greyfields', text: 'Erreiche die Holloway-Farm im Osten', marker: { area: 'greyfields', target: 'ancientSeeds' } },
      { id: 'collect', type: 'collect', target: 'ancientSeeds', count: 1, area: 'greyfields', text: 'Berge das Uralte Ur-Saatgut', marker: { area: 'greyfields', target: 'ancientSeeds' } },
      { id: 'report', type: 'talk', target: 'gerwin', count: 1, area: 'town', text: 'Bringe das Saatgut zu Bauer Gerwin', marker: { area: 'town', target: 'gerwin' } },
    ],
    rewards: { xp: 3600, gold: 450, food: 35, unlocksNpc: 'gerwin' },
    turnIn: 'gerwin',
    completeText: 'Das Ur-Saatgut ist gerettet! Bauer Gerwin bestellt nun die Felder der Ember-Farm.',
  },
  {
    id: 'lostLivestock', kind: 'side', order: 15, title: 'Das verlorene Vieh', giver: 'martha',
    requires: ['beneathChapel'],
    summary: 'Spüre 3 verirrte Nutztiere in den Wendelauen auf und bringe sie heim.',
    description: 'Bäuerin Martha vermisst ihre wertvollen Schafe und Kühe, die bei einem Monsterüberfall in die Weiten der Wendelauen geflohen sind. Finde die Tiere und sichere sie.',
    objectives: [
      { id: 'findCattle', type: 'interact', target: 'lostCow', count: 3, area: 'greyfields', text: 'Finde und beruhige 3 verirrte Weidetiere', marker: { area: 'greyfields', target: 'lostCow' } },
      { id: 'report', type: 'talk', target: 'martha', count: 1, area: 'town', text: 'Berichte Bäuerin Martha auf der Ember-Farm', marker: { area: 'town', target: 'martha' } },
    ],
    rewards: { xp: 3900, gold: 500, food: 40, essence: 20, unlocksNpc: 'martha' },
    turnIn: 'martha',
    completeText: 'Alle entlaufenen Tiere sind wohlbehalten zurück! Martha kümmert sich nun um die Tierzucht.',
  },
  {
    id: 'purifyTwelveGroves', kind: 'side', order: 16, title: 'Die Läuterung der Zwölf Haine', giver: 'senna',
    requires: ['theForgottenGreenhouse'],
    summary: 'Befreie alle 12 uralten Schrein-Heiligtümer und begrüne das gesamte Land.',
    description: 'Hain-Hüterin Senna spürt die tiefen Wunden der Erde. Zwölf alte Schrein-Heiligtümer sind von der Glut korrumpiert. Bestehe die Läuterungsprüfungen der Wächter, um das gesamte Tal wieder aufblühen zu lassen.',
    objectives: [
      { id: 'purifyAll', type: 'interact', target: 'purifiedGroveCount', count: 12, area: 'greyfields', text: 'Läutere alle 12 Schrein-Heiligtümer der Wendelauen', marker: { area: 'greyfields', target: 'gateHorde' } },
      { id: 'report', type: 'talk', target: 'senna', count: 1, area: 'town', text: 'Kehre im Triumph zu Senna nach Hallstein zurück', marker: { area: 'town', target: 'senna' } },
    ],
    rewards: { xp: 8500, gold: 1200, essence: 80, item: { rarity: 'legendary' } },
    turnIn: 'senna',
    completeText: 'Alle 12 Heiligtümer erstrahlen in reinem Licht! Der ewige Frühling ist nach Emberwild zurückgekehrt.',
  },
  {
    id: 'bounty_wolves_hunger', kind: 'side', order: 17, title: 'Die Jagd auf das Hunger-Rudel', giver: 'torin',
    requires: ['silentBell'],
    summary: 'Spüre das hungrige Glutwolf-Rudel im Nordwesten der Wendelauen auf und erlege den Alpha-Wolf.',
    description: 'Hauptmann Torin berichtet von einem aggressiven Glutwolf-Rudel, das sich am Saum der Westweiden zusammenrottet. Reite aus, bezwinge den Alpha-Wolf und bringe Torin seinen Schädel als Beweis!',
    objectives: [
      { id: 'reach', type: 'reach', target: 'alphaWolfDen', count: 1, area: 'greyfields', text: 'Finde das Lager des Wolfsrudels im Nordwesten', marker: { area: 'greyfields', target: 'alphaWolfDen' } },
      { id: 'killAlpha', type: 'kill', target: 'alphaAshWolf', count: 1, area: 'greyfields', text: 'Bezwinge den Alpha-Glutwolf', marker: { area: 'greyfields', target: 'alphaWolfDen' } },
      { id: 'skull', type: 'collect', target: 'alphaWolfSkull', count: 1, area: 'greyfields', text: 'Nimm den Schädel des Alpha-Wolfs an dich', marker: { area: 'greyfields', target: 'alphaWolfDen' } },
      { id: 'report', type: 'talk', target: 'torin', count: 1, area: 'town', text: 'Überbringe den Schädel an Hauptmann Torin', marker: { area: 'town', target: 'torin' } },
    ],
    rewards: { xp: 4500, gold: 650, settlementMorale: 8, item: { rarity: 'rare', slot: 'helm' } },
    turnIn: 'torin',
    completeText: 'Der Alpha-Wolf ist gefallen! Die Weiden von Hallstein sind gerettet und die Garnison schöpft neuen Mut.',
  },
];

// Questakten (src/quests/packs/akten, Regeln: documents/questsystem/QUEST_HANDBUCH.md): laufen über G.packs
QUESTS.push(...PACK_QUESTS);

/** The rare elite hunted in "A Name in Ash" (monster system spawns it on catacombs L1). */
export const NAMED_ELITES = {
  morrowGrimtallow: {
    id: 'morrowGrimtallow', name: 'Brakk Erdfresser', epithet: 'der Gierige', type: 'ghoulDrowned',
    rank: 'rare', affixes: ['moltenTrail', 'vampiric', 'multiplying'], area: 'greyfields', level: 1,
    location: 'morrowGrimtallow', minions: 8,
  },
};

/** Quest items (collect objectives). */
export const QUEST_ITEMS = {
  aleitShard: { id: 'aleitShard', name: 'Aleits Splitter', text: 'Ein Kristallsplitter, in Holz aus Aleits Garten gefasst. Er wird warm, wenn du ihn hältst.', droppedBy: 'aleit' },
  abbotKey: { id: 'abbotKey', name: 'Morvels Schlüssel', text: 'Kalt, aus Kristall und schwerer, als er sein dürfte. Er öffnet die Tiefentreppe.', droppedBy: 'siltAbbot' },
  pureCinder: { id: 'pureCinder', name: 'Reiner Glutstein', text: 'Ein warm pulsierender Glutkern aus dem alten Ritualaltar.', droppedBy: 'graveKeeper' },
  ancientSeeds: { id: 'ancientSeeds', name: 'Uraltes Saatgut', text: 'Kornreiches Saatgut aus dem Getreidespeicher der Holloway-Farm.', droppedBy: 'ashScavenger' },
  alphaWolfSkull: { id: 'alphaWolfSkull', name: 'Schädel des Alpha-Wolfs', text: 'Der schwere, von Glut gezeichnete Schädel des gefallenen Rudelführers.', droppedBy: 'alphaAshWolf' },
};

export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const MAIN_QUESTS = QUESTS.filter((q) => q.kind === 'main');
export const SIDE_QUESTS = QUESTS.filter((q) => q.kind === 'side');
export const OBJECTIVE_TYPES = ['kill', 'killType', 'reach', 'talk', 'killBoss', 'collect', 'survive', 'interact', 'horde'];

/** Is a quest available given done quest ids? */
export function questAvailable(id, doneIds) {
  const q = QUEST_BY_ID[id];
  const done = doneIds instanceof Set ? doneIds : new Set(doneIds || []);
  return !!q && q.requires.every((r) => done.has(r));
}

/**
 * Does an event advance an objective? (helper for the quest system)
 * evt: {type, target, family?, area, level?}
 */
export function objectiveMatches(obj, evt) {
  if (obj.type !== evt.type) return false;
  if (obj.area && evt.area && obj.area !== evt.area) return false;
  if (obj.level && evt.level && obj.level !== evt.level) return false;
  if (obj.type === 'killType') return evt.target === obj.target || evt.family === obj.target;
  return evt.target === obj.target;
}
