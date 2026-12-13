# Live-Dungeon-Editor

Gebaut wird im Spiel selbst: Man fliegt als Licht durch den echten Dungeon und verändert ihn dabei. Editor und Spiel benutzen
denselben Baumeister (`src/dungeon/build.js`), deshalb sieht alles sofort so aus wie später beim Spielen.

## Öffnen

- Admin-Panel → **Dungeons** → **Editor öffnen**, oder eine Zeile der Tabelle anklicken. Aus dem laufenden Spiel heraus wird der
  Held vorher gespeichert und steht nach **Verlassen** wieder an derselben Stelle.
- Direkt: `play.html?dungeon=new` oder `play.html?dungeon=<Kennung>`.

## Fliegen

`W A S D` fliegen, `Leertaste`/`C` steigen und sinken, `Umschalt` schneller, rechte Maustaste halten zum Umsehen. `Tab` hält die
Maus fest (Fadenkreuz), `V` wechselt in die Übersicht von oben, `F` schaltet das Fluglicht, `H` zeigt alle Tasten.

## Werkzeuge (Tasten 1 bis 0)

| Werkzeug | Was es tut |
|---|---|
| Raum | Aufziehen in vier Formen, auch durch Wände in die Leere hinein. Dazu acht fertige Räume. |
| Weg | Gänge malen. Wo der Weg auf eine Wand trifft, entsteht ein Durchgang. |
| Wand | Wand, Brüstung, Geländer, Gitterfenster oder bewusst offen. |
| Tür | Tür, Torbogen, Fallgitter, Siegel, Geheimtür, rissige Wand, Trugwand. |
| Höhe | Heben, Senken, Angleichen, Rampen. |
| Boden | Beläge und Flüssigkeiten: Wasser, Lava, Glut, Giftsud, Abgrund. |
| Objekte | Über 200 Teile und Lichter, zuerst die zum Setting passenden. |
| Leben | Gegnergruppen, Bosse, Figuren, Truhen, Funde, Schreine, Hebel, Fallen, Inschriften, Teleporter, Ein- und Ausgänge. |
| Auswahl | Anklicken, verschieben, drehen, einstellen. `Umschalt`+Ziehen wählt einen Bereich zum Kopieren. |
| Radierer | Entfernt, worauf man zeigt. |

Ein Klick auf den Boden mit dem Auswahlwerkzeug öffnet den ganzen Raum: **Raum ausstatten** stellt Dekoration und Lichter passend
zum Setting auf, ohne Türen zuzustellen. Gespeichert wird von selbst.

## Signale

Rätsel entstehen aus Signalen. Ein Ding sendet einen frei gewählten Namen (Hebel, besiegte Gruppe, gelesene Inschrift, geöffnete
Truhe), ein anderes wartet darauf (Gitter, Siegel, Gegnergruppe, Figur, Ausgang).

- `links, rechts`: beide müssen da sein. `links | rechts`: eines genügt. `!links`: solange es nicht da ist.
- Ist ein Ding ausgewählt, zeigen Bögen, wohin sein Signal geht und woher es eines bekommt.

Schlüssel sind Funde vom Typ „Schlüssel“. Tür oder Truhe nennen denselben Namen.

## Ebenen

Ebenen werden über Ausgänge verbunden: „Nächste Ebene“, eine bestimmte, ein anderer Dungeon, ein Ort in der Welt oder nach draußen.
Jede Ebene hat ihr eigenes Setting. Auf einer Ebene liegt jeder Ort nur einmal: Zwei begehbare Stockwerke übereinander werden zwei
Ebenen.

## Prüfen und testen

Der Reiter **Prüfung** meldet, was im Spiel nicht funktionieren würde (fehlende Schlüssel, Signale ohne Sender, unerreichbare Orte).
Ein Klick fliegt dorthin. **Testen** (`T`) startet einen Prüfhelden mit gewählter Klasse und Stufe. `F8` führt zurück in den Editor.
Der Prüfheld wird danach gelöscht.

## In die Welt stellen

Reiter **Dungeon** → Eingang hinzufügen, dann **Im Spiel zugänglich** einschalten. Am einfachsten: im Spiel an die Stelle gehen und den
Editor von dort aus öffnen, dann lässt sich genau diese Stelle übernehmen.

## Wo die Dungeons liegen

Eigene Dungeons und Settings liegen in diesem Browser (`emberwild.dungeons`) und gehören zu den Sicherungen. Fest ins Spiel kommt ein
Dungeon so: im Editor **Als Datei sichern**, die Datei nach `src/data/dungeon/` legen, ihren Namen in `src/data/dungeon/index.js` unter
`FILES` eintragen.

## Neues Setting

**Im Editor:** Ebene → Setting → **Eigenes Setting**. Es leitet sich vom aktuellen ab, Änderungen sieht man sofort.

**Als Datei:** `src/dungeon/themes/` nach dem Muster der vorhandenen, dann in `themes/index.js` unter `BUILTIN` eintragen. Katalog,
Gegnerwahl, Licht, Musik und Vorschaubild richten sich danach von selbst.

| Feld | Bedeutung |
|---|---|
| `id, name, about, color` | Kennung, Name, Kurztext, Kennfarbe |
| `base` | optional: ein anderes Setting, von dem alles Fehlende übernommen wird |
| `floor, wall, ceiling` | Art aus `styles.js` oder eigene Beschreibung `{ t, c, moss, glow … }`; `ceiling: null` = offener Himmel |
| `floors, walls` | im Editor zuerst angebotene Arten |
| `height, rim, niche, niches` | Raumhöhe, Rand (`wand`/`offen`), Anteil und Arten von Nischen |
| `light` | Lichtquelle (`LAMPS` in `pieces.js`) und Farbe |
| `decor` | Teile, die der Katalog zuerst zeigt |
| `fill` | womit „Raum ausstatten“ arbeitet: `wall`, `free`, `corner`, `top` |
| `foes` | Gegner: `swarm`, `ranged`, `big` |
| `music, ambience` | Ort der Musik und Klangkulisse |
| `look` | Nebel, Himmelslicht, Farbstimmung, Asche, Dunst |

Neue Böden und Wände: `src/dungeon/styles.js`. Neue Teile: `src/dungeon/pieces.js`. Neue Dinge mit Einstellungen: `THINGS` in
`src/dungeon/things.js`, ihr Verhalten in `src/dungeon/run.js`.
