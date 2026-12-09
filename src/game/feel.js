// GAME FEEL tunables in ONE place (Brief "GAME FEEL COMES FIRST", #27, #42, #53; DESIGN §1).
// Everything that shapes how the Ironclad's skills hit — damage %, reach, knockback, hit-stop, shake, cadence, costs,
// cooldowns — lives here, so a feel pass touches one file. Combat-wide numbers (crit hit-stop, status rules, potions)
// stay in src/combat/tuning.js; monster stats in src/entities/monsters/types.js + src/combat/scaling.js.
//
// Units: pct = % of one weapon hit (G.combat.weaponHit; reference Sunder 160 kills an Ash-ghoul in ~1.3 hits),
// metres, seconds. hitStop requests are clamped by combat (0.04–0.09 s, one per 0.12 s); shake = [trauma 0..1, s].

/** Input + cast pipeline. */
export const INPUT = {
  buffer: 0.6,           // s a skill press made during another cast is remembered (≥ the longest busy window: Sunder at
                         // min attack speed 0.53 s); RMB / 1–4 also cut the recovery of a landed cast (skillSystem)
  targetPickR: 1.35,     // m around the cursor that counts as "clicking on" an enemy when nothing is hovered
  retargetR: 3.2,        // m around the cursor to find the next enemy when the held target dies
  repath: 0.22,          // s between path refreshes while walking into attack range
  giveUp: 2.5,           // s without reaching an unreachable target before attacking toward it anyway
  cooldownSoundEvery: 0.6,
};

/** Attack-speed scaling of weapon skills: clip rate = aps / refAps (clamped). */
export const ATTACK = { refAps: 1.2, minRate: 0.75, maxRate: 2.0 };

/** Per-skill tunables (Ironclad, DESIGN §4). */
export const IRONCLAD = {
  sunder: {
    pct: 200, range: 2.35, radius: 2.95, halfAngle: 64 * Math.PI / 180,   // pass 4 class balance: 160 → 200 (found-gear curve: a level-10 rare elite outlasted 70 s of Sunder while both casters needed 20 s)
    clips: ['Attack1', 'Attack2'], clipSpeed: 1.0, recover: 0.07, cadence: 0.86,
    knockback: 0.35, critKnockback: 3.4, stagger: 0, rageFlat: 2,   // normal hits only nudge (enemies stay in reach and fight back); crits fling + stagger
    hitStop: 0.042, hitStopKill: 0.05, hitStopCrit: 0.07, shake: [0.07, 0.12], punch: 0.16, critShake: [0.16, 0.18],
    lunge: 0.35,                         // m the hero steps into each swing (weight)
    track: 1.2, stepIn: 0.6,             // soft lock: swing re-aims at its target within track rad; steps up to stepIn m toward one at the edge of reach
    slashColor: 0xff9a5c, slashEcho: 0xff4a14, slashIntensity: 0.62,   // warm steel arc: readable, never a white crescent over the crowd
    shockwave: { every: 3, pct: 140, length: 9, width: 2.4, speed: 22, knockback: 1.6, stagger: 0.3 },
  },
  bulwarkRush: {
    cooldown: 6, cost: 0, minDist: 2.5, maxDist: 9.5, speed: 23, pathR: 1.25, pct: 140, sideKnock: 2.8, stun: 1.2,
    bashPct: 110, bashR: 2.3, bashStun: 1.4, bashKnock: 2.2, hitStop: 0.07, shake: [0.28, 0.25], clipSpeed: 1.9,
    drag: { holdDist: 1.25 },            // rushDrag legendary: dragged enemies ride in front of the shield
  },
  ironCyclone: {
    startCost: 10, costPerSec: 11, tick: 0.25, radius: 2.75, pct: 120,   // ~2 ticks per level-appropriate ghoul; pass 4: 15 → 11 Rage/s (spins long enough to clear a pack)
    knockback: 0.55, stagger: 0.12, moveMul: 0.78,
    clipSpeed: 1.35, minTime: 0.3, shakeEvery: 0.5, shake: [0.05, 0.15], slashIntensity: 0.55,
    pull: { radius: 6.5, metres: 0.75 }, // cyclonePull talent
    trail: { every: 0.32, r: 1.5 },     // cycloneFireTrail legendary (dps/dur from LEGENDARY_MODS params)
  },
  skyfall: {
    cooldown: 5.5, cost: 15, maxRange: 12, minRange: 1.5, clipSpeed: 1.3, pct: 360, radius: 4.6,   // pass 4: cd 7 → 5.5   // rolled per target: the low roll still kills ~95 % of level-appropriate normals
    stun: 1.5, knockback: 2.9,
    hitStop: 0.09, shake: [0.55, 0.45], flash: 0.08,
    aftershock: { radius0: 5.6, step: 1.7, width: 2.2 },  // skyfallAftershock (rings/interval/dmg from params)
  },
  warCry: {
    cooldown: 16, cost: 0, rage: 35, dur: 8, buff: { armorPct: 40, dmgPct: 20 }, fearR: 9.5, fearDur: 3, fearHpFrac: 1.0,
    clipSpeed: 1.25, shake: [0.3, 0.35],
    taunt: { radius: 12, pull: 3.2, tauntDur: 4 },          // roarTaunt talent
  },
  earthsplitter: {
    cooldown: 2.5, cost: 30, length: 11.5, width: 2.6, delay: 0.42, pct: 400,   // ≥ 90 % of normals on the line die
    lift: 1.5, liftDur: 0.62, stun: 1.2,
    clipSpeed: 1.25, shake: [0.4, 0.35], hitStop: 0.06,
  },
  chainHook: {
    cooldown: 3.5, cost: 8, speed: 34, range: 12.5, radius: 0.6, pct: 120, stun: 0.7, pullTime: 0.28, stopDist: 1.4,
    clipSpeed: 1.3, maxTargets: 10,
  },
  anvilDrop: {
    cooldown: 9, cost: 40, maxRange: 14, delay: 0.7, pct: 520, radius: 3.7, stun: 2.0, knockback: 3.2, fallHeight: 11,
    clipSpeed: 1.5, hitStop: 0.1, shake: [0.65, 0.5], spread: 2.4,
  },
  wrathOfIron: {
    cooldown: 45, cost: 0, dur: 10, scale: 1.24, buff: { dmgPct: 30, atkSpeedPct: 25, moveSpeedPct: 15, armorPct: 50 },
    shockPct: 70, shockR: 2.5, shockEvery: 0.3, eternalPerKill: 0.5, eternalCap: 10, clipSpeed: 1.2, shake: [0.45, 0.4],
  },
};

