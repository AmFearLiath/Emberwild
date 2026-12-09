// Master Gathering & Harvesting Balance System ("Axt & Spitzhacke")
// Detailed definitions for active 3D woodcutting, rock & ore mining, sweet-spot critical strikes,
// physics-based rolling 3D loot drops, and spatial node respawn rates.

export const GATHERING_TOOLS = {
  copper_axe: {
    id: 'copper_axe',
    type: 'axe',
    tier: 1,
    name: 'Kupfer-Holzfälleraxt',
    damagePerHit: 25,
    durabilityLossPerHit: 1,
  },
  iron_axe: {
    id: 'iron_axe',
    type: 'axe',
    tier: 2,
    name: 'Geschmiedete Eisenaxt',
    damagePerHit: 45,
    durabilityLossPerHit: 0.8,
  },
  tempered_axe: {
    id: 'tempered_axe',
    type: 'axe',
    tier: 3,
    name: 'Glutstahl-Bartaxt',
    damagePerHit: 75,
    durabilityLossPerHit: 0.5,
  },
  copper_pickaxe: {
    id: 'copper_pickaxe',
    type: 'pickaxe',
    tier: 1,
    name: 'Kupfer-Spitzhacke',
    damagePerHit: 20,
    durabilityLossPerHit: 1,
  },
  iron_pickaxe: {
    id: 'iron_pickaxe',
    type: 'pickaxe',
    tier: 2,
    name: 'Geschmiedete Spitzhacke',
    damagePerHit: 40,
    durabilityLossPerHit: 0.8,
  },
  master_pickaxe: {
    id: 'master_pickaxe',
    type: 'pickaxe',
    tier: 3,
    name: 'Zwergen-Runenpicke',
    damagePerHit: 70,
    durabilityLossPerHit: 0.5,
  },
};

/**
 * 3D Resource Node Definitions
 */
