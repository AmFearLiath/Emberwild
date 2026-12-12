// Player intake feedback + death / respawn (Brief #55; contract "Player intake"): hurt flash, red screen flash, small
// shake, Hit flinch on big hits, low-health vignette, thorns, checkpoints (area entry / waypoint), death sequence
// (state 'dead', Death clip, 10 % gold lost, death screen) and respawn (full life, monsters de-aggro).
import { G, setState } from '../core/G.js';
import { applyDeathWear } from '../inventory/durability.js';
import { SHAKE, HITSTOP, HERO } from './tuning.js';
import { getClass } from '../data/classes.js';
import { deathGoldLoss } from '../data/progression.js';
import { rules } from '../core/rules.js';

/** Hurt feedback gates: chip = fraction of max life below which a hit gets no screen flash / shake; every = s between them. */
const HURT = { chip: 0.03, every: 0.38 };

export class PlayerState {
  constructor(combat) {
    this.combat = combat;
    this.protectedT = 0;
    this.checkpoint = null;   // {area, level, x, z, kind: 'entry'|'waypoint', name}
    this.deadT = -1;
    this.deathInfo = null;
    this.deathScreen = null;  // DeathScreen (src/ui/death.js)
    this._cpCheckT = 0;
    this.deaths = 0;
  }

  init(deathScreen) {
    this.deathScreen = deathScreen;
    if (deathScreen) deathScreen.onRise = (where) => this.respawn(where);
    G.events.on('area:enter', (e) => {
      const p = G.player;
      if (!p || G.state === 'menu' || !G.character) return;
      this.checkpoint = { area: e.id, level: e.level, x: p.pos.x, z: p.pos.z, kind: 'entry', name: (e.area && e.area.name) || e.id };
    });
    G.save.addWriter((c) => { if (this.checkpoint) c.checkpoint = { ...this.checkpoint }; });
    // quitting to the title while dead (dev flow / future UI): the next Continue / New Game starts alive — the death
    // screen used to re-open over the living hero because deadT stayed set
    G.events.on('state:changed', ({ to }) => {
      if (to !== 'menu' || !this.dead) return;
      this.deadT = -1; this.deathInfo = null; this._respawning = false;
      G.ui?.close?.('death');
      G.fx?.lowHealth?.(0);
      this.deathScreen?.lowHealth?.(0);
    });
  }

  get dead() { return this.deadT >= 0; }

