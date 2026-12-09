# Pass 2 contract — combat + Ironclad + monsters

Binding addendum to `docs/ARCHITECTURE.md` for Pass 2 (Brief #117 pass 2). Stage 1 builders work in
parallel against these interfaces; Stage 2 (Ironclad + feel lead) integrates. If you must change an
interface, edit this file (small Edit) and say so in your report.

Existing code to build on (read it): `src/main.js` (boot + `// SYSTEMS:` markers where systems
register), `src/core/loop.js` (`ORDER`), `src/core/G.js`, `src/render/fx/index.js` (G.fx facade),
`src/entities/player.js`, `src/entities/playerModel.js`, `src/world/nav.js`, `src/core/spatial.js`,
`src/items/index.js` (G.items), `src/data/*` (classes, progression, difficulty, items/stats.js stat
keys, eliteNames), `src/audio/catalog.js` + `docs/AUDIO.md` (sound ids), `docs/ASSETS.md` (rigs,
clips, impact times, speeds).

## Ownership (Stage 1)

| builder | owns |
|---|---|
| monsters | `src/entities/monsters/**`, `src/world/spawns.js` (area population), monster debug/dev entries |
| combat | `src/combat/**`, `src/game/stats.js`, `src/game/progression.js`, `src/game/killstreak.js`, `src/game/potions.js`, `src/ui/death.js`, health orbs (`src/combat/orbs.js`) |
| fx | `src/render/fx/**`, `tools/test/fx-gallery.*` |
| hud | `src/ui/hud.js`, `src/ui/hud/**`, `src/ui/icons.js`, `src/ui/minimap.js`, `src/ui/map.js`, `src/ui/bossBar.js`, `src/ui/nameplates.js` |

Shared: `src/main.js` (register your system at the `// SYSTEMS:` markers with small Edit calls),
`src/core/G.js` (only add fields), docs. Stage 2 (ironclad lead) owns `src/skills/**` and may edit
anything afterwards.

## G.monsters (`src/entities/monsters/manager.js`)

```js
G.monsters = {
  list,                     // live actors (enemies AND allied minions), each per ARCHITECTURE §5
  corpses,                  // [{id, x, z, type, maxHp, level, t, consumed}] (Gravecaller uses later)
  spawn(typeId, x, z, opts) // opts: {level, rank: 'normal'|'champion'|'rare'|'miniboss', affixes, packId,
                            //        faction: 'enemy'|'hero', owner, ttl, aggro, emerge: bool}
  spawnPack(typeId, x, z, count, opts)  // ring/blob placement on walkable cells; opts.mix: [{type, n}]
  spawnElitePack(x, z, {rank: 'champion'|'rare', family, level, affixes?}) // names + affixes + minions
  kill(m, info)             // info {killer, element, overkill, frozen, skillId, style?}; picks death style
  knockback(m, dirX, dirZ, metres)      // respects mass, stops at walls
  nearestCorpses(x, z, r, n), consumeCorpse(c)
  count(faction?), clear(), update(dt)
  types                     // type table (types.js)
}
```
Monster actor extra fields: `type, rank, elite {rank, name, affixes}, attackT, state ('idle'|'chase'|
'attack'|'flee'|'burrowed'|'stunned'|'frozen'|'dead'), anim {clip, t}, hitFlash, packId, xp`.
`G.combat.damage` calls `G.monsters.kill(m, info)` when a monster's hp ≤ 0; the manager plays the
death style:
- `frozen` (killed while frozen) → **shatter**: parts become ice debris + ice burst + `death_shatter`.
- element `fire` → **burn to ash**: charring tint, crumble/sink, ash+ember particles, `death_burn_ash`.
- overkill ≥ 1.0× maxHp or `style: 'explode'` → **physics explode**: every rig part becomes a debris
  chunk with impulse away from the killer, blood/bone burst, `death_gib`/`death_explode`.
- otherwise → **corpse**: Death clip, stays ~25 s, then sinks. Corpses are recorded in `corpses`.
Rig parts are registered as debris kinds via `G.fx.registerDebrisKind(id, geometry, material)` (FX).

Monster attacks: every heavy attack uses `G.combat.telegraph(...)` (red marker, dodgeable) synced to the
rig's `impact_<Clip>` extra; light swarm swipes may hit directly. Ranged uses
`G.combat.projectiles.spawn`. Monsters call `G.audio.play('mon_<type>_<event>', {x, z})`.

Scaling (shared, owned by combat in `src/combat/scaling.js`):
`monsterHp(level, hpMul, difficulty)`, `monsterDmg(level, dmgMul, difficulty)`,
`monsterXp(level, rank)`. Target time-to-kill with level-appropriate gear: ghoul dies to 1–2 Sunder
hits, knight ~5–6, champion ×4 hp, rare ×7, mini-boss ~40 hits. Rank multipliers: champion hp×4 dmg×1.5,
rare hp×7 dmg×1.8, miniboss hp×25 dmg×2.

**As built (monsters builder).** Files: `types.js` (17 types incl. allies + 3 mini-bosses), `render.js` (instanced
part rigs), `ai.js`, `elites.js`, `manager.js`, `combatBridge.js` (all G.combat calls; a local fallback only while
G.combat is missing), `debug.js`; population `src/world/spawns.js` (`SPAWN_PLANS[areaId]`, runs on `area:enter` when a
character is in play; `?nomonsters=1` disables it). Extra API: `spawnPack(null|type|'mixed', x, z, n, {mix, rng, level,
spacing, packId, packTag, aggro})`, `spawn(..., {emerge, rise:false, noLoot, clone, hpMul, xpMul, summoner, name})`,
`token(kind, max, dur)` (light-warning budget), `later(s, fn)`, `peaceful` (debug: no proximity aggro), `ready` (Promise:
every rig baked + shaders compiled), `stats`, `renderer`, `elites`. `kill()` returns true and emits `monster:killed` /
`minion:died`; `G.combat.damage` → `G.monsters.kill` for lethal hits (actors have NO `onKilled`); actors have
`applyKnockback(dx, dz, m)` → `knockback()` (mass-scaled slide with friction, stops at walls, staggers).
Actor fields beyond §5: `type, def, rig, rank ('normal'|'champion'|'rare'|'miniboss'), elite {rank, name, affixes (ids),
affixNames, color} (mini-bosses get `elite.rank = 'miniboss'`), displayName (rare minions "Grimskull's Thrall", copies
"… (copy)"), state, anim {clip, t, …}, hitFlash (0..1, decays ~0.12 s; combat's `= 1` works), frontBlock (wardens 0.9),
dmg, xp, packId, pack, aggro, target, owner/ttl (allies), noLoot/clone/summoner, questTarget ('nameInAsh' on Morrow
Grimtallow), shieldT (shielding bubble; also sets `invulnerable`), hidden (burrowed: not drawn, `untargetable`).
Death styles: `shatter` (frozen), `ash` (fire or charred/molten types), `embers` (imps), `explode` (overkill ≥ maxHp,
explosive skill ids, `hit.deathStyle 'explode'`, bloaters always — their death pops a 0.3 s circle + poison gas),
`corpse` (Death clip, 25 s, sinks; recorded in `corpses`), allies `collapse` / `dissolve` (ttl). Rig parts are registered
as FX debris kinds `rig:<rigId>:<partIndex>` and thrown with `G.fx.debrisFrom(kind, worldMatrix, {vx,vy,vz,spin,color})`.

## G.combat (`src/combat/`)

ARCHITECTURE §6 plus:
```js
G.combat.damage(target, hit) → {amount, crit, killed, blocked}
G.combat.heal(actor, amount, opts)
G.combat.aoe(x, z, r, faction, hit, opts) → hits[]          // opts.cone {dirX, dirZ, halfAngle}
G.combat.telegraph({shape, x, z, r, dir, angle, length, width, delay, faction, hit, source, onResolve})
G.combat.projectiles.spawn({...ARCHITECTURE §6, visual: 'arrow'|'fireball'|'cinderBolt'|'boneShard'|
                            'iceShard'|'marrowLance'|'waterBolt'|'bile'|'crow'|...})
G.combat.status   // StatusSet helpers: apply(actor, status), has(actor, key), clear(actor)
G.combat.groundEffects.add({x, z, r, dur, faction, tick, hit, visual})  // burning ground, frost field…
G.combat.onHitHooks / onKillHooks  // arrays of fns for legendary mods & talents (stage 2 / later passes)
```
Player intake: armor (`dr = armor / (armor + 50 * attackerLevel)`), resist, block (shields), dodge
i-frames (`player.invulnerable`), god mode. Player death → `G.state = 'dead'`, death screen
(`src/ui/death.js`): "You have fallen", lose 10% carried gold, respawn at the last checkpoint (area
entry/waypoint) — town respawn once the town exists (Pass 6). Rage: +on hit dealt/taken.
Hit-stop policy: crit/heavy skill hits request 0.04–0.09 s, rate-limited (max one per 0.12 s);
kills of big things 0.1 s. Shake via `G.cam.shake`.
Generic legendary mods implemented by combat via hooks: `killExplode, fifthHitShock, lightBurn,
killChainLightning, critFreeze, lowLifeWard, dodgeFlameBurst, potionNova` (params in
`src/data/items/legendaries.js` LEGENDARY_MODS). They activate from `G.player.mods` (a Set filled by
stats.js from equipped items + talents).

## Stats & progression (`src/game/`)

`G.stats.compute(player)` → fills `player.stats` from `src/data/classes.js` base + level growth
(`src/data/progression.js`) + equipped item stats (`src/items/itemStats.js`) + talents + buffs.
Required keys: `maxHp, armor, resist{...}, dmgMin, dmgMax, aps, critChance, critDmg, moveSpeed,
resourceMax, resourceRegen, cdr, lifeOnHit, lifeSteal, areaDmg, elementPct{...}, skillRanks{}, mods
(Set), goldFind, magicFind, blockChance, thorns`. Recompute on `item:equipped`, level-up, buffs.
`G.progression.addXp(n)`, `.level`, `.xpToNext`, `player:levelup` (+ pillar of light, ring, sound
`player_levelup`). Kill streak (`G.killstreak`): chain window 2.5 s, `killstreak` event per kill with
count, bonus XP when it ends (DESIGN §9).

Player resource API (used by skills + HUD): `player.resource`, `player.resourceMax`,
`player.resourceKind` ('rage'|'mana'|'essence'), `player.spend(n) → bool`, `player.gain(n)`.

## G.skills (Stage 2) — what the HUD reads
```js
G.skills.barInfo() → 6 × {slot: 'LMB'|'RMB'|'1'..'4', key, id, name, icon, cd, cdMax, cost,
                           affordable, active, locked}
G.skills.cast(slotIndex, worldPoint, target)
```
HUD must render gracefully if `G.skills` is null (empty slots).

**As built (Stage 2 — Ironclad lead).** Wiring: `installSkills(loop)` (`src/skills/index.js`, one line in main.js right after
`installCombat`) → `G.skills` (`skillSystem.js`, loop at `ORDER.skills`), the Ironclad set (`ironclad.js`), actor motion
(`motion.js`: knock-up lifts, pulls, drags — pooled-actor safe), skill visuals (`skillFx.js`: instanced chain links + hooks,
spectral anvil, rock spikes, avatar sigil; compiled at `game:ready`), the skills panel (`skillPanel.js`, panel id `skills`, key K
or a click on a HUD slot). All feel tunables: `src/game/feel.js`.
- `defineSkill({id, cls, name, unlockLevel, cost, cooldown, element, tags ['attack' → attack-speed scaled | 'spell' | …],
  targeting 'melee'|'point'|'self', range, minRange, clip, clipSpeed, recover, cadence, uncancellable, noRepeat, face,
  channel {startCost, costPerSec, tick, minTime}, isActive(), describe(t), cast(ctx), impact(ctx), tick(ctx), update(ctx, dt),
  end(ctx), cancel(ctx)})`. `ctx = {caster, x, z, dist, dirX, dirZ, rot, target, rank, mods, stats, rate, clip, clipRate,
  impactT, slot, action, data, dmgMul, has(mod), hit(pct, extra) → hit for G.combat (weaponHit × rank), held(), after(s, fn)}`;
  `cast()` may set `ctx.update = (dt) => keepGoing` for scripted hero motion (movement locked until it returns false, then
  `ctx.recoverAfter` / `ctx.busyAfter`).
- Timing: clip rate = `stats.aps / ATTACK.refAps` for 'attack' skills (else cast speed) × `clipSpeed`; `impact()` fires at the
  hero GLB's `impact_<Clip>` / rate; movement unlocks at impact + `recover`; the next cast may start at `cadence × clip`.
  Presses during a cast are buffered 0.6 s (checked BEFORE LMB attack mode re-swings) and an RMB / 1–4 press cuts the recovery of a
  landed cast (and an early LMB wind-up) — `_canCancelInto(def, fresh)`; a dodge roll cancels a cast before its impact and ends channels; walking after a
  cast cuts the rest of the attack clip. Cooldowns × (1 − `stats.cdr`), costs via `player.spend`, ranks = 1 + `stats.skillRanks`
  (+10 % damage per extra rank).
- API: `cast(slot, point, target)` (contract), `castSkill(id, point, target, {slot, action, force, free, silent, ignoreLevel})`,
  `barInfo()` (6 entries + `costKind, channel, rank, unlock`), `describe(id)` (live numbers), `assign(slot, id)` (swaps; emits
  `skills:bar`), `bar` (= `character.bar`), `rank(id)`, `cooldown(id)`, `hasMod(caster, mod)`, `isUnlocked(id)`, `busy`, `act`,
  `chan`, `attack` (LMB attack mode), `motion`, `fx`, `addTask(fn, {end})`, `cancelAll(reason)`, `counters`.
  Saved on the character: `bar` (6 ids), `skillsKnown` (unlocked ids; new unlocks are placed in the first free slot + toast).
- Input: LMB press on / near an enemy (`G.ui.hover` or ≤ 1.35 m from the ground point) starts attack mode (player click handler,
  priority 100): walk into range (`range + radius`), use the LMB skill while held, re-target the next enemy under the cursor;
  `player.attackHold` suppresses hold-to-walk. Shift+LMB = attack in place. RMB / 1–4 cast at the cursor (hovered enemy =
  target), hold repeats (`noRepeat` skills excepted), channels run while their input is held.
- Ironclad (DESIGN §4): sunder (Attack1/2 cleave, crit → 3.4 m fling + explode death), bulwarkRush (23 m/s charge, side-bowl +
  stun, shield bash; `rushDrag` drags + fire detonation), ironCyclone (channel, 4 ticks/s, move at 78 %, `cyclonePull` drags in
  from 6.5 m, `cycloneFireTrail` fire ground), skyfall (Leap arc, airborne i-frames, slam + stun + spikes + crack; `skyfallAftershock`
  3 rings), warCry (buff + rage + fear weak normals; `roarTaunt` pulls + taunts instead), earthsplitter (gold line, racing molten
  crack, eruption with rock spikes, knock-up + stun; `quakeTrident` 3 fissures), chainHook (iron chain flies, first enemy hit is
  stunned + reeled in; heavy bosses pull the hero instead; `hookCone` chains every enemy in a cone), anvilDrop (gold circle, spectral
  anvil falls 0.7 s; `anvilTriple` three), wrathOfIron (10 s avatar: ×1.24 scale, glow, ember emitter, light, molten sigil, buff,
  shockwave on every hit; `wrathEternal` +0.5 s per kill). Sounds: `skill_<id>` via the `skill:cast` hook + `_impact/_loop/_end/
  _shockwave/_rumble/_erupt/_hit/_pull/_fall/_aftershock/_explode` played by the skills.
- Integration changes elsewhere (all small): `player.js` (`attackHold`, `speedMul`), `playerModel.js` (`setGlow(color, k)`),
  `combat/index.js` (hit flags `noRage`, `noHitStop`; the killing blow's knockback is passed to `monsters.kill` as `info.knock`),
  `monsters/manager.js` (corpse fling from `info.knock`, crowd-scaled hit flash, nudges < 0.45 m do not stagger, big-hit flinch is a
  `MONSTERS.flinchChance`, global `MONSTERS.hpMul / dmgMul` from feel.js). Debug: `G.debug.cast(id, x, z, opts)`,
  `fillResource(f)`, `resetCooldowns()`, `skills()`, `assignSkill(slot, id)`; F2 **Skills** (unlock all, fill Rage, cast at
  cursor, toggle the 10 Ironclad mods).

## G.fx additions (FX builder)
`registerDebrisKind(id, geometry, material, {scale})`, `bolt(x1,y1,z1,x2,y2,z2,{color, width,
branches, dur})` (lightning), `slash(x, z, rot, {radius, arc, color, dur, height})` (weapon swing arc),
`shockwave(x, z, {radius, color, dur})`, `groundPatch(kind:'fire'|'frost'|'poison'|'water'|'lava', x, z,
r, dur) → handle`, `lightFlash(x, y, z, color, intensity, distance, dur)` (transient LightPool light),
`screenFlash(color, alpha, dur)`, `lowHealth(0..1)` vignette pulse, element tints for statuses
`statusFx(actor, key, on)`; telegraph handle `{setProgress(0..1), remove()}`; damage numbers merge
rapid hits on the same target, crits large with punch, element colours, `toPlayer` red.

*As built (FX, pass 2 — all additive, pass-1 calls unchanged):*
- `registerDebrisKind(id, geometry, material, {scale, cap=64, bounce, friction, life:[a,b], sink, crumble,
  castShadow, color, spin})` → kind (idempotent; geometry/material stay shared, never disposed by FX; shaders
  compiled in the background at registration). Spawn: `debris(id, x, y, z, {vx, vy, vz, quat, scale, color, spin,
  life, count})` ((x,y,z) = geometry origin, registered kinds default to 1 chunk) or `debrisFrom(id, object3D |
  matrix4, {vx, vy, vz, spin, color, life})`. Built-in kinds: `stone wood bone ice flesh metal ash`.
- `bolt(...) → {set(x1,y1,z1,x2,y2,z2), remove(), alive}`; extra opts `jag, light, sparks, intensity`; `dur: 0` =
  until removed (channels). `slash(x, z, rot, {radius, arc, color, dur, height, width, tilt, dir: ±1, heavy,
  sparks, light, echo})` — `heavy: true` for Ironclad swings (wider, warm smear echo, sparks, light).
  `shockwave(x, z, {radius, color, dur, height, intensity, dust, light, decal: 'crack'|'slam'|'scorch'|'frost',
  debris})`. `groundPatch(kind, x, z, r, dur(0 = until removed), {intensity, light, particles})` →
  `{set({x, z, r}), extend(s), remove(), alive}`.
- `lowHealth(k)`: k = vignette strength 0..1 (0 off), heartbeat pulse; `null` = automatic from
  `G.player.hp / maxHp` (combat's playerState currently drives it every frame). `screenFlash(cssColor | hex, alpha,
  dur)`.
- `statusFx(actor, key, on)` keys `burn freeze chill shock stun weaken fear poison slow` (+ `-ing/-ed` aliases);
  actors need `pos`, `height`, `radius`; visuals drop when `actor.alive === false`. `statusTint(key)` → hex tint for
  renderers (`G.fx.tints`). `emitter(preset, x, y, z, {rate, ttl, follow, offsetY, radius, ...}) → {set, setRate,
  setRadius, remove, alive}`; `column(x, z, {color, height, dur, width})` temporary light pillar.
- `telegraph(shape)` shapes `circle cone line ring rect` (rect = centred `width × length`), opts `gold: true` /
  `variant: 'gold'` (player skills), `onResolve`; handle adds `resolve()`; `remove()` at full progress flashes
  (resolved), earlier it just fades (cancelled).
- `damageNumber(..., {crit, element, heal, toPlayer, dot, text, target})`: `target` merges rapid hits on that
  actor; without it, same-kind hits on the same spot (≤ 0.55 m, 0.35 s) merge. `beam(x, z, color | null,
  {rarity: 'magic'|'rare'|'legendary'|'unique', height, width, light, intensity})` (loot beams; null colour = rarity
  colour). New burst presets: `gore impact portal_swirl` + helper presets (`status_*`, `patch_flame`, `beam_*`, …).
- Budgets per preset (`FX_BUDGETS` in `src/render/fx/common.js`): particles = quality preset, debris 160/320/520,
  decals 48/128/224, numbers 40/80/140, status actors 24/48/96, flashing lights 8/14/20, bolts 12/24/32.
- Gallery + verification: `cd tools && node test/fx-gallery.mjs` (screenshots of every effect, first-use compile
  probe, stress fps per preset → `tools/test/out/fx/`), manual page `tools/test/fx-gallery.html`, `?fxgallery=1`.

## HUD (`src/ui/hud.js` + modules)
Globes (original design, animated liquid), resource globe colour by class (rage ember-red-orange,
mana deep blue, essence sickly green), 6-slot skill bar with icons (`src/ui/icons.js` draws an
original icon for every skill id in DESIGN §4 + potion), cooldown sweep, unaffordable tint, key
labels; XP bar; potion count + cooldown; buff bar; kill streak banner ("Massacre ×47", tiers);
nameplates + health bars on `#overlay2d` for elites (blue/yellow name, affix list), damaged normals
(thin bar) and allies; boss bar API `G.ui.bossBar.show({name, title})`, `.set(pct, phase)`, `.hide()`;
minimap (corner) + full map overlay on Tab, both revealing as you explore (fog of war persisted per
area in the save character `explored`), markers (player, waypoints, entrances, quest markers API
`G.ui.map.setMarkers([...])`).

**As built (HUD builder).** What the HUD reads (all optional, it degrades when a field is missing):
`G.player.hp/maxHp/resource/resourceMax/resourceKind/level/status/god`; `G.skills.barInfo()` entries may also carry
`desc`, `costKind`, `channel` (cost per second), `rank`, `unlock` (tooltip text falls back to `G.skills.describe(id)` /
a def's `describe(ctx)` / `src/ui/hud/skillText.js`); `G.potions.{count, max, cd, cdMax, drink()}` (clicking the potion
socket calls `drink()`); `G.progression.xp` (TOTAL xp, = `character.xp`); `G.stats.buffs` `[{id, name, icon, dur, t,
debuff?, stacks?, desc?, hidden?}]` (`icon` = an icons.js id or alias, e.g. a skill id, `fury`, `swiftness`, `greed`,
`warding`, `kindling`, `ward`, statuses); player debuffs from `player.status.has(key)` (+ `get(key)` → `{t|remaining,
dur}` for the timer veil); events `killstreak {count}`, `killstreak:end {count, bonus}` (the banner shows the bonus, so
no extra toast is needed), `player:levelup {level}` (HUD banner; `G.ui.hud.showsLevelUp = true`), `player:xp`,
`boss:intro {boss}` / `boss:phase {boss, phase}` / `boss:killed` (boss bar auto-shows with `boss.displayName|name`,
`boss.title`, `boss.phases` thresholds, tracks `boss.hp/maxHp` and `boss.phase`). Low-life edge pulse: owned by
`G.fx.lowHealth` (FX screen vignette, automatic); the HUD only has a CSS fallback when FX lacks it.
Nameplates read `G.monsters.list` + `G.combat.dummies.list` + `G.ui.nameplates.extra`; per actor: `pos, height,
radius, hp, maxHp, alive, faction, rank, elite {rank, name, affixes}, kind ('boss' → no plate), type, displayName|name,
untargetable, hidePlate, plateScale`. **`G.ui.hover`** = the enemy under the cursor (screen-space body box, nearest
centre wins; null over UI), and that actor gets `hovered = true` (renderers may tint it).
Boss bar: `G.ui.bossBar.show({name, title, phases = [0.66, 0.33], actor?, color?})`, `.set(pct, phase)`,
`.hide(delay)`, `.visible`. Map: `G.ui.map.setMarkers([{id, x, z, kind: 'quest'|'objective'|'npc'|'poi'|'danger',
label, color}])`, `addMarker`, `removeMarker(id)`, `clearMarkers`, `open/close/toggle` (panel id `map`, action `map` =
Tab, non-modal, the game keeps running), `current` (AreaMap), `exploredFraction()`, `revealAll()`. Fog of war:
2 m cells revealed within 22 m of the hero, saved by a save writer as `character.explored[areaKey]` =
`"v1|w|h|cell|base64(varint run lengths)"` (areaKey = area id, `id:level` for level > 1; rifts are not persisted).
Debug: `ASHFALL.debug.hud.{fakeBar(true|array|fn|false), setHp(f), setResource(f), streak(n, {rate, end, bonus}),
levelUp(n), boss(name, title, pct, phase), dummies(n, r), clearDummies(), revealMap(), info()}` + F2 "HUD" section.
Test: `cd tools && node test/hud-check.mjs` (screenshots `tools/test/out/pass2-hud/`).

## Combat details (combat builder, binding for monsters / skills / HUD)

**Factions.** `aoe(x, z, r, faction, hit)`, `telegraph({faction})`, `groundEffects.add({faction})`: `faction` = the
faction that gets HIT (same rule as `G.spatial`). If a `source` is given and `source.faction === faction`, combat flips it
(so `{source: monster, faction: 'enemy'}` also hits heroes). `projectiles.spawn({owner, faction})`: `faction` = the
projectile's side (defaults to `owner.faction`); it hits the other side. Player dodge i-frames make projectiles pass through.

**Difficulty.** `scaling.monsterHp(level, hpMul, difficulty?)` / `monsterDmg(level, dmgMul, difficulty?)` INCLUDE the
difficulty multipliers (`difficulty` defaults to `G.character.difficulty`). Store them on the actor (`m.maxHp`, `m.dmg`)
and hit with `amount: m.dmg * attackCoef`. `combat.damage` does NOT re-apply difficulty to hits that have a `source`;
it scales source-less enemy hits (`{faction: 'enemy'}` traps, lava, arena hazards) by `dmgMult`. `monsterXp(level, rank)`
= base XP × rank (no difficulty); progression applies level difference, difficulty `xpMult` and the hero's `xpPct`.
Rank multipliers are exported as `scaling.RANK = {normal, champion, rare, miniboss, boss}` → `{hp, dmg}`.

**Hero damage.** Skills pass `amount` = BASE damage before % modifiers: `G.combat.weaponHit(caster, pct)` (rolls
`stats.dmgMin..dmgMax` (weapon + flat) × pct/100; `pct` 100 = one weapon hit; reference: Sunder 160).
`damage()` then multiplies `dmgPct`, element %, area % (`hit.area: true`, set automatically by aoe/telegraph/ground
effects), `dmgVsElites` (rank ≠ normal / boss), weaken/shock, crit (rolled from `source.stats` if `hit.crit` is
undefined), then armor (`dr = armor / (armor + 50 * attackerLevel)`, all elements), resist (fraction, cap 0.75),
`target.frontBlock` (0..1 frontal reduction, e.g. Tomb Warden 0.9, ignored while stunned/frozen or when hit from the side/
back; plays `mon_shieldbearer_block`), absorb shields (`G.combat.addShield(actor, amount, dur)`).
Minion hits (`source.owner === G.player`) get the owner's `minionDmgPct`. Extra hit fields: `area`, `heavy` (bigger
impact + `hit_heavy`), `melee` (thorns), `deathStyle` ('explode' → passed to `monsters.kill` as `style`),
`unblockable`, `noStatus`, `chainDepth` (mods), `color`.

