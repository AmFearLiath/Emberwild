# Emberwild – Entwicklungsplan nach ASHFALL

**Stand:** 09.12.2026 · **Status:** Vorschlag zur Abstimmung

Dieses Dokument beschreibt, wie ich Emberwild weiterentwickeln würde. Es beantwortet deine Wünsche (ASHFALL entfernen, neue
Charaktere, neue Texturen, Story-Umbau, Ego-Perspektive) und ordnet sie in eine Reihenfolge, bei der das Spiel nach jeder
Phase spielbar bleibt. Stellen, an denen ich deine Entscheidung brauche, sind mit **❓ Entscheidung** markiert.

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

*Wird nach der technischen Prüfung ergänzt, siehe Abschnitt 7a. Ich trage das Ergebnis hier ein, sobald ich den
Kamera-, Eingabe- und Kampfcode durchgesehen habe.*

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

1. Namen für Heimatdorf und Gebiete (Vorschläge in Abschnitt 3).
2. Klassen umbenennen und behalten oder langfristig klassenlos (Abschnitt 4.3).
3. Umgang mit Assets ungeklärter Lizenz im öffentlichen Repo (Abschnitt 9).
4. Ego-Perspektive umsetzen ja/nein, nach der Machbarkeitsprüfung (Abschnitt 7).
