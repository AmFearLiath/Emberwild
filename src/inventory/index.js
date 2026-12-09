// Inventory pass wiring (Brief #9, #81–#83, #87; pass-3 contract): G.inventory (10 × 6 bag), G.equipment (11 slots),
// G.stash (shared tabs), the G.gold / G.materials accessors, save persistence (debounced write on every change), the
// class starter gear as real items, debug hooks (give, fillInventory, openStash …), the F2 'Inventory' section and the UI.
// One call from main.js: installInventory(loop) — after installDebug so `G.debug.give` is ours.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { Inventory } from './inventory.js';
import { Equipment, EQUIP_SLOTS } from './equipment.js';
import { Stash } from './stash.js';
import { startingGear, makeRng, gearPower, RARITIES } from '../items/itemGen.js';
import { installInventoryUI } from '../ui/inventory/index.js';
import { Upgrades } from './upgrades.js';

const SAVE_DELAY = 0.75;   // s after the last change → one save write

export function installInventory(loop = G.loop) {
  const inventory = new Inventory();
  const equipment = new Equipment(inventory);
  const stash = new Stash();
  inventory.equipment = equipment;
  G.inventory = inventory;
  G.equipment = equipment;
  G.stash = stash;
  defineWallet();

  const sys = new InventorySystem(inventory, equipment, stash);
  sys.init();
  new Upgrades().init();   // G.upgrades: green ▲ markers on ground labels / bag items (pass 3 lead)
  loop.add('inventory', ORDER.ui - 0.6, (rdt) => sys.update(rdt), { real: true });
  installDebug(sys);
  installInventoryUI();
  installDevSection(sys);
  return sys;
}

/** G.gold (number, setter emits gold:changed) and G.materials ({scrap, dust, embers}) of the active character. */
function defineWallet() {
  Object.defineProperty(G, 'gold', {
    configurable: true, enumerable: true,
    get() { return G.inventory ? G.inventory.gold : 0; },
    set(v) { if (G.character && G.inventory) G.inventory.addGold(Math.max(0, Math.floor(v)) - G.inventory.gold, 'set'); },
  });
  Object.defineProperty(G, 'materials', {
    configurable: true, enumerable: true,
    get() {
      const c = G.character;
      if (!c) return { scrap: 0, dust: 0, embers: 0 };
      if (!c.materials) c.materials = { scrap: 0, dust: 0, embers: 0 };
      return c.materials;
    },
  });
}

class InventorySystem {
  constructor(inventory, equipment, stash) {
    this.inventory = inventory;
    this.equipment = equipment;
    this.stash = stash;
    this._char = null;
    this._saveT = -1;
    this.saves = 0;
  }

  init() {
    const dirty = () => { this._saveT = SAVE_DELAY; };
    for (const ev of ['inventory:changed', 'item:equipped', 'item:unequipped', 'gold:changed', 'stash:changed', 'materials:changed']) G.events.on(ev, dirty);
    G.events.on('area:enter', () => this.bind());
    // the item on the cursor is never lost: a save while dragging stores it, the next load puts it back into the bag
    G.save.addWriter((c) => {
      const hand = G.ui && G.ui.inventory && G.ui.inventory.drag && G.ui.inventory.drag.hand;
      if (hand && hand.item && c === G.character) c.cursorItem = hand.item; else delete c.cursorItem;
    });
  }

  /** The active character changed (new game / continue): repair its data, give real starter gear, preload icons. */
  bind() {
    const c = G.character;
    if (!c || c === this._char) return;
    this._char = c;
    if (!Array.isArray(c.inventory)) c.inventory = [];
    if (!c.equipment || typeof c.equipment !== 'object') c.equipment = {};
    if (!c.materials) c.materials = { scrap: 0, dust: 0, embers: 0 };
    for (const k of ['scrap', 'dust', 'embers']) c.materials[k] = Math.max(0, c.materials[k] | 0);
    c.gold = Math.max(0, Math.floor(c.gold || 0));
    this.stash.sanitize();
    const lost = this.inventory.grid.sanitize();
    for (const it of lost) if (this.stash.add(it) < 0) console.warn('[inventory] no room for', it.name);
    this.equipment.normalize();
    if (c.cursorItem) {
      const it = c.cursorItem;
      delete c.cursorItem;
      if (!this.inventory.find(it.uid) && !this.equipment.slotOf(it.uid) && !this.stash.find(it.uid)) {
        if (!this.inventory.add(it)) this.stash.add(it);
      }
    }
    this.giveStarterGear(c);
    G.events.emit('inventory:changed', { reason: 'bind' });
    G.ui?.inventory?.preload?.();
  }

