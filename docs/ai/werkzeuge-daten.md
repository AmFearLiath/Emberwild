# Geb?ude, Daten und Entwicklungswerkzeuge

## Geb?udeeditor und Platzierung

`src/portal/vaelithArchitectPage.js` bindet das Geb?ude-Studio auch im Portal ein. `src/workshop/workshopUI.js` setzt Oberfl?chenbausteine f?r Katalog, B?hne, Geschosse und Inspektor zusammen; `buildingWorkshop.js` verwaltet den Editor, `magneticSnap.js` das Einrasten und `wallLayers.js`/`wallMeshBuilder.js` Wandaufbau und Geometrie. `buildingAssembly.js` setzt Baupl?ne zusammen; `buildingLibrary.js` verwaltet die Bibliothek. `src/worldsys/buildingBlueprints.js` stellt unter anderem `PART_REGISTRY` und Materialpaletten bereit.

`blueprintSchema.js` enth?lt `BLUEPRINT_FORMAT_VERSION = 1`, `MAX_COMPLEXITY_SCORE = 4000`, `MAX_COMPONENT_COUNT = 800`, `MAX_WORKSHOP_RADIUS = 32`, Kategorien, Geschosshilfen und `createEmptyBlueprint`. Die serverseitige `validateBlueprintDoc` in `server/vaelith-server.mjs` ist eine eigene Pr?fgrenze; Clientvalidierung und Servervalidierung nicht gleichsetzen. Im Spiel liegen Katalog, Vorschau, Bau- und Platzierungslogik in `src/worldsys/buildCatalog.js`, `buildPreview.js`, `buildMode.js` und `placements.js`; Kollisionen in `houseColliders.js`. `documents/bausystem_und_expansion/Building Workshop & Community Building Library.md` ist eine Entwurfsquelle, deren vollst?ndige Umsetzung nicht pauschal angenommen werden darf.

## Daten und Assets

`src/data/` enth?lt Laufzeitdaten zu Klassen, Regionen, Fortschritt, F?higkeiten, Texten, Gegenst?nden und Musik. `src/data/items/compiled_catalog_v2.json` ist ein konkreter kompilierter Katalog. `documents/Items/` enth?lt zahlreiche versionierte Planungs-, Migrations- und Validierungsdateien; ihre Anwesenheit beweist keinen Import durch das Spiel. `src/core/catalog/` und Importsuchen zeigen, welche Daten tats?chlich verwendet werden. `src/core/assetIndex.js`, `assets.js` und `docs/ASSETS.md` sind Startpunkte f?r Assetaufl?sung; `vendor/` enth?lt ausgelieferte Abh?ngigkeiten.

## Werkzeug?bersicht

- `tools/compile_worldmap.js`, `compile_uldrun.js`, `build_world_names.js`: Karten- und Namensdaten; vor Ausf?hrung Ausgabeziele pr?fen.
- `tools/check_sagas.mjs`, `check_talents.mjs`, `quest_autoplay.js`, `saga_autoplay.js`, `talent_probe.js`: Pr?f- und Automatisierungswerkzeuge; Voraussetzungen und Seiteneffekte in den Dateien nachsehen.
- `tools/blender_build_*.py`, `tools/characters/build_characters.py`, `sculpt_ormrath.py`, `grow_trees.py`, `refine_animals.py`: Modell- und Assetwerkzeuge; Blender-/Python-Abh?ngigkeiten und Schreibziele jeweils pr?fen.
- `tools/build_thumbs.*`, `generate_thumbnails.mjs`, `render_batch.html`: Vorschaubilder und Rendering; Browser-/Laufzeitvoraussetzungen pr?fen.
- `tools/create_backup.mjs`, `backupEngine.mjs`, `scripts/create_update_patch.mjs`: Sicherungs- und Patchwerkzeuge. Nicht ungepr?ft gegen bestehende Daten ausf?hren.
- `src/admin/modules/dungeonEditor.js`, `dungeonPlaytestEngine.js` und `src/dungeon/`: Dungeon-Editor und weiterer Dungeon-Baukasten. Siehe die Einschr?nkungen in [Befunde](befunde.md).

`package.json` definiert `npm run compile:map` und `npm run check`; Letzteres ist ein Syntaxaufruf und keine umfassende Spielpr?fung. Eine erfolgreiche Syntaxpr?fung belegt weder Assetverf?gbarkeit noch korrekte Browserausf?hrung.
