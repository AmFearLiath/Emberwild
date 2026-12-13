// Procedural texture generators (CanvasTexture). All tileable, deterministic from a seed.
// Used by assets.js (cached, shared) — ground layers, stone, bark, wood, sprites, decals.
import * as THREE from 'three';
import { Rng } from './rng.js';

// ---------------------------------------------------------------------------------------------
// noise primitives

/** Tileable value-noise FBM in [0,1]. size must be divisible by baseFreq * 2^(octaves-1). */
export function fbmTile(size, baseFreq, octaves, seed, gain = 0.5) {
  const out = new Float32Array(size * size);
  const rng = new Rng('fbm:' + seed);
  let amp = 1, freq = baseFreq, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const lat = new Float32Array(freq * freq);
    for (let i = 0; i < lat.length; i++) lat[i] = rng.next();
    const scale = freq / size;
    for (let y = 0; y < size; y++) {
      const fy = y * scale, y0 = Math.floor(fy), ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % freq) * freq, r1 = ((y0 + 1) % freq) * freq;
      for (let x = 0; x < size; x++) {
        const fx = x * scale, x0 = Math.floor(fx), tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const c0 = x0 % freq, c1 = (x0 + 1) % freq;
        const a = lat[r0 + c0], b = lat[r0 + c1], c = lat[r1 + c0], d = lat[r1 + c1];
        out[y * size + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy);
      }
    }
    norm += amp; amp *= gain; freq *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

/** Tileable Worley noise: returns {f1, f2, id} (distances in cell units). */
export function worleyTile(size, cells, seed, jitter = 0.85) {
  const rng = new Rng('worley:' + seed);
  const px = new Float32Array(cells * cells), pz = new Float32Array(cells * cells), ids = new Float32Array(cells * cells);
  for (let i = 0; i < cells * cells; i++) { px[i] = 0.5 + (rng.next() - 0.5) * jitter; pz[i] = 0.5 + (rng.next() - 0.5) * jitter; ids[i] = rng.next(); }
  const f1 = new Float32Array(size * size), f2 = new Float32Array(size * size), id = new Float32Array(size * size);
  const s = cells / size;
  for (let y = 0; y < size; y++) {
    const gy = y * s, cy = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const gx = x * s, cx = Math.floor(gx);
      let d1 = 9, d2 = 9, bid = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = cx + ox, ny = cy + oy;
          const wx = ((nx % cells) + cells) % cells, wy = ((ny % cells) + cells) % cells;
          const k = wy * cells + wx;
          const dx = nx + px[k] - gx, dy = ny + pz[k] - gy;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) { d2 = d1; d1 = d; bid = ids[k]; } else if (d < d2) d2 = d;
        }
      }
      const i = y * size + x;
      f1[i] = d1; f2[i] = d2; id[i] = bid;
    }
  }
  return { f1, f2, id };
}

/** Height field (0..1) → tangent-space normal map RGBA bytes (wrapping). */
export function heightToNormal(h, size, strength = 2) {
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    const yu = ((y - 1 + size) % size) * size, yd = ((y + 1) % size) * size, yc = y * size;
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size, xr = (x + 1) % size;
      const dx = (h[yc + xr] - h[yc + xl]) * strength;
      const dy = (h[yd + x] - h[yu + x]) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const i = (yc + x) * 4;
      out[i] = (-dx / len * 0.5 + 0.5) * 255;
      out[i + 1] = (dy / len * 0.5 + 0.5) * 255;
      out[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      out[i + 3] = 255;
    }
  }
  return out;
}

