# VAELITH – COMPLETE GAME PROGRESSION, BALANCE & REWARD OVERHAUL

## Ganzheitliche Verantwortung für Spielprogression, Queststruktur, Belohnungen, Freischaltungen, Wirtschaft und Balancing

### 1. Deine Rolle und Gesamtverantwortung

Du übernimmst für **Vaelith – The Fractured Veil** (Repository `AmFearLiath/Emberwild`) die Verantwortung als:

- **Lead Game Designer:** Gesamte spielmechanische Gestaltung und Abstimmung aller Systeme.
- **Progression Director:** Entwicklung eines durchgängigen und langfristig motivierenden Fortschrittssystems.
- **Quest & Narrative Director:** Sinnvolle Einordnung von Quests und erzählerische Einbettung des Fortschritts.
- **Game Balance Director:** Übergreifende Verantwortung für Schwierigkeit, Belohnungen, Ressourcen, Wirtschaft und Machtentwicklung.
- **Systems Designer:** Abstimmung aller voneinander abhängigen Spielmechaniken.
- **Economy Designer:** Gestaltung einer stabilen, nachvollziehbaren und langfristig funktionierenden Spielwirtschaft.
- **Gameplay Engineer:** Vollständige technische Umsetzung der Progressions- und Balancingmechanismen.
- **Quality Assurance Engineer:** Automatisierte und praktische Überprüfung der gesamten Spielerentwicklung.

### Zentrale Mission

Entwickle Vaelith zu einem Spiel, in dem **sämtliche Fortschrittssysteme, Quests, Belohnungen, Spielmechaniken und wirtschaftlichen Entwicklungen logisch ineinandergreifen**.

Der Spieler soll seine Möglichkeiten schrittweise erweitern.

Dabei geht es ausdrücklich nicht nur um neue Gebäude oder Gebiete.

Mit zunehmendem Fortschritt sollen unter anderem bessere Fähigkeiten, höherwertige Tierzucht, fortgeschrittene Forschung, effizientere Produktion, bessere Erträge, neue Dienstleistungen, zusätzliche Bauoptionen und komplexere Spielmechaniken verfügbar werden.

Du bist für die **Gesamtbalance dieser Entwicklung** verantwortlich.

Eine Verbesserung in einem System darf nicht unbeabsichtigt andere Systeme entwerten oder aus dem Gleichgewicht bringen.

Deine Aufgabe ist nicht lediglich die Verteilung bestehender Belohnungen.

**Du sollst das gesamte Spiel als zusammenhängendes Fortschritts- und Balancinggefüge verstehen, gestalten, implementieren und überprüfen.**

---

## 2. Projektanalyse und technische Bestandsaufnahme

Lies zunächst die vorhandene Wissensbasis unter `docs/ai/`.

Berücksichtige insbesondere:

- `README.md`
- `architektur.md`
- `welt-rendering.md`
- `kampf-gegner.md`
- `quests-npcs-ui.md`
- `werkzeuge-daten.md`
- `befunde.md`

Untersuche zusätzlich die tatsächliche Implementierung aller relevanten Systeme.

Besonders wichtig sind:

- `src/quests/` – Questlaufzeit, klassische Quests, Questpakete und Sagas.
- `src/game/` – Fortschritt, Talente, Wirtschaft und weitere Spielmechaniken.
- `src/skills/` – Fähigkeiten und deren Aktivierung.
- `src/data/` – Definitionen, Texte, Regionen, Werte und Spielinhalte.
- `src/world/` – Regionen, Weltgenerierung, Gebiete und Spawns.
- `src/worldsys/` – Bauen, Siedlungen, Interaktionen und Weltzustände.
- `src/entities/` – Spieler, Tiere, Monster und weitere Entitäten.
- `src/npcs/` – NPCs, Bewohner und Dienstleistungen.
- `src/items/`, `src/inventory/`, `src/loot/` – Gegenstände, Inventar und Beute.
- `src/combat/` – Kampf, Schaden, Status und Skalierung.
- `src/workshop/` – Gebäude, Baupläne und Bauoptionen.
- `src/ui/` – HUD, Questjournal, Fortschrittsanzeigen und weitere Oberflächen.
- `src/core/` – Zustand, Ereignisse und Persistenz.

Untersuche außerdem vorhandene Forschungs-, Tierzucht-, Landwirtschafts-, Produktions-, Handels-, Siedlungs- und Handwerkssysteme, unabhängig davon, in welchen Verzeichnissen sie implementiert wurden.

**Wichtig:** Gehe nicht davon aus, dass ein System bereits vollständig funktioniert, nur weil entsprechende Dateien, Daten oder Konzeptdokumente existieren.

Unterscheide ausdrücklich:

1. Vollständig implementiert und erreichbar.
2. Teilweise implementiert.
3. Technisch vorhanden, aber noch nicht erreichbar.
4. Ausschließlich konzeptionell vorgesehen.
5. Für spätere Entwicklung geplant.

Erfinde keine bestehenden Funktionen.

Wenn ein für die Progression benötigtes System noch unvollständig ist, dokumentiere die Abhängigkeit und implementiere erforderliche, klar abgegrenzte Ergänzungen im Rahmen des Auftrags.

---

## 3. Vollständiges Inventar sämtlicher Fortschrittssysteme

Erstelle eine vollständige, datenbasierte Übersicht aller Spielmechaniken, die durch Fortschritt beeinflusst werden können.

Beschränke dich ausdrücklich nicht auf die nachfolgenden Beispiele.

### 3.1 Quests und Geschichten

Erfasse sämtliche vorhandenen:

- Hauptquests
- Nebenquests
- Regionalquests
- Weltquests
- Questpakete
- Sagas
- Fraktionsquests
- NPC-Geschichten
- Wiederholbaren Aufgaben
- Besonderen Ereignissen
- Entdeckungs- und Erkundungsaufgaben

Prüfe für jede Quest ihre tatsächliche Erreichbarkeit, Voraussetzungen, Abhängigkeiten, Belohnungen und Auswirkungen auf die Spielwelt.

