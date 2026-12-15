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
import { spawnHallsteinInteractiveDecor, buildWalkableHallsteinWalls } from '../../worldsys/interactiveDecor.js';
import { wendelauenMigration } from '../../npcs/wendelauenMigration.js';
import { G } from '../../core/G.js';

const PI = Math.PI;
const H = 44;                    // expanded wall line (interior ≈ 86×86 m for generous districts)
const IN = 43;                   // walkable interior edge
export const TOWN = {
  campfire: { x: 0, z: 2 },
  waypoint: { x: -5, z: 18.4 },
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
    // Nachtstimmung (kühles Mondlicht, warme Feuerpools); tagsüber blendet engine/environment/dayNightCycle.js zum Tageslicht
    fog: 0x2b2d32, fogDensity: 0.017,
    hemiSky: 0x6d7a86, hemiGround: 0x2c2622, hemiIntensity: 1.75,
    moon: 0xa6b6c8, moonIntensity: 3.4, moonDir: [-0.58, 0.62, 0.6],
    skyMoonDir: [-0.62, 0.36, -0.7],
    exposure: 1.0,
    grading: { exposure: 1.06, contrast: 1.15, saturation: 0.86, lift: [0.006, 0.006, 0.009], gamma: [0.99, 1.0, 1.01], gain: [1.01, 0.995, 0.98], tint: 0xfff4ea, vignette: 0.44, grain: 0.045 },
    bloom: { strength: 0.28, radius: 0.32, threshold: 1.05 },
    heroLight: { intensity: 24, offsetY: 4.8 },   // atmos: the default 36 @ 4 m blew the awnings near Bram out under bloom
    // kein Ascheregen mehr (Glutstaub gibt es nur in Verwerfungsgebieten): nur ein paar Funken und Pollen in der Luft
    ash: { density: 0.12, color: 0xd8d2c0, opacity: 0.45, wind: [0.5, 0, 0.2], fall: 0.25, size: 0.9, flutter: 0.8, emberDensity: 0.22, emberColor: 0xff9a40 },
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
    // Dorfplan (siehe VILLAGE unten): gepflasterte Hauptstraßen vom Marktplatz in alle vier Richtungen, schmalere
    // Gassen in die Viertel. Kanal 2 = Pflaster, Kanal 1 = festgetretene Erde.
    const C = TOWN.campfire;
    for (const r of VILLAGE.streets) splat.polyline(2, r.pts, r.w, 1.2, r.k ?? 0.95);
    for (const r of VILLAGE.lanes) splat.polyline(r.paved ? 2 : 1, r.pts, r.w, 1.3, r.k ?? 0.85);
    for (const c of VILLAGE.plazas) splat.circle(2, c.x, c.z, c.r, c.k ?? 1, c.soft ?? 0.45);

    // Apply player's custom painted paths & ground
    splat.keepPristine();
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

    // ---------------------------------------------------------------- walls (einheitliche dunkle Burgmauer, Torhaus, Türme + Wachen)
    const wallSystem = await buildWalkableHallsteinWalls(group, H);
    const gate = wallSystem.gateLoaded ? null : T.put('town_gate', 0, -H, { rot: 0 });
    if (!wallSystem.loaded) {
      T.line('town_wall_straight', -H + 2, -H, -4, -H, 0);
      T.line('town_wall_straight', 4, -H, H - 2, -H, 0);
      T.line('town_wall_straight', -H, -H + 2, -H, H - 2, PI / 2);
    }
    // east + south (camera side): low palisade so the hero stays visible near the edge
    T.line('palisade_straight', H, -H + 2.5, H, H - 1, -PI / 2);
    T.line('palisade_straight', -H + 2.5, H, H - 1, H, PI);
    if (!wallSystem.towersLoaded) {
      for (const [x, z] of [[-H, -H], [H, -H], [-H, H]]) T.lit('town_wall_tower', x, z, { rot: Math.atan2(-x, -z) }, { intensity: 9, distance: 10 });
    } else {
      for (const [x, z] of [[-H, -H], [H, -H], [-H, H]]) lights.push({ x: x * 0.9, y: 7.5, z: z * 0.9, color: 0xffb257, intensity: 9, distance: 12, flicker: 0.1 });
    }
    T.put('palisade_corner', H, H, { rot: 0.4 });
    if (!wallSystem.loaded) T.put('town_wall_corner', -H, 0, { rot: 0 });
    // gate torches (+ flames) on the town side
    if (wallSystem.gateLoaded) {
      for (const sx of [-2.5, 2.5]) {
        flames.push({ x: sx, y: 2.95, z: -(H - 1.75), scale: 0.55 });
        lights.push({ x: sx, y: 3.3, z: -(H - 2.6), color: 0xffb257, intensity: 9, distance: 12, flicker: 0.13 });
      }
    } else if (gate) {
      for (const a of ['torch_L', 'torch_R']) {
        const t = gate.anchor(a);
        if (!t) continue;
        flames.push({ x: t.x, y: t.y + 0.25, z: t.z, scale: 0.5 });
        const off = gate.toWorld(a === 'torch_L' ? -2.8 : 2.8, 2.9);
        lights.push({ x: off.x, y: t.y + 0.4, z: off.z, color: 0xffb257, intensity: 9, distance: 11, flicker: 0.13 });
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
    migrateTownLayout();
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
    const smithSpot = { x: -22.5, z: 0.0, rot: -PI / 2 };
    T.lit('lamp_post', F.x + 5.2, F.z + 3.2, { rot: PI / 2 + 0.6 }, { intensity: 4.5, distance: 8 });
    await ctx.progress(0.5, 'Unpacking the market…');

    // ---------------------------------------------------------------- merchant (E) & healer (NE)
    const stallDef = G.townStructures?.getStructureDef('town_stall') || { x: 16.5, z: -8.0, rot: 0 };
    const merchSpot = local(stallDef, -2.3, 1.3, 0.35);

    const healDef = G.townStructures?.getStructureDef('town_healer') || { x: 18, z: -20, rot: -0.35 };
    const healSpot = { x: healDef.x - 0.9, z: healDef.z + 3.4, rot: healDef.rot };
    await ctx.progress(0.6, 'Raising the houses…');

    // ---------------------------------------------------------------- Marktplatz, Gassen, Wohnviertel
    await ctx.progress(0.65, 'Aufbau der Marktstände…');
    placeVillage(T, rng.fork('village'));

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
      minX: -80, minZ: -80, size: 160, segments: 120, splat, tile: 4, hilly: true,
      meadow: { dryRoot: 0x1c2512, dryTip: 0x76893f, dryAlt: 0xa39a4e, cover: 0.9, height: 0.72, flowers: 2 },   // gepflegtes Dorfgras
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
    const decorSystem = await spawnHallsteinInteractiveDecor(group, nav);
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
      { id: 'senna', x: 12.2, z: -17.2, rot: -PI / 2, mode: 'work' },
      { id: 'boran', x: -24.5, z: -11.5, rot: -2.35, mode: 'work' },
      { id: 'darin', x: -22.6, z: -2.85, rot: -PI / 2, mode: 'work' },
      { id: 'elise', x: 21.5, z: -2.5, rot: -PI / 2, mode: 'work' },
      // Questgeber der Nebenquests (Hunger-Rudel, Herbsternte, verlorenes Vieh): fehlten bisher im Dorf,
      // ihre Quests ließen sich deshalb nie abgeben. Tagesablauf: villagerAI (torin / gerwin / martha).
      { id: 'torin', x: -3.4, z: -38.8, rot: PI / 2 - 0.4, mode: 'work' },
      { id: 'gerwin', x: 32.5, z: 31.5, rot: 0.3, mode: 'work' },
      { id: 'martha', x: 21.5, z: 22.5, rot: PI, mode: 'work' },
    ];
    if (wrenHome) npcSpots.push({ id: 'wren', x: -0.8, z: 8.2, rot: PI * 0.9, mode: 'idle', talkEvery: 8 });
    if (voranHome) npcSpots.push({ id: 'voran', x: -26.5, z: -9.5, rot: 0.8, mode: 'work' });
    if (lyraHome) npcSpots.push({ id: 'lyra', x: 23.5, z: -17.5, rot: -1.2, mode: 'work' });
    if (theronHome) npcSpots.push({ id: 'theron', x: 23.6, z: 12.6, rot: 0.5, mode: 'work' });
    if (kaelenHome) npcSpots.push({ id: 'kaelen', x: -22.0, z: -3.0, rot: -1.5, mode: 'work' });
    if (G.npcs) {
      // Skip rural residents who have already moved into player-built Wendelauen buildings
      const activeSpots = npcSpots.filter((n) => !wendelauenMigration.isMigratedToWendelauen(n.id));
      await Promise.all(activeSpots.map((n) => G.npcs.spawn(n.id, n.x, n.z, n.rot, { ...n, parent: group }).catch((e) => console.warn('[town] npc', n.id, e))));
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
        wallSystem.update(dt);
        decorSystem.update(dt, realDt);
        // stash lid: opens while the stash panel is open, closes after
        const lid = getLid();
        if (lid) {
          const want = G.ui?.isOpen?.('stash') ? 1 : 0;
          if (lidT > 0 || want) { lidT = Math.max(0, Math.min(1, lidT + (want ? 3 : -2.5) * realDt)); lid.rotation.x = -1.9 * (lidT * lidT * (3 - 2 * lidT)); }
        }
      },
      dispose() { offStash(); decorSystem.dispose(); for (const e of emitters) e?.remove?.(); emitters = []; for (const l of fireLoops || []) { try { l?.stop?.(0.3); } catch (e) { /* */ } } fireLoops = null; },
    };
  },
};

