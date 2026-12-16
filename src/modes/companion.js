// Companion bot (Brief #112, key B): a second hero — another class's GLB (Ironclad ↔ Hexweaver, Gravecaller →
// Ironclad) with its own name + green bar — driven by the shared bot brain (brain.js). It follows the player, fights
// what comes near him with real hits through G.combat (simplified class kits with the class's clips + effects),
// teleports back when it falls far behind or the area changes, and gets back up 10 s after it falls. It never picks
// up loot (its kills drop for the player as usual) and does not body-block the hero. On/off is saved in the settings
// ('companion'), so it comes back with the next session.
//
//   G.companion.toggle() · enable(on) · actor (null when off) · brain.stats · info()
import * as THREE from 'three';
import { G } from '../core/G.js';
import { PlayerModel } from '../entities/playerModel.js';
import { BotBrain } from './brain.js';
import { groundY } from '../world/ground.js';

const PAIR = { ironclad: 'hexweaver', hexweaver: 'ironclad', gravecaller: 'ironclad' };
const NAMES = { ironclad: 'Brann der Glutwächter', hexweaver: 'Isolde die Fadenweberin', gravecaller: 'Morwen die Echoruferin' };
const SPEED = 6.0;
const _slide = { x: 0, z: 0, blocked: false };

/**
 * Simplified class kits: basic attack + two specials, each a real G.combat hit with the class's clip and FX.
 * pct = % of the player's weapon damage (the companion fights with his gear, a bit weaker).
 */
const KITS = {
  ironclad: [
    { id: 'c_sunder', name: 'Sunder', slot: 0, targeting: 'melee', range: 2.3, cd: 0.75, clip: ['Attack1', 'Attack2'], pct: 75, tags: ['attack'], kind: 'swing' },
    { id: 'c_quake', name: 'Earthshaker', slot: 1, targeting: 'self', range: 0, cd: 6, clip: 'Attack3', pct: 140, tags: ['aoe'], kind: 'quake' },
    { id: 'c_roar', name: 'Iron Roar', slot: 2, targeting: 'self', range: 0, cd: 14, clip: 'Shout', pct: 0, tags: ['buff'], kind: 'roar' },
  ],
  hexweaver: [
    { id: 'c_bolt', name: 'Cinder Bolt', slot: 0, targeting: 'point', range: 13, cd: 0.7, clip: 'Attack1', pct: 70, tags: ['spell'], kind: 'bolt', los: true },
    { id: 'c_frost', name: 'Rime Burst', slot: 1, targeting: 'self', range: 0, cd: 7, clip: 'CastOmni', pct: 110, tags: ['aoe'], kind: 'nova' },
    { id: 'c_arc', name: 'Arc Lash', slot: 2, targeting: 'point', range: 11, cd: 4, clip: 'Cast', pct: 95, tags: ['spell'], kind: 'arc' },
  ],
  gravecaller: [
    { id: 'c_shards', name: 'Bone Shards', slot: 0, targeting: 'point', range: 13, cd: 0.75, clip: 'Cast', pct: 70, tags: ['spell'], kind: 'shards', los: true },
    { id: 'c_wail', name: 'Dread Wail', slot: 1, targeting: 'self', range: 0, cd: 8, clip: 'Shout', pct: 100, tags: ['aoe'], kind: 'wail' },
  ],
};

export class Companion {
  constructor() {
    this.actor = null;
    this.model = null;
    this.brain = null;
    this.cds = new Map();
    this.loading = false;
    this.counters = { hits: 0, kills: 0, damage: 0, deaths: 0, teleports: 0, casts: 0 };
  }

  init() {
    G.companion = this;
    G.events.on('area:enter', () => this._onArea());
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') this._despawn(); });
    G.events.on('monster:killed', (e) => { if (this.actor && e && e.killer === this.actor) this.counters.kills++; });
    G.ui?.overlay?.add((ctx) => this._drawName(ctx), 1);
  }

  get enabled() { return !!(G.settings && G.settings.get('companion')); }

  toggle() { return this.enable(!this.actor && !this.loading); }

