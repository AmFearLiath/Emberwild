# ASHFALL — Architecture Contract

This file is the contract every contributor (human or agent) builds against. If you must change
an interface here, update this file in the same change and keep backward compatibility where
possible. Read `docs/BRIEF.md` (the original spec) and `docs/DESIGN.md` (game design bible) too.

## 0. Ground rules

- **Runtime**: plain ES modules, no bundler, no npm at runtime. Three.js r186 is vendored:
  - importmap in `index.html`: `"three": "./vendor/three/build/three.module.js"`,
    `"three/addons/": "./vendor/three/addons/"`.
  - Use `WebGLRenderer` (not WebGPU).
- **Start**: `./start.sh` from repo root (serves the repo on http://localhost:8000 via
  `python3 -m http.server`). Open in Chrome.
- **No network at runtime**: no CDNs, no web fonts, no remote anything. Fonts = system stacks
  (display: `"Cinzel", "Trajan Pro", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif`
  — Cinzel/Trajan only if locally installed; body: `"Palatino Linotype", Palatino, Georgia, serif`).
- **Layout**:
  - `index.html`, `start.sh`, `README.md` at root.
  - `src/` all game code. `assets/` generated assets (GLB, PNG). `vendor/` third party.
  - `tools/` dev-only: Blender scripts (`tools/blender/`), browser tests (`tools/test/`), Node
    dev deps in `tools/node_modules` (playwright, three copy). Never import from `tools/` at runtime.
  - `docs/` design + contracts + logs.
- **Node for tooling**: `export PATH=~/.nvm/versions/node/v22.21.1/bin:$PATH` (system node is v12, too old).
  Run test scripts from `tools/` (that is where `node_modules/playwright` lives) e.g.
  `cd tools && node test/smoke.mjs`.
- **Blender**: `/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/<script>.py -- <args>`
  (Blender 5.1.1; its bundled Python has numpy). Blender scripts must be re-runnable and deterministic.
- **Code style**: 2-space indent, semicolons, camelCase, `const`/`let`, small focused modules
  (aim < 1200 lines each), short JSDoc on public functions. Plain JS (no TypeScript).
- **Shared files** (`src/main.js`, `src/core/G.js`, `index.html`, `src/ui/theme.css`, docs):
  edit ONLY with small, additive, exact-string edits (never overwrite the whole file), because other
  contributors may be editing them concurrently. If an edit fails because the file changed,
  re-read and retry.
- **CSS**: each UI module owns its CSS, injected from JS via `injectCSS(id, css)` from
  `src/ui/dom.js`, using the CSS variables from `src/ui/theme.css`.
- **Determinism**: anything procedural that shapes the world (layouts, spawns, chest contents)
  uses the seeded RNG (`src/core/rng.js`), never `Math.random()`. `Math.random()` is fine for
  cosmetic noise (particles, pitch jitter).

## 1. Global context `G` (`src/core/G.js`)

A single exported mutable object that holds every subsystem. Modules `import { G } from '../core/G.js'`.

```js
G = {
  renderer, scene, camera,     // engine
  time,        // {dt, realDt, now, realNow, frame, scale, hitStop(s), slowMo(scale, s)}
  events,      // EventBus
  input,       // Input
  settings,    // Settings (persisted separately from saves)
  save,        // SaveSystem
  assets,      // AssetLibrary (GLB cache + procedural textures)
  cam,         // CameraRig
  lights,      // LightPool
  post,        // PostFX
  fx,          // FX facade (particles, decals, telegraphs, numbers, beams, debris)
  world,       // World / area manager
  nav,         // NavGrid of current area
  spatial,     // SpatialHash of live actors
  player,      // Player actor
  monsters,    // MonsterManager (also hosts allied minions with faction 'hero')
  combat,      // Combat (damage, statuses, projectiles, aoe)
  skills,      // SkillSystem
  items,       // item generation API
  loot,        // drop rolls + ground items + pickup
  ui,          // UI manager
  audio,       // AudioSystem
  quests, progression, rift, demo, companion, dev,
  state,       // 'boot'|'menu'|'create'|'loading'|'playing'|'paused'|'dead'|'cinematic'|'photo'
  debug,       // debug API (also exposed as window.ASHFALL.debug)
};
```

System lifecycle (all optional): `init()` (may be async, once at boot), `update(dt)`,
`onAreaEnter(area)`, `onAreaExit(area)`, `serialize()` / `deserialize(data)`.
`src/main.js` owns boot order and registers systems into an ordered update list.

**Frame order** (`src/core/loop.js`): input → player → skills → companion → monsters (incl. minions)
→ combat (projectiles, statuses, aoe) → loot → world (props, triggers, shrines) → quests / rift
→ fx → camera → lights → audio → ui → render. Gameplay systems use `G.time.dt` (scaled);
camera/UI use `G.time.realDt`.

*Pass 1 implementation notes (core):*
- Extra G fields: `engine` (Engine: `onResize(fn)`, `info()` → draw calls/tris), `loop` (Loop),
  `quality` (Quality: `name`, `preset`, `set(name)`), `character` (active save character), `params`
  (URLSearchParams), `flow` (title/continue/quit flow), `setState(to)` helper exported from G.js.
- Register an update: `G.loop.add(name, ORDER.monsters, fnOrSystem, {real})` with
  `import { ORDER } from './core/loop.js'` (`ORDER = {input, spatial, player, skills, companion, monsters,
  combat, loot, world, quests, rift, demo, fx, camera, lights, audio, ui}`; fn(dt, realDt), `real: true` passes
  realDt first). A throwing system is logged once and skipped, never stops the loop.
  `G.loop.stats = {fps, frameMs, worstMs, cpuUpdate, cpuRender, cpuTotal}` (ms, smoothed).
- `G.spatial` is rebuilt at `ORDER.spatial` (right after input); register actors with
  `G.spatial.add(actor)` / `remove(actor)` (dead / `untargetable` actors are skipped automatically).
- Input (`src/core/input.js`): actions + default keys live in `src/core/settings.js` `ACTIONS`
  (`slot1..slot6, dodge, potion, forceStand, moveUp/Down/Left/Right, portal, inventory, character, skills,
  talents, quests, map, showItems, lootFilter, pause, photo, companion, dev, demo`). `G.input.down/pressed/
  released/consume(action)`, `G.input.ground` (Vector3 on y=0 under the cursor) + `groundValid`,
  `G.input.mouse.overUI`, `G.input.alt`, `G.input.wheel`, `G.input.keyDown(code)`. Mouse actions only fire for
  presses that started on the WebGL canvas, so clicks on any UI element never reach the world.
  Key rebinding (fix round 2): `G.input.captureNext(cb, {mouseTarget, onCancel})` routes the next key press to `cb(code)`;
  a mouse button is captured only when pressed ON `mouseTarget` (the pending binding box; the 2nd press of a double-click
  is ignored), any other mouse press cancels the capture (`onCancel()`) and is handled normally (Done / × / tabs / veil
  keep working, a stray click never becomes a binding); `G.input.cancelCapture()`, `G.input.captureJustEnded`.
  `G.settings.bind(action, code)` keeps codes unique by **swapping**: an action left without keys gets `action`'s previous
  key(s); returns the changed actions `[{id, codes}]` (the Controls tab shows a "Swapped: …" note).
- RNG (`src/core/rng.js`): `new Rng(seed)` → `next, range, int (inclusive), chance, pick, sign, gauss,
  shuffle, weighted(items, w?), fork(label)`; `hashString(str)`.
- **Asset index**: `src/core/assetIndex.js` lists every file under `assets/` (+ optional modules such as
  `src/data/text/tips.js`). Runtime code only requests indexed files (`G.assets.has(path)`), so a missing
  optional asset never produces a 404 console error. It is regenerated by `cd tools && node test/smoke.mjs
  --index-only` (the smoke test also regenerates it). **Re-run it after adding a GLB.**
- `G.assets`: `loadGLB(path)` (cached, marks resources shared, one retry), `clone(obj)`,
  `cloneSkinned(obj)`, `node(gltf, name)`, `tex(name)` shared procedural CanvasTextures (`groundAsh,
  groundGrass, groundDirt, groundRoad(+Normal), detailNormal, stone(+Normal), rock(+Normal), bark(+Normal),
  wood, softDot, flake, splat, scorch, crack, noise`), `markShared(obj)`, `disposeObject(root)` (skips shared).
- `G.audio` is the real AudioSystem (`src/audio/index.js`, integrated in pass 1: `audio.init()` at boot,
  `attachAudioHooks(G, audio)` after the player exists). The context is created on the first user gesture and never
  recreated. `src/core/stubs.js` (`createAudioStub`) is only the fallback if `init()` throws; legacy counters
  `G.audio.stats.play/footsteps/lastFootstep/ids` work on both. Menu sounds: `UIManager` plays `ui_hover` / `ui_click` /
  `ui_confirm` (`.primary`, New Game, Continue, Begin) / `ui_tab` / `ui_toggle` by event delegation on `#ui`
  (opt out with `data-sound="none"`).
- `G.items` = `itemsApi` (`src/items/index.js`): generation, drop rolls (`rollDrops`, `rollChest`, …), tooltips, elite
  names, data tables — wired in main.js at boot.

## 2. Time (`src/core/loop.js`)

