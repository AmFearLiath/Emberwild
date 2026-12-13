// Grey Fields × environment kits: maps the procedural prop kinds that greyfields.js places onto the modelled
// pieces of env_fields.glb / env_props.glb / env_town.glb (PropKit.placePiece → instanced per chunk, nav
// footprints from the node extras, flames/lights at the pieces' anchors), plus dressing that only exists with
// the kits (grass tufts, dead bushes, bones, hay bales, signposts, wayside shrines, field walls). A kind is only swapped when
// every piece it needs is present; otherwise the procedural builder in props.js stays in charge (fallback).
// Everything is driven by the per-placement forked RNG, so the same seed builds the identical area.

const TAU = Math.PI * 2;
export const ENV_KITS = ['assets/models/env_fields.glb', 'assets/models/env_props.glb', 'assets/models/env_town.glb'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// amber fire (the old 0xff8a3a / 0xff7f30 went magenta-red through ACES + the cold grade)
const TORCH_COLOR = 0xffb257;
const BRAZIER_COLOR = 0xffaa50;
const W = (rng, list) => rng.weighted(list, (e) => e[1])[0];

/** Kit-author light extras → LightPool source (their scale: intensity ×14, distance ×1.4). */
function kitLight(rec, L, over = {}) {
  const p = rec.toWorld(L.p[0], L.p[2]);
  const col = typeof L.color === 'string' ? parseInt(L.color.replace('#', ''), 16) : L.color;
  return { x: p.x, y: L.p[1] * rec.sy, z: p.z, color: col, intensity: L.intensity * 14, distance: L.distance * 1.4, flicker: L.flicker ?? 0.1, ...over };
}

/**
 * Register kit.swaps for every procedural kind used by the Grey Fields layout.
 * @param {import('../props.js').PropKit} kit
 * @param {import('../props.js').EnvLibrary} lib
 */
export function installGreyfieldsSwaps(kit, lib) {
  const P = (id) => lib.piece(id);
  const put = (id, x, z, o) => kit.placePiece(P(id), x, z, o);
  // field stones and crags read too pale against the moonlit ash: pull them toward the ground's value
  lib.tint(['rock_a', 'rock_b', 'rock_c', 'rock_d', 'rock_e', 'cliff_rock_a', 'cliff_rock_b'], 0.6);
  // pale ruin masonry blew out under the moon: pull the farm ruins toward the field stone value too
  lib.tint(['farmhouse_ruin_a'], 0.62);
  lib.tint(['ruin_wall_a', 'ruin_wall_b', 'ruin_corner'], 0.72);
  // anything tall enough to hide the hero dissolves around him when it blocks the camera (render/occlusion.js)
  lib.cutout(['chapel_nave', 'chapel_tower', 'chapel_apse', 'mausoleum', 'crypt_entrance', 'farmhouse_ruin_a', 'farmhouse_ruin_b',
    'farmhouse_ruin_c', 'tree_dead_a', 'tree_dead_b', 'tree_dead_c', 'tree_dead_d', 'tree_dead_e', 'tree_dead_f', 'cliff_rock_a',
    'cliff_rock_b', 'rock_d', 'rock_e', 'haystack', 'thorn_wall', 'ruin_wall_a', 'ruin_wall_b', 'ruin_corner', 'graveyard_wall',
    'graveyard_gate', 'well_ruined', 'town_gate', 'palisade_straight', 'palisade_corner', 'wayside_shrine', 'banner_pole']);
  // the grave mound had no footprint: the hero walked over the grave and through its spade
  const mound = lib.piece('grave_mound');
  if (mound && !mound.colliders.length) mound.colliders.push({ type: 'box', x: 0, z: 0, hw: 0.95, hd: 0.5, rot: 0 });
  const reg = (kind, ids, fn) => { if (ids.every((id) => lib.has(id))) kit.swaps[kind] = fn; };
  /** Tile a piece that is `seg` metres long along local X over a line of length len (centre x, z, yaw rot). */
  const tile = (id, seg, x, z, len, rot, o = {}) => {
    const n = Math.max(1, Math.round(len / seg)), step = len / n, c = Math.cos(rot), s = Math.sin(rot);
    let first = null;
    for (let i = 0; i < n; i++) {
      if (o.gaps && o.rng.chance(o.gaps)) continue;
      const lx = -len / 2 + step * (i + 0.5);
      const r = put(typeof id === 'function' ? id(i) : id, x + lx * c, z - lx * s, { rot: rot + (o.flip && i % 2 ? Math.PI : 0), sx: step / seg, kind: o.kind });
      first = first || r;
    }
    return first;
  };

  // ---------------------------------------------------------------- nature
  const TREES = [['tree_dead_a', 3], ['tree_dead_b', 3], ['tree_dead_c', 2], ['tree_dead_d', 3], ['tree_dead_e', 1]];
  reg('deadTree', [...TREES.map((t) => t[0]), 'tree_dead_f'], (rng, x, z, o) => {
    const id = o.gibbet ? 'tree_dead_f' : W(rng, TREES);
    const p = P(id);
    const s = o.height ? clamp(o.height / p.size[1], 0.8, 1.35) : rng.range(0.85, 1.2);
    return put(id, x, z, { rot: o.rot ?? rng.range(0, TAU), scale: s, kind: 'deadTree' });
  });
  reg('stump', ['stump_a', 'stump_b'], (rng, x, z, o) => put(rng.pick(['stump_a', 'stump_b']), x, z, { rot: o.rot ?? rng.range(0, TAU), scale: rng.range(0.9, 1.15), kind: 'stump' }));
  reg('log', ['log_fallen'], (rng, x, z, o) => put('log_fallen', x, z, { rot: o.rot ?? 0, sx: clamp((o.length ?? 4.6) / 4.6, 0.7, 1.2), scale: rng.range(0.9, 1.05), kind: 'log' }));
  reg('rock', ['rock_a', 'rock_b', 'rock_c', 'rock_d', 'rock_e'], (rng, x, z, o) => {
    const sz = o.size ?? rng.range(0.5, 1.6);
    const rot = o.rot ?? rng.range(0, TAU), collide = sz > 0.55;
    if (sz <= 0.6) return put(rng.chance(0.75) ? 'rock_a' : 'rock_c', x, z, { rot, scale: sz * 1.9, collide, kind: 'rock' });
    if (sz <= 1.2) {
      const id = W(rng, [['rock_b', 6], ['rock_c', 2.5], ['rock_d', 1.5]]);
      return put(id, x, z, { rot, scale: id === 'rock_d' ? clamp(sz, 0.7, 1.1) : sz / 0.75, collide, kind: 'rock' });
    }
    const id = W(rng, [['rock_e', 5], ['rock_b', 3], ['rock_d', 2]]);
    const s = id === 'rock_e' ? sz / 1.3 : id === 'rock_b' ? Math.min(2.4, sz / 0.75) : clamp(sz * 0.7, 0.9, 1.4);
    return put(id, x, z, { rot, scale: s, collide, kind: 'rock' });
  });
  reg('cliff', ['cliff_rock_a', 'cliff_rock_b'], (rng, x, z, o) => {
    const id = rng.chance(0.7) ? 'cliff_rock_b' : 'cliff_rock_a', sz = P(id).size;
    const w = o.width ?? rng.range(8, 14), h = o.height ?? rng.range(7, 15), d = o.depth ?? rng.range(6, 10);
    return put(id, x, z, { rot: o.rot ?? 0, sx: w / sz[0], sy: clamp(h / sz[1] * 0.8, 1, 1.6), sz: d / sz[2], noCollide: o.noCollide, kind: 'cliff' });
  });
  reg('thorns', ['thorn_wall', 'bush_dead_a'], (rng, x, z, o) => {
    const s = o.size ?? rng.range(1, 1.8), rot = o.rot ?? rng.range(0, TAU);
    if (rng.chance(0.3)) return put('bush_dead_a', x, z, { rot, scale: s * 1.1, kind: 'thorns' });
    return put('thorn_wall', x, z, { rot, sx: clamp(s * 0.55, 0.5, 1.1), scale: clamp(s * 0.7, 0.75, 1.15), kind: 'thorns' });
  });
  reg('haystack', ['haystack'], (rng, x, z, o) => put('haystack', x, z, { rot: o.rot ?? rng.range(0, TAU), scale: (o.size ?? 1.1) * 0.78, kind: 'haystack' }));

  // ---------------------------------------------------------------- graveyard
  const GRAVE = {
    slab: [['gravestone_a', 6], ['gravestone_e', 3], ['grave_mound', 1]],
    cross: [['gravestone_b', 4], ['grave_cross_a', 3], ['grave_cross_b', 3]],
    obelisk: [['gravestone_c', 1]],
    broken: [['gravestone_d', 6], ['gravestone_f', 3]],
  };
  reg('gravestone', Object.values(GRAVE).flat().map((g) => g[0]), (rng, x, z, o) => {
    const type = o.type ?? rng.pick(['slab', 'slab', 'cross', 'obelisk', 'broken', 'slab']);
    return put(W(rng, GRAVE[type] || GRAVE.slab), x, z, { rot: (o.rot ?? 0) + rng.range(-0.08, 0.08), scale: rng.range(0.92, 1.08), kind: 'gravestone' });
  });
  // graveyard walls (the only ruinWall use): 2 m stone segments with posts
  reg('ruinWall', ['graveyard_wall'], (rng, x, z, o) => tile('graveyard_wall', 2, x, z, o.length ?? 6, o.rot ?? 0, { kind: 'ruinWall' }));
  reg('mausoleum', ['mausoleum'], (rng, x, z, o) => {
    const rec = put('mausoleum', x, z, { rot: o.rot ?? 0, scale: (o.width ?? 4.6) / 4.6, kind: 'mausoleum' });
    for (const L of P('mausoleum').lights) kit.addLight(kitLight(rec, L, { castShadow: false }));
    return rec;
  });

  // ---------------------------------------------------------------- farms
  reg('fence', ['fence_field_broken'], (rng, x, z, o) => tile('fence_field_broken', 4, x, z, o.length ?? 6, o.rot ?? 0, { kind: 'fence', rng, gaps: o.broken ? Math.min(0.35, o.broken * 0.4) : 0.06, flip: true }));
  reg('cart', ['cart_broken'], (rng, x, z, o) => put('cart_broken', x, z, { rot: o.rot ?? 0, kind: 'cart' }));
  reg('well', ['well_ruined'], (rng, x, z, o) => put('well_ruined', x, z, { rot: o.rot ?? rng.range(0, TAU), kind: 'well' }));
  reg('scarecrow', ['scarecrow'], (rng, x, z, o) => put('scarecrow', x, z, { rot: o.rot ?? 0, kind: 'scarecrow' }));
  reg('houseRuin', ['farmhouse_ruin_a', 'farmhouse_ruin_b'], (rng, x, z, o) => {
    const id = o.piece || ((o.width ?? 9) >= 9 ? 'farmhouse_ruin_a' : 'farmhouse_ruin_b');
    const p = P(id), s = o.pieceScale ?? clamp((o.width ?? 9) / p.size[0], 0.75, 1.4);
    const rec = put(id, x, z, { rot: o.rot ?? 0, scale: s, kind: 'houseRuin' });
    const inside = rec.anchor('inside');
    rec.tags = { interior: { w: p.size[0] * s - 1.5, d: p.size[2] * s - 1.5 }, inside };
    // the burned farmhouse still smoulders: a dim ember glow over its coal bed
    const smoke = rec.anchor('smoke');
    if (smoke) kit.addLight({ x: smoke.x, y: 0.8, z: smoke.z, color: 0xff5a1a, intensity: 9, distance: 6, flicker: 0.25 });
    return rec;
  });
  reg('barn', ['farmhouse_ruin_c'], (rng, x, z, o) => put('farmhouse_ruin_c', x, z, { rot: o.rot ?? 0, scale: 1.15, kind: 'barn' }));

  // ---------------------------------------------------------------- lights: torches, braziers, banners
  reg('torch', ['torch_standing'], (rng, x, z, o) => {
    const s = 1.15, rec = put('torch_standing', x, z, { rot: o.rot ?? rng.range(0, TAU), scale: s, kind: 'torch' });
    const f = rec.anchor('flame');
    kit.addFlame({ x: f.x, y: f.y + 0.02, z: f.z, scale: 0.55 });
    // shadowNear: the torch's own flame cup must not throw a black disc under it (High: 3 shadow casters)
    kit.addLight({ x: f.x, y: f.y + 0.35, z: f.z, color: TORCH_COLOR, intensity: 34, distance: 11, flicker: 0.13, castShadow: true, shadowNear: 0.9 });
    return rec;
  });
  reg('brazier', ['brazier'], (rng, x, z, o) => {
    const s = (o.scale ?? 1) * 1.15, rec = put('brazier', x, z, { rot: o.rot ?? rng.range(0, TAU), scale: s, kind: 'brazier' });
    const f = rec.anchor('flame');
    kit.addFlame({ x: f.x, y: f.y - 0.05, z: f.z, scale: 0.95 * (o.scale ?? 1) });
    kit.addLight({ x: f.x, y: f.y + 0.9, z: f.z, color: BRAZIER_COLOR, intensity: 46, distance: 14, flicker: 0.1, castShadow: false });
    return rec;
  });
  reg('banner', ['banner_pole'], (rng, x, z, o) => put('banner_pole', x, z, { rot: o.rot ?? 0, scale: 0.85, kind: 'banner' }));

  // ---------------------------------------------------------------- landmarks
  // waypoint stone: its authored light sat 0.5 m from the pale stone face (a white-blue bloom blow-out that hid
  // the model) — hang it further out and softer, and give the runes a calmer glow than the shared kit palette
  const wp = lib.piece('waypoint_stone');
  if (wp) {
    let calm = null;
    for (const part of wp.parts) {
      if (!part.glow) continue;
      if (!calm) { calm = part.mat.clone(); calm.name = part.mat.name + '_waypoint'; calm.emissiveIntensity = Math.min(calm.emissiveIntensity, 1.5); }
      part.mat = calm;
    }
  }
  reg('waypointStone', ['waypoint_stone'], (rng, x, z, o) => {
    const rec = put('waypoint_stone', x, z, { rot: o.rot ?? 0, kind: 'waypointStone' });
    for (const L of P('waypoint_stone').lights) {
      kit.addLight(kitLight(rec, { ...L, p: [L.p[0], L.p[1] + 0.9, L.p[2] + 1.6] }, { intensity: L.intensity * 7.5, distance: L.distance * 1.5, flicker: 0.03 }));
    }
    return rec;
  });
  reg('cryptStairs', ['chapel_stairs_down'], (rng, x, z, o) => {
    const rec = put('chapel_stairs_down', x, z, { rot: o.rot ?? 0, kind: 'cryptStairs' });
    rec.tags = { entrance: rec.anchor('entry') };
    return rec;
  });
  reg('chapel', ['chapel_nave', 'chapel_tower', 'chapel_apse'], (rng, x, z, o) => {
    const rot = o.rot ?? 0;
    put('chapel_nave', x, z, { rot, kind: 'chapel' });
    put('chapel_apse', x, z, { rot, kind: 'chapel' });
    const rec = put('chapel_tower', x, z, { rot, kind: 'chapel' });
    const door = rec.anchor('door');
    rec.tags = { entrance: door, towerDoor: door };
    // warm lantern glow over the tower door: the one lit doorway in the fields
    kit.addLight({ x: door.x, y: 3.4, z: door.z + 0.4, color: 0xffa860, intensity: 20, distance: 9, flicker: 0.08 });
    return rec;
  });
  // Emberwatch's north gatehouse + palisade seen from the fields (opening = the procedural gate span)
  reg('gate', ['town_gate', 'palisade_straight', 'palisade_corner'], (rng, x, z, o) => {
    const rot = o.rot ?? 0, half = (o.opening ?? 6) / 2 + 4.4, c = Math.cos(rot), s = Math.sin(rot);
    const rec = put('town_gate', x, z, { rot, kind: 'gate' });
    for (const side of [-1, 1]) {           // fill the procedural tower span beside the 8 m gatehouse
      const lx = side * (4 + (half - 4) / 2);
      put('palisade_straight', x + lx * c, z - lx * s, { rot, sx: (half - 4) / 4, kind: 'palisade' });
      put('palisade_corner', x + side * half * c, z - side * half * s, { rot: rng.range(0, TAU), kind: 'palisade' });
    }
    for (const a of ['torch_L', 'torch_R']) {
      const t = rec.anchor(a);
      if (!t) continue;
      kit.addFlame({ x: t.x, y: t.y + 0.25, z: t.z, scale: 0.5 });
      // hung ~1.4 m off the wall face (0.5 m blew the stone out to white)
      const off = rec.toWorld(a === 'torch_L' ? -2.8 : 2.8, 2.6);
      kit.addLight({ x: off.x, y: t.y + 0.5, z: off.z, color: TORCH_COLOR, intensity: 22, distance: 10, flicker: 0.13 });
    }
    return rec;
  });
  reg('palisade', ['palisade_straight', 'palisade_corner'], (rng, x, z, o) => {
    const len = o.length ?? 10, rot = o.rot ?? 0;
    const rec = tile('palisade_straight', 4, x, z, len, rot, { kind: 'palisade', flip: false });
    for (const side of [-1, 1]) put('palisade_corner', x + side * (len / 2) * Math.cos(rot), z - side * (len / 2) * Math.sin(rot), { rot: rng.range(0, TAU), kind: 'palisade' });
    return rec;
  });
}

/**
 * Kit-only dressing (deterministic): dead grass tufts and bushes, bone scatters, hay bales by the farms,
 * signposts at the road forks, candle-lit wayside shrines, crumbling field walls.
 * helpers: {free(x, z, r), offRoad(x, z, m), inside(x, z), splat, road: polyline, along(d) → {x, z, tx, tz}, roadLen}
 */
export function dressGreyfields(kit, lib, rng, h) {
  const has = (id) => lib.has(id);
  const put = (id, x, z, o = {}) => (has(id) ? kit.placePiece(lib.piece(id), x, z, o) : null);
  const R = rng.fork('dress');

  // grass tufts + low scrub on the grass patches (no collision), denser bushes in the groves
  for (let i = 0, tries = 0; i < 620 && tries < 6000; tries++) {
    const x = R.range(-116, 116), z = R.range(-126, 114);
    const s = h.splat.sample(x, z);
    if (s.road > 0.05 || s.grass < 0.3 || !h.inside(x, z, 3) || !h.free(x, z, 0.6)) continue;
    const id = R.chance(0.12) ? 'bush_dead_b' : R.chance(0.5) ? 'grass_tuft_a' : 'grass_tuft_b';
    put(id, x, z, { rot: R.range(0, TAU), scale: R.range(0.8, 1.3), kind: 'grass' });
    i++;
  }
  for (let i = 0, tries = 0; i < 110 && tries < 2500; tries++) {
    const x = R.range(-116, 116), z = R.range(-126, 114);
    if (!h.offRoad(x, z, 0.03) || !h.inside(x, z, 4) || !h.free(x, z, 1.2)) continue;
    put(R.chance(0.65) ? 'bush_dead_a' : 'bush_dead_b', x, z, { rot: R.range(0, TAU), scale: R.range(0.8, 1.35), kind: 'bush' });
    i++;
  }
  // old bones in the fields and around the graveyard
  for (let i = 0, tries = 0; i < 26 && tries < 800; tries++) {
    const x = R.range(-110, 110), z = R.range(-120, 105);
    if (!h.offRoad(x, z, 0.1) || !h.inside(x, z, 4) || !h.free(x, z, 1)) continue;
    put('bones_scatter', x, z, { rot: R.range(0, TAU), scale: R.range(0.85, 1.15), kind: 'bones' });
    i++;
  }
  // hay bales by the farms
  for (const [cx, cz, n] of [[78, 80, 5], [-73, 56, 4], [86, 34, 3], [-80, 14, 3]]) {
    for (let i = 0, tries = 0; i < n && tries < 40; tries++) {
      const x = cx + R.range(-6, 6), z = cz + R.range(-6, 6);
      if (!h.free(x, z, 1.1) || !h.offRoad(x, z, 0.05)) continue;
      put('hay_bale', x, z, { rot: R.range(0, TAU), kind: 'hayBale' });
      i++;
    }
  }
  // signposts at the forks, facing the road
  for (const [x, z, rot] of [[17.5, 59.5, -0.6], [-4.5, 30.5, 2.4], [-18.5, -37.5, 1.2]]) if (h.free(x, z, 0.5)) put('signpost', x, z, { rot, kind: 'signpost' });
  // candle-lit wayside shrines along the road
  if (has('wayside_shrine')) {
    const sh = lib.piece('wayside_shrine');
    for (const [x, z, rot] of [[8.5, 92.5, -1.7], [-11.5, 14.5, 1.4], [-24.5, -62, 1.6]]) {
      if (!h.free(x, z, 0.6)) continue;
      const rec = put('wayside_shrine', x, z, { rot, kind: 'shrine' });
      const l0 = kit.lights.length;
      for (const L of sh.lights) kit.addLight(kitLight(rec, L, { castShadow: false }));
      kit.claimLights(rec, l0);
    }
  }
  // crumbling field walls along the farm tracks
  for (const [x, z, rot, id] of [[40, 70, 0.1, 'ruin_wall_a'], [46, 58, -0.05, 'ruin_wall_b'], [-36, 40, 0.3, 'ruin_wall_a'], [-44, 26, 0.25, 'ruin_corner'], [30, 30, 1.2, 'ruin_wall_a']]) {
    if (h.free(x, z, 2.2) && h.offRoad(x, z, 0.05)) put(id, x, z, { rot, kind: 'ruinWall' });
  }
}
