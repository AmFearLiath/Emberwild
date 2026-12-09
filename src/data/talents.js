// Talent trees (Brief #43, #44, #89, DESIGN §4): 18 nodes per class in 3 branches.
// Node: {id, branch, name, desc, maxRank, row, pos: {x, y}, perRank: {statKey: value}, mod, requires}
//   perRank: stat bonuses per rank (stat keys from src/data/items/stats.js)
//   mod:     behaviour-changing skill-mod id (DESIGN §4) checked via G.skills.hasMod(caster, mod)
//   row:     0..3; a row needs ROW_REQ[row] points already spent in the same branch.
//            Behaviour nodes sit on rows 2–3 → gated behind ≥ 5 branch points.
//   requires: node ids that need ≥ 1 rank first (lines in the UI)
//   pos:     grid position for the UI: x = branchIndex * 3 + column (0..2), y = row
// 1 point per level from level 2 (29 at level 30); 44 ranks exist per class, so choices matter.

import { formatStat } from './items/stats.js';
import { SKILL_BY_ID } from './classes.js';

/** Points that must be spent in a branch before a node of each row can be learned. */
export const ROW_REQ = [0, 2, 5, 8];
export const BEHAVIOUR_MIN_POINTS = 5;

function N(id, branch, name, desc, maxRank, row, col, perRank, opts = {}) {
  return { id, branch, name, desc, maxRank, row, col, perRank, mod: opts.mod || null, requires: opts.requires || [] };
}

