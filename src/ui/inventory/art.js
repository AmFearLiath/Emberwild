// Procedural art for the inventory / character / stash screens (original look, same family as the HUD frame art in
// src/ui/hud/frame.js): wrought-iron 9-slice frames with ember-lit corner bosses, dark tooled leather, engraved grid
// wells, the title plaque, slot frames and small glyphs (coin, scrap, dust, embers). Everything is drawn once on 2D
// canvases at 2× and cached as data URLs used from CSS (border-image / background-image).

const TAU = Math.PI * 2;
const cache = new Map();

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
export function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}
export function rad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export function grain(ctx, x, y, w, h, n, seed = 7, alpha = 0.07) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = r();
    ctx.fillStyle = v > 0.55 ? `rgba(255,235,210,${alpha * r()})` : `rgba(0,0,0,${alpha * 2.4 * r()})`;
    ctx.fillRect(x + r() * w, y + r() * h, 0.7 + r() * 1.8, 0.7 + r() * 1.4);
  }
}
export function rivet(ctx, x, y, r = 4) {
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.beginPath(); ctx.arc(x + 0.8, y + 1.2, r + 1, 0, TAU); ctx.fill();
  ctx.fillStyle = rad(ctx, x - r * 0.35, y - r * 0.4, 0.2, r * 1.25, [[0, '#d8ccb8'], [0.4, '#7a6f62'], [1, '#1b1815']]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
export function gem(ctx, x, y, r, hot = '#ffd29a', mid = '#ff7a1a', deep = '#3a0a02') {
  ctx.save();
  ctx.shadowColor = 'rgba(255,120,30,0.85)';
  ctx.shadowBlur = r * 2.4;
  ctx.fillStyle = rad(ctx, x - r * 0.3, y - r * 0.35, 0, r * 1.2, [[0, hot], [0.45, mid], [1, deep]]);
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,14,6,0.9)'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.8, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.8, y); ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,245,220,0.8)';
  ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.35, r * 0.18, 0, TAU); ctx.fill();
}
/** Bronze filigree curl from (x, y) along direction (dx, dy) — one scroll with a thorn. */
function curl(ctx, x, y, dx, dy, len, side = 1) {
  const nx = -dy * side, ny = dx * side;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + dx * len * 0.35 + nx * len * 0.22, y + dy * len * 0.35 + ny * len * 0.22,
    x + dx * len * 0.7 + nx * len * 0.18, y + dy * len * 0.7 + ny * len * 0.18, x + dx * len, y + dy * len);
  ctx.stroke();
  // scroll end
  const ex = x + dx * len, ey = y + dy * len;
  ctx.beginPath();
  ctx.arc(ex - nx * len * 0.08, ey - ny * len * 0.08, len * 0.08, 0, TAU * 0.8);
  ctx.stroke();
  // thorn
  ctx.beginPath();
  ctx.moveTo(x + dx * len * 0.45 + nx * len * 0.2, y + dy * len * 0.45 + ny * len * 0.2);
  ctx.lineTo(x + dx * len * 0.55 + nx * len * 0.36, y + dy * len * 0.55 + ny * len * 0.36);
  ctx.stroke();
}