- `G.time.dt`: scaled gameplay delta in seconds, clamped to ≤ 1/20.
- `G.time.realDt`: unscaled.
- `G.time.hitStop(seconds)`: freezes gameplay dt for that real duration (cap 0.15 s; overlapping
  calls take the max). Particles freeze too; camera shake keeps running.
- `G.time.slowMo(scale, seconds)`: e.g. `slowMo(0.2, 1.5)`; eases back to 1 at the end.
- When `G.state` is `paused`/`menu`, gameplay dt = 0.

## 3. Coordinates & units

- Y-up, 1 unit = 1 metre. Gameplay happens on the XZ plane; walkable ground is y = 0
  (visual height variation is cosmetic only, e.g. off-grid cliffs, pits, lava below floor).
- Yaw `rot` in radians, 0 = facing +Z, positive = counter-clockwise seen from above
  (`dirX = sin(rot), dirZ = cos(rot)`).
- Typical sizes: player radius 0.45, height 1.8; ghoul r 0.4; knight r 0.6; bosses r 2–4.
- Camera: isometric-style perspective (FOV ~30°), yaw 45°, pitch ~52° down, distance ~22
  (zoom range ≈ 16–28). WASD is camera-relative.

## 4. Events (`src/core/events.js`)

`G.events.on(name, fn)` → returns unsubscribe fn; `off(name, fn)`; `emit(name, payload)`.
Canonical events (payload in braces) — add new ones here when you introduce them:

