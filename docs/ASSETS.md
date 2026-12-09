# Asset manifest

Every generated asset id, its file, conventions and gameplay-relevant metadata. Each asset author
owns one section below (edit only your section; small Edit-tool edits).

## Heroes & Equipment
_(owner: hero/equipment artist — tools/blender/heroes/)_

Build (deterministic, byte-identical re-runs, ~6 s, ~26 s with previews): `/Applications/Blender.app/Contents/MacOS/Blender
-b -P tools/blender/heroes/build_heroes.py -- [--only ironclad,hexweaver,gravecaller,equipment] [--preview]`. Sources:
`lib_geo.py` (low-poly geometry kit → one mesh with `Color` vertex colours + vertex groups), `lib_body.py` (canonical
torso/head/shoulder dimensions shared with the armour, hands, robes), `lib_rig.py` (skeleton, sockets, glTF export, GLB
post-process: socket channels stripped, socket scale baked, index order canonicalised), `lib_anim.py` (pose-to-pose
sampler, two-bone leg IK, foot planting, ground solver), `anim_common.py` (run/walk/roll/hit/death/leap builders),
`hero_<cls>.py` + `anim_<cls>.py`, `equipment.py`, `preview.py`. `tools/blender/heroes/build_report.json` lists clip
durations, impact times, socket positions/scales and tri counts. Previews: `tools/blender/previews/heroes/hero_<cls>.png`
and `equipment.png` (EEVEE). Dev tools: `tools/test/equip-preview.html` + `equip-preview.mjs` (hero × equipment ×
clip contact sheets, item and drop-pose sheets, in-game camera sheet, below-ground check; `cd tools && node
test/equip-preview.mjs --preset all`), `tools/blender/heroes/debug_pose.py` (prints weapon direction per clip/time).

**Hero GLBs** — `assets/models/hero_ironclad.glb`, `hero_hexweaver.glb`, `hero_gravecaller.glb`

| | Ironclad | Hexweaver | Gravecaller |
|---|---|---|---|
| look | steel plate + crimson tabard, gorget, tassets, gauntlets, mail coif | indigo open coat, ember sash, bell sleeves, cowl, cyan runes | grave-moss tattered robe with a glowing hem rune band, pale ash-linen mantle, ribcage + soul gem, "ossuary crest" (fan of claw-like ribs from the shoulder blades framing the cowl, soul-fire on the top ribs, backward-facing skull), bone claws, ragged cowl with a drooping peak |
| tris (body + headgear) | 5490 | 4902 | 4758 |
| height (bbox) | 1.91 m | 1.87 m (cowl peak) | 1.80 m body, 1.91 m crest tips |
| `Glow` colour / emissive strength | ember `#ffad50` / 3.0 | cyan `#61ceff` / 3.0 | necro green `#99ff76` / 2.2 |
| default stance | shield guard, weapon forward-low | weapon upright (staff planted) | hunched, weapon upright, claw raised |

- Nodes: armature node `hero_<cls>` (top level) → bones + two skinned meshes `<cls>_body` and `<cls>_headgear`
  (mail coif / cowl / hood). **Hide `<cls>_headgear` while any helm is equipped** (the base head with hair/bald scalp is
  underneath). Facing +Z, feet at y = 0, metres. Materials: `Body` (vertex colours, roughness 0.72, doubleSided) +
  `Glow` (emissive, `KHR_materials_emissive_strength` 2.2–3 so eyes/runes/gems pass the in-game bloom threshold 0.85 —
  a hit flash that lerps `emissiveIntensity` must restore the loaded value). Weights ≤ 2 influences: rigid limbs with
  joint balls, robes/tabards/plate skirt blend hips → thighs. The Gravecaller's crest is rigid on `chest` and stays
  visible with any helm or chest armour (only `<cls>_headgear` is hidden by helms).
- Bones (identical names on all three): `root > hips > spine > chest > neck > head`; `chest > shoulder_L > upperarm_L >
  forearm_L > hand_L` (same `_R`); `hips > thigh_L > shin_L > foot_L` (same `_R`) + 6 socket bones. Every bone's rest
  orientation is identity, so bone-local axes = character axes (+X hero's left, +Y up, +Z forward).
- Armature node extras (`hero.children[0].userData` after GLTFLoader, i.e. on the node named `hero_<cls>`):
  `height`, `radius` 0.45, `hero_class`, `headgear_node`, `impact_<Clip>` (seconds), `speed_Run` 6.2, `speed_Walk` 2.2.

**Sockets** — parent the equipment node with an identity local transform (`socket.add(mesh)`, position 0, quaternion
identity, scale 1). The per-class fit scale is baked into the socket node's scale (keep it; it fits chest shells to each
torso, helms to each head, pauldrons to each shoulder). Socket bones carry no animation channels.

| socket | parent | origin / axes in the rest pose | Ironclad | Hexweaver | Gravecaller |
|---|---|---|---|---|---|
| `socket_weapon_R` | hand_R | fist centre; +Y through the fist (blade/shaft), +Z knuckles (edge / axe & hammer head) | scale 1 | 1 | 1 |
| `socket_offhand_L` | forearm_L | back of the forearm; +Z out of the forearm (shield face), +Y thumb side (shield top), X along the forearm | 1 | 1 | 1 |
| `socket_helm` | head | cranium centre, character axes | 1.06 | 1.0 | 0.98 |
| `socket_chest` | chest | chest joint, character axes | (1.25, 1.06, 1.15) | (1.07, 1.0, 1.08) | (1.04, 1.0, 1.1) |
| `socket_shoulder_L` / `_R` | shoulder_L / _R | top of the shoulder, character axes (`_L` pieces extend to +X) | 1.22 | 1.05 | 1.0 |

**Clips** — 15 per hero, exact names, one glTF animation each, sampled at 60 fps; key poses (and impacts) land on frames.
Duration / impact in seconds (impact = the frame where damage should land; also in `impact_<Clip>` extras).

| clip | loop | Ironclad | Hexweaver | Gravecaller | notes |
|---|---|---|---|---|---|
| Idle | ✓ | 2.4 | 2.8 | 3.0 | breathing, weight shift; feet IK-locked |
| Walk | ✓ | 1.0 | 1.0 | 1.0 | footfalls at 0 and 0.5 of the loop; no foot sliding at **2.2 m/s** |
| Run | ✓ | 0.6 | 0.617 | 0.633 | footfalls at 0 and 0.5; stance feet locked to the ground at **6.2 m/s** (play with timeScale = moveSpeed / `speed_Run`) |
| Attack1 | | 0.55 / 0.25 | 0.5 / 0.233 | 0.5 / 0.233 | forehand diagonal slash (Hexweaver: staff thrust) |
| Attack2 | | 0.55 / 0.25 | 0.55 / 0.25 | 0.5 / 0.233 | backhand sweep (Hexweaver: forehand sweep, Gravecaller: left claw rake) |
| Attack3 | | 0.7 / 0.35 | 0.7 / 0.35 | 0.65 / 0.333 | overhead slam into the ground (Gravecaller: two-claw rake) |
| Cast | | 0.5 / 0.233 | 0.5 / 0.233 | 0.5 / 0.233 | one-hand thrust (left hand; Gravecaller: clawing thrust) |
| CastOmni | | 0.6 / 0.3 | 0.6 / 0.3 | 0.6 / 0.3 | gather low, both arms flung up/out (nova, quake) |
| Channel | ✓ | 0.5 | 0.8 | 0.8 | Ironclad: Iron Cyclone full-body spin, one revolution per loop, weapon extended; Hexweaver: two-hand forward stream; Gravecaller: two-claw drain (tremor) |
| Leap | | 1.0 / 0.717 | 1.0 / 0.717 | 1.0 / 0.717 | crouch 0–0.2 s, airborne 0.3–0.717 s (root rises 1.25 / 0.9 / 0.9 m), slam landing = impact |
| Roll | | 0.45 | 0.45 | 0.45 | forward somersault in place, ends upright; suggested i-frames 0.05–0.35 s |
| Hit | | 0.317 | 0.3 | 0.3 | flinch, returns to stance |
| Death | | 1.2 | 1.2 | 1.2 | ends lying flat on the ground (Ironclad/Hexweaver on the back, feet → +Z; Gravecaller face down because of the crest, head → +Z, legs stretched flat); use LoopOnce + clampWhenFinished |
| Summon | | 0.8 / 0.5 | 0.8 / 0.5 | 0.9 / 0.6 | both hands from low to high |
| Shout | | 0.85 / 0.35 | 0.8 / 0.333 | 0.85 / 0.35 | Iron Roar chest-out / arms spread (Gravecaller: Dread Wail) |

Root motion: none. The `root` bone only moves in `Leap` (vertical). `hips` carries bob and crouch only, and the actor
must provide horizontal movement. Every non-loop clip starts and ends in the class stance (clean cross-fades), and
nothing goes below y = 0 except robe hems pooling in deep crouches (deepest: the Gravecaller's kneel mid-Death, ≤ 0.18 m,
hidden by the floor). Attacks are right-handed and read with 1h+shield
(the shield arm guards) as well as 2h weapons (the off hand rises to the grip on wind-ups).

**Equipment** — `assets/models/equipment.glb`: 65 top-level mesh nodes named by id, identity transforms, geometry
authored in the frame of the socket it attaches to (identity attach on every hero). Materials: `Body` (vertex colours) +
`Glow` (ember), `GlowFrost` (cyan), `GlowNecro` (green), `GlowBlood` (potion red); emissive strength 3 / 3 / 2.5 / 1
(inlays and crystals bloom in game, the large potion surface stays subtle). Every node is ≤ 836 tris. Runtime: `G.player.model.setEquipment(slot, visualId)` / `applyEquipment(equipment)`
(`src/entities/playerModel.js`) attaches these nodes and hides `<cls>_headgear` while a helm is worn. Weapons are
thickened across the long axis for the 22 m game camera (±X ×1.35, ±Z ×1.2, blended to ×1 inside the fist |y| < 0.07 m,
so grips and socket alignment are unchanged; `size`/`drop_y` include it).
Node extras: `socket` (target socket or '' for ground-only), `item_types`, `drop_rot` [x,y,z] (three.js Euler XYZ, a
single axis), `drop_y` (lift so the posed mesh rests on y = 0), `size` [x,y,z] m. Ground drops / icons: clone, set
`rotation.set(...drop_rot)`, `position.y = drop_y` (weapons lie flat, shields and chests face up).

- Weapons `wpn_<type>_<a|b|c>`: a = crude, b = forged, c = ornate with glowing inlay. Origin at the fist; blade/shaft
  +Y, edge/head +Z. 2h weapons: origin at the upper (right) hand, grip continues down −Y. Staffs/scythes: grip at
  ~55% height (butt reaches the ground in caster idles).
  `sword1h` (rusty / fullered steel / winged-guard rune blade) · `axe1h` (wedge / bearded / double-bit) · `mace1h`
  (nail club / flanged / spiked star) · `dagger` (knife / curved / wavy) · `wand` (twig / bone + frost crystal / gold +
  ember crystal) · `sword2h` (long iron / claymore / flamberge) · `axe2h` (woodsman / crescent / double crescent) ·
  `maul2h` (log mallet / war hammer / rune anvil) · `scythe` (farm / war / bone + necro edge) · `staff` (gnarled +
  ember / iron prongs + frost crystal / gold ring + ember orb).
- Shields (face +Z, top +Y, origin on the forearm): `shield_a` round planks, `shield_b` crimson heater, `shield_c`
  iron tower, `shield_d` spiked obsidian with ember emblem.
