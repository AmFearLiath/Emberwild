// Procedural FX textures drawn once at boot on 2D canvases (deterministic):
//  - decal atlas 4×2 (blood splat A, blood spray B, blood drips C, blood pool, scorch, frost stain, slam cracks,
//    poison puddle) + a matching glow atlas (ember specks, frost lines, molten crack lines, toxic sheen)
//  - sprite atlas 4×4 (sparkle, stun star, fear glyph, glint, ring, soft dot, weaken chevrons, shock glyph)
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const DECAL_CELLS = { bloodA: 0, bloodB: 1, bloodC: 2, bloodPool: 3, scorch: 4, frost: 5, crack: 6, poison: 7 };
export const DECAL_COLS = 4, DECAL_ROWS = 2;
export const SPRITE_CELLS = { sparkle: 0, star: 1, fear: 2, glint: 3, ring: 4, dot: 5, weaken: 6, shock: 7 };
export const SPRITE_COLS = 4, SPRITE_ROWS = 4;

function blob(ctx, r, cx, cy, rad, n, jitter) {
  // union of jittered circles = organic splat
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = r() * rad * jitter;
    const rr = rad * (0.35 + r() * 0.55);
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr, 0, Math.PI * 2); ctx.fill();
  }
}

function droplet(ctx, x, y, rad, ang, tail) {
  // round head + tapered tail pointing back along -ang
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
  if (tail > 0) {
    const bx = x - Math.cos(ang) * rad * tail, by = y - Math.sin(ang) * rad * tail;
    const px = -Math.sin(ang) * rad * 0.8, py = Math.cos(ang) * rad * 0.8;
    ctx.beginPath(); ctx.moveTo(x + px, y + py); ctx.lineTo(bx, by); ctx.lineTo(x - px, y - py); ctx.closePath(); ctx.fill();
  }
}

function crackLine(ctx, r, x, y, ang, len, w, depth) {
  let px = x, py = y, a = ang;
  const steps = 6 + Math.floor(r() * 4);
  ctx.lineCap = 'round';
  for (let i = 0; i < steps; i++) {
    a += (r() - 0.5) * 0.9;
    const seg = len / steps * (0.7 + r() * 0.6);
    const nx = px + Math.cos(a) * seg, ny = py + Math.sin(a) * seg;
    ctx.lineWidth = Math.max(0.6, w * (1 - i / steps));
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
    if (depth > 0 && r() < 0.35) crackLine(ctx, r, nx, ny, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * 0.45, w * 0.55, depth - 1);
    px = nx; py = ny;
  }
}

function dendrite(ctx, r, x, y, ang, len, w, depth) {
  const nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
  if (depth <= 0) return;
  const n = 3 + Math.floor(r() * 3);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const bx = x + (nx - x) * t, by = y + (ny - y) * t;
    const bl = len * (0.22 + r() * 0.2) * (1 - t * 0.5);
    dendrite(ctx, r, bx, by, ang + 1.05, bl, w * 0.6, depth - 1);
    dendrite(ctx, r, bx, by, ang - 1.05, bl, w * 0.6, depth - 1);
  }
}

