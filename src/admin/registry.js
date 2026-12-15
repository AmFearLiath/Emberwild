// Verzeichnis der Verwaltung: Hier steht, was es gibt, wie es heißt und wo es eingeordnet ist. Mehr braucht es für eine
// neue Seite nicht. Anleitung: documents/verwaltung/ADMIN_HANDBUCH.md
//
//   { id, group, title, sub, icon, words?, when?(), load | run }
//     id      Adresse (admin.html#id/angabe) und Sprungziel go('id', angabe)
//     words   weitere Suchwörter       when   nur zeigen, wenn wahr (z. B. nur im laufenden Spiel)
//     load    () => import('./pages/x.js'): wird erst beim ersten Öffnen geladen; Default-Export { mount, find?, unmount? }
//     run     statt einer Seite: eine Handlung
import { G } from '../core/G.js';
import { legacy } from './legacy.js';

const ingame = () => !!G.world?.current?.built;

/** Bereiche in der Reihenfolge der Seitenleiste. */
export const GROUPS = [
  { id: 'start', title: '' },
  { id: 'geschichte', title: 'Geschichte' },
  { id: 'welt', title: 'Welt' },
  { id: 'spieler', title: 'Spieler' },
  { id: 'betrieb', title: 'Betrieb' },
];

export const PAGES = [
  { id: 'uebersicht', group: 'start', title: 'Übersicht', sub: 'Was gerade Aufmerksamkeit braucht, und der schnelle Weg dorthin.', icon: 'home', words: 'start dashboard', load: () => import('./pages/uebersicht.js') },
  { id: 'aufgaben', group: 'start', title: 'Aufgaben', sub: 'Ideen, Vorhaben und ihr Stand.', icon: 'check', words: 'todo board kanban ideen', load: () => legacy(import('./modules/todoBoard.js'), 'AdminTodoModule') },

  { id: 'akten', group: 'geschichte', title: 'Questakten', sub: 'Geschriebene Quests ansehen, prüfen, entwerfen und im Spiel testen.', icon: 'scroll', words: 'quest pack nebenquest ablauf prüfung entwurf', load: () => import('./pages/akten.js') },
  { id: 'verlauf', group: 'geschichte', title: 'Verlauf', sub: 'Die Hauptgeschichte von oben nach unten, daneben alles, was sich dabei öffnet.', icon: 'thread', words: 'story zeitleiste hauptquest reihenfolge', load: () => import('./pages/verlauf.js') },
  { id: 'erzaehlungen', group: 'geschichte', title: 'Erzählungen', sub: 'Vom Spiel erfundene Dorfaufträge: auswürfeln und lesen.', icon: 'dice', words: 'saga generator prozedural dorf', load: () => import('./pages/erzaehlungen.js') },
  { id: 'grundquests', group: 'geschichte', title: 'Grundquests', sub: 'Texte und Belohnungen der fest eingebauten Quests.', icon: 'book', words: 'quest editor katalog board', load: () => legacy(import('./modules/questEditor.js'), 'AdminQuestEditorModule', 'openQuest') },
  { id: 'bewohner', group: 'geschichte', title: 'Bewohner-KI', sub: 'Zustand, Gedächtnis, Beziehungen und Sätze der Bewohner von Hallstein.', icon: 'people', words: 'npc ki living minds gedächtnis erinnerung beziehung klatsch sätze texte dialog bark', load: () => import('./pages/bewohner.js') },
  { id: 'figuren', group: 'geschichte', title: 'Figuren', sub: 'Die Bewohner, ihre Berufe und Plätze.', icon: 'person', words: 'npc bewohner', load: () => legacy(import('./modules/npcEditor.js'), 'AdminNpcEditorModule', 'selectNpc') },

  { id: 'weltverzeichnis', group: 'welt', title: 'Weltverzeichnis', sub: 'Alle Orte, Provinzen, Leute, Gegner und Dinge, die Quests benutzen dürfen.', icon: 'map', words: 'orte provinzen wortschatz gebiete vokabular', load: () => import('./pages/weltverzeichnis.js') },
  { id: 'emergenzen', group: 'welt', title: 'Emergenzen', sub: 'Alle dynamischen Weltereignisse in den Wendelauen, Wellen, Gegner, Belohnungen & Bau-Schutzabstand.', icon: 'pulse', words: 'emergenz krise invasion welle ereignis director wendelauen', load: () => legacy(import('./modules/emergenceEditor.js'), 'AdminEmergenceEditorModule', 'selectItem') },
  { id: 'gegenstaende', group: 'welt', title: 'Gegenstände', sub: 'Waffen, Rüstung, Güter und Relikte.', icon: 'sword', words: 'items relikte waffen', load: () => legacy(import('./modules/itemManager.js'), 'AdminItemManagerModule') },
  { id: 'dungeons', group: 'welt', title: 'Dungeons', sub: 'Stand aller Dungeons und der Einstieg in den Live-Editor.', icon: 'tower', words: 'editor studio 3d räume ebenen bauen setting', load: () => import('./pages/dungeons.js') },

  { id: 'musik', group: 'welt', title: 'Audio-Studio', sub: 'Musik, Klänge und Atmosphäre gestalten. Änderungen gelten sofort im Spiel.', icon: 'note', words: 'audio sound klang song lied instrumente komponieren mischpult noten rhythmus lautstärke ambiente editor', load: () => import('./pages/klang.js') },

  { id: 'konten', group: 'spieler', title: 'Konten und Helden', sub: 'Benutzer, Rechte, Helden, Inventar und Verstöße.', icon: 'people', words: 'user benutzer charakter rollen discord inventar', load: () => legacy(import('./modules/userManager.js'), 'AdminUserModule', 'openUserDetail') },

  { id: 'regeln', group: 'betrieb', title: 'Spielregeln', sub: 'Stellschrauben, die sofort im Spiel gelten.', icon: 'scales', words: 'einstellungen server konfiguration balance erfahrung beute', load: () => import('./pages/regeln.js') },
  { id: 'zustand', group: 'betrieb', title: 'Zustand', sub: 'Leistung und Lage des laufenden Spiels.', icon: 'pulse', words: 'fps engine performance telemetrie live', load: () => import('./pages/zustand.js') },
  { id: 'protokoll', group: 'betrieb', title: 'Protokoll', sub: 'Was im Spiel passiert, samt Fehlern und Befehlszeile.', icon: 'lines', words: 'log konsole befehl fehler', load: () => import('./pages/protokoll.js') },
  { id: 'sicherung', group: 'betrieb', title: 'Sicherungen', sub: 'Spielstände und eigene Inhalte sichern und zurückholen.', icon: 'chest', words: 'backup export import spielstand', load: () => import('./pages/sicherung.js') },
  { id: 'updates', group: 'betrieb', title: 'GitHub Updates', sub: 'Installierten Stand mit GitHub vergleichen, Änderungen prüfen und direkt aktualisieren.', icon: 'branch', words: 'github update aktualisieren version git commit pull changelog release', load: () => import('./pages/updates.js') },
  { id: 'werkzeuge', group: 'betrieb', title: 'Testwerkzeuge (F2)', sub: 'Gegenstände schmieden, reisen, Gegner rufen.', icon: 'hammer', words: 'dev panel cheats teleport', when: () => ingame() && !!G.dev, run: () => { G.admin?.toggle(false); G.ui?.open?.('dev'); } },
];
export const PAGE = Object.fromEntries(PAGES.map((p) => [p.id, p]));

