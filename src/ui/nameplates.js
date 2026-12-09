// Nameplates + health bars on #overlay2d (Brief #100): one canvas, batched draws, culled.
//   elites    champion (blue) / rare (yellow) / mini-boss (orange): name + affixes + ornate bar with chip layer
//   normals   a thin bar for ~2 s after each hit (not for the rest of the fight)
//   allies    small green bar (Gravecaller minions, companion)
//   hovered   the monster under the cursor gets corner brackets + its name + bar → exposed as G.ui.hover
// Bosses use the boss bar instead. Reads G.monsters.list (ARCHITECTURE §5 actors) plus G.ui.nameplates.extra
// (debug dummies). All projections are done once per frame in update() (before the overlay draws).
import { G } from '../core/G.js';
import { RANK_COLORS, FONT_DISPLAY, FONT_BODY } from './hud/layout.js';

const AFFIX_NAMES = {
  fast: 'Fast', vampiric: 'Vampiric', frozenAura: 'Frozen Aura', moltenTrail: 'Molten Trail', teleporting: 'Teleporting',
  shielding: 'Shielding', multiplying: 'Multiplying', extraHealth: 'Extra Health', arcane: 'Arcane',
};
function affixName(a) {
  const id = typeof a === 'string' ? a : a?.id || a?.name || '';
  return AFFIX_NAMES[id] || id.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
}
function humanType(t) { return String(t || 'Monster').replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()); }

const MAX = 512;
/** Seconds a damaged normal monster keeps its thin health bar after the last hit. */
const NORMAL_BAR_S = 2.2;

export class Nameplates {
  constructor() {
    this.extra = [];              // debug dummies / external actors
    this.plates = [];             // per-frame draw records
    this.pool = [];
    this.chip = new WeakMap();    // actor → {lag, hold, last}
    this.hover = null;
    this.hoverBox = { cx: 0, cy: 0, rx: 0, ry: 0 };
    this.count = 0;
    this.enabled = true;
    this.stats = { actors: 0, drawn: 0 };
  }

  init() {
    G.ui.overlay.add((ctx, w, h) => this.draw(ctx, w, h), 0);
    G.ui.hover = null;
  }

  _actors() {
    const list = G.monsters?.list;
    const dummies = G.combat?.dummies?.list;
    if (!this.extra.length && !(dummies && dummies.length)) return list || [];
    const out = this._merged || (this._merged = []);
    out.length = 0;
    if (list) for (let i = 0; i < list.length; i++) out.push(list[i]);
    if (dummies) for (let i = 0; i < dummies.length; i++) out.push(dummies[i]);
    for (let i = 0; i < this.extra.length; i++) out.push(this.extra[i]);
    return out;
  }

