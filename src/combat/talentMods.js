// Verhaltensknoten des Resonanzgeflechts, die auf Treffer, Tode, Wirken oder Stillstand hören. Zahlen: params in
// src/data/talents.js. Knoten, die nur den Ablauf einer Fähigkeit ändern (faultEcho, seamBurst, lanceEcho, shardChoir,
// sharedShell, grandChoir, soloVoice und die alten), sitzen bei der Fähigkeit in src/skills/.
// Ein Knoten wirkt, solange seine mod-Id in G.player.mods steht (gelernt, oder G.debug.addMod).
// Alle Treffer von hier tragen modProc: true, damit sie keine weiteren Knoten auslösen.
import { G } from '../core/G.js';
import { TALENT_PARAMS as P } from '../data/talents.js';
import { hexFx } from '../skills/hexweaver.js';
import { disturb, disturbed, feedShell } from '../skills/gravecaller.js';

const has = (id) => !!G.player?.mods?.has?.(id);
const now = () => G.time.now;
const frozen = (a) => !!a.status?.frozen;
const chilled = (a) => (a.status?.chillPct || 0) > 0;
const burning = (a) => !!a.status?.burning;
const nameOf = (id) => G.talents?.nameOf(id) || id;
const play = (id, x, z, opts) => G.audio?.play?.(id, { x, z, ...opts });

