// Economy UI: 'merchant' (Wares / Buy-back / Gamble) and 'blacksmith' (Salvage / Repair / Temper) fill the left half of the
// inventory view (ui/inventory), next to the bag; 'healer' opens its own centred sheet. The HUD shows the town portal scroll
// count next to the potions. Town NPCs call G.ui.open('merchant' | 'blacksmith' | 'healer'); tests: G.debug.openShop(id).
// The inventory view asks `inv.shop` what a use (right-click, double-click, E) or a drop on the shop does.
import { G } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { el } from '../dom.js';
import { makePanel } from '../inventory/panelStyle.js';
import { T, injectEcoCSS } from './style.js';
import { nf } from '../inventory/tooltipView.js';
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

    const pm = makePanel('eco-merchant', T('merchant'), () => G.ui.close('merchant'));
    const pb = makePanel('eco-smith', T('blacksmith'), () => G.ui.close('blacksmith'));
    const ph = makePanel('eco-healer', 'Healer', () => G.ui.close('healer'));
    for (const p of [pm, pb, ph]) p.root.classList.add('eco-panel');
    inv.shopHost.append(pm.root, pb.root);
    this.healSheet = el('div', { id: 'eco-heal-sheet', class: 'empty' }, ph.root);
    (document.getElementById('ui') || document.body).appendChild(this.healSheet);
    this._skeleton = { pm, pb };
    this.merchant = new MerchantPanel(this, pm);
    this.smith = new BlacksmithPanel(this, pb);
    this.healer = new HealerPanel(this, ph);
    this.panels = { merchant: this.merchant, blacksmith: this.smith, healer: this.healer };
    this.scrollHud = new ScrollHud(this);
  }

  init(loop) {
    G.ui.economy = this;
    G.ui.register('merchant', { el: this.merchant.root, modal: true, pauses: true, onOpen: (arg) => this._openSide('merchant', arg), onClose: () => this._closeSide('merchant') });
    G.ui.register('blacksmith', { el: this.smith.root, modal: true, pauses: true, onOpen: (arg) => this._openSide('blacksmith', arg), onClose: () => this._closeSide('blacksmith') });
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
    // Die Läden bauen ihre Texte einmal; beim Sprachwechsel entstehen sie neu.
    G.events.on('locale:changed', () => {
      const { pm, pb } = this._skeleton;
      for (const [p, k] of [[pm, 'merchant'], [pb, 'blacksmith']]) { p.body.innerHTML = ''; p.plaque.textContent = T(k); }
      this.panels.merchant = this.merchant = new MerchantPanel(this, pm);
      this.panels.blacksmith = this.smith = new BlacksmithPanel(this, pb);
    });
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
    inv.drag.cancel();
    inv._linking = true;   // open the bag alone (its own link would open the character panel too)
    try { G.ui.close('character'); G.ui.close('stash'); G.ui.open('inventory'); } finally { inv._linking = false; }
    this.panels[id].onOpen?.(arg);
    this.dirty = true;
    this.render();
    inv.onShow();
  }

  _closeSide(id) {
    const inv = this.inv;
    G.ui.itemTooltip?.hide?.();
    if (id === 'blacksmith') this.smith.markBag(null);
    if (this._switch) return;
    if (inv.anyOpen()) inv.closeAll();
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
    const self = this, label = (h) => {
      if (self.sideOpen() !== 'merchant') return G.t('inventory.act.anvil');
      return h ? G.t('inventory.act.sell_for', { n: nf(sellValue(h.item)) }) : G.t('inventory.act.sell');
    };
    this.inv.shop = {
      id: () => this.sideOpen(),
      label: () => G.t(self.sideOpen() === 'merchant' ? 'inventory.act.sell' : 'inventory.act.anvil_short'),
      use: (entry) => (self.sideOpen() === 'merchant' ? !!self.merchant.sell(entry.item.uid).ok : self.smith.onBagRightClick(entry)),
      target: {
        el: this.inv.shopHost,
        test: (h) => ({ ok: !(h.item.fav && self.sideOpen() === 'merchant'), label: h.item.fav && self.sideOpen() === 'merchant' ? G.t('inventory.msg.fav') : label(h) }),
        drop: (h) => self.onDrop(h),
        over: (h) => { const p = self.panels[self.sideOpen()]?.root; if (!p) return; p.dataset.drop = h ? label(h) : ''; p.classList.toggle('drop-hot', !!h); },
      },
    };
  }

  /** A bag or worn item was dropped on the open shop: sell it, or put it on the anvil (worn items stay worn). */
  onDrop({ item, src }) {
    if (this.sideOpen() === 'merchant') {
      if (src.kind === 'equip' && !G.equipment.unequip(src.slot)) return false;
      return !!this.merchant.sell(item.uid).ok;
    }
    return this.smith.select(item.uid);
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
