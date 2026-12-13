// G.rift — Rift mode (Brief #91, DESIGN §3/§7): a random seeded dungeon (area 'rift', src/world/areas/rift.js) with a
// 10-minute timer and a progress bar filled by kills (normal 1, champion 4, rare 8, mini-boss 15 — tuned for ~6–8 min
// clears). At 100 % the rift guardian spawns (G.bosses.spawnGuardian when the bosses module provides it, otherwise a
// scaled mini-boss rig with the boss bar); its death bursts boss-rank loot, shows "Rift Complete", counts the clear in
// character.stats and opens the portal home. Timer expiry → "The rift collapses" → portal home (auto after 15 s).
//
//   G.rift.start({level, seed, tileset}) · G.rift.run (null outside a rift: {level, timeLeft, progress 0..1, phase
//   'progress'|'guardian'|'complete'|'failed', kills, points, required, guardian}) · G.rift.placeObelisk(parent, x, z)
//   events rift:start / rift:progress / rift:guardian / rift:complete / rift:failed {pct, ...}
//   debug: G.debug.startRift(opts), riftProgress(p), riftTimer(s), riftInfo(), riftObelisk()
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { Rng } from '../core/rng.js';
import { getDifficulty } from '../data/difficulty.js';
import { RiftHud } from '../ui/rift.js';
import { createPortal, createObelisk } from './visuals.js';
import { RIFT_TILESETS } from './riftGen.js';

export const RIFT = {
  duration: 600,                       // s
  guardianMinTime: 180,                // s on the clock guaranteed when the guardian arrives (slow melee kills stay fair)
  points: { normal: 1, champion: 4, rare: 8, miniboss: 15, boss: 15 },
  requiredShare: 1.25,                 // × the spawned points: the rest comes from reinforcement waves (aggressive)
  minRequired: 320,
  reinforceEvery: 5,                   // s between "is there enough left?" checks
  autoHome: 15,                        // s after a collapse before the rift throws the hero out
};

/** Guardian templates (DESIGN §7): name, title, rig (fallback mini-boss type), life multiplier, size. */
export const GUARDIANS = [
  { id: 'ninefoldMaw', name: 'The Ninefold Maw', title: 'Rift Guardian', type: 'slagjaw', hpMul: 3.2, scale: 1.25 },
  { id: 'grievingColossus', name: 'Grieving Colossus', title: 'Rift Guardian', type: 'harrowgast', hpMul: 3.6, scale: 1.35 },
  { id: 'ashenHierophant', name: 'Ember Preacher', title: 'Rift Guardian', type: 'siltAbbot', hpMul: 3.4, scale: 1.3 },
];

const SWARM = ['ghoul', 'ghoulDrowned', 'ghoulCharred'];
const SUPPORT = [['archer'], ['knight', 'knightMolten'], ['imp'], ['shieldbearer', 'shieldbearerObsidian'], ['bloater'], ['burrower', 'burrowerMagma']];
const SUPPORT_FAMILY = { archer: 'skeletons', knight: 'knights', knightMolten: 'knights', imp: 'imps', shieldbearer: 'wardens', shieldbearerObsidian: 'wardens', bloater: 'bloated', burrower: 'worms', burrowerMagma: 'worms' };

export class RiftSystem {
  constructor() {
    this.run = null;            // active run (only inside the rift area)
    this.pending = null;        // run requested by start(), consumed on area:enter rift
    this.pendingTileset = null; // read by the area build
    this.portal = null;
    this.obelisk = null;
    this.hud = new RiftHud();
    this.counters = { started: 0, completed: 0, failed: 0 };
  }

  init(loop = G.loop) {
    G.rift = this;
    this.hud.init();
    loop.add('rift', ORDER.rift, (dt, rdt) => this.update(dt, rdt));
    G.events.on('monster:killed', (e) => this._onKill(e));
    G.events.on('area:enter', ({ id }) => { if (id === 'town') this._autoObelisk(); });
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') { this._endRun(); this.pending = null; } });
    // never save a location inside a rift: a continued game resumes where the rift was opened
    G.save?.addWriter?.((c) => { if (G.world?.id === 'rift' && this.returnTo && c) c.location = { ...this.returnTo }; });
    this._installDebug();
    this._installDev();
  }

