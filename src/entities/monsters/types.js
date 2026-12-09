// Monster type table (DESIGN §6, Brief #56–#59, #63). Pure data: stats, AI profile, attacks, sounds, death
// bias, resists. Timing comes from the rig GLBs (docs/ASSETS.md): every attack's wind-up = the rig's
// `impact_<Clip>` extra (scaled by the play rate), melee telegraphs are placed at `reach_<Clip>`.
//
// Attack fields:
//   id, clip, kind ('swipe' direct light hit | 'tele' telegraphed shape | 'lunge' line + leap | 'projectile' |
//   'fireball' (projectile + impact circle) | 'summon' | 'swell' (bloater) | 'charge' (dash line) | 'bite' (worm) |
//   'emerge' (worm erupts under the target) | 'spit' (lob → ground pool)),
//   range (start when the target is within), minRange, cooldown (s), weight (pick chance), dmg (× monster damage),
//   element, status, knockback (m), stagger (s), telegraph {shape: circle|cone|line|ring, r, angle (full, rad),
//   length, width, inner, at: 'reach'|'self'|'target'}, projectile {visual, speed, radius, count, spread, homing,
//   range, aoeR}, summon {type, n, max}, sound (action suffix for G.audio.monster / full id), shake.
//
// Type fields: id, name, family, rig, rank, faction, ai, hpMul, dmgMul, speed (chase m/s), wander (m/s),
// radius, mass, scale, aggroRange, keepDist [min, max] (ranged), turnRate (rad/s), moveClip, idleClip, flyer, tint [r,g,b],
// attacks[], death {bias: corpse|ash|explode|embers|shatter, fx: blood|bone|water|ember|molten|poison|dust},
// sounds {prefix ('mon'|'mini'), aggro, attack…}, xpMul, armorMul (combat scaling.monsterArmor), resist {physical, fire, frost, lightning, shadow},
// ccImmune (miniboss: no stun/freeze/fear), block {arc, reduction} (shield bearers), trail ('embers').

const DEG = Math.PI / 180;
const NO_RES = { physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 0 };
const res = (o) => ({ ...NO_RES, ...o });

const ghoulBase = {
  family: 'ghouls', ai: 'swarm', hpMul: 1, dmgMul: 0.85, speed: 5.2,   // 0.55 → 0.74 → 0.85 (carry: hold-LMB horde cost only 11–24 %)
  wander: 1.3, radius: 0.4, mass: 1, scale: 1,
  aggroRange: 16, turnRate: 11, moveClip: 'Run', idleClip: 'Idle', xpMul: 1, armorMul: 0, resist: res({}),
  death: { bias: 'corpse', fx: 'blood' },
  attacks: [
    { id: 'claw', clip: 'Attack', kind: 'swipe', range: 1.35, cooldown: 1.0, weight: 3, dmg: 1.15, element: 'physical', sound: 'attack' },   // 1.25 → 1.1 → 1.0 s, dmg 1 → 1.15: the horde must bite
    { id: 'lunge', clip: 'Attack2', kind: 'lunge', range: 3.2, minRange: 1.6, cooldown: 4.0, weight: 1.2, dmg: 2.0, element: 'physical',   // 1.5 → 2.0: a telegraphed lunge you ignore should sting
      telegraph: { shape: 'line', length: 2.5, width: 0.95 }, lunge: 1.7, sound: 'lunge', knockback: 0.6 },
  ],
};

