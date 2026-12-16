// Monster AI (Brief #51, #59, #62; DESIGN §6). Behaviour profiles + shared steering, attacks and status reactions.
//   swarm     ghouls: flow field toward the player, then SLOT assignment on two rings around the target so packs
//             encircle instead of conga-lining; light swipes hit directly, lunges are telegraphed lines.
//   brute     knights: slow, committed telegraphed cone/circle smashes (facing locked at wind-up).
//   ranged    archers: keep 8–12 m, retreat when approached, need line of sight, thin arrow-line warning.
//   caster    imps (flyers): hover + strafe at 6–10 m, fireballs with impact circles, FLEE briefly when hit.
//   burrower  worms: burrow → untargetable dust trail → circle under the player → Emerge bite → bite → re-burrow.
//   exploder  bloaters: waddle in, Swell (1 s, big circle) → poison/gore explosion (also on death).
//   shield    wardens: always turn to face the target (slowly — flank them), braced Block, shield-bash cone.
//   minion    allies: follow the owner within 6 m, engage enemies within 10 m, teleport back beyond 25 m.
//   miniboss  Harrowgast / Silt Abbot / Slagjaw: weighted unique attack sets (sweeps, volleys, summons, charges).
// Status reactions (all profiles): freeze (anim paused), stun, stagger, fear (flee from the source), chill/slow
// (move + anim rate), knockback slide (manager.knockback). Mini-bosses ignore stun/freeze/fear/stagger.
import { G } from '../../core/G.js';
import { CB } from './combatBridge.js';
import { monsterSound } from './types.js';

/**
 * Revier: min/perAggro/elite ergeben den Radius (m), ein Treffer dehnt ihn für hitGrace Sekunden um hitMul;
 * der Heimweg läuft mit speed × Tempo und heilt regenPctPerSec % je Sekunde.
 */
export const LEASH = { min: 26, perAggro: 1.7, elite: 1.25, hitGrace: 3, hitMul: 1.35, speed: 1.35, regenPctPerSec: 18 };

const TAU = Math.PI * 2;
const _out = [];
const _flow = { x: 0, z: 0 };
const _slide = { x: 0, z: 0, blocked: false };
const KB_FRICTION = 26;

