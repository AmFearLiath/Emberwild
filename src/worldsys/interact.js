// G.interact — clickable world objects (Brief #17–#20, #94): hover → warm inverted-hull outline + a label plate on the
// 2D overlay; click → the hero walks there and uses it on arrival. Player click priority 45: above ground movement (0),
// below loot labels (50) and enemy attack mode (100), so an enemy under the cursor is always attacked first.
//
//   G.interact.add({id, x, z, r, y, label, sub, color, onUse(handle), enabled() → bool, object | parts()}) → handle
//   handle.remove() · handle.label = '…' · G.interact.hovered · G.interact.use(handle) · G.interact.list
import * as THREE from 'three';
import { G } from '../core/G.js';
import { root, outlineMaterial } from './common.js';
import { groundY } from '../world/ground.js';

const _v = new THREE.Vector3();
const REACH = 0.9;          // m beyond the object's radius: close enough to use it

export class Interact {
  constructor() {
    this.list = new Set();
    this.hovered = null;
    this.pending = null;      // {h, t}
    this._outline = new THREE.Group();
    this._outline.name = 'interactOutline';
    this._outlineFor = null;
    this._n = 0;
  }

  init() {
    G.player?.addClickHandler((e) => this._onClick(e), 45);
    G.ui?.overlay?.add((ctx) => this._draw(ctx), 6);
  }

  add(o = {}) {
    const h = {
      id: o.id || 'ia' + (++this._n), x: o.x, z: o.z, r: o.r ?? 1, y: o.y ?? 1.2, label: o.label || '', sub: o.sub || '',
      color: o.color || '#e8d3a8', onUse: o.onUse || null, enabled: o.enabled || null, object: o.object || null, parts: o.parts || null,
      walk: o.walk !== false, removed: false,
      remove: () => this.remove(h),
    };
    this.list.add(h);
    return h;
  }

  remove(h) {
    if (!h) return;
    h.removed = true;
    this.list.delete(h);
    if (this.hovered === h) this._setHover(null);
    if (this.pending && this.pending.h === h) this.pending = null;
  }

  clear() {
    this.list.clear();
    this._setHover(null);
    this.pending = null;
  }

  isEnabled(h) { return h && !h.removed && (!h.enabled || h.enabled(h)); }

  /** Use now (no walking). */
  use(h) {
    if (!this.isEnabled(h)) return false;
    this.pending = null;
    try { h.onUse && h.onUse(h); } catch (e) { console.error('[interact] onUse', e); }
    return true;
  }

