# Weltkonzept Ardun – die Azgaar-Karte als Oberwelt

Stand: 10.12.2026 · Grundlage: `src/data/world_manifest.json` (aus `downloads/assets/azgaars.map`),
`STORY_BIBEL_EMBERWILD.md`, `story/emberwild-grundlagen.md`.

Markierungen wie in der Story-Bibel: **[Vorschlag]** = zur Prüfung, **[Festlegung]** = entschieden.
❓ markiert Entscheidungen, die du treffen solltest.

---

## 1. Grundidee

**[Vorschlag]** Die Azgaar-Karte **ist Ardun**, die Oberwelt. Uldrun liegt *darunter* und erscheint nicht als
Fläche auf der Karte, sondern nur über **Abstiege** (alte Schächte, Stationen), die an festen Orten der Oberwelt liegen.

Die Karte hat 11 Reiche. Vier sind offen (Bria, Malsckenia, Swavia, Montria), sieben verhüllt. Das passt fast
wörtlich zur Geschichte:

- **Offene Reiche:** Dort halten die Siegel. Das Geflecht ist gedämpft, aber intakt; Straßen, Handel und Boten
  funktionieren. Hier lebt man, ohne vom Geflecht zu wissen.
- **Verhüllte Reiche:** Dort sind die Knoten beim Bruch **gebrochen**, nicht versiegelt. Über ihnen liegt der
  **Schleier**: dichter grauer Dunst aus toter Glut, in dem Wege verschwinden, Kompasse kreisen und Verwerfungen
  wandern. Seit 400 Jahren kommt niemand zuverlässig hindurch. Was dahinter liegt, kennt man nur aus Archiven.
- **Fortschritt:** Ein Reich entschleiert sich, wenn der Held mit Vaelith dessen Grenzknoten wieder zum Klingen bringt.
  Das ist exakt das, was er in Akt I schon dreimal getan hat, nur im Großen.

Der Portalname „The Fractured Veil“ und der Reise-Schleier der Weltkarte (`wm-travel-veil`) passen dazu bereits.

### Namen: neu für die offenen, alt für die verhüllten Reiche

**[Vorschlag]** Die Azgaar-Namen klingen fremd (Cersia, Okumira, Gimstia). Statt alles umzubenennen, nutzen wir das:

- Die **offenen Reiche** bekommen Namen im Ton von Hallstein, Wendelauen und Stillwasser.
- Die **verhüllten Reiche behalten ihre Azgaar-Namen** als **Namen aus der Zeit vor dem Bruch**, wie sie im
  versunkenen Archiv stehen. Niemand weiß, wie sie heute heißen oder ob es sie noch gibt.

Das beantwortet auch den offenen Punkt der Story-Bibel (Abschnitt 8): „welche Namen die Königreiche vor dem Bruch
trugen“.

---

## 2. Die vier offenen Reiche

Lage auf der Karte (1920 × 917): Bria im Nordwesten, Montria an der Westküste darunter, Malsckenia als großes
Mittelreich, Swavia im Norden der Mitte. Die verhüllten Reiche liegen im Osten und Süden.

| Azgaar | Vorschlag | Form | Größe | Charakter und Rolle |
|---|---|---|---|---|
| Bria (Grand Duchy) | **Herzogtum Brannmark** | Herzogtum | 9 Provinzen | Heimat. Wendelauen, Hallstein, der Ahnenhain. Ländlich, abgelegen, nah an den drei Strömen. Schauplatz von Akt I. |
| Malsckenia (Kingdom) | **Königreich Malsken** | Königreich | 34 Provinzen | Das große Mittelreich: Häfen, Märkte, Straßen, alte Haine. Die **Krone** sieht in klingenden Knoten Macht, Handel und Waffen. Politische Bühne von Akt II. |
| Swavia (Theocracy) | **Die Stillen Lande** | Ordensstaat | 33 Provinzen | Hoheitsgebiet des **Ordens der Stille**. Die erste Priorin Hesmet Stillwasser gründete ihn nach dem Bruch. Ordenshäuser, Siegelwachen, das Register. Verbündet seit dem Schwur, aber misstrauisch. |
| Montria (Diocese) | **Fürstbistum Mondrach** | Fürstbistum | 14 Provinzen | Gebirge, Frostgipfel, Bergwerke an der Westküste. Hier enden die Händlerwege aus Uldrun (Nebenquest „Händler aus der Tiefe“). Der **erste Abstieg** nach Uldrun. |