  /** Called by combat.damage after life was removed from the player. */
  onHurt(hit, R) {
    const p = G.player;
    const src = hit.source || null;
    const frac = p.maxHp > 0 ? R.amount / p.maxHp : 0;
    p.lastCombatT = G.time.now;
    // Feedback scales with the share of life lost, so dangerous hits stand out from swarm chip damage: chip hits
    // (< HURT.chip of max life) only flash the hero; bigger ones add a red screen flash + shake scaled by the fraction,
    // at most one per HURT.every s (a heavy hit always gets through). DESIGN §1: the hero's own hits must stay readable.
    const fx = G.fx;
    const now = G.time.realNow;
    const heavy = frac > 0.18;
    if (fx && now - (this._heroFlashT || -9) > 0.12) { this._heroFlashT = now; const chip = frac < HURT.chip; fx.flash(p, { color: chip ? 0x5a0f08 : 0xb81c0c, dur: chip ? 0.09 : 0.16 }); }   // a red pulse, not a solid pink silhouette
    const ready = heavy || now - (this._hurtFxT || -9) >= HURT.every;
    if (frac >= HURT.chip && ready) {
      this._hurtFxT = now;
      const a = Math.min(0.36, 0.06 + frac * 1.2);
      const dur = 0.15 + Math.min(0.17, frac * 1.2);   // a 3 % swipe is a brief tint, a 25 % smash a long red flash
      // a vignette (red edges, clear centre): a full-screen red wash on top of a bloater blast hid hero AND blast
      if (fx) { if (typeof fx.screenFlash === 'function') fx.screenFlash(0xa01008, a, dur, { edge: true }); else this.deathScreen?.screenFlash(a, dur); }
      if (heavy) { G.cam?.shake(...SHAKE.hurtHeavy); this.combat.requestHitStop(HITSTOP.playerHeavyHurt); }
      else G.cam?.shake(SHAKE.hurt[0] * Math.min(1.6, frac * 9), SHAKE.hurt[1]);
      if (src && src.pos && G.cam?.punch) G.cam.punch(p.pos.x - src.pos.x, p.pos.z - src.pos.z, Math.min(0.25, 0.03 + frac));
    }
    // flinch on big hits when no skill animation is playing
    if (frac > 0.08 && p.model && !p.model.current && !p.rolling) p.model.play('Hit', { once: true, fade: 0.06 });
    // Rage from hits taken
    if (p.resourceKind === 'rage') p.gain(getClass(p.cls).resource.onHitTaken || 0);
    // thorns
    const th = p.stats && p.stats.thorns;
    if (th > 0 && src && src.alive && src.faction === 'enemy' && !hit.isDot && !hit.isThorns) {
      const melee = hit.melee ?? (Math.hypot(src.pos.x - p.pos.x, src.pos.z - p.pos.z) < (src.radius || 0.5) + p.radius + 1.8);
      if (melee) this.combat.damage(src, { source: p, amount: th, element: 'physical', crit: false, isThorns: true, noHooks: true });
    }
    G.events.emit('player:damaged', { amount: R.amount, element: hit.element || 'physical', source: src, blocked: R.blocked, crit: R.crit, frac });
  }

  /** Player life reached 0. */
  die(hit = {}) {
    const p = G.player;
    if (this.dead || !p) return;
    p.hp = 0;
    p.alive = false;
    p.stop?.();
    this.deadT = 0;
    this.deaths++;
    const c = G.character;
    let lost = 0;
    if (c) {
      lost = deathGoldLoss(c.gold || 0, rules.goldverlust);
      c.gold = Math.max(0, (c.gold || 0) - lost);
      c.stats.deaths = (c.stats.deaths || 0) + 1;
    }
    this.combat.status.clear(p);
    p.shield = null;
    const wear = applyDeathWear(c);   // pass 3: equipped gear loses 10 % durability (never breaks before the pass-6 blacksmith)
    this.deathInfo = { goldLost: lost, goldLeft: c ? c.gold : 0, wear, killer: hit.source || null, pos: { x: p.pos.x, z: p.pos.z } };
    setState('dead');
    if (p.model) p.model.play('Death', { once: true, fade: 0.12 });
    G.time.slowMo?.(0.35, 1.1);
    G.cam?.shake(0.35, 0.5);
    G.fx?.burst('blood', p.pos.x, 1.0, p.pos.z, { count: 18 });
    G.fx?.lowHealth?.(1);
    G.events.emit('player:death', { goldLost: lost, killer: hit.source || null });
    G.events.emit('gold:changed', { gold: c ? c.gold : 0, delta: -lost });
    G.save.write('death');
  }

