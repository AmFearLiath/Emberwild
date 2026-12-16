// Wortschatz der Questakten: alles, was eine Akte benutzen darf. Einzige Quelle für Prüfung (validate.js), Spiel
// (packScene.js), Verwaltung (src/admin) und Nachschlagen (node tools/quest.mjs welt). Reine Daten.
//
// Neuer Ort, neue Gegnergruppe, neue Tat: hier eintragen, dann kennt sie jede Stelle. Ob ein Platz in der Welt
// wirklich existiert, prüft tools/quest_autoplay.js → spots().

/**
 * Gebiete und ihre Plätze. Platz: { x, z } · { zone } · { mark } (built.landmarks) · { structure } · { room: n } (n-ter
 * fernster Raum eines Dungeons), dazu de = Beschreibung.
 * open = Quest, nach der das Gebiet betretbar ist. calm = kein Kampf erlaubt.
 */
export const AREAS = {
  town: { name: 'Burg Hallstein', calm: true, spots: {
    gate: { zone: 'gate', de: 'am Burgtor' },
    campfire: { zone: 'campfire', de: 'am Ratsfeuer' },
    station: { zone: 'waypoint', de: 'am Stationsstein' },
    square: { x: -2.2, z: 7.6, de: 'auf dem Platz' },
    well: { structure: 'town_well', de: 'am Brunnen' },
    board: { structure: 'town_notice_board', de: 'am Anschlagbrett' },
    stall: { structure: 'town_stall', de: 'an Tamsins Stand' },
    healer: { structure: 'town_healer', de: 'vor Marens Haus' },
    obelisk: { structure: 'town_rift_obelisk', de: 'am Rissobelisk' },
    cart: { structure: 'town_cart_broken', de: 'am zerbrochenen Karren' },
    smithy: { x: -22, z: -3, de: 'an der Schmiede' },
    masons: { x: -25.5, z: -10.5, de: 'am Steinmetzhof' },
    stables: { x: 5.8, z: 21.2, de: 'am Stall' },
    herbs: { x: 12.2, z: -17.2, de: 'im Kräutergarten' },
    tavern: { x: 21.5, z: -2.5, de: 'am Schankhaus' },
    fields: { x: 32.5, z: 31.5, de: 'an den Feldern im Südosten' },
    pasture: { x: 21.5, z: 22.5, de: 'an der Weide' },
  } },
  greyfields: { name: 'Die Wendelauen', spots: {
    gateHill: { zone: 'gateHill', de: 'auf dem Hügel vor dem Burgtor' },
    road: { x: 20.5, z: 72, de: 'am Feldweg' },
    aleitHut: { zone: 'aleitHut', de: 'an Aleits Kräuterhütte in Wendelhain' },
    eastFarm: { zone: 'eastFarm', de: 'am Osthof' },
    eastField: { zone: 'eastField', de: 'auf den östlichen Feldern (Revier der Dornmahd)' },
    westFarm: { zone: 'westFarm', de: 'am Westhof (Markhof)' },
    wolfDen: { x: -68, z: 22, de: 'am Wolfslager' },
    cryptRuins: { zone: 'cryptRuins', de: 'in den Gruftruinen' },
    greenhouse: { zone: 'greenhouse', de: 'am alten Glashaus' },
    graveyard: { x: -56, z: -52, de: 'im Ahnenhain' },
    seal: { x: -58, z: -60, de: 'am Siegel im Ahnenhain' },
    chapel: { zone: 'chapelYard', de: 'im Hof des Klangturms' },
    archiveStairs: { zone: 'catacombStairs', de: 'an der Treppe zum versunkenen Archiv' },
  } },
  belltower: { name: 'Der Klangturm', open: 'ashAtTheGate', spots: {
    hall: { x: -4, z: 5, de: 'in der Turmhalle' },
    arena: { zone: 'bellWarden', de: 'unter der Glocke' },
  } },
  catacombs: { name: 'Das versunkene Archiv', levels: 3, open: 'silentBell', spots: {
    far: { room: 0, de: 'im fernsten Saal' },
    deep: { room: 1, de: 'in einem tiefen Saal' },
    mid: { room: 2, de: 'in einem mittleren Saal' },
    near: { room: 4, de: 'in einem nahen Saal' },
  } },
  hollow: { name: 'Die Glutschächte', levels: 2, open: 'whatSleeps', spots: {
    far: { room: 0, de: 'in der fernsten Kammer' },
    deep: { room: 1, de: 'in einer tiefen Kammer' },
    mid: { room: 2, de: 'in einer mittleren Kammer' },
    near: { room: 4, de: 'in einer nahen Kammer' },
  } },
  ashthrone: { name: 'Die stille Station', open: 'intoHollow', spots: {
    landing: { zone: 'landing', de: 'am Eingang der Halle' },
    hall: { x: 0, z: 4, de: 'in der Mitte der Halle' },
    heart: { x: 0, z: -6, de: 'am Herz der Station' },
  } },
  hallgrub: { name: 'Steinbruch Hallgrub', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    yard: { mark: 'yard', de: 'auf dem Werkhof' },
    floor: { mark: 'floor', de: 'auf der Sohle' },
    ledge: { mark: 'ledge', de: 'auf dem Absatz' },
    lodge: { mark: 'lodge', de: 'an der Bauhütte' },
    wall: { mark: 'face2', de: 'an der Bruchwand' },
    block: { mark: 'sealBlock', de: 'am unvollendeten Siegelstein' },
  } },
  klause: { name: 'Ulreks Klause am Wendelbach', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    ford: { mark: 'ford', de: 'an der Furt' },
    grove: { mark: 'grove', de: 'im Wäldchen' },
    workshop: { mark: 'workshop', de: 'vor der Werkstatt' },
  } },
  welkmoor: { name: 'Das Welkmoor', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    causeway: { mark: 'causeway', de: 'auf dem Knüppeldamm' },
    westPools: { mark: 'westPools', de: 'an den westlichen Tümpeln' },
    eastPools: { mark: 'eastPools', de: 'an den östlichen Tümpeln' },
    node: { mark: 'node', de: 'im Steinkreis' },
  } },
  rabenklamm: { name: 'Die Rabenklamm', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    narrows: { mark: 'narrows', de: 'in der Enge' },
    bend: { mark: 'bend', de: 'an der Biegung' },
    node: { mark: 'node', de: 'im Kessel' },
  } },
  huegelgraeber: { name: 'Die Hügelgräber', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    west: { mark: 'barrowWest', de: 'am westlichen Grab' },
    east: { mark: 'barrowEast', de: 'am östlichen Grab' },
    node: { mark: 'node', de: 'im Steinkreis' },
    mausoleum: { mark: 'mausoleum', de: 'vor dem Mausoleum' },
  } },
  stillfurt: { name: 'Ordenshaus Stillfurt', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    court: { mark: 'court', de: 'im Klosterhof' },
    shrine: { mark: 'shrine', de: 'am Stillschrein' },
  } },
  stromschlund: { name: 'Der Stromschlund', spots: {
    arrival: { mark: 'arrival', de: 'am Wegweiser' },
    gate: { mark: 'gate', de: 'unter dem Rippentor' },
  } },
};

