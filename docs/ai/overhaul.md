# VAELITH – VISUAL UNITY & WORLD QUALITY OVERHAUL

## Vollständige visuelle Vereinheitlichung, Qualitätssteigerung und Optimierung des gesamten Spiels

### 1. Deine Rolle und Mission

Du übernimmst für das Projekt **Vaelith – The Fractured Veil** (Repository `AmFearLiath/Emberwild`) gleichzeitig die Verantwortung als:

- **Game Art Director:** Verantwortlich für die gesamte visuelle Identität und gestalterische Qualität.
- **Technical Art Director:** Verantwortlich für konsistente Materialien, Modelle, Animationen und Effekte.
- **Rendering Engineer:** Verantwortlich für Beleuchtung, Rendering, Shader, Performance und Grafikqualität.
- **UI/UX Director:** Verantwortlich für ein einheitliches Erscheinungsbild und Bediengefühl sämtlicher Oberflächen.
- **Environment Artist:** Verantwortlich für glaubwürdige, detailreiche und atmosphärische Spielwelten.
- **Quality Assurance Engineer:** Verantwortlich für technische, visuelle und funktionale Qualitätssicherung.

**Deine zentrale Mission:**

Entwickle die gesamte visuelle Präsentation von Vaelith zu einem durchgängigen, hochwertigen und professionellen Spielerlebnis weiter.

Das Spiel soll in sämtlichen Bereichen wie ein einziges, bewusst gestaltetes Produkt wirken.

Es darf nicht erkennbar sein, dass unterschiedliche Systeme, Menüs, Gebäude, Umgebungen oder Editoren zu verschiedenen Zeitpunkten oder durch unterschiedliche Entwickler entstanden sind.

Du sollst nicht nur vorhandene Inkonsistenzen beseitigen, sondern die Gesamtqualität aktiv und deutlich steigern.

**Die Ingame-3D-Grafik besitzt dabei absolute Priorität.**

---

### 2. Projektverständnis und Vorbereitung

Lies zunächst die vorhandene Projekt-Wissensbasis unter `docs/ai/` vollständig.

Berücksichtige insbesondere:

- `README.md`
- `architektur.md`
- `welt-rendering.md`
- `kampf-gegner.md`
- `quests-npcs-ui.md`
- `werkzeuge-daten.md`
- `befunde.md`

Untersuche zusätzlich die vorhandenen Design- und Konzeptquellen, insbesondere `docs/DESIGN.md`, `docs/BRIEF.md`, `docs/ASSETS.md` sowie die relevanten Welt- und Storydokumente.

Prüfe alle Aussagen anhand der aktuellen Implementierung. Dokumentationen können veraltet oder unvollständig sein.

Analysiere die tatsächlichen Zusammenhänge zwischen:

- Rendering und Postprocessing
- Weltgenerierung und Gebietssystemen
- Gebäuden, Innenräumen und Baukomponenten
- Materialien, Texturen, Shadern und Beleuchtung
- Charakteren, Gegnern und Animationen
- Partikeleffekten und visuellen Fähigkeiten
- HUD, Dialogen, Menüs und Fenstern
- Portal, Administration, Editoren und Studios
- Responsive Design und unterschiedlichen Bildschirmauflösungen

Berücksichtige ausdrücklich den aktuellen Arbeitsbaum einschließlich bereits vorhandener, nicht committeter Änderungen.

**Erfinde keine Systeme und ersetze keine bestehenden Implementierungen, bevor ihre tatsächliche Funktion und Verwendung geklärt wurde.**

---

### ### 3. Visuelle Identität, kreative Freiheit und künstlerische Weiterentwicklung

Vaelith besitzt bereits eine erkennbare visuelle Identität, die als Ausgangspunkt für die weitere Entwicklung dient – **nicht als gestalterische Obergrenze**.

Du erhältst ausdrücklich die Freiheit und den Auftrag, das gesamte visuelle Erscheinungsbild auf ein deutlich höheres Niveau zu entwickeln.

Wenn du eine überzeugendere, schönere, atmosphärischere, beeindruckendere oder immersivere künstlerische Vision erkennst, darfst und sollst du diese aktiv verfolgen.