### Hauptstädte (Azgaar-Burgen, Vorschlag)

| Azgaar | Vorschlag | Rolle |
|---|---|---|
| Bulay (Bria, Startprovinz) | **Hallstein** | Wird zur Story-Stadt. Die Startprovinz heißt in der Karte künftig **Wendelauen**. |
| Steresch (Malsken, Hafen) | **Sternhafen** | Königssitz, Hafen, Markt. |
| Skipton (Stille Lande, Hafen) | **Hesmetsruh** | Mutterhaus des Ordens, das Große Register. |
| Rebrechy (Mondrach, Hafen) | **Erzhalden** | Bischofsstadt über den alten Schächten. |

❓ **Entscheidung:** Gefallen dir die Reichsnamen und Hauptstädte? Andere Namen nehme ich gern auf.
Die übrigen ~85 Provinzen und Orte der offenen Reiche würde ich nach denselben Wortbausteinen umbenennen
(siehe Abschnitt 6), nicht von Hand.

---

## 3. Die sieben verhüllten Reiche (Namen vor dem Bruch)

| Name (alt) | Lage | Größe | Was das Archiv weiß **[Vorschlag]** |
|---|---|---|---|
| **Okumira** | ganzer Süden | 83 Provinzen | Das Herz des alten Krieges. Hier lenkte Vaelith die Ströme um; hier barsten die meisten Knoten. Die **Bruchlande**. Endspiel. |
| **Cersia** | Osten | 53 Provinzen | Größtes Königreich vor dem Bruch, Verbündeter Uldruns. Seine Hauptstadt Vale hatte eine Station mitten im Palast. |
| **Gimstia** | Nordosten | 21 Provinzen | Hafenreich. Seine Flotte brachte Uldrun-Kristall über das Meer. |
| **Yeonewenia** | Nordosten, Küste | 10 Provinzen | Gelehrtenland. Viele Bücher im versunkenen Archiv stammen von dort. |
| **Kagaika** | Südosten | 24 Provinzen | Grenzmark gegen Uldruns Hauptstollen. |
| **Nanu**, **Totomi** | Südostküste | 7 und 6 Provinzen | Kleine Küstenstaaten. Nur in Liedern erhalten. |

Reihenfolge der Entschleierung **[Vorschlag]**: zuerst ein kleines Reich nahe der Mitte (Yeonewenia) als Probe, dann
Cersia und Gimstia, Okumira zuletzt.

---

## 4. Wie die Geschichte über die Karte läuft

### Akt I – Das Vermächtnis (umgesetzt)
Bleibt, wo er ist: **Wendelauen** in der Brannmark. Alle Gebiete (Hallstein, Wendelauen, Klangturm, Archiv,
Glutschächte, stille Station) gelten als Orte dieser einen Provinz.

### Akt II – Das gebrochene Geflecht **[Vorschlag, Grobriss]**
Erster Akt mit Reisen über die Weltkarte. Drei Stränge, die man in beliebiger Reihenfolge spielt, dann ein Finale:

1. **Die Siegelkarte (Stille Lande).** Prior Anselm geleitet den Helden nach Hesmetsruh. Im Großen Register liegt
   Hesmets Siegelkarte: alle Knoten Arduns, versiegelte wie gebrochene. **Spielmechanisch schaltet das die
   Knoten-Ebene der Weltkarte frei.** Nicht alle im Orden sind mit dem Schwur einverstanden.