/** Plätze jeder Provinz (Schritt mit province: Id statt area). */
export const PROVINCE_SPOTS = {
  mine: 'im alten Steinbruch', ruins: 'in der Kapellenruine', farm: 'am verlassenen Gehöft', champ: 'auf der Lichtung abseits der Wege', camp: 'am Holzfällerlager',
  waystone: 'an der Grenz-Station', node: 'am Knoten', plaza: 'auf dem Dorfplatz', inn: 'am Gasthaus', lane: 'in der Seitengasse',
};
/** Dort leben Leute: kein Kampf. */
export const PROVINCE_CALM = new Set(['plaza', 'inn', 'lane']);
/** Reiche mit offenen Provinzen (Story-Stand: Akt I). */
export const OPEN_REALMS = { 1: 'Brannmark', 3: 'Malsken', 4: 'Stille Lande', 6: 'Mondrach' };
/** Bewohner jedes Provinzdorfs: who 'vil:elder' usw. (Namen: src/data/villagers.js). */
export const VILLAGE_ROLES = { elder: 'Ältester oder Älteste', innkeeper: 'Wirt', merchant: 'Krämerin', smith: 'Dorfschmied' };

/** Figuren der Geschichte: in Hallstein (town), ab (after) oder bis (until) welcher Quest, Wesen und Ton. */
export const PERSONS = {
  oda: { town: true, de: 'Maren Lichtweg, Heilerin, Freundin Aleits. Warm, knapp, weiß mehr, als sie sagt.' },
  bram: { town: true, de: 'Hauptmann Oswin Hagen, Torhauptmann. Trocken, pflichtbewusst, misstraut großen Worten.' },
  aldric: { town: true, de: 'Hedda Brunnhart, Schmiedin. Skeptikerin, glaubt an Werkzeug und Ergebnisse.' },
  mirela: { town: true, de: 'Tamsin Weel, Händlerin. Schnell, verschmitzt, hört jedes Gerücht zuerst.' },
  hesk: { town: true, de: 'Gerlach, alter Gelehrter. Umständlich, neugierig wie ein Kind.' },
  tobin: { town: true, de: 'Jorin, Bauer, Vater von Ilka. Sorgt sich, redet von Wetter und Boden.' },
  lys: { town: true, de: 'Pim, Kind. Stellt die Fragen, die sonst niemand stellt.' },
  wren: { town: true, after: 'lostInGrey', de: 'Ilka, Jorins Tochter. Mutig, seit sie allein im Markhof war.' },
  kael: { town: true, de: 'Kael, Holzfäller und Zimmermann. Wortkarg, verlässlich.' },
  garrick: { town: true, de: 'Garrick, Stallmeister. Versteht Tiere besser als Menschen.' },
  senna: { town: true, de: 'Senna, Hain-Hüterin und Sammlerin. Leise, beobachtet lange.' },
  torin: { town: true, de: 'Torin, Schildwache am Tor. Jung, will sich beweisen.' },
  boran: { town: true, de: 'Boran Felsbrecher, Steinbrecher. Laut, gutmütig.' },
  darin: { town: true, de: 'Darin Eisenarm, Schmiedegeselle. Übermütig, verehrt Hedda.' },
  elise: { town: true, de: 'Elise, Schankmaid und Brauerin. Merkt sich jedes Gesicht.' },
  gerwin: { town: true, de: 'Bauer Gerwin, Gutsverwalter. Rechnet alles in Säcken.' },
  martha: { town: true, de: 'Bäuerin Martha, Viehhirtin. Sanft und unnachgiebig.' },
  voran: { town: true, after: 'trappedInTheCrypt', de: 'Meister Voran, Steinmetz und Baumeister. Liest Bauwerke wie Bücher.' },
  lyra: { town: true, after: 'theForgottenGreenhouse', de: 'Lyra Nachtschatten, Alchemistin. Sieht in allem ein Experiment.' },
  theron: { town: true, after: 'theIronHound', de: 'Theron Eisenfaust, Bestienmeister. Rau, ehrt jedes Tier.' },
  kaelen: { town: true, after: 'kindleTheFlame', de: 'Kaelen, Glutpfleger, einst Novize des Ordens der Stille. Trägt an alter Schuld.' },
  vaelith: { town: true, after: 'vaelithUnbound', de: 'Vaelith, das Bewusstsein des Geflechts. Rät und widerspricht, entscheidet nie für den Helden.' },
  wanderer: { until: 'vaelithUnbound', de: 'Der Wanderer (Vaelith, unerkannt). Weiß zu viel, hilft nie direkt. Nur vor seiner Befreiung.' },
  brida: { after: 'orderOfSilence', de: 'Brida Stillmann, Siegelhüterin des Ordens. Ruhig, genau, nicht grausam.' },
  anselm: { after: 'silentStation', de: 'Prior Anselm Grauwald. Alt, müde, aufrichtig in seiner Furcht.' },
};