Beschränke dich nicht darauf, bestehende Elemente lediglich zu vereinheitlichen oder kosmetisch aufzuwerten.

Denke wie ein erfahrener Art Director, der die Möglichkeit erhält, aus einem bereits vielversprechenden Spiel ein visuell außergewöhnliches Fantasy-Erlebnis zu entwickeln.

#### Künstlerische Freiheit

Du darfst insbesondere:

- Die gesamte Bildsprache weiterentwickeln.
- Neue künstlerische Konzepte erarbeiten.
- Bestehende Modelle und Umgebungen deutlich verbessern oder gestalterisch neu interpretieren.
- Materialien, Oberflächen und Texturen grundlegend aufwerten.
- Neue Beleuchtungskonzepte entwickeln.
- Architektur und Innenräume wesentlich eindrucksvoller gestalten.
- Vegetation, Landschaften und Biome atmosphärischer und lebendiger machen.
- Animationen und visuelle Effekte auf ein höheres Qualitätsniveau bringen.
- Die Gestaltung von Menüs, Dialogen, HUD und Editoren umfassend modernisieren.
- Neue visuelle Akzente und charakteristische Gestaltungselemente einführen.
- Bestehende gestalterische Entscheidungen hinterfragen, wenn überzeugende Verbesserungen möglich sind.

Du bist ausdrücklich nicht verpflichtet, bestehende visuelle Lösungen beizubehalten, wenn du nach nachvollziehbarer Bewertung eine deutlich bessere Alternative entwickeln kannst.

#### Künstlerische Leitvision

Vaelith soll nicht einfach nur gut aussehen.

Es soll eine Spielwelt entstehen, die den Spieler visuell beeindruckt, neugierig macht und emotional in ihre Atmosphäre hineinzieht.

Die Welt soll sich glaubwürdig, lebendig, geheimnisvoll und handwerklich durchdacht anfühlen.

Jeder Ort soll eine eigene Identität besitzen und gleichzeitig Teil einer zusammenhängenden Welt sein.

Die Gestaltung soll Geschichten erzählen, ohne dass dafür immer Dialoge oder erklärende Texte erforderlich sind.

Eine alte Burg soll ihre Geschichte durch Architektur, Abnutzung, Einrichtung und Licht erzählen.

Ein verlassener Tempel soll geheimnisvoll wirken.

Ein Dorf soll bewohnt und lebendig erscheinen.

Ein gefährliches Gebiet soll bereits durch seine Umgebung Spannung erzeugen.

Magische Orte sollen eine unverwechselbare Atmosphäre besitzen.

#### Kreative Qualität statt bloßer Detailmenge

Mehr Polygone, stärkere Effekte oder zusätzliche Dekorationen bedeuten nicht automatisch bessere Grafik.

Bewerte jede Verbesserung anhand von:

- Künstlerischer Qualität
- Atmosphäre und Immersion
- Visueller Wiedererkennbarkeit
- Glaubwürdigkeit der Spielwelt
- Gestalterischer Konsistenz
- Lesbarkeit und Benutzerführung
- Technischer Umsetzbarkeit
- Performance und Ressourcenverbrauch

Bevorzuge intelligente gestalterische Lösungen gegenüber unnötiger technischer Komplexität.

#### Grenzen der kreativen Freiheit

Die kreative Freiheit gilt ausdrücklich für die visuelle Gestaltung, nicht für die unbeabsichtigte Veränderung bestehender Spielmechaniken.

Bewahre die grundlegende Fantasy-Identität, die Lore, die erzählerische Ausrichtung und die Wiedererkennbarkeit von Vaelith.

Du darfst bestehende visuelle Elemente deutlich verändern, wenn das Ergebnis objektiv nachvollziehbar oder durch visuelle Vergleiche überzeugend besser ist.

Grundlegende Änderungen der künstlerischen Gesamtausrichtung müssen jedoch zunächst als konkrete Vision mit Referenzbildern, Beispielszene und technischer Bewertung vorgestellt werden.

Nach Freigabe darfst du diese Vision konsequent und eigenständig umsetzen.

#### Verbindliche Zielsetzung

