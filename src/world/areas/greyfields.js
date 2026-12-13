// THE GREY FIELDS (Brief #13, DESIGN §3) — v1 from procedural geometry.
// ~260×260 m: road from the south gate (Emberwatch) north to the chapel, two ruined farms, dead-tree
// groves, a walled graveyard, the chapel with its bell tower, torches/braziers along the road,
// splat-textured ground, rocks, cliff/thorn boundaries. Deterministic from the seed (Brief #10):
// the hand-authored layout is fixed, every scattered detail comes from the seeded RNG.
// North = −Z. Rot convention: dirX = sin(rot), dirZ = cos(rot).
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary } from '../props.js';
import { ENV_KITS, installGreyfieldsSwaps, dressGreyfields } from './greyfieldsKit.js';
import { SplatPainter, buildGround, buildSky, makeNoise2D, polygonSDF, smoothstep } from '../terrain.js';
import { G } from '../../core/G.js';
import { fieldProps } from '../../worldsys/fieldProps.js';

/** True while the first-minute horde is uncleared and aggro'd enemies are close to the hero (town gate stays shut). */
/** Wendelhain: Aleits Kräuterhütte (Prolog). */
export const ALEIT_HUT = { x: 62, z: 100 };
const BENCH_BACK = 0.12;
/** Der Prolog ist offen: ein frischer Held, der Aleit noch nicht gesehen hat (alte Spielstände mit gebrochener Horde nie). */
function prologueOpen() {
  const c = G.character;
  if (!c || c.firstHordeCleared) return false;
  const r = c.quests && c.quests.aleitsHint;
  if (r && r.state === 'done') return false;
  const g = c.quests && c.quests.ashAtTheGate;
  return !(g && g.state === 'done');
}

function hordeAtGate() {
  const c = G.character, p = G.player, M = G.monsters;
  if (!c || c.firstHordeCleared || !p || !M || !M.list) return false;
  for (const m of M.list) if (m && m.alive && m.aggro && m.faction === 'enemy' && Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) < 16) return true;
  return false;
}

const PI = Math.PI;
const V = (x, z) => ({ x, z });

// --------------------------------------------------------------------------------------- layout
const BOUNDARY = [
  V(-118, 112), V(-70, 118), V(-14, 121), V(70, 121), V(118, 108),
  V(124, 70), V(120, 20), V(126, -30), V(120, -80), V(112, -118),
  V(70, -126), V(20, -132), V(-30, -134), V(-80, -128), V(-116, -112),
  V(-124, -60), V(-118, -10), V(-126, 40), V(-120, 90),
];
const ROAD = [V(28, 126), V(27, 110), V(22, 96), V(13, 80), V(14, 62), V(8, 44), V(-2, 26), V(-9, 8), V(-7, -12), V(-14, -30), V(-20, -50), V(-21, -70), V(-20, -84)];
const PATH_EAST = [V(14, 62), V(32, 64), V(50, 66), V(60, 66)];
const PATH_WEST = [V(-2, 26), V(-24, 30), V(-46, 36), V(-58, 40)];
const PATH_GRAVE = [V(-16, -40), V(-30, -44), V(-41, -47)];
const GRAVE = { minX: -82, maxX: -40, minZ: -78, maxZ: -42 };
const CHAPEL = { x: -20, z: -100 };
const FIELD_E = { minX: 58, maxX: 98, minZ: 24, maxZ: 46 };
const FIELD_W = { minX: -98, maxX: -72, minZ: 6, maxZ: 28 };
const GROVES = [
  [-34, 96, 12, 9], [86, 102, 12, 8], [92, -10, 18, 14], [-94, -8, 16, 12], [42, -46, 12, 9],
  [-84, 84, 14, 10], [62, -96, 16, 12], [-94, -94, 14, 10], [32, 18, 8, 5], [-46, -4, 10, 6], [96, 64, 10, 6],
];

/** Point along a polyline at distance d (with tangent). */
function alongPolyline(pts, d) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (d <= l) { const t = d / l; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }; }
    d -= l;
  }
  const a = pts[pts.length - 2], b = pts[pts.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: b.x, z: b.z, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l };
}
const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.z - pts[i].z), 0);