/** Vorbilder für eigene Figuren (figures.x.look). */
export const LOOKS = {
  Männer: ['tobin', 'darin', 'kael', 'gerwin', 'boran', 'balin', 'garrick', 'theron', 'voran', 'kaelen'], 'alte Männer': ['hesk', 'anselm'], Wachen: ['bram', 'torin', 'varek'],
  Frauen: ['elise', 'veda', 'martha', 'mirela', 'aldric', 'lyra', 'senna', 'oda'], 'Orden der Stille': ['brida', 'anselm'], Kinder: ['lys', 'wren'], 'Der Wanderer': ['wanderer', 'vaelith'],
};

/** Formen für Fundstücke und Gegenstände (prop). */
export const PROPS = {
  note: 'Notiz auf einem Steinblock, mit Kerze', page: 'lose Seiten in einem Lichtkreis', stone: 'dunkler Monolith mit Runenband', brazier: 'Steinschale mit kalter Flamme',
  crystal: 'Kristall in Ketten', cache: 'Holzkiste mit Uldrun-Lampe', spark: 'schwebender Glutfunke', shrine: 'Steinnische mit Glocke ohne Klöppel',
  tracks: 'Fußspuren', bundle: 'Bündel mit Habseligkeiten', cairn: 'Steinhaufen, Grabmal', marker: 'Grenzstein mit Kristall',
};