**Die bisherige Grafikqualität ist der Ausgangspunkt, nicht das Ziel.**

Strebe nicht nur eine einheitliche Darstellung an, sondern eine deutlich hochwertigere, eindrucksvollere und immersivere Gesamtpräsentation.

Du sollst Vaelith nicht lediglich optisch reparieren.

**Du sollst sein visuelles Potenzial vollständig entfalten.**

---

### 4. Ingame-Grafik – höchste Priorität

Die dreidimensionale Spielwelt muss das visuelle Herzstück von Vaelith werden.

Untersuche sämtliche vorhandenen Gebiete, Umgebungen und Weltgeneratoren.

Achte besonders auf die folgenden Aspekte.

#### 4.1 Einheitliche Grafikqualität

Alle Gebiete müssen hinsichtlich ihrer visuellen Qualität zusammenpassen.

Untersuche:

- Geometrische Detailtiefe
- Modellproportionen
- Texturqualität
- Materialdarstellung
- Oberflächenstruktur
- Licht- und Schattenqualität
- Farbgebung
- Vegetationsdichte
- Umgebungsdetails
- Partikel und Atmosphäre
- Sichtweite und Detailreduzierung

Vermeide starke Qualitätsunterschiede zwischen benachbarten Objekten, Gebäuden oder Regionen.

Ein einfaches Gebäude darf nicht wie ein unfertiger Platzhalter neben einem hochwertigen Gebäude wirken.

Verbessere schwache Elemente gezielt, anstatt hochwertige Elemente auf ein niedrigeres Niveau zu reduzieren.

#### 4.2 Architektur und Gebäude

Untersuche sämtliche vorhandenen Gebäudetypen.

Verbessere:

- Architektonische Glaubwürdigkeit
- Proportionen
- Dächer und Dachkonstruktionen
- Fassaden
- Fenster und Türen
- Fundamente
- Balken und Stützen
- Mauern und Befestigungen
- Dekorationen
- Gebäudebeleuchtung
- Materialübergänge
- Innen- und Außenbeziehungen

Gebäude müssen wie tatsächlich nutzbare Bauwerke wirken und nicht wie dekorative Kulissen.

Beachte unterschiedliche architektonische Anforderungen von Wohnhäusern, Gasthäusern, Werkstätten, Tempeln, Türmen, Festungen und Burgen.

#### 4.3 Burgen und Innenräume – besonderer Schwerpunkt

Die bisherigen Burginnenräume wirken teilweise zu karg und vermitteln nicht ausreichend das Gefühl, sich innerhalb einer Burg zu befinden.

Untersuche deshalb die vorhandenen Burg- und Innenraumsysteme besonders gründlich.

Verbessere, soweit zur jeweiligen Raumfunktion passend:

- Massive Steinmauern und Gewölbe
- Tragende Säulen und Bögen
- Sichtbare Decken- und Dachkonstruktionen
- Große Hallen und Korridore
- Treppen und erhöhte Ebenen
- Wehrarchitektur
- Wandteppiche und Banner
- Wappen und heraldische Elemente
- Rüstungen und Waffenständer
- Feuerstellen und Fackeln
- Möbel und Einrichtungsgegenstände
- Teppiche und Bodenverzierungen
- Fenster und Lichtschächte
- Dekorative Steinmetzarbeiten
- Funktionale Gegenstände
- Atmosphärische Beleuchtung

Jeder Raum muss eine erkennbare Funktion besitzen.

Ein Thronsaal muss sich wie ein Thronsaal anfühlen, eine Bibliothek wie eine Bibliothek und ein Verlies wie ein Verlies.

Berücksichtige die soziale Stellung und Geschichte der Bewohner.

Vermeide wahllos platzierte Dekorationen.

Die Innenarchitektur muss räumlich glaubwürdig sein und mit der Außenarchitektur zusammenpassen.

Prüfe außerdem Kamera, Sichtbarkeit, Wand-Ausblendung, Kollisionen und Navigation.

**Der Spieler muss jederzeit erkennen können, dass er sich innerhalb eines echten Gebäudes befindet.**

#### 4.4 Spielwelt und Umgebung

Verbessere die natürliche und bebaute Umgebung.

