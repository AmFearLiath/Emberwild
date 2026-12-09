// THE BELL TOWER (Brief #64, DESIGN §3/§7) — the Bell Warden's arena inside the chapel tower of the Grey Fields:
// env_belltower.glb ring (round floor with the Ember sigil, 12 curved wall segments — low ruined ones on the camera
// side —, clustered pillars, rafters with pulleys, the curved stair), the giant cracked bell hanging under the
// rafters, moonlight shafts through the lancet windows (+ a low moon key light casting window-shaped pools), candles.
// Walking toward the centre starts the fight: G.bosses.start('bellWarden', {arena}); arena.debrisSpots = where roof
// debris falls in phase 2. The door on the south-east side leads back to the Grey Fields.
import * as THREE from 'three';
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary, propMaterial } from '../props.js';
import { patchCutout } from '../../render/occlusion.js';
import { G } from '../../core/G.js';
import { BELLTOWER_GLB, hasFlag, setFlag, makeMinimap, installHollowDebug } from './hollowKit.js';

const PI = Math.PI;
const R_FLOOR = 13.2;
/** Segment yaws on the camera side (camera yaw 45°: it looks from +X/+Z) get the low ruined wall. */
const LOW = new Set([11, 0, 1, 2, 3, 4]);
const DOOR_SEG = 2;          // gap in the ring (yaw 60°) → door to the Grey Fields
const DOOR_YAW = DOOR_SEG * PI / 6;
const MOON_DIR = [-0.62, 0.45, -0.64]; // light comes FROM -X/-Z (through the tall far windows)