- Helms (origin = cranium centre; any helm hides the hero's headgear node): `helm_a` leather hood, `helm_b` nasal
  helm, `helm_c` great helm, `helm_d` horned helm, `helm_e` gold crown, `helm_f` horned skull mask (green eyes).
- Chest shells (origin = chest joint, fit the canonical torso): `chest_a` padded gambeson, `chest_b` leather cuirass,
  `chest_c` chain hauberk, `chest_d` plate cuirass, `chest_e` bone/ornate ribcage with soul gem.
- Pauldrons `shoulder_<a..e>_L` / `_R` (mirrored pairs): a leather lames, b steel dome, c layered plate, d spiked
  iron, e skull and bones.
- Ground-only (origin = ground contact): `drop_gloves`, `drop_boots`, `drop_belt`, `drop_ring`, `drop_amulet`,
  `drop_potion`, `drop_scroll`, `gold_pile_s` / `_m` / `_l`.

Recommended item type → model: weapon types map 1:1 to `wpn_<type>_*`, choosing a/b/c by rarity or ilvl (common → a,
magic/rare → b, legendary/unique → c). `shield` → `shield_*`, `helm` → `helm_*`, `chest` → `chest_*`, `shoulders` →
`shoulder_<x>_L` + `_R` (attach both), `gloves`/`boots`/`belt`/`ring`/`amulet` → `drop_*` (no on-body model), potions
→ `drop_potion`, scrolls → `drop_scroll`, gold by amount → `gold_pile_s/m/l`.

## Monsters, minions, mini-bosses
_(owner: creature artist — tools/blender/monsters/)_

Build (deterministic, ~12 s for all 17, byte-identical re-runs):
`/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/monsters/build_monsters.py -- [ids]` (no ids =
all). Sources: `mlib/geo.py` (low-poly primitives), `mlib/rig.py` (joints, parts, Body/Glow materials, export),
`mlib/anim.py` (key poses + easing, FK ground locking, 2-bone IK with FK/IK blend weights, gait retargeting with foot
planting for every Walk/Run, NLA export), one module per
creature in `creatures/` (`humanoid.py` + `bones.py` shared). Writes `tools/blender/previews/monsters/manifest.json`.
Verify: `cd tools && node test/rig-preview.mjs [ids]` (three.js in real Chrome) checks every rig — root node = id,
valid joint names, no skinning, parts/materials/tris budget, exact clip names, feet on y≈0 in Idle/Walk/Run, eyes on
+Z (facing), seamless loops, Death ends lying on the ground, Burrow ends below / Emerge and Rise start below ground,
`impact_*` inside the clip — and writes contact sheets `<id>.png` (rows = clips, impact frame marked), turnarounds
`<id>_turn.png`, game-camera lineups `lineup_*.png`, horde shots `pack_*.png` and `report.json` to
`tools/blender/previews/monsters/`. Pose review: `node test/rig-preview.mjs <id> --poses "Attack@0.5,Death@1"
[--views "30:10,90:5" --focus head --fsize 0.8]` → `pose_<id>.png`. Motion audit: `node test/rig-preview.mjs [ids] --audit`
(per clip: largest per-frame joint rotation and every jump > 40°, deepest ground penetration, planted-foot slip vs
`speed_<Clip>` (median/p90), one-shot clips' first/last frame vs the Idle pose) → `audit.json`. Game-distance sheets
(el 50°, small cells): `gamedist_el50_a.png` / `_b.png` / `_c.png` (from `test/view-asset.mjs --el 50`; note its clips
loop, so sample a Death at 0.99, not 1). Before/after review sheets of the 2026-10 review pass: `review/`.

**Part-rig conventions (all ids below)**
- One scene root node named exactly the id, at the origin; feet on y = 0; faces **+Z in three**. Meters.
- Joints are empty nodes (snake_case, `_L`/`_R`), rest rotation = identity, origin = pivot. Every joint carries at most
  one Body mesh `<joint>_geo` and one Glow mesh `<joint>_glow` (rigid, joint-local, one primitive each), so
  **one InstancedMesh per mesh node**; "parts" below = mesh nodes. Joints without meshes (e.g. `neck`, `spine` of
  some rigs, `hand_L` of the wardens) only shape the hierarchy.
- Materials: `Body` (MeshStandard, vertex colours `COLOR_0`, single-sided, roughness 0.5–0.85) and `Glow`
  (emissive, colour per id in the table, `KHR_materials_emissive_strength` 1.6–2.2 so it blooms).
  No textures. Body colours already contain a dark-at-the-feet gradient.
- Animation: one glTF animation per clip, exact names, sampled at 30 fps (linear). **Every clip has translation,
  rotation and scale tracks for every joint**, so a clip fully defines the pose whatever played before (safe to bake
  per-part pose tables from a fresh clone). In place: no root motion; only the top joint (`pelvis`; `base` for the
  worm) moves (bob, hover, lunges, rise). Lunges/charges (`Attack2` of ghoul/slagjaw, warden bash) push the pelvis
  forward ≤ 0.65 m and return — move the actor along the telegraph line yourself.
- Scale tracks are constant 1 except: `archer.arrow` (0.001 when no arrow is nocked; visible in Attack 0.37–0.97 s),
  `bloater.belly_F` (1 → 1.38 during Swell), `harrowgast.crow_L/crow_R` (0.01 while the crows are away: Cast 1.1–1.67 s,
  growing back by 1.93 s; the whole Death). A renderer ignoring scale still shows sensible poses.
- Loops (seamless, first frame = last): `Idle, Walk, Run, Fly, Block`. All other clips play once and should clamp;
  **Death ends lying still on the ground** (its last frame is the corpse pose; the torso rests on the ground —
  no shield, wing, tail or weapon props the corpse up: torso ≤ 0.22 m above the lowest vertex). Attack/Cast anticipation runs from 0 to
  `impact_<Clip>` — use it as the telegraph duration; recovery follows.
- Root extras (glTF extras → `userData` of the root node): `height` (m, top of the creature, nameplate anchor),
  `radius` (collision), `impact_<Clip>` (s: damage frame / projectile release / summon moment / Swell burst),
  `reach_<Clip>` (m: how far in front of the root the striking part lands at the impact frame — place melee
  telegraphs there), `speed_Walk` / `speed_Run` (m/s ground speed at timeScale 1 at which planted feet don't skate:
  `action.timeScale = actorSpeed / speed_X`; e.g. a ghoul moving at 5 m/s plays Run at 1.43×), `hover` (imp: pelvis
  hover height), `burrows` (worm flag).
- Locomotion: every Walk/Run is regenerated by `Animator.plant_feet` from the authored FK cycle (phase, stride, upper
  body kept): stance feet move backward at exactly `speed_X` and roll heel → toe (duty 0.6 walk / 0.4 run), swing feet
  arc forward and land heel first, legs are solved with 2-bone IK, the pelvis is pinned so the stance foot touches
  y = 0 (runs get a short flight phase: lowest point ≤ 0.25 m, a foot is down ≥ 80 % of the frames). Measured slip:
  1–7 % of `speed_X`.
- Every one-shot clip (Attack*, Cast, Summon, Hit, Swell) starts and ends in the Idle's first-frame pose (residual
  ≤ 0.36 on the audit's scale: metres + (1−|q·q'|)·100; harrowgast 1.4 because its Idle starts with a crow mid-peck),
  so cross-fades never pop; the Silt Abbot's lantern swing settles onto the Idle's chain angle.
- Joint sets. Bipeds (ghouls, knight, archer, wardens, skeleton, bloater w/o hands, golem, mini-bosses):
  `pelvis > spine > chest > neck > head (> jaw)`, `chest > upperarm_L/R > forearm_L/R > hand_L/R`,
  `pelvis > thigh_L/R > shin_L/R` (feet rigid with the shins). Extras: knight `tabard_F`; archer `arrow` (under
  `hand_R`); bloater `belly_F` (under `spine`); harrowgast `robe_F`, `robe_B`, `crow_L`, `crow_R`; siltAbbot
  `chain` (under `hand_R`, lantern included). Imp: `pelvis > chest > head`, `chest > upperarm/forearm_L/R`,
  `chest > wing_L/R > wingtip_L/R`, `pelvis > thigh_L/R`, `pelvis > tail_1`. Burrower: `base > spine_1 … spine_7 >
  head > jaw_1..jaw_3` (`base` sits at the hole; at rest the maw hangs ~2.3 m in front of the root, 2.1–2.3 m up).
- Budgets: regular monsters and allies ≤ 18 parts, 2 materials, ≤ 2.5k tris (all comply). Mini-bosses are allowed
  ≤ 24 parts / 2 materials / 6k tris; all three stay ≤ 22 parts and ≤ 2.3k tris, so they work in the instanced
  monster renderer as well as with a plain `AnimationMixer`.
- Special clips: `Swell` (bloater, 1.0 s wobble + balloon, burst at the end → explode the monster);
  `Burrow` (worm curls over and sinks, fully below y = 0 at the end → untargetable), `Emerge` (starts fully below
  y = 0, erupts and bites; impact = bite); `Rise` (allies claw/haul themselves out of the ground; start fully
  below, end in the Idle pose); `Block` (warden braced loop, shield raised to the eyes); `Summon` (mini-bosses:
  impact = moment the summoned creatures should appear).

| id | name — notes | h / r (m) | parts / tris | glow | clips (s; * = loop) | impact (s) · reach (m) | speed (m/s) |
|---|---|---|---|---|---|---|---|
| `ghoul` | **Ash-ghoul** — fast swarm melee | 1.5 / 0.4 | 16 / 1152 | `#ff7414` | Idle* 1.6, Run* 0.667, Attack 0.8, Attack2 1.0, Hit 0.4, Death 1.4 | Attack 0.4 · 0.96; Attack2 0.567 · 1.65 | Run 3.49 |
| `ghoulDrowned` | **Drowned ghoul** — variant of `ghoul`: bloated, teal, waterlogged belly, seaweed, barnacles; Idle/Run 15% slower | 1.5 / 0.4 | 16 / 1498 | `#58ffc8` | Idle* 1.833, Run* 0.767, Attack 0.8, Attack2 1.0, Hit 0.4, Death 1.4 | Attack 0.4 · 0.96; Attack2 0.567 · 1.65 | Run 3.01 |
| `ghoulCharred` | **Charred ghoul** — variant of `ghoul`: black skin, glowing ember cracks | 1.5 / 0.4 | 18 / 1292 | `#ff5a12` | Idle* 1.6, Run* 0.667, Attack 0.8, Attack2 1.0, Hit 0.4, Death 1.4 | Attack 0.4 · 0.96; Attack2 0.567 · 1.65 | Run 3.49 |
| `knight` | **Hollowsworn Knight** — slow armoured brute; greatsword is part of `hand_R_geo`; `tabard_F` flutters | 2.2 / 0.6 | 15 / 1806 | `#8fe9ff` | Idle* 2.0, Walk* 1.2, Attack 1.6, Attack2 1.4, Hit 0.5, Death 1.867 | Attack 0.9 · 2.2; Attack2 0.8 · 1.83 | Walk 1.24 |
| `knightMolten` | **Molten Hollowsworn** — variant of `knight`: blackened plate, magma seams, glowing blade runes | 2.2 / 0.6 | 18 / 2012 | `#ff6410` | Idle* 2.0, Walk* 1.2, Attack 1.6, Attack2 1.4, Hit 0.5, Death 1.867 | Attack 0.9 · 2.2; Attack2 0.8 · 1.83 | Walk 1.24 |
| `archer` | **Bone Archer** — ranged; bow in `hand_L`; nocked arrow = joint `arrow` (scale track) | 1.85 / 0.4 | 17 / 2236 | `#ff3a1a` | Idle* 1.6, Walk* 1.067, Attack 1.4, Hit 0.4, Death 1.333 | Attack 1.0 · 0.87 | Walk 1.30 |
| `imp` | **Cinder Imp** — flying caster; rest pose already hovers (pelvis 1.4 m); furnace chest (glowing grate slits + ember core), flame glow in the right palm | 2.25 / 0.45 | 18 / 978 | `#ff9a1a` | Idle* 1.067, Fly* 0.8, Cast 1.0, Hit 0.4, Death 1.333 | Cast 0.6 | hover 1.4 m |
| `shieldbearer` | **Tomb Warden** — tower shield on `forearm_L` (rest forearm points forward), flanged mace | 1.95 / 0.65 | 13 / 1666 | `#d8ff5c` | Idle* 2.0, Walk* 1.2, Block* 1.0, Attack 1.2, Hit 0.5, Death 1.6 | Attack 0.667 · 1.66 | Walk 0.89 |
| `shieldbearerObsidian` | **Obsidian Warden** — variant of `shieldbearer`: obsidian plate, molten shield rim | 1.95 / 0.65 | 16 / 1804 | `#ff6a1a` | Idle* 2.0, Walk* 1.2, Block* 1.0, Attack 1.2, Hit 0.5, Death 1.6 | Attack 0.667 · 1.66 | Walk 0.89 |
| `bloater` | **Bloated Corpse** — exploder; `belly_F` lobe sloshes and swells (scale track) | 2.0 / 0.8 | 16 / 1786 | `#8cff1a` | Idle* 2.0, Walk* 1.333, Swell 1.0, Hit 0.4, Death 1.333 | Swell 1.0 | Walk 0.58 |
| `burrower` | **Ashmaw Burrower** — worm rising from its hole at the root | 3.0 / 1.0 | 13 / 1212 | `#ff7020` | Idle* 2.4, Attack 1.4, Burrow 1.333, Emerge 1.4, Hit 0.4, Death 1.8 | Attack 0.867 · 2.73; Emerge 0.867 · 2.66 | — |
| `burrowerMagma` | **Magma Burrower** — variant of `burrower`: obsidian plates, magma seams | 3.0 / 1.0 | 16 / 1296 | `#ff5a10` | Idle* 2.4, Attack 1.4, Burrow 1.333, Emerge 1.4, Hit 0.4, Death 1.8 | Attack 0.867 · 2.73; Emerge 0.867 · 2.66 | — |
| `skeleton` | **Bonewalker (ally)** — Gravecaller minion: rusty sword + buckler, iron half-helm with nasal and cheek guards | 1.85 / 0.4 | 16 / 2268 | `#4dff7a` | Idle* 1.333, Run* 0.6, Attack 0.8, Hit 0.4, Death 1.2, Rise 1.5 | Attack 0.433 · 1.27 | Run 4.82 |
| `golem` | **Barrow Golem (ally)** — Gravecaller golem: gravestones, bones, sinew, soul-core | 3.0 / 1.0 | 16 / 1842 | `#3dff7a` | Idle* 2.0, Walk* 1.6, Attack 1.6, Hit 0.5, Death 1.8, Rise 2.0 | Attack 0.933 · 2.26 | Walk 0.77 |
| `harrowgast` | **Harrowgast, the Field-Reaper** — Grey Fields mini-boss; scythe in `hand_R` (haft up); jack-o-lantern face, smouldering hatband and coat tears; `crow_L`/`crow_R` leave on Cast | 3.2 / 1.0 | 20 / 1922 | `#ffa020` | Idle* 2.4, Walk* 1.467, Attack 1.8, Attack2 1.8, Cast 2.0, Summon 2.0, Hit 0.5, Death 2.0 | Attack 1.067 · 2.62; Attack2 1.033 · 3.57; Cast 1.133; Summon 1.2 | Walk 1.59 |
| `siltAbbot` | **The Silt Abbot** — Catacombs mini-boss; chained lantern = joint `chain` under `hand_R` (pendulum-simulated) | 2.6 / 0.9 | 15 / 1656 | `#2dff8f` | Idle* 2.133, Walk* 1.6, Attack 1.8, Cast 1.8, Summon 2.0, Hit 0.5, Death 2.0 | Attack 1.067 · 1.78; Cast 0.8; Summon 1.267 | Walk 0.91 |
| `slagjaw` | **Slagjaw, the Furnace Brute** — Hollow mini-boss; `jaw` gapes for the spit; furnace-grate belly, slag-plated hump with magma seams and two glowing vents | 3.4 / 1.3 | 22 / 2214 | `#ff6a10` | Idle* 2.0, Walk* 1.467, Attack 1.8, Attack2 1.8, Cast 1.6, Hit 0.5, Death 2.0 | Attack 1.067 · 2.38; Attack2 1.2 · 2.86; Cast 0.933 | Walk 0.85 |

