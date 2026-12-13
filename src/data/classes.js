// Class definitions (Brief #31–#33, DESIGN §4): base stats, resource config, skill roster,
// starting gear and colours. Pure data — no three.js, no DOM.
//
// Stat units follow the stat-key vocabulary in src/data/items/stats.js
// (percent stats are whole percent points, e.g. critChance 5 = 5 %).

/** Class ids in display order. */
export const CLASS_IDS = ['ironclad', 'hexweaver', 'gravecaller'];

/**
 * Skill roster per class (ids are canonical, DESIGN §4). `element` is the default damage element.
 * The skill system (src/skills/*) implements behaviour; this list is used by affixes (+x to skill),
 * talents, tooltips and the skill book.
 */
export const SKILLS = {
  ironclad: [
    { id: 'sunder', name: 'Crystal Cleave', unlock: 1, element: 'physical' },
    { id: 'bulwarkRush', name: 'Shield Surge', unlock: 2, element: 'physical' },
    { id: 'ironCyclone', name: 'Ember Whirl', unlock: 4, element: 'physical' },
    { id: 'skyfall', name: 'Plunging Strike', unlock: 6, element: 'physical' },
    { id: 'warCry', name: 'Resonant Roar', unlock: 8, element: 'physical' },
    { id: 'earthsplitter', name: 'Faultline', unlock: 11, element: 'physical' },
    { id: 'chainHook', name: 'Ember Chain', unlock: 14, element: 'physical' },
    { id: 'anvilDrop', name: 'Seal Slam', unlock: 17, element: 'physical' },
    { id: 'wrathOfIron', name: 'Wrath of Uldrun', unlock: 20, element: 'physical' },
  ],
  hexweaver: [
    { id: 'cinderBolt', name: 'Ember Thread', unlock: 1, element: 'fire' },
    { id: 'rimeBurst', name: 'Frost Weave', unlock: 2, element: 'frost' },
    { id: 'iceSpear', name: 'Ice Spear', unlock: 3, element: 'frost' },
    { id: 'arcLash', name: 'Spark Lash', unlock: 4, element: 'lightning' },
    { id: 'veilStep', name: 'Thread Step', unlock: 6, element: 'shadow' },
    { id: 'pyreLine', name: 'Flame Seam', unlock: 8, element: 'fire' },
    { id: 'threadWard', name: 'Thread Ward', unlock: 9, element: 'shadow' },
    { id: 'emberComet', name: 'Ember Comet', unlock: 11, element: 'fire' },
    { id: 'lightningStitch', name: 'Lightning Stitch', unlock: 12, element: 'lightning' },
    { id: 'shardstorm', name: 'Shard Storm', unlock: 14, element: 'frost' },
    { id: 'stormcall', name: 'Storm Node', unlock: 17, element: 'lightning' },
    { id: 'heavensBreak', name: 'Skytear', unlock: 20, element: 'fire' },
  ],
  gravecaller: [
    { id: 'boneShards', name: 'Echo Shards', unlock: 1, element: 'physical' },
    { id: 'bonewake', name: 'Echo Call', unlock: 1, element: 'physical' },
    { id: 'carrionBlast', name: 'Signature Burst', unlock: 4, element: 'shadow' },
    { id: 'marrowLance', name: 'Echo Lance', unlock: 6, element: 'physical' },
    { id: 'wiltingCurse', name: 'Weave Disruption', unlock: 8, element: 'shadow' },
    { id: 'ossuaryShell', name: 'Resonance Shell', unlock: 11, element: 'physical' },
    { id: 'barrowGolem', name: 'Echo Colossus', unlock: 14, element: 'physical' },
    { id: 'dreadWail', name: 'Discord Wail', unlock: 17, element: 'shadow' },
    { id: 'paleLegion', name: 'Legion of Echoes', unlock: 20, element: 'shadow' },
  ],
};

/** Flat list of every skill with its class. */
export const ALL_SKILLS = CLASS_IDS.flatMap((cls) => SKILLS[cls].map((s) => ({ ...s, cls })));

/** Skill lookup by id → {id, name, unlock, element, cls}. */
export const SKILL_BY_ID = Object.fromEntries(ALL_SKILLS.map((s) => [s.id, s]));

for (const s of ALL_SKILLS) {
  const raw = s.name;
  Object.defineProperty(s, 'name', {
    get() {
      return (typeof G !== 'undefined' && G.t?.(`skills.${s.id}.name`)) || raw;
    },
    configurable: true,
  });
}

