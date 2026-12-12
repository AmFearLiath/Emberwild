# Emberwild – Entwicklungsplan nach ASHFALL

**Stand:** 09.12.2026 (Runde 2) · **Status:** Abgestimmt, Umsetzung läuft

Dieses Dokument beschreibt, wie ich Emberwild weiterentwickeln würde. Es beantwortet deine Wünsche (ASHFALL entfernen, neue
Charaktere, neue Texturen, Story-Umbau, Ego-Perspektive) und ordnet sie in eine Reihenfolge, bei der das Spiel nach jeder
Phase spielbar bleibt. Stellen, an denen ich deine Entscheidung brauche, sind mit **❓ Entscheidung** markiert.

---

## 0. Stand nach der zweiten Abstimmung

**Entschieden:** Namen, Gegner, Freunde und Klassen hat Claude festgelegt, siehe
[`STORY_BIBEL_EMBERWILD.md`](STORY_BIBEL_EMBERWILD.md). Sie führt die Emberwild-Grundlagen mit dem Vaelith-Konzept
(`github.com/AmFearLiath/vaelith`) zusammen. Abschnitt 3 und 4.3 unten sind damit überholt. Die Asset-Pakete in
`downloads/` sind frei verwendbar, Abschnitt 9 ist erledigt. Gewünscht: wählbare Ansicht Isometrie / Third-Person / Ego.
Entwicklungs-Repo bleibt `github.com/AmFearLiath/Emberwild`.

### 0.1 Prüfung: Hat Emberwild eine eigene Engine?

**Nein, noch nicht.** Das Spiel läuft auf dem ASHFALL-Unterbau. Ergebnis eines zeilengenauen Vergleichs von `src/` mit
`ASHFALL/src/` (Skript: Vergleich jeder Datei mit ihrem Gegenstück, Leerzeilen ignoriert):

| Bereich | Zeilen | davon aus ASHFALL |
|---|---:|---:|
| Rendering (`render/`) | 5.802 | **99 %** |
| Kampf (`combat/`) | 2.533 | **100 %** |
| Bosse (`bosses/`) | 1.892 | **100 %** |
| Fähigkeiten (`skills/`) | 5.706 | **97 %** |
| Audio (`audio/`) | 5.126 | **100 %** |
| Inventar (`inventory/`) | 830 | **100 %** |
| Loot (`loot/`) | 1.994 | 90 % |
| Spielregeln (`game/`) | 1.919 | 89 % |
| Welt & Gebiete (`world/`) | 7.778 | 82 % |
| Gegner, Spieler (`entities/`) | 7.672 | 65 % |
| Items (`items/`) | 2.660 | 45 % |
| Oberfläche (`ui/`) | 27.003 | 43 % |
| Kern (`core/`) | 4.377 | 39 % |
| EmberKernel (`engine/`) | 1.480 | 0 % |

Insgesamt stammen rund **59.000 von 157.000 Zeilen** direkt aus ASHFALL, 148 Dateien sind **unverändert identisch**.
Alles, was neu ist (Siedlung, Baumodus, Workshop, Admin, Portal, Zucht, Provinzen), sitzt **auf** diesem Unterbau.

Die „EmberEngine“ aus `bausystem_und_expansion/01_MASTER_ROADMAP…` und dem Audit-Dokument
`LEGACY_ASHFALL_AUDIT_UND_OBSOLETE_FILES.md` ist nur eine Spielschleife mit Tag/Nacht und einem Dungeon-Generator
(~1.500 Zeilen). Sie ist **nicht aktiv**: `config.json` steht auf `"engine": "legacy"`, und auch mit `"ember"` würden
Rendering, Kampf, Gegner, Fähigkeiten und Audio weiter aus ASHFALL kommen. Die Aussagen „vollständig abgelöst“ und
„keinerlei funktionale Abhängigkeiten“ in diesen Dokumenten stimmen nicht.

### 0.2 Plan: ASHFALL vollständig ersetzen, ohne dass das Spiel kaputtgeht

Ein Neuschreiben von ~60.000 Zeilen in einem Zug würde das Spiel für Wochen unspielbar machen. Ich ersetze deshalb
**Subsystem für Subsystem**: Jedes neue Modul übernimmt die Schnittstelle des alten (`G.combat`, `G.cam`, …), das
alte wird gelöscht, das Spiel bleibt nach jedem Schritt spielbar. Neu geschrieben heißt: eigener Entwurf nach
Emberwild-/Vaelith-Konzept, kein Umbenennen von ASHFALL-Code.

Reihenfolge nach Nutzen. Zuerst kommen die Teile, die für neue Funktionen ohnehin neu gebaut werden müssen:

| # | Paket | Ersetzt | Neu dabei |
|---|---|---|---|
| E1 | **Kern & Schleife** | `core/loop`, `render/engine`, EmberKernel | Feste Logik-Rate, sauberes Laden/Entladen, eine Engine statt zwei |
| E2 | **Kamera & Eingabe** | `render/camera`, `core/input` | Wählbare Ansichten **Isometrie / Third-Person / Ego**, Fadenkreuz-Zielen, freie Drehung |
| E3 | **Spielfigur & Charaktere** | `entities/player*`, `npcs/` (Rigs), Heldenmodelle | Quaternius-Basis + Outfits + Animationsbibliothek, sichtbare Ausrüstung, Charaktereditor |
| E4 | **Kampf & Fähigkeiten** | `combat/`, `skills/` | Die drei Resonanz-Pfade, Zielen für alle drei Ansichten, Geflechtsicht |
| E5 | **Gegner & KI** | `entities/monsters/`, `bosses/` | Verwerfungen und Knotenwächter aus der Story-Bibel, neue Modelle |
| E6 | **Welt & Gebiete** | `world/`, `areas/` | Wendelauen, Burg Hallstein, Klangturm …; begehbare Höhen (Voraussetzung für Ego) |
| E7 | **Quest-Engine v2 & Story** | `quests/`, `data/text/` | Akt I komplett nach Story-Bibel, NPC-Wissensstufen, Weltzustände |
| E8 | **Items, Loot, Inventar** | `items/`, `loot/`, `inventory/` | Item-Daten aus `documents/Items` (Vaelith-Itemmodell) |
| E9 | **Audio** | `audio/` | Neue Klangwelt, Motiv für Emberwild |
| E10 | **Oberfläche** | ASHFALL-Teile von `ui/` | Einheitliches Emberwild-UI |