## Bosses & NPCs
_(owner: boss/NPC artist — tools/blender/bosses/)_

Build (deterministic, byte-identical re-runs, ~20 s for all 11): `tools/blender/bosses/build_all.sh`
(or one: `Blender -b -P tools/blender/bosses/build_<bellwarden|mother|varkhul|npcs>.py [-- npcSmith …]`).
Sources: `rigkit.py` (vertex-coloured low-poly primitives incl. jagged glowing `crack`s, joint/part model, key-pose
clips with eases, per-frame leg IK, FABRIK chains, offline pose `aim` solver, ground guards, final stateless
`floor_clamp`s with a feathered pre-pass (no single-frame pops), exact loop-seam closing, baking to object actions +
NLA → glTF),
`humanoid.py` (NPC skeleton, body/clothing builders, shared Idle/Walk/Talk/Wave/Cower/Run generators),
one script per boss, `build_npcs.py` for the eight townsfolk.
Verify: `cd tools && node test/boss-preview.mjs [ids|--bosses|--npcs] [--check-only] [--clips A,B --times 8]` — loads
every GLB in real Chrome with `THREE.AnimationMixer` and checks: single root named = id, valid unique joint names, no
skins, parts/tris/materials budget, vertex colours, extras `height`/`radius`/`impact_*` (inside the clip), exact clip
names, toes on +Z (facing), loops seamless, no >100°/frame rotation pops, Death ends lying (end height ≤ 55 % of rest),
lowest part per sample (ground contact). Writes `tools/test/out/bosses/<id>_check.json`, `<id>_hero.png` (4 angles +
in-game camera yaw45/pitch52/fov30 + moody close-ups), `<id>_sheet<N>.png` (rows = clips, columns = times, the
impact frame is snapped in and marked red), `npc_lineup*.png`; copies of all PNGs go to `tools/blender/previews/bosses/`.
Game-look review (the game's post chain: bloom 0.7/0.5/0.85 → grading → ACES OutputPass, area-like light, iso camera
yaw 45 / pitch 52 / 22 m / fov 30, `hero_ironclad.glb` for scale): `node test/boss-preview.mjs <id> --game [--area
belltower|cistern|throne|town] [--cells "Idle@0.3,Slam@0.44"] [--tag x]` → `<id>_game[_x].png`; all NPCs in one game
frame: `--game-lineup` → `npc_game_lineup.png`. Look-dev overrides: `--glowk`, `--glowhex`, `--metal`, `--rough`.

**Conventions (all ids below)**
- `assets/models/rigs/<id>.glb`: one scene root node named exactly the id at the origin (static: never animated —
  safe to position/rotate it from the game). Feet on y = 0, faces **+Z in three**, metres.
- Joints (snake_case, `_L`/`_R`) have identity rest rotation and their origin at the pivot. **Each joint node carries its
  own rigid part directly** (a `Mesh`, or a `Group` with one child `Mesh` per material when the part mixes
  `Body`/`Metal`/`Glow`); "parts" = joint nodes with geometry. No skinning, no armature.
- Materials (≤ 3, single-sided, `COLOR_0` vertex colours, no textures): `Body` (rough), `Metal` (vertex-coloured,
  glossy: iron, bronze, obsidian, mail, brass; metallic ≤ 0.5 on the bosses because the game has no environment map —
  fully metallic surfaces render black), `Glow` (emissive, colour per id below, emissive strength 2.4–3.0: strong enough
  to bloom, low enough that the hue survives ACES — the old 5–6 rendered as white blobs).
- Animation: one glTF animation per clip, exact names, sampled 30 fps. **Every clip has a rotation track for every joint**;
  translation tracks only on `pelvis` (bob / crouch / leap height / rise & submerge). No root motion: the game moves
  the actor. Loops (first frame = last): `Idle`, `Walk`, `Run`, NPC `Talk`/`Wave`/`Cower`/`Work`. One-shots start and
  end in (or blend cleanly into) the Idle pose — except `Intro` (starts in its own dormant pose, ground-safe from frame
  0 so it can be held before the fight), `Death` (ends lying:
  keep the last frame as the corpse), Mother `Submerge` (ends hidden under the water) / `Emerge` (starts hidden).
  Play one-shots with `LoopOnce` + `clampWhenFinished`; crossfade 0.15–0.3 s.
- Anticipation runs from 0 to `impact_<Clip>`: use it as the telegraph delay (the wind-ups are long and readable).
- Ground contact: final floor clamps keep held weapons, chains, capes and tails above y = 0 in every clip. Known,
  intended exceptions: the Mother's submerged body; the Bell Warden's robe skirt pooling into the floor while he kneels /
  lies in `Death` (≤ 0.56 m) and the back flap in the `Slam` wind-up (≤ 0.21 m); Varkhul's knee spikes for ~3 frames of
  the `Death` slam (≤ 0.62 m). NPC skirts stay above the floor (≤ 0.02 m).
- Root extras (glTF extras → `userData` of the root): `height` (m, top of the model incl. horns/candles/props held
  up; NPCs: top of the head), `radius` (collision), `impact_<Clip>` (s),
  `impacts_<Clip>` (all hit times of multi-hit clips), `hit_<Clip>` = `[x, z]` model-space point (three axes, metres,
  facing +Z) where the strike lands at the impact frame (rotate by the actor yaw, add the actor position → telegraph
  centre), `hits_<Clip>` (flat `[x1,z1,x2,z2]`), `reach_<Clip>` (m, |hit|), `speed_Walk` / `speed_Run` (m/s at which
  planted feet do not skate: `action.timeScale = actorSpeed / speed_Walk`), plus per-boss extras listed below.

