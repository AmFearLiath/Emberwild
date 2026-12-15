# Vaelith – The Fractured Veil
## Vollständige Ablösung des ASHFALL-Erbes

**Stand:** 15. Dezember 2026  
**Status:** Migrationsanalyse und Arbeitsauftrag, keine durchgeführte Migration  
**Referenz:** ASHFALL-ultracode.zip und Emberwild-Commit `6a97ee101597571c18ee67253f1636cf5f1c9d4c`.

## 1. Ziel und verbindlicher Umfang

Vaelith soll eigenständig werden. ASHFALL-spezifische Inhalte, Assets und übernommene Implementierungen sind zu entfernen oder eigenständig neu zu entwickeln. Funktionalität, die Vaelith benötigt, darf dabei nicht verloren gehen. Allgemeine Algorithmen, Standards und unabhängige Drittbibliotheken wie Three.js sind nicht allein wegen ihrer Verwendung in ASHFALL zu verbieten. Für die strikte technische Ablösung ist jedoch auch übernommener generischer Projektcode neu zu implementieren. Keine kosmetische Umbenennung als Ersatz für eine Neuentwicklung.

Die vorherige Analyse belegt 86 identische, 161 veränderte und vier entfallene ursprüngliche Quellpfade (251 insgesamt). 251 weitere aktuelle Quellpfade sind auf verschobenen Altcode und Abhängigkeiten zu prüfen. Alle 38 ursprünglichen GLB-Dateien sind identisch. Diese Zahlen gelten für den untersuchten Commit, nicht zwingend für den neuesten Stand. Sie sind keine Codezeilenquote. Die nachfolgenden Maßnahmen sind Empfehlungen; die tatsächliche Nutzung und Herkunft veränderter Dateien muss der ausführende Agent verifizieren.

## 2. Systembezogener Arbeitsauftrag

| Bereich | Eigenständige Zielimplementierung | Abnahme |
|---|---|---|
| Core / Engine | Lifecycle, Events, RNG, Pooling, räumliche Abfragen, Input, Kamera, Rendering, Asset- und Speicherverwaltung; globalen Kontext schrittweise entkoppeln | Start, Szenenwechsel, Freigabe, reproduzierbare Seeds, keine Speicherlecks |
| Kampf | Schadenspipeline, Treffer, Projektile, Flächen, Status, Telegraphen, Blocken, Parieren, Ausweichen und Konter gemäß Vaelith-Konzept | Treffer- und Statusregeln, Ressourcen, Bossphasen, Performance |
| Klassen / Skills | Ironclad, Hexweaver, Gravecaller samt konkreten Skills ablösen; Waffenbeherrschung und Resonanzgeflecht integrieren | Freischaltungen, Kombinationen, Skillbar, bestehende Fortschritte |
| Bosse / Gegner | Bell Warden, Mother, Varkhul und alte Wächter durch eigene Begegnungen ersetzen; KI, Modelle, Angriffe, Loot und Lore neu gestalten | Ormrath und neue Vaelith-Begegnungen bleiben funktionsfähig |
| Inventar | Container, Grid, Transfer, Ausrüstung, Lager, Haltbarkeit, Upgrades eigenständig implementieren | Kein Verlust oder Duplikat bei Transfers, volle Container, Save/Load |
| Items / Loot | Eigene Basistypen, Material, Qualität, Eigenschaften, Affixe, Namen, Icons, Drop- und Upgrade-Regeln | Katalog, Händler, Questbelohnungen, Tooltips, reproduzierbare Generierung |
| Wirtschaft / Progression | Preise, Währungen, Tränke, XP, Schwierigkeitskurven und Belohnungen auf Vaelith abstimmen | Keine Exploits, keine Progressionsblockaden, sinnvoller Ressourcenfluss |
| Welt / Dungeons | Alte Gebiete, Spawnregeln, Terrain-Kits, Navigation, Dungeon-Generator und Mesh-Bau ablösen; Ardun und Uldrun erhalten | Erreichbarkeit, Kollision, Wegfindung, Questmarker, Dungeon-Editor |
| Rifts | Eigenständige Resonanzanomalien und Instanzregeln entwickeln, sofern spielerisch gewünscht | Eintritt, Abschluss, Abbruch, Belohnung, Rückkehr |
| NPCs / Modi | Dienste, Dialoge, KI, Begleiter- und Demomodus prüfen und Altlogik ersetzen | Händler, Schmied, Heiler, Bewohner und Begleiter funktionieren |
| Quests / Lore | Alte Texte, IDs, Questziele, Bosse, Banner, Endsequenzen und Ortsverweise ablösen | Questgraph ohne tote Referenzen; Packs, Sagas, Akte und Unlocks funktionieren |
| Rendering / VFX | Eigene Partikel, Licht-, Treffer-, Magie- und Statusdarstellung; generische Helfer neu implementieren | Sichtbarkeit, Lesbarkeit, GPU-Budget, keine Ressourcenlecks |
| Audio | Alte Synthese, Rezepte, Hooks und Legacy-Musik auf Herkunft prüfen; nur übernommene Teile ersetzen | Neue Score-Engine, Kompositionsstudio, Musikstücke und Ortszuordnung bleiben erhalten |
| UI | HUD, Inventar, Dialoge, Menüs, Karten, Icons, CSS und Entwickleroberflächen visuell und technisch ablösen | Bedienbarkeit, DE/EN, Tastatur, Skalierung, keine verwaisten DOM-Handler |
| Worldsys | Truhen, Schreine, Portale, Wetter, Interaktionen, zerstörbare Objekte und Platzierungen prüfen | Neue Bau-, Siedlungs- und Sammelsysteme bleiben intakt |

