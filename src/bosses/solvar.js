// Solvar, der Schwellenrichter (Stille Station / world/areas/ashthrone.js, Savegame-ID 'varkhul').
// Oberster Kristallschmied Uldruns, der nach dem Großen Bruch gemeinsam mit Hesmet Stillwasser
// die Stille Station versiegelte und sich selbst in das Stationsherz binden ließ.
// Leib: solvarBody.js (3 Astrolabium-Siegelringe, schwebendes Kristallherz, 4,9 m Siegelklinge, 6 Richtsplitter).
//
//   P1 100–66 %  Siegel-Gold:       Siegelhieb, Richtsplitter-Salve, Richtspruch von oben, Schwellenstoß
//   Übergang 1   66 %               Bodenbruch (arena.hooks.breakFloor(1)) – Ringe wechseln auf Glut-Bernstein
//   P2  66–33 %  Glut-Bernstein:    + Kreisende Klingenringe, Resonanz-Welle, Siegel-Konstrukte
//   Übergang 2   33 %               Kristallleitungen überladen (arena.hooks.raiseLava(2)) – 3D-Gyroskop & Kristall-Cyan
//   P3    < 33 % Überladenes Cyan:  + Prismen-Strahl aus dem Brustherz, Siegel-Gitter, Letzter Richtspruch
import * as THREE from 'three';
import { G } from '../core/G.js';
import { BossActor } from './core.js';
import { SolvarBody, SEAL_GOLD, SEAL_EMBER, SEAL_CYAN, SHARD_COUNT } from './solvarBody.js';
import { waveRing, rain, pillarGrid, gaps, aimYaw, impactFx, rnd, TAU } from './moves.js';
import { groundY } from '../world/ground.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CLIPS = { Intro: 5.6, Roar: 2.6, Death: 4.8 };
const _a = V3();

const BURN = (b, k = 1) => ({ burn: { dps: b.dmg * 0.11 * k, dur: 3 } });
const PHASE_COL = (p) => (p >= 3 ? SEAL_CYAN : p === 2 ? SEAL_EMBER : SEAL_GOLD);
const PHASE_EL  = (p) => (p >= 3 ? 'lightning' : 'fire');

// ============================================================================
// SOLVAR ACTOR (eigener BossActor mit prozeduralem 3D-Leib & 6 Splittern)
// ============================================================================
export class SolvarActor extends BossActor {
  async _load() {
    let body = null;
    try { body = await SolvarBody.load(); } catch (e) { console.error('[solvar] Modell fehlt', e); }
    if (this.state === 'removed' || !body) { body?.dispose?.(); return; }

    this.body = body;
    this.group.add(body.group);
    G.scene.add(this.group);
    this.flashMats = body.mats
      .filter((m) => m.name !== 'SolvarCrystal')
      .map((m) => ({ m, base: new THREE.Color(0), baseI: 1 }));
    this.ex = { impact_Intro: 3.8, impact_Roar: 1.0, impact_Death: 2.2 };
    this.script = null;
    this.poseMode = null; // { kind, t, dur }
    this.shardOrbit = null; // { t, dur, r, hitCd }
    this.stridePhase = 0;
    this._lastX = this.pos.x;
    this._lastZ = this.pos.z;

    if (G.lights) {
      this.light = G.lights.add({
        x: this.pos.x, y: 4.2, z: this.pos.z,
        color: SEAL_GOLD, intensity: 0, distance: 20, priority: 5, flicker: 0.08,
      });
    }
    if (G.player) this.rot = this.angleTo(G.player.pos.x, G.player.pos.z);
    body.setPhase(1);
    body.place(this.pos.x, this.pos.z, this.rot);
    this.state = 'ready';
  }

  has(c) { return c in CLIPS; }
  clipDur(c) { return CLIPS[c] || 0; }
  loopClip() { /* Ruhehaltung steuert SolvarBody selbst */ }

  play(name, o = {}) {
    if (!CLIPS[name]) return 0;
    const sp = o.speed ?? 1;
    this.script = { name, t: 0, sp, dur: CLIPS[name] };
    if (name === 'Death' && this.body) {
      this.body.dead = true;
      this.releaseShards();
      this.body.applyCombatPose('kneel', 1);
    }
    return CLIPS[name] / sp;
  }

  setPose(kind, dur = 1.6) {
    this.poseMode = { kind, t: 0, dur: Math.max(0.2, dur) };
  }

