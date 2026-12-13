# Vaelith — Audio

Everything you hear is synthesised by our own code (Brief #8): no samples, no downloads, no network.
Sound-effect recipes are pure-JS DSP rendered once into `AudioBuffer`s by module workers at boot;
music and ambience are generated live with WebAudio nodes plus a few pre-rendered instrument hits.
Implements ARCHITECTURE §14 and Brief #105–#109.

## Current music

The music in the game now comes from the modular score engine (`src/audio/score/`, songs in `src/data/music/`), edited in the
admin panel: see [AUDIO_STUDIO.md](../documents/verwaltung/AUDIO_STUDIO.md). The register below and the music parts of this
document describe the earlier music, kept in `src/audio/legacy/oldMusic.js`.

## Soundtrack register (earlier music)

Location-specific hybrid compositions and the replacement history are documented in [AUDIO-SOUNDTRACK-REGISTER.md](./AUDIO-SOUNDTRACK-REGISTER.md).

## 1. Files (`src/audio/`)

| file | role |
|---|---|
| `index.js` | `AudioSystem` + the singleton `audio` (= `G.audio`): context, mixer, voices, loops, listener, render scheduling |
| `catalog.js` | `CATALOG` (id → entry), `IDS`, category defaults `CATS`, area prefetch sets |
| `recipes/*.js` | the recipes: `core` (UI, player, steps), `combat` (hits, deaths, status), `skills`, `monsters` (monsters, elites, telegraphs, mini-bosses), `bosses`, `loot_world`, `events` (streaks, stingers, rifts), `music` (mus_* instruments, amb_* one-shots) |
| `instruments.js` | high-level synth building blocks (thump, whoosh, metal, bell, growl, fire, ice, zap, splash, explosion, choir, taiko …) |
| `dsp.js` | offline DSP toolkit (band-limited oscillators, noise, biquads, resonator banks, modal synthesis, Karplus-Strong, formants, Freeverb, limiter, loudness meter, WAV encoder) |
| `render.js` | renders one entry variation: recipe → DC block → trim / seamless loop → loudness normalisation → look-ahead limiter |
| `worker.js` | module worker that runs `render.js` off the main thread |
| `music.js` | procedural music engine (themes, layers, motif, boss mode, stingers) |
| `ambience.js` | live ambience beds + scheduled one-shots, rain/storm |
| `hooks.js` | `attachAudioHooks(G, audio)`: maps game events to sounds, listener follow, heartbeat, loot beams, auto intensity |

Dev tools: `tools/audio-lab.html` (every id with play buttons, music/ambience/boss controls, mixer,
positional pad, waveform + loudness info) and `tools/test/audio-check.mjs` (robustness test, §9).

## 2. Integration (for `src/main.js`)

```js
import audio, { attachAudioHooks } from './audio/index.js';
G.audio = audio;            // replaces createAudioStub()
audio.init();               // starts worker rendering (~0.8 s); creates the AudioContext now if the page
                            // already had a user gesture, otherwise on the first pointer/key event
attachAudioHooks(G, audio); // after G.events / G.player / G.camera exist (see §5 for options)
// the loop already calls G.audio.update(dt) at ORDER.audio; world.js already calls
// G.audio.music.setArea / ambience.setArea / onAreaEnter / onAreaExit; settingsPanel already calls setVolume.
```

The context is created once and **never recreated**; quality presets do not touch audio; settings
changes only move gain parameters. If the context becomes `suspended`/`interrupted` (tab policy,
OS audio interruption, `ctx.suspend()`), the always-attached gesture listeners resume it on the next
click/key/touch, and `visibilitychange` tries to resume when the tab is shown again.

## 3. API (`G.audio`)

| call | notes |
|---|---|
| `init(opts?)` → Promise | idempotent. Starts rendering; `opts.force` creates the context immediately. Promise resolves when the boot set is rendered. |
| `unlock()` → Promise<bool> | create/resume the context (also automatic on any user gesture). |
| `play(id, {x, z, vol, pitch, pan, delay, bus, prio, force})` → handle | one-shot. `{x,z}` = world position (distance attenuation + stereo pan relative to the listener; ignored for non-positional categories). `pan` for non-positional sounds. `delay` seconds. `force` bypasses the min-interval. Loop ids are forwarded to `loop()`. Unknown ids warn once and return a no-op handle (never throw). Friendly aliases (`dodge_roll`, `levelup`, `chest_open` …) and prefix-less names (`gold_pickup` → `loot_gold_pickup`) resolve automatically. |
| handle | `{id, playing, stop(fade=0.05), setPos(x, z), setVolume(v), setPitch(r)}` |
| `loop(id, {x, z, vol, pitch, fadeIn, bus})` → handle | sustained sounds (channelled spins, fire walls, burning, beams, portal hums, breath, undertow). `stop(fade=0.3)`. Loops beyond `LOOP_CAP`, the per-id cap or hearing range become **virtual** (silent, no nodes) and resume in phase when they become audible again. |
| `footstep(surface, opts?)` | `grass|stone|water|dirt|ash|wood`; unknown → current area surface. |
| `monster(type, action, x, z, opts?)` | `mon_/mini_/boss_<type>_<action>` with family fallback (`ghoulFrost` → `mon_ghoul_*`). |
| `setListener(x, z, yaw?)` | listener = player/camera focus. `yaw` = camera yaw (camera at `(sin yaw, cos yaw)` from target). |
| `setListenerRight(rx, rz)` | screen-right on the ground plane (hooks pass `camera.matrixWorld` x-axis — convention-proof). |
| `setVolume(bus, v)` / `getVolume(bus)` | buses `master, music, sfx, ambience, ui`, `v` 0..1 (gain = `MIX[bus]·v²`). |
| `applySettings(settings)` | reads `{volume:{…}}`, a Settings instance (`.get('volume')`) or `.data.volume`. |
| `setPaused(on)` | pause ducking: sfx/ambience −14 dB, music −5 dB, UI untouched (hooks call it on `state:changed`). |
| `duck(bus='music', db=6, hold=1.5)` | temporary duck (legendary/unique drops duck music automatically). |
| `setArea(id)` | convenience: music + ambience + reverb + surface + prefetch. |
| `setSurface(s)`, `onAreaEnter(def)`, `onAreaExit()` | world lifecycle; area exit stops orphaned positional loops/voices. |
| `prefetch(ids | 'areaId' | 'prefix_')`, `ensure(ids)` → Promise | lazy rendering control (tests/lab use `ensure`). |
| `has(id)`, `buffer(id, v?)`, `info` (Map id → {peak, lufs, dur, sr}) | introspection. |
| `music.setArea(id)` | `title, town, greyfields, belltower, catacombs (cistern), hollow, ashthrone, rift, ending` — 3.5 s crossfade. |
| `music.setIntensity(0..1)` | smoothed (rises ~0.55/s, falls ~0.12/s); overrides the automatic estimate for 5 s. |
| `music.autoIntensity(x)` | used by hooks (enemies within 16 m / 22 + recent combat heat). |
| `music.boss(phase | null)` | 1–3 escalate (intensity floor 0.72/0.86/1, tempo +4/+9/+14 BPM, choir hits, gong, rolls, taiko); null returns to the area theme. |
| `music.stinger(id)` | `boss_intro, boss_defeated, death, area, quest, difficulty` (or full `stinger_*`); ducks the theme meanwhile. |
| `music.stop()` | fade out the theme. |
| `ambience.setArea(id)` | live bed crossfade (3 s) + event schedule; also sets reverb/surface/prefetch. |
| `ambience.event(name, opts?)` | `thunder, lightning, rain_on, rain_off, rain (toggle), storm_on, storm_off, bell, crow, roar, quake, horde, gust, moan, drip, chains, whisper` or any catalog id. |
| `ambience.setRain(on, level?)`, `ambience.stop()` | |
| `update(dt)` | per-frame (listener follow, heartbeat, auto intensity via hooks). Scheduling itself runs on an internal 50 ms timer, so music never stops if the game loop pauses. |
| `stats()` | `{state, voices, voiceCap, loops, loopsActive, loopsVirtual, loopCap, bootMs, idsReady, memoryMB, plays, started, stolen, droppedInterval, droppedCap, culled, stacked, unknown, renderErrors, music:{area, intensity, boss}, ambience:{…}}`. Legacy counters from the pre-integration stub still work: `stats.play`, `stats.footsteps`, `stats.lastFootstep`, `stats.ids`. |
| `meter()` | `{peak, rms, nan}` of the master output (AnalyserNode after the soft clipper). |

## 4. Mixing

Signal flow: `voice: BufferSource → Gain (vol × attenuation) → StereoPanner → bus` ·
`bus in (MIX·user²·pause) → bus duck → master → glue compressor (−16 dB, 3:1, 6 ms/250 ms) → limiter
(−3 dB, 20:1, 1 ms/120 ms) → soft clipper (linear to 0.75, ceiling 0.985) → analyser → speakers`.
Reverb: sfx/ambience/music bus sends → two generated convolvers (`room` 1.2 s, `hall` 3.4 s with
early echoes) → master. Music engine: layers → 32 Hz high-pass → peak-taming soft clip → duck → music bus.

| bus | MIX | default user volume (settings) | effective |
|---|---|---|---|
| master | 1.00 | 0.80 | −3.9 dB |
| music | 1.00 | 0.60 | −8.9 dB (engine ≈ −24 LUFS calm … −14 LUFS boss) |
| sfx | 0.92 | 0.85 | −3.5 dB |
| ambience | 0.62 | 0.70 | −10.4 dB |
| ui | 0.72 | 0.70 | −9.0 dB |

Area reverb sends (sfx room / hall; ambience ×1.5 / ×1.4): town 0.12/0, greyfields 0.05/0,
belltower 0.12/0.38, catacombs 0.10/0.45, cistern 0.10/0.55, hollow 0.16/0.16, ashthrone 0.12/0.22,
rift 0.10/0.32, title/ending 0.08/0.12.

**Voices**: global cap `VOICE_CAP = 48` one-shots + `LOOP_CAP = 16` audible loops. Each id has a
per-id cap (oldest of that id is stolen) and a min retrigger interval; when the global cap is hit the
lowest-priority, oldest voice is stolen if its priority ≤ the new sound's, otherwise the new sound is
dropped. Re-triggers inside the min interval do not stack copies: they make the youngest voice up to
+3.5 dB louder ("crowd stacking"), so 30 simultaneous deaths sound big instead of clipping.
Priorities: stingers/legendary 10 · UI 9 · player 8 · boss 8 · skills 7 · mini-boss 7 · telegraphs 6 ·
loot 6 · hits/deaths/world 5 · status 4 · monsters 3 · steps 2 · ambience/music hits 1.

**Distance model** (iso camera sees ≈ ±12 m): full level within 8 m × range, then `(8r/d)^1.2`, fading
to silence between 28 r and 40 r (bosses range 2.5–6, mini-bosses 1.6, loot beams 0.6). Pan = lateral
offset along the camera's screen-right ÷ max(d, 6 m), scaled 0.8. Sounds below −36 dB are culled
before any node is created. Per-category random pitch jitter (hits ±5 %, steps ±7 %, monsters ±6 %,
loot ±1.2 %, UI ±1 %) plus 1–4 rendered variations avoid machine-gun repetition.

## 5. Event hooks (`attachAudioHooks(G, audio, opts)`)

| event | sound |
|---|---|
| `actor:damaged` (non-player) | `hit_fire/frost/lightning/shadow` by element; physical → `hit_armor` (knights, wardens, golems) / `hit_bone` (archers, skeletons) / `hit_flesh`; frozen target → `hit_frozen`; `+hit_crit` on crits; 30 % chance of `mon_<type>_hurt`. DoT ticks are skipped. |
| `monster:killed` | death style: frozen → `death_shatter`; fire → `death_burn_ash` (`death_molten` for molten/charred); big overkill or explosive skill → `death_gib`/`death_explode`; archers/skeletons → `death_bone_scatter`; imps → `death_embers`; drowned → `death_splash`; wardens → `death_shield_drop`; knights → `death_armor_clatter`; burrowers → `death_segments`; bloaters → `mon_bloater_explode`; else `death_collapse`; + `mon_<type>_death` vocal (70 %). |
| `player:damaged` / `player:death` / `player:respawn` / `player:levelup` | `player_hurt` (`_heavy` > 15 % max HP) / `player_death` + death stinger / `player_respawn` / `player_levelup` |
| `skill:cast` (heroes) | `skill_<skillId>` (or `skill_<skillId>_start`) at the caster |
| `item:dropped` | `loot_drop_<rarity>` (+ `loot_land` 0.5 s later), `loot_gold_drop`, `loot_potion_drop`; rare → `loot_beam_hum_loop`, legendary/unique → `loot_beam_hum_legendary_loop` until picked up |
| `item:pickup` / `gold:pickup` | `loot_item_pickup` / `loot_potion_pickup` / `loot_gold_pickup`; stops the item's beam hum |
| `item:equipped` / `item:unequipped` / `quest:completed` | `ui_equip` / `ui_unequip` / `ui_quest_complete` |
| `chest:opened` | `world_chest_open` / `_ornate` / `_cursed` |
| `prop:broken` | `world_break_wood` / `_pottery` (urn, pot, jar, vase) / `_bone` / `_stone` (wall, grave, rubble) |
| `shrine:activated` | `world_shrine_speed/damage/gold/invuln/cursed/cleansed` |
| `waypoint:discovered` | `world_waypoint_activate` |
| `boss:intro` / `boss:phase` / `boss:killed` | boss intro stinger + `music.boss(1)` / `music.boss(phase)` + `boss_phase` / `music.boss(null)` + defeated stinger + `boss_<type>_death` |
| `rift:start` / `progress` / `guardian` / `complete` / `failed` | `rift_open` / `rift_milestone` at 25/50/75 % / `rift_guardian` / `rift_complete` / `rift_failed` |
| `killstreak` | `killstreak_1..4` when the streak crosses 10 / 25 / 50 / 100 |
| `area:enter` / `state:changed` / `settings:changed` | music + ambience area (catacombs L3 → cistern ambience), footstep surface; menu/create → title theme, paused → pause ducking, dead → intensity 0; `volume.<bus>` → `setVolume` |
| per frame | listener = player position + camera right vector; `player_low_health_loop` heartbeat while HP < 25 %; auto music intensity |

Options (all default true): `hits, deaths, skills, loot, ui, world, music, player, listener,
autoIntensity, settings`, `monsterHurt` (probability). Disable a group if its system plays its own
sounds; double triggers of the same id in the same frame are dropped by the min interval anyway.
**Systems still call directly** what no event carries: `status_*` (combat/status.js), `telegraph_warn*`
(combat telegraphs), `mon_<type>_aggro/attack/<special>` (monster AI), skill impacts/loops
(`skill_*_impact`, `skill_ironCyclone_loop` …), boss moves (`boss_<name>_<move>`), UI clicks/hover/open
(`ui_*`), `world_*` interactions (doors, portals, waypoint travel), `player_roll/potion/resource_empty`.

## 6. Loudness & measurements

Each render is normalised to its entry's loudness target, measured as the maximum K-weighted
(BS.1770 shelf + high-pass) mean-square over a window that adapts to the sound length (100–300 ms;
short transients would otherwise be over-boosted), then peak-limited (look-ahead limiter, ceiling
0.97). If the limiter eats loudness, up to +4 dB extra make-up is applied in two passes. Category
targets (LK) are in the catalogue table headings below; per-id deviations are listed in the flags.

Verification (ffmpeg on WAV exports — `ebur128` momentary max, `aspectralstats` centroid weighted by
`astats` RMS per 2048-sample frame):

| loot rarity | momentary max (LUFS) | spectral centroid |
|---|---|---|
| common | −30.9 | 591 Hz |
| magic | −22.3 | 2027 Hz |
| rare | −18.8 | 4512 Hz |
| **legendary** (bell + choir swell + low boom + shimmer, ducks music 6 dB) | **−10.4** | 5173 Hz |
| **unique** (ornate bell + harp glissando + choir + boom) | **−10.1** | 6680 Hz |

Category medians of ebur128 momentary max (v0 renders): hits −18.6 (crit −13.8, heavy −14.2),
deaths −17.7, skills −16.9, monsters −20.2, bosses −13.1, mini-bosses −15.4, world −17.0,
boss/death stingers ≈ −10.6 (area/quest/difficulty −15…−17), streaks −16.0, status −22.9, UI −25.7 (long fanfares −17), footsteps −37
(intentionally subtle), ambience one-shots −27, loops −27. Remaining spreads are intentional (frequent
or tiny sounds quieter, big events louder).

Music (offline renders, 20 s, EBU R128 integrated): calm −22 … −25.7 LUFS, mid ≈ −18 … −22,
fight ≈ −14.6 … −18, boss phase 3 ≈ −13 … −16.6; peaks ≤ 0.95; percussion onset density rises from
0.05/s (calm) to 2–2.8/s (fight). Every combat area is ≥ 3 dB louder and busier in a fight than calm
(asserted by the test).

## 7. Music (Brief #105)

| theme | key / mode | BPM | percussion | character |
|---|---|---|---|---|
| title | D aeolian | 54 | – | choir + pads, full motif every 8 bars (bell, then flute) |
| town | D dorian | 60 | soft frame drum | warm pads, sparse lute plucks |
| greyfields | E phrygian | 70 | taiko | bleak drone, "o" choir, motif fragments |
| belltower | C♯ aeolian | 76 | taiko | low tower bell tolls on phrases |
| catacombs / cistern | B harmonic minor | 64 | toms, frame, bone rattle | "u" choir, dotted echo |
| hollow | F phrygian dominant | 84 | taiko + forge anvil | heavy drone |
| ashthrone | F phrygian dominant | 92 | war drums + booms | densest |
| rift | B♭ whole-tone | 88 | taiko | detune warp LFO on pads/drone |
| ending | D major | 58 | – | the title motif resolved in major |

Layers (gain by smoothed intensity I): **base** (drone + voice-led triad pads + bass + choir) always;
**pulse** (heartbeat on 1 & 3, sub pulse on 8ths) from I≈0.12; **percussion** (16-step patterns in 3
density tiers, seeded humanisation, fills before phrase ends) from I≈0.33; **aggressive** (string
ostinato 8ths→16ths through a saturator, distorted brass stabs on root + fifth) from I≈0.58; **boss**
(choir stabs every 2 bars, gong + boom on each phrase, timpani rolls in P2, four-on-the-floor taiko in
P3, faster tempo). Harmony: 8-bar phrases of 2-bar chords drawn from per-theme progression pools by a
seeded RNG, so phrases vary indefinitely; pads are voice-led toward the previous chord; a slow LFO
moves the pad filters. Title and ending share the original motif (`MOTIF` in music.js, 24 beats);
other areas play 3–5-note fragments of it, transposed into their mode, at low intensity.

## 8. Ambience (Brief #108)

| area | live bed | random events |
|---|---|---|
| title | soft wind, campfire roar | far bell, gusts, crackles |
| town | wind, campfire roar | crackles, villager murmurs, forge hammer bursts (left), far bell |
| greyfields | strong stereo wind | crows, rustle, gusts, distant chapel bell; rain bed + thunder via `storm_on` / events |
| belltower | whistling high wind, bell hum | creaks, chains, gusts |
| catacombs / cistern | cave rumble + room tone, trickling water | drips with echo (hall reverb), distant moans, chains, creaks |
| hollow | stereo lava rumble, hiss | lava bubbles, steam, ember pops, distant rumbles |
| ashthrone | lava, hiss, storm wind | distant roars, bubbles, rumbles, embers |
| rift | thin wind, warped tones | reversed whispers, chains |

Beds are generated live from seamless noise loops through modulated filters (never repeating).

## 9. Robustness & tests (Brief #109)

`cd tools && node test/audio-check.mjs [--export <dir>] [--music-seconds 20] [--quick]` (real Chrome,
autoplay allowed) asserts: fallback renderer without Workers; boot set rendered by workers in < 3 s
(measured ≈ 0.75–0.9 s on 4 workers); every id × variation (392 ids, 682 renders) non-silent, no NaN,
peak ≤ 1, sane duration; all ids required by the design bible present; 500 `play()` calls in ~1.7 s +
30 loops → context stays `running`, no exceptions, voices ≤ 48, audible loops ≤ 16, master peak ≤ 1
(measured 0.87), never NaN, audible; volume spam, master mute/unmute, `ctx.suspend()` → user click →
`running` again, sound still plays, the AudioContext object never changes; all music areas, boss
phases, stingers and ambience events; hooks against a mock G (combat, loot beams, heartbeat, boss music,
rift, killstreaks, settings); offline music renders per area & intensity (no clipping, fight louder
than calm). Report: `tools/test/out/audio/audio-check.json`. `--write-docs` regenerates §11.

Memory: boot set ≈ 46 MB of PCM (mono 32 kHz SFX; 24 kHz for vocals, bosses, music hits, loops; 22 kHz
ambience). Boss / mini-boss / rift / area-ambience sets (*z*) are rendered when their area loads and
evicted when you leave (unless used in the last 30 s).

## 10. How to add a sound

1. Pick the recipe file by category and append an entry:
   `['skill_myThing_impact', 'One-line description', (s) => { const o = s.buf(0.8); s.add(o, thump(s, {...}), 0, 1); return o; }, { lufs: -15 }]`
   The id prefix sets the category (bus, loudness target, caps, priority, variations — `CATS` in
   catalog.js); a `_loop` suffix makes it a seamless loop. Meta overrides: `lufs, vars, cap, interval,
   prio, range, bus, pos, sr, lazy, stereo, duck, gain`.
2. Recipes get a seeded `Synth` (`s.r()`, `s.j()` for random variation) and return a mono Float32Array
   (or `[L, R]` for music/ambience). Use instruments.js building blocks; keep tails short.
3. Lazy (boss/area) ids: add their prefix to `AREA_PREFETCH` in catalog.js.
4. Play it from the owning system: `G.audio.play('skill_myThing_impact', {x, z})`.
5. Verify: `tools/audio-lab.html` (play it, read its loudness/peak), then
   `cd tools && node test/audio-check.mjs` and `node test/audio-check.mjs --write-docs`.

## 11. Catalogue

<!-- CATALOG:BEGIN -->
_392 ids — generated by `node test/audio-check.mjs --write-docs` from src/audio/catalog.js. Flags: **L** loop (use `G.audio.loop`), *z* lazy (rendered on area prefetch / first use), vN = rendered variations._

### UI (24) — bus `ui`, loudness target -24 LK, cap 3, min interval 0.04s, prio 9

| id | description | flags |
|---|---|---|
| `ui_hover` | Faint tick when the cursor enters a button or item slot | v2 -33 LK |
| `ui_click` | Crisp wooden click for buttons | v2 -25 LK |
| `ui_confirm` | Weighty confirm for menu choices (new game, start) | v1 -20 LK |
| `ui_open` | Leather-and-parchment flap when a panel opens | v1 -25 LK |
| `ui_close` | Softer reverse flap when a panel closes | v1 -26 LK |
| `ui_error` | Dull double buzz: cannot do that / not enough gold / inventory full | v1 -23 LK |
| `ui_equip` | Gear equipped: metal buckle clink, leather and a thud | v1 -22 LK |
| `ui_unequip` | Gear removed: lighter rustle and clink | v1 -25 LK |
| `ui_drag` | Pick up an item in the inventory grid | v2 -27 LK |
| `ui_drop` | Place an item into a grid slot | v2 -26 LK |
| `ui_buy` | Coins poured into the merchant purse | v1 -22 LK |
| `ui_sell` | Coins slapped on the counter with a bright ring | v1 -22 LK |
| `ui_salvage` | Item hammered into scrap at the blacksmith | v1 -20 LK |
| `ui_repair` | Three quick anvil taps | v1 -21 LK |
| `ui_reroll` | Enchanting swirl and rising chime when an affix is rerolled | v1 -21 LK |
| `ui_gamble_reveal` | Riser then reveal shimmer when a gambled item is revealed | v1 -19 LK |
| `ui_quest_accept` | Low horn-like chime: quest accepted | v1 -21 LK |
| `ui_quest_complete` | Short solemn fanfare: quest completed | v1 -17 LK |
| `ui_tab` | Paper flick when switching tabs | v2 -28 LK |
| `ui_toggle` | Small mechanical toggle click | v1 -28 LK |
| `ui_talent` | Rune ignites when a talent point is spent | v1 -21 LK |
| `ui_skill_assign` | Snap of a skill rune into a bar slot | v1 |
| `ui_dialogue` | Page turn when NPC dialogue opens/advances | v2 -27 LK |
| `ui_stash` | Heavy stash chest lid creak and thunk | v1 -22 LK |

### Player (16) — bus `sfx`, loudness target -18 LK, cap 2, min interval 0.08s, prio 8

| id | description | flags |
|---|---|---|
| `player_hurt` | Hero takes a hit: breath grunt over a body impact | v3 |
| `player_hurt_heavy` | Hero takes a heavy hit: deeper impact, louder grunt | v2 -16 LK |
| `player_death` | Hero falls: groan, armour collapse, dark boom | v1 -15 LK |
| `player_levelup` | Level up: rising swell, major choir chord, bell and shimmer | v1 -14 LK |
| `player_roll` | Dodge roll: cloth whoosh and gravel scuff | v3 -21 LK |
| `player_potion` | Cork pop, two gulps and a warm healing shimmer | v2 -19 LK |
| `player_low_health_loop` | Low-health heartbeat loop (play while HP < 25%) | **L** v1 bus ui |
| `player_resource_empty` | Spell fizzle: out of Rage / Mana / Essence | v2 -22 LK bus ui |
| `player_cooldown` | Soft muted thunk: skill still on cooldown | v2 -26 LK bus ui |
| `player_respawn` | Respawn in town: warm swell and chime | v1 |
| `player_heal` | Healing received (healer NPC, shrine): warm rising shimmer | v2 -21 LK |
| `player_orb_pickup` | Health orb absorbed: soft whoomp and rising wet chime | v2 -20 LK |
| `player_swing` | Fast weapon swing whoosh (basic attacks) | v4 |
| `player_swing_heavy` | Heavy two-handed swing whoosh | v3 -19 LK |
| `player_scroll` | Town portal scroll read: paper tear and a magic flare | v2 -19 LK |
| `player_buff_end` | Buff expired: soft descending shimmer | v2 -24 LK bus ui |

### Footsteps (6) — bus `sfx`, loudness target -31 LK, cap 2, min interval 0.08s, prio 2

| id | description | flags |
|---|---|---|
| `step_grass` | Footstep on dead grass: soft thud with rustle | v4 |
| `step_stone` | Footstep on stone: heel click and dull thud | v4 |
| `step_water` | Footstep in shallow water: small splash and slosh | v4 -29 LK |
| `step_dirt` | Footstep on packed dirt: dull thud with grit | v4 |
| `step_ash` | Footstep in ash: powdery puff with faint crunch | v4 -32 LK |
| `step_wood` | Footstep on wooden planks: hollow knock | v4 |

### Hits (14) — bus `sfx`, loudness target -14 LK, cap 6, min interval 0.025s, prio 5

| id | description | flags |
|---|---|---|
| `hit_flesh` | Weapon into flesh: wet thwack (default monster hit) | v3 |
| `hit_armor` | Weapon on armour: clank over a thump (knights, shield bearers) | v3 |
| `hit_bone` | Weapon on bone: dry crack and rattle (skeletons, archers) | v3 |
| `hit_crit` | Critical hit: heavier thump, crack and a metallic ring | v2 -12 LK |
| `hit_block` | Attack blocked by a shield: dull heavy metal dunk and scrape | v3 |
| `hit_frozen` | Hit on a frozen enemy: brittle ice clink | v3 |
| `hit_magic` | Generic spell impact: thump with a shimmering burst | v3 |
| `hit_fire` | Fire damage impact: whoomp and crackle | v3 |
| `hit_frost` | Frost damage impact: icy crunch and hiss | v3 |
| `hit_lightning` | Lightning damage impact: crackling zap | v3 |
| `hit_shadow` | Shadow damage impact: hollow thud and dark whisper | v3 |
| `hit_heavy` | Heavy blow (slams, big skills): deep thump and debris | v3 -12.5 LK |
| `hit_wood` | Hit on a wooden prop (barrel, crate, fence) | v3 -16 LK |
| `hit_stone` | Hit on stone (walls, gravestones, golem) | v3 -16 LK |

### Deaths (13) — bus `sfx`, loudness target -17 LK, cap 5, min interval 0.04s, prio 5

| id | description | flags |
|---|---|---|
| `death_collapse` | Body collapses to the ground (default death) | v2 |
| `death_gib` | Overkill: body bursts into wet pieces | v2 -15 LK |
| `death_shatter` | Killed while frozen: shatters into ice shards | v2 -15 LK |
| `death_burn_ash` | Killed by fire: flare-up, crackle and collapse into ash | v2 |
| `death_explode` | Explosive death: body blown apart into parts | v2 -14 LK |
| `death_bone_scatter` | Skeleton falls apart in a clatter of bones | v2 |
| `death_splash` | Drowned enemy collapses into water | v2 |
| `death_armor_clatter` | Armoured knight collapses: plates clatter | v2 |
| `death_embers` | Imp bursts into embers | v2 |
| `death_molten` | Molten enemy collapses: hiss, sizzle and slosh | v2 |
| `death_segments` | Burrower worm segments collapse one after another | v2 |
| `death_shield_drop` | Tomb Warden dies: shield drops and clangs twice | v2 |
| `death_dissolve` | Summoned minion expires: bones crumble into dust | v2 -21 LK |

### Status effects (10) — bus `sfx`, loudness target -21 LK, cap 3, min interval 0.08s, prio 4

| id | description | flags |
|---|---|---|
| `status_burn` | Target ignites (burn applied) | v2 |
| `status_burn_loop` | Burning crackle loop on a burning enemy | **L** v1 |
| `status_chill` | Chill applied: soft frost hiss | v2 -24 LK |
| `status_freeze` | Enemy frozen solid: crackling ice forming | v2 -19 LK |
| `status_thaw` | Frozen enemy breaks free: ice cracks off | v2 -22 LK |
| `status_shock` | Shock applied: short static zap | v2 -19 LK |
| `status_weaken` | Weaken applied: dark descending whisper | v2 |
| `status_stun` | Stunned: dull thump and ringing tinnitus | v2 |
| `status_fear` | Feared: ghostly wail swoosh | v2 |
| `status_slow` | Slowed: low descending glide | v2 -23 LK |

### Skills (63) — bus `sfx`, loudness target -16 LK, cap 4, min interval 0.03s, prio 7

| id | description | flags |
|---|---|---|
| `skill_sunder` | Ironclad Sunder: heavy weapon arc swing | v3 -17 LK |
| `skill_sunder_impact` | Sunder connects: crushing impact with ground crunch | v3 -14 LK |
| `skill_sunder_shockwave` | Every 3rd Sunder: ground shockwave rolls forward | v1 |
| `skill_bulwarkRush` | Bulwark Rush: shield charge with armour rattle and pounding steps | v1 |
| `skill_bulwarkRush_impact` | Bulwark Rush slams into enemies: shield clang | v1 -14 LK |
| `skill_bulwarkRush_explode` | Bulwark Rush (drag legendary) detonates at the end | v1 -12 LK |
| `skill_ironCyclone_start` | Iron Cyclone spin-up whoosh | v1 |
| `skill_ironCyclone_loop` | Iron Cyclone channel loop: rhythmic blade whooshes and metal hum | **L** v1 |
| `skill_ironCyclone_end` | Iron Cyclone spin-down | v1 |
| `skill_skyfall` | Skyfall leap: effort grunt and rising whoosh | v1 |
| `skill_skyfall_impact` | Skyfall lands: massive ground slam | v1 -12 LK |
| `skill_skyfall_aftershock` | Skyfall aftershock ring (legendary) | v1 |
| `skill_warCry` | Iron Roar: war cry, shield bang and low boom | v1 -14 LK |
| `skill_earthsplitter` | Earthsplitter: weapon driven into the ground | v1 |
| `skill_earthsplitter_rumble` | Fissure tearing along the line before it erupts | v1 |
| `skill_earthsplitter_erupt` | Fissure erupts: rock explosion along the line | v1 -13 LK |
| `skill_chainHook` | Chain Hook throw: whirring chain | v1 |
| `skill_chainHook_hit` | Hook bites into an enemy | v1 |
| `skill_chainHook_pull` | Chain yanks enemies in: rattle and drag | v1 |
| `skill_anvilDrop` | Anvil Drop cast: spectral anvil summoned above | v1 |
| `skill_anvilDrop_fall` | Spectral anvil whistles down | v1 |
| `skill_anvilDrop_impact` | Anvil slams down: huge ringing clang and boom | v1 -12 LK |
| `skill_wrathOfIron` | Wrath of Iron: avatar transformation roar and metal surge | v1 -13 LK |
| `skill_wrathOfIron_loop` | Wrath of Iron avatar aura: throbbing metallic hum | **L** v1 |
| `skill_wrathOfIron_shockwave` | Wrath of Iron hit shockwave | v1 -17 LK |
| `skill_wrathOfIron_end` | Wrath of Iron fades: descending metal sigh | v1 -20 LK |
| `skill_cinderBolt` | Cinder Bolt cast: fast fire whoosh | v3 -18 LK |
| `skill_cinderBolt_impact` | Cinder Bolt hits: small fiery burst | v3 |
| `skill_rimeBurst` | Rime Burst: frost nova blasts outward | v1 -14 LK |
| `skill_rimeBurst_field_loop` | Freezing field (legendary): icy wind and twinkles | **L** v1 |
| `skill_arcLash` | Arc Lash cast: crackling lightning release | v3 |
| `skill_arcLash_bounce` | Arc Lash jumps to the next target | v3 -15 LK |
| `skill_veilStep` | Veil Step departure: inward whoosh and warp pop | v1 -18 LK |
| `skill_veilStep_arrive` | Veil Step arrival: outward shimmer burst | v1 -18 LK |
| `skill_pyreLine` | Pyre Line ignition: wall of fire whooms up | v1 -15 LK |
| `skill_pyreLine_loop` | Pyre Line wall burning loop | **L** v1 |
| `skill_emberComet` | Ember Comet cast: chant swell and building roar | v1 |
| `skill_emberComet_fall` | Ember Comet falling: descending roar (0.85 s, ends at impact) | v1 |
| `skill_emberComet_impact` | Ember Comet impact: huge fiery explosion | v1 -11 LK |
| `skill_shardstorm` | Shardstorm: cone of piercing ice shards | v1 |
| `skill_shardstorm_impact` | Ice shard strikes: ping and thunk | v3 -19 LK |
| `skill_shardstorm_orbit_loop` | Shards orbiting the caster (talent): whirring tinkle | **L** v1 |
| `skill_stormcall` | Stormcall cast: thunder swell and rising wind | v1 |
| `skill_stormcall_loop` | Stormcall active: rumbling static storm loop | **L** v1 |
| `skill_stormcall_strike` | Stormcall lightning strike on an enemy | v1 -14 LK |
| `skill_heavensBreak` | Heaven's Break cast: sky tears open with choir and roar | v1 -13 LK |
| `skill_heavensBreak_fall` | Heaven's Break small comet whistle | v1 -20 LK |
| `skill_heavensBreak_impact` | Heaven's Break comet impact | v1 -14 LK |
| `skill_heavensBreak_frost` | Heaven's Break frost comet (talent `heavensFrost`): icy crash and shattering crystals | v2 -14 LK |
| `skill_cinderBolt_split` | Cinder Bolt splits into three (talent `boltSplit`): crackling ember pop | v2 -19 LK |
| `skill_boneShards` | Bone Shards: fan of three whistling bone shards | v3 -15 LK |
| `skill_boneShards_impact` | Bone shard hits: crack and thunk | v3 -18 LK |
| `skill_bonewake` | Bonewake: skeleton claws out of a corpse and assembles | v1 |
| `skill_carrionBlast` | Carrion Blast cast: dark pulse | v1 |
| `skill_carrionBlast_explode` | Corpse explodes: wet shadow blast | v3 -13 LK |
| `skill_marrowLance` | Marrow Lance launch: heavy bone spear whoosh | v3 |
| `skill_marrowLance_impact` | Marrow Lance pierces: crack through flesh | v3 |
| `skill_wiltingCurse` | Wilting Curse: whispering descending curse | v1 |
| `skill_ossuaryShell` | Ossuary Shell forms: bones swirl into armour | v1 |
| `skill_ossuaryShell_loop` | Ossuary Shell active: orbiting bones whir and click | **L** v1 |
| `skill_ossuaryShell_hit` | Orbiting bone strikes an enemy | v3 -20 LK |
| `skill_ossuaryShell_break` | Ossuary Shell breaks (bursts into spears with the legendary) | v1 |
| `skill_barrowGolem` | Barrow Golem summoned: earth heaves, flesh and bone grind, heavy landing | v1 -14 LK |
| `skill_dreadWail` | Dread Wail: banshee shriek blasting outward | v1 -14 LK |
| `skill_paleLegion` | Pale Legion: every corpse rises in a storm of bones and dissonant choir | v1 -13 LK |

### Monsters & minions (72) — bus `sfx`, loudness target -19 LK, cap 3, min interval 0.12s, prio 3

| id | description | flags |
|---|---|---|
| `mon_ghoul_aggro` | Ash-ghoul spots the hero: rising raspy shriek | v3 |
| `mon_ghoul_attack` | Ash-ghoul claw attack: snarl and swipe | v3 |
| `mon_ghoul_lunge` | Ash-ghoul lunge (telegraphed leap) | v2 |
| `mon_ghoul_hurt` | Ash-ghoul hurt yelp | v3 |
| `mon_ghoul_death` | Ash-ghoul death rattle | v3 |
| `mon_ghoulDrowned_aggro` | Drowned ghoul aggro: gurgling moan | v2 |
| `mon_ghoulDrowned_attack` | Drowned ghoul swipe: wet snarl | v2 |
| `mon_ghoulDrowned_grab` | Drowned ghoul grabs and slows the hero: wet slap and gurgle | v2 |
| `mon_ghoulDrowned_hurt` | Drowned ghoul hurt: wet choke | v3 |
| `mon_ghoulDrowned_death` | Drowned ghoul death: drowning gurgle | v2 |
| `mon_ghoulCharred_aggro` | Charred ghoul aggro: crackling rasp | v2 |
| `mon_ghoulCharred_attack` | Charred ghoul attack: hiss and ember swipe | v2 |
| `mon_ghoulCharred_hurt` | Charred ghoul hurt: sizzling yelp | v3 |
| `mon_ghoulCharred_death` | Charred ghoul death: rasp crumbling into ash | v2 |
| `mon_knight_aggro` | Hollowsworn Knight aggro: hollow groan inside the helm, armour shake | v2 |
| `mon_knight_attack` | Hollowsworn Knight wind-up grunt and heavy swing | v2 |
| `mon_knight_smash` | Hollowsworn Knight overhead smash lands | v2 -15 LK |
| `mon_knight_step` | Hollowsworn Knight heavy armoured footstep | v3 -27 LK |
| `mon_knight_hurt` | Hollowsworn Knight hurt: grunt and plate clank | v3 |
| `mon_knight_death` | Hollowsworn Knight death: long fading groan | v2 |
| `mon_knightMolten_aggro` | Molten Hollowsworn aggro: groan with roaring fire | v2 |
| `mon_knightMolten_attack` | Molten Hollowsworn swing with flame trail | v2 |
| `mon_knightMolten_slam` | Molten Hollowsworn fire slam (circle) | v2 -14 LK |
| `mon_knightMolten_hurt` | Molten Hollowsworn hurt: grunt and hiss | v3 |
| `mon_knightMolten_death` | Molten Hollowsworn death: groan dissolving into hiss | v2 |
| `mon_archer_aggro` | Bone Archer aggro: jaw rattle and hollow hiss | v2 |
| `mon_archer_attack` | Bone Archer looses (alias of bow) | v2 |
| `mon_archer_bow` | Bow draw creak then string twang | v2 |
| `mon_archer_arrow` | Arrow whizzing past (attach to projectile) | v3 -22 LK |
| `mon_archer_arrow_hit` | Arrow thunks into ground / target | v3 -20 LK |
| `mon_archer_hurt` | Bone Archer hurt: bone clack | v3 |
| `mon_archer_death` | Bone Archer death: hollow exhale | v2 |
| `mon_imp_aggro` | Cinder Imp aggro: chittering cackle | v2 |
| `mon_imp_attack` | Cinder Imp attack screech | v2 |
| `mon_imp_fireball_cast` | Cinder Imp hurls a fireball | v2 |
| `mon_imp_fireball_impact` | Imp fireball impact: small fire burst | v2 -17 LK |
| `mon_imp_flee` | Cinder Imp flees when hit: panicked squeals | v2 |
| `mon_imp_flap_loop` | Cinder Imp wing flaps (hovering loop) | **L** v1 |
| `mon_imp_hurt` | Cinder Imp hurt squeal | v3 |
| `mon_imp_death` | Cinder Imp death squeal | v2 |
| `mon_shieldbearer_aggro` | Tomb Warden aggro: war grunt and shield bang | v2 |
| `mon_shieldbearer_attack` | Tomb Warden attack grunt | v2 |
| `mon_shieldbearer_bash` | Tomb Warden shield bash | v2 |
| `mon_shieldbearer_block` | Tomb Warden blocks a frontal hit with the shield | v3 -17 LK |
| `mon_shieldbearer_hurt` | Tomb Warden hurt grunt | v3 |
| `mon_shieldbearer_death` | Tomb Warden death groan | v2 |
| `mon_bloater_aggro` | Bloated Corpse aggro: wet belching groan | v2 |
| `mon_bloater_attack` | Bloated Corpse lurching belch | v2 |
| `mon_bloater_swell` | Bloated Corpse swells before exploding (1.2 s warning) | v2 -17 LK |
| `mon_bloater_explode` | Bloated Corpse bursts: wet explosion of gore and gas | v2 -13 LK |
| `mon_bloater_hurt` | Bloated Corpse hurt: squish and gurgle | v3 |
| `mon_bloater_death` | Bloated Corpse dying gurgle (before it bursts) | v2 |
| `mon_burrower_aggro` | Ashmaw Burrower aggro: subterranean roar | v2 |
| `mon_burrower_attack` | Ashmaw Burrower bite: crunching chomp | v2 |
| `mon_burrower_burrow` | Ashmaw Burrower digs underground | v2 |
| `mon_burrower_emerge` | Ashmaw Burrower erupts from the ground | v2 -14 LK |
| `mon_burrower_tunnel_loop` | Ashmaw Burrower moving underground: rumble and gravel (loop) | **L** v1 |
| `mon_burrower_hurt` | Ashmaw Burrower hurt: low screech | v2 |
| `mon_burrower_death` | Ashmaw Burrower death: long descending roar | v2 |
| `mon_skeleton_rise` | Bonewalker minion rises: bones snap together | v2 -20 LK |
| `mon_skeleton_aggro` | Bonewalker jaw rattle | v2 -22 LK |
| `mon_skeleton_attack` | Bonewalker sword swing with bone clack | v3 -21 LK |
| `mon_skeleton_hurt` | Bonewalker hurt: bone clack | v2 -22 LK |
| `mon_skeleton_death` | Bonewalker crumbles | v2 -20 LK |
| `mon_skeletonMage_attack` | Bone mage minion casts a shadow bolt | v2 -21 LK |
| `mon_skeletonMage_impact` | Bone mage bolt impact | v2 -20 LK |
| `mon_golem_aggro` | Barrow Golem stone-grinding groan | v2 -20 LK |
| `mon_golem_attack` | Barrow Golem swing | v2 |
| `mon_golem_slam` | Barrow Golem slam: heavy ground impact | v2 -15 LK |
| `mon_golem_step` | Barrow Golem heavy footstep | v3 -26 LK |
| `mon_golem_hurt` | Barrow Golem hurt: stone crack | v2 -20 LK |
| `mon_golem_death` | Barrow Golem collapses into rubble and bone | v2 |

### Elites & affixes (8) — bus `sfx`, loudness target -18 LK, cap 2, min interval 0.2s, prio 5

| id | description | flags |
|---|---|---|
| `elite_aggro` | Champion / rare elite pack spotted: sinister brass hit and shimmer | v1 |
| `affix_haste` | Elite affix "fast": speed surge whoosh | v1 -21 LK |
| `affix_teleport` | Elite affix "teleporting": warp zip and pop | v1 |
| `affix_shield` | Elite affix "shielding": arcane bubble hum and chime | v1 |
| `affix_multiply` | Elite affix "multiplying": wet split and pop | v1 |
| `affix_drain` | Elite affix "vampiric": life-draining slurp | v1 |
| `affix_frost_pulse` | Elite affix "frozen aura": icy pulse | v1 |
| `affix_molten` | Elite affix "molten trail": sizzling lava burst | v1 |

### Telegraph warnings (2) — bus `sfx`, loudness target -22 LK, cap 3, min interval 0.1s, prio 6

| id | description | flags |
|---|---|---|
| `telegraph_warn` | Red ground marker appears: soft rising warning tone | v2 |
| `telegraph_warn_big` | Boss / big attack marker: low brass swell and riser | v2 -18 LK |

### Mini-bosses (18) — bus `sfx`, loudness target -15 LK, cap 2, min interval 0.1s, prio 7

| id | description | flags |
|---|---|---|
| `mini_harrowgast_aggro` | Harrowgast awakens: raspy cackling roar, crows and rustling straw | *z* v1 |
| `mini_harrowgast_sweep` | Harrowgast scythe sweep: wide whoosh with a metallic shing | *z* v1 |
| `mini_harrowgast_crows` | Harrowgast crow swarm: flapping cawing flock | *z* v1 |
| `mini_harrowgast_summon` | Harrowgast summons ghouls from the soil | *z* v1 |
| `mini_harrowgast_hurt` | Harrowgast hurt rasp | *z* v2 |
| `mini_harrowgast_death` | Harrowgast dies: long shriek, crows scatter, straw collapses | *z* v1 |
| `mini_siltAbbot_aggro` | The Silt Abbot: gurgling chant and lantern chime | *z* v1 |
| `mini_siltAbbot_waterbolt` | Silt Abbot water bolt volley shot | *z* v1 |
| `mini_siltAbbot_lantern_slam` | Silt Abbot lantern slam: metal, glass and a ghostly water ring | *z* v1 |
| `mini_siltAbbot_summon` | Silt Abbot pulls drowned ghouls from the water | *z* v1 |
| `mini_siltAbbot_hurt` | Silt Abbot hurt: wet grunt | *z* v2 |
| `mini_siltAbbot_death` | Silt Abbot dies: drowning chant collapses, lantern shatters | *z* v1 |
| `mini_slagjaw_aggro` | Slagjaw roars, molten fire flaring | *z* v1 |
| `mini_slagjaw_charge` | Slagjaw charges: pounding steps and a roar | *z* v1 |
| `mini_slagjaw_pound` | Slagjaw ground pound with lava hiss | *z* v1 |
| `mini_slagjaw_spit` | Slagjaw spits a lava glob | *z* v1 |
| `mini_slagjaw_hurt` | Slagjaw hurt grunt | *z* v2 |
| `mini_slagjaw_death` | Slagjaw dies: roar collapsing into hissing slag | *z* v1 |

### Bosses & rift guardians (44) — bus `sfx`, loudness target -13 LK, cap 2, min interval 0.1s, prio 8

| id | description | flags |
|---|---|---|
| `boss_bellWarden_roar` | Bell Warden roar: hollow undead bellow through rusted iron | *z* v1 |
| `boss_bellWarden_toll` | Bell Warden TOLL: huge cracked bell; the stun ring expands | *z* v1 -11 LK |
| `boss_bellWarden_slam` | Bell Warden mallet slam (circle) | *z* v1 |
| `boss_bellWarden_sweep` | Bell Warden chain sweep: heavy chain whoosh (wide cone) | *z* v1 |
| `boss_bellWarden_summon` | Bell Warden summons ghouls: rumble and distant shrieks | *z* v1 |
| `boss_bellWarden_bell_drop` | Phase 2: the bell crashes to the floor | *z* v1 -11 LK |
| `boss_bellWarden_bell_swing` | Phase 2: bell swung in a sweeping arc, humming | *z* v1 |
| `boss_bellWarden_debris` | Phase 2: debris falls from the tower roof | *z* v1 -15 LK |
| `boss_bellWarden_step` | Bell Warden footstep with chain clink | *z* v2 -20 LK |
| `boss_bellWarden_chain_loop` | Bell chain dragging across stone (loop) | **L** *z* v1 |
| `boss_bellWarden_hurt` | Bell Warden hurt groan | *z* v2 |
| `boss_bellWarden_death` | Bell Warden dies: dying bellow, final broken toll, tower rubble | *z* v1 -11 LK |
| `boss_mother_rise` | Mother of the Drowned rises from the cistern: surge and gurgling roar | *z* v1 -12 LK |
| `boss_mother_roar` | Mother of the Drowned wet bellow | *z* v1 |
| `boss_mother_tentacle_slam` | Tentacle slam along a line: heavy wet slap | *z* v1 -14 LK |
| `boss_mother_undertow_loop` | Undertow pull: sucking vortex of water (loop) | **L** *z* v1 |
| `boss_mother_bile` | Mother spits a bile pool: hork, splash and sizzle | *z* v1 |
| `boss_mother_flood` | Phase 2 Flood: water rushes into the arena zones | *z* v1 |
| `boss_mother_submerge` | Mother submerges: huge gulp and splash | *z* v1 |
| `boss_mother_emerge` | Mother emerges elsewhere: water eruption and roar | *z* v1 |
| `boss_mother_hurt` | Mother hurt: wet screech | *z* v2 |
| `boss_mother_death` | Mother of the Drowned dies: gurgling wail and collapsing splash | *z* v1 -11 LK |
| `boss_varkhul_roar` | Varkhul roar: deep demonic bellow wreathed in fire | *z* v1 -11 LK |
| `boss_varkhul_cleave` | Varkhul great cleaver sweep (cone) | *z* v1 |
| `boss_varkhul_breath_start` | Varkhul inhales and ignites his fire breath | *z* v1 |
| `boss_varkhul_breath_loop` | Varkhul fire breath sustained roar (loop) | **L** *z* v1 |
| `boss_varkhul_meteor_call` | Varkhul calls meteors: dark chant and sky rumble | *z* v1 |
| `boss_varkhul_meteor_impact` | Varkhul meteor impact | *z* v1 -12 LK |
| `boss_varkhul_floor_break` | Transition 1: floor breaks and falls into lava | *z* v1 -10 LK |
| `boss_varkhul_lava_rise` | Transition 2: lava rises and swallows the floor | *z* v1 -12 LK |
| `boss_varkhul_flame_wave` | Varkhul flame wave: expanding ring of fire | *z* v1 |
| `boss_varkhul_leap` | Varkhul leaps toward the hero | *z* v1 |
| `boss_varkhul_land` | Varkhul lands: crushing impact | *z* v1 -11 LK |
| `boss_varkhul_summon` | Varkhul summons cinder imps: fiery portal swirl and screeches | *z* v1 |
| `boss_varkhul_geyser` | Lava geyser eruption | *z* v1 |
| `boss_varkhul_pillar` | Phase 3 fire pillar erupts from a grid cell | *z* v1 -15 LK |
| `boss_varkhul_storm_loop` | Phase 3 ash storm: howling dark wind (loop) | **L** *z* v1 |
| `boss_varkhul_step` | Varkhul footstep: quake and lava hiss | *z* v2 -19 LK |
| `boss_varkhul_hurt` | Varkhul hurt snarl | *z* v2 |
| `boss_varkhul_enrage` | Varkhul enrages (phase 3): roar and flare | *z* v1 -11 LK |
| `boss_varkhul_death` | Varkhul dies: final roar, fiery explosion, the throne collapses | *z* v1 -10 LK |
| `boss_phase` | Any boss changes phase: boom, riser and crumble | *z* v1 -12 LK |
| `boss_guardian_roar` | Rift guardian roar: warped, layered bellow | *z* v1 |
| `boss_guardian_slam` | Rift guardian heavy slam with a violet warp | *z* v1 |

### Loot (14) — bus `sfx`, loudness target -20 LK, cap 4, min interval 0.03s, prio 6

| id | description | flags |
|---|---|---|
| `loot_drop_common` | Common item pops out: dull soft thunk | v2 -25 LK |
| `loot_drop_magic` | Magic (blue) item drops: soft single chime with a little sparkle | v2 -22 LK |
| `loot_drop_rare` | Rare (yellow) item drops: bright rising double chime and shimmer | v2 -18 LK |
| `loot_drop_legendary` | LEGENDARY drop: loud bell, rising choir swell, low boom and bright shimmer | v2 -10 LK |
| `loot_drop_unique` | UNIQUE (gold) drop: ornate bell, harp glissando, choir, boom, brightest sparkle | v2 -10 LK |
| `loot_land` | Item lands on the ground: small clink-thud | v3 -27 LK |
| `loot_gold_drop` | Gold pile spills out: scattered coins | v2 -24 LK |
| `loot_gold_pickup` | Gold auto-picked up: quick bright jingle | v3 -22 LK |
| `loot_item_pickup` | Item picked up: leather grab and clink | v2 -22 LK |
| `loot_potion_drop` | Potion drops: glass clink and liquid slosh | v2 -25 LK |
| `loot_potion_pickup` | Potion picked up: glass clink | v2 -23 LK |
| `loot_orb_drop` | Health orb appears: soft wet pulse | v2 -27 LK |
| `loot_beam_hum_loop` | Rare+ loot beam: airy shimmering hum (loop) | **L** v1 |
| `loot_beam_hum_legendary_loop` | Legendary/unique loot beam: choral shimmering hum (loop) | **L** v1 |

### World (38) — bus `sfx`, loudness target -19 LK, cap 3, min interval 0.05s, prio 5

| id | description | flags |
|---|---|---|
| `world_chest_open` | Wooden chest opens: creak, latch and coin rattle | v1 |
| `world_chest_ornate` | Ornate chest opens: heavy creak, metal latch and golden chime | v1 -17 LK |
| `world_chest_cursed` | Cursed chest springs its ambush: creak, dark sting, whispers | v1 -15 LK |
| `world_break_wood` | Barrel / crate / fence smashed: splintering wood | v3 -17 LK |
| `world_break_pottery` | Urn / pot shatters | v3 -18 LK |
| `world_break_bone` | Bone pile scattered | v2 -18 LK |
| `world_break_stone` | Cracked wall / gravestone crumbles (hidden room revealed) | v1 -15 LK |
| `world_door` | Heavy wooden door creaks open and thuds | v1 |
| `world_gate` | Iron gate / portcullis: chain, screech and clang | v1 -18 LK |
| `world_lever` | Lever pulled: clunk and grinding mechanism | v1 |
| `world_stairs` | Descending stone stairs (area transition) | v1 |
| `world_portal_open` | Town portal opens: rising magic swirl and low thrum | v1 -16 LK |
| `world_portal_loop` | Open portal hum (loop) | **L** v1 |
| `world_portal_travel` | Step through a portal: whoosh, warp and soft boom | v1 -15 LK |
| `world_waypoint_activate` | Waypoint stone awakens: grinding stone, rune chime chord, whoosh | v1 -15 LK |
| `world_waypoint_travel` | Waypoint travel: rune flare, warp and chime | v1 -15 LK |
| `world_waypoint_loop` | Active waypoint idle hum (loop) | **L** v1 |
| `world_shrine_speed` | Shrine of Haste: rushing wind and rising chimes | v1 -15 LK |
| `world_shrine_damage` | Shrine of Fury: war drum, brass stab and fire flare | v1 -15 LK |
| `world_shrine_gold` | Shrine of Fortune: coin shower and bright chimes | v1 -15 LK |
| `world_shrine_invuln` | Shrine of Warding: holy choir swell and bell | v1 -15 LK |
| `world_shrine_cursed` | The Weeping Shrine (cursed): dark swell, whispers and a low bell | v1 -16 LK |
| `world_shrine_cleansed` | Cursed shrine cleansed: holy chime and upward whoosh | v1 -15 LK |
| `world_bell_distant` | Distant chapel bell toll (Grey Fields ambience) | *z* v1 -25 LK bus ambience |
| `world_thunder` | Thunder: crack and long rolling rumble | *z* v1 -14 LK bus ambience |
| `world_lightning` | Close lightning strike in the storm | *z* v1 -12 LK |
| `world_rain_loop` | Steady rain (loop) | **L** *z* v1 bus ambience |
| `world_campfire_loop` | Campfire crackle and low roar (loop) | **L** v1 |
| `world_torch_loop` | Torch / brazier flame flutter (loop) | **L** v1 |
| `world_fire_ground_loop` | Burning ground patch (comet, cyclone fire trail, molten trail) | **L** v1 |
| `world_lava_bubble` | Lava bubble pops with a hiss | v3 -21 LK |
| `world_forge_hammer` | Blacksmith hammer strikes the anvil | v3 -20 LK |
| `world_npc_talk` | NPC starts talking: short murmured phrase (no words) | v3 -24 LK |
| `world_horde_distant` | Distant ghoul horde howling over the hill (first-minute horde) | *z* v1 -16 LK |
| `world_quake` | Ground quake rumble (scripted events, boss arenas) | v1 -14 LK |
| `world_water_splash` | Large splash (falling into deep water, flood zone) | v1 -18 LK |
| `world_flood_loop` | Rushing flood water (loop) | **L** v1 |
| `world_crow` | A crow caws from a dead tree (spot effect) | v3 -22 LK |

### Kill streaks (4) — bus `ui`, loudness target -16 LK, cap 1, min interval 0.5s, prio 8

| id | description | flags |
|---|---|---|
| `killstreak_1` | Kill streak tier 1 (10+ kills): drum hit and steel ring | v1 |
| `killstreak_2` | Kill streak tier 2 (25+): double drum and brass stab | v1 |
| `killstreak_3` | Kill streak tier 3 (50+): drum roll, brass chord and choir | v1 -15 LK |
| `killstreak_4` | Kill streak tier 4 (100+ MASSACRE): boom, brass, choir and bell | v1 -14 LK |

### Music stingers (6) — bus `music`, loudness target -10 LK, cap 1, min interval 0.5s, prio 10

| id | description | flags |
|---|---|---|
| `stinger_boss_intro` | Boss intro: riser into drum hits, brass swell, choir and gong | *z* v1 |
| `stinger_boss_defeated` | Boss defeated: bell, resolving major choir, timpani roll and boom | *z* v1 |
| `stinger_death` | Player death: low descending brass, minor choir and a dark boom | v1 |
| `stinger_area` | New area discovered: choir swell and distant bell | v1 -17 LK |
| `stinger_quest` | Main quest complete: solemn brass fanfare with chimes | v1 -15 LK |
| `stinger_difficulty` | New difficulty unlocked: dark brass and tolling bell | v1 -15 LK |

### Rifts (5) — bus `sfx`, loudness target -15 LK, cap 1, min interval 0.3s, prio 8

| id | description | flags |
|---|---|---|
| `rift_open` | Rift opens: warped tearing swell, alien tones and a boom | *z* v1 |
| `rift_guardian` | Rift guardian arrives: warped roar, boom and discordant brass | *z* v1 |
| `rift_complete` | Rift complete: triumphant bell, choir and shimmer | *z* v1 |
| `rift_failed` | Rift timer expired: descending warp and dull boom | *z* v1 |
| `rift_milestone` | Rift progress milestone (25/50/75%): warped chime | *z* v1 -19 LK |

### Music instruments (used by the music engine) (19) — bus `music`, loudness target -14 LK, cap 16, min interval 0s, prio 1

| id | description | flags |
|---|---|---|
| `mus_taiko_low` | Music: big low taiko drum | v3 |
| `mus_taiko_mid` | Music: mid taiko drum | v3 |
| `mus_tom_hi` | Music: high tom | v3 |
| `mus_rim` | Music: wooden rim clack | v3 -17 LK |
| `mus_frame` | Music: soft frame drum | v3 |
| `mus_anvil` | Music: forge anvil hit (Hollow percussion) | v2 |
| `mus_rattle` | Music: bone rattle shaker | v3 |
| `mus_heartbeat` | Music: heartbeat pulse (lub-dub) | v2 |
| `mus_boom` | Music: deep cinematic boom | v1 |
| `mus_timp_roll` | Music: timpani-like crescendo roll (2 s) | *z* v1 |
| `mus_gong` | Music: dark gong | *z* v1 |
| `mus_bell_toll` | Music: low tower bell (Bell tower theme) | v1 |
| `mus_reverse_swell` | Music: reverse swell for transitions (2 s) | v1 |
| `mus_bell_a4` | Music: struck bell note, reference A4 (motif voice) | *z* v1 |
| `mus_pluck_a3` | Music: plucked lute-like string, reference A3 (town) | v2 |
| `mus_brass_a2` | Music: distorted brass-like stab, reference A2 (aggressive layer) | v2 |
| `mus_string_a3` | Music: staccato string-ensemble note, reference A3 (ostinato) | v2 |
| `mus_choir_hit_a3` | Music: short minor choir stab on A (boss layer) | *z* v1 |
| `mus_low_a1` | Music: sub pulse note, reference A1 (pulse layer) | v1 |

### Ambience one-shots (used by the ambience engine) (16) — bus `ambience`, loudness target -22 LK, cap 4, min interval 0.05s, prio 1

| id | description | flags |
|---|---|---|
| `amb_crow` | Ambience: distant crow caws (Grey Fields) | *z* v4 |
| `amb_drip` | Ambience: water drip with echo (Catacombs) | *z* v4 -25 LK |
| `amb_moan` | Ambience: distant moan echoing through the halls | *z* v3 -26 LK |
| `amb_lava_bubble` | Ambience: lava bubbling and popping (Hollow) | *z* v4 -24 LK |
| `amb_steam_hiss` | Ambience: steam vent hiss | *z* v3 -27 LK |
| `amb_ember_pop` | Ambience: ember pop | *z* v4 -27 LK |
| `amb_rumble_distant` | Ambience: distant deep rumble | *z* v2 -24 LK |
| `amb_crackle` | Ambience: burst of fire crackles (town campfire, braziers) | *z* v4 -27 LK |
| `amb_murmur` | Ambience: low murmuring villagers (no words) | *z* v3 -30 LK |
| `amb_chains` | Ambience: distant chains rattling | *z* v2 -28 LK |
| `amb_creak` | Ambience: old timber / stone creak | *z* v3 -29 LK |
| `amb_rift_whisper` | Ambience: reversed whispers (Rift) | *z* v3 -27 LK |
| `amb_roar_distant` | Ambience: distant demonic roar (Ash Throne) | *z* v2 -25 LK |
| `amb_gust` | Ambience: wind gust | *z* v3 -26 LK |
| `amb_rustle` | Ambience: dead leaves and grass rustle | *z* v3 -29 LK |
| `amb_bell_far` | Ambience: very distant bell, a single soft toll (title / town) | *z* v1 -28 LK |

<!-- CATALOG:END -->