| id | name — what it is | h / r (m) | parts / tris | glow | clips (s; * = loop) | impact (s) · hit [x, z] (m) |
|---|---|---|---|---|---|---|
| `bellWarden` | **The Bell Warden** — 6 m hunched undead bell ringer: wine-red tattered robe with a pale Ember-Order stole, ribcage with a spectral heart, bell-shaped iron cage helm (skull + cyan eyes, jaw; head ×1.15 so it reads at 22 m), wax candles with teardrop ghost flames on the hump, iron-shod dark-oak maul in `hand_R` (flared iron striking caps, straps, bronze band — no glow), cracked bronze bell (glowing crack) on a 4 m chain from `hand_L` | 6.8 / 2.2 | 25 / 10.0k | `#58d2ff` (2.6) | Intro 6.0, Idle* 4.0, Walk* 2.0, Slam 2.7, Sweep 3.3, Toll 3.6, Summon 4.0, BellSwing 4.6, Roar 3.0, Hit 0.8, Death 4.2 | Intro 4.7 · [−0.63, 4.51]; Slam 1.2 · [−0.65, 4.46]; Sweep 1.25 · [0.55, 5.39]; Toll 1.78 · [0.07, 4.12]; Summon 1.75; BellSwing 1.3 & 2.78 · [1.82, 3.41] & [2.31, 7.2]; Roar 0.95; Death 2.9 |
| `motherDrowned` | **Mother of the Drowned** — bloated drowned torso (grey-green mottled flesh, dark algae-stained back, pale belly, violet bruises, dark veins) rising from the cistern (body base below y = 0), serpentine neck, lamprey head whose round maw opens in 3 thick fleshy petals (skin outside, red flesh inside, pink rim) around rings of teeth and a small green throat glow, emaciated webbed arms, 6 smooth tapering tentacles (dark dorsal, pale ventral with two rows of suckers, a bioluminescent spot per segment, curled tips; front/side 5 joints, back 4), green pustules & gill pores; ~15 m tentacle span | 7.6 / 3.2 | 40 / 10.3k | `#62ff3e` (2.6) | Intro 6.0, Idle* 4.0, TentacleSlam 2.9, Pull 3.8, Spit 2.3, Submerge 2.6, Emerge 2.2, Roar 3.2, Hit 0.8, Death 4.6 | Intro 4.35 (roar); TentacleSlam 1.3 & 1.55 · tips [1.9, 8.02] & [−1.9, 7.87]; Pull 1.0 (→ `pull_end` 2.8); Spit 1.05 · [0, 5.86]; Submerge 1.45 (head under); Emerge 0.85 (breaks surface); Roar 1.0; Death 3.3 |
| `varkhul` | **Varkhul, the Ash King** — 7 m horned demon lord: ash-charcoal hide (cooled magma, ember-warm patches) split by jagged branching molten cracks, obsidian plates (violet sheen) over a molten core (glowing seams), burning crown of horns + two great horns, glowing eyes/maw, spiked pauldrons, great cleaver with a molten edge & runes in `hand_R`, cape of broad overlapping smoke-cloth panels with ragged ember hems, bladed tail, digitigrade legs on cloven hooves | 8.2 / 2.6 | 25 / 7.3k | `#ff5c14` (3.0) | Intro 6.2, Idle* 4.0, Walk* 1.8, Cleave 2.5, Breath 3.8, Cast 3.0, Leap 3.0, Stomp 2.2, Roar 3.2, Hit 0.8, Death 5.0 | Intro 4.3; Cleave 1.15 · [1.11, 4.26]; Breath 1.15 (→ `breath_end` 2.65) · maw [−0.58, 1.54]; Cast 1.5; Leap 1.75 · [−0.67, 4.41] (`leap_takeoff` 0.75); Stomp 0.95 · [−0.91, 0.43]; Roar 1.0; Death 3.4 |
| `npcSmith` | **Aldric Venn**, blacksmith — burly, bald, ginger beard, leather apron (`apron` joint follows the stepping thigh), rolled sleeves, hammer in `hand_R` | 1.8 / 0.45 | 17 / 2.1k | — | Idle* 4.4, Walk* 1.2, Talk* 3.4, Wave* 2.0, Cower* 2.0, Work* 1.3 (hammering on an anvil ~0.8 m high, ~0.6 m in front) | Work 0.86 (hammer strikes: clang) |
| `npcMerchant` | **Mirela Sorn**, merchant & gambler — rust headscarf, gold hoops & bangles, plum shawl with gold trim, teal dress, six belt pouches, brass lantern swinging at the right hip (`lantern` joint); long skirt split: front panel `skirt_front` follows the leading thigh | 1.68 / 0.4 | 18 / 2.6k | `#ffb04a` (2.4) | Idle* 4.0, Walk* 1.067, Talk* 3.0, Wave* 2.0, Cower* 2.0, Work* 3.2 (counting coins, wary glance) | — |
| `npcHealer` | **Sister Oda**, healer — grey habit, grey veil with white coif and wimple, scapular, rope belt, herb satchel, glowing ember pendant, stone mortar (left hand) and pestle (right); habit front panel + scapular on `skirt_front` | 1.66 / 0.4 | 17 / 2.4k | `#ffb04a` (2.4) | Idle* 4.6, Walk* 1.133, Talk* 3.6, Wave* 2.0, Cower* 2.0, Work* 2.4 (grinding herbs) | — |
| `npcCaptain` | **Captain Bram Holt**, gate warden — worn mail, red tabard with the ember emblem, dark cloak (`cloak` joint, hangs under gravity: counter-rotates the torso pitch), grey hair & moustache, scar, 2.35 m spear in `hand_R` (butt on the ground) | 1.82 / 0.42 | 17 / 2.2k | — | Idle* 4.4, Walk* 1.133, Talk* 3.4, Wave* 2.0 (left hand), Cower* 2.0, Work* 4.8 (leaning on the planted spear, scanning the road) | — |
| `npcVillagerMan` | **Tobin**, farmer (Wren's father) — flat cap, olive vest, rolled sleeves, neckerchief, stubble; worried idle | 1.74 / 0.38 | 16 / 2.1k | — | Idle* 4.2, Walk* 1.067, Talk* 3.0, Wave* 2.0, Cower* 2.0 | — |
| `npcElder` | **Old Hesk**, rambling elder — hunched, long white beard, bushy brows, long coat (front panel on `skirt_front`), cane with an ember charm in `hand_R` | 1.62 / 0.36 | 17 / 2.0k | `#ffb04a` (2.4) | Idle* 5.0, Walk* 1.4, Talk* 3.6, Wave* 2.0 (left hand), Cower* 2.0 | — |
| `npcChild` | **Lys**, village child (~1.2 m) — messy hair, patched mustard tunic, wooden toy sword | 1.2 / 0.28 | 16 / 1.9k | — | Idle* 3.0, Walk* 0.8, Talk* 2.6, Wave* 2.0 (left hand), Cower* 2.0 | — |
| `npcWren` | **Wren** (~1.3 m, Tobin's daughter, side quest) — auburn hair & braid, red scarf with trailing tails (`scarf` joint), blue-grey dress, satchel | 1.3 / 0.3 | 17 / 2.1k | — | Idle* 3.4, Walk* 0.867, Talk* 2.8, Wave* 2.0, Cower* 2.0, **Run*** 0.567 (runs home to Emberwatch) | — |

Speeds (`speed_Walk`, m/s): bellWarden 1.5 · varkhul 1.89 · smith 1.08 · merchant 1.08 · healer 0.97 · captain 1.28 ·
villager 1.31 · elder 0.61 · child 1.06 · wren 1.04 (`speed_Run` 3.09).

**Joints**
- Bosses/NPC bipeds: `pelvis > spine > chest > (neck >) head (> jaw)`, `chest > upperarm_L/R > forearm_L/R > hand_L/R`,
  `pelvis > thigh_L/R > shin_L/R > foot_L/R`. Bell Warden extras: `robe_front`, `robe_back` (flaps follow the thighs),
  `hand_L > chain_1 > chain_2 > chain_3 > chain_4 > bell`. Varkhul extras: `cape_1_L/R > cape_2_L/R` (under `chest`),
  `pelvis > tail_1 > tail_2 > tail_3`; his `foot_*` is the metatarsal + cloven hoof (pivot = hock).
- Mother: `pelvis` (submerged body base, carries rise/submerge translation) `> spine > chest > neck > head >
  lip_top / lip_L / lip_R`; `chest > upperarm_L/R > forearm_L/R` (forearm includes the webbed hand);
  tentacles `tent_<front|side|back>_<1..5>_<L|R>` (front under `chest`, side under `spine`, back 1..4 under `pelvis`).
- NPC props live in the hand part (hammer, mortar/pestle, spear, cane, toy sword). Extra NPC joints: smith `apron`,
  merchant `lantern`, captain `cloak`, wren `scarf` (secondary motion, children of `pelvis`/`chest`); merchant, healer
  and elder `skirt_front` (child of `pelvis`, pivot at hip height: the front half of the long skirt/coat follows the
  most-flexed thigh, soft-capped at 48°, so walking/cowering legs never poke through; the back half stays on `pelvis`).
  NPC part budget used: ≤ 20 parts, ≤ 3k tris (all ≤ 18 / 2.6k).

**Boss notes for gameplay/VFX**
- Bell Warden: in Idle/Walk the bell lies on its side ~3.6 m behind-left (dragged on Walk). `Slam`: overhead maul
  strike (circle at `hit_Slam`). `Sweep`: the bell is whipped across the front left→right at ~1 m height (wide cone,
  centred on `hit_Sweep`), lands on his right and is dragged back. `Toll`: yanks the bell upright 4.1 m in front
  (0.2–1.0 s), maul strikes its crown at 1.78 s (stun ring origin = `hit_Toll`), bell tipped and dragged back.
  `Summon`: lifts the bell high on its chain, it swings and tolls (spawn ghouls at 1.75 s). `BellSwing` (phase 2):
  low horizontal arc through the front (1.3 s), then up over his head and down in a vertical crash (2.78 s, ~7 m out).
  `Roar`: phase transition (rears up, maul raised, jaw wide). To "drop" the bell, reparent `chain_1` to the scene
  keeping its world matrix. `Death`: kneels, topples face-down; the maul rests on the floor the whole way down
  (pivoting at the wrist) and lies flat beside his head at the end; the bell stays on top of the floor.
- Mother: water surface at y = 0 — everything below is the submerged body (draw the water over it). `Submerge` ends
  with the whole model ≥ 0.5 m below y = 0 (`submerged_depth` −8.6 m pelvis offset); teleport, then `Emerge`.
  `TentacleSlam`: the front tentacles rear up and slam flat along two lines from her front sides to the `hits`
  points (left at 1.3 s, right at 1.55 s). `Pull`: maw flares, she inhales from `impact_Pull` to `pull_end`
  (pull the player toward her), tentacles sweep inward. `Spit`: rears back, lunges, bile released at 1.05 s from the
  maw (`hit_Spit` ≈ maw position). `Death`: shudders, collapses forward onto the water, tentacles limp.
- Varkhul: `Cleave` horizontal right→left cone (impact = blade crossing his front). `Breath`: inhale 0–1.0 s (chest
  swells), fire from the maw from `impact_Breath` to `breath_end`, sweeping right→left (head yaw −38°→+38°).
  `Cast`: left hand raised to the sky, hurled down at 1.5 s (meteors / imp summon). `Leap`: crouch, take off at
  `leap_takeoff` (move the actor toward the target until `impact_Leap`), apex 3.6 m, cleaver smashes down on landing.
  `Stomp`: right hoof raised and stamped at 0.95 s (ring around `hit_Stomp`). `Roar`: arms wide, head back (phase
  changes: floor breaks / lava rises). `Death`: staggers, kneels, collapses face-down with legs splayed, cleaver flat
  on the floor beside him (the knee spikes graze the floor for ~0.1 s at the 3.4 s slam).

## Environment: town / fields / props
_(owner: environment artist A — tools/blender/env_a/)_

Build (deterministic, ~15 s, byte-identical re-runs): `/Applications/Blender.app/Contents/MacOS/Blender -b
--factory-startup -P tools/blender/env_a/build.py -- [town,fields,props]` (default all three). Sources:
`envlib.py` (geometry, weathering, export), `common.py` (masonry/timber/roof/prop builders), `kit_town.py`,
`kit_fields.py` + `fields_gothic.py` (chapel, mausoleum, crypt, graveyard walls), `kit_props.py`; `glb_slim.py`
post-processes each GLB (drops unused UVs on Body, COLOR_0 as normalized ushort). Per-piece manifests (tris, size,
footprint, anchors, children, budget): `tools/blender/env_a/manifest_<kit>.json` (dev only); the tables below are
generated by `python3 tools/blender/env_a/gen_docs.py`. Previews in `tools/blender/previews/env_a/`: Blender EEVEE
dioramas `diorama_town.png`, `diorama_town_close.png` (gameplay distance), `diorama_graveyard.png`,
`diorama_graveyard_close.png`, `diorama_farm.png` (`Blender -b -P tools/blender/env_a/diorama.py -- [town|graveyard|farm]`);
three.js contact sheets with footprints drawn in red (`cd tools && node blender/env_a/sheet.mjs <glb> --nodes a,b+c
[--together] [--explode] [--mood]`), plus `tools/test/out/assets/env_<kit>_pieces.png` (view-asset.mjs).
In-game review shots (the REAL Grey Fields lighting/fog/grading, gameplay camera, pieces at true scale; `--pose alt`
flips every hinged child to its other state): `cd tools && node blender/env_a/ingame_shot.mjs --ids a,b,c+d
[--spacing 3] [--cols 4] [--dist 22] [--pose alt] --out name` → `previews/env_a/ingame_<name>.png`.

**Conventions (env_town / env_fields / env_props)**
- One top-level node per piece, named exactly by id, translation 0 / identity rotation (fragments excepted, see below).
  A piece with Glow faces loads as a Group of two meshes (Body + Glow primitives), otherwise as a single Mesh: clone
  the node and set position/rotation. Metres, glTF Y-up. The front of every piece faces **+Z in three** (−Y in
  Blender), i.e. yaw 0 = front toward +Z like actors; the iso camera sees the +Z/+X faces.
- Pivot: base centre on the ground (y = 0) unless noted. Documented exceptions: **chapel_nave / chapel_tower /
  chapel_apse share one origin** (chapel centre) - place all three at the same transform; the tower (door, road side)
  sits at z = +8, the nave spans z −7..+4.8, the apse z −7..−11.5 (whole chapel ≈ 22.7 m along Z, 11.6 m wide, spire
  cross at y ≈ 28). `torch_wall` pivots at its wall-mount point (back plate centre: put it on a wall face at ~2 m);
  `shrine_crystal` pivots at its lower tip (place it at `shrine_base` anchor `crystal`, free to bob/spin).
- Grid: town walls / palisades / fences are **4 m segments** along X centred on the origin (x −2..2) and tile end to
  end; `town_gate` is 8 m (replaces two segments, walls attach at x = ±4); `town_wall_corner` / `town_wall_tower` /
  `palisade_corner` sit on the grid point where segments meet and cover the joints. Graveyard pieces use **2 m**
  segments (`graveyard_wall`, `iron_fence`; `graveyard_gate` is 4 m with posts at x = ±1.6). `town_wall_straight`
  front (+Z) = town side (low inner lip), crenellations on the back (−Z) side.
- Materials: `Body` (vertex colours COLOR_0, roughness 0.88, single-sided, MeshStandardMaterial) and `Glow`
  (emissive, KHR_materials_emissive_strength 3.0). Glow hues come from a 4×4-cell palette texture (`glow_palette`,
  nearest filtering) selected by UV, so ONE Glow material carries all glow colours: ember coals, warm windows
  (`window`, `window_dim`), flame/lantern, cold-blue `rune` (waypoint), faint teal `chapel` windows, sickly green
  `cursed` (cursed chest), ember-gold `portal` runes, neutral `white/grey/dim/faint` (shrine). To retint something
  (e.g. `shrine_crystal` per shrine type): clone its Glow material and set `emissive` (and `color`) - the neutral
  cells are white/grey so the tint shows through.
- Budgets: ≤ 1.5k tris per piece; big structures (houses, forge, healer hut, merchant stall, farmhouse ruins,
  mausoleum, crypt) ≤ 3k, `town_gate` ≤ 5k, `chapel_nave` / `chapel_tower` ≤ 6k, `chapel_apse` ≤ 4k (see table;
  tri counts = every triangle in the exported primitives; zero-area slivers are removed at build time). Style:
  chunky bevelled low-poly, vertex-colour weathering (noise mottling, soft soot streaks, ground grime in the lowest
  0.9 m, ash dust on upward faces), never pure black. Value range is tuned for the game's dark grading: albedos stay
  mid-tone (structural wood ≥ 0.29 sRGB, earth mounds without ground grime, chapel = pale limestone) and the
  breakables use lighter "readable" woods/clay with contrasting light-iron hoops, dark crate frames and pale painted
  urn bands so they pop against the ground at 22 m.
- glTF extras (three: `userData`) on every top-level piece, all in piece-local three coordinates (they rotate with
  the piece): `kit`, `size` [w, h, d], **`footprint`** = `'none'` | `{type:'box', w, d[, x, z, rot]}` |
  `{type:'circle', r[, x, z]}` | `{type:'multi', parts:[box|circle, …]}` - `w` along local X, `d` along local Z,
  optional centre offset `x`/`z` and yaw `rot` (radians); rasterise into the nav grid. Optional: `anchors`
  {name: [x, y, z]} (door, npc, open, fire, flame, light_N, torch_L/R, smoke, entry, activate, crystal, center,
  inside, cage; `open` on chests = ground spot in front of the chest where the player stands to open it), `lights` [{p, color, intensity, distance, flicker, anchor}] (same schema/scale as env B),
  `trigger` {type:'box', x, z, w, d} + `entry` [x, y, z] on area/level transitions (`chapel_tower` = belltower
  entrance, `chapel_stairs_down` = catacombs, `crypt_entrance`, `stairs_down_marker`, `stairs_up_marker`),
  `blocked_while_closed` (footprint of the opening to block while a hinged door/gate is closed), `locked_by_child`
  (`chapel_stairs_down`: its grate child is the lock), `portal_radius` (`portal_ring` swirl disc radius at anchor
  `center`), `destructible` + `fragments` (count).
- Movable sub-parts are child nodes pivoted at the hinge; rotation 0 = closed unless noted. Chest lids
  (`stash_chest_lid`, `chest_normal_lid`, `chest_ornate_lid`, `chest_cursed_lid`): hinge on the back top edge,
  open by rotating about local X to ≈ −1.9 rad. `town_gate_door_L/_R`: hinged at x = ∓1.98, default yaw ±100° = open
  (rotation.y = 0 closes). `graveyard_gate_leaf_L/_R`: hinged at x = ∓1.2, default yaw ∓35° (ajar). `door_wood_leaf`:
  hinge at x = −0.8, closed at 0, open ±1.6 rad about Y. `chapel_stairs_down_grate`: hinge on the back edge,
  0 = closed/locked, open ≈ −1.9 rad about X. `lever_handle`: pivot in the slot, default −0.6 rad about X (off),
  +0.6 = on.
- **Destructibles** (`barrel`, `crate`, `urn_a`, `urn_b`, `bone_pile`, `fence_wood`): on break hide the piece and
  spawn every `<id>_frag_<n>` with the same transform: fragment mesh origin = fragment centroid, **node translation
  = rest offset in the piece frame** (also `extras.rest`), so `frag.position = piece.localToWorld(rest)`; then give
  them impulses. Fragments are top-level nodes with `extras.fragment_of` = parent id.
- Area notes: Emberwatch = 4 m stone walls + `town_wall_tower` corners + `town_gate` (north) + palisade on the far
  side; centre `campfire` (anchor `fire` for the runtime flames), `stash_chest`, `waypoint_stone` (shared by all
  areas), `forge`+`anvil`+`weapon_rack` (blacksmith, anchor `npc` in front of the hearth; the hearth's coal bed and
  glowing fire mouth face the camera, the roof only covers the rear half - put the anvil ~1.5 m in front of it),
  `merchant_stall` (anchor `npc`), `healer_hut` (anchor `npc` beside its gabled front porch; green-glowing brew in
  the cauldron as a landmark cue). Grey Fields: chapel at the north end of the road with its door facing the road (+Z), catacomb
  entrance `chapel_stairs_down` beside it, walled graveyard (`graveyard_*`, `iron_fence`, gravestones, `mausoleum`,
  `crypt_entrance`), farm ruins (`farmhouse_ruin_a..c`, haystacks, `scarecrow`, `cart_broken`), dead trees, rocks;
  boundary = `cliff_rock_a/b` + `thorn_wall` (4 m, tiles). Wren's quest farmhouse: `farmhouse_ruin_a` (anchor
  `inside`).
- Runtime (integration pass 1): the Grey Fields places these kits through `src/world/areas/greyfieldsKit.js`
  (`EnvLibrary` / `PropKit.placePiece` in `src/world/props.js`: InstancedMesh per 32 m chunk, footprints → nav grid,
  flames/lights at the `flame` / `light` / `torch_*` anchors; kit light extras are converted ×14 intensity, ×1.4
  distance). Rocks and crags are tinted ×0.6 in the fields. Not placed yet: destructibles, chests, shrines, portal,
  doors/levers, `crypt_entrance`, town-only pieces except `waypoint_stone`, `town_gate`, palisades and `banner_pole`.

<!-- env_a tables: generated by tools/blender/env_a/gen_docs.py -->
**`assets/models/env_town.glb`** (30 top-level nodes, 33959 tris total)

| id | size w×h×d m | tris | footprint | extras | notes |
|---|---|---|---|---|---|
| `town_wall_straight` | 4.01×5.69×1.7 | 1328 | box 4x1.7 |  | 4 m stone curtain wall along X (x -2..2). Front (+Z three) = town side with low inner lip; crenellated parapet on the back (-Z) side. Tiles seamlessly end to end. |
| `town_wall_corner` | 2.3×6×2.3 | 1314 | box 2x2 |  | Square buttress pier for wall junctions/ends. Place at the grid point where two wall segments meet; it covers both wall ends. |
| `town_wall_tower` | 5.31×13×5.31 | 1242 | circle r2.6 | anchors: light; lights: 1; Glow | Round wall tower (r 2.35, 12.6 m to finial) with slate cone roof, lit window and a door on the front (town) side. Place on a wall grid point; covers wall ends. |
| `town_gate` | 8.86×11.3×3.73 | 4440 (4224+216) | multi box 2x2.8@(-3,0) + box 2x2.8@(3,0) | children: `town_gate_door_L`, `town_gate_door_R`; anchors: torch_L, torch_R; lights: 2; blocked_while_closed; Glow | Gatehouse, 8 m along X (replaces two wall segments, attach walls at x=+-4). 4 m wide open arch passage (walkable), raised portcullis, two open gate leaves as hinged children. Towers: flagstone walk, low parapet and stepped slate hip roofs with iron finials (11.3 m). |
| `palisade_straight` | 4×3.35×2.18 | 709 | box 4x0.6 |  | 4 m sharpened-log palisade along X (x -2..2) with binding rails and struts on the front side. |
| `palisade_corner` | 1.67×4.16×1.79 | 647 | circle r0.7 |  | Palisade corner/end post: a thick bound watch post with logs, covers palisade ends. Bleached horned skull nailed on top as a ward. |
| `house_a` | 6.26×6.61×5.6 | 1882 | box 5.9x4.7 | anchors: door, light, smoke; lights: 1; Glow | Small timber-frame cottage 5.6x4.4 m, sagging thatch roof, 3 warm lit windows (Glow), door on the front. Chimney on the right. |
| `house_b` | 7.05×9.86×6.25 | 2588 | box 6.5x5.3 | anchors: door, light, smoke; lights: 1; Glow | Two-storey townhouse 6.2x5.0 m: stone ground floor, jettied timber upper floor, sagging slate roof, lit windows, lantern by the door. |
| `house_c` | 10.63×6.61×5.6 | 2426 | box 10.2x4.9@(0.9,0) | anchors: door, light, smoke; lights: 1; Glow | Long cottage 8x4.6 m with a deeply sagging old thatch roof, a boarded window, two lit windows and an open lean-to woodshed on the right (+X). |
| `forge` | 5.88×7.26×4.6 | 2760 | multi box 2.4x2.3@(0,-1.1) + box 1.3x0.6@(1.9,0.55) + box 1.1x0.8@(-1.8,-0.85) + box 0.9x0.8@(-2.1,0.95) | anchors: fire, npc, smoke; lights: 1; Glow | Open smithy 5.4x4.4 m: stone hearth with a glowing coal bed and a glowing fire mouth on its front, hood + 7 m chimney at the back, lean-to plank roof over the rear half only (so the fire reads from the iso camera), quench trough (front right), bellows, coal heap. Anvil is a separate piece. |
| `anvil` | 1.03×0.95×0.72 | 264 | circle r0.5 |  | Horned anvil on a banded oak stump (~1 m long). |
| `weapon_rack` | 2.49×2.32×0.82 | 486 | box 1.9x0.7 |  | Wooden weapon rack with swords, spears, an axe and a leaning round shield. |
| `merchant_stall` | 4×3.04×2.72 | 1540 | box 3.7x2.3 | anchors: light_1, light_2, npc; lights: 2; Glow | Market stall 3.6x2.2 m: plank counter at the front, striped sagging canopy, goods, crates and two hanging lanterns (Glow). Merchant stands behind the counter (anchor npc). |
| `merchant_cart` | 4.43×2.09×1.86 | 1358 | box 3.6x1.9 | anchors: light; lights: 1; Glow | Two-wheeled covered merchant cart (length along X), canvas hood on hoops, shafts resting on the ground toward -X, goods in the back. |
| `healer_hut` | 5.68×6.62×6.15 | 2298 | multi circle r2.45 + circle r0.5@(1.75,2.65) | anchors: fire, light, npc; lights: 2; Glow | Round healer hut (r 2.3): stone footing, tall wattle walls with timber studs, three-tier thatch with dark drip edges (tight eaves so the walls read from the iso camera), a gabled porch over the front door with a hanging lantern and a herb sign, lit windows front-right, herb bundles, pots and a cauldron with embers by the door (blocked). |
| `campfire` | 2.17×0.48×2.72 | 1161 | circle r0.95 | anchors: fire; lights: 1; Glow | Stone fire ring with crossed charred logs and glowing embers. Flames/light are a runtime effect at anchor "fire". |
| `stash_chest` | 1.6×0.72×1 | 574 (446+128) | box 1.55x0.95 | children: `stash_chest_lid`; anchors: open; Glow | Big iron-bound stash chest of the Ember Order with a glowing ember sigil on the lock. Child "stash_chest_lid" pivots at the back hinge (rotate about local X, negative = open). |
| `waypoint_stone` | 3.8×4.6×3.29 | 1244 | circle r0.8 | anchors: activate, light; lights: 1; Glow | Waypoint: a cleft rune monolith (4.6 m) split down the middle with cold blue rune-light in the gap, glyph columns on its faces, on a two-step hex dais (r 1.9, walkable) with an inlaid rune ring. Shared by all areas. |
| `well` | 2.14×3.05×2.11 | 536 | circle r1 |  | Village well: stone ring with dark water, timber posts, little shingle roof, crank, rope and bucket. |
| `banner_pole` | 1.3×5.8×0.6 | 262 | circle r0.35 |  | Tall banner pole (5.6 m) on a stone footing with Emberwatch's red banner and ochre flame emblem; tattered lower edge. Banner hangs on the front side. |
| `lamp_post` | 0.42×3.25×1 | 232 | circle r0.3 | anchors: light; lights: 1; Glow | Wooden lamp post (3.1 m) with an iron crook arm and a hanging lantern (Glow). Light at anchor. |
| `bench` | 1.81×0.48×0.39 | 124 | box 1.8x0.5 |  | Rough plank bench, 1.8 m. |
| `haycart` | 4×1.79×2.43 | 872 | box 3.4x1.9 |  | Four-wheeled farm wagon (length along X) heaped with hay; pull pole toward -X. |
| `barrels_stack` | 2.2×1.87×1.35 | 880 | box 2.1x1.1 |  | Three barrels in a row with a fourth on top and a small keg; not breakable (use props barrel for destructibles). |
| `sacks` | 1.26×0.95×0.95 | 550 | circle r0.75 |  | Heap of grain and flour sacks. |
| `fence_town` | 4.16×1.31×0.15 | 138 | box 4x0.3 |  | 4 m split-rail wooden fence along X (posts at x=+-2 shared with neighbours). |
| `ground_cobble_patch` | 4.18×0.04×4.77 | 860 | none |  | Irregular ~4x4 m patch of worn cobbles (2-4 cm tall decal-like geometry) for paths and squares: tightly set irregular setts from a jittered grid (thin dark joints), thinning out to scattered stones at the ragged edge so it blends into any ground. Walkable. |
| `woodpile` | 2.02×1.1×1.47 | 512 | multi box 1.9x0.9 + circle r0.3@(0,0.75) |  | Stacked firewood between two stakes, chopping block with axe (front). |
| `notice_board` | 1.84×2.58×0.64 | 188 | box 1.7x0.4 |  | Notice board with a little roof and pinned parchments. |
| `town_wall_stairs` | 4.09×4.56×1.43 | 544 | box 4x1.5@(0,0.09) |  | Stone stair flight rising along X against the town side of a wall (place with its back at the wall front face). Climbs 4.2 m over 4 m: coursed masonry steps with pale worn treads and a dark nosing line per step, a sloped coursed side wall (stringer) on the open front side; decorative. |

**`assets/models/env_fields.glb`** (55 top-level nodes, 42910 tris total)

| id | size w×h×d m | tris | footprint | extras | notes |
|---|---|---|---|---|---|
| `tree_dead_a` | 3.6×7.72×3.43 | 1122 | circle r0.55 |  | Tall gnarled dead oak, ~8.5 m, upward-clawing crown. |
| `tree_dead_b` | 3.63×5.25×3.15 | 1150 | circle r0.5 |  | Twisted leaning dead tree, ~6 m, crown thrown to one side. |
| `tree_dead_c` | 2.4×5.9×2.51 | 408 | circle r0.55 |  | Lightning-split dead trunk, ~5 m, jagged splintered top, a few stubby charred limbs. |
| `tree_dead_d` | 5.8×5.73×5.5 | 1178 | circle r0.5 |  | Weeping dead willow, ~7 m, long drooping limbs. |
| `tree_dead_e` | 2.17×3.84×1.74 | 398 | circle r0.3 |  | Young dead sapling, ~4 m, thin and spindly. |
| `tree_dead_f` | 6.35×7.23×4.68 | 1454 | circle r0.75 | anchors: cage | Huge ancient dead tree, ~9 m, wide crown; an iron gibbet cage hangs from a low limb (+X). |
| `stump_a` | 1.56×0.65×1.66 | 184 | circle r0.5 |  | Sawn dead stump with root flares and pale cut top. |
| `stump_b` | 1.48×1.39×1.47 | 134 | circle r0.45 |  | Snapped stump, 1.3 m, splintered jagged top. |
| `log_fallen` | 4.89×1.19×1.47 | 160 | box 4.6x0.8 |  | Fallen dead trunk lying along X (~5 m) with broken branch stubs. |
| `rock_a` | 0.83×0.59×0.62 | 56 | circle r0.4 |  | Small faceted rock (~0.8 m). |
| `rock_b` | 1.5×0.95×1.22 | 118 | circle r0.65 |  | Medium rock (~1.3 m) with a smaller one leaning on it. |
| `rock_c` | 1.88×0.55×1.18 | 66 | box 1.8x1.2 |  | Flat weathered slab rock 1.8 x 1.2 x 0.5 m. |
| `rock_d` | 0.93×1.97×0.77 | 74 | circle r0.55 |  | Tall standing stone (~1.9 m), leaning slightly. |
| `rock_e` | 2.25×1.13×2.57 | 392 | circle r1.25 |  | Cluster of three rocks with rubble (~2.6 m across). |
| `cliff_rock_a` | 7.29×3.83×4.57 | 708 | box 5.8x3.6 |  | Large boundary rock mass ~6 x 4 x 5 m (impassable). |
| `cliff_rock_b` | 9.12×6.09×5.96 | 890 | box 7.8x4.6 |  | Larger boundary crag ~8 x 5 x 7 m with cap rocks (impassable). |
| `bush_dead_a` | 1.46×1.31×1.65 | 370 | circle r0.5 |  | Dead twiggy bush ~1.4 m wide, 1.2 m tall. |
| `bush_dead_b` | 1.01×0.71×0.85 | 320 | none |  | Low dry scrub ~1 m, walkable. |
| `grass_tuft_a` | 1.15×0.59×1.02 | 88 | none |  | Tuft of dead grey-straw grass (~0.6 m), walkable decoration. |
| `grass_tuft_b` | 1.27×0.87×1.1 | 136 | none |  | Wide low clump of withered grass with seed stalks (~0.9 m). |
| `thorn_wall` | 4.28×2.64×1.85 | 1288 | box 4x1.6 |  | Impassable boundary bramble, 4 m along X, ~2.4 m tall: dense tangle of thorny arching limbs. Tiles end to end. |
| `ruin_wall_a` | 4×2.27×2.06 | 698 | box 4x0.8 |  | Broken field-stone wall, 4 m along X, ragged top 0.6-2.6 m. |
| `ruin_wall_b` | 3.2×3.09×1.67 | 740 | multi box 1.1x0.75@(-1,0) + box 1.1x0.75@(1,0) |  | Ruined wall stub, 3.2 m along X, with a broken arched window/door gap (walkable through the gap). |
| `ruin_corner` | 2.99×1.32×3.01 | 560 | multi box 3x0.7@(0,1.15) + box 0.7x3@(-1.15,0) |  | Ruined L-shaped wall corner: walls along the front (+Z) and left (-X) edges of a 3 x 3 m square, ragged top. |
| `farmhouse_ruin_a` | 6.65×4.66×6.14 | 2920 | multi box 6.4x0.7@(0,-2.3) + box 0.7x5.2@(-3.1,0) + box 0.7x5.2@(3.1,0) + box 1.6x0.7@(-2.4,2.3) + box 2.4x0.7@(2,2.3) + box 1.9x1.7@(1.65,-1) | anchors: inside | Collapsed stone cottage 6.4 x 5 m: one gable end still standing, back wall ragged, front wall mostly fallen with a walkable door gap (x -1.6..0.8), charred rafters, fireplace remnant, rubble inside; a charred thatch heap slumps in the back-right corner (own footprint), fallen beams lie flat or lean on walls. |
| `farmhouse_ruin_b` | 7.68×6.45×5.08 | 2512 | multi box 1.4x1.4@(-3.2,0) + box 2.5x0.5@(-1.55,2.3) + box 2x0.5@(2.5,2.3) + box 6.3x0.5@(0.35,-2.3) + box 0.5x4.6@(3.5,0) + circle r0.45@(0.8,0) (coal bed) | anchors: inside (2.2,0.9 Blender), smoke; Glow | Burned-out timber farmhouse 7 x 4.6 m: tall stone chimney standing, charred posts and beams, scraps of charred wattle-and-daub wall (ragged top, stakes) on a knee-high stone footing (blocks), a scorched floor with blotchy soot / charcoal / grey-ash tones (5-ring disc, enough vertices for the weathering noise), charred plank ends and ash heaps, and a smouldering coal bed ringed by fallen stones (Glow; own footprint, so the hero walks around it). Interior walkable through the front doorway gap (x -0.3..1.5) and beside the chimney (-X end). |
| `farmhouse_ruin_c` | 9.78×5.59×6.3 | 2920 | multi box 0.8x6.2@(-4.5,0) + box 0.8x6.2@(4.5,0) + box 2.6x1.4@(1.6,-1.6) | anchors: inside | Ruined barn 9 x 6 m: two stone gable walls, half the timber roof skeleton standing, a collapsed roof section built from overlapping rows of individual charred shingles on three laths (gaps show the laths, mixed tones, partly ash-covered) with rubble under its raised edge, and a low lumpy heap of rotten hay with loose tufts inside. Open long sides (walkable). |
| `fence_field_broken` | 4.46×1.22×0.82 | 96 | box 4x0.3 |  | Broken field fence, 4 m along X: leaning posts, one rail fallen, gaps. Low enough to read, blocks. |
| `haystack` | 3.68×3.56×3.75 | 402 | circle r1.7 |  | Beehive haystack ~3.4 m wide, 3 m tall: stacked straw layers with overhanging drip skirts, a centre pole and rope bands. |
| `hay_bale` | 1.6×0.89×0.9 | 154 | box 1.3x0.9 |  | Bound hay sheaf lying along X (1.2 m), twine bands, frayed ends. |
| `cart_broken` | 4.61×1.2×2.55 | 506 | box 3x1.9 |  | Abandoned broken cart: tipped on a snapped axle, one wheel lying flat, split side boards, shafts in the dirt. |
| `scarecrow` | 2.23×2.77×0.7 | 458 | circle r0.3 |  | Ragged scarecrow on a cross post (2.7 m): stitched sack face, slouched hat, tattered coat, a crow on the arm. Faces -Y/+Z. |
| `well_ruined` | 2.27×2.01×2.27 | 384 | circle r1 |  | Collapsed old well: broken stone ring, rotten posts, fallen crank beam. |
| `gravestone_a` | 0.81×1×1.83 | 150 | box 0.8x0.4 |  | Round-topped headstone, 1 m, slight lean, worn inscription. |
| `gravestone_b` | 0.65×1.28×0.35 | 196 | box 0.7x0.4 |  | Stone cross headstone, 1.3 m, on a stepped base. |
| `gravestone_c` | 0.6×1.75×0.6 | 86 | box 0.6x0.6 |  | Tall pointed obelisk marker, 1.7 m. |
| `gravestone_d` | 0.94×0.89×2.11 | 110 | box 0.8x0.9 |  | Broken slab leaning hard, top snapped off and lying in front. |
| `gravestone_e` | 1.15×1.05×0.35 | 318 | box 1.2x0.45 |  | Wide tablet headstone with a carved skull and crossed bones, 1 m. |
| `gravestone_f` | 2.1×0.95×1.04 | 562 | box 2.1x1 |  | Chest tomb 2 x 0.9 x 0.8 m with carved side panels and a cracked lid. |
| `grave_mound` | 2.13×1.19×1.29 | 356 | none |  | Fresh-ish earth grave mound 2 x 0.9 m with stones and a spade stuck in it. |
| `grave_cross_a` | 0.89×1.35×1.64 | 98 | circle r0.22 |  | Leaning wooden grave cross, rope-bound, on a low mound. |
| `grave_cross_b` | 0.74×1.5×0.34 | 160 | circle r0.25 |  | Wrought-iron grave cross with a ring and spear-tip ends, on a stone. |
| `signpost` | 1.72×2.77×1.25 | 112 | circle r0.25 |  | Crooked road signpost with three blank arrow boards (carved lines). |
| `road_stones` | 4.21×0.06×4.03 | 248 | none |  | Worn paving stones for the old road, ~4 x 3 m patch (tile along X), walkable. |
| `bones_scatter` | 1.55×0.27×1.42 | 582 | none |  | Scattered old bones: a skull, ribs, long bones and a rusted blade (~2 m), walkable. |
| `wayside_shrine` | 0.67×2.36×0.58 | 226 | circle r0.4 | anchors: light; lights: 1; Glow | Small roadside shrine: post with a tiny gabled niche, a guttering candle (Glow) and offerings. |
| `chapel_nave` | 11.6×13.13×12.25 | 3982 | box 10.6x11.8@(0,-1.1) | Glow | Chapel nave (9 x 11.8 m, walls 7.5 m, ridge 13 m): buttressed walls with 4 lancet windows per side (faint Glow), steep slate roof with a collapsed hole on the +X side. SHARED ORIGIN: place chapel_nave, chapel_tower and chapel_apse at the same transform (chapel centre). |
| `chapel_tower` | 7.5×28.1×8.45 | 4240 | box 7.2x7.2@(0,8) | anchors: door, entry; trigger+entry; Glow | Chapel bell tower (6.4 m square, ~26 m to the cross): clasping buttresses, main pointed-arch double door facing -Y/+Z (the road; anchor "door" = belltower entrance), rose window, open belfry with the great cracked bell visible, slate spire with pinnacles. SHARED ORIGIN with the nave. |
| `chapel_apse` | 10.02×13.8×6.18 | 2044 | box 10.2x5.1@(0,-9.25) | Glow | Polygonal chapel apse (half-decagon r 4.5) with tall lancet windows (faint Glow), buttresses and a faceted slate roof meeting the nave ridge. SHARED ORIGIN with the nave. |
| `chapel_stairs_down` | 3.75×2×4.17 | 1168 (968+200) | multi box 0.6x4@(-1.5,0) + box 0.6x4@(1.5,0) + box 3.6x0.6@(0,-1.7) | children: `chapel_stairs_down_grate`; anchors: entry; trigger+entry; Glow | Catacomb entrance: walled stairwell (3.6 x 4 m) with steps descending into teal gloom (faint Glow). Open toward -Y/+Z (anchor "entry"). Child "chapel_stairs_down_grate" = iron grate covering the shaft, hinged at the back edge; rotation 0 = closed (locked), rotate about local X to ~-1.9 rad to open. |
| `mausoleum` | 4.8×6.53×7.03 | 2080 | box 4.6x6@(0,0.2) | anchors: light; lights: 1; Glow | Small gothic mausoleum 4.2 x 5.6 m: steep stone-slab roof, portico with two columns, carved skull pediment, sealed iron door, flickering candle niches (Glow), urns on the steps. |
| `crypt_entrance` | 6.6×4.2×6.25 | 1052 | multi box 5x3.4@(0,-0.9) + box 0.7x2.4@(-1.65,1.9) + box 0.7x2.4@(1.65,1.9) | anchors: entry; trigger+entry | Crypt entrance sunk into an earthen mound: stone facade with a dark open doorway, flanking walls and steps descending (visual bands). Open toward -Y/+Z; trigger at anchor "entry". |
| `graveyard_wall` | 2.28×1.7×0.62 | 356 | box 2x0.6 |  | Low graveyard wall, 2 m segment along X (x -1..1), 1.3 m with sloped coping and a small post. |
| `graveyard_gate` | 4.2×3.57×1 | 1454 (1002+452) | multi box 0.8x0.8@(-1.6,0) + box 0.8x0.8@(1.6,0) | children: `graveyard_gate_leaf_L`, `graveyard_gate_leaf_R`; blocked_while_closed | Graveyard gate, 4 m along X: two stone pillars with skull finials, wrought-iron arch, 2.4 m opening. Children "graveyard_gate_leaf_L/R" hinged at the pillars; default rotation = ajar (walkable), rotation 0 = closed. |
| `iron_fence` | 2.22×2.1×0.42 | 286 | box 2x0.25 |  | Wrought-iron fence, 2 m segment along X with spear-tipped bars and a stone-capped post at x=-1. |

**`assets/models/env_props.glb`** (57 top-level nodes, 10858 tris total)

| id | size w×h×d m | tris | footprint | extras | notes |
|---|---|---|---|---|---|
| `barrel` | 0.84×0.95×0.8 | 220 | circle r0.42 |  | Breakable barrel (0.95 m). Fragments barrel_frag_1..8: six staves, the lid and a hoop. |
| `barrel_frag_1..8` | ~0.84×0.95×0.8 | 36-96 each | none | rest, fragment_of | stave 1, stave 2, stave 3, stave 4, stave 5, stave 6, lid, middle hoop |
| `crate` | 0.84×0.78×0.84 | 152 | box 0.85x0.85 |  | Breakable plank crate (0.8 m). Fragments crate_frag_1..6: four side panels, lid and floor. |
| `crate_frag_1..6` | ~0.81×0.75×0.78 | 24-36 each | none | rest, fragment_of | front panel, back panel, left panel, right panel, lid, floor |
| `urn_a` | 0.6×0.88×0.6 | 146 | circle r0.32 |  | Tall breakable clay urn (0.9 m) with painted bands. Fragments urn_a_frag_1..6 (shards). |
| `urn_a_frag_1..6` | ~0.44×0.62×0.51 | 60-76 each | none | rest, fragment_of | lower shard, lower shard, lower shard, upper shard, upper shard, upper shard |
| `urn_b` | 0.72×0.7×0.73 | 185 | circle r0.4 |  | Squat breakable burial urn (0.6 m) with a knobbed lid. Fragments urn_b_frag_1..5 (4 shards + lid). |
| `urn_b_frag_1..5` | ~0.56×0.52×0.57 | 88-92 each | none | rest, fragment_of | shard, shard, shard, shard, lid |
| `bone_pile` | 1.28×0.48×1.37 | 1065 | circle r0.5 |  | Breakable heap of old bones and skulls on a low mound of bone dust. Fragments bone_pile_frag_1..6 (each a skull and/or a few bones; the dust mound stays). |
| `bone_pile_frag_1..6` | ~0.58×0.43×0.98 | 88-198 each | none | rest, fragment_of | skull+bone, skull+bone, ribs, bone+bone, skull+bone, bone+bone+bone |
| `fence_wood` | 2.03×1.25×0.21 | 164 | box 2x0.3 |  | Breakable 2 m wooden fence along X (two posts, two plank rails). Fragments fence_wood_frag_1..6. |
| `fence_wood_frag_1..6` | ~1.09×1.25×0.13 | 16-50 each | none | rest, fragment_of | post L, post R, low rail left half, low rail right half, high rail left half, high rail right half |
| `chest_normal` | 0.98×0.46×0.63 | 252 (124+128) | box 1.05x0.65 | children: `chest_normal_lid`; anchors: open | Plain wooden loot chest with iron bands. Child "chest_normal_lid" pivots at the back hinge. |
| `chest_ornate` | 1.19×0.6×0.78 | 574 (434+140) | box 1.3x0.8 | children: `chest_ornate_lid`; anchors: open; Glow | Ornate chest: dark lacquered wood, gilded trim and clawed feet, a glowing gem lock (Glow). Child "chest_ornate_lid". |
| `chest_cursed` | 1.23×0.68×0.97 | 706 (530+176) | box 1.3x0.85 | children: `chest_cursed_lid`; anchors: open; Glow | Cursed chest of bone and stitched flesh: rib bands, a skull lock with sickly green eyes, glowing seams (Glow, cursed green); opening it spawns an ambush. Child "chest_cursed_lid" (with a row of teeth). |
| `shrine_base` | 1.85×1.62×1.85 | 324 | circle r0.95 | anchors: crystal, light; lights: 1; Glow | Shrine altar: stepped octagonal plinth with rune bands (neutral Glow) and four iron claws. Place "shrine_crystal" at anchor "crystal" (it can bob/spin at runtime). |
| `shrine_crystal` | 0.7×1.05×0.35 | 44 | none | Glow | Floating shrine crystal (1 m), origin at its lower tip. Fully Glow with white/grey facets: recolour per shrine type at runtime by cloning its Glow material and setting emissive/color (the palette cells are neutral so the tint shows through). |
| `brazier` | 0.92×1.06×0.85 | 832 | circle r0.45 | anchors: flame; lights: 1; Glow | Iron brazier bowl on a tripod (1.1 m) with glowing coals; flame at anchor. |
| `torch_wall` | 0.15×0.69×0.29 | 214 | none | anchors: flame; lights: 1; Glow | Wall torch in an iron bracket. PIVOT = wall-mount point (centre of the back plate); place on a wall face at ~2 m height, back plate against the wall, facing away (-Y Blender / +Z three). Flame at anchor. |
| `torch_standing` | 0.56×2.05×0.64 | 230 | circle r0.25 | anchors: flame; lights: 1; Glow | Standing iron torch stand (1.9 m) on three feet; flame at anchor. |
| `candles_cluster` | 0.62×0.52×0.63 | 356 | none | anchors: flame; lights: 1; Glow | Cluster of seven candles of different heights on a melted wax pool (Glow flames). Light at anchor. |
| `portal_ring` | 3.4×3.57×1 | 838 | multi box 0.7x0.9@(-1.45,0) + box 0.7x0.9@(1.45,0) | anchors: center; lights: 1; Glow | Town-portal ring: upright ring of 12 rune stones (outer r 1.5, inner r 1.1) on a stone base, facing -Y/+Z, runes glow ember-gold (Glow). The swirl is a runtime shader on a disc at anchor "center" with radius extras.portal_radius. The centre is walkable (walk in / click to use). |
| `stairs_down_marker` | 3.3×1.3×3.6 | 580 | multi box 0.5x3.4@(-1.35,0) + box 0.5x3.4@(1.35,0) + box 3.2x0.5@(0,-1.45) | anchors: entry; trigger+entry | Dungeon stairs down: low-walled stairwell (3.2 x 3.4 m), steps descending into darkness, open toward -Y/+Z. Level transition trigger at anchor "entry". |
| `stairs_up_marker` | 3.4×4.29×3.1 | 556 | multi box 0.6x3@(-1.4,-0.4) + box 0.6x3@(1.4,-0.4) + box 3.4x0.8@(0,-1.6) | anchors: entry; trigger+entry | Dungeon stairs up: a stone flight climbing toward +Y (away from the viewer) into a dark arch in a back wall (3.4 m wide). Level transition trigger at anchor "entry" (foot of the stairs). |
| `door_wood` | 2.6×3.64×0.7 | 434 (290+144) | multi box 0.5x0.6@(-1.05,0) + box 0.5x0.6@(1.05,0) | children: `door_wood_leaf`; blocked_while_closed | Stone door frame (1.6 m opening, 2.6 m) with a heavy plank door. Child "door_wood_leaf" hinged at x=-0.8; rotation 0 = closed (runtime should block the opening cells while closed), open = +-1.6 rad. |
| `lever` | 0.5×0.49×0.4 | 128 (68+60) | circle r0.3 | children: `lever_handle` | Floor lever: stone block with an iron slot. Child "lever_handle" pivots at the slot; rotate about local X (three) between -0.6 (default, off, leaning toward the viewer) and +0.6 rad (on). |
<!-- /env_a tables -->

## Environment: catacombs / hollow / arenas
_(owner: environment artist B — tools/blender/env_b/)_

Build (deterministic, ~5 s): `/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/env_b/build.py`
(args `catacombs hollow belltower`, default all). Sources: `kitlib.py` (mesh/shading helpers), `kit_catacombs.py`,
`kit_hollow.py`, `kit_belltower.py`. Manifests with tris/size/extras per piece:
`tools/blender/previews/env_b/<kit>_manifest.json`. Previews: `tools/blender/previews/env_b/` (`env_<kit>_pieces.png`
contact sheets, `diorama_{catacombs,cave,throne,tower,cistern}.png` Blender EEVEE dioramas, `three_*.png` three.js
dioramas with the game camera). Re-render: `Blender -b -P tools/blender/env_b/diorama.py` (layouts from
`python3 tools/blender/env_b/make_layouts.py`) and `cd tools && node ../tools/blender/env_b/sheet.mjs diorama
tools/blender/env_b/layouts/<name>.json <out.png> [WxH] [fp=1]` (renders through the game's post chain: HalfFloat →
UnrealBloom 0.7/0.55/0.85 → OutputPass ACES; `fp=1` overlays every item's nav footprint, `bloom=0` disables post).
Tables below: `python3 tools/blender/env_b/gen_docs.py`.

**Conventions (all three kits)**
- One top-level node per piece, named exactly by id, translation 0 (except fragments, see below). Metres, glTF Y-up.
  The front of a piece faces **+Z in three** (−Y in Blender), i.e. yaw 0 = front toward +Z like actors.
- Pivot: base centre on the floor plane (y = 0). Floor tiles: top surface at y = 0, slab hangs below. Wall runs are
  2 m along X, centred on the grid edge line (0.5 m thick, straddles the edge); corner posts / arch posts sit on grid
  vertices. **Sector pieces** (`cistern_rim_segment`, `cistern_wall*_segment`, `tower_wall_segment*`,
  `tower_rafter_beams`, `tower_stairs`) pivot at the **ring centre**: the segment at yaw 0 is centred on +Z; place 12
  copies at the same position with yaw k·30°.
- Grid: catacomb pieces snap to 2 m cells (stairs 2×4 m); throne floor tiles are 4×4 m.
- Materials: `Body` (vertex colours COLOR_0; roughness catacombs 0.72, hollow 0.8, tower 0.88) plus emissive
  materials (`KHR_materials_emissive_strength`), tuned for the game's ACES tone mapping + bloom (threshold 0.85):
  `Glow` = catacomb candles #ffab4a ×5, tower candles #ffb050 ×4 (hot, bloom), hollow **lava** #ff4a0c ×1.7
  (cracks, fissures, crust rims, runes: saturated orange on screen, below the default bloom threshold - lower the
  hollow/ashthrone bloom threshold to ~0.5 if cracks should halo); catacombs `Glow_green` #2bff6a ×1.1 (cistern sigil
  + rune ring, outlet algae: sickly green, not white); hollow `Glow_hot` #ffa040 ×3.6 (brazier fire and coals, the
  throne seal, the gate seal ring + seam: bright, blooms). Single-sided. Budgets: ≤ 1.5k tris per piece; `throne`
  3.2k and `tower_floor` 3.6k (centrepieces, ≤ 6k), `hollow_gate` 2.9k incl. doors.
