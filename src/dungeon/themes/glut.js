// Glutschacht: Basaltsäulen, Lava, glimmende Risse.
export default {
  id: 'glut', name: 'Lava und Feuer', about: 'Basalt, Lavaströme und glühende Adern tief unter der Erde.', color: '#ff6a24',
  floor: 'basalt', wall: 'basalt', riser: { t: 'basalt', c: ['#5c524d', '#3d3531'], glow: '#ff5a14' }, frame: { t: 'block', c: ['#665a54', '#463d39'] }, ceiling: { t: 'rock', c: ['#3a302c', '#1f1917'] }, height: 5,
  floors: ['basalt', 'glutbasalt', 'fels', 'glutgitter', 'gitter', 'stein'], walls: ['basalt', 'glutfels', 'fels', 'quader'], niche: 0.08, niches: ['glutfels'], light: { look: 'feuerschale', color: '#ff7a30' }, leaf: { door: 'eisen', c: '#4e4946', iron: '#37332f' },
  decor: ['obsidian_spike_a', 'obsidian_spike_b', 'stalagmite_a', 'stalagmite_b', 'stalagmite_c', 'rock_cave_a', 'rock_cave_b', 'rock_cave_d', 'demon_pillar', 'chain_brazier', 'bone_cage_hanging', 'slag_pile', 'skull_pile', 'f:saeule', 'f:lavaquell', 'throne_brazier_giant', 'anvil', 'p:Chain_Coil'],
  fill: { wall: ['obsidian_spike_b', 'stalagmite_b', 'slag_pile', 'rock_cave_d'], free: ['stalagmite_c', 'obsidian_spike_a', 'slag_pile'], corner: ['stalagmite_a', 'skull_pile'], top: ['bone_cage_hanging'] },
  foes: { swarm: ['ghoulCharred', 'imp'], ranged: ['imp', 'archer'], big: ['knightMolten', 'shieldbearerObsidian', 'burrowerMagma'] }, music: 'hollow', ambience: 'hollow',
  look: { fog: '#1c0a05', density: 0.0165, sky: '#9a6450', ground: '#3a1a10', hemi: 1.5, key: '#ff9a60', power: 1.2, dir: [0.35, 0.9, 0.3], grade: { contrast: 1.18, saturation: 1, lift: [0.012, 0.004, 0], gain: [1.02, 0.99, 0.96], tint: '#fff1e8', vignette: 0.46 }, bloom: { strength: 0.72, threshold: 0.75 }, ash: { color: '#5a4c46', density: 0.55, opacity: 0.55, fall: 0.35, size: 1.2, emberDensity: 1.4 }, mist: { color: '#8a2c10', density: 0.5 } },
};
