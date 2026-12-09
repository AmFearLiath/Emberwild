// Economy UI (pass-5 contract "economy"): panels 'merchant' (Wares / Buy-back / Gamble) and 'blacksmith' (Salvage /
// Repair / Temper) open LEFT of the bag inside the inventory sheet (#inv-sheet, same scale + layout as the character /
// stash panels); 'healer' opens its own centred sheet. The HUD shows the town portal scroll count next to the potions.
// Town NPCs call G.ui.open('merchant' | 'blacksmith' | 'healer'); until then: G.debug.openShop(id) or F2 → Economy.
//
// Integration with the inventory UI (no edits to src/ui/inventory/**; instance-level wrappers installed here):
//  • G.ui.inventory.gridTargets() also returns the open shop panel as a drop target → dropping a held item on the merchant
//    sells it, on the blacksmith puts it on the anvil;
//  • G.ui.inventory.insidePanel() counts the shop panels (a drop there never falls to the ground);
//  • the bag grid's right-click sells (merchant) / selects for the anvil (blacksmith) while a shop is open, else equips.
import { G } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { el } from '../dom.js';
import { makePanel } from '../inventory/panelStyle.js';
import { injectEcoCSS } from './style.js';
import { MerchantPanel } from './merchant.js';
import { BlacksmithPanel } from './blacksmith.js';
import { HealerPanel } from './healer.js';
import { ScrollHud } from './scrollHud.js';
import { installEconomyCore } from '../../game/economy.js';
import { sellValue } from '../../items/economy.js';

const SIDE = ['merchant', 'blacksmith'];
const ALL = ['merchant', 'blacksmith', 'healer'];
const WALK_AWAY = 9;   // m the hero may walk from where a service panel was opened before it closes

export class EconomyUI {
  constructor() {
    injectEcoCSS();
    const inv = this.inv = G.ui.inventory;
    this.icons = inv.icons;
    this.drag = inv.drag;
    this._switch = false;
    this.dirty = true;
    this._t = 0;

    const pm = makePanel('eco-merchant', 'Merchant', () => G.ui.close('merchant'));
    const pb = makePanel('eco-smith', 'Blacksmith', () => G.ui.close('blacksmith'));
    const ph = makePanel('eco-healer', 'Healer', () => G.ui.close('healer'));
    for (const p of [pm, pb, ph]) p.root.classList.add('eco-panel');
    inv.sheet.prepend(pb.root);
    inv.sheet.prepend(pm.root);
    this.healSheet = el('div', { id: 'eco-heal-sheet', class: 'empty' }, ph.root);
    (document.getElementById('ui') || document.body).appendChild(this.healSheet);
    this.merchant = new MerchantPanel(this, pm);
    this.smith = new BlacksmithPanel(this, pb);
    this.healer = new HealerPanel(this, ph);
    this.panels = { merchant: this.merchant, blacksmith: this.smith, healer: this.healer };
    this.scrollHud = new ScrollHud(this);
  }

  init(loop) {
    G.ui.economy = this;
    G.ui.register('merchant', { el: this.merchant.root, modal: false, pauses: false, onOpen: (arg) => this._openSide('merchant', arg), onClose: () => this._closeSide('merchant') });
    G.ui.register('blacksmith', { el: this.smith.root, modal: false, pauses: false, onOpen: (arg) => this._openSide('blacksmith', arg), onClose: () => this._closeSide('blacksmith') });
    G.ui.register('healer', { el: this.healer.root, modal: false, pauses: false, onOpen: () => this._openHealer(), onClose: () => this._closeHealer() });
    G.events.on('ui:close', ({ id } = {}) => { if (id === 'inventory') for (const s of SIDE) G.ui.close(s); });
    G.events.on('ui:open', ({ id } = {}) => {
      if (id === 'character' || id === 'stash') { this._switch = true; try { for (const s of SIDE) G.ui.close(s); } finally { this._switch = false; } }
      if ((id === 'inventory' || id === 'character' || id === 'stash') && G.ui.isOpen('healer')) G.ui.close('healer');
    });
    G.events.on('state:changed', ({ to } = {}) => {
      if (to === 'menu' || to === 'dead' || to === 'loading' || to === 'photo' || to === 'cinematic') for (const id of ALL) G.ui.close(id);
    });
    const mark = () => { this.dirty = true; };
    for (const ev of ['gold:changed', 'inventory:changed', 'materials:changed', 'economy:changed', 'potion:changed', 'scrolls:changed',
      'talents:changed', 'item:equipped', 'item:unequipped', 'player:levelup', 'stats:changed']) G.events.on(ev, mark);
    this._hookInventory();
    window.addEventListener('resize', () => this.layoutHealer());
    loop.add('economyUi', ORDER.ui - 0.45, (rdt) => { try { this.update(rdt); } catch (e) { console.error('[economy-ui]', e); throw e; } }, { real: true });
    return this;
  }