export default {
  id: 'belltower',
  name: 'The Chiming Tower',
  subtitle: 'The bell still tolls for no one',
  music: 'belltower',
  ambience: 'belltower',
  footstep: 'stone',
  palette: {
    fog: 0x0b0d14, fogDensity: 0.012,
    hemiSky: 0x4a5878, hemiGround: 0x14120e, hemiIntensity: 0.6,   // pass 8/9: less flat fill, deeper shadows
    moon: 0xb0c0f0, moonIntensity: 2.6, moonDir: MOON_DIR,
    exposure: 1.0,
    grading: { exposure: 1.0, contrast: 1.22, saturation: 0.82, lift: [0.006, 0.009, 0.016], gamma: [1.0, 1.0, 0.99], gain: [0.98, 1.0, 1.03], tint: 0xeef2ff, vignette: 0.5, grain: 0.045 },
    bloom: { strength: 0.7, radius: 0.5, threshold: 0.82 },
    ash: { density: 0.35, color: 0x9a9ca8, opacity: 0.5, wind: [0.3, -0.1, 0.25], fall: 0.25, size: 1.1, flutter: 0.4, emberDensity: 0 },
    mist: { density: 0.6, opacity: 0.07, color: 0x5a6688, wind: [0.15, 0, 0.1], height: [0.2, 1.4] },
  },

  async build(ctx) {
    installHollowDebug();
    const { rng, group } = ctx;
    const nav = new NavGrid({ minX: -20, minZ: -20, maxX: 20, maxZ: 20, cell: 0.5, walkable: false });
    nav.blockCircle(0, 0, R_FLOOR - 0.4, 1);
    const kit = new PropKit(group, nav, rng.fork('props'));
    const lib = await loadEnvLibrary([BELLTOWER_GLB]);
    const has = (id) => !!(lib && lib.has(id));
    if (lib) lib.cutout(['tower_wall_segment', 'tower_pillar', 'tower_rafter_beams'].filter(has));
    const piece = (id, x, z, opts) => (has(id) ? kit.placePiece(lib.piece(id), x, z, opts) : null);
    const pr = rng.fork('place');
    await ctx.progress(0.2, 'Climbing the tower…');

    // ---------------------------------------------------------------- ring
    if (!piece('tower_floor', 0, 0, { rot: 0 })) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(R_FLOOR, R_FLOOR, 0.3, 48).translate(0, -0.15, 0), propMaterial('stone'));
      f.receiveShadow = true; group.add(f);
    }
    for (let k = 0; k < 12; k++) {
      if (k === DOOR_SEG) continue;
      const yaw = k * PI / 6;
      const id = LOW.has(k) ? 'tower_wall_segment_low' : 'tower_wall_segment';
      if (!piece(id, 0, 0, { rot: yaw })) {
        const a0 = yaw - PI / 12, a1 = yaw + PI / 12;
        nav.blockSegment(Math.sin(a0) * 13.7, Math.cos(a0) * 13.7, Math.sin(a1) * 13.7, Math.cos(a1) * 13.7, 0.5);
      }
    }
    // pillars at the joints on the far side (r 13)
    for (let k = 0; k < 12; k++) {
      const a = k * PI / 6 + PI / 12;
      const segA = k, segB = (k + 1) % 12;
      if (LOW.has(segA) && LOW.has(segB)) continue;
      piece('tower_pillar', Math.sin(a) * 12.9, Math.cos(a) * 12.9, { rot: pr.range(0, PI) });
    }
    for (const k of [6, 8, 10]) piece('tower_rafter_beams', 0, 0, { rot: k * PI / 6 });
    piece('tower_stairs', 0, 0, { rot: 8 * PI / 6 });
    // door gap: rubble narrowing the opening, a landing outside, the doorway arch (procedural stone)
    const doorC = { x: Math.sin(DOOR_YAW) * 13.7, z: Math.cos(DOOR_YAW) * 13.7 };
    const tx = Math.cos(DOOR_YAW), tz = -Math.sin(DOOR_YAW); // tangent
    for (const s of [-1, 1]) {
      piece('rubble_a', doorC.x + tx * s * 2.9, doorC.z + tz * s * 2.9, { rot: pr.range(0, PI * 2) });
      nav.blockSegment(doorC.x + tx * s * 1.7, doorC.z + tz * s * 1.7, doorC.x + tx * s * 3.8, doorC.z + tz * s * 3.8, 0.6);
    }
    const nx = Math.sin(DOOR_YAW), nz = Math.cos(DOOR_YAW);
    nav.blockBox(doorC.x + nx * 1.2, doorC.z + nz * 1.2, 1.5, 2.2, DOOR_YAW, 1);   // the opening + landing
    const landing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 4.2).translate(0, -0.2, 0), propMaterial('darkstone'));
    landing.position.set(doorC.x + nx * 1.6, 0, doorC.z + nz * 1.6); landing.rotation.y = DOOR_YAW; landing.receiveShadow = true;
    group.add(landing);
    const doorDark = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4).translate(0, 1.7, 0), propMaterial('void'));
    doorDark.position.set(doorC.x + nx * 3.5, 0, doorC.z + nz * 3.5); doorDark.rotation.y = DOOR_YAW + PI;
    group.add(doorDark);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.8, 0.7).translate(0, 1.9, 0), propMaterial('stone'));
      post.position.set(doorC.x + nx * 3.2 + tx * s * 1.6, 0, doorC.z + nz * 3.2 + tz * s * 1.6); post.rotation.y = DOOR_YAW; post.castShadow = true;
      group.add(post);
      nav.blockCircle(post.position.x, post.position.z, 0.45);
    }
    kit.place('torch', doorC.x + nx * 2.4 + tx * 1.9, doorC.z + nz * 2.4 + tz * 1.9, { rot: DOOR_YAW });
    // furniture: rubble, rope coils, fallen bells, candles
    const lightSources = [];
    const furn = [['rubble_a', -5.5, -3.0], ['rubble_b', 4.5, -6.5], ['rubble_a', -8.5, 4.5], ['rope_coil', -3.5, 5.5], ['rope_coil', 2.5, -9.5],
      ['small_bell_a', -8.0, -6.0], ['small_bell_b', 6.0, -2.5], ['small_bell_b', -2.0, 9.0]];
    for (const [id, x, z] of furn) piece(id, x + pr.range(-0.4, 0.4), z + pr.range(-0.4, 0.4), { rot: pr.range(0, PI * 2) });
    for (const [x, z] of [[-10.2, 1.5], [1.5, -10.8], [-7.5, -8.2], [9.6, -5.5], [-6, 9.8]]) {
      const rec = piece('tower_candles', x, z, { rot: Math.atan2(-x, -z) });
      const L = rec && lib.piece('tower_candles').lights[0];
      const lp = L ? rec.toWorld(L.p[0], L.p[2]) : { x, z };
      lightSources.push({ x: lp.x, y: L ? L.p[1] + 0.2 : 1.2, z: lp.z, color: 0xffb060, intensity: 7, distance: 7, flicker: 0.25, priority: 1 });
    }
    await ctx.progress(0.5, 'Hanging the bell…');
    const stats = kit.build();
    stats.envKit = !!lib;

    // ---------------------------------------------------------------- the giant cracked bell (under the far rafters)
    const bell = makeBell();
    bell.position.set(-5.6, 0, -8.6);
    group.add(bell);
    nav.blockCircle(-5.6, -8.6, 1.9);
    lightSources.push({ x: -3.6, y: 4.0, z: -6.2, color: 0x9ab0ff, intensity: 10, distance: 10, flicker: 0, priority: 0.8 });

    // ---------------------------------------------------------------- moonlight shafts through the far windows
    const shafts = makeShafts();
    group.add(shafts);
    // cold fill from above + door glow
    lightSources.push({ x: 0, y: 9, z: 0, color: 0x6a80b8, intensity: 9, distance: 22, flicker: 0, priority: 0.6 });
    lightSources.push({ x: doorC.x + nx * 1.5, y: 2.2, z: doorC.z + nz * 1.5, color: 0xffa050, intensity: 10, distance: 8, flicker: 0.15, priority: 1.2 });
    for (const L of kit.lights) lightSources.push({ ...L });
    // dark backdrop: a void cylinder beyond the walls so no grey fog shows through the windows/gaps
    const backdrop = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 30, 32, 1, true).translate(0, 10, 0), new THREE.MeshBasicMaterial({ color: 0x05060a, side: THREE.BackSide, fog: false }));
    group.add(backdrop);
    const floorOut = new THREE.Mesh(new THREE.CircleGeometry(30, 32).rotateX(-PI / 2).translate(0, -0.4, 0), new THREE.MeshBasicMaterial({ color: 0x040405 }));
    group.add(floorOut);

    // ---------------------------------------------------------------- arena
    const debrisSpots = [];
    for (let k = 0; k < 12; k++) { const a = pr.range(0, PI * 2), d = pr.range(3, 10); debrisSpots.push({ x: Math.sin(a) * d, z: Math.cos(a) * d }); }
    const exits = [{ x: doorC.x + nx * 2.6, z: doorC.z + nz * 2.6 }];
    const arena = { x: 0, z: 0, r: 11.5, level: 8, center: { x: 0, z: 0 }, debrisSpots, exits, bell: { x: -5.6, z: -8.6 }, hooks: { debrisSpots, exits, breakFloor: null, raiseLava: null, flood: null } };
    const state = { started: false, time: 0 };
    const tryStart = () => {
      if (state.started || hasFlag('bellWarden')) return;
      const p = G.player;
      if (!p || G.state !== 'playing') return;
      if (Math.hypot(p.pos.x, p.pos.z) > 9) return;
      state.started = true;
      if (G.bosses && typeof G.bosses.start === 'function') {
        try { arena.boss = G.bosses.start('bellWarden', { arena, level: 8 }); } catch (e) { console.error('[belltower] boss start failed', e); }
      }
    };
    // the bell answers the fight: swings while the Warden lives, falls still after
    let swing = 0;
    const offBell = G.events.on('boss:phase', (e) => { if (e && (e.id === 'bellWarden' || e.boss === 'bellWarden')) swing = 1; });
    const offDef = G.events.on('boss:defeated', (e) => {
      if (!e || (e.id !== 'bellWarden' && e.boss !== 'bellWarden')) return;
      const first = !hasFlag('bellWarden');
      setFlag('bellWarden');
      if (first) setTimeout(() => G.ui?.toast?.('The bell falls silent. The archive stairs beneath the tower are open.', 5), 3500);
      G.save?.write?.('bellWarden');
    });

    nav.finalize();
    const minimap = makeMinimap(nav, (x, z, w) => (w ? [96, 98, 108] : Math.hypot(x, z) < 14.5 ? [30, 30, 36] : [8, 8, 10]));
    const spawnPt = { x: doorC.x - nx * 2.2, z: doorC.z - nz * 2.2 };
    return {
      group, nav, arena,
      spawn: { x: spawnPt.x, z: spawnPt.z, rot: DOOR_YAW + PI },
      entrances: [
        { id: 'greyfields', to: 'greyfields', entry: 'belltower', x: doorC.x + nx * 2.7, z: doorC.z + nz * 2.7, r: 1.3, spawn: { x: spawnPt.x, z: spawnPt.z, rot: DOOR_YAW + PI } },
      ],
      zones: [{ id: 'bellWarden', x: 0, z: 0, r: 9, tags: ['boss', 'arena'] }, { id: 'door', x: spawnPt.x, z: spawnPt.z, r: 2, tags: ['arrival'] }],
      bounds: { minX: -16, maxX: 16, minZ: -16, maxZ: 16 },
      lightSources,
      flames: kit.flames,
      surfaceAt: () => 'stone',
      minimap,
      stats,
      update(dt, realDt) {
        state.time += realDt;
        tryStart();
        const fighting = state.started && arena.boss && arena.boss.alive !== false && !hasFlag('bellWarden');
        swing += ((fighting ? 1 : 0.15) - swing) * Math.min(1, realDt * 0.5);
        bell.userData.swing.rotation.z = Math.sin(state.time * 1.3) * 0.05 * swing;
        bell.userData.swing.rotation.x = Math.sin(state.time * 0.9 + 1) * 0.03 * swing;
        shafts.userData.update(state.time);
      },
      dispose() { offBell(); offDef(); },
    };
  },
};

