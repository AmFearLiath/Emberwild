// Bridge from the monster systems to G.combat (docs/contracts/pass2.md). Every monster call into combat goes
// through here, so an interpretation detail of the combat API is fixed in one place. When G.combat (or one of its
// parts) is missing — the combat module is built concurrently, and the monster test harness runs without it — a
// small local implementation is used instead: plain damage with resists, telegraph resolution by shape,
// straight/homing projectiles, ground effects and a status store. As soon as G.combat exists it wins.
//
// Conventions used for G.combat calls (pass-2 contract):
//   telegraph({shape, x, z, r, dir (yaw), angle (full), length, width, inner, delay, faction (= faction HIT, like
//              G.spatial), targetFaction, source, hit, onResolve})
//   projectiles.spawn({owner, faction (= OWNER faction), targetFaction, pos, dir {x,z}, speed, range, radius,
//                      pierce, homing, target, visual, hit, onHit(target, p), onExpire(p)})
//   aoe(x, z, r, faction (= faction hit), hit, opts) · groundEffects.add({x, z, r, dur, faction (= hit), tick, hit,
//   visual}) · status.apply(actor, {key: {...}}) / has(actor, key) / get(actor, key)
import { G } from '../../core/G.js';

const VISUAL_TRAIL = { arrow: 'sparks', fireball: 'fire', cinderBolt: 'fire', crow: 'shadow', waterBolt: 'water', bile: 'poison', boneShard: 'bone', iceShard: 'frost' };
const _hits = [];

const fb = { teles: [], projs: [], grounds: [] };

const real = () => G.combat || null;

function actorY(a) { return (a.height || 1.6) * 0.65; }

/** Fallback: plain damage with resists (the real G.combat.damage replaces all of this). */
function fbDamage(target, hit = {}) {
  if (!target || !target.alive) return { amount: 0, crit: false, killed: false, blocked: false };
  const isPlayer = target === G.player;
  if (target.invulnerable || target.untargetable || (isPlayer && (target.god || target.invulnerable))) return { amount: 0, crit: false, killed: false, blocked: false, immune: true };
  const el = hit.element || 'physical';
  const res = target.resist ? Math.min(0.75, target.resist[el] || 0) : 0;
  let amount = Math.max(0, (hit.amount || 0) * (1 - res));
  if (target.armor && el === 'physical' && !hit.isDot) amount *= 1 - target.armor / (target.armor + 50 * ((hit.source && hit.source.level) || 1));
  const crit = !!hit.crit;
  if (crit) amount *= 1.5;
  amount = Math.max(hit.isDot ? 0 : 1, Math.round(amount));
  if (amount <= 0) return { amount: 0, crit, killed: false, blocked: false };
  target.hp -= amount;
  let killed = target.hp <= 0;
  if (isPlayer && killed) { target.hp = 1; killed = false; } // the player's death belongs to the combat module
  G.fx.flash(target, { color: 0xffffff, dur: 0.12 });
  if (!hit.noNumber && !hit.isDot) G.fx.damageNumber(target.pos.x, actorY(target) + 0.3, target.pos.z, amount, { crit, element: el, toPlayer: isPlayer });
  if (hit.status) CB.status.apply(target, hit.status, hit.source);
  if (hit.knockback && !isPlayer && target.kind !== 'player' && G.monsters) {
    const o = hit.origin || (hit.source && hit.source.pos) || target.pos;
    const dx = target.pos.x - o.x, dz = target.pos.z - o.z, l = Math.hypot(dx, dz) || 1;
    G.monsters.knockback(target, dx / l, dz / l, hit.knockback);
  }
  G.events.emit('actor:damaged', { target, source: hit.source || null, amount, element: el, crit, killed, skillId: hit.skillId, isDot: !!hit.isDot, blocked: !!hit.blocked });
  if (isPlayer) G.events.emit('player:damaged', { amount, element: el, source: hit.source || null });
  else if (killed && G.monsters && target._mon) {
    const frozen = CB.status.has(target, 'freeze');
    G.monsters.kill(target, { killer: hit.source || null, element: el, overkill: -target.hp, frozen, skillId: hit.skillId, style: hit.style });
  }
  return { amount, crit, killed, blocked: false };
}