function toTexture(size, rgba, { srgb = true, repeat = true, anisotropy = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  img.data.set(rgba);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
function mixRGB(out, i, a, b, t) {
  out[i] = (a[0] + (b[0] - a[0]) * t) * 255;
  out[i + 1] = (a[1] + (b[1] - a[1]) * t) * 255;
  out[i + 2] = (a[2] + (b[2] - a[2]) * t) * 255;
  out[i + 3] = 255;
}

// ---------------------------------------------------------------------------------------------
// ground layers (albedo, 512px, meant to tile every ~4 m)

function whiteNoise(size, seed) {
  const r = new Rng('wn:' + seed), out = new Float32Array(size * size);
  for (let i = 0; i < out.length; i++) out[i] = r.next();
  return out;
}

/** Scatter of small stones: per-pixel stone mask + dome height. */
function pebbleField(size, cells, seed, density, minR = 0.12, maxR = 0.32) {
  const w = worleyTile(size, cells, seed, 0.9);
  const mask = new Float32Array(size * size), dome = new Float32Array(size * size), tone = new Float32Array(size * size);
  for (let i = 0; i < mask.length; i++) {
    if (w.id[i] > density) continue;
    const r = minR + (w.id[i] / density) * (maxR - minR);
    const d = w.f1[i] / r;
    if (d < 1) { mask[i] = clamp01((1 - d) * 4); dome[i] = Math.sqrt(1 - d * d); tone[i] = w.id[i] / density; }
  }
  return { mask, dome, tone };
}

/** Dusty grey ash soil: grit, pebbles, faint dried cracks. Returns {map, height}. */
export function groundAsh(size = 512) {
  const base = fbmTile(size, 4, 4, 'ash', 0.5);
  const fine = fbmTile(size, 32, 3, 'ashfine', 0.6);
  const grit = whiteNoise(size, 'ash');
  const cr = worleyTile(size, 9, 'ashcrack', 1);
  const crackMask = fbmTile(size, 4, 3, 'ashcrackmask', 0.5);
  const peb = pebbleField(size, 26, 'ashpeb', 0.2, 0.14, 0.34);
  const rgba = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  for (let i = 0; i < base.length; i++) {
    let v = 0.33 + (base[i] - 0.5) * 0.09 + (fine[i] - 0.5) * 0.1 + (grit[i] - 0.5) * 0.07;
    const crack = (1 - clamp01((cr.f2[i] - cr.f1[i]) / 0.035)) * clamp01((crackMask[i] - 0.48) * 5);
    v *= 1 - crack * 0.45;
    let h = base[i] * 0.3 + fine[i] * 0.25 - crack * 0.5;
    if (peb.mask[i] > 0) {
      const pv = 0.2 + peb.tone[i] * 0.16 + peb.dome[i] * 0.06;
      v = v * (1 - peb.mask[i]) + pv * peb.mask[i];
      h += peb.dome[i] * peb.mask[i] * 0.3;
    }
    const k = i * 4;
    rgba[k] = v * 1.02 * 255; rgba[k + 1] = v * 1.0 * 255; rgba[k + 2] = v * 0.96 * 255; rgba[k + 3] = 255;
    height[i] = h;
  }
  return { map: toTexture(size, rgba), height };
}

/** Wrap-around stroke drawing helper for tileable canvas textures. */
function strokeWrapped(g, size, x1, y1, x2, y2) {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
    const minx = Math.min(x1, x2) + ox, maxx = Math.max(x1, x2) + ox, miny = Math.min(y1, y2) + oy, maxy = Math.max(y1, y2) + oy;
    if (maxx < -4 || minx > size + 4 || maxy < -4 || miny > size + 4) continue;
    g.beginPath(); g.moveTo(x1 + ox, y1 + oy); g.lineTo(x2 + ox, y2 + oy); g.stroke();
  }
}

/** Dead grass: dry strands drawn over dark earth. */
export function groundGrass(size = 512) {
  const base = fbmTile(size, 4, 5, 'grassbase', 0.55);
  const grit = whiteNoise(size, 'grass');
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < base.length; i++) {
    const v = 0.15 + (base[i] - 0.5) * 0.06 + (grit[i] - 0.5) * 0.04;
    rgba[i * 4] = v * 1.05 * 255; rgba[i * 4 + 1] = v * 1.0 * 255; rgba[i * 4 + 2] = v * 0.8 * 255; rgba[i * 4 + 3] = 255;
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size); img.data.set(rgba); g.putImageData(img, 0, 0);
  const rng = new Rng('grassStrands');
  const pal = [[140, 128, 90], [112, 108, 76], [84, 82, 60], [160, 148, 112], [70, 66, 48], [124, 112, 78]];
  g.lineCap = 'round';
  const patch = fbmTile(64, 4, 3, 'grasspatch', 0.5);
  for (let n = 0; n < 5200; n++) {
    const x = rng.next() * size, y = rng.next() * size;
    const pd = patch[(Math.floor(y / size * 64) % 64) * 64 + (Math.floor(x / size * 64) % 64)];
    if (rng.next() > 0.35 + pd * 0.9) continue;
    const a = rng.range(0, Math.PI * 2), len = rng.range(5, 18);
    const col = pal[Math.floor(rng.next() * pal.length)];
    const sh = rng.range(0.75, 1.1);
    g.strokeStyle = `rgba(${col[0] * sh | 0},${col[1] * sh | 0},${col[2] * sh | 0},${rng.range(0.55, 0.95)})`;
    g.lineWidth = rng.range(0.8, 1.9);
    strokeWrapped(g, size, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

/** Dichter Grasteppich von oben in Graustufen (die Farbe gibt die Wiese vor, world/meadow.js): Horste mit Halmen, dunkel in den Lücken. */
export function meadowGround(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(58,58,58)'; g.fillRect(0, 0, size, size);
  const rng = new Rng('meadowGround');
  const lay = fbmTile(64, 4, 3, 'meadowlay', 0.5);
  g.lineCap = 'round';
  for (let pass = 0; pass < 4; pass++) for (let n = 0; n < 3200; n++) {
    const x = rng.next() * size, y = rng.next() * size;
    const l = lay[(Math.floor(y / size * 64) % 64) * 64 + (Math.floor(x / size * 64) % 64)];
    // Nachbarn liegen ähnlich: Wirbel statt Filz
    const a = l * 14 + rng.range(-0.7, 0.7), len = rng.range(9, 24), bend = rng.range(-0.5, 0.5);
    const v = Math.round(60 + pass * 34 + rng.range(-16, 34) + (l - 0.5) * 50);
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = rng.range(1, 2.3);
    const mx = x + Math.cos(a) * len * 0.5, my = y + Math.sin(a) * len * 0.5;
    strokeWrapped(g, size, x, y, mx, my);
    strokeWrapped(g, size, mx, my, mx + Math.cos(a + bend) * len * 0.5, my + Math.sin(a + bend) * len * 0.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

/** Packed brown-grey earth with stones and ruts. */
export function groundDirt(size = 512) {
  const base = fbmTile(size, 4, 5, 'dirt', 0.55);
  const fine = fbmTile(size, 32, 3, 'dirtfine', 0.6);
  const grit = whiteNoise(size, 'dirt');
  const peb = pebbleField(size, 22, 'dirtpeb', 0.28);
  const peb2 = pebbleField(size, 48, 'dirtpeb2', 0.3, 0.1, 0.25);
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < base.length; i++) {
    let v = 0.25 + (base[i] - 0.5) * 0.1 + (fine[i] - 0.5) * 0.08 + (grit[i] - 0.5) * 0.06;
    let r = v * 1.06, gg = v * 1.0, b = v * 0.9;
    for (const p of [peb, peb2]) if (p.mask[i] > 0) {
      const pv = 0.18 + p.tone[i] * 0.15 + p.dome[i] * 0.06;
      r = r * (1 - p.mask[i]) + pv * 1.02 * p.mask[i]; gg = gg * (1 - p.mask[i]) + pv * p.mask[i]; b = b * (1 - p.mask[i]) + pv * 0.95 * p.mask[i];
    }
    rgba[i * 4] = r * 255; rgba[i * 4 + 1] = gg * 255; rgba[i * 4 + 2] = b * 255; rgba[i * 4 + 3] = 255;
  }
  return toTexture(size, rgba);
}

/** Old road: rounded worn stones set in packed dirt, some missing. Returns {map, height}. */
export function groundRoad(size = 512) {
  const w = worleyTile(size, 15, 'cobble', 0.7);
  const n = fbmTile(size, 8, 5, 'roadn', 0.55);
  const miss = fbmTile(size, 4, 3, 'roadmiss', 0.5);
  const grit = whiteNoise(size, 'road');
  const rgba = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  for (let i = 0; i < n.length; i++) {
    const edge = w.f2[i] - w.f1[i];
    const gone = w.id[i] < 0.12 || (miss[i] > 0.62 && w.id[i] < 0.5);
    const stone = gone ? 0 : clamp01((edge - 0.06 + (n[i] - 0.5) * 0.06) * 7);
    const domeH = Math.sqrt(clamp01(edge * 2.2));
    const dv = 0.2 + (n[i] - 0.5) * 0.06 + (grit[i] - 0.5) * 0.06;
    const sv = (0.27 + w.id[i] * 0.12 + (n[i] - 0.5) * 0.08) * (0.88 + domeH * 0.16) + (grit[i] - 0.5) * 0.03;
    const r = dv * 1.1 * (1 - stone) + sv * 1.0 * stone;
    const g = dv * 1.0 * (1 - stone) + sv * 0.99 * stone;
    const b = dv * 0.85 * (1 - stone) + sv * 0.96 * stone;
    rgba[i * 4] = r * 255; rgba[i * 4 + 1] = g * 255; rgba[i * 4 + 2] = b * 255; rgba[i * 4 + 3] = 255;
    height[i] = stone * (0.35 + domeH * 0.65) + n[i] * 0.1;
  }
  return { map: toTexture(size, rgba), height };
}

/** Generic ground detail normal map (soft lumps). */
export function detailNormal(size = 512) {
  const h = fbmTile(size, 8, 6, 'detailn', 0.55);
  return toTexture(size, heightToNormal(h, size, 3.5), { srgb: false });
}

export function normalFromHeight(height, size, strength) {
  return toTexture(size, heightToNormal(height, size, strength), { srgb: false });
}

// ---------------------------------------------------------------------------------------------
// materials for props

/** Weathered ashlar stone blocks (irregular widths, worn edges): {map, normalMap}. */
export function stoneBlocks(size = 512) {
  const rgba = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  const n = fbmTile(size, 8, 5, 'stone', 0.55);
  const big = fbmTile(size, 4, 3, 'stoneBig', 0.5);
  const rows = 6;
  const rng = new Rng('ashlar');
  // per row: random block boundaries (in 0..1, wrapping)
  const rowCuts = [], rowTone = [];
  for (let r = 0; r < rows; r++) {
    const cuts = [0]; let x = 0;
    while (x < 1) { x += rng.range(0.22, 0.42); if (x < 0.94) cuts.push(x); }
    rowCuts.push(cuts);
    const tones = []; for (let k = 0; k < cuts.length; k++) tones.push(0.82 + rng.next() * 0.3);
    rowTone.push(tones);
  }
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * rows, row = Math.floor(fy), ty = fy - row;
    const cuts = rowCuts[row], tones = rowTone[row];
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let k = cuts.length - 1;
      for (let c = 1; c < cuts.length; c++) if (u < cuts[c]) { k = c - 1; break; }
      const c0 = cuts[k], c1 = k + 1 < cuts.length ? cuts[k + 1] : 1;
      const ex = Math.min(u - c0, c1 - u) * size / 512 * 18, ey = Math.min(ty, 1 - ty) * 3.2;
      const i = y * size + x;
      const wobble = (n[i] - 0.5) * 0.9;
      const e = clamp01(Math.min(ex, ey) * 5 - 0.12 + wobble * 0.5);
      const tone = tones[k] * (0.78 + n[i] * 0.3) * (0.85 + big[i] * 0.3);
      const g = 0.43 * tone;
      mixRGB(rgba, i * 4, [0.17, 0.165, 0.16], [g * 1.0, g * 0.99, g * 0.96], e);
      height[i] = e * 0.7 + n[i] * 0.3;
    }
  }
  return { map: toTexture(size, rgba), normalMap: normalFromHeight(height, size, 3) };
}

/** Rough natural rock / cliff: {map, normalMap}. */
export function rock(size = 512) {
  const n = fbmTile(size, 4, 7, 'rock', 0.58);
  const w = worleyTile(size, 6, 'rockw', 1);
  const rgba = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  for (let i = 0; i < n.length; i++) {
    const crack = clamp01((w.f2[i] - w.f1[i]) * 6);
    const t = n[i] * 0.75 + crack * 0.25;
    mixRGB(rgba, i * 4, [0.19, 0.19, 0.195], [0.52, 0.51, 0.5], t);
    height[i] = n[i] * 0.7 + crack * 0.3;
  }
  return { map: toTexture(size, rgba), normalMap: normalFromHeight(height, size, 5) };
}

/** Bark: vertical fibres. */
export function bark(size = 256) {
  const rgba = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  const n = fbmTile(size, 4, 5, 'bark', 0.55);
  const f = fbmTile(size, 32, 3, 'barkf', 0.5);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const fib = 0.5 + 0.5 * Math.sin((x / size) * Math.PI * 2 * 14 + n[i] * 9 + f[((y >> 3) * size + x) % (size * size)] * 2);
      const t = clamp01(fib * 0.6 + n[i] * 0.4);
      mixRGB(rgba, i * 4, [0.09, 0.08, 0.075], [0.38, 0.35, 0.32], t);
      height[i] = t;
    }
  }
  return { map: toTexture(size, rgba), normalMap: normalFromHeight(height, size, 3) };
}

/** Old planks. */
export function wood(size = 256) {
  const rgba = new Uint8ClampedArray(size * size * 4);
  const n = fbmTile(size, 4, 5, 'wood', 0.5);
  const planks = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const fx = (x / size) * planks, p = Math.floor(fx), tx = fx - p;
      const gap = tx < 0.04 || tx > 0.96 ? 0.25 : 1;
      const grain = 0.5 + 0.5 * Math.sin(y / size * 80 + n[i] * 12 + p * 3);
      const t = clamp01(grain * 0.35 + n[i] * 0.65) * gap;
      mixRGB(rgba, i * 4, [0.1, 0.08, 0.06], [0.46, 0.37, 0.27], t);
    }
  }
  return toTexture(size, rgba);
}

