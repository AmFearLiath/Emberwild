# Pass 5–9 contract (compressed) — dungeons, bosses, town, economy, progression, rifts, audio, atmosphere

**DEADLINE: the game must be complete and playable at 18:00 Europe/Berlin today.** Check the clock with
`TZ=Europe/Berlin date`. Every agent prompt names its own hard stop time; at that time stop starting new work, make sure
the game boots and plays with zero console errors (no half-finished edit left behind), and report. A complete, playable
game beats polish. Brief rules still apply: SIMPLIFY instead of faking or dropping. Every feature must work in play.

Binding addendum to `docs/ARCHITECTURE.md`, `docs/contracts/pass2.md`, `docs/contracts/pass3.md`. The pass-3/4 workflow
(loot, inventory, talents, Hexweaver, Gravecaller) is still finishing **in parallel** (its fixers touch `src/loot/**`,
`src/inventory/**`, `src/ui/inventory/**`, `src/game/talents.js`, `src/ui/talents*`, `src/skills/**`, `src/combat/**`,
`src/entities/monsters/**`). Do not rewrite those; small additive edits only.

## Brief points → owner

| owner | Brief points |
|---|---|
| `town` | #12 Emberwatch, #95 NPCs (names, idle animations, dialogue with subtitles), stash chest → `stash` panel (#83) |
| `economy` | #84 blacksmith (salvage → materials, repair, reroll one affix for gold + materials), #85 merchant (buy potions + town portal scrolls, sell items), #86 gambling, healer service, #87 |
| `catacombs` | #14 (3 seeded levels, deterministic #10), #16, #20 hidden side rooms (cracked walls you break), #63 Silt Abbot, cistern arena (L3), water footsteps (#106) |
| `hollow` | #15 Burning Hollow (2 seeded levels, lava), #63 Slagjaw, Ash Throne arena with floor-break / lava-rise stages (#66), bell-tower arena (#64), Grey Fields chapel entrances, #16 |
| `bosses` | #64–#69, #111 (boss death slow-mo), rift guardians (DESIGN §7), boss music intensity (#105) |
| `worldsys` | #17 waypoints, #18 town portal both directions, #19 destructibles with physics, #20 chests (normal, ornate, cursed ambush), #94 shrines, #26 weather (ash, rain, lightning + thunder) in the Grey Fields; placements in the Grey Fields |
| `progression` | #90 difficulty tiers (selector + unlocks + scaling + better loot), #92 main quests (6) + quest log (J) + markers, #93 side quests (3), #97 ending sequence, #115 (better gear → higher difficulty → better loot) |
| `rift+modes` | #91 rift, #110 demo mode (F3), #112 companion bot (B), #29 photo mode check (free camera, hide HUD, DOF) |

## Ownership (Stage 1)

| agent | owns |
|---|---|
| `town` | `src/world/areas/town.js` (+ `townKit.js`), `src/npcs/**` (G.npcs), `src/ui/dialogue.js` (panel `dialogue`), `tools/test/town/**` |
| `economy` | `src/ui/economy/**` (panels `merchant`, `blacksmith`, `healer`, gamble tab), `src/game/economy.js` (G.economy: buy/sell/salvage/repair/reroll/gamble/heal, scroll consumable), `tools/test/economy/**`; additive edits to `src/items/economy.js` |
| `catacombs` | `src/world/areas/catacombs.js`, `src/world/dungeon/**` (seeded generator, reusable by the rift), `tools/test/catacombs/**` |
| `hollow` | `src/world/areas/hollow.js`, `ashthrone.js`, `belltower.js` (+ kits), `tools/test/hollow/**`; small edits in `src/world/areas/greyfields.js` for chapel entrances |
| `bosses` | `src/bosses/**` (G.bosses), `tools/test/bosses/**` |
| `worldsys` | `src/worldsys/**` (G.waypoints, G.portal, G.interact, G.destructibles, G.chests, G.shrines, G.weather), `src/ui/waypoints.js` (panel `waypoints`), `tools/test/worldsys/**` |
| `progression` | `src/quests/**` (G.quests), `src/ui/quests.js` (panel `quests`, key J), `src/ui/questTracker.js`, `src/game/difficulty.js` (G.difficulty), `src/ui/difficulty.js`, `src/ui/ending.js`, `src/data/text/quests.js`, `src/data/text/ending.js`, `tools/test/progression/**` |
| `rift+modes` | `src/rift/**` (G.rift), `src/world/areas/rift.js`, `src/ui/rift.js`, `src/modes/**` (G.demo, G.companion, bot brain), `src/ui/photo.js`, `tools/test/rift/**`, `tools/test/modes/**` |

Shared (small additive edits, re-read before editing): `src/main.js` (register areas at the `SYSTEMS` marks with
`G.world.register(id, () => import(...), {name, level})`), `src/core/G.js`, `index.html`, `src/world/world.js`,
`src/audio/**` (add recipes/hooks for new sounds), `src/ui/hud*.js`, `src/ui/map.js`/`minimap.js` (markers API),
`src/core/save.js`, `docs/*.md`, `README.md`.

## World flow and gating