/**
 * Class table. `base` = level-1 stats (growth per level lives in src/data/progression.js).
 * `resource` describes the class resource mechanics consumed by the player/skill systems.
 */
export const CLASSES = {
  ironclad: {
    id: 'ironclad',
    name: 'Ember Warden',
    title: 'Heir of Uldrun',
    blurb: 'Crystal armour, shield and energy strikes from the old halls beneath the stone. Answers every blow with a heavier one.',
    color: '#d0623a',          // class accent (UI frames, creation screen)
    lightColor: '#ffb27a',     // tint for the player light / level-up pillar
    base: {
      life: 130, armor: 24, moveSpeed: 5.0, critChance: 5, critDmg: 50,
      resist: { physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 0 },
      lifeRegen: 1.5, radius: 0.45,
    },
    resource: {
      id: 'rage', name: 'Ember', color: '#c42a1e', glow: '#ff6a3a',
      max: 100, start: 0,
      regen: 0,                 // no passive regeneration
      onHitDealt: 3,            // per enemy hit by a skill/attack (cap 12 per cast)
      onHitTaken: 2,            // per hit received
      decayDelay: 3,            // seconds out of combat before decay starts
      decayPerSec: 6,
    },
    weaponAffinity: ['sword1h', 'axe1h', 'mace1h', 'sword2h', 'axe2h', 'maul2h', 'shield'],
    startingGear: [
      { base: 'sword1h_rusted', slot: 'weapon' },
      { base: 'shield_plank', slot: 'offhand' },
    ],
    defaultBar: ['sunder', 'bulwarkRush', null, null, null, null],
  },
  hexweaver: {
    id: 'hexweaver',
    name: 'Threadweaver',
    title: 'Heir of Ardun',
    blurb: 'Pulls threads from the Weave and braids them into fire, frost and lightning. Fragile, and the last thing many a warden ever sees.',
    color: '#5aa2ff',
    lightColor: '#a9c8ff',
    base: {
      life: 95, armor: 9, moveSpeed: 5.2, critChance: 6, critDmg: 50,   // pass 4 fix: 85/8 → 95/9 (first-horde margin; still the frailest)
      resist: { physical: 0, fire: 5, frost: 5, lightning: 5, shadow: 0 },
      lifeRegen: 1.2, radius: 0.42,
    },
    resource: {
      id: 'mana', name: 'Resonance', color: '#2f6bff', glow: '#7fb0ff',
      max: 100, start: 100,
      regen: 7,                 // per second, always
      onHitDealt: 0, onHitTaken: 0, decayDelay: 0, decayPerSec: 0,
    },
    weaponAffinity: ['wand', 'staff', 'dagger'],
    startingGear: [
      { base: 'staff_gnarled', slot: 'weapon' },
    ],
    defaultBar: ['cinderBolt', 'rimeBurst', null, null, null, null],
  },
  gravecaller: {
    id: 'gravecaller',
    name: 'Echo Caller',
    title: 'Heir of Both Worlds',
    blurb: 'Calls the signatures stored in the old station network back as echoes, and turns the Weave against those who walk it.',
    color: '#9fe0b8',
    lightColor: '#b8ffd8',
    base: {
      life: 105, armor: 14, moveSpeed: 5.1, critChance: 5, critDmg: 50,
      resist: { physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 10 },
      lifeRegen: 1.2, radius: 0.43,
    },
    resource: {
      id: 'essence', name: 'Essence', color: '#43d6a0', glow: '#a8ffd9',
      max: 100, start: 30,
      regen: 0,
      onKill: 4,                // per enemy killed by you or your minions
      onCorpseNearby: 1,        // per corpse appearing within 12 m (not from your kills)
      onHitDealt: 0.5,          // Bone Shards etc. trickle
      onHitTaken: 0, decayDelay: 0, decayPerSec: 0,   // essence never decays
    },
    weaponAffinity: ['wand', 'scythe', 'dagger', 'shield'],
    startingGear: [
      { base: 'wand_bone', slot: 'weapon' },
    ],
    defaultBar: ['boneShards', 'bonewake', null, null, null, null],
  },
};

/** Get a class definition (falls back to Ironclad). */
export function getClass(id) {
  return CLASSES[id] || CLASSES.ironclad;
}

/** Skills of a class unlocked at `level`. */
export function skillsUnlockedAt(cls, level) {
  return (SKILLS[cls] || []).filter((s) => s.unlock <= level);
}
