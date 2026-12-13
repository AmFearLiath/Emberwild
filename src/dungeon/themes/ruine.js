// Ruine: geborstene Mauern unter offenem Himmel, Moos und Gras zwischen den Platten.
export default {
  id: 'ruine', name: 'Ruine', about: 'Überwucherte Mauern unter offenem Himmel. Ohne Decke, mit Mondlicht.', color: '#8a9a62',
  floor: 'moosstein', wall: 'verfallen', riser: { t: 'block', c: ['#78725f', '#5a5748'], moss: ['#42562c', 0.6] }, frame: { t: 'block', c: ['#86806c', '#6a6655'], moss: ['#42562c', 0.35] }, ceiling: null, height: 3.6,
  floors: ['moosstein', 'stein', 'gras', 'erde', 'mosaik', 'holz'], walls: ['verfallen', 'quader', 'wurzel', 'fels'], light: { look: 'feuerschale', color: '#ffa04a' }, leaf: { door: 'holz', c: '#5d4a35' },
  decor: ['ruin_wall_a', 'ruin_wall_b', 'ruin_corner', 'rubble_a', 'rubble_b', 'f:saeule', 'f:saeule_bruch', 'f:busch', 'f:farn', 'tree_dead_a', 'tree_dead_c', 'stump_a', 'log_fallen', 'rock_b', 'rock_e', 'grass_tuft_a', 'grass_tuft_b', 'bush_dead_a', 'gravestone_b', 'gravestone_e', 'grave_cross_b', 'wayside_shrine', 'well_ruined', 'v:Prop_Vine1', 'v:Prop_Vine4'],
  fill: { wall: ['rubble_a', 'f:busch', 'rock_b', 'gravestone_e'], free: ['grass_tuft_a', 'grass_tuft_b', 'f:farn', 'f:saeule_bruch', 'rock_b'], corner: ['f:busch', 'rubble_b', 'bush_dead_a'], top: [] },
  foes: { swarm: ['ghoul'], ranged: ['archer'], big: ['knight', 'burrower'] }, music: 'huegelgraeber', ambience: 'greyfields',
  look: { fog: '#1d2730', density: 0.014, sky: '#8ea6b8', ground: '#2a2c22', hemi: 1.35, key: '#cfe0f2', power: 2.6, dir: [-0.5, 0.72, 0.42], hero: 24, grade: { saturation: 0.96, tint: '#f4faff', vignette: 0.42 }, ash: { color: '#c8c8a8', density: 0.2, size: 0.8 }, mist: { color: '#8296a0', density: 0.7, opacity: 0.08 } },
};