  /**
   * Starter gear as real items (Brief #35): until now the stats system filled empty starter slots with a phantom copy
   * and the model showed the starter visuals. A character gets its class starting gear once (`gearInit`); afterwards
   * an empty slot is really empty (stats.js reads `gearInit`).
   */
  giveStarterGear(c) {
    if (c.gearInit) return;
    c.gearInit = true;
    let gear = {};
    // same seed as the stats system's former phantom starter items → identical base rolls (calibrated TTK unchanged)
    try { gear = startingGear(c.cls, makeRng('starter:' + c.cls)); } catch (e) { gear = {}; }
    const eq = c.equipment;
    for (const slot of Object.keys(gear)) {
      if (eq[slot]) continue;
      if (slot === 'offhand' && eq.weapon && eq.weapon.hands === 2) continue;
      eq[slot] = gear[slot];
      G.events.emit('item:equipped', { slot, item: gear[slot], starter: true });
    }
    G.stats?.compute?.();
  }

  update(realDt) {
    if (G.character !== this._char && G.character && G.state !== 'menu') this.bind();
    if (this._saveT >= 0) {
      this._saveT -= realDt;
      if (this._saveT < 0 && G.character && G.state !== 'menu') { G.save.write('inventory'); this.saves++; }
    }
  }

  /** Persist right now (tests, transactions). */
  flush() { this._saveT = -1; if (G.character) G.save.write('inventory'); }
}

// ------------------------------------------------------------------------------------------------- debug hooks
const FILL_PLAN = [
  { type: 'axe2h', rarity: 'legendary' }, { type: 'sword1h', rarity: 'rare' }, { type: 'shield', rarity: 'unique' },
  { type: 'chest', rarity: 'rare' }, { type: 'helm', rarity: 'magic' }, { type: 'staff', rarity: 'magic' },
  { type: 'shoulders', rarity: 'legendary' }, { type: 'gloves', rarity: 'common' }, { type: 'boots', rarity: 'rare' },
  { type: 'dagger', rarity: 'magic' }, { type: 'wand', rarity: 'common' }, { type: 'belt', rarity: 'rare' },
  { type: 'ring', rarity: 'unique' }, { type: 'ring', rarity: 'magic' }, { type: 'amulet', rarity: 'legendary' },
  { type: 'helm', rarity: 'legendary' }, { type: 'amulet', rarity: 'rare' }, { type: 'ring', rarity: 'common' },
];
const SET_PLAN = {
  weapon: { type: 'sword1h', rarity: 'rare' }, offhand: { type: 'shield', rarity: 'magic' }, helm: { type: 'helm', rarity: 'legendary' },
  chest: { type: 'chest', rarity: 'rare' }, shoulders: { type: 'shoulders', rarity: 'rare' }, gloves: { type: 'gloves', rarity: 'magic' },
  boots: { type: 'boots', rarity: 'rare' }, belt: { type: 'belt', rarity: 'common' }, ring1: { type: 'ring', rarity: 'rare' },
  ring2: { type: 'ring', rarity: 'magic' }, amulet: { type: 'amulet', rarity: 'unique' },
};

function genItem(spec = {}, rng) {
  const lvl = G.player?.level || 1;
  const rarity = spec.rarity === 'random' ? undefined : (spec.rarity || (spec.legendaryId ? 'legendary' : spec.uniqueId ? 'unique' : 'rare'));
  return G.items.generate({
    ilvl: spec.ilvl ?? lvl, rarity, slot: spec.type ? undefined : (spec.slot === 'ring1' || spec.slot === 'ring2' ? 'ring' : spec.slot),
    type: spec.type, cls: spec.cls ?? G.player?.cls, legendaryId: spec.legendaryId, uniqueId: spec.uniqueId, magicFind: spec.magicFind, rng,
  });
}

