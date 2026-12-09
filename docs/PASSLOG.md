# Pass log

Each pass appends: date, what was built, verification done (screenshots in tools/test/out/<pass>/), known issues.


## Audio (Brief #8, #105–#109) — 2026-10-25
- Built `src/audio/`: pure-JS DSP + instrument library, 392-id synthesized catalogue (UI, player, steps, hits, deaths,
  all 27 skills, statuses, 12 monster types, elites, telegraphs, 3 mini-bosses, 3 bosses + rift guardians, loot by
  rarity, world, streaks, stingers, rifts, music instruments, ambience one-shots), rendered by module workers at boot
  (~0.8 s, ~46 MB; boss/area sets lazy + evicted), mixer (buses → glue comp → limiter → soft clip), voice caps +
  priority stealing + min intervals + crowd stacking, virtualized loops, positional attenuation/pan, procedural
  music (9 themes, intensity layers, boss phases, shared title/ending motif), live ambience beds + events, event hooks.
- Verified: `cd tools && node test/audio-check.mjs` → 26/26 (every id/variation valid; 500 plays + 30 loops: running,
  voices ≤ 48, loops ≤ 16, peak 0.87; mute/unmute, suspend → click → resume, context never recreated; hooks; music
  layering). ffmpeg ebur128/aspectralstats measurements in docs/AUDIO.md §6. Lab: tools/audio-lab.html.
- Not yet integrated into main.js (stub still active) — see docs/AUDIO.md §2 for the three lines.

## Pass 1 — movement + camera + one area (Brief #117 pass 1) — 2026-10-25
- **Core** (`src/core`): G context, ordered loop (dt clamp, hit stop, slow-mo, pause, per-system ms, cpu
  update/render stats), event bus, rebindable action input (mouse held/pressed, wheel, ground picking, UI click
  blocking, Alt), sfc32 seeded RNG with fork(), persisted settings, save system (full §16 schema, multi-character,
  shared stash, autosave 30 s / area / level-up / unload), asset library (GLB cache + **asset index** so missing
  optional files never 404, procedural textures), runtime-switchable Low/Medium/High presets, spatial hash, pool,
  audio stub.
- **Render** (`src/render`): WebGLRenderer (ACES, sRGB, PCF soft shadows via radius — r186 removed PCFSoft), CameraRig
  (iso follow + cursor look-ahead, zoom 16–28, trauma shake, punch, eased keyframe/spline cinematics, free-fly
  photo cam), LightPool (fixed 4/8/12 point lights, 0/1/3 shadow casters, priority/distance selection, sticky slots,
  flicker, ttl, decay; moon shadow frustum follows the player with texel snapping), PostFX (sanitize → bokeh (photo)
  → bloom (off on Low) → grading (exposure/contrast/saturation/LGG/tint/vignette/grain) → output), G.fx facade:
  GPU ash/ember volume wrapping the camera, pooled instanced bursts (20 presets incl. HDR additive), procedural
  flames, telegraphs (circle/cone/line/ring, auto-fill), rings, budgeted decals, beams, debris physics, damage
  numbers, trails, hit flash, ground mist.
- **World**: area registry + deterministic load (loading screen, disposal, palette, placement, entrances, reuse of
  the title backdrop), NavGrid (0.5 m, exact EDT clearance, A* + string pulling, flow field, raycast, wall sliding),
  prop factory with per-chunk/per-material batching (25 procedural kinds, one-line GLB swap via `glbBuilder`),
  splat terrain (ash/grass/dirt/road with generated detail textures + normals), swaying grass, sky dome.
  **The Grey Fields v1**: ~250×255 m, south gate + palisade, torch/brazier-lit road to the chapel (nave, rose window,
  lit lancet windows, bell tower with bell + spire, apse, crypt stairs), two ruined farms (houses, barn, well, carts,
  haystacks, fenced fields, scarecrows), 11 dead-tree groves, walled graveyard (≈70 graves, 2 mausoleums), rocks,
  cliffs + thorns boundary, waypoint stones, named zones for later monster packs; moonlit blue-grey palette, fog,
  heavy ash, warm torch pools. 681 props, build ≈0.55 s, identical for the same seed.
- **Player**: click-to-move (A*), hold LMB to follow the cursor, optional camera-relative WASD, wall sliding, dodge roll
  (0.45 s, i-frames 0.35 s, cooldown 0.8 s), smooth turning, footstep cadence → `G.audio.footstep(surface)`, warm
  carried light (shadow-casting on Medium/High). PlayerModel loads `hero_<cls>.glb` (AnimationMixer state machine,
  cross-fades, socket attach/detach, starter gear from `equipment.glb`) with a procedural fallback hero.
- **UI**: theme + DOM helpers, panel manager with Esc stack, title screen over the live chapel scene with slow drift,
  narrator intro flight (skippable), character creation with rotating 3D preview, loading screen (tips/lore from
  `src/data/text/tips.js` incl. per-area lore), settings (preset, 5 bus volumes, WASD, damage numbers, fps, shake,
  full key rebinding), pause (resume / settings / save & quit), minimal HUD (globe + fps), dev panel F2 (fps graph,
  cpu/draw stats, quality, teleport, god, level, FX tests, extensible `G.dev` API), photo mode (P).
- **Verified** — `cd tools && node test/smoke.mjs` → ok (exit 0), screenshots + report.json in `tools/test/out/pass1/`:
  title + gameplay rendered in Low/Medium/High (mean luminance 0.16–0.19, Low not black), 3/3 click-to-move targets
  reached, hold-LMB 7.6 m, WASD forward dot 0.96 + strafe, dodge 5.3 m with i-frames, UI click moved 0 m, wheel zoom
  clamps 16–28, Esc pause stack, key rebinding (dodge → X works), runtime preset switch, photo mode, every FX type
  renders, save → reload → Continue, same seed ⇒ identical build / other seed differs, 0 console errors, 0 WebGL
  warnings, 0 external requests. fps (vsync) 60/60/60; CPU per frame (update+render) Low 0.73 ms, Medium 1.85 ms,
  High 1.99 ms; uncapped (no vsync) Low ≈520 fps, Medium ≈315 fps (3.2 ms), High ≈240 fps.
- Fixed along the way: NaN from `pow(<0)` in a shader blacked out the frame via bloom (guarded + sanitize pass);
  never-rendered point-shadow maps bound to shadow samplers (GL_INVALID_OPERATION → invisible geometry on High).
- Known issues / next: weather (rain + lightning) and destructibles come with later passes; the environment kit
  GLBs (`env_fields.glb`, `env_props.glb`) exist but are not swapped in yet (one line per kind in props.js);
  `tools/test/lib.mjs` serves `Cache-Control: no-store`, which makes Chrome intermittently report `net::ERR_ABORTED`
  on GLB fetches after a navigation (harmless, data arrives) — switching it to `no-cache` fixes it.

## Integration (pass 1) — 2026-10-25
Integration lead: made the parallel builds (core, audio, heroes/equipment, env kits, items/data) work together in the
running game.
- **Audio** (Brief #8, #105–#109): `G.audio` is the real synthesized AudioSystem (`audio.init()` at boot +
  `attachAudioHooks`; stub only as a fallback if init throws). The context unlocks on the first gesture and is never
  recreated. Title → title theme + ambience; Grey Fields → its music + wind/crows ambience (world.js + hooks); footsteps
  per splat surface (road = stone, grass, dirt, ash); dodge-roll sound; menu hover / click / confirm / tab / slider
  sounds for every panel via one delegated listener in `UIManager`; Settings volume sliders drive the buses; F2
  **Audio** section (live mixer state, music intensity slider, boss / storm / thunder / legendary test buttons).
- **Heroes + visible equipment** (Brief #34, #35): `PlayerModel.setEquipment(slot, visualId|null)` /
  `applyEquipment(equipment)` attach `equipment.glb` nodes to the socket bones (shoulders as `_L` + `_R` pairs); any
  helm hides the class headgear (also when it is a multi-primitive group, e.g. the Hexweaver cowl); the player mirrors
  `item:equipped` / `item:unequipped` events and shows the save character's equipment on load (empty → starter gear:
  Ironclad `wpn_sword1h_a` + `shield_a`, Hexweaver `wpn_staff_a`, Gravecaller `wpn_wand_a`). Run/Walk timescale from the
  GLB `speed_Run/Walk` extras, the Roll clip is stretched to the 0.45 s roll, shared GLB resources are never disposed.
  F2 **Equipment** section (per-slot pickers, starter / random set), `ASHFALL.debug.equip(slot, id)`. Checked in game
  close-ups: scale vs the chapel door, facing +Z, feet on the ground, idle / run / roll / full gear on all three classes.
