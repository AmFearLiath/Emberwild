// Rift layout generator (Brief #91, DESIGN §3 "Rift"): seeded rooms-and-corridors on a 2 m grid (the catacomb kit's
// grid). Pure data — no Three.js — so it is cheap, deterministic (Brief #10: same seed → same rift) and testable.
//
//   generateRiftLayout(rng, {rooms, size}) → {W, H, cell, minX, minZ, grid (Uint8Array, 1 = floor), rooms: [{i0, j0, w, h,
//     cx, cz, x, z, depth, kind}], start, end, cellToWorld(i, j), floorCells: [[i, j]...]}
//
// Rooms are chained outward from the start room (each new room hangs off a recent one, so the rift reads as a winding
// path with a few side branches); corridors are 2 cells (4 m) wide L-shapes between room centres. The last / deepest
// room is the largest ("the heart") — where packs are densest.

/** @param {import('../core/rng.js').Rng} rng */
export function generateRiftLayout(rng, opts = {}) {
  const W = opts.size || 46, H = W, cell = 2;
  const want = opts.rooms || rng.int(10, 13);
  const grid = new Uint8Array(W * H);
  const rooms = [];
  const minX = -W * cell / 2, minZ = -H * cell / 2;
  const inside = (i, j) => i >= 1 && j >= 1 && i < W - 1 && j < H - 1;
  const overlaps = (r, m) => rooms.some((o) => r.i0 - m < o.i0 + o.w && r.i0 + r.w + m > o.i0 && r.j0 - m < o.j0 + o.h && r.j0 + r.h + m > o.j0);
  const carve = (i0, j0, w, h) => {
    for (let j = j0; j < j0 + h; j++) for (let i = i0; i < i0 + w; i++) if (inside(i, j)) grid[j * W + i] = 1;
  };
  const center = (r) => ({ i: r.i0 + (r.w >> 1), j: r.j0 + (r.h >> 1) });
  // start room near the south-east (the camera side), so the rift unrolls "up" the screen
  const s0 = { i0: Math.floor(W * 0.55) + rng.int(-3, 3), j0: Math.floor(H * 0.62) + rng.int(-3, 3), w: 6, h: 6, depth: 0, kind: 'start' };
  rooms.push(s0);
  carve(s0.i0, s0.j0, s0.w, s0.h);
  const corridors = [];
  let tries = 0;
  while (rooms.length < want && tries++ < 600) {
    // prefer extending the newest rooms (a winding main path), sometimes branch off an older one
    const k = rng.chance(0.7) ? rooms.length - 1 - rng.int(0, Math.min(1, rooms.length - 1)) : rng.int(0, rooms.length - 1);
    const parent = rooms[k];
    const last = rooms.length === want - 1;
    const w = last ? rng.int(9, 11) : rng.int(5, 9), h = last ? rng.int(9, 11) : rng.int(5, 9);
    const dir = rng.int(0, 3); // 0 N (−z), 1 E, 2 S, 3 W
    // the main path drifts north / west (away from the camera side): south and east steps are rarer
    if ((dir === 2 || dir === 1) && rng.chance(0.45)) continue;
    const gap = rng.int(3, 6);
    let i0, j0;
    if (dir === 0) { j0 = parent.j0 - gap - h; i0 = parent.i0 + rng.int(-Math.floor(w / 2), parent.w - Math.ceil(w / 2)); }
    else if (dir === 2) { j0 = parent.j0 + parent.h + gap; i0 = parent.i0 + rng.int(-Math.floor(w / 2), parent.w - Math.ceil(w / 2)); }
    else if (dir === 1) { i0 = parent.i0 + parent.w + gap; j0 = parent.j0 + rng.int(-Math.floor(h / 2), parent.h - Math.ceil(h / 2)); }
    else { i0 = parent.i0 - gap - w; j0 = parent.j0 + rng.int(-Math.floor(h / 2), parent.h - Math.ceil(h / 2)); }
    const r = { i0, j0, w, h, depth: parent.depth + 1, kind: last ? 'heart' : 'room', parent: k };
    if (i0 < 2 || j0 < 2 || i0 + w > W - 2 || j0 + h > H - 2) continue;
    if (overlaps(r, 2)) continue;
    rooms.push(r);
    carve(i0, j0, w, h);
    // L corridor (2 cells wide) between the centres: along the gap axis first, then across
    const a = center(parent), b = center(r);
    const horizFirst = dir === 1 || dir === 3;
    const seg = (i1, j1, i2, j2) => {
      const ia = Math.min(i1, i2), ib = Math.max(i1, i2), ja = Math.min(j1, j2), jb = Math.max(j1, j2);
      carve(ia, ja, ib - ia + 2, jb - ja + 2);
      corridors.push({ i0: ia, j0: ja, w: ib - ia + 2, h: jb - ja + 2 });
    };
    if (horizFirst) { seg(a.i, a.j, b.i, a.j); seg(b.i, a.j, b.i, b.j); }
    else { seg(a.i, a.j, a.i, b.j); seg(a.i, b.j, b.i, b.j); }
  }
  const cellToWorld = (i, j) => ({ x: minX + i * cell + cell / 2, z: minZ + j * cell + cell / 2 });
  for (const r of rooms) {
    const c = cellToWorld(r.i0 + r.w / 2 - 0.5, r.j0 + r.h / 2 - 0.5);
    r.x = c.x; r.z = c.z; r.cx = r.i0 + r.w / 2; r.cz = r.j0 + r.h / 2;
    r.minX = minX + r.i0 * cell; r.maxX = r.minX + r.w * cell; r.minZ = minZ + r.j0 * cell; r.maxZ = r.minZ + r.h * cell;
  }
  // the deepest room is the heart even when the planned last room did not fit
  let end = rooms[rooms.length - 1];
  for (const r of rooms) if (r.depth > end.depth) end = r;
  if (end.kind !== 'heart') end.kind = 'heart';
  const floorCells = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (grid[j * W + i]) floorCells.push([i, j]);
  const isFloor = (i, j) => i >= 0 && j >= 0 && i < W && j < H && grid[j * W + i] === 1;
  return { W, H, cell, minX, minZ, maxX: -minX, maxZ: -minZ, grid, rooms, corridors, start: rooms[0], end, cellToWorld, isFloor, floorCells };
}

