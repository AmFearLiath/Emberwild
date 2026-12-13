# Vaelith – Qualitätsaudit vom 13. Dezember 2026

## Nachprüfung mit Live-Dungeon-Editor

**Vor der nächsten Nutzung für längere Bauarbeiten hat die widersprüchliche Speicherbestätigung höchste Priorität.** Sie kann dazu führen, dass jemand nach einem fehlgeschlagenen Schreibvorgang den Editor verlässt. Im Spiel selbst bleiben die abgeschnittene Leiste und die Platzierung am Brunnen die ersten sichtbaren Korrekturen.

Die folgenden Ergebnisse ergänzen die sieben Aufnahmen der ersten Prüfung um sieben weitere. Der neue Durchgang lief in frischen Chromium-Profilen mit 1280 × 720, niedriger Qualität und play.html?dungeon=new. Die ersten Spielbilder weiter unten stammen aus dem vorherigen Durchgang. Der neue Test konzentrierte sich auf die Verbindung von Bauen, Spielen und Rückkehr. Beim ersten Automatisierungsversuch hatte das Namensfeld den Fokus. Nach Bestätigung über „Loslegen“ war der Test über die Schaltflächen erreichbar.

### Was im aktuellen Arbeitsbaum tatsächlich läuft

Die ältere Modulkarte in werkzeuge-daten.md reicht für diesen Ablauf nicht mehr aus. src/admin/pages/dungeons.js öffnet G.openDungeonEditor oder verweist auf play.html. src/main.js lädt src/dungeon/editor/index.js erst beim Öffnen, installiert installDungeonWays und registriert Dungeongebiete. DungeonEditor.open führt in dgn:editor. Werkzeuge und Vorlagen liegen in tools.js und stamps.js im selben Verzeichnis. ui.js bietet Klasse, Stufe, Startpunkt und Unverwundbarkeit an. Die Prüffigur durchläuft G.flow.continueGame. Die Bibliothek in src/dungeon/library.js speichert unter emberwild.dungeons im lokalen Browser. src/dungeon/ways.js berücksichtigt beim Gebietseintritt freigegebene Dokumente mit passendem Gebiet und passender Ebene. Die lokale Freigabe allein belegt keine Verteilung an andere Spieler.

| Nachweis | Ergebnis |
|---|---|
| [Auswahl](werkstatt.jpg) und [Bauansicht](bau.jpg) | Die Materialbilder vermitteln die Themen unmittelbar. Goldene Auswahlrahmen und dunkle Tafeln passen zum Spiel. Bei 720 Pixeln Höhe endet die sichtbare Vorlagenliste mitten im Beckenraum. Die kontextbezogenen Tastenhilfen sind nützlich, verdecken aber einen Teil des Bodenmarkers. |
| [Prüfheld](probe.jpg) und [Rückkehr](rueckkehr.jpg) | „Testen“ und „Betreten“ führten von dgn:editor nach dgn:dhx40gm. F8 öffnete erneut denselben Entwurf. Die Charakterliste im Arbeitsspeicher enthielt nacheinander 0, 1 und 0 Einträge. Dieser Test mit leerem Profil belegt keine Isolation bereits vorhandener Helden oder gemeinsamer Freischaltungen. |
| [Speicherfehler](speicher.jpg) | Nach der Rückkehr wurde im flüchtigen Testprofil ausschließlich das Schreiben des Dungeon-Schlüssels per simuliertem Fehler abgewiesen. Unmittelbar nach Strg+S ergab die Textabfrage gleichzeitig „nicht gespeichert“ und „Gespeichert.“. Der interne Zustand war fehler. Die kurzlebige Meldung kann beim späteren Bildschirmfoto bereits fehlen. Kein tatsächlicher Verlust eines Nutzerentwurfs wurde getestet. |

### Innenraumstudie mit der Vorlage Thronsaal mit Podest

Für einen zweiten Entwurf wurde die Vorlage über die Editorfunktion paste bei Rasterposition (−4, −6) eingesetzt und die Ankunft auf (1, 4) gesetzt. Das Thema war Gruft. Die [Spielkamera](saal.jpg) zeigt den Ankunftsbereich. Die [manuelle Sichtachse](podest.jpg) von (1 / 2,1 / 5) zum Podest zeigt die räumliche Komposition. Dies ist ein reproduzierbarer Musterraum, kein Beleg für einen Thronsaal in Hallstein.