## 3. Besonders zu schützende Vaelith-Entwicklungen

Ardun/Uldrun, Provinzen und Reisenetz, Resonanzknoten und Resonanzgeflecht, Quest-Packs und Sagas, Storyfortschritt, Tierhaltung, Genetik, Reittiere, Bestiarium und Forschung, Baukatalog, Gebäude-Workshop, Terrainbearbeitung, Siedlungen, Arbeiter, Krisen, Verteidigung, Ormrath, neue Score-Engine und Audio-Studio, Portal, Wiki, Authentifizierung und Administration. Diese Bereiche sind nicht pauschal als ASHFALL-Altlasten zu behandeln. Ihre tatsächlichen Abhängigkeiten müssen vor jeder Änderung erfasst und durch Adapter oder neue Schnittstellen ersetzt werden.

## 4. Vorgehen und Reihenfolge

1. **P0 – Inventur:** aktuellen Commit fixieren, vollständigen Dateibaum inklusive Tests, Server, HTML, CSS, Dokumentation, Daten, Generatoren und Build-Artefakten erfassen. Archiv-Hashes auch pfadübergreifend vergleichen; normalisierte Textdiffs, AST-/Funktionsvergleich und manuelle Prüfung für geänderte Dateien. Importgraph, dynamische Imports, Registries, Eventnamen, globale Zustände, Assetreferenzen und Speicherformate erfassen. Jede Datei als ersetzen, entfernen, teilweise neu implementieren oder eigenständig erhalten klassifizieren. Unklare Herkunft bleibt offen.
2. **P0 – Schutz:** Ausgangsstand sichern; Regressionstests und Referenzspielstände anlegen. Neue Datenverträge und ID-Migration definieren. Keine Löschung vor funktionsfähigem Ersatz. Keine Veröffentlichung von Zwischenständen mit kaputten Abhängigkeiten.
3. **P1 – Fundament:** Core, Engine, Asset Registry, Save/Load und gemeinsame Schnittstellen ersetzen. Neue Implementierungen separat testen, anschließend Verbraucher umstellen. Three.js und andere unabhängige Bibliotheken dürfen bleiben.
4. **P1 – Gameplay:** Items, Inventar, Loot, Wirtschaft, Kampf, Skills, Gegner und Bosse als zusammenhängende Systeme erneuern. Questbelohnungen, Forschung, Tierzucht und Freischaltungen gleichzeitig abgleichen.
5. **P2 – Welt und Identität:** alte Gebiete, Modelle, Animationen, Dungeons, Rifts, Texte, UI, VFX und Audio ersetzen. Eigene Vaelith-Assets und Inhalte nicht unnötig neu erstellen. Assetproduktion kann parallel beginnen.
6. **P3 – Integration:** alte Imports, IDs, Registries, Fallbacks, Storage-Schlüssel, Debug-Menüs, Generatoren und Build-Pakete entfernen. Migration alter Spielstände testen; unbekannte alte IDs nachvollziehbar ersetzen oder kompensieren. Erst danach Altdateien löschen.
7. **P4 – Abschluss:** vollständigen Herkunftsvergleich wiederholen, Laufzeit- und Regressionstests ausführen, Dokumentation aktualisieren, verbliebene Ausnahmen offenlegen. Kein Abschluss allein anhand eines Namens- oder Hash-Scans.

