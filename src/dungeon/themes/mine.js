// Stollen: verzimmerter Fels, Schienen, Laternen.
export default {
  id: 'mine', name: 'Mine', about: 'Verzimmerte Stollen mit Laternen, Schienen und Erz im Fels.', color: '#b98a4a',
  floor: 'erde', wall: 'stollen', riser: { t: 'timber', c: ['#6b5a48', '#463a2f'], wood: '#73502f' }, frame: { t: 'planks', c: ['#7b5734', '#5c3f25'] }, ceiling: { t: 'rock', c: ['#5a4b3c', '#352b23'], amp: 0.5 }, height: 3.6,
  floors: ['erde', 'fels', 'holz', 'gitter', 'stein'], walls: ['stollen', 'fels', 'bretter', 'wurzel'], light: { look: 'laterne', color: '#ffbe6a' }, leaf: { door: 'holz' },
  decor: ['f:stuetze', 'f:lore', 'f:gleis', 'f:gleis_kurve', 'f:erz_gold', 'f:erz_blau', 'f:fackelstab', 'crate', 'barrel', 'barrels_stack', 'woodpile', 'sacks', 'rope_coil', 'p:Pickaxe_Bronze', 'p:Anvil_Log', 'p:Workbench', 'p:Bucket_Metal', 'p:Lantern_Wall', 'rock_b', 'rock_e', 'rubble_b', 'stalagmite_c'],
  fill: { wall: ['barrels_stack', 'woodpile', 'sacks', 'f:erz_gold', 'rock_e'], free: ['f:stuetze', 'rock_b', 'rubble_b'], corner: ['crate', 'barrel', 'rope_coil'], top: [] },
  foes: { swarm: ['ghoul'], ranged: ['archer'], big: ['burrower', 'bloater'] }, music: 'rabenklamm', ambience: 'catacombs',
  look: { fog: '#120d08', density: 0.024, sky: '#8a7050', ground: '#1c140c', hemi: 0.95, key: '#e8c090', power: 0.9, grade: { saturation: 0.98, gain: [1.03, 1, 0.95], tint: '#fff6e6' }, ash: { color: '#b89a70', density: 0.35, size: 0.7 }, mist: { color: '#6a5236', density: 0.4 } },
};