Am Ende fliegt der Ordner `ASHFALL/` aus dem Projekt, und ein automatischer Test stellt sicher, dass keine Zeile
mehr übereinstimmt.

**Zu den Ansichten:** Isometrie und Third-Person sind im Rahmen von E2 + E4 machbar. Ego braucht zusätzlich begehbare
Höhen und Dungeondecken (E6) sowie Arme und Waffe vor der Kamera (E3). Daher kommt Ego als letzte Ansicht dazu.
Erst Ego ist wirklich teuer, deshalb bekommt sie keinen eigenen Kampf-Feinschliff, solange du das nicht willst.

**Realistischer Umfang:** Das ist ein Projekt über viele Sitzungen. Jedes Paket endet mit einem spielbaren, getesteten
Commit auf GitHub.

---

## 1. Ausgangslage in einem Satz

Die *Mechanik* ist Emberwild (Siedlung, Bauen, Zucht, Provinzen, Tag/Nacht), der *Inhalt* ist noch ASHFALL
(Emberwatch, Ascheregen, Untote, Varkhul, drei ASHFALL-Klassen, ASHFALL-Modelle). Die Geschichte aus
`documents/story/emberwild-grundlagen.md` (Vaelith, Ober- und Unterwelt, das Erbe des Vaters) kommt im Spiel noch nicht vor.

Was ASHFALL konkret im Spiel hinterlassen hat:

| Bereich | ASHFALL-Altlast | Umfang |
|---|---|---|
| Heldenmodelle | `hero_ironclad/gravecaller/hexweaver.glb` | 3 Modelle |
| Gegner & NPCs | `assets/models/rigs/*.glb` (Ghoule, Skelette, Bell Warden, Varkhul, Bram, Oda …) | 26 Modelle |
| Umgebung | `env_fields/town/belltower/catacombs/hollow/props.glb`, `equipment.glb` | 7 Modelle inkl. eingebetteter Texturen |
| Gebiete | Grey Fields, Emberwatch, Bell Tower, Drowned Catacombs, Burning Hollow, Ash Throne | 6 Gebiete |
| Story & Text | Intro, Ending, 6 Haupt- und 3 Nebenquests, Dialoge, Lore, Tipps, Boss-Banner | ~1.100 Zeilen Text |
| Code | Speicher-Schlüssel `ashfall.v1`, ~90 Erwähnungen in 40 Dateien, Ordner `ASHFALL/` (nur noch Referenz) | – |

Gute Nachricht: In `downloads/` liegen bereits **CC0-Pakete**, die als Ersatz taugen und frei verwendbar sind:
Quaternius *Universal Base Characters*, *Modular Character Outfits – Fantasy*, *Universal Animation Library 1 + 2*,
*Monster Pack Animated*, *Medieval Village MegaKit*, *Fantasy Props MegaKit*, KayKit *Skeletons* und *Dungeon Pack*,
dazu die PolyHaven-Texturen, die der Designer schon nutzt.

---

## 2. Leitlinien für den Umbau

1. **Umdeuten vor Wegwerfen.** Kampf, Bosse, Loot, Rifts, Schwierigkeitsstufen funktionieren. Ich ersetze Namen,
   Modelle, Texte und Optik, nicht die Mechanik dahinter. So bleibt das Spielgefühl erhalten.
2. **Nach jeder Phase spielbar.** Keine Großbaustelle, bei der das Spiel wochenlang kaputt ist.
3. **Spielstände bleiben erhalten.** Alte Saves werden beim Laden migriert (Klassen-IDs, Gebiets-IDs, Quest-IDs).
4. **Eine Quelle für Inhalte.** Quests, Dialoge und Gebiete kommen aus Daten (JSON / Kataloge), die der
   Admin-Editor bearbeiten kann, nicht aus fest verdrahtetem Code.
5. **Saubere Lizenzen im öffentlichen Repo.** Das GitHub-Repo ist öffentlich. Dort landen nur Assets, die wir
   weitergeben dürfen (CC0 oder eigene), und keine Zugangsdaten (siehe Abschnitt 9).

---

## 3. Die Story-Übersetzung: ASHFALL → Emberwild

> **Überholt** durch [`STORY_BIBEL_EMBERWILD.md`](STORY_BIBEL_EMBERWILD.md).

Das Konzept verlangt: *kein klassisches Gut gegen Böse*, friedliche Heimat, Düsternis wächst mit der Entfernung.
ASHFALLs Gegnerschaft (Untote, ein Dämonenkönig) passt dazu nicht. Mein Vorschlag für die Gegner-Logik:

> **Die Gegner sind Folgen der Katastrophe, keine Bösewichte.** Wo das Geflecht reißt, tritt ungeordnetes Vaelith
> aus. Es verformt Tiere und Pflanzen, belebt Überreste alter Anlagen und erweckt Wächter-Konstrukte, die ihre
> Knoten blind gegen jeden verteidigen. Wer einen Knoten stabilisiert, beruhigt die Region.

Daraus folgt die Umdeutung der vorhandenen Systeme:

| ASHFALL | Emberwild | Warum es passt |
|---|---|---|
| Ascheregen, Untote | **Verwerfungen**: Kreaturen und Konstrukte aus gerissenem Geflecht | Folgen der Katastrophe (Story 3.2) |
| Waypoints | **Transportstationen** des alten Unterwelt-Netzes | Story 8.2 |
| Tod & Checkpoint | **Rekonstruktion** an der zuletzt registrierten Station | Story 8.3 |
| Rifts | **Risse im Geflecht** (zeitlich begrenzte Instanzen) | Gleiche Mechanik, sinnvolle Lore |
| Story-Bosse | **Knotenwächter**: überladene Konstrukte, die nach dem Sieg zur Ruhe kommen | Kein „Böses“, sondern Fehlfunktion |
| Schreine | **Resonanzstätten** mit zeitlichen Segnungen | Story 4.2 |
| Ending | Ende von **Akt I** statt Ende des Spiels | Die Geschichte geht weiter |

