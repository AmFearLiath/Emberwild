// NPC dialogue (Brief #95, DESIGN §11). Subtitled, no voice. Each NPC has 3–5 lines per state;
// states are matched against quest states in order and the FIRST match wins:
//   {when: {questId: state | [states]}, lines: [...]}  — all listed quests must match
//   {when: 'default', lines}                            — fallback (always last)
// Quest states: 'locked' | 'available' | 'active' | 'done' (a missing quest counts as 'locked').
// `panel` = UI panel the NPC opens after talking (merchant / blacksmith / healer), if any.

export const NPCS = {
  aldric: { id: 'aldric', name: 'Aldric Venn', title: 'Blacksmith', panel: 'blacksmith', idle: 'hammering', voice: 'low' },
  mirela: { id: 'mirela', name: 'Mirela Sorn', title: 'Merchant & Gambler', panel: 'merchant', idle: 'shuffling cards', voice: 'sly' },
  oda: { id: 'oda', name: 'Sister Oda', title: 'Healer of the Ember Order', panel: 'healer', idle: 'tending candles', voice: 'soft' },
  bram: { id: 'bram', name: 'Captain Bram Holt', title: 'Gate Warden', panel: null, idle: 'pacing the gate', voice: 'gruff' },
  tobin: { id: 'tobin', name: 'Tobin', title: 'Farmer', panel: null, idle: 'wringing his cap', voice: 'worried' },
  hesk: { id: 'hesk', name: 'Old Hesk', title: 'Village Elder', panel: null, idle: 'leaning on a stick', voice: 'old' },
  lys: { id: 'lys', name: 'Lys', title: 'Village Child', panel: null, idle: 'playing with stones', voice: 'child' },
  wren: { id: 'wren', name: 'Wren', title: "Tobin's Daughter", panel: null, idle: 'hugging a shawl', voice: 'child' },
  kael: { id: 'kael', name: 'Kael', title: 'Holzfäller & Zimmermann', panel: null, idle: 'chopping wood', voice: 'gruff' },
  garrick: { id: 'garrick', name: 'Garrick', title: 'Stallmeister & Tierhüter', panel: null, idle: 'brushing horse', voice: 'gruff' },
  senna: { id: 'senna', name: 'Senna', title: 'Hain-Hüterin & Sammlerin', panel: null, idle: 'tending herbs', voice: 'soft' },
  torin: { id: 'torin', name: 'Torin', title: 'Schildwache der Bastion', panel: null, idle: 'leaning on shield', voice: 'gruff' },
  balin: { id: 'balin', name: 'Balin', title: 'Schankwirt & Braumeister', panel: null, idle: 'wiping mug', voice: 'hearty' },
  boran: { id: 'boran', name: 'Boran Felsbrecher', title: 'Steinbrecher & Bergmann', panel: null, idle: 'inspecting stones', voice: 'low' },
  darin: { id: 'darin', name: 'Darin Eisenarm', title: 'Schmiedegeselle', panel: null, idle: 'polishing blade', voice: 'low' },
  elise: { id: 'elise', name: 'Elise', title: 'Schankmaid & Brauerin', panel: null, idle: 'carrying tray', voice: 'soft' },
  voran: { id: 'voran', name: 'Meister Voran', title: 'Meister-Steinmetz & Architekt', panel: null, idle: 'unrolling blueprints', voice: 'low' },
  lyra: { id: 'lyra', name: 'Lyra Nachtschatten', title: 'Erz-Alchemistin & Botanikerin', panel: null, idle: 'mixing vials', voice: 'mystic' },
  theron: { id: 'theron', name: 'Theron Eisenfaust', title: 'Groß-Bestienmeister', panel: null, idle: 'whistling to birds', voice: 'gruff' },
  kaelen: { id: 'kaelen', name: 'Kaelen der Glutwächter', title: 'Flammen-Akolyth', panel: null, idle: 'praying to ember', voice: 'soft' },
  gerwin: { id: 'gerwin', name: 'Bauer Gerwin', title: 'Gutsverwalter & Kornbauer', panel: null, idle: 'examining wheat', voice: 'low' },
  martha: { id: 'martha', name: 'Bäuerin Martha', title: 'Viehhirtin & Tierpflegerin', panel: null, idle: 'carrying bucket', voice: 'soft' },
  veda: { id: 'veda', name: 'Veda Grünfinger', title: 'Meister-Pflanzerin & Pomologin', panel: null, idle: 'tending plants', voice: 'soft' },
};

