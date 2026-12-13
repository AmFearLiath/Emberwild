// Frosthöhle: Eiswände, Schnee, blaues Licht.
export default {
  id: 'frost', name: 'Eis und Frost', about: 'Gefrorene Höhlen mit Eiswänden, Schneewehen und bläulichem Licht.', color: '#9fd8f0',
  floor: 'schnee', wall: 'eis', riser: { t: 'rock', c: ['#8fc4de', '#44799c'], facet: true, freq: 0.8, m: 'ice' }, frame: { t: 'block', c: ['#8aa6b8', '#68869a'], moss: ['#e4eef4', 0.7] }, ceiling: { t: 'rock', c: ['#6fa8c8', '#335a78'], facet: true, m: 'ice' }, height: 4.5,
  floors: ['schnee', 'eis', 'fels', 'stein', 'dunkel'], walls: ['eis', 'fels', 'quader', 'verfallen'], light: { look: 'kristall', color: '#8fdcff' }, leaf: { door: 'eis' }, liquids: { wasser: { a: '#1c4c66', b: '#bff0ff' }, tief: { a: '#0e2e44', b: '#9fe0ff' } }, surface: 'ash',
  decor: ['f:eiszapfen', 'f:eisdorn', 'f:eisblock', 'f:schneehaufen', 'f:kristall_blau', 'f:saeule', 'f:saeule_bruch', 'tree_dead_c', 'rock_b', 'rock_d', 'gravestone_c', 'cat_statue_weeping', 'bones_scatter', 'urn_b'],
  fill: { wall: ['f:eisdorn', 'f:eisblock', 'f:schneehaufen', 'rock_d'], free: ['f:schneehaufen', 'f:eisdorn', 'rock_b'], corner: ['f:eisblock', 'f:kristall_blau'], top: ['f:eiszapfen'] },
  foes: { swarm: ['ghoulDrowned'], ranged: ['archer'], big: ['knight', 'shieldbearer'] }, music: 'rabenklamm', ambience: 'belltower',
  look: { fog: '#16303f', density: 0.019, sky: '#9fd0ea', ground: '#2a3c4a', hemi: 0.95, key: '#d8f0ff', power: 1.15, hero: 20, grade: { contrast: 1.1, saturation: 0.95, gain: [0.95, 1.01, 1.06], tint: '#eaf8ff', vignette: 0.4 }, ash: { color: '#f0f8ff', density: 0.8, opacity: 0.7, fall: 0.45, size: 0.9, wind: [0.3, 0, 0.16] }, mist: { color: '#a8d4e8', density: 0.9, opacity: 0.09 } },
};
