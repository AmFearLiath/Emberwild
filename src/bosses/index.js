// G.bosses (pass 5, DESIGN §7, Brief #64–#69, #105, #111) — boss fights and rift guardians.
//   G.bosses.start(id, {arena: {x, z, r, hooks}, level, x, z, skipIntro}) → BossActor   ids: bellWarden, motherDrowned, varkhul, ormrath
//   def.Actor: eigene Klasse statt BossActor (Ormrath und Thale bewegen sich ohne Clips)
//   G.bosses.spawnGuardian(template, {x, z, level, onDeath, noLoot}) → BossActor        templates: ninefoldMaw,
//       grievingColossus, ashenHierophant (or 'random')
//   G.bosses.active (current boss / guardian or null) · list() · stop() · ids · guardians · defs
// arena.hooks (provided by the area, all optional): breakFloor(stage), raiseLava(stage), flood(zones, on),
//   debrisSpots ([{x, z}] or fn() → [{x, z}]), exits. Missing hooks fall back to the boss's own visuals + hazards.
// Events: boss:intro / boss:phase / boss:killed {boss, phase, id} (boss bar + music hooks), boss:defeated {id},
//   guardian:defeated {id, template, boss}, game:ending {id: 'varkhul'} (Varkhul's death).
// Debug: G.debug.boss(id, {here, level, skipIntro}), G.debug.guardian(template), G.debug.bossInfo(),
//   G.debug.bossPhase(n) (sets hp to the threshold), G.debug.bossKill().
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { BossActor } from './core.js';
import { THALE } from './thale.js';
import { NERETH } from './nereth.js';
import { SOLVAR } from './solvar.js';
import { VARKHUL_LEGACY } from './varkhul_legacy.js';
import { ORMRATH } from './ormrath.js';
import { installOrmrathLair } from './ormrathLair.js';
import { GUARDIANS, GUARDIAN_IDS } from './guardians.js';
import { Darkness } from './fxkit.js';

export const BOSS_DEFS = { bellWarden: THALE, motherDrowned: NERETH, varkhul: SOLVAR, ormrath: ORMRATH, varkhulLegacy: VARKHUL_LEGACY };
/** Where each boss lives (G.debug.boss teleports there when the area is registered). */
export const BOSS_AREAS = {
  bellWarden: { area: 'belltower', level: 1 },        // the arena passes the boss level (8) itself
  motherDrowned: { area: 'catacombs', level: 3 },     // catacombs level 3 = cistern arena (monster level 15)
  varkhul: { area: 'ashthrone', level: 1 },           // Solvar, der Schwellenrichter (level 22)
  ormrath: { area: 'stromschlund', level: 1 },        // weltlicher Boss, Stufe nach dem Helden (ormrathLair.js)
  varkhulLegacy: { area: 'ashthrone', level: 1 },     // archivierter Legacy-Boss (varkhul_legacy.glb)
};
/** Boss level when nothing else says (the arenas pass their own). */
export const BOSS_LEVEL = { bellWarden: 8, motherDrowned: 16, varkhul: 22, ormrath: 12, varkhulLegacy: 22 };
const ALIAS = {
  mother: 'motherDrowned', nereth: 'motherDrowned', flutwaechterin: 'motherDrowned', motherofthedrowned: 'motherDrowned',
  bellwarden: 'bellWarden', warden: 'bellWarden', thale: 'bellWarden', fadenzieher: 'bellWarden',
  solvar: 'varkhul', schwellenrichter: 'varkhul', siegelschmied: 'varkhul', ystra: 'varkhul', ashking: 'varkhul',
  varkhullegacy: 'varkhulLegacy',
  lindwurm: 'ormrath', stromfresser: 'ormrath',
};

export class BossSystem {
  constructor() {
    this.live = [];
    this.ids = Object.keys(BOSS_DEFS);
    this.guardians = GUARDIAN_IDS.slice();
    this.defs = BOSS_DEFS;
    this.counters = { started: 0, killed: 0, guardians: 0 };
  }