/** Decal colour atlas + glow atlas (CanvasTextures, mipmapped). */
export function makeDecalAtlas() {
  const S = 256, W = S * DECAL_COLS, H = S * DECAL_ROWS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const gv = document.createElement('canvas'); gv.width = W; gv.height = H;
  const c = cv.getContext('2d'), g = gv.getContext('2d');
  c.clearRect(0, 0, W, H);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const cell = (i) => [(i % DECAL_COLS) * S, Math.floor(i / DECAL_COLS) * S];

  // ---- blood (greyscale, tinted per instance): darker rim, lighter wet centre
  const bloodBase = (ctx, r, cx, cy, rad) => {
    ctx.fillStyle = 'rgb(150,150,150)'; blob(ctx, r, cx, cy, rad, 12, 0.6);
    ctx.fillStyle = 'rgb(205,205,205)'; blob(ctx, r, cx + rad * 0.05, cy - rad * 0.05, rad * 0.72, 9, 0.5);
    ctx.fillStyle = 'rgb(240,240,240)'; blob(ctx, r, cx - rad * 0.12, cy - rad * 0.15, rad * 0.28, 4, 0.4);
  };
  {
    const [ox, oy] = cell(DECAL_CELLS.bloodA), r = rng(11);
    const cx = ox + S / 2, cy = oy + S / 2;
    bloodBase(c, r, cx, cy, 46);
    c.fillStyle = 'rgb(165,165,165)';
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = 58 + r() * 60, rad = 2 + r() * 6 * (1 - (d - 58) / 80);
      droplet(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(1.5, rad), a, r() < 0.6 ? 2.5 + r() * 3 : 0);
    }
  }
  {
    const [ox, oy] = cell(DECAL_CELLS.bloodB), r = rng(23);
    const cx = ox + 70, cy = oy + S / 2;
    c.fillStyle = 'rgb(160,160,160)'; blob(c, r, cx, cy, 30, 8, 0.6);
    c.fillStyle = 'rgb(215,215,215)'; blob(c, r, cx, cy, 20, 6, 0.5);
    c.fillStyle = 'rgb(170,170,170)';
    for (let i = 0; i < 46; i++) {
      const a = (r() - 0.5) * 0.9, d = 20 + Math.pow(r(), 0.7) * 160;
      const rad = Math.max(1.4, 9 * (1 - d / 190) * (0.4 + r() * 0.8));
      droplet(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rad, a, 1.5 + r() * 4);
    }
  }
  {
    const [ox, oy] = cell(DECAL_CELLS.bloodC), r = rng(37);
    const cx = ox + S / 2, cy = oy + S / 2;
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = r() * 70;
      c.fillStyle = 'rgb(160,160,160)'; blob(c, r, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 8 + r() * 14, 4, 0.5);
    }
    c.fillStyle = 'rgb(175,175,175)';
    for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, d = 30 + r() * 90; droplet(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + r() * 3.5, a, 0); }
  }
  {
    const [ox, oy] = cell(DECAL_CELLS.bloodPool), r = rng(41);
    const cx = ox + S / 2, cy = oy + S / 2;
    c.fillStyle = 'rgb(140,140,140)'; blob(c, r, cx, cy, 70, 16, 0.42);
    c.fillStyle = 'rgb(178,178,178)'; blob(c, r, cx, cy, 58, 12, 0.36);
    c.fillStyle = 'rgb(205,205,205)'; blob(c, r, cx - 14, cy - 16, 16, 5, 0.4);
    c.fillStyle = 'rgb(150,150,150)';
    for (let i = 0; i < 10; i++) { const a = r() * Math.PI * 2, d = 82 + r() * 30; droplet(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + r() * 5, a, 0); }
  }

  // ---- scorch (colour): sooty blotch + streaks; glow = ember specks / cracks
  {
    const [ox, oy] = cell(DECAL_CELLS.scorch), r = rng(53);
    const cx = ox + S / 2, cy = oy + S / 2;
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = r() * 28, rad = 70 + r() * 40;
      const gr = c.createRadialGradient(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rad);
      gr.addColorStop(0, 'rgba(10,8,6,0.55)'); gr.addColorStop(0.55, 'rgba(22,16,11,0.32)'); gr.addColorStop(1, 'rgba(30,22,15,0)');
      c.fillStyle = gr; c.fillRect(ox, oy, S, S);
    }
    c.strokeStyle = 'rgba(8,6,5,0.5)';
    for (let i = 0; i < 22; i++) {
      const a = r() * Math.PI * 2, l = 60 + r() * 55;
      c.lineWidth = 1.5 + r() * 4;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); c.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.stroke();
    }
    g.strokeStyle = 'rgb(255,110,30)'; g.fillStyle = 'rgb(255,140,50)';
    for (let i = 0; i < 7; i++) crackLine(g, r, cx + (r() - 0.5) * 30, cy + (r() - 0.5) * 30, r() * Math.PI * 2, 40 + r() * 30, 2.2, 1);
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = r() * 70; g.globalAlpha = 0.4 + r() * 0.6; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + r() * 2.5, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }

  // ---- frost stain: irregular pale rime blotches + feathery frost ferns growing outward + glitter
  {
    const [ox, oy] = cell(DECAL_CELLS.frost), r = rng(67);
    const cx = ox + S / 2, cy = oy + S / 2;
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, d = r() * 40, rad = 55 + r() * 50;
      const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
      const gr = c.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, 'rgba(215,236,255,0.32)'); gr.addColorStop(0.6, 'rgba(195,224,250,0.18)'); gr.addColorStop(1, 'rgba(190,220,250,0)');
      c.fillStyle = gr; c.fillRect(ox, oy, S, S);
    }
    c.strokeStyle = 'rgba(240,250,255,0.85)'; c.lineCap = 'round';
    g.strokeStyle = 'rgb(80,160,255)'; g.lineCap = 'round';
    const arms = 10;
    for (let i = 0; i < arms; i++) {
      const a = r() * Math.PI * 2, l = 35 + r() * 80, seed = 100 + i;
      const sx = cx + (r() - 0.5) * 30, sy = cy + (r() - 0.5) * 30;
      dendrite(c, rng(seed), sx, sy, a, l, 1.5 + r() * 1.8, 2);
      dendrite(g, rng(seed), sx, sy, a, l, 1.5, 2);
    }
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 10 + r() * 100; c.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + r(), 1.5 + r()); }
  }

  // ---- slam cracks: dark crater + jagged radial cracks + rubble; glow = molten crack lines
  {
    const [ox, oy] = cell(DECAL_CELLS.crack), r = rng(79);
    const cx = ox + S / 2, cy = oy + S / 2;
    const gr = c.createRadialGradient(cx, cy, 0, cx, cy, 60);
    gr.addColorStop(0, 'rgba(8,7,6,0.75)'); gr.addColorStop(0.7, 'rgba(14,12,10,0.4)'); gr.addColorStop(1, 'rgba(20,18,15,0)');
    c.fillStyle = gr; c.fillRect(ox, oy, S, S);
    c.strokeStyle = 'rgba(6,5,4,0.95)'; g.strokeStyle = 'rgb(255,120,40)';
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.5, l = 75 + r() * 45, seed = 200 + i;
      crackLine(c, rng(seed), cx, cy, a, l, 6, 2);
      crackLine(g, rng(seed), cx, cy, a, l, 3.5, 2);
    }
    c.fillStyle = 'rgba(20,18,16,0.8)';
    for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = 25 + r() * 70; c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + r() * 3, 0, Math.PI * 2); c.fill(); }
  }

  // ---- poison puddle: green blob, darker rim, bubble rings
  {
    const [ox, oy] = cell(DECAL_CELLS.poison), r = rng(97);
    const cx = ox + S / 2, cy = oy + S / 2;
    c.fillStyle = 'rgba(28,48,8,0.85)'; blob(c, r, cx, cy, 72, 14, 0.42);
    c.fillStyle = 'rgba(52,88,16,0.9)'; blob(c, r, cx, cy, 58, 11, 0.38);
    c.fillStyle = 'rgba(92,134,30,0.8)'; blob(c, r, cx - 10, cy - 10, 24, 5, 0.5);
    g.fillStyle = 'rgb(60,120,20)'; blob(g, rng(97), cx, cy, 58, 11, 0.38);
    c.strokeStyle = 'rgba(120,150,70,0.55)'; c.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = r() * 45, rad = 3 + r() * 7; c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rad, 0, Math.PI * 2); c.stroke(); }
  }

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const glow = new THREE.CanvasTexture(gv);
  glow.colorSpace = THREE.SRGBColorSpace;
  return { map, glow };
}

