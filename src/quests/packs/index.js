// Verzeichnis der Questakten. ERZEUGT von „node tools/quest.mjs index“, nicht von Hand ändern.
import { normalize, toQuest } from './compile.js';
import abendwacheAmTor from './akten/abendwacheAmTor.js';
import dasKalteFeuer from './akten/dasKalteFeuer.js';
import derLetzteBrief from './akten/derLetzteBrief.js';
import dieErsteJagd from './akten/dieErsteJagd.js';
import dieSchmiedemarke from './akten/dieSchmiedemarke.js';
import gefluesterInDerProvinz from './akten/gefluesterInDerProvinz.js';
import glanzDesSchankwirts from './akten/glanzDesSchankwirts.js';
import glutImStall from './akten/glutImStall.js';
import kaelsSpuren from './akten/kaelsSpuren.js';
import schattenImSchankhaus from './akten/schattenImSchankhaus.js';
import verlorenesBuendel from './akten/verlorenesBuendel.js';
import wenzelsLampe from './akten/wenzelsLampe.js';

const AKTEN = [abendwacheAmTor, dasKalteFeuer, derLetzteBrief, dieErsteJagd, dieSchmiedemarke, gefluesterInDerProvinz, glanzDesSchankwirts, glutImStall, kaelsSpuren, schattenImSchankhaus, verlorenesBuendel, wenzelsLampe];

/** Alle Akten, normalisiert (compile.js). */
export const PACKS = AKTEN.map(normalize);
export const PACK_BY_ID = Object.fromEntries(PACKS.map((q) => [q.id, q]));
/** Einträge für QUESTS (data/text/quests.js). */
export const PACK_QUESTS = PACKS.map(toQuest);
