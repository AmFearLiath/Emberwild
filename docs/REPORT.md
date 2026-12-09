# ASHFALL — final report (Brief #120)

Date: 26 October 2026. Start: `./start.sh`, then open http://localhost:8000 in Chrome. Details are in `README.md`;
what each pass built and checked is in `docs/PASSLOG.md`.

## What was built

An original 3D isometric dark-fantasy loot ARPG that runs in the browser. It uses three.js r186 (vendored), plain ES
modules, no bundler and no network requests at runtime. All models were built and animated with Blender Python
scripts. All audio (music, ambience, sound effects) is synthesized at runtime with Web Audio. All names, lore, items
and UI are invented for this project.

- **World:**
  - **Emberwatch**, the town, with 8 named townsfolk, dialogue, a stash, a waypoint and the rift obelisk.
  - **The Grey Fields**, with the first-minute horde of 36 ghouls, weather (rain and lightning storms), the
    graveyard and the chapel.
  - **The bell tower**, with the boss Bell Warden.
  - **The Drowned Catacombs**: 3 seeded levels plus the cistern, with the mini-boss Silt Abbot and the boss Mother
    of the Drowned.
  - **The Burning Hollow**: 2 seeded lava levels with the mini-boss Slagjaw.
  - **The Ash Throne**, with the final boss Varkhul, the Ash King.
  - **Ending:** a narrated in-engine flight, credits, a stats card, then back to town.
  - **Systems:** waypoints, a town portal (T and scrolls) that returns to the exact spot, destructibles, normal,
    ornate and cursed chests, cracked-wall hidden rooms, and 4 shrine types.
- **Classes:** Ironclad (Rage), Hexweaver (Mana) and Gravecaller (Essence, with minions). Each has skinned hero
  models, 9 skills unlocked from level 1 to 20, a 6-slot skill bar, an 18-node talent tree in 3 branches, and
  behaviour-changing skill mods. Equipped gear shows on the hero model.
- **Combat:**
  - Movement and attacks: click-to-move or WASD, hold to attack, a dodge roll with invulnerability frames, potions
    with a cooldown, and health orbs.
  - Status effects: stun, slow, freeze, fear, knockback, burn, chill, shock and weaken.
  - Feedback: hit-stop, screen shake, damage numbers, and death styles (corpse, explode, ash, shatter).
  - Kill-streak bonus XP, a death screen with a 10 % gold loss, and return to town.
- **Monsters:** 17 types: 12 enemy types in area variants, 3 mini-bosses and 2 minion types. They use group AI that
  surrounds, keeps distance and flees, with telegraphed attacks. Champion and rare elite packs have 8 affixes and
  generated names. Rendering: one multi-draw call per pass for all monsters, so 150 monsters on screen run at 60 fps
  on Medium.
- **Bosses:** 3 story bosses with 3 phases each, an intro, a banner and a boss bar, and dynamic music layers. Arena
  changes: Bell Warden stun rings, ghoul waves and falling debris. Mother of the Drowned's undertow pull and floods.
  Varkhul's floor break, rising lava, geysers and ash storm. Guaranteed legendary loot explosion.
- **Loot:**
  - 5 rarities, 82 item bases in 19 item types and 64 affixes with visible ranges.
  - 36 legendaries, each with a lore line. 25 have mods, and 17 of those mods change how a skill behaves. There are
    also 10 uniques.
  - 3D drops that arc and bounce, rarity beams, drop sounds, and a legendary slow-mo moment. Alt shows labels and Z
    switches the loot filter.
  - Tooltips compare against equipped gear, and green markers show upgrades.
- **Economy:**
  - Inventory and storage: a 10×6 bag with item sizes, 11 equipment slots and a stash shared by all heroes.
  - Merchant: buy, sell, buy-back and gambling with reveals.
  - Blacksmith: salvage into materials, repair, and rerolling one affix.
  - Healer: heal, potion refill and talent respec.
- **Progression:**
  - XP and levels, with a level-up effect.
  - 6 main and 3 side quests with a quest log and markers.
  - 5 difficulty tiers (Normal, Nightmare, Torment I–III). They unlock by story and level, or by gear power, and
    raise monster strength and loot.
  - Timed rifts (3 tilesets, progress bar, 3 guardians, loot).
- **Modes:** demo mode (F3, a bot plays with a flying camera), a companion bot (B), and photo mode (P: free camera,
  depth of field, HUD hidden).
