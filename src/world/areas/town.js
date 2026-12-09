// EMBERWATCH (Brief #12, DESIGN §3/§11) — the hub town. ~64×64 m walled village built from env_town.glb:
// stone curtain walls + towers on the north/west (gate north onto the Grey Fields road), sharpened-log palisade on
// the south/east (the camera side, low enough to see over), a central campfire (runtime flames + warm flickering
// light), the blacksmith's forge + anvil W, the merchant stall E, the healer hut NE, the stash chest by the fire,
// the waypoint stone S of the fire, houses, lamps, ash falling, embers rising. Safe zone: no monsters.
// NPCs (G.npcs) are spawned during the build so they stand ready when the loading screen lifts.
// North = −Z. Rot convention: dirX = sin(rot), dirZ = cos(rot) (piece front +Z at rot 0).
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary } from '../props.js';
import { SplatPainter, buildGround, buildSky, makeNoise2D, smoothstep } from '../terrain.js';
import { TOWN_KITS, makeTownPlacer, clonePiece, kitLight, TOWN_COLORS } from './townKit.js';
import { G } from '../../core/G.js';

const PI = Math.PI;
const H = 44;                    // expanded wall line (interior ≈ 86×86 m for generous districts)
const IN = 43;                   // walkable interior edge
export const TOWN = {
  campfire: { x: 0, z: 2 },
  waypoint: { x: 0, z: 13.5 },
  stash: { x: 4.1, z: 4.4, rot: -0.5 },
  forge: { x: -25, z: 0, rot: PI / 2 },
  stall: { x: 16.5, z: -8.0, rot: 0 },
  healer: { x: 18, z: -20, rot: -0.35 },
  gate: { x: 0, z: -H },
  spawn: { x: 1.6, z: 8.6, rot: PI },
  gateSpawn: { x: 0, z: -(H - 4.5), rot: 0 },
};