  /** Turn the companion on/off (saved). */
  enable(on) {
    G.settings?.set('companion', !!on);
    if (on) { this._spawn(); G.ui?.toast?.(`${NAMES[this._cls()] || 'A companion'} joins you.`, 2.5); }
    else { if (this.actor) G.ui?.toast?.('Your companion leaves.', 2); this._despawn(); }
    G.audio?.play?.('ui_toggle');
    return !!on;
  }

  _cls() { return PAIR[G.player?.cls] || 'ironclad'; }

  _onArea() {
    if (!G.character || G.state === 'menu') return;
    if (this.enabled && !this.actor && !this.loading) { this._spawn(); return; }
    if (this.actor) this._placeNear(true);
  }

  async _spawn() {
    if (this.actor || this.loading || !G.player || !G.character) return;
    this.loading = true;
    const cls = this._cls();
    const model = new PlayerModel(cls);
    try { await model.load(); } catch (e) { console.warn('[companion] model failed', e); }
    this.loading = false;
    if (!this.enabled || !G.character) { model.dispose(); return; }
    const group = new THREE.Group();
    group.name = 'companion';
    group.add(model.root);
    G.scene.add(group);
    const P = G.player;
    const a = this.actor = {
      id: 'companion', kind: 'companion', faction: 'hero', type: 'hero', cls, name: NAMES[cls], displayName: NAMES[cls],
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: P.rot, radius: 0.45, height: 1.8, mass: 1,
      hp: 100, maxHp: 100, alive: true, level: P.level, armor: 0, resist: { physical: 0, fire: 0, frost: 0, lightning: 0, shadow: 0 },
      status: null, elite: null, untargetable: false, invulnerable: false, rank: 'normal', plateScale: 1,
      path: [], respawnT: 0, group, speed: 0,
      onKilled: (info) => this._died(info),
    };
    this.model = model;
    this._syncStats(true);
    this._placeNear(false);
    G.spatial.add(a);
    if (G.ui?.nameplates && !G.ui.nameplates.extra.includes(a)) G.ui.nameplates.extra.push(a);
    this.brain = new BotBrain(this._agent(), { lootPickup: false, explore: false });
    G.fx?.column?.(a.pos.x, a.pos.z, { color: 0x9fd0ff, height: 8, dur: 0.9, width: 1.2 });
    G.fx?.burst?.('beam_sparkle', a.pos.x, 1, a.pos.z, { count: 14, color: 0x9fd0ff });
  }

  _despawn() {
    G.autoLoot?.releaseTarget?.('companion');
    const a = this.actor;
    if (!a) return;
    G.spatial.remove(a);
    const np = G.ui?.nameplates;
    if (np) { const i = np.extra.indexOf(a); if (i >= 0) np.extra.splice(i, 1); }
    a.alive = false;
    G.scene.remove(a.group);
    this.model?.dispose();
    this.model = null; this.actor = null; this.brain = null;
  }

  /** Life / armour / level follow the player (enhanced by Companion Research in Lab). */
  _syncStats(full) {
    const a = this.actor, P = G.player;
    if (!a || !P) return;
    const cb = G.animals?.lab?.companionBonus?.() || {};
    const lifeMul = 0.85 * (1 + (cb.lifePct || 0) / 100);
    const armMul = 0.85 * (1 + (cb.armorPct || 0) / 100);
    const frac = a.maxHp ? a.hp / a.maxHp : 1;
    a.level = P.level;
    a.maxHp = Math.max(60, Math.round((P.maxHp || 100) * lifeMul));
    a.hp = full ? a.maxHp : Math.min(a.maxHp, Math.max(a.alive ? 1 : 0, frac * a.maxHp));
    a.armor = Math.round((P.armor || P.stats?.armor || 0) * armMul);
    const extraRes = (cb.armorPct || 0) / 200;
    if (P.resist) for (const k of Object.keys(a.resist)) a.resist[k] = Math.min(0.75, (P.resist[k] || 0) * 0.85 + extraRes);
  }