- **Atmosphere:**
  - Per-area fog, colour grading and bloom.
  - A hero light, a pooled dynamic light system, and shadow-casting point lights on Medium and High.
  - Blood decals and corpses that stay, ash and embers.
- **UI and audio:**
  - HUD, minimap and Tab map, title screen, hero selection, intro, settings (graphics, audio, gameplay, rebindable
    controls, brightness, render scale), pause menu, and loading screens with lore and tips.
  - Music per area with fight intensity and boss layers, ambience per area, footsteps per surface, and sounds for
    every skill, monster and UI action.
- **Saves:** localStorage, saved every 30 s and on area change, level-up and boss kill. It stores several heroes and
  survives a page reload. Seeds are deterministic for dungeons, loot and stock.

## Acceptance tests (Brief #119)

Script: `cd tools && node test/acceptance.mjs`. It uses real headless Chrome with the GPU and real mouse and keyboard
input, and checks every item for 0 console errors. Evidence is in `tools/test/out/acceptance/`.

Final run on the finished build (26 Oct, 15:30): **ACCEPTANCE OK, all 10 tests passed (79/79 checks) in 5.9 min**.

| # | Test | Result | Evidence from the final run |
|---|---|---|---|
| 1 | Each class kills a 30-pack with ≥ 4 skills | PASS | Ironclad 16.1 s, 6 skills did damage. Hexweaver 6.7 s, 5. Gravecaller 8.1 s, 4 (Bone Shards, Bonewake, Carrion Blast, Barrow Golem). 0 deaths |
| 2 | 150 monsters stay above 30 fps on Medium | PASS | 173–175 enemies on screen: 60.2 fps idle and 60.1 fps while fighting with real input. Worst frame 16.8 ms, 279–313 draw calls, 4.0–4.5 ms CPU |
| 3 | A legendary drops with beam and sound and visibly changes a skill | PASS | Anvilheart dropped from a real kill: beam, label, `loot_drop_legendary` sound, slow-mo down to 0.25×. Picked up by click and equipped by right-click. Anvil Drop cast by key drops 1 anvil before, 3 after |
| 4 | Equipping an item shows on the model | PASS | A rare chest from a kill was dragged onto the paper doll. The model shows `chest_a` (none before), armour 33 → 49, and the hero close-up changed 7.4 % in pixels |
| 5 | Bell Warden, Mother of the Drowned and Varkhul have working phases and can be defeated | PASS | Real arenas, a hero who can die (no god mode), all 3 phases each. Warden 58 s, Mother 70 s (floods in P2/P3), Varkhul 45 s (floor break and lava rise shrink the arena to 9.5 m, then 7.5 m). 0 hero deaths, legendary loot explosions, story flags set |
| 6 | Salvage, sell, buy and gamble work in town | PASS | Done through real clicks on the NPCs: buy (potions 4→5, scrolls 3→4, a stock item), sell (+33 gold), gamble (−720 gold, new item), salvage (scrap 0→2, dust 0→3), healer |
| 7 | Town portal and waypoints work both ways | PASS | Walked through the gate, found the Fields Road stone by walking up to it. Waypoint to Emberwatch and back lands 2.6 m from the stone. T portal (scrolls 4→3) out and back lands 0.00 m from the start |
| 8 | A rift starts, fills its bar, spawns the guardian and ends with loot | PASS | Obelisk → dialog → rift. Real kills fill the bar. At 100 % the guardian spawns and is killed with real mouse and skill keys (53 s). Loot explosion including a legendary, loot picked up by clicking, portal home to town |
| 9 | The save survives a reload | PASS | Page reload → Continue. Level, XP, gold, bag, stash, talents, quests, waypoints and flags restored, position 0.00 m off |
| 10 | Low, Medium and High render and sound still works afterwards | PASS | Switched in the Settings panel: 172 / 325 / 600 draw calls, mean luminance 0.18 / 0.25 / 0.25, 60 fps each. Same AudioContext still running, music and ambience audible, skill sound peaks at 0.85 |

**Intermittent failures I found and fixed.** I re-ran acceptance myself on an idle machine before signing off. Some
earlier runs failed #3, #7 and #8. I tracked each failure to its cause:
- **Real game bug:** the portal home in a rift could open between the hero and the guardian's loot. Walking to a drop
  beyond it sent the hero home, and the loot on the ground was lost. Walking past a portal toward something else no
  longer enters it, in rifts and for the town portal. Clicking it or walking straight onto it still does.
