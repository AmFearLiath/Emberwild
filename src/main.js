// Emberwild boot: creates every system in order, registers the frame update order, wires the game flow
// (title → intro → character creation → play) and exposes window.EMBERWILD = {G, debug, ready}.
// SHARED FILE: other contributors add their systems with small additive edits (see "SYSTEMS" marks).
//
// Test URL params: ?autostart=1&cls=ironclad&seed=1234&quality=low|medium|high&area=greyfields&nointro=1
import { G, setState } from './core/G.js';
import { EventBus } from './core/events.js';
import { i18n, t } from './core/i18n.js';
import deDict from './data/locales/de.js';
import enDict from './data/locales/en.js';
import { Settings } from './core/settings.js';
import { AutoResolution } from './core/autoResolution.js';
import { Quality } from './core/quality.js';
import { SaveSystem } from './core/save.js';
import { UnlockSystem } from './core/unlocks.js';
import { AssetLibrary } from './core/assets.js';
import { Input } from './engine/input/inputSystem.js';
import { GameLoop, ORDER } from './engine/core/gameLoop.js';
import { SpatialHash } from './core/spatial.js';
import { createAudioStub } from './core/stubs.js';
import audio, { attachAudioHooks } from './audio/index.js';
import { itemsApi } from './items/index.js';
import { RenderContext } from './engine/core/renderContext.js';
import { DayNightCycle } from './engine/index.js?v=2';
import { ViewCamera } from './engine/camera/viewCamera.js';
import { LightPool } from './render/lights.js';
import { PostFX } from './render/post.js';
import { FX } from './render/fx/index.js';
import { OcclusionCutout } from './render/occlusion.js';
import { World } from './world/world.js';
import { Player } from './entities/player.js';
import { UIManager } from './ui/ui.js?v=2';
import { LoadingScreen } from './ui/loading.js';
import { TitleScreen } from './ui/title.js';
import { Intro } from './ui/intro.js';
import { CreateScreen } from './ui/create.js';
import { getDefaultClassPortrait } from './items/itemIcons.js';
import { SettingsPanel } from './ui/settingsPanel.js';
import { PauseMenu } from './ui/pause.js';
import { Hud } from './ui/hud.js?v=5';
import { DevPanel } from './ui/devPanel.js?v=17';
import { DevWorkbench } from './ui/devWorkbench.js';
import { PhotoMode } from './ui/photo.js';
import { installDevExtras } from './ui/devExtras.js';
import { AdminDashboard } from './admin/adminDashboard.js';
import { authManager } from './auth/authManager.js';
import { authDialog } from './auth/authDialog.js';
import { installCombat } from './combat/install.js';
import { MonsterManager } from './entities/monsters/manager.js';
import { AnimalManager } from './entities/animals/animalManager.js?v=19';
import { installSkills } from './skills/index.js';
import { installLoot } from './loot/index.js';
import { installTalents } from './game/talents.js';
import { installInventory } from './inventory/index.js';
import { installRift } from './rift/index.js'; // G.rift: rift mode (src/rift/, area rift, src/ui/rift.js)
import { installModes } from './modes/index.js'; // G.demo (F3) + G.companion (B): shared bot brain (src/modes/)
import { installNpcs } from './npcs/index.js?v=84'; // G.npcs: townsfolk rigs, hover/click → dialogue (src/npcs/)
import { installDialogue } from './ui/dialogue.js?v=5'; // panel 'dialogue' + G.dialogue (src/ui/dialogue.js)
import { installProgression } from './quests/install.js?v=5'; // G.quests, G.difficulty, quest log / tracker / markers, ending
import { installEconomy } from './ui/economy/index.js'; // G.economy + panels merchant / blacksmith / healer (src/game/economy.js, src/ui/economy/)
import { installBosses } from './bosses/index.js'; // G.bosses: boss fights + rift guardians, debug.boss/guardian (src/bosses/)
import { installInteractKey } from './game/interactKey.js?v=1'; // F: nächstes Ziel benutzen / aufheben
import { installWorldsys } from './worldsys/index.js?v=142'; // G.interact / waypoints / portal / destructibles / chests / shrines / weather (src/worldsys/)
import { catalog } from './core/catalog/index.js';
import { SITES } from './data/sites.js';
import { registerAreas as registerDungeons } from './dungeon/library.js';
import { installWays as installDungeonWays } from './dungeon/ways.js';