/** The giant cracked bell: lathe-turned bronze with a vertical crack (an actual gap), yoke, chain to the rafters. */
function makeBell() {
  const root = new THREE.Group(); root.name = 'giantBell';
  const swing = new THREE.Group(); swing.position.y = 8.6; root.add(swing); root.userData.swing = swing;
  const prof = [];
  const H = 4.4, R = 2.3;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;                       // 0 top → 1 lip
    const r = 0.55 * R + (R - 0.55 * R) * Math.pow(t, 2.2) + (t > 0.9 ? (t - 0.9) * 2.5 : 0);
    prof.push(new THREE.Vector2(r, -t * H));
  }
  for (let i = 16; i >= 0; i--) { const p = prof[i]; prof.push(new THREE.Vector2(p.x - 0.14, p.y + (i === 16 ? 0.02 : 0))); }
  const geo = new THREE.LatheGeometry(prof, 40, 0.22, PI * 2 - 0.3);
  geo.computeVertexNormals();
  const bronze = patchCutout(new THREE.MeshStandardMaterial({ color: 0x6a5634, roughness: 0.42, metalness: 0.8, side: THREE.DoubleSide, emissive: 0x07080a }));
  const body = new THREE.Mesh(geo, bronze);
  body.position.y = -0.7; body.castShadow = true; body.receiveShadow = true;
  swing.add(body);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * R, 0.6 * R, 0.5, 24), bronze);
  crown.position.y = -0.6; swing.add(crown);
  const iron = propMaterial('iron');
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.6), iron); yoke.position.y = -0.1; swing.add(yoke);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 6), iron); chain.position.y = 2.0; swing.add(chain);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), iron); clapper.position.y = -4.4; swing.add(clapper);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 5), iron); rope.position.y = -2.6; swing.add(rope);
  return root;
}

