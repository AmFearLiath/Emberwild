// Talent node emblems (Brief #43): original canvas art drawn at runtime, no image files.
//   nodeEmblem(node, px)   → cached canvas: stat nodes = round medallion with a glyph per node (data `glyph`),
//                            behaviour nodes = hexagonal plate with the modified skill's icon + a sigil badge (data `sigil`)
//   branchCrest(branch, px) → round crest for a branch header
//   emblemURL(...)          → data URL (for <img>)
// All shapes are authored in a 100×100 space. Palettes follow the branch element (`element` in src/data/talents.js).
import { getIcon } from '../icons.js';

const PAL = {
  ember: { bg0: '#5a2c16', bg1: '#0c0604', glow: '#ff8a2a', fill: ['#fff4e0', '#dcae80', '#5a3820'], acc: '#ffb35a' },
  iron: { bg0: '#2e333a', bg1: '#06070a', glow: '#b4c2d4', fill: ['#f6f8fa', '#a8b0ba', '#363a42'], acc: '#d8e4f4' },
  blood: { bg0: '#4e0e0a', bg1: '#0c0202', glow: '#ff3a26', fill: ['#ffd8c8', '#e2402a', '#560806'], acc: '#ff6a4a' },
  fire: { bg0: '#6a1c08', bg1: '#120403', glow: '#ff6a1a', fill: ['#fff6c8', '#ffa22a', '#b8240a'], acc: '#ffd060' },
  frost: { bg0: '#123a62', bg1: '#030912', glow: '#7fd0ff', fill: ['#ffffff', '#a8e4ff', '#2b64a8'], acc: '#cff0ff' },
  storm: { bg0: '#2c2468', bg1: '#060518', glow: '#b9a8ff', fill: ['#ffffff', '#fff7a0', '#9a88ff'], acc: '#fff4a0' },
  bone: { bg0: '#3c3524', bg1: '#0a0805', glow: '#ffe2a0', fill: ['#fffbee', '#d6caa6', '#5e5440'], acc: '#fff0c8' },
  blight: { bg0: '#1e3a10', bg1: '#040a02', glow: '#9adf50', fill: ['#f0ffd0', '#9adf50', '#2a5a10'], acc: '#c8ff80' },
  spirit: { bg0: '#14443a', bg1: '#020a08', glow: '#5fe0b0', fill: ['#f2fff8', '#9fe0c8', '#2a6a54'], acc: '#b8ffe4' },
};
const STEEL = ['#fbf7ef', '#b4aea4', '#46423c'];
const BONE = ['#fffbee', '#d6caa6', '#5e5440'];
const FIRE = ['#fff6c8', '#ffa22a', '#b8240a'];
const BLOOD = ['#ffc8b8', '#d8302a', '#4a0604'];

let K = 1;   // device px per unit while drawing (shadowBlur is not affected by transforms)

// ------------------------------------------------------------------------------------------------ path helpers
const P = () => new Path2D();
function poly(p, pts, close = true) {
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  if (close) p.closePath();
  return p;
}
function circle(p, x, y, r) { p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2); return p; }
function ellipse(p, x, y, rx, ry, rot = 0) { p.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); return p; }
function star(p, cx, cy, n, r1, r2, rot = 0) {
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? r2 : r1;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i) p.lineTo(x, y); else p.moveTo(x, y);
  }
  p.closePath();
  return p;
}
function rrect(p, x, y, w, h, r) {
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath();
  return p;
}
function place(local, x, y, deg = 0, s = 1) { const p = P(); p.addPath(local, new DOMMatrix().translate(x, y).rotate(deg).scale(s)); return p; }
function hexPath(cx, cy, r) {
  const p = P();
  for (let i = 0; i < 6; i++) { const a = (-90 + 60 * i) * Math.PI / 180; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i) p.lineTo(x, y); else p.moveTo(x, y); }
  p.closePath();
  return p;
}
function heartPath(cx, cy, s) {
  const p = P();
  p.moveTo(cx, cy + 26 * s);
  p.bezierCurveTo(cx - 8 * s, cy + 16 * s, cx - 30 * s, cy + 4 * s, cx - 28 * s, cy - 12 * s);
  p.bezierCurveTo(cx - 26 * s, cy - 26 * s, cx - 8 * s, cy - 28 * s, cx, cy - 14 * s);
  p.bezierCurveTo(cx + 8 * s, cy - 28 * s, cx + 26 * s, cy - 26 * s, cx + 28 * s, cy - 12 * s);
  p.bezierCurveTo(cx + 30 * s, cy + 4 * s, cx + 8 * s, cy + 16 * s, cx, cy + 26 * s);
  p.closePath();
  return p;
}
function flamePath(x, y, h, w, lean = 0) {
  const p = P();
  p.moveTo(x - w, y);
  p.bezierCurveTo(x - w * 1.25, y - h * 0.35, x - w * 0.2, y - h * 0.5, x - w * 0.55, y - h * 0.72);
  p.bezierCurveTo(x - w * 0.1, y - h * 0.62, x + lean * 0.4, y - h * 0.8, x + lean, y - h);
  p.bezierCurveTo(x + w * 0.5 + lean * 0.2, y - h * 0.7, x + w * 0.2, y - h * 0.55, x + w * 0.85, y - h * 0.48);
  p.bezierCurveTo(x + w * 1.3, y - h * 0.25, x + w * 1.1, y - h * 0.05, x + w, y);
  p.quadraticCurveTo(x, y + w * 0.55, x - w, y);
  p.closePath();
  return p;
}
function skullPath(cx, cy, s = 1, open = 0) {
  const l = P();
  l.moveTo(-16, 4);
  l.bezierCurveTo(-20, -8, -16, -22, 0, -23);
  l.bezierCurveTo(16, -22, 20, -8, 16, 4);
  l.lineTo(13, 9); l.lineTo(11, 12 + open); l.lineTo(9, 18 + open); l.lineTo(-9, 18 + open); l.lineTo(-11, 12 + open); l.lineTo(-13, 9);
  l.closePath();
  return place(l, cx, cy, 0, s);
}
function boneShard(len, w, seed = 1) {
  const p = P();
  const j = (i) => ((Math.sin(seed * 31.7 + i * 17.3) * 9999) % 1) * 0.5;
  p.moveTo(-w * 1.6, 2);
  p.bezierCurveTo(-w * 2.3, -2, -w * 1.6, -w * 2.2, -w * 0.8, -w * 1.6);
  p.lineTo(-w * 0.75, -len * 0.55); p.lineTo(-w * (0.9 + j(1)), -len * 0.78); p.lineTo(-w * 0.2, -len * 0.86);
  p.lineTo(w * 0.1, -len); p.lineTo(w * (0.55 + j(2)), -len * 0.84); p.lineTo(w * 0.25, -len * 0.76); p.lineTo(w * 0.85, -len * 0.62);
  p.lineTo(w * 0.8, -w * 1.6);
  p.bezierCurveTo(w * 1.6, -w * 2.2, w * 2.3, -2, w * 1.6, 2);
  p.bezierCurveTo(w * 1.2, w * 1.4, -w * 1.2, w * 1.4, -w * 1.6, 2);
  p.closePath();
  return p;
}
function swordPath() {
  // vertical sword, tip up, origin at the crossguard centre
  const p = P();
  poly(p, [-4, 0, -4, -40, 0, -50, 4, -40, 4, 0]);
  rrect(p, -14, 0, 28, 6, 2);
  rrect(p, -3, 6, 6, 14, 1.5);
  circle(p, 0, 23, 4);
  return p;
}