Town `town` ⇄ Grey Fields `greyfields` (gate entrance / road) → chapel (north): bell-tower door → `belltower` (Bell Warden);
catacomb stairs → `catacombs` L1 (locked until the Bell Warden is defeated; toast explains why) → L2 (waypoint) → L3 →
cistern arena (Mother of the Drowned) → after her death a passage opens → `hollow` L1 (waypoint) → L2 → Ash Throne gate
(locked until Slagjaw dies) → `ashthrone` (Varkhul) → ending sequence → back to town / continue playing.
Area levels: town –, greyfields 1–8, belltower 8, catacombs 7/11/15, hollow 15/19, ashthrone 22, rift scales; all scaled
by difficulty (`src/data/difficulty.js`). Entrances use the area build return `entrances [{id, to, x, z, r, locked,
spawn}]`; `G.world.load(to, {entry, level})`.
Flags in `character.flags` (saved): `bellWarden`, `motherDrowned`, `slagjaw`, `varkhul`, `siltAbbot`, `harrowgast`,
`firstHordeCleared`, … Emit `boss:defeated {id}` and `miniboss:defeated {id}` (G.events).

## Interfaces (code against these; guard with `if (G.x)` since everything is built at once)

```js
// worldsys
G.waypoints.add({id, name, area, level, x, z}) · discover(id) · list() · travel(id) · open panel 'waypoints'
G.portal.open() (T key / scroll) · G.portal.returnPortal (in town, back to the saved spot) · both directions work
G.interact.add({id, x, z, r, label, onUse, highlight}) → handle   // hover outline + label, click walks there then uses
G.destructibles.place(kind, x, z, opts)  kinds: barrel, crate, urn, bonePile, fence  (env_props.glb pieces; physics fragments)
G.chests.place(type, x, z, opts)  types: normal, ornate, cursed (cursed spawns an ambush, then rewards)
G.shrines.place(type, x, z)  types: speed, damage, gold, invulnerable (timed buff via G.stats.addBuff, HUD buff icon)
G.weather.set(mode) ('ash' | 'rain' | 'storm'); greyfields cycles; lightning flash + thunder
// bosses
G.bosses.start(id, {arena: {x, z, r, hooks}}) → boss actor; ids: bellWarden, motherDrowned, varkhul
G.bosses.spawnGuardian(template, {x, z, level}) → rift guardian; templates per DESIGN §7
arena.hooks (provided by the area): breakFloor(stage), raiseLava(stage), flood(zones, on), debrisSpots, exits
// progression
G.quests.state(id) · progress(id, step) · complete(id) · active() · log panel 'quests' (J) · markers via G.ui.map.setMarkers
G.difficulty.current · set(id) · unlocked() · tiers (Normal, Nightmare, Torment I–III) · selector UI in town
// town / npcs
G.npcs.spawn(id, x, z, rot) · G.dialogue.open(npcId) (lines depend on G.quests state) · services open economy panels
// economy
G.economy.buy(entry) · sell(uid) · salvage(uid) · repair(uid | 'all') · reroll(uid, affixIndex) · gamble(slot) · heal()
character.scrolls (town portal scrolls, start with 3, HUD count next to potions)
// dungeon
generateDungeon({seed, level, theme: 'catacombs' | 'hollow' | 'rift', size}) → {rooms, corridors, spawnZones, stairs, secrets, nav}
// rift
G.rift.start({level}) · progress 0..1 (kills; elites count more) · 10-min timer · guardian at 100 % · loot + portal home on kill
G.demo.toggle() (F3) · G.companion.toggle() (B)
```

## Assets

Env kits: `env_town.glb`, `env_catacombs.glb`, `env_hollow.glb`, `env_belltower.glb`, `env_props.glb` (piece ids,
footprints, anchors in `docs/ASSETS.md`; loader `loadEnvLibrary` in `src/world/`). Boss rigs: `rigs/bellWarden.glb`,
`motherDrowned.glb`, `varkhul.glb` (clips, impact times, hit points in ASSETS.md "Bosses & NPCs"; AnimationMixer).
NPC rigs: `npcSmith, npcMerchant, npcHealer, npcCaptain, npcVillagerMan, npcElder, npcChild, npcWren`. Music themes and
ambience for every area already exist in `src/audio/music.js` / `ambience.js` (`town, belltower, catacombs, cistern, hollow,
ashthrone, rift, ending`) — set `music`/`ambience`/`footstep` in each area def. Texts: `src/data/text/{dialogue, quests,
ending, bossBanners, lore, tips}.js`.

## Tests

Each agent writes its own checks under `tools/test/<name>/` and screenshots under `tools/test/out/<name>/`; LOOK at them.
The final acceptance suite `tools/test/acceptance.mjs` (written in the verify stage) covers every Brief #119 item.
`tools/test/smoke.mjs`, `pass2.mjs`, `pass3.mjs`, `pass4.mjs` must keep passing. Delete raw frame dumps (disk is tight).
Debug hooks: `G.debug.teleport(area, {level})`, `boss(id)`, `startRift()`, `quest(id, state)`, `unlockAll()`, `flag(k, v)`,
plus URL `?autostart=1&nointro=1&cls=…&area=catacombs&level=3`.

## worldsys — as built

Installed by `installWorldsys(loop)` (`src/worldsys/index.js`, registered in `src/main.js`). Every API works in any area;
call it from your area's `build(ctx)` (objects are queued and appear when the area is entered) or any time while your
area is current. Everything placed is cleared automatically on `area:exit`. All calls are safe to guard with `if (G.x)`.

