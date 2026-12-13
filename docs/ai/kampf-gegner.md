# Kampf, Gegner und Bosse

## Kampf

Nachgewiesen: `src/combat/install.js` installiert Kampfsysteme; `aoe.js`, `projectiles.js`, `telegraph.js`, `status.js`, `scaling.js` und `groundEffects.js` behandeln unterschiedliche Wirkungsarten. `src/skills/index.js` installiert Klassenf?higkeiten; Implementierungen liegen in `ironclad.js`, `hexweaver.js`, `gravecaller.js`, erg?nzt durch `skillSystem.js`, `motion.js` und Effektmodule. Fortschritt und Talente liegen in `src/game/` und `src/data/`. Gegenst?nde, Inventar und Weltbeute sind getrennte Bereiche (`src/items/`, `src/inventory/`, `src/loot/`); ?nderungen an Schadenswerten bis zur tats?chlichen Schadensberechnung verfolgen.

## Neuen normalen Gegner integrieren

1. `src/entities/monsters/types.js` ansehen: `MONSTER_TYPES` definiert unter anderem `id`, `family`, `rig`, `ai`, Multiplikatoren, Bewegung, Widerst?nde, Animationen und `attacks`. Das Ghoul-Beispiel zeigt direkte Treffer und einen angek?ndigten Ausfall. Angriffsarten und Felder stehen im Dateikopf; `src/entities/monsters/ai.js` implementiert Auswahl, `startAttack`, Aufl?sung und `updateMonster`.
2. Rig und Clips anhand der Asset-Ladewege in `MonsterRenderer` (`render.js`) und `src/core/assets.js` pr?fen. Angriffstiming bezieht sich laut `types.js` auf Rig-Extras wie `impact_<Clip>` und `reach_<Clip>`. Bei neuem Rig ist mehr n?tig als ein neuer Datensatz; `TYPE_ORDER` und daraus abgeleitete `RIG_IDS` sowie tats?chlich verf?gbare Dateien pr?fen.
3. Spawn-Aufruf in `src/world/spawns.js` und gegebenenfalls Gebietsbauer erg?nzen. `installSpawns(M)` verbindet Spawnpl?ne mit `MonsterManager` (`manager.js`); Familien und Gebietvarianten in `types.js`, Elitemodifikatoren in `elites.js` sowie Sound-Zuordnung ebenfalls pr?fen.
4. Schaden, Treffergeometrie, Status, Tod, XP und Beute durch den tats?chlichen Pfad ?ber `ai.js`, `combatBridge.js` und `manager.js` nachvollziehen. Neue Angriffstypen oder KI-Profile brauchen gegebenenfalls zus?tzliche Laufzeitlogik; ein Tabellenwert allein implementiert kein Verhalten.
5. In geeigneter Umgebung Spawn, Animation, Telegraph und Treffer, Navigation, Tod und Gebietswechsel pr?fen. `src/entities/monsters/debug.js` installiert Monster-Debugfunktionen; tats?chliche Namen dort nachsehen.

## Neuen Boss integrieren

`BOSS_DEFS`, `BOSS_AREAS` und `BOSS_LEVEL` stehen in `src/bosses/index.js`. `BossSystem.start(id, opts)` l?st die Definition auf, erstellt `def.Actor` oder `BossActor` (`core.js`) und verwaltet lebende Bosse. `bellWarden.js` zeigt eine Definition mit Rig, Werten, Phasenschwellen, gewichteten Attacken und Hooks `onStart`, `onUpdate`, `onPhase`. `moves.js` enth?lt wiederverwendbare Attacken, `fxkit.js` Effekte. `ormrath.js` und `ormrathBody.js` zeigen einen Sonderfall mit eigenem K?rper/Akteur; keine allgemeine Rig-Annahme daraus ableiten.

F?r einen Boss Definition und erforderliche Modelle/Animationen implementieren, in `BOSS_DEFS` registrieren und ?ber geeigneten Gebietsbauer oder Arena `G.bosses.start(...)` aufrufen. Arena-Optionen und optionale Hooks sind im Kopf von `index.js` beschrieben; gegebenenfalls `BOSS_AREAS`, Standardlevel, Banner (`src/data/text/bossBanners.js`), Audio und Questfortschritt ber?cksichtigen. `boss:intro`, `boss:phase`, `boss:killed`, `boss:defeated` sind im Modul dokumentierte Ereignisse. `GUARDIANS` in `guardians.js` und `spawnGuardian` sind ein eigener Integrationspfad. Debug-Einstieg: `G.debug.boss`, `bossPhase`, `bossKill`; im Browser inklusive Phasen, Arena, Tod, Musik und Aufr?umen pr?fen.