/** Tilesets: which kit pieces dress the rift (one is picked per run). */
export const RIFT_TILESETS = {
  crypt: {
    name: 'Drowned Crypt', floors: ['cat_floor_a', 'cat_floor_b', 'cat_floor_c'], walls: ['cat_wall_straight', 'cat_wall_straight', 'cat_niche_candles', 'bone_wall'],
    low: 'cat_wall_low', post: 'cat_wall_corner', lowPost: 'cat_wall_low_corner', wallTint: 0.62, floorTint: 0.7,
    props: ['sarcophagus_a', 'sarcophagus_b', 'coffin_open', 'cat_debris_a', 'cat_debris_b', 'cat_statue_weeping', 'cat_chain_hanging'],
    pillar: 'cat_pillar', fog: 0x1a1426, crystal: 0x9a6bff,
  },
  ossuary: {
    name: 'Bone Choir', floors: ['cat_floor_c', 'cat_floor_b'], walls: ['bone_wall', 'bone_wall', 'cat_wall_straight'],
    low: 'cat_wall_low', post: 'cat_wall_corner', lowPost: 'cat_wall_low_corner', wallTint: 0.7, floorTint: 0.62,
    props: ['skull_pile', 'coffin_open', 'cat_debris_a', 'bone_cage_hanging', 'cat_debris_b'],
    pillar: 'cat_pillar', fog: 0x1c1420, crystal: 0xc070ff,
  },
  abyss: {
    name: 'Obsidian Abyss', floors: ['hollow_floor_a', 'hollow_floor_a', 'hollow_floor_b'], walls: ['cat_wall_straight'],
    low: 'cat_wall_low', post: 'cat_wall_corner', lowPost: 'cat_wall_low_corner', wallTint: 0.3, floorTint: 0.85,
    props: ['obsidian_spike_a', 'obsidian_spike_b', 'stalagmite_b', 'slag_pile', 'skull_pile', 'chain_brazier'],
    pillar: 'demon_pillar', fog: 0x140f1e, crystal: 0x7f5cff,
  },
};