export function angleDelta(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
const yawTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
const dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
const rnd = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------------------------------------ animation
/** Switch clip with a cross-fade (no-op when already playing it unless opts.restart). */
export function play(m, clip, opts = {}) {
  const an = m.anim;
  if (an.clip === clip && !opts.restart) { if (opts.speed !== undefined) an.speed = opts.speed; return; }
  const fade = opts.fade ?? 0.15;
  if (fade > 0 && an.clip) { an.prev = an.clip; an.prevT = an.t; an.prevSpeed = an.speed; an.blend = fade; an.blendDur = fade; }
  else an.blend = 0;
  an.clip = clip;
  an.t = opts.t ?? 0;
  an.speed = opts.speed ?? 1;
}

export function advanceAnim(m, dt) {
  const an = m.anim;
  const k = m.animRate ?? 1;
  an.t += dt * an.speed * k;
  if (an.blend > 0) { an.prevT += dt * an.prevSpeed * k; an.blend -= dt; if (an.blend <= 0) { an.blend = 0; an.prev = null; } }
}

/** Locomotion clip by actual ground speed (play rate from the rig's speed_* extra, feet don't skate). */
function locomote(m, M) {
  const def = m.def;
  const sp = m.moveSpeed;
  const moving = m.moving ? sp > 0.15 : sp > 0.45; // hysteresis
  m.moving = moving;
  if (moving) {
    const rig = M.renderer.rig(m.rig);
    const ref = rig ? rig.speed(def.moveClip) : 0;
    const rate = ref > 0 ? Math.max(0.55, Math.min(2.3, sp / (ref * (m.scale || 1)))) : 1;
    play(m, def.moveClip, { speed: rate, fade: 0.18 });
  } else if (m.anim.clip === def.moveClip || !m.anim.clip || m.anim.clip === 'Hit' && m.anim.t * m.anim.speed > 0.4) {
    play(m, m.braced ? 'Block' : def.idleClip, { speed: 1, fade: 0.2 });
  }
}

// ------------------------------------------------------------------------------------------------ movement
function turnTo(m, yaw, dt, rate) {
  const d = angleDelta(m.rot, yaw);
  const step = (rate ?? m.def.turnRate) * dt * (m.animRate ?? 1);
  m.rot += Math.abs(d) <= step ? d : Math.sign(d) * step;
}

/** Soft separation from other bodies (G.spatial); heavier bodies push lighter ones; the player is solid. */
function separation(m, out) {
  out.x = 0; out.z = 0;
  const sp = G.spatial;
  if (!sp) return out;
  const R = m.radius + sp.maxRadius + 0.05;
  sp.queryCircle(m.pos.x, m.pos.z, R, null, _out);
  for (let i = 0; i < _out.length; i++) {
    const a = _out[i];
    if (a === m || a.untargetable) continue;
    let dx = m.pos.x - a.pos.x, dz = m.pos.z - a.pos.z;
    let d = Math.hypot(dx, dz);
    const minD = (m.radius + a.radius) * (a === G.player ? 1.0 : 0.92);
    if (d >= minD) continue;
    if (d < 1e-4) { const ang = (m.id * 2.399) % TAU; dx = Math.sin(ang); dz = Math.cos(ang); d = 1e-4; } else { dx /= d; dz /= d; }
    const w = a === G.player || a.kind === 'player' ? 1 : Math.min(1, (a.mass || 1) / ((a.mass || 1) + (m.mass || 1)) * 1.6);
    const push = (minD - d) * w;
    out.x += dx * push; out.z += dz * push;
  }
  return out;
}

const _sep = { x: 0, z: 0 };
/**
 * Steer toward (dirX, dirZ) at `speed` with acceleration, add separation, slide along walls, face movement.
 * speed 0 = decelerate in place (separation still applies).
 */
export function moveActor(m, dirX, dirZ, speed, dt, opts = {}) {
  const k = m.speedMul;
  const tx = dirX * speed * k, tz = dirZ * speed * k;
  const acc = Math.min(1, (opts.accel ?? 10) * dt);
  m.vel.x += (tx - m.vel.x) * acc;
  m.vel.z += (tz - m.vel.z) * acc;
  separation(m, _sep);
  const sepK = opts.sepK ?? 0.55;
  let dx = m.vel.x * dt + _sep.x * sepK, dz = m.vel.z * dt + _sep.z * sepK;
  const maxStep = Math.max(0.4, speed * k * dt * 2.5);
  const l = Math.hypot(dx, dz);
  if (l > maxStep) { dx *= maxStep / l; dz *= maxStep / l; }
  const ox = m.pos.x, oz = m.pos.z;
  if (G.nav && !m.def.flyer) {
    G.nav.slide(ox, oz, dx, dz, Math.min(m.radius, 0.6), _slide);
    m.pos.x = _slide.x; m.pos.z = _slide.z;
  } else if (G.nav) {
    // flyers still respect the playable area (no walls of the void), but ignore low clutter
    const nx = ox + dx, nz = oz + dz;
    if (G.nav.isWalkable(nx, nz)) { m.pos.x = nx; m.pos.z = nz; } else { G.nav.slide(ox, oz, dx, dz, 0.3, _slide); m.pos.x = _slide.x; m.pos.z = _slide.z; }
  } else { m.pos.x += dx; m.pos.z += dz; }

  // Boundary & entrance enforcement: never allow monsters to glitch into town gates or transitions
  if (G.world?.id === 'greyfields') {
    if (m.pos.z > 113.8 && m.pos.x > 16.0 && m.pos.x < 40.0) {
      m.pos.z = 113.8;
      if (m.vel) m.vel.z = Math.min(0, m.vel.z);
    }
  } else if (G.world?.current?.built?.entrances) {
    for (const en of G.world.current.built.entrances) {
      const dGate = Math.hypot(m.pos.x - en.x, m.pos.z - en.z);
      const minGateDist = (en.r || 2.0) + (m.radius || 0.6) + 0.6;
      if (dGate < minGateDist && dGate > 0.001) {
        m.pos.x = en.x + ((m.pos.x - en.x) / dGate) * minGateDist;
        m.pos.z = en.z + ((m.pos.z - en.z) / dGate) * minGateDist;
      }
    }
  }

  const moved = Math.hypot(m.pos.x - ox, m.pos.z - oz);
  m.moveSpeed = dt > 0 ? (moved / dt) * 0.35 + m.moveSpeed * 0.65 : m.moveSpeed;

  // Stuck detection & unstuck impulse for monsters against walls/concave corners
  if (speed > 0.25 && moved < speed * k * dt * 0.15) {
    m._stuckT = (m._stuckT || 0) + dt;
    if (m._stuckT > 0.4 && G.nav && !m.def?.flyer) {
      const g = G.nav.gradient(m.pos.x, m.pos.z, {});
      const tanX = -g.z, tanZ = g.x;
      const sign = (dirX * tanX + dirZ * tanZ) >= 0 ? 1 : -1;
      m.vel.x += tanX * sign * speed * 0.85;
      m.vel.z += tanZ * sign * speed * 0.85;
    }
    if (m._stuckT > 2.5) {
      m._stuckT = 0;
      m._path = null;
      m.vel.x = 0;
      m.vel.z = 0;
    }
  } else {
    m._stuckT = Math.max(0, (m._stuckT || 0) - dt * 2);
  }

  if (!opts.noFace && speed > 0.05 && Math.hypot(m.vel.x, m.vel.z) > 0.3) turnTo(m, Math.atan2(m.vel.x, m.vel.z), dt, opts.turnRate);
}

/** Flow-field direction toward the player, else waypoint pathing or straight toward (x, z). */
function pathDir(m, x, z, out, useFlow) {
  if (useFlow && G.nav && Math.hypot(m.pos.x - x, m.pos.z - z) < 34) {
    G.nav.flowDir(m.pos.x, m.pos.z, out);
    if (out.x || out.z) return out;
  }
  // If direct line is blocked by walls/props and monster is not a flyer, use waypoint pathing
  if (G.nav && !m.def?.flyer) {
    const directClear = G.nav.lineClear(m.pos.x, m.pos.z, x, z, (m.radius || 0.5) * 0.8);
    if (!directClear) {
      const now = performance.now();
      if (!m._path || !m._path.length || (now - (m._pathT || 0) > 1200) || Math.hypot((m._pathGoal?.x || 0) - x, (m._pathGoal?.z || 0) - z) > 2.0) {
        m._pathT = now;
        m._pathGoal = { x, z };
        m._path = G.nav.findPath(m.pos.x, m.pos.z, x, z, { radius: Math.min(m.radius || 0.5, 0.45), maxNodes: 800 });
      }
      if (m._path && m._path.length) {
        while (m._path.length > 1 && Math.hypot(m._path[0].x - m.pos.x, m._path[0].z - m.pos.z) < 0.6) {
          m._path.shift();
        }
        const wp = m._path[0];
        const wdx = wp.x - m.pos.x, wdz = wp.z - m.pos.z, wl = Math.hypot(wdx, wdz) || 1;
        out.x = wdx / wl; out.z = wdz / wl;
        return out;
      }
    } else {
      m._path = null;
    }
  }
  const dx = x - m.pos.x, dz = z - m.pos.z, l = Math.hypot(dx, dz) || 1;
  out.x = dx / l; out.z = dz / l;
  return out;
}

/** Walk toward a point (flow field when the point is the player). Returns the remaining distance. */
function goTo(m, x, z, speed, dt, opts = {}) {
  const d = Math.hypot(x - m.pos.x, z - m.pos.z);
  const target = m.target;
  const useFlow = target === G.player && Math.hypot(x - G.player.pos.x, z - G.player.pos.z) < 3;
  pathDir(m, x, z, _flow, useFlow && d > 2.5);
  const arrive = opts.arrive ?? 0.6;
  const sp = d < arrive ? speed * (d / arrive) : speed;
  moveActor(m, _flow.x, _flow.z, sp, dt, opts);
  return d;
}

// ------------------------------------------------------------------------------------------------ attacks
/**
 * Max centre distance at which a telegraphed attack centred on the monster ('self' cone / circle) actually covers the
 * target: a heavy swing must never start from outside its own marker (a warden bash used to start at 3.3 m against a
 * 2.5 m cone). null for other attacks.
 */
export function teleReach(m, a, t) {
  const tel = a.telegraph;
  if (!tel || tel.at !== 'self' || !(tel.r > 0) || (tel.shape !== 'cone' && tel.shape !== 'circle')) return null;
  return tel.r * (tel.shape === 'circle' ? 1 : (m.scale || 1)) * 0.92 + (t ? t.radius || 0 : 0) * 0.3;
}

function chooseAttack(m, d) {
  const atks = m.def.attacks;
  let total = 0;
  const ok = [];
  const t = m.target;
  for (const a of atks) {
    if (!a.weight) continue;
    if ((m.cd[a.id] || 0) > 0) continue;
    if (d > a.range + (t ? t.radius : 0) || d < (a.minRange || 0)) continue;
    const tr = teleReach(m, a, t);
    if (tr !== null && d + m.radius > tr) continue;
    // at most LUNGE_MAX swarm lunges telegraph at once: a wall of ghouls lunging together merged into one red slab
    if (a.kind === 'lunge' && m.rank === 'normal' && M_cur && !M_cur.tokenFree('lunge', LUNGE_MAX)) continue;
    if (a.kind === 'summon' && M_summonCount(m) >= (a.summon.max || 8)) continue;
    ok.push(a); total += a.weight;
  }
  if (!ok.length) return null;
  let r = Math.random() * total;
  for (const a of ok) { r -= a.weight; if (r <= 0) return a; }
  return ok[ok.length - 1];
}
let M_summonCount = () => 0;
let M_cur = null;
const LUNGE_MAX = 3;

/** Damage of an attack (monster damage × attack multiplier). */
function hitOf(m, atk, extra) {
  return {
    source: m, amount: m.dmg * (atk.dmg ?? 1), element: atk.element || 'physical', status: atk.status,
    knockback: atk.knockback, stagger: atk.stagger, skillId: 'mon_' + m.type + '_' + atk.id, scaled: true, ...extra,
  };
}

function shake(m, amount) {
  if (!amount || !G.cam || !G.player) return;
  const d = dist(m, G.player);
  if (d < 14) G.cam.shake(amount * Math.max(0.15, 1 - d / 14), 0.25);
}

function snd(m, action, vol) {
  if (!action) return;
  monsterSound(G, m.def, action, m.pos.x, m.pos.z, vol !== undefined ? { vol } : {});
}

/** Begin an attack: clip at the attack rate, telegraph synced to the rig's impact frame. */
export function startAttack(m, atk, M) {
  const rig = M.renderer.rig(m.rig);
  const rate = m.atkRate * (m.animRate ?? 1);
  const impact = (rig ? rig.impact(atk.clip) : 0.5) / Math.max(0.2, rate);
  const dur = (rig && rig.has(atk.clip) ? rig.dur(atk.clip) : impact * 2) / Math.max(0.2, rate);
  const t = m.target;
  m.state = 'attack';
  atkStat(m, atk).start++;
  m.attack = atk; m.attackT = 0; m.attackImpact = impact; m.attackDur = Math.max(dur, impact + 0.1); m.attackDone = false;
  m.attackHandle = null; m.attackVis = null;
  const yaw = t ? yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z) : m.rot;
  if (atk.kind !== 'swipe') m.rot = yaw; // heavy attacks commit to a direction (dodgeable)
  m.attackYaw = yaw;
  play(m, atk.clip, { speed: m.atkRate, fade: 0.08, restart: true });
  snd(m, atk.sound || 'attack');
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const tel = atk.telegraph;
  const sc = m.scale || 1;
  const hit = hitOf(m, atk);
  const big = m.rank === 'miniboss' || (atk.telegraph && (atk.telegraph.r || 0) >= 3.2);
  const resolve = (targets) => onTelegraphResolve(m, atk, targets, M);
  switch (atk.kind) {
    case 'tele': case 'bite': {
      let x = m.pos.x, z = m.pos.z;
      if (tel.at === 'reach') {
        const reach = (rig ? rig.reach(atk.clip) : 2) * sc + (m.def.rigOffsetZ || 0) * sc; x += dx * reach; z += dz * reach;
        // knock the hero away from the attacker, not from the circle's centre (a hero standing between the two was
        // thrown INTO Slagjaw by his own pound)
        hit.origin = { x: m.pos.x, z: m.pos.z };
      }
      else if (tel.at === 'target' && t) { x = t.pos.x; z = t.pos.z; }
      m.attackHandle = CB.telegraph({
        shape: tel.shape, x, z, r: (tel.r || 2) * (tel.shape === 'circle' ? 1 : sc), dir: yaw, angle: tel.angle, length: (tel.length || 4) * sc,
        width: (tel.width || 1.2) * sc, inner: tel.inner, delay: impact, faction: 'hero', targetFaction: 'hero', source: m, hit, onResolve: resolve,
      });
      if (!CB.combat) G.audio.play(big ? 'telegraph_warn_big' : 'telegraph_warn', { x, z });
      break;
    }
    case 'lunge': case 'charge': {
      const len = (tel.length || 3) * sc;
      const light = atk.kind === 'lunge' && m.rank === 'normal';
      if (light) M.token('lunge', LUNGE_MAX, impact + 0.25);
      m.attackHandle = CB.telegraph({
        shape: 'line', x: m.pos.x, z: m.pos.z, dir: yaw, length: len, width: (tel.width || 1) * sc, delay: impact,
        faction: 'hero', targetFaction: 'hero', source: m, hit, onResolve: resolve, color: light ? 0x9a2410 : undefined, faint: light,
        sound: light && !M.token('lungeSound', 2, impact) ? false : undefined,
      });
      if (!CB.combat) G.audio.play(atk.kind === 'charge' ? 'telegraph_warn_big' : 'telegraph_warn', { x: m.pos.x, z: m.pos.z });
      break;
    }
    case 'swell': {
      m.attackHandle = CB.telegraph({
        shape: 'circle', x: m.pos.x, z: m.pos.z, r: tel.r * sc, delay: impact, faction: 'hero', targetFaction: 'hero', source: m,
        hit, onResolve: resolve,
      });
      m.swellTele = m.attackHandle;   // kept past the impact frame: manager.kill() checks swellTele.resolving
      if (!CB.combat) G.audio.play('telegraph_warn_big', { x: m.pos.x, z: m.pos.z });
      break;
    }
    case 'projectile': {
      if (tel && t && (m.rank !== 'normal' || M.token('arrowLine', 5, impact))) {
        const d = Math.min(atk.projectile.range || 16, dist(m, t) + 1);
        const n = atk.projectile.count || 1, spread = atk.projectile.spread || 0;
        m.attackVis = [];
        for (let i = 0; i < n; i++) {
          const a = yaw + (n > 1 ? (i / (n - 1) - 0.5) * spread * 2 : 0);
          m.attackVis.push(G.fx.telegraph('line', { x: m.pos.x + Math.sin(a) * 0.6, z: m.pos.z + Math.cos(a) * 0.6, dir: a, length: d, width: tel.width || 0.25, delay: impact, color: 0x5a160a }));
        }
      }
      break;
    }
    case 'fireball': case 'spit': {
      if (t) {
        // lead the target a little; the circle fills until the projectile lands
        const lead = 0.35;
        const tx = t.pos.x + (t.vel ? t.vel.x * lead : 0), tz = t.pos.z + (t.vel ? t.vel.z * lead : 0);
        m.attackAim = { x: tx, z: tz };
        const flight = Math.hypot(tx - m.pos.x, tz - m.pos.z) / atk.projectile.speed;
        if (m.rank !== 'normal' || atk.kind === 'spit' || M.token('impactCircle', 4, impact + flight)) {
          m.attackVis = [G.fx.telegraph('circle', { x: tx, z: tz, r: tel.r, delay: impact + flight, color: atk.kind === 'spit' ? undefined : 0xb03a10 })];
        }
      }
      break;
    }
    default: break;
  }
}

