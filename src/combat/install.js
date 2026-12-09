// Wires the combat pass into the game (one call from main.js at the SYSTEMS marker):
// G.combat, G.stats, G.progression, G.killstreak, G.potions, the death screen, loop order, debug hooks, F2 'Combat'.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { Combat } from './index.js';
import { StatsSystem } from '../game/stats.js';
import { Progression } from '../game/progression.js';
import { KillStreak } from '../game/killstreak.js';
import { Potions } from '../game/potions.js';
import { PotionDrops } from '../game/potionDrops.js';
import { DeathScreen } from '../ui/death.js';
import { installWarmup } from './warmup.js';
import { LEGENDARY_MODS } from '../data/items/legendaries.js';

const GENERIC_MODS = Object.keys(LEGENDARY_MODS).filter((k) => LEGENDARY_MODS[k].kind === 'generic');

export function installCombat(loop = G.loop) {
  const death = new DeathScreen(); death.init();
  const stats = new StatsSystem(); stats.init();
  const combat = new Combat(); combat.init(death);
  const prog = new Progression(); prog.init();
  const streak = new KillStreak(); streak.init();
  const potions = new Potions(); potions.init();
  const potionDrops = new PotionDrops(); potionDrops.init();
  combat.deathScreen = death;
  loop.add('stats', ORDER.player + 1, (dt) => stats.update(dt));
  loop.add('potions', ORDER.player + 2, (dt) => { potions.update(dt); potionDrops.update(dt); });
  loop.add('combat', ORDER.combat, (dt, rdt) => combat.update(dt, rdt));
  loop.add('progression', ORDER.combat + 2, (dt, rdt) => { prog.update(dt, rdt); streak.update(dt); });
  loop.add('deathUi', ORDER.ui - 1.5, (rdt) => death.update(rdt), { real: true });
  G.events.on('game:ready', () => combat.projectiles.warmup());
  installWarmup();   // first-use warm-up of the kill pipeline under the first loading screen (src/combat/warmup.js)
  installDebug(combat);
  installDevSection(combat);
  return combat;
}

function summary(s) {
  if (!s) return null;
  const r = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
  return {
    level: s.level, maxHp: s.maxHp, armor: s.armor, resist: Object.fromEntries(Object.entries(s.resist).map(([k, v]) => [k, r(v, 3)])),
    dmgMin: r(s.dmgMin), dmgMax: r(s.dmgMax), dmgPct: r(s.dmgPct), aps: r(s.aps, 2), dps: s.dps, critChance: r(s.critChance), critDmg: r(s.critDmg),
    moveSpeed: r(s.moveSpeed, 2), resourceMax: s.resourceMax, resourceRegen: r(s.resourceRegen, 2), cdr: r(s.cdr, 3), lifeOnHit: s.lifeOnHit,
    lifeSteal: s.lifeSteal, lifeRegen: r(s.lifeRegen, 2), areaDmg: s.areaDmg, elementPct: s.elementPct, skillRanks: s.skillRanks,
    mods: [...s.mods], goldFind: s.goldFind, magicFind: s.magicFind, blockChance: s.blockChance, thorns: s.thorns, dmgVsElites: s.dmgVsElites,
    weaponType: s.weaponType,
  };
}