## 5. Vollständige Prüfliste der ursprünglichen Quellpfade

Legende: **E** = byteidentisch, ersetzen oder bei Nichtnutzung entfernen; **P** = verändert, Herkunft und Abhängigkeiten prüfen, übernommene Teile ersetzen; **N** = alter Pfad fehlt, Nachfolger und verschobenen Code prüfen. Die Klassifikation stammt aus der vorherigen Hashanalyse; sie ist keine neue zeilenweise Prüfung.

### audio

- [ ] **P** `src/audio/ambience.js`
- [ ] **P** `src/audio/catalog.js`
- [ ] **P** `src/audio/dsp.js`
- [ ] **P** `src/audio/hooks.js`
- [ ] **P** `src/audio/index.js`
- [ ] **P** `src/audio/instruments.js`
- [ ] **P** `src/audio/music.js`
- [ ] **P** `src/audio/recipes/bosses.js`
- [ ] **P** `src/audio/recipes/combat.js`
- [ ] **P** `src/audio/recipes/core.js`
- [ ] **P** `src/audio/recipes/events.js`
- [ ] **P** `src/audio/recipes/loot_world.js`
- [ ] **P** `src/audio/recipes/monsters.js`
- [ ] **P** `src/audio/recipes/music.js`
- [ ] **P** `src/audio/recipes/skills.js`
- [ ] **P** `src/audio/render.js`
- [ ] **P** `src/audio/worker.js`

### bosses

- [ ] **E** `src/bosses/bellWarden.js`
- [ ] **P** `src/bosses/core.js`
- [ ] **P** `src/bosses/fxkit.js`
- [ ] **E** `src/bosses/guardians.js`
- [ ] **P** `src/bosses/index.js`
- [ ] **E** `src/bosses/mother.js`
- [ ] **E** `src/bosses/moves.js`
- [ ] **E** `src/bosses/varkhul.js`

### combat

- [ ] **E** `src/combat/aoe.js`
- [ ] **E** `src/combat/dummies.js`
- [ ] **E** `src/combat/groundEffects.js`
- [ ] **E** `src/combat/impact.js`
- [ ] **P** `src/combat/index.js`
- [ ] **P** `src/combat/install.js`
- [ ] **E** `src/combat/mods.js`
- [ ] **E** `src/combat/orbs.js`
- [ ] **P** `src/combat/playerState.js`
- [ ] **E** `src/combat/projectiles.js`
- [ ] **E** `src/combat/scaling.js`
- [ ] **E** `src/combat/status.js`
- [ ] **E** `src/combat/telegraph.js`
- [ ] **E** `src/combat/tuning.js`
- [ ] **E** `src/combat/warmup.js`

### core

- [ ] **P** `src/core/G.js`
- [ ] **P** `src/core/assetIndex.js`
- [ ] **P** `src/core/assets.js`
- [ ] **E** `src/core/events.js`
- [ ] **N** `src/core/input.js`
- [ ] **N** `src/core/loop.js`
- [ ] **E** `src/core/pool.js`
- [ ] **P** `src/core/proctex.js`
- [ ] **P** `src/core/quality.js`
- [ ] **E** `src/core/rng.js`
- [ ] **P** `src/core/save.js`
- [ ] **P** `src/core/settings.js`
- [ ] **E** `src/core/spatial.js`
- [ ] **E** `src/core/stubs.js`

### data

