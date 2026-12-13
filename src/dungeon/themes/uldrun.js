// Uldrun: glatte Platten, blaue Leuchtfugen, alte Technik.
export default {
  id: 'uldrun', name: 'Uldrun', about: 'Glatte Hallen der Alten mit leuchtenden Fugen und Siegeln.', color: '#4cc4ff',
  floor: 'uldrun', wall: 'uldrun', riser: { t: 'panel', c: ['#3a4959', '#273341'], glow: '#4cc4ff', m: 'metal' }, frame: { t: 'panel', c: ['#465768', '#2f3d4c'], m: 'metal' }, ceiling: { t: 'block', c: ['#2c3844', '#1f2832'], rib: '#3c4b5a', m: 'metal' }, height: 5,
  floors: ['uldrun', 'dunkel', 'hell', 'mosaik', 'gitter', 'laeufer'], walls: ['uldrun', 'kristall', 'quader'], light: { look: 'kristall', color: '#7fd8ff' }, leaf: { door: 'uldrun' }, liquids: { wasser: { a: '#0c2c4c', b: '#7fd8ff' } },
  decor: ['f:obelisk', 'f:konsole', 'f:sockel', 'f:altar', 'f:saeule', 'f:kristall_blau', 'f:kristallkranz', 'f:ringtor', 'f:rohr', 'f:rohr_bogen', 'waypoint_stone', 'f:saeule_bruch'],
  fill: { wall: ['f:konsole', 'f:obelisk', 'f:sockel'], free: ['f:saeule', 'f:kristall_blau'], corner: ['f:kristall_blau', 'f:obelisk'], top: [] },
  foes: { swarm: ['imp'], ranged: ['archer', 'imp'], big: ['shieldbearerObsidian', 'knight'] }, music: 'uldrun', ambience: 'rift',
  look: { fog: '#0b1624', density: 0.014, sky: '#5898c8', ground: '#0e161f', hemi: 1.15, key: '#9fd8ff', power: 1.3, grade: { contrast: 1.15, saturation: 0.97, lift: [0.004, 0.008, 0.016], gain: [0.96, 1, 1.06], tint: '#eaf6ff', vignette: 0.45 }, bloom: { strength: 0.7, threshold: 0.74 }, ash: { color: '#8fd8ff', density: 0.4, opacity: 0.5, emberDensity: 0.4, emberColor: '#70d4ff' }, mist: { color: '#2c5a80', density: 0.5 } },
};
