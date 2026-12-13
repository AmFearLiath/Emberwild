// Skill / item / status icons (Brief #41, #98): original emblem art drawn on canvas at runtime — no image files.
// Every skill id of DESIGN §4 (27), the health potion, the empty slot and the buff/status glyphs used by the HUD.
//
//   getIcon(id, size)            → cached HTMLCanvasElement (size×size device px)
//   drawIcon(ctx, id, x, y, size) draws the cached icon
//   iconURL(id, size)            → data URL (DOM <img>, tooltips)
//   hasIcon(id), ICON_IDS, SKILL_ICON_IDS, iconElement(id)
//
// Art style: element-tinted dark medallion background, a bevelled emblem silhouette (gradient fill, dark outline,
// inner shadow, specular sweep) over a soft element glow, vignette and a thin engraved rim. All shapes are authored in
// a 100×100 space and scaled.

const ELEM = {
  physical: { bg0: '#5a3420', bg1: '#0d0806', glow: '#ff8a2a', fill: ['#fbf7ef', '#b4aea4', '#4a4640'] },
  fire: { bg0: '#6a1a08', bg1: '#120403', glow: '#ff6a1a', fill: ['#fff6c8', '#ffa22a', '#b8240a'] },
  frost: { bg0: '#123a62', bg1: '#030912', glow: '#7fd0ff', fill: ['#ffffff', '#a8e4ff', '#2b64a8'] },
  lightning: { bg0: '#2c2468', bg1: '#060518', glow: '#b9a8ff', fill: ['#ffffff', '#fff7a0', '#9a88ff'] },
  shadow: { bg0: '#3a1858', bg1: '#080410', glow: '#b072ff', fill: ['#f6ecff', '#b88af2', '#4a2088'] },
  bone: { bg0: '#1a4430', bg1: '#030a06', glow: '#5fe0a0', fill: ['#fffbee', '#d6caa6', '#665c46'] },
  blood: { bg0: '#4a0a0a', bg1: '#0c0202', glow: '#ff3a2a', fill: ['#ffd0c0', '#e0302a', '#5a0806'] },
  gold: { bg0: '#4a3410', bg1: '#0c0802', glow: '#ffcf5a', fill: ['#fff8d8', '#f0c050', '#7a5410'] },
  holy: { bg0: '#4a4228', bg1: '#0c0a06', glow: '#fff2c0', fill: ['#ffffff', '#fff0c0', '#b09a5a'] },
  poison: { bg0: '#2a4410', bg1: '#060c02', glow: '#9adf50', fill: ['#f0ffd0', '#9adf50', '#2a5a10'] },
  iron: { bg0: '#2a2c30', bg1: '#08090a', glow: '#8a9098', fill: ['#e8e8e8', '#9a9ea4', '#3a3e44'] },
};

const STEEL = ['#fbf7ef', '#b4aea4', '#46423c'];
const FIRE = ['#fff6c8', '#ffa22a', '#b8240a'];
const ICE = ['#ffffff', '#a8e4ff', '#2b64a8'];
const BONE = ['#fffbee', '#d6caa6', '#5e5440'];
const VIOLET = ['#f6ecff', '#b88af2', '#4a2088'];
const STONE = ['#a49a8c', '#6a6258', '#2a2622'];
const SPECTRAL = ['#ffffff', '#cfeeff', '#5a8ab8'];

let K = 1; // device px per icon unit while drawing (shadowBlur / offsets are not affected by transforms)
const D2R = Math.PI / 180;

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
/** Place a local path at (x, y), rotated (deg), scaled. */
function place(local, x, y, deg = 0, s = 1) {
  const p = P();
  p.addPath(local, new DOMMatrix().translate(x, y).rotate(deg).scale(s));
  return p;
}
/** Tapered blade/flame tongue: base centre (x, y), height h, half width w, lean (x offset of the tip). */
function tongue(p, x, y, h, w, lean = 0) {
  p.moveTo(x - w, y);
  p.bezierCurveTo(x - w * 1.1, y - h * 0.45, x + lean - w * 0.5, y - h * 0.7, x + lean, y - h);
  p.bezierCurveTo(x + lean + w * 0.35, y - h * 0.62, x + w * 1.2, y - h * 0.4, x + w, y);
  p.quadraticCurveTo(x, y + w * 0.5, x - w, y);
  p.closePath();
  return p;
}
/** Zig-zag lightning polyline from a to b with n kinks (deterministic jitter from a seed). */
function zigzag(ax, ay, bx, by, n, amp, seed) {
  const pts = [ax, ay];
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  for (let i = 1; i < n; i++) {
    const t = i / n, j = ((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1) * 2 - 1;
    const o = (i % 2 ? 1 : -1) * amp * (0.55 + Math.abs(j) * 0.45);
    pts.push(ax + dx * t + nx * o, ay + dy * t + ny * o);
  }
  pts.push(bx, by);
  return pts;
}
function polyline(pts) { return poly(P(), pts, false); }

// ------------------------------------------------------------------------------------------------ paint helpers
function vgrad(ctx, cols, y0 = 12, y1 = 88) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  return g;
}
function rgrad(ctx, x, y, r0, r1, cols) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  return g;
}

/**
 * Bevelled emblem fill: glow halo, dark outline, gradient body, inner shadow rim, specular sweep.
 * o: {fill: [top, mid, bottom] | CanvasGradient, glow, blur, outline, lw, y0, y1, inner, hi}
 */
function paint(ctx, path, o = {}) {
  if (o.glow) {
    ctx.save();
    ctx.shadowColor = o.glow; ctx.shadowBlur = (o.blur ?? 9) * K;
    ctx.fillStyle = o.glow; ctx.globalAlpha = o.glowAlpha ?? 0.9;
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
    g.addColorStop(0, 'rgba(255,255,255,0.42)'); g.addColorStop(0.42, 'rgba(255,255,255,0.06)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 100, 100);
    ctx.restore();
  }
}

/** Stroked emblem (lightning, chains, hooks): glow, dark outline, coloured core, white-hot centre. */
function strokePaint(ctx, path, o = {}) {
  const w = o.w ?? 4;
  ctx.save();
  ctx.lineJoin = o.join || 'round'; ctx.lineCap = o.cap || 'round';
  if (o.glow) {
    ctx.shadowColor = o.glow; ctx.shadowBlur = (o.blur ?? 10) * K;
    ctx.strokeStyle = o.glow; ctx.lineWidth = w + 1.5; ctx.globalAlpha = 0.9; ctx.stroke(path);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  if (o.outline !== false) { ctx.strokeStyle = o.outline || 'rgba(6,4,3,0.9)'; ctx.lineWidth = w + (o.olw ?? 3.2); ctx.stroke(path); }
  ctx.strokeStyle = Array.isArray(o.color) ? vgrad(ctx, o.color, o.y0, o.y1) : (o.color || '#fff');
  ctx.lineWidth = w; ctx.stroke(path);
  if (o.core) { ctx.strokeStyle = o.core; ctx.lineWidth = Math.max(0.8, w * 0.38); ctx.stroke(path); }
  ctx.restore();
}

/** Additive soft glow blob. */
function glowBlob(ctx, x, y, r, color, alpha = 0.8) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = rgrad(ctx, x, y, 0, r, [color, hexA(color, 0.35), hexA(color, 0)]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
function hexA(hex, a) {
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
/** Additive filled path (flames, bursts). */
function addFill(ctx, path, fill, alpha = 1, blur = 0, glow = null) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  if (blur && glow) { ctx.shadowColor = glow; ctx.shadowBlur = blur * K; }
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.restore();
}
/** Short motion streaks (speed lines). */
function streaks(ctx, list, color = 'rgba(255,220,180,0.7)', w = 2) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [x1, y1, x2, y2, a] of list) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, hexA(color, 0)); g.addColorStop(1, color);
    ctx.globalAlpha = a ?? 1;
    ctx.strokeStyle = g; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();
}
function sparkle(ctx, x, y, r, color = '#fff') {
  const p = star(P(), x, y, 4, r, r * 0.22);
  addFill(ctx, p, color, 0.95, 4, color);
}
function dots(ctx, list, color, alpha = 0.9) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = color; ctx.globalAlpha = alpha;
  ctx.shadowColor = color; ctx.shadowBlur = 3 * K;
  for (const [x, y, r] of list) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ shared emblems
