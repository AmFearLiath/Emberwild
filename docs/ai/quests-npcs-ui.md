# Quests, NPCs und Oberfl?chen

## Quests und Erz?hlung

`src/quests/install.js` bindet Fortschritt und Oberfl?chen ein. Neben `src/quests/index.js`, `act2.js`, `worldQuests.js`, `provinceQuests.js` und `worldRouter.js` existieren zwei weitere erkennbare Erz?hlpfade:

- Questpakete in `src/quests/packs/`: `define.js`, `validate.js`, `compile.js`, `engine.js`, `packRunner.js`, `packScene.js`, `cond.js` und Beispiele unter `akten/`. `documents/questsystem/QUEST_HANDBUCH.md` ist eine Arbeitsgrundlage; Schemata und unterst?tzte Bedingungen im aktuellen Code pr?fen.
- Generierte Sagas in `src/quests/sagas/`: `generator.js` exportiert `planSaga`, `planOffers` und `checkPlan`; `runtime.js`, `scene.js`, `stage.js`, `threads.js`, `encounters.js` und `arcs/` erg?nzen Planung und Laufzeit.

`src/quests/markers.js`, `src/ui/questTracker.js`, `src/ui/quests.js` und Textdaten in `src/data/text/quests.js` sind Ber?hrungspunkte. Die Existenz mehrerer Wege bedeutet nicht, dass sie denselben Zustand oder dieselbe Validierung teilen. F?r konkrete Aufgaben Ereignisse, Persistenz und Aufrufer des jeweiligen Pfads pr?fen.

## NPCs und Dialoge

`installNpcs` (`src/npcs/index.js`) und `villagerAI.js` behandeln NPCs und Dorfbewohnerverhalten; `src/data/villagers.js` und `src/world/villageFolk.js` betreffen Daten und Erzeugung. `installDialogue` in `src/ui/dialogue.js` installiert den Dialogzugang; `src/data/text/dialogue.js` enth?lt Textdaten. F?r H?ndler, Schmied und Heiler `src/ui/economy/` und `src/game/economy.js` beachten. Die Grenzen zwischen statischen NPCs, generierten Dorfbewohnern, Saga-Rollen und Quest-NPCs sind aufgabenbezogen zu verfolgen.

## Spiel, Portal und Administration

`UIManager` (`src/ui/ui.js`), `Hud` (`src/ui/hud.js` und `hud/`), Karten, Inventar, Questjournal, Bau- und Siedlungspanels sind in `src/ui/` und `src/ui/styles/` getrennt. Spiel?bersetzungen: `src/core/i18n.js` und `src/data/locales/de.js`, `en.js`. `src/portal/vaelithPortal.js` komponiert Portal, Themen, Sound, Wetter, Wiki, Architekturseite und Weltzonen; Portal?bersetzungen liegen in `vaelithI18n.js`. `src/core/catalog/` versorgt Portal-Kataloge f?r Gegenst?nde, Quests und NPCs. Nicht jeder Katalogeintrag ist damit im Spiel erreichbar.

`src/admin/standaloneAdmin.js`, `adminDashboard.js`, `registry.js` und `modules/` bilden weitere Einstiegspunkte, darunter Quest-, NPC-, Gegenstands- und Dungeoneditor. `documents/verwaltung/ADMIN_HANDBUCH.md` und `AUDIO_STUDIO.md` beschreiben Bedienung; Berechtigungen und tats?chliche Serververbindung jeweils im Code pr?fen.
