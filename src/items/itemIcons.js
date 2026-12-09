import { ICON_MANIFEST } from './iconManifest.js';

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h) + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

const RARITY_MAP = {
  common: 'Common',
  magic: 'Uncommon',
  rare: 'Rare',
  legendary: 'Legendary',
  unique: 'Legendary',
};

/**
 * Returns a 2D asset icon URL for an item, or null if none matches.
 */
export function getItemIcon(item) {
  if (!item) return null;
  if (item.icon && typeof item.icon === 'string' && (item.icon.endsWith('.png') || item.icon.startsWith('assets/'))) {
    return item.icon;
  }

  const slot = item.slot;
  const type = item.type;
  const rarity = item.rarity || 'common';
  const tier = item.tier || 1;
  const seedKey = String(item.base || item.name || item.uid || slot || '');
  const h = hashStr(seedKey);

  // 1. Armor
  if (slot === 'helm') {
    const list = ICON_MANIFEST.armor.helmets;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'chest') {
    const list = ICON_MANIFEST.armor.bodyArmor;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'shoulders') {
    const list = ICON_MANIFEST.armor.shoulders;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'gloves') {
    const list = ICON_MANIFEST.armor.gloves;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'boots') {
    const list = ICON_MANIFEST.armor.boots;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'belt') {
    const list = ICON_MANIFEST.armor.belts;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'pants') {
    const list = ICON_MANIFEST.armor.pants;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }
  if (slot === 'bracers') {
    const list = ICON_MANIFEST.armor.bracers;
    if (list && list.length) return list[(h + tier - 1) % list.length];
  }

  // 2. Jewelry
  if (slot === 'ring') {
    const list = ICON_MANIFEST.jewelry.rings;
    if (list && list.length) return list[h % list.length];
  }
  if (slot === 'amulet') {
    const list = ICON_MANIFEST.jewelry.necklaces;
    if (list && list.length) return list[h % list.length];
  }

  // 3. Weapons
  const rGroup = RARITY_MAP[rarity] || 'Common';
  if (type === 'sword1h' || type === 'sword2h') {
    const pool = ICON_MANIFEST.weapons.swords[rGroup] || ICON_MANIFEST.weapons.swords.Common || [];
    if (pool.length) return pool[h % pool.length];
  }
  if (type === 'axe1h' || type === 'axe2h') {
    const pool = ICON_MANIFEST.weapons.axes[rGroup] || ICON_MANIFEST.weapons.axes.Common || [];
    if (pool.length) return pool[h % pool.length];
  }
  if (type === 'dagger') {
    const pool = ICON_MANIFEST.weapons.daggers[rGroup] || ICON_MANIFEST.weapons.daggers.Common || [];
    if (pool.length) return pool[h % pool.length];
  }
  if (type === 'mace1h' || type === 'maul2h') {
    const pool = ICON_MANIFEST.weapons.hammers[rGroup] || ICON_MANIFEST.weapons.hammers.Common || [];
    if (pool.length) return pool[h % pool.length];
  }

  // 4. Special crafting / quest items
  if (item.kind === 'crafting' || item.kind === 'quest' || item.type === 'ore' || item.type === 'gem' || item.type === 'ingot' || item.type === 'herb') {
    if (item.type === 'gem' || item.id === 'pureCinder') {
      const pool = ICON_MANIFEST.crafting.gems.Legendary || ICON_MANIFEST.crafting.gems.Rare || [];
      if (pool.length) return pool[h % pool.length];
    }
    if (item.type === 'ore') {
      const pool = ICON_MANIFEST.crafting.ore.Common || [];
      if (pool.length) return pool[h % pool.length];
    }
    if (item.type === 'ingot') {
      const pool = ICON_MANIFEST.crafting.ingots.Common || [];
      if (pool.length) return pool[h % pool.length];
    }
    if (item.type === 'herb') {
      const pool = ICON_MANIFEST.crafting.herbs.Common || [];
      if (pool.length) return pool[h % pool.length];
    }
  }

  return null;
}

/**
 * Returns class portrait list for warrior, mage, or necromancer.
 */
export function getClassPortraits(cls) {
  if (cls === 'ironclad' || cls === 'warrior') return ICON_MANIFEST.portraits.warrior || [];
  if (cls === 'hexweaver' || cls === 'mage') return ICON_MANIFEST.portraits.mage || [];
  if (cls === 'gravecaller' || cls === 'necromancer') return ICON_MANIFEST.portraits.necromancer || [];
  return [];
}

/**
 * Default portrait path for a class.
 */
export function getDefaultClassPortrait(cls) {
  const list = getClassPortraits(cls);
  return list[0] || 'assets/icons/portraits/classes/warrior/Barbarian_1.png';
}

/**
 * Character portraits mapped to town NPCs.
 */
export const NPC_PORTRAITS = {
  aldric: 'assets/icons/portraits/characters/knight/Knight_1.png',
  mirela: 'assets/icons/portraits/characters/elf/Elf_1.png',
  oda: 'assets/icons/portraits/characters/human/Human_3.png',
  bram: 'assets/icons/portraits/characters/knight/Knight_2.png',
  tobin: 'assets/icons/portraits/characters/human/Human_5.png',
  hesk: 'assets/icons/portraits/characters/dwarf/Dwarf_1.png',
  lys: 'assets/icons/portraits/characters/elf/Elf_2.png',
  wren: 'assets/icons/portraits/characters/human/Human_7.png',
  brann: 'assets/icons/portraits/characters/knight/Knight_4.png',
  voran: 'assets/icons/portraits/characters/dwarf/Dwarf_2.png',
  lyra: 'assets/icons/portraits/characters/elf/Elf_5.png',
  theron: 'assets/icons/portraits/characters/human/Human_8.png',
  kaelen: 'assets/icons/portraits/characters/knight/Knight_6.png',
  alden: 'assets/icons/portraits/characters/human/Human_9.png',
  alara: 'assets/icons/portraits/characters/human/Human_10.png',
  garrick: 'assets/icons/portraits/characters/knight/Knight_7.png',
};

export function getNpcPortrait(id) {
  return NPC_PORTRAITS[id] || null;
}

