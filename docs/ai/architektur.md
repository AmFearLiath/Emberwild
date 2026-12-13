# Architektur und Betrieb

## Einstieg und Ablauf

Nachgewiesen: `index.html` l?dt das Portal, `play.html` das Spiel und `admin.html` die eigenst?ndige Verwaltung. Browsermodule und Import-Map nutzen das lokale Three.js unter `vendor/three/`; ein Frontend-Build ist zum Start nicht erforderlich. `src/main.js` ist die Kompositionsstelle des Spiels: Es erstellt unter anderem `RenderContext`, `GameLoop`, `World`, `Player`, `MonsterManager` und installiert Kampf, F?higkeiten, Inventar, NPCs, Quests, Bosse und Weltsysteme. Der globale Kontext `G` (`src/core/G.js`) und `EventBus` (`src/core/events.js`) verbinden sie. `setState` und `isSimState` steuern die Simulationszust?nde.

`GameLoop` in `src/engine/core/gameLoop.js` sortiert Systeme mit `add(name, order, fnOrSystem, opts)` anhand `ORDER`: Eingabe, r?umlicher Index, Spieler, F?higkeiten, Begleiter, Monster, Kampf, Beute, Welt, Quests, Effekte, Kamera, Licht, Audio, UI. Reale Systeme laufen einmal pro Bild, Simulation gegebenenfalls in mehreren Schritten; `MAX_FRAME` ist 0,1 s, `MAX_STEP` 1/30 s und `MAX_STEPS` 4. Hit-Stop und Zeitlupe liegen in `G.time`. Reihenfolge und Simulation/Echtzeit sind bei neuen Systemen relevant.

## Verzeichnis- und Modulkarte

| Bereich | Verantwortung und Schnittstelle |
| --- | --- |
| `src/core/` | Zustand, Ereignisse, Einstellungen, Qualit?tsstufen, Zufall, Assets, Kataloge und Persistenz. |
| `src/engine/` | Renderkontext, Schleife, Eingabe, Kamera, Figuren-Hilfen, Tageszyklus und Dungeon-Werkzeuge. |
| `src/world/`, `src/worldsys/` | Gebiete und deren Erzeugung gegen?ber Interaktionen, Bauen, Siedlung und Weltzustand. |
| `src/entities/`, `src/npcs/`, `src/bosses/` | Spieler, Tiere, Monster, Dorfbewohner und Bossakteure. |
| `src/combat/`, `src/skills/`, `src/game/` | Treffer, Zust?nde, Fertigkeiten, Fortschritt, Talente und Wirtschaft. |
| `src/items/`, `src/inventory/`, `src/loot/` | Gegenstandserzeugung und Werte, Inventar und Ausr?stung, Weltbeute und Aufnahme. |
| `src/quests/`, `src/data/`, `src/ui/` | Erz?hl- und Questlaufzeit, Daten und deutsch/englische Spieltexte, HTML-Oberfl?chen. |
| `src/workshop/`, `src/admin/`, `src/portal/` | Geb?ude-Studio, Verwaltungsseiten und ?ffentliches Portal. |
| `src/audio/` | Audio-Hooks, Synthese/Rezepte, Musik und Score-Module einschlie?lich Worker. |
| `assets/`, `vendor/`, `tools/`, `scripts/` | Inhalte, ausgelieferte Bibliotheken und Werkzeuge. |

## Server, Anmeldung und Speicher

`tools/serve.py` dient der lokalen statischen Vorschau; `start.bat`/`start.sh` und `npm start` bieten Startwege. `npm start` nutzt laut `package.json` Python `http.server`, nicht `tools/serve.py`. Der optionale `server/vaelith-server.mjs` stellt unter anderem `/api/session`, `/api/portal/config`, Authentifizierung, `/api/blueprints`, `/api/savegame/sync` und `/api/savegame/load` bereit; Rollen und Berechtigungen liegen dort in `ROLES` und `permissionsFor`. Serverkonfiguration und `.env.example` pr?fen, keine Zugangsdaten ?bernehmen. Der Server speichert laut `README.md` in JSON im zur Laufzeit angelegten Verzeichnis server/data; eine Datenbankkonfiguration allein beweist keinen aktiven Datenbankadapter.

`SaveSystem` (`src/core/save.js`) verwaltet Version 1, Charaktere und gemeinsamen Lagerbestand, verwendet localStorage und `src/core/idbStorage.js` f?r IndexedDB und besitzt optionale Server-Synchronisierung. `authManager.js` enth?lt Server- und lokale Speicherpfade. Statische Vorschau und Anwendungsserver haben deshalb unterschiedliche F?higkeiten; Anmeldung oder Server-Synchronisation nicht allein aufgrund sichtbarer UI voraussetzen.
