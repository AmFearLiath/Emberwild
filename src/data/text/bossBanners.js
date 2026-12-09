// Boss / mini-boss / rift guardian banners (Brief #63–#67, #91, DESIGN §6–§7).
// {id, name, title, kind, area, intro, phases: {2, 3}, death, color}
//   intro:  one line shown under the name banner during the camera swoop
//   phases: banner text at phase transitions (bosses with phases)
//   death:  line shown with the slow-motion death

export const BOSS_BANNERS = {
  // ── bosses ──
  bellWarden: {
    id: 'bellWarden', name: 'The Bell Warden', title: 'Ringer of the Last Toll', kind: 'boss', area: 'belltower',
    intro: 'Every toll opens another grave. Every grave adds a voice to the choir.',
    phases: { 2: 'The bell tears free of its chain.', 3: 'The Warden tolls in a frenzy.' },
    death: 'The last toll fades. The tower is silent.',
    color: '#c9a46a',
  },
  motherDrowned: {
    id: 'motherDrowned', name: 'Mother of the Drowned', title: 'She Who Keeps the Cistern', kind: 'boss', area: 'catacombs',
    intro: 'Come down, little ember. The water is warm, and my children are lonely.',
    phases: { 2: 'The cistern floods.', 3: 'She sinks beneath the black water.' },
    death: 'The water stills. Somewhere below, the drowned lie down at last.',
    color: '#7fd0c0',
  },
  varkhul: {
    id: 'varkhul', name: 'Varkhul', title: 'the Ash King', kind: 'boss', area: 'ashthrone',
    intro: 'Three hundred years I dreamed of fire. You will do for kindling.',
    phases: { 2: 'The throne room breaks apart.', 3: 'The lava rises with his fury.' },
    death: 'The Ash King is ash.',
    color: '#ff5a2a',
  },
  // ── mini-bosses ──
  harrowgast: {
    id: 'harrowgast', name: 'Harrowgast', title: 'the Field-Reaper', kind: 'miniboss', area: 'greyfields',
    intro: 'The harvest is late this year. He has come to collect.',
    phases: { 2: 'The crows answer his call.' },
    death: 'The scarecrow falls apart, and the crows scatter for the first time in a generation.',
    color: '#b8a070',
  },
  siltAbbot: {
    id: 'siltAbbot', name: 'The Silt Abbot', title: 'Keeper of the Drowned Candles', kind: 'miniboss', area: 'catacombs',
    intro: 'He still tends the candles. He still welcomes the faithful. He still drowns them.',
    phases: { 2: 'The lantern flares green.' },
    death: 'The lantern gutters. A key slips from his hand into the silt.',
    color: '#8fd0a0',
  },
  slagjaw: {
    id: 'slagjaw', name: 'Slagjaw', title: 'the Furnace Brute', kind: 'miniboss', area: 'hollow',
    intro: 'Something huge is stoking the forge with its bare hands.',
    phases: { 2: 'Slagjaw’s skin splits, and the furnace shows through.' },
    death: 'The furnace inside him goes out with a sound like a sigh.',
    color: '#ff8a3a',
  },
  // ── rift guardians ──
  ninefoldMaw: {
    id: 'ninefoldMaw', name: 'The Ninefold Maw', title: 'Rift Guardian', kind: 'guardian', area: 'rift',
    intro: 'Nine mouths. One hunger.',
    phases: { 2: 'Every mouth opens at once.' },
    death: 'The mouths close, one by one, and the rift begins to heal.',
    color: '#b07aff',
  },
  grievingColossus: {
    id: 'grievingColossus', name: 'The Grieving Colossus', title: 'Rift Guardian', kind: 'guardian', area: 'rift',
    intro: 'It weeps stone for a world that never was.',
    phases: { 2: 'Its grief turns to rage.' },
    death: 'The colossus kneels, and is still, and is only rock.',
    color: '#9a8aff',
  },
  ashenHierophant: {
    id: 'ashenHierophant', name: 'The Ashen Hierophant', title: 'Rift Guardian', kind: 'guardian', area: 'rift',
    intro: 'It preaches the gospel of the last fire. Its congregation is ash.',
    phases: { 2: 'The sermon becomes a scream.' },
    death: 'The sermon ends mid-word.',
    color: '#c08aff',
  },
  // ── named elite (side quest) ──
  morrowGrimtallow: {
    id: 'morrowGrimtallow', name: 'Morrow Grimtallow', title: 'the Wick-Crowned', kind: 'elite', area: 'catacombs',
    intro: 'The chandler of the catacombs. His candles are not made of wax.',
    phases: {},
    death: 'The wick-crown gutters out.',
    color: '#ffd54a',
  },
};

const ALIASES = {
  bellwarden: 'bellWarden', warden: 'bellWarden', bell_warden: 'bellWarden',
  mother: 'motherDrowned', motherofthedrowned: 'motherDrowned', mother_drowned: 'motherDrowned', motherdrowned: 'motherDrowned',
  ashking: 'varkhul', varkhul: 'varkhul',
  harrowgast: 'harrowgast', siltabbot: 'siltAbbot', abbot: 'siltAbbot', slagjaw: 'slagjaw',
  ninefoldmaw: 'ninefoldMaw', grievingcolossus: 'grievingColossus', ashenhierophant: 'ashenHierophant',
  morrowgrimtallow: 'morrowGrimtallow', morrow: 'morrowGrimtallow',
};

/** Banner for a boss id (tolerant: 'mother', 'bell_warden', 'Varkhul' …). */
export function getBanner(id) {
  if (!id) return null;
  if (BOSS_BANNERS[id]) return BOSS_BANNERS[id];
  const k = String(id).toLowerCase().replace(/[^a-z_]/g, '');
  return BOSS_BANNERS[ALIASES[k] || ALIASES[k.replace(/_/g, '')]] || null;
}

/** Rift guardian ids (random pick per rift). */
export const RIFT_GUARDIANS = ['ninefoldMaw', 'grievingColossus', 'ashenHierophant'];
