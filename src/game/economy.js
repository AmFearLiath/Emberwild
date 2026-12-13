// Economy services (Brief #84–#87, pass-5 contract "economy"): G.economy — the merchant (Mirela Sorn: potions, town
// portal scrolls, a small seeded rotating stock, selling, buy-back, gambling), the blacksmith (Aldric Venn: salvage →
// materials, repair, reroll one affix for gold + materials) and the healer (Sister Oda: restore life, refill potions,
// talent respec for gold). Prices / yields / odds: src/items/economy.js + src/data/economy.js.
// Every call returns {ok, reason?, ...} and never throws; failures play ui_error and toast the reason.
// State lives on the save character (persisted with it): character.scrolls, character.economy
//   {stock: {key, level, t, entries: [{item, x, y}]}, buyback: [{item, price}], rot, gambles, freeRefill, counters}.
//
//   G.economy.buy(entry)            entry: 'potion' | 'scroll' | stock item uid | {uid} | {kind: 'potion'|'scroll', n}
//   G.economy.sell(uid | item)      bag item (or an item already taken off the cursor) → gold
//   G.economy.buyback(uid)          rebuy one of the last sold items for what was paid · sellAll('common')
//   G.economy.salvage(uid)          → {ok, mats: {scrap, dust, embers}}   salvageAll('common' | 'magic' | …)
//   G.economy.repair(uid | 'all')   → {ok, cost, n}
//   G.economy.reroll(uid, index)    → {ok, before, after, cost}   (uniques / commons refused)
//   G.economy.gamble(slot)          slot: GAMBLE_OPTIONS id ('weapon1h', 'helm', 'ring', …) → {ok, item, cost}
//   G.economy.heal() · refillPotions() · respec()
//   G.economy.useScroll() → bool (the portal system consumes a scroll with it) · scrolls (getter)
//   G.economy.prices() · stock() · buybackList() · repairAllCost() · damaged()
// Events: 'economy:changed' {action}, 'scrolls:changed' {count}, plus the inventory's gold / materials / inventory events.
import { G } from '../core/G.js';
import { makeRng } from '../items/prng.js';
import { generate, gamble as gambleItem, rerollAffix, canReroll } from '../items/itemGen.js';
import { itemPower } from '../items/itemStats.js';
import { sellValue, buyValue, repairCost, salvage as salvageYield, rerollCost, gambleCost } from '../items/economy.js';
import { potionPrice, scrollPrice, POTION_CAP, GAMBLE_OPTIONS } from '../data/economy.js';
import { respecCost } from '../data/talents.js';
import { getDifficulty } from '../data/difficulty.js';
import { Grid } from '../inventory/grid.js';
import { affixText } from '../items/tooltip.js';

export const SCROLL_START = 3;
export const SCROLL_CAP = 20;
export const BUYBACK_MAX = 8;
export const STOCK_COLS = 10;
export const STOCK_ROWS = 6;
const STOCK_REFRESH_S = 6 * 60;   // stock rotates when the hero comes back to town after 6 min of play (or a new level)
const STOCK_PLAN = ['rare', 'magic', 'magic', 'rare', 'magic', 'magic', 'rare', 'magic', 'magic', 'magic', 'rare', 'magic'];

export class Economy {
  constructor() {
    this.counters = { bought: 0, sold: 0, salvaged: 0, repaired: 0, rerolled: 0, gambled: 0, healed: 0, refused: 0 };
    this.stockGrid = new Grid(STOCK_COLS, STOCK_ROWS, () => this.state()?.stock?.entries || null, () => this.changed('stock'));
    this.buybackGrid = new Grid(STOCK_COLS, STOCK_ROWS, () => this._buybackEntries(), null);
    this._bbCache = { key: '', entries: [] };
  }

  init() {
    G.economy = this;
    G.events.on('area:enter', (p) => this._onArea(p));
    return this;
  }

