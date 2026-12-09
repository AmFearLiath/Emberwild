// Combat tunables in ONE place (Brief #27, #45, #49–#51, DESIGN §1 "feel first").
// Every number that shapes hit feel, statuses, potions and orbs lives here so feel passes touch one file.

/** Hit-stop policy (ARCHITECTURE §2: G.time.hitStop caps at 0.15 s). Only hits dealt BY the player (or big kills) stop time. */
export const HITSTOP = {
  min: 0.04, max: 0.09,      // clamp for requested hit.hitStop
  rateLimit: 0.12,           // at most one hit-stop per 0.12 s (real time)
  crit: 0.045,               // automatic on player crits
  heavy: 0.07,               // automatic on hit.heavy
  bigKill: 0.1,              // champion / rare / mini-boss / boss kill
  playerHeavyHurt: 0.05,     // the player takes > 18 % max life in one hit
};

/** Camera shake [amount 0..1, duration s] (CameraRig.shake respects settings.screenShake). */
export const SHAKE = {
  crit: [0.1, 0.14],
  heavy: [0.18, 0.2],
  bigKill: [0.32, 0.35],
  bossKill: [0.6, 0.8],
  hurt: [0.12, 0.18],        // + scaled by the fraction of life lost
  hurtHeavy: [0.3, 0.3],
  explosion: [0.22, 0.25],
};

/** Knockback / stagger defaults when a hit does not specify them. */
export const KNOCK = {
  critBonus: 0.6,            // metres added on player crits (physical)
  maxMetres: 7,
  fallbackSpeed: 14,         // m/s initial speed of the built-in knockback integrator (actors without a manager)
  bossMul: 0.15,
};

/** Statuses (status.js). */
export const STATUS = {
  burnTick: 0.5,             // s between burn damage ticks
  burnNumberEvery: 2,        // show the accumulated DoT number every N ticks
  chillSlowBase: 0.25,       // move/attack slow at a 0 % meter
  chillSlowPerPct: 0.0025,   // + per meter point (100 → 0.5)
  chillDecay: 40,            // meter points / s once the chill duration has run out
  freezeFromChill: 1.6,      // freeze duration when the meter fills
  thawImmunity: 1.0,         // s after a freeze in which chill cannot re-freeze
  shockTaken: 1.25,
  weakenDealt: 0.7,
  weakenTaken: 1.15,
  bossChillMul: 0.5,
  bossSlowMul: 0.5,
  bossStaggerMul: 0.25,
  maxSlow: 0.75,
};

/** Hero-side combat numbers. */
export const HERO = {
  lifeOnHitPerWindow: 5,     // max life-on-hit procs per 0.15 s window ("max 5 targets per cast")
  rageGainWindowCap: 12,     // max Rage from hits dealt per 0.15 s window ("cap 12 per cast")
  lifeStealCapPct: 1.5,      // % max life per hit
  blockMul: 0.3,             // blocked hits deal 30 %
  blockCap: 50,              // % block chance cap
  dmgReductionCap: 50,
  resistCap: 0.75,
  essenceRadius: 12,         // kills within this distance feed Essence
  combatWindow: 3,           // s after the last hit dealt/taken that count as "in combat" (Rage decay delay)
  spawnProtection: 2,        // s of invulnerability after a respawn
  lowHealth: 0.35,           // low-health vignette below this fraction
};

/** Health potions (Brief #49). Big instant chunk + small heal over time. */
export const POTION = {
  instantPct: 0.35, hotPct: 0.25, hotDur: 3, cooldown: 6, start: 4, max: 8,
};

/** Health orbs (Brief #50). */
export const ORB = {
  healPct: 0.2, magnet: 1.5, life: 22, flySpeed: 9, cap: 64,
  idleDim: 0.2,    // glow of resting orbs while the hero is at full life (they light up again when he is wounded)
};

/** Light budget for transient combat lights (projectiles, ground fire, orbs) — the pool picks the most relevant. */
export const LIGHTS = {
  projectiles: 6, groundEffects: 4, orbs: 3, impactsPer100ms: 3,
};
