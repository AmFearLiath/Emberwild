# ASHFALL — Design Bible

Original IP. Nothing here may reference existing games. Names below are canonical; implementers
may add content but must not rename without updating this file.

## 1. Pillars

1. **Feel first.** Every hit: hit flash + impact particles + sound + knockback; heavy hits add
   hit stop (40–90 ms) and screen shake. Every kill: a death that reads (collapse, shatter, burn to
   ash, explode into parts). Every drop: arcing physics, a landing "clink", rarity sound, beam.
2. **Hordes.** Packs of 20–40 are the norm. AoE skills must delete packs. Monsters are instanced.
3. **Loot dopamine.** Drops pop out with arcs; rare+ beams; legendary = loud stinger, tall orange
   beam, brief slow-mo (rate-limited: max once per 60 s); items visibly change skills.
4. **Dark, lit by fire.** Grey ash world, deep shadows, warm torchlight pools, embers, fog.

## 2. Lore (narrator intro, ≤150 words)

> For three hundred years the Ash King slept in chains beneath the Hollow, held there by the bells
> of the Ember Order. Then, on a windless night, the last bell cracked.
>
> Varkhul rose, and the sky over the kingdom of Ashfall tore open. Since that night the ash has
> never stopped falling — on the empty fields, on the drowned dead beneath the chapel, on the few
> who still keep a fire lit.
>
> The Order is gone. Its bell tower tolls with a dead man's hand. The catacombs have flooded, and
> something vast now sleeps in the cistern. Deeper still, where the stone runs molten, the Ash King
> gathers a court of cinders.
>
> Emberwatch is the last lit village in a dying land. It waits for someone foolish enough to walk
> into the grey, and carry the fire down.

## 3. World & areas

| Area | id | Level | Palette / light | Ambience | Families |
|---|---|---|---|---|---|
| Emberwatch (hub) | `town` | – | warm amber firelight in cold grey ash; campfire centre | crackling fire, wind, murmurs | – |
| The Grey Fields | `greyfields` | 1–8 | desaturated blue-grey, cold moonlight, heavy fog, falling ash; rain + lightning storms | wind, crows, distant bell | Ash-ghouls, Bone archers, Bloated corpses, Ashmaw burrower, few Hollowsworn |
| Chapel bell tower | `belltower` | 8 | cold stone, shafts of moonlight, a giant cracked bell | bell hum, wind | boss: Bell Warden |
| The Drowned Catacombs | `catacombs` L1–3 | 7–15 | teal/green, wet stone, candles, shallow water | dripping, echoes, distant moans | Drowned ghouls, Hollowsworn Knights, Tomb shield bearers, Bone archers, Bloated drowned |
| Cistern (catacombs L3 end) | `catacombs` L3 | 15 | dark water with sickly green glow | water churn | boss: Mother of the Drowned |
| The Burning Hollow | `hollow` L1–2 | 15–22 | black obsidian, orange/red lava glow, embers | lava rumble, hiss | Cinder imps, Charred ghouls, Molten Hollowsworn, Obsidian shield bearers, Magma burrower |
| The Ash Throne | `ashthrone` | 22 | lava sea, red sky glow, ash storm | roar, lava | boss: Varkhul, the Ash King |
| Rift | `rift` | scales | randomized tileset + violet grading | warped echoes | mixed, random |

Layout notes:
- **Emberwatch**: ~70×70 m, stone + palisade walls, north gate onto the Grey Fields road. Central
  campfire; blacksmith (anvil, forge glow) W; merchant stall E; healer hut NE; stash chest by the
  campfire; waypoint stone S of the campfire; 3–5 villagers wandering/idling.
- **Grey Fields**: ~260×260 m open zone. Road from Emberwatch gate (south) north to the chapel.
  Ruined farms (collapsed houses, broken fences, haystacks, carts), dead tree groves, a walled
  graveyard (gravestones, mausoleum, crypt), the chapel at the far north with its bell tower
  entrance (→ `belltower`) and catacomb stairs (→ `catacombs` L1, unlocked after the Bell Warden).
  Waypoints: Fields Road, Graveyard. Weather cycles: ash fall (always), rain + lightning periods.
- **Catacombs**: seeded rooms-and-corridors, 3 levels; water channels; sarcophagi; candle niches;
  hidden side rooms behind cracked walls (break them); stairs down. Waypoint on L2. L3 ends in the
  cistern arena.
