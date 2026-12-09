// Mother of the Drowned (DESIGN §7, Brief #65): a huge drowned creature rising from the cistern (catacombs L3).
//   P1 100–65 %: tentacle line slams, Undertow (pulls the hero toward her maw — walk away / dodge), bile pools.
//   P2  65–30 %: Flood — telegraphed zones turn to deep water for 8 s (heavy slow + damage over time;
//               arena.hooks.flood(zones, on) draws it when the cistern provides it), drowned ghouls crawl out.
//   P3   < 30 %: submerges and emerges at new spots, rapid tentacle barrages, constant pull.
// She never walks (no Walk clip): she relocates by submerging. Her body base is below the water surface (y = 0); a dark
// water disc is drawn around her so she reads as rising from water in any arena.
import { G } from '../core/G.js';
import { WaterDisc } from './fxkit.js';
import { aimYaw, turning, rain, rnd, TAU } from './moves.js';

function tentacleSlam(b, speed = 1, after = null) {
  const clip = 'TentacleSlam';
  const yaw = aimYaw(b, 1);
  const i0 = b.impact(clip, 0), i1 = b.impact(clip, 1);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const toW = (x, z) => ({ x: b.pos.x + x * c + z * s, z: b.pos.z - x * s + z * c });
  // the two front tentacles slam from her sides and converge on the hero's spot (no safe pocket right in front of her)
  const p = G.player;
  const pd = p ? Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) : 8;
  const reach = Math.max(4.5, Math.min(11, pd));
  const lines = [0, 1].map((k) => {
    const sx = k === 0 ? 1.6 : -1.6;
    const o = toW(sx, 1.8), e = toW(k === 0 ? -0.35 : 0.35, reach);
    const dx = e.x - o.x, dz = e.z - o.z, L0 = Math.hypot(dx, dz) || 1;
    return { o, dir: { x: dx / L0, z: dz / L0 }, L: L0 + 2.5 };
  });
  b.act(clip, {
    speed, recover: after ? 0 : 0.7,
    update: turning(b, yaw, 0.3),
    events: [
      [i0, () => { b.sound('tentacle_slam'); b.shake(0.45, 0.3); splashLine(lines[0]); }],
      [i1, () => { b.sound('tentacle_slam'); b.shake(0.45, 0.3); splashLine(lines[1]); }],
    ],
    onEnd: () => { if (after && b.state === 'fight' && !b.pendingPhase) after(); },
  });
  lines.forEach((ln, k) => b.tele({ shape: 'line', x: ln.o.x, z: ln.o.z, dir: ln.dir, length: ln.L, width: 2.4, delay: b.ts(k ? i1 : i0, speed * b.speedK), hit: b.hit(1.15, 'physical', { knockback: 3, heavy: true }) }));
}

function splashLine(ln) {
  G.fx?.trail('water', ln.o.x, 0.3, ln.o.z, ln.o.x + ln.dir.x * ln.L, 0.3, ln.o.z + ln.dir.z * ln.L, { spacing: 0.9, count: 6 });
  G.fx?.decal('water', ln.o.x + ln.dir.x * ln.L * 0.7, ln.o.z + ln.dir.z * ln.L * 0.7, { size: 3, life: 6 });
}