**Architektur und Ausstattung.** Die 18 × 18 m große Vorlage podest in src/dungeon/editor/stamps.js setzt vier Säulen, den erhöhten Sitz, einen zentralen Aufgang, Geländer und acht Lichter. Die paarigen Säulen rahmen die Mittelachse gut. Die niedrige Brüstung trennt die Audienzfläche vom Sitz, ohne den Blick zu versperren. In der frontalen Ansicht enden die seitlichen Pfeiler frei vor dunklem Hintergrund. Ob dort durch die Kameradarstellung ein Abschluss ausgeblendet wird, bleibt offen. Vor baulichen Änderungen dieselbe Stelle mit regulärer Kamera und sichtbarer Decke vergleichen.

**Material und Raumwirkung.** Die grünlichen Steinflächen und das helle Zeichen geben der Gruft einen eigenen Charakter. Der dunkle Sitz verschmilzt mit der Rückwand. Helle Linien an der Podestkante ziehen mehr Aufmerksamkeit auf sich als die Sitzfläche. Als erste Variante die vorhandenen hinteren Lichter seitlich ausrichten und die Kontur der Lehne gegen den Stein prüfen. Die Mitte für Bewegung freihalten. Bei einer bewohnten Burgvariante einen seitlichen Wartebereich und einen bewachten Zugang vorsehen. Der leere Zeremonialraum ist als Gruft plausibel. Das Mobiliar sollte von der Nutzung abhängen. Die Bildursache der hellen Linien ist ungeklärt.

**Spielerführung.** Im normalen Ausschnitt ist beim gewählten Eintritt viel Boden zu sehen, der Thron liegt außerhalb des Bildes. Zwei wiederkehrende Steinbänder entlang der Achse könnten den Aufgang schon am Eingang ankündigen. Erst mit gedrehter Kamera und anderer Ankunft prüfen. Im leeren Testraum erscheinen „Aleits letztes Wort“ und der Auftrag zur Kräuterhütte. Im Saal überlagert die Meldung zum Schwierigkeitsgrad Nightmare das zentrale Zeichen. Diese Ablenkung ist im Testmodus ohne manuellen Gebietssprung reproduziert. Ob eine Freischaltung dauerhaft gespeichert wird, ist offen.

### Ergänzungen zum Maßnahmenplan

| Zeit und Rang | Änderung und Beleg | Risiko und Abnahme |
|---|---|---|
| Sofort P0 | In src/dungeon/editor/index.js fängt saveNow den Fehler ab, danach meldet der Zweig für KeyS bedingungslos Erfolg. _close fährt ebenfalls fort. Einen eindeutigen Rückgabewert verwenden und beim Schließen nach Fehler den Entwurf zur Wiederholung oder zum Export offen halten. | library.save stellt bei Schreibfehler den alten Bibliotheksstand wieder her. Export deshalb aus dem aktuellen Entwurf prüfen. Mit geänderter Raumgeometrie automatisches Speichern nach 900 ms, Strg+S, Verlassen und erneutes Laden testen. Erfolg erst nach bestätigtem Schreiben melden. |
| Kurzfristig P1 | validate setzt bei einer Ausnahme die Befundliste auf leer. ui.js zeigt bei leerer Liste „Alles in Ordnung“. Einen eigenen Zustand „Prüfung fehlgeschlagen“ vorsehen. In check.js werden identische Meldungen pro Ebene nach Text zusammengefasst. Bei mehreren betroffenen Orten alle Ziele erreichbar machen. | Statisch belegte Fehlerpfade. Keine Prüfausnahme im normalen Durchlauf beobachtet. Mit zwei gleichen Fehlern und einer simulierten Ausnahme prüfen. Den bewusst möglichen Test trotz Warnungen erhalten. |
| Kurzfristig P1 | Bei dgnTest in src/dungeon/editor/index.js, src/quests/install.js und src/ui/questTracker.js die normalen Kampagnenmeldungen prüfen. Für reine Raumtests ausblenden, für einen gezielten Questtest zuschaltbar halten. | Mit einem vorbereiteten Testprofil vor und nach F8 sowie nach Abbruch Charakterliste, letzten Helden, Lager und Freischaltungen vergleichen. Die reguläre Kampagne muss unverändert weiterlaufen. |
| Kurzfristig P2 | In src/dungeon/editor/ui.js und editor.css die Tastenhilfe bei niedriger Höhe kompakter machen und weitere Vorlagen am unteren Rand kenntlich machen. | Bei 960 × 600 und 1280 × 720 mit Maus und Tastatur prüfen. Die Hilfe darf den anvisierten Bodenpunkt nicht verdecken. |
| Nächster Abschnitt P2 | Lichtversuch im Thronsaal zuerst an einer Kopie der Vorlage durchführen. src/dungeon/lamps.js und src/dungeon/editor/index.js getrennt betrachten, da _lightOn zusätzliches Arbeitslicht erzeugt. | Aus identischer Position mit und ohne Arbeitslicht sowie im Spiel vergleichen. Sitz und Stufen müssen ohne Aufhellung der gesamten Gruft lesbar bleiben. |
| Größeres Projekt P3 | Für mehrere Ebenen einen vollständigen Weg vom Welteingang über Schlüssel, Schalter und Rückweg bis zum erneuten Laden prüfen. src/dungeon/ways.js, run.js, area.js und editor/check.js gemeinsam abdecken. | Eine statische Prüfung ersetzt keinen durchlaufenen Weg. Erst bei nachgewiesenen Abweichungen Regeln zusammenführen. Der ältere Katakombengenerator bleibt ein eigener Aufruferpfad. |