**Kill handling** (combat): `monsters.kill(m, info)` (or `m.onKilled(info)` for test dummies), then for enemies killed
by the hero side: XP, kill streak, Essence, health orb roll (`scaling.ORB_CHANCE[rank]`, normal 10 %; skipped when
`G.loot.handlesOrbs`), `lifeOnKill`, `onKillHooks`. `monster:killed` / `minion:died` are emitted by `monsters.kill`
(it returns true; richer payload incl. style/xp/rank); combat emits them itself only for actors without a manager
(test dummies with `onKilled`). Hit-stop/shake/knockback are requested by combat; the manager
only implements `knockback(m, dirX, dirZ, metres)` (if a target has `applyKnockback(dx, dz, m)` that is used instead).

**StatusSet** (`actor.status`, created lazily by `G.combat.status.ensure(actor)`; combat ticks it). Monster AI reads:
`status.canAct` (false while frozen / stunned / staggered → no moving, no attacking, telegraphs of that source are
cancelled), `status.moveMul` (chill/slow, 0..1), `status.atkMul` (chill: attack/anim speed), `status.feared` +
`status.fearFrom {x, z}` (flee away), `status.frozen` / `status.stunned` / `status.staggered`, `status.has(key)`;
`G.combat.status.get(actor, key)` → `{t, dur, pct (effective slow in PERCENT for chill/slow), meter, dps, source}` | null.
Keys: `burn {dps, dur}`, `chill {pct, dur}` (adds pct to a 0–100 meter; 100 → freeze 1.6 s, then 1 s thaw immunity),
`freeze {dur}`, `shock {dur}` (+25 % taken), `weaken {pct?, dur}` (−30 % dealt, +15 % taken), `stun {dur}`,
`slow {pct, dur}` (pct 0..1 or 0..100), `fear {dur}`, `stagger {dur}` (= `hit.stagger`), `knockback {dist}`.
Ranks `miniboss` / `boss` (or `actor.kind === 'boss'`): immune to freeze / stun / fear, chill meter ×0.5 and never
freezes, slow ×0.5, stagger ×0.25. Renderers may read `actor.frozen` (bool) and `actor.statusTint` (`'frost' | 'fire' |
'shock' | 'weaken' | null`) for instance colours; combat also calls `G.fx.statusFx(actor, key, on)` when it exists.

