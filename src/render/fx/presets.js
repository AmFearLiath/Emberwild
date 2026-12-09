// Burst particle presets for G.fx.burst(preset, x, y, z, opts).
// Colours are sRGB hex; `intensity` > 1 pushes additive particles into bloom.
// Single-layer fields: count [min,max], speed [min,max], dir ('sphere'|'up'|'hemi'|'cone'|'flat'|'down'|'ring'),
// spread (cone rad), gravity (m/s², negative = rises), drag (1/s), life [min,max], size [start,end], sizeJitter,
// colors [start...] (random pick), end (colour at death), alpha, blend ('add'|'alpha'), stretch (velocity streak),
// hardness (edge sharpness), spawnRadius, spawnHeight [min,max], shape (dot|drop|spark|smoke|shard|star|ring|flame|
// wisp), spin (rad/s), rotate (false = upright), fadeIn (life fraction), fadeOut (power), grow (size curve exponent),
// floor ('bounce'|'stick'|'none'), landDecal {kind, chance, size}, orbit [min,max] (m/s swirl), pull (m/s inward),
// flicker (0..1), ringRadius + up (dir 'ring'), light {color, intensity, ttl, distance}.
// Composite presets: {layers: [layer | {preset, countMul} | {debris, count, strength, size} | {ring: {...}} |
// {decal, chance, size} | {bolts, radius, color} | {column: {...}} | {shock: {...}}], light}.

const BLOOD_DROPS = {
  count: [16, 26], speed: [2.5, 7], dir: 'hemi', gravity: 16, drag: 0.6, life: [0.45, 0.85],
  size: [0.21, 0.13], sizeJitter: 0.5, colors: [0x700e0b, 0x580a08, 0x82130f], end: 0x3a0605, alpha: 1,
  blend: 'alpha', shape: 'drop', stretch: 0.035, floor: 'stick', fadeIn: 0.02, fadeOut: 6,
  landDecal: { kind: 'blood_drop', chance: 0.3, size: 0.4 },
};
const BLOOD_MIST = {
  count: [5, 8], speed: [0.4, 1.4], dir: 'sphere', gravity: -0.3, drag: 2.5, life: [0.4, 0.8],
  size: [0.45, 1.3], colors: [0x5e0909, 0x700d0d], end: 0x2a0404, alpha: 0.5, blend: 'alpha', shape: 'smoke',
  grow: 0.5, fadeIn: 0.1, fadeOut: 1.5,
};
const SMOKE = {
  count: [6, 10], speed: [0.3, 1.2], dir: 'up', spread: 0.6, gravity: -1.2, drag: 1.2, life: [1.2, 2.4],
  size: [0.8, 2.4], sizeJitter: 0.4, colors: [0x9a948c, 0x8a847c, 0xa8a29a], end: 0x4a4642, alpha: 0.55,
  blend: 'alpha', spawnRadius: 0.4, shape: 'smoke', grow: 0.6, fadeIn: 0.2, fadeOut: 1.4,
};
const EMBER = {
  count: [8, 14], speed: [0.6, 2.4], dir: 'up', spread: 0.9, gravity: -2.2, drag: 0.6, life: [0.8, 1.8],
  size: [0.075, 0.025], colors: [0xffa040, 0xff7a20, 0xffd080], end: 0xff3000, alpha: 1, intensity: 5,
  blend: 'add', hardness: 2.5, flicker: 0.55, orbit: [0.2, 0.9], spawnRadius: 0.3,
};
const STARS_WHITE = {
  count: [4, 7], speed: [0.5, 2], dir: 'sphere', gravity: 0, drag: 2, life: [0.3, 0.6], size: [0.3, 0.06],
  colors: [0xffffff, 0xd8f4ff], end: 0x9fdcff, intensity: 3, blend: 'add', shape: 'star', spin: 2, fadeIn: 0.15,
};