Der Ordner src/dungeon/ war bei der Nachprüfung in Git unversioniert. Vor einer Auslieferung aus einem frischen Checkout die Verfügbarkeit der importierten Dateien prüfen. Die neue Stichprobe deckt weder das Veröffentlichen von Eingängen noch die vollständige Bearbeitung aller Themen, Kampftests auf mehreren Ebenen oder eine Wiederherstellung nach Browserabsturz ab.

## Ursprüngliche Spielprüfung

**Erste Priorität haben die Lesbarkeit der Siedlungsleiste und die räumliche Ordnung am Hallsteiner Brunnen.** Beide Probleme sind im laufenden Spiel sichtbar und lassen sich lokal bearbeiten. Die stärkste Szene der Stichprobe ist die Vorstellung des Taktgebers. Ihre Bildführung sollte als Maßstab für weitere Begegnungen dienen.

## Grundlage und Beleggrenzen

Grundlage sind die sieben Texte ab [README](README.md), der lokale Arbeitsbaum einschließlich laufender Änderungen und zwei isolierte Chromium-Sitzungen über Playwright und tools/serve.py. Pfade gelten ab Projektwurzel. **Bild** bezeichnet den sichtbaren Zustand, **Code** eine statisch geprüfte Regel, **Hypothese** eine noch zu prüfende Ursache oder Spielerwirkung. Die gestalterischen Urteile sind Empfehlungen.

Über play.html mit autostart=1, nointro=1, seed=1234 und Standardklasse Ironclad. Erster Lauf mit area=town, quality=medium und 960 × 600. Anschließend Position direkt gesetzt und Gebiete über G.world.load mit force geladen. Alle fünf Stichproben meldeten playing. Zweiter Lauf mit area=belltower, quality=low und 1100 × 650. Die Figur wurde bei (4, 2) in der Arena platziert. Ab der ersten Hofaufnahme bzw. vor dem Bosskontakt war Unverwundbarkeit aktiv. Software-WebGL zugelassen. Kein Leistungsvergleich zwischen den Läufen. Zustände unmittelbar vor der Aufnahme abgefragt, ohne bildgenaue Synchronisation.

| Originalaufnahme | Ort oder Zustand | Prüfzweck |
|---|---|---|
| [Hof](hof.jpg) | town (1,6 / 8,6) | Ankunft, Truhe, Pflaster |
| [Torstraße](tor.jpg) | town (0 / −35) | Wachbereich, Vegetation, Wegweiser |
| [Markt](platz.jpg) | town (12 / 10) | Stände, Quellbrunnen und Interaktion |
| [Turmeingang](belltower.jpg) | belltower (9,96 / 5,75) | Schwelle und Lichtführung |
| [Kräuterhütte](greyfields.jpg) | greyfields (55,91 / 104,23) | Aleit und Zielanzeige |
| [Vorstellung](boss0.jpg) | cinematic / intro, Phase 1 | Figur und Inszenierung |
| [Kampf](boss1.jpg) | playing / fight, Phase 1 | Silhouetten und Anzeigen |

