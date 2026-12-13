// Floating damage numbers on the #overlay2d canvas (fast, no DOM churn, no per-frame allocation).
// White normal hits, element colours, big orange-gold crits with punch-scale + starburst + shake, red damage taken,
// green heals; rapid hits on the same target merge (value adds up, re-punch); screen-space arc + gravity + fade;
// per-preset cap; respects settings.damageNumbers.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { fxBudget } from './common.js';
import { groundY } from '../../world/ground.js';

const ELEMENT_COLORS = {
  physical: '#f6f1e8', fire: '#ff9a3a', frost: '#7fe0ff', lightning: '#fff4a0', shadow: '#c48cff', poison: '#a8e050', holy: '#ffe9a0',
};
const PLAYER_COLOR = '#ff4a3a';
const HEAL_COLOR = '#6dff7a';
const MAX = 160;
const MERGE_WINDOW = 0.35;
const FONT_N = '700 27px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const FONT_C = '800 34px "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const _v = new THREE.Vector3();

function fmt(v) { return v >= 10000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1) + 'k' : String(Math.max(1, Math.round(v))); }

export class DamageNumbers {
  constructor() {
    this.pool = [];
    for (let i = 0; i < MAX; i++) this.pool.push({ x: 0, y: 0, z: 0, ox: 0, oy: 0, vx: 0, vy: 0, g: 0, t: 0, life: 1, pop: 0, value: 0, text: '', color: '', kind: 0, target: null, merges: 0, size: 1, seed: 0 });
    this.items = [];          // active (subset of pool)
    this.free = this.pool.slice();
    this._grad = null;
  }

  init() {
    G.ui.overlay.add((ctx, w, h) => this.draw(ctx, w, h), 10);
    this.warmFonts();
  }

  /** Resolve the canvas fonts once up front: the first fillText with a new font can stall a frame for ~300 ms. */
  warmFonts() {
    try {
      const c = document.createElement('canvas'); c.width = 64; c.height = 32;
      const x = c.getContext('2d');
      for (const f of [FONT_N, FONT_C]) { x.font = f; x.lineWidth = 4; x.strokeText('0123456789+k', 2, 20); x.fillText('0123456789+k', 2, 20); }
      if (G.ui && G.ui.overlay) { const o = G.ui.overlay.ctx; o.save(); for (const f of [FONT_N, FONT_C]) { o.font = f; o.measureText('0123456789'); } o.restore(); }
    } catch (e) { /* optional */ }
  }

  /**
   * opts: {crit, element, heal, toPlayer, dot (smaller), text (custom label), target (actor/key: merges rapid hits;
   * without it hits on the same spot merge), aoe (one of many numbers of an area hit: smaller, shorter), force}
   * kind: 0 normal, 1 crit, 2 toPlayer, 3 heal, 4 text
   */
  spawn(x, y, z, value, opts = {}) {
    if (!opts.force && G.settings && !G.settings.get('damageNumbers')) return null;
    const crit = !!opts.crit;
    const kind = opts.text ? 4 : opts.heal ? 3 : opts.toPlayer ? 2 : crit ? 1 : 0;
    const color = opts.heal ? HEAL_COLOR : opts.toPlayer ? (kind === 4 ? '#e2dace' : PLAYER_COLOR) : ELEMENT_COLORS[opts.element] || ELEMENT_COLORS.physical;
    const num = typeof value === 'number' ? value : 0;
    // merge rapid non-crit hits on the same target (opts.target), or — without a target — hits of the same kind
    // landing on the same spot (≤ 0.55 m) inside the merge window (DoT ticks, multi-hit skills, whirlwinds)
    const tgt = opts.target || null;
    if (kind !== 1 && kind !== 4) {
      for (let i = 0; i < this.items.length; i++) {
        const n = this.items[i];
        if (n.kind !== kind || n.color !== color || n.t >= MERGE_WINDOW + n.merges * 0.05) continue;
        const same = tgt ? n.target === tgt : (!n.target && (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z) < 0.3);
        if (same) {
          n.value += num; n.merges++;
          n.text = kind === 3 ? '+' + fmt(n.value) : fmt(n.value);
          n.pop = 0; n.t = Math.min(n.t, 0.12); n.life = Math.max(n.life, 0.95); n.vy = Math.min(n.vy, -110);
          n.size = Math.min(1.45, (opts.dot ? 0.82 : 1) + n.merges * 0.06);
          n.x = x; n.z = z;
          return n;
        }
      }
    }
    const cap = Math.min(MAX, fxBudget().numbers);
    let n;
    if (this.items.length >= cap || !this.free.length) { n = this.items.shift(); }
    else n = this.free.pop();
    n.x = x; n.y = y + groundY(x, z); n.z = z; n.ox = 0; n.oy = 0; n.t = 0; n.pop = 0; n.kind = kind; n.color = color; n.value = num;
    n.target = tgt; n.merges = 0; n.size = opts.dot ? 0.82 : 1; n.seed = Math.random() * 6.28;
    n.text = opts.text ? String(opts.text) : kind === 3 ? '+' + fmt(num) : (typeof value === 'number' ? fmt(num) : String(value));
    const side = Math.random() < 0.5 ? -1 : 1;
    if (kind === 1) { n.vx = side * (40 + Math.random() * 50); n.vy = -330; n.g = 620; n.life = 1.25; }
    else if (kind === 2) { n.vx = side * (30 + Math.random() * 40); n.vy = -170; n.g = 380; n.life = 0.95; }
    else if (kind === 3) { n.vx = (Math.random() - 0.5) * 20; n.vy = -75; n.g = 0; n.life = 1.15; }
    else if (kind === 4) { n.vx = 0; n.vy = -90; n.g = 60; n.life = 1.1; }
    else { n.vx = side * (25 + Math.random() * 60); n.vy = -250; n.g = 560; n.life = opts.aoe ? 0.62 : 0.8; if (opts.aoe) n.size *= 0.88; }
    this.items.push(n);
    return n;
  }