- glTF extras on every node: `kit`, `size` [w, h, d], `footprint` = `'none'` | `{type:'box', w, d}` |
  `{type:'circle', r}` | `{type:'multi', parts:[{type:'box', w, d, x, z[, rot]}, …]}` (same `multi` form as the env-A
  kits; piece-local, rotates with the piece; `rot` = yaw like `Object3D.rotation.y`, i.e. the box's local X axis maps
  to (cos rot, 0, −sin rot)). Sector walls (`cistern_wall*_segment`, `tower_wall_segment*`) and `tower_stairs` carry
  real `multi` footprints (3-4 chord boxes along the arc) so they block nav like any wall. Optional extras
  (piece-local three coords): `lights` [{p:[x,y,z], color, intensity, distance, flicker}] plus the same points as
  `anchors.light_N`; `water` {y, w, d[, axis]} = suggested runtime water surface; `walkable` area on otherwise blocking
  pieces; `trigger` {type:'box', x, z, w, d} + `entry` [x,y,z] on transitions (stairs: trigger just in front of the
  open side; `hollow_gate`: trigger inside the passage behind the door line, active once the doors are open → ashthrone;
  entry = arrival point); `ring` {r_inner, r_outer, arc_deg}.
- Movable sub-parts are child nodes pivoted at the hinge: `sarcophagus_a_lid`, `sarcophagus_b_lid` (hinge on the back
  top edge: rotate about X to tip open, ~−1.1 rad, or slide along X) and `hollow_gate_door_L` / `_R` (hinged at the
  jambs x = ∓3; open inward with `door_L.rotation.y = +1.6`, `door_R.rotation.y = −1.6`; `extras.blocked_while_closed`).