export const BURST_PRESETS = {
  // ------------------------------------------------------------------ physical / gore
  blood: { layers: [BLOOD_DROPS, BLOOD_MIST] },
  gore: {
    layers: [
      { ...BLOOD_DROPS, count: [18, 28], speed: [3, 8] },
      { debris: 'flesh', count: [4, 7], strength: 5.5 },
      { ...BLOOD_MIST, count: [7, 11], size: [0.5, 1.5], alpha: 0.5 },
      { debris: 'bone', count: [1, 3], strength: 5 },
      { decal: 'blood', chance: 0.9, size: 1.8 },
    ],
  },
  bone: {
    layers: [
      { count: [12, 18], speed: [2.5, 6], dir: 'hemi', gravity: 15, drag: 0.8, life: [0.5, 1.0], size: [0.25, 0.17],
        colors: [0xe8e0c8, 0xcfc4a6, 0xf5efe0], end: 0x9a9078, alpha: 1, blend: 'alpha', shape: 'shard', spin: 14, floor: 'bounce', fadeOut: 5 },
      { debris: 'bone', count: [3, 5], strength: 4.5 },
      { count: [3, 5], speed: [0.4, 1.2], dir: 'flat', gravity: -0.2, drag: 2.5, life: [0.5, 0.9], size: [0.4, 1.0],
        colors: [0xbab09a, 0xa89e88], end: 0x7a7262, alpha: 0.4, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.1 },
    ],
  },
  sparks: {
    layers: [
      { count: [14, 24], speed: [5, 12], dir: 'hemi', gravity: 14, drag: 1.2, life: [0.22, 0.55], size: [0.09, 0.035],
        colors: [0xffd890, 0xffb347, 0xfff0c0], end: 0xff5a1a, alpha: 1, intensity: 3.6, blend: 'add', shape: 'spark', stretch: 0.06, floor: 'bounce' },
      { count: [1, 1], speed: [0, 0], life: [0.07, 0.1], size: [0.75, 0.35], colors: [0xffd8a0], end: 0xff8a40, intensity: 1.8, blend: 'add', hardness: 1.3, fadeIn: 0 },
    ],
    light: { color: 0xffa040, intensity: 10, ttl: 0.18, distance: 6 },
  },
  impact: {
    layers: [
      { count: [1, 1], speed: [0, 0], life: [0.06, 0.09], size: [0.9, 0.5], colors: [0xfff0dc], end: 0xffc890, intensity: 1.6, blend: 'add', hardness: 1.4, fadeIn: 0 },
      { count: [6, 10], speed: [4, 9], dir: 'sphere', gravity: 6, drag: 4, life: [0.1, 0.22], size: [0.07, 0.03],
        colors: [0xfff4e0, 0xffe0b0], end: 0xffa060, intensity: 5, blend: 'add', shape: 'spark', stretch: 0.05 },
    ],
  },

  // ------------------------------------------------------------------ fire
  fire: {
    layers: [
      { count: [10, 14], speed: [0.8, 2.6], dir: 'up', spread: 0.6, gravity: -4, drag: 2.2, life: [0.4, 0.8], size: [0.8, 0.25],
        sizeJitter: 0.35, colors: [0xff6a1a, 0xff4a10, 0xff8a2a], end: 0x6a0c02, alpha: 0.9, intensity: 0.95, blend: 'add',
        shape: 'flame', rotate: false, spawnRadius: 0.55, fadeIn: 0.12, fadeOut: 1.6 },
      { ...EMBER, count: [8, 14], speed: [1.5, 4], gravity: -2.5, drag: 1, life: [0.6, 1.4], intensity: 4 },
      { count: [3, 6], speed: [0.5, 1.2], dir: 'up', spread: 0.4, gravity: -1.6, drag: 1.2, life: [0.9, 1.6], size: [0.5, 1.6],
        colors: [0x5a5550, 0x4e4a45], end: 0x2a2724, alpha: 0.5, blend: 'alpha', shape: 'smoke', grow: 0.6, fadeIn: 0.25, fadeOut: 1.5, spawnHeight: [0.4, 0.8] },
    ],
    light: { color: 0xff7a2a, intensity: 14, ttl: 0.4, distance: 8 },
  },
  ember: EMBER,
  smoke: SMOKE,

  // ------------------------------------------------------------------ frost
  frost: {
    layers: [
      { count: [14, 20], speed: [2, 5], dir: 'sphere', gravity: 3, drag: 2, life: [0.45, 0.85], size: [0.24, 0.08],
        colors: [0x7fc0ff, 0x5aa8ff, 0xb0e0ff], end: 0x2a5aff, alpha: 1, intensity: 1.4, blend: 'add', shape: 'shard', spin: 8 },
      { count: [5, 8], speed: [0.5, 1.5], dir: 'sphere', gravity: -0.2, drag: 2.5, life: [0.6, 1.1], size: [0.6, 1.6],
        colors: [0xb8dcf8, 0x9ac4ec], end: 0x7aa4d0, alpha: 0.42, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.15 },
      STARS_WHITE,
    ],
    light: { color: 0x7fc4ff, intensity: 10, ttl: 0.3, distance: 6 },
  },
  ice_shatter: {
    layers: [
      { count: [18, 28], speed: [3, 8], dir: 'hemi', gravity: 14, drag: 1, life: [0.45, 0.9], size: [0.24, 0.1],
        colors: [0xc8ecff, 0x9fd8ff], end: 0x4a8aef, alpha: 1, intensity: 1.7, blend: 'add', shape: 'shard', spin: 12, floor: 'bounce' },
      { debris: 'ice', count: [6, 10], strength: 6.5 },
      { count: [6, 10], speed: [1, 2.6], dir: 'flat', gravity: -0.15, drag: 2.2, life: [0.7, 1.3], size: [0.6, 1.9],
        colors: [0xc8e4fa, 0xa8d0f0], end: 0x8ab4dc, alpha: 0.45, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.1, spawnHeight: [0.2, 1.0] },
      { ...STARS_WHITE, count: [6, 10], speed: [1, 3] },
      { decal: 'frost', chance: 1, size: 2.4 },
    ],
    light: { color: 0x9fdcff, intensity: 14, ttl: 0.32, distance: 7 },
  },

  // ------------------------------------------------------------------ lightning / shadow / poison
  lightning: {
    layers: [
      { count: [12, 18], speed: [5, 12], dir: 'sphere', gravity: 0, drag: 6, life: [0.12, 0.3], size: [0.1, 0.03],
        colors: [0xe8f0ff, 0x9fc0ff, 0xfff6c0], end: 0x5a7aff, alpha: 1, intensity: 3.5, blend: 'add', stretch: 0.06, shape: 'spark' },
      { bolts: 3, radius: 1.4, color: 0xb8ccff, width: 0.11 },
      { count: [1, 1], speed: [0, 0], life: [0.06, 0.1], size: [0.9, 0.4], colors: [0xd8e4ff], end: 0x8aa8ff, intensity: 1.6, blend: 'add', hardness: 1.3, fadeIn: 0 },
    ],
    light: { color: 0xa8c4ff, intensity: 20, ttl: 0.16, distance: 9 },
  },
  shadow: {
    layers: [
      { count: [10, 14], speed: [0.5, 1.8], dir: 'up', spread: 1.2, gravity: -1.2, drag: 1.5, life: [0.7, 1.3], size: [0.7, 1.6],
        colors: [0x1c0a2c, 0x2a1242], end: 0x0a0410, alpha: 0.72, spawnRadius: 0.5, spawnHeight: [0.1, 1.0], blend: 'alpha', shape: 'smoke', orbit: [1.5, 3], fadeIn: 0.15, grow: 0.6 },
      { count: [14, 20], speed: [0.6, 2.2], dir: 'sphere', gravity: -1.8, drag: 1.6, life: [0.5, 1.0], size: [0.32, 0.06], spawnRadius: 0.4,
        colors: [0x9a50d0, 0x6a2a9a, 0xc080ff], end: 0x2a0a40, alpha: 1, intensity: 2.4, blend: 'add', shape: 'wisp', stretch: 0.08, orbit: [2, 4] },
    ],
    light: { color: 0x9a50ff, intensity: 10, ttl: 0.3, distance: 6 },
  },
  poison: {
    layers: [
      { count: [10, 16], speed: [0.3, 1.3], dir: 'up', spread: 0.8, gravity: -1.0, drag: 1.5, life: [0.6, 1.2], size: [0.17, 0.3],
        colors: [0x7aa038, 0x5e8a28], end: 0x3a5a14, alpha: 0.85, intensity: 0.8, blend: 'add', shape: 'ring', spawnRadius: 0.5, fadeIn: 0.2, fadeOut: 8 },
      { count: [6, 9], speed: [0.4, 1.4], dir: 'sphere', gravity: -0.4, drag: 2, life: [0.7, 1.3], size: [0.7, 1.8],
        colors: [0x55702c, 0x4a6424], end: 0x2a3a10, alpha: 0.4, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.15 },
      { count: [4, 7], speed: [1.5, 3.5], dir: 'hemi', gravity: 12, drag: 0.8, life: [0.35, 0.6], size: [0.11, 0.07],
        colors: [0x8ac040, 0x6aa028], end: 0x3a6010, alpha: 0.95, blend: 'alpha', shape: 'drop', stretch: 0.03, floor: 'stick' },
    ],
  },

  // ------------------------------------------------------------------ earth / ash
  dust: {
    count: [8, 14], speed: [0.6, 2.2], dir: 'flat', gravity: -0.25, drag: 2.2, life: [0.6, 1.3],
    size: [0.6, 1.8], sizeJitter: 0.4, colors: [0x8a8172, 0x7a7264, 0x968c7c], end: 0x5a554c, alpha: 0.5,
    blend: 'alpha', spawnRadius: 0.3, shape: 'smoke', grow: 0.5, fadeIn: 0.12,
  },
  ash: {
    layers: [
      { count: [9, 13], speed: [0.3, 1.0], dir: 'up', spread: 1.0, gravity: -0.5, drag: 1.6, life: [1.2, 2.2], size: [0.8, 2.1],
        colors: [0x8a847c, 0x7a746c, 0x9a948a], end: 0x4a4642, alpha: 0.62, blend: 'alpha', shape: 'smoke', spawnRadius: 0.4,
        spawnHeight: [0.2, 1.4], grow: 0.6, fadeIn: 0.15, fadeOut: 1.3 },
      { count: [18, 28], speed: [0.4, 1.8], dir: 'sphere', gravity: 1.5, drag: 2.5, life: [1.0, 2.0], size: [0.11, 0.08],
        colors: [0xa8a29a, 0x8a857e, 0xc0b8ae], end: 0x4a4642, alpha: 0.9, blend: 'alpha', shape: 'shard', spin: 6,
        spawnHeight: [0.2, 1.6], spawnRadius: 0.4, floor: 'stick' },
      { ...EMBER, count: [5, 9], spawnHeight: [0.2, 1.2], spawnRadius: 0.4 },
      { debris: 'ash', count: [3, 6], strength: 2 },
      { decal: 'burn', chance: 0.8, size: 1.6 },
    ],
  },

  // ------------------------------------------------------------------ loot / holy / heal
  gold: {
    layers: [
      { count: [8, 12], speed: [1, 3], dir: 'up', spread: 0.8, gravity: 3, drag: 1.5, life: [0.45, 0.95], size: [0.42, 0.1],
        colors: [0xffe08a, 0xfff2c0], end: 0xb07a10, alpha: 1, intensity: 2.2, blend: 'add', shape: 'star', spin: 2, fadeIn: 0.1, spawnRadius: 0.4 },
      { count: [14, 22], speed: [1.5, 4.5], dir: 'up', spread: 0.8, gravity: 9, drag: 1, life: [0.45, 0.9], size: [0.1, 0.04],
        colors: [0xffe08a, 0xffc94a, 0xfff2c0], end: 0xb07a10, alpha: 1, intensity: 2.2, blend: 'add', hardness: 2.5, flicker: 0.6, floor: 'bounce' },
    ],
  },
  heal: {
    layers: [
      { count: [18, 26], speed: [0.4, 1.0], dir: 'up', spread: 0.3, gravity: -2.2, drag: 1, life: [0.7, 1.3], size: [0.22, 0.06],
        colors: [0x9affa0, 0x4ae06a, 0xe0ffd0], end: 0x0a6020, alpha: 1, intensity: 2.1, blend: 'add', spawnRadius: 0.6,
        orbit: [1.2, 2.2], hardness: 2, spawnHeight: [0, 0.8] },
      { count: [3, 5], speed: [0.3, 0.8], dir: 'up', spread: 0.4, gravity: -1.5, drag: 1, life: [0.6, 1.0], size: [0.34, 0.1],
        colors: [0xc8ffc8, 0x8aff9a], end: 0x2a8a3a, alpha: 1, intensity: 2.4, blend: 'add', shape: 'star', spin: 1, spawnRadius: 0.5, spawnHeight: [0.4, 1.4] },
      { ring: { color: 0x6aff8a, radius: 1.4, dur: 0.5, intensity: 1.1, thickness: 0.25 } },
    ],
    light: { color: 0x6aff8a, intensity: 8, ttl: 0.4, distance: 6 },
  },
  levelup: {
    layers: [
      { count: [40, 56], speed: [0.2, 0.6], dir: 'ring', ringRadius: 0.9, up: 1, gravity: -6, drag: 0.8, life: [0.9, 1.6], size: [0.22, 0.05],
        colors: [0xfff0b0, 0xffd36b, 0xffe8a0], end: 0xff9a2a, alpha: 1, intensity: 2.4, blend: 'add', hardness: 2, orbit: [1, 2], spawnHeight: [0, 0.5] },
      { count: [10, 14], speed: [1, 3], dir: 'up', spread: 0.5, gravity: -2, drag: 1, life: [0.8, 1.4], size: [0.4, 0.1],
        colors: [0xfff4c8, 0xffe08a], end: 0xffb040, alpha: 1, intensity: 2.2, blend: 'add', shape: 'star', spin: 1.5, spawnRadius: 0.8, spawnHeight: [0.5, 2.5] },
      { column: { color: 0xffb84a, height: 16, dur: 1.5, width: 1.6, intensity: 0.75 } },
      { ring: { color: 0xffc35a, radius: 4, dur: 0.8, thickness: 0.18, intensity: 1.6 } },
    ],
    light: { color: 0xffd080, intensity: 26, ttl: 1.2, distance: 12 },
  },
  holy: {
    layers: [
      { count: [10, 16], speed: [3, 7], dir: 'up', spread: 0.6, gravity: -1, drag: 2, life: [0.3, 0.6], size: [0.14, 0.05],
        colors: [0xfff4c8, 0xffe08a], end: 0xffb040, alpha: 1, intensity: 3, blend: 'add', stretch: 0.08, shape: 'spark' },
      { count: [12, 18], speed: [0.6, 2], dir: 'up', spread: 0.8, gravity: -1.5, drag: 1.2, life: [0.6, 1.1], size: [0.18, 0.04],
        colors: [0xfff4c8, 0xffe08a, 0xffffff], end: 0xffb040, alpha: 1, intensity: 3.5, blend: 'add', hardness: 2, spawnRadius: 0.5 },
      { count: [3, 5], speed: [0.5, 1.5], dir: 'up', gravity: -1, drag: 2, life: [0.4, 0.7], size: [0.5, 0.1],
        colors: [0xffffff, 0xfff0c0], end: 0xffc060, alpha: 1, intensity: 3, blend: 'add', shape: 'star', spin: 1, spawnHeight: [0.5, 1.5] },
      { ring: { color: 0xffe0a0, radius: 2.2, dur: 0.45, intensity: 1.3 } },
    ],
    light: { color: 0xffe0a0, intensity: 16, ttl: 0.4, distance: 9 },
  },

  // ------------------------------------------------------------------ water / portal
  water: {
    layers: [
      { count: [18, 26], speed: [2, 5.5], dir: 'cone', spread: 0.8, gravity: 14, drag: 0.8, life: [0.4, 0.8], size: [0.17, 0.1],
        colors: [0xc8e0ec, 0x9ab8c8, 0xe8f4fc], end: 0x5a7888, alpha: 0.9, blend: 'alpha', shape: 'drop', stretch: 0.03, floor: 'stick' },
      { count: [3, 5], speed: [0.4, 1.2], dir: 'up', spread: 0.8, gravity: -0.2, drag: 2.5, life: [0.4, 0.8], size: [0.4, 1.1],
        colors: [0xc8dce8, 0xa8c0d0], end: 0x7890a0, alpha: 0.3, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.1 },
      { ring: { color: 0x9ab8d0, radius: 1.5, dur: 0.6, thickness: 0.12, intensity: 0.7 } },
    ],
  },
  portal: {
    layers: [
      { count: [24, 34], speed: [0, 0.3], dir: 'ring', ringRadius: 1.4, up: 0.3, gravity: -1.2, drag: 0.5, life: [0.8, 1.4], size: [0.17, 0.04],
        colors: [0x7aa8ff, 0xa080ff, 0xd8e4ff], end: 0x3020a0, alpha: 1, intensity: 3, blend: 'add', hardness: 2, orbit: [3.5, 5.5], pull: 1.0, spawnHeight: [0.1, 1.8] },
      { count: [8, 12], speed: [0, 0.2], dir: 'ring', ringRadius: 1.1, gravity: -0.8, drag: 0.5, life: [0.6, 1.0], size: [0.3, 0.06],
        colors: [0x9a8aff, 0x6a8aff], end: 0x2a1a80, alpha: 1, intensity: 2.2, blend: 'add', shape: 'wisp', stretch: 0.1, orbit: [4, 6], pull: 0.6, spawnHeight: [0.2, 1.6] },
      { count: [1, 1], speed: [0, 0], life: [0.15, 0.2], size: [2.2, 1.0], colors: [0xb0c0ff], end: 0x5060ff, intensity: 2, blend: 'add', hardness: 1, fadeIn: 0, y: 1 },
    ],
    light: { color: 0x8aa0ff, intensity: 22, ttl: 0.6, distance: 8 },
  },
  portal_swirl: {   // continuous emitter for open portals: motes orbiting inward and rising
    count: [1, 1], speed: [0, 0.2], dir: 'ring', ringRadius: 1.2, up: 0.4, gravity: -1.4, drag: 0.5, life: [0.9, 1.5], size: [0.16, 0.04],
    colors: [0x7aa8ff, 0xa080ff, 0xd8e4ff], end: 0x3020a0, alpha: 1, intensity: 2.6, blend: 'add', hardness: 2, orbit: [3, 5], pull: 0.7, spawnHeight: [0.1, 2.0],
  },
  click: {
    count: [5, 8], speed: [0.8, 1.8], dir: 'flat', gravity: 0, drag: 4, life: [0.2, 0.35],
    size: [0.12, 0.02], colors: [0xffc070, 0xffe0a0], end: 0xff7020, alpha: 0.9, intensity: 2.5, blend: 'add', hardness: 2,
  },

  // ------------------------------------------------------------------ helpers (emitters, statuses, patches, beams)
  status_burn: {
    count: [1, 2], speed: [0.4, 1.2], dir: 'up', spread: 0.3, gravity: -3.5, drag: 2, life: [0.35, 0.6], size: [0.55, 0.16], spawnHeight: [0, 0.9],
    colors: [0xff6a1a, 0xff4a10, 0xff8a2a], end: 0x7a1004, alpha: 0.95, intensity: 1.0, blend: 'add', shape: 'flame', rotate: false, fadeIn: 0.15, fadeOut: 1.6,
  },
  patch_flame: {
    count: [1, 2], speed: [0.3, 1.0], dir: 'up', spread: 0.2, gravity: -3, drag: 2, life: [0.35, 0.7], size: [0.5, 0.16],
    colors: [0xff6a1a, 0xff4a10, 0xff8a2a], end: 0x7a1004, alpha: 0.9, intensity: 0.9, blend: 'add', shape: 'flame', rotate: false, fadeIn: 0.15, fadeOut: 1.5,
  },
  lava_bubble: {
    count: [1, 1], speed: [0.2, 0.6], dir: 'up', gravity: 0, drag: 2, life: [0.4, 0.8], size: [0.16, 0.3],
    colors: [0xffb040, 0xff8020], end: 0xff4010, alpha: 1, intensity: 3.5, blend: 'add', shape: 'ring', fadeIn: 0.3, fadeOut: 8,
  },
  poison_bubble: {
    count: [1, 1], speed: [0.1, 0.4], dir: 'up', gravity: -0.3, drag: 2, life: [0.5, 1.0], size: [0.1, 0.2],
    colors: [0x6a8a30, 0x5a7a28], end: 0x3a5414, alpha: 0.8, intensity: 0.7, blend: 'add', shape: 'ring', fadeIn: 0.35, fadeOut: 10,   // murky bile bubbles, not white rings
  },
  poison_mist: {
    count: [1, 1], speed: [0.1, 0.4], dir: 'flat', gravity: -0.15, drag: 1, life: [1.2, 2.0], size: [0.7, 1.6],
    colors: [0x3e5a1c, 0x485f22], end: 0x1a2a08, alpha: 0.24, blend: 'alpha', shape: 'smoke', grow: 0.6, fadeIn: 0.3, fadeOut: 1.5,
  },
  frost_mist: {
    count: [1, 1], speed: [0.1, 0.4], dir: 'flat', gravity: 0.05, drag: 1, life: [1.0, 1.8], size: [0.6, 1.4],
    colors: [0xd8ecff, 0xb8d8f0], end: 0x9ab8d8, alpha: 0.26, blend: 'alpha', shape: 'smoke', grow: 0.6, fadeIn: 0.3, fadeOut: 1.5,
  },
  frost_sparkle: {
    count: [1, 1], speed: [0, 0.2], dir: 'up', gravity: 0, drag: 2, life: [0.3, 0.6], size: [0.22, 0.04],
    colors: [0xffffff, 0xd8f4ff], end: 0x9fdcff, alpha: 1, intensity: 3, blend: 'add', shape: 'star', spin: 1, fadeIn: 0.3,
  },
  chill_mist: {
    count: [1, 1], speed: [0.1, 0.5], dir: 'down', spread: 1.2, gravity: 0.4, drag: 1.5, life: [0.6, 1.1], size: [0.4, 0.9], spawnHeight: [-0.4, 0.4],
    colors: [0xcfe8ff, 0xb0d4f4], end: 0x90b8e0, alpha: 0.45, blend: 'alpha', shape: 'smoke', grow: 0.6, fadeIn: 0.3,
  },
  shock_spark: {
    count: [1, 3], speed: [2, 5], dir: 'sphere', gravity: 2, drag: 5, life: [0.1, 0.22], size: [0.1, 0.03], spawnHeight: [-0.4, 0.5],
    colors: [0xe8f0ff, 0xfff6c0, 0xb0c8ff], end: 0x6a8aff, alpha: 1, intensity: 4, blend: 'add', shape: 'spark', stretch: 0.05,
  },
  weaken_wisp: {
    count: [1, 1], speed: [0.2, 0.6], dir: 'down', spread: 1.0, gravity: 0.6, drag: 1.2, life: [0.6, 1.1], size: [0.3, 0.06], spawnHeight: [-0.3, 0.3],
    colors: [0x9a50d0, 0x6a2a9a, 0xc080ff], end: 0x2a0a40, alpha: 1, intensity: 2, blend: 'add', shape: 'wisp', stretch: 0.12, orbit: [0.6, 1.4],
  },
  poison_drip: {
    count: [1, 1], speed: [0.2, 0.6], dir: 'up', spread: 0.6, gravity: -0.6, drag: 1.5, life: [0.5, 0.9], size: [0.12, 0.22], spawnHeight: [-0.4, 0.5],
    colors: [0xa8e050, 0x7ac030], end: 0x4a8a10, alpha: 1, intensity: 1.8, blend: 'add', shape: 'ring', fadeIn: 0.3, fadeOut: 8,
  },
  beam_ember: {
    count: [1, 1], speed: [0.8, 2.2], dir: 'up', spread: 0.25, gravity: -1.2, drag: 0.3, life: [1.2, 2.4], size: [0.08, 0.025],
    colors: [0xffb050, 0xff8a2a, 0xffd080], end: 0xff3000, alpha: 1, intensity: 6, blend: 'add', hardness: 2.5, flicker: 0.5, orbit: [0.4, 1.2], spawnRadius: 0.5,
  },
  beam_sparkle: {
    count: [1, 1], speed: [0.2, 1.2], dir: 'up', spread: 0.4, gravity: -0.4, drag: 0.8, life: [0.6, 1.2], size: [0.26, 0.05],
    colors: [0xfff0b0, 0xffe08a, 0xffffff], end: 0xd9a040, alpha: 1, intensity: 3.5, blend: 'add', shape: 'star', spin: 1.5, spawnRadius: 0.55, spawnHeight: [0.1, 2.6], fadeIn: 0.25,
  },
  glint: {
    count: [1, 1], speed: [0, 0], life: [0.4, 0.6], size: [0.75, 0.12], colors: [0xc8d8ff], end: 0x6f8dff, alpha: 1, intensity: 3,
    blend: 'add', shape: 'star', spin: 1.2, fadeIn: 0.35, spawnHeight: [0.25, 0.45], spawnRadius: 0.15,
  },
  shock_dust: {
    count: [12, 16], speed: [3, 6], dir: 'ring', ringRadius: 0.6, up: 0.25, gravity: -0.3, drag: 3, life: [0.45, 0.85], size: [0.5, 1.4],
    colors: [0x7a7266, 0x6c655a, 0x847b6e], end: 0x4e4a43, alpha: 0.34, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.08, spawnHeight: [0.05, 0.3],
  },
  slash_spark: {
    count: [4, 8], speed: [3, 7], dir: 'hemi', gravity: 12, drag: 2, life: [0.15, 0.35], size: [0.07, 0.03],
    colors: [0xfff0d0, 0xffd080], end: 0xff7020, alpha: 1, intensity: 5, blend: 'add', shape: 'spark', stretch: 0.06, floor: 'bounce',
  },
};