### Gebiete (Akt I – Das Vermächtnis)

| ASHFALL-Gebiet | Emberwild-Vorschlag | Rolle in Akt I |
|---|---|---|
| Emberwatch | **Heimatdorf** (Name ❓, z. B. *Lindmark*) | Start, Mutter, Dorfbewohner, später Siedlung |
| Grey Fields | **Die grünen Auen** um das Dorf | Friedlich, erste Verwerfungen am Rand |
| Bell Tower | **Der Klangturm**: alte Resonanzstätte, deren Glocke ohne Hand läutet | Erster Knoten, erste Inschrift des Vaters |
| Drowned Catacombs | **Das versunkene Archiv**: überflutete Bibliothek der alten Zeit | Aufzeichnungen des Vaters, alte Schrift |
| Burning Hollow | **Die Glutschächte**: aufgebrochene Energieleitungen der Unterwelt | Übergang nach unten, Hitze, Technik |
| Ash Throne | **Die stille Station**: erste Transportstation zur Unterwelt | Akt-I-Finale, Zugang zu Akt III vorbereitet |

Das ist nur ein Vorschlag. ❓ **Entscheidung:** Namen und Ton der Gebiete. Wenn du schon Namen im Kopf hast, nehme ich
die. Die Weltkarte (Azgaar, 294 Provinzen) bleibt die Oberwelt-Ebene darüber.

### Ablauf Akt I (spielbar, ca. 60–90 Minuten)

1. **Ankunft im Dorf.** Alltagsaufgaben, Bewohner kennenlernen, Kampf-Einführung an den Dorfrändern.
2. **Abschied von der Mutter.** Sie gibt dir am Sterbebett den ersten Hinweis und ein Erbstück.
3. **Der Klangturm.** Erste Inschrift, die nur du lesen kannst. Erste Stufe der **Geflechtsicht** (siehe 4.2).
   Knotenwächter-Kampf (die bisherige Bell-Warden-Mechanik).
4. **Das versunkene Archiv.** Drei Ebenen, Aufzeichnungen des Vaters, Nebenboss (bisher Silt Abbot), Archiv-Wächterin
   (bisher Mother of the Drowned).
5. **Die Glutschächte.** Erste Unterwelt-Technik, Nebenboss (bisher Slagjaw).
6. **Die stille Station.** Finale gegen den Stationswächter (bisher Varkhul, mechanisch gleich), danach Aktivierung
   der Station und der Ausblick auf die Unterwelt.

Danach geht es wie heute weiter: höhere Schwierigkeitsstufen, Risse, Siedlungsausbau. Akt II und III bauen darauf auf.

---

## 4. Neue Mechaniken, die die Story trägt

### 4.1 Quest-Engine v2 (Grundlage für alles Weitere)
Das Schema in `documents/questsystem/` ist fertig konzipiert. Ich setze die Laufzeit dafür um:
Bedingungen mit UND/ODER/NICHT, Teilaufgaben mit Abhängigkeiten, Entscheidungen mit bleibenden Folgen,
**Weltzustände** (Knoten entdeckt / aktiviert / stabilisiert), **NPC-Wissensstufen** (Story 9.2) und Ruf.
Quests liegen als JSON vor und lassen sich im Admin-Quest-Editor bearbeiten.

### 4.2 Geflechtsicht (Resonanz-Fähigkeit)
Ein Tastendruck macht für ein paar Sekunden das Geflecht sichtbar: Lichtfäden zwischen Knoten, verborgene Eingänge,
Inschriften und Ressourcen. Die Stufen 1–7 aus Story 7.2 schalten sich über Quests und Resonanzstätten frei.
Das ist das Alleinstellungsmerkmal des Spielers und gibt der Erkundung einen eigenen Rhythmus.

### 4.3 Klassen als Resonanz-Pfade
Die drei Klassen bleiben mechanisch erhalten, bekommen aber Namen und Optik, die zur Herkunft des Helden passen:

| ASHFALL | Vorschlag Emberwild | Umdeutung |
|---|---|---|
| Ironclad (Nahkampf) | **Bastion** | Unterwelt-Erbe: Energie wird zu Panzer und Schlagkraft |
| Gravecaller (Beschwörer) | **Echorufer** | Ruft Echos aus dem Geflecht statt Untoter |
| Hexweaver (Magier) | **Fadenweberin / Fadenweber** | Webt Vaelith-Fäden zu Zaubern (Oberwelt-Erbe) |

❓ **Entscheidung:** Sollen die Klassen so bleiben (drei Pfade), oder willst du langfristig ein klassenloses System, in
dem der Held Ober- und Unterwelt-Fähigkeiten frei mischt? Das passt sogar besser zur Story, ist aber deutlich mehr Arbeit.
Mein Vorschlag: jetzt umbenennen, das klassenlose System später als Erweiterung.

### 4.4 Persönliche Aufzeichnungen des Vaters
Sammelbare Botschaften (Story 6.4), die in einem **Archiv-Panel** landen. Sie erzählen die Geschichte nebenbei und
schalten Wissen frei, das Dialoge verändert.

---

## 5. Neue Charaktermodelle

**Ansatz:** Ein gemeinsames Rig für alle Menschen (Held und NPCs) auf Basis der Quaternius *Universal Base
Characters*, kombiniert mit den *Modular Outfits* und den Animationen aus der *Universal Animation Library 1 + 2*
(über 200 Animationen, gleiches Skelett). Vorteile:

