// RIFT (Brief #91, DESIGN §3): a random seeded dungeon — rooms and corridors on the catacomb 2 m grid
// (src/rift/riftGen.js), dressed with one of three tilesets (crypt / ossuary / obsidian abyss) from the env_catacombs +
// env_hollow kits, violet grading, floating rift shards, music 'rift'. Monsters, the timer, the progress bar and the
// guardian are run by G.rift (src/rift/index.js) on area:enter. North = −Z; the camera looks from +X/+Z, so south and
// east walls are the low kit variants.
import * as THREE from 'three';
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary } from '../props.js';
import { generateRiftLayout, RIFT_TILESETS } from '../../rift/riftGen.js';
import { G } from '../../core/G.js';

const PI = Math.PI;
const KITS = ['assets/models/env_catacombs.glb', 'assets/models/env_hollow.glb'];

export default {
  id: 'rift',
  name: 'The Rift',
  subtitle: 'A wound in the world',
  music: 'rift',
  ambience: 'rift',
  footstep: 'stone',
  palette: {
    fog: 0x1a1426, fogDensity: 0.021,
    hemiSky: 0x6a58a0, hemiGround: 0x1c1626, hemiIntensity: 1.55,
    moon: 0xa894e8, moonIntensity: 2.6, moonDir: [-0.5, 0.75, 0.42],
    exposure: 1.0,
    grading: { exposure: 1.06, contrast: 1.14, saturation: 0.92, lift: [0.014, 0.004, 0.024], gamma: [1.0, 1.02, 0.98], gain: [1.0, 0.93, 1.07], tint: 0xece0ff, vignette: 0.52, grain: 0.05 },
    bloom: { strength: 0.85, radius: 0.5, threshold: 0.74 },
    ash: { density: 0.55, color: 0x9c84d8, opacity: 0.55, wind: [0.25, 0.12, 0.18], fall: 0.12, size: 1.2, flutter: 0.9, emberDensity: 0.35, emberColor: 0x9a66ff },
    mist: { density: 1, opacity: 0.11, color: 0x4a3a78, wind: [0.2, 0, 0.1], height: [0.3, 1.8] },
  },

  async build(ctx) {
    const { rng, group } = ctx;
    const layout = generateRiftLayout(rng.fork('layout'), { size: 50, rooms: rng.fork('rooms').int(11, 14) });
    const tsId = (G.rift && G.rift.pendingTileset) || rng.fork('tileset').pick(Object.keys(RIFT_TILESETS));
    const ts = RIFT_TILESETS[tsId] || RIFT_TILESETS.crypt;
    const { W, H, cell, minX, minZ, isFloor, cellToWorld } = layout;
    await ctx.progress(0.1, 'Tearing the veil…');

    // ---------------------------------------------------------------- nav: blocked everywhere, floor cells carved
    const nav = new NavGrid({ minX, minZ, maxX: minX + W * cell, maxZ: minZ + H * cell, cell: 0.5, walkable: false });
    for (const [i, j] of layout.floorCells) {
      const x0 = minX + i * cell, z0 = minZ + j * cell;
      nav.fillRect(x0, z0, x0 + cell, z0 + cell, 1);
    }

    const kit = new PropKit(group, nav, rng);
    const lib = await loadEnvLibrary(KITS);
    const lights = [];
    const flames = [];
    let shards = null;
    if (lib) {
      const has = (id) => lib.has(id);
      const floors = ts.floors.filter(has);
      const walls = ts.walls.filter(has);
      const tallIds = [...new Set([...walls, ts.post, ts.pillar].filter(has))];
      lib.tint([...walls, ts.post, ts.low, ts.lowPost].filter(has), ts.wallTint);
      lib.tint(floors, ts.floorTint);
      lib.cutout(tallIds);
      const fr = rng.fork('floors');
      // floors
      if (floors.length) {
        for (const [i, j] of layout.floorCells) {
          const c = cellToWorld(i, j);
          kit.placePiece(lib.piece(fr.pick(floors)), c.x, c.z, { rot: fr.int(0, 3) * PI / 2, noCollide: true });
        }
      }
      // walls on every floor/void edge; posts on corner vertices
      const wr = rng.fork('walls');
      const posts = new Map(); // vertex key → {x, z, tall, h, v}
      const touch = (vi, vj, tall, horiz) => {
        const k = vi + ',' + vj;
        let p = posts.get(k);
        if (!p) { p = { x: minX + vi * cell, z: minZ + vj * cell, tall: false, h: false, v: false }; posts.set(k, p); }
        p.tall = p.tall || tall; if (horiz) p.h = true; else p.v = true;
      };
      const placeWall = (piece, x, z, rot) => {
        const rec = kit.placePiece(piece, x, z, { rot });
        // candle niches carry their own lights (piece-local extras)
        if (piece.lights && piece.lights.length && lights.length < 26 && wr.chance(0.6)) {
          const L = piece.lights[0];
          const w = rec.toWorld(L.p[0], L.p[2]);
          lights.push({ x: w.x, y: L.p[1], z: w.z, color: 0xffa860, intensity: 14, distance: 8, flicker: 0.12, priority: 0.6 });
        }
      };
      const wallPiece = (tall) => (tall ? lib.piece(wr.pick(walls)) : lib.piece(ts.low));
      for (const [i, j] of layout.floorCells) {
        const c = cellToWorld(i, j);
        if (!isFloor(i, j - 1)) { const p = wallPiece(true); if (p) placeWall(p, c.x, c.z - 1, 0); touch(i, j, true, true); touch(i + 1, j, true, true); }
        if (!isFloor(i - 1, j)) { const p = wallPiece(true); if (p) placeWall(p, c.x - 1, c.z, PI / 2); touch(i, j, true, false); touch(i, j + 1, true, false); }
        if (!isFloor(i, j + 1)) { const p = wallPiece(false); if (p) placeWall(p, c.x, c.z + 1, PI); touch(i, j + 1, false, true); touch(i + 1, j + 1, false, true); }
        if (!isFloor(i + 1, j)) { const p = wallPiece(false); if (p) placeWall(p, c.x + 1, c.z, -PI / 2); touch(i + 1, j, false, false); touch(i + 1, j + 1, false, false); }
      }
      for (const p of posts.values()) {
        if (!(p.h && p.v)) continue; // straight runs need no post
        const piece = lib.piece(p.tall ? ts.post : ts.lowPost);
        if (piece) kit.placePiece(piece, p.x, p.z, { rot: 0 });
      }
      await ctx.progress(0.45, 'Raising the bones of the rift…');

      // props against the walls + pillars in big rooms
      const pr = rng.fork('props');
      const propIds = ts.props.filter(has);
      for (const r of layout.rooms) {
        if (r.kind === 'start') continue;
        const n = pr.int(2, 4);
        for (let t = 0, placed = 0; t < 14 && placed < n && propIds.length; t++) {
          // a border cell whose outer neighbour is a wall (never a corridor mouth)
          const side = pr.int(0, 1); // 0 north row, 1 west column (the far walls)
          let i, j, rot;
          if (side === 0) { i = r.i0 + pr.int(1, r.w - 2); j = r.j0; if (isFloor(i, j - 1) || isFloor(i - 1, j - 1) || isFloor(i + 1, j - 1)) continue; rot = 0; }
          else { i = r.i0; j = r.j0 + pr.int(1, r.h - 2); if (isFloor(i - 1, j) || isFloor(i - 1, j - 1) || isFloor(i - 1, j + 1)) continue; rot = PI / 2; }
          const c = cellToWorld(i, j);
          const id = pr.pick(propIds);
          const piece = lib.piece(id);
          if (!piece) continue;
          const off = side === 0 ? { x: 0, z: -0.15 } : { x: -0.15, z: 0 };
          const rec = kit.placePiece(piece, c.x + off.x, c.z + off.z, { rot: rot + pr.range(-0.2, 0.2) });
          if (piece.lights && piece.lights.length && lights.length < 30) {
            const L = piece.lights[0];
            const w = rec.toWorld(L.p[0], L.p[2]);
            lights.push({ x: w.x, y: L.p[1], z: w.z, color: 0xff8a40, intensity: 22, distance: 10, flicker: 0.15, priority: 0.7 });
          }
          placed++;
        }
        if (r.w >= 8 && r.h >= 8 && lib.has(ts.pillar)) {
          for (const [a, b] of [[2, 2], [r.w - 3, 2], [2, r.h - 3], [r.w - 3, r.h - 3]]) {
            const c = cellToWorld(r.i0 + a, r.j0 + b);
            kit.placePiece(lib.piece(ts.pillar), c.x + 1, c.z + 1, { rot: pr.int(0, 3) * PI / 2 });
          }
        }
      }
    }
    await ctx.progress(0.6, 'Binding the shards…');
    const stats = kit.build();
    // floor tiles never need to cast shadows (they only receive): saves the shadow passes ~200k triangles
    group.traverse((o) => { if (o.isMesh && /\|(cat_floor|hollow_floor)/.test(o.name)) o.castShadow = false; });
    stats.tileset = tsId;
    stats.envKit = !!lib;

    // ---------------------------------------------------------------- the void below + floating shards
    const voidMat = new THREE.MeshStandardMaterial({ color: 0x0b0812, roughness: 1, metalness: 0 });
    const voidPlane = new THREE.Mesh(new THREE.PlaneGeometry(W * cell + 80, H * cell + 80), voidMat);
    voidPlane.rotation.x = -PI / 2; voidPlane.position.y = -0.32;
    voidPlane.receiveShadow = true;
    group.add(voidPlane);
    if (!lib) {
      // procedural fallback floor (no env kit): one merged quad per floor cell
      const g = new THREE.PlaneGeometry(cell, cell);
      g.rotateX(-PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x3a3448, roughness: 0.9, map: G.assets.tex('stone') });
      const im = new THREE.InstancedMesh(g, floorMat, layout.floorCells.length);
      const M = new THREE.Matrix4();
      layout.floorCells.forEach(([i, j], k) => { const c = cellToWorld(i, j); M.makeTranslation(c.x, 0, c.z); im.setMatrixAt(k, M); });
      im.receiveShadow = true;
      group.add(im);
    }
    // rift shards: violet crystals hovering over every room (one instanced mesh), slowly turning; each room's heart
    // glows with a violet light
    const sr = rng.fork('shards');
    const shardList = [];
    for (const r of layout.rooms) {
      const n = r.kind === 'heart' ? 6 : sr.int(1, 3);
      for (let k = 0; k < n; k++) {
        shardList.push({ x: r.x + sr.range(-r.w * 0.6, r.w * 0.6), z: r.z + sr.range(-r.h * 0.6, r.h * 0.6), y: sr.range(3.2, 5.2), s: sr.range(0.35, 0.8), ph: sr.range(0, 6.28) });
      }
      lights.push({ x: r.x, y: 4.5, z: r.z, color: ts.crystal, intensity: r.kind === 'heart' ? 46 : 30, distance: r.kind === 'heart' ? 20 : 15, flicker: 0.04, priority: 0.8 });
    }
    const shardGeo = new THREE.OctahedronGeometry(1, 0);
    shardGeo.scale(0.55, 1.6, 0.55);
    const shardMat = new THREE.MeshStandardMaterial({ color: 0x2a1a48, emissive: new THREE.Color(ts.crystal), emissiveIntensity: 2.4, roughness: 0.3, metalness: 0.1 });
    shards = new THREE.InstancedMesh(shardGeo, shardMat, shardList.length);
    shards.castShadow = false;
    group.add(shards);
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
    let shardT = 0;
    const updateShards = (dt) => {
      shardT += dt;
      for (let k = 0; k < shardList.length; k++) {
        const s = shardList[k];
        _e.set(0.25 * Math.sin(shardT * 0.6 + s.ph), shardT * 0.5 + s.ph, 0.2 * Math.cos(shardT * 0.4 + s.ph));
        _q.setFromEuler(_e);
        _p.set(s.x, s.y + Math.sin(shardT * 0.9 + s.ph) * 0.25, s.z);
        _s.setScalar(s.s);
        _m.compose(_p, _q, _s);
        shards.setMatrixAt(k, _m);
      }
      shards.instanceMatrix.needsUpdate = true;
    };
    updateShards(0);
    shards.computeBoundingSphere();
    shards.boundingSphere.radius += 6;

    await ctx.progress(0.9, 'Finding the paths…');
    nav.finalize();
    const minimap = makeMinimap(layout);
    const start = layout.start;
    const sp = cellToWorld(start.i0 + (start.w >> 1), start.j0 + (start.h >> 1));
    return {
      group, nav,
      spawn: { x: sp.x, z: sp.z, rot: PI },
      entrances: [],
      waypoints: [],
      layout, tileset: tsId, tilesetName: ts.name,
      zones: layout.rooms.map((r, k) => ({ id: 'room' + k, x: r.x, z: r.z, r: Math.min(r.w, r.h) * cell * 0.45, tags: ['room', r.kind], room: r })),
      bounds: { minX, maxX: minX + W * cell, minZ, maxZ: minZ + H * cell },
      lightSources: lights,
      flames,
      surfaceAt: () => 'stone',
      minimap,
      stats,
      update(dt) { if (shards) updateShards(dt); },
      dispose() { shardGeo.dispose(); shardMat.dispose(); voidMat.dispose(); voidPlane.geometry.dispose(); },
    };
  },
};

function makeMinimap(layout) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(14,10,20)';
  g.fillRect(0, 0, size, size);
  const span = layout.W * layout.cell;
  const k = size / span;
  g.fillStyle = 'rgb(84,70,110)';
  for (const [i, j] of layout.floorCells) g.fillRect(Math.floor(i * layout.cell * k), Math.floor(j * layout.cell * k), Math.ceil(layout.cell * k), Math.ceil(layout.cell * k));
  return { canvas: c, minX: layout.minX, minZ: layout.minZ, size: span };
}