function undertow(b) {
  const clip = 'Pull';
  const imp = b.impact(clip), end = b.ex.pull_end ?? 2.8;
  const yaw = aimYaw(b);
  const maw = b.hitPoint('Spit', 0, yaw);
  let loop = null, biteT = 0;
  b.act(clip, {
    speed: 1, recover: 0.8,
    update: (dt, t) => {
      if (t < 0.3) b.turnTo(yaw, dt, 6);
      if (t >= b.ts(imp) && t <= b.ts(end)) {
        b.pullPlayer(b.pos.x, b.pos.z, 3.4 + b.phase * 0.3, dt);
        const p = G.player;
        if (Math.random() < dt * 14) {
          const a = Math.random() * TAU, r = rnd(4, 12);
          G.fx?.trail('water', b.pos.x + Math.sin(a) * r, 0.2, b.pos.z + Math.cos(a) * r, b.pos.x + Math.sin(a) * 3, 0.4, b.pos.z + Math.cos(a) * 3, { spacing: 1.4 });
        }
        biteT -= dt;
        if (p && p.alive && biteT <= 0 && Math.hypot(p.pos.x - maw.x, p.pos.z - maw.z) < 3.2) {
          biteT = 0.45;
          G.combat?.damage(p, { source: b, ...b.hit(0.45, 'physical'), origin: { x: b.pos.x, z: b.pos.z } });
        }
      }
    },
    events: [[imp, () => { loop = b.sound('undertow_loop'); }], [end, () => { loop?.stop?.(0.4); loop = null; }]],
    onEnd: () => { loop?.stop?.(0.3); },
  });
  b.action.onCancel = () => { loop?.stop?.(0.2); };
  // the maw zone (where the pull drags you) + the pull radius ring
  b.tele({ shape: 'ring', x: b.pos.x, z: b.pos.z, r: 14, inner: 0.9, delay: b.ts(imp), hit: null, faint: true, sound: 'telegraph_warn_big' });   // thin edge = pull radius (no damage)
  b.tele({ shape: 'circle', x: maw.x, z: maw.z, r: 3.2, delay: b.ts(end), hit: b.hit(1.6, 'physical', { knockback: 3, heavy: true }) });
}

function spit(b) {
  const clip = 'Spit';
  const imp = b.impact(clip);
  const p = G.player;
  if (!p) return;
  const yaw = aimYaw(b, 2);
  const maw = b.hitPoint('Spit', 0, yaw);
  const n = b.phase >= 2 ? 4 : 3;
  const spots = [b.clampArena(p.pos.x, p.pos.z, 1)];   // never outside her cistern
  for (let i = 1; i < n; i++) { const a = Math.random() * TAU, r = rnd(2.5, 6); spots.push(b.clampArena(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, 1)); }
  b.act(clip, {
    speed: 1, recover: 0.6,
    update: turning(b, yaw, 0.3),
    events: [[imp, () => {
      b.sound('bile');
      for (const s of spots) G.fx?.trail('poison', maw.x, 3.5, maw.z, s.x, 0.3, s.z, { spacing: 0.8 });
    }]],
  });
  spots.forEach((s, i) => b.tele({
    shape: 'circle', x: s.x, z: s.z, r: 2.3, delay: b.ts(imp) + 0.45 + i * 0.08,
    hit: b.hit(0.6, 'shadow'),
    onResolve: () => {
      G.audio?.play('boss_mother_bile', { x: s.x, z: s.z });
      b.ground({ x: s.x, z: s.z, r: 2.3, dur: 7, visual: 'poison', tick: 0.5, hit: b.hit(0.12, 'shadow', { noNumber: false }), sound: false });
    },
  }));
}

function flood(b) {
  const A = b.arena;
  const n = 3;
  const zones = [];
  const a0 = Math.random() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * TAU / n + rnd(-0.3, 0.3);
    const r = A.r * rnd(0.35, 0.62);
    const s = b.clampArena(A.x + Math.sin(a) * r, A.z + Math.cos(a) * r, 3);
    zones.push({ x: s.x, z: s.z, r: Math.min(6, A.r * 0.32) });
  }
  // the hero's own spot always floods a little (no safe camping)
  const p = G.player;
  if (p && Math.hypot(p.pos.x - A.x, p.pos.z - A.z) < A.r) zones.push({ x: p.pos.x, z: p.pos.z, r: 3.6 });   // only inside the cistern
  b.sound('flood');
  b.act('Roar', { speed: 1.2, recover: 0.6, events: [[b.impact('Roar'), () => b.shake(0.5, 0.8)]] });
  zones.forEach((zn) => b.tele({ shape: 'circle', x: zn.x, z: zn.z, r: zn.r, delay: 2.0, hit: null, color: 0x2a8aa0 }));
  b.after(2.0, () => {
    if (b.state !== 'fight' && b.state !== 'transition') return;
    const hook = b.arena.hooks && b.arena.hooks.flood;
    let hooked = false;
    if (typeof hook === 'function') { try { hook(zones, true); hooked = true; } catch (e) { console.warn('[bosses] flood hook', e); } }
    for (const zn of zones) {
      // the cistern draws its own deep water (hook); elsewhere a water ground patch shows the zone
      if (!hooked) { try { G.fx?.groundPatch?.('water', zn.x, zn.z, zn.r, 8); } catch (e) { /* visual only */ } }
      G.fx?.burst('water', zn.x, 0.3, zn.z, { count: 20 });
    }
    b.floodLoop = G.audio?.play('world_flood_loop', { x: b.arena.x, z: b.arena.z });
    b.floodZones = zones; b.floodT = 8;
    b.floodOff = () => { if (hooked) { try { hook(zones, false); } catch (e) { /* ignore */ } } b.floodZones = null; b.floodLoop?.stop?.(0.5); b.floodLoop = null; b.floodOff = null; };
    // drowned ghouls crawl out of the flood
    const k = b.phase >= 3 ? 3 : 5;
    for (let i = 0; i < k; i++) { const zn = zones[i % zones.length]; b.summon('ghoulDrowned', 1, { x: zn.x, z: zn.z, r: zn.r * 0.5, cap: 12 }); }
    b.after(8, () => b.floodOff?.());
  });
}