Die Sprünge umgehen Wegfindung, Zugangsvoraussetzungen und regulären Questfortschritt. Entfernungen zur Kräuterhütte im Turm und Positionen neben Gegenständen belegen daher weder einen Questfehler noch durchlässige Kollisionen. Standbilder erlauben keine Aussage über flüssige Übergänge, Eingabeverzögerung oder Balance.

## Hallstein von innen

**Bild und Code.** Die Burg funktioniert hier als bewohntes Dorf innerhalb der Mauer. In src/world/areas/town.js verbindet VILLAGE die Torstraße mit dem Markt und den Handwerksgassen. Die unterschiedlichen Pflasterformate, das Gras in den Fugen, das warme Feuer und die gestreiften Dächer vermitteln Nutzung und Orientierung. An der Torstraße trennt der Wechsel vom Stein zum bewachsenen Rand die Laufspur vom Wachposten. Diese freie Mitte erhalten. Zusätzliche Ausstattung an die Ränder der Arbeitsbereiche binden.

**Markt.** Im [Bild](platz.jpg) erscheint ein Fass direkt in der Wasserfläche am linken Beckenrand. Der Stand dahinter lässt kaum Abstand erkennen. Der Fassstand in town.js bei (8,6 / 10,6) liegt nur rund 2,21 m vom Brunnen in src/worldsys/interactiveDecor.js bei (8,8 / 12,8) entfernt. Dort sind Radius 2,2 und Interaktionsradius 2,6 hinterlegt. Die Standdekoration wird zusätzlich gedreht und versetzt. Der Bildkonflikt ist belegt, eine geometrische Durchdringung bleibt offen. Erst aus zwei Blickrichtungen prüfen, dann Fassgruppe samt Stand ausrichten. Den Zugang von der Gasse, eine freie Schöpfseite und einen sichtbaren Stellplatz für die Ware schaffen. Versetzte Nutzerobjekte und gespeicherte Layouts separat testen.

Das gleichmäßig hellblaue Wasser hebt sich stark vom warmen, gegliederten Stein ab. Zunächst Material und WaterCrystal im Modell assets/models/custom/decor_stone_fountain.glb getrennt betrachten. Eine dunklere Kontaktzone am Beckenrand testen, die kühle Farbe als Erkennungszeichen erhalten. Das globale Licht dafür unverändert lassen.

**Geschlossene Räume bleiben offen.** Die Aufnahme der Torstraße zeigt den Vorbereich. Ein möblierter Burghauptsaal oder ein begehbarer Turmraum wurde nicht nachgewiesen. buildWalkableHallsteinWalls lädt Tor und Türme, town.js wählt bei fehlenden Modellen Ersatzobjekte. src/worldsys/houseColliders.js berücksichtigt umschlossene Flächen. Daraus lässt sich keine Aussage über die Einrichtung einzelner Zimmer ableiten. Vor Innenausbau zunächst pro Eingang begehbare Flächen, Treppenanschlüsse und Kameraverdeckung erfassen. Als ersten Prüfbereich die Torwache wählen. Von außen prüfen, ob der Durchgang lesbar bleibt, von innen, ob Wachposition, Sitzplatz, Lichtquelle und Ablage sinnvoll zueinander stehen. Nur bei zugänglichen Räumen die Einrichtung aus beiden Kameraperspektiven und bei Nacht beurteilen. Neue Innenräume wären eine eigene Umfangsentscheidung.

## Licht, Landschaft und Blickführung

**Bild.** Bei Aleit liegen Feuerkorb, leuchtender Zielkristall und goldener Ring dicht beieinander. Der Blick fällt zuerst auf die helle Fläche über der Bank. Die sitzende Figur ist über dem gleichmäßig dichten Gras schwächer konturiert. Eine schmale abgetretene Stelle zwischen Bank und Hütte würde den Ort erden. Im Gesprächsradius die Leuchtstärke des Kristalls zurücknehmen, sobald der Hinweis auf Aleit sichtbar ist. Außerhalb dieses Radius die Fernwirkung bewahren.

