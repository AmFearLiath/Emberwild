// Utility-AI, Daily Schedules, Needs, Professions & Social Simulation for Emberwild Villagers (Meilenstein 3).
// Transforms static NPCs in Emberwatch into autonomous agents with jobs, needs (energy, warmth, hunger, social),
// contextual speech bubbles, NPC-to-NPC conversations, and reactive comments on the player's world healing.
import { G } from '../core/G.js';
import { rules } from '../core/rules.js';
import { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';
import { poiRegistry } from './poiRegistry.js';
import { npcMemory } from './npcMemory.js';
import { npcSocial } from './npcSocial.js';
import { getPersonality, TASK_CHAINS } from './npcProfiles.js';
import { npcDialogue } from './npcDialogueEngine.js';

// Named Points of Interest (POIs) across Emberwatch (town) — calibrated to exact 3D prop positions in town.js
export const TOWN_POIS = {
  anvil:        { x: -22.5,  z: 0.0,   rot: -Math.PI / 2,           useOriginFor: 'aldric', exact: true,  label: 'Schmiede-Amboss (Mitte)',     clip: 'Work' },
  weapon_rack:  { x: -22.6,  z: 2.65,  rot: -Math.PI / 2,           exact: true,  label: 'Schleifstein & Waffenregal',  clip: 'Work' },
  forge_wood:   { x: -22.6,  z: -2.85, rot: -Math.PI / 2,           exact: true,  label: 'Schmelzofen & Blasebalg',     clip: 'Work' },
  market_stall: { x: 14.2,   z: -6.7,  rot: 0.35,                   useOriginFor: 'mirela', exact: true,  label: 'Marktstand',               clip: 'Work' },
  market_cart:  { x: 21.7,   z: -5.5,  rot: 1.43,                   exact: true,  label: 'Handelskarren',            clip: 'Work' },
  market_crates:{ x: 13.8,   z: -9.5,  rot: Math.PI / 2,            exact: true,  label: 'Vorratskisten',            clip: 'Work' },
  mason_yard:   { x: -24.5,  z: -11.5, rot: -2.35,                  exact: true,  label: 'Steinmetz-Werkplatz',      clip: 'Work' },
  greenhouse:   { x: 23.5,   z: -17.5, rot: -1.2,                   exact: true,  label: 'Alchemie-Gewächshaus',     clip: 'Work' },
  tavern_porch: { x: 21.5,   z: -2.5,  rot: -Math.PI / 2,           exact: true,  label: 'Tavernen-Veranda',         clip: 'Idle' },
  healer_hut:   { x: 15.6,   z: -15.6, rot: 0.15,                   useOriginFor: 'oda',    exact: true,  label: 'Heiler-Altar',             clip: 'Work' },
  healer_herbs: { x: 13.8,   z: -16.4, rot: -2.4,                   exact: true,  label: 'Kräutertisch an der Hütte', clip: 'Work' },
  herb_garden_e:{ x: 12.2,   z: -17.2, rot: -Math.PI / 2,           exact: true,  label: 'Kräuterbeet an der Heilerin',         clip: 'Work' },
  herb_garden_w:{ x: -8.7,   z: 7.2,   rot: -Math.PI / 2,           exact: true,  label: 'Blumenwiese West',         clip: 'Work' },
  well:         { x: -23.5,  z: 25.5,  rot: 0,                                exact: true,  label: 'Dorfbrunnen',              clip: 'Work' },
  north_gate:   { x: 3.4,    z: -39.2, rot: -Math.PI / 2 + 0.5,     useOriginFor: 'bram',   exact: true,  label: 'Nordtor-Wachposten',       clip: 'Idle' },
  gate_patrol_w:{ x: -3.4,   z: -38.8, rot: Math.PI / 2 - 0.4,      exact: true,  label: 'Westliche Torwache',       clip: 'Idle' },
  notice_board: { x: 4.3,    z: -14.4, rot: 2.89,                   exact: true,  label: 'Schwarzes Brett',          clip: 'Idle' },
  south_pasture:{ x: 22.0,   z: 22.0,  rot: Math.PI,                exact: true,  label: 'Süd-Weide & Koppel',       clip: 'Work' },
  woodpile_sq:  { x: -3.6,   z: -1.6,  rot: -2.03,                  exact: true,  label: 'Holzplatz am Feuer',       clip: 'Work' },
  woodpile_sw:  { x: -21.5,  z: -27.5,  rot: -Math.PI / 2,           exact: true,  label: 'Holzfällerlager am Sägewerk',  clip: 'Work' },
  waypoint:     { x: 1.5,    z: 12.3,  rot: -0.9,                   exact: true,  label: 'Runen-Station',           clip: 'Idle' },
  campfire_n:   { x: -0.2,   z: -0.4,  rot: 0,                      exact: false, label: 'Lagerfeuer (Nord)',        clip: 'Idle' },
  campfire_w:   { x: -2.5,   z: 2.2,   rot: Math.PI / 2,            exact: false, label: 'Lagerfeuer (West)',        clip: 'Idle' },
  campfire_s:   { x: 0.9,    z: 4.4,   rot: Math.PI + 0.2,          exact: false, label: 'Lagerfeuer (Süd)',         clip: 'Idle' },
  campfire_e:   { x: 2.5,    z: 1.2,   rot: -Math.PI / 2 + 0.3,     exact: false, label: 'Lagerfeuer (Ost)',         clip: 'Idle' },
  rest_house_nw:{ x: -25.0,  z: 21.2,  rot: Math.PI,                exact: true,  label: 'Wohnhaus an der Wohngasse', clip: 'Idle' },
  rest_house_se:{ x: -19.0,  z: 28.6,  rot: 0,       exact: true,  label: 'Wohnhaus am Brunnen', clip: 'Idle' },
  rest_bench_sw:{ x: -11.5,  z: 25.8,  rot: -0.6,                   exact: true,  label: 'Ruhebank Südwest',         clip: 'Idle' },

  // Werkstatt-Stationen der Siedlung (Emberwatch)
  building_lumber_mill:     { x: -24.8, z: -33.2, rot: 2.35,           exact: true,  label: 'Sägewerk-Werkbank',        clip: 'Work' },
  building_mason_guild:     { x: -24.5, z: -11.5, rot: -2.35,          exact: true,  label: 'Steinmetz-Werkbank',       clip: 'Work' },
  building_druid_sanctuary: { x: 22.8,  z: -19.2, rot: 1.15,           exact: true,  label: 'Druiden-Werkbank',         clip: 'Work' },
  building_arcane_forge:    { x: -22.5, z: 0.0,   rot: -Math.PI / 2,   exact: true,  label: 'Schmiede-Werkbank',        clip: 'Work' },
  building_royal_stables:   { x: 28.5,  z: 11.0,  rot: 0,              exact: true,  label: 'Gestüt-Werkbank',          clip: 'Work' },
  building_grand_tavern:    { x: 22.5,  z: -4.0,  rot: Math.PI / 2,    exact: true,  label: 'Tavernen-Tresen',          clip: 'Work' },
  building_watch_bastion:   { x: -11.5, z: -34.0, rot: -1.2,           exact: true,  label: 'Bastion-Wachposten',       clip: 'Work' },
  building_ember_farm:      { x: 26.2,  z: 30.6,  rot: 1.01,           exact: true,  label: 'Kornhof-Feldstation',      clip: 'Work' },
  farm_paddock:             { x: 24.4,  z: 32.8,  rot: 1.35,           exact: true,  label: 'Viehgehege am Gutshof',    clip: 'Work' },
  building_ember_plantation:{ x: 10.0,  z: 30.5,  rot: 0.93,           exact: true,  label: 'Plantage-Gartenstation',   clip: 'Work' },
  plantation_trellis:       { x: 13.8,  z: 29.2,  rot: -0.5,           exact: true,  label: 'Rebspalier & Obsthain',    clip: 'Work' },
  monument_plaza:           { x: 0.0,   z: 21.8,  rot: 0.0,            exact: true,  label: 'Monument des Ordens',      clip: 'Idle' },
};

// Werkstatt-spezifische 3D-Arbeitspläne (Meilenstein 3 & Siedlungsausbau)
// Sobald ein Dorfbewohner oder Bürger einer Werkstatt zugeteilt wird,
// führt er ausschließlich die Aufgaben dieses Fachgebiets aus.
export const BUILDING_WORK_TASKS = {
  arcane_forge: [
    {
      poi: 'anvil',
      clip: 'Work',
      dur: [16, 24],
      taskLabel: 'Schmiedet Werkzeuge & Klingen am Amboss',
      barks: [
        'Glühender Stahl verlangt ruhige Schläge!',
        'Die Esse brennt heiß – genau richtig zum Ausschmieden.',
        'Jeder Schlag formt die Klinge für die Verteidigung der Stadt.',
      ],
    },
    {
      poi: 'weapon_rack',
      clip: 'Work',
      dur: [12, 18],
      taskLabel: 'Schärft Klingen am Schleifstein & prüft das Waffenregal',
      barks: [
        'Die Schneiden sind scharf und gleichmäßig gehärtet.',
        'Am Schleifstein bekommt jede Klinge ihren letzten Schliff.',
      ],
    },
    {
      poi: 'forge_wood',
      clip: 'Work',
      dur: [12, 18],
      taskLabel: 'Bedient Blasebalg & Schmelzofen mit Schmiedekohle',
      barks: [
        'Gleichmäßige Hitze ist das Geheimnis reinen Eisens.',
        'Etwas mehr Luftzufuhr für das Schmelzfeuer.',
      ],
    },
    {
      poi: 'building_arcane_forge',
      clip: 'Work',
      dur: [12, 18],
      taskLabel: 'Arbeitet am Schmelzofen der Runen-Schmiede',
      barks: [
        'Der Schmelzofen läuft auf Hochtouren.',
        'Erstklassiges Erz für unsere Werkzeuge.',
      ],
    },
  ],
  lumber_mill: [
    {
      poi: 'building_lumber_mill',
      clip: 'Work',
      dur: [14, 22],
      taskLabel: 'Sägt Bauholz & Balken an der Gattersäge',
      barks: [
        'Saubere Schnitte für stabile Dächer und Palisaden.',
        'Kräftiges Eichenholz aus den Randwäldern.',
        'Der Zimmermannshof liefert pünktlich jeden Balken!',
      ],
    },
    {
      poi: 'woodpile_sw',
      clip: 'Work',
      dur: [10, 16],
      taskLabel: 'Spaltet Stämme im Holzlager',
      barks: [
        'Ein geübter Hieb spaltet jeden Klotz.',
        'Gutes Holz will sauber gestapelt sein.',
      ],
    },
    {
      poi: 'woodpile_sq',
      clip: 'Work',
      dur: [8, 12],
      taskLabel: 'Schichtet Kamin- & Bauholz am Platz',
      barks: [
        'Trockenes Holz für die Werkstätten bereitstellen.',
        'Die Reserven für den Bau wachsen stetig.',
      ],
    },
    {
      poi: 'well',
      clip: 'Idle',
      dur: [5, 8],
      taskLabel: 'Wäscht Sägemehl am Brunnen ab',
      barks: [
        'Frisches Wasser nach schweißtreibender Arbeit.',
        'Gleich geht es an den nächsten Stamm!',
      ],
    },
  ],
  mason_guild: [
    {
      poi: 'building_mason_guild',
      clip: 'Work',
      dur: [15, 22],
      taskLabel: 'Behaut Quadersteine an der Steinmetz-Bank',
      barks: [
        'Schlag um Schlag entsteht der Schlussstein.',
        'Feste Fundamente schützen die Siedlung vor jedem Sturm.',
        'Massiver Granit – für die Ewigkeit gemeißelt.',
      ],
    },
    {
      poi: 'mason_yard',
      clip: 'Work',
      dur: [10, 15],
      taskLabel: 'Prüft Kanten und Winkelmaße der Steinblöcke',
      barks: [
        'Der Winkel muss auf den Millimeter stimmen.',
        'Guter Mörtel und präzise Quader halten Jahrhunderte.',
      ],
    },
    {
      poi: 'notice_board',
      clip: 'Idle',
      dur: [6, 9],
      taskLabel: 'Prüft Materiallisten und Baupläne',
      barks: [
        'Wir brauchen noch zehn Fuhren Bruchstein für die Wehrmauer.',
        'Die Statik der neuen Gilde steht felsenfest.',
      ],
    },
    {
      poi: 'well',
      clip: 'Idle',
      dur: [5, 8],
      taskLabel: 'Kühlt staubige Hände am Brunnen',
      barks: [
        'Steinmehl trocknet die Kehle aus.',
        'Ein klarer Schluck Quellwasser tut gut.',
      ],
    },
  ],
  druid_sanctuary: [
    {
      poi: 'building_druid_sanctuary',
      clip: 'Work',
      dur: [14, 20],
      taskLabel: 'Pflegt seltene Setzlinge im Gewächshaus',
      barks: [
        'Die Essenz des Lebens fließt durch jede Wurzel.',
        'Sanfte Feuchtigkeit lässt die jungen Keime gedeihen.',
        'Hier drinnen duftet es nach lebendiger Natur.',
      ],
    },
    {
      poi: 'greenhouse',
      clip: 'Work',
      dur: [10, 15],
      taskLabel: 'Destilliert heilsame Natur-Essenzen',
      barks: [
        'Nur ein paar Tropfen Essenz verleihen neue Kraft.',
        'Die heilenden Sporen entfalten ihr volles Aroma.',
      ],
    },
    {
      poi: 'herb_garden_e',
      clip: 'Work',
      dur: [7, 11],
      taskLabel: 'Erntet frische Kräuter im Heilgarten',
      barks: [
        'Sorgsam gepflückt zur besten Tageszeit.',
        'Die Farbenpracht kehrt in unser Tal zurück.',
      ],
    },
    {
      poi: 'healer_herbs',
      clip: 'Work',
      dur: [8, 12],
      taskLabel: 'Zerkleinert Wurzeln für Tinkturen',
      barks: [
        'Frische Heilkräuter für die Essenzen.',
        'Die Lebensenergie ist spürbar.',
      ],
    },
  ],
  royal_stables: [
    {
      poi: 'building_royal_stables',
      clip: 'Work',
      dur: [14, 20],
      taskLabel: 'Versorgt Stallboxen & Striegelzeug am Gestüt',
      barks: [
        'Gutes Futter und saubere Boxen für unsere edlen Tiere.',
        'Ruhig mein Lieber, gleich gibt es frischen Hafer.',
        'Prächtige Reittiere brauchen tägliche Zuwendung.',
      ],
    },
    {
      poi: 'south_pasture',
      clip: 'Work',
      dur: [12, 18],
      taskLabel: 'Führt Zuchttiere auf die Koppel',
      barks: [
        'Auf der Koppel haben sie genug Auslauf und frische Luft.',
        'Kraft und Ausdauer zeichnen diese Zucht aus.',
      ],
    },
    {
      poi: 'well',
      clip: 'Work',
      dur: [6, 9],
      taskLabel: 'Schöpft frisches Tränkwasser für die Koppel',
      barks: [
        'Klares Quellwasser für die Pferdetränke.',
        'Zwei Eimer noch, dann sind alle Tröge gefüllt.',
      ],
    },
    {
      poi: 'market_cart',
      clip: 'Work',
      dur: [7, 11],
      taskLabel: 'Prüft das Geschirr der Zugtiere',
      barks: [
        'Lederriemen und Sättel sitzen perfekt.',
        'Alles bereit für den nächsten Ausritt.',
      ],
    },
  ],
  grand_tavern: [
    {
      poi: 'building_grand_tavern',
      clip: 'Work',
      dur: [14, 22],
      taskLabel: 'Zapft Würzbier & bewirtet Gäste am Tresen',
      barks: [
        'Herzlich willkommen im Goldenen Funken!',
        'Ein kühler Humpen und warmes Brot für jeden Wanderer.',
        'Die Gaststube ist das Herz unserer Siedlung.',
      ],
    },
    {
      poi: 'tavern_porch',
      clip: 'Idle',
      dur: [8, 12],
      taskLabel: 'Begrüßt Ankömmlinge an der Veranda',
      barks: [
        'Tretet ein, ruht eure müden Knochen aus!',
        'Heute haben wir frischen Braten im Ofen.',
      ],
    },
    {
      poi: 'market_crates',
      clip: 'Idle',
      dur: [6, 10],
      taskLabel: 'Kontrolliert Vorratsfässer und Malzsäcke',
      barks: [
        'Zwei Fässer Met und frische Gewürze geliefert.',
        'Die Vorratskammer ist bestens gefüllt.',
      ],
    },
    {
      poi: 'campfire_e',
      clip: 'Idle',
      dur: [7, 11],
      taskLabel: 'Bringt Speisen an die Außentische',
      barks: [
        'Heißer Braten für hungrige Wanderer!',
        'Die Gäste sind bester Laune.',
      ],
    },
  ],
  watch_bastion: [
    {
      poi: 'building_watch_bastion',
      clip: 'Work',
      dur: [14, 22],
      taskLabel: 'Hält Wachposten an der Nordtor-Bastion',
      barks: [
        'Blick frei nach Norden – keine Glutbrut in Sicht.',
        'Die Bastion gibt uns Überblick über die gesamte Ebene.',
        'Auf meinem Posten entgeht mir nichts!',
      ],
    },
    {
      poi: 'north_gate',
      clip: 'Idle',
      dur: [10, 15],
      taskLabel: 'Patrouilliert an den Torpalisaden',
      barks: [
        'Tore verriegelt, Wehrmauern gesichert.',
        'Jeder Reisende wird aufmerksam gemustert.',
      ],
    },
    {
      poi: 'gate_patrol_w',
      clip: 'Idle',
      dur: [8, 12],
      taskLabel: 'Sichert die westliche Wehrmauer',
      barks: [
        'Die Zinnen sind stabil und unbeschädigt.',
        'Ruhiger Dienst, so soll es bleiben.',
      ],
    },
    {
      poi: 'notice_board',
      clip: 'Idle',
      dur: [6, 9],
      taskLabel: 'Prüft Wachberichte am Schwarzen Brett',
      barks: [
        'Wachwechsel eingetragen.',
        'Ruhige Schicht an den Wehrmauern.',
      ],
    },
  ],
  ember_farm: [
    {
      poi: 'building_ember_farm',
      clip: 'Work',
      dur: [14, 22],
      taskLabel: 'Bestellt Furchen & sortiert Getreide an der Farm',
      barks: [
        'Reifes Korn für frisches Brot in ganz Hallstein.',
        'Der Boden dankt uns die sorgsame Bewirtschaftung.',
        'Die Ernte fällt dieses Mal besonders ergiebig aus!',
      ],
    },
    {
      poi: 'south_pasture',
      clip: 'Work',
      dur: [10, 16],
      taskLabel: 'Füttert und pflegt die Hoftiere',
      barks: [
        'Frisches Heu für Schafe, Kühe und Alpakas.',
        'Zufriedene Tiere bedeuten vollen Ertrag.',
      ],
    },
    {
      poi: 'well',
      clip: 'Idle',
      dur: [5, 8],
      taskLabel: 'Trägt Bewässerungseimer zu den Furchen',
      barks: [
        'Genug Wasser für die jungen Halme.',
        'Jeder Tropfen lässt das Feld schneller sprießen.',
      ],
    },
    {
      poi: 'market_crates',
      clip: 'Work',
      dur: [7, 10],
      taskLabel: 'Liefert Erntevorräte am Markt ab',
      barks: [
        'Frisches Korn für die Vorratskammern.',
        'Genug Vorräte für ganz Hallstein!',
      ],
    },
  ],
  ember_plantation: [
    {
      poi: 'building_ember_plantation',
      clip: 'Work',
      dur: [14, 22],
      taskLabel: 'Beschneidet Rebspaliere & Obstbäume der Plantage',
      barks: [
        'Sonnengereifte Beeren und süße Früchte für alle.',
        'Sorgsamer Rebschnitt bringt reiche Erträge im Herbst.',
        'Die jungen Bäume stehen in voller Blüte!',
      ],
    },
    {
      poi: 'herb_garden_e',
      clip: 'Work',
      dur: [10, 15],
      taskLabel: 'Erntet reife Früchte und Küchenkräuter',
      barks: [
        'Vollreife Beeren, süß wie Honig.',
        'Frische Kräuter für die Tavernenküche.',
      ],
    },
    {
      poi: 'well',
      clip: 'Work',
      dur: [6, 9],
      taskLabel: 'Schöpft Gießwasser für die Rebzeilen',
      barks: [
        'Frisches Brunnenwasser hält die Reben saftig.',
        'Noch ein Durchgang, dann haben alle Beete Wasser.',
      ],
    },
    {
      poi: 'market_crates',
      clip: 'Idle',
      dur: [6, 10],
      taskLabel: 'Prüft Obstkisten für den Abtransport',
      barks: [
        'Süße Früchte für ganz Hallstein.',
        'Die Kisten sind vollgepackt.',
      ],
    },
  ],
};

// Role definitions & task pools for every villager in Emberwatch
export const VILLAGER_PROFILES = {
  aldric: {
    jobTitle: 'Meisterschmied',
    icon: '',
    essentialService: true, // stays near forge when player approaches
    workTasks: [
      { poi: 'anvil',        clip: 'Work', dur: [16, 24], taskLabel: 'Schmiedet Klingen am Amboss',        barks: ['Stahl muss glühen, bevor er singt!', 'Noch drei Schläge auf die Schneide…', 'Gutes Eisen aus den alten Minen.'] },
      { poi: 'weapon_rack',  clip: 'Idle', dur: [6, 9],   taskLabel: 'Prüft gehärtete Waffen am Regal',     barks: ['Jede Klinge scharf genug für die Glut.', 'Die Rüstungen am Regal sitzen perfekt.'] },
      { poi: 'anvil',        clip: 'Work', dur: [16, 24], taskLabel: 'Härtet Rüstungsplatten am Amboss',   barks: ['Nichts verlässt meine Esse ungeprüft!', 'Hörst du den Klang des reinen Stahls?'] },
      { poi: 'forge_wood',   clip: 'Idle', dur: [5, 8],   taskLabel: 'Holt Kohle & Brennholz für die Esse', barks: ['Die Esse braucht mehr Glut.', 'Trockenes Holz brennt am heißesten.'] },
    ],
    warmPoi: 'anvil',
    socialPoi: 'campfire_w',
    restPoi: 'rest_house_nw',
  },
  mirela: {
    jobTitle: 'Händlerin & Kuriositäten',
    icon: '',
    essentialService: true,
    workTasks: [
      { poi: 'market_stall',  clip: 'Work', dur: [15, 22], taskLabel: 'Sortiert Waren & Elixiere am Stand', barks: ['Tränke! Schriftrollen! Ehrliches Glück!', 'Frische Vorräte aus den Karawanen!'] },
      { poi: 'market_cart',   clip: 'Idle', dur: [6, 10],  taskLabel: 'Kontrolliert die Handelsladung',     barks: ['Hmm, zwei Kisten fehlen noch auf der Liste…', 'Kostbare Stücke für mutige Wanderer.'] },
      { poi: 'market_stall',  clip: 'Work', dur: [14, 20], taskLabel: 'Präsentiert seltene Artefakte',      barks: ['Schau nur herein, Wanderer!', 'Beste Preise diesseits der Welkfelder!'] },
      { poi: 'market_crates', clip: 'Idle', dur: [5, 9],   taskLabel: 'Zählt Goldmünzen & Vorräte',         barks: ['Die Wirtschaft in Hallstein blüht auf!', 'Jede Münze zählt in diesen Zeiten.'] },
    ],
    warmPoi: 'campfire_e',
    socialPoi: 'campfire_e',
    restPoi: 'rest_house_se',
  },
  oda: {
    jobTitle: 'Kräuterheilerin',
    icon: '',
    essentialService: true,
    workTasks: [
      { poi: 'healer_hut',    clip: 'Work', dur: [14, 20], taskLabel: 'Braut Heiltränke am Kessel',        barks: ['Salbei, Glutwurzel und klares Quellwasser…', 'Möge das Licht deine Wunden schließen.'] },
      { poi: 'herb_garden_e', clip: 'Work', dur: [7, 11],  taskLabel: 'Erntet frische Heilblumen',          barks: ['Wie wunderbar diese Blüten duften!', 'Die Natur schenkt uns neue Kraft.'] },
      { poi: 'healer_hut',    clip: 'Work', dur: [14, 20], taskLabel: 'Hütet die Heilkerzen am Altar',     barks: ['Das heilige Feuer der Hütte wärmt die Seele.'] },
      { poi: 'well',          clip: 'Work', dur: [6, 9],   taskLabel: 'Schöpft reines Quellwasser',         barks: ['Das Wasser im Brunnen wird jeden Tag klarer.'] },
    ],
    warmPoi: 'campfire_n',
    socialPoi: 'campfire_n',
    restPoi: 'healer_hut',
  },
  bram: {
    jobTitle: 'Hauptmann der Wache',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'north_gate',    clip: 'Idle', dur: [14, 20], taskLabel: 'Bewacht das Nordtor von Hallstein', barks: ['Tor ist gesichert. Keine Glutbrut in Sicht.', 'Haltet die Augen auf die Straße gerichtet!'] },
      { poi: 'gate_patrol_w', clip: 'Idle', dur: [7, 11],  taskLabel: 'Inspiziert die westliche Wehrmauer', barks: ['Die Palisaden stehen fest.', 'Ruhige Schicht heute.'] },
      { poi: 'notice_board',  clip: 'Idle', dur: [6, 9],   taskLabel: 'Prüft Wachberichte am Anschlagbrett', barks: ['Neue Spähberichte aus den Wendelauen.', 'Die Straßen werden sicherer.'] },
    ],
    warmPoi: 'campfire_n',
    socialPoi: 'campfire_n',
    restPoi: 'rest_house_nw',
  },
  tobin: {
    jobTitle: 'Hofbauer & Versorger',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'south_pasture', clip: 'Work', dur: [11, 16], taskLabel: 'Versorgt die Tiere & Heulager',      barks: ['Frisches Heu für die Rinder und Pferde!', 'Unsere Tiere sehen kräftig aus.'] },
      { poi: 'well',          clip: 'Work', dur: [7, 11],  taskLabel: 'Trägt Wasser zu den Höfen',          barks: ['Ein guter Schluck aus dem tiefen Brunnen.', 'Arbeit hält die Knochen warm.'] },
      { poi: 'market_crates', clip: 'Work', dur: [7, 10],  taskLabel: 'Liefert Erntevorräte am Markt ab',   barks: ['Tamsin, hier sind die neuen Säcke!', 'Genug Vorräte für die ganze Woche.'] },
    ],
    warmPoi: 'campfire_s',
    socialPoi: 'campfire_s',
    restPoi: 'rest_bench_sw',
  },
  hesk: {
    jobTitle: 'Dorfältester & Chronist',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'campfire_w',    clip: 'Idle', dur: [11, 16], taskLabel: 'Hütet die Chronik am Ratsfeuer',     barks: ['Solange das Feuer brennt, steht Hallstein.', 'Die alten Schriften sprachen von dieser Zeit.'] },
      { poi: 'waypoint',      clip: 'Idle', dur: [7, 11],  taskLabel: 'Studiert die Runen des der Station',   barks: ['Die alten Stationen erwachen wieder zum Leben.', 'Spürst du das Summen im Stein?'] },
      { poi: 'notice_board',  clip: 'Idle', dur: [7, 10],  taskLabel: 'Verfasst Bekanntmachungen für das Dorf', barks: ['Jeder Tag bringt neue Hoffnung ins Tal.'] },
    ],
    warmPoi: 'campfire_w',
    socialPoi: 'campfire_w',
    restPoi: 'rest_bench_sw',
  },
  lys: {
    jobTitle: 'Junge Fährtenleserin',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'herb_garden_w', clip: 'Idle', dur: [7, 11],  taskLabel: 'Spielt bei den Bäumen & Hunden',     barks: ['Schau mal, wie hoch die Birken gewachsen sind!', 'Komm her, kleiner Hund!'] },
      { poi: 'south_pasture', clip: 'Idle', dur: [7, 11],  taskLabel: 'Streichelt die Pferde an der Koppel', barks: ['Das weiße Pferd ist so schnell wie der Wind!', 'Ich will später auch mal ausreiten!'] },
      { poi: 'north_gate',    clip: 'Idle', dur: [6, 9],   taskLabel: 'Späht neugierig durch das Nordtor',  barks: ['Da draußen glitzert das grüne Licht der Haine!', 'Hagen sagt, ich darf bald mit auf Patrouille!'] },
    ],
    warmPoi: 'campfire_s',
    socialPoi: 'campfire_s',
    restPoi: 'rest_house_se',
  },
  wren: {
    jobTitle: 'Kräuterkundige',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'herb_garden_w', clip: 'Work', dur: [9, 14],  taskLabel: 'Pflegt die jungen Birken & Blumen',  barks: ['Selbst in der Glut schlagen die Wurzeln wieder aus.', 'Diese Blüten leuchten sogar im Mondlicht.'] },
      { poi: 'healer_herbs',  clip: 'Work', dur: [8, 12],  taskLabel: 'Hilft Maren beim Trocknen der Kräuter', barks: ['Maren hat mir ein neues Heilrezept gezeigt.'] },
      { poi: 'well',          clip: 'Work', dur: [6, 10],  taskLabel: 'Gießt die Setzlinge am Brunnen',     barks: ['Gut, dass ich wieder sicher in Hallstein bin!'] },
    ],
    warmPoi: 'campfire_s',
    socialPoi: 'campfire_s',
    restPoi: 'rest_bench_sw',
  },
  kael: {
    jobTitle: 'Holzfäller & Zimmermann',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'woodpile_sw',   clip: 'Work', dur: [11, 16], taskLabel: 'Spaltet Bauholz im Holzfällerlager', barks: ['Kräftige Balken für neue Dächer in Hallstein!', 'Hau ruck! Noch ein Stamm!'] },
      { poi: 'woodpile_sq',   clip: 'Work', dur: [9, 13],  taskLabel: 'Schichtet Feuerholz am Dorfplatz auf', barks: ['Damit uns das Ratsfeuer niemals ausgeht.', 'Gutes Eichenholz hält die ganze Nacht.'] },
      { poi: 'forge_wood',    clip: 'Work', dur: [6, 10],  taskLabel: 'Liefert Brennholz an Heddas Schmiede', barks: ['Hier Hedda, frisches Holz für deine Esse!'] },
    ],
    warmPoi: 'campfire_w',
    socialPoi: 'campfire_s',
    restPoi: 'rest_house_nw',
  },
  garrick: {
    jobTitle: 'Stallmeister & Tierhüter',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'south_pasture', clip: 'Work', dur: [12, 18], taskLabel: 'Striegelt & füttert die Reittiere',  barks: ['Ruhig, mein Schimmel… gutes Tier!', 'Die Ställe von Hallstein sind bereit für den Ausritt.'] },
      { poi: 'well',          clip: 'Work', dur: [7, 10],  taskLabel: 'Holt Tränkwasser für die Koppel',    barks: ['Nach einem Ritt durch die Felder brauchen die Pferde frisches Wasser.'] },
      { poi: 'market_cart',   clip: 'Work', dur: [7, 11],  taskLabel: 'Prüft das Geschirr der Zugtiere',    barks: ['Lederriemen und Sättel sitzen perfekt.'] },
    ],
    warmPoi: 'campfire_e',
    socialPoi: 'campfire_e',
    restPoi: 'rest_house_se',
  },
  boran: {
    jobTitle: 'Steinbrecher & Bergmann',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'mason_yard',   clip: 'Work', dur: [14, 20], taskLabel: 'Behaut Quadersteine am Werkplatz', barks: ['Granit und Basalt – das bricht kein Monster!', 'Ein kräftiger Schlag spaltet jeden Block!'] },
      { poi: 'woodpile_sq',  clip: 'Work', dur: [8, 12],  taskLabel: 'Schärft Spitzhacken & Meißel',       barks: ['Scharfes Werkzeug spart die halbe Kraft.'] },
      { poi: 'well',         clip: 'Idle', dur: [5, 8],   taskLabel: 'Kühlt staubige Hände am Brunnen',   barks: ['Steinmehl trocknet die Kehle aus.'] },
    ],
    warmPoi: 'campfire_w',
    socialPoi: 'campfire_w',
    restPoi: 'rest_bench_sw',
  },
  darin: {
    jobTitle: 'Schmiedegeselle',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'forge_wood',   clip: 'Work', dur: [12, 18], taskLabel: 'Bedient den Blasebalg der Esse',    barks: ['Meisterin Hedda zeigt mir das Härten von Glutstahl!', 'Immer schön gleichmäßig Luft zufächeln.'] },
      { poi: 'weapon_rack',  clip: 'Work', dur: [8, 12],  taskLabel: 'Sortiert geschmiedete Rohlinge',    barks: ['Jede Klinge muss perfekt ausbalanciert sein.'] },
      { poi: 'anvil',        clip: 'Idle', dur: [6, 10],  taskLabel: 'Hilft am Amboss bei schweren Schlägen', barks: ['Gemeinsam formen wir die schwersten Panzer!'] },
    ],
    warmPoi: 'anvil',
    socialPoi: 'campfire_w',
    restPoi: 'rest_house_nw',
  },
  elise: {
    jobTitle: 'Schankmaid & Brauerin',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'tavern_porch', clip: 'Idle', dur: [10, 16], taskLabel: 'Begrüßt Gäste an der Taverne',      barks: ['Tretet ein! Ein warmes Mahl wartet auf jeden Wanderer!', 'Der Met ist heute besonders süß!'] },
      { poi: 'campfire_e',   clip: 'Work', dur: [8, 12],  taskLabel: 'Verteilt Essen am Lagerfeuer',      barks: ['Kräftiger Eintopf für müde Knochen.'] },
      { poi: 'market_crates',clip: 'Idle', dur: [6, 10],  taskLabel: 'Prüft Gewürze und Malzsäcke',       barks: ['Mit Zimt und Sternanis schmeckt das Festbier doppelt so gut.'] },
    ],
    warmPoi: 'campfire_e',
    socialPoi: 'campfire_e',
    restPoi: 'rest_house_se',
  },
  voran: {
    jobTitle: 'Meister-Steinmetz & Architekt',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'mason_yard',   clip: 'Work', dur: [15, 22], taskLabel: 'Plant monumentale Gilden-Bauten',  barks: ['Mit echten Schlusssteinen hält dieses Gewölbe Jahrhunderte!', 'Ich habe neue Baupläne gezeichnet.'] },
      { poi: 'waypoint',     clip: 'Idle', dur: [7, 11],  taskLabel: 'Analysiert die Statik der Runen',   barks: ['Das Archiv haben mich fast verschluckt, aber hier baue ich für die Ewigkeit.'] },
      { poi: 'notice_board', clip: 'Idle', dur: [6, 9],   taskLabel: 'Prüft Materiallisten am Aushang',   barks: ['Wir brauchen mehr Werkstein für den nächsten Bauabschnitt.'] },
    ],
    warmPoi: 'campfire_w',
    socialPoi: 'campfire_w',
    restPoi: 'rest_bench_sw',
  },
  lyra: {
    jobTitle: 'Erz-Alchemistin & Botanikerin',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'greenhouse',   clip: 'Work', dur: [14, 20], taskLabel: 'Destilliert seltene Mutagen-Sporen', barks: ['Diese Pilzsporen kreuzen Eigenschaften auf verblüffende Weise!', 'Die Lebenskraft der Haine ist unbezwingbar!'] },
      { poi: 'healer_herbs', clip: 'Work', dur: [8, 12],  taskLabel: 'Zerkleinert Wurzeln für Tinkturen', barks: ['Das Pulver erhöht die Widerstandskraft unserer Zuchttiere.'] },
      { poi: 'well',         clip: 'Idle', dur: [5, 8],   taskLabel: 'Prüft PH-Werte des Brunnenwassers',  barks: ['Kristallklar. Perfekt für alchemistische Ansätze.'] },
    ],
    warmPoi: 'campfire_n',
    socialPoi: 'campfire_n',
    restPoi: 'healer_hut',
  },
  theron: {
    jobTitle: 'Groß-Bestienmeister',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'south_pasture',clip: 'Work', dur: [15, 22], taskLabel: 'Trainiert Zuchttiere auf der Koppel', barks: ['Keine Angst vor ihren Zähnen – Vertrauen ist die stärkste Kette!', 'Diese Schimmel haben Feuer im Blut!'] },
      { poi: 'north_gate',   clip: 'Idle', dur: [7, 11],  taskLabel: 'Beobachtet Spuren vor dem Tor',     barks: ['Wilde Rudel ziehen nach Norden. Unsere Tiere sind sicher verwahrt.'] },
      { poi: 'campfire_e',   clip: 'Idle', dur: [6, 10],  taskLabel: 'Bereitet Frischfutter für Bestien', barks: ['Gutes Futter, treue Gefährten.'] },
    ],
    warmPoi: 'campfire_e',
    socialPoi: 'campfire_e',
    restPoi: 'rest_house_se',
  },
  kaelen: {
    jobTitle: 'Flammen-Akolyth',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'anvil',        clip: 'Work', dur: [14, 20], taskLabel: 'Weiht Waffen mit reinem Runenfeuer', barks: ['Die ewige Flamme verbrennt den Glutfluch!', 'Spürst du die Wärme der alten Orden?'] },
      { poi: 'campfire_w',   clip: 'Idle', dur: [8, 12],  taskLabel: 'Meditiert am Ratsfeuer',            barks: ['Das Feuer stirbt nie, solange ein Funke Glut bewahrt wird.'] },
      { poi: 'waypoint',     clip: 'Idle', dur: [6, 10],  taskLabel: 'Erneuert Schutzkerzen am Station', barks: ['Möge das Licht den Rückweg weisen.'] },
    ],
    warmPoi: 'anvil',
    socialPoi: 'campfire_w',
    restPoi: 'rest_house_nw',
  },
  senna: {
    jobTitle: 'Hain-Hüterin & Sammlerin',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'herb_garden_e', clip: 'Work', dur: [10, 15], taskLabel: 'Sammelt Goldpilze & Waldfarn',       barks: ['Seit die Haine geheilt werden, sprießen überall Heilpflanzen!', 'Die Natur kehrt nach Hallstein zurück.'] },
      { poi: 'waypoint',      clip: 'Idle', dur: [7, 11],  taskLabel: 'Segnet die Setzlinge am Station',   barks: ['Die Kraft der Wildnis fließt wieder durch das Tal.'] },
      { poi: 'herb_garden_w', clip: 'Work', dur: [8, 12],  taskLabel: 'Pflegt die Gold-Ahornbäume',         barks: ['Sieh dir dieses goldene Laub an!'] },
    ],
    warmPoi: 'campfire_n',
    socialPoi: 'campfire_w',
    restPoi: 'healer_hut',
  },
  torin: {
    jobTitle: 'Schildwache der Bastion',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'gate_patrol_w', clip: 'Idle', dur: [12, 18], taskLabel: 'Hält Wache an der Nordtor-Bastion', barks: ['Die neue Bastion macht das Nordtor uneinnehmbar!', 'Für Hallstein und die Wendelauen!'] },
      { poi: 'north_gate',    clip: 'Idle', dur: [9, 14],  taskLabel: 'Patrouilliert mit Hauptmann Hagen am Tor', barks: ['Alles ruhig vor den Toren.', 'Unsere Wehrmauern stehen felsenfest!'] },
      { poi: 'notice_board',  clip: 'Idle', dur: [6, 10],  taskLabel: 'Meldet Wachschicht am Schwarzen Brett', barks: ['Wachwechsel eingetragen.'] },
    ],
    warmPoi: 'campfire_n',
    socialPoi: 'campfire_n',
    restPoi: 'rest_house_nw',
  },
  balin: {
    jobTitle: 'Schankwirt & Braumeister',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'market_crates', clip: 'Work', dur: [12, 18], taskLabel: 'Zapft Würzbier & deckt die Festtafel', barks: ['Kommt heran! Warmes Malzbier und frischer Braten!', 'Im „Goldenen Funken“ wird niemand hungrig!'] },
      { poi: 'campfire_e',    clip: 'Idle', dur: [8, 12],  taskLabel: 'Bringt heißen Eintopf ans Ratsfeuer',  barks: ['Stärkt euch, Freunde! Auf das Wohl von Hallstein!'] },
      { poi: 'well',          clip: 'Work', dur: [6, 10],  taskLabel: 'Holt klares Brauwasser am Brunnen',   barks: ['Mit dem klaren Quellwasser gelingt das beste Bier!'] },
    ],
    warmPoi: 'campfire_e',
    socialPoi: 'campfire_e',
    restPoi: 'rest_house_se',
  },
  gerwin: {
    jobTitle: 'Gutsverwalter & Kornbauer',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'building_ember_farm', clip: 'Work', dur: [14, 22], taskLabel: 'Bestellt Äcker & Furchen am Hof',      barks: ['Der Boden trägt wieder Früchte!', 'Frisches Korn für ganz Hallstein!'] },
      { poi: 'south_pasture',       clip: 'Work', dur: [10, 16], taskLabel: 'Kontrolliert Kornspeicher & Heulager', barks: ['Trockenes Getreide für den Winter eingelagert.', 'Die Ernte fällt prächtig aus!'] },
      { poi: 'well',                clip: 'Idle', dur: [5, 8],   taskLabel: 'Prüft Pflugscharen und Ackergeräte',   barks: ['Gutes Werkzeug ist die halbe Ernte.', 'Das Ratsfeuer riecht nach frischem Brot.'] },
    ],
    warmPoi: 'campfire_s',
    socialPoi: 'campfire_s',
    restPoi: 'rest_bench_sw',
  },
  martha: {
    jobTitle: 'Viehhirtin & Tierpflegerin',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'south_pasture',       clip: 'Work', dur: [12, 18], taskLabel: 'Füttert und bürstet das Weidevieh',    barks: ['Die Tiere fühlen sich endlich wieder sicher hinter unseren Mauern.', 'Gleich gibt es frisches Heu!'] },
      { poi: 'building_ember_farm', clip: 'Work', dur: [10, 15], taskLabel: 'Trägt frische Milch und Wolle ab',     barks: ['Beste Milch und feine Schurwolle für den Markt.', 'Braves Tier!'] },
      { poi: 'well',                clip: 'Work', dur: [6, 9],   taskLabel: 'Säubert Tröge an den Gehegen',         barks: ['Frisches Quellwasser hält das Vieh gesund.', 'Bald ist Feierabend.'] },
    ],
    warmPoi: 'campfire_s',
    socialPoi: 'campfire_s',
    restPoi: 'rest_house_se',
  },
  veda: {
    jobTitle: 'Meister-Pflanzerin & Pomologin',
    icon: '',
    essentialService: false,
    workTasks: [
      { poi: 'building_ember_plantation', clip: 'Work', dur: [14, 22], taskLabel: 'Pflegt Weinstöcke & Obstbäume', barks: ['Frische Früchte und Kräuter für alle!', 'Die Plantage gedeiht prächtig.'] },
      { poi: 'herb_garden_e',             clip: 'Work', dur: [10, 15], taskLabel: 'Erntet sonnengereifte Früchte', barks: ['Süße Trauben und reife Beeren!', 'Jeder Rebstock trägt reichlich Frucht.'] },
      { poi: 'well',                      clip: 'Work', dur: [6, 9],   taskLabel: 'Bindet Reben an den Spalieren hoch', barks: ['Viel Licht und gute Erde für aromatische Früchte.', 'Der Herbst wird ein Fest!'] },
    ],
    warmPoi: 'campfire_n',
    socialPoi: 'campfire_w',
    restPoi: 'rest_house_se',
  },
};

