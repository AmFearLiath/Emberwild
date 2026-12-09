// Equipment (Brief #35, #82; pass-3 contract "G.inventory / G.equipment / G.stash"): the 11 paper-doll slots of the
// active character (`character.equipment`, {slot: item}). Rules: a two-handed weapon occupies `weapon` and blocks
// `offhand` (equipping one moves the off-hand to the bag, or fails when there is no room); two ring slots; reqLevel above
// the hero's level cannot be equipped. Any class can use anything.
// Every change emits item:unequipped / item:equipped {slot, item} (the player model mirrors weapon / offhand / helm /
// chest / shoulders, G.stats recomputes) and inventory:changed.
import { G } from '../core/G.js';

export const EQUIP_SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'shoulders', 'gloves', 'boots', 'belt', 'ring1', 'ring2', 'amulet'];
/** Display names of the paper-doll slots. */
export const SLOT_LABELS = {
  weapon: 'Main Hand', offhand: 'Off-Hand', helm: 'Helm', chest: 'Chest Armor', shoulders: 'Shoulders', gloves: 'Gloves',
  boots: 'Boots', belt: 'Belt', ring1: 'Left Ring', ring2: 'Right Ring', amulet: 'Amulet',
};

/** Item slot ('ring') → paper-doll slots it can go into. */
export function slotsForItem(item) {
  if (!item) return [];
  if (item.slot === 'ring') return ['ring1', 'ring2'];
  return EQUIP_SLOTS.includes(item.slot) ? [item.slot] : [];
}

export class Equipment {
  constructor(inventory) {
    this.inventory = inventory;   // G.inventory (displaced items go to the bag)
    this.slots = EQUIP_SLOTS;
    this.lastReason = '';
  }

  /** The live {slot: item} object of the active character. */
  get data() {
    const c = G.character;
    if (!c) return {};
    if (!c.equipment || typeof c.equipment !== 'object') c.equipment = {};
    return c.equipment;
  }

  get(slot) { return this.data[slot] || null; }

  /** Equipped items as [{slot, item}]. */
  list() { return EQUIP_SLOTS.filter((s) => this.data[s]).map((s) => ({ slot: s, item: this.data[s] })); }

  /** Which slot holds this uid (or null). */
  slotOf(uid) {
    const d = this.data;
    for (const s of EQUIP_SLOTS) if (d[s] && d[s].uid === uid) return s;
    return null;
  }

  /** Hero level used for requirements. */
  level() { return (G.player && G.player.level) || (G.character && G.character.level) || 1; }

  /** Why an item cannot go into a slot ('' when it can). */
  reasonFor(item, slot) {
    if (!item) return 'Nothing to equip';
    const ok = slotsForItem(item);
    if (!ok.length) return 'This item cannot be equipped';
    if (slot && !ok.includes(slot)) return `${item.name} does not fit there`;
    if ((item.reqLevel || 1) > this.level()) return `Requires level ${item.reqLevel}`;
    return '';
  }

  /** Can `item` be equipped in `slot` (default: its natural slot)? Sets lastReason. */
  canEquip(item, slot) {
    this.lastReason = this.reasonFor(item, slot || this.slotFor(item));
    return !this.lastReason;
  }

  /** Default target slot of an item: rings take the first empty ring slot (else the left ring). */
  slotFor(item) {
    const s = slotsForItem(item);
    if (!s.length) return null;
    if (s.length > 1) return s.find((x) => !this.data[x]) || s[0];
    return s[0];
  }

  /**
   * Items an equip into `slot` would displace: the current occupant, the off-hand next to a new two-hander, the
   * two-hander when an off-hand goes in. → [{slot, item}]
   */
  displacedBy(item, slot) {
    const d = this.data;
    const out = [];
    if (d[slot] && d[slot].uid !== item.uid) out.push({ slot, item: d[slot] });
    if (slot === 'weapon' && item.hands === 2 && d.offhand) out.push({ slot: 'offhand', item: d.offhand });
    if (slot === 'offhand' && d.weapon && d.weapon.hands === 2) out.push({ slot: 'weapon', item: d.weapon });
    return out;
  }

