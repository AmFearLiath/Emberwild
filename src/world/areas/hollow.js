// THE BURNING HOLLOW (Brief #15, #16, #63; DESIGN §3) — 2 seeded cave levels (cellular automata, hollowKit.js):
// black basalt and obsidian, glowing lava rivers (non-walkable, emissive, light sources, heat haze + embers),
// stone bridges where the routes cross the lava, env_hollow.glb kit pieces along the walls and in the chambers.
// L1 (monster level 15): stairs up to the catacomb cistern passage, waypoint, stairs down to L2.
// L2 (monster level 19): the forge chamber where Slagjaw guards the sealed Ash Throne gate; killing him sets
// character.flags.slagjaw, emits 'miniboss:defeated' and opens the gate → 'ashthrone'.
// Deterministic from the area seed (Brief #10): the cave, rivers, bridges, props and packs all come from ctx.rng.
// North = −Z. Rot convention: dirX = sin(rot), dirZ = cos(rot).
import * as THREE from 'three';
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary, footprintColliders } from '../props.js';
import { makeNoise2D, smoothstep } from '../terrain.js';
import { cutoutMaterial, patchCutout } from '../../render/occlusion.js';
import { SPAWN_PLANS } from '../spawns.js';
import { G } from '../../core/G.js';
import { HOLLOW_GLB, CATACOMBS_GLB, hasFlag, setFlag, makeLavaMaterial, makeHeatHaze, emberPool, generateCave, makeMinimap, installHollowDebug } from './hollowKit.js';

const PI = Math.PI;
const LAVA_Y = -0.35;
/** Per floor: cave size (cells of 2 m), rivers, monster level, pack counts. */
const FLOORS = {
  1: { W: 64, H: 52, rivers: 2, pools: 2, chambers: 5, monLevel: 15, packs: 6, decor: 55 },
  2: { W: 72, H: 56, rivers: 3, pools: 3, chambers: 6, monLevel: 19, packs: 7, decor: 65, exitRoom: 6 },
};
const RARES = { 1: 'Cindermaw the Unquenched', 2: 'Vesk Ashborn' };

const ROCK_WALL = ['rock_cave_a', 'rock_cave_e', 'rock_cave_f', 'rock_cave_b', 'stalagmite_b', 'obsidian_spike_a', 'rock_cave_e', 'rock_cave_a'];
const DECOR = [['stalagmite_b', 3], ['stalagmite_c', 0.6], ['obsidian_spike_b', 3], ['slag_pile', 2], ['skull_pile', 1.2], ['demon_pillar', 1], ['bone_cage_hanging', 1], ['stalagmite_a', 1.5], ['rock_cave_c', 1]];
const OCCLUDERS = ['rock_cave_b', 'rock_cave_d', 'rock_cave_e', 'stalagmite_a', 'demon_pillar', 'obsidian_spike_a'];