function skullPath(cx, cy, s = 1, open = 0) {
  // cranium + cheekbones + jaw as one silhouette (holes are painted separately)
  const p = P();
  const m = new DOMMatrix().translate(cx, cy).scale(s);
  const l = P();
  l.moveTo(-16, 4);
  l.bezierCurveTo(-20, -8, -16, -22, 0, -23);
  l.bezierCurveTo(16, -22, 20, -8, 16, 4);
  l.lineTo(13, 9); l.lineTo(11, 12 + open);
  l.lineTo(9, 18 + open); l.lineTo(-9, 18 + open);
  l.lineTo(-11, 12 + open); l.lineTo(-13, 9);
  l.closePath();
  p.addPath(l, m);
  return p;
}
function skullHoles(ctx, cx, cy, s = 1, eyeGlow = null, open = 0, drip = false) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(s, s);
  const eyes = P();
  if (drip) {
    // drooping, stretched sockets (wail)
    eyes.moveTo(-12, -6); eyes.bezierCurveTo(-12, -11, -4, -11, -3, -6); eyes.bezierCurveTo(-3, 0, -6, 6, -8, 7); eyes.bezierCurveTo(-11, 4, -12, -1, -12, -6);
    eyes.moveTo(12, -6); eyes.bezierCurveTo(12, -11, 4, -11, 3, -6); eyes.bezierCurveTo(3, 0, 6, 6, 8, 7); eyes.bezierCurveTo(11, 4, 12, -1, 12, -6);
  } else {
    ellipse(eyes, -6.5, -5, 4.6, 4, -0.2);
    ellipse(eyes, 6.5, -5, 4.6, 4, 0.2);
  }
  poly(eyes, [0, 1, -2.4, 6, 2.4, 6]);
  ctx.fillStyle = '#0a0606'; ctx.fill(eyes);
  if (eyeGlow) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = eyeGlow; ctx.shadowBlur = 6 * K * s; ctx.fillStyle = eyeGlow;
    ctx.beginPath(); ctx.arc(-6.5, drip ? -3 : -5, 1.7, 0, 7); ctx.arc(6.5, drip ? -3 : -5, 1.7, 0, 7); ctx.fill(); ctx.restore();
  }
  // teeth / mouth
  if (open > 2) {
    const m = P(); ellipse(m, 0, 13 + open * 0.55, 6, 3 + open * 0.55);
    ctx.fillStyle = '#0a0606'; ctx.fill(m);
  } else {
    ctx.strokeStyle = 'rgba(20,14,10,0.85)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-8, 13); ctx.lineTo(8, 13);
    for (let i = -6; i <= 6; i += 3) { ctx.moveTo(i, 10.5); ctx.lineTo(i, 17); }
    ctx.stroke();
  }
  ctx.restore();
}
function boneShard(len, w, seed = 1) {
  // a splintered bone: knobbed base joint, slightly bent shaft, broken jagged tip (pointing up, base at 0,0)
  const p = P();
  const j = (i) => ((Math.sin(seed * 31.7 + i * 17.3) * 9999) % 1) * 0.5;
  p.moveTo(-w * 1.6, 2);
  p.bezierCurveTo(-w * 2.3, -2, -w * 1.6, -w * 2.2, -w * 0.8, -w * 1.6);
  p.lineTo(-w * 0.75, -len * 0.55);
  p.lineTo(-w * (0.9 + j(1)), -len * 0.78);
  p.lineTo(-w * 0.2, -len * 0.86);
  p.lineTo(w * 0.1, -len);
  p.lineTo(w * (0.55 + j(2)), -len * 0.84);
  p.lineTo(w * 0.25, -len * 0.76);
  p.lineTo(w * 0.85, -len * 0.62);
  p.lineTo(w * 0.8, -w * 1.6);
  p.bezierCurveTo(w * 1.6, -w * 2.2, w * 2.3, -2, w * 1.6, 2);
  p.bezierCurveTo(w * 1.2, w * 1.4, -w * 1.2, w * 1.4, -w * 1.6, 2);
  p.closePath();
  return p;
}
function flame(x, y, h, w, lean = 0) {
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
function fireFill(ctx, x, y, r) { return rgrad(ctx, x, y, 0, r, ['#fffbe0', '#ffd860', '#ff8a1a', '#c8300a', 'rgba(140,20,4,0.9)']); }
function lightningBolt(ctx, pts, o = {}) {
  const path = polyline(pts);
  strokePaint(ctx, path, { w: o.w ?? 3.4, color: o.color || '#fff7b0', core: '#ffffff', glow: o.glow || '#b9a8ff', blur: 12, olw: 2.4, outline: 'rgba(20,10,40,0.85)', join: 'miter', cap: 'round' });
}

// ------------------------------------------------------------------------------------------------ skill icons
const ART = {
  // ======================================================================= IRONCLAD (steel + ember)
  sunder(ctx) {
    // a blazing crescent arc behind a heavy cleaving blade
    const arc = P();
    arc.moveTo(14, 66);
    arc.bezierCurveTo(10, 30, 46, 6, 84, 22);
    arc.bezierCurveTo(52, 18, 26, 38, 22, 72);
    arc.closePath();
    addFill(ctx, arc, vgrad(ctx, ['#fffbe0', '#ffb040', '#ff5a10'], 10, 70), 0.95, 10, '#ff7a20');
    const blade = P();
    // greatsword, tip up, in local coords
    blade.moveTo(0, -46); blade.lineTo(8, -34); blade.lineTo(8, 14); blade.lineTo(-8, 14); blade.lineTo(-8, -34); blade.closePath();
    const guard = P(); rrect(guard, -19, 14, 38, 7, 2.5);
    const grip = P(); rrect(grip, -3.6, 21, 7.2, 14, 1.5);
    const pommel = P(); circle(pommel, 0, 39, 5);
    const r = 38;
    paint(ctx, place(blade, 54, 50, r), { fill: STEEL, glow: '#ff9a40', blur: 7, glowAlpha: 0.5 });
    // fuller
    ctx.save(); ctx.translate(54, 50); ctx.rotate(r * D2R);
    ctx.strokeStyle = 'rgba(40,36,32,0.7)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(1.6, -33); ctx.lineTo(1.6, 10); ctx.stroke();
    ctx.restore();
    paint(ctx, place(guard, 54, 50, r), { fill: ['#e8c890', '#a0703a', '#4a2a10'] });
    paint(ctx, place(grip, 54, 50, r), { fill: ['#6a4a30', '#3a2414', '#1a0e06'], hi: false });
    paint(ctx, place(pommel, 54, 50, r), { fill: ['#f0d8a0', '#a0703a', '#4a2a10'] });
    sparkle(ctx, 80, 18, 7, '#fff2c0');
  },

  bulwarkRush(ctx) {
    streaks(ctx, [[2, 36, 30, 36, 0.8], [0, 50, 26, 50, 1], [4, 64, 30, 64, 0.8], [10, 76, 32, 74, 0.5]], 'rgba(255,200,140,0.85)', 3);
    const sh = P();
    sh.moveTo(30, 20); sh.quadraticCurveTo(54, 14, 80, 20);
    sh.lineTo(80, 46); sh.bezierCurveTo(80, 66, 66, 80, 55, 88);
    sh.bezierCurveTo(44, 80, 30, 66, 30, 46); sh.closePath();
    const s = place(sh, 0, 0, 0);
    paint(ctx, s, { fill: STEEL, glow: '#ff8a2a', blur: 8, glowAlpha: 0.55 });
    // inner border + boss
    const inner = P();
    inner.moveTo(36, 25); inner.quadraticCurveTo(55, 20, 74, 25); inner.lineTo(74, 46);
    inner.bezierCurveTo(74, 62, 63, 74, 55, 81); inner.bezierCurveTo(47, 74, 36, 62, 36, 46); inner.closePath();
    ctx.save(); ctx.fillStyle = vgrad(ctx, ['#5a2a14', '#3a1a0c', '#1a0a04'], 20, 85); ctx.fill(inner);
    ctx.strokeStyle = 'rgba(255,220,180,0.25)'; ctx.lineWidth = 1; ctx.stroke(inner); ctx.restore();
    // ember chevron emblem
    const chev = poly(P(), [42, 38, 55, 52, 68, 38, 68, 47, 55, 61, 42, 47]);
    paint(ctx, chev, { fill: ['#fff2c0', '#ffa030', '#c04010'], glow: '#ff7a20', blur: 8, lw: 1.4 });
    // rivets
    for (const [x, y] of [[34, 24], [76, 24], [33, 44], [77, 44], [55, 84]]) {
      ctx.fillStyle = '#d8d0c4'; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill();
    }
    sparkle(ctx, 86, 30, 6, '#ffe0a0'); sparkle(ctx, 88, 58, 4.5, '#ffd080'); sparkle(ctx, 84, 74, 3.5, '#ffc070');
  },

  ironCyclone(ctx) {
    // motion swirl
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255,${150 + i * 30},${60 + i * 30},${0.6 - i * 0.14})`;
      ctx.lineWidth = 3.4 - i * 0.7; ctx.lineCap = 'round';
      ctx.shadowColor = '#ff7a20'; ctx.shadowBlur = 6 * K;
      ctx.beginPath(); ctx.arc(50, 50, 44 - i * 7, (i * 120 + 10) * D2R, (i * 120 + 150) * D2R); ctx.stroke();
      ctx.beginPath(); ctx.arc(50, 50, 44 - i * 7, (i * 120 + 190) * D2R, (i * 120 + 300) * D2R); ctx.stroke();
    }
    ctx.restore();
    glowBlob(ctx, 50, 50, 26, '#ff9a40', 0.45);
    const blade = P();
    blade.moveTo(-8, -6);
    blade.bezierCurveTo(-9, -26, 6, -42, 36, -44);
    blade.bezierCurveTo(20, -32, 14, -20, 10, -4);
    blade.closePath();
    for (let i = 0; i < 3; i++) paint(ctx, place(blade, 50, 50, i * 120), { fill: STEEL, glow: '#ff9a40', blur: 7, glowAlpha: 0.55, lw: 2 });
    // edge glints
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(50, 50); ctx.rotate(i * 120 * D2R); ctx.beginPath(); ctx.moveTo(-5, -12); ctx.bezierCurveTo(-5, -28, 8, -40, 30, -42); ctx.stroke(); ctx.restore(); }
    ctx.restore();
    const hub = circle(P(), 50, 50, 10);
    paint(ctx, hub, { fill: ['#e8c890', '#a0703a', '#4a2a10'] });
    ctx.fillStyle = '#2a1a0c'; ctx.beginPath(); ctx.arc(50, 50, 3.4, 0, 7); ctx.fill();
  },

  skyfall(ctx) {
    // ground + glowing impact cracks
    ctx.save();
    ctx.fillStyle = vgrad(ctx, ['#3a2a20', '#1a120c'], 72, 100);
    ctx.fillRect(0, 74, 100, 26);
    ctx.restore();
    const cracks = P();
    for (const [x, y] of [[8, 96], [24, 86], [80, 88], [94, 98], [50, 99], [64, 96]]) { cracks.moveTo(50, 77); cracks.lineTo((50 + x) / 2 + 3, (77 + y) / 2 + 2); cracks.lineTo(x, y); }
    strokePaint(ctx, cracks, { w: 1.8, color: '#ffb040', core: '#fff0c0', glow: '#ff6a10', blur: 8, olw: 1.4 });
    // shock dome
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,170,80,0.85)'; ctx.lineWidth = 3; ctx.shadowColor = '#ff7a20'; ctx.shadowBlur = 8 * K;
    ctx.beginPath(); ctx.ellipse(50, 76, 38, 10, 0, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,160,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(50, 76, 26, 6, 0, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.restore();
    glowBlob(ctx, 50, 74, 22, '#ffb050', 0.8);
    // falling streaks
    streaks(ctx, [[30, 0, 34, 30, 0.6], [70, 0, 66, 30, 0.6], [42, 2, 44, 22, 0.8], [58, 2, 56, 22, 0.8]], 'rgba(255,230,190,0.9)', 2.4);
    // warhammer coming down
    const handle = P(); rrect(handle, 46.5, 4, 7, 50, 2);
    paint(ctx, handle, { fill: ['#7a5432', '#4a3018', '#22140a'], hi: false, lw: 1.8 });
    const head = P();
    head.moveTo(26, 50); head.lineTo(74, 50); head.lineTo(78, 56); head.lineTo(78, 66); head.lineTo(74, 72);
    head.lineTo(26, 72); head.lineTo(22, 66); head.lineTo(22, 56); head.closePath();
    paint(ctx, head, { fill: STEEL, glow: '#ff8a2a', blur: 8, glowAlpha: 0.6 });
    ctx.fillStyle = 'rgba(60,40,30,0.55)'; ctx.fillRect(44, 50, 12, 22);
    ctx.strokeStyle = 'rgba(255,190,120,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(44, 50, 12, 22);
  },

  warCry(ctx) {
    // sound waves
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(255,${160 + i * 25},70,${0.9 - i * 0.25})`; ctx.lineWidth = 3.2 - i * 0.6;
      ctx.shadowColor = '#ff7a20'; ctx.shadowBlur = 6 * K;
      ctx.beginPath(); ctx.arc(50, 56, 32 + i * 9, -0.55 + Math.PI, 0.55 + Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(50, 56, 32 + i * 9, -0.55, 0.55); ctx.stroke();
    }
    ctx.restore();
    // horns
    const hornL = P();
    hornL.moveTo(34, 44); hornL.bezierCurveTo(20, 44, 10, 32, 12, 12);
    hornL.bezierCurveTo(18, 26, 26, 32, 38, 34); hornL.closePath();
    const hornR = P(); hornR.addPath(hornL, new DOMMatrix().translate(100, 0).scale(-1, 1));
    paint(ctx, hornL, { fill: BONE, lw: 2 }); paint(ctx, hornR, { fill: BONE, lw: 2 });
    // helm
    const helm = P();
    helm.moveTo(32, 50); helm.bezierCurveTo(30, 26, 40, 18, 50, 18); helm.bezierCurveTo(60, 18, 70, 26, 68, 50);
    helm.lineTo(66, 76); helm.lineTo(56, 86); helm.lineTo(44, 86); helm.lineTo(34, 76); helm.closePath();
    paint(ctx, helm, { fill: STEEL, glow: '#ff8a2a', blur: 8, glowAlpha: 0.5 });
    // T visor (glowing)
    const visor = P();
    visor.moveTo(36, 46); visor.lineTo(64, 46); visor.lineTo(64, 52); visor.lineTo(53.5, 52); visor.lineTo(53.5, 78); visor.lineTo(46.5, 78); visor.lineTo(46.5, 52); visor.lineTo(36, 52); visor.closePath();
    ctx.fillStyle = '#120806'; ctx.fill(visor);
    addFill(ctx, visor, 'rgba(255,120,40,0.55)', 1, 6, '#ff6a10');
    // crest ridge
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(50, 20); ctx.lineTo(50, 44); ctx.stroke();
  },

  earthsplitter(ctx) {
    // magma fissure between two heaved slabs
    const crack = poly(P(), [40, 100, 46, 82, 42, 70, 50, 56, 47, 44, 54, 30, 56, 18, 58, 32, 55, 44, 60, 56, 54, 70, 60, 82, 62, 100]);
    addFill(ctx, crack, vgrad(ctx, ['#fff2b0', '#ffa020', '#d03008'], 18, 100), 1, 14, '#ff5a10');
    glowBlob(ctx, 52, 64, 30, '#ff7a20', 0.55);
    const slabL = poly(P(), [0, 62, 18, 54, 34, 58, 44, 66, 40, 76, 46, 86, 38, 100, 0, 100]);
    const slabR = poly(P(), [100, 58, 84, 50, 68, 56, 58, 64, 62, 76, 58, 88, 64, 100, 100, 100]);
    paint(ctx, slabL, { fill: STONE, y0: 50, y1: 100, lw: 2 });
    paint(ctx, slabR, { fill: STONE, y0: 50, y1: 100, lw: 2 });
    // flying rocks
    const rocks = [[30, 36, 6, 10], [72, 30, 7, -20], [44, 18, 4, 30], [84, 40, 4, 0], [20, 46, 3.5, 40]];
    for (const [x, y, r, rot] of rocks) {
      const rk = place(poly(P(), [-r, -r * 0.4, -r * 0.3, -r, r * 0.8, -r * 0.6, r, r * 0.3, r * 0.2, r, -r * 0.8, r * 0.6]), x, y, rot);
      paint(ctx, rk, { fill: STONE, lw: 1.3, glow: '#ff6a10', blur: 5, glowAlpha: 0.5 });
    }
    // edge glow on the slabs' lips
    const lip = polyline([34, 58, 44, 66, 40, 76, 46, 86]);
    strokePaint(ctx, lip, { w: 1.4, color: '#ffb040', glow: '#ff6a10', outline: false, blur: 6 });
    const lip2 = polyline([68, 56, 58, 64, 62, 76, 58, 88]);
    strokePaint(ctx, lip2, { w: 1.4, color: '#ffb040', glow: '#ff6a10', outline: false, blur: 6 });
  },

  chainHook(ctx) {
    // chain links from the top-left down to the hook's eye
    const links = [];
    for (let i = 0; i < 5; i++) {
      const t = i / 4, x = 14 + t * 44, y = 8 + t * 20;
      links.push([x, y, i % 2 ? 0 : 1]);
    }
    for (const [x, y, flat] of links) {
      const l = P();
      if (flat) ellipse(l, x, y, 7, 4.2, 0.42); else ellipse(l, x, y, 6.5, 1.8, 0.42);
      strokePaint(ctx, l, { w: flat ? 2.6 : 3.2, color: ['#f0ece4', '#8a8680'], olw: 2.4, y0: y - 6, y1: y + 6 });
    }
    // hook: shank + curve + barb (stroked), then the barb point filled
    const hook = P();
    hook.moveTo(62, 32); hook.lineTo(62, 62);
    hook.bezierCurveTo(62, 84, 30, 86, 30, 64);
    strokePaint(ctx, hook, { w: 8, color: STEEL, olw: 3.4, glow: '#ff8a2a', blur: 9, y0: 30, y1: 88 });
    const barb = poly(P(), [24, 66, 30, 46, 37, 64]);
    paint(ctx, barb, { fill: STEEL, lw: 1.8 });
    const eye = P(); ellipse(eye, 62, 30, 5.5, 4.5);
    strokePaint(ctx, eye, { w: 3, color: ['#f0ece4', '#8a8680'], olw: 2.4, y0: 25, y1: 35 });
    // ember glint on the point
    sparkle(ctx, 30, 46, 6, '#ffe0a0');
  },

  anvilDrop(ctx) {
    // impact ring on the ground
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,170,80,0.9)'; ctx.lineWidth = 2.6; ctx.shadowColor = '#ff7a20'; ctx.shadowBlur = 8 * K;
    ctx.beginPath(); ctx.ellipse(50, 88, 34, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(50, 88, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
    streaks(ctx, [[24, 0, 24, 26, 0.7], [76, 0, 76, 24, 0.7], [38, 0, 38, 18, 0.9], [62, 0, 62, 18, 0.9], [50, 0, 50, 14, 0.6]], 'rgba(190,230,255,0.95)', 2.4);
    const anvil = P();
    anvil.moveTo(8, 38); anvil.bezierCurveTo(16, 33, 24, 30, 32, 30);
    anvil.lineTo(86, 30); anvil.lineTo(88, 34); anvil.lineTo(88, 44); anvil.lineTo(70, 46);
    anvil.bezierCurveTo(64, 50, 62, 56, 62, 60); anvil.lineTo(74, 66); anvil.lineTo(76, 76); anvil.lineTo(24, 76); anvil.lineTo(26, 66);
    anvil.lineTo(38, 60); anvil.bezierCurveTo(38, 54, 36, 49, 30, 46); anvil.bezierCurveTo(22, 44, 14, 42, 8, 38); anvil.closePath();
    paint(ctx, anvil, { fill: SPECTRAL, glow: '#8fd8ff', blur: 12, glowAlpha: 0.75 });
    // face line + rune
    ctx.strokeStyle = 'rgba(30,60,90,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(32, 36); ctx.lineTo(86, 36); ctx.stroke();
    const rune = poly(P(), [50, 50, 56, 58, 50, 66, 44, 58]);
    addFill(ctx, rune, 'rgba(255,170,80,0.95)', 1, 6, '#ff8a2a');
  },

  wrathOfIron(ctx) {
    // radiant burst
    const rays = P();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, a1 = a - 0.09, a2 = a + 0.09, r = i % 2 ? 44 : 50;
      rays.moveTo(50, 46); rays.lineTo(50 + Math.cos(a1) * r, 46 + Math.sin(a1) * r); rays.lineTo(50 + Math.cos(a2) * r, 46 + Math.sin(a2) * r); rays.closePath();
    }
    addFill(ctx, rays, rgrad(ctx, 50, 46, 4, 50, ['#fff6d0', '#ffb040', 'rgba(255,90,16,0)']), 0.95);
    glowBlob(ctx, 50, 46, 26, '#ffc060', 0.7);
    // gauntlet fist
    const cuff = poly(P(), [36, 70, 64, 70, 68, 96, 32, 96]);
    paint(ctx, cuff, { fill: STEEL, y0: 68, y1: 98, lw: 2 });
    ctx.strokeStyle = 'rgba(40,30,24,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(34, 80); ctx.lineTo(66, 80); ctx.moveTo(33, 88); ctx.lineTo(67, 88); ctx.stroke();
    const fist = P();
    fist.moveTo(30, 44); fist.bezierCurveTo(30, 34, 36, 30, 42, 30); fist.lineTo(66, 30);
    fist.bezierCurveTo(72, 30, 74, 36, 74, 42); fist.lineTo(72, 62); fist.bezierCurveTo(70, 70, 64, 72, 58, 72);
    fist.lineTo(40, 72); fist.bezierCurveTo(32, 72, 28, 64, 28, 58); fist.closePath();
    paint(ctx, fist, { fill: STEEL, glow: '#ff8a2a', blur: 10, glowAlpha: 0.6 });
    // knuckle plates + finger grooves
    ctx.strokeStyle = 'rgba(30,24,20,0.75)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const x of [42, 52, 62]) { ctx.moveTo(x, 31); ctx.lineTo(x, 46); }
    ctx.moveTo(30, 46); ctx.lineTo(73, 46);
    ctx.moveTo(30, 52); ctx.bezierCurveTo(40, 58, 46, 56, 50, 62);
    ctx.stroke();
    for (const x of [36, 47, 57, 68]) { ctx.fillStyle = 'rgba(255,200,140,0.85)'; ctx.beginPath(); ctx.arc(x, 38, 1.5, 0, 7); ctx.fill(); }
  },

  // ======================================================================= HEXWEAVER (elements)
  cinderBolt(ctx) {
    const tail = P();
    tail.moveTo(62, 22);
    tail.bezierCurveTo(46, 30, 30, 50, 10, 90);
    tail.bezierCurveTo(26, 64, 40, 58, 52, 56);
    tail.bezierCurveTo(44, 62, 36, 72, 24, 86);
    tail.bezierCurveTo(44, 66, 60, 60, 74, 48);
    tail.closePath();
    addFill(ctx, tail, vgrad(ctx, ['#ffe680', '#ff7a1a', 'rgba(170,30,6,0.2)'], 20, 92), 0.95, 10, '#ff5a10');
    glowBlob(ctx, 64, 36, 30, '#ff8a2a', 0.8);
    const ball = circle(P(), 64, 36, 15);
    ctx.save(); ctx.shadowColor = '#ff6a10'; ctx.shadowBlur = 14 * K; ctx.fillStyle = fireFill(ctx, 60, 32, 18); ctx.fill(ball); ctx.restore();
    // flame licks on the ball
    const lick = flame(64, 24, 16, 9, 6);
    addFill(ctx, place(lick, 0, 0, 0), 'rgba(255,220,120,0.7)', 1);
    dots(ctx, [[30, 50, 1.6], [22, 66, 1.3], [44, 74, 1.2], [80, 22, 1.4], [38, 40, 1.1], [16, 78, 1]], '#ffc060');
  },

  rimeBurst(ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(140,210,255,0.75)'; ctx.lineWidth = 2.5; ctx.shadowColor = '#7fd0ff'; ctx.shadowBlur = 10 * K;
    ctx.beginPath(); ctx.arc(50, 50, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    glowBlob(ctx, 50, 50, 34, '#9fe0ff', 0.55);
    // outer shards
    const sh = P();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12, c = Math.cos(a), s = Math.sin(a), r0 = 30, r1 = i % 2 ? 42 : 46;
      sh.moveTo(50 + c * r0 - s * 3, 50 + s * r0 + c * 3); sh.lineTo(50 + c * r1, 50 + s * r1); sh.lineTo(50 + c * r0 + s * 3, 50 + s * r0 - c * 3); sh.closePath();
    }
    paint(ctx, sh, { fill: ICE, lw: 1.3, glow: '#7fd0ff', blur: 6, glowAlpha: 0.6 });
    // snowflake
    const fl = P();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      fl.moveTo(50, 50); fl.lineTo(50 + c * 26, 50 + s * 26);
      for (const [d, l] of [[11, 8], [18, 6]]) {
        const bx = 50 + c * d, by = 50 + s * d;
        for (const sg of [-1, 1]) {
          const b = a + sg * 0.85;
          fl.moveTo(bx, by); fl.lineTo(bx + Math.cos(b) * l, by + Math.sin(b) * l);
        }
      }
    }
    strokePaint(ctx, fl, { w: 3.6, color: ['#ffffff', '#c8ecff', '#6aa8e0'], core: '#ffffff', glow: '#7fd0ff', blur: 8, olw: 2.6, outline: 'rgba(4,16,34,0.9)' });
    const hex = star(P(), 50, 50, 6, 7, 7, 0);
    paint(ctx, hex, { fill: ICE, lw: 1.4 });
  },

  arcLash(ctx) {
    glowBlob(ctx, 50, 50, 46, '#8a78ff', 0.35);
    const nodes = [[16, 78], [50, 26], [86, 60], [62, 88]];
    lightningBolt(ctx, zigzag(16, 78, 50, 26, 6, 6, 1.3));
    lightningBolt(ctx, zigzag(50, 26, 86, 60, 5, 6, 2.1));
    lightningBolt(ctx, zigzag(86, 60, 62, 88, 3, 4, 3.7), { w: 2.6 });
    // forks
    lightningBolt(ctx, zigzag(36, 50, 18, 36, 3, 3, 4.4), { w: 1.8 });
    lightningBolt(ctx, zigzag(70, 42, 84, 22, 3, 3, 5.2), { w: 1.8 });
    for (const [x, y] of nodes) {
      glowBlob(ctx, x, y, 12, '#fff6a0', 0.9);
      const n = circle(P(), x, y, 4.5);
      paint(ctx, n, { fill: ['#ffffff', '#fff6a0', '#b0a0ff'], lw: 1.4, hi: false });
    }
  },

  veilStep(ctx) {
    // swirling veil portal
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(${190 - i * 20},${110 + i * 12},255,${0.9 - i * 0.18})`; ctx.lineWidth = 4 - i * 0.7;
      ctx.shadowColor = '#b072ff'; ctx.shadowBlur = 9 * K;
      ctx.beginPath(); ctx.ellipse(70, 52, 20 - i * 4, 38 - i * 7, 0.12, (i * 70) * D2R, (i * 70 + 260) * D2R); ctx.stroke();
    }
    ctx.restore();
    glowBlob(ctx, 70, 52, 24, '#c08aff', 0.7);
    // hooded, cloaked figure stepping out of the veil + two fading after-images
    const fig = P();
    fig.moveTo(0, -32);
    fig.bezierCurveTo(9, -30, 13, -20, 10, -9);
    fig.bezierCurveTo(17, -2, 22, 16, 18, 32);
    fig.lineTo(11, 27); fig.lineTo(6, 33); fig.lineTo(0, 27); fig.lineTo(-6, 33); fig.lineTo(-12, 27); fig.lineTo(-18, 31);
    fig.bezierCurveTo(-21, 14, -16, -2, -10, -9);
    fig.bezierCurveTo(-13, -20, -9, -30, 0, -32);
    fig.closePath();
    const echo = (x, a) => { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = vgrad(ctx, ['#d8b8ff', '#7a48c0', 'rgba(60,20,110,0)'], 20, 90); ctx.fill(place(fig, x, 54)); ctx.restore(); };
    echo(18, 0.22); echo(33, 0.42);
    paint(ctx, place(fig, 50, 54), { fill: VIOLET, glow: '#b072ff', blur: 10, glowAlpha: 0.75 });
    // dark face in the hood with burning eyes
    const face = P(); ellipse(face, 50, 38, 5.2, 6.4);
    ctx.fillStyle = '#0c0614'; ctx.fill(face);
    dots(ctx, [[48, 38, 1.2], [52.4, 38, 1.2]], '#e8c8ff', 1);
    // cloak fold lines
    ctx.save(); ctx.strokeStyle = 'rgba(40,10,70,0.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(46, 50); ctx.lineTo(42, 84); ctx.moveTo(54, 50); ctx.lineTo(58, 84); ctx.stroke(); ctx.restore();
    dots(ctx, [[14, 40, 1.4], [24, 70, 1.2], [10, 60, 1], [30, 28, 1.1], [36, 88, 1.2]], '#d0a8ff');
  },

  pyreLine(ctx) {
    ctx.fillStyle = vgrad(ctx, ['#2a1408', '#120804'], 78, 100);
    ctx.fillRect(0, 80, 100, 20);
    glowBlob(ctx, 50, 78, 44, '#ff6a1a', 0.55);
    const hs = [[14, 34, 8, -3], [32, 52, 10, 4], [50, 62, 11, -2], [68, 50, 10, 3], [86, 36, 8, -4]];
    for (const [x, h, w, lean] of hs) {
      const f = flame(x, 82, h, w, lean);
      addFill(ctx, f, vgrad(ctx, ['#ffe070', '#ff7a1a', '#b81e06'], 82 - h, 84), 1, 10, '#ff5a10');
      const fi = flame(x, 82, h * 0.6, w * 0.55, lean * 0.6);
      addFill(ctx, fi, vgrad(ctx, ['#ffffff', '#fff0a0', '#ffb040'], 82 - h * 0.6, 84), 0.9);
    }
    // line of embers along the ground
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = vgrad(ctx, ['#ffd060', '#ff5a10'], 80, 86); ctx.fillRect(4, 80, 92, 4); ctx.restore();
    dots(ctx, [[22, 30, 1.3], [44, 16, 1.5], [62, 20, 1.2], [78, 30, 1.3], [56, 8, 1]], '#ffb040');
  },

  emberComet(ctx) {
    const tail = P();
    tail.moveTo(98, 2); tail.lineTo(52, 50); tail.lineTo(28, 68); tail.lineTo(44, 44); tail.closePath();
    const tail2 = P(); tail2.moveTo(100, 14); tail2.lineTo(30, 66); tail2.lineTo(86, 0); tail2.closePath();
    addFill(ctx, tail2, vgrad(ctx, ['rgba(255,90,16,0)', 'rgba(255,110,20,0.55)', '#ff8a2a'], 0, 70), 0.9);
    addFill(ctx, tail, vgrad(ctx, ['rgba(255,220,120,0)', '#ffd070', '#fff6d0'], 0, 66), 0.95, 10, '#ff6a10');
    glowBlob(ctx, 36, 64, 30, '#ff8a2a', 0.85);
    const rock = poly(P(), [22, 58, 30, 48, 42, 50, 50, 60, 48, 72, 38, 80, 26, 76, 20, 68]);
    paint(ctx, rock, { fill: ['#5a4030', '#2a1a10', '#120a06'], glow: '#ff6a10', blur: 12, glowAlpha: 0.9, y0: 48, y1: 80 });
    const cracks = polyline([26, 62, 34, 64, 38, 58, 46, 64, 40, 72, 30, 72]);
    strokePaint(ctx, cracks, { w: 1.6, color: '#ffb040', core: '#fff0c0', glow: '#ff6a10', outline: false, blur: 6 });
    dots(ctx, [[14, 86, 1.6], [50, 86, 1.4], [10, 72, 1.2], [56, 76, 1.1], [62, 40, 1.2], [70, 30, 1]], '#ffc060');
  },

  iceSpear(ctx) {
    glowBlob(ctx, 66, 34, 30, '#8fd8ff', 0.65);
    const wake = P(); wake.moveTo(4, 96); wake.lineTo(50, 40); wake.lineTo(60, 50); wake.closePath();
    addFill(ctx, wake, vgrad(ctx, ['rgba(160,220,255,0.75)', 'rgba(90,160,255,0)'], 40, 96), 0.8);
    const spear = P();
    spear.moveTo(0, -50); spear.lineTo(9, -24); spear.lineTo(4, 34); spear.lineTo(0, 42); spear.lineTo(-4, 34); spear.lineTo(-9, -24); spear.closePath();
    paint(ctx, place(spear, 50, 50, 45, 0.98), { fill: ICE, glow: '#7fd0ff', blur: 10, glowAlpha: 0.9, lw: 1.8 });
    ctx.save(); ctx.translate(50, 50); ctx.rotate(45 * D2R); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, 34); ctx.moveTo(-8, -23); ctx.lineTo(0, -16); ctx.lineTo(8, -23); ctx.stroke(); ctx.restore();
    dots(ctx, [[84, 34, 1.5], [66, 12, 1.2], [30, 58, 1.3], [46, 76, 1.1], [20, 70, 1]], '#d0f0ff');
  },

  threadWard(ctx) {
    glowBlob(ctx, 50, 50, 42, '#9a6aff', 0.55);
    const sh = P();
    sh.moveTo(50, 10); sh.lineTo(82, 21); sh.lineTo(80, 52); sh.quadraticCurveTo(74, 78, 50, 91); sh.quadraticCurveTo(26, 78, 20, 52); sh.lineTo(18, 21); sh.closePath();
    paint(ctx, sh, { fill: ['#6a4ab0', '#33205e', '#160c2c'], glow: '#b088ff', blur: 10, glowAlpha: 0.8, lw: 2, y0: 10, y1: 91 });
    ctx.save(); ctx.clip(sh); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.5;
    for (let i = -5; i <= 5; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(190,150,255,0.5)' : 'rgba(255,214,140,0.5)';
      ctx.beginPath(); ctx.moveTo(50 + i * 13 - 30, 6); ctx.lineTo(50 + i * 13 + 30, 94); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(50 + i * 13 + 30, 6); ctx.lineTo(50 + i * 13 - 30, 94); ctx.stroke();
    }
    ctx.restore();
    glowBlob(ctx, 50, 48, 13, '#ffe0a0', 0.9);
  },

  lightningStitch(ctx) {
    glowBlob(ctx, 50, 82, 30, '#b0c8ff', 0.8);
    lightningBolt(ctx, zigzag(58, 2, 50, 84, 6, 9, 2.3), { w: 6 });
    lightningBolt(ctx, zigzag(50, 84, 22, 92, 3, 3, 1.3), { w: 2 });
    lightningBolt(ctx, zigzag(50, 84, 80, 90, 3, 3, 3.7), { w: 2 });
    ctx.save(); ctx.strokeStyle = 'rgba(200,220,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(50, 84, 30, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    dots(ctx, [[30, 70, 1.5], [70, 66, 1.4], [38, 54, 1.1], [66, 40, 1.1]], '#fff6a0');
  },

  shardstorm(ctx) {
    glowBlob(ctx, 20, 80, 26, '#8fd8ff', 0.6);
    const shard = P();
    shard.moveTo(0, 0); shard.lineTo(5, -14); shard.lineTo(0, -62); shard.lineTo(-5, -14); shard.closePath();
    const angs = [10, 28, 45, 62, 80], lens = [0.78, 0.92, 1.05, 0.92, 0.78];
    angs.forEach((a, i) => {
      const s = place(shard, 18, 82, a, lens[i]);
      paint(ctx, s, { fill: ICE, glow: '#7fd0ff', blur: 8, glowAlpha: 0.7, lw: 1.6 });
    });
    // facet lines
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.8;
    angs.forEach((a, i) => {
      ctx.save(); ctx.translate(18, 82); ctx.rotate(a * D2R); ctx.scale(lens[i], lens[i]);
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -58); ctx.stroke(); ctx.restore();
    });
    ctx.restore();
    dots(ctx, [[60, 30, 1.5], [76, 46, 1.2], [44, 18, 1.2], [84, 62, 1.4], [70, 14, 1], [88, 30, 1.1]], '#d0f0ff');
  },

  stormcall(ctx) {
    // bolts first (under the cloud)
    lightningBolt(ctx, zigzag(36, 34, 22, 92, 5, 5, 1.7), { w: 3 });
    lightningBolt(ctx, zigzag(62, 34, 74, 90, 5, 5, 2.9), { w: 3.4 });
    lightningBolt(ctx, zigzag(50, 36, 48, 70, 3, 3, 4.1), { w: 1.8 });
    glowBlob(ctx, 22, 90, 12, '#fff6a0', 0.9); glowBlob(ctx, 74, 88, 14, '#fff6a0', 0.9);
    const cloud = P();
    for (const [x, y, r] of [[22, 30, 13], [38, 22, 16], [58, 20, 17], [76, 28, 14], [48, 34, 14], [30, 36, 10], [68, 36, 11]]) circle(cloud, x, y, r);
    ctx.save();
    ctx.shadowColor = '#8a78ff'; ctx.shadowBlur = 10 * K;
    ctx.fillStyle = vgrad(ctx, ['#9a94b8', '#4a4468', '#1e1a30'], 4, 48);
    ctx.fill(cloud);
    ctx.restore();
    ctx.save(); ctx.clip(cloud);
    ctx.fillStyle = rgrad(ctx, 50, 4, 2, 40, ['rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']); ctx.fillRect(0, 0, 100, 50);
    glowBlob(ctx, 56, 38, 16, '#fff2a0', 0.55);
    ctx.restore();
  },

  heavensBreak(ctx) {
    // the sky cracks open and comets rain down
    glowBlob(ctx, 50, 96, 56, '#ff7a20', 0.65);
    const crack = polyline([0, 16, 14, 10, 24, 18, 38, 6, 52, 14, 64, 4, 78, 12, 100, 6]);
    strokePaint(ctx, crack, { w: 3.2, color: '#fff0c0', core: '#ffffff', glow: '#ffb040', blur: 14, outline: false });
    const branches = polyline([38, 6, 42, 0]); strokePaint(ctx, branches, { w: 1.6, color: '#fff0c0', glow: '#ffb040', outline: false });
    const comets = [[74, 40, 1.25], [44, 54, 1.4], [20, 40, 0.95], [64, 76, 1.1], [30, 80, 0.8]];
    for (const [x, y, s] of comets) {
      const t = P(); t.moveTo(x + 3.5 * s, y - 4.5 * s); t.lineTo(x + 26 * s, y - 30 * s); t.lineTo(x - 4.5 * s, y + 1.5 * s); t.closePath();
      addFill(ctx, t, vgrad(ctx, ['rgba(255,140,30,0)', '#ffb040'], y - 30 * s, y), 0.95, 7, '#ff6a10');
      glowBlob(ctx, x, y, 11 * s, '#ffd070', 0.95);
      const b = circle(P(), x, y, 5 * s);
      ctx.save(); ctx.fillStyle = fireFill(ctx, x - 1, y - 1, 6 * s); ctx.fill(b); ctx.restore();
    }
    ctx.fillStyle = vgrad(ctx, ['#2a140a', '#0c0604'], 86, 100); ctx.fillRect(0, 90, 100, 10);
    for (const x of [22, 50, 78]) glowBlob(ctx, x, 90, 10, '#ffe080', 0.95);
  },

  // ======================================================================= GRAVECALLER (bone + shadow, sickly green)
  boneShards(ctx) {
    glowBlob(ctx, 50, 84, 34, '#5fe0a0', 0.5);
    const angs = [-30, 0, 30], lens = [56, 70, 56];
    angs.forEach((a, i) => {
      paint(ctx, place(boneShard(lens[i], 7, i + 1), 50 + a * 0.3, 90, a), { fill: ['#fffef6', '#e8dcc0', '#8a7c60'], glow: '#5fe0a0', blur: 9, glowAlpha: 0.7, lw: 1.8 });
    });
    dots(ctx, [[20, 30, 1.4], [80, 28, 1.4], [50, 10, 1.2], [30, 52, 1], [70, 50, 1]], '#a8ffd0');
  },

  bonewake(ctx) {
    glowBlob(ctx, 50, 50, 40, '#5fe0a0', 0.5);
    // forearm
    const arm1 = P(); rrect(arm1, 40, 56, 6, 34, 3);
    const arm2 = P(); rrect(arm2, 52, 56, 6, 34, 3);
    paint(ctx, arm1, { fill: BONE, lw: 1.6 }); paint(ctx, arm2, { fill: BONE, lw: 1.6 });
    // palm
    const palm = P();
    palm.moveTo(36, 44); palm.bezierCurveTo(36, 36, 62, 36, 62, 44); palm.lineTo(60, 58); palm.bezierCurveTo(54, 62, 44, 62, 38, 58); palm.closePath();
    paint(ctx, palm, { fill: BONE, glow: '#5fe0a0', blur: 7, glowAlpha: 0.6, lw: 1.8 });
    // fingers: 3 bones each
    const fingers = [[38, 40, -24, 26], [45, 37, -8, 30], [53, 37, 6, 30], [60, 40, 22, 24]];
    for (const [x, y, a, len] of fingers) {
      let cx = x, cy = y, ang = a * D2R;
      for (let k = 0; k < 3; k++) {
        const l = len / 3 * (1 - k * 0.12), nx = cx + Math.sin(ang) * l, ny = cy - Math.cos(ang) * l;
        const seg = P(); seg.moveTo(cx, cy); seg.lineTo(nx, ny);
        strokePaint(ctx, seg, { w: 3.6 - k * 0.6, color: BONE, olw: 2.2, y0: ny, y1: cy });
        ctx.fillStyle = '#f4ecd8'; ctx.beginPath(); ctx.arc(nx, ny, 1.9 - k * 0.3, 0, 7); ctx.fill();
        cx = nx; cy = ny; ang += (a > 0 ? 0.18 : -0.18) * 0.4 + 0.12 * Math.sign(a || 1) * 0.2;
      }
    }
    // thumb
    const th = P(); th.moveTo(36, 50); th.lineTo(26, 44); th.lineTo(20, 36);
    strokePaint(ctx, th, { w: 3.6, color: BONE, olw: 2.2 });
    // soil
    const soil = P();
    soil.moveTo(0, 82); soil.bezierCurveTo(20, 76, 34, 74, 46, 78); soil.bezierCurveTo(60, 74, 80, 76, 100, 82); soil.lineTo(100, 100); soil.lineTo(0, 100); soil.closePath();
    paint(ctx, soil, { fill: ['#4a3a2a', '#2a1e14', '#120c08'], y0: 74, y1: 100, hi: false, lw: 1.6 });
    for (const [x, y, r] of [[30, 76, 3], [66, 75, 3.5], [20, 80, 2], [80, 79, 2.4]]) {
      const c = circle(P(), x, y, r); paint(ctx, c, { fill: ['#6a5a48', '#3a2e22'], lw: 1, hi: false, inner: false });
    }
  },

  carrionBlast(ctx) {
    const burst = star(P(), 50, 52, 11, 46, 22, 0.1);
    addFill(ctx, burst, rgrad(ctx, 50, 52, 4, 48, ['#f4ffd0', '#8af0a0', '#4ab070', 'rgba(60,20,90,0.4)']), 0.95, 12, '#5fe0a0');
    const burst2 = star(P(), 50, 52, 9, 30, 16, 0.4);
    addFill(ctx, burst2, rgrad(ctx, 50, 52, 2, 30, ['#ffffff', '#d8ffc0', 'rgba(140,240,160,0)']), 0.9);
    // flying bone fragments
    for (const [x, y, a, s] of [[14, 22, -40, 0.32], [86, 20, 40, 0.3], [10, 74, -110, 0.28], [88, 78, 120, 0.3], [50, 6, 0, 0.26]]) {
      paint(ctx, place(boneShard(30, 4, x), x, y, a, s * 1.6), { fill: BONE, lw: 1.2 });
    }
    const sk = skullPath(50, 54, 0.95);
    paint(ctx, sk, { fill: BONE, glow: '#5fe0a0', blur: 6, glowAlpha: 0.6 });
    skullHoles(ctx, 50, 54, 0.95, '#7aff9a');
    // cracks in the skull
    const cr = polyline([44, 34, 47, 40, 44, 44]);
    strokePaint(ctx, cr, { w: 1, color: '#3a2a1a', outline: false });
  },

  marrowLance(ctx) {
    streaks(ctx, [[2, 70, 28, 46, 0.7], [20, 96, 44, 74, 0.6], [0, 90, 18, 72, 0.5]], 'rgba(170,255,210,0.85)', 2.4);
    glowBlob(ctx, 70, 30, 26, '#5fe0a0', 0.6);
    const lance = P();
    // shaft from (0,0) up to the head, local (pointing up)
    lance.moveTo(-3.4, 0); lance.lineTo(-3, -60); lance.lineTo(3, -60); lance.lineTo(3.4, 0); lance.closePath();
    const head = P();
    head.moveTo(0, -96); head.lineTo(7, -76); head.lineTo(4.5, -74); head.lineTo(10, -64); head.lineTo(3.5, -66); head.lineTo(3, -58);
    head.lineTo(-3, -58); head.lineTo(-3.5, -66); head.lineTo(-10, -64); head.lineTo(-4.5, -74); head.lineTo(-7, -76); head.closePath();
    const knobs = P();
    for (const y of [-6, -22, -38, -54]) ellipse(knobs, 0, y, 5.2, 3.2);
    const m = (p) => place(p, 18, 84, 45);
    paint(ctx, m(lance), { fill: BONE, glow: '#5fe0a0', blur: 6, glowAlpha: 0.5, lw: 1.8 });
    paint(ctx, m(knobs), { fill: BONE, lw: 1.4 });
    paint(ctx, m(head), { fill: ['#ffffff', '#e8dcc0', '#7a6c50'], glow: '#7affb0', blur: 10, glowAlpha: 0.8, lw: 1.8 });
  },

  wiltingCurse(ctx) {
    glowBlob(ctx, 50, 46, 40, '#9a5ae0', 0.55);
    // sigil ring with thorns
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(190,130,255,0.85)'; ctx.lineWidth = 2.4; ctx.shadowColor = '#b072ff'; ctx.shadowBlur = 8 * K;
    ctx.beginPath(); ctx.arc(50, 46, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(50, 46, 31, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    const thorns = P();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 3), c = Math.cos(a), s = Math.sin(a);
      thorns.moveTo(50 + c * 36 - s * 5, 46 + s * 36 + c * 5); thorns.lineTo(50 + c * 20, 46 + s * 20); thorns.lineTo(50 + c * 36 + s * 5, 46 + s * 36 - c * 5); thorns.closePath();
    }
    paint(ctx, thorns, { fill: VIOLET, lw: 1.4 });
    // drooping tendrils (wilting)
    const ten = P();
    for (const [x, len] of [[36, 30], [44, 40], [56, 38], [64, 28]]) { ten.moveTo(x, 58); ten.bezierCurveTo(x - 2, 58 + len * 0.4, x + 3, 58 + len * 0.7, x, 58 + len); }
    strokePaint(ctx, ten, { w: 2.4, color: ['#c8a0ff', '#4a2088'], olw: 2, y0: 58, y1: 98, glow: '#8a4ad0', blur: 6 });
    for (const [x, y] of [[36, 88], [44, 98], [56, 96], [64, 86]]) dots(ctx, [[x, y, 1.8]], '#d0a8ff');
    // the eye
    const eye = P();
    eye.moveTo(26, 46); eye.bezierCurveTo(36, 30, 64, 30, 74, 46); eye.bezierCurveTo(64, 62, 36, 62, 26, 46); eye.closePath();
    paint(ctx, eye, { fill: ['#f6ecff', '#c8a8e8', '#6a4a8a'], glow: '#b072ff', blur: 8, glowAlpha: 0.7, lw: 1.8 });
    const iris = circle(P(), 50, 46, 9.5);
    ctx.fillStyle = rgrad(ctx, 50, 46, 1, 10, ['#e0ff80', '#8ad040', '#2a4a10']); ctx.fill(iris);
    const pupil = P(); ellipse(pupil, 50, 46, 2.2, 8);
    ctx.fillStyle = '#0a0410'; ctx.fill(pupil);
  },

  ossuaryShell(ctx) {
    // orbit
    ctx.save(); ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(140,255,200,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(50, 52, 44, 16, -0.25, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    glowBlob(ctx, 50, 50, 36, '#5fe0a0', 0.5);
    const disc = circle(P(), 50, 50, 30);
    paint(ctx, disc, { fill: ['#3a3424', '#1e1a12', '#0c0a06'], glow: '#5fe0a0', blur: 10, glowAlpha: 0.7, hi: false });
    // ribs
    const ribs = P();
    for (let i = 0; i < 5; i++) {
      const y = 30 + i * 9, w = 24 - Math.abs(i - 1.6) * 3.2;
      ribs.moveTo(50, y); ribs.bezierCurveTo(50 - w * 0.6, y - 3, 50 - w, y + 2, 50 - w * 0.95, y + 7);
      ribs.moveTo(50, y); ribs.bezierCurveTo(50 + w * 0.6, y - 3, 50 + w, y + 2, 50 + w * 0.95, y + 7);
    }
    ctx.save(); ctx.clip(disc);
    strokePaint(ctx, ribs, { w: 3.6, color: BONE, olw: 2.4, y0: 28, y1: 78 });
    ctx.restore();
    const sternum = P(); rrect(sternum, 46.5, 24, 7, 46, 3);
    paint(ctx, sternum, { fill: BONE, lw: 1.6 });
    // rim
    ctx.save(); ctx.strokeStyle = vgrad(ctx, BONE, 20, 80); ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(50, 50, 30, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(10,8,4,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(50, 50, 32, 0, 7); ctx.stroke(); ctx.restore();
    // orbiting bones
    for (const [x, y, a] of [[8, 58, -70], [88, 40, 70], [62, 70, 100]]) paint(ctx, place(boneShard(20, 3, x), x, y, a, 0.8), { fill: BONE, lw: 1.2, glow: '#5fe0a0', blur: 5, glowAlpha: 0.5 });
  },

  barrowGolem(ctx) {
    glowBlob(ctx, 50, 54, 46, '#5fe0a0', 0.45);
    const FLESH = ['#d4ccae', '#86826a', '#2e2c20'];
    // arms hanging to huge fists
    const armL = P(); armL.moveTo(18, 44); armL.bezierCurveTo(6, 54, 4, 70, 8, 80); armL.lineTo(22, 82); armL.bezierCurveTo(22, 70, 26, 58, 30, 50); armL.closePath();
    const armR = P(); armR.addPath(armL, new DOMMatrix().translate(100, 0).scale(-1, 1));
    paint(ctx, armL, { fill: ['#a8a084', '#5e5a48', '#22201a'], lw: 1.8 }); paint(ctx, armR, { fill: ['#a8a084', '#5e5a48', '#22201a'], lw: 1.8 });
    const fistL = P(); rrect(fistL, 2, 76, 24, 20, 7);
    const fistR = P(); rrect(fistR, 74, 76, 24, 20, 7);
    paint(ctx, fistL, { fill: FLESH, lw: 1.8 }); paint(ctx, fistR, { fill: FLESH, lw: 1.8 });
    // torso
    const body = P();
    body.moveTo(22, 96); body.bezierCurveTo(18, 74, 16, 52, 26, 42);
    body.bezierCurveTo(34, 34, 42, 36, 44, 34); body.lineTo(56, 34);
    body.bezierCurveTo(58, 36, 66, 34, 74, 42); body.bezierCurveTo(84, 52, 82, 74, 78, 96); body.closePath();
    paint(ctx, body, { fill: FLESH, glow: '#5fe0a0', blur: 8, glowAlpha: 0.55 });
    // head sunk between the shoulders, with a heavy brow and jaw
    const head = P();
    head.moveTo(38, 36); head.bezierCurveTo(36, 22, 42, 14, 50, 14); head.bezierCurveTo(58, 14, 64, 22, 62, 36);
    head.lineTo(58, 42); head.lineTo(42, 42); head.closePath();
    paint(ctx, head, { fill: ['#e6dec4', '#9a9478', '#3a3828'], lw: 1.8 });
    ctx.fillStyle = 'rgba(20,16,10,0.85)'; ctx.fillRect(40, 25, 20, 3.2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#7affb0'; ctx.shadowBlur = 8 * K; ctx.fillStyle = '#d0ffe0';
    ctx.beginPath(); ctx.ellipse(45, 30, 2.6, 1.7, 0.2, 0, 7); ctx.ellipse(55, 30, 2.6, 1.7, -0.2, 0, 7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(20,16,10,0.8)'; ctx.lineWidth = 1.1; ctx.beginPath();
    for (let x = 43; x <= 57; x += 3.5) { ctx.moveTo(x, 36); ctx.lineTo(x, 40); } ctx.stroke();
    // bone spikes on the shoulders
    for (const [x, y, a] of [[24, 42, -40], [30, 38, -18], [76, 42, 40], [70, 38, 18]]) paint(ctx, place(boneShard(16, 2.4, x), x, y, a), { fill: BONE, lw: 1.1 });
    // stitched seams + glowing chest rune
    ctx.save(); ctx.strokeStyle = 'rgba(30,24,16,0.85)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(30, 58); ctx.bezierCurveTo(40, 64, 60, 64, 70, 58); ctx.moveTo(50, 64); ctx.lineTo(50, 94); ctx.stroke();
    ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 6; i++) { const y = 68 + i * 4.5; ctx.moveTo(47, y); ctx.lineTo(53, y + 1.4); } ctx.stroke();
    ctx.restore();
    const rune = poly(P(), [50, 46, 55, 52, 50, 59, 45, 52]);
    addFill(ctx, rune, 'rgba(120,255,170,0.95)', 1, 8, '#5fe0a0');
  },

  dreadWail(ctx) {
    // sound waves
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(${200 - i * 20},130,255,${0.85 - i * 0.22})`; ctx.lineWidth = 3 - i * 0.5;
      ctx.shadowColor = '#b072ff'; ctx.shadowBlur = 8 * K;
      ctx.beginPath(); ctx.arc(50, 52, 34 + i * 8, Math.PI - 0.7, Math.PI + 0.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(50, 52, 34 + i * 8, -0.7, 0.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(50, 52, 34 + i * 8, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5); ctx.stroke();
    }
    ctx.restore();
    glowBlob(ctx, 50, 50, 30, '#a070ff', 0.6);
    const sk = skullPath(50, 46, 1.25, 10);
    paint(ctx, sk, { fill: BONE, glow: '#b072ff', blur: 9, glowAlpha: 0.75 });
    skullHoles(ctx, 50, 46, 1.25, '#e0b0ff', 10, true);
  },

  paleLegion(ctx) {
    // spear shafts of the ranks behind
    ctx.save(); ctx.strokeStyle = 'rgba(200,190,160,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); for (const x of [12, 28, 72, 88]) { ctx.moveTo(x, 6); ctx.lineTo(x + 2, 60); } ctx.stroke();
    ctx.fillStyle = 'rgba(220,210,180,0.6)';
    for (const x of [12, 28, 72, 88]) { ctx.beginPath(); ctx.moveTo(x - 2.4, 9); ctx.lineTo(x, 2); ctx.lineTo(x + 2.4, 9); ctx.fill(); }
    ctx.restore();
    glowBlob(ctx, 50, 60, 40, '#5fe0a0', 0.5);
    const back = [[24, 40, 0.72], [76, 40, 0.72]];
    for (const [x, y, s] of back) {
      ctx.save(); ctx.globalAlpha = 0.85;
      paint(ctx, skullPath(x, y, s), { fill: ['#c8bc9a', '#8a7e62', '#3a3424'], lw: 1.6 });
      skullHoles(ctx, x, y, s, '#5fe0a0');
      ctx.restore();
    }
    paint(ctx, skullPath(50, 62, 1.05), { fill: BONE, glow: '#5fe0a0', blur: 8, glowAlpha: 0.7 });
    skullHoles(ctx, 50, 62, 1.05, '#9affc0');
  },

  // ======================================================================= ITEMS / SLOTS
  potion(ctx) {
    glowBlob(ctx, 50, 62, 34, '#ff3a2a', 0.5);
    const flask = P();
    flask.moveTo(43, 18); flask.lineTo(57, 18); flask.lineTo(57, 36);
    flask.bezierCurveTo(74, 42, 80, 56, 78, 66); flask.bezierCurveTo(76, 82, 64, 90, 50, 90);
    flask.bezierCurveTo(36, 90, 24, 82, 22, 66); flask.bezierCurveTo(20, 56, 26, 42, 43, 36); flask.closePath();
    paint(ctx, flask, { fill: ['rgba(255,255,255,0.35)', 'rgba(200,220,230,0.18)', 'rgba(60,70,80,0.3)'], lw: 2, inner: false, hi: false });
    // liquid
    ctx.save(); ctx.clip(flask);
    const liq = P(); liq.moveTo(18, 54); liq.bezierCurveTo(34, 50, 66, 58, 82, 52); liq.lineTo(82, 96); liq.lineTo(18, 96); liq.closePath();
    ctx.fillStyle = vgrad(ctx, ['#ff6a50', '#c8160e', '#4a0404'], 50, 92); ctx.fill(liq);
    ctx.fillStyle = 'rgba(255,170,150,0.55)'; ctx.fillRect(18, 52, 64, 2.4);
    dots(ctx, [[40, 70, 1.6], [56, 78, 1.2], [48, 62, 1], [62, 66, 1.3]], '#ffb0a0', 0.8);
    ctx.restore();
    // glass highlight
    ctx.save(); ctx.clip(flask);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(34, 60, 4, 12, 0.3, 0, 7); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(230,240,250,0.75)'; ctx.lineWidth = 1.6; ctx.stroke(flask);
    // cork + collar
    const cork = P(); rrect(cork, 42, 8, 16, 12, 2.5);
    paint(ctx, cork, { fill: ['#c8945a', '#8a5a2a', '#4a2e12'], lw: 1.6 });
    const collar = P(); rrect(collar, 40, 19, 20, 5, 2);
    paint(ctx, collar, { fill: ['#e8c890', '#a0703a', '#4a2a10'], lw: 1.4 });
  },

  manaPotion(ctx) {
    glowBlob(ctx, 50, 62, 34, '#2a6aff', 0.55);
    const flask = P();
    flask.moveTo(43, 18); flask.lineTo(57, 18); flask.lineTo(57, 36);
    flask.bezierCurveTo(74, 42, 80, 56, 78, 66); flask.bezierCurveTo(76, 82, 64, 90, 50, 90);
    flask.bezierCurveTo(36, 90, 24, 82, 22, 66); flask.bezierCurveTo(20, 56, 26, 42, 43, 36); flask.closePath();
    paint(ctx, flask, { fill: ['rgba(255,255,255,0.35)', 'rgba(200,230,255,0.22)', 'rgba(40,60,90,0.3)'], lw: 2, inner: false, hi: false });
    // liquid sapphire
    ctx.save(); ctx.clip(flask);
    const liq = P(); liq.moveTo(18, 54); liq.bezierCurveTo(34, 50, 66, 58, 82, 52); liq.lineTo(82, 96); liq.lineTo(18, 96); liq.closePath();
    ctx.fillStyle = vgrad(ctx, ['#64b0ff', '#1a5ad8', '#06184a'], 50, 92); ctx.fill(liq);
    ctx.fillStyle = 'rgba(180,220,255,0.65)'; ctx.fillRect(18, 52, 64, 2.4);
    dots(ctx, [[40, 70, 1.6], [56, 78, 1.2], [48, 62, 1], [62, 66, 1.3]], '#a0d4ff', 0.85);
    ctx.restore();
    // glass highlight
    ctx.save(); ctx.clip(flask);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(34, 60, 4, 12, 0.3, 0, 7); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(210,235,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke(flask);
    // silver cap + collar
    const cork = P(); rrect(cork, 42, 8, 16, 12, 2.5);
    paint(ctx, cork, { fill: ['#b0c8e0', '#6a84a4', '#243248'], lw: 1.6 });
    const collar = P(); rrect(collar, 40, 19, 20, 5, 2);
    paint(ctx, collar, { fill: ['#cce0ff', '#789cc4', '#283c58'], lw: 1.4 });
  },

  empty(ctx) {
    // engraved iron with a faint rune circle
    ctx.save(); ctx.strokeStyle = 'rgba(160,140,110,0.18)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(50, 50, 22, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(50, 50, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.moveTo(50 + Math.cos(a) * 15, 50 + Math.sin(a) * 15); ctx.lineTo(50 + Math.cos(a) * 22, 50 + Math.sin(a) * 22); }
    ctx.stroke();
    ctx.restore();
  },

  locked(ctx) {
    ART.empty(ctx);
    const body = P(); rrect(body, 36, 46, 28, 22, 3);
    const shackle = P(); shackle.moveTo(41, 46); shackle.lineTo(41, 38); shackle.bezierCurveTo(41, 28, 59, 28, 59, 38); shackle.lineTo(59, 46);
    strokePaint(ctx, shackle, { w: 4, color: ['#a8a090', '#5a5448'], olw: 2.4 });
    paint(ctx, body, { fill: ['#a8a090', '#6a6458', '#2a2620'], lw: 1.6 });
    ctx.fillStyle = '#1a1612'; ctx.beginPath(); ctx.arc(50, 55, 2.6, 0, 7); ctx.fill(); ctx.fillRect(49, 55, 2, 7);
  },

  // ======================================================================= STATUS / BUFF GLYPHS (small)
  burn(ctx) {
    glowBlob(ctx, 50, 64, 34, '#ff6a1a', 0.7);
    addFill(ctx, flame(50, 86, 70, 24, 4), vgrad(ctx, ['#ffe070', '#ff7a1a', '#b81e06'], 16, 88), 1, 10, '#ff5a10');
    addFill(ctx, flame(50, 86, 40, 13, 2), vgrad(ctx, ['#ffffff', '#fff0a0', '#ffb040'], 46, 88), 0.9);
  },
  chill(ctx) {
    glowBlob(ctx, 50, 50, 36, '#8fd8ff', 0.6);
    const fl = P();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      fl.moveTo(50, 50); fl.lineTo(50 + c * 34, 50 + s * 34);
      const bx = 50 + c * 20, by = 50 + s * 20;
      for (const sg of [-1, 1]) { const b = a + sg * 0.8; fl.moveTo(bx, by); fl.lineTo(bx + Math.cos(b) * 11, by + Math.sin(b) * 11); }
    }
    strokePaint(ctx, fl, { w: 5, color: ['#ffffff', '#a8e4ff', '#4a8ad0'], core: '#fff', glow: '#7fd0ff', olw: 3 });
  },
  freeze(ctx) {
    glowBlob(ctx, 50, 50, 40, '#8fd8ff', 0.6);
    const c = poly(P(), [50, 8, 72, 30, 66, 80, 50, 94, 34, 80, 28, 30]);
    paint(ctx, c, { fill: ICE, glow: '#7fd0ff', blur: 10 });
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(50, 10); ctx.lineTo(50, 92); ctx.moveTo(28, 30); ctx.lineTo(50, 46); ctx.lineTo(72, 30); ctx.stroke();
  },
  shock(ctx) {
    glowBlob(ctx, 50, 50, 42, '#b9a8ff', 0.6);
    const b = poly(P(), [58, 4, 22, 54, 46, 54, 36, 96, 80, 40, 54, 40, 66, 4]);
    paint(ctx, b, { fill: ['#ffffff', '#fff7a0', '#c8b040'], glow: '#b9a8ff', blur: 12 });
  },
  weaken(ctx) {
    glowBlob(ctx, 50, 50, 40, '#b072ff', 0.55);
    const blade = poly(P(), [44, 14, 56, 14, 56, 44, 50, 52, 44, 44]);
    const blade2 = poly(P(), [44, 58, 56, 58, 56, 66, 50, 70, 44, 66]);
    const g = P(); rrect(g, 30, 68, 40, 7, 2);
    const grip = P(); rrect(grip, 46, 75, 8, 16, 2);
    paint(ctx, blade, { fill: VIOLET, lw: 1.8 }); paint(ctx, blade2, { fill: VIOLET, lw: 1.8 });
    paint(ctx, g, { fill: ['#c8a8e8', '#6a4a8a', '#2a1a3a'], lw: 1.6 }); paint(ctx, grip, { fill: ['#6a4a8a', '#2a1a3a'], lw: 1.4, hi: false });
    const crack = polyline([40, 50, 52, 54, 46, 58, 60, 56]);
    strokePaint(ctx, crack, { w: 1.8, color: '#e0c0ff', glow: '#b072ff', outline: false });
  },
  stun(ctx) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,220,120,0.7)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(50, 50, 36, 14, 0, 0, 7); ctx.stroke(); ctx.restore();
    for (const [x, y, r] of [[18, 46, 11], [50, 34, 14], [80, 54, 11], [50, 66, 9]]) paint(ctx, star(P(), x, y, 5, r, r * 0.45), { fill: ['#fffbe0', '#ffd040', '#b07a10'], glow: '#ffcf5a', blur: 8, lw: 1.4 });
  },
  slow(ctx) {
    glowBlob(ctx, 50, 50, 38, '#8fb8ff', 0.5);
    const gl = P();
    gl.moveTo(28, 14); gl.lineTo(72, 14); gl.lineTo(72, 20); gl.bezierCurveTo(72, 36, 56, 42, 56, 50); gl.bezierCurveTo(56, 58, 72, 64, 72, 80);
    gl.lineTo(72, 86); gl.lineTo(28, 86); gl.lineTo(28, 80); gl.bezierCurveTo(28, 64, 44, 58, 44, 50); gl.bezierCurveTo(44, 42, 28, 36, 28, 20); gl.closePath();
    paint(ctx, gl, { fill: ['rgba(220,235,255,0.5)', 'rgba(140,170,220,0.35)', 'rgba(60,80,120,0.4)'], lw: 2, hi: false });
    const sand = poly(P(), [36, 84, 64, 84, 58, 72, 50, 64, 42, 72]);
    paint(ctx, sand, { fill: ['#fff0c0', '#d8b060', '#8a6a20'], lw: 1, inner: false });
    ctx.strokeStyle = vgrad(ctx, ['#e8e0d0', '#7a7060'], 10, 90); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(24, 12); ctx.lineTo(76, 12); ctx.moveTo(24, 88); ctx.lineTo(76, 88); ctx.stroke();
  },
  fear(ctx) {
    glowBlob(ctx, 50, 50, 40, '#b072ff', 0.6);
    paint(ctx, skullPath(50, 50, 1.3, 8), { fill: BONE, glow: '#b072ff', blur: 9 });
    skullHoles(ctx, 50, 50, 1.3, null, 8, true);
  },
  poison(ctx) {
    glowBlob(ctx, 50, 56, 38, '#9adf50', 0.6);
    const d = P(); d.moveTo(50, 8); d.bezierCurveTo(60, 30, 78, 46, 78, 64); d.bezierCurveTo(78, 82, 64, 92, 50, 92); d.bezierCurveTo(36, 92, 22, 82, 22, 64); d.bezierCurveTo(22, 46, 40, 30, 50, 8); d.closePath();
    paint(ctx, d, { fill: ['#f0ffd0', '#9adf50', '#2a5a10'], glow: '#9adf50', blur: 10 });
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(38, 62, 4, 9, 0.3, 0, 7); ctx.fill();
  },
  bleed(ctx) {
    glowBlob(ctx, 50, 56, 38, '#ff3a2a', 0.55);
    const d = P(); d.moveTo(50, 8); d.bezierCurveTo(60, 30, 78, 46, 78, 64); d.bezierCurveTo(78, 82, 64, 92, 50, 92); d.bezierCurveTo(36, 92, 22, 82, 22, 64); d.bezierCurveTo(22, 46, 40, 30, 50, 8); d.closePath();
    paint(ctx, d, { fill: ['#ff9a80', '#d0201a', '#4a0404'], glow: '#ff3a2a', blur: 10 });
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(38, 62, 4, 9, 0.3, 0, 7); ctx.fill();
  },
  // shrine blessings
  swiftness(ctx) {
    glowBlob(ctx, 50, 50, 40, '#9fd8ff', 0.6);
    for (const x of [20, 44]) {
      const c = poly(P(), [x, 20, x + 22, 50, x, 80, x + 14, 80, x + 36, 50, x + 14, 20]);
      paint(ctx, c, { fill: ['#ffffff', '#a8e4ff', '#3a7ab8'], glow: '#9fd8ff', blur: 8, lw: 1.8 });
    }
  },
  fury(ctx) {
    glowBlob(ctx, 50, 50, 40, '#ff5a3a', 0.6);
    const sw = P(); sw.moveTo(0, -40); sw.lineTo(5, -32); sw.lineTo(5, 10); sw.lineTo(-5, 10); sw.lineTo(-5, -32); sw.closePath();
    rrect(sw, -14, 10, 28, 5, 2); rrect(sw, -3, 15, 6, 12, 1.5);
    paint(ctx, place(sw, 50, 56, 40), { fill: ['#ffe0d0', '#e85a3a', '#5a1006'], glow: '#ff5a3a', blur: 8, lw: 1.8 });
    paint(ctx, place(sw, 50, 56, -40), { fill: ['#ffe0d0', '#e85a3a', '#5a1006'], glow: '#ff5a3a', blur: 8, lw: 1.8 });
  },
  greed(ctx) {
    glowBlob(ctx, 50, 56, 40, '#ffcf5a', 0.55);
    for (const [x, y] of [[38, 72], [62, 72], [50, 58], [40, 46], [60, 40]]) {
      const c = P(); ellipse(c, x, y, 16, 7);
      paint(ctx, c, { fill: ['#fff8d8', '#f0c050', '#7a5410'], lw: 1.6, y0: y - 7, y1: y + 7 });
      ctx.strokeStyle = 'rgba(120,80,10,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 10, 4, 0, 0, 7); ctx.stroke();
    }
  },
  warding(ctx) {
    glowBlob(ctx, 50, 50, 44, '#fff2c0', 0.7);
    const sh = P();
    sh.moveTo(24, 20); sh.quadraticCurveTo(50, 10, 76, 20); sh.lineTo(76, 46); sh.bezierCurveTo(76, 66, 62, 82, 50, 90); sh.bezierCurveTo(38, 82, 24, 66, 24, 46); sh.closePath();
    paint(ctx, sh, { fill: ['#ffffff', '#fff0c0', '#b09a5a'], glow: '#fff2c0', blur: 12 });
    const cr = P(); rrect(cr, 46, 26, 8, 48, 2); rrect(cr, 34, 40, 32, 8, 2);
    paint(ctx, cr, { fill: ['#ffd080', '#c88a20', '#6a4410'], lw: 1.4 });
  },
  kindling(ctx) {
    glowBlob(ctx, 50, 56, 40, '#ffa04a', 0.6);
    addFill(ctx, flame(50, 90, 64, 20, 0), vgrad(ctx, ['#ffe070', '#ff8a1a', '#b81e06'], 26, 92), 1, 10, '#ff6a10');
    ctx.save(); ctx.strokeStyle = 'rgba(255,240,200,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(50, 52, 34, -2.4, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(72, 76); ctx.lineTo(78, 70); ctx.lineTo(70, 68); ctx.stroke(); ctx.restore();
  },
  ward(ctx) {
    glowBlob(ctx, 50, 50, 42, '#7aa8ff', 0.6);
    const h = star(P(), 50, 50, 6, 36, 36, 0);
    paint(ctx, h, { fill: ['#e8f0ff', '#7aa8ff', '#1a3a7a'], glow: '#7aa8ff', blur: 10 });
    const i = star(P(), 50, 50, 6, 22, 22, Math.PI / 6);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.6; ctx.stroke(i);
  },
  buff(ctx) {
    glowBlob(ctx, 50, 50, 40, '#ffcf5a', 0.55);
    const a = poly(P(), [50, 12, 80, 48, 62, 48, 62, 86, 38, 86, 38, 48, 20, 48]);
    paint(ctx, a, { fill: ['#fff8d8', '#f0c050', '#7a5410'], glow: '#ffcf5a', blur: 8 });
  },
  debuff(ctx) {
    glowBlob(ctx, 50, 50, 40, '#ff4a3a', 0.55);
    const a = poly(P(), [50, 88, 80, 52, 62, 52, 62, 14, 38, 14, 38, 52, 20, 52]);
    paint(ctx, a, { fill: ['#ffd0c0', '#e0302a', '#5a0806'], glow: '#ff3a2a', blur: 8 });
  },
};