function once(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// ------------------------------------------------------------------------------------------------ panel frame
/**
 * 9-slice wrought-iron panel frame (2×): canvas 224², slice 56 (shown at 28 px). Iron band with hammered grain, a
 * bronze inlay with a faint ember glow, rivets along the edges and ornate corner bosses with ember gems.
 */
export function frameURL() {
  return once('frame', () => {
    const S = 224, B = 56;
    const [c, x] = canvas(S, S);
    // outer iron band (rounded rect ring)
    const band = (inset, r) => { x.beginPath(); x.roundRect(inset, inset, S - inset * 2, S - inset * 2, r); };
    x.save();
    band(2, 10); band(40, 4);
    x.fillStyle = lin(x, 0, 0, 0, S, [[0, '#3a3c40'], [0.5, '#232528'], [1, '#141517']]);
    x.fill('evenodd');
    x.restore();
    // hammered grain on the band only
    x.save();
    band(2, 10); band(40, 4); x.clip('evenodd');
    grain(x, 0, 0, S, S, 2600, 11, 0.09);
    // dents
    const r = rng(5);
    for (let i = 0; i < 70; i++) {
      const px = r() * S, py = r() * S, rr = 2 + r() * 4;
      x.fillStyle = rad(x, px - rr * 0.3, py - rr * 0.3, 0, rr, [[0, 'rgba(255,230,200,0.06)'], [1, 'rgba(0,0,0,0.12)']]);
      x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
    }
    x.restore();
    // bevels
    x.lineWidth = 2;
    x.strokeStyle = 'rgba(255,232,200,0.22)'; band(3, 9); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 3; band(1, 11); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.85)'; x.lineWidth = 2; band(40, 4); x.stroke();
    // bronze inlay with ember glow
    x.save();
    x.shadowColor = 'rgba(255,120,40,0.55)'; x.shadowBlur = 6;
    x.strokeStyle = lin(x, 0, 0, S, S, [[0, '#d8a060'], [0.5, '#8a5a2c'], [1, '#c48a4c']]);
    x.lineWidth = 2.4; band(30, 6); x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 1; band(33, 5); x.stroke();
    // inner lip shadow into the content
    x.save();
    band(40, 4); band(56, 0); x.clip('evenodd');
    for (let i = 0; i < 4; i++) {
      x.strokeStyle = `rgba(0,0,0,${0.5 - i * 0.11})`; x.lineWidth = 3;
      band(42 + i * 3, 3); x.stroke();
    }
    x.restore();
    // rivets in the middle of each edge (repeated by border-image-repeat: round)
    for (const [px, py] of [[S / 2, 16], [S / 2, S - 16], [16, S / 2], [S - 16, S / 2]]) rivet(x, px, py, 4.2);
    // corner bosses
    for (const [cx, cy, sx, sy] of [[B / 2 + 2, B / 2 + 2, 1, 1], [S - B / 2 - 2, B / 2 + 2, -1, 1], [B / 2 + 2, S - B / 2 - 2, 1, -1], [S - B / 2 - 2, S - B / 2 - 2, -1, -1]]) {
      x.save();
      // filigree curls along both edges
      x.strokeStyle = '#b07a40'; x.lineWidth = 2.2; x.lineCap = 'round';
      x.shadowColor = 'rgba(255,130,40,0.5)'; x.shadowBlur = 4;
      curl(x, cx + sx * 14, cy - sy * 8, sx, 0, 40, sy * sx > 0 ? -1 : 1);
      curl(x, cx - sx * 8, cy + sy * 14, 0, sy, 40, sy * sx > 0 ? 1 : -1);
      x.restore();
      // iron boss: a spiked quatrefoil plate
      x.save();
      x.translate(cx, cy);
      x.fillStyle = 'rgba(0,0,0,0.7)';
      x.beginPath(); x.arc(1.5, 2.5, 20, 0, TAU); x.fill();
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.PI / 8;
        const rr = i % 2 ? 15 : 21;
        x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      x.closePath();
      x.fillStyle = rad(x, -6, -7, 1, 24, [[0, '#6d6a66'], [0.5, '#34353a'], [1, '#121315']]);
      x.fill();
      x.strokeStyle = 'rgba(255,225,190,0.25)'; x.lineWidth = 1.2; x.stroke();
      x.strokeStyle = '#a8743e'; x.lineWidth = 1.6;
      x.beginPath(); x.arc(0, 0, 11.5, 0, TAU); x.stroke();
      gem(x, 0, 0, 7.5);
      x.restore();
    }
    return c.toDataURL();
  });
}

// ----------------------------------------------------------------------------------------- crown bar frame
/**
 * 9-slice wrought-iron horizontal bar frame (2×): canvas 320 × 104, slice 26 (top/bottom) / 60 (left/right).
 * Slim wrought-iron horizontal rim with hammered grain, bronze inlay with ember glow, edge rivets,
 * and 4 ornate corner bosses with glowing amber gems and bronze filigree curls.
 */
