// THE DROWNED CATACOMBS (Brief #14, #10, #16, #20, #63, #106; DESIGN §3, §6). Three seeded rooms-and-corridors levels
// below the Grey Fields chapel (src/world/dungeon/generate.js — same seed + level → same layout), dressed with the
// env_catacombs.glb kit: teal/green wet stone, candle niches (small flickering LightPool lights), shallow water pools
// (footstep 'water') and channels, fog and drifting motes. Stairs link the levels (L1 ↑ Grey Fields chapel crypt).
//   L1 (monster level 7)  — L2 (11, waypoint; the Silt Abbot guards the stairs down: killing him sets
//   character.flags.siltAbbot, emits 'miniboss:defeated' {id: 'siltAbbot'} and unlocks them) — L3 (15) ends in the
//   CISTERN ARENA: a round flooded chamber (cistern kit, dark water, sickly green glow); walking in starts
//   G.bosses.start('motherDrowned', {arena}); after 'boss:defeated' {id: 'motherDrowned'} (or flags.motherDrowned) the
//   sluice stairs on the far side open → 'hollow' level 1.
// Hidden side rooms: cracked walls (pale panel with cracks) break after two hits from any attack / skill aimed at them
// (or a click through G.interact) — debris fragments fly, the nav opens, a small room with a chest (G.chests or a local
// fallback chest that rolls G.items.rollChest → G.loot) and urns waits behind.
// Arena hooks for the boss system: flood(zones, on) renders deep-water discs (bosses apply the slow / DoT; use
// hooks.flooded(x, z) to test a point), exits [{id, x, z}], debrisSpots [{x, z}], centre platform {x, z, r}, waterY.
// Debug: EMBERWILD.debug.catacombs.{info(), breakWalls(), openChests(), killAbbot(), toArena(), flood(on), openPassage()}.
import { FloodHall } from '../../bosses/nerethLair.js';
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { PropKit, loadEnvLibrary } from '../props.js';
import { cloneNode, loadKit, PROPS_GLB } from '../../worldsys/common.js';
import { generateDungeon, T, CELL } from '../dungeon/generate.js';
import { buildDungeonKit, DUNGEON_KITS, makeWaterMaterial, pieceGroup, tuneShadows } from '../dungeon/build.js';
import { SPAWN_PLANS } from '../spawns.js';

const PI = Math.PI;
const LEVELS = {
  1: { mlvl: 7, size: 'medium' },
  2: { mlvl: 11, size: 'large' },
  3: { mlvl: 15, size: 'large', arena: true },
};
const flags = () => (G.character ? (G.character.flags ||= {}) : {});
const lvlDef = (n) => LEVELS[Math.max(1, Math.min(3, n | 0))] || LEVELS[1];
const GREEN = 0x5cff8a;

// ------------------------------------------------------------------------------------------------ spawn plan
const mix = (...e) => e.filter(([, n]) => n > 0).map(([type, n]) => ({ type, n }));
function populateCatacombs({ M, rng, zones, level }) {
  const d = G.world.current?.built?.dungeon;
  if (!d) return 0;
  const L = lvlDef(level);
  const base = L.mlvl;
  let total = 0;
  const add = (a) => { total += a ? a.length : 0; return a; };
  const rooms = zones.filter((z) => z.room != null && !z.tags.includes('stairs') && !z.tags.includes('antechamber'));
  const byDepth = rooms.slice().sort((a, b) => a.depth - b.depth || a.room - b.room);
  const champZ = byDepth[Math.floor(byDepth.length * 0.35)];
  const rareZ = byDepth[Math.min(byDepth.length - 1, Math.floor(byDepth.length * 0.75))];
  for (const z of zones) {
    // only the generator's room / corridor zones (named quest spots, hidden rooms and the cistern stay empty)
    if (z.room == null && !(z.tags && z.tags.includes('corridor'))) continue;
    const r = rng.fork(z.id);
    const lv = base + Math.min(2, Math.floor((z.depth || 0) / 2));
    const pack = (x, zz, m, o = {}) => add(M.spawnPack(null, x, zz, 0, { rng: r.fork('p' + total), mix: m, level: lv, spacing: 1.0, ...o }));
    if (z.tags.includes('corridor')) { pack(z.x, z.z, mix(['ghoulDrowned', r.int(6, 10)], ['archer', r.int(0, 2)])); continue; }
    if (level === 2 && z.tags.includes('stairs')) {
      // the Silt Abbot guards the stairs down (+ his drowned congregation; he pulls more from the water)
      if (!flags().siltAbbot) {
        const st = d.stairs.down;
        const ab = M.spawn('siltAbbot', st.arrive.x, st.arrive.z + 1.5, { level: base + 2, packId: 'siltAbbot', rot: 0 });
        if (ab) { ab.questTarget = 'siltAbbot'; add([ab]); }
        pack(z.x, z.z + 2, mix(['ghoulDrowned', 10], ['archer', 2]), { packId: 'siltAbbot', spacing: 1.3 });
      } else if (!G.world.current?.built?.fromBelow) pack(z.x, z.z, mix(['ghoulDrowned', 8]));   // not on a hero coming up from L3
      continue;
    }
    // journey fix: a hero coming back UP from the level below arrives in the room with the stairs down — no full pack
    // on top of that arrival then (going down, the room keeps its guards; L2 keeps the Silt Abbot above)
    if (z.tags.includes('stairs') && G.world.current?.built?.fromBelow) continue;
    if (z.tags.includes('antechamber')) {
      // the drowned honour guard before the cistern
      pack(z.x, z.z, mix(['knight', 3], ['shieldbearer', 3], ['ghoulDrowned', 12], ['archer', 3]));
      continue;
    }
    const n = Math.max(18, Math.min(40, Math.round(z.size * 0.5)));   // packs of 20–40 are the norm (DESIGN §6)
    const nArch = Math.round(n * r.range(0.08, 0.16));
    const nKn = z.size > 50 ? r.int(1, 3) : r.int(0, 1);
    const nSh = level >= 2 ? r.int(0, 2) : r.int(0, 1);
    const nBl = n > 20 ? r.int(1, 2) : r.int(0, 1);
    pack(z.x, z.z, mix(['ghoulDrowned', n - nArch - nKn - nSh - nBl], ['archer', nArch], ['knight', nKn], ['shieldbearer', nSh], ['bloater', nBl]));
    if (z === champZ) add(M.spawnElitePack(z.x + 1.5, z.z - 1.5, { rank: 'champion', family: r.pick(['ghouls', 'knights', 'wardens']), level: lv + 1, rng: r.fork('champ') }));
    if (z === rareZ && z !== champZ) add(M.spawnElitePack(z.x - 1.5, z.z + 1.5, { rank: 'rare', family: r.pick(['knights', 'ghouls']), level: lv + 1, minionType: 'ghoulDrowned', minions: 6, rng: r.fork('rare') }));
  }
  return total;
}
SPAWN_PLANS.catacombs = populateCatacombs;