export const RESOURCE_NODES = {
  // --- WOODCUTTING (Bäume) ---
  tree_birch: {
    id: 'tree_birch',
    category: 'wood',
    name: 'Silber-Birke',
    requiredTool: 'axe',
    minToolTier: 1,
    maxHp: 60,
    hitSfx: 'world_wood_chop',
    fallSfx: 'world_tree_fall',
    particleColor: 0xd8c8aa,
    sweetSpotArc: 0.85, // radians (~48°)
    drops: [
      { itemId: 'wood', count: [3, 5], chance: 1.0 },
      { itemId: 'resin_birch', count: [1, 2], chance: 0.65 },
      { itemId: 'tree_bark', count: [1, 3], chance: 0.8 },
    ],
    respawnSeconds: 180,
  },
  tree_pine: {
    id: 'tree_pine',
    category: 'wood',
    name: 'Hochland-Kiefer',
    requiredTool: 'axe',
    minToolTier: 1,
    maxHp: 90,
    hitSfx: 'world_wood_chop',
    fallSfx: 'world_tree_fall',
    particleColor: 0x8a6a4a,
    sweetSpotArc: 0.75,
    drops: [
      { itemId: 'wood', count: [4, 7], chance: 1.0 },
      { itemId: 'resin_pine', count: [2, 3], chance: 0.75 },
      { itemId: 'pinecone_amber', count: [1, 1], chance: 0.35 },
    ],
    respawnSeconds: 240,
  },
  tree_oak: {
    id: 'tree_oak',
    category: 'wood',
    name: 'Uralte Knorrige Eiche',
    requiredTool: 'axe',
    minToolTier: 1,
    maxHp: 130,
    hitSfx: 'world_wood_chop',
    fallSfx: 'world_tree_fall',
    particleColor: 0x5a3e28,
    sweetSpotArc: 0.65,
    drops: [
      { itemId: 'wood', count: [6, 10], chance: 1.0 },
      { itemId: 'hardwood_oak', count: [2, 4], chance: 0.85 },
      { itemId: 'golden_amber', count: [1, 2], chance: 0.45 },
    ],
    respawnSeconds: 300,
  },
  tree_ironwood: {
    id: 'tree_ironwood',
    category: 'wood',
    name: 'Schwarzes Eisenholz',
    requiredTool: 'axe',
    minToolTier: 2,
    maxHp: 240,
    hitSfx: 'world_forge_hammer',
    fallSfx: 'world_tree_fall',
    particleColor: 0x2e2b2a,
    sweetSpotArc: 0.5,
    drops: [
      { itemId: 'ironwood_log', count: [4, 8], chance: 1.0 },
      { itemId: 'dense_sap', count: [2, 4], chance: 0.7 },
      { itemId: 'fossil_core', count: [1, 1], chance: 0.25 },
    ],
    respawnSeconds: 480,
  },

  // --- MINING (Felsen & Erzadern) ---
  rock_granite: {
    id: 'rock_granite',
    category: 'mining',
    name: 'Granit-Felsbrocken',
    requiredTool: 'pickaxe',
    minToolTier: 1,
    maxHp: 75,
    hitSfx: 'world_stone_pick',
    breakSfx: 'world_stone_break',
    particleColor: 0x909090,
    sweetSpotArc: 0.8,
    drops: [
      { itemId: 'stone', count: [4, 7], chance: 1.0 },
      { itemId: 'flint_sharp', count: [1, 2], chance: 0.55 },
    ],
    respawnSeconds: 180,
  },
  ore_copper: {
    id: 'ore_copper',
    category: 'mining',
    name: 'Kupferader',
    requiredTool: 'pickaxe',
    minToolTier: 1,
    maxHp: 100,
    hitSfx: 'world_stone_pick',
    breakSfx: 'world_stone_break',
    particleColor: 0xc87d55,
    sweetSpotArc: 0.7,
    drops: [
      { itemId: 'copper_ore', count: [3, 6], chance: 1.0 },
      { itemId: 'stone', count: [2, 4], chance: 0.9 },
      { itemId: 'malachite_chip', count: [1, 1], chance: 0.3 },
    ],
    respawnSeconds: 240,
  },
  ore_iron: {
    id: 'ore_iron',
    category: 'mining',
    name: 'Reiche Eisenader',
    requiredTool: 'pickaxe',
    minToolTier: 1,
    maxHp: 160,
    hitSfx: 'world_stone_pick',
    breakSfx: 'world_stone_break',
    particleColor: 0x8a7265,
    sweetSpotArc: 0.6,
    drops: [
      { itemId: 'iron_ore', count: [4, 8], chance: 1.0 },
      { itemId: 'stone', count: [3, 5], chance: 0.8 },
      { itemId: 'iron_pyrite', count: [1, 2], chance: 0.4 },
    ],
    respawnSeconds: 320,
  },
  ore_silver: {
    id: 'ore_silver',
    category: 'mining',
    name: 'Glimmernde Silberader',
    requiredTool: 'pickaxe',
    minToolTier: 2,
    maxHp: 220,
    hitSfx: 'world_stone_pick',
    breakSfx: 'world_stone_break',
    particleColor: 0xdedede,
    sweetSpotArc: 0.5,
    drops: [
      { itemId: 'silver_ore', count: [3, 6], chance: 1.0 },
      { itemId: 'clear_quartz', count: [1, 2], chance: 0.6 },
      { itemId: 'silver_nugget', count: [1, 1], chance: 0.35 },
    ],
    respawnSeconds: 420,
  },
  ore_sulfur: {
    id: 'ore_sulfur',
    category: 'mining',
    name: 'Glut-Schwefelfeld',
    requiredTool: 'pickaxe',
    minToolTier: 2,
    maxHp: 190,
    hitSfx: 'world_stone_pick',
    breakSfx: 'world_stone_break',
    particleColor: 0xd8c538,
    sweetSpotArc: 0.55,
    drops: [
      { itemId: 'sulfur_powder', count: [4, 8], chance: 1.0 },
      { itemId: 'cinder_shard', count: [2, 4], chance: 0.8 },
      { itemId: 'brimstone_cluster', count: [1, 1], chance: 0.3 },
    ],
    respawnSeconds: 380,
  },
};

/**
 * Mechanics & Physical Loot Drop Tuning (No Magic Numbers)
 */
export const GATHERING_MECHANICS = {
  sweetSpot: {
    multiplierDamage: 2.0,
    multiplierBonusDropPct: 0.45,
    sparkCount: 14,
    soundName: 'ui_item_socket',
  },
  lootDropPhysics: {
    initialScatterVelocity: 1.85,  // m/s horizontal impulse
    popVerticalVelocity: 2.6,      // m/s vertical pop
    gravity: -9.81,                // m/s^2
    groundFriction: 0.82,          // damping per bounce
    magneticVacuumRadius: 2.4,     // meters to start drawing to hero
    magneticSpeed: 8.5,            // m/s vacuum speed
    autoDespawnSeconds: 120,       // despawn if untouched
  },
  nodeShake: {
    durationSeconds: 0.22,
    maxOffset: 0.12, // meters wobble on strike
  },
};