- **Burning Hollow**: seeded cave (cellular automata) with lava rivers (non-walkable, glowing), 2
  levels; waypoint on L1; L2 ends at the Ash Throne gate.
- Each area: own fog colour/density, hemi light, key light, bloom, grading, music, ambience,
  footstep surface.

## 4. Classes

| | Ironclad | Hexweaver | Gravecaller |
|---|---|---|---|
| Fantasy | armoured juggernaut, shield + big weapon | elemental storm-witch/wizard | bone-robed summoner of the dead |
| Resource | **Rage** 0–100, +on hit dealt/taken, decays out of combat | **Mana** 0–100(+), regenerates | **Essence** 0–100, gained from kills/corpses nearby, slow decay none |
| Base stats | high HP/armor, slow | low HP, high damage | medium HP, summons |
| Start gear | rusty sword + wooden shield | gnarled staff | bone wand + skull shield? (wand only) |

### Skills (≥8 each; unlock levels 1,1,2,4,6,8,11,14,17,20 — at least 9 skills per class)

**Ironclad**
| id | name | unlock | notes / base behaviour | behaviour-changing mods |
|---|---|---|---|---|
| `sunder` | Sunder | 1 | heavy weapon strike in an arc, generates Rage, big knockback on crit | `sunderShockwave` (talent): every 3rd Sunder sends a ground shockwave forward |
| `bulwarkRush` | Bulwark Rush | 2 | shield charge to target point, knocks enemies aside, stun | `rushDrag` (legendary): drags enemies along and explodes at the end |
| `ironCyclone` | Iron Cyclone | 4 | channelled spin (Rage/sec), move while spinning | `cyclonePull` (talent): pulls enemies in; `cycloneFireTrail` (legendary): leaves burning ground |
| `skyfall` | Skyfall | 6 | leap to target, AoE slam + stun | `skyfallAftershock` (legendary): 3 aftershock rings |
| `warCry` | Iron Roar | 8 | buff: +armor, +damage, Rage gain, fears weak monsters | `roarTaunt` (talent): pulls aggro and enemies toward you |
| `earthsplitter` | Earthsplitter | 11 | fissure line that erupts after a short delay | `quakeTrident` (legendary): three fissures in a fan |
| `chainHook` | Chain Hook | 14 | throws a chain, pulls first enemy hit to you | `hookCone` (legendary): pulls every enemy in a cone |
| `anvilDrop` | Anvil Drop | 17 | giant spectral anvil falls on target area after 0.7 s | `anvilTriple` (legendary): falls three times |
| `wrathOfIron` | Wrath of Iron | 20 | 10 s avatar: bigger, faster, each hit sends shockwaves | `wrathEternal` (talent): kills extend duration |

**Hexweaver**
| id | name | unlock | notes | mods |
|---|---|---|---|---|
| `cinderBolt` | Cinder Bolt | 1 | fire projectile, burn; cheap | `boltSplit` (talent): splits into three; `boltRicochet` (legendary): ricochets 4× |
| `rimeBurst` | Rime Burst | 2 | frost nova around caster, chill → freeze | `novaFrostField` (legendary): leaves a freezing field |
| `arcLash` | Arc Lash | 4 | chain lightning, 5 bounces, shock | `arcStorm` (legendary): +6 bounces and forks |
| `veilStep` | Veil Step | 6 | blink to cursor | `blinkNova` (legendary): Rime Burst at departure and arrival |
| `pyreLine` | Pyre Line | 8 | wall of fire perpendicular to aim, burns | `pyreRing` (legendary): ring of fire around caster |
| `emberComet` | Ember Comet | 11 | meteor after 0.9 s, huge AoE, burning ground | `cometTriple` (legendary): falls three times |
| `shardstorm` | Shardstorm | 14 | cone of piercing ice shards | `shardOrbit` (talent): shards orbit you before launching |
| `stormcall` | Stormcall | 17 | 6 s: lightning strikes random enemies near you | `stormChain` (talent): strikes chain once |
| `heavensBreak` | Heaven's Break | 20 | ultimate: rain of 12 small comets over an area | `heavensFrost` (talent): comets are frost and freeze |

