// Verzeichnis der Questakten. ERZEUGT von „node tools/quest.mjs index“, nicht von Hand ändern.
import { normalize, toQuest } from './compile.js';
import derLetzteBrief from './akten/derLetzteBrief.js';
import wenzelsLampe from './akten/wenzelsLampe.js';

const AKTEN = [derLetzteBrief, wenzelsLampe];

/** Alle Akten, normalisiert (compile.js). */
export const PACKS = AKTEN.map(normalize);
export const PACK_BY_ID = Object.fromEntries(PACKS.map((q) => [q.id, q]));
/** Einträge für QUESTS (data/text/quests.js). */
export const PACK_QUESTS = PACKS.map(toQuest);
