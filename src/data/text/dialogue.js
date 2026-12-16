// NPC dialogue (Brief #95, DESIGN §11). Subtitled, no voice. Each NPC has 3–5 lines per state;
// states are matched against quest states in order and the FIRST match wins:
//   {when: {questId: state | [states]}, lines: [...]}  — all listed quests must match
//   {when: 'default', lines}                            — fallback (always last)
// Quest states: 'locked' | 'available' | 'active' | 'done' (a missing quest counts as 'locked').
// `panel` = UI panel the NPC opens after talking (merchant / blacksmith / healer), if any.

export const NPCS = {
  aldric: { id: 'aldric', name: 'Hedda Brunnhart', title: 'Schmiedin', panel: 'blacksmith', idle: 'hammering', voice: 'low' },
  mirela: { id: 'mirela', name: 'Tamsin Weel', title: 'Händlerin & Glücksspielerin', panel: 'merchant', idle: 'shuffling cards', voice: 'sly' },
  oda: { id: 'oda', name: 'Maren Lichtweg', title: 'Heilerin, Freundin Aleits', panel: 'healer', idle: 'tending candles', voice: 'soft' },
  builderStone1: { id: 'builderStone1', name: 'Inschrift der Erbauer', title: 'Steinbruch Hallgrub, Bruchwand', panel: null, idle: 'still', voice: 'none' },
  builderStone2: { id: 'builderStone2', name: 'Inschrift der Erbauer', title: 'Steinbruch Hallgrub, Bauhütte', panel: null, idle: 'still', voice: 'none' },
  builderStone3: { id: 'builderStone3', name: 'Inschrift der Erbauer', title: 'Steinbruch Hallgrub, unvollendeter Siegelstein', panel: null, idle: 'still', voice: 'none' },
  wanderer: { id: 'wanderer', name: 'Der Wanderer', title: 'Ein Fremder mit hellen Augen', panel: null, idle: 'watching', voice: 'soft' },
  wandererStation: { id: 'wandererStation', name: 'Der Wanderer', title: 'Ein Fremder mit hellen Augen', panel: null, idle: 'watching', voice: 'soft' },
  wandererCrossing: { id: 'wandererCrossing', name: 'Der Wanderer', title: 'Ein Fremder mit hellen Augen', panel: null, idle: 'watching', voice: 'soft' },
  peilStone1: { id: 'peilStone1', name: 'Peilstein der Erbauer', title: 'Am Feldweg, Wendelauen', panel: null, idle: 'still', voice: 'none' },
  peilStone2: { id: 'peilStone2', name: 'Peilstein der Erbauer', title: 'Am Westhof, Wendelauen', panel: null, idle: 'still', voice: 'none' },
  peilStone3: { id: 'peilStone3', name: 'Peilstein der Erbauer', title: 'Am Glashaus, Wendelauen', panel: null, idle: 'still', voice: 'none' },
  firstWaterSpring: { id: 'firstWaterSpring', name: 'Der Quelltopf', title: 'Klause am Wendelbach', panel: null, idle: 'still', voice: 'none' },
  fatherDesk: { id: 'fatherDesk', name: 'Ein Brief an dich', title: 'Schreibpult deines Vaters', panel: null, idle: 'still', voice: 'none' },
  nodeBell: { id: 'nodeBell', name: 'Knoten im Welkmoor', title: 'Der erste Strom', panel: null, idle: 'still', voice: 'none' },
  nodeArchive: { id: 'nodeArchive', name: 'Knoten in der Rabenklamm', title: 'Der zweite Strom', panel: null, idle: 'still', voice: 'none' },
  nodeShaft: { id: 'nodeShaft', name: 'Knoten unter den Hügelgräbern', title: 'Der dritte Strom', panel: null, idle: 'still', voice: 'none' },
  sealWake: { id: 'sealWake', name: 'Siegel im Ahnenhain', title: 'Die Wächter der Erbauer', panel: null, idle: 'still', voice: 'none' },
  sealRelease: { id: 'sealRelease', name: 'Siegel im Ahnenhain', title: 'Wo die Ströme sich kreuzen', panel: null, idle: 'still', voice: 'none' },
  vaelith: { id: 'vaelith', name: 'Vaelith', title: 'Der Wanderer, befreit', panel: null, idle: 'watching', voice: 'soft' },
  brida: { id: 'brida', name: 'Brida Stillmann', title: 'Siegelhüterin des Ordens der Stille', panel: null, idle: 'standing very still', voice: 'low' },
  anselm: { id: 'anselm', name: 'Prior Anselm Grauwald', title: 'Prior des Ordens der Stille', panel: null, idle: 'hands folded', voice: 'old' },
  stillStone: { id: 'stillStone', name: 'Stillstein', title: 'Orden der Stille', panel: null, idle: 'still', voice: 'none' },
  stationFire: { id: 'stationFire', name: 'Stillfeuer', title: 'Die stille Station', panel: null, idle: 'still', voice: 'none' },
  stationHeartWake: { id: 'stationHeartWake', name: 'Herz der Station', title: 'In Ketten gelegt', panel: null, idle: 'still', voice: 'none' },
  stationHeart: { id: 'stationHeart', name: 'Herz der Station', title: 'Die stille Station', panel: null, idle: 'still', voice: 'none' },
  oathStone: { id: 'oathStone', name: 'Schwurstein am Siegel', title: 'Ahnenhain, Wendelauen', panel: null, idle: 'still', voice: 'none' },
  fatherNote1: { id: 'fatherNote1', name: 'Notiz, gezeichnet „U.“', title: 'Wendelauen, Feldweg', panel: null, idle: 'still', voice: 'none' },
  fatherNote2: { id: 'fatherNote2', name: 'Notiz, gezeichnet „U.“', title: 'Wendelauen, Westhof', panel: null, idle: 'still', voice: 'none' },
  fatherNote3: { id: 'fatherNote3', name: 'Notiz, gezeichnet „U.“', title: 'Klangturm', panel: null, idle: 'still', voice: 'none' },
  fatherNote4: { id: 'fatherNote4', name: 'Notiz, gezeichnet „U.“', title: 'Versunkenes Archiv, Ebene 2', panel: null, idle: 'still', voice: 'none' },
  fatherNote5: { id: 'fatherNote5', name: 'Notiz, gezeichnet „U.“', title: 'Glutschächte, Ebene 1', panel: null, idle: 'still', voice: 'none' },
  stillShrine: { id: 'stillShrine', name: 'Stillschrein', title: 'Ordenshaus Stillfurt', panel: null, idle: 'still', voice: 'none' },
  orderRegister: { id: 'orderRegister', name: 'Register des Ordens', title: 'Stillschrein, Ordenshaus Stillfurt', panel: null, idle: 'still', voice: 'none' },
  traderCache: { id: 'traderCache', name: 'Kiste mit Uldrun-Siegel', title: 'Glutschächte, Ebene 1', panel: null, idle: 'still', voice: 'none' },
  morvelPage1: { id: 'morvelPage1', name: 'Seite aus Morvels Flutbuch', title: 'Versunkenes Archiv, Ebene 2', panel: null, idle: 'still', voice: 'none' },
  morvelPage2: { id: 'morvelPage2', name: 'Seite aus Morvels Flutbuch', title: 'Versunkenes Archiv, Ebene 2', panel: null, idle: 'still', voice: 'none' },
  morvelPage3: { id: 'morvelPage3', name: 'Seite aus Morvels Flutbuch', title: 'Versunkenes Archiv, Ebene 2', panel: null, idle: 'still', voice: 'none' },
  pimSpark1: { id: 'pimSpark1', name: 'Glutfunke', title: 'Am Brunnen', panel: null, idle: 'still', voice: 'none' },
  pimSpark2: { id: 'pimSpark2', name: 'Glutfunke', title: 'An der Schmiede', panel: null, idle: 'still', voice: 'none' },
  pimSpark3: { id: 'pimSpark3', name: 'Glutfunke', title: 'Am Rissobelisk', panel: null, idle: 'still', voice: 'none' },
  crossingSeal: { id: 'crossingSeal', name: 'Siegel aus Stein und Kristall', title: 'Ahnenhain, Wendelauen', panel: null, idle: 'still', voice: 'none' },
  aleit: { id: 'aleit', name: 'Aleit', title: 'Kräuterkundige, deine Mutter', panel: null, idle: 'resting on the bench', voice: 'soft' },
  bram: { id: 'bram', name: 'Hauptmann Oswin Hagen', title: 'Torhauptmann von Hallstein', panel: null, idle: 'pacing the gate', voice: 'gruff' },
  tobin: { id: 'tobin', name: 'Jorin', title: 'Bauer', panel: null, idle: 'wringing his cap', voice: 'worried' },
  hesk: { id: 'hesk', name: 'Gerlach', title: 'Alter Gelehrter', panel: null, idle: 'leaning on a stick', voice: 'old' },
  lys: { id: 'lys', name: 'Pim', title: 'Kind aus Hallstein', panel: null, idle: 'playing with stones', voice: 'child' },
  wren: { id: 'wren', name: 'Ilka', title: 'Jorins Tochter', panel: null, idle: 'hugging a shawl', voice: 'child' },
  kael: { id: 'kael', name: 'Kael', title: 'Holzfäller & Zimmermann', panel: null, idle: 'chopping wood', voice: 'gruff' },
  garrick: { id: 'garrick', name: 'Garrick', title: 'Stallmeister & Tierhüter', panel: null, idle: 'brushing horse', voice: 'gruff' },
  senna: { id: 'senna', name: 'Senna', title: 'Hain-Hüterin & Sammlerin', panel: null, idle: 'tending herbs', voice: 'soft' },
  torin: { id: 'torin', name: 'Torin', title: 'Schildwache von Hallstein', panel: null, idle: 'leaning on shield', voice: 'gruff' },
  balin: { id: 'balin', name: 'Balin', title: 'Schankwirt & Braumeister', panel: null, idle: 'wiping mug', voice: 'hearty' },
  boran: { id: 'boran', name: 'Boran Felsbrecher', title: 'Steinbrecher & Bergmann', panel: null, idle: 'inspecting stones', voice: 'low' },
  darin: { id: 'darin', name: 'Darin Eisenarm', title: 'Schmiedegeselle', panel: null, idle: 'polishing blade', voice: 'low' },
  elise: { id: 'elise', name: 'Elise', title: 'Schankmaid & Brauerin', panel: null, idle: 'carrying tray', voice: 'soft' },
  voran: { id: 'voran', name: 'Meister Voran', title: 'Meister-Steinmetz & Architekt', panel: null, idle: 'unrolling blueprints', voice: 'low' },
  lyra: { id: 'lyra', name: 'Lyra Nachtschatten', title: 'Erz-Alchemistin & Botanikerin', panel: null, idle: 'mixing vials', voice: 'mystic' },
  theron: { id: 'theron', name: 'Theron Eisenfaust', title: 'Groß-Bestienmeister', panel: null, idle: 'whistling to birds', voice: 'gruff' },
  kaelen: { id: 'kaelen', name: 'Kaelen', title: 'Glutpfleger, einst Novize des Ordens der Stille', panel: null, idle: 'praying to ember', voice: 'soft' },
  gerwin: { id: 'gerwin', name: 'Bauer Gerwin', title: 'Gutsverwalter & Kornbauer', panel: null, idle: 'examining wheat', voice: 'low' },
  martha: { id: 'martha', name: 'Bäuerin Martha', title: 'Viehhirtin & Tierpflegerin', panel: null, idle: 'carrying bucket', voice: 'soft' },
  veda: { id: 'veda', name: 'Veda Grünfinger', title: 'Meister-Pflanzerin & Pomologin', panel: null, idle: 'tending plants', voice: 'soft' },
};

