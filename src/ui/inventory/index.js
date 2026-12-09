// Inventory UI (Brief #9, #78, #81–#83, #87; pass-3 contract "Inventory UI"): panels `inventory` (I, also B while no
// companion exists), `character` (C) — opening either shows both side by side, paper doll + stats left, bag right — and
// `stash` (stash left, bag right; F2 / G.debug.openStash() until the town chest of pass 6). Owns the 3D icon cache, the
// live hero portrait, drag & drop, tooltips and the HUD gold readout. G.ui.inventory = this; G.ui.itemTooltip.
import { G } from '../../core/G.js';
import { ORDER } from '../../engine/core/gameLoop.js';
import { el, injectCSS } from '../dom.js';
import { ItemIconRenderer } from './icons3d.js';
import { HeroPortrait } from './portrait.js';
import { DragController } from './drag.js';
import { makePanel, injectPanelCSS } from './panelStyle.js';
import { CharacterPanel } from './characterPanel.js';
import { BagPanel } from './bagPanel.js';
import { StashPanel } from './stashPanel.js';
import { GoldHud } from './goldHud.js';
import { coinURL } from './art.js';
import { itemTooltip, hideItemTooltip, showItemTooltip as showTip, setTooltipCoin } from './tooltipView.js';

export { showItemTooltip, hideItemTooltip } from './tooltipView.js';

const SIZES = { char: [744, 590], bag: [556, 590], stash: [556, 690] };

export class InventoryUI {
  constructor() {
    injectPanelCSS();
    // invisible prewarm (prewarm / _warmPortraitStep): nothing inside the ~transparent sheet may take the mouse
    injectCSS('inv-warming', '#inv-sheet.inv-warming, #inv-sheet.inv-warming * { pointer-events: none !important; }');
    setTooltipCoin(coinURL());
    this.icons = new ItemIconRenderer();
    this.portrait = new HeroPortrait();
    this.drag = new DragController(this);
    this.sheet = el('div', { id: 'inv-sheet', class: 'empty' });
    (document.getElementById('ui') || document.body).appendChild(this.sheet);
    const close = (id) => () => G.ui.close(id);
    const pc = makePanel('inv-char', 'Character', close('character'));
    const pb = makePanel('inv-bag', 'Inventory', close('inventory'));
    const ps = makePanel('inv-stash', 'Stash', close('stash'));
    this.sheet.append(ps.root, pc.root, pb.root);
    this.char = new CharacterPanel(this, pc);
    this.doll = this.char;
    this.bag = new BagPanel(this, pb);
    this.bagGrid = this.bag.grid;
    this.stash = new StashPanel(this, ps);
    this.goldHud = new GoldHud();
    this.dirty = true;
    this._linking = false;
    this._register(pc.root, pb.root, ps.root);
    const mark = () => { this.dirty = true; };
    for (const ev of ['inventory:changed', 'stash:changed', 'item:equipped', 'item:unequipped', 'stats:changed', 'gold:changed',
      'potion:changed', 'potion:drink', 'player:levelup', 'materials:changed', 'talents:changed']) G.events.on(ev, mark);
    const fresh = (p) => { const it = p && p.item; if (it && it.uid) this.bagGrid.flash(it.uid); mark(); };
    G.events.on('loot:picked', fresh);
    G.events.on('item:pickup', fresh);
    G.events.on('state:changed', ({ to }) => { if (to === 'menu' || to === 'dead' || to === 'loading' || to === 'photo' || to === 'cinematic') this.closeAll(); });
    G.events.on('item:equipped', () => this.portrait.prewarm());
    // pass 3 lead: pay the sheet's first-open cost (style / layout / raster of the art, ~50 ms) and the first ground tooltip
    // (~12 ms) once, invisibly, while the loading screen is still up (area:enter fires before it hides)
    G.events.on('area:enter', () => { if (G.character && G.state !== 'menu') this.prewarm(); });
    window.addEventListener('resize', () => this.layout());
  }

