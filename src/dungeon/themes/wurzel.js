// Wurzelhöhle: Erde, Moos, leuchtende Pilze.
export default {
  id: 'wurzel', name: 'Wurzelhöhle', about: 'Erdige Höhlen voller Wurzeln, Moos und leuchtender Pilze.', color: '#7fc46a',
  floor: 'gras', wall: 'wurzel', riser: { t: 'rock', c: ['#5f4a33', '#3b2d20'], amp: 0.4, moss: ['#4a5f2c', 0.8] }, frame: { t: 'planks', c: ['#5d4630', '#42301f'] }, ceiling: { t: 'rock', c: ['#4c3b29', '#2c2218'], amp: 0.9 },
  floors: ['gras', 'erde', 'moosstein', 'fels', 'holz'], walls: ['wurzel', 'fels', 'verfallen', 'bretter'], light: { look: 'pilz', color: '#8fffb0' }, leaf: { door: 'holz', c: '#5d4a30' }, liquids: { wasser: { a: '#12382a', b: '#8ff0b8' } }, surface: 'grass',
  decor: ['f:pilze_gruen', 'f:pilze_blau', 'f:pilz_gross', 'f:wurzel', 'f:wurzel_decke', 'f:farn', 'f:busch', 'stump_a', 'stump_b', 'log_fallen', 'rock_b', 'rock_e', 'grass_tuft_b', 'f:spinnweb', 'f:kokon', 'bones_scatter', 'v:Prop_Vine2', 'v:Prop_Vine5'],
  fill: { wall: ['f:wurzel', 'rock_e', 'f:pilz_gross', 'log_fallen'], free: ['f:farn', 'grass_tuft_b', 'f:pilze_gruen'], corner: ['f:pilze_gruen', 'f:busch', 'f:spinnweb'], top: ['f:wurzel_decke'] },
  foes: { swarm: ['ghoul'], ranged: ['imp', 'archer'], big: ['burrower', 'bloater'] }, music: 'welkmoor', ambience: 'greyfields',
  look: { fog: '#0c1710', density: 0.021, sky: '#7ea878', ground: '#1c2012', hemi: 1.05, key: '#c8f0b0', power: 1.1, grade: { saturation: 1.02, gain: [0.98, 1.04, 0.95], tint: '#f4ffe8' }, ash: { color: '#c8f090', density: 0.4, opacity: 0.6, fall: 0.03, emberDensity: 0.25, emberColor: '#a8ff8a' }, mist: { color: '#4a7a4a', density: 0.8, opacity: 0.08 } },
};
