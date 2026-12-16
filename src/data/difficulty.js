// Difficulty tiers (Brief #90, DESIGN §9). Higher tier = tougher monsters, better loot.
//   hpMult / dmgMult  → applied to monster life / damage by the combat & monster systems
//   mf                → magic find % added to the player's own MF for every drop roll
//   ilvlBonus         → added to monster level when rolling item level
//   goldMult / xpMult → multiply gold drops and experience
//   recommendedPower  → average equipped item power (itemGen.gearPower) the tier is tuned for
//   unlock            → rule evaluated by isUnlocked(); bosses use canonical boss ids; {power} = equipped gearPower

export const DIFFICULTIES = [
  {
    id: 'normal', name: 'Normal', index: 0, color: '#d6d2c8',
    hpMult: 1, dmgMult: 1, mf: 0, ilvlBonus: 0, goldMult: 1, xpMult: 1,
    recommendedPower: 0,
    unlock: null,
    blurb: 'The withering is thin here. Learn the weight of your weapon.',
  },
  {
    id: 'nightmare', name: 'Nightmare', index: 1, color: '#6f8dff',
    hpMult: 2.5, dmgMult: 1.6, mf: 20, ilvlBonus: 6, goldMult: 1.4, xpMult: 1.5,
    recommendedPower: 90,
    unlock: { anyOf: [{ boss: 'bellWarden' }, { level: 10 }, { power: 90 }] },
    unlockText: 'Defeat Corvin Thale, reach level 10 or wear gear of power 90.',
    blurb: 'The dead remember how to hate.',
  },
  {
    id: 'torment1', name: 'Torment I', index: 2, color: '#ffd54a',
    hpMult: 5, dmgMult: 2.3, mf: 60, ilvlBonus: 10, goldMult: 1.9, xpMult: 2.1,
    recommendedPower: 230,
    unlock: { allOf: [{ boss: 'motherDrowned' }, { anyOf: [{ level: 18 }, { power: 230 }] }] },
    unlockText: 'Slay Nereth, the Flood Warden and reach level 18 (or wear gear of power 230).',
    blurb: 'Every shadow has teeth.',
  },
  {
    id: 'torment2', name: 'Torment II', index: 3, color: '#ff8a2a',
    hpMult: 9, dmgMult: 3.1, mf: 120, ilvlBonus: 14, goldMult: 2.5, xpMult: 2.8,
    recommendedPower: 330,
    unlock: { allOf: [{ difficulty: 'torment1' }, { anyOf: [{ level: 24 }, { power: 330 }] }] },
    unlockText: 'Reach level 24 or wear gear of power 330.',
    blurb: 'The ember burns hotter going down.',
  },
  {
    id: 'torment3', name: 'Torment III', index: 4, color: '#ff4a2a',
    hpMult: 15, dmgMult: 4, mf: 200, ilvlBonus: 18, goldMult: 3.2, xpMult: 3.6,
    recommendedPower: 420,
    unlock: { allOf: [{ difficulty: 'torment2' }, { anyOf: [{ level: 28 }, { power: 420 }] }] },
    unlockText: 'Reach level 28 or wear gear of power 420.',
    blurb: 'Only Solvar’s astrolabe keeps turning down here.',
  },
];

export const DIFFICULTY_BY_ID = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]));

/** Resolve a difficulty from an id, index, or tier object (defaults to Normal). */
export function getDifficulty(d) {
  if (d && typeof d === 'object' && d.id) return DIFFICULTY_BY_ID[d.id] || DIFFICULTIES[0];
  if (typeof d === 'number') return DIFFICULTIES[Math.max(0, Math.min(DIFFICULTIES.length - 1, d | 0))];
  return DIFFICULTY_BY_ID[d] || DIFFICULTIES[0];
}

/**
 * Is a tier unlocked for this character?
 * @param {string} id tier id
 * @param {{level:number, bossesKilled?: string[]|Set<string>, unlocked?: string}} ch
 *   bossesKilled: canonical boss ids ('bellWarden','motherDrowned','varkhul');
 *   unlocked: id of the highest tier already unlocked (character.unlockedDifficulty) — tiers at or
 *   below it are always unlocked.
 */
export function isUnlocked(id, ch = {}) {
  const tier = getDifficulty(id);
  if (!tier.unlock) return true;
  if (ch.unlocked && getDifficulty(ch.unlocked).index >= tier.index) return true;
  const killed = ch.bossesKilled instanceof Set ? ch.bossesKilled : new Set(ch.bossesKilled || []);
  const test = (rule) => {
    if (rule.anyOf) return rule.anyOf.some(test);
    if (rule.allOf) return rule.allOf.every(test);
    if (rule.level != null) return (ch.level || 1) >= rule.level;
    if (rule.power != null) return (ch.power || 0) >= rule.power;     // better gear opens harder tiers (#115)
    if (rule.boss) return killed.has(rule.boss);
    if (rule.difficulty) return isUnlocked(rule.difficulty, ch);
    return false;
  };
  return test(tier.unlock);
}

/** All tiers with an `unlocked` flag. */
export function difficultyList(ch = {}) {
  return DIFFICULTIES.map((d) => ({ ...d, unlocked: isUnlocked(d.id, ch) }));
}

/** Highest unlocked tier id. */
export function highestUnlocked(ch = {}) {
  let best = 'normal';
  for (const d of DIFFICULTIES) if (isUnlocked(d.id, ch)) best = d.id;
  return best;
}