/** Skill rank scaling (+x to skill affixes): damage × (1 + perRank · (rank − 1)). */
export const RANK = { dmgPerRank: 0.1 };

/** Kill feel (applied through combat → monster manager). */
export const KILLS = {
  corpseFling: 1.0,      // × the killing hit's knockback: corpses slide back when a heavy hit kills them
  minFling: 2.4,         // m: every hero killing blow throws the body at least this far (× 0.8–1.25, mass-scaled)
  maxFling: 5,
  swingShare: 0.45,      // tangential share of the throw along the swing arc (hit.swingDir ±1)
  lift: 4.2,             // m/s upward pop of a thrown corpse (short hop, ~0.4 m)
  gravity: 24,
  spin: 7,               // rad/s yaw spin while airborne
  gibOverkill: 0.5,      // × max life of overkill on a hero killing blow …
  gibChance: 0.3,        // … bursts the body into parts this often (crits / explosive skills always do)
};

/**
 * Global monster multipliers on top of combat's scaling.js calibration (packs must still explode under one big skill):
 * hpMul — kept at 1: scaling.js calibrates monster life to the hero's gear — since pass 3 the 'found' curve (the gear a
 *         hero who equips upgrades has: ghoul 1–2 Sunder hits at every level, tools/test/balance/);
 * dmgMul — hordes must hurt ("everything wants to kill me"): the first-minute horde costs a level-1 Ironclad who just
 *          holds LMB ~20 % of his life before the level-up heal, the next packs drain potions, a hero who never dodges
 *          a knight smash can die (measured with tools/test/pass2/play.mjs);
 * flinchChance — big hits (> 30 % life) interrupt a wind-up only this often, so AoE does not silence whole hordes.
 */
export const MONSTERS = { hpMul: 1.0, dmgMul: 1.7, flinchChance: 0.35 };   // flinchChance: a hit > 30 % life interrupts the wind-up