- Deutlich hochwertigere Proportionen und Animationen als die ASHFALL-Modelle.
- **Ausrüstung wird sichtbar:** Outfits lassen sich je nach angelegtem Gegenstand tauschen.
- **Charaktereditor** wird möglich: Geschlecht, Hautton, Frisur (Hairstyles-Paket liegt bei), Outfit.
- NPCs entstehen aus denselben Teilen. Jeder Bewohner sieht anders aus, ohne eigene Modelle.

**Gegner:** *Monster Pack Animated* (Quaternius) und KayKit *Skeletons* als Basis, umgefärbt und mit
Vaelith-Effekten (Leuchtadern, Partikel) zu „Verwerfungen“ umgedeutet. Die Bosse bekommen eigene Kombinationen aus diesen
Teilen plus Effekte.

**Ablauf:** Ein Konverter-Skript (`tools/`) baut aus den Quellpaketen schlanke, optimierte `.glb`-Dateien für
`assets/characters/`. Das Spiel lädt nur diese, nicht die Rohpakete.

Was ich nicht kann: komplett neue, handmodellierte Unikate erstellen. Wenn dir später etwas fehlt (z. B. ein
besonderer Endboss), wäre das ein Fall für einen 3D-Artist oder ein weiteres Asset-Paket.

---

## 6. Neue Texturen

- Die ASHFALL-Umgebungsmodelle (`env_*.glb`) tragen ihre Texturen eingebettet. Sie werden durch Teile aus dem
  *Medieval Village MegaKit*, dem *Fantasy Props MegaKit*, dem *Modular Dungeon* und KayKit ersetzt, die ohnehin schon
  für Siedlung und Baumodus genutzt werden.
- Boden, Fels und Wände bekommen **PolyHaven-PBR-Materialien** (CC0), die der Designer bereits kennt. So sehen
  Spielwelt und selbst gebaute Gebäude endlich aus einem Guss aus.
- Prozedurale Texturen aus `src/core/proctex.js` prüfe ich einzeln. Was ASHFALL-typisch ist (Aschegrau, Glut-Look
  überall), wird ersetzt. Neutrale Hilfstexturen bleiben.
- Farbwelt nach Story 1.3: Heimat grün und warm, Ruinen kühl und mystisch, Glutschächte und Unterwelt technisch-kristallin.

---

## 7. Ego- und 3D-Perspektive (Machbarkeit)

**Kurzfassung:** Machbar ja. Eine **optionale Third-Person-Ansicht** (Kamera hinter der Schulter) lohnt sich und passt
zum vorhandenen Konzept `3D_PERSPEKTIVE_UND_VERTIKALITAET_KONZEPT.md`. Eine **echte Ego-Perspektive** würde ich nur für
Erkundung und Siedlung anbieten, nicht als vollwertigen Kampfmodus.

**Was schon da ist und hilft**
- Alle Modelle sind echte 3D-Modelle, die Welt ist von allen Seiten gebaut.
- Die Kamera (`src/render/camera.js`) hat bereits einen freien Modus mit Maus-Blick (Fotomodus). Darauf lässt sich aufbauen.
- WASD-Steuerung relativ zur Kamera gibt es schon (Einstellungen → Gameplay).
- Es gibt eine Himmelskuppel (`buildSky`), Nebel und Tag/Nacht.

**Was dagegen spricht oder Arbeit macht**
| Thema | Problem in Ego-Sicht | Aufwand |
|---|---|---|
| Zielen | Fähigkeiten zielen auf den Bodenpunkt unter dem Mauszeiger (`input.js`, Ebene y = 0). In Ego-Sicht braucht es ein Fadenkreuz und eine neue Zielauswahl, für Blicke zum Horizont einen Ersatzpunkt. | mittel |
| Kampfbalance | Bis zu 150 Gegner, Flächenangriffe und Boden-Warnungen sind für die Draufsicht gebaut. Von vorne sieht man Angriffe von hinten und Bodenmarkierungen kaum. Das würde den Kampf in Ego-Sicht deutlich schwerer und unübersichtlicher machen. | hoch |
| Sichtweite & Leistung | Draufsicht sieht ~30 m Boden. In Ego-Sicht sieht man bis zum Horizont, also viel mehr Gegner, Objekte und Draw-Calls. Braucht Detailstufen (LOD) und Sichtweiten-Ausblendung. | mittel–hoch |
| Dungeons | Katakomben und Höhlen haben keine Decken, weil die Kamera von oben schaut. In Ego-Sicht blickt man in den offenen Himmel. | mittel |
| Höhen | Die Figur läuft auf y = 0. Treppen, Mauern und Brücken sind nicht begehbar. In der Draufsicht fällt das kaum auf, in Ego-Sicht sofort. | hoch (eigenes Projekt) |
| Darstellung | Ego-Sicht braucht eigene Arme und Waffe vor der Kamera (Viewmodel) mit eigenen Animationen. | mittel |

**Empfehlung, in drei Stufen**
1. **Freie Draufsicht** (klein): Kamera mit gehaltener mittlerer Maustaste drehen, Neigung und Zoom stufenlos. Sofort
   spürbarer Gewinn, keine Nebenwirkungen.
2. **Third-Person** (mittel): Weit hineinzoomen senkt die Kamera hinter die Schulter. Steuerung mit WASD, Zielen mit
   Fadenkreuz. Kampf funktioniert, weil man die Umgebung um den Helden noch sieht. Passt gut zu den neuen
   Charaktermodellen aus Phase C, weil man sie dann aus der Nähe sieht.
3. **Ego-Perspektive** (groß, optional): als Erkundungsmodus in der eigenen Siedlung und in friedlichen Gebieten. Erst
   sinnvoll, wenn Höhen (Treppen, Wehrgänge) begehbar sind.

Stufe 1 und 2 würde ich nach Phase C einplanen. Stufe 3 erst, wenn die Vertikalität aus dem 3D-Konzept umgesetzt ist.

❓ **Entscheidung:** Reicht dir Third-Person als „echte 3D-Sicht“, oder ist die Ego-Perspektive für dich ein Muss?

---

## 8. Reihenfolge der Arbeit

