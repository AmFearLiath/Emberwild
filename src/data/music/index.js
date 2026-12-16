// Die mitgelieferte Musik und wo sie spielt. Änderungen aus dem Audio-Studio liegen darüber (audio/score/library.js).
import { ORTE } from './orte.js';
import { TIEFEN } from './tiefen.js';
import { KAMPF, SIGNALE } from './kampf.js';
import { TESTSONG } from './vaelith-test.js';
import { STIMMUNGEN } from './stimmungen.js';
import { VIELFALT } from './vielfalt.js';

export const DEFS = [...ORTE, ...TIEFEN, ...KAMPF, ...SIGNALE, TESTSONG, ...STIMMUNGEN, ...VIELFALT];

// Orte der Reihe nach: id (Gebiet, provinz:Landschaft, boss:Boss, signal:Anlass), songs am Tag, night bei Nacht (leer = wie am Tag),
// fight eigener Kampfsong (sonst steigern sich die Schichten des laufenden), pause Stille zwischen zwei Songs in Sekunden
const o = (group, id, title, songs, night = [], x = {}) => ({ group, id, title, songs, night, ...x });
const kurz = { pause: 0 };
const LANDSCHAFT = [
  ['ember_woods', 'Glutwälder', ['wege', 'nebelpfad']], ['dark_forest', 'Dunkler Wald', ['nebelpfad', 'schatten']], ['whispering_groves', 'Flüsterhaine', ['wendelauen', 'nebelpfad', 'runenkreis']], ['barren_crags', 'Karge Klippen', ['wege', 'frost']],
  ['scorched_wastes', 'Verbrannte Öde', ['wege', 'station']], ['cinder_tundra', 'Aschtundra', ['frost']], ['frost_peaks', 'Frostgipfel', ['frost']], ['iron_taiga', 'Eisentaiga', ['frost', 'wege']],
  ['blight_fen', 'Faulfenn', ['nebelpfad', 'traumnetz']], ['moss_fens', 'Moosfenn', ['nebelpfad', 'wendelauen']], ['coastal_waters', 'Küste', ['wege', 'wendelauen', 'stillwasser']], ['grey_steppes', 'Graue Steppe', ['wege', 'regenbogen']],
];
export const PLACES = [
  o('Rahmen', 'title', 'Titelbild', ['geflecht'], [], { pause: 4 }),
  o('Rahmen', 'ending', 'Abspann', ['wasbleibt'], [], kurz),
  o('Wendelauen', 'town', 'Hallstein', ['hallstein', 'lampen'], ['lampen', 'heimweh'], { pause: 30 }),
  o('Wendelauen', 'greyfields', 'Wendelauen', ['wendelauen', 'nebelpfad', 'kiesel'], ['tau']),
  o('Wendelauen', 'hallgrub', 'Hallgrub', ['nebelpfad', 'wendelauen'], ['tau']),
  o('Wendelauen', 'klause', 'Klause', ['tau', 'moosbank'], ['tau', 'wiegenlied'], { pause: 40 }),
  o('Wendelauen', 'welkmoor', 'Welkmoor', ['nebelpfad']),
  o('Wendelauen', 'rabenklamm', 'Rabenklamm', ['nebelpfad', 'frost'], ['tau']),
  o('Wendelauen', 'huegelgraeber', 'Hügelgräber', ['nebelpfad', 'nebelorakel'], ['archiv']),
  o('Wendelauen', 'stillfurt', 'Stillfurt', ['lampen', 'nebelpfad'], ['station']),
  o('Wendelauen', 'stromschlund', 'Stromschlund', ['station', 'nebelpfad'], ['station'], { pause: 35 }),
  o('Tiefen', 'belltower', 'Klangturm', ['laeutwerk'], [], { pause: 15 }),
  o('Tiefen', 'catacombs', 'Versunkenes Archiv', ['archiv'], [], { pause: 20 }),
  o('Tiefen', 'cistern', 'Zisterne', ['archiv', 'brunnen'], [], { pause: 10 }),
  o('Tiefen', 'hollow', 'Glutschächte', ['glut'], [], { pause: 15 }),
  o('Tiefen', 'ashthrone', 'Stille Station', ['station'], [], { pause: 15 }),
  o('Tiefen', 'uldrun', 'Kristallhalle von Uldrun', ['kristall'], [], { pause: 20 }),
  o('Tiefen', 'rift', 'Der Riss', ['naht', 'risssingt'], [], { pause: 5 }),
  o('Provinzen', 'province', 'Provinz, allgemein', ['wege', 'wendelauen'], ['tau']),
  ...LANDSCHAFT.map(([id, title, songs]) => o('Provinzen', `provinz:${id}`, title, songs, ['tau'])),
  o('Kämpfe', 'boss', 'Große Gegner, allgemein', ['zaehne'], [], kurz),
  o('Kämpfe', 'boss:bellWarden', 'Corvin Thale, der Fadenzieher', ['fadenzieher'], [], kurz),
  o('Kämpfe', 'boss:motherDrowned', 'Nereth, die Flutwächterin', ['letztekerze'], [], kurz),
  o('Kämpfe', 'boss:varkhul', 'Solvar, der Schwellenrichter', ['letzterton'], [], kurz),
  o('Kämpfe', 'boss:ormrath', 'Ormrath', ['stromfresser'], [], kurz),
  o('Signale', 'signal:boss_intro', 'Boss erscheint', ['ruf-boss'], [], kurz),
  o('Signale', 'signal:boss_defeated', 'Boss besiegt', ['ruf-sieg'], [], kurz),
  o('Signale', 'signal:death', 'Held gefallen', ['ruf-tod'], [], kurz),
  o('Signale', 'signal:quest', 'Geschichte abgeschlossen', ['ruf-quest'], [], kurz),
  o('Signale', 'signal:difficulty', 'Neuer Schwierigkeitsgrad', ['ruf-schwere'], [], kurz),
];