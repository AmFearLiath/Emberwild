# ASHFALL

An original, browser-based 3D isometric dark-fantasy action RPG. A fallen kingdom under a slow rain of grey ash,
hordes of the dead, loot bursting out of every enemy, and a demon king at the bottom of the world.

You pick one of three classes, fight through the Grey Fields, a bell tower, three levels of drowned catacombs, two
levels of lava caves and the Ash Throne, beat three story bosses and three mini-bosses, see the ending, and then go on
in harder difficulty tiers and timed rifts. The town of Emberwatch has a blacksmith, a merchant who also runs a gambling
table, a healer, a shared stash, waypoints and quests.

Built with plain ES modules and three.js r186 (vendored in `vendor/three/`). There is no bundler, nothing to install,
and the game makes no network requests while it runs. Every model, texture, sound, piece of music and line of text
was made for this project.

## Requirements

- **Google Chrome** (current desktop version) with hardware acceleration turned on. Other Chromium browsers work too.
- **Python 3**, used only by `start.sh` as a static file server. Any static file server works.
- A GPU. Use the *Low* preset for integrated graphics and *Medium* or *High* for dedicated cards (Settings → Graphics).
  On the development machine, 150 monsters on screen at *Medium* ran at 60 fps (about 280–300 draw calls, 4–5 ms CPU per frame).
- Keyboard and mouse. Sound starts on your first click or key press, because browsers block autoplay.

## Start

```sh
./start.sh
```

Then open **http://localhost:8000** in **Chrome**. To use another port, run `PORT=9000 ./start.sh`.
The script runs `python3 -m http.server` on 127.0.0.1 from the repository folder. Nothing is downloaded or built.

From the title screen: **Continue** resumes your last hero, **Choose Hero** appears once you have more than one
saved hero (Play / Delete), and **New Game** plays the narrated intro and then opens character creation. On that
screen you pick a class card, type a name (Enter confirms) and can drag the preview hero to turn it. **Settings** and
**Credits** are also on the title screen. The game saves automatically to the browser's localStorage (`ashfall.v1`):
every 30 s, on every area change and level-up, after a boss kill, and when you quit to the title.

## Controls

These are the defaults from `src/core/settings.js` (`ACTIONS`). You can rebind every one of them in
**Settings → Controls**. Click a binding, then press a key, or click the glowing box with the mouse button you want.
If the key already belongs to another action, the two actions swap keys. No key has two jobs by default.

| Action | Default |
|---|---|
| Move / skill slot 1 (basic attack) | **Left mouse button.** Click the ground to walk there. Hold it to keep walking toward the cursor. Click or hold on an enemy to walk into range and keep attacking with the slot-1 skill. |
| Stand still / attack in place | Hold **Left Shift**. With LMB the hero swings at the cursor without moving. |
| Skill slot 2 | **Right mouse button.** Casts at the cursor; hold to repeat. |
| Skill slots 3–6 | **1 · 2 · 3 · 4.** Cast at the cursor; hold to repeat. Iron Cyclone (Ironclad) spins for as long as the key is held. |
| Dodge roll (short invulnerability, cancels a wind-up that has not landed yet) | **Space.** Rolls along your current path, otherwise toward the cursor. |
| Health potion | **Q**, or click the potion slot on the HUD |
| Town portal (uses a scroll; the count sits next to the potion) | **T**, or click the scroll icon. Inside a rift, press T twice within 3 s to abandon the run. |
| Inventory (bag + paper doll) | **I** |
| Character (stats sheet + paper doll) | **C** |
| Skills panel (put any unlocked skill in any slot) | **K**, or click a slot on the skill bar |
| Talents | **N** |
| Quest log | **J** |
| Area map overlay (the game keeps running) | **Tab** |
| Show every item label on the ground and every townsperson's name | Hold **Alt** (left or right) |
| Loot filter (hide common items; also in Settings → Gameplay) | **Z** |
| Pause menu / close the top panel / skip the intro or the ending | **Esc** |
| Companion on / off | **B** |
| Photo mode | **P** |
| Demo mode (the AI plays and the camera orbits) | **F3** |
| Developer panel (in game only) | **F2** |
| Zoom | Mouse wheel |
| Keyboard movement (optional) | **W A S D**, relative to the camera. Turn on *WASD movement* in Settings → Gameplay first. |