| Phase | Inhalt | Ergebnis |
|---|---|---|
| **A – jetzt** | Git-Repo, Baugebiete reparieren, Studio aus dem Baumodus öffnen, Designer-Anzeige reparieren, Ego-Perspektive prüfen | Bugs weg, alles versioniert |
| **B** | ASHFALL aus Code, Texten und Repo entfernen; Speicherstand-Migration; Ordner `ASHFALL/` und alte ZIPs raus | Kein ASHFALL mehr im Spiel |
| **C** | Charakter-Pipeline: Helden, dann NPCs, dann Gegner | Neue Modelle, sichtbare Ausrüstung |
| **D** | Texturen und Umgebungen ersetzen | Neue Optik aus einem Guss |
| **E** | Quest-Engine v2 + Geflechtsicht + Akt I komplett | Die Emberwild-Story ist spielbar |
| **F** | Akt II (Ruinen, alte Schrift) und Akt III (erste Unterwelt-Siedlung) | Zweite Zivilisation |
| **G** | Optional: Ego-Perspektive, klassenloses System, Multiplayer-Vorbereitung | Nach Absprache |

Phase B bis E greifen ineinander. Ich würde B und C zuerst abschließen, damit der Story-Umbau gleich mit den neuen
Namen und Modellen stattfindet und nicht zweimal angefasst werden muss.

Realistisch ist das keine Sache von einer Sitzung. Jede Phase endet mit einem spielbaren, committeten Stand, den du
testen kannst.

---

## 9. Repository und Lizenzen (wichtig, weil das Repo öffentlich ist)

> **Erledigt:** Alle Pakete in `downloads/` sind frei verwendbar (Bestätigung 09.12.2026). `assets/icons/` ist wieder im Repo.

- **Zugangsdaten:** `.env` (Discord-Secret, Bot-Token, DB-Passwort) kommt nie ins Repo. `.env.example` schon.
- **Größe:** `assets/` hat 1,6 GB, `downloads/` 3,5 GB, die ZIP-Backups zusammen über 60 MB. GitHub lehnt Dateien
  über 100 MB ab und wird ab einigen GB sehr langsam. Ich nehme nur die Assets auf, die das Spiel tatsächlich lädt,
  nicht die Rohpakete (FBX, Blend, Quell-ZIPs).
- **Lizenzen:** Quaternius, KayKit und PolyHaven sind CC0 und dürfen ins öffentliche Repo. Bei einigen Paketen in
  `downloads/` (z. B. *110 free armor icons*, *60 free character portraits*, *Hand Weapon Bundle*, *crafting bundle*,
  *Embervault 300*) ist die Weitergabe nicht geklärt. Die lasse ich draußen, bis die Lizenz geprüft ist.
  ❓ **Entscheidung:** Falls Icons oder Porträts aus diesen Paketen schon im Spiel genutzt werden, brauchen wir entweder
  die Lizenzbestätigung, ein privates Repo oder Ersatz.

---

## 10. Offene Entscheidungen auf einen Blick

> **Alle beantwortet** (09.12.2026), siehe Abschnitt 0.

1. Namen für Heimatdorf und Gebiete (Vorschläge in Abschnitt 3).
2. Klassen umbenennen und behalten oder langfristig klassenlos (Abschnitt 4.3).
3. Umgang mit Assets ungeklärter Lizenz im öffentlichen Repo (Abschnitt 9).
4. Third-Person reicht, oder Ego-Perspektive als Muss (Abschnitt 7).

---

## 11. Bereits erledigt (Phase A, 09.12.2026)

- **Git:** Lokales Repository mit `.gitignore` angelegt (ohne `.env`, Rohpakete, Backups, ZIPs, `ASHFALL/` und Icons mit
  ungeklärter Lizenz). Noch nicht nach GitHub gepusht (siehe Abschnitt 9).
- **Baugebiete:** Die Schutzzone der Zitadelle deckte den ganzen Burghof ab, deshalb war dort kein Zitadellen-Bau
  möglich (0 von 169 Testpunkten gültig, danach 89). Im eigenen Baugebiet gilt jetzt nur ein kleiner Abstand zu
  Bewohnern (3,5 m) und Questmarkern (6 m).
- **Studio aus dem Baumodus:** Der Baumodus hatte keine `exit()`/`enter()`-Methoden. Das Studio brach beim Öffnen ab.
  Behoben, inklusive sauberer Rückkehr in den Baumodus.
- **Designer-Anzeige:** Die Kamera richtet sich jetzt nach den echten Maßen des Gebäudes, auch beim Wechsel von
  Bauplänen und nachdem Bauteile nachgeladen sind. Große Gebäude sind vollständig im Bild.
- **ASHFALL (technisch):** Speicherstand und Einstellungen heißen jetzt `emberwild.v1` / `emberwild.settings` und
  werden automatisch übernommen. `window.ASHFALL`, Engine-Name und interne Kennungen sind umbenannt.

- **Werkzeugleiste im Baumodus:** Bei schmalen Fenstern (unter ~1100 px) rutschten Buttons, darunter der Studio-Button,
  aus dem Bild. Die Leiste scrollt jetzt seitlich, alle Werkzeuge bleiben erreichbar.

## 12. Namens-Durchgang (09.12.2026, erledigt)

Alle sichtbaren Namen und Story-Texte folgen jetzt der Story-Bibel: Intro, Ladebildschirme, Lore, Tipps, Quests (Akt I
und Nebenquests), Dialoge der Kernfiguren, Boss-Banner, Abspann, Klassen, Ressourcen, Fähigkeitsnamen und -tooltips,
Gegnernamen, Todesbildschirm, Mitwirkende. Technische IDs (`greyfields`, `ironclad`, `varkhul` …) bleiben, damit
Spielstände weiter laden. Sie werden in den Engine-Paketen migriert.

