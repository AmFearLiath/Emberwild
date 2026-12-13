# Vaelith: Einstieg f?r KI-Agenten

Stand der statischen Bestandsaufnahme: 13.12.2026. Projektname Vaelith ? The Fractured Veil, Arbeitsname Emberwild. Ma?geblich ist der aktuelle Arbeitsbaum einschlie?lich bereits vorhandener uncommitteter ?nderungen. Keine Aussage in dieser Wissensbasis ersetzt eine erneute Pr?fung der betroffenen Aufrufkette vor einer ?nderung.

## Lesereihenfolge

1. [Architektur und Betrieb](architektur.md): Einstiegspunkte, Laufzeit, Server, Speicher und Modulkarte.
2. [Welt, Darstellung und Inhalte](welt-rendering.md): Weltaufbau, Beleuchtung, Figuren, Animation und Effekte.
3. [Kampf und Gegner](kampf-gegner.md): Schnittstellen und praktische Integrationswege f?r Gegner und Bosse.
4. [Quests, NPCs und Oberfl?che](quests-npcs-ui.md): Erz?hlung, Dialoge und UI.
5. [Werkzeuge und Daten](werkzeuge-daten.md): Geb?udeeditor, Assets, Daten und Entwicklungswerkzeuge.
6. [Befunde und Pr?fgrenzen](befunde.md): Widerspr?che, Risiken und offene Untersuchungen.

**Statusbegriffe:** ?Nachgewiesen? bedeutet durch benannten Quellcode statisch belegt, nicht zwingend im Browser erfolgreich getestet. ?Konzept? bezeichnet eine Planungsquelle ohne hier nachgewiesene vollst?ndige Laufzeitintegration. ?Offen? bezeichnet nicht ausreichend untersuchte oder verifizierte Zusammenh?nge. Verweise sind relativ zum Repository-Wurzelverzeichnis zu verstehen.

## Arbeitsregeln

- Zuerst `git status --short` pr?fen; vorhandene ?nderungen anderer Arbeit nicht ?berschreiben. Dieses Dokument beschreibt einen Arbeitsstand, keinen sauberen Release.
- `src/main.js` und konkrete Importe/Aufrufer pr?fen, bevor eine Datei als aktiv oder obsolet bezeichnet wird. `G` in `src/core/G.js`, Ereignisse und dynamisch installierte Systeme sind zentrale Kopplungspunkte.
- Dokumente unter `documents/` enthalten sowohl Entw?rfe als auch Daten; aus einem Dokument oder einer JSON-Datei allein folgt keine Integration ins Spiel. `ASHFALL/`, Archive, `backups/` und `scratch/` nicht mit aktiver Laufzeit gleichsetzen.
- Vor ?nderungen an Assets, Speicherst?nden, Registrierungen oder IDs die jeweiligen Konsumenten und Kompatibilit?t ?berpr?fen. Keine geheimen Inhalte aus `.env` dokumentieren.
- F?r Gestaltung `docs/DESIGN.md`, `docs/BRIEF.md`, `documents/STORY_BIBEL_EMBERWILD.md` und das jeweilige Modul heranziehen; Umfang und Aktualit?t im Code nachpr?fen.
