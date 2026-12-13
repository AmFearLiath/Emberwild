// THE ASH THRONE (Brief #66, DESIGN §3/§7) — Varkhul's arena: a 7×7 platform of 4 m obsidian tiles over a lava sea,
// the Ash Throne behind its north edge, giant braziers standing in the lava, red sky glow and an ash storm.
// The floor is made of sections the boss fight changes (arena.hooks, called by G.bosses):
//   breakFloor(1) — warning cracks, then the 24 outer tiles collapse into the lava (falling fragments, splashes,
//                   nav update, actors on them are pushed to safety): the arena shrinks from 28 m to 20 m
//   raiseLava(2)  — the lava sea rises, 8 tiles of the middle ring sink and are swallowed, lava geysers erupt
// Walking onto the platform starts the fight: G.bosses.start('varkhul', {arena}). When Varkhul dies the lava cools
// and the fallen sections rise again as cooled crust (the way back to the bridge).
import * as THREE from 'three';
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary } from '../props.js';
import { buildSky } from '../terrain.js';
import { G } from '../../core/G.js';
import { HOLLOW_GLB, hasFlag, setFlag, makeLavaMaterial, makeMinimap, installHollowDebug } from './hollowKit.js';

const PI = Math.PI;
const TILE = 4;
const N = 7;                 // tiles per side
const HALF = (N * TILE) / 2; // 14 m
const LAVA_Y0 = -1.0;
const LAVA_Y1 = -0.4;
const BRIDGE_Z = 18;         // bridge centre (south)
const LAND_Z = 27;           // landing (arrival ledge)