/** Remove any pending telegraph / warning of the current attack and leave the attack state. */
/** Attack outcome counters per `type:attack` {start, hit, miss, cancel} (tuning / tests: G.monsters.atkStats). */
export const ATK_STATS = {};
const atkStat = (m, atk) => { const k = m.type + ':' + atk.id; return ATK_STATS[k] || (ATK_STATS[k] = { start: 0, hit: 0, miss: 0, cancel: 0 }); };

export function cancelAttack(m) {
  if (m.state === 'attack' && m.attack && !m.attackDone) atkStat(m, m.attack).cancel++;
  if (m.attackHandle) { m.attackHandle.cancel(); m.attackHandle = null; }
  if (m.attackVis) { for (const v of m.attackVis) v.remove(); m.attackVis = null; }
  if (m.state === 'attack') {
    if (m.attack && !m.attackDone) m.cd[m.attack.id] = Math.max(m.cd[m.attack.id] || 0, (m.attack.cooldown || 1) * 0.5);
    m.state = 'chase';
  }
  m.attack = null;
  m.dash = null;
}

function onTelegraphResolve(m, atk, targets, M) {
  if (!m.alive && atk.kind !== 'swell') return;
  if (atk.impactSound) snd(m, atk.impactSound);
  shake(m, atk.shake);
  const fx = G.fx;
  const ox = m.pos.x, oz = m.pos.z;
  if (atk.kind === 'tele' || atk.kind === 'bite' || atk.kind === 'charge' || atk.kind === 'lunge') {
    const tel = atk.telegraph;
    const yaw = m.attackYaw, dx = Math.sin(yaw), dz = Math.cos(yaw);
    if (tel.shape === 'circle') {
      const rig = M.renderer.rig(m.rig), sc = m.scale || 1;
      let x = ox, z = oz;
      if (tel.at === 'reach') { const reach = (rig ? rig.reach(atk.clip) : 2) * sc + (m.def.rigOffsetZ || 0) * sc; x += dx * reach; z += dz * reach; }
      else if (tel.at === 'target' && m.target) { x = m.target.pos.x; z = m.target.pos.z; }
      fx.burst('dust', x, 0.1, z, { count: 14, scale: 1.2 });
      if (atk.element === 'fire') fx.burst('fire', x, 0.2, z, { count: 18 });
      fx.ring(x, z, atk.element === 'fire' ? 0xff7a30 : 0xc8b8a0, tel.r * 1.1, 0.35, { thickness: 0.25 });
      fx.decal('crack', x, z, { size: tel.r * 1.4 });
      if (atk.ground) CB.ground({ x, z, r: atk.ground.r, dur: atk.ground.dur, faction: 'hero', tick: 0.5, visual: atk.ground.kind,
        hit: { source: m, amount: m.dmg * 0.15, element: atk.element, status: atk.status } });
      if (atk.aftershocks) aftershocks(m, atk, x, z, yaw);
    } else if (tel.shape === 'cone') {
      const r = tel.r * (m.scale || 1);
      for (let i = 0; i < 4; i++) {
        const a = yaw + (i / 3 - 0.5) * tel.angle * 0.8;
        fx.burst('dust', ox + Math.sin(a) * r * 0.7, 0.1, oz + Math.cos(a) * r * 0.7, { count: 6, scale: 0.9 });
      }
      if (fx.slash) fx.slash(ox, oz, yaw, { radius: r, arc: tel.angle, color: atk.element === 'fire' ? 0xff8040 : 0xd8d0c0, dur: 0.22 });
    } else if (tel.shape === 'line') {
      const len = (tel.length || 3) * (m.scale || 1);
      fx.trail('dust', ox, 0.1, oz, ox + dx * len, 0.1, oz + dz * len, { spacing: 0.9, count: 3 });
    } else if (tel.shape === 'ring') {
      fx.ring(ox, oz, 0x6affd0, tel.r * (m.scale || 1), 0.45, { thickness: 0.3, startRadius: tel.r * tel.inner });
      fx.burst('water', ox, 0.3, oz, { count: 30, speed: 1.5 });
    }
  } else if (atk.kind === 'swell') {
    M.explodeBloater(m, true);
  }
}

function aftershocks(m, atk, x, z, yaw) {
  const n = atk.aftershocks;
  for (let i = 0; i < n; i++) {
    const a = yaw + (i - (n - 1) / 2) * 0.9;
    const d = 3.4 + (i % 2) * 0.8;
    const ax = x + Math.sin(a) * d, az = z + Math.cos(a) * d;
    if (G.nav && !G.nav.isWalkable(ax, az)) continue;
    CB.telegraph({ shape: 'circle', x: ax, z: az, r: 1.7, dir: 0, delay: 0.45 + i * 0.12, faction: 'hero', targetFaction: 'hero', source: m,
      hit: hitOf(m, atk, { amount: m.dmg * 0.6, knockback: 1, stagger: 0 }),
      onResolve: () => { G.fx.burst('fire', ax, 0.2, az, { count: 14 }); G.fx.burst('dust', ax, 0.1, az, { count: 8 }); G.fx.decal('scorch', ax, az, { size: 2.2 }); } });
  }
}