2. **Die Krone (Malsken).** In Sternhafen hat man gehört, dass Knoten wieder klingen. Der König will sie für Handel und
   Verteidigung nutzen. Vaelith schweigt dazu, wie er geschworen hat. Der Held entscheidet, ob er der Krone hilft.
3. **Die Händlerspur (Mondrach).** Die Kristallfassungen für „U.“ führen nach Erzhalden. In den Bergwerken arbeitet man
   seit Generationen mit Leuten, die „von unten“ kommen, und spricht nicht darüber.
4. **Finale: Der erste Schleier.** Am Grenzknoten zum ersten verhüllten Reich (Yeonewenia) klingen alle drei Stränge
   zusammen. Der Schleier reißt auf. Gleichzeitig öffnet sich in Mondrach der Abstieg.

### Akt III – Die verborgene Welt
Durch den Abstieg in Erzhalden nach **Uldrun**. Die Suche nach Ulrek. (Wie in der Story-Bibel.)

### Danach
Jedes weitere verhüllte Reich ist ein eigenes Kapitel. Okumira, die Bruchlande, bleibt das Ziel am Ende.

---

## 5. Was jede Provinz trägt

Heute ist jede Provinz dieselbe Wildnis mit Heiligtum, Außenposten, Steinbruch, Kapelle und Gehöft. **[Vorschlag]**:

| Baustein | Heute | Künftig |
|---|---|---|
| Schrein | 12 Schreintypen aus ASHFALL („Schrein der Ersten Flamme“) | **Ein Knoten je Provinz**, versiegelt oder gebrochen. Ihn zum Klingen zu bringen ist der Fortschritt der Provinz und bringt den bisherigen Bonus. |
| Hauptort | nicht betretbar | **Ort aus dem Generator** (Außenposten, Dorf, Stadt) mit Bewohnern und Diensten. |
| Außenposten mit Kommandant | ja | bleibt, als Wache des jeweiligen Reiches (Ordenswache in den Stillen Landen, Bergmiliz in Mondrach). |
| Aufträge | säubern, bergen, Kopfgeld | dazu **Ortsaufträge**: ✅ umgesetzt als „Erzählungen“ (Abschnitt 6d). |
| Handgebaute Schauplätze | keine | Nur dort, wo die Hauptquest spielt (siehe unten). |

### Ortsgrößen aus Azgaar
Die Bevölkerungszahlen der Karte sind für ein Spiel zu groß (jede Burg hat 5.000–36.000). Wir nutzen sie nur
**relativ**: die größten Orte eines Reiches werden Städte, die mittleren Dörfer, die kleinen Weiler und Lager.

| Stufe | Anteil | Inhalt |
|---|---|---|
| Hauptstadt | 1 je Reich | Handgebaut, Story-Schauplatz. |
| Stadt | ~10 % | Mauer, Markt, Burg oder Ordenshaus, 4–6 Händler. |
| Dorf | ~50 % | Platz, Brunnen, 6–12 Häuser, Felder, Wirt, Älteste, 1–2 Händler. |
| Weiler / Lager | ~40 % | 2–4 Hütten, ein Dienst, oft ein Auftrag. |

### Handgebaute Schauplätze für Akt II **[Vorschlag]**
1. Hesmetsruh, Mutterhaus und Großes Register (Stille Lande)
2. Sternhafen, Königshof und Hafen (Malsken)
3. Erzhalden und der erste Schacht (Mondrach)
4. Der Grenzknoten am Schleier (Malsken, Ostgrenze)

Alles andere entsteht aus dem Generator.

---

## 6. Begriffe und Namen

### Biome (nur die Anzeigenamen ändern, die IDs bleiben)
**[Vorschlag]** Die Namen stammen noch aus ASHFALL. „Glut“ heißt in Emberwild etwas Bestimmtes (sichtbares Geflecht)
und sollte nicht jedes Biom färben.