**Mouse actions in the world**
- Pick up an item: left-click its label or the item itself and the hero walks there. Gold, health orbs (only while
  you are hurt) and potion flasks (up to the 8-potion cap) are collected by walking over them. Waypoints are
  discovered by walking up to them.
- Talk to a townsperson or use the stash chest, a waypoint stone, the rift obelisk, a shrine, a chest, a portal or a
  cracked wall: left-click it and the hero walks there and uses it. Hovering outlines the object and shows its name.
- Barrels, crates, urns, bone piles, fences and the cracked walls that hide secret rooms in the catacombs break when
  you hit them with attacks. A cracked wall takes two hits.

**Dialogue.** Click the text box to continue. The options are *Talk*, *Quest: …* (accept a quest or ask about it
again), *Report: …* (hand a quest in), the NPC's services (*Trade*, *Gamble*, *Blacksmith*, *Heal*) and *Farewell*.

**Inventory.** Drag items between the bag and the paper doll, or right-click to equip / unequip. Drag an item outside
the panel to drop it on the ground. Ctrl-click (or Shift-click) moves an item between the bag and the stash. Hold
Shift over an item to compare it side by side with what you are wearing. A green ▲ on a ground label or bag icon
marks an upgrade over your worn item by item power. The tooltip shows the real change to your damage, armour and life.
At the merchant, right-click or drag a bag item onto the stall to sell it. At the blacksmith, right-click or drag
it onto the forge.

**Intro.** Esc, Space, Enter or a click skips it. **Ending.** Esc skips each part (narration, credits). A click also
skips the credits.

**Photo mode (P).** W A S D or the arrow keys fly, Q / E go down / up, and Shift flies faster. Hold a mouse button
and drag to look; the wheel sets the fly speed. Auto focus is on when you enter: the focus follows the hero while he
is near the middle of the frame, and the ground at the screen centre otherwise. `[` `]` set the focus distance by
hand, F focuses on the screen centre, G turns auto focus back on, `-` and `=` change the blur, H hides the panel, and
P or Esc exits. The panel also has focus / aperture / fly-speed sliders, DOF on/off and *Focus hero*. The game is
frozen and the HUD hidden while it is open.

**Demo mode (F3).** H shows or hides the HUD. F3 or Esc gives you control back.

## The game

### Journey

1. **The Grey Fields.** A new hero arrives at the gate of Emberwatch just as the first-minute ghoul horde comes
   out of the ash. The gate stays shut while the dead are on you. Beyond it are farms, the Marrow farmhouse, a
   graveyard, the reaper **Harrowgast** in the east field (a mini-boss), the Fields Road and Graveyard waypoints,
   and the chapel in the north.
2. **Emberwatch.** The hub town, reached through the gate (see below).
3. **The Bell Tower.** Enter by the chapel's tower door. Boss: **the Bell Warden**. Until he falls, the catacomb
   stairs stay sealed and a toast tells you why.
4. **The Drowned Catacombs.** Three seeded levels. Each level has two secret rooms behind cracked walls. On level 2
   there is a waypoint, and **the Silt Abbot** (mini-boss) holds the key to the deep stair. Level 3 ends in the
   cistern arena. Boss: **the Mother of the Drowned**, who floods the arena.
5. **The Burning Hollow.** After the Mother dies a passage opens. Two seeded lava-cave levels follow, with a
   waypoint on level 1. **Slagjaw** (mini-boss) guards the throne gate on level 2.
6. **The Ash Throne.** Final boss: **Varkhul, the Ash King**. His floor breaks away in phase 2 and the lava rises
   in phase 3.
7. The **ending** has narration, credits and a card with your stats. Afterwards you are back in Emberwatch with the
   next difficulty tier unlocked, and you can keep playing.

The dungeon levels are generated from the seed, so the same seed always builds the same layout.

**Bosses.** Each boss has an intro and a boss bar with phase ticks. Its attacks are telegraphed and timed to the
animation, and a dodge roll passes through them. Every phase brings new attacks, a banner and another music layer,
plus adds. A boss dies in slow motion and bursts into loot. If you die, the boss resets to the top of its current
phase. A story boss only fights while you are in its arena. Mini-bosses stay dead once slain.

**Death.** The ash takes 10 % of the gold you carry and your gear loses durability. Choose *Rise at checkpoint* (the
last waypoint or area entry) or *Return to town*.

### Emberwatch (town services)