  get active() {
    for (const b of this.live) if (b.state !== 'removed' && b.state !== 'dead') return b;
    return null;
  }

  list() { return this.live.slice(); }

  init() {
    G.events.on('area:exit', () => this.stop());
    G.events.on('actor:damaged', (e) => { const t = e && e.target; if (t && t.boss && t.onDamaged && this.live.includes(t)) t.onDamaged(e); });
    G.events.on('player:respawn', () => this._onRespawn());
  }

  _resolve(id) {
    if (BOSS_DEFS[id]) return id;
    const k = String(id || '').toLowerCase().replace(/[^a-z]/g, '');
    return ALIAS[k] || null;
  }

  /** Start a boss fight. Returns the actor (its model loads asynchronously; the intro starts once it is ready). */
  start(id, opts = {}) {
    const key = this._resolve(id);
    if (!key) { console.warn('[bosses] unknown boss', id); return null; }
    const cur = this.live.find((b) => b.id === key && b.state !== 'removed' && b.state !== 'dead');
    if (cur) return cur;
    const def = BOSS_DEFS[key];
    const arena = opts.arena || {};
    const ax = arena.x ?? opts.x ?? G.player?.pos.x ?? 0, az = arena.z ?? opts.z ?? G.player?.pos.z ?? 0;
    const sx = opts.x ?? arena.bossX ?? arena.spawn?.x ?? ax, sz = opts.z ?? arena.bossZ ?? arena.spawn?.z ?? az;
    const level = opts.level ?? arena.level ?? G.world?.current?.level ?? G.player?.level ?? 1;
    if (arena.x === undefined) arena.x = ax;
    if (arena.z === undefined) arena.z = az;
    const b = new (def.Actor || BossActor)(def, { ...opts, x: sx, z: sz, level, arena });
    b.autoBegin = true;
    this.live.push(b);
    this.counters.started++;
    return b;
  }

  /** Rift guardian: big-scale monster rig + mixed boss attacks + boss bar (DESIGN §7). */
  spawnGuardian(template, opts = {}) {
    let id = template;
    if (!GUARDIANS[id]) id = GUARDIAN_IDS[Math.floor(Math.random() * GUARDIAN_IDS.length)];
    const def = GUARDIANS[id];
    const x = opts.x ?? G.player?.pos.x ?? 0, z = opts.z ?? G.player?.pos.z ?? 0;
    const level = opts.level ?? G.world?.current?.level ?? G.player?.level ?? 1;
    const b = new BossActor(def, { ...opts, x, z, level, arena: { x, z, r: opts.r ?? 15, hooks: {}, ...(opts.arena || {}) } });
    b.autoBegin = true;
    this.live.push(b);
    this.counters.guardians++;
    return b;
  }

  /** Remove every boss (area change). */
  stop() {
    // leaving a live fight (door, portal, stairs): the boss music layer must not follow the hero out
    if (this.live.some((b) => b.state !== 'removed' && b.state !== 'dead')) {
      try { G.audio?.music?.boss?.(null); } catch (e) { console.error('[bosses] music reset', e); }
    }
    for (const b of this.live) b.dispose();
    this.live.length = 0;
    if (this._dark) { this._dark.dispose(); this._dark = null; }
    const p = G.player;
    if (p && p._bossSlow) { p.speedMul = 1; p._bossSlow = false; }
  }

  /** Hero died and respawned: the boss recovers to the top of its current phase, its adds vanish. */
  _onRespawn() {
    for (const b of this.live) {
      if (b.state === 'dead' || b.state === 'removed') continue;
      const top = b.phase > 1 ? b.phases[b.phase - 2] : 1;
      b.hp = Math.max(b.hp, Math.round(b.maxHp * top));
      b.cancelAction();
      b.timers.length = 0;
      G.combat?.telegraphs?.clear((t) => t.source === b);
      b.clearSummons();
      b.cool = 2.5;
      if (b.state === 'transition') { b.state = 'fight'; b.invulnerable = false; }
      try { b.def.onReset?.(b); } catch (e) { console.error('[bosses] onReset', e); }
      // a reset in the middle of a relocation (submerged / burrowed) brings the boss back up where it is
      if (b.hidden || (b.untargetable && b.state === 'fight')) {
        b.hidden = false; b.group.visible = true; b.untargetable = false; G.spatial?.add(b);
        b.loopClip(b.def.idleClip || 'Idle');
      }
    }
  }