**Code.** src/quests/markers.js erzeugt Halo, Lichtschacht und Ring mit additiven Materialien. src/engine/core/renderContext.js setzt ACESFilmicToneMapping und schaltet Schatten nach Profil. src/render/post.js steuert Bloom. Daher zuerst Marker und Vegetation in src/world/areas/greyfields.js getrennt vergleichen. Ein zu hoher globaler Bloom-Wert ist nicht belegt. Der Klangturm gewinnt gerade durch den Wechsel von warmem Boden zu kalten Lichtbahnen und dunklem Rand. Den klaren radialen Boden für Angriffswarnungen freihalten.

## Figuren, Kampf und Bedienung

**Bild und Laufzeit.** In der Vorstellung rahmen die schrägen Lichtbahnen die breite Figur ein. Die kleine Heldensilhouette liefert den Größenvergleich. Glocke, Kette und ausladende Armhaltung erklären den Gegner bereits vor dem ersten Angriff. In Phase 1 verschwinden einzelne Welklinge am linken Rand teilweise im Dunkel. Der goldene Questpfeil liegt nahe einem anrückenden Gegner. Das Bossleben ersetzt erfolgreich die Ressourcenleiste, während Chronik und Richtungspfeil bleiben. Als Versuch während eines aktiven Kampfes nur gebietsfremde Hinweise ausblenden und beim Abbruch wiederherstellen. Regulären Durchgang mit silentBell zuerst beobachten. Kein Beleg für eine falsche Angriffswarnung.

**Animation im Code.** src/entities/playerModel.js nutzt standardmäßig 0,15 s Überblendung und kann bei fehlendem impact_-Eintrag auf etwa 45 Prozent des Clips zurückfallen. src/entities/monsters/ai.js wählt beim Betäuben Hit oder ersatzweise die Ruheanimation. Ein solcher Gegner könnte trotz Kontrollverlust unbeeindruckt wirken. Ob ein ausgeliefertes Modell betroffen ist, bleibt offen. Für Lauf → Angriff → Rolle und Treffer → Erholung Bildfolge mit Clipzeit, Schadensereignis und Rückkehr zur Fortbewegung vergleichen. Bei Betäubung und gewöhnlichem Treffer unterschiedliche Reaktionen erhalten.

**Bosslogik.** src/world/areas/belltower.js startet bellWarden auf Stufe 8. src/bosses/bellWarden.js setzt Schwellen bei 60 und 25 Prozent Restleben, variiert die Schlagfolge und ergänzt ab Phase 2 herabfallende Trümmer. Mit src/bosses/moves.js und src/combat/telegraph.js je eine Aufnahme von Slam, Sweep und überlagerter Trümmerwarnung prüfen. Vor dem Schaden müssen Richtung und sichere Fläche erkennbar sein. Abbruch durch Tod und Gebietswechsel mitprüfen. Phasen 2 und 3, Mutter, Varkhul und Ormrath wurden visuell nicht bewertet.

**Bedienung.** Die F-Hinweise benennen Truhe, Wegweiser, Brunnen und Aleit eindeutig. src/game/interactKey.js bewertet Randdistanz minus Blickanteil mal 1,1 und bevorzugt Beute um weitere 0,15. Bei gleicher Entfernung kann eine Drehung das Ziel wechseln. Am Brunnen mit Beute testen, ob Anzeige und ausgelöste Aktion übereinstimmen. Eine kurze Stabilisierung nur bei reproduzierbarem Flackern ergänzen. Die feste Angabe [F] im Brunnen-Untertext in interactiveDecor.js gegen eine geänderte Tastenbelegung prüfen.

## Sprache und Erzählung

In src/data/text/dialogue.js macht Aleits Erinnerung an den freundlichen Menschen aus Uldrun die Bedrohung persönlich. Der Verweis auf Maren verbindet Familiengeschichte und Wegziel. Die knappen Sätze „Ich habe gezählt“ und „zähl die Schläge nicht“ geben dem Glockenmotiv zwei Haltungen zwischen Beobachtung und Angst. Diese Unterschiede erhalten. Der Bossbanner führt mit dem vierhundertjährigen Takt des Siegels das Motiv weiter.

**Redaktioneller Befund.** In src/data/locales/de.js spricht ashAtTheGate von Welklingen, silentBell von mehr Verwerfungen. Der englische Ausgangstext in src/data/text/quests.js nennt dort „the withered“. Für Spieler bleibt offen, ob die Glocke Wesen anlockt oder die Welt verändert. Wenn Wesen gemeint sind, „Mit jedem Schlag kommen mehr Welklinge.“ Falls beides gilt, Maren den Zusammenhang einmal konkret benennen lassen. Den Rückweg zu Maren über das interne Ziel oda prüfen. Keine globale Umbenennung der ID. Gesprächsverzweigungen und tatsächliche Ausgabe der Zeilen wurden nicht durchgespielt.