/** Impact frame of attacks whose effect is not a telegraph (swipes, projectiles, summons, leaps). */
function attackImpact(m, atk, M) {
  const t = m.target;
  const yaw = m.attackYaw;
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  if (atk.impactSound && (atk.kind === 'swipe')) snd(m, atk.impactSound);
  switch (atk.kind) {
    case 'swipe': {
      if (atk.aoeR) {
        // golem slam: area at the reach point, hits the enemies of its faction
        const rig = M.renderer.rig(m.rig);
        const reach = (rig ? rig.reach(atk.clip) : 1.5) * (m.scale || 1);
        const x = m.pos.x + Math.sin(m.rot) * reach, z = m.pos.z + Math.cos(m.rot) * reach;
        const enemyFac = m.faction === 'hero' ? 'enemy' : 'hero';
        CB.aoe(x, z, atk.aoeR, enemyFac, hitOf(m, atk, { origin: { x: m.pos.x, z: m.pos.z } }));
        G.fx.burst('dust', x, 0.1, z, { count: 16, scale: 1.3 });
        G.fx.ring(x, z, 0x9affb0, atk.aoeR, 0.3, { thickness: 0.3 });
        if (m.def.taunt) M.taunt(m, 7);
        shake(m, atk.shake);
        break;
      }
      if (!t || !t.alive) break;
      const d = dist(m, t);
      const ang = Math.abs(angleDelta(m.rot, yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z)));
      if (d <= atk.range + t.radius + 0.45 && ang < 1.25 && !t.untargetable) {
        atkStat(m, atk).hit++;
        const res = CB.damage(t, hitOf(m, atk));
        if (res && res.amount > 0 && m.faction === 'enemy') G.fx.burst('blood', t.pos.x, 1.0, t.pos.z, { count: 5, scale: 0.6, dir: { x: dx, y: 0.3, z: dz } });
        if (res && res.amount > 0 && atk.element === 'fire') {
          G.fx.burst('ember', t.pos.x, 1.0, t.pos.z, { count: 6, speed: 1.2 });
          G.fx.burst('fire', t.pos.x, 1.0, t.pos.z, { count: 4, light: false });
        }
      } else atkStat(m, atk).miss++;
      break;
    }
    case 'lunge': m.dash = { dx, dz, left: atk.lunge || 1.5, speed: 11 }; break;
    case 'charge': {
      m.dash = { dx, dz, left: (atk.telegraph.length || 8) * (m.scale || 1) - 1, speed: 17, trail: true };
      break;
    }
    case 'projectile': {
      if (!t) break;
      const P = atk.projectile;
      const volleys = atk.volleys || 1;
      for (let v = 0; v < volleys; v++) {
        const fire = () => {
          if (!m.alive) return;
          const tgt = m.target || t;
          const aimYaw = v === 0 ? yaw : yawTo(m.pos.x, m.pos.z, tgt.pos.x, tgt.pos.z);
          const n = P.count || 1;
          for (let i = 0; i < n; i++) {
            const a = aimYaw + (n > 1 ? (i / (n - 1) - 0.5) * (P.spread || 0) * 2 : 0) + (v % 2 ? (P.spread || 0) / n : 0);
            const ddx = Math.sin(a), ddz = Math.cos(a);
            CB.projectile({
              owner: m, faction: m.faction, targetFaction: m.faction === 'hero' ? 'enemy' : 'hero',
              pos: { x: m.pos.x + ddx * 0.7, y: 1.35 * (m.scale || 1), z: m.pos.z + ddz * 0.7 }, dir: { x: ddx, z: ddz },
              speed: P.speed, range: P.range || 16, radius: P.radius || 0.3, pierce: false, homing: P.homing || 0, target: tgt,
              visual: P.visual, color: P.color, scale: P.scale, hit: hitOf(m, atk),   // color/scale: generic look hook (pass 3, bone mage bolts)
            });
          }
          if (P.visual === 'arrow') G.audio.play('mon_archer_arrow', { x: m.pos.x, z: m.pos.z, vol: 0.6 });
        };
        if (v === 0) fire(); else M.later(v * 0.45, fire);
      }
      break;
    }
    case 'fireball': case 'spit': {
      const aim = m.attackAim || (t ? { x: t.pos.x, z: t.pos.z } : null);
      if (!aim) break;
      const P = atk.projectile;
      const sx = m.pos.x + dx * 0.5, sz = m.pos.z + dz * 0.5;
      const ddx = aim.x - sx, ddz = aim.z - sz, l = Math.hypot(ddx, ddz) || 1;
      const hit = hitOf(m, atk);
      const lob = atk.kind === 'spit';
      CB.projectile({
        owner: m, faction: m.faction, targetFaction: 'hero', pos: { x: sx, y: (m.def.flyer ? 1.9 : 2.4) * (m.scale || 1), z: sz }, dir: { x: ddx / l, z: ddz / l },
        speed: P.speed, range: l, radius: P.radius, pierce: false, visual: P.visual, hit: null,
        targetPos: lob ? { x: aim.x, z: aim.z } : undefined, arc: lob ? 1.6 : 0,
        splash: { r: P.aoeR || 1.5, hit },
        onExpire: (p) => {
          const x = p.x, z = p.z;
          G.fx.burst('ember', x, 0.4, z, { count: 10 });
          G.fx.decal('scorch', x, z, { size: (P.aoeR || 1.5) * 1.6 });
          if (lob) { snd(m, 'pound', 0.5); G.fx.burst('fire', x, 0.3, z, { count: 16 }); }
          if (atk.ground) CB.ground({ x, z, r: atk.ground.r, dur: atk.ground.dur, faction: 'hero', tick: 0.5, visual: atk.ground.kind, source: m,
            hit: { source: m, amount: m.dmg * 0.18, element: atk.element, status: atk.status, scaled: true } });
        },
      });
      break;
    }
    case 'summon': {
      const S = atk.summon;
      const n = Math.min(S.n, (S.max || 8) - M.summonCount(m));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + Math.random() * 0.5;
        const r = (S.r || 3) * (0.6 + Math.random() * 0.5);
        const x = m.pos.x + Math.sin(a) * r, z = m.pos.z + Math.cos(a) * r;
        M.later(i * 0.12, () => {
          if (!m.alive) return;
          const s = M.spawn(S.type, x, z, { level: m.level, emerge: true, aggro: true, packId: m.packId, summoner: m, noLoot: true, xpMul: 0.3 });
          if (s) { G.fx.burst('dust', s.pos.x, 0.1, s.pos.z, { count: 16, scale: 1.2 }); G.fx.decal('crack', s.pos.x, s.pos.z, { size: 1.6 }); }
        });
      }
      shake(m, 0.15);
      break;
    }
    default: break;
  }
}

/** Advance the current attack: impact frame, recovery, end. */
function updateAttack(m, dt, M) {
  const atk = m.attack;
  if (!atk) { m.state = 'chase'; return; }
  m.attackT += dt * (m.animRate ?? 1);
  // light swipes keep tracking the target until just before the hit; heavy attacks stay committed
  if (atk.kind === 'swipe' && m.target && m.attackT < m.attackImpact - 0.12) turnTo(m, yawTo(m.pos.x, m.pos.z, m.target.pos.x, m.target.pos.z), dt);
  if (!m.attackDone && m.attackT >= m.attackImpact) {
    m.attackDone = true;
    m.attackHandle = null; // resolved by combat / fallback
    m.attackVis = null;
    attackImpact(m, atk, M);
  }
  if (m.dash) {
    const d = m.dash;
    let step = Math.min(d.left, d.speed * dt);
    // lunges / charges stop at body contact with the target instead of running through (Slagjaw's 1.3 m body used to end
    // its charge standing inside the hero)
    const tg = m.target;
    if (tg && tg.alive && !tg.untargetable) {
      const rx = tg.pos.x - m.pos.x, rz = tg.pos.z - m.pos.z;
      const along = rx * d.dx + rz * d.dz, lat = Math.abs(rx * d.dz - rz * d.dx);
      const contact = m.radius + (tg.radius || 0.45) + 0.05;
      if (along > 0 && lat < contact) {
        const free = Math.max(0, along - Math.sqrt(contact * contact - lat * lat));
        if (free <= step) { step = free; d.left = step; }
      }
    }
    d.left -= step;
    if (G.nav) { G.nav.slide(m.pos.x, m.pos.z, d.dx * step, d.dz * step, Math.min(0.6, m.radius), _slide); m.pos.x = _slide.x; m.pos.z = _slide.z; }
    if (d.trail && Math.random() < 0.6) G.fx.burst('dust', m.pos.x, 0.1, m.pos.z, { count: 3, scale: 1.2 });
    if (d.left <= 0.01 || _slide.blocked) m.dash = null;
  }
  m.moveSpeed *= 0.8;
  if (m.attackT >= m.attackDur) {
    m.cd[atk.id] = atk.cooldown * (m.cdMul || 1) * rnd(0.85, 1.15);
    m.globalCd = 0.25 + Math.random() * 0.3;
    m.state = 'chase';
    m.attack = null;
    m.dash = null;
    play(m, m.def.idleClip, { fade: 0.18 });
  }
}

// ------------------------------------------------------------------------------------------------ statuses
/** Read the status set into flags/multipliers for this frame (combat's StatusSet when present, else the fallback). */
function readStatus(m) {
  const S = m.st;
  const ss = m.status;
  if (ss && typeof ss.moveMul === 'number') {
    S.freeze = ss.frozen; S.stun = ss.stunned; S.stagger = ss.staggered; S.fear = ss.feared;
    S.fearFrom = ss.fearFrom;
    S.chill = ss.has('chill') ? Math.max(0.15, ss.chillPct / 100) : 0;
    S.slow = ss.has('slow') ? 0.3 : 0;
    S.burn = ss.burning; S.shock = ss.shocked; S.weaken = ss.weakened; S.poison = false;
    S.moveMul = ss.moveMul; S.atkMul = ss.atkMul;
  } else {
    S.freeze = CB.status.has(m, 'freeze');
    S.stun = CB.status.has(m, 'stun');
    S.stagger = CB.status.has(m, 'stagger');
    S.fear = CB.status.has(m, 'fear');
    const fear = S.fear ? CB.status.get(m, 'fear') : null;
    S.fearFrom = fear && fear.source && fear.source.pos ? fear.source.pos : null;
    const chill = CB.status.get(m, 'chill'), slow = CB.status.get(m, 'slow');
    S.chill = chill ? Math.min(0.8, ((chill.pct ?? 30) / 100)) : 0;
    S.slow = slow ? Math.min(0.8, ((slow.pct ?? 30) > 1 ? (slow.pct ?? 30) / 100 : slow.pct)) : 0;
    S.burn = CB.status.has(m, 'burn');
    S.poison = CB.status.has(m, 'poison');
    S.shock = CB.status.has(m, 'shock');
    S.weaken = CB.status.has(m, 'weaken');
    S.moveMul = (1 - S.chill * 0.6) * (1 - S.slow);
    S.atkMul = 1 - S.chill * 0.5;
  }
  if (m.def.ccImmune) { S.freeze = false; S.stun = false; S.fear = false; S.stagger = false; }
  const was = m.wasFrozen;
  m.wasFrozen = S.freeze;
  if (was && !S.freeze && !CB.combat) G.fx.burst('ice_shatter', m.pos.x, 1, m.pos.z, { count: 10, scale: 0.6, light: false });
  m.animRate = S.freeze ? 0 : Math.max(0.3, Math.min(S.moveMul, S.atkMul) * 0.5 + 0.5 * S.atkMul);
  m.speedMul = (m.hasteMul || 1) * S.moveMul;
}

