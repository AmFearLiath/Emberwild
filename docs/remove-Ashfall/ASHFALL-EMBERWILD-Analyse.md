# ASHFALL → Emberwild / Vaelith
## Technische Herkunft, Bestand und Potenzial für eine modulare Entwicklungsplattform

**Stand:** 15. Dezember 2026  
**Status:** Statische Bestandsanalyse, keine Laufzeitabnahme  
**Ziel:** Dokumentation der technischen Herkunft und Vorbereitung einer eigenständigen modularen Engine (Arbeitstitel NexForge).

---

## 1. Zusammenfassung

ASHFALL bildet das ursprüngliche technische Fundament von Emberwild. Die Weiterentwicklung zu Vaelith hat dieses Fundament nicht vollständig ersetzt, sondern um zahlreiche Systeme ergänzt. Besonders deutlich ist die Kontinuität bei Inventar, Gegenstandsgenerierung, Kampf, Effekten, Bossen, Dungeons und 3D-Ressourcen.

| Kennzahl | ASHFALL | Emberwild |
|---|---:|---:|
| Dateien unter `src/` (alle Dateitypen) | 251 | 498 |
| Dateien unter `assets/` | 38 | 2.625 |
| Ursprüngliche Quellpfade weiterhin vorhanden | 251 | 247 |
| Ursprüngliche Quellpfade mit identischem Inhalt | 251 | 86 |
| Ursprüngliche Modelldateien mit identischem Inhalt | 38 | 38 |

Von den 251 ursprünglichen Quelldateien sind 247 (98,4 %) unter demselben Pfad vorhanden. Davon sind 86 byteidentisch und 161 verändert. Vier ursprüngliche Pfade fehlen. 251 aktuelle Quelldateipfade existierten im Archiv noch nicht. Damit entsprechen 49,6 % der heutigen Quelldateipfade ursprünglichen ASHFALL-Pfaden; 17,3 % der heutigen Quelldateien sind unter demselben Pfad byteidentisch.

**Diese Zahlen sind keine Codezeilen-, Funktions- oder Entwicklungsaufwandsquoten.** Geänderte Dateien können nahezu vollständig erhalten oder vollständig ersetzt worden sein. Vorhandene Dateien können ungenutzt sein. Neue Pfade können ausgelagerten Altcode enthalten.

## 2. Quellen und Verfahren