  /** Project + classify every actor, pick the hovered monster. Called by Hud.update each frame. */
  update(realDt) {
    this.count = 0;
    const playing = G.state === 'playing' || G.state === 'paused' || G.state === 'dead';
    if (!playing || !G.camera || !this.enabled) { this._setHover(null); return; }
    const cam = G.camera;
    const vp = this._vp || (this._vp = new cam.projectionMatrix.constructor());
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const e = vp.elements;
    const P5 = cam.projectionMatrix.elements[5];
    const W = window.innerWidth, H = window.innerHeight;
    const mx = G.input?.mouse?.x ?? -1e4, my = G.input?.mouse?.y ?? -1e4;
    const mouseOnWorld = G.input && !G.input.mouse.overUI && G.state === 'playing';
    const pp = G.player?.pos;
    const now = G.time ? G.time.realNow : performance.now() / 1000;
    let best = null, bestD = 1e9;
    const actors = this._actors();
    this.stats.actors = actors.length;
    for (let i = 0; i < actors.length; i++) {
      const m = actors[i];
      if (!m || m === G.player || !m.pos) continue;
      const alive = m.alive !== false && m.hp > 0 && m.state !== 'dead';
      if (!alive) { this.chip.delete(m); continue; }
      if (m.kind === 'boss' || m.rank === 'boss' || m.hidePlate) continue;
      if (pp) { const dx = m.pos.x - pp.x, dz = m.pos.z - pp.z; if (dx * dx + dz * dz > 46 * 46) continue; }
      const hgt = (m.height || 1.8) * (m.plateScale || 1);
      const x = m.pos.x, z = m.pos.z, yHead = (m.pos.y || 0) + hgt + 0.35;
      // head point
      const cw = e[3] * x + e[7] * yHead + e[11] * z + e[15];
      if (cw <= 0.1) continue;
      const sx = ((e[0] * x + e[4] * yHead + e[8] * z + e[12]) / cw * 0.5 + 0.5) * W;
      const sy = (-(e[1] * x + e[5] * yHead + e[9] * z + e[13]) / cw * 0.5 + 0.5) * H;
      if (sx < -120 || sx > W + 120 || sy < -60 || sy > H + 80) continue;
      const enemy = m.faction !== 'hero';
      const rank = m.rank || m.elite?.rank || 'normal';
      const frac = Math.max(0, Math.min(1, m.hp / (m.maxHp || 1)));
      // chip layer state
      let c = this.chip.get(m);
      if (!c) { c = { lag: frac, hold: 0, last: frac, hitT: -99 }; this.chip.set(m, c); }
      if (frac < c.last - 1e-4) { if (c.lag < c.last) c.lag = c.last; c.hold = 0.4; c.hitT = now; }
      c.last = frac;
      if (c.hold > 0) c.hold -= realDt; else if (c.lag > frac) c.lag = Math.max(frac, c.lag - Math.max(0.3, (c.lag - frac) * 3) * realDt);
      if (c.lag < frac) c.lag = frac;
      // hover test: screen-space body box between the projected feet and the top of the head
      if (enemy && mouseOnWorld && !m.untargetable) {
        const y0 = m.pos.y || 0, yTop = y0 + hgt;
        const fw = e[3] * x + e[7] * y0 + e[11] * z + e[15], tw = e[3] * x + e[7] * yTop + e[11] * z + e[15];
        if (fw > 0.1 && tw > 0.1) {
          const fx = ((e[0] * x + e[4] * y0 + e[8] * z + e[12]) / fw * 0.5 + 0.5) * W, fy = (-(e[1] * x + e[5] * y0 + e[9] * z + e[13]) / fw * 0.5 + 0.5) * H;
          const tx = ((e[0] * x + e[4] * yTop + e[8] * z + e[12]) / tw * 0.5 + 0.5) * W, ty = (-(e[1] * x + e[5] * yTop + e[9] * z + e[13]) / tw * 0.5 + 0.5) * H;
          const cx = (fx + tx) / 2, cy = (fy + ty) / 2;
          const ppm = (H * 0.5 * P5) / ((fw + tw) / 2); // pixels per metre at that depth
          const rx = Math.max(16, (m.radius || 0.5) * ppm * 1.35), ry = Math.max(20, Math.abs(fy - ty) * 0.5 + 6);
          const dx = (mx - cx) / rx, dy = (my - cy) / ry, d = dx * dx + dy * dy;
          if (d < 1 && d < bestD) { bestD = d; best = m; const hb = this.hoverBox; hb.cx = cx; hb.cy = cy; hb.rx = rx; hb.ry = ry; }
        }
      }
      // what to draw
      let kind = null;
      if (!enemy) kind = frac < 0.995 ? 'ally' : null;   // pass 4 fix (classes): only hurt allies show a bar (a full army = ~20 bars of clutter)
      else if (rank === 'champion' || rank === 'rare' || rank === 'miniboss' || m.elite) kind = 'elite';
      // normals: a thin bar only for NORMAL_BAR_S after the last hit (one Cyclone tick hit 16 ghouls → 16 bars that
      // stayed for the rest of the fight); the hovered monster always gets its plate below
      else if (frac < 0.999 && now - c.hitT < NORMAL_BAR_S) kind = 'normal';
      if (!kind) continue;
      if (this.count >= MAX) break;
      const p = this.plates[this.count] || (this.plates[this.count] = {});
      p.m = m; p.x = sx; p.y = sy; p.kind = kind; p.rank = rank; p.frac = frac; p.lag = c.lag; p.depth = cw;
      this.count++;
    }
    this._setHover(best);
    // the hovered monster always gets a plate (even an undamaged normal)
    if (best && !this._has(best)) {
      const x = best.pos.x, z = best.pos.z, y = (best.pos.y || 0) + (best.height || 1.8) * (best.plateScale || 1) + 0.35;
      const cw = e[3] * x + e[7] * y + e[11] * z + e[15];
      const p = this.plates[this.count] || (this.plates[this.count] = {});
      p.m = best; p.x = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / cw * 0.5 + 0.5) * W; p.y = (-(e[1] * x + e[5] * y + e[9] * z + e[13]) / cw * 0.5 + 0.5) * H;
      p.kind = 'normal'; p.rank = best.rank || 'normal'; p.frac = Math.max(0, Math.min(1, best.hp / (best.maxHp || 1))); p.lag = p.frac; p.depth = cw;
      this.count++;
    }
    this.stats.drawn = this.count;
  }

  _has(m) { for (let i = 0; i < this.count; i++) if (this.plates[i].m === m) return true; return false; }

  _setHover(m) {
    if (this.hover === m) return;
    if (this.hover) this.hover.hovered = false;
    this.hover = m;
    if (m) m.hovered = true;
    if (G.ui) G.ui.hover = m;
  }

  draw(ctx) {
    const n = this.count;
    if (!n) return;
    const hov = this.hover;
    // hovered: corner brackets around the body
    if (hov && hov.pos) {
      const b = this.hoverBox, rank = hov.rank || hov.elite?.rank;
      const col = RANK_COLORS[rank] || '#ff5a48';
      const x0 = b.cx - b.rx, x1 = b.cx + b.rx, y0 = b.cy - b.ry, y1 = b.cy + b.ry, L = Math.min(12, b.rx * 0.5);
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 4;
      const br = () => { ctx.beginPath(); ctx.moveTo(x0, y0 + L); ctx.lineTo(x0, y0); ctx.lineTo(x0 + L, y0); ctx.moveTo(x1 - L, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + L); ctx.moveTo(x0, y1 - L); ctx.lineTo(x0, y1); ctx.lineTo(x0 + L, y1); ctx.moveTo(x1 - L, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - L); ctx.stroke(); };
      br();
      ctx.strokeStyle = col; ctx.lineWidth = 1.8; ctx.shadowColor = col; ctx.shadowBlur = 6; br();
      ctx.restore();
    }
    // ---- batch 1: thin bars (normals + allies)
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = this.plates[i]; if (p.kind === 'elite' || p.m === hov) continue; const w = p.kind === 'ally' ? 34 : 42; ctx.rect(Math.round(p.x - w / 2) - 1, Math.round(p.y) - 1, w + 2, 6); }
    ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = this.plates[i]; if (p.kind !== 'normal' || p.m === hov || p.lag <= p.frac) continue; ctx.rect(Math.round(p.x - 21) + 42 * p.frac, Math.round(p.y), 42 * (p.lag - p.frac), 4); }
    ctx.fillStyle = 'rgba(255,214,170,0.85)'; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = this.plates[i]; if (p.kind !== 'normal' || p.m === hov) continue; ctx.rect(Math.round(p.x - 21), Math.round(p.y), 42 * p.frac, 4); }
    ctx.fillStyle = '#c8261a'; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = this.plates[i]; if (p.kind !== 'ally') continue; ctx.rect(Math.round(p.x - 17), Math.round(p.y), 34 * p.frac, 4); }
    ctx.fillStyle = '#4ad06a'; ctx.fill();
    // top highlight on all thin bars
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = this.plates[i]; if (p.kind === 'elite' || p.m === hov) continue; const w = (p.kind === 'ally' ? 34 : 42) * p.frac; ctx.rect(Math.round(p.x - (p.kind === 'ally' ? 17 : 21)), Math.round(p.y), w, 1); }
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
    ctx.restore();

    // ---- elites + hovered: named plates (decluttered)
    const named = this._named || (this._named = []);
    named.length = 0;
    for (let i = 0; i < n; i++) { const p = this.plates[i]; if (p.kind === 'elite' || p.m === hov) named.push(p); }
    if (!named.length) return;
    named.sort((a, b) => a.y - b.y);
    const placed = this._placed || (this._placed = []);
    placed.length = 0;
    for (const p of named) {
      const elite = p.kind === 'elite';
      const w = elite ? 104 : 72, h = elite ? 38 : 26;
      let y = p.y;
      for (let it = 0; it < 6; it++) {
        let hit = false;
        for (const q of placed) if (Math.abs(q.x - p.x) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) / 2 - 2) { y = q.y - (q.h + h) / 2; hit = true; }
        if (!hit) break;
      }
      placed.push({ x: p.x, y, w, h });
      this._plate(ctx, p, y, elite, p.m === hov);
    }
  }

  _plate(ctx, p, y, elite, hovered) {
    const m = p.m;
    const rank = p.rank;
    const col = elite ? (RANK_COLORS[rank] || RANK_COLORS.champion) : (m.faction === 'hero' ? '#8ae89a' : '#f0e2c4');
    const name = m.elite?.name || m.displayName || m.name || G.monsters?.types?.[m.type]?.name || humanType(m.type);
    const bw = elite ? 100 : 64, bh = elite ? 7 : 5;
    const x0 = Math.round(p.x - bw / 2), by = Math.round(y);
    ctx.save();
    // bar frame
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(x0 - 2, by - 2, bw + 4, bh + 4);
    if (elite) {
      // pointed iron end caps
      ctx.fillStyle = '#3a342e';
      for (const sx of [-1, 1]) {
        const ex = sx < 0 ? x0 - 2 : x0 + bw + 2;
        ctx.beginPath(); ctx.moveTo(ex, by - 3); ctx.lineTo(ex + sx * 6, by + bh / 2); ctx.lineTo(ex, by + bh + 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.strokeRect(x0 - 1.5, by - 1.5, bw + 3, bh + 3); ctx.globalAlpha = 1;
    }
    const fillCol = m.faction === 'hero' ? '#4ad06a' : '#c8261a';
    if (p.lag > p.frac) { ctx.fillStyle = 'rgba(255,214,170,0.9)'; ctx.fillRect(x0 + bw * p.frac, by, bw * (p.lag - p.frac), bh); }
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, m.faction === 'hero' ? '#8af0a0' : '#ff5a40'); g.addColorStop(0.5, fillCol); g.addColorStop(1, m.faction === 'hero' ? '#1a6a2a' : '#5a0a06');
    ctx.fillStyle = g; ctx.fillRect(x0, by, bw * p.frac, bh);
    // name
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.font = elite ? `700 14px ${FONT_DISPLAY}` : `600 12px ${FONT_DISPLAY}`;
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    const ny = by - 5;
    ctx.strokeText(name, p.x, ny);
    if (elite || hovered) { ctx.shadowColor = col; ctx.shadowBlur = elite ? 8 : 4; }
    ctx.fillStyle = col; ctx.fillText(name, p.x, ny);
    ctx.shadowBlur = 0;
    // affixes under the bar
    const aff = m.elite?.affixes || m.affixes;
    if (elite && aff && aff.length) {
      ctx.font = `italic 600 11px ${FONT_BODY}`;
      const txt = aff.map(affixName).join(' · ');
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
      ctx.strokeText(txt, p.x, by + bh + 13);
      ctx.fillStyle = rank === 'champion' ? '#b8c8ff' : rank === 'rare' ? '#ffe8a0' : '#ffc890';
      ctx.fillText(txt, p.x, by + bh + 13);
    }
    ctx.restore();
  }
}
