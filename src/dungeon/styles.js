// Boden- und Wandarten, die in jedem Setting zur Verfügung stehen. Ein Setting (themes/*.js) bestimmt seine eigenen Vorgaben
// und nennt, welche dieser Arten es empfiehlt; der Editor zeigt die empfohlenen zuerst.
//   spec: Beschreibung für forge.js ({ t, c, moss, glow … }) oder { t: 'glb', ids: [[Teil, Gewicht]], tint }
//   m: Werkstoff (materials.js) · surface: Schrittgeräusch
export const FLOORS = {
  stein: { name: 'Steinplatten', m: 'stone', surface: 'stone', spec: { t: 'slabs', c: ['#6b655b', '#524d46'] } },
  moosstein: { name: 'Bemooste Platten', m: 'stone', surface: 'stone', spec: { t: 'slabs', c: ['#67645a', '#4a4a42'], moss: ['#42562c', 0.55] } },
  dunkel: { name: 'Dunkle Fliesen', m: 'wet', surface: 'stone', spec: { t: 'slabs', c: ['#34383c', '#24282c'], size: 0.9 } },
  hell: { name: 'Heller Marmor', m: 'wet', surface: 'stone', spec: { t: 'slabs', c: ['#b4ab9a', '#9c9483'], size: 0.9 } },
  mosaik: { name: 'Mosaik', m: 'wet', surface: 'stone', spec: { t: 'mosaik', c: ['#4b5a63', '#2c3238', '#a8833c'] } },
  erde: { name: 'Erde', m: 'stone', surface: 'dirt', spec: { t: 'field', c: ['#5d4630', '#3f2f21', '#6f6050'], amp: 0.14 } },
  fels: { name: 'Roher Fels', m: 'stone', surface: 'stone', spec: { t: 'field', c: ['#5a5650', '#3e3a37', '#6e6a62'], amp: 0.18 } },
  sand: { name: 'Sand', m: 'stone', surface: 'dirt', spec: { t: 'field', c: ['#c2a067', '#a9854e'], amp: 0.1 } },
  gras: { name: 'Gras und Moos', m: 'stone', surface: 'grass', spec: { t: 'field', c: ['#465a2a', '#38421f', '#6d7a3a'], amp: 0.14 } },
  schnee: { name: 'Schnee', m: 'stone', surface: 'ash', spec: { t: 'field', c: ['#b4c4d0', '#8ea8ba'], amp: 0.16 } },
  eis: { name: 'Eis', m: 'ice', surface: 'stone', spec: { t: 'field', c: ['#8fc4de', '#5c9cc0', '#d6eef8'], amp: 0.05, facet: true } },
  basalt: { name: 'Basaltsäulen', m: 'stone', surface: 'stone', spec: { t: 'hex', c: ['#5e5753', '#423c39'] } },
  glutbasalt: { name: 'Basalt mit Glut', m: 'stone', surface: 'stone', spec: { t: 'hex', c: ['#564b46', '#39312d'], glow: '#ff5a14' } },
  holz: { name: 'Holzbohlen', m: 'wood', surface: 'wood', spec: { t: 'planks', c: ['#7b5734', '#553a22'] } },
  gitter: { name: 'Eisengitter', m: 'metal', surface: 'stone', spec: { t: 'grate', c: ['#50545a'] } },
  glutgitter: { name: 'Gitter über Glut', m: 'metal', surface: 'stone', spec: { t: 'grate', c: ['#4c4743'], glow: '#ff5a14' } },
  uldrun: { name: 'Uldrun-Platten', m: 'metal', surface: 'stone', spec: { t: 'panel', c: ['#33404f', '#222c38'], glow: '#4cc4ff' } },
  kristall: { name: 'Kristallboden', m: 'crystal', surface: 'stone', spec: { t: 'field', c: ['#5a4a86', '#352c58', '#b79cff'], amp: 0.1, facet: true } },
  teppich: { name: 'Roter Teppich', m: 'cloth', surface: 'grass', spec: { t: 'teppich', c: ['#6a1a1c', '#a88038'] } },
  laeufer: { name: 'Blauer Teppich', m: 'cloth', surface: 'grass', spec: { t: 'teppich', c: ['#1d2f55', '#9ba3ac'] } },
};
export const WALLS = {
  quader: { name: 'Quadermauer', m: 'stone', spec: { t: 'block', c: ['#6f685d', '#57514a'] } },
  ziegel: { name: 'Ziegelmauer', m: 'stone', spec: { t: 'block', c: ['#7a4a38', '#5c3529'], row: 0.25, brick: 0.5 } },
  verfallen: { name: 'Verfallene Mauer', m: 'stone', spec: { t: 'block', c: ['#78725f', '#5a5748'], broken: 1, moss: ['#42562c', 0.5] } },
  sandstein: { name: 'Sandstein mit Fries', m: 'stone', spec: { t: 'block', c: ['#b08a58', '#94713f'], row: 1, brick: 1.3, band: '#c9a35a' } },
  fels: { name: 'Fels', m: 'stone', spec: { t: 'rock', c: ['#676058', '#413c38'] } },
  basalt: { name: 'Basaltsäulen', m: 'stone', spec: { t: 'basalt', c: ['#655c57', '#443d3a'] } },
  glutfels: { name: 'Fels mit Glutadern', m: 'stone', spec: { t: 'rock', c: ['#3c3230', '#241e1d'], glow: '#ff5a14', vein: 46 } },
  stollen: { name: 'Stollenwand', m: 'stone', spec: { t: 'timber', c: ['#6b5a48', '#463a2f'], wood: '#73502f' } },
  bretter: { name: 'Bretterwand', m: 'wood', spec: { t: 'planks', c: ['#7b5734', '#553a22'] } },
  eis: { name: 'Eiswand', m: 'ice', spec: { t: 'rock', c: ['#9fd2ea', '#4f93bb'], facet: true, freq: 0.8, amp: 0.6 } },
  kristall: { name: 'Kristallfels', m: 'crystal', spec: { t: 'rock', c: ['#57458a', '#2c234c'], facet: true, freq: 0.85, amp: 0.7, glow: '#a77bff', vein: 60 } },
  uldrun: { name: 'Uldrun-Wand', m: 'metal', spec: { t: 'panel', c: ['#3a4959', '#273341'], glow: '#4cc4ff' } },
  wurzel: { name: 'Erdwand mit Moos', m: 'stone', spec: { t: 'rock', c: ['#5f4a33', '#3b2d20'], amp: 0.5, freq: 0.75, moss: ['#4a5f2c', 0.6] } },
  gruft: { name: 'Gruftmauer', m: 'stone', spec: { t: 'glb', ids: [['cat_wall_straight', 1]], like: { t: 'block', c: ['#5d6a64', '#46524d'] } } },
  knochen: { name: 'Knochenwand', m: 'stone', spec: { t: 'glb', ids: [['bone_wall', 1]], like: { t: 'block', c: ['#5d6a64', '#46524d'] } } },
  kerzen: { name: 'Kerzennische', m: 'stone', spec: { t: 'glb', ids: [['cat_niche_candles', 1]], like: { t: 'block', c: ['#5d6a64', '#46524d'] } } },
};
export const CEILINGS = {
  gewoelbe: { name: 'Steindecke', m: 'stone', spec: { t: 'block', c: ['#5f594f', '#4a453e'] } },
  fels: { name: 'Felsdecke', m: 'stone', spec: { t: 'rock', c: ['#57514a', '#37322f'] } },
  balken: { name: 'Balkendecke', m: 'wood', spec: { t: 'planks', c: ['#6b4a2c', '#4c331e'] } },
};