// ---------------------------------------------------------------------------------------------
// sprites & decals (non-tiling, alpha)

function canvasTex(size, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Soft radial dot (particles, glows). */
export function softDot(size = 64) {
  return canvasTex(size, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.8)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  });
}

/** Splat decal (blood, ichor) — white, tinted in shader. */
export function splat(size = 128, seed = 'splat') {
  const rng = new Rng(seed);
  return canvasTex(size, (g, s) => {
    g.fillStyle = '#fff';
    const c = s / 2;
    g.beginPath(); g.arc(c, c, s * 0.2, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 18; i++) {
      const a = rng.range(0, Math.PI * 2), d = rng.range(s * 0.08, s * 0.42), r = rng.range(s * 0.015, s * 0.08) * (1 - d / s);
      g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, r, 0, Math.PI * 2); g.fill();
    }
  }, false);
}

/** Scorch mark: dark radial with ragged edge. */
export function scorch(size = 128) {
  const n = fbmTile(size, 8, 4, 'scorch', 0.55);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x / size - 0.5, dy = y / size - 0.5, d = Math.sqrt(dx * dx + dy * dy) * 2;
    const a = clamp01((1 - d) * 1.6 + (n[y * size + x] - 0.5) * 1.4);
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true;
  return t;
}

/** Ground crack decal. */
export function crack(size = 128, seed = 'crack') {
  const rng = new Rng(seed);
  return canvasTex(size, (g, s) => {
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    const branch = (x, y, a, len, w, depth) => {
      if (depth > 4 || len < 3) return;
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      branch(nx, ny, a + rng.range(-0.5, 0.5), len * 0.75, w * 0.7, depth + 1);
      if (rng.chance(0.5)) branch(nx, ny, a + rng.sign() * rng.range(0.5, 1.1), len * 0.55, w * 0.6, depth + 1);
    };
    for (let i = 0; i < 6; i++) branch(s / 2, s / 2, (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3), s * 0.16, 3, 0);
  }, false);
}

/** Ash flake sprite (irregular soft blob). */
export function flake(size = 32) {
  return canvasTex(size, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(s / 2, s / 2, s * 0.5, s * 0.32, 0.6, 0, Math.PI * 2); g.fill();
  });
}

/** Tileable noise as a single-channel (grey) texture, linear. */
export function noiseTexture(size = 256, freq = 4, oct = 5, seed = 'noise') {
  const n = fbmTile(size, freq, oct, seed, 0.55);
  const rgba = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < n.length; i++) { const v = n[i] * 255; rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
  return toTexture(size, rgba, { srgb: false });
}