export function crownBarFrameURL() {
  return once('crownbarframe', () => {
    const W = 320, H = 104;
    const [c, x] = canvas(W, H);
    // Outer iron band (rounded rect ring)
    const band = (insetX, insetY, r) => {
      x.beginPath();
      x.roundRect(insetX, insetY, W - insetX * 2, H - insetY * 2, r);
    };

    // Outer wrought-iron body
    x.save();
    band(2, 2, 8);
    band(34, 18, 4);
    x.fillStyle = lin(x, 0, 0, 0, H, [[0, '#3e4045'], [0.25, '#25272a'], [0.75, '#191b1d'], [1, '#111214']]);
    x.fill('evenodd');
    x.restore();

    // Hammered grain on the band only
    x.save();
    band(2, 2, 8);
    band(34, 18, 4);
    x.clip('evenodd');
    grain(x, 0, 0, W, H, 2200, 19, 0.09);
    // Hammered dents
    const r = rng(7);
    for (let i = 0; i < 45; i++) {
      const px = r() * W, py = r() * H, rr = 2 + r() * 3.5;
      x.fillStyle = rad(x, px - rr * 0.3, py - rr * 0.3, 0, rr, [[0, 'rgba(255,230,200,0.06)'], [1, 'rgba(0,0,0,0.14)']]);
      x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
    }
    x.restore();

    // Outer & inner bevels
    x.lineWidth = 1.8;
    x.strokeStyle = 'rgba(255,232,200,0.25)'; band(3, 3, 7); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.95)'; x.lineWidth = 2.5; band(1, 1, 9); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 2; band(34, 18, 4); x.stroke();

    // Bronze inlay track with ember glow
    x.save();
    x.shadowColor = 'rgba(255,120,40,0.65)';
    x.shadowBlur = 6;
    x.strokeStyle = lin(x, 0, 0, W, H, [[0, '#d8a060'], [0.5, '#8a5a2c'], [1, '#c48a4c']]);
    x.lineWidth = 2.2;
    band(22, 11, 6);
    x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(0,0,0,0.65)'; x.lineWidth = 1; band(24, 12, 5); x.stroke();

    // Rivets along the top & bottom edges (middle slice: repeated by border-image-repeat: round)
    for (const px of [W * 0.38, W * 0.5, W * 0.62]) {
      rivet(x, px, 9, 3.4);
      rivet(x, px, H - 9, 3.4);
    }

    // 4 Corner bosses with faceted glowing amber gems
    const BX = 32, BY = 22;
    for (const [cx, cy] of [
      [BX, BY],
      [W - BX, BY],
      [BX, H - BY],
      [W - BX, H - BY],
    ]) {
      // Iron boss: spiked octagonal plate
      x.save();
      x.translate(cx, cy);
      x.fillStyle = 'rgba(0,0,0,0.75)';
      x.beginPath(); x.arc(1.2, 1.8, 16, 0, TAU); x.fill();
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.PI / 8;
        const rr = i % 2 ? 11 : 16;
        x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      x.closePath();
      x.fillStyle = rad(x, -4, -5, 1, 18, [[0, '#6d6a66'], [0.5, '#34353a'], [1, '#121315']]);
      x.fill();
      x.strokeStyle = 'rgba(255,225,190,0.25)'; x.lineWidth = 1.2; x.stroke();
      x.strokeStyle = '#a8743e'; x.lineWidth = 1.6;
      x.beginPath(); x.arc(0, 0, 8.5, 0, TAU); x.stroke();
      gem(x, 0, 0, 5.5, '#ffe2b0', '#ff8420', '#420d02');
      x.restore();
    }

    // End clasps at mid-height (outer tips)
    for (const [ex] of [[12, -1], [W - 12, 1]]) {
      x.save();
      x.translate(ex, H / 2);
      gem(x, 0, 0, 4.5, '#ffe2b0', '#ff8420', '#420d02');
      x.restore();
    }

    return c.toDataURL();
  });
}

// --------------------------------------------------------------------------------------------- leather tile
/** Dark tooled leather (256², tiles seamlessly enough under the vignette). */
export function leatherURL() {
  return once('leather', () => {
    const S = 256;
    const [c, x] = canvas(S, S);
    x.fillStyle = '#17120f';
    x.fillRect(0, 0, S, S);
    const r = rng(23);
    // mottled patches (wrapping)
    for (let i = 0; i < 160; i++) {
      const px = r() * S, py = r() * S, rr = 10 + r() * 38;
      const dark = r() > 0.5;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        x.fillStyle = rad(x, px + ox, py + oy, 0, rr, [[0, dark ? 'rgba(0,0,0,0.16)' : 'rgba(120,80,50,0.07)'], [1, 'rgba(0,0,0,0)']]);
        x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2);
      }
    }
    // pores + creases
    grain(x, 0, 0, S, S, 5200, 31, 0.08);
    x.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const px = r() * S, py = r() * S, len = 10 + r() * 34, a = r() * TAU;
      x.strokeStyle = `rgba(0,0,0,${0.18 + r() * 0.18})`; x.lineWidth = 0.8 + r();
      x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo(px + Math.cos(a + 0.6) * len * 0.5, py + Math.sin(a + 0.6) * len * 0.5, px + Math.cos(a) * len, py + Math.sin(a) * len);
      x.stroke();
      x.strokeStyle = 'rgba(190,140,100,0.05)'; x.lineWidth = 0.7;
      x.beginPath(); x.moveTo(px + 1, py + 1);
      x.quadraticCurveTo(px + 1 + Math.cos(a + 0.6) * len * 0.5, py + 1 + Math.sin(a + 0.6) * len * 0.5, px + 1 + Math.cos(a) * len, py + 1 + Math.sin(a) * len);
      x.stroke();
    }
    return c.toDataURL();
  });
}

