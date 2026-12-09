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

export const QUESTS = [
  {
    id: 'ashAtTheGate', kind: 'main', order: 1, title: 'Ash at the Gate', giver: 'bram',
    requires: [], autoStart: true,
    summary: 'Break the ghoul horde outside Emberwatch.',
    description: 'Ash-ghouls are pouring over the hill toward the last lit village in Ashfall. Captain Holt has shut the gate behind you. There is only one way in now: through them.',
    objectives: [
      { id: 'horde', type: 'horde', target: 'firstHorde', count: 36, area: 'greyfields', text: 'Break the ghoul horde at the gate', marker: { area: 'greyfields', target: 'gateHorde' } },
    ],
    rewards: { xp: 200, gold: 100, item: { rarity: 'magic', slot: 'weapon' } },
    turnIn: null,
    completeText: 'The gate holds. For tonight, Emberwatch owes you its walls.',
  },
  {
    id: 'silentBell', kind: 'main', order: 2, title: 'The Silent Bell', giver: 'oda',
    requires: ['ashAtTheGate'],
    summary: 'Climb the chapel tower and slay the Bell Warden.',
    description: 'Every night the chapel bell tolls, and every toll wakes more of the dead. Sister Oda says a dead man rings it: the Bell Warden, last ringer of the Ember Order. Follow the north road across the Grey Fields to the chapel and silence him.',
    objectives: [
      { id: 'chapel', type: 'reach', target: 'chapel', count: 1, area: 'greyfields', text: 'Reach the chapel at the north end of the Grey Fields', marker: { area: 'greyfields', target: 'chapel' } },
      { id: 'tower', type: 'reach', target: 'belltower', count: 1, area: 'belltower', text: 'Climb the bell tower', marker: { area: 'greyfields', target: 'belltowerDoor' } },
      { id: 'warden', type: 'killBoss', target: 'bellWarden', count: 1, area: 'belltower', text: 'Slay the Bell Warden', marker: { area: 'belltower', target: 'bellWarden' } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Tell Sister Oda the bell is silent', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 3000, gold: 600, item: { rarity: 'rare', slot: 'helm' } },
    turnIn: 'oda',
    completeText: 'The bell is silent. Below the chapel, a stair that was sealed for a century stands open.',
  },
  {
    id: 'beneathChapel', kind: 'main', order: 3, title: 'Beneath the Chapel', giver: 'oda',
    requires: ['silentBell'],
    summary: "Descend into the Drowned Catacombs and take the Silt Abbot's key.",
    description: 'With the bell silenced, the stair beneath the chapel lies open. The catacombs flooded the night the Ash King woke, and their keeper, the Silt Abbot, never left. He carries the key to the deep stair. Take it from him.',
    objectives: [
      { id: 'enter', type: 'reach', target: 'catacombs', count: 1, area: 'catacombs', level: 1, text: 'Descend into the Drowned Catacombs', marker: { area: 'greyfields', target: 'catacombStairs' } },
      { id: 'abbot', type: 'killBoss', target: 'siltAbbot', count: 1, area: 'catacombs', level: 2, text: 'Slay the Silt Abbot', marker: { area: 'catacombs', target: 'siltAbbot', level: 2 } },
      { id: 'key', type: 'collect', target: 'abbotKey', count: 1, area: 'catacombs', level: 2, text: "Take the Abbot's key", marker: { area: 'catacombs', target: 'siltAbbot', level: 2 } },
    ],
    rewards: { xp: 6000, gold: 1000, item: { rarity: 'rare', slot: 'weapon' } },
    turnIn: null,
    completeText: 'The key is cold and wet and heavier than iron should be. Somewhere below, water stirs.',
  },
  {
    id: 'whatSleeps', kind: 'main', order: 4, title: 'What Sleeps in the Cistern', giver: 'oda',
    requires: ['beneathChapel'], autoStart: true,
    summary: 'Unlock the deep stair and slay the Mother of the Drowned.',
    description: "The Abbot's key opens the deep stair to the old cistern. Something vast sleeps there, and it is waking. The drowned call it Mother. End her before she drags the whole of Ashfall under.",
    objectives: [
      { id: 'stair', type: 'reach', target: 'deepStair', count: 1, area: 'catacombs', level: 2, text: "Open the deep stair with the Abbot's key", marker: { area: 'catacombs', target: 'deepStair', level: 2 }, alt: [{ type: 'reach', target: 'catacombs', level: 3 }] },
      { id: 'cistern', type: 'reach', target: 'cistern', count: 1, area: 'catacombs', level: 3, text: 'Find the cistern', marker: { area: 'catacombs', target: 'cistern', level: 3 }, alt: [{ type: 'reach', target: 'catacombs', level: 3 }] },
      { id: 'mother', type: 'killBoss', target: 'motherDrowned', count: 1, area: 'catacombs', level: 3, text: 'Slay the Mother of the Drowned', marker: { area: 'catacombs', target: 'cistern', level: 3 } },
      { id: 'report', type: 'talk', target: 'oda', count: 1, area: 'town', text: 'Return to Sister Oda', marker: { area: 'town', target: 'oda' } },
    ],
    rewards: { xp: 12000, gold: 1600, item: { rarity: 'legendary' } },
    turnIn: 'oda',
    completeText: 'The cistern drains into a crack that glows red from below. The way to the Hollow is open.',
  },
  {
    id: 'intoHollow', kind: 'main', order: 5, title: 'Into the Hollow', giver: 'oda',
    requires: ['whatSleeps'],
    summary: 'Cross the Burning Hollow and kill Slagjaw to open the Ash Throne gate.',
    description: 'Beneath the cistern the stone runs molten. The Burning Hollow is the Ash King’s prison turned palace, and its gate is kept by Slagjaw, the Furnace Brute. Cross the lava caverns, kill him, and force the gate.',
    objectives: [
      { id: 'enter', type: 'reach', target: 'hollow', count: 1, area: 'hollow', level: 1, text: 'Enter the Burning Hollow', marker: { area: 'catacombs', target: 'cistern', level: 3 } },
      { id: 'slagjaw', type: 'killBoss', target: 'slagjaw', count: 1, area: 'hollow', level: 2, text: 'Kill Slagjaw, the Furnace Brute', marker: { area: 'hollow', target: 'slagjaw', level: 2 } },
      { id: 'gate', type: 'reach', target: 'throneGate', count: 1, area: 'hollow', level: 2, text: 'Force the gate of the Ash Throne', marker: { area: 'hollow', target: 'throneGate', level: 2 }, alt: [{ type: 'reach', target: 'ashthrone', area: 'ashthrone' }] },
    ],
    rewards: { xp: 20000, gold: 2400, item: { rarity: 'rare', slot: 'chest' } },
    turnIn: null,
    completeText: 'The gate groans open on a sea of fire, and on a throne at its heart.',
  },
  {
    id: 'ashKing', kind: 'main', order: 6, title: 'The Ash King', giver: 'oda',
    requires: ['intoHollow'], autoStart: true,
    summary: 'Slay Varkhul, the Ash King.',
    description: 'Varkhul waits on his throne of cinders, crowned in burning horn. Three hundred years of chains have not made him patient. End him, and end the ashfall.',
    objectives: [
      { id: 'throne', type: 'reach', target: 'ashthrone', count: 1, area: 'ashthrone', text: 'Enter the Ash Throne', marker: { area: 'hollow', target: 'throneGate', level: 2 } },
      { id: 'varkhul', type: 'killBoss', target: 'varkhul', count: 1, area: 'ashthrone', text: 'Slay Varkhul, the Ash King', marker: { area: 'ashthrone', target: 'varkhul' } },
    ],
    rewards: { xp: 40000, gold: 5000, item: { rarity: 'legendary' } },
    turnIn: null,
    completeText: 'The Ash King is ash.',
    ending: true,
  },
  // ── side quests ─────────────────────────────────────────────────────────
  {
    id: 'lostInGrey', kind: 'side', order: 7, title: 'Lost in the Grey', giver: 'tobin',
    requires: ['ashAtTheGate'],
    summary: "Find Tobin's daughter Wren in the old Marrow farmhouse.",
    description: 'Wren slipped out at dusk to fetch her mother’s shawl from the Marrow farm, west of the north road. Then the ghouls came. Her father cannot fight. He can only ask.',
    objectives: [
      { id: 'farm', type: 'reach', target: 'marrowFarm', count: 1, area: 'greyfields', text: 'Search the Marrow farmhouse', marker: { area: 'greyfields', target: 'marrowFarm' } },
      { id: 'wren', type: 'interact', target: 'wren', count: 1, area: 'greyfields', text: 'Find Wren', marker: { area: 'greyfields', target: 'marrowFarm' } },
      { id: 'report', type: 'talk', target: 'tobin', count: 1, area: 'town', text: 'Return to Tobin in Emberwatch', marker: { area: 'town', target: 'tobin' } },
    ],
    rewards: { xp: 1500, gold: 400, item: { rarity: 'rare', slot: 'boots' } },
    turnIn: 'tobin',
    completeText: 'Wren is home, red ribbon and all.',
  },
  {
    id: 'weepingShrine', kind: 'side', order: 8, title: 'The Weeping Shrine', giver: 'hesk',
    requires: ['ashAtTheGate'],
    summary: 'Cleanse the cursed shrine in the graveyard.',
    description: 'Old Hesk swears the shrine in the Grey Fields graveyard is weeping blood again, and that the dead come to drink. Touch the stone, survive what answers, and let it be dry.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Find the weeping shrine in the graveyard', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'touch', type: 'interact', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Touch the weeping stone', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'waves', type: 'survive', target: 'shrineWaves', count: 3, area: 'greyfields', text: 'Survive the three waves of the thirsting dead', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Tell Old Hesk the shrine is dry', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 2500, gold: 500, item: { rarity: 'rare', slot: 'amulet' } },
    turnIn: 'hesk',
    completeText: 'The stone is dry. For the first time in years, nothing in the graveyard is thirsty.',
  },
  {
    id: 'nameInAsh', kind: 'side', order: 9, title: 'A Name in Ash', giver: 'aldric',
    requires: ['ashAtTheGate'],
    summary: 'Hunt the rare elite Morrow Grimtallow in the Grey Fields graveyard.',
    description: 'Morrow Grimtallow made candles for the catacombs, and took Aldric’s son down with him to gather tallow. Neither came back. Now Morrow walks the graveyard above the old crypts, crowned in burning wicks, with the dead at his heels. Aldric wants him gone.',
    objectives: [
      { id: 'hunt', type: 'kill', target: 'morrowGrimtallow', count: 1, area: 'greyfields', text: 'Hunt down Morrow Grimtallow in the graveyard', marker: { area: 'greyfields', target: 'morrowGrimtallow' } },
      { id: 'report', type: 'talk', target: 'aldric', count: 1, area: 'town', text: 'Return to Aldric Venn', marker: { area: 'town', target: 'aldric' } },
    ],
    rewards: { xp: 5000, gold: 900, item: { rarity: 'rare', slot: 'weapon' } },
    turnIn: 'aldric',
    completeText: 'The wick-crown is ash. Aldric does not say thank you. He forges something instead.',
  },
  {
    id: 'trappedInTheCrypt', kind: 'side', order: 10, title: 'Der verschollene Steinmetz', giver: 'bram',
    requires: ['ashAtTheGate'],
    summary: 'Rette Meister Voran aus den alten Grüften der Grauen Felder.',
    description: 'Kapitän Bram berichtet, dass Meister Voran auf der Suche nach alten Fundamentsteinen in die Nähe der alten Gruft ging und von Ghulen eingeschlossen wurde. Finde ihn und bringe ihn sicher nach Emberwatch zurück.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'cryptRuins', count: 1, area: 'greyfields', text: 'Erreiche die alte Gruft in den Grauen Feldern', marker: { area: 'greyfields', target: 'cryptRuins' } },
      { id: 'rescue', type: 'interact', target: 'voran', count: 1, area: 'greyfields', text: 'Befreie Meister Voran', marker: { area: 'greyfields', target: 'voran' } },
      { id: 'report', type: 'talk', target: 'bram', count: 1, area: 'town', text: 'Melde die Rettung bei Kapitän Bram', marker: { area: 'town', target: 'bram' } },
    ],
    rewards: { xp: 3200, gold: 400, stone: 80, unlocksNpc: 'voran' },
    turnIn: 'bram',
    completeText: 'Meister Voran ist wohlbehalten in Emberwatch angekommen und steht nun für die Steinmetzgilde bereit.',
  },
  {
    id: 'theForgottenGreenhouse', kind: 'side', order: 11, title: 'Das vergessene Gewächshaus', giver: 'senna',
    requires: ['ashAtTheGate'],
    summary: 'Rette Alchemistin Lyra im überwucherten Konservatorium der Grauen Felder.',
    description: 'Senna sorgt sich um Lyra, eine fähige Erz-Alchemistin, die sich in den Ruinen des alten Klostergartens verschanzt hat, um seltene Sporenproben vor der Aschebrut zu bewahren.',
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
    requires: ['ashAtTheGate'],
    summary: 'Finde Bestienmeister Theron in den östlichen Einöden der Grauen Felder.',
    description: 'Garrick sucht Theron, einen erfahrenen Züchter und Fährtenleser, der einem gepanzerten Asche-Wolf nachgestellt ist. Stehe ihm bei und lade ihn in die königlichen Stallungen ein.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Folge den Spuren nahe dem Friedhof', marker: { area: 'greyfields', target: 'theron' } },
      { id: 'rescue', type: 'interact', target: 'theron', count: 1, area: 'greyfields', text: 'Sprich mit Bestienmeister Theron', marker: { area: 'greyfields', target: 'theron' } },
      { id: 'report', type: 'talk', target: 'garrick', count: 1, area: 'town', text: 'Berichte Garrick an den Stallungen', marker: { area: 'town', target: 'garrick' } },
    ],
    rewards: { xp: 3800, gold: 500, essence: 20, unlocksNpc: 'theron' },
    turnIn: 'garrick',
    completeText: 'Theron hat seine Tiere nach Emberwatch gebracht und trainiert nun die königlichen Reittiere.',
  },
  {
    id: 'kindleTheFlame', kind: 'side', order: 13, title: 'Die ewige Glut', giver: 'hesk',
    requires: ['ashAtTheGate'],
    summary: 'Entfache die ewige Flamme der Runen-Schmiede mit Kaelen.',
    description: 'Dorfältester Hesk erzählt von Akolyth Kaelen, der ein uraltes Ritual vorbereitet hat, um die Esse der Runenschmiede mit unvergänglicher Glut zu weihen.',
    objectives: [
      { id: 'reach', type: 'reach', target: 'weepingShrine', count: 1, area: 'greyfields', text: 'Finde den alten Altar in den Grauen Feldern', marker: { area: 'greyfields', target: 'weepingShrine' } },
      { id: 'collect', type: 'collect', target: 'pureCinder', count: 1, area: 'greyfields', text: 'Berge den Reinen Asche-Glutstein', marker: { area: 'greyfields', target: 'pureCinder' } },
      { id: 'report', type: 'talk', target: 'hesk', count: 1, area: 'town', text: 'Überbringe den Glutstein an Hesk', marker: { area: 'town', target: 'hesk' } },
    ],
    rewards: { xp: 4200, gold: 600, iron: 40, unlocksNpc: 'kaelen' },
    turnIn: 'hesk',
    completeText: 'Die Flamme ist geweiht. Kaelen der Glutwächter ist nach Emberwatch gekommen, um die Runenschmiede zu hüten.',
  },
  {
    id: 'theAshHarvest', kind: 'side', order: 14, title: 'Die Rettung der Asche-Ernte', giver: 'gerwin',
    requires: ['ashAtTheGate'],
    summary: 'Berge das uralte Saatgut aus den Ruinen der verlassenen Holloway-Farm.',
    description: 'Bauer Gerwin benötigt keimfähiges Ur-Saatgut, um die Getreidefelder der Ember-Farm zu bestellen. Auf der Holloway-Farm im Osten lagern die letzten Säcke, bewacht von Ascheplünderern.',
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
    requires: ['ashAtTheGate'],
    summary: 'Spüre 3 verirrte Nutztiere in den Grauen Feldern auf und bringe sie heim.',
    description: 'Bäuerin Martha vermisst ihre wertvollen Schafe und Kühe, die bei einem Monsterüberfall in die Weiten der Grey Fields geflohen sind. Finde die Tiere und sichere sie.',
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
    requires: ['ashAtTheGate'],
    summary: 'Befreie alle 12 uralten Schrein-Heiligtümer und begrüne das gesamte Land.',
    description: 'Hain-Hüterin Senna spürt die tiefen Wunden der Erde. Zwölf alte Schrein-Heiligtümer sind von der Asche korrumpiert. Bestehe die Läuterungsprüfungen der Wächter, um das gesamte Tal wieder aufblühen zu lassen.',
    objectives: [
      { id: 'purifyAll', type: 'interact', target: 'purifiedGroveCount', count: 12, area: 'greyfields', text: 'Läutere alle 12 Schrein-Heiligtümer der Grauen Felder', marker: { area: 'greyfields', target: 'gateHorde' } },
      { id: 'report', type: 'talk', target: 'senna', count: 1, area: 'town', text: 'Kehre im Triumph zu Senna nach Emberwatch zurück', marker: { area: 'town', target: 'senna' } },
    ],
    rewards: { xp: 8500, gold: 1200, essence: 80, item: { rarity: 'legendary' } },
    turnIn: 'senna',
    completeText: 'Alle 12 Heiligtümer erstrahlen in reinem Licht! Der ewige Frühling ist nach Emberwild zurückgekehrt.',
  },
  {
    id: 'bounty_wolves_hunger', kind: 'side', order: 17, title: 'Die Jagd auf das Hunger-Rudel', giver: 'torin',
    requires: [],
    summary: 'Spüre das hungrige Aschewolf-Rudel im Nordwesten der Grauen Felder auf und erlege den Alpha-Wolf.',
    description: 'Hauptmann Torin berichtet von einem aggressiven Aschewolf-Rudel, das sich am Saum der Westweiden zusammenrottet. Reite aus, bezwinge den Alpha-Wolf und bringe Torin seinen Schädel als Beweis!',
    objectives: [
      { id: 'reach', type: 'reach', target: 'alphaWolfDen', count: 1, area: 'greyfields', text: 'Finde das Lager des Wolfsrudels im Nordwesten', marker: { area: 'greyfields', target: 'alphaWolfDen' } },
      { id: 'killAlpha', type: 'kill', target: 'alphaAshWolf', count: 1, area: 'greyfields', text: 'Bezwinge den Alpha-Aschewolf', marker: { area: 'greyfields', target: 'alphaWolfDen' } },
      { id: 'skull', type: 'collect', target: 'alphaWolfSkull', count: 1, area: 'greyfields', text: 'Nimm den Schädel des Alpha-Wolfs an dich', marker: { area: 'greyfields', target: 'alphaWolfDen' } },
      { id: 'report', type: 'talk', target: 'torin', count: 1, area: 'town', text: 'Überbringe den Schädel an Hauptmann Torin', marker: { area: 'town', target: 'torin' } },
    ],
    rewards: { xp: 4500, gold: 650, settlementMorale: 8, item: { rarity: 'rare', slot: 'helm' } },
    turnIn: 'torin',
    completeText: 'Der Alpha-Wolf ist gefallen! Die Weiden von Emberwatch sind gerettet und die Garnison schöpft neuen Mut.',
  },
];