export function installTalentMods(combat = G.combat) {
  const st = {
    procs: {}, crystals: new WeakMap(), mirrorT: -9, riposteT: -9, riposteUse: -9, wallCd: 0, stillT: 0, px: 0, pz: 0, dance: 0, hookT: -9, sealSum: 0,
    bolts: 0, shellHits: 0, shortT: -9, current: 0, triad: {}, returnT: -9, silence: new Map(), heat: false,
  };
  combat.talentState = st;
  const proc = (id) => { st.procs[id] = (st.procs[id] || 0) + 1; G.events.emit('mod:proc', { mod: id }); };
  const hit = (pct, element, skillId, more = {}) => ({ source: G.player, amount: combat.weaponHit(G.player, pct), element, modProc: true, noHitStop: true, skillId, ...more });
  const burst = (x, z, r, color, preset, n = 18) => {
    G.fx.shockwave(x, z, { radius: r, color, dur: 0.38, light: false });
    G.fx.burst(preset, x, 0.8, z, { count: n, scale: 1.1, speed: 2.4, light: false });
    G.fx.lightFlash(x, 1.3, z, color, 18, 9, 0.25);
  };
  const near = (x, z, r, not, n) => G.spatial.queryCircle(x, z, r, 'enemy', []).filter((a) => a !== not && a.alive)
    .sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z)).slice(0, n);

  // -------------------------------------------------------------------------------------------- vor dem Treffer
  combat.preHitHooks.push((t, h, mod, el) => {
    if (has('riposte') && h.skillId === 'sunder' && !h.isDot && !h.modProc) {
      // der erste Treffer löst den Gegenschlag ein, alle Gegner im selben Hieb bekommen ihn mit
      if (st.riposteT > now()) { st.riposteT = -9; st.riposteUse = now() + 0.08; proc('riposte'); G.stats.removeBuff('riposte'); }
      if (st.riposteUse > now()) { mod.crit = true; mod.mul *= 1 + P.riposte.pct / 100; }
    }
    if (has('thermalShock') && ((el === 'fire' && (chilled(t) || frozen(t))) || (el === 'frost' && burning(t)))) { mod.mul *= 1 + P.thermalShock.bonus / 100; st.procs.thermalShock = (st.procs.thermalShock || 0) + 1; }
    if (has('superconductor') && el === 'lightning') {
      if (frozen(t)) { mod.crit = true; st.procs.superconductor = (st.procs.superconductor || 0) + 1; } else if (chilled(t)) mod.mul *= 1 + P.superconductor.bonus / 100;
    }
    if (has('shatterHeart') && frozen(t)) mod.mul *= 1 + P.shatterHeart.bonus / 100;
    if (has('resonantShards') && h.skillId === 'boneShards') { const e = disturbed().get(t); if (e && e.id === t.id) { mod.mul *= 1 + P.resonantShards.bonus / 100; G.player.gain(P.resonantShards.essence); st.procs.resonantShards = (st.procs.resonantShards || 0) + 1; } }
  });

  // -------------------------------------------------------------------------------------------- beim Treffer
  combat.onHitHooks.push((t, h, R) => {
    const p = G.player;
    if (!p || R.immune) return;
    if (t === p) { heroStruck(p, h, R); return; }
    if (h.source !== p || h.isDot || h.modProc || t.faction !== 'enemy') return;
    const x = t.pos.x, z = t.pos.z;

    if (R.crit && has('crystalBreak')) {
      const C = P.crystalBreak;
      let c = st.crystals.get(t);
      if (!c || c.id !== t.id) st.crystals.set(t, c = { id: t.id, n: 0 });
      if (++c.n >= C.hits) {
        c.n = 0;
        combat.after(0.06, () => {
          combat.aoe(x, z, C.radius, 'enemy', () => hit(C.pct, 'physical', 'crystalBreak', { knockback: 1.2, origin: { x, z } }));
          burst(x, z, C.radius, 0xffb060, 'ice_shatter'); play('skill_sunder_shockwave', x, z, { vol: 0.8 });
        });
        proc('crystalBreak');
      } else G.fx.burst('sparks', x, 1.1, z, { count: 5, light: false });
    }
    if (h.skillId === 'chainHook' && has('hookBurn')) {
      const C = P.hookBurn;
      combat.status.apply(t, { burn: { dps: combat.weaponAvg(p, C.burnPct), dur: C.dur } }, p);
      if (now() - st.hookT > 0.5) { st.hookT = now(); p.gain(C.glut, { raw: true }); proc('hookBurn'); }
    }
    if (h.skillId === 'anvilDrop' && has('sealHunger') && st.sealSum < P.sealHunger.max) {
      const cut = Math.min(P.sealHunger.perHit, P.sealHunger.max - st.sealSum);
      st.sealSum += cut;
      if (G.skills.reduceCooldown('anvilDrop', cut) > 0) proc('sealHunger');
    }
    if (h.skillId === 'rimeBurst' && has('frostShell')) {
      const C = P.frostShell, cap = p.maxHp * C.max / 100;
      const sh = p.shield;
      // eine fremde Hülle wird nie verdrängt, das Eis legt sich nur auf sich selbst
      if (!sh || sh.kind === 'frostShell') {
        const amount = Math.min(cap, (sh ? sh.amount : 0) + p.maxHp * C.perHit / 100);
        combat.addShield(p, amount, C.dur, { kind: 'frostShell' });
        if (now() - st.shellHits > 0.4) { G.fx.burst('frost', p.pos.x, 1, p.pos.z, { count: 14, light: false }); proc('frostShell'); }
        st.shellHits = now();
      }
    }
    if (t.status?.shocked && has('shortCircuit') && now() - st.shortT > P.shortCircuit.every && Math.random() * 100 < P.shortCircuit.chance) {
      const C = P.shortCircuit, list = near(x, z, C.range, t, C.targets);
      if (list.length) {
        st.shortT = now();
        for (const a of list) {
          G.fx.bolt?.(x, 1.1, z, a.pos.x, 1.1, a.pos.z, { color: 0xc4b4ff, width: 0.12, branches: 2, dur: 0.22 });
          combat.damage(a, hit(C.pct, 'lightning', 'shortCircuit', { status: { shock: { dur: 2 } }, origin: { x, z } }));
        }
        play('skill_arcLash_bounce', x, z); proc('shortCircuit');
      }
    }
    if (has('triad') && (h.element === 'fire' || h.element === 'frost' || h.element === 'lightning')) {
      const C = P.triad, T = st.triad;
      T[h.element] = now();
      if (['fire', 'frost', 'lightning'].every((e) => now() - (T[e] ?? -99) < C.window)) {
        st.triad = {};
        G.stats.addBuff({ id: 'triad', name: nameOf('hw_dreiklang'), icon: 'heavensBreak', stats: { dmgPct: C.dmg }, dur: C.dur });
        p.gain(C.resource, { raw: true });
        G.fx.ring(p.pos.x, p.pos.z, 0xff8a3e, 2.2, 0.5, { startRadius: 0.3 }); G.fx.ring(p.pos.x, p.pos.z, 0x9edcff, 3.0, 0.6, { startRadius: 0.3 }); G.fx.ring(p.pos.x, p.pos.z, 0xc4b4ff, 3.8, 0.7, { startRadius: 0.3 });
        proc('triad');
      }
    }
  });

  function heroStruck(p, h, R) {
    const src = h.source && h.source.alive && h.source.faction === 'enemy' ? h.source : null;
    if (R.blocked) {
      if (has('mirrorSkin') && now() - st.mirrorT > P.mirrorSkin.every) {
        const C = P.mirrorSkin, x = p.pos.x, z = p.pos.z;
        st.mirrorT = now();
        combat.aoe(x, z, C.radius, 'enemy', () => hit(C.pct, 'physical', 'mirrorSkin', { knockback: 1.4, stagger: 0.25, origin: { x, z } }));
        burst(x, z, C.radius, 0xcfe0f6, 'sparks', 14); proc('mirrorSkin');
      }
      if (has('riposte')) { st.riposteT = now() + P.riposte.window; G.stats.addBuff({ id: 'riposte', name: nameOf('ic_gegenschlag'), icon: 'sunder', stats: {}, dur: P.riposte.window }); }
    }
    if (has('emberPlate') && src) {
      p.gain(P.emberPlate.glut);
      combat.status.apply(src, { burn: { dps: combat.weaponAvg(p, P.emberPlate.burnPct), dur: P.emberPlate.dur } }, p);
      proc('emberPlate');
    }
  }

  // -------------------------------------------------------------------------------------------- beim Tod
  combat.onKillHooks.push((m, h, info) => {
    const p = G.player;
    if (!p || !info.heroKill || m._warm) return;
    const x = m.pos.x, z = m.pos.z, depth = h.chainDepth || 0;
    if (has('cinderDance')) {
      const C = P.cinderDance;
      st.dance = Math.min(C.stacks, (G.stats.hasBuff('cinderDance') ? st.dance : 0) + 1);
      G.stats.addBuff({ id: 'cinderDance', name: nameOf('ic_funkentanz'), icon: 'ironCyclone', stacks: st.dance, stats: { atkSpeedPct: C.atk * st.dance, moveSpeedPct: C.move * st.dance }, dur: C.dur });
      proc('cinderDance');
    }
    if (has('worldfire') && (info.burning || h.element === 'fire')) {
      const C = P.worldfire, list = near(x, z, C.radius, m, C.targets);
      for (const a of list) {
        combat.status.apply(a, { burn: { dps: combat.weaponAvg(p, C.pct), dur: C.dur } }, p);
        G.fx.trail('ember', x, 1, z, a.pos.x, 1, a.pos.z, { spacing: 0.35, count: 2, speed: 0.6 });
      }
      if (list.length) { G.fx.burst('fire', x, 0.7, z, { count: 12, scale: 1.1, light: false }); proc('worldfire'); }
    }
    if (has('shatterHeart') && info.frozen && depth < 3) {
      const C = P.shatterHeart;
      combat.after(0.07, () => {
        combat.aoe(x, z, C.radius, 'enemy', () => hit(C.pct, 'frost', 'shatterHeart', { knockback: 0.8, status: { chill: { pct: 30, dur: 2.5 } }, chainDepth: depth + 1, origin: { x, z } }));
        burst(x, z, C.radius, 0x9edcff, 'ice_shatter', 22); play('skill_rimeBurst_cast', x, z, { vol: 0.6 });
      });
      proc('shatterHeart');
    }
    if (has('chainRupture') && (h.skillId === 'carrionBlast' || h.skillId === 'chainRupture') && depth < 4 && Math.random() * 100 < P.chainRupture.chance) {
      const C = P.chainRupture;
      combat.after(0.14, () => {
        combat.aoe(x, z, C.radius, 'enemy', () => hit(C.pct, 'shadow', 'chainRupture', { knockback: 1.2, chainDepth: depth + 1, origin: { x, z } }));
        burst(x, z, C.radius, 0xb07aff, 'grave_soul', 20); play('death_explode', x, z, { vol: 0.7 });
      });
      proc('chainRupture');
    }
    if (has('livingShell') && feedShell(P.livingShell.add, P.livingShell.cap, P.livingShell.life)) proc('livingShell');
  });

  // Letzte Mauer: der tödliche Treffer bleibt stecken
  combat.deathGuards.push((h, R) => {
    const p = G.player, C = P.lastWall;
    if (!has('lastWall') || st.wallCd > 0) return false;
    st.wallCd = C.cooldown;
    R.amount = Math.max(0, p.hp - 1);
    combat.player.protectedT = Math.max(combat.player.protectedT, 0.5);
    combat.after(0, () => {
      if (!p.alive) return;
      p.hp = Math.max(p.hp, p.maxHp * C.heal / 100);
      combat.addShield(p, p.maxHp * C.absorb / 100, C.dur, { kind: 'lastWall' });
      G.stats.addBuff({ id: 'lastWall', name: nameOf('ic_letzteMauer'), icon: 'warding', stats: {}, dur: C.dur });
      burst(p.pos.x, p.pos.z, 4, 0xffd27a, 'holy', 34);
      play('world_shrine_invuln', p.pos.x, p.pos.z);
      G.ui?.toast?.(nameOf('ic_letzteMauer'), 1.8);
    });
    proc('lastWall');
    return true;
  });

  // -------------------------------------------------------------------------------------------- beim Wirken
  G.events.on('skill:cast', ({ skillId, x, z, cost }) => {
    const p = G.player;
    if (!p) return;
    if (skillId === 'anvilDrop') st.sealSum = 0;
    if (skillId === 'cinderBolt' && has('cometEcho') && ++st.bolts >= P.cometEcho.every) {
      const C = P.cometEcho;
      st.bolts = 0;
      const t = near(x, z, 4, null, 1)[0], cx = t ? t.pos.x : x, cz = t ? t.pos.z : z;
      const land = () => {
        combat.aoe(cx, cz, C.radius, 'enemy', () => hit(C.pct, 'fire', 'cometEcho', { knockback: 1.4, status: { burn: { dps: combat.weaponAvg(p, 25), dur: 2.5 } }, origin: { x: cx, z: cz } }));
        burst(cx, cz, C.radius, 0xff7a2a, 'fire', 18); G.fx.burst('ember', cx, 0.6, cz, { count: 14, speed: 4, light: false }); play('skill_emberComet_impact', cx, cz, { vol: 0.6 });
      };
      const comets = hexFx()?.comets;
      if (comets) comets.launch({ x: cx, z: cz, from: { x: cx + 4, y: 9, z: cz - 4 }, dur: 0.5, size: 0.7, kind: 'fire', onImpact: land }); else combat.after(0.5, land);
      proc('cometEcho');
    }
    if (skillId === 'veilStep' && has('stepDischarge')) {
      const C = P.stepDischarge, ox = p.pos.x, oz = p.pos.z;   // das Ereignis kommt vor dem Sprung
      combat.after(0.12, () => {
        combat.aoe(ox, oz, C.radius, 'enemy', () => hit(C.pct, 'lightning', 'stepDischarge', { knockback: 1, status: { shock: { dur: 3 } }, origin: { x: ox, z: oz } }));
        G.fx.bolt?.(ox, 9, oz, ox, 0.1, oz, { color: 0xc4b4ff, width: 0.2, branches: 4, dur: 0.28 });
        burst(ox, oz, C.radius, 0xc4b4ff, 'lightning', 20); play('skill_arcLash_bounce', ox, oz);
      });
      proc('stepDischarge');
    }
    if (has('openCurrent') && cost >= P.openCurrent.cost) {
      const C = P.openCurrent;
      st.current = Math.min(C.stacks, (G.stats.hasBuff('openCurrent') ? st.current : 0) + 1);
      G.stats.addBuff({ id: 'openCurrent', name: nameOf('hw_offeneLeitung'), icon: 'stormcall', stacks: st.current, stats: { dmgPct: C.per * st.current }, dur: C.dur });
      proc('openCurrent');
    }
  });

  // -------------------------------------------------------------------------------------------- wenn ein Echo fällt
  G.events.on('minion:lost', ({ kind, expired, dismissed, pos }) => {
    const p = G.player, M = G.minions;
    if (expired || dismissed || !p?.alive || !M || G.state !== 'playing') return;
    if (has('lastNote')) {
      const C = P.lastNote;
      for (const a of near(pos.x, pos.z, C.radius, null, 12)) disturb(a, C.dur, p);
      combat.aoe(pos.x, pos.z, C.radius, 'enemy', () => hit(C.pct, 'shadow', 'lastNote', { origin: { x: pos.x, z: pos.z } }));
      burst(pos.x, pos.z, C.radius, 0x8fe0c0, 'grave_soul', 16); proc('lastNote');
    }
    if (has('echoReturn') && (kind === 'skeleton' || kind === 'ashWarrior') && now() - st.returnT > P.echoReturn.every && Math.random() * 100 < P.echoReturn.chance) {
      st.returnT = now();
      combat.after(0.5, () => {
        if (!p.alive || M.count('warriors') >= M.warriorCap()) return;
        M.raise(kind, pos.x, pos.z, { kind, scale: has('soloVoice') ? P.soloVoice.scale : 1 });
        G.fx.burst('grave_soul', pos.x, 0.6, pos.z, { count: 14 }); proc('echoReturn');
      });
    }
  });

  // -------------------------------------------------------------------------------------------- jedes Bild
  st.update = (dt) => {
    const p = G.player;
    if (!(dt > 0) || !p?.alive || G.state !== 'playing') return;
    if (st.wallCd > 0) st.wallCd -= dt;
    // Überhitzung
    const hot = has('overheat') && p.resource >= p.resourceMax * (P.overheat.at - (st.heat ? 5 : 0)) / 100;   // ein wenig Spiel, damit es an der Schwelle nicht flackert
    if (hot !== st.heat) {
      st.heat = hot;
      if (hot) { G.stats.addBuff({ id: 'overheat', name: nameOf('ic_ueberhitzung'), icon: 'wrathOfIron', stats: { dmgPct: P.overheat.dmg, atkSpeedPct: P.overheat.speed, moveSpeedPct: P.overheat.speed }, dur: 1e9 }); proc('overheat'); }
      else G.stats.removeBuff('overheat');
    }
    // Standfest
    const moved = Math.hypot(p.pos.x - st.px, p.pos.z - st.pz) > 0.02;
    st.px = p.pos.x; st.pz = p.pos.z;
    st.stillT = moved ? 0 : st.stillT + dt;
    const firm = has('standfast') && st.stillT >= P.standfast.after;
    if (firm) p.gain(P.standfast.glut * dt, { raw: true });
    if (firm !== !!st.firm) {
      st.firm = firm;
      if (firm) { G.stats.addBuff({ id: 'standfast', name: nameOf('ic_standfest'), icon: 'warding', stats: { dmgReductionPct: P.standfast.reduction, armorPct: P.standfast.armor }, dur: 1e9 }); G.fx.ring(p.pos.x, p.pos.z, 0xffc98a, 1.6, 0.4, { startRadius: 0.4 }); proc('standfast'); }
      else G.stats.removeBuff('standfast');
    }
    // Stille
    if (has('silenceField')) {
      for (const [m, e] of disturbed()) {
        if (!m.alive || e.id !== m.id) continue;
        e.tick = (e.tick ?? P.silenceField.every) - dt;
        if (e.tick > 0) continue;
        e.tick += P.silenceField.every;
        combat.damage(m, hit(P.silenceField.pct, 'shadow', 'silenceField', { isDot: true }));
        st.procs.silenceField = (st.procs.silenceField || 0) + 1;
      }
    }
  };
  // Wer das Geflecht löst oder die Figur wechselt, trägt keine Zustände davon weiter
  const reset = () => {
    for (const id of ['overheat', 'standfast', 'riposte']) if (G.stats.hasBuff(id)) G.stats.removeBuff(id);
    st.heat = false; st.firm = false; st.stillT = 0; st.riposteT = -9; st.bolts = 0; st.triad = {};
  };
  G.events.on('area:enter', reset);
  G.events.on('talents:changed', ({ reason }) => { if (reason !== 'learn') reset(); });
  return st;
}