  /** Respawn: 'checkpoint' (default) or 'town' (only when a town area is registered). */
  async respawn(where = 'checkpoint') {
    const p = G.player;
    if (!this.dead || this._respawning) return;
    this._respawning = true;
    this.deathScreen?.busy();
    const deathPos = this.deathInfo ? this.deathInfo.pos : { x: p.pos.x, z: p.pos.z };
    this.combat.projectiles.clear((q) => q.side === 'enemy');
    this.combat.telegraphs.clear((t) => !t.source || t.source.faction === 'enemy');
    try {
      if (where === 'town' && G.world.has('town')) {
        await G.world.load('town', { state: 'dead' });
      } else {
        const cp = this.checkpoint;
        if (cp && cp.area !== G.world.id && G.world.has(cp.area)) await G.world.load(cp.area, { level: cp.level, x: cp.x, z: cp.z, state: 'dead' });
        else if (cp && G.nav) {
          const s = G.nav.nearestWalkable(cp.x, cp.z, p.radius, 10) || cp;
          p.placeAt(s.x, s.z, p.rot);
          G.cam?.snap();
        }
      }
    } catch (e) { console.error('[combat] respawn failed', e); }
    // back on our feet
    p.alive = true;
    p.hp = p.maxHp;
    const res = getClass(p.cls).resource;
    if (p.resourceKind === 'mana') p.resource = p.resourceMax;
    else if (p.resourceKind === 'rage') p.resource = 0;
    else p.resource = Math.max(p.resource || 0, res.start || 0);
    this.combat.status.clear(p);
    p.model?.stopOverride?.(0.25);
    this.protectedT = HERO.spawnProtection;
    this.deadT = -1;
    this._respawning = false;
    this._deAggro(deathPos);
    this._deAggro(p.pos);
    G.ui.close('death');
    G.fx?.lowHealth?.(0);
    this.deathScreen?.lowHealth(0);
    setState('playing');
    G.fx?.burst('holy', p.pos.x, 0.6, p.pos.z, { count: 30 });
    G.fx?.ring(p.pos.x, p.pos.z, 0xffd080, 3, 0.7, { startRadius: 0.3, thickness: 0.25 });
    G.events.emit('player:respawn', { where });
    G.save.write('respawn');
  }

  _deAggro(pos) {
    const list = G.monsters && Array.isArray(G.monsters.list) ? G.monsters.list : [];
    for (const m of list) {
      if (!m || !m.alive || m.faction !== 'enemy') continue;
      if (Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z) > 30) continue;
      m.aggro = false; m.target = null;
      if (m.state && m.state !== 'dead' && m.state !== 'burrowed') m.state = 'idle';
    }
  }

  update(dt, realDt) {
    const p = G.player;
    if (!p) return;
    if (this.protectedT > 0) this.protectedT -= dt;
    // death screen after the fall
    if (this.dead) {
      this.deadT += realDt;
      if (this.deadT > 1.7 && !G.ui.isOpen('death') && !this._respawning) {
        const cp = this.checkpoint;
        G.ui.open('death', { ...this.deathInfo, canTown: G.world.has('town'), checkpointName: cp ? (cp.kind === 'waypoint' ? `${cp.name} station` : cp.name) : '' });
      }
      return;
    }
    // low-health vignette
    if (p.alive && p.maxHp > 0 && G.state !== 'menu') {
      const f = p.hp / p.maxHp;
      const k = f < HERO.lowHealth ? Math.min(1, (HERO.lowHealth - f) / HERO.lowHealth + 0.15) : 0;
      if (typeof G.fx?.lowHealth === 'function') G.fx.lowHealth(k);
      else if (!document.getElementById('hud-lowhp')) this.deathScreen?.lowHealth(k);   // the HUD has its own fallback
    }
    // waypoint checkpoints
    this._cpCheckT -= realDt;
    if (this._cpCheckT <= 0 && G.state === 'playing' && G.world?.current) {
      this._cpCheckT = 0.5;
      const wps = G.world.current.built.waypoints || [];
      for (const w of wps) {
        if (Math.hypot(p.pos.x - w.x, p.pos.z - w.z) > 4) continue;
        const cp = this.checkpoint;
        if (cp && cp.kind === 'waypoint' && cp.id === w.id) break;
        const s = G.nav ? G.nav.nearestWalkable(w.x + 1.5, w.z + 1.5, p.radius, 4) || { x: p.pos.x, z: p.pos.z } : { x: p.pos.x, z: p.pos.z };
        this.checkpoint = { area: G.world.id, level: G.world.current.level, x: s.x, z: s.z, kind: 'waypoint', id: w.id, name: w.name || 'Station' };
        G.ui?.toast?.(`Checkpoint — ${this.checkpoint.name}`, 2.2);
        break;
      }
    }
  }
}