  // ------------------------------------------------------------------ hover
  _pick() {
    const inp = G.input;
    if (!inp || G.state !== 'playing' || inp.mouse.overUI || !G.player || !G.player.alive) return null;
    if ((G.ui && G.ui.hover) || (G.npcs && G.npcs.hover)) return null; // enemy or NPC under cursor wins (no overlay clutter)
    const mx = inp.mouse.x, my = inp.mouse.y, W = window.innerWidth, H = window.innerHeight;
    let best = null, bestD = 1e9;
    const px = G.player.pos.x, pz = G.player.pos.z;
    for (const h of this.list) {
      if (!this.isEnabled(h)) continue;
      const dx = h.x - px, dz = h.z - pz;
      if (dx * dx + dz * dz > 40 * 40) continue;
      const gy = groundY(h.x, h.z);
      // screen-space test: an ellipse around the projected body (base → label height)
      _v.set(h.x, gy + h.y * 0.5, h.z).project(G.camera);
      if (_v.z > 1) continue;
      const cx = (_v.x * 0.5 + 0.5) * W, cy = (-_v.y * 0.5 + 0.5) * H;
      _v.set(h.x + h.r, gy + h.y * 0.5, h.z).project(G.camera);
      const rpx = Math.max(18, Math.abs((_v.x * 0.5 + 0.5) * W - cx) * 1.15);
      _v.set(h.x, gy + h.y, h.z).project(G.camera);
      const ry = Math.max(18, Math.abs((-_v.y * 0.5 + 0.5) * H - cy) * 1.25);
      const ex = (mx - cx) / rpx, ey = (my - cy) / ry;
      let d = ex * ex + ey * ey;
      // Third-Person-Zielmarke: der Bodentreffer liegt weit hinter dem Objekt – dort zählt nur das Bild um den
      // Körper (nicht für reine Bodenflächen ohne Modell, und nur in Reichweite des Blicks)
      if (inp.aiming && G.cam?.activeView === 'third') {
        if ((!h.object && !h.parts) || dx * dx + dz * dz > 26 * 26) d = 1e9;
      } else if (inp.groundValid) {
        // ground test as well (cursor on the object's footprint)
        const gx = inp.ground.x - h.x, gz = inp.ground.z - h.z;
        const gDistSq = gx * gx + gz * gz;
        const footprintR = h.r + 0.35;
        if (gDistSq <= footprintR * footprintR) {
          d = Math.min(d, gDistSq / (footprintR * footprintR));
        } else if (!h.object && !h.parts) {
          // Pure ground/area interactables without 3D mesh must not trigger from distant screen-space projection
          d = 1e9;
        } else {
          // For 3D objects, allow screen-space test only if the ray's ground hit is within plausible object shadow
          const maxReach = h.r + Math.max(2.0, (h.y || 1.5) * 1.35);
          if (gDistSq > maxReach * maxReach) {
            d = 1e9;
          }
        }
      }
      if (d < 1 && d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  _setHover(h) {
    if (this.hovered === h) return;
    this.hovered = h;
    this._buildOutline(h);
  }

  _buildOutline(h) {
    const g = this._outline;
    for (let i = g.children.length - 1; i >= 0; i--) g.remove(g.children[i]);
    this._outlineFor = h;
    if (!h) { if (g.parent) g.parent.remove(g); return; }
    const mat = outlineMaterial();
    const list = [];
    if (h.parts) { try { for (const p of h.parts() || []) list.push(p); } catch (e) { /* optional */ } }
    else if (h.object) {
      h.object.updateWorldMatrix(true, true);
      h.object.traverse((o) => { if (o.isMesh && o.visible && o.geometry && o.geometry.attributes.normal) list.push({ geometry: o.geometry, matrix: o.matrixWorld }); });
    }
    for (const p of list) {
      if (!p.geometry || !p.geometry.attributes.normal) continue;
      const m = new THREE.Mesh(p.geometry, mat);
      m.matrixAutoUpdate = false;
      m.matrix.copy(p.matrix);
      m.renderOrder = 2;
      m.frustumCulled = false;
      g.add(m);
    }
    root().add(g);
  }

  // ------------------------------------------------------------------ click → walk → use
  _onClick(e) {
    if (e.button !== 0 || G.state !== 'playing' || !G.player || !G.player.alive) return false;
    const h = this.hovered && this.isEnabled(this.hovered) ? this.hovered : this._pick();
    if (!h) { this.pending = null; return false; }
    return this.walkUse(h);
  }

  /** Benutzen, wenn in Reichweite – sonst hinlaufen und bei Ankunft benutzen (Klick und Interaktionstaste). */
  walkUse(h) {
    const p = G.player;
    if (!p || !this.isEnabled(h)) return false;
    const d = Math.hypot(p.pos.x - h.x, p.pos.z - h.z);
    G.fx?.ring(h.x, h.z, 0xffc870, h.r + 0.5, 0.3, { startRadius: h.r * 0.5, thickness: 0.25, intensity: 1.4 });
    if (d <= h.r + REACH || !h.walk) { this.use(h); return true; }
    // walk to the closest reachable point next to it
    const ax = p.pos.x - h.x, az = p.pos.z - h.z, l = Math.hypot(ax, az) || 1;
    const tx = h.x + (ax / l) * (h.r + 0.45), tz = h.z + (az / l) * (h.r + 0.45);
    const spot = G.nav ? (G.nav.nearestWalkable(tx, tz, p.radius, 3) || { x: tx, z: tz }) : { x: tx, z: tz };
    p.moveTo(spot.x, spot.z);
    if ('_heldT' in p) p._heldT = -1e9;       // a held button must not turn into hold-to-walk
    this.pending = { h, t: 0 };
    return true;
  }

  update(dt, rdt) {
    // hover (real time: works while the hero stands still)
    const h = this._pick();
    this._setHover(h);
    if (this.hovered && this._outlineFor === this.hovered && this.hovered.object) {
      // follow animated objects (chest lids etc.)
      let i = 0;
      this.hovered.object.updateWorldMatrix(true, true);
      this.hovered.object.traverse((o) => {
        if (o.isMesh && o.visible && o.geometry && o.geometry.attributes.normal) { const m = this._outline.children[i++]; if (m) m.matrix.copy(o.matrixWorld); }
      });
    }
    const pm = this._outline.children.length ? outlineMaterial() : null;
    if (pm) pm.uniforms.uAlpha.value = 0.75 + 0.2 * Math.sin((G.time?.realNow || performance.now() / 1000) * 6);
    // walk-to-use order
    const pe = this.pending;
    if (!pe) return;
    const p = G.player;
    if (!p || !p.alive || G.state !== 'playing' || !this.isEnabled(pe.h)) { this.pending = null; return; }
    pe.t += dt;
    const d = Math.hypot(p.pos.x - pe.h.x, p.pos.z - pe.h.z);
    if (d <= pe.h.r + REACH) { p.stop?.(); this.use(pe.h); return; }
    // the hero stopped short (blocked / new order elsewhere) → give up
    if (!p.dest && pe.t > 0.25) this.pending = null;
    if (pe.t > 12) this.pending = null;
  }

  // ------------------------------------------------------------------ label plate
  _draw(ctx) {
    const h = this.hovered;
    if (!h || G.state !== 'playing') return;
    _v.set(h.x, groundY(h.x, h.z) + h.y + 0.35, h.z).project(G.camera);
    if (_v.z > 1) return;
    const W = window.innerWidth, H = window.innerHeight;
    const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
    ctx.save();
    ctx.font = '600 15px Georgia, "Times New Roman", serif';
    const tw = ctx.measureText(h.label).width;
    let sw = 0;
    if (h.sub) { ctx.font = 'italic 12px Georgia, serif'; sw = ctx.measureText(h.sub).width; }
    const w = Math.max(tw, sw) + 22, hh = h.sub ? 40 : 24;
    const bx = Math.round(x - w / 2), by = Math.round(y - hh);
    ctx.fillStyle = 'rgba(10,8,7,0.82)';
    ctx.strokeStyle = 'rgba(200,160,90,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(bx + 0.5, by + 0.5, w, hh); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(200,160,90,0.5)';
    ctx.fillRect(bx + 4, by + hh - 3, w - 7, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 15px Georgia, "Times New Roman", serif';
    ctx.fillStyle = h.color;
    ctx.fillText(h.label, x, by + 12.5);
    if (h.sub) { ctx.font = 'italic 12px Georgia, serif'; ctx.fillStyle = 'rgba(214,200,170,0.85)'; ctx.fillText(h.sub, x, by + 28); }
    ctx.restore();
  }
}