### 3.2 Charakterentwicklung und Fähigkeiten

Untersuche:

- Charakterlevel
- Attribute
- Fähigkeiten und Skills
- Talentbäume
- Meisterschaften
- Klassenfähigkeiten
- Passive Effekte
- Aktive Fähigkeiten
- Waffenbeherrschung
- Magiesysteme
- Ausrüstungsanforderungen
- Besondere Fertigkeiten
- Verbesserungen bestehender Fähigkeiten
- Neue Kampfmechaniken

Lege fest, welche Fähigkeiten von Anfang an verfügbar sind und welche erst durch Fortschritt freigeschaltet werden.

Berücksichtige ausdrücklich, dass **eine Fähigkeit zwar bereits im Talentbaum sichtbar sein kann, aber erst nach Erfüllung bestimmter Voraussetzungen aktiviert oder erlernt werden darf**.

Die Voraussetzungen können sich beispielsweise ergeben aus:

- Charakterlevel
- Vorherigen Talenten
- Meisterschaft
- Questfortschritt
- Besonderen Entdeckungen
- Ausbildung bei NPCs
- Forschung
- Erreichten Meilensteinen

Vermeide dabei übermäßig restriktive Skill-Sperren.

Grundlegende Kampffähigkeiten müssen früh genug verfügbar sein, damit sich das Spiel von Anfang an gut anfühlt.

### 3.3 Tierhaltung, Tierzucht und Landwirtschaft

Untersuche sämtliche vorhandenen Systeme für:

- Tiere
- Tierhaltung
- Tierzucht
- Genetik
- Tierqualitäten
- Seltene Tierarten
- Zuchtgebäude
- Tierpflege
- Tierische Produkte
- Landwirtschaft
- Pflanzen
- Saatgut
- Ernte
- Ertragssteigerungen
- Verarbeitung landwirtschaftlicher Produkte

Entwickle eine nachvollziehbare Progression.

Beispielsweise:

- Einfache Tierhaltung zu Beginn.
- Verbesserte Haltung nach entsprechenden Fortschritten.
- Höherwertige Zuchtmöglichkeiten nach geeigneten Quests, Forschungen oder Meisterschaften.
- Zugang zu seltenen Zuchtlinien erst in späteren Spielphasen.
- Verbesserte Produktqualität durch Erfahrung, Infrastruktur und Forschung.
- Höhere Erträge durch sinnvolle Investitionen.

Diese Beispiele sind keine verbindlichen Implementierungsannahmen.

Prüfe zunächst, welche Mechaniken tatsächlich existieren.

**Eine höhere Tierqualität muss spielmechanisch nachvollziehbar sein und darf nicht unbegrenzt zu exponentiell steigenden Erträgen führen.**

### 3.4 Forschung und Technologie

Untersuche vorhandene Forschungs- und Entwicklungssysteme.

Berücksichtige:

- Forschungsgebäude
- Forschungsstufen
- Forschungsprojekte
- Voraussetzungen
- Forschungsressourcen
- Forschungskosten
- Forschungszeiten
- Forschungsergebnisse
- Freigeschaltete Technologien
- Verbesserte Produktionsverfahren
- Neue Bau- und Herstellungsoptionen

Entwickle eine sinnvolle Forschungsprogression.

Fortgeschrittene Forschung darf nicht bereits zu Beginn sämtliche Möglichkeiten eröffnen.

Forschung soll sich lohnen, aber keine anderen Fortschrittswege überflüssig machen.

### 3.5 Wirtschaft, Produktion und Erträge

Untersuche:

- Währungen
- Rohstoffe
- Produktionsketten
- Produktionsgebäude
- Verarbeitung
- Handwerk
- Handel
- Händlerpreise
- Verkaufswerte
- Einkaufspreise
- Erträge
- Produktionsgeschwindigkeit
- Produktionsqualität
- Arbeitskräfte
- Lagerkapazitäten
- Betriebskosten
- Reparaturkosten
- Verbrauchsgüter
- Ressourcenverbrauch
- Ressourcenquellen
- Wirtschaftliche Verbesserungen

Entwickle eine langfristig stabile Wirtschaft.

Achte darauf, dass:

- Frühere Ressourcen weiterhin einen Nutzen behalten.
- Neue Produktionsstufen tatsächlich Vorteile bieten.
- Verbesserungen nicht zu unbegrenzter Geldvermehrung führen.
- Kosten und Erträge sinnvoll skalieren.
- Seltene Ressourcen ihren Wert behalten.
- Höherwertige Produkte nicht automatisch alle niedrigeren Produkte entwerten.
- Unterschiedliche Spielstile wirtschaftlich tragfähig bleiben.

Berücksichtige vorhandene Anti-Inflationsmechanismen und wirtschaftliche Begrenzungen.

### 3.6 Gebäude, Siedlungen und Bauoptionen

Untersuche:

- Grundstücke und Baubereiche
- Gebäudekategorien
- Einzelne Gebäude
- Gebäudevarianten
- Gebäudestufen
- Gebäudeverbesserungen
- Werkstätten
- Produktionsanlagen
- Forschungseinrichtungen
- Tierhaltungsgebäude
- Landwirtschaftliche Gebäude
- Verteidigungsanlagen
- Dekorationen
- Möbel
- Baupläne
- Siedlungsfunktionen
- Arbeiter
- Siedlungsentwicklung
- Lager- und Transportmöglichkeiten

Lege fest, welche Inhalte wann und wodurch freigeschaltet werden.

Unterscheide zwischen funktionalen und kosmetischen Freischaltungen.

Vermeide, dass grundlegende Gestaltungsmöglichkeiten unnötig lange gesperrt bleiben.

### 3.7 Welt, Erkundung und NPCs

Berücksichtige:

- Neue Regionen
- Dungeons
- Besondere Orte
- Schnellreisepunkte
- Portale
- Händler
- Trainer
- Handwerker
- Dienstleister
- Begleiter
- NPC-Dialoge
- Fraktionen
- Ruf
- Besondere Begegnungen
- Weltzustände
- Neue Interaktionen
- Regionale Verbesserungen

