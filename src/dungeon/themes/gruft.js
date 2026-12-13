// Gruft / Versunkenes Archiv: nasse Quader, Kerzennischen, türkiser Dunst.
export default {
  id: 'gruft', name: 'Gruft', about: 'Feuchte Grabgewölbe mit Kerzennischen, Sarkophagen und Knochenwänden.', color: '#5f9a8c',
  floor: { t: 'glb', ids: [['cat_floor_a', 5], ['cat_floor_b', 3], ['cat_floor_c', 2]], like: { t: 'slabs', c: ['#5a6660', '#424d48'] }, surface: 'stone' },
  wall: 'gruft', riser: { t: 'block', c: ['#5d6a64', '#46524d'] }, frame: { t: 'block', c: ['#6a776f', '#535f59'] }, ceiling: { t: 'block', c: ['#46524d', '#343e3a'] },
  niche: 0.13, niches: ['kerzen', 'knochen'], floors: ['stein', 'dunkel', 'mosaik', 'teppich', 'erde', 'gitter'], walls: ['gruft', 'knochen', 'kerzen', 'quader', 'verfallen'],
  light: { look: 'fackel', color: '#ffb257' }, leaf: { door: 'holz', c: '#5a4230' },
  decor: ['sarcophagus_a', 'sarcophagus_b', 'coffin_open', 'cat_statue_weeping', 'cat_pillar', 'f:saeule', 'cat_debris_a', 'cat_debris_b', 'cat_chain_hanging', 'bone_pile', 'skull_pile', 'urn_a', 'urn_b', 'candles_cluster', 'f:spinnweb', 'p:Bookcase_2', 'p:BookStand'],
  fill: { wall: ['sarcophagus_a', 'sarcophagus_b', 'coffin_open', 'cat_statue_weeping', 'cat_debris_a'], free: ['cat_debris_b', 'bone_pile', 'cat_pillar'], corner: ['f:spinnweb', 'urn_a', 'candles_cluster'], top: ['cat_chain_hanging'] },
  foes: { swarm: ['ghoulDrowned'], ranged: ['archer'], big: ['knight', 'shieldbearer', 'bloater'] }, music: 'catacombs', ambience: 'catacombs',
  look: { fog: '#081514', back: '#040a0a', density: 0.021, sky: '#8bafca', ground: '#514451', hemi: 1.45, key: '#b3d8ef', power: 1.65, grade: { contrast: 1.14, saturation: 0.92, lift: [0, 0.012, 0.011], gain: [0.97, 1.02, 1], tint: '#e8fff6' }, ash: { color: '#9fbfb4', density: 0.22 }, mist: { color: '#3a6f64', density: 0.8, opacity: 0.075 } },
};