// ------------------------------------------------------------------------------------------------ paint helpers
function vgrad(ctx, cols, y0 = 14, y1 = 86) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  return g;
}
function rgrad(ctx, x, y, r0, r1, cols) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  return g;
}
function hexA(hex, a) {
  if (hex.startsWith('rgb')) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** Bevelled emblem: glow halo, dark outline, gradient body, inner shadow, specular sweep. */
function paint(ctx, path, o = {}) {
  if (o.glow) {
    ctx.save();
    ctx.shadowColor = o.glow; ctx.shadowBlur = (o.blur ?? 9) * K;
    ctx.fillStyle = o.glow; ctx.globalAlpha = o.glowAlpha ?? 0.85;
    ctx.fill(path);
    ctx.restore();
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = (o.lw ?? 2.4) * 2;
  ctx.strokeStyle = o.outline || 'rgba(6,4,3,0.92)';
  ctx.stroke(path);
  ctx.restore();
  ctx.fillStyle = Array.isArray(o.fill) ? vgrad(ctx, o.fill, o.y0, o.y1) : (o.fill || vgrad(ctx, STEEL));
  ctx.fill(path);
  if (o.inner !== false) {
    ctx.save();
    ctx.clip(path);
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 3.5 * K; ctx.shadowOffsetX = 1.2 * K; ctx.shadowOffsetY = 2.2 * K;
    ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.stroke(path);
    ctx.restore();
  }
  if (o.hi !== false) {
    ctx.save();
    ctx.clip(path);
    const g = ctx.createLinearGradient(10, 6, 70, 70);
    g.addColorStop(0, 'rgba(255,255,255,0.4)'); g.addColorStop(0.42, 'rgba(255,255,255,0.06)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 100, 100);
    ctx.restore();
  }
}
/** Stroked emblem (spirals, arcs, chains): glow, dark outline, coloured core, hot centre. */
function strokePaint(ctx, path, o = {}) {
  const w = o.w ?? 4;
  ctx.save();
  ctx.lineJoin = o.join || 'round'; ctx.lineCap = o.cap || 'round';
  if (o.glow) {
    ctx.shadowColor = o.glow; ctx.shadowBlur = (o.blur ?? 9) * K;
    ctx.strokeStyle = o.glow; ctx.lineWidth = w + 1.5; ctx.globalAlpha = 0.85; ctx.stroke(path);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  if (o.outline !== false) { ctx.strokeStyle = o.outline || 'rgba(6,4,3,0.9)'; ctx.lineWidth = w + (o.olw ?? 3.2); ctx.stroke(path); }
  ctx.strokeStyle = Array.isArray(o.color) ? vgrad(ctx, o.color, o.y0, o.y1) : (o.color || '#fff');
  ctx.lineWidth = w; ctx.stroke(path);
  if (o.core) { ctx.strokeStyle = o.core; ctx.lineWidth = Math.max(0.8, w * 0.36); ctx.stroke(path); }
  ctx.restore();
}
function glowBlob(ctx, x, y, r, color, alpha = 0.8) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = rgrad(ctx, x, y, 0, r, [color, hexA(color, 0.35), hexA(color, 0)]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function addFill(ctx, path, fill, alpha = 1, blur = 0, glow = null) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  if (blur && glow) { ctx.shadowColor = glow; ctx.shadowBlur = blur * K; }
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.restore();
}
function sparkle(ctx, x, y, r, color = '#fff') { addFill(ctx, star(P(), x, y, 4, r, r * 0.22), color, 0.95, 4, color); }
function dark(ctx, path, a = 0.9) { ctx.save(); ctx.fillStyle = `rgba(10,6,5,${a})`; ctx.fill(path); ctx.restore(); }
function streaks(ctx, list, color, w = 2) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2] of list) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, hexA(color, 0)); g.addColorStop(1, color);
    ctx.strokeStyle = g; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();
}
function skullHoles(ctx, cx, cy, s, eyeGlow) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  const e = P();
  ellipse(e, -6.5, -5, 4.6, 4, -0.2); ellipse(e, 6.5, -5, 4.6, 4, 0.2);
  poly(e, [0, 1, -2.4, 6, 2.4, 6]);
  ctx.fillStyle = '#0a0606'; ctx.fill(e);
  if (eyeGlow) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = eyeGlow; ctx.shadowBlur = 6 * K * s; ctx.fillStyle = eyeGlow;
    ctx.beginPath(); ctx.arc(-6.5, -5, 1.7, 0, 7); ctx.arc(6.5, -5, 1.7, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.strokeStyle = 'rgba(20,14,10,0.85)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-8, 13); ctx.lineTo(8, 13);
  for (let i = -6; i <= 6; i += 3) { ctx.moveTo(i, 10.5); ctx.lineTo(i, 17); }
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ glyphs (stat nodes)
// fn(ctx, pal): draw into the 100×100 medallion; pal = PAL[element]
const GLYPH = {
  gauntlet(ctx, c) {
    // armoured fist striking: plated knuckles, thumb guard, flared cuff, impact streaks
    streaks(ctx, [[14, 30, 28, 36], [12, 46, 26, 46], [14, 62, 28, 56]], hexA(c.glow, 0.85), 2.4);
    const fist = P();
    rrect(fist, 30, 26, 42, 34, 9);
    paint(ctx, fist, { fill: STEEL, glow: c.glow, blur: 10 });
    ctx.save(); ctx.strokeStyle = 'rgba(20,12,8,0.85)'; ctx.lineWidth = 1.6;
    for (const x of [40.5, 51, 61.5]) { ctx.beginPath(); ctx.moveTo(x, 28); ctx.lineTo(x, 44); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(32, 44); ctx.lineTo(70, 44); ctx.stroke(); ctx.restore();
    const thumb = P(); rrect(thumb, 28, 42, 22, 12, 5);
    paint(ctx, thumb, { fill: ['#e8e2d8', '#9a948a', '#3c3832'], hi: false });
    const cuff = poly(P(), [33, 60, 69, 60, 76, 82, 26, 82]);
    paint(ctx, cuff, { fill: c.fill, hi: false });
    ctx.save(); ctx.fillStyle = 'rgba(10,6,4,0.6)'; ctx.fillRect(30, 68, 42, 2.2); ctx.restore();
  },
  edge(ctx, c) {
    // a keen blade tip with a sharp glint along the edge
    const blade = poly(P(), [20, 84, 28, 88, 80, 30, 84, 14, 70, 20]);
    paint(ctx, blade, { fill: STEEL, glow: c.glow, blur: 9 });
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(26, 84); ctx.lineTo(80, 22); ctx.stroke(); ctx.restore();
    const guard = place(poly(P(), [-14, -3, 14, -3, 12, 3, -12, 3]), 22, 80, 42, 1);
    paint(ctx, guard, { fill: c.fill, hi: false });
    sparkle(ctx, 70, 30, 13, '#fff8e0');
    sparkle(ctx, 54, 50, 6, c.acc);
  },
  cleave(ctx, c) {
    // a cracked skull split by a blow, blood-red sparks
    const sk = skullPath(52, 54, 1.25);
    paint(ctx, sk, { fill: BONE, glow: c.glow, blur: 8 });
    skullHoles(ctx, 52, 54, 1.25, null);
    const crack = poly(P(), [56, 24, 50, 36, 57, 44, 49, 56, 54, 62], false);
    strokePaint(ctx, crack, { w: 2.4, color: '#1a0a06', outline: false });
    const blade = place(poly(P(), [-6, 0, 6, 0, 3, -30, -3, -30]), 60, 26, 28, 1);
    paint(ctx, blade, { fill: STEEL, glow: c.glow, blur: 8 });
    for (const [x, y, r] of [[30, 30, 3], [74, 40, 2.5], [34, 74, 2.2], [76, 70, 3]]) sparkle(ctx, x, y, r * 2.2, c.acc);
  },
  arcs(ctx, c) {
    // three widening sweep arcs from a single swing point
    for (let i = 0; i < 3; i++) {
      const r = 24 + i * 14;
      const p = P(); p.arc(24, 78, r, -Math.PI * 0.5, -Math.PI * 0.02);
      strokePaint(ctx, p, { w: 6.4 - i * 1.3, color: i === 0 ? ['#ffffff', '#ffe2b8', c.glow] : [c.acc, c.glow], glow: c.glow, blur: 9, core: i < 2 ? '#fff6e0' : null });
    }
    const hilt = place(swordPath(), 24, 78, 45, 0.55);
    paint(ctx, hilt, { fill: STEEL, hi: false });
  },
  cuirass(ctx, c) {
    // blackened breastplate with a central ridge and rivets
    const p = P();
    p.moveTo(30, 22); p.lineTo(42, 18); p.quadraticCurveTo(50, 26, 58, 18); p.lineTo(70, 22);
    p.lineTo(78, 34); p.lineTo(72, 40); p.lineTo(70, 66); p.quadraticCurveTo(60, 82, 50, 84); p.quadraticCurveTo(40, 82, 30, 66);
    p.lineTo(28, 40); p.lineTo(22, 34); p.closePath();
    paint(ctx, p, { fill: c.fill, glow: c.glow, blur: 9 });
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(50, 28); ctx.lineTo(50, 80); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.moveTo(32, 56); ctx.quadraticCurveTo(50, 62, 68, 56); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.fillStyle = '#2a2420';
    for (const [x, y] of [[34, 30], [66, 30], [36, 64], [64, 64]]) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill(); }
    ctx.restore();
  },
  heart(ctx, c) {
    // a heart of the branch's colour with a dark vein
    const h = heartPath(50, 48, 1.05);
    paint(ctx, h, { fill: c === PAL.frost ? ['#ffffff', '#9ad8ff', '#1e4a88'] : c === PAL.blight ? ['#d8ffc0', '#5aa030', '#123006'] : BLOOD, glow: c.glow, blur: 12 });
    const v = P(); v.moveTo(50, 34); v.bezierCurveTo(44, 44, 56, 52, 48, 64);
    strokePaint(ctx, v, { w: 1.6, color: 'rgba(40,6,4,0.8)', outline: false });
    if (c === PAL.frost) { sparkle(ctx, 36, 36, 8, '#ffffff'); sparkle(ctx, 64, 58, 5, '#cff0ff'); }
    else if (c === PAL.blight) {
      ctx.save(); ctx.strokeStyle = 'rgba(10,20,4,0.9)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) { const x = 38 + i * 8; ctx.beginPath(); ctx.moveTo(x, 44 + i * 2); ctx.lineTo(x + 5, 50 + i * 2); ctx.stroke(); }
      ctx.restore();
    } else glowBlob(ctx, 40, 38, 10, '#ffffff', 0.25);
  },
  shield(ctx, c) {
    const p = P();
    p.moveTo(50, 16); p.lineTo(78, 24); p.lineTo(76, 50); p.quadraticCurveTo(72, 72, 50, 86); p.quadraticCurveTo(28, 72, 24, 50); p.lineTo(22, 24); p.closePath();
    paint(ctx, p, { fill: c.fill, glow: c.glow, blur: 10 });
    ctx.save(); ctx.clip(p); ctx.fillStyle = 'rgba(20,14,10,0.55)'; ctx.fillRect(46, 10, 8, 80); ctx.fillRect(18, 40, 64, 8); ctx.restore();
    const boss = circle(P(), 50, 44, 8);
    paint(ctx, boss, { fill: STEEL, hi: true });
  },
  ward(ctx, c) {
    // a warding ring with a diamond rune and the four element points
    const ring = circle(P(), 50, 50, 28);
    strokePaint(ctx, ring, { w: 4, color: c.fill, glow: c.glow, blur: 8 });
    const d = poly(P(), [50, 28, 64, 50, 50, 72, 36, 50]);
    paint(ctx, d, { fill: c.fill, glow: c.glow, blur: 6 });
    const inner = poly(P(), [50, 38, 57, 50, 50, 62, 43, 50]);
    dark(ctx, inner, 0.7);
    for (const [x, y, col] of [[50, 18, '#ff6a2a'], [82, 50, '#8fd8ff'], [50, 82, '#fff07a'], [18, 50, '#b072ff']]) {
      glowBlob(ctx, x, y, 9, col, 0.8);
      ctx.save(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); ctx.restore();
    }
  },
  tower(ctx, c) {
    const p = P();
    poly(p, [30, 84, 30, 34, 26, 34, 26, 20, 34, 20, 34, 26, 42, 26, 42, 20, 50, 20, 50, 26, 58, 26, 58, 20, 66, 20, 66, 26, 74, 26, 74, 20, 74, 34, 70, 34, 70, 84]);
    paint(ctx, p, { fill: c.fill, glow: c.glow, blur: 9 });
    const door = P(); door.moveTo(42, 84); door.lineTo(42, 66); door.quadraticCurveTo(50, 56, 58, 66); door.lineTo(58, 84); door.closePath();
    dark(ctx, door, 0.9);
    ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.2;
    for (const y of [44, 56]) { ctx.beginPath(); ctx.moveTo(31, y); ctx.lineTo(69, y); ctx.stroke(); }
    ctx.restore();
    const slit = P(); rrect(slit, 47.5, 36, 5, 12, 2); dark(ctx, slit, 0.9);
  },
  rageflame(ctx, c) {
    // a jagged blood flame rising from clenched knuckles
    addFill(ctx, flamePath(50, 82, 66, 22, 4), rgrad(ctx, 50, 66, 2, 44, ['#ffe0c0', '#ff5030', '#b0100a', 'rgba(80,0,0,0.6)']), 1, 12, c.glow);
    addFill(ctx, flamePath(50, 82, 40, 12, -3), rgrad(ctx, 50, 70, 1, 26, ['#fff8e0', '#ffb070', 'rgba(255,80,40,0)']), 0.9);
    const k = P(); rrect(k, 32, 70, 36, 14, 5);
    paint(ctx, k, { fill: STEEL, hi: false });
    ctx.save(); ctx.strokeStyle = 'rgba(20,12,8,0.85)'; ctx.lineWidth = 1.4;
    for (const x of [41, 50, 59]) { ctx.beginPath(); ctx.moveTo(x, 71); ctx.lineTo(x, 80); ctx.stroke(); }
    ctx.restore();
  },
  twinblades(ctx, c) {
    streaks(ctx, [[16, 22, 30, 30], [84, 22, 70, 30], [14, 40, 26, 42], [86, 40, 74, 42]], hexA(c.glow, 0.9), 2.2);
    paint(ctx, place(swordPath(), 50, 58, -38, 0.92), { fill: STEEL, glow: c.glow, blur: 8 });
    paint(ctx, place(swordPath(), 50, 58, 38, 0.92), { fill: STEEL, glow: c.glow, blur: 8 });
  },
  hourglass(ctx, c) {
    const frame = P();
    rrect(frame, 28, 16, 44, 7, 2); rrect(frame, 28, 77, 44, 7, 2);
    rrect(frame, 30, 22, 4, 56, 1.5); rrect(frame, 66, 22, 4, 56, 1.5);
    paint(ctx, frame, { fill: c.fill, glow: c.glow, blur: 8, hi: false });
    const glass = P();
    glass.moveTo(37, 24); glass.lineTo(63, 24); glass.quadraticCurveTo(62, 40, 52, 50); glass.quadraticCurveTo(62, 60, 63, 76);
    glass.lineTo(37, 76); glass.quadraticCurveTo(38, 60, 48, 50); glass.quadraticCurveTo(38, 40, 37, 24); glass.closePath();
    ctx.save(); ctx.fillStyle = 'rgba(200,220,255,0.12)'; ctx.fill(glass); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.2; ctx.stroke(glass); ctx.restore();
    const sandTop = P(); sandTop.moveTo(42, 34); sandTop.lineTo(58, 34); sandTop.quadraticCurveTo(56, 42, 50, 48); sandTop.quadraticCurveTo(44, 42, 42, 34); sandTop.closePath();
    const sandBot = P(); sandBot.moveTo(50, 62); sandBot.quadraticCurveTo(58, 66, 61, 75); sandBot.lineTo(39, 75); sandBot.quadraticCurveTo(42, 66, 50, 62); sandBot.closePath();
    addFill(ctx, sandTop, vgrad(ctx, [c.acc, c.glow], 34, 48), 1, 6, c.glow);
    addFill(ctx, sandBot, vgrad(ctx, [c.acc, c.glow], 60, 76), 1, 6, c.glow);
    ctx.save(); ctx.strokeStyle = c.acc; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(50, 48); ctx.lineTo(50, 62); ctx.stroke(); ctx.restore();
  },
  fang(ctx, c) {
    const f = P(); f.moveTo(34, 20); f.quadraticCurveTo(66, 22, 68, 30); f.quadraticCurveTo(62, 56, 44, 82); f.quadraticCurveTo(46, 54, 34, 20); f.closePath();
    paint(ctx, f, { fill: BONE, glow: c.glow, blur: 9 });
    const drop = P(); drop.moveTo(58, 62); drop.quadraticCurveTo(66, 74, 62, 80); drop.quadraticCurveTo(56, 84, 54, 78); drop.quadraticCurveTo(54, 72, 58, 62); drop.closePath();
    paint(ctx, drop, { fill: BLOOD, glow: '#ff2a1a', blur: 8 });
    const d2 = P(); d2.moveTo(46, 72); d2.quadraticCurveTo(50, 78, 48, 82); d2.quadraticCurveTo(44, 84, 43, 80); d2.closePath();
    paint(ctx, d2, { fill: BLOOD, hi: false, inner: false });
  },
  horns(ctx, c) {
    // horned great helm: the unstoppable charge
    const hl = P(); hl.moveTo(36, 46); hl.bezierCurveTo(22, 44, 12, 30, 18, 14); hl.bezierCurveTo(22, 26, 30, 32, 40, 36); hl.closePath();
    const hr = P(); hr.moveTo(64, 46); hr.bezierCurveTo(78, 44, 88, 30, 82, 14); hr.bezierCurveTo(78, 26, 70, 32, 60, 36); hr.closePath();
    paint(ctx, hl, { fill: BONE, glow: c.glow, blur: 7 }); paint(ctx, hr, { fill: BONE, glow: c.glow, blur: 7 });
    const helm = P(); helm.moveTo(32, 50); helm.bezierCurveTo(32, 30, 68, 30, 68, 50); helm.lineTo(66, 76); helm.quadraticCurveTo(50, 86, 34, 76); helm.closePath();
    paint(ctx, helm, { fill: c.fill, glow: c.glow, blur: 9 });
    const visor = P(); rrect(visor, 36, 52, 28, 5, 2); rrect(visor, 47.5, 52, 5, 22, 2);
    dark(ctx, visor, 0.92);
  },
  flame(ctx, c) {
    addFill(ctx, flamePath(50, 84, 70, 24, 6), rgrad(ctx, 50, 66, 2, 46, ['#fff6c8', '#ffb030', '#e0400a', 'rgba(120,20,0,0.5)']), 1, 14, c.glow);
    addFill(ctx, flamePath(46, 84, 46, 13, -4), rgrad(ctx, 46, 72, 1, 30, ['#ffffff', '#fff0a0', 'rgba(255,160,40,0)']), 0.95);
    for (const [x, y] of [[26, 30], [76, 24], [72, 46]]) sparkle(ctx, x, y, 4, '#ffd080');
  },
  eye(ctx, c) {
    const lid = P(); lid.moveTo(14, 50); lid.quadraticCurveTo(50, 18, 86, 50); lid.quadraticCurveTo(50, 82, 14, 50); lid.closePath();
    paint(ctx, lid, { fill: ['#f8f0e0', '#c8b8a0', '#5a4a38'], glow: c.glow, blur: 10, hi: false });
    const iris = circle(P(), 50, 50, 15);
    ctx.save(); ctx.fillStyle = rgrad(ctx, 50, 50, 2, 15, ['#ffffff', c.acc, c.glow, '#1a0804']); ctx.fill(iris); ctx.restore();
    const pupil = P(); ellipse(pupil, 50, 50, 3.4, 10);
    dark(ctx, pupil, 0.95);
    sparkle(ctx, 44, 44, 5, '#ffffff');
    ctx.save(); ctx.strokeStyle = hexA(c.glow, 0.8); ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(50 + Math.cos(a) * 36, 50 + Math.sin(a) * 36); ctx.lineTo(50 + Math.cos(a) * 42, 50 + Math.sin(a) * 42); ctx.stroke(); }
    ctx.restore();
  },
  spiral(ctx, c) {
    // a rune spiral (faster casting), glyph dots on its arms
    const p = P();
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, a = t * Math.PI * 5.2, r = 4 + t * 30;
      const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r;
      if (i) p.lineTo(x, y); else p.moveTo(x, y);
    }
    strokePaint(ctx, p, { w: 4, color: c.fill, glow: c.glow, blur: 10, core: '#ffffff' });
    for (const [x, y] of [[80, 50], [50, 22], [24, 58]]) { glowBlob(ctx, x, y, 7, c.glow, 0.9); ctx.save(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); ctx.restore(); }
  },
  burst(ctx, c) {
    const s = star(P(), 50, 52, 9, 36, 16, 0.1);
    addFill(ctx, s, rgrad(ctx, 50, 52, 2, 36, ['#ffffff', c.acc, c.glow, hexA(c.glow, 0.1)]), 1, 12, c.glow);
    const ring = circle(P(), 50, 52, 30);
    strokePaint(ctx, ring, { w: 2, color: c.acc, outline: false, glow: c.glow, blur: 6 });
    glowBlob(ctx, 50, 52, 14, '#ffffff', 0.7);
  },
  pyreheart(ctx, c) {
    addFill(ctx, flamePath(36, 64, 50, 12, -4), rgrad(ctx, 36, 50, 1, 34, ['#fff0b0', '#ff8a2a', 'rgba(180,30,0,0.2)']), 1, 10, c.glow);
    addFill(ctx, flamePath(64, 64, 52, 12, 4), rgrad(ctx, 64, 50, 1, 34, ['#fff0b0', '#ff8a2a', 'rgba(180,30,0,0.2)']), 1, 10, c.glow);
    addFill(ctx, flamePath(50, 60, 58, 14, 0), rgrad(ctx, 50, 44, 1, 36, ['#fff8d0', '#ffa030', 'rgba(180,30,0,0.2)']), 1, 10, c.glow);
    const h = heartPath(50, 60, 0.82);
    paint(ctx, h, { fill: FIRE, glow: c.glow, blur: 10 });
    glowBlob(ctx, 50, 58, 10, '#ffffff', 0.5);
  },
  snowflake(ctx, c) {
    const p = P();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 - Math.PI / 2;
      const ex = 50 + Math.cos(a) * 34, ey = 50 + Math.sin(a) * 34;
      p.moveTo(50, 50); p.lineTo(ex, ey);
      for (const t of [0.5, 0.75]) {
        const bx = 50 + Math.cos(a) * 34 * t, by = 50 + Math.sin(a) * 34 * t, l = 9 * (1.1 - t * 0.6);
        p.moveTo(bx, by); p.lineTo(bx + Math.cos(a + 0.75) * l, by + Math.sin(a + 0.75) * l);
        p.moveTo(bx, by); p.lineTo(bx + Math.cos(a - 0.75) * l, by + Math.sin(a - 0.75) * l);
      }
    }
    strokePaint(ctx, p, { w: 3.6, color: ['#ffffff', '#bfe8ff', '#5a9ad8'], glow: c.glow, blur: 10, core: '#ffffff' });
    const hex = hexPath(50, 50, 7);
    paint(ctx, hex, { fill: ['#ffffff', '#bfe8ff', '#4a8ad0'], hi: false });
  },
  bolt(ctx, c) {
    const b = poly(P(), [58, 12, 30, 54, 48, 54, 38, 88, 72, 42, 54, 42, 66, 12]);
    paint(ctx, b, { fill: ['#ffffff', '#fff7a0', '#b8a0ff'], glow: c.glow, blur: 14 });
    for (const [x, y] of [[24, 30], [76, 66]]) sparkle(ctx, x, y, 6, '#fff7c0');
  },
  well(ctx, c) {
    // a falling drop over rippling water
    for (let i = 0; i < 3; i++) {
      const p = P(); ellipse(p, 50, 74, 12 + i * 10, 4 + i * 2.6);
      strokePaint(ctx, p, { w: 2.2 - i * 0.4, color: hexA(c.acc, 0.9 - i * 0.25), outline: false, glow: c.glow, blur: 6 });
    }
    const d = P(); d.moveTo(50, 14); d.bezierCurveTo(56, 28, 66, 38, 66, 48); d.bezierCurveTo(66, 58, 58, 64, 50, 64); d.bezierCurveTo(42, 64, 34, 58, 34, 48); d.bezierCurveTo(34, 38, 44, 28, 50, 14); d.closePath();
    paint(ctx, d, { fill: c.fill, glow: c.glow, blur: 12 });
    glowBlob(ctx, 44, 44, 8, '#ffffff', 0.45);
  },
  starburst(ctx, c) {
    const s = star(P(), 50, 50, 8, 38, 13, 0.2);
    paint(ctx, s, { fill: c.fill, glow: c.glow, blur: 12 });
    const s2 = star(P(), 50, 50, 4, 22, 6);
    addFill(ctx, s2, rgrad(ctx, 50, 50, 1, 22, ['#ffffff', c.acc, hexA(c.glow, 0)]), 1, 8, '#ffffff');
    const crack = poly(P(), [50, 50, 58, 42, 56, 34, 62, 26], false);
    strokePaint(ctx, crack, { w: 1.4, color: '#1a0a14', outline: false });
  },
  vessel(ctx, c) {
    // a deep flask brimming with the class resource
    const v = P(); v.moveTo(42, 16); v.lineTo(58, 16); v.lineTo(58, 30); v.bezierCurveTo(76, 36, 80, 56, 74, 70); v.bezierCurveTo(68, 84, 32, 84, 26, 70);
    v.bezierCurveTo(20, 56, 24, 36, 42, 30); v.closePath();
    ctx.save(); ctx.fillStyle = 'rgba(180,200,240,0.1)'; ctx.fill(v); ctx.restore();
    const liquid = P(); liquid.moveTo(23.5, 52); liquid.bezierCurveTo(36, 46, 64, 58, 76.5, 52); liquid.bezierCurveTo(78, 60, 76, 66, 74, 70); liquid.bezierCurveTo(68, 84, 32, 84, 26, 70); liquid.bezierCurveTo(24, 66, 22, 60, 23.5, 52); liquid.closePath();
    addFill(ctx, liquid, vgrad(ctx, [c.acc, c.glow, hexA(c.glow, 0.6)], 50, 84), 1, 12, c.glow);
    strokePaint(ctx, v, { w: 2.4, color: STEEL, glow: null });
    const cork = P(); rrect(cork, 40, 10, 20, 8, 2);
    paint(ctx, cork, { fill: ['#d8b890', '#8a6a48', '#3a2a1a'], hi: false });
    glowBlob(ctx, 40, 44, 7, '#ffffff', 0.35);
  },
  stormeye(ctx, c) {
    // a swirling storm cloud around a bright eye of lightning
    for (let k = 0; k < 3; k++) {
      const p = P();
      const a0 = k * (Math.PI * 2 / 3);
      for (let i = 0; i <= 40; i++) { const t = i / 40, a = a0 + t * 2.4, r = 12 + t * 24; const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r * 0.85; if (i) p.lineTo(x, y); else p.moveTo(x, y); }
      strokePaint(ctx, p, { w: 5 - k * 0.5, color: c.fill, glow: c.glow, blur: 8 });
    }
    glowBlob(ctx, 50, 50, 14, '#ffffff', 0.8);
    const b = poly(P(), [52, 38, 44, 52, 50, 52, 46, 62, 58, 48, 52, 48, 56, 38]);
    paint(ctx, b, { fill: ['#ffffff', '#fff7a0', '#b8a0ff'], hi: false, lw: 1.4 });
  },
  bonespike(ctx, c) {
    glowBlob(ctx, 50, 60, 30, c.glow, 0.55);
    for (const [x, deg, s] of [[34, -18, 0.7], [66, 18, 0.7]]) paint(ctx, place(boneShard(56, 6, x), x, 84, deg, s), { fill: BONE, hi: false });
    paint(ctx, place(boneShard(66, 7.5, 3), 50, 86, 0, 1), { fill: BONE, glow: c.glow, blur: 9 });
  },
  skulleye(ctx, c) {
    const sk = skullPath(50, 54, 1.35);
    paint(ctx, sk, { fill: BONE, glow: c.glow, blur: 8 });
    skullHoles(ctx, 50, 54, 1.35, null);
    glowBlob(ctx, 59, 47, 9, c.glow, 0.95);
    ctx.save(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(59, 47, 2.2, 0, 7); ctx.fill(); ctx.restore();
    ctx.save(); ctx.strokeStyle = hexA(c.glow, 0.9); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(59, 47, 11, 0, 7); ctx.moveTo(59, 30); ctx.lineTo(59, 38); ctx.moveTo(59, 56); ctx.lineTo(59, 64); ctx.moveTo(42, 47); ctx.lineTo(50, 47); ctx.moveTo(68, 47); ctx.lineTo(76, 47); ctx.stroke();
    ctx.restore();
  },
  splinters(ctx, c) {
    glowBlob(ctx, 50, 56, 30, c.glow, 0.75);
    for (const [deg, s] of [[-50, 0.8], [0, 0.95], [50, 0.8], [-110, 0.55], [110, 0.55]]) paint(ctx, place(boneShard(40, 5, deg + 9), 50, 58, deg, s), { fill: BONE, hi: false, glow: c.glow, blur: 5, glowAlpha: 0.6 });
    const core = star(P(), 50, 58, 6, 9, 4);
    addFill(ctx, core, '#ffffff', 0.9, 6, c.glow);
  },
  ribcage(ctx, c) {
    const spine = P(); rrect(spine, 47, 14, 6, 72, 3);
    paint(ctx, spine, { fill: BONE, glow: c.glow, blur: 8, hi: false });
    for (let i = 0; i < 5; i++) {
      const y = 24 + i * 11, w = 26 - Math.abs(i - 1.5) * 3;
      const l = P(); l.moveTo(48, y); l.bezierCurveTo(48 - w * 0.6, y - 4, 50 - w, y + 4, 50 - w + 2, y + 12);
      const r = P(); r.moveTo(52, y); r.bezierCurveTo(52 + w * 0.6, y - 4, 50 + w, y + 4, 50 + w - 2, y + 12);
      strokePaint(ctx, l, { w: 3.6, color: BONE, olw: 2.4 }); strokePaint(ctx, r, { w: 3.6, color: BONE, olw: 2.4 });
    }
  },
  crown(ctx, c) {
    const p = P();
    poly(p, [22, 70, 22, 44, 32, 56, 38, 28, 46, 50, 50, 18, 54, 50, 62, 28, 68, 56, 78, 44, 78, 70]);
    paint(ctx, p, { fill: BONE, glow: c.glow, blur: 10 });
    const band = P(); rrect(band, 20, 66, 60, 12, 3);
    paint(ctx, band, { fill: ['#e8dcc0', '#a89a78', '#4a4232'], hi: false });
    for (const x of [32, 50, 68]) { glowBlob(ctx, x, 72, 6, c.glow, 0.9); ctx.save(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, 72, 2, 0, 7); ctx.fill(); ctx.restore(); }
  },
  crescent(ctx, c) {
    const m = P(); m.arc(50, 50, 32, 0, Math.PI * 2);
    const cut = P(); cut.arc(62, 42, 28, 0, Math.PI * 2);
    ctx.save();
    // draw the moon then carve the bite with destination-out on a layer
    const layer = document.createElement('canvas');
    layer.width = layer.height = Math.round(100 * K);
    const lc = layer.getContext('2d'); lc.scale(K, K);
    lc.fillStyle = vgrad(lc, c.fill); lc.shadowColor = c.glow; lc.shadowBlur = 12 * K; lc.fill(m);
    lc.shadowBlur = 0; lc.globalCompositeOperation = 'destination-out'; lc.fill(cut);
    ctx.drawImage(layer, 0, 0, 100, 100);
    ctx.restore();
    // wisps of shadow drifting off it
    for (const [x, y, l] of [[30, 76, 22], [22, 60, 16], [40, 86, 14]]) {
      const w = P(); w.moveTo(x, y); w.bezierCurveTo(x - 6, y - 4, x - l * 0.5, y + 6, x - l, y);
      strokePaint(ctx, w, { w: 2.2, color: c.acc, outline: false, glow: c.glow, blur: 6 });
    }
  },
  jaw(ctx, c) {
    const sk = skullPath(50, 46, 1.2, 0);
    paint(ctx, sk, { fill: BONE, glow: c.glow, blur: 8 });
    skullHoles(ctx, 50, 46, 1.2, c.glow);
    const jaw = P(); jaw.moveTo(34, 70); jaw.lineTo(66, 70); jaw.lineTo(62, 84); jaw.lineTo(38, 84); jaw.closePath();
    paint(ctx, jaw, { fill: BONE, hi: false });
    ctx.save(); ctx.strokeStyle = 'rgba(20,14,10,0.85)'; ctx.lineWidth = 1.1;
    for (let x = 40; x <= 60; x += 4) { ctx.beginPath(); ctx.moveTo(x, 70); ctx.lineTo(x, 76); ctx.stroke(); }
    ctx.restore();
    glowBlob(ctx, 50, 68, 8, c.glow, 0.7);
  },
  skullsword(ctx, c) {
    paint(ctx, place(swordPath(), 50, 64, 0, 1.05), { fill: STEEL, glow: c.glow, blur: 8 });
    const sk = skullPath(50, 44, 0.95);
    paint(ctx, sk, { fill: BONE, hi: true });
    skullHoles(ctx, 50, 44, 0.95, c.glow);
  },
  skullshield(ctx, c) {
    const p = P();
    p.moveTo(50, 14); p.lineTo(78, 22); p.lineTo(76, 50); p.quadraticCurveTo(72, 72, 50, 86); p.quadraticCurveTo(28, 72, 24, 50); p.lineTo(22, 22); p.closePath();
    paint(ctx, p, { fill: c.fill, glow: c.glow, blur: 9 });
    const sk = skullPath(50, 48, 0.9);
    paint(ctx, sk, { fill: BONE, hi: false });
    skullHoles(ctx, 50, 48, 0.9, c.glow);
  },
  urn(ctx, c) {
    const u = P(); u.moveTo(38, 24); u.lineTo(62, 24); u.lineTo(60, 32); u.bezierCurveTo(78, 40, 80, 64, 64, 76); u.lineTo(66, 84); u.lineTo(34, 84); u.lineTo(36, 76); u.bezierCurveTo(20, 64, 22, 40, 40, 32); u.closePath();
    paint(ctx, u, { fill: c.fill, glow: c.glow, blur: 9 });
    const lid = P(); lid.moveTo(36, 24); lid.quadraticCurveTo(50, 8, 64, 24); lid.closePath();
    paint(ctx, lid, { fill: BONE, hi: false });
    const sk = skullPath(50, 54, 0.6);
    paint(ctx, sk, { fill: BONE, hi: false, lw: 1.6 });
    skullHoles(ctx, 50, 54, 0.6, c.glow);
  },
  coin(ctx, c) {
    const o = circle(P(), 50, 50, 30);
    paint(ctx, o, { fill: ['#fff4c8', '#d8b050', '#5a4010'], glow: c.glow, blur: 10 });
    const rim = circle(P(), 50, 50, 24);
    strokePaint(ctx, rim, { w: 1.4, color: 'rgba(60,40,10,0.8)', outline: false });
    const sk = skullPath(50, 52, 0.8);
    paint(ctx, sk, { fill: ['#fff8e0', '#c8a050', '#5a4010'], hi: false, lw: 1.4 });
    skullHoles(ctx, 50, 52, 0.8, c.glow);
  },
  crook(ctx, c) {
    const p = P(); p.moveTo(40, 88); p.lineTo(40, 34); p.bezierCurveTo(40, 14, 70, 12, 70, 30); p.bezierCurveTo(70, 40, 60, 42, 58, 36);
    strokePaint(ctx, p, { w: 5, color: ['#e8d8b8', '#9a8460', '#3a3020'], glow: c.glow, blur: 8 });
    // a small skull lantern hangs from the hook
    ctx.save(); ctx.strokeStyle = 'rgba(200,190,170,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(58, 36); ctx.lineTo(58, 46); ctx.stroke(); ctx.restore();
    glowBlob(ctx, 58, 56, 13, c.glow, 0.9);
    const sk = skullPath(58, 58, 0.55);
    paint(ctx, sk, { fill: BONE, hi: false, lw: 1.4 });
    skullHoles(ctx, 58, 58, 0.55, '#ffffff');
  },
};