  releaseShards() {
    this.shardOrbit = null;
    if (!this.body) return;
    for (const sh of this.body.shards) sh.busy = false;
  }

  update(dt, rdt) {
    super.update(dt, rdt);
    const B = this.body;
    if (!B || this.state === 'removed') return;

    this.group.position.set(0, groundY(this.pos.x, this.pos.z), 0);
    this.group.rotation.y = 0;
    if (!(dt > 0) || this.state === 'ready') return;

    // Schreit-Animation aus echter Bewegung ableiten
    const moved = Math.hypot(this.pos.x - this._lastX, this.pos.z - this._lastZ);
    this._lastX = this.pos.x;
    this._lastZ = this.pos.z;
    if (moved > 0.005) {
      this.stridePhase += moved * 1.4;
      B.pose.legStride = Math.sin(this.stridePhase) * 0.28;
    } else {
      B.pose.legStride *= Math.exp(-dt * 7);
    }

    B.pos.x = this.pos.x;
    B.pos.z = this.pos.z;
    B.yaw = this.rot;

    const p = G.player;
    if (p && !B.dead) B.look.set(p.pos.x, 2.2, p.pos.z);

    // Skript-Posen (Intro / Roar / Death) oder aktive Kampf-Pose
    if (this.script) {
      const s = this.script;
      s.t += dt * s.sp;
      const u = clamp(s.t / s.dur, 0, 1);
      if (s.name === 'Intro') {
        B.hoverLiftTo = 0.25 + Math.sin(u * Math.PI) * 0.7;
        B.ringSpeed = 0.6 + u * 1.2;
        B.applyCombatPose(u < 0.45 ? 'kneel' : u < 0.75 ? 'judgment' : 'idle', u);
        if (u > 0.45) B.kneelTo = 0;
      } else if (s.name === 'Roar') {
        B.ringSpeed = 2.6;
        B.applyCombatPose('roar', u);
      } else if (s.name === 'Death') {
        B.applyCombatPose('kneel', u);
      }
      if (s.t >= s.dur) {
        if (s.name !== 'Death') { B.ringSpeed = 1.0; B.kneelTo = 0; }
        this.script = null;
      }
    } else if (this.poseMode) {
      this.poseMode.t += dt * this.speedK;
      const u = clamp(this.poseMode.t / this.poseMode.dur, 0, 1);
      B.applyCombatPose(this.poseMode.kind, u);
      if (this.poseMode.t >= this.poseMode.dur) {
        this.poseMode = null;
        B.applyCombatPose('idle', 0);
      }
    } else if (!B.dead) {
      B.applyCombatPose('idle', 0);
    }

    // Kreisende Klingenringe (Phase 2/3)
    if (this.shardOrbit && !B.dead) {
      const o = this.shardOrbit;
      o.t += dt;
      o.hitCd -= dt;
      const col = PHASE_COL(this.phase);
      for (let i = 0; i < SHARD_COUNT; i++) {
        const sh = B.shards[i];
        sh.busy = true;
        sh.stiff = 12;
        const a = o.t * 3.1 + (i / SHARD_COUNT) * TAU;
        const x = this.pos.x + Math.sin(a) * o.r;
        const z = this.pos.z + Math.cos(a) * o.r;
        sh.aim(x, 1.55 + Math.sin(o.t * 5 + i) * 0.25, z, Math.cos(a), 0.1, -Math.sin(a));
      }
      if (o.hitCd <= 0 && p && p.alive && !p.rolling) {
        const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
        if (Math.abs(d - o.r) < 1.35) {
          o.hitCd = 0.55;
          G.combat?.damage(p, { source: this, ...this.hit(0.55, PHASE_EL(this.phase), { knockback: 2.5 }), origin: this.pos });
          G.fx?.burst('sparks', p.pos.x, 1.2, p.pos.z, { count: 10, color: col });
        }
      }
      if (o.t >= o.dur) this.releaseShards();
    }

    B.update(dt);

    if (this.light) {
      const s = this.light.src || this.light;
      s.x = this.pos.x;
      s.y = 3.8 + B.hoverLift;
      s.z = this.pos.z;
      s.color?.setHex?.(PHASE_COL(this.phase));
      s.intensity = this.state === 'dead' ? 2.5 : (this.state === 'intro' ? 6 : 12 + this.phase * 2.5);
    }
  }

