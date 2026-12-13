// Ground-loot labels on #overlay2d (Brief #80 "show items on ground" key, DESIGN §1 loot dopamine):
//   • rarity-coloured name plates above the drops, cached as small canvases (drawImage per label, no per-frame text)
//   • rare / legendary / unique always visible, others while hovered or while Alt is held (G.loot.showAll)
//   • non-overlapping: labels are placed greedily (rarity first, then drop order) and pushed up past the ones already
//     placed; a pushed label gets a thin leader line down to its item
//   • hover: the label under the cursor, else the nearest drop body on screen → `hovered` (click target, brighter rim)
//   • off-screen legendary / unique drops get a pulsing glint + chevron on the screen edge
//   • floating gold / message text over the hero ("+37", "Inventory full")
// Projection and layout run inside the overlay draw (after the camera update), so labels never lag the 3D drops.
import { G } from '../core/G.js';
import { RARITY_CSS, RARITY_ORDER, GOLD_CSS, isEventRarity } from './visuals.js';
import { groundY } from '../world/ground.js';

const FONT = '600 13px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const FONT_BIG = '700 14px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const FONT_FLOAT = '700 21px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const LABEL_H = 19;
const GAP = 2;
const MAX_LABEL_DIST = 40;       // m from the hero
const BODY_PICK_PX = 30;         // hover radius around a drop's screen position (scaled by its size)
const MAGIC_UP_MAX = 6;          // magic upgrades labelled without Alt: the nearest 6 …
const MAGIC_UP_DIST = 16;        // … within 16 m of the hero
const BORDER = {
  common: 'rgba(214,210,200,0.22)', magic: 'rgba(111,141,255,0.55)', rare: 'rgba(255,213,74,0.7)',
  legendary: 'rgba(255,138,42,0.95)', unique: 'rgba(230,194,122,0.95)', gold: 'rgba(255,207,90,0.0)',
};

export class LootLabels {
  constructor(loot) {
    this.loot = loot;
    this.cache = new Map();      // rec.id → {canvas, w, h}
    this.rects = [];             // placed label rects this frame [{x, y, w, h, rec}]
    this.hovered = null;         // ground record under the cursor (item or gold)
    this.floats = [];            // floating texts over the hero
    this.visibleCount = 0;
    this.edgeGlints = 0;
    this._cands = [];
    this._vp = null;
  }

  init() {
    G.ui.overlay.add((ctx, w, h) => { try { this.draw(ctx, w, h); } catch (e) { if (!this._err) { this._err = true; console.error('[loot] labels', e); } } }, 4);
    G.ui.overlay.add((ctx, w, h) => this.drawTop(ctx, w, h), 11);
    try { const c = G.ui.overlay.ctx; c.save(); c.font = FONT; c.measureText('Emberwild'); c.font = FONT_FLOAT; c.measureText('+0'); c.restore(); } catch (e) { /* warm fonts */ }
  }

  forget(rec) { this.cache.delete(rec.id); if (this.hovered === rec) this.hovered = null; }
  clear() { this.cache.clear(); this.rects.length = 0; this.hovered = null; this.floats.length = 0; }

