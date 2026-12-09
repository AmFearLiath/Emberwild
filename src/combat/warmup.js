// First-use warm-up of the kill pipeline (carry, pass 3). The first mass kill of a session used to cost ~6 ms more CPU
// than every later one (first Skyfall into 15 ghouls: skills 8.7 ms vs 2.8 ms), spread thinly over combat.damage /
// _kill / monsters.kill / _startDeath / particle emission / event listeners: cold JavaScript (first interpretation,
// lazy compilation, inline caches) — shaders were already compiled by G.fx.warmup / the monster renderer.
//
// warmCombat() runs the REAL paths once when the first area with a character in play is entered ('area:enter' fires while
// the loading screen is still up, so the ~30 ms it costs is hidden there), far from the hero / camera / listener, then
// puts everything back:
// a batch of monsters of every regular type is spawned at a far walkable spot with no other monster near it and killed
// through G.combat.aoe / damage with each death style (corpse fling, gib, explode, ash, shatter, embers, bloater burst).
// Side effects are neutralised: the monsters give no XP / loot (`noLoot`, xp 0; the kill payload carries `warmup: true`
// so loot / quests / audio skip it), audio is muted for the synchronous kill calls, no crit / heavy hit (no hit-stop or
// shake), the kill streak, combat counters, kill stats, Rage / life / combat timer are restored, the dying bodies,
// corpses, orbs, potions and gore patches at the spot are released ~1.5 s later. Verified by tools/test/qa2/c1_firstuse.mjs.
import { G } from '../core/G.js';

const ROUNDS = 4;              // several rounds push the hot paths through V8 tier-up (the 2nd round alone left ~2 ms)
const TYPES = ['knight', 'archer', 'imp', 'bloater', 'shieldbearer', 'burrower'];
const MUTED = Object.freeze({ id: null, playing: false, audible: false, stop() {}, setPos() {}, setVolume() {}, setPitch() {} });

/** A walkable spot ≥ 70 m from the hero with no live monster within 30 m (null if none). */
function farSpot() {
  const nav = G.nav, f = G.player ? G.player.pos : { x: 0, z: 0 };
  if (!nav) return null;
  let best = null, bestD = 0;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (const r of [140, 110, 85]) {
      const s = nav.nearestWalkable(f.x + Math.sin(a) * r, f.z + Math.cos(a) * r, 0.6, 10);
      if (!s) continue;
      const d = Math.hypot(s.x - f.x, s.z - f.z);
      if (d < 70 || d <= bestD) continue;
      let clear = true;
      for (const m of G.monsters.list) { if (m.alive && Math.hypot(m.pos.x - s.x, m.pos.z - s.z) < 30) { clear = false; break; } }
      if (clear) { best = s; bestD = d; break; }
    }
  }
  return best;
}

/** Hook: warm up on the first area entered with a character in play (under the loading screen). */
export function installWarmup() {
  let rigs = false;
  const ready = () => (G.monsters && G.monsters.ready ? G.monsters.ready : Promise.resolve());
  G.events.on('game:ready', () => ready().then(() => { rigs = true; }));
  Promise.resolve().then(() => ready()).then(() => { rigs = true; });
  const run = () => { try { warmCombat(); } catch (e) { console.warn('[combat] warm-up failed', e); } };
  G.events.on('area:enter', () => {
    if (!G.character || G._combatWarm) return;
    if (G.params && G.params.get('warmup') === '0') return;   // A/B measurements (tools/test/qa2/c1_firstuse.mjs)
    // every rig must be baked (debris kinds, death clips): normally done long before the first area, else right after it
    if (rigs) run(); else ready().then(() => { if (G.character && !G._combatWarm) run(); });
  });
}