  update(dt, rdt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i];
      b.update(dt, rdt);
      if (b.state === 'dead' && b.deadT > 25) { b.dispose(); }
      if (b.state === 'removed') this.live.splice(i, 1);
    }
  }

  /** Real-time pass after the HUD: hover targeting (nameplates skip bosses) + darkness overlay easing. */
  updateReal(rdt) {
    if (this._dark) this._dark.update(rdt);
    const ui = G.ui;
    if (!ui) return;
    const inp = G.input;
    let over = null;
    if (G.state === 'playing' && inp && !inp.mouse.overUI && G.camera) {
      for (const b of this.live) {
        if (!b.alive || b.untargetable || b.hidden || b.state !== 'fight' && b.state !== 'transition') continue;
        if (this._overBoss(b, inp.mouse.x, inp.mouse.y)) { over = b; break; }
      }
    }
    for (const b of this.live) b.hovered = b === over;
    if (over) { if (!ui.hover || ui.hover === over || ui.hover.boss) ui.hover = over; }
    else if (ui.hover && ui.hover.boss) ui.hover = null;
  }

  _overBoss(b, mx, my) {
    const W = window.innerWidth, H = window.innerHeight;
    const v = this._v || (this._v = G.camera.position.clone());
    const proj = (y) => { v.set(b.pos.x, y, b.pos.z).project(G.camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; };
    const f = proj(0), t = proj(b.height * 0.85);
    const cx = (f.x + t.x) / 2, cy = (f.y + t.y) / 2;
    const ry = Math.abs(f.y - t.y) / 2 + 10;
    const m = proj(0); v.set(b.pos.x + b.radius, 0, b.pos.z).project(G.camera);
    const rx = Math.max(30, Math.abs((v.x * 0.5 + 0.5) * W - m.x) * 1.2);
    const dx = (mx - cx) / rx, dy = (my - cy) / ry;
    return dx * dx + dy * dy < 1;
  }

  darkness(on) {
    if (on && !this._dark) this._dark = new Darkness();
    if (this._dark) this._dark.set(on);
  }

  info() {
    return this.live.map((b) => ({ id: b.id, state: b.state, phase: b.phase, hp: Math.round(b.hp), maxHp: b.maxHp, level: b.level, dmg: +b.dmg.toFixed(1), x: +b.pos.x.toFixed(1), z: +b.pos.z.toFixed(1), action: b.action?.clip || null, summons: [...b.summons].filter((m) => m.alive).length, fightT: +b.fightT.toFixed(1), rank: b.rank }));
  }
}


