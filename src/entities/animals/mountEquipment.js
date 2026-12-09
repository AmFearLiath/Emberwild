// Mount Equipment System for Emberwild.
// Defines equipment slots (Sattel, Harnisch, Hufeisen, Zaumzeug), catalogs, and stat calculation.

export const MOUNT_SLOTS = {
  saddle: { id: 'saddle', name: 'Sattel', icon: '🪑', desc: 'Erhöht Reittempo, Sitzstabilität und Galopp-Ausdauer.' },
  barding: { id: 'barding', name: 'Harnisch', icon: '🛡️', desc: 'Schützt Ross und Reiter vor Monstern und verringert Schaden.' },
  shoes: { id: 'shoes', name: 'Hufeisen', icon: '🧲', desc: 'Verbessert Geländegängigkeit, verhindert Verlangsamen und schützt die Hufe.' },
  reins: { id: 'reins', name: 'Zaumzeug', icon: '🪢', desc: 'Erhöht Wendigkeit, Sprintbereitschaft und Kontrolle im dichten Kampf.' },
};

export const MOUNT_EQUIPMENT_CATALOG = [
  // ---------------------------------------------------- SÄTTEL
  {
    id: 'saddle_crude',
    slot: 'saddle',
    name: 'Einfacher Ledersattel',
    tier: 1,
    rarity: 'common',
    icon: 'assets/icons/crafting/leather/Common/common-0-0.png',
    speedBonusPct: 8,
    staminaBonus: 10,
    desc: 'Ein schlichter Sattel aus gegerbtem Rindsleder. Zweckmäßig und verlässlich.',
  },
  {
    id: 'saddle_wanderer',
    slot: 'saddle',
    name: 'Wanderer-Pritsche',
    tier: 2,
    rarity: 'magic',
    icon: 'assets/icons/crafting/leather/Crude/crude-0-1.png',
    speedBonusPct: 15,
    staminaBonus: 25,
    desc: 'Gepolsterter Reitsattel für weite Reisen durch die Aschelande.',
  },
  {
    id: 'saddle_war',
    slot: 'saddle',
    name: 'Kriegssattel der Aschewacht',
    tier: 3,
    rarity: 'rare',
    icon: 'assets/icons/crafting/leather/Rare/rare-0-0.png',
    speedBonusPct: 24,
    staminaBonus: 45,
    armorBonus: 20,
    desc: 'Mit Eisenbeschlägen verstärkter Turniersattel für Gefechte im Sattel.',
  },
  {
    id: 'saddle_emberlord',
    slot: 'saddle',
    name: 'Glutfürsten-Prunksattel',
    tier: 4,
    rarity: 'legendary',
    icon: 'assets/icons/crafting/leather/Legendary/legendary-0-0.png',
    speedBonusPct: 36,
    staminaBonus: 70,
    armorBonus: 35,
    special: 'flame_burst',
    desc: 'In Vulkanasche geweihtes Meisterwerk. Verleiht dem Reittier flammenden Antritt.',
  },
  {
    id: 'saddle_eternal_hunt',
    slot: 'saddle',
    name: 'Sattel der Ewigen Jagd',
    tier: 4,
    rarity: 'unique',
    icon: 'assets/icons/crafting/leather/Epic/epic-0-0.png',
    speedBonusPct: 50,
    staminaBonus: 100,
    armorBonus: 50,
    special: 'eternal_sprint',
    desc: 'Uraltes Artefakt der Ersten Reiter. Verdoppelt die Sprintdauer und ignoriert Erschöpfung.',
  },

  // ---------------------------------------------------- HARNISCHE (BARDING)
  {
    id: 'barding_quilted',
    slot: 'barding',
    name: 'Gesteppte Schabracke',
    tier: 1,
    rarity: 'common',
    icon: 'assets/icons/armor/bodyArmor/BodyArmor_1.png',
    armorBonus: 15,
    dmgReductionPct: 3,
    desc: 'Dicke Woll- und Lederschicht zum Schutz des Tieres vor Kratzern.',
  },
  {
    id: 'barding_chain',
    slot: 'barding',
    name: 'Eisenketten-Panzer',
    tier: 2,
    rarity: 'magic',
    icon: 'assets/icons/armor/bodyArmor/BodyArmor_2.png',
    armorBonus: 35,
    dmgReductionPct: 7,
    desc: 'Feingliedrige Eisenringe schützen Brust und Flanken des Reittiers.',
  },
  {
    id: 'barding_ashsteel',
    slot: 'barding',
    name: 'Aschstahl-Vollharnisch',
    tier: 3,
    rarity: 'rare',
    icon: 'assets/icons/armor/bodyArmor/BodyArmor_3.png',
    armorBonus: 75,
    dmgReductionPct: 15,
    desc: 'Aus Aschstahl geplatteter Schlachtpanzer, der Monsterklauen abprallen lässt.',
  },
  {
    id: 'barding_cinderforged',
    slot: 'barding',
    name: 'Cinderforged Kriegspanzer',
    tier: 4,
    rarity: 'legendary',
    icon: 'assets/icons/armor/bodyArmor/BodyArmor_4.png',
    armorBonus: 120,
    dmgReductionPct: 22,
    thornsDmg: 25,
    desc: 'Glühend heißer Panzer, der angreifenden Monstern Feuerschaden zurückwirft.',
  },
  {
    id: 'barding_aegis',
    slot: 'barding',
    name: 'Aegis des Uralten Hains',
    tier: 4,
    rarity: 'unique',
    icon: 'assets/icons/armor/bodyArmor/BodyArmor_10.png',
    armorBonus: 160,
    dmgReductionPct: 30,
    regenHp: 6,
    desc: 'Aus lebendigem Hainholz und Runensilber gewoben. Heilt Ross und Reiter stetig.',
  },

  // ---------------------------------------------------- HUFEISEN (SHOES)
  {
    id: 'shoes_rustic',
    slot: 'shoes',
    name: 'Rostige Hufeisen',
    tier: 1,
    rarity: 'common',
    icon: 'assets/icons/armor/boots/Boots_1.png',
    speedBonusPct: 5,
    terrainSafe: false,
    desc: 'Einfache Eisenbeschläge für steinige Wege rund um Emberwatch.',
  },
  {
    id: 'shoes_forged',
    slot: 'shoes',
    name: 'Geschmiedetes Eisenhuf-Set',
    tier: 2,
    rarity: 'magic',
    icon: 'assets/icons/armor/boots/Boots_2.png',
    speedBonusPct: 12,
    terrainSafe: true,
    desc: 'Präzise geschmiedet. Verhindert das Einsinken und Verlangsamen im Sumpf.',
  },
  {
    id: 'shoes_silver',
    slot: 'shoes',
    name: 'Silberfunken-Beschlag',
    tier: 3,
    rarity: 'rare',
    icon: 'assets/icons/armor/boots/Boots_3.png',
    speedBonusPct: 20,
    sprintRechargePct: 25,
    terrainSafe: true,
    desc: 'Hinterlässt glitzernde Funken. Die Sprintenergie lädt sich um 25% schneller auf.',
  },
  {
    id: 'shoes_meteor',
    slot: 'shoes',
    name: 'Meteor-Hufeisen',
    tier: 4,
    rarity: 'legendary',
    icon: 'assets/icons/armor/boots/Boots_4.png',
    speedBonusPct: 30,
    sprintRechargePct: 40,
    trampleEffect: true,
    desc: 'Aus Sterneneisen gefertigt. Erschüttert beim Galopp den Boden und betäubt schwache Monster.',
  },
  {
    id: 'shoes_windrunner',
    slot: 'shoes',
    name: 'Hufeisen des Windläufers',
    tier: 4,
    rarity: 'unique',
    icon: 'assets/icons/armor/boots/Boots_10.png',
    speedBonusPct: 45,
    sprintRechargePct: 60,
    windStep: true,
    desc: 'Lässt das Reittier beinahe über den Boden schweben mit unnachahmlicher Leichtigkeit.',
  },

  // ---------------------------------------------------- ZAUMZEUG (REINS)
  {
    id: 'reins_rope',
    slot: 'reins',
    name: 'Hanfseil-Zaum',
    tier: 1,
    rarity: 'common',
    icon: 'assets/icons/armor/belts/Belt_1.png',
    handlingBonusPct: 8,
    desc: 'Einfaches Halfter mit Hanfzügeln für sanfte Lenkung.',
  },
  {
    id: 'reins_brass',
    slot: 'reins',
    name: 'Lederzügel mit Messinggebiss',
    tier: 2,
    rarity: 'magic',
    icon: 'assets/icons/armor/belts/Belt_2.png',
    handlingBonusPct: 16,
    staminaBonus: 15,
    desc: 'Gutes Zaumzeug für präzises Wenden auf engen Waldpfaden.',
  },
  {
    id: 'reins_runic',
    slot: 'reins',
    name: 'Runenbesticktes Zaumzeug',
    tier: 3,
    rarity: 'rare',
    icon: 'assets/icons/armor/belts/Belt_3.png',
    handlingBonusPct: 26,
    staminaBonus: 30,
    desc: 'Mit Schutzrunen vernäht. Schenkt dem Reiter unverzügliche Reaktionsgeschwindigkeit.',
  },
  {
    id: 'reins_drakescale',
    slot: 'reins',
    name: 'Drachenschuppen-Kandare',
    tier: 4,
    rarity: 'legendary',
    icon: 'assets/icons/armor/belts/Belt_4.png',
    handlingBonusPct: 38,
    staminaBonus: 55,
    evadeBonusPct: 12,
    desc: 'Unverwüstliche Riemen aus Lindwurmhaut. Ermöglicht blitzschnelle Ausweichmanöver.',
  },
  {
    id: 'reins_starwind',
    slot: 'reins',
    name: 'Zügel der Sternenwinde',
    tier: 4,
    rarity: 'unique',
    icon: 'assets/icons/armor/belts/Belt_10.png',
    handlingBonusPct: 50,
    staminaBonus: 90,
    unstoppable: true,
    desc: 'Macht Ross und Reiter im Galopp unaufhaltbar gegen Zurückstoßen und Betäubung.',
  },
];

