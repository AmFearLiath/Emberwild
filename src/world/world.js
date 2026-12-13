// World / area manager (ARCHITECTURE §11): registry, deterministic load with loading screen,
// disposal of the previous area, palette application, player placement, entrance triggers.
import * as THREE from 'three';
import { G, setState } from '../core/G.js';
import { Rng } from '../core/rng.js';

/** Systems that receive onAreaEnter / onAreaExit (if they implement them). */
const AREA_LISTENERS = ['player', 'monsters', 'combat', 'loot', 'skills', 'quests', 'rift', 'companion', 'demo', 'progression', 'ui', 'audio'];

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

export class World {
  constructor() {
    this.registry = new Map();
    this.current = null;      // {id, def, level, seed, built, group}
    this.loadingPromise = null;
    this.handles = [];        // light handles of the current area
    this.flameHandles = [];
    this._triggerArmed = false;
    this.defaultSeed = '1337';
  }

  /**
   * Register an area. loader: () => import('./areas/<id>.js'). meta: {name, level}.
   * Other passes add theirs: G.world.register('town', () => import('./areas/town.js'), {name: 'Emberwatch'}).
   */
  register(id, loader, meta = {}) { this.registry.set(id, { id, loader, name: meta.name || id, level: meta.level ?? 1 }); }

  /** Registered areas (dev teleport menu). */
  list() { return Array.from(this.registry.values()).map((a) => ({ id: a.id, name: a.name })); }

  has(id) { return this.registry.has(id); }

  get id() { return this.current ? this.current.id : null; }
  get area() { return this.current ? this.current.def : null; }
  get built() { return this.current ? this.current.built : null; }
  get splat() { return this.current?.built?.splat || null; }

  /**
   * Load an area. opts: {entry (entrance id or source area id), level, seed, x, z (exact spot, e.g. save),
   * state ('playing' default, 'menu' for the title backdrop), silent (no loading screen)}.
   */
  load(areaId, opts = {}) {
    if (this.loadingPromise) return this.loadingPromise.then(() => this.load(areaId, opts));
    this.loadingPromise = this._load(areaId, opts).finally(() => { this.loadingPromise = null; });
    return this.loadingPromise;
  }