/** Background element per icon id. */
const ICON_ELEM = {
  sunder: 'physical', bulwarkRush: 'physical', ironCyclone: 'physical', skyfall: 'physical', warCry: 'physical',
  earthsplitter: 'fire', chainHook: 'iron', anvilDrop: 'physical', wrathOfIron: 'fire',
  cinderBolt: 'fire', rimeBurst: 'frost', arcLash: 'lightning', veilStep: 'shadow', pyreLine: 'fire', emberComet: 'fire',
  shardstorm: 'frost', stormcall: 'lightning', heavensBreak: 'fire',
  iceSpear: 'frost', threadWard: 'shadow', lightningStitch: 'lightning',
  boneShards: 'bone', bonewake: 'bone', carrionBlast: 'bone', marrowLance: 'bone', wiltingCurse: 'shadow',
  ossuaryShell: 'bone', barrowGolem: 'bone', dreadWail: 'shadow', paleLegion: 'bone',
  potion: 'blood', empty: 'iron', locked: 'iron',
  manaPotion: 'frost',
  burn: 'fire', chill: 'frost', freeze: 'frost', shock: 'lightning', weaken: 'shadow', stun: 'gold', slow: 'frost', fear: 'shadow',
  poison: 'poison', bleed: 'blood', swiftness: 'frost', fury: 'blood', greed: 'gold', warding: 'holy', kindling: 'fire', ward: 'frost',
  buff: 'gold', debuff: 'blood',
};