/**
 * Returns equipment item by its id.
 */
export function getMountEquipmentItem(id) {
  return MOUNT_EQUIPMENT_CATALOG.find((x) => x.id === id) || null;
}

/**
 * Computes aggregated stat bonuses from an equipment object { saddle, barding, shoes, reins }.
 */
export function getMountEquipmentStats(equipment = {}) {
  const totals = {
    speedBonusPct: 0,
    staminaBonus: 0,
    armorBonus: 0,
    dmgReductionPct: 0,
    handlingBonusPct: 0,
    sprintRechargePct: 0,
    regenHp: 0,
    thornsDmg: 0,
    terrainSafe: false,
    unstoppable: false,
    flameBurst: false,
    trampleEffect: false,
  };

  for (const slot of ['saddle', 'barding', 'shoes', 'reins']) {
    const raw = equipment[slot];
    if (!raw) continue;
    const item = typeof raw === 'string' ? getMountEquipmentItem(raw) : raw;
    if (!item) continue;

    if (item.speedBonusPct) totals.speedBonusPct += item.speedBonusPct;
    if (item.staminaBonus) totals.staminaBonus += item.staminaBonus;
    if (item.armorBonus) totals.armorBonus += item.armorBonus;
    if (item.dmgReductionPct) totals.dmgReductionPct += item.dmgReductionPct;
    if (item.handlingBonusPct) totals.handlingBonusPct += item.handlingBonusPct;
    if (item.sprintRechargePct) totals.sprintRechargePct += item.sprintRechargePct;
    if (item.regenHp) totals.regenHp += item.regenHp;
    if (item.thornsDmg) totals.thornsDmg += item.thornsDmg;
    if (item.terrainSafe) totals.terrainSafe = true;
    if (item.unstoppable) totals.unstoppable = true;
    if (item.special === 'flame_burst') totals.flameBurst = true;
    if (item.trampleEffect) totals.trampleEffect = true;
  }

  return totals;
}