// ------------------------------------------------------------------------------------------------ area
export default {
  id: 'catacombs',
  name: 'The Sunken Archive',
  subtitle: 'Below the chapel, the water remembers',
  music: 'catacombs',
  ambience: 'catacombs',
  footstep: 'stone',
  palette: {
    // teal / green, wet stone; warm candle pools are the only warm light (DESIGN §3)
    fog: 0x081514, fogDensity: 0.021, background: 0x040a0a,
    hemiSky: 0x5f9a92, hemiGround: 0x121a18, hemiIntensity: 1.25,
    moon: 0x8fd0c0, moonIntensity: 1.5, moonDir: [-0.35, 0.9, 0.25],
    exposure: 1.05,
    grading: { exposure: 1.08, contrast: 1.14, saturation: 0.9, lift: [0.0, 0.012, 0.011], gamma: [1.0, 0.99, 1.0], gain: [0.97, 1.02, 1.0], tint: 0xe8fff6, vignette: 0.5, grain: 0.05 },
    bloom: { strength: 0.65, radius: 0.5, threshold: 0.85 },
    ash: { density: 0.22, color: 0x9fbfb4, opacity: 0.45, wind: [0.08, 0, 0.05], fall: 0.12, size: 0.8, flutter: 0.4, emberDensity: 0 },
    mist: { density: 0.8, opacity: 0.075, color: 0x3a6f64, wind: [0.12, 0, 0.06], height: [0.05, 1.1] },
  },

  async build(ctx) {
    const { group } = ctx;
    G.dungeonReset?.checkAndReset?.('catacombs');
    const isProvinceDungeon = !!(ctx.isProvinceDungeon || G.isProvinceDungeon || G.playerReturnArea === 'province');
    if (isProvinceDungeon) {
      G.isProvinceDungeon = true;
      G.playerReturnArea = 'province';
    }
    const level = isProvinceDungeon ? 1 : Math.max(1, Math.min(3, ctx.level | 0));
    const L = isProvinceDungeon
      ? { mlvl: Math.max(7, ((ctx.province?.dangerLevel || G.playerZone?.dangerLevel || 1) * 3) + (G.player?.level || 1)), size: 'medium', arena: true }
      : lvlDef(level);
    const d = generateDungeon({ seed: ctx.seed, level, theme: 'catacombs', size: L.size, arena: isProvinceDungeon ? true : !!L.arena, secrets: 2 });
    const nav = d.nav;
    await ctx.progress(0.15, 'Draining the stairwell…');

    const lib = await loadEnvLibrary(DUNGEON_KITS);
    if (!lib || !lib.has('cat_floor_a')) throw new Error('[catacombs] env_catacombs.glb missing');
    if (isProvinceDungeon) {
      try { await loadKit(PROPS_GLB); } catch (e) { console.warn('[catacombs] PROPS_GLB load', e); }
    }
    const kit = new PropKit(group, nav, ctx.rng.fork('kit'));
    // 16 m instancing chunks: the hero light's cube shadow and the frustum cull whole chunks, and 32 m chunks of 4 m walls
    // made the point-shadow pass draw ~2× the triangles of the main view
    kit.pieceChunk = +(G.params?.get('catchunk')) || 16;
    const dk = buildDungeonKit(ctx, d, { kit, lib });
    await ctx.progress(0.45, 'Lighting the candle niches…');

    const lightSources = dk.lights.slice();
    const flames = dk.flames.slice();
    const offs = [];
    const on = (ev, fn) => offs.push(G.events.on(ev, fn));
    const disposers = [];

    // ---------------------------------------------------------------- entrances (stairs)
    const entrances = [];
    // a locked stairwell: its mouth is blocked (grate / rubble) and the trigger waits in front of it (the hint toast);
    // unlocking reopens the mouth and moves the trigger 0.75 m inside, like every open stairwell
    const sealMouth = (ent, x, z) => { ent.z = z + 2.55; ent.r = 1.1; nav.blockBox(x, z + 1.2, 1.0, 0.8, 0); };
    const openMouth = (ent, x, z) => {
      ent.z = z + 1.25; ent.r = 0.85;
      nav.fillRect(x - 0.99, z + 0.45, x + 0.99, z + 1.99, 1);   // this area's grid (G.nav once loaded)
      nav.finalize();
    };
    const st = d.stairs;
    if (st.up) {
      entrances.push(isProvinceDungeon
        ? { id: 'up', to: 'province', entry: 'catacombs', x: st.up.trigger.x, z: st.up.trigger.z, r: 0.8, spawn: { x: st.up.arrive.x, z: st.up.arrive.z, rot: 0 }, hint: 'Die Steinstufen führen zurück an die Oberfläche der Provinz.' }
        : (level === 1
          ? { id: 'up', to: G.playerReturnArea || 'greyfields', entry: 'catacombs', x: st.up.trigger.x, z: st.up.trigger.z, r: 0.8, spawn: { x: st.up.arrive.x, z: st.up.arrive.z, rot: 0 }, hint: G.playerReturnArea === 'province' ? 'Die Steinstufen führen zurück an die Oberfläche der Provinz.' : 'The stairs climb back to the chapel.' }
          : { id: 'up', to: 'catacombs', level: level - 1, entry: 'down', x: st.up.trigger.x, z: st.up.trigger.z, r: 0.8, spawn: { x: st.up.arrive.x, z: st.up.arrive.z, rot: 0 } }));

      if (isProvinceDungeon) {
        const upInteract = G.interact?.add?.({
          id: 'prov_dungeon_up_exit',
          x: st.up.trigger.x,
          z: st.up.trigger.z,
          r: 2.8,
          y: 1.5,
          label: 'Treppe zur Oberfläche',
          sub: '✦ [E] Minenstollen verlassen (Zurück zur Provinz)',
          color: '#a0c4ff',
          onUse: () => {
            G.audio?.play?.('teleport');
            G.isProvinceDungeon = false;
            const prov = ctx.province || G.playerZone || G.character?.playerZone;
            G.world.load('province', {
              entry: 'catacombs',
              seed: String((prov?.id || 1) * 8941 + 103),
              province: prov,
              force: true
            });
          }
        });
        if (upInteract) disposers.push(() => upInteract.remove?.());
      }
    }
    let downEntrance = null;
    if (st.down && !isProvinceDungeon) {
      downEntrance = { id: 'down', to: 'catacombs', level: level + 1, entry: 'up', x: st.down.trigger.x, z: st.down.trigger.z, r: 0.8, spawn: { x: st.down.arrive.x, z: st.down.arrive.z, rot: 0 } };
      if (level === 2 && !flags().siltAbbot) { downEntrance.locked = true; downEntrance.hint = 'A rusted grate bars the stairs. Archivist Morvel keeps its key.'; sealMouth(downEntrance, st.down.x, st.down.z); }
      entrances.push(downEntrance);
    }
    // the L2 stair grate (closed until the Abbot falls)
    let grate = null;
    if (level === 2 && st.down && downEntrance.locked) {
      grate = makePortcullis();
      grate.position.set(st.down.x, 0, st.down.z + 1.92);
      group.add(grate);
    }

    // ---------------------------------------------------------------- waypoint (L2, beside the arrival)
    const waypoints = [];
    let wpSpot = null;
    if (level === 2 && st.up) {
      const nearW = nav.nearestWalkable(st.up.arrive.x + 3.2, st.up.arrive.z + 0.5, 0.9, 4) || { x: st.up.arrive.x + 3, z: st.up.arrive.z };
      wpSpot = nearW;
      const rec = kit.place('waypointStone', nearW.x, nearW.z, { rot: -PI / 2 });
      if (!rec) wpSpot = null;
      waypoints.push({ id: 'catacombs2', name: 'Sunken Archive (Level 2)', x: nearW.x, z: nearW.z, area: 'catacombs', level: 2 });
    }

    // ---------------------------------------------------------------- cracked walls → hidden rooms
    const walls = [];
    const fragIds = [];
    for (let n = 1; n <= 8; n++) {
      const fp = lib.piece(`cat_wall_cracked_frag_${n}`);
      if (!fp || !fp.parts.length) continue;
      const id = `catwall_frag_${n}`;
      if (G.fx?.registerDebrisKind && !G.fx.debrisSys?.kinds?.has?.(id)) G.fx.registerDebrisKind(id, fp.parts[0].geo, fp.parts[0].mat, { cap: 24, life: [7, 10], sink: 1.2, bounce: 0.25, friction: 0.6, castShadow: true, color: 0xffffff });
      fragIds.push({ id, rest: fp.extras.rest || [0, 1, 0] });
    }
    for (const c of dk.cracked) {
      const cp = lib.piece('cat_wall_cracked'), bp = lib.piece('cat_wall_cracked_broken');
      if (!cp) continue;
      // the pale cracked panel faces the host room (rot from the generator: N wall → 0, W wall → π/2)
      const rot = c.inner === 'S' ? 0 : c.inner === 'N' ? PI : c.inner === 'E' ? PI / 2 : -PI / 2;
      const intact = pieceGroup(cp, c.x, c.z, rot);
      group.add(intact);
      let broken = null;
      if (bp) { broken = pieceGroup(bp, c.x, c.z, rot); broken.visible = false; group.add(broken); }
      walls.push({ ...c, rot, intact, broken, hp: 2, done: false, secret: d.secrets.find((s) => s.wall.i === c.i && s.wall.j === c.j) || null });
    }
    // walls already broken in this dungeon (same seed + level) stay broken: character.flags.catacombsWalls['seed:level'] = [k]
    const wallKey = `${ctx.seed}:${level}`;
    const brokenBefore = (flags().catacombsWalls && flags().catacombsWalls[wallKey]) || [];
    walls.forEach((w, k) => {
      if (!brokenBefore.includes(k)) return;
      w.done = true; w.hp = 0; w.intact.visible = false;
      if (w.broken) w.broken.visible = true;
      nav.blockBox(w.x, w.z, 1.0, 0.32, w.dir === 0 || w.dir === 2 ? 0 : PI / 2, 1);
    });
    const rememberWall = (w) => {
      const f = flags(); if (!G.character) return;
      const all = (f.catacombsWalls ||= {});
      const list = (all[wallKey] ||= []);
      const k = walls.indexOf(w);
      if (k >= 0 && !list.includes(k)) list.push(k);
    };
    const hitWall = (w, dmg = 1, from = null) => {
      if (w.done) return false;
      w.hp -= dmg;
      const p = from || G.player?.pos || { x: w.x, z: w.z + 2 };
      if (w.hp > 0) {
        G.fx?.burst?.('dust', w.x, 1.4, w.z, { count: 14, scale: 1.2 });
        G.cam?.shake?.(0.15, 0.2);
        G.audio?.play?.('world_break_stone', { x: w.x, z: w.z, vol: 0.6, pitch: 1.2 });
        // the panel shudders
        w.intact.position.x += (Math.random() - 0.5) * 0.06;
        return true;
      }
      w.done = true;
      w.intact.visible = false;
      if (w.broken) w.broken.visible = true;
      // the opened gap is no longer a 'Cracked Wall' target
      if (w.handle) { try { w.handle.remove(); } catch (e) { /* optional */ } w.handle = null; }
      // physics fragments burst away from the hitter
      let dx = w.x - p.x, dz = w.z - p.z;
      const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const c = Math.cos(w.rot), s = Math.sin(w.rot);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.rot);
      for (const f of fragIds) {
        const [rx, ry, rz] = f.rest;
        const fx = w.x + rx * c + rz * s, fz = w.z - rx * s + rz * c;
        const sp = 3.5 + Math.random() * 3.5;
        G.fx?.debris?.(f.id, fx, ry, fz, { count: 1, quat: q, vx: dx * sp + (Math.random() - 0.5) * 2, vy: 1.5 + Math.random() * 3, vz: dz * sp + (Math.random() - 0.5) * 2 });
      }
      G.fx?.debris?.('stone', w.x, 1.2, w.z, { count: 10, strength: 5, x: dx * 3, z: dz * 3 });
      G.fx?.burst?.('dust', w.x, 1.2, w.z, { count: 40, scale: 2.2 });
      G.cam?.shake?.(0.4, 0.4);
      G.time?.hitStop?.(0.05);
      G.audio?.play?.('world_break_stone', { x: w.x, z: w.z, vol: 1 });
      // open the nav across the whole 2 m edge (the broken frame's slim posts stay visual only: on the 0.5 m grid the
      // 1.44 m opening would leave no cell with the hero's 0.45 m clearance)
      const n = G.nav || nav;
      const horiz = w.dir === 0 || w.dir === 2;
      n.blockBox(w.x, w.z, 1.0, 0.32, horiz ? 0 : PI / 2, 1);
      n.finalize();
      // the map image is drawn once per area from the nav grid: redraw it so the opening shows
      try { const am = G.ui?.map?.current; if (am && typeof am._renderBase === 'function') { am.base = am._renderBase(); am.compDirty = true; } } catch (e) { /* cosmetic */ }
      rememberWall(w);
      G.events.emit('prop:broken', { prop: { kind: 'crackedWall', x: w.x, z: w.z } });
      if (!w.toasted) { w.toasted = true; G.ui?.toast?.('The wall gives way — a hidden chamber!', 3); }
      return true;
    };
    // any hero attack / skill aimed at (or swung beside) a cracked wall hits it
    on('skill:cast', (e) => {
      const p = G.player;
      if (!p || e.caster !== p) return;
      for (const w of walls) {
        if (w.done) continue;
        const dp = Math.hypot(p.pos.x - w.x, p.pos.z - w.z);
        const dt = Number.isFinite(e.x) ? Math.hypot(e.x - w.x, e.z - w.z) : 99;
        if (dt < 2.4 || (dp < 2.8 && Math.cos(Math.atan2(w.x - p.pos.x, w.z - p.pos.z) - p.rot) > 0.3)) hitWall(w, 1, p.pos);
      }
    });

    // ---------------------------------------------------------------- hidden-room loot + urns (after area:enter)
    const chests = [];
    const chestLevel = L.mlvl + 1;
    const fallbackChest = (type, x, z, rot) => {
      const node = lib.nodes.get('chest_' + type) || lib.nodes.get('chest_normal');
      if (!node) return null;
      const g = node.clone(true);
      g.position.set(x, 0, z); g.rotation.set(0, rot, 0);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      group.add(g);
      const lid = g.getObjectByName(node.name + '_lid');
      nav.blockBox(x, z, 0.6, 0.38, rot);
      const ch = { type, x, z, rot, g, lid, open: false, t: 0, fallback: true };
      chests.push(ch);
      return ch;
    };
    const openChest = (ch) => {
      if (ch.open) return;
      ch.open = true;
      G.audio?.play?.(ch.type === 'ornate' ? 'world_chest_ornate' : ch.type === 'cursed' ? 'world_chest_cursed' : 'world_chest_open', { x: ch.x, z: ch.z });
      G.events.emit('chest:opened', { chest: ch, kind: ch.type });
      const fx = ch.x + Math.sin(ch.rot) * 0.9, fz = ch.z + Math.cos(ch.rot) * 0.9;
      const reward = () => {
        const p = G.player, s = (p && p.stats) || {};
        const drops = G.items?.rollChest ? G.items.rollChest({ kind: ch.type, level: chestLevel, difficulty: G.character?.difficulty || 'normal', magicFind: s.magicFind || 0, goldFind: s.goldFind || 0, cls: p?.cls }) : [];
        G.loot?.spawnDrops?.(drops, fx, fz, { rank: ch.type === 'normal' ? 'champion' : 'rare', fountain: true, consumables: true, delay: 0.3 });
        G.fx?.burst?.('gold', ch.x, 0.8, ch.z, { count: 20 });
      };
      if (ch.type === 'cursed' && G.monsters) {
        // the cursed chest's ambush: drowned dead claw out of the floor; the reward drops when the last one falls
        G.ui?.toast?.('The chest screams. The dead answer!', 3);
        G.fx?.burst?.('poison', ch.x, 0.6, ch.z, { count: 30 });
        const packId = `cursedChest${ch.x | 0}_${ch.z | 0}`;
        const ms = G.monsters.spawnPack(null, ch.x, ch.z, 0, { mix: [{ type: 'ghoulDrowned', n: 9 }, { type: 'archer', n: 2 }], level: chestLevel, packId, aggro: true, emerge: true, spacing: 0.9 });
        if (!ms.length) reward();
        else { const off = G.events.on('pack:cleared', (e) => { if (e.packId === packId) { off(); reward(); } }); offs.push(off); }
      } else reward();
    };
    const placeContents = () => {
      d.secrets.forEach((s, k) => {
        const type = k === 0 ? 'ornate' : (level >= 2 && ctx.rng.fork('chest' + k).chance(0.6) ? 'cursed' : 'normal');
        // chest at the back of the hidden room, facing the broken wall
        const w = s.wall;
        const back = w.dir === 0 ? { x: s.x, z: s.z - 1.6, rot: 0 } : { x: s.x - 1.6, z: s.z, rot: PI / 2 };
        let placed = null;
        try { placed = G.chests?.place?.(type, back.x, back.z, { rot: back.rot, level: chestLevel, area: 'catacombs' }) || null; } catch (e) { console.warn('[catacombs] chests.place failed', e); }
        if (!placed) {
          const ch = fallbackChest(type, back.x, back.z, back.rot);
          if (ch && G.interact?.add) {
            try { ch.handle = G.interact.add({ id: `catChest${level}_${k}`, x: ch.x, z: ch.z, r: 1.5, label: type === 'ornate' ? 'Ornate Chest' : type === 'cursed' ? 'Cursed Chest' : 'Chest', onUse: () => openChest(ch), highlight: ch.g }); } catch (e) { /* proximity fallback */ }
          }
        }
        // urns / bone piles in the hidden room's corners
        if (G.destructibles?.place) {
          for (const [ux, uz] of [[-1.9, 1.9], [1.9, 1.9], [-1.9, -1.9], [1.9, -1.9]]) {
            if (ctx.rng.fork(`urn${k}${ux}${uz}`).chance(0.35)) continue;
            try { G.destructibles.place(Math.abs(ux + uz) < 1 ? 'bonePile' : 'urn', s.x + ux, s.z + uz, { rot: ux * uz }); } catch (e) { /* optional */ }
          }
        }
      });
      // urns / bone piles along room walls
      if (G.destructibles?.place) {
        const ur = ctx.rng.fork('urns');
        for (const room of d.rooms) {
          if (room.kind === 'start') continue;
          const n = ur.int(1, 3);
          for (let t = 0, made = 0; t < 12 && made < n; t++) {
            const x = room.minX + 1.2 + ur.next() * (room.maxX - room.minX - 2.4), z = room.minZ + 1.2 + ur.next() * (room.maxZ - room.minZ - 2.4);
            const nearWall = Math.min(x - room.minX, room.maxX - x, z - room.minZ, room.maxZ - z) < 1.6;
            if (!nearWall || !nav.isWalkable(x, z, 0.7)) continue;
            try { G.destructibles.place(ur.chance(0.5) ? 'urn' : 'bonePile', x, z, { rot: ur.range(0, 6.28) }); made++; } catch (e) { break; }
          }
        }
      }
      if (chests.length) nav.finalize();
      // waypoint + cracked-wall interaction labels
      if (wpSpot) { try { G.waypoints?.add?.({ id: 'catacombs2', name: 'Sunken Archive (Level 2)', area: 'catacombs', level: 2, x: wpSpot.x, z: wpSpot.z }); } catch (e) { /* optional */ } }
      if (G.interact?.add) {
        walls.forEach((w, k) => {
          if (w.done) return;   // restored as broken from the save: no label over the open gap
          try { w.handle = G.interact.add({ id: `crackedWall${level}_${k}`, x: w.x, z: w.z, r: 1.7, label: 'Cracked Wall', onUse: () => hitWall(w, 2), highlight: w.intact }); } catch (e) { /* optional */ }
        });
      }
    };
    const offEnter = G.events.on('area:enter', (e) => { if (e.id === 'catacombs') { offEnter(); placeContents(); } });
    offs.push(offEnter);

    // ---------------------------------------------------------------- L2: the Silt Abbot unlocks the stairs down
    const unlockStairs = (announce) => {
      if (!downEntrance || !downEntrance.locked) return;
      downEntrance.locked = false;
      openMouth(downEntrance, st.down.x, st.down.z);
      if (grate) { grate.userData.raise = true; G.fx?.burst?.('dust', grate.position.x, 0.4, grate.position.z, { count: 20 }); }
      G.lights?.add?.({ x: st.down.x, y: 1.5, z: st.down.z + 1.5, color: GREEN, intensity: 14, distance: 7, flicker: 0.1, priority: 1 });
      if (announce) { G.audio?.play?.('world_gate', { x: st.down.x, z: st.down.z }); }
    };
    if (level === 2) {
      let abbotDone = false;
      on('monster:killed', (e) => {
        const m = e.monster;
        if (abbotDone || !m || (m.type !== 'siltAbbot' && e.type !== 'siltAbbot')) return;
        abbotDone = true;
        // G.quests (if present) already marked the flag + handed out the key on this kill; both are idempotent
        flags().siltAbbot = true;
        G.events.emit('miniboss:defeated', { id: 'siltAbbot', monster: m, area: 'catacombs', level });
        const pos = e.pos || m.pos;
        G.fx?.burst?.('gold', pos.x, 1.2, pos.z, { count: 26 });
        G.fx?.lightFlash?.(pos.x, 1.5, pos.z, GREEN, 30, 8, 0.6);
        if (!G.quests) G.ui?.toast?.("The Abbot's key slips from his drowned fingers. The stairs below are open.", 5);
        setTimeout(() => G.ui?.toast?.('Somewhere behind you, the grate over the deep stair grinds open.', 4), G.quests ? 2600 : 5200);
        unlockStairs(true);
        G.save?.write?.('miniboss');
      });
    }

    // ---------------------------------------------------------------- L3: the cistern arena
    let arena = null;
    const floods = [];
    let floodMat = null;
    let passage = null;
    if (d.arena) {
      const A = d.arena, ax = A.x, az = A.z;
      const has = (id) => lib.has(id);
      // Halle der Flutwächterin: Becken, Säulen, Regale, Podeste, Leuchter und steigendes Wasser kommen aus bosses/nerethLair.js
      const lair = isProvinceDungeon ? null : await FloodHall.build({ group, nav, ax, az, won: !!flags().motherDrowned });
      if (lair) disposers.push(() => lair.dispose());
      if (!lair && has('cistern_platform')) kit.placePiece(lib.piece('cistern_platform'), ax, az, { noCollide: true });
      for (let k = 0; k < 12; k++) {
        const th = k * PI / 6;
        if (has('cistern_rim_segment')) kit.placePiece(lib.piece('cistern_rim_segment'), ax, az, { rot: th, noCollide: true });
        if (k === 0) continue;   // south: the entrance (chord walls below)
        const camSide = Math.sin(th) + Math.cos(th) > 0.55;
        const id = camSide ? 'cistern_wall_low_segment' : 'cistern_wall_segment';
        if (has(id)) kit.placePiece(lib.piece(id), ax, az, { rot: th });
      }
      // the entrance gap: low chord walls either side of the 4 m passage
      for (const sgn of [-1, 1]) {
        if (has('cat_wall_low')) kit.placePiece(lib.piece('cat_wall_low'), ax + sgn * 3.6, az + 19.75, { sx: 1.6, noCollide: true });
        nav.blockBox(ax + sgn * 3.6, az + 19.75, 1.6, 0.3, 0);
      }
      // broken pillars standing in the water + culvert outlets on the far rim
      for (const a of [PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4]) if (!lair && has('cistern_pillar_broken')) kit.placePiece(lib.piece('cistern_pillar_broken'), ax + Math.sin(a) * 10, az + Math.cos(a) * 10, { rot: a * 1.7 });
      for (const a of [PI - 0.75, PI + 0.75, -PI / 2 - 0.3]) {
        if (!has('cistern_pipe_outlet')) break;
        const rec = kit.placePiece(lib.piece('cistern_pipe_outlet'), ax + Math.sin(a) * 19.0, az + Math.cos(a) * 19.0, { rot: a + PI });
        const l = rec.anchor('light_1');
        if (l) lightSources.push({ x: l.x, y: l.y, z: l.z, color: lair ? 0x3fb8c4 : GREEN, intensity: lair ? 7 : 12, distance: 8, flicker: 0.12, priority: 0.9 });
      }
      for (const a of [PI / 2 + 0.75, -PI / 2 - 0.75]) if (has('cistern_stairs')) kit.placePiece(lib.piece('cistern_stairs'), ax + Math.sin(a) * 16.4, az + Math.cos(a) * 16.4, { rot: a + PI, noCollide: true });
      // the sluice stairs down to the Burning Hollow (north rim), choked with rubble until the Mother is dead
      const sx = ax, sz = az - 17.4;
      if (has('cat_stairs_down')) kit.placePiece(lib.piece('cat_stairs_down'), sx, sz, { rot: 0 });
      nav.fillRect(sx - 0.99, sz + 0.45, sx + 0.99, sz + 1.99, 1);   // walk into the stairwell mouth to take it
      const rubble = pieceGroup(lib.piece('cat_debris_a'), sx, sz + 1.6, 0.4, { scale: 1.6 });
      group.add(rubble);
      const rubble2 = pieceGroup(lib.piece('cat_debris_b'), sx + 0.3, sz + 2.6, 2.1, { scale: 1.3 });
      group.add(rubble2);
      if (!isProvinceDungeon) {
        passage = { id: 'hollow', to: 'hollow', level: 1, entry: 'catacombs', x: sx, z: sz + 1.25, r: 0.85, locked: !flags().motherDrowned,
          spawn: { x: sx, z: sz + 5, rot: 0 }, hint: G.t('boss.nereth.sealed') };
        if (passage.locked) sealMouth(passage, sx, sz);
        entrances.push(passage);
      }
      if (!lair) {
        // water: the pool (wading depth) + a dark bed below it, sickly green glow
        const pool = new THREE.Mesh(new THREE.CircleGeometry(15.05, 72).rotateX(-PI / 2), makeWaterMaterial({ color: 0x0b302a, emissive: 0x06301c, opacity: 0.86, repeat: 0.35, flow: [0.012, 0.02] }));
        pool.position.set(ax, 0.06, az); pool.renderOrder = 2; pool.receiveShadow = true; group.add(pool);
        const bed = new THREE.Mesh(new THREE.CircleGeometry(15.2, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c1a16, roughness: 1 }));
        bed.position.set(ax, -0.9, az); group.add(bed);
        disposers.push(() => { pool.geometry.dispose(); pool.material.normalMap?.dispose(); pool.material.dispose(); bed.geometry.dispose(); bed.material.dispose(); });
        lightSources.push({ x: ax, y: 0.9, z: az, color: GREEN, intensity: 22, distance: 14, flicker: 0.06, priority: 1 });
        for (const a of [PI / 3, PI, -PI / 3]) lightSources.push({ x: ax + Math.sin(a) * 9, y: 0.6, z: az + Math.cos(a) * 9, color: 0x3cff9a, intensity: 12, distance: 11, flicker: 0.08, priority: 0.7 });
      }
      lightSources.push({ x: sx, y: 1.6, z: sz + 2.4, color: 0xffb257, intensity: 10, distance: 6, flicker: 0.3, priority: 0.6 });
      // flood hook: telegraphed zones turn into deep water (visual; the boss applies slow / damage)
      floodMat = makeWaterMaterial({ color: 0x061a18, emissive: 0x0a3a22, opacity: 0.9, repeat: 0.5, flow: [0.05, 0.08] });
      floodMat.userData.flow = [0.05, 0.08];
      const floodGeo = new THREE.CircleGeometry(1, 40).rotateX(-PI / 2);
      const foamGeo = new THREE.RingGeometry(0.88, 1.0, 48).rotateX(-PI / 2);
      const foamMat = new THREE.MeshBasicMaterial({ color: 0x7dffc0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
      disposers.push(() => { floodGeo.dispose(); foamGeo.dispose(); foamMat.dispose(); floodMat.normalMap?.dispose(); floodMat.dispose(); });
      const hooks = {
        flood(zones, onState = true) {
          if (!onState) {
            for (const f of floods) if (!zones || !zones.length || zones.some((z) => Math.hypot(z.x - f.x, z.z - f.z) < 0.5)) f.target = 0;
            return floods.length;
          }
          for (const z of zones || []) {
            const m = new THREE.Mesh(floodGeo, floodMat);
            m.scale.set(z.r, 1, z.r); m.position.set(z.x, 0.02, z.z); m.renderOrder = 3;
            const foam = new THREE.Mesh(foamGeo, foamMat);
            foam.position.y = 0.01; foam.renderOrder = 4;
            m.add(foam);   // a churning pale-green rim marks the deep water
            group.add(m);
            floods.push({ x: z.x, z: z.z, r: z.r, mesh: m, h: 0, target: 1, ttl: z.dur ?? null });
            G.fx?.burst?.('water', z.x, 0.3, z.z, { count: 16, scale: Math.min(2.5, z.r * 0.5) });
          }
          if (zones && zones.length) G.audio?.play?.('world_water_splash', { x: zones[0].x, z: zones[0].z });
          return floods.length;
        },
        /** True when (x, z) lies in a flooded (deep-water) zone. */
        flooded(x, z) { for (const f of floods) if (f.target > 0 && Math.hypot(x - f.x, z - f.z) < f.r) return true; return false; },
        exits: [{ id: 'south', x: ax, z: az + 20.5 }, { id: 'hollow', x: sx, z: sz + 1.25 }],
        debrisSpots: Array.from({ length: 8 }, (_, k) => ({ x: ax + Math.sin(k * PI / 4 + 0.3) * 12, z: az + Math.cos(k * PI / 4 + 0.3) * 12 })),
        platform: { x: ax, z: az, r: 3.4 },
        waterY: 0.06,
      };
      arena = { x: ax, z: az, r: 19, hooks, started: false, rubble: [rubble, rubble2], lair };
      const openPassage = (announce) => {
        if (!passage || (!passage.locked && !arena.rubble[0].visible)) return;
        passage.locked = false;
        openMouth(passage, sx, sz);
        for (const r of arena.rubble) r.visible = false;
        G.lights?.add?.({ x: sx, y: 1.2, z: sz + 1.0, color: 0xff7a30, intensity: 26, distance: 9, flicker: 0.2, priority: 1 });
        if (announce) {
          G.fx?.burst?.('dust', sx, 1, sz + 2, { count: 50, scale: 2.4 });
          G.cam?.shake?.(0.5, 0.8);
          G.audio?.play?.('world_quake', { x: sx, z: sz });
          setTimeout(() => G.ui?.toast?.(G.t('boss.nereth.open'), 6), 1600);
        }
      };
      arena.openPassage = openPassage;
      if (passage && !passage.locked) openPassage(false);

      // Return portal spawner for provincial dungeon
      let portalMeshGroup = null;
      let portalInteractHandle = null;
      const spawnProvinceReturnPortal = (px, pz) => {
        if (portalMeshGroup) return;
        portalMeshGroup = new THREE.Group();
        portalMeshGroup.position.set(px, 0.1, pz);

        // 1. Standing 3D portal ring arch
        const ring = cloneNode('portal_ring');
        if (ring) {
          ring.scale.set(1.2, 1.2, 1.2);
          portalMeshGroup.add(ring);
        }

        // 2. Swirling glowing vertical portal disc
        const pMat = new THREE.MeshBasicMaterial({
          color: 0x4fc3f7,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide
        });
        const pDisc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), pMat);
        pDisc.position.set(0, 1.75, 0);
        pDisc.renderOrder = 10;
        portalMeshGroup.add(pDisc);

        // 3. Ground ripple ring
        const rGeo = new THREE.RingGeometry(1.6, 2.3, 36).rotateX(-Math.PI / 2);
        const rMat = new THREE.MeshBasicMaterial({ color: 0x4fc3f7, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
        const groundRing = new THREE.Mesh(rGeo, rMat);
        groundRing.position.y = 0.05;
        groundRing.renderOrder = 9;
        portalMeshGroup.add(groundRing);

        group.add(portalMeshGroup);
        disposers.push(() => {
          pDisc.geometry.dispose(); pMat.dispose();
          rGeo.dispose(); rMat.dispose();
          if (portalMeshGroup) group.remove(portalMeshGroup);
        });

        // 4. Strong celestial blue light & particle pillar
        lightSources.push({ x: px, y: 2.2, z: pz, color: 0x4fc3f7, intensity: 28, distance: 16, flicker: 0.05, priority: 1 });
        G.fx?.burst?.('portal', px, 1.2, pz, { count: 45, color: 0x4fc3f7 });
        G.fx?.column?.(px, pz, { color: 0x4fc3f7, height: 16, dur: 9999, width: 2.5 });

        // 5. Clickable Interactable (with label: !)
        portalInteractHandle = G.interact?.add?.({
          id: 'prov_return_portal_' + Math.round(px),
          x: px,
          z: pz,
          r: 3.5,
          y: 2.5,
          label: 'Provinz-Rückkehrportal',
          sub: '✦ [E] Durch das Portal zurück zur Provinz reisen',
          color: '#4fc3f7',
          onUse: () => {
            G.audio?.play?.('teleport');
            G.isProvinceDungeon = false;
            const prov = ctx.province || G.playerZone || G.character?.playerZone;
            G.world.load('province', {
              entry: 'catacombs',
              seed: String((prov?.id || 1) * 8941 + 103),
              province: prov,
              force: true
            });
          }
        });
        if (portalInteractHandle) disposers.push(() => portalInteractHandle.remove?.());

        // 6. Map POI marker on minimap
        try {
          G.ui?.map?.addMarker?.({
            id: 'prov_dungeon_exit_portal',
            x: px,
            z: pz,
            kind: 'poi',
            label: 'Provinz-Rückkehrportal',
            color: '#4fc3f7'
          });
        } catch (e) { /* ignore */ }

        // 7. Area entrance trigger so walking into the portal triggers return
        entrances.push({
          id: 'prov_arena_portal',
          to: 'province',
          entry: 'catacombs',
          x: px,
          z: pz,
          r: 2.4
        });
      };
      arena.spawnProvinceReturnPortal = spawnProvinceReturnPortal;
      const onBossDown = (e) => {
        const id = e?.id || e?.boss?.id || e?.boss?.type;
        if (id !== 'motherDrowned') return;
        const f = flags();
        f.motherDrowned = true;
        openPassage(true);
        G.save?.write?.('boss');
      };
      on('boss:defeated', onBossDown);
      on('boss:killed', onBossDown);
      on('player:respawn', () => { if (!flags().motherDrowned) arena.started = false; });
    }

    // ---------------------------------------------------------------- finish
    const stats = kit.build();
    tuneShadows(group);
    for (const l of kit.lights) lightSources.push(l);
    nav.finalize();
    await ctx.progress(0.9, 'Listening to the water…');

    const surfaceAt = (x, z) => {
      if (arena && Math.hypot(x - arena.x, z - arena.z) < 15) return !arena.lair || arena.lair.wetAt(x, z) > 0.03 ? 'water' : 'stone';
      const s = nav.surfaceAt(x, z);
      return s === 'water' ? 'water' : 'stone';
    };
    // zones for packs / quests
    const zones = d.spawnZones.map((z) => ({ ...z, tags: [...z.tags] }));
    if (arena) zones.push({ id: 'cistern', x: arena.x, z: arena.z, r: 15, tags: ['arena', 'boss'] });
    // named spots for quest markers (src/data/text/quests.js): the Abbot's hall + the deep stair on L2
    if (level === 2 && st.down) {
      zones.push({ id: 'siltAbbot', x: st.down.arrive.x, z: st.down.arrive.z + 1.5, r: 6, tags: ['miniboss'] });
      zones.push({ id: 'deepStair', x: st.down.trigger.x, z: st.down.trigger.z, r: 2, tags: ['stairs'] });
    }
    for (const s of d.secrets) zones.push({ id: `secret${s.id}`, x: s.x, z: s.z, r: 2.5, tags: ['secret'] });

    const spawn = st.up ? { x: st.up.arrive.x, z: st.up.arrive.z, rot: 0 } : { x: d.rooms[d.startRoom].x, z: d.rooms[d.startRoom].z, rot: 0 };
    let wpNear = false;
    // life in the stillness: drips ripple the water near the hero, dust trickles from the cracks of unbroken walls
    const wetCells = d.water;
    let dripT = 0.5, crackT = 1;
    const ambientFx = (dt, p) => {
      dripT -= dt;
      if (dripT <= 0) {
        dripT = 0.3 + Math.random() * 0.45;
        let spot = null;
        if (arena && Math.hypot(p.pos.x - arena.x, p.pos.z - arena.z) < 24) {
          const a = Math.random() * Math.PI * 2, r = 3.8 + Math.random() * 10.5, w = arena.lair;
          const sx = arena.x + Math.sin(a) * r, sz = arena.z + Math.cos(a) * r;
          if (w) { if (w.wetAt(sx, sz) > 0.05) w.ripple(sx, sz, 0.22); } else spot = { x: sx, z: sz, y: 0.06 };
        } else if (wetCells.length) {
          for (let t = 0; t < 5 && !spot; t++) {
            const w = wetCells[(Math.random() * wetCells.length) | 0];
            if (Math.hypot(w.x - p.pos.x, w.z - p.pos.z) < 15) spot = { x: w.x + (Math.random() - 0.5) * (w.kind === 'pool' ? 1.7 : 0.6), z: w.z + (Math.random() - 0.5) * 1.6, y: w.kind === 'pool' ? 0.04 : -0.22 };
          }
        }
        if (spot) G.fx?.ring?.(spot.x, spot.z, 0x8fe0c8, 0.45 + Math.random() * 0.45, 1.1, { intensity: 0.5, thickness: 0.09, y: spot.y - 0.04 });
      }
      crackT -= dt;
      if (crackT <= 0) {
        crackT = 1.3 + Math.random() * 1.4;
        for (const w of walls) {
          if (w.done || Math.hypot(p.pos.x - w.x, p.pos.z - w.z) > 9) continue;
          G.fx?.burst?.('dust', w.x + (Math.random() - 0.5) * 1.2, 2.2 + Math.random() * 1.2, w.z + (Math.random() - 0.5) * 0.4, { count: 4, scale: 0.6 });
        }
      }
    };
    const built = {
      group, nav, spawn, entrances, waypoints, zones, lightSources, flames, surfaceAt, stats,
      bounds: d.bounds, dungeon: d, arena, walls, chests, fromBelow: ctx.entry === 'down',
      /** Monster level of this dungeon level (7 / 11 / 15; difficulty scaling is applied by the spawner). */
      areaLevel: L.mlvl, monsterLevel: L.mlvl,
      update(dt, realDt) {
        dk.update(realDt);
        arena?.lair?.update(dt, realDt);
        if (arena) {
          const m = arena.hooks && floodMat?.normalMap; if (m) { m.offset.x += 0.05 * realDt; m.offset.y += 0.08 * realDt; }
          for (let i = floods.length - 1; i >= 0; i--) {
            const f = floods[i];
            if (f.ttl != null) { f.ttl -= dt; if (f.ttl <= 0) f.target = 0; }
            f.h += Math.sign(f.target - f.h) * Math.min(Math.abs(f.target - f.h), dt * 1.8);
            f.mesh.position.y = 0.02 + f.h * 0.34;
            const fs = f.r * (0.92 + 0.08 * Math.min(1, f.h * 1.5) + 0.02 * Math.sin(G.time.now * 5 + f.x));
            f.mesh.scale.set(fs, 1, fs);
            if (f.target === 0 && f.h <= 0.001) { group.remove(f.mesh); floods.splice(i, 1); }
          }
        }
        if (grate && grate.userData.raise && grate.visible) {
          grate.position.y += dt * 1.6;
          if (grate.position.y > 3.2) grate.visible = false;
        }
        const p = G.player;
        if (!p || !p.alive || G.state !== 'playing') return;
        ambientFx(dt, p);
        // fallback chests open when the hero walks up to them
        for (const ch of chests) {
          if (ch.open) { if (ch.lid && ch.t < 1) { ch.t = Math.min(1, ch.t + realDt * 2.5); ch.lid.rotation.x = -1.1 * (1 - (1 - ch.t) ** 3); } continue; }
          if (Math.hypot(p.pos.x - ch.x, p.pos.z - ch.z) < 1.7) openChest(ch);
        }
        if (wpSpot && !wpNear && Math.hypot(p.pos.x - wpSpot.x, p.pos.z - wpSpot.z) < 4) {
          wpNear = true;
          try { G.waypoints?.discover?.('catacombs2'); } catch (e) { /* optional */ }
        }
        // cistern: walking in wakes the boss
        if (arena && !arena.started && Math.hypot(p.pos.x - arena.x, p.pos.z - arena.z) < 16.5) {
          if (isProvinceDungeon) {
            arena.started = true;
            G.audio?.ambience?.setArea?.('cistern');
            const prov = ctx.province || G.playerZone || G.character?.playerZone;
            const bLevel = L.mlvl;
            const bossId = (prov?.id || 1) % 2 === 0 ? 'grievingColossus' : 'ninefoldMaw';
            const bossTitle = bossId === 'ninefoldMaw' ? 'Aschmaul-Tiefenschläfer' : 'Minen-Goliath der Tiefe';

            G.ui?.toast?.(`⚠️ Ein uralter Wächter erwacht: ${bossTitle}!`, 5.0);

            let defeatedHandled = false;
            const onBossDefeated = () => {
              if (defeatedHandled) return;
              defeatedHandled = true;
              G.audio?.play?.('quest_complete');
              G.audio?.play?.('loot_drop_legendary');
              G.ui?.toast?.(`🏆 ${bossTitle} bezwungen! Ein Rückkehr-Portal zur Provinz ist erschienen.`, 7.0);
              G.settlement?.addResources?.({ iron: 35, stone: 35, gold: 60 });
              spawnProvinceReturnPortal(arena.x, arena.z);
              if (arena.openPassage) arena.openPassage(true);
            };

            const unsubGuardian = G.events?.on?.('guardian:defeated', onBossDefeated);
            const unsubBoss = G.events?.on?.('boss:defeated', onBossDefeated);
            const unsubKilled = G.events?.on?.('boss:killed', onBossDefeated);
            if (unsubGuardian) offs.push(unsubGuardian);
            if (unsubBoss) offs.push(unsubBoss);
            if (unsubKilled) offs.push(unsubKilled);

            if (G.bosses?.spawnGuardian) {
              G.bosses.spawnGuardian(bossId, {
                x: arena.x,
                z: arena.z,
                level: bLevel,
                name: bossTitle,
                onDeath: onBossDefeated,
                arena: { x: arena.x, z: arena.z, r: arena.r, level: bLevel, hooks: arena.hooks }
              });
            } else if (G.bosses?.start) {
              G.bosses.start('motherDrowned', {
                level: bLevel,
                onDeath: onBossDefeated,
                arena: { x: arena.x, z: arena.z, r: arena.r, level: bLevel, hooks: arena.hooks, lair: arena.lair }
              });
            }
          } else if (!flags().motherDrowned) {
            arena.started = true;
            G.audio?.ambience?.setArea?.('cistern');
            if (G.bosses?.start) {
              // the boss level follows the area's monster level (L3 = 15), not the dungeon level number
              try { G.bosses.start('motherDrowned', { level: L.mlvl + 1, arena: { x: arena.x, z: arena.z, r: arena.r, level: L.mlvl + 1, hooks: arena.hooks, lair: arena.lair } }); } catch (e) { console.error('[catacombs] bosses.start failed', e); }
            } else {
              console.warn('[catacombs] Nereth fehlt');
            }
          }
        }
      },
      dispose() {
        for (const off of offs) { try { off(); } catch (e) { /* already gone */ } }
        for (const f of floods) group.remove(f.mesh);
        floods.length = 0;
        for (const fn of disposers) fn();
        for (const w of walls) { try { w.handle?.remove?.(); } catch (e) { /* optional */ } }
        for (const ch of chests) { try { ch.handle?.remove?.(); } catch (e) { /* optional */ } }
        dk.dispose();
      },
    };
    return built;
  },
};

