// Kristallhöhle: violetter Fels mit leuchtenden Adern.
export default {
  id: 'kristall', name: 'Kristallhöhle', about: 'Dunkler Fels, aus dem violette und blaue Kristalle wachsen.', color: '#a77bff',
  floor: { t: 'field', c: ['#463c62', '#2c2642', '#6f5ca6'], amp: 0.16 }, wall: 'kristall', riser: { t: 'rock', c: ['#4c3f72', '#2a2344'], facet: true }, frame: { t: 'block', c: ['#5a4f7c', '#423a5e'] }, ceiling: { t: 'rock', c: ['#40355f', '#221b38'], facet: true, amp: 0.9 }, height: 5,
  floors: ['kristall', 'fels', 'dunkel', 'uldrun', 'stein'], walls: ['kristall', 'fels', 'uldrun'], light: { look: 'kristall', color: '#b48cff' }, leaf: { door: 'stein', c: '#5c5278' }, liquids: { wasser: { a: '#241a4c', b: '#c0a0ff' }, tief: { a: '#140e30', b: '#a888ff' } },
  decor: ['f:kristall_violett', 'f:kristall_blau', 'f:kristall_gruen', 'f:kristallkranz', 'f:pilze_blau', 'stalagmite_a', 'stalagmite_b', 'stalagmite_c', 'rock_cave_a', 'rock_cave_c', 'rock_cave_d', 'f:saeule', 'obsidian_spike_b'],
  fill: { wall: ['f:kristall_violett', 'stalagmite_b', 'f:kristallkranz'], free: ['stalagmite_c', 'f:kristall_blau', 'f:pilze_blau'], corner: ['f:kristall_violett', 'stalagmite_a'], top: [] },
  foes: { swarm: ['imp'], ranged: ['imp', 'archer'], big: ['shieldbearerObsidian', 'burrower'] }, music: 'uldrun', ambience: 'rift',
  look: { fog: '#120c22', density: 0.018, sky: '#7a68b8', ground: '#181226', hemi: 1.1, key: '#c0a8ff', power: 1.3, grade: { saturation: 1.02, gain: [1, 0.95, 1.07], tint: '#f0e8ff' }, bloom: { strength: 0.8, threshold: 0.74 }, ash: { color: '#b8a0f0', density: 0.4, opacity: 0.6, fall: 0.06, emberDensity: 0.3, emberColor: '#b890ff' }, mist: { color: '#4a3a78', density: 0.8 } },
};