- [ ] **P** `src/data/classes.js`
- [ ] **P** `src/data/difficulty.js`
- [ ] **E** `src/data/economy.js`
- [ ] **P** `src/data/eliteNames.js`
- [ ] **P** `src/data/items/affixes.js`
- [ ] **E** `src/data/items/bases.js`
- [ ] **P** `src/data/items/legendaries.js`
- [ ] **P** `src/data/items/stats.js`
- [ ] **P** `src/data/items/uniques.js`
- [ ] **P** `src/data/progression.js`
- [ ] **P** `src/data/shrines.js`
- [ ] **P** `src/data/talents.js`
- [ ] **P** `src/data/text/bossBanners.js`
- [ ] **P** `src/data/text/dialogue.js`
- [ ] **P** `src/data/text/ending.js`
- [ ] **P** `src/data/text/lore.js`
- [ ] **P** `src/data/text/quests.js`
- [ ] **P** `src/data/text/tips.js`

### entities

- [ ] **E** `src/entities/heroMarker.js`
- [ ] **P** `src/entities/monsters/ai.js`
- [ ] **E** `src/entities/monsters/combatBridge.js`
- [ ] **P** `src/entities/monsters/debug.js`
- [ ] **E** `src/entities/monsters/elites.js`
- [ ] **P** `src/entities/monsters/manager.js`
- [ ] **P** `src/entities/monsters/render.js`
- [ ] **P** `src/entities/monsters/types.js`
- [ ] **P** `src/entities/player.js`
- [ ] **P** `src/entities/playerModel.js`

### game

- [ ] **P** `src/game/difficulty.js`
- [ ] **P** `src/game/economy.js`
- [ ] **E** `src/game/feel.js`
- [ ] **E** `src/game/killstreak.js`
- [ ] **P** `src/game/potionDrops.js`
- [ ] **P** `src/game/potions.js`
- [ ] **P** `src/game/progression.js`
- [ ] **P** `src/game/stats.js`
- [ ] **P** `src/game/talents.js`

### inventory

- [ ] **E** `src/inventory/durability.js`
- [ ] **E** `src/inventory/equipment.js`
- [ ] **E** `src/inventory/grid.js`
- [ ] **P** `src/inventory/index.js`
- [ ] **E** `src/inventory/inventory.js`
- [ ] **E** `src/inventory/stash.js`
- [ ] **E** `src/inventory/upgrades.js`

### items

- [ ] **P** `src/items/economy.js`
- [ ] **E** `src/items/index.js`
- [ ] **E** `src/items/itemGen.js`
- [ ] **E** `src/items/itemStats.js`
- [ ] **P** `src/items/loot.js`
- [ ] **E** `src/items/names.js`
- [ ] **E** `src/items/prng.js`
- [ ] **P** `src/items/tooltip.js`
- [ ] **E** `src/items/upgrade.js`

### loot

- [ ] **E** `src/loot/debug.js`
- [ ] **P** `src/loot/dropRender.js`
- [ ] **P** `src/loot/index.js`
- [ ] **E** `src/loot/inventoryBridge.js`
- [ ] **P** `src/loot/labels.js`
- [ ] **P** `src/loot/lootSystem.js`
- [ ] **E** `src/loot/visuals.js`

### main.js

- [ ] **P** `src/main.js`

### modes

- [ ] **E** `src/modes/brain.js`
- [ ] **P** `src/modes/companion.js`
- [ ] **E** `src/modes/demo.js`
- [ ] **P** `src/modes/index.js`

### npcs

- [ ] **P** `src/npcs/index.js`

### quests

- [ ] **P** `src/quests/index.js`
- [ ] **P** `src/quests/install.js`
- [ ] **P** `src/quests/markers.js`
- [ ] **P** `src/quests/worldQuests.js`

### render

- [ ] **N** `src/render/camera.js`
- [ ] **N** `src/render/engine.js`
- [ ] **E** `src/render/fx/ash.js`
- [ ] **E** `src/render/fx/beams.js`
- [ ] **E** `src/render/fx/bolts.js`
- [ ] **E** `src/render/fx/common.js`
- [ ] **P** `src/render/fx/debris.js`
- [ ] **P** `src/render/fx/decals.js`
- [ ] **E** `src/render/fx/emitters.js`
- [ ] **P** `src/render/fx/flames.js`
- [ ] **P** `src/render/fx/gallery.js`
- [ ] **P** `src/render/fx/ground.js`
- [ ] **E** `src/render/fx/index.js`
- [ ] **E** `src/render/fx/lightflash.js`
- [ ] **E** `src/render/fx/mist.js`
- [ ] **E** `src/render/fx/numbers.js`
- [ ] **E** `src/render/fx/particles.js`
- [ ] **E** `src/render/fx/patches.js`
- [ ] **E** `src/render/fx/presets.js`
- [ ] **E** `src/render/fx/screen.js`
- [ ] **E** `src/render/fx/shock.js`
- [ ] **E** `src/render/fx/slash.js`
- [ ] **E** `src/render/fx/sprites.js`
- [ ] **E** `src/render/fx/status.js`
- [ ] **E** `src/render/fx/textures.js`
- [ ] **E** `src/render/heroXray.js`
- [ ] **P** `src/render/lights.js`
- [ ] **P** `src/render/occlusion.js`
- [ ] **P** `src/render/post.js`
- [ ] **P** `src/render/shadowMats.js`