export default {
  id: 'hollow',
  name: 'The Ember Shafts',
  subtitle: 'Where the world still burns',
  music: 'hollow',
  ambience: 'hollow',
  footstep: 'stone',
  palette: {
    fog: 0x1c0a05, fogDensity: 0.0145,
    hemiSky: 0x5a2a18, hemiGround: 0x0e0605, hemiIntensity: 0.62,
    moon: 0xff9a60, moonIntensity: 0.55, moonDir: [0.35, 0.9, 0.3],
    exposure: 1.0,
    grading: { exposure: 1.04, contrast: 1.2, saturation: 0.98, lift: [0.012, 0.004, 0.0], gamma: [1.0, 1.0, 1.0], gain: [1.02, 0.99, 0.96], tint: 0xfff1e8, vignette: 0.46, grain: 0.04 },
    bloom: { strength: 0.7, radius: 0.5, threshold: 0.75 },
    ash: { density: 0.55, color: 0x5a4c46, opacity: 0.55, wind: [0.4, 0, 0.2], fall: 0.35, size: 1.2, flutter: 0.5, emberDensity: 1.5 },
    mist: { density: 0.5, opacity: 0.07, color: 0x8a2c10, wind: [0.2, 0, 0.1], height: [0.2, 1.6] },
  },

  async build(ctx) {
    installHollowDebug();
    const { rng, group } = ctx;
    const floor = Math.max(1, Math.min(2, ctx.level | 0 || 1));
    const F = FLOORS[floor];
    const noise = makeNoise2D(rng.fork('noise'));

    // ---------------------------------------------------------------- cave layout
    const cave = generateCave(rng.fork('cave'), { W: F.W, H: F.H, cell: 2, rivers: F.rivers, pools: F.pools, chambers: F.chambers, exitRoom: F.exitRoom ?? 4 });
    const { W, H, cell, minX, minZ, rock, lava, bridgeMask, idx, inside, cxw, czw } = cave;
    const maxX = minX + W * cell, maxZ = minZ + H * cell;
    const cellAt = (x, z) => { const i = Math.floor((x - minX) / cell), j = Math.floor((z - minZ) / cell); return inside(i, j) ? idx(i, j) : -1; };
    // route helpers: direction of the path near its ends
    const pathXZ = cave.path.map((k) => ({ x: cxw(k), z: czw(k) }));
    const dirAlong = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
    const startDir = dirAlong(pathXZ[0], pathXZ[Math.min(5, pathXZ.length - 1)]);           // into the cave
    const exitDir = dirAlong(pathXZ[Math.max(0, pathXZ.length - 7)], pathXZ[pathXZ.length - 1]); // deeper past the exit
    const S = cave.startXZ, E = cave.exitXZ;

    // L2: the Ash Throne gate closes the far side of the exit chamber — rock behind the door line, a short passage
    // through the doors
    let gateSpot = null;
    {
      // the exit (stairs / gate) stands on the chamber side away from the camera (yaw 45°: camera at +X/+Z) and away from the
      // route coming in, preferring the direction with the most rock (a natural dead end)
      // the rock forced behind the exit must never cover the route itself (else the gate could be walked around)
      const conflicts = (d) => {
        const off = floor === 2 ? 6 : 4.5, a0 = floor === 2 ? -0.5 : 3.6, a1 = 8, sw = floor === 2 ? 8 : 6;
        const gx = E.x + d.x * off, gz = E.z + d.z * off;
        for (let a = 0; a < pathXZ.length - 3; a++) {
          const x = pathXZ[a].x - gx, z = pathXZ[a].z - gz;
          const along = x * d.x + z * d.z, side = -x * d.z + z * d.x;
          if (along > a0 - 1 && along < a1 + 1 && Math.abs(side) < sw + 1) return true;
        }
        return false;
      };
      let gd = null, bestScore = -1e9;
      for (let a = 0; a < 8; a++) {
        const d = { x: Math.sin(a * PI / 4), z: Math.cos(a * PI / 4) };
        const facing = d.x * 0.707 + d.z * 0.707;
        let sc = facing > -0.3 ? -40 - facing * 10 : 0;   // prefer N, W or NW: seen from the front
        if (conflicts(d)) sc -= 1000;
        for (let r = 6; r <= 16; r += 2) { const k = cellAt(E.x + d.x * r, E.z + d.z * r); sc += k < 0 || rock[k] ? 1 : 0; }
        sc -= Math.max(0, -(d.x * exitDir.x + d.z * exitDir.z)) * 6;
        if (sc > bestScore) { bestScore = sc; gd = d; }
      }
      exitDir.x = gd.x; exitDir.z = gd.z;
    }
    if (floor === 1) {
      // the stairs down sit in open floor (their pit is cut into the ground below), rock right behind them
      const cx0 = E.x + exitDir.x * 4.5, cz0 = E.z + exitDir.z * 4.5;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = cxw(idx(i, j)) - cx0, z = czw(idx(i, j)) - cz0;
        const along = x * exitDir.x + z * exitDir.z, side = -x * exitDir.z + z * exitDir.x;
        if (Math.abs(side) < 3.2 && along > -5 && along < 3.6) { rock[idx(i, j)] = 0; lava[idx(i, j)] = 0; }
        else if (Math.abs(side) < 6 && along >= 3.6 && along < 8) rock[idx(i, j)] = 1;
      }
    }
    if (floor === 2) {
      const gx = E.x + exitDir.x * 6, gz = E.z + exitDir.z * 6;
      const rot = Math.atan2(-exitDir.x, -exitDir.z); // front (+Z) faces back into the chamber
      gateSpot = { x: gx, z: gz, rot };
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const x = cxw(idx(i, j)) - gx, z = czw(idx(i, j)) - gz;
        const along = x * exitDir.x + z * exitDir.z;       // > 0 = behind the gate
        const side = -x * exitDir.z + z * exitDir.x;
        if (along > -0.5 && along < 8 && Math.abs(side) < 8) rock[idx(i, j)] = Math.abs(side) < 3.2 && along < 5 ? 0 : 1;
        if (along > -0.5 && along < 8 && Math.abs(side) < 8) lava[idx(i, j)] = 0;
      }
    }
    await ctx.progress(0.15, 'Following the lava…');

    // smooth, noise-perturbed rock / lava fields (shared by the heightfield and the nav grid so they agree)
    const bil = (arr, x, z, outside) => {
      const fx = (x - minX) / cell - 0.5, fz = (z - minZ) / cell - 0.5;
      const i0 = Math.floor(fx), j0 = Math.floor(fz), tx = fx - i0, tz = fz - j0;
      const v = (i, j) => (inside(i, j) ? arr[idx(i, j)] : outside);
      return (v(i0, j0) * (1 - tx) + v(i0 + 1, j0) * tx) * (1 - tz) + (v(i0, j0 + 1) * (1 - tx) + v(i0 + 1, j0 + 1) * tx) * tz;
    };
    // 3×3 binomial blur of the cell masks first: round contours instead of the grid's staircase
    const blur = (arr, outside) => {
      const out = new Float32Array(W * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let s = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const w = (di ? 1 : 2) * (dj ? 1 : 2);
          s += w * (inside(i + di, j + dj) ? arr[idx(i + di, j + dj)] : outside);
        }
        out[idx(i, j)] = s / 16;
      }
      return out;
    };
    const lavaCut = new Uint8Array(W * H);
    for (let k = 0; k < W * H; k++) lavaCut[k] = lava[k] && !rock[k] ? 1 : 0;
    const rockF = blur(rock, 1), lavaF = blur(lavaCut, 0);
    const rockV = (x, z) => bil(rockF, x, z, 1) + (noise(x * 0.33, z * 0.33, 2) - 0.5) * 0.3;
    const lavaV = (x, z) => bil(lavaF, x, z, 0) + (noise(x * 0.27 + 40, z * 0.27 - 20, 2) - 0.5) * 0.26;

    // ---------------------------------------------------------------- nav
    const nav = new NavGrid({ minX, minZ, maxX, maxZ, cell: 0.5 });
    for (let j = 0; j < nav.h; j++) for (let i = 0; i < nav.w; i++) {
      const x = nav.centerX(i), z = nav.centerZ(j);
      nav.walk[j * nav.w + i] = rockV(x, z) < 0.5 && lavaV(x, z) < 0.5 ? 1 : 0;
    }
    for (const b of cave.bridges) nav.blockBox(b.x, b.z, 1.2, b.len / 2 + 0.4, b.rot, 1);
    // the start → exit route always stays open (blurred contours may pinch a one-cell gap shut)
    for (let a = 1; a < cave.path.length; a++) {
      const k0 = cave.path[a - 1], k1 = cave.path[a];
      if ((lava[k0] && !bridgeMask[k0]) || (lava[k1] && !bridgeMask[k1])) continue;
      nav.blockSegment(cxw(k0), czw(k0), cxw(k1), czw(k1), 0.75, 1);
    }
    nav.finalized = false;

    // ---------------------------------------------------------------- ground (heightfield, basalt + glowing veins)
    const heat = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let s = 0, n = 0;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { if (inside(i + di, j + dj)) { s += lava[idx(i + di, j + dj)] * (1 / (1 + di * di + dj * dj)); n += 1 / (1 + di * di + dj * dj); } }
      heat[idx(i, j)] = Math.min(1, (s / n) * 2.2);
    }
    const holes = [];
    if (floor === 1) {
      const rot = Math.atan2(-exitDir.x, -exitDir.z);
      holes.push({ x: E.x + exitDir.x * 4.5 - Math.sin(rot) * 0.4, z: E.z + exitDir.z * 4.5 - Math.cos(rot) * 0.4, hw: 1.25, hd: 2.3, rot });
    }
    const ground = buildCaveGround({ minX, minZ, maxX, maxZ, W, H, heat, rockV, lavaV, noise, holes });
    group.add(ground);
    // lava surface (one plane under everything: visible where the ground dips into the rivers)
    const lavaMat = makeLavaMaterial();
    const lavaPlane = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX - 8, maxZ - minZ - 8, 1, 1).rotateX(-PI / 2), lavaMat.material);
    lavaPlane.position.set((minX + maxX) / 2, LAVA_Y, (minZ + maxZ) / 2);
    lavaPlane.name = 'lava';
    group.add(lavaPlane);
    const lavaCells = [];
    for (let k = 0; k < W * H; k++) if (lava[k] && !rock[k]) lavaCells.push({ x: cxw(k), z: czw(k), s: cell });
    const haze = makeHeatHaze(lavaCells, 0.1, { strength: 0.08, fade: (x, z) => smoothstep(0.45, 0.8, bil(lavaF, x, z, 0)) });
    group.add(haze);
    await ctx.progress(0.35, 'Cooling the obsidian…');

    // ---------------------------------------------------------------- kit pieces
    const kit = new PropKit(group, nav, rng.fork('props'));
    const lib = G.params && G.params.get('envkit') === '0' ? null : await loadEnvLibrary([HOLLOW_GLB, CATACOMBS_GLB]);
    const has = (id) => !!(lib && lib.has(id));
    if (lib) {
      lib.tint(['cat_stairs_up'], 0.42);
      lib.cutout(OCCLUDERS.filter(has));
    }
    const piece = (id, x, z, opts) => (has(id) ? kit.placePiece(lib.piece(id), x, z, opts) : null);
    const pr = rng.fork('place');

    // bridges over the lava (deck walkable, parapets block)
    // (parapets collide only over the lava: the route may turn right at a bridge end)
    for (const b of cave.bridges) {
      const sz = Math.max(0.75, (b.len - 0.6) / 8);
      if (!piece('bridge_stone', b.x, b.z, { rot: b.rot, sz, noCollide: true })) kit.place('rock', b.x, b.z, { size: 0.1, noCollide: true });
      const hd = Math.max(0.4, b.len / 2 - 1.7);
      for (const sx of [-1.4, 1.4]) nav.blockBox(b.x + Math.cos(b.rot) * sx, b.z - Math.sin(b.rot) * sx, 0.22, hd, b.rot);
    }
    // wall rocks along the cave edge (inside the rock cells, pushed away from the open side) — never in front of the
    // stairs / gate
    const keepClear = [{ x: S.x - startDir.x * 3.5, z: S.z - startDir.z * 3.5, r: 4.5 }, { x: E.x + exitDir.x * 4.5, z: E.z + exitDir.z * 4.5, r: 5 }];
    if (gateSpot) keepClear.push({ x: gateSpot.x, z: gateSpot.z, r: 7.5 });
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const k = idx(i, j);
      if (!rock[k]) continue;
      if (keepClear.some((c) => Math.hypot(cxw(k) - c.x, czw(k) - c.z) < c.r)) continue;
      let ox = 0, oz = 0, n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const kk = idx(i + di, j + dj); if (!rock[kk]) { ox += di; oz += dj; n++; } }
      if (!n || !pr.chance(0.62)) continue;
      const l = Math.hypot(ox, oz) || 1;
      const x = cxw(k) - (ox / l) * pr.range(0.6, 1.2), z = czw(k) - (oz / l) * pr.range(0.6, 1.2);
      const id = pr.pick(ROCK_WALL);
      const tangentRot = Math.atan2(ox / l, oz / l) + PI / 2;
      if (has(id)) piece(id, x, z, { rot: id === 'rock_cave_e' ? tangentRot + pr.range(-0.2, 0.2) : pr.range(0, PI * 2), scale: pr.range(0.75, 1.2), noCollide: true });
      else kit.place('rock', x, z, { size: pr.range(1.2, 2.2), rot: pr.range(0, PI * 2), noCollide: true });
    }
    // crust lips along the river banks (front = lava side)
    if (has('lava_crust_edge')) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = idx(i, j);
        if (rock[k] || lava[k]) continue;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!inside(i + di, j + dj)) continue;
          const kk = idx(i + di, j + dj);
          if (!lava[kk] || rock[kk] || bridgeMask[kk] || bridgeMask[k]) continue;
          const x = cxw(k) + di * (cell / 2 - 0.15), z = czw(k) + dj * (cell / 2 - 0.15);
          piece(pr.chance(0.3) ? 'lava_crust_edge_b' : 'lava_crust_edge', x, z, { rot: Math.atan2(di, dj), sx: pr.range(1.0, 1.12), noCollide: true });
        }
      }
    }
    await ctx.progress(0.5, 'Raising the stalagmites…');

    // ---------------------------------------------------------------- stairs, gate, waypoint
    const entrances = [];
    const zones = [];
    const lightSources = [];
    const toW = (x, z, rot, lx, lz) => ({ x: x + lx * Math.cos(rot) + lz * Math.sin(rot), z: z - lx * Math.sin(rot) + lz * Math.cos(rot) });
    // way back (L1: the catacomb cistern passage; L2: up to L1) — stairs rising out of the cave, open side into it
    {
      const rot = Math.atan2(startDir.x, startDir.z);
      const sx = S.x - startDir.x * 3.5, sz = S.z - startDir.z * 3.5;
      const rec = piece('cat_stairs_up', sx, sz, { rot, kind: 'stairsUp' });
      if (!rec) nav.blockBox(sx, sz, 1, 2, rot);
      const trig = toW(sx, sz, rot, 0, 2.9), spawn = toW(sx, sz, rot, 0, 6.5);
      if (floor === 1) {
        entrances.push({ id: 'catacombs', to: 'catacombs', level: 3, x: trig.x, z: trig.z, r: 1.7, spawn: { x: spawn.x, z: spawn.z, rot }, hint: 'The cistern passage is choked with rubble.' });
      } else {
        entrances.push({ id: 'up', to: 'hollow', level: 1, x: trig.x, z: trig.z, r: 1.7, spawn: { x: spawn.x, z: spawn.z, rot } });
      }
      lightSources.push({ x: trig.x, y: 2.2, z: trig.z, color: floor === 1 ? 0x7ab0a0 : 0xff8040, intensity: 7, distance: 8, flicker: 0.05, priority: 1.2 });
      zones.push({ id: 'arrival', x: spawn.x, z: spawn.z, r: 6, tags: ['arrival'] });
    }
    let gate = null;
    if (floor === 1) {
      // stairs down to L2 at the far end
      const rot = Math.atan2(-exitDir.x, -exitDir.z);
      const dx = E.x + exitDir.x * 4.5, dz = E.z + exitDir.z * 4.5;
      if (!piece('hollow_stairs_down', dx, dz, { rot, kind: 'stairsDown' })) nav.blockBox(dx, dz, 1.3, 2.5, rot);
      const trig = toW(dx, dz, rot, 0, 3.3), spawn = toW(dx, dz, rot, 0, 7.2);
      entrances.push({ id: 'down', to: 'hollow', level: 2, x: trig.x, z: trig.z, r: 1.8, spawn: { x: spawn.x, z: spawn.z, rot: rot + PI } });
      lightSources.push({ x: dx, y: 1.5, z: dz, color: 0xff5a1a, intensity: 26, distance: 12, flicker: 0.15, priority: 1.2 });
      zones.push({ id: 'stairsDown', x: spawn.x, z: spawn.z, r: 5, tags: ['exit'] });
    } else if (gateSpot) {
      gate = buildGate(lib, group, nav, gateSpot);
      const front = toW(gateSpot.x, gateSpot.z, gateSpot.rot, 0, 0.6), spawn = toW(gateSpot.x, gateSpot.z, gateSpot.rot, 0, 6.5);
      const open = hasFlag('slagjaw');
      const ent = {
        id: 'ashthrone', to: 'ashthrone', level: 1, x: front.x, z: front.z, r: 2.4,
        spawn: { x: spawn.x, z: spawn.z, rot: gateSpot.rot + PI },
        hint: 'The Silent Station gate is sealed with Shaftbreaker\'s brand. The Furnace Brute must fall first.',
        get locked() { return !hasFlag('slagjaw') || !gate.opened; },
      };
      entrances.push(ent);
      if (open) gate.open(true);
      for (const [lx, lz] of [[-4.1, 1.8], [4.1, 1.8]]) { const p = toW(gateSpot.x, gateSpot.z, gateSpot.rot, lx, lz); lightSources.push({ x: p.x, y: 3, z: p.z, color: 0xff7a2a, intensity: 30, distance: 12, flicker: 0.12, priority: 1.5 }); }
      const behind = toW(gateSpot.x, gateSpot.z, gateSpot.rot, 0, -3);
      lightSources.push({ x: behind.x, y: 2, z: behind.z, color: 0xff3a0a, intensity: 40, distance: 10, flicker: 0.2, priority: 1.2 });
      zones.push({ id: 'throneGate', x: front.x, z: front.z, r: 4, tags: ['gate'] });
      const sj = toW(gateSpot.x, gateSpot.z, gateSpot.rot, 0, 9);
      zones.push({ id: 'slagjaw', x: sj.x, z: sj.z, r: 8, tags: ['slagjaw', 'forge'] });
      // the forge: braziers flanking the chamber, demon pillars beside the gate, slag heaps
      for (const lx of [-7.5, 7.5]) {
        const p = toW(gateSpot.x, gateSpot.z, gateSpot.rot, lx, 6);
        if (nav.isWalkable(p.x, p.z, 0.8)) braziers(p.x, p.z);
      }
      for (const lx of [-6.8, 6.8]) {
        const p = toW(gateSpot.x, gateSpot.z, gateSpot.rot, lx, 2.2);
        if (nav.isWalkable(p.x, p.z, 0.9)) piece('demon_pillar', p.x, p.z, { rot: gateSpot.rot });
      }
      for (const [lx, lz] of [[-5, 10.5], [5.5, 11], [-8.5, 9]]) {
        const p = toW(gateSpot.x, gateSpot.z, gateSpot.rot, lx, lz);
        if (nav.isWalkable(p.x, p.z, 1.2)) piece('slag_pile', p.x, p.z, { rot: pr.range(0, PI * 2), scale: pr.range(0.9, 1.2) });
      }
    }
    function braziers(x, z) {
      const rec = piece('chain_brazier', x, z, { rot: pr.range(0, PI * 2) });
      if (rec) {
        const L = lib.piece('chain_brazier').lights[0];
        const lp = L ? rec.toWorld(L.p[0], L.p[2]) : { x, z };
        lightSources.push({ x: lp.x, y: L ? L.p[1] : 2.4, z: lp.z, color: 0xff8a3a, intensity: 13, distance: 10, flicker: 0.22, priority: 1 });
        kit.addFlame({ x: lp.x, y: (L ? L.p[1] : 2.2) - 0.1, z: lp.z, scale: 0.8 });
      } else kit.place('brazier', x, z);
    }
    // waypoint (L1) a few metres into the cave
    const wpAt = pathXZ[Math.min(7, pathXZ.length - 1)];
    const wp = floor === 1 ? { id: 'hollow', name: 'The Ember Shafts', x: wpAt.x + startDir.z * 3, z: wpAt.z - startDir.x * 3 } : null;
    if (wp) {
      const spot = nav.nearestWalkable(wp.x, wp.z, 1.4, 6) || wpAt;
      wp.x = spot.x; wp.z = spot.z;
    }

    // braziers along the route (every ~24 m, a few metres off the path)
    nav.finalize();
    const onPath = new Uint8Array(W * H);
    for (const k of cave.path) { const ci = k % W, cj = (k / W) | 0; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (inside(ci + di, cj + dj)) onPath[idx(ci + di, cj + dj)] = 1; }
    let acc = 0;
    for (let a = 1; a < pathXZ.length - 3; a++) {
      acc += Math.hypot(pathXZ[a].x - pathXZ[a - 1].x, pathXZ[a].z - pathXZ[a - 1].z);
      if (acc < 24) continue;
      const d = dirAlong(pathXZ[a - 1], pathXZ[a + 1]);
      for (const side of [1, -1]) {
        const x = pathXZ[a].x + d.z * side * 3.6, z = pathXZ[a].z - d.x * side * 3.6;
        const k = cellAt(x, z);
        if (k < 0 || lava[k] || nav.clearanceAt(x, z) < 1.1) continue;
        braziers(x, z); acc = 0; break;
      }
    }
    // chamber decoration (clearance-checked, away from the route)
    const cand = [];
    for (let k = 0; k < W * H; k++) if (!rock[k] && !lava[k] && cave.reach[k] >= 0 && !onPath[k]) cand.push(k);
    pr.shuffle(cand);
    const placedPts = [];
    const decorTotal = DECOR.reduce((s, d) => s + d[1], 0);
    const pickDecor = () => { let r = pr.range(0, decorTotal); for (const [id, w] of DECOR) { r -= w; if (r <= 0) return id; } return DECOR[0][0]; };
    const extraSpots = [];
    for (const k of cand) {
      if (placedPts.length >= F.decor) break;
      const x = cxw(k) + pr.range(-0.6, 0.6), z = czw(k) + pr.range(-0.6, 0.6);
      if (nav.clearanceAt(x, z) < 2.0) continue;
      if (placedPts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 36)) continue;
      if (Math.hypot(x - S.x, z - S.z) < 8 || Math.hypot(x - E.x, z - E.z) < 10) continue;
      const id = pickDecor();
      if (id === 'demon_pillar' || id === 'skull_pile') extraSpots.push({ x, z });
      if (has(id)) piece(id, x, z, { rot: pr.range(0, PI * 2), scale: pr.range(0.85, 1.15), noCollide: id === 'bone_cage_hanging' });
      else kit.place('rock', x, z, { size: pr.range(0.6, 1.2) });
      placedPts.push({ x, z });
    }
    await ctx.progress(0.7, 'Stoking the forges…');
    const stats = kit.build();
    stats.envKit = !!lib;
    stats.bridges = cave.bridges.length;
    nav.finalize();

    // ---------------------------------------------------------------- lights along the lava (one per 12 m bin)
    const bins = new Map();
    for (const c of lavaCells) {
      const key = `${Math.floor(c.x / 12)},${Math.floor(c.z / 12)}`;
      let b = bins.get(key); if (!b) bins.set(key, b = { x: 0, z: 0, n: 0 });
      b.x += c.x; b.z += c.z; b.n++;
    }
    for (const b of bins.values()) if (b.n >= 3) lightSources.push({ x: b.x / b.n, y: 2.2, z: b.z / b.n, color: 0xff4a12, intensity: 13, distance: 11, flicker: 0.12, priority: 0.8 });
    for (const L of kit.lights) lightSources.push({ ...L });
    const emberPts = lavaCells.filter((c, i) => i % 3 === 0).map((c) => ({ x: c.x, z: c.z }));
    const embers = emberPool(emberPts, { count: 9, rate: 4, radius: 1.3, y: LAVA_Y + 0.2 });

    // ---------------------------------------------------------------- route repair (props placed after the route was
    // opened must never cut the cave in two: reopen a corridor along the route if any entrance is cut off)
    const arrival = entrances[0].spawn;
    const reachable = (x, z) => { const q = nav.nearestWalkable(x, z, 0.45, 3); return !!q && nav.regionAt(q.x, q.z) === nav.regionAt(arrival.x, arrival.z); };
    if (!entrances.every((e) => reachable(e.spawn.x, e.spawn.z))) {
      for (let a = 1; a < cave.path.length; a++) {
        const k0 = cave.path[a - 1], k1 = cave.path[a];
        if ((lava[k0] && !bridgeMask[k0]) || (lava[k1] && !bridgeMask[k1])) continue;
        nav.blockSegment(cxw(k0), czw(k0), cxw(k1), czw(k1), 0.7, 1);
      }
      for (const b of cave.bridges) nav.blockBox(b.x, b.z, 1.05, b.len / 2 + 0.4, b.rot, 1);
      nav.finalize();
      stats.routeRepaired = true;
    }

    // ---------------------------------------------------------------- zones for packs (far from the arrival)
    const zr = rng.fork('zones');
    const zc = cand.slice();
    for (let k = 0; k < W * H; k++) if (onPath[k] && !rock[k] && !lava[k] && cave.reach[k] >= 0) zc.push(k);
    zr.shuffle(zc);
    const packZones = [];
    for (const k of zc) {
      if (packZones.length >= F.packs + 3) break;
      const x = cxw(k), z = czw(k);
      if (cave.reach[k] < 14 || nav.clearanceAt(x, z) < 2.2) continue;
      if (gateSpot && Math.hypot(x - E.x, z - E.z) < 16) continue;
      // journey fix: no pack within aggro reach (16 m + pack spread) of any arrival point — the hero must not land in
      // a swarm while the area title is still up (straight line: aggro ignores walls)
      if (entrances.some((e) => e.spawn && Math.hypot(x - e.spawn.x, z - e.spawn.z) < 30)) continue;
      if (packZones.some((p) => Math.hypot(p.x - x, p.z - z) < 20)) continue;
      if (!reachable(x, z)) continue;
      packZones.push({ x, z, d: cave.reach[k] });
    }
    packZones.sort((a, b) => a.d - b.d);
    packZones.forEach((p, i) => zones.push({ id: 'pack' + i, x: p.x, z: p.z, r: 8, tags: [i < F.packs ? 'pack' : (i === F.packs ? 'rare' : 'champion')], depth: p.d }));

    // world objects (worldsys): waypoint, a chest or two, a shrine, breakables
    if (wp && G.waypoints) G.waypoints.add({ id: wp.id, name: wp.name, area: 'hollow', level: 1, x: wp.x, z: wp.z, stone: true });
    const objR = rng.fork('objects');
    const deep = extraSpots.slice().sort((a, b) => Math.hypot(b.x - S.x, b.z - S.z) - Math.hypot(a.x - S.x, a.z - S.z));
    const spotNear = (p, r) => nav.nearestWalkable(p.x + objR.range(-r, r), p.z + objR.range(-r, r), 0.9, 4);
    if (G.chests && deep.length) {
      const s1 = spotNear(deep[0], 2.5); if (s1) G.chests.place(floor === 2 ? 'ornate' : 'normal', s1.x, s1.z, { rot: objR.range(0, PI * 2), level: F.monLevel, id: `hollow${floor}_c1` });
      const s2 = deep[2] && spotNear(deep[2], 2.5); if (s2) G.chests.place(objR.chance(0.5) ? 'cursed' : 'normal', s2.x, s2.z, { rot: objR.range(0, PI * 2), level: F.monLevel, id: `hollow${floor}_c2` });
    }
    if (G.shrines && deep.length > 1) { const s = spotNear(deep[1], 2); if (s) G.shrines.place(objR.pick(['damage', 'speed', 'gold', 'invulnerable']), s.x, s.z, { id: `hollow${floor}_s1` }); }
    if (G.destructibles) {
      for (let n = 0; n < Math.min(6, placedPts.length); n++) {
        const p = placedPts[(n * 7) % placedPts.length];
        for (let m = 0; m < 3; m++) { const s = spotNear(p, 3); if (s) G.destructibles.place(objR.chance(0.5) ? 'urn' : 'bonePile', s.x, s.z, { rot: objR.range(0, PI * 2) }); }
      }
    }

    // ---------------------------------------------------------------- Slagjaw → gate
    const offKill = G.events.on('monster:killed', (e) => {
      const t = e && (e.type || (e.monster && e.monster.type));
      const id = t && (t.id || t);
      if (id !== 'slagjaw') return;
      const first = !hasFlag('slagjaw');
      setFlag('slagjaw');
      if (first) G.events.emit('miniboss:defeated', { id: 'slagjaw', x: e.x, z: e.z, area: 'hollow' });
      if (gate && !gate.opened) {
        setTimeout(() => {
          if (G.world.current && G.world.current.built && G.world.current.built.gate === gate) {
            gate.open(false);
            G.ui?.toast?.('Shaftbreaker\'s brand fades. The Silent Station gate grinds open.', 4);
          }
        }, 1600);
      }
      G.save?.write?.('slagjaw');
    });

    // ---------------------------------------------------------------- surfaces, minimap
    const surfaceAt = (x, z) => {
      const k = cellAt(x, z);
      if (k >= 0 && bridgeMask[k]) return 'stone';
      return noise(x * 0.15, z * 0.15, 1) > 0.62 ? 'stone' : 'ash';   // pass 8/9: cinder-ash floor, bare rock patches
    };
    const minimap = makeMinimap(nav, (x, z, w) => {
      const k = cellAt(x, z);
      if (k < 0) return [8, 6, 5];
      if (lava[k] && !rock[k] && !w) return [190, 64, 16];
      if (!w) return [22, 16, 14];
      if (bridgeMask[k]) return [110, 100, 92];
      return [74, 60, 52];
    });

    let time = 0, bubbleT = 2;
    const built = {
      group, nav, gate,
      spawn: entrances[0].spawn,
      entrances,
      waypoints: wp ? [{ id: wp.id, name: wp.name, x: wp.x, z: wp.z }] : [],
      zones,
      bounds: { minX, maxX, minZ, maxZ },
      lightSources,
      flames: kit.flames,
      surfaceAt,
      minimap,
      stats,
      floor,
      monsterLevel: F.monLevel,
      cave: { W, H, bridges: cave.bridges.length, bridgeList: cave.bridges.slice(0, 4), pathPts: pathXZ.filter((p, i) => i % 8 === 0), path: pathXZ, bridgesAll: cave.bridges, start: S, exit: E, rivers: F.rivers, lavaCells: lavaCells.length },
      update(dt, realDt) {
        time += realDt;
        lavaMat.uniforms.uTime.value = time;
        haze.userData.update(time);
        embers.update(realDt);
        if (gate) gate.update(realDt);
        bubbleT -= realDt;
        if (bubbleT <= 0 && G.player && emberPts.length) {
          bubbleT = 2.5 + Math.random() * 3;
          const p = G.player.pos;
          let best = null, bd = 400;
          for (const q of emberPts) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = q; } }
          if (best) {
            G.audio?.play?.('world_lava_bubble', { x: best.x, z: best.z });
            if (G.fx && Math.random() < 0.6) G.fx.burst('ember', best.x + (Math.random() - 0.5) * 1.5, LAVA_Y + 0.2, best.z + (Math.random() - 0.5) * 1.5, { count: 10 });
          }
        }
      },
      dispose() { offKill(); embers.dispose(); },
    };
    return built;
  },
};