// ------------------------------------------------------------------------------------------------ Dorfplan
// Hallstein als gewachsenes kleines Dorf (Norden = −Z, das Tor liegt im Norden):
//  * Marktplatz um das Ratsfeuer (Ø 24 m, gepflastert) mit Marens Kontor und drei weiteren Ständen
//  * vier Hauptstraßen: Torstraße (N), Südstraße zur Station und zum Denkmalplatz, Schmiedegasse (W), Händlergasse (O)
//  * Handwerkerviertel NW (Schmiede, Steinmetz, Sägewerk), Kräutergasse NO (Heilerin, Druiden), Gasthaus O,
//    Hofviertel SO (Gestüt, Plantage, Kornhof), Wohnviertel SW an der Wohngasse mit Brunnenplatz und Gärten
// Die verschiebbaren Objekte (townStructures) und die Bauplätze (settlement) haben dazu passende Standardplätze.
export const VILLAGE = {
  streets: [
    { name: 'Torstraße', w: 4.6, pts: [{ x: 0, z: -50 }, { x: 0, z: -44 }, { x: 0, z: -10 }] },
    { name: 'Südstraße', w: 4.2, pts: [{ x: 0, z: 13 }, { x: 0, z: 29 }] },
    { name: 'Schmiedegasse', w: 4.2, pts: [{ x: -11, z: 2 }, { x: -19.6, z: 1.4 }] },   // endet am Schmiedehof
    { name: 'Händlergasse', w: 4.2, pts: [{ x: 11, z: 2 }, { x: 33, z: 2 }] },
  ],
  lanes: [
    { name: 'Handwerkergasse', w: 3, pts: [{ x: -17, z: 0 }, { x: -19, z: -12 }, { x: -22, z: -24 }, { x: -24, z: -29 }] },
    { name: 'Kräutergasse', w: 3, pts: [{ x: 2, z: -13 }, { x: 12, z: -13.6 }, { x: 27, z: -14.2 }] },
    { name: 'Hofgasse', w: 3, pts: [{ x: 20, z: 3 }, { x: 18.2, z: 13 }, { x: 18.4, z: 23 }, { x: 27, z: 27.5 }] },
    { name: 'Wohngasse', w: 3.4, paved: true, k: 0.8, pts: [{ x: -2, z: 24 }, { x: -40, z: 24 }] },
    { name: 'Gartenweg 1', w: 1.5, k: 0.7, pts: [{ x: -14.5, z: 25 }, { x: -14.5, z: 41 }] },
    { name: 'Gartenweg 2', w: 1.5, k: 0.7, pts: [{ x: -23.5, z: 29.6 }, { x: -23.5, z: 41 }] },
    { name: 'Gartenweg 3', w: 1.5, k: 0.7, pts: [{ x: -32.5, z: 25 }, { x: -32.5, z: 41 }] },
    { name: 'Zur Heilerin', w: 2.4, k: 0.7, pts: [{ x: 16.5, z: -13.5 }, { x: 16.8, z: -17 }] },
    { name: 'Zum Wachhaus', w: 2.2, k: 0.7, pts: [{ x: 2, z: -35.5 }, { x: 14, z: -35.5 }] },
  ],
  plazas: [
    { name: 'Marktplatz', x: 0, z: 2, r: 12.2, soft: 0.4 },
    { name: 'Schmiedehof', x: -20.6, z: 1, r: 2.8 },
    { name: 'Station', x: -4.4, z: 18.3, r: 3.7 },
    { name: 'Denkmalplatz', x: 0, z: 26, r: 5 },
    { name: 'Brunnenplatz', x: -23.5, z: 26.4, r: 3.4 },
    { name: 'Torplatz', x: 0, z: -40, r: 5 },
  ],
};