export default {
  id: 'greyfields',
  name: 'The Wendelauen',
  subtitle: 'Where the harvest never came',
  music: 'greyfields',
  ambience: 'greyfields',
  footstep: 'grass',
  palette: {
    // cold blue-grey (DESIGN §3): moon / sky / grade lean teal rather than violet — ACES pushes dark blue toward
    // mauve, and warm torch pools on a violet base read magenta
    fog: 0x2f363e, fogDensity: 0.0165,
    hemiSky: 0x758a98, hemiGround: 0x272a2a, hemiIntensity: 1.9,
    moon: 0xaabfd4, moonIntensity: 4.2, moonDir: [-0.58, 0.62, 0.6],
    skyMoonDir: [-0.66, 0.34, -0.67],
    exposure: 1.0,
    grading: { exposure: 1.05, contrast: 1.16, saturation: 0.8, lift: [0.004, 0.0105, 0.013], gamma: [0.99, 1.0, 1.0], gain: [0.985, 1.0, 1.015], tint: 0xf1f7f6, vignette: 0.42, grain: 0.045 },
    bloom: { strength: 0.7, radius: 0.45, threshold: 0.85 },
    ash: { density: 1, color: 0x9a978f, opacity: 0.75, wind: [1.1, 0, 0.45], fall: 0.7, size: 1.5, flutter: 0.6, emberDensity: 0 },
    mist: { density: 1, opacity: 0.09, color: 0x5e6a80, wind: [0.35, 0, 0.12], height: [0.4, 2.2] },
  },

  /** Slow camera drifts for the title screen (Brief #101). */
  titleShots: [
    { pos: [8, 2.0, -70], look: [-22, 11.5, -99], fov: 46 },
    { pos: [1, 2.6, -73.5], look: [-23, 11.8, -100], fov: 44 },
  ],
  /** Narrator intro flight (Brief #96): south over the gate, along the road, to the chapel. */
  introPath: {
    pos: [[46, 30, 152], [34, 22, 112], [20, 16, 76], [6, 13, 38], [-6, 12, 0], [-14, 11, -38], [-12, 7.5, -62]],
    look: [[24, 5, 96], [16, 4, 60], [4, 4, 20], [-8, 5, -20], [-18, 8, -60], [-22, 11, -96], [-22, 11.5, -100]],
  },

  async build(ctx) {
    const { rng, group } = ctx;
    const noise = makeNoise2D(rng.fork('noise'));

    // ---------------------------------------------------------------- nav + splat
    const nav = new NavGrid({ minX: -136, minZ: -142, maxX: 136, maxZ: 136, cell: 0.5 });
    nav.keepInsidePolygon(BOUNDARY);
    nav.startJournal();   // Hindernisse bleiben einzeln herausnehmbar (Baumodus)
    const splat = new SplatPainter(1024, -170, -170, 340);
    // grass patches over the ash
    splat.fill(0, (x, z) => smoothstep(0.42, 0.68, noise(x * 0.018, z * 0.018, 4)) * 0.95);
    // field rows (furrows) and farm dirt
    const rows = (f, axis) => (x, z) => (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ)
      ? 0.55 + 0.4 * Math.max(0, Math.sin((axis === 'z' ? z : x) * 2.2)) * (0.6 + noise(x * 0.1, z * 0.1, 2) * 0.6) : 0;
    splat.fill(1, rows(FIELD_E, 'z'));
    splat.fill(1, rows(FIELD_W, 'x'));
    splat.polyline(1, ROAD, 10, 3, 0.8);
    splat.polyline(1, PATH_EAST, 4.5, 2, 0.9);
    splat.polyline(1, PATH_WEST, 4.5, 2, 0.9);
    splat.polyline(1, PATH_GRAVE, 4, 2, 0.9);
    for (const [x, z, r] of [[66, 66, 18], [-66, 40, 18], [CHAPEL.x, -80, 14], [-61, -60, 22], [28, 114, 10]]) splat.circle(1, x, z, r, 0.85, 0.6);
    // the road
    splat.polyline(2, ROAD, 4.6, 1.6);
    splat.circle(2, CHAPEL.x, -80, 9.5, 1, 0.35);
    splat.polyline(2, [V(-40, -60), V(-80, -60)], 2.4, 0.8);
    splat.polyline(2, [V(-61, -44), V(-61, -76)], 2.0, 0.8);
    splat.circle(2, 28, 117, 6, 1, 0.5);

    await ctx.progress(0.12, 'Ploughing the meadows…');

    // ---------------------------------------------------------------- props
    const kit = new PropKit(group, nav, rng);
    // modelled environment pieces (env_fields / env_props / env_town GLBs) replace the procedural props kind
    // by kind; ?envkit=0 forces the procedural look (fallback when a GLB is missing)
    const lib = G.params && G.params.get('envkit') === '0' ? null : await loadEnvLibrary(ENV_KITS);
    if (lib) installGreyfieldsSwaps(kit, lib);
    // keep-out discs around buildings: their interiors stay walkable (open ruins), but no tree / rock / bush
    // may grow inside them
    const keepOut = [];
    const free = (x, z, r) => {
      for (const k of keepOut) if ((x - k.x) ** 2 + (z - k.z) ** 2 < (k.r + r) ** 2) return false;
      return nav.isWalkable(x, z) && nav.isWalkable(x + r, z) && nav.isWalkable(x - r, z) && nav.isWalkable(x, z + r) && nav.isWalkable(x, z - r);
    };
    const offRoad = (x, z, m = 0.08) => splat.sample(x, z).road < m;

    // south gate + Emberwatch palisade
    kit.place('gate', 28, 124.5, { rot: 0, opening: 6 });
    kit.place('palisade', 3.2, 124.5, { length: 34.8 });
    kit.place('palisade', 52.6, 124.5, { length: 35.2 });
    kit.place('torch', 22.6, 119.8);
    kit.place('torch', 33.4, 119.8);
    kit.place('banner', 20, 121.5, { rot: 0.1 });
    kit.place('banner', 36, 121.5, { rot: -0.1 });
    // just outside the gate: a toppled cart, dead trees, rubble — first thing the player sees
    kit.place('cart', 17.5, 113.5, { rot: 0.9 });
    kit.place('deadTree', 38.5, 104, { height: 7.5, gibbet: true });
    kit.place('deadTree', 13.5, 100.5, { height: 6.5 });
    kit.place('stump', 36, 111);
    kit.place('rock', 33.5, 116.5, { size: 0.9 });
    kit.place('rock', 21, 106.5, { size: 0.6 });
    kit.place('gravestone', 35.8, 108.6, { type: 'cross', rot: 2.6 });
    kit.place('fence', 14, 108, { length: 8, rot: -1.2, broken: 0.6 });

    // road torches & braziers
    const rl = polyLen(ROAD);
    let side = 1;
    for (let d = 16; d < rl - 10; d += 23) {
      const p = alongPolyline(ROAD, d);
      const nx = -p.tz * side, nz = p.tx * side;
      const x = p.x + nx * 3.9, z = p.z + nz * 3.9;
      if (free(x, z, 0.4)) kit.place(d % 92 < 23 ? 'brazier' : 'torch', x, z, { rot: rng.range(0, PI * 2) });
      side = -side;
    }
    kit.place('brazier', 12.5, 41.5);
    // Schnellreisestationen der Wendelauen werden unten als eigene PBR-Modelle (station_wendelauen.glb) platziert
    kit.place('cart', 17.5, 90, { rot: 2.2 });
    kit.place('fence', 34, 100, { length: 14, rot: 0.9 });
    kit.place('fence', 2, 84, { length: 10, rot: -0.6 });
    kit.place('fence', -4, 52, { length: 12, rot: 1.25 });
    kit.place('log', 6, 16, { rot: 0.4 });
    kit.place('stump', -18, 12);
    kit.place('stump', 24, 52);
    await ctx.progress(0.25, 'Raising the farms…');

    // east farm (Holloway)
    kit.place('houseRuin', 66, 72, { rot: 0.15, width: 9, depth: 7, piece: 'farmhouse_ruin_b', pieceScale: 1.2 });
    kit.place('barn', 84, 58, { rot: -0.1 });
    keepOut.push({ x: 66, z: 72, r: 5.5 }, { x: 84, z: 58, r: 7 });
    kit.place('well', 56, 58);
    kit.place('cart', 52, 76, { rot: 1.2 });
    kit.place('haystack', 74, 84); kit.place('haystack', 79, 87, { size: 1.1 }); kit.place('haystack', 87, 80, { size: 0.9 });
    kit.place('scarecrow', 79, 36, { rot: 0.3 });
    kit.place('torch', 59, 66.5);
    for (const [x1, z1, x2, z2] of [[58, 24, 98, 24], [98, 24, 98, 46], [58, 46, 72, 46], [84, 46, 98, 46], [58, 24, 58, 40]]) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      kit.place('fence', (x1 + x2) / 2, (z1 + z2) / 2, { length: len, rot: Math.atan2(z2 - z1, x2 - x1) * -1 });
    }
    kit.place('haystack', 92, 30, { size: 0.8 });

    // Wendelhain: Aleits Kräuterhütte am Osthof (Prolog, Story-Bibel §4). Die Tür blickt zur Straße nach Hallstein.
    let aleitHut = null;
    {
      const hx = ALEIT_HUT.x, hz = ALEIT_HUT.z, rot = Math.atan2(28 - hx, 121 - hz);
      const c = Math.cos(rot), sn = Math.sin(rot);
      const toW = (lx, lz) => ({ x: hx + lx * c + lz * sn, z: hz - lx * sn + lz * c });
      if (lib && lib.has('healer_hut')) kit.placePiece(lib.piece('healer_hut'), hx, hz, { rot, kind: 'aleitHut' });
      else kit.place('houseRuin', hx, hz, { rot, width: 7, depth: 6, piece: 'farmhouse_ruin_b', pieceScale: 1.0 });
      keepOut.push({ x: hx, z: hz, r: 5 });
      const bench = toW(2.2, 4.4);
      // Sitz: die Bank aus dem Stadt-Baukasten, knapp hinter Aleits Füßen (der Sitz-Clip setzt die Hüfte ~0,3 m zurück);
      // ohne Kollision, sonst schiebt das Navigationsnetz Aleit von ihrer eigenen Bank
      const seat = toW(2.2, 4.4 - BENCH_BACK);
      if (lib && lib.has('bench')) kit.placePiece(lib.piece('bench'), seat.x, seat.z, { rot, noCollide: true, kind: 'bench' });
      kit.place('brazier', toW(-2.6, 4.6).x, toW(-2.6, 4.6).z);
      const spawn = toW(0.4, 7.4);
      aleitHut = { x: hx, z: hz, rot, bench: { x: bench.x, z: bench.z, rot }, spawn: { x: spawn.x, z: spawn.z, rot: rot + PI } };
    }

    // west farm (Wren's farmhouse)
    const wrenHouse = kit.place('houseRuin', -66, 44, { rot: -0.25, width: 10, depth: 8, piece: 'farmhouse_ruin_a', pieceScale: 1.3 });
    // scale 1.0: at 0.8 its doorway (1.44 m) and the gap beside the chimney were too narrow for the hero's path
    // clearance, so the interior was sealed off
    kit.place('houseRuin', -84, 32, { rot: 0.4, width: 7, depth: 4.6, height: 2.6, piece: 'farmhouse_ruin_b', pieceScale: 1.0 });
    keepOut.push({ x: -66, z: 44, r: 6 }, { x: -84, z: 32, r: 4.6 });
    kit.place('cart', -52, 52, { rot: -0.7 });
    kit.place('well', -54, 32);
    kit.place('haystack', -76, 58); kit.place('haystack', -71, 62, { size: 1.2 });
    kit.place('scarecrow', -85, 17, { rot: -0.4 });
    kit.place('torch', -57, 40.5);
    for (const [x1, z1, x2, z2] of [[-98, 6, -72, 6], [-98, 6, -98, 28], [-98, 28, -86, 28], [-72, 6, -72, 22], [-92, 46, -74, 46], [-92, 46, -92, 64]]) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      kit.place('fence', (x1 + x2) / 2, (z1 + z2) / 2, { length: len, rot: Math.atan2(z2 - z1, x2 - x1) * -1 });
    }
    await ctx.progress(0.38, 'Digging the graveyard…');

    // walled graveyard
    const gw = GRAVE;
    const wall = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      kit.place('ruinWall', (x1 + x2) / 2, (z1 + z2) / 2, { length: len, height: 1.7, thickness: 0.6, pillars: 6, rot: Math.atan2(z2 - z1, x2 - x1) * -1 });
    };
    wall(gw.minX, gw.minZ, gw.maxX, gw.minZ);           // north
    wall(gw.minX, gw.maxZ, -66, gw.maxZ);               // south (with a gap)
    wall(-60, gw.maxZ, gw.maxX, gw.maxZ);
    wall(gw.minX, gw.minZ, gw.minX, gw.maxZ);           // west
    wall(gw.maxX, gw.minZ, gw.maxX, -50);               // east, gate gap -50..-45
    wall(gw.maxX, -44.6, gw.maxX, gw.maxZ);
    // iron gates in the two wall gaps (modelled kit only; leaves stand ajar, posts block, the opening is walkable)
    if (lib && lib.has('graveyard_gate')) {
      kit.placePiece(lib.piece('graveyard_gate'), gw.maxX, -47.3, { rot: PI / 2, sx: 5.4 / 4, kind: 'graveyardGate' });
      kit.placePiece(lib.piece('graveyard_gate'), -63, gw.maxZ, { rot: 0, sx: 6 / 4, kind: 'graveyardGate' });
    }
    kit.place('brazier', -37.5, -43.6);
    kit.place('brazier', -37.5, -51.2);
    kit.place('mausoleum', -70, -71, { rot: 0 });
    kit.place('mausoleum', -50, -51.5, { rot: PI, width: 3.8, depth: 4.6, height: 3 });
    keepOut.push({ x: -70, z: -71, r: 4.2 }, { x: -50, z: -51.5, r: 3.4 });
    const gr = rng.fork('graves');
    for (let x = gw.minX + 4; x <= gw.maxX - 4; x += 2.7) {
      for (let z = gw.minZ + 4; z <= gw.maxZ - 3; z += 3.4) {
        if (Math.abs(z + 60) < 2.4 || Math.abs(x + 61) < 2.2) continue; // paths
        if (gr.chance(0.22)) continue;
        const px = x + gr.range(-0.5, 0.5), pz = z + gr.range(-0.4, 0.4);
        if (!free(px, pz, 0.8)) continue;
        kit.place('gravestone', px, pz, { rot: PI + gr.range(-0.12, 0.12) });
      }
    }
    for (const [x, z] of [[-78, -46], [-44, -75], [-57, -45], [-79, -74]]) kit.place('deadTree', x, z, { height: rng.range(6, 9) });
    await ctx.progress(0.5, 'Errichte die Große Kathedrale der Wendelauen…');

    // Gigantische gotische Kathedrale der Wendelauen (Blender-GLB mit eigenen PBR-Texturen,
    // funktionierender Ingame-Turmuhr & direktem Kellereingang zum Versunkenen Archiv)
    let chapelRec = null;
    let cryptRec = null;
    let monumentBell = null;
    let monumentCore = null;
    let clockHourHand = null;
    let clockMinuteHand = null;
    let monumentTime = 0;
    try {
      const mGltf = await G.assets.loadGLB('assets/models/custom/cathedral_wendelauen.glb');
      if (mGltf?.scene) {
        const mon = mGltf.scene.clone(true);
        mon.name = 'cathedral_wendelauen';
        mon.position.set(CHAPEL.x, 0, CHAPEL.z);
        mon.scale.setScalar(1.0);
        mon.traverse((m) => {
          if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
          if (m.name === 'ResonanceBell') monumentBell = m;
          if (m.name === 'CrystalCore') monumentCore = m;
          if (m.name === 'CathedralClockHourHand') clockHourHand = m;
          if (m.name === 'CathedralClockMinuteHand') clockMinuteHand = m;
        });
        group.add(mon);
        // Kirchenkörper + überdachter Keller-Rückbau blockieren; Vorplatz & Kellerabgang bleiben begehbar
        nav.blockBox(CHAPEL.x, CHAPEL.z, 7.6, 11.2, 0);
        nav.blockBox(CHAPEL.x + 8.85, CHAPEL.z + 3.2, 1.7, 1.5, 0);
        chapelRec = { tags: { entrance: { x: CHAPEL.x, z: CHAPEL.z + 13.8 } } };
        // Kellereingang zum Versunkenen Archiv direkt an der Ostflanke unter der Kathedrale
        cryptRec = { tags: { entrance: { x: CHAPEL.x + 8.85, z: CHAPEL.z + 7.1 } } };
        kit.addFlame({ x: CHAPEL.x - 4.4, y: 2.15, z: CHAPEL.z + 12.6, scale: 1.05 });
        kit.addFlame({ x: CHAPEL.x + 4.4, y: 2.15, z: CHAPEL.z + 12.6, scale: 1.05 });
        kit.addLight({ x: CHAPEL.x - 4.4, y: 3.1, z: CHAPEL.z + 12.6, color: 0xffa855, intensity: 18, distance: 14, flicker: 0.10 });
        kit.addLight({ x: CHAPEL.x + 4.4, y: 3.1, z: CHAPEL.z + 12.6, color: 0xffa855, intensity: 18, distance: 14, flicker: 0.10 });
        // Dezente Turmuhr-Beleuchtung & Kellerabgang-Laternen
        kit.addLight({ x: CHAPEL.x, y: 13.65, z: CHAPEL.z + 12.4, color: 0xf4d896, intensity: 14, distance: 14, flicker: 0.02 });
        kit.addLight({ x: CHAPEL.x + 7.53, y: 2.35, z: CHAPEL.z + 6.60, color: 0xffb162, intensity: 10, distance: 8, flicker: 0.08 });
        kit.addLight({ x: CHAPEL.x + 10.17, y: 2.35, z: CHAPEL.z + 6.60, color: 0xffb162, intensity: 10, distance: 8, flicker: 0.08 });
        kit.addLight({ x: CHAPEL.x + 8.85, y: 1.0, z: CHAPEL.z + 4.0, color: 0x5aa8ff, intensity: 12, distance: 9, flicker: 0.05 });
      }
    } catch (e) { console.warn('[greyfields] cathedral_wendelauen fallback', e); }
    if (!chapelRec) chapelRec = kit.place('chapel', CHAPEL.x, CHAPEL.z, { rot: 0 });
    keepOut.push({ x: CHAPEL.x, z: CHAPEL.z, r: 12.5 }, { x: CHAPEL.x, z: CHAPEL.z + 12.0, r: 6.0 });
    if (!cryptRec) cryptRec = kit.place('cryptStairs', -4, -101, { rot: 0 });
    kit.place('brazier', -24.2, -84.2, { scale: 1.1 });
    kit.place('brazier', -15.8, -84.2, { scale: 1.1 });
    kit.place('banner', -26.8, -84.8, { rot: 0.15 });
    kit.place('banner', -13.2, -84.8, { rot: -0.2 });
    for (const [x, z] of [[-36, -94], [-38, -104], [-35, -112], [-2, -112], [0, -91], [-3, -118]]) kit.place('gravestone', x, z, { rot: rng.range(-0.4, 0.4) });
    for (const [x, z] of [[-40, -86], [4, -86], [-42, -114], [8, -110]]) kit.place('deadTree', x, z, { height: rng.range(7, 10) });
    await ctx.progress(0.6, 'Planting dead trees…');

    // groves + scattered trees
    const tr = rng.fork('trees');
    for (const [cx, cz, r, n] of GROVES) {
      for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
        const a = tr.range(0, PI * 2), d = Math.sqrt(tr.next()) * r;
        const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (!offRoad(x, z) || !free(x, z, 1.4)) continue;
        kit.place('deadTree', x, z, { rot: tr.range(0, PI * 2) });
        if (tr.chance(0.25)) { const sx = x + tr.range(-3, 3), sz = z + tr.range(-3, 3); if (free(sx, sz, 0.8) && offRoad(sx, sz)) kit.place(tr.chance(0.5) ? 'stump' : 'log', sx, sz, { rot: tr.range(0, PI) }); }
        i++;
      }
    }
    for (let i = 0, tries = 0; i < 26 && tries < 400; tries++) {
      const x = tr.range(-110, 110), z = tr.range(-120, 110);
      if (!offRoad(x, z, 0.02) || !free(x, z, 2) || polygonSDF(BOUNDARY, x, z) > -6) continue;
      if (x > gw.minX - 3 && x < gw.maxX + 3 && z > gw.minZ - 3 && z < gw.maxZ + 3) continue;
      kit.place('deadTree', x, z, { rot: tr.range(0, PI * 2) });
      i++;
    }

    // boundary: cliffs outside, thorns + boulders inside the edge
    const cr = rng.fork('cliffs');
    for (let a = 0, b = BOUNDARY.length - 1; a < BOUNDARY.length; b = a++) {
      const p0 = BOUNDARY[b], p1 = BOUNDARY[a];
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const tx = (p1.x - p0.x) / len, tz = (p1.z - p0.z) / len;
      // outward normal (polygon is clockwise in x/z → outward = (tz, -tx)); verify with SDF
      let nx = tz, nz = -tx;
      const mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2;
      if (polygonSDF(BOUNDARY, mx + nx * 3, mz + nz * 3) < 0) { nx = -nx; nz = -nz; }
      const southWall = p0.z > 118 && p1.z > 118 && Math.min(p0.x, p1.x) > -20 && Math.max(p0.x, p1.x) < 76;
      if (southWall) continue;
      for (let d = 0; d < len; d += cr.range(7, 10)) {
        const x = p0.x + tx * d + nx * cr.range(3, 6), z = p0.z + tz * d + nz * cr.range(3, 6);
        kit.place('cliff', x, z, { rot: Math.atan2(tx, tz) + PI / 2 + cr.range(-0.3, 0.3), width: cr.range(9, 15), height: cr.range(7, 16), depth: cr.range(7, 11), noCollide: true });
      }
      for (let d = 4; d < len - 4; d += cr.range(5, 11)) {
        const inset = cr.range(2.5, 5);
        const x = p0.x + tx * d - nx * inset, z = p0.z + tz * d - nz * inset;
        if (!free(x, z, 1)) continue;
        if (cr.chance(0.55)) kit.place('thorns', x, z, { rot: cr.range(0, PI * 2), size: cr.range(1.1, 2.0) });
        else kit.place('rock', x, z, { rot: cr.range(0, PI * 2), size: cr.range(1.2, 2.6) });
      }
    }
    // south corners beside the palisade: cliffs
    for (const [x, z] of [[-22, 126], [-34, 122], [78, 124], [90, 120]]) kit.place('cliff', x, z, { rot: cr.range(0, PI), width: 12, height: 12, depth: 9, noCollide: true });

    // scattered rocks
    const rr = rng.fork('rocks');
    for (let i = 0, tries = 0; i < 170 && tries < 1400; tries++) {
      const x = rr.range(-118, 118), z = rr.range(-126, 116);
      if (!offRoad(x, z, 0.15) || polygonSDF(BOUNDARY, x, z) > -2) continue;
      const s = rr.chance(0.88) ? rr.range(0.25, 0.75) : rr.range(0.9, 1.5);
      if (s > 0.8 && (!offRoad(x + 4, z, 0.05) || !offRoad(x - 4, z, 0.05) || !offRoad(x, z + 4, 0.05) || !offRoad(x, z - 4, 0.05))) continue;
      if (!free(x, z, s + 0.4)) continue;
      kit.place('rock', x, z, { rot: rr.range(0, PI * 2), size: s });
      i++;
    }
    if (lib) {
      dressGreyfields(kit, lib, rng, {
        free, offRoad, splat, roadLen: rl, along: (d) => alongPolyline(ROAD, d),
        inside: (x, z, m) => polygonSDF(BOUNDARY, x, z) < -m,
      });
    }
    await ctx.progress(0.75, 'Merging the ruins…');

    // Im eigenen Baugebiet lässt sich alles versetzen oder entfernen; hier kommen die gespeicherten Änderungen dazu.
    // Erst nach dem Verteilen, sonst verschöbe jede Änderung den Zufall und damit die restliche Landschaft.
    // Neue Schnellreisestationen der Wendelauen (Blender-GLB: station_wendelauen.glb mit Astrolabium-Ringen)
    const waypoints = [
      { id: 'fieldsRoad', name: 'Fields Road', x: 20.5, z: 72, rot: -PI / 2, stone: false },
      { id: 'graveyard', name: 'Graveyard', x: -30, z: -37, rot: PI / 2, stone: false },
    ];
    const stationAnims = [];
    try {
      const stGltf = G.assets?.has?.('assets/models/custom/station_wendelauen.glb')
        ? await G.assets.loadGLB('assets/models/custom/station_wendelauen.glb')
        : null;
      for (const wp of waypoints) {
        if (stGltf?.scene) {
          const stObj = stGltf.scene.clone(true);
          stObj.name = `station_wendelauen_${wp.id}`;
          stObj.position.set(wp.x, 0, wp.z);
          stObj.rotation.y = wp.rot || 0;
          let crystal = null, ringO = null, ringI = null;
          stObj.traverse((m) => {
            if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
            if (m.name === 'StationCrystal') crystal = m;
            if (m.name === 'StationRingOuter') ringO = m;
            if (m.name === 'StationRingInner') ringI = m;
          });
          group.add(stObj);
          nav.blockCircle(wp.x, wp.z, 1.35);
          kit.addLight({ x: wp.x, y: 2.6, z: wp.z, color: 0x7ac4ff, intensity: 11, distance: 12, flicker: 0.03 });
          stationAnims.push({ crystal, crystalY: crystal?.position?.y ?? 2.05, ringO, ringI, phase: wp.x * 0.1 });
        } else {
          kit.place('waypointStone', wp.x, wp.z, { rot: wp.rot });
        }
      }
    } catch (e) {
      console.warn('[greyfields] station_wendelauen fallback', e);
      for (const wp of waypoints) kit.place('waypointStone', wp.x, wp.z, { rot: wp.rot });
    }
    const stationOf = (rec) => (rec.kind === 'waypointStone' ? waypoints.find((w) => Math.hypot((w.ox ??= w.x) - rec.x, (w.oz ??= w.z) - rec.z) < 1) : null);
    fieldProps.adopt(kit, 'greyfields', {
      locked: (rec) => (rec.kind === 'gate' || rec.kind === 'palisade' ? 'Gehört zu den Mauern von Hallstein'
        : rec.kind === 'cliff' ? 'Fels am Rand des Tals'
          : rec.kind === 'chapel' || rec.kind === 'cryptStairs' ? 'Gehört zur Kathedrale'
            : rec === wrenHouse ? 'Wrens Hof gehört nicht dir'
              : !G.character?.firstHordeCleared && Math.hypot(rec.x - ALEIT_HUT.x, rec.z - ALEIT_HUT.z) < 8 && ['aleitHut', 'bench', 'brazier'].includes(rec.kind) ? 'Hier wohnt Aleit' : null),
      keep: (rec) => rec.kind === 'waypointStone',
      onMove: (rec, e) => { const w = stationOf(rec); if (w) { w.x = e.x; w.z = e.z; G.waypoints?.relocate?.(w.id, e.x, e.z); } },
    });
    // selbst angelegte Wege: ebenfalls erst jetzt, aus demselben Grund
    splat.keepPristine();
    G.buildMode?.applySavedGroundPaint?.(splat, 'greyfields');

    const stats = kit.build();
    stats.envKit = !!lib;

    // ---------------------------------------------------------------- ground, grass, sky
    const ground = buildGround({
      minX: -170, minZ: -170, size: 340, segments: 170, splat, tile: 4, hilly: true, meadow: {},
      tints: { ash: 0xf6fafa, grass: 0xf4f6ea, dirt: 0xfff6ec, road: 0xeef0f0 },
      height: (x, z) => {
        const d = polygonSDF(BOUNDARY, x, z);
        if (d < 1.5) return 0;
        return smoothstep(1.5, 22, d) * (5 + noise(x * 0.03, z * 0.03, 3) * 14);
      },
    });
    group.add(ground);
    G.buildMode?.maskGrass?.(splat, 'greyfields');   // keine Halme auf selbst angelegten Wegen
    // Harrowgast (the field's mini-boss, farmable: he returns when the fields are rebuilt) reports like the others
    const offHg = G.events.on('monster:killed', (e) => {
      const t = e && (e.type || (e.monster && e.monster.type));
      if ((t && (t.id || t)) !== 'harrowgast') return;
      G.events.emit('miniboss:defeated', { id: 'harrowgast', x: e.x, z: e.z, area: 'greyfields' });
    });
    const sky = buildSky({ horizon: this.palette.fog, zenith: 0x080b12, moonDir: this.palette.skyMoonDir, moonColor: 0xdfe6ff });
    group.add(sky);
    await ctx.progress(0.92, 'Finding the paths…');
    nav.finalize();
    // worldsys (Brief #19/#20/#94): destructibles, chests, shrines at fixed spots (src/worldsys/placements.js)
    if (G.worldsys) G.worldsys.placeGreyfields(nav);

    // footstep surfaces from the splat
    const surfaceAt = (x, z) => {
      const s = splat.sample(x, z);
      if (s.road > 0.45) return 'stone';
      if (s.dirt > 0.45) return 'dirt';
      if (s.grass > 0.35) return 'grass';
      return 'ash';
    };

    // minimap image (HUD pass): splat colours + blocked cells
    const minimap = makeMinimap(splat, nav);

    // light sources: area torches + warm glow of Emberwatch beyond the wall
    const lightSources = kit.lights.filter((L) => !L.off);
    lightSources.push({ x: 12, y: 6, z: 134, color: 0xff9a50, intensity: 40, distance: 22, flicker: 0.06, priority: 0.5 });
    lightSources.push({ x: 44, y: 6, z: 134, color: 0xff9a50, intensity: 40, distance: 22, flicker: 0.06, priority: 0.5 });

    const belltowerDoor = chapelRec && chapelRec.tags && chapelRec.tags.entrance;
    const cryptEntry = cryptRec && cryptRec.tags && cryptRec.tags.entrance;
    return {
      group, nav,
      // neue Helden beginnen an Aleits Hütte (Prolog), alle anderen vor dem Tor von Hallstein
      get spawn() { return prologueOpen() && aleitHut ? aleitHut.spawn : { x: 27, z: 111.5, rot: PI }; },
      aleitHut,
      entrances: [
        // journey fix: the gate is 10 m behind a new hero — while the first-minute horde is still on him (aggro'd
        // enemies within 16 m) it stays shut, so backing off mid-fight cannot load Emberwatch (T portal still works)
        { id: 'town', to: 'town', x: 28, z: 121.2, r: 2.6, spawn: { x: 27.5, z: 113, rot: PI }, get locked() { return hordeAtGate(); },
          get hint() { return hordeAtGate() ? 'The gate stays shut with the dead at your back. Break the horde first.' : 'The gate of Hallstein is barred from within.'; } },
        // modelled chapel: the tower door / stairwell anchors of the GLB pieces; procedural: the built-in spots
        belltowerDoor ? { id: 'belltower', to: 'belltower', x: belltowerDoor.x, z: belltowerDoor.z, r: 1.6, spawn: { x: belltowerDoor.x, z: belltowerDoor.z + 3, rot: 0 }, hint: 'The Chiming Tower door will not yield. Something above is tolling.' }
          : { id: 'belltower', to: 'belltower', x: -28.2, z: -87.2, r: 1.6, spawn: { x: -28, z: -83.5, rot: 0 }, hint: 'The Chiming Tower door will not yield. Something above is tolling.' },
        cryptEntry ? { id: 'catacombs', to: 'catacombs', x: cryptEntry.x, z: cryptEntry.z, r: 1.6, level: 1, get locked() { return !(G.character && G.character.flags && G.character.flags.bellWarden); }, spawn: { x: cryptEntry.x, z: cryptEntry.z + 3, rot: 0 }, hint: 'The stairs are sealed while the bell still tolls. Silence the Timekeeper first.' }
          : { id: 'catacombs', to: 'catacombs', x: -4, z: -98.2, r: 1.6, level: 1, get locked() { return !(G.character && G.character.flags && G.character.flags.bellWarden); }, spawn: { x: -4, z: -95, rot: 0 }, hint: 'The stairs are sealed while the bell still tolls. Silence the Timekeeper first.' },
      ],
      waypoints,
      /** Named spots for monster packs / quests (later passes). */
      zones: [
        { id: 'gateHill', x: 44, z: 94, r: 14, tags: ['horde', 'firstMinute'] },
        { id: 'eastFarm', x: 70, z: 62, r: 20, tags: ['farm'] },
        ...(aleitHut ? [{ id: 'aleitHut', x: aleitHut.bench.x, z: aleitHut.bench.z, r: 3, tags: ['wendelhain', 'prologue'] }] : []),
        { id: 'eastField', x: 78, z: 35, r: 14, tags: ['field', 'miniboss'] },
        { id: 'westFarm', x: -68, z: 44, r: 18, tags: ['farm', 'wren'] },
        { id: 'cryptRuins', x: -44, z: -52, r: 12, tags: ['crypt', 'ruins'] },
        { id: 'greenhouse', x: 38, z: -46, r: 12, tags: ['greenhouse'] },
        { id: 'graveyard', x: -61, z: -60, r: 18, tags: ['graveyard', 'shrine'] },
        { id: 'chapelYard', x: -20, z: -78, r: 10, tags: ['chapel'] },
        // quest locations at the chapel (hollow pass): the bell-tower door and the catacomb stairs
        { id: 'belltowerDoor', x: belltowerDoor ? belltowerDoor.x : -28.2, z: belltowerDoor ? belltowerDoor.z + 2 : -85, r: 3, tags: ['chapel', 'entrance'] },
        { id: 'catacombStairs', x: cryptEntry ? cryptEntry.x : -4, z: cryptEntry ? cryptEntry.z + 2 : -96, r: 3, tags: ['chapel', 'entrance'] },
        ...(wrenHouse && wrenHouse.tags && wrenHouse.tags.inside ? [{ id: 'wrenHouse', x: wrenHouse.tags.inside.x, z: wrenHouse.tags.inside.z, r: 2.5, tags: ['wren', 'interior'] }] : []),
        ...GROVES.map(([x, z, r], i) => ({ id: 'grove' + i, x, z, r, tags: ['grove'] })),
      ],
      bounds: { minX: -126, maxX: 126, minZ: -134, maxZ: 121 },
      lightSources,
      flames: kit.flames.filter((F) => !F.off),
      surfaceAt,
      splat,
      minimap,
      stats,
      update(dt, realDt) {
        monumentTime += realDt;
        if (monumentCore) {
          monumentCore.rotation.y += realDt * 0.45;
          monumentCore.position.y = 28.6 + Math.sin(monumentTime * 1.4) * 0.16;
        }
        if (monumentBell) {
          monumentBell.rotation.z = Math.sin(monumentTime * 0.9) * 0.055;
        }
        for (const st of stationAnims) {
          if (st.crystal) {
            st.crystal.rotation.y += realDt * 0.75;
            st.crystal.position.y = st.crystalY + Math.sin(monumentTime * 1.8 + st.phase) * 0.08;
          }
          if (st.ringO) {
            st.ringO.rotation.y += realDt * 0.52;
            st.ringO.rotation.z += realDt * 0.22;
          }
          if (st.ringI) {
            st.ringI.rotation.y -= realDt * 0.85;
            st.ringI.rotation.x += realDt * 0.30;
          }
        }
        if (clockHourHand || clockMinuteHand) {
          let rawHour;
          const clk = G.clock || G.npcs?.clock;
          if (clk && typeof clk.phaseIndex === 'number') {
            const pDur = clk.phaseDuration || 95;
            const prog = Math.max(0, Math.min(1, 1 - ((clk.phaseTimer ?? 0) / pDur)));
            let startH = 6, spanH = 6;
            if (clk.phaseIndex === 1) { startH = 12; spanH = 6; }
            else if (clk.phaseIndex === 2) { startH = 18; spanH = 4; }
            else if (clk.phaseIndex === 3) { startH = 22; spanH = 8; }
            rawHour = (startH + prog * spanH) % 24;
          } else {
            const now = new Date();
            rawHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
          }
          const mins = (rawHour % 1) * 60;
          if (clockMinuteHand) clockMinuteHand.rotation.z = -(mins / 60) * Math.PI * 2;
          if (clockHourHand) clockHourHand.rotation.z = -((rawHour % 12) / 12) * Math.PI * 2;
        }
      },
      dispose() { offHg(); },
    };
  },
};

function makeMinimap(splat, nav) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const minX = nav.minX, minZ = nav.minZ, span = Math.max(nav.maxX - nav.minX, nav.maxZ - nav.minZ);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = minX + (i + 0.5) / size * span, z = minZ + (j + 0.5) / size * span;
      const s = splat.sample(x, z);
      let r = 52, gg = 52, b = 54;
      r += s.grass * -6; gg += s.grass * 4; b += s.grass * -10;
      r += s.dirt * 10; gg += s.dirt * 4;
      r += s.road * 60; gg += s.road * 56; b += s.road * 50;
      if (!nav.isWalkable(x, z)) { r *= 0.35; gg *= 0.35; b *= 0.4; }
      const k = (j * size + i) * 4;
      img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return { canvas: c, minX, minZ, size: span };
}
