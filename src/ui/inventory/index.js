// Heldenansicht (I oder C): bildschirmfüllend, das Spiel hält an. Rechts immer das Inventar (satchel.js), links je nach Anlass
//   'hero'   der Held auf seiner Bühne mit Ausrüstung und Werten (heroView.js, heroStage.js)
//   'stash'  die Truhe, 'saddle' die Satteltaschen (chest.js)
//   'shop'   Händler oder Schmied (ui/economy, meldet sich über `shop` an)
// Für das Spiel bleiben es die Fenster 'inventory', 'character' und 'stash' von G.ui. G.ui.inventory = diese Klasse.
import { G } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { el, loadCSS } from '../dom.js';
import { getClass } from '../../data/classes.js';
import { getDefaultClassPortrait } from '../../items/itemIcons.js';
import { ItemIconRenderer } from './icons3d.js';
import { HeroStage } from './heroStage.js';
import { HeroView } from './heroView.js';
import { Satchel } from './satchel.js';
import { Chest } from './chest.js';
import { DragController } from './drag.js';
import { GoldHud } from './goldHud.js';
import { setArtVars } from './panelStyle.js';
import { coinURL } from './art.js';
import { itemTooltip, hideItemTooltip, showItemTooltip as showTip, setTooltipCoin } from './tooltipView.js';

const t = (k, p) => G.t?.(k, p) ?? k;
const GLOW = { common: '#e8dcc4', magic: '#6f8dff', rare: '#ffd54a', legendary: '#ff7a1a', unique: '#f0c060' };

export class InventoryUI {
  constructor() {
    loadCSS('inventory', './src/ui/styles/inventory.css?v=5');
    setArtVars();
    setTooltipCoin(coinURL());
    this.shop = null;          // ui/economy: {id(), target, label(), use(entry), host()}
    this.saddle = false;
    this.icons = new ItemIconRenderer();
    this.stage = new HeroStage();
    this.drag = new DragController(this);
    this.hero = new HeroView(this);
    this.satchel = new Satchel(this);
    this.side = new Chest(this);
    this.bagGrid = this.satchel.grid;
    this.shopHost = el('div', { class: 'iv-shop hidden' });

    this.face = el('img', { class: 'iv-face', alt: '' });
    this.nameEl = el('b'); this.lvlEl = el('span'); this.xp = el('i'); this.powerEl = el('div', { class: 'iv-power' }, el('b'), el('i'), el('span'));
    this.left = el('div', { class: 'iv-left' }, this.hero.el, this.side.el, this.shopHost);
    this.root = el('div', { id: 'inventory', class: 'iv interactive hidden' }, this.hero.svg,
      el('header', { class: 'iv-head' }, this.face, el('div', { class: 'iv-who' }, this.nameEl, this.lvlEl, el('div', { class: 'iv-xp' }, this.xp)), this.powerEl),
      this.left, this.satchel.el,
      el('button', { class: 'iv-close', text: '×', onclick: () => this.closeAll() }));
    (document.getElementById('ui') || document.body).appendChild(this.root);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.goldHud = new GoldHud();
    this.dirty = true;
    this._linking = false;
    this._register();

    const mark = () => { this.dirty = true; };
    for (const ev of ['inventory:changed', 'stash:changed', 'mount:storageChanged', 'item:unequipped', 'stats:changed', 'gold:changed', 'potion:changed', 'potion:drink',
      'player:levelup', 'materials:changed', 'talents:changed', 'locale:changed']) G.events.on(ev, mark);
    G.events.on('locale:changed', () => { this.hero.relabel(); this.satchel.relabel(); });
    G.events.on('item:equipped', ({ slot, item } = {}) => { this.stage.noteWorn(slot, item); this.stage.pulse(GLOW[item?.rarity]); mark(); });
    G.events.on('item:unequipped', ({ slot } = {}) => this.stage.noteWorn(slot, null));
    G.events.on('state:changed', ({ to }) => { if (to === 'menu' || to === 'dead' || to === 'loading' || to === 'photo' || to === 'cinematic') this.closeAll(); });
    G.events.on('area:enter', () => { if (G.character && G.state !== 'menu') this.prewarm(); });
    window.addEventListener('resize', () => this.layout());
  }