**Gravecaller**
| id | name | unlock | notes | mods |
|---|---|---|---|---|
| `boneShards` | Bone Shards | 1 | fan of 3 shards, generates a little Essence | `shardsPierce` (talent): shards pierce |
| `bonewake` | Bonewake | 1 | raise a skeleton warrior from a nearby corpse (max 8) | `skeletonsExplode` (legendary): skeletons explode on death |
| `carrionBlast` | Carrion Blast | 4 | corpses near cursor explode (shadow, % of corpse max HP) | `blastPull` (legendary): pulls enemies to the corpse first |
| `marrowLance` | Marrow Lance | 6 | piercing bone spear | `lanceFan` (legendary): five lances in a fan |
| `wiltingCurse` | Wilting Curse | 8 | curse area: weaken (deal −30%, take +15%) | `curseSpread` (talent): curse jumps to nearby enemies on death |
| `ossuaryShell` | Ossuary Shell | 11 | bone armour absorbs damage, orbiting bones hit enemies | `shellBurst` (legendary): bursts into bone spears when broken |
| `barrowGolem` | Barrow Golem | 14 | summon a bone/flesh golem that taunts and slams | `golemTrio` (legendary): three smaller golems |
| `dreadWail` | Dread Wail | 17 | fear enemies around you | `wailDrain` (talent): feared enemies bleed Essence to you |
| `paleLegion` | Pale Legion | 20 | raise every corpse in radius as temporary skeletons (15 s) | `legionMages` (talent): half become bone mages |

### Talents
Per class a small tree of ≥15 nodes in 3 branches (e.g. Ironclad: Might / Bulwark / Fury), with
stat nodes (damage %, crit, armor, life, resource) and **behaviour nodes** (the talent mods above).
1 point per level from level 2 (29 total); some nodes rank 1–3; behaviour nodes need ≥5 points in
the branch.

## 5. Elements & statuses
physical (knockback/stagger), fire (burn DoT, burn-to-ash death), frost (chill → freeze at 100%
chill, shatter death), lightning (shock: +25% damage taken, small arcs), shadow (weaken).

## 6. Monsters

| type id | display name | family | role & behaviour | telegraphed attack | death |
|---|---|---|---|---|---|
| `ghoul` | Ash-ghoul | Ghouls | fast swarm, surrounds the player, lunges | lunge (short line marker) | collapse / gibs |
| `ghoulDrowned` | Drowned ghoul | Ghouls | catacomb variant, slower, grabs (slow) | grab | collapse into water splash |
| `ghoulCharred` | Charred ghoul | Ghouls | hollow variant, leaves embers | — | ash |
| `knight` | Hollowsworn Knight | Knights | slow armoured brute, heavy overhead swing | cone smash marker | armour clatter |
| `knightMolten` | Molten Hollowsworn | Knights | hollow variant, fire slam | circle | molten |
| `archer` | Bone Archer | Skeletons | ranged, keeps 8–12 m distance, volley | arrow lines (thin) | bone scatter |
| `imp` | Cinder Imp | Imps | flying caster, throws fireballs, flees when hit | fireball impact circle | burst into embers |
| `shieldbearer` | Tomb Warden | Wardens | blocks frontal damage (90%) unless hit from side/back or stunned; shield bash | short cone | shield drops |
| `bloater` | Bloated Corpse | Bloated | waddles to player, explodes (and on death) poison/gore AoE | big circle | explodes |
| `burrower` | Ashmaw Burrower | Worms | burrows (untargetable, dust trail), erupts under player | circle at player | segments collapse |
| `skeleton` | Bonewalker (ally) | — | Gravecaller minion warrior | — | bone scatter |
| `golem` | Barrow Golem (ally) | — | Gravecaller golem | — | collapse |

Packs: 20–40 swarmers + a few ranged/support. Champion packs (blue tint, 3–5 champions sharing 2
affixes) and rare elites (yellow, 1 rare + minions, 3–4 affixes). Affixes: `fast, vampiric,
frozenAura, moltenTrail, teleporting, shielding, multiplying, (bonus) arcane? no`. Elite names:
`<Prefix><suffix> the <Epithet>` e.g. "Grimskull the Unbroken", "Vexmaw the Hollow" — generated
from original syllable lists.