export function installBosses(loop) {
  const sys = new BossSystem();
  G.bosses = sys;
  sys.init();
  loop.add('bosses', ORDER.monsters + 2, (dt, rdt) => sys.update(dt, rdt));
  const lair = sys.lair = installOrmrathLair();
  loop.add('ormrathLair', ORDER.monsters + 3, (dt) => lair.update(dt));
  loop.add('bossesReal', ORDER.ui + 1, (rdt) => sys.updateReal(rdt), { real: true });
  const d = G.debug || (G.debug = {});
  Object.assign(d, {
    /** boss(id, {here, level, skipIntro}): go to the boss arena (if its area is registered) or fight right here. */
    async boss(id, o = {}) {
      const key = sys._resolve(id);
      if (!key) return null;
      const where = BOSS_AREAS[key];
      if (!o.here && where && G.world?.has?.(where.area)) {
        await G.world.load(where.area, { level: o.areaLevel ?? where.level, state: 'playing' });
        await new Promise((r) => setTimeout(r, 400));
        if (sys.active) return sys.active.id;
        const built = G.world.current?.built || {};
        const arena = (built.arenas && built.arenas[key]) || built.arena || built.bossArena || null;
        if (arena) {
          // walk the hero into the arena (between its exit and the centre): the area starts the fight itself with its
          // own level + hooks; if it does not within ~1.5 s, start it here
          const p = G.player;
          const ex = (arena.exits && arena.exits[0]) || arena.entry || null;
          const ax = arena.x ?? 0, az = arena.z ?? 0;
          let tx = ax + (arena.r || 10) * 0.55, tz = az + (arena.r || 10) * 0.55;
          if (ex) { const dx = ex.x - ax, dz = ex.z - az, l = Math.hypot(dx, dz) || 1; const k = Math.min(l, (arena.r || 10) * 0.6); tx = ax + dx / l * k; tz = az + dz / l * k; }
          if (p) d.teleport?.({ x: tx, z: tz });
          for (let i = 0; i < 15 && !sys.active; i++) await new Promise((r) => setTimeout(r, 100));
          if (sys.active) return sys.active.id;
          sys.start(key, { arena, skipIntro: o.skipIntro, level: o.level ?? arena.level ?? BOSS_LEVEL[key] });
          return key;
        }
      }
      const p = G.player;
      if (!p) return null;
      // right next to the hero: an open spot ~9 m away
      let best = null;
      for (let k = 0; k < 16 && !best; k++) {
        const a = (k / 16) * Math.PI * 2 + 0.785;
        const x = p.pos.x + Math.sin(a) * 9, z = p.pos.z + Math.cos(a) * 9;
        if (!G.nav || (G.nav.isWalkable(x, z, 2) && (G.nav.clearanceAt?.(x, z) ?? 5) > 2.5)) best = { x, z };
      }
      best = best || { x: p.pos.x + 6, z: p.pos.z + 6 };
      const ax = (best.x + p.pos.x) / 2, az = (best.z + p.pos.z) / 2;
      sys.start(key, { x: best.x, z: best.z, arena: { x: ax, z: az, r: o.r ?? 15 }, skipIntro: o.skipIntro, level: o.level ?? Math.max(G.world?.current?.level || 1, p.level || 1) });
      return key;
    },
    guardian(template, o = {}) {
      const p = G.player;
      if (!p) return null;
      const b = sys.spawnGuardian(template, { x: p.pos.x + 7, z: p.pos.z + 7, ...o, level: o.level ?? Math.max(G.world?.current?.level || 1, p.level || 1) });
      return b && b.id;
    },
    bossInfo: () => sys.info(),
    bossPhase(n = 2) {
      const b = sys.active; if (!b) return null;
      const th = b.phases[n - 2];
      if (th !== undefined) b.hp = Math.min(b.hp, Math.floor(b.maxHp * th) - 1);
      return b.phase;
    },
    bossKill() { const b = sys.active; if (b && G.combat) { b.invulnerable = false; b.untargetable = false; G.combat.damage(b, { amount: b.hp * 50 + 1e6, source: G.player, crit: false, ignoreArmor: true }); } return !!b; },
  });
  // F2 dev panel: Bosses section
  try {
    if (G.dev && G.dev.addSection) {
      const S = G.dev.addSection('Bosses');
      for (const id of Object.keys(BOSS_DEFS)) {
        G.dev.addButton(S, `${id} (arena)`, () => d.boss(id));
        G.dev.addButton(S, `${id} (here)`, () => d.boss(id, { here: true }));
      }
      G.dev.addSelect?.(S, 'Guardian', [{ value: '', label: '— rift guardian —' }, ...GUARDIAN_IDS.map((g) => ({ value: g, label: g }))], (v) => { if (v) d.guardian(v); });
      G.dev.addButton(S, 'Next phase', () => { const b = sys.active; if (b) { d.bossPhase(b.phase + 1); G.combat?.damage(b, { amount: 1, source: G.player }); } });
      G.dev.addButton(S, 'Kill boss', () => d.bossKill());
    }
  } catch (e) { console.warn('[bosses] dev panel', e); }
  return sys;
}