/** Ab dieser Version stehen die verschiebbaren Objekte und Bauplätze im neuen Dorfplan. */
const TOWN_LAYOUT = 3;
/** Je Planversion die Objekte, die dabei umgezogen sind (deren gespeicherte Position wird einmalig verworfen). */
const MOVED_IN_LAYOUT = {
  2: [
  'town_well', 'town_notice_board', 'town_stall', 'town_house_1', 'town_house_2', 'town_house_4', 'town_house_5', 'town_house_6',
  'town_cart_broken', 'town_lamp_1', 'town_lamp_2', 'town_lamp_7', 'town_lamp_8', 'town_lamp_9',
  'town_tree_nw', 'town_tree_se', 'town_tree_ne', 'town_tree_sw', 'town_flowerbed_n', 'town_flowerbed_e', 'town_bush_south',
  'town_nature_birch_1', 'town_nature_maple_2', 'town_nature_flowers_a', 'town_nature_flowers_b',
  'town_nature_maple_1', 'town_nature_mushroom_gold',
  'lumber_mill', 'mason_guild', 'royal_stables', 'ember_farm',
],
  3: ['town_well', 'town_waypoint', 'town_house_5', 'royal_stables'],   // weg von Gassen und Straßen
};

/** Alte Spielstände einmalig auf den Dorfplan umstellen (früher verschobene Objekte, die im neuen Plan umgezogen sind). */
function migrateTownLayout() {
  const st = G.settlement?.getState?.();
  if (!st || (st.townLayout || 0) >= TOWN_LAYOUT) return;
  const from = st.townLayout || 0;
  if (st.buildingPositions) for (const [v, ids] of Object.entries(MOVED_IN_LAYOUT)) if (+v > from) for (const id of ids) delete st.buildingPositions[id];
  st.townLayout = TOWN_LAYOUT;
  G.save?.autosave?.('town_layout');
}