// ------------------------------------------------------------------------------------------ spawn plan
/** Hollow packs: charred ghoul swarms with imps, molten knights, obsidian wardens, magma burrowers; champions,
 * one rare elite per level, Slagjaw in the L2 forge. */
SPAWN_PLANS.hollow = function populateHollow({ M, rng, zones, level }) {
  const floor = Math.max(1, Math.min(2, level | 0 || 1));
  const base = FLOORS[floor].monLevel;
  const mix = (...e) => e.filter(([, n]) => n > 0).map(([type, n]) => ({ type, n }));
  let total = 0;
  const add = (arr) => { total += arr ? arr.length : 0; return arr; };
  const maxDepth = Math.max(1, ...zones.map((z) => z.depth || 0));
  const lvAt = (z) => base + Math.round(2 * (z.depth || 0) / maxDepth);
  zones.filter((z) => z.tags.includes('pack')).forEach((z, i) => {
    const r = rng.fork('pack' + i);
    const kind = i % 3;
    let m;
    if (kind === 0) m = mix(['ghoulCharred', r.int(16, 24)], ['imp', r.int(3, 5)], ['knightMolten', r.int(1, 2)]);
    else if (kind === 1) m = mix(['knightMolten', r.int(3, 5)], ['shieldbearerObsidian', r.int(3, 4)], ['ghoulCharred', r.int(10, 14)], ['imp', 2]);
    else m = mix(['imp', r.int(7, 9)], ['ghoulCharred', r.int(12, 17)], ['shieldbearerObsidian', 1]);
    add(M.spawnPack(null, z.x, z.z, 0, { rng: r, mix: m, level: lvAt(z), spacing: 1.1 }));
    if (i % 2 === 1) add([M.spawn('burrowerMagma', z.x + r.range(-6, 6), z.z + r.range(-6, 6), { level: lvAt(z), packId: 'magma' + i, rot: r.range(0, 6.28) })]);
  });
  const fams = [['ghouls', 'ghoulCharred'], ['knights', 'knightMolten'], ['imps', 'imp'], ['wardens', 'shieldbearerObsidian']];
  zones.filter((z) => z.tags.includes('champion')).forEach((z, i) => {
    const [family, type] = fams[(i + floor) % fams.length];
    add(M.spawnElitePack(z.x, z.z, { rank: 'champion', family, type, level: lvAt(z) + 1, rng: rng.fork('champ' + i) }));
  });
  const rz = zones.find((z) => z.tags.includes('rare'));
  if (rz) add(M.spawnElitePack(rz.x, rz.z, { rank: 'rare', family: 'knights', type: 'knightMolten', name: RARES[floor], level: lvAt(rz) + 1, minionType: 'ghoulCharred', minions: 6, rng: rng.fork('rare') }));
  // L2: Slagjaw and his forge crew in front of the Ash Throne gate (once — he stays dead)
  const sz = zones.find((z) => z.id === 'slagjaw');
  if (sz && !hasFlag('slagjaw')) {
    const boss = M.spawn('slagjaw', sz.x, sz.z, { level: base + 2, packId: 'slagjaw', rot: rng.range(0, 6.28) });
    if (boss) { boss.questTarget = 'slagjaw'; add([boss]); }
    add(M.spawnPack(null, sz.x, sz.z + 2, 0, { rng: rng.fork('forge'), mix: mix(['knightMolten', 3], ['imp', 4], ['ghoulCharred', 8]), level: base + 1, packId: 'slagjaw', spacing: 1.4 }));
  }
  return total;
};