- **Breakables**: `cat_wall_cracked` (extras `fragments: 8`, `breakable.broken = 'cat_wall_cracked_broken'`): on break
  hide it, spawn `cat_wall_cracked_broken` with the same transform (opening 1.44×2.9 m, footprint = two posts) and the
  8 `cat_wall_cracked_frag_N`. `throne_floor_tile` (`fragments: 4`): hide it, spawn `throne_floor_tile_frag_1..4`.
  Fragment nodes: mesh origin = fragment centre, **node translation = rest offset in the parent piece's frame** (also
  `extras.rest`), so `frag.position = piece.localToWorld(rest)`; `extras.fragment_of` names the parent.
- Lava/water: Hollow lava surface is runtime at y = −0.35 (`lava_crust_*` lips dip into it); throne tiles are 1.2 m
  thick so a lava plane at y ≈ −1 shows under crumbled tiles. Cistern pool ~30 m diameter (r = 15), water y ≈ −0.45;
  `cistern_pillar_broken`, `cistern_platform` and the rim retaining wall reach down to y = −2.6.
- Arenas: **Mother of the Drowned** = `cistern_platform` at the centre, 12 × `cistern_rim_segment`, 12 ×
  `cistern_wall_segment` (low variant on the camera side), pillars at r ≈ 10, outlets/stairs on the rim.
  **Varkhul** = 7×7 `throne_floor_tile` (28 m) on a lava plane, `throne` behind the north edge, giant braziers and
  broken pillars around. **Bell Warden** = `tower_floor` + 12 × `tower_wall_segment` (low on the camera side),
  `tower_pillar` at the joints (r ≈ 13), rafters/stairs on far segments; the lancet windows let a low moon key light
  cast window-shaped light pools on the floor. Example placements: `tools/blender/env_b/layouts/*.json`.