/** Aliases: status / buff ids from other systems → icon id. */
const ALIAS = {
  chilled: 'chill', frozen: 'freeze', shocked: 'shock', weakened: 'weaken', stunned: 'stun', slowed: 'slow', feared: 'fear',
  burning: 'burn', ignite: 'burn', poisoned: 'poison', speed: 'swiftness', damage: 'fury', goldFind: 'greed', gold: 'greed',
  invulnerable: 'warding', invuln: 'warding', lowLifeWard: 'ward', shield: 'ward', ironRoar: 'warCry', health_potion: 'potion',
  healthPotion: 'potion', mana_potion: 'manaPotion', mana: 'manaPotion', 'shrine_swiftness': 'swiftness', 'shrine_fury': 'fury', 'shrine_greed': 'greed', 'shrine_warding': 'warding',
  'shrine_kindling': 'kindling', curse: 'wiltingCurse', wilting: 'wiltingCurse', shell: 'ossuaryShell', avatar: 'wrathOfIron',
};

export const SKILL_ICON_IDS = [
  'sunder', 'bulwarkRush', 'ironCyclone', 'skyfall', 'warCry', 'earthsplitter', 'chainHook', 'anvilDrop', 'wrathOfIron',
  'cinderBolt', 'rimeBurst', 'arcLash', 'veilStep', 'pyreLine', 'emberComet', 'shardstorm', 'stormcall', 'heavensBreak',
  'iceSpear', 'threadWard', 'lightningStitch',
  'boneShards', 'bonewake', 'carrionBlast', 'marrowLance', 'wiltingCurse', 'ossuaryShell', 'barrowGolem', 'dreadWail', 'paleLegion',
];
export const ICON_IDS = Object.keys(ART);