  // ------------------------------------------------------------------------------------------- run setup
  /** Rift level: character level, raised by the difficulty tier (its item-level bonus, halved). */
  riftLevel() {
    const lv = G.player?.level || 1;
    const d = getDifficulty(G.character?.difficulty);
    return Math.max(1, Math.min(70, lv + Math.round((d.ilvlBonus || 0) / 2)));
  }

  difficultyName() { return getDifficulty(G.character?.difficulty).name; }

  /** Open a rift: remembers where to come back to, then loads the 'rift' area with a fresh seed. */
  async start(opts = {}) {
    if (!G.character || !G.world.has('rift')) return false;
    if (G.world.loadingPromise) return false;
    const c = G.character;
    c.stats = c.stats || {};
    const n = (c.stats.riftsStarted = (c.stats.riftsStarted || 0) + 1);
    const seed = opts.seed || `rift:${c.id || 'x'}:${n}`;
    const level = opts.level || this.riftLevel();
    if (G.world.id !== 'rift') {
      const p = G.player;
      this.returnTo = { area: G.world.id || 'greyfields', level: G.world.current?.level || 1, x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2) };
    }
    this.pending = { level, seed, opts };
    this.pendingTileset = opts.tileset || null;
    this.counters.started++;
    G.audio?.play?.('portal_travel');
    await G.world.load('rift', { level, seed, force: true });
    return true;
  }

  onAreaEnter(def, built) {
    if (!def || def.id !== 'rift' || !G.character) { this._endRun(); return; }   // (no character: title backdrop)
    const req = this.pending || { level: G.world.current?.level || this.riftLevel(), seed: G.world.current?.seed || 'rift', opts: {} };
    this.pending = null;
    this.pendingTileset = null;
    const run = this.run = {
      level: req.level, seed: req.seed, timeLeft: RIFT.duration, elapsed: 0, progress: 0, points: 0, required: RIFT.minRequired,
      spawned: 0, kills: 0, phase: 'progress', guardian: null, guardianName: null, built, tilesetName: built?.tilesetName || '',
      reinforceT: RIFT.reinforceEvery, milestone: 0, collapseT: 0, rng: new Rng(`riftrun:${req.seed}`),
    };
    if (!this.returnTo) this.returnTo = { area: G.world.has('town') ? 'town' : 'greyfields', level: 1 };
    // each tileset tints the void (fog + background) its own shade of violet
    const ts = RIFT_TILESETS[built?.tileset];
    if (ts && G.scene?.fog) { G.scene.fog.color.set(ts.fog); G.scene.background?.set?.(ts.fog); }
    const M = G.monsters;
    if (M && M.spawnsEnabled !== false && !(G.params && G.params.get('nomonsters') === '1')) {
      (M.ready || Promise.resolve()).then(() => {
        if (this.run !== run || G.world.id !== 'rift') return;
        this._populate(run);
      });
    }
    G.audio?.play?.('rift_open');
    setTimeout(() => { if (this.run === run) G.ui?.notify?.({ kind: 'event', kicker: `${G.t('common.level')} ${run.level}`, title: G.t('herald.rift_open'), text: G.t('herald.rift_open_text') }); }, 900);
    G.events.emit('rift:start', { pct: 0, level: run.level, seed: run.seed });
  }

  onAreaExit(def) {
    if (def && def.id === 'rift') this._endRun();
    if (this.obelisk) { this.obelisk.dispose(); this.obelisk = null; }
  }

  _endRun() {
    if (this.portal) { this.portal.dispose(); this.portal = null; }
    if (this.run && this.run.guardian) G.ui?.bossBar?.hide?.(0);
    this.run = null;
    this.hud.render(null);
  }

  // ------------------------------------------------------------------------------------------- population
  _populate(run) {
    const M = G.monsters, built = run.built;
    const layout = built && built.layout;
    if (!layout) return;
    const rng = new Rng(`riftspawn:${run.seed}`);
    const swarm = rng.pick(SWARM);
    const support = rng.shuffle(SUPPORT.slice()).slice(0, 3).map((f) => rng.pick(f));
    run.families = [swarm, ...support];
    const lv = run.level;
    let pts = 0;
    const count = (arr) => { for (const m of arr || []) pts += RIFT.points[m.rank] || 1; return arr; };
    const mixFor = (n) => {
      const mix = [{ type: swarm, n: Math.round(n * 0.62) }];
      const k = rng.int(1, 2);
      const sup = rng.shuffle(support.slice()).slice(0, k);
      let rest = n - mix[0].n;
      sup.forEach((t, i) => { const c = i === sup.length - 1 ? rest : Math.max(1, Math.round(rest * 0.6)); if (c > 0) mix.push({ type: t, n: t === 'bloater' || t.startsWith('burrower') ? Math.min(2, c) : c }); rest -= c; });
      return mix.filter((e) => e.n > 0);
    };
    const free = (x, z) => G.nav && G.nav.isWalkable(x, z, 0.5);
    layout.rooms.forEach((r, idx) => {
      if (r.kind === 'start') return;
      const area = r.w * r.h;
      const packs = r.kind === 'heart' ? 3 : area >= 50 ? 2 + (rng.chance(0.4) ? 1 : 0) : 1 + (rng.chance(0.55) ? 1 : 0);
      for (let k = 0; k < packs; k++) {
        const x = r.x + rng.range(-r.w * 0.55, r.w * 0.55), z = r.z + rng.range(-r.h * 0.55, r.h * 0.55);
        if (!free(x, z) || Math.hypot(x - layout.start.x, z - layout.start.z) < 21) continue;   // a breath at the entry
        count(M.spawnPack(null, x, z, 0, { mix: mixFor(rng.int(12, 20)), level: lv, rng: rng.fork(`p${idx}_${k}`), spacing: 1.0, packTag: 'rift' }));
      }
      // elites: champions in a third of the rooms, a rare elite in a few (the heart always has one)
      if ((r.depth <= 1 && r.kind !== 'heart') || Math.hypot(r.x - layout.start.x, r.z - layout.start.z) < 18) return;   // no elites right next to the entry
      if (r.kind === 'heart' || rng.chance(0.18)) {
        const t = rng.pick(support.concat([swarm]));
        count(M.spawnElitePack(r.x + rng.range(-2, 2), r.z + rng.range(-2, 2), { rank: 'rare', type: t, family: SUPPORT_FAMILY[t] || 'ghouls', level: lv + 1, minionType: swarm, minions: rng.int(4, 7), rng: rng.fork('rare' + idx) }));
      } else if (rng.chance(0.4)) {
        const t = rng.pick([swarm, ...support.filter((s) => s !== 'bloater' && !s.startsWith('burrower'))]);
        count(M.spawnElitePack(r.x + rng.range(-2, 2), r.z + rng.range(-2, 2), { rank: 'champion', type: t, family: SUPPORT_FAMILY[t] || 'ghouls', level: lv + 1, rng: rng.fork('champ' + idx) }));
      }
    });
    // corridor stragglers
    for (const c of layout.corridors || []) {
      if (!rng.chance(0.35)) continue;
      const p = layout.cellToWorld(c.i0 + (c.w >> 1), c.j0 + (c.h >> 1));
      if (!free(p.x, p.z) || Math.hypot(p.x - layout.start.x, p.z - layout.start.z) < 21) continue;
      count(M.spawnPack(null, p.x, p.z, 0, { mix: [{ type: swarm, n: rng.int(5, 8) }], level: lv, rng: rng.fork(`c${c.i0}_${c.j0}`), spacing: 0.9, packTag: 'rift' }));
    }
    run.spawned = pts;
    run.required = Math.max(RIFT.minRequired, Math.round(pts * RIFT.requiredShare));
  }

  /** Not enough monsters left to finish: a fresh pack claws out of the rift in a room away from the hero. */
  _reinforce(run) {
    const M = G.monsters, layout = run.built?.layout, p = G.player;
    if (!M || !layout || !p) return;
    let alivePts = 0;
    for (const m of M.list) if (m.faction === 'enemy' && m.alive) alivePts += RIFT.points[m.rank] || 1;
    const need = run.required - run.points;
    if (alivePts >= need * 1.1 + 10) return;
    const rooms = layout.rooms.filter((r) => { const d = Math.hypot(r.x - p.pos.x, r.z - p.pos.z); return d > 14 && d < 40; });
    const r = rooms.length ? run.rng.pick(rooms) : layout.rooms[run.rng.int(0, layout.rooms.length - 1)];
    const swarm = (run.families && run.families[0]) || 'ghoul';
    const mix = [{ type: swarm, n: run.rng.int(12, 18) }];
    if (run.families && run.families[1]) mix.push({ type: run.families[1], n: 3 });
    const arr = M.spawnPack(null, r.x, r.z, 0, { mix, level: run.level, rng: run.rng.fork('re' + run.elapsed.toFixed(0)), spacing: 1.0, packTag: 'rift', emerge: true, aggro: true });
    if (arr.length) G.audio?.play?.('rift_whisper');
    for (const m of arr) run.spawned += RIFT.points[m.rank] || 1;
    run.reinforced = (run.reinforced || 0) + 1;
  }

  // ------------------------------------------------------------------------------------------- progress
  _onKill(e) {
    const run = this.run;
    if (!run || !e || G.world?.id !== 'rift') return;
    if (e.monster && e.monster === run.guardian) { this._guardianDied(e); return; }
    if (run.phase !== 'progress' || e.warmup || e.clone || e.summoned) return;
    run.kills++;
    run.points += RIFT.points[e.rank] || 1;
    this._setProgress(run, run.points / Math.max(1, run.required));
  }

  _setProgress(run, p) {
    run.progress = Math.max(0, Math.min(1, p));
    const ms = Math.floor(run.progress * 4);
    if (ms > run.milestone && ms < 4) { run.milestone = ms; G.audio?.play?.('rift_milestone'); }
    G.events.emit('rift:progress', { pct: run.progress });
    if (run.progress >= 1 && run.phase === 'progress') this._spawnGuardian(run);
  }

  _spawnGuardian(run) {
    run.phase = 'guardian';
    // the rift steadies for its guardian: never less than RIFT.guardianMinTime left for the fight
    if (run.timeLeft < RIFT.guardianMinTime) {
      run.timeLeft = RIFT.guardianMinTime;
      setTimeout(() => { if (this.run === run && run.phase === 'guardian') G.ui?.toast?.(`The rift steadies: ${Math.floor(RIFT.guardianMinTime / 60)}:${String(RIFT.guardianMinTime % 60).padStart(2, '0')} to slay its guardian`, 3.5); }, 1600);
    }
    const p = G.player;
    const tpl = run.rng.pick(GUARDIANS);
    // a spot ~7 m from the hero, on walkable ground in the hero's region
    let spot = null;
    for (let k = 0; k < 12 && !spot; k++) {
      const a = run.rng.range(0, Math.PI * 2), d = run.rng.range(6, 9);
      const s = G.nav?.nearestWalkable(p.pos.x + Math.sin(a) * d, p.pos.z + Math.cos(a) * d, 1.2, 4);
      if (s && G.nav.lineClear(p.pos.x, p.pos.z, s.x, s.z, 0.3)) spot = s;
    }
    if (!spot) spot = G.nav?.nearestWalkable(p.pos.x + 4, p.pos.z, 0.8, 10) || { x: p.pos.x + 4, z: p.pos.z };
    let g = null;
    if (G.bosses && typeof G.bosses.spawnGuardian === 'function') {
      try { g = G.bosses.spawnGuardian(tpl.id, { x: spot.x, z: spot.z, level: run.level + 2, rift: true, onDeath: (b) => { if (this.run === run && run.guardian === b) this._guardianDied({ x: b.pos.x, z: b.pos.z, rank: 'boss' }); } }); } catch (err) { console.warn('[rift] spawnGuardian failed, fallback guardian', err); g = null; }
    }
    if (!g) {
      g = G.monsters.spawn(tpl.type, spot.x, spot.z, { level: run.level + 2, rank: 'miniboss', hpMul: tpl.hpMul, packId: 'riftGuardian', aggro: true, emerge: true });
      if (g) {
        g.scale *= tpl.scale; g.radius *= 1.15;
        g.displayName = tpl.name;
        if (g.elite) g.elite.name = tpl.name;
        g.hidePlate = true;
        g.riftGuardian = true;
        G.ui?.bossBar?.show?.({ name: tpl.name, title: tpl.title, actor: g, phases: [] });
      }
    }
    run.guardian = g;
    run.guardianName = (g && (g.displayName || g.name)) || tpl.name;
    G.fx?.shockwave?.(spot.x, spot.z, { color: 0x9a66ff, radius: 6 });
    G.fx?.column?.(spot.x, spot.z, { color: 0x9a66ff, height: 14, dur: 1.6, width: 3 });
    G.cam?.shake?.(0.5, 0.6);
    G.audio?.play?.('rift_guardian');
    G.audio?.play?.('boss_guardian_roar', { x: spot.x, z: spot.z });
    G.ui?.notify?.({ kind: 'boss', kicker: G.t('herald.rift_guardian'), title: run.guardianName, urgent: true, dur: 3, key: 'boss' });
    G.events.emit('rift:guardian', { pct: 1, name: run.guardianName, guardian: g });
    if (!g) this._complete(run, spot.x, spot.z);   // nothing could spawn: never leave the run stuck
  }

  _guardianDied(e) {
    const run = this.run;
    if (!run || run.phase !== 'guardian') return;
    const g = run.guardian;
    const x = e?.x ?? e?.pos?.x ?? g?.pos?.x ?? G.player.pos.x, z = e?.z ?? e?.pos?.z ?? g?.pos?.z ?? G.player.pos.z;
    // loot explosion: boss-rank drops (the kill already rolled the guardian's own rank; a mini-boss rig gets the boss
    // table on top, a real boss actor from G.bosses already drops it through the loot system)
    const bossRank = e?.rank === 'boss' || g?.kind === 'boss' || g?.rank === 'boss';
    if (!bossRank && G.items?.rollDrops && G.loot?.spawnDrops) {
      const ctx = { rank: 'boss', level: run.level + 2, difficulty: G.character?.difficulty || 'normal', magicFind: G.player?.stats?.magicFind || 0, goldFind: G.player?.stats?.goldFind || 0, cls: G.player?.cls };
      try { G.loot.spawnDrops(G.items.rollDrops(ctx), x, z, { rank: 'boss', fountain: true, consumables: true, delay: 0.3 }); } catch (err) { console.error('[rift] guardian loot', err); }
    }
    G.time?.slowMo?.(0.35, 1.2);
    G.ui?.bossBar?.hide?.(1.2);
    this._complete(run, x, z);
  }

  _complete(run, x, z) {
    run.phase = 'complete';
    run.progress = 1;
    const c = G.character;
    if (c) {
      c.stats = c.stats || {};
      c.stats.riftsCompleted = (c.stats.riftsCompleted || 0) + 1;
      if (!c.stats.riftBest || run.elapsed < c.stats.riftBest) c.stats.riftBest = Math.round(run.elapsed);
    }
    this.counters.completed++;
    const gold = (G.unlocks?.bonus('riftGoldPerLevel') || 0) * run.level, essence = G.unlocks?.bonus('riftEssence') || 0;
    if (gold) G.inventory?.addGold?.(gold, 'rift');
    if (essence) G.settlement?.addResources?.({ essence });
    if (gold || essence) G.ui?.toast?.(`Riss-Einstimmung: +${gold} Gold, +${essence} Essenz`, 4);
    G.audio?.play?.('rift_complete');
    setTimeout(() => { if (this.run === run) G.ui?.notify?.({ kind: 'event', title: G.t('herald.rift_done'), text: G.t('herald.rift_done_text', { time: `${Math.floor(run.elapsed / 60)}:${String(Math.floor(run.elapsed % 60)).padStart(2, '0')}` }) }); }, 1300);
    this._openPortal(...this._portalSpot(x, z));
    // the rift dies with its guardian: the creatures still around the hero crumble to ash (no loot / XP) a moment
    // after the kill, so the loot explosion can be collected in peace (a teleporting elite no longer blocks the portal)
    setTimeout(() => {
      const M = G.monsters, p = G.player;
      if (this.run !== run || !M || !p) return;
      const doomed = M.list.filter((m) => m.faction === 'enemy' && m.alive && m !== run.guardian && Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) < 30);
      for (const m of doomed) { m.noLoot = true; M.kill(m, { style: 'ash' }); }
    }, 1400);
    G.events.emit('rift:complete', { pct: 1, time: run.elapsed, level: run.level });
    G.save?.autosave?.('force');
  }

  _fail(run) {
    run.phase = 'failed';
    run.collapseT = RIFT.autoHome;
    const c = G.character;
    if (c) { c.stats = c.stats || {}; c.stats.riftsFailed = (c.stats.riftsFailed || 0) + 1; }
    this.counters.failed++;
    G.audio?.play?.('rift_failed');
    G.ui?.notify?.({ kind: 'danger', title: G.t('herald.rift_fail'), text: G.t('herald.rift_fail_text'), urgent: true, dur: 4.5 });
    G.cam?.shake?.(0.6, 1.2);
    // the rift's creatures crumble to ash around the hero (no loot); the guardian with them
    const p = G.player, M = G.monsters;
    if (M) {
      const doomed = M.list.filter((m) => m.faction === 'enemy' && m.alive && Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) < 26);
      for (const m of doomed) { m.noLoot = true; M.kill(m, { style: 'ash' }); }
    }
    if (run.guardian) G.ui?.bossBar?.hide?.(0.5);
    const s = G.nav?.nearestWalkable(p.pos.x + 2.5, p.pos.z + 2.5, 1.0, 6) || { x: p.pos.x + 2, z: p.pos.z + 2 };
    this._openPortal(s.x, s.z);
    G.events.emit('rift:failed', { pct: run.progress });
    G.save?.autosave?.('force');
  }

  /** Portal home after the guardian: ~8 m from its death spot (the loot explosion lands within ~5.2 m), toward the hero
   *  first and in the hero's nav region, so walking to a drop never steps into the portal (leaving the rift clears the
   *  ground loot). Final acceptance fix: it used to open 3.5 m from the corpse, in the middle of the loot. */
  _portalSpot(x, z) {
    const p = G.player, nav = G.nav;
    const region = p && nav?.regionAt ? nav.regionAt(p.pos.x, p.pos.z) : 0;
    const a0 = p ? Math.atan2(p.pos.x - x, p.pos.z - z) : 0;
    for (let k = 0; k < 8; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 4;
      for (const r of [8, 9.5, 7.5]) {
        const tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r;
        const s = region > 0 && nav.nearestInRegion ? nav.nearestInRegion(tx, tz, region, 1.2, 2) : (nav?.nearestWalkable ? nav.nearestWalkable(tx, tz, 1.2, 2) : null);
        if (s && Math.hypot(s.x - x, s.z - z) >= 7) return [s.x, s.z];
      }
    }
    return [x + 2.5, z + 2.5];
  }

  _openPortal(x, z) {
    if (this.portal) return;
    const s = G.nav?.nearestWalkable(x, z, 1.2, 8) || { x, z };
    const group = G.world.current?.group;
    if (!group) return;
    const pt = this.portal = createPortal(group, s.x, s.z);
    pt.armed = false;
    // clicking the portal walks there and travels (works even when it opened right under the hero's feet)
    const use = () => { if (G.state === 'playing' && G.player.alive) this.goHome(); };
    if (G.interact && typeof G.interact.add === 'function') {
      try { pt.handle = G.interact.add({ id: 'riftPortal', x: s.x, z: s.z, r: 1.3, y: 2.6, label: 'Portal home', sub: G.world.has('town') ? 'Hallstein' : '', color: '#cdb8ff', onUse: use, object: pt.group }); } catch (e) { pt.handle = null; }
    }
    if (!pt.handle) {
      pt.unclick = G.player.addClickHandler((e) => {
        if (e.button !== 0 || G.state !== 'playing' || Math.hypot(e.x - s.x, e.z - s.z) > 1.8) return false;
        pt.wantUse = true; G.player.moveTo(s.x, s.z); return true;
      }, 72);
    }
    const dispose0 = pt.dispose;
    pt.dispose = () => { pt.unclick?.(); try { pt.handle?.remove?.(); } catch (e) { /* ignore */ } dispose0(); };
  }

  /** Back to Emberwatch (or wherever the rift was opened). */
  goHome() {
    if (G.world.loadingPromise) return;
    const ret = this.returnTo;
    G.audio?.play?.('portal_travel');
    this.returnTo = null;
    // arrive next to the obelisk (remembered from the last Emberwatch visit; the world falls back to the town spawn)
    if (G.world.has('town')) return G.world.load('town', { entry: 'rift', ...(this.townSpot ? { x: this.townSpot.x, z: this.townSpot.z, rot: Math.PI * 0.75 } : {}) });
    if (ret && G.world.has(ret.area)) return G.world.load(ret.area, { level: ret.level, x: ret.x, z: ret.z });
    return G.world.load('greyfields', {});
  }

  // ------------------------------------------------------------------------------------------- obelisk
  /**
   * Place the rift obelisk (Emberwatch). The town calls this from its build (or it is auto-placed on area:enter town);
   * uses G.interact when present (hover label + click walks there), else a click handler + proximity.
   */
  placeObelisk(parent, x, z, opts = {}) {
    if (this.obelisk) this.obelisk.dispose();
    const ob = this.obelisk = createObelisk(parent, x, z, opts);
    this.townSpot = { x: x + 1.9, z: z + 2.3 };
    const nav = opts.nav || G.nav;
    if (nav && nav.blockCircle) { nav.blockCircle(x, z, 1.25); if (nav.finalized) nav.finalize(); }
    const use = () => { if (G.state === 'playing' && !G.ui.isOpen('rift')) { G.audio?.play?.('ui_click'); G.ui.open('rift'); } };
    if (G.interact && typeof G.interact.add === 'function') {
      try { ob.handle = G.interact.add({ id: 'riftObelisk', x, z, r: 1.4, y: 3.6, label: 'Rift Obelisk', sub: 'Open a rift', color: '#cdb8ff', onUse: use, object: ob.group }); } catch (e) { ob.handle = null; }
    }
    if (!ob.handle) {
      // fallback interaction: click near the obelisk → walk there → the dialog opens on arrival
      ob.unclick = G.player.addClickHandler((e) => {
        if (e.button !== 0 || G.state !== 'playing' || G.world.id !== 'town') return false;
        if (Math.hypot(e.x - x, e.z - z) > 1.8) return false;
        ob.wantUse = true;
        if (Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 2.8) { ob.wantUse = false; use(); }
        else { const s = G.nav?.nearestWalkable(x + 1.6, z + 1.6, 0.45, 4) || { x: x + 1.6, z: z + 1.6 }; G.player.moveTo(s.x, s.z); }
        return true;
      }, 70);
      ob.use = use;
    }
    const dispose0 = ob.dispose;
    ob.dispose = () => { ob.unclick?.(); try { ob.handle?.remove?.(); } catch (e) { /* ignore */ } dispose0(); };
    return ob;
  }

  /** Auto-place the obelisk in Emberwatch when the town build did not (spot: the area's riftObelisk / zone, else near the spawn). */
  _autoObelisk() {
    const cur = G.world.current;
    if (!cur || cur.id !== 'town') return;

    // Compound pairing with Emberwatch town structures: group obelisk mesh into town_rift_obelisk
    const townInst = G.townStructures?.instances?.get('town_rift_obelisk');
    if (townInst && townInst.group) {
      if (this.obelisk && this.obelisk.group.parent === townInst.group) return;
      if (this.obelisk) this.obelisk.dispose();
      const ob = this.obelisk = createObelisk(townInst.group, 0, 0, { rot: 0 });
      ob.x = townInst.def.x;
      ob.z = townInst.def.z;
      this.townSpot = { x: ob.x + 1.9, z: ob.z + 2.3 };
      ob.handle = townInst.interactHandle;
      return;
    }

    if (this.obelisk && this.obelisk.group.parent === cur.group) return;
    const b = cur.built || {};
    let spot = b.riftObelisk || (b.zones || []).find((z) => z.id === 'riftObelisk' || (z.tags && z.tags.includes('rift')));
    if (!spot) {
      const sp = b.spawn || { x: 0, z: 0 };
      const rng = new Rng('obelisk:' + cur.seed);
      for (let k = 0; k < 40 && !spot; k++) {
        const a = rng.range(0, Math.PI * 2), d = rng.range(7, 13);
        const x = sp.x + Math.sin(a) * d, z = sp.z + Math.cos(a) * d;
        if (G.nav && G.nav.isWalkable(x, z, 2.2) && G.nav.clearanceAt(x, z) > 3) spot = { x, z };
      }
    }
    if (!spot) return;
    this.placeObelisk(cur.group, spot.x, spot.z, { rot: spot.rot || 0 });
  }

  // ------------------------------------------------------------------------------------------- frame
  update(dt, rdt) {
    if (this.obelisk) {
      this.obelisk.update(rdt || dt);
      const ob = this.obelisk;
      if (ob.wantUse && G.state === 'playing' && Math.hypot(G.player.pos.x - ob.x, G.player.pos.z - ob.z) < 2.8) { ob.wantUse = false; ob.use?.(); }
      if (ob.wantUse && !G.player.path.length && Math.hypot(G.player.pos.x - ob.x, G.player.pos.z - ob.z) > 3.5) ob.wantUse = false;
    }
    const run = this.run;
    if (this.portal) {
      this.portal.update(rdt || dt);
      const p = G.player;
      const d = Math.hypot(p.pos.x - this.portal.x, p.pos.z - this.portal.z);
      if (d > 2.2) this.portal.armed = true;
      // walking *through* it toward something else (a drop beyond it) must not send the hero home and lose the loot
      const passing = !this.portal.wantUse && p.dest && Math.hypot(p.dest.x - this.portal.x, p.dest.z - this.portal.z) > 2.5;
      if ((this.portal.armed || this.portal.wantUse) && !passing && d < (this.portal.wantUse ? 1.7 : 1.3) && G.state === 'playing' && p.alive && !G.demo?.active) { this.goHome(); return; }
    }
    if (!run) return;
    if (G.state === 'playing' && dt > 0) {
      run.elapsed += dt;
      if (run.phase === 'progress' || run.phase === 'guardian') {
        run.timeLeft = Math.max(0, run.timeLeft - dt);
        if (run.timeLeft <= 0) this._fail(run);
        else if (run.phase === 'progress') {
          run.reinforceT -= dt;
          if (run.reinforceT <= 0) { run.reinforceT = RIFT.reinforceEvery; this._reinforce(run); }
        }
        // guardian killed outside the event path (e.g. a G.bosses actor that dies through its own logic)
        if (run.phase === 'guardian' && run.guardian && !run.guardian.alive && run.guardian.hp <= 0) this._guardianDied({ x: run.guardian.pos.x, z: run.guardian.pos.z, rank: run.guardian.rank });
      } else if (run.phase === 'failed') {
        run.collapseT -= dt;
        if (run.collapseT <= 0 && G.player.alive) { this.goHome(); return; }
      }
    }
    this.hud.render(G.state === 'menu' ? null : run);
  }

  // ------------------------------------------------------------------------------------------- debug / dev
  _installDebug() {
    const d = G.debug;
    Object.assign(d, {
      /** Open a rift now (opts: {level, seed, tileset: 'crypt'|'ossuary'|'abyss'}). */
      startRift: (opts = {}) => this.start(opts),
      /** Set the rift progress (0..1) — 1 spawns the guardian. */
      riftProgress: (p) => { const r = this.run; if (!r) return null; r.points = Math.round(p * r.required); this._setProgress(r, p); return r.progress; },
      riftTimer: (s) => { const r = this.run; if (!r) return null; r.timeLeft = Math.max(0.01, s); return r.timeLeft; },
      riftInfo: () => {
        const r = this.run;
        return {
          active: !!r, phase: r?.phase || null, level: r?.level, timeLeft: r ? +r.timeLeft.toFixed(1) : null, progress: r ? +r.progress.toFixed(3) : null,
          points: r?.points, required: r?.required, spawned: r?.spawned, kills: r?.kills, reinforced: r?.reinforced || 0, guardian: r?.guardian ? { name: r.guardianName, alive: r.guardian.alive, hp: r.guardian.hp, maxHp: r.guardian.maxHp, x: r.guardian.pos.x, z: r.guardian.pos.z } : null,
          portal: this.portal ? { x: this.portal.x, z: this.portal.z } : null, tileset: r?.built?.tileset || null, families: r?.families || null,
          stats: G.character ? { completed: G.character.stats?.riftsCompleted || 0, failed: G.character.stats?.riftsFailed || 0, best: G.character.stats?.riftBest || 0 } : null,
          counters: { ...this.counters }, monsters: G.monsters ? G.monsters.count('enemy') : 0, obelisk: this.obelisk ? { x: this.obelisk.x, z: this.obelisk.z } : null,
        };
      },
      riftObelisk: () => (this.obelisk ? { x: this.obelisk.x, z: this.obelisk.z } : null),
      riftHome: () => this.goHome(),
    });
  }

  _installDev() {
    const dev = G.dev;
    if (!dev || typeof dev.addSection !== 'function') return;
    try {
      const s = dev.addSection('Rift');
      dev.addButton(s, 'Open rift', () => this.start());
      dev.addButton(s, 'Progress → 100 %', () => G.debug.riftProgress(1));
      dev.addButton(s, 'Timer → 10 s', () => G.debug.riftTimer(10));
      dev.addInfo(s, () => { const r = this.run; return r ? `${r.phase} · ${Math.round(r.progress * 100)}% · ${Math.ceil(r.timeLeft)} s · ${r.points}/${r.required}` : 'no rift'; });
    } catch (e) { /* dev panel optional */ }
  }
}

/** Exported for the town build: placeRiftObelisk(group, x, z, {rot}) (G.rift must exist). */
export function placeRiftObelisk(parent, x, z, opts = {}) {
  return G.rift ? G.rift.placeObelisk(parent, x, z, opts) : null;
}

export function installRift(loop) {
  const r = new RiftSystem();
  r.init(loop);
  return r;
}