/** Punkt im lokalen Raum eines Objekts (lx nach rechts, lz nach vorn) → Welt; dr dreht die Blickrichtung mit. */
function local(def, lx, lz, dr = 0) {
  const r = def.rot || 0, c = Math.cos(r), s = Math.sin(r);
  return { x: def.x + lx * c + lz * s, z: def.z - lx * s + lz * c, rot: r + dr };
}

/** Feste Dorfausstattung: Marktstände, Wohnhäuser der Südreihe, Laternen, Wegweiser, Gärten, Hof und Werkstätten. */
function placeVillage(T, rng) {
  const at = (id, def, lx, lz, dr = 0, o = {}) => { const p = local(def, lx, lz, dr); return T.put(id, p.x, p.z, { rot: p.rot, ...o }); };

  // Marktstände (Front zum Feuer bzw. zur Straße), jeweils mit Waren
  const stalls = [
    { x: -8.6, z: -6.6, rot: PI / 4, goods: 'grain' },
    { x: -8.6, z: 10.6, rot: 3 * PI / 4, goods: 'crates' },
    { x: 8.6, z: 10.6, rot: -3 * PI / 4, goods: 'barrels' },
    { x: -13.5, z: -3.4, rot: 0, goods: 'grain' },
    { x: 12.5, z: 7.6, rot: PI, goods: 'crates' },
  ];
  for (const st of stalls) {
    T.lit('merchant_stall', st.x, st.z, { rot: st.rot }, { intensity: 4.0, distance: 7 });
    if (st.goods === 'grain') { at('sacks', st, -2.7, -0.3, 0.3); at('sacks', st, 2.6, -0.5, -0.4); at('hay_bale', st, 0.4, -2.2, 0.1); }
    else if (st.goods === 'crates') { at('crate', st, -2.5, -0.4, 0.2); at('crate', st, -2.6, -1.5, 0.6); at('barrel', st, 2.5, -0.6); }
    else { at('barrels_stack', st, 2.9, -1.4, -0.2); at('barrel', st, -2.5, -0.3); at('sacks', st, -2.6, -1.6, 0.8); }
  }

  // Wohnviertel: Südreihe der Wohngasse (die Nordreihe sind die verschiebbaren Häuser 1, 2 und 4)
  for (const [id, x] of [['house_b', -19], ['house_a', -28], ['house_a', -37]]) T.lit(id, x, 32.5, { rot: PI }, { intensity: 4.5, distance: 7 });
  // Gärten hinter den Häusern, Holz für den Winter, Bänke an der Gasse
  for (const x of [-10, -19, -28, -37]) {
    T.put('woodpile', x + 2.2, 38.4, { rot: rng.range(-0.3, 0.3) });
    T.put(rng.chance(0.5) ? 'hay_bale' : 'barrel', x - 2.4, 39.8, { rot: rng.range(0, PI) });
  }
  for (const x of [-16, -25, -36.5]) T.put('woodpile', x + 3.9, 13.4, { rot: PI / 2 });
  T.put('bench', -19.6, 27.2, { rot: -PI / 2 });
  T.put('bench', -27.4, 27.2, { rot: PI / 2 });
  T.put('fence_town', -40.4, 36.5, { rot: PI / 2 });
  T.put('fence_town', -5.6, 36.5, { rot: PI / 2 });

  // Laternen entlang der Straßen und Gassen (die verschiebbaren Laternen ergänzen sie)
  const lamps = [
    [-3.2, -32, PI / 2], [3.2, -19, -PI / 2],              // Torstraße
    [-29, 4.8, PI],                                         // Schmiedegasse
    [27, 4.8, PI], [32, -0.8, 0],                           // Händlergasse
    [21, -11.6, PI],                                        // Kräutergasse
    [-20.6, -6, PI / 2], [-18.6, -20, -PI / 2],             // Handwerkergasse
    [-20.7, 21.6, PI], [-30, 26.4, 0], [-38.5, 21.6, PI],   // Wohngasse
    [2.9, 22, -PI / 2],                                     // Südstraße
    [15.8, 17, PI / 2], [23.5, 23.2, 0],                      // Hofgasse
  ];
  for (const [x, z, rot] of lamps) T.lit('lamp_post', x, z, { rot }, { intensity: 4.5, distance: 8 });

  // Wegweiser an den Abzweigungen
  for (const [x, z, rot] of [[-3.4, -17.5, PI / 2], [-16.6, 4.8, PI], [3.3, 18.8, -PI / 2], [22.8, 5.2, PI]]) T.put('signpost', x, z, { rot });

  // Torplatz: Wachbank, Vorräte
  T.put('bench', -6.2, -35.5, { rot: PI / 2 });
  T.put('barrels_stack', -7.6, -39.6, { rot: 0.1 });
  T.put('crate', 7.8, -40.2, { rot: 0.4 });
  T.put('crate', 8.7, -39.4, { rot: 1.1 });

  // Handwerkerviertel: Holz am Sägewerk, Steine und Kisten am Steinmetz
  T.put('woodpile', -19.4, -30.6, { rot: 0.4 });
  T.put('log_fallen', -17.4, -27, { rot: 1.2, collide: false });
  T.put('crate', -31.5, -6.8, { rot: 0.3 });
  T.put('barrel', -32.4, -5.8);

  // Kräutergasse: eingezäuntes Kräuterbeet neben der Heilerhütte (Arbeitsplatz von Senna)
  T.put('fence_wood', 11.2, -19.4, { rot: 0 });
  T.put('fence_wood', 13.2, -19.4, { rot: 0 });
  T.put('fence_wood', 10.2, -18.4, { rot: PI / 2 });
  T.put('urn_a', 14.3, -18.8, { rot: 0.4 });

  // Gasthaus: Fässer an der Rückseite
  T.put('barrels_stack', 31.2, -9.8, { rot: PI / 2 });

  // Hofviertel: Heuwagen, Ballen, Heuhaufen
  T.put('haycart', 13.4, 24.4, { rot: 0.4 });
  T.put('hay_bale', 31, 24, { rot: 0.3 });
  T.put('hay_bale', 32.6, 25.6, { rot: 1.4 });
  T.put('haystack', 38.6, 30.5, { rot: 0.6 });
}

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
