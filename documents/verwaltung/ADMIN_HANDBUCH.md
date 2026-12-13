# Handbuch der Verwaltung

Die Verwaltung öffnet sich im Spiel mit **F9** (oder Strg + Umschalt + A) und ohne Spiel über `admin.html`. Beides ist
dieselbe Oberfläche. Strg + K sucht über alle Seiten, Quests und Figuren.

## Aufbau

| Bereich | Seiten |
|---|---|
| (oben) | Übersicht, Aufgaben |
| Geschichte | Questakten, Verlauf, Erzählungen, Grundquests, Figuren |
| Welt | Weltverzeichnis, Gegenstände, Dungeons |
| Spieler | Konten und Helden |
| Betrieb | Spielregeln, Zustand, Protokoll, Sicherungen, Testwerkzeuge (F2, nur im Spiel) |

| Datei | Aufgabe |
|---|---|
| `src/admin/registry.js` | Verzeichnis aller Bereiche, Seiten und Suchquellen |
| `src/admin/adminDashboard.js` | Rahmen: Seitenleiste, Kopf, Suche, Adresse |
| `src/admin/kit.js` | Bausteine: Knopf, Karte, Tabelle, Reiter, Suche, Rückfrage, Datei speichern und lesen |
| `src/admin/pages/` | eine Datei je Seite |
| `src/admin/legacy.js`, `modules/` | ältere Editoren, unverändert in der Bedienung |
| `src/ui/styles/admin.css` | Aussehen |
| `src/core/rules.js` | Spielregeln |

## Eine neue Seite

1. Datei `src/admin/pages/haendler.js`:

```js
import { el, add, button, table } from '../kit.js';

export default {
  mount(root, ctx) {
    ctx.actions(button('Neu', () => {}, { main: true, icon: 'plus' }));
    add(root, table([['Name', (r) => r.name], ['Gold', (r) => r.gold, 'r']], [{ name: 'Tamsin Weel', gold: 300 }]));
    return () => {};      // wird beim Verlassen aufgerufen: Zeitgeber und Abos beenden
  },
  open(param) {},         // optional: Sprung auf einen Eintrag, während die Seite schon offen ist
};
```

2. Eine Zeile in `PAGES` in `registry.js`:

```js
{ id: 'haendler', group: 'welt', title: 'Händler', sub: 'Angebot und Preise.', icon: 'chest', words: 'markt laden', load: () => import('./pages/haendler.js') },
```

Fertig. Seitenleiste, Übersicht, Suche und Adresse (`admin.html#haendler`) entstehen daraus. Ein neuer Bereich ist eine
Zeile in `GROUPS`, eine neue Suchquelle eine Zeile in `SOURCES`.

### Was `ctx` bietet

| Feld | Bedeutung |
|---|---|
| `param` | Angabe hinter der Adresse (`#akten/wenzelsLampe` → `wenzelsLampe`) |
| `actions(...knöpfe)` | Knöpfe rechts im Kopf (ersetzt die vorigen) |
| `go(seite, angabe)` | zu einer anderen Seite springen |
| `address(angabe)` | Adresse mitführen, damit man eine Stelle verlinken kann |
| `ingame` | `true`, wenn ein Spiel läuft |

## Eine neue Spielregel

Eintrag in `RULES` in `src/core/rules.js` und an **einer** Stelle im Spiel `rules.<id>` lesen. Regler, Vorgabe, Speichern und
das Anwenden in einem zweiten Fenster kommen von selbst.

## Ein neuer Befehl im Protokoll

Eine Zeile in `CMD` in `pages/protokoll.js`: `name: ['Beispiel', (angaben) => 'Antwort']`. Ein Fehler (`throw`) wird als Antwort
gezeigt.

## Regeln

- **Nichts vortäuschen.** Eine Seite zeigt nur Werte, die es gibt, und nur Schalter, die etwas bewirken.
- Seiten funktionieren ohne laufendes Spiel oder sagen, dass sie eines brauchen (`ctx.ingame`).
- Text aus Daten nie als HTML einsetzen: `el(..., { text })` statt `innerHTML`.
- Bausteine aus `kit.js` benutzen. Fehlt einer, dort ergänzen, nicht in der Seite.
- Löschen und Überschreiben fragt vorher mit `ask()`.
- Deutsch, kurz, ohne Emojis. Ein Hauptknopf (`main`) je Seite.
- Neuer gespeicherter Inhalt gehört in `PARTS` in `src/admin/store.js`, sonst fehlt er in den Sicherungen.

## Sicherungen

Sie liegen in einer eigenen Datenbank dieses Browsers. Zurückholen sichert zuerst den jetzigen Stand, schreibt dann zurück und
lädt neu. Benutzerkonten und Anmeldungen sind bewusst nicht enthalten.

## Audio-Studio

Musik, Klänge und Atmosphäre: eigene Anleitung in [AUDIO_STUDIO.md](AUDIO_STUDIO.md).

## Dungeons

Die Seite zeigt den Stand aller Dungeons. Gebaut wird im Live-Editor: eigene Anleitung in [DUNGEON_EDITOR.md](DUNGEON_EDITOR.md).
