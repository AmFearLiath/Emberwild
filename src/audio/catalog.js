// Emberwild audio — the sound catalogue. Every id the game may play lives here (see docs/AUDIO.md).
// Entries come from recipes/*.js as [id, description, recipe, meta]; this module applies category
// defaults derived from the id prefix and exposes CATALOG (id → entry) and IDS (ordered list).
import core from './recipes/core.js';
import combat from './recipes/combat.js';
import skills from './recipes/skills.js';
import monsters from './recipes/monsters.js';
import bosses from './recipes/bosses.js';
import lootWorld from './recipes/loot_world.js';
import events from './recipes/events.js';
import music from './recipes/music.js';

/**
 * Category defaults. bus: mixer bus; lufs: render loudness target (max 300 ms K-weighted window);
 * vars: rendered variations; cap: max simultaneous voices of one id; interval: min seconds between
 * triggers of one id; prio: 0..10 for voice stealing; pos: honours {x, z}; range: distance multiplier;
 * lazy: rendered on demand / area prefetch instead of at boot; sr: render sample rate.
 */
export const CATS = {
  ui:      { bus: 'ui', lufs: -24, vars: 1, cap: 3, interval: 0.04, prio: 9, pos: false },
  player:  { bus: 'sfx', lufs: -18, vars: 2, cap: 2, interval: 0.08, prio: 8, pos: true },
  step:    { bus: 'sfx', lufs: -31, vars: 4, cap: 2, interval: 0.08, prio: 2, pos: true },
  hit:     { bus: 'sfx', lufs: -14, vars: 3, cap: 6, interval: 0.025, prio: 5, pos: true },
  death:   { bus: 'sfx', lufs: -17, vars: 2, cap: 5, interval: 0.04, prio: 5, pos: true, sr: 24000 },
  skill:   { bus: 'sfx', lufs: -16, vars: 1, cap: 4, interval: 0.03, prio: 7, pos: true },
  status:  { bus: 'sfx', lufs: -21, vars: 2, cap: 3, interval: 0.08, prio: 4, pos: true },
  mon:     { bus: 'sfx', lufs: -19, vars: 2, cap: 3, interval: 0.12, prio: 3, pos: true, sr: 24000 },
  elite:   { bus: 'sfx', lufs: -18, vars: 1, cap: 2, interval: 0.2, prio: 5, pos: true },
  tele:    { bus: 'sfx', lufs: -22, vars: 2, cap: 3, interval: 0.1, prio: 6, pos: true },
  mini:    { bus: 'sfx', lufs: -15, vars: 1, cap: 2, interval: 0.1, prio: 7, pos: true, range: 1.6, lazy: true, sr: 24000 },
  boss:    { bus: 'sfx', lufs: -13, vars: 1, cap: 2, interval: 0.1, prio: 8, pos: true, range: 2.5, lazy: true, sr: 24000 },
  loot:    { bus: 'sfx', lufs: -20, vars: 2, cap: 4, interval: 0.03, prio: 6, pos: true },
  world:   { bus: 'sfx', lufs: -19, vars: 1, cap: 3, interval: 0.05, prio: 5, pos: true },
  streak:  { bus: 'ui', lufs: -16, vars: 1, cap: 1, interval: 0.5, prio: 8, pos: false, sr: 24000 },
  stinger: { bus: 'music', lufs: -10, vars: 1, cap: 1, interval: 0.5, prio: 10, pos: false, sr: 24000 },
  rift:    { bus: 'sfx', lufs: -15, vars: 1, cap: 1, interval: 0.3, prio: 8, pos: false, sr: 24000, lazy: true },
  mus:     { bus: 'music', lufs: -14, vars: 2, cap: 16, interval: 0, prio: 1, pos: false, sr: 24000 },
  amb:     { bus: 'ambience', lufs: -22, vars: 2, cap: 4, interval: 0.05, prio: 1, pos: false, sr: 22050, lazy: true },
};