  dispose() {
    this.releaseShards();
    if (this.body) { this.body.dispose(); this.body = null; }
    super.dispose();
  }
}

// ============================================================================
// SOLVARS BRANDNEUE KAMPF-ANGRIFFE
// ============================================================================

/** 1. Siegelhieb: weiter 150°-Schwung der 4,9 m Resonanz-Siegelklinge. */
function halberdSweep(b, speed = 1, after = null) {
  const dur = 1.65 / speed;
  const imp = 0.72 / speed;
  const yaw = aimYaw(b);
  const col = PHASE_COL(b.phase);
  const el = PHASE_EL(b.phase);
  b.setPose('sweep', dur);
  b.act(null, {
    dur,
    recover: after ? 0.08 : 0.65,
    update: (dt, t) => {
      if (t < imp * 0.7) b.turnTo(yaw, dt, 6.5);
      if (t >= imp * 0.85 && t <= imp * 1.35 && b.body && Math.random() < 0.65) {
        const tip = b.body.halberdTip(_a);
        G.fx?.burst('sparks', tip.x, tip.y, tip.z, { count: 3, color: col });
      }
    },
    events: [[imp, () => {
      b.sound('cleave');
      b.shake(0.28, 0.25);
      G.fx?.ring?.(b.pos.x, b.pos.z, col, 6.8, 0.28, { thickness: 0.16, intensity: 1.4 });
    }]],
    onEnd: () => { if (after && b.state === 'fight' && !b.pendingPhase) after(); },
  });
  b.tele({
    shape: 'cone', x: b.pos.x, z: b.pos.z, r: 7.4, dir: yaw, angle: 2.35,
    delay: b.ts(imp),
    hit: b.hit(1.22, el, { knockback: 3.6, status: BURN(b, 0.7) }),
    sound: 'telegraph_warn',
  });
}

/** 2. Richtsplitter-Salve: Solvars 6 schwebende Kristall-Klingen schießen gestaffelt auf den Helden! */
function shardVolley(b) {
  const dur = 2.35;
  const col = PHASE_COL(b.phase);
  const el = PHASE_EL(b.phase);
  const B = b.body;
  const p = G.player;
  b.setPose('volley', dur);

  const spots = [];
  for (let i = 0; i < SHARD_COUNT; i++) {
    const px = p ? p.pos.x + (i === 0 ? 0 : rnd(-3.4, 3.4)) : b.pos.x + rnd(-5, 5);
    const pz = p ? p.pos.z + (i === 0 ? 0 : rnd(-3.4, 3.4)) : b.pos.z + rnd(-5, 5);
    spots.push(b.clampArena(px, pz, 1.2));
  }

  const events = [[0.2, () => b.sound('meteor_call')]];
  spots.forEach((sp, i) => {
    const fireAt = 0.55 + i * 0.22;
    const hitDelay = 0.65;
    b.tele({
      shape: 'circle', x: sp.x, z: sp.z, r: 2.0,
      delay: b.ts(fireAt + hitDelay),
      hit: b.hit(0.75, el, { status: BURN(b, 0.5) }),
    });
    events.push([fireAt, () => {
      if (!B) return;
      const sh = B.shards[i];
      if (sh) {
        sh.busy = true;
        sh.stiff = 16;
        const dx = sp.x - sh.pos.x, dz = sp.z - sh.pos.z;
        sh.aim(sp.x, 0.4, sp.z, dx, -3.5, dz);
      }
      b.sound('cleave');
    }]);
    events.push([fireAt + hitDelay, () => {
      impactFx(sp.x, sp.z, { burst: 'sparks', decal: 'scorch', light: col, debrisKind: 'stone' });
    }]);
  });

  b.act(null, {
    dur,
    recover: 0.55,
    update: (dt) => { if (p) b.turnTo(aimYaw(b), dt, 4.5); },
    events,
    onEnd: () => b.releaseShards(),
  });
  if (b.action) b.action.onCancel = () => b.releaseShards();
}