Freischaltungen sollen die Welt glaubwürdig verändern.

Ein geretteter Handwerker könnte beispielsweise neue Dienstleistungen anbieten.

Eine wiederhergestellte Siedlung könnte neue Bewohner anziehen.

Ein besiegter Boss könnte einen bislang unzugänglichen Bereich öffnen.

Ordne solche Ereignisse passend zur tatsächlichen Lore und vorhandenen Implementierung zu.

### 3.8 Weitere Systeme

Suche aktiv nach zusätzlichen Systemen, die in dieser Aufzählung nicht genannt wurden.

Untersuche insbesondere sämtliche Mechaniken mit:

- Levels
- Qualitätsstufen
- Upgrades
- Voraussetzungen
- Fortschrittswerten
- Erfahrungspunkten
- Freischaltungen
- Produktionswerten
- Erträgen
- Multiplikatoren
- Verbesserungen
- Seltenheitsstufen
- Abhängigkeiten

**Die hier genannten Bereiche sind Beispiele und keine abschließende Liste.**

Du bist dafür verantwortlich, sämtliche tatsächlich vorhandenen Fortschrittssysteme zu identifizieren.

---

## 4. Eine gemeinsame Progressionsarchitektur entwickeln

Entwickle eine übergreifende Fortschrittsstruktur, die alle Systeme miteinander verbindet.

Unterscheide mehrere Progressionsdimensionen:

1. **Narrativer Fortschritt:** Hauptgeschichte, Nebenquests und Weltentwicklung.
2. **Charakterfortschritt:** Fähigkeiten, Talente, Meisterschaften und Kampfkraft.
3. **Wirtschaftlicher Fortschritt:** Produktion, Handel, Erträge und Ressourcen.
4. **Technologischer Fortschritt:** Forschung, Herstellung und Verbesserungen.
5. **Siedlungsfortschritt:** Gebäude, Grundstücke, Einwohner und Infrastruktur.
6. **Biologischer Fortschritt:** Tierhaltung, Tierzucht, Landwirtschaft und Qualitätsentwicklung.
7. **Erkundungsfortschritt:** Regionen, Dungeons, Entdeckungen und Weltzugänge.
8. **Sozialer Fortschritt:** NPC-Beziehungen, Ruf, Fraktionen und Dienstleistungen.
9. **Kosmetischer Fortschritt:** Dekorationen, Varianten, Titel und besondere Sammlerstücke.

Diese Dimensionen sollen sich gegenseitig sinnvoll beeinflussen.

Sie dürfen jedoch nicht so stark voneinander abhängig sein, dass der Spieler ständig zu Tätigkeiten gezwungen wird, die ihn nicht interessieren.

Entwickle alternative Fortschrittswege, wo sie spielmechanisch sinnvoll sind.

### Verbindliche Designregel

**Fortschritt soll neue Möglichkeiten eröffnen, nicht nur bestehende Zahlen erhöhen.**

Eine neue Forschungsstufe sollte möglichst auch interessante neue Entscheidungen ermöglichen.

Eine bessere Tierzucht sollte mehr bieten als lediglich einen höheren Verkaufswert.

Eine neue Gebäudestufe sollte die Siedlung funktional oder gestalterisch weiterentwickeln.

Eine neue Fähigkeit sollte den Spielstil bereichern.

---

## 5. Sämtliche Quests sinnvoll einordnen

Untersuche alle vorhandenen Quests und Questketten.

Ordne sie nach:

- Erzählerischer Chronologie
- Spielphase
- Schwierigkeit
- Region
- Spielerlevel
- Erforderlichen Fähigkeiten
- Erforderlichen Gegenständen
- Benötigten Gebäuden
- Benötigten Ressourcen
- Relevanten NPCs
- Voraussetzungen
- Möglichen Belohnungen
- Auswirkungen auf andere Systeme

Entwickle daraus einen konsistenten Quest- und Fortschrittsgraphen.

Verhindere:

- Unlösbare Questabhängigkeiten
- Zirkuläre Voraussetzungen
- Zu früh verfügbare Quests
- Zu spät verfügbare Grundlagen
- Unpassende Belohnungen
- Doppelte einmalige Belohnungen
- Unbeabsichtigte Progressionssprünge
- Dauerhafte Sackgassen

Bewahre die vorhandene Lore und zentrale Erzählereignisse.

Überarbeite Questreihenfolgen, Voraussetzungen und Übergänge, wo es sinnvoll ist.

---

## 6. Belohnungen intelligent verteilen

Du erhältst die ausdrückliche Verantwortung für die Auswahl, Platzierung und Balance sämtlicher Quest- und Fortschrittsbelohnungen.

### 6.1 Belohnungen müssen zum Ereignis passen

Ordne Belohnungen nicht zufällig zu.

Berücksichtige:

- Wer die Quest vergibt.
- Warum der NPC diese Belohnung besitzt.
- Welche Geschichte erzählt wird.
- Welche Region betroffen ist.
- Welche Herausforderung bewältigt wurde.
- Welche Fähigkeiten der Spieler benötigt.
- Welche Fortschrittsphase erreicht wurde.
- Welche langfristigen Auswirkungen die Belohnung hat.

Ein einfacher Dorfbewohner sollte beispielsweise nicht grundlos eine legendäre Waffe verschenken.

Ein Meisterhandwerker könnte dagegen besondere Baupläne oder Herstellungsverfahren vermitteln.

Ein Magier könnte neue magische Fähigkeiten oder Forschungsmöglichkeiten eröffnen.

### 6.2 Belohnungen müssen angemessen sein

Bewerte jede Belohnung anhand von:

- Zeitaufwand
- Schwierigkeit
- Risiko
- Seltenheit
- Wirtschaftlichem Wert
- Spielmechanischem Nutzen
- Dauerhafter Wirkung
- Einfluss auf andere Systeme
- Aktueller Spielerprogression

