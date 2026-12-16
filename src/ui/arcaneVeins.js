// Arcane Veins & Procedural Magical Backdrops (AAA UI Visual Engine for Vaelith · Emberwild)
// 1) mountArcaneVeins(hostEl, opts): Organische, leuchtende magische Adern, die sich durch und um
//    UI-Panels (Startmenü, Pausenmenü, Boss-Codex, Ladebildschirm) schlingen – inkl. wandernder
//    Energie-Impulse und reaktivem Aufleuchten beim Hover.
// 2) mountArcaneBackdrop(canvas, opts): 6 völlig unterschiedliche, zufällig ausgewählte 60-FPS-
//    Hintergrundanimationen für Startbildschirm, Pausenmenü und Ladebildschirm.

const PALETTES = {
  ember:    { a: [255, 142, 48],  b: [255, 214, 122], c: [186, 46, 18],   bg0: '#160a06', bg1: '#050304' },
  abyss:    { a: [56, 224, 216],  b: [255, 188, 92],  c: [18, 96, 128],   bg0: '#06151b', bg1: '#030609' },
  crimson:  { a: [242, 186, 84],  b: [232, 58, 86],   c: [108, 42, 152],  bg0: '#14081a', bg1: '#050308' },
  storm:    { a: [255, 168, 56],  b: [82, 226, 255],  c: [142, 62, 24],   bg0: '#120d08', bg1: '#040508' },
  spectral: { a: [94, 240, 178],  b: [132, 212, 255], c: [32, 118, 108],  bg0: '#061512', bg1: '#030607' },
  gold:     { a: [242, 192, 92],  b: [68, 222, 208],  c: [184, 92, 34],   bg0: '#140e09', bg1: '#050406' },
};

export const BACKDROP_SCENES = [
  'veil_nexus',
  'ember_storm',
  'drowned_archive',
  'astral_astrolabe',
  'crystal_aurora',
  'fate_threads',
];

export const MIST_SCENE = 'magical_mist';

let _lastScene = '';
export function pickRandomScene(exclude = _lastScene) {
  const pool = BACKDROP_SCENES.filter((s) => s !== exclude);
  const picked = pool[Math.floor(Math.random() * pool.length)] || BACKDROP_SCENES[0];
  _lastScene = picked;
  return picked;
}

const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const lerp = (a, b, t) => a + (b - a) * t;
const mixRgb = (a, b, t) => [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];

// ============================================================================
// 1. REALISTISCHE, DEZENTE MAGISCHE ADERN FÜR PANELS (mountArcaneVeins)
// ============================================================================
/**
 * Erzeugt wenige, hochrealistische, organisch verzweigte magische Adern (Kintsugi-/Wurzel-Risse),
 * die sich dezent an 2–3 Ecken ins Obsidian-Material einbetten und die Panel-Mitte ruhig lassen.
 */