/** 3. Richtspruch von oben: Hellebarde gen Himmel, Kristall-Säulen schlagen vom Gewölbe ein. */
function sealJudgment(b) {
  const dur = 2.0;
  const col = PHASE_COL(b.phase);
  b.setPose('judgment', dur);
  b.act(null, {
    dur,
    recover: 0.55,
    events: [
      [0.2, () => b.sound('meteor_call')],
      [0.95, () => {
        b.shake(0.32, 0.4);
        G.fx?.lightFlash?.(b.pos.x, 5, b.pos.z, col, 28, 16, 0.45);
      }],
    ],
  });
  rain(b, {
    n: b.phase >= 3 ? 7 : 5, r: 2.5, delay: b.ts(1.55), stagger: 0.2,
    mult: 0.98, element: PHASE_EL(b.phase), status: BURN(b),
    sound: 'boss_varkhul_meteor_impact',
    fall: 'fire', burst: 'sparks', decal: 'scorch', light: col, debrisKind: 'stone', maxR: 10.5,
  });
}

/** 4. Schwellenstoß: Schneller Gleitstoß auf den Helden + schwerer Boden-Rammstoß. */
function thresholdLunge(b) {
  const p = G.player;
  const tgt = p ? b.clampArena(p.pos.x, p.pos.z, 2.0) : { x: b.pos.x, z: b.pos.z };
  const startX = b.pos.x, startZ = b.pos.z;
  const dur = 1.95;
  const imp = 1.12;
  const col = PHASE_COL(b.phase);
  b.setPose('slam', dur);

  b.act(null, {
    dur,
    recover: 0.85,
    update: (dt, t) => {
      if (t < imp * 0.4) {
        b.turnTo(b.angleTo(tgt.x, tgt.z), dt, 7);
      } else if (t < imp) {
        const u = clamp((t - imp * 0.4) / (imp * 0.6), 0, 1);
        b.pos.x = startX + (tgt.x - startX) * u;
        b.pos.z = startZ + (tgt.z - startZ) * u;
      }
    },
    events: [
      [0.35, () => b.sound('leap')],
      [imp, () => {
        b.sound('land');
        b.shake(0.55, 0.4);
        impactFx(tgt.x, tgt.z, { burst: 'sparks', decal: 'scorch', light: col, debrisKind: 'stone' });
        G.fx?.shockwave?.(tgt.x, tgt.z, { radius: 4.5, color: col });
      }],
    ],
  });
  b.tele({
    shape: 'circle', x: tgt.x, z: tgt.z, r: 4.2, delay: b.ts(imp),
    hit: b.hit(1.35, PHASE_EL(b.phase), { knockback: 4.2, status: BURN(b) }),
    sound: 'telegraph_warn_big',
  });
}

/** 5. Resonanz-Welle (Phase 2/3): Stampfschlag sendet expandierende Siegelringe mit Ausweichlücken. */
function resonanceWave(b, speed = 1) {
  const dur = 1.55 / speed;
  const imp = 0.82 / speed;
  const col = PHASE_COL(b.phase);
  const el = PHASE_EL(b.phase);
  b.setPose('slam', dur);
  b.act(null, {
    dur,
    recover: 0.6,
    events: [[imp, () => {
      b.sound('flame_wave');
      b.shake(0.45, 0.35);
      const g = gaps(b.phase >= 3 ? 2 : 3, b.phase >= 3 ? 0.28 : 0.36);
      waveRing(b, b.pos.x, b.pos.z, {
        speed: 8.2, width: 1.25, color: col, gaps: g, mult: 0.88, element: el, status: BURN(b),
        start: b.radius, max: b.arena.r + 6,
      });
      if (b.phase >= 3) {
        b.after(0.85, () => waveRing(b, b.pos.x, b.pos.z, {
          speed: 8.2, width: 1.25, color: col, gaps: gaps(2, 0.32), mult: 0.88, element: el, status: BURN(b),
          start: b.radius, max: b.arena.r + 6,
        }));
      }
    }]],
  });
  b.tele({
    shape: 'circle', x: b.pos.x, z: b.pos.z, r: b.radius + 2.2, delay: b.ts(imp),
    hit: b.hit(0.95, el, { knockback: 3.5 }),
  });
}

/** 6. Kreisende Klingenringe (Phase 2/3): 6 Richtsplitter bilden einen tödlichen Orbit um Solvar. */
function orbitingShards(b) {
  const dur = 1.2;
  b.setPose('roar', dur);
  b.act(null, {
    dur,
    recover: 0.35,
    events: [[0.45, () => {
      b.sound('summon');
      b.shardOrbit = { t: 0, dur: 5.5, r: 4.4, hitCd: 0.4 };
    }]],
  });
}

