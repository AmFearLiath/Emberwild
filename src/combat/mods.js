// Generic legendary mods (DESIGN §8 table; params in src/data/items/legendaries.js LEGENDARY_MODS), implemented with the
// combat hooks. Active while the id is in G.player.mods (equipped legendaries, talents, buffs, G.debug.addMod).
//   killExplode · fifthHitShock · lightBurn · killChainLightning · critFreeze · lowLifeWard · dodgeFlameBurst · potionNova
import { G } from '../core/G.js';
import { LEGENDARY_MODS } from '../data/items/legendaries.js';
import { SHAKE } from './tuning.js';

const P = (id) => (LEGENDARY_MODS[id] && LEGENDARY_MODS[id].params) || {};
const has = (id) => !!(G.player && G.player.mods && G.player.mods.has && G.player.mods.has(id));

export function installMods(combat) {
  const st = { hits: 0, lastShock: -9, lightT: 0, wardCd: 0, wardFxT: 0, procs: {} };
  combat.modState = st;
  const proc = (id) => { st.procs[id] = (st.procs[id] || 0) + 1; G.events.emit('mod:proc', { mod: id }); };
  const fx = () => G.fx;
  const shock = (x, z, r, color, opts = {}) => {
    const f = fx();
    if (!f) return;
    if (typeof f.shockwave === 'function') { try { f.shockwave(x, z, { radius: r, color, dur: 0.45 }); } catch (e) { /* optional */ } }
    else f.ring(x, z, color, r, 0.45, { startRadius: 0.4, thickness: 0.35, intensity: 2.6 });
    if (opts.ring2 !== false) f.ring(x, z, color, r * 0.7, 0.3, { startRadius: 0.2, thickness: 0.5, intensity: 1.6 });
  };
  const lightFlash = (x, z, color, intensity = 40, dist = 10, dur = 0.3) => {
    const f = fx();
    if (f && typeof f.lightFlash === 'function') { try { f.lightFlash(x, 1.2, z, color, intensity, dist, dur); return; } catch (e) { /* fall through */ } }
    G.lights?.flash(x, 1.2, z, color, intensity, dur, dist);
  };
  const bolt = (a, b) => {
    const f = fx();
    if (!f) return;
    const y1 = (a.height || 1.4) * 0.6, y2 = (b.height || 1.4) * 0.6;
    if (typeof f.bolt === 'function') { try { f.bolt(a.pos.x, y1, a.pos.z, b.pos.x, y2, b.pos.z, { color: 0xa8c4ff, width: 0.12, branches: 2, dur: 0.22 }); return; } catch (e) { /* fall through */ } }
    f.trail('lightning', a.pos.x, y1, a.pos.z, b.pos.x, y2, b.pos.z, { spacing: 0.45, count: 2, speed: 0.4 });
  };

  // ------------------------------------------------------------------ on hit
  combat.onHitHooks.push((target, hit, res) => {
    const p = G.player;
    if (!p || hit.source !== p || hit.isDot || hit.modProc || res.immune) return;
    // critFreeze: crits freeze non-boss enemies
    if (res.crit && has('critFreeze') && target.alive) {
      const ap = combat.status.apply(target, { freeze: { dur: P('critFreeze').freeze ?? 1 } }, p);
      if (ap.includes('freeze')) { proc('critFreeze'); fx()?.burst('ice_shatter', target.pos.x, 1, target.pos.z, { count: 12 }); }
    }
    // fifthHitShock: every 5th hit releases a stunning shockwave at the target
    if (has('fifthHitShock')) {
      const pr = P('fifthHitShock');
      st.hits++;
      if (st.hits >= (pr.every || 5) && G.time.now - st.lastShock > 0.25) {
        st.hits = 0; st.lastShock = G.time.now;
        const x = target.pos.x, z = target.pos.z, r = pr.radius || 4;
        combat.aoe(x, z, r, 'enemy', { source: p, amount: combat.weaponHit(p, pr.dmgPct || 100), element: 'physical', status: { stun: { dur: pr.stun || 1 } }, knockback: 1.2, modProc: true, skillId: 'fifthHitShock' });
        shock(x, z, r, 0xffd08a);
        fx()?.burst('dust', x, 0.2, z, { count: 14, scale: 1.2 });
        G.audio?.play('skill_sunder_shockwave', { x, z });
        G.cam?.shake(...SHAKE.explosion);
        proc('fifthHitShock');
      }
    }
  });

  // ------------------------------------------------------------------ on kill
  combat.onKillHooks.push((m, hit, info) => {
    const p = G.player;
    if (!p || !info.heroKill) return;
    const depth = hit.chainDepth || 0;
    const x = m.pos.x, z = m.pos.z;
    if (has('killExplode') && depth < 3) {
      const pr = P('killExplode');
      if (st.forceExplode || Math.random() < (pr.chance ?? 0.2)) {
        const r = pr.radius || 3.5;
        combat.after(0.09, () => {
          if (!G.player || G.state === 'menu') return;
          combat.aoe(x, z, r, 'enemy', { source: p, amount: combat.weaponHit(p, pr.dmgPct || 150), element: pr.element || 'fire', knockback: 2, chainDepth: depth + 1, modProc: true, skillId: 'killExplode', status: { burn: { dps: combat.weaponAvg(p, 25), dur: 2 } } });
          const f = fx();
          if (f) {
            f.burst('fire', x, 0.8, z, { count: 22, scale: 1.2, speed: 1.5, light: false });
            f.burst('ember', x, 0.8, z, { count: 14, speed: 2 });
            f.burst('smoke', x, 0.6, z, { count: 8 });
            f.decal('scorch', x, z, { size: r * 1.3, life: 12 });
          }
          shock(x, z, r, 0xff7a2a);
          lightFlash(x, z, 0xff7a2a, 26, 9, 0.3);
          G.audio?.play('death_explode', { x, z });
          G.audio?.play('hit_fire', { x, z });
          G.cam?.shake(...SHAKE.explosion);
          proc('killExplode');
        });
      }
    }
    if (has('killChainLightning') && depth < 2) {
      const pr = P('killChainLightning');
      const near = G.spatial ? G.spatial.queryCircle(x, z, pr.range || 6, 'enemy', []) : [];
      const targets = near.filter((a) => a !== m && a.alive).sort((a, b) => Math.hypot(a.pos.x - x, a.pos.z - z) - Math.hypot(b.pos.x - x, b.pos.z - z)).slice(0, pr.targets || 3);
      if (targets.length) {
        const amount = combat.weaponHit(p, pr.dmgPct || 80);
        for (const t of targets) {
          bolt(m, t);
          combat.damage(t, { source: p, amount, element: 'lightning', status: { shock: { dur: 2 } }, chainDepth: depth + 1, modProc: true, skillId: 'killChainLightning', origin: { x, z } });
        }
        lightFlash(x, z, 0xa8c4ff, 18, 8, 0.18);
        G.audio?.play('skill_arcLash_bounce', { x, z });
        proc('killChainLightning');
      }
    }
  });

  // ------------------------------------------------------------------ player damaged → lowLifeWard
  G.events.on('player:damaged', () => {
    const p = G.player;
    if (!p || !p.alive || !(p.hp > 0) || !has('lowLifeWard') || st.wardCd > 0) return;
    const pr = P('lowLifeWard');
    if (p.hp / p.maxHp >= (pr.threshold ?? 0.3)) return;
    st.wardCd = pr.cooldown ?? 30;
    combat.addShield(p, p.maxHp * (pr.absorbPctMaxLife ?? 40) / 100, pr.duration ?? 5, { kind: 'lowLifeWard' });
    const f = fx();
    if (f) { f.burst('holy', p.pos.x, 1, p.pos.z, { count: 34 }); f.ring(p.pos.x, p.pos.z, 0xffd27a, 2.4, 0.5, { startRadius: 0.4 }); }
    lightFlash(p.pos.x, p.pos.z, 0xffd27a, 22, 8, 0.45);
    G.audio?.play('world_shrine_invuln', { x: p.pos.x, z: p.pos.z });
    G.ui?.toast?.('The Vigil wards you', 1.8);
    proc('lowLifeWard');
  });

  // ------------------------------------------------------------------ dodge → dodgeFlameBurst (at the end of the roll)
  G.events.on('player:dodge', () => {
    if (!has('dodgeFlameBurst')) return;
    const pr = P('dodgeFlameBurst');
    combat.after(0.42, () => {
      const p = G.player;
      if (!p || !p.alive || G.state !== 'playing') return;
      const x = p.pos.x, z = p.pos.z, r = pr.radius || 3.5;
      combat.aoe(x, z, r, 'enemy', { source: p, amount: combat.weaponHit(p, pr.dmgPct || 120), element: 'fire', knockback: 1.5, modProc: true, skillId: 'dodgeFlameBurst', status: { burn: { dps: combat.weaponAvg(p, 30), dur: 2.5 } } });
      const f = fx();
      if (f) { f.burst('fire', x, 0.5, z, { count: 22, scale: 1.1, speed: 1.4, light: false }); f.burst('ember', x, 0.5, z, { count: 16, speed: 2 }); f.decal('burn', x, z, { size: r * 1.2, life: 6 }); }
      shock(x, z, r, 0xff8a2a);
      lightFlash(x, z, 0xff7a2a, 24, 9, 0.3);
      G.audio?.play('skill_cinderBolt_impact', { x, z });
      proc('dodgeFlameBurst');
    });
  });

  // ------------------------------------------------------------------ potion → potionNova
  G.events.on('potion:drink', () => {
    const p = G.player;
    if (!p || !has('potionNova')) return;
    const pr = P('potionNova');
    const x = p.pos.x, z = p.pos.z, r = pr.radius || 6;
    combat.aoe(x, z, r, 'enemy', { source: p, amount: combat.weaponHit(p, pr.dmgPct || 200), element: 'physical', knockback: pr.knockback || 4, stagger: 0.5, modProc: true, skillId: 'potionNova', heavy: true });
    const f = fx();
    if (f) { f.burst('blood', x, 0.8, z, { count: 30, speed: 1.6 }); f.burst('heal', x, 0.8, z, { count: 20 }); }
    shock(x, z, r, 0xff3a3a);
    lightFlash(x, z, 0xff3a3a, 26, 10, 0.3);
    G.audio?.play('skill_wrathOfIron_shockwave', { x, z });
    G.cam?.shake(...SHAKE.explosion);
    proc('potionNova');
  });

  // ------------------------------------------------------------------ per-frame: lightBurn, ward visuals, cooldowns
  combat.modUpdate = (dt) => {
    const p = G.player;
    if (st.wardCd > 0) st.wardCd -= dt;
    if (!p || !p.alive || !(dt > 0)) return;
    if (has('lightBurn')) {
      st.lightT -= dt;
      if (st.lightT <= 0) {
        st.lightT = 0.5;
        const pr = P('lightBurn');
        const r = pr.radius || 6;
        const dps = combat.weaponAvg(p, pr.dpsPct || 20);
        const list = G.spatial ? G.spatial.queryCircle(p.pos.x, p.pos.z, r, 'enemy', []) : [];
        for (const m of list) {
          const fresh = !(m.status && m.status.burning);
          combat.status.apply(m, { burn: { dps, dur: 1.2 } }, p);
          if (fresh) fx()?.burst('ember', m.pos.x, 1.2, m.pos.z, { count: 4, light: false });
        }
        if (list.length) proc('lightBurn');
        if ((st.lightPulse = (st.lightPulse || 0) + 1) % 4 === 0) fx()?.ring(p.pos.x, p.pos.z, 0xffa040, r, 0.9, { startRadius: r * 0.92, thickness: 0.06, intensity: 0.9 });
      }
    }
    if (p.shield && p.shield.amount > 0 && p.shield.kind === 'lowLifeWard') {
      st.wardFxT -= dt;
      if (st.wardFxT <= 0) {
        st.wardFxT = 0.3;
        fx()?.burst('holy', p.pos.x, 1.0, p.pos.z, { count: 4, radius: 0.8, light: false });
        fx()?.ring(p.pos.x, p.pos.z, 0xffd27a, 1.3, 0.35, { startRadius: 1.1, thickness: 0.15, intensity: 1.4 });
      }
    }
  };
}