```js
// interaction (hover outline + label, click → walk there → use). Player click priority 45 (loot 50, attack mode 100).
G.interact.add({id, x, z, r = 1, y = 1.2 (label height), label, sub, color, onUse(handle), enabled() → bool,
                object (Object3D to outline) | parts() → [{geometry, matrix}]}) → handle {remove(), label, enabled}
G.interact.hovered → handle | null
// waypoints (character.waypoints = [{id, name, area, level, x, z}], saved; panel 'waypoints')
G.waypoints.add({id, name, area = current, level = current, x, z, rot = 0, stone = true})
   // stone: true → worldsys places the waypoint_stone model (+ collision push-out); pass false when your area already
   // placed the model (Grey Fields does). Discovered by walking within 7 m (glow + sound + toast), click → panel.
   // The town stone MUST use id 'town' (pre-discovered as 'Emberwatch' when the town area is registered).
G.waypoints.discover(id) · list() → discovered defs · isDiscovered(id) · travel(id) · G.ui.open('waypoints')
// town portal (T, action 'portal'): uses character.scrolls when that field is a number (0 → toast), else free (30 s cd)
G.portal.open() → bool · G.portal.close() · G.portal.saved (= character.portal {area, level, seed, x, z} | null)
   // Town: when character.portal is set, a return portal appears at built.portalSpot {x, z} if the town build returns
   // one, else 4.5 m east of the town waypoint, else next to built.spawn. Walking in returns to the exact spot and closes.
// destructibles (instanced env_props pieces, physics fragments via G.fx debris, loot via G.items.rollDestructible)
G.destructibles.place(kind, x, z, {rot, scale, variant, noLoot}) → rec   kinds: barrel, crate, urn, bonePile, fence
G.destructibles.breakAt(x, z, r, {origin}) → count   // break everything in a circle (skills / area scripts)
   // Hero-side G.combat.aoe hits and hero projectiles break them automatically (worldsys wraps G.combat.aoe).
// chests (env_props chest_* with an animated lid; loot via G.items.rollChest + G.loot.spawnDrops)
G.chests.place(type, x, z, {rot, level, id}) → rec   types: normal, ornate (guaranteed rare), cursed (ambush first)
// shrines (env_props shrine_base + tinted shrine_crystal; timed buff via G.stats.addBuff, data src/data/shrines.js)
G.shrines.place(type, x, z, {rot, id}) → rec   types: speed, damage, gold, invulnerable (+ data ids swiftness, fury,
   greed, warding, kindling)
// weather: always ash; 'rain' / 'storm' add GPU rain streaks, a darker wet grade, rain ambience, lightning + thunder
G.weather.set(mode) ('ash' | 'rain' | 'storm') · G.weather.mode · G.weather.cycle(on) (Grey Fields cycles by default;
   other areas may call cycle(true) or set()) · G.weather.lightning() (one strike now)
```
Opened chests / used shrines are remembered per area+seed+level in `character.worldState` (saved). Events emitted:
`chest:opened {chest, kind}`, `prop:broken {prop}`, `shrine:activated {kind, shrine}`, `waypoint:discovered {id}`,
`portal:opened {area, x, z}`, `portal:used {to}`, `weather:changed {mode}`, `ambush:start {chest}`, `ambush:cleared {chest}`.
Debug: `G.debug.worldsys` = {info(), breakAll(), prop(kind), chest(type), openChest(type), shrine(type), useShrine(type),
weather(mode), lightning(), discoverAll(), portal(), interactAt(x, z)} + F2 section "World". URL `&weather=rain|storm`
forces the Grey Fields weather (no cycle).
Notes: waypoint travel arrives on walkable ground beside the stone and sets the death checkpoint there; an area whose
build returns `waypoints` gets them registered automatically (stone: false unless the entry says `stone: true`); calling
`add()` for an id already registered is a no-op for the runtime part. The cursed ambush uses `AREA_VARIANTS[area]` monster
types (2 waves of `CHESTS.cursed.ambush.perWave`, a champion pack in the last wave, `packTag 'ambush'`); the town portal and
waypoint travel are refused while it lives. Test: `cd tools && node test/worldsys/check.mjs` (21 checks, screenshots in
`tools/test/out/worldsys/`).

## catacombs — as built

- **Generator** `src/world/dungeon/generate.js`: `generateDungeon({seed, level, theme, size: 'small'|'medium'|'large', arena,
  secrets})` → `{rooms [{id, i, j, w, h, x, z, minX…maxZ, kind: start|end|normal|hall|antechamber, depth, links}], corridors
  [{a, b, cells}], links, startRoom, endRoom, stairs {up, down: {i, j, x, z, rot, trigger {x, z}, arrive {x, z}}}, secrets [{id,
  host, x, z, wall {i, j, dir, x, z, rot}}], edges [{x, z, rot, dir, kind: wall|low|cracked|secret, inner}], water [{i, j,
  kind: pool|channel, x, z}], spawnZones [{id, room, x, z, r, size, depth, tags}], arena {x, z, r: 20, walk, entrance}|null,
  nav (NavGrid, walls rasterised, pools painted 'water'), grid/roomOf/secretOf/waterAt (2 m cells, `T` types), bounds, hash}`.
  Pure + deterministic (Rng `dungeon:<theme>:<seed>:<level>`); `hash` is the layout fingerprint (Node unit check:
  `cd tools && node test/catacombs/gen_unit.mjs` — determinism, connectivity of every room / stair, sealed secret rooms).