| ID | Heute | Vorschlag |
|---|---|---|
| coastal_waters | Küstengewässer | Küstenland |
| scorched_wastes | Glut-Ödland | Dürrland |
| barren_crags | Karge Felsen | Felsland |
| grey_steppes | Graue Steppen | Steppe |
| grey_fields | Asche-Felder | Auen |
| ember_woods | Glut-Wälder | Glutwald *(bleibt: Wälder über starken Strömen)* |
| dark_forest | Dunkelwald | Dunkelwald |
| whispering_groves | Uralter Hain | Alter Hain |
| moss_fens | Moosmoore | Moorland |
| iron_taiga | Eisen-Taiga | Nadelwald |
| cinder_tundra | Asche-Tundra | Tundra |
| frost_peaks | Frostgipfel | Hochgebirge |
| blight_fen | Seuchenmoor | Welkmoor *(nach dem „Welken“ der Wendelauen)* |

Der Kartentitel „Aethelgard – Die Aschelande“ heißt jetzt **„Ardun“** (umgesetzt).

### Wortbausteine für erzeugte Ortsnamen
Damit 900 Orte nach Emberwild klingen, setzt der Generator Namen aus Bausteinen je Reich zusammen:

- **Brannmark:** -hain, -au, -stein, -wend, -feld · Wendel-, Hall-, Grau-, Linden-, Moor-
- **Malsken:** -hafen, -burg, -heim, -markt, -brück · Stern-, König-, Salz-, Weiß-, Hoch-
- **Stille Lande:** -ruh, -wacht, -stille, -kloster · Still-, Schweig-, Hesmet-, Grau-, Kerzen-
- **Mondrach:** -halden, -grub, -schacht, -fels, -kar · Erz-, Kupfer-, Frost-, Kristall-, Schwarz-

Die Zuordnung ist pro Ort fest (aus der Azgaar-ID gesetzt), also immer derselbe Name.

**Stand der Umsetzung (10.12.2026):** `tools/build_world_names.js` erzeugt aus diesen Bausteinen (je Reich auf
8 Endungen und 12–14 Anfänge erweitert, „König-“ als „Königs-“) die feste Tabelle `src/data/worldNamesTable.js`:
90 Provinzen, 86 Burgen. Heißt eine Provinz wie ihre Burg, bleibt das so. Schon vergebene Namen (Hallstein,
Hallgrub, Stillfurt, Wendelgrund …) werden nicht gezogen. `src/data/worldNames.js` legt Tabelle, Reichsnamen,
Hauptstädte, übersetzte Staats- und Provinzformen („Grafschaft Lindenau“, „Königreich Cersia“) und die
Biomnamen beim Laden über das Manifest; gespeicherte Provinzen (playerZone) bekommen die Namen beim Betreten.
Die verhüllten Reiche und ihre Orte behalten ihre Azgaar-Namen.

---

## 6a. Akt I über die ganze Provinz Wendelauen **[umgesetzt bis auf den Ahnenhain, 10.12.2026]**

Heute schickt die zweite Hälfte von Akt I den Spieler immer wieder an bekannte Orte: ins Archiv fünfmal (Kapitel
beneathChapel, whatSleeps, firstBuilders, firstWater, threeNodes), in Klangturm und Glutschächte je zweimal, in die
Wendelauen fast für jede Quest. Neu: Ab „Die ersten Erbauer“ führt jede Hauptquest an einen **neuen Ort** der Provinz.
Erneute Besuche bleiben nur, wo sie erzählerisch etwas bedeuten (die Station, die der Orden verstummen lässt).