export const TIME_PHASES = [
  { id: 'morning', label: 'Morgen-Schicht',  sub: 'Fleißige Arbeit in den Werkstätten & Gärten', hemiIntensity: 2.15, moonIntensity: 4.1 },
  { id: 'midday',  label: 'Mittags-Markt',   sub: 'Hochbetrieb am Marktplatz, Schmiede & Koppel', hemiIntensity: 2.45, moonIntensity: 4.6 },
  { id: 'evening', label: 'Abend am Feuer',  sub: 'Gesellige Runde & Geschichten am Ratsfeuer',   hemiIntensity: 1.75, moonIntensity: 3.4 },
  { id: 'night',   label: 'Nachtwache',      sub: 'Ruhezeit in den Häusern & Wache am Tor',       hemiIntensity: 1.45, moonIntensity: 2.8 },
];

export class VillageClock {
  constructor() {
    this.phaseIndex = 0;
    this.phaseDuration = rules.tagesabschnitt; // seconds per time-of-day phase (core/rules.js)
    this.phaseTimer = this.phaseDuration;
    this.day = 1;
    this.productionTimer = 45; // Passive town tribute every 45 seconds in town
    this.socialTimer = 14;
    this.totalTributeGold = 0;
  }

  get currentPhase() {
    return TIME_PHASES[this.phaseIndex] || TIME_PHASES[0];
  }