| event | payload |
|---|---|
| `state:changed` | {from, to} |
| `area:enter` / `area:exit` | {id, level, area} |
| `actor:damaged` | {target, source, amount, element, crit, killed, skillId} |
| `monster:killed` | {monster, killer, element, overkill, pos, frozen, skillId} + from `monsters.kill`: {style, xp, rank, level, type, elite, packId, noLoot, suicide, firstHorde} + (pass 3) {x, z, cause, heroKill, family, eliteRank, isElite, isBoss, packTag, dot, clone, summoned, questTarget, area, warmup} — docs/contracts/pass3.md "carry — as built" |
| `player:damaged` | {amount, element, source} |
| `player:death` / `player:respawn` | {} |
| `player:levelup` | {level} |
| `player:xp` | {amount, total} |
| `skill:cast` | {skillId, caster, x, z} |
| `item:dropped` | {ground} |
| `item:pickup` | {item} |
| `gold:pickup` | {amount} |
| `item:equipped` / `item:unequipped` | {slot, item} |
| `inventory:changed` | {} |
| `chest:opened` | {chest, kind} |
| `prop:broken` | {prop} |
| `boss:intro` / `boss:phase` / `boss:killed` | {boss, phase} |
| `quest:updated` / `quest:completed` | {questId} |
| `shrine:activated` | {kind} |
| `waypoint:discovered` | {id} |
| `rift:start` / `rift:progress` / `rift:guardian` / `rift:complete` / `rift:failed` | {pct} |
| `killstreak` | {count} |
| `settings:changed` | {key, value} |
| `quality:changed` | {name, preset} |
| `player:dodge` | {dirX, dirZ} |
| `save:written` | {reason, ok} |
| `ui:open` / `ui:close` | {id} |
| `game:ready` | {} |
| `killstreak:end` | {count, bonus} (bonus XP actually granted) |
| `minion:died` | {minion, killer, pos, owner, expired, style} |
| `pack:cleared` | {packId, tag} (last member of a monster pack died) |
| `horde:cleared` | {packId, tag} (the first-minute gate horde, DESIGN §14; also sets `character.firstHordeCleared`) |
| `actor:healed` | {target, amount, source} |
| `stats:changed` | {stats, reset} |
| `buff:added` / `buff:removed` | {buff, expired} |
| `potion:drink` / `potion:changed` | {count} |
| `orb:pickup` | {amount} |
| `shield:added` / `shield:broken` | {actor, shield, expired} |
| `mod:proc` | {mod} (generic legendary mod fired) |
| `talents:changed` | {reason, nodeId, rank, cls, points} (G.talents learn / respec → stats recompute) |
| `gold:changed` | {gold, delta} |
| `skills:bar` | {bar} (skill bar assignment changed) |
| `stash:changed` | {tab} (shared stash tab changed; `inventory:changed` carries {reason}) |
| `materials:changed` | {materials} (scrap / dust / embers changed) |
| `minion:raised` | {minion, kind} (G.minions raised a Gravecaller minion: kind `skeleton`/`golem`/`mage`/`legion`) |
| `minion:lost` | {minion, kind, expired, dismissed, pos} (a tracked minion is gone; follows the manager's `minion:died`) |
| `loot:dropped` | {item, x, z, ground} (a ground item popped out; x/z = landing spot) |
| `loot:legendary` | {item, x, z, slowMo} (legendary / unique drop event fired) |
| `loot:picked` | {item} (ground item went into the bag; `item:pickup {item, ground}` fires too) |
| `gold:picked` | {amount, added} (gold pile collected; `gold:pickup {amount}` fires too) |
| `portal:opened` / `portal:used` | {area, x, z} / {to} (worldsys town portal; `scrolls:changed {count}` when a scroll was used) |
| `waypoint:travel` | {id, area} (worldsys waypoint travel started) |
| `weather:changed` / `weather:lightning` | {mode} / {x, z, d} (Grey Fields weather, worldsys) |
| `ambush:start` / `ambush:cleared` | {chest} (cursed chest ambush, worldsys) |
| `quest:accepted` | {questId} (G.quests; `quest:updated {questId, step?, count?, available?, tracked?}` / `quest:completed {questId}` as above) |
| `flag:changed` | {key, value} (character.flags changed through G.quests.setFlag / bossDefeated) |
| `difficulty:changed` / `difficulty:unlocked` | {id, prev} / {id} (G.difficulty) |
| `ending:start` / `ending:done` | {} / {unlocked} (ending sequence, src/ui/ending.js; triggered by `game:ending`) |
| `npc:rescued` | {id: 'wren'} (Wren found in the Grey Fields; flags.wrenFound / wrenRescued) |
| `boss:defeated` | {id, boss} (G.bosses: a boss died; `character.flags[id] = true` is set first; `boss:killed {boss, id, phase}` fires too) |
| `guardian:defeated` | {id, template, boss} (G.bosses: a rift guardian died; `boss:killed` fires too, `boss:defeated` does not) |
| `game:ending` | {id: 'varkhul', boss} (G.bosses, 12 s after Varkhul's death → progression's ending sequence) |

## 5. Actors

Player, monsters, minions, companion and bosses share this shape (plain objects or classes):

```js
{
  id, kind: 'player'|'monster'|'minion'|'companion'|'boss', faction: 'hero'|'enemy',
  pos: THREE.Vector3 /* y = 0 */, vel: THREE.Vector3, rot, radius, height, mass,
  hp, maxHp, alive, level,
  armor, resist: {physical, fire, frost, lightning, shadow},   // fractions 0..0.75
  status,          // StatusSet (combat/status.js)
  type,            // monster type id
  elite,           // null | {rank: 'champion'|'rare', affixes: [...ids], name}
  untargetable, invulnerable,   // e.g. burrowed worm, dodge i-frames
}
```

`G.spatial` (`src/core/spatial.js`) indexes live actors each frame:
`queryCircle(x, z, r, faction?, out?)`, `queryCone(x, z, dirX, dirZ, range, halfAngle, faction?)`,
`querySegment(x1, z1, x2, z2, halfWidth, faction?)`, `nearest(x, z, maxR, faction?, filter?)`.
`faction` argument = the faction to RETURN (e.g. player skills query `'enemy'`).

## 6. Combat (`src/combat/`)

`G.combat.damage(target, hit)` is the ONLY way to hurt an actor:
```js
hit = {
  source,           // actor or null
  amount,           // base damage before mitigation
  element,          // 'physical'|'fire'|'frost'|'lightning'|'shadow'
  crit,             // optional bool; if undefined roll from source stats
  skillId,          // optional
  knockback,        // metres of impulse away from source/origin
  origin,           // optional {x, z} used for knockback direction
  stagger,          // seconds of hit-stun (monsters)
  status,           // {burn:{dps,dur}, chill:{pct,dur}, freeze:{dur}, shock:{dur}, weaken:{pct,dur},
                    //  stun:{dur}, slow:{pct,dur}, fear:{dur}}
  isDot, noNumber, hitStop,   // hitStop seconds requested (combat clamps & rate-limits)
}
```
It applies difficulty scaling, armor/resist, crit, shock/weaken modifiers, life-on-hit, resource
gain (Rage), status, knockback, hit flash, damage number, impact FX + sound, emits `actor:damaged`,
and on death runs kill handling (XP, loot roll, kill streak, `monster:killed`, death style:
killed while frozen → **shatter**; killed by fire → **burn to ash**; big overkill or explosive
skill → **physics explode** into parts; otherwise collapse into a **corpse** that stays ~25 s).

Status effects on monsters: burn (fire DoT), chill (slow move+attack), freeze (frozen solid; from
chill stacks or freeze effects), shock (take +25% damage), weaken (deal −30%, take +15% damage),
stun, slow, fear (flee), knockback. Bosses: immune to freeze/stun/fear (they get short chill/slow).

Also in `G.combat`:
- `projectiles.spawn({owner, faction, pos, dir, speed, range, radius, pierce, homing, visual,
  onHit(target, p), onExpire(p), hit})` — pooled; visual drawn via instanced meshes/particles.
- `aoe(x, z, r, faction, hit, opts)` — instant circle damage.
- `telegraph({shape: 'circle'|'cone'|'line'|'ring', x, z, r, dir, angle, length, width, delay,
  faction, hit, onResolve})` — draws a red ground marker (via `G.fx.telegraph`) that fills up and
  resolves after `delay`. Used by ALL enemy heavy attacks so they are dodgeable.

*Pass 2 implementation notes (combat — details binding in `docs/contracts/pass2.md` "Combat details"):*
- Wiring: `installCombat(loop)` (`src/combat/install.js`) creates `G.combat` (`index.js`), `G.stats` (`src/game/stats.js`),
  `G.progression`, `G.killstreak`, `G.potions`, the death screen (`src/ui/death.js`), debug hooks and the F2 **Combat**
  section. Loop: stats + potions at `ORDER.player + 1/2`, combat at `ORDER.combat`, progression/streak at `+2`.
- All tunables (hit-stop, shake, knockback, statuses, potion, orb, light budgets) live in `src/combat/tuning.js`.
- Modules: `status.js` (StatusSet + ticks), `projectiles.js` (pooled, one InstancedMesh per visual + glow billboards,
  ≤ 6 LightPool lights), `telegraph.js`, `aoe.js` (shape queries + faction rule), `groundEffects.js`, `impact.js`
  (element × material bursts; sounds come from the audio hooks), `orbs.js`, `playerState.js` (intake feedback, death,
  respawn, checkpoints = last area entry or a waypoint within 4 m), `mods.js` (8 generic legendary mods), `dummies.js`
  (straw training dummies for tests: `G.debug.spawnDummy/spawnDummies/clearDummies`), `scaling.js`.
- `G.combat.weaponHit(caster, pct)` = BASE hero damage (weapon + flat, × pct/100); damage() applies every % modifier.
  `G.combat.after(s, fn)` runs on gameplay time. Hero stats: `computeStats()` is pure (Node-testable); empty starter slots
  use the class starter items (same as the model's starter visuals); class base `moveSpeed` 5.0 = 6.2 m/s (Run clip).
- Debug: `damagePlayer(n, {raw, element})`, `heal()`, `addXp(n)`, `setLevel(n)` (via progression), `addMod(id)`,
  `removeMod(id)`, `stats()`, `equipItem(slot, {rarity, ilvl, type} | item)`, `combat()`, `killPlayer()`, `respawn(where)`.
- Tests: `cd tools && node test/combat/ttk.mjs` (Node TTK calibration), `node test/combat/combat.mjs [--only …]`,
  `node test/combat/monsters.mjs` (with G.monsters), `node test/combat/resources.mjs` (Rage/Mana/Essence, F2, load).

## 7. Monsters (`src/entities/monsters/`)

- `types.js`: data table of monster types (stats, AI profile, model id, attacks, sounds, death style).
- `manager.js`: `spawn(typeId, x, z, opts)`, `spawnPack(typeOrFamily, x, z, count, opts)`, `update`,
  `list`, `count`, `clear()`. Capacity ≥ 400 live + corpses.
- `ai.js`: behaviours — swarm/surround, brute, ranged kite, caster (flee when hit), burrower,
  exploder, shield-bearer facing, flyer.
- `elites.js`: champion/rare affixes + elite name generator.
- `render.js`: **instanced part rigs** — see §12 Assets. One `InstancedMesh` per (model, part,
  material); per-frame matrices from procedural animation; `instanceColor` for hit flash, elite
  tint, freeze, charring. Corpses keep their final pose then sink & free.
  *As built (pass 3 perf):* no longer one InstancedMesh per part — every rig's parts live in ONE combined geometry and a
  `THREE.BatchedMesh` (multi-draw carrier, our own draw lists) draws every monster / loose part of every rig type in one
  `WEBGL_multi_draw` call per pass (colour 1, moon 1, hero-light cube faces 6); per-actor part matrices + tint/fx are rows
  of a float record texture fetched by `gl_DrawID`; shadow part budgets are index-range prefixes. Death breakups (shatter /
  explode) are drawn by the renderer as well (FX debris physics, no per-part draws). Public API unchanged; details in
  `docs/contracts/pass3.md` "perf — as built".
- Bosses (`src/entities/bosses/*.js`) render as regular Object3D hierarchies (only one at a time).

## 8. Player (`src/entities/player.js`, `playerModel.js`)

- Click-to-move (A* path on nav grid), hold LMB to keep attacking/moving, WASD optional (setting),
  dodge roll on Space (≈0.45 s, i-frames ≈0.35 s, small cooldown).
- Stats computed in `src/game/stats.js` from class base + level + gear + talents + buffs.
- Model: class GLB (skinned, animated, §12) via `AnimationMixer`; clip names are standard;
  equipment meshes attached to socket bones.
- *Pass 1 API*: `G.player.moveTo(x, z)`, `stop()`, `dodge(dx, dz)`, `rolling`, `faceTo(x, z)`,
  `lockMovement(s)`, `addClickHandler(fn({x, z, button, held}) → true consumes, priority)` (combat/loot hook
  LMB here before movement), `setActive(on)`, `placeAt(x, z, rot)`, `setGod(on)`, `setLevel(n)`,
  `stats.moveSpeed` (6.2 m/s until game/stats.js), `distanceMoved`, `light` (LightPool handle, persistent).
  Paths are planned with radius + 0.15 m margin; movement uses `G.nav.slide()` (wall sliding).
- `G.player.model` (PlayerModel): `play(name, {loop, fade, speed, once, onDone})`, `stopOverride()`,
  `setLocomotion(speed)`, `has(clip)`, `attach(socket, obj)` / `detach(socket)`, `equipmentMesh(id)` (clone of an
  `equipment.glb` node), `flash(color, dur)`, `source` ('glb' | 'procedural'). Starter gear per class is
  attached from `equipment.glb` (`STARTER_GEAR`). Without the GLB a procedural hero with the same bone/socket
  names and code-driven clips is used.
- *Integration (pass 1)*: **`model.setEquipment(slot, visualId | null)`** → Promise<bool> shows an `equipment.glb`
  visual in an item slot (`weapon | offhand | helm | chest | shoulders`; `shoulder_x` attaches `_L` + `_R`; other slots
  are ignored); any helm hides the class headgear node (`<cls>_headgear`); latest call per slot wins.
  `model.applyEquipment({slot: item})` mirrors `item.visual.model` (empty → `STARTER_GEAR`, now keyed by slot),
  `model.equipment` (slot → visual id), `model.meta` (armature extras), `clipDuration(name)`, `impactTime(name)` (GLB
  `impact_<Clip>`). Run/Walk play at `moveSpeed / speed_Run|speed_Walk` from the GLB extras; the Roll clip is stretched
  to the roll duration. `player.setClass(cls, name, {equipment})` (main.js passes the save character's equipment), and
  the player mirrors `item:equipped` / `item:unequipped` events onto the model — the inventory pass only emits events.
  `setClass` is latest-call-wins (overlapping loads from quick class clicks: the superseded model is disposed, never
  attached); `PlayerModel.dispose()` also disposes the cloned skeletons (bone DataTextures) and uncaches the mixer root.
  A click-to-move order survives `paused` / `photo` (dt is 0 there) and is dropped only when leaving play for good.

## 9. Skills (`src/skills/`)

- `skillSystem.js`: `defineSkill({id, cls, name, unlockLevel, cost, cooldown, castTime, element,
  tags, icon, describe(ctx), cast(ctx)})`. `ctx = {caster, x, z, target, mods, stats, rank}`.
- Skill bar: 6 slots `[LMB, RMB, 1, 2, 3, 4]`, any unlocked skill can be put in any slot.
- Modifiers: `G.skills.hasMod(caster, modId)` — mods come from talents and legendary items.
  Mod ids are listed in `docs/DESIGN.md` §Skills/§Legendaries; the class skill file implements them.
- One file per class: `ironclad.js`, `hexweaver.js`, `gravecaller.js`; talents in `talents.js`.

*Pass 2 implementation notes (skills — full as-built API in `docs/contracts/pass2.md` "G.skills"):* `installSkills(loop)`
(`src/skills/index.js`) creates `G.skills` (`skillSystem.js`, `ORDER.skills`), registers the Ironclad set, the skills panel
(`skills`, key K) and debug hooks. Casts sync to the hero clip's `impact_<Clip>`, scale with attack / cast speed, buffer presses
0.35 s, cancel on dodge before impact; channels run while their input is held. LMB on an enemy = attack mode (walk into range, keep
attacking), Shift+LMB = in place. Scripted motion (knock-ups, pulls, drags) lives in `motion.js`, skill-only visuals in
`skillFx.js`. Every game-feel number (skill %, reach, knockback, hit-stop, shake, cadence, costs, cooldowns, global monster
life/damage multipliers, flinch chance) is in `src/game/feel.js`. `G.events` adds `skills:bar {bar}` (bar changed).

*Pass 3+4 notes (classes — full as-built API in `docs/contracts/pass3.md` "As built (hexweaver / gravecaller)" and
"lead-classes — as built"):* `installSkills` registers the three class files in order (`installIronclad`, `installHexweaver`,
`installGravecaller(loop)`); `SKILL_DEFS` holds all 27 skills, filtered by `def.cls` for the bar / K panel. Tunables per class:
Ironclad `IRONCLAD` in `src/game/feel.js`, Hexweaver `HEX` in `hexweaver.js`, Gravecaller `GRAVE` in `gravecaller.js` + `MINION`
in `minions.js`. Generic hooks in `skillSystem.js`: `def.canCast(point, target, opts) === false` refuses a cast before any cost /
cooldown / clip (Bonewake / Carrion Blast / Pale Legion without a corpse), `def.los` (LMB attack mode walks until the line of fire
is clear). `G.minions` (Gravecaller allies via `G.monsters.spawn(…, {faction: 'hero', owner})`, formation `m.followPt`, persistence
across areas + saves). Enemies pick the hero over an ally unless the ally is in body contact or much nearer (`ai.js`
`ENEMY_PREF`), so minions intercept instead of soaking every attacker. Burn ticks carry the skill that lit them (`skillId`), so DoT
kills are credited per skill. Class identity rules: Ironclad melee single target ≈ Hexweaver per weapon point (casters carry
two-handers), Hexweaver = glass cannon (lowest life, Rime Burst freeze + Veil Step i-frames as escapes), Gravecaller = the army
tanks and kills (Bone Shards only nudge, no stagger).

## 10. Items (`src/items/`, data in `src/data/`)

Plain JSON-serializable item objects:
```js
{
  uid, base, slot,      // slot: weapon|offhand|helm|chest|shoulders|gloves|boots|belt|ring|amulet
  type,                 // sword1h|axe1h|mace1h|dagger|wand|sword2h|axe2h|maul2h|scythe|staff|shield|helm|...
  hands,                // 1 | 2 (weapons)
  rarity,               // common|magic|rare|legendary|unique
  name, ilvl, reqLevel, w, h,     // w,h = inventory grid size in cells
  base stats: dmgMin, dmgMax, aps | armor | blockChance,
  affixes: [{id, value}],         // value rolled inside the affix range for that ilvl tier
  legendary,                      // null | {id, mod, name, lore}  (also for uniques)
  durability, maxDurability,
  visual: {model, tint},          // equipment mesh id (§12) + tint color
  value,                          // base gold value
}
```
Rarity colours: common `#d6d2c8`, magic `#6f8dff`, rare `#ffd54a`, legendary `#ff8a2a`,
unique `#d9b46a` (unique has an ornate gold beam with sparkles; legendary a tall orange beam).
`G.items.generate({ilvl, rarity?, slot?, type?, cls?, magicFind?, rng?})`.
Implementation: `import { itemsApi } from './items/index.js'; G.items = itemsApi;` (pure JS, also runs in
Node). Additive item fields: `baseName`, `implicits: [{stat, value}]`, affix entries carry `tier`,
`legendary` also has `{describe, cls, unique}`. Drops: `G.items.rollDrops({rank, level, difficulty,
magicFind, goldFind, cls, rng})` → `[{kind:'item', item} | {kind:'gold', amount} | {kind:'potion'} |
{kind:'orb'}]`; gear stats for src/game/stats.js: `G.items.equipmentStats(equipment)` (stat keys in
`src/data/items/stats.js`). Full model: DESIGN §8.1.
*Pass 3 lead notes (items):* `rollDrops` takes `itemChanceMult` (the loot system passes 1.75 for the first-minute horde).
`src/items/upgrade.js` `upgradeVs(item, equipment, level)` → `{up, req, slot, delta, power, against}` (armour by `itemPower`,
weapons by `tooltipDps`; the rule the balance bot and sim equip by) and `G.upgrades` (`src/inventory/upgrades.js`: `info(item)`, `isUpgrade(item)`, cached per equipment
change) drive the green ▲ upgrade markers. Monster scaling assumes FOUND gear (`scaling.GEAR.mode = 'found'`); elite life ×
0.6 … 1 by equipped item power vs `expectedPower(level) = 10 × (level − 1)`. Details: `docs/contracts/pass3.md` "lead-items — as built".

## 11. World (`src/world/`)

`G.world.load(areaId, {entry, level, seed})` shows the loading screen, disposes the old area,
builds the new one deterministically from the seed, sets `G.nav`, spawns props/monsters, emits
`area:enter`. Area module interface (`src/world/areas/<id>.js`):
```js
export default {
  id, name, palette: {fog, fogDensity, hemiSky, hemiGround, hemiIntensity, moon, moonIntensity,
                      grading: {...}, bloom: {...}},
  music, ambience, footstep: 'grass'|'stone'|'water'|'dirt'|'ash',
  build(ctx) /* -> {group, nav, spawn: {x,z}, waypoint, entrances, lightSources, minimap} */,
}
```
Area ids: `town`, `greyfields`, `belltower` (Bell Warden arena), `catacombs` (levels 1–3; level 3 =
cistern arena), `hollow` (levels 1–2), `ashthrone` (Varkhul arena), `rift`.
`G.nav` (`src/world/nav.js`): grid (cell 0.5 m) — `isWalkable(x,z)`, `findPath(ax,az,bx,bz)`,
`flowDir(x,z)` (flow field toward the player, rebuilt ~4×/s within a radius), `raycast(...)`.

*Pass 1 implementation notes (world):*
- Register areas in main.js: `G.world.register(id, () => import('./world/areas/<id>.js'), {name, level})`;
  `G.world.list()`, `has(id)`, `id`, `area` (def), `current.built`, `entrance(id)`, `surfaceAt(x, z)`.
  `load(id, {entry, level, seed, x, z, rot, state, force})`: re-entering the already built area with the same
  id/seed/level does not rebuild (title backdrop → game). Old area: lights/flames removed, `G.fx.clear()`,
  non-shared resources disposed, `built.dispose()` called.
- Extra area def fields: `subtitle` (area banner), `titleShots` [{pos, look, fov}] (title drift),
  `introPath` {pos[], look[]} (narrator flight), palette extras `skyMoonDir`, `exposure`, `ash` and `mist`
  (→ `G.fx.setAmbient`). `build(ctx)` gets `{id, seed, level, entry, rng, group, assets, progress(p, label)}`
  and may return extras: `flames` [{x, y, z, scale}], `waypoints` [{id, name, x, z}], `zones`
  [{id, x, z, r, tags}] (named spots for packs/quests), `entrances` [{id, to, x, z, r, locked, spawn}] (walking
  in loads `to` if registered and not locked), `surfaceAt(x,z)`, `minimap {canvas, minX, minZ, size}`,
  `bounds`, `update(dt, realDt)`, `dispose()`.
- NavGrid extras: `clearanceAt(x,z)` (metres to the nearest wall, exact EDT), `isWalkable(x,z,radius)`,
  `nearestWalkable(x,z,r,maxDist)`, `lineClear(...)`, `slide(x,z,dx,dz,r)` (wall sliding),
  connectivity (pass 2 fix): `regionAt(x,z)` / `regionSize(label)` / `mainRegion()` / `nearestInRegion(x,z,region,r,maxDist)`
  (lazy 4-connected labels at agent radius 0.45 — leaps/teleports must land where the hero can walk out again),
  `findPath(..., {radius, maxNodes, heuristicWeight})` (returns a smoothed path, or the path to the closest reachable
  point; orders whose octile distance exceeds 60 cells (~30 m) use a weighted heuristic 1.0–1.5 → cross-map A* ≈ 0.2 ms
  instead of ≈ 8 ms, paths ≤ ~4 % longer after string pulling; short orders stay optimal; `nav.lastExpanded` = cells
  expanded by the last call),
  `buildFlow(x,z,R)`, rasterisers `fillRect, blockCircle, blockBox(cx,cz,hw,hd,rot), blockSegment,
  blockPolygon, keepInsidePolygon`, `paintSurface`, `finalize()` (computes clearance; call after rasterising).
- Props (`src/world/props.js`): `PROP_BUILDERS[kind](rng, opts)` → `{parts:[{geo, mat}], colliders, lights,
  flames}` (kinds: deadTree, stump, log, rock, cliff, thorns, gravestone, fence, ruinWall, haystack, cart, well,
  torch, brazier, banner, scarecrow, houseRuin, barn, mausoleum, waypointStone, cryptStairs, bell, gate,
  palisade, chapel). `PropKit.place(kind, x, z, {rot, scale, ...})` bakes parts into per-32 m-chunk,
  per-material merged meshes and rasterises colliders. **GLB swap = one line**:
  `PROP_BUILDERS.deadTree = glbBuilder(gltf, ['tree_dead_a'], null, {type:'circle', x:0, z:0, r:0.5})`.
- *Integration (pass 1) — environment kits*: `loadEnvLibrary(paths)` → `EnvLibrary` (`piece(id)` → `{parts: [{geo,
  mat, glow}], colliders (from the footprint extras), anchors, lights, size, tris}`, `has(id)`, `tint(ids, factor)`).
  `PropKit.placePiece(piece, x, z, {rot, scale, sx, sy, sz, y, noCollide | collide:false, kind, tags})` → record with
  `toWorld(lx, lz)` and `anchor(name)`; repeated pieces become one **InstancedMesh per (32 m chunk, piece, material)**
  (single ones a plain Mesh), geometry stays shared with the GLB, footprints are rasterised into the nav grid.
  `kit.swaps[kind] = fn(rng, x, z, opts) → record | null` replaces a procedural kind (null → procedural builder);
  `kit.addLight()` / `addFlame()`. Grey Fields mapping + kit-only dressing: `src/world/areas/greyfieldsKit.js`
  (`installGreyfieldsSwaps`, `dressGreyfields`); a kind is only swapped when all of its pieces exist, and `?envkit=0`
  forces the procedural look. The chapel / catacomb entrances come from the GLB `door` / `entry` anchors.
- *Fix round (pass 1)*: `EnvLibrary.cutout(ids)` gives occluder pieces (buildings, trees, cliffs, tall walls) the
  see-through material of `src/render/occlusion.js` (call after `tint()`); procedural structure materials are patched
  in `propMaterial`. NavGrid rasterisation is **conservative for thin shapes**: circles with r < 0.75 m and boxes with a
  half extent < 0.5 m block every cell that one of its four quadrant centres falls in (a 0.3 m fence on a whole-metre
  line used to cover no cell centre and blocked nothing); larger shapes keep the cell-centre test. Entrances take an
  optional `hint` string: walking into a locked / not yet registered entrance shows it as a toast (+ `ui_error`) once per
  visit instead of ignoring the player.
- Terrain (`src/world/terrain.js`): `SplatPainter` (grass/dirt/road weights; ash = remainder),
  `buildGround` (heightfield + splat shader), `buildGrass` (instanced swaying clumps), `buildSky`,
  `makeNoise2D(rng)`, `polygonSDF`.

## 12. Assets (Blender → GLB in `assets/models/`)

General: Blender scripts in `tools/blender/`, deterministic, re-runnable. Units metres, feet at Z=0,
character faces **−Y in Blender** (→ +Z in glTF/three). Export glTF binary (`.glb`) with
`export_yup=True`. **Node/bone names must not contain `.`, `:`, `/`, `[`, `]` or spaces**
(three.js strips them) — use `snake_case` with `_L` / `_R` suffixes.
Materials: Principled BSDF; prefer vertex colours (`COLOR_0`) on a shared `Body` material plus a
separate emissive `Glow` material for eyes/runes/fire bits. Low-poly, chunky, bevelled shapes that
catch rim light. Budgets: hero ≤ 6k tris, monster ≤ 2.5k, boss ≤ 12k, prop ≤ 1.5k.
Write preview renders to `tools/blender/previews/` and look at them.

- **Heroes** `assets/models/hero_ironclad.glb`, `hero_hexweaver.glb`, `hero_gravecaller.glb`:
  armature + skinned mesh. Bones (same names on all three): `root, hips, spine, chest, neck, head,
  shoulder_L, upperarm_L, forearm_L, hand_L, shoulder_R, upperarm_R, forearm_R, hand_R, thigh_L,
  shin_L, foot_L, thigh_R, shin_R, foot_R` plus socket bones `socket_weapon_R` (in right hand),
  `socket_offhand_L` (left forearm/hand, shield faces outward), `socket_helm` (head),
  `socket_shoulder_L`, `socket_shoulder_R`, `socket_chest` (chest).
  Animation clips (exact names): `Idle, Run, Attack1, Attack2, Attack3, Cast, CastOmni, Channel,
  Leap, Roll, Hit, Death, Summon, Shout, Walk`. Loops: Idle, Run, Walk, Channel.
- **Equipment** `assets/models/equipment.glb`: one mesh node per visual id, origin = attach point
  (grip for weapons, mount for armour), oriented for its socket. Ids: `wpn_<type>_<a|b|c>`
  (types: sword1h axe1h mace1h dagger wand sword2h axe2h maul2h scythe staff), `shield_a`…`shield_d`,
  `helm_a`…`helm_f`, `chest_a`…`chest_e` (torso overlay shell), `shoulder_<a…e>_L/_R`, plus
  ground-only models `drop_gloves, drop_boots, drop_belt, drop_ring, drop_amulet, drop_potion,
  drop_scroll, gold_pile_s, gold_pile_m, gold_pile_l`. The same meshes are used for ground drops,
  inventory icons (rendered at runtime) and on-character visuals.
- **Monsters / NPCs / bosses** `assets/models/rigs/<modelId>.glb`: a **part rig** (no skinning):
  root node named `<modelId>`; descendant nodes are joints named e.g. `pelvis, spine, chest, neck,
  head, jaw, upperarm_L, forearm_L, hand_L, …, thigh_L, shin_L, foot_L, …, wing_L, tail_1…` whose
  origin is the joint pivot; rigid meshes are attached to joints. The engine reads the hierarchy,
  then animates them (instanced for regular monsters). Root extras: `{height, radius,
  impact_<Clip>: seconds}`. Rest pose: standing, facing −Y (Blender).
  **Animation**: Blender object-level keyframe actions on the joint objects, exported as glTF node
  animations (one per action, exact clip names). Regular monsters: the runtime bakes each clip into
  per-part pose tables (sampled ~30 fps) and draws parts with `InstancedMesh`; bosses/NPCs play the
  clips with a normal `AnimationMixer`. Limits: monsters ≤ 18 parts, ≤ 2 materials, ≤ 2.5k tris;
  bosses ≤ 40 parts, ≤ 3 materials, ≤ 12k tris. Death clips end lying on the ground (corpses).
  Standard clip names: `Idle, Walk, Run, Attack, Attack2, Cast, Summon, Block, Hit, Death, Rise`
  plus type-specific ones (`Swell`, `Burrow`, `Emerge`, `Fly`, boss moves) listed in docs/ASSETS.md.
- **Environment kits** `assets/models/env_<kit>.glb` (`town, fields, catacombs, hollow, belltower, props`):
  one mesh node per piece, origin at base centre. Destructibles also ship fragments named
  `<piece>_frag_<n>` used for physics breaking.
  Piece front faces +Z (three); node extras (`userData`, piece-local three coords, rotate with the piece):
  `footprint` = `'none'` | `{type:'box', w, d[, x, z, rot]}` | `{type:'circle', r[, x, z]}` |
  `{type:'multi', parts:[…]}` (w along local X, d along local Z; the runtime rasterises these into the nav
  grid), optional `anchors` {name:[x,y,z]}, `lights` [{p, color, intensity, distance, flicker}], `trigger`
  {type:'box', x, z, w, d} + `entry` on transitions, `blocked_while_closed` on hinged doors/gates. Fragment
  nodes: origin = fragment centre, node translation = `extras.rest` = rest offset in the parent piece frame.
  Hinged sub-parts (lids, gate leaves, doors, levers, grates) are child nodes pivoted at the hinge.
  In the env-A kits (town/fields/props) all glow hues share one `Glow` material whose emissive palette
  texture is sampled per face by UV (retint = clone the material, set `emissive`); details in docs/ASSETS.md.
- Manifest of every asset id: `docs/ASSETS.md` (kept up to date by asset authors).

## 13. Rendering services

- `G.lights` (`src/render/lights.js`): fixed pool of real `PointLight`s (Low 4, Med 8, High 12;
  shadow-casting: Low 0, Med 1 = player light, High 3) assigned each frame to the most relevant
  registered sources — the number of lights never changes at runtime (no shader recompiles).
  `add({x, y, z, color, intensity, distance, flicker, castShadow, priority, ttl}) → handle`,
  `handle.set(...)`, `handle.remove()`. Plus one directional key light (moon/lava) whose shadow
  frustum follows the player.
- `G.fx` (`src/render/fx/*.js`): `burst(preset, x, y, z, opts)`; presets include `blood, sparks,
  fire, frost, lightning, shadow, dust, ash, gold, levelup, heal, bone, ice_shatter, ember, smoke,
  portal, poison, water, holy`. `telegraph(shape, opts) → handle`, `decal(kind, x, z, opts)`,
  `damageNumber(x, y, z, value, {crit, element, heal, toPlayer})`, `beam(x, z, color, opts) →
  handle`, `ring(x, z, color, radius, dur)`, `debris(kind, x, y, z, impulse)`, `trail(...)`,
  `flash(actor)`. All pooled + instanced.
- `G.cam`: `shake(amount, dur)`, `punch(dirX, dirZ, amount)`, `setZoom(z)`,
  `cinematic(keyframes, onDone)`, `freeCam(on)` (photo mode).
- `G.post`: `setGrading({exposure, contrast, saturation, tint, lift, gamma, gain, vignette})`,
  `setBloom({strength, radius, threshold})`, `setDOF(enabled, {focus, aperture})`.
  Atmos fix round (pass 5): `setBrightness(0.6..1.6)` — the player's Settings → Graphics brightness (`settings.brightness`,
  uniform `userBright` in the grading pass: gamma on the [0,1] part + a mild exposure step, applied on top of every area's
  grading); `settings.renderScale` (0.5..1) multiplies `G.quality.pixelRatio()`. Area palettes may set
  `heroLight: {intensity, offsetY}` (default 36 / 4 m; Emberwatch 24 / 4.8 m) — `G.world.applyPalette` pushes it to the hero light.

*Pass 1 implementation notes (rendering):*
- `G.lights.add` also takes `decay` (default 2), `follow` (actor/Object3D; uses `.pos`/`.position`),
  `offsetY`, `enabled`; `handle.set({...})` changes any field; `G.lights.flash(x, y, z, color, intensity, ttl,
  distance)`; `setKey({color, intensity, dir})`, `setHemi({sky, ground, intensity})`, `clear()` (keeps sources
  with `persistent = true`), `info()`. Unused shadow slots keep a rendered shadow map (never bind an empty
  shadow sampler — that is a GL_INVALID_OPERATION and makes geometry vanish). A preset switch rebuilds the pool but carries
  every lit source's fade level over, so torches / braziers / the hero light do not fade in from black (no dark flicker).
- `G.fx` extras: `flame(x, y, z, {scale, intensity, hue}) → handle {set, setIntensity, setVisible, remove}`
  (procedural fire billboards), `setAmbient({ash: {density, color, opacity, wind, fall, size, flutter,
  emberDensity, emberColor}, mist: {density, opacity, color, wind, height}})`, `definePreset(name, def)`
  (burst presets live in `src/render/fx/presets.js`), `trail(preset, x1, y1, z1, x2, y2, z2, {spacing, count})`,
  `flash(actor, {color, dur})` → `actor.model.flash()` when available and sets `actor.flashT`,
  `telegraph(shape, {x, z, r, dir (yaw or {x,z}), angle (full cone angle), length, width, inner, color,
  delay})` → handle `{setProgress(p), update(opts), remove()}` (with `delay` it fills and removes itself),
  `ring(x, z, color, radius, dur, {startRadius, thickness, intensity})`, `beam(..., {height, width, light})`,
  `debris(kind: stone|wood|bone|ice|flesh|metal|ash, x, y, z, impulse | {strength, count, size, x, y, z})`,
  `decal(kind: blood|ichor|poison|frost|water|scorch|burn|crack, x, z, {size, rot, color, life})`, `clear()`,
  `info()`. Additive particles use HDR colours (preset `intensity`) so bloom picks them up.
- `G.cam` extras: `follow(actor)`, `snap()`, `setManual(pos, look, fov)`, `stopCinematic(fireOnDone)`,
  `forward2D()` / `right2D()` (screen-up / screen-right on the ground, for WASD), `focus` (Vector3),
  `cinematic(keys[{pos, look, dur, ease, fov} | {from:'current'}], onDone, {spline, duration, ease, loop})` →
  `{stop()}`; easing names `linear, in, out, inOut, sine`. Shake/punch respect `settings.screenShake`.
- Post: r186 removed PCFSoftShadowMap — shadows use `PCFShadowMap` (soft via `shadow.radius`). Chain:
  RenderPass → Bokeh (photo mode only) → UnrealBloom (off on Low) → grading → OutputPass (ACES + sRGB);
  the composer target is HalfFloat with 4× MSAA on Medium/High.
- **Occluder see-through** (`G.occlusion`, `src/render/occlusion.js`, updated at `ORDER.camera + 1`): patched occluder
  materials discard fragments (4×4 ordered dither, soft edge, faint stipple ghost) that lie in a screen circle around
  the hero (~1.75 m radius), are nearer to the camera than the hero and above 0.35 m; anything closer than ~30 % of the
  follow distance to the camera dissolves entirely (a tower the camera has slid into). Active only in follow mode while
  playing / paused / dead (eases in/out), so title, intro, creation and photo mode are untouched; shadow maps are
  unaffected. API: `cutoutMaterial(mat)` (patched clone, cached per source), `patchCutout(mat)` (in place),
  `CUT_UNIFORMS`, `G.occlusion.enabled`; `?cutout=0` disables it (perf comparisons).
- `G.lights.add({..., shadowNear})`: point-shadow near plane per source (default 0.2 m; torches use 0.9 so their own
  flame cup does not cast a black disc on High). `G.fx.warmup()` (awaited at boot after the first area) compiles the
  lazily created telegraph / ring / beam shaders so their first use no longer stalls a frame for ~140 ms.
- *Pass 2 FX* (`src/render/fx/`, full API in `docs/contracts/pass2.md` "G.fx additions"): one module per subsystem
  (particles + emitters, debris kinds, decals atlas, telegraphs/rings, bolts, slashes, shockwaves, ground patches,
  light flashes, screen overlays, status visuals, sprites, rarity beams, numbers, gallery). Rules: every GPU buffer is
  allocated once at the High size and the quality preset only sets soft budgets (`FX_BUDGETS`), so a preset switch
  never reallocates or creates materials; `warmup()` creates one of everything hidden, compiles the scene and renders
  one frame (shadow-depth variants of the debris kinds), so no effect compiles a shader on first use (verified by
  `tools/test/fx-gallery.mjs`: 0 new programs). Hot paths avoid per-frame objects: attributes keep one permanent
  update range (`uploadAttr`), emitters/status write fields and arrays directly (no boxed-double calls), preset
  layers are compiled to one fixed object shape. Transient lights come from 20 persistent LightPool sources
  (`persistent`, recycled, fast attack). Status particles are emitted on the camera side of the body (inside the mesh
  they would be depth-hidden). Particle stretch quads must keep their winding (`perp = (dir.y, -dir.x)`), a mirrored
  quad is back-face culled (pass-1 streaks never rendered).

Quality presets (`src/core/quality.js`): `low | medium | high` → pixel ratio, shadow map size and
shadow-casting lights, light pool size, bloom on/off, particle budget, decal budget, draw distance.
Every preset must render a correct, non-black image. Switching presets at runtime must not
recreate the AudioContext or break the game.

## 14. Audio (`src/audio/`)

`G.audio.play(id, {x, z, vol, pitch})` (unknown ids: warn once, no throw). Positional sounds
attenuate by distance from the listener (player). Voice limiting per id and global, master
compressor/limiter. Buses: master, music, sfx, ambience, ui. `G.audio.music.setArea(id)`,
`G.audio.music.setIntensity(0..1)`, `G.audio.music.boss(phase)`, `G.audio.ambience.setArea(id)`,
`G.audio.footstep(surface)`, `G.audio.setVolume(bus, v)`. All sound is synthesised at runtime
(WebAudio) or pre-rendered by our own scripts. The full id catalogue lives in
`src/audio/catalog.js` and `docs/AUDIO.md`.
Implemented by `src/audio/index.js` (singleton `audio`, default export). Also: `init()`, `unlock()`,
`loop(id, opts)` → handle `{stop, setPos, setVolume}` (sustained sounds, virtualized beyond 16),
`setListener(x, z, yaw?)`, `music.stinger(id)`, `ambience.event(name)`, `getVolume`, `setPaused`,
`stats()` (+ legacy counters `stats.play/footsteps`), `meter()`. Integration: `G.audio = audio;
audio.init(); attachAudioHooks(G, audio);` — the hooks map the §4 events to sounds (hits, deaths,
loot + beam hums, chests, props, shrines, bosses, rifts, streaks, settings) and drive listener + music
intensity; systems still play what no event carries (`status_*`, `telegraph_warn*`, monster
aggro/attacks, skill impacts/loops, boss moves, UI clicks). Full API: `docs/AUDIO.md`.
*Pass 8/9 atmosphere + audio notes:* the resolver also maps `<id>_cast|_swing|_start|_impact|_spawn|_hit` to the base recipe
(`skill_warCry_cast` → `skill_warCry`, `skill_earthsplitter_impact` → `skill_earthsplitter_erupt`) and `elite_spawn` →
`elite_aggro`, so callers never produce unknown ids (`stats().unknown` stays 0 across the full tour). Area defs own their
`music` / `ambience` / `footstep` and a `surfaceAt(x, z)` in the build return (greyfields splat: stone road / dirt / grass /
ash; town: stone / grass / dirt; catacombs: stone, 'water' in pools + the cistern; hollow: mostly 'ash', bare-rock 'stone'
patches + bridges; bell tower / Ash Throne / rift: stone). Boss music is event-driven (`boss:intro` → layer 1, `boss:phase`
→ layer n, `boss:killed` → off + stinger). Palettes tuned per area on Low / Medium / High (`tools/test/atmo/gallery.mjs`
prints mean luminance per shot; the darkest scene, the Low rift, is 0.05 — never black). Dungeon water uses thin
domain-warped caustic lines (`makeWaterMaterial`). Tests: `tools/test/audio-tour.mjs`, `tools/test/atmo/{gallery,
perf150,weather}.mjs`.

## 15. UI (`src/ui/`)

DOM overlay `#ui` for menus/panels; one 2D canvas overlay `#overlay2d` for damage numbers,
nameplates and health bars (fast). `G.ui.open(id)`, `close(id)`, `toggle(id)`, `isOpen(id)`,
`anyModalOpen()`. Panel ids: `inventory, character, skills, talents, map, quests, stash, merchant,
blacksmith, healer, settings, pause, dev, dialogue, create, death`. Mouse over UI must never
trigger world clicks.

*Pass 1 implementation notes (UI):* `G.ui.register(id, {el, modal, escClose (default true), pauses (sets
state 'paused' while open), onOpen(arg), onClose(), update(realDt)})`; Esc closes the top Esc-closable panel,
else opens `pause` while playing; F2 toggles `dev`. `G.ui.banner(title, subtitle)`, `G.ui.toast(text)`,
`G.ui.overlay.add(fn(ctx, w, h), order)` (2D overlay layer, CSS px), `G.ui.loading.show/progress/hide`.
Screens: `title`, `intro` (narrator), `create` (class + name + rotating hero preview), `settings`, `pause`,
`credits`, `dev`, photo mode (P). F2 opens the dev panel only in game (`playing` / `paused` / `dead`), never over the
title, intro, loading or character creation (it can always be closed). Elements need class `interactive` (or be a button/input/.panel) to receive
the mouse. CSS variables in `src/ui/theme.css`; helpers in `src/ui/dom.js` (`el, injectCSS, toggle, segmented,
fade, clear`). Dev panel API: `G.dev.addSection(name)`, `addButton(section, label, fn)`, `addSlider(section,
label, {min, max, step, value}, fn)`, `addToggle(section, label, get, set)`, `addSelect(section, label, options,
fn)`, `addInfo(section, fn → string)` (section = name or section object).

*Pass 2 HUD notes:* `src/ui/hud.js` orchestrates `hud/` (layout, frame art, globes, skillbar, buffs, streak, areaMap),
`icons.js` (canvas emblem art for all 27 skills + potion + statuses/buffs: `getIcon(id, px)`, `drawIcon`, `iconURL`,
`resolveIcon`), `nameplates.js` (`G.ui.nameplates`, `G.ui.hover`), `bossBar.js` (`G.ui.bossBar`), `map.js` (`G.ui.map`,
panel `map`) and `minimap.js`. The bottom bar is a stack of design-space canvases (900×184 at the 1600×900 reference,
scaled by `--hud-s` = clamp(min(w/1480, h/832), 0.62, 1.4)); static iron art is drawn once per resize, the globe layer
every frame, the skill layer only when its signature changes. Contract details (what the HUD reads, events, map/fog
format, debug hooks): `docs/contracts/pass2.md` "HUD — as built".

*Pass 3 inventory notes:* panels `inventory` (I; B while no companion exists), `character` (C) and `stash` live in one
scaled sheet (`src/ui/inventory/`, `G.ui.inventory`); the reusable `ItemGrid` component + `Grid` model, 3D item icons
rendered with the main renderer (`G.ui.inventory.icons.apply(img, item)`), and the item tooltip
(`G.ui.itemTooltip.show(item, anchor, {context})`) are meant for the pass-6 merchant / blacksmith screens too. Full API:
`docs/contracts/pass3.md` "As built (inventory)". Pass 3 lead: bag / stash items and ground labels carry a green ▲ when
`G.upgrades.isUpgrade(item)`; the nearest 6 magic upgrades (≤ 16 m) are labelled on the ground without Alt; the sheet, a tooltip and the portrait are
pre-rendered invisibly on `area:enter` (`G.ui.inventory.prewarm()`, `?invwarm=0` off) so the first open does not hitch.

*Pass 5 economy notes:* `G.economy` (`src/game/economy.js`) — `buy('potion'|'scroll'|{uid})`, `sell(uid)`, `buyback(uid)`,
`gamble(slot)`, `salvage(uid)`, `salvageAll(rarity)`, `repair(uid|'all')`, `reroll(uid, affixIndex)`, `heal()`,
`refillPotions()`, `respec()` (first free, then 50 × level; the talents page N uses the same rule), `useScroll()`; every call
returns `{ok, reason?}` and plays `ui_error` + toasts on refusal. Panels (`src/ui/economy/`, `G.ui.economy`): `merchant`
(Wares / Buy-back / Gamble) and `blacksmith` (Salvage / Repair / Temper) open left of the bag inside `#inv-sheet`
(`G.ui.open('merchant', {tab: 'gamble'})`); `healer` has its own centred sheet. Selling: drag onto the merchant or
right-click in the bag; the blacksmith takes items the same way onto its anvil (instance wrappers around
`G.ui.inventory.gridTargets / insidePanel` and the bag grid's right-click). Walking > 9 m away closes a service panel.
Debug: `G.debug.openShop(id)`, `economy()`, `refreshStock()`, `giveScrolls(n)`, `wearGear(frac)`; F2 → Economy.

*Pass 5 town notes:* area `town` (`src/world/areas/town.js` + `townKit.js`, env_town kit): ~62×62 m walled Emberwatch, north
gate exit (`entrances[0]` → greyfields; the Grey Fields gate trigger leads back), safe (`def.safe`; no spawn plan in `src/world/spawns.js` → no monsters),
music/ambience `town`, footsteps stone (cobbles) / dirt. Build extras: `waypoints` (`town`, `stone: false` — worldsys adds the
ring + G.interact), `portalSpot`, `riftObelisk`, `zones` (one per NPC id for quest markers), `interactables` (stash chest:
own Object3D, lid opens while panel `stash` is open). `G.npcs` (`src/npcs/index.js`): `spawn(id, x, z, rot, {mode
'idle'|'work'|'wander', wander, workEvery, talkEvery, parent})` → Promise<Npc> (part-rig clone + AnimationMixer; Npc has
`walkTo(x, z, {run})`, `face`, `say(text)`, `greet`), `get(id)`, `pos(id)`, `remove(id)`, `interact(id)`, `portrait(id, canvas)`;
hover = camera ray vs. vertical cylinder (pauses wanderers), emissive highlight, name/title plate, `!`/`?` quest marks,
Alt shows all names, barks; click priority 60 → walk to → face → `G.dialogue.open`. Panel `dialogue` (`src/ui/dialogue.js`,
`G.dialogue.open(id) / close / advance / options() / choose(optId)`): lines from `pickDialogue` with `G.quests.state`, the
quest system reacts to `dialogue:open` / `npc:talk` (turn-ins / new quests), then the new state's lines follow; options Talk,
Quest (accept / report / ask + track), Trade / Gamble (`merchant`, `{tab}`), Blacksmith, Heal (`healer`), Farewell.
Debug: `G.debug.npcs()`, `talkTo(id)`, `npcScreen(id)`. Tests: `tools/test/town/town.mjs [--quick] [--quality=low|high]`.

## 16. Save (`src/core/save.js`)

localStorage key `ashfall.v1` = `{version, characters: [...], stash: {tabs: [[{item, x, y}]]},
lastCharId}`; settings in `ashfall.settings` (incl. `brightness`, `renderScale` since the pass-5 atmos fix round). Character: `{id, name, cls, level, xp, gold,
materials: {scrap, dust, embers}, inventory: [{item, x, y}], equipment: {slot: item}, bar: [6],
talents: {nodeId: rank}, quests, waypoints: [], difficulty, unlockedDifficulty, location:
{area, level, x, z}, potions, stats: {kills, deaths, playtime}}`. Autosave every 30 s, on area
change, level up, transactions and `beforeunload`. Pass 3 adds `gearInit` (starter gear given as real items) and a
transient `cursorItem` (item held on the cursor at save time, returned to the bag on load); bag / equipment / stash
changes are written 0.75 s after the last change. Pass 3 lead adds `upgradeHinted` (the one-time "Upgrade found — press I" toast was shown) and death wear: every
equipped item loses 10 % of its max durability per death (`src/inventory/durability.js`, floor 1 until the pass-6 blacksmith).
Pass 5 adds `scrolls` (town portal scrolls, start 3; the portal consumes them) and `economy` `{stock: {key, level, t,
entries}, buyback: [{item, price}], rot, gambles, rerolls, respecs, freeRefill}`; the durability floor is now 0 (repair at
the blacksmith).

## 17. Debug API & dev tools

`window.ASHFALL = {G, debug}` where `G.debug` offers at least: `spawn(type, n, opts)`,
`spawnPack(type, n, opts)`, `give(spec)`, `setLevel(n)`, `teleport(areaId, opts)`, `god(on)`,
`killAll()`, `fps()`, `setQuality(q)`, `newCharacter(cls, name)`, `startRift()`, `boss(id)`.
Every new system adds its own debug hooks here. F2 opens the dev panel (built on the same API).
Pass 1 provides `teleport(areaId | {x, z}, opts)`, `god(on)`, `setLevel(n)`, `setQuality(q)`, `fps()` (fps,
frame/worst ms, cpu update/render ms, draw calls, tris), `newCharacter(cls, name)`, plus test helpers `state()`,
`playerPos()`, `moveTo(x, z)`, `project(x, y, z)` → screen px, `sampleScreen()` → {mean luminance, litFraction},
`info()`. Integration adds `equip(slot, visualId)` (hero visuals) and `audio()` (AudioSystem stats; null with the stub);
the F2 panel gains **Equipment** (per-slot visual pickers, starter / random set) and **Audio** (context, voices, music
area + intensity, boss / storm / thunder / legendary test buttons) sections (`src/ui/devExtras.js`). `window.ASHFALL.ready` becomes true once the title (or the autostarted game) is interactive.
Test URL params: `?autostart=1&cls=ironclad&seed=1234&quality=low|medium|high&area=greyfields&nointro=1&name=X`.
Pass 3 lead adds `forceNextDrop(spec | item | [...])` (the next hero-side kill also drops these through the real kill path),
`lootRolls(n)` (kill drop table rolled n× — balance-bot time compression), `equipUpgrades()` (wear every bag upgrade by item
power); loot / inventory / talents hooks are listed in `docs/contracts/pass3.md`.

## 18. Testing

Playwright with real Chrome, headless (GPU works: ANGLE Metal, ~60 fps):
`chromium.launch({channel: 'chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist']})`.
Shared helpers in `tools/test/lib.mjs` (start static server, open game, wait for ready, new
character, screenshot to `tools/test/out/`, collect console errors, measure fps). Every
contributor runs the game in the browser, takes screenshots, LOOKS at them (Read the PNG) and
fixes what looks wrong. Zero uncaught console errors is the bar.
Regression smoke test: `cd tools && node test/smoke.mjs` (`--quick` = medium only) — title + gameplay in all
presets, click-to-move / hold-LMB / WASD / dodge / UI-click blocking / rebinding / Esc stack / runtime quality
switch / save+continue, fps + CPU ms, zero console errors, zero WebGL warnings, zero external requests;
screenshots + `report.json` in `tools/test/out/pass1/`. Since the pass-1 integration the smoke test also asserts audio:
title theme after the first gesture, Grey Fields music + ambience, footstep surface, dodge-roll sound, menu sounds, and
— after Low/High/Medium switches plus a 120-sound burst — the same running AudioContext, audible output and working
volume sliders (Brief #109). `lib.mjs`'s server now sends `Cache-Control: no-cache` (was `no-store`, which made Chrome
report spurious `net::ERR_ABORTED` on GLB fetches).
Integration check: `cd tools && node test/integration.mjs` — `G.items` + drop rolls + elite names in the browser, tips/lore
modules reach the loading screen, `item:equipped` events change the hero's visuals (helm hides headgear), every class
loads its GLB + starter gear, env-kit instancing + GLB-anchored entrances, the `?envkit=0` procedural fallback, zero
console errors (screenshots `integration_*.png` + `integration.json` in `tools/test/out/pass1/`).
Pass-1 fix verification: `cd tools && node test/qa/r1_fixcheck.mjs [--only collide,occlusion,hidden,look,high,entrance,hitch,leak,ui]`
(thin-prop collision + reachability, hero visibility by pixel diff behind occluders incl. every QA-hidden spot with a
see-through-off control, carried light, High torch shadows, entrance toast, FX first-use frame time, geometry leak on
preset switches, settings footer, intro → creation camera, F2 over creation) → `tools/test/out/qa-pass1-r1-fix/`;
`node test/qa/r1_perfcmp.mjs "" "&cutout=0"` compares uncapped fps per preset and URL variant.
Pass-1 fix round 2: `cd tools && node test/qa/r2_fixcheck.mjs [--only bind,pause,switch,leak,astar,ruins,title]` (rebind
trap + swap + persistence, click-to-move order across the pause menu, presented-frame luma across preset switches, GPU
texture/geometry plateau over quit/continue cycles and rapid class clicks, A* cost, farm-ruin coal beds + interiors, title
tagline) → `tools/test/out/qa-pass1-r2-fix/`.

*Pass 5 — rift + modes (as built):*
- **Rift** (`src/rift/`, area `src/world/areas/rift.js`, UI `src/ui/rift.js`): `G.rift.start({level, seed, tileset})` remembers the
  return spot and loads area `rift` (fresh seed per run: `rift:<charId>:<n>`; layout = `generateRiftLayout` in `src/rift/riftGen.js`,
  rooms + 4 m corridors on the catacomb 2 m grid, tilesets `crypt | ossuary | abyss` from env_catacombs + env_hollow, low walls on
  the camera (south/east) side, violet grading, floating shards). Level = character level + ½ difficulty item-level bonus.
  `G.rift.run` = {level, timeLeft (600 s), progress 0..1, points, required, phase 'progress'|'guardian'|'complete'|'failed',
  guardian}. Points per kill: normal 1 · champion 4 · rare 8 · mini-boss 15; required = 1.25 × the spawned points (min 320),
  aggressive reinforcement packs emerge when not enough are left (a rare-geared bot clears in ~4.7 min). 100 % →
  `G.bosses.spawnGuardian(template, {x, z, level, onDeath})` (fallback: a scaled mini-boss rig + `G.ui.bossBar`); guardian death →
  boss-rank loot, `character.stats.riftsCompleted` / `riftBest`, portal home (walk in → town, else the return spot). Timer
  expiry → monsters near the hero crumble, `stats.riftsFailed`, portal, auto-home after 15 s. A save inside a rift stores the
  return spot as the location. Obelisk: the town build returns `riftObelisk {x, z, rot}` → auto-placed on `area:enter` town
  (or `placeRiftObelisk(group, x, z, {rot, nav})` from `src/rift/index.js`), used through `G.interact` (dialog panel `rift`).
  Debug: `startRift(opts)`, `riftProgress(p)`, `riftTimer(s)`, `riftInfo()`, `riftObelisk()`, `riftHome()`; F2 section "Rift".
- **Bot brain** (`src/modes/brain.js`): `new BotBrain(agent, {lootPickup, explore})` — dodge telegraphs about to land
  (`teleContains`), potion < 45 % life, loot when quiet, best-fit skill (channel/AoE when surrounded, gap closers 5.5–15 m,
  buffs when a fight starts, summons, single-target spells gated, basic attack otherwise; casters back off), hunt the nearest
  pack, leash (companion). `playerAgent(hold)` drives the hero through `G.skills.castSkill(id, point, target, {slot, action:
  'botChannel', silent})`.
- **Demo mode** (`src/modes/demo.js`, F3; F3 again or Esc ends it): `G.demo.toggle()/start({hud})/stop()`; while active the player's gameplay actions
  are ignored (instance wrappers on `G.input.down/pressed`, removed on stop), channels are held through the virtual action
  `botChannel`, area exits are disarmed, death auto-respawns, the camera flies eased orbits (`G.cam.setManual`, 3 shot types),
  HUD + nameplates hidden (H toggles). Debug: `demo(on, {hud})`, `demoStats()`.
- **Companion** (`src/modes/companion.js`, B): `G.companion.toggle()/enable(on)` (saved as setting `companion`), actor
  {kind 'companion', faction 'hero', onKilled} in `G.spatial` + `G.ui.nameplates.extra` (green bar) + name on the overlay;
  PlayerModel of the paired class (Ironclad ↔ Hexweaver, Gravecaller → Ironclad); simplified kits hit through `G.combat.aoe /
  damage / projectiles` (≈ 0.6 × the player's weapon damage); follows / regroups, blinks back > 24 m, respawns after 10 s,
  never picks up loot. While `G.companion` exists, B is the companion key (the inventory is I). Debug: `companion(on)`,
  `companionInfo()`.
- **Photo mode** (`src/ui/photo.js`, P): free camera (WASD/QE, drag to look, wheel = speed), HUD + nameplates hidden, DOF
  panel (focus distance, aperture, fly speed, DOF on/off, focus hero / centre; F = focus centre, [ ] focus, − = blur, H hide).
  API `setFocus(m)`, `setAperture(a)`, `setDOF(on)`, `heroDistance()`.
- Tests: `cd tools && node test/rift/rift.mjs [--only obelisk|look|full|expire]`, `node test/rift/riftbot.mjs` (pacing),
  `node test/modes/modes.mjs [--only demo|companion|photo]` → `tools/test/out/{rift,modes}/`.

*Pass 6/7 town + rift integration notes (lead):* the end-to-end flow by real input is `tools/test/townflow.mjs [--only
econ,stash,diff,quests,travel,effects,demo,companion,rift,death,save]` (screenshots + report in `tools/test/out/townflow/`).
Rules added while integrating: (1) **rift guardians are not story bosses** — `G.quests` ignores `boss:killed` from a
`rank 'guardian'` actor and never calls `bossDefeated` for a mini-boss type killed inside area `rift` (a fallback guardian
rig of type `slagjaw` / `siltAbbot` would otherwise set `flags.slagjaw` / `flags.siltAbbot`, open the Hollow gate / the deep
stair and suppress the real mini-boss); (2) **town portal inside a rift**: no return portal can be anchored there, so T (or
the scroll button) asks once, and a second press within 3 s abandons the run through `G.rift.goHome()` (no scroll used);
the rift's own portal still opens after the guardian; (3) difficulty changes inside a rift apply to the next rift
(`G.difficulty.respawnArea` skips the rift); (4) the rift dies with its guardian: 1.4 s after the kill the enemies within
30 m of the hero crumble to ash (no loot / XP), so the loot explosion and the portal home are never blocked by a teleporting
elite; the waypoint panel's Difficulty button sits in its footer beside Close. A save written in a rift stores the rift's
return spot as the location.

*Pass 5 worldsys (src/worldsys/, src/ui/waypoints.js):* G.interact (hover outline + label, click → walk → use; player
click priority 45), G.waypoints (+ panel `waypoints`), G.portal (T), G.destructibles, G.chests, G.shrines, G.weather — full
API in `docs/contracts/pass5.md` "worldsys — as built". Objects are parented to one `worldsys` group in the scene (not the
area group), cleared on `area:exit`; solid ones push the hero out (circle colliders) instead of being rasterised into the
already finalised nav grid. Hero-side `G.combat.aoe` calls are wrapped (behaviour unchanged) so area hits break
destructibles; hero projectiles are scanned per frame. Prop fragments use registered `G.fx` debris kinds (`ws_<piece>_frag_N`)
and free room in the shared debris budget first (oldest gore chunks expire a frame early). Weather: GPU rain streaks +
splash rings around the hero, wet grade (fog / hemi / key / saturation scaled from the area palette, restored exactly when
dry), lightning = distant `G.fx.bolt` + key/hemi light flash + `ambience.event('thunder', {delay})`. Waypoint arrival and
discovery set the death checkpoint (`G.combat.player.checkpoint`, kind 'waypoint'). Test: `cd tools && node
test/worldsys/check.mjs [--only props,chests,shrines,waypoints,portal,weather]` → `tools/test/out/worldsys/`.