// ------------------------------------------------------------------------------------------------ target & aggro
/** Nearest hero-faction target (player or ally) for an enemy, enemy for an ally. */
export function pickTarget(m, range) {
  if (m.faction === 'enemy') {
    const p = G.player;
    let best = null, pd = Infinity;
    if (p && p.alive && G.state !== 'dead') { const d = dist(m, p); if (d < range) { best = p; pd = d; } }
    if (m.taunter && m.taunter.alive && m.tauntT > 0) return m.taunter;
    G.spatial.queryCircle(m.pos.x, m.pos.z, Math.min(range, 12), 'hero', _out);
    let ally = null, ad = Infinity;
    for (const a of _out) { if (a === p || !a.alive) continue; const d = dist(m, a); if (d < ad) { ad = d; ally = a; } }
    // [pass 4, classes] the living draw the hunt: an enemy goes for the hero unless an ally blocks it (body contact) or is
    // much closer — the Gravecaller's skeletons intercept and flank instead of soaking every ghoul (first horde: the hero
    // took 0–9 damage while 8 skeletons held the whole horde). Without the hero (dead / out of range) the nearest ally.
    if (ally && (!best ? ad < range : (ad < ENEMY_PREF.contact || ad < pd * ENEMY_PREF.ratio))) best = ally;
    return best;
  }
  return null;
}
/** Enemy target preference (pass 4): an ally is picked over the hero within `contact` m or when nearer than ratio × hero distance. */
export const ENEMY_PREF = { contact: 2.4, ratio: 0.7 };

// ------------------------------------------------------------------------------------------------ view
/** Is a ground point inside the visible play area of the gameplay camera (true when there is no follow camera)? */
function viewOk(x, z) {
  const c = G.cam;
  if (!c || !c.onScreen || c.mode !== 'follow' || G.state !== 'playing') return true;
  return c.onScreen(x, z, 0.07);
}
/** A ranged attacker may shoot at `t` from here: always vs allies, vs the hero only from inside the visible area. */
function inView(m, t) { return t !== G.player || viewOk(m.pos.x, m.pos.z); }

// ------------------------------------------------------------------------------------------------ profiles
function chaseAndStrike(m, dt, M, opts = {}) {
  const t = m.target;
  const d = dist(m, t);
  const atk = m.globalCd <= 0 ? chooseAttack(m, d - m.radius) : null;
  if (atk && (opts.canAttack ?? true)) {
    const ang = Math.abs(angleDelta(m.rot, yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z)));
    if (ang < 0.6 || atk.kind !== 'swipe') { startAttack(m, atk, M); return; }
  }
  let reach = opts.stopAt ?? (m.def.attacks[0].range * 0.85 + t.radius + m.radius * 0.5);
  const tr0 = teleReach(m, m.def.attacks[0], t);
  if (tr0 !== null) reach = Math.min(reach, tr0 - 0.25);   // close enough that the main heavy attack can land
  if (d > reach) goTo(m, t.pos.x, t.pos.z, m.def.speed, dt, { arrive: 0.3 });
  else { moveActor(m, 0, 0, 0, dt, { noFace: true }); turnTo(m, yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z), dt); }
}

const PROFILES = {
  swarm(m, dt, M) {
    const t = m.target;
    const d = dist(m, t);
    const slot = m.slot;
    // attack when in range (slot holders and anyone already touching the target)
    const inner = slot && slot.ring === 0;
    if (m.globalCd <= 0 && (inner || d < 1.6 + t.radius)) {
      const atk = chooseAttack(m, d - m.radius);
      if (atk) {
        const ang = Math.abs(angleDelta(m.rot, yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z)));
        if (ang < 0.7 || atk.kind !== 'swipe') { startAttack(m, atk, M); return; }
      }
    }
    if (!slot || d > 7.5) {
      swarmApproach(m, t, d, slot, dt);
      return;
    }
    // orbit toward the assigned slot so the pack wraps around the target
    const R = slot.r;
    // outer-ring waiters are restless: they drift around their slot looking for a gap
    const sa = slot.ring === 1 ? slot.a + Math.sin(m.stateT * 0.8 + m.id * 1.3) * 0.2 : slot.a;
    const cur = yawTo(t.pos.x, t.pos.z, m.pos.x, m.pos.z);
    const del = angleDelta(cur, sa);
    let gx, gz;
    if (Math.abs(del) > 0.45 && d < R + 3) {
      const step = Math.sign(del) * Math.min(Math.abs(del), 0.7);
      const rr = Math.max(R, Math.min(d, R + 1.4));
      gx = t.pos.x + Math.sin(cur + step) * rr; gz = t.pos.z + Math.cos(cur + step) * rr;
    } else { gx = t.pos.x + Math.sin(sa) * R; gz = t.pos.z + Math.cos(sa) * R; }
    const dd = Math.hypot(gx - m.pos.x, gz - m.pos.z);
    const sp = m.def.speed * (slot.ring === 1 && dd < 1 ? 0.35 : 1);
    if (dd > 0.12) {
      const dx = (gx - m.pos.x) / dd, dz = (gz - m.pos.z) / dd;
      moveActor(m, dx, dz, dd < 0.5 ? sp * dd / 0.5 : sp, dt, { noFace: d < R + 0.8 });
    } else moveActor(m, 0, 0, 0, dt, { noFace: true });
    if (d < R + 1.0) turnTo(m, yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z), dt);
  },

  brute(m, dt, M) { chaseAndStrike(m, dt, M); },

  shield(m, dt, M) {
    const t = m.target;
    const d = dist(m, t);
    const yaw = yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z);
    turnTo(m, yaw, dt);
    const atk = m.globalCd <= 0 ? chooseAttack(m, d - m.radius) : null;
    if (atk && Math.abs(angleDelta(m.rot, yaw)) < 0.5) { m.braced = false; startAttack(m, atk, M); return; }
    let reach = m.def.attacks[0].range * 0.8 + t.radius + m.radius * 0.4;
    const tr0 = teleReach(m, m.def.attacks[0], t);
    if (tr0 !== null) reach = Math.min(reach, tr0 - 0.25);   // step in until the bash cone covers the target
    m.braced = d < 5.5;
    if (d > reach) {
      pathDir(m, t.pos.x, t.pos.z, _flow, t === G.player && d > 3);
      moveActor(m, _flow.x, _flow.z, m.def.speed * (m.braced ? 0.75 : 1), dt, { noFace: true });
    } else moveActor(m, 0, 0, 0, dt, { noFace: true });
  },

  ranged(m, dt, M) {
    const t = m.target;
    const d = dist(m, t);
    const [kmin, kmax] = m.def.keepDist;
    const los = !G.nav || G.nav.lineClear(m.pos.x, m.pos.z, t.pos.x, t.pos.z, 0.12);
    const yaw = yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z);
    // Brief #62 "ranged enemies keep distance" — but never from where the player cannot see or click them: against the
    // hero an archer only shoots from inside the visible play area and closes in (or slides along the screen edge) when
    // the kite distance would put it under the HUD / past the screen edge
    const vis = inView(m, t);
    if (d < kmin - 0.5 && m.retreatT < 2.5) {
      // backpedal away (sideways when blocked), keep facing roughly toward the target
      m.retreatT += dt;
      let ax = -(t.pos.x - m.pos.x) / (d || 1), az = -(t.pos.z - m.pos.z) / (d || 1);
      const side = m.id % 2 ? 1 : -1;
      ax += az * 0.35 * side; az -= ax * 0.35 * side;
      const l = Math.hypot(ax, az) || 1;
      ax /= l; az /= l;
      if (t === G.player && !viewOk(m.pos.x + ax * 1.2, m.pos.z + az * 1.2)) {
        // the retreat would leave the screen: slide sideways along the edge (whichever side stays in view) or hold
        const sx = -az * side, sz = ax * side;
        if (viewOk(m.pos.x + sx * 1.2, m.pos.z + sz * 1.2)) { ax = sx; az = sz; }
        else if (viewOk(m.pos.x - sx * 1.2, m.pos.z - sz * 1.2)) { ax = -sx; az = -sz; }
        else { ax = 0; az = 0; m.retreatT = 2.5; }
      }
      if (ax || az) { moveActor(m, ax, az, m.def.speed * 0.95, dt, { noFace: false }); return; }
    }
    if (d >= kmin) m.retreatT = Math.max(0, m.retreatT - dt * 2);
    if (d > kmax || !los || !vis) { goTo(m, t.pos.x, t.pos.z, m.def.speed, dt, { arrive: 0 }); return; }
    turnTo(m, yaw, dt);
    const atk = m.globalCd <= 0 ? chooseAttack(m, d) : null;
    if (atk && Math.abs(angleDelta(m.rot, yaw)) < 0.35) { startAttack(m, atk, M); return; }
    // drift sideways a little between shots so lines of archers do not stand still (never off the screen)
    m.strafeT -= dt;
    if (m.strafeT <= 0) { m.strafeT = rnd(1.5, 3.5); m.strafeDir = Math.random() < 0.5 ? -1 : 1; }
    let tx = Math.cos(yaw) * m.strafeDir, tz = -Math.sin(yaw) * m.strafeDir;
    if (t === G.player && !viewOk(m.pos.x + tx * 1.5, m.pos.z + tz * 1.5)) { m.strafeDir = -m.strafeDir; tx = -tx; tz = -tz; }
    moveActor(m, tx, tz, m.def.speed * 0.3, dt, { noFace: true });
  },

  caster(m, dt, M) {
    const t = m.target;
    const d = dist(m, t);
    const [kmin, kmax] = m.def.keepDist;
    const yaw = yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z);
    const vis = inView(m, t);
    const atk = m.globalCd <= 0 && vis ? chooseAttack(m, d) : null;
    if (atk && d >= kmin * 0.6) { turnTo(m, yaw, dt * 3); startAttack(m, atk, M); return; }
    // hover: tangential strafe + radial correction toward the preferred band (off screen: come closer)
    m.strafeT -= dt;
    if (m.strafeT <= 0) { m.strafeT = rnd(1.2, 2.6); m.strafeDir = Math.random() < 0.5 ? -1 : 1; }
    const want = vis ? (kmin + kmax) / 2 : 0;
    const radial = Math.max(-1, Math.min(1, (d - want) / 2.5));
    const ux = Math.sin(yaw), uz = Math.cos(yaw);
    let mx = ux * radial + Math.cos(yaw) * m.strafeDir * 0.8, mz = uz * radial - Math.sin(yaw) * m.strafeDir * 0.8;
    const l = Math.hypot(mx, mz) || 1;
    moveActor(m, mx / l, mz / l, m.def.speed * 0.7, dt, { noFace: true, accel: 4 });
    turnTo(m, yaw, dt);
  },

  exploder(m, dt, M) {
    const t = m.target;
    const d = dist(m, t);
    const atk = m.def.attacks[0];
    if (d - m.radius - t.radius < atk.range * 0.75) { startAttack(m, atk, M); return; }
    goTo(m, t.pos.x, t.pos.z, m.def.speed, dt, { arrive: 0 });
  },

  burrower(m, dt, M) { burrowerAI(m, dt, M); },

  miniboss(m, dt, M) {
    const t = m.target;
    const d = dist(m, t);
    if (!m.bossAggroed) {
      m.bossAggroed = true;
      snd(m, 'aggro');
      G.ui?.toast?.(`${m.def.name} awakens!`, 3);
      shake(m, 0.3);
    }
    chaseAndStrike(m, dt, M, { stopAt: 2.4 + t.radius });
  },

  minion(m, dt, M) { minionAI(m, dt, M); },
};

