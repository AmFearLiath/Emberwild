// Drag & drop / click-to-carry for the inventory screens (pass-3 contract "Interaction"):
//  • press + move = drag (released → drop), press + release = carry (item sticks to the cursor until the next click);
//  • placement preview on grids (green = free, amber = swap with the one item under it, red = invalid) and on paper-doll
//    slots (valid slots glow while an item is held);
//  • swap on drop (the displaced item goes back to where the dragged one came from, else it is carried);
//  • dropping outside every panel drops the item on the ground (G.loot.drop) — a full-screen catcher sits between the
//    world and the panels while an item is held, so no world click (movement, attack) ever fires;
//  • right-click / Esc while holding = put it back; Ctrl/Shift-click = move between bag and stash.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { itemSize } from '../../inventory/grid.js';
import { hideItemTooltip } from './tooltipView.js';

const CSS = `
#inv-catcher { position: fixed; inset: 0; z-index: 24; pointer-events: auto; cursor: grabbing; background: transparent; }
#inv-catcher.hidden { display: none; }
#inv-catcher.ground { cursor: alias; }
#inv-ghost { position: fixed; left: 0; top: 0; z-index: 70; pointer-events: none; box-sizing: border-box; border-radius: 2px; border: 1px solid var(--ib, #888);
  background: radial-gradient(ellipse at 50% 58%, var(--ig, rgba(60,60,60,.4)), rgba(8,6,5,.5) 100%); box-shadow: 0 10px 26px rgba(0,0,0,.75), 0 0 14px var(--igl, transparent);
  opacity: .94; transform-origin: 0 0; }
#inv-ghost.hidden { display: none; }
#inv-ghost img { position: absolute; inset: 3px; width: calc(100% - 6px); height: calc(100% - 6px); object-fit: contain; filter: drop-shadow(0 4px 6px rgba(0,0,0,.6)); }
#inv-ghost .gh-tip { position: absolute; left: 50%; bottom: 100%; transform: translate(-50%, -8px); white-space: nowrap; font-family: var(--font-display); font-size: 11px;
  letter-spacing: .12em; text-transform: uppercase; color: #f2dfc0; background: rgba(10,8,6,.88); border: 1px solid #6a4a2a; padding: 2px 8px; display: none; }
#inv-ghost.ground .gh-tip { display: block; }
`;

const DRAG_START_PX = 5;

export class DragController {
  constructor(ui) {
    injectCSS('inv-drag', CSS);
    this.ui = ui;
    this.hand = null;         // {item, origin, mode: 'drag'|'carry', grab: {x, y} (cells)}
    this.pending = null;      // press waiting to become a drag or a click
    this.catcher = el('div', { id: 'inv-catcher', class: 'hidden' });
    this.ghostImg = el('img', { draggable: false, alt: '' });
    this.ghost = el('div', { id: 'inv-ghost', class: 'hidden inv-item' }, this.ghostImg, el('div', { class: 'gh-tip', text: 'Drop on the ground' }));
    const root = document.getElementById('ui') || document.body;
    root.append(this.catcher, this.ghost);
    this.mouse = { x: 0, y: 0 };
    window.addEventListener('mousemove', (e) => this._move(e), true);
    window.addEventListener('mouseup', (e) => this._up(e), true);
    window.addEventListener('mousedown', (e) => this._down(e), true);
    this.catcher.addEventListener('contextmenu', (e) => { e.preventDefault(); this.cancel(); });
    this.stats = { drops: 0, swaps: 0, ground: 0, cancels: 0 };
  }

  // -------------------------------------------------------------------------------------------- press / pick
  /** Mouse-down on an item: src {kind: 'bag'|'stash'|'equip', owner, entry | slot, el}. */
  press(e, src) {
    if (this.hand) return;                       // carry mode: the window handler drops instead
    if (e.ctrlKey || e.shiftKey || e.metaKey) { this.ui.quickMove(src); return; }
    this.pending = { src, x: e.clientX, y: e.clientY };
  }