export default {
  id: 'ashthrone',
  name: 'The Silent Station',
  subtitle: 'Seat of Ystra, Keeper of the Threshold',
  music: 'ashthrone',
  ambience: 'ashthrone',
  footstep: 'stone',
  palette: {
    fog: 0x2a0b05, fogDensity: 0.011,
    hemiSky: 0x8a3218, hemiGround: 0x180604, hemiIntensity: 0.9,
    moon: 0xff7040, moonIntensity: 1.0, moonDir: [-0.2, 0.75, -0.6],
    skyMoonDir: [0, 0.12, -1],
    exposure: 1.0,
    grading: { exposure: 1.04, contrast: 1.18, saturation: 1.0, lift: [0.014, 0.004, 0.0], gamma: [1.0, 1.0, 1.0], gain: [1.03, 0.98, 0.94], tint: 0xfff0e4, vignette: 0.5, grain: 0.045 },
    bloom: { strength: 0.62, radius: 0.55, threshold: 0.75 },
    ash: { density: 1.8, color: 0x7a625a, opacity: 0.75, wind: [2.6, 0, 1.1], fall: 0.9, size: 1.5, flutter: 0.9, emberDensity: 1.6 },
    mist: { density: 0.6, opacity: 0.08, color: 0x8a2a10, wind: [0.8, 0, 0.3], height: [0.2, 1.8] },
  },

  async build(ctx) {
    installHollowDebug();
    const { rng, group } = ctx;
    const nav = new NavGrid({ minX: -40, minZ: -40, maxX: 40, maxZ: 40, cell: 0.5, walkable: false });
    const kit = new PropKit(group, nav, rng.fork('props'));
    const lib = await loadEnvLibrary([HOLLOW_GLB]);
    const has = (id) => !!(lib && lib.has(id));
    if (lib) lib.cutout(['throne', 'throne_pillar_broken', 'rock_cave_d', 'rock_cave_e', 'rock_cave_b', 'obsidian_spike_a'].filter(has));
    const piece = (id, x, z, opts) => (has(id) ? kit.placePiece(lib.piece(id), x, z, opts) : null);
    await ctx.progress(0.2, 'Raising the throne…');

    // ---------------------------------------------------------------- floor tiles (own instanced meshes: each one can fall)
    const tiles = [];
    const tr = rng.fork('tiles');
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + TILE / 2 + i * TILE, z = -HALF + TILE / 2 + j * TILE;
      const ring = Math.max(Math.abs(i - 3), Math.abs(j - 3)); // 0 centre … 3 outer
      const midDoomed = ring === 2 && ((Math.abs(i - 3) === 2 && Math.abs(j - 3) === 2) || i === 3 || j === 3);
      tiles.push({ i, j, x, z, ring, stage: ring === 3 ? 1 : midDoomed ? 2 : 0, rot: tr.int(0, 3) * PI / 2, y: 0, state: 'solid', shake: 0, t: 0, cool: false });
    }
    // landing (3 tiles, never fall) + the bridge between it and the platform
    const landing = [-TILE, 0, TILE].map((x) => ({ i: -1, j: -1, x, z: LAND_Z, ring: 9, stage: 0, rot: tr.int(0, 3) * PI / 2, y: 0, state: 'solid', shake: 0, t: 0, landing: true }));
    const allTiles = tiles.concat(landing);
    const tilePiece = has('throne_floor_tile') ? lib.piece('throne_floor_tile') : null;
    const tileMeshes = [];
    const fragPieces = [1, 2, 3, 4].map((k) => (has(`throne_floor_tile_frag_${k}`) ? lib.piece(`throne_floor_tile_frag_${k}`) : null));
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
    if (tilePiece) {
      for (const part of tilePiece.parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, allTiles.length);
        im.castShadow = !part.glow; im.receiveShadow = true; im.name = 'throneTiles';
        im.frustumCulled = false;
        group.add(im); tileMeshes.push(im);
      }
    } else {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE - 0.05, 1.2, TILE - 0.05).translate(0, -0.6, 0), new THREE.MeshStandardMaterial({ color: 0x241a16, roughness: 0.7 }), allTiles.length);
      im.receiveShadow = true; im.castShadow = true; im.frustumCulled = false; group.add(im); tileMeshes.push(im);
    }
    const writeTile = (k) => {
      const t = allTiles[k];
      const hidden = t.state === 'gone';
      const sh = t.shake;
      _p.set(t.x + (sh ? (Math.random() - 0.5) * sh : 0), t.y + (sh ? (Math.random() - 0.5) * sh * 0.4 : 0), t.z + (sh ? (Math.random() - 0.5) * sh : 0));
      _q.setFromAxisAngle(_up, t.rot);
      _s.setScalar(hidden ? 0.0001 : 1);
      if (hidden) _p.y = -30;
      _m.compose(_p, _q, _s);
      for (const im of tileMeshes) im.setMatrixAt(k, _m);
    };
    const flushTiles = () => { for (const im of tileMeshes) im.instanceMatrix.needsUpdate = true; };
    allTiles.forEach((t, k) => writeTile(k));
    flushTiles();
    const openTile = (t, val) => nav.fillRect(t.x - TILE / 2 + 0.01, t.z - TILE / 2 + 0.01, t.x + TILE / 2 - 0.01, t.z + TILE / 2 - 0.01, val);
    for (const t of allTiles) openTile(t, 1);
    // bridge (deck walkable, parapets block)
    nav.fillRect(-1.2, HALF - 0.2, 1.2, LAND_Z - TILE / 2 + 0.2, 1);
    if (!piece('bridge_stone', 0, BRIDGE_Z, { rot: 0, sz: (LAND_Z - TILE / 2 - HALF + 1) / 8 })) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, LAND_Z - TILE / 2 - HALF + 1).translate(0, -0.3, 0), new THREE.MeshStandardMaterial({ color: 0x2a201c, roughness: 0.8 }));
      deck.position.set(0, 0, BRIDGE_Z); group.add(deck);
    }
    // the throne (north), giant braziers standing in the lava, broken pillars, rocks around the sea
    piece('throne', 0, -HALF - 4.6, { rot: 0 });
    const braziers = [[-19, -9], [19, -9], [-19, 9], [19, 9]];
    const lightSources = [];
    for (const [x, z] of braziers) {
      const rec = piece('throne_brazier_giant', x, z, { rot: rng.range(0, PI * 2), y: -0.7, noCollide: true });
      const L = rec && lib.piece('throne_brazier_giant').lights[0];
      const lp = L ? rec.toWorld(L.p[0], L.p[2]) : { x, z };
      const ly = L ? L.p[1] - 0.7 : 4.2;
      lightSources.push({ x: lp.x, y: ly, z: lp.z, color: 0xff8a3a, intensity: 46, distance: 22, flicker: 0.2, priority: 1.5 });
      kit.addFlame({ x: lp.x, y: ly - 0.2, z: lp.z, scale: 2.2 });
    }
    for (const [x, z, r] of [[-22, -16, 0.4], [22, -15, 2.0], [-23, 14, 1.2], [24, 16, 2.6]]) piece('throne_pillar_broken', x, z, { rot: r, y: -0.8, noCollide: true });
    const rr = rng.fork('rocks');
    for (let a = 0; a < 26; a++) {
      const ang = (a / 26) * PI * 2 + rr.range(-0.08, 0.08), d = rr.range(31, 38);
      const x = Math.sin(ang) * d, z = Math.cos(ang) * d;
      if (z > 20 && Math.abs(x) < 9) continue; // keep the bridge view open
      piece(rr.pick(['rock_cave_d', 'rock_cave_e', 'rock_cave_b', 'obsidian_spike_a']), x, z, { rot: rr.range(0, PI * 2), scale: rr.range(1.4, 2.4), y: -1.0, noCollide: true });
    }
    // the landing's back wall: cave mouth rocks behind the arrival ledge
    // the way back: a second bridge runs south from the ledge into a cave mouth (exit trigger at its far end)
    piece('bridge_stone', 0, LAND_Z + 6, { rot: 0 });
    nav.fillRect(-1.2, LAND_Z + TILE / 2 - 0.2, 1.2, LAND_Z + 9.5, 1);
    for (const [x, z, r, id] of [[-4.2, LAND_Z + 9, 0.35, 'rock_cave_e'], [4.2, LAND_Z + 9, -0.35, 'rock_cave_e'], [-2.4, LAND_Z + 12, 0.2, 'rock_cave_d'], [2.6, LAND_Z + 12.5, 1.8, 'rock_cave_d'], [-9, LAND_Z + 5, 0.6, 'rock_cave_e'], [9, LAND_Z + 5, -0.6, 'rock_cave_e']]) {
      piece(id, x, z, { rot: r, scale: 1.0, y: -0.9, noCollide: true });
    }
    piece('rock_cave_a', -7.2, LAND_Z + 0.5, { rot: 0.4, scale: 0.9, noCollide: true });
    piece('rock_cave_f', 7.2, LAND_Z + 0.5, { rot: 2.2, scale: 0.9, noCollide: true });
    nav.blockCircle(-7.2, LAND_Z + 0.5, 1.6); nav.blockCircle(7.2, LAND_Z + 0.5, 1.6);
    await ctx.progress(0.5, 'Stirring the lava sea…');
    const stats = kit.build();
    stats.envKit = !!lib;

    // ---------------------------------------------------------------- lava sea + sky
    const lavaMat = makeLavaMaterial({ scale: 0.8, heat: 0.9, crust: -0.07 });
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(220, 220, 1, 1).rotateX(-PI / 2), lavaMat.material);
    lava.position.y = LAVA_Y0; lava.name = 'lavaSea';
    group.add(lava);
    const sky = buildSky({ horizon: 0x4a1206, zenith: 0x0c0302, moonDir: this.palette.skyMoonDir, moonColor: 0xff5a20 });
    group.add(sky);
    // lava glow lights around the platform edge
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * PI * 2 + PI / 8;
      lightSources.push({ x: Math.sin(ang) * 18, y: 1.0, z: Math.cos(ang) * 18, color: 0xff4a12, intensity: 22, distance: 16, flicker: 0.12, priority: 0.9 });
    }
    lightSources.push({ x: 0, y: 8, z: -HALF - 6, color: 0xff6a2a, intensity: 40, distance: 18, flicker: 0.1, priority: 1.4 }); // throne seal
    lightSources.push({ x: 0, y: 2.5, z: LAND_Z + 10, color: 0xff7a3a, intensity: 14, distance: 9, flicker: 0.15, priority: 1.1 }); // cave mouth

    // ---------------------------------------------------------------- arena hooks
    const fragGroup = new THREE.Group(); fragGroup.name = 'throneFrags';
    group.add(fragGroup);
    const falling = [];
    const geysers = { on: false, t: 2 };
    const state = { stage: 0, lavaY: LAVA_Y0, lavaTarget: LAVA_Y0, started: false, cooled: false, time: 0 };
    const arena = {
      x: 0, z: -1, r: 13.5,
      spawn: { x: 0, z: -7 },
      level: 22,
      center: { x: 0, z: 0 },
      debrisSpots: [],
      exits: [{ x: 0, z: LAND_Z + 8.6 }],
      tiles: allTiles,
      hooks: null,
    };
    for (let a = 0; a < 10; a++) { const ang = rng.range(0, PI * 2), d = rng.range(3, 11); arena.debrisSpots.push({ x: Math.sin(ang) * d, z: Math.cos(ang) * d }); }
    const pushToSafety = () => {
      const list = [G.player, ...((G.monsters && G.monsters.list) || []), arena.boss];
      for (const a of list) {
        if (!a || !a.pos || a.alive === false) continue;
        if (nav.isWalkable(a.pos.x, a.pos.z, 0.3)) continue;
        const s = nav.nearestWalkable(a.pos.x, a.pos.z, a.radius || 0.45, 14);
        if (!s) continue;
        if (a === G.player) { a.placeAt(s.x, s.z, a.rot); } else { a.pos.x = s.x; a.pos.z = s.z; }
      }
    };
    const warn = (list, dur) => {
      for (const t of list) {
        t.state = 'warn'; t.t = 0; t.warnDur = dur;
        if (G.fx && G.fx.telegraph) { const h = G.fx.telegraph('rect', { x: t.x, z: t.z, width: TILE - 0.2, length: TILE - 0.2, dir: 0, delay: dur }); t.tele = h; }
      }
    };
    const splash = (x, z, big) => {
      if (!G.fx) return;
      G.fx.burst('fire', x, state.lavaY + 0.2, z, { count: big ? 18 : 8 });
      if (big) G.fx.lightFlash?.(x, 1, z, 0xff6a1a, 30, 10, 0.4);
    };
    const dropTile = (t) => {
      t.state = 'gone'; t.shake = 0;
      if (t.tele) { try { t.tele.remove(); } catch (e) { /* already resolved */ } t.tele = null; }
      openTile(t, 0);
      const k = allTiles.indexOf(t);
      writeTile(k);
      // fragments
      _q.setFromAxisAngle(_up, t.rot);
      const tm = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), _q, new THREE.Vector3(1, 1, 1));
      const out = { x: Math.sign(t.x) * (Math.abs(t.x) > Math.abs(t.z) ? 1 : 0.3), z: Math.sign(t.z) * (Math.abs(t.z) >= Math.abs(t.x) ? 1 : 0.3) };
      for (let f = 0; f < 4; f++) {
        const fp = fragPieces[f];
        if (!fp) continue;
        const rest = (fp.extras && fp.extras.rest) || [((f & 1) ? 1 : -1), -0.6, ((f & 2) ? 1 : -1)];
        const pos = new THREE.Vector3(rest[0], rest[1], rest[2]).applyMatrix4(tm);
        const g = new THREE.Group();
        for (const part of fp.parts) { const mm = new THREE.Mesh(part.geo, part.mat); mm.castShadow = true; g.add(mm); }
        g.position.copy(pos); g.quaternion.copy(_q);
        falling.push({ g, vx: out.x * rng.range(0.5, 2.2) + rng.range(-0.6, 0.6), vy: rng.range(0.5, 2.5), vz: out.z * rng.range(0.5, 2.2) + rng.range(-0.6, 0.6), sx: rng.range(-1.6, 1.6), sz: rng.range(-1.6, 1.6), delay: f * 0.05, splashed: false, t: 0 });
        fragGroup.add(g);
      }
      if (!fragPieces[0]) falling.push({ g: null, t: 0 });
      splash(t.x, t.z, true);
    };
    const shrink = (r) => { arena.r = r; };
    const hooks = {
      /** Stage 1: the outer ring collapses (≈1.4 s of warning, then the tiles fall in a wave). */
      breakFloor(stage = 1) {
        if (state.stage >= 1 && stage <= 1) return false;
        state.stage = Math.max(state.stage, 1);
        const list = tiles.filter((t) => t.stage === 1 && t.state === 'solid');
        warn(list, 1.4);
        G.cam?.shake?.(0.35, 1.4);
        G.audio?.play?.('boss_varkhul_floor_break', { x: 0, z: 0 });
        G.audio?.play?.('world_quake', { x: 0, z: 0 });
        shrink(9.5);
        return true;
      },
      /** Stage 2: the lava sea rises, eight middle-ring tiles sink, geysers erupt. */
      raiseLava(stage = 2) {
        if (state.stage >= 2) return false;
        if (state.stage < 1) { for (const t of tiles) if (t.stage === 1 && t.state === 'solid') dropTile(t); flushTiles(); nav.finalize(); }
        state.stage = 2;
        state.lavaTarget = LAVA_Y1;
        const list = tiles.filter((t) => t.stage === 2 && t.state === 'solid');
        warn(list, 1.8);
        for (const t of list) t.sink = true;
        geysers.on = true; geysers.t = 1.5;
        lavaMat.uniforms.uHeat.value = 0.95;
        G.cam?.shake?.(0.3, 2.0);
        G.audio?.play?.('boss_varkhul_lava_rise', { x: 0, z: 0 });
        shrink(7.5);
        return true;
      },
      flood: null,
      debrisSpots: arena.debrisSpots,
      exits: arena.exits,
      /** After Varkhul: the lava cools and sinks back, the fallen sections rise as cooled crust. */
      cool() {
        if (state.cooled) return;
        state.cooled = true;
        geysers.on = false;
        state.lavaTarget = LAVA_Y0;
        lavaMat.uniforms.uHeat.value = 0.6;
        for (const t of tiles) if (t.state === 'gone' || t.state === 'sinking' || t.state === 'warn') { t.state = 'rising'; t.y = -1.6; t.t = 0; t.shake = 0; if (t.tele) { try { t.tele.remove(); } catch (e) { /* */ } t.tele = null; } }
      },
    };
    arena.hooks = hooks;

    // dying mid-fight respawns the hero on the arrival ledge (area checkpoint): once the outer ring has fallen, the south
    // column rises again as cooled crust so the way back to the fight is open
    const offRespawn = G.events.on('player:respawn', () => {
      if (!G.world.current || G.world.current.built.arena !== arena || state.stage < 1 || state.cooled) return;
      let n = 0;
      for (const t of tiles) {
        if (t.i !== 3 || t.j < 5) continue;
        if (t.state === 'gone' || t.state === 'sinking' || t.state === 'warn') { t.state = 'rising'; t.y = Math.min(t.y, -1.6); t.t = 0; t.shake = 0; t.sink = false; if (t.tele) { try { t.tele.remove(); } catch (e) { /* */ } t.tele = null; } n++; }
      }
      if (n) G.ui?.toast?.('Cooling crust rises from the lava: a path back to the throne.', 3.5);
    });
    const offBoss = G.events.on('boss:defeated', (e) => {
      if (e && (e.id === 'varkhul' || e.boss === 'varkhul')) { setFlag('varkhul'); G.save?.write?.('varkhul'); }
      if (e && (e.id === 'varkhul' || e.boss === 'varkhul')) setTimeout(() => { if (G.world.current && G.world.current.built && G.world.current.built.arena === arena) hooks.cool(); }, 2500);
    });

    const tryStart = () => {
      if (state.started || hasFlag('varkhul')) return;
      const p = G.player;
      if (!p || G.state !== 'playing') return;
      if (p.pos.z > HALF - 1 || Math.abs(p.pos.x) > HALF) return;
      state.started = true;
      if (G.bosses && typeof G.bosses.start === 'function') {
        try { arena.boss = G.bosses.start('varkhul', { arena, level: 22 }); } catch (e) { console.error('[ashthrone] boss start failed', e); }
      }
    };

    // ---------------------------------------------------------------- minimap, entrances, zones
    nav.finalize();
    const minimap = makeMinimap(nav, (x, z, w) => (w ? [92, 70, 60] : (Math.abs(x) < 40 && Math.abs(z) < 40 ? [150, 46, 12] : [10, 6, 5])));
    const surfaceAt = () => 'stone';
    const built = {
      group, nav, arena,
      spawn: { x: 0, z: LAND_Z - 0.5, rot: PI },
      entrances: [
        { id: 'hollow', to: 'hollow', level: 2, x: 0, z: LAND_Z + 8.6, r: 1.5, spawn: { x: 0, z: LAND_Z - 0.6, rot: PI }, hint: 'The way back is cut off.' },
      ],
      passages: { uldrun: { x: 0, z: -12.5, r: 2.6 } },
      zones: [{ id: 'varkhul', x: 0, z: -2, r: 10, tags: ['boss', 'arena'] }, { id: 'landing', x: 0, z: LAND_Z, r: 4, tags: ['arrival'] }],
      bounds: { minX: -30, maxX: 30, minZ: -30, maxZ: 38 },
      lightSources,
      flames: kit.flames,
      surfaceAt,
      minimap,
      stats,
      update(dt, realDt) {
        state.time += realDt;
        lavaMat.uniforms.uTime.value = state.time;
        tryStart();
        // lava level
        if (Math.abs(state.lavaY - state.lavaTarget) > 0.001) {
          const sp = state.lavaTarget > state.lavaY ? 0.22 : 0.35;
          state.lavaY += Math.sign(state.lavaTarget - state.lavaY) * Math.min(Math.abs(state.lavaTarget - state.lavaY), sp * dt);
          lava.position.y = state.lavaY;
        }
        // tiles
        let dirty = false, navDirty = false;
        for (let k = 0; k < allTiles.length; k++) {
          const t = allTiles[k];
          const was = dirty; dirty = false;
          if (t.state === 'warn') {
            t.t += dt;
            t.shake = 0.04 + 0.12 * (t.t / t.warnDur);
            dirty = true;
            if (t.t >= t.warnDur) {
              if (t.sink) { t.state = 'sinking'; t.t = 0; openTile(t, 0); navDirty = true; if (t.tele) { try { t.tele.remove(); } catch (e) { /* */ } t.tele = null; } }
              else { dropTile(t); navDirty = true; }
            }
          } else if (t.state === 'sinking') {
            t.t += dt; t.shake = 0.06; t.y = -t.t * 0.7; dirty = true;
            if (Math.random() < dt * 3) splash(t.x + (Math.random() - 0.5) * 3, t.z + (Math.random() - 0.5) * 3, false);
            if (t.y < -1.7) { t.state = 'gone'; t.shake = 0; }
          } else if (t.state === 'rising') {
            t.t += dt; t.y = Math.min(0, -1.6 + t.t * 0.6); dirty = true;
            if (t.y >= 0) { t.state = 'solid'; t.y = 0; openTile(t, 1); navDirty = true; }
          }
          if (dirty) writeTile(k);
          dirty = dirty || was;
        }
        if (dirty) flushTiles();
        if (navDirty) { nav.finalize(); pushToSafety(); }
        // fragments
        for (let i = falling.length - 1; i >= 0; i--) {
          const f = falling[i];
          if (!f.g) { falling.splice(i, 1); continue; }
          if (f.delay > 0) { f.delay -= dt; continue; }
          f.t += dt;
          const inLava = f.g.position.y < state.lavaY;
          f.vy -= (inLava ? 1.5 : 16) * dt;
          if (inLava) { f.vy = Math.max(f.vy, -0.9); f.vx *= 0.92; f.vz *= 0.92; if (!f.splashed) { f.splashed = true; splash(f.g.position.x, f.g.position.z, false); } }
          f.g.position.x += f.vx * dt; f.g.position.y += f.vy * dt; f.g.position.z += f.vz * dt;
          f.g.rotation.x += f.sx * dt * (inLava ? 0.2 : 1); f.g.rotation.z += f.sz * dt * (inLava ? 0.2 : 1);
          if (f.g.position.y < state.lavaY - 2.5 || f.t > 7) { fragGroup.remove(f.g); falling.splice(i, 1); }
        }
        // geysers (rare and far out before the lava rises, frequent and close after)
        {
          geysers.t -= dt;
          if (geysers.t <= 0) {
            geysers.t = geysers.on ? 1.2 + Math.random() * 1.8 : 5 + Math.random() * 5;
            const ang = Math.random() * PI * 2, d = geysers.on ? 12 + Math.random() * 9 : 20 + Math.random() * 12;
            const x = Math.sin(ang) * d, z = Math.cos(ang) * d;
            if (G.fx) {
              G.fx.burst('fire', x, state.lavaY + 0.3, z, { count: 26, scale: 1.8 });
              G.fx.burst('ember', x, state.lavaY + 0.5, z, { count: 20 });
              G.fx.column?.(x, z, { color: 0xff5a1a, dur: 1.1, height: 9, width: 1.6, intensity: 1.2 });
              G.fx.lightFlash?.(x, 2, z, 0xff6a20, 40, 14, 0.6);
            }
            G.audio?.play?.('boss_varkhul_geyser', { x, z });
          }
        }
      },
      dispose() { offBoss(); offRespawn(); try { uldrunGate?.remove?.(); } catch (e) {} },
    };
    const uldrunGate = G.interact?.add?.({
      id: 'ashthrone_to_uldrun',
      x: 0, z: -12.5, r: 2.6, y: 1.5,
      label: 'Abstieg nach Uldrun (Kristallhalle)',
      sub: 'Schwelle betreten [F]',
      color: '#8fd8ff',
      onUse: () => {
        const can = G.quests?.state?.('beyondTheVeil') === 'done'
          || G.quests?.state?.('songFromTheDeep') === 'active'
          || G.quests?.state?.('songFromTheDeep') === 'done'
          || G.unlocks?.has?.('feat_uldrun_access');
        if (!can) {
          G.ui?.toast?.('Die Schwelle nach Uldrun ist noch versiegelt. Folge den Fäden über Ardun.');
          return;
        }
        G.world?.load?.('uldrun', { from: 'ashthrone' });
      },
    });
    return built;
  },
};
