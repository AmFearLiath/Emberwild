// Personality Matrix, Character Habits, Gift Preferences & Multi-Step Profession Task-Chains
// for every Hallstein resident. Zero LLM: deterministic traits shape utility weights,
// chronotype rhythms, preferred social circles, and cohesive multi-step crafting workflows.
import { G } from '../core/G.js';
import { NPCS } from '../data/text/dialogue.js';

/**
 * 5-Axis Personality Profile per resident:
 *  - diligence   (0..100): Higher = longer focus on work chains, less idle drift
 *  - sociability (0..100): Higher = seeks campfire / tavern / chats more often
 *  - curiosity   (0..100): Higher = notices player mounts, new buildings, and visitors
 *  - courage     (0..100): Higher = holds post during storms/crises vs seeks shelter
 *  - chronotype  ('early' | 'balanced' | 'night'): shifts work/rest peak hours
 *  - habit       : signature character habit description & optional phase trigger
 *  - lovedGifts / likedGifts: preferences matching GIFT_CATALOG ids
 */
export const NPC_PERSONALITIES = {
  aldric: {
    name: 'Hedda Brunnhart',
    diligence: 92, sociability: 48, curiosity: 40, courage: 88, chronotype: 'early',
    lovedGifts: ['artisan_oil'], likedGifts: ['warm_ale'],
    habit: 'Prüft bei Morgengrauen die Glut der Esse und gönnt sich abends einen Humpen bei Balin.',
    eveningPoi: 'tavern_porch',
    chainId: 'forge_cycle',
  },
  darin: {
    name: 'Darin Eisenarm',
    diligence: 84, sociability: 62, curiosity: 55, courage: 76, chronotype: 'early',
    lovedGifts: ['artisan_oil'], likedGifts: ['warm_ale'],
    habit: 'Hält die Blasebälge in Schwung und lernt abends am Feuer von Heddas Geschichten.',
    eveningPoi: 'campfire_w',
    chainId: 'forge_cycle',
  },
  mirela: {
    name: 'Tamsin / Mirela',
    diligence: 80, sociability: 86, curiosity: 78, courage: 55, chronotype: 'balanced',
    lovedGifts: ['warm_ale', 'herb_pouch'], likedGifts: ['artisan_oil'],
    habit: 'Zählt morgens ihre Handelsbücher und tauscht abends die neuesten Gerüchte aus.',
    eveningPoi: 'campfire_e',
    chainId: 'market_cycle',
  },
  oda: {
    name: 'Oda',
    diligence: 82, sociability: 64, curiosity: 60, courage: 72, chronotype: 'early',
    lovedGifts: ['herb_pouch'], likedGifts: ['warm_ale'],
    habit: 'Sammelt im Morgentau Heilkräuter und sorgt sich um jeden verletzten Heimkehrer.',
    eveningPoi: 'campfire_n',
    chainId: 'healer_cycle',
  },
  senna: {
    name: 'Senna',
    diligence: 86, sociability: 58, curiosity: 74, courage: 66, chronotype: 'early',
    lovedGifts: ['herb_pouch'], likedGifts: ['artisan_oil'],
    habit: 'Flüstert im Gewächshaus mit den Setzlingen und schöpft klares Quellwasser.',
    eveningPoi: 'campfire_n',
    chainId: 'druid_cycle',
  },
  bram: {
    name: 'Hauptmann Bram',
    diligence: 90, sociability: 42, curiosity: 52, courage: 98, chronotype: 'night',
    lovedGifts: ['artisan_oil', 'warm_ale'], likedGifts: ['herb_pouch'],
    habit: 'Inspiziert im Abendlicht Tor und Wehrmauer – schläft erst, wenn die Nachtwache steht.',
    eveningPoi: 'north_gate',
    chainId: 'guard_cycle',
  },
  torin: {
    name: 'Torin',
    diligence: 85, sociability: 56, curiosity: 60, courage: 92, chronotype: 'balanced',
    lovedGifts: ['warm_ale'], likedGifts: ['artisan_oil'],
    habit: 'Hält Wache an der Bastion und salutiert Hauptmann Bram bei jeder Schichtübergabe.',
    eveningPoi: 'building_watch_bastion',
    chainId: 'bastion_cycle',
  },
  balin: {
    name: 'Balin',
    diligence: 76, sociability: 96, curiosity: 82, courage: 62, chronotype: 'night',
    lovedGifts: ['warm_ale'], likedGifts: ['herb_pouch'],
    habit: 'Blüht abends am Tresen und Ratsfeuer richtig auf und kennt jedes Geheimnis der Stadt.',
    eveningPoi: 'campfire_s',
    chainId: 'tavern_cycle',
  },
  elise: {
    name: 'Elise',
    diligence: 82, sociability: 92, curiosity: 76, courage: 60, chronotype: 'night',
    lovedGifts: ['herb_pouch', 'warm_ale'], likedGifts: ['artisan_oil'],
    habit: 'Bringt warmen Eintopf zum Ratsfeuer und sorgt dafür, dass kein Gast allein sitzt.',
    eveningPoi: 'campfire_s',
    chainId: 'tavern_cycle',
  },
  kael: {
    name: 'Kael',
    diligence: 88, sociability: 60, curiosity: 48, courage: 74, chronotype: 'early',
    lovedGifts: ['artisan_oil', 'warm_ale'], likedGifts: ['herb_pouch'],
    habit: 'Schichtet trockenes Eichenholz sorgsam auf und wäscht abends das Sägemehl am Brunnen ab.',
    eveningPoi: 'campfire_w',
    chainId: 'lumber_cycle',
  },
  boran: {
    name: 'Boran Felsbrecher',
    diligence: 90, sociability: 54, curiosity: 38, courage: 86, chronotype: 'early',
    lovedGifts: ['warm_ale', 'artisan_oil'], likedGifts: [],
    habit: 'Prüft jeden Granitquader mit dem Knöchel und stichelt gern gegen Vorans Pläne.',
    eveningPoi: 'campfire_w',
    chainId: 'mason_cycle',
  },
  voran: {
    name: 'Meister Voran',
    diligence: 94, sociability: 44, curiosity: 70, courage: 68, chronotype: 'balanced',
    lovedGifts: ['artisan_oil'], likedGifts: ['herb_pouch'],
    habit: 'Vermisst am Schwarzen Brett die Bauwinkel und schüttelt den Kopf über Borans Grobheit.',
    eveningPoi: 'notice_board',
    chainId: 'mason_cycle',
  },
  garrick: {
    name: 'Garrick',
    diligence: 84, sociability: 64, curiosity: 72, courage: 78, chronotype: 'early',
    lovedGifts: ['herb_pouch', 'artisan_oil'], likedGifts: ['warm_ale'],
    habit: 'Striegelt seine Rösser vor Sonnenaufgang und erkennt den Stammbaum jedes Reittiers.',
    eveningPoi: 'campfire_e',
    chainId: 'stables_cycle',
  },
  gerwin: {
    name: 'Bauer Gerwin',
    diligence: 88, sociability: 66, curiosity: 50, courage: 65, chronotype: 'early',
    lovedGifts: ['warm_ale', 'herb_pouch'], likedGifts: ['artisan_oil'],
    habit: 'Schaut morgens als Erster nach Wind und Wolken für die Kornernte.',
    eveningPoi: 'campfire_s',
    chainId: 'farm_cycle',
  },
  martha: {
    name: 'Bäuerin Martha',
    diligence: 86, sociability: 74, curiosity: 58, courage: 64, chronotype: 'early',
    lovedGifts: ['herb_pouch'], likedGifts: ['warm_ale'],
    habit: 'Summt bei der Tierpflege und teilt frisches Brot mit den Nachbarn.',
    eveningPoi: 'campfire_s',
    chainId: 'farm_cycle',
  },
  veda: {
    name: 'Veda Grünfinger',
    diligence: 84, sociability: 70, curiosity: 72, courage: 58, chronotype: 'balanced',
    lovedGifts: ['herb_pouch'], likedGifts: ['warm_ale'],
    habit: 'Kostet reife Beeren an den Spalieren und tauscht Rezepte mit Elise.',
    eveningPoi: 'campfire_e',
    chainId: 'plantation_cycle',
  },
  lys: {
    name: 'Lys',
    diligence: 32, sociability: 84, curiosity: 98, courage: 50, chronotype: 'balanced',
    lovedGifts: ['herb_pouch', 'warm_ale'], likedGifts: [],
    habit: 'Neugierig auf jeden Fremden, jedes Reittier und jeden Funkenschlag aus Heddas Schmiede.',
    eveningPoi: 'campfire_n',
    chainId: 'curious_child',
  },
  hesk: {
    name: 'Hesk',
    diligence: 48, sociability: 72, curiosity: 80, courage: 62, chronotype: 'balanced',
    lovedGifts: ['warm_ale', 'herb_pouch'], likedGifts: [],
    habit: 'Hütet die Chroniken von Hallstein und beobachtet still das Kommen und Gehen am Platz.',
    eveningPoi: 'campfire_n',
    chainId: 'elder_walk',
  },
  tobin: {
    name: 'Tobin',
    diligence: 70, sociability: 76, curiosity: 64, courage: 60, chronotype: 'balanced',
    lovedGifts: ['warm_ale'], likedGifts: ['artisan_oil'],
    habit: 'Packt überall mit an, wo Holz getragen oder Wasser geschöpft werden muss.',
    eveningPoi: 'campfire_w',
    chainId: 'lumber_cycle',
  },
  lyra: {
    name: 'Lyra Nachtschatten',
    diligence: 86, sociability: 46, curiosity: 90, courage: 70, chronotype: 'night',
    lovedGifts: ['herb_pouch'], likedGifts: ['artisan_oil'],
    habit: 'Destilliert bei Mondschein leuchtende Essenzen im Druiden-Gewächshaus.',
    eveningPoi: 'greenhouse',
    chainId: 'druid_cycle',
  },
  theron: {
    name: 'Theron Eisenfaust',
    diligence: 84, sociability: 52, curiosity: 78, courage: 90, chronotype: 'balanced',
    lovedGifts: ['artisan_oil', 'warm_ale'], likedGifts: ['herb_pouch'],
    habit: 'Musterte schon Dutzende Bestien und beurteilt Reittiere mit geschultem Blick.',
    eveningPoi: 'campfire_e',
    chainId: 'stables_cycle',
  },
  kaelen: {
    name: 'Kaelen der Glutwächter',
    diligence: 82, sociability: 44, curiosity: 84, courage: 86, chronotype: 'night',
    lovedGifts: ['artisan_oil'], likedGifts: ['herb_pouch'],
    habit: 'Wacht über die Runen-Station und lauscht dem fernen Puls des Geflechts.',
    eveningPoi: 'waypoint',
    chainId: 'forge_cycle',
  },
  wren: {
    name: 'Wren',
    diligence: 78, sociability: 58, curiosity: 88, courage: 84, chronotype: 'night',
    lovedGifts: ['warm_ale', 'herb_pouch'], likedGifts: ['artisan_oil'],
    habit: 'Streift am Rand der Mauern entlang, liest Windzeichen und meldet Bram jede Spur.',
    eveningPoi: 'campfire_n',
    chainId: 'scout_cycle',
  },
  varek: {
    name: 'Hauptmann Varek',
    diligence: 88, sociability: 50, curiosity: 66, courage: 96, chronotype: 'early',
    lovedGifts: ['artisan_oil', 'warm_ale'], likedGifts: [],
    habit: 'Studieret Provinzkarten am Schwarzen Brett und plant Expeditionen über die Wendelauen.',
    eveningPoi: 'north_gate',
    chainId: 'guard_cycle',
  },
  elena: {
    name: 'Elena von Hallstein',
    diligence: 80, sociability: 74, curiosity: 92, courage: 64, chronotype: 'balanced',
    lovedGifts: ['herb_pouch'], likedGifts: ['warm_ale'],
    habit: 'Notiert abends am Ratsfeuer die Taten der Bewohner für die Chronik von Hallstein.',
    eveningPoi: 'campfire_n',
    chainId: 'chronicler_cycle',
  },
  aleit: {
    name: 'Aleit',
    diligence: 65, sociability: 68, curiosity: 76, courage: 72, chronotype: 'balanced',
    lovedGifts: ['herb_pouch'], likedGifts: ['warm_ale'],
    habit: 'Hütet stille Erinnerungen an die Tage vor dem Riss des Schleiers.',
    eveningPoi: 'campfire_s',
    chainId: 'elder_walk',
  },
};