  async _load(areaId, opts) {
    const live = opts.state !== 'menu' && opts.state !== 'editor';   // Kulisse und Dungeon-Editor: kein Held, kein Banner
    const reg = this.registry.get(areaId);
    if (!reg) throw new Error(`[world] unknown area "${areaId}"`);
    const level = opts.level ?? reg.level;
    const seed = String(opts.seed ?? G.character?.seed ?? this.defaultSeed);
    const cur = this.current;
    const reuse = !!(cur && cur.id === areaId && cur.seed === seed && cur.level === level && !opts.force);
    const showLoading = !reuse && !opts.silent && G.ui && G.ui.loading;
    setState('loading');
    let def, built;
    if (reuse) {
      // same area/seed/level already built (e.g. the title backdrop): just (re)enter it
      def = cur.def; built = cur.built;
    } else {
      if (showLoading) { G.ui.loading.show({ title: reg.name, id: areaId }); G.ui.loading.progress(0.02, G.t?.('loading.gathering_ash') || 'Sammle die Glut…'); }
      await nextFrame(); await nextFrame();

      const mod = await reg.loader();
      def = mod.default || mod;
      if (showLoading) G.ui.loading.progress(0.08, G.t?.('loading.clearing_ground') || 'Räume das alte Terrain…');

      this.unload();

      if (opts.province) {
        G.playerZone = opts.province;
        if (G.character) G.character.playerZone = opts.province;
      }

      const group = new THREE.Group();
      group.name = 'area_' + areaId;
      const rng = new Rng(`${areaId}:${seed}:${level}`);
      const ctx = {
        id: areaId, seed, level, entry: opts.entry || null, rng, group,
        province: opts.province || G.playerZone || G.character?.playerZone,
        isProvinceDungeon: !!opts.isProvinceDungeon,
        assets: G.assets,
        /** report build progress 0..1 (yields a frame so the loading bar repaints) */
        progress: async (p, label) => { if (showLoading) { G.ui.loading.progress(0.1 + p * 0.8, label); await nextFrame(); } },
      };
      const t0 = performance.now();
      built = await def.build(ctx);
      const buildMs = performance.now() - t0;
      G.scene.add(group);
      if (built.nav && !built.nav.finalized) built.nav.finalize();
      G.nav = built.nav || null;
      // connectivity labels (Skyfall landing checks) are built during the load, never on a first cast mid-fight
      if (G.nav && G.nav.mainRegion) G.nav.mainRegion();

      // area lights + flames
      for (const L of built.lightSources || []) { L.handle = G.lights.add(L); this.handles.push(L.handle); }
      for (const F of built.flames || []) { const h = G.fx.flame(F.x, F.y, F.z, { scale: F.scale, hue: F.hue }); F.handle = h || null; if (h) this.flameHandles.push(h); }

      this.current = { id: areaId, def, level, seed, built, group, buildMs };
      this.applyPalette(def.palette || {});
    }

    // place the player
    const p = G.player;
    if (p && live) {
      let spot = null;
      if (opts.x != null && opts.z != null && G.nav && G.nav.isWalkable(opts.x, opts.z, p.radius)) spot = { x: opts.x, z: opts.z, rot: opts.rot ?? Math.PI };
      if (!spot && opts.entry) {
        const e = (built.entrances || []).find((en) => en.id === opts.entry || en.to === opts.entry);
        if (e && e.spawn) spot = { x: e.spawn.x, z: e.spawn.z, rot: e.spawn.rot ?? 0 };
      }
      if (!spot) spot = { x: built.spawn.x, z: built.spawn.z, rot: built.spawn.rot ?? Math.PI };
      const safe = G.nav ? G.nav.nearestWalkable(spot.x, spot.z, p.radius, 8) || spot : spot;
      p.placeAt(safe.x, safe.z, spot.rot);
      G.cam.follow(p);
      G.cam.snap();
    }
    this._triggerArmed = false;

    if (showLoading) G.ui.loading.progress(0.85, G.t?.('loading.building_settlement') || 'Errichte Gebäude & Siedlung…');
    // Bauwerke jetzt aufstellen (nicht erst bei 'area:enter'): ihre Materialien werden gleich mit übersetzt
    await Promise.all([
      G.settlement?.onAreaEnter?.(areaId)?.catch?.((e) => console.error('[world] settlement.onAreaEnter', e)),
      live && G.buildMode?.onAreaEnter?.(areaId)?.catch?.((e) => console.error('[world] buildMode.onAreaEnter', e)),
    ]);
    if (G.animals?.onAreaLoaded) {
      try { await G.animals.onAreaLoaded(areaId); } catch (e) { console.error('[world] animals.onAreaLoaded', e); }
    }

    if (showLoading) {
      G.ui.loading.progress(0.95, G.t?.('loading.compiling_shaders') || 'Kompiliere Shader & Beleuchtung…');
      await G.assets.idle();   // nachgeladene Modelle gehören mit in den Übersetzungslauf
      // compile shaders while the loading screen is up (avoids a hitch on the first frames)
      try { if (G.renderer?.compileAsync) await G.renderer.compileAsync(G.scene, G.camera); } catch (e) { /* optional */ }
      try { G.engine?.render?.(0.016); } catch (e) { /* optional warm-up render */ }
    }

    const payload = { id: areaId, level, area: def };
    for (const k of AREA_LISTENERS) { const s = G[k]; if (s && typeof s.onAreaEnter === 'function') { try { s.onAreaEnter(def, built); } catch (e) { console.error(`[world] ${k}.onAreaEnter`, e); } } }
    G.audio?.music?.setArea(def.music || areaId, { place: def.place || (areaId === 'catacombs' && level === 3 ? 'cistern' : areaId), biome: areaId === 'province' ? G.playerZone?.biome : null });
    G.audio?.ambience?.setArea(def.ambience || areaId);
    G.events.emit('area:enter', payload);

    if (showLoading) { G.ui.loading.progress(1, G.t?.('loading.ready') || 'Bereit!'); await G.ui.loading.hide(); }
    setState(opts.state || 'playing');
    if (G.character && live) {
      G.character.location = { area: areaId, level, x: G.player.pos.x, z: G.player.pos.z, playerZone: G.playerZone };
      const areaName = G.t?.(`areas.${areaId}`) || def.name;
      if (areaName && G.ui && G.ui.banner) G.ui.banner(areaName, def.dungeon ? def.subtitle : level > 1 ? `${G.t?.('common.level') || 'Level'} ${level}` : (G.t?.(`areas_sub.${areaId}`) || def.subtitle || ''));
    }
    return this.current;
  }

