// Der Riss: schwebende Plattformen über dem Nichts.
export default {
  id: 'riss', name: 'Der Riss', about: 'Zerborstene Plattformen über dem Nichts. Ränder sind offen statt ummauert.', color: '#c06cff',
  floor: { t: 'slabs', c: ['#4a3f5c', '#342c44'], size: 0.8 }, wall: { t: 'block', c: ['#52466a', '#3a3150'], broken: 1 }, riser: { t: 'rock', c: ['#3c3150', '#1c1628'], amp: 0.7 }, frame: { t: 'block', c: ['#665880', '#4c4064'] }, ceiling: null, rim: 'offen', height: 4,
  floors: ['dunkel', 'kristall', 'basalt', 'mosaik', 'uldrun'], walls: ['verfallen', 'kristall', 'uldrun', 'basalt'], light: { look: 'kristall', color: '#c08cff' }, leaf: { door: 'stein', c: '#56496e' },
  decor: ['f:kristall_violett', 'f:kristallkranz', 'f:obelisk', 'f:saeule', 'f:saeule_bruch', 'f:ringtor', 'obsidian_spike_a', 'obsidian_spike_b', 'skull_pile', 'bone_cage_hanging', 'rubble_a', 'demon_pillar'],
  fill: { wall: ['f:saeule_bruch', 'f:kristall_violett'], free: ['rubble_a', 'f:kristall_violett', 'obsidian_spike_b'], corner: ['f:obelisk', 'obsidian_spike_a'], top: [] },
  foes: { swarm: ['ghoul', 'imp'], ranged: ['imp', 'archer'], big: ['shieldbearerObsidian', 'bloater'] }, music: 'rift', ambience: 'rift',
  look: { fog: '#1a1426', density: 0.017, sky: '#6a58a0', ground: '#1c1626', hemi: 1.4, key: '#a894e8', power: 2.2, dir: [-0.5, 0.75, 0.42], grade: { saturation: 0.95, lift: [0.014, 0.004, 0.024], gain: [1, 0.93, 1.07], tint: '#ece0ff', vignette: 0.52 }, bloom: { strength: 0.8, threshold: 0.74 }, ash: { color: '#9c84d8', density: 0.55, opacity: 0.55, emberDensity: 0.35, emberColor: '#9a66ff' }, mist: { color: '#4a3a78', density: 1, opacity: 0.11 } },
};
