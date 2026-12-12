// Progression (Brief #54, #88, #89, DESIGN §9): XP curve 1–30, XP per kill, class growth tables,
// talent points and the kill-streak bonus rule. Pure data + small pure helpers.

import { getDifficulty } from './difficulty.js';

export const MAX_LEVEL = 30;

/** XP needed to go from level L to L+1: round(120 * L^1.75). 0 at max level. */
export function xpToNext(level) {
  if (level >= MAX_LEVEL) return 0;
  return Math.round(120 * Math.pow(level, 1.75));
}

/** XP_TABLE[L] = total XP required to REACH level L (XP_TABLE[1] = 0). */
export const XP_TABLE = (() => {
  const t = [0, 0];
  for (let l = 1; l < MAX_LEVEL; l++) t[l + 1] = t[l] + xpToNext(l);
  return t;
})();

/** Level for a total XP amount (1..30). */
export function levelForXp(totalXp) {
  let l = 1;
  while (l < MAX_LEVEL && totalXp >= XP_TABLE[l + 1]) l++;
  return l;
}

/** Progress within the current level, 0..1 (1 at max level). */
export function levelProgress(totalXp) {
  const l = levelForXp(totalXp);
  if (l >= MAX_LEVEL) return 1;
  return (totalXp - XP_TABLE[l]) / xpToNext(l);
}

/** XP multiplier per monster rank. */
export const RANK_XP = { normal: 1, champion: 3, rare: 6, miniboss: 30, boss: 90, guardian: 60 };

/** Base XP of a normal monster of a level: ≈ 6 at L1, 23 at L10, 47 at L20, 72 at L29. */
export function baseMonsterXp(monsterLevel) {
  return 5 + Math.pow(Math.max(1, monsterLevel), 1.25);
}

/**
 * XP for one kill.
 * Monsters far below the player give less (−10 % per level beyond 5 below, min 10 %);
 * monsters above give up to +25 %.
 */
export function xpForKill({ monsterLevel = 1, rank = 'normal', playerLevel = 1, difficulty = 'normal' } = {}) {
  if (playerLevel >= MAX_LEVEL) return 0;
  const diff = monsterLevel - playerLevel;
  let mult = 1;
  if (diff < -5) mult = Math.max(0.1, 1 - 0.1 * (-diff - 5));
  else if (diff > 0) mult = 1 + Math.min(0.25, diff * 0.05);
  const xp = baseMonsterXp(monsterLevel) * (RANK_XP[rank] ?? 1) * mult * getDifficulty(difficulty).xpMult;
  return Math.max(1, Math.round(xp));
}

/**
 * Per-level growth by class. Final stat at level L = class base + growth × (L − 1).
 * dmgPct is a percent bonus to all damage (stat key dmgPct).
 */
export const CLASS_GROWTH = {
  ironclad: { life: 26, armor: 4, dmgPct: 3, resourceMax: 0, lifeRegen: 0.15 },
  hexweaver: { life: 17, armor: 1.5, dmgPct: 4, resourceMax: 3, lifeRegen: 0.1 },
  gravecaller: { life: 21, armor: 2.5, dmgPct: 3.5, resourceMax: 2, lifeRegen: 0.12, minionLifePct: 3 },
};

/** Growth stats (stat keys) accumulated at a level. */
export function growthAt(cls, level) {
  const g = CLASS_GROWTH[cls] || CLASS_GROWTH.ironclad;
  const n = Math.max(0, Math.min(MAX_LEVEL, level) - 1);
  const out = {};
  for (const k in g) out[k] = g[k] * n;
  return out;
}

/** Talent points: 1 per level from level 2 → 29 at level 30. */
export function talentPointsAt(level) {
  return Math.max(0, Math.min(MAX_LEVEL, level) - 1);
}

/**
 * Kill streak (Brief #54, DESIGN §9): kills within `window` seconds chain. The banner
 * "Massacre ×N" shows from `bannerMin`. When the streak ends the player receives
 * streak × 2 % (cap +100 %) of the XP earned during the streak as bonus XP.
 */
export const KILL_STREAK = {
  window: 2.5,
  bannerMin: 10,
  bonusPctPerKill: 2,
  bonusCapPct: 100,
  label: 'Massacre',
  // escalating banner tiers (purely cosmetic: size/colour of the banner)
  tiers: [
    { min: 10, scale: 1.0, color: '#ffd54a' },
    { min: 25, scale: 1.15, color: '#ff8a2a' },
    { min: 50, scale: 1.3, color: '#ff4a2a' },
    { min: 100, scale: 1.45, color: '#ff2a6a' },
  ],
};

/** Bonus XP when a streak of `count` kills ends, having earned `xpDuringStreak`. */
export function streakBonusXp(count, xpDuringStreak) {
  if (count < 2) return 0;
  const pct = Math.min(KILL_STREAK.bonusCapPct, count * KILL_STREAK.bonusPctPerKill);
  return Math.round(xpDuringStreak * pct / 100);
}

/** Banner text and style for a streak count (null below bannerMin). */
export function streakBanner(count) {
  if (count < KILL_STREAK.bannerMin) return null;
  let tier = KILL_STREAK.tiers[0];
  for (const t of KILL_STREAK.tiers) if (count >= t.min) tier = t;
  return { text: `${KILL_STREAK.label} ×${count}`, scale: tier.scale, color: tier.color };
}

/** Gold lost on death (DESIGN §9): 10 % of carried gold unless the game rules (core/rules.js) say otherwise. */
export function deathGoldLoss(gold, percent = 10) {
  return Math.floor(Math.max(0, gold) * percent / 100);
}
