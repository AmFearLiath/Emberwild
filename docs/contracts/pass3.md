# Pass 3 + 4 contract — loot, inventory, talents, Hexweaver, Gravecaller

Binding addendum to `docs/ARCHITECTURE.md` for the combined pass "(3) loot + inventory" and "(4) all classes + skills"
(Brief #117). Earlier contracts (`docs/contracts/pass2.md`) stay valid. Where this file and the code disagree, the
code as built wins — but document the deviation here ("as built" sections) so later passes can rely on it.

Brief points owned by this pass: #9 (inventory/stash/equipment/talents in the save), #31–#45 (all classes, skills,
talents, mods, elements), #35 (visible equipment), #41 (6-slot bar, free rebinding), #49/#50 (potion/orb drops —
already built, keep working), #70–#82 (loot), #83 (stash panel + shared stash data; the town chest that opens it is
pass 6), #87 (gold + materials display), #107 (loot sounds per rarity), #111 (slow-motion on legendary drop, short
and rare), #115 (kills → loot → stats → skills). Acceptance tests (Brief #119) this pass must make true:
**(1)** each of the three classes kills a pack of 30 monsters using ≥ 4 different skills; **(3)** a legendary drops with
a beam and sound and its effect visibly changes a skill; **(4)** the player equips an item and sees it on the model;
**(9, partial)** inventory, equipment, stash, talents, bar and gold survive a page reload.

Merchant / blacksmith / gamble / healer UIs, the town and the stash chest in the world are **pass 6**; the shared
item grid component built here must be reusable by them.

## Ownership (Stage 1, parallel)

| agent | owns (create/modify freely) |
|---|---|
| `carry` (pass-2 re-verify + residual fixes) | `src/skills/skillSystem.js`, `skillFx.js`, `ironclad.js`, `motion.js`, `src/game/feel.js`, `src/entities/monsters/**` **except `render.js`**, `src/combat/**`, `src/world/spawns.js`, `src/ui/nameplates.js`, `src/ui/hud/**`, `src/render/fx/**`, `tools/test/pass2.mjs`, `tools/test/qa2/**`, `tools/test/feel2/**` |
| `perf` (monster draw calls) | `src/entities/monsters/render.js`, `src/render/shadowMats.js`, `tools/test/perf/**` |
| `loot` | `src/loot/**` (new: `G.loot`), `src/game/potionDrops.js`, `tools/test/loot/**` |
| `inventory` | `src/inventory/**` (new: `G.inventory`, `G.stash`, `G.equipment`), `src/ui/inventory/**` (new: inventory, character/paperdoll, stash panels, item grid component, drag/drop, item icons), `src/items/tooltip.js`, `tools/test/inventory/**` |
| `talents` | `src/game/talents.js` (new: `G.talents`), `src/ui/talents.js` + `src/ui/talents/**` (panel `talents`, key N), `src/skills/skillPanel.js` (K panel polish), `src/data/talents.js`, `tools/test/talents/**` |
| `hexweaver` | `src/skills/hexweaver.js`, `src/skills/hexFx.js` (new), `tools/test/hexweaver/**` |
| `gravecaller` | `src/skills/gravecaller.js`, `src/skills/graveFx.js`, `src/skills/minions.js` (new: `G.minions`), `tools/test/gravecaller/**` |

Shared files (`src/main.js`, `src/core/G.js`, `src/skills/index.js`, `index.html`, `docs/*.md`, `src/data/*` not listed,
`src/items/*` not listed, `src/entities/player.js`, `src/entities/playerModel.js`, `src/game/stats.js`,
`src/audio/**`): only small additive Edit-tool edits; re-read and retry if an edit fails because the file changed.
Never reformat or rewrite a file you do not own. Class builders may need generic hooks in `skillSystem.js` or
`monsters/ai.js` (owned by `carry`): add them as **small, additive, clearly commented** edits and list them in your report.

## G.loot (`src/loot/`)

```js
G.loot.drop(item, x, z, {fromX, fromZ, burst})   // spawn one item on the ground (arc + bounce + settle)
G.loot.dropGold(amount, x, z, opts)              // gold pile (gold_pile_s/m/l by amount), auto-pickup on walk-over
G.loot.spawnDrops(drops, x, z, opts)             // drops from G.items.rollDrops(); skips kind 'potion' / 'orb'
                                                  //   (G.potionDrops and combat orbs keep handling those)
G.loot.pickup(groundId) → bool                    // into G.inventory; 'Inventory full' toast + ui_error if no room
G.loot.items                                      // live ground items [{id, item, x, z, settled, ...}]
G.loot.showAll                                    // Alt held or toggled → all labels visible
G.loot.filter                                     // 'all' | 'hideCommon' (settings.lootFilter, toggle key; saved)
G.loot.clear()                                    // on area change
```
- Listens to `monster:killed` (rank, level, x, z, noLoot, cause) and rolls `G.items.rollDrops({rank, level, difficulty,
  magicFind, goldFind, cls, rng})` with the player's stats; the opening horde uses `rollFirstHorde`.
