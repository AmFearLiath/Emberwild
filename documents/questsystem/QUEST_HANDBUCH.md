# Quest-Handbuch

Für alle, die Quests für Emberwild schreiben, besonders für Agenten ohne Vorwissen. Wer dieses Handbuch und die Story-Bibel
gelesen hat, kann eine vollständige Quest liefern, ohne Spielcode anzufassen.

**Eine Quest ist eine Datei.** Sie heißt *Akte*, liegt in `src/quests/packs/akten/<id>.js` und enthält nur Daten: Texte, Orte,
Figuren, Abschnitte, Folgen. Spiel, Chronik, Marker, Gespräche, Speichern und Verwaltung lesen sie von allein.

Inhalt: [1 Arbeitsauftrag](#1-arbeitsauftrag-zum-kopieren) · [2 Ablauf](#2-ablauf-in-acht-schritten) ·
[3 Feste Regeln](#3-feste-regeln) · [4 Was eine gute Quest ausmacht](#4-was-eine-gute-quest-ausmacht) ·
[5 Wissensstufen](#5-die-geschichte-und-was-wann-bekannt-ist) · [6 Sprache](#6-sprache) · [7 Aufbau der Akte](#7-aufbau-der-akte) ·
[8 Abschnittsarten](#8-abschnittsarten) · [9 Verzweigen](#9-verzweigen) · [10 Bedingungen](#10-bedingungen) ·
[11 Folgen, Kosten, Lohn](#11-folgen-kosten-und-lohn) · [12 Rezepte](#12-rezepte) · [13 Prüfen und testen](#13-prüfen-und-testen) ·
[14 Fertig, wenn](#14-fertig-wenn) · [15 Wortschatz erweitern](#15-den-wortschatz-erweitern) ·
[16 Erzählungen](#16-erzählungen-der-dörfer-prozedural)

---

## 1. Arbeitsauftrag zum Kopieren

```text
Du schreibst Quests für das Spiel Emberwild (Arbeitsordner: das Repository).

Lies zuerst vollständig:
  1. documents/questsystem/QUEST_HANDBUCH.md   Regeln, Format, Arbeitsweise (verbindlich)
  2. documents/STORY_BIBEL_EMBERWILD.md        Welt, Figuren, Ablauf der Geschichte (verbindlich)
  3. src/quests/packs/akten/wenzelsLampe.js    Musterakte

Aufgabe: <z. B. „Eine mittlere Nebenquest ab Stufe 8, die zeigt, wie der Orden der Stille von innen aussieht.“>

Halte den Ablauf aus Abschnitt 2 ein. Ändere nur Dateien in src/quests/packs/akten/ und die erzeugte
src/quests/packs/index.js. Fehlt dir etwas im Wortschatz (Ort, Gegenstand, Figur), schreib die Quest ohne es
und nenne die Lücke im Bericht.

Fertig bist du erst, wenn alles aus Abschnitt 14 erfüllt ist. Berichte am Ende: id, Kern in einem Satz, Entscheidung
und Ausgänge, Ausgabe von „node tools/quest.mjs pruefe“, was du im Spiel getestet hast und was nicht.
```

## 2. Ablauf in acht Schritten

1. **Bestand ansehen.** `node tools/quest.mjs liste` zeigt alle Quests, ihre Reihenfolge und ihre Voraussetzungen. Keine Geschichte
   zweimal erzählen.
2. **Kern festlegen**, bevor eine Zeile Text entsteht. Vier Sätze, sie stehen später als Kommentar über der Akte:
   *Kern* (wer will was, und warum gelingt es nicht ohne den Helden), *Wahrheit* (was sich herausstellt und woran man es vorher
   merken kann), *Entscheidung* (was der Held wählt und was beides kostet), *Nachhall* (wer spricht danach davon).
3. **Zeitpunkt wählen.** Nach welcher Quest spielt es? Das wird `when` und bestimmt, was bekannt ist (Abschnitt 5).
4. **Anlegen:** `node tools/quest.mjs neu meineQuest` schreibt die Vorlage und trägt die Akte ein.
5. **Orte und Leute wählen:** `node tools/quest.mjs welt` zeigt alles, was es in der Welt gibt: `orte`, `personen`, `dinge`, `gegner`,
   `taten`, `bedingungen`, `abschnitte`, `folgen`, `provinzen`, `faeden`, `wissen`. **Nur diese Namen sind erlaubt.** Nie raten.
6. **Schreiben.** Erst das Gerüst (Abschnitte, Ziele, Antworten), dann die Texte, jeweils Deutsch und Englisch.
7. **Prüfen:** `node tools/quest.mjs pruefe meineQuest`, bis 0 Fehler und 0 Warnungen bleiben. Danach
   `node tools/quest.mjs zeige meineQuest` und den Text laut lesen, auch mit `en`.
8. **Im Spiel testen** (Abschnitt 13) und berichten.

## 3. Feste Regeln

Das meiste davon erzwingt `pruefe`. Ein Verstoß ist ein Fehler, keine Stilfrage.

1. **Nur Daten.** Keine Funktionen, keine Importe außer `../define.js`, kein Spielcode.
2. **Nur der Wortschatz.** Orte, Figuren, Gegner, Gegenstände, Taten aus `welt`. Was dort fehlt, gibt es nicht.
3. **Beide Sprachen.** Jeder Text ist `L('Deutsch', 'English')`. Englisch ist eine eigene gute Fassung, keine Wort-für-Wort-Übersetzung.
4. **Nie festsitzen.** Jede Auswahl hat mindestens eine Antwort ohne Kosten und ohne Bedingung. Nach jedem Scheitern geht es weiter.
   Jeder Weg führt zu einem `end`.
5. **Nichts verraten.** Namen und Wahrheiten erst, wenn die Geschichte sie preisgibt (Abschnitt 5).
6. **Die Bibel gilt.** Widersprich keiner Festlegung. Was in Abschnitt 8 der Bibel offen ist, bleibt offen. Niemand aus dem festen
   Personal stirbt, verreist dauerhaft oder wechselt die Seite.
7. **Keine alten ids ändern.** `id` der Akte, der Abschnitte, Antworten und Merker stehen in Spielständen. Nach der Veröffentlichung
   nur noch Texte ändern und Neues ergänzen. (Verschwindet ein Abschnitt doch, setzt das Spiel die Quest an den Anfang zurück.)
8. **Lohn aus der Größe.** Er wird berechnet. `reward` nur, wenn die Geschichte einen bestimmten Gegenstand verlangt.
9. **Spielernamen nur als `{held}`.** Das Geschlecht des Helden ist unbekannt: „du“, nie „er“, „sie“, „Krieger“ oder „Heldin“.

## 4. Was eine gute Quest ausmacht

Eine Quest in Emberwild ist eine kurze Geschichte über einen Menschen, der etwas nicht allein schafft. Kämpfe und Wege dienen ihr.

- **Ein Mensch mit einem Wunsch.** Nicht „Töte sechs Welklinge“, sondern: Wenzel weiß nicht mehr, wann Nacht ist, seit du die Glocke
  zum Schweigen gebracht hast. Die Welklinge stehen dort, wo sein Licht früher hinreichte.
- **Aus der Geschichte, nicht neben ihr.** Am besten ist die Quest eine Folge dessen, was der Held getan hat, oder sie zeigt eine
  Seite der Welt, die in der Hauptgeschichte nur gestreift wird (Orden, Uldrun, der Bruch, das Register, der Vater).
- **Eine Wahrheit, die man vorher sehen kann.** Mindestens ein Fundstück oder Satz verrät sie dem, der aufmerksam liest. Wer sie
  kennt, bekommt eine andere Zeile oder Antwort (`set` an der Nachfrage oder am Abschnitt, `if` an Seite oder Antwort).
- **Eine Entscheidung zwischen zwei guten oder zwei schlechten Dingen.** Kein Gut gegen Böse. Beide Seiten haben recht, beides kostet.
  Die Antworten sagen, was man tut, nicht wie edel man ist.
- **Folgen, die man sieht.** Jede Entscheidung ändert mindestens zwei Dinge: den Ausgang und etwas, das bleibt (eine Zeile im
  `echo`, eine Figur, die nun woanders steht, eine Spur in der Welt, ein Merker für spätere Quests).
- **Abwechslung.** Nie zweimal dieselbe Art hintereinander. Eine mittlere Quest nutzt mindestens vier verschiedene Arten und
  mindestens zwei Orte. Ein Kampf braucht einen Grund, der in der Geschichte liegt.
- **Schluss mit einem Bild.** Der Ausgang fasst nicht zusammen und lobt nicht. Er zeigt, was jetzt anders ist.

**Nicht:** Botengänge ohne Wendung, „Bring mir zehn …“ ohne Grund, Träume, Amnesie, Doppelgänger, der Auserwählte, ein
Bösewicht, der alles erklärt, ein Auftraggeber, der nur lobt.

**Verknüpfen.** Volle Wirkung entsteht zwischen Quests: `mark:andereQuest.merker` und `ending:andereQuest=ausgang` fragen frühere
Entscheidungen ab, `bond:` das Ansehen, `tale:` und `thread:` die Erzählungen der Dörfer, `class:` den Pfad des Helden. Eine
Reihe (2 bis 4 Akten mit gleichem `chapter`) ist stärker als vier einzelne Quests.

## 5. Die Geschichte und was wann bekannt ist

Vollständig in der [Story-Bibel](../STORY_BIBEL_EMBERWILD.md). Das Gerüst, an dem `when` hängt:

| nach Quest | Der Held weiß | Neu erreichbar |
|---|---|---|
| `aleitsHint` | Mutter tot, Splitter geerbt, „Geh zum Turm“ | Burg Hallstein, Wendelauen |
| `ashAtTheGate` | Verwerfungen greifen die Burg an | Klangturm, Provinzen, Erzählungen |
| `silentBell` | Glocke war ein bröckelndes Siegel, der Wanderer, Morvel als Name | Archiv |
| `beneathChapel` | Aufzeichnungen des Vaters, alte Schrift | Nereth |
| `whatSleeps` | Das Archiv wurde absichtlich geflutet | Glutschächte |
| `intoHollow` | Uldrun ist wirklich, Technik unter der Erde | Stille Station, Ystra |
| `ashKing` | Station erwacht, kennt den Helden | Steinbruch Hallgrub |
| `firstBuilders` … `threeNodes` | Ströme, Peilsteine, Knoten, Brief des Vaters („U.“) | Klause, Moor, Klamm, Gräber |
| `vaelithUnbound` | Der Wanderer ist Vaelith, er verursachte den Bruch | Vaelith in Hallstein |
| `orderOfSilence` | Orden der Stille offen, Brida, Stillsteine | Stillfurt |
| `silentStation` | Prior Anselm, Furcht vor einem zweiten Bruch | |
| `oathAtTheSeal` | Vaeliths Schwur, der Orden wacht mit | (Ende des jetzigen Inhalts) |

`node tools/quest.mjs welt wissen` nennt die gesperrten Namen. **Nie:** Der Name des Vaters fällt erst in Akt III; schreib „dein Vater“
oder „U.“. Ob er lebt, bleibt offen. Yeonewenia und die anderen Reiche hinter dem Schleier sind nicht betretbar.

**Haltung der Welt:** Verwerfungen sind Wunden, keine Bosheit. Der Orden der Stille fürchtet sich und hat Gründe. Vaelith rät und
widerspricht, entscheidet aber nie für den Helden. Es gibt keine Götter, keine Dämonen, keine Untoten und keine Prophezeiung.

**Ton nach Ort:** Heimat grün und warm. Provinzen lebendig, jede anders: Brannmark bäuerlich, Malsken reich und laut, Stille Lande
leise und streng, Mondrach Bergbau und Stein. Ruinen kühl. Glutschächte heiß und technisch.

## 6. Sprache

- Kurze Hauptsätze. Gegenstände statt Gefühle: „Ich stelle jeden Abend einen Teller hin, und er bleibt voll.“
- Menschen reden aneinander vorbei, weichen aus, untertreiben. Niemand erklärt die Welt.
- Jede Figur klingt anders: Hagen trocken, Hedda misst alles an Werkzeug, Gerlach umständlich, Pim fragt. Siehe `welt personen`.
- In `talk` spricht die Figur selbst, ohne Anführungszeichen. In `finds`, `use`, `done` und `end` erzählt die Stimme des
  Spiels im Präsens mit „du“. Wörtliche Rede steht dort in „…“.
- Deutsch „…“, Englisch “…” und ’. Keine geraden Anführungszeichen, keine Gedankenstriche. Schreib zwei Sätze.
- Längen: Seite höchstens 420 Zeichen (gut sind 150 bis 280), Ziel 90, Antwort 110, Titel 42, Zusammenfassung 140.
- 2 bis 4 Seiten je Gespräch. Wer mehr wissen will, bekommt Nachfragen (`ask`).
- Nie: Quest, Level, XP, NPC, Boss, Untote, Skelett, Ghul, Wegpunkt, Auserwählter. Statt dessen: Verwerfung, Welkling, Wachwerk, Station.
- Ziele sind Befehle mit Ort: „Finde Wenzel im Klangturm“. `hint` hilft, wenn man nicht weiterkommt. `log` steht nach dem
  Abschnitt in der Chronik und blickt zurück („Wenzel saß im Klangturm und wartete.“).

## 7. Aufbau der Akte

```js
// meineQuest: ein Satz, worum es geht
// Kern: … Wahrheit: … Entscheidung: …
import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'meineQuest', kind: 'side', size: 'mittel', when: 'quest:silentBell & level>=5',
  giver: 'elise',
  title: L('…', '…'), summary: L('…', '…'), description: L('…', '…'),
  offer: { say: [L('…', '…')], accept: L('…', '…'), later: L('…', '…'), thanks: [L('…', '…')] },
  figures: { bote: { name: L('…', '…'), title: L('…', '…'), look: 'kael', nod: L('…', '…') } },
  steps: [ /* Abschnitt 8 */ ],
  echo: [{ who: 'elise', if: 'geholfen', say: L('…', '…') }],
  traces: [{ prop: 'cairn', area: 'greyfields', at: 'road', label: L('…', '…'), text: L('…', '…') }],
});
```

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `id` | ja | camelCase ohne Umlaute, gleich dem Dateinamen. Danach nie ändern. |
| `kind` | ja | `side` Nebenquest, `main` Hauptgeschichte (braucht `order`, ist nicht aufgebbar). |
| `title` `summary` `description` | ja | Name; ein Satz für die Liste; Anlass für die Chronik, ohne die Wahrheit zu verraten. |
| `when` | meist | Bedingung, ab der die Quest angeboten wird (Abschnitt 10). |
| `size` | nein | `klein` 3–7, `mittel` 5–12, `gross` 8–20, `haupt` 6–26 Abschnitte mit Ziel. Bestimmt den Lohn. Standard `mittel`. |
| `level` | nein | Empfohlene Stufe, sonst die Mindeststufe aus `when`. |
| `start` | nein | `talk` (Standard): Auftraggeber mit „!“. `find`: ein Gegenstand in der Welt. `auto`: beginnt von selbst. |
| `giver` | bei `talk` | Jemand aus Hallstein (`elise`) oder eigene Figur (`@bote`, braucht `stand`). Nicht `vil:`. |
| `find` | bei `find` | `{ area oder province, at, prop, label }`. `offer` ist dann der Text am Fundstück. |
| `offer` | außer `auto` | `say` Seiten des Angebots, `accept` und `later` Antworten des Helden, `thanks` Seiten nach der Zusage. |
| `figures` | nein | Eigene Figuren: `name`, `title`, `look` (Aussehen nach einem Vorbild), `nod` (ihr Satz, wenn nichts ansteht), `stand`. |
| `steps` | ja | Die Abschnitte. Der erste ist der Anfang. |
| `echo` | empfohlen | Zeilen, die Bewohner nach dem Ende sagen: `who`, `if`, `say`. |
| `traces` | nein | Bleibende Gegenstände nach dem Ende (mit `if` auch schon währenddessen). |
| `chapter` | nein | Gruppe in der Chronik. Gleicher Text = gleiche Gruppe. |
| `act` `order` | Haupt | Akt und Platz in der Hauptgeschichte (bisher belegt: 0 bis 14). |
| `reward` | nein | `{ item: { rarity, slot } }`, `{ item: null }`, `xp`, `gold` bis zum Anderthalbfachen. |
| `notes` | nein | Notiz für andere Autoren, erscheint nur in der Verwaltung. |

**Figuren (`who`, `giver`):** `elise` festes Personal · `@bote` eigene Figur · `vil:elder|innkeeper|merchant|smith` Bewohner des Dorfes
einer Provinz. Festes Personal lässt sich auch anderswo hinstellen, dann mit `at`. Achte auf „ab …“ und „bis …“ in `welt personen`.

**`stand`** stellt eine eigene Figur auf, unabhängig vom Abschnitt: `[{ area, at, if?, after? }]`. Für Auftraggeber: der Platz, an dem
sie warten. Mit `after: true` steht sie dort nach dem Ende der Quest. Die erste passende Zeile gilt.

**Orte (`at`):** ein Name aus `welt orte`, oder `{ spot: 'road', dx: 3, dz: -2 }` für einige Meter daneben. In Provinzen (`province: 2`)
gelten die Plätze unter „province“. Offen sind Brannmark, Malsken, Stille Lande und Mondrach. `area` oder `province` gilt auch für
die folgenden Abschnitte, bis ein neuer Ort genannt wird. Dungeons mit Ebenen: `level: 2`.

## 8. Abschnittsarten

Felder für **alle** Arten: `id`, `kind`, `obj` (Ziel in der Anzeige), `hint`, `log`, `area`/`level`/`province`, `at`, `next`, `if`, `else`,
`set` (Merker beim Verlassen), `do` (Folgen beim Verlassen), `fail`. `anywhere: true`: Der Abschnitt gilt an jedem Ort.

| Art | Pflicht | Möglich | Was passiert |
|---|---|---|---|
| `talk` | `who` `say` `obj` | `choices` | Figur ansprechen. Ohne `choices` geht es nach der letzten Seite weiter. |
| `search` | `finds` `obj` `at` | `ordered` `foes` `done` `label` | 1 bis 6 Fundstücke lesen. `ordered`: erscheinen nacheinander. |
| `use` | `label` `obj` `at` | `prop` `say` `choices` `foes` `boss` `intro` `done` | Ein Gegenstand mit eigener Szene, auf Wunsch Kampf davor. |
| `guard` | `label` `foes` `obj` `at` | `prop` `waves` `intro` `done` | Gegenstand berühren, dann 1 bis 4 Wellen abwehren. |
| `fight` | `obj` `at` + `foes`/`boss` | `intro` `done` `label` | Kampf beginnt, wenn der Held näher kommt. |
| `hunt` | `target` `count` `obj` | `at` `foes` `drop` `done` `label` | Gegner zählen. `drop: { name, chance }`: zählt nur mit Beute. |
| `escort` | `who` `at` `to` `obj` | `foes` `done` | Figur geht von `at` nach `to`, der Held bleibt bei ihr. |
| `reach` | `obj` `at` | `r` `done` `label` | Hingehen (Umkreis `r`, Standard 6 m). |
| `node` | `obj` `province` | `done` `label` | Knoten der Provinz zum Klingen bringen. Klingt er schon, geht es sofort weiter. |
| `deed` | `on` `obj` | `match` `count` `done` `label` | Eine Tat irgendwo in der Welt (`welt taten`): bauen, Truhe, Riss, Station … |
| `wait` | `until` `obj` | `done` `label` | Bis `morning`, `midday`, `evening` oder `night`. |
| `branch` | `cases` `next` | | Unsichtbare Weiche: `cases: [{ if, next }]`, sonst `next`. |
| `end` | `title` `text` | `say` `do` | Ein Ausgang. Titel und Text stehen in der Chronik. |

```js
// search
{ id: 'spuren', kind: 'search', area: 'greyfields', at: 'road', obj: L(…), finds: [
  { prop: 'tracks', label: L(…), text: L(…), clue: L(…) },          // clue: Stichwort für die Chronik
] }
// Kampf: Gruppe nach Herkunft, oder genau; die Stärke folgt der Stufe des Helden
foes: { theme: 'welk', n: 2, toast: L(…) }                            // n 1 bis 3
foes: { mix: [['ghoul', 4], ['archer', 2]] }                          // je höchstens 8
boss: { type: 'knight', name: L(…) }
// Scheitern: nach Zeit am Ort oder durch den Tod; es geht immer weiter
fail: { after: 150, next: 'zuSpaet', text: L(…) }      fail: { death: true, next: 'geschlagen', text: L(…) }
```

In Hallstein und dort, wo in Provinzen Leute leben (Dorfplatz, Gasthaus, Seitengasse), wird nicht gekämpft. `pruefe` meldet das.

## 9. Verzweigen

**Antworten** (`choices` an `talk` und `use`):

```js
choices: [
  { id: 'warum', ask: true, label: L('Warum die Lampe?', …), say: [L(…)], set: 'gefragt' },      // Nachfrage: bleibt in der Szene
  { id: 'gehen', label: L('Komm mit heim.', …), say: [L(…)], set: 'heim', next: 'heimweg' },     // Entscheidung: führt weiter
  { id: 'zahlen', label: L('Ich zahle das Öl.', …), cost: { gold: 40 }, do: [{ bond: { volk: 1 } }], next: 'ende' },
  { id: 'buch', if: 'gelesen', label: L('Ich habe dein Buch gelesen.', …), next: 'wahrheit' },   // nur mit Wissen
]
```

- `ask` verschwindet nach dem Stellen. Kosten erscheinen von allein am Text; wer nicht zahlen kann, sieht die Antwort ausgegraut.
- Höchstens 6 Antworten, davon mindestens eine frei von `cost` und `if`.
- Alle Entscheidungen brauchen eine Folge: anderes `next`, `set` oder `do`.

**Merker** (`set: 'geholfen'` oder `['a', 'b']`) gelten in der eigenen Akte. Bedingte Seiten: `say: [{ if: 'geholfen', t: L(…) }, { if: '!geholfen', t: L(…) }]`.
`pruefe` läuft **jeden** Weg ab und meldet Seiten, die nie erscheinen, leere Szenen, unerreichbare Abschnitte und Sackgassen.

**Abschnitt überspringen:** `if` am Abschnitt; ist es falsch, geht es zu `else`, sonst zu `next`.

**Zusammenführen:** Wege dürfen sich trennen und wieder treffen. Am Ende sortiert ein `branch` nach Merkern in die Ausgänge.

## 10. Bedingungen

Für `when`, `if`, `cases`. Verknüpfen mit `&` und, `|` oder, `!` nicht, Klammern, Vergleiche `= != < <= > >=`.

```text
quest:silentBell & level>=8            mark:wenzelsLampe.selbst | bond:volk>=3
(thread:tiefe>=2 | tale:lied>=1) & night      ending:derLetzteBrief=endeTor & !class:ironclad
```

Alle Arten: `node tools/quest.mjs welt bedingungen`. Ein Name ohne Art ist ein Merker der eigenen Akte; in `when` gibt es keine.
Wird in einer Bedingung eine Quest verlangt, gilt ihr Wissen auch im Text dahinter: `{ if: 'quest:vaelithUnbound', t: L('Vaelith …') }` ist erlaubt.

## 11. Folgen, Kosten und Lohn

`do` ist eine Liste und steht an Abschnitten, Antworten und Ausgängen:

| Folge | Beispiel | Grenze |
|---|---|---|
| Ansehen | `{ bond: { orden: 1, volk: -1 } }` | je −3 bis 3, gesamt −10 bis 10 |
| Bruchstück eines Fadens | `{ fragment: 'tiefe' }` | höchstens eines je Quest |
| Merker für die ganze Welt | `{ flag: 'lampeBrennt' }` | nur wenn Spielcode oder viele Quests ihn brauchen, sonst `set` |
| Gold, Erfahrung | `{ gold: 20 }`, `{ xp: 0.05 }` (5 % einer Stufe) | zusammen unter dem Hauptlohn |
| Güter, Material, Gegenstand | `{ resources: { food: 20 } }`, `{ materials: { dust: 3 } }`, `{ item: { rarity: 'magic', slot: 'ring' } }` | sparsam |
| Wirkung | `{ phase: 'evening' }`, `{ heal: true }`, `{ shake: true }`, `{ toast: L(…) }` | |

Kosten (`cost`): `gold`, `resources`, `materials`. Den Hauptlohn berechnet das Spiel aus `size` und Stufe. Ein Ausgang, der weniger
einbringt, ist erlaubt und oft der schönere.

## 12. Rezepte

- **Wahrheit erarbeiten:** `search` mit verstecktem Hinweis → `talk`, in dem `ask` mit `set` danach fragt → spätere Seite mit `if`.
- **Umweg:** A → B → C → zurück zu B, wo die Antwort aus C alles anders aussehen lässt. Drei `talk`/`search` an verschiedenen Orten.
- **Vor Ort entscheiden:** `use` mit `foes` (Wächter), dann `choices` am Gegenstand selbst.
- **Zu spät kommen:** `fight` oder `guard` mit `fail.after`. Der schlechte Weg ist eine eigene, gute Geschichte.
- **Fund am Wegrand:** `start: 'find'`, kein Auftraggeber. Siehe `derLetzteBrief.js`.
- **Fortsetzung:** neue Akte mit `when: 'ending:ersteQuest=ausgangA | ending:ersteQuest=ausgangB'`, erste Seite je nach Ausgang.
- **Nutzung der Siedlung:** `deed` mit `on: 'build'`, `match: { id: '…' }`, danach ein Gespräch, das den Bau erwähnt.
- **Warten, das sich lohnt:** `wait until: 'night'`, dann eine Szene, die nur nachts Sinn ergibt.

## 13. Prüfen und testen

```text
node tools/quest.mjs neu <id>          Vorlage anlegen und eintragen
node tools/quest.mjs pruefe [id]       alle Regeln, alle Wege
node tools/quest.mjs zeige <id> [en]   als Drehbuch lesen
node tools/quest.mjs welt [thema]      Wortschatz
node tools/quest.mjs liste             alle Quests mit Voraussetzungen
node tools/quest.mjs index             Verzeichnis neu schreiben (nach Umbenennen oder Löschen einer Datei)
```

**Im Spiel.** Server: `python tools/serve.py 8123` (oder `start.bat`). Testfigur direkt in die Quest setzen:

`http://localhost:8123/play.html?autostart=1&nointro=1&cls=ironclad&name=Tester&area=town&quality=low&akte=<id>&schritt=<abschnitt>`

Automatisch durchspielen, in der Browser-Konsole:

```js
const t = await import('/tools/quest_autoplay.js'); await t.setup();
t.every('meineQuest');          // jede Antwort und jedes Scheitern einmal; dauert Minuten
R                               // Ergebnis: fail muss überall null sein, ending zeigt die Ausgänge, log nur Zeilen mit ✔
__err                           // muss leer sein
```

Von Hand: `G.debug.packs.start(id)`, `.to(id, abschnitt)`, `.skip(id)`, `.choose(id, antwort)`, `.reset(id)`, `.state(id)`.
In der Verwaltung (`admin.html`, Geschichte → Questakten) stehen Ablaufbild, Drehbuch und Prüfbericht jeder Akte.

**Was der Testlauf nicht sieht** und ein Mensch oder Agent ansehen muss: Steht die Figur sinnvoll? Liest sich der Text im Fenster gut?
Passt der Gegenstand zum Text? Ist der Weg nicht zu lang?

## 14. Fertig, wenn

- [ ] `node tools/quest.mjs pruefe` meldet 0 Fehler und 0 Warnungen für alle Akten.
- [ ] Kern, Wahrheit und Entscheidung stehen als Kommentar über der Akte.
- [ ] Mindestens eine Entscheidung mit sichtbarer Folge, mindestens zwei Ausgänge (klein: einer genügt).
- [ ] Mindestens eine Zeile `echo`, passend zum Ausgang.
- [ ] Beide Sprachen laut gelesen (`zeige`, `zeige … en`). Jede Figur ist ohne Namensschild zu erkennen.
- [ ] `t.every('<id>')` lief ohne `fail`, `__err` ist leer. Ging das nicht (kein Browser), steht es ausdrücklich im Bericht.
- [ ] Keine anderen Dateien geändert als die Akte und `packs/index.js`.

## 15. Den Wortschatz erweitern

Nur mit ausdrücklichem Auftrag, denn hier beginnt Spielcode. Alles liegt in `src/quests/packs/vocab.js`; `welt`, `pruefe` und die
Verwaltung kennen neue Einträge danach von allein.

| Neu | Eintrag | Danach |
|---|---|---|
| Platz in einem Gebiet | `AREAS.<gebiet>.spots.<name>`: `{ x, z }`, `{ zone }`, `{ mark }` (landmarks), `{ structure }` (Hallstein) oder `{ room }` (Dungeon) und `de` | `t.spots()` prüft, ob er existiert und begehbar ist |
| Gebiet | `AREAS.<id>` mit `name`, `open` (Quest, die es öffnet), `calm`, `levels`, `spots` | wie oben |
| Figur | `PERSONS`, Aussehen in `LOOKS`; sie muss in `src/data/text/dialogue.js` und `src/npcs` existieren | im Spiel ansehen |
| Gegenstand | Modell in `src/quests/sagas/scene.js` (Formen der Fundstücke), Name in `PROPS` | im Spiel ansehen |
| Tat | `DEEDS`: Ereignisname und `get(payload)` | `t.probe()` |
| Gesperrtes Wissen, verbotenes Wort | `KNOWLEDGE`, `FORBIDDEN` | `pruefe` |
| Abschnittsart | `KINDS` in `validate.js`, Szene in `packScene.js`, Ablauf in `packRunner.js`, Testschritt in `tools/quest_autoplay.js` | `t.probe()` um die Art ergänzen |
| Folge | `EFFECTS` in `validate.js`, Wirkung in `PackRunner._effect` | `t.probe()` |

Aufbau: `define.js` Format · `cond.js` Bedingungen · `engine.js` Ablauf als reine Funktionen · `compile.js` Vorgaben, Lohn, Übergabe an
Chronik und Katalog · `validate.js` Prüfung · `packRunner.js` Laufzeit (`G.packs`) · `packScene.js` Schauplätze · `index.js` erzeugt.
Der Stand einer Quest liegt in `character.quests[id]` (`at`, `flags`, `done`, `path`, `asked`, `ending`).

## 16. Erzählungen der Dörfer (prozedural)

Das zweite Questsystem erzeugt Aufträge der Provinzdörfer aus Vorlagen, jedes Mal mit anderen Orten, Leuten und einer anderen
Wahrheit. Beschreibung: [Weltkonzept, Abschnitt 6d](../WELTKONZEPT_ARDUN.md). Eine **Akte** nimmst du für eine bestimmte Geschichte mit
bestimmten Menschen, eine **Erzählung** für etwas, das in jedem Dorf passieren könnte.

Neue Vorlage, auch für Agenten machbar: in `src/quests/sagas/arcs/volk.js` (Menschen und Dörfer), `strom.js` (Knoten, Schleier, Orden,
Krone) oder `folge.js` (Fortsetzungen) ein Objekt `{ id, weight, build(S) }` schreiben und in `ARCS` in `generator.js` eintragen.

1. Zuerst die Wahrheit würfeln: `S.v('tiefe', 'orden', 'flucht')`. Spuren, Zeugen und Ausgang folgen daraus.
2. Orte und Leute über `S.place`, `S.figure`, `S.local`, `S.site`. Nie feste Dorfnamen. Grammatik über `m.er`, `m.ihn`, `${spot.am}`.
3. Abschnitte über `S.talk`, `S.search`, `S.fight`, `S.guard`, `S.escort`, `S.node`, `S.end`. Bedeutung wie in Abschnitt 8.
4. Jeder Satz mindestens zweimal verschieden (`S.v`), damit Wiederholungen nicht auffallen.
5. Prüfen: `node tools/check_sagas.mjs 10` muss mit „Keine Fehler.“ enden, `node tools/check_sagas.mjs show <id> <samen>` zum Lesen.

Diese Texte gibt es bisher nur auf Deutsch. Regeln aus den Abschnitten 3 bis 6 gelten auch hier.
