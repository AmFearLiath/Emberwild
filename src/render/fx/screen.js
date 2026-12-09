// Screen-space feedback on the 2D overlay (drawn under the damage numbers, hidden in photo mode):
//  - screenFlash(color, alpha, dur): full-screen flash with a fast attack and an ease-out decay
//  - lowHealth(k): dark-red edge vignette with a double-beat heartbeat pulse; k 0..1 = strength. Without explicit
//    calls it follows the player's health automatically (starts at 35 % HP, full at ≤ 8 %).
import { G } from '../../core/G.js';

export class ScreenFX {
  constructor() {
    this.flashT = 0; this.flashDur = 0; this.flashA = 0; this.flashCol = '#ffffff';
    this.manual = null;      // explicit lowHealth value (null = automatic from the player's hp)
    this.low = 0;            // smoothed strength
    this.beat = 0;
    this._grad = null; this._gw = 0; this._gh = 0;
  }

  init() {
    G.ui.overlay.add((ctx, w, h) => this.draw(ctx, w, h), 5);
  }

  /**
   * Full-screen flash. opts.edge: a vignette flash (clear centre, colour toward the screen edges) — used for the hero's
   * hurt flash so a big hit (bloater, knight smash) never washes out the hero and the fight in the middle of the screen.
   */
  flash(color = '#ffffff', alpha = 0.35, dur = 0.25, opts = null) {
    this.flashCol = typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color;
    this.flashA = Math.max(this.flashA * (1 - this.flashT / Math.max(0.001, this.flashDur)), alpha);
    this.flashDur = Math.max(0.05, dur); this.flashT = 0;
    this.flashEdge = !!(opts && opts.edge);
    if (this.flashEdge) {
      const c = this.flashCol.length === 7 ? parseInt(this.flashCol.slice(1), 16) : 0xa01008;
      this.flashRgb = `${(c >> 16) & 255},${(c >> 8) & 255},${c & 255}`;
    }
  }

  /** k 0..1 (0 = off); pass null to return to automatic mode. */
  lowHealth(k) { this.manual = k === null || k === undefined ? null : Math.max(0, Math.min(1, k)); }

  update(realDt) {
    if (this.flashDur > 0) { this.flashT += realDt; if (this.flashT >= this.flashDur) this.flashDur = 0; }
    let target = 0;
    if (this.manual !== null) target = this.manual;
    else {
      const p = G.player;
      if (p && p.maxHp > 0 && p.alive !== false && (G.state === 'playing' || G.state === 'paused')) {
        const f = p.hp / p.maxHp;
        target = Math.max(0, Math.min(1, (0.35 - f) / 0.27));
      }
    }
    this.low += (target - this.low) * Math.min(1, realDt * 4);
    if (this.low < 0.002) this.low = 0;
    // heartbeat speeds up as health drops (60 → 110 bpm)
    this.beat += realDt * (1 + this.low * 0.85);
  }

  _gradient(ctx, w, h) {
    if (this._grad && this._gw === w && this._gh === h) return this._grad;
    const r = Math.hypot(w, h) * 0.5;
    const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.38, w / 2, h / 2, r);
    g.addColorStop(0, 'rgba(100,0,0,0)');
    g.addColorStop(0.5, 'rgba(120,6,6,0.42)');
    g.addColorStop(1, 'rgba(70,0,0,0.95)');
    this._grad = g; this._gw = w; this._gh = h;
    return g;
  }

  draw(ctx, w, h) {
    if (this.low > 0) {
      const ph = this.beat % 1;
      // lub-dub: two quick thumps per beat
      const thump = Math.exp(-Math.pow((ph - 0.08) / 0.06, 2)) + 0.7 * Math.exp(-Math.pow((ph - 0.28) / 0.07, 2));
      ctx.globalAlpha = Math.min(1, this.low * (0.55 + 0.45 * thump));
      ctx.fillStyle = this._gradient(ctx, w, h);
      ctx.fillRect(0, 0, w, h);
    }
    if (this.flashDur > 0) {
      const k = this.flashT / this.flashDur;
      const a = this.flashA * (k < 0.08 ? k / 0.08 : Math.pow(1 - (k - 0.08) / 0.92, 2));
      if (a > 0.003 && this.flashEdge) {
        const r = Math.hypot(w, h) * 0.5;
        const g = ctx.createRadialGradient(w / 2, h * 0.46, r * 0.22, w / 2, h * 0.46, r);
        g.addColorStop(0, `rgba(${this.flashRgb},0)`);
        g.addColorStop(0.45, `rgba(${this.flashRgb},0.55)`);
        g.addColorStop(1, `rgba(${this.flashRgb},1)`);
        ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      } else if (a > 0.003) { ctx.globalAlpha = a; ctx.fillStyle = this.flashCol; ctx.fillRect(0, 0, w, h); }
    }
    ctx.globalAlpha = 1;
  }

  clear() { this.flashDur = 0; }
}
