# Audio-Studio

F9 → **Audio-Studio** (`admin.html#musik`). Hier wird alles gestaltet, was im Spiel zu hören ist. Im laufenden Spiel hält
das Studio die Zeit an, damit dem Helden nichts geschieht. Änderungen gelten sofort, auch in einem anderen Fenster.

## Ansichten

| Ansicht | Wofür |
|---|---|
| Komponieren | Songs anlegen, Spuren, Noten, Rhythmus, Ablauf, Einstellungen, WAV-Ausgabe |
| Mischpult | Spuren des offenen Songs und die Gruppen des ganzen Spiels (Musik, Klänge, Umgebung, Oberfläche, Summe) |
| Instrumente | 50 Instrumente ansehen, spielen, formen, in den Song nehmen |
| Orte | Welcher Song wo läuft: Tag, Nacht, Kampf, Stille dazwischen, Bosse, Signale |
| Klänge | Jeder einzelne Klang: anhören, lauter, höher, stumm, auch ganze Gruppen |
| Atmosphäre | Wind, Feuer, Wasser, Zufallsgeräusche und Hall je Gebiet |

## Komponieren

- **Ablauf** oben: Abschnitte (Strophe, Gegenthema …) in ihrer Reihenfolge. Ziehen ordnet um, Rechtsklick öffnet das Menü.
  Derselbe Abschnitt darf mehrmals vorkommen und hat dann dieselben Noten. Eine *Variation* bekommt eigene.
- **Stufen**: Jede Spur klingt auf einem Bereich von Ruhe, Spannung, Kampf, Höhepunkt. So wächst ein Song im Kampf mit. Im
  Bosskampf folgt die Stufe der Phase. Mit „Stufe im Spiel“ hört man jede Stufe vor.
- **Noteneditor**: Stift zeichnet, Ziehen verschiebt, rechter Rand ändert die Länge, rechte Maustaste radiert. Unten die
  Anschlagstärke. Schlagwerk zeigt stattdessen ein Raster je Trommel.
- **Assistent**: baut aus Akkorden Begleitungen, Bässe, Trommeln, Melodien oder eine ganze Besetzung.
- **Im Spiel übernehmen** speichert. Vorher bleibt alles ein Entwurf (er übersteht auch ein Neuladen).

| Taste | Wirkung |
|---|---|
| Leertaste | Abspielen, Pause |
| Strg+Z, Strg+Y | Rückgängig, wiederherstellen |
| Strg+S | Im Spiel übernehmen |
| Strg+A, C, X, V, D | Alles wählen, kopieren, ausschneiden, einfügen, Takte wiederholen |
| Pfeile (Umschalt: Oktave) | Auswahl verschieben |
| B, V | Stift, Auswahl |
| Q, H, L | Glätten, beleben, binden |
| K, R | Auf der Tastatur spielen, aufnehmen (auch mit MIDI-Keyboard) |
| Strg+Mausrad, Umschalt+Mausrad | Zoomen, seitlich schieben |

## Für alle Spieler übernehmen

Änderungen liegen zuerst nur im eigenen Browser (`emberwild.klangstudio`). *Projekt → Alles als Datei sichern* liefert
`studio.json`. Diese Datei nach `src/data/music/studio.json` legen: Dann gilt der Stand für alle.

## Technik

| Datei | Aufgabe |
|---|---|
| `src/audio/score/instruments.js` | Instrumente; ein neues ist ein Eintrag mit seiner Klangbeschreibung |
| `src/audio/score/song.js` | Songformat, Prüfung, Kurzschrift |
| `src/audio/score/arrange.js` | Begleitmuster und Rhythmen (Assistent und mitgelieferte Songs) |
| `src/audio/score/bank.js` | Vorrat gerechneter Töne, Rechenhelfer im Hintergrund |
| `src/audio/score/player.js` | Wiedergabe im Spiel und im Studio, WAV-Ausgabe |
| `src/audio/score/library.js` | Vorgabe, Projektdatei und eigene Änderungen übereinander |
| `src/audio/music.js` | Regie: welcher Song wann, Stufen, Überblenden, Signale |
| `src/data/music/` | Mitgelieferte Songs und die Zuordnung der Orte |
| `src/audio/legacy/oldMusic.js` | Frühere Musik, beiseitegelegt; im Studio unten links anhörbar |
| `src/admin/pages/klang/` | Oberfläche des Studios |