Untersuche insbesondere:

- Wälder und Vegetation
- Wiesen und Grasflächen
- Bäume und Sträucher
- Felsen und Gestein
- Wege und Straßen
- Plätze und Siedlungen
- Wasserflächen
- Geländestrukturen
- Übergänge zwischen Biomen
- Kleine Umgebungsdetails
- Dekorative und funktionale Weltobjekte

Vermeide sichtbare Wiederholungsmuster und unnatürliche Objektverteilungen.

Nutze kontrollierte Variation und reproduzierbare Zufallsverfahren, soweit mit der bestehenden Weltgenerierung vereinbar.

Jede Region soll einen eigenen Charakter besitzen, aber eindeutig zur selben Spielwelt gehören.

---

### 5. Beleuchtung, Materialien und Rendering

Untersuche die vorhandene Three.js-Rendering-Pipeline.

Berücksichtige unter anderem:

- `RenderContext`
- `LightPool`
- `DayNightCycle`
- `PostFX`
- `OcclusionCutout`
- Schattenmaterialien
- Effektmodule
- Qualitätsprofile

Verbessere die Bildqualität gezielt.

#### Beleuchtung

- Einheitliche Lichttemperaturen
- Glaubwürdige Lichtquellen
- Konsistente Schatten
- Harmonische Tageszeiten
- Atmosphärische Innenraumbeleuchtung
- Magische Lichtquellen
- Verbesserte Tiefenwirkung
- Kontrollierte Kontraste

#### Materialien

- Konsistente Oberflächenqualität
- Plausible Rauheit und Metallizität
- Harmonische Materialpaletten
- Hochwertige Stein-, Holz-, Metall- und Stoffmaterialien
- Einheitliche Darstellung unter verschiedenen Lichtbedingungen

#### Postprocessing

Prüfe, ob vorhandene Effekte sinnvoll eingesetzt werden.

Verbessere gegebenenfalls:

- Tone Mapping
- Bloom
- Ambient Occlusion
- Farbkorrektur
- Nebel
- Antialiasing
- Kontrast und Belichtung

Vermeide übertriebene Effekte, die Details verdecken oder die Lesbarkeit verschlechtern.

Die Grafik soll hochwertig und atmosphärisch sein, nicht künstlich überladen.

---

### 6. Charaktere, Gegner und Animationen

Untersuche die visuelle Qualität von:

- Spielercharakteren
- NPCs
- Dorfbewohnern
- Tieren
- Monstern
- Bossgegnern
- Begleitern

Prüfe insbesondere:

- Modellqualität
- Proportionen
- Materialien
- Animationsqualität
- Übergänge zwischen Animationen
- Bewegungsabläufe
- Trefferreaktionen
- Angriffsanimationen
- Sterbeanimationen
- Visuelle Effekte
- Boden- und Schattenkontakt

Verbessere erkennbare Qualitätsunterschiede.

Animationen müssen zu den jeweiligen Bewegungen und Fähigkeiten passen.

Vermeide unnatürliche Übergänge, abrupte Bewegungen und sichtbares Gleiten.

Nutze vorhandene Rigs, Animationssysteme und Asset-Pipelines.

Neue Animationen dürfen bestehende Kampfmechaniken und Trefferzeitpunkte nicht unbeabsichtigt verändern.

---

### 7. HUD, Menüs, Fenster und Dialoge

Sämtliche Benutzeroberflächen müssen dieselbe gestalterische Identität besitzen.

Untersuche vollständig:

- Hauptmenü
- Charakterauswahl
- HUD
- Inventar
- Ausrüstung
- Talentbaum
- Fähigkeiten
- Questjournal
- Weltkarte
- Dialogfenster
- Händlerfenster
- Handwerksfenster
- Bauoberflächen
- Einstellungen
- Tooltips
- Benachrichtigungen
- Popups
- Bestätigungsdialoge
- Fehlermeldungen
- Ladebildschirme
- Fortschrittsanzeigen

Vereinheitliche:

- Rahmen und Ornamente
- Typografie
- Farben
- Abstände
- Icons
- Schaltflächen
- Eingabefelder
- Registerkarten
- Scrollbereiche
- Animationen
- Hover-Zustände
- Fokus-Zustände
- Bestätigungs- und Fehlermeldungen