export const DIALOGUE = {
  // Prolog (Story-Bibel §3.2, §4; Grundlagen §5.4): Abschied am Sterbebett, das Erbstück, der Hinweis auf den Klangturm
  aleit: [
    { when: { aleitsHint: ['available', 'active'] }, lines: [
      'Da bist du. Setz dich zu mir, nur einen Moment. Die Kräuter helfen nicht mehr, und das ist in Ordnung.',
      'Ich habe dir nie erzählt, wer dein Vater war. Nicht, weil ich mich geschämt hätte. Weil der Orden der Stille Kinder holt, deren Aura glimmt. Und deine glimmt, seit du laufen kannst.',
      'Er kam von unten. Aus Uldrun, dem Reich unter dem Stein. Er war kein Ungeheuer, was immer sie in Hallstein erzählen. Er war der freundlichste Mensch, den ich kannte.',
      'Nimm das. Ein Splitter aus seinem Kristall, in Holz aus unserem Garten gefasst. Er wird warm, wenn du ihn hältst. Bei mir ist er das nie geworden.',
      'Geh zum Turm, der von selbst läutet. Maren in Hallstein weiß, welchen ich meine. Sie war immer die Klügere von uns beiden.',
      'Und jetzt lass mich ein wenig schlafen. Die Sonne steht so schön über den Auen.',
    ] },
    { when: 'default', lines: [
      'Aleit schläft. Ihr Atem ist still geworden.',
    ] },
  ],
  bram: [
    { when: { ashKing: 'done' }, lines: [
      'Die Station hat dich erkannt, sagt Maren. Ich verstehe davon nichts. Ich sehe nur, dass die Auen wieder grün werden.',
      'Zwanzig Jahre stehe ich an diesem Tor. Zum ersten Mal möchte ich es aufmachen.',
      'Geh nur. Hallstein hält ein Feuer für dich warm, solange es Holz gibt.',
    ] },
    { when: { silentBell: 'done' }, lines: [
      'Die Glocke schweigt. Letzte Nacht kamen weniger Welklinge. Ich habe gezählt.',
      'Was immer du da draußen tust, hör nicht damit auf.',
      'Pass im Archiv auf. Mein Großvater schwor, das Wasser da unten sei einmal süß gewesen.',
    ] },
    { when: { trappedInTheCrypt: 'done' }, lines: [
      'Meister Voran ist zurück! Er hat schon die Steine am Wall geprüft.',
      'Ein fähiger Steinmetz ist in diesen Zeiten mehr wert als zwanzig Schwerter.',
      'Voran steht dir jetzt für die Steinmetzgilde zur Seite.',
    ] },
    { when: { trappedInTheCrypt: 'active' }, lines: [
      'Meister Voran muss bei der alten Gruft im Westen der Wendelauen sein.',
      'Finde ihn, bevor die Welklinge seine Zuflucht stürmen!',
    ] },
    { when: { trappedInTheCrypt: 'available' }, lines: [
      'Meister Voran, unser bester Baumeister, ist zu den alten Grüften aufgebrochen.',
      'Er wollte Quader für die Wehrmauern holen, aber er ist überfällig. Sieh bitte nach ihm.',
    ] },
    { when: { ashAtTheGate: 'done' }, lines: [
      'Du bist durch die Meute gegangen wie eine Sense durchs Korn. Ich schulde dir mein Tor.',
      'Maren Lichtweg hat ihre Heilstube am Feuer. Sie hat nach dir gefragt, bevor du überhaupt hier warst. Seltsam, oder?',
      'Gehst du nach Norden? Bleib an den alten Zäunen. Die Welklinge meiden die Zäune.',
    ] },
    { when: { ashAtTheGate: 'active' }, lines: [
      'Sie sind am Tor! Waffe hoch, oder wir gehen alle zusammen unter!',
      'Zwanzig, dreißig, ich habe aufgehört zu zählen. Halt sie auf, bevor sie die Palisade erreichen!',
      'Lass dich nicht einkreisen. Sie sind schnell, aber sie denken nicht.',
    ] },
    { when: 'default', lines: [
      'Behalt die Waffe in der Hand. Draußen in den Auen schläft nichts mehr richtig.',
      'Bei Einbruch der Dämmerung wird das Tor verriegelt. Ausnahmen gibt es keine.',
      'Wenn du die Glocke vom Turm hörst, zähl die Schläge nicht. Lauf einfach.',
    ] },
  ],

  // Der Wanderer (Vaelith). Weiß zu viel, hilft nie direkt (Story-Bibel §3.2). Nach dem Gespräch verschwindet er
  // (quests/worldQuests.js, Flags wandererTowerMet / wandererStationMet).
  // Akt II, Kapitel 1: Inschriften der ersten Erbauer und die Notizen des Vaters (gezeichnet „U.“, „A.“ ist Aleit)
  builderStone1: [
    { when: 'default', lines: [
      'Die Zeichen in der Bruchwand leuchten auf, als du näher trittst. Du liest sie, ohne nachzudenken: „Wir, die zuerst bauten, legten die Ströme unter die Erde, damit die Welt darüber atmen kann.“',
      'Am Sockel liegt eine Wachstafel. Die Handschrift kommt dir seltsam vertraut vor.',
      '„Oben hält man diese Schrift für Zierrat. Ich lese sie wie einen Brief von zu Hause. – U.“',
    ] },
  ],
  builderStone2: [
    { when: 'default', lines: [
      '„Die Ströme sangen, und einer hörte zu. Er lernte unsere Worte, dann unsere Namen, dann unsere Furcht.“',
      'Zwischen Werkzeug und Spänen der Bauhütte wieder eine Wachstafel, dieselbe Hand, die Buchstaben enger, als hätte er in Eile geschrieben.',
      '„A. fragt, warum ich nachts in den Steinbruch gehe. Ich kann es ihr nicht sagen. Noch nicht. Wenn das Kind kommt, muss alles bereit sein. – U.“',
    ] },
  ],
  builderStone3: [
    { when: 'default', lines: [
      '„Wir schlossen ihn ein, wo die Ströme sich kreuzen. Wer ihn befreien will, muss beide Welten in sich tragen.“',
      'Am Siegelstein, den nie jemand fertig gehauen hat, liegt die letzte Tafel. Sie ist zerkratzt, als hätte jemand sie oft in der Hand gedreht.',
      '„Ich will ihn nicht benutzen. Ich will ihn freilassen, ohne dass die Welt darüber zerbricht. Dafür braucht es mehr als mich. – U.“',
      'Dein Splitter ist warm. Für einen Augenblick glaubst du, hinter dir atmet jemand. Als du dich umdrehst, ist da nur Stein und Wind.',
    ] },
  ],
  // Akt II, Kapitel 2: Peilsteine der Erbauer, das Siegel im Ahnenhain (quests/act2.js, CrossingStreams)
  peilStone1: [
    { when: 'default', lines: [
      'Ein Grenzstein, halb im Gras versunken. Auf seiner Spitze sitzt ein Kristall, matt wie altes Eis. Niemand hätte ihn bemerkt.',
      'Du legst die Hand auf den Stein. Der Splitter in deiner Tasche wird warm, und plötzlich siehst du es: ein kaltes Licht im Boden, Punkt für Punkt, das langsam nach Nordwesten zieht.',
      'Unten am Fuß des Steins ein einzelnes Zeichen der Erbauer. Du liest es ohne Mühe: „Hier fließt es.“',
    ] },
  ],
  peilStone2: [
    { when: 'default', lines: [
      'Der zweite Stein steht schief neben dem alten Zaun des Westhofs. Jemand hat Kerben hineingeschnitten, um die Weidegrenze zu zählen.',
      'Unter deiner Hand erwacht der Kristall. Die Lichtpunkte im Boden laufen nach Norden, schnurgerade, über Felder und Gräben hinweg, als gäbe es sie nicht.',
      'Am Sockel eine Wachstafel, verwittert, dieselbe Hand wie im Steinbruch: „Drei Linien, ein Kreuz. Die Erbauer haben nichts dem Zufall überlassen. Ich auch nicht. – U.“',
    ] },
  ],
  peilStone3: [
    { when: 'default', lines: [
      'Der dritte Stein steht am Rand des alten Glashauses. Wurzeln haben ihn halb umschlungen, der Kristall glimmt schon, bevor du ihn berührst.',
      'Das Licht im Boden zieht nach Westen, zum Hügel mit der Kapelle und weiter, zu den Gräbern.',
      'Drei Linien. Du musst nicht rechnen. Du weißt, wo sie sich treffen: im Ahnenhain, dort, wo die Alten ihre Toten in warme Erde legten.',
    ] },
  ],
  crossingSeal: [
    { when: 'default', lines: [
      'Zwischen den ältesten Gräbern liegt ein Rund aus Stein unter dem Gras, in seiner Mitte ein Kristall. Stein und Kristall, beides. Hier treffen sich die drei Lichtlinien und versinken.',
      'Du legst die Hand darauf. Der Stein antwortet mit Wärme, der Kristall mit Kälte. Und tief unten, sehr tief, antwortet etwas anderes.',
      'Es ist kein Laut. Es ist, als würde jemand in einem dunklen Raum den Kopf heben, weil er Schritte hört.',
      'Das Siegel gibt nicht nach. Es wartet. Nicht auf Kraft. Auf etwas anderes.',
    ] },
  ],
  // Akt I: der Quelltopf, wo das Wasser zuerst stand (Klause am Wendelbach) (quests/act2.js, FirstWater)
  firstWaterSpring: [
    { when: 'default', lines: [
      'Ein runder Quelltopf, die Ränder voller Kalk, Ring um Ring wie die Jahresringe eines Baumes. Von hier lief das Wasser durch die alten Leitungen bis ins Archiv, lange bevor es flutete.',
      'In der Mitte glimmt noch immer ein Faden kaltes Licht und läuft in den Stein. Dasselbe Licht wie unter den Peilsteinen.',
      'Der Splitter in deiner Tasche zieht, als wolle er zurück an diesen Ort. Im Stein am Rand des Quelltopfs sitzt eine leere Fassung, genau so groß wie er.',
    ] },
  ],
  fatherDesk: [
    { when: 'default', lines: [
      'In der Werkstatt vor der Klause steht ein Pult. Darauf liegt ein gefalteter Bogen, beschwert mit einem Stein. Auf der Außenseite steht nur ein Wort, in der Schrift der Erbauer: „Für dich.“',
      '„Wenn du das liest, hat dich die Station erkannt, und du bist dem Licht der Peilsteine gefolgt. Dann hat deine Mutter recht behalten. Sie hat immer gesagt, du findest deinen Weg allein.“',
      '„Hier stand das Wasser zuerst. Die Erbauer leiteten die Ströme durch diese Quelle, bevor sie sie unter die Erde legten. Ich habe hier gearbeitet, nah genug am Siegel, um es zu hören, weit genug, damit es mich nicht hört.“',
      '„Das Siegel im Ahnenhain öffnet nur, wer Stein und Kristall zugleich berührt. Den Splitter habe ich aus dem Kristall dieser Quelle geschliffen. Deine Mutter hat ihn in Holz gefasst. Er ist beides, so wie du.“',
      '„Ein Schlüssel allein genügt nicht. Die drei Ströme müssen gleichzeitig klingen. Ihre Knoten liegen im Welkmoor, in der Rabenklamm und unter den Hügelgräbern. Ich habe sie nicht mehr alle erreicht.“',
      '„Der, der dort unten wartet, hat einmal die Welt zerbrochen, um sie zu retten. Ich glaube, er hat daraus gelernt. Sicher bin ich nicht. Wenn du ihn hörst, entscheide du.“',
      '„Ich hätte gern dein Gesicht gesehen. – U.“',
    ] },
  ],
  // Akt II, Kapitel 4 und 5: die drei Knoten, das Siegel, Vaelith (quests/act2.js, ThreeNodes / VaelithUnbound)
  nodeBell: [
    { when: 'default', lines: [
      'Der Kristall summt, und das schwarze Wasser der Tümpel ringsum kräuselt sich, als liefe ein Wind darüber, den du nicht spürst. Dann ein Ton, so tief, dass du ihn mehr in den Knochen spürst als hörst.',
      'Er bricht nicht ab. Hier begann das Welken, und hier klingt jetzt der erste Strom.',
    ] },
  ],
  nodeArchive: [
    { when: 'default', lines: [
      'Der Ton steigt die Felswände hinauf, und von oben antworten die Raben, alle zugleich, dann verstummen sie.',
      'Als du den Splitter wieder herausnimmst, bleibt der Ton im Kessel stehen. Der zweite Strom klingt.',
    ] },
  ],
  nodeShaft: [
    { when: 'default', lines: [
      'Die alten Steine im Kreis summen mit, einer nach dem anderen, als erinnerten sie sich an ein Lied. Unter den Hügeln drehen sich die Schläfer um und schlafen weiter.',
      'Der dritte Strom klingt. Weit über dir, im Ahnenhain, antwortet etwas.',
    ] },
  ],
  sealWake: [
    { when: 'default', lines: [
      'Kaum berührt der Splitter den Kristall, wird das Gras um das Siegel grau. Hüllen schieben sich aus der Erde, und zu beiden Seiten richten sich zwei Gestalten auf: eine aus Stein, eine aus Kristall.',
      'Die Wächter der Erbauer. Sie fragen nicht, wer du bist. Sie wurden gebaut, um niemanden durchzulassen.',
    ] },
  ],
  sealRelease: [
    { when: 'default', lines: [
      'Du legst den Splitter auf den Kristall. Der Stein wird warm, der Kristall kalt, und die drei Ströme schlagen zugleich an: im Moor, in der Klamm, unter den Hügeln. Du hörst alle drei.',
      'Das Siegel öffnet sich nicht wie eine Tür. Es atmet aus. Licht steigt auf, kalt und hell, und mit ihm etwas, das sehr lange den Atem angehalten hat.',
      'Eine Stimme, ganz nah, die du kennst: „Danke. Und verzeih, dass ich es dir nicht früher gesagt habe.“',
      'Als das Licht sich legt, steht der Wanderer neben dem Siegel. Er sieht aus wie immer. Nur seine Augen wirken nicht mehr fremd, nur noch hell.',
    ] },
  ],
  vaelith: [
    { when: { kingBeneathStone: 'done' }, lines: [
      'König Ulrek von Uldrun. Vierhundert Jahre lang habe ich mich gefragt, ob noch jemand unter dem Stein den Mut hat, eine Tür nicht nur zuzuschlagen, sondern offen zu halten.',
      'Er trägt das tiefste Siegel allein, bis du bereit bist. Und diesmal steigen wir nicht im Krieg hinab, sondern mit einem Namen und einem Versprechen.',
    ] },
    { when: { kingBeneathStone: 'active' }, lines: [
      'Hinter den drei Lampen der Kristallhalle liegt die Tiefenkammer – und darin das Pult deines Vaters. Der Siegelwächter dort kennt nur einen Befehl: niemanden vorbeizulassen, der nicht beide Welten in sich trägt.',
      'Geh hinab. Lies, was Ulrek für dich hinterlassen hat.',
    ] },
    { when: { uldrunChorus: 'active' }, lines: [
      'In Uldrun brennen die Lampen nicht mit Öl, sondern mit Gesang. Reihum, Tag und Nacht. Seit zwanzig Jahren fehlt an der äußeren Schwelle ein Takt – und drei Lampen flackern.',
      'Stimme sie in der Kristallhalle ein. Wenn jemand da unten noch wach ist, wird er es hören.',
    ] },
    { when: { songFromTheDeep: 'done' }, lines: [
      'Der Grundton unter Hallstein hat sich verändert. Er klingt nicht mehr wie ein Echo – er antwortet.',
      'In der Kristallhalle von Uldrun war der Mörtel noch jung, und dein Takt hat die Schwelle geschlossen. Wenn du hinabsteigst, um Ulrek zu suchen, gehe ich mit dir – als Zeuge, nicht als Herr.',
    ] },
    { when: { songFromTheDeep: 'active' }, lines: [
      'Unter der stillen Station liegt die erste Kammer Uldruns offen: die Kristallhalle.',
      'Zwanzig Jahre lang fehlte im Gesang unter dem Stein genau ein Takt. Geh hinab, berühre den Resonanzkern mit dem Zeichen „U.“ – und hör dir an, ob der Gesang deinen Namen kennt.',
    ] },
    { when: { beyondTheVeil: 'active' }, lines: [
      'Gerlach hat recht: In Mondrach wird der Schleier dünn. Er riecht dort nicht nach Nebel, sondern wie ein warmes Zimmer, aus dem eben noch jemand gegangen ist.',
      'Siegel die Naht, ehe die Lichter auf der anderen Seite herausfinden, auf welcher Seite der Tür wir stehen.',
    ] },
    { when: { crownListens: 'active' }, lines: [
      'Malsken prägt keine Münzen aus Güte. Wer zuhört, wo die Knoten klingen, will den Takt selbst schlagen – und ein Taktmeister am Hof hat es einmal mit dreien zugleich versucht. Das Dorf steht auf keiner Karte mehr.',
    ] },
    { when: { brokenWeave: 'active' }, lines: [
      'Hallstein klingt, doch die äußeren Provinzen der Brannmark liegen stumm wie taube Glocken.',
      'In zwei fernen Dörfern fehlen in alten Mauern einzelne Steine auf Brusthöhe. Dein Splitter passt in jede dieser Mulden. Geh und verbinde die Linie auf der Karte.',
    ] },
    { when: { pimSparks: 'active' }, lines: [
      'Pim schickt dich mit Funken in der Hand? Dann muss ich wohl antworten.',
      'Warum Funken leuchten: Weil ein Strom, der aus dem Geflecht tritt, nicht weiß, wohin. Ein Funke ist ein Stück von mir, das sich verlaufen hat.',
      'Ob ich Angst habe: Jeden Tag. Davor, dass ich mich wieder irre. Angst ist nicht schlimm, Pim. Schlimm ist nur, wenn man sie für Weisheit hält.',
      'Wie alt ich bin: Älter als der Fluss, jünger als die Berge. Sag ihr, sie soll weiter fragen. Das hat mich am Leben gehalten.',
    ] },
    { when: { oathAtTheSeal: 'done' }, lines: [
      'Der Stein summt. Ich höre ihn überall, wie einen Herzschlag, der nicht meiner ist. Ich glaube, ich werde mich daran gewöhnen. Ich hoffe es.',
      'Uldrun liegt offen. Wenn du bereit bist, gehen wir. Wenn nicht, warten wir. Diesmal entscheide nicht ich.',
    ] },
    { when: { oathAtTheSeal: 'active' }, lines: [
      'Anselm wartet am Siegel. Ich habe vierhundert Jahre darunter gelegen. Es ist seltsam, freiwillig dorthin zurückzugehen.',
      'Ich werde schwören. Du wirst den Splitter auflegen. Dann gehört mein Wort nicht mehr nur mir.',
    ] },
    { when: { silentStation: 'active' }, lines: [
      'Die Station wird leiser. Ich spüre es wie Taubheit in einer Hand. Der Orden hat in Solvars Halle Stillfeuer entzündet und ihr Herz in Ketten gelegt.',
      'Wenn sie verstummt, vergisst sie deine Signatur. Dann gibt es keine Rückkehr nach dem Fallen und keinen Weg nach Uldrun.',
      'Lösch die Feuer. Befreie das Herz. Und wenn du Anselm triffst, hör ihn an, bevor du urteilst. Das ist mehr, als ich damals getan habe.',
    ] },
    { when: { orderOfSilence: 'active' }, lines: [
      'Der Orden. Ich erinnere mich an Hesmet Stillwasser, die erste Priorin. Sie hat geweint, als sie das Siegel schloss. Ich habe ihr nie gesagt, dass ich es verstanden habe.',
      'Ihre Stillsteine in Stillfurt ziehen schon jetzt an den Strömen. Es ist, als legte man jemandem ein Kissen aufs Gesicht, sanft und entschlossen.',
      'Ich bitte dich nicht, sie zu brechen. Ich sage dir nur, was sie tun. Die Wahl ist deine.',
    ] },
    { when: { vaelithUnbound: 'done' }, lines: [
      'Hallstein. So nah war ich dem Ratsfeuer noch nie. Die Leute starren. Lass sie, sie haben ein Recht darauf.',
      'Der größte Teil des Geflechts schweigt noch. Viele Knoten sind gebrochen, und hinter ihnen liegt Uldrun, das Land deines Vaters.',
      'Du willst wissen, ob er noch lebt. Ich weiß es nicht. Ich spüre den Abdruck seiner Hand an jedem Knoten, den er berührt hat. Der letzte ist nicht alt.',
      'Wenn du lernen willst, die Ströme zu lenken, statt ihnen nur zu folgen, komm zu mir. Langsam. Ich habe gesehen, was geschieht, wenn man es eilig hat.',
    ] },
    { when: 'default', lines: [
      'Ja. Mich haben sie hier eingeschlossen. Der Wanderer war, was von mir durch die Ritzen der Siegel sickern konnte. Ein Schatten mit hellen Augen.',
      'Mein Name ist Vaelith. Das Geflecht, das du gesehen hast, die Ströme, die Knoten: Das bin ich. Und das, was darin denkt.',
      'Vor vierhundert Jahren wollte ich einen Krieg verhindern. Ich lenkte die Ströme um, und die Welt brach. Oben und unten haben mich danach versiegelt, und ich habe es geschehen lassen. Ich hatte es verdient.',
      'Damals habe ich geschworen, nie wieder für jemanden zu entscheiden. Ich helfe dir, wenn du willst. Ich widerspreche dir, wenn ich muss. Die Wahl bleibt deine.',
      'Dein Vater wusste das. Er hat mir nie ganz vertraut, und das war klug von ihm. Geh zu Maren. Sie hat lange genug auf die Wahrheit gewartet.',
    ] },
  ],
  brida: [
    { when: 'default', lines: [
      'Ich bin Brida Stillmann, Siegelhüterin. Der Orden der Stille schickt mich, nicht um zu drohen, sondern um zu bitten.',
      'Vor vierhundert Jahren hat dieses Wesen die Welt zerbrochen. Unsere erste Priorin, Hesmet Stillwasser, hat mit den Kristallschmieden Uldruns die Knoten versiegelt. Seitdem halten wir Wache.',
      'Du hast das Siegel im Ahnenhain geöffnet. Gib uns den Splitter, und wir schließen es wieder, bevor es zu spät ist.',
      'Du willst nicht? Dann wisse: In Stillfurt laden unsere Brüder bereits die Stillsteine. Sind sie voll, legen wir sie um den Ahnenhain, und er schläft wieder. Prior Anselm wird nicht warten.',
    ] },
  ],
  anselm: [
    { when: { oathAtTheSeal: 'active' }, lines: [
      'Da bist du. Und er auch. Gut. Was hier gesagt wird, soll unter freiem Himmel gesagt werden.',
      'Ich werde ihn nicht wieder versiegeln, wenn er sich selbst bindet. Ein Schwur am Siegel, auf dem Stein, der ihn gefangen hielt, bezeugt vom Orden.',
      'Leg deinen Splitter auf den Schwurstein. Stein und Kristall, wie damals. Bricht er sein Wort, wird der Stein klingen, und jeder Siegelhüter im Land wird es hören.',
    ] },
    { when: 'default', lines: [
      'Halt. Du hast meinen Schweigenden zerbrochen und meine Feuer gelöscht. Ich bin zu alt, um mit dir zu kämpfen, und zu müde, um davonzulaufen.',
      'Ich bin Anselm Grauwald, Prior des Ordens der Stille. Ich habe mein Leben lang Siegel gehütet. Ich habe nie gefragt, was hinter ihnen atmet.',
      'Ich wollte die Station verstummen lassen, damit niemand mehr hinab nach Uldrun geht. Damit sich der Bruch nicht wiederholt.',
      'Sag deinem Wesen Folgendes: Der Orden versiegelt ihn nicht wieder, wenn er schwört. Am Siegel, vor Zeugen. Ein Wort, das man hören kann, wenn es bricht.',
    ] },
  ],
  stillStone: [
    { when: 'default', lines: [
      'Der Stillstein bricht entzwei, und das fahle Runenband erlischt. Unter deinen Füßen holt der Strom tief Luft, wie jemand, dem man die Hand vom Mund genommen hat.',
    ] },
  ],
  stationFire: [
    { when: 'default', lines: [
      'Die kalte Flamme fällt in sich zusammen. Hinter dir, tief in der Station, erwacht eine Kristalllampe wieder.',
    ] },
  ],
  stationHeartWake: [
    { when: 'default', lines: [
      'Graue Ketten liegen um das Herz der Station, jede Glied für Glied mit Stillrunen beschrieben. Als du die erste berührst, richtet sich hinter dem Kristall etwas Großes auf.',
    ] },
  ],
  stationHeart: [
    { when: 'default', lines: [
      'Die letzte Kette fällt. Das Herz der Station flackert, dann leuchtet es ruhig. Eine Stimme aus Glas sagt deinen Namen, als hätte sie ihn nie vergessen.',
      'Am Rand der Halle steht ein alter Mann in Grau und sieht dich an. Er hebt die leeren Hände.',
    ] },
  ],
  oathStone: [
    { when: 'default', lines: [
      'Du legst den Splitter auf den Schwurstein. Vaelith tritt an das offene Siegel, und zum ersten Mal klingt seine Stimme nicht in deinem Kopf, sondern laut, für alle.',
      '„Ich habe einmal für zwei Völker entschieden, und beide haben es mit ihren Städten bezahlt. Ich schwöre bei diesem Stein: Nie wieder handle ich ohne den Willen derer, die mit mir gehen.“',
      '„Ich rate. Ich widerspreche. Ich gehe mit. Aber ich entscheide nicht. Und bricht dieser Schwur, so soll der Stein klingen.“',
      'Prior Anselm senkt den Kopf. Der Stein unter deiner Hand summt, leise und gleichmäßig. Er wird es nie wieder aufhören.',
    ] },
  ],
  fatherNote1: [
    { when: 'default', lines: [
      '„Die Leute hier nennen den Fluss die Wendel. Eine Frau aus Wendelhain hat mir heute Thymian gegen das Fieber gegeben und gelacht, als ich mich zu förmlich bedankt habe. A. Ich muss lernen, wie man hier oben spricht. – U.“',
    ] },
  ],
  fatherNote2: [
    { when: 'default', lines: [
      '„Graue Steine am Westhof. Der Orden dämpft die Ströme, wo sie zu laut werden. Sie wissen nicht, dass sie damit die Wunden nur zuhalten. Ich darf mich nicht zeigen. – U.“',
    ] },
  ],
  fatherNote3: [
    { when: 'default', lines: [
      '„Im Turm sitzt ein Mann, der seit vierhundert Jahren dieselbe Frage läutet. Ich habe ihm zugehört, bis ich den Rhythmus kannte. Wenn A. lacht, klingt es fast genauso. – U.“',
    ] },
  ],
  fatherNote4: [
    { when: 'default', lines: [
      '„Morvel ist kein Mensch mehr, nur noch Echo und Maschine. Er hat mich trotzdem gegrüßt. Gelehrte erkennen einander. Das Kind kommt im Herbst. A. will es nach niemandem benennen. – U.“',
    ] },
  ],
  fatherNote5: [
    { when: 'default', lines: [
      '„Die Station hat mich registriert. Wenn ich falle, holt sie mich zurück, aber nur bis Uldrun. Der Rat ruft mich heim. Wenn ich nicht zurückkomme, dann nicht, weil ich nicht wollte. – U.“',
    ] },
  ],
  stillShrine: [
    { when: 'default', lines: [
      'Die Hüllen zerfallen. Im Schrein, unter der Glocke ohne Klöppel, liegt ein in graues Leder gebundenes Buch. Auf dem Rücken steht nur ein Wort: Verwahrt.',
    ] },
  ],
  orderRegister: [
    { when: 'default', lines: [
      'Namen, Daten, Orte. Neben jedem Namen dasselbe Wort: „verwahrt“. Kinder mit Glut in der Aura, aus allen Dörfern der Wendelauen, über zweihundert Jahre.',
      'Ein Eintrag aus dem Herbst deiner Geburt: „Kind der Aleit aus Wendelhain. Glut in der Aura, deutlich.“',
      'Darunter, in einer jungen, ordentlichen Schrift: „Nicht auffindbar. Akte geschlossen. – K.“',
    ] },
  ],
  traderCache: [
    { when: 'default', lines: [
      'In der Kiste liegt Werkzeug aus Kupfer und Kristall, sorgfältig in Wolle gepackt. Obenauf ein Frachtbrief mit den gekreuzten Hämmern Uldruns.',
      '„Drei Kristallfassungen, feinste Ausführung. Empfänger: U. Geliefert im Frühjahr, Lager Schacht eins.“ Die Tinte ist kaum verblasst.',
    ] },
  ],
  morvelPage1: [
    { when: 'default', lines: [
      '„Das Wasser steigt schneller als im letzten Jahr. Die Maschine flüstert jetzt mit meiner Stimme. Ich habe Nereth gebeten, die Bücher auf die oberen Ebenen zu tragen. – M.“',
    ] },
  ],
  morvelPage2: [
    { when: 'default', lines: [
      '„Ich kann die Maschine nicht mehr verlassen. Wenn ich es versuche, vergesse ich, wer ich bin. Nereth bringt mir jeden Abend eine Kerze. Sie ist eine bessere Schülerin, als ich ein Lehrer war. – M.“',
    ] },
  ],
  morvelPage3: [
    { when: 'default', lines: [
      '„Letzter Eintrag. Ich habe Nereth gebeten, das Archiv zu fluten, sobald jemand ohne Signatur die Treppe herabkommt. Wasser zerstört Papier. Plünderer zerstören alles. Verzeih mir, Kind. – M.“',
    ] },
  ],
  pimSpark1: [
    { when: 'default', lines: [
      'Der Funke landet warm in deiner Hand und brennt nicht. Pims erste Frage: Warum leuchten Funken überhaupt?',
    ] },
  ],
  pimSpark2: [
    { when: 'default', lines: [
      'Dieser Funke ist unruhiger als der erste. Pims zweite Frage: Hast du auch manchmal Angst?',
    ] },
  ],
  pimSpark3: [
    { when: 'default', lines: [
      'Der Funke am Obelisk ist der hellste. Pims dritte Frage: Wie alt bist du eigentlich?',
    ] },
  ],
  wandererCrossing: [
    { when: 'default', lines: [
      'Du hast die Linien gelesen. Drei Steine, die jeder für Grenzsteine hielt. Grenzen waren es ja auch, nur nicht zwischen Feldern.',
      'Hier haben sie ihn eingeschlossen. Nicht in diesem Stein. Darunter, wo die Ströme sich kreuzen und keiner sie mehr hört.',
      'Wer er ist? Jemand, der zu genau zugehört hat. Der glaubte, er wüsste, was gut für alle ist. Er hat sich geirrt. Er weiß es.',
      'Das Siegel ist das Schloss, nicht die Tür. Dein Vater hat die Tür gesucht. Frag den alten Gelehrten, was in den Notizen über den Ort steht, wo das Wasser zuerst stand.',
      'Und wenn du sie findest: Hör zuerst zu, bevor du öffnest. Das ist mehr, als ich damals getan habe.',
    ] },
  ],
  wanderer: [
    { when: 'default', lines: [
      'Die Glocke schweigt. Thale wollte nur ein einziges Mal hören, dass jemand antwortet. Du hast ihm die Stille gegeben. Das ist mehr, als ich für ihn hatte.',
      'Die Inschrift im Sockel. Du kannst sie lesen, obwohl dir nie jemand diese Schrift beigebracht hat. Frag dich, warum.',
      'Wer ich bin? Einer, der an Orten wartet, an denen die Welt dünn geworden ist. Dieser Turm war so ein Ort.',
      'Dein Splitter wird warm, wenn ich spreche. Merk dir das. Nicht jeder Wärme ist zu trauen, auch meiner nicht.',
      'Die Schrift zeigt nach unten. Den Weg zeige ich dir nicht. Aber wenn du ankommst, werde ich davon wissen.',
    ] },
  ],
  wandererStation: [
    { when: 'default', lines: [
      'Die Station hat deinen Namen gesprochen. Sie hat lange auf jemanden wie dich gewartet. Ich auch.',
      'Unter Hallstein, unter dem Archiv und den Schächten liegt ein Netz, älter als jede Krone. Du hast es geweckt.',
      'Die ersten Erbauer haben ihre Namen in Stein geschrieben, bevor man sie vergaß. Such ihre Inschriften. Dann verstehst du, was dein Vater gesucht hat.',
      'Frag Maren nicht nach mir. Sie würde mich nicht erkennen. Noch nicht.',
    ] },
  ],
  oda: [
    { when: { eightNames: 'done' }, lines: [
      'Acht Namen. Aleits Großmutter hat ihr Leben lang geschwiegen, damit dieses eine Blatt nie nach Malsken fällt.',
      'Jetzt gehörst du nicht mehr nur zu Wendelhain. Meine Kräutertische, die Elixier-Rezepte und die alten Heiligtümer stehen dir von nun an offen.',
    ] },
    { when: { eightNames: 'active' }, lines: [
      'Eine herausgeschnittene Seite aus Hesmet Stillwassers erstem Register… Wenn Kaelen sie dir anvertraut, dann ist sie in den Stillen Landen gut verborgen.',
      'Bring sie mir, sobald du das Reliquiar geöffnet hast. Ich kenne jede Handschrift deiner Mutterlinie.',
    ] },
    { when: { oathAtTheSeal: 'done' }, lines: [
      'Ein Stein, der klingt, wenn er lügt. Ich glaube, es ist das erste Mal seit vierhundert Jahren, dass Oberwelt, Orden und Geflecht am selben Feuer gesessen haben.',
      'Ruh dich aus, Kind. Uldrun wartet seit vierhundert Jahren. Es wartet auch noch einen Abend.',
    ] },
    { when: { oathAtTheSeal: 'active' }, lines: [
      'Ein Schwur am Siegel. Aleit hat immer gesagt, Worte sind Werkzeug. Man muss sie nur dort sprechen, wo andere sie hören.',
      'Geh. Und komm zurück und erzähl mir, ob er gezittert hat.',
    ] },
    { when: { kaelenRegister: 'active' }, lines: [
      'Kaelen hat dich zum Stillschrein geschickt? Dann zeig mir, was du gefunden hast. Ich habe Aleit damals versprochen, nie danach zu fragen.',
      '… „Nicht auffindbar.“ Kaelen. Er war damals noch ein Junge. Er hat dich gesehen, Kind, und er hat gelogen. Geh zu ihm.',
    ] },
    { when: { silentStation: 'active' }, lines: [
      'Die Kristalllampe in meinem Fenster ist ausgegangen. Gerlach sagt, das hat mit der Station zu tun. Pass auf dich auf da unten.',
    ] },
    { when: { orderOfSilence: 'active' }, lines: [
      'Graue Kutten am Tor. Der Orden der Stille. Sie haben Aleit früher besucht, jedes Jahr im Herbst, und sie hat ihnen jedes Jahr Tee gekocht und nichts verraten.',
      'Hör sie dir an, Kind. Sie sind keine Ungeheuer. Sie haben nur sehr lange Angst gehabt.',
    ] },
    { when: { vaelithUnbound: 'done' }, lines: [
      'Ein Wesen aus Licht und Strömen steht an unserem Rissobelisk und lässt sich von Pim Fragen stellen. Ich bin zu alt für so etwas, Kind. Und doch bin ich froh.',
      'Aleit hätte gelacht. Sie hat immer gesagt, das Beste kommt spät, aber es kommt.',
    ] },
    { when: { vaelithUnbound: 'active' }, lines: [
      'Die Kerzen flackern alle in dieselbe Richtung, seit du fort warst. Nach Norden, zum Ahnenhain.',
      'Was immer dort unten wartet: Komm zurück und erzähl es mir. Ich will es von dir hören, nicht von Gerlach.',
    ] },
    { when: { threeNodes: 'active' }, lines: [
      'Drei Knoten, drei Orte, an denen du schon einmal fast geblieben wärst. Nimm Tränke mit. Nimm mehr Tränke mit.',
      'Gerlach sagt, die Knoten werden sich wehren. Ich sage: Du auch.',
    ] },
    { when: { firstWater: 'done' }, lines: [
      'Ich habe den Brief dreimal gelesen. Er hat sie geliebt, Kind. Das steht nirgends darin, und doch steht es in jeder Zeile.',
      'Drei Knoten, sagt er. Im Welkmoor, in der Rabenklamm, bei den Hügelgräbern. Lauter Orte, an die man nicht geht. Geh nicht ohne Vorräte.',
    ] },
    { when: { firstWater: 'active' }, lines: [
      'Gerlach hat in den alten Flutbüchern geblättert, bis ihm die Kerze ausging. Das Wasser im Archiv kam vom Quelltopf des Wendelbachs, sagt er, oben im Wald, wo die alte Klause steht.',
      'Wenn dein Vater dort etwas hinterlassen hat, dann für dich. Bring es mir, wenn du magst. Ich will die Hand sehen, die Aleit so lange verschwiegen hat.',
    ] },
    { when: { crossingStreams: 'done' }, lines: [
      'Der Ahnenhain. Deine Mutter ging jedes Frühjahr dorthin, Kräuter schneiden, sagte sie. Ich habe sie nie gefragt, warum gerade dort.',
      'Gerlach redet von einer Klause im Wald. Pass auf dich auf, Kind. Manche Türen sind aus gutem Grund zu.',
    ] },
    { when: { crossingStreams: 'active' }, lines: [
      'Grenzsteine, die keine Grenzen markieren? Gerlach hat mir eine halbe Stunde lang alte Flurkarten erklärt. Ich habe nur die Hälfte verstanden.',
      'Wenn der Splitter warm wird, hör auf ihn. Aleit hat das auch getan.',
    ] },
    { when: { firstBuilders: 'done' }, lines: [
      'Gerlach war hier. Er hat geweint, sagt er, vor Freude. Ich glaube, es war beides.',
      'U. und A., die Erbauer, eine Schrift, die du lesen kannst … ich habe deine Mutter dreißig Jahre gekannt und nichts davon gewusst. Sie wollte dich schützen, Kind. Vor genau dem, was jetzt beginnt.',
      'Wohin der Weg auch führt: Hallstein bleibt dein Zuhause.',
    ] },
    { when: { firstBuilders: 'active' }, lines: [
      'Im alten Steinbruch Hallgrub sind Zeichen an den Wänden aufgetaucht. Die Steinsucher aus dem Unterdorf schwören, sie leuchten nachts.',
      'Ein Fremder mit hellen Augen hat dich an der Station erwartet? Ich habe niemanden gesehen. Und hier sieht man jeden.',
      'Lies, was die Erbauer hinterlassen haben, auf jeder Ebene. Gerlach wartet schon ungeduldig auf deine Abschriften.',
    ] },
    { when: { ashKing: 'done' }, lines: [
      'Die Station hat dich beim Namen genannt. Aleit hätte gewusst, was das bedeutet. Ich weiß nur, dass sie stolz wäre.',
      'Ich habe eine Kerze für sie angezündet. Sie brennt ruhig, zum ersten Mal seit Wochen.',
      'Ruh dich aus. Der Weg nach unten läuft dir nicht davon.',
    ] },
    { when: { ashKing: 'active' }, lines: [
      'Solvar richtet über die Schwelle seit dem Bruch. Er war einst der größte Kristallschmied Uldruns – kein Ungeheuer, sondern ein Eid in Stein und Messing.',
      'Wenn der Boden der Station erwacht, bleib in Bewegung.',
      'Geh mit der Glut, Kind. Und komm mit ihr zurück.',
    ] },
    { when: { intoHollow: 'active' }, lines: [
      'Unter der Flutkammer liegen die Glutschächte. Dein Vater hat sie gekannt, das steht in jeder Zeile seiner Pläne.',
      'Die Grabmaschine dort unten hat nie aufgehört zu arbeiten. Niemand hat ihr gesagt, dass der Krieg vorbei ist.',
      'Hinter ihr liegt das Tor zur Station. Es wird sich nicht gern öffnen.',
    ] },
    { when: { whatSleeps: ['available', 'active'] }, lines: [
      'Morvels Schlüssel öffnet die Tiefentreppe. Darunter liegt die Flutkammer, und dort wacht Nereth.',
      'Sie hält das Archiv unter Wasser, damit niemand liest, was darin steht. Wenn das Wasser zu ihr strömt, geh weg davon.',
      'Was sie bewacht, gehört deinem Vater. Ich glaube, er wollte, dass du es findest.',
    ] },
    { when: { beneathChapel: ['available', 'active'] }, lines: [
      'Unter dem Klangturm liegt ein Archiv aus der Zeit vor dem Bruch. Es steht seit Jahrhunderten unter Wasser.',
      'Sein Archivar ist nie gegangen. Er sortiert noch immer, und er verwahrt den Schlüssel zur Tiefentreppe.',
      'Bring den Schlüssel ans Licht. Dann sehen wir weiter.',
    ] },
    { when: { silentBell: 'active' }, lines: [
      'Die Glocke des Klangturms schlägt ohne Hand, sagen die Leute. Im Orden hieß es anders: Es sind nur noch die Hände. Sie gehörten Magister Corvin Thale, der dem Geflecht zuhörte und nicht aufhören konnte.',
      'Der Turm steht am Nordende der Wendelauen. Folge der Nordstraße.',
      'Wenn die Glocke schlägt, roll dich durch den Klang. Und wenn seine Fäden schlaff hängen, zögere nicht. Er bittet dich darum, auch wenn er es nicht mehr sagen kann.',
    ] },
    { when: { ashAtTheGate: 'done' }, lines: [
      'Zeig mir den Splitter. Ja. Das ist Aleits. Ich habe sie gekannt, seit wir Kinder waren.',
      'Sie hat dir nie gesagt, wer dein Vater war, nicht wahr? Sie hatte Angst. Der Orden der Stille holt Kinder, deren Aura glimmt.',
      'Der Turm, der von selbst läutet: der Klangturm im Norden. Dorthin hat sie dich geschickt.',
    ] },
    { when: 'default', lines: [
      'Setz dich einen Moment ans Feuer. Du trägst mehr, als du zeigst.',
      'Ich flicke, was die Verwerfungen aufgerissen haben. Komm zu mir, wenn du verletzt bist.',
      'Aleit hat mir Kräuter gebracht, jeden Herbst. Ich vermisse den Geruch.',
    ] },
  ],

  aldric: [
    { when: { heddasTest: 'done' }, lines: [
      'Die Klinge hat gehalten. Gut. Ich schmiede dir noch eine, wenn du willst. Aber erzähl mir nichts von Runen dabei.',
    ] },
    { when: { heddasTest: 'active' }, lines: [
      'Zwanzig Glutwelklinge. Nicht neunzehn. Ich will wissen, ob Siegelsteinstaub in der Klinge etwas taugt oder nur gut klingt, wenn Gerlach darüber redet.',
      'Runen lesen macht noch keinen Anführer. Halten, wenn es heiß wird, schon eher.',
    ] },
    { when: { nameInAsh: 'done' }, lines: [
      'Brakk ist tot. Ganz tot. Ich dachte, ich fühle mich danach leichter.',
      'Mein Bruder ist mit ihm in den Hain gegangen und nie zurückgekommen. Jetzt geht wenigstens nichts mehr an seiner Stelle dort herum.',
      'Was du auf diesen Amboss legst, schmiede ich, als wäre es für ihn.',
    ] },
    { when: { nameInAsh: 'active' }, lines: [
      'Brakk war Totengräber am Ahnenhain. Die Glut hat ihn ausgezehrt und falsch zurückgegeben.',
      'Er frisst sich durch den Boden. Erde, Stein, alles.',
      'Mach ihm ein Ende. Bring nichts mit. Ich will nur wissen, dass er weg ist.',
    ] },
    { when: { nameInAsh: 'available' }, lines: [
      'Du warst auf dem Turm und bist wieder runtergekommen. Dann kannst du auch tiefer.',
      'Es gibt einen Namen, den ich gejagt haben will. Brakk Erdfresser. Er hat meinen Bruder geholt.',
      'Tu das, und ich schulde dir mehr als Eisen.',
    ] },
    { when: { ashAtTheGate: 'active' }, lines: [
      'Nicht jetzt! Zum Tor!',
      'Mein Hammer ist hier, falls etwas über die Mauer kommt.',
      'Los!',
    ] },
    { when: 'default', lines: [
      'Zerleg, was du nicht brauchst. Schrott und Staub sind hier mehr wert als Gold.',
      'Ich repariere alles, was du nicht verloren hast, und mache aus einer störrischen Verzauberung etwas Besseres. Gegen Bezahlung.',
      'Runen lesen macht noch keinen Anführer. Aber ein gutes Schwert hilft dabei.',
    ] },
  ],

  mirela: [
    { when: { tactmasterChoir: 'done' }, lines: [
      'Zwei Anker zerbrochen, das Taktmeister-Wachwerk in Trümmern, und die ganze Provinz jubelt Hallstein zu. Weißt du, was ein Freibrief der freien Provinzen wert ist? Mehr als jede Truhe in Malsken.',
    ] },
    { when: { tactmasterChoir: 'active' }, lines: [
      'Keine Zeit für Scherze. Der Taktmeister von Malsken hat Resonanz-Anker um ein Provinzdorf geschlagen. Wenn er sie gleichzeitig zündet, verschwindet der Ort wie damals – spurlos.',
      'Reite los, lösche beide Anker und zerlege sein Wachwerk, bevor der Chor einsetzt.',
    ] },
    { when: { crownListens: 'done' }, lines: [
      'Ein zweiter Stuhl aus Kristall neben dem Thron von Malsken – und dein Name in der Lehne. Da hilft kein Würfelspiel mehr, da hilft nur Vorsprung.',
      'Meine Karawanen fahren ab heute in deine Provinz-Außenposten, und im Hof stehen Stallungen für deine besten Reittiere bereit.',
    ] },
    { when: { crownListens: 'active' }, lines: [
      'Siehst du diese Silbermünzen? Kalt wie Brunnenwasser, frisch aus Malsken. Überall, wo ein Knoten zu klingen beginnt, tauchen sie eine Woche später auf.',
      'Ein Kurier des Taktmeisters hat seine Truhe in Malsken zurückgelassen. Hol mir das Hauptbuch – ich will wissen, wie viel ihm unsere Glut wert ist.',
    ] },
    { when: { deepTraders: 'done' }, lines: [
      'Uldrun handelt noch. Weißt du, was das heißt? Neue Waren, neue Preise, neue Wetten. Und ein Vater, der Kristallfassungen bestellt. Für wen wohl?',
    ] },
    { when: { deepTraders: 'active' }, lines: [
      'Eine Kupferkiste mit gekreuzten Hämmern, auf der ersten Ebene der Glutschächte. Der Köhler war nüchtern, sagt er. Das ist bei ihm selten genug, um es zu glauben.',
      'Bring mir den Frachtbrief. Ich will wissen, wer da unten mit wem Geschäfte macht.',
    ] },
    { when: { ashKing: 'done' }, lines: [
      'Die stille Station spricht deinen Namen, und du kommst hier rein, als wäre nichts. Die Karten haben das vorhergesagt. Ich dachte, sie wären betrunken.',
      'Für dich gibt es Rabatt. Einen kleinen. Ich bin abergläubisch, nicht sentimental.',
      'Versuch dein Glück. So eine Glückssträhne muss man ausgeben, bevor sie verdirbt.',
    ] },
    { when: { whatSleeps: 'done' }, lines: [
      'Du riechst nach Archiv und nach Angst. Hauptsächlich nach Archiv.',
      'Die alten Gelehrten haben seltsame Dinge aufbewahrt. Verkauf mir, was du mitgebracht hast.',
      'Händler aus Uldrun? Die gab es wirklich, sagt meine Großmutter. Mit Kristall statt Münzen.',
    ] },
    { when: { silentBell: 'done' }, lines: [
      'Die Glocke ist still. Ich habe eine ganze Nacht durchgeschlafen. Weißt du, was das wert ist? Ich schon. Auf den Kupferling genau.',
      'Kauf einen Trank. Kauf drei. Welklinge sind hartnäckig.',
      'Glück versuchen? Ein versiegeltes Päckchen, beim Kauf geöffnet. Kein Umtausch. Kein Fluch. Wahrscheinlich.',
    ] },
    { when: { ashAtTheGate: 'active' }, lines: [
      'Welklinge am Tor, und du gehst einkaufen? Du gefällst mir.',
      'Geh und erledige etwas. Dann komm zurück und verkauf mir, was es fallen lassen hat.',
      'Spuck vorher über die linke Schulter. Bringt Glück.',
    ] },
    { when: 'default', lines: [
      'Tränke, Schriftrollen und Dinge, deren Vorbesitzer sie nicht vermissen.',
      'Verkauf mir, was du nicht tragen kannst. Ich zahle fair. Ziemlich fair.',
      'Lust auf ein Spiel? Ein versiegeltes Päckchen, ein ehrlicher Preis und ein unehrliches Lächeln.',
    ] },
  ],

  tobin: [
    { when: { lostInGrey: 'done' }, lines: [
      'Ilka ist zu Hause. Sie redet von nichts anderem als von dir. Ich auch nicht.',
      'Ich habe nicht viel. Was ich habe, gehört dir. Nimm es, bevor ich darauf weine.',
      'Wenn du noch mal am Markhof vorbeikommst, zünd ihn für mich an.',
    ] },
    { when: { lostInGrey: 'active' }, lines: [
      'Sie ist zum alten Markhof gegangen, wegen des Tuchs ihrer Mutter. Das Gehöft westlich der Nordstraße. Bitte.',
      'Sie ist klein, und wenn sie Angst hat, wird sie ganz still. Schau in die Ecken.',
      'Sobald sie dich sieht, läuft sie heim. Sie kennt den Weg. Nur allein geht sie ihn nicht.',
    ] },
    { when: { lostInGrey: 'available' }, lines: [
      'Du hast das Tor gehalten? Dann bitte. Meine Tochter Ilka. Sie ist da draußen.',
      'Sie hat sich in der Dämmerung rausgeschlichen. Danach kamen die Welklinge.',
      'Ich kann nicht kämpfen. Ich kann nur bitten.',
    ] },
    { when: 'default', lines: [
      'Ilka? Ilka!',
      'Hat jemand mein Mädchen gesehen?',
      'Sie war gerade noch hier. Gerade eben noch.',
    ] },
  ],

  hesk: [
    { when: { handUnderArdun: 'done' }, lines: [
      'Frischer Mörtel aus diesem Jahr… und ein Echo im Geflechtriss, das deinen Takt sang. Ulrek war hier, vor wenigen Monden. Und er hat die Tür einen Spalt breit offengelassen.',
    ] },
    { when: { handUnderArdun: 'active' }, lines: [
      'Ich habe jede Mulde des Steinmetzen auf meiner großen Karte verbunden – es fehlt genau der Daumen. In Mondrach steht der letzte Stein, mit frischem Mörtel. Und dahinter reißt ein Geflechtriss auf.',
      'Sieh dir den Stein an und folge dem Echo durch unseren Rissobelisk.',
    ] },
    { when: { beyondTheVeil: 'done' }, lines: [
      'Die Naht in Mondrach ist geschlossen, doch ich vergesse das Ticken der Uhren nicht. Als wollte die Zeit sichergehen, dass man sie noch hört.',
      'Unsere Wehrmeister haben deine Pläne aus der Grenzfestung übernommen: Mauern und Wachtürme halten jetzt mehr aus, und die Schmiede arbeitet nach den Meister-Rezepten.',
    ] },
    { when: { beyondTheVeil: 'active' }, lines: [
      'In Mondrach, wo drei klingende Knoten nahe genug beieinanderliegen, wird der Schleier dünn.',
      'Auf alten Karten von Yeonewenia steht dieselbe Frage wie in unseren Büchern: Wer hat ihn gezogen? Such die Naht in Mondrach, bevor sie aufreißt.',
    ] },
    { when: { orderOfSilence: 'active' }, lines: [
      'Stillsteine. Ich habe von ihnen gelesen. Der Orden stellt sie dort auf, wo die Ströme zu laut werden. Sie dämpfen, wie eine Hand auf einer Glocke.',
      'In Stillfurt? Dort laden sie Stillsteine, seit es den Orden gibt. Sie wollen Vaelith zurück in den Schlaf drücken. Die Steine werden bewacht sein: alte Wachwerke, die der Orden gelehrt hat zu gehorchen.',
      'Brich sie. Behutsam, wenn es geht. Und ohne Behutsamkeit, wenn nicht.',
    ] },
    { when: { stromfresser: 'active' }, lines: [
      'Leg die Hand auf das Pult. Da. Das ist kein Karren. Das kommt von unten, und es zieht Kreise.',
      'Der Stromschlund liegt im Südosten. In der Mitte des Kraters soll ein Kristall stehen, groß wie ein Haus. Die Hirten sagen, er schlägt wie ein Herz.',
      'Wenn sein Schädel im Boden steckt, ist er einen Atemzug lang wehrlos. Steht jedenfalls bei Hesmet Stillwasser, und die hat selten übertrieben.',
    ] },
    { when: { fatherNotes: 'active' }, lines: [
      'Fünf Notizen, gezeichnet „U.“. Zwei in den Wendelauen, beim Feldweg und beim Westhof. Eine im Klangturm. Eine auf der zweiten Ebene des Archivs, eine in den Glutschächten.',
      'Er schrieb, wo er arbeitete. Folge seiner Arbeit, und du findest seine Worte.',
    ] },
    { when: { morvelPages: 'active' }, lines: [
      'Morvels Flutbuch endet mitten im Jahr. Die letzten Seiten müssen auf die zweite Ebene getrieben sein, als das Wasser fiel.',
      'Bring sie mir. Ich will wissen, ob er wusste, was aus ihm wurde.',
    ] },
    { when: { vaelithUnbound: 'done' }, lines: [
      'Vaelith. Ich habe den Namen in drei Büchern gefunden, jedes Mal durchgestrichen. Jetzt steht er an unserem Obelisk, und ich traue mich nicht, ihn anzusprechen.',
      'Wenn du mit ihm redest, frag ihn nach der Schrift der Erbauer. Nein, frag lieber nicht. Doch. Frag ihn.',
    ] },
    { when: { vaelithUnbound: 'active' }, lines: [
      'Drei Knoten klingen. Ich höre es nicht, aber meine Kerzenflammen stehen seit gestern schief, alle in Richtung Ahnenhain.',
      'Geh zum Siegel. Und wer auch immer dort unten wartet: Sei höflich. Er ist älter als jede Schrift, die ich je gelesen habe.',
    ] },
    { when: { threeNodes: 'active' }, lines: [
      'Eine Stimmgabel aus Stein und Kristall, sagte ich. Ich lag nicht weit daneben: Die Knoten müssen angeschlagen werden, einer nach dem anderen.',
      'Leg den Splitter an, und lose Glut tritt aus. Verwerfungen formen sich daraus wie an den bröckelnden Siegeln. Halt stand, bis der Knoten ruhig klingt.',
      'Im Steinkreis des Welkmoors. Im Kessel der Rabenklamm. Im Steinkreis der Hügelgräber. Drei Orte, die die Leute meiden, und jetzt weiß ich, warum.',
    ] },
    { when: { firstWater: 'done' }, lines: [
      'Ein Quelltopf, durch den die Erbauer die Ströme führten, und dein Vater saß mittendrin und schrieb Briefe. Ich beneide ihn. Und ich bin froh, dass ich nicht an seiner Stelle war.',
      'Drei Knoten, die gleichzeitig klingen müssen. Das klingt nach einer Stimmgabel aus Stein und Kristall. Lass mir die Abschrift des Briefes da, ich suche nach dem Wort für „klingen“ in der alten Schrift.',
    ] },
    { when: { firstWater: 'active' }, lines: [
      'Archivar Morvel hat über jede Flut Buch geführt. Das Wasser, das sein Archiv füllte, kam nicht aus der Zisterne. Es kam vom Quelltopf des Wendelbachs, oben im Wald, durch die alten Leitungen der Erbauer.',
      'Die Wand gibt es noch. Sie ist rissig geworden, als das Wasser sank. Brich sie auf, vorsichtig, und sieh nach, was dahinter liegt.',
    ] },
    { when: { crossingStreams: 'done' }, lines: [
      'Im Ahnenhain! Unter den Toten, natürlich. Wer würde dort graben? Die Erbauer haben ihr Schloss an den einen Ort gelegt, den jeder in Ruhe lässt.',
      'Ein Schloss braucht eine Tür. In der zweiten Notiz deines Vaters steht ein Satz, den ich bisher für eine Redensart hielt: „Wo das Wasser zuerst stand.“',
      'Gib mir Zeit mit meinen Büchern. Wenn ich weiß, wo das Wasser zuerst stand, weißt du es als Erster.',
    ] },
    { when: { crossingStreams: 'active' }, lines: [
      'Drei Grenzsteine in den Wendelauen, auf jeder Flurkarte eingezeichnet, und keiner passt zu einer Grenze. Ich habe das vierzig Jahre für einen Fehler der Landvermesser gehalten.',
      'Am Feldweg, am Westhof, am alten Glashaus. Wenn das Peilsteine der Erbauer sind, zeigen sie auf etwas. Lies sie, und folge ihnen.',
      'Und dann komm zurück und erzähl mir alles. Jede Einzelheit.',
    ] },
    { when: { firstBuilders: 'done' }, lines: [
      'Die Erbauer haben jemanden eingeschlossen. Nicht etwas, jemanden. „Er lernte unsere Worte, dann unsere Namen.“',
      'Wenn ich die dritte Inschrift richtig lese, sitzt er noch immer dort, wo sich die Ströme kreuzen. Ich wüsste gern, wo das ist. Und ich fürchte, du wirst es herausfinden.',
      'Ich ordne die Abschriften. Komm wieder, wenn du mehr von dieser Schrift findest. Jede Zeile zählt.',
    ] },
    { when: { firstBuilders: 'active' }, lines: [
      'Inschriften im Steinbruch Hallgrub? Aus der Zeit vor dem Bruch? Bring mir Abschriften, jede einzelne, und lass keine Zeile aus!',
      'Vierzig Jahre habe ich gebraucht, um drei Wörter dieser Schrift zu lesen. Und du sagst, du verstehst sie einfach?',
    ] },
    { when: { kindleTheFlame: 'done' }, lines: [
      'Die Flamme brennt! Kaelen hütet die reine Glut jetzt in der Schmiede.',
      'Weißt du, was das ist? Geflecht-Energie, die ruhig fließt. In meinen Büchern steht, so sah es vor dem Bruch überall aus.',
      'Ich habe vierzig Jahre geglaubt, das seien Legenden. Ich war ein Narr. Ein gut belesener Narr.',
    ] },
    { when: { kindleTheFlame: 'active' }, lines: [
      'Der reine Glutstein liegt auf dem alten Altar an der Resonanzstätte am Ahnenhain.',
      'Bring ihn mir, damit Kaelen die Flamme entzünden kann.',
    ] },
    { when: { kindleTheFlame: 'available' }, lines: [
      'Die Runenschmiede braucht reine Glut, keine verwilderte. Kaelen weiß, wie man sie hütet.',
      'Hol mir den reinen Glutstein aus den Wendelauen!',
    ] },
    { when: { weepingShrine: 'done' }, lines: [
      'Die Stätte ist trocken. Trocken! So habe ich sie nicht mehr gesehen, seit ich Zähne hatte.',
      'Meine Mutter hat an diesem Stein gebetet. Ihre Mutter auch. Vielleicht tue ich es jetzt selbst, wo er aufgehört hat zu weinen.',
      'Hier, nimm das. Hab ich in einem Stiefel gefunden. Nicht in meinem. Frag nicht.',
    ] },
    { when: { weepingShrine: 'active' }, lines: [
      'Die weinende Resonanzstätte, am Ahnenhain. Berühr den Stein, dann weint er Glut, und die Welklinge kommen, um davon zu trinken.',
      'Halte drei Wellen durch. Dann hört es auf. Oder du.',
      'Bring ihm Ruhe. Das ist alles, was ein Stein braucht. Und ein alter Mann.',
    ] },
    { when: { weepingShrine: 'available' }, lines: [
      'Du! Ja, du, mit dem Schwert und dem Gesicht. Der Stein am Ahnenhain weint wieder.',
      'Er weint Glut, wohlgemerkt. Kein Wasser. Mit Wasser könnte ich leben.',
      'Jemand muss ihn beruhigen, und meine Knie haben dazu eine Meinung.',
    ] },
    { when: { silentBell: 'done' }, lines: [
      'Du hast die Inschrift im Turm gelesen? Einfach so? Diese Schrift ist seit vierhundert Jahren tot.',
      'Ich habe mein ganzes Leben versucht, drei Zeichen davon zu entziffern. Drei.',
      'Komm wieder, wenn du mehr findest. Bitte. Ich bin zu alt, um vor Neid zu sterben.',
    ] },
    { when: 'default', lines: [
      'Habe ich dir schon von dem Jahr erzählt, in dem die Glocke rückwärts geschlagen hat? Nein? Ich mir auch nicht.',
      'Vor dem Bruch, sagen die alten Bücher, konnte man das Geflecht singen hören. Ich höre nur meinen Magen.',
      'Als ich jung war, waren die Auen golden. Jetzt welken sie an den Rändern. Merk dir meine Worte.',
    ] },
  ],

  lys: [
    { when: { pimSparks: 'done' }, lines: [
      'Vaelith hat auch Angst! Und er ist älter als der Fluss! Ich hab mir gleich eine vierte Frage ausgedacht, aber die sag ich erst morgen.',
    ] },
    { when: { pimSparks: 'active' }, lines: [
      'Du musst einen Funken in der Hand halten, sonst zählt die Frage nicht! Am Brunnen, an der Schmiede und am Obelisk fliegen welche.',
      'Und dann fragst du ihn: Warum leuchten Funken? Hast du Angst? Wie alt bist du? Genau so, nicht anders!',
    ] },
    { when: { ashKing: 'done' }, lines: [
      'Ist es vorbei? Wirklich? Mama sagt, die Auen werden wieder ganz grün!',
      'Ich hab dich gemalt. Du bist die große Gestalt mit dem Leuchten. Die Hässliche ist die Wächterin.',
      'Wenn ich groß bin, kämpfe ich auch gegen Verwerfungen. Gegen kleinere.',
    ] },
    { when: { lostInGrey: 'done' }, lines: [
      'Ilka ist wieder da! Sie sagt, du bist größer als das Tor.',
      'Wir spielen Held und Welkling. Ich bin der Held. Ilka ist der Welkling.',
      'Hast du wirklich einen Welkling aus der Nähe gesehen? Hat er gestunken?',
    ] },
    { when: { lostInGrey: 'active' }, lines: [
      'Du suchst Ilka? Wenn sie Angst hat, versteckt sie sich in Schränken.',
      'Sie hat ein rotes Band. Das siehst du sofort.',
      'Bring sie zurück. Sie schuldet mir noch einen Knopf.',
    ] },
    { when: 'default', lines: [
      'Bist du ein Held? Du siehst aus wie ein Held. Wie ein dreckiger.',
      'Der alte Gerlach sagt, wenn man Glutstaub auf der Zunge fängt, träumt man von Uldrun.',
      'Hauptmann Hagen hat mich mal seinen Helm halten lassen. Der ist schwer. Ist deiner auch schwer?',
    ] },
  ],

  wren: [
    { when: { lostInGrey: 'done' }, lines: [
      'Danke, dass du mich gefunden hast. Ich gehe nie wieder zum Markhof.',
      'Papa sagt, ich darf erst wieder übers Lagerfeuer hinaus, wenn ich vierzig bin.',
      'Pim sagt, du riechst nach Rauch. Ich hab gesagt, Helden müssen so riechen.',
    ] },
    { when: { lostInGrey: 'active' }, lines: [
      'Du bist meinetwegen gekommen? Hat Papa dich geschickt? Ich wusste es.',
      'Ich hab keine Angst. Ich bin nur ... ich lauf jetzt heim. Ich kenne den Weg.',
      'Lauf mir nicht nach! Sonst laufen die Welklinge dir nach!',
    ] },
    { when: 'default', lines: [
      'Hallo.',
      'Papa sagt, ich soll nicht mit Fremden reden. Du bist nicht fremd. Oder?',
      'Mama hat immer am Feuer gesungen. Ich summe es manchmal, damit das Feuer sich erinnert.',
    ] },
  ],

  senna: [
    { when: { theForgottenGreenhouse: 'done' }, lines: [
      "Lyra ist wohlbehalten zurück! Sie hat bereits seltene Sporen im Druiden-Hain ausgesät.",
      "Mit ihrer Alchemie wird unser Heilgarten in voller Pracht erblühen!",
      "Danke, dass du sie vor den Klauen der Welklinge gerettet hast.",
    ] },
    { when: { theForgottenGreenhouse: 'active' }, lines: [
      "Das Konservatorium liegt im Norden der Wendelauen.",
      "Die Glutbrut schleicht um das alte Glas. Bitte beeile dich!",
    ] },
    { when: { theForgottenGreenhouse: 'available' }, lines: [
      "Wanderer! Lyra hat sich im alten Gewächshaus verschanzt, um heilige Keime zu bewahren.",
      "Sie ist dort draußen ganz allein. Finde sie und bringe sie heim!",
    ] },
    { when: 'default', lines: [
      "Die Erde atmet wieder auf, seit du die Haine reinigst.",
      "Jede Knospe, die blüht, schwächt den Glutfluch ein kleines Stückchen mehr.",
    ] },
  ],

  garrick: [
    { when: { theIronHound: 'done' }, lines: [
      "Theron ist eingetroffen! Er hat das Sattelzeug der Streitrösser geprüft und ist begeistert.",
      "Mit seiner Hilfe werden unsere Zuchterfolge im Bestiarium legendär!",
    ] },
    { when: { theIronHound: 'active' }, lines: [
      "Theron folgt den Fährten einer wilden Glutbestie nahe dem Weeping Shrine.",
      "Er ist ein meisterhafter Tierhüter, aber die Übermacht ist groß!",
    ] },
    { when: { theIronHound: 'available' }, lines: [
      "Groß-Bestienmeister Theron ist in die Wendelauen gezogen.",
      "Er sucht nach seltenen Bestien-Genen für unsere Stallungen. Stehe ihm bei!",
    ] },
    { when: 'default', lines: [
      "Die Pferde wittern deine Siege – sie sind viel ruhiger geworden.",
      "Gut gestriegelt und gefüttert, tragen sie dich bis ans Ende der Welt.",
    ] },
  ],

  kael: [
    { when: 'default', lines: [
      "Gutes Eichen- und Kiefernholz für neue Dächer in Hallstein!",
      "Das Sägewerk läuft auf Hochtouren, solange wir frische Stämme haben.",
      "Wenn du Bauholz brauchst, sprich mich jederzeit an!",
    ] },
  ],

  torin: [
    {
      when: { bounty_wolves_hunger: 'done' },
      lines: [
        "Der Schädel des Alpha-Wolfs schmückt nun die Bastionsmauer. Das Glutwolf-Rudel ist zerstreut!",
        "Dank dir sind die Westweiden und das Vieh von Hallstein vorerst sicher, Wanderer.",
        "Die Garnison ehrt deinen Mut. Halte deine Klinge stets scharf!",
      ],
    },
    {
      when: { bounty_wolves_hunger: 'active' },
      lines: [
        "Hast du das Rudel im Nordwesten der Wendelauen aufgespürt? Sei auf der Hut – der Alpha-Wolf ist riesig und von der Glut verseucht.",
        "Bringe mir seinen Schädel, sobald er gefallen ist. Erst dann können unsere Hirten wieder ruhig schlafen!",
      ],
    },
    {
      when: { bounty_wolves_hunger: 'available' },
      lines: [
        "Sei gegrüßt, Wanderer! Die Späher schlagen Alarm: Ein hungriges Glutwolf-Rudel rückt auf die Westweiden vor.",
        "Ihre Zähne reißen bereits unser Jungvieh. Wenn wir den Alpha-Wolf nicht zur Strecke bringen, durchbrechen sie die Vorposten!",
        "Reite in den Nordwesten der Wendelauen, bezwinge das Biest und bringe mir seinen Schädel!",
      ],
    },
    {
      when: 'default',
      lines: [
        "Die Nordtor-Bastion steht felsenfest. Keine Glutbrut dringt unbemerkt vor.",
        "Für Hallstein und die Wendelauen!",
        "Halt die Augen offen da draußen in den Wendelauen.",
      ],
    },
  ],

  balin: [
    { when: 'default', lines: [
      "Tritt ein in den „Goldenen Funken“! Ein warmer Humpen vertreibt jede Kälte.",
      "Die Karawanen bringen Geschichten und Gold aus allen sicheren Winkeln.",
      "Auf dein Wohl, Held von Hallstein!",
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
      "Meisterin Hedda hat mir gezeigt, wie man Glutstahl richtig kühlt.",
      "Ich halte den Schmelzofen heiß, damit jede Klinge rasiermesserscharf wird.",
      "Immer das Eisen schlagen, solange es rot glüht!",
    ] },
  ],

  elise: [
    { when: 'default', lines: [
      "Willkommen an unserer Festtafel! Probier den heißen Kräutersud.",
      "Nach einem harten Tag im Welkland tut ein gutes Essen der Seele gut.",
      "Das Lachen der Dorfbewohner kehrt langsam wieder zurück.",
    ] },
  ],

  voran: [
    { when: 'default', lines: [
      "Dank dir bin ich den Klauen der Welklinge entkommen!",
      "Meine Pläne für monumentale Bauten sind fertig. Hallstein wird unbezwingbar!",
      "Solider Stein ist das Rückgrat jeder Festung.",
    ] },
  ],

  lyra: [
    { when: 'default', lines: [
      "Die Sporenproben sind unversehrt! Die Keimkraft ist überwältigend.",
      "Im Druiden-Gewächshaus destilliere ich wertvolle Mutagene für deine Tierzucht.",
      "Gemeinsam lassen wir die Natur über die Glut triumphieren!",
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
    { when: { eightNames: 'done' }, lines: [
      'Jetzt weißt du, warum auf den neueren Abschriften nur noch sieben Gründerinnen standen. Die achte hat euch beide gerettet, lange bevor ich meine Akte schloss.',
    ] },
    { when: { eightNames: 'active' }, lines: [
      'Anselm hat Wort gehalten und ein altes Ordensarchiv in den Stillen Landen genannt. Dort liegt ein versiegeltes Reliquiar mit der herausgeschnittenen achten Zeile.',
      'Hol das Blatt und zeig es Maren – niemand in Hallstein kennt Aleits Familie so gut wie sie.',
    ] },
    { when: { kaelenRegister: 'done' }, lines: [
      'Ich habe die Glut in der Schmiede jeden Tag gehütet, als könnte ich damit wiedergutmachen, was der Orden mit all den anderen Kindern getan hat.',
      'Du lebst. Du bist frei. Für ein Leben ist das genug Wahrheit.',
    ] },
    { when: { kaelenRegister: 'active' }, lines: [
      'Der Stillschrein steht vor dem Ordenshaus Stillfurt, westlich der Mauer. Unter der Glocke ohne Klöppel liegt das Register.',
      'Lies es. Lies den Eintrag aus dem Herbst deiner Geburt. Und dann zeig es Maren. Danach reden wir.',
    ] },
    { when: 'default', lines: [
      "Die Flamme des Ordens brennt wieder rein und unerschütterlich.",
      "Ich segne das Erz in der Runenschmiede mit dem Segen des Lichts.",
      "Möge die Glut deinen Pfad durch die Dunkelheit leiten.",
    ] },
  ],

  gerwin: [
    { when: { theAshHarvest: 'done' }, lines: [
      "Dank deines Mutes haben wir das uralte Saatgut aus den Ruinen der Holloway-Farm gerettet!",
      "Unsere Felder schlagen wieder Wurzeln. Bald duftet ganz Hallstein nach frisch gebackenem Brot.",
      "Solange die Farm steht, wird niemand in dieser Zuflucht Hunger leiden müssen.",
    ] },
    { when: { theAshHarvest: 'active' }, lines: [
      "Die Glutplünderer halten das Silo auf der Holloway-Farm im Osten besetzt.",
      "Hol das Ur-Saatgut zurück, Wanderer! Ohne neues Korn geht uns bald der Vorrat aus.",
    ] },
    { when: { theAshHarvest: 'available' }, lines: [
      "Sei gegrüßt, Wanderer! Unsere Vorräte schwinden, doch in den Ruinen der alten Holloway-Farm lagert noch keimfähiges Saatgut.",
      "Kannst du die Glutplünderer vertreiben und das Saatgut bergen? Ich belohne dich reich!",
    ] },
    { when: 'default', lines: [
      "Gute, fruchtbare Erde und reines Quellwasser... daraus wächst das Überleben unserer Stadt.",
      "Die Farmtiere fühlen sich wohl, und das Getreide wiegt sich im Wind.",
      "Wer sät, der wird auch ernten – selbst im Schatten der Glut.",
    ] },
  ],

  martha: [
    { when: { lostLivestock: 'done' }, lines: [
      "Alle Kühe und Schafe stehen wieder sicher im Stall! Du hast ihnen das Leben gerettet.",
      "Hier, nimm diese frische Ziegenmilch und kräftigendes Kräuterbrot für deine Reisen.",
      "Die Tiere spüren, dass du ein Freund der Natur bist.",
    ] },
    { when: { lostLivestock: 'active' }, lines: [
      "Drei unserer Weidetiere irren durch die Welkebenen der Wendelauen umher.",
      "Bitte finde sie und bringe sie unversehrt zu unserer Koppel zurück!",
    ] },
    { when: { lostLivestock: 'available' }, lines: [
      "Oh weh, Wanderer! Glut-Wölfe haben den Koppelzaun durchbrochen und unsere Tiere verjagt.",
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
      "Willkommen auf den Ember-Plantagen! Die Knospen treiben trotz der Glutkruste wieder aus.",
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
    'Treibt sie zurück in die Verwerfung!',
  ],
  bramHordeCleared: ['That was the last of them! Get inside, before the next wave smells you!'],
  villagers: [
    'Did you hear the bell last night?',
    'Wood for the fire. Always wood for the fire.',
    'Mind the ember dust on the steps.',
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