// ------------------------------------------------------------------------------------------------ swarm approach
/**
 * Swarm approach from afar: a pack must arrive as a WALL that wraps around the hero, not as a conga line down the
 * flow field's single steepest lane. Each body aims at a point beside the target — its encircle slot angle when it has
 * one, else a stable per-monster flank angle (±70° off the direct bearing) — that tightens as it closes in, so the
 * pack fans out into flanking arcs. Straight steering while the line to that point is clear; the flow field only
 * where walls are in the way. A small per-body speed spread keeps the front ragged instead of single-file.
 */
function swarmApproach(m, t, d, slot, dt) {
  const h1 = ((m.id * 2654435761) >>> 0) / 4294967296;
  const h2 = ((m.id * 2246822519 + 3266489917) >>> 0) / 4294967296;
  const bearing = yawTo(t.pos.x, t.pos.z, m.pos.x, m.pos.z);
  let off;
  if (slot) off = angleDelta(bearing, slot.a);
  else off = (h1 - 0.5) * 2.6 * Math.min(1, Math.max(0, (d - 3) / 9));
  // do not swing more than ~100° around in one go (bodies behind the hero still come the short way round)
  if (Math.abs(off) > 1.75) off = Math.sign(off) * 1.75;
  // aim point at ~0.6 × the distance: every body travels ~30° off the direct line, so the pack fans into a crescent
  // from far away (a capped radius only bent the paths in the last few metres)
  const R = Math.max(1.4, Math.min(d * 0.6, 24));
  const sp = m.def.speed * (0.96 + h2 * 0.08);
  // the steering choice (which flank is open) is refreshed ~4×/s per body: hundreds of swarmers must stay cheap.
  // Blocked flank → try the mirrored flank, a narrower one, then straight; only then the flow field (with a lateral
  // bias so even a forced lane is a stream, not single file)
  m._apT = (m._apT || 0) - dt;
  if (m._apT <= 0) {
    m._apT = 0.2 + h2 * 0.1;
    m._apK = null;
    if (d > 3) {
      for (const k of [1, -1, 0.45, 0]) {
        const a = bearing + off * k;
        if (!G.nav || G.nav.lineClear(m.pos.x, m.pos.z, t.pos.x + Math.sin(a) * R, t.pos.z + Math.cos(a) * R, Math.min(0.45, m.radius))) { m._apK = k; break; }
      }
    }
  }
  if (d > 3 && m._apK !== null && m._apK !== undefined) {
    const a = bearing + off * m._apK;
    const gx = t.pos.x + Math.sin(a) * R, gz = t.pos.z + Math.cos(a) * R;
    const dx = gx - m.pos.x, dz = gz - m.pos.z, l = Math.hypot(dx, dz) || 1;
    moveActor(m, dx / l, dz / l, sp, dt);
    return;
  }
  if (d > 3) {
    pathDir(m, t.pos.x, t.pos.z, _flow, true);
    const side = (h1 - 0.5) * 0.7;
    const fx = _flow.x - _flow.z * side, fz = _flow.z + _flow.x * side, l = Math.hypot(fx, fz) || 1;
    moveActor(m, fx / l, fz / l, sp, dt);
    return;
  }
  goTo(m, t.pos.x, t.pos.z, sp, dt, { arrive: 0 });
}

// ------------------------------------------------------------------------------------------------ burrower
function burrowerAI(m, dt, M) {
  const t = m.target;
  const B = m.burrow || (m.burrow = { phase: 'up', t: 0, bites: 0, outT: 0 });
  B.t += dt;
  const d = dist(m, t);
  const offZ = (m.def.rigOffsetZ || 0) * (m.scale || 1);
  switch (B.phase) {
    case 'up': {
      // surfaced: bite while the target is close, re-burrow when it gets away or after a while
      const yaw = yawTo(m.pos.x, m.pos.z, t.pos.x, t.pos.z);
      turnTo(m, yaw, dt);
      const bite = m.def.attacks.find((a) => a.kind === 'bite');
      if (d > bite.range + t.radius + 1.2) B.outT += dt; else B.outT = Math.max(0, B.outT - dt);
      if (B.bites >= 3 || B.outT > 1.4 || B.t > 9) { startBurrow(m, M); break; }
      if (m.globalCd <= 0 && (m.cd.bite || 0) <= 0 && d <= bite.range + t.radius + 0.4 && Math.abs(angleDelta(m.rot, yaw)) < 0.5) {
        B.bites++;
        startAttack(m, bite, M);
      }
      m.moveSpeed = 0;
      break;
    }
    case 'burrowing':
      if (B.t >= B.dur) { B.phase = 'under'; B.t = 0; m.untargetable = true; m.yOff = -8; B.loop = G.audio.loop?.('mon_burrower_tunnel_loop', { x: m.pos.x, z: m.pos.z, vol: 0.8 }); }
      break;
    case 'under': {
      // tunnel toward the target: dust trail, rumble; untargetable
      const gx = t.pos.x, gz = t.pos.z;
      const dd = Math.hypot(gx - m.pos.x, gz - m.pos.z);
      if (dd > 0.1) {
        const sp = m.def.speed * m.speedMul * dt;
        const k = Math.min(1, sp / dd);
        m.pos.x += (gx - m.pos.x) * k; m.pos.z += (gz - m.pos.z) * k;
      }
      // a visible furrow: dust plumes, flicked-up stones and cracks along the tunnel
      B.dust = (B.dust || 0) - dt;
      if (B.dust <= 0) { B.dust = 0.08; G.fx.burst('dust', m.pos.x, 0.05, m.pos.z, { count: 4, scale: 1.6, speed: 1.1 }); }
      B.rock = (B.rock || 0) - dt;
      if (B.rock <= 0) {
        B.rock = 0.28;
        G.fx.debris('stone', m.pos.x, 0.1, m.pos.z, { count: 2, strength: 2.6, size: 0.55 });
        G.fx.decal('crack', m.pos.x, m.pos.z, { size: 1.4, life: 3.5 });
      }
      if (B.loop && B.loop.setPos) B.loop.setPos(m.pos.x, m.pos.z);
      if ((dd < 2.2 && B.t > 1.2) || B.t > 6) beginEmerge(m, M, offZ);
      break;
    }
    case 'emerging': {
      // the circle is on the ground; the worm surfaces so its maw lands on the marked spot at the impact frame
      if (!B.clipStarted && B.t >= B.clipAt) {
        B.clipStarted = true;
        m.untargetable = false; m.yOff = 0;
        m.pos.x = B.ex; m.pos.z = B.ez; m.rot = B.eyaw;
        play(m, 'Emerge', { fade: 0, restart: true });
        snd(m, 'emerge');
        G.fx.burst('dust', B.tx, 0.1, B.tz, { count: 24, scale: 1.6 });
        if (B.loop) { B.loop.stop?.(0.2); B.loop = null; }
      }
      if (B.clipStarted && B.t >= B.clipAt + (M.renderer.rig(m.rig)?.dur('Emerge') || 1.4) - 0.05) { B.phase = 'up'; B.t = 0; B.bites = 0; B.outT = 0; m.state = 'chase'; play(m, 'Idle', { fade: 0.2 }); }
      break;
    }
    default: B.phase = 'up';
  }
}

function startBurrow(m, M) {
  const B = m.burrow;
  cancelAttack(m);
  B.phase = 'burrowing'; B.t = 0;
  const rig = M.renderer.rig(m.rig);
  B.dur = rig ? rig.dur('Burrow') : 1.3;
  play(m, 'Burrow', { fade: 0.12, restart: true });
  snd(m, 'burrow');
  G.fx.burst('dust', m.pos.x, 0.1, m.pos.z, { count: 18, scale: 1.4 });
}