/** 7. Prismen-Strahl (Phase 3): Gleißender Resonanz-Strahl direkt aus Solvars Brust-Kristallherz! */
function prismBeam(b) {
  const dur = 3.5;
  const startT = 1.05;
  const endT = 2.95;
  const yaw0 = aimYaw(b);
  const R = 13.5;
  const half = 0.22;
  let tickT = 0, fxT = 0, loop = null;
  b.setPose('beam', dur);

  b.act(null, {
    dur,
    recover: 0.85,
    update: (dt, t) => {
      if (t < startT * 0.8) { b.turnTo(yaw0 - 0.68, dt, 6); return; }
      if (t < startT || t > endT) return;
      const u = (t - startT) / Math.max(0.05, endT - startT);
      const a = yaw0 - 0.68 + 1.36 * u;
      b.rot = a;
      const dx = Math.sin(a), dz = Math.cos(a);
      fxT -= dt;
      if (fxT <= 0) {
        fxT = 0.06;
        const m = b.body ? b.body.heartWorld(_a) : b.pos;
        G.fx?.trail?.('lightning', m.x, m.y, m.z, m.x + dx * R * 0.92, 0.6, m.z + dz * R * 0.92, { spacing: 1.5 });
      }
      tickT -= dt;
      if (tickT <= 0) {
        tickT = 0.14;
        const p = G.player;
        if (p && p.alive && !p.rolling) {
          const px = p.pos.x - b.pos.x, pz = p.pos.z - b.pos.z, d = Math.hypot(px, pz);
          if (d < R && d > 0.2) {
            const ang = Math.acos(clamp((px * dx + pz * dz) / d, -1, 1));
            if (ang < half + 0.2 / Math.max(1, d)) {
              G.combat?.damage(p, { source: b, ...b.hit(0.36, 'lightning', { status: BURN(b, 0.5) }), origin: b.pos });
            }
          }
        }
      }
    },
    events: [
      [startT, () => { b.sound('breath_start'); loop = b.sound('breath_loop'); b.shake(0.3, 0.5); }],
      [endT, () => { loop?.stop?.(0.25); loop = null; }],
    ],
    onEnd: () => { loop?.stop?.(0.2); if (b.body) b.body.beamPower = 0; },
  });
  if (b.action) b.action.onCancel = () => { loop?.stop?.(0.2); if (b.body) b.body.beamPower = 0; };
  b.tele({
    shape: 'cone', x: b.pos.x, z: b.pos.z, r: R, dir: yaw0, angle: 1.36 + half * 2,
    delay: b.ts(startT), hit: null, sound: 'telegraph_warn_big',
  });
}

/** 8. Siegel-Gitter (Phase 3): Überladene Kristall-Eruptionen im Schachbrettmuster. */
function sealGrid(b) {
  const dur = 1.65;
  b.setPose('judgment', dur);
  b.act(null, { dur, recover: 0.45, events: [[0.3, () => b.sound('meteor_call')]] });
  pillarGrid(b, {
    step: 3.4, n: 2, waves: 2, delay: b.ts(1.1),
    mult: 0.78, element: 'lightning', status: BURN(b, 0.55), sound: 'boss_varkhul_pillar',
  });
}

/** 9. Siegel-Konstrukte rufen (Phase 2/3). */
function summonConstructs(b) {
  const dur = 1.6;
  b.setPose('judgment', dur);
  b.act(null, {
    dur,
    recover: 0.5,
    events: [[0.8, () => {
      b.sound('summon');
      b.summon('imp', b.phase >= 3 ? 3 : 2, { cap: 6, r: 5.5 });
      G.fx?.lightFlash?.(b.pos.x, 4, b.pos.z, PHASE_COL(b.phase), 20, 12, 0.35);
    }]],
  });
}

/** Fallback-Geysire, falls Arena keinen eigenen Geysir-Hook bereitstellt. */
function geysers(b) {
  const p = G.player;
  if (!p) return;
  const k = b.phase >= 3 ? 5 : 3;
  const spots = [];
  for (let i = 0; i < k; i++) {
    const a = Math.random() * TAU, r = i === 0 ? rnd(0, 2) : rnd(3, 8);
    spots.push(b.clampArena(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r, 1));
  }
  rain(b, {
    spots, r: 2.2, delay: 1.4, stagger: 0.25, mult: 0.85,
    element: PHASE_EL(b.phase), status: BURN(b), sound: 'boss_varkhul_geyser',
    burst: 'sparks', decal: 'scorch', column: PHASE_COL(b.phase), light: PHASE_COL(b.phase), debris: false,
  });
}

