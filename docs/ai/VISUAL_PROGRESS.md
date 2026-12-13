# Stand der visuellen Überarbeitung
Einstieg über das [Designsystem](VISUAL_DESIGN_SYSTEM.md). Ausgangskopie von src und docs/ai lokal in .astra/visual-start.zip. Der vorhandene Dungeonordner war nicht versioniert. Die Änderungen an decor.js, editor/stamps.js und editor/editor.css deshalb auch außerhalb des Git-Diffs prüfen.

Umgesetzt sind die erste Innenraumszene, gemeinsame Fokus- und Farbregeln, Editorbuttons und eine kompaktere Siedlungsleiste. Neue Thronsaalvorlagen erhalten drei zusätzliche Teile. Alte Entwürfe behalten ihre Platzierungen. Die gemeinsame Säulenzeichnung wirkt auch in bestehenden Räumen mit f:saeule außerhalb des Felstyps.

Chromium mit Playwright, Gruft, niedrige Qualität. Vorlage per paste eingesetzt, Test über Testen und Betreten, F8 zurück. Bei 800, 960 und 1100 Pixeln Fensterbreite lagen die gemessenen Leistenränder bei 104–696, 46–914 und 84–1016 Pixeln. Talent- und Sagaprüfung erfolgreich. Keine vollständige Konsolenprüfung.

Nächste Schritte in Reihenfolge
1. Säulen und Stoffteile in weiteren Raumhöhen, beim Kopieren, Speichern und Laden sowie bei seitlicher Kamera und auf Hardware prüfen. Podestlinien untersuchen.
2. Hallstein bei Tag und Nacht mit freien und versetzten Bauplätzen prüfen. Fassgruppe und Brunnen gemeinsam aus zwei Richtungen aufnehmen, danach Platzierung korrigieren.
3. Wendelauen, Vegetation und Questlicht bei Aleit vergleichen. Treffer und Bossphasen als Bildfolgen prüfen. Kamera, Kampfzeiten und Lesbarkeit erhalten.
4. Portal, Verwaltung, Studios, übrige Fenster und Dialoge einzeln auf gemeinsame Komponenten umstellen und mit Tastatur und beiden Spielsprachen testen. Die offenen Editorfehler aus dem Audit sind weiterhin separat zu bearbeiten.

Eine Freigabe über alle Gebiete, Klassen, Qualitätsstufen, Browser und Werkzeuge steht aus.

## Zweite Überarbeitung – Raum und Licht

[Erster Stand](thronsaal.jpg) · [Größenproblem](seitlich.jpg) · [Neue Vorlage auf Hoch](halle.jpg) · [Editor](halle-editor.jpg)

Im ersten Stand verdeckte die eigene Plattform des Ascheknochen-Throns die Bühne. Die Übergröße war in der Seitenansicht besonders deutlich. Die neue Vorlage setzt das Modell mit Faktor 0,41 bei (9 / 2,8) und vier farbigen Spitzbogenfenstern ein. Die Skalierung fließt auch in Stage.blockPiece ein. Der vorhandene Sperrbereich des Throns ändert sich damit bei neu gesetzten Vorlagen. Bereits gespeicherte Räume werden nicht umgebaut. Fenster sind wandnahe Zierelemente ohne eigene Sperrfläche. Zwei vorhandene Lichtpositionen dienen als warmer Aufheller, ohne weitere Lampen zu erzeugen. Das Gruftthema erhält kühleres Himmelslicht und aufgehelltes Bodenlicht.

Die globale Farbkorrektur in src/render/post.js differenziert dunkle Farbtöne, die Tageslichtpalette in src/engine/environment/dayNightCycle.js trennt die warme Sonne vom kühleren Himmel. src/quests/markers.js reduziert Größe und Leuchtkraft des Ziels zwischen 14 und 4 Metern. [Morgen](morgen.jpg) · [Abend](abend.jpg) · [Nacht](nacht.jpg) bei Aleit, mittlere Qualität, Lichtzeit manuell auf 7, 19 und 23 Uhr gesetzt. Die Spieluhr blieb unabhängig. Kein regulärer Tagesablauf getestet.

Sicherung vor der zweiten Änderung lokal unter .astra/licht-start.zip. Syntax der sechs geänderten Module geprüft. Der statische Testserver liefert für Spielstandabruf und Synchronisation HTTP 404 bzw. 501. Ein zusätzlicher Kameralauf überschritt unter gleichzeitiger Last das Zeitlimit beim Öffnen. Keine vollständige Prüfung aller Gebiete, bestehender Spielstände oder Grafiktreiber.

## Magische Tiere
[Wolf vorher](wolf-alt.jpg) · [Wolf nachher](wolf-magie.jpg) · [Pferd](horse-magie.jpg) · [Kristalladern im Detail](deer-magie.jpg)

src/entities/animals/aura.js zeichnet Risse und die feine Fellstruktur prozedural im vorhandenen Material. Die Position vor der Skelettverformung hält das Muster beim Laufen fest. Die Lichtwelle bewegt sich unabhängig davon. Die Farbe folgt den vorhandenen Mutationen und Seltenheiten. Alle 16 GLBs unter assets/animals/refined haben separate Markierungen im Alphakanal der Vertexfarben für die Augen. Die Meshdateien bleiben erhalten. Nur Begleiter, Reittiere und aktuell gerittene Tiere erhalten umlaufende Lichtspuren. Normale Tiere ohne eigene Magie blenden nach dem Absteigen wieder aus.

Prüfung über Playwright mit manuell eingesetzten Tieren im Klangturm bei 960 × 600, mittlere Qualität mit Bloom, Stufe V, Seltenheit unique, Frost bzw. Kristall. Der Bildausschnitt wurde für die Nachher-Aufnahmen vergrößert. Die Leerlaufpose wurde fotografiert, Walk anschließend gestartet. Keine Prüfung sämtlicher Bewegungen oder Arten. Der statische Server unterstützt die Spielstand-API nicht.
