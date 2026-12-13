# Befunde, Unsicherheiten und Pr?fgrenzen

## Nachgewiesene Auff?lligkeiten

1. **Mehrere Dungeon-Bereiche:** `src/world/dungeon/`, `src/engine/dungeon/` und `src/dungeon/` existieren nebeneinander. `src/main.js` importiert `registerAreas` aus `src/dungeon/library.js`; daneben gibt es den Admin-Dungeoneditor. Ob und wie alle Generatoren in jedem Spielmodus zusammenspielen, wurde nicht vollst?ndig verfolgt. Kein Verzeichnis allein aufgrund ?hnlichen Namens entfernen.
2. **Mehrere Speicher- und Anmeldepfade:** `SaveSystem` nutzt localStorage, IndexedDB und optionale Server-Synchronisation; `authManager.js` enth?lt lokale und serverseitige Pfade. Das Verhalten h?ngt vom Betriebsmodus ab. Konfliktaufl?sung und Sicherheitsgrenzen wurden nicht vollst?ndig gepr?ft.
3. **Mehrere Questpfade:** klassische Quests, Questpakete und Sagas haben eigene Module; ?berschneidungen sind keine automatisch bewiesene Duplizierung. Ihre ?berg?nge und Persistenz f?r konkrete Quests untersuchen.
4. **Startkommando:** `npm start` startet `python -m http.server 8000`; Startskripte und README beschreiben `tools/serve.py`. Cacheverhalten und API-F?higkeiten unterscheiden sich von einem Anwendungsserver.
5. **Konzept und Implementierung:** `documents/multiplayer/`, `documents/concept_fusion/`, `documents/bausystem_und_expansion/` und Teile von `documents/Items/Planning/` enthalten Pl?ne und Versionen. Diese sind nicht gleichbedeutend mit vollst?ndig integriertem Multiplayer, Wirtschaft oder s?mtlichen Gegenstandsdaten.
6. **Arbeitsbaum:** Zum Analysezeitpunkt waren zahlreiche Quelldateien ver?ndert und unter anderem `src/dungeon/`, `src/data/dungeon/`, `src/world/ground.js` und weitere Dateien nicht versioniert. Die Aussagen beziehen diese Dateien ein; beim Vergleich mit einem Commit k?nnen sie fehlen. Nicht als abgeschlossene oder freigegebene ?nderung interpretieren.
7. **Historische oder alternative Dateien:** `ASHFALL/`, `backups/`, `scratch/`, `src/audio/legacy/oldMusic.js` und die unversionierte Datei `src/audio/music_.js` sind vorhanden. Aktive Nutzung l?sst sich nur ?ber tats?chliche Imports und Aufrufer entscheiden.

## Grenzen dieser Bestandsaufnahme

Die Wissensbasis beruht auf Strukturinventar, gezielten statischen Code- und Dokumentationspr?fungen, nicht auf einer vollst?ndigen Zeilenpr?fung aller Dateien. Insbesondere wurden nicht s?mtliche Inhalte der gro?en Item- und Planungsarchive, jedes Asset und jede Animation, alle UI-Abl?ufe, jede Questverzweigung, die vollst?ndige Dungeon-Integration oder Server-Sicherheits- und Konfliktf?lle einzeln validiert. Bin?re Dokumente und Archive wurden nicht inhaltlich ausgewertet. Es wurde kein interaktiver Spiel- oder Serverdurchlauf durchgef?hrt; Aussagen ?ber Funktion und Vollst?ndigkeit sind deshalb begrenzt.

Offene Folgefragen: Welche Dungeonpfade sind in welchen Gebieten aktiv? Welche Asset-Buildskripte erzeugen die heute geladenen Dateien? Welche Planungsdaten werden tats?chlich importiert? Welche Speicher-Konfliktregeln gelten bei konkurrierenden lokalen und serverseitigen St?nden? Wie vollst?ndig sind Barrierefreiheit, Lokalisierung, mobile Bedienung und Sicherheit? F?r konkrete Auftr?ge gezielt Aufrufer, Datenfluss und Browserlaufzeit ?berpr?fen.