  // ------------------------------------------------------------------------------------------------ state
  /** The active character's economy record (created on demand; old saves get defaults). */
  state() {
    const c = G.character;
    if (!c) return null;
    if (!Number.isFinite(c.scrolls)) c.scrolls = SCROLL_START;
    let e = c.economy;
    if (!e || typeof e !== 'object') e = c.economy = {};
    if (!Array.isArray(e.buyback)) e.buyback = [];
    if (!Number.isFinite(e.rot)) e.rot = 0;
    if (!Number.isFinite(e.gambles)) e.gambles = 0;
    if (!Number.isFinite(e.rerolls)) e.rerolls = 0;
    if (!Number.isFinite(e.respecs)) e.respecs = 0;
    if (e.freeRefill === undefined) e.freeRefill = true;
    return e;
  }

  level() { return (G.player && G.player.level) || (G.character && G.character.level) || 1; }

  /** Item level of merchant stock and gambled items: hero level + the difficulty's ilvl bonus. */
  ilvl() {
    let bonus = 0;
    try { bonus = getDifficulty(G.difficulty?.current?.id || G.difficulty?.current || G.character?.difficulty).ilvlBonus || 0; } catch (e) { bonus = 0; }
    return Math.max(1, Math.min(60, this.level() + bonus));
  }

  get scrolls() { return G.character ? Math.max(0, G.character.scrolls ?? SCROLL_START) | 0 : 0; }
  get gold() { return G.inventory ? G.inventory.gold : 0; }
  potionCap() { return (G.potions && G.potions.max) || POTION_CAP; }
  potionCount() { return G.potions ? G.potions.count : (G.character?.potions | 0); }

  prices() {
    const L = this.level();
    return {
      potion: potionPrice(L), scroll: scrollPrice(L), respec: this.respecCost(), refill: this.refillCost(),
      gamble: Object.fromEntries(GAMBLE_OPTIONS.map((o) => [o.id, gambleCost(o.id, L)])),
    };
  }

  /** Gold for a talent respec (healer or the talents page N): the first one is free, then 50 × level. */
  respecCost() { const e = this.state(); return e && !(e.respecs > 0) ? 0 : respecCost(this.level()); }

  /** Gold to fill the potion belt (the first refill at the healer is free). */
  refillCost() {
    const e = this.state();
    const missing = Math.max(0, this.potionCap() - this.potionCount());
    if (!missing) return 0;
    return e && e.freeRefill ? 0 : missing * potionPrice(this.level());
  }

  changed(action, extra = {}) {
    G.events.emit('economy:changed', { action, ...extra });
  }

  _fail(reason, quiet = false) {
    this.counters.refused++;
    if (!quiet) { G.audio?.play?.('ui_error'); if (reason) G.ui?.toast?.(reason, 2); }
    return { ok: false, reason };
  }

  _save() {
    if (!G.character || !G.save) return;
    try { G.save.write('economy'); } catch (e) { console.warn('[economy] save failed', e); }
  }

  _pay(gold) {
    if (!(gold > 0)) return true;
    return G.inventory.spendGold(gold, 'economy');
  }

  _hasMats(cost) {
    const m = G.materials;
    return (m.scrap | 0) >= (cost.scrap | 0) && (m.dust | 0) >= (cost.dust | 0) && (m.embers | 0) >= (cost.embers | 0);
  }

  _addMats(d, sign = 1) {
    const m = G.materials;
    for (const k of ['scrap', 'dust', 'embers']) m[k] = Math.max(0, (m[k] | 0) + sign * (d[k] | 0));
    G.events.emit('materials:changed', { materials: m, delta: d, sign });
  }

  // ----------------------------------------------------------------------------------------- item lookup
  /** Where an item lives: {item, where: 'bag'|'equip'|'stock'|'buyback', slot?} or null. */
  locate(uidOrItem) {
    const uid = uidOrItem && typeof uidOrItem === 'object' ? uidOrItem.uid : uidOrItem;
    if (!uid || !G.character) return null;
    const be = G.inventory?.find(uid);
    if (be) return { item: be.item, where: 'bag', entry: be };
    const slot = G.equipment?.slotOf(uid);
    if (slot) return { item: G.equipment.get(slot), where: 'equip', slot };
    return null;
  }