- **Grey Fields on the environment kits** (Brief #13, #22): `EnvLibrary` + `PropKit.placePiece` (props.js) place
  `env_fields` / `env_props` / `env_town` pieces as **InstancedMesh per 32 m chunk × piece × material** (single ones as a
  plain Mesh, geometry shared with the GLB), footprint extras → nav grid, flames + lights at the pieces' anchors.
  `greyfieldsKit.js` swaps every procedural kind (trees a–f incl. a gibbet landmark, stumps, logs, rocks, crags,
  thorns, gravestones/crosses/mounds, graveyard walls + two iron gates, mausoleums, field fences, carts, wells,
  scarecrows, three farmhouse ruins + barn, haystacks, standing torches, braziers, banners, both waypoint stones,
  modelled chapel nave/tower/apse, catacomb stairwell, Emberwatch gatehouse + palisade) and adds kit-only dressing
  (~620 grass tufts and scrub, ~110 dead bushes, bones, hay bales, signposts, candle-lit wayside shrines, field walls).
  Rocks/crags tinted ×0.6 to sit in the moonlit palette, building keep-out zones keep trees out of open ruins, belltower
  and catacomb entrances come from the GLB `door` / `entry` anchors, a `wrenHouse` zone from farmhouse A's `inside`
  anchor. Each kind falls back to the procedural builder if its pieces are missing; `?envkit=0` forces the procedural
  look. 1615 placements (1263 instances, 697 meshes), ≈ 0.5 s build, identical per seed.
- **Data modules**: `G.items = itemsApi` (generate, rollDrops / rollChest / …, tooltips, elite names, tables); tips +
  per-area lore reach the loading screen; `lore.js` (138-word narrator text) imports in the browser.
- **Tests**: `tools/test/lib.mjs` now serves `no-cache` (spurious `ERR_ABORTED` gone). Smoke test gained audio
  assertions (title theme, area music + ambience, footstep surface, dodge + UI sounds, same running AudioContext with
  audible output after Low→High→Medium switches and a 120-sound burst, volume slider → bus) and starts its WASD / dodge
  checks on open ground. New `tools/test/integration.mjs` (items/loot in the browser, loading-screen text, equip events
  → visuals + headgear, all classes, env-kit instancing + anchored entrances, procedural fallback).
- **Verified** — `cd tools && node test/smoke.mjs` → ok (0 console errors, 0 WebGL warnings, 0 external requests,
  deterministic per seed, other seed differs); `node test/integration.mjs` → ok; `node test/audio-check.mjs` → 26/26;
  `node --test test/unit/` → 42/42; `node test/unit/browser.check.mjs` → 23 modules, 20 000 items, 0 errors.
  Screenshots: `tools/test/out/pass1/` (title / play / moving per preset, panels, photo, fx, continue, `integration_*`).
  **fps per preset** (headless Chrome, Apple GPU, 1600×900, vsync): Low 60 / Medium 60 / High 60 (title, idle and
  walking; worst frame 16.8 ms); CPU per frame (update + render) Low 2.7 ms, Medium 1.9 ms, High 3.7 ms; draw calls
  98 / 177 / 313; uncapped (no vsync) Low ≈ 543 fps, Medium ≈ 316 fps (3.2 ms), High ≈ 260 fps (3.9 ms).
- Known issues / next: `item.visual.tint` is not applied to the equipment meshes yet (model only); destructibles
  (`barrel`, `crate`, `urn_*`, `bone_pile`, `fence_wood`) and chests are not placed until their pass (static ones would
  read as fake); `crypt_entrance` is not placed (it would be a dead-end door); the gatehouse trigger loads `town` once
  that area is registered; rain + lightning visuals are still the atmosphere pass (the ambience already has
  `storm_on/off`, `thunder`); kit fences have few gaps, so field fences block more than the procedural ones; hay bales
  read as pale cylinders at distance; ornate weapon glow is strong in close-ups (artist intent); performance measured
  on this Mac only (no mid-range laptop available).

## Pass 1 — fix round 1 (QA r1) — 2026-10-25
- **Thin props block again** (major): `NavGrid.blockCircle/blockBox` rasterise small / thin shapes (r < 0.75 m, half
  extent < 0.5 m) conservatively (any of the four quadrant centres of a cell inside → blocked). All 65 field fences,
  scarecrows, signposts, standing torches, thin dead trees, gravestones and crosses now block; the grave mound got a
  footprint. Spawn → every zone / entrance / waypoint is still reachable (≤ 4 m).
- **Occluder see-through** (major, Brief #21): new `src/render/occlusion.js` (`G.occlusion`). Chapel, mausoleums,
  gatehouse + palisade, farm ruins, trees, cliffs, tall walls dissolve in a soft dithered circle around the hero when
  they are between him and the camera; geometry very close to the camera (the bell tower the camera slid into on the
  chapel's west side) dissolves entirely. Only in gameplay follow mode; shadows unaffected; `?cutout=0` turns it off.
  All 47 spots QA found fully hidden now show the hero (pixel diff hero on/off, control with the cutout off = hidden).
- High torch shadows: per-light `shadowNear` (torches 0.9 m) — the flame cup no longer casts a black hexagon.
- Waypoint stone: its light hung 0.5 m from the pale stone (bloom blow-out) → moved out/softened, rune glow calmer.
  Gatehouse sconce lights moved off the wall face for the same reason.
- Gatehouse top (Blender `kit_town.py`): flagstone walk, masonry parapet and stepped slate hip roofs with finials instead
  of pale flat caps and plain cubes; arch walk with masonry merlons. Farmhouse ruin A (`kit_fields.py`): no beam at chest
  height (beams lie flat or lean on walls), the flat beige roof quad became a charred thatch heap with its own
  footprint; ruin masonry tinted down at runtime. `docs/ASSETS.md` rows updated.
- Intro → creation: the camera holds the last intro pose during the fade (no flash of the empty follow view);
  narrator lines get a soft dark backdrop (readable over the pale tower).
- FX shaders (telegraph, ring, beam) are compiled at boot (`G.fx.warmup()`): first telegraph 137 → 4 ms, first beam
  139 → 5 ms (vsync off). Decal geometry is disposed on preset switches (no more +3 geometries per switch).
- Grey Fields look: carried light is a real ~5 m warm pool (screen mean +32 % on vs off, was +8 %); torches/braziers
  amber instead of magenta; moon / sky / grade lean teal-blue-grey instead of violet (no mauve ground).
- UI: Settings Done button stays right on every tab, opaque panel over a dim veil; F2 only in game (not over the title,
  intro, loading or character creation); walking into the locked gate / bell tower / catacomb stairs shows a short
  in-world toast + `ui_error` once per visit.
- **Verified**: `node test/qa/r1_fixcheck.mjs` → 15/15 pass, 0 console errors (screenshots
  `tools/test/out/qa-pass1-r1-fix/`); QA scripts `r1_probe_colliders` (0 fully-walkable fences / scarecrows / signposts /
  torches), `r1_walkthrough` (every probe blocked), `r1_introcut`, `r1_hitch3`, `r1_geoleak` (64 → 64), `r1_chapelwalk`;
  `node test/smoke.mjs` → ok (0 console errors / WebGL warnings / external requests, deterministic, 60 fps all presets,
  uncapped Low 549 / Medium 319 / High 261 fps); `node test/integration.mjs` → ok; `node test/audio-check.mjs` → 26/26;
  `node --test test/unit/` → 42/42. See-through cost (`r1_perfcmp.mjs`): ≈0 in open ground, ≈0.3 ms (Medium) / 0.5 ms
  (High) uncapped next to the chapel on this Mac.
- Known: the farm ruins keep the kit's chunky stacked-block masonry style (now darker); the see-through shows the
  chapel's empty interior where its roof is cut (no interior is modelled); preset switches still stall ~0.1 s once
  (all lit programs recompile for the new light count) — acceptable in a menu.

## Pass 1 — fix round 2 (QA r2) — 2026-10-25
- **Rebind trap** (major, Brief #41/#46/#102): a pending rebind no longer captures every mouse click. Mouse buttons
  bind only when pressed on the pending box itself (`captureNext(cb, {mouseTarget, onCancel})`; the second press of a
  double-click is ignored). Clicking Done, ×, a tab, the veil or another binding cancels the rebind, and the click does
  its normal job (one click switches to another binding). Esc cancels. The Controls tab has a hint line and a
  "Press key / click…" state. Conflicts **swap** instead of silently unbinding: `Settings.bind` hands the other action
  this action's old key(s) and returns them, and a "Swapped: Dodge roll moved to P" note plus highlighted boxes show it.
- Preset switch flicker: the rebuilt light pool carries every lit source's fade level over, so there is no dip frame
  (presented-frame luma steps straight from 57.5 to the Low level of 53, where it used to go 56.5 → 35).
- Pause keeps the click-to-move order (paused / photo only freeze it): the hero walks 4.5 m in the 0.8 s after Resume
  and reaches the goal (was 0.46 m).
- `PlayerModel.dispose()` disposes the cloned skeletons' bone textures and uncaches the mixer root. Over 9
  quit/continue/new-game cycles, textures stay at 34–35 (they used to grow by +5 per cycle) and geometries stay at 103
  once all three hero GLBs are cached. `player.setClass` is latest-call-wins: rapid class-card clicks no longer attach or
  leak a superseded model.
- A*: orders longer than ~30 m use a weighted heuristic (1.0–1.5), and the hot loop caches typed arrays. spawn →
  graveyard went from 8.2 ms to 0.2–0.4 ms (417 instead of 30 528 cells expanded), with paths at most ~3 % longer after
  string pulling and the same goals. Short orders stay optimal. `findPath({heuristicWeight})`, `nav.lastExpanded`.
- Grey Fields art (`kit_fields.py`, `env_fields.glb` rebuilt; only these two pieces changed):
  - farmhouse_ruin_b: a scorched floor (5-ring disc, low-contrast soot / scorched-earth blotches) replaces the pale
    beige patch. The wattle scraps are now charred daub with stakes, and there are charred plank ends and ash heaps.
    The coal bed is smaller, ringed by stones and has its own footprint (r 0.45), so the hero walks around it.
  - farmhouse_ruin_c (barn): the collapsed roof is overlapping charred shingles on laths instead of one flat sheet, and
    the rotten hay heap is lumpy and darker.
  - The small west ruin B now uses scale 1.0. At 0.8 its doorway and the gap by the chimney were narrower than the
    hero's path clearance, so its interior was sealed (this predates the round). Both ruin-B interiors are now fully
    reachable. ASSETS.md rows are updated.
- Title tagline: brighter text with a soft blurred smoke band behind it, readable over the moon glow on all presets.
- **Verified**: `node test/qa/r2_fixcheck.mjs` → 21/21 pass with 0 console errors (screenshots in
  `tools/test/out/qa-pass1-r2-fix/`). QA scripts: `r2_bindtrap` / `r2_bindtrap2` (all four cases keep Space / LMB,
  click-to-move works, even after a reload), `r2_frames` (no dip), `r2_cycles` (textures flat), `r2_perf_edge` (A* ≤ 0.6
  ms, hold-LMB 60 fps), `r2_settings` → 0 fails (its RMB step now right-clicks the pending box: a click elsewhere cancels
  by design; the conflict note now shows the swapped key instead of "—"). `r1_fixcheck` → ALL PASS.
  `node test/smoke.mjs` → ok: 0 console errors, 0 WebGL warnings, 0 external requests, deterministic, 60 fps on all
  presets, CPU Low 1.2 / Medium 2.7 / High 3.8 ms, uncapped Low 535 / Medium 309 / High 256 fps.
  `node test/integration.mjs` → ok. `node --test test/unit/` → 42/42.
- Known: from the gameplay camera's pitch, the Ironclad's round right pauldron reads like a second head beside the
  helmet (QA's crop_double; one model, confirmed). The ruin-B floor keeps the kit's faceted low-poly look under the
  warm hero light.

## Pass 2 — HUD / UI (Brief #41, #48, #54, #98–#100) — 2026-10-25
- **Bottom bar** (`src/ui/hud.js` + `src/ui/hud/`): original wrought-iron plate with ember filigree (CSS-pulsed glow
  layer), two caged globes — cracked glass, heavy riveted rings, talon claws, spiked crowns with a resource-tinted gem,
  iron arms into the plate. Animated liquid (two-wave surface, counter-rotating murky current, rising flecks/embers,
  caustic light, meniscus line, agitation on change, heal shimmer), lagging chip layer on sudden drops only, low-life
  throb + aura; life blood red, Rage molten ember, Mana sapphire, Essence spectral green; numbers on hover.
- **Skill bar**: LMB/RMB | 1–4 from `G.skills.barInfo()` (empty slots without it), radial cooldown sweep + seconds,
  ready flash, unaffordable dim/red tint, active/channel pulse, locked + unlock level, key labels from the live keybinds
  (mouse glyphs for LMB/RMB), tooltips (icon, name, cost, cooldown, key, description). Potion socket (count, Q label,
  refill veil + seconds, click = drink). Segmented XP bar (sheen, gain flash, level/xp tooltip). Buff/debuff row from
  `G.stats.buffs` + `player.status` with timers, remaining-time veil, expiry blink, tooltips.
- **Icons** (`src/ui/icons.js`): canvas emblem art for all 27 skills + potion/empty/locked + 21 status/shrine/buff glyphs
  (element-tinted medallion, bevelled gradient silhouettes, glow, vignette); cached per size; `iconURL` for DOM.
- **Banners**: kill streak centre-top (tiers Reaping 10 / Massacre 25 / Gravemaker 50 / Worldburner 100+; pop per kill,
  shake on tier-up, count-up, chain-window timer, bonus XP from `killstreak:end`); "Level Up" banner on
  `player:levelup`; CSS low-life vignette only as a fallback (FX's `lowHealth` owns it).
- **Nameplates** (`src/ui/nameplates.js`, one overlay layer, batched rects, culled, decluttered): elites (champion blue /
  rare yellow / mini-boss orange) name + affixes + ornate bar with chip; damaged normals thin bar; allies green;
  hovered enemy → corner brackets + name + bar, exposed as `G.ui.hover` (+ `actor.hovered`).
- **Boss bar** (`src/ui/bossBar.js`): horned housing + skull medallion, name/title, phase ticks + numeral, chip, molten
  sheen, hit flash, animated in/out; auto from `boss:intro/phase/killed`.
- **Minimap + Tab map** (`src/ui/minimap.js`, `src/ui/map.js`, `src/ui/hud/areaMap.js`): area drawn once from `G.nav` +
  splat (roads, grass, wall outlines; tiny specks suppressed), camera-aligned, fog of war (2 m cells, 22 m reveal) persisted
  as `character.explored[areaKey]` (run-length + base64, ~190 chars for the Grey Fields start), markers (hero arrow,
  waypoints, entrances incl. sealed, visible elites, allies, quest markers via `G.ui.map.setMarkers`, rim pointers off
  the minimap). Tab overlay: transparent over the running game, survey-frame diamond, labels decluttered, legend.
- **Verified** — `cd tools && node test/hud-check.mjs` → ok, 0 console errors (screenshots `tools/test/out/pass2-hud/`
  at 1600×900 + 1280×720: globes full/half/low/chip/hover, cooldown sweeps via a fake barInfo, tooltips, buffs, potion
  cooldown, streak live/tier/end-bonus, boss bar, nameplates + hover, minimap, Tab map, level-up, icon sheet, Hexweaver
  mana + Gravecaller essence globes); key label follows a rebinding; fog survives save → reload → Continue (0.091 →
  0.091). Real combat: 32 kills via `G.combat.damage` → "Massacre ×28" → "+94 bonus experience". **Cost with 150+
  damaged monsters + elites + boss bar: HUD update ≈ 0.40 ms + overlay ≈ 0.11 ms per frame** (60 fps); map build 18–29 ms
  once per area, Tab map draw ≈ 0.2 ms. `node test/integration.mjs` → ok. `node test/smoke.mjs` passes with
  `&nomonsters=1`; without it the pass-2 ghoul horde shoves the hero during its WASD / UI-click checks (not HUD related —
  clicking `#hud-globe` sets no move order, verified).
- Known: G.skills (stage 2) not present yet → the bar shows empty slots in normal play (demo: F2 → HUD → Demo skill bar);
  the Tab map fits the whole nav bounds, so a small explored patch is small on screen.

## Pass 2 — combat systems (Brief #27, #45, #49–#51, #54, #55, #88, #89, #115) — 2026-10-25
Combat builder (stage 1). Wired with one line in main.js (`installCombat(loop)`, `src/combat/install.js`).
- **G.combat** (`src/combat/index.js`): `damage(target, hit)` per ARCHITECTURE §6 — hero % modifiers (dmgPct, element %,
  area %, dmgVsElites, minion %), weaken/shock, crit rolled from `source.stats`, armor `armor/(armor+50·attackerLevel)`,
  resist, shield block (30 %), frontal block (`frontBlock`), absorb shields, difficulty on source-less enemy hits; flash,
  damage number, element × material impact bursts (`impact.js`; sounds via the audio hooks), knockback (manager /
  `applyKnockback` / built-in integrator), stagger, statuses, Rage/Essence gain, life on hit / steal, hit-stop + shake policy
  (crit 0.045 s, heavy 0.07, big kills 0.1, rate-limited 0.12 s; all tunables in `tuning.js`). Kill handling: manager kill
  (it emits `monster:killed`), XP, kill streak, Essence, orbs, lifeOnKill, onKill hooks. `heal`, `aoe` (circle/cone/line/
  ring), `after(s, fn)` (gameplay time), `weaponHit(caster, pct)`.
- **Statuses** (`status.js`): burn DoT (0.5 s ticks through damage, grouped numbers), chill meter → freeze 1.6 s at 100 %
  (+1 s thaw immunity), freeze, shock +25 %, weaken −30 %/+15 %, stun, slow, fear, stagger, knockback; boss/miniboss
  immunities; `canAct/moveMul/atkMul/feared/fearFrom` for AI, `get(actor,key)` view, `actor.frozen/statusTint`,
  `G.fx.statusFx` + `status_*` sounds; stale sets of pooled actors are dropped.
- **Projectiles** (`projectiles.js`): 640 pooled, one InstancedMesh per visual (arrow, fireball, cinderBolt, boneShard,
  iceShard, marrowLance, waterBolt, bile, crow, orb) + additive glow billboards, ≤ 6 budgeted LightPool lights for spells,
  light-weight trail presets, segment collision via `G.spatial.querySegment`, walls via `G.nav` (sampled 0.3 m), pierce,
  homing, splash, lobbed arcs, dodge i-frames fly through, onHit/onExpire. **Telegraphs** (logic + `G.fx.telegraph`
  progress, warn sounds, interrupt when the source dies / is stunned, follow), **ground effects** (fire/frost/poison/water/
  lava; `G.fx.groundPatch`, loops, lights, tick damage + statuses).
- **Scaling** (`scaling.js`): `monsterHp/monsterDmg` (include difficulty), `monsterArmor`, `monsterXp`, `RANK`,
  `ORB_CHANCE`; HP curve = weapon ilvl curve × class growth × gear ramp. `node test/combat/ttk.mjs`: Ironclad reference
  Sunder (160 %) kills a ghoul in 1.22–1.52 hits, a knight in 5.0–6.2, a mini-boss in 40–49 at levels 1–30 with generated
  level-appropriate gear; heroes survive ~35 (Ironclad) / 21 (Hexweaver) / 26 (Gravecaller) standard hits at every level.
- **Stats** (`src/game/stats.js`): pure `computeStats` (class base + growth, gear via `itemStats`, starter items for empty
  starter slots, talents, buffs, skill ranks, mods Set incl. legendaries) → all contract keys; recompute on equip / level /
  buff / talents; `addBuff/removeBuff`, `addMod/removeMod`; player resource API (`resource/resourceMax/resourceKind/spend/
  gain`), Rage decay after 3 s, Mana regen, Essence from kills within 12 m, life regen. Class base moveSpeed 5.0 = 6.2 m/s.
- **Progression** (XP from kills incl. level difference + difficulty + xpPct, level-up: full heal, `character.talentPoints`,
  recompute, light pillar + rings + sparkles + flash, cap 30, saved), **kill streak** (2.5 s chain, `killstreak` per kill,
  bonus XP `streak×2 %` on end → `killstreak:end`), **potions** (Q: 35 % instant + 25 % over 3 s, 6 s cooldown, 4 at start,
  max 8, `potion:drink`), **health orbs** (`orbs.js`: 10 % normal kills / more for elites, pooled glowing red orbs with a
  light, magnet 1.5 m when wounded, heal 20 %).
- **Player intake + death** (`playerState.js`, `src/ui/death.js`): hurt flash, `G.fx.screenFlash`, shake/punch, Hit flinch,
  low-health vignette (`G.fx.lowHealth`), thorns; death → state `dead`, Death clip, slow-mo, 10 % gold lost, "You have
  fallen" screen (Rise at checkpoint = last area entry or a waypoint within 4 m; Return to town only when `town` is
  registered), respawn with full life + 2 s protection, enemy projectiles/telegraphs cleared, monsters within 30 m de-aggro.
- **Generic legendary mods** (`mods.js`): killExplode, fifthHitShock, lightBurn, killChainLightning, critFreeze,
  lowLifeWard, dodgeFlameBurst, potionNova (params from `LEGENDARY_MODS`). Test dummies (`dummies.js`), debug hooks and the
  F2 **Combat** section (live stats, dummies, hurt/heal/XP/level/potion/orbs/equip random rare/kill me, mod toggles).
- **Verified** — `node test/combat/combat.mjs` → 63/63 (damage math exact to 1e-9, block rate 12.25 % vs 12 %, shock 1.25,
  weaken 1.15/0.70, chill 30/60/90 → frozen at the 4th, boss immunities, burn 40/40 dmg, arrow/pierce/homing/wall stop
  (0.08 m from the raycast hit)/dodge-through/lob splash, telegraph resolves at 1.017 s for delay 1.0 + stun interrupt +
  dodge, potion 36.6 % + HoT to 63.9 %, orb +20 %, orb drop rate 8.8–12.3 %, death screen + 1000 → 900 gold + respawn at
  checkpoint, level-up +26 life/+1 talent point, equip rare axe → dmg 3–6 → 17–41, all 8 mods, streak 14 → +28 % bonus,
  hit-stop rate limit, knockback 2.1 m, hit/status/telegraph/player sounds, 0 console errors); `node test/combat/
  monsters.mjs` → 12/12 (one `monster:killed` per kill, XP 120/120, frozen AI stands still, feared flees 3.9 m, shatter /
  ash styles, TTK on real ghouls 1.8 / knights 6.0 hits, ghoul pack hurts through armor, hero killed → respawn, de-aggro);
  `node test/combat/resources.mjs` → 11/11 (Rage +12 burst cap, +2 taken, decay 18 → 9, Mana 7.0/s, Essence +4.5 near / 0
  far, F2 section, 150 burning+chilled+shocked monsters + 210 projectiles: combat update 0.10–0.15 ms, 60 fps Medium).
  `node test/smoke.mjs` → ok on all presets (0 errors / GL warnings; the movement suite now runs with `&nomonsters=1`),
  `node test/integration.mjs` → ok. Screenshots: `tools/test/out/combat/` (hits_montage, statuses_ground, projectiles,
  projectile_gallery, telegraphs, ground_poison, health_orbs, death_screen, levelup, mods_explode_chain, monsters_fight,
  monsters_death, load_150_burning, dev_combat_section).
- Known: no player attack until stage-2 skills exist (combat API ready: `weaponHit`, `aoe`, `telegraph`, projectiles);
  the HUD and FX builders own the streak/level-up banners and vignette (combat only emits / calls them); dummies are a test
  tool (plain meshes, not instanced).

## Pass 2 — monsters (Brief #4, #25, #51–#53, #56–#63) — 2026-10-25
Monster systems builder: `src/entities/monsters/` (`types, render, ai, elites, manager, combatBridge, debug`), area
population `src/world/spawns.js`, tests `tools/test/monsters/`. Registered in main.js (`G.monsters`, ORDER.monsters).
- **Instanced part rigs** (`render.js`): every rig GLB is baked at load into per-part model-space TRS tables (30 fps, scale
  tracks kept: archer arrow, bloater belly, Harrowgast crows); one InstancedMesh per (rig, part) with doubling capacity;
  per instance clip + time + 0.15 s cross-fade (nlerp), Walk/Run rate = ground speed / `speed_*`; matrices composed straight
  into the instance buffer (partial uploads). Per-instance `instanceColor` (elite tint, frozen, chill, poison, charring) +
  custom `instanceFx` (emissive add: white hit pulse, burning flicker, ember cracks; glow scale). CPU frustum culling;
  monsters near the hero are written first and only those (largest 7 parts) render into the hero light's cube shadow
  (`onBeforeShadow` count clamp) — the moon shadow gets everyone. Shadows Medium+. Shield bubbles (fresnel shader).
  Rig parts registered as FX debris kinds (`rig:<id>:<i>`) for death breakups; a local part-physics fallback exists.
- **17 types** (`types.js`, DESIGN §6): ghoul / drowned / charred, knight / molten, archer, imp, warden / obsidian, bloater,
  burrower / magma, skeleton + golem allies, mini-bosses Harrowgast (sweep cone, reap line, homing crow fan, ghouls from the
  soil), Silt Abbot (2 water-bolt fans, lantern ring, drowned summons), Slagjaw (pound + aftershock circles, 10 m charge
  line + dash, lobbed lava spit → lava pool). Wind-ups = rig `impact_<Clip>` / play rate, melee markers at `reach_<Clip>`.
- **AI** (`ai.js`): swarm slot rings (2 rings, angle-cost greedy assignment every 0.2 s, orbit steering, per-monster jitter,
  restless outer ring) → packs encircle; flow field + soft mass-weighted separation (G.spatial) + nav wall sliding; brute,
  ranged kite (8–12 m, LOS, backpedal), caster/flyer (hover-strafe, fireball impact circles, flee when hit), burrower
  (burrow → untargetable furrow of dust/stones/cracks → circle under the hero → Emerge bite → bites → re-burrow), exploder
  (Swell 1 s + big circle → poison/gore + gas; death pops too), shield (slow turn, braced Block, bash cone; frontal −90 %
  via combat `frontBlock`, sparks + `hit_block`), minion (follow ≤ 6 m, engage ≤ 10 m, blink back > 25 m, ttl dissolve,
  golem taunt). Statuses read from combat's StatusSet: freeze (anim paused, icy tint), stun, stagger, fear (flee), chill/
  slow (move + anim rate), knockback (mass-scaled friction slide). Idle packs wander near home; pack + social aggro.
  Light-warning budget (`token`): ≤ 5 arrow lines, ≤ 4 imp circles at once, dimmer light-attack markers.
- **Elites** (`elites.js`): champion packs (3–5, 2 shared affixes, blue) and rares (3–4 affixes, generated name, 4–8
  thralls, yellow), all 7 affixes as behaviour (fast, vampiric heal + red tendril, frozen aura chill + pack-shared freeze
  pulse, molten trail ground fire, teleporting blinks, shielding 3 s bubble, multiplying copies capped 3/6 per elite, 30
  total). Nameplate data on the actor (`elite {rank, name, affixes, affixNames, color}`, `displayName`).
- **Deaths** (`manager.js`): shatter (frozen; icy rig parts + ice), ash (fire/charred/molten: charring tint, embers, sink +
  crumble), embers (imps), explode (overkill / explosive skills / bloaters: rig parts fly from the killer + gore), corpse
  (Death pose 25 s then sinks; `corpses`, `nearestCorpses`, `consumeCorpse`); particle counts scale down when a pack dies in
  one frame. `kill()` emits the rich `monster:killed` (style, xp, rank, level, elite, packId, noLoot, firstHorde) / `minion:
  died`, plus `pack:cleared` and `horde:cleared`.
- **Grey Fields population** (`spawns.js`, seeded): 423 monsters — first-minute horde of 28 ghouls charging from the north
  (Captain Holt toast + horde ambience; `character.firstHordeCleared`), road packs, farm hordes of 25–35, Harrowgast's court
  in the east field, graveyard knights + rare elite "Morrow Grimtallow" (`questTarget 'nameInAsh'`), chapel yard, groves with
  burrowers / bloaters, 2 champion packs. `?nomonsters=1` disables population.
- **Debug / dev**: `G.debug.spawn / spawnPack / spawnElite / killAll / monsterCount / freezeAll / peaceful / monsterStats`;
  F2 **Monsters** section (type picker, spawn 1/5, packs of 30 / mixed 30 / mixed 150, champion / rare packs, Harrowgast,
  allies, freeze / kill all (normal, fire, explode), live stats).
- **Verified** — `node test/monsters/perf.mjs --quality low|medium|high`: 150 and 300 aggressive mixed monsters around the
  hero → 60 fps on all presets (vsync), monster update (AI + anim + matrices) 0.52–0.63 ms @150, 1.19–1.44 ms @300; Medium
  draw calls 665 @300. `node test/monsters/world.mjs` → all checks pass (423 populated in 4 ms, horde of 28 reaches the
  hero in 6.7 s, 60 fps with the horde on the hero, `horde:cleared` once, one `monster:killed` per kill).
  `node test/monsters/behaviour.mjs` → 21/21 (freeze/stun/fear/chill/knockback, warden block 1.7 vs 17, archer keeps 7.7 m,
  imp flees, burrower cycle untargetable + emerge circle, bloater hurts + gas, minions follow/engage/blink/ttl, vampiric,
  molten trail, frozen aura, shield bubble, teleport, multiplying cap, corpses API). `node test/monsters/gallery.mjs` →
  every type idle / move / attack wind-up / impact, all death styles, top-down encircle (26 ghouls, every octant
  occupied), elites (`tools/test/out/monsters/gallery/`). `node test/smoke.mjs` → ok; 0 console errors / warnings, 0 unknown
  audio ids in a 20 s all-types fight.
- Known: rig parts per InstancedMesh (contract) means ~16 draw calls per visible rig type (+ shadow passes); fine on this
  Mac, a bone-texture single-draw path would be the next step if a mid-range GPU struggles. Siltabbot / Slagjaw and the
  catacomb / hollow variants are only reachable via debug until their areas exist. Telegraph resolve flashes are bright
  when frozen in a still (by design of the FX/combat telegraph).

## Pass 2 — FX (VFX engineer; Brief #4, #22–#25, #27, #42, #52) — 2026-10-25
- **G.fx extended, pass-1 API unchanged** (`src/render/fx/`, contract notes in `docs/contracts/pass2.md` "As built"):
  particles rewritten with procedural shapes (droplet, spark streak, smoke puff, shard, star, bubble, flame tongue,
  wisp), swirl/orbit, floor bounce/stick + landing blood drops, flicker, composite presets (particle layers + debris,
  rings, decals, bolts, columns, shockwaves, light flash); continuous emitters; every requested preset (blood, gore,
  bone, sparks, impact, fire, frost, ice_shatter, lightning, shadow, poison, ember, smoke, dust, ash, gold, heal,
  levelup column, holy, water, portal) + helper presets used by combat/monsters (`status_burn`, `frost_sparkle`, …).
- **New systems**: `registerDebrisKind` / `debrisFrom` (one InstancedMesh per kind, oriented-box ground contact,
  bounce/friction/spin, settle-flat, wall bounce on the nav grid, sink or crumble; the monster renderer registers every
  rig part and explodes real parts), `bolt` (midpoint-displaced branching lightning, 16 Hz flicker, one draw call),
  `slash` (instanced swing arcs; `heavy` adds a warm smear echo, sparks, light), `shockwave` (ring + rising wall +
  dust + light + optional slam crack / debris), `groundPatch` fire/frost/poison/water/lava (instanced animated discs,
  emitters, pool light), `lightFlash` (20 persistent recycled LightPool sources, fast attack), `screenFlash`,
  `lowHealth` heartbeat vignette, `statusFx` (burn flames + flame billboard + light, frozen ice crust, chill mist, shock
  sparks + micro-bolts, stun stars, weaken wisps + chevrons, fear glyph, poison bubbles, slow), telegraphs redone
  (circle/cone/line/ring/rect, dark-red fill that darkens the ground, constant-width bright edge, growing fill +
  front, chevrons on lines, faster pulse near resolution, resolve flash; gold variant), damage numbers redone (white /
  element colours / orange-gold crit punch + starburst + shake / red taken / green heals, merge per target or per spot,
  arc + gravity, cached fonts, per-preset cap), decal atlas (4 blood shapes incl. directional spray, scorch with ember
  glow, frost rime, slam cracks with optional molten glow, poison puddle; one instanced draw, ring buffer, y 0.012 +
  polygonOffset), rarity beams (magic glint, rare, legendary pulsing core + rings + embers, unique helix + rune ring +
  sparkles), sprite atlas billboards.
- **Rules kept**: all buffers allocated once at the High size, presets only set soft budgets (`FX_BUDGETS`);
  `warmup()` compiles + renders one of everything → 0 shader programs created on first use; hot paths allocation-light
  (permanent update ranges, direct array/field writes, compiled preset layers).
- **Fixed pass-1 bug**: velocity-stretched particles were mirrored quads and back-face culled (sparks/streaks never
  rendered). Status particles are emitted on the camera side of bodies (they were depth-hidden inside the mesh).
- **Verified** — `cd tools && node test/fx-gallery.mjs` → ok (`tools/test/out/fx/`: one PNG per effect, `sheet_1..4`,
  `overview_grid`, `stress_<preset>`, `report.json`): first-use probe over 43 effects on a fresh load: worst frame
  19.6 ms, **0 new shader programs** (death_* rows spawn monsters first: 41.9 ms = monster GLB/rig load, not FX);
  stress 2000 particles + 60 debris + 40 decals + 20 flashing lights: vsync 60/60/60 fps Low/Medium/High (live
  particles 845 / 1879 / 1935 — Low is capped by its 900 budget), CPU 0.32+1.44 / 0.44+2.46 / 0.48+2.84 ms,
  uncapped 485→456 / 247→198 / 210→168 fps; 0 console errors, 0 WebGL warnings. Allocation sampling (CDP heap
  sampler, 4 s steady state with 5 patches, 64 statuses, 3 channelled bolts, 4 beams, emitters): FX-attributed
  ≈ 4.5 KB/frame (JIT-boxed doubles), three.js itself ≈ 290 KB/frame. `node test/smoke.mjs` → ok (all presets);
  `node test/integration.mjs` → ok. Manual page: `tools/test/fx-gallery.html` (+ `?fxgallery=1`), F2 "FX pass 2".
- Known: ACES tone mapping desaturates very bright additive oranges (flames are tuned below ~1.0 HDR to stay
  orange); smoke is lighter grey so it reads on the dark ground; the sampled residual FX garbage comes from V8 boxing in
  `bolts._gen` / particle emission, not from object creation.

## Pass 2 — Ironclad + player combat + integration + game feel (lead, stage 2) — 2026-10-25
Brief #31, #37, #38, #41, #42, #44, #46, #47, #53, #119 (first two checks for the Ironclad). Builds on the four stage-1
systems (combat, monsters, FX, HUD), which are all registered in `src/main.js` at their ORDER slots.
- **Skill system** (`src/skills/skillSystem.js`, `G.skills`, ORDER.skills): `defineSkill` registry, unlock levels (DESIGN §4),
  ranks from gear (+10 % dmg/rank), cooldowns × (1 − cdr), Rage costs via `player.spend`, channels (cost/s, tick, held input),
  casts synced to the hero GLB `impact_<Clip>` and scaled by attack / cast speed, 0.35 s input buffer, dodge cancels a wind-up
  (never a landed hit), walking cuts the rest of an attack clip, 6-slot bar `[LMB, RMB, 1–4]` saved on the character with the
  class default loadout and auto-placement of new unlocks (+ toast), `barInfo()` / `describe()` for the HUD, `hasMod()`,
  `skill:cast` events (audio hook) + per-skill impact/loop sounds. Input: LMB ground = move, LMB on/near an enemy = walk into
  range and keep attacking while held (re-targets the next enemy under the cursor), Shift+LMB = attack in place, RMB/1–4 = cast at
  the cursor (hold repeats; Iron Cyclone spins while held). **Skills panel** (K or click a HUD slot): any unlocked skill in any slot.
- **Ironclad** (`src/skills/ironclad.js`): Sunder (alternating forehand/backhand cleave, lunge step, warm heavy slash, rage, crit =
  3.4 m fling + body explodes), Bulwark Rush (shield-first charge, enemies bowled aside + stunned, end bash), Iron Cyclone (spin
  channel, 4 hit ticks/s, move toward the cursor, slash ring), Skyfall (Leap arc with airborne i-frames → slam, stun, rock spikes,
  crack decal, shockwave, shake, hit-stop), Iron Roar (armour/damage buff, +Rage, fears weak monsters, roar ring + pillar),
  Earthsplitter (gold line marker, molten crack racing ahead, eruption of rock spikes, knock-up + stun), Chain Hook (instanced iron
  chain + barbed hook, reels the first enemy in; bosses pull the hero), Anvil Drop (gold circle, spectral fresnel anvil falls 0.7 s,
  massive impact), Wrath of Iron (10 s avatar: ×1.24, molten glow, ember emitter, light, rune sigil, buff, shockwave on every hit).
  Behaviour mods, all verified: sunderShockwave, rushDrag, cyclonePull, cycloneFireTrail, skyfallAftershock, roarTaunt,
  quakeTrident, hookCone, anvilTriple, wrathEternal (talents/legendaries feed `player.mods`; `G.debug.addMod` / F2 Skills toggles).
- **Game feel** (`src/game/feel.js` holds every number): per-swing hit-stop (0.042 s, 0.05 on a kill) + small shake + camera punch,
  normal hits only nudge (enemies stay in reach and fight back) while crits fling; corpse fling from the killing blow (manager);
  crowd-scaled monster hit flash (an AoE no longer blooms 20 bodies into a white cloud); gold player markers fade instead of
  flashing; global monster tuning `MONSTERS {hpMul 1, dmgMul 1.7, flinchChance 0.35}` — measured with real-input play sessions:
  the first-minute horde costs a level-1 Ironclad who just holds LMB ~20 % life before the level-up heal (it was ~3 % — every
  Sunder hit flinched the whole horde), the next packs drain potions, a hero who never dodges can die to a knight pack.
- **Integration fixes**: player `attackHold` / `speedMul`, PlayerModel `setGlow`, combat hit flags `noRage` / `noHitStop` and
  `info.knock` for corpse fling, manager nudge (< 0.45 m) without stagger, probabilistic big-hit flinch, `G.debug.give`.
- **Verified** — `cd tools && node test/pass2.mjs` → ok, 0 console errors (`tools/test/out/pass2/report.json` + screenshots):
  new Ironclad clears the 28-ghoul first horde with real mouse input in ~14 s (Sunder via LMB, horde:cleared once, level 2,
  streak 28 → "+94 bonus experience"); level 20 + rare ilvl-20 gear kills a 30-pack (24 ghouls, 3 knights, 3 archers, level 16)
  in 17–23 s with 8 skills, kills credited to 4–7 skills, XP + streak counted; every skill hits (skill_<id>.png); every mod changes
  behaviour (mod_<id>.png: cyclonePull 4.8 → 1.5 m mean distance of the outer enemies, roarTaunt 11–12/12 taunted + 8.3 → 4.5 m
  (control: plain roar fears 12/12), hookCone 9–10 reeled in, anvilTriple 3 anvils, quakeTrident 3 markers, skyfallAftershock /
  sunderShockwave / rushDrag hits, cycloneFireTrail 5 fire patches, wrathEternal 17 → 20 s); input path (ground move 5 m,
  LMB-on-enemy walks in + swings, Shift+LMB 0.7 m, RMB rush 7.8 m + a key buffered during it, dodge cancels a wind-up, K panel
  assign → HUD); death mid-channel stops the skills, respawn → full life → casting again; **150 monsters 60.2 fps, 300 monsters
  60.3 fps on Medium (vsync), 60 fps during an Anvil Drop in the crowd**, CPU update+render 1.4+3.3 / 2.9+3.3 ms.
  `node test/smoke.mjs` → ok (0 console errors / GL warnings / external requests; uncapped Low 425 / Medium 233 / High 182 fps
  with the populated Grey Fields); `node test/integration.mjs`, `combat/combat.mjs` 63/63, `combat/monsters.mjs`,
  `combat/resources.mjs`, `monsters/behaviour.mjs`, `monsters/world.mjs`, `hud-check.mjs` → all ok after the integration edits. Feel review: `tools/test/pass2/play.mjs` (3-min real-input sessions, CDP screencast),
  `showcase.mjs` / `hookcap.mjs` (per-skill strips in `tools/test/out/pass2/sheets/`), all looked at and tuned (overexposed anvil /
  wrath / gold-marker flashes, invisible chain, white slash blobs, dome-like shockwave walls, harmless hordes).
- Known: the loot pass does not exist yet, so a hero stays on starter gear while `scaling.js` assumes found gear from level 3 —
  fights past level 3–4 get long and dangerous until items drop (that is why `MONSTERS.hpMul` stays 1). Archers that kite at
  11–12 m can sit just off the screen edge. The skill bar holds 6 of 9 skills (panel K swaps). Talents UI (N) is a later pass
  (the mods already work through `player.mods`).

## Pass 2 — fix round 1 (QA r1 + feel critic r1) — 2026-10-25
Fix engineer, all files. Every blocker / major of both reports and the cheap minors, verified with real input + screenshots
(`tools/test/out/pass2-fix1/`; new look-dev / verification scripts in `tools/test/fix2/`).
- **Input (blocker)**: skill taps while LMB holds Sunder now cast — the buffered press is checked BEFORE attack mode re-swings,
  the buffer lasts 0.6 s (> the longest busy window), and RMB / 1–4 cut the recovery of a landed cast (and an early LMB wind-up);
  a held key repeats the same way. `feel2/tapcheck.mjs`: 6/6 taps cast in 4–12 ms while LMB is held (was 0/6);
  `probe buffer`: 10/10 taps during held-LMB Sunder cast, 4–95 ms (was 10/10 lost).
- **Pack clearing**: every AoE (Skyfall, Anvil, Cyclone tick, Rush bash / drag blast, Wrath shockwaves, aftershocks) rolls damage
  per target; Skyfall 260 → 360 %, Earthsplitter 320 → 400 %, Cyclone tick 58 → 120 %. Level-20 rare hero vs level-18 pack:
  Skyfall 20/20 hit normals die (all different numbers), Anvil 18/18, Earthsplitter 9/10 (the survivor a knight), Cyclone
  49–138 per tick vs 129 HP (~2 ticks).
- **Hit flash**: crowd factor counted in the CURRENT frame before instance colours are written; base 0.52, × clamp(1.5/√n, 0.22, 1);
  monster lit colour gets a highlight knee (emissive untouched); swing light 14 → 6, Sunder slash 1.05 → 0.62 with a warm blade
  edge, impact particles crowd-scaled per frame, shockwave band 0.45 → 0.2, level-up light 45 → 20 and a soft column disc.
- **Hero readability**: warm fresnel rim + highlight knee on every hero material (the carried light no longer blows the helm to
  white), ground ring with a facing tick under the hero (`src/entities/heroMarker.js`), hidden when dead / photo mode.
- **Hurt noise**: hits < 3 % life only flash the hero (dimmer); screen flash alpha/duration and shake scale with the fraction,
  ≤ 1 per 0.38 s (heavy always); `player_hurt` silent below 2 % and ≤ 1 per 0.4 s. Probe: shakes 5.0/s → 4.0/s (onHurt 44 → 20),
  red flashes 1.25/s.
- **First-minute horde**: swarmers fan out toward encircle slots (assigned from 16 m) or a per-body flank angle (±75°, aim point at
  0.6 × distance, mirrored / narrower / flow-field fallbacks), ±4 % speed, ≤ 3 swarm lunges telegraph at once; the horde is 24 ghouls
  down the road + a 12-strong north-west arm (one pack, `horde:cleared` once). Formation probe: lateral sd 0.26 → 1.4–1.7 m, the
  14 m column is gone; real-input fight: hero takes ~20 % life, all 36 die, level 2.
- **Kill feel**: hero killing blows throw the corpse 2.2–3.1 m along the swing arc with a 0.4 m hop and spin (`KILLS` in feel.js);
  overkill ≥ 50 % → 30 % gib chance (horde kills: corpse 23 / explode 13 incl. crits, was 27 / 1).
- **Threat**: telegraphed heavy attacks ×2–2.5 (knight smash 19–24 % life on starter gear, bloater 21–27 %, molten slam, warden
  bash, burrower emerge, mini-boss heavies); swarm chip damage unchanged. Heavy 'self' telegraphs only start when the target is
  inside their own marker (`teleReach`): warden bash 3/3 and knight smash 3/3 land on a stationary hero (was 0 on the first swing).
- **Markers / payoff**: gold player markers dimmed (fill 0.26 → 0.085), Earthsplitter erupts a spike wall + debris + dust curtain
  along the whole fissure, the anvil is a solid dark-iron block with molten edges (it was stacked additive cream boxes), Iron Roar
  is rings + embers (the 40 %-of-screen bloom disc is gone).
- **QA minors**: potion drops (`src/game/potionDrops.js`: 5 % normal / RANK_LOOT, red flasks picked up on walk-over, cap 8; 19/400
  kills; respawn refills to 4); Skyfall never lands in a disconnected pocket (`nav.regionAt / nearestInRegion`, labels built at
  area load); banners stack (streak → area → Level Up) and toasts wrap above the globes; death sounds follow the real death style
  (mini-boss corpse → no gib sound).
- Verified: `smoke`, `pass2`, `integration`, `combat/combat` 63/63, `combat/monsters` 12/12, `combat/resources` 11/11,
  `monsters/behaviour`, `monsters/world` (bound updated to the 36-body horde), `hud-check` → all ok, 0 console errors. Perf (qa2
  perf): Medium 150 / 300 monsters 60.1 fps vsync, uncapped 177 / 130 fps (was 148 / 129); High 60 fps. QA2 scripts re-run
  (`QA_OUT_SUB=pass2-fix1/qa`): every remaining FAIL is one QA r1 already classed as its own test setup (plus `orb_pickup_heals`,
  which depends on where the orb pops — `fix2/orbcheck.mjs` 5/5 pickups when walking onto it); warden bash / Skyfall pocket now
  pass; real-input play 150 s: 184 kills, 0 deaths, ends with 3 potions (was 0). Feel captures (`FEEL_OUT_SUB=pass2-fix1/feel`):
  Skyfall 19/21 killed, Anvil 18/19, Earthsplitter 10/12, Cyclone 30 kills, knight smash undodged 45 / 289 HP (was 15 / 293),
  dodged 0; all 60 fps, 0 console errors.

## Pass 2 — fix round 2 (QA r2 + feel critic r2) — 2026-10-26
Fix engineer, all files. Every major of both reports + the minors, verified with real input + screenshots
(`tools/test/out/pass2-fix2/`; new scripts in `tools/test/fix3/`, QA/feel scripts re-run with `QA_OUT_SUB=pass2-fix2/qa`,
`FEEL_OUT_SUB=pass2-fix2/feel`).
- **Packs explode on the gear a player really has** (major ×2): `scaling.js` now has an explicit gear assumption
  `GEAR.mode` — `'starter'` (live until the loot pass: monster life follows only level growth, `1 + 0.03·(L−1)`; damage
  `1 + 0.13·(L−1)` tracks the starter-gear effective life) or `'found'` (the old level-appropriate-gear curves; the loot
  pass calls `scaling.setGearMode('found')`). Monster life has 0.1 precision; knight hpMul 3.4 → 3.2. `combat/ttk.mjs`
  checks both modes: starter Sunder hits ghoul 1.22 / knight 4.7 / rare ×7 8.5 / mini-boss 40 at every level 1–30, 30–36
  standard hits survived. In game (`feel2/r2ttk.mjs`, integer swings): starter L3/L6/L10 ghoul 2 / 1.8 / 2, knight 6.8 / 6.4 / 7,
  rare knight 41 / 42 / 44 (was 3.2–6.7 / 15–31 / 94–213). QA pack-clear: Skyfall L6/L8, Earthsplitter L11, Anvil L17 on
  starter gear kill 16/16, 16/16, 10/10, 16/16 (was 0/16, 0/16, 1/10, 6/16). Rare-knight elite (L6, magic gear, real input):
  27 s, 17 % life lost (was 54 % left after 40 s, 141 % life lost).
- **Kiting archers in view** (major): camera `heroLift` 1.5 m (focus sits screen-down of the hero, so he stands above
  the centre: ~9 m visible up, 5–5.5 m clear of the HUD down) + `G.cam.onScreen(x, z, margin)`; ranged AI (archers) and
  casters (imps) only shoot at the hero from inside the visible play area, close in when off-screen and slide along the
  screen edge instead of backpedalling out of it. QA probe: visible fraction 1.0 in all 8 directions (was 0.0 at 0°/45°);
  `r2_ai` archers_mostly_on_screen 1.0 (was 0.06); real-input 150 s: 3 of 30 archer hits from off-screen (was 27 of 60).
- **Held LMB through a kill** (major): no retarget near the cursor → `attackHold` drops, the held button walks toward the
  cursor again and the next enemy under it is attacked without a new click (QA probe: moved 11.7 m, was 0).
- **Bloater + Thorns** (major): a bloater killed during its own swell resolve (`telegraph.resolving`, `m.swellTele`) explodes
  once as the swell (no delayed death pop, no null `def` TypeError); the swell sound is voiced once by the death hook. Probe
  bloaterbug: 0 errors, thorns variants take the swell only.
- **Hero readable in crowds** (major): hero x-ray silhouette (`src/render/heroXray.js`): hero materials write stencil 1 where
  visible (drawn last among opaques); per-mesh twins (shared geometry/skeleton) draw a warm silhouette with depth GREATER
  (+0.4 m view-space gap so grass at his feet does not trigger it) only where something hides him; the ground ring gets the
  same through-bodies twin and now draws over blood, telegraph fills and dust (renderOrder 15, thicker, brighter); rim
  0.42 → 0.52; Ash-ghouls get a darker ash-green albedo (`types.js tint`). Composer target has a stencil buffer.
  `fix3/xraycheck.mjs`: 648 silhouette pixels behind a knight with it on, 1 off, 0 when unoccluded.
- **Anvil Drop art** (major): lit hammered-iron MeshStandard anvil (bevelled RoundedBox parts, noise roughness / dents,
  thin molten veins, white-hot foot, orange heat that never flashes blue), casts a falling shadow, slams, holds and sinks into
  its crack while cooling (no translucent slab). `fix3/anvil.mjs` sheets.
- **Feel minors**: one hit-stop + one shake per `combat.aoe()` call (pooled), big skills (Skyfall, Anvil, Earthsplitter,
  Rush bash, Sunder) pass `noHitStop`/`noShake` and apply their own feel.js signature once (+kill bonus), a larger hit-stop
  request extends a running one inside the rate window; trauma probe: Sunder 0.23, Cyclone 0.12, Earthsplitter 0.60, Skyfall
  0.87, Anvil 0.97 with 1 shake call each (was 30 calls → 0.96 for all). AoE damage numbers: crits (≤ 6) + the 4 biggest per
  area hit, shorter-lived. Enemy telegraphs: hot orange edge + sliding hazard stripes over a light fill (overlaps cross-hatch,
  no solid slab); blood decals / drops / flesh chunks dark maroon; Earthsplitter spikes dark grey, eruption light 26 → 15.
  Shockwave walls glow only at their silhouette (no dome), dust ring lighter. Level-up pillar dimmer, honours its width.
- **QA minors**: WASD stop slide 0.73 → 0.14 m (braking), burn DoT credits only the life of the actor that lit it
  (`srcId`), level-up banner shows the real gains ("Level 9 · +26 life · +3% damage · +4 armour", no talent promise; tips
  edited), banner sits above the fight and an area banner yields to it, toasts moved to a left column above the life
  globe (max 3, fade), shatter frost decal is dim rime, smoke billboards fade where they meet the ground, Slagjaw (and every
  lunge/charge) stops at body contact and reach-circle hits knock away from the attacker (min distance 2.3 m, was 0.0),
  Shift+LMB no longer lunges (moved 0 m), ghoul claw cooldown 1.25 → 1.1 s (horde costs a bot ~11–19 % life).
- Verified: `smoke` ok (0 errors, uncapped Low 462 / Medium 270 / High 193 fps), `pass2` ok (pack30 now scaled with
  `setGearMode('found')` for its rare-geared hero; mod checks use tough targets), `integration`, `combat/combat` 63/63,
  `combat/monsters` 12/12, `combat/resources` 11/11, `combat/ttk`, `monsters/behaviour`, `monsters/world`, `hud-check`,
  `fx-gallery` (0 new shader programs on first use) → all ok. QA r2: probe_hold, probe_archers, probe_packclear(+minus2),
  probe_wasd, r2_feel, r2_ai (warden test amount now scales with life), r2_play, r2_monsters, r2_status, r2_elites all pass
  except checks QA already classed as setup (cyclonePull_knight beyond the pull radius, hookCone control, shieldbearer /
  charred own-sound counts, bloater_takes_damage which kills the bloater). 150 / 300 monsters 60 fps Medium.
- Known: with `GEAR 'starter'`, generated rare gear makes the hero far stronger than the monsters until the loot pass
  switches to `'found'`; telegraph stripes read best at default zoom (fine detail at max zoom-out).

## Pass 2 — fix round 3 (QA r3 + feel critic r3) — 2026-10-26
Fix engineer, all files. Both feel majors + every QA / feel minor, verified with real input + screenshots
(`tools/test/out/pass2-fix3/`; new scripts in `tools/test/fix4/`; QA / feel scripts re-run with `QA_OUT_SUB=pass2-fix3/qa`,
`FEEL_OUT_SUB=pass2-fix3/feel`).
- **Iron Cyclone while LMB is held (major)**: a channel from another slot owns the hero — LMB attack mode / Shift+LMB keep the
  target but no longer re-cast Sunder over it (the recast ended the spin in its first frame); Sunder resumes when the key is
  released; a channel cut by a dodge or another skill restarts while its key is still held. `feel2/r3cyclonehold.mjs`: hold 1
  34 hits; hold LMB then hold 1 → 29 Cyclone hits + Sunder before/after (was 0); LMB + tap 1 ×3 → 36 (was 0); hold 1 then LMB →
  34, no 'recast' end (was ended at 0.5 s).
- **Vampiric elites (major)**: heal only from direct hits (no burn / Molten Trail ground ticks), 0.8× the damage landed, paid
  from a bank refilling 2 % max life / s (cap 5 %) — `VAMPIRIC` in elites.js. Rare elites (and champions) have × 0.6 life while
  `GEAR` is `'starter'` (`scaling.eliteHpMul`, ttk.mjs prints it). `feel2/r3elitediag.mjs` L9 rare knight [Vampiric, Molten
  Trail, Fast], dodging bot on starter gear: killed in 20 s, 2 potions (was: never — the bar stayed full, hero died at 41.7 s).
- **Hit flash (QA)**: half of the pulse brightens the albedo (texture kept: dark armour stays dark armour), half is emissive;
  a repeat flash within 0.45 s decays ×0.6 (min 0.35) so Cyclone ticks no longer strobe a ring of knights white; physical
  flash colour warm white (cool white read as "frozen"). `qa2/r3_probe_flash`: knights keep their armour look at 1.0 s.
- **Aggro vocals (QA)**: `manager._shout` — the first pack member that notices always shouts, 1–2 more a beat later (≤ 3 per pack
  per 6 s), lone monsters always, packs spawned hostile too. `r3_probe_aggro`: every type voices its aggro on notice, a 20-ghoul
  pack 3 shouts.
- **Hero ↔ monster bodies (QA)**: `manager._heroBodies` every frame in every monster state (attacking archers included); a
  walking hero splits the overlap by mass (`HERO_MASS` 2.2: shoulders ghouls aside, knights hold him), a standing hero is never
  shoved, a roll / leap / charge passes. `r3_probe_archers`: min distance 0.81–0.95 m (was 0.0), archers still back off.
- **Dead-state quit (QA)**: playerState clears the death state when the game returns to the menu. `r3_probe_deadstate` all pass.
- **Bloaters (QA + feel)**: several popping together share one ring / shake and get crowd-scaled particles; telegraph resolve
  rings dim (intensity 2.2 → 1.0) and ≤ 2 per frame; resolve flash brightens the edge, not the whole disc; the bloater's pale
  hull parts no longer fly as grey balls (limbs fly as rotten flesh, dark gore chunks); poison pool / decal / mist murky olive
  instead of lime with white rings. The hero hurt flash is a vignette (red edges, clear centre) and the hero model's red pulse is
  dimmer (no solid pink silhouette).
- **Level-up moment (feel)**: no white spark cloud on the hero (holy burst removed, gold motes above the helm, dimmer rings and
  light), Bulwark Rush end bash light 16 → 6 and warm; smaller / shorter LEVEL UP banner (48 → 36 px, 2.8 → 2.2 s), stacked
  under the MEASURED streak box (×900 WORLDBURNER + bonus line no longer overlaps).
- **Telegraph hierarchy (feel)**: light swarm lunges draw `faint` markers (thin dim edge, no stripes); loud stripes stay for
  heavy hits. Gold player markers give their fill way in the last 20 %.
- **Hero distinctness (feel)**: hero lit colour saturation × 1.32, rim 0.52 → 0.62.
- **Clutter (feel)**: normal monsters show their thin bar only ~2.2 s after a hit; damage numbers spawn above the nameplate band;
  resting health orbs dim to 20 % glow while the hero is at full life (flare when wounded), orb life 30 → 22 s.
- **First minute (QA + feel)**: alarm bell at 0.25 s, horde roar + Captain Holt at 0.9 s, the horde starts at 0.7–1.0 s, and the
  follow camera leans toward the incoming wave (`G.cam.attend`) until the first body is 5.5 m away; ghoul dmgMul 0.55 → 0.74,
  lunge 1.5 → 2.0 (telegraphed — punishes ignoring the marker). `qa2/r2_feel --only horde` ×2: hold-LMB level-1 hero bottoms
  out at 78 % life (was 84–91 %), first contact 5.1 s; feel capture: 88 / 130 at the low point; 300 s real-input play (run at dmgMul 0.66): min 57 % (was 65 %).
- **Art nits (feel)**: rock spikes are jagged bent 7-facet shards with a scorched base (vertex colours); the anvil lands side-on
  to the camera with a polished working face so face + horn + heel read; Sunder / Cyclone slash = crisp steel edge over a streaky
  see-through smear; HUD globes snap to the real values on entry (no cream disc draining).
- **Perf headroom (QA)**: Medium casts the 3 largest rig parts into the hero light's cube shadow and the 8 largest into the moon
  shadow (High unchanged), switched per shadow view (`renderer.shadowPass`, hooked from lights.js); instanced / skinned shadow
  casters share one depth + distance material per kind (`src/render/shadowMats.js`) — three's single default depth material
  flipped its instancing/skinning program dozens of times per shadow view (getProgram ~8 % of frame CPU → 2.7 %).
  `fix4/perf.mjs` (uncapped, Medium, 150 of all 12 regular types): 1195 → 772–844 calls, 169 → 181–195 fps; 4× CPU throttle
  38.1 → 48.5 fps (cpuRender 19.6 → 13.2 ms); mixed 150: 642 → 461 calls, 203 → 221 fps. Mass kills: `fix4/killcost.mjs` 20 kills
  through combat.damage = 2.6–2.9 ms (0.14 ms per kill) once warm.
- **Input**: a held LMB without attack mode (pressed on open ground, pressed during a roll, last target dead) attacks the enemy
  that comes under the cursor (r3_play: the hero stood in body contact with an archer, LMB held, never swinging — the press had
  landed during a roll; `fix4/stall.mjs` roll-press / ground-press variants now engage). Sunder's cleave shows a number for every
  body it hits (`aoe(..., {numbers: 8})`; wide AoE stays at 4 + crits).
- Verified: `smoke` ok (0 errors; uncapped Low 467 / Medium 272 / High 221 fps), `pass2` ok, `integration` ok, `combat/combat`
  63/63, `combat/monsters` 12/12, `combat/resources` 11/11, `combat/ttk` ok (starter rare = × 0.6), `monsters/behaviour` 21/21,
  `monsters/world` ok, `hud-check` ok. QA r3 re-runs (`QA_OUT_SUB=pass2-fix3/qa`): r3_probe_flash / aggro / archers / deadstate /
  banners, r3_deathvis, r3_edge 43/43, r2_feel all pass; r3_monsters: every type now voices aggro (12 aggro fails → 0), the 3
  remaining "telegraphed" fails are the same ground-fire / lava-pool ticks QA's own run had (molten knight trail, magma burrower
  pool, Slagjaw spit pools); r3_skills `skill_rank_scales_damage` 1.12 is the probe's dummy being knocked out of the cone (QA's
  own run got 0 samples) — `fix4/rank.mjs` with a pinned dummy: +3 to Sunder → ×1.36 (expected 1.3); r3_play 300 s: 0 deaths,
  0 stuck, min life 57 %, 60 fps, the remaining "stalls" are bot-side (active hits on screen / hero frozen by an elite pulse;
  QA's baseline had 5); r3_perf: Brief #2 150 on screen 60 fps all presets, Medium 610–621 calls (was 770–890), 4× throttle
  150 + FX 38.6 fps (was 34.8). Feel r3 re-runs (`FEEL_OUT_SUB=pass2-fix3/feel`): r3cyclonehold, r3elitediag (rare vampiric
  knight dies in 17–20 s), r3capture cyc_real / sky_real / elite_real (CPU worst frame 10–14 ms, was 12–18), capture horde /
  bloater; looked at every sheet (levelup_*, bloater_*, anvil, skills/*, shadows_*, horde/*).
- Known: kill-frame cost is fine once warm but the very first kills of a session still cost ~7 ms extra (lazy first-use paths);
  the hero x-ray / rim help, but at mass kills white bone debris still competes with the hero for attention.

## Pass 3+4 stage 1 — talents + skills panel (Brief #41, #43, #44, #89) — 2026-10-26
Talents builder: `src/game/talents.js` (G.talents), `src/ui/talents.js` + `src/ui/talents/` (panel N, emblems, HUD badge),
`src/skills/skillPanel.js` (K panel), `src/data/talents.js`, `tools/test/talents/`. Wiring: one `installTalents(loop)` line in
main.js after `installSkills`; `G.talents` field in G.js. Contract "as built": docs/contracts/pass3.md (G.talents section).
- **G.talents**: 1 point per level from 2 (+ debug bonus), rank / canLearn (row gates `ROW_REQ` 0/2/5/8 points spent in the
  branch above, `requires`, max rank, free point) / learn / unlearn / respec (free), `state`, `gate`, `effects`, `modSources`,
  `skillMods`; saved in `character.talents` (debounced write 350 ms) and sanitised on load; every change emits
  `talents:changed` → G.stats recomputes → stat nodes reach `player.stats`, behaviour nodes reach `player.mods` /
  `G.skills.hasMod`. 18 nodes × 3 branches per class, all 12 DESIGN §4 talent mods on rows 2–3 (each reachable ≤ 29 points).
- **Talents page (N)**: three branch columns (crest, blurb, points), 3 × 4 grid, round stat medallions + hexagonal behaviour
  plates, original canvas emblems for all 42 stat nodes (37 glyphs, branch palettes) and behaviour plates = the skill's icon +
  a mod sigil (12), SVG prerequisite lines (dim / lit / gold), iron spine with row-gate badges, rank pips, states locked / open /
  can-learn (pulsing ember) / learned / mastered, tooltip (current + next rank, behaviour text, skill unlock level, gate +
  prerequisite in green/red), click = learn (`ui_talent`, ignite flash + ring; behaviour talents also flash the hero), in-page
  feedback line, Respec with confirm, scales to the viewport (and with the HUD scale on big screens). HUD badge `#talent-badge`
  (ember seal right of the XP bar, unspent count, pulses on level-up, click opens) + level-up toast. F2 **Talents** section.
- **Skills page (K)**: 6 slots (live key labels) + 9 cards (icon with bar-key badge, cost, cooldown, unlock level, locked greyed,
  mod lines TALENT / ITEM lit when active) + detail pane (live `G.skills.describe`, element / targeting / speed scaling, cost,
  cooldown, rank, unlock, every mod with its source and state — "Active — from talent X / item Y", "Learn X in the Fury talents",
  "Found on: …"), assign by drag (card → slot, slot → slot swaps), click slot then skill, or the ASSIGN buttons; right-click empties
  a slot. Legacy `.sp-skill` / `.sp-slot` selectors kept (pass2 / qa2 tests).
- Verified: `cd tools && node test/talents/verify.mjs` → all ok, 0 console errors (`tools/test/out/talents/report.json` +
  screenshots): per class 14 points at L15, badge, N/K toggles, 5 stat nodes learned by real clicks change G.stats (Ironclad
  maxHp 494 → 519, armor 89 → 96, dmg% 42 → 46, crit 5 → 6.5, aps 1.35 → 1.39; Hexweaver fire% 0 → 5, crit 6 → 7.5, mana regen
  7 → 7.8; Gravecaller minion dmg% 0 → 8, minion life% 42 → 52 …), behaviour path → mod in `player.mods`, gated tooltip, refused
  learn; **Sundering Wave**: 0 shockwave hits without → 4 hits on 3 far dummies with the talent (screenshot); **Split Ember**: 1 → 3
  dummies hit; **Piercing Shards**: 2 → 3 dummies, 7 → 15 hits; respec button + confirm, learnAll 44 ranks / 4 mods, F2 section;
  reload → Continue restores talents, stats, mods, points; K panel drag / click-assign / swap / right-click / locked refusal / HUD
  follows / legendary mod "Active — from Cinderstep Greaves". `node --test test/talents/data.test.mjs` 3/3, `node --test
  test/unit/` 42/42, `node test/smoke.mjs --quick` ok, `node test/pass2.mjs` ok (incl. its K-panel assign).
- Known: toasts sit behind the wide talents page (the page shows its own feedback line instead); the debug bonus points are not
  reflected in `character.talentPoints` (progression.js, informational only).

## Pass 3 — inventory / equipment / stash / tooltips (Brief #9, #35, #78, #81–#83, #87) — 2026-10-26
Inventory builder (stage 1). One line in main.js (`installInventory(loop)` after `installDebug`); API in
`docs/contracts/pass3.md` "As built (inventory)".
- **Data** (`src/inventory/`): reusable `Grid` model (10 × 6 bag, 10 × 10 stash tabs; item.w × item.h; canPlace / add
  (column-major first fit) / place / remove / move / sort (big items first, never loses one) / sanitize), `G.inventory`
  (+ gold purse `addGold` / `spendGold`), `G.equipment` (11 slots: two-hander blocks the off-hand and moves it to the bag or
  fails with "Not enough room", off-hand displaces a two-hander, two ring slots, reqLevel, transactional equip with
  rollback), `G.stash` (shared `save.stash.tabs`, ≥ 4 tabs), `G.gold` / `G.materials` accessors. Everything lives in the
  save character / stash objects; debounced write 0.75 s after a change; the cursor item survives a save.
- **Starter gear is real**: new / old characters get the class starting gear as real equipped items once (`gearInit`);
  stats.js stops filling empty slots with a phantom copy afterwards (small edit). The hero model shows `item.visual.tint`
  (small edits in player.js / playerModel.js).
- **UI** (`src/ui/inventory/`): one scaled gothic sheet (procedural wrought-iron 9-slice frame with ember-gem corner bosses,
  tooled leather, plaque titles with filigree, engraved socket wells): Character panel = stats sheet (DPS headline,
  offence / defence with armour % vs current level and a 5-element resist row / utility, rows flash green / red on change) +
  paper doll (11 iron slot frames, embossed 3D-silhouette glyphs, rarity backgrounds, low-durability / broken tint,
  blocked off-hand under a two-hander) around a **live 3D portrait of the real hero** (main renderer, MSAA, drag to turn,
  item power); Inventory panel = bag + gold / scrap / dust / embers ledger + potion belt + Sort; Stash panel = tabs with
  counts + Sort tab. **3D item icons** of every equipment.glb mesh incl. drop_* (tinted, 3/4 view, warm key + ember rim,
  drop shadow, sized to the footprint) rendered once with the main renderer into render targets, read back async, cached
  as PNG data URLs. Drag & drop + click-to-carry with green / amber (swap) / red previews, valid paper-doll slots glow,
  swap on drop, right-click equip / unequip, Ctrl/Shift-click bag ↔ stash, drag outside = `G.loot.drop` (catcher layer:
  no world click ever fires). Tooltip with big DPS / armour, affix ranges, legendary text + lore, red unmet level,
  durability, sell value, per-stat ▲/▼ comparison + the real character DPS / armour / life change, Shift = equipped item
  side by side; also shown for hovered ground items (via `G.loot.labels.hovered`). HUD gold readout with "+N" above the
  resource globe. Keys I (and B while no companion), C, Esc; toasts move under the sheet while it is open.
- **Debug / F2**: `give` (into the bag), `fillInventory`, `equipSet`, `openStash`, `openInventory`, `clearInventory`,
  `addGold`, `addMaterials`, `inventory()` snapshot, `flushSave`; F2 **Inventory** section.
- **Verified** — `cd tools && node test/inventory/inventory.mjs` → 60/60 (data rules, starter gear, every rarity + two-hander
  in the bag, icons loaded for all visible items, live portrait, better / worse comparison with DPS deltas, Shift side by
  side, red unmet level, green / amber / red drag previews, drop / swap / carry / right-click / ground drop + loot pickup,
  panel clicks never move the hero, stats before / after equip, helm / chest / two-hander / shoulders visible on the hero
  (world close-up + portrait), stash Ctrl-click / right-click / tabs, keys, HUD gold, F2 section, reload → identical bag /
  equipment / stash / gold / materials / hero visuals, stash shared with a new Hexweaver, 1280 × 720 layout, 0 console
  errors) — screenshots in `tools/test/out/inventory/`; `node --test test/inventory/grid.test.mjs` 5/5;
  `node test/inventory/iconsheet.mjs` (contact sheet of every icon). Sheet open at 1600 × 900: 60 fps, CPU ≈ 3.9 ms
  (portrait ≈ 0.5 ms), 226 draw calls vs 202 closed; 36 icons cost ≈ 20 ms of main-thread time in total.
  `node test/smoke.mjs --quick` ok; `node test/pass2.mjs` ok except one timing flake under parallel load
  ("LMB on enemy" 1 swing) which passes 2/2 with `--only input`.
- Known: `G.debug.give` now fills the bag (pass-2 QA probes that relied on give-equips should pass `{equip: true}`);
  pauldron icons show the pair from the front (small at 2 × 2); materials have no source yet (salvage is pass 6).

## Pass 3 — loot: ground drops, beams, labels, pickup, gold (Brief #4, #70–#72, #79, #80, #107, #111, #115) — 2026-10-26
Loot engineer (stage 1). New `src/loot/` (`G.loot`, one line in main.js after `installSkills`), `src/game/potionDrops.js`
(flasks aim at a free reachable spot via `G.loot._landing`), tests `tools/test/loot/`. As-built API: contract pass3
"As built (loot)".
- **Kills give loot**: `monster:killed` by the hero side → `G.items.rollDrops` with rank (boss for kind 'boss'), level,
  `character.difficulty`, magic find, gold find, class; the opening horde's last kill + `horde:cleared` → `rollFirstHorde`
  fountain (magic class weapon + rare armour + gold + potion). Potions / orbs stay with `G.potionDrops` / combat orbs.
- **3D drops**: the real `equipment.glb` meshes (pauldron pairs, ground-only gloves/boots/belt/ring/amulet, gold piles
  s/m/l by amount), tinted by `item.visual.tint`, enlarged for the 22 m camera (weapons thickened across the blade), one
  InstancedMesh per (node, primitive) created on first use + instanced contact shadows and rarity glow discs. Arc away from
  the corpse / killer, tumble, two decaying hops, settle flat; landing spots are walkable, in the corpse's nav region, with a
  clear line and spaced ≥ 0.55 m. Elite / boss kills fling a fountain (golden-angle fan, best items launch last, gold burst +
  ring + light). Drops render after the beams (transparent pass, opaque, renderOrder 14) with a per-instance rarity rim, so
  a beam never washes its item out.
- **Rarity**: `G.fx` rarity beams (budget nearest-first: magic 10, rare 14, legendary/unique 8; thinner, own soft pool light,
  dimmed disc, beam grows on landing), beam hums per beam, `loot_drop_<rarity>` on pop, `loot_land` / `loot_gold_drop` on
  touchdown, flight trails (glints / sparkles / embers), occasional resting glints. Legendary / unique = event: loud
  non-positional stinger, light pillar, edge flash + small shake, ember trail, landing ring, 0.6 s slow-mo (≤ 1 per 60 s),
  pulsing screen-edge glint + chevron while off-screen.
- **Labels** (`#overlay2d`): cached rarity plates, rare+ always, others on hover / Alt; stacking alternates above / below with
  leader lines; labels appear on landing; loot filter (Z, toast, `settings.lootFilter`) hides commons. Click a label or drop
  (handler priority 50) → walk + pick up at 1.35 m; `G.inventory.add` (guarded fallback into `character.inventory` with the
  10 × 6 grid rules); full bag → "Inventory full" toast + floater + `ui_error`, the item hops and stays. Gold: 2 m magnet,
  `G.inventory.addGold`, merged "+N" gold floater, `gold:picked` + `gold:pickup`. The inventory tooltip shows on hovered
  ground items (reads `G.loot.labels.hovered`).
- **Verified** (`cd tools && node test/loot/loot.mjs` → ok, 0 console errors, `tools/test/out/loot/`): 100 kills → 46 drops,
  all walkable; rare elite fountain (`fountain_sheet.png`, `fountain_rare_sheet.png`, boss roll `fountain_boss_sheet.png`);
  beam per rarity (`beams_sheet.png`); Alt 13 labels / 0 overlaps, filter hides 5 commons, persists across reload; real
  click on a label → hero walks 5–6 m, item in the bag, `loot_item_pickup`; real click on a common mesh; inventory full;
  fallback grid; F2 Loot; 5 gold piles walked over → +317 gold, 5× `gold:picked`; legendary → `loot_drop_legendary`, slow-mo
  min scale 0.25 once, second legendary no slow-mo, 2 edge glints; 49 boss-fountain drops at a wall → 0 inside walls;
  **240 drops on the ground: 60 fps (vsync), loot 27–30 draw calls (scene 211 → 306–325 incl. beams), loot update 0.02 ms,
  CPU update 0.56 / render 2.5 ms; Alt with ~190 labels 3.6 ms CPU total**; 60 warm kills cost +0.1 ms for the loot rolls.
  Low / High render drops + beams (`closeup/rarity_low|high_*`). `smoke.mjs` ok, `pass2.mjs --only horde,pack` ok.
- Known: `scaling.setGearMode('found')` is not switched by the loot pass (balance with real gear = stage 2); the FX beam's
  disc / light are tuned from the loot side (handle `e.disc` alpha, `light: false`).

## Pass 3 stage 1 — carry: pass-2 re-verification + residual fixes — 2026-10-26
Carry engineer (skill system + Ironclad, monsters except render.js, combat, spawns, nameplates, HUD, fx). Evidence in
`tools/test/out/carry/` (scripts `tools/test/qa2/c1_*.mjs`, QA / feel scripts re-run with `QA_OUT_SUB=carry/qa`,
`FEEL_OUT_SUB=carry/feel`).
- **Fix round 3 re-verified with real input — every claim holds**: Iron Cyclone owns the hero while LMB is held and Sunder
  resumes on release (`r3cyclonehold`: 35 / 27+11 / 35+27 / 34 hits; `c1_verify cyclone`: 2 Sunder before, 1 Cyclone, 3 after);
  vampiric rare knight L9 on starter gear killed in 19.5 s with 2 potions (`r3elitediag`); champion / rare life ×2.39 / ×4.21 of
  a normal knight (×0.6 starter); knights keep their armour look in a Cyclone (`r3_probe_flash`); every type voices aggro, a
  20-pack shouts 3× (`r3_probe_aggro`); archers back off, min distance 0.81 m (`r3_probe_archers`); a standing hero ringed by
  13 bodies moved 0 m; dead-state quit / continue (`r3_probe_deadstate`); bloater pops share one ring, olive pool, no pale hull
  parts; level-up has no spark cloud and its banner sits under the streak; light lunges faint (6/6), heavy cones loud (2/2);
  normal bars show 0.23 s and are gone 2.9 s after a hit; numbers spawn above plates; orbs glow 0.2 at full life, 0.98 hurt;
  bell 0.42 s, roar + Captain Holt 1.09 s, camera attends the wave 1.3 → 6.4 s; globes snap on entry; held LMB engages the enemy
  that comes under the cursor (5 Sunder hits); jagged spikes, side-on anvil, crisp slash (`verify/art_sheet.png`).
- **First-use hitches**: `src/combat/warmup.js` kills 120 throw-away monsters of every type through the real paths at the
  first gameplay `area:enter` (13–17 ms once; payload `warmup: true`, `noLoot`, 0 XP, muted, state restored). First Skyfall into
  15 ghouls: kill frame 17.5 ms → 10.8 ms (later casts 6–7 ms); the first kill-streak end cost 14 ms (`toLocaleString` ICU
  init) → gone (manual digit grouping in the HUD); the skill bar pre-renders its lazy canvas states. What is left in the first
  kill frame is mostly the loot pass's own first drop (~2.4 ms, contract note).
- **Hero at mass kills**: flung rig parts take the body's albedo × 0.68 (were untinted, ~40 % paler than the living ghoul),
  live 0.62× as long in a pack-wipe; dull, shorter-lived FX bones; one blood decal per burst; resting debris within 1.5 m of the
  hero sinks early (`debris/after1_*_sheet.png` vs `before_*`).
- **First minute**: claws barely landed (12 wind-ups / 2 hits per horde: Sunder deleted ghouls before their 0.4 s wind-up).
  Ghouls dmgMul 0.85, claw ×1.15 / 1.0 s, lunge cd 4.0 s; the gate horde is a tougher vanguard (life ×1.4, damage ×1.1,
  attack cd ×0.75). Hold-LMB level-1 hero: low point 62–66 %, 66 / 71 / 91 % at the end (was 76–90 / 94–100 %); a lunge-dodging
  bot ends at 83–100 %. 300 s real-input session (`r3_play`): 0 deaths, 2 potions, min 36 % (first horde), 298 kills, level 6,
  0 stalls, 60 fps median (two earlier runs: min 11 % / 50 %, 0 deaths).
- **"Attack stalls"**: bot-side, proven with a 100 ms ring dump of the attack pipeline: every flagged stall was the 4 s walk
  between fights being counted (an enemy arrived, or the bot's first dodge roll at contact cancelled the wind-up).
  `r3_play` now requires 4 s continuously in reach. Sunder also re-aims at its target at impact (soft lock ≤ 1.2 rad, step-in
  ≤ 0.6 m).
- **Loot prep**: `monster:killed` carries `x, z, rank, level, type, family, elite, eliteRank, isElite, isBoss, cause,
  heroKill, noLoot, firstHorde, packTag, clone, summoned, area, warmup …` (contract "carry — as built"); orbs / potionDrops
  unchanged. `G.monsters.atkStats` (attack outcome counters).
- Verified: `node test/smoke.mjs` ok, `node test/pass2.mjs` ok (150 / 300 monsters 60.3 / 60.2 fps Medium, 339 / 355 calls,
  CPU 1.5+2.4 / 3.2+2.4 ms), every `c1_*` / r3 probe above, 0 console errors. Under parallel-agent load one full pass2 run and
  one partial run flaked (the "LMB on enemy" press did not hover the freshly spawned knight → 1 swing); 7 reruns all ok.
- Known: the loot pass's first drop path is not warmed (theirs); the first horde's difficulty swings ±15 % between runs
  (orb luck, where the level-up heal lands).

## Pass 3 stage 1 — perf: monster draw calls (Brief #2, #4) — 2026-10-26
Rendering performance engineer. Files: `src/entities/monsters/render.js` (rewritten core, same public API),
`src/render/shadowMats.js` (+ `partRigShadowMaterials`, `PART_RIG_PARS`), `tools/test/perf/**` (+ pass-2 renderer copy in
`tools/test/perf/legacy/` for before/after via request interception). Contract: pass3.md "perf — as built".
- **One multi-draw per pass for all monsters**: every rig's parts (Body + Glow) in one combined geometry with per-vertex part
  index / size rank / material params; per-actor part matrices + tint/fx in a float record texture fetched by `gl_DrawID`; a
  `THREE.BatchedMesh` carries our draw lists (`WEBGL_multi_draw`). Monster draw calls per frame: 8 (colour, moon, 6 hero-light
  cube faces) whatever the count / mix of types (calls census, Medium 150 mixed: 381 → 8). Cross-fades, scale tracks, tint/fx
  (flash, elite, frozen, chill, burn, poison, charring, hover), bubbles, corpses, sinking, capacity growth, frustum culling kept.
- **Shadows**: shared depth / distance materials with the same fetch; per-rig part budgets (Medium cube 3 / moon 8, High 7 /
  all) became index-range prefixes (index blocks sorted by part size) — triangles per frame identical to pass 2.
- **Death breakups** drawn by the renderer (one record per part, FX debris physics + look, shared FX budget): a mass kill no
  longer adds an InstancedMesh draw per rig part per pass (`?mondebris=fx` = old path for A/B).
- **Warm-up**: degenerate record in the near prefix for 3 frames (boot, `game:ready`, `area:enter`, `quality:changed`): 17 types
  × 4 presets first spawn → no monster program compiled, worst frame 16.8 ms.
- Verified (machine shared with other agents' Chromes, load 25–70: sequential fps runs are noise, so legacy and new were also run
  **concurrently**, `test/perf/ab.mjs`): total calls Medium 30/150/300 mixed 579/590/591 → 205/212/223, all 12 types 695 → 199;
  High 150 mixed 877 → 234, all 12 types 2171 → 323; Low 150 262 → 119. CPU render ms (concurrent, vsync): Medium all12 4.5 → 2.6,
  mixed300 4.5 → 2.6, High all12 7.3 → 3.6, High mixed150 3.9 → 2.4, Low 2.2 → 1.6. **4× CPU throttle, Medium 150 + skill FX:
  38.7 → 46.2 fps median** (25.6/41.6/38.7 → 33.2/46.2/47.7; cpuRender 23.1 → 17.0 ms); 4× all 12 types 32.3 → 51.5 fps; 4× mass
  deaths (24 explode deaths/s at 150+ alive) 21.7 → 34.7 fps (calls 1437 → 255, cpuRender 40.5 → 18.1). Pixel parity vs pass 2
  (frozen scene, seeded random, fixed clock; control run = noise mask): idle / walk / attack / death / cross-fade / flash / frozen /
  statuses / elite / dying / loose parts ≤ 0.03 % of pixels > 8/255 on Medium and High; breakups identical except where the
  shared debris budget overflows. `smoke` ok, `pass2` ok (150 / 300: 60 fps, 342 / 373 calls), 0 console errors everywhere.
- Known: the throttled target holds at the median, not in every run (the rest of the throttled frame is three's shadow-map scene
  traversal / culling, monster AI, HUD, nav flow field — not the monster renderer, ~3 % of it now); without `WEBGL_multi_draw` three
  falls back to one cheap draw per record.

## Pass 3+4 Stage 1 — Hexweaver (Brief #32, #37, #39, #42, #44, #45, #23) — 2026-10-26
Hexweaver class engineer. Files: `src/skills/hexweaver.js` (9 spells + 10 mods, `HEX` tunables, debug + F2 **Hexweaver**),
`src/skills/hexFx.js` (instanced streaks, glows, comets, blasts, ice crystals, flame walls, rune sigils, storm cloud — one draw
call each, warmed up incl. one composer frame), tests `tools/test/hexweaver/`. Small shared edits: `src/skills/index.js`
(register), `src/audio/recipes/skills.js` + `docs/AUDIO.md` (`skill_cinderBolt_split`, `skill_heavensBreak_frost`),
`src/skills/skillSystem.js` (opt-in `los: true` line-of-fire hook for LMB attack mode), `docs/contracts/pass3.md` (as built).
- Spells: Cinder Bolt (orange homing bolt from the staff tip / hand, bursts on impact + burn, ~2.85 casts/s, 3 Mana), Rime Burst
  (frost nova: ice-spike eruption ring, frost sigil, freeze inside 3.8 m, chill outside, shatter deaths), Arc Lash (6-target
  chain lightning hopping every 55 ms, shock), Veil Step (blink ≤ 12 m with veil sigils + streak, nav-region safe, i-frames),
  Pyre Line (8.5 m flame-wall billboards across the aim, burning ticks, lights), Ember Comet (gold marker → molten comet with a
  fire tail kept on screen → blast, knockback, burning ground, hit-stop 0.1 + big shake), Shardstorm (9 piercing ice shards),
  Stormcall (6 s storm ring + cloud vortex, a sky strike every 0.27 s), Heaven's Break (12 comets over r 6.2). Mods all change
  behaviour (numbers below). Fire kills burn to ash, frost kills shatter, lightning shocks; every spell lights the scene.
- Verified (`cd tools && node test/hexweaver/hex.mjs` → OK, 0 console errors; screenshots / sheets `tools/test/out/hexweaver/`):
  level-1 Hexweaver vs the first horde by REAL input (hold LMB = Cinder Bolt, RMB = Rime Burst once level 2 arrives mid-fight):
  36/36 cleared, horde gone in ~10–15 s, 0 deaths, lowest life 34–84 % over runs, Mana never below 83; LMB hold 2.84 casts/s,
  Shift+LMB in place (0 m), RMB nova, key Veil Step 6.5 m, F2 toggles, every tooltip live. Level 20 (rare ilvl-20 gear) vs
  30-pack (24 ghouls, 3 knights, 3 archers, level 16, found-gear scaling): dead in 7.3–8.4 s, 6 skills used, kills credited to
  5–6 skills, ash + shatter + explode deaths. Mods off → on: boltSplit bolts 1 → 4 (targets 1 → 3–4), boltRicochet targets
  1 → 5, novaFrostField frost fields 0 → 1 and frozen/chilled 2–3 → 7–8 of 8 two s later, arcStorm targets 6 → 25–26 (13–14
  forks), blinkNova novas 0 → 2 (22–26 frost hits), pyreRing struck sectors 0–3 → 7–8 of 8 (tongues at 5.0 m around the hero),
  cometTriple comets 1 → 3, shardOrbit orbiting shards 0 → 9 (31–35 orbit hits), stormChain hits per strike 1.0 → 2.0,
  heavensFrost frozen 0 → 10–14, fire → frost damage. Perf (Medium, 150-monster crowd, vsync, other agents running): base
  60 fps, 349–359 calls, CPU 4.2–5.2 ms; spell spam 5.1–5.8 casts/s with split/ricochet/arcStorm/cometTriple/field/chain on
  (every FX budget saturated: 2.1k particles, 24 bolts, 14 flashes): 60 fps, 373–499 calls, CPU 5.4–6.4 ms.
  `firstuse.mjs`: 0 new shader programs and no frame over 16.8 ms on the first cast of every spell / mod variant (a 367 ms
  first-Rime-Burst stall was fixed by rendering one composer frame in the warm-up). `los.mjs` 6/6 targets behind obstacles
  reached and killed. `smoke.mjs` ok (0 errors / GL warnings), `pass2.mjs` ok.
- Known: 15+ frozen enemies shattering in one frame (monster manager death style) still bloom white for ~0.2 s; a target
  hugging a wall can absorb bolts into the wall cell behind it (combat projectile wall test); pass2's full run once failed its
  "LMB on enemy" check because the rare gear its pack phase equips one-shots the level-30 knight (passes alone and on rerun).

## Pass 3 — lead-items integration: the loot loop, upgrades, balance with real gear (Brief #2, #9, #35, #70–#82, #111, #115, #119.3/.4/.9) — 2026-10-26
Lead (items). Integration of the stage-1 loot / inventory / talents / carry / perf work; contract "lead-items — as built" in
docs/contracts/pass3.md. Evidence: `tools/test/out/pass3/`, `tools/test/out/balance/`.
- **The loop by real input** (`tools/test/pass3.mjs loop`): hold LMB on a pack → a rare chest pops out of a corpse (beam + hum +
  label, `loot_drop_rare`) → click its label → the hero walks and picks it up (`loot_item_pickup`) → I → it carries the green ▲ →
  drag onto the paper doll → the hero wears `chest_a` (close-ups before / after) → armour 33 → 43–48, life up, rows flash.
  Every chain link was already wired by stage 1; fixed glue: `G.debug.equipItem` now goes through `G.equipment` (2h / off-hand /
  ring rules), drops in flight are not hoverable (the ground tooltip covered the legendary moment).
- **Upgrade markers** (new, `src/items/upgrade.js` pure + `G.upgrades`): armour / jewellery by item power, weapons by tooltip DPS
  (a two-hander must also out-power weapon + off-hand, an off-hand next to a worn two-hander never is); green ▲ on ground labels
  (the nearest 6 magic upgrades within 16 m are labelled without Alt) and on bag / stash items; the first upgrade picked up shows "press I, then right-click
  it to equip" once. The balance sim / bot equip by the same rule.
- **First minute**: the opening horde rolls items at × 1.75 (`rollDrops itemChanceMult`) on top of the guaranteed reward. Real
  input (`test/pass3/firstminute.mjs`): first drop 6–8 s, first upgrade on the ground 6–8 s, reward fountain 15–18 s, 9–15 items,
  first upgrade worn at 25–31 s (bot clicking speed), DPS 6.2 → 9.8–15.
- **Balance with real gear**: `scaling.GEAR.mode` = 'found' by default; found gear ramp × 2.1 by level 5 (a hero who wears the ▲
  upgrades); `expectedPower(L) = 10 (L − 1)`; elite life × (0.6 + 0.4 · power / expected) — the starter crutch only while the
  equipped item power trails the curve. `tools/test/balance/sim.mjs` (real drop tables, 16 seeds × 3 classes): Ironclad reference
  Sunder hits ghoul 1.07–1.25 at levels 2 and 4–13 (0.89 at 3, the horde-reward spike), knight 5.2–6.0, mini-boss 35–40, 33–40
  standard hits survived; Hexweaver / Gravecaller equivalent ghoul 1.0–1.3. Browser bot (`balance/bot.mjs`, real mouse hold-LMB,
  first pack = the real first horde, × 3 compression of XP AND drops): Ironclad level 1 → 12 in 4.5 min (22 packs, 3 deaths, 5
  potions), median Sunder hits ghoul 1–2 at every level, knight 5–7 at levels 5–9, gear power on the expected curve; Hexweaver
  1 → 12 in 4.5 min (6 deaths). The same bot that NEVER equips: ghoul 4–5 hits from level 5, 26 deaths in 32 packs, stuck at
  level 8 after 7 min — gear is what makes level-appropriate content survivable (`pass3.mjs harder`: a level-6
  champion pack kills a starter level-5 hero in ~3 s and is cleared in 5–9 s, without dying, with gear from 200 real kill drops).
- **Durability**: mild, death only (−10 % of max on every worn item, floor 1 until the pass-6 blacksmith; death-screen line).
- **#119.3** (`pass3.mjs legendary`): Anvil Drop by key = 1 anvil → Anvilheart drops from a REAL kill (`G.debug.forceNextDrop` queues
  it on the kill path): beam + label, `loot_drop_legendary`, slow-mo 0.25, picked up by its label, right-click equipped →
  `anvilTriple` active → Anvil Drop by key = 3 anvils (contact sheets `legendary_anvil_before/after_sheet.jpg`,
  `legendary_drop_sheet.jpg`). **#119.4** (`loop`): chest on the model. **#119.9 partial** (`reload`): bag, equipment, stash, gold,
  materials, talents, skill bar, model + stats identical after reload → Continue (real click).
- Also verified in `pass3.mjs`: Alt shows all 7 labels, Z hides commons (toast, saved), Alt + filter 3; gold walked over → +195;
  full bag → "Inventory full" + `ui_error`, item stays; dragging a two-hander onto the weapon slot moves the shield to the bag (model,
  blocked slot), right-clicking the shield pushes the two-hander back; tooltip compare (4 ▲/▼ lines) + Shift side by side; death
  wear; F2 Loot / Inventory / Talents / Combat sections + "Equip all upgrades ▲" (real click); **Brief #2: 150 monsters + 67 drops on
  screen, Medium, 60 fps (vsync cap; other agents' Chromes running), 304–323 draw calls, CPU 0.7–0.9 + 2.2–2.7 ms**.
- **First use**: the inventory sheet + portrait + a tooltip are pre-rendered invisibly on `area:enter` — first open 50 ms frame →
  none above 17.3 ms, first portrait render 17 ms → 0, first ground tooltip 12.6 → 2.3 ms (`test/pass3/firstuse.mjs`,
  `openprobe2.mjs`).
- Tests also touched: `pass2.mjs` (gear-mode restore, 2.3 s LMB hold — the recurring flake), `loot/loot.mjs` (labels incl. magic
  upgrades; fountain counts spawned drops), `combat/ttk.mjs` (found-mode bands; the sim is the authority), new
  `test/unit/upgrade.test.mjs` (6 tests).
- Verified (final runs, with the other pass agents' new systems already in the tree): `node test/pass3.mjs` → PASS3 OK (all 12
  phases, 41 checks, 0 console errors; 150 monsters + 67 drops 45–60 fps under parallel load); `smoke.mjs` full + `--quick` ok;
  `pass2.mjs` full ok (150 / 300 monsters 60.3 / 60.4 fps); `loot/loot.mjs` ok; `inventory/inventory.mjs` 60/60;
  `talents/verify.mjs` ALL OK; `node --test test/unit/` 47/48 — the new `upgrade.test.mjs` 6/6, the one failure is the quests data
  test (`src/data/text/quests.js` is being edited by the quests agent); `combat/ttk.mjs` ok; `balance/sim.mjs` all targets hold.
- Known: the bot packs are fought with the LMB skill only and no dodging, so their deaths over-state the danger for a player; the
  level-3/4 knight still takes 8–11 Sunder hits in the bot before the gear catches up (the first-horde reward weapon covers ghouls,
  not knights); an Ironclad may be told a staff is its upgrade (weapons are compared by DPS for every class — any class can use
  anything); with `autostart` the first key press in play pays the AudioContext creation (~200 ms, normally on the title screen).

## Pass 4 — classes: three playable classes, class balance, game feel (lead-classes; Brief #31–#45, #2, #119.1) — 2026-10-26
Lead (classes). Owns `src/skills/hexweaver.js`, `hexFx.js`, `gravecaller.js`, `graveFx.js`, `minions.js`, `src/data/classes.js`;
contract "lead-classes — as built" in docs/contracts/pass3.md. Evidence: `tools/test/out/pass4/` (report.json, per-class folders,
contact sheets).
- **All three classes playable end to end, verified in real Chrome** (`tools/test/pass4.mjs create,progress`): title → New Game →
  creation screen: class card selects the class GLB in the rotating preview (turns 0.42 rad in 1.2 s), name, Begin → starter
  gear as real items (Ironclad sword + plank shield, Hexweaver gnarled staff, Gravecaller bone wand), default bar, resource (Rage
  0, Mana 100, Essence 30). Level 1 → 20: every skill unlocks at its DESIGN §4 level, lands in the first free slot with a
  "New skill" toast, the bar is full at 20, 19 talent points; K lists 9 cards per class, N 18 nodes. Resources: Rage +28 from two
  Sunders, −13 after 5 s idle; Mana regenerates 14 in 2 s (7 / s), Cinder Bolt costs 3; Essence +4.5 per kill, no decay.
- **Every class mod measured three ways** (`pass4.mjs mods,talents,legendary`, `pass4/mods4.mjs`): all 29 (17 legendary + 12
  talent) toggled with `G.stats.addMod` off → on, each with a number that changes and off/on screenshots; the 12 talent mods
  again through the real talent node (row gates + requirements via `G.talents.learn`, 6 points spent); 9 legendary mods through a
  generated legendary equipped by `G.equipment` (Anvilheart, Cinderstep Greaves, Pauldrons of the Falling Sky, Crown of the
  Thrice-Burned, Wand of Restless Embers, Girdle of the Pyre, Crown of Brittle Kings, Marrowlord's Grip, Effigy of Many). Stat
  talent nodes move `G.stats` (e.g. Gravecaller crit, Essence gain, minion damage / life, element %).
- **Balance + feel by real input** (bots in `pass4/lib4.mjs`: real mouse / keys, class policies, Iron Cyclone held, Veil Step
  escapes, Bonewake on corpses, a 60 % telegraph-dodge habit; screencast → contact sheets, looked at):
  - Gravecaller: Bone Shards no longer stagger (stun-locked a rare elite: 0 damage taken), 120 % over a ±18° fan, quicker casts;
    Bonewake raises in a snap (clip 1.75×); skeletons 120 % weapon damage (were 80 %). Enemies now go for the hero unless an ally
    blocks them (`ai.js ENEMY_PREF`): before, the first horde never touched a Gravecaller with skeletons up (0–9 damage); now the
    skeletons intercept and flank (2–12 of 36 kills) and the horde still bites (lowest life 33–100 %, cleared 15–23 s).
  - Hexweaver: Cinder Bolt 150 → 130 % (2.6× Sunder single target at equal weapon); comet rune inside the gold marker (no double
    ring), fainter Stormcall / Heaven's Break sigils. First horde 10–12.5 s (one 22.8 s outlier at 1 % life); glass cannon: 28–39 %
    lowest life without dodging.
  - Ironclad (`feel.js`): Sunder 160 → 200 %, Iron Cyclone 15 → 11 Rage / s, Skyfall cd 7 → 5.5 s; `VAMPIRIC` bank refill 2 → 1.2 % / s.
    With the items lead's found-gear curve a level-10 rare vampiric elite outlasted 70 s of Sunder; now 39 s (no dodging). First
    horde 11–15 s, lowest life 30–79 %.
  - Burn kills are credited to the skill that lit the fire (`status.js` burn `sid`), so "kills per skill" no longer shows "?".
  - `pass4/dps.mjs` level 10, same seeded gear: LMB single target Ironclad 50 · Hexweaver 88 · Gravecaller 60 / s (per weapon
    point the Ironclad and the Hexweaver are equal; the staff is a two-hander); 24-ghoul pack 7.3 / 2.2 / 2.3 s. Mid-level fights
    (`pass4/fight.mjs`, seeded gear, found curve): level-8 mixed pack Hexweaver 6–7 s, Gravecaller 10–15 s, Ironclad ~30 s; level-10
    rare elite Hexweaver 17–24 s, Gravecaller 20–34 s, Ironclad 39 s.
- **Tests**: new `tools/test/pass4.mjs` (+ `pass4/lib4.mjs`, `page4.mjs`, `mods4.mjs`, `horde.mjs`, `fight.mjs`, `dps.mjs`). Final full
  run → **PASS4 OK, 0 console errors** (`tools/test/out/pass4/report.json`, 46 screenshots / sheets per class, all looked at):
  create ×3; progress ×3; first horde by real input Ironclad 19.1 s (lowest 49 %), Hexweaver 12.1 s (100 %), Gravecaller 18.8 s
  (66 %, 10 skeleton kills); every skill of every class mid-effect; 29 / 29 mods changed (off → on numbers in the report, e.g.
  cyclonePull 0.01 → 3.37 m pulled, quakeTrident 1 → 3 fissures, arcStorm 6 → 26 targets, heavensFrost 0 → 3 frozen and fire →
  frost, blastPull 5.2 → 0.96 m at the burst, golemTrio 1 → 3, legionMages 0 → 5 mages, wailDrain 5 → 54 Essence); 12 / 12 talent
  nodes change their skill; 9 / 9 equipped legendaries; **#119.1 30-pack** (level 20, seeded rare ilvl-20 gear, 24 ghouls + 3 knights
  + 3 archers at level 16, real input): Ironclad 12.8 s, kills by 5 skills (Anvil Drop 15, Cyclone 6, Skyfall 5, Sunder 2,
  Earthsplitter 1); Hexweaver 6.7 s, 5 skills (Pyre Line 8, Ember Comet 8, Rime Burst 6, Arc Lash 4, Cinder Bolt 4); Gravecaller
  22.2 s (two kiting archers chased by the army), 5 skills (Barrow Golem 12, Carrion Blast 7, Bonewake skeletons 5, Bone Shards 4,
  Pale Legion 2); nobody below 84 %. **Brief #2 on Medium** (150 aggressive monsters): Hexweaver + spell spam (5.6 casts/s, split /
  ricochet / arcStorm / triple comet / frost field / chain mods) 60 fps, 358 calls, CPU 2.4 + 3.0 ms; Gravecaller + 8 skeletons +
  golem + spam 60 fps, 327 calls, CPU 2.7 + 3.7 ms; Ironclad + Earthsplitter / Anvil / Skyfall spam 60 fps, 440 calls, CPU 1.7 +
  2.9 ms (an earlier run under heavier parallel load: 31–46 fps at the same 5–7.5 ms CPU — GPU contention from other agents).
  Regressions after all game changes: `smoke.mjs --quick` ok, `pass2.mjs` ok (150 monsters 60.4 fps); `talents/data.test.mjs` 3/3;
  `node --test test/unit/` 47/48 (the quests data test belongs to the quests agent).
- Known: the Ironclad stays the slowest class against rare elites (39 s vs ~20 s; with a dodge habit the bot cancels so many
  swings it does not finish in 70 s) and at mid-level pack clear (~30 s vs 6–15 s) — melee must stand in reach and the casters
  carry two-handers; the next lever is the found-gear curve / Ironclad AoE uptime. The Hexweaver's first horde varies the most
  (lowest life 1–100 % across runs). `balance/sim.mjs` / `combat/ttk.mjs` still compute "reference Sunder hits" at 160 % (scaling.js
  `REFERENCE.sunderPct`) while Sunder now hits 200 %. Bone mages still show the skeleton's sword (the renderer cannot hide one part per
  type). Pale Legion's 26 m ground sigil dominates the screen for ~2 s (left as the ultimate's moment).

## Pass 8/9 atmosphere+audio — areas × presets, audio wiring, weather, performance, loading screen, README (lead-atmosphere; Brief #2, #3, #5, #16, #22–#24, #26, #28, #104–#109) — 2026-10-26

- **Area × preset gallery** (`tools/test/atmo/gallery.mjs`, every area at Low / Medium / High, screenshots looked at, mean
  luminance + draw calls + CPU per shot): town, Grey Fields, bell tower, catacombs L1–L3 + cistern, hollow L1–L2, Ash Throne,
  rift all render on every preset, each with its own palette (grey-ash night + amber fire, moonlit violet stone, teal-green
  wet stone + candle niches, ember haze + lava, burning sky, violet void). Darkest scene: Low rift, mean luminance 0.05
  (readable, never black). Medium: 164–606 calls, CPU 2.0–4.1 ms, 60 fps everywhere.
- **Fixes after looking**: bell tower was washed-out lavender (hemi 1.0 → 0.6, moon 3.4 → 2.6, overhead fill 16 → 9,
  contrast 1.15 → 1.22); catacomb candle-niche walls blew out under bloom (niche light 20 → 13, raised to 1.9 m; bloom
  0.8 → 0.65, threshold 0.85 — also re-themes the rift crypt); dungeon / cistern water looked like polka dots (sheen
  replaced by thin domain-warped caustic lines with patchy modulation, `makeWaterMaterial`); hollow a touch more contrast
  (hemi 0.7 → 0.62, contrast 1.2); Ash Throne bloom 0.75 → 0.62; the quest-marker gem was a flat pale quad on Low (no
  bloom) → per-facet shading baked into vertex colours (`src/quests/markers.js`). Title corner label "v0.1 · Pass 1" → "v1.0".
  Final gallery after the fixes: 30 / 30 shots render, 0 console errors; Low min luminance 0.066 (rift), bell tower 0.094,
  hollow 0.072.
- **Audio** (`tools/test/audio-tour.mjs`, 48 checks, all OK; every area audible on its own, master RMS 0.04–0.11): music theme + ambience bed switch per area (town, greyfields,
  belltower, catacombs, cistern level, hollow, ashthrone, rift); footsteps by surface — grass / stone / dirt / ash in the Grey
  Fields, stone + dirt in town, water in the cistern pool, ash + stone in the hollow (hollow `surfaceAt` was ~90 % 'stone';
  now mostly 'ash' with bare-rock patches); a 40-monster fight drives the music intensity to 1.0; kills → death-style
  sounds, drops → `loot_drop_common/magic/rare/legendary`, gold, potion; Bell Warden intro → music boss layer 1, phase 2 →
  layer 2, kill → off + stinger (bosses drive music through `boss:intro / boss:phase / boss:killed`); the Mother's fight →
  'cistern' ambience + boss layer; the ending → 'ending' theme; water footsteps also in catacomb pools; NPC talk + UI open /
  close sounds; #109: 30 rapid volume changes + master mute, Low → High → Medium switches, 150 monster deaths + 400 one-shots
  in 2 s → same AudioContext, 'running', ≤ 38/48 voices, master never NaN, a fresh sound peaks at 0.56 afterwards;
  **0 unknown sound ids** (resolver now maps `_cast/_swing/_start/_impact/_spawn/_hit` suffixes to the base recipe and
  `elite_spawn` → `elite_aggro`; the companion's `skill_*_cast` ids and the cursed-chest ambush were unknown before),
  0 render errors, 0 console errors. Static check: all 27 skills have a recipe; every dynamic id family exists.
- **Weather** (`tools/test/atmo/weather.mjs`): ash → rain → storm at 60 fps (264–268 calls, CPU ~4.1 ms), lightning flash
  lifts the scene luminance 0.17 → 0.25 with `world_lightning` + `world_thunder`; rain bed on in rain / storm; leaving the
  Grey Fields resets the weather, the fog and the rain bed.
- **Performance** (`tools/test/atmo/perf150.mjs`, 150 mixed monsters around the hero, god mode): Medium — Grey Fields 60 fps,
  272 calls, 1.22M tris, CPU 3.95 ms; catacombs 60 fps, 229 calls, CPU 3.05 ms; hollow 60 fps, 298 calls, CPU 3.84 ms; Grey
  Fields storm 60 fps, 291 calls, CPU 4.99 ms. Low — 60 fps, 136–150 calls, CPU 2.8–3.3 ms. High — 60 fps / 528 calls /
  3.1M tris / CPU 4.9 ms in a quiet moment; 32 fps with the same CPU (6.8 ms) while other agents loaded the GPU (GPU
  contention, not a regression: hollow High 54–58 fps in the same run).
- **Loading screen** (Brief #104): `AREA_LORE` 2–4 lines for every area (Silt Abbot, Mother, Slagjaw, Varkhul, Harrowgast,
  Bell Warden…), new `AREA_TIPS` per area (shown half the time on that area's screen), 11 new general tips (talking, quest
  marks, services, boss phases / tells / reset, difficulty, storms, portal).
- **README**: rewritten — requirements, single start command, every default binding read from `src/core/settings.js`
  (no conflicts: I inventory, B companion), the whole journey, bosses, town and economy, world systems, quests, difficulty,
  rifts, modes, atmosphere / audio, preset contents, updated project structure, all pass 5–9 test commands, debug hooks.
- Regression: `smoke.mjs --quick` ok, `integration.mjs` ok (loading-screen tips + lore).

## Pass 6/7 town+rift — integration lead: town, NPC ↔ quests, economy, stash, waypoints + difficulty, rift, modes, save (Brief #12, #17, #18, #83–#87, #90–#93, #95, #110, #112, #119.6–#119.9) — 2026-10-26
Lead (town / economy / progression UI / rift / modes / save). Wired and verified the stage-1 systems end to end by real
input; evidence `tools/test/out/townflow/` (report.json + screenshots, all looked at).
- **New end-to-end test** `tools/test/townflow.mjs` (`--only econ,stash,diff,quests,travel,effects,demo,companion,rift,riftportal,
  death,save`, `--quality=`, `--cls=`). Real mouse / keys for everything a player does: hover + click NPCs → dialogue option
  buttons → economy panels; click the stash chest, ctrl-click into the stash; click waypoint stones → panel rows / tier
  buttons; click-to-move through the gate; T + click the portal; click the rift obelisk → "Open the Rift"; Shift+LMB + 1–3 in
  the rift; F3; B; death screen buttons; title "Continue" after a reload. Final full run after every fix (Ironclad, Medium): **TOWNFLOW OK 46/46,
  0 console errors, 356 s** (earlier full runs: 46/46 in 212 s and 289 s; 44/44 in 488 s under load average ~350):
  - #119.6 in town via the NPCs: Mirela (click → Trade) buy potion + scroll (4→5, 3→4), buy a stock item (−44 gold exactly), sell by
    right-click (+33), Gamble tab → ring revealed into the bag (−720); Aldric (click → Blacksmith) salvage a rare → scrap 0→2,
    dust 0→3; Oda (click → Heal) restore life 30 % → 100 %.
  - Stash chest click → `stash` panel, ctrl-click moves a bag item in; the stash is shared by a second character (`town/edge.mjs`).
  - Difficulty: town waypoint stone → panel → Nightmare tier button (level 12 unlocks it) → `character.difficulty`; selector panel
    card → back to Normal. Effects measured: level-10 ghoul life 68 → 169 (×2.49, data ×2.5); champion drops over 400 rolls with the
    loot system's own context: mean ilvl 10 → 16, rares 73 → 91, gold 22.6k → 31.2k.
  - Quests through dialogue: Bell Warden flag → click Oda → The Silent Bell done (+3000 xp, +600 gold, "Quest Complete") and
    Beneath the Chapel handed out + tracked; Aldric hands out A Name in Ash; J opens the log. Fresh character (`town/freshflow.mjs`):
    horde → quest 1 done → marker "To Emberwatch" at the gate → town → Oda shows "!" → click → The Silent Bell active.
  - #119.7: gate walk town → Grey Fields; walking up to Fields Road discovers it; stone → Emberwatch row → town; town stone → Fields
    Road row → beside the stone (2.6 m); T → portal (scroll 4→3) → click it → Emberwatch with the blue return portal → click it →
    the same Grey Fields spot (0.00 m).
  - #119.8: obelisk click → rift dialog → Open the Rift → rift level 12; 6 rounds of real fighting = 48–62 kills = 11–13 % (HUD
    fill 0 → 34–37 px); then hero-credited kills → 100 % → guardian (Ninefold Maw / Grieving Colossus, boss bar) → killed → loot
    explosion (+20–23 drops) + "Rift Complete"; clicking drops picks them up (bag 8 → 10); portal home → click it → Emberwatch;
    `stats.riftsCompleted` 1. T inside a rift: toast, T again → Emberwatch, scrolls unchanged, no saved portal, run ended.
  - F3 demo 20 s: 43–56 kills, 8–13 casts, HUD hidden, orbit camera; F3 hands control back. B companion (Isolde the Hexweaver):
    15–22 hits, 7–10 kills, 12–18 casts in 10 s; B dismisses.
  - Death → "Return to town" → Emberwatch, alive, full life.
  - #119.9: real page reload → title Continue → name, class, level, xp, gold, materials, scrolls, potions, 18 bag + 1 stash + 11
    worn items (uids), quest states, flags, waypoints, difficulty, talents, area all identical, position 0.00 m off.
- **Integration bugs fixed**:
  1. Rift guardians set story flags: `G.quests` called `bossDefeated` for every `boss:killed`, so a guardian set
     `flags.<guardianId>`, and a fallback guardian rig (types `slagjaw` / `siltAbbot`) would have set `flags.slagjaw` /
     `flags.siltAbbot` — opening the Hollow throne gate / the deep stair and suppressing the real mini-boss. Now `boss:killed`
     from a `rank 'guardian'` actor is ignored and no mini-boss type killed inside area `rift` counts (`src/quests/index.js`).
  2. Town portal inside a rift: the scroll anchored a return portal to a rift seed (coming back rebuilt the rift as a fresh run
     with a new 10:00 timer and full packs). Now T / the scroll button in a rift asks once and a second press within 3 s
     abandons the run through `G.rift.goHome()` (no scroll used, no saved portal) (`src/worldsys/portal.js`; README row).
  3. After the guardian died, surviving rift elites (seen: a Teleporting / Shielding rare) stood on the loot and swallowed the
     click on the portal home (enemy attack outranks objects). Now the rift dies with its guardian: 1.4 s after the kill every
     enemy within 30 m crumbles to ash, no loot / XP (`src/rift/index.js` `_complete`, same as the collapse path).
     `rift/rift.mjs --only full` OK (26 guardian drops, home), townflow rift 8/8 with the portal reached on the first click.
  4. Polish: the waypoint panel's injected Difficulty button moved from the title bar into the footer beside Close
     (`src/ui/difficulty.js`); `progression/ui.mjs` still finds it.
- **Edge checks** (`tools/test/town/edge.mjs`, Low): rift death → Rise at checkpoint keeps the same run (timer running); reload
  inside a rift → Continue lands in Emberwatch, no run; rift death → Return to town ends the run; shared stash between characters.
  `tools/test/rift/presets.mjs`: town + rift render at Low (327 / 121 calls, CPU 2.6 / 2.7 ms, luminance 0.155 / 0.070) and High
  (612 / 203 calls, CPU 4.1 / 2.7 ms, 0.190 / 0.069), 0 errors.
- Perf during the flow (Medium, loaded machine): town 60 fps, 608 calls, CPU 0.95 + 3.69 ms; demo fight 60 fps, 295 calls,
  CPU 1.34 + 3.53 ms; rift 60 fps, 180 calls, CPU 0.98 + 1.74 ms.
- Companion across loads (`tools/test/modes/travel.mjs`): B in the Grey Fields → follows into Emberwatch, into a rift and home
  again, comes back after reload + Continue, B dismisses — 6/6, 0 errors.
- Regressions after the fixes: `smoke.mjs --quick` ok (final); `pass3.mjs --only reload` PASS3 OK; `progression/quick.mjs`,
  `side.mjs`, `main.mjs`, `ui.mjs`, `diff.mjs` ok (0 errors); `economy/quick.mjs` all PASS; `rift/rift.mjs --only full` and
  `--only expire` OK; `modes/modes.mjs --only photo` OK.
- Known: quests are offered / turned in automatically when a dialogue opens (the explicit Quest buttons mostly read "ask");
  the full-run stall seen once was a 30 s screenshot timeout under load average ~350 (screenshots are now retried and never
  fail a run); the rift's later progress in the test uses one-hit hero-credited kills after the real-input rounds (a full real
  clear takes ~5 min, see `rift/riftbot.mjs`; after 40 such rounds the test jumps the bar to 97 % with `riftProgress`, the last
  kills still cross 100 %). Second full run, Gravecaller on High: 42/43, the miss was that accelerate loop (fixed by the jump);
  `--only rift --cls=gravecaller --quality=high` then 8/8 incl. clicking a guardian drop into the bag. Hexweaver on Low after all
  fixes: **46/46, 0 errors, 200 s** (`tools/test/out/townflow/hexweaver_low/`).

## Pass 5 journey — the whole game start → finish (lead; Brief #12–#20, #63–#69, #92, #97, #111, #119.5/.7/.9) — 2026-10-26

- **What**: `tools/test/journey.mjs`, one real session through every area, entrance, boss and quest of the game (debug
  assists only for hero level / rare gear per area, god mode outside boss fights, and teleporting to a few metres from a
  goal before WALKING the rest — entrances, waypoints, portals and arena triggers fire by themselves). Stages `start town
  chapel warden portal cat1 cat2 cat3 mother hollow1 hollow2 throne ending` (`--from/--to`, `--cls`, `--god`, `--seed`,
  `--underlevel`). Path: new Ironclad → first horde killed by the bot (quest 1 on `horde:cleared`) → Fields Road
  waypoint discovered by walking up → walk through the Emberwatch gate → Oda via the real dialogue panel → waypoint panel
  + travel back → chapel (quest step) → catacomb stairs refuse with the toast → bell-tower door → **Bell Warden** (mortal,
  3 phases, loot explosion with a legendary, flag, quest step) → **town portal** out, Oda turn-in + next quest, portal
  back to the exact spot → stairs now open → catacombs L1 → L2 (waypoint, **Silt Abbot** killed by the bot, key, grate)
  → **waypoint** to town and back → **save → page reload → Continue** (area, flags, quests, open stairs kept) → L3 →
  cistern → **Mother of the Drowned** (mortal, flood hook) → portal to Oda and back into the cistern → passage → hollow
  L1 (waypoint) → L2 → **Slagjaw** (bot) → gate → Ash Throne → **Varkhul** (mortal, floor break r 13.5 → 9.5, lava rise
  → 7.5, hero and arena centre stay walkable) → **ending** (narration with music `ending`, credits, card) → back in
  Emberwatch with all six main quests done and the next tier open.
- **Integration fixes**: quest tracker hands the focus marker to a newly started quest when the tracked one only waits
  for its turn-in (`src/quests/index.js`: in the Hollow the marker pointed at "Return to Oda" instead of Slagjaw); locked
  entrance hint toast at most every 8 s per entrance (`src/world/world.js`; a fight at the Ash Throne gate toasted 3× in
  40 s); map / minimap stairs inside multi-level areas read "<Area> — Level n" (`src/ui/hud/areaMap.js`; L2's up stairs
  read only "The Drowned Catacombs").
- **Boss balance finding + retune**: the stage-1 balance bot (`bosses/defeat.mjs`) and my first journey bot set
  `G.skills._setAttack`, but the attack mode drops itself unless the physical LMB is held — so every measured boss fight
  ran on bar skills only. With the LMB actually swinging (bot fixed in both scripts) heroes finished bosses far faster
  than intended (Ironclad: Warden 37 s, Varkhul 40 s; Gravecaller: Mother 35 s, Varkhul 52 s; Hexweaver Varkhul 177 s / 7
  potions). Retune (`src/bosses/*.js` hpMul/dmgMul): Bell Warden 1.0/4.5 → 1.5/3.9, Mother 0.95/4.4 → 1.35/4.0, Varkhul
  1.0/3.2 → 1.3/2.5 (an intermediate 1.5/2.9 killed both casters at 16 % in phase 3). Mortal fights after the retune
  (hero = boss level +1, rare gear, dodge bot; casters keep ~9 m and save mana for the primary), every one won without a
  death: **Warden** Ironclad 62–69 s (0–2 potions), Hexweaver 131 s (3), Gravecaller 131 s (2); **Mother** Ironclad
  55–62 s (0), Hexweaver 82 s (3), Gravecaller 50 s (2); **Varkhul** Ironclad 60 s (0), Gravecaller 115 s (3), Hexweaver
  177 s (6). Every boss showed all 3 phases, the boss music layer 1 → 2 → 3 → 0, its loot explosion (≥ 1 legendary) and
  its flag. Death path (Varkhul phase 3, probe + bot runs): rise on the arrival ledge, the cooled-crust column rises in
  ~2.5 s (ledge and centre in one nav region), walk back, the boss waits at its phase top (33 %), fight resumes.
- **Pass 3+4 fix round 1 (classes)** — details in docs/contracts/pass3.md "Fix round (classes side, pass 3+4)": pre-impact
  dodge refunds the cost + cooldown for every class (Bonewake still rises instead); Hexweaver life 85 → 95; pyreRing
  erupts over the whole disc; fire impacts (Ember Comet, Heaven's Break, Cinder Bolt) toned down so enemies stay readable;
  Heaven's Break rains steeply from above, first hit ~1.1 s; Gravecaller allies glow cold cyan (no longer read as the green
  Bloated Corpse), ally bars only when hurt, minions catch up at up to 1.2 × hero speed; `pass4.mjs` retries a
  CPU-starved horde / pack death once and revives the hero before later phases (no cascading false FAILs).

### Pass 3+4 fix round 1 — items side (details: `docs/contracts/pass3.md` "Fix round (items side)")
- `pass3.mjs` "harder" (Brief #115) green again: the found-gear bot picks up / wears the ▲ upgrades best-first like a player
  (+ the 3 elite packs met by level 5; power 29–33 instead of 16, lowest life 35–75 %), champion affixes fixed (Vampiric + Shielding, 4 champions); flaky gates hardened
  (`pass2` cycloneFireTrail counted during the spin, `smoke` dodge waits up to 2 s under load).
- First horde damage × 1.1 → × 0.9; champion item chance 0.35 → 0.5 (≈ 3.5 items per champion pack).
- Streak banner upper-left, LEVEL UP at 5.5 vh; loot labels keep out of the HUD / open panels / toasts and never overlap;
  panels hide the minimap + tracker they cover; tooltip "Your character" block; saturated rare / legendary beams, soft rare
  disc; rarity halo on bag icons, ember emissive + hashed tint on worn legendaries; stat-row flash survives re-renders.
- **Boss hit flash / hover** (`src/bosses/core.js`): with the LMB swinging several hits per second Varkhul rendered as a
  flat white silhouette (emissive is linear: lerp 0.6 → sRGB ≈ 0xcb on a white-albedo body). Flash lerp 0.6 → 0.06
  (normalised by the material's emissive intensity), intensity +0.7 → +0.1; hover tint 0.18 → 0.1 (the cursor rests on
  the boss for the whole fight). Probe frames `probe_flash_on.png` (0.06: body shading kept, visible lift).
- **Verification** (`cd tools`, real headless Chrome with GPU, Medium, seed 1234): final full run `node test/journey.mjs`
  → **47 / 47 checks, 0 console errors, 0 deaths, 7.1 min** (Ironclad, mortal in boss fights, after the last boss / flash
  edits: Warden 43 s, Mother 65 s, Varkhul 67 s with 1 potion; Silt Abbot 17 s, Slagjaw 25 s; horde 9.6 s). Music / ambience per area recorded: town, greyfields,
  belltower (boss 1 → 2 → 3 → 0), catacombs (L3 arena ambience `cistern`, boss 1 → 2 → 3 → 0), hollow, ashthrone (boss
  layers), `ending`, town; loading screens for every area change (portal, waypoint, stairs, gate, ending → town). Perf on
  arrival: catacombs L1 60 fps, 207 calls, 0.51 M tris, CPU 2.5 ms; hollow L1 60 fps, 286 calls, 0.69 M tris, CPU 3.1 ms.
  Earlier full runs: 42 / 43 (flood check sampled too early → now sampled through the whole fight), 47 / 47 ×4. Per-class
  boss runs as listed above (`journey_<cls>/`). Regressions: `smoke.mjs --quick` ok (twice, after the shared-file edits),
  `bosses/bosses.mjs` ALL PASS (after the last boss edits), `bosses/arenas.mjs` ok (3 arenas + 3 guardians, 0 errors;
  it now skips the ending that Varkhul's death rolls before teleporting to the guardians — it used to time out waiting
  for 'playing'), `progression/main.mjs` ok (chain, ending, reload).
- Known: the dodge bot is a proxy — casters use 3–6 potions on Varkhul and stand in more fire than a careful player; the
  Gravecaller's Bone Shards land all three shards on a boss-sized target (Mother 50 s vs Hexweaver 82 s). The journey
  teleports to within a few metres of each goal, so it does not prove every long walk inside an area (the area owners'
  reach tests do). After the Mother the tracker keeps "Return to Oda" as a second line until the player visits town.

### Final fix round — atmos (audio, lighting / grading / fog, presets, settings, docs) — 2026-10-26
- **Water caustics** (`src/world/dungeon/build.js` `makeWaterMaterial`): the single-scale bright cyan line grid read as
  neon wallpaper and competed with telegraphs. Now two filament layers at unrelated scales / orientations, wider and
  softer lines, a slow patch mask that breaks them up, 0.45× animation speed, half the strength, faded with camera
  distance (`cameraPosition`). The orange telegraphs dominate again in the Mother's cistern.
- **Intro** (`src/ui/intro.js`): cinematic look while it plays: tone-mapping exposure ×1.32, a warmer key light and hemi
  (colour only, so the weather's per-frame intensity changes never fight it), fog / background slightly warmer, grading
  tint warm. Restored with a 0.6 s blend, or dropped if a new area palette arrives. The waypoint and shrine rings are
  hidden during the flight (quest markers already were). Narration 23 px → clamp(24, 1.85vw, 32) px. Mean luminance
  0.146 → 0.20–0.22.
- **Settings → Graphics**: **Brightness** (60–160 %, `settings.brightness` → `G.post.setBrightness`, grading uniform
  `userBright`: gamma on the [0,1] part plus a mild exposure step) and **Render scale** (50–100 %, `settings.renderScale`
  multiplies `G.quality.pixelRatio()`, debounced `G.engine.resize()`). Both persist and are applied at boot.
- **Banner subtitles** (`src/ui/ui.js` `#ui-banner .s`): lighter colour, 19 px, a strong dark text shadow and a soft
  dark backing plate. Boss intro lines (Varkhul on the red throne) and area subtitles are readable on any background.
- **Town hero light**: the bright blob on the awning next to Bram Holt was the carried hero light (36 @ 4 m, about 1 m
  from the roof edge). Area palettes can now set `heroLight {intensity, offsetY}` (`G.world.applyPalette`, default
  36 / 4 m); Emberwatch uses 24 / 4.8 m.
- **Photo mode** (`src/ui/photo.js`): auto focus is on when the mode opens. The focus eases toward the hero while he is
  near the middle of the frame, else toward the ground at the screen centre. `[` `]`, the slider, F and the focus
  buttons switch to manual; G or the "Auto focus" button turns auto back on. The hint stays on one line.
- **Verification** (`cd tools`): `node test/atmo/fix5.mjs` (new; water / intro / settings / banner / town / photo / boss
  → `tools/test/out/atmofix5/`), 0 console errors. Results: rings hidden during the intro and restored after it;
  brightness keys → 1.3 and the uniform follows; render scale 0.8 → 1280 px buffer; both survive a reload; photo focus
  follows the target after a fly with auto on, `[` switches to manual and G back to auto. Also `modes/modes.mjs --only
  photo` OK, `acceptance.mjs --only 10` PASS 6/6, and `smoke.mjs --quick` ok.

## Final — documentation: README for players and reviewers, controls audit — 2026-10-26
- **README.md rewritten** (the doc finisher, no game code changed). It now covers what Ashfall is; the single start
  command (`./start.sh`, then http://localhost:8000 in Chrome, `PORT=` override, 127.0.0.1 bind); requirements; the title
  menu and how saving works; ALL controls; the dialogue, inventory, intro / ending, photo mode and demo mode controls; the
  journey area by area with bosses, mini-bosses and gates; death; town services by panel tab; world systems; quests;
  difficulty tiers with their exact unlock rules; rifts; companion; atmosphere / audio; the three classes with skills and
  unlock levels; the settings tabs and a preset table; the developer tools (F2 sections, F3, P, a URL parameter table,
  console API); and how to run every test (Node 22, from `tools/`, acceptance + smoke + pass2–4 + journey + townflow +
  per-system checks).
- **Controls audit**. Every row was checked against the code:
  - `src/core/settings.js` ACTIONS defaults; `src/core/input.js`;
  - consumers: `entities/player.js` (LMB move / hold, Shift stand, Space dodge, WASD), `skills/skillSystem.js` (slots,
    Shift+LMB, K, buffering), `game/potions.js` (Q), `worldsys/portal.js` (T, rift double press), `ui/inventory/index.js`
    (I / C), `ui/talents.js` (N), `ui/quests.js` (J), `ui/hud.js` (Tab), `loot/lootSystem.js` (Alt, Z), `ui/ui.js` (Esc, F2),
    `modes/demo.js` (F3, H), `modes/companion.js` (B), `ui/photo.js` + `render/camera.js` `_applyFree` (photo keys),
    `ui/intro.js`, `ui/ending.js`, `ui/dialogue.js`, `ui/inventory/drag.js`, `ui/economy/*`, `ui/hud/skillbar.js`,
    `ui/economy/scrollHud.js`.
- **Corrections to the previous README**:
  - New heroes start in the Grey Fields at the Emberwatch gate (first horde), not in town. The gate stays shut while the
    horde is on you.
  - Esc skips only the intro and the ending; boss intros are not skippable. The intro also skips with Space, Enter or a click.
  - Photo mode also flies with the arrow keys, and Shift flies faster.
  - The potion slot and the scroll icon on the HUD are clickable.
  - Low = 1× pixel ratio at 0.85 scale, no MSAA, 1024 shadow map; Medium and High allow up to 1.5× / 2×.
  - Difficulty unlocks include the item-power alternatives (90 / 230 / 330 / 420).
  - The blacksmith's third tab is *Temper*. The merchant has a *Buy-back* tab. The healer refills potions and resets talents.
  - Harrowgast is named as the Grey Fields mini-boss.
  - Added: death penalty (10 % carried gold, durability), save triggers, quest givers, the rift level rule and the
    guardian names.
- **Ran** (`cd tools`, Node 22):
  - `node --test test/unit/` → 47 / 48. The failure is a stale assertion, `test/unit/data.test.mjs:287`
    (`q.objectives.length >= 2`). Quest 1 `ashAtTheGate` has a single objective by design: it ends on `horde:cleared`,
    per the pass-5 contract. The test is left unchanged because it is outside docs ownership; the fix is to make it
    `>= 1`.
  - `node test/catacombs/gen_unit.mjs` → ALL OK.
  - No browser runs (the docs need none; the machine is loaded).
- **Acceptance snapshot**: `tools/test/out/acceptance/report.json` from another agent's run, 13:20–13:27, during the
  fix rounds.
  - #1, #2, #6, #7, #8, #9, #10 PASS. #2: 150 monsters on screen, 60 fps, 281–297 calls, CPU 4.4–5.0 ms.
  - #3 / #4 FAIL on one sub-check in the reused `pass3.mjs` loop: "stats sheet changed (armor 33 → 44, rows flashed 0)".
  - #5 FAIL on "Mother P2 flood hook" (`atPhase 0, maxDuringFight 0`).
  - These belong to the fixers and the verify stage, which adds the final acceptance numbers.

### Final acceptance (verify stage) — 2026-10-26, 13:19–14:07
- **Brief #119: all 10 PASS** — `cd tools && node test/acceptance.mjs`, full run on the final code, 6.8 min, 0 console errors
  (`tools/test/out/acceptance/report.json` + screenshots in `item<N>/`): #1 Ironclad 5 / Hexweaver 6 / Gravecaller 4 skills
  on a 30-pack (0 deaths); #2 150 enemies on screen, Medium: 60.1 fps idle and fighting, 287–297 draw calls, CPU 4.2–4.4 ms
  (update 1.9–2.2 + render 2.2–2.3), monster AI 0.6–0.9 ms; #3 Anvilheart from a real kill (beam, `loot_drop_legendary`,
  slow-mo 0.25) → Anvil Drop 1 → 3 anvils; #4 dragged chest → `chest_a` on the model, armor 33 → 44, pixel diff 7.7 %;
  #5 mortal bot: Bell Warden 65 s, Mother 52 s (flood 16 sample points), Varkhul 75 s (arena r 13.5 → 9.5 → 7.5), all
  3 phases, flags, legendary loot explosions, 0 hero deaths; #6 buy / sell / gamble / salvage / heal by NPC clicks;
  #7 gate walk, waypoint both ways (2.6 m from the stone), portal both ways (0.00 m); #8 obelisk → rift → real kills fill the
  bar → guardian fought by real input → loot → click pickup → portal home; #9 reload → Continue → everything identical,
  0.00 m; #10 Low / Medium / High via the Settings panel (174 / 338 / 608 calls, luminance 0.18–0.26, 60 fps), same running
  AudioContext afterwards, skill sounds peak 0.85.
- **Regressions, all green**: `smoke.mjs` (all presets + `--quick` after the last edit), `pass2.mjs`, `pass3.mjs` PASS3 OK,
  `pass4.mjs` PASS4 OK (3 classes, perf 60 fps / 309–324 calls with 150 monsters + spell spam), `integration.mjs`,
  `journey.mjs` start → ending **47 / 47, 0 errors, 7.2 min**, `townflow.mjs` **46 / 46**, `bosses/bosses.mjs` ALL PASS,
  `rift/rift.mjs --only full` OK, `node --test test/unit/` 48 / 48, `catacombs/gen_unit.mjs` ALL OK.
- **Fresh start** (`tools/test/qa5/freshstart.mjs`, new): `./start.sh` + a new Chrome profile (no autoplay flag) → title
  without Continue → New Game → intro → creation (Gravecaller, name) → Begin → Grey Fields; click-to-move, hold LMB + skill
  keys clear the first horde (36 kills, 26–28 casts), I / Esc work, AudioContext running from the title click,
  **0 console errors, 0 external requests** (336 requests), 58–60 fps.
- **Fixes**:
  1. Mother of the Drowned could skip her flood: in a 44 s fight the weighted roll never picked it in P2 or P3
     (acceptance #5 failed). Each phase change now opens with a flood (`floodOpen` attack, `src/bosses/mother.js`);
     the regular flood keeps its 18 s cooldown. Probe `qa5/motherflood.mjs`: flood right after P2 and after P3.
  2. Rift portal home opened 3.5 m from the guardian's corpse, inside its loot explosion (drops land 1.8–5.2 m out):
     walking to a drop beside it stepped into the portal and the ground loot was lost (leaving an area clears it).
     `G.rift._portalSpot` now opens it ~8 m from the corpse, toward the hero, in the hero's nav region
     (`src/rift/index.js`). Probe `qa5/riftpick.mjs`: before, a rare 0.8 m from the portal sent the hero home; after,
     every nearby drop was clicked up and the hero stayed in the rift.
  3. Tests only: `pass3.mjs` loop also samples the stat-row flash right after the drop (it lasts 1.8 s; a loaded run
     measured later and failed #4); `test/unit/data.test.mjs` quest-1 assertions follow the horde objective;
     `townflow.mjs` prints the rift pickup click diagnostics.

## Final verification (lead, 26 Oct, 14:10–15:45)

Independent re-runs of `acceptance.mjs` on an otherwise idle machine found intermittent failures that the workflow's
final run had not shown. Each was traced to a cause:
- **Game bug, fixed:** the rift portal home (placed ~8 m from the guardian, toward the hero) could sit *between* the hero
  and the loot explosion. Click-walking to a drop beyond it passed through the portal and sent the hero home, losing the
  ground loot. Walk-in portals (`src/rift/index.js` portal home and `src/worldsys/portal.js` town portal) now ignore a hero
  who is only passing through on the way to another destination (`p.dest` more than 2.5 m from the portal). Clicking
  the portal, or walking straight onto it, still enters.
- **Test-only fixes in `tools/test/townflow.mjs`:**
  - Waypoint stones: the uncleared opening horde could follow the hero onto the Fields Road stone. An enemy under the
    cursor rightly wins the click, so the test now clears enemies before clicking a stone.
  - Rift loot pickup: freeing only the last 8 cells left gaps too fragmented for a 2×4 drop, and the game correctly
    answered "Inventory full". The test now empties the bag first.
  - Guardian kill: a single scripted lethal hit could land during the guardian's invulnerable intro or phase roar.
    The test now repeats the hit until the guardian dies.
  - Rift progress: elites with Shielding (3 s invulnerable) were skipped after about 1.75 s of failed one-shots, so the
    bar could stall at 97–99 %. The test now retries for about 6 s, and the rift section turns god mode on itself.
  - Added diagnostics: per-click pickup state and the enemies left alive.
- **Not reproduced:** one legendary label click missed during a full run under parallel load (0 of 11 isolated reruns).