// ---------------------------------------------------------------------------------------------- title plaque
/** Horizontal iron plaque with pointed ends and bronze trim (9-slice horizontally: slice 64 at 2×). */
export function plaqueURL() {
  return once('plaque', () => {
    const W = 360, H = 76;
    const [c, x] = canvas(W, H);
    const path = (i) => {
      x.beginPath();
      x.moveTo(6 + i, H / 2);
      x.lineTo(40 + i, 8 + i); x.lineTo(W - 40 - i, 8 + i); x.lineTo(W - 6 - i, H / 2);
      x.lineTo(W - 40 - i, H - 8 - i); x.lineTo(40 + i, H - 8 - i); x.closePath();
    };
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 8; x.shadowOffsetY = 3;
    path(0);
    x.fillStyle = lin(x, 0, 8, 0, H - 8, [[0, '#3c3d42'], [0.45, '#25262a'], [1, '#121315']]);
    x.fill();
    x.restore();
    x.save(); path(0); x.clip(); grain(x, 0, 0, W, H, 1400, 3, 0.09); x.restore();
    x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 2; path(0); x.stroke();
    x.save();
    x.shadowColor = 'rgba(255,120,40,0.6)'; x.shadowBlur = 5;
    x.strokeStyle = lin(x, 0, 0, W, 0, [[0, '#7a4e26'], [0.5, '#d9a064'], [1, '#7a4e26']]);
    x.lineWidth = 2; path(5); x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(255,230,200,0.14)'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(44, 11); x.lineTo(W - 44, 11); x.stroke();
    // end gems
    gem(x, 24, H / 2, 6.5);
    gem(x, W - 24, H / 2, 6.5);
    return c.toDataURL();
  });
}

/** Ornamental flourish (ember-gold scroll) used beside headings: 220 × 28 at 2×, points right. */
export function flourishURL() {
  return once('flourish', () => {
    const W = 220, H = 28;
    const [c, x] = canvas(W, H);
    x.strokeStyle = '#b57a3e'; x.lineWidth = 2; x.lineCap = 'round';
    x.shadowColor = 'rgba(255,120,40,0.55)'; x.shadowBlur = 4;
    x.beginPath(); x.moveTo(6, H / 2); x.lineTo(W - 40, H / 2); x.stroke();
    x.beginPath(); x.moveTo(W - 40, H / 2);
    x.bezierCurveTo(W - 26, H / 2 - 12, W - 10, H / 2 - 8, W - 14, H / 2); x.stroke();
    x.beginPath(); x.moveTo(W - 40, H / 2);
    x.bezierCurveTo(W - 26, H / 2 + 12, W - 10, H / 2 + 8, W - 14, H / 2); x.stroke();
    for (const px of [W * 0.3, W * 0.55]) {
      x.beginPath(); x.moveTo(px, H / 2); x.quadraticCurveTo(px + 8, H / 2 - 9, px + 16, H / 2 - 4); x.stroke();
      x.beginPath(); x.moveTo(px, H / 2); x.quadraticCurveTo(px + 8, H / 2 + 9, px + 16, H / 2 + 4); x.stroke();
    }
    x.shadowBlur = 0;
    gem(x, W - 52, H / 2, 4.5);
    return c.toDataURL();
  });
}