  _placeNear(fx) {
    const a = this.actor, P = G.player;
    if (!a || !P || !G.nav) return;
    const ang = P.rot + Math.PI * 0.75;
    const s = G.nav.nearestWalkable(P.pos.x + Math.sin(ang) * 2.2, P.pos.z + Math.cos(ang) * 2.2, 0.45, 6) || { x: P.pos.x + 1.5, z: P.pos.z + 1.5 };
    a.pos.set(s.x, 0, s.z); a.vel.set(0, 0, 0); a.path = [];
    a.rot = P.rot;
    if (fx) { this.counters.teleports++; G.fx?.burst?.('beam_sparkle', s.x, 1, s.z, { count: 10, color: 0x9fd0ff }); }
    this._sync();
  }

  _died() {
    const a = this.actor;
    if (!a) return;
    a.alive = false; a.hp = 0; a.respawnT = 10; a.path = [];
    this.counters.deaths++;
    G.spatial.remove(a);
    this.model?.play('Death', { once: true, fade: 0.1 });
    G.ui?.toast?.(`${a.name} has fallen — back in 10 s`, 2.5);
  }

  // ---------------------------------------------------------------------------------------------- agent
  _agent() {
    const self = this;
    return {
      get actor() { return self.actor; },
      get pos() { return self.actor.pos; },
      get style() { return self.actor.cls === 'ironclad' ? 'melee' : 'ranged'; },
      alive: () => !!self.actor && self.actor.alive,
      busy: () => !!self.act,
      moveTo: (x, z) => self._moveTo(x, z),
      stop: () => { self.actor.path = []; },
      dodge: () => false,
      canDodge: () => false,
      hpFrac: () => self.actor.hp / self.actor.maxHp,
      skills: () => (KITS[self.actor.cls] || KITS.ironclad).map((k) => ({ slot: k.slot, id: k.id, def: k, ready: (self.cds.get(k.id) || 0) <= 0 })),
      cast: (s, point, target) => self._cast(s.def, point, target),
      leash: () => {
        const P = G.player;
        const ang = P.rot + Math.PI * 0.8;
        return { x: P.pos.x, z: P.pos.z, r: 11, follow: 4.5, keep: self.actor.cls === 'ironclad' ? 12.5 : 7.5, fx: P.pos.x + Math.sin(ang) * 2.4, fz: P.pos.z + Math.cos(ang) * 2.4 };
      },
    };
  }

  _moveTo(x, z) {
    const a = this.actor;
    if (!G.nav) return false;
    const path = G.nav.lineClear(a.pos.x, a.pos.z, x, z, a.radius) ? [{ x, z }] : G.nav.findPath(a.pos.x, a.pos.z, x, z, { radius: a.radius + 0.1 });
    a.path = path && path.length ? path : [];
    return a.path.length > 0;
  }

  /** Start a kit attack: face, play the clip, land the hit on the clip's impact frame. */
  _cast(k, point, target) {
    const a = this.actor;
    if (!a || this.act || (this.cds.get(k.id) || 0) > 0) return false;
    const tx = target ? target.pos.x : point ? point.x : a.pos.x + Math.sin(a.rot), tz = target ? target.pos.z : point ? point.z : a.pos.z + Math.cos(a.rot);
    if (k.targeting !== 'self') a.rot = Math.atan2(tx - a.pos.x, tz - a.pos.z);
    a.path = [];
    const clip = Array.isArray(k.clip) ? k.clip[(this.counters.casts) % k.clip.length] : k.clip;
    const m = this.model;
    const rate = 1.0;
    const dur = m ? m.clipDuration(clip) / rate : 0.5;
    const imp = m ? m.impactTime(clip) / rate : 0.25;
    m?.play(clip, { speed: rate, fade: 0.06, once: true });
    const cb = G.animals?.lab?.companionBonus?.() || {};
    const cdScale = Math.max(0.6, 1 - (cb.cdrPct || 0) / 100);
    this.act = { k, t: 0, imp, dur: Math.max(imp + 0.12, dur * 0.85), done: false, tx, tz, target };
    this.cds.set(k.id, k.cd * cdScale);
    this.counters.casts++;
    return true;
  }