function beginEmerge(m, M, offZ) {
  const B = m.burrow;
  const t = m.target;
  const rig = M.renderer.rig(m.rig);
  const emerge = m.def.attacks.find((a) => a.kind === 'emerge');
  const impact = rig ? rig.impact('Emerge') : 0.87;
  const reach = rig ? rig.reach('Emerge') : 2.66;
  const warn = 0.75;   // circle shows this long before the worm even starts to rise
  // approach direction: from where the tunnel came, root behind the target so the maw lands on it
  let ax = t.pos.x - m.pos.x, az = t.pos.z - m.pos.z;
  let al = Math.hypot(ax, az);
  if (al < 0.3) { const a = Math.random() * TAU; ax = Math.sin(a); az = Math.cos(a); al = 1; }
  ax /= al; az /= al;
  const tx = t.pos.x, tz = t.pos.z;
  const sc = m.scale || 1;
  let rx = tx - ax * reach * sc, rz = tz - az * reach * sc;
  // actor pos = root shifted forward by -offZ (body centre)
  let ex = rx - ax * offZ, ez = rz - az * offZ;
  if (G.nav && !G.nav.isWalkable(ex, ez, 0.5)) { const s = G.nav.nearestWalkable(ex, ez, 0.5, 6); if (s) { ex = s.x; ez = s.z; } }
  B.phase = 'emerging'; B.t = 0; B.clipAt = warn; B.clipStarted = false;
  B.ex = ex; B.ez = ez; B.eyaw = Math.atan2(tx - ex, tz - ez); B.tx = tx; B.tz = tz;
  m.state = 'attack-emerge';
  m.attackYaw = B.eyaw;
  const hit = hitOf(m, emerge);
  CB.telegraph({ shape: 'circle', x: tx, z: tz, r: emerge.telegraph.r, delay: warn + impact, faction: 'hero', targetFaction: 'hero', source: m, hit,
    onResolve: (targets) => {
      if (!m.alive) return;
      shake(m, emerge.shake);
      G.fx.burst('dust', tx, 0.1, tz, { count: 20, scale: 1.4 });
      G.fx.decal('crack', tx, tz, { size: 3 });
      if (emerge.ground) CB.ground({ x: tx, z: tz, r: emerge.ground.r, dur: emerge.ground.dur, faction: 'hero', tick: 0.5, visual: emerge.ground.kind, hit: { source: m, amount: m.dmg * 0.15, element: 'fire' } });
    } });
  if (!CB.combat) G.audio.play('telegraph_warn_big', { x: tx, z: tz });
}

// ------------------------------------------------------------------------------------------------ minions
/** Allies more than 25 m from their owner blink back beside it. Returns true when it teleported. */
function minionLeash(m) {
  const owner = m.owner && m.owner.alive !== false ? m.owner : G.player;
  if (!owner || dist(m, owner) <= 25) return false;
  const a = Math.random() * TAU;
  const spot = G.nav ? G.nav.nearestWalkable(owner.pos.x + Math.sin(a) * 2.5, owner.pos.z + Math.cos(a) * 2.5, m.radius, 5) : null;
  G.fx.burst('shadow', m.pos.x, 1, m.pos.z, { count: 14 });
  if (spot) { m.pos.x = spot.x; m.pos.z = spot.z; } else { m.pos.x = owner.pos.x; m.pos.z = owner.pos.z; }
  m.vel.set(0, 0, 0);
  G.fx.burst('shadow', m.pos.x, 1, m.pos.z, { count: 14 });
  m.target = null;
  return true;
}

function minionAI(m, dt, M) {
  const owner = m.owner && m.owner.alive !== false ? m.owner : G.player;
  if (!owner) return;
  minionLeash(m);
  const dOwner = dist(m, owner);
  m.thinkT -= dt;
  if (m.thinkT <= 0) {
    m.thinkT = 0.35 + Math.random() * 0.15;
    // engage enemies near the owner (10 m) or close to the minion itself
    let best = null, bestD = 1e9;
    G.spatial.queryCircle(owner.pos.x, owner.pos.z, 10, 'enemy', _out);
    for (const e of _out) { if (!e.alive || e.untargetable) continue; const d = dist(m, e); if (d < bestD) { bestD = d; best = e; } }
    if (!best) { const e = G.spatial.nearest(m.pos.x, m.pos.z, 5, 'enemy', (a) => a.alive && !a.untargetable); if (e) best = e; }
    if (m.target !== best) m.target = best;
  }
  const t = m.target;
  if (t && t.alive && !t.untargetable) {
    m.state = 'chase';
    chaseAndStrike(m, dt, M);
    return;
  }
  m.target = null;
  m.state = 'idle';
  // generic formation hook (pass 3, G.minions): m.followPt {x, z} = this minion's formation point, updated every frame
  // by its summoner's system — walk there when more than 0.8 m away; without it the stock follow below applies
  const fp = m.followPt;
  if (fp) {
    const dGoal = Math.hypot(fp.x - m.pos.x, fp.z - m.pos.z);
    // (pass 4 fix, classes) a slow minion (golem 3.4 m/s) far from its slot catches up at up to 1.2 × the hero's speed
    const far = dOwner > 6 || dGoal > 4;
    const sp = far ? Math.max(m.def.speed * 1.1, ((owner.stats && owner.stats.moveSpeed) || 5) * Math.min(1.2, 0.85 + dGoal / 16)) : m.def.speed * 0.85;
    if (dGoal > 0.8) goTo(m, fp.x, fp.z, sp, dt, { arrive: 0.9 });
    else moveActor(m, 0, 0, 0, dt);
    return;
  }
  // follow: a spot around the owner (stable per minion)
  if (dOwner > 3.2) {
    const a = owner.rot + Math.PI + ((m.id % 7) - 3) * 0.45;
    const fx = owner.pos.x + Math.sin(a) * 2.4, fz = owner.pos.z + Math.cos(a) * 2.4;
    const far = dOwner > 6;
    goTo(m, fx, fz, m.def.speed * (far ? 1.1 : 0.8), dt, { arrive: 0.8 });
  } else moveActor(m, 0, 0, 0, dt);
}

// ------------------------------------------------------------------------------------------------ idle / wander
function idleAI(m, dt) {
  if (m.def.ai === 'burrower') { m.moveSpeed = 0; turnTo(m, m.rot + Math.sin(m.stateT * 0.3 + m.id) * 0.5, dt, 0.3); return; } // rooted in its hole
  m.wanderT -= dt;
  if (m.wanderT <= 0) {
    m.wanderT = rnd(3, 8);
    if (Math.random() < 0.6 && m.home) {
      const a = Math.random() * TAU, r = Math.random() * 4.5;
      m.wanderTo = { x: m.home.x + Math.sin(a) * r, z: m.home.z + Math.cos(a) * r };
      if (G.nav && !G.nav.isWalkable(m.wanderTo.x, m.wanderTo.z, m.radius)) m.wanderTo = null;
    } else m.wanderTo = null;
  }
  if (m.wanderTo) {
    const d = Math.hypot(m.wanderTo.x - m.pos.x, m.wanderTo.z - m.pos.z);
    if (d < 0.4) { m.wanderTo = null; moveActor(m, 0, 0, 0, dt); }
    else { const dx = (m.wanderTo.x - m.pos.x) / d, dz = (m.wanderTo.z - m.pos.z) / d; moveActor(m, dx, dz, m.def.wander || 1, dt, { accel: 4 }); }
  } else if (Math.abs(m.vel.x) + Math.abs(m.vel.z) > 0.01 || m.crowded) moveActor(m, 0, 0, 0, dt);
  else m.moveSpeed *= 0.8;
}

// ------------------------------------------------------------------------------------------------ main entry
/**
 * Per-frame update of one live actor. `full` = near the player / visible: full movement + separation; far idle
 * actors only tick timers.
 */