  /** Prewarm helper: one invisible portrait render (the character panel is shown at ~0 opacity while it runs). */
  _warmPortraitStep() {
    const P = this.portrait;
    this._warmPortrait--;
    if (this.anyOpen() || P.renders > 0) { this._warmPortrait = 0; return; }
    const els = ['inv-char', 'inv-bag'].map((id) => document.getElementById(id)).filter(Boolean);
    const st = this.sheet.style;
    st.opacity = '0.01'; this.sheet.classList.add('inv-warming');
    this.sheet.classList.remove('empty');
    for (const e of els) e.classList.remove('hidden');
    const vis = P.visible;
    P.visible = true;
    try { P.render(); } catch (e) { /* warm-up only */ }
    P.visible = vis;
    if (P.renders > 0 || this._warmPortrait <= 0) {
      this._warmPortrait = 0;
      if (!this.anyOpen()) { for (const e of els) e.classList.add('hidden'); this.sheet.classList.add('empty'); }
      st.opacity = ''; this.sheet.classList.remove('inv-warming');
    }
  }

  /** Render the sheet + a tooltip once at ~0 opacity for two frames, then hide them again (no events, no sounds). */
  prewarm() {
    if (this._warm || !G.character || this.anyOpen() || G.params?.get('invwarm') === '0') return;
    this._warm = true;
    const els = ['inv-char', 'inv-bag'].map((id) => document.getElementById(id)).filter(Boolean);
    const st = this.sheet.style;
    st.opacity = '0.01'; this.sheet.classList.add('inv-warming');
    this.sheet.classList.remove('empty');
    for (const e of els) e.classList.remove('hidden');
    try {
      this.layout();
      this.bag.render(); this.char.render();
      const any = G.inventory.items[0]?.item || G.equipment.list()[0]?.item;
      this._warmPortrait = 90;   // update(): render the portrait once (its first render costs ~17 ms) as soon as it compiled
      if (any) {
        showTip(any, { x: -2000, y: -2000 }, { context: 'bag' });
        const tip = document.getElementById('item-tip');
        if (tip) tip.style.opacity = '0.01';
      }
      void this.sheet.offsetHeight;
    } catch (e) { /* warm-up only */ }
    // three frames at ~1 % opacity: style, layout, raster and image upload all happen once (paint is skipped at 0)
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!itemTooltip.visible || itemTooltip.context === 'bag') hideItemTooltip();
      const tip = document.getElementById('item-tip');
      if (tip) tip.style.opacity = '';
      if (!this.anyOpen()) { for (const e of els) e.classList.add('hidden'); this.sheet.classList.add('empty'); }
      st.opacity = ''; this.sheet.classList.remove('inv-warming');
      this.layout();
      this.dirty = true;
    })));
  }

  _register(charEl, bagEl, stashEl) {
    const link = (fn) => { if (this._linking) return; this._linking = true; try { fn(); } finally { this._linking = false; } };
    G.ui.register('character', {
      el: charEl, modal: false, pauses: false,
      onOpen: () => { link(() => { G.ui.close('stash'); G.ui.open('inventory'); }); this.onShow(); },
      onClose: () => { link(() => G.ui.close('inventory')); this.onHide(); },
    });
    G.ui.register('inventory', {
      el: bagEl, modal: false, pauses: false,
      onOpen: () => { link(() => { if (!G.ui.isOpen('stash') && !G.ui.isOpen('character')) G.ui.open('character'); }); this.onShow(); },
      onClose: () => { link(() => { G.ui.close('character'); G.ui.close('stash'); }); this.onHide(); },
    });
    G.ui.register('stash', {
      el: stashEl, modal: false, pauses: false,
      onOpen: () => { link(() => { G.ui.close('character'); G.ui.open('inventory'); }); this.stash.setTab(this.stash.tab); this.preload(true); this.onShow(); },
      onClose: () => { link(() => G.ui.close('inventory')); this.onHide(); },
    });
  }

  get stashTab() { return this.stash.tab; }
  isCharOpen() { return G.ui.isOpen('character'); }
  anyOpen() { return G.ui.isOpen('inventory') || G.ui.isOpen('character') || G.ui.isOpen('stash'); }
  closeAll() { if (this.drag.hand) this.drag.cancel(); for (const id of ['stash', 'character', 'inventory']) G.ui.close(id); }

  onShow() {
    const any = this.anyOpen();
    this.sheet.classList.toggle('empty', !any);
    this.portrait.visible = this.isCharOpen();
    if (this.portrait.visible) this.portrait.prewarm();
    this.layout();
    this.dirty = true;
    this.renderAll();
  }

  onHide() {
    if (this.drag.hand) this.drag.cancel();
    hideItemTooltip();
    this.onShow();
  }

  /** Scale + position the sheet: as large as fits (≤ 1.1), above the HUD bar while adventuring. */
  layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const stash = G.ui.isOpen('stash');
    const left = stash ? SIZES.stash : SIZES.char;
    const dw = left[0] + 12 + SIZES.bag[0];
    const dh = Math.max(left[1], SIZES.bag[1]);
    const hudS = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-s')) || 1;
    const reserve = stash ? 0 : 184 * hudS;

    // Check if the Top-HUD-Bar is visible (e.g. in Emberwatch) to prevent overlapping
    const topBar = document.getElementById('crown-hud-bar');
    const inTownWithTopBar = topBar && topBar.classList.contains('visible');
    const topMargin = inTownWithTopBar ? 76 : 14;
    const availH = Math.max(200, H - reserve - topMargin - 12);

    let s = Math.min((W - 28) / dw, availH / dh, 1.1);
    s = Math.max(0.5, s);
    const top = Math.max(topMargin, topMargin + (availH - dh * s) / 2);
    this.sheet.style.setProperty('--inv-s', s.toFixed(4));
    this.sheet.style.setProperty('--inv-top', Math.round(top) + 'px');
    this.scale = s;
    // toasts ("Inventory full", "Requires level 18" …) move under the sheet while it is open, so panels never cover them
    const de = document.documentElement;
    de.classList.toggle('inv-open', this.anyOpen());
    const below = top + dh * s + 8;
    de.style.setProperty('--inv-bottom', Math.round(below + 96 < H ? below : Math.max(6, top - 92)) + 'px');
  }

  /** Every grid that can receive a drop right now. */
  gridTargets() {
    const out = [];
    if (G.ui.isOpen('inventory')) out.push(this.bagGrid);
    if (G.ui.isOpen('stash')) out.push(this.stash.grid);
    return out;
  }

  /** Is a screen point over one of the open panels (not the world)? */
  insidePanel(cx, cy) {
    for (const id of ['inv-char', 'inv-bag', 'inv-stash']) {
      const p = document.getElementById(id);
      if (!p || p.classList.contains('hidden')) continue;
      const r = p.getBoundingClientRect();
      const pad = 26 * (this.scale || 1);   // the iron frame border counts as panel
      if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) return true;
    }
    return false;
  }

  onHandChanged(hand) {
    this.char.onHand(hand);
    this.dirty = true;
  }

  renderAll() {
    this.dirty = false;
    if (!G.character) return;
    if (G.ui.isOpen('inventory')) this.bag.render();
    if (G.ui.isOpen('character')) this.char.render();
    if (G.ui.isOpen('stash')) this.stash.render();
  }

  // ------------------------------------------------------------------------------------------------ actions
  /** Right-click on a bag item: equip it into its slot (displaced gear goes into the bag). */
  equipFromBag(entry) {
    if (!entry || !entry.item) return false;
    const r = G.equipment.equip(entry.item, G.equipment.slotFor(entry.item));
    this.renderAll();
    return r.ok;
  }

  /** Ctrl/Shift-click (or right-click in the stash): bag ↔ stash, paper doll → bag. */
  quickMove(src) {
    const item = src.entry ? src.entry.item : src.item;
    if (!item) return false;
    const deny = (msg) => { G.audio?.play?.('ui_error'); if (msg) G.ui.toast(msg); return false; };
    let ok = false;
    if (src.kind === 'bag') {
      if (G.ui?.mountPanel?.isOpen?.()) {
        if (!G.animals?.hasMountRoomFor?.(item)) return deny('Die Satteltaschen sind voll!');
        G.inventory.grid.remove(item.uid);
        G.animals.addToMountStorage(item);
        G.ui.mountPanel.render();
        ok = true;
      } else if (!G.ui.isOpen('stash')) {
        return deny('Open the stash to store items');
      } else {
        if (!this._roomAnywhere(item)) return deny('The stash is full');
        G.inventory.grid.remove(item.uid);
        const tab = G.stash.add(item, this.stash.tab);
        if (tab < 0) { G.inventory.grid.add(item); return deny('The stash is full'); }
        if (tab !== this.stash.tab) this.stash.setTab(tab);
        ok = true;
      }
    } else if (src.kind === 'mount') {
      if (!G.inventory.hasRoomFor(item)) return deny('Dein Rucksack ist voll!');
      G.animals?.removeFromMountStorage?.(item.uid);
      ok = G.inventory.add(item);
      if (ok) this.bagGrid.flash(item.uid);
      G.ui?.mountPanel?.render?.();
    } else if (src.kind === 'stash') {
      if (!G.inventory.hasRoomFor(item)) return deny('Your inventory is full');
      G.stash.remove(item.uid);
      ok = G.inventory.add(item);
      if (ok) this.bagGrid.flash(item.uid);
    } else if (src.kind === 'equip') {
      ok = !!G.equipment.unequip(src.slot);
    }
    if (ok) G.audio?.play?.('ui_drop');
    this.renderAll();
    return ok;
  }

  _roomAnywhere(item) {
    for (let i = 0; i < G.stash.count; i++) if (G.stash.grid(i).hasRoomFor(item)) return true;
    return false;
  }

  /** Queue icons of everything the hero carries (and the stash) so the first open is instant. */
  preload(stash = false) {
    if (!G.character) return;
    for (const e of G.inventory.items) this.icons.get(e.item);
    for (const { item } of G.equipment.list()) this.icons.get(item);
    if (stash) for (const t of G.stash.tabs) for (const e of t) this.icons.get(e.item);
  }

  // ----------------------------------------------------------------------------------------------- per frame
  update(realDt) {
    const inp = G.input;
    if (G.state === 'playing' && inp) {
      if (inp.pressed('inventory') || (!G.companion && inp.pressed('companion'))) {
        inp.consume('inventory'); inp.consume('companion');
        if (this.anyOpen()) this.closeAll(); else G.ui.open('inventory');
      } else if (inp.pressed('character')) {
        inp.consume('character');
        if (G.ui.isOpen('character')) this.closeAll(); else G.ui.open('character');
      }
    }
    this.icons.update();
    if (this._warmPortrait > 0) this._warmPortraitStep();
    if (this.anyOpen()) {
      if (this.dirty) this.renderAll();
      if (this.portrait.visible) this.portrait.render();
    }
    this.goldHud.update(realDt);
    this._groundTooltip();
  }

  /**
   * Items on the ground use the same tooltip (Brief #78): while a loot label / drop is hovered (G.loot.labels.hovered),
   * show its tooltip with the comparison next to the label. The loot system can also call showItemTooltip itself.
   */
  _groundTooltip() {
    const lab = G.loot && G.loot.labels;
    const rec = lab && lab.hovered;
    const cur = itemTooltip.visible ? this._groundRec : null;
    // fix round 5: no big tooltip over a fight — hidden while the attack / move (LMB) or RMB is held, and a drop's BODY
    // (not its label) must be hovered for 250 ms before its tooltip opens (a sweep across drops stays clean)
    const now = performance.now();
    // a drop that comes to a resting cursor (it landed there, or the camera followed the walking hero) is a passive
    // hover: no tooltip until the mouse moves — the player did not point at it
    const ms = G.input && G.input.mouse;
    if (ms && (this._gmx === undefined || Math.abs(ms.x - this._gmx) + Math.abs(ms.y - this._gmy) > 2)) { this._gmx = ms.x; this._gmy = ms.y; this._gMoveT = now; }
    const recentMove = now - (this._gMoveT || 0) < 400;
    if (rec !== this._gHovRec) { this._gHovRec = rec; this._gHovT = now; this._gPassive = !!rec && !recentMove; }
    else if (this._gPassive && now - (this._gMoveT || 0) < 50) this._gPassive = false;
    const wd = G.input && G.input.mouse.worldDown;
    const kh = G.input && G.input.keys;
    const held = !!(wd && (wd[0] || wd[2])) || !!(kh && (kh.has('Mouse0') || kh.has('Mouse2')));
    const dwell = !!rec && !this._gPassive && ((lab && lab.hoveredLabel) || now - (this._gHovT || 0) >= 250);
    const ok = rec && rec.item && rec.kind !== 'gold' && G.state === 'playing' && !this.drag.hand && G.input && !G.input.mouse.overUI && !held && dwell;
    if (!ok) {
      if (this._groundRec) { if (itemTooltip.visible && itemTooltip.context === 'ground') hideItemTooltip(); this._groundRec = null; }
      return;
    }
    if (cur === rec && itemTooltip.item === rec.item) return;
    if (itemTooltip.visible && itemTooltip.context !== 'ground') return;
    const r = (lab.rects || []).find((q) => q.rec === rec);
    const anchor = r ? { left: r.x, top: r.y, right: r.x + r.w, bottom: r.y + r.h, width: r.w, height: r.h } : { x: G.input.mouse.x, y: G.input.mouse.y };
    showTip(rec.item, anchor, { context: 'ground' });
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