/** Run the kill pipeline once on throw-away monsters (see the header). Safe to call more than once (no-op). */
export function warmCombat() {
  const M = G.monsters, C = G.combat, P = G.player;
  if (!M || !C || !P || !G.spatial || G._combatWarm) return false;
  const spot = farSpot();
  if (!spot) return false;
  G._combatWarm = true;
  const t0 = performance.now();
  const c = G.character;
  const snap = {
    hp: P.hp, res: P.resource, lastCombatT: P.lastCombatT, kills: c && c.stats ? c.stats.kills : 0,
    counters: { ...C.counters }, streakBest: G.killstreak ? G.killstreak.best : 0, alive: P.alive,
  };
  const A = G.audio;
  const aPlay = A && A.play, aMon = A && A.monster, aLoop = A && A.loop;
  const warmed = [];
  const level = Math.max(1, P.level || 1);
  const round = (r) => {
    const x = spot.x + r * 3, z = spot.z;
    const mk = (type, n, dx, dz) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const m = M.spawn(type, x + dx + (i % 4) * 0.9, z + dz + Math.floor(i / 4) * 0.9, { level, noLoot: true, rot: 0 });
        if (!m) continue;
        m._warm = true; m.xp = 0;
        out.push(m); warmed.push(m);
      }
      return out;
    };
    const ghoulsA = mk('ghoul', 10, 0, 0);
    const ghoulsB = mk('ghoul', 6, 0, 4);
    const ghoulsC = mk('ghoul', 4, 5, 0);
    const ghoulsD = mk('ghoul', 4, 5, 3);
    const others = TYPES.flatMap((t, i) => mk(t, 1, -5, i * 1.6));
    G.spatial.rebuild();
    // corpse fling + overkill gibs (Sunder-like cleave through combat.aoe, pooled numbers)
    C.aoe(x + 1.3, z + 0.4, 3.2, 'enemy', (t) => (ghoulsA.includes(t) ? { source: P, amount: t.maxHp * (1.1 + (ghoulsA.indexOf(t) % 3) * 0.6), element: 'physical', skillId: 'sunder', knockback: 0.35, crit: false, swingDir: 1 } : null), { numbers: 8 });
    // explosive skill (Skyfall-like): explode deaths, rig parts as debris, gore
    C.aoe(x + 1.3, z + 4.5, 2.6, 'enemy', (t) => (ghoulsB.includes(t) ? { source: P, amount: t.maxHp * 2, element: 'physical', skillId: 'skyfall', knockback: 2.9, stagger: 0.3, crit: false } : null));
    // fire → ash, frozen → shatter
    for (const m of ghoulsC) if (m.alive) C.damage(m, { source: P, amount: m.maxHp * 1.6, element: 'fire', crit: false, status: { burn: { dps: 1, dur: 1 } } });
    for (const m of ghoulsD) {
      if (!m.alive) continue;
      C.status.apply(m, { chill: { pct: 60, dur: 2 } }, P); C.status.apply(m, { freeze: { dur: 2 } }, P);
      C.damage(m, { source: P, amount: m.maxHp * 3, element: 'frost', crit: false });
    }
    // every other regular type (metal / bone / embers / bloater burst / shield / worm death paths)
    for (const m of others) if (m.alive) C.damage(m, { source: P, amount: m.maxHp * 1.5, element: 'physical', crit: false, unblockable: true, ignoreArmor: true });
    for (const m of warmed) if (m.alive) M.kill(m, { killer: P, element: 'physical' });
  };
  try {
    if (A) { A.play = () => MUTED; A.monster = () => MUTED; A.loop = () => MUTED; }
    for (let r = 0; r < ROUNDS; r++) round(r);
    // HUD kill-streak banner path (tier word, pop, end text) without ever painting it
    const hs = G.ui && G.ui.hud && G.ui.hud.streak;
    if (hs && hs.el) { hs.onKill({ count: 10 }); void hs.el.offsetWidth; hs.onKill({ count: 11 }); hs.onEnd({ count: 11, bonus: 1234 }); void hs.el.offsetWidth; hs.reset(); }
  } catch (e) {
    console.warn('[combat] warm-up skipped', e);
  } finally {
    if (A) { A.play = aPlay; A.monster = aMon; A.loop = aLoop; }
    // restore everything the throw-away kills touched
    P.hp = snap.hp; P.resource = snap.res; P.lastCombatT = snap.lastCombatT; P.alive = snap.alive;
    if (c && c.stats) c.stats.kills = snap.kills;
    Object.assign(C.counters, snap.counters);
    const K = G.killstreak;
    if (K) { K.count = 0; K.timer = 0; K.xpDuring = 0; K.best = snap.streakBest; }
    if (G.ui && G.ui.hud && G.ui.hud.streak) G.ui.hud.streak.reset();
    C.lastHit = null;
  }
  const ms = performance.now() - t0;
  // the bodies fling / crumble / sink at the far spot for a moment (warms the per-frame death paths), then go
  setTimeout(() => {
    for (const m of warmed) { if (m.def && m._warm && !m.alive && M.dying.includes(m)) M._free(m); m._warm = false; }
    const near = (o) => Math.hypot(o.x - spot.x, o.z - spot.z) < 25;
    for (const o of [...C.orbs.live]) if (near(o)) C.orbs._remove(o);
    for (const g of C.groundEffects.live || []) if (g && near(g) && g.remove) g.remove();
    const PD = G.potionDrops;
    if (PD && Array.isArray(PD.live) && PD._remove) for (const d of [...PD.live]) if (near(d)) PD._remove(d);
  }, 1500);
  G.combat.warmStats = { ms: +ms.toFixed(1), kills: warmed.length, spot: { x: Math.round(spot.x), z: Math.round(spot.z) } };
  return true;
}