  _move(e) {
    this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    if (this.pending && !this.hand) {
      const p = this.pending;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > DRAG_START_PX) {
        this.pending = null;
        this.pick(p.src, 'drag', p.x, p.y);
      }
    }
    if (this.hand) this._updateGhost();
  }

  _up(e) {
    if (e.button !== 0) return;
    if (this.pending && !this.hand) {
      const p = this.pending;
      this.pending = null;
      this.pick(p.src, 'carry', e.clientX, e.clientY);
      return;
    }
    if (this.hand && this.hand.mode === 'drag') { e.stopPropagation(); this.drop(e.clientX, e.clientY); }
  }

  _down(e) {
    if (!this.hand || this.hand.mode !== 'carry') return;
    if (this.hand.t0 && performance.now() - this.hand.t0 < 60) return;
    e.stopPropagation(); e.preventDefault();
    if (e.button === 2) { this.cancel(); return; }
    if (e.button === 0) this.drop(e.clientX, e.clientY);
  }

  /** Take an item onto the cursor (removed from its grid / slot while held). */
  pick(src, mode, cx, cy) {
    const item = src.entry ? src.entry.item : src.item;
    if (!item) return false;
    let origin;
    if (src.kind === 'bag') {
      const e = G.inventory.grid.remove(item.uid);
      if (!e) return false;
      origin = { kind: 'bag', x: e.x, y: e.y };
    } else if (src.kind === 'stash') {
      const tab = this.ui.stashTab;
      const e = G.stash.grid(tab).remove(item.uid);
      if (!e) return false;
      origin = { kind: 'stash', tab, x: e.x, y: e.y };
    } else if (src.kind === 'equip') {
      if (!G.equipment.unequip(src.slot, { bag: false, silent: true })) return false;
      origin = { kind: 'equip', slot: src.slot };
    } else return false;
    // grab point (in cells) = where on the item the cursor was
    let grab = { x: itemSize(item).w / 2 - 0.5, y: itemSize(item).h / 2 - 0.5 };
    if (src.el && src.kind !== 'equip') {
      const r = src.el.getBoundingClientRect();
      const s = itemSize(item);
      const cp = r.width / s.w;
      grab = { x: Math.max(0, Math.min(s.w - 1, Math.floor((cx - r.left) / cp))), y: Math.max(0, Math.min(s.h - 1, Math.floor((cy - r.top) / cp))) };
    }
    this.hand = { item, origin, mode, grab, t0: performance.now() };
    hideItemTooltip();
    if (origin.kind !== 'equip') G.audio?.play?.('ui_drag');
    this.ghost.className = `inv-item r-${item.rarity}`;
    this.ghost.id = 'inv-ghost';
    this.ui.icons.apply(this.ghostImg, item);
    this.catcher.classList.remove('hidden');
    this.ui.onHandChanged(this.hand);
    this.mouse.x = cx; this.mouse.y = cy;
    this._updateGhost();
    return true;
  }

  // ---------------------------------------------------------------------------------------- preview + ghost
  _cellPx() { return this.ui.bagGrid.cellPx(); }

  _updateGhost() {
    const h = this.hand;
    if (!h) return;
    const cp = this._cellPx();
    const s = itemSize(h.item);
    const gx = this.mouse.x - (h.grab.x + 0.5) * cp;
    const gy = this.mouse.y - (h.grab.y + 0.5) * cp;
    const g = this.ghost;
    g.style.width = s.w * cp + 'px';
    g.style.height = s.h * cp + 'px';
    g.style.transform = `translate(${Math.round(gx)}px, ${Math.round(gy)}px)`;
    const t = this.resolve(this.mouse.x, this.mouse.y);
    this._showPreview(t);
    const ground = t.kind === 'ground';
    g.classList.toggle('ground', ground);
    this.catcher.classList.toggle('ground', ground);
  }

  _showPreview(t) {
    for (const g of this.ui.gridTargets()) if (g !== t.grid) g.clearPreview();
    this.ui.doll.previewSlot(t.kind === 'slot' ? t.slot : null, t.kind === 'slot' ? t.ok : false);
    if (t.kind === 'grid') t.grid.preview(t.rect, t.mode, t.swap ? t.swap.item.uid : null);
  }

  /**
   * What a drop at (cx, cy) would do:
   *  {kind: 'grid', grid, model, rect, mode: 'ok'|'swap'|'bad', swap} | {kind: 'slot', slot, ok, reason} |
   *  {kind: 'panel'} (inside a panel, no target) | {kind: 'ground'}
   */
  resolve(cx, cy) {
    const h = this.hand;
    for (const g of this.ui.gridTargets()) {
      const rect = g.hit(cx, cy, h.item, h.grab);
      if (!rect) continue;
      const over = g.grid.overlapping(h.item, rect.x, rect.y, h.item.uid);
      const mode = over.length === 0 ? 'ok' : over.length === 1 ? 'swap' : 'bad';
      return { kind: 'grid', grid: g, model: g.grid, rect, mode, swap: over.length === 1 ? over[0] : null };
    }
    const slot = this.ui.doll.slotAt(cx, cy);
    if (slot) {
      const reason = G.equipment.reasonFor(h.item, slot);
      return { kind: 'slot', slot, ok: !reason, reason };
    }
    if (this.ui.insidePanel(cx, cy)) return { kind: 'panel' };
    return { kind: 'ground' };
  }

  // ----------------------------------------------------------------------------------------------- dropping
  drop(cx, cy) {
    const h = this.hand;
    if (!h) return false;
    const t = this.resolve(cx, cy);
    let done = false;
    if (t.kind === 'grid') done = this._dropGrid(t);
    else if (t.kind === 'slot') done = this._dropSlot(t);
    else if (t.kind === 'ground') done = this._dropGround();
    else if (h.mode === 'drag') done = this.cancel();
    if (!done && this.hand && this.hand.mode === 'drag') this.cancel();
    this._refresh();
    return done;
  }

  _dropGrid(t) {
    const h = this.hand;
    if (t.mode === 'bad') { this._deny('Not enough room there'); return false; }
    const model = t.model;
    let displaced = null;
    if (t.mode === 'swap') {
      displaced = t.swap.item;
      model.remove(displaced.uid);
    }
    if (!model.place(h.item, t.rect.x, t.rect.y)) {
      if (displaced) model.place(displaced, t.swap.x, t.swap.y);
      this._deny('Not enough room there');
      return false;
    }
    G.audio?.play?.('ui_drop');
    this.stats.drops++;
    const origin = h.origin;
    this._clearHand();
    if (displaced) {
      this.stats.swaps++;
      if (h.mode === 'drag' && this._putBack(displaced, origin, { swap: true })) return true;
      this._take(displaced, { kind: model === G.inventory.grid ? 'bag' : 'stash', tab: this.ui.stashTab, x: t.swap.x, y: t.swap.y }, 'carry');
    }
    return true;
  }

  _dropSlot(t) {
    const h = this.hand;
    if (!t.ok) { this._deny(t.reason || 'Cannot equip that there'); return false; }
    const r = G.equipment.equip(h.item, t.slot, { from: 'none', bag: 'extra' });
    if (!r.ok) { this._deny(r.reason); return false; }
    this.stats.drops++;
    const origin = h.origin;
    this._clearHand();
    const left = r.swapped.slice();
    if (left.length) {
      this.stats.swaps++;
      const first = left.shift();
      if (!(h.mode === 'drag' && this._putBack(first, origin, { swap: true }))) this._take(first, { kind: 'bag' }, 'carry');
      for (const it of left) if (!G.inventory.add(it)) this._fallback(it);
    }
    return true;
  }

  _dropGround() {
    const h = this.hand;
    if (!G.loot || typeof G.loot.drop !== 'function' || !G.player) {
      this._deny('You cannot drop items here');
      return false;
    }
    const p = G.player.pos;
    let dx = 0, dz = 1;
    if (G.input && G.input.groundValid) { dx = G.input.ground.x - p.x; dz = G.input.ground.z - p.z; }
    const d = Math.hypot(dx, dz) || 1;
    let x = p.x + (dx / d) * 1.3, z = p.z + (dz / d) * 1.3;
    if (G.nav && G.nav.nearestWalkable) { const s = G.nav.nearestWalkable(x, z, 0.3, 3); if (s) { x = s.x; z = s.z; } }
    const item = h.item;
    this._clearHand();
    try {
      G.loot.drop(item, x, z, { fromX: p.x, fromZ: p.z, burst: false, fromPlayer: true });
    } catch (e) {
      console.error('[inventory] ground drop failed', e);
      this._fallback(item);
      return false;
    }
    this.stats.ground++;
    G.events.emit('inventory:changed', { reason: 'ground' });
    return true;
  }

  /** Return the held item to where it came from (or anywhere safe). */
  cancel() {
    const h = this.hand;
    if (!h) return false;
    this._clearHand();
    if (!this._putBack(h.item, h.origin)) this._fallback(h.item);
    this.stats.cancels++;
    this._refresh();
    return true;
  }

  /** Try to put an item at an origin descriptor (bag / stash cell, equip slot). */
  _putBack(item, origin, o = {}) {
    if (!origin) return false;
    if (origin.kind === 'bag') return G.inventory.grid.place(item, origin.x, origin.y) || (!o.swap && G.inventory.add(item));
    if (origin.kind === 'stash') { const g = G.stash.grid(origin.tab); return g.place(item, origin.x, origin.y) || (!o.swap && g.add(item)); }
    if (origin.kind === 'equip') {
      if (!G.equipment.canEquip(item, origin.slot) || G.equipment.get(origin.slot)) return false;
      return G.equipment.equip(item, origin.slot, { from: 'none', bag: 'all', silent: true }).ok;
    }
    return false;
  }

  /** Last resort for an item that has nowhere to go: bag, stash, ground. Never loses it. */
  _fallback(item) {
    if (G.inventory.add(item)) return;
    if (G.stash.add(item) >= 0) { G.ui?.toast?.(`${item.name} was moved to the stash`); return; }
    if (G.loot?.drop && G.player) { G.loot.drop(item, G.player.pos.x, G.player.pos.z, {}); return; }
    G.character.cursorItem = item;
  }

  _take(item, origin, mode) {
    this.hand = { item, origin, mode, grab: { x: itemSize(item).w / 2 - 0.5, y: itemSize(item).h / 2 - 0.5 }, t0: performance.now() };
    this.ghost.className = `inv-item r-${item.rarity}`;
    this.ui.icons.apply(this.ghostImg, item);
    this.catcher.classList.remove('hidden');
    this.ui.onHandChanged(this.hand);
    this._updateGhost();
  }

  _clearHand() {
    this.hand = null;
    this.ghost.classList.add('hidden');
    this.catcher.classList.add('hidden');
    for (const g of this.ui.gridTargets()) g.clearPreview();
    this.ui.doll.previewSlot(null, false);
    this.ui.onHandChanged(null);
  }

  _deny(reason) {
    G.audio?.play?.('ui_error');
    if (reason) G.ui?.toast?.(reason);
  }

  _refresh() { this.ui.renderAll(); }
}