function shapeTargets(o, out) {
  const sp = G.spatial;
  const fac = o.faction || 'hero';
  const yaw = typeof o.dir === 'number' ? o.dir : (o.dir ? Math.atan2(o.dir.x, o.dir.z) : 0);
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  out.length = 0;
  if (o.shape === 'cone') sp.queryCone(o.x, o.z, dx, dz, o.r, (o.angle || 1) / 2, fac, out);
  else if (o.shape === 'line') sp.querySegment(o.x, o.z, o.x + dx * (o.length || 6), o.z + dz * (o.length || 6), (o.width || 1) / 2, fac, out);
  else {
    sp.queryCircle(o.x, o.z, o.r || 1, fac, out);
    if (o.shape === 'ring' && o.inner) {
      const ri = o.r * o.inner;
      for (let i = out.length - 1; i >= 0; i--) {
        const a = out[i];
        if (Math.hypot(a.pos.x - o.x, a.pos.z - o.z) + a.radius < ri) out.splice(i, 1);
      }
    }
  }
  return out;
}

export const CB = {
  get combat() { return real(); },

  damage(target, hit) {
    const c = real();
    if (c && typeof c.damage === 'function') return c.damage(target, hit);
    if (target && target._mon && hit) {
      // monster pre-hit rules (bubble immunity, frontal shield block) on a copy: callers may reuse one hit object
      const h = { ...hit };
      if (CB.hooks && CB.hooks.pre(target, h) === 'immune') return { amount: 0, crit: false, killed: false, blocked: true, immune: true };
      return fbDamage(target, h);
    }
    return fbDamage(target, hit);
  },

  /** Telegraphed attack: red ground marker that resolves `hit` after `delay`. Returns a handle with cancel(). */
  telegraph(o) {
    const c = real();
    if (c && typeof c.telegraph === 'function') {
      const h = c.telegraph(o);
      return {
        cancel() {
          if (!h) return;
          if (typeof h.cancel === 'function') h.cancel();
          else if (typeof h.remove === 'function') h.remove();
          else if (h.handle && typeof h.handle.remove === 'function') { h.cancelled = true; h.handle.remove(); }
          else h.cancelled = true;
        },
        raw: h,
      };
    }
    const vis = G.fx.telegraph(o.shape, { x: o.x, z: o.z, r: o.r, dir: o.dir, angle: o.angle, length: o.length, width: o.width, inner: o.inner, delay: o.delay, color: o.color, faint: o.faint });
    const e = { o, t: 0, vis, dead: false };
    fb.teles.push(e);
    return { cancel() { if (!e.dead) { e.dead = true; vis.remove(); } }, raw: e };
  },

  /** Projectile. Falls back to a simple straight/homing mover with particle trails. */
  projectile(o) {
    const c = real();
    if (c && c.projectiles && typeof c.projectiles.spawn === 'function') return c.projectiles.spawn(o);
    const p = {
      ...o, x: o.pos.x, y: o.pos.y ?? 1.2, z: o.pos.z, dx: o.dir.x, dz: o.dir.z, travelled: 0,
      speed: o.speed || 12, range: o.range || 16, radius: o.radius || 0.3, hitSet: new Set(), dead: false,
    };
    if (o.arc && o.targetPos) {
      const ddx = o.targetPos.x - p.x, ddz = o.targetPos.z - p.z, l = Math.hypot(ddx, ddz) || 1;
      p.dx = ddx / l; p.dz = ddz / l; p.range = l; p.y0 = p.y;
    }
    fb.projs.push(p);
    return p;
  },

  aoe(x, z, r, faction, hit, opts = {}) {
    const c = real();
    if (c && typeof c.aoe === 'function') return c.aoe(x, z, r, faction, hit, opts);
    const out = [];
    G.spatial.queryCircle(x, z, r, faction, out);
    if (hit) for (const t of out.slice()) CB.damage(t, { ...hit, origin: hit.origin || { x, z } });
    return out;
  },

  heal(actor, amount, opts = {}) {
    const c = real();
    if (c && typeof c.heal === 'function') return c.heal(actor, amount, opts);
    if (!actor || !actor.alive) return 0;
    const before = actor.hp;
    actor.hp = Math.min(actor.maxHp, actor.hp + amount);
    const got = actor.hp - before;
    if (got > 0.5 && !opts.noNumber) G.fx.damageNumber(actor.pos.x, actorY(actor) + 0.4, actor.pos.z, Math.round(got), { heal: true });
    return got;
  },

  /** Ground effect (burning ground, poison pool, lava): ticks `hit` on actors of `faction` standing in it. */
  ground(o) {
    const c = real();
    if (c && c.groundEffects && typeof c.groundEffects.add === 'function') return c.groundEffects.add(o);
    const vis = typeof G.fx.groundPatch === 'function' ? G.fx.groundPatch(o.visual || 'fire', o.x, o.z, o.r, o.dur) : null;
    if (!vis) G.fx.decal(o.visual === 'poison' ? 'poison' : o.visual === 'frost' ? 'frost' : 'burn', o.x, o.z, { size: o.r * 2.2, life: o.dur });
    const e = { ...o, t: 0, tickT: 0, vis, fxT: 0 };
    fb.grounds.push(e);
    return e;
  },

  status: {
    apply(actor, st, source) {
      if (!actor || !st) return;
      const c = real();
      if (c && c.status && typeof c.status.apply === 'function') { c.status.apply(actor, st, source); return; }
      const s = actor._fbst || (actor._fbst = {});
      for (const [k, v] of Object.entries(st)) {
        const dur = (v && v.dur) || 1;
        const cur = s[k];
        if (k === 'chill') {
          const pct = (cur ? cur.pct : 0) + ((v && v.pct) || 30);
          if (pct >= 100) { delete s.chill; s.freeze = { t: 1.2, dur: 1.2 }; G.audio.play('status_freeze', actor.pos); continue; }
          s.chill = { pct: Math.min(99, pct), t: dur, dur };
        } else s[k] = { ...(v || {}), t: Math.max(dur, cur ? cur.t : 0), dur, source };
      }
    },
    has(actor, key) {
      if (!actor) return false;
      const c = real();
      if (c && c.status && typeof c.status.has === 'function') return !!c.status.has(actor, key);
      if (actor.status && typeof actor.status.has === 'function') return !!actor.status.has(key);
      const e = actor._fbst && actor._fbst[key];
      return !!(e && e.t > 0);
    },
    /** Entry for a status ({pct, dur, …}) or null. */
    get(actor, key) {
      if (!actor) return null;
      const c = real();
      if (c && c.status) {
        if (typeof c.status.get === 'function') return c.status.get(actor, key) || null;
        if (typeof c.status.has === 'function') return c.status.has(actor, key) ? (actor.status && typeof actor.status.get === 'function' ? actor.status.get(key) : {}) : null;
      }
      if (actor.status && typeof actor.status.get === 'function') return actor.status.get(key) || null;
      const e = actor._fbst && actor._fbst[key];
      return e && e.t > 0 ? e : null;
    },
    clear(actor) {
      const c = real();
      if (c && c.status && typeof c.status.clear === 'function') c.status.clear(actor);
      if (actor) actor._fbst = null;
    },
  },

  /** True when a G.combat implementation provides fn (dotted path, e.g. 'projectiles.spawn'). */
  provides(path) {
    let o = real();
    for (const k of path.split('.')) { if (!o) return false; o = o[k]; }
    return typeof o === 'function';
  },

  /** Advance the fallback systems (no-op parts when G.combat provides them). */
  update(dt) {
    if (dt <= 0) return;
    // telegraphs
    for (let i = fb.teles.length - 1; i >= 0; i--) {
      const e = fb.teles[i];
      if (e.dead) { fb.teles.splice(i, 1); continue; }
      e.t += dt;
      if (e.t < (e.o.delay || 0)) continue;
      e.dead = true;
      fb.teles.splice(i, 1);
      const targets = shapeTargets(e.o, []);
      if (e.o.hit) for (const t of targets) CB.damage(t, { ...e.o.hit, source: e.o.source, origin: e.o.hit.origin || { x: e.o.x, z: e.o.z } });
      if (e.o.onResolve) { try { e.o.onResolve(targets); } catch (err) { console.error('[monsters] telegraph onResolve', err); } }
    }
    // projectiles
    for (let i = fb.projs.length - 1; i >= 0; i--) {
      const p = fb.projs[i];
      if (p.dead) { fb.projs.splice(i, 1); continue; }
      if (p.homing && p.target && p.target.alive) {
        const tx = p.target.pos.x - p.x, tz = p.target.pos.z - p.z, l = Math.hypot(tx, tz) || 1;
        const k = Math.min(1, p.homing * dt);
        p.dx += (tx / l - p.dx) * k; p.dz += (tz / l - p.dz) * k;
        const dl = Math.hypot(p.dx, p.dz) || 1; p.dx /= dl; p.dz /= dl;
      }
      const step = p.speed * dt;
      p.x += p.dx * step; p.z += p.dz * step; p.travelled += step;
      if (p.arc) { const u = Math.min(1, p.travelled / p.range); p.y = p.y0 * (1 - u) + 0.15 * u + p.arc * 4 * u * (1 - u); }
      const trail = VISUAL_TRAIL[p.visual] || 'sparks';
      G.fx.burst(trail, p.x, p.y, p.z, { count: p.visual === 'arrow' ? 1 : 3, scale: p.visual === 'arrow' ? 0.35 : 0.6, speed: 0.15, light: false });
      let end = p.travelled >= p.range || (!p.arc && G.nav && !G.nav.isWalkable(p.x, p.z));
      if (!end && !p.arc) {
        const fac = p.targetFaction || (p.faction === 'enemy' ? 'hero' : 'enemy');
        G.spatial.queryCircle(p.x, p.z, p.radius, fac, _hits);
        for (const t of _hits) {
          if (t === p.owner || p.hitSet.has(t)) continue;
          p.hitSet.add(t);
          if (p.onHit) p.onHit(t, p);
          else if (p.hit) CB.damage(t, { ...p.hit, source: p.owner, origin: { x: p.x - p.dx, z: p.z - p.dz } });
          if (!p.pierce) { end = true; p.hitTarget = true; break; }
        }
      }
      if (end) {
        p.dead = true; fb.projs.splice(i, 1);
        if (p.splash) CB.aoe(p.x, p.z, p.splash.r || 2, p.targetFaction || 'hero', p.splash.hit ? { ...p.splash.hit, source: p.owner, origin: { x: p.x, z: p.z } } : null);
        const big = p.visual === 'fireball' || p.visual === 'cinderBolt';
        if (big) { G.fx.burst('fire', p.x, 0.4, p.z, { count: 16 }); G.fx.ring(p.x, p.z, 0xff7a2a, (p.splash && p.splash.r) || 1.4, 0.3, { thickness: 0.35 }); G.audio.play('mon_imp_fireball_impact', { x: p.x, z: p.z }); }
        if (p.onExpire) p.onExpire(p, p.hitTarget ? 'hit' : 'range');
      }
    }
    // ground effects
    for (let i = fb.grounds.length - 1; i >= 0; i--) {
      const g = fb.grounds[i];
      g.t += dt; g.tickT -= dt; g.fxT -= dt;
      if (g.t >= g.dur) { fb.grounds.splice(i, 1); if (g.vis && g.vis.remove) g.vis.remove(); continue; }
      if (!g.vis && g.fxT <= 0) {
        g.fxT = 0.25;
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * g.r;
        const preset = g.visual === 'poison' ? 'poison' : g.visual === 'frost' ? 'frost' : 'fire';
        G.fx.burst(preset, g.x + Math.cos(a) * d, 0.1, g.z + Math.sin(a) * d, { count: 3, scale: 0.6, speed: 0.4, light: false });
      }
      if (g.tickT <= 0 && g.hit) {
        g.tickT = g.tick || 0.5;
        G.spatial.queryCircle(g.x, g.z, g.r, g.faction || 'hero', _hits);
        for (const t of _hits.slice()) CB.damage(t, { ...g.hit, isDot: false, noNumber: false });
      }
    }
  },

  /** Advance the fallback status store of one actor (timers, burn ticks). */
  tickStatus(a, dt) {
    const s = a._fbst;
    if (!s || real()?.status) return;
    for (const k in s) {
      const e = s[k];
      e.t -= dt;
      if ((k === 'burn' || k === 'poison') && e.dps) {
        e.acc = (e.acc || 0) + dt;
        if (e.acc >= 0.5) { e.acc -= 0.5; CB.damage(a, { amount: e.dps * 0.5 * (a.maxHp > 200 ? 1 : 1), element: k === 'burn' ? 'fire' : 'shadow', isDot: true, noNumber: true, source: e.source }); }
      }
      if (e.t <= 0) delete s[k];
    }
  },

  clear() {
    for (const e of fb.teles) if (e.vis) e.vis.remove();
    fb.teles.length = 0; fb.projs.length = 0;
    for (const g of fb.grounds) if (g.vis && g.vis.remove) g.vis.remove();
    fb.grounds.length = 0;
  },

  fallbackInfo() { return { teles: fb.teles.length, projs: fb.projs.length, grounds: fb.grounds.length, usingCombat: !!real() }; },
};