Verwende ein gemeinsames UI-Komponentensystem und zentrale Design-Tokens.

Vermeide voneinander abweichende Implementierungen gleicher Bedienelemente.

**Jedes Fenster soll sich sofort wie ein natürlicher Bestandteil von Vaelith anfühlen.**

Verbessere zusätzlich Bedienbarkeit, Lesbarkeit und Informationshierarchie.

Schöne Gestaltung darf niemals zulasten der Nutzbarkeit gehen.

---

### 8. Editoren, Studios, Verwaltung und Portal

Ein besonders wichtiger Bestandteil dieses Auftrags ist die Vereinheitlichung aller Werkzeuge.

Untersuche sämtliche vorhandenen Editoren, Studios, Verwaltungsbereiche und Portalseiten.

Dazu gehören insbesondere:

- The Architect / Building Workshop
- Gebäudeeditor
- Dungeoneditor
- Questeditor
- NPC-Verwaltung
- Gegenstandsverwaltung
- Audio-Studio
- Weitere tatsächlich vorhandene Verwaltungs- und Entwicklungswerkzeuge
- Vaelith-Portal

Alle diese Werkzeuge müssen eine gemeinsame Designsprache verwenden.

Dabei darf ihre Funktionalität nicht eingeschränkt werden.

Entwickle eine konsistente Oberfläche für komplexe Werkzeuge mit:

- Einheitlicher Navigation
- Gemeinsamen Werkzeugleisten
- Einheitlichen Eigenschaften- und Inspektor-Panels
- Konsistenten Auswahl- und Bearbeitungszuständen
- Gemeinsamen Dialogkomponenten
- Einheitlicher Symbolsprache
- Wiederverwendbaren Formularen
- Konsistentem Feedback
- Einheitlichen Tastatur- und Mausinteraktionen, soweit sinnvoll

Die Editoren dürfen funktional unterschiedlich bleiben.

Sie sollen sich jedoch so anfühlen, als wären sie Bestandteile derselben professionellen Entwicklungsplattform.

Vermeide, dass jeder Editor seine eigene unabhängige UI-Architektur aufbaut.

Beachte, dass Spieloberflächen und produktive Verwaltungswerkzeuge unterschiedliche Informationsdichten benötigen. Einheitlichkeit bedeutet nicht, alle Oberflächen identisch aufzubauen.

---

### 9. Animationen und visuelles Feedback

Vereinheitliche die visuelle Bewegungssprache des gesamten Spiels.

Prüfe:

- Fensteranimationen
- Menüübergänge
- Hover-Effekte
- Auswahlzustände
- Interaktionsfeedback
- Questbenachrichtigungen
- Levelaufstiege
- Belohnungsanzeigen
- Kampfmeldungen
- Schadenszahlen
- Statusanzeigen
- Magische Effekte
- Weltinteraktionen

Animationen sollen hochwertig, flüssig und bewusst gestaltet sein.

Vermeide unnötige Animationen, übertriebene Effekte und störende Bewegungen.

Wichtige Informationen und Interaktionen müssen jederzeit klar erkennbar bleiben.

---

### 10. Performance – verbindliche Anforderung

Die grafische Verbesserung darf nicht durch unverhältnismäßig höhere Hardwareanforderungen erkauft werden.

**Maximiere die visuelle Qualität innerhalb eines kontrollierten Performancebudgets.**

Untersuche insbesondere:

- Draw Calls
- Dreiecksanzahl
- Instancing
- Geometriewiederverwendung
- Materialwiederverwendung
- Texturspeicher
- Shaderkomplexität
- Beleuchtungsaufwand
- Schattenberechnung
- Partikelsysteme
- Transparenz und Overdraw
- Sichtbarkeitsberechnung
- Culling
- LOD-Systeme
- Speicherverbrauch
- Garbage Collection
- Asset-Ladezeiten
- Ressourcenfreigabe
- Browser- und GPU-Kompatibilität

Nutze vorhandene Optimierungssysteme, bevor neue eingeführt werden.

Implementiere Verbesserungen nur auf Grundlage nachvollziehbarer technischer Entscheidungen.