| Kapitel | Heute | Künftig (neuer Ort) |
|---|---|---|
| Die ersten Erbauer | Erbauersteine im Archiv | **Steinbruch Hallgrub**: Bauhütte der Ersten, Werkzeichen aus Stein und Kristall |
| Wo sich die Ströme kreuzen | Peilsteine in den Wendelauen | Peilsteine in den Wendelauen, das Siegel im **Ahnenhain** (eigenes Gebiet statt Teil der Wendelauen) |
| Das erste Wasser | Quelle und Pult im Archiv | **Ulreks Klause am Wendelbach**: versteckte Werkstatt des Vaters |
| Drei Ströme, ein Klang | Knoten in Klangturm, Archiv, Schächten | Drei neue Knotenorte: **Das Welkmoor** (wo das Welken begann), **Die Rabenklamm**, **Die Hügelgräber** |
| Der im Kreuz der Ströme | Siegel in den Wendelauen | **Ahnenhain** |
| Die Hüter der Stille | Stillsteine um den Ahnenhain | **Ordenshaus Stillfurt**: Bridas Vorposten, wo die Stillsteine geladen werden |
| Die Station verstummt | stille Station | bleibt (bewusste Rückkehr) |
| Ein Schwur am Siegel | Siegel | **Ahnenhain** (bewusste Rückkehr zum Ort der Befreiung) |

Das sind **7 neue Orte**. Die Nebenquests, die heute alle in den Wendelauen spielen, verteilen sich mit darauf.

**Stand der Umsetzung:** Sechs Orte stehen (`src/data/sites.js`, `src/world/areas/site.js`, in `regions.js` als
Reiseziele): Hallgrub, Ulreks Klause, Welkmoor, Rabenklamm, Hügelgräber, Stillfurt. Umgezogen sind firstBuilders,
firstWater, threeNodes, die Stillsteine von orderOfSilence und Kaelens Register (Nebenquest kaelenRegister). Die
Quest-Ids der Ziele (nodeBell, nodeArchive, nodeShaft …) bleiben wegen gespeicherter Flags.

**Weltboss:** Der **Stromschlund** (Krater im Südosten, `src/world/areas/siteMaw.js`) ist der Kampfplatz von Ormrath
(`src/bosses/ormrath.js`). Er steht ab Heldenstufe 5 oder mit der Nebenquest stromfresser auf der Reisekarte.
**Zurückgestellt:** der Ahnenhain als eigenes Gebiet. Siegel, Peilsteine, Schwurstein und mehrere Story-Objekte
hängen an der Kreuzung in den Wendelauen (`at: { crossing }`); er bleibt vorerst dort.

**Wie man hinkommt:** Nicht jeder Ort bekommt einen Ausgang am Rand der Wendelauen. Stattdessen gibt es **Wegweiser**
(in Hallstein, in den Wendelauen und an jedem neuen Ort) mit einer **Reisekarte der Provinz**. Ein Ort erscheint dort,
sobald eine Quest ihn nennt oder man ihn betreten hat. Dieselbe Reisekarte wird später der Übergang zur Weltkarte.

**Bestehende Spielstände:** Abgeschlossene Quests bleiben abgeschlossen. Die neuen Orte sieht man in einem neuen
Durchgang, oder als Schauplätze der neuen Nebenquests.

**Bauweise:** Ein **Schauplatz-Baukasten** (ein Gebietstyp mit Vorlagen: Steinbruch, Moor, Klamm, Gräberfeld, Klause,
Kloster, Hain) statt sieben handgebauter Gebiete. Derselbe Baukasten trägt später die Orte anderer Provinzen.

## 6b. Questmarker über mehrere Orte

- **Heute:** Marker führen über Gebietsgrenzen und Ebenen hinweg (Eingang, Treppe), aber nur in einem fest
  eingetragenen Graphen der sieben Akt-I-Gebiete (`quests/markers.js`, `GRAPH`). Gerade mit den Notizen getestet.
- **Nicht vorhanden:** Ziele in einer anderen Provinz. Alle Provinzen teilen sich ein Gebiet (`province`), gereist wird
  über die Weltkarte statt über Eingänge, und Quests kennen kein „Provinz X“.
- **Nötig:**
  1. Graph aus den registrierten Gebieten erzeugen statt von Hand.
  2. Quest-Ziele dürfen eine Provinz (und einen Ort darin) nennen.
  3. Liegt das Ziel woanders, zeigt der Marker zum nächsten Wegweiser („Reise nach …“), und auf Reise- und Weltkarte
     ist das Ziel markiert.