/** The rare elite hunted in "A Name in Ash" (monster system spawns it on catacombs L1). */
export const NAMED_ELITES = {
  morrowGrimtallow: {
    id: 'morrowGrimtallow', name: 'Morrow Grimtallow', epithet: 'the Wick-Crowned', type: 'ghoulDrowned',
    rank: 'rare', affixes: ['moltenTrail', 'vampiric', 'multiplying'], area: 'greyfields', level: 1,
    location: 'morrowGrimtallow', minions: 8,
  },
};

/** Quest items (collect objectives). */
export const QUEST_ITEMS = {
  abbotKey: { id: 'abbotKey', name: "The Abbot's Key", text: 'Cold, wet, and heavier than iron should be. It opens the deep stair.', droppedBy: 'siltAbbot' },
  pureCinder: { id: 'pureCinder', name: 'Reiner Asche-Glutstein', text: 'Ein warm pulsierender Glutkern aus dem alten Ritualaltar.', droppedBy: 'graveKeeper' },
  ancientSeeds: { id: 'ancientSeeds', name: 'Uraltes Saatgut', text: 'Kornreiches Saatgut aus dem Getreidespeicher der Holloway-Farm.', droppedBy: 'ashScavenger' },
  alphaWolfSkull: { id: 'alphaWolfSkull', name: 'Schädel des Alpha-Wolfs', text: 'Der schwere, von Asche gezeichnete Schädel des gefallenen Rudelführers.', droppedBy: 'alphaAshWolf' },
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