/** Iron portcullis (L2 stairs, raised when the Silt Abbot dies). */
function makePortcullis(width = 1.75, height = 2.8) {
  const g = new THREE.Group();
  g.name = 'portcullis';
  const mat = new THREE.MeshStandardMaterial({ color: 0x2c3330, roughness: 0.5, metalness: 0.75 });
  const bar = new THREE.CylinderGeometry(0.045, 0.05, height, 6).translate(0, height / 2, 0);
  const n = 7;
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bar, mat); m.position.x = -width / 2 + (i + 0.5) * width / n; m.castShadow = true; g.add(m); }
  const cross = new THREE.BoxGeometry(width, 0.09, 0.09);
  for (const y of [0.35, 1.3, 2.25]) { const m = new THREE.Mesh(cross, mat); m.position.y = y; m.castShadow = true; g.add(m); }
  return g;
}

// ------------------------------------------------------------------------------------------------ debug hooks
function installDebug() {
  const d = G.debug;
  if (!d || d.catacombs) return;
  const B = () => (G.world?.id === 'catacombs' ? G.world.current.built : null);
  d.catacombs = {
    info() {
      const b = B(); if (!b) return null;
      const dg = b.dungeon;
      return { level: G.world.current.level, hash: dg.hash, rooms: dg.rooms.length, secrets: dg.secrets.length, walls: b.walls.map((w) => ({ x: w.x, z: w.z, done: w.done })),
        stairs: { up: dg.stairs.up && dg.stairs.up.arrive, down: dg.stairs.down && dg.stairs.down.arrive }, arena: b.arena ? { x: b.arena.x, z: b.arena.z, started: b.arena.started } : null,
        entrances: b.entrances.map((e) => ({ id: e.id, to: e.to, level: e.level, locked: !!e.locked, x: +e.x.toFixed(1), z: +e.z.toFixed(1) })), chests: b.chests.map((c) => ({ type: c.type, open: c.open })),
        stats: b.stats, lights: b.lightSources.length, flags: { ...(G.character?.flags || {}) } };
    },
    breakWalls() { const b = B(); if (!b) return 0; let n = 0; for (const w of b.walls) { while (!w.done) { w.hp = 1; G.events.emit('skill:cast', { skillId: 'debug', caster: G.player, x: w.x, z: w.z }); } n++; } return n; },
    secretSpot(k = 0) { const b = B(); const s = b?.dungeon.secrets[k]; return s ? { x: s.x, z: s.z, wall: s.wall } : null; },
    killAbbot() { const m = G.monsters?.list.find((a) => a.type === 'siltAbbot' && a.alive); if (m) { G.monsters.kill(m, { killer: G.player }); return true; } return false; },
    toArena() { const b = B(); if (!b?.arena) return false; return G.debug.teleport({ x: b.arena.x, z: b.arena.z + 18 }); },
    flood(on = true) { const b = B(); if (!b?.arena) return 0; const a = b.arena; return a.hooks.flood([{ x: a.x + 6, z: a.z + 4, r: 4 }, { x: a.x - 7, z: a.z - 3, r: 3.5 }], on); },
    openPassage() { const b = B(); if (!b?.arena) return false; G.events.emit('boss:defeated', { id: 'motherDrowned' }); return !b.entrances.find((e) => e.id === 'hollow').locked; },
  };
}
installDebug();