  _hit(pct, extra = {}) {
    const P = G.player;
    const cb = G.animals?.lab?.companionBonus?.() || {};
    const dmgMul = 0.6 * (1 + (cb.dmgPct || 0) / 100);
    const amt = (G.combat ? G.combat.weaponHit(P, pct) : pct / 10) * dmgMul;
    return { source: this.actor, amount: amt, element: extra.element || 'physical', skillId: extra.skillId || 'companion', ...extra };
  }

  _impact(act) {
    const a = this.actor, k = act.k, C = G.combat, fx = G.fx;
    if (!C || !a) return;
    const x = a.pos.x, z = a.pos.z;
    const dx = Math.sin(a.rot), dz = Math.cos(a.rot);
    const count = (arr) => { this.counters.hits += arr ? arr.length : 0; };
    switch (k.kind) {
      case 'swing': {
        count(C.aoe(x + dx * 0.4, z + dz * 0.4, k.range + 0.3, 'enemy', this._hit(k.pct, { knockback: 0.5, skillId: 'c_sunder' }), { cone: { dirX: dx, dirZ: dz, halfAngle: 1.0 }, source: a }));
        fx?.slash?.(x, z, a.rot, { color: 0xffc890 });
        G.audio?.play?.('skill_sunder_swing', { x, z, vol: 0.7 });
        break;
      }
      case 'quake': {
        count(C.aoe(x, z, 4.2, 'enemy', this._hit(k.pct, { knockback: 1.2, stagger: 0.4, skillId: 'c_quake' }), { source: a }));
        fx?.shockwave?.(x, z, { radius: 4.2, color: 0xffb070 });
        G.cam?.shake?.(0.15, 0.25);
        G.audio?.play?.('skill_earthsplitter_impact', { x, z, vol: 0.7 });
        break;
      }
      case 'roar': {
        fx?.ring?.(x, z, 0xffa040, 4, 0.5, { startRadius: 0.5, thickness: 0.4, intensity: 1.6 });
        // taunt: nearby enemies turn on the companion for a moment (it is sturdy) + a short damage-reduction shield
        if (G.monsters?.taunt) { try { G.monsters.taunt(a, 6); } catch (e) { /* optional */ } }
        C.addShield?.(a, a.maxHp * 0.25, 5);
        G.audio?.play?.('skill_warCry_cast', { x, z, vol: 0.7 });
        break;
      }
      case 'bolt': {
        const ddx = act.tx - x, ddz = act.tz - z, l = Math.hypot(ddx, ddz) || 1;
        C.projectiles?.spawn({ owner: a, faction: 'hero', visual: 'cinderBolt', pos: { x: x + ddx / l * 0.6, y: 1.35, z: z + ddz / l * 0.6 }, dir: { x: ddx / l, z: ddz / l },
          speed: 24, range: 15, radius: 0.35, hit: this._hit(k.pct, { element: 'fire', skillId: 'c_bolt' }), scale: 0.85, onHit: () => { this.counters.hits++; } });
        G.audio?.play?.('skill_cinderBolt_cast', { x, z, vol: 0.6 });
        break;
      }
      case 'nova': {
        count(C.aoe(x, z, 5, 'enemy', this._hit(k.pct, { element: 'frost', status: { chill: { dur: 3, pct: 35 } }, skillId: 'c_frost' }), { source: a }));
        fx?.shockwave?.(x, z, { radius: 5, color: 0x9fdcff });
        fx?.burst?.('frost_sparkle', x, 1, z, { count: 24 });
        G.audio?.play?.('skill_rimeBurst_cast', { x, z, vol: 0.7 });
        break;
      }
      case 'arc': {
        const t = act.target && act.target.alive ? act.target : null;
        if (t) {
          C.damage(t, this._hit(k.pct, { element: 'lightning', skillId: 'c_arc' })); this.counters.hits++;
          fx?.bolt?.(x, 1.4, z, t.pos.x, 1.1, t.pos.z, { color: 0xa0c8ff });
          // one chain to a neighbour
          const n = G.spatial.nearest(t.pos.x, t.pos.z, 6, 'enemy', (m) => m !== t && m.alive);
          if (n) { C.damage(n, this._hit(k.pct * 0.7, { element: 'lightning', skillId: 'c_arc' })); this.counters.hits++; fx?.bolt?.(t.pos.x, 1.1, t.pos.z, n.pos.x, 1.1, n.pos.z, { color: 0xa0c8ff }); }
          G.audio?.play?.('skill_arcLash_cast', { x, z, vol: 0.6 });
        }
        break;
      }
      case 'shards': {
        const ddx = act.tx - x, ddz = act.tz - z, l = Math.hypot(ddx, ddz) || 1;
        for (const off of [-0.18, 0, 0.18]) {
          const c = Math.cos(off), s = Math.sin(off);
          const ux = (ddx / l) * c - (ddz / l) * s, uz = (ddx / l) * s + (ddz / l) * c;
          C.projectiles?.spawn({ owner: a, faction: 'hero', visual: 'boneShard', pos: { x: x + ux * 0.5, y: 1.25, z: z + uz * 0.5 }, dir: { x: ux, z: uz },
            speed: 26, range: 14, radius: 0.38, hit: this._hit(k.pct * 0.5, { skillId: 'c_shards' }), scale: 1.4, onHit: () => { this.counters.hits++; } });
        }
        G.audio?.play?.('skill_boneShards_cast', { x, z, vol: 0.6 });
        break;
      }
      case 'wail': {
        count(C.aoe(x, z, 5.5, 'enemy', this._hit(k.pct, { element: 'shadow', status: { fear: { dur: 1.5 } }, skillId: 'c_wail' }), { source: a }));
        fx?.shockwave?.(x, z, { radius: 5.5, color: 0x9a7aff });
        G.audio?.play?.('skill_dreadWail_cast', { x, z, vol: 0.7 });
        break;
      }
      default: break;
    }
  }