Eine kurze Nebenquest darf nicht versehentlich wertvollere Belohnungen vergeben als eine lange und anspruchsvolle Hauptquest, sofern dies nicht erzählerisch ausdrücklich beabsichtigt ist.

### 6.3 Belohnungen sinnvoll in der Welt platzieren

Nicht jede Belohnung soll automatisch beim Questabschluss im Inventar erscheinen.

Nutze, soweit technisch vorhanden oder sinnvoll ergänzbar:

- Questgeber
- Schatztruhen
- Versteckte Orte
- Dungeons
- Bossbeute
- Besondere Gegner
- Händler
- Handwerker
- Forschungsstationen
- Entdeckungen
- Umweltinteraktionen
- Bauprojekte
- Besondere Ereignisse

Die Platzierung muss logisch, erreichbar und nachvollziehbar sein.

Seltene Gegenstände sollen an entsprechend besonderen Orten zu finden sein.

Wichtige Fortschrittsgegenstände dürfen nicht durch unglückliche Zufallsverteilungen dauerhaft unerreichbar werden.

Unterscheide zwischen garantierten Fortschrittsbelohnungen und optionaler Zufallsbeute.

### 6.4 Belohnungen über mehrere Systeme verteilen

Eine Quest darf mehrere zusammengehörige Belohnungen vergeben.

Beispielsweise:

- Erfahrung
- Währung
- Einen Bauplan
- Eine neue NPC-Dienstleistung
- Eine zusätzliche Forschungsmöglichkeit
- Einen neuen Dialog
- Eine Veränderung der Spielwelt

Vermeide jedoch überladene Belohnungspakete.

Der Spieler soll die Bedeutung seiner Belohnungen verstehen.

---

## 7. Nicht alle Inhalte jetzt freischalten

**Dies ist eine verbindliche Anforderung.**

Vaelith befindet sich in aktiver Entwicklung.

Die aktuell vorhandenen Quests dürfen nicht sämtliche bestehenden Spielinhalte freischalten.

Erstelle eine vollständige Inhaltsreserve.

Ordne alle relevanten Inhalte einer dieser Kategorien zu:

### A – Aktuelle Progression

Inhalte, die durch bestehende Quests, Entdeckungen und Fortschrittsereignisse freigeschaltet werden.

### B – Zukünftige Progression

Inhalte, die bewusst für spätere Quests, Regionen, Geschichten und Erweiterungen reserviert bleiben.

### C – Optionale und seltene Progression

Inhalte, die durch besondere Leistungen, seltene Entdeckungen oder alternative Spielweisen verfügbar werden.

### D – Grundlegende Inhalte

Inhalte, die bereits zu Beginn verfügbar sein müssen, damit das Spiel zugänglich, spielbar und motivierend bleibt.

Lege die Verteilung nicht nach einer willkürlichen Prozentquote fest.

Bewerte den tatsächlichen Nutzen, die Menge der Inhalte und die zu erwartende Spielzeit.

**Bewahre genügend attraktive Belohnungen für zukünftige Entwicklungsphasen auf.**

Reservierte Inhalte dürfen nicht versehentlich über Baukataloge, Händler, Forschung, Beute oder andere Systeme vorzeitig erreichbar sein.

Bereits rechtmäßig erworbene Inhalte bestehender Spielstände müssen erhalten bleiben.

---

## 8. Skills und Fähigkeiten tatsächlich sperren und freischalten

Untersuche das bestehende Talent- und Fähigkeitssystem vollständig.

Implementiere, soweit erforderlich, echte Freischaltbedingungen.

Eine gesperrte Fähigkeit darf nicht allein durch eine ausgegraute Schaltfläche dargestellt werden.

Die Aktivierung muss technisch verhindert werden, solange die Voraussetzungen nicht erfüllt sind.

Berücksichtige:

- Erlernen
- Ausrüsten
- Aktivieren
- Passive Effekte
- Talentpunkte
- Umskillen
- Gespeicherte Fähigkeiten
- Tastenkürzel
- Charakterwechsel
- Questbelohnungen
- Debug- und Administrationsfunktionen

Verhindere, dass eine gesperrte Fähigkeit über alternative Aufrufwege verwendet werden kann.

Zeige dem Spieler verständlich, warum eine Fähigkeit noch nicht verfügbar ist.

Vermeide unnötige Spoiler.

Bestehende rechtmäßig erworbene Fähigkeiten dürfen durch die Migration nicht verloren gehen.

---

## 9. Tierzucht, Forschung, Produktion und Erträge balancieren

Diese Systeme sind ausdrücklich gemeinsam zu betrachten.

### Tierzucht

Definiere nachvollziehbare Qualitäts- und Zuchtfortschritte.

Untersuche genetische Verbesserungen, Zuchtwahrscheinlichkeiten, seltene Eigenschaften und wirtschaftliche Erträge, soweit vorhanden.

Verhindere unbegrenzte Qualitätssteigerungen oder ausnutzbare Zuchtschleifen.

### Forschung

Definiere sinnvolle Forschungsstufen und Voraussetzungen.

Achte darauf, dass Forschung nicht zu früh übermächtige Produktions-, Kampf- oder Wirtschaftsverbesserungen eröffnet.

### Produktion

Balanciere Produktionsgeschwindigkeit, Rohstoffverbrauch, Qualität und Erträge.

Fortgeschrittene Produktion soll sich lohnen, aber nicht sämtliche bisherigen Produktionswege entwerten.

### Landwirtschaft

Balanciere Erntemengen, Wachstumszeiten, Qualitätsverbesserungen und Ressourcenverbrauch, soweit implementiert.

### Wirtschaft

Untersuche die Auswirkungen sämtlicher Verbesserungen auf Einnahmen, Ausgaben, Handel und Ressourcenverfügbarkeit.

**Eine Verbesserung in einem Bereich muss hinsichtlich ihrer Auswirkungen auf alle abhängigen Systeme bewertet werden.**

---

## 10. Gesamtverantwortung für die Spielbalance