**Bewusst noch offen (gehört in die Engine-Pakete):**
- Die Langbeschreibungen der Fähigkeiten in `src/skills/*.js` (`describe()`) sprechen noch von Knochen und Skeletten → E4.
- Zufallsnamen für Items und Elite-Gegner (`items/names.js`, `data/eliteNames.js`) nutzen noch die alte Silbenliste → E8.
- Interne Beschreibungen der Klangrezepte (`audio/recipes`) → E9; für Spieler unsichtbar.
- Optik (Grau, Ascheregen, tote Bäume, Skelett-Modelle) → Texturen-Phase, E3 und E5.
- Abspann, Boss-Banner und die meisten NPC-Dialoge gibt es nur auf Deutsch; die englische Fassung folgt mit der Quest-Engine v2 (E7).


## 13. Engine-Paket E2: Kamera und Eingabe (09.12.2026, erledigt)

- `src/render/camera.js` und `src/core/input.js` (ASHFALL) sind gelöscht. Neu: `src/engine/camera/viewCamera.js` (`ViewCamera`) und `src/engine/input/inputSystem.js` (`Input`), gleiche Schnittstelle für den Rest des Spiels.
- Wählbare Ansichten: **Isometrisch** (wie bisher) und **Third-Person** (Schulterkamera, 55° Sichtfeld, Abstand 3,5–12 m per Mausrad). Umschalten mit **F5** (V gehört dem Siedlungsbau in Hallstein), in Einstellungen → Spiel oder per `G.cam.setView('iso'|'third')`; die Wahl wird gespeichert (`cameraView`).
- Kamera drehen: mittlere Maustaste halten und ziehen (beide Ansichten; in Third-Person auch neigen) oder Pfeiltasten links/rechts. Wechsel zurück zur Isometrie stellt den 45°-Winkel wieder her. Der Baumodus erzwingt die Isometrie.
- Third-Person nutzt immer Tastatur-Bewegung relativ zur Kamera (`keyboardMovement()`), Linksklick greift direkt an. Die Bodenauswahl begrenzt in Third-Person Ziele über dem Horizont auf 28 m in Blickrichtung.
- Neue belegbare Aktionen (Gruppe Kamera): `cycleView`, `camRotate`, `camLeft`, `camRight`.
- Third-Person: Die Kamera folgt der Maus (Pointer Lock, Zielmarke über dem Helden). Alt, Esc oder ein offenes Fenster geben den Zeiger frei; ein Klick fängt ihn wieder ein. Fadenkreuz in der Bildmitte, Zielen und Hover laufen darüber. Wo der Browser kein Pointer Lock erlaubt (eingebettete Vorschau), folgt die Kamera trotzdem jeder Mausbewegung (Zeiger über dem Spiel ausgeblendet); erst am Fensterrand dreht sie selbstständig weiter. Einstellungen: `tpMouseLook`, `mouseSensitivity`.
- Ego-Perspektive folgt nach E6.

## 14. Engine-Paket E1: Kern und Schleife (09.12.2026, erledigt)

- `src/core/loop.js`, `src/render/engine.js` (ASHFALL) und der ungenutzte `src/engine/emberKernel.js` sind gelöscht. Neu: `src/engine/core/gameLoop.js` (`GameLoop`, `ORDER`) und `src/engine/core/renderContext.js` (`RenderContext` = `G.engine`).
- Es gibt nur noch eine Engine; Umschalter (`?engine=`, `ew_engine_override`, `config.json` → `engine`) sind entfernt. Titelbild-Fußzeile: „Emberwild Engine v3.0“.
- Teilschritte: Spielzeit eines Bilds wird in Logik-Schritte von höchstens 1/30 s aufgeteilt (max. 4). Unter 30 FPS läuft das Spiel dadurch nicht mehr in Zeitlupe. Tasten-Flanken sehen Spielsysteme nur im ersten Teilschritt; Echtzeit-Systeme (Kamera, UI) laufen einmal pro Bild.
- Punktlicht-Schatten: engerer Filter gegen gestrichelte Würfelkanten (Quadrat um den Helden).

## 15. Engine-Paket E3: Spielfigur & Charaktere (09.12.2026, Teil 1 erledigt)

- **Quellen (CC0, Quaternius):** Modular Character Outfits – Fantasy (Peasant, Ranger), Characters – Fantasy Races (Elf, Ork), Universal Animation Library 1 + 2. Alle nutzen dasselbe 65-Knochen-Skelett.
- **Pipeline:** `python tools/characters/build_characters.py` → `assets/models/characters/<figur>.glb` (Texturen 1024/512 px, JPEG) und `anims_core.glb` (Held, 31 Clips), `anims_life.glb` (Alltag, 18), `anims_monster.glb` (Gegner, 11).
- **Laufzeit:** `src/engine/characters/characterKit.js` – `loadCharacter(look)` liefert Figur, in-place-Clips mit Spielnamen (Idle, Run, Attack1 …), Sockel an den Knochen und Umfärbung per Shader. `PlayerModel` nutzt das zuerst; altes Helden-GLB bzw. prozeduraler Held bleiben als Rückfall (`legacyHeroModel` in den Einstellungen erzwingt das alte Modell).
- **Helden-Looks:** Glutwächter = Waldläufer in Stahlgrau mit Schwert/Schild-Animationen; Fadenweber = Waldläuferin in Indigo; Echorufer = Bauer in Moosgrün (Platzhalter).
- **Köpfe & Haare:** Die Outfits enthalten keinen Kopf. Das Build-Skript schneidet ihn aus der Basisfigur (`head_male.glb`, `head_female.glb`), zur Laufzeit wird er wie die Haare der Fantasy Races (Elfen-/Ork-Frisuren, eingefärbt) auf das Outfit-Skelett gebunden. Waldläufer (Kapuze) bekommen kein Haar.
- **NPCs (Teil 2, erledigt):** Alle 24 Bewohner nutzen `NPC_LOOKS` in characterKit.js (Kleidung, Farbe, Haar, Arbeitsclip, Größe). Teil-Rigs bleiben als Rückfall (`legacyNpcModels`). Porträts im Dialog werden mit den neuen Figuren gerendert.
- **Offen:** Reithaltung an das neue Skelett anpassen, Ausrüstung (equipment.glb) an Kopf/Brust/Schultern prüfen, Charaktereditor (Körper, Volk, Farben), Quest-Szenen in quests/worldQuests.js (laden noch Teil-Rigs), Echorufer-Outfit, Haar für den Helden (Kapuze ab-/aufsetzbar).