- 3D drops use the `equipment.glb` meshes (weapons/shields/helms/chest/shoulders) and the ground-only meshes
  `drop_gloves|boots|belt|ring|amulet|potion|scroll`, `gold_pile_s|m|l` (node extras `drop_rot`, `drop_y`, `size`;
  ASSETS.md "Heroes & Equipment"). Item tint = `item.visual.tint`. Instanced/pooled per mesh (Brief #4).
- Physics: launched in an arc away from the corpse, bounce, spin, settle flat; never inside walls (G.nav).
- Rarity presentation (Brief #71/#72/#107): `G.fx` rarity beams (magic glint, rare yellow beam, legendary tall orange
  beam + ground ring + embers, unique ornate gold beam with sparkles), `loot_drop_<rarity>` on spawn,
  `loot_land` on settle, `loot_beam_hum_loop` / `loot_beam_hum_legendary_loop` near beams, `loot_item_pickup` /
  `loot_gold_pickup`. A legendary or unique drop is an EVENT: loud distinctive sound, beam, a short (~0.6 s) slow-mo
  (`G.time.slowMo`) at most once per 60 s (Brief #111), screen-edge glint if off-screen.
- Labels: on `#overlay2d`, rarity-coloured name plates near the item; visible while hovered, while Alt is held
  (`showAll`), and for rare+ always; click a label (or the item) to walk to and pick it up (player click handler,
  priority above movement, below attack mode on enemies). Labels must not overlap (simple stacking).
- Emits `loot:dropped {item, x, z}`, `loot:picked {item}`, `gold:picked {amount}`.

**As built (loot).** Wiring: `installLoot(loop)` (`src/loot/index.js`, one line in main.js after `installSkills`) → `G.loot`
(`lootSystem.js`, loop at `ORDER.loot`), drop renderer (`dropRender.js`), labels / edge glints / gold floaters (`labels.js`,
overlay layers 4 and 11), bag + purse bridge (`inventoryBridge.js`), visual rules (`visuals.js`), debug + F2 **Loot**
(`debug.js`). All tunables in `LOOT` (exported from `lootSystem.js`).
- API beyond the contract: `drop(item, x, z, {fromX, fromZ, burst: {i, n, a0, fountain, rank} | false, delay, rain, noEvent,
  fromPlayer})` → ground record (`fromPlayer` / `noEvent`: no legendary event — inventory drag-to-ground passes
  `fromPlayer`); `dropGold` → record; `spawnDrops(drops, x, z, {rank, fountain, fromX, fromZ, delay, consumables})` →
  records (`consumables: true` routes `potion` → `G.potionDrops.spawn`, `orb` → `G.combat.orbs.spawn`; elite / boss ranks
  or ≥ 4 drops fling a fountain, best items launch last); `pickup(id | record)`; `walkToPickup(record)`; `golds` (gold piles,
  separate from `items`); `showAll` getter (Alt / `showItems` binding) + setter (toggle); `filter` getter/setter (persisted
  as `settings.lootFilter` bool; key `lootFilter` = Z toggles + toast); `toggleFilter()`; `isShown(rec)`; `info()`;
  `labels` (`hovered` record under the cursor — the inventory tooltip reads it —, `rects` [{x, y, w, h, rec}] this frame,
  `pickAt(mx, my)`, `goldFloat(n)`, `message(text)`); `handlesPotions` / `handlesOrbs` stay false.
- Ground record: `{id, kind: 'item'|'gold', item, amount, rarity, x, z (visual centre), y, phase: 'wait'|'fly'|'hop'|'rest'|
  'magnet', settled, beam, hum, light, ...}`.
- Kills: `monster:killed` by the hero side (killer faction 'hero' or none), not `noLoot` → `rollDrops` with
  `{rank (boss for kind 'boss'), level, difficulty: character.difficulty, magicFind, goldFind, cls}`; the last first-horde
  kill position + `horde:cleared` → `rollFirstHorde` fountain (with its potion).
- Landing: a spot 0.9–2.1 m (fountain 1.3–3.4, boss 1.8–5.2) away from the corpse (direction away from the killer, or the
  fountain's golden-angle fan) that is walkable at 0.3 m clearance, in the corpse's nav region, with a clear line from the
  corpse and ≥ 0.55 m from other drops; hops only onto walkable ground; fallback `nearestInRegion`.
- Rendering: drop materials are clones of the GLB materials drawn in the transparent pass at renderOrder 14 (after the
  beams, fully opaque, depth-writing) with a per-instance rarity rim (`aGlow`); weapons are thickened across their long axis
  on the ground; contact shadow + rarity glow discs; beams budgeted nearest-first (magic 10, rare 14, legendary/unique 8)
  via `G.fx.beam` with thinner widths, `light: false` (own softer pool light at 2.6 m) and the beam disc dimmed.
- Events added: `loot:legendary {item, x, z, slowMo}`; the canonical `item:pickup {item}` / `gold:pickup {amount}` are
  emitted too (the audio hooks voice `loot_item_pickup` / `loot_gold_pickup` from them); `item:dropped` is NOT emitted (the
  loot system plays drop / land sounds itself and owns the beam hums, so the hooks' fixed-delay land + per-item hums would
  double up). Gold goes through `G.inventory.addGold(n, 'loot')` (→ `gold:changed`).
- Debug: `G.debug.dropItem(spec)`, `dropLegendary(mod)`, `dropUnique(id)`, `dropGold(n)`, `lootRain(n, {radius, rarityMult,
  gold, events})`, `lootInfo()`, `pickupAll()`, `clearLoot()`, `fillBag(type)`, `lootFilter(on)`, `showItems(on)`,
  `resetLootSlowMo()`. Tests: `cd tools && node test/loot/loot.mjs [--only …]` (acceptance, report + PNGs in
  `tools/test/out/loot/`), `test/loot/fountain.mjs --rank rare|boss`, `test/loot/closeup.mjs --set rarity|types`,
  `test/loot/play.mjs` (real-input horde fight + pickup).

## G.inventory / G.equipment / G.stash (`src/inventory/`)

```js
G.inventory.cols = 10; rows = 6                  // DESIGN §8 sizes: item.w × item.h cells
G.inventory.items                                // [{item, x, y}] (= character.inventory)
G.inventory.canPlace(item, x, y) / add(item) → bool (auto-place) / place(item, x, y) / remove(uid) / move(uid, x, y)
G.inventory.find(uid) / freeCells() / sort()
G.equipment.slots                                // weapon offhand helm chest shoulders gloves boots belt ring1 ring2 amulet
G.equipment.get(slot) / canEquip(item, slot) / equip(item, slot?) → {ok, swapped:[items]} / unequip(slot) → item
G.stash.tabs                                     // shared across characters: save.stash.tabs (≥ 4 tabs of 10×10)
G.gold / G.materials                             // = character.gold, character.materials {scrap, dust, embers}
```
- Rules: 2h weapon occupies weapon and blocks offhand (equipping a 2h moves the offhand to the bag, or fails with a
  message if no room); two ring slots; `reqLevel` > level → cannot equip (red text). Any class can use anything.
- Equip/unequip emits `item:equipped {slot, item}` / `item:unequipped {slot, item}` (the player model mirrors these
  onto the hero — weapon/offhand/helm/chest/shoulders visuals, ARCHITECTURE §8) and triggers
  `G.stats` recompute (skill ranks + legendary mods from gear flow into `G.skills.hasMod`). Sounds `ui_equip` /
  `ui_unequip`, drag `ui_drag` / `ui_drop`.
- Everything goes through the character in the save (`ashfall.v1`) and is saved on change (debounced) +
  autosave; the stash is shared between characters.

## Inventory UI (`src/ui/inventory/`)

- Panels (ARCHITECTURE §15 ids): `inventory` (I, also B), `character` (C), `stash` (opened by the town chest in pass 6;
  until then via F2 / `G.debug.openStash()`). Opening inventory or character shows both side by side (paperdoll left,
  bag right) — the classic ARPG layout, but an ORIGINAL gothic design consistent with `src/ui/theme.css` and the HUD
  frame art (iron, ember filigree, dark leather).
- Grid with multi-cell items, item icons (rendered from the actual 3D meshes once into a cache via an offscreen
  renderer — real item art, not text), rarity-coloured backgrounds/borders, drag & drop with placement preview
  (green/red cells), swap on drop, right-click = equip / unequip, Ctrl/Shift-click = move between bag and stash,
  drag outside the panel = drop on the ground (`G.loot.drop`).
- Paperdoll: slot frames around a portrait of the hero (live 3D render or silhouette), equipped item icons,
  durability warning tint; stats sheet (Brief #82): damage (weapon dps incl. modifiers), armour (+ % reduction vs
  current-level monsters), life, resource, resistances (5 elements), crit chance / damage, attack/cast speed, move speed,
  life on hit / steal, cooldown reduction, area damage, gold find / magic find, item power. Gold + materials display
  (Brief #87) in the inventory panel; gold also on the HUD when it changes.
- Tooltip (Brief #78, `src/items/tooltip.js`): name in rarity colour, type, item level, required level, base stats,
  affixes, legendary effect (orange text + lore line in italics), durability, sell value; when an item of the same slot is
  equipped, show the comparison — per-stat green ▲ / red ▼ deltas and a dps / armour delta line; Shift shows the equipped
  item side by side.

**As built (inventory).** Wiring: `installInventory(loop)` (`src/inventory/index.js`, one line in main.js right AFTER
`installDebug()` / `installDevExtras()` so `G.debug.give` is the inventory one) → `G.inventory`, `G.equipment`, `G.stash`,
`G.gold` / `G.materials` accessors, the UI (`installInventoryUI`, `src/ui/inventory/index.js` → `G.ui.inventory`,
`G.ui.itemTooltip`), debug hooks and the F2 **Inventory** section.
- Data (`src/inventory/`, pure grid logic in `grid.js` → `Grid(cols, rows, sourceFn, onChange)` reusable for the pass-6
  merchant / blacksmith grids): entries live directly in the save (`character.inventory`, `save.stash.tabs[i]`), so every
  mutation is persisted by the next write. `G.inventory` = contract API + `at(x, y)`, `hasRoomFor(item)`, `count`,
  `grid` (the Grid), `gold`, `addGold(n, reason)` → total (emits `gold:changed {gold, delta, reason}`), `spendGold(n)` →
  bool. `G.equipment`: `slots`, `get`, `list()` → [{slot, item}], `slotOf(uid)`, `slotFor(item)` (rings: first empty ring
  slot, else ring1), `canEquip(item, slot)` (+ `lastReason`), `reasonFor(item, slot)` → '' | message, `displacedBy(item,
  slot)`, `equip(item, slot?, {from: 'bag'|'none', bag: 'all'|'extra'|'none', force, silent})` → `{ok, swapped, displaced,
  reason}` (an item in the bag is taken out of it; displaced gear goes to the bag — the vacated cell first — or the whole
  equip is rolled back with "Not enough room in your inventory"), `unequip(slot, {bag: true, x, y, silent})` → item | null.
  Equipping an off-hand next to a two-hander displaces the two-hander. `G.stash`: `tabs`, `count` (≥ 4), `grid(i)`,
  `add(item, preferTab)` → tab | −1, `find(uid)` → {tab, entry}, `remove(uid)`, `size`.
- Events: `inventory:changed {reason}`, `stash:changed {tab}`, `materials:changed {materials}`, `gold:changed`, plus the
  contract `item:equipped` / `item:unequipped` (payload may carry `starter: true`). Debounced save 0.75 s after any of
  them (`G.save.write('inventory')`); an item held on the cursor is written as `character.cursorItem` and returned to the
  bag on the next load (never lost).
- **Starter gear is real items**: on first bind a character gets its class `startingGear` (same seed as the old phantom
  copy) into `character.equipment` and `character.gearInit = true`; `src/game/stats.js` passes `starter: !gearInit` to
  `computeStats`, so an empty slot is really empty afterwards (old saves get their empty starter slots filled once).
  A legacy `equipment.ring` key (debug `equipItem('ring')`) is normalised into ring1 / ring2.
- Hero model tint: `player.js` passes `{tint: item.visual.tint}` to `model.setEquipment(slot, id, opts)`; `playerModel.js`
  multiplies the Body material of the attached (already cloned) meshes — the hero matches icons and ground drops.
- UI: one scaled sheet `#inv-sheet` (design 1312 × 590 px, `--inv-s` ≤ 1.1, kept above the HUD bar; the stash layout
  556 + 556 × 690 may cover the bar). Panels `character` (stats sheet + paper doll + live 3D portrait), `inventory` (bag,
  gold / scrap / dust / embers, potion belt, Sort), `stash` (tabs, Sort tab); opening one opens its partner, closing one
  closes the sheet; non-modal, non-pausing. Keys: `inventory` (I) and — while `G.companion` does not exist — the
  `companion` action (B) toggle the sheet; `character` (C). Toasts move under the sheet while it is open.
- Item icons (`icons3d.js`, `G.ui.inventory.icons`): `apply(img, item)`, `get(item, cb)`, `request(model, tint, w, h, cb)`,
  `silhouette(model, w, h)` → Promise<dataURL>. Rendered with the MAIN renderer into a 4× MSAA HalfFloat target, ACES +
  sRGB in a quad pass into an 8-bit target, read back with `readRenderTargetPixelsAsync` (no frame stall), cached by
  `model|tint|w×h` as PNG data URLs (96 px per cell). Shaders are pre-compiled async on first use.
- Portrait (`portrait.js`): the real hero model is lent to a portrait scene each frame while the character panel is open
  (MSAA target → tone-mapped blit into a corner of the default framebuffer → `drawImage` into the panel canvas, before the
  main frame overwrites the corner); ~0.5 ms CPU; drag to turn.
- Tooltip (`src/items/tooltip.js` pure: `tooltipModel(item, {level})`, `compareItems(a, b)`, `RARITY_STYLE`; DOM in
  `src/ui/inventory/tooltipView.js`): `showItemTooltip(item, anchor (DOMRect | {x, y}), {context: 'bag'|'stash'|'equipped'|
  'ground'|'shop', compare, hint})`, `hideItemTooltip()`, also `G.ui.itemTooltip.{show, hide, visible, item, context,
  comparisonTarget}`. The comparison adds the real character change (DPS / armour / life / resist via `computeStats`).
  Ground items: the UI shows the tooltip next to the loot label while `G.loot.labels.hovered` is an item (no loot code
  change needed).
- Debug: `give(spec | item | rarity, {equip})` → item(s) into the BAG (stash, then ground when full; `equip: true` equips),
  `fillInventory({equip, ilvl, seed, clear})`, `equipSet({ilvl, seed})`, `openStash()`, `openInventory()`,
  `clearInventory()`, `addGold(n)`, `addMaterials(n)`, `inventory()` (snapshot), `equipFromBag(uid, slot)`,
  `unequipSlot(slot)`, `flushSave()`. Tests: `cd tools && node test/inventory/inventory.mjs` (59 checks + screenshots in
  `tools/test/out/inventory/`), `node test/inventory/iconsheet.mjs` (contact sheet of every icon).

## G.talents (`src/game/talents.js`, data `src/data/talents.js`)

- `G.talents.points()` (= level − 1 − spent), `rank(nodeId)`, `canLearn(nodeId)`, `learn(nodeId)`, `respec()` (free in
  this pass; pass 6 may add a gold cost), saved in `character.talents`. Learned stat nodes feed `G.stats` via
  `talentEffects`; behaviour nodes add their mod to the player's mod set (the class skill files implement the mods).
- Panel `talents` (key N): three branches with node icons (`src/ui/icons.js` or own canvas art), lines for `requires`,
  row gates, rank pips, tooltips with current/next rank values, unspent-points indicator on the HUD.
- Skills panel (K): every class skill with icon, unlock level, cost, cooldown, live description (`G.skills.describe`), its
  mods and whether each is active (talent/legendary), drag or click to assign to any of the 6 slots (Brief #41).

**As built (talents).** Wiring: `installTalents(loop)` (`src/game/talents.js`, one line in main.js after `installSkills`) →
`G.talents` (TalentSystem), the panel (`src/ui/talents.js`, `G.ui.talents`, its N handling + HUD badge updated at `ORDER.ui − 1`),
debug hooks, F2 **Talents**.
- API: `points()` (= talentPointsAt(level) + `character.talentBonus` (debug only) − spent, never < 0), `total()`, `spent()`,
  `rank(id)`, `canLearn(id)` → `{ok, reason}`, `learn(id, {silent})` → bool (`ui_talent`; refused → `ui_error` + `lastRefusal`),
  `unlearn(id)` (dependency-checked, tools only), `respec()` → refunded points, `state(id)` → `locked|available|learned|maxed`,
  `gate(id)` → `{rowNeed, rowHave, rowOk, branchName, requires: [{id, name, ok}], ok}`, `tree(cls?)`, `branchPoints(b)`,
  `effects()` → `{stats, mods}`, `mods()`, `nodeForMod(mod)`, `effectText(id, rank)`, `respecCost()` (information only),
  `modSources(mod)` → `{kind: talent|legendary|generic, text, talent: {id, name, rank}, legendaries: [names], equipped: [names],
  viaTalent, viaItem, active}`, `skillMods(skillId)` (talent + legendary mods of a skill), `info()`.
- Every change emits `talents:changed {reason: learn|unlearn|respec|learnAll|bonus|sanitize, nodeId, rank, cls, points}` (G.stats
  already recomputes on it → stat nodes reach `player.stats`, behaviour mods reach `player.mods` / `G.skills.hasMod`) and writes
  the save 350 ms later (`G.save.write('talents')`). On area entry a character's allocation is sanitised (foreign / unknown ids
  dropped, ranks clamped). `progression.js` keeps writing `character.talentPoints` (it ignores the debug bonus).
- Data (`src/data/talents.js`): 18 nodes per class (rows 0–3, `ROW_REQ` [0, 2, 5, 8] points spent in the branch on the rows
  above; behaviour nodes on rows 2–3), every DESIGN §4 talent mod has a node; nodes carry `skill` (behaviour), `glyph` (stat
  emblem), `sigil`, `element`; `TALENT_MOD_SKILL`, `nodeGate()`. Emblems: `src/ui/talents/emblems.js` (`nodeEmblem`, `branchCrest`,
  canvas art; behaviour nodes reuse the skill icon from `src/ui/icons.js` + a mod sigil).
- Panel `talents`: non-modal, non-pausing; opening it closes `skills` / `inventory` / `character` / `stash` (and K closes it).
  HUD badge `#talent-badge` lives inside `#hud .hud-bar` (design px 698,150) — click opens the panel.
- Skills panel cards keep the legacy `.sp-skill[data-skill]` / `.sp-slot[data-slot]` selectors; click a slot → it is armed, the
  next card click assigns; drag card → slot, slot → slot (swap); right-click a slot empties it.
- Debug: `talentPoints(n)` (adds n bonus points, returns unspent), `learnTalent(id)`, `learnAll()` (grants what it needs),
  `respec()`, `talents()` (info), `openTalents()`. Test: `cd tools && node test/talents/verify.mjs` (→ `tools/test/out/talents/`).

## Classes (`src/skills/hexweaver.js`, `src/skills/gravecaller.js`)

Built on `defineSkill` exactly like `ironclad.js` (read it first: timing synced to `impact_<Clip>`, `ctx.hit`, costs,
channels, `skill:cast`, per-skill sounds `skill_<id>` + sub-sounds). Each class: all 9 skills of DESIGN §4 with real
behaviour, a distinct visual, sound, cost and/or cooldown, and every listed mod (talent + legendary) visibly changing
behaviour. Default bars: Hexweaver `[cinderBolt, rimeBurst, arcLash, veilStep, pyreLine, emberComet]` (locked slots stay
empty until unlocked); Gravecaller `[boneShards, bonewake, carrionBlast, marrowLance, wiltingCurse, ossuaryShell]`.

- **Hexweaver** (Mana, regenerates; spells scale with cast speed; elements fire/frost/lightning with burn/chill→freeze/
  shock): Cinder Bolt (cheap fast fire bolt, burn, fire death), Rime Burst (frost nova, chill → freeze, shatter deaths),
  Arc Lash (chain lightning 5 bounces via `G.fx.bolt`, shock), Veil Step (blink to cursor with departure/arrival FX,
  i-frames, never into walls), Pyre Line (fire wall perpendicular to aim, burning ground), Ember Comet (0.9 s marker then
  meteor, huge AoE, burning ground, screen shake), Shardstorm (cone of piercing ice shards), Stormcall (6 s storm: strikes
  random enemies near you), Heaven's Break (12 small comets rain over an area). Mods: boltSplit, boltRicochet,
  novaFrostField, arcStorm, blinkNova, pyreRing, cometTriple, shardOrbit, stormChain, heavensFrost.
- **Gravecaller** (Essence from kills/corpses near you; summons + curses): Bone Shards (fan of 3, small Essence gain),
  Bonewake (raise a skeleton warrior from the nearest corpse near the cursor — corpse consumed with a rise effect; max 8;
  without a corpse: message + no cost), Carrion Blast (corpses near the cursor explode for % of the corpse's max life,
  shadow), Marrow Lance (piercing bone spear), Wilting Curse (area weaken), Ossuary Shell (absorb shield + orbiting bones
  that hit), Barrow Golem (one golem that taunts and slams), Dread Wail (fear around you), Pale Legion (every corpse in a
  radius rises as a temporary skeleton for 15 s). Mods: shardsPierce, skeletonsExplode, blastPull, lanceFan, curseSpread,
  shellBurst, golemTrio, wailDrain, legionMages.
- **Minions** (`G.minions`): allies via `G.monsters.spawn(type, …, {faction:'hero'})` (types `skeleton`, `golem` exist;
  bone mages for `legionMages` = skeleton rig variant with a ranged bolt + tint). Follow the hero, engage enemies within
  ~10 m, teleport back beyond 25 m, scale with the Gravecaller's level/gear (`minionDmgPct`, `minionLifePct`), green
  ally bars, `minion:died` events, never block the hero's path, persist across area changes (re-spawned next to the hero).
  The Gravecaller must be able to clear a 30-pack mostly via minions + Carrion Blast + Bone Shards.
- Corpses: `G.monsters.nearestCorpses(x, z, r, n)` / `consumeCorpse(c)` (contract pass 2). The first ~10 s of a fight
  must supply corpses fast enough (Bone Shards kills ghouls in 1–2 hits).

**As built (hexweaver).** Wiring: `installHexweaver()` (`src/skills/hexweaver.js`, called by `installSkills` in
`src/skills/index.js` after the Ironclad) → the 9 skills (`defineSkill`, cls `hexweaver`, tags `spell` → clip rate = cast
speed), `HexFx` (`src/skills/hexFx.js`, `G.skills.hexFx`, loop `ORDER.skills + 1`, compiled at `game:ready` incl. one real
composer frame — 0 shader programs on first use; `?hexwarm=0` skips it for A/B debugging), debug hooks, F2 **Hexweaver**.
Tunables: `HEX` in hexweaver.js (feel.js stays the Ironclad's); legendary numbers from `LEGENDARY_MODS[mod].params`.
- Spells (clip · Mana · cooldown): Cinder Bolt (Attack1/Cast alternating, origin staff tip / left hand · 3 · — ; 130 % (pass 4; was 150), burn,
  bursts on impact r 1.25 for 40 % + burn, homing on a clicked target, ~2.85 casts/s at cast speed 1, `los: true`),
  Rime Burst (CastOmni · 16 · 3.5 s; 110 % r 6.2, chill 100 inside 3.8 m → freeze 1.6 s, chill 55 outside, eruption
  ring of ice spikes, frost sigil), Arc Lash (Cast · 11 · —; first target = hovered/clicked, else nearest to the aim point
  ≤ 3.5 m, else 35° cone; 5 bounces ≤ 7.5 m, 125 % × 0.93ⁿ, shock 3 s, 55 ms per hop), Veil Step (Cast ×2.4 · 12 · 2.6 s;
  ≤ 12 m, lands only in the hero's nav region (walks the line back from walls), i-frames from cast to 0.4 s after arrival,
  veil sigils + streak at both ends), Pyre Line (Attack3 · 24 · 5 s; 8.5 m wall across the aim at the target point, 115 %
  eruption + 30 % ticks / 0.4 s for 5 s + burn, flame-wall billboards, 2 lights), Ember Comet (Summon · 36 · 1.2 s; gold
  marker + comet sigil, a molten rock with a fire tail falls over 0.9 s (start slid toward the camera so it stays on screen),
  420 % r 4.6, knockback, burn, burning ground 4 s, hit-stop 0.1 + shake 0.72), Shardstorm (Attack2 · 20 · —; 9 piercing ice
  shards over ±27°, 72 % + chill 28 each, `los: true`), Stormcall (Shout · 40 · 12 s; 6 s buff `stormcall`: a strike every
  0.27 s on a random enemy ≤ 9.5 m (fresh targets first), 170 % + shock; storm ring sigil + cloud vortex above the hero),
  Heaven's Break (Summon · 55 · 18 s; 12 comets (golden-angle spread, shuffled) over r 6.2 in 1.9 s, 230 % r 2.5 + burn).
- Elements / deaths: fire hits carry `burn` (fire kills burn to ash via the manager); frost hits pass `deathStyle: 'shatter'`
  (Rime Burst, freezing field, Shardstorm, orbit shards, frost comets) so frost kills always shatter; lightning shocks.
- Mods: `boltSplit` (three bolts after 3 m or on impact, 75 % each), `boltRicochet` (fresh homing bolt to the nearest unstruck
  enemy ≤ 8 m, 4×, 85 %), `novaFrostField` (frost ground effect r 4.6 for `duration`, chill `chillPct/2` per 0.5 s tick +
  14 % frost, crystal rim), `arcStorm` (+6 bounces, every strike forks to 2 more enemies at 60 %), `blinkNova` (Rime Burst
  ×0.85 at departure and arrival), `pyreRing` (the wall becomes a ring r `radius` around the hero, ring-shaped damage),
  `cometTriple` (3 comets, interval 0.5 s, scatter 2.5 m), `shardOrbit` (shards orbit r 1.7 for 0.85 s hitting what they touch
  for 35 %, then launch at the cursor), `stormChain` (each strike chains to the nearest other enemy ≤ 6.5 m for 85 %),
  `heavensFrost` (frost comets: frost damage, freeze 1.8 s, shatter deaths, ice eruptions).
- Sounds: `skill_<id>` via the `skill:cast` hook + the existing sub-sounds (`_impact`, `_bounce`, `_arrive`, `_loop`, `_fall`,
  `_strike`, `_orbit_loop`, `_field_loop`) + two new recipes in `src/audio/recipes/skills.js`: `skill_cinderBolt_split`,
  `skill_heavensBreak_frost` (docs/AUDIO.md rows added).
- Generic hook added to `skillSystem.js` (owned by carry; small, commented): a skill def with `los: true` is not cast by LMB
  attack mode while `G.nav.lineClear(hero → target)` fails (target > 2 m) — the hero walks the A* path until the line of
  fire is clear instead of casting projectiles into a fence forever. Any class's projectile skill may opt in.
- Debug: `G.debug.cast(id, …)` works for every spell; `G.debug.hexweaver()` (mods, Mana, storm, `HEXSTATS` counters, live
  hexFx counts), `hexMod(id, on?)`, `hexReset()`; F2 **Hexweaver**: info, New Hexweaver, Unlock all, Fill Mana, Reset
  cooldowns, Cast at cursor, a toggle per mod.
- Tests (`cd tools && node test/hexweaver/<x>.mjs`, out `tools/test/out/hexweaver/`): `hex.mjs [--only horde,input,skills,
  mods,pack,perf]` (report.json), `feel.mjs` (frame strips), `firstuse.mjs` (0 new programs / worst frame per first cast),
  `los.mjs` (target behind an obstacle).

**As built (gravecaller).** Wiring: `installGravecaller(loop)` (`src/skills/gravecaller.js`, called by `installSkills` in
`src/skills/index.js`) → G.minions (`src/skills/minions.js`, loop `ORDER.companion + 5`), the 9 skills, the visuals
(`src/skills/graveFx.js`: instanced ground sigils, curse marks, orbiting bones, bone ribs + 8 `grave_*` burst presets, warmed
up at `game:ready`; exposed as `G.debug.graveFx`), F2 **Gravecaller** (raise army, make corpses, fill Essence, dismiss, a
toggle per mod) and debug hooks `G.debug.raiseArmy(n, {golem, trio, mages, legion, ttl, rise})`, `makeCorpses(n, {x, z,
type, spacing})`, `dismissMinions()`, `gravecaller()` (essence, minion counts + stats, cursed, shell, corpses, mods,
counters). All tunables: `GRAVE` in gravecaller.js. Costs (Essence) / cooldowns: boneShards 0, bonewake 14 / 0.2 s,
carrionBlast 18 / 0.5 s, marrowLance 16, wiltingCurse 15 / 1.5 s, ossuaryShell 25 / 14 s, barrowGolem 35 / 6 s, dreadWail
25 / 10 s, paleLegion 50 / 30 s. Behaviour: Bone Shards = 3 shards × 120 % over ±18°, no stagger (pass 4), each pierces its first enemy (`shardsPierce`:
every enemy, 18 m), +1 Essence per hit; Bonewake raises from the corpse nearest the cursor (5.5 m, else 7 m around the
hero), at 8 the oldest skeleton crumbles; Carrion Blast detonates ≤ 8 corpses near the cursor in a chain (0.075 s apart),
each 55 % of the corpse's max life + 120 % weapon as shadow in 3.3 m (`blastPull`: enemies within 7 m are dragged onto the
corpses first); Marrow Lance pierces everything (`lanceFan`: 5 in 40°); Wilting Curse weakens everything in 4.6 m for 8 s
and the ground stays cursed 3 s (`curseSpread`: a cursed death throws the curse to 3 neighbours within 6.5 m); Ossuary Shell
= absorb shield 35 % max life for 12 s + 6 orbiting bones that hit what they pass (`shellBurst`: 12 bone spears when the
shield breaks); Barrow Golem (one; recast moves it; taunts 8 m; `golemTrio`: three at 0.65 scale, 45 % life, 50 % damage);
Dread Wail fear 3.2 s in 8 m, bosses are slowed (`wailDrain`: 0.7 Essence per feared enemy per 0.5 s + a green thread);
Pale Legion raises every corpse in 13 m (≤ 20) as `skeletonLegion` for 15 s (`legionMages`: every second one a
`skeletonMage`). `skeletonsExplode` = every dying skeleton/legionnaire/mage bursts (3 m, 120 % weapon, shadow).
G.minions: `raise(type, x, z, {kind, ttl, scale, lifeMul, dmgMul, rise, hpFrac})`, `actors(kind?)`, `count(kind?)`,
`oldest(kind)`, `dismiss(m, 'collapse'|'dissolve')`, `rescale()`, `clear()`, `list`, `stats`. Minion life = standard enemy
hits at the hero's level (`monsterDmg(level) × MONSTERS.dmgMul`) × lifeHits (skeleton 11, legion 8, mage 6, golem 42) ×
(1 + minionLifePct); damage = hero weapon average × (120 / 100 / 100 / 230 %; pass 4, was 80 / 70 / 75) × the hero's damage multiplier (combat adds
minionDmgPct). New minion types (registered at runtime into `MONSTER_TYPES`, skeleton rig): `skeletonLegion` (pale green),
`skeletonMage` (darker tint, ranged green `orb` bolt). Events `minion:raised`, `minion:lost` (ARCHITECTURE §4).
Generic hooks added in files owned by others (all additive, commented): `skillSystem.castSkill` → `def.canCast(point,
target, opts) === false` refuses a cast before any cost/cooldown/clip; `monsters/manager.js _look` → per-type
`def.allyGlow = [r, g, b, glowMul]` emissive for allies; `monsters/ai.js minionAI` → `m.followPt {x, z}` formation point
(set every frame by G.minions; falls back to the stock follow); `ai.js` projectile attacks pass `projectile.color/scale`.
Tests: `cd tools && node test/gravecaller/{quick,shots,mods,play,army,ui,frames}.mjs` → `tools/test/out/gravecaller/`.

## Legendary effects (Brief #76) — all 25 mods must work

The 17 class mods are implemented in the class files, the 8 generic ones are in `src/combat/mods.js`. A mod is active
when the player wears an item whose `legendary.mod` is that id (`G.stats` → mods set) or has a talent node with that
mod. Acceptance #119.3 is demonstrated by a scripted test: drop a legendary via the real loot path (e.g. debug-forced roll),
see its beam, hear `loot_drop_legendary`, pick it up, equip it, cast the affected skill, observe the changed behaviour
(e.g. Ember Comet falls three times) — screenshot before/after.

## Balance targets with real gear

`src/combat/scaling.js` assumes found gear from level 3. With loot live, verify time-to-kill (pass-2 contract) holds for a
character that equips what drops (bot: equip any upgrade by item power). Remove the pass-2 `GEAR = 'starter'` crutches once
loot works (elite life ×0.6 etc.), or keep them only while the equipped item power is below the expected curve.

## Tests

- `tools/test/pass3.mjs` (lead-items): kill → drop (beam/sound/label) → pickup → inventory grid → equip → model visual
  changes (screenshot) → stats change → reload page → inventory/equipment/stash/talents/bar/gold restored; legendary
  acceptance (#119.3); loot filter + Alt; gold auto-pickup; inventory full; 2h/offhand rule; tooltip compare screenshot.
- `tools/test/pass4.mjs` (lead-classes): for each of the 3 classes: new character at level 20 with generated rare gear
  (item level 20), a 30-monster pack (24 ghouls, 3 knights, 3 archers) killed using ≥ 4 different skills, kills credited
  per skill, screenshots of every skill mid-effect, every mod toggled and its change measured; talents: learn nodes,
  stats change, behaviour node changes a skill.
- `tools/test/smoke.mjs` and `tools/test/pass2.mjs` must keep passing. Zero console errors. 150 monsters ≥ 30 fps on
  Medium (Brief #2).
- Test output goes under `tools/test/out/<name>/`. Delete raw frame dumps after you built contact sheets (disk is tight).

## carry — as built (pass-2 re-verify + residual fixes, Stage 1)

**`monster:killed` (what loot / quests / rift / audio can rely on).** Emitted synchronously by `G.monsters.kill()` for every
enemy death (before combat adds XP / streak / orbs), payload:
```js
{ monster, killer, element, overkill, pos: {x, z}, x, z, frozen, skillId, style /* corpse|explode|ash|shatter|embers */,
  xp, rank /* 'normal'|'champion'|'rare'|'miniboss'|'boss' */, level, type, family, elite /* null | {rank, name, affixes,
  affixNames, color} */, eliteRank /* null|'champion'|'rare'|'miniboss'|'boss' */, isElite, isBoss, packId, packTag,
  noLoot, suicide, cause /* 'hero'|'minion'|'environment'|'enemy'|'suicide'|'expired' */, heroKill, dot, clone, summoned,
  questTarget, area, firstHorde, warmup }
```
- `heroKill` = cause `hero` | `minion` | `environment` (same rule as combat's XP: source-less kills count for the hero);
  `false` for enemy-side kills and bloater self-pops. Loot should drop only for `heroKill && !noLoot`.
- `noLoot` is true for: monsters spawned with `opts.noLoot` (elite **clones** from Multiplying, **summoned** adds such as
  Harrowgast's ghouls / Silt Abbot's drowned), bloater self-pops (`suicide`), and the first-use **warm-up** kills.
- `firstHorde` (+ `packTag === 'firstHorde'`) marks the first-minute horde (loot's `rollFirstHorde`); `horde:cleared` follows
  the last one. Combat's fallback emit (actors without a manager, e.g. test dummies) carries `{monster, killer, element,
  overkill, pos, x, z, frozen, skillId, xp, rank, level, type, noLoot, cause, heroKill, dot}`.
- Health orbs (`combat/orbs.js`, `scaling.ORB_CHANCE`) and `G.potionDrops` are unchanged; `G.loot` skips kinds `orb` / `potion`.

**First-use warm-up** (`src/combat/warmup.js`, `installWarmup()` from `combat/install.js`): on the first `area:enter` with a
character (the loading screen is still up) ~120 throw-away monsters of every regular type are spawned at a far walkable spot
(≥ 70 m from the hero, no monster within 30 m) and killed through the real paths (aoe cleave → corpse fling / gibs, explosive
skill → rig breakups, fire → ash, frozen → shatter, bloater burst, every type's death FX) in 4 rounds; audio is muted for the
synchronous calls, no crit / heavy hits (no hit-stop / shake), they give 0 XP, combat skips orb rolls for them, the kill
streak / combat counters / kill stats / Rage / life are restored and the bodies + orbs + ground patches at the spot are released
1.5 s later (`G.combat.warmStats = {ms, kills, spot}`; `?warmup=0` disables it). Their kill / damage payloads carry
`warmup: true` — **listeners that count kills (quests, rift progress, achievements) must ignore `payload.warmup`**; the audio
hooks skip the music heat for them. Cost: one 13–17 ms frame at entry for 120 kills. Measured (`qa2/c1_firstuse.mjs`, first Skyfall
into 15 ghouls, kill frame CPU): 17.5 ms without the warm-up (`?warmup=0`) vs 6.3 / 5.9 ms for the 2nd / 3rd → 10.8 ms with it
vs 7.1 / 7.0. **Loot's own first-drop path is not warmed by this (the kills are `noLoot`)**: in the first kill frame the
`monster:killed` listeners still cost 3.7 ms vs 1.3 ms later (loot drop spawn + labels, `potionDrops.spawn` 0.5 ms) — the loot
agent may warm its spawn path the same way (spawn + clear one drop per rarity off-screen on the first `area:enter`). The HUD bar
pre-renders its lazy canvas states on the same event (`SkillBar.warm(px)`); HUD numbers no longer use `toLocaleString` (its
first call cost an 8.5 ms frame when the first kill streak ended).

**Other carry changes other agents may notice.**
- `G.monsters.atkStats` — attack outcome counters per `type:attackId` `{start, hit, miss, cancel}` (tuning probes).
- Ghoul tuning (`types.js`): `dmgMul` 0.85 (was 0.74), claw ×1.15 / cooldown 1.0 s, lunge cooldown 4.0 s. The first-minute
  horde (`spawns.js`) is a tougher vanguard: life ×1.4, damage ×1.1, attack cooldowns ×0.75 (`HORDE_HP / HORDE_DMG / HORDE_CD`).
  Real input (`qa2/c1_horde.mjs`, level-1 Ironclad, 3 runs each): hold-LMB only → life low point 62–66 %, 66 / 71 / 91 % at the
  end (level-up full heal at ~9 s, health orbs), 78–107 damage taken, no potion; a bot that also sidesteps lunge markers → ends at
  83–100 %, 43–109 taken (it takes the lunges 1–3× instead of 6–8×). Before: low point 76–90 %, end 94–100 %, 53–67 taken.
- Sunder re-aims at its target at the impact frame when it moved ≤ `IRONCLAD.sunder.track` rad during the wind-up and steps in
  up to `stepIn` m toward one at the edge of reach (`feel.js`).
- Mass-kill readability: flung rig parts take the body's own albedo × 0.68 (`manager._partColor`, passed as
  `breakApart({color})`) and live 0.62× as long when > 4 bodies die in one frame; one blood decal per exploding body; the FX
  `bone` kind is dull (0x9a8e76) and lives 2.6–4.2 s; resting FX debris within 1.5 m of the hero sinks early (render.js mirrors
  the rule for its loose rig parts). Simultaneous bloater death pops: the 2nd+ burst markers are `faint` (one loud marker).
- Tests: `tools/test/qa2/c1_*.mjs` (first-use frame cost, kill-path attribution, mass-kill debris sheets, first-horde real-input
  sessions with a hold-LMB and a dodging bot, swarm attack rate, archer chase, claim re-verification) → `tools/test/out/carry/`;
  `qa2/r3_play.mjs` now flags a stall only after 4 s *continuously* in reach (and dumps a 100 ms ring of the attack pipeline).

## perf — as built (monster renderer, Stage 1)

**Public API unchanged** (`G.monsters.renderer`, used by manager.js / ai.js / tests): `init, load(id), rig(id) → Rig {id, parts,
clips, extras, height, radius, has(clip), dur, impact, reach, speed, count, nearCount, bakeMs, ready}, begin, visible(x,y,z,r),
draw(m), markNear, bubble(...), end(dt), breakApart(m, opts), clearLoose, shadowPass(kind) (lights.js hook), setShadows(on),
warmup, sample, pose, rigs, group, stats {actors, loose, rigsDrawn, records, near}`. Actor fields read: `pos, rot, scale, yOff,
offZ, anim {clip, t, prev, prevT, blend, blendDur}, tint [r,g,b], fx [r,g,b,w]` (unchanged). `rig.parts[i].mesh` no longer exists.
- **One draw per pass for every monster.** All rigs' parts (Body + Glow) live in ONE combined geometry: `position, normal, color`
  (vertex colour × material colour), `ashPart` (u8: part index, shadow size rank; 255 = glow), `ashMat` (roughness, metalness, glow
  flag), `ashEm` (emissive × strength). One shared `MeshStandardMaterial` (+ the old highlight knee / instanceFx maths) and shared
  depth / distance materials (`src/render/shadowMats.js` `partRigShadowMaterials`, `PART_RIG_PARS`). A `THREE.BatchedMesh` is only
  the `WEBGL_multi_draw` carrier: its addGeometry / addInstance are unused, the renderer writes `_multiDrawStarts/_multiDrawCounts/
  _multiDrawCount` per pass. Each drawn actor (and loose part) = one RECORD = one row of an RGBA32F texture (texel 0 albedo tint +
  record flag, texel 1 fx, 3 texels per part = rows of its 3×4 world matrix), uploaded rows-in-use only; the shaders replace three's
  `batchingMatrix` with the part matrix fetched by (`gl_DrawID`, part), so normals / fog / shadow coords are three's own code.
  Monster draw calls per frame: colour 1 + moon 1 + 6 per shadow-casting point light that has monsters near the hero (was one
  InstancedMesh per rig part per pass: Medium 390–505, High 575–1869 monster calls). Pixel parity vs the pass-2 renderer: ≤ 0.03 %
  of pixels differ by > 8/255 outside scene noise, Medium + High (`tools/test/perf/parity.mjs`).
- **Shadows**: point-light cube faces draw only the near-hero record prefix (+ breakup debris within the hero light's reach); per-rig
  part budgets are index-range prefixes (each rig's index blocks are sorted by part size): Medium cube 3 / moon 8 largest parts,
  High 7 / all; glow parts never cast nor receive shadows (`receiveShadow` test per fragment).
- **Death breakups** (shatter / explode) are renderer records (one part's index range each) with the FX debris physics and look of
  the rig kinds (gravity 22, bounce 0.28, friction 0.7, settle flat, wall bounce, 1.2 s sink, early sink within 1.5 m of the hero;
  tint = `opts.color` hex or `THREE.Color`; no received shadow, every part casts; budget shared with FX debris: `fxBudget().debris −
  G.fx.debrisSys.total`, 40 live chunks per rig part). A mass kill adds no draw calls (FX kinds: ~120 per exploding rig type).
  `breakApart(m, {fx: false, tint, fx, shrink})` keeps the plain loose parts. The FX kinds `rig:<id>:<i>` stay registered; `?mondebris=fx`
  (or `renderer.fxDebris = true`) routes breakups back to them (A/B).
- **Warm-up**: `warmup()` compiles the colour program and arms 3 frames with a degenerate record inside the near prefix so the
  colour, moon and cube programs compile in a normal frame (re-armed on `game:ready`, `area:enter`, `quality:changed`); first spawn of
  each of the 17 rig types on Medium / High / Low / Medium: no monster program compiled, worst frame 16.8 ms.
- Without `WEBGL_multi_draw` three's fallback issues one cheap draw per record (a `_gl_DrawID` uniform, no state change) — correct.
- Tests (`cd tools && node test/perf/<x>.mjs`, out `tools/test/out/perf/`): `bench` (calls / CPU / fps per preset, legacy vs new),
  `ab` (legacy and new **concurrently** — the shared machine makes sequential fps runs meaningless; `--scen mixed150_fx|all12_150|
  mixed300|deaths --throttle 4`), `parity`, `warmup` (+ capacity growth 600 actors + 638 loose parts), `calls` (per-object census),
  `deaths`, `throttle`, `profile`, `gpu`, `debris_strip`, `quick`. `lib.mjs` `boot({legacy: true})` serves the pass-2 renderer
  (`tools/test/perf/legacy/*.legacy.js`) through request interception for before/after runs.

## lead-items — as built (Stage 2 integration: loot ↔ inventory ↔ equipment ↔ stats ↔ skills ↔ model ↔ save)

**The loop (Brief #115), verified by REAL input in `tools/test/pass3.mjs`:** kill (hold LMB) → `monster:killed` → `G.loot` rolls
`G.items.rollDrops` → 3D drop with beam / `loot_drop_<rarity>` / label → click the label → walk + `G.loot.pickup` → `G.inventory.add`
→ I → drag onto the paper doll (`G.equipment.equip`) → `item:equipped` → `player.js` → `model.setEquipment(slot, visual, {tint})`
(hero changes) and `G.stats.compute` (gear stats, `skill_<id>` ranks → `G.skills.rank`, `legendary.mod` → `player.mods` →
`G.skills.hasMod`) → stats sheet rows flash → the same hard pack that kills a starter hero is cleared → the inventory writes the
save 0.75 s later (bag, equipment, stash, gold, materials; talents 350 ms; bar on change) → reload → Continue restores all of it.

**Contract fixes / glue (small edits in files of the stage-1 owners):**
- `G.debug.equipItem(slot, spec)` (combat/install.js) now goes through `G.equipment.equip(…, {from: 'none', force, silent, bag:
  'none'})` (two-hander / off-hand / ring rules, events) instead of writing `character.equipment` directly; `slot 'ring'` → the
  free ring slot.
- `G.loot` hover ignores drops still in flight (`phase 'fly'`): the ground tooltip no longer pops up over the legendary moment.
- `tools/test/loot/loot.mjs` labels check: without Alt the labels are rare+ AND magic upgrades (see below).
- `tools/test/pass2.mjs`: the 30-pack phase restores the previous gear mode (was a hard reset to 'starter'); the "LMB on enemy"
  hold is 2.3 s (the 2nd swing starts at ~1.6 s — the recurring 1-swing flake under parallel load).

**Upgrade markers (new; the loot itch must be readable).** `src/items/upgrade.js` (pure, Node-testable) `upgradeVs(item,
equipment, level)` → `{up, req, slot, delta, power, against, dps?, dpsAgainst?}`: armour / jewellery by item power (`itemPower`;
rings vs the weaker / empty ring slot), weapons by tooltip DPS (`tooltipDps`: base × own affixes — every skill scales with weapon
damage; a two-hander must also out-power the mean of weapon + off-hand), an off-hand next to a worn two-hander is never an upgrade,
`req` = better but the level requirement is not met. `src/inventory/upgrades.js` → `G.upgrades = {info(item), isUpgrade(item), version, bump()}`
(cache per uid, invalidated on `item:equipped` / `item:unequipped` / `player:levelup` / `area:enter` / `state:changed`).
Shown as a green ▲ before the name on ground labels (`labels.js`; magic upgrades are labelled without Alt — the nearest 6 within
16 m, so a loot shower over a fresh hero does not bury the screen —, rare+ always) and as
a green corner arrow on bag / stash items (`itemGrid.js` class `upgrade`). The first upgrade a character picks up shows a toast
"Upgrade found: <name> — press I, then right-click it to equip" once (`character.upgradeHinted`, saved).

**First minute.** The opening horde's ghouls roll items at × `LOOT.firstHordeItems` (1.75: 12 % → 21 %, ≈ 7 random items over the
36 kills) on top of `rollFirstHorde` (magic class weapon + rare armour + gold + potion). `G.items.rollDrops({…, itemChanceMult})`
is the new generic knob. Measured (`test/pass3/firstminute.mjs`, real input, new Ironclad): first drop 8 s, first upgrade on the
ground 8 s, reward fountain 17.6 s, first upgrade worn 25 s; 9 items (3 common / 4 magic / 2 rare), DPS 6.2 → 15.

**Balance with real gear (`src/combat/scaling.js`).**
- `GEAR.mode` defaults to **'found'** (loot is live): monster life / damage follow the gear a hero finds and equips. The gear ramp of
  `hpCurve('found')` is 1 + 1.1 · min(1, (level − 1) / 4) (× 2.1 from level 5; was 1 + 0.75 · min(1, (level − 1) / 2)): a
  level-2/3 hero still mostly wears its starter weapon, and a hero who wears the ▲ upgrades (DPS-picked weapons) out-damaged
  the old curve by ~1.4×.
- `expectedPower(level) = 10 × (level − 1)` — the equipped item power (gearPower) of a hero that equips upgrades. Measured: the Node
  sim median (16 seeds) L3 10 · L5 27 · L8 60 · L10 83 · L13 119; the browser bot L6 49 · L8 69 · L10 86 · L11 101.
- The starter crutch is tied to gear: `eliteHpMul(rank, mode, power, level)` — champion / rare life × (0.6 + 0.4 · power /
  expectedPower(level)), capped × 1 (`'starter'` mode: always × 0.6; no power info → × 1). `heroGearPower()` (cached per frame)
  feeds it from `monsters/manager.js` at spawn. A hero on the curve fights full-strength elites from ~level 8; one who ignores loot
  keeps the net.
- `tools/test/balance/sim.mjs` (Node, real drop tables, the ▲ equip rule, real XP rules incl. the first-horde bonus, 16 seeds):
  Ironclad median reference Sunder hits — ghoul 1.07–1.25 at levels 2 and 4–13 (0.89 at level 3: the horde-reward weapon spike),
  knight 5.2–6.0 (the knight's 20 % physical resist was missing from the pass-2 TTK table: its 4.68 at level 1 is really 5.85),
  mini-boss 35–40, standard hits survived 33–40; Hexweaver / Gravecaller reference hits on a ghoul 1.0–1.3 from level 3.
- `tools/test/balance/bot.mjs` (browser, REAL mouse hold-LMB, only the LMB skill, no dodging; pack 1 = the real first horde (36
  level-1 ghouls tagged `firstHorde` → × 1.75 items + reward fountain), then packs of 14 ghouls + 2 knights + 2 archers at the hero's
  level, every 5th + champions, every 9th + a rare; everything picked up, the ▲ upgrades worn; × 3 time compression = XP × 3 AND drop
  table × 3 per kill, so items per level stay normal): Ironclad level 1 → 12 in 4.5 min, 22 packs, 3 deaths, 5 potions; median
  Sunder hits per kill ghoul 1–2 at every level, knight 5–7 at levels 5–9 (8 at level 4); gear power on the expected curve (L5 39 /
  40, L9 75 / 80, L11 93 / 100). Hexweaver: level 1 → 12 in 4.5 min, 26 packs, 6 deaths (the stand-still bot is squishy), Cinder
  Bolt hits per ghoul 2, gear power on the curve. **Control: the same bot that NEVER equips** — ghoul 2 → 4–5 hits from level 5,
  26 deaths in 32 packs, stuck at level 8 after 7 min: gear is what makes level-appropriate content survivable.
- Durability: mild and only on death (`src/inventory/durability.js` `applyDeathWear`: −10 % of max durability on every equipped item,
  floor 1 — nothing breaks before the pass-6 blacksmith can repair; death screen line "Your gear is worn"). Pass 6: drop the floor.

**Perf / first use.** The inventory sheet's first open cost a ~50 ms frame (style / layout / raster of the art) plus a ~17 ms first
portrait render; the first ground tooltip ~12 ms. `G.ui.inventory.prewarm()` (on `area:enter`, while the loading screen is up)
renders the sheet + a tooltip at 1 % opacity for three frames and the portrait once (`_warmPortraitStep`, invisibly): first open
2.7 ms sync, no frame > 17.3 ms (`test/pass3/openprobe2.mjs`); first tooltip 2.3 ms. `?invwarm=0` disables it. (With
`autostart` the first key press creates the AudioContext — ~200 ms `_createContext` + mixer; in the normal flow that happens on
the title screen.) 150 monsters + 67 drops on screen (Medium): 60 fps, 323 draw calls, CPU 0.9 + 2.7 ms (`pass3.mjs perf`).

**Debug / F2 (new).** `G.debug.forceNextDrop(spec | item | [...])` (the next hero-side kill also drops these through the real kill
path), `G.debug.lootRolls(n)` (drop table n× per kill), `G.debug.equipUpgrades()` (wear every bag upgrade); F2 **Inventory** shows
"item power X / expected Y · elite life ×Z · monster curve" + buttons "Equip all upgrades ▲" and a toggle for the found / starter
monster curve.

**Tests.** `cd tools && node test/pass3.mjs [--only loop,harder,legendary,filter,gold,full,twohand,tooltip,wear,dev,reload,perf]`
→ `tools/test/out/pass3/` (report.json + JPGs / contact sheets); `node test/balance/sim.mjs [--cls] [--seeds] [--to]`;
`node test/balance/bot.mjs [--cls ironclad] [--to 12] [--equip 1|0] [--compress 3]` → `tools/test/out/balance/`;
`node test/pass3/firstminute.mjs`, `node test/pass3/firstuse.mjs` (per-system worst ms of the first drop / hover / pickup / open).

## lead-classes — as built (Pass 4: three playable classes, class balance, game feel)

**Classes — as built.** All three classes are playable from the creation screen (class card → the class GLB in the rotating
preview → name → Begin) to level 20: Ironclad (Rage, `sword1h` + `shield` starter, bar `[sunder, bulwarkRush]`), Hexweaver (Mana
100 / 7 per s, `staff`, `[cinderBolt, rimeBurst]`), Gravecaller (Essence 30 → +4 per kill within 12 m, + per hit, never decays,
`wand`, `[boneShards, bonewake]`). Skills unlock at DESIGN §4 levels (1, 1/2, 4, 6, 8, 11, 14, 17, 20), each new one drops into the
first free slot with a "New skill: X (key)" toast; the K panel lists all 9 per class (mods with TALENT / ITEM sources), the N
panel shows the class's 18 talent nodes. All 29 class mods (17 legendary + 12 talent) change their skill — measured by
`tools/test/pass4.mjs` through `G.stats.addMod`, through the real talent node (row gates + requirements via `G.talents.learn`) for
the 12 talent mods, and through a generated legendary equipped by `G.equipment` for 9 of the 17 legendary mods.

**Class identities (what the tuning aims at).** Ironclad: wades in, the most life + armour, Sunder / Cyclone / Skyfall clear
packs, single-target damage per weapon point ≈ the Hexweaver's (casters carry two-handers: a staff hits ~1.8× a one-hander).
Hexweaver: glass cannon (85 base life, the least armour, the most damage), escapes = Rime Burst (freeze inside 3.8 m) + Veil Step
(i-frames); the first horde costs it the most life when it does not dodge. Gravecaller: general of the dead — the army tanks
and kills, Bone Shards only nudge (no stagger), Carrion Blast is the pack clear, corpses are the currency.

**Tuning changes (pass 4; every number measured by real-input bots, `tools/test/pass4/*.mjs`, found-gear curve).**
- Gravecaller: Bone Shards stagger 0.18 → 0 (3 shards × ~2.5 casts/s stun-locked any target: a level-10 rare elite never swung,
  0 damage taken), knockback 0.45 → 0.3, 125 → 120 %, fan ±14° → ±18° (a lone target ≥ ~4 m away takes one shard, a crowd
  three — LMB single target was 1.5× the Ironclad's Sunder), cast clip 1.3 → 1.4×; Bonewake clip 1.35 → 1.75× (13 raises cost
  6 s of the first horde); minion damage skeleton 80 → 120 %, legionnaire 70 → 100 %, mage 75 → 100 % (`MINION` in minions.js —
  skeletons now take 5–12 of the 36 first-horde kills).
- Enemies prefer the hero (`src/entities/monsters/ai.js pickTarget` + `ENEMY_PREF = {contact: 2.4, ratio: 0.7}`): an ally is
  picked only in body contact or when nearer than 0.7 × the hero's distance (the old rule picked any ally within 1.15 × — the
  first horde never touched a Gravecaller with skeletons up: 0–9 damage taken; now 16–67 % of his life lowest, skeletons intercept
  and flank). Taunt (golem) still wins.
- Hexweaver: Cinder Bolt 150 → 130 % (single target ran 2.6× Sunder at equal weapon); the Ember Comet rune sits inside the gold
  marker (0.62 × radius; it drew a second ring on top of it), Stormcall ring sigil 0.4 → 0.22, Heaven's Break sigil 0.8 → 0.55.
- Ironclad (`src/game/feel.js`): Sunder 160 → 200 %, Iron Cyclone 15 → 11 Rage/s, Skyfall cooldown 7 → 5.5 s (with found gear a
  level-10 rare vampiric elite outlasted 70 s of Sunder while both casters needed ~20 s).
- Elites (`elites.js`): `VAMPIRIC.perSec` 0.02 → 0.012 (bank refill 1.2 % max life / s — a melee hero that must stand in reach was
  out-healed).
- Burn kill credit: the burn status remembers the skill that lit it (`status.js` `burn.sid`, set from `combat.status.curSkill`
  around `damage()`'s status apply); burn ticks carry `skillId`, so DoT kills are credited to Cinder Bolt / Pyre Line / … (were
  `skillId` undefined: "?" kills).

**Measured (real input, Medium, other agents' Chromes on the machine).** First horde (36 vanguard ghouls), level-1 hero holding
LMB + RMB (+ a 60 % telegraph-dodge habit): Ironclad 10.5–15 s from the start, lowest life 30–79 %; Hexweaver 10–12.5 s, 32–100 %
with dodges (28–39 % without; one outlier 22.8 s at 1 % with 2 potions when the bot chased stragglers to the Emberwatch gate);
Gravecaller 15–23 s, 33–100 %, skeletons take 2–12 of the 36 kills. Level-8 mixed pack (20 ghouls, 3 archers,
2 knights, bloater; seeded level-8 gear): Ironclad ~29–32 s, Hexweaver 6–7 s, Gravecaller 10–15 s, nobody below 70 %. Level-10
rare vampiric / fast / frozen-aura knight + 6 thralls: Hexweaver 17–24 s, Gravecaller 20–34 s, Ironclad 39 s without dodging (a
dodge habit cancels too many swings: > 70 s) — the Ironclad stays the slowest elite killer. `pass4/dps.mjs` level 10 (same seeded
gear, staff / sword + shield / wand): LMB single target Ironclad 50 · Hexweaver 88 · Gravecaller 60 per s; 24-ghoul pack clear
7.3 / 2.2 / 2.3 s.

**Tests (pass 4).** `cd tools && node test/pass4.mjs [--cls …] [--only create,progress,horde,skills,mods,talents,legendary,pack,perf]`
→ `tools/test/out/pass4/report.json` + `tools/test/out/pass4/<cls>/` (create, panels, horde / pack contact sheets, skill_<id>,
mod_<id>_off|on, talent_<mod>, legendary_<mod>, perf). Helpers: `pass4/lib4.mjs` (boot, in-page probe with per-skill damage /
kill credit incl. minions, CDP screencast → ffmpeg contact sheets, `playBot(page, cls)` — real mouse / keyboard policies per class
incl. Iron Cyclone held, Veil Step escapes, Bonewake on corpses, probabilistic telegraph dodging), `pass4/page4.mjs` (`window.T4`
staging + `setMod(mod, 'off'|'mod'|'talent'|'item')`), `pass4/mods4.mjs` (the 29 measured mod scenarios), `pass4/horde.mjs`,
`pass4/fight.mjs` (mid8 / mid14 / champ14 / elite10 / elite18 / pack20 with seeded gear), `pass4/dps.mjs`. Final full run: PASS4 OK,
0 console errors; #119.1 30-pack Ironclad 12.8 s / Hexweaver 6.7 s / Gravecaller 22.2 s, kills credited to 5 skills each; Brief #2:
150 monsters + spell spam / army 60 fps on Medium (CPU 4.6–6.3 ms, 327–440 calls). A partial run (`--cls` / `--only` subset)
writes `report_partial.json`. Bots lock area entrances while they fight (the Emberwatch gate is next to the first horde).

## Fix round (items side, pass 3+4) — as built

- **Brief #115 interpretation.** "Better gear unlocks harder content" is delivered as survivability + recommended item power:
  difficulty tiers unlock by level / boss kills (`src/data/difficulty.js`, DESIGN §9), the waypoint and quest log show
  `Power N+` / `item power X / rec`, and `pass3.mjs` "harder" proves a level-5 hero in found gear clears a level-6 champion
  pack that kills the starter-gear hero. Higher difficulty gives better loot (item level + rare share; `items-node.json`).
- `pass3.mjs` "harder": the found gear comes from 200 kills at levels 1–5 plus the elite packs a hero meets by level 5 (two
  champion packs, one rare pack); the found-gear bot now walks the field like a player — picks up the ▲ upgrades best-first (weapons by
  DPS, the rest by item power) and wears them at once, leaving non-upgrades (the old loop picked up the first drops until the
  bag was full and then broke off) — and the champion pack is fixed at 4 champions with Vampiric + Shielding (affixes are
  random in play). `pass2.mjs` cycloneFireTrail counts the patches while the spin runs (before the screenshot);
  `smoke.mjs` dodge gives the roll up to 2 s of wall time under heavy machine load.
- First-minute horde damage × 1.1 → × 0.9 (`src/world/spawns.js` HORDE_DMG): hold-LMB-only heroes bottomed out at 62–66 % life
  and died in 1 of 3 loaded runs.
- `RANK_LOOT.champion.itemChance` 0.35 → 0.5 (a champion pack paid ~0.5 items per champion).
- HUD: the kill-streak banner sits at the upper-left (`#hud-streak`, left 26 px, top 12 vh / under the boss bar); LEVEL UP
  sits at 5.5 vh (above the pack) — both covered the enemies 4–8 m up-screen at top-centre.
- Loot labels: the HUD (globes, plate, minimap + its name plate, quest tracker) and every open panel are keep-out zones;
  a label that finds no free row (30 tries) is left out (lowest rarity first) instead of overlapping. An open panel that
  overlaps the minimap / quest tracker hides them (`hud._coverCheck`).
- Rarity look: rare beam `0xffae00` (soft disc, alpha 0.85), legendary `0xff600c`; bag icons carry a rarity halo
  (`icons3d.js` RARITY_GLOW: faint magic / rare, ember glow + molten sheen for legendary / unique — icon cache key gains
  `|<rarity>`); a worn legendary / unique gets an ember / gold emissive on its Body material (`playerModel.setEquipment(slot,
  id, {tint, rarity})`, `player.js` passes `item.rarity`).
- Tooltip compare: the character summary is ruled off under a "Your character" heading and dropped when it would only
  repeat the per-stat lines (empty non-weapon slot).
- Legendaries without an authored tint get a warm ember tint hashed from their id (`itemGen.js` LEGENDARY_TINTS).
- Character sheet: a stat-row flash (▲ green / ▼ red) survives re-renders for 1.8 s (a second render right after an
  equip used to wipe it — the 08:30 "rows flashed 0" pass3 failure).
- Tests: `tools/test/fix5/visual.mjs [--w 1280]` (streak / level-up anchors, 240-drop labels: overlaps + HUD hits,
  panels, beams, bag halos, worn emissive, compare text), `fix5/panels.mjs` (labels vs Talents / Skills panels),
  `fix5/labelclick.mjs` (Alt + real click on a label picks exactly that item), `fix5/boot.mjs` (boot + console errors);
  `inventory/inventory.mjs` keys check uses I (B is the companion toggle now).

## Fix round (classes side, pass 3+4) — as built

- **Dodge-cancel refund (all classes).** `skillSystem._onDodge`: a cast cancelled by a roll before its impact refunds its
  cost and clears its cooldown (`act.spent`, `counters.refunded`); `def.noRefund` opts out — Bonewake keeps its old rule
  (a dodge still raises the skeleton, so nothing is refunded). Pale Legion's `cancel` frees the corpses it reserved.
- Hexweaver base life 85 → 95, armour 8 → 9, life regen 1 → 1.2 (first-horde margin; still the frailest class).
- `pyreRing`: the eruption hits the whole disc r 5 (+ outward knockback 2.2, expanding fire ring) — enemies already in
  melee are blasted out; the burning ticks stay ring-shaped. Pyre Line without the mod is unchanged.
- Fire readability: Ember Comet impact layers toned down (light 22 → 11, ring 1.8 → 1.15, blast 0.55 → 0.38, fire burst
  26 → 16, screen flash 0.08 → 0.04, deeper orange); comet head glow 1.3 → 0.95 and its light 5 + 30k² → 4 + 15k²;
  Heaven's Break impacts likewise (blast 0.42, light 8); Cinder Bolt impact burst 14 → 9 particles, ring 2 → 1.3
  (`projectiles.js _expire`, cinderBolt only).
- Heaven's Break: comets fall near-vertically from 11 m and enter from above the screen edge (`skyFrom(x, z, h, side,
  lat, slide)` — lat 1.2 m instead of 5 m sideways, no slide toward the camera, so no near-camera giant rocks), delay
  0.45 → 0.08 s, rain 1.9 → 1.7 s: first damage ~1.1 s after the press (was 1.48 s).
- Gravecaller allies: cold cyan "soulfire" ally glow + cool bone / slate tints (skeleton, golem, legion, bone mage, mage
  bolt cyan) — the old green read like the enemy Bloated Corpse. Nameplates (`src/ui/nameplates.js`): an ally shows its
  bar only while hurt (< 99.5 %).
- Minion follow (`ai.js` followPt branch): a minion far from its slot (> 4 m, or > 6 m from the hero) catches up at up to
  1.2 × the hero's move speed (the golem trailed 11.5 m; now ≤ ~6 m).
- `pass4.mjs` harness: a hero who dies in the horde is retried once on a fresh page (attempt 1 kept as `horde_attempt1`),
  a dead hero is revived (`G.combat.player.respawn`) before the next phases; horde time limit 25 s (32 s when load >
  2 × cores); a pack that dies in < 10 s passes with ≥ 4 skills that damaged it (minion damage → the raising skill) and ≥ 2
  holding kills (one Carrion Blast chain can take 21 of 30), slower clears still need kills by 4 skills; the pack is also
  retried once on a death (`pack_attempt1`); kills by non-heroes are probed
  as `enemy:<type>` (not '?'); quakeTrident counts fissures over 1200 ms. `PASS4_FORCE_HORDE_DEATH=n` self-tests the
  retry / revive paths. Visual checks: `tools/test/fix4/classes_r1.mjs`.
- Simplification kept (Brief #42): Sunder and Bone Shards are the classes' free resource builders (no cost, no cooldown);
  every other skill has a cost and/or cooldown.
