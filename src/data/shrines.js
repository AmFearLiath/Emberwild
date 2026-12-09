// Shrines (Brief #94): touch a shrine in the world for a short blessing.
// {id, name, color, duration (s), stats: {statKey: value} (stat keys from items/stats.js),
//  flags: {invulnerable?}, banner, line}. The world spawns them (seeded), the player/stats system
// applies `stats` as a timed buff and `flags` directly; emit 'shrine:activated' {kind: id}.

export const SHRINES = {
  swiftness: {
    id: 'swiftness', name: 'Shrine of the Grey Wind', color: '#9fd8ff', duration: 30,
    stats: { moveSpeedPct: 35, atkSpeedPct: 15, castSpeedPct: 15 }, flags: {},
    banner: 'Swiftness', line: 'The wind takes your side, for once.',
  },
  fury: {
    id: 'fury', name: 'Shrine of the Red Bell', color: '#ff5a3a', duration: 30,
    stats: { dmgPct: 50, critChance: 10 }, flags: {},
    banner: 'Fury', line: 'A bell rings somewhere in your blood.',
  },
  greed: {
    id: 'greed', name: 'Shrine of the Tithe', color: '#e6c27a', duration: 60,
    stats: { goldFind: 150, magicFind: 75 }, flags: {},
    banner: 'Greed', line: 'The dead owe you. Collect.',
  },
  warding: {
    id: 'warding', name: 'Shrine of the Last Watch', color: '#fff2c0', duration: 8,
    stats: {}, flags: { invulnerable: true },
    banner: 'Untouchable', line: 'For a few heartbeats, nothing in Aethelgard can touch you.',
  },
  kindling: {
    id: 'kindling', name: 'Shrine of Kindling', color: '#ffa04a', duration: 30,
    stats: { cdrPct: 30, resourceRegen: 12 }, flags: {},
    banner: 'Kindled', line: 'The fire inside you will not wait.',
  },
};

export const SHRINE_IDS = Object.keys(SHRINES);

/** Pick a shrine kind with a seeded rng ({next()}). Warding is rarer (it is very strong). */
export function rollShrine(rng) {
  const weights = { swiftness: 3, fury: 3, greed: 2, warding: 1, kindling: 2 };
  let total = 0;
  for (const k of SHRINE_IDS) total += weights[k];
  let r = rng.next() * total;
  for (const k of SHRINE_IDS) { r -= weights[k]; if (r < 0) return k; }
  return 'fury';
}
