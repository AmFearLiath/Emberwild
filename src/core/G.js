// Global context: one mutable object that holds every subsystem (ARCHITECTURE §1).
// Modules do `import { G } from '../core/G.js'` and read subsystems lazily at call time.
// SHARED FILE: edit only with small additive changes.

export const G = {
  // engine
  renderer: null,
  scene: null,
  camera: null,
  time: null,        // set by loop.js: {dt, realDt, now, realNow, frame, scale, hitStop(s), slowMo(scale, s)}
  loop: null,        // Loop instance (ordered update list, cpu timings)
  engine: null,      // Engine (renderer setup, resize hooks, info())
  events: null,      // EventBus
  input: null,       // Input
  settings: null,    // Settings (persisted in 'emberwild.settings')
  save: null,        // SaveSystem ('emberwild.v1')
  assets: null,      // AssetLibrary
  quality: null,     // Quality manager (current preset + apply)
  cam: null,         // CameraRig
  lights: null,      // LightPool
  post: null,        // PostFX
  fx: null,          // FX facade
  world: null,       // World / area manager
  nav: null,         // NavGrid of the current area
  spatial: null,     // SpatialHash of live actors
  player: null,      // Player actor
  monsters: null,
  combat: null,
  skills: null,
  items: null,       // itemsApi (src/items/index.js): generation, drop rolls, tooltips
  loot: null,
  ui: null,          // UI manager
  audio: null,       // AudioSystem (src/audio/index.js; core/stubs.js only as a fallback if init fails)
  quests: null,
  progression: null,
  stats: null,       // StatsSystem (src/game/stats.js): compute(player), buffs, addMod
  talents: null,     // TalentSystem (src/game/talents.js): points, rank, canLearn, learn, respec (panel N)
  killstreak: null,  // KillStreak (src/game/killstreak.js)
  potions: null,     // Potions (src/game/potions.js)
  rift: null,
  demo: null,
  companion: null,
  dev: null,         // dev panel API (addSection/addButton/addSlider/...)
  character: null,   // the active save character object (see save.js)
  playerZone: null,  // Macro Realm Player Zone: { id, name, hub, pole, stateName, dangerLevel }
  params: null,      // parsed URL params (URLSearchParams)
  state: 'boot',     // 'boot'|'menu'|'create'|'loading'|'playing'|'paused'|'dead'|'cinematic'|'photo'
  debug: {},         // debug API (also window.EMBERWILD.debug)
};

/** Change G.state and emit 'state:changed' (no-op if unchanged). */
export function setState(to) {
  const from = G.state;
  if (from === to) return;
  G.state = to;
  if (G.events) G.events.emit('state:changed', { from, to });
}

/** True while gameplay simulation should advance (dt > 0 states). */
export function isSimState(s = G.state) {
  return s === 'playing' || s === 'cinematic' || s === 'dead';
}
