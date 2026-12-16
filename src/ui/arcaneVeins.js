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

  const initSceneState = () => {
    const cx = w * 0.5, cy = h * 0.5;
    if (currentScene === 'veil_nexus') {
      const count = Math.min(54, Math.max(28, Math.round((w * h) / 28000)));
      state = {
        nodes: Array.from({ length: count }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 26,
          vy: (Math.random() - 0.5) * 26,
          r: 1.8 + Math.random() * 2.6,
          ph: Math.random() * Math.PI * 2,
          sec: Math.random() < 0.38,
        })),
        rings: [],
        nextRing: 0.4,
      };
    } else if (currentScene === 'ember_storm') {
      state = {
        sparks: Array.from({ length: 110 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.35) * 38,
          vy: -(28 + Math.random() * 95),
          r: 1.0 + Math.random() * 3.1,
          life: Math.random(),
          ph: Math.random() * Math.PI * 2,
          hot: Math.random() < 0.35,
        })),
        ribbons: Array.from({ length: 5 }, (_, i) => ({
          y: h * (0.25 + i * 0.16),
          amp: 28 + i * 16,
          freq: 0.0022 + i * 0.0005,
          speed: 0.4 + i * 0.15,
          ph: i * 1.4,
        })),
      };
    } else if (currentScene === 'drowned_archive') {
      state = {
        bubbles: Array.from({ length: 70 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1.2 + Math.random() * 4.5,
          vy: -(12 + Math.random() * 36),
          ph: Math.random() * Math.PI * 2,
          gold: Math.random() < 0.28,
        })),
        glyphs: Array.from({ length: 16 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          size: 14 + Math.random() * 18,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.35,
          vy: -(6 + Math.random() * 14),
          ph: Math.random() * Math.PI * 2,
        })),
      };
    } else if (currentScene === 'astral_astrolabe') {
      state = {
        stars: Array.from({ length: 120 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.7 + Math.random() * 2.0,
          ph: Math.random() * Math.PI * 2,
          sec: Math.random() < 0.3,
        })),
        orbits: [
          { r: Math.min(w, h) * 0.24, speed: 0.14, dashes: [12, 8], sec: false, nodes: 4 },
          { r: Math.min(w, h) * 0.36, speed: -0.09, dashes: [4, 10], sec: true, nodes: 6 },
          { r: Math.min(w, h) * 0.49, speed: 0.055, dashes: [22, 12], sec: false, nodes: 12 },
        ],
        cx, cy,
      };
    } else if (currentScene === 'crystal_aurora') {
      state = {
        curtains: Array.from({ length: 6 }, (_, i) => ({
          baseY: h * (0.18 + i * 0.13),
          amp: 45 + i * 14,
          speed: 0.35 + i * 0.1,
          ph: i * 1.15,
          sec: i % 2 === 1,
        })),
        shards: Array.from({ length: 28 }, () => ({
          x: Math.random() * w,
          y: Math.random() * h,
          sz: 8 + Math.random() * 20,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.45,
          vy: -(8 + Math.random() * 20),
          sec: Math.random() < 0.45,
        })),
      };
    } else {
      // fate_threads
      state = {
        threads: Array.from({ length: 14 }, (_, i) => ({
          y0: (h / 13) * i,
          y1: (h / 13) * ((i + 3) % 14),
          amp: 18 + Math.random() * 44,
          speed: 0.6 + Math.random() * 0.9,
          ph: Math.random() * Math.PI * 2,
          sec: i % 3 === 0,
        })),
        beads: Array.from({ length: 34 }, () => ({
          ti: Math.floor(Math.random() * 14),
          u: Math.random(),
          speed: 0.08 + Math.random() * 0.18,
          r: 2.2 + Math.random() * 2.8,
        })),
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

    if (currentScene === 'veil_nexus') {
      const { nodes, rings } = state;
      const maxDist = Math.min(210, Math.max(130, w * 0.14));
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
            const mx = (a.x + b.x) * 0.5 + Math.sin(t * 1.4 + i) * 14 * f;
            const my = (a.y + b.y) * 0.5 + Math.cos(t * 1.2 + j) * 14 * f;
            ctx.quadraticCurveTo(mx, my, b.x, b.y);
            ctx.strokeStyle = rgba(a.sec ? pal.b : pal.a, f * f * 0.42 * boost);
            ctx.lineWidth = 0.8 + f * 1.3;
            ctx.stroke();
          }
        }
      }
      for (const n of nodes) {
        const p = 0.55 + 0.45 * Math.sin(t * 2.4 + n.ph);
        const col = n.sec ? pal.b : pal.a;
        const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 5);
        g.addColorStop(0, rgba([255, 250, 232], 0.9 * p));
        g.addColorStop(0.35, rgba(col, 0.45 * p));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      state.nextRing -= dt;
      if (state.nextRing <= 0 && nodes.length) {
        state.nextRing = 1.6 + Math.random() * 1.6;
        const pick = nodes[Math.floor(Math.random() * nodes.length)];
        rings.push({ x: pick.x, y: pick.y, r: 4, maxR: 150 + Math.random() * 110, sec: pick.sec });
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += dt * 75 * boost;
        const alpha = (1 - rg.r / rg.maxR) * 0.45;
        if (alpha <= 0.01) { rings.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(rg.sec ? pal.b : pal.a, alpha);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (currentScene === 'ember_storm') {
      for (const rb of state.ribbons) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 28) {
          const y = rb.y + Math.sin(x * rb.freq + t * rb.speed + rb.ph) * rb.amp;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(pal.a, 0.09 * boost);
        ctx.lineWidth = 24;
        ctx.stroke();
      }
      for (const s of state.sparks) {
        s.x += (s.vx + Math.sin(t * 1.9 + s.ph) * 28) * dt * boost;
        s.y += s.vy * dt * boost;
        if (s.y < -15) { s.y = h + 15; s.x = Math.random() * w; }
        if (s.x < -15) s.x = w + 15;
        if (s.x > w + 15) s.x = -15;
        const col = s.hot ? pal.b : pal.a;
        const flick = 0.55 + 0.45 * Math.sin(t * 5.2 + s.ph);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06);
        ctx.strokeStyle = rgba(col, 0.72 * flick);
        ctx.lineWidth = s.r * 1.1;
        ctx.stroke();
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 3.8);
        g.addColorStop(0, rgba([255, 250, 232], 0.9 * flick));
        g.addColorStop(0.4, rgba(col, 0.45 * flick));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentScene === 'drowned_archive') {
      // Caustic-Wellenbänder
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        const baseY = h * (0.12 + i * 0.13);
        for (let x = 0; x <= w; x += 24) {
          const y = baseY + Math.sin(x * 0.005 + t * (0.7 + i * 0.12) + i) * 24 + Math.cos(x * 0.011 - t * 0.5) * 10;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(i % 2 ? pal.b : pal.a, 0.14 * boost);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      for (const b of state.bubbles) {
        b.y += b.vy * dt * boost;
        b.x += Math.sin(t * 1.4 + b.ph) * 14 * dt;
        if (b.y < -20) { b.y = h + 20; b.x = Math.random() * w; }
        const col = b.gold ? pal.b : pal.a;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(col, 0.55);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      for (const gl of state.glyphs) {
        gl.y += gl.vy * dt;
        gl.rot += gl.vrot * dt;
        if (gl.y < -30) { gl.y = h + 30; gl.x = Math.random() * w; }
        ctx.save();
        ctx.translate(gl.x, gl.y);
        ctx.rotate(gl.rot);
        ctx.strokeStyle = rgba(pal.b, 0.28 * (0.6 + 0.4 * Math.sin(t * 2 + gl.ph)));
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-gl.size * 0.5, -gl.size * 0.5, gl.size, gl.size);
        ctx.restore();
      }
    } else if (currentScene === 'astral_astrolabe') {
      const cx = w * 0.5, cy = h * 0.5;
      for (const s of state.stars) {
        const p = 0.35 + 0.65 * Math.sin(t * 2.2 + s.ph);
        ctx.fillStyle = rgba(s.sec ? pal.b : pal.a, 0.65 * p);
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
        ctx.strokeStyle = rgba(col, 0.28 * boost);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < ob.nodes; k++) {
          const ang = (k / ob.nodes) * Math.PI * 2;
          const nx = Math.cos(ang) * ob.r, ny = Math.sin(ang) * ob.r;
          const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, 14);
          g.addColorStop(0, rgba([255, 250, 232], 0.9));
          g.addColorStop(0.4, rgba(col, 0.5));
          g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(nx, ny, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (currentScene === 'crystal_aurora') {
      for (const c of state.curtains) {
        const col = c.sec ? pal.b : pal.a;
        const grad = ctx.createLinearGradient(0, c.baseY - 90, 0, c.baseY + 90);
        grad.addColorStop(0, rgba(col, 0));
        grad.addColorStop(0.5, rgba(col, 0.16 * boost));
        grad.addColorStop(1, rgba(col, 0));
        ctx.beginPath();
        ctx.moveTo(0, c.baseY + 90);
        for (let x = 0; x <= w; x += 26) {
          const y = c.baseY + Math.sin(x * 0.004 + t * c.speed + c.ph) * c.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, c.baseY + 90);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }
      for (const sh of state.shards) {
        sh.y += sh.vy * dt * boost;
        sh.rot += sh.vr * dt;
        if (sh.y < -35) { sh.y = h + 35; sh.x = Math.random() * w; }
        const col = sh.sec ? pal.b : pal.a;
        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.beginPath();
        ctx.moveTo(0, -sh.sz);
        ctx.lineTo(sh.sz * 0.45, 0);
        ctx.lineTo(0, sh.sz);
        ctx.lineTo(-sh.sz * 0.45, 0);
        ctx.closePath();
        ctx.strokeStyle = rgba(col, 0.48);
        ctx.fillStyle = rgba(col, 0.12);
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // fate_threads
      const evalThread = (th, u) => {
        const x = u * w;
        const yBase = lerp(th.y0, th.y1, u);
        const wave = Math.sin(u * Math.PI * 3 + t * th.speed + th.ph) * th.amp * Math.sin(u * Math.PI);
        return { x, y: yBase + wave };
      };
      for (const th of state.threads) {
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) {
          const p = evalThread(th, i / 32);
          if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = rgba(th.sec ? pal.b : pal.a, 0.24 * boost);
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      for (const bd of state.beads) {
        bd.u += dt * bd.speed * boost;
        if (bd.u > 1) bd.u -= 1;
        const th = state.threads[bd.ti % state.threads.length];
        const p = evalThread(th, bd.u);
        const col = th.sec ? pal.b : pal.a;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, bd.r * 5);
        g.addColorStop(0, rgba([255, 250, 232], 0.95));
        g.addColorStop(0.35, rgba(col, 0.55));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, bd.r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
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