**Telegraph handle**: `{t, delay, done, cancelled, cancel(), resolveNow()}`; options `interruptible` (default true when a
non-boss source is given: cancelled if the source dies or loses `canAct`), `follow` (actor: marker tracks it),
`color`, `inner` (ring, 0..1 of r), `sound` (false | id; default `telegraph_warn`, `_big` for r ≥ 5 or boss sources),
`onResolve(hits, tele)`, `onCancel()`.

**Player intake & state.** Damage to the player only via `combat.damage` (god / dodge i-frames / spawn protection →
`{immune: true}`). Player resource API is installed on `G.player` by `src/game/stats.js`. Death: `G.state = 'dead'`,
`player.alive = false` (spatial skips it, monsters lose the target); `player:respawn` → monsters within 30 m are set to
`aggro = false, state = 'idle', target = null` (managers may also listen to the event).

**Pass 2 fix round 1 (all files).** `G.potionDrops` (`src/game/potionDrops.js`): kills by the hero side drop health potions at
`RANK_LOOT[rank].potion` (normal 5 %) as pooled flasks that are picked up on walk-over (`G.potions.add`, cap 8; the loot pass can
take over with `G.loot.handlesPotions = true`); a respawn refills potions to 4. Monster manager: `tokenFree(kind, max)` (peek),
`flashCfg` (hit-flash tuning, counted in the current frame), kill info `dot`, `info.knock.side` (hit `swingDir`) → corpse throw
(`KILLS` in feel.js: min fling 2.4 m, hop, spin) + overkill gib chance. AI: `teleReach(m, atk, target)` (heavy 'self' telegraphs
never start out of their own marker), swarm approach fans out toward encircle slots (assigned from 16 m), ≤ 3 swarm lunges telegraph
at once. Hero look: `src/entities/heroMarker.js` (`applyHeroRim`, `HERO_RIM`, `HERO_KNEE` highlight knee, `createHeroRing` →
`player.ring`); monster materials compress lit highlights (knee 0.55, emissive untouched). Audio: `deathSoundFor` uses the
payload `style`; `player_hurt` rate-limited (≥ 2 % life, 0.4 s); `player:damaged` carries `frac`.