  update(dt) {
    // real-time-ish: numbers keep moving during hit stop so the punch reads (dt is 0 while frozen)
    const step = dt > 0 ? dt : (G.time ? Math.min(0.05, G.time.realDt) * 0.35 : 0);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const n = this.items[i];
      n.t += step; n.pop += step;
      if (n.t >= n.life) { this.items[i] = this.items[this.items.length - 1]; this.items.pop(); n.target = null; this.free.push(n); continue; }
      n.vy += n.g * step;
      n.ox += n.vx * step; n.oy += n.vy * step;
      n.vx *= Math.max(0, 1 - 1.5 * step);
    }
  }

  _critGrad(ctx) {
    if (this._grad) return this._grad;
    const g = ctx.createLinearGradient(0, -15, 0, 13);
    g.addColorStop(0, '#fff6c0'); g.addColorStop(0.45, '#ffc23a'); g.addColorStop(1, '#ff6a14');
    this._grad = g;
    return g;
  }

  draw(ctx) {
    const items = this.items;
    if (!items.length || !G.camera) return;
    const cam = G.camera;
    const W = G.ui.overlay.w, H = G.ui.overlay.h, dpr = G.ui.overlay.dpr;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    let font = '';
    for (let i = 0; i < items.length; i++) {
      const n = items[i];
      _v.set(n.x, n.y, n.z).project(cam);
      if (_v.z > 1) continue;
      let sx = (_v.x * 0.5 + 0.5) * W + n.ox, sy = (-_v.y * 0.5 + 0.5) * H + n.oy;
      const k = n.t / n.life;
      const crit = n.kind === 1;
      // punch scale (ease-out-back from big), crits shake briefly
      let s;
      const pd = crit ? 0.16 : 0.1;
      if (n.pop < pd) { const q = n.pop / pd; s = (crit ? 2.3 : 1.6) - (crit ? 1.05 : 0.6) * (1 - Math.pow(1 - q, 3)); }
      else s = crit ? 1.25 - 0.15 * Math.min(1, (n.pop - pd) / 0.6) : 1.0;
      if (n.kind === 2) s *= 0.88;
      if (n.kind === 4) s *= 0.8;
      s *= n.size;
      if (crit && n.pop < 0.18) { sx += Math.sin(n.pop * 90 + n.seed) * 3; sy += Math.cos(n.pop * 70 + n.seed) * 2; }
      const alpha = k > 0.62 ? 1 - (k - 0.62) / 0.38 : 1;
      ctx.globalAlpha = alpha;
      ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * sx, dpr * sy);
      const f = crit ? FONT_C : FONT_N;
      if (f !== font) { ctx.font = f; font = f; }
      if (crit) {
        // starburst behind the number during the punch
        if (n.pop < 0.3) {
          const b = 1 - n.pop / 0.3;
          ctx.globalAlpha = alpha * b * 0.75;
          ctx.fillStyle = '#ffb040';
          ctx.beginPath();
          const R = 30 + (1 - b) * 16;
          for (let j = 0; j < 16; j++) { const a = j * Math.PI / 8 + n.seed, rr = j % 2 ? R * 0.42 : R; ctx.lineTo(Math.cos(a) * rr * 1.5, Math.sin(a) * rr); }
          ctx.closePath(); ctx.fill();
          ctx.globalAlpha = alpha;
        }
        ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(120,40,0,0.45)'; ctx.strokeText(n.text, 0, 0);
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,8,2,0.95)'; ctx.strokeText(n.text, 0, 0);
        ctx.fillStyle = this._critGrad(ctx);
        ctx.fillText(n.text, 0, 0);
      } else {
        ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(10,6,4,0.92)'; ctx.strokeText(n.text, 0, 0);
        ctx.fillStyle = n.color;
        ctx.fillText(n.text, 0, 0);
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear() { for (const n of this.items) { n.target = null; this.free.push(n); } this.items.length = 0; }

  get live() { return this.items.length; }
}