  // ------------------------------------------------------------------------------------------- merchant
  /** Seeded rotating stock (rebuilt when stale). → entries [{item, x, y}] */
  stock() {
    const e = this.state();
    if (!e) return [];
    if (!e.stock || !Array.isArray(e.stock.entries)) this.refreshStock(true);
    return e.stock.entries;
  }

  refreshStock(silent = false) {
    const e = this.state();
    const c = G.character;
    if (!e || !c) return [];
    e.rot = (e.rot | 0) + 1;
    const key = `${c.seed}:${e.rot}`;
    const rng = makeRng('stock:' + key);
    const lvl = this.level();
    const ilvl = this.ilvl();
    e.stock = { key, level: lvl, t: c.stats?.playtime || 0, entries: [] };
    const g = this.stockGrid;
    for (const rarity of STOCK_PLAN) {
      const cls = rng.next() < 0.75 ? c.cls : undefined;
      let item;
      try { item = generate({ ilvl, rarity, cls, rng }); } catch (err) { continue; }
      item.reqLevel = Math.min(item.reqLevel || 1, lvl + 2);
      g.add(item);
    }
    if (!silent) this.changed('stock');
    return e.stock.entries;
  }

  _onArea(p = {}) {
    const e = this.state();
    if (!e) return;
    const id = p.id || p.area || G.world?.id;
    if (id !== 'town') return;
    const st = e.stock;
    const play = G.character.stats?.playtime || 0;
    if (!st || st.level !== this.level() || play - (st.t || 0) > STOCK_REFRESH_S) this.refreshStock(true);
  }

  stockPrice(item) { return buyValue(item); }

  /**
   * Buy something. entry: 'potion' | 'scroll' | {kind, n} | stock item uid | {uid}.
   * → {ok, reason?, item?, cost}
   */
  buy(entry, opts = {}) {
    if (!G.character || !G.inventory) return this._fail('No hero', true);
    const kind = typeof entry === 'string' && (entry === 'potion' || entry === 'scroll') ? entry : entry && entry.kind;
    if (kind === 'potion') {
      const n = Math.max(1, (entry && entry.n) | 0 || 1);
      const room = this.potionCap() - this.potionCount();
      if (room <= 0) return this._fail(`Your potion belt is full (${this.potionCap()})`);
      const k = Math.min(n, room);
      const cost = k * potionPrice(this.level());
      if (!this._pay(cost)) return this._fail('Not enough gold');
      if (G.potions) G.potions.add(k);
      else { G.character.potions = (G.character.potions | 0) + k; G.events.emit('potion:changed', { count: G.character.potions }); }
      return this._bought('potion', cost, { n: k });
    }
    if (kind === 'scroll') {
      const n = Math.max(1, (entry && entry.n) | 0 || 1);
      const room = SCROLL_CAP - this.scrolls;
      if (room <= 0) return this._fail(`You cannot carry more than ${SCROLL_CAP} scrolls`);
      const k = Math.min(n, room);
      const cost = k * scrollPrice(this.level());
      if (!this._pay(cost)) return this._fail('Not enough gold');
      this.addScrolls(k);
      return this._bought('scroll', cost, { n: k });
    }
    const uid = typeof entry === 'string' ? entry : entry && entry.uid;
    const se = uid && this.stockGrid.find(uid);
    if (!se) return this._fail('That item is no longer for sale');
    const item = se.item;
    const cost = this.stockPrice(item);
    if (this.gold < cost) return this._fail('Not enough gold');
    if (!G.inventory.hasRoomFor(item)) return this._fail('Not enough room in your inventory');
    if (!this._pay(cost)) return this._fail('Not enough gold');
    this.stockGrid.remove(uid);
    G.inventory.add(item);
    G.ui?.inventory?.bagGrid?.flash?.(item.uid);
    return this._bought('item', cost, { item });
  }