function installDebug(sys) {
  const d = G.debug;
  const inv = sys.inventory, eqp = sys.equipment, stash = sys.stash;
  /** Put an item in the bag; when it is full: the stash, else the ground in front of the hero. → where it went */
  const stow = (item) => {
    if (inv.add(item)) return 'bag';
    if (stash.add(item) >= 0) { G.ui?.toast?.(`Inventory full — ${item.name} went to the stash`); return 'stash'; }
    if (G.loot?.drop && G.player) { G.loot.drop(item, G.player.pos.x + 1, G.player.pos.z + 1); return 'ground'; }
    return null;
  };
  Object.assign(d, {
    /**
     * give(spec | item | rarity string, {equip}) — generate item(s) into the BAG (pass 3; the bag replaces the old
     * equip-on-give). spec: {slot, type, rarity ('random' rolls it; default rare), ilvl, legendaryId, uniqueId, count, equip}.
     * Returns the item (or an array when count > 1).
     */
    give(spec = {}, opts = {}) {
      if (!G.character) return null;
      if (typeof spec === 'string') spec = RARITIES.includes(spec) ? { rarity: spec } : { type: spec };
      const items = spec && spec.uid ? [spec] : Array.from({ length: Math.max(1, spec.count | 0 || 1) }, () => genItem(spec));
      for (const it of items) {
        if (spec.equip || opts.equip) {
          const r = eqp.equip(it, spec.slot && EQUIP_SLOTS.includes(spec.slot) ? spec.slot : eqp.slotFor(it), { from: 'none', force: true, silent: true });
          if (r.ok) continue;
        }
        stow(it);
      }
      return items.length === 1 ? items[0] : items;
    },
    /** Fill the bag with a mixed, seeded set (every rarity, every slot, two-handers). opts: {equip: full set first, ilvl, seed, clear} */
    fillInventory(opts = {}) {
      if (!G.character) return null;
      const rng = makeRng('fill:' + (opts.seed ?? 7));
      if (opts.clear) inv.grid.clear();
      if (opts.equip) d.equipSet({ ilvl: opts.ilvl, seed: opts.seed });
      let added = 0;
      for (const p of FILL_PLAN) {
        const it = genItem({ ...p, ilvl: opts.ilvl ?? Math.max(4, G.player?.level || 1) }, rng);
        if (inv.add(it)) added++;
      }
      return { added, items: inv.count, free: inv.freeCells() };
    },
    /** Equip a complete seeded set (all 11 slots). Old gear goes to the bag when it fits, else it is discarded. */
    equipSet(opts = {}) {
      if (!G.character) return null;
      const rng = makeRng('set:' + (opts.seed ?? 3));
      const out = {};
      for (const [slot, p] of Object.entries(SET_PLAN)) {
        const it = genItem({ ...p, ilvl: opts.ilvl ?? Math.max(4, G.player?.level || 1) }, rng);
        it.reqLevel = Math.min(it.reqLevel, G.player?.level || 1);
        const r = eqp.equip(it, slot, { from: 'none', force: true, silent: true, bag: 'none' });
        if (r.ok) out[slot] = it.name;
      }
      return out;
    },
    openStash() { return G.ui ? G.ui.open('stash') : false; },
    openInventory() { return G.ui ? G.ui.open('inventory') : false; },
    clearInventory() { return inv.grid.clear().length; },
    addGold(n = 1000) { return inv.addGold(n, 'debug'); },
    addMaterials(n = 10) {
      const m = G.materials;
      m.scrap += n; m.dust += n; m.embers += Math.ceil(n / 3);
      G.events.emit('materials:changed', { materials: m });
      return { ...m };
    },
    /** Snapshot for tests: bag entries, equipped slots, stash sizes, gold, materials, item power. */
    inventory() {
      const c = G.character;
      if (!c) return null;
      return {
        bag: inv.items.map((e) => ({ uid: e.item.uid, name: e.item.name, rarity: e.item.rarity, type: e.item.type, x: e.x, y: e.y, w: e.item.w, h: e.item.h })),
        equipment: Object.fromEntries(EQUIP_SLOTS.map((s) => [s, eqp.get(s) ? { uid: eqp.get(s).uid, name: eqp.get(s).name, visual: eqp.get(s).visual?.model } : null])),
        stash: stash.tabs.map((t) => t.length), stashUids: stash.tabs.map((t) => t.map((e) => e.item.uid)),
        gold: inv.gold, materials: { ...G.materials }, free: inv.freeCells(), power: gearPower(c.equipment), saves: sys.saves,
      };
    },
    equipFromBag(uid, slot) { const e = inv.find(uid); return e ? eqp.equip(e.item, slot) : { ok: false, reason: 'not in bag' }; },
    unequipSlot(slot) { return eqp.unequip(slot); },
    flushSave() { sys.flush(); return true; },
    /** Wear every bag item that is an upgrade by item power (G.upgrades; the balance bot's rule) → number equipped. */
    equipUpgrades() {
      if (!G.character || !G.upgrades) return 0;
      let n = 0, changed = true;
      while (changed) {
        changed = false;
        for (const e of inv.items.slice()) {
          if (!G.upgrades.isUpgrade(e.item)) continue;
          if (eqp.equip(e.item, G.upgrades.info(e.item).slot, { silent: true }).ok) { n++; changed = true; }
        }
      }
      return n;
    },
  });
}