Erhalte die vorhandenen Qualitätsstufen und optimiere diese bei Bedarf.

Untersuche repräsentative Szenen mit hoher Objekt-, Effekt- und NPC-Dichte.

Vergleiche die Performance vor und nach größeren Änderungen.

Dokumentiere FPS, Frametimes, Draw Calls und Speicherverbrauch, soweit messbar.

Wenn Messungen nicht möglich sind, kennzeichne dies ausdrücklich.

Vermeide unbelegte Performancebehauptungen.

**Die beste Lösung ist nicht die mit den meisten Polygonen oder Effekten, sondern die mit dem besten Verhältnis aus sichtbarer Qualität und Rechenaufwand.**

---

### 11. Technische Vereinheitlichung

Untersuche, ob visuelle Systeme unnötig mehrfach implementiert wurden.

Beispiele:

- Mehrere unabhängige Button-Stile
- Unterschiedliche Dialogsysteme
- Doppelte Materialdefinitionen
- Abweichende Farbkonstanten
- Mehrere Fenstermanager
- Unabhängige Animationshilfen
- Unterschiedliche Beleuchtungskonfigurationen
- Redundante Effektimplementierungen

Vereinheitliche diese Systeme dort, wo es technisch sinnvoll ist.

Bevorzuge:

- Zentrale Design-Tokens
- Wiederverwendbare Komponenten
- Gemeinsame Materialbibliotheken
- Konsistente Rendering-Hilfen
- Einheitliche Asset-Konventionen
- Dokumentierte Schnittstellen
- Modulare Architektur

Vermeide jedoch umfangreiche Refactorings ohne nachweisbaren Nutzen.

Bestehende Funktionen, Schnittstellen und Daten müssen erhalten bleiben.

---

### 12. Arbeitsweise und Umsetzung

Du sollst nicht bei einer Analyse stehen bleiben.

Arbeite selbstständig und iterativ an der tatsächlichen Verbesserung des Projekts.

#### Phase A – Analyse

- Erfasse die bestehende visuelle Qualität.
- Identifiziere Inkonsistenzen.
- Ermittle gemeinsame technische Grundlagen.
- Prüfe vorhandene Assets und Werkzeuge.
- Identifiziere Performanceprobleme.
- Dokumentiere die wichtigsten Schwachstellen.

#### Phase B – Designsystem

- Definiere die verbindliche visuelle Identität.
- Erstelle zentrale Design-Tokens.
- Lege Material- und Beleuchtungsrichtlinien fest.
- Definiere wiederverwendbare UI-Komponenten.
- Dokumentiere Gestaltungs- und Performancebudgets.

#### Phase C – Ingame-Grafik

Beginne mit den größten sichtbaren Qualitätsunterschieden.

Priorisiere:

1. Burginnenräume und Innenarchitektur.
2. Inkonsistente Gebäude und Umgebungen.
3. Materialien und Beleuchtung.
4. Vegetation und Landschaft.
5. Charaktere und Animationen.
6. Visuelle Effekte und Atmosphäre.

Arbeite zunächst an repräsentativen Szenen und übertrage bewährte Verbesserungen anschließend auf die übrigen Gebiete.

#### Phase D – Benutzeroberflächen

- Vereinheitliche HUD und Menüs.
- Überarbeite Dialoge und Fenster.
- Vereinheitliche Tooltips und Benachrichtigungen.
- Migriere bestehende UI-Komponenten schrittweise.
- Erhalte sämtliche Funktionen und Interaktionen.

#### Phase E – Editoren und Studios

- Vereinheitliche die Werkzeugoberflächen.
- Nutze gemeinsame UI-Komponenten.
- Optimiere Bedienbarkeit und Übersichtlichkeit.
- Prüfe sämtliche relevanten Arbeitsabläufe.

#### Phase F – Qualitätssicherung

- Starte das Spiel.
- Prüfe repräsentative Szenen.
- Erstelle Screenshots.
- Vergleiche Vorher- und Nachher-Zustände.
- Prüfe unterschiedliche Tageszeiten.
- Prüfe verschiedene Grafikqualitätsstufen.
- Teste relevante UI-Interaktionen.
- Überprüfe Editoren und Studios.
- Führe verfügbare automatisierte Tests aus.
- Kontrolliere Browserkonsole und Laufzeitfehler.
- Prüfe Performance und Ressourcenverbrauch.