**`assets/models/env_catacombs.glb`** (44 nodes)

| id | size w×h×d m | tris | footprint | notes |
|---|---|---|---|---|
| `cat_floor_a` | 2.0×0.26×2.0 | 320 | none | 2x2 m flagstones |
| `cat_floor_b` | 2.0×0.26×2.0 | 232 | none | big slabs, one cracked |
| `cat_floor_c` | 2.0×0.3×2.0 | 536 | none | worn: cracks, a missing slab, chips |
| `cat_floor_water` | 2.0×0.77×2.0 | 750 | box 2.0x0.98 | channel along X, 1 m wide, bed y=-0.6; water surface (runtime) at extras.water.y=-0.22 |
| `cat_floor_water_bridge` | 2.0×0.77×2.0 | 882 | box 2.0x0.98 | channel tile with a walkable slab bridge across (extras.walkable) |
| `cat_floor_pool` | 2.0×0.44×2.0 | 590 | none | sunken shallow basin, walkable; water y=-0.06 |
| `cat_grate` | 1.98×0.82×1.97 | 356 | none | iron drain grate over a dark pit, walkable |
| `cat_wall_straight` | 2.0×4.01×0.61 | 1100 | box 2.0x0.5 | wall run 2 m, 4 m tall, 0.5 thick; masonry both sides |
| `cat_wall_low` | 2.0×0.98×0.61 | 264 | box 2.0x0.5 | ~1 m ruined wall for camera-facing edges |
| `cat_wall_corner` | 0.77×4.57×0.77 | 364 | box 0.76x0.76 | post on the grid vertex (covers joints), 4.25 m |
| `cat_wall_low_corner` | 0.77×1.2×0.77 | 132 | box 0.76x0.76 | low post for camera-facing corners |
| `cat_wall_end` | 2.02×4.55×0.74 | 1320 | box 2.0x0.74 | wall run ending in a buttress pier at +X (rotate 180 deg for -X) |
| `cat_wall_low_end` | 2.01×1.23×0.74 | 396 | box 2.0x0.74 | low version |
| `cat_pillar` | 0.99×4.01×0.99 | 452 | circle r0.49 | free-standing 4 m column |
| `cat_arch` | 2.62×4.21×0.84 | 1192 | multi box 0.62x0.82@(-1.0,0.0) + box 0.62x0.82@(1.0,0.0) | doorway: posts on both grid vertices, clear opening 1.5 m, 4.2 m tall |
| `cat_arch_low` | 2.73×1.2×1.26 | 392 | multi box 0.62x0.82@(-1.0,0.0) + box 0.62x0.82@(1.0,0.0) | camera-facing doorway (two 1-1.4 m post stumps) |
| `cat_wall_cracked` | 2.0×4.02×0.92 | 1448 | box 2.0x0.5 | breakable hidden-room wall (pale cracked panel); see breakable flow |
| `cat_wall_cracked_broken` | 2.0×4.06×2.11 | 1180 | multi box 0.28x0.5@(-0.86,0.0) + box 0.28x0.5@(0.86,0.0) | frame left after breaking: 1.44 x 2.9 m opening, rubble |
| `cat_niche_candles` | 2.0×4.01×0.62 | 1364 | box 2.0x0.5 | wall with 2 arched candle niches (Glow flames) + 2 light anchors |
| `bone_wall` | 2.0×4.01×0.61 | 1424 | box 2.0x0.5 | ossuary wall: skull row + stacked bone ends |
| `sarcophagus_a` | 2.41×0.94×1.12 | 1324 | box 2.4x1.12 | hollow stone tomb + effigy lid child `sarcophagus_a_lid` (hinge = back top edge) |
| `sarcophagus_b` | 2.3×0.93×1.17 | 1096 | box 2.3x1.16 | tapered gabled tomb + lid child `sarcophagus_b_lid` (hinge = back top edge) |
| `coffin_open` | 2.12×0.75×1.05 | 876 | box 2.1x0.9 | open wooden coffin, skeleton inside, lid leaning on the side |
| `cat_statue_weeping` | 1.16×2.45×1.15 | 886 | circle r0.62 | hooded mourner on plinth, candles + offering urn |
| `cat_stairs_down` | 2.17×4.79×4.68 | 1122 | box 2.0x4.0 | stairwell 2x4 m descending toward -Z into darkness; open side +Z; trigger + entry in extras |
| `cat_stairs_up` | 2.1×4.91×4.05 | 1398 | box 2.0x4.0 | steps rising toward -Z into a dark portal; open side +Z; trigger + entry in extras |
| `cat_debris_a` | 1.77×0.66×1.83 | 668 | circle r0.75 | rubble heap with column drum, bones, skull |
| `cat_debris_b` | 1.93×0.25×1.8 | 692 | none | flat scatter: broken slab, stones, bones |
| `cat_chain_hanging` | 0.81×4.84×0.32 | 1164 | none | two chains from y=6 down to ~1.3 m (hook + shackle) |
| `cistern_rim_segment` | 10.35×2.73×5.77 | 1260 | none | ring walkway r 15-20, 30 deg; pivot = pool centre; 12 make the ring; coping + retaining wall into the pool |
| `cistern_wall_segment` | 10.79×6.02×1.81 | 1356 | multi 3 arc boxes 3.683x1.02 (yawed chords along the ring) | outer wall r 20-20.8, 5.5 m, blind arcade; pivot = pool centre |
| `cistern_wall_low_segment` | 10.79×1.33×1.57 | 528 | multi 3 arc boxes 3.683x1.02 (yawed chords along the ring) | camera-side low version |
| `cistern_pillar_broken` | 2.36×7.88×2.55 | 768 | circle r0.95 | pillar standing in the pool (base to y=-2.6) |
| `cistern_platform` | 6.66×2.7×6.66 | 1212 | none | octagonal island r 3.4 with Glow_green sigil + outer rune ring (boss emerge spot) |
| `cistern_pipe_outlet` | 2.7×3.7×1.7 | 1304 | box 2.6x1.6 | buttress with bronze culvert + grate, glowing algae; extras.spout = water source point |
| `cistern_stairs` | 4.7×2.65×4.05 | 512 | none | 4 m wide steps from walkway (y=0) down into the water toward +Z |
| `cat_wall_cracked_frag_1..8` | ~0.69×0.71×0.48 | 44 each | none | fragments, node translation = rest offset (extras.rest) |