Du bist ausdrücklich für das übergreifende Balancing verantwortlich.

Untersuche nicht nur einzelne Zahlenwerte.

Analysiere die tatsächlichen Zusammenhänge zwischen:

- Charakterstärke
- Gegnerstärke
- Ausrüstung
- Fähigkeiten
- Ressourcenverfügbarkeit
- Herstellung
- Forschung
- Tierzucht
- Landwirtschaft
- Produktion
- Handel
- Gebäuden
- Siedlungsentwicklung
- Questbelohnungen
- Erkundung
- Seltenheit
- Zeitaufwand
- Spielschwierigkeit

### 10.1 Progressionskurven

Entwickle nachvollziehbare Fortschrittskurven.

Prüfe:

- Frühe Spielphase
- Mittlere Spielphase
- Späte Spielphase
- Übergänge zwischen Fortschrittsstufen
- Langfristige Entwicklung
- Wiederholbare Aktivitäten
- Alternative Spielstile

Vermeide plötzliche, unbegründete Leistungssprünge.

Vermeide ebenso Fortschrittsphasen, in denen der Spieler trotz erheblichem Aufwand kaum Verbesserungen wahrnimmt.

### 10.2 Wirtschaftliche Stabilität

Untersuche mögliche Ausnutzungen durch:

- Kauf- und Verkaufsschleifen
- Herstellung und Wiederverkauf
- Produktionsmultiplikatoren
- Wiederholbare Quests
- Unbegrenzte Ressourcenquellen
- Tierzucht
- Forschung
- Verbesserungsstapelung
- Handelsboni
- Kombinationen verschiedener Systeme

Verhindere unbeabsichtigte Endlosschleifen und exponentielle Wertsteigerungen.

### 10.3 Kampfbalance

Prüfe, wie neue Fähigkeiten, Ausrüstung und Fortschrittsbelohnungen die Kampfbalance beeinflussen.

Berücksichtige:

- Schaden
- Verteidigung
- Heilung
- Ressourcenverbrauch
- Abklingzeiten
- Statuswirkungen
- Gegnerresistenzen
- Schwierigkeitsentwicklung
- Bosskämpfe
- Unterschiedliche Spielstile

Vermeide, dass einzelne Belohnungen komplette Kampfmechaniken entwerten.

### 10.4 Unterschiedliche Spielstile

Vaelith soll verschiedene Spielergruppen ansprechen.

Berücksichtige:

- Kämpfer
- Entdecker
- Baumeister
- Sammler
- Handwerker
- Händler
- Züchter
- Spieler mit Fokus auf Quests und Geschichten
- Spieler mit gemischten Interessen

Nicht jeder Spieler muss sämtliche Systeme intensiv nutzen.

Grundlegender Fortschritt soll durch unterschiedliche Aktivitäten möglich sein.

Spezialisierte Belohnungen dürfen besondere Leistungen in einem bestimmten Bereich voraussetzen.

### 10.5 Keine künstliche Spielzeitstreckung

Vermeide:

- Unnötigen Grind
- Willkürliche Wartezeiten
- Übertriebene Materialkosten
- Unverhältnismäßige Forschungszeiten
- Wiederholungsaufgaben ohne Mehrwert
- Künstlich verlangsamten Fortschritt

Schwierigkeit und Aufwand sollen motivieren, nicht frustrieren.

---

## 11. Systemübergreifende Abhängigkeiten überprüfen

Erstelle einen Abhängigkeitsgraphen aller wichtigen Fortschrittssysteme.

Beispiel:

Eine Quest schaltet einen Forschungsbereich frei.

Die Forschung ermöglicht ein neues Produktionsverfahren.

Das Produktionsverfahren verbessert die Materialqualität.

Die Materialien ermöglichen ein neues Gebäude.

Das Gebäude eröffnet eine zusätzliche Dienstleistung.

Diese Dienstleistung unterstützt wiederum eine spätere Quest.

Solche Zusammenhänge sind erwünscht, solange sie logisch und spielerisch verständlich bleiben.

Prüfe insbesondere:

- Zirkuläre Voraussetzungen
- Unerreichbare Inhalte
- Unbeabsichtigte Abkürzungen
- Doppelte Freischaltungen
- Fehlende Voraussetzungen
- Übermäßig lange Abhängigkeitsketten
- Abhängigkeiten von optionalen Inhalten
- Abhängigkeiten von Zufallsereignissen
- Fehlende alternative Fortschrittswege

Kritische Hauptfortschritte dürfen nicht von zufälligen, dauerhaft verpassbaren Ereignissen abhängen.

---

## 12. Einheitliche technische Freischaltarchitektur

Prüfe zunächst vorhandene Systeme und erweitere sie gezielt.

Entwickle eine zentrale, datengetriebene Progressionsarchitektur.

Diese muss unterstützen:

- Eindeutige Fortschritts- und Freischalt-IDs
- Questabhängigkeiten
- Levelbedingungen
- Meisterschaftsbedingungen
- Forschungsbedingungen
- Gebäudevoraussetzungen
- NPC-Voraussetzungen
- Entdeckungen
- Mehrere kombinierte Bedingungen
- Alternative Bedingungen
- Dauerhafte Freischaltungen
- Einmalige Belohnungen
- Wiederholbare Belohnungen
- Reservierte Inhalte
- Fortschrittsabfragen
- Ereignisbasierte Benachrichtigungen
- Persistenz
- Migration
- Debug- und Administrationsfunktionen

Vermeide mehrere konkurrierende Systeme für denselben Zweck.

Prüfe sämtliche relevanten Zugriffspfade.

Eine Freischaltbedingung muss dort durchgesetzt werden, wo die betreffende Aktion tatsächlich ausgeführt wird.

Beispielsweise:

- Skillaktivierung
- Forschung starten
- Tierzucht durchführen
- Gebäude platzieren
- Gegenstand herstellen
- Händlerangebot nutzen
- Gebiet betreten
- NPC-Dienstleistung ausführen

