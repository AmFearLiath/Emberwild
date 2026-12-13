// Zisterne / Kanal: Ziegel, Wasser, Rost.
export default {
  id: 'zisterne', name: 'Zisterne', about: 'Überflutete Kanäle aus Ziegel und Eisen. Wasser überall.', color: '#4fae9a',
  floor: { t: 'slabs', c: ['#4f5a56', '#3a4440'], moss: ['#2f5046', 0.5], m: 'wet' }, wall: { t: 'block', c: ['#6a5648', '#4c4038'], row: 0.25, brick: 0.5, moss: ['#2f5046', 0.45], m: 'wet' }, riser: { t: 'block', c: ['#566058', '#404a44'], moss: ['#2f5046', 0.6], m: 'wet' }, frame: { t: 'block', c: ['#6c746e', '#535c56'] }, ceiling: { t: 'block', c: ['#54463c', '#3c342e'], rib: '#5a5f58' },
  floors: ['dunkel', 'moosstein', 'gitter', 'stein', 'holz'], walls: ['ziegel', 'quader', 'gruft', 'kerzen'], light: { look: 'laterne', color: '#c8e89a' }, leaf: { door: 'eisen', c: '#5c564a', iron: '#6a4a34' },
  decor: ['cat_pillar', 'f:saeule', 'cat_grate', 'cistern_pipe_outlet', 'cat_debris_a', 'cat_chain_hanging', 'barrel', 'crate', 'rope_coil', 'f:pilze_gruen', 'f:rohr', 'f:rohr_bogen', 'f:spinnweb', 'bones_scatter', 'urn_a'],
  fill: { wall: ['cat_debris_a', 'barrel', 'f:rohr'], free: ['cat_debris_b', 'f:pilze_gruen'], corner: ['f:pilze_gruen', 'crate', 'f:spinnweb'], top: ['cat_chain_hanging'] },
  foes: { swarm: ['ghoulDrowned'], ranged: ['archer'], big: ['bloater', 'burrower', 'shieldbearer'] }, music: 'cistern', ambience: 'cistern',
  look: { fog: '#0a1a18', back: '#050d0c', density: 0.023, sky: '#5c9488', ground: '#12201c', hemi: 1.05, key: '#9ad8c0', power: 1.0, grade: { saturation: 0.92, lift: [0, 0.012, 0.008], gain: [0.96, 1.03, 0.98], tint: '#ecfff4' }, ash: { color: '#9fc0b0', density: 0.18 }, mist: { color: '#4a7a68', density: 1, opacity: 0.09 } },
};