/** Gegnergruppen nach Herkunft (foes.theme); Stärke wächst mit der Stufe. Für genaue Gruppen: foes.mix aus FOES. */
export const THEMES = { welk: 'Welklinge, Splitterschützen', werke: 'Wachwerke und Schildwerke', erde: 'Wühler und Welklinge', glut: 'Funkenkobolde, Glutwelklinge' };
export const FOES = {
  ghoul: 'Welkling', ghoulDrowned: 'Schlickwelkling', ghoulCharred: 'Glutwelkling', archer: 'Splitterschütze', knight: 'Wachwerk', knightMolten: 'Glutwachwerk',
  shieldbearer: 'Schildwerk', shieldbearerObsidian: 'Obsidian-Schildwerk', bloater: 'Faulquell', burrower: 'Wühler', burrowerMagma: 'Magmawühler', imp: 'Funkenkobold',
};

/** Taten in der Welt (kind 'deed', on): Ereignis des Spiels und Felder, nach denen „match“ filtern kann. */
export const DEEDS = {
  chest: { event: 'chest:opened', de: 'eine Truhe öffnen', get: () => ({}) },
  shrine: { event: 'shrine:activated', de: 'eine Resonanzstätte berühren', get: () => ({}) },
  station: { event: 'waypoint:discovered', de: 'eine Station entdecken', get: (p) => ({ id: p.id }) },
  rift: { event: 'rift:complete', de: 'einen Geflechtriss schließen', get: (p) => ({ level: p.level }) },
  build: { event: 'buildmode:structureCompleted', de: 'ein Gebäude in Hallstein fertigstellen', get: (p) => ({ id: p.blueprint?.id }) },
  masterpiece: { event: 'settlement:masterpieceCompleted', de: 'ein Meisterstück in Hallstein vollenden', get: (p) => ({ building: p.buildingId }) },
  node: { event: 'node:rung', de: 'einen Provinzknoten zum Klingen bringen', get: (p) => ({ province: p.provinceId }) },
  tale: { event: 'saga:choice', de: 'in einer Erzählung eine Entscheidung treffen', get: (p) => ({ choice: p.choice }) },
  equip: { event: 'item:equipped', de: 'ein Ausrüstungsstück anlegen', get: (p) => ({ slot: p.slot, rarity: p.item?.rarity }) },
};