function relocate(b) {
  // P3: submerge → move → emerge somewhere else (telegraphed eruption at the new spot)
  const sub = 'Submerge', em = 'Emerge';
  const p = G.player;
  const A = b.arena;
  let best = null;
  for (let k = 0; k < 10; k++) {
    const a = Math.random() * TAU, r = A.r * rnd(0.2, 0.6);
    const s = b.clampArena(A.x + Math.sin(a) * r, A.z + Math.cos(a) * r, b.radius + 1);
    const d = p ? Math.hypot(s.x - p.pos.x, s.z - p.pos.z) : 10;
    if (d > 6 && d < 14 && Math.hypot(s.x - b.pos.x, s.z - b.pos.z) > 5) { best = s; break; }
    if (!best) best = s;
  }
  const dur = b.clipDur(sub) || 2.6;
  b.act(sub, {
    speed: 1.2, recover: 0,
    events: [[b.impact(sub), () => { b.sound('submerge'); G.fx?.burst('water', b.pos.x, 0.5, b.pos.z, { count: 30 }); b.untargetable = true; }]],
    onEnd: () => {
      b.hidden = true; b.group.visible = false; G.spatial?.remove(b);
      b.pos.x = best.x; b.pos.z = best.z;
      if (p) b.faceNow(p.pos.x, p.pos.z);
      const emImp = b.impact(em);
      const warn = 1.1;
      b.tele({ shape: 'circle', x: best.x, z: best.z, r: b.radius + 2.2, delay: warn + emImp / 1.1, hit: b.hit(1.2, 'physical', { knockback: 5, heavy: true }), color: 0x2a8aa0 });
      b.act(null, {
        dur: warn, recover: 0,
        onEnd: () => {
          b.hidden = false; b.group.visible = true;
          b.act(em, {
            speed: 1.1, recover: 0.4,
            events: [[emImp, () => { b.untargetable = false; G.spatial?.add(b); b.sound('emerge'); b.shake(0.7, 0.5); G.fx?.burst('water', b.pos.x, 0.5, b.pos.z, { count: 40 }); G.fx?.shockwave?.(b.pos.x, b.pos.z, { radius: b.radius + 3, color: 0x7fd0c0 }); }]],
            onEnd: () => { if (b.phase >= 3 && b.state === 'fight') tentacleSlam(b, 1.35, () => tentacleSlam(b, 1.45)); },
          });
        },
      });
    },
  });
  void dur;
}