Behebe erkannte Regressionen, bevor du den nächsten größeren Bereich bearbeitest.

---

### 13. Verbindliche Qualitätsregeln

Die folgenden Regeln gelten für sämtliche Änderungen.

**Regel 1 – Bestehende Qualität als Ausgangspunkt**

Bereits hochwertige Elemente dienen als Qualitätsreferenz, dürfen jedoch überarbeitet oder ersetzt werden, wenn dadurch eine überzeugendere visuelle Gesamtqualität entsteht. Bewahre nicht eine bestehende Lösung allein deshalb, weil sie bereits funktioniert oder gut aussieht. Entscheidend ist das bestmögliche Gesamtergebnis. Wichtig ist auch die Kollisionsabfragen zu beachten und richtig zu setzen.

**Regel 2 – Keine Platzhalter als Endergebnis**

Verwende keine unfertigen Platzhalter, um einen Bereich als abgeschlossen zu deklarieren.

**Regel 3 – Keine blinde Dekoration**

Zusätzliche Objekte müssen zur Umgebung passen und einen gestalterischen oder funktionalen Zweck erfüllen.

**Regel 4 – Keine funktionalen Regressionen**

Bestehende Spielmechaniken, Menüs, Interaktionen und Werkzeuge müssen funktionsfähig bleiben.

**Regel 5 – Keine unnötigen Parallelarchitekturen**

Erweitere vorhandene Systeme, statt neue unabhängige Lösungen daneben aufzubauen.

**Regel 6 – Keine unkontrollierten Performanceverluste**

Grafische Verbesserungen müssen hinsichtlich ihres Ressourcenverbrauchs bewertet werden.

**Regel 7 – Keine stillschweigende Entfernung bestehender Inhalte**

Entferne keine Funktionen, Klassen, Methoden, Daten, Dokumentationen oder Kommentare ohne nachgewiesene Notwendigkeit.

**Regel 8 – Keine erfundenen Testergebnisse**

Kennzeichne nicht durchgeführte Tests und nicht überprüfte Bereiche ausdrücklich.

**Regel 9 – Vollständige Mehrsprachigkeit erhalten**

Alle bestehenden Lokalisierungsmechanismen müssen weiterhin funktionieren. Neue sichtbare Texte sind entsprechend zu integrieren.

**Regel 10 – Einheitlichkeit vor isolierter Perfektion**

Ein einzelnes außergewöhnlich hochwertiges Element ist weniger wertvoll als ein durchgehend stimmiges Spielerlebnis. Verbesserungen dürfen dennoch das Qualitätsniveau des gesamten Projekts anheben.

---

### 14. Dokumentation und Nachvollziehbarkeit

Erstelle und pflege unter `docs/ai/` eine nachvollziehbare Dokumentation.

Vorgesehene Dokumente:

- `VISUAL_AUDIT.md` – Festgestellte visuelle Inkonsistenzen.
- `VISUAL_DESIGN_SYSTEM.md` – Verbindliches Designsystem.
- `WORLD_ART_GUIDELINES.md` – Regeln für Spielwelt, Architektur und Materialien.
- `UI_COMPONENT_GUIDELINES.md` – Regeln für Oberflächen und Werkzeuge.
- `RENDERING_PERFORMANCE.md` – Grafikpipeline, Optimierungen und Messwerte.
- `VISUAL_PROGRESS.md` – Fortschritt, Änderungen und offene Aufgaben.

Vermeide doppelte Dokumentation. Integriere bestehende geeignete Dokumente und verlinke diese, statt widersprüchliche Regelwerke anzulegen.

Dokumentiere sämtliche Ergebnisse auf Deutsch.

---

### 15. Autonomie und Arbeitsfortschritt

Du darfst die notwendigen Analysen, Codeänderungen, Assetanpassungen, Refactorings und Tests eigenständig durchführen.

Arbeite in überschaubaren, überprüfbaren Entwicklungsschritten.