  /**
   * Equip an item. opts:
   *   from: 'bag' (default: when the item sits in the bag it is taken out of it) | 'none' (caller holds it)
   *   bag: which displaced items go into the bag — 'all' (default), 'extra' (all but the slot's own previous item),
   *        'none' (caller places them; returned in `swapped`)
   *   force: ignore the level requirement (debug)
   *   silent: no failure toast / sound
   * → {ok, swapped: [items not placed by equip], displaced: [{slot, item}], reason}
   */
  equip(item, slot, opts = {}) {
    const res = { ok: false, swapped: [], displaced: [], reason: '' };
    if (!G.character || !item) { res.reason = 'No character'; return res; }
    slot = slot || this.slotFor(item);
    const reason = opts.force ? (slotsForItem(item).includes(slot) ? '' : 'Wrong slot') : this.reasonFor(item, slot);
    if (reason) { res.reason = reason; this._fail(reason, opts); return res; }
    if (this.data[slot] && this.data[slot].uid === item.uid) { res.ok = true; return res; }

    const inv = this.inventory;
    const bagEntry = opts.from === 'none' ? null : inv.find(item.uid);
    if (bagEntry) inv.grid.remove(item.uid);
    const displaced = this.displacedBy(item, slot);
    const bagMode = opts.bag || 'all';
    const toBag = displaced.filter((d, i) => bagMode === 'all' || (bagMode === 'extra' && !(i === 0 && d.slot === slot)));
    const placed = [];
    let failed = false;
    for (const d of toBag) {
      // the first displaced item prefers the cell the new item came from
      const okHere = bagEntry && placed.length === 0 && inv.grid.canPlace(d.item, bagEntry.x, bagEntry.y) && inv.grid.place(d.item, bagEntry.x, bagEntry.y);
      if (okHere || inv.grid.add(d.item)) placed.push(d.item);
      else { failed = true; break; }
    }
    if (failed) {
      for (const it of placed) inv.grid.remove(it.uid);
      if (bagEntry) inv.grid.place(item, bagEntry.x, bagEntry.y);
      res.reason = 'Not enough room in your inventory';
      this._fail(res.reason, opts);
      return res;
    }
    const d = this.data;
    for (const x of displaced) delete d[x.slot];
    d[slot] = item;
    res.ok = true;
    res.displaced = displaced;
    res.swapped = displaced.map((x) => x.item).filter((it) => !placed.includes(it));
    for (const x of displaced) G.events.emit('item:unequipped', { slot: x.slot, item: x.item });
    G.events.emit('item:equipped', { slot, item });
    G.events.emit('inventory:changed', { reason: 'equip' });
    return res;
  }

  /**
   * Take an item off. opts: bag (default true: put it in the bag, at (x, y) when given, else auto; fails when full),
   * silent. → the item, or null when the slot is empty / the bag is full.
   */
  unequip(slot, opts = {}) {
    const d = this.data;
    const item = d[slot];
    if (!item) return null;
    if (opts.bag !== false) {
      const g = this.inventory.grid;
      const ok = Number.isInteger(opts.x) ? g.place(item, opts.x, opts.y) : g.add(item);
      if (!ok) { this._fail('Not enough room in your inventory', opts); return null; }
    }
    delete d[slot];
    G.events.emit('item:unequipped', { slot, item });
    G.events.emit('inventory:changed', { reason: 'unequip' });
    return item;
  }

  /** Normalise the save: legacy 'ring' key (debug equipItem) → ring1/ring2, unknown keys dropped into the bag. */
  normalize() {
    const c = G.character;
    if (!c || !c.equipment) return;
    const d = c.equipment;
    for (const k of Object.keys(d)) {
      if (EQUIP_SLOTS.includes(k)) { if (!d[k]) delete d[k]; continue; }
      const it = d[k];
      delete d[k];
      if (!it) continue;
      if (k === 'ring' || it.slot === 'ring') {
        const target = !d.ring1 ? 'ring1' : !d.ring2 ? 'ring2' : null;
        if (target) { d[target] = it; continue; }
      }
      if (!this.inventory.grid.add(it)) G.stash?.add(it);
    }
  }

  _fail(reason, opts) {
    this.lastReason = reason;
    if (opts.silent) return;
    G.ui?.toast?.(reason);
    G.audio?.play?.('ui_error');
  }
}