export const MOTHER = {
  id: 'motherDrowned', rig: 'motherDrowned', sound: 'mother',
  // journey (pass 5 lead): Gravecaller with LMB + skills killed her in 35 s → +40 % life, -9 % damage
  hpMul: 1.35, dmgMul: 4.0, armorMul: 0.5, resist: { frost: 0.3, shadow: 0.2, fire: -0.1 },
  phases: [0.65, 0.3], mobile: false, zoom: 27, introSound: 'rise',
  introSide: 6, introLift: 4.5,   // journey: the reveal shot swings right + higher so the cistern pillars (3.5 m stumps) drop out of frame
  lightColor: 0x62ff3e, lightIntensity: 6,
  attacks: () => [
    { id: 'slam', w: 3, max: 13, cd: 3.5, fn: (b) => tentacleSlam(b, 1) },
    { id: 'pull', w: 2, cd: 11, min: 5, fn: (b) => undertow(b), when: (b) => b.phase < 3 },
    { id: 'pullFar', w: 3, cd: 6, min: 15, fn: (b) => undertow(b), when: (b) => b.phase < 3 },
    { id: 'spit', w: 2.2, cd: 5, fn: (b) => spit(b) },
    { id: 'flood', w: 3, cd: 18, phases: [2, 3], when: (b) => !b.floodZones, fn: (b) => flood(b) },
    // final acceptance: every phase change opens with a flood (a short fight could roll past it entirely before)
    { id: 'floodOpen', w: 50, cd: 1, phases: [2, 3], when: (b) => b._floodDue && !b.floodZones, fn: (b) => { b._floodDue = false; b.cds.set('flood', b.fightT + 18); flood(b); } },
    { id: 'relocate', w: 2.6, cd: 9, phases: [3], fn: (b) => relocate(b) },
    { id: 'barrage', w: 2.4, max: 14, cd: 6, phases: [3], fn: (b) => tentacleSlam(b, 1.35, () => tentacleSlam(b, 1.5, () => tentacleSlam(b, 1.6))) },
  ],
  onStart(b) {
    if (typeof b.arena.hooks?.flood === 'function' || b.arena.waterY !== undefined) return;   // the cistern has its own water
    b.water = new WaterDisc(b.radius + 3.5);
    b.addEffect({ update: (dt) => b.water && b.water.update(dt, b.pos.x, b.pos.z), dispose: () => { b.water?.dispose(); b.water = null; } });
  },
  onUpdate(b, dt) {
    // flood water: heavy slow while the hero wades through a flooded zone
    const p = G.player;
    let inWater = false;
    if (p && b.floodZones) for (const z of b.floodZones) if (Math.hypot(p.pos.x - z.x, p.pos.z - z.z) < z.r) { inWater = true; break; }
    if (p) {
      if (inWater && !p.rolling) { p.speedMul = 0.45; p._bossSlow = true; if (Math.random() < dt * 6) G.fx?.burst('water', p.pos.x, 0.2, p.pos.z, { count: 3 }); }
      else if (p._bossSlow) { p.speedMul = 1; p._bossSlow = false; }
      // deep water: damage over time (frost) while wading in it
      b.floodTick = (b.floodTick || 0) - dt;
      if (inWater && p.alive && b.floodTick <= 0) { b.floodTick = 0.5; G.combat?.damage(p, { source: b, ...b.hit(0.14, 'frost'), isDot: true }); }
    }
    // P3: constant undertow toward her while she is above water
    if (b.phase >= 3 && !b.hidden && !b.untargetable) b.pullPlayer(b.pos.x, b.pos.z, 1.25, dt);
  },
  onPhase(b, n) {
    if (n === 2) { b._floodDue = true; b.summon('ghoulDrowned', 4, { cap: 12 }); }
    if (n === 3) { b.speedK = 1.15; b.cds.set('relocate', 0); b._floodDue = true; }
  },
  onReset(b) { b.floodOff?.(); b.floodZones = null; const p = G.player; if (p && p._bossSlow) { p.speedMul = 1; p._bossSlow = false; } if (b.hidden) { b.hidden = false; b.group.visible = true; b.untargetable = false; G.spatial?.add(b); b.loopClip('Idle'); } },
  onDeath(b) { const p = G.player; if (p && p._bossSlow) { p.speedMul = 1; p._bossSlow = false; } b.floodOff?.(); b.floodZones = null; },
  onDispose(b) { const p = G.player; if (p && p._bossSlow) { p.speedMul = 1; p._bossSlow = false; } b.floodOff?.(); },
};
