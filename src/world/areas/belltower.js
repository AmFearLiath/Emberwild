// THE BELL TOWER (Brief #64, DESIGN §3/§7) — arena of Magister Thale, the Threadpuller (bosses/thale.js, id 'bellWarden'),
// inside the chapel tower of the Grey Fields:
// env_belltower.glb ring (round floor with the Ember sigil, 12 curved wall segments — low ruined ones on the camera
// side —, clustered pillars, rafters with pulleys, the curved stair), the giant cracked bell hanging under the
// rafters, moonlight shafts through the lancet windows (+ a low moon key light casting window-shaped pools), candles.
// Walking toward the centre starts the fight: G.bosses.start('bellWarden', {arena}); arena.hooks.pullBell(k) = a hand
// rings the bell. Threads run from the rafters to everything; once he has fallen they lie cut on the floor. The door on the south-east side leads back to the Grey Fields.
import * as THREE from 'three';
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary, propMaterial } from '../props.js';
import { patchCutout } from '../../render/occlusion.js';
import { G } from '../../core/G.js';
import { THALE_GLB, Threads, porcelainMaterial, thaleUniforms } from '../../bosses/thaleBody.js';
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
    const web = await makeWeb(group, pr.range.bind(pr), hasFlag('bellWarden'));
    let ring = 0, ringT = 9;                // Schwung des Glockenzugs
    const exits = [{ x: doorC.x + nx * 2.6, z: doorC.z + nz * 2.6 }];
    const arena = { x: 0, z: 0, r: 11.5, level: 8, center: { x: 0, z: 0 }, exits, bell: { x: -5.6, z: -8.6 }, hooks: { exits, pullBell: (k = 1) => { ring = k; ringT = 0; } } };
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
    // the bell answers the fight: sways while he lives, swings when a hand pulls it, falls still after
    let swing = 0;
    const offBell = G.events.on('boss:phase', (e) => { if (e && (e.id === 'bellWarden' || e.boss === 'bellWarden')) swing = 1; });
    const offDef = G.events.on('boss:defeated', (e) => {
      if (!e || (e.id !== 'bellWarden' && e.boss !== 'bellWarden')) return;
      const first = !hasFlag('bellWarden');
      web.cut();
      setFlag('bellWarden');
      if (first) setTimeout(() => G.ui?.toast?.(G.t('boss.thale.silence'), 5), 3500);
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
        ringT += dt;
        bell.userData.swing.rotation.z = Math.sin(state.time * 1.3) * 0.05 * swing + Math.sin(ringT * 4.2) * 0.34 * ring * Math.exp(-ringT * 0.75);
        bell.userData.swing.rotation.x = Math.sin(state.time * 0.9 + 1) * 0.03 * swing;
        shafts.userData.update(state.time);
        web.update(dt, fighting);
      },
      dispose() { offBell(); offDef(); web.dispose(); },
    };
  },
};

/** Das Gespinst: Fäden vom Dachstuhl zu Wänden und Glocke, daran hängen Puppen. cut() lässt alles fallen. */
async function makeWeb(group, range, gone) {
  const geo = {};
  try { (await G.assets.loadGLB(THALE_GLB)).scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; }); } catch (e) { console.warn('[belltower] Puppen fehlen', e); }
  const U = thaleUniforms(), mat = porcelainMaterial(U), th = new Threads(group, 90), V = (x, y, z) => new THREE.Vector3(x, y, z);
  U.uGlowK.value = gone ? 0.06 : 0.8;
  const strands = [], dolls = []; let cutK = gone ? 1 : 0, cutting = gone, t = 0;
  const wall = (a, y, r = 12.6) => V(Math.sin(a) * r, y, Math.cos(a) * r);
  // lange Fäden an der fernen Seite, einige laufen zur Glocke
  for (let i = 0; i < 17; i++) { const a = PI * (0.98 + 0.78 * i / 16), b = a + range(0.5, 1.5) * (i % 2 ? 1 : -1); strands.push({ a: wall(a, range(6, 11)), b: i % 4 ? wall(b, range(3.2, 9.5)) : V(-5.6, range(7, 8.2), -8.6), sag: range(0.2, 1.1), w: range(0.008, 0.016), ph: i * 1.7 }); }
  for (let i = 0; i < 9; i++) { const a = PI * (0.9 + 0.95 * i / 8), r = range(9.8, 11.4), len = range(0.85, 1.15); dolls.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, y: range(4.2, 7.4), vy: 0, r: a + PI + range(-0.6, 0.6), s: len, ph: i * 2.1, mesh: null }); }
  if (geo.doll) for (const d of dolls) { const m = d.mesh = new THREE.Mesh(geo.doll, mat); m.castShadow = true; m.scale.setScalar(d.s); group.add(m); if (gone) { d.y = 0.25; d.down = true; } }
  // nach dem Sieg: was von ihm übrig ist
  if (gone && geo.mask_a) {
    const put = (g, x, y, z, rx, ry, rz, s = 1.2) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; group.add(m); };
    put(geo.mask_a, -1.2, 0.1, -1.8, -PI / 2 + 0.12, 0, 0.5); put(geo.mask_b, 0.5, 0.06, -0.7, -PI / 2 - 0.1, 0.1, -0.7);
    for (let i = 0; i < 7; i++) put(geo.needle, range(-3, 2), 0.06, range(-4, 0.5), PI / 2, 0, range(0, 6), 1.2);
  }
  const A = V(), B = V();
  return {
    cut() { cutting = true; },
    update(dt, fighting) {
      t += dt; if (cutting) { cutK = Math.min(1, cutK + dt * 0.7); U.uGlowK.value = Math.max(0.06, U.uGlowK.value - dt * 0.3); }
      th.begin(); const k = 1 - cutK;
      if (k > 0) for (const s of strands) th.line(s.a, s.b, { w: s.w, a: (fighting ? 0.55 : 0.34) * k, sag: s.sag + cutK * 4, wob: 0.04, ph: s.ph });
      for (const d of dolls) {
        const m = d.mesh; if (!m) continue;
        if (cutting && cutK > 0.25 && !d.down) { d.vy -= 14 * dt; d.y += d.vy * dt; if (d.y < 0.25) { d.y = 0.25; d.down = true; G.fx?.burst('dust', d.x, 0.2, d.z, { count: 5 }); } }
        if (d.down) { m.position.set(d.x, d.y, d.z); m.rotation.set(-PI / 2 + 0.1, 0, d.r); continue; }
        const w = fighting ? 1.7 : 1, sx = Math.sin(t * 0.7 * w + d.ph) * 0.1, sz = Math.cos(t * 0.6 * w + d.ph * 1.3) * 0.08;
        m.position.set(d.x + sx * 2, d.y, d.z + sz * 2); m.rotation.set(sz, d.r + Math.sin(t * 0.4 + d.ph) * 0.3, -sx);
        if (k > 0) for (const x of [0, 0.4, -0.4]) { A.set(x * d.s, x ? 0.2 * d.s : 0, 0).applyEuler(m.rotation).add(m.position); B.set(d.x + x * 0.5, 13, d.z); th.line(A, B, { w: 0.009, a: 0.42 * k, fade: 0.6, ph: d.ph + x }); }
      }
      th.end();
    },
    dispose() { th.dispose(); mat.dispose(); },
  };
}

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
