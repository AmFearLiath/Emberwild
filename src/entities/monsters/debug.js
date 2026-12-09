// Monster debug API (ARCHITECTURE §17) + F2 dev panel section "Monsters".
//   G.debug.spawn(type, n, opts)       n monsters of a type near the player (opts.x/z, dist, rank, affixes, aggro, faction)
//   G.debug.spawnPack(type, n, opts)   a pack ('mixed' = ghouls + archers + knights + imps + wardens + bloaters)
//   G.debug.spawnElite(rank, opts)     champion / rare pack ({family, type, affixes, x, z})
//   G.debug.killAll(opts)              kill every enemy ({style, element}); returns the count
//   G.debug.monsterCount()             {live, enemies, minions, corpses, dying, byType}
//   G.debug.freezeAll(dur)             freeze every enemy
//   G.debug.monsterStats()             {aiMs, renderMs, totalMs, live, drawn, ...}
import { G } from '../../core/G.js';
import { CB } from './combatBridge.js';
import { TYPE_ORDER, MONSTER_TYPES } from './types.js';

function spotAhead(dist = 9) {
  const p = G.player;
  const a = p.rot;
  return { x: p.pos.x + Math.sin(a) * dist, z: p.pos.z + Math.cos(a) * dist };
}

export function installMonsterDebug(M) {
  const d = G.debug;
  Object.assign(d, {
    monsters: M,
    spawn(type = 'ghoul', n = 1, opts = {}) {
      const p = G.player;
      const out = [];
      const ally = MONSTER_TYPES[type] && MONSTER_TYPES[type].faction === 'hero';
      for (let i = 0; i < n; i++) {
        let x, z;
        if (opts.x !== undefined) { x = opts.x + (n > 1 ? Math.sin(i * 2.4) * Math.sqrt(i) * 1.1 : 0); z = opts.z + (n > 1 ? Math.cos(i * 2.4) * Math.sqrt(i) * 1.1 : 0); }
        else {
          const a = p.rot + (n > 1 ? (i / n) * Math.PI * 2 : 0);
          const r = opts.dist ?? (ally ? 2.5 : 7);
          x = p.pos.x + Math.sin(a) * r; z = p.pos.z + Math.cos(a) * r;
        }
        const m = M.spawn(type, x, z, { owner: ally ? p : undefined, ...opts });
        if (m) out.push(m);
      }
      return out;
    },
    spawnPack(type = 'mixed', n = 30, opts = {}) {
      const s = opts.x !== undefined ? { x: opts.x, z: opts.z } : spotAhead(opts.dist ?? 11);
      return M.spawnPack(type, s.x, s.z, n, opts);
    },
    spawnElite(rank = 'champion', opts = {}) {
      const s = opts.x !== undefined ? { x: opts.x, z: opts.z } : spotAhead(opts.dist ?? 10);
      return M.spawnElitePack(s.x, s.z, { rank, ...opts });
    },
    killAll(opts = {}) {
      // through G.combat when present (XP, kill streak, loot and monster:killed exactly like a real kill)
      let n = 0;
      for (const m of M.list.slice()) {
        if (m.faction !== 'enemy' && !opts.allies) continue;
        if (!m.alive) continue;
        if (G.combat && typeof G.combat.damage === 'function' && !m.invulnerable && !m.untargetable) {
          const res = G.combat.damage(m, { source: G.player, amount: m.hp + (opts.overkill || 0) * m.maxHp + 1, element: opts.element || 'physical',
            deathStyle: opts.style, ignoreArmor: true, unblockable: true, crit: false, noNumber: !!opts.quiet, noHooks: true, noStatus: true });
          if (res.killed) { n++; continue; }
        }
        if (M.kill(m, { killer: G.player, element: opts.element || 'physical', style: opts.style, overkill: opts.overkill || 0, frozen: opts.style === 'shatter' })) n++;
      }
      return n;
    },
    monsterCount() {
      const byType = {};
      let enemies = 0, minions = 0;
      for (const m of M.list) { byType[m.type] = (byType[m.type] || 0) + 1; if (m.faction === 'enemy') enemies++; else minions++; }
      return { live: M.list.length, enemies, minions, corpses: M.corpses.length, dying: M.dying.length, byType };
    },
    freezeAll(dur = 3) {
      let n = 0;
      for (const m of M.list) if (m.faction === 'enemy') { CB.status.apply(m, { freeze: { dur } }, G.player); n++; }
      return n;
    },
    /** Debug: no proximity aggro while on (photo / gallery shots). */
    peaceful(on = true) { M.peaceful = !!on; return M.peaceful; },
    monsterStats() {
      const s = M.stats;
      return { aiMs: +s.aiMs.toFixed(3), renderMs: +s.renderMs.toFixed(3), totalMs: +s.totalMs.toFixed(3), live: s.live, drawn: s.drawn, full: s.full,
        corpses: s.corpses, dying: s.dying, loose: s.loose, rigsDrawn: M.renderer.stats.rigsDrawn, combat: CB.fallbackInfo(), populated: M.populated || null };
    },
  });

  if (!G.dev) return;
  const sec = G.dev.addSection('Monsters');
  let type = 'ghoul';
  G.dev.addSelect(sec, 'Type', TYPE_ORDER.map((t) => ({ value: t, label: MONSTER_TYPES[t].name })), (v) => { type = v; });
  G.dev.addButton(sec, 'Spawn 1', () => d.spawn(type, 1));
  G.dev.addButton(sec, 'Spawn 5', () => d.spawn(type, 5));
  G.dev.addButton(sec, 'Pack of 30', () => d.spawnPack(type, 30));
  G.dev.addButton(sec, 'Mixed pack 30', () => d.spawnPack('mixed', 30));
  G.dev.addButton(sec, 'Mixed pack 150', () => d.spawnPack('mixed', 150, { spacing: 1.1 }));
  G.dev.addButton(sec, 'Champion pack', () => d.spawnElite('champion'));
  G.dev.addButton(sec, 'Rare elite pack', () => d.spawnElite('rare'));
  G.dev.addButton(sec, 'Harrowgast', () => d.spawn('harrowgast', 1, { dist: 10 }));
  G.dev.addButton(sec, '4 skeleton allies', () => d.spawn('skeleton', 4));
  G.dev.addButton(sec, 'Golem ally', () => d.spawn('golem', 1));
  G.dev.addButton(sec, 'Freeze all', () => d.freezeAll(3));
  G.dev.addButton(sec, 'Kill all', () => d.killAll());
  G.dev.addButton(sec, 'Kill all (fire)', () => d.killAll({ element: 'fire' }));
  G.dev.addButton(sec, 'Kill all (explode)', () => d.killAll({ style: 'explode' }));
  G.dev.addInfo(sec, () => {
    const s = d.monsterStats(), c = d.monsterCount();
    return `live ${c.live} (enemies ${c.enemies}, allies ${c.minions})   drawn ${s.drawn}   corpses ${c.corpses}   loose parts ${s.loose}\n`
      + `AI ${s.aiMs} ms   render prep ${s.renderMs} ms   rigs drawn ${s.rigsDrawn}   combat ${s.combat.usingCombat ? 'G.combat' : 'fallback'}`;
  });
}