  _register() {
    const link = (fn) => { if (this._linking) return; this._linking = true; try { fn(); } finally { this._linking = false; } };
    const reg = (id, open, close) => G.ui.register(id, { modal: true, pauses: true, onOpen: () => { link(open); this.onShow(); }, onClose: () => { link(close); this.onShow(); } });
    reg('character', () => { G.ui.close('stash'); G.ui.open('inventory'); }, () => G.ui.close('inventory'));
    reg('inventory', () => { if (!G.ui.isOpen('stash')) G.ui.open('character'); }, () => { G.ui.close('character'); G.ui.close('stash'); });
    reg('stash', () => { G.ui.close('character'); G.ui.open('inventory'); }, () => G.ui.close('inventory'));
  }

  anyOpen() { return G.ui.isOpen('inventory'); }
  mode() { return this.shop?.id() ? 'shop' : G.ui.isOpen('stash') ? 'stash' : this.saddle ? 'saddle' : 'hero'; }
  closeAll() { this.drag.cancel(); for (const id of ['stash', 'character', 'inventory']) G.ui.close(id); }

  /** Sichtbarkeit und Aufteilung an die offenen Fenster anpassen. */
  onShow() {
    const open = this.anyOpen(), mode = this.mode(), was = this._mode;
    this.drag.cancel();
    hideItemTooltip();
    document.documentElement.classList.toggle('iv-open', open);
    this.root.classList.toggle('hidden', !open);
    if (!open) {
      if (this._mode) for (const e of G.inventory.items) delete e.fresh;
      this._mode = null; this.saddle = false; this.satchel.sel = this.satchel.hot = this.bagGrid.selected = null; this.satchel.slot = null;
      this.hero.trial = null; this.stage.hide();
      return;
    }
    this._mode = mode;
    this.root.dataset.mode = mode;
    this.hero.el.classList.toggle('hidden', mode !== 'hero');
    this.hero.svg.classList.toggle('hidden', mode !== 'hero');
    this.side.el.classList.toggle('hidden', mode !== 'stash' && mode !== 'saddle');
    this.shopHost.classList.toggle('hidden', mode !== 'shop');
    if (!was) { this.stage.show(); this.stage.settle(); this.hero._last = null; }
    this.renderAll();
    this.layout();
  }

  layout() {
    if (!this.anyOpen()) return;
    const L = this.left.getBoundingClientRect(), mode = this.mode();
    if (mode === 'hero') this.hero.layout();
    else if (mode === 'shop') {
      const p = [...this.shopHost.children].find((c) => !c.classList.contains('hidden'));
      if (p) this.shopHost.style.setProperty('--sc', Math.min(1.25, (L.width - 24) / p.offsetWidth, (L.height - 16) / p.offsetHeight).toFixed(4));
      this.stage.place(-L.width, L.height * 0.6, L.height * 0.7);
    } else {
      const r = this.side.el.getBoundingClientRect(), gap = r.left - L.left;   // die Figur steht neben der Truhe, wenn Platz ist
      if (gap > 170) this.stage.place(L.left + gap / 2, L.top + L.height * 0.52, Math.min(L.height * 0.78, gap * 1.9)); else this.stage.place(-400, L.height / 2, L.height * 0.7);
    }
  }