const _runtimeOverrides = new Map();

/** Anzeigename eines Bewohners, auch wenn er gerade nicht in der Welt steht. */
export function residentName(npcId) {
  return G.npcs?.get?.(npcId)?.name || NPCS[npcId]?.name || npcId;
}

/** Apply live Admin-Editor personality overrides so edits take effect immediately in-game. */
export function setPersonalityOverride(npcId, data) {
  if (!npcId || !data) return;
  _runtimeOverrides.set(npcId, data);
}

export function getPersonality(npcId) {
  const base = NPC_PERSONALITIES[npcId] || {
    name: npcId,
    diligence: 70, sociability: 65, curiosity: 60, courage: 65, chronotype: 'balanced',
    lovedGifts: ['warm_ale'], likedGifts: ['herb_pouch'],
    habit: 'Geht fleißig dem Tagwerk in Hallstein nach.',
    eveningPoi: 'campfire_s',
    chainId: null,
  };
  const over = _runtimeOverrides.get(npcId);
  if (!over) return base;
  return {
    ...base,
    ...(over.personality || {}),
    habit: over.habit ?? base.habit,
    eveningPoi: over.eveningPoi ?? base.eveningPoi,
    chainId: over.chainId !== undefined ? over.chainId : base.chainId,
    lovedGifts: Array.isArray(over.lovedGifts) ? over.lovedGifts : base.lovedGifts,
    likedGifts: Array.isArray(over.likedGifts) ? over.likedGifts : base.likedGifts,
  };
}