**Stand 10.12.2026 (umgesetzt, Teil 1):** `src/data/regions.js` (Orte, Wege, Reisegraph), Wegweiser
(`worldsys/signposts.js`) in Hallstein und am Tor der Wendelauen, Reisekarte der Provinz (`ui/regionMap.js`, Panel
`regionMap`). Marker wählen zu Fuß oder „Reise nach …“ zum Wegweiser, je nachdem, was kürzer ist. Reisen nur zu
betretenen oder von einer Quest genannten Orten und nicht mit Feinden in der Nähe. Offen: Ziele in anderen Provinzen
(kommt mit der Weltkarte).

**Stand 11.12.2026 (umgesetzt, Teil 2):** Ziele der Erzählungen liegen in beliebigen Provinzen. Der Marker führt dann zum
Wegweiser oder zur Grenz-Station („Reise nach …“), die Weltkarte zeigt das Ziel mit Raute, Weg und Text, und die
Grenz-Station bietet die Ziele direkt an. Die Hauptquests von Akt II können denselben Weg nutzen.

**Uldrun-Karte aus Azgaar [Festlegung, 10.12.2026]:** Du erstellst in Azgaar eine vereinfachte Nachtkarte als
Hintergrund. Darauf zeichnet das Spiel den Netzplan der Stationen. Lieferung als `.map`-Export nach
`downloads/assets/uldrun.map` (siehe 6c).

## 6c. Die Karte von Uldrun **[Netzplan umgesetzt, 10.12.2026]**

Ja, Uldrun braucht eine eigene Karte, aber **keine zweite Azgaar-Karte**. Uldrun ist kein Kontinent, sondern ein
Hallen- und Stollensystem. Gereist wird dort über die **Stationen**, das alte Transportnetz (Story-Bibel, Abschnitt 2).
Deshalb ist die Karte von Uldrun ein **Netzplan**, kleiner und schematisch, wie ein Plan von Bahnlinien:

- **Knoten des Plans:** Stationen und große Hallen, etwa **15–20 Orte** zum Start.
- **Linien:** Stollen und Strömungsbahnen zwischen ihnen. Gebrochene Linien sind gestrichelt und erst nach einer
  Quest befahrbar.
- **Bezug zur Oberwelt:** Jede Station liegt unter einem Punkt in Ardun. Der Plan zeigt das als Hinweis
  („unter Erzhalden“), und auf der Ardun-Karte erscheinen geöffnete Stationen als kleine Kristallzeichen. So
  verbinden sich beide Karten, ohne dass Uldrun eine Geländekarte braucht.
- **Freischalten:** Eine Station ist erreichbar, sobald die Signatur des Helden dort registriert ist. Das ist
  dieselbe Mechanik wie Wiederkehr und Schnellreise heute.
- **Darstellung:** Dieselbe Weltkarten-Oberfläche mit einem Umschalter **Ardun / Uldrun**. Der Plan ist Handarbeit
  in einer Datendatei (`src/data/uldrunNetwork.js`), kein Generator.

Bezirke für den Start **[Vorschlag]**:

| Bezirk | Lage unter Ardun | Inhalt |
|---|---|---|
| **Erzhalden-Schacht** | unter Mondrach | Der erste Abstieg, Grenzstation, Händler und Zöllner. Einstieg in Akt III. |
| **Die Tiefenwerke** | unter Malsken | Energieanlagen, Maschinenhallen, die Leitungen, deren Ende man in den Glutschächten sah. |
| **Die Kristallschmieden** | unter den Stillen Landen | Wo Uldruns Siegelkristalle entstanden. Gegenstück zum Orden der Stille. |
| **Die Königshallen** | unter der Brannmark | Hauptstadt Uldruns, Sitz Ulreks. Liegt bewusst unter der Heimat des Helden. |
| **Die stillen Linien** | unter Okumira | Gebrochene Strecken unter den Bruchlanden. Gesperrt bis zum Endspiel. |