const VERSION = '1.0.0';
window.G = G;
G.catalog = catalog;
window.EMBERWILD = { G, debug: G.debug, ready: false, version: VERSION };

async function boot() {
  const params = G.params = new URLSearchParams(location.search);

  // ---------------------------------------------------------------- core
  G.events = new EventBus();
  G.settings = new Settings().load();

  // Initialize i18n
  i18n.register('de', deDict);
  i18n.register('en', enDict);
  const userLang = G.settings?.get?.('language') || 'de';
  i18n.setLocale(userLang);
  G.i18n = i18n;
  G.t = t;

  G.quality = new Quality();
  G.quality.init(params.get('quality'));
  G.save = new SaveSystem();
  G.unlocks = new UnlockSystem();
  G.save.init();
  G.assets = new AssetLibrary();
  // Audio (ARCHITECTURE §14): the real synthesized AudioSystem. The AudioContext is created on the first
  // user gesture (or now, if the page already had one) and is never recreated; the stub is only a fallback.
  try { G.audio = audio; audio.init(); } catch (e) { console.warn('[boot] audio unavailable, using the silent stub', e); G.audio = createAudioStub(); }
  // Items + loot rolls (ARCHITECTURE §10): pure data/generation API used by loot, merchant, dev panel.
  G.items = itemsApi;
  G.spatial = new SpatialHash(4);

  // ---------------------------------------------------------------- configuration & dual-engine bootloader
  try {
    const cfgRes = await fetch(`config.json?t=${Date.now()}`).catch(() => null);
    if (cfgRes && cfgRes.ok) {
      G.config = await cfgRes.json();
    }
  } catch (e) {
    console.warn('[boot] config.json load error', e);
  }
  G.config = G.config || { engine: 'legacy', version: '2.0.0-dev' };
  G.config.discord = G.config.discord || {};

  // Also parse .env directly if served by local server
  try {
    const envRes = await fetch(`.env?t=${Date.now()}`).catch(() => null);
    if (envRes && envRes.ok) {
      const text = await envRes.text();
      for (const line of text.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
          const k = trimmed.substring(0, eqIdx).trim();
          const v = trimmed.substring(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
          if (k === 'DISCORD_CLIENT_ID' && v) G.config.discord.clientId = v;
          if (k === 'DISCORD_REDIRECT_URI' && v) G.config.discord.redirectUri = v;
          if (k === 'DISCORD_GUILD_ID' && v) G.config.discord.guildId = v;
        }
      }
    }
  } catch (e) {}
  // On a live domain, never let a localhost redirectUri from config.json override the real origin
  if (typeof window !== 'undefined' && !/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname)) {
    if (!G.config.discord.redirectUri || /localhost|127\.0\.0\.1/i.test(G.config.discord.redirectUri)) {
      G.config.discord.redirectUri = `${window.location.origin}/`;
    }
  }

  // Eine Engine (E1): alte Umschalter aus früheren Versionen entfernen
  try { localStorage.removeItem('ew_engine_override'); } catch { /* kein localStorage */ }
  G.activeEngineType = 'emberwild';

  // ---------------------------------------------------------------- render
  const canvas = document.getElementById('game');
  G.engine = new RenderContext(canvas);
  G.engine.init();
  G.input = new Input(canvas);
  G.input.init();
  G.cam = new ViewCamera(G.camera);
  G.cam.init();
  G.lights = new LightPool();
  G.lights.init();
  G.post = new PostFX();
  G.post.init(G.engine);

  // ---------------------------------------------------------------- ui shell (needed by fx numbers + loading)
  G.ui = new UIManager();
  G.ui.init();
  G.fx = new FX();
  G.fx.init();
  G.occlusion = new OcclusionCutout(); // occluders dissolve around the hero (render/occlusion.js)
  G.ui.loading = new LoadingScreen();
  G.ui.loading.init();

  // ---------------------------------------------------------------- world + player
  G.world = new World();
  G.world.defaultSeed = params.get('seed') || '1337';
  G.world.register('greyfields', () => import('./world/areas/greyfields.js'), { name: 'The Wendelauen', level: 1 });
  // SYSTEMS: other areas register here (town, belltower, catacombs, hollow, ashthrone, rift)
  G.world.register('town', () => import('./world/areas/town.js?v=4'), { name: 'Hallstein', level: 1 });
  G.world.register('rift', () => import('./world/areas/rift.js'), { name: 'The Rift', level: 1 });
  G.world.register('catacombs', () => import('./world/areas/catacombs.js'), { name: 'The Sunken Archive', level: 1 });
  G.world.register('belltower', () => import('./world/areas/belltower.js'), { name: 'The Chiming Tower', level: 1 });
  G.world.register('hollow', () => import('./world/areas/hollow.js'), { name: 'The Ember Shafts', level: 1 });
  G.world.register('ashthrone', () => import('./world/areas/ashthrone.js'), { name: 'The Silent Station', level: 1 });
  G.world.register('uldrun', () => import('./world/areas/uldrun.js'), { name: 'Kristallhalle von Uldrun', level: 1 });
  G.world.register('province', () => import('./world/areas/provinceZone.js?v=6'), { name: 'Provinz-Zone', level: 1 });
  // Schauplätze der Wendelauen (Weltkonzept Ardun 6a): ein Gebiet je Eintrag in data/sites.js
  for (const [id, def] of Object.entries(SITES)) G.world.register(id, () => import('./world/areas/site.js').then((m) => ({ default: m.siteModule(id) })), { name: def.name, level: 1 });
  installDungeonWays();
  registerDungeons();   // eigene und mitgelieferte Dungeons aus dem Editor (src/dungeon/)
  G.player = new Player();
  G.player.init();
  // map game events → sounds, listener follow, title/area music on state changes, volume settings
  if (!G.audio.isStub) attachAudioHooks(G, G.audio);

  // ---------------------------------------------------------------- ui screens
  const title = new TitleScreen(); title.init();
  const intro = new Intro(); intro.init();
  const create = new CreateScreen(); create.init();
  const settingsPanel = new SettingsPanel(); settingsPanel.init();
  const pause = new PauseMenu(); pause.init();
  const hud = new Hud(); hud.init();
  const dev = new DevPanel(); dev.init();
  const devWorkbench = new DevWorkbench(dev); devWorkbench.init();
  const photo = new PhotoMode(); photo.init();
  G.ui.title = title; G.ui.intro = intro; G.ui.create = create; G.ui.hud = hud; G.ui.photo = photo;

  // ---------------------------------------------------------------- accounts & administration
  await authManager.init();
  G.auth = authManager;

  const adminDashboard = new AdminDashboard();
  adminDashboard.init();
  G.admin = adminDashboard;

  authDialog.init();
  G.authDialog = authDialog;

  // ---------------------------------------------------------------- frame order (ARCHITECTURE §1)
  const loop = G.loop = new GameLoop();
  new AutoResolution().init();
  loop.add('input', ORDER.input, () => G.input.update());
  loop.add('spatial', ORDER.spatial, () => G.spatial.update());
  loop.add('player', ORDER.player, (dt) => G.player.update(dt));
  // SYSTEMS: skills (ORDER.skills), companion, monsters, combat, loot register here
  G.monsters = new MonsterManager(); G.monsters.init(); // monsters + allied minions, spawns, F2 "Monsters" (src/entities/monsters/)
  loop.add('monsters', ORDER.monsters, (dt, rdt) => G.monsters.update(dt, rdt));
  const animals = new AnimalManager(); animals.init();
  loop.add('animals', ORDER.monsters - 0.1, (dt) => animals.update(dt));
  installCombat(loop); // G.combat + G.stats + G.progression + G.killstreak + G.potions + death screen (src/combat/install.js)
  installSkills(loop); // G.skills (ORDER.skills): skill bar + input + the Ironclad skills + skills panel K (src/skills/)
  installLoot(loop); // G.loot (ORDER.loot): kill drops, 3D ground items, rarity beams, labels, pickup, gold, F2 "Loot" (src/loot/)
  installTalents(loop); // G.talents + talents page N + HUD unspent-points badge (src/game/talents.js, src/ui/talents.js)
  loop.add('world', ORDER.world, (dt, rdt) => G.world.update(dt, rdt));
  // SYSTEMS: quests / rift / demo register here
  loop.add('fx', ORDER.fx, (dt, rdt) => G.fx.update(dt, rdt));
  loop.add('photo', ORDER.camera - 1, () => photo.update(), { real: true });
  loop.add('camera', ORDER.camera, (rdt) => G.cam.update(rdt), { real: true });
  loop.add('occlusion', ORDER.camera + 1, (rdt) => G.occlusion.update(rdt), { real: true });
  G.dayNight = new DayNightCycle({ dayDurationMinutes: 24, startHour: 10.0 });
  loop.add('daynight', ORDER.lights - 0.5, (dt) => G.dayNight.update(dt));
  loop.add('lights', ORDER.lights, (dt, rdt) => G.lights.update(dt, rdt));
  loop.add('audio', ORDER.audio, (dt, rdt) => G.audio.update(dt, rdt));
  loop.add('save', ORDER.ui - 3, (rdt) => G.save.update(rdt), { real: true });
  loop.add('intro', ORDER.ui - 2, (rdt) => intro.update(rdt), { real: true });
  loop.add('hud', ORDER.ui - 1, (rdt) => hud.update(rdt), { real: true });
  loop.add('ui', ORDER.ui, (rdt) => G.ui.update(rdt), { real: true });
  loop.setRender((rdt) => G.engine.render(rdt));
  loop.start();

  installDebug();
  installDevExtras();
  installInventory(loop); // G.inventory / G.equipment / G.stash + inventory, character, stash panels (src/inventory/, src/ui/inventory/); after installDebug: owns debug.give
  installRift(loop); // G.rift (ORDER.rift): rift runs, obelisk, rift HUD + dialog, debug.startRift (src/rift/)
  installModes(loop); // G.demo (ORDER.demo) + G.companion (ORDER.companion), debug.demo / companion (src/modes/)
  installNpcs(loop); // G.npcs (order 71): NPC rigs + idle anims, hover names, click → walk → dialogue (src/npcs/)
  installDialogue(); // G.dialogue + panel 'dialogue' (src/ui/dialogue.js)
  installEconomy(loop); // G.economy + panels merchant / blacksmith / healer + HUD scroll count (after installInventory: reuses its sheet)
  installProgression(loop); // G.difficulty + G.quests (ORDER.quests) + quest log J, HUD tracker, markers, difficulty selector, ending (src/quests/install.js)
  installBosses(loop); // G.bosses (ORDER.monsters + 2): Corvin Thale, Mother of the Drowned, Varkhul, rift guardians (src/bosses/)
  installInteractKey(loop);
  installWorldsys(loop); // G.interact, G.waypoints (+ panel 'waypoints'), G.portal (T), G.destructibles, G.chests, G.shrines, G.weather (src/worldsys/)

  // ---------------------------------------------------------------- game flow
  const flow = {
    async newGame() {
      await title.hide();
      if (params.get('nointro') !== '1') await intro.play();
      await create.open();
    },
    async continueGame(c) {
      await title.hide();
      G.save.select(c.id);
      await G.player.setClass(c.cls, c.name, { equipment: c.equipment });
      await enterGame(c);
    },
    async quitToTitle() {
      G.save.write('quit');
      G.ui.closeAll();
      photo.exit();
      G.player.setActive(false);
      G.character = null;
      setState('menu');
      title.show();
    },
  };
  title.onNewGame = () => flow.newGame();
  title.onContinue = (c) => flow.continueGame(c);
  title.onWorkshop = () => {
    title.hide();
    G.buildingWorkshop?.openWorkshop();
  };
  create.onBack = () => { create.close(); G.player.setActive(false); setState('menu'); title.show(); };
  create.onConfirm = async (cls, name, portrait) => { create.close(); await startNewCharacter(cls, name, { portrait }); };
  pause.onQuit = () => flow.quitToTitle();
  G.flow = flow;
  /** Dungeon-Editor öffnen (Admin-Panel, play.html?dungeon=). Wird erst beim ersten Öffnen geladen. */
  G.openDungeonEditor = async (id, o) => (await import('./dungeon/editor/index.js')).installEditor().open(id, o);

  // ---------------------------------------------------------------- first area (title backdrop)
  // &dungeon=<Kennung|new>: gleich in den Dungeon-Editor (Admin-Panel)
  const wantEditor = params.get('dungeon');
  const areaId = G.world.has(params.get('area')) ? params.get('area') : 'greyfields';
  // &level=n: area level of a multi-level area (catacombs 1–3, hollow 1–2) for the backdrop + autostart
  const areaLevel = parseInt(params.get('level'), 10) || undefined;
  if (!wantEditor) await G.world.load(areaId, { state: 'menu', level: areaLevel });
  // compile the lazily created FX shaders (telegraphs, rings, beams) now, not on their first use in combat
  await G.fx.warmup?.();

  // ---------------------------------------------------------------- GPU Recovery Check
  const isGpuRecovery = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('ew_gpu_recovery_active') === '1';
  if (isGpuRecovery) {
    sessionStorage.removeItem('ew_gpu_recovery_active');
    const wasWorkshop = sessionStorage.getItem('ew_workshop_recovery_was_open') === '1';
    sessionStorage.removeItem('ew_workshop_recovery_was_open');

    const rawBp = sessionStorage.getItem('ew_workshop_recovery_bp');
    sessionStorage.removeItem('ew_workshop_recovery_bp');
    let recoveredBp = null;
    if (rawBp) {
      try { recoveredBp = JSON.parse(rawBp); } catch (e) {}
    }

    if (wasWorkshop && G.buildingWorkshop) {
      title.hide(0);
      setState('playing');
      G.buildingWorkshop.openWorkshop(recoveredBp);
      setTimeout(() => {
        if (G.ui?.toast) {
          G.ui.toast('3D-Grafiksystem wiederhergestellt. Bauplan & Änderungen erfolgreich geladen!', 4.0);
        }
      }, 600);
    } else {
      const lastCharId = G.save.data?.lastCharId;
      const char = G.save.data?.characters?.find((c) => c.id === lastCharId) || G.save.data?.characters?.[0];
      if (char) {
        title.hide(0);
        await flow.continueGame(char);
        setTimeout(() => {
          if (G.ui?.toast) {
            G.ui.toast('3D-Grafiksystem wiederhergestellt. Spielstand erfolgreich geladen!', 4.0);
          }
        }, 600);
      } else {
        setState('menu');
        title.show();
      }
    }
  } else if (wantEditor) {
    setState('menu'); title.hide(0);
    try { await G.openDungeonEditor(wantEditor === 'new' ? 'new' : wantEditor); } catch (e) { console.error('[editor]', e); await G.world.load('greyfields', { state: 'menu' }); title.show(); }
  } else if (params.get('autostart') === '1') {
    const cls = ['ironclad', 'hexweaver', 'gravecaller'].includes(params.get('cls')) ? params.get('cls') : 'ironclad';
    if (params.get('nointro') !== '1') { setState('menu'); await intro.play(); }
    await startNewCharacter(cls, params.get('name') || 'Tester', { area: areaId, level: areaLevel });
  } else {
    setState('menu');
    title.show();
  }
  window.EMBERWILD.ready = true;
  window.EMBERWILD.dayNight = G.dayNight;
  window.EMBERWILD.currentEngine = G.activeEngineType;
  G.events.emit('game:ready', {});
}