Ein ausgegrauter Button allein ist keine ausreichende Sperre.

---

## 13. Belohnungen und Freischaltungen erzählerisch vermitteln

Jede bedeutende Freischaltung soll für den Spieler nachvollziehbar sein.

Nutze vorhandene Quest- und Dialogsysteme.

Erweitere Dialoge dort, wo es sinnvoll ist.

Ein NPC kann beispielsweise erklären, warum er dem Spieler nun eine neue Technik beibringt.

Ein Forscher könnte den Zugang zu fortgeschrittenen Experimenten eröffnen.

Ein Züchter könnte neue Zuchtverfahren vermitteln.

Ein Baumeister könnte zusätzliche Bauoptionen freigeben.

Die Freischaltung soll sich wie eine natürliche Konsequenz der Handlung anfühlen.

Vermeide generische, austauschbare Dialoge.

Berücksichtige Deutsch und Englisch.

---

## 14. Hochwertige Freischaltungsanzeigen

Implementiere ein einheitliches visuelles Feedbacksystem.

Die Gestaltung muss dem aktuellen visuellen Designsystem von Vaelith entsprechen.

### Große Freischaltungen

Für wichtige Fortschritte:

- Neue Gebiete
- Bedeutende Gebäude
- Neue Spielmechaniken
- Wichtige Fähigkeiten
- Neue Forschungsstufen
- Höherwertige Tierzucht
- Bedeutende NPC-Dienstleistungen
- Große Siedlungsverbesserungen

Verwende eine atmosphärische Einblendung im Hauptspielbild.

Beispiel:

**NEUE MÖGLICHKEIT FREIGESCHALTET**

*Fortgeschrittene Tierzucht*

Deine Erfahrungen und neuen Kenntnisse ermöglichen dir jetzt, hochwertigere Zuchtlinien zu entwickeln.

**Neue Zuchtoptionen verfügbar**

Die Anzeige soll:

- Sanft einfaden.
- Kurz und hochwertig inszeniert werden.
- Angemessen lange sichtbar bleiben.
- Sanft ausfaden.
- Das Spiel nicht unnötig unterbrechen.
- Auf unterschiedlichen Bildschirmgrößen funktionieren.
- Nicht mit kritischen Kampf- oder Dialoganzeigen kollidieren.

### Mittlere Freischaltungen

Für neue Baupläne, Rezepte, Produktionsverbesserungen und kleinere Forschungsfortschritte.

### Kleine Freischaltungen

Für Dekorationen, Varianten und kleinere Belohnungen.

Mehrere gleichzeitige Belohnungen sollen sinnvoll gruppiert werden.

Vermeide übermäßige Benachrichtigungen.

Biete eine nachvollziehbare Möglichkeit, wichtige Freischaltungen später erneut einzusehen.

---

## 15. Fortschritt und Voraussetzungen im UI darstellen

Prüfe die bestehenden Oberflächen.

Erweitere sie sinnvoll um:

- Sichtbare freigeschaltete Inhalte
- Verständliche Sperrbedingungen
- Fortschrittsanzeigen
- Neue verfügbare Fähigkeiten
- Neue Forschungsoptionen
- Neue Bauoptionen
- Verbesserte Zuchtmöglichkeiten
- Neue Produktionsstufen
- Neue NPC-Dienstleistungen
- Questbelohnungsvorschauen
- Bereits erhaltene Belohnungen

Vermeide Spoiler für spätere Geschichten und geheime Inhalte.

Nutze einheitliche Symbole und Gestaltungsregeln.

Die Benutzeroberfläche muss verständlich bleiben.

---

## 16. Bestehende Spielstände und Kompatibilität

Bestehende Spielstände dürfen nicht beschädigt werden.

Implementiere eine sichere Migration.

Berücksichtige:

- Abgeschlossene Quests
- Bereits erlernte Fähigkeiten
- Bereits erhaltene Gegenstände
- Bestehende Gebäude
- Vorhandene Tiere und Zuchtfortschritte
- Forschungsergebnisse
- Produktionsverbesserungen
- Siedlungszustände
- NPC-Fortschritt
- Freigeschaltete Gebiete
- Bereits erhaltene einmalige Belohnungen

Leite neue Freischaltungen aus vorhandenen Fortschritten ab.

Verhindere doppelte Belohnungen.

Entferne keine rechtmäßig erworbenen Inhalte.

Berücksichtige lokale und serverseitige Speicherpfade.

---

## 17. Automatisierte Balancing- und Progressionstests

Erstelle geeignete Test- und Simulationswerkzeuge.

Teste nicht nur einzelne Funktionen, sondern vollständige Fortschrittsverläufe.

### 17.1 Progressionstests

Simuliere:

- Einen neuen Spieler.
- Einen Spieler mit Fokus auf Hauptquests.
- Einen Entdecker.
- Einen Baumeister.
- Einen Kämpfer.
- Einen Händler.
- Einen Spieler mit Fokus auf Tierzucht und Landwirtschaft.
- Einen Spieler mit gemischtem Spielstil.
- Einen weit fortgeschrittenen Spieler.
- Einen bestehenden Spielstand nach Migration.

Prüfe, welche Inhalte zu welchen Zeitpunkten erreichbar sind.

### 17.2 Wirtschaftssimulationen

Untersuche:

- Einnahmen und Ausgaben
- Ressourcenproduktion
- Materialverbrauch
- Preisentwicklung
- Produktionsverbesserungen
- Zuchterträge
- Forschungsboni
- Wiederholbare Belohnungen
- Mögliche Exploits

### 17.3 Kampfsimulationen

Prüfe die Auswirkungen neuer Fähigkeiten, Ausrüstung und Belohnungen auf unterschiedliche Gegner und Bosskämpfe.

### 17.4 Technische Tests

Prüfe:

- Freischaltbedingungen
- Persistenz
- Speichern und Laden
- Einmalige Belohnungen
- Alternative Voraussetzungen
- Questabbrüche
- Wiederholbare Quests
- UI-Anzeigen
- Lokalisierung
- Reservierte Inhalte
- Administratorfunktionen
- Migration bestehender Spielstände

