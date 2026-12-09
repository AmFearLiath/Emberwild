// Animated liquid globes (Brief #48): blood-red life, class resource (Rage ember, Mana sapphire, Essence spectral).
// Liquid with a two-wave animated surface, a swirling inner current (two counter-rotating pre-rendered swirl
// textures), rising flecks (embers / bubbles / sparkles / wisps), a lagging pale "chip" layer when the value drops,
// a bright meniscus line, agitation when the value changes, a heal shimmer and a low-life pulse.
import { GLOBE, LIQUID } from './layout.js';

const TAU = Math.PI * 2;

function swirlTexture(pal, seed) {
  const S = 160;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.lineCap = 'round';
  // faint, broken current lines (not a candy spiral): many short arcs at varied radii
  for (let i = 0; i < 26; i++) {
    const r = 10 + rnd() * 64, a0 = rnd() * Math.PI * 2, len = 0.4 + rnd() * 0.9;
    g.beginPath(); g.arc(0, 0, r, a0, a0 + len);
    g.strokeStyle = pal.swirl; g.globalAlpha = 0.05 + rnd() * 0.12; g.lineWidth = 2 + rnd() * 7; g.stroke();
  }
  // soft blobs (dark + light) for depth and murk
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 66, x = Math.cos(a) * r, y = Math.sin(a) * r, rr = 8 + rnd() * 20;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const light = rnd() > 0.5;
    gr.addColorStop(0, light ? pal.swirl : 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = light ? 0.13 : 0.32; g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  return c;
}

export class Globe {
  /** @param {'hp'|'res'} side */
  constructor(side, kind) {
    this.side = side;
    const c = side === 'hp' ? GLOBE.hp : GLOBE.res;
    this.cx = c.x; this.cy = c.y; this.R = GLOBE.R;
    this.k = 1;           // displayed fill 0..1 (eases toward target)
    this.target = 1;
    this.lag = 1;         // chip layer level
    this.lagHold = 0;
    this.agit = 0;        // surface agitation
    this.heal = 0;        // heal shimmer
    this.t = Math.random() * 10;
    this.flecks = [];
    this.setKind(kind);
  }

  setKind(kind) {
    if (this.kind === kind) return;
    this.kind = kind;
    this.pal = LIQUID[kind] || LIQUID.health;
    this.swirlA = swirlTexture(this.pal, kind.length * 977 + 13);
    this.swirlB = swirlTexture(this.pal, kind.length * 131 + 71);
    this.flecks.length = 0;
    const n = kind === 'rage' ? 11 : kind === 'mana' ? 9 : kind === 'essence' ? 8 : 7;
    for (let i = 0; i < n; i++) this.flecks.push(this._newFleck(true));
    this._grad = null; this._caustic = null; this._resid = null;
  }

  _newFleck(anywhere) {
    const R = this.R;
    return {
      x: (Math.random() * 2 - 1) * R * 0.7,
      y: anywhere ? (Math.random() * 2 - 1) * R : R * (0.6 + Math.random() * 0.4),
      r: this.kind === 'rage' ? 0.8 + Math.random() * 1.4 : 0.9 + Math.random() * 1.8,
      v: (this.kind === 'rage' ? 14 : 7) + Math.random() * 10,
      w: Math.random() * TAU,
      a: 0.3 + Math.random() * 0.6,
    };
  }

  /** Jump straight to a value (HUD shown / new character): no drain animation, no pale chip layer. */
  snap(frac) {
    const f = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 0));
    this.k = this.lag = this.target = f; this.lagHold = 0; this.agit = 0; this.heal = 0;
  }

  /** Feed a new value (0..1). Drops leave a lagging chip; rises shimmer. */
  set(frac) {
    const f = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 0));
    const d = f - this.target;
    if (Math.abs(d) > 1e-4) {
      // a chip only for sudden drops (a hit, a skill cost); slow drains (rage decay) just lower the liquid
      if (d < -0.012) { if (this.lag < this.target) this.lag = this.target; this.lagHold = 0.38; }
      else if (d > 0.004) this.heal = Math.min(1, this.heal + d * 4);
      this.agit = Math.min(1.6, this.agit + Math.abs(d) * 6);
      this.target = f;
    }
  }

  update(dt) {
    this.t += dt;
    // displayed level eases quickly toward the target (no snapping), the chip trails behind it
    this.k += (this.target - this.k) * Math.min(1, dt * 14);
    if (this.lagHold > 0) this.lagHold -= dt;
    else if (this.lag > this.k) this.lag = Math.max(this.k, this.lag - Math.max(0.3, (this.lag - this.k) * 3.6) * dt);
    if (this.lag < this.k) this.lag = this.k;
    this.agit = Math.max(0, this.agit - dt * 0.9);
    this.heal = Math.max(0, this.heal - dt * 1.6);
    const R = this.R;
    const level = R - 2 * R * this.k;
    for (const f of this.flecks) {
      f.y -= f.v * dt;
      f.w += dt * 2.2;
      f.x += Math.sin(f.w) * dt * 6;
      if (f.y < level + 2 || f.y < -R) Object.assign(f, this._newFleck(false));
    }
  }

  _surfaceY(x, level, amp) {
    const t = this.t;
    return level + Math.sin(x * 0.075 + t * 2.1) * amp + Math.sin(x * 0.16 - t * 3.3) * amp * 0.45;
  }

  _liquidPath(ctx, k, amp) {
    const R = this.R, cx = this.cx, cy = this.cy;
    const level = R - 2 * R * k;
    ctx.beginPath();
    ctx.moveTo(cx - R - 2, cy + R + 2);
    for (let x = -R - 2; x <= R + 2; x += 6) ctx.lineTo(cx + x, cy + this._surfaceY(x, level, amp));
    ctx.lineTo(cx + R + 2, cy + this._surfaceY(R + 2, level, amp));
    ctx.lineTo(cx + R + 2, cy + R + 2);
    ctx.closePath();
    return level;
  }

  /** Draw into the dynamic layer (design-space transform already applied). lowPulse: 0..1 extra glow (health). */
  draw(ctx, lowPulse = 0) {
    const R = this.R, cx = this.cx, cy = this.cy, p = this.pal;
    if (!this._grad) {
      const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      g.addColorStop(0, p.top); g.addColorStop(0.55, p.mid); g.addColorStop(1, p.bot);
      this._grad = g;
      const inner = ctx.createRadialGradient(cx, cy + R * 0.2, R * 0.1, cx, cy, R);
      inner.addColorStop(0, 'rgba(10,6,6,0.0)'); inner.addColorStop(1, 'rgba(0,0,0,0.55)');
      this._shade = inner;
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    // empty-glass interior: dark murk with a faint tint of the liquid
    ctx.fillStyle = '#070505';
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    // a faint residue glow at the bottom so an empty globe still reads as its resource
    if (!this._resid) {
      const rg = ctx.createRadialGradient(cx, cy + R * 1.05, 2, cx, cy + R * 1.05, R * 0.9);
      rg.addColorStop(0, p.glow); rg.addColorStop(1, 'rgba(0,0,0,0)');
      this._resid = rg;
    }
    ctx.globalAlpha = 0.22; ctx.fillStyle = this._resid; ctx.fillRect(cx - R, cy, R * 2, R); ctx.globalAlpha = 1;
    const ampBase = (this.kind === 'mana' ? 1.5 : 2.2) + this.agit * 3.2;
    const edge = Math.min(1, this.k * 6, (1 - this.k) * 6 + 0.25);
    const amp = ampBase * Math.max(0.25, edge);

    // chip layer (pale, lagging)
    if (this.lag > this.k + 0.002) {
      this._liquidPath(ctx, this.lag, amp * 0.6);
      ctx.fillStyle = p.chip; ctx.fill();
    }
    if (this.k > 0.001) {
      const level = this._liquidPath(ctx, this.k, amp);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = this._grad;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // swirling inner current
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85;
      ctx.translate(cx, cy + R * 0.15);
      ctx.rotate(this.t * 0.22);
      ctx.drawImage(this.swirlA, -R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
      ctx.rotate(-this.t * 0.5);
      ctx.globalAlpha = 0.6;
      ctx.drawImage(this.swirlB, -R * 1.05, -R * 1.05, R * 2.1, R * 2.1);
      ctx.restore();
      // re-clip for flecks & shading
      ctx.save();
      this._liquidPath(ctx, this.k, amp); ctx.clip();
      ctx.fillStyle = this._shade; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // light falling through the glass: soft caustic glow upper-left inside the liquid
      ctx.globalCompositeOperation = 'lighter';
      if (!this._caustic) {
        const cg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.25, 2, cx - R * 0.3, cy - R * 0.25, R * 0.95);
        cg.addColorStop(0, p.surf); cg.addColorStop(0.5, 'rgba(0,0,0,0)');
        this._caustic = cg;
      }
      ctx.globalAlpha = 0.22; ctx.fillStyle = this._caustic; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = p.fleck;
      for (const f of this.flecks) {
        ctx.globalAlpha = f.a * (this.kind === 'health' ? 0.45 : 0.85);
        ctx.beginPath(); ctx.arc(cx + f.x, cy + f.y, f.r, 0, TAU); ctx.fill();
      }
      // heal shimmer / low-life throb inside the liquid
      const glow = this.heal * 0.5 + lowPulse * 0.35;
      if (glow > 0.01) {
        ctx.globalAlpha = glow;
        const gg = ctx.createRadialGradient(cx, cy + R * 0.3, 2, cx, cy + R * 0.3, R * 1.1);
        gg.addColorStop(0, p.surf); gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gg; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      }
      ctx.restore();
      // meniscus: bright wavy line on the surface + soft glow band under it
      ctx.save();
      ctx.beginPath();
      for (let x = -R; x <= R; x += 4) { const y = cy + this._surfaceY(x, level, amp); if (x === -R) ctx.moveTo(cx + x, y); else ctx.lineTo(cx + x, y); }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.surf; ctx.globalAlpha = 0.28 + this.heal * 0.4; ctx.lineWidth = 5; ctx.stroke();
      ctx.globalAlpha = 0.75; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
}