- **Dressing** `src/world/dungeon/build.js`: `buildDungeonKit(ctx, d, {kit, lib, lightColor, maxNiches, nicheEvery})` places
  env_catacombs.glb pieces through PropKit (instanced per chunk) and returns `{lights, flames, cracked, water, update, dispose}`;
  `DUNGEON_KITS`, `makeWaterMaterial(opts)` (glossy teal + caustic sheen, shared clock `WATER_TIME`), `waterMesh(quads, mat)`,
  `pieceGroup(piece, x, z, rot)` (standalone movable piece), `tuneShadows(group)` (flat pieces cast no shadow). The rift can
  call `generateDungeon({theme: 'rift'})` + `buildDungeonKit` with its own `lightColor`.
- **Area** `src/world/areas/catacombs.js` (registered in main.js, level = dungeon level 1–3; monster levels 7 / 11 / 15 via
  `SPAWN_PLANS.catacombs`, `built.areaLevel`). Entrances: `{id: 'up'|'down', to, level, entry}` — **world.js now passes
  `inside.level` and `inside.entry`** to `G.world.load` (multi-level areas). L1 `up` → greyfields (entry 'catacombs');
  L2 `down` locked until the Silt Abbot dies (portcullis rises, `miniboss:defeated {id:'siltAbbot'}`, flag `siltAbbot`);
  L3 ends in the cistern arena; its `hollow` entrance (→ hollow L1, entry 'catacombs') opens on `boss:defeated` /
  `boss:killed` {id:'motherDrowned'} (flag `motherDrowned`). Zones for quest markers: `siltAbbot`, `deepStair` (L2),
  `cistern` (L3), `secret<N>`, `room<N>`, `corr<a>_<b>`. Waypoint `catacombs2` (L2, next to the arrival; `built.waypoints`
  + `G.waypoints.add/discover`). Stair triggers sit 0.75 m inside the stairwell mouth (nav opened there) so chasing monsters
  across a room never changes level; a locked stairwell (L2 grate, L3 rubble) has its mouth blocked and the trigger in front
  of it (hint toast) until it opens. Rooms carry a theme (`plain`, `ossuary` bone walls, `crypt` sarcophagus rows,
  `flooded` ankle-deep water, footstep 'water'). Broken cracked walls persist per dungeon in
  `character.flags.catacombsWalls['seed:level']`.
- **Arena hooks** (passed to `G.bosses.start('motherDrowned', {level: 16, arena: {x, z, r: 19, level, hooks}})` when the hero
  walks within 16.5 m of the pool centre): `flood(zones, on)` renders deep-water discs with a foam rim (the boss applies the
  slow / damage; `on = false` drains the matching zones, `flood(null, false)` all), `flooded(x, z)`, `exits [{id, x, z}]`,
  `debrisSpots`, `platform {x, z, r}`, `waterY`. Ambience switches to `cistern` on entry.
- **Hidden rooms**: 2 per level behind `cat_wall_cracked` panels on N / W walls. Two hits (any hero `skill:cast` aimed within
  2.4 m of the wall or swung within 2.8 m facing it, or `G.interact` use) break it: 8 physics fragments (`catwall_frag_N`
  debris kinds), dust, shake, the nav opens (`nav.finalize()`), `prop:broken {prop: {kind: 'crackedWall'}}`. Contents placed
  on `area:enter`: `G.chests.place('ornate'|'normal'|'cursed', …)` (fallback: local env_props chest that rolls
  `G.items.rollChest` → `G.loot.spawnDrops`; cursed spawns an ambush first), urns / bone piles via `G.destructibles.place`.
- Debug: `ASHFALL.debug.catacombs.{info(), breakWalls(), secretSpot(k), killAbbot(), toArena(), flood(on), openPassage()}`;
  URL `&area=catacombs&level=1..3` (main.js `level` param). Browser checks: `cd tools && node test/catacombs/check.mjs
  [determinism secret abbot arena perf flow]`, `quick.mjs <level>`, `tour.mjs <level>` → `tools/test/out/catacombs/`.

## As built (progression) — G.quests, G.difficulty, quest log / tracker / markers, ending

- Install: `installProgression(loop)` in main.js (`src/quests/install.js`): G.difficulty (`src/game/difficulty.js`), G.quests
  (`src/quests/index.js`, ORDER.quests), panels `quests` (J, `src/ui/quests.js`) and `difficulty` (`src/ui/difficulty.js`),
  HUD tracker `#hud-quests` (`src/ui/questTracker.js`), ending (`src/ui/ending.js`, `G.ending`).