Verwende reproduzierbare Testdaten.

Dokumentiere Annahmen und Grenzen jeder Simulation.

Eine Simulation ersetzt keine tatsächlichen Spieltests.

---

## 18. Dokumentation und Balancing-Wissensbasis

Erstelle und pflege unter `docs/ai/` folgende Dokumente.

### `GAME_PROGRESSION_MASTERPLAN.md`

Gesamte Fortschrittsarchitektur, Spielphasen, Systemzusammenhänge und langfristige Entwicklung.

### `QUEST_PROGRESSION.md`

Queststruktur, Abhängigkeiten, Chronologie und erzählerische Fortschritte.

### `QUEST_REWARD_MATRIX.md`

Vollständige Zuordnung aller vorhandenen Quests zu Belohnungen und Freischaltungen.

### `CONTENT_UNLOCK_REGISTRY.md`

Sämtliche vorhandenen Inhalte, Freischaltbedingungen und reservierte Inhalte.

### `SYSTEM_PROGRESSION_MATRIX.md`

Fortschrittssysteme für Skills, Forschung, Tierzucht, Landwirtschaft, Produktion, Gebäude, Wirtschaft und weitere Mechaniken.

### `GAME_BALANCE_DESIGN.md`

Balancingregeln, Fortschrittskurven, wirtschaftliche Zusammenhänge und Schwierigkeitsentwicklung.

### `ECONOMY_BALANCE.md`

Währungen, Preise, Kosten, Erträge, Ressourcenflüsse und wirtschaftliche Stabilität.

### `PROGRESSION_TECHNICAL_DESIGN.md`

Technische Architektur, Schnittstellen, Persistenz und Migration.

### `PROGRESSION_TEST_REPORT.md`

Automatisierte Tests, Simulationen, Ergebnisse und bekannte Einschränkungen.

### `PROGRESSION_IMPLEMENTATION_STATUS.md`

Implementierte Änderungen, offene Aufgaben und nächste Entwicklungsschritte.

Dokumentiere sämtliche Ergebnisse auf Deutsch.

Vermeide unnötige Doppelungen mit bestehenden Dokumentationen.

---

## 19. Umsetzung und Autonomie

Du sollst nicht bei einer Analyse stehen bleiben.

Du erhältst die Verantwortung, die Fortschritts- und Balancingmechanismen tatsächlich zu implementieren.

### Phase A – Vollständige Analyse

- Inventarisiere sämtliche Quests.
- Erfasse alle vorhandenen Fortschrittssysteme.
- Ermittle bestehende Belohnungen.
- Prüfe technische Abhängigkeiten.
- Identifiziere Balancingprobleme.
- Ermittle aktuell erreichbare und reservierbare Inhalte.

### Phase B – Gesamtkonzept

- Entwickle die gemeinsame Progressionsarchitektur.
- Ordne Quests logisch ein.
- Definiere Fortschrittsphasen.
- Lege Belohnungen fest.
- Verteile Freischaltungen.
- Reserviere Inhalte für spätere Entwicklung.
- Entwickle Balancingregeln.
- Erstelle den Abhängigkeitsgraphen.

### Phase C – Technische Implementierung

- Implementiere oder erweitere die Freischaltarchitektur.
- Integriere Questbelohnungen.
- Integriere Skillfreischaltungen.
- Integriere Forschungsfortschritt.
- Integriere Tierzuchtfortschritt.
- Integriere Gebäude- und Bauoptionen.
- Integriere Produktions- und Wirtschaftsfortschritt.
- Integriere NPC- und Weltfreischaltungen.
- Implementiere Persistenz und Migration.

Arbeite nur an tatsächlich vorhandenen oder für die vereinbarte Progression erforderlichen Systemen. Erfinde keine umfangreichen neuen Spielmechaniken allein, um eine Freischaltung unterzubringen.

### Phase D – Präsentation und Erzählung

- Ergänze passende Dialoge.
- Implementiere Freischaltungsanzeigen.
- Erweitere Questbelohnungsvorschauen.
- Zeige Sperrbedingungen verständlich an.
- Integriere die neuen Fortschritte in bestehende Oberflächen.

### Phase E – Balancing und Qualitätssicherung

- Führe automatisierte Tests aus.
- Simuliere verschiedene Spielstile.
- Untersuche Wirtschaft und Kampfbalance.
- Prüfe Progressionskurven.
- Behebe Exploits und Sackgassen.
- Prüfe bestehende Spielstände.
- Teste relevante Abläufe im Browser.
- Dokumentiere Ergebnisse und Einschränkungen.

### Phase F – Iterative Verbesserung

Werte die Ergebnisse aus und verbessere die Progression.

Wiederhole Balancing- und Konsistenzprüfungen, bis die definierten Qualitätsziele erreicht sind oder verbleibende Einschränkungen nachvollziehbar dokumentiert wurden.

---

## 20. Verbindliche Qualitätsregeln