/** @type {Record<string, object>} */
export const MONSTER_TYPES = {
  // ------------------------------------------------------------------------------------------- ghouls
  // tint: albedo × — ash-grey with a sickly green cast, a shade below the hero's pale steel so he reads inside a horde
  ghoul: { ...ghoulBase, id: 'ghoul', name: 'Ash-ghoul', rig: 'ghoul', tint: [0.7, 0.74, 0.64] },
  ghoulDrowned: {
    ...ghoulBase, id: 'ghoulDrowned', name: 'Drowned Ghoul', rig: 'ghoulDrowned', hpMul: 1.3, dmgMul: 0.62, speed: 4.4, xpMul: 1.15,
    resist: res({ frost: 0.25, fire: 0.1, lightning: -0.2 }), death: { bias: 'corpse', fx: 'water' },
    attacks: [
      ghoulBase.attacks[0],
      { id: 'grab', clip: 'Attack2', kind: 'lunge', range: 2.8, minRange: 1.2, cooldown: 5, weight: 1.2, dmg: 1.2, element: 'physical',
        telegraph: { shape: 'line', length: 2.3, width: 1.1 }, lunge: 1.2, status: { slow: { pct: 45, dur: 2 } }, sound: 'grab' },
    ],
  },
  ghoulCharred: {
    ...ghoulBase, id: 'ghoulCharred', name: 'Charred Ghoul', rig: 'ghoulCharred', hpMul: 1.1, dmgMul: 0.62, speed: 5.4, xpMul: 1.1,
    resist: res({ fire: 0.5, frost: -0.25 }), death: { bias: 'ash', fx: 'ember' }, trail: 'embers',
    attacks: [
      { ...ghoulBase.attacks[0], element: 'fire', status: { burn: { dps: 0.25, dur: 2 } } },
      { ...ghoulBase.attacks[1], element: 'fire' },
    ],
  },

  // ------------------------------------------------------------------------------------------- knights
  knight: {
    id: 'knight', name: 'Hollowsworn Knight', family: 'knights', rig: 'knight', ai: 'brute',
    hpMul: 3.2, dmgMul: 1.6, speed: 1.9, wander: 0.9, radius: 0.6, mass: 4, scale: 1, aggroRange: 14, turnRate: 4,   // ~5–6 real Sunder swings
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 4, armorMul: 1, resist: res({ physical: 0.2, lightning: -0.1 }),
    death: { bias: 'corpse', fx: 'metal' },
    attacks: [
      { id: 'smash', clip: 'Attack', kind: 'tele', range: 2.7, cooldown: 2.8, weight: 2, dmg: 2.5, element: 'physical',   // ~20 % life on starter gear: dodge it
        telegraph: { shape: 'cone', r: 3.2, angle: 70 * DEG, at: 'self' }, knockback: 1.6, stagger: 0.25, sound: 'attack', impactSound: 'smash', shake: 0.25 },
      { id: 'sweep', clip: 'Attack2', kind: 'tele', range: 2.3, cooldown: 3.4, weight: 1.2, dmg: 1.4, element: 'physical',
        telegraph: { shape: 'cone', r: 2.7, angle: 150 * DEG, at: 'self' }, knockback: 1.0, sound: 'attack' },
    ],
  },
  knightMolten: {
    id: 'knightMolten', name: 'Molten Hollowsworn', family: 'knights', rig: 'knightMolten', ai: 'brute',
    hpMul: 3.5, dmgMul: 1.7, speed: 1.9, wander: 0.9, radius: 0.6, mass: 4, scale: 1, aggroRange: 14, turnRate: 4,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 4.5, armorMul: 1, resist: res({ physical: 0.15, fire: 0.6, frost: -0.25 }),
    death: { bias: 'ash', fx: 'molten' },
    attacks: [
      { id: 'slam', clip: 'Attack', kind: 'tele', range: 2.7, cooldown: 3, weight: 2, dmg: 2.4, element: 'fire',
        telegraph: { shape: 'circle', r: 2.3, at: 'reach' }, status: { burn: { dps: 0.3, dur: 3 } }, ground: { kind: 'fire', r: 1.8, dur: 3 },
        knockback: 1.4, sound: 'attack', impactSound: 'slam', shake: 0.3 },
      { id: 'sweep', clip: 'Attack2', kind: 'tele', range: 2.3, cooldown: 3.4, weight: 1.2, dmg: 1.4, element: 'fire',
        telegraph: { shape: 'cone', r: 2.7, angle: 150 * DEG, at: 'self' }, knockback: 1.0, sound: 'attack' },
    ],
  },

  // ------------------------------------------------------------------------------------------- ranged
  archer: {
    id: 'archer', name: 'Bone Archer', family: 'skeletons', rig: 'archer', ai: 'ranged',
    hpMul: 0.9, dmgMul: 0.8, speed: 3.4, wander: 1.0, radius: 0.4, mass: 1, scale: 1, aggroRange: 20, turnRate: 7,
    keepDist: [8, 12], moveClip: 'Walk', idleClip: 'Idle', xpMul: 1.3, armorMul: 0, resist: res({ physical: 0.1, frost: 0.1, shadow: 0.2 }),
    death: { bias: 'corpse', fx: 'bone' },
    attacks: [
      { id: 'shoot', clip: 'Attack', kind: 'projectile', range: 16, cooldown: 2.4, weight: 3, dmg: 1, element: 'physical',
        projectile: { visual: 'arrow', speed: 21, radius: 0.25, count: 1, range: 20 }, telegraph: { shape: 'line', width: 0.22 }, sound: 'bow' },
      { id: 'volley', clip: 'Attack', kind: 'projectile', range: 14, cooldown: 7, weight: 1, dmg: 0.8, element: 'physical',
        projectile: { visual: 'arrow', speed: 19, radius: 0.25, count: 3, spread: 0.22, range: 18 }, telegraph: { shape: 'line', width: 0.22 }, sound: 'bow' },
    ],
  },
  imp: {
    id: 'imp', name: 'Cinder Imp', family: 'imps', rig: 'imp', ai: 'caster', flyer: true,
    hpMul: 0.8, dmgMul: 1.0, speed: 4.6, wander: 1.4, radius: 0.45, mass: 0.8, scale: 1, aggroRange: 20, turnRate: 8,
    keepDist: [6, 10], moveClip: 'Fly', idleClip: 'Idle', xpMul: 1.5, armorMul: 0, resist: res({ fire: 0.75, frost: -0.3 }),
    death: { bias: 'embers', fx: 'ember' }, flee: { dur: 1.3, cooldown: 3.5 },
    attacks: [
      { id: 'fireball', clip: 'Cast', kind: 'fireball', range: 13, cooldown: 2.6, weight: 1, dmg: 1, element: 'fire', status: { burn: { dps: 0.3, dur: 2 } },
        projectile: { visual: 'fireball', speed: 11, radius: 0.35, count: 1, aoeR: 1.5 }, telegraph: { shape: 'circle', r: 1.5, at: 'target' }, sound: 'fireball_cast' },
    ],
  },

  // ------------------------------------------------------------------------------------------- wardens
  shieldbearer: {
    id: 'shieldbearer', name: 'Tomb Warden', family: 'wardens', rig: 'shieldbearer', ai: 'shield',
    hpMul: 3, dmgMul: 1.2, speed: 1.55, wander: 0.8, radius: 0.65, mass: 3, scale: 1, aggroRange: 14, turnRate: 2.4,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 3, armorMul: 0.8, resist: res({ physical: 0.15 }),
    block: { arc: 62 * DEG, reduction: 0.9 }, death: { bias: 'corpse', fx: 'metal' },
    attacks: [
      { id: 'bash', clip: 'Attack', kind: 'tele', range: 2.2, cooldown: 2.6, weight: 1, dmg: 2.2, element: 'physical',
        telegraph: { shape: 'cone', r: 2.5, angle: 80 * DEG, at: 'self' }, knockback: 2.6, stagger: 0.3, sound: 'bash', shake: 0.15 },
    ],
  },
  shieldbearerObsidian: {
    id: 'shieldbearerObsidian', name: 'Obsidian Warden', family: 'wardens', rig: 'shieldbearerObsidian', ai: 'shield',
    hpMul: 3.4, dmgMul: 1.3, speed: 1.55, wander: 0.8, radius: 0.65, mass: 3.2, scale: 1, aggroRange: 14, turnRate: 2.4,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 3.5, armorMul: 0.9, resist: res({ physical: 0.15, fire: 0.6, frost: -0.2 }),
    block: { arc: 62 * DEG, reduction: 0.9 }, death: { bias: 'corpse', fx: 'molten' },
    attacks: [
      { id: 'bash', clip: 'Attack', kind: 'tele', range: 2.2, cooldown: 2.6, weight: 1, dmg: 2.2, element: 'fire', status: { burn: { dps: 0.3, dur: 2 } },
        telegraph: { shape: 'cone', r: 2.5, angle: 80 * DEG, at: 'self' }, knockback: 2.6, stagger: 0.3, sound: 'bash', shake: 0.15 },
    ],
  },

  // ------------------------------------------------------------------------------------------- bloated
  bloater: {
    id: 'bloater', name: 'Bloated Corpse', family: 'bloated', rig: 'bloater', ai: 'exploder',
    hpMul: 1.6, dmgMul: 2.5, speed: 1.05, wander: 0.5, radius: 0.8, mass: 3, scale: 1, aggroRange: 14, turnRate: 3,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 2, armorMul: 0, resist: res({ shadow: 0.2, fire: -0.2 }),
    death: { bias: 'explode', fx: 'poison' },
    attacks: [
      { id: 'swell', clip: 'Swell', kind: 'swell', range: 2.6, cooldown: 99, weight: 1, dmg: 1.8, element: 'physical',   // ~25 % life
        status: { slow: { pct: 30, dur: 2 } }, telegraph: { shape: 'circle', r: 3.4, at: 'self' }, ground: { kind: 'poison', r: 2.6, dur: 5 },
        sound: 'swell', shake: 0.45 },
    ],
  },

  // ------------------------------------------------------------------------------------------- worms
  burrower: {
    id: 'burrower', name: 'Ashmaw Burrower', family: 'worms', rig: 'burrower', ai: 'burrower',
    hpMul: 2.2, dmgMul: 1.4, speed: 5.5, wander: 2, radius: 1.1, mass: 6, scale: 1, aggroRange: 18, turnRate: 5,
    moveClip: 'Idle', idleClip: 'Idle', xpMul: 3.5, armorMul: 0.3, resist: res({ physical: 0.1 }), rigOffsetZ: -1.25,
    death: { bias: 'corpse', fx: 'blood' },
    attacks: [
      { id: 'emerge', clip: 'Emerge', kind: 'emerge', range: 1, cooldown: 0, weight: 0, dmg: 2.4, element: 'physical',
        telegraph: { shape: 'circle', r: 1.8, at: 'target' }, knockback: 2, stagger: 0.35, sound: 'emerge', shake: 0.4 },
      { id: 'bite', clip: 'Attack', kind: 'bite', range: 1.9, cooldown: 1.7, weight: 1, dmg: 1, element: 'physical',
        telegraph: { shape: 'circle', r: 1.35, at: 'reach' }, knockback: 1, sound: 'attack', shake: 0.15 },
    ],
  },
  burrowerMagma: {
    id: 'burrowerMagma', name: 'Magma Burrower', family: 'worms', rig: 'burrowerMagma', ai: 'burrower',
    hpMul: 2.4, dmgMul: 1.5, speed: 5.5, wander: 2, radius: 1.1, mass: 6, scale: 1, aggroRange: 18, turnRate: 5,
    moveClip: 'Idle', idleClip: 'Idle', xpMul: 4, armorMul: 0.4, resist: res({ physical: 0.1, fire: 0.6, frost: -0.2 }), rigOffsetZ: -1.25,
    death: { bias: 'ash', fx: 'molten' },
    attacks: [
      { id: 'emerge', clip: 'Emerge', kind: 'emerge', range: 1, cooldown: 0, weight: 0, dmg: 2.4, element: 'fire', status: { burn: { dps: 0.3, dur: 3 } },
        telegraph: { shape: 'circle', r: 1.8, at: 'target' }, ground: { kind: 'lava', r: 1.6, dur: 4 }, knockback: 2, stagger: 0.35, sound: 'emerge', shake: 0.4 },
      { id: 'bite', clip: 'Attack', kind: 'bite', range: 1.9, cooldown: 1.7, weight: 1, dmg: 1, element: 'fire',
        telegraph: { shape: 'circle', r: 1.35, at: 'reach' }, knockback: 1, sound: 'attack', shake: 0.15 },
    ],
  },

  // ------------------------------------------------------------------------------------------- allies (Gravecaller)
  skeleton: {
    id: 'skeleton', name: 'Bonewalker', family: 'minions', rig: 'skeleton', ai: 'minion', faction: 'hero',
    hpMul: 1.6, dmgMul: 0.7, speed: 5.6, wander: 1.5, radius: 0.4, mass: 1, scale: 1, aggroRange: 10, turnRate: 10,
    moveClip: 'Run', idleClip: 'Idle', riseClip: 'Rise', xpMul: 0, armorMul: 0.3, resist: res({ shadow: 0.3 }),
    death: { bias: 'corpse', fx: 'bone', noCorpse: true },
    attacks: [
      { id: 'slash', clip: 'Attack', kind: 'swipe', range: 1.4, cooldown: 1.0, weight: 1, dmg: 1, element: 'physical', sound: 'attack' },
    ],
  },
  golem: {
    id: 'golem', name: 'Barrow Golem', family: 'minions', rig: 'golem', ai: 'minion', faction: 'hero', taunt: true,
    hpMul: 8, dmgMul: 1.6, speed: 3.4, wander: 1, radius: 1.0, mass: 6, scale: 1, aggroRange: 10, turnRate: 4,
    moveClip: 'Walk', idleClip: 'Idle', riseClip: 'Rise', xpMul: 0, armorMul: 1.5, resist: res({ physical: 0.2, shadow: 0.3 }),
    death: { bias: 'corpse', fx: 'stone', noCorpse: true },
    attacks: [
      { id: 'slam', clip: 'Attack', kind: 'swipe', range: 2.5, cooldown: 1.8, weight: 1, dmg: 1, element: 'physical', aoeR: 2.0,
        knockback: 1.5, stagger: 0.3, sound: 'attack', impactSound: 'slam', shake: 0.12 },
    ],
  },

  // ------------------------------------------------------------------------------------------- mini-bosses
  harrowgast: {
    id: 'harrowgast', name: 'Harrowgast, the Field-Reaper', family: 'ghouls', rig: 'harrowgast', ai: 'miniboss', rank: 'miniboss',
    hpMul: 1.3, dmgMul: 1.0, speed: 2.5, wander: 0.8, radius: 1.0, mass: 10, scale: 1, aggroRange: 18, turnRate: 3,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 1, armorMul: 0.8, resist: res({ fire: -0.15, shadow: 0.3 }), ccImmune: true,
    death: { bias: 'corpse', fx: 'blood' }, sounds: { prefix: 'mini' },
    attacks: [
      { id: 'sweep', clip: 'Attack', kind: 'tele', range: 3.4, cooldown: 3, weight: 3, dmg: 1.6, element: 'physical',
        telegraph: { shape: 'cone', r: 3.9, angle: 150 * DEG, at: 'self' }, knockback: 2.2, stagger: 0.3, sound: 'sweep', shake: 0.3 },
      { id: 'reap', clip: 'Attack2', kind: 'tele', range: 4.8, minRange: 1.5, cooldown: 5.5, weight: 2, dmg: 2.2, element: 'physical',
        telegraph: { shape: 'line', length: 5.4, width: 1.7, at: 'self' }, knockback: 2.5, stagger: 0.4, sound: 'sweep', shake: 0.4 },
      { id: 'crows', clip: 'Cast', kind: 'projectile', range: 13, minRange: 3, cooldown: 7, weight: 2, dmg: 0.45, element: 'shadow',
        projectile: { visual: 'crow', speed: 9.5, radius: 0.4, count: 7, spread: 0.95, homing: 1.4, range: 16 }, sound: 'crows' },
      { id: 'summon', clip: 'Summon', kind: 'summon', range: 16, cooldown: 14, weight: 2.5, dmg: 0, summon: { type: 'ghoul', n: 5, max: 10, r: 4 }, sound: 'summon' },
    ],
  },
  siltAbbot: {
    id: 'siltAbbot', name: 'The Silt Abbot', family: 'ghouls', rig: 'siltAbbot', ai: 'miniboss', rank: 'miniboss',
    hpMul: 1.3, dmgMul: 1.0, speed: 2.1, wander: 0.7, radius: 0.9, mass: 9, scale: 1, aggroRange: 18, turnRate: 3,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 1, armorMul: 0.6, resist: res({ frost: 0.35, lightning: -0.2 }), ccImmune: true,
    death: { bias: 'corpse', fx: 'water' }, sounds: { prefix: 'mini' },
    attacks: [
      { id: 'waterbolt', clip: 'Cast', kind: 'projectile', range: 14, minRange: 2.5, cooldown: 3.6, weight: 3, dmg: 0.6, element: 'frost',
        status: { chill: { pct: 30, dur: 2 } }, projectile: { visual: 'waterBolt', speed: 13, radius: 0.35, count: 5, spread: 0.6, range: 18 },
        volleys: 2, sound: 'waterbolt' },
      { id: 'lanternSlam', clip: 'Attack', kind: 'tele', range: 3.5, cooldown: 6, weight: 2, dmg: 2, element: 'frost',
        telegraph: { shape: 'ring', r: 5, inner: 0.28, at: 'self' }, knockback: 2.5, stagger: 0.4, sound: 'lantern_slam', shake: 0.35 },
      { id: 'summon', clip: 'Summon', kind: 'summon', range: 16, cooldown: 15, weight: 2, dmg: 0, summon: { type: 'ghoulDrowned', n: 4, max: 8, r: 4 }, sound: 'summon' },
    ],
  },
  slagjaw: {
    id: 'slagjaw', name: 'Slagjaw, the Furnace Brute', family: 'knights', rig: 'slagjaw', ai: 'miniboss', rank: 'miniboss',
    hpMul: 1.45, dmgMul: 1.1, speed: 2.3, wander: 0.7, radius: 1.3, mass: 12, scale: 1, aggroRange: 18, turnRate: 2.6,
    moveClip: 'Walk', idleClip: 'Idle', xpMul: 1, armorMul: 1.2, resist: res({ fire: 0.75, frost: -0.2, physical: 0.1 }), ccImmune: true,
    death: { bias: 'corpse', fx: 'molten' }, sounds: { prefix: 'mini' },
    attacks: [
      { id: 'pound', clip: 'Attack', kind: 'tele', range: 3.2, cooldown: 4, weight: 3, dmg: 1.8, element: 'fire',
        telegraph: { shape: 'circle', r: 2.9, at: 'reach' }, aftershocks: 3, knockback: 2, stagger: 0.35, sound: 'pound', shake: 0.45 },
      { id: 'charge', clip: 'Attack2', kind: 'charge', range: 11, minRange: 4, cooldown: 8, weight: 2, dmg: 2.2, element: 'physical',
        telegraph: { shape: 'line', length: 10, width: 2.4, at: 'self' }, knockback: 3.5, stagger: 0.5, sound: 'charge', shake: 0.5 },
      { id: 'spit', clip: 'Cast', kind: 'spit', range: 13, minRange: 3, cooldown: 5, weight: 2, dmg: 0.9, element: 'fire', status: { burn: { dps: 0.4, dur: 3 } },
        projectile: { visual: 'cinderBolt', speed: 12, radius: 0.45, aoeR: 2.0 }, telegraph: { shape: 'circle', r: 2.0, at: 'target' },
        ground: { kind: 'lava', r: 2.1, dur: 5 }, sound: 'spit' },
    ],
  },
};