- **Aldric Venn, blacksmith.** *Salvage* turns items into scrap, dust and embers; bulk buttons salvage every common,
  magic or rare item and never touch ▲ upgrades. *Repair* fixes one item or everything for gold. *Temper* rerolls
  one chosen affix of a magic, rare or legendary item for gold and materials.
- **Mirela Sorn, merchant and gambler.** *Wares*: health potions (+1 to the belt, up to 8), town portal scrolls
  (you start with 3) and a small rotating stock. You sell by right-click or drag. *Buy-back*: your recently sold
  items. *Gamble*: pick a slot and pay, and an unknown item is revealed.
- **Sister Oda, healer.** Restores life, refills the potion belt (the first refill is free) and resets your talents
  for gold. She gives main quests 2–6.
- **Captain Bram Holt** at the gate gives the first main quest. **Tobin**, **Old Hesk** and Aldric each give a side
  quest. **Lys** lives in the town too, and **Wren** joins once you rescue her. Every townsperson speaks in subtitled
  dialogue with a live portrait.
- **Stash chest.** Shared by all your heroes, with several tabs.
- **Waypoint stone.** Travel to every waypoint you have found. Its panel also has the difficulty selector.
- **Rift obelisk (violet).** Opens a rift.

### World

- Waypoints and a town portal that works both ways: it takes you back to the exact spot you left.
- Breakable props with physics debris. Normal, ornate and cursed chests; a cursed chest springs an ambush first.
- Shrines with timed blessings: Grey Wind (speed), Red Bell (damage), Tithe (gold and magic find), Last Watch
  (invulnerable), Kindling (cooldowns and resource).
- Weather in the Grey Fields cycles between ash fall, rain and thunderstorms with lightning.
- Health orbs and potion flasks drop from enemies. Kills within 2.5 s of each other build a kill streak that pays
  bonus XP.

### Quests

There are six main quests, from *Ash at the Gate* to *The Ash King*, and three side quests: *Lost in the Grey*
(find Wren in the Marrow farmhouse), *The Weeping Shrine* (survive three waves in the graveyard) and *A Name in Ash*
(slay the rare elite Morrow Grimtallow). The tracker under the minimap shows the current objective. The minimap, the
Tab map, an ember marker in the world and a chevron at your feet all point to it. J opens the quest log. Townsfolk
marked **!** have work for you; those marked **?** want your report.

### Difficulty

| Tier | Unlocks with |
|---|---|
| Normal | always |
| Nightmare | slay the Bell Warden, reach level 10, or wear gear of item power 90 |
| Torment I | slay the Mother of the Drowned and reach level 18 (or item power 230) |
| Torment II | Torment I, then level 24 (or item power 330) |
| Torment III | Torment II, then level 28 (or item power 420) |

You pick the tier at the waypoint stone, in the quest log or in the pause menu. Higher tiers give monsters more life
and damage, and give you more magic find, item level, gold and XP. Each tier shows the item power it is tuned for
next to yours, so better gear leads to a harder tier and better loot. The level cap is 30.

### Rifts (endgame)

The obelisk in Emberwatch opens a random seeded dungeon in one of three tilesets (Drowned Crypt, Bone Choir,
Obsidian Abyss). Its level is your level, plus a bonus on higher difficulty tiers. You get a 10:00 timer and a
progress bar that fills with kills; champions, rares and mini-bosses count more. At 100 % the rift guardian appears:
the Ninefold Maw, the Grieving Colossus or the Ashen Hierophant. Slay it for a loot explosion and a portal home. If
the timer runs out, the rift collapses and throws you out.

### Companion and demo

**B** calls a companion: a second hero of another class (named, with its own life bar) who fights at your side,
catches up when left behind, gets back up after falling and never takes your loot. The setting is remembered between
sessions. **F3** starts demo mode: an AI plays your hero (it finds packs, uses your skills, dodges, drinks potions and
loots) while the camera flies slow orbits for trailer footage.

### Atmosphere and audio

Every area has its own palette, fog, colour grading, bloom, ambient particles and lighting:
- Emberwatch and the Grey Fields: a cold grey-ash night with firelight.
- The bell tower: moonlit violet stone.
- The catacombs: teal-green wet stone with candle niches.
- The Hollow: ember-red haze and lava.
- The Ash Throne: a burning sky.
- The rifts: a violet void.