### rift

- [ ] **P** `src/rift/index.js`
- [ ] **E** `src/rift/riftGen.js`
- [ ] **E** `src/rift/visuals.js`

### skills

- [ ] **E** `src/skills/graveFx.js`
- [ ] **P** `src/skills/gravecaller.js`
- [ ] **E** `src/skills/hexFx.js`
- [ ] **P** `src/skills/hexweaver.js`
- [ ] **P** `src/skills/index.js`
- [ ] **P** `src/skills/ironclad.js`
- [ ] **P** `src/skills/minions.js`
- [ ] **E** `src/skills/motion.js`
- [ ] **P** `src/skills/skillFx.js`
- [ ] **P** `src/skills/skillPanel.js`
- [ ] **P** `src/skills/skillSystem.js`

### ui

- [ ] **E** `src/ui/bossBar.js`
- [ ] **P** `src/ui/create.js`
- [ ] **P** `src/ui/death.js`
- [ ] **E** `src/ui/devExtras.js`
- [ ] **P** `src/ui/devPanel.js`
- [ ] **P** `src/ui/dialogue.js`
- [ ] **P** `src/ui/difficulty.js`
- [ ] **P** `src/ui/dom.js`
- [ ] **P** `src/ui/economy/blacksmith.js`
- [ ] **P** `src/ui/economy/healer.js`
- [ ] **P** `src/ui/economy/index.js`
- [ ] **P** `src/ui/economy/merchant.js`
- [ ] **P** `src/ui/economy/scrollHud.js`
- [ ] **E** `src/ui/economy/shopGrid.js`
- [ ] **E** `src/ui/economy/style.js`
- [ ] **P** `src/ui/ending.js`
- [ ] **P** `src/ui/hud.js`
- [ ] **P** `src/ui/hud/areaMap.js`
- [ ] **E** `src/ui/hud/buffs.js`
- [ ] **P** `src/ui/hud/frame.js`
- [ ] **P** `src/ui/hud/globes.js`
- [ ] **P** `src/ui/hud/layout.js`
- [ ] **P** `src/ui/hud/skillText.js`
- [ ] **P** `src/ui/hud/skillbar.js`
- [ ] **E** `src/ui/hud/streak.js`
- [ ] **P** `src/ui/icons.js`
- [ ] **P** `src/ui/intro.js`
- [ ] **P** `src/ui/inventory/art.js`
- [ ] **P** `src/ui/inventory/bagPanel.js`
- [ ] **P** `src/ui/inventory/characterPanel.js`
- [ ] **E** `src/ui/inventory/drag.js`
- [ ] **E** `src/ui/inventory/goldHud.js`
- [ ] **P** `src/ui/inventory/icons3d.js`
- [ ] **P** `src/ui/inventory/index.js`
- [ ] **E** `src/ui/inventory/itemGrid.js`
- [ ] **P** `src/ui/inventory/panelStyle.js`
- [ ] **E** `src/ui/inventory/portrait.js`
- [ ] **P** `src/ui/inventory/stashPanel.js`
- [ ] **P** `src/ui/inventory/tooltipView.js`
- [ ] **P** `src/ui/loading.js`
- [ ] **P** `src/ui/map.js`
- [ ] **P** `src/ui/minimap.js`
- [ ] **E** `src/ui/nameplates.js`
- [ ] **P** `src/ui/pause.js`
- [ ] **E** `src/ui/photo.js`
- [ ] **P** `src/ui/questTracker.js`
- [ ] **P** `src/ui/quests.js`
- [ ] **E** `src/ui/rift.js`
- [ ] **P** `src/ui/settingsPanel.js`
- [ ] **P** `src/ui/talents.js`
- [ ] **P** `src/ui/talents/badge.js`
- [ ] **P** `src/ui/talents/emblems.js`
- [ ] **P** `src/ui/theme.css`
- [ ] **P** `src/ui/title.js`
- [ ] **P** `src/ui/ui.js`
- [ ] **P** `src/ui/waypoints.js`

