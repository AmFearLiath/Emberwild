// worldsys install (Brief #17 waypoints, #18 town portal, #19 destructibles, #20 chests, #94 shrines, #26 weather):
// creates G.interact, G.waypoints, G.portal, G.destructibles, G.chests, G.shrines, G.weather (+ G.worldsys), the
// waypoint panel, the per-frame update (ORDER.world + 1), area lifecycle (area:exit clears, area:enter registers the
// build's waypoints / re-creates portals / starts the weather), hero push-out from solid objects, the G.combat.aoe
// wrap that lets hero attacks break props, debug hooks (G.debug.worldsys) and the F2 "World" section.
// API reference: docs/contracts/pass5.md "worldsys — as built".
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { loadKit, preloadKits, PROPS_GLB, TOWN_GLB, FIELDS_GLB, pushOutHero, root, state } from './common.js';
import { Interact } from './interact.js?v=63';
import { Destructibles } from './destructibles.js';
import { Chests } from './chests.js';
import { Shrines } from './shrines.js';
import { Waypoints } from './waypoints.js';
import { Signposts } from './signposts.js';
import { RegionMapPanel } from '../ui/regionMap.js';
import { UldrunMapPanel } from '../ui/uldrunMap.js';
import { Portal } from './portal.js';
import { Weather } from './weather.js';
import { NatureManager } from './nature.js';
import { SettlementManager } from './settlement.js?v=137';
import { BuildModeManager } from './buildMode.js?v=137';
import { GatheringManager } from './gathering.js?v=169';
import { TownStructuresManager } from './townStructures.js?v=137';
import { AIDirector } from './director.js?v=79';
import { DungeonResetManager } from './dungeonReset.js';
import { placeGreyfields } from './placements.js';
import { fieldProps } from './fieldProps.js';
import { WaypointPanel } from '../ui/waypoints.js';
import { SettlementPanel } from '../ui/settlementPanel.js?v=137';
import { BuildModeUI } from '../ui/buildModeUI.js?v=135';
import { Bestiary } from '../ui/beasts/bestiary.js';
import { Laboratory } from '../ui/beasts/laboratory.js';
import { AnimalHud } from '../ui/hud/animalHud.js';
import { BuildingWindow } from '../ui/buildingWindow.js?v=80';
import { CrisisModal } from '../ui/crisisModal.js?v=79';
import { SettlementDispatch } from '../ui/settlementDispatch.js?v=79';
import { TamingModal } from '../ui/tamingModal.js';
import { AnimalInteractModal } from '../ui/animalInteractModal.js?v=97';
import { provinceQuests } from '../quests/provinceQuests.js?v=2';
import { buildingWorkshop } from '../workshop/buildingWorkshop.js';
import { workshopUI } from '../workshop/workshopUI.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';
import { registerCustomBlueprintResolver, adaptCustomBlueprint, PART_REGISTRY } from './buildingBlueprints.js';