export const DIALOGUE = {
  bram: [
    { when: { ashKing: 'done' }, lines: [
      "You did it. The sky's still grey, but it's only cloud now.",
      "Twenty years I've stood this gate. First time I've wanted to throw it open.",
      "Go on. Emberwatch keeps a fire for you as long as there's wood to burn.",
    ] },
    { when: { silentBell: 'done' }, lines: [
      "The bell's stopped. The ghouls came thinner last night. I counted.",
      "Whatever you're doing out there, keep doing it.",
      "Mind the catacombs. My grandfather swore the water down there used to be sweet.",
    ] },
    { when: { trappedInTheCrypt: 'done' }, lines: [
      "Meister Voran ist zurück! Er hat bereits die Steine am Wall inspiziert.",
      "Ein fähiger Steinmetz ist in diesen Zeiten mehr wert als zwanzig Schwerter.",
      "Voran steht dir nun für die Steinmetzgilde zur Seite!",
    ] },
    { when: { trappedInTheCrypt: 'active' }, lines: [
      "Meister Voran wird in der Nähe der alten Gruft im Westen der Grauen Felder vermutet.",
      "Finde ihn, bevor die Ghule seine Zuflucht erstürmen!",
    ] },
    { when: { trappedInTheCrypt: 'available' }, lines: [
      "Wanderer, Meister Voran, unser bester Baumeister, ist zu den alten Grüften aufgebrochen.",
      "Er wollte Quader für unsere Wehrmauern bergen, aber er ist überfällig. Bitte sieh nach ihm!",
    ] },
    { when: { ashAtTheGate: 'done' }, lines: [
      "That was a horde, and you went through it like a scythe through barley. I owe you my gate.",
      "Sister Oda keeps the healer's hut by the fire. She'll have use for a blade like yours.",
      "Going north? Keep to the old fences. The ghouls don't like the fences.",
    ] },
    { when: { ashAtTheGate: 'active' }, lines: [
      "They're at the gate! Steel up, or burn with the rest of us!",
      "Twenty, thirty, I stopped counting. Cut them down before they reach the palisade!",
      "Don't let them circle you. They're fast, but they're stupid.",
    ] },
    { when: 'default', lines: [
      'Keep your weapon out. The grey never sleeps.',
      "Gate's barred at dusk. Ash or no ash.",
      "If you hear the bell, don't count the tolls. Just run.",
    ] },
  ],

  oda: [
    { when: { ashKing: 'done' }, lines: [
      'The bells are silent and the King is ash. I did not think I would live to say either.',
      'The Order would have rung every bell in Ashfall for you. I have only this candle. Take its light.',
      'Rest. Then, if you must, walk into the grey again. Something always stirs.',
    ] },
    { when: { ashKing: 'active' }, lines: [
      'Varkhul waits on his throne of cinders. Three hundred years have made him patient, and angry.',
      'When the floor breaks, keep moving. A king who loses his ground loses his temper.',
      'Go with fire, wanderer. Come back with it.',
    ] },
    { when: { intoHollow: 'active' }, lines: [
      "The Hollow burns beneath the cistern. Slagjaw keeps the gate of the Ash Throne.",
      'He tended the furnace of the old court once. Now the furnace tends him.',
      'Kill him and the gate will open. It will not want to.',
    ] },
    { when: { whatSleeps: ['available', 'active'] }, lines: [
      "The Abbot's key opens the deep stair. Below it lies the cistern, and the Mother of the Drowned.",
      'She pulls the living down to keep her children company. When the water moves toward her, move away.',
      'Do not let her embrace you. Nothing she embraces comes back up.',
    ] },
    { when: { beneathChapel: ['available', 'active'] }, lines: [
      'The catacombs run beneath the chapel. The Silt Abbot keeps them still, and keeps the key to the deep stair.',
      'He was a kind man. Remember that. Then forget it.',
      'Bring his key up into the light, and we will open the way down.',
    ] },
    { when: { silentBell: 'active' }, lines: [
      'The Bell Warden rings a bell that should not ring. Each toll wakes more of the dead.',
      'He waits at the top of the chapel tower, beyond the Grey Fields. Follow the north road.',
      'When the bell tolls, roll through the sound. Do not stand in it.',
    ] },
    { when: { ashAtTheGate: 'done' }, lines: [
      'You held the gate. Bram does not praise easily, but he praised you.',
      'I am Oda, last lay sister of the Ember Order. The bells were ours to keep, and we failed them.',
      'The tower bell still tolls with a dead hand on the rope. Silence it, and the dead will thin.',
    ] },
    { when: 'default', lines: [
      'Sit by the fire a moment. Ash weighs more than it looks.',
      'I can mend what the grey has torn. Come to me whenever you are hurt.',
      'The Order kept one flame alight for three hundred years. Now Emberwatch keeps it.',
    ] },
  ],

  aldric: [
    { when: { nameInAsh: 'done' }, lines: [
      "Morrow's dead. Truly dead. I thought I'd feel lighter.",
      "My boy went down with Morrow's tallow-gatherers and never came up. At least nothing walks in his place now.",
      "Anything you bring to this anvil, I'll forge like it's for him.",
    ] },
    { when: { nameInAsh: 'active' }, lines: [
      'Morrow Grimtallow made candles for the catacombs. Made them from what he found down there, too.',
      'The ash took him and gave him back wrong. He walks the first halls with a crown of burning wicks.',
      "Kill him. Bring nothing back. I only want to know he's gone.",
    ] },
    { when: { nameInAsh: 'available' }, lines: [
      'You climbed the tower and came back down. Then you can go lower.',
      'There is a name I need you to hunt. Morrow Grimtallow. He took my son into the catacombs.',
      "Do it, and I'll owe you more than iron.",
    ] },
    { when: { ashAtTheGate: 'active' }, lines: [
      'Not now! Get to the gate!',
      "My hammer's here if anything gets over the wall.",
      'Go!',
    ] },
    { when: 'default', lines: [
      "Salvage what you don't need. Scrap and dust buy more than gold in this town.",
      "I'll mend anything you haven't lost, and coax a stubborn enchantment into something better, for a price.",
      "Lost my son to the ash. Don't make me bury your gear as well.",
    ] },
  ],

  mirela: [
    { when: { ashKing: 'done' }, lines: [
      'Varkhul dead and you walk in here with a straight face. The cards said you would. I said they were drunk.',
      "For you, a discount. A small one. I'm superstitious, not sentimental.",
      'Gamble something. Luck like yours should be spent before it spoils.',
    ] },
    { when: { whatSleeps: 'done' }, lines: [
      'You came back from the cistern smelling of salt and fear. Mostly salt.',
      'The drowned kept odd things. Sell me whatever you dragged up.',
      "Never whistle near water. That isn't superstition. That's advice.",
    ] },
    { when: { silentBell: 'done' }, lines: [
      "The bell's quiet. I slept a whole night. Do you know what that's worth? I do. To the copper.",
      'Buy a potion. Buy three. The dead are stubborn.',
      'Try your luck? A sealed parcel, revealed on purchase. No refunds. No curses. Probably.',
    ] },
    { when: { ashAtTheGate: 'active' }, lines: [
      "Ghouls at the gate and you're shopping? I like you.",
      'Go kill something. Come back and sell me what it dropped.',
      'Spit over your left shoulder first. For luck.',
    ] },
    { when: 'default', lines: [
      "Potions, scrolls, and things whose last owners won't miss them.",
      "Sell me what you can't carry. I pay fair. Fairly fair.",
      'Fancy a gamble? A sealed parcel, an honest price and a dishonest smile.',
    ] },
  ],

  tobin: [
    { when: { lostInGrey: 'done' }, lines: [
      "Wren's home. She hasn't stopped talking about you. Neither have I.",
      "I don't have much. What I have is yours. Take it before I cry on it.",
      'If you pass that farmhouse again, burn it for me.',
    ] },
    { when: { lostInGrey: 'active' }, lines: [
      "She went to the old Marrow farm for her mother's shawl. The farmhouse west of the north road. Please.",
      "She's small, and she goes quiet when she's scared. Look in the corners.",
      "Once she sees you she'll run home. She knows the way. She just won't walk it alone.",
    ] },
    { when: { lostInGrey: 'available' }, lines: [
      "You're the one who held the gate? Then please. My daughter, Wren. She's out there.",
      'She slipped out at dusk. The ghouls came after.',
      "I can't fight. I can only ask.",
    ] },
    { when: 'default', lines: [
      'Wren? Wren!',
      'Has anyone seen my girl?',
      'She was right here. She was right here a moment ago.',
    ] },
  ],

  hesk: [
    { when: { kindleTheFlame: 'done' }, lines: [
      "Die Flamme ist geweiht! Kaelen hütet die ewige Glut in der Schmiede.",
      "Solange dieses Feuer brennt, hat die Dunkelheit keine Macht über Emberwatch.",
      "Möge der Glut-Orden wiederauferstehen!",
    ] },
    { when: { kindleTheFlame: 'active' }, lines: [
      "Der reine Asche-Glutstein liegt auf dem alten Ritualaltar beim Weeping Shrine.",
      "Bringe ihn mir, damit Kaelen das Weiheritual vollenden kann!",
    ] },
    { when: { kindleTheFlame: 'available' }, lines: [
      "Die Runenschmiede braucht die unvergängliche Glut. Akolyth Kaelen wartet darauf, gerufen zu werden.",
      "Berge den reinen Asche-Glutstein aus den Grauen Feldern!",
    ] },
    { when: { weepingShrine: 'done' }, lines: [
      "The shrine's dry. Dry! Haven't seen it dry since I had teeth.",
      'My mother prayed at that stone. Her mother too. Might be I pray there myself, now it has stopped crying.',
      "Here, take this. Found it in a boot. Not my boot. Don't ask.",
    ] },
    { when: { weepingShrine: 'active' }, lines: [
      "The weeping shrine, in the graveyard. Touch the stone and it'll weep blood, and the dead will come to drink.",
      "Hold your ground through three waves of them. Then it'll stop. Or you will.",
      'Bring it peace. Or bring back what is left of its peace. Either will do.',
    ] },
    { when: { weepingShrine: 'available' }, lines: [
      'You! Yes, you, with the sword and the face. The shrine in the graveyard is weeping again.',
      'Weeping blood, mind. Not water. Water I could live with.',
      'Someone has to cleanse it, and my knees have opinions.',
    ] },
    { when: 'default', lines: [
      'Did I ever tell you about the year the bells rang backwards? No? Neither did I.',
      'Ash in the soup again. Adds flavour. Adds ash.',
      'When I was young the fields were gold. Then grey. Next they will be something worse, mark me.',
    ] },
  ],

  lys: [
    { when: { ashKing: 'done' }, lines: [
      "Is it over? Is it really over? Mama says the sky might go blue!",
      "I drew you. You're the tall one with the fire. The ugly one is the Ash King.",
      "When I grow up I'm going to fight monsters too. Smaller ones.",
    ] },
    { when: { lostInGrey: 'done' }, lines: [
      "Wren's back! She says you're taller than the gate.",
      "We're playing Ash King and Hero. I'm the hero. Wren's the ash.",
      'Did you really see a ghoul up close? Did it smell?',
    ] },
    { when: { lostInGrey: 'active' }, lines: [
      "You're going to find Wren? She hides in cupboards when she's scared.",
      "She has a red ribbon. You'll see it. Everything else out there is grey.",
      'Bring her back. She owes me a button.',
    ] },
    { when: 'default', lines: [
      'Are you a hero? You look like a hero. A dirty one.',
      "Old Hesk says if you catch ash on your tongue you'll dream of the Hollow.",
      "Captain Bram let me hold his helmet once. It's heavy. Is yours heavy?",
    ] },
  ],

  wren: [
    { when: { lostInGrey: 'done' }, lines: [
      "Thank you for finding me. I'm never going near the Marrow farm again.",
      "Papa says I'm not allowed past the campfire until I'm forty.",
      'Lys says you smell like smoke. I said heroes are supposed to.',
    ] },
    { when: { lostInGrey: 'active' }, lines: [
      'You came for me? Papa sent you? I knew he would.',
      "I'm not scared. I'm just... I'll run home now. I know the way.",
      "Don't follow me! The ghouls will follow you!",
    ] },
    { when: 'default', lines: [
      'Hello.',
      "Papa says not to talk to strangers. You're not strange. Are you?",
      'Mama used to sing by the fire. I hum it sometimes, so the fire remembers.',
    ] },
  ],

  senna: [
    { when: { theForgottenGreenhouse: 'done' }, lines: [
      "Lyra ist wohlbehalten zurück! Sie hat bereits seltene Sporen im Druiden-Hain ausgesät.",
      "Mit ihrer Alchemie wird unser Heilgarten in voller Pracht erblühen!",
      "Danke, dass du sie vor den Klauen der Ghule gerettet hast.",
    ] },
    { when: { theForgottenGreenhouse: 'active' }, lines: [
      "Das Konservatorium liegt im Norden der Grauen Felder.",
      "Die Aschebrut schleicht um das alte Glas. Bitte beeile dich!",
    ] },
    { when: { theForgottenGreenhouse: 'available' }, lines: [
      "Wanderer! Lyra hat sich im alten Gewächshaus verschanzt, um heilige Keime zu bewahren.",
      "Sie ist dort draußen ganz allein. Finde sie und bringe sie heim!",
    ] },
    { when: 'default', lines: [
      "Die Erde atmet wieder auf, seit du die Haine reinigst.",
      "Jede Knospe, die blüht, schwächt den Aschefluch ein kleines Stückchen mehr.",
    ] },
  ],

  garrick: [
    { when: { theIronHound: 'done' }, lines: [
      "Theron ist eingetroffen! Er hat das Sattelzeug der Streitrösser geprüft und ist begeistert.",
      "Mit seiner Hilfe werden unsere Zuchterfolge im Bestiarium legendär!",
    ] },
    { when: { theIronHound: 'active' }, lines: [
      "Theron folgt den Fährten einer wilden Aschebestie nahe dem Weeping Shrine.",
      "Er ist ein meisterhafter Tierhüter, aber die Übermacht ist groß!",
    ] },
    { when: { theIronHound: 'available' }, lines: [
      "Groß-Bestienmeister Theron ist in die Grauen Felder gezogen.",
      "Er sucht nach seltenen Bestien-Genen für unsere Stallungen. Stehe ihm bei!",
    ] },
    { when: 'default', lines: [
      "Die Pferde wittern deine Siege – sie sind viel ruhiger geworden.",
      "Gut gestriegelt und gefüttert, tragen sie dich bis ans Ende der Welt.",
    ] },
  ],

  kael: [
    { when: 'default', lines: [
      "Gutes Eichen- und Kiefernholz für neue Dächer in Emberwatch!",
      "Das Sägewerk läuft auf Hochtouren, solange wir frische Stämme haben.",
      "Wenn du Bauholz brauchst, sprich mich jederzeit an!",
    ] },
  ],

  torin: [
    {
      when: { bounty_wolves_hunger: 'done' },
      lines: [
        "Der Schädel des Alpha-Wolfs schmückt nun die Bastionsmauer. Das Aschewolf-Rudel ist zerstreut!",
        "Dank dir sind die Westweiden und das Vieh von Emberwatch vorerst sicher, Wanderer.",
        "Die Garnison ehrt deinen Mut. Halte deine Klinge stets scharf!",
      ],
    },
    {
      when: { bounty_wolves_hunger: 'active' },
      lines: [
        "Hast du das Rudel im Nordwesten der Grauen Felder aufgespürt? Sei auf der Hut – der Alpha-Wolf ist riesig und von der Asche verseucht.",
        "Bringe mir seinen Schädel, sobald er gefallen ist. Erst dann können unsere Hirten wieder ruhig schlafen!",
      ],
    },
    {
      when: { bounty_wolves_hunger: 'available' },
      lines: [
        "Sei gegrüßt, Wanderer! Die Späher schlagen Alarm: Ein hungriges Aschewolf-Rudel rückt auf die Westweiden vor.",
        "Ihre Zähne reißen bereits unser Jungvieh. Wenn wir den Alpha-Wolf nicht zur Strecke bringen, durchbrechen sie die Vorposten!",
        "Reite in den Nordwesten der Grauen Felder, bezwinge das Biest und bringe mir seinen Schädel!",
      ],
    },
    {
      when: 'default',
      lines: [
        "Die Nordtor-Bastion steht felsenfest. Keine Aschebrut dringt unbemerkt vor.",
        "Für Emberwatch und den Glut-Orden!",
        "Halt die Augen offen da draußen in den Grauen Feldern.",
      ],
    },
  ],

  balin: [
    { when: 'default', lines: [
      "Tritt ein in den „Goldenen Funken“! Ein warmer Humpen vertreibt jede Kälte.",
      "Die Karawanen bringen Geschichten und Gold aus allen sicheren Winkeln.",
      "Auf dein Wohl, Held von Emberwatch!",
    ] },
  ],

  boran: [
    { when: 'default', lines: [
      "Granit, Marmor und Basalt! Mein Hammer zähmt jeden Stein.",
      "Mit soliden Fundamenten trotzen unsere Mauern selbst den wildesten Bestien.",
      "Die Steinmetzgilde liefert Quader für den ganzen Ausbau.",
    ] },
  ],

  darin: [
    { when: 'default', lines: [
      "Meister Aldric hat mir gezeigt, wie man Glutstahl richtig kühlt.",
      "Ich halte den Schmelzofen heiß, damit jede Klinge rasiermesserscharf wird.",
      "Immer das Eisen schlagen, solange es rot glüht!",
    ] },
  ],

  elise: [
    { when: 'default', lines: [
      "Willkommen an unserer Festtafel! Probier den heißen Kräutersud.",
      "Nach einem harten Tag im Ascheland tut ein gutes Essen der Seele gut.",
      "Das Lachen der Dorfbewohner kehrt langsam wieder zurück.",
    ] },
  ],

  voran: [
    { when: 'default', lines: [
      "Dank dir bin ich den Klauen der Ghule entkommen!",
      "Meine Pläne für monumentale Bauten sind fertig. Emberwatch wird unbezwingbar!",
      "Solider Stein ist das Rückgrat jeder Festung.",
    ] },
  ],

  lyra: [
    { when: 'default', lines: [
      "Die Sporenproben sind unversehrt! Die Keimkraft ist überwältigend.",
      "Im Druiden-Gewächshaus destilliere ich wertvolle Mutagene für deine Tierzucht.",
      "Gemeinsam lassen wir die Natur über die Asche triumphieren!",
    ] },
  ],

  theron: [
    { when: 'default', lines: [
      "Ha! Ein Blick in deine Augen verrät mir den wahren Kämpfer.",
      "Meine Zuchtmethoden machen aus einfachen Rössern furchtlose Streittiere.",
      "Öffne das Bestiarium und lass uns neue Kreuzungen wagen!",
    ] },
  ],

  kaelen: [
    { when: 'default', lines: [
      "Die Flamme des Ordens brennt wieder rein und unerschütterlich.",
      "Ich segne das Erz in der Runenschmiede mit dem Segen des Lichts.",
      "Möge die Glut deinen Pfad durch die Dunkelheit leiten.",
    ] },
  ],

  gerwin: [
    { when: { theAshHarvest: 'done' }, lines: [
      "Dank deines Mutes haben wir das uralte Saatgut aus den Ruinen der Holloway-Farm gerettet!",
      "Unsere Felder schlagen wieder Wurzeln. Bald duftet ganz Emberwatch nach frisch gebackenem Brot.",
      "Solange die Farm steht, wird niemand in dieser Zuflucht Hunger leiden müssen.",
    ] },
    { when: { theAshHarvest: 'active' }, lines: [
      "Die Ascheplünderer halten das Silo auf der Holloway-Farm im Osten besetzt.",
      "Hol das Ur-Saatgut zurück, Wanderer! Ohne neues Korn geht uns bald der Vorrat aus.",
    ] },
    { when: { theAshHarvest: 'available' }, lines: [
      "Sei gegrüßt, Wanderer! Unsere Vorräte schwinden, doch in den Ruinen der alten Holloway-Farm lagert noch keimfähiges Saatgut.",
      "Kannst du die Ascheplünderer vertreiben und das Saatgut bergen? Ich belohne dich reich!",
    ] },
    { when: 'default', lines: [
      "Gute, fruchtbare Erde und reines Quellwasser... daraus wächst das Überleben unserer Stadt.",
      "Die Farmtiere fühlen sich wohl, und das Getreide wiegt sich im Wind.",
      "Wer sät, der wird auch ernten – selbst im Schatten der Asche.",
    ] },
  ],

  martha: [
    { when: { lostLivestock: 'done' }, lines: [
      "Alle Kühe und Schafe stehen wieder sicher im Stall! Du hast ihnen das Leben gerettet.",
      "Hier, nimm diese frische Ziegenmilch und kräftigendes Kräuterbrot für deine Reisen.",
      "Die Tiere spüren, dass du ein Freund der Natur bist.",
    ] },
    { when: { lostLivestock: 'active' }, lines: [
      "Drei unserer Weidetiere irren durch die Ascheebenen der Grey Fields umher.",
      "Bitte finde sie und bringe sie unversehrt zu unserer Koppel zurück!",
    ] },
    { when: { lostLivestock: 'available' }, lines: [
      "Oh weh, Wanderer! Asche-Wölfe haben den Koppelzaun durchbrochen und unsere Tiere verjagt.",
      "Kannst du nach ihnen suchen, bevor ihnen etwas Schreckliches zustößt?",
    ] },
    { when: 'default', lines: [
      "Die Tiere spüren die Heilung des Landes zuerst. Ihre Augen leuchten wieder klar und ruhig.",
      "Mit guter Pflege und Liebe schenken sie uns Nahrung, Wolle und treue Gefährten.",
      "Willst du mehr über die Kreuzung und Zucht erfahren? Schau dir das Bestiarium an!",
    ] },
  ],

  veda: [
    { when: 'default', lines: [
      "Willkommen auf den Ember-Plantagen! Die Knospen treiben trotz der Aschekruste wieder aus.",
      "Frisches Obst, süße Beeren und heilsame Wurzeln stärken den Körper für weite Reisen.",
      "Wenn du Arbeiter auf die Plantage schickst, können wir doppelt so viele Früchte ernten!",
    ] },
  ],
};