## Technische Befunde und Reihenfolge

| Priorität und Zeitraum | Maßnahme und Dateien | Abhängigkeit, Risiko und Abnahme |
|---|---|---|
| P0 vor weiterer Verteilung der Vorschau | src/main.js fordert .env im Browser an. tools/serve.py bedient das Projektverzeichnis statisch. server/vaelith-server.mjs liefert dafür ausdrücklich öffentliche Werte. Nur öffentliche Konfiguration an den Client geben und private Dateien aus der Vorschau ausschließen. | Lokale Vorschau bindet an Loopback. Kein externer Abfluss festgestellt. Lokale Anmeldung und Portal mit Testkonfiguration prüfen, keine privaten Werte im Browser. |
| P1 kurzfristig | In allen fünf kleinen Aufnahmen fehlen links Teile von Stufe und Zuflucht. src/ui/styles/crown.css zentriert #crown-hud-bar mit festen Rahmenbreiten. In src/ui/settlementPanel.js kompakte Beschriftung und geringere Abstände vorsehen. | Rahmen und Symbole behalten. Bei 960, 1100 und 1366 Pixeln Breite auf Deutsch und Englisch mit großen Beständen alle Werte und Schaltflächen erreichbar, keine Überdeckung der Karte. |
| P1 kurzfristig | Marktaufstellung wie oben korrigieren, danach Wasser beurteilen. | Erst Standardlayout, dann verschobene Objekte. Keine Ware im Becken sichtbar, Brunnen von der Straße erreichbar. |
| P2 kurzfristig | Glockentext klären, Aleits Marker lokal abstimmen und gebietsfremde Hinweise im Bosskampf prüfen. src/ui/questTracker.js, src/quests/markers.js, src/ui/styles/crown.css. | Queststatus und Wiedereintritt berücksichtigen. Keine verlorenen Ziele nach Flucht oder Sieg. |
| P2 nächster Entwicklungsabschnitt | Treffer und Phasen als Bildfolgen aufzeichnen. Erst bei belegten Abweichungen Clipdaten oder Übergänge anpassen. | Änderungen am Timing beeinflussen Schwierigkeit. Gleiche Szene mit und ohne Schatten sowie bei niedriger Bildrate vergleichen. |
| P3 größeres Projekt | Begehbarkeit und Einrichtung der Burg systematisch erfassen. Danach höchstens einen Musterraum ausarbeiten. | Navigation, Hauskollision, Kamera, Licht und Speicherstände gemeinsam prüfen. Erweiterung erst nach erfolgreichem Rundgang. |

**Wartbarkeit.** Der direkte Start lädt in src/main.js zunächst das Gebiet als Menühintergrund und enterGame fordert es erneut mit force an. Zwei Ladeaufrufe sind belegt. Die Mehrkosten sind ungemessen. Vor einer Zusammenlegung Bauzeiten und Objektzahlen erfassen und die Trennung von Vorschau und Charakterzustand erhalten. Ähnlich benannte Dungeonmodule haben unterschiedliche Aufrufer. catacombs.js importiert src/world/dungeon/generate.js und build.js, während main.js über src/dungeon/library.js Editorbereiche registriert. Der Export in src/engine/index.js allein belegt keine dritte aktive Erzeugung. Keine Löschung auf Namensbasis.

**Dokumentationsqualität.** In allen sieben Ausgangstexten stehen Fragezeichen anstelle einzelner deutscher Sonderzeichen, etwa im Titel der README. Aus einer intakten Vorlage wiederherstellen und UTF-8 prüfen. Die Ausgangstexte blieben im Audit unverändert.

**Reichweite.** Die sieben Bilder dokumentieren drei Gebiete und einen Bossbeginn. Nicht abgedeckt sind ein kompletter Spielverlauf, Nacht und Wetterwechsel, Innenräume hinter geschlossenen Fassaden, weitere Klassen, Ausrüstungskombinationen, Audioqualität, Portal- und Editorbedienung sowie Messungen auf echter Spielhardware. Für diese Bereiche liegt kein Freigabeurteil vor.
