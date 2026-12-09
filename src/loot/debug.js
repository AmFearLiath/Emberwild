// Loot debug API (ARCHITECTURE §17) + F2 dev panel section "Loot".
//   G.debug.dropItem(spec)      spec {rarity, slot, type, mod, legendaryId, uniqueId, ilvl, x, z} | item → ground record summary
//   G.debug.dropLegendary(mod)  a legendary carrying that legendary mod (random legendary without a mod)
//   G.debug.dropUnique(id?)     a unique (random without an id)
//   G.debug.dropGold(n)         a gold pile of n gold in front of the hero
//   G.debug.lootRain(n, opts)   n random drops rain down around the hero ({radius, rarityMult, gold})
//   G.debug.lootInfo()          ground counts, beams, labels, draw calls, counters
//   G.debug.pickupAll()         every ground item into the bag (as far as it fits) + all gold
//   G.debug.clearLoot() · lootFilter(on) · showItems(on) · resetLootSlowMo()
//   G.debug.forceNextDrop(spec | item | [...]) the next hero-side kill also drops these (real kill path)
//   G.debug.lootRolls(n)        roll the kill drop table n times per kill (balance bot time compression)
import { G } from '../core/G.js';
import { LEGENDARIES } from '../data/items/legendaries.js';
import { UNIQUES } from '../data/items/uniques.js';
import { addToInventory } from './inventoryBridge.js';

function front(dist = 2.4) {
  const p = G.player;
  return { x: p.pos.x + Math.sin(p.rot) * dist, z: p.pos.z + Math.cos(p.rot) * dist };
}

function summary(rec) {
  if (!rec) return null;
  return { id: rec.id, kind: rec.kind, name: rec.item ? rec.item.name : `${rec.amount} gold`, rarity: rec.rarity, uid: rec.item ? rec.item.uid : null,
    mod: rec.item?.legendary?.mod || null, tx: +rec.tx.toFixed(2), tz: +rec.tz.toFixed(2) };
}

/** Legendary id for a mod (prefers one the hero's class can use). */
export function legendaryForMod(mod, cls) {
  const all = LEGENDARIES.filter((l) => l.mod === mod);
  if (!all.length) return null;
  return (all.find((l) => !l.cls || l.cls === cls) || all[0]).id;
}

