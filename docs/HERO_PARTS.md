# Heldenteile: Katalog und Werkstatt

Die Spielfigur ist ein nackter Grundkörper (Universal Base Characters, 65 Knochen). Ihr Aussehen kommt ganz aus
angelegten Teilen. Jedes Teil ist ein eigenes, an dasselbe Skelett gebundenes Modell mit vier Färbekanälen und einem
Leuchtkanal.

## Wo was liegt

| Was | Datei |
| --- | --- |
| Katalog (Platz, Satz, Klasse, Werkstoffe, Grundfarben, Farbklänge) | `src/data/hero/parts.js` |
| Namen | `outfit.set.<satz>` und `outfit.part.<teil>` in `src/data/locales/de.js` und `en.js` |
| Gegenstände, die ein Teil tragen | `src/data/items/bases.js` (DEFS, Modell = Teil-Id) |
| Färbeshader (Werkstoffe, Weberei, Abnutzung, Glut) | `src/entities/hero/dye.js` |
| Binden an den Körper, Hautzonen ausblenden | `src/entities/hero/outfit.js` |
| Blender-Werkzeugkasten | `tools/hero/blender/kit.py` |
| Bauanleitungen der Teile | `tools/hero/blender/sets.py`, `set_ember.py`, `set_weaver.py`, `set_caller.py` |
| Fertige Modelle | `assets/models/hero/parts/<teil>_<m\|f>.glb`, Waffen `<teil>.glb`, Übersicht `manifest.json` |

## Kanäle

Jedes Teil hat Kanal 0 bis 3 (Werkstoff und Farbe je Kanal) und GLOW (Leuchten mit Farbe, Stärke und Fluss). Welcher
Kanal was ist, steht im Katalog unter `mats`. Ein Gegenstand trägt seine Farben in `item.visual.dye` (Liste je Kanal).
`paletteDye(teil, index)` färbt ein Teil nach einem Farbklang seines Satzes; beim Würfeln eines Gegenstands wählt
`itemGen` einen davon.

## Sätze

| Satz | Klasse | Kopf | Rumpf | Beine | Füße | Hände | Waffe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Grundkleidung (`base`) | alle | – | `base_shirt` Leinentunika | `base_trousers` Wollhose | `base_shoes` Lederschuhe | – | – |
| Glutwacht (`glutwacht`) | Glutwächter | `glw_helm` Visierhelm | `glw_chest` Harnisch | `glw_legs` Beinzeug | `glw_boots` Schienenstiefel | `glw_gloves` Stulpen | `glw_sword` Glutklinge |
| Sternfaden (`sternfaden`) | Fadenweber | `fdw_hat` Spitzhut | `fdw_robe` Robe | `fdw_leggings` Beinkleid | `fdw_boots` Spitzschuhe | `fdw_gloves` Armschienen | `fdw_staff` Kristallstab |
| Rabenruf (`rabenruf`) | Echorufer | `ecr_hood` Kapuze mit Knochenmaske | `ecr_jerkin` Wams mit Federmantel | `ecr_trousers` Wickelhose | `ecr_boots` Wickelstiefel | `ecr_gloves` Handwickel | `ecr_wand` Rabenstab |

Die Grundkleidung zeigt sich, solange Brust, Beine oder Füße leer sind. Alte Modelle aus `equipment.glb` (helm_a …,
chest_a …) hängen weiter starr am Sockel, bis es ein Teil für sie gibt (`LEGACY_PARTS`).

## Teile bauen

Im Projektordner (Blender 4.2 unter `F:/_blender`):

```powershell
F:/_blender/blender.exe -b --factory-startup --python tools/hero/build_parts.py -- glw_helm glw_chest
```

- ohne Teilnamen: alle Teile, beide Körper
- `--sex m` oder `--sex f`: nur ein Körper
- `--preview`: Vorschaubilder nach `scratch/hero_preview/`
- `--outfit --views 0,35,180`: mehrere Teile zusammen am Körper zeigen, ohne Export
- `--focus x,z,massstab`: Ausschnitt (etwa `0,1.6,0.4` für den Kopf)

Der Export packt die Dateien (8-Bit-Farben, Gewichte und Normalen, 16-Bit-Indizes).

## Werkzeuge für neue Teile (kit.py)

- weiche Stoffe: `shell` (Körperbereich abgießen, glätten, aufblähen), `folds`, `thicken`, `skirt` / `flap` (hängende Bahnen)
- harte Rüstung: `dome` (Kuppel um einen Punkt: Helm, Schulter, Knie) und `tube` (Röhre um eine Achse: Rumpf, Arm, Bein),
  mit `keep(u, v)` für den Zuschnitt und `extra(u, v)` für Wölbungen; `armor_edges` setzt Rollkanten und Nieten
- Zierrat: `sweep`, `piping`, `strap_profile`, `surf_points` (Strahlen auf ein Teil, z. B. für Glutlinien), `emblem`
- Abschluss: `weigh` (Gewichte vom Körper), `finish` (Kanäle, Umgebungsverdeckung, Export)

## Offen

- weitere Varianten je Platz (Schultern, Gürtel, Schilde fehlen noch als Teile; je Platz mehrere Formen)
- eigene Animationen je Klasse, Effekte (Aura, Adern, Runen, Edelsteine), Outfit-Editor, gespeicherte Outfits als Gegenstände
- Bodenmodelle für Teile (zurzeit ein Platzhalter je Platz)