**Mini-bosses**: Grey Fields — **Harrowgast, the Field-Reaper** (scarecrow-ghoul lord: scythe
sweeps (wide cone), crow swarm projectiles, summons ghouls from the soil). Catacombs — **The Silt
Abbot** (drowned monk with a lantern: water bolt volleys, lantern slam ring, pulls drowned ghouls
from water). Hollow — **Slagjaw, the Furnace Brute** (molten ogre: charge line, ground pound
circles, lava spit pools).

## 7. Bosses (each: intro camera swoop + name banner + top health bar + telegraphs + loot explosion)

**The Bell Warden** (`belltower`): a 6 m undead bell ringer dragging a cracked bronze bell on a
chain, with a huge mallet.
- P1 (100–60%): mallet slam (circle), chain sweep (wide cone), **Toll**: expanding stun rings
  from the bell (dodge-roll through the ring's i-frames or get stunned 1.2 s), summons 6–10 ghouls.
- P2 (60–25%): bell drops — he swings the bell in sweeping arcs; tolls twice in sequence; ghoul
  waves bigger; falling debris markers from the tower roof.
- P3 (<25%): frenzy, triple toll, faster slams.

**Mother of the Drowned** (`catacombs` L3 cistern): a huge pale water creature (bloated body,
tentacles, lamprey maw) rising from the cistern.
- P1 (100–65%): tentacle slams (line markers), **Undertow**: pulls the player toward her (resist
  by moving away / dodge), spit bile pools.
- P2 (65–30%): **Flood**: parts of the arena flood (telegraphed zones turn to deep water that
  slows heavily and deals damage over time) for 8 s; drowned ghouls crawl out.
- P3 (<30%): submerges and emerges at different positions; rapid tentacle barrages; constant pull.

**Varkhul, the Ash King** (`ashthrone`): horned demon lord, 7 m, molten cracks, burning crown of
horns, great cleaver.
- P1 (100–66%): cleaver sweeps (cone), fire breath (sweeping cone), meteor calls (circles).
- Transition 1: roar → **floor breaks** — outer arena sections collapse into lava (arena shrinks).
- P2 (66–33%): summons cinder imps, flame waves (expanding rings with gaps), leaps to player.
- Transition 2: roar → **lava rises** — more of the floor is swallowed, lava geysers.
- P3 (<33%): ash storm darkness, fire pillar grids, combo chains, enraged. Death → ending sequence.

**Rift Guardians** (random): 3 templates built from existing monster rigs at large scale with
mixed boss attacks (e.g. "The Ninefold Maw", "Grieving Colossus", "Ashen Hierophant").

Boss loot: 1 guaranteed legendary (+chance for a unique), 3–6 rares, many magic, big gold
fountain, health orbs; slow-mo 1.5 s on death.

## 8. Items

Types → slots: weapon 1h (`sword1h, axe1h, mace1h, dagger, wand`), weapon 2h (`sword2h, axe2h,
maul2h, scythe, staff`), offhand `shield`, `helm`, `chest`, `shoulders`, `gloves`, `boots`, `belt`,
`ring` (×2 slots), `amulet`. Sizes: 1h 1×3 (dagger/wand 1×2), 2h 2×4, shield 2×3, helm 2×2,
chest 2×3, shoulders 2×2, gloves 2×2, boots 2×2, belt 2×1, ring 1×1, amulet 1×1, potion 1×1.
Inventory grid 10×6. Class affinity: any class can use anything except class-flavoured bonuses.

Affixes (prefix/suffix with ranges by tier; ≥30 total), e.g. +x% fire/frost/lightning/shadow/
physical damage, +x–y flat damage, +x% attack speed, +x% crit chance, +x% crit damage, +x life,
+x life on hit, +x% life steal, +x armor, +x% all resist, +x element resist, +x% move speed,
+x resource regen, −x% cooldowns, +x to <skill> (rank), +x% gold find, +x% magic find, +x% area
damage, thorns. Magic: 1–2 affixes; rare: 3–5; legendary: 4 + effect; unique: fixed.
Rare names: `<Prefix word> <Noun>` e.g. "Gloom Shroud", "Rime Bite", "Dread Grasp".

**Legendary effects** (≥15, each with hand-written name & lore line; mod id implemented by the
class skill file; generic ones by combat):
| mod | effect | item name (example) | slot |
|---|---|---|---|
| `cycloneFireTrail` | Iron Cyclone leaves burning ground | Cinderstep Greaves | boots |
| `skyfallAftershock` | Skyfall triggers 3 aftershock rings | Pauldrons of the Falling Sky | shoulders |
| `rushDrag` | Bulwark Rush drags enemies and detonates | Bulwark of the Last Gate | shield |
| `hookCone` | Chain Hook pulls every enemy in a cone | Gaoler's Grasp | gloves |
| `anvilTriple` | Anvil Drop falls three times | Anvilheart | amulet |
| `quakeTrident` | Earthsplitter splits into three fissures | Tectonic Maul | maul2h |
| `cometTriple` | Ember Comet falls three times | Crown of the Thrice-Burned | helm |
| `boltRicochet` | Cinder Bolt ricochets 4 times | Wand of Restless Embers | wand |
| `novaFrostField` | Rime Burst leaves a freezing field | Ring of the Long Winter | ring |
| `arcStorm` | Arc Lash +6 bounces and forks | Stormherald's Staff | staff |
| `blinkNova` | Veil Step casts Rime Burst at both ends | Veilwalker's Boots | boots |
| `pyreRing` | Pyre Line becomes a ring around you | Girdle of the Pyre | belt |
| `skeletonsExplode` | skeletons explode when they die | Crown of Brittle Kings | helm |
| `lanceFan` | Marrow Lance fires five lances | Marrowlord's Grip | gloves |
| `blastPull` | Carrion Blast pulls enemies in first | Gravemaw Amulet | amulet |
| `golemTrio` | three smaller golems | Effigy of Many | chest |
| `shellBurst` | Ossuary Shell bursts into spears | Wailing Shroud | chest |
| `killExplode` | 20% chance slain enemies explode in flame | Ring of the Ashen Pact | ring |
| `fifthHitShock` | every 5th hit releases a stunning shockwave | Bellbreaker | maul2h |
| `lightBurn` | enemies inside your light radius burn | Lantern of the Last Ember | amulet |
| `killChainLightning` | slain enemies arc lightning to up to 3 nearby foes | Stormwake | sword1h |
| `critFreeze` | critical hits freeze non-boss enemies for 1 s | Winter's Headsman | axe2h |
| `lowLifeWard` | below 30% life: ward absorbing 40% max life for 5 s (30 s cooldown) | The Unguttered Vigil | mace1h |
| `dodgeFlameBurst` | dodge roll ends in a burst of flame | Flickerfang | dagger |
| `potionNova` | drinking a health potion releases a knockback shockwave | The Crimson Vow | sword2h |

**Uniques** (gold): 6–10 fixed items with fixed affixes + one of the effects above or a unique
one, e.g. "Greymantle, Shroud of the Last Watch", "Varkhul's Broken Horn".

Drop rates (Normal, per monster, tunable): any item 12%, of which magic 40%, rare 12%, legendary
1%, unique 0.3%; elites ×4 rarity, champions ×2; gold 35%; potion 5%; health orb 10%. Difficulty
raises item rarity and ilvl. Ilvl = monster level (+ difficulty bonus); reqLevel = min(30, ilvl − 1).

### 8.1 Item / affix / legendary model (as implemented)
Code: `src/items/` (`index.js` exports `itemsApi` for `G.items`), data: `src/data/items/`, `src/data/economy.js`.
Tests: `cd tools && node --test test/unit/` · browser check: `node test/unit/browser.check.mjs`.
- **Item** = ARCHITECTURE §10 object + `baseName`, `implicits: [{stat, value}]`, `affixes: [{id, value, tier}]`,
  `legendary: {id, mod, name, lore, describe, cls, unique}`. Pure JSON; generation is a pure function of
  (options, rng) — only `uid` uses the clock.
- **Bases** (`bases.js`): 19 types × 4 tiers — T1 Crude (ilvl 1–14), T2 Iron (10–26), T3 Ashsteel (20–40),
  T4 Cinderforged (32+). Damage/armor = base × `ilvlCurve(ilvl)` (1.0 @1 · 2.3 @10 · 4.2 @20 · 6.6 @30 · 12 @48)
  × quality 0.92–1.08. Base 1h DPS ≈ 7 @L1, 17 @L12, 45 @L30 (monster HP should scale on the same curve).
  Implicits: mace +crit dmg, dagger +crit chance, wand +cast speed, maul/staff +area dmg, scythe +minion dmg,
  amulet +all res. Base names follow the meshes in `equipment.glb`: weapons `_a` crude / `_b` iron / `_c`
  ashsteel (T4 = `_c` with ember tint; wand_b is the bone wand); shields a wooden roundshield · b heater ·
  c tower · d spiked thornshield; helms a leather hood · b spangenhelm · c great helm · d horned helm ·
  e spiked crown · f horned skull; chest a padded jerkin · b brigandine · c blackened cuirass · d polished
  breastplate · e bone-ribbed carapace; shoulders a leather · b iron spaulders · c plate lames · d spiked ·
  e horned skull. `visual.tint` multiplies the mesh.
- **Affixes** (`affixes.js`): 37 general + 27 `+x to <skill>` (1–3 ranks). Tiers unlock by ilvl; a roll takes
  the best tier 65% / one lower 25% / two lower 10% (legendary: best 80%). Magic 1–2 (≤1 prefix, ≤1 suffix),
  rare 3–5 (≤3/≤3), legendary 4 + effect, unique = fixed list rolled in the upper half of its best tier.
  One affix per `group` (all skill affixes share one). Class-flavoured affixes (skill ranks, minion damage)
  only roll for that class when a class is passed (loot passes the player's class 75% of the time).
- **Stat keys** (`stats.js`, all additive; `pct` = whole percent points): dmgPct dmgFlatMin dmgFlatMax
  physDmgPct fireDmgPct frostDmgPct lightningDmgPct shadowDmgPct critChance critDmg areaDmgPct atkSpeedPct
  castSpeedPct cdrPct lifeOnHit lifeOnKill lifeSteal minionDmgPct minionLifePct dmgVsElites life lifePct
  lifeRegen armor armorPct blockChance resAll resPhysical resFire resFrost resLightning resShadow
  dmgReductionPct thorns moveSpeedPct resourceMax resourceRegen resourceGenPct goldFind magicFind xpPct
  potionPct, plus `skill_<skillId>` ranks. `G.items.equipmentStats(equipment)` sums gear (base armor and
  block included); weapon base damage via `weaponDamage(item)`. Broken items (durability 0) give no stats;
  a broken weapon deals half base damage. Talents use the same keys (`talentEffects(cls, alloc)`).
- **Legendaries**: 36 items over 25 mods (17 class-skill mods + 8 generic mods above; tuning in
  `LEGENDARY_MODS[mod].params`); every slot has a class-neutral one. **Uniques**: 10 (`uniques.js`).
- **Drops** (`loot.js` `RANK_LOOT`): normal 12% item / 35% gold / 5% potion / 10% orb; champion 2 rolls ×2
  rarity; rare elite 1 guaranteed rare + 3 rolls ×4; mini-boss 2 rares + 20% legendary; boss 1 legendary
  guaranteed + 25% unique + 15% extra legendary, 3–6 rares, 4–8 magic, 8–14 gold piles, 3–5 orbs; rift
  guardian similar. MF has diminishing returns above 100%. Chests normal/ornate (guaranteed rare)/cursed
  (ambush spec `CHESTS.cursed.ambush`, then 4+ items); destructibles ~3% item, 12% gold; the opening horde
  (`rollFirstHorde`) guarantees a magic class weapon + a rare armour piece.
- **Economy** (`economy.js`): value = (10 + 4·ilvl) × slot mult × rarity (1/2/4/10/12); merchant pays 30%
  (less when damaged); salvage → scrap/dust/embers by rarity; repair = missing fraction × 25% value;
  reroll one affix = gold + materials (not uniques); gamble odds magic 58 / rare 34 / legendary 6 / unique 2.
- **Item power** ≈ ilvl × 10 × rarity factor × roll quality; character power = mean over 11 gear positions
  (`gearPower`); difficulty tiers list a `recommendedPower` (0 / 90 / 230 / 330 / 420).

## 9. Progression

Levels 1–30; xp to next ≈ `round(120 * L^1.75)`. Per level: +life, +damage, +resource per class
growth table, +1 talent point (L2+). Level-up: pillar of light, ring burst, chime, banner.
Difficulty: Normal (×1 hp, ×1 dmg), Nightmare (×2.5, ×1.6, +20% MF, ilvl +6), Torment I
(×5, ×2.3, +60% MF, ilvl +10), Torment II (×9, ×3.1, +120%, +14), Torment III (×15, ×4, +200%,
+18). Unlock: Nightmare after the Bell Warden or level 10; Torment I at level 18 + Mother of the
Drowned; Torment II at level 24; Torment III at level 28. Selected at the waypoint/difficulty
selector in town; UI shows a recommended item power for each tier (better gear → can survive
higher tiers → better loot).

Kill streak: kills within 2.5 s of each other chain; banner "Massacre ×N" from 10+; bonus XP
`= streak * 2%` (cap +100%) awarded when the streak ends.

Death: death screen ("You have fallen"), lose 10% of carried gold (not stash), respawn in town or at
the last checkpoint (last waypoint/area entrance).

## 10. Quests

Main (6): 1 *Ash at the Gate* — clear the ghoul horde outside Emberwatch (first minute).
2 *The Silent Bell* — reach the chapel, climb the tower, slay the Bell Warden.
3 *Beneath the Chapel* — descend into the Drowned Catacombs, find the Abbot's key (kill the Silt
Abbot).
4 *What Sleeps in the Cistern* — slay the Mother of the Drowned.
5 *Into the Hollow* — cross the Burning Hollow, kill Slagjaw to open the Ash Throne gate.
6 *The Ash King* — slay Varkhul. → ending sequence.
Side (3): *Lost in the Grey* — find Wren (missing villager girl) in a Grey Fields farmhouse and
escort/return her (she runs back to town once found). *The Weeping Shrine* — cleanse a cursed shrine
in the graveyard (survive 3 waves). *A Name in Ash* — hunt the rare elite "Morrow Grimtallow".
Quest log (J), quest markers on minimap/map + floating marker in world, rewards (xp, gold, items).

## 11. NPCs (Emberwatch)
- **Aldric Venn**, blacksmith (gruff, lost his son to the ash).
- **Mirela Sorn**, merchant & gambler (sly, superstitious).
- **Sister Oda**, healer (last of the Ember Order's lay sisters; gives main quests).
- **Captain Bram Holt**, gate warden (gives quest 1).
- Villagers: **Tobin** (Wren's father, side quest), **Old Hesk** (rambling elder), **Lys** (child).
Each has idle animation and 3–5 short dialogue lines (subtitles) that change with quest progress.

## 12. Art direction
- Camera: iso perspective, slight tilt, smooth follow, zoom 16–28.
- Low-poly chunky silhouettes, bevelled edges, strong rim/fire light; vertex colours; emissive
  accents (eyes, runes, embers, lava).
- Fog everywhere (FogExp2), ash particles always falling, light shafts implied by fog + bloom.
- Player light radius (warm, flickering slightly), torches/braziers, spells emit light.
- Blood: dark red stylised splats + short-lived decals; corpses stay ~25 s.
- UI: dark iron + parchment + ember-orange accents; serif display font; original globe design
  (cracked glass orbs in iron cages, liquid with animated surface: blood red / class colour).

## 13. Controls (defaults, rebindable)
LMB move/attack (slot 1) · RMB slot 2 · 1–4 slots 3–6 · Space dodge roll · Q health potion ·
T town portal · I inventory · C character · K skills · N talents · J quest log · Tab map ·
Alt show items · Z loot filter · Esc pause/close · F2 dev panel · F3 demo mode · P photo mode ·
B companion toggle · mouse wheel zoom · WASD movement (optional, settings).

## 14. First minute script
Title (live scene) → New Game → narrator intro (camera flight through ash, ~25 s, skippable) →
character creation → spawn on the Grey Fields road just outside Emberwatch's gate at dusk, ash
falling, Captain Holt shouting "They're at the gate!" → within 10 s a horde of 25+ Ash-ghouls
pours over the hill → first kills explode, loot pops, a guaranteed magic item and a rare by the end
of the horde → quest 1 completes → walk into Emberwatch.

## 15. Audio direction
Dark ambient drones (low pads, detuned saws through lowpass, choir-like formant pads), sparse
percussion (taiko-like synthesized drums) that layer in with combat intensity; boss phases add
distorted brass-like stabs. Ambience beds per area. Hits are punchy (noise + pitch-drop thump),
loot sounds rise in brightness with rarity; legendary = big bell-like stinger + whoosh.