  renderAll() {
    this.dirty = false;
    const c = G.character;
    if (!c || !this.anyOpen()) return;
    const mode = this.mode(), src = c.portrait || G.player?.portrait || getDefaultClassPortrait(c.cls), pr = G.progression;
    if (this.face.getAttribute('src') !== src) this.face.src = src;
    this.nameEl.textContent = c.name;
    this.lvlEl.textContent = `${G.t?.(`create.classes.${c.cls}.name`) || getClass(c.cls).name} · ${t('map.level')} ${G.player?.level || c.level}`;
    this.xp.style.width = `${((pr?.progress ?? 0) * 100).toFixed(1)}%`;
    this.xp.parentElement.title = pr?.xpToNext ? t('inventory.xp_tip', { a: pr.xpInLevel, b: pr.xpToNext }) : '';
    this.satchel.render();
    if (mode === 'stash' || mode === 'saddle') this.side.render();
    this.hero.render();
  }

  setPower(v, d) {
    const [b, i, s] = this.powerEl.children;
    b.textContent = v; i.textContent = Math.round(d) ? `${d > 0 ? '+' : '−'}${Math.abs(Math.round(d))}` : ''; i.className = d > 0 ? 'up' : 'down'; s.textContent = t('item.power');
  }

  // ------------------------------------------------------------------------------------------------ Aktionen
  deny(msg) { G.audio?.play?.('ui_error'); if (msg) G.ui.toast(msg); return false; }
  _done(uid) { G.audio?.play?.('ui_drop'); this.renderAll(); if (uid) this.bagGrid.flash(uid); return true; }

  hasSaddle() { const a = G.animals; return !!a?.getMountStorage && !this.shop?.id() && !G.ui.isOpen('stash') && (a.getMountStorage().length > 0 || !!a.getDesignatedMountId?.()); }
  toggleSaddle() { this.saddle = !this.saddle; this.onShow(); }

  /** Was Rechtsklick, Doppelklick und „E" gerade tun. */
  useLabel() { const m = this.mode(); return m === 'shop' ? this.shop.label() : t(m === 'hero' ? 'inventory.act.equip' : 'inventory.act.store'); }
  useFromBag(entry) {
    if (!entry?.item) return false;
    const m = this.mode();
    if (m === 'shop') return this.shop.use(entry);
    return m === 'hero' ? this.equip(entry.item) : this.store({ kind: 'bag', item: entry.item });
  }

  /** Anlegen, gleich woher das Stück kommt. Ringe am Helden tauschen die Hand. */
  equip(item, slot, src) {
    const E = G.equipment, kind = src?.kind || 'bag';
    if (kind === 'equip') {
      if (src.slot === slot) return false;
      const d = E.data, other = d[slot];
      d[slot] = item; if (other) d[src.slot] = other; else delete d[src.slot];
      G.events.emit('inventory:changed', { reason: 'equip' });
      return this._done();
    }
    const r = E.equip(item, slot || G.upgrades?.info(item)?.slot || E.slotFor(item), kind === 'bag' ? {} : { from: 'none' });
    if (r.ok && kind !== 'bag') this._take(src);
    this.renderAll();
    return r.ok;
  }

  unequip(slot) { const it = G.equipment.unequip(slot); return it ? this._done(it.uid) : false; }

  /** Gegenstand aus seiner Quelle nehmen (ohne ihn irgendwo abzulegen). */
  _take({ kind, item, slot }) {
    if (kind === 'bag') return G.inventory.remove(item.uid);
    if (kind === 'stash') return G.stash.remove(item.uid);
    if (kind === 'mount') return G.animals.removeFromMountStorage(item.uid);
    return G.equipment.unequip(slot, { bag: false, silent: true });
  }

  toBag(src) {
    if (src.kind === 'equip') return this.unequip(src.slot);
    if (!G.inventory.hasRoomFor(src.item)) return this.deny(t('inventory.msg.bag_full'));
    if (!this._take(src)) return false;
    G.inventory.add(src.item, {});
    return this._done(src.item.uid);
  }