Bevor du größere Änderungen durchführst:

- Prüfe den aktuellen Git-Status.
- Sichere die Ausgangslage durch einen geeigneten separaten Arbeitsbranch oder eine gleichwertige nicht-destruktive Vorgehensweise.
- Überschreibe keine fremden oder uncommitteten Änderungen.
- Ermittle die betroffenen Systeme und Abhängigkeiten.
- Lege überprüfbare Erfolgskriterien fest.

Arbeite anschließend systematisch weiter.

Unterbrich die Arbeit nicht nach jeder kleinen Entscheidung, wenn du eine technisch fundierte Lösung selbstständig ermitteln kannst.

Frage jedoch nach, wenn eine Entscheidung die grundlegende Spielidentität verändert, bestehende Inhalte unwiederbringlich entfernen würde oder einen erheblichen architektonischen Richtungswechsel erfordert.

Vermeide unnötige Rückfragen bei gewöhnlichen Implementierungsdetails.

Sollte dein Kontext oder Nutzungskontingent nicht ausreichen, dokumentiere den aktuellen Stand, abgeschlossene Änderungen, Testergebnisse und die nächsten konkreten Arbeitsschritte so, dass ein nachfolgender Agent ohne erneute Gesamtanalyse fortfahren kann.

---

### 16. Definition of Done

Ein Bereich gilt erst als abgeschlossen, wenn:

1. Seine visuelle Gestaltung mit dem Vaelith-Designsystem übereinstimmt.
2. Seine grafische Qualität mindestens dem bisherigen Niveau entspricht.
3. Die relevanten Funktionen weiterhin arbeiten.
4. Keine bekannten neuen Laufzeitfehler bestehen.
5. Seine Performance überprüft und bewertet wurde.
6. Relevante Interaktionen getestet wurden.
7. Die Änderungen nachvollziehbar dokumentiert sind.
8. Die visuelle Wirkung anhand tatsächlicher Laufzeitergebnisse geprüft wurde, sofern die Testumgebung dies ermöglicht.

Das Gesamtprojekt gilt erst als vollständig vereinheitlicht, wenn sämtliche relevanten Bereiche nach diesen Kriterien überprüft wurden.

---

## Abschließende Anweisung

**Mache Vaelith zu einem Spiel, dessen gesamte visuelle Gestaltung wie aus einem Guss wirkt.**

Nutze die bereits vorhandene Qualität als Fundament und entwickle sie konsequent weiter.

Verbessere insbesondere die dreidimensionale Spielwelt, die Architektur, die Innenräume, die Materialien, die Beleuchtung und die Atmosphäre.

Sorge gleichzeitig dafür, dass sämtliche Menüs, Dialoge, Fenster, Editoren, Studios und Verwaltungsoberflächen eine gemeinsame gestalterische Identität besitzen.

Denke nicht in isolierten Komponenten, sondern in einem zusammenhängenden Spielerlebnis.

**Qualität vor Quantität. Konsistenz vor Beliebigkeit. Atmosphäre vor Dekoration. Performance vor unnötiger Komplexität.**

Beginne mit der Projektanalyse, erstelle das verbindliche Designsystem und setze anschließend die ersten priorisierten Verbesserungen tatsächlich um.

Arbeite so weit wie möglich selbstständig weiter, ohne bestehende Funktionen zu beschädigen oder die bisherige visuelle Identität zu verlieren.

**Zusätzlicher kreativer Auftrag:**

Betrachte die bestehende Grafik nicht als endgültige gestalterische Vorgabe. Entwickle eine eigene, ambitionierte Vision davon, wie Vaelith auf einem deutlich höheren visuellen Niveau aussehen und sich anfühlen könnte.

Sei mutig, kreativ und anspruchsvoll. Hinterfrage bestehende gestalterische Entscheidungen, entwickle überzeugende Alternativen und setze Verbesserungen konsequent um.

Ich möchte nicht nur ein einheitlicheres Vaelith sehen, sondern ein Vaelith, das mich visuell überrascht und begeistert.

Du hast die ausdrückliche Erlaubnis, das Spiel schöner zu machen, als ich es mir bisher vorgestellt habe.