/** Create, select and start a fresh character. */
async function startNewCharacter(cls, name, opts = {}) {
  const c = G.save.create(cls, name, { seed: G.world.defaultSeed, area: opts.area || 'greyfields' });
  c.portrait = opts.portrait || getDefaultClassPortrait(cls);
  if (opts.level && c.location) c.location.level = opts.level;
  G.save.select(c.id);
  await G.player.setClass(cls, name, { equipment: c.equipment });
  await enterGame(c);
  return c;
}

/** Put the selected character into the world at its saved location. */
async function enterGame(c) {
  const p = G.player;
  p.level = c.level;
  p.hp = p.maxHp;
  if (!c.portrait) c.portrait = getDefaultClassPortrait(c.cls);
  p.portrait = c.portrait;
  p.setActive(true);
  G.cam.stopCinematic(false);
  G.cam.mode = 'follow';
  G.cam.follow(p);
  const loc = c.location || {};
  if (loc.playerZone || c.playerZone) {
    G.playerZone = loc.playerZone || c.playerZone;
  }
  const area = G.world.has(loc.area) ? loc.area : 'greyfields';
  await G.world.load(area, { seed: c.seed, level: loc.level || 1, x: loc.x, z: loc.z, state: 'playing', force: true });
  G.save.write('enter');
}