const TREES = {
  ironclad: {
    branches: [
      { id: 'might', name: 'Might', color: '#d0623a', blurb: 'Hit harder. Then hit again.' },
      { id: 'bulwark', name: 'Bulwark', color: '#9aa3b0', blurb: 'Become the wall they break against.' },
      { id: 'fury', name: 'Fury', color: '#c42a1e', blurb: 'Rage is a resource. Spend it like blood.' },
    ],
    nodes: [
      N('ic_heavyHands', 'might', 'Heavy Hands', 'Your blows carry the weight of the forge.', 3, 0, 0, { dmgPct: 4 }),
      N('ic_keenEdge', 'might', 'Keen Edge', 'You strike where the armour is thinnest.', 3, 0, 2, { critChance: 1.5 }),
      N('ic_followThrough', 'might', 'Brutal Follow-Through', 'A critical blow does not stop at the bone.', 3, 1, 1, { critDmg: 10 }, { requires: ['ic_keenEdge'] }),
      N('ic_sunderWave', 'might', 'Sundering Wave', 'Every third Sunder sends a shockwave racing along the ground.', 1, 2, 0, {}, { mod: 'sunderShockwave', requires: ['ic_heavyHands'] }),
      N('ic_cleavingReach', 'might', 'Cleaving Reach', 'Your swings find the second rank, and the third.', 3, 2, 2, { areaDmgPct: 6 }),
      N('ic_avatarHunger', 'might', "Avatar's Hunger", 'Kills during Wrath of Iron extend its duration.', 1, 3, 1, {}, { mod: 'wrathEternal', requires: ['ic_sunderWave'] }),

      N('ic_ironHide', 'bulwark', 'Iron Hide', 'Plate becomes skin; skin becomes plate.', 3, 0, 0, { armorPct: 8 }),
      N('ic_thickBlood', 'bulwark', 'Thick Blood', 'You take longer to bleed out than most men take to die.', 3, 0, 2, { lifePct: 5 }),
      N('ic_shieldDiscipline', 'bulwark', 'Shield Discipline', 'Years behind a shield taught your arm to move first.', 3, 1, 1, { blockChance: 3 }, { requires: ['ic_ironHide'] }),
      N('ic_tauntingRoar', 'bulwark', 'Taunting Roar', 'Iron Roar drags nearby enemies toward you and holds their hatred.', 1, 2, 0, {}, { mod: 'roarTaunt', requires: ['ic_shieldDiscipline'] }),
      N('ic_hardened', 'bulwark', 'Hardened', 'Fire, frost and storm have all tried you.', 3, 2, 2, { resAll: 5 }, { requires: ['ic_thickBlood'] }),
      N('ic_unbreakable', 'bulwark', 'Unbreakable', 'Some walls do not fall. You are one of them.', 2, 3, 1, { dmgReductionPct: 4 }),

      N('ic_wrathful', 'fury', 'Wrathful', 'Every blow, given or taken, feeds the fire.', 3, 0, 0, { resourceGenPct: 8 }),
      N('ic_relentless', 'fury', 'Relentless', 'You do not tire. You only get angrier.', 3, 0, 2, { atkSpeedPct: 3 }),
      N('ic_battleTrance', 'fury', 'Battle Trance', 'The fight slows down around you.', 3, 1, 1, { cdrPct: 3 }, { requires: ['ic_wrathful'] }),
      N('ic_whirlingGravity', 'fury', 'Whirling Gravity', 'Iron Cyclone pulls enemies into the storm of steel.', 1, 2, 0, {}, { mod: 'cyclonePull', requires: ['ic_battleTrance'] }),
      N('ic_bloodlust', 'fury', 'Bloodlust', 'You drink from every wound you open.', 3, 2, 2, { lifeSteal: 0.5 }, { requires: ['ic_relentless'] }),
      N('ic_juggernaut', 'fury', 'Juggernaut', 'Nothing in Aethelgard stands in your way for long.', 2, 3, 1, { moveSpeedPct: 5, resourceMax: 10 }),
    ],
  },

  hexweaver: {
    branches: [
      { id: 'pyromancy', name: 'Pyromancy', color: '#ff7a3a', blurb: 'Everything burns. Some things burn twice.' },
      { id: 'rime', name: 'Rime', color: '#8fd0ff', blurb: 'Stillness is a weapon. Winter is patient.' },
      { id: 'storm', name: 'Storm', color: '#b8c8ff', blurb: 'The sky answers those who shout at it.' },
    ],
    nodes: [
      N('hw_kindling', 'pyromancy', 'Kindling', 'Your fire catches faster and burns hotter.', 3, 0, 0, { fireDmgPct: 5 }),
      N('hw_searingFocus', 'pyromancy', 'Searing Focus', 'You aim for the heart of the flame.', 3, 0, 2, { critChance: 1.5 }),
      N('hw_smoulderingMind', 'pyromancy', 'Smouldering Mind', 'Words of burning come quicker to your tongue.', 3, 1, 1, { castSpeedPct: 3 }, { requires: ['hw_kindling'] }),
      N('hw_splitEmber', 'pyromancy', 'Split Ember', 'Cinder Bolt splits into three bolts.', 1, 2, 0, {}, { mod: 'boltSplit', requires: ['hw_smoulderingMind'] }),
      N('hw_wildfire', 'pyromancy', 'Wildfire', 'Your flames spill wider than you meant them to.', 3, 2, 2, { areaDmgPct: 6 }, { requires: ['hw_searingFocus'] }),
      N('hw_heartOfPyre', 'pyromancy', 'Heart of the Pyre', 'You are no longer the one holding the fire.', 2, 3, 1, { dmgPct: 8 }),

      N('hw_hoarfrost', 'rime', 'Hoarfrost', 'Your cold bites to the marrow.', 3, 0, 0, { frostDmgPct: 5 }),
      N('hw_frozenBlood', 'rime', 'Frozen Blood', 'Your heart beats slowly. It is harder to stop.', 3, 0, 2, { lifePct: 5 }),
      N('hw_glacialWard', 'rime', 'Glacial Ward', 'A skin of rime turns aside fire and storm alike.', 3, 1, 1, { resAll: 5 }, { requires: ['hw_frozenBlood'] }),
      N('hw_orbitingShards', 'rime', 'Orbiting Shards', 'Shardstorm shards circle you before they launch.', 1, 2, 0, {}, { mod: 'shardOrbit', requires: ['hw_hoarfrost'] }),
      N('hw_deepCold', 'rime', 'Deep Cold', 'Time itself moves sluggishly around you.', 3, 2, 2, { cdrPct: 3 }, { requires: ['hw_glacialWard'] }),
      N('hw_frozenHeavens', 'rime', 'Frozen Heavens', "Heaven's Break rains frost comets that freeze what they strike.", 1, 3, 1, {}, { mod: 'heavensFrost', requires: ['hw_orbitingShards'] }),

      N('hw_static', 'storm', 'Static', 'The air crackles a moment before you strike.', 3, 0, 0, { lightningDmgPct: 5 }),
      N('hw_wellspring', 'storm', 'Wellspring', 'Mana rises in you like groundwater after rain.', 3, 0, 2, { resourceRegen: 0.8 }),
      N('hw_overcharge', 'storm', 'Overcharge', 'When the storm finds a weak spot, it does not let go.', 3, 1, 1, { critDmg: 10 }, { requires: ['hw_static'] }),
      N('hw_chainOfStorms', 'storm', 'Chain of Storms', 'Each Stormcall strike chains to a second enemy.', 1, 2, 0, {}, { mod: 'stormChain', requires: ['hw_overcharge'] }),
      N('hw_deepReserves', 'storm', 'Deep Reserves', 'There is always a little more in the well.', 3, 2, 2, { resourceMax: 10 }, { requires: ['hw_wellspring'] }),
      N('hw_tempestMind', 'storm', 'Tempest Mind', 'Your thoughts move like lightning; your mana follows.', 2, 3, 1, { resourceGenPct: 12 }),
    ],
  },

  gravecaller: {
    branches: [
      { id: 'bone', name: 'Bone', color: '#efe2c4', blurb: 'Every skeleton is a quiver.' },
      { id: 'blight', name: 'Blight', color: '#8fe08a', blurb: 'Wither them before they reach you.' },
      { id: 'legion', name: 'Legion', color: '#9fe0b8', blurb: 'The dead outnumber the living. Act like it.' },
    ],
    nodes: [
      N('gc_sharpMarrow', 'bone', 'Sharpened Marrow', 'You whittle the dead into finer points.', 3, 0, 0, { physDmgPct: 5 }),
      N('gc_boneSight', 'bone', 'Bone Sight', 'You see the skeleton beneath every skin, and where it breaks.', 3, 0, 2, { critChance: 1.5 }),
      N('gc_splinterstorm', 'bone', 'Splinterstorm', 'Shattered bone finds every gap.', 3, 1, 1, { critDmg: 10 }, { requires: ['gc_boneSight'] }),
      N('gc_piercingShards', 'bone', 'Piercing Shards', 'Bone Shards pierce through every enemy in their path.', 1, 2, 0, {}, { mod: 'shardsPierce', requires: ['gc_sharpMarrow'] }),
      N('gc_ossifiedHide', 'bone', 'Ossified Hide', 'Bone grows beneath your skin like armour.', 3, 2, 2, { armorPct: 8 }, { requires: ['gc_splinterstorm'] }),
      N('gc_ossuaryLord', 'bone', 'Ossuary Lord', 'The bones obey you before you ask.', 2, 3, 1, { dmgPct: 8 }),

      N('gc_withering', 'blight', 'Withering', 'The shadow you cast eats what it touches.', 3, 0, 0, { shadowDmgPct: 5 }),
      N('gc_hungryDead', 'blight', 'Hungry Dead', 'Death feeds you more richly than bread.', 3, 0, 2, { resourceGenPct: 8 }),
      N('gc_graveFed', 'blight', 'Grave-Fed', 'What dies near you lends you a little of its life.', 3, 1, 1, { lifePct: 5 }, { requires: ['gc_hungryDead'] }),
      N('gc_spreadingBlight', 'blight', 'Spreading Blight', 'Wilting Curse leaps to nearby enemies when its victim dies.', 1, 2, 0, {}, { mod: 'curseSpread', requires: ['gc_withering'] }),
      N('gc_pall', 'blight', 'Pall', 'A grey patience settles over your craft.', 3, 2, 2, { cdrPct: 3 }, { requires: ['gc_graveFed'] }),
      N('gc_drainingWail', 'blight', 'Draining Wail', 'Enemies feared by Dread Wail bleed Essence to you.', 1, 3, 1, {}, { mod: 'wailDrain', requires: ['gc_spreadingBlight'] }),

      N('gc_boneChoir', 'legion', 'Bone Choir', 'Your dead strike in terrible unison.', 3, 0, 0, { minionDmgPct: 8 }),
      N('gc_marrowBulwark', 'legion', 'Marrow Bulwark', 'You bind the dead with thicker sinew.', 3, 0, 2, { minionLifePct: 10 }),
      N('gc_gravePact', 'legion', 'Grave Pact', 'You can hold more of the dead within you.', 3, 1, 1, { resourceMax: 10 }, { requires: ['gc_boneChoir'] }),
      N('gc_legionMages', 'legion', 'Legion of Mages', 'Half of the Pale Legion rises as bone mages.', 1, 2, 0, {}, { mod: 'legionMages', requires: ['gc_gravePact'] }),
      N('gc_deathsTithe', 'legion', "Death's Tithe", 'Every corpse pays its due in Essence.', 3, 2, 2, { resourceGenPct: 6, minionLifePct: 5 }, { requires: ['gc_marrowBulwark'] }),
      N('gc_shepherd', 'legion', 'Shepherd of Bones', 'Your flock is large, and it is hungry.', 2, 3, 1, { minionDmgPct: 10, minionLifePct: 10 }),
    ],
  },
};

