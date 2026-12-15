// Was die eigenen Tiere im Spiel können. Alle Zahlen kommen aus sheet.js.
//   Reittier   fängt einen Teil der Treffer ab (eigenes Leben), Ausweichen im Sattel wird zum Antritt: kostet Energie, trampelt
//              Gegner nieder und entfesselt die Mutationen. Ohne Leben bricht es zusammen und muss sich erholen.
//   Begleiter  steht als richtiger Mitstreiter auf dem Feld (angreifbar, eigenes Leben), kämpft je nach Verhalten und setzt mit
//              genug Energie eine Kraft ein; die Mutation bestimmt welche, ihr Grad wie stark.
import { G } from '../../core/G.js';
import { sheet, vitals, gradeOf, mixOf, GRADE_K, MUT_COLOR, READY_AT, petHit, rideFx } from './sheet.js';
import { lab } from './lab.js';

export const SPRINT = { cost: 30, dur: 2.4, mul: 1.4, tick: 0.3 };
export const POWER = { cost: 35, cd: 5 };
const MOOD = { hunt: 11, guard: 6, calm: 0 };
const HEEL = { near: [3.2, 2.2], loose: [6.5, 4.4] };
const hex = (m) => parseInt(MUT_COLOR[m].slice(1), 16);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Powers {
  constructor(mgr) { this.mgr = mgr; this.sprint = null; this._cool = 0; }

  _hook() {
    const C = G.combat;
    if (this.hooked || !C?.intakeHooks) return;
    this.hooked = true;
    C.intakeHooks.push((hit, amt, R) => this._intake(hit, amt, R));
    C.onKillHooks.push((m, hit, info) => this._killed(m, info));
    G.events.on('player:dodge', () => this._startSprint());
    G.events.on('actor:damaged', (e) => { const a = this.mgr.activePet; if (e.target && e.target === a?.actor) { a._hurtT = G.time.now; this._thorns(a, e.source); } });
  }

  // ================================================================== Reittier
  _startSprint() {
    const a = this.mgr.activeMount, c = a?.c, S = a?.stats();
    if (!a || !c.set.sprint) return;
    if (a.energy < SPRINT.cost) { G.events.emit('animal:tired', { animal: a }); return; }
    a.energy -= SPRINT.cost;
    this.sprint = { t: 0, tick: 0, dur: SPRINT.dur * (S.gear.longSprint ? 2 : 1), hit: new Map() };
    const P = G.player, x = P.pos.x, z = P.pos.z, C = G.combat;
    G.fx?.shockwave?.(x, z, { radius: 2.4, color: 0xd8b080, dur: 0.35 });
    G.audio?.play?.('skill_earthsplitter_impact', { x, z, vol: 0.35 });
    const sh = gradeOf(c, 'shadow'), cr = gradeOf(c, 'crystal');
    if (sh && C?.player) { C.player.protectedT = Math.max(C.player.protectedT, rideFx('shadow', sh)); G.fx?.burst?.('shadow', x, 1, z, { count: 14 }); }
    if (cr || mixOf(c)?.flag === 'shield') this._shield(S, cr || 2);
  }

  _shield(S, g) {
    const P = G.player, v = S.life * rideFx('crystal', g) / 100;
    if ((P.shield?.amount || 0) < v) G.combat.addShield(P, v, 5, { kind: 'crystal' });
    G.fx?.ring?.(P.pos.x, P.pos.z, hex('crystal'), 2, 0.5, { startRadius: 0.4, thickness: 0.3, intensity: 1.6 });
    G.fx?.burst?.('ice_shatter', P.pos.x, 1.1, P.pos.z, { count: 10, scale: 0.7 });
  }

  _updateMount(dt) {
    const P = G.player, a = this.mgr.activeMount;
    if (!P) return;
    if (!a) { P.mountMul = 1; P.mountAccel = 1; P.unstoppable = false; P.surefooted = false; this.sprint = null; return; }
    const S = a.stats(), c = a.c, s = this.sprint;
    P.mountMul = S.rideMul * (s ? SPRINT.mul : 1);
    P.mountAccel = 1 + (S.gear.handlingBonusPct || 0) / 50;
    P.unstoppable = !!S.gear.unstoppable;
    P.surefooted = !!S.gear.terrainSafe;
    if (dt <= 0) return;
    if (!s) a.energy = Math.min(S.energy, a.energy + S.regen * dt);
    if (S.gear.regenHp && P.hp < P.maxHp) G.combat?.heal(P, P.maxHp * S.gear.regenHp / 1000 * dt, { noNumber: true });
    vitals(c);
    if (a.creature && P.speed > 2) { a._rode = (a._rode || 0) + P.speed * dt; if (a._rode > 150) { a._rode = 0; lab.addBond(c, 1); } }
    if (!s) return;
    s.t += dt; s.tick -= dt;
    if (s.tick <= 0) { s.tick = SPRINT.tick; this._trample(a, S, s); }
    if (s.t >= s.dur) this.sprint = null;
  }

  _trample(a, S, s) {
    const P = G.player, C = G.combat, c = a.c, x = P.pos.x, z = P.pos.z;
    const fr = gradeOf(c, 'frost'), em = gradeOf(c, 'ember') || (S.gear.flameBurst ? 1 : 0), ti = gradeOf(c, 'titan');
    const status = {};
    if (fr) status.chill = { pct: rideFx('frost', fr), dur: 3 };
    if (em) status.burn = { dps: S.power * rideFx('ember', em) / 100, dur: 3 };
    if (ti || S.gear.trampleEffect) status.stun = { dur: rideFx('titan', ti) };
    const r = (a.actorR || 1) * 1.5 + 0.7 + ti * 0.18;
    C?.aoe(x, z, r, 'enemy', { source: a.source(), amount: S.power * 0.7, element: em ? 'fire' : fr ? 'frost' : gradeOf(c, 'shadow') ? 'shadow' : 'physical', knockback: 0.8 + ti * 0.35, stagger: 0.2, status, skillId: 'mount_trample' },
      { filter: (m) => { const n = s.hit.get(m) || 0; if (n >= 2) return false; s.hit.set(m, n + 1); return true; } });
    G.fx?.burst?.('dust', x, 0.1, z, { count: 5, scale: 0.9, speed: 1 });
    if (em) { G.fx?.burst?.('fire', x, 0.25, z, { count: 7, scale: 0.8, light: false }); if (mixOf(c)?.flag === 'magma' && s.t > 0.6) this._magma(x, z, S, 1.6); }
    if (fr) G.fx?.burst?.('frost', x, 0.3, z, { count: 6, scale: 0.7, light: false });
    if (ti) G.cam?.shake?.(0.06 + ti * 0.02, 0.18);
  }

  _magma(x, z, S, r) { G.combat?.groundEffects?.add({ x, z, r, dur: 3, tick: 0.5, faction: 'enemy', visual: 'lava', light: false, hit: { source: this.mgr.activePet?.actor || G.player, amount: S.power * 0.25, element: 'fire', isDot: true } }); }

  /** Treffer auf den Helden im Sattel: das Tier nimmt seinen Anteil auf sich. */
  _intake(hit, amt, R) {
    const a = this.mgr.activeMount;
    if (!a || hit.isDot || !(amt > 0)) return amt;
    const S = a.stats(), c = a.c, hp = vitals(c);
    if (S.gear.evadeBonusPct && Math.random() * 100 < S.gear.evadeBonusPct) { R.blocked = true; return 0; }
    this._thorns(a, hit.source);
    if (c.set.spare && hp < 0.2) return amt;
    const share = amt * S.guard / 100;
    c.hp = Math.max(0, hp - share * (1 - S.armor / 100) / S.life);
    a._hurtT = G.time.now;
    if (c.hp <= 0) G.combat.after(0.01, () => this._collapse(a));
    return amt - share;
  }

  _collapse(a) {
    if (this.mgr.activeMount !== a) return;
    this.mgr.dismount(true);
    a.state = 'down';
    a.play('Death', { loop: false, fade: 0.15 });
    G.ui?.toast?.(G.t('beasts.msg.collapsed', { name: a.name }), 4);
    G.combat.after(3.5, () => { if (this.mgr.activeMount !== a) { G.fx?.burst?.('dust', a.pos.x, 0.5, a.pos.z, { count: 12 }); this.mgr._dropSummonedMount(); } });
  }

  // ================================================================== Begleiter
  attach(a) {
    const S = a.stats(), P = G.player, self = this, r = a.actorR || 0.5;
    a.energy = S.energy * 0.6;
    const act = a.actor = {
      id: `pet_${a.id}`, kind: 'companion', faction: 'hero', type: 'pet', owner: P, name: a.name, displayName: a.name,
      pos: a.pos, vel: { x: 0, y: 0, z: 0 }, rot: a.rot, radius: r, height: a.actorH || 1, mass: 1, level: P.level, armor: 0, resist: {}, stats: null,
      hp: Math.max(1, vitals(a.c) * S.life), maxHp: S.life, alive: true, status: null, elite: null, untargetable: false, invulnerable: false, rank: 'normal', plateScale: 1,
      group: a.root, speed: 0, onKilled: () => self._down(a),
      applyKnockback: (dx, dz, m) => { const o = { x: a.pos.x, z: a.pos.z }; G.nav?.slide?.(a.pos.x, a.pos.z, dx * m * 0.5, dz * m * 0.5, 0.4, o); a.pos.x = o.x; a.pos.z = o.z; },
    };
    if (a.c.hp < READY_AT) this._down(a, true); else G.spatial.add(act);
    const np = G.ui?.nameplates;
    if (np && !np.extra.includes(act)) np.extra.push(act);
  }

  detach(a) {
    const act = a.actor;
    if (!act) return;
    a.actor = null;
    act.alive = false;
    G.spatial?.remove(act);
    const np = G.ui?.nameplates, i = np ? np.extra.indexOf(act) : -1;
    if (i >= 0) np.extra.splice(i, 1);
  }

  _down(a, quiet) {
    const act = a.actor;
    act.alive = false; act.hp = 0;
    if (!quiet) { a.c.hp = 0; a.c.hpAt = Date.now(); G.ui?.toast?.(G.t('beasts.msg.down', { name: a.name }), 3); }
    a.state = 'down';
    G.autoLoot?.releaseTarget?.('pet');
    G.spatial?.remove(act);
    a.play('Death', { loop: false, fade: 0.12 });
  }

  _rise(a) {
    const act = a.actor;
    act.alive = true; act.status = null;
    a.state = 'follow';
    G.spatial.add(act);
    a.play('Idle');
    G.fx?.burst?.('heal', a.pos.x, 0.6, a.pos.z, { count: 14 });
  }

  /** Leben, Energie und Werte des Begleiters fortschreiben. */
  _vital(a, dt) {
    const S = a.stats(), act = a.actor, c = a.c;
    act.rot = a.rot; act.level = G.player.level; act.height = a.actorH || 1;
    act.untargetable = c.set.mood === 'calm';
    for (const k of ['physical', 'fire', 'frost', 'lightning', 'shadow']) act.resist[k] = S.armor / 100;
    if (act.maxHp !== S.life) { act.hp *= S.life / act.maxHp; act.maxHp = S.life; }
    if (act.alive && G.time.now - (a._hurtT || -9) < 4) { c.hp = act.hp / act.maxHp; c.hpAt = Date.now(); } else { c.hp = Math.min(1, vitals(c) + 0.015 * dt); act.hp = act.alive ? Math.max(1, c.hp * act.maxHp) : 0; }
    a.energy = Math.min(S.energy, a.energy + S.regen * dt);
    if (a.state === 'down' && c.hp >= READY_AT) this._rise(a);
    return S;
  }

  /** Verhalten des Begleiters, ein Bild. */
  petAI(a, dt) {
    const P = G.player, p = P.pos, act = a.actor, c = a.c, set = c.set;
    if (!act) return;
    const S = this._vital(a, dt), d = dist(a.pos, p);
    if (d > 18 || (a._stuckT > 2.5 && d > 4)) {
      // zu weit zurück oder festgefahren: auf begehbarem Boden neben dem Helden auftauchen (nie in einer Wand)
      let x = p.x + Math.sin(P.rot + Math.PI) * 2, z = p.z + Math.cos(P.rot + Math.PI) * 2;
      if (G.nav?.isWalkable && !(G.nav.isWalkable(x, z, 0.45) && G.nav.lineClear(p.x, p.z, x, z, 0.2))) { x = p.x; z = p.z; }
      a.pos.x = x; a.pos.z = z; a._path = null; a._stuckT = 0;
      return;
    }
    if (a.state === 'down') return;
    a.powerCd = Math.max(0, (a.powerCd || 0) - dt);
    a.tauntCd = Math.max(0, (a.tauntCd || 0) - dt);
    const run = S.speed, weak = act.hp / act.maxHp < set.retreat / 100;
    if (act.status && act.status.canAct === false) { a.play('Idle'); return; }

    let foe = null, best = weak ? 0 : MOOD[set.mood] || 0;
    if (best && G.monsters?.list) for (const m of G.monsters.list) {
      if (!m.alive || m.faction !== 'enemy' || m.untargetable || !(m.aggro || (set.mood === 'hunt' && dist(m.pos, p) < 7))) continue;
      const q = Math.min(dist(m.pos, p), dist(m.pos, a.pos) + 1);
      if (q < best) { best = q; foe = m; }
    }
    const boss = G.bosses?.active || null;
    if (!foe && boss?.alive && !weak && set.mood !== 'calm' && dist(boss.pos, p) < 16) foe = boss;
    if (foe) {
      a._fightT = G.time.now;
      if (set.mood === 'guard' && a.tauntCd <= 0 && dist(a.pos, foe.pos) < 5) { a.tauntCd = 8; G.monsters.taunt?.(act, 6); G.fx?.ring?.(a.pos.x, a.pos.z, 0xffb050, 3.5, 0.45, { startRadius: 0.4, thickness: 0.3, intensity: 1.4 }); }
      const reach = act.radius + (foe.radius || 0.5) + 0.75, q = dist(a.pos, foe.pos);
      if (set.power && a.powerCd <= 0 && a.energy >= POWER.cost && q < 6) { this._power(a, S, foe); return; }
      if (q > reach) { a._moveTowards(foe.pos, run, 'Gallop', dt); return; }
      a.targetRot = Math.atan2(foe.pos.x - a.pos.x, foe.pos.z - a.pos.z);
      if (a.attackCd <= 0) this._bite(a, S, foe);
      return;
    }

    const loot = set.loot !== 'none' && G.autoLoot?.findTargetFor?.('pet', a.pos, S.lootRange, set.loot);
    if (loot) {
      if (dist(a.pos, loot) > 1.25) a._moveTowards({ x: loot.x, z: loot.z }, run, 'Gallop', dt);
      else { G.autoLoot.pickupTarget('pet', loot); a.play('Eating', { loop: false, fade: 0.15 }); }
      return;
    }
    const [far, near] = HEEL[set.heel] || HEEL.near;
    if (d > far || (a._heel && d > near + 0.5)) {
      a._heel = true;
      const t = { x: p.x + Math.sin(P.rot + 2.5) * near, z: p.z + Math.cos(P.rot + 2.5) * near };
      if (G.nav?.isWalkable && !G.nav.isWalkable(t.x, t.z, 0.45)) { t.x = p.x; t.z = p.z; }
      const fast = d > far + 2.5, want = fast ? Math.max(run, (P.speed || 0) * 1.08) : Math.max(a.species.speed, Math.min(run, P.speed || 0));
      if (dist(a.pos, t) < 0.5) { a._heel = false; a.play('Idle'); } else a._moveTowards(t, want, want > a.species.speed * 1.6 ? 'Gallop' : 'Walk', dt);
    } else { a._heel = false; a.play('Idle'); }
  }

  _status(c, S, k = 1) {
    const st = {}, em = gradeOf(c, 'ember'), fr = gradeOf(c, 'frost'), sh = gradeOf(c, 'shadow'), deep = mixOf(c)?.flag === 'deepfreeze';
    if (em) st.burn = { dps: S.power * 0.1 * GRADE_K[em] * k, dur: 3 };
    if (fr) st.chill = { pct: (8 + 6 * GRADE_K[fr]) * (deep ? 1.8 : 1) * k, dur: 3 };
    if (sh) st.weaken = { pct: 5 + 4 * GRADE_K[sh], dur: 3 };
    return st;
  }

  _bite(a, S, foe) {
    a.play('Attack', { loop: false, fade: 0.1 });
    a.attackCd = 1.1;
    G.combat.damage(foe, { source: a.actor, amount: S.power, element: gradeOf(a.c, 'ember') ? 'fire' : 'physical', status: this._status(a.c, S, 0.6), knockback: 0.2, skillId: 'pet_bite' });
    G.audio?.play?.('hit_flesh', { x: foe.pos.x, z: foe.pos.z });
  }

  /** Die Kraft des Begleiters. Bei zwei Mutationen wechseln sie sich ab. */
  _power(a, S, foe) {
    const c = a.c, C = G.combat, fx = G.fx, ms = c.genetics.mutations, flag = mixOf(c)?.flag, act = a.actor;
    const m = ms.length ? ms[(a._nth = (a._nth || 0) + 1) % ms.length] : null, g = gradeOf(c, m), k = GRADE_K[g], status = this._status(c, S);
    a.energy -= POWER.cost; a.powerCd = POWER.cd; a.attackCd = 0.8;
    a.play('Attack', { loop: false, fade: 0.08 });
    const hit = (pct, element, extra) => ({ source: act, amount: S.power * pct / 100, element, status, skillId: `pet_${m || 'pounce'}`, ...extra });
    if (flag === 'fear') status.fear = { dur: 1.2 };
    let { x, z } = a.pos;
    if (m === 'shadow') {
      fx?.burst?.('shadow', x, 0.6, z, { count: 12 });
      const o = { x: foe.pos.x - Math.sin(foe.rot || 0) * 1.3, z: foe.pos.z - Math.cos(foe.rot || 0) * 1.3 };
      if (!G.nav?.isWalkable || G.nav.isWalkable(o.x, o.z, 0.4)) { a.pos.x = x = o.x; a.pos.z = z = o.z; }
      a.rot = a.targetRot = Math.atan2(foe.pos.x - x, foe.pos.z - z);
      fx?.burst?.('shadow', x, 0.6, z, { count: 16 });
      C.damage(foe, hit(petHit(m, g), 'shadow', { heavy: true }));
    } else if (m === 'frost') {
      status.chill = { pct: 20 + 14 * k * (flag === 'deepfreeze' ? 1.6 : 1), dur: 4 };
      C.aoe(x, z, 3.4 + 0.3 * k, 'enemy', hit(petHit(m, g), 'frost'), { source: act });
      fx?.shockwave?.(x, z, { radius: 3.4 + 0.3 * k, color: hex('frost') }); fx?.burst?.('frost', x, 0.6, z, { count: 22 });
      G.audio?.play?.('skill_rimeBurst_cast', { x, z, vol: 0.5 });
    } else if (m === 'ember') {
      const dx = Math.sin(a.rot), dz = Math.cos(a.rot);
      C.aoe(x, z, 4.2, 'enemy', hit(petHit(m, g), 'fire'), { source: act, cone: { dirX: dx, dirZ: dz, halfAngle: 0.9 } });
      for (let i = 1; i <= 3; i++) fx?.burst?.('fire', x + dx * i * 1.1, 0.7, z + dz * i * 1.1, { count: 10, scale: 0.6 + i * 0.2, light: i === 2 });
      G.audio?.play?.('skill_cinderBolt_impact', { x, z, vol: 0.6 });
    } else if (m === 'crystal') {
      this._shield(S, g);
      C.aoe(x, z, 2.8, 'enemy', hit(petHit(m, g), 'physical'), { source: act });
    } else if (m === 'titan') {
      status.stun = { dur: 0.5 + 0.25 * k };
      C.aoe(x, z, 3 + 0.35 * k, 'enemy', hit(petHit(m, g), 'physical', { knockback: 1.2, heavy: true }), { source: act });
      fx?.shockwave?.(x, z, { radius: 3 + 0.35 * k, color: hex('titan') }); fx?.burst?.('dust', x, 0.2, z, { count: 18, scale: 1.2 });
      G.cam?.shake?.(0.14, 0.25); G.audio?.play?.('skill_earthsplitter_impact', { x, z, vol: 0.6 });
    } else {
      C.damage(foe, hit(190, 'physical', { heavy: true, stagger: 0.35, knockback: 0.6 }));
      fx?.burst?.('dust', foe.pos.x, 0.3, foe.pos.z, { count: 8 });
    }
    if (flag === 'shield' && m !== 'crystal') this._shield(S, 1);
    if (flag === 'magma') this._magma(foe.pos.x, foe.pos.z, S, 2.2);
  }

  _thorns(a, src) {
    if (!src?.alive || src.faction !== 'enemy' || dist(src.pos, a.pos) > 4) return;
    const S = a.stats(), c = a.c, flag = mixOf(c)?.flag, P = G.player;
    if (S.gear.thornsDmg) G.combat.damage(src, { source: a.source(), amount: G.combat.weaponAvg(P, S.gear.thornsDmg), element: 'physical', crit: false, noHooks: true, isThorns: true });
    if (flag === 'burnThorns') G.combat.status.apply(src, { burn: { dps: S.power * 0.5, dur: 3 } }, a.source());
    if (flag === 'chillThorns') G.combat.status.apply(src, { chill: { pct: 35, dur: 3 } }, a.source());
  }

  _killed(m, info) {
    const a = this.mgr.activePet;
    if (!a?.actor || info.killer !== a.actor) return;
    a._kills = (a._kills || 0) + 1;
    if (a.creature && a._kills % 3 === 0) lab.addBond(a.c, 1);
    const flag = mixOf(a.c)?.flag, S = a.stats();
    if (flag === 'leech') a.c.hp = Math.min(1, a.c.hp + 0.08), a.actor.hp = Math.min(a.actor.maxHp, a.actor.hp + a.actor.maxHp * 0.08);
    if (flag === 'explode' && info.skillId !== 'pet_blast') G.combat.after(0.08, () => {
      G.combat.aoe(m.pos.x, m.pos.z, 2.8, 'enemy', { source: a.actor || G.player, amount: S.power * 0.9, element: 'fire', skillId: 'pet_blast', knockback: 0.8 });
      G.fx?.burst?.('fire', m.pos.x, 0.8, m.pos.z, { count: 18 }); G.fx?.burst?.('shadow', m.pos.x, 0.8, m.pos.z, { count: 10 });
    });
  }

  update(dt) {
    this._hook();
    this._updateMount(dt);
  }
}
