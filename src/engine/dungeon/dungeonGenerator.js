// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — DETERMINISTIC PROCEDURAL DUNGEON GENERATOR
// ----------------------------------------------------------------------------
// Room graph, corridor routing (MST + cycle loops), elevation tiers, boss arena,
// secret vaults, and NavGrid layout generation decoupled from legacy code.
// ============================================================================

export const DUNGEON_TILES = {
  VOID: 0,
  FLOOR: 1,
  CORRIDOR: 2,
  DOOR: 3,
  SECRET_WALL: 4,
  STAIRS: 5,
  ARENA: 6,
  WALL: 7,
  PILLAR: 8
};

export const ROOM_TYPES = {
  START: 'start',
  HALL: 'hall',
  CRYPT: 'crypt',
  SANCTUM: 'sanctum',
  VAULT: 'vault',
  ARENA: 'arena'
};

// Seedable pseudo-random number generator (Mulberry32)
class DungeonRng {
  constructor(seed) {
    let s = 0;
    if (typeof seed === 'number') s = seed;
    else {
      const str = String(seed);
      for (let i = 0; i < str.length; i++) {
        s = (Math.imul(31, s) + str.charCodeAt(i)) | 0;
      }
    }
    this.s = s >>> 0;
  }

  next() {
    let t = (this.s += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  chance(p) {
    return this.next() < p;
  }

  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

export class DungeonGenerator {
  /**
   * @param {Object} opts
   * @param {string|number} [opts.seed='ember_1337']
   * @param {string} [opts.size='medium'] - 'small' | 'medium' | 'large'
   * @param {string} [opts.theme='crypt'] - 'crypt' | 'catacombs' | 'rift' | 'citadel'
   * @param {boolean} [opts.withBossArena=true]
   * @param {number} [opts.cellMeters=2.0]
   */
  constructor(opts = {}) {
    this.seed = opts.seed ?? 'ember_dungeon_1';
    this.sizeKey = opts.size || 'medium';
    this.theme = opts.theme || 'crypt';
    this.withBossArena = opts.withBossArena ?? true;
    this.cellMeters = opts.cellMeters || 2.0;

    const SIZES = {
      small: { width: 36, height: 36, roomCount: 6, minRoom: 4, maxRoom: 7 },
      medium: { width: 48, height: 48, roomCount: 9, minRoom: 5, maxRoom: 9 },
      large: { width: 64, height: 64, roomCount: 14, minRoom: 6, maxRoom: 11 }
    };

    const s = SIZES[this.sizeKey] || SIZES.medium;
    this.width = s.width;
    this.height = s.height;
    this.targetRooms = s.roomCount;
    this.minRoom = s.minRoom;
    this.maxRoom = s.maxRoom;

    if (this.withBossArena) {
      this.height += 20;
    }
  }

  generate() {
    const rng = new DungeonRng(this.seed);
    const W = this.width;
    const H = this.height;
    const grid = new Uint8Array(W * H);
    const elevation = new Float32Array(W * H); // Elevation in meters
    const roomIds = new Int16Array(W * H).fill(-1);

    const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? DUNGEON_TILES.VOID : grid[y * W + x]);
    const set = (x, y, tile) => {
      if (x >= 0 && y >= 0 && x < W && y < H) grid[y * W + x] = tile;
    };
    const setElevation = (x, y, elev) => {
      if (x >= 0 && y >= 0 && x < W && y < H) elevation[y * W + x] = elev;
    };

    const rooms = [];
    const corridors = [];
    const torches = [];
    const spawners = [];
    const chests = [];
    let arena = null;

    const overlaps = (rx, ry, rw, rh, margin = 2) => {
      for (const r of rooms) {
        if (
          rx - margin < r.x + r.w &&
          rx + rw + margin > r.x &&
          ry - margin < r.y + r.h &&
          ry + rh + margin > r.y
        ) {
          return true;
        }
      }
      return false;
    };

    const addRoom = (rx, ry, rw, rh, type, elev = 0) => {
      const id = rooms.length;
      const room = {
        id,
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        type,
        elevation: elev,
        centerX: rx + rw / 2,
        centerY: ry + rh / 2,
        worldX: (rx + rw / 2 - W / 2) * this.cellMeters,
        worldZ: (ry + rh / 2 - H / 2) * this.cellMeters,
        worldY: elev,
        neighbors: []
      };
      rooms.push(room);

      for (let y = ry; y < ry + rh; y++) {
        for (let x = rx; x < rx + rw; x++) {
          set(x, y, type === ROOM_TYPES.ARENA ? DUNGEON_TILES.ARENA : DUNGEON_TILES.FLOOR);
          setElevation(x, y, elev);
          roomIds[y * W + x] = id;
        }
      }

      // Pillars in large halls
      if (rw >= 7 && rh >= 7 && (type === ROOM_TYPES.HALL || type === ROOM_TYPES.SANCTUM)) {
        for (let y = ry + 2; y <= ry + rh - 3; y += 2) {
          for (let x = rx + 2; x <= rx + rw - 3; x += 2) {
            set(x, y, DUNGEON_TILES.PILLAR);
          }
        }
      }

      return room;
    };

    // 1. Boss Arena if configured (North End)
    if (this.withBossArena) {
      const arenaW = 18, arenaH = 18;
      const ax = Math.floor((W - arenaW) / 2);
      const ay = 2;
      arena = addRoom(ax, ay, arenaW, arenaH, ROOM_TYPES.ARENA, 0.5);

      // Torches around arena perimeter
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        torches.push({
          x: arena.worldX + Math.cos(angle) * (arenaW * 0.4 * this.cellMeters),
          z: arena.worldZ + Math.sin(angle) * (arenaH * 0.4 * this.cellMeters),
          y: 2.2,
          color: 0x4488ff, // Ethereal boss flame
          intensity: 1.8
        });
      }
    }

    // 2. Room Generation
    const minY = arena ? arena.y + arena.h + 2 : 2;
    for (let attempts = 0; attempts < 1000 && rooms.length < this.targetRooms; attempts++) {
      const rw = rng.int(this.minRoom, this.maxRoom);
      const rh = rng.int(this.minRoom, this.maxRoom);
      const rx = rng.int(2, W - rw - 3);
      const ry = rng.int(minY, H - rh - 3);

      if (overlaps(rx, ry, rw, rh, 2)) continue;

      const roomType = rng.chance(0.2)
        ? ROOM_TYPES.CRYPT
        : rng.chance(0.25)
          ? ROOM_TYPES.HALL
          : ROOM_TYPES.SANCTUM;

      // Tier elevation: some sanctums are elevated by 1.5m
      const elev = (roomType === ROOM_TYPES.SANCTUM && rng.chance(0.4)) ? 1.5 : 0;
      addRoom(rx, ry, rw, rh, roomType, elev);
    }

    // Mark South-most room as Start
    let startRoom = rooms[0];
    for (const r of rooms) {
      if (r.type !== ROOM_TYPES.ARENA && r.centerY > startRoom.centerY) {
        startRoom = r;
      }
    }
    startRoom.type = ROOM_TYPES.START;
    startRoom.elevation = 0;

    // 3. Spanning Graph Connection (MST + Loops)
    const links = [];
    const inTree = new Set([startRoom.id]);
    const dist = (a, b) => Math.hypot(a.centerX - b.centerX, a.centerY - b.centerY);

    while (inTree.size < rooms.length) {
      let bestA = null, bestB = null, bestDist = Infinity;
      for (const aId of inTree) {
        for (const b of rooms) {
          if (inTree.has(b.id)) continue;
          const d = dist(rooms[aId], b);
          if (d < bestDist) {
            bestDist = d;
            bestA = aId;
            bestB = b.id;
          }
        }
      }
      if (bestA === null) break;
      inTree.add(bestB);
      links.push([bestA, bestB]);
      rooms[bestA].neighbors.push(bestB);
      rooms[bestB].neighbors.push(bestA);
    }

    // Extra cycle loops for non-linear exploration
    for (let a = 0; a < rooms.length; a++) {
      for (let b = a + 1; b < rooms.length; b++) {
        if (rooms[a].neighbors.includes(b)) continue;
        if (rooms[a].type === ROOM_TYPES.ARENA || rooms[b].type === ROOM_TYPES.ARENA) continue;
        if (dist(rooms[a], rooms[b]) < 18 && rng.chance(0.25)) {
          links.push([a, b]);
          rooms[a].neighbors.push(b);
          rooms[b].neighbors.push(a);
        }
      }
    }

    // 4. Carve Corridors (2-wide)
    const carveCell = (x, y, elev) => {
      const cur = get(x, y);
      if (cur === DUNGEON_TILES.VOID) {
        set(x, y, DUNGEON_TILES.CORRIDOR);
        setElevation(x, y, elev);
      }
    };

    for (const [aId, bId] of links) {
      const a = rooms[aId];
      const b = rooms[bId];
      let cx = Math.floor(a.centerX);
      let cy = Math.floor(a.centerY);
      const targetX = Math.floor(b.centerX);
      const targetY = Math.floor(b.centerY);
      const avgElev = (a.elevation + b.elevation) * 0.5;

      const corridorCells = [];
      const hFirst = rng.chance(0.5);

      if (hFirst) {
        while (cx !== targetX) {
          carveCell(cx, cy, avgElev);
          carveCell(cx, cy + 1, avgElev);
          corridorCells.push([cx, cy]);
          cx += cx < targetX ? 1 : -1;
        }
        while (cy !== targetY) {
          carveCell(cx, cy, avgElev);
          carveCell(cx + 1, cy, avgElev);
          corridorCells.push([cx, cy]);
          cy += cy < targetY ? 1 : -1;
        }
      } else {
        while (cy !== targetY) {
          carveCell(cx, cy, avgElev);
          carveCell(cx + 1, cy, avgElev);
          corridorCells.push([cx, cy]);
          cy += cy < targetY ? 1 : -1;
        }
        while (cx !== targetX) {
          carveCell(cx, cy, avgElev);
          carveCell(cx, cy + 1, avgElev);
          corridorCells.push([cx, cy]);
          cx += cx < targetX ? 1 : -1;
        }
      }
      corridors.push({ a: aId, b: bId, cells: corridorCells });
    }

    // 5. Walls and Borders identification
    const wallEdges = [];
    const isWalkable = (tile) =>
      tile === DUNGEON_TILES.FLOOR ||
      tile === DUNGEON_TILES.CORRIDOR ||
      tile === DUNGEON_TILES.ARENA ||
      tile === DUNGEON_TILES.STAIRS;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!isWalkable(get(x, y))) {
          // If adjacent to any walkable tile, it's a solid wall boundary
          const hasNeighbor =
            isWalkable(get(x + 1, y)) ||
            isWalkable(get(x - 1, y)) ||
            isWalkable(get(x, y + 1)) ||
            isWalkable(get(x, y - 1));
          if (hasNeighbor) {
            set(x, y, DUNGEON_TILES.WALL);
            wallEdges.push({
              x,
              y,
              worldX: (x - W / 2 + 0.5) * this.cellMeters,
              worldZ: (y - H / 2 + 0.5) * this.cellMeters,
              worldY: elevation[y * W + x]
            });
          }
        }
      }
    }

    // 6. Placement of Props: Torches, Spawners, and Loot Chests
    for (const r of rooms) {
      // Sconce torches on room walls
      torches.push({
        x: r.worldX - (r.w * 0.4) * this.cellMeters,
        z: r.worldZ,
        y: r.worldY + 2.0,
        color: 0xff8833,
        intensity: 1.2
      });
      torches.push({
        x: r.worldX + (r.w * 0.4) * this.cellMeters,
        z: r.worldZ,
        y: r.worldY + 2.0,
        color: 0xff8833,
        intensity: 1.2
      });

      if (r.type !== ROOM_TYPES.START) {
        // Monster Spawner
        spawners.push({
          roomId: r.id,
          worldX: r.worldX,
          worldZ: r.worldZ,
          worldY: r.worldY,
          tier: r.type === ROOM_TYPES.ARENA ? 'boss' : r.type === ROOM_TYPES.SANCTUM ? 'elite' : 'minion',
          count: r.type === ROOM_TYPES.ARENA ? 1 : rng.int(3, 6)
        });

        // Treasure chest in vaults or sanctums
        if (r.type === ROOM_TYPES.CRYPT || r.type === ROOM_TYPES.SANCTUM || r.type === ROOM_TYPES.ARENA) {
          chests.push({
            roomId: r.id,
            worldX: r.worldX + (rng.next() - 0.5) * 3,
            worldZ: r.worldZ + (rng.next() - 0.5) * 3,
            worldY: r.worldY,
            rarity: r.type === ROOM_TYPES.ARENA ? 'legendary' : r.type === ROOM_TYPES.SANCTUM ? 'rare' : 'uncommon'
          });
        }
      }
    }

    return {
      seed: this.seed,
      theme: this.theme,
      size: this.sizeKey,
      width: W,
      height: H,
      cellMeters: this.cellMeters,
      grid,
      elevation,
      roomOf: roomIds,
      rooms,
      corridors,
      wallEdges,
      torches,
      spawners,
      chests,
      startRoom,
      arenaRoom: arena
    };
  }
}

