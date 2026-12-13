// Schauplätze der Provinz Wendelauen (Weltkonzept Ardun 6a). Jeder Eintrag wird ein eigenes Gebiet, gebaut vom
// Schauplatz-Baukasten (src/world/areas/site.js) aus einer Vorlage. Namen und Untertitel: Sprachdateien unter
// areas.<id> / sites.<id>.subtitle. Orte auf der Reisekarte: src/data/regions.js.
//
//   template   quarry | hermitage | moor | gorge | barrows | abbey | maw (world/areas/siteMaw.js)
//   biome      Lichtstimmung aus BIOME_PALETTES (world/areas/provinceZone.js)
//   packs      Gegnergruppen: { at: Landmarke oder {x, z}, mix: [[typ, n], …], lv: +Stufe, elite?: 'champion'|'rare' }
//
// Die Landmarken (built.landmarks) legt die Vorlage fest; Quests und Story-Objekte finden ihre Plätze darüber.

export const SITES = {
  hallgrub: {
    template: 'quarry', biome: 'barren_crags', footstep: 'stone',
    name: 'Steinbruch Hallgrub',
    packs: [
      { at: 'floor', mix: [['burrower', 3], ['ghoul', 6]] },
      { at: 'ledge', mix: [['archer', 3], ['ghoul', 3]], lv: 1 },
      { at: 'yard', mix: [['ghoul', 7], ['bloater', 1]] },
    ],
  },
  klause: {
    template: 'hermitage', biome: 'whispering_groves', footstep: 'grass',
    name: 'Ulreks Klause am Wendelbach',
    packs: [
      { at: 'ford', mix: [['ghoul', 5], ['archer', 2]] },
      { at: 'grove', mix: [['ghoulDrowned', 5]], lv: 1 },
    ],
  },
  welkmoor: {
    template: 'moor', biome: 'blight_fen', footstep: 'dirt',
    name: 'Das Welkmoor',
    packs: [
      { at: 'westPools', mix: [['ghoulDrowned', 7], ['bloater', 2]] },
      { at: 'eastPools', mix: [['ghoulDrowned', 6], ['bloater', 1]], lv: 1 },
      { at: 'causeway', mix: [['ghoul', 6]] },
    ],
  },
  rabenklamm: {
    template: 'gorge', biome: 'dark_forest', footstep: 'stone',
    name: 'Die Rabenklamm',
    packs: [
      { at: 'narrows', mix: [['archer', 3], ['ghoul', 4]] },
      { at: 'bend', mix: [['burrower', 3], ['ghoul', 4]], lv: 1 },
    ],
  },
  huegelgraeber: {
    template: 'barrows', biome: 'grey_steppes', footstep: 'grass',
    name: 'Die Hügelgräber',
    packs: [
      { at: 'barrowWest', mix: [['knight', 2], ['archer', 3]] },
      { at: 'barrowEast', mix: [['shieldbearer', 1], ['ghoul', 6]], lv: 1 },
      { at: 'mausoleum', mix: [['knight', 1], ['archer', 2], ['ghoul', 3]], lv: 1, elite: 'champion' },
    ],
  },
  stillfurt: {
    template: 'abbey', biome: 'default', footstep: 'stone',
    name: 'Ordenshaus Stillfurt',
    packs: [],
  },
  stromschlund: {
    template: 'maw', biome: 'barren_crags', footstep: 'dirt',
    name: 'Der Stromschlund',
    packs: [
      { at: 'approach', mix: [['burrower', 3], ['ghoul', 4]] },
    ],
  },
};