// ------------------------------------------------------------------------------------------------ sigils (behaviour mods)
// fn(ctx): drawn into a 100×100 badge in bright gold-white strokes.
const SG = ['#ffffff', '#ffe6a8', '#c8862a'];
const SIGIL = {
  wave(ctx) {
    for (let i = 0; i < 3; i++) { const p = P(); p.arc(26, 50, 16 + i * 16, -0.75, 0.75); strokePaint(ctx, p, { w: 7 - i, color: SG, olw: 4 }); }
    const d = circle(P(), 26, 50, 7); paint(ctx, d, { fill: SG, hi: false, lw: 2 });
  },
  vortex(ctx) {
    const p = P();
    for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 3.4, r = 36 - t * 30; const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r; if (i) p.lineTo(x, y); else p.moveTo(x, y); }
    strokePaint(ctx, p, { w: 7, color: SG, olw: 4 });
    const h = poly(P(), [84, 50, 72, 40, 72, 60]); paint(ctx, h, { fill: SG, hi: false, lw: 2 });
  },
  pull(ctx) {
    for (const deg of [0, 120, 240]) {
      const a = poly(P(), [0, -40, 0, -18], false);
      const head = poly(P(), [-9, -24, 9, -24, 0, -12]);
      strokePaint(ctx, place(a, 50, 50, deg), { w: 7, color: SG, olw: 4 });
      paint(ctx, place(head, 50, 50, deg), { fill: SG, hi: false, lw: 2 });
    }
    const d = circle(P(), 50, 50, 7); paint(ctx, d, { fill: SG, hi: false, lw: 2 });
  },
  extend(ctx) {
    const g = P(); g.moveTo(22, 16); g.lineTo(58, 16); g.lineTo(40, 48); g.closePath(); g.moveTo(22, 82); g.lineTo(58, 82); g.lineTo(40, 50); g.closePath();
    paint(ctx, g, { fill: SG, hi: false, lw: 2.5 });
    const plus = P(); rrect(plus, 64, 42, 30, 10, 3); rrect(plus, 74, 32, 10, 30, 3);
    paint(ctx, plus, { fill: SG, hi: false, lw: 2.5 });
  },
  split(ctx) {
    const stem = poly(P(), [14, 50, 46, 50], false);
    strokePaint(ctx, stem, { w: 8, color: SG, olw: 4 });
    for (const deg of [-32, 0, 32]) {
      const l = place(poly(P(), [0, 0, 32, 0], false), 46, 50, deg);
      strokePaint(ctx, l, { w: 6, color: SG, olw: 4 });
      const h = place(poly(P(), [44, 0, 30, -9, 30, 9]), 46, 50, deg);
      paint(ctx, h, { fill: SG, hi: false, lw: 2 });
    }
  },
  orbit(ctx) {
    const o = P(); ellipse(o, 50, 50, 38, 20, -0.35);
    strokePaint(ctx, o, { w: 5, color: SG, olw: 4 });
    const core = circle(P(), 50, 50, 10); paint(ctx, core, { fill: SG, hi: false, lw: 2 });
    for (const t of [0.3, 2.4, 4.4]) {
      const x = 50 + Math.cos(t) * 38 * Math.cos(-0.35) - Math.sin(t) * 20 * Math.sin(-0.35);
      const y = 50 + Math.cos(t) * 38 * Math.sin(-0.35) + Math.sin(t) * 20 * Math.cos(-0.35);
      paint(ctx, poly(P(), [x, y - 9, x + 5, y, x, y + 9, x - 5, y]), { fill: SG, hi: false, lw: 2 });
    }
  },
  chain(ctx) {
    const a = P(); ellipse(a, 36, 50, 22, 12, -0.6);
    const b = P(); ellipse(b, 64, 50, 22, 12, -0.6);
    strokePaint(ctx, a, { w: 7, color: SG, olw: 4 });
    strokePaint(ctx, b, { w: 7, color: SG, olw: 4 });
  },
  snow(ctx) {
    const p = P();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; p.moveTo(50, 50); p.lineTo(50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38); const bx = 50 + Math.cos(a) * 24, by = 50 + Math.sin(a) * 24; p.moveTo(bx, by); p.lineTo(bx + Math.cos(a + 0.8) * 11, by + Math.sin(a + 0.8) * 11); p.moveTo(bx, by); p.lineTo(bx + Math.cos(a - 0.8) * 11, by + Math.sin(a - 0.8) * 11); }
    strokePaint(ctx, p, { w: 6, color: ['#ffffff', '#cfefff', '#5a9ad8'], olw: 4 });
  },
  pierce(ctx) {
    const bars = P(); rrect(bars, 40, 18, 8, 64, 2); rrect(bars, 58, 26, 8, 48, 2);
    ctx.save(); ctx.globalAlpha = 0.7; paint(ctx, bars, { fill: ['#c8b8a0', '#7a6a50', '#2a2218'], hi: false, lw: 2 }); ctx.restore();
    const shaft = poly(P(), [10, 50, 78, 50], false);
    strokePaint(ctx, shaft, { w: 7, color: SG, olw: 4 });
    paint(ctx, poly(P(), [92, 50, 74, 38, 74, 62]), { fill: SG, hi: false, lw: 2 });
  },
  spread(ctx) {
    const c = circle(P(), 30, 50, 11); paint(ctx, c, { fill: SG, hi: false, lw: 2 });
    for (const [x, y] of [[78, 22], [84, 54], [70, 82]]) {
      const l = poly(P(), [40, 50, x - (x - 40) * 0.2, y - (y - 50) * 0.2], false);
      strokePaint(ctx, l, { w: 4.5, color: SG, olw: 3.5 });
      paint(ctx, circle(P(), x, y, 7), { fill: ['#e8ffd0', '#9adf50', '#2a5a10'], hi: false, lw: 2 });
    }
  },
  drain(ctx) {
    const d = P(); d.moveTo(64, 16); d.bezierCurveTo(70, 30, 82, 40, 82, 52); d.bezierCurveTo(82, 64, 74, 70, 64, 70); d.bezierCurveTo(54, 70, 46, 64, 46, 52); d.bezierCurveTo(46, 40, 58, 30, 64, 16); d.closePath();
    paint(ctx, d, { fill: ['#e8fff4', '#5fe0b0', '#14604a'], hi: false, lw: 2.5 });
    const a = poly(P(), [12, 76, 40, 60], false); strokePaint(ctx, a, { w: 6, color: SG, olw: 4 });
    paint(ctx, poly(P(), [50, 54, 34, 54, 42, 68]), { fill: SG, hi: false, lw: 2 });
  },
  staff(ctx) {
    const s = poly(P(), [30, 90, 62, 30], false); strokePaint(ctx, s, { w: 7, color: ['#e8d8b8', '#9a8460', '#3a3020'], olw: 4 });
    glowBlob(ctx, 66, 24, 18, '#7affd0', 0.9);
    paint(ctx, circle(P(), 66, 24, 11), { fill: ['#ffffff', '#9affd8', '#1a7a5a'], hi: false, lw: 2 });
  },
};