  _bought(what, cost, extra) {
    this.counters.bought++;
    G.audio?.play?.('ui_buy');
    this.changed('buy', { what, cost, ...extra });
    this._save();
    return { ok: true, cost, ...extra };
  }

  /** Sell a bag item by uid, or an item object that is already off the grid (dragged onto the merchant). */
  sell(uidOrItem, opts = {}) {
    if (!G.character || !G.inventory) return this._fail('No hero', true);
    let item = null;
    if (uidOrItem && typeof uidOrItem === 'object' && opts.loose) item = uidOrItem;
    else {
      const loc = this.locate(uidOrItem);
      if (!loc) return this._fail('Nothing to sell');
      if (loc.where !== 'bag') return this._fail('Take it off before selling it');
      item = loc.item;
    }
    if (item.quest || item.noSell) return this._fail('Tamsin will not buy that');
    const price = sellValue(item);
    if (!opts.loose) G.inventory.remove(item.uid);
    G.inventory.addGold(price, 'sell');
    const e = this.state();
    e.buyback.unshift({ item, price });
    while (e.buyback.length > BUYBACK_MAX) e.buyback.pop();
    this.counters.sold++;
    G.audio?.play?.('ui_sell');
    this.changed('sell', { item, price });
    this._save();
    return { ok: true, price, item };
  }

  /** Sell every bag item of a rarity (never ▲ upgrades). → {ok, n, gold} */
  sellAll(rarity = 'common') {
    const list = this.salvageCandidates(rarity);
    if (!list.length) return this._fail(`No ${rarity} items to sell`);
    let gold = 0;
    const e = this.state();
    for (const item of list) {
      const price = sellValue(item);
      G.inventory.remove(item.uid);
      gold += price;
      e.buyback.unshift({ item, price });
      this.counters.sold++;
    }
    while (e.buyback.length > BUYBACK_MAX) e.buyback.pop();
    G.inventory.addGold(gold, 'sell');
    G.audio?.play?.('ui_sell');
    this.changed('sellAll', { rarity, n: list.length, gold });
    this._save();
    return { ok: true, n: list.length, gold };
  }

  buybackList() { return this.state()?.buyback || []; }

  /** Entries for the buy-back grid (auto-laid out, cached per list state). */
  _buybackEntries() {
    const list = this.buybackList();
    const key = list.map((b) => b.item.uid).join(',');
    if (key !== this._bbCache.key) {
      const entries = [];
      const g = new Grid(STOCK_COLS, STOCK_ROWS, () => entries, null);
      for (const b of list) g.add(b.item);
      this._bbCache = { key, entries };
    }
    return this._bbCache.entries;
  }

  buyback(uid) {
    if (!G.character) return this._fail('No hero', true);
    const e = this.state();
    const i = e.buyback.findIndex((b) => b.item.uid === uid);
    if (i < 0) return this._fail('That item is gone');
    const { item, price } = e.buyback[i];
    if (this.gold < price) return this._fail('Not enough gold');
    if (!G.inventory.hasRoomFor(item)) return this._fail('Not enough room in your inventory');
    if (!this._pay(price)) return this._fail('Not enough gold');
    e.buyback.splice(i, 1);
    G.inventory.add(item);
    G.ui?.inventory?.bagGrid?.flash?.(item.uid);
    return this._bought('buyback', price, { item });
  }

  // ------------------------------------------------------------------------------------------- gambling
  gambleCost(slot) { return gambleCost(slot, this.level()); }