## 16. Engine-Paket E5: Gegner (09./10.12.2026, Teil 1 erledigt)

- **Massen-Renderer** `src/engine/characters/crowdRenderer.js`: Figuren aus dem Charakter-Baukasten als Horde. Pro Gegnerart und Material ein InstancedMesh; alle Clips mit 30 Bildern/s als Skinning-Matrizen in eine Float-Textur gebacken (ca. 75 ms pro Art beim Laden). Der Vertex-Shader ersetzt three.js' Skinning, auch in Tiefen- und Punktlicht-Schatten. Nur Gegner in Heldennähe werfen Punktlicht-Schatten (wie beim Teil-Renderer).
- **Einbindung:** `MonsterRenderer` (entities/monsters/render.js) reicht alle Rig-Ids aus `CROWD_RIGS` an den Massen-Renderer weiter; alle anderen bleiben Teil-Rigs. KI und Kampf merken keinen Unterschied (gleiche `rig()`-Schnittstelle, Clipdauern und Treffer-Zeitpunkte des alten Rigs werden beim Backen übernommen). `legacyMonsterModels` in den Einstellungen schaltet zurück.
- **Umgestellt:** Welkling, Schlickwelkling, Glutwelkling (Zombie-Animationen aus der Universal Animation Library). 113–130 Welklinge gleichzeitig ohne messbaren Bildratenverlust.
- **Teil 2 erledigt:** Wachwerk/Glutwachwerk (Hörnerhelm, Platten, Zweihänder), Schildwerk/Obsidian-Schildwerk (Schild + Streitkolben), Splitterschütze (Wurfbewegung), Echos (Echo, Echo-Koloss; bläulich leuchtend, Auftauchen = Sterben rückwärts gebacken). Rüstung aus equipment.glb wird als starres Teil fest an den Sockel-Knochen gebunden und mit den Vertexfarben mitgerendert. Effektleuchten auf texturierten Figuren halbiert. 162 Massen-Figuren ≈ 17–18 fps (vorher 20 mit Teil-Rigs bei weniger Figuren).
- **Offen:** Zerfall-Tode (shatter/explode) für Skinned-Figuren (derzeit normaler Tod + Leiche), Kobolde/Faulquell/Bosse bleiben Teil-Rigs, eigene Konstrukt-Texturen (Stein statt Stoff).

## 17. Paket P1: Leistung + Story-Einstieg (09.12.2026)

Messung vorher (Wendelauen, Spielstand Stufe 4): ~18–20 fps, 2863 Draw-Calls und 3,1 Mio. Dreiecke pro Bild (inkl. Schatten).
Hauptursache: Alle Skinned-Figuren (40 Tiere à 7 Meshes, alle Kit-NPCs) hatten `frustumCulled = false` und wurden in jedem Bild
achtfach gezeichnet (Kamera, Sonnenschatten, 6 Seiten des Laternen-Punktlichts), auch 200 m entfernt. Ohne Tiere: 46 → 12 ms Bildzeit.

**Leistung**
- [x] L1 Feste Hüllkugeln für Skinned-Figuren (`engine/characters/skinnedBounds.js`), genutzt von Tieren und dem Charakter-Baukasten.
- [x] L2 Tiere: Animation nah jedes Bild, ab 40 m ~10×/s, ab 80 m ~3×/s (`Animal._tickMixer`).
- [x] L3 Kleine statische Props (< 0,35 m) werfen keine Schatten mehr.
- **Ergebnis Wendelauen:** Bildzeit (CPU+GPU) 46 → 12,7 ms, Draw-Calls 2863 → 569, Dreiecke 3,1 → 1,4 Mio. Hallstein 13,8 ms.
  Hinweis: Das eingebettete Vorschaufenster der Entwicklungsumgebung taktet `requestAnimationFrame` auf ~24/s herunter
  (auch mit verstecktem Canvas); die Bildzeit ist dort das aussagekräftige Maß.

**Story-Einstieg (Story-Bibel §4 „Ablauf Akt I“, Grundlagen §5.4)**
- [x] S1 Prolog „Aleits letztes Wort“ (`aleitsHint`): Ein neues Spiel beginnt in Wendelhain an Aleits Kräuterhütte (Osthof der Wendelauen),
  nicht vor dem Tor. Abschied am Sterbebett (Dialog), Erbstück „Aleits Splitter“ (Kristallsplitter in Holz), Auftrag: nach Hallstein zu Maren.
- [x] S2 Die erste Horde stürmt das Tor, wenn der Held sich ihm nähert (nicht mehr beim Laden). Kampfeinführung auf dem Weg.
- [x] S3 Questkatalog bereinigen: Die alte Truhen-Quest (`ew_act1_mothers_hint`, nicht abschließbar) und die doppelte Schrein-Quest
  weichen dem Prolog; Siedlungsstufe 2 hängt am Klangturm (`silentBell`).
- [x] S4 Erste Station: Bei der ersten Aktivierung erklärt ein kurzer Text Registrierung und Rekonstruktion (Grundlagen §8).

**Umsetzung Story-Einstieg (Details)**
- Aleits Kräuterhütte (`healer_hut` aus dem Stadt-Baukasten) steht am Osthof (62, 100), Tür zur Straße nach Hallstein. Aleit
  (Baukasten-Figur, graue Flechte) sitzt auf einer Bank davor (`Sitting_Idle_Loop`). Neue Helden beginnen vor ihr
  (`greyfields` `spawn` ist ein Getter: Prolog offen → Hütte, sonst Tor).