const PREFIX = [
  ['ui_', 'ui'], ['player_', 'player'], ['step_', 'step'], ['hit_', 'hit'], ['death_', 'death'], ['skill_', 'skill'],
  ['status_', 'status'], ['mon_', 'mon'], ['elite_', 'elite'], ['affix_', 'elite'], ['telegraph_', 'tele'],
  ['mini_', 'mini'], ['boss_', 'boss'], ['loot_', 'loot'], ['world_', 'world'], ['killstreak_', 'streak'],
  ['stinger_', 'stinger'], ['rift_', 'rift'], ['mus_', 'mus'], ['amb_', 'amb'],
];

/** Category of an id from its prefix. */
export function categoryOf(id) {
  for (const [p, c] of PREFIX) if (id.startsWith(p)) return c;
  return 'world';
}

export const CATALOG = Object.create(null);
export const IDS = [];

for (const list of [core, combat, skills, monsters, bosses, lootWorld, events, music]) {
  for (const [id, desc, recipe, meta = {}] of list) {
    if (CATALOG[id]) throw new Error('audio catalog: duplicate id ' + id);
    const cat = meta.cat || categoryOf(id);
    const loop = id.endsWith('_loop') || !!meta.loop;
    const e = Object.assign({ range: 1, sr: 32000, gain: 0, lazy: false }, CATS[cat], loop ? { vars: 1, cap: 4, interval: 0, sr: 24000 } : null, meta);
    e.id = id; e.cat = cat; e.desc = desc; e.recipe = recipe; e.loop = loop;
    // positional / UI one-shots are panned at runtime → render mono (halves memory & reverb cost)
    e.mono = meta.stereo ? false : (e.bus === 'sfx' || e.bus === 'ui');
    if (loop) e.lufs = meta.lufs ?? Math.min(e.lufs - 5, -22);
    CATALOG[id] = e;
    IDS.push(id);
  }
}

/** Ids grouped by category (for docs, the lab page and tests). */
export function idsByCategory() {
  const g = {};
  for (const id of IDS) (g[CATALOG[id].cat] ||= []).push(id);
  return g;
}

/** Prefetch groups: ids that are lazy and belong to an area / boss (rendered when the area loads). */
export const AREA_PREFETCH = {
  greyfields: ['mini_harrowgast_'],
  belltower: ['boss_bellWarden_'],
  catacombs: ['mini_siltAbbot_', 'boss_mother_'],
  hollow: ['mini_slagjaw_'],
  ashthrone: ['boss_varkhul_'],
  rift: ['boss_guardian_', 'boss_phase', 'rift_', 'amb_rift_'],
  town: ['amb_crackle', 'amb_murmur', 'amb_bell_far'],
  title: ['amb_bell_far', 'amb_crackle', 'amb_gust'],
  ending: ['amb_bell_far', 'amb_gust'],
};
// ambience event sets per area (also prefetched)
AREA_PREFETCH.greyfields.push('amb_crow', 'amb_rustle', 'amb_gust', 'world_bell_distant', 'world_thunder', 'world_lightning',
  'world_rain_loop', 'world_horde_distant');
for (const a of ['belltower', 'catacombs', 'ashthrone', 'rift']) AREA_PREFETCH[a].push('stinger_boss_intro', 'stinger_boss_defeated', 'mus_gong', 'mus_choir_hit_a3', 'mus_timp_roll');
AREA_PREFETCH.title.push('mus_bell_a4');
AREA_PREFETCH.ending.push('mus_bell_a4', 'mus_gong');
AREA_PREFETCH.belltower.push('amb_gust', 'amb_creak', 'amb_chains', 'mus_bell_toll');
AREA_PREFETCH.catacombs.push('amb_drip', 'amb_moan', 'amb_chains', 'amb_creak');
AREA_PREFETCH.hollow.push('amb_lava_bubble', 'amb_steam_hiss', 'amb_ember_pop', 'amb_rumble_distant');
AREA_PREFETCH.ashthrone.push('amb_roar_distant', 'amb_rumble_distant', 'amb_lava_bubble', 'amb_steam_hiss', 'amb_ember_pop');

/** Ids (lazy ones) to prefetch for an area. */
export function prefetchIds(areaId) {
  const pre = AREA_PREFETCH[areaId] || [];
  return IDS.filter((id) => pre.some((p) => id === p || (p.endsWith('_') && id.startsWith(p))));
}