  /** Pay, roll an unknown item of a slot family with the DESIGN gamble odds, put it in the bag. → {ok, item, cost} */
  gamble(slot = 'weapon1h') {
    if (!G.character || !G.inventory) return this._fail('No hero', true);
    const opt = GAMBLE_OPTIONS.find((o) => o.id === slot) || GAMBLE_OPTIONS[0];
    const cost = this.gambleCost(opt.id);
    if (this.gold < cost) return this._fail('Not enough gold');
    const e = this.state();
    const rng = makeRng(`gamble:${G.character.seed}:${e.gambles}`);
    let item;
    try { item = gambleItem(opt.id, this.ilvl(), rng, { cls: rng.next() < 0.75 ? G.character.cls : undefined }); } catch (err) {
      console.error('[economy] gamble failed', err);
      return this._fail('Tamsin shakes her head: not today');
    }
    if (!G.inventory.hasRoomFor(item)) return this._fail('Not enough room in your inventory');
    if (!this._pay(cost)) return this._fail('Not enough gold');
    e.gambles++;
    G.inventory.add(item);
    this.counters.gambled++;
    this.changed('gamble', { item, cost });
    this._save();
    return { ok: true, item, cost };
  }

  // ------------------------------------------------------------------------------------------ blacksmith
  salvageYield(item) { return salvageYield(item); }

  salvage(uid, opts = {}) {
    if (!G.character) return this._fail('No hero', true);
    const loc = this.locate(uid);
    if (!loc) return this._fail('Nothing to salvage');
    if (loc.where !== 'bag') return this._fail('Take it off before salvaging it');
    const item = loc.item;
    if (item.quest) return this._fail('Hedda will not break that');
    const mats = salvageYield(item);
    G.inventory.remove(item.uid);
    this._addMats(mats);
    this.counters.salvaged++;
    if (!opts.quiet) G.audio?.play?.('ui_salvage');
    this.changed('salvage', { item, mats });
    if (!opts.noSave) this._save();
    return { ok: true, item, mats };
  }

  /** Salvage every bag item of a rarity (never items that are upgrades ▲). → {ok, n, mats} */
  salvageAll(rarity = 'common') {
    const list = this.salvageCandidates(rarity);
    if (!list.length) return this._fail(`No ${rarity} items to salvage`);
    const sum = { scrap: 0, dust: 0, embers: 0 };
    for (const it of list) {
      const r = this.salvage(it.uid, { quiet: true, noSave: true });
      if (r.ok) for (const k of Object.keys(sum)) sum[k] += r.mats[k] | 0;
    }
    G.audio?.play?.('ui_salvage');
    this._save();
    this.changed('salvageAll', { rarity, n: list.length, mats: sum });
    return { ok: true, n: list.length, mats: sum };
  }

  salvageCandidates(rarity) {
    if (!G.inventory) return [];
    return G.inventory.items.map((e) => e.item).filter((it) => it && it.rarity === rarity && !it.quest && !(G.upgrades && G.upgrades.isUpgrade(it)));
  }

  /** Damaged items (equipped first, then the bag): [{item, where, slot?, cost}] */
  damaged() {
    const out = [];
    if (!G.character) return out;
    for (const { slot, item } of G.equipment.list()) {
      const cost = repairCost(item);
      if (cost > 0) out.push({ item, where: 'equip', slot, cost });
    }
    for (const e of G.inventory.items) {
      const cost = repairCost(e.item);
      if (cost > 0) out.push({ item: e.item, where: 'bag', cost });
    }
    return out;
  }

  repairCost(item) { return repairCost(item); }
  repairAllCost() { return this.damaged().reduce((s, d) => s + d.cost, 0); }