function installDevSection(sys) {
  const dev = G.dev;
  if (!dev || !dev.addSection) return;
  const S = dev.addSection('Inventory');
  dev.addInfo(S, () => {
    if (!G.character) return '—';
    const inv = sys.inventory;
    const m = G.materials;
    const sc = G.combat && G.combat.scaling;
    const lvl = (G.player && G.player.level) || 1;
    const pw = gearPower(G.character.equipment);
    const ups = inv.items.filter((e) => G.upgrades && G.upgrades.isUpgrade(e.item)).length;
    return `bag ${inv.count} items (${ups} upgrades ▲) · ${inv.freeCells()} free cells · stash ${sys.stash.size} items in ${sys.stash.count} tabs\n`
      + `gold ${inv.gold} · scrap ${m.scrap} · dust ${m.dust} · embers ${m.embers}\n`
      + (sc ? `item power ${pw} / expected ${sc.expectedPower(lvl)} at L${lvl} · elite life ×${sc.eliteHpMul('rare', undefined, pw, lvl).toFixed(2)} · monster curve '${sc.GEAR.mode}'` : `item power ${pw}`);
  });
  dev.addButton(S, 'Open inventory (I)', () => G.ui.open('inventory'));
  dev.addButton(S, 'Open stash', () => G.ui.open('stash'));
  dev.addButton(S, 'Fill inventory', () => G.debug.fillInventory({ seed: Math.floor(Math.random() * 999) }));
  dev.addButton(S, 'Equip full set', () => G.debug.equipSet({ seed: Math.floor(Math.random() * 999) }));
  dev.addSelect(S, 'Give item', [{ value: '', label: '— rarity —' }, ...RARITIES.map((r) => ({ value: r, label: r }))], (v) => { if (v) G.debug.give({ rarity: v }); });
  dev.addButton(S, 'Give two-hander', () => G.debug.give({ type: ['sword2h', 'axe2h', 'maul2h', 'scythe', 'staff'][Math.floor(Math.random() * 5)], rarity: 'rare' }));
  dev.addButton(S, 'Sort bag', () => sys.inventory.sort());
  dev.addButton(S, 'Clear bag', () => G.debug.clearInventory());
  dev.addButton(S, '+1000 gold', () => G.debug.addGold(1000));
  dev.addButton(S, '+10 materials', () => G.debug.addMaterials(10));
  dev.addButton(S, 'Equip all upgrades ▲', () => G.debug.equipUpgrades());
  dev.addToggle(S, 'Monster curve: found gear', () => G.combat?.scaling?.GEAR.mode === 'found', (v) => G.combat?.scaling?.setGearMode(v ? 'found' : 'starter'));
}