**Pass 2 fix round 2 (all files).** Scaling: `scaling.GEAR.mode` `'starter'` (default until the loot pass: monster life =
level growth only) | `'found'` (level-appropriate found gear); `scaling.setGearMode(mode)`, `monsterHp/monsterDmg(level, mul,
difficulty, mode?)`, life has 0.1 precision — **the loot pass calls `setGearMode('found')` once equipment drops**. Combat: one
hit-stop + one shake per `aoe()` call (per-hit requests pooled); hit flag `noShake`; `requestHitStop` lets a larger request
extend a running stop inside the rate window; inside `aoe()` hero-side damage numbers are pooled (crits ≤ 6 + 4 biggest,
`damageNumber(..., {aoe})` = smaller/shorter); a combat telegraph has `resolving` (true only while its hits apply); burn keeps
`srcId` (no credit to a recycled pooled actor). Camera: `G.cam.heroLift` (m, focus screen-down of the hero), `G.cam.hudBand`,
`G.cam.onScreen(x, z, margin, y)` (inside the visible play area); ranged/caster AI shoot at the hero only from on-screen.
Monster types may carry `tint [r,g,b]` (albedo ×). Hero: `player.xray` (`src/render/heroXray.js`, `HeroXray`, `XRAY`,
`heroStencil`): hero materials write stencil 1 and draw after other opaques (renderOrder 20); twins at renderOrder 989/990
(ring / body). The composer render target has a stencil buffer. Toasts: left column above the life globe (≤ 3).

