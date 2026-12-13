# Welt, Rendering und Inhalte

## Weltaufbau

Nachgewiesen: `World` in `src/world/world.js` verwaltet Gebiete; einzelne Gebietsbauer liegen unter `src/world/areas/`, darunter Stadt, Greyfields, Glockenturm, Katakomben, Ashthrone und Provinzzonen. `src/data/world_manifest.json`, `worldIndex.js`, `regions.js`, `sites.js`, `provinceNodes.js` und `worldProgression.js` beschreiben verschiedene Aspekte der Welt. `tools/compile_worldmap.js` ist das zugeh?rige Kartenwerkzeug. `provinceProfile.js`, `terrain.js`, `settlementGenerator.js`, `village.js`, `villageFolk.js` und `spawns.js` sind Einstiegspunkte f?r Gel?nde, Provinz, Siedlung und Bev?lkerung. `Rng` (`src/core/rng.js`) erm?glicht reproduzierbare Zufallsfolgen; daraus folgt nicht, dass alle Spielvorg?nge deterministisch sind.

`src/worldsys/index.js` installiert Systeme f?r Interaktion und Weltobjekte; die Module umfassen Wegepunkte, Portale, Truhen, zerst?rbare Objekte, Sammeln, Wetter, Siedlungspl?tze, Arbeiter, Krisen und Verteidigung. Die Existenz dieser Module allein belegt nicht jeden in `documents/` entworfenen Wirtschaftskreislauf. Gebiets?berg?nge und Lebensdauer der Szenen bei ?nderungen anhand von `World` und Ereignissen wie `area:exit` nachverfolgen.

## Darstellung, Licht und Effekte

`RenderContext` (`src/engine/core/renderContext.js`) kapselt den Three.js-Kontext; `ViewCamera` die Kamera. `LightPool` (`src/render/lights.js`), `DayNightCycle` (`src/engine/environment/dayNightCycle.js`), `PostFX`, `OcclusionCutout`, `shadowMats.js` und `heroXray.js` sind relevante Licht- und Sichtbarkeitsbausteine. `src/render/fx/index.js` b?ndelt Effektmodule f?r Partikel, Bodenfl?chen, Strahlen, Projektile, Einschl?ge, Zahlen, Nebel und weitere Effekte. `src/render/fx/common.js` enth?lt Budget-Hilfen; Auswirkungen auf Qualit?t und Entsorgung bei neuen Effekten pr?fen.

## Figuren, Modelle und Animation

`src/entities/player.js` und `playerModel.js` betreffen den Spieler; `src/engine/characters/characterKit.js`, `crowdRenderer.js` und `skinnedBounds.js` enthalten gemeinsame Figurenhilfen. Monster nutzen `MonsterRenderer` (`src/entities/monsters/render.js`), dort `BAKE_FPS = 30`, Rig-Geometrie und CrowdRenderer; die tats?chliche Clip- und Rig-Zuordnung im jeweiligen Asset und in `types.js` pr?fen. `src/entities/monsters/ai.js` steuert mit `play` und `advanceAnim` Animationen. `src/entities/animals/` enth?lt Definitionen, Verwaltung, Genetik und Reitausr?stung. NPC-Darstellung und Verhalten liegen in `src/npcs/` und `src/world/villageFolk.js`.

Modelle und Inhalte kommen sowohl aus Assets als auch aus programmatisch erzeugter Geometrie: `src/workshop/buildingAssembly.js`, `wallMeshBuilder.js`, `src/dungeon/mesh.js` und `src/bosses/ormrathBody.js` sind konkrete Einstiegspunkte. Blender-Skripte unter `tools/blender_build_*.py`, `tools/characters/build_characters.py` und `tools/sculpt_ormrath.py` erzeugen beziehungsweise bearbeiten Inhalte. Ob ein bestimmtes Skript die aktuell ausgelieferte Assetdatei erzeugt hat, ist jeweils gesondert zu pr?fen. `docs/ASSETS.md` beschreibt die vorhandene Asset-Konvention; tats?chliche Dateien und Ladepfade gehen vor.

## Gestaltungsquellen

`docs/DESIGN.md`, `docs/BRIEF.md`, `documents/STORY_BIBEL_EMBERWILD.md` und `documents/WELTKONZEPT_ARDUN.md` beschreiben Ziele und Welt. `documents/3D_PERSPEKTIVE_UND_VERTIKALITAET_KONZEPT.md` ist als Konzept zu lesen. F?r konkrete Gestaltung bestehende Szenen, Materialien, Lesbarkeit von Telegraphen und zugeh?rige UI als Referenz pr?fen; eine vollst?ndige verbindliche Stilpr?fung wurde hier nicht durchgef?hrt.