  // -------------------------------------------------------------------------------------- open / close
  sideOpen() { return SIDE.find((s) => G.ui.isOpen(s)) || null; }

  _openSide(id, arg) {
    const inv = this.inv;
    this._switch = true;
    try { for (const o of ALL) if (o !== id) G.ui.close(o); } finally { this._switch = false; }
    if (inv.drag.hand) inv.drag.cancel();
    inv._linking = true;   // open the bag alone (its own link would open the character panel too)
    try { G.ui.close('character'); G.ui.close('stash'); G.ui.open('inventory'); } finally { inv._linking = false; }
    inv.bagGrid.context = id === 'merchant' ? 'sell' : 'forge';   // unknown contexts → no 'Right-click: equip' hint
    this.panels[id].onOpen?.(arg);
    inv.layout();
    inv.onShow();
    this.dirty = true;
    this.render();
  }

  _closeSide(id) {
    const inv = this.inv;
    this.drop.clearPreview();
    G.ui.itemTooltip?.hide?.();
    if (!this.sideOpen()) inv.bagGrid.context = 'bag';
    if (id === 'blacksmith') this.smith.markBag(null);
    if (this._switch) return;
    if (G.ui.isOpen('inventory')) G.ui.close('inventory');
  }

  _openHealer() {
    this._switch = true;
    try { for (const s of SIDE) G.ui.close(s); } finally { this._switch = false; }
    if (this.inv.anyOpen()) this.inv.closeAll();
    this.healSheet.classList.remove('empty');
    this.healer.onOpen();
    this.layoutHealer();
  }

  _closeHealer() {
    this.healSheet.classList.add('empty');
    G.ui.itemTooltip?.hide?.();
  }

  layoutHealer() {
    const W = window.innerWidth, H = window.innerHeight;
    const hudS = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-s')) || 1;
    const reserve = 184 * hudS;
    const w = 640, h = 500;
    const s = Math.max(0.5, Math.min((W - 28) / w, (H - reserve - 20) / h, 1.1));
    this.healSheet.style.setProperty('--eh-s', s.toFixed(4));
    this.healSheet.style.setProperty('--eh-top', Math.round(Math.max(8, (H - reserve - h * s) / 2)) + 'px');
  }

  // ------------------------------------------------------------------------------ inventory integration
  _hookInventory() {
    const inv = this.inv;
    const self = this;
    // drop target: the whole open shop panel (sell / put on the anvil)
    this.drop = {
      kind: 'eco',
      grid: {
        cols: 1, rows: 1, items: [],
        overlapping: () => [],
        place: (item) => self.onDrop(item),
        remove: () => null,
      },
      active: () => !!self.sideOpen(),
      el: () => { const id = self.sideOpen(); return id ? self.panels[id].root : null; },
      hit(cx, cy) {
        const p = this.el();
        if (!p) return null;
        const r = p.getBoundingClientRect();
        return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom ? { x: 0, y: 0, w: 1, h: 1 } : null;
      },
      preview() {
        const p = this.el();
        if (!p) return;
        const h = inv.drag.hand;
        const id = self.sideOpen();
        p.dataset.drop = id === 'merchant' ? (h ? `Sell for ${sellValue(h.item).toLocaleString('en-US')} gold` : 'Sell') : 'Place on the anvil';
        p.classList.add('drop-hot');
      },
      clearPreview() { for (const s of SIDE) self.panels[s].root.classList.remove('drop-hot'); },
      cellPx: () => inv.bagGrid.cellPx(),
    };
    const origTargets = inv.gridTargets.bind(inv);
    inv.gridTargets = () => { const out = origTargets(); if (self.drop.active()) out.push(self.drop); return out; };
    const origInside = inv.insidePanel.bind(inv);
    inv.insidePanel = (cx, cy) => origInside(cx, cy) || self.insidePanel(cx, cy);
    const bg = inv.bagGrid;
    const origRight = bg.onRightClick;
    bg.onRightClick = (entry, e) => { if (self.onBagRightClick(entry, e)) return; if (origRight) origRight(entry, e); };
  }

  insidePanel(cx, cy) {
    const id = this.sideOpen();
    if (!id) return false;
    const r = this.panels[id].root.getBoundingClientRect();
    const pad = 26 * (this.inv.scale || 1);
    return cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad;
  }