**Pass 2 fix round 3 (all files).** Skills: while a channel from another slot runs (Iron Cyclone held on 1), LMB attack mode
and Shift+LMB do not re-cast the LMB skill (they keep the target and swing again when the channel ends); a channel ended by a
dodge / another skill restarts while its key is still held (`skills._chanResume`). Elites: vampiric heals only from direct hits
(`!isDot`, no Molten Trail / burn ticks), `VAMPIRIC {share 0.8, perSec 0.02, bank 0.05}` (× max life) in `elites.js`.
Scaling: `scaling.eliteHpMul(rank, mode?)` / `STARTER_ELITE_HP` (champion + rare life × 0.6 while GEAR is `'starter'`; 1 with
`'found'`). Monster manager: `_shout(m)` budgets aggro vocals per pack (first noticer always, ≤ 2–3 per pack per 6 s, lone
monsters always; packs spawned with `aggro` shout too unless `opts.silent`); `_heroBodies()` resolves hero ↔ monster overlap
every frame in any monster state (walking hero split by mass vs `HERO_MASS` 2.2, a standing hero is never shoved, a rolling or
leaping hero passes); hit flash = half albedo boost + half emissive, repeated flashes inside 0.45 s decay ×0.6 (min 0.35);
physical flash colour is warm white. Combat telegraphs / `G.fx.telegraph` take `faint` (thin dim edge, no stripes — light swarm
lunges); resolve rings are dim and ≤ 2 per frame; player-skill (gold) markers fade their fill near progress 1. `G.fx.screenFlash
(color, alpha, dur, {edge})` = vignette flash (the hero hurt flash uses it). `G.cam.attend(x, z, {share, max, dur})` / `attend
(null)` biases the follow camera toward a threat (the first horde). Player state resets the death state on `state:changed` →
`menu`. Monster renderer: `shadowPass(kind)` is called by `lights.js` (wrapped `shadow.getCamera`) before each shadow view;
Medium casts the 3 largest rig parts into the hero light's cube shadow and the 8 largest into the moon shadow (High: 7 / all);
`src/render/shadowMats.js` (`shadowMaterialsFor`, `assignShadowMaterials`) gives instanced / skinned shadow casters a shared
depth + distance material per kind (no program ping-pong in shadow passes). Health orbs dim while the hero is at full life
(`ORB.idleDim`); normal monsters show their thin bar only ~2.2 s after a hit; HUD globes snap to the real values on entry.
A held LMB without attack mode (pressed on open ground / during a roll / after the target died) attacks the enemy that comes
under the cursor. `combat.aoe(..., {numbers})` caps the pooled normal damage numbers of that area hit (default 4; Sunder 8).