export function installWorldsys(loop) {
  const interact = G.interact = new Interact();
  const destructibles = G.destructibles = new Destructibles();
  const chests = G.chests = new Chests();
  const shrines = G.shrines = new Shrines();
  const waypoints = G.waypoints = new Waypoints();
  const signposts = G.signposts = new Signposts();
  const portal = G.portal = new Portal();
  const weather = G.weather = new Weather();
  const nature = new NatureManager();
  const settlement = new SettlementManager();
  const buildMode = new BuildModeManager();
  const gathering = new GatheringManager();
  const townStructures = G.townStructures = new TownStructuresManager();
  const director = G.director = new AIDirector();
  const dungeonReset = G.dungeonReset = new DungeonResetManager();
  const ws = G.worldsys = { interact, destructibles, chests, shrines, waypoints, portal, weather, nature, settlement, buildMode, gathering, townStructures, director, dungeonReset, placeGreyfields, ready: false };
  G.settlement = settlement;
  G.gathering = gathering;
  if (typeof window !== 'undefined') {
    window.settlement = settlement;
    window.gathering = gathering;
  }
  interact.init();
  weather.init();
  nature.init();
  settlement.init();
  buildMode.init();
  gathering.init();
  director.init();
  const panel = new WaypointPanel(); panel.init();
  const regionPanel = new RegionMapPanel(); regionPanel.init();
  const uldrunPanel = new UldrunMapPanel(); uldrunPanel.init();
  const crownPanel = new SettlementPanel(); crownPanel.init();
  const buildModeUI = new BuildModeUI(); buildModeUI.init();
  G.ui.bestiary = new Bestiary();
  G.ui.beastlab = new Laboratory();
  G.ui.animalHud = new AnimalHud();
  const buildingWindow = G.buildingWindow = new BuildingWindow(); buildingWindow.init();
  const crisisModal = G.crisisModal = new CrisisModal(); crisisModal.init();
  const settlementDispatch = G.settlementDispatch = new SettlementDispatch(); settlementDispatch.init();
  const tamingModal = G.ui.tamingModal = new TamingModal();
  const animalInteractModal = G.ui.animalInteractModal = new AnimalInteractModal();
  provinceQuests.init();

  // Building Workshop & Community Library initialization
  buildingLibrary.load();
  registerCustomBlueprintResolver((id) => {
    const doc = buildingLibrary.getById(id);
    return doc ? adaptCustomBlueprint(doc) : null;
  });
  buildingWorkshop.init();
  workshopUI.init();
  G.buildingWorkshop = buildingWorkshop;
  G.buildingLibrary = buildingLibrary;

  // Preload all modular building workshop parts in background
  preloadKits(PART_REGISTRY.map((p) => p.path));

  root();

  // kits: env_props, env_town, env_fields and living nature assets; placements queue until loaded
  Promise.all([
    loadKit(PROPS_GLB),
    loadKit(TOWN_GLB),
    loadKit(FIELDS_GLB),
    loadKit('assets/nature/BirchTree_1.gltf'),
    loadKit('assets/nature/MapleTree_1.gltf'),
    loadKit('assets/nature/CommonTree_1.gltf'),
    loadKit('assets/nature/Pine_1.gltf'),
    loadKit('assets/nature/Bush_Common_Flowers.gltf'),
    loadKit('assets/nature/Flower_3_Group.gltf'),
    loadKit('assets/nature/Flower_4_Group.gltf'),
    loadKit('assets/nature/Clover_1.gltf'),
    loadKit('assets/nature/Mushroom_Laetiporus.gltf'),
    loadKit('assets/nature/Fern_1.gltf'),
  ]).then(() => {
    destructibles.setReady(); chests.setReady(); shrines.setReady(); waypoints.setReady();
    ws.ready = true;
    if (G.world?.current?.id === 'town' && townStructures) {
      townStructures.spawnAll(root());
    }
  });

  // hero-side area hits break destructibles (wrap, behaviour of G.combat.aoe unchanged)
  if (G.combat && typeof G.combat.aoe === 'function' && !G.combat.aoe._ws) {
    const orig = G.combat.aoe;
    const wrapped = function (x, z, r, faction, hit, opts = {}) {
      const res = orig.call(this, x, z, r, faction, hit, opts);
      try {
        if (destructibles.list.length) {
          const src = (hit && typeof hit === 'object' && hit.source) || (opts && opts.source) || null;
          const heroSide = src ? (src === G.player || src.faction === 'hero') : faction === 'enemy';
          if (heroSide) destructibles.hitShape(x, z, r, opts || {});
        }
      } catch (e) { console.error('[worldsys] aoe hook', e); }
      return res;
    };
    wrapped._ws = true;
    G.combat.aoe = wrapped;
  }

  // area lifecycle
  G.events.on('area:exit', () => {
    fieldProps.clear();
    interact.clear(); destructibles.clear(); chests.clear(); shrines.clear(); waypoints.clear(); signposts.clear(); portal.clear(); weather.onExit();
    townStructures.clear();
    state.colliders.clear();
  });
  G.events.on('area:enter', (payload) => {
    const built = G.world.current && G.world.current.built;
    state.areaKey = `${G.world.current.id}:${G.world.current.seed}:${G.world.current.level}`;
    root();
    const run = (name, fn) => { try { fn(); } catch (e) { console.error(`[worldsys] ${name}.onEnter`, e); } };
    run('chests', () => chests.refreshUsed());
    run('shrines', () => shrines.refreshUsed());
    run('waypoints', () => waypoints.onEnter(built, payload));
    run('signposts', () => signposts.onEnter(built).catch((e) => console.error('[worldsys] signposts.onEnter', e)));
    run('portal', () => { portal.clear(); portal.onEnter(built); });
    run('weather', () => weather.onEnter());
    if (G.world.current?.id === 'town') {
      run('townStructures', () => townStructures.spawnAll(root()));
    }
  });

  loop.add('worldsys', ORDER.world + 1, (dt, rdt) => {
    pushOutHero();
    interact.update(dt, rdt);
    destructibles.update(dt);
    chests.update(dt);
    shrines.update(dt, rdt);
    waypoints.update(dt);
    portal.update(dt, rdt);
    weather.update(dt, rdt);
    nature.update(dt);
    settlement.update(dt);
    buildMode.update(dt);
    gathering.update(dt);
    if (buildingWorkshop && typeof buildingWorkshop.update === 'function') {
      buildingWorkshop.update(dt);
    }
    director.update(dt);
  });

  installDebugHooks();
  installDevSection();
  return ws;
}