/** Resolve an id (skill id, status key, buff id, alias) to a drawable icon id, or null. */
export function resolveIcon(id) {
  if (!id) return null;
  if (ART[id]) return id;
  if (ALIAS[id]) return ALIAS[id];
  const s = String(id);
  if (s.startsWith('shrine_') && ART[s.slice(7)]) return s.slice(7);
  return null;
}
export function hasIcon(id) { return !!resolveIcon(id); }

// ------------------------------------------------------------------------------------------------ rendering + cache
const cache = new Map();

function noise(ctx, seed, alpha) {
  // fine grain so flat gradients read as painted metal / parchment (deterministic per icon)
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  ctx.save();
  for (let i = 0; i < 220; i++) {
    const v = rnd();
    ctx.fillStyle = v > 0.5 ? `rgba(255,240,220,${alpha * rnd()})` : `rgba(0,0,0,${alpha * 1.6 * rnd()})`;
    ctx.fillRect(rnd() * 100, rnd() * 100, 0.8 + rnd() * 1.2, 0.8 + rnd() * 1.2);
  }
  ctx.restore();
}
function hashId(id) { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; }

function render(id, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  K = size / 100;
  ctx.scale(K, K);
  const e = ELEM[ICON_ELEM[id] || 'physical'];
  // medallion background
  ctx.fillStyle = rgrad(ctx, 46, 40, 4, 74, [e.bg0, mix(e.bg0, e.bg1, 0.55), e.bg1]);
  ctx.fillRect(0, 0, 100, 100);
  noise(ctx, hashId(id), 0.09);
  if (id !== 'empty' && id !== 'locked') {
    // faint engraved ring behind the emblem
    ctx.save(); ctx.strokeStyle = hexA(e.glow, 0.12); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(50, 50, 40, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  ctx.save();
  try { ART[id](ctx); } catch (err) { console.error('[icons] failed to draw', id, err); }
  ctx.restore();
  // vignette + engraved rim
  ctx.fillStyle = rgrad(ctx, 50, 50, 34, 74, ['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']);
  ctx.fillRect(0, 0, 100, 100);
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, 97, 97);
  ctx.strokeStyle = 'rgba(255,230,190,0.16)'; ctx.lineWidth = 1; ctx.strokeRect(3.5, 3.5, 93, 93);
  K = 1;
  return c;
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

/** Cached icon canvas (size in device pixels). Unknown ids fall back to 'empty'. */
export function getIcon(id, size = 64) {
  const rid = resolveIcon(id) || 'empty';
  const s = Math.max(8, Math.round(size));
  const key = rid + '@' + s;
  let c = cache.get(key);
  if (!c) { c = render(rid, s); cache.set(key, c); }
  return c;
}

/** Draw an icon into a 2D context (x, y, size in that context's units). */
export function drawIcon(ctx, id, x, y, size, dpr = 1) {
  ctx.drawImage(getIcon(id, size * dpr), x, y, size, size);
}

const urlCache = new Map();
/** Data URL of an icon (for <img> elements). */
export function iconURL(id, size = 64) {
  const rid = resolveIcon(id) || 'empty';
  const key = rid + '@' + size;
  let u = urlCache.get(key);
  if (!u) { u = getIcon(rid, size).toDataURL('image/png'); urlCache.set(key, u); }
  return u;
}

/** <img> element for an icon. */
export function iconElement(id, size = 48, css = 64) {
  const img = document.createElement('img');
  img.src = iconURL(id, size);
  img.width = css; img.height = css;
  img.draggable = false;
  return img;
}

/** Element colour of an icon (glows, tooltips). */
export function iconColor(id) { return (ELEM[ICON_ELEM[resolveIcon(id)] || 'physical'] || ELEM.physical).glow; }