- Dialog (6 Seiten, `data/text/dialogue.js` `aleit`): Orden der Stille, Vater aus Uldrun, der Splitter, „Geh zum Turm, der von
  selbst läutet. Maren weiß, welchen ich meine.“ Nach der letzten Seite: Quest erfüllt, Flag `aleitShard`, Aleit kommt langsam
  zur Ruhe (Animation läuft aus). Später steht die Bank leer.
- „Sturm auf Hallstein“ braucht jetzt den Prolog. Die Torhorde erscheint erst, wenn der Held danach bis auf 24 m ans Tor kommt
  (`WorldQuests._updatePrologue`, `spawnGateHorde` in `world/spawns.js`).
- Alte Spielstände: Wer „Sturm auf Hallstein“ begonnen oder die Horde gebrochen hat, bekommt den Prolog still als erledigt.
- Intro-Text endet jetzt vor dem Abschied (er nimmt ihn nicht mehr vorweg).
- Neuer Held trat in das Gebiet ein, bevor `G.character` gesetzt war (Quests blieben gesperrt): Quests holen den Gebietseintritt
  beim Wechsel nach „playing“ nach.

**Offen nach P1**
- Der Wanderer (Vaelith) als erste Begegnung am Klangturm nach dem Taktgeber (Story-Bibel §4, Schritt 3).
- Kampfeinführung an den Dorfrändern von Wendelhain (kleine Gruppe vor der Horde), Hinweis-Texte für Ausweichen/Fähigkeiten.
- Die Akt-II–VI-Katalogquests (`ew_act2_*` …) können wie die alten Akt-I-Einträge nicht fortschreiten (nur Basis-Quests werden
  ausgewertet): Sie brauchen echte Ziele in der Welt, sobald die Gebiete dafür existieren.
- Aleits Kopf: die Flechte des Orc-Haarteils wirkt etwas jung; eigenes älteres Gesicht/Haar wäre besser.

## 18. Questgenerator „Erzählungen“ (11.12.2026, erledigt)

Prozedurale, mehrteilige Aufträge der Provinzdörfer mit Fortsetzungen. Beschreibung und Technik: `WELTKONZEPT_ARDUN.md`, Abschnitt 6d.

- Weltkarte und Reisefenster fragen jetzt `currentZone()` (`data/worldIndex.js`). Vorher hielten sie Hallstein nach einem Besuch in
  einer Provinz noch für diese Provinz, und die Reise dorthin war gesperrt.
- Reisen kostet jetzt wirklich Gold oder Essenz (vorher wurde nur eine Kopie belastet).

## 19. Resonanzgeflecht, Chronik und Gespräche (12.12.2026, erledigt)

**Talente** (Inhalt: Story-Bibel §6)
- Daten `data/talents.js` (37 Knoten, 73 Ränge je Pfad), Texte de/en `data/text/talents.js`, Logik `game/talents.js`.
  29 Punkte auf Stufe 30. Ältere Verteilungen werden beim Laden ohne Kosten erstattet (`character.talentsV`).
- 45 Verhaltensknoten: in den Fähigkeitsdateien und in `combat/talentMods.js` (Haken `preHitHooks`, `deathGuards`).
- Oberfläche `ui/talents.js` + `ui/talents/weave.js`: Vollbild-Leinwand mit geflochtenen Fäden, Zoom und Verschieben.
  Linksklick lernt, Rechtsklick nimmt eben Gelerntes zurück, „Geflecht lösen“ kostet Gold.
- Fertigkeitenfenster (K) im gleichen Rahmen, mit fremden Fähigkeiten und Texten in beiden Sprachen.

**Chronik** (J, `ui/quests.js`, Bilder `ui/journal/art.js`)
- Kapitel Saga, Aufgaben, Erzählungen, Bruchstücke. Jede Aufgabe ist ein Knoten am Faden; daneben ein Pergamentblatt mit
  getuschter Landschaft des Schauplatzes, Auftraggeber, Zielen, Reiseweg, Spuren und Belohnungen. Sprung auf die Karte.
- Pfeiltasten wechseln Eintrag und Kapitel.

**Gespräche** (`ui/dialogue.js`): Bogenfenster mit Bildnis, Seiten als Knoten, Zettel mit Ziel und Belohnung, sobald ein Gespräch
eine Aufgabe vergibt oder abschließt. Bildnisse der Hallsteiner passen jetzt zu Alter und Beruf.

**Prüfen**
- `node tools/check_talents.mjs`: Aufbau, Texte, Regeln, Erreichbarkeit.
- `tools/talent_probe.js` (Browser-Konsole, Testfigur): löst jeden Verhaltensknoten im Kampf aus.

## 20. Questakten und neue Verwaltung (12.12.2026, erledigt)

**Questakten** (Regeln: `questsystem/QUEST_HANDBUCH.md`)
- Eine Quest ist eine Datei in `src/quests/packs/akten/`: Texte de/en, Abschnitte, Antworten mit Folgen, Bedingungen, Ausgänge.
  Neue Quests brauchen keinen Programmcode und können von einem anderen Agenten geschrieben werden.
- `node tools/quest.mjs` legt an, prüft alle Wege, zeigt das Drehbuch. `tools/quest_autoplay.js` spielt Akten im Browser durch.
- Erste Akten: „Wenzels Lampe“ und „Der letzte Brief“.

**Verwaltung** (F9, `admin.html`; Aufbau: `verwaltung/ADMIN_HANDBUCH.md`)
- Vier Bereiche plus Übersicht, Sprungsuche mit Strg + K, jede Seite eine Datei und eine Zeile im Verzeichnis.
- Neu: Questakten mit Ablaufbild und Prüfung, Verlauf, Erzählungen, Weltverzeichnis, Spielregeln, Protokoll, Sicherungen.
- Entfernt: erfundene Servermesswerte, rund 35 Einstellungen ohne Wirkung und eine vorgetäuschte Sicherungsliste.

**Behoben:** Neue Helden verloren beim ersten Laden ihren Questfortschritt (`core/save.js`, einmalige Rücksetzung traf auch sie).

**Als Nächstes:** automatische Tests, Geflechtsicht, Gegner und Bosse, Kampf E4, danach Akt II.