  /** Repair one item (uid) or everything ('all'). → {ok, cost, n} */
  repair(target = 'all') {
    if (!G.character) return this._fail('No hero', true);
    let list;
    if (target === 'all') {
      list = this.damaged();
      if (!list.length) return this._fail('Nothing needs repair');
    } else {
      const loc = this.locate(target);
      if (!loc) return this._fail('Nothing to repair');
      const cost = repairCost(loc.item);
      if (!cost) return this._fail('That item is in perfect condition');
      list = [{ item: loc.item, cost }];
    }
    const total = list.reduce((s, d) => s + d.cost, 0);
    if (this.gold < total) return this._fail(`Not enough gold — repair costs ${total.toLocaleString('en-US')}`);
    if (!this._pay(total)) return this._fail('Not enough gold');
    for (const d of list) d.item.durability = d.item.maxDurability;
    this.counters.repaired += list.length;
    G.stats?.compute?.();
    G.upgrades?.bump?.();
    G.events.emit('inventory:changed', { reason: 'repair' });
    G.audio?.play?.('ui_repair');
    this.changed('repair', { cost: total, n: list.length });
    this._save();
    return { ok: true, cost: total, n: list.length };
  }

  rerollCost(item) { return rerollCost(item); }

  /** Why an item cannot be tempered ('' when it can). */
  rerollBlock(item) {
    if (!item) return 'Choose an item';
    if (item.rarity === 'unique') return 'Uniques are fixed — Hedda will not touch them';
    if (item.rarity === 'common' || !(item.affixes || []).length) return 'Common items have no affixes to reroll';
    if (!rerollCost(item)) return 'This item cannot be tempered';
    return '';
  }

  /** Reroll affix `index` of an item (bag or equipped) for gold + materials. → {ok, before, after, cost, item} */
  reroll(uid, index = 0) {
    if (!G.character) return this._fail('No hero', true);
    const loc = this.locate(uid);
    if (!loc) return this._fail('Choose an item first');
    const item = loc.item;
    const block = this.rerollBlock(item);
    if (block) return this._fail(block);
    if (!canReroll(item, index)) return this._fail('Choose an affix to reroll');
    const cost = rerollCost(item);
    if (this.gold < cost.gold) return this._fail('Not enough gold');
    if (!this._hasMats(cost)) return this._fail('Not enough materials — salvage items for scrap, dust and embers');
    const e = this.state();
    const rng = makeRng(`reroll:${G.character.seed}:${item.uid}:${e.rerolls}`);
    let next = rerollAffix(item, index, rng, { cls: G.character.cls });
    // Tiefenrezepte aus Uldrun: mehrere Würfe, das stärkere Stück bleibt
    for (let i = G.unlocks?.bonus('rerollTries') || 0; i > 0 && next; i--) {
      const alt = rerollAffix(item, index, rng, { cls: G.character.cls });
      if (alt && itemPower(alt) > itemPower(next)) next = alt;
    }
    if (!next) return this._fail('The affix resists the hammer');
    if (!this._pay(cost.gold)) return this._fail('Not enough gold');
    this._addMats(cost, -1);
    e.rerolls++;
    const before = { ...item.affixes[index], text: affixText(item.affixes[index], { ranges: false }) };
    // mutate in place: bag entries / equipment slots keep pointing at the same object
    item.affixes = next.affixes;
    item.name = next.name;
    item.value = next.value;
    const after = { ...item.affixes[index], text: affixText(item.affixes[index], { ranges: false }) };
    this.counters.rerolled++;
    G.stats?.compute?.();
    G.upgrades?.bump?.();
    G.events.emit('inventory:changed', { reason: 'reroll' });
    G.audio?.play?.('ui_reroll');
    this.changed('reroll', { item, index, before, after, cost });
    this._save();
    return { ok: true, item, index, before, after, cost };
  }