The hero carries a light. Torches, braziers, candles and spells light the scene in real time and cast shadows.

All sound is synthesized at runtime:
- a procedural score for each area that grows with the size of the fight and steps up through the boss phases;
- ambience beds: wind and crows, campfire, drips, cistern water, rumbling lava, rift whispers, rain and thunder;
- footsteps on stone, grass, dirt, water and ash;
- a sound for every skill, hit, monster family and death style;
- loot sounds by rarity, and UI, NPC and boss sounds.

## The three classes

Each class has nine skills that unlock between levels 1 and 20. A new skill goes into the first free bar slot, and
K places any unlocked skill in any slot. Talents (N) change how skills behave; you get one point per level from
level 2. Some legendary items change a skill.

| Class | Resource | Plays like | Skills (unlock level) |
|---|---|---|---|
| **Ironclad** | Rage: builds when you hit and get hit, fades out of combat | armoured juggernaut with shield and steel, wades in | Sunder 1 · Bulwark Rush 2 · Iron Cyclone 4 (hold) · Skyfall 6 · Iron Roar 8 · Earthsplitter 11 · Chain Hook 14 · Anvil Drop 17 · Wrath of Iron 20 |
| **Hexweaver** | Mana: regenerates all the time | glass cannon: fire, frost and lightning from range; Rime Burst and Veil Step to escape | Cinder Bolt 1 · Rime Burst 2 · Arc Lash 4 · Veil Step 6 · Pyre Line 8 · Ember Comet 11 · Shardstorm 14 · Stormcall 17 · Heaven's Break 20 |
| **Gravecaller** | Essence: gained from kills near you, never fades | general of the dead: raises skeletons from corpses, explodes the dead, curses the living | Bone Shards 1 · Bonewake 1 (needs a corpse) · Carrion Blast 4 · Marrow Lance 6 · Wilting Curse 8 · Ossuary Shell 11 · Barrow Golem 14 · Dread Wail 17 · Pale Legion 20 |

Elements and status effects:
- Fire burns, and fire kills crumble to ash.
- Frost chills and then freezes, and frozen kills shatter.
- Lightning shocks: the target takes 25 % more damage.
- Shadow weakens.

The Gravecaller's skeletons (up to 8) and golem follow in formation, step out of your way, fight whatever is near
you, and come with you to the next area and the next session. A key pressed during a cast is remembered for a moment,
and a dodge roll cancels a wind-up that has not landed yet.

## Settings