// ------------------------------------------------------------------------------------------------ rendering + cache
function noise(ctx, seed, alpha) {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  ctx.save();
  for (let i = 0; i < 200; i++) {
    const v = rnd();
    ctx.fillStyle = v > 0.5 ? `rgba(255,240,220,${alpha * rnd()})` : `rgba(0,0,0,${alpha * 1.6 * rnd()})`;
    ctx.fillRect(rnd() * 100, rnd() * 100, 0.8 + rnd() * 1.2, 0.8 + rnd() * 1.2);
  }
  ctx.restore();
}
function hashId(id) { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; }

function medallion(id, pal, size, drawFn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  K = size / 100;
  ctx.scale(K, K);
  const disc = circle(P(), 50, 50, 49);
  ctx.save();
  ctx.clip(disc);
  ctx.fillStyle = rgrad(ctx, 46, 40, 4, 72, [pal.bg0, pal.bg1]);
  ctx.fillRect(0, 0, 100, 100);
  noise(ctx, hashId(id), 0.09);
  ctx.strokeStyle = hexA(pal.glow, 0.14); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(50, 50, 40, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  try { drawFn(ctx, pal); } catch (err) { console.error('[talents] emblem failed', id, err); }
  ctx.restore();
  ctx.fillStyle = rgrad(ctx, 50, 50, 32, 52, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']);
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();
  K = 1;
  return c;
}

function behaviourPlate(node, pal, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  K = size / 100;
  ctx.scale(K, K);
  const hex = hexPath(50, 50, 49);
  ctx.save();
  ctx.clip(hex);
  ctx.fillStyle = rgrad(ctx, 46, 40, 4, 72, [pal.bg0, pal.bg1]);
  ctx.fillRect(0, 0, 100, 100);
  // the modified skill's own emblem (src/ui/icons.js art), slightly inset
  if (node.skill) {
    const ic = getIcon(node.skill, Math.round(size * 0.86));
    ctx.drawImage(ic, 7, 7, 86, 86);
  }
  ctx.fillStyle = rgrad(ctx, 50, 50, 26, 54, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']);
  ctx.fillRect(0, 0, 100, 100);
  ctx.restore();
  // sigil badge: what the talent does to the skill
  const bx = 72, by = 72, br = 21;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 4 * K;
  ctx.fillStyle = rgrad(ctx, bx - 4, by - 4, 2, br, ['#3a2a18', '#120c08']);
  ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.lineWidth = 2.2; ctx.strokeStyle = vgrad(ctx, ['#ffe6a8', '#b07a2a', '#5a3a10'], by - br, by + br);
  ctx.beginPath(); ctx.arc(bx, by, br - 1, 0, Math.PI * 2); ctx.stroke();
  ctx.translate(bx - br * 0.78, by - br * 0.78); ctx.scale(br * 1.56 / 100, br * 1.56 / 100);
  const k0 = K; K = k0 * br * 1.56 / 100;
  try { (SIGIL[node.sigil] || SIGIL.wave)(ctx); } catch (err) { console.error('[talents] sigil failed', node.id, err); }
  K = k0;
  ctx.restore();
  K = 1;
  return c;
}

const cache = new Map();
/** Cached emblem canvas of a talent node (size in device px). */
export function nodeEmblem(node, size = 128) {
  const s = Math.max(16, Math.round(size));
  const key = node.id + '@' + s;
  let c = cache.get(key);
  if (!c) {
    const pal = PAL[node.element] || PAL.ember;
    c = node.mod ? behaviourPlate(node, pal, s) : medallion(node.id, pal, s, GLYPH[node.glyph] || GLYPH.gauntlet);
    cache.set(key, c);
  }
  return c;
}

const CREST_GLYPH = { might: 'gauntlet', bulwark: 'shield', fury: 'rageflame', pyromancy: 'flame', rime: 'snowflake', storm: 'bolt', bone: 'bonespike', blight: 'crescent', legion: 'skullsword' };
/** Round crest of a branch (header art). */
export function branchCrest(branch, size = 96) {
  const s = Math.max(16, Math.round(size));
  const key = 'crest:' + branch.id + '@' + s;
  let c = cache.get(key);
  if (!c) {
    const pal = PAL[branch.element] || PAL.ember;
    c = medallion('crest' + branch.id, pal, s, GLYPH[CREST_GLYPH[branch.id]] || GLYPH.gauntlet);
    cache.set(key, c);
  }
  return c;
}

const urls = new Map();
/** Data URL of a node emblem. */
export function emblemURL(node, size = 128) {
  const key = node.id + '@' + size;
  let u = urls.get(key);
  if (!u) { u = nodeEmblem(node, size).toDataURL('image/png'); urls.set(key, u); }
  return u;
}
export function crestURL(branch, size = 96) {
  const key = 'crest:' + branch.id + '@' + size;
  let u = urls.get(key);
  if (!u) { u = branchCrest(branch, size).toDataURL('image/png'); urls.set(key, u); }
  return u;
}

/** Palette accent of an element (UI glows). */
export function elementGlow(element) { return (PAL[element] || PAL.ember).glow; }

export const GLYPH_IDS = Object.keys(GLYPH);
export const SIGIL_IDS = Object.keys(SIGIL);