export function mountArcaneVeins(hostEl, { palette = 'gold', density = 0.6, opacity = 0.8 } = {}) {
  const cv = document.createElement('canvas');
  cv.className = 'ew-veins-canvas';
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;border-radius:inherit;';
  // Niemals ein CSS-position:absolute/fixed überschreiben!
  const cs = typeof getComputedStyle === 'function' ? getComputedStyle(hostEl) : null;
  if (cs && cs.position === 'static') hostEl.style.position = 'relative';
  hostEl.prepend(cv);

  const ctx = cv.getContext('2d');
  let pal = PALETTES[palette] || PALETTES.gold;
  let raf = 0;
  let active = false;
  let w = 0, h = 0;
  let surge = 0;
  let intensity = 1;
  let veins = [];
  let pulses = [];

  // Organische Midpoint-Subdivision: macht aus groben Punkten feine, realistische Stein-/Magie-Adern
  const subdivideOrganic = (pts, jitter = 5.5, passes = 2) => {
    let cur = pts;
    for (let p = 0; p < passes; p++) {
      const next = [cur[0]];
      const amp = jitter / (p + 1);
      for (let i = 0; i < cur.length - 1; i++) {
        const a = cur[i], b = cur[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const offset = (Math.random() - 0.5) * 2 * Math.min(amp, len * 0.28);
        next.push({ x: (a.x + b.x) * 0.5 + nx * offset, y: (a.y + b.y) * 0.5 + ny * offset });
        next.push(b);
      }
      cur = next;
    }
    return cur;
  };

  const buildVeinTree = () => {
    veins = [];
    pulses = [];
    if (w < 40 || h < 40) return;

    // Nur 2–3 elegante Ursprungs-Ecken (diagonal gegenüberliegend -> ausgewogen, niemals überladen!)
    const anchors = [
      { x: w, y: 0, ang: Math.PI - 0.36, len: Math.min(w, h) * 0.52, sec: false },
      { x: 0, y: h, ang: -0.34, len: Math.min(w, h) * 0.5, sec: true },
    ];
    if (density >= 0.75) {
      anchors.push({ x: 0, y: 0, ang: 0.24, len: Math.min(w, h) * 0.32, sec: false });
    }

    const growVein = (x0, y0, ang, totalLen, depth, baseWidth, isSec) => {
      const segs = Math.max(4, Math.round(totalLen / 34));
      const raw = [{ x: x0, y: y0 }];
      let x = x0, y = y0, a = ang;
      const step = totalLen / segs;

      for (let i = 1; i <= segs; i++) {
        // Leichtes organisches Abbiegen, bleibt bevorzugt in Randnähe
        a += (Math.random() - 0.5) * 0.42;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        x = Math.max(2, Math.min(w - 2, x));
        y = Math.max(2, Math.min(h - 2, y));
        raw.push({ x, y });

        // Sparsame, natürliche Verästelung in feine Kapillaren
        if (depth > 0 && i >= 1 && i < segs && Math.random() < (depth === 2 ? 0.42 : 0.28)) {
          const sign = Math.random() < 0.5 ? 1 : -1;
          growVein(
            x, y,
            a + sign * (0.48 + Math.random() * 0.45),
            totalLen * (0.36 + Math.random() * 0.22),
            depth - 1,
            baseWidth * 0.58,
            isSec
          );
        }
      }

      const pts = subdivideOrganic(raw, depth === 2 ? 5.2 : 3.2, 2);
      const vein = { pts, baseWidth, depth, secondary: isSec, phase: Math.random() * Math.PI * 2 };
      veins.push(vein);

      // Nur auf Hauptadern einen langsamen, edlen Licht-Impuls setzen
      if (depth >= 2) {
        pulses.push({
          vein,
          t: Math.random(),
          speed: 0.11 + Math.random() * 0.08,
          size: 2.1,
        });
      }
    };

    for (const an of anchors) {
      growVein(an.x, an.y, an.ang, an.len, 2, 1.9, an.sec);
    }
  };

  const resize = () => {
    const rect = hostEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const nw = Math.max(1, Math.round(rect.width));
    const nh = Math.max(1, Math.round(rect.height));
    if (nw === w && nh === h && veins.length) return;
    w = nw;
    h = nh;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildVeinTree();
  };

  const sampleVein = (pts, t) => {
    const segs = pts.length - 1;
    const f = Math.max(0, Math.min(0.9999, t)) * segs;
    const idx = Math.floor(f);
    const u = f - idx;
    const p0 = pts[idx], p1 = pts[Math.min(segs, idx + 1)];
    return { x: lerp(p0.x, p1.x, u), y: lerp(p0.y, p1.y, u) };
  };

  // Zeichnet eine organisch verjüngende Ader (dick an der Wurzel -> hauchfein an der Spitze)
  const drawTapered = (pts, startW, colorFn, offsetY = 0) => {
    const n = pts.length - 1;
    if (n < 1) return;
    for (let i = 0; i < n; i++) {
      const f = 1 - i / n;
      const taper = Math.pow(f, 0.72);
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y + offsetY);
      ctx.lineTo(pts[i + 1].x, pts[i + 1].y + offsetY);
      ctx.strokeStyle = colorFn(f);
      ctx.lineWidth = Math.max(0.35, startW * taper);
      ctx.stroke();
    }
  };

  let lastTs = 0;
  const tick = (ts) => {
    if (!active) return;
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) * 0.001 : 0.016);
    lastTs = ts;
    const t = ts * 0.001;
    surge = Math.max(0, surge - dt * 1.35);

    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const boost = intensity + surge * 0.7;

    // 1. Eingravierte Obsidian-Furche + weiches Subsurface-Leuchten + feiner verjüngender Kern
    for (const v of veins) {
      const col = v.secondary ? pal.b : pal.a;
      const coreCol = mixRgb(col, [255, 246, 224], 0.45);
      const breath = 0.62 + 0.38 * Math.sin(t * 1.25 + v.phase);

      // Feine dunkle Riss-Tiefe (lässt die Ader im Stein eingebettet wirken)
      drawTapered(v.pts, v.baseWidth * 1.5, (f) => `rgba(0,0,0,${(0.55 * f * opacity).toFixed(3)})`, 1.0);

      // Sanfter, dezenter Subsurface-Glow
      drawTapered(v.pts, v.baseWidth * 3.4, (f) => rgba(col, (0.06 + 0.07 * breath) * f * opacity * Math.min(1.5, boost)));

      // Feiner glühender Kern
      drawTapered(v.pts, v.baseWidth * 0.9, (f) => rgba(coreCol, (0.24 + 0.24 * breath) * Math.pow(f, 0.55) * opacity * Math.min(1.6, boost)));
    }

    // 2. Langsame, edle Licht-Impulse entlang der Hauptadern
    ctx.globalCompositeOperation = 'lighter';
    for (const p of pulses) {
      p.t += dt * p.speed * (1 + surge * 1.2);
      if (p.t > 1.35) p.t = -0.35;
      if (p.t < 0 || p.t > 1) continue;

      const col = p.vein.secondary ? pal.b : pal.a;
      const head = sampleVein(p.vein.pts, p.t);
      const tail = sampleVein(p.vein.pts, Math.max(0, p.t - 0.16));
      const fadeEnd = Math.sin(p.t * Math.PI);

      const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      grad.addColorStop(0, rgba(col, 0));
      grad.addColorStop(0.7, rgba(col, 0.46 * fadeEnd * opacity * Math.min(1.5, boost)));
      grad.addColorStop(1, rgba([255, 250, 234], 0.85 * fadeEnd * opacity));
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(0.8, p.vein.baseWidth * 1.15 * (1 - p.t * 0.5));
      ctx.stroke();

      const rg = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, p.size * 3.0);
      rg.addColorStop(0, rgba([255, 252, 238], 0.85 * fadeEnd * opacity));
      rg.addColorStop(0.38, rgba(col, 0.4 * fadeEnd * opacity));
      rg.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(head.x, head.y, p.size * 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    raf = requestAnimationFrame(tick);
  };

  let ro = null;
  const start = () => {
    if (active) return;
    active = true;
    lastTs = 0;
    resize();
    if (typeof ResizeObserver !== 'undefined' && !ro) {
      ro = new ResizeObserver(() => resize());
      ro.observe(hostEl);
    }
    raf = requestAnimationFrame(tick);
  };

  const stop = () => {
    active = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (ro) { ro.disconnect(); ro = null; }
  };

  return {
    canvas: cv,
    start,
    stop,
    resize,
    pulse(amount = 0.95) { surge = Math.min(1.6, Math.max(surge, amount)); },
    setIntensity(v) { intensity = Math.max(0.3, Math.min(2.0, v)); },
    setPalette(name) { pal = PALETTES[name] || PALETTES.gold; },
    destroy() { stop(); cv.remove(); },
  };
}