function heroSpot(d = 3) {
  const p = G.player;
  const x = p.pos.x + Math.sin(p.rot) * d, z = p.pos.z + Math.cos(p.rot) * d;
  return G.nav ? G.nav.nearestWalkable(x, z, 0.6, 6) || { x, z } : { x, z };
}

function installDebugHooks() {
  const d = G.debug;
  d.worldsys = {
    info: () => ({
      ready: G.worldsys.ready, interact: G.interact.list.size, hovered: G.interact.hovered ? G.interact.hovered.id : null,
      destructibles: G.destructibles.info(), chests: G.chests.info(), shrines: G.shrines.info(), waypoints: G.waypoints.info(),
      portal: G.portal.info(), weather: G.weather.info(), colliders: state.colliders.size,
    }),
    breakAll: () => { let n = 0; for (const r of G.destructibles.list) if (G.destructibles.break(r, G.player ? { x: G.player.pos.x, z: G.player.pos.z } : null)) n++; return n; },
    /** Place a destructible / chest / shrine in front of the hero. */
    prop: (kind = 'barrel', dist = 2.5) => { const s = heroSpot(dist); return !!G.destructibles.place(kind, s.x, s.z, { id: 'dbg_' + kind + Math.random() }); },
    chest: (type = 'normal', dist = 3) => { const s = heroSpot(dist); const r = G.chests.place(type, s.x, s.z, { id: 'dbg_' + type + Math.random(), rot: G.player.rot + Math.PI }); return r ? { x: r.x, z: r.z } : null; },
    openChest: (type = 'normal') => { const s = heroSpot(2); const r = G.chests.place(type, s.x, s.z, { id: 'dbg_' + type + Math.random(), rot: G.player.rot + Math.PI }); if (r) G.chests.open(r); return !!r; },
    shrine: (type = 'damage', dist = 3.5) => { const s = heroSpot(dist); const r = G.shrines.place(type, s.x, s.z, { id: 'dbg_' + type + Math.random() }); return r ? { x: r.x, z: r.z } : null; },
    useShrine: (type = 'damage') => { const s = heroSpot(3); const r = G.shrines.place(type, s.x, s.z, { id: 'dbg_' + type + Math.random() }); if (r) G.shrines.use(r); return !!r; },
    weather: (mode) => G.weather.set(mode),
    lightning: () => G.weather.lightning(),
    discoverAll: () => { for (const id of G.waypoints.defs.keys()) G.waypoints.discover(id); return G.waypoints.list().map((w) => w.id); },
    portal: () => { if (G.portal) G.portal.cd = 0; return G.portal.open(); },
    /** Use the interactable nearest to (x, z) (walk there first when far). */
    interactAt: (x, z) => {
      let best = null, bd = 1e9;
      for (const h of G.interact.list) { const dd = Math.hypot(h.x - x, h.z - z); if (dd < bd && G.interact.isEnabled(h)) { bd = dd; best = h; } }
      if (best) G.interact.use(best);
      return best ? best.id : null;
    },
  };
}

function installDevSection() {
  const dev = G.dev;
  if (!dev || !dev.addSection) return;
  try {
    const s = dev.addSection('World');
    dev.addButton(s, 'Rain', () => G.weather.set('rain'));
    dev.addButton(s, 'Storm', () => G.weather.set('storm'));
    dev.addButton(s, 'Clear (ember dust)', () => G.weather.set('ash'));
    dev.addButton(s, 'Lightning', () => G.weather.lightning());
    dev.addButton(s, 'Town portal', () => G.debug.worldsys.portal());
    dev.addButton(s, 'Stationen entdecken', () => G.debug.worldsys.discoverAll());
    dev.addButton(s, 'Station panel', () => G.ui.open('waypoints'));
    dev.addButton(s, 'Chest (normal)', () => G.debug.worldsys.chest('normal'));
    dev.addButton(s, 'Chest (ornate)', () => G.debug.worldsys.chest('ornate'));
    dev.addButton(s, 'Chest (cursed)', () => G.debug.worldsys.chest('cursed'));
    dev.addButton(s, 'Shrine (random)', () => G.debug.worldsys.shrine(['speed', 'damage', 'gold', 'invulnerable'][Math.floor(Math.random() * 4)]));
    dev.addButton(s, 'Props ring', () => { const p = G.player; ['barrel', 'crate', 'urn', 'bonePile', 'fence', 'barrel'].forEach((k, i) => { const a = i / 6 * Math.PI * 2; G.destructibles.place(k, p.pos.x + Math.sin(a) * 3, p.pos.z + Math.cos(a) * 3, { id: 'dev' + Math.random() }); }); });
    dev.addInfo(s, () => { const w = G.weather.info(); return `weather ${w.mode} rain ${w.rain} · props ${G.destructibles.info().alive}/${G.destructibles.info().placed} · chests ${G.chests.info().placed}`; });
  } catch (e) { console.warn('[worldsys] dev section', e); }
}