- **Test problems, all in `townflow.mjs`:**
  - A ghoul from the opening horde standing on the waypoint stone took the click, which is correct game behaviour.
  - A fragmented test-filled bag correctly answered "Inventory full".
  - A single scripted hit landed during the guardian's invulnerable roar.
  - Shielded elites were skipped too early, so rift progress stalled before 100 %.
- **Not reproduced:** one legendary label click missed under heavy parallel load (0 misses in 11 isolated reruns).

`docs/PASSLOG.md` ("Final verification") has the details.

**Other suites:**
- Re-run by me on the final build, after the portal fix: `journey.mjs` (one session from a new hero to the ending
  through every area and boss, 47/47), `townflow.mjs` (46/46) and `smoke.mjs --quick`. All have 0 console errors.
- Run by the workflow's final stage before the portal fix: smoke (all presets), pass2, pass3, pass4, integration,
  bosses, rift, unit tests (48/48), and a fresh-profile run (`./start.sh`, then title → New Game → intro → creation →
  play). All passed with 0 console errors and 0 external requests.

## What was simplified, and how

Nothing in the brief was dropped, and no feature exists only as a menu entry or label. The brief audit checked all
120 points. These parts are simpler than a commercial game:

- **Physics (#19, #71):** destructibles break into ballistic fragment debris, and ground drops follow a scripted arc,
  bounce and settle kept clear of walls by the nav grid. There is no rigid-body engine.
- **Lights and shadows (#23, #24):** a fixed pool of point lights (4/8/12 by preset). Shadow-casting point lights:
  none on Low, 1 (the hero's light) on Medium, 3 on High, reassigned each frame. Directional shadow maps are
  1024/2048/4096.
- **Models (#34, #56):** low-poly Blender-script models. Heroes are skinned. Monsters, NPCs and adds are rigid part
  rigs with baked animation clips, rendered with instancing. Bosses play their own GLB clips through an animation
  mixer.
- **Arena changes (#65, #66):** the Ash Throne floor breaks and lava rises tile by tile (radius 13.5 → 9.5 → 7.5 m). The
  Mother's flood is 3–4 deep-water discs that slow and deal frost damage over time, drained after 8 s, with no fluid
  simulation.
- **Bosses (#64–#66):** story bosses are leashed to their arena and immune from outside it, so they cannot be
  cheesed from range and cannot chase a revived hero.
- **Rifts (#91):** built with the seeded catacomb generator plus three rift tilesets. The 3 guardians are existing
  monster rigs scaled 2.4–2.6×, with mixed boss attacks and one phase change, not unique boss models.
- **Companion (#112):** uses the paired class's hero model with a reduced skill kit at about 0.6× the player's damage.
  It follows, regroups, teleports back from beyond 24 m, respawns after 10 s, and never picks up loot.
- **Demo mode (#110):** a bot drives virtual input; the camera flies eased orbits of 3 shot types.
- **Quests (#92, #93):** offered and turned in automatically when an NPC dialogue opens. The quest button mainly
  repeats the briefing and tracks the quest.
- **Weather (#26):** rain and storms run only in the Grey Fields. The other areas have their own particles and
  ambience.
- **Ending (#97):** narration over in-engine spline camera flights, with no pre-rendered cinematic.
- **Resource builders (#42):** Sunder and Bone Shards have no cost and no cooldown. Every other skill has a cost
  and/or a cooldown.
- **Gear and difficulty (#90, #115):** a tier unlocks by story and level, or when equipped gear power reaches the
  tier's recommended power. Only the Nightmare threshold was balance-checked in play.
- **Camera look-ahead (#21):** works only while the hero moves, so click targets don't slide during stationary
  fights.
- **Naming:** the brief's example monster "Hollow Knights" became the **Hollowsworn Knight**, because the original name
  is the title of an existing game. Every other name is invented.

## Known issues

- **Boss framing:** when fighting from the arena rim, a boss's head can sit behind the boss bar. After a kill from the
  rim, the death camera hides the hero under the HUD for about 4 s.
- **Varkhul:** reads as a dark silhouette against the fire glow in phase 3.
- **Banners:** small rift banners can overlap nameplates or loot labels near the top of the screen.
- **Ground loot:** leaving an area clears any loot still on the ground (the ending itself collects it into the bag or
  stash).
- **Closing mid-ending:** closing the tab during the ending resumes in the Grey Fields or Emberwatch instead of the
  Ash Throne. Flags and quests are kept.
- **Torment I–III:** not balance-tested in a full playthrough. Casters need potions in boss fights.
- **Tests under load:** some test bots are timing-sensitive when the machine is heavily loaded. These are test
  flakes, not game bugs.