// ------------------------------------------------------------------------------------------ ground
function buildCaveGround(o) {
  const { minX, minZ, maxX, maxZ, W, H, heat, rockV, lavaV, noise } = o;
  // holes: footprints of pieces that reach below the floor (stairs down into the chasm)
  const sx = maxX - minX, sz = maxZ - minZ;
  const segX = Math.ceil(sx / 0.8), segZ = Math.ceil(sz / 0.8);
  const geo = new THREE.PlaneGeometry(sx, sz, segX, segZ);
  geo.rotateX(-PI / 2);
  geo.translate(minX + sx / 2, 0, minZ + sz / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = rockV(x, z), l = lavaV(x, z);
    let h = 0;
    for (const p of o.holes || []) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot);
      if (Math.abs(dx * c - dz * s) < p.hw && Math.abs(dx * s + dz * c) < p.hd) { h = -4; break; }
    }
    if (h < 0) { pos.setY(i, h); continue; }
    // a low ledge at the cave edge, higher rock further in: walls between the camera and the hero stay low enough
    // for the isometric view (the cutout dissolves the rest)
    if (r > 0.5) h = smoothstep(0.5, 0.68, r) * 1.3 + smoothstep(0.72, 1.05, r) * (1.2 + noise(x * 0.07, z * 0.07, 3) * 4.2) + smoothstep(0.6, 0.95, r) * (noise(x * 0.45, z * 0.45, 2) - 0.5) * 1.4;
    else if (l > 0.5) h = -smoothstep(0.5, 0.72, l) * 1.05;
    else h = (noise(x * 0.4, z * 0.4, 2) - 0.5) * 0.06;
    pos.setY(i, h);
  }
  geo.computeVertexNormals();
  // heat texture (blurred lava mask, one texel per cave cell)
  const hb = new Uint8Array(W * H * 4);
  for (let k = 0; k < W * H; k++) { hb[k * 4] = Math.round(heat[k] * 255); hb[k * 4 + 3] = 255; }
  const heatTex = new THREE.DataTexture(hb, W, H, THREE.RGBAFormat);
  heatTex.magFilter = THREE.LinearFilter; heatTex.minFilter = THREE.LinearFilter; heatTex.needsUpdate = true;
  const A = G.assets;
  const uniforms = {
    uRock: { value: A.tex('rock') }, uNoise: { value: A.tex('noise') }, uHeat: { value: heatTex },
    uMin: { value: new THREE.Vector2(minX, minZ) }, uSize: { value: new THREE.Vector2(sx, sz) },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.05 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCW; varying vec3 vCN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz; vCN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vCW; varying vec3 vCN;
        uniform sampler2D uRock, uNoise, uHeat; uniform vec2 uMin, uSize;
        float cHeat, cSteep, cObs;`)
      .replace('#include <map_fragment>', `
        vec3 an = abs(normalize(vCN));
        vec3 bw = pow(an, vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 tA = texture2D(uRock, vCW.xz * 0.21).rgb, tB = texture2D(uRock, vCW.zy * 0.21).rgb, tC = texture2D(uRock, vCW.xy * 0.21).rgb;
        vec3 tex = tB * bw.x + tA * bw.y + tC * bw.z;
        cSteep = 1.0 - smoothstep(0.55, 0.85, an.y);
        float big = texture2D(uNoise, vCW.xz * 0.013).r;
        float ob = texture2D(uNoise, vCW.xz * 0.045 + 0.31).r;
        cObs = smoothstep(0.58, 0.7, ob) * (1.0 - cSteep);
        vec3 basalt = vec3(0.15, 0.13, 0.125) * (0.7 + big * 0.6);
        vec3 obsid = vec3(0.045, 0.04, 0.05);
        vec3 cliffC = vec3(0.15, 0.115, 0.1);
        vec3 gc = mix(basalt, cliffC, cSteep);
        gc = mix(gc, obsid, cObs);
        cHeat = texture2D(uHeat, (vCW.xz - uMin) / uSize).r;
        gc = mix(gc, vec3(0.16, 0.07, 0.04), cHeat * 0.6);
        gc *= mix(1.0, 0.8, smoothstep(0.4, 2.6, vCW.y));
        diffuseColor.rgb *= gc * (tex * 1.6 + 0.2);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.26, cObs);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float n = texture2D(uNoise, vCW.xz * 0.085 + vCW.y * 0.05).r;
          float ridge = pow(1.0 - abs(n * 2.0 - 1.0), 14.0);
          float n2 = texture2D(uNoise, vCW.xz * 0.21 + 0.5).r;
          float ridge2 = pow(1.0 - abs(n2 * 2.0 - 1.0), 18.0);
          float hh = cHeat * cHeat;
          float near = smoothstep(0.12, 0.7, cHeat);
          vec3 glow = vec3(1.0, 0.3, 0.05) * (hh * 0.1 + (ridge * 1.2 + ridge2 * 0.5) * near * 0.55 + ridge * 0.02 * (1.0 - cSteep));
          // cliff faces: a dull red bounce from the floor; cliff tops: faint cooling veins (reads as rock, not void)
          float upTop = smoothstep(1.2, 3.0, vCW.y) * (1.0 - cSteep);
          glow += vec3(0.5, 0.11, 0.02) * cSteep * (1.0 - smoothstep(0.0, 3.5, vCW.y)) * 0.35;
          glow += vec3(1.0, 0.28, 0.04) * (ridge * ridge * ridge * 0.3 + ridge2 * ridge2 * 0.12) * upTop;
          glow += vec3(0.035, 0.016, 0.012) * upTop;
          float under = smoothstep(-0.15, -0.7, vCW.y);
          glow += vec3(1.0, 0.32, 0.05) * under * 0.45;
          totalEmissiveRadiance += glow;
        }`);
  };
  patchCutout(mat); // rock walls between the camera and the hero dissolve (the floor below 0.35 m never does)
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'caveGround';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

// ------------------------------------------------------------------------------------------ gate
/** The Ash Throne gate (env_hollow 'hollow_gate'): own clone so the door leaves can swing open. */
function buildGate(lib, group, nav, spot) {
  const { x, z, rot } = spot;
  const c = Math.cos(rot), s = Math.sin(rot);
  const toW = (lx, lz) => ({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
  let root = null, doorL = null, doorR = null;
  const node = lib && lib.nodes && lib.nodes.get('hollow_gate');
  if (node) {
    root = node.clone(true);
    root.position.set(x, 0, z);
    root.rotation.set(0, rot, 0);
    root.traverse((o) => { if (o.isMesh) { o.material = cutoutMaterial(o.material); o.castShadow = true; o.receiveShadow = true; } });
    doorL = root.getObjectByName('hollow_gate_door_L');
    doorR = root.getObjectByName('hollow_gate_door_R');
    group.add(root);
    for (const col of footprintColliders(node.userData && node.userData.footprint)) {
      const p = toW(col.x, col.z);
      if (col.type === 'box') nav.blockBox(p.x, p.z, col.hw, col.hd, rot + (col.rot || 0));
      else if (col.type === 'circle') nav.blockCircle(p.x, p.z, col.r);
    }
  } else {
    // procedural stand-in: two dark pillars and a slab door
    const m = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.6, emissive: 0x401004 });
    root = new THREE.Group();
    for (const lx of [-4.1, 4.1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 12, 3), m); b.position.set(lx, 6, 0); root.add(b); }
    doorL = new THREE.Mesh(new THREE.BoxGeometry(3, 8, 0.5).translate(1.5, 4, 0), m); doorL.position.set(-3, 0, 0); root.add(doorL);
    doorR = new THREE.Mesh(new THREE.BoxGeometry(3, 8, 0.5).translate(-1.5, 4, 0), m); doorR.position.set(3, 0, 0); root.add(doorR);
    root.position.set(x, 0, z); root.rotation.y = rot;
    group.add(root);
    for (const lx of [-4.1, 4.1]) { const p = toW(lx, 0); nav.blockBox(p.x, p.z, 1.3, 1.5, rot); }
  }
  // closed doors block the 6 m opening
  const doorBox = toW(0, -0.2);
  nav.blockBox(doorBox.x, doorBox.z, 3.1, 0.45, rot);
  const g = {
    opened: false, t: 0, opening: false, root,
    open(instant) {
      if (g.opened) return;
      g.opened = true;
      nav.blockBox(doorBox.x, doorBox.z, 2.9, 0.45, rot, 1);
      nav.finalize();
      if (instant) { g.t = 1; g.apply(1); return; }
      g.opening = true; g.t = 0;
      G.audio?.play?.('world_gate', { x, z });
      G.cam?.shake?.(0.25, 1.2);
      if (G.fx) { for (const lx of [-2, 0, 2]) { const p = toW(lx, 0.3); G.fx.burst('dust', p.x, 0.5, p.z, { count: 12 }); } }
    },
    apply(k) {
      const e = k * k * (3 - 2 * k);
      if (doorL) doorL.rotation.y = 1.6 * e;
      if (doorR) doorR.rotation.y = -1.6 * e;
    },
    update(dt) {
      if (!g.opening) return;
      g.t = Math.min(1, g.t + dt / 2.4);
      g.apply(g.t);
      if (g.t >= 1) g.opening = false;
    },
  };
  return g;
}