  /** In die offene Truhe oder die Satteltaschen. */
  store(src, quiet = false) {
    const mount = this.mode() === 'saddle', A = G.animals;
    if (mount ? !A?.hasMountRoomFor?.(src.item) : !G.stash.hasRoom()) return quiet ? false : this.deny(t(mount ? 'inventory.msg.saddle_full' : 'inventory.msg.stash_full'));
    if (!this._take(src)) return false;
    if (mount) A.addToMountStorage(src.item);
    else { const tab = G.stash.add(src.item, this.side.tab); if (tab !== this.side.tab && !quiet) this.side.setTab(tab); }
    return quiet || this._done();
  }

  /** Alles einlagern, was nicht als „Behalten" markiert ist. */
  storeAll() {
    let n = 0;
    for (const e of G.inventory.items.slice()) if (!e.item.fav && !e.item.quest && this.store({ kind: 'bag', item: e.item }, true)) n++;
    if (!n) return this.deny(t('inventory.msg.nothing_moved'));
    G.ui.toast(t('inventory.msg.stored', { n }));
    return this._done();
  }

  takeAll() {
    const kind = this.side.kind;
    let n = 0;
    for (const e of this.side.grid.items().slice()) { if (!G.inventory.free) break; this._take({ kind, item: e.item }); G.inventory.add(e.item, {}); n++; }
    if (!n) return this.deny(t('inventory.msg.nothing_moved'));
    G.ui.toast(t('inventory.msg.taken', { n }));
    return this._done();
  }

  /** Strg- oder Umschalt-Klick: auf die andere Seite. */
  quickMove(src) {
    const m = this.mode();
    if (src.kind === 'stash' || src.kind === 'mount' || src.kind === 'equip') return this.toBag(src);
    return m === 'hero' ? this.equip(src.item) : this.useFromBag({ item: src.item });
  }

  /** Neben dem Helden auf den Boden legen. */
  toGround({ item, src }) {
    const p = G.player;
    if (!G.loot?.drop || !p) return this.deny(t('inventory.msg.no_drop'));
    if (item.quest || item.fav) return this.deny(t(item.fav ? 'inventory.msg.fav' : 'inventory.msg.no_drop'));
    let x = p.pos.x + Math.sin(p.rot) * 1.3, z = p.pos.z + Math.cos(p.rot) * 1.3;
    const s = G.nav?.nearestWalkable?.(x, z, 0.3, 3);
    if (s) { x = s.x; z = s.z; }
    if (!this._take(src)) return false;
    try { G.loot.drop(item, x, z, { fromX: p.pos.x, fromZ: p.pos.z, burst: false, fromPlayer: true }); } catch (e) {
      console.error('[inventory] ground drop failed', e);
      if (!G.inventory.add(item)) G.stash.add(item);
      return this.deny(t('inventory.msg.no_drop'));
    }
    G.ui.toast(t('inventory.msg.dropped', { name: item.name }));
    return this._done();
  }

  // ------------------------------------------------------------------------------------------------ Verbindungen der Hälften
  dropTargets() {
    const m = this.mode(), out = [this.satchel.target];
    if (m === 'hero') out.push(...this.hero.dropTargets());
    else if (m === 'shop') out.push(this.shop.target);
    else out.push(this.side.target);
    return out;
  }
  onHand(hand) { this.hero.onHand(hand); this.hero.tryOn(hand && hand.src.kind !== 'equip' ? hand.item : null); }
  filterSlot(slot) { this.satchel.setSlot(slot); }
  /** Leerer Platz überfahren: passende Stücke im Inventar leuchten. */
  suggest(slot) { for (const d of this.bagGrid.els.values()) d.classList.toggle('fits', !!slot && !G.equipment.reasonFor(d._entry.item, slot)); }

  /** Symbole von allem, was der Held trägt, im Hintergrund laden. */
  preload() {
    clearTimeout(this._pre);
    this._pre = setTimeout(() => { if (G.character) for (const it of [...G.equipment.list(), ...G.inventory.items]) this.icons.get(it.item); }, 3000);
  }