  /** Label canvas for a ground record (cached). */
  _label(rec) {
    const gold = rec.kind === 'gold';
    // pass 3: a green ▲ before the name marks an upgrade over what the hero wears (G.upgrades, item power)
    const upg = !gold && !!(G.upgrades && G.upgrades.isUpgrade(rec.item));
    let L = this.cache.get(rec.id);
    if (L && L.upg === upg) return L;
    const dpr = G.ui.overlay.dpr || 1;
    const rarity = gold ? 'gold' : rec.rarity;
    const big = !gold && RARITY_ORDER[rarity] >= 3;
    const text = gold ? `${rec.amount} Gold` : rec.item.name;
    const m = G.ui.overlay.ctx;
    m.save(); m.font = big ? FONT_BIG : FONT; const tw = Math.ceil(m.measureText(text).width); m.restore();
    const orn = big ? 9 : 0;
    const ua = upg ? 13 : 0;                    // room for the upgrade arrow
    const w = tw + 14 + orn * 2 + ua, h = LABEL_H + (big ? 2 : 0);
    const pad = big ? 6 : 1;
    const c = document.createElement('canvas');
    c.width = Math.ceil((w + pad * 2) * dpr); c.height = Math.ceil((h + pad * 2) * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.translate(pad, pad);
    const col = gold ? GOLD_CSS : RARITY_CSS[rarity];
    if (big) { g.shadowColor = col; g.shadowBlur = 8; }
    g.fillStyle = gold ? 'rgba(10,8,4,0.62)' : 'rgba(9,8,8,0.84)';
    g.fillRect(0, 0, w, h);
    g.shadowBlur = 0;
    g.strokeStyle = BORDER[rarity] || BORDER.common;
    g.lineWidth = 1;
    if (!gold) g.strokeRect(0.5, 0.5, w - 1, h - 1);
    if (big) {
      // small diamond ornaments at both ends (legendary / unique)
      g.fillStyle = col;
      for (const x of [orn * 0.55, w - orn * 0.55]) { g.beginPath(); g.moveTo(x, h / 2 - 4); g.lineTo(x + 3.5, h / 2); g.lineTo(x, h / 2 + 4); g.lineTo(x - 3.5, h / 2); g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(255,240,210,0.25)'; g.strokeRect(2.5, 2.5, w - 5, h - 5);
    }
    g.font = big ? FONT_BIG : FONT;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.strokeText(text, w / 2 + ua / 2, h / 2 + 0.5);
    g.fillStyle = col;
    g.fillText(text, w / 2 + ua / 2, h / 2 + 0.5);
    if (upg) {
      const ax = orn + 9, ay = h / 2;
      g.beginPath(); g.moveTo(ax, ay - 5); g.lineTo(ax + 5, ay + 4); g.lineTo(ax - 5, ay + 4); g.closePath();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.stroke();
      g.fillStyle = '#6be05a'; g.fill();
    }
    L = { canvas: c, w, h, pad, upg };
    this.cache.set(rec.id, L);
    return L;
  }

  /** Screen rects of the HUD pieces labels must not cover (re-measured twice a second; overlay CSS px). */
  _hudKeepOut(W, H) {
    const now = performance.now();
    const stackKey = G.ui && G.ui.stack ? G.ui.stack.join(',') : '';
    if (this._keep && now - this._keepT < 500 && this._keepW === W && this._keepH === H && this._keepS === stackKey) return this._keep;
    this._keepT = now; this._keepW = W; this._keepH = H; this._keepS = stackKey;
    const out = [];
    // open panels (character / inventory / talents / skills …): their frames are slightly translucent, ground labels
    // showed through them as ghost text
    const els = [];
    if (G.ui && G.ui.stack) {
      for (const id of G.ui.stack) {
        if (id === 'dev') continue;
        const pe = G.ui.panels.get(id)?.el;
        if (!pe) continue;
        els.push(pe, ...pe.children);
      }
    }
    const ov = document.getElementById('overlay2d');
    const o = ov ? ov.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H };
    const sx = o.width > 0 ? W / o.width : 1;
    for (const sel of ['#hud-globe', '#hud-globe-res', '#hud .hud-block', '#hud-minimap', '#hud-minimap > *', '#hud-quests', '#hud-streak.show', '#boss-bar', '#ui-toasts .ui-toast', '#hud .hud-buff']) {
      for (const e of document.querySelectorAll(sel)) {
        const cs = getComputedStyle(e);   // (offsetParent is null for position: fixed — not a visibility test)
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05) els.push(e);
      }
    }
    for (const e of els) {
      const r = e.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) continue;
      if (r.width >= o.width * 0.98 && r.height >= (o.height || H) * 0.98) continue;   // full-screen wrapper: its children count
      out.push({ x0: (r.left - o.left) * sx - 4, y0: (r.top - o.top) * sx - 4, x1: (r.right - o.left) * sx + 4, y1: (r.bottom - o.top) * sx + 4 });
    }
    this._keep = out;
    return out;
  }

  /** Label rect under a screen point (last drawn frame) → ground record or null. */
  labelAt(mx, my) {
    for (let i = this.rects.length - 1; i >= 0; i--) {
      const r = this.rects[i];
      if (mx >= r.x - 2 && mx <= r.x + r.w + 2 && my >= r.y - 2 && my <= r.y + r.h + 2) return r.rec;
    }
    return null;
  }

  _project(x, y, z, out) {
    y += groundY(x, z);
    const e = this._vp.elements;
    const cx = e[0] * x + e[4] * y + e[8] * z + e[12];
    const cy = e[1] * x + e[5] * y + e[9] * z + e[13];
    const cw = e[3] * x + e[7] * y + e[11] * z + e[15];
    out.behind = cw <= 0.01;
    const iw = 1 / Math.max(0.01, Math.abs(cw));
    out.nx = cx * iw; out.ny = cy * iw;
    out.x = (out.nx * 0.5 + 0.5) * this._W;
    out.y = (-out.ny * 0.5 + 0.5) * this._H;
    return out;
  }

  draw(ctx, W, H) {
    this.rects.length = 0;
    this.visibleCount = 0;
    this.edgeGlints = 0;
    const loot = this.loot;
    const st = G.state;
    const inGame = st === 'playing' || st === 'paused' || st === 'dead';
    if (!inGame || !G.camera || !G.player) { this.hovered = null; return; }
    const cam = G.camera;
    if (!this._vp) this._vp = new cam.projectionMatrix.constructor();
    this._vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this._W = W; this._H = H;
    const pp = G.player.pos;
    const inp = G.input;
    const mouseOk = inp && !inp.mouse.overUI && st === 'playing' && inp.mouse.inside !== false;
    const mx = inp ? inp.mouse.x : -1e4, my = inp ? inp.mouse.y : -1e4;
    const showAll = loot.showAll;
    const hideCommon = loot.filter === 'hideCommon';
    const P = { x: 0, y: 0, nx: 0, ny: 0, behind: false };
    const B = { x: 0, y: 0, nx: 0, ny: 0, behind: false };

    // ---- hover: the label under the cursor (previous layout), else the nearest body on screen
    let hov = mouseOk ? this._prevLabelAt(mx, my) : null;
    if (hov && (hov.removed || !loot.isShown(hov))) hov = null;
    // fix round 5: a label under the cursor wins over an enemy standing on the item (skillSystem checks hoveredLabel,
    // so "Click: pick up" is what the click does); a drop's BODY under an enemy is not hovered (the click attacks)
    this.hoveredLabel = !!hov;
    const eh = G.ui && G.ui.hover;
    const enemyOver = !!(eh && eh.faction === 'enemy' && eh.alive !== false && !eh.dead);
    const cands = this._cands;
    cands.length = 0;
    let bestD = 1e9, bestBody = null;
    const zoomK = 22 / Math.max(8, G.cam?.distance || G.cam?.zoom || 22);
    const lists = [loot.items, loot.golds];
    for (let li = 0; li < 2; li++) {
      const list = lists[li];
      for (let i = 0; i < list.length; i++) {
        const rec = list[i];
        if (rec.phase === 'wait' || rec.phase === 'pick' || !loot.isShown(rec)) continue;
        const dx = rec.x - pp.x, dz = rec.z - pp.z;
        if (dx * dx + dz * dz > MAX_LABEL_DIST * MAX_LABEL_DIST) continue;
        this._project(rec.x, (rec.cy || 0.15) + Math.max(0, rec.y || 0), rec.z, B);
        if (B.behind || B.x < -60 || B.x > W + 60 || B.y < -60 || B.y > H + 60) continue;
        rec.sx = B.x; rec.sy = B.y;
        // a drop in flight is not hoverable (its tooltip would cover the drop moment); it is once it touches down
        if (mouseOk && !hov && !enemyOver && rec.phase !== 'fly') {
          const pr = BODY_PICK_PX * zoomK * Math.max(0.8, Math.min(1.8, rec.pickR || 1));
          const d = Math.hypot(B.x - mx, B.y - my);
          if (d < pr && d < bestD) { bestD = d; bestBody = rec; }
        }
        cands.push(rec);
      }
    }
    if (!hov) hov = bestBody;
    if (hov !== this.hovered) { this.hovered = hov; loot.markDirty(); }

    // ---- which labels show
    const vis = this._vis || (this._vis = []);
    vis.length = 0;
    const mUp = this._mUp || (this._mUp = []);
    mUp.length = 0;
    for (const rec of cands) {
      if (rec.phase === 'fly' || rec.phase === 'magnet') continue;   // labels appear when the drop lands (anticipation)
      if (rec.kind === 'gold') { if (showAll || rec === hov) vis.push(rec); continue; }
      const ord = RARITY_ORDER[rec.rarity] || 0;
      if (ord === 0 && hideCommon) continue;
      if (ord >= 2 || showAll || rec === hov) vis.push(rec);
      // pass 3: a magic upgrade over the worn gear also shows its label (the loot itch must be readable) — the nearest
      // MAGIC_UP_MAX within MAGIC_UP_DIST, so a loot shower over a fresh hero (every slot empty) does not bury the screen
      else if (ord === 1 && G.upgrades && G.upgrades.isUpgrade(rec.item)) {
        const d2 = (rec.x - pp.x) * (rec.x - pp.x) + (rec.z - pp.z) * (rec.z - pp.z);
        if (d2 < MAGIC_UP_DIST * MAGIC_UP_DIST) { rec._ld2 = d2; mUp.push(rec); }
      }
    }
    if (mUp.length) {
      if (mUp.length > MAGIC_UP_MAX) mUp.sort((a, b) => a._ld2 - b._ld2);
      for (let i = 0; i < mUp.length && i < MAGIC_UP_MAX; i++) vis.push(mUp[i]);
    }
    vis.sort((a, b) => (b.kind === 'gold' ? -1 : RARITY_ORDER[b.rarity]) - (a.kind === 'gold' ? -1 : RARITY_ORDER[a.rarity]) || a.id - b.id);

    // ---- greedy stacking (each label pushed up past the overlapping ones already placed)
    // fix round: the HUD (globes, skill bar, minimap, quest tracker) is a keep-out zone, and a label that finds no free
    // row is left out (lowest rarity first — vis is sorted rarity-first) instead of being drawn over another one
    const keep = this._hudKeepOut(W, H);
    const placed = this.rects;
    for (const rec of vis) {
      const L = this._label(rec);
      const ay = 0.3 + Math.max(0, rec.y || 0);
      this._project(rec.x, ay + (rec.topY || 0), rec.z, P);
      if (P.behind) continue;
      const x = Math.round(P.x - L.w / 2);
      const baseY = Math.round(P.y - L.h);
      // nearest free row: above first, then below, alternating (a pile of drops forms a compact block around it)
      let y = baseY, free = false;
      const step = L.h + GAP;
      for (let tries = 0; tries < 30; tries++) {
        const k2 = (tries + 1) >> 1;
        const cy = tries === 0 ? baseY : baseY + (tries % 2 ? -k2 : k2 * 0.999) * step;
        let hit = false;
        for (let k = 0; k < placed.length; k++) {
          const q = placed[k];
          if (x < q.x + q.w + GAP && x + L.w + GAP > q.x && cy < q.y + q.h + GAP && cy + L.h + GAP > q.y) { hit = true; break; }
        }
        if (!hit) {
          for (let k = 0; k < keep.length; k++) {
            const q = keep[k];
            if (x < q.x1 && x + L.w > q.x0 && cy < q.y1 && cy + L.h > q.y0) { hit = true; break; }
          }
        }
        y = Math.round(cy);
        if (!hit) { free = true; break; }
      }
      if (!free && rec !== hov) continue;
      placed.push({ x, y, w: L.w, h: L.h, rec, ax: P.x, ay: P.y, pushed: Math.abs(baseY - y) });
    }
    this._prevRects = placed.slice();

    // ---- draw: leader lines, then plates (hovered gets a bright frame)
    ctx.save();
    ctx.lineWidth = 1;
    for (const r of placed) {
      if (r.pushed <= 6) continue;
      const col = r.rec.kind === 'gold' ? GOLD_CSS : RARITY_CSS[r.rec.rarity];
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = col;
      const ly = r.y + r.h < r.ay ? r.y + r.h : r.y;   // from the label edge that faces its drop
      ctx.beginPath(); ctx.moveTo(r.x + r.w / 2, ly); ctx.lineTo(r.ax, r.ay + 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const r of placed) {
      const L = this.cache.get(r.rec.id);
      ctx.drawImage(L.canvas, r.x - L.pad, r.y - L.pad, L.w + L.pad * 2, L.h + L.pad * 2);
      if (r.rec === hov) {
        ctx.strokeStyle = 'rgba(255,244,220,0.9)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3);
      }
    }
    this.visibleCount = placed.length;

    // ---- off-screen legendary / unique: pulsing glint on the screen edge pointing at the drop
    const t = G.time ? G.time.realNow : performance.now() / 1000;
    for (const rec of loot.items) {
      if (!isEventRarity(rec.rarity) || rec.phase === 'pick' || rec.phase === 'wait' || !loot.isShown(rec)) continue;
      this._project(rec.x, 0.4, rec.z, P);
      const m = 40, top = m, bot = H - Math.max(m, H * (G.cam?.hudBand ?? 0.17) + 20), left = m, right = W - m;
      const onScreen = !P.behind && P.x > 12 && P.x < W - 12 && P.y > 12 && P.y < bot + 30;
      if (onScreen) continue;
      // clamp the direction (from the play-area centre toward the drop) to the visible play area, above the HUD band
      const cx0 = W / 2, cy0 = (top + bot) / 2;
      let sx = P.x - cx0, sy = P.y - cy0;
      if (P.behind) { sx = -sx; sy = -sy; }
      const sl = Math.hypot(sx, sy) || 1;
      sx /= sl; sy /= sl;
      const kx = sx > 0 ? (right - cx0) / sx : sx < 0 ? (left - cx0) / sx : 1e9;
      const ky = sy > 0 ? (bot - cy0) / sy : sy < 0 ? (top - cy0) / sy : 1e9;
      const kk = Math.min(kx, ky);
      const ex = cx0 + sx * kk, ey = cy0 + sy * kk;
      const pulse = 0.6 + 0.4 * Math.sin(t * 5 + rec.id);
      const col = RARITY_CSS[rec.rarity];
      const uni = rec.rarity === 'unique';
      const gr = ctx.createRadialGradient(ex, ey, 0, ex, ey, 52);
      gr.addColorStop(0, uni ? `rgba(255,236,170,${0.95 * pulse})` : `rgba(255,170,80,${0.95 * pulse})`);
      gr.addColorStop(0.35, uni ? `rgba(230,190,110,${0.45 * pulse})` : `rgba(255,120,30,${0.45 * pulse})`);
      gr.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gr;
      ctx.fillRect(ex - 54, ey - 54, 108, 108);
      ctx.globalCompositeOperation = 'source-over';
      // chevron pointing outward (toward the drop)
      const ang = Math.atan2(sy, sx);
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(14, -13); ctx.lineTo(19, 0); ctx.lineTo(14, 13); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.restore();
      // four-point star glint
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(t * 0.8);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,240,200,${0.95 * pulse})`;
      const st = 13 + 6 * pulse;
      ctx.beginPath(); ctx.moveTo(0, -st); ctx.lineTo(2.5, -2.5); ctx.lineTo(st, 0); ctx.lineTo(2.5, 2.5); ctx.lineTo(0, st); ctx.lineTo(-2.5, 2.5); ctx.lineTo(-st, 0); ctx.lineTo(-2.5, -2.5); ctx.closePath(); ctx.fill();
      ctx.restore();
      this.edgeGlints++;
    }
    ctx.restore();
  }

  /**
   * Drop under a screen point right now: a label rect of the last layout, else the nearest drop body within a generous
   * radius (screen positions from the last draw). Used by the click handler so a click never misses because the hover
   * of the previous frame slid off while the camera leaned toward the cursor.
   */
  pickAt(mx, my) {
    const L = this._prevLabelAt(mx, my);
    if (L && !L.removed && this.loot.isShown(L)) return L;
    const zoomK = 22 / Math.max(8, G.cam?.distance || 22);
    let best = null, bd = 1e9;
    for (const rec of this._cands) {
      if (rec.removed || rec.kind === 'gold' || rec.sx === undefined) continue;
      const r = BODY_PICK_PX * 1.4 * zoomK * Math.max(0.8, Math.min(1.8, rec.pickR || 1));
      const d = Math.hypot(rec.sx - mx, rec.sy - my);
      if (d < r && d < bd) { bd = d; best = rec; }
    }
    return best;
  }

  _prevLabelAt(mx, my) {
    const r = this._prevRects;
    if (!r) return null;
    for (let i = r.length - 1; i >= 0; i--) {
      const q = r[i];
      if (mx >= q.x - 2 && mx <= q.x + q.w + 2 && my >= q.y - 2 && my <= q.y + q.h + 2) return q.rec;
    }
    return null;
  }

  // ------------------------------------------------------------------ floating texts over the hero
  /** Gold float over the hero/orb is replaced by unified Top-HUD resource delta flow. */
  goldFloat(amount) {
    // Deliberately no-op: Gold deltas now cleanly animate downward under Gold in the Top-HUD bar
  }

  /** Float a counted pickup ("+1 Potion"); pickups of the same key within 0.9 s merge into one ("+3 Potions"). */
  countFloat(key, n = 1, one = '', many = one + 's', color = '#ff8a72') {
    const fmt = (v) => `+${v} ${v === 1 ? one : many}`;
    const last = this.floats.find((f) => f.key === key && f.t < 0.9);
    if (last) { last.value += n; last.text = fmt(last.value); last.t = Math.min(last.t, 0.15); last.pop = 1; return; }
    this.floats.push({ gold: false, key, value: n, text: fmt(n), color, t: 0, life: 1.5, pop: 1 });
  }

  /** Float a short message (e.g. "Inventory full") from the hero. */
  message(text, color = '#ff7a5a') {
    if (this.floats.some((f) => !f.gold && f.text === text && f.t < 0.8)) return;
    this.floats.push({ gold: false, value: 0, text, color, t: 0, life: 1.6, pop: 0.6 });
  }

  drawTop(ctx, W, H) {
    const dt = G.time ? G.time.realDt : 0.016;
    if (!this.floats.length || !G.player || !G.camera || G.state === 'menu') { if (G.state === 'menu') this.floats.length = 0; return; }
    if (!this._vp) return;
    const P = { x: 0, y: 0, nx: 0, ny: 0, behind: false };
    const p = G.player.pos;
    const cam = G.camera;
    this._vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this._W = W; this._H = H;
    this._project(p.x, (G.player.height || 1.8) + 0.45, p.z, P);
    ctx.save();
    ctx.font = FONT_FLOAT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let stack = 0;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.t += dt;
      f.pop = Math.max(0, f.pop - dt * 5);
      if (f.t >= f.life) { this.floats.splice(i, 1); continue; }
      const k = f.t / f.life;
      const y = P.y - 10 - k * 46 - stack * 24;
      const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const s = 1 + f.pop * 0.35;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(P.x + (f.gold ? 0 : 0), y); ctx.scale(s, s);
      if (f.gold) {
        // coin glyph left of the number
        const tw = ctx.measureText(f.text).width;
        const cx = -tw / 2 - 12;
        ctx.fillStyle = '#ffcf5a'; ctx.strokeStyle = 'rgba(40,24,0,0.95)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a8740e'; ctx.beginPath(); ctx.arc(cx, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(12,8,2,0.92)';
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
      stack++;
    }
    ctx.restore();
  }
}