- **Graphics.** Quality preset, Show FPS, Screen shake, Brightness (60–160 %, lifts dark scenes such as rifts and
  the Hollow) and Render scale (50–100 % of the preset's resolution, for weak GPUs). All of these apply without a
  reload. The presets:

  | | Low | Medium | High |
  |---|---|---|---|
  | Pixel ratio | 1×, at 85 % render scale | up to 1.5× | up to 2× |
  | Antialiasing | none | MSAA 4× | MSAA 4× |
  | Sun shadow map | 1024 | 2048 | 4096 |
  | Bloom, film grain, depth of field | off | on | on |
  | Dynamic lights | 4 | 8 | 12 |
  | Shadow-casting point lights | 0 | 1 | 3 |
  | Particles and grass | fewer | more | the most |

- **Audio.** Volume for Master, Music, Effects, Ambience and Interface.
- **Gameplay.** WASD movement, damage numbers, loot filter.
- **Controls.** Rebinding for every action, plus a reset button.

Settings are stored separately from saves (localStorage `ashfall.settings`).

## Developer tools

- **F2, developer panel** (in game). Shows fps and a graph, and has quality, teleport (every area and waypoint), god
  mode and set level. It also has sections for Combat, Monsters (spawn packs, kill all), Skills, Talents,
  Hexweaver, Gravecaller, Loot, Inventory, Equipment, Economy, NPCs, Quests, Difficulty, Bosses, Rift, World
  (chests, shrines, weather, portal, waypoints), Modes, HUD, Audio and FX.
- **F3, demo mode**, and **P, photo mode** (see Controls).
- **URL parameters** for testing and recording, for example
  `http://localhost:8000/?autostart=1&nointro=1&cls=ironclad&seed=1234&quality=medium`:

  | Parameter | Effect |
  |---|---|
  | `autostart=1` | skip the title and start a new character right away |
  | `nointro=1` | skip the narrated intro |
  | `cls=ironclad\|hexweaver\|gravecaller` | class for `autostart` |
  | `name=…` | hero name for `autostart` |
  | `seed=…` | world / dungeon seed (default `1337`) |
  | `quality=low\|medium\|high` | preset for this session (not saved) |
  | `area=greyfields\|town\|belltower\|catacombs\|hollow\|ashthrone` | start area (title backdrop and `autostart`) |
  | `level=n` | floor of a multi-level area (catacombs 1–3, hollow 1–2) |
  | `nomonsters=1` | an empty world (no spawns) |
  | `weather=ash\|rain\|storm` | force the Grey Fields weather (no cycle) |

  Diagnostic switches used by the tests: `envkit=0` (procedural props instead of the GLB kits), `cutout=0` (no
  occluder dissolve), `warmup=0` / `hexwarm=0` / `invwarm=0` (skip shader warm-ups), `fxgallery=1`, `mondebris=fx`.
- **Console** (`ASHFALL.debug`):
  - travel and setup: `teleport('catacombs', {level: 3})`, `teleport({x, z})`, `god(true)`, `setLevel(20)`,
    `setQuality('high')`, `give({slot: 'weapon', rarity: 'legendary'})` (generates the item into the bag)
  - inspection: `fps()` (fps, CPU ms, draw calls), `audio()`, `info()`
  - fights: `spawnPack('mixed', 150)`, `killAll()`, `boss('varkhul')`, `guardian('ninefoldMaw')`, `startRift()`
  - quests and progress: `quest(id, state)`, `quests()`, `flag(k, v)`, `difficulty('nightmare')`, `unlockAll()`,
    `ending()`
  - other systems: `talkTo('oda')`, `demo()`, `companion()`, `worldsys.weather('storm')`,
    plus `catacombs.*` and `hollow.*` while those areas are loaded.

## Tests (dev only)

The tests need Node 22 (`export PATH=~/.nvm/versions/node/v22.21.1/bin:$PATH`), and Playwright is installed in
`tools/`. Run everything from `tools/`. Every browser test drives real headless Chrome with the GPU and fails on any
console error. Screenshots and JSON reports go to `tools/test/out/<test>/`.

```sh
cd tools
node test/acceptance.mjs           # FINAL ACCEPTANCE (Brief #119, items 1-10): 3 classes x 30-pack with >= 4 skills,
                                   # 150 monsters > 30 fps, legendary drop changes a skill, equip changes the model,
                                   # 3 bosses with phases, salvage/sell/buy/gamble, portal + waypoints, rift + guardian,
                                   # save survives reload, Low/Medium/High + sound. Report: out/acceptance/report.json
                                   #   --only 1,2,5   --quick (fights only the Bell Warden)   --own   --jobs n
node test/smoke.mjs                # boot, title, gameplay in Low/Medium/High, movement, dodge, UI, rebinding, save, fps
node test/smoke.mjs --quick        # Medium only
node test/pass2.mjs                # combat: first horde by real mouse input, 30-pack with >= 4 skills, every skill, input
                                   # paths (Shift+LMB, buffering, dodge cancel), death mid-channel, 150/300 monsters
node test/pass3.mjs                # loot loop: drops, labels, pickup, drag to paper doll, model change, legendary, filter
node test/pass4.mjs                # classes: creation, level 1->20 unlocks, horde, every skill/mod/talent, 30-pack per class
node test/journey.mjs              # full playthrough on the real areas: horde -> town -> bell tower -> catacombs -> cistern
                                   # -> hollow -> Slagjaw -> Ash Throne -> Varkhul -> ending -> town
                                   #   --from <stage> --to <stage> --cls <class>  (stages: start town chapel warden portal
                                   #   cat1 cat2 cat3 mother hollow1 hollow2 throne ending)
node test/townflow.mjs             # town by real clicks: economy, stash, difficulty, quests, portal + waypoints, rift,
                                   # demo, companion, death, reload -> Continue   (--only econ,rift,...  --cls=  --quality=)
node test/audio-tour.mjs           # music + ambience per area, footsteps, fight intensity, boss phases, 0 unknown sound ids
node test/audio-check.mjs          # every sound id rendered, stress, suspend/resume, offline music renders
node test/integration.mjs          # items API, loading-screen tips, equip visuals, env-kit instancing
node --test test/unit/             # item generation, loot tables, names, blacksmith, data modules (Node only)
```

Per-system checks:

```sh
node test/town/town.mjs            # Emberwatch NPCs, dialogue, services, stash, gate, death -> town
node test/economy/economy.mjs      # merchant / blacksmith / gambling / healer
node test/worldsys/check.mjs       # destructibles, chests, shrines, waypoints, portal, weather
node test/catacombs/check.mjs      # determinism, reachability, hidden rooms, Silt Abbot, cistern arena, stairs
node test/catacombs/gen_unit.mjs   # dungeon generator (Node only)
node test/hollow/flow.mjs          # chapel lock -> bell tower -> back; Slagjaw -> gate -> Ash Throne
node test/bosses/bosses.mjs        # boss intro, bar, music, phases, respawn reset, slow-mo death, loot, guardian
node test/bosses/defeat.mjs bellWarden   # a bot fights a boss at the area level (bellWarden | motherDrowned | varkhul)
node test/progression/all.mjs      # quests, side quests, difficulty tiers, ending, quest UI
node test/rift/rift.mjs            # rift run: obelisk -> timer -> progress -> guardian -> loot -> portal home
node test/modes/modes.mjs          # demo mode, companion, photo mode
node test/atmo/gallery.mjs         # every area at Low / Medium / High: screenshots, luminance, draw calls
node test/atmo/perf150.mjs         # 150 monsters in the Grey Fields, catacombs, hollow and a storm (fps, calls, CPU)
node test/hud-check.mjs            # every HUD state at 1600x900 and 1280x720
node test/balance/sim.mjs          # loot economy vs monster curves (Node only)
node test/view-asset.mjs assets/models/hero_ironclad.glb --cells "Idle@0,Run@0.5"   # GLB contact sheet
```

## Project structure

```
index.html            entry point (import map, #game canvas, #overlay2d canvas, #ui DOM layer)
start.sh              single start command
src/main.js           boot: creates systems, frame order, game flow, area registry, window.ASHFALL debug API
src/core/             G (global context), loop, events, input, rng, settings, save, assets, procedural textures,
                      quality presets, spatial hash, pool
src/render/           engine, camera rig, light pool, post-processing, occlusion cutout, fx/ (particles, ash, flames,
                      telegraphs, decals, beams, debris, damage numbers, mist)
src/world/            area manager, nav grid (A*, flow field), props (procedural + instanced env-kit GLB pieces),
                      terrain, spawns, areas/ (town, greyfields, belltower, catacombs, hollow, ashthrone, rift + kits),
                      dungeon/ (seeded rooms-and-corridors generator + kit dressing, shared by catacombs and rifts)
src/worldsys/         waypoints, town portal, interaction, destructibles, chests, shrines, weather
src/entities/         player + player model, monsters/ (instanced rendering, AI, elites, death styles)
src/combat/           damage, statuses, projectiles, telegraphs, health orbs, scaling
src/skills/           the 27 class skills, minions, skill bar input, skills panel
src/bosses/           Bell Warden, Mother of the Drowned, Varkhul, rift guardians (clip-timed moves, phases)
src/npcs/             Emberwatch townsfolk: rigs with idle animations, hover names, click -> walk -> dialogue
src/quests/           quests (main + side), markers, world quest objects
src/rift/, src/modes/ rifts; demo mode + companion (shared bot brain)
src/loot/, src/items/, src/inventory/   drops, ground loot, item generation, bag / paper doll / stash
src/game/             stats, progression, talents, potions, economy, difficulty, kill streaks, feel
src/ui/               title, intro, creation, loading, settings, pause, HUD, dialogue, economy panels, quests, map,
                      photo mode, ending, developer panel
src/audio/            synthesized audio: sound recipes rendered by workers, mixer, procedural music, ambience, hooks
src/data/             classes, talents, items, difficulty, economy, shrines, text (dialogue, quests, lore, tips, ending)
assets/               generated GLB models: heroes, equipment, monster / boss / NPC rigs, environment kits
vendor/three/         three.js r186
tools/                dev only, never loaded by the game: Playwright tests (tools/test), Blender scripts (tools/blender)
docs/                 BRIEF.md (spec), DESIGN.md, ARCHITECTURE.md (code contract), ASSETS.md, AUDIO.md,
                      contracts/ (per-pass interfaces), PASSLOG.md (what each pass built and verified)
```

## Status

The game was built in passes; `docs/PASSLOG.md` records what each pass built and verified, and `docs/REPORT.md` is the
final report (what was built, acceptance results, simplifications, known issues).
- Pass 1: engine, camera, lighting, post-processing, input, saves, settings, menus, movement, the Grey Fields and the
  synthesized audio.
- Pass 2: combat, 17 monster types (12 enemy types, 3 mini-bosses, 2 minion types) with AI, elites and death styles,
  the first-minute horde, the Ironclad and the HUD.
- Pass 3: loot, inventory, stash, talents, the Hexweaver and the Gravecaller.
- Pass 4: class balance and feel.
- Passes 5–9 (one compressed pass): Emberwatch with NPCs and dialogue, the economy, the world systems (waypoints,
  portals, destructibles, chests, shrines, weather), the bell tower, the catacombs, the Burning Hollow and the Ash
  Throne with three bosses and three mini-bosses, quests and difficulty tiers, rifts, demo mode and the companion,
  the ending, and the atmosphere, audio and performance pass.

All code, models, textures, music and text are original and were made for this project.

---

## 📚 Konzepte & Dokumentation (Singleplayer & Multiplayer)

Im Verzeichnis [`documents/`](file:///f:/Emberwild/documents/) sind alle weiterführenden Spieldesign- und Architekturkonzepte strukturiert hinterlegt:

### 📂 [`documents/singleplayer/`](file:///f:/Emberwild/documents/singleplayer/) — Kern-Architektur & Singleplayer
- **`01_ARCHITEKTUR_ANALYSE.md`**: Codebase-Audit, Three.js-Rendering, ECS/Entity-System, Game-Loop.
- **`02_ERWEITERBARKEIT_KERNBEREICHE.md`**: Modulare Schnittstellen für Combat, Skills, Quests, Loot und Audio.
- **`03_FEATURE_UND_MECHANIK_VORSCHLAEGE.md`**: Nekromantie, Aschekrieger, Resonanzen, Crafting & Zucht.
- **`04_KONZEPT_FUSION_ASHFALL_UND_LIVING_KINGDOM.md`**: Die Krone (Siedlungsbau), 12 Schreine, Reiten & AI-Krisen-Direktor.
- **`05_ASSET_INTEGRATION_UND_PIPELINE.md`**: Pipeline für Quaternius Farm- & Wildtiere, Synty-Rüstungen und Icons.

### 🌐 [`documents/multiplayer/`](file:///f:/Emberwild/documents/multiplayer/) — MMO, Territorien & Welten-Architektur
- **`00_UEBERSICHT_UND_MASTERPLAN.md`**: Gesamtübersicht, Kernphilosophie (Solo vs. Clan), Makro-zu-Mikro-Schleife.
- **`01_WELTKARTE_UND_ZONEN_ARCHITEKTUR.md`**: Azgaar-Pipeline, Kontinental-Raster, physische Reiserouten, 2.5D-Zonenwechsel.
- **`02_GILDEN_CLANS_UND_TERRITORIEN.md`**: Bünde der Flamme, Ränge, Gilden-Schatzkammer, Bannsteine, der Friedliche Solo-Weg.
- **`03_DIPLOMATIE_HANDEL_UND_UNTERSTUETZUNG.md`**: Friedenspakte, Allianzen, Flammen-Portale, Handelskarawanen & Basar.
- **`04_KAMPF_BELAGERUNGEN_UND_GVG.md`**: Dreistufige Schrein-Belagerungen, Kriegsfenster (kein Offline-Raiding), PvP-Karma.
- **`05_SERVER_EVENTS_UND_WELTBOSSE.md`**: Weltereignisse: The Great Cinderfall, Titan Ignis, Konklave der Ersten Flamme.
- **`06_PERFORMANZ_NETZWERK_UND_CODE_STRUKTUR.md`**: Authoritativer Server-Cluster (20 Hz), Prediction & Interpolation, Sharding, 60 FPS.
- **`07_LEVELDESIGN_GENERIERUNG_UND_DEV_EDITOR.md`**: Deterministisch-hybride Generierung, On-Demand Lifecycle, In-Game Dev-Map-Editor.
- **`08_ENTSCHEIDUNGSFRAGEN_UND_WEICHENSTELLUNGEN.md`**: Strategische Weichenstellungen: Welttopologie, Servermodell, Territoriumskosten, PvP-Regeln & Roadmap.