// ============================================================================
// 2. SECHS ZUFÄLLIGE HINTERGRUND-ANIMATIONEN (mountArcaneBackdrop)
// ============================================================================
export function mountArcaneBackdrop(canvas, { scene = null, palette = 'gold', transparent = false } = {}) {
  const ctx = canvas.getContext('2d');
  let pal = PALETTES[palette] || PALETTES.gold;
  let currentScene = scene || pickRandomScene();
  let active = false;
  let raf = 0;
  let w = 0, h = 0;
  let progressBoost = 0;
  let state = null;

  const spawnBloomOrb = (randomY = false) => ({
    x: w * (0.06 + Math.random() * 0.88),
    y: randomY ? h * (0.22 + Math.random() * 0.78) : h + 18 + Math.random() * 50,
    dissolveY: h * (0.12 + Math.random() * 0.44),
    r: 2.2 + Math.random() * 3.0,
    vy: -(16 + Math.random() * 24),
    swayAmp: 12 + Math.random() * 20,
    swayFreq: 0.45 + Math.random() * 0.65,
    ph: Math.random() * Math.PI * 2,
    sec: Math.random() < 0.36,
    fadeIn: randomY ? 1 : 0,
  });

  const triggerMiniFirework = (bursts, x, y, sec) => {
    if (bursts.length > 14) bursts.shift();
    const count = 7 + Math.floor(Math.random() * 5);
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = 22 + Math.random() * 38;
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 6,
        r: 1.0 + Math.random() * 1.4,
        twinkle: Math.random() * Math.PI * 2,
      });
    }
    bursts.push({ x, y, age: 0, dur: 1.15 + Math.random() * 0.45, sec, sparks });
  };

  const drawBloomOrbsAndBursts = (orbs, bursts, dt, t, boost, alphaMul = 1.0) => {
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      o.fadeIn = Math.min(1, o.fadeIn + dt * 0.9);
      o.y += o.vy * dt * (0.85 + boost * 0.25);
      const x = o.x + Math.sin(t * o.swayFreq + o.ph) * o.swayAmp;
      const distToApex = Math.max(0, o.y - o.dissolveY);
      const preBloom = distToApex < 46 ? 1 + (1 - distToApex / 46) * 0.65 : 1;

      if (o.y <= o.dissolveY) {
        triggerMiniFirework(bursts, x, o.y, o.sec);
        orbs[i] = spawnBloomOrb(false);
        continue;
      }

      const col = o.sec ? pal.b : pal.a;
      const flick = 0.72 + 0.28 * Math.sin(t * 2.4 + o.ph);
      const rad = o.r * 4.4 * preBloom;
      const g = ctx.createRadialGradient(x, o.y, 0, x, o.y, rad);
      g.addColorStop(0, rgba([255, 252, 238], 0.88 * o.fadeIn * flick * alphaMul));
      g.addColorStop(0.28, rgba(col, 0.44 * o.fadeIn * flick * alphaMul));
      g.addColorStop(0.68, rgba(col, 0.10 * o.fadeIn * alphaMul));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, o.y, rad, 0, Math.PI * 2);
      ctx.fill();

      // Zarter leuchtender Kernpunkt
      ctx.fillStyle = rgba([255, 253, 242], 0.92 * o.fadeIn * alphaMul);
      ctx.beginPath();
      ctx.arc(x, o.y, o.r * 0.52 * preBloom, 0, Math.PI * 2);
      ctx.fill();
    }

    // Feine, dezente Sternenfunken-Feuerwerke beim Auflösen der Bläschen
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const u = b.age / b.dur;
      if (u >= 1) { bursts.splice(i, 1); continue; }
      const col = b.sec ? pal.b : pal.a;
      const fadeOut = Math.pow(1 - u, 1.55) * alphaMul;

      // Sanfter Auflösungs-Lichtblitz & hauchzarter Lichtring
      if (u < 0.55) {
        const ru = u / 0.55;
        const ringR = 5 + ru * 30;
        ctx.beginPath();
        ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(col, (1 - ru) * 0.34 * alphaMul);
        ctx.lineWidth = 1.1;
        ctx.stroke();

        const fg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 22 * (1 - ru * 0.3));
        fg.addColorStop(0, rgba([255, 252, 238], (1 - ru) * 0.55 * alphaMul));
        fg.addColorStop(0.45, rgba(col, (1 - ru) * 0.24 * alphaMul));
        fg.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Funkelnde Mini-Sternenfunken mit sanfter Bremsung & feinem Schweif
      for (const sp of b.sparks) {
        const px = sp.x, py = sp.y;
        sp.vx *= Math.exp(-dt * 2.2);
        sp.vy = sp.vy * Math.exp(-dt * 2.2) + dt * 11;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const tw = 0.55 + 0.45 * Math.sin(t * 14 + sp.twinkle);

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sp.x, sp.y);
        ctx.strokeStyle = rgba(col, fadeOut * 0.55 * tw);
        ctx.lineWidth = sp.r * 0.85;
        ctx.stroke();

        const sg = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.r * 3.4);
        sg.addColorStop(0, rgba([255, 252, 238], fadeOut * 0.9 * tw));
        sg.addColorStop(0.45, rgba(col, fadeOut * 0.45 * tw));
        sg.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const initSceneState = () => {
    const cx = w * 0.5, cy = h * 0.5;
    const sharedOrbs = (n) => ({
      orbs: Array.from({ length: n }, () => spawnBloomOrb(true)),
      bursts: [],
    });

    if (currentScene === 'magical_mist') {
      // Weicher, vielschichtiger magischer Nebel für das Pausenmenü & Einstellungen
      state = {
        clouds: Array.from({ length: 13 }, (_, i) => ({
          x: Math.random() * w,
          y: h * (0.08 + (i / 13) * 0.88) + (Math.random() - 0.5) * 90,
          rx: Math.max(w, h) * (0.24 + Math.random() * 0.24),
          ry: Math.max(w, h) * (0.14 + Math.random() * 0.14),
          vx: (i % 2 === 0 ? 1 : -1) * (8 + Math.random() * 14),
          ph: Math.random() * Math.PI * 2,
          tone: i % 3, // 0 = pal.a (Gold/Glut), 1 = pal.b (Arkan-Cyan), 2 = tiefes Nebel-Indigo
          alpha: 0.065 + Math.random() * 0.07,
        })),
        wisps: Array.from({ length: 4 }, (_, i) => ({
          baseY: h * (0.22 + i * 0.21),
          amp: 26 + i * 11,
          speed: 0.18 + i * 0.06,
          ph: i * 1.65,
          sec: i % 2 === 1,
        })),
        ...sharedOrbs(10),
      };
    } else if (currentScene === 'veil_nexus') {
      const count = Math.min(28, Math.max(16, Math.round((w * h) / 62000)));
      state = {
        nodes: Array.from({ length: count }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 16,
          vy: (Math.random() - 0.5) * 16,
          r: 1.4 + Math.random() * 1.9,
          ph: Math.random() * Math.PI * 2,
          sec: Math.random() < 0.38,
        })),
        rings: [],
        nextRing: 1.2,
        ...sharedOrbs(12),
      };
    } else if (currentScene === 'ember_storm') {
      state = {
        clouds: Array.from({ length: 6 }, (_, i) => ({
          x: (i / 6) * w,
          y: h * (0.25 + (i % 3) * 0.26),
          rx: w * 0.32,
          ry: h * 0.18,
          vx: 10 + i * 2.5,
          ph: i * 1.3,
        })),
        ...sharedOrbs(18),
      };
    } else if (currentScene === 'drowned_archive') {
      state = {
        ...sharedOrbs(16),
        glyphs: Array.from({ length: 8 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          size: 12 + Math.random() * 14,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.25,
          vy: -(5 + Math.random() * 9),
          ph: Math.random() * Math.PI * 2,
        })),
      };
    } else if (currentScene === 'astral_astrolabe') {
      state = {
        stars: Array.from({ length: 65 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.6 + Math.random() * 1.5,
          ph: Math.random() * Math.PI * 2,
          sec: Math.random() < 0.32,
        })),
        orbits: [
          { r: Math.min(w, h) * 0.26, speed: 0.11, dashes: [12, 10], sec: false, nodes: 3 },
          { r: Math.min(w, h) * 0.38, speed: -0.075, dashes: [4, 12], sec: true, nodes: 4 },
          { r: Math.min(w, h) * 0.50, speed: 0.045, dashes: [20, 14], sec: false, nodes: 6 },
        ],
        cx, cy,
        ...sharedOrbs(12),
      };
    } else if (currentScene === 'crystal_aurora') {
      state = {
        veils: Array.from({ length: 5 }, (_, i) => ({
          x: w * (0.12 + i * 0.2),
          y: h * (0.28 + (i % 2) * 0.32),
          rx: Math.max(w, h) * (0.28 + (i % 3) * 0.08),
          ry: Math.max(w, h) * 0.22,
          vx: (i % 2 === 0 ? 1 : -1) * (9 + i * 2),
          ph: i * 1.4,
          sec: i % 2 === 1,
        })),
        ...sharedOrbs(15),
      };
    } else {
      // fate_threads (ruhiger, feiner und mit aufsteigenden Sternenfunken-Bläschen)
      state = {
        threads: Array.from({ length: 8 }, (_, i) => ({
          y0: (h / 7) * i,
          y1: (h / 7) * ((i + 2) % 8),
          amp: 16 + Math.random() * 32,
          speed: 0.35 + Math.random() * 0.45,
          ph: Math.random() * Math.PI * 2,
          sec: i % 3 === 0,
        })),
        ...sharedOrbs(14),
      };
    }
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, window.innerWidth);
    h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initSceneState();
  };

  let lastTs = 0;
  const drawFrame = (ts) => {
    if (!active) return;
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) * 0.001 : 0.016);
    lastTs = ts;
    const t = ts * 0.001;
    const boost = 1 + progressBoost * 0.65;

    if (transparent) {
      ctx.clearRect(0, 0, w, h);
    } else {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, pal.bg0);
      bg.addColorStop(1, pal.bg1);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    // Sanfter zentraler Äther-Nebel
    const neb = ctx.createRadialGradient(w * 0.5 + Math.sin(t * 0.35) * 90, h * 0.46 + Math.cos(t * 0.28) * 55, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.55);
    neb.addColorStop(0, rgba(pal.a, (transparent ? 0.08 : 0.15) * boost));
    neb.addColorStop(0.5, rgba(pal.b, (transparent ? 0.04 : 0.07) * boost));
    neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'lighter';

    if (currentScene === 'magical_mist') {
      // 1. Weiche, volumetrische Nebelwolken im langsamen Gegenlauf (kein einziger harter Rand!)
      ctx.globalCompositeOperation = 'screen';
      const mistIndigo = [44, 58, 78];
      for (const cl of state.clouds) {
        cl.x += cl.vx * dt;
        if (cl.x < -cl.rx) cl.x = w + cl.rx;
        if (cl.x > w + cl.rx) cl.x = -cl.rx;
        const cy = cl.y + Math.sin(t * 0.32 + cl.ph) * 28;
        const breathe = 0.82 + 0.18 * Math.sin(t * 0.55 + cl.ph);
        const col = cl.tone === 0 ? pal.a : cl.tone === 1 ? pal.b : mistIndigo;
        ctx.save();
        ctx.translate(cl.x, cy);
        ctx.scale(1, cl.ry / cl.rx);
        const mg = ctx.createRadialGradient(0, 0, cl.rx * 0.05, 0, 0, cl.rx);
        mg.addColorStop(0, rgba(col, cl.alpha * breathe));
        mg.addColorStop(0.42, rgba(col, cl.alpha * 0.48 * breathe));
        mg.addColorStop(0.75, rgba(col, cl.alpha * 0.14 * breathe));
        mg.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // 2. Hauchzarte wallende Nebelschwaden am unteren & oberen Bildrand
      for (const wp of state.wisps) {
        const col = wp.sec ? pal.b : pal.a;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 40) {
          const y = wp.baseY + Math.sin(x * 0.0024 + t * wp.speed + wp.ph) * wp.amp + Math.cos(x * 0.005 - t * wp.speed * 0.7) * 12;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(col, 0.045);
        ctx.lineWidth = 72;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      // 3. Wenige, sanft verglimmende Nebel-Glühwürmchen mit feinem Funken-Auflösen
      ctx.globalCompositeOperation = 'lighter';
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.72);
    } else if (currentScene === 'veil_nexus') {
      const { nodes, rings } = state;
      const maxDist = Math.min(200, Math.max(120, w * 0.13));
      for (const n of nodes) {
        n.x += n.vx * dt * boost;
        n.y += n.vy * dt * boost;
        if (n.x < -20) n.x = w + 20;
        if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20;
        if (n.y > h + 20) n.y = -20;
      }
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < maxDist) {
            const f = 1 - d / maxDist;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            const mx = (a.x + b.x) * 0.5 + Math.sin(t * 1.1 + i) * 12 * f;
            const my = (a.y + b.y) * 0.5 + Math.cos(t * 0.95 + j) * 12 * f;
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
            ctx.strokeStyle = rgba(a.sec ? pal.b : pal.a, f * f * 0.28 * boost);
            ctx.lineWidth = 0.7 + f * 0.9;
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        const p = 0.55 + 0.45 * Math.sin(t * 2.0 + n.ph);
        const col = n.sec ? pal.b : pal.a;
        const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 4.2);
        g.addColorStop(0, rgba([255, 250, 232], 0.75 * p));
        g.addColorStop(0.38, rgba(col, 0.34 * p));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      state.nextRing -= dt;
      if (state.nextRing <= 0 && nodes.length) {
        state.nextRing = 2.6 + Math.random() * 2.2;
        const pick = nodes[Math.floor(Math.random() * nodes.length)];
        rings.push({ x: pick.x, y: pick.y, r: 4, maxR: 130 + Math.random() * 80, sec: pick.sec });
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += dt * 55 * boost;
        const alpha = (1 - rg.r / rg.maxR) * 0.32;
        if (alpha <= 0.01) { rings.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(rg.sec ? pal.b : pal.a, alpha);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.9);
    } else if (currentScene === 'ember_storm') {
      // Weiche Glut-Schwaden statt harter Bänder + dezente Sternenfunken-Bläschen
      for (const cl of state.clouds) {
        cl.x += cl.vx * dt;
        if (cl.x > w + cl.rx) cl.x = -cl.rx;
        const cy = cl.y + Math.sin(t * 0.4 + cl.ph) * 24;
        const rg = ctx.createRadialGradient(cl.x, cy, 10, cl.x, cy, cl.rx);
        rg.addColorStop(0, rgba(pal.a, 0.075 * boost));
        rg.addColorStop(0.55, rgba(pal.b, 0.025 * boost));
        rg.addColorStop(1, rgba(pal.a, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cl.x, cy, cl.rx, 0, Math.PI * 2);
        ctx.fill();
      }
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.95);
    } else if (currentScene === 'drowned_archive') {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const baseY = h * (0.2 + i * 0.2);
        for (let x = 0; x <= w; x += 28) {
          const y = baseY + Math.sin(x * 0.0042 + t * (0.45 + i * 0.08) + i) * 20 + Math.cos(x * 0.009 - t * 0.35) * 8;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(i % 2 ? pal.b : pal.a, 0.09 * boost);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      for (const gl of state.glyphs) {
        gl.y += gl.vy * dt;
        gl.rot += gl.vrot * dt;
        if (gl.y < -30) { gl.y = h + 30; gl.x = Math.random() * w; }
        ctx.save();
        ctx.translate(gl.x, gl.y);
        ctx.rotate(gl.rot);
        ctx.strokeStyle = rgba(pal.b, 0.18 * (0.6 + 0.4 * Math.sin(t * 1.6 + gl.ph)));
        ctx.lineWidth = 1.0;
        ctx.strokeRect(-gl.size * 0.5, -gl.size * 0.5, gl.size, gl.size);
        ctx.restore();
      }
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.95);
    } else if (currentScene === 'astral_astrolabe') {
      const cx = w * 0.5, cy = h * 0.5;
      for (const s of state.stars) {
        const p = 0.3 + 0.7 * Math.sin(t * 1.8 + s.ph);
        ctx.fillStyle = rgba(s.sec ? pal.b : pal.a, 0.52 * p);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const ob of state.orbits) {
        const col = ob.sec ? pal.b : pal.a;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * ob.speed * boost);
        ctx.setLineDash(ob.dashes);
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(col, 0.2 * boost);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < ob.nodes; k++) {
          const ang = (k / ob.nodes) * Math.PI * 2;
          const nx = Math.cos(ang) * ob.r, ny = Math.sin(ang) * ob.r;
          const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, 12);
          g.addColorStop(0, rgba([255, 250, 232], 0.8));
          g.addColorStop(0.4, rgba(col, 0.38));
          g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(nx, ny, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.88);
    } else if (currentScene === 'crystal_aurora') {
      // Sanfte, weich auslaufende Äther-Nebelschleier (keine harten geometrischen Bänder mehr!)
      for (const v of state.veils) {
        v.x += v.vx * dt;
        if (v.x < -v.rx) v.x = w + v.rx;
        if (v.x > w + v.rx) v.x = -v.rx;
        const cy = v.y + Math.sin(t * 0.38 + v.ph) * 32;
        const col = v.sec ? pal.b : pal.a;
        ctx.save();
        ctx.translate(v.x, cy);
        ctx.scale(1, v.ry / v.rx);
        const ag = ctx.createRadialGradient(0, 0, 10, 0, 0, v.rx);
        ag.addColorStop(0, rgba(col, 0.11 * boost));
        ag.addColorStop(0.5, rgba(col, 0.045 * boost));
        ag.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, v.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.92);
    } else {
      // fate_threads
      const evalThread = (th, u) => {
        const x = u * w;
        const yBase = lerp(th.y0, th.y1, u);
        const wave = Math.sin(u * Math.PI * 2.5 + t * th.speed + th.ph) * th.amp * Math.sin(u * Math.PI);
        return { x, y: yBase + wave };
      };
      for (const th of state.threads) {
        ctx.beginPath();
        for (let i = 0; i <= 28; i++) {
          const p = evalThread(th, i / 28);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = rgba(th.sec ? pal.b : pal.a, 0.15 * boost);
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }
      drawBloomOrbsAndBursts(state.orbs, state.bursts, dt, t, boost, 0.92);
    }

    ctx.globalCompositeOperation = 'source-over';
    raf = requestAnimationFrame(drawFrame);
  };

  const start = (nextScene = null) => {
    if (nextScene) currentScene = nextScene;
    if (active) {
      initSceneState();
      return;
    }
    active = true;
    lastTs = 0;
    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(drawFrame);
  };

  const stop = () => {
    active = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    window.removeEventListener('resize', resize);
  };

  return {
    start,
    stop,
    getScene: () => currentScene,
    randomize(nextPalette = null) {
      if (nextPalette && PALETTES[nextPalette]) pal = PALETTES[nextPalette];
      currentScene = pickRandomScene(currentScene);
      if (active) initSceneState();
      return currentScene;
    },
    setPalette(name) { pal = PALETTES[name] || PALETTES.gold; },
    setProgress(p) { progressBoost = Math.max(0, Math.min(1, p)); },
  };
}