/** G.debug (ARCHITECTURE §17) — what exists in pass 1; later systems add spawn/give/killAll/... */
function installDebug() {
  const d = G.debug;
  Object.assign(d, {
    /** teleport('greyfields', opts) loads an area; teleport({x, z}) moves within the current area. */
    teleport(target, opts = {}) {
      if (typeof target === 'string') return G.world.load(target, { ...opts, state: 'playing' });
      const p = G.player;
      const spot = G.nav ? G.nav.nearestWalkable(target.x, target.z, p.radius, 12) : target;
      if (!spot) return false;
      p.placeAt(spot.x, spot.z, p.rot);
      G.cam.snap();
      return true;
    },
    god(on = true) { G.player.setGod(on); return G.player.god; },
    /** Show an equipment.glb visual on the hero: equip('helm', 'helm_c'), equip('shoulders', 'shoulder_b'), equip('weapon', null). */
    equip(slot, visualId) { return G.player.model ? G.player.model.setEquipment(slot, visualId) : Promise.resolve(false); },
    setLevel(n) { if (G.progression) G.progression.setLevel(n); else G.player.setLevel(n); return G.player.level; },
    setQuality(q) { G.quality.set(q); return G.quality.name; },
    fps() {
      const s = G.loop.stats, r = G.engine.info();
      return { fps: +s.fps.toFixed(1), frameMs: +s.frameMs.toFixed(2), worstMs: +s.worstMs.toFixed(1), cpuUpdate: +s.cpuUpdate.toFixed(2), cpuRender: +s.cpuRender.toFixed(2), cpuTotal: +s.cpuTotal.toFixed(2), calls: r.calls, tris: r.tris };
    },
    newCharacter(cls = 'ironclad', name = 'Tester') { G.ui.closeAll(); G.ui.title.hide(0); return startNewCharacter(cls, name); },
    /** give({slot, rarity, ilvl, type, legendaryId} | item): generate an item and equip it (the inventory arrives with the loot pass). */
    give(spec = {}) {
      if (spec && spec.uid) return d.equipItem?.(spec.slot, spec) || null;
      return d.equipItem ? d.equipItem(spec.slot || (spec.type && G.items.data?.TYPES?.[spec.type]?.slot) || 'weapon', spec) : null;
    },
    // ---- test helpers
    state: () => G.state,
    playerPos: () => ({ x: +G.player.pos.x.toFixed(3), z: +G.player.pos.z.toFixed(3), rot: +G.player.rot.toFixed(3), rolling: G.player.rolling, invulnerable: G.player.invulnerable }),
    moveTo: (x, z) => G.player.moveTo(x, z),
    /** Screen (CSS px) position of a world point. */
    project(x, y, z) {
      const v = new G.camera.position.constructor(x, y, z).project(G.camera);
      return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, visible: v.z < 1 };
    },
    /** Render a frame and measure the image: mean luminance (0..1) and fraction of non-black pixels. */
    sampleScreen() {
      G.renderer.info.reset();
      G.post.render(0);
      const gl = G.renderer.getContext();
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let sum = 0, lit = 0, n = 0;
      for (let i = 0; i < px.length; i += 4 * 37) {
        const l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
        sum += l; if (l > 0.03) lit++; n++;
      }
      return { mean: +(sum / n).toFixed(4), litFraction: +(lit / n).toFixed(3), w, h };
    },
    /** Audio state (context, voices, music area/intensity, ambience) — null with the silent stub. */
    audio: () => (G.audio.isStub ? null : G.audio.stats()),
    info() {
      const cur = G.world.current;
      return { state: G.state, area: G.world.id, quality: G.quality.name, buildMs: cur ? Math.round(cur.buildMs || 0) : 0, props: cur?.built?.stats, lights: G.lights.info(), fx: G.fx.info(), render: G.engine.info(), glb: G.player.model?.source };
    },
  });
  window.EMBERWILD.debug = d;
}

boot().catch((e) => {
  console.error('[boot] failed', e);
  const ui = document.getElementById('ui');
  if (ui) ui.innerHTML = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#e0c8a0;font:16px Georgia,serif;background:#000;pointer-events:auto">Emberwild failed to start: ${String(e && e.message || e)}</div>`;
});