- ASHFALL: bereitgestelltes Archiv `ASHFALL-ultracode.zip`, Verzeichnis `ASHFALL-ultracode/`; Archivstand laut Dateizeitstempeln Oktober 2026.
- Emberwild: [Repository](https://github.com/AmFearLiath/Emberwild), [untersuchter Commit](https://github.com/AmFearLiath/Emberwild/tree/6a97ee101597571c18ee67253f1636cf5f1c9d4c).
- ASHFALL-README und Archivstruktur; Emberwild-Dateibaum und Git-Blob-Hashes, ergänzt um die bereits eingesehene README und Commit-Historie.
- Für Archivdateien wurde der Git-Blob-Hash als SHA-1 über `blob <Byteanzahl>\0<Dateiinhalt>` berechnet und mit den GitHub-Hashes verglichen. Vendor-Bibliotheken, Dokumentation und Startdateien sind nicht in den Quellcodekennzahlen enthalten.
- Ein vollständiger lokaler Git-Clone war wegen fehlender Netzwerkauflösung nicht möglich. Der GitHub-Dateibaum war vollständig verfügbar. Eine zeilenweise Analyse sämtlicher veränderter Dateien, ein Importgraph und Laufzeittests wurden nicht durchgeführt.

## 3. Ursprünglicher Funktionsumfang von ASHFALL

ASHFALL beschreibt sich als browserbasiertes isometrisches 3D-Dark-Fantasy-Action-RPG auf Basis nativer JavaScript-Module und Three.js r186. Die ursprüngliche README dokumentiert drei Klassen (Ironclad, Hexweaver, Gravecaller), Emberwatch als Stadt, Grey Fields, Glockenturm, mehrstufige Katakomben und Lavahöhlen, Ash Throne, drei Storybosse und drei Minibosse, Schwierigkeitsstufen und zeitbegrenzte Rifts.

Bereits vorhanden waren Inventar mit Drag-and-drop, Ausrüstung, Lager, Händler, Schmied, Heiler, Beute, Talente, Fertigkeiten, Quests, Wegpunkte, Begleiter- und KI-Demomodus, Fotomodus, lokale Spielstände, prozedurales Audio und visuelle Effekte. Diese Systeme sind daher nicht pauschal als Neuerfindungen von Emberwild zu betrachten.

## 4. Dateibasierte Bestandsmatrix

| Bereich unter `src/` | Alt | Gleicher Pfad | Identisch | Verändert | Fehlender Pfad |
|---|---:|---:|---:|---:|---:|
| `audio` | 17 | 17 | 0 | 17 | 0 |
| `bosses` | 8 | 8 | 5 | 3 | 0 |
| `combat` | 15 | 15 | 12 | 3 | 0 |
| `core` | 14 | 12 | 5 | 7 | 2 |
| `data` | 18 | 18 | 2 | 16 | 0 |
| `entities` | 10 | 10 | 3 | 7 | 0 |
| `game` | 9 | 9 | 2 | 7 | 0 |
| `inventory` | 7 | 7 | 6 | 1 | 0 |
| `items` | 9 | 9 | 6 | 3 | 0 |
| `loot` | 7 | 7 | 3 | 4 | 0 |
| `modes` | 4 | 4 | 2 | 2 | 0 |
| `npcs` | 1 | 1 | 0 | 1 | 0 |
| `quests` | 4 | 4 | 0 | 4 | 0 |
| `render` | 30 | 28 | 19 | 9 | 2 |
| `rift` | 3 | 3 | 2 | 1 | 0 |
| `skills` | 11 | 11 | 3 | 8 | 0 |
| `ui` | 56 | 56 | 13 | 43 | 0 |
| `world` | 17 | 17 | 3 | 14 | 0 |
| `worldsys` | 10 | 10 | 0 | 10 | 0 |
| `main.js` | 1 | 1 | 0 | 1 | 0 |
| **Gesamt** | **251** | **247** | **86** | **161** | **4** |

### 4.1 Vollständig identische Quelldateien

Die folgenden Pfade sind relativ zu `src/`. Identität bedeutet gleicher Git-Blob-Hash, nicht automatisch eigenständige Nutzbarkeit.

| Bereich | Identische Dateien |
|---|---|
| Bosses | `bellWarden.js`, `guardians.js`, `mother.js`, `moves.js`, `varkhul.js` |
| Combat | `aoe.js`, `dummies.js`, `groundEffects.js`, `impact.js`, `mods.js`, `orbs.js`, `projectiles.js`, `scaling.js`, `status.js`, `telegraph.js`, `tuning.js`, `warmup.js` |
| Core | `events.js`, `pool.js`, `rng.js`, `spatial.js`, `stubs.js` |
| Data | `economy.js`, `items/bases.js` |
| Entities | `heroMarker.js`, `monsters/combatBridge.js`, `monsters/elites.js` |
| Game | `feel.js`, `killstreak.js` |
| Inventory | `durability.js`, `equipment.js`, `grid.js`, `inventory.js`, `stash.js`, `upgrades.js` |
| Items | `index.js`, `itemGen.js`, `itemStats.js`, `names.js`, `prng.js`, `upgrade.js` |
| Loot | `debug.js`, `inventoryBridge.js`, `visuals.js` |
| Modes | `brain.js`, `demo.js` |
| Rendering | `heroXray.js`; unter `fx/`: `ash.js`, `beams.js`, `bolts.js`, `common.js`, `emitters.js`, `index.js`, `lightflash.js`, `mist.js`, `numbers.js`, `particles.js`, `patches.js`, `presets.js`, `screen.js`, `shock.js`, `slash.js`, `sprites.js`, `status.js`, `textures.js` |
| Rifts | `riftGen.js`, `visuals.js` |
| Skills | `graveFx.js`, `hexFx.js`, `motion.js` |
| UI | `bossBar.js`, `devExtras.js`, `economy/shopGrid.js`, `economy/style.js`, `hud/buffs.js`, `hud/streak.js`, `inventory/drag.js`, `inventory/goldHud.js`, `inventory/itemGrid.js`, `inventory/portrait.js`, `nameplates.js`, `photo.js`, `rift.js` |
| World | `areas/rift.js`, `areas/townKit.js`, `dungeon/generate.js` |

### 4.2 Nicht mehr unter dem ursprünglichen Pfad vorhandene Dateien

| ASHFALL-Pfad | Möglicher funktionaler Nachfolger in Emberwild |
|---|---|
| `src/core/loop.js` | `src/engine/core/gameLoop.js` |
| `src/core/input.js` | `src/engine/input/inputSystem.js` |
| `src/render/engine.js` | `src/engine/core/renderContext.js` |
| `src/render/camera.js` | `src/engine/camera/viewCamera.js` |

Die Zuordnung ist funktional naheliegend, aber keine nachgewiesene Git-Rename-Historie.

## 5. Technische Entwicklung nach Systembereichen

| System | ASHFALL-Grundlage | Emberwild-Erweiterung bzw. aktueller Bestand | Empfehlung für die Engine |
|---|---|---|---|
| Core | Events, RNG, Pooling, räumliche Abfragen, globaler Kontext | Separater Engine-Bereich, Registries/Kataloge, Regeln, Unlocks, Lokalisierung, IndexedDB | Kleine generische Dienste; globalen Spielkontext durch explizite Schnittstellen ersetzen |
| Rendering | Three.js, Kamera, Licht, Postprocessing, Effekte | Engine-Renderkontext, adaptive Auflösung, Vegetation und erweiterte Umgebung | Renderer, Kamera, VFX und Qualitätsprofile als getrennte Module |
| Charaktere | Spieler, Modelle, Gegner und drei Klassen | CharacterKit, CrowdRenderer, erweiterte NPCs und Tiere | Entitäten, Animation, Steuerung und Klasseninhalte trennen |
| Kampf | Projektile, Flächeneffekte, Status, Schadensskalierung | Talentmodifikatoren und erweiterte Integration | Generische Schadens- und Effektpipeline; Klassenregeln als Daten/Erweiterungen |
| Bosse | Bell Warden, Mother, Varkhul, Guardians | Ormrath mit eigenem Modell und Schauplatz | Bossphasen, Auslöser und Encounter-Regeln abstrahieren; konkrete Bosse als Content Pack |
| Inventar | Grid, Ausrüstung, Lager, Haltbarkeit, Upgrades | Erweiterte UI und Katalogintegration | Sehr guter Extraktionskandidat; Slots und Regeln konfigurierbar machen |
| Gegenstände | Generator, Stats, Affixe, Namen, Seltenheit | Item Manager, kompilierter Katalog, Icons und zusätzliche Daten | Item-Schema, Generator, Editor, Icons und Spiel-UI entkoppeln |
| Beute | Drop-System, Visualisierung und Inventarbrücke | AutoLootCoordinator und veränderte Drop-Logik | Loot-Tabellen, Drop-Regeln und Darstellung separat |
| Fähigkeiten | Drei konkrete Klassen, Skill-System und Effekte | Überarbeitete Fertigkeiten und Talentintegration | Generisches Ability-System plus optionale Klassenpakete |
| Talente | Ursprüngliche Talentlogik | Resonanzgeflecht, neue Oberfläche und Entwicklungspfade | Konfigurierbarer Graph für Talente, Forschung und Freischaltungen |
| NPCs | Dialoge, Dienste, Gegner-KI | VillagerAI, NPC-Editor, Bevölkerung und Siedlungsbezug | Verhalten, Navigation, Dialog, Dienste und optionale KI-Anbindung getrennt |
| Begleiter | Companion- und Demo-Modus, Brain | Weiterentwickelter Companion-Modus | Generische Agentensteuerung; nicht mit Tierbegleitern gleichsetzen |
| Tiere | Kein eigener Tiermodulordner | `entities/animals/`, Genetik, Auren, Reittierausrüstung, Zucht-UI | Animal Core, Mounts, Pets, Husbandry, Genetics, Research |
| Quests | Questlogik, Marker, Weltquests | Quest-Packs, Bedingungen, Compiler, Sagas, WorldRouter | Quest-Runtime, Editor, Dialog und Storygenerator als Module |
| Welt | Vorgegebene Gebiete, Terrain, Navigation | Provinzen, Weltmanifest, Ardun/Uldrun, Dörfer und Siedlungsgenerator | World, Terrain, Regions, Settlements, Underworld, Navigation |
| Dungeons | Prozeduraler Generator und Mesh-Bau | Engine-Dungeon-Module, Editor und Playtest-Engine | Generator, Mesh-Builder, Editor und Encounter-Integration |
| Rifts | Generator, Zeit-/Kampfmechanik, Visualisierung | Veränderte Runtime-Integration | Optionales Instanz-/Challenge-Modul |
| Bauen | Platzierungen und Weltobjekte | BuildMode, Baukatalog, Blueprint-System, Workshop, Stockwerke | Construction Runtime, 3D Studio, Building/Interior Editor |
| Wirtschaft | Händler, Gold, Schmied, Heiler | Siedlungswirtschaft, Arbeiter, Krisen, Balance | Währungen, Handel, Produktion, Dienste, Balancing |
| Audio | DSP, Synthese, Worker, Rezepte und Musik | Score-Engine, Instrumente, Kompositionsstudio, Legacy-Musik | Audio Core, SFX, Music Director, Composer Studio |
| UI | HUD, Inventar, Dialoge, Karten, Menüs | Zusätzliche Styles, Tier-, Bau-, Siedlungs- und Weltoberflächen | UI-Registry, Theme-System, modulbezogene Views |
| Plattform | Statischer Browserstart und lokale Spielstände | Portal, Wiki, Auth, Admin, optionaler Server | Project Hub, CMS, Publishing, Auth und Storage Adapter |

Die Tabelle beschreibt vorhandene Strukturen und vorgeschlagene Modulgrenzen. Sie ist keine Zusicherung, dass jede genannte Funktion vollständig fertig oder unabhängig lauffähig ist.

## 6. 3D-Assets und Animationen

Alle 38 ursprünglichen GLB-Dateien liegen im untersuchten Emberwild-Stand unter identischem Pfad und mit identischem Git-Blob-Hash vor. Der ursprüngliche Assetbestand umfasst 32.660.024 Bytes (rund 31,15 MiB).

| Kategorie | Anzahl | Beispiele |
|---|---:|---|
| Umgebung | 6 | `env_props`, `env_town`, `env_fields`, `env_hollow`, `env_catacombs`, `env_belltower` |
| Helden | 3 | `hero_ironclad`, `hero_hexweaver`, `hero_gravecaller` |
| Ausrüstung | 1 | `equipment` |
| NPC-Rigs | 8 | Captain, Child, Elder, Healer, Merchant, Smith, VillagerMan, Wren |
| Gegner- und Boss-Rigs | 20 | Ghoul, Archer, Skeleton, Golem, BellWarden, MotherDrowned, Varkhul und Varianten |
| **Gesamt** | **38** | **38 identisch** |

Emberwild ergänzt diesen Bestand unter anderem durch Tiermodelle, Gebäude, Props, Texturen, Icons und Vorschaubilder. Die Zahl 2.625 umfasst alle Dateien unter `assets/`, nicht ausschließlich 3D-Modelle.

Für eine neue Engine sollten Modelle und Animationen über eine Asset Registry mit stabilen IDs, Metadaten, Herkunft, Lizenz, Abhängigkeiten und Vorschauen verwaltet werden. ASHFALL-spezifische Modelle gehören in ein optionales Content Pack, nicht in den Engine-Kern. Die ursprüngliche README beschreibt die Assets als eigens für das Projekt erstellt; die tatsächlichen Nutzungs- und Weitergaberechte sind vor einer Veröffentlichung separat zu prüfen, insbesondere bei später hinzugekommenen Drittanbieter-Assets.

## 7. Empfohlene Modulstruktur

| Paket | Inhalt | Ausgangspunkt | Priorität |
|---|---|---|---|
| Core SDK | Lifecycle, Events, Services, Schemas, Versionierung | ASHFALL + Emberwild Core | P0 |
| Rendering | Szene, Kamera, Loop, Ressourcenfreigabe | Emberwild Engine | P0 |
| Asset Manager | Import, Registry, Vorschau, Lizenzmetadaten | Asset-Loader und Kataloge; Manager neu | P0 |
| Project Studio | Projektverwaltung, Editor-Registry, Undo/Redo | Admin/Workshop als Referenz; Shell neu | P0 |
| Inventory | Grid, Container, Transfer, Lager | ASHFALL/Emberwild Inventory | P1 |
| Items | Generator, Eigenschaften, Katalog und Editor | Beide Stände | P1 |
| Audio | DSP, SFX, Score, Composer | Emberwild Audio | P1 |
| Dungeon | Generator, Mesh-Bau, Editor, Playtest | Beide Stände | P1 |
| VFX | Effekte, Partikel, Presets | Beide Stände | P1 |
| Building | Baupläne, Snapping, Stockwerke | Emberwild Workshop | P1 |
| Animation Manager | Clips, Rigs, Zustände, Retargeting | CharacterKit/GLB-Rigs; Manager neu | P2 |
| World | Terrain, Regionen, Siedlungen, Unterwelt | Emberwild World | P2 |
| Gameplay | Kampf, Skills, Talente, Beute, Wirtschaft | Beide Stände | P2 |
| NPC & Companions | Verhalten, Dienste, Begleiter | Beide Stände | P2 |
| Animals | Reittiere, Begleittiere, Zucht, Genetik | Emberwild | P2 |
| Narrative | Quests, Dialoge, Sagas, Progression | Emberwild | P2 |
| Web & Themes | CMS, Wiki, öffentliche Kataloge, Themes | Emberwild Portal | P3 |
| Extensions | Plugins, Mods, Content Packs, KI-Schnittstellen | Überwiegend neu | P3 |

Prioritäten sind Architekturvorschläge, keine bereits beschlossene Roadmap. Ein Modul sollte bei Bedarf Runtime, Editor, Schema, UI, Lokalisierung, Tests, Migrationen und Dokumentation mitbringen. Optionale Integrationen dürfen keine versteckten Pflichtabhängigkeiten erzeugen.

## 8. Migrationsstrategie

1. Beide Ausgangsstände unverändert sichern und Herkunft pro Datei dokumentieren.
2. Vollständigen Import- und Abhängigkeitsgraphen erstellen; insbesondere `src/core/G.js`, `src/main.js`, DOM-Zugriffe, Storage-Schlüssel, Assetpfade und globale Zustände untersuchen.
3. Für veränderte Dateien einen Drei-Wege-Vergleich aus Archiv, aktuellem Stand und gewünschter Modulgrenze durchführen. Älteren Code nicht allein aufgrund geringerer Größe bevorzugen.
4. Modulverträge und Testumgebung definieren: Manifest, Version, Pflicht-/optionale Abhängigkeiten, Services, Events, Datenmigration, Initialisierung und Freigabe.
5. Zunächst kleine, überprüfbare Systeme extrahieren: RNG, Events, Pooling, Inventar-Grid, Dungeon-Generator und VFX-Helfer.
6. Je Modul einen unabhängigen Test-Host und einen Emberwild-Adapter implementieren. Bestehende Spielstände und Funktionen durch Regressionstests schützen.
7. ASHFALL und Vaelith als unterschiedliche Content-/Referenzprojekte verwenden; zusätzlich ein genrefernes Minimalprojekt zur Prüfung der Generalisierung erstellen.
8. Erst nach bestandener Abnahme den ursprünglichen Emberwild-Code durch die gemeinsame Modulschnittstelle ersetzen. Keine vorschnelle Entfernung funktionierender Systeme.

## 9. Abnahmekriterien

- Modul funktioniert in einem Minimalprojekt ohne Vaelith-spezifische Daten.
- Keine direkten Importe aus einem konkreten Spielprojekt in generische Module.
- Alle Pflichtabhängigkeiten sind deklariert; fehlende optionale Module führen nicht zu Abstürzen.
- Daten und Spielstände sind versioniert; Migration und Wiederherstellung sind getestet.
- Editor und Runtime nutzen dasselbe validierte Datenschema.
- Assets sind referenzierbar, austauschbar und lizenzrechtlich dokumentiert.
- Tests decken Kernfunktionen, Modul-Lifecycle und Integration ab.
- Unveränderte ASHFALL-Dateien werden nicht automatisch als fehlerfrei oder unabhängig betrachtet.

## 10. Offene Prüfpunkte

Eine belastbare Aussage zum Anteil der ursprünglichen Codezeilen erfordert den vollständigen aktuellen Quellcode, eine Diff-Analyse einschließlich umbenannter Dateien sowie eine Prüfung auf verschobene oder kopierte Funktionen. Eine Laufzeitprüfung muss klären, welche alten Gebiete, Bosse, Assets und Systeme tatsächlich noch aktiv verwendet werden. Ebenso offen sind die vollständigen Modulabhängigkeiten, Lizenzprüfung und Aufwandsschätzung pro Extraktion.

## 11. Fazit

ASHFALL ist weiterhin ein deutlich nachweisbarer Bestandteil von Emberwild. Fast alle ursprünglichen Quellpfade und sämtliche ursprünglichen Modelldateien sind erhalten. Zugleich hat sich der Quellbestand nahezu verdoppelt, und neue Systeme für Weltgenerierung, Tiere, Siedlungen, Story, Audio und Administration erweitern das ursprüngliche Action-RPG erheblich.

Für die neue Entwicklungsplattform ist deshalb weder ein vollständiger Neubau noch ein unveränderter Fork sinnvoll. Empfohlen wird eine kontrollierte Extraktion der jeweils besten vorhandenen Implementierung, ergänzt um generische Schnittstellen, modulare Editoren und projektunabhängige Datenmodelle. ASHFALL bleibt dabei als historische Referenz und möglicher zweiter Testfall erhalten; Vaelith dient als umfangreiches Referenzspiel.