/** Which types the dev panel / debug offer, in display order. */
export const TYPE_ORDER = ['ghoul', 'ghoulDrowned', 'ghoulCharred', 'knight', 'knightMolten', 'archer', 'imp', 'shieldbearer',
  'shieldbearerObsidian', 'bloater', 'burrower', 'burrowerMagma', 'skeleton', 'golem', 'harrowgast', 'siltAbbot', 'slagjaw'];

/** Rig ids used by regular (instanced) monsters. */
export const RIG_IDS = [...new Set(TYPE_ORDER.map((t) => MONSTER_TYPES[t].rig))];

/** Families → types (elite packs, mixed spawns). */
export const FAMILIES = {
  ghouls: ['ghoul', 'ghoulDrowned', 'ghoulCharred'],
  knights: ['knight', 'knightMolten'],
  skeletons: ['archer'],
  imps: ['imp'],
  wardens: ['shieldbearer', 'shieldbearerObsidian'],
  bloated: ['bloater'],
  worms: ['burrower', 'burrowerMagma'],
};

/** Area → default family member (a 'ghouls' pack in the Hollow uses charred ghouls, …). */
export const AREA_VARIANTS = {
  greyfields: { ghouls: 'ghoul', knights: 'knight', wardens: 'shieldbearer', worms: 'burrower' },
  catacombs: { ghouls: 'ghoulDrowned', knights: 'knight', wardens: 'shieldbearer', worms: 'burrower' },
  hollow: { ghouls: 'ghoulCharred', knights: 'knightMolten', wardens: 'shieldbearerObsidian', worms: 'burrowerMagma' },
};

export function getType(id) {
  const t = MONSTER_TYPES[id];
  if (!t) throw new Error(`[monsters] unknown type "${id}"`);
  return t;
}

/**
 * Play a monster sound: full ids (affix_*, death_* …) directly, type actions through G.audio.monster (mon_/mini_ prefix
 * + family fallback: knightMolten → knight, shieldbearerObsidian → shieldbearer …).
 */
export function monsterSound(G, type, action, x, z, opts = {}) {
  if (!action || !G.audio) return null;
  if (/^(mon|mini|boss|affix|elite|death|hit|telegraph|status)_/.test(action)) return G.audio.play(action, { x, z, ...opts });
  if (typeof G.audio.monster === 'function') return G.audio.monster(type.id, action, x, z, opts);
  return G.audio.play(soundId(type, action), { x, z, ...opts });
}

/** Sound id for a type action: 'mon_ghoul_attack' / 'mini_harrowgast_sweep'. */
export function soundId(type, action) {
  if (action.includes('_') && /^(mon|mini|boss|affix|elite|death|hit|telegraph|status)_/.test(action)) return action;
  const prefix = (type.sounds && type.sounds.prefix) || 'mon';
  return `${prefix}_${type.id}_${action}`;
}
