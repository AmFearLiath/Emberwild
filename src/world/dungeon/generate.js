// Seeded rooms-and-corridors dungeon generator (Brief #10, #14; DESIGN §3 "Catacombs"). Pure data + a NavGrid: the
// same {seed, level, theme, size} always yields the identical layout (hash in `.hash`), so a good run can be replayed.
// Reused by the rift (theme 'rift') and usable for any 2 m-grid kit.
//
//   generateDungeon({seed, level, theme: 'catacombs' | 'hollow' | 'rift', size: 'small'|'medium'|'large', arena,
//                    secrets}) → {rooms, corridors, spawnZones, stairs, secrets, nav, grid, edges, water, arena, hash, …}
//
// Grid: square cells of CELL (2 m). Cell types (T): VOID, ROOM, CORR (corridor), SECRET (hidden side room behind a
// cracked wall), STAIRS (cells under a stairwell piece; blocked, no floor tile), ARENA (round boss chamber floor),
// AVOID (the arena block outside its circle — never carved). World: cell (i, j) spans x ∈ [ox + 2i, ox + 2i + 2],
// z ∈ [oz + 2j, oz + 2j + 2]; north = −Z (j = 0 is the north edge).
// Edges: every boundary between a floor cell and void (or a secret room and its host) gets a wall edge
// {i, j, dir, x, z, rot, kind: 'wall'|'low'|'cracked', inner: 'N'|'S'|'E'|'W' (side the floor is on)}; walls straddle
// the grid lines like the env kits' 2 m wall runs. The camera looks from +X/+Z, so edges whose floor lies on their −Z /
// −X side face the camera and are 'low'.
import { Rng, hashString } from '../../core/rng.js';
import { NavGrid } from '../nav.js';

export const CELL = 2;
export const T = { VOID: 0, ROOM: 1, CORR: 2, SECRET: 3, STAIRS: 4, ARENA: 5, AVOID: 6 };
const FLOOR = new Set([T.ROOM, T.CORR, T.SECRET, T.ARENA]);
// dir: 0 N (−Z), 1 E (+X), 2 S (+Z), 3 W (−X)
const DI = [0, 1, 0, -1], DJ = [-1, 0, 1, 0];
const DIRS = ['N', 'E', 'S', 'W'];

const SIZES = {
  small: { w: 40, h: 40, rooms: 6, minR: 5, maxR: 8 },
  medium: { w: 48, h: 48, rooms: 8, minR: 5, maxR: 9 },
  large: { w: 56, h: 56, rooms: 10, minR: 5, maxR: 10 },
};