function installDebug(combat) {
  const d = G.debug;
  Object.assign(d, {
    /** Damage the hero through the full intake (armor/resist/block); opts.raw skips armor + block. */
    damagePlayer(n, opts = {}) {
      return combat.damage(G.player, { amount: n, element: opts.element || 'physical', scaled: true, faction: 'enemy', ignoreArmor: !!opts.raw, unblockable: !!opts.raw, source: opts.source || null });
    },
    heal() { const p = G.player; p.hp = p.maxHp; if (p.resourceKind === 'mana') p.resource = p.resourceMax; return p.hp; },
    addXp(n) { return G.progression.addXp(n, { raw: true, reason: 'debug' }); },
    addMod(id) { return G.stats.addMod(id); },
    removeMod(id) { return G.stats.removeMod(id); },
    stats() { return summary(G.player.stats); },
    /** Equip a generated item: equipItem('weapon', {rarity: 'rare', ilvl: 10}) or equipItem(slot, itemObject). */
    equipItem(slot, spec = {}) {
      const c = G.character;
      if (!c) return null;
      const item = spec && spec.uid ? spec : G.items.generate({ ilvl: spec.ilvl ?? G.player.level, rarity: spec.rarity || 'rare', slot: spec.type ? undefined : slot, type: spec.type, cls: G.player.cls, legendaryId: spec.legendaryId });
      // pass 3: through G.equipment (two-hander / off-hand / ring rules, model + stats events); the displaced item is
      // discarded like before (debug helper), the level requirement is ignored
      if (G.equipment) {
        const target = slot === 'ring' ? G.equipment.slotFor(item) : slot;
        const r = G.equipment.equip(item, target, { from: 'none', force: true, silent: true, bag: 'none' });
        return r.ok ? item : null;
      }
      const prev = c.equipment[slot];
      c.equipment[slot] = item;
      if (prev) G.events.emit('item:unequipped', { slot, item: prev });
      G.events.emit('item:equipped', { slot, item });
      return item;
    },
    spawnDummy(x, z, opts) { const p = G.player.pos; return combat.dummies.spawn(x ?? p.x + 4, z ?? p.z + 4, opts); },
    /** Ring of n dummies around the hero (r m). */
    spawnDummies(n = 8, r = 5, opts = {}) {
      const p = G.player.pos, out = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const s = G.nav ? G.nav.nearestWalkable(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.5, 4) : { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
        if (s) out.push(combat.dummies.spawn(s.x, s.z, opts));
      }
      return out.length;
    },
    clearDummies() { combat.dummies.clear(); },
    combat() { return { ...combat.counters, projectiles: combat.projectiles.count, telegraphs: combat.telegraphs.live.length, ground: combat.groundEffects.live.length, orbs: combat.orbs.live.length, statuses: combat.status.live.size, streak: G.killstreak.count, best: G.killstreak.best }; },
    killPlayer() { return combat.damage(G.player, { amount: G.player.hp * 10 + 1e5, scaled: true, ignoreArmor: true, unblockable: true }); },
    respawn(where) { return combat.player.respawn(where); },
  });
}

function installDevSection(combat) {
  const dev = G.dev;
  if (!dev || !dev.addSection) return;
  const S = dev.addSection('Combat');
  dev.addInfo(S, () => {
    const p = G.player;
    if (!p || !p.stats) return '—';
    const pr = G.progression;
    return `HP ${Math.ceil(p.hp)}/${p.maxHp} · ${p.resourceKind} ${Math.round(p.resource)}/${p.resourceMax}\n`
      + `Lv ${p.level} · XP ${pr.xpInLevel}/${pr.xpToNext} · potions ${G.potions.count} (cd ${G.potions.cd.toFixed(1)})\n`
      + `dmg ${p.stats.dmgMin.toFixed(1)}–${p.stats.dmgMax.toFixed(1)} ×${p.stats.dmgMult.toFixed(2)} · crit ${p.stats.critChance}%\n`
      + `armor ${p.armor} · block ${p.stats.blockChance}% · dps ${p.stats.dps}\n`
      + `streak ${G.killstreak.count} (best ${G.killstreak.best}) · kills ${combat.counters.kills} · proj ${combat.projectiles.count}\n`
      + `mods ${[...p.mods].join(', ') || '—'}`;
  });
  dev.addButton(S, 'Spawn 8 dummies', () => G.debug.spawnDummies(8, 5, { hp: Math.round(combat.scaling.monsterHp(G.player.level, 3)) }));
  dev.addButton(S, 'Spawn attacking dummy', () => G.debug.spawnDummy(undefined, undefined, { hp: 400, attack: { every: 2.2, r: 2.4, delay: 1.0 } }));
  dev.addButton(S, 'Clear dummies', () => G.debug.clearDummies());
  dev.addButton(S, 'Hurt me 25%', () => G.debug.damagePlayer(G.player.maxHp * 0.25, { raw: true }));
  dev.addButton(S, 'Heal', () => G.debug.heal());
  dev.addButton(S, '+1000 XP', () => G.debug.addXp(1000));
  dev.addButton(S, 'Level up', () => G.progression.setLevel(G.player.level + 1));
  dev.addButton(S, '+1 potion', () => G.potions.add(1));
  dev.addButton(S, 'Drop potion', () => G.potionDrops.spawn(G.player.pos.x + 1.5, G.player.pos.z + 1.5, 1));
  dev.addButton(S, 'Health orbs', () => combat.orbs.spawn(G.player.pos.x + 2, G.player.pos.z + 2, { count: 3 }));
  dev.addButton(S, 'Equip random rare', () => G.debug.equipItem(['weapon', 'helm', 'chest', 'gloves', 'boots', 'ring', 'amulet'][Math.floor(Math.random() * 7)], { rarity: 'rare' }));
  dev.addButton(S, 'Kill me', () => G.debug.killPlayer());
  dev.addSelect(S, 'Toggle mod', [{ value: '', label: '— generic mod —' }, ...GENERIC_MODS.map((m) => ({ value: m, label: m }))], (v) => {
    if (!v) return;
    if (G.player.mods.has(v)) G.stats.removeMod(v); else G.stats.addMod(v);
    G.ui.toast(`${v}: ${G.player.mods.has(v) ? 'on' : 'off'}`);
  });
}