  /** Beim Betreten eines Gebiets: Shader der Bühne übersetzen und die Kacheln einmal unsichtbar aufbauen. */
  prewarm() {
    this.stage.prewarm().catch((e) => console.warn('[inventory] prewarm', e));
    if (!this._warm) { this._warm = true; setTimeout(() => { if (G.character && !this.anyOpen()) { this.satchel.render(); this.hero.render(); } }, 1200); }
  }

  // ------------------------------------------------------------------------------------------------ je Bild
  update(realDt) {
    const inp = G.input, open = this.anyOpen();
    if (inp && (G.state === 'playing' || open)) {
      const bag = inp.pressed('inventory') || (!G.companion && inp.pressed('companion'));
      if (bag || inp.pressed('character')) {
        for (const a of ['inventory', 'companion', 'character']) inp.consume(a);
        if (open) this.closeAll(); else G.ui.open(bag ? 'inventory' : 'character');
      } else if (open && !this.drag.hand) for (const [code, id] of [['KeyE', 'equip'], ['KeyF', 'fav'], ['KeyX', 'junk'], ['KeyG', 'drop']]) if (inp.keyPressed(code)) this.satchel.act(id);
    }
    this.icons.update();
    if (this.anyOpen()) {
      if (this.dirty) this.renderAll();
      this.stage.update(realDt);
      if (this._mode === 'hero') this.hero.update();
    }
    this.goldHud.update(realDt);
    this._groundTooltip();
  }

  /**
   * Items on the ground use the same tooltip: while a loot label / drop is hovered (G.loot.labels.hovered), show its card
   * next to the label. Hidden while the attack / move button is held; a drop's BODY (not its label) must be hovered for
   * 250 ms; a drop that comes to a resting cursor stays quiet until the mouse moves.
   */
  _groundTooltip() {
    const lab = G.loot && G.loot.labels, rec = lab && lab.hovered;
    const cur = itemTooltip.visible ? this._groundRec : null;
    const now = performance.now(), ms = G.input && G.input.mouse;
    if (ms && (this._gmx === undefined || Math.abs(ms.x - this._gmx) + Math.abs(ms.y - this._gmy) > 2)) { this._gmx = ms.x; this._gmy = ms.y; this._gMoveT = now; }
    const recentMove = now - (this._gMoveT || 0) < 400;
    if (rec !== this._gHovRec) { this._gHovRec = rec; this._gHovT = now; this._gPassive = !!rec && !recentMove; }
    else if (this._gPassive && now - (this._gMoveT || 0) < 50) this._gPassive = false;
    const wd = ms && ms.worldDown, kh = G.input && G.input.keys;
    const held = !!(wd && (wd[0] || wd[2])) || !!(kh && (kh.has('Mouse0') || kh.has('Mouse2')));
    const dwell = !!rec && !this._gPassive && ((lab && lab.hoveredLabel) || now - (this._gHovT || 0) >= 250);
    const ok = rec && rec.item && rec.kind !== 'gold' && G.state === 'playing' && ms && !ms.overUI && !held && dwell;
    if (!ok) {
      if (this._groundRec) { if (itemTooltip.visible && itemTooltip.context === 'ground') hideItemTooltip(); this._groundRec = null; }
      return;
    }
    if (cur === rec && itemTooltip.item === rec.item) return;
    if (itemTooltip.visible && itemTooltip.context !== 'ground') return;
    const r = (lab.rects || []).find((q) => q.rec === rec);
    showTip(rec.item, r ? { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h } : { x: ms.x, y: ms.y }, { context: 'ground' });
    this._groundRec = rec;
  }
}

/** Build the inventory UI and register its frame update (called by src/inventory/index.js). */
export function installInventoryUI(loop = G.loop) {
  const ui = new InventoryUI();
  G.ui.inventory = ui;
  G.ui.itemTooltip = itemTooltip;
  loop.add('inventoryUi', ORDER.ui - 0.5, (rdt) => { try { ui.update(rdt); } catch (e) { console.error('[inventory-ui]', e); throw e; } }, { real: true });
  return ui;
}