- **G.quests**: `state(id)` ('locked'|'available'|'active'|'done') · `stepOf` · `objective(id)` · `ready(id)` (only the
  turn-in talk left) · `accept(id)` · `progress(id, step?)` · `complete(id, {noReward})` · `active()` / `available()` ·
  `offer(npcId)` / `turnIn(npcId)` / `talk(npcId)` (also on `dialogue:open {id}`) · `forNpc(npcId)` → {available, ready,
  active} · `notify({type, target, area, level, n, finish})` · `flag(k)` / `setFlag(k, v)` · `bossDefeated(id)` ·
  `track(id)` / `focus()` · `targets()`. State in `character.quests {id: {state, step, count}}` + `character.flags`.
  Rules: requirements count as met when the required quest is done OR only its turn-in remains (never blocks); progress on
  an available quest auto-accepts it; an event for a later (non-talk) objective skips the steps before it; quest 1 ends on
  `horde:cleared` (count = first-horde kills; fallback 36 ghoul kills when no horde pack exists); whatSleeps / ashKing
  auto-start (their predecessor ends in the field). Rewards: xp (`G.progression.addXp raw`), gold (`G.inventory.addGold`),
  item (`G.items.rollQuestReward` → `G.loot.drop` at the hero). Boss / mini-boss deaths (`boss:defeated`,
  `miniboss:defeated`, `boss:killed`, or a monster:killed of type siltAbbot/slagjaw/harrowgast with rank miniboss) set
  `flags[id]` + `character.bossesKilled`; the Silt Abbot hands out `flags.abbotKey`.
- World objects (`src/quests/worldQuests.js`, Grey Fields only): **Wren** (npcWren.glb in zone `wrenHouse`, cowering;
  G.interact → found → Talk/Wave + subtitles → runs to the gate; `flags.wrenFound` + `flags.wrenRescued`, event
  `npc:rescued`), **Weeping Shrine** at (−61, −60) in the graveyard (G.interact → 3 waves via `G.monsters.spawnPack`
  emerge, packs `shrineWave<i>_<k>` → `flags.shrineCleansed` + a normal-chest cache). Without G.interact: walk-up use.
  Morrow Grimtallow = the graveyard rare elite of spawns.js (matched by `elite.name`), `flags.morrowSlain`.