/** Short shouted lines (no dialogue box): shown as floating subtitles over the speaker. */
export const BARKS = {
  bramGate: [
    "They're at the gate!",
    'Hold the road! Hold it!',
    "Here they come, over the hill! Don't let them reach the wall!",
    'Burn them back into the grey!',
  ],
  bramHordeCleared: ['That was the last of them! Get inside, before the next wave smells you!'],
  villagers: [
    'Did you hear the bell last night?',
    'Wood for the fire. Always wood for the fire.',
    'Mind the ash on the steps.',
    'They say the dead are thinner on the north road now.',
  ],
};

/**
 * Lines an NPC says for the current quest states.
 * @param {string} npcId
 * @param {Object<string,string>} questStates {questId: 'locked'|'available'|'active'|'done'}
 * @returns {string[]}
 */
export function pickDialogue(npcId, questStates = {}) {
  const entries = DIALOGUE[npcId];
  if (!entries) return [];
  for (const e of entries) {
    if (e.when === 'default') return e.lines;
    let ok = true;
    for (const q in e.when) {
      const want = e.when[q];
      const have = questStates[q] || 'locked';
      if (Array.isArray(want) ? !want.includes(have) : want !== have) { ok = false; break; }
    }
    if (ok) return e.lines;
  }
  return [];
}
