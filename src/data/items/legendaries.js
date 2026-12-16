// Legendary effects (Brief #75, #76, DESIGN §8). Each entry is one hand-written legendary item
// identity: {id, mod, slots, cls, name, lore, describe, tint}.
//   mod:   skill-mod id (implemented by the class skill file via G.skills.hasMod(caster, mod)) or a
//          generic effect id (implemented by combat/player; parameters in LEGENDARY_MODS below).
//   slots: item TYPES the legendary can be (armour types equal their slot names).
//   cls:   class the effect belongs to, or null (useful to everyone).
// A legendary item = the base of that type + 4 random affixes (top tiers) + this effect.
// Several entries may share a generic mod (different item, same effect) so every slot has
// at least one class-neutral legendary.

/**
 * Every legendary mod id with what it does and tuning parameters for implementers.
 * kind 'skill' → class skill file implements; kind 'generic' → combat / player systems implement.
 */
export const LEGENDARY_MODS = {
  // Ironclad
  cycloneFireTrail: { kind: 'skill', cls: 'ironclad', skill: 'ironCyclone', text: 'Iron Cyclone leaves a trail of burning ground.', params: { trailDps: 0.35, trailDuration: 3 } },
  skyfallAftershock: { kind: 'skill', cls: 'ironclad', skill: 'skyfall', text: "Skyfall's landing sends out three aftershock rings.", params: { rings: 3, interval: 0.35, dmgPct: 60 } },
  rushDrag: { kind: 'skill', cls: 'ironclad', skill: 'bulwarkRush', text: 'Bulwark Rush drags every enemy it strikes along with you and detonates at the end.', params: { explodeDmgPct: 150, radius: 4 } },
  hookCone: { kind: 'skill', cls: 'ironclad', skill: 'chainHook', text: 'Chain Hook pulls every enemy in a cone.', params: { halfAngleDeg: 35 } },
  anvilTriple: { kind: 'skill', cls: 'ironclad', skill: 'anvilDrop', text: 'Anvil Drop falls three times.', params: { count: 3, interval: 0.45 } },
  quakeTrident: { kind: 'skill', cls: 'ironclad', skill: 'earthsplitter', text: 'Earthsplitter splits into three fissures in a fan.', params: { count: 3, spreadDeg: 25 } },
  // Hexweaver
  cometTriple: { kind: 'skill', cls: 'hexweaver', skill: 'emberComet', text: 'Ember Comet falls three times.', params: { count: 3, interval: 0.5, scatter: 2.5 } },
  boltRicochet: { kind: 'skill', cls: 'hexweaver', skill: 'cinderBolt', text: 'Cinder Bolt ricochets between up to 4 enemies.', params: { bounces: 4, range: 8 } },
  novaFrostField: { kind: 'skill', cls: 'hexweaver', skill: 'rimeBurst', text: 'Rime Burst leaves a freezing field behind.', params: { duration: 4, chillPct: 60 } },
  arcStorm: { kind: 'skill', cls: 'hexweaver', skill: 'arcLash', text: 'Arc Lash bounces 6 more times and forks.', params: { extraBounces: 6, forks: 2 } },
  blinkNova: { kind: 'skill', cls: 'hexweaver', skill: 'veilStep', text: 'Veil Step casts Rime Burst where you leave and where you arrive.', params: {} },
  pyreRing: { kind: 'skill', cls: 'hexweaver', skill: 'pyreLine', text: 'Pyre Line becomes a ring of fire around you.', params: { radius: 5 } },
  // Gravecaller
  skeletonsExplode: { kind: 'skill', cls: 'gravecaller', skill: 'bonewake', text: 'Your skeletons explode when they die.', params: { radius: 3, dmgPct: 120 } },
  lanceFan: { kind: 'skill', cls: 'gravecaller', skill: 'marrowLance', text: 'Marrow Lance fires five lances in a fan.', params: { count: 5, spreadDeg: 40 } },
  blastPull: { kind: 'skill', cls: 'gravecaller', skill: 'carrionBlast', text: 'Carrion Blast pulls enemies to the corpse before it bursts.', params: { pullRadius: 7 } },
  golemTrio: { kind: 'skill', cls: 'gravecaller', skill: 'barrowGolem', text: 'Barrow Golem raises three smaller golems.', params: { count: 3, scale: 0.65 } },
  shellBurst: { kind: 'skill', cls: 'gravecaller', skill: 'ossuaryShell', text: 'When Ossuary Shell breaks, it bursts into a ring of bone spears.', params: { spears: 12 } },
  // Generic (combat / player)
  killExplode: { kind: 'generic', cls: null, text: 'Slain enemies have a 20% chance to explode in flame.', params: { chance: 0.2, radius: 3.5, dmgPct: 150, element: 'fire' } },
  fifthHitShock: { kind: 'generic', cls: null, text: 'Every 5th hit releases a stunning shockwave.', params: { every: 5, radius: 4, dmgPct: 100, stun: 1 } },
  lightBurn: { kind: 'generic', cls: null, text: 'Enemies inside your light radius burn.', params: { radius: 6, dpsPct: 20 } },
  killChainLightning: { kind: 'generic', cls: null, text: 'Slain enemies release lightning that arcs to up to 3 nearby foes.', params: { targets: 3, range: 6, dmgPct: 80 } },
  critFreeze: { kind: 'generic', cls: null, text: 'Critical hits freeze non-boss enemies for 1 second.', params: { freeze: 1 } },
  lowLifeWard: { kind: 'generic', cls: null, text: 'Falling below 30% life wraps you in a ward that absorbs damage. Once every 30 seconds.', params: { threshold: 0.3, absorbPctMaxLife: 40, duration: 5, cooldown: 30 } },
  dodgeFlameBurst: { kind: 'generic', cls: null, text: 'Your dodge roll ends in a burst of flame.', params: { radius: 3.5, dmgPct: 120 } },
  potionNova: { kind: 'generic', cls: null, text: 'Drinking a health potion releases a crimson shockwave that hurls enemies back.', params: { radius: 6, dmgPct: 200, knockback: 4 } },
};

