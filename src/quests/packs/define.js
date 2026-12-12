// Questakten: eine Quest = eine Datei in src/quests/packs/akten/, reine Daten. Regeln und alle Felder:
// documents/questsystem/QUEST_HANDBUCH.md. Prüfen: node tools/quest.mjs pruefe
//
//   import { defineQuest, L } from '../define.js';
//   export default defineQuest({ id, kind, title: L('Deutsch', 'English'), … , steps: [ … ] });

/** Text in beiden Sprachen des Spiels. */
export const L = (de, en) => ({ de, en });

/** Kennzeichnet eine Questakte; die Auswertung macht compile.js. */
export const defineQuest = (q) => q;