  /** A held item was dropped on the open shop panel. → true when consumed (sold / back in place + selected). */
  onDrop(item) {
    const id = this.sideOpen();
    if (!item || !id) return false;
    if (id === 'merchant') return !!this.merchant.sell(item, true).ok;
    // blacksmith: the item goes back where it came from and onto the anvil
    const o = this.inv.drag.hand && this.inv.drag.hand.origin;
    let ok = false;
    if (o && o.kind === 'bag') ok = G.inventory.grid.place(item, o.x, o.y) || G.inventory.add(item);
    else if (o && o.kind === 'stash') ok = G.inventory.add(item) || G.stash.grid(o.tab).place(item, o.x, o.y) || G.stash.add(item) >= 0;
    else if (o && o.kind === 'equip') ok = G.equipment.equip(item, o.slot, { from: 'none', bag: 'all', silent: true }).ok;
    else ok = G.inventory.add(item);
    if (!ok) return false;
    this.smith.select(item.uid);
    return true;
  }

  onBagRightClick(entry) {
    const id = this.sideOpen();
    if (!id || !entry || !entry.item) return false;
    if (id === 'merchant') { this.merchant.sell(entry.item.uid); return true; }
    return this.smith.onBagRightClick(entry);
  }

  preloadIcons(items) { for (const it of items) this.icons.get(it); }

  /** After a transaction: redraw the shop and the bag. */
  refresh() {
    this.dirty = true;
    this.render();
    this.inv.renderAll();
  }

  render() {
    this.dirty = false;
    for (const id of ALL) if (G.ui.isOpen(id)) this.panels[id].render();
  }

  update(realDt) {
    this.scrollHud.update(realDt);
    if (!ALL.some((id) => G.ui.isOpen(id))) { this._openPos = null; return; }
    // walking away from the stall closes the service (like leaving the counter)
    const p = G.player && G.player.pos;
    if (p && G.state === 'playing') {
      if (!this._openPos) this._openPos = { x: p.x, z: p.z };
      else if (Math.hypot(p.x - this._openPos.x, p.z - this._openPos.z) > WALK_AWAY) { for (const id of ALL) G.ui.close(id); this._openPos = null; return; }
    }
    this._t += realDt;
    if (this.dirty || (G.ui.isOpen('healer') && this._t > 0.25)) { this._t = 0; this.render(); }
  }
}

// ------------------------------------------------------------------------------------------------- install
export function installEconomy(loop = G.loop) {
  const eco = installEconomyCore();
  if (!G.ui || !G.ui.inventory) { console.warn('[economy] inventory UI missing — economy panels not installed'); return eco; }
  const ui = new EconomyUI().init(loop);
  installDebug(eco, ui);
  installDev(eco);
  return eco;
}

function installDebug(eco, ui) {
  Object.assign(G.debug, {
    /** Open a service panel: 'merchant' | 'blacksmith' | 'healer'. */
    openShop(id = 'merchant') { return G.ui.open(id === 'smith' ? 'blacksmith' : id); },
    economy() { return eco.snapshot(); },
    refreshStock() { return eco.refreshStock().length; },
    giveScrolls(n = 3) { return eco.addScrolls(n); },
    /** Wear the equipped gear down to a fraction of its durability (repair tests). */
    wearGear(frac = 0.3) {
      let n = 0;
      for (const { item } of G.equipment.list()) if (item.maxDurability > 0) { item.durability = Math.floor(item.maxDurability * frac); n++; }
      G.stats?.compute?.();
      G.events.emit('inventory:changed', { reason: 'wear' });
      return n;
    },
    shopUi() { return ui; },
  });
}

function installDev(eco) {
  const dev = G.dev;
  if (!dev || !dev.addSection) return;
  const S = dev.addSection('Economy');
  dev.addInfo(S, () => {
    const s = eco.snapshot();
    if (!s) return '—';
    return `gold ${s.gold} · potions ${s.potions} · scrolls ${s.scrolls} · scrap ${s.materials.scrap} dust ${s.materials.dust} embers ${s.materials.embers}\n`
      + `stock ${s.stock.length} · buy-back ${s.buyback.length} · gambles ${s.gambles} · rerolls ${s.rerolls} · free refill ${s.freeRefill ? 'yes' : 'used'}\n`
      + `bought ${s.counters.bought} · sold ${s.counters.sold} · salvaged ${s.counters.salvaged} · repaired ${s.counters.repaired} · refused ${s.counters.refused}`;
  });
  dev.addButton(S, 'Open merchant', () => G.ui.open('merchant'));
  dev.addButton(S, 'Open blacksmith', () => G.ui.open('blacksmith'));
  dev.addButton(S, 'Open healer', () => G.ui.open('healer'));
  dev.addButton(S, 'Refresh merchant stock', () => eco.refreshStock());
  dev.addButton(S, '+1000 gold', () => G.inventory?.addGold(1000, 'debug'));
  dev.addButton(S, '+10 materials', () => G.debug.addMaterials?.(10));
  dev.addButton(S, '+3 scrolls', () => eco.addScrolls(3));
  dev.addButton(S, 'Wear gear to 30 %', () => G.debug.wearGear(0.3));
}