export function updateMonster(m, dt, M, full) {
  M_summonCount = (mm) => M.summonCount(mm);
  M_cur = M;
  m.stateT += dt;
  if (m.globalCd > 0) m.globalCd -= dt;
  for (const k in m.cd) if (m.cd[k] > 0) m.cd[k] -= dt * (m.animRate ?? 1);
  if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt * 8.5);
  if (m._flashT > 0) m._flashT -= dt;
  if (m.flashT > 0) m.flashT -= dt;
  if (m.tauntT > 0) m.tauntT -= dt;
  if (m.fleeT > 0) m.fleeT -= dt;
  if (m.fleeCd > 0) m.fleeCd -= dt;
  CB.tickStatus(m, dt);
  readStatus(m);
  if (m.ttl > 0) { m.ttl -= dt; if (m.ttl <= 0) { M.kill(m, { style: 'dissolve', expired: true }); return; } }

  // spawn rise (allies' Rise clip / ghouls clawing out of the soil)
  if (m.state === 'rise') {
    m.riseT += dt;
    if (m.riseClip) { if (m.riseT >= m.riseDur) { m.state = m.aggro ? 'chase' : 'idle'; play(m, m.def.idleClip, { fade: 0.2 }); } }
    else {
      const k = Math.min(1, m.riseT / m.riseDur);
      m.yOff = -1.7 * (1 - k) * (1 - k);
      if (k >= 1) { m.yOff = 0; m.state = m.aggro ? 'chase' : 'idle'; }
    }
    advanceAnim(m, dt);
    return;
  }

  // knockback slide (friction) — overrides movement, keeps the stagger
  if (m.kb) {
    const kb = m.kb;
    const sp = Math.hypot(kb.vx, kb.vz);
    if (sp < 0.3 || dt <= 0) { if (dt > 0) m.kb = null; }
    else {
      const step = sp * dt;
      if (G.nav) { G.nav.slide(m.pos.x, m.pos.z, kb.vx * dt, kb.vz * dt, Math.min(0.6, m.radius), _slide); m.pos.x = _slide.x; m.pos.z = _slide.z; if (_slide.blocked) { kb.vx *= 0.3; kb.vz *= 0.3; } }
      else { m.pos.x += kb.vx * dt; m.pos.z += kb.vz * dt; }
      const k = Math.max(0, 1 - (KB_FRICTION * dt) / sp);
      kb.vx *= k; kb.vz *= k;
      if (Math.random() < 0.3 && step > 0.05) G.fx.burst('dust', m.pos.x, 0.05, m.pos.z, { count: 1, scale: 0.6, speed: 0.4, light: false });
    }
  }

  const S = m.st;
  if (S.freeze) {
    if (m.state === 'attack') cancelAttack(m);
    if (m.burrow && m.burrow.phase === 'emerging' && !m.burrow.clipStarted) { /* still underground: keep going */ }
    else { m.state = 'frozen'; m.moveSpeed = 0; advanceAnim(m, dt); return; }
  }
  if (S.stun) {
    if (m.state === 'attack') cancelAttack(m);
    if (m.state !== 'stunned') { m.state = 'stunned'; play(m, m.def.attacks && M.renderer.rig(m.rig)?.has('Hit') ? 'Hit' : m.def.idleClip, { fade: 0.06, restart: true }); }
    else if (m.anim.clip === 'Hit' && m.anim.t > 0.35) play(m, m.def.idleClip, { speed: 0.35, fade: 0.2 });
    if (!m.kb) moveActor(m, 0, 0, 0, dt);
    advanceAnim(m, dt);
    return;
  }
  if (m.state === 'stunned' || m.state === 'frozen') { m.state = m.aggro ? 'chase' : 'idle'; play(m, m.def.idleClip, { fade: 0.15 }); }
  if (S.stagger && m.staggerT <= 0) M.stagger(m, 0.2);
  if (m.staggerT > 0) {
    m.staggerT -= dt;
    if (!m.kb && full) moveActor(m, 0, 0, 0, dt, { noFace: true });
    advanceAnim(m, dt);
    if (m.staggerT <= 0 && m.anim.clip === 'Hit') play(m, m.def.idleClip, { fade: 0.15 });
    return;
  }
  if (m.kb) { advanceAnim(m, dt); return; }

  if (m.burrow && m.burrow.phase !== 'up' && m.aggro && m.target) { burrowerAI(m, dt, M); advanceAnim(m, dt); return; }
  if (m.faction === 'hero' && minionLeash(m)) cancelAttack(m);

  if (m.state === 'attack') { updateAttack(m, dt, M); advanceAnim(m, dt); return; }

  // fear / flee (casters flee briefly when hit)
  if ((S.fear || m.fleeT > 0) && m.faction === 'enemy') {
    const from = S.fear && S.fearFrom ? S.fearFrom : ((m.fleeFrom && m.fleeFrom.pos) || (G.player && G.player.pos));
    if (from) {
      let ax = m.pos.x - from.x, az = m.pos.z - from.z;
      const l = Math.hypot(ax, az) || 1;
      ax /= l; az /= l;
      // jitter so a feared crowd scatters instead of moving as a block
      const j = Math.sin(m.id * 1.7 + m.stateT * 2) * 0.4;
      moveActor(m, ax + az * j, az - ax * j, m.def.speed * (S.fear ? 1 : 1.25), dt);
      m.state = 'flee';
      locomote(m, M); advanceAnim(m, dt);
      return;
    }
  }

  if (m.faction === 'hero') { minionAI(m, dt, M); locomote(m, M); advanceAnim(m, dt); return; }

  // Heimweg nach abgebrochener Verfolgung: zügig ins Revier, dabei erholen, dann wieder normal leben
  if (m.homing && !m.aggro) {
    const d = m.home ? Math.hypot(m.home.x - m.pos.x, m.home.z - m.pos.z) : 0;
    if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * LEASH.regenPctPerSec / 100 * dt);
    m.homeT = (m.homeT || 0) + dt;
    if (d < 2 || m.homeT > 25) { m.homing = false; m.homeT = 0; m.wanderTo = null; }
    else {
      goTo(m, m.home.x, m.home.z, m.def.speed * LEASH.speed, dt, { arrive: 1 });
      m.state = 'chase';
      locomote(m, M); advanceAnim(m, dt);
      return;
    }
  }

  if (!m.aggro) {
    if (full) idleAI(m, dt); else m.moveSpeed = 0;
    m.state = 'idle';
    locomote(m, M); advanceAnim(m, dt);
    return;
  }

  // Reviergrenze: ist der Gegner zu weit von daheim und der Held auch nicht mehr dort, bricht er ab
  if (m.leashR > 0 && m.home && m.state !== 'attack' && !m._crisisEvent && !(m.tauntT > 0)) {
    const limit = m.leashR * (G.time.now - m.hitAt < LEASH.hitGrace ? LEASH.hitMul : 1);
    const hx = m.pos.x - m.home.x, hz = m.pos.z - m.home.z;
    if (hx * hx + hz * hz > limit * limit) {
      const p = G.player;
      if (!p || Math.hypot(p.pos.x - m.home.x, p.pos.z - m.home.z) > limit * 0.9) { m.homeT = 0; M.returnHome(m); return; }
    }
  }

  // aggro: (re)acquire a target
  m.thinkT -= dt;
  if (m.thinkT <= 0 || !m.target || !m.target.alive) {
    m.thinkT = 0.4 + Math.random() * 0.25;
    const tgt = pickTarget(m, Math.max(m.def.aggroRange * 2.2, 30));
    if (!tgt) {
      m.lostT = (m.lostT || 0) + 0.5;
      if (m.lostT > 3 || G.state === 'dead') { M.deaggro(m); }
    } else { m.lostT = 0; m.target = tgt; }
  }
  const t = m.target;
  if (!t || !t.alive || G.state === 'dead' && t === G.player) {
    m.state = 'idle';
    if (m.home) { const d = goTo(m, m.home.x, m.home.z, (m.def.wander || 1) * 1.5, dt, { arrive: 1 }); if (d < 1.2) M.deaggro(m); }
    locomote(m, M); advanceAnim(m, dt);
    return;
  }
  m.state = 'chase';
  const prof = PROFILES[m.ai || m.def.ai] || PROFILES.brute;
  prof(m, dt, M);
  if (m.state !== 'attack' && !(m.burrow && m.burrow.phase !== 'up')) locomote(m, M);
  advanceAnim(m, dt);
}

/** Slot assignment on two rings around a target (called by the manager ~5×/s per target). */
export function assignSlots(target, attackers, prevMap) {
  const R1 = target.radius + 0.4 + 0.42;
  const n1 = Math.max(4, Math.floor((TAU * R1) / 0.92));
  const R2 = R1 + 1.35;
  const n2 = Math.max(6, Math.floor((TAU * R2) / 0.95));
  const taken1 = new Uint8Array(n1), taken2 = new Uint8Array(n2);
  attackers.sort((a, b) => a._sd - b._sd);
  const base = (target.rot || 0);
  for (const m of attackers) {
    const cur = yawTo(target.pos.x, target.pos.z, m.pos.x, m.pos.z);
    let best = -1, bestCost = 1e9, ring = 0;
    const prev = prevMap.get(m);
    for (let r = 0; r < 2 && best < 0; r++) {
      const n = r === 0 ? n1 : n2, taken = r === 0 ? taken1 : taken2;
      for (let i = 0; i < n; i++) {
        if (taken[i]) continue;
        const a = base + (i / n) * TAU + (r ? Math.PI / n : 0);
        let cost = Math.abs(angleDelta(cur, a));
        if (prev && prev.ring === r && prev.i === i) cost -= 0.35; // keep the old slot (no jitter)
        if (cost < bestCost) { bestCost = cost; best = i; ring = r; }
      }
      if (best >= 0) { (ring === 0 ? taken1 : taken2)[best] = 1; }
    }
    if (best < 0) { m.slot = null; continue; }
    const n = ring === 0 ? n1 : n2;
    const slot = m.slot || (m.slot = { ring: 0, i: 0, a: 0, r: 0 });
    // per-monster jitter keeps the ring organic (a crowd, not a parade formation)
    const h1 = ((m.id * 2654435761) >>> 0) / 4294967296, h2 = ((m.id * 40503 + 12345) % 1000) / 1000;
    slot.ring = ring; slot.i = best;
    slot.a = base + (best / n) * TAU + (ring ? Math.PI / n : 0) + (h1 - 0.5) * (ring ? 0.32 : 0.18);
    slot.r = (ring === 0 ? R1 : R2) + (h2 - 0.5) * (ring ? 0.7 : 0.16);
    prevMap.set(m, { ring, i: best });
  }
}