/** Moonlight shafts: additive slanted beams from the tall windows (far side) down to the floor along the moon. */
function makeShafts() {
  const g = new THREE.Group(); g.name = 'moonShafts';
  const d = new THREE.Vector3(-MOON_DIR[0], -MOON_DIR[1], -MOON_DIR[2]).normalize(); // light travel direction
  const uniforms = { uTime: { value: 0 }, uNoise: { value: G.assets.tex('noise') } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vW;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vW;
      void main() {
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        across = smoothstep(0.0, 0.7, across);
        float along = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float dust = 0.7 + 0.6 * texture2D(uNoise, vW.xz * 0.12 + vec2(uTime * 0.01, uTime * 0.017)).r;
        gl_FragColor = vec4(vec3(0.55, 0.65, 1.0) * across * along * dust * 0.11, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  for (const k of [6, 7, 8, 9, 10]) {
    const yaw = k * PI / 6;
    const wx = Math.sin(yaw) * 13.4, wz = Math.cos(yaw) * 13.4, wy = 6.2;
    // only windows the moon shines through (outward normal toward the light)
    if (Math.sin(yaw) * MOON_DIR[0] + Math.cos(yaw) * MOON_DIR[2] < 0.2) continue;
    const t = wy / -d.y;                    // reach the floor
    const len = t;
    const geo = new THREE.PlaneGeometry(1.7, len, 1, 1).translate(0, len / 2, 0);
    for (const rotX of [0, PI / 2]) {
      const m = new THREE.Mesh(geo, mat);
      // orient: local +Y along -d (from floor up to the window), placed at the floor hit point
      const hit = new THREE.Vector3(wx + d.x * t, 0.02, wz + d.z * t);
      m.position.copy(hit);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate());
      m.rotateY(rotX + yaw);
      m.renderOrder = 3;
      g.add(m);
    }
  }
  g.userData.update = (t) => { uniforms.uTime.value = t; };
  return g;
}
