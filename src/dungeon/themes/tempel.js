// Sandtempel: heller Sandstein, Friese, Goldlicht.
export default {
  id: 'tempel', name: 'Sandtempel', about: 'Verschütteter Tempel aus Sandstein mit goldenen Friesen.', color: '#e0b060',
  floor: { t: 'slabs', c: ['#b08d5c', '#94744a'], moss: ['#c4a26a', 0.5], size: 0.8 }, wall: 'sandstein', riser: { t: 'block', c: ['#a8834f', '#8c6b3e'], row: 0.5, brick: 1.2 }, frame: { t: 'block', c: ['#c09a62', '#a07c48'] }, ceiling: { t: 'block', c: ['#8c6e46', '#6e5535'], rib: '#b08a50' }, height: 5,
  floors: ['sand', 'mosaik', 'hell', 'stein', 'teppich'], walls: ['sandstein', 'quader', 'ziegel', 'verfallen'], light: { look: 'feuerschale', color: '#ffb85a' }, leaf: { door: 'stein', c: '#b0895a' }, liquids: { wasser: { a: '#14484a', b: '#8ff0dc' } },
  decor: ['f:saeule', 'f:saeule_bruch', 'f:obelisk', 'f:sockel', 'f:altar', 'sarcophagus_a', 'sarcophagus_b', 'urn_a', 'urn_b', 'brazier', 'f:sandhaufen', 'rubble_a', 'p:Vase_2', 'p:Vase_4', 'p:Vase_Rubble_Medium', 'p:Coin_Pile_2', 'banner_pole'],
  fill: { wall: ['sarcophagus_a', 'f:sandhaufen', 'urn_a', 'f:sockel'], free: ['f:saeule', 'f:sandhaufen', 'rubble_a'], corner: ['urn_b', 'p:Vase_2', 'f:sandhaufen'], top: [] },
  foes: { swarm: ['ghoul'], ranged: ['archer'], big: ['shieldbearer', 'burrower'] }, music: 'huegelgraeber', ambience: 'catacombs',
  look: { fog: '#1e150a', density: 0.016, sky: '#c8a878', ground: '#3a2a18', hemi: 1.1, key: '#ffe0a8', power: 1.5, hero: 28, grade: { saturation: 1, gain: [1.05, 1.01, 0.93], tint: '#fff6e0', vignette: 0.42 }, ash: { color: '#e0c08a', density: 0.4, size: 0.7 }, mist: { color: '#a8834a', density: 0.4, opacity: 0.06 } },
};