Dass die Königshallen unter der Brannmark liegen, erklärt, warum Ulrek Aleit in Wendelhain fand und warum die
stille Station so nah an Hallstein liegt.

**Stand der Umsetzung:** Grundlage ist die Azgaar-Nachtkarte `downloads/assets/uldrun.map` (5 Reiche = Bezirke,
27 Burgen = Stationen, Wege = Linien). `tools/compile_uldrun.js` rendert daraus den Hintergrund
`assets/maps/uldrun_night.jpg` ohne Azgaar-Namen und listet die Burgen als Vorlage. Stationen, Bezirke und 37 Linien
stehen von Hand in `src/data/uldrunNetwork.js`, die Namen in den Locales (`uldrun.*`). Zuordnung der Reiche:
Korakia → Erzhalden-Schacht, Romanica → Königshallen, Terra Seneca → Kristallschmieden, Terra Pargei → Tiefenwerke,
Terra Horatii → stille Linien (alle Linien dorthin gebrochen). Linienarten: Hauptlinie (Azgaar-Straße), Stollen
(Pfad), Strömungsbahn (Seeweg).
Das Panel `uldrunMap` (`src/ui/uldrunMap.js`) zeigt den Plan, der Umschalter **Ardun / Uldrun** steht in beiden
Karten. Registriert ist bisher nur **Wendelgrund**, die Station unter den Wendelauen, sobald der Held die stille
Station betreten hat; weitere kommen über `character.uldrunStations`. Reisen im Netz folgt mit Akt III.

## 6d. Erzählungen: prozedurale Ortsaufträge **[umgesetzt, 11.12.2026]**

Jedes Dorf hat 2–3 Anliegen von verschiedenen Leuten. Daraus werden mehrteilige Erzählungen über mehrere Provinzen
(A → B → C → B → A und ähnlich), mit Spuren, Begegnungen unterwegs, einer Wahrheit, die je Durchgang eine andere ist, und
einer Entscheidung am Ende.

- **11 Grundformen, je 2–4 Wahrheiten:** Verschollen, Fehde, Der letzte Posten, Einer zu viel (ab der stillen Station), Das
  Register, Der Steinmetz, Das Dorf ohne Schlaf, Die Karawane, Das Lied, Der Reiter vom Schleier, Die Runde.
- **2 Fortsetzungen:** Wiedersehen und Schuld. Wer eine Erzählung überlebt oder belogen wurde, meldet sich in einem späteren
  Dorf wieder, mit Namen, Aussehen und Ausgang von damals.
- **Weltbezug:** Reich, Biom, Knotenzustand, Nähe zum Schleier und Fortschritt der Hauptgeschichte bestimmen, was passiert.
- **Folgen:** Ansehen (Dörfer, Orden, Krone, Uldrun), Nachhall in den Zeilen der Bewohner, Bruchstücke für fünf große
  Fäden. Ein vollständiger Faden bringt einen legendären Gegenstand.
- **Regeln:** ab Aleits Splitter, höchstens drei zugleich, Zehrgeld für den Weg bei der Annahme, jede darf aufgegeben werden.

**Technik:** `src/quests/sagas/`: `generator.js` (Planer, ohne Spielzustand), `stage.js` (Besetzung, Orte, Grammatik), `arcs/`
(Vorlagen), `encounters.js`, `threads.js`, `runtime.js` (`G.sagas`, Stand in `character.sagas`), `scene.js` (Schauplätze).
Prüfen: `node tools/check_sagas.mjs` läuft alle Zweige in allen Provinzen ab, `node tools/check_sagas.mjs show <form>` gibt eine zum
Lesen aus, `tools/saga_autoplay.js` spielt sie im laufenden Spiel durch. **Neue Form:** Vorlage in `arcs/` schreiben, in
`ARCS` eintragen, Prüfung laufen lassen.