  // ---------------------------------------------------------------------------------------------- frame
  update(dt) {
    const a = this.actor;
    if (G.input.pressed('companion') && G.state === 'playing' && !(G.ui?.anyModalOpen?.())) { G.input.consume('companion'); this.toggle(); }
    if (!a || dt <= 0) { if (a) this._sync(); return; }
    const P = G.player;
    for (const [id, v] of this.cds) if (v > 0) this.cds.set(id, Math.max(0, v - dt));
    this._statT = (this._statT || 0) - dt;
    if (this._statT <= 0) { this._statT = 1; this._syncStats(false); }
    // dead: lie there, rise next to the hero after the timer
    if (!a.alive) {
      a.respawnT -= dt;
      this.model?.update(dt);
      if (a.respawnT <= 0 && P.alive) {
        a.alive = true; a.hp = a.maxHp; a.status = null;
        this.model?.stopOverride(0.2);
        this._placeNear(true);
        G.spatial.add(a);
        G.fx?.column?.(a.pos.x, a.pos.z, { color: 0x9fd0ff, height: 8, dur: 0.9, width: 1.2 });
      }
      this._sync();
      return;
    }
    // far behind (or stuck on the other side of a wall): blink back to the hero
    const dP = Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z);
    if (dP > 24 || (G.nav && !G.nav.isWalkable(a.pos.x, a.pos.z))) this._placeNear(true);
    // regenerate out of combat
    if (a.hp < a.maxHp && G.time.now - (a._lastHurtT || 0) > 4) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.03 * dt);
    if (a._lastHp !== undefined && a.hp < a._lastHp - 0.01) {
      if (G.time.now - (a._lastHurtT || 0) > 0.35) this.model?.flash(0xff4a3a, 0.08);
      a._lastHurtT = G.time.now;
    }
    a._lastHp = a.hp;
    // current attack
    const act = this.act;
    if (act) {
      act.t += dt;
      if (!act.done && act.t >= act.imp) { act.done = true; try { this._impact(act); } catch (e) { console.error('[companion] impact', e); } }
      if (act.t >= act.dur) this.act = null;
    } else if (G.state === 'playing') {
      const hasEnemy = this.brain?.target && this.brain.target.alive;
      const lootTarget = !hasEnemy ? G.autoLoot?.findTargetFor?.('companion', a.pos, 18) : null;
      if (lootTarget) {
        const dL = Math.hypot(a.pos.x - lootTarget.x, a.pos.z - lootTarget.z);
        if (dL <= 1.25) {
          G.autoLoot?.pickupTarget?.('companion', lootTarget);
          a.path = [];
        } else {
          a.path = [{ x: lootTarget.x, z: lootTarget.z }];
        }
      } else {
        this.brain.update(dt);
      }
    }
    // movement along the path
    let vx = 0, vz = 0;
    if (!this.act && a.path.length && G.nav) {
      let tgt = a.path[0];
      let dx = tgt.x - a.pos.x, dz = tgt.z - a.pos.z, d = Math.hypot(dx, dz);
      while (d < 0.3 && a.path.length > 1) { a.path.shift(); tgt = a.path[0]; dx = tgt.x - a.pos.x; dz = tgt.z - a.pos.z; d = Math.hypot(dx, dz); }
      if (a.path.length === 1 && d < 0.25) a.path = [];
      else if (d > 1e-4) {
        const sp = SPEED * (dP > 9 ? 1.25 : 1);
        vx = dx / d * sp; vz = dz / d * sp;
      }
    }
    const k = Math.min(1, dt * 12);
    a.vel.x += (vx - a.vel.x) * k; a.vel.z += (vz - a.vel.z) * k;
    if (Math.abs(a.vel.x) + Math.abs(a.vel.z) > 0.05 && G.nav) {
      const ox = a.pos.x, oz = a.pos.z;
      G.nav.slide(ox, oz, a.vel.x * dt, a.vel.z * dt, a.radius, _slide);
      a.pos.x = _slide.x; a.pos.z = _slide.z;
      a.speed = Math.hypot(a.pos.x - ox, a.pos.z - oz) / dt;
      if (a.speed > 0.4) {
        const face = Math.atan2(a.vel.x, a.vel.z);
        let d = (face - a.rot) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        a.rot += Math.sign(d) * Math.min(Math.abs(d), 14 * dt);
      }
    } else a.speed = 0;
    this._sync();
    if (this.model) { this.model.setLocomotion(a.speed); this.model.update(dt); }
  }

  _sync() {
    const a = this.actor;
    if (!a) return;
    a.pos.y = groundY(a.pos.x, a.pos.z);
    a.group.position.copy(a.pos);
    a.group.rotation.y = a.rot;
    a.group.visible = G.state !== 'menu';
  }

  /** Name over the companion's green bar (2D overlay). */
  _drawName(ctx) {
    const a = this.actor;
    if (!a || !a.alive || !G.camera || !(G.state === 'playing' || G.state === 'paused')) return;
    if (G.ui?.nameplates && G.ui.nameplates.enabled === false) return;
    const v = new THREE.Vector3(a.pos.x, (a.pos.y || 0) + a.height + 0.6, a.pos.z).project(G.camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth, y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    ctx.save();
    ctx.font = '12px "Palatino Linotype", Palatino, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(a.name, x + 1, y - 4 + 1);
    ctx.fillStyle = '#a8e09a';
    ctx.fillText(a.name, x, y - 4);
    ctx.restore();
  }

  info() {
    const a = this.actor;
    return a ? { cls: a.cls, name: a.name, alive: a.alive, hp: Math.round(a.hp), maxHp: a.maxHp, x: +a.pos.x.toFixed(2), z: +a.pos.z.toFixed(2), dPlayer: +Math.hypot(a.pos.x - G.player.pos.x, a.pos.z - G.player.pos.z).toFixed(2), mode: this.brain?.mode, counters: { ...this.counters }, brain: this.brain ? { ...this.brain.stats } : null }
      : { active: false, enabled: this.enabled, loading: this.loading, counters: { ...this.counters } };
  }
}