export function generateDungeon(opts = {}) {
  const seed = String(opts.seed ?? '1337');
  const level = opts.level ?? 1;
  const theme = opts.theme || 'catacombs';
  const S = { ...(SIZES[opts.size] || SIZES.medium) };
  const withArena = !!opts.arena;
  const ARENA_CELLS = 22;                  // 44 m block for a r = 20 m round chamber (cistern kit: wall at r 20–20.8)
  if (withArena) { S.h += ARENA_CELLS + 2; S.w = Math.max(S.w, ARENA_CELLS + 16); }
  const rng = new Rng(`dungeon:${theme}:${seed}:${level}`);
  const W = S.w, H = S.h;
  const ox = -W * CELL / 2, oz = -H * CELL / 2;
  const grid = new Uint8Array(W * H);
  const roomOf = new Int16Array(W * H).fill(-1);
  const secretOf = new Int16Array(W * H).fill(-1);
  const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= H ? T.VOID : grid[j * W + i]);
  const set = (i, j, v) => { if (i >= 0 && j >= 0 && i < W && j < H) grid[j * W + i] = v; };
  const cx = (i) => ox + (i + 0.5) * CELL, cz = (j) => oz + (j + 0.5) * CELL;

  // ------------------------------------------------------------------ arena block (boss chamber at the north end)
  let arena = null;
  const rooms = [];
  const overlaps = (i0, j0, w, h, m) => {
    for (const r of rooms) if (i0 - m < r.i + r.w && i0 + w + m > r.i && j0 - m < r.j + r.h && j0 + h + m > r.j) return true;
    if (arena && i0 - m < arena.i + ARENA_CELLS && i0 + w + m > arena.i && j0 - m < arena.j + ARENA_CELLS && j0 + h + m > arena.j) return true;
    return false;
  };
  const addRoom = (i0, j0, w, h, kind = 'normal') => {
    const id = rooms.length;
    const r = { id, i: i0, j: j0, w, h, kind, x: ox + (i0 + w / 2) * CELL, z: oz + (j0 + h / 2) * CELL,
      minX: ox + i0 * CELL, minZ: oz + j0 * CELL, maxX: ox + (i0 + w) * CELL, maxZ: oz + (j0 + h) * CELL, links: [], depth: -1 };
    rooms.push(r);
    for (let j = j0; j < j0 + h; j++) for (let i = i0; i < i0 + w; i++) { set(i, j, T.ROOM); roomOf[j * W + i] = id; }
    return r;
  };
  if (withArena) {
    const ai = Math.floor((W - ARENA_CELLS) / 2), aj = 1;
    const acx = ox + (ai + ARENA_CELLS / 2) * CELL, acz = oz + (aj + ARENA_CELLS / 2) * CELL;
    arena = { i: ai, j: aj, x: acx, z: acz, r: 20, walk: 19.6 };
    for (let j = aj; j < aj + ARENA_CELLS; j++) for (let i = ai; i < ai + ARENA_CELLS; i++) {
      const d = Math.hypot(cx(i) - acx, cz(j) - acz);
      set(i, j, d <= 19.2 ? T.ARENA : T.AVOID);
    }
    // the entrance passage at the south point of the ring (1 row through the block margin) + the antechamber below
    const ci = ai + ARENA_CELLS / 2 - 1;
    set(ci, aj + ARENA_CELLS - 1, T.CORR); set(ci + 1, aj + ARENA_CELLS - 1, T.CORR);
    set(ci, aj + ARENA_CELLS - 2, T.ARENA); set(ci + 1, aj + ARENA_CELLS - 2, T.ARENA);
    const ante = addRoom(ci - 3, aj + ARENA_CELLS, 8, 6, 'antechamber');
    arena.entrance = { x: acx, z: acz + 20.6 };
    arena.antechamber = ante.id;
  }

  // ------------------------------------------------------------------ rooms
  const target = S.rooms;
  for (let t = 0; t < 900 && rooms.length < target + (withArena ? 1 : 0); t++) {
    const big = rng.chance(0.22);
    const w = big ? rng.int(S.maxR - 1, S.maxR + 2) : rng.int(S.minR, S.maxR);
    const h = big ? rng.int(S.maxR - 2, S.maxR + 1) : rng.int(S.minR, S.maxR);
    // with a boss chamber every other room lies below it, so no L-shaped corridor can cut through its ring
    const jMin = arena ? arena.j + ARENA_CELLS + 1 : 1;
    if (H - h - 2 < jMin) continue;
    const i0 = rng.int(1, W - w - 2), j0 = rng.int(jMin, H - h - 2);
    if (overlaps(i0, j0, w, h, 3)) continue;
    addRoom(i0, j0, w, h, big ? 'hall' : 'normal');
  }

  // ------------------------------------------------------------------ connections: MST (Prim) + a few loops
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
  const links = [];
  const inTree = new Set([0]);
  while (inTree.size < rooms.length) {
    let best = null, bd = Infinity;
    for (const a of inTree) for (const b of rooms) {
      if (inTree.has(b.id)) continue;
      const d = dist(rooms[a], b);
      if (d < bd) { bd = d; best = [a, b.id]; }
    }
    if (!best) break;
    inTree.add(best[1]); links.push(best);
  }
  const linked = (a, b) => links.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  let loops = 0;
  for (let a = 0; a < rooms.length && loops < 2; a++) for (let b = a + 1; b < rooms.length && loops < 2; b++) {
    if (linked(a, b) || dist(rooms[a], rooms[b]) > 46) continue;
    if (rooms[a].kind === 'antechamber' || rooms[b].kind === 'antechamber') continue;   // the boss approach stays a single way in
    if (rng.chance(0.3)) { links.push([a, b]); loops++; }
  }
  for (const [a, b] of links) { rooms[a].links.push(b); rooms[b].links.push(a); }

  // ------------------------------------------------------------------ corridors (2 cells wide, L-shaped)
  const corridors = [];
  const carve = (i, j, list) => {
    const v = at(i, j);
    if (v === T.VOID) { set(i, j, T.CORR); list.push([i, j]); }
  };
  for (const [a, b] of links) {
    const A = rooms[a], B = rooms[b];
    const ai = Math.floor(A.i + A.w / 2) - 1, aj = Math.floor(A.j + A.h / 2) - 1;
    const bi = Math.floor(B.i + B.w / 2) - 1, bj = Math.floor(B.j + B.h / 2) - 1;
    const cells = [];
    const hFirst = rng.chance(0.5);
    const hx = (j, i1, i2) => { for (let i = Math.min(i1, i2); i <= Math.max(i1, i2) + 1; i++) { carve(i, j, cells); carve(i, j + 1, cells); } };
    const vz = (i, j1, j2) => { for (let j = Math.min(j1, j2); j <= Math.max(j1, j2) + 1; j++) { carve(i, j, cells); carve(i + 1, j, cells); } };
    if (hFirst) { hx(aj, ai, bi); vz(bi, aj, bj); } else { vz(ai, aj, bj); hx(bj, ai, bi); }
    corridors.push({ a, b, cells });
  }

  // ------------------------------------------------------------------ main path: start (far end) → end (stairs / boss)
  const bfs = (from) => {
    const d = new Array(rooms.length).fill(-1); d[from] = 0;
    const q = [from];
    while (q.length) { const r = q.shift(); for (const n of rooms[r].links) if (d[n] < 0) { d[n] = d[r] + 1; q.push(n); } }
    return d;
  };
  let endId, startId;
  if (withArena) {
    endId = arena.antechamber;
    const d = bfs(endId);
    startId = rooms.reduce((best, r) => (d[r.id] > d[best] || (d[r.id] === d[best] && dist(r, rooms[endId]) > dist(rooms[best], rooms[endId])) ? r.id : best), endId === 0 ? 1 : 0);
  } else {
    // start = the southern-most room; end = the room farthest from it (graph hops, then distance)
    startId = rooms.reduce((best, r) => (r.z > rooms[best].z ? r.id : best), 0);
    const d = bfs(startId);
    endId = rooms.reduce((best, r) => (d[r.id] > d[best] || (d[r.id] === d[best] && dist(r, rooms[startId]) > dist(rooms[best], rooms[startId])) ? r.id : best), startId);
  }
  const depth = bfs(startId);
  for (const r of rooms) r.depth = depth[r.id];
  rooms[startId].kind = 'start';
  if (!withArena) rooms[endId].kind = 'end';
  // room themes (own RNG stream, so they never shift the layout): ossuary (bone walls), crypt (sarcophagus rows),
  // flooded (ankle-deep water over the floor), plain
  const tr = rng.fork('themes');
  for (const r of rooms) {
    if (r.kind === 'start' || r.kind === 'antechamber') { r.theme = 'plain'; continue; }
    const big = r.w >= 7 && r.h >= 7;
    r.theme = tr.weighted([['plain', 2.5], ['ossuary', 2.5], ['crypt', big ? 3 : 0], ['flooded', r.kind === 'end' ? 0 : 1.6]], (e) => e[1])[0];
  }

  // ------------------------------------------------------------------ stairs (inside the room, back to its north wall)
  const wallAbove = (i, j) => !FLOOR.has(at(i, j - 1)) && at(i, j - 1) !== T.STAIRS;
  const placeStairs = (room, kind) => {
    const cand = [];
    for (let i = room.i + 1; i < room.i + room.w - 1; i++) {
      const j = room.j;
      if (!wallAbove(i - 1, j) || !wallAbove(i, j) || !wallAbove(i + 1, j)) continue;
      if (at(i, j) !== T.ROOM || at(i, j + 1) !== T.ROOM || at(i - 1, j) !== T.ROOM || at(i + 1, j) !== T.ROOM) continue;
      if (at(i - 1, j + 1) !== T.ROOM || at(i + 1, j + 1) !== T.ROOM || !FLOOR.has(at(i, j + 2))) continue;
      cand.push(i);
    }
    if (!cand.length) return null;
    // prefer the middle of the wall
    const mid = room.i + room.w / 2 - 0.5;
    cand.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    const i = cand[Math.min(cand.length - 1, rng.int(0, Math.min(1, cand.length - 1)))];
    const j = room.j;
    set(i, j, T.STAIRS); set(i, j + 1, T.STAIRS);
    // pivot = centre of the 2 × 4 m footprint; open side (+Z) faces into the room; trigger / arrival in front of it
    const x = cx(i), z = oz + (j + 1) * CELL;
    // the trigger sits 0.75 m INSIDE the stairwell mouth (nav opened there below), so only a deliberate step into the
    // stairs changes level — a trigger in front of the opening caught heroes chasing monsters across it
    return { kind, i, j, room: room.id, x, z, rot: 0, trigger: { x, z: z + 1.25 }, arrive: { x, z: z + 4.6 } };
  };
  const stairs = { up: placeStairs(rooms[startId], 'up'), down: withArena ? null : placeStairs(rooms[endId], 'down') };
  // fallback: a room whose north wall had no free spot (rare) — try the other rooms along the path
  if (!stairs.up) for (const r of [...rooms].sort((a, b) => a.depth - b.depth)) { if (r.id !== endId && (stairs.up = placeStairs(r, 'up'))) break; }
  if (!withArena && !stairs.down) for (const r of [...rooms].sort((a, b) => b.depth - a.depth)) { if (r.id !== startId && r.id !== stairs.up?.room && (stairs.down = placeStairs(r, 'down'))) break; }

  // ------------------------------------------------------------------ hidden side rooms (cracked wall on a N / W wall)
  const secrets = [];
  const wantSecrets = opts.secrets ?? 2;
  const hosts = rng.shuffle(rooms.filter((r) => r.kind === 'normal' || r.kind === 'hall'));
  for (const host of hosts) {
    if (secrets.length >= wantSecrets) break;
    for (const side of rng.shuffle([0, 3])) {   // N or W: behind the tall walls, away from the camera
      const ok = trySecret(host, side);
      if (ok) { secrets.push(ok); break; }
    }
  }
  function trySecret(host, side) {
    const SW = 3, SH = 3;
    const spots = [];
    if (side === 0) for (let c = host.i + 1; c < host.i + host.w - 1; c++) spots.push({ c, i0: c - 1, j0: host.j - SH, hi: c, hj: host.j });
    else for (let c = host.j + 1; c < host.j + host.h - 1; c++) spots.push({ c, i0: host.i - SW, j0: c - 1, hi: host.i, hj: c });
    for (const s of rng.shuffle(spots)) {
      if (s.i0 < 1 || s.j0 < 1 || s.i0 + SW >= W - 1 || s.j0 + SH >= H - 1) continue;
      // the room + a 1-cell ring must be void (the host side touches the host room)
      let free = true;
      for (let j = s.j0 - 1; j <= s.j0 + SH && free; j++) for (let i = s.i0 - 1; i <= s.i0 + SW && free; i++) {
        const inside = i >= s.i0 && i < s.i0 + SW && j >= s.j0 && j < s.j0 + SH;
        const v = at(i, j);
        if (inside) { if (v !== T.VOID) free = false; continue; }
        const hostSide = side === 0 ? j === s.j0 + SH : i === s.i0 + SW;
        if (hostSide) { if (v !== T.VOID && roomOf[j * W + i] !== host.id) free = false; }
        else if (v !== T.VOID) free = false;
      }
      // the host cells along the shared wall must be plain room floor (no stairs, no corridor mouth)
      if (free) {
        if (side === 0) { for (let i = s.i0; i < s.i0 + SW; i++) if (at(i, host.j) !== T.ROOM) free = false; }
        else { for (let j = s.j0; j < s.j0 + SH; j++) if (at(host.i, j) !== T.ROOM) free = false; }
      }
      if (!free) continue;
      const id = secrets.length;
      for (let j = s.j0; j < s.j0 + SH; j++) for (let i = s.i0; i < s.i0 + SW; i++) { set(i, j, T.SECRET); secretOf[j * W + i] = id; }
      // the cracked edge: the host cell's side facing the secret room
      const dir = side === 0 ? 0 : 3;
      const ex = side === 0 ? cx(s.hi) : ox + s.hi * CELL;
      const ez = side === 0 ? oz + s.hj * CELL : cz(s.hj);
      return {
        id, host: host.id, i: s.i0, j: s.j0, w: SW, h: SH, x: ox + (s.i0 + SW / 2) * CELL, z: oz + (s.j0 + SH / 2) * CELL,
        wall: { i: s.hi, j: s.hj, dir, x: ex, z: ez, rot: side === 0 ? 0 : Math.PI / 2 },
      };
    }
    return null;
  }

  // ------------------------------------------------------------------ water: shallow pools in rooms, channels along walls
  const water = [];
  const waterAt = new Uint8Array(W * H);  // 1 pool (walkable), 2 channel (blocked)
  for (const r of rooms) {
    if (r.kind === 'start' || r.kind === 'antechamber') continue;
    if (r.theme === 'flooded') {
      for (let j = r.j + 1; j < r.j + r.h - 1; j++) for (let i = r.i + 1; i < r.i + r.w - 1; i++) {
        if (at(i, j) !== T.ROOM || at(i, j - 1) === T.STAIRS) continue;
        waterAt[j * W + i] = 1; water.push({ i, j, kind: 'pool', x: cx(i), z: cz(j) });
      }
      continue;
    }
    const roll = rng.next();
    if (roll < 0.45 && r.w >= 6 && r.h >= 6) {
      const pw = rng.int(2, Math.min(4, r.w - 3)), ph = rng.int(2, Math.min(3, r.h - 3));
      const pi = rng.int(r.i + 1, r.i + r.w - 1 - pw), pj = rng.int(r.j + 2, r.j + r.h - 1 - ph);
      for (let j = pj; j < pj + ph; j++) for (let i = pi; i < pi + pw; i++) {
        if (at(i, j) !== T.ROOM) continue;
        waterAt[j * W + i] = 1; water.push({ i, j, kind: 'pool', x: cx(i), z: cz(j) });
      }
    } else if (roll < 0.8) {
      // a channel along the room's west wall (cells whose west neighbour is void, rows away from corridors)
      const i = r.i;
      for (let j = r.j + 1; j < r.j + r.h - 1; j++) {
        if (at(i, j) !== T.ROOM || FLOOR.has(at(i - 1, j)) || at(i - 1, j) === T.STAIRS || at(i, j - 1) === T.STAIRS) continue;
        if (secrets.some((s) => s.host === r.id && s.wall.dir === 3 && Math.abs(s.wall.j - j) <= 1)) continue;
        if (!FLOOR.has(at(i, j - 1)) || !FLOOR.has(at(i, j + 1))) continue;
        waterAt[j * W + i] = 2; water.push({ i, j, kind: 'channel', axis: 'z', x: cx(i), z: cz(j) });
      }
    }
  }

  // ------------------------------------------------------------------ wall edges
  const edges = [];
  const isFloor = (i, j) => FLOOR.has(at(i, j));
  const crackedKey = new Set(secrets.map((s) => `${s.wall.i},${s.wall.j},${s.wall.dir}`));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = at(i, j);
    if (!FLOOR.has(v) || v === T.ARENA) continue;
    for (let d = 0; d < 4; d++) {
      const ni = i + DI[d], nj = j + DJ[d];
      const nv = at(ni, nj);
      let wall = false, kind = 'wall';
      if (nv === T.ARENA) continue;                                      // corridor mouth into the round chamber
      if (nv === T.STAIRS) continue;                                     // the stairwell piece has its own walls
      if (!FLOOR.has(nv)) wall = true;
      else {
        const sa = secretOf[j * W + i], sb = secretOf[nj * W + ni];
        if (sa !== sb) {
          // host ↔ secret: emit once from the host side (cracked at the chosen cell, plain tall wall elsewhere)
          if (sa >= 0) continue;
          wall = true;
          kind = crackedKey.has(`${i},${j},${d}`) ? 'cracked' : 'secret';
        }
      }
      if (!wall) continue;
      // edge geometry (centre on the grid line)
      let x, z, rot;
      if (d === 0) { x = cx(i); z = oz + j * CELL; rot = 0; }
      else if (d === 2) { x = cx(i); z = oz + (j + 1) * CELL; rot = 0; }
      else if (d === 1) { x = ox + (i + 1) * CELL; z = cz(j); rot = Math.PI / 2; }
      else { x = ox + i * CELL; z = cz(j); rot = Math.PI / 2; }
      // the floor lies on the edge's: d 0 → S side, 1 → W side, 2 → N side, 3 → E side
      const inner = DIRS[(d + 2) % 4];
      if (kind === 'wall') {
        const camFacing = d === 2 || d === 1;                            // floor on the −Z / −X side of the line
        const inSecret = v === T.SECRET;
        kind = camFacing && !inSecret ? 'low' : 'wall';
      }
      edges.push({ i, j, dir: d, x, z, rot, kind, inner, secret: v === T.SECRET ? secretOf[j * W + i] : -1 });
    }
  }

  // the stairwells' back walls (their own side walls close the rest)
  for (const st of [stairs.up, stairs.down]) if (st) edges.push({ i: st.i, j: st.j, dir: 0, x: cx(st.i), z: oz + st.j * CELL, rot: 0, kind: 'wall', inner: 'S', secret: -1, stairs: st.kind });

  // ------------------------------------------------------------------ spawn zones (one per room; none in the start room)
  const spawnZones = [];
  // journey fix: a quiet radius around the arrival (the up stairs, else the start room) — monster aggro (16 m) + a
  // room pack's spread; the stairs-down room and the end room keep their guards
  const arr = stairs.up ? stairs.up.arrive : (rooms[startId] || rooms.find((r) => r.kind === 'start') || null);
  const nearArrival = (x, z) => !!arr && Math.hypot(x - arr.x, z - arr.z) < 24;
  for (const r of rooms) {
    if (r.kind === 'start') continue;
    if (r.id !== endId && !(stairs.down && stairs.down.room === r.id) && nearArrival(r.x, r.z)) continue;
    const tags = [r.kind];
    if (r.id === endId) tags.push('end');
    if (stairs.down && stairs.down.room === r.id) tags.push('stairs');
    spawnZones.push({ id: `room${r.id}`, room: r.id, x: r.x, z: r.z + (stairs.down && stairs.down.room === r.id ? 1.5 : 0), r: Math.min(r.w, r.h) * CELL * 0.36, size: r.w * r.h, depth: r.depth, tags });
  }
  // corridor zones: long corridors get a small ambush pack
  for (const c of corridors) {
    if (c.cells.length < 22) continue;
    const mid = c.cells[Math.floor(c.cells.length / 2)];
    if (nearArrival(cx(mid[0]), cz(mid[1]))) continue;
    spawnZones.push({ id: `corr${c.a}_${c.b}`, x: cx(mid[0]), z: cz(mid[1]), r: 3, size: c.cells.length / 2, depth: Math.max(rooms[c.a].depth, rooms[c.b].depth), tags: ['corridor'] });
  }

  // ------------------------------------------------------------------ nav grid (0.5 m), walls straddle the grid lines
  const nav = new NavGrid({ minX: ox, minZ: oz, maxX: ox + W * CELL, maxZ: oz + H * CELL, cell: 0.5, walkable: false });
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = at(i, j);
    if (v !== T.ROOM && v !== T.CORR && v !== T.SECRET) continue;
    nav.fillRect(ox + i * CELL + 0.01, oz + j * CELL + 0.01, ox + (i + 1) * CELL - 0.01, oz + (j + 1) * CELL - 0.01, 1);
  }
  if (arena) {
    nav.blockCircle(arena.x, arena.z, arena.walk, 1);                     // open the round chamber
    nav.fillRect(arena.x - 1.99, arena.z + 17, arena.x + 1.99, arena.z + 20.2, 1);   // its south mouth meets the passage
  }
  for (const e of edges) nav.blockBox(e.x, e.z, 1.0 + 0.12, 0.28, e.rot);
  // wall corners: posts at the grid vertices of every wall edge end (covers diagonal leaks)
  for (const e of edges) {
    const hx = e.rot === 0 ? 1 : 0, hz = e.rot === 0 ? 0 : 1;
    nav.blockBox(e.x - hx, e.z - hz, 0.3, 0.3, 0); nav.blockBox(e.x + hx, e.z + hz, 0.3, 0.3, 0);
  }
  for (const st of [stairs.up, stairs.down]) if (st) nav.fillRect(st.x - 0.99, st.z + 0.45, st.x + 0.99, st.z + 1.99, 1);   // stairwell mouth
  for (const w of water) if (w.kind === 'channel') nav.blockBox(w.x, w.z, 0.5, 1.0, 0);
  for (const w of water) if (w.kind === 'pool') nav.paintSurface(w.x, w.z, 1.05, 'water');

  // ------------------------------------------------------------------ deterministic layout hash
  let sig = `${W}x${H}|`;
  for (const r of rooms) sig += `r${r.i},${r.j},${r.w},${r.h},${r.kind},${r.theme};`;
  for (const s of secrets) sig += `s${s.i},${s.j};`;
  sig += `u${stairs.up ? stairs.up.i + ',' + stairs.up.j : '-'};d${stairs.down ? stairs.down.i + ',' + stairs.down.j : '-'};`;
  let gsum = 0;
  for (let k = 0; k < grid.length; k++) gsum = (gsum * 31 + grid[k] + waterAt[k] * 7) >>> 0;
  sig += `g${gsum};e${edges.length};w${water.length}`;
  const hash = hashString(sig).toString(16);

  return {
    seed, level, theme, cell: CELL, w: W, h: H, ox, oz, grid, roomOf, secretOf, waterAt,
    rooms, corridors, links, startRoom: startId, endRoom: endId, stairs, secrets, edges, water, spawnZones, arena, nav,
    bounds: { minX: ox, minZ: oz, maxX: ox + W * CELL, maxZ: oz + H * CELL },
    hash, at, cx, cz,
    /** True when (i, j) is a floor cell (room, corridor, secret room, arena). */
    isFloor,
  };
}