### world

- [ ] **P** `src/world/areas/ashthrone.js`
- [ ] **P** `src/world/areas/belltower.js`
- [ ] **P** `src/world/areas/catacombs.js`
- [ ] **P** `src/world/areas/greyfields.js`
- [ ] **P** `src/world/areas/greyfieldsKit.js`
- [ ] **P** `src/world/areas/hollow.js`
- [ ] **P** `src/world/areas/hollowKit.js`
- [ ] **E** `src/world/areas/rift.js`
- [ ] **P** `src/world/areas/town.js`
- [ ] **E** `src/world/areas/townKit.js`
- [ ] **P** `src/world/dungeon/build.js`
- [ ] **E** `src/world/dungeon/generate.js`
- [ ] **P** `src/world/nav.js`
- [ ] **P** `src/world/props.js`
- [ ] **P** `src/world/spawns.js`
- [ ] **P** `src/world/terrain.js`
- [ ] **P** `src/world/world.js`

### worldsys

- [ ] **P** `src/worldsys/chests.js`
- [ ] **P** `src/worldsys/common.js`
- [ ] **P** `src/worldsys/destructibles.js`
- [ ] **P** `src/worldsys/index.js`
- [ ] **P** `src/worldsys/interact.js`
- [ ] **P** `src/worldsys/placements.js`
- [ ] **P** `src/worldsys/portal.js`
- [ ] **P** `src/worldsys/shrines.js`
- [ ] **P** `src/worldsys/waypoints.js`
- [ ] **P** `src/worldsys/weather.js`

## 6. Entfallene Pfade und mögliche Nachfolger

| Alt | Zu prüfen |
|---|---|
| `core/loop.js` | `engine/core/gameLoop.js` |
| `core/input.js` | `engine/input/inputSystem.js` |
| `render/engine.js` | `engine/core/renderContext.js` |
| `render/camera.js` | `engine/camera/viewCamera.js` |

Diese Zuordnungen sind funktionale Vermutungen, keine belegten Renames.

## 7. Vollständige Asset-Prüfliste

Jede Datei ersetzen oder bei nachgewiesener Nichtnutzung entfernen. Vor dem Löschen sämtliche Referenzen einschließlich GLB-interner Animationen, Materialzuordnungen, Kollisionsdaten, Vorschaubilder und Asset-Generatoren prüfen.

- [ ] `assets/models/env_belltower.glb`
- [ ] `assets/models/env_catacombs.glb`
- [ ] `assets/models/env_fields.glb`
- [ ] `assets/models/env_hollow.glb`
- [ ] `assets/models/env_props.glb`
- [ ] `assets/models/env_town.glb`
- [ ] `assets/models/equipment.glb`
- [ ] `assets/models/hero_gravecaller.glb`
- [ ] `assets/models/hero_hexweaver.glb`
- [ ] `assets/models/hero_ironclad.glb`
- [ ] `assets/models/rigs/archer.glb`
- [ ] `assets/models/rigs/bellWarden.glb`
- [ ] `assets/models/rigs/bloater.glb`
- [ ] `assets/models/rigs/burrower.glb`
- [ ] `assets/models/rigs/burrowerMagma.glb`
- [ ] `assets/models/rigs/ghoul.glb`
- [ ] `assets/models/rigs/ghoulCharred.glb`
- [ ] `assets/models/rigs/ghoulDrowned.glb`
- [ ] `assets/models/rigs/golem.glb`
- [ ] `assets/models/rigs/harrowgast.glb`
- [ ] `assets/models/rigs/imp.glb`
- [ ] `assets/models/rigs/knight.glb`
- [ ] `assets/models/rigs/knightMolten.glb`
- [ ] `assets/models/rigs/motherDrowned.glb`
- [ ] `assets/models/rigs/npcCaptain.glb`
- [ ] `assets/models/rigs/npcChild.glb`
- [ ] `assets/models/rigs/npcElder.glb`
- [ ] `assets/models/rigs/npcHealer.glb`
- [ ] `assets/models/rigs/npcMerchant.glb`
- [ ] `assets/models/rigs/npcSmith.glb`
- [ ] `assets/models/rigs/npcVillagerMan.glb`
- [ ] `assets/models/rigs/npcWren.glb`
- [ ] `assets/models/rigs/shieldbearer.glb`
- [ ] `assets/models/rigs/shieldbearerObsidian.glb`
- [ ] `assets/models/rigs/siltAbbot.glb`
- [ ] `assets/models/rigs/skeleton.glb`
- [ ] `assets/models/rigs/slagjaw.glb`
- [ ] `assets/models/rigs/varkhul.glb`