function L(id, mod, slots, name, lore, tint = null) {
  const m = LEGENDARY_MODS[mod];
  return { id, mod, slots, cls: m.cls, name, lore, describe: m.text, tint };
}

/** All legendary items. */
export const LEGENDARIES = [
  // ── Ironclad ──
  L('cinderstepGreaves', 'cycloneFireTrail', ['boots'], 'Cinderstep Greaves', 'Every step a coal. Every circle a pyre.', '#ff9a66'),
  L('pauldronsFallingSky', 'skyfallAftershock', ['shoulders'], 'Pauldrons of the Falling Sky', 'The sky fell on Ardun once. These remember how it landed.'),
  L('bulwarkLastGate', 'rushDrag', ['shield'], 'Bulwark of the Last Gate', 'It held the gate of Hallstein for a night and a day. Then it went looking for the enemy.'),
  L('gaolersGrasp', 'hookCone', ['gloves'], "Gaoler's Grasp", "Solvar's seal-wardens never lost a threshold. They only forgot who held the key."),
  L('anvilheart', 'anvilTriple', ['amulet'], 'Anvilheart', 'Beaten three times on a drowned forge, and still it rings.'),
  L('tectonicMaul', 'quakeTrident', ['maul2h'], 'Tectonic Maul', 'Strike the ground hard enough and the ground strikes back.'),
  // ── Hexweaver ──
  L('crownThriceBurned', 'cometTriple', ['helm'], 'Crown of the Thrice-Burned', 'They burned her at the stake three times. She did not stay dead for any of them.', '#ffb070'),
  L('wandRestlessEmbers', 'boltRicochet', ['wand'], 'Wand of Restless Embers', 'A spark that will not settle is a spark that finds a throat.'),
  L('ringLongWinter', 'novaFrostField', ['ring'], 'Ring of the Long Winter', 'Somewhere under the withering it is still the winter the Order prayed would end.', '#bfe4ff'),
  L('stormheraldsStaff', 'arcStorm', ['staff'], "Stormherald's Staff", 'She announced every storm for forty years. Then she began to bring them.', '#c8d8ff'),
  L('veilwalkersBoots', 'blinkNova', ['boots'], "Veilwalker's Boots", 'Frost where she stood, frost where she arrived, and nothing at all between.'),
  L('girdlePyre', 'pyreRing', ['belt'], 'Girdle of the Pyre', 'The flames never touched her. They formed a ring and waited for permission.'),
  // ── Gravecaller ──
  L('crownBrittleKings', 'skeletonsExplode', ['helm'], 'Crown of Brittle Kings', 'Old kings shatter at a touch. What is left of their pride shatters louder.', '#efe6cf'),
  L('marrowlordsGrip', 'lanceFan', ['gloves'], "Marrowlord's Grip", 'One spine is a weapon. Five is an argument.'),
  L('gravemawAmulet', 'blastPull', ['amulet'], 'Gravemaw Amulet', 'The grave is hungry, and it likes its meals gathered close.'),
  L('effigyOfMany', 'golemTrio', ['chest'], 'Effigy of Many', 'Sewn from three barrow-dead who would not agree to lie still alone.'),
  L('wailingShroud', 'shellBurst', ['chest'], 'Wailing Shroud', 'The bones that guard you hate to be broken. They make it known.'),
  // ── Class-neutral ──
  L('ringAshenPact', 'killExplode', ['ring'], 'Ring of the Ember Pact', 'Signed in soot. Paid in others.', '#ff8a5a'),
  L('bellbreaker', 'fifthHitShock', ['maul2h'], 'Bellbreaker', 'Forged from the clapper of the last bell. It still wants to ring.', '#e0b070'),
  L('lanternLastEmber', 'lightBurn', ['amulet'], 'Lantern of the Last Ember', 'Carry the fire down, they said. No one said the fire would be hungry.', '#ffc070'),
  L('stormwake', 'killChainLightning', ['sword1h'], 'Stormwake', 'Where it has been, the air still smells of rain and copper.', '#c8d8ff'),
  L('thunderhewn', 'killChainLightning', ['axe1h'], 'Thunderhewn', 'Cut from an oak the storm had already split for it.'),
  L('stormcatcherGauntlets', 'killChainLightning', ['gloves'], 'Stormcatcher Gauntlets', 'Hold out your hand in a storm long enough and the storm holds back.'),
  L('wintersHeadsman', 'critFreeze', ['axe2h'], "Winter's Headsman", 'The frozen court took heads and never spilled a drop.', '#cfe8ff'),
  L('rimefinger', 'critFreeze', ['wand'], 'Rimefinger', 'Point it at a man and his last breath freezes in his chest.'),
  L('unguttedVigil', 'lowLifeWard', ['mace1h'], 'The Unguttered Vigil', "A lay sister's mace, still warm from her last stand at the chapel door."),
  L('hauberkUndyingEmber', 'lowLifeWard', ['chest'], 'Hauberk of the Undying Ember', 'Its wearer burned for nine days and walked out of the pyre on the tenth.'),
  L('unbrokenDoor', 'lowLifeWard', ['shield'], 'The Unbroken Door', 'Splintered, scorched and bloodied. Never opened.'),
  L('flickerfang', 'dodgeFlameBurst', ['dagger'], 'Flickerfang', 'Never where you struck. Always where you burn.', '#ffb080'),
  L('embertread', 'dodgeFlameBurst', ['boots'], 'Embertread', 'Run through the fire, and leave it behind you a little bigger.'),
  L('crimsonVow', 'potionNova', ['sword2h'], 'The Crimson Vow', 'Drink to the oath, and let the oath answer.', '#ff9090'),
  L('sashRedTithe', 'potionNova', ['belt'], 'Sash of the Red Tithe', 'Every draught owes a debt. Your enemies settle it.'),
  L('harvestOfCinders', 'killExplode', ['scythe'], 'Harvest of Cinders', 'In Ardun they burned the stubble after the harvest. Now the harvesters burn.'),
  L('bellringersYoke', 'fifthHitShock', ['shoulders'], "Bellringer's Yoke", 'A ringer does not carry the bell. He carries the silence after.'),
  L('crownKeptFlame', 'lightBurn', ['helm'], 'Crown of the Kept Flame', 'The Order kept one flame alight for three hundred years. This was its circlet.'),
  L('beaconOfTheOrder', 'lightBurn', ['staff'], 'Beacon of the First Station', 'The dark backs away from it like a whipped dog.'),
];

/** Lookup by id. */
export const LEGENDARY_BY_ID = Object.fromEntries(LEGENDARIES.map((l) => [l.id, l]));

/** Distinct legendary mod ids. */
export const LEGENDARY_MOD_IDS = Object.keys(LEGENDARY_MODS);

/**
 * Legendaries that may roll on `type`, preferring class `cls` (class-neutral always allowed).
 * Falls back to other classes' legendaries of that type, then to [] (caller picks another type).
 */
export function legendariesFor(type, cls) {
  const ofType = LEGENDARIES.filter((l) => l.slots.includes(type));
  if (!cls) return ofType;
  const fit = ofType.filter((l) => !l.cls || l.cls === cls);
  return fit.length ? fit : ofType;
}