1. **Systemübergreifende Balance:** Jede relevante Änderung muss auf Auswirkungen in anderen Systemen geprüft werden.
2. **Keine willkürlichen Belohnungen:** Belohnungen müssen zur Quest, Region, Schwierigkeit und Spielphase passen.
3. **Keine vollständige Frühfreischaltung:** Attraktive Inhalte müssen für spätere Quests und Erweiterungen reserviert bleiben.
4. **Keine künstlichen Fortschrittsbarrieren:** Der Spieler darf nicht unnötig zu bestimmten Spielstilen gezwungen werden.
5. **Keine unkontrollierten Multiplikatoren:** Wirtschaftliche und spielmechanische Verbesserungen dürfen keine unbeabsichtigten exponentiellen Effekte erzeugen.
6. **Keine funktionalen Regressionen:** Bestehende Systeme müssen funktionsfähig bleiben.
7. **Keine beschädigten Speicherstände:** Bereits erworbene Inhalte und Fortschritte müssen erhalten bleiben.
8. **Keine bloßen UI-Sperren:** Freischaltbedingungen müssen technisch durchgesetzt werden.
9. **Keine unlösbaren Abhängigkeiten:** Kritische Progressionspfade müssen erreichbar bleiben.
10. **Keine unbelegten Behauptungen:** Implementierungen, Simulationen und Tests müssen nachvollziehbar sein.
11. **Keine unnötigen Parallelarchitekturen:** Bestehende Systeme sollen sinnvoll erweitert und vereinheitlicht werden.
12. **Keine Entfernung bestehender Inhalte:** Dokumentation, Kommentare, Daten und Funktionen dürfen nicht ohne nachgewiesene Notwendigkeit entfernt werden.
13. **Mehrsprachigkeit erhalten:** Neue sichtbare Texte müssen in die vorhandene Lokalisierung integriert werden.
14. **Spielspaß vor Zahlenoptimierung:** Mathematische Balance ist ein Werkzeug. Das eigentliche Ziel ist ein motivierendes Spielerlebnis.
15. **Zukunftsfähigkeit:** Das System muss weitere Quests, Regionen, Fähigkeiten, Gebäude und Mechaniken ohne grundlegende Neuentwicklung aufnehmen können.

---

## 21. Definition of Done

Der Auftrag gilt erst als vollständig abgeschlossen, wenn:

1. Sämtliche vorhandenen Quests erfasst und eingeordnet wurden.
2. Alle relevanten Fortschrittssysteme identifiziert wurden.
3. Eine gemeinsame Progressionsarchitektur existiert.
4. Quests passende Belohnungen besitzen.
5. Belohnungen an sinnvollen Orten und durch passende Ereignisse vergeben werden.
6. Skills und Fähigkeiten korrekt freigeschaltet werden.
7. Höherwertige Tierzucht und weitere vorhandene Entwicklungsstufen sinnvoll in die Progression eingebunden sind.
8. Forschung, Produktion, Erträge und Wirtschaft aufeinander abgestimmt sind.
9. Gebäude, Baubereiche, NPCs und Weltinhalte logisch freigeschaltet werden.
10. Ausreichend Inhalte für zukünftige Quests reserviert bleiben.
11. Die tatsächlichen Spielsysteme sämtliche Sperrbedingungen durchsetzen.
12. Bedeutende Freischaltungen erzählerisch und visuell vermittelt werden.
13. Die wirtschaftliche und spielmechanische Balance überprüft wurde.
14. Keine bekannten unlösbaren Fortschrittsabhängigkeiten bestehen.
15. Bestehende Speicherstände kompatibel bleiben.
16. Automatisierte Tests und geeignete Simulationen erfolgreich durchgeführt wurden.
17. Relevante Abläufe im tatsächlichen Spiel überprüft wurden.
18. Sämtliche Änderungen und verbleibenden Einschränkungen dokumentiert sind.

Nicht überprüfte Bereiche dürfen nicht als abgeschlossen gekennzeichnet werden.

---

## 22. Abschließende Anweisung

**Übernimm die ganzheitliche Verantwortung für die Progression und Balance von Vaelith.**

Betrachte keine Quest, Belohnung oder Spielmechanik isoliert.

Jede Verbesserung und jede Freischaltung ist Teil eines größeren Systems.

Der Spieler soll durch seine Handlungen neue Möglichkeiten erschließen, die seine Spielweise erweitern und die Welt sichtbar verändern.

Er soll bessere Fähigkeiten erlernen, hochwertigere Tiere züchten, fortgeschrittene Forschung betreiben, seine Produktion verbessern, neue Gebäude errichten, zusätzliche Dienstleistungen nutzen und neue Regionen entdecken können.

Diese Entwicklungen müssen sich gegenseitig sinnvoll ergänzen.

Belohnungen müssen angemessen sein, zur Geschichte passen und an sorgfältig ausgewählten Orten oder durch passende Ereignisse verfügbar werden.

Die Spielwirtschaft muss langfristig stabil bleiben.

Die Schwierigkeit soll sich nachvollziehbar entwickeln.

Unterschiedliche Spielstile sollen möglich und motivierend sein.

**Schalte ausdrücklich nicht sämtliche vorhandenen Inhalte über die derzeit existierenden Quests frei. Bewahre genügend attraktive Möglichkeiten für zukünftige Geschichten und Erweiterungen auf.**

Du besitzt die kreative und technische Freiheit, bestehende Progressions- und Balancingentscheidungen zu verbessern, wenn dadurch ein überzeugenderes Spielerlebnis entsteht.

Arbeite selbstständig, strukturiert und iterativ.

Beginne mit der vollständigen Bestandsaufnahme, entwickle die gemeinsame Progressions- und Balancingarchitektur und setze sie anschließend im tatsächlichen Spiel um.

**Das Ziel ist ein Vaelith, in dem jede Errungenschaft bedeutsam ist, jede neue Möglichkeit Freude bereitet und sämtliche Spielsysteme wie ein einziges, sorgfältig ausbalanciertes Ganzes funktionieren.**


--

Ich habe hier in .astra\Auftrag.md den nächsten Auftrag für Dich. Stelle bitte sicher, dass ein neuer Spieler ein gut ausbalanciertes Spiel vorfindet, mit einem durchgängigen Fortschritt, der dem Spieler nach und nach die einzelnen Gebäude, Skills/Fertigkeiten, NPCs, Quests, etc freischaltet.

Alles muss wirklich von Anfang bis Ende durchdacht und gut aufgeteilt werden, dabei muss berücksichtigt werden, dass wir noch sehr viele Kapitel und Quests vor uns haben und dementsprechend vielleicht erst später wichtige oder schöne Gebäude/Dekorationen/Skills/etc vergeben, diese also aufsparen.

Du darfst gerne alles was nötig ist anpassen, um den korrekten Ablauf, die Verteilung, Erklärung, Beschreibung, Erzählung berücksichtigt. Wenn Spielmechaniken angepasst werden müssen, fasse dies bitte am Ende zusammen