export function installLootDebug(loot) {
  const d = G.debug;
  Object.assign(d, {
    loot,
    dropItem(spec = {}) {
      const p = G.player;
      if (!p || !G.items) return null;
      let item = spec && spec.uid ? spec : null;
      if (!item && spec.rarity === 'unique' && !spec.uniqueId) {
        // a unique the hero's class can use (uniques have a minimum level: lift the item level to it)
        const pool = UNIQUES.filter((u) => !u.cls || u.cls === p.cls);
        const u = (pool.length ? pool : UNIQUES)[Math.floor(Math.random() * (pool.length || UNIQUES.length))];
        spec = { ...spec, uniqueId: u.id, ilvl: Math.max(spec.ilvl ?? p.level, u.minLevel || 1) };
      } else if (!item && spec.uniqueId) {
        const u = UNIQUES.find((q) => q.id === spec.uniqueId);
        if (u) spec = { ...spec, ilvl: Math.max(spec.ilvl ?? p.level, u.minLevel || 1) };
      }
      if (!item) {
        const legendaryId = spec.legendaryId || (spec.mod ? legendaryForMod(spec.mod, p.cls) : undefined);
        item = G.items.generate({
          ilvl: spec.ilvl ?? Math.max(1, p.level), rarity: spec.rarity, slot: spec.slot, type: spec.type, legendaryId, uniqueId: spec.uniqueId,
          cls: spec.cls === null ? undefined : (spec.cls || p.cls), magicFind: spec.magicFind, rarityMult: spec.rarityMult,
        });
      }
      const at = Number.isFinite(spec.x) ? { x: spec.x, z: spec.z } : front(spec.dist ?? 2.4);
      return summary(loot.drop(item, at.x, at.z, { fromX: p.pos.x, fromZ: p.pos.z, noEvent: !!spec.noEvent }));
    },
    dropLegendary(mod, opts = {}) {
      if (!mod) return d.dropItem({ rarity: 'legendary', ...opts });
      const id = legendaryForMod(mod, G.player?.cls);
      if (!id) { console.warn('[loot] no legendary with mod', mod); return null; }
      return d.dropItem({ legendaryId: id, ...opts });
    },
    dropUnique(id, opts = {}) {
      const u = id ? UNIQUES.find((q) => q.id === id) : null;
      return d.dropItem({ rarity: 'unique', uniqueId: u ? u.id : undefined, ...opts });
    },
    dropGold(n = 50, opts = {}) {
      const p = G.player;
      const at = Number.isFinite(opts.x) ? { x: opts.x, z: opts.z } : front(opts.dist ?? 2);
      return summary(loot.dropGold(n, at.x, at.z, { fromX: p.pos.x, fromZ: p.pos.z }));
    },
    /** n random drops rain around the hero (radius 9 m), spread over ~1.5 s; every 6th is a gold pile. */
    lootRain(n = 60, opts = {}) {
      const p = G.player;
      if (!p || !G.items) return 0;
      const R = opts.radius ?? 9;
      const lvl = Math.max(1, p.level);
      let made = 0;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
        let x = p.pos.x + Math.cos(a) * r, z = p.pos.z + Math.sin(a) * r;
        const s = G.nav ? G.nav.nearestWalkable(x, z, 0.35, 4) : { x, z };
        if (!s) continue;
        x = s.x; z = s.z;
        const delay = (i / Math.max(1, n)) * (opts.dur ?? 1.6) + Math.random() * 0.1;
        const gold = opts.gold ?? 6;
        if (gold && i % gold === gold - 1) loot.dropGold(Math.round(5 + Math.random() * 40 * lvl * 0.3), x, z, { rain: true, delay });
        else loot.drop(G.items.generate({ ilvl: lvl, rarityMult: opts.rarityMult ?? 2.5, cls: p.cls }), x, z, { rain: true, delay, noEvent: opts.events === false });
        made++;
      }
      return made;
    },
    lootInfo: () => loot.info(),
    pickupAll() {
      let n = 0;
      for (const rec of loot.items.slice()) if (loot.pickup(rec.id)) n++;
      for (const rec of loot.golds.slice()) if (loot.pickup(rec.id)) n++;
      return n;
    },
    clearLoot() { loot.clear(); return true; },
    /** Fill the bag with small items (through the same add path the loot uses) → number added. */
    fillBag(type = 'ring') {
      let n = 0;
      for (let i = 0; i < 80; i++) { if (!addToInventory(G.items.generate({ ilvl: 2, rarity: 'common', type }))) break; n++; }
      return n;
    },
    lootFilter(on) { loot.filter = on === undefined ? (loot.filter === 'hideCommon' ? 'all' : 'hideCommon') : (on ? 'hideCommon' : 'all'); return loot.filter; },
    showItems(on = true) { loot.showAll = on; return loot.showAll; },
    resetLootSlowMo() { loot.lastSlowMo = -1e9; return true; },
    /**
     * forceNextDrop(spec | item | [..]) — the NEXT hero-side kill also drops these items through the normal kill path
     * (rollDrops result + these; corpse fling, beams, sounds, legendary event). spec as dropItem: {rarity, slot, type, mod,
     * legendaryId, uniqueId, ilvl}. Returns the queued items. (Pass-3 acceptance: "a legendary drops from a kill".)
     */
    forceNextDrop(spec = {}) {
      const p = G.player;
      const specs = Array.isArray(spec) ? spec : [spec];
      const items = specs.map((sp) => {
        if (sp && sp.uid) return sp;
        const legendaryId = sp.legendaryId || (sp.mod ? legendaryForMod(sp.mod, p?.cls) : undefined);
        return G.items.generate({ ilvl: sp.ilvl ?? Math.max(1, p?.level || 1), rarity: sp.rarity, slot: sp.slot, type: sp.type, legendaryId, uniqueId: sp.uniqueId, cls: p?.cls });
      });
      loot.forceNext.push(...items);
      return items;
    },
    /** Test / tuning: roll the kill drop table n times per kill (balance bot time compression). */
    lootRolls(n = 1) { loot.rollsPerKill = Math.max(1, n | 0); return loot.rollsPerKill; },
  });

  if (!G.dev || !G.dev.addSection) return;
  const S = G.dev.addSection('Loot');
  G.dev.addInfo(S, () => {
    const i = loot.info();
    const c = i.counters;
    return `ground ${i.items} items · ${i.golds} gold · beams ${i.beams}\n`
      + `labels ${i.labels} · loot draw calls ${i.drawCalls}\n`
      + `dropped ${c.dropped} · picked ${c.picked} · full ×${c.full}\n`
      + `gold picked ${c.goldAmount} · purse ${G.character ? G.character.gold : 0}\n`
      + `legendary events ${c.events} · slow-mo ${c.slowMo}\n`
      + `filter ${i.filter} · show all ${i.showAll ? 'on' : 'off'}`;
  });
  for (const r of ['common', 'magic', 'rare', 'legendary', 'unique']) G.dev.addButton(S, `Drop ${r}`, () => d.dropItem({ rarity: r }));
  const mods = [...new Set(LEGENDARIES.map((l) => l.mod))];
  G.dev.addSelect(S, 'Drop legendary', [{ value: '', label: '— legendary mod —' }, ...mods.map((m) => ({ value: m, label: m }))], (v) => { if (v) d.dropLegendary(v); });
  G.dev.addButton(S, 'Drop 250 gold', () => d.dropGold(250));
  G.dev.addButton(S, 'Loot rain 50', () => d.lootRain(50));
  G.dev.addButton(S, 'Loot rain 200', () => d.lootRain(200, { radius: 14 }));
  G.dev.addButton(S, 'Pick up all', () => d.pickupAll());
  G.dev.addButton(S, 'Clear ground loot', () => d.clearLoot());
  G.dev.addToggle(S, 'Hide common items', () => loot.filter === 'hideCommon', (v) => { loot.filter = v ? 'hideCommon' : 'all'; });
  G.dev.addToggle(S, 'Show all labels', () => loot.showAllToggle, (v) => { loot.showAll = v; });
  G.dev.addButton(S, 'Reset slow-mo cooldown', () => d.resetLootSlowMo());
}