export default {
  id: 'town',
  name: 'Hallstein',
  subtitle: 'Das Feuer von Hallstein',
  music: 'town',
  ambience: 'town',
  footstep: 'dirt',
  safe: true,              // no monsters (DESIGN §3)
  palette: {
    // cold grey ash night, warmed only by firelight: the moon/hemi stay cool and dim so the amber pools read
    fog: 0x2b2d32, fogDensity: 0.017,
    hemiSky: 0x6d7a86, hemiGround: 0x2c2622, hemiIntensity: 1.75,
    moon: 0xa6b6c8, moonIntensity: 3.4, moonDir: [-0.58, 0.62, 0.6],
    skyMoonDir: [-0.62, 0.36, -0.7],
    exposure: 1.0,
    grading: { exposure: 1.06, contrast: 1.15, saturation: 0.86, lift: [0.006, 0.006, 0.009], gamma: [0.99, 1.0, 1.01], gain: [1.01, 0.995, 0.98], tint: 0xfff4ea, vignette: 0.44, grain: 0.045 },
    bloom: { strength: 0.72, radius: 0.45, threshold: 0.85 },
    heroLight: { intensity: 24, offsetY: 4.8 },   // atmos: the default 36 @ 4 m blew the awnings near Bram out under bloom
    ash: { density: 0.75, color: 0x9a968e, opacity: 0.7, wind: [0.7, 0, 0.3], fall: 0.6, size: 1.4, flutter: 0.6, emberDensity: 0.22, emberColor: 0xff9a40 },
    mist: { density: 0.6, opacity: 0.06, color: 0x5d6270, wind: [0.25, 0, 0.1], height: [0.3, 1.6] },
  },

  async build(ctx) {
    const { rng, group } = ctx;
    const noise = makeNoise2D(rng.fork('noise'));

    // ---------------------------------------------------------------- nav + ground paint
    const nav = new NavGrid({ minX: -56, minZ: -56, maxX: 56, maxZ: 56, cell: 0.5 });
    // interior + a short corridor out through the gate arch (the exit trigger sits in it)
    nav.keepInsidePolygon([
      { x: -IN, z: -IN }, { x: -2.5, z: -IN }, { x: -2.5, z: -(H + 6.5) }, { x: 2.5, z: -(H + 6.5) }, { x: 2.5, z: -IN },
      { x: IN, z: -IN }, { x: IN, z: IN }, { x: -IN, z: IN },
    ]);
    const splat = new SplatPainter(512, -80, -80, 160);
    // trodden dirt inside the walls, scrubby grass outside
    // trodden dirt with patches of grey ash between (ash = what the splat leaves over), scrub along the walls
    splat.fill(1, (x, z) => (Math.abs(x) < H && Math.abs(z) < H ? 0.25 + smoothstep(0.3, 0.62, noise(x * 0.07, z * 0.07, 3)) * 0.7 : 0));
    splat.fill(0, (x, z) => {
      const edge = H - Math.max(Math.abs(x), Math.abs(z));
      return edge > 0 && edge < 7 ? smoothstep(0.45, 0.75, noise(x * 0.11 + 7, z * 0.11, 3)) * smoothstep(7, 2, edge) * 0.85 : 0;
    });
    splat.fill(0, (x, z) => (Math.abs(x) > H + 1 || Math.abs(z) > H + 1 ? smoothstep(0.35, 0.7, noise(x * 0.03, z * 0.03, 3)) : 0));
    // cobbled road from the gate to the square, the square around the fire, lanes to the districts
    const C = TOWN.campfire;
    splat.polyline(2, [{ x: 0, z: -(H + 6) }, { x: 0, z: -H }, { x: 0, z: -18 }, { x: 0, z: C.z }], 4.6, 1.4);
    splat.circle(2, C.x, C.z, 8.5, 1, 0.45);
    splat.polyline(2, [{ x: C.x, z: C.z }, { x: TOWN.waypoint.x, z: TOWN.waypoint.z }, { x: 0, z: 26 }], 4.0, 1.2);
    splat.circle(2, TOWN.waypoint.x, TOWN.waypoint.z, 3.8, 1, 0.5);
    splat.circle(2, 0, 26, 4.8, 1, 0.5); // Monument Plaza
    // West craft avenue (to blacksmith, lumber mill, mason guild)
    splat.polyline(2, [{ x: -4, z: 1 }, { x: -25, z: 0 }], 3.4, 1.2, 0.85);
    splat.polyline(1, [{ x: -16, z: 0 }, { x: -24, z: 22 }], 3.2, 1.3, 0.85);
    splat.polyline(1, [{ x: -16, z: 0 }, { x: -26, z: -20 }], 3.2, 1.3, 0.85);
    // East market & nature avenue (to tavern, stables, druid sanctuary)
    splat.polyline(2, [{ x: 4, z: 1 }, { x: 16, z: 0 }, { x: 26, z: -4 }], 3.4, 1.2, 0.85);
    splat.circle(2, 16.5, -4.5, 4.0, 0.9, 0.6); // apron connecting East road to Mirela's stall
    splat.polyline(1, [{ x: 16, z: 0 }, { x: 26, z: -22 }], 3.2, 1.3, 0.85);
    splat.polyline(1, [{ x: 16, z: 2 }, { x: 22, z: 22 }], 3.4, 1.3, 0.85);

    // Apply player's custom painted paths & ground
    G.buildMode?.applySavedGroundPaint?.(splat, 'town');

    await ctx.progress(0.1, 'Banking the campfire…');

    // ---------------------------------------------------------------- kit
    const kit = new PropKit(group, nav, rng);
    const lib = await loadEnvLibrary(TOWN_KITS);
    const gltfs = [];
    for (const p of TOWN_KITS) { if (G.assets.has(p)) { try { gltfs.push(await G.assets.loadGLB(p)); } catch (e) { /* missing kit → fewer props */ } } }
    if (lib) {
      lib.cutout(['house_a', 'house_b', 'house_c', 'healer_hut', 'forge', 'town_wall_tower', 'town_gate', 'town_wall_straight',
        'palisade_straight', 'palisade_corner', 'merchant_stall', 'banner_pole', 'tree_dead_a', 'tree_dead_b', 'tree_dead_d']);
      lib.tint(['ground_cobble_patch'], 0.5);
    }
    const T = makeTownPlacer(kit, lib);
    const lights = [];
    const flames = [];
    const emit = [];   // smoke / ember emitters (created after the build)
    await ctx.progress(0.25, 'Raising the walls…');

    // ---------------------------------------------------------------- walls
    // north: stone curtain + the gatehouse (front +Z = town side)
    const gate = T.put('town_gate', 0, -H, { rot: 0 });
    T.line('town_wall_straight', -H + 2, -H, -4, -H, 0);
    T.line('town_wall_straight', 4, -H, H - 2, -H, 0);
    // west: stone curtain, town side facing +X
    T.line('town_wall_straight', -H, -H + 2, -H, H - 2, PI / 2);
    // east + south (camera side): low palisade so the hero stays visible near the edge
    T.line('palisade_straight', H, -H + 2.5, H, H - 1, -PI / 2);
    T.line('palisade_straight', -H + 2.5, H, H - 1, H, PI);
    for (const [x, z] of [[-H, -H], [H, -H], [-H, H]]) T.lit('town_wall_tower', x, z, { rot: Math.atan2(-x, -z) }, { intensity: 22, distance: 10 });
    T.put('palisade_corner', H, H, { rot: 0.4 });
    T.put('town_wall_corner', -H, 0, { rot: 0 });
    // gate torches (+ flames) on the town side
    if (gate) {
      for (const a of ['torch_L', 'torch_R']) {
        const t = gate.anchor(a);
        if (!t) continue;
        flames.push({ x: t.x, y: t.y + 0.25, z: t.z, scale: 0.5 });
        const off = gate.toWorld(a === 'torch_L' ? -2.8 : 2.8, 2.9);
        lights.push({ x: off.x, y: t.y + 0.4, z: off.z, color: 0xffb257, intensity: 24, distance: 11, flicker: 0.13 });
      }
    }
    // gate banner poles
    T.put('banner_pole', -5.6, -(H - 2.4), { rot: 0.1, scale: 0.9 });
    T.put('banner_pole', 5.6, -(H - 2.4), { rot: -0.1, scale: 0.9 });
    T.put('town_wall_stairs', -12, -H + 1.6, { rot: 0 });
    T.put('town_wall_stairs', -H + 1.6, 14, { rot: PI / 2 });
    await ctx.progress(0.4, 'Lighting the forge…');

    // ---------------------------------------------------------------- the square: campfire, stash, waypoint
    // All 16 movable town structures (campfire, benches, waypoint, stash, well, stall, healer hut, houses)
    // are spawned dynamically by TownStructuresManager so the player has 100% full building control!
    if (G.townStructures) {
      G.townStructures.spawnAll(group);
    }
    for (const [x, z, r] of [[0, 0, 0], [-3.4, -3.6, 0.6], [3.3, 3.2, 1.2], [-2.6, 4.0, 2.1], [0.4, -9, 0.2], [0, -17, 0.4], [0.6, -25, 1.1], [0, 11.5, 0.5]]) {
      T.put('ground_cobble_patch', C.x + x, C.z + z, { rot: r, collide: false });
    }

    // ---------------------------------------------------------------- blacksmith (W)
    // The village smithy is unified with the settlement's Runen-Schmiede (arcane_forge) plot
    const F = TOWN.forge;
    const forge = null;
    const smithSpot = { x: -22.8, z: 0.0, rot: -PI / 2 };
    T.lit('lamp_post', F.x + 5.2, F.z + 3.2, { rot: PI / 2 + 0.6 }, { intensity: 14, distance: 8 });
    await ctx.progress(0.5, 'Unpacking the market…');

    // ---------------------------------------------------------------- merchant (E) & healer (NE)
    const stallDef = G.townStructures?.getStructureDef('town_stall') || { x: 16.5, z: -8.0, rot: 0 };
    const merchSpot = { x: stallDef.x - 2.3, z: stallDef.z + 1.3, rot: stallDef.rot + 0.35 };

    const healDef = G.townStructures?.getStructureDef('town_healer') || { x: 18, z: -20, rot: -0.35 };
    const healSpot = { x: healDef.x - 0.9, z: healDef.z + 3.4, rot: healDef.rot };
    await ctx.progress(0.6, 'Raising the houses…');

    // ---------------------------------------------------------------- village amenities & flora
    // Lanterns, benches, carts, braziers and trees are spawned dynamically by TownStructuresManager!
    // grass tufts and dead scrub along the walls and under the eaves (no collision)
    const gt = rng.fork('tufts');
    for (let i = 0, tries = 0; i < 90 && tries < 1100; tries++) {
      const x = gt.range(-(IN - 2), IN - 2), z = gt.range(-(IN - 2), IN - 2);
      const sm = splat.sample(x, z);
      if (sm.road > 0.05 || (sm.grass < 0.25 && gt.chance(0.85)) || !nav.isWalkable(x, z, 0.6)) continue;
      T.put(gt.chance(0.15) ? 'bush_dead_b' : gt.chance(0.5) ? 'grass_tuft_a' : 'grass_tuft_b', x, z, { rot: gt.range(0, PI * 2), scale: gt.range(0.8, 1.25), collide: false });
      i++;
    }
    // outside the walls: dead trees and rocks on the hills (no collision needed, nav ends at the walls)
    const tr = rng.fork('outside');
    for (let i = 0; i < 32; i++) {
      const a = tr.range(0, PI * 2), d = tr.range(H + 7, H + 24);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (z < -(H + 2) && Math.abs(x) < 9) continue;   // keep the road out of the gate clear
      T.put(tr.pick(['tree_dead_a', 'tree_dead_b', 'tree_dead_d', 'rock_e', 'rock_b']), x, z, { rot: tr.range(0, PI * 2), scale: tr.range(0.9, 1.25), collide: false });
    }
    await ctx.progress(0.72, 'Calling the townsfolk…');

    const stats = kit.build();

    // ---------------------------------------------------------------- ground + sky
    const ground = buildGround({
      minX: -80, minZ: -80, size: 160, segments: 120, splat, tile: 4,
      tints: { ash: 0xf2f2f0, grass: 0xece8da, dirt: 0xf6ece0, road: 0xf2eee8 },
      height: (x, z) => {
        const d = Math.max(Math.abs(x), Math.abs(z)) - (H + 3);
        if (d <= 0 || (z < -H && Math.abs(x) < 6)) return 0;
        return smoothstep(0, 18, d) * (3 + noise(x * 0.05, z * 0.05, 3) * 8);
      },
    });
    group.add(ground);
    const sky = buildSky({ horizon: this.palette.fog, zenith: 0x07090f, moonDir: this.palette.skyMoonDir, moonColor: 0xdfe6ff });
    group.add(sky);
    nav.finalize();

    // ---------------------------------------------------------------- NPCs (G.npcs, src/npcs/)
    const wrenHome = !!(G.character?.flags?.wrenRescued) || (typeof G.quests?.state === 'function' && G.quests.state('lostInGrey') === 'done');
    const voranHome = !!(G.character?.flags?.voranRescued) || (typeof G.quests?.state === 'function' && G.quests.state('trappedInTheCrypt') === 'done');
    const lyraHome = !!(G.character?.flags?.lyraRescued) || (typeof G.quests?.state === 'function' && G.quests.state('theForgottenGreenhouse') === 'done');
    const theronHome = !!(G.character?.flags?.theronRescued) || (typeof G.quests?.state === 'function' && G.quests.state('theIronHound') === 'done');
    const kaelenHome = !!(G.character?.flags?.kaelenUnlocked) || (typeof G.quests?.state === 'function' && G.quests.state('kindleTheFlame') === 'done');

    const npcSpots = [
      { id: 'aldric', x: smithSpot.x, z: smithSpot.z, rot: smithSpot.rot, mode: 'work' },
      { id: 'mirela', x: merchSpot.x, z: merchSpot.z, rot: merchSpot.rot, mode: 'idle', workEvery: 9 },
      { id: 'oda', x: healSpot.x, z: healSpot.z, rot: healSpot.rot, mode: 'idle', workEvery: 7 },
      { id: 'bram', x: 3.4, z: -(H - 4.8), rot: -PI / 2 + 0.5, mode: 'work' },
      { id: 'tobin', x: -2.2, z: 7.6, rot: PI * 0.85, mode: 'wander', wander: [[-2.2, 7.6], [-5.6, 8.4], [-3.6, 10.8], [-1.5, 10.5]] },
      { id: 'hesk', x: -4.9, z: 1.2, rot: PI / 2, mode: 'idle', talkEvery: 11 },
      { id: 'lys', x: 6.5, z: 8.5, rot: -PI / 2, mode: 'wander', wander: [[6.5, 8.5], [9.5, 5.5], [-3.5, -6.5], [-8.6, -7.5], [3.8, 10], [-6.5, 4.5]] },
      { id: 'kael', x: -3.6, z: -1.6, rot: -2.03, mode: 'work' },
      { id: 'garrick', x: 5.8, z: 21.2, rot: 0.32, mode: 'work' },
      { id: 'senna', x: 9.7, z: 7.5, rot: PI / 2, mode: 'work' },
      { id: 'boran', x: -22.5, z: -17.5, rot: -2.35, mode: 'work' },
      { id: 'darin', x: -25.2, z: -3.5, rot: 0, mode: 'work' },
      { id: 'elise', x: 21.5, z: -2.5, rot: -PI / 2, mode: 'work' },
      // Questgeber der Nebenquests (Hunger-Rudel, Herbsternte, verlorenes Vieh): fehlten bisher im Dorf,
      // ihre Quests ließen sich deshalb nie abgeben. Tagesablauf: villagerAI (torin / gerwin / martha).
      { id: 'torin', x: -3.4, z: -38.8, rot: PI / 2 - 0.4, mode: 'work' },
      { id: 'gerwin', x: -23.5, z: 26.5, rot: 0.3, mode: 'work' },
      { id: 'martha', x: 22.0, z: 22.0, rot: PI, mode: 'work' },
    ];
    if (wrenHome) npcSpots.push({ id: 'wren', x: -0.8, z: 8.2, rot: PI * 0.9, mode: 'idle', talkEvery: 8 });
    if (voranHome) npcSpots.push({ id: 'voran', x: -26.0, z: -17.0, rot: 0.8, mode: 'work' });
    if (lyraHome) npcSpots.push({ id: 'lyra', x: 23.5, z: -17.5, rot: -1.2, mode: 'work' });
    if (theronHome) npcSpots.push({ id: 'theron', x: 19.5, z: 18.0, rot: 0.5, mode: 'work' });
    if (kaelenHome) npcSpots.push({ id: 'kaelen', x: -22.0, z: -3.0, rot: -1.5, mode: 'work' });
    if (G.npcs) {
      await Promise.all(npcSpots.map((n) => G.npcs.spawn(n.id, n.x, n.z, n.rot, { ...n, parent: group }).catch((e) => console.warn('[town] npc', n.id, e))));
    }
    await ctx.progress(0.92, 'Warming the hands…');

    const minimap = makeMinimap(splat, nav);
    const interactables = [];

    const C_pos = G.townStructures?.getStructureDef('town_campfire') || TOWN.campfire;
    const fa = { x: C_pos.x, z: C_pos.z };
    const W_pos = G.townStructures?.getStructureDef('town_waypoint') || TOWN.waypoint;
    const S_pos = G.townStructures?.getStructureDef('town_stash') || TOWN.stash;

    let emitters = [];
    let emitT = 0;
    let fireLoops = null;
    let lidT = 0;
    const getLid = () => G.townStructures?.instances?.get('town_stash')?.chestLid || null;
    const offStash = G.events.on('ui:open', ({ id }) => {
      if (id === 'stash') {
        lidT = Math.max(lidT, 0.001);
        G.audio?.play?.('world_chest_open', { x: S_pos.x, z: S_pos.z });
      }
    });

    const P_pos = G.townStructures?.getStructureDef('town_portal') || { x: 4.5, z: 14.0 };
    const riftDef = G.townStructures?.getStructureDef('town_rift_obelisk') || { x: -9.5, z: 14.5, rot: PI / 4 };
    return {
      group, nav,
      spawn: TOWN.spawn,
      entrances: [
        { id: 'greyfields', to: 'greyfields', x: 0, z: -(H + 4.3), r: 2.2, spawn: TOWN.gateSpawn, hint: 'The road north leads into the Wendelauen.' },
      ],
      waypoints: [{ id: 'town', name: 'Hallstein', x: W_pos.x, z: W_pos.z, rot: W_pos.rot || PI / 4, stone: false }],
      portalSpot: { x: P_pos.x, z: P_pos.z },          // dedicated town portal structure location
      riftObelisk: { x: riftDef.x, z: riftDef.z, rot: riftDef.rot },
      zones: [
        ...npcSpots.map((n) => ({ id: n.id, x: n.x, z: n.z, r: 2.5, tags: ['npc'] })),
        { id: 'campfire', x: C_pos.x, z: C_pos.z, r: 5, tags: ['campfire'] },
        { id: 'stash', x: S_pos.x, z: S_pos.z, r: 2, tags: ['stash'] },
        { id: 'waypoint', x: W_pos.x, z: W_pos.z, r: 2.5, tags: ['waypoint'] },
        { id: 'gate', x: 0, z: -(H - 3.0), r: 4, tags: ['gate'] },
      ],
      interactables,
      bounds: { minX: -IN, maxX: IN, minZ: -(H + 6), maxZ: IN },
      lightSources: [...kit.lights, ...lights],
      flames: [...kit.flames, ...flames],
      surfaceAt: (x, z) => { const s = splat.sample(x, z); if (s.road > 0.45) return 'stone'; if (s.grass > 0.5) return 'grass'; return 'dirt'; },
      splat, minimap, stats,
      update(dt, realDt) {
        // smoke / ember emitters: (re)started whenever one is missing (G.fx.clear() on a respawn drops them)
        emitT -= realDt;
        if (emitT <= 0 && emit.length && G.fx?.emitter) {
          emitT = 2;
          emit.forEach(([p, x, y, z, o], i) => { if (!emitters[i] || !emitters[i].alive) emitters[i] = G.fx.emitter(p, x, y, z, o); });
        }
        // positional crackle at the campfire and the forge (the ambience bed carries the distant fire)
        if (!fireLoops && G.audio?.loop && G.state === 'playing') {
          fireLoops = [];
          try {
            fireLoops.push(G.audio.loop('status_burn_loop', { x: fa.x, z: fa.z, vol: 0.55, fadeIn: 1.5 }));
            if (forge) { const f = forge.anchor('fire'); if (f) fireLoops.push(G.audio.loop('status_burn_loop', { x: f.x, z: f.z, vol: 0.35, fadeIn: 1.5 })); }
          } catch (e) { /* audio is optional */ }
        }
        // stash lid: opens while the stash panel is open, closes after
        const lid = getLid();
        if (lid) {
          const want = G.ui?.isOpen?.('stash') ? 1 : 0;
          if (lidT > 0 || want) { lidT = Math.max(0, Math.min(1, lidT + (want ? 3 : -2.5) * realDt)); lid.rotation.x = -1.9 * (lidT * lidT * (3 - 2 * lidT)); }
        }
      },
      dispose() { offStash(); for (const e of emitters) e?.remove?.(); emitters = []; for (const l of fireLoops || []) { try { l?.stop?.(0.3); } catch (e) { /* */ } } fireLoops = null; },
    };
  },
};

function makeMinimap(splat, nav) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const minX = nav.ox, minZ = nav.oz, span = Math.max(nav.w, nav.h) * nav.cell;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = minX + (i + 0.5) / size * span, z = minZ + (j + 0.5) / size * span;
      const s = splat.sample(x, z);
      let r = 58, gg = 54, b = 50;
      r += s.dirt * 12; gg += s.dirt * 6;
      r += s.road * 62; gg += s.road * 56; b += s.road * 48;
      if (!nav.isWalkable(x, z)) { r *= 0.35; gg *= 0.33; b *= 0.33; }
      const k = (j * size + i) * 4;
      img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // campfire glow dot
  return { canvas: c, minX, minZ, size: span };
}