**Offen:** Die Texte der Erzählungen gibt es nur auf Deutsch (Bedienung auch auf Englisch).

---

## 7. Technische Umsetzung (Reihenfolge)

0. **Wegweiser, Reisekarte, Marker über Orte und Provinzen** (6b) und **Schauplatz-Baukasten** (6a), dann Akt I
   umverteilen. Danach:
1. ✅ **Namensschicht** `src/data/worldNames.js`: Reiche, Hauptstädte, Biome, Bausteine. Wird beim Laden über das
   Manifest gelegt; `world_manifest.json` und `tools/compile_worldmap.js` bleiben unverändert, damit ein neuer
   Azgaar-Export nichts überschreibt. Startprovinz heißt Wendelauen, ihre Burg Hallstein.
2. ✅ **Knoten statt Schreine** in Manifest-Schicht und Provinz-Zone. `src/data/provinceNodes.js` legt `p.node` über das
   Schreinfeld des Manifests (Art, Name, Segen als Werte). Zustand je Provinz in `character.nodes`: versiegelt, gebrochen
   (etwa jeder dritte) oder klingend. Mit Aleits Splitter angeschlagen, bricht eine Welle Verwerfungen aus; gebrochene
   Knoten schicken dazu einen Knotenwächter. Danach klingt der Knoten, sein Segen gilt, solange der Held in der Provinz
   ist, und die Knoten-Resonanz der Reisekarte springt zu ihm. Der Knoten der Wendelauen klingt mit Abschluss von
   „Drei Ströme, ein Klang“.
3. ✅ **Dorf-Generator** auf Basis der Hallstein-Bauteile; zuerst nur die Stufe Dorf. `src/world/village.js` baut
   den Hauptort jeder Provinz: Platz mit Brunnen und Marktstand, Hauptstraße mit Einfahrt zum Heiligtum, Seitengasse,
   6–12 Häuser (Anzahl nach der Einwohnerzahl der Burg) mit Höfen, Gasthaus, Haus der Ältesten, ab neun Häusern eine
   Schmiede, eingezäunte Felder mit Tor. `src/world/villageFolk.js` stellt Wirt (Rasten), Älteste, Krämerin (Handel),
   Schmied und zwei Leute auf der Straße auf; ihre Zeilen kennen den Zustand des Provinz-Knotens.
   **Regel: Wege bleiben frei.** Jede Straße ist ein Korridor, kein Stück darf ihn berühren; die Provinz-Zone prüft
   nach dem Bau jeden Weg im Navigationsgitter (`built.roadCheck`). Dafür wurde auch die Provinz-Zone umgebaut: sie ist
   größer (Radius 88 m), jeder Ort dreht seine Vorderseite zum Heiligtum, Wege enden vor den Orten, Bäume und Fackeln
   halten Abstand zu den Wegen.
4. ✅ **Ortsaufträge** als prozedurale Erzählungen mit Fortsetzungen (Abschnitt 6d).
5. **Akt II** mit den vier handgebauten Schauplätzen.

---

## 8. Offene Entscheidungen

**[Festlegung, 10.12.2026]** Reichsnamen, Hauptstädte, alte Namen der verhüllten Reiche und Grobriss Akt II wie
vorgeschlagen. Die Oberwelt heißt **Ardun** statt Aethelgard (umgesetzt in Code, Texten und Story-Bibel).
Ardun klingt bewusst verwandt mit Uldrun: Vor dem Bruch waren beide eine Welt.

- ❓ Reichsnamen und Hauptstädte (Abschnitt 2).
- ❓ Verhüllte Reiche behalten ihre Azgaar-Namen als alte Namen: ja oder nein?
- ❓ Grobriss Akt II: drei Stränge frei wählbar, oder fest nacheinander?
- ❓ Darf der Held der Krone von Malsken helfen (Entscheidung mit Folgen), oder bleibt Akt II linear?