  /** Dispose the current area (geometries/materials/textures that are not shared). */
  unload() {
    const cur = this.current;
    if (!cur) return;
    G.events.emit('area:exit', { id: cur.id, level: cur.level, area: cur.def });
    for (const k of AREA_LISTENERS) { const s = G[k]; if (s && typeof s.onAreaExit === 'function') { try { s.onAreaExit(cur.def); } catch (e) { console.error(`[world] ${k}.onAreaExit`, e); } } }
    for (const h of this.handles) h.remove();
    for (const h of this.flameHandles) h.remove();
    this.handles = []; this.flameHandles = [];
    G.lights.clear();
    G.fx.clear();
    if (cur.built && typeof cur.built.dispose === 'function') cur.built.dispose();
    G.scene.remove(cur.group);
    G.assets.disposeObject(cur.group);
    G.nav = null;
    this.current = null;
  }

  /** Apply an area palette: fog, hemi, key light, grading, bloom, ambient particles, exposure. */
  applyPalette(p) {
    const s = G.scene;
    if (p.fog !== undefined) { s.fog.color.set(p.fog); s.background.set(p.background ?? p.fog); }
    if (p.fogDensity !== undefined) s.fog.density = p.fogDensity;
    G.lights.setHemi({ sky: p.hemiSky, ground: p.hemiGround, intensity: p.hemiIntensity });
    G.lights.setKey({ color: p.moon, intensity: p.moonIntensity, dir: p.moonDir });
    if (p.grading) G.post.setGrading(p.grading);
    if (p.bloom) G.post.setBloom(p.bloom);
    if (p.ash || p.mist) G.fx.setAmbient({ ash: p.ash, mist: p.mist });
    if (p.exposure !== undefined) G.renderer.toneMappingExposure = p.exposure;
    // carried hero light per area (atmos): well-lit areas with low roofs (town awnings) use a softer, higher light
    G.player?.light?.set?.({ intensity: p.heroLight?.intensity ?? 36, offsetY: p.heroLight?.offsetY ?? 4.0 });
    this.palette = p;
  }

  /** Footstep surface under a point (area may override with surfaceAt). */
  surfaceAt(x, z) {
    const cur = this.current;
    if (!cur) return 'dirt';
    if (cur.built.surfaceAt) return cur.built.surfaceAt(x, z);
    if (G.nav) { const s = G.nav.surfaceAt(x, z); if (s !== 'default') return s; }
    return cur.def.footstep || 'dirt';
  }

  /** Entrance by id in the current area. */
  entrance(id) { return this.current ? (this.current.built.entrances || []).find((e) => e.id === id) || null : null; }

  update(dt, realDt) {
    const cur = this.current;
    if (!cur) return;
    if (cur.built.update) cur.built.update(dt, realDt);
    G.nav?.update(dt, realDt);
    // entrance triggers (armed once the player has stepped out of every trigger after arriving)
    const p = G.player;
    if (!p || G.state !== 'playing' || this.loadingPromise) return;
    let inside = null;
    for (const e of cur.built.entrances || []) {
      const dx = p.pos.x - e.x, dz = p.pos.z - e.z;
      if (dx * dx + dz * dz <= e.r * e.r) { inside = e; break; }
    }
    if (!inside) { this._triggerArmed = true; return; }
    if (!this._triggerArmed) return;
    this._triggerArmed = false;
    if (inside.go) inside.go();   // Dungeons regeln ihre Ausgänge selbst (src/dungeon/run.js)
    else if (!inside.locked && inside.to && this.registry.has(inside.to)) {
      // pass 5: multi-level areas — an entrance may name the target level and the arrival entrance id there
      // ({to: 'catacombs', level: 2, entry: 'up'}); without them the target's registered level / source id is used
      this.load(inside.to, {
        entry: inside.entry || cur.id,
        level: inside.level,
        isProvinceDungeon: !!inside.isProvinceDungeon,
        province: G.playerZone || G.character?.playerZone
      });
    } else {
      // locked (or not reachable yet): say so once per visit instead of silently ignoring the player
      // (at most every 8 s per entrance: a fight next to a locked gate steps in and out of its trigger)
      const now = G.time?.now ?? 0;
      if (!(now - (inside._hintAt ?? -99) < 8)) {
        inside._hintAt = now;
        G.ui?.toast?.(inside.hint || 'The way is barred.', 3);
        G.audio?.play?.('ui_error');
      }
    }
  }
}