// ============================================================================
// EXPORT: SOLVAR BOSS DEFINITION (savegame id 'varkhul' for 100% save compatibility)
// ============================================================================
export const SOLVAR = {
  id: 'varkhul',
  rig: 'solvar',
  Actor: SolvarActor,
  sound: 'varkhul',
  hpMul: 1.35,
  dmgMul: 2.45,
  armorMul: 0.85,
  resist: { fire: 0.35, lightning: 0.35, shadow: 0.15, frost: -0.1 },
  phases: [0.66, 0.33],
  speed: 2.55,
  engage: 6.0,
  zoom: 29,
  radius: 1.75,
  height: 6.0,
  lightColor: SEAL_GOLD,
  lightIntensity: 11,
  attacks: () => [
    { id: 'sweep',    w: 3.2, max: 8.2, cd: 3.0, fn: (b) => halberdSweep(b, b.phase >= 3 ? 1.18 : 1) },
    { id: 'volley',   w: 2.7, cd: 7.5,  when: (b) => !b.shardOrbit, fn: shardVolley },
    { id: 'judgment', w: 2.3, cd: 9.5,  fn: sealJudgment },
    { id: 'lunge',    w: 2.5, min: 6.2, cd: 7.5, fn: thresholdLunge },
    { id: 'orbit',    w: 2.4, cd: 14,   phases: [2, 3], when: (b) => !b.shardOrbit, fn: orbitingShards },
    { id: 'wave',     w: 2.7, cd: 7.2,  phases: [2, 3], fn: (b) => resonanceWave(b, b.phase >= 3 ? 1.15 : 1) },
    { id: 'summon',   w: 1.5, cd: 20,   phases: [2, 3], when: (b) => [...b.summons].filter((m) => m.alive).length < 3, fn: summonConstructs },
    { id: 'beam',     w: 2.8, max: 12.5, cd: 10.5, phases: [3], fn: prismBeam },
    { id: 'grid',     w: 2.3, cd: 9.5,  phases: [3], fn: sealGrid },
    { id: 'verdict',  w: 2.9, max: 8.5, cd: 8.5,  phases: [3], fn: (b) => halberdSweep(b, 1.2, () => resonanceWave(b, 1.2)) },
  ],
  onStart(b) {
    b.geyserT = 9;
    b.body?.setPhase(1);
  },
  onPhase(b, n) {
    const H = b.arena.hooks || {};
    b.releaseShards();
    b.body?.setPhase(n);
    if (n === 2) {
      b.sound('floor_break');
      b.shake(0.75, 1.0);
      G.fx?.screenFlash?.('#ff8a34', 0.28, 0.7);
      if (H.breakFloor) H.breakFloor(1);
      b.after(1.4, () => geysers(b));
      b.geyserT = 10;
    } else if (n === 3) {
      b.sound('enrage');
      b.sound('lava_rise');
      b.shake(0.95, 1.3);
      b.speedK = 1.16;
      G.fx?.screenFlash?.('#4ef2f0', 0.34, 0.85);
      if (H.raiseLava) H.raiseLava(2);
      G.bosses?.darkness?.(true);
      b.stormLoop = b.sound('storm_loop');
      b.geyserT = 7.5;
    }
  },
  onUpdate(b, dt) {
    if (b.phase < 2 || b.state !== 'fight') return;
    b.geyserT -= dt;
    if (b.geyserT <= 0) {
      b.geyserT = b.phase >= 3 ? 7.5 : 11;
      geysers(b);
    }
  },
  onReset(b) {
    b.releaseShards();
    b.stormLoop?.stop?.(0.3);
    b.stormLoop = null;
    if (b.phase < 3) G.bosses?.darkness?.(false);
    b.body?.setPhase(b.phase);
  },
  onDeath(b) {
    b.releaseShards();
    b.stormLoop?.stop?.(1.5);
    b.stormLoop = null;
    G.bosses?.darkness?.(false);
    G.fx?.screenFlash?.('#ffe4a2', 0.42, 1.2);
    b.shake(0.7, 1.0);
    setTimeout(() => G.events.emit('game:ending', { id: 'varkhul', boss: b }), 12000);
  },
};