// ----------------------------------------------------------------------------------------------- grid wells
/** Engraved socket wells for a cols × rows grid at `cell` design px (drawn at 2×). */
export function gridURL(cols, rows, cell) {
  return once(`grid:${cols}x${rows}@${cell}`, () => {
    const k = 2, C = cell * k;
    const [c, x] = canvas(cols * C, rows * C);
    x.fillStyle = '#070606';
    x.fillRect(0, 0, c.width, c.height);
    const r = rng(cols * 31 + rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const px = i * C, py = j * C;
      x.fillStyle = rad(x, px + C * 0.5, py + C * 0.45, C * 0.08, C * 0.75, [[0, '#1c1712'], [0.7, '#120f0c'], [1, '#0a0807']]);
      x.fillRect(px + 2, py + 2, C - 4, C - 4);
      grain(x, px + 2, py + 2, C - 4, C - 4, 40, (r() * 1e6) | 0, 0.06);
      // inner shadow (top/left) and catch light (bottom/right)
      x.fillStyle = lin(x, px, py, px, py + 10, [[0, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0)']]);
      x.fillRect(px + 2, py + 2, C - 4, 10);
      x.fillStyle = lin(x, px, py, px + 10, py, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]);
      x.fillRect(px + 2, py + 2, 10, C - 4);
      x.strokeStyle = 'rgba(255,220,170,0.07)'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(px + 3, py + C - 2.5); x.lineTo(px + C - 2.5, py + C - 2.5); x.lineTo(px + C - 2.5, py + 3); x.stroke();
    }
    // engraved separators + bronze studs at intersections
    x.strokeStyle = 'rgba(110,90,70,0.22)'; x.lineWidth = 1;
    for (let i = 1; i < cols; i++) { x.beginPath(); x.moveTo(i * C + 0.5, 0); x.lineTo(i * C + 0.5, c.height); x.stroke(); }
    for (let j = 1; j < rows; j++) { x.beginPath(); x.moveTo(0, j * C + 0.5); x.lineTo(c.width, j * C + 0.5); x.stroke(); }
    for (let j = 1; j < rows; j++) for (let i = 1; i < cols; i++) {
      x.fillStyle = 'rgba(0,0,0,0.8)'; x.beginPath(); x.arc(i * C + 0.6, j * C + 1, 2.6, 0, TAU); x.fill();
      x.fillStyle = rad(x, i * C - 0.6, j * C - 0.8, 0, 2.6, [[0, '#a07a50'], [1, '#3a2a1a']]);
      x.beginPath(); x.arc(i * C, j * C, 2.1, 0, TAU); x.fill();
    }
    return c.toDataURL();
  });
}

/** Iron frame for a paper-doll slot (9-slice: 96² at 2×, slice 24 → 12 px). */
export function slotFrameURL() {
  return once('slotframe', () => {
    const S = 96;
    const [c, x] = canvas(S, S);
    const ring = (i, r) => { x.beginPath(); x.roundRect(i, i, S - i * 2, S - i * 2, r); };
    x.save();
    ring(1, 6); ring(14, 3);
    x.fillStyle = lin(x, 0, 0, S, S, [[0, '#4a4b50'], [0.5, '#26272b'], [1, '#111214']]);
    x.fill('evenodd');
    x.restore();
    x.save(); ring(1, 6); ring(14, 3); x.clip('evenodd'); grain(x, 0, 0, S, S, 600, 17, 0.1); x.restore();
    x.strokeStyle = 'rgba(0,0,0,0.95)'; x.lineWidth = 2; ring(1, 6); x.stroke();
    x.strokeStyle = 'rgba(255,230,200,0.2)'; x.lineWidth = 1.2; ring(3, 5); x.stroke();
    x.strokeStyle = '#8a5e34'; x.lineWidth = 1.6; ring(10, 4); x.stroke();
    x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 2; ring(14, 3); x.stroke();
    for (const [px, py] of [[8, 8], [S - 8, 8], [8, S - 8], [S - 8, S - 8]]) rivet(x, px, py, 3.4);
    return c.toDataURL();
  });
}

// --------------------------------------------------------------------------------------------------- glyphs
/** Gold coin with an embossed ember sigil (64²). */
export function coinURL() {
  return once('coin', () => {
    const S = 64;
    const [c, x] = canvas(S, S);
    // back coin
    x.fillStyle = 'rgba(0,0,0,0.6)'; x.beginPath(); x.ellipse(38, 40, 20, 20, 0, 0, TAU); x.fill();
    x.fillStyle = rad(x, 36, 30, 2, 22, [[0, '#ffe7a0'], [0.5, '#d9a23a'], [1, '#6a4410']]);
    x.beginPath(); x.arc(38, 34, 18, 0, TAU); x.fill();
    // front coin
    x.fillStyle = 'rgba(0,0,0,0.7)'; x.beginPath(); x.arc(27, 33, 21, 0, TAU); x.fill();
    x.fillStyle = rad(x, 21, 22, 2, 26, [[0, '#fff2c0'], [0.35, '#f0c25a'], [0.8, '#a9701e'], [1, '#5a360a']]);
    x.beginPath(); x.arc(26, 30, 20, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(80,46,8,0.9)'; x.lineWidth = 2; x.beginPath(); x.arc(26, 30, 15, 0, TAU); x.stroke();
    x.strokeStyle = 'rgba(255,240,190,0.55)'; x.lineWidth = 1; x.beginPath(); x.arc(26, 30, 19, Math.PI * 1.05, Math.PI * 1.7); x.stroke();
    // sigil: flame
    x.fillStyle = 'rgba(90,50,10,0.85)';
    x.beginPath(); x.moveTo(26, 19); x.bezierCurveTo(33, 26, 32, 33, 26, 40); x.bezierCurveTo(20, 33, 19, 26, 26, 19); x.fill();
    x.fillStyle = 'rgba(255,236,170,0.5)';
    x.beginPath(); x.moveTo(26, 26); x.bezierCurveTo(29, 30, 29, 33, 26, 37); x.bezierCurveTo(24, 33, 24, 30, 26, 26); x.fill();
    return c.toDataURL();
  });
}

/** Material glyphs: 'scrap' (iron shards), 'dust' (arcane powder), 'embers' (glowing coal). 64². */
export function materialURL(kind) {
  return once('mat:' + kind, () => {
    const S = 64;
    const [c, x] = canvas(S, S);
    if (kind === 'scrap') {
      const shard = (pts, light) => {
        x.fillStyle = 'rgba(0,0,0,0.6)';
        x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a + 2, b + 3) : x.moveTo(a + 2, b + 3))); x.fill();
        x.fillStyle = lin(x, pts[0][0], pts[0][1], pts[2][0], pts[2][1], [[0, light], [1, '#26282c']]);
        x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(255,240,220,0.35)'; x.lineWidth = 1; x.stroke();
      };
      shard([[10, 40], [26, 14], [34, 22], [24, 50]], '#9aa0a8');
      shard([[28, 46], [44, 18], [56, 30], [44, 54]], '#b8bcc4');
      shard([[20, 54], [30, 40], [40, 52], [30, 60]], '#7c8088');
      x.fillStyle = 'rgba(170,90,40,0.5)'; x.beginPath(); x.arc(46, 34, 4, 0, TAU); x.fill();
    } else if (kind === 'dust') {
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.beginPath(); x.ellipse(32, 50, 24, 8, 0, 0, TAU); x.fill();
      x.fillStyle = rad(x, 30, 38, 2, 26, [[0, '#d8c8ff'], [0.45, '#7a62d0'], [1, '#221848']]);
      x.beginPath(); x.moveTo(8, 50); x.quadraticCurveTo(20, 22, 32, 20); x.quadraticCurveTo(44, 22, 56, 50); x.closePath(); x.fill();
      const r = rng(9);
      x.save(); x.shadowColor = 'rgba(190,170,255,0.9)'; x.shadowBlur = 6;
      for (let i = 0; i < 14; i++) {
        x.fillStyle = `rgba(240,232,255,${0.5 + r() * 0.5})`;
        const px = 14 + r() * 36, py = 22 + r() * 26;
        x.fillRect(px, py, 1.5, 1.5);
      }
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(40, 10); x.lineTo(42, 16); x.lineTo(48, 18); x.lineTo(42, 20); x.lineTo(40, 26); x.lineTo(38, 20); x.lineTo(32, 18); x.lineTo(38, 16); x.closePath(); x.fill();
      x.restore();
    } else {
      x.save(); x.shadowColor = 'rgba(255,110,20,0.95)'; x.shadowBlur = 14;
      x.fillStyle = rad(x, 30, 34, 2, 22, [[0, '#fff0b0'], [0.3, '#ffa030'], [0.7, '#c03a08'], [1, '#2a0a02']]);
      x.beginPath(); x.moveTo(12, 40); x.lineTo(20, 22); x.lineTo(36, 14); x.lineTo(52, 26); x.lineTo(50, 46); x.lineTo(30, 52); x.closePath(); x.fill();
      x.restore();
      x.strokeStyle = 'rgba(20,6,2,0.8)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(22, 26); x.lineTo(30, 36); x.lineTo(44, 30); x.moveTo(30, 36); x.lineTo(28, 48); x.stroke();
    }
    return c.toDataURL();
  });
}

/** Small element badge (resistance row): coloured gem with a glyph letter. */
export const ELEMENT_COLORS = {
  physical: '#c8bfae', fire: '#ff7a3a', frost: '#8fd8ff', lightning: '#f4e46a', shadow: '#b47cff',
};