/** Frühere Namen der Seiten, damit alte Aufrufe von switchTab() weiter funktionieren. */
export const ALIAS = { dashboard: 'zustand', todos: 'aufgaben', backup: 'sicherung', users: 'konten', server: 'regeln', quests: 'grundquests', npcs: 'figuren', items: 'gegenstaende', github: 'updates' };

/** Einträge für die Sprungsuche (Strg K): async () => [{ kind, title, sub?, words?, go: [seite, angabe] }] */
export const SOURCES = [
  async () => (await import('../quests/packs/index.js')).PACKS.map((q) => ({ kind: 'Questakte', title: q.title.de, sub: q.summary.de, words: q.title.en, go: ['akten', q.id] })),
  async () => { const { questCatalogue: C } = await import('../core/catalog/questCatalogue.js'); return C.getAll().filter((q) => !q.pack).map((q) => ({ kind: 'Grundquest', title: C.getTitle(q, 'de'), sub: C.getSummary(q, 'de'), words: `${q.id} ${q.title_en || q.title}`, go: ['grundquests', q.id] })); },
  async () => (await import('../core/catalog/npcCatalogue.js')).npcCatalogue.getAll().map((n) => ({ kind: 'Figur', title: n.name, sub: n.title, words: n.id, go: ['figuren', n.id] })),
  async () => { const { library: L } = await import('../audio/score/library.js'); return L.ids().map((id) => L.song(id)).filter(Boolean).map((s) => ({ kind: 'Song', title: s.name, sub: s.about, words: `musik ${s.id}`, go: ['musik', `song-${s.id}`] })); },
];
