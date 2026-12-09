/**
 * VAELITH – THE FRACTURED VEIL
 * Real-Time Weather & Environmental Canvas FX Engine
 *
 * Renders atmospheric effects over Hero Slideshow frames and Region Subpages:
 * - 'veil_mist': Volumetric mist layers + rising turquoise Vaelith resonance spores & pulsing ground veins
 * - 'thunderstorm': Realistic lightning flash illumination, branching lightning bolts, heavy driving rain & ground splash rings
 * - 'sunlit_pollen': Warm golden-hour God-rays, drifting sunlit pollen, wind leaves & atmospheric dust
 * - 'underworld_embers': Rising deep-forge embers, crystalline turquoise energy arcs, subterranean heat shimmer
 * - 'weave_synapse': Interactive leyline neural network nodes, harmonic wave rings & energy surges
 * - 'ash_storm': Drifting grey ash flakes, somber wind streaks & distant ember glow (Grey Fields / Catacombs)
 */

export class VaelithWeatherFX {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.mode = 'veil_mist';
    this.particles = [];
    this.veinNodes = [];
    this.mistClouds = [];
    this.rainDrops = [];
    this.lightningFlashes = [];
    this.nextLightningTime = 0;
    this.rafId = null;
    this.width = 0;
    this.height = 0;
    this.time = 0;
    this.mouseX = -1000;
    this.mouseY = -1000;
    this._boundResize = () => this.resize();
    this._boundMouseMove = (e) => {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;
    };
  }

  mount(canvasElement, initialMode = 'veil_mist') {
    this.unmount();
    if (!canvasElement) return;
    this.canvas = canvasElement;
    this.ctx = this.canvas.getContext('2d');
    this.mode = initialMode;
    this.resize();
    this._initSceneObjects();

    window.addEventListener('resize', this._boundResize);
    window.addEventListener('mousemove', this._boundMouseMove, { passive: true });

    const loop = (ts) => {
      this.time = ts * 0.001;
      this.renderFrame();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  unmount() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._boundResize);
    window.removeEventListener('mousemove', this._boundMouseMove);
    this.canvas = null;
    this.ctx = null;
  }

  setMode(newMode) {
    if (this.mode === newMode && (this.particles.length > 0 || this.rainDrops.length > 0)) return;
    this.mode = newMode;
    this._initSceneObjects();
  }

  resize() {
    if (!this.canvas) return;
    const parent = this.canvas.parentElement || document.body;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = parent.clientWidth || window.innerWidth;
    this.height = parent.clientHeight || window.innerHeight;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this._initSceneObjects();
  }

  _initSceneObjects() {
    this.particles = [];
    this.veinNodes = [];
    this.mistClouds = [];
    this.rainDrops = [];
    this.lightningFlashes = [];
    this.nextLightningTime = this.time + 2 + Math.random() * 4;

    const w = this.width || 1280;
    const h = this.height || 720;

    // Volumetric mist bands
    for (let i = 0; i < 6; i++) {
      this.mistClouds.push({
        x: Math.random() * w,
        y: h * (0.35 + Math.random() * 0.6),
        radiusX: 220 + Math.random() * 280,
        radiusY: 60 + Math.random() * 90,
        vx: (Math.random() * 0.35 + 0.1) * (i % 2 === 0 ? 1 : -1),
        alpha: 0.04 + Math.random() * 0.06,
        phase: Math.random() * Math.PI * 2,
      });
    }

    if (this.mode === 'thunderstorm') {
      // 140 driving diagonal rain streaks
      for (let i = 0; i < 150; i++) {
        this.rainDrops.push({
          x: Math.random() * (w + 200) - 100,
          y: Math.random() * h,
          len: 18 + Math.random() * 26,
          speed: 16 + Math.random() * 12,
          wind: -4 - Math.random() * 3,
          thickness: 0.8 + Math.random() * 1.2,
          alpha: 0.25 + Math.random() * 0.45,
          splash: null,
        });
      }
      return;
    }

    const count = this.mode === 'weave_synapse' ? 68 : 85;
    for (let i = 0; i < count; i++) {
      this.particles.push(this._createParticle(w, h, true));
    }

    if (this.mode === 'veil_mist' || this.mode === 'weave_synapse') {
      const nodeCount = this.mode === 'weave_synapse' ? 28 : 16;
      for (let i = 0; i < nodeCount; i++) {
        this.veinNodes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          r: 2 + Math.random() * 2.5,
          pulseOffset: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  _createParticle(w, h, randomY = false) {
    if (this.mode === 'sunlit_pollen') {
      const isLeaf = Math.random() < 0.22;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -20,
        vx: 0.35 + Math.random() * 0.65,
        vy: isLeaf ? 0.4 + Math.random() * 0.5 : -0.15 + Math.random() * 0.4,
        size: isLeaf ? 4 + Math.random() * 4 : 1.5 + Math.random() * 2.8,
        alpha: 0.25 + Math.random() * 0.6,
        color: isLeaf ? '#d4b879' : (Math.random() < 0.7 ? '#ffe8a3' : '#a8e6cf'),
        isLeaf,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.03,
        phase: Math.random() * Math.PI * 2,
      };
    }

    if (this.mode === 'underworld_embers') {
      const isCrystal = Math.random() < 0.35;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + 20,
        vx: (Math.random() - 0.5) * 0.5,
        vy: -(0.5 + Math.random() * 1.4),
        size: 1.5 + Math.random() * 3.5,
        alpha: 0.35 + Math.random() * 0.65,
        color: isCrystal ? '#2ed3c6' : (Math.random() < 0.6 ? '#ff7b29' : '#ffb84d'),
        isCrystal,
        phase: Math.random() * Math.PI * 2,
      };
    }

    if (this.mode === 'ash_storm') {
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -15,
        vx: 0.8 + Math.random() * 1.3,
        vy: 0.5 + Math.random() * 0.9,
        size: 1.5 + Math.random() * 3.2,
        alpha: 0.2 + Math.random() * 0.45,
        color: Math.random() < 0.85 ? '#b8b2a6' : '#d48a46',
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.04,
        phase: Math.random() * Math.PI * 2,
      };
    }

    // Default: 'veil_mist' or 'weave_synapse'
    const isGold = Math.random() < 0.35;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 15,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(0.2 + Math.random() * 0.65),
      size: 1.4 + Math.random() * 3.0,
      alpha: 0.25 + Math.random() * 0.65,
      color: isGold ? '#d4b879' : '#2ed3c6',
      phase: Math.random() * Math.PI * 2,
    };
  }

  renderFrame() {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Thunderstorm mode: Rain, lightning flashes & dark storm overcast
    if (this.mode === 'thunderstorm') {
      this._renderThunderstorm(ctx, w, h);
      return;
    }

    // 2. Mode-Specific Background Environmental Shaders
    if (this.mode === 'sunlit_pollen') {
      this._renderSunRays(ctx, w, h);
    } else if (this.mode === 'underworld_embers') {
      this._renderDeepForgeGlow(ctx, w, h);
    } else if (this.mode === 'veil_mist' || this.mode === 'weave_synapse') {
      this._renderVaelithVeins(ctx, w, h);
    }

    // 3. Drifting Mist Clouds
    this._renderMistClouds(ctx, w, h);

    // 4. Foreground Weather & Atmospheric Particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.x += p.vx + Math.sin(this.time * 0.9 + p.phase) * 0.22;
      p.y += p.vy;

      if (p.y < -30) {
        p.y = h + 20;
        p.x = Math.random() * w;
      } else if (p.y > h + 30) {
        p.y = -20;
        p.x = Math.random() * w;
      }
      if (p.x < -30) p.x = w + 25;
      if (p.x > w + 30) p.x = -25;

      const pulse = 0.65 + 0.35 * Math.sin(this.time * 2.2 + p.phase);
      ctx.save();
      ctx.globalAlpha = p.alpha * pulse;

      if (p.isLeaf) {
        p.angle += p.spin;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.shadowBlur = p.size * 4;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _renderThunderstorm(ctx, w, h) {
    ctx.save();

    // Trigger random lightning bolt and flash
    if (this.time > this.nextLightningTime) {
      this.lightningFlashes.push({
        alpha: 0.85,
        decay: 0.045,
        startX: w * (0.15 + Math.random() * 0.7),
        segments: this._generateLightningPath(w, h),
      });
      this.nextLightningTime = this.time + 3.5 + Math.random() * 6.5;
    }

    // Render active lightning flashes
    for (let f = this.lightningFlashes.length - 1; f >= 0; f--) {
      const flash = this.lightningFlashes[f];

      // Sky flash illumination
      ctx.fillStyle = `rgba(215, 245, 255, ${flash.alpha * 0.28})`;
      ctx.fillRect(0, 0, w, h);

      // Lightning bolt stroke
      ctx.strokeStyle = `rgba(255, 255, 255, ${flash.alpha})`;
      ctx.shadowColor = '#2ed3c6';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let s = 0; s < flash.segments.length; s++) {
        const pt = flash.segments[s];
        if (s === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      flash.alpha -= flash.decay;
      if (flash.alpha <= 0) {
        this.lightningFlashes.splice(f, 1);
      }
    }

    // Dark overcast storm haze
    ctx.fillStyle = 'rgba(10, 14, 22, 0.22)';
    ctx.fillRect(0, 0, w, h);

    // Fast driving rain streaks
    ctx.strokeStyle = 'rgba(180, 220, 245, 0.45)';
    ctx.lineCap = 'round';
    for (let i = 0; i < this.rainDrops.length; i++) {
      const r = this.rainDrops[i];
      r.x += r.wind;
      r.y += r.speed;

      if (r.y > h) {
        r.y = -20;
        r.x = Math.random() * (w + 200) - 50;
      }
      if (r.x < -100) r.x = w + 50;

      ctx.lineWidth = r.thickness;
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.wind * 1.5, r.y + r.len);
      ctx.stroke();
    }

    ctx.restore();
  }

  _generateLightningPath(w, h) {
    const points = [];
    let curX = w * (0.2 + Math.random() * 0.6);
    let curY = 0;
    points.push({ x: curX, y: curY });

    const steps = 14 + Math.floor(Math.random() * 8);
    const dy = (h * 0.85) / steps;

    for (let i = 0; i < steps; i++) {
      curY += dy;
      curX += (Math.random() - 0.5) * 55;
      points.push({ x: curX, y: curY });
    }
    return points;
  }

  _renderSunRays(ctx, w, h) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(this.time * 0.35 + i * 1.4) * 60;
      const startX = w * (0.18 + i * 0.2) + sway;
      const grad = ctx.createLinearGradient(startX, 0, startX + 180, h * 0.85);
      grad.addColorStop(0, 'rgba(255, 228, 160, 0.09)');
      grad.addColorStop(0.5, 'rgba(212, 184, 121, 0.04)');
      grad.addColorStop(1, 'rgba(212, 184, 121, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(startX - 50, 0);
      ctx.lineTo(startX + 90, 0);
      ctx.lineTo(startX + 310, h * 0.9);
      ctx.lineTo(startX + 70, h * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderDeepForgeGlow(ctx, w, h) {
    ctx.save();
    const pulse = 0.08 + 0.04 * Math.sin(this.time * 1.6);
    const grad = ctx.createLinearGradient(0, h, 0, h * 0.45);
    grad.addColorStop(0, `rgba(255, 105, 35, ${pulse})`);
    grad.addColorStop(0.5, `rgba(46, 211, 198, ${pulse * 0.5})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.45, w, h * 0.55);
    ctx.restore();
  }

  _renderVaelithVeins(ctx, w, h) {
    const maxDist = this.mode === 'weave_synapse' ? 210 : 165;
    ctx.save();

    for (let i = 0; i < this.veinNodes.length; i++) {
      const n = this.veinNodes[i];
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;

      const dxM = this.mouseX - n.x;
      const dyM = this.mouseY - n.y;
      const distM = Math.hypot(dxM, dyM);
      if (distM < 220 && distM > 5) {
        n.x += (dxM / distM) * 0.35;
        n.y += (dyM / distM) * 0.35;
      }

      for (let j = i + 1; j < this.veinNodes.length; j++) {
        const m = this.veinNodes[j];
        const dist = Math.hypot(n.x - m.x, n.y - m.y);
        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * (this.mode === 'weave_synapse' ? 0.24 : 0.13);
          ctx.strokeStyle = `rgba(46, 211, 198, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }
      }

      const glow = 0.4 + 0.4 * Math.sin(this.time * 2 + n.pulseOffset);
      ctx.fillStyle = `rgba(46, 211, 198, ${glow})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderMistClouds(ctx, w, h) {
    ctx.save();
    for (const c of this.mistClouds) {
      c.x += c.vx;
      if (c.x - c.radiusX > w) c.x = -c.radiusX;
      if (c.x + c.radiusX < 0) c.x = w + c.radiusX;

      const grad = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, c.radiusX);
      const tint = this.mode === 'underworld_embers'
        ? '46, 211, 198'
        : this.mode === 'sunlit_pollen'
          ? '212, 184, 121'
          : '180, 215, 212';
      grad.addColorStop(0, `rgba(${tint}, ${c.alpha})`);
      grad.addColorStop(1, `rgba(${tint}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.radiusX, c.radiusY, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export const vaelithWeatherFX = new VaelithWeatherFX();