/** Größe einer Quest → Lohn (compile.js rechnet mit der Queststufe). steps: übliche Zahl an Abschnitten. */
export const SIZES = {
  klein: { xp: 0.1, w: 30, rarity: 'magic', steps: [3, 7] }, mittel: { xp: 0.2, w: 55, rarity: 'rare', steps: [5, 12] },
  gross: { xp: 0.35, w: 90, rarity: 'rare', steps: [8, 20] }, haupt: { xp: 0.5, w: 140, rarity: 'legendary', steps: [6, 26] },
};
export const RARITIES = ['magic', 'rare', 'legendary'];
export const RESOURCES = { wood: 'Holz', stone: 'Stein', iron: 'Eisen', essence: 'Essenz', food: 'Nahrung' };
export const MATERIALS = { scrap: 'Schrott', dust: 'Staub', embers: 'Glutkerne' };
export const BONDS = { volk: 'Dörfer', orden: 'Orden der Stille', krone: 'Krone von Malsken', tiefe: 'Uldrun' };
export const PHASES = { morning: 'Morgen', midday: 'Mittag', evening: 'Abend', night: 'Nacht' };

/** Wissen der Geschichte: Wörter, die erst nach einer Quest fallen dürfen (Story-Bibel §3, §4). after null = noch nie. */
export const KNOWLEDGE = [
  { re: /\bUlrek\w*/, after: null, why: 'Der Name des Vaters wird erst in Akt III genannt. Schreib „dein Vater“ oder „U.“.' },
  { re: /\bVaelith\w*/, after: 'vaelithUnbound', why: 'Vor seiner Befreiung kennt man ihn nur als „der Wanderer“.' },
  { re: /\bAnselm\b|\bPrior\b/, after: 'orderOfSilence', why: 'Den Prior kennt man erst durch „Die Hüter der Stille“.' },
  { re: /\bStillstein\w*|\bStillstone\w*/, after: 'orderOfSilence', why: 'Stillsteine erklärt erst „Die Hüter der Stille“.' },
  { re: /\bNereth\b/, after: 'beneathChapel', why: 'Nereth begegnet man erst im versunkenen Archiv.' },
  { re: /\bMorvel\w*/, after: 'silentBell', why: 'Morvel kennt man erst nach dem Klangturm.' },
  { re: /\b(?:Solvar|Ystra)\w*/, after: 'intoHollow', why: 'Solvar, dem Schwellenrichter, begegnet man erst in der stillen Station.' },
];
/** Wörter der alten Welt (ASHFALL) und Klischees: nie (Story-Bibel §5, §7). [Muster, stattdessen] */
export const FORBIDDEN = [
  [/\b(Untote[nr]?|Ghule?n?|Zombies?|Skelette?n?|Undead|Ghouls?|Skeletons?)\b/, 'Verwerfung, Welkling, Hülle / witherling, husk'],
  [/\b(Dämon\w*|Demons?|Teufel|Hölle|Götter|Gottheit\w*|Gods?)\b/, 'gibt es in dieser Welt nicht'],
  [/\b(Wegstein|Waypoint|Wegpunkt)\w*/, 'Station / station'],
  [/\b(Auferstehung|Wiederbelebung|Resurrection)\b/, 'Rekonstruktion an der Station'],
  [/\b(Ashfall|Aschefall|Emberwatch|Aethelgard|Ember Order|Glut-Orden)\b/, 'alter Name, siehe Story-Bibel §7 und §9'],
  [/\b(Unterwelt|Oberwelt|Underworld|Overworld)\b/, 'Uldrun / Ardun'],
  [/\b(Auserwählte[rn]?|Chosen One|Prophezeiung|Prophecy)\b/, 'Der Held ist kein Auserwählter, seine Taten zählen.'],
  [/\b(Quest|XP|Level|NPC|Boss)\b/, 'Spielbegriffe gehören nicht in Texte der Welt'],
];