  // --------------------------------------------------------------------------------------------- healer
  /** Restore life (and resource) for free. */
  heal() {
    const p = G.player;
    if (!p || !G.character) return this._fail('No hero', true);
    if (!p.alive) return this._fail('Too late for healing', true);
    const missing = p.maxHp - p.hp;
    if (G.combat && typeof G.combat.heal === 'function' && missing > 0) G.combat.heal(p, missing, { source: 'healer' });
    p.hp = p.maxHp;
    if (Number.isFinite(p.resourceMax) && Number.isFinite(p.resource) && p.resourceKind !== 'rage' && p.cls !== 'ironclad') p.resource = p.resourceMax;
    if (G.combat?.status?.clear) { try { G.combat.status.clear(p); } catch (e) { /* optional */ } }
    this.counters.healed++;
    G.audio?.play?.('player_potion');
    if (G.fx && p.pos) {
      try {
        G.fx.burst('heal', p.pos.x, 0.8, p.pos.z, { count: 30 });
        G.fx.ring(p.pos.x, p.pos.z, 0xffd27a, 2.2, 0.6, { startRadius: 0.3, thickness: 0.35, intensity: 2 });
      } catch (e) { /* cosmetic */ }
    }
    this.changed('heal', {});
    return { ok: true, healed: Math.max(0, Math.round(missing)) };
  }

  /** Fill the potion belt (first refill free, then the merchant's potion price each). */
  refillPotions() {
    if (!G.character) return this._fail('No hero', true);
    const missing = Math.max(0, this.potionCap() - this.potionCount());
    if (!missing) return this._fail('Your potion belt is already full');
    const e = this.state();
    const cost = this.refillCost();
    if (this.gold < cost) return this._fail(`Not enough gold — a refill costs ${cost}`);
    if (!this._pay(cost)) return this._fail('Not enough gold');
    const free = e.freeRefill;
    e.freeRefill = false;
    if (G.potions) G.potions.add(missing);
    else { G.character.potions = (G.character.potions | 0) + missing; G.events.emit('potion:changed', { count: G.character.potions }); }
    G.audio?.play?.('ui_buy');
    this.changed('refill', { n: missing, cost, free });
    this._save();
    return { ok: true, n: missing, cost, free };
  }

  /** Talent respec for gold (refunds every point; G.talents.respec). */
  respec() {
    const T = G.talents;
    if (!T || !G.character) return this._fail('No hero', true);
    const spent = typeof T.spent === 'function' ? T.spent() : 0;
    if (!spent) return this._fail(G.t('talents.nothing'));
    const cost = this.respecCost();
    if (cost > 0 && this.gold < cost) return this._fail(G.t('talents.respecCost', { gold: cost, have: this.gold }));
    if (!this._pay(cost)) return this._fail('Not enough gold');
    const n = T.respec();
    this.state().respecs++;
    this.changed('respec', { n, cost });
    this._save();
    return { ok: true, n, cost };
  }

  // -------------------------------------------------------------------------------------------- scrolls
  addScrolls(n = 1) {
    const c = G.character;
    if (!c) return 0;
    const before = this.scrolls;
    c.scrolls = Math.max(0, Math.min(SCROLL_CAP, before + n));
    const d = c.scrolls - before;
    if (d) G.events.emit('scrolls:changed', { count: c.scrolls, delta: d });
    return d;
  }

  /** Consume one town portal scroll (the portal system calls this). false + toast when none are left. */
  useScroll(opts = {}) {
    if (!G.character) return false;
    if (this.scrolls <= 0) {
      if (!opts.quiet) this._fail('No town portal scrolls — buy them from Tamsin Weel in Hallstein');
      return false;
    }
    this.addScrolls(-1);
    this._save();
    return true;
  }

  /** Test / dev snapshot. */
  snapshot() {
    const e = this.state();
    return e ? {
      gold: this.gold, materials: { ...G.materials }, potions: this.potionCount(), scrolls: this.scrolls,
      stock: (e.stock?.entries || []).map((s) => ({ uid: s.item.uid, name: s.item.name, rarity: s.item.rarity, price: this.stockPrice(s.item) })),
      buyback: e.buyback.map((b) => ({ uid: b.item.uid, name: b.item.name, price: b.price })),
      gambles: e.gambles, rerolls: e.rerolls, freeRefill: e.freeRefill, counters: { ...this.counters },
    } : null;
  }
}

/** Create G.economy (UI installs separately: src/ui/economy/index.js). */
export function installEconomyCore() {
  const eco = new Economy().init();
  return eco;
}