/** Skill each behaviour mod changes (the talent panel + skills panel show the link). */
export const TALENT_MOD_SKILL = {
  sunderShockwave: 'sunder', cyclonePull: 'ironCyclone', roarTaunt: 'warCry', wrathEternal: 'wrathOfIron',
  boltSplit: 'cinderBolt', shardOrbit: 'shardstorm', stormChain: 'stormcall', heavensFrost: 'heavensBreak',
  shardsPierce: 'boneShards', curseSpread: 'wiltingCurse', wailDrain: 'dreadWail', legionMages: 'paleLegion',
};

/**
 * Emblem per node for the talent panel (src/ui/talents/emblems.js draws each glyph; behaviour nodes draw their
 * skill's icon with a mod sigil instead). Branch `element` picks the emblem palette.
 */
const GLYPHS = {
  ic_heavyHands: 'gauntlet', ic_keenEdge: 'edge', ic_followThrough: 'cleave', ic_cleavingReach: 'arcs',
  ic_ironHide: 'cuirass', ic_thickBlood: 'heart', ic_shieldDiscipline: 'shield', ic_hardened: 'ward', ic_unbreakable: 'tower',
  ic_wrathful: 'rageflame', ic_relentless: 'twinblades', ic_battleTrance: 'hourglass', ic_bloodlust: 'fang', ic_juggernaut: 'horns',
  hw_kindling: 'flame', hw_searingFocus: 'eye', hw_smoulderingMind: 'spiral', hw_wildfire: 'burst', hw_heartOfPyre: 'pyreheart',
  hw_hoarfrost: 'snowflake', hw_frozenBlood: 'heart', hw_glacialWard: 'ward', hw_deepCold: 'hourglass',
  hw_static: 'bolt', hw_wellspring: 'well', hw_overcharge: 'starburst', hw_deepReserves: 'vessel', hw_tempestMind: 'stormeye',
  gc_sharpMarrow: 'bonespike', gc_boneSight: 'skulleye', gc_splinterstorm: 'splinters', gc_ossifiedHide: 'ribcage', gc_ossuaryLord: 'crown',
  gc_withering: 'crescent', gc_hungryDead: 'jaw', gc_graveFed: 'heart', gc_pall: 'hourglass',
  gc_boneChoir: 'skullsword', gc_marrowBulwark: 'skullshield', gc_gravePact: 'urn', gc_deathsTithe: 'coin', gc_shepherd: 'crook',
};
/** Sigil drawn over the skill icon of a behaviour node (what the mod does). */
const SIGILS = {
  sunderShockwave: 'wave', cyclonePull: 'vortex', roarTaunt: 'pull', wrathEternal: 'extend',
  boltSplit: 'split', shardOrbit: 'orbit', stormChain: 'chain', heavensFrost: 'snow',
  shardsPierce: 'pierce', curseSpread: 'spread', wailDrain: 'drain', legionMages: 'staff',
};
/** Emblem palette per branch. */
const BRANCH_ELEMENT = {
  might: 'ember', bulwark: 'iron', fury: 'blood',
  pyromancy: 'fire', rime: 'frost', storm: 'storm',
  bone: 'bone', blight: 'blight', legion: 'spirit',
};