**`assets/models/env_hollow.glb`** (32 nodes)

| id | size w×h×d m | tris | footprint | notes |
|---|---|---|---|---|
| `rock_cave_a` | 4.51×2.73×4.08 | 282 | circle r2.1 | big boulder, split by 2 molten fissures |
| `rock_cave_b` | 3.28×5.76×3.0 | 600 | circle r1.5 | basalt column cluster, glowing foot |
| `rock_cave_c` | 5.65×1.85×3.14 | 176 | box 5.8x2.8 | wide boulder pair with a molten fissure between |
| `rock_cave_d` | 3.15×6.7×2.56 | 126 | circle r1.3 | tall spire with split foot boulders |
| `rock_cave_e` | 8.97×4.23×4.17 | 430 | box 8.0x3.0 | 8 m cave-wall chunk (cluster) |
| `rock_cave_f` | 4.67×2.42×3.64 | 228 | circle r2.2 | medium cluster with fissures |
| `stalagmite_a` | 1.66×3.8×1.39 | 164 | circle r0.7 | tall leaning stalagmite |
| `stalagmite_b` | 1.96×2.6×1.7 | 328 | circle r0.9 | cluster of 4 |
| `stalagmite_c` | 2.17×1.31×2.11 | 214 | circle r0.9 | snapped stump with ember core |
| `obsidian_spike_a` | 1.26×3.51×1.33 | 140 | circle r0.6 | large obsidian shard cluster |
| `obsidian_spike_b` | 1.85×2.35×1.96 | 248 | circle r0.9 | low shard field |
| `lava_crust_edge` | 2.0×0.72×1.27 | 196 | none | river bank lip, lava side = front (+Z), 2 m along X; lava y=-0.35 |
| `lava_crust_edge_b` | 2.0×1.12×1.84 | 260 | none | variant with loose rocks |
| `lava_crust_corner` | 1.44×0.69×1.49 | 124 | none | convex bank tip; lava outside the arc (-X/+Z quadrant) |
| `bridge_stone` | 3.51×3.9×8.0 | 1488 | multi box 0.4x8.0@(-1.4,0.0) + box 0.4x8.0@(1.4,0.0) | 8 m bridge along Z, deck at y=0 (walkable 2.5 m), parapets in footprint |
| `bone_cage_hanging` | 1.17×5.01×1.11 | 1120 | none | iron cage with remains, chain to y=6.5 |
| `demon_pillar` | 2.48×6.91×1.61 | 1210 | box 1.6x1.6 | carved obsidian pillar, Glow runes, horns |
| `chain_brazier` | 1.89×3.38×1.85 | 1216 | circle r0.7 | tripod + chained fire bowl (Glow coals/flames) + light anchor |
| `slag_pile` | 2.38×1.16×2.49 | 428 | circle r1.0 | cracked slag heap with hot chunks |
| `skull_pile` | 1.92×0.86×1.76 | 1374 | circle r0.8 | mound of 13 skulls |
| `hollow_floor_a` | 2.0×0.26×2.0 | 408 | none | optional 2x2 basalt ground tile |
| `hollow_floor_b` | 2.0×0.27×2.01 | 444 | none | ground tile with one molten crack |
| `hollow_stairs_down` | 4.02×6.1×6.16 | 764 | box 2.6x5.0 | rock stairs descending toward -Z into a glowing chasm; open side +Z |
| `hollow_gate` | 10.82×14.33×3.03 | 2922 | multi box 2.6x3.0@(-4.1,0.0) + box 2.6x3.0@(4.1,0.0) | sealed Ash Throne gate (6 m opening); doors `hollow_gate_door_L/_R` hinged at the jambs; trigger + entry (-> ashthrone) |
| `throne_floor_tile` | 3.95×1.2×3.95 | 332 | none | 4x4 m arena tile (1.2 m thick); outer tiles crumble -> 4 frags |
| `throne` | 12.03×18.26×9.06 | 3236 | box 12.0x9.0 | the Ash Throne: dais 12x9 m, back 18 m, horns, glowing seal (centrepiece) |
| `throne_brazier_giant` | 3.3×5.15×3.3 | 726 | circle r1.3 | 5 m brazier, Glow fire + light anchor |
| `throne_pillar_broken` | 5.19×7.5×4.22 | 692 | circle r1.25 | broken pillar, rune band, fallen drum |
| `throne_floor_tile_frag_1..4` | ~2.14×1.2×2.13 | 80 each | none | fragments, node translation = rest offset (extras.rest) |

**`assets/models/env_belltower.glb`** (12 nodes)

| id | size w×h×d m | tris | footprint | notes |
|---|---|---|---|---|
| `tower_floor` | 27.0×0.29×27.0 | 3600 | none | round floor r 13.2, radial slabs + Ember sigil (centrepiece); pivot = tower centre |
| `tower_wall_segment` | 7.36×9.0×2.01 | 1368 | multi 3 arc boxes 2.515x1.28 (yawed chords along the ring) | curved 9 m wall, lancet window (moonlight), r 13.2-14.2; pivot = tower centre; 12 make the ring |
| `tower_wall_segment_low` | 7.32×1.72×1.69 | 484 | multi 3 arc boxes 2.515x1.28 (yawed chords along the ring) | camera-side ruined low segment |
| `tower_pillar` | 1.51×8.5×1.51 | 740 | circle r0.75 | clustered 8.5 m column (place at segment joints r~13) |
| `tower_rafter_beams` | 3.74×6.94×5.26 | 616 | none | timber beams + pulley/rope projecting from the wall at y~7.3; pivot = tower centre (sector piece) |
| `tower_stairs` | 8.13×4.05×2.91 | 556 | multi 4 arc boxes 2.111x2.22 (yawed chords along the ring) | curved stair along the wall rising to 3.6 m (climbs from the sector's +X end to its −X end); pivot = tower centre |
| `rubble_a` | 2.23×1.32×2.12 | 496 | circle r1.0 | fallen masonry blocks |
| `rubble_b` | 3.59×0.91×2.56 | 398 | box 3.2x1.4 | fallen rafter across masonry |
| `rope_coil` | 2.01×0.43×1.08 | 616 | none | coiled bell rope |
| `small_bell_a` | 1.01×1.08×1.01 | 354 | circle r0.48 | standing bronze bell |
| `small_bell_b` | 1.43×0.89×1.81 | 474 | circle r0.7 | tipped cracked bell on broken yoke |
| `tower_candles` | 0.72×1.03×0.59 | 296 | box 0.7x0.55 | candle block (Glow) + light anchor |