/** Sprite atlas (straight alpha, white or baked colour). */
export function makeSpriteAtlas() {
  const S = 128, W = S * SPRITE_COLS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = W;
  const c = cv.getContext('2d');
  const cell = (i) => [(i % SPRITE_COLS) * S + S / 2, Math.floor(i / SPRITE_COLS) * S + S / 2];

  // sparkle (4 rays + core)
  {
    const [x, y] = cell(SPRITE_CELLS.sparkle);
    const gr = c.createRadialGradient(x, y, 0, x, y, 20); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(x - 64, y - 64, 128, 128);
    c.fillStyle = '#fff';
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      c.beginPath(); c.moveTo(x - dx * 60, y - dy * 60); c.lineTo(x + dy * 5, y + dx * 5); c.lineTo(x + dx * 60, y + dy * 60); c.lineTo(x - dy * 5, y - dx * 5); c.closePath(); c.fill();
    }
  }
  // stun star: chunky 5-point, gold with orange outline + white highlight
  {
    const [x, y] = cell(SPRITE_CELLS.star);
    const path = (R, r0) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r0 : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); };
    path(54, 24); c.fillStyle = '#5a2a04'; c.fill();
    path(46, 20); c.fillStyle = '#ffc93a'; c.fill();
    c.fillStyle = 'rgba(255,250,210,0.95)'; c.beginPath(); c.ellipse(x - 8, y - 10, 9, 6, -0.5, 0, Math.PI * 2); c.fill();
  }
  // fear glyph: wailing mask (dark violet oval, hollow eyes, open mouth, light rim)
  {
    const [x, y] = cell(SPRITE_CELLS.fear);
    c.fillStyle = '#e6c8ff'; c.beginPath(); c.ellipse(x, y + 2, 40, 54, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3a1060'; c.beginPath(); c.ellipse(x, y + 2, 34, 48, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f4e8ff';
    c.beginPath(); c.ellipse(x - 14, y - 12, 9, 13, 0.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x + 14, y - 12, 9, 13, -0.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x, y + 24, 10, 15, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#120420';
    c.beginPath(); c.ellipse(x - 14, y - 10, 5, 8, 0.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x + 14, y - 10, 5, 8, -0.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x, y + 25, 6, 10, 0, 0, Math.PI * 2); c.fill();
  }
  // glint: thin long cross + small diagonal cross + soft core
  {
    const [x, y] = cell(SPRITE_CELLS.glint);
    const gr = c.createRadialGradient(x, y, 0, x, y, 26); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(x - 64, y - 64, 128, 128);
    c.strokeStyle = '#fff'; c.lineCap = 'round';
    c.lineWidth = 3; c.beginPath(); c.moveTo(x - 62, y); c.lineTo(x + 62, y); c.moveTo(x, y - 62); c.lineTo(x, y + 62); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.moveTo(x - 22, y - 22); c.lineTo(x + 22, y + 22); c.moveTo(x + 22, y - 22); c.lineTo(x - 22, y + 22); c.stroke();
  }
  // ring
  {
    const [x, y] = cell(SPRITE_CELLS.ring);
    c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(x, y, 48, 0, Math.PI * 2); c.stroke();
  }
  // soft dot
  {
    const [x, y] = cell(SPRITE_CELLS.dot);
    const gr = c.createRadialGradient(x, y, 0, x, y, 60); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(x - 64, y - 64, 128, 128);
  }
  // weaken: three violet down-chevrons
  {
    const [x, y] = cell(SPRITE_CELLS.weaken);
    for (let i = 0; i < 3; i++) {
      const yy = y - 30 + i * 24;
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = '#1a0628'; c.lineWidth = 16; c.beginPath(); c.moveTo(x - 30, yy - 10); c.lineTo(x, yy + 12); c.lineTo(x + 30, yy - 10); c.stroke();
      c.strokeStyle = '#c890ff'; c.lineWidth = 8; c.beginPath(); c.moveTo(x - 30, yy - 10); c.lineTo(x, yy + 12); c.lineTo(x + 30, yy - 10); c.stroke();
    }
  }
  // shock glyph: zig-zag bolt
  {
    const [x, y] = cell(SPRITE_CELLS.shock);
    const pts = [[8, -56], [-18, 2], [4, 2], [-10, 56], [22, -10], [0, -10], [14, -56]];
    c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(x + px, y + py) : c.moveTo(x + px, y + py))); c.closePath();
    c.lineWidth = 8; c.strokeStyle = '#3a2a04'; c.stroke(); c.fillStyle = '#fff6b0'; c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.premultiplyAlpha = true;
  return tex;
}