## 8. Prüfung außerhalb der ursprünglichen Pfade

Besonders `src/engine/`, `src/audio/legacy/oldMusic.js`, `src/audio/score/`, `src/admin/`, `src/workshop/`, `src/portal/`, `src/core/catalog/`, `src/quests/packs/`, `src/quests/sagas/`, `src/entities/animals/`, neue Welt- und Siedlungsmodule sowie kompilierte Kataloge und Übersetzungen prüfen. Neue Pfade sind kein Herkunftsnachweis. Suche nach ASHFALL, Emberwatch, Grey Fields, Ash Throne, Ironclad, Hexweaver, Gravecaller, Bell Warden und Varkhul einschließlich ID-Varianten und Übersetzungen; allgemeine Begriffe wie ash, mother oder guardian nicht blind löschen. Auch HTML-Metadaten, Titelbilder, README, lokale Storage-Schlüssel, Service Worker, Exportdateien und generierte Assets prüfen, sofern vorhanden.

## 9. Abnahme und Nachweis

- [ ] Alle 251 ursprünglichen Pfade und alle aktuellen Dateien sind im Herkunftsregister erfasst.
- [ ] Keine der 86 identischen Projektquelldateien ist unverändert im produktiven Projekt verblieben; keine der 38 GLB-Dateien ist unter einem anderen Namen versteckt.
- [ ] Veränderte und verschobene Implementierungen wurden auf substanzielle Übernahmen geprüft; Hashänderungen allein gelten nicht als Ersatz.
- [ ] Keine ASHFALL-spezifischen Inhalte, aktiven Referenzen oder Fallbacks verbleiben.
- [ ] Alle benötigten Vaelith-Funktionen besitzen eigenständige Implementierungen; bestehende neue Systeme funktionieren weiterhin.
- [ ] Tests für Spielstart, Speichern/Laden, Kampf, Inventar, Quests, Forschung, Zucht, Reisen, Bauen, Siedlungen, Audio und Editoren bestehen.
- [ ] Keine fehlenden Assets, Importfehler, blockierten Quests oder ungewollten Fortschrittsverluste.
- [ ] Abschlussbericht dokumentiert pro Altdatei Ersatzpfad, Maßnahme, Herkunftsnachweis, Test und offenen Punkt.

## 10. Repository-Historie und Grenzen

Die Entfernung aus dem aktuellen Projekt löscht nicht automatisch frühere Git-Commits, Tags, Releases, Forks oder Backups. Eine Historienumschreibung wäre ein separater, destruktiver Auftrag mit Auswirkungen auf Mitentwickler und ist hier nicht vorgesehen. Das Originalarchiv bleibt als externe Prüfgrundlage außerhalb des produktiven Projekts. Historische Dokumentation darf die Herkunft sachlich nennen; falls auch diese entfernt werden soll, ist das separat zu entscheiden. Lizenz- und Urheberrechtshinweise unabhängiger Drittanbieter müssen erhalten bleiben.

Diese Analyse verwendet das ursprüngliche Archiv und die zuvor dokumentierten Hashvergleiche. Eine vollständige aktuelle Quellcode-, Funktions- und Laufzeitanalyse liegt noch nicht vor. Prioritäten und Zielarchitektur sind Vorschläge. Eine seriöse Aufwandsschätzung ist erst nach Inventur, Abhängigkeitsanalyse und Festlegung der Ersatzinhalte möglich. Am Repository wurde nichts verändert.