- Markers (`src/quests/markers.js`): quest targets resolved per area (zones / entrances / G.npcs / live bosses / quest
  objects; other areas → the entrance or stairs toward them) → `G.ui.map.setMarkers` (only ids `quest:*` are replaced;
  other systems' markers stay) + a floating ember diamond / light shaft / ground ring over the focus target and a chevron
  at the hero's feet pointing at it.
- **G.difficulty**: `current` · `tier` · `tiers` · `set(id, {respawn, force})` (respawns the area by rebuilding it at the
  hero; town without enemies: no rebuild) · `unlocked()` · `isUnlocked(id)` · `list()` (+ recommended / power / verdict) ·
  `power()` (gearPower) · `checkUnlocks()` · `unlockNext()`. Scaling is read at spawn / drop / kill time from
  `character.difficulty` (combat/scaling.js, loot/lootSystem.js, game/progression.js). Selector: panel `difficulty`
  (quest log button, pause menu button, a button injected into panel `waypoints`; the waypoint tablet also lists tiers).
- Ending: `game:ending` (Varkhul; G.quests also arms it 12 s after `boss:defeated {id:'varkhul'}`) → state `cinematic`,
  hero invulnerable, HUD hidden, music `ending`, spline camera over the Ash Throne, ENDING subtitles, credits (CREDITS in
  `src/data/text/ending.js`), card with stats → `town`, next tier unlocked + toast. Esc / click skips each phase.
- Debug: `quest(id, state|step)`, `quests()`, `questEvent(evt)`, `questTargets()`, `talk(npcId)`, `flag(k, v)`,
  `completeAllQuests()`, `difficulty(id)`, `unlockDifficulties()`, `unlockAll()` (chained), `ending()`.
  Tests: `cd tools && node test/progression/{quick,side,main,diff,ending,ui}.mjs` → `tools/test/out/progression/`.

## hollow — as built (Burning Hollow, Ash Throne, bell tower, chapel entrances)

- **Areas** (registered in `src/main.js`, all `level` = floor index): `hollow` (levels 1–2), `ashthrone`, `belltower`.
  Shared kit `src/world/areas/hollowKit.js`: `generateCave(rng, {W, H, cell, rivers, pools, chambers, exitRoom})`
  (cellular automata + meandering spine, largest region, lava rivers, Dijkstra routes with stone bridges over the lava),
  `makeLavaMaterial({heat, scale})` (flowing crust, emissive), `makeHeatHaze(cells, y, {strength, fade})`, `emberPool`,
  `makeMinimap(nav, colorFn)`, `hasFlag/setFlag` (`character.flags`), `installHollowDebug()`.
- **hollow** L1/L2: seeded cave (2 m cells, heightfield rock with glowing veins, lava plane y −0.35, crust lips, bridges,
  env_hollow.glb rocks/stalagmites/obsidian/braziers/cages), monster levels 15 / 19 (`built.monsterLevel`), packs via
  `SPAWN_PLANS.hollow` (charred ghouls + imps + molten knights + obsidian wardens + magma burrowers, 20–33 per pack,
  2 champion packs, 1 rare: "Cindermaw the Unquenched" L1 / "Vesk Ashborn" L2). Entrances: L1 `catacombs` (→ catacombs
  L3, the cistern passage arrives here) + `down` (→ hollow L2); L2 `up` (→ L1) + `ashthrone` (gate; `locked` getter until
  `flags.slagjaw` and the doors are open). Waypoint `hollow` (L1, `G.waypoints.add`, worldsys stone). Chests / shrine /
  urns via worldsys. Zones: `arrival`, `pack<N>` (tags pack | champion | rare, `depth`), L1 `stairsDown`, L2 `slagjaw`
  (forge, quest marker) + `throneGate`. Slagjaw (`slagjaw` mini-boss, spawned once until dead) → on `monster:killed`:
  `flags.slagjaw`, `miniboss:defeated {id:'slagjaw'}` (first kill only), gate doors swing open, nav opens, save.
- **ashthrone**: 7×7 tiles of 4 m (`throne_floor_tile`, own InstancedMesh) on a lava sea, throne north, braziers in the
  lava, red sky + ash storm, bridge from the arrival ledge (exit `hollow` → L2 gate). Walking onto the platform calls
  `G.bosses.start('varkhul', {arena, level: 22})`. `arena = {x: 0, z: −1, r, level, debrisSpots, exits, tiles, boss,
  hooks}`; `hooks.breakFloor(1)` (1.4 s warning telegraphs + shake → 24 outer tiles drop as 4 falling fragments each,
  splashes, nav update, actors pushed to safety, `arena.r` 13.5 → 9.5), `hooks.raiseLava(2)` (lava rises −1 → −0.4, 8
  middle-ring tiles sink after a 1.8 s warning, geysers every 1.2–3 s, `arena.r` → 7.5), `hooks.cool()` (after
  `boss:defeated {id:'varkhul'}`: lava sinks, fallen tiles rise as cooled crust, way back open; sets `flags.varkhul`).
- **belltower**: env_belltower.glb ring (low walls on the camera side, door gap SE → `greyfields`, entry `belltower`),
  giant cracked bell (lathe, real crack gap) under the far rafters, moonlight shafts + low moon key light (window pools),
  candles. Within 9 m of the centre: `G.bosses.start('bellWarden', {arena: {x: 0, z: 0, r: 11.5, level: 8, debrisSpots
  (12), exits, bell, hooks: {debrisSpots, exits}}, level: 8})`. `boss:defeated {id:'bellWarden'}` → `flags.bellWarden`.
- **greyfields** (small edit): catacomb stairs entrance `locked` is a getter (`!flags.bellWarden`, toast "The stairs are
  sealed while the bell still tolls…"), `level: 1`; zones `belltowerDoor`, `catacombStairs`.
- Debug: `ASHFALL.debug.hollow.{info(), killSlagjaw(), openGate(), toGate(), breakFloor(), raiseLava(), cool()}` (after
  one of these areas was loaded). Checks: `cd tools && node test/hollow/check.mjs <area> <level> [query] [basic|tour|
  overview]`, `arena.mjs`, `flow.mjs` (chapel lock → belltower → back, Slagjaw → gate → ashthrone), `determinism.mjs`,
  `perf.mjs <level>` (150 hollow monsters), `gallery.mjs <level>` → `tools/test/out/hollow/`.

## Bosses — as built (`src/bosses/**`, owner `bosses`)

- `installBosses(loop)` (main.js, after progression): `G.bosses` updates at `ORDER.monsters + 2`; a real-time pass after
  the HUD (`ORDER.ui + 1`) sets `G.ui.hover` to a boss under the cursor (nameplates skip bosses) and eases the P3 darkness.
- `G.bosses.start(id, {arena, level, x, z, skipIntro})` → `BossActor` (sync; the GLB loads, then the intro starts). The
  arena object is kept by reference (`arena.r` may shrink — Ash Throne). Boss spawn = `arena.bossX/Z` | `arena.spawn` |
  arena centre. Level: `opts.level ?? arena.level ?? area level`. `G.bosses.active`, `list()`, `stop()` (area exit),
  `info()`, `darkness(on)`, `ids`, `guardians`.
- Actor: `kind 'boss'`, `rank 'boss'|'guardian'`, `boss: true`, `id`/`bossId`, `type` = audio prefix (`bellWarden`,
  `mother`, `varkhul`, `guardian`), `phases` (thresholds), `phase`, `name/title` from `bossBanners.js`, `noLoot: true`
  (the death sequence spawns `G.loot.spawnDrops(G.items.rollDrops({rank}))` + an extra gold fountain itself; a missing
  legendary is generated), `xp` = `monsterXp(level, rank)`. HP/damage: `monsterHp/monsterDmg(level, def.hpMul/dmgMul) ×
  RANK[rank]` (defs: bellWarden 1.5/3.9, motherDrowned 1.35/4.0 — journey retune, see below —, varkhul 1.3/2.5, guardians ≈0.8/3.5).
- Every attack is a clip-timed action: telegraph delay = `impact_<Clip>` / speed (ASSETS extras), strike points from
  `hit_<Clip>`/`hits_<Clip>`; rings (`WaveRing`, src/bosses/fxkit.js) expand with the visual and the hit test on the same
  radius — a dodge roll's i-frames pass through; Toll rings stun the hero 1.2 s (`lockMovement` + roll cd + stun stars).
- Phases: crossing a threshold interrupts the attack (unless submerged / burrowed), clears the boss's markers, plays
  `Roar`, banner (`bossBanners.phases[n]`), `boss:phase` (boss bar numeral + music layer), then `def.onPhase`.
  Hooks: Varkhul P2 `arena.hooks.breakFloor(1)`, P3 `raiseLava(2)` (fallback: damaging lava annuli + geysers); Mother P2
  `hooks.flood(zones, true/false)` for 8 s (fallback `G.fx.groundPatch('water')`; the boss applies slow 0.45 + frost DoT);
  Bell Warden P2+ roof debris on `hooks.debrisSpots` (else around the hero).
- Hero death → respawn: the boss returns to the top of its current phase, its adds crumble (no loot / XP).
- Leash (journey fix round): a story boss fights only while the hero is within `leashR = arena.r + max(6, 0.45·r)` of
  the arena centre (`heroInArena()`); outside it the boss starts no attacks, runs no `def.onUpdate` hazards (debris,
  geysers, flood ticks), walks back to `home` (its spawn) and is immune (`_evading`, no ranged cheese). Spit / flood /
  debris spots are clamped into the arena. Rift guardians have no leash. `G.bosses.stop()` (leaving a live fight)
  resets the boss music layer (`G.audio.music.boss(null)`). Camera: while fighting, `G.cam.attend` leans toward a
  point up-screen of the boss (head / glow clear the boss bar; zoom BW 26, Mother 27, Varkhul 27); for 4 s after the
  kill it leans onto the body + loot burst. Intro shot per boss: `def.introSide` / `def.introLift` (Mother 6 / 4.5).
- Death: `G.time.slowMo(0.25, 1.5)` (guardian 1.0), `Death` clip, death banner, `boss:killed`, flags + `boss:defeated` +
  `G.save.write('boss')`, loot explosion at the collapse, Varkhul → `game:ending` after 12 s (same as `G.ending.armFromBoss`); corpse kept 25 s.
- `G.bosses.spawnGuardian(template, {x, z, level, onDeath, noLoot, r})`: `ninefoldMaw` (burrower ×2.6), `grievingColossus`
  (golem ×2.6), `ashenHierophant` (imp ×2.4); short intro, one phase change at 50 %, guardian loot explosion,
  `guardian:defeated`; `opts.onDeath(actor)` is called (the rift uses it).
- Debug: `G.debug.boss(id, {here, level, skipIntro})` (loads the arena area and walks the hero in; `here` = next to the
  hero), `guardian(template, {level})`, `bossInfo()`, `bossPhase(n)`, `bossKill()`.
- Tests (`cd tools`): `node test/bosses/bosses.mjs` (intro, bar, music, hover, phase, respawn reset, slow-mo, flags,
  loot, guardian, errors), `arenas.mjs` (the three real arenas + hooks + guardians), `defeat.mjs <id> [--careless]`
  (bot fight at the area level with rare gear: BW 114 s, Mother 102 s, Varkhul ~120 s; careless heroes die),
  `smoke.mjs <id> [--phases]`, `moves.mjs` (Toll ring, flame wave gaps, P3 storm + pillar grid, flood).

## Journey — as built (lead: the whole game start → finish)

- **Test** `tools/test/journey.mjs` (`cd tools && node test/journey.mjs [--from s] [--to s] [--cls c] [--god] [--seed n]
  [--underlevel n]`; stages `start town chapel warden portal cat1 cat2 cat3 mother hollow1 hollow2 throne ending`). One real
  session: new character → first horde killed by the bot (quest 1) → Fields Road waypoint discovered by walking up → walk
  into Emberwatch through the gate → Oda (real dialogue panel: walk + click flow) → waypoint panel → waypoint travel back
  to the Grey Fields → chapel (quest step) → catacomb stairs refuse (toast) → bell-tower door → Bell Warden (mortal hero,
  dodge bot, all 3 phases) → town portal out, Oda turn-in / next quest, portal back to the same spot → stairs open →
  catacombs L1 → L2 (waypoint, Silt Abbot killed by the bot, key, grate opens) → waypoint to town and back → save, page
  reload, Continue (area / flags / quests / open stairs kept) → L3 → cistern → Mother (mortal, flood hook) → portal to
  Oda and back → passage → hollow L1 (waypoint) → L2 → Slagjaw (bot) → gate → Ash Throne → Varkhul (mortal; floor break
  + lava rise; hero stays on walkable ground) → ending (narration, credits, card) → back in town. Debug assists: hero
  level + rare gear per area (`gearUp`), god mode outside boss fights, teleport to a few metres from a goal and WALK the
  rest (entrances, waypoints, portals and arena triggers fire on their own). Each boss fight clears trash within 40 m of
  the boss first (the player would clear the honour guard). Per-area music / ambience / boss layers, loading screens,
  toasts and events are recorded in `tools/test/out/journey/report_<from>-<to>.json`; screenshots of every area and
  boss phase in `tools/test/out/journey/` (`journey_<cls>/` for other classes).
- **Integration fixes** (lead): quest tracker hands the focus marker to a newly started quest when the tracked one only
  waits for its turn-in (`src/quests/index.js` accept: whatSleeps "Return to Oda" no longer outranks intoHollow "Kill
  Slagjaw" in the Hollow); a locked entrance repeats its hint toast at most every 8 s (`src/world/world.js`; a fight
  next to the Ash Throne gate toasted 3× in 40 s); map / minimap stairs inside a multi-level area read "<Area> — Level n"
  (`src/ui/hud/areaMap.js`).

## Town + rift integration (lead, pass 6/7) — as built

- End-to-end by real input: `cd tools && node test/townflow.mjs [--only econ,stash,diff,quests,travel,effects,demo,companion,
  rift,riftportal,death,save] [--quality=…] [--cls=…]` → `tools/test/out/townflow/` (Ironclad / Medium) or
  `townflow/<cls>_<quality>/`. Edge cases: `test/town/edge.mjs` (rift death / reload in a rift / shared stash),
  `test/town/freshflow.mjs` (horde → town → Oda), `test/rift/presets.mjs` (town + rift at Low / High).
- Rift guardians (`rank 'guardian'`) never set story flags or `bossesKilled`; mini-boss types killed inside area `rift` never
  count as the story mini-boss (`src/quests/index.js`).
- `G.portal.open()` inside a rift: first press → toast, second press within 3 s → `G.rift.goHome()` (run abandoned, no scroll
  used, no `character.portal`); the rift's own portal home still opens after the guardian (`src/worldsys/portal.js`).
- `G.rift` `_complete`: 1.4 s after the guardian dies the enemies within 30 m of the hero crumble (no loot / XP).

## Journey — boss balance + verification (lead, addendum to "Journey — as built")

- Test bots: `G.skills._setAttack(...)` alone never swings — the attack mode clears itself unless the physical LMB is
  held (`skillSystem._handleInput`). Bots must cast `G.skills.bar[0]` themselves when in reach (fixed in
  `tools/test/journey.mjs` and `tools/test/bosses/defeat.mjs`); stage-1 boss timings were bar-skills-only.
- Boss defs after the journey retune: Bell Warden hpMul/dmgMul 1.5/3.9, Mother 1.35/4.0, Varkhul 1.3/2.5. Mortal, hero =
  boss level +1 in rare gear, all won without a death: Warden Ironclad 62–69 s / Hexweaver 131 s / Gravecaller 131 s;
  Mother 55–62 / 82 / 50 s; Varkhul 60 / 177 / 115 s (potions 0–2 Ironclad, 3–6 casters). Per-class runs:
  `node test/journey.mjs --from warden --to warden --cls hexweaver` etc. (screens in `tools/test/out/journey_<cls>/`).
- Death in a boss arena: checkpoint = area entry (Ash Throne ledge, catacombs L3 arrival); the boss keeps its phase top;
  Ash Throne raises the south crust column on respawn (~2.5 s) so the ledge reconnects even after the lava rise.
- Boss hit flash (`BossActor._updateFlash`): emissive lerp `0.06 × k / max(1, baseEmissiveIntensity)`, intensity `+0.1`;
  hover tint 0.1 — boss bodies are white-albedo + linear emissive, so the monster-style 0.6 flash rendered them flat white.

## Core fix round (pass 5, final) — as built

- Loot label vs enemy: a hovered loot LABEL wins over an enemy standing on its item (`G.loot.labels.hoveredLabel`;
  `skillSystem._onWorldClick` returns false, the loot click handler picks it up); a drop's BODY is not hovered while an
  enemy is under the cursor (`G.ui.hover`), so the click attacks. A hold that began as a pickup click
  (`player._heldT < -1e8`) never turns into hold-to-attack.
- Ground tooltip (`src/ui/inventory/index.js _groundTooltip`): hidden while LMB / RMB is held; a body hover needs 250 ms
  dwell (a label hover shows at once); a drop that comes to a resting cursor (landed there / camera followed the hero)
  shows no tooltip until the mouse moves.
- Camera look-ahead (`src/render/camera.js`): follows the cursor only while the hero moves; holds while standing or
  while an NPC / chest / drop / enemy is hovered (a stationary cursor's click target no longer slides away).
- Hostile telegraphs (`src/render/fx/ground.js`): in `hollow` / `ashthrone` a white-hot LDR rim + darkened ground fill
  (`uHot`); with > 4 hostile markers live, fills / stripes thin out (`uDense`, edges stay).
- Potion pickups merge into one float ("+3 Potions", `G.loot.labels.countFloat(key, n, one, many, color)`).
- Tests: pass4 pack accepts >= 4 skills that damaged the pack with >= 2 holding kills (Brief #119.1 wording) and retries
  once when a loaded machine let the bot use < 4 skills; combat.mjs expects "Return to town" shown when `town` is
  registered; monsters/behaviour.mjs samples affixes over game time. Probes: `tools/test/qa5/fixcore.mjs`,
  `qa5/overlap.mjs`, `qa5/invopen.mjs` (the first in-game key press of an `autostart` run creates the AudioContext,
  ~160 ms; in real play that happens on the title-screen click).

## Final acceptance (verify stage) — as built
- Mother of the Drowned: `onPhase` 2 / 3 sets `b._floodDue`; attack `floodOpen` (w 50, phases 2–3) floods first after each
  phase change and puts the regular `flood` on its 18 s cooldown.
- Rift: after the guardian dies the portal home opens at `G.rift._portalSpot(x, z)` (~8 m from the corpse, toward the hero,
  `nav.nearestInRegion` in the hero's region; fallback the old +2.5 / +2.5) so the loot explosion never lies in its trigger.
- Acceptance: `node test/acceptance.mjs` 10 / 10 PASS; fresh profile + `./start.sh`: `node test/qa5/freshstart.mjs`.