// Finalise: positions + lookup tables.
for (const cls in TREES) {
  const tree = TREES[cls];
  tree.branches.forEach((b, i) => { b.index = i; b.element = BRANCH_ELEMENT[b.id] || 'ember'; });
  for (const n of tree.nodes) {
    const bi = tree.branches.findIndex((b) => b.id === n.branch);
    n.pos = { x: bi * 3 + n.col, y: n.row };
    n.cls = cls;
    n.skill = n.mod ? TALENT_MOD_SKILL[n.mod] || null : null;
    n.glyph = n.mod ? null : GLYPHS[n.id] || 'gauntlet';
    n.sigil = n.mod ? SIGILS[n.mod] || 'wave' : null;
    n.element = BRANCH_ELEMENT[n.branch] || 'ember';
  }
}

export const TALENTS = TREES;

/** Node lookup across all classes. */
export const TALENT_BY_ID = Object.fromEntries(Object.values(TREES).flatMap((t) => t.nodes.map((n) => [n.id, n])));

/** Tree of a class. */
export function talentTree(cls) {
  return TREES[cls] || TREES.ironclad;
}

/** Total points spent. alloc = {nodeId: rank}. */
export function pointsSpent(alloc = {}) {
  let s = 0;
  for (const k in alloc) s += Math.max(0, alloc[k] | 0);
  return s;
}

/** Points spent in a branch. */
export function branchPoints(cls, alloc, branchId) {
  let s = 0;
  for (const n of talentTree(cls).nodes) if (n.branch === branchId) s += alloc[n.id] || 0;
  return s;
}