  get isNight() {
    return this.phaseIndex === 3;
  }

  get isDusk() {
    return this.phaseIndex === 2;
  }

  /**
   * Returns exact 24-hour in-game time and formatted string.
   * Phase 0 (morning): 06:00 - 12:00
   * Phase 1 (midday):  12:00 - 18:00
   * Phase 2 (evening): 18:00 - 22:00
   * Phase 3 (night):   22:00 - 06:00
   */
  getTime() {
    const pDur = this.phaseDuration || 95;
    const progress = Math.max(0, Math.min(1, 1 - (this.phaseTimer / pDur)));
    let startHour = 6, hourSpan = 6;
    if (this.phaseIndex === 0) { startHour = 6; hourSpan = 6; }
    else if (this.phaseIndex === 1) { startHour = 12; hourSpan = 6; }
    else if (this.phaseIndex === 2) { startHour = 18; hourSpan = 4; }
    else if (this.phaseIndex === 3) { startHour = 22; hourSpan = 8; }

    const rawHour = (startHour + progress * hourSpan) % 24;
    const h = Math.floor(rawHour);
    const m = Math.floor((rawHour - h) * 60);
    return {
      hour: h,
      minute: m,
      timeStr: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`,
      day: this.day || 1,
      phase: this.currentPhase,
      isNight: this.isNight,
      isDusk: this.isDusk,
      progress,
    };
  }

  setPhase(idOrIdx, announce = true) {
    const oldIdx = this.phaseIndex;
    const idx = typeof idOrIdx === 'number'
      ? idOrIdx % TIME_PHASES.length
      : TIME_PHASES.findIndex((p) => p.id === idOrIdx);
    if (idx < 0) return;

    // Transition from night to morning increments the in-game day
    if (oldIdx === 3 && idx === 0) {
      this.day = (this.day || 1) + 1;
      G.events?.emit?.('clock:day', { day: this.day });
    }

    this.phaseIndex = idx;
    this.phaseTimer = this.phaseDuration || 95;
    const ph = this.currentPhase;

    if (announce && G.world?.id === 'town') {
      G.ui?.toast?.(`${ph.label} (Tag ${this.day}): ${ph.sub}`, 3.0);
    }

    G.events?.emit?.('clock:phase', { phase: ph, day: this.day });

    // Re-evaluate all villager schedules on phase shift
    if (G.npcs?.list) {
      for (const npc of G.npcs.list) {
        if (npc.ai) npc.ai.decisionTimer = 0.2 + Math.random() * 1.5;
      }
    }
  }

  update(dt) {
    if (G.state !== 'playing') return;
    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      this.setPhase((this.phaseIndex + 1) % TIME_PHASES.length, true);
    }

    // Trigger NPC-to-NPC social interactions in town
    if (G.world?.id === 'town' && G.npcs?.list?.length > 2) {
      this.socialTimer -= dt;
      if (this.socialTimer <= 0) {
        this.socialTimer = 14 + Math.random() * 10;
        this._trySocialConversation(G.npcs.list);
      }

      // Passive Town Production from working villagers
      this.productionTimer -= dt;
      if (this.productionTimer <= 0) {
        this.productionTimer = 50;
        const workingCount = G.npcs.list.filter((n) => n.ai && n.ai.state === 'work').length;
        if (workingCount > 0 && G.character) {
          const goldEarned = workingCount * 8 + 10;
          G.character.gold = (G.character.gold || 0) + goldEarned;
          this.totalTributeGold += goldEarned;
          G.ui?.toast?.(`Hallstein-Ertrag: +${goldEarned} Gold durch ${workingCount} arbeitende Dorfbewohner!`, 3.0);
        }
      }
    }
  }

  _trySocialConversation(npcs) {
    for (let i = 0; i < npcs.length; i++) {
      const a = npcs[i];
      if (a.talking || a.moving || a.bark || (a.ai && a.ai.state === 'work' && a.clip === 'Work')) continue;
      for (let j = i + 1; j < npcs.length; j++) {
        const b = npcs[j];
        if (b.talking || b.moving || b.bark || (b.ai && b.ai.state === 'work' && b.clip === 'Work')) continue;
        const d = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
        if (d < 4.2 && d > 0.8) {
          // Inhalt, Klatsch und Beziehungswandel macht die Dialog-Engine (npcDialogueEngine.js)
          if (!npcDialogue.startConversation(a, b)) continue;
          if (a.ai) a.ai.social = Math.min(100, a.ai.social + 28);
          if (b.ai) b.ai.social = Math.min(100, b.ai.social + 28);
          return;
        }
      }
    }
  }
}

export class VillagerAI {
  constructor(npc) {
    this.npc = npc;
    this.profile = VILLAGER_PROFILES[npc.id] || VILLAGER_PROFILES.tobin;
    this.jobTitle = this.profile.jobTitle;
    this.icon = this.profile.icon;

    // 4 Dynamic Needs (0..100, 100 = optimal)
    this.energy = 65 + Math.floor(Math.random() * 35);
    this.warmth = 60 + Math.floor(Math.random() * 35);
    this.hunger = 65 + Math.floor(Math.random() * 30);
    this.social = 55 + Math.floor(Math.random() * 40);

    const workTasks = this.getWorkTasks();
    const freeTask = this._findFirstFreeTask(workTasks);
    const firstTask = freeTask || workTasks[0];
    this.state = 'work'; // 'work' | 'warmth' | 'social' | 'rest'
    this.taskLabel = firstTask ? firstTask.taskLabel : this.jobTitle;
    this.taskIdx = freeTask ? workTasks.indexOf(freeTask) : 0;
    this.decisionTimer = 10 + Math.random() * 10;
    this.targetPoi = firstTask ? TOWN_POIS[firstTask.poi] : null;
    this.targetPoiKey = firstTask ? firstTask.poi : null;
    this.targetCoords = { x: npc.pos.x, z: npc.pos.z, rot: npc.rot };
    this.activeClip = firstTask?.clip || (npc.mode === 'work' ? 'Work' : 'Idle');
    this.personality = getPersonality(npc.id);
    this.activeChain = TASK_CHAINS[this.personality.chainId] || null;
    this.chainStep = 0;
    this._socialTickT = 4 + Math.random() * 8;
    this._observeT = 2 + Math.random() * 4;
    this.atWorkstation = true;
    this._pendingBarks = [];
    this._workedTime = 0;
    if (this.targetPoiKey && this.targetPoi?.exact !== false) {
      poiRegistry.reserve(this.targetPoiKey, npc.id);
    }
  }

  /** Dynamic work tasks: if worker is assigned to a workshop, return that workshop's schedule! */
  getWorkTasks() {
    const sm = G.worldsys?.settlement;
    const bId = sm?.getAssignedBuildingForWorker?.(this.npc.id);
    if (bId && BUILDING_WORK_TASKS[bId] && BUILDING_WORK_TASKS[bId].length > 0) {
      return BUILDING_WORK_TASKS[bId];
    }
    return this.profile.workTasks || [];
  }

  /** Callback when player assigns or unassigns worker at a workshop in real time. */
  onAssignmentChanged(newBuildingId = null) {
    this._workedTime = 0;
    const tasks = this.getWorkTasks();
    if (!tasks || tasks.length === 0) return;
    const freeTask = this._findFirstFreeTask(tasks);
    const task = freeTask || tasks[0];
    this.taskIdx = tasks.indexOf(task);
    const poi = TOWN_POIS[task.poi];
    if (poi) {
      if (this.npc.talking) {
        this.decisionTimer = 0.5;
        return;
      }
      this._goToPoi(poi, task.taskLabel, 'work', task.dur, task.barks, task.clip || poi.clip, task.poi);
    }
  }

  /** Check if a POI workstation is currently occupied or targeted by another NPC. */
  _isPoiOccupied(poiKey, poi) {
    if (!G.npcs?.list || !poi) return false;
    // Check recent obstruction timeout
    if (this._obstructedPois && this._obstructedPois.has(poiKey)) {
      if (Date.now() < this._obstructedPois.get(poiKey)) {
        return true;
      } else {
        this._obstructedPois.delete(poiKey);
      }
    }
    // Shared social circles (e.g. campfires) are allowed to host multiple villagers
    if (poi.exact === false) return false;
    if (!poiRegistry.isFree(poiKey, this.npc.id)) return true;

    for (const other of G.npcs.list) {
      if (other === this.npc) continue;
      // 1. Is another NPC already heading to or assigned to this exact POI key?
      if (other.ai && other.ai.targetPoiKey === poiKey) {
        return true;
      }
      // 2. Is any NPC physically standing right at this exact station (within 1.15m)?
      const d = Math.hypot(other.pos.x - poi.x, other.pos.z - poi.z);
      if (d < 1.15) {
        return true;
      }
    }
    return false;
  }

  /** Find the first task in the list whose POI is not currently occupied. */
  _findFirstFreeTask(tasks) {
    if (!tasks || tasks.length === 0) return null;
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      const poi = TOWN_POIS[t.poi];
      if (poi && !this._isPoiOccupied(t.poi, poi)) {
        return t;
      }
    }
    return tasks[0];
  }

  /** Pick the next free task in rotation, skipping any occupied workstations and prioritizing different stations. */
  _pickNextFreeWorkTask(tasks) {
    const total = tasks.length;
    for (let offset = 1; offset < total; offset++) {
      const idx = (this.taskIdx + offset) % total;
      const t = tasks[idx];
      const poi = TOWN_POIS[t.poi];
      if (poi && !this._isPoiOccupied(t.poi, poi)) {
        return { task: t, idx };
      }
    }
    // If all alternative stations are occupied or only 1 station exists:
    const fallbackIdx = (this.taskIdx + 1) % total;
    return { task: tasks[fallbackIdx], idx: fallbackIdx };
  }

  /** Resolve exact coordinates & rotation for a POI (uses npc.origin for the NPC's own main workstation). */
  _resolvePoiCoords(poi) {
    const n = this.npc;
    if (poi.useOriginFor === n.id && n.origin) {
      return { x: n.origin.x, z: n.origin.z, rot: n.origin.rot, exact: true };
    }
    if (poi.exact !== false) {
      return { x: poi.x, z: poi.z, rot: poi.rot ?? n.rot, exact: true };
    }
    // Slight offset only for shared campfire social circles so villagers don't stack on the same point
    const jx = poi.x + (Math.random() - 0.5) * 0.45;
    const jz = poi.z + (Math.random() - 0.5) * 0.45;
    const rotToFire = Math.atan2(0 - jx, 2 - jz);
    return { x: jx, z: jz, rot: rotToFire, exact: false };
  }

  update(dt, clock) {
    const n = this.npc;
    if (n.talking || n.hold) return;

    // 1. Decay or replenish needs smoothly
    let nearFire = this.insideHouse;
    if (!nearFire) {
      const sources = SETTLEMENT_BALANCE?.ai?.warmthSources || [
        { id: 'plaza_fire', x: 0, z: 2, radius: 6.5 },
        { id: 'west_fire', x: -17, z: 0, radius: 6.0 },
        { id: 'arcane_forge', x: -22.8, z: 0.0, radius: 6.5 },
        { id: 'grand_tavern', x: 22.5, z: -4.0, radius: 6.5 },
      ];
      for (const s of sources) {
        if (Math.hypot(n.pos.x - s.x, n.pos.z - s.z) <= (s.radius || 6.0)) {
          nearFire = true;
          break;
        }
      }
    }
    if (nearFire) {
      const recRate = this.insideHouse
        ? (SETTLEMENT_BALANCE?.ai?.houseRest?.indoorWarmthRecovery ?? 10.0)
        : 6.5;
      this.warmth = Math.min(100, this.warmth + dt * recRate);
    } else {
      this.warmth = Math.max(15, this.warmth - dt * 0.75);
    }

    if (this.state === 'work' && !n.moving) {
      this.energy = Math.max(15, this.energy - dt * (SETTLEMENT_BALANCE?.ai?.drainRates?.workEnergy ?? 0.65));
      const hasFoodStock = (G.settlement?.resources?.food || 0) > 0;
      const minHunger = hasFoodStock
        ? (SETTLEMENT_BALANCE?.ai?.workSustain?.minHungerWithFoodStock ?? 72.0)
        : 15;
      this.hunger = Math.max(minHunger, this.hunger - dt * (SETTLEMENT_BALANCE?.ai?.drainRates?.workHunger ?? 0.55));
      this.social = Math.max(15, this.social - dt * (SETTLEMENT_BALANCE?.ai?.drainRates?.workSocial ?? 0.45));
    } else if (this.state === 'rest' && !n.moving) {
      const energyRec = this.insideHouse
        ? (SETTLEMENT_BALANCE?.ai?.houseRest?.indoorEnergyRecovery ?? 12.0)
        : (SETTLEMENT_BALANCE?.ai?.recoveryRates?.restEnergy ?? 5.5);
      const hungerRec = this.insideHouse
        ? (SETTLEMENT_BALANCE?.ai?.houseRest?.indoorHungerRecovery ?? 6.0)
        : (SETTLEMENT_BALANCE?.ai?.recoveryRates?.restHunger ?? 4.5);
      this.energy = Math.min(100, this.energy + dt * energyRec);
      this.hunger = Math.min(100, this.hunger + dt * hungerRec);
    } else if (this.state === 'social' && !n.moving) {
      this.social = Math.min(100, this.social + dt * (SETTLEMENT_BALANCE?.ai?.recoveryRates?.socialSocial ?? 5.0));
      this.hunger = Math.min(100, this.hunger + dt * (SETTLEMENT_BALANCE?.ai?.recoveryRates?.socialHunger ?? 3.5));
    }

    // 1b. Living Minds: observe nearby player, contextual response barks & 2-NPC ping-pong chats
    this._observeT = (this._observeT || 0) - dt;
    if (this._observeT <= 0) {
      this._observeT = 3.5 + Math.random() * 2.5;
      const pNear = G.player && Math.hypot(G.player.pos.x - n.pos.x, G.player.pos.z - n.pos.z) < 9.5;
      if (pNear && !this.insideHouse) {
        npcMemory.observePlayer(n);
        const bark = npcDialogue.pickContextualBark(n);
        if (bark) n.say(bark.text, 4.2, bark.tone);
      }
    }

    this._socialTickT = (this._socialTickT || 0) - dt;
    if (this._socialTickT <= 0) {
      this._socialTickT = 9 + Math.random() * 9;
      if (!n.moving && !n.talking && !n.bark && (this.state === 'social' || this.state === 'warmth' || this.state === 'rest')) {
        const list = G.npcs?.list || [];
        let partner = null;
        let bestD = 4.8;
        for (const other of list) {
          if (other === n || !other.ai || other.moving || other.talking || other.bark) continue;
          const d = Math.hypot(other.pos.x - n.pos.x, other.pos.z - n.pos.z);
          if (d < bestD) { bestD = d; partner = other; }
        }
        if (partner) npcDialogue.startConversation(n, partner);
      }
    }

    // 2. If essential service NPC (Aldric, Mirela, Oda) and the player walks close to their shop, return to main post immediately!
    const p = G.player;
    if (this.profile.essentialService && p && n.origin) {
      const playerDistToShop = Math.hypot(p.pos.x - n.origin.x, p.pos.z - n.origin.z);
      const npcDistToShop = Math.hypot(n.pos.x - n.origin.x, n.pos.z - n.origin.z);
      const workTasks = this.getWorkTasks();
      const mainTask = workTasks[0];
      if (mainTask) {
        const mainPoi = TOWN_POIS[mainTask.poi];
        if (mainPoi && playerDistToShop < 7.5 && npcDistToShop > 0.8 && (this.targetPoi !== mainPoi || !n.moving)) {
          this.taskIdx = 0;
          this._goToPoi(mainPoi, mainTask.taskLabel, 'work', mainTask.dur, mainTask.barks, mainTask.clip, mainTask.poi);
          return;
        }
      }
    }

    // 3. If the NPC stopped moving before reaching its workstation (e.g. interrupted by dialogue or player collision),
    // resume walking to the target workstation after a brief delay so they never work in empty space or freeze in an infinite loop!
    if (!n.moving && !this.atWorkstation && this.targetCoords) {
      const distToTarget = Math.hypot(n.pos.x - this.targetCoords.x, n.pos.z - this.targetCoords.z);
      const arrivalTolerance = (this.targetCoords.exact === false) ? 0.75 : 0.35;
      if (distToTarget > arrivalTolerance) {
        this._retryDockT = (this._retryDockT || 0) + dt;
        if (this._retryDockT > 0.6) {
          this._retryDockT = 0;
          this._walkAndDock(this.targetCoords, this.activeClip, this._pendingBarks);
        }
        return;
      } else {
        this._retryDockT = 0;
        this._dockAtStation(this.targetCoords, this.activeClip, this._pendingBarks);
      }
    } else {
      this._retryDockT = 0;
    }

    // 4. Overcrowding check: If another NPC is standing right at my workstation, yield smoothly and pick a free task!
    if (!n.moving && this.atWorkstation && this.targetPoi?.exact !== false && !this.profile.essentialService) {
      if (G.npcs?.list) {
        for (const other of G.npcs.list) {
          if (other === n) continue;
          const dist = Math.hypot(other.pos.x - n.pos.x, other.pos.z - n.pos.z);
          if (dist < 0.95 && !other.moving) {
            this.decisionTimer = SETTLEMENT_BALANCE?.timing?.overcrowdingYieldTime ?? 0.2;
            break;
          }
        }
      }
    }

    // 5. Utility-AI Decision Timer
    if (!n.moving) {
      if (this.state === 'work' && this.atWorkstation) {
        this._workedTime = (this._workedTime || 0) + dt;
      } else {
        this._workedTime = 0;
      }
      this.decisionTimer -= dt;
      if (this.decisionTimer <= 0) {
        const minWorkTime = SETTLEMENT_BALANCE?.xp?.workStepMinTime ?? 6.0;
        if (this.state === 'work' && this.atWorkstation && (this._workedTime || 0) >= minWorkTime) {
          this._onWorkStepCompleted();
        }
        this._workedTime = 0;
        this._pickNextUtilityAction(clock);
      }
    }
  }

  _onWorkStepCompleted() {
    const sm = G.worldsys?.settlement;
    if (!sm) return;
    const bId = sm.getAssignedBuildingForWorker?.(this.npc.id);
    if (!bId) return;

    const xpAmount = SETTLEMENT_BALANCE?.xp?.workStepGain ?? 5;
    sm.addWorkerXp(this.npc.id, xpAmount, bId);

    if (G.world?.id === 'town' && G.fx?.damageNumber) {
      const y = (this.npc.root?.position?.y ?? 0) + 2.15;
      G.fx.damageNumber(this.npc.pos.x, y, this.npc.pos.z, 0, {
        text: `+${xpAmount} XP`,
        force: true,
        heal: true,
      });
    }
  }

  _pickNextUtilityAction(clock) {
    // Special Priority: If this worker is crafting a Masterpiece trial, stay focused on the main workbench!
    const sm = G.worldsys?.settlement;
    const bId = sm?.getAssignedBuildingForWorker?.(this.npc.id);
    const prog = bId && sm?.getWorkerProgress?.(this.npc.id, bId);
    if (prog && prog.masterpieceStatus === 'crafting') {
      const workTasks = this.getWorkTasks();
      const mainTask = workTasks[0];
      if (mainTask) {
        const mainPoi = TOWN_POIS[mainTask.poi];
        if (mainPoi) {
          const pct = Math.round((prog.masterpieceProgress || 0) * 100);
          const remSec = Math.round(prog.masterpieceTimer || 0);
          const taskLabel = `Arbeitet am Meisterstück (${pct}% · noch ${remSec}s)`;
          const barks = [
            'Dieses Meisterstück verlangt vollkommene Hingabe…',
            'Jeder Arbeitsschritt muss perfekt sitzen!',
            'Bald ist das Meisterwerk für Hallstein vollendet!',
          ];
          this._barkKind = 'masterpiece';
          this._goToPoi(mainPoi, taskLabel, 'work', [12, 18], barks, 'Work', mainTask.poi);
          if (G.fx?.burst) {
            G.fx.burst('magic', this.npc.pos.x, 1.1, this.npc.pos.z, { count: 6, scale: 0.5 });
          }
          return;
        }
      }
    }

    const phase = clock ? clock.currentPhase.id : 'morning';
    const thresholds = SETTLEMENT_BALANCE?.ai?.needThresholds || { warmth: 68, social: 64, rest: 72 };
    const pers = this.personality || getPersonality(this.npc.id);
    const weather = G.weather?.current || G.worldsys?.weather?.current || 'clear';
    const badWeather = weather === 'rain' || weather === 'storm';

    // Personality & Chronotype Utility Modifiers (Zero-LLM emergent individuality!)
    const dilMul = 0.78 + (pers.diligence / 100) * 0.45;
    const socMul = 0.72 + (pers.sociability / 100) * 0.55;
    const chronoWork = (pers.chronotype === 'early' && phase === 'morning') ? 16
      : (pers.chronotype === 'night' && (phase === 'evening' || phase === 'night')) ? 18
      : 0;
    const weatherWarmBonus = badWeather && pers.courage < 75 ? 24 : 0;
    // Wachen arbeiten auch nachts; Frühaufsteher werden abends müde, Nachteulen schlafen morgens länger
    const nightShift = ['guard_cycle', 'bastion_cycle', 'scout_cycle'].includes(pers.chainId) || this.npc.id === 'bram';
    const sleepyBonus = (pers.chronotype === 'early' && (phase === 'evening' || phase === 'night')) ? 22
      : (pers.chronotype === 'night' && phase === 'morning') ? 26
      : 0;

    // Score each Utility action based on Needs + Time of Day + Personality + Weather
    const warmthScore = (100 - this.warmth) * 1.25 + (phase === 'evening' ? 24 : 0) + weatherWarmBonus;
    const socialScore = (100 - this.social) * 1.15 * socMul + (phase === 'evening' ? 38 * socMul : 0);
    const restScore   = (100 - this.energy) * 1.2 + (phase === 'night' && pers.chronotype !== 'night' && !nightShift ? 46 : 0) + sleepyBonus;
    const workScore   = ((phase === 'morning' || phase === 'midday') ? 74 : (nightShift ? 72 : 42)) * dilMul + chronoWork - (pers.chronotype === 'night' && phase === 'morning' ? 14 : 0);

    if (warmthScore > thresholds.warmth && warmthScore >= socialScore && warmthScore >= restScore) {
      const poi = TOWN_POIS[this.profile.warmPoi] || TOWN_POIS.campfire_w;
      const clip = (this.npc.id === 'aldric' && this.profile.warmPoi === 'anvil') ? 'Work' : 'Idle';
      this._barkKind = 'warmth';
      this._goToPoi(poi, badWeather ? 'Sucht Schutz & Wärme am Feuer' : 'Wärmt sich am Feuer auf', 'warmth', [9, 14], [
        'Ah, die Wärme des Feuers tut gut.',
        'Draußen treibt der Wind, aber hier am Feuer ist es behaglich.',
      ], clip, this.profile.warmPoi);
      return;
    }

    if (socialScore > thresholds.social && socialScore >= restScore && socialScore >= workScore) {
      const prefSoc = (phase === 'evening' && pers.eveningPoi && TOWN_POIS[pers.eveningPoi]) ? pers.eveningPoi : (this.profile.socialPoi || 'campfire_s');
      const poi = TOWN_POIS[prefSoc] || TOWN_POIS.campfire_s;
      this._barkKind = 'social';
      this._goToPoi(poi, 'Stärkt sich & plaudert in Gesellschaft', 'social', [11, 16], [
        'Ein warmer Eintopf am Ratsfeuer gibt neue Kraft!',
        'Schön, dass wir alle in Hallstein zusammenhalten.',
      ], 'Idle', prefSoc);
      return;
    }

    if (restScore > thresholds.rest && restScore >= workScore) {
      const poi = TOWN_POIS[this.profile.restPoi] || TOWN_POIS.rest_bench_sw;
      this._barkKind = 'rest';
      this._goToPoi(poi, phase === 'night' ? 'Schläft im Wohnhaus' : 'Ruht sich kurz von der Arbeit aus', 'rest', phase === 'night' ? [22, 34] : [10, 15], [
        'Nur einen Moment die Beine ausruhen…',
        'Gleich geht es mit frischer Kraft weiter.',
      ], 'Idle', this.profile.restPoi);
      return;
    }

    // Cohesive Multi-Step Profession Task-Chain (Mini-GOAP Workflow)
    if (this.activeChain && Array.isArray(this.activeChain.steps) && this.activeChain.steps.length > 0 && !bId) {
      const steps = this.activeChain.steps;
      for (let attempt = 0; attempt < steps.length; attempt++) {
        const idx = (this.chainStep + attempt) % steps.length;
        const step = steps[idx];
        const poi = TOWN_POIS[step.poi];
        if (!poi) continue;
        if (poi.exact !== false && this._isPoiOccupied(step.poi, poi)) continue;
        this.chainStep = (idx + 1) % steps.length;
        const stepLabel = `Schritt ${idx + 1}/${steps.length} · ${step.label}`;
        this._goToPoi(poi, stepLabel, 'work', step.dur || [12, 18], step.bark ? [step.bark] : [], step.clip || poi.clip, step.poi);
        return;
      }
    }

    // Default: Pick the next free work task in rotation (for assigned workshop workers or fallback)!
    const workTasks = this.getWorkTasks();
    if (!workTasks || workTasks.length === 0) {
      this.decisionTimer = 8;
      return;
    }
    const { task, idx } = this._pickNextFreeWorkTask(workTasks);
    this.taskIdx = idx;
    const poi = TOWN_POIS[task.poi];
    if (poi) {
      const stepLabel = workTasks.length > 1 ? `Schritt ${idx + 1}/${workTasks.length} · ${task.taskLabel}` : task.taskLabel;
      this._goToPoi(poi, stepLabel, 'work', task.dur, task.barks, task.clip || poi.clip, task.poi);
    } else {
      this.decisionTimer = 8;
    }
  }

  _goToPoi(poi, label, state, durRange = [10, 16], barks = [], overrideClip = null, poiKey = null) {
    if (this.insideHouse) {
      this.insideHouse = false;
      if (this.npc.root) this.npc.root.visible = true;
    }
    this.state = state;
    this.taskLabel = label;
    this.targetPoi = poi;
    this.targetPoiKey = poiKey || (poi ? Object.keys(TOWN_POIS).find((k) => TOWN_POIS[k] === poi) : null);
    if (this.targetPoiKey && poi?.exact !== false) {
      poiRegistry.reserve(this.targetPoiKey, this.npc.id);
    } else {
      poiRegistry.release(this.npc.id);
    }
    this._workedTime = 0;
    const dur = durRange[0] + Math.random() * (durRange[1] - durRange[0]);
    this.decisionTimer = dur;

    const coords = this._resolvePoiCoords(poi);
    this.targetCoords = coords;
    const desiredClip = overrideClip || poi.clip || 'Idle';
    this.activeClip = desiredClip;
    this._pendingBarks = barks;

    const n = this.npc;
    const dist = Math.hypot(n.pos.x - coords.x, n.pos.z - coords.z);

    const arrivalTolerance = (coords.exact === false) ? 0.75 : 0.35;

    if (dist > arrivalTolerance) {
      this.atWorkstation = false;
      this._walkAndDock(coords, desiredClip, barks);
    } else {
      if (coords.exact === false) {
        n.targetRot = coords.rot + (Math.random() - 0.5) * 0.4;
      }
      this._dockAtStation(coords, desiredClip, barks);
    }
  }

  _walkAndDock(coords, desiredClip, barks = []) {
    const n = this.npc;
    this.atWorkstation = false;
    n.walkTo(coords.x, coords.z, { exact: coords.exact }).then((arrived) => {
      if (n.talking || n.hold) return;
      if (!arrived) {
        this._handleWalkFailed(coords, desiredClip);
        return;
      }
      this._walkFailCount = 0;
      this._dockAtStation(coords, desiredClip, barks);
    });
  }

  _handleWalkFailed(coords, desiredClip) {
    this._walkFailCount = (this._walkFailCount || 0) + 1;
    if (this._walkFailCount >= 2) {
      if (this.targetPoiKey) {
        if (!this._obstructedPois) this._obstructedPois = new Map();
        this._obstructedPois.set(this.targetPoiKey, Date.now() + 15000);
      }
      this._walkFailCount = 0;
      this.atWorkstation = true;
      this.decisionTimer = 3.0;
      this.activeClip = 'Idle';
      this.npc.play('Idle', 0.25);
      return;
    }
    this.atWorkstation = true;
    this.decisionTimer = 2.0;
    this.activeClip = 'Idle';
    this.npc.play('Idle', 0.25);
  }

  resumeAfterInterrupt() {
    const n = this.npc;
    n.talking = false;
    n.hold = false;
    this._walkFailCount = 0;
    if (this.targetCoords) {
      const d = Math.hypot(n.pos.x - this.targetCoords.x, n.pos.z - this.targetCoords.z);
      if (d > 0.4) {
        this.atWorkstation = false;
        this.decisionTimer = 0.5;
      } else {
        this._dockAtStation(this.targetCoords, this.activeClip, this._pendingBarks);
        this.decisionTimer = Math.max(3.0, this.decisionTimer);
      }
    } else {
      this.atWorkstation = true;
      this.decisionTimer = 1.0;
      n.play('Idle', 0.25);
    }
  }

  _dockAtStation(coords, desiredClip, barks = []) {
    const n = this.npc;
    this._workedTime = 0;
    // Snap precisely onto the workstation coordinates and align orientation
    n.pos.x = coords.x;
    n.pos.z = coords.z;
    n.targetRot = coords.rot ?? n.rot;
    n.home.rot = coords.rot ?? n.rot;
    n.sync();
    this.atWorkstation = true;

    // Check if resting inside a dwelling / house: despawn / hide mesh indoors
    const isHouse = this.targetPoiKey === 'rest_house_nw' || this.targetPoiKey === 'rest_house_se' || (typeof this.targetPoiKey === 'string' && this.targetPoiKey.startsWith('rest_house'));
    if (isHouse && this.state === 'rest') {
      this.insideHouse = true;
      if (n.root) n.root.visible = false;
      this.taskLabel = 'Ruht sich im Wohnhaus aus';
    } else if (this.insideHouse) {
      this.insideHouse = false;
      if (n.root) n.root.visible = true;
    }

    // Safety guard: Aldric's 'Work' clip is an anvil-hammering animation — only play it when he stands at his anvil!
    let clip = desiredClip && n.actions[desiredClip] ? desiredClip : 'Idle';
    if (n.id === 'aldric' && clip === 'Work' && n.origin) {
      const distToAnvil = Math.hypot(n.pos.x - n.origin.x, n.pos.z - n.origin.z);
      if (distToAnvil > 0.65) clip = 'Idle';
    }
    this.activeClip = clip;
    n.play(clip, 0.25);

    // Satz zur Ankunft: Textbestand (npc_lines.work/needs) und die Sätze der Aufgabe, ohne Wiederholung
    const kind = this._barkKind || this.state;
    this._barkKind = null;
    if (!n.bark && !this.insideHouse && Math.random() < (kind === 'work' ? 0.55 : 0.65)) {
      const line = npcDialogue.pickWorkBark(n, barks, kind);
      if (line) n.say(line, SETTLEMENT_BALANCE?.timing?.barkCooldown ?? 3.8);
    }
  }

  /** Command all villagers to gather around the campfire for a town meeting / feast. */
  gatherAtCampfire() {
    const spots = [TOWN_POIS.campfire_n, TOWN_POIS.campfire_e, TOWN_POIS.campfire_s, TOWN_POIS.campfire_w];
    const spot = spots[Math.floor(Math.random() * spots.length)];
    this.energy = 100;
    this.warmth = 100;
    this.hunger = 100;
    this.social = 100;
    this._barkKind = 'gather';
    this._goToPoi(spot, 'Feiert beim Ratsfeuer-Treffen', 'social', [18, 25], [
      'Lang lebe Hallstein!',
      'Auf das Licht und die wiedererwachte Wildnis!',
    ], 'Idle');
  }
}