/**
 * Cohesive Multi-Step Profession Task-Chains (Mini-GOAP workflows).
 * Residents execute these steps in logical order, showing "Schritt X/N" on hover,
 * and remember their exact step if interrupted by the player!
 */
export const TASK_CHAINS = {
  forge_cycle: {
    name: 'Schmiede-Durchgang',
    steps: [
      { poi: 'forge_wood',  clip: 'Work', dur: [11, 16], label: 'Heizt Schmelzofen & Blasebalg an',     bark: 'Zuerst braucht die Esse weißglühende Hitze.' },
      { poi: 'anvil',       clip: 'Work', dur: [16, 24], label: 'Schmiedet Klingen am Amboss',           bark: 'Jetzt ist der Stahl weich – saubere Schläge!' },
      { poi: 'weapon_rack', clip: 'Work', dur: [11, 16], label: 'Schärft Schneide am Schleifstein',      bark: 'Noch den letzten Schliff am Stein, dann sitzt die Kante.' },
    ],
  },
  lumber_cycle: {
    name: 'Holzverarbeitung',
    steps: [
      { poi: 'woodpile_sw',          clip: 'Work', dur: [11, 16], label: 'Sichtet & spaltet Rohstämme',      bark: 'Dieses Eichenholz ist trocken und zäh.' },
      { poi: 'building_lumber_mill', clip: 'Work', dur: [14, 20], label: 'Sägt Balken an der Gattersäge',    bark: 'Gerader Schnitt – das gibt solide Dachsparren.' },
      { poi: 'woodpile_sq',          clip: 'Work', dur: [8, 12],  label: 'Liefert Brennholz ans Ratsfeuer',  bark: 'Frische Scheite für den Abend am Feuer!' },
    ],
  },
  mason_cycle: {
    name: 'Steinmetz-Werk',
    steps: [
      { poi: 'notice_board',         clip: 'Idle', dur: [6, 9],   label: 'Prüft Baupläne & Maßlisten',       bark: 'Die Maße für den nächsten Mauerabschnitt stehen.' },
      { poi: 'mason_yard',           clip: 'Work', dur: [12, 18], label: 'Vermisst & prüft Quaderkanten',    bark: 'Kein Haarbreit Spielraum – sonst trägt der Bogen nicht.' },
      { poi: 'building_mason_guild', clip: 'Work', dur: [15, 22], label: 'Behaut Granitblöcke an der Bank',  bark: 'Meißel für Meißel, Stein für die Ewigkeit.' },
    ],
  },
  healer_cycle: {
    name: 'Heilkunst-Pflege',
    steps: [
      { poi: 'well',          clip: 'Work', dur: [6, 9],   label: 'Schöpft klares Quellwasser',              bark: 'Reines Wasser ist die Basis jeder guten Salbe.' },
      { poi: 'herb_garden_e', clip: 'Work', dur: [10, 15], label: 'Pflückt frische Heilkräuter im Beet',     bark: 'Silbermoos und Wundwurz – heute besonders kräftig.' },
      { poi: 'healer_herbs',  clip: 'Work', dur: [10, 14], label: 'Mörsert Wurzeln für Tinkturen',           bark: 'Fein zerrieben entfalten die Blätter ihre ganze Kraft.' },
      { poi: 'healer_hut',    clip: 'Work', dur: [14, 20], label: 'Bereitet Heiltränke am Altar',            bark: 'Die Phiolen sind gefüllt, falls jemand verletzt heimkehrt.' },
    ],
  },
  druid_cycle: {
    name: 'Hain-Pflege',
    steps: [
      { poi: 'well',                     clip: 'Work', dur: [6, 9],   label: 'Holt frisches Gießwasser',       bark: 'Die jungen Triebe verlangen kühles Brunnenwasser.' },
      { poi: 'building_druid_sanctuary', clip: 'Work', dur: [14, 20], label: 'Pflegt Setzlinge im Gewächshaus',bark: 'Unter dem Glasdach atmet die Natur wieder frei.' },
      { poi: 'greenhouse',               clip: 'Work', dur: [11, 16], label: 'Destilliert reine Natur-Essenz', bark: 'Klare Tropfen reiner Essenz – bereit für Hallstein.' },
    ],
  },
  market_cycle: {
    name: 'Handelskontor',
    steps: [
      { poi: 'market_crates', clip: 'Work', dur: [9, 13],  label: 'Prüft Bestand in den Vorratskisten',      bark: 'Die Kisten sind voll – gute Woche für Hallstein.' },
      { poi: 'market_cart',   clip: 'Work', dur: [9, 13],  label: 'Ordnet Waren am Handelskarren',           bark: 'Alles sauber verzurrt für die nächsten Kunden.' },
      { poi: 'market_stall',  clip: 'Work', dur: [16, 24], label: 'Führt den Marktstand',                    bark: 'Feinste Waren aus den Wendelauen und dem Tal!' },
    ],
  },
  tavern_cycle: {
    name: 'Schankdienst',
    steps: [
      { poi: 'market_crates',         clip: 'Work', dur: [7, 11],  label: 'Holt frische Zutaten vom Markt',   bark: 'Knackiges Gemüse und gutes Malz für den Abend.' },
      { poi: 'building_grand_tavern', clip: 'Work', dur: [14, 20], label: 'Zapft Met & richtet den Tresen',   bark: 'Das Fass ist frisch angestochen – herrliches Aroma!' },
      { poi: 'tavern_porch',          clip: 'Idle', dur: [8, 12],  label: 'Begrüßt Gäste auf der Veranda',    bark: 'Kommt rein ans Feuer, der Eintopf duftet schon!' },
    ],
  },
  stables_cycle: {
    name: 'Gestüts-Runde',
    steps: [
      { poi: 'well',                   clip: 'Work', dur: [6, 9],   label: 'Holt Tränkwasser für die Tiere',  bark: 'Frisches Wasser für unsere edlen Rösser.' },
      { poi: 'building_royal_stables', clip: 'Work', dur: [14, 20], label: 'Striegelt & füttert im Gestüt',   bark: 'Ruhig mein Guter, das Fell glänzt schon.' },
      { poi: 'south_pasture',          clip: 'Work', dur: [11, 16], label: 'Prüft Zaun & Weide auf der Koppel',bark: 'Genug Auslauf hält die Hufe stark und schnell.' },
    ],
  },
  guard_cycle: {
    name: 'Wachrunde Nordtor',
    steps: [
      { poi: 'north_gate',    clip: 'Idle', dur: [15, 22], label: 'Sichert das Nordtor',                     bark: 'Die Straße in die Wendelauen liegt ruhig.' },
      { poi: 'gate_patrol_w', clip: 'Idle', dur: [11, 16], label: 'Prüft westliche Torflanke',               bark: 'Kein Schatten schlüpft an dieser Mauer vorbei.' },
      { poi: 'notice_board',  clip: 'Idle', dur: [7, 10],  label: 'Prüft Wachberichte am Brett',             bark: 'Alle Meldungen der Späher sind vermerkt.' },
    ],
  },
  bastion_cycle: {
    name: 'Bastions-Wache',
    steps: [
      { poi: 'building_watch_bastion', clip: 'Idle', dur: [14, 20], label: 'Hält Ausschau an der Bastion',   bark: 'Die Zinnen sind bemannt, die Fackeln brennen.' },
      { poi: 'gate_patrol_w',          clip: 'Idle', dur: [11, 16], label: 'Patrouilliert am Nordtor-West',   bark: 'Schild hoch, Augen offen!' },
      { poi: 'notice_board',           clip: 'Idle', dur: [7, 10],  label: 'Stimmt Befehle mit dem Hauptmann ab', bark: 'Bram kann sich auf unsere Schicht verlassen.' },
    ],
  },
  farm_cycle: {
    name: 'Hof-Tageswerk',
    steps: [
      { poi: 'well',                clip: 'Work', dur: [6, 9],   label: 'Schöpft Wasser für Hof & Vieh',      bark: 'Klares Wasser für Korn und Vieh!' },
      { poi: 'building_ember_farm', clip: 'Work', dur: [14, 20], label: 'Pflegt Acker & Kornkammer',          bark: 'Die Ähren stehen voll im Licht.' },
      { poi: 'farm_paddock',        clip: 'Work', dur: [10, 15], label: 'Versorgt Tiere im Gehege',           bark: 'Satte Tiere, ruhiger Hof.' },
    ],
  },
  plantation_cycle: {
    name: 'Plantagen-Pflege',
    steps: [
      { poi: 'well',                      clip: 'Work', dur: [6, 9],   label: 'Holt Gießwasser vom Brunnen',   bark: 'Die Reben brauchen heute besonders viel Pflege.' },
      { poi: 'building_ember_plantation', clip: 'Work', dur: [14, 20], label: 'Pflegt Beerenhaine & Beete',    bark: 'Süße Beeren und duftende Kräuter für ganz Hallstein.' },
      { poi: 'plantation_trellis',        clip: 'Work', dur: [10, 15], label: 'Schneidet Rebspaliere',         bark: 'Ein sauberer Schnitt verdoppelt die nächste Ernte.' },
    ],
  },
  curious_child: {
    name: 'Entdeckertour',
    steps: [
      { poi: 'anvil',        clip: 'Idle', dur: [8, 12], label: 'Staunt über die Funken der Schmiede',       bark: 'Boah, schau mal wie hoch die Funken fliegen!' },
      { poi: 'market_stall', clip: 'Idle', dur: [7, 11], label: 'Stöbert neugierig am Marktstand',           bark: 'Gibt es heute wieder Honiggebäck?' },
      { poi: 'waypoint',     clip: 'Idle', dur: [7, 11], label: 'Bestaunt das Leuchten der Runen-Station',   bark: 'Hörst du das Summen aus dem Stein?' },
    ],
  },
  elder_walk: {
    name: 'Chronisten-Gang',
    steps: [
      { poi: 'notice_board', clip: 'Idle', dur: [9, 13], label: 'Liest die Aushänge am Schwarzen Brett',     bark: 'Hallstein schreibt jede Woche ein neues Kapitel.' },
      { poi: 'waypoint',     clip: 'Idle', dur: [9, 13], label: 'Studiert die Inschriften der Runen',        bark: 'Alte Zeichen… und doch erwachen sie wieder.' },
      { poi: 'campfire_n',   clip: 'Idle', dur: [12, 16],label: 'Sinniert am Ratsfeuer über vergangene Tage',bark: 'Solange dieses Feuer brennt, bleibt Hallstein standhaft.' },
    ],
  },
  scout_cycle: {
    name: 'Späher-Runde',
    steps: [
      { poi: 'north_gate',   clip: 'Idle', dur: [10, 14], label: 'Stimmt Spurenberichte am Nordtor ab',      bark: 'Die Pfade im Norden tragen frische Fährten.' },
      { poi: 'waypoint',     clip: 'Idle', dur: [8, 12],  label: 'Prüft die Runen-Resonanz am Obelisken',    bark: 'Die Luft flirrt heute ruhig – gutes Zeichen.' },
      { poi: 'notice_board', clip: 'Idle', dur: [8, 12],  label: 'Heftet neue Warnungen ans Schwarze Brett', bark: 'Wer hinauszieht, sollte wissen, was ihn erwartet.' },
    ],
  },
  chronicler_cycle: {
    name: 'Chronik-Aufzeichnung',
    steps: [
      { poi: 'notice_board',   clip: 'Idle', dur: [10, 14], label: 'Sammelt Berichte am Schwarzen Brett',    bark: 'Jeder Name, jede Tat verdient einen Platz in der Chronik.' },
      { poi: 'monument_plaza', clip: 'Idle', dur: [10, 14], label: 'Prüft die Inschriften am Ordensmonument',bark: 'Die alten Verse klingen heute klarer als je zuvor.' },
      { poi: 'campfire_n',     clip: 'Idle', dur: [11, 15], label: 'Lauscht Geschichten am Ratsfeuer',       bark: 'Erzählt mir, was ihr draußen in den Wendelauen gesehen habt!' },
    ],
  },
};