/** Points spent in a branch on rows strictly below `row` (what a row-`row` node requires). */
export function pointsBelow(cls, alloc, branchId, row) {
  let s = 0;
  for (const n of talentTree(cls).nodes) if (n.branch === branchId && n.row < row) s += alloc[n.id] || 0;
  return s;
}

/**
 * Can one more rank of `nodeId` be learned?
 * @returns {{ok: boolean, reason?: string}}
 */
export function canLearn(cls, alloc, nodeId, level, totalPoints) {
  const n = TALENT_BY_ID[nodeId];
  if (!n || n.cls !== cls) return { ok: false, reason: 'Not a talent of this class.' };
  const have = alloc[nodeId] || 0;
  if (have >= n.maxRank) return { ok: false, reason: 'Already mastered.' };
  const avail = (totalPoints ?? Math.max(0, Math.min(30, level) - 1)) - pointsSpent(alloc);
  if (avail <= 0) return { ok: false, reason: 'No talent points left.' };
  const bp = pointsBelow(cls, alloc, n.branch, n.row);
  if (bp < ROW_REQ[n.row]) return { ok: false, reason: `Requires ${ROW_REQ[n.row]} points in ${talentTree(cls).branches.find((b) => b.id === n.branch).name}.` };
  for (const r of n.requires) {
    if (!(alloc[r] > 0)) return { ok: false, reason: `Requires ${TALENT_BY_ID[r].name}.` };
  }
  return { ok: true };
}

/**
 * Can one rank of `nodeId` be removed without breaking other nodes' requirements?
 */
export function canUnlearn(cls, alloc, nodeId) {
  if (!(alloc[nodeId] > 0)) return { ok: false, reason: 'Not learned.' };
  const next = { ...alloc, [nodeId]: alloc[nodeId] - 1 };
  if (next[nodeId] === 0) delete next[nodeId];
  for (const n of talentTree(cls).nodes) {
    if (!(next[n.id] > 0)) continue;
    if (n.requires.some((r) => !(next[r] > 0))) return { ok: false, reason: `${n.name} depends on it.` };
    // points spent in the branch BELOW this node's row must still satisfy its row requirement
    if (pointsBelow(cls, next, n.branch, n.row) < ROW_REQ[n.row]) return { ok: false, reason: `${n.name} needs those points.` };
  }
  return { ok: true };
}

/**
 * Aggregate effects of an allocation → {stats: {statKey: total}, mods: [modId]}.
 */
export function talentEffects(cls, alloc = {}) {
  const stats = {};
  const mods = [];
  for (const n of talentTree(cls).nodes) {
    const r = alloc[n.id] || 0;
    if (r <= 0) continue;
    for (const k in n.perRank) stats[k] = Math.round(((stats[k] || 0) + n.perRank[k] * Math.min(r, n.maxRank)) * 100) / 100;
    if (n.mod) mods.push(n.mod);
  }
  return { stats, mods };
}

/** Effect text of a node at a rank (rank 0 → shows rank 1), e.g. "+8% Damage" / mod sentence. */
export function talentEffectText(nodeId, rank = 1) {
  const n = TALENT_BY_ID[nodeId];
  if (!n) return '';
  const r = Math.max(1, rank);
  const parts = Object.entries(n.perRank).map(([k, v]) => formatStat(k, v * r, (id) => SKILL_BY_ID[id]?.name));
  if (n.mod) {
    const modDesc = (typeof G !== 'undefined' && G.t?.(`talents.nodes.${n.id}.desc`)) || n.desc;
    parts.push(modDesc);
  }
  return parts.join(', ');
}

/** Gold cost to reset all talents at Sister Oda (cheap: respeccing should be encouraged). */
export function respecCost(level) {
  return 50 * Math.max(1, level);
}

/**
 * Gate info of a node for tooltips: row requirement (points spent in the branch on the rows above it) and the
 * prerequisite nodes. → {rowNeed, rowHave, rowOk, branchName, requires: [{id, name, ok}], ok}
 */
export function nodeGate(cls, alloc, nodeId) {
  const n = TALENT_BY_ID[nodeId];
  if (!n) return null;
  const tree = talentTree(cls);
  const rowNeed = ROW_REQ[n.row] || 0;
  const rowHave = pointsBelow(cls, alloc, n.branch, n.row);
  const requires = n.requires.map((r) => ({ id: r, name: TALENT_BY_ID[r]?.name || r, ok: (alloc[r] || 0) > 0 }));
  const rowOk = rowHave >= rowNeed;
  return { rowNeed, rowHave, rowOk, branchName: tree.branches.find((b) => b.id === n.branch)?.name || n.branch, requires, ok: rowOk && requires.every((r) => r.ok) };
}
