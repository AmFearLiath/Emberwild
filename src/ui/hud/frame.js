// Static HUD art for the bottom bar (drawn once per resize): wrought-iron plate, slot wells and bevelled frames,
// the globe cages (heavy riveted rings, talon claws, cracked glass) and the ember filigree glow layer.
// All drawing happens in design pixels (layout.js); the caller sets the scale transform.
import { BAR, GLOBE, SLOTS, POTION, MANA_POTION, XP, PLATE } from './layout.js';

const TAU = Math.PI * 2;
const GEMS = { health: ['#ffd0b0', '#e02a14', '#3a0402'], rage: ['#fff0b0', '#ff7a1a', '#4a1002'], mana: ['#d8ecff', '#3a7aff', '#06103a'], essence: ['#e0fff0', '#2ae08a', '#033a1e'] };
let _resKind = 'rage';

function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([t, c]) => g.addColorStop(t, c));
  return g;
}
function rad(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([t, c]) => g.addColorStop(t, c));
  return g;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
/** Deterministic grain so flat iron reads as forged metal. */
function grain(ctx, x, y, w, h, n, seed = 7, alpha = 0.06) {
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const v = rnd();
    ctx.fillStyle = v > 0.55 ? `rgba(255,235,210,${alpha * rnd()})` : `rgba(0,0,0,${alpha * 2.2 * rnd()})`;
    ctx.fillRect(x + rnd() * w, y + rnd() * h, 0.6 + rnd() * 1.6, 0.6 + rnd() * 1.2);
  }
}
function rivet(ctx, x, y, r = 2.4) {
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.beginPath(); ctx.arc(x + 0.6, y + 0.9, r + 0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = rad(ctx, x - r * 0.35, y - r * 0.4, 0.2, r * 1.2, [[0, '#c9bfb0'], [0.45, '#6a625a'], [1, '#1c1916']]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

// ------------------------------------------------------------------------------------------------ plate
function platePath(ctx) {
  const { x0, x1, top } = PLATE, H = BAR.H;
  ctx.beginPath();
  ctx.moveTo(x0, H);
  ctx.lineTo(x0, top + 26);
  ctx.bezierCurveTo(x0 + 10, top + 6, x0 + 30, top, x0 + 62, top);
  // central crest above the RMB | 1 separator
  ctx.lineTo(398, top);
  ctx.lineTo(408, top - 6);
  ctx.lineTo(415, top - 14);
  ctx.lineTo(422, top - 6);
  ctx.lineTo(432, top);
  ctx.lineTo(x1 - 62, top);
  ctx.bezierCurveTo(x1 - 30, top, x1 - 10, top + 6, x1, top + 26);
  ctx.lineTo(x1, H);
  ctx.closePath();
}

function pedestalPath(ctx, cx) {
  const H = BAR.H;
  ctx.beginPath();
  ctx.moveTo(cx - 74, H);
  ctx.lineTo(cx - 62, H - 30);
  ctx.quadraticCurveTo(cx, H - 44, cx + 62, H - 30);
  ctx.lineTo(cx + 74, H);
  ctx.closePath();
}

/** Back layer: pedestals, plate, slot wells, xp trough (globes removed). */
export function drawBack(ctx) {
  const H = BAR.H;
  // soft drop shadow under everything
  ctx.save();
  ctx.fillStyle = lin(ctx, 0, H - 70, 0, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.55)']]);
  ctx.fillRect(0, H - 70, BAR.W, 70);
  ctx.restore();

  // plate
  ctx.save();
  platePath(ctx);
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = -2;
  ctx.fillStyle = lin(ctx, 0, PLATE.top - 14, 0, H, [[0, '#34312e'], [0.18, '#24221f'], [0.7, '#161514'], [1, '#0b0a09']]);
  ctx.fill();
  ctx.restore();
  ctx.save();
  platePath(ctx); ctx.clip();
  grain(ctx, PLATE.x0, PLATE.top - 16, PLATE.x1 - PLATE.x0, H - PLATE.top + 16, 2600, 11, 0.07);
  // hammered dents
  let s = 3;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 40; i++) {
    const x = PLATE.x0 + rnd() * (PLATE.x1 - PLATE.x0), y = PLATE.top + rnd() * (H - PLATE.top), r = 6 + rnd() * 14;
    ctx.fillStyle = rad(ctx, x - r * 0.3, y - r * 0.3, 0, r, [[0, 'rgba(255,230,200,0.035)'], [0.6, 'rgba(0,0,0,0.04)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
  // top bevel highlight + dark edge
  ctx.save();
  platePath(ctx);
  ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(PLATE.x0 + 4, PLATE.top + 26); ctx.bezierCurveTo(PLATE.x0 + 13, PLATE.top + 8, PLATE.x0 + 32, PLATE.top + 2.5, PLATE.x0 + 62, PLATE.top + 2.5);
  ctx.lineTo(398, PLATE.top + 2.5); ctx.lineTo(415, PLATE.top - 11); ctx.lineTo(432, PLATE.top + 2.5);
  ctx.lineTo(PLATE.x1 - 62, PLATE.top + 2.5); ctx.bezierCurveTo(PLATE.x1 - 32, PLATE.top + 2.5, PLATE.x1 - 13, PLATE.top + 8, PLATE.x1 - 4, PLATE.top + 26);
  ctx.strokeStyle = 'rgba(214,190,160,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
  // engraved channel that carries the ember filigree
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(196, PLATE.top + 9); ctx.lineTo(392, PLATE.top + 9); ctx.moveTo(438, PLATE.top + 9); ctx.lineTo(704, PLATE.top + 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(210,180,140,0.12)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(196, PLATE.top + 10.5); ctx.lineTo(392, PLATE.top + 10.5); ctx.moveTo(438, PLATE.top + 10.5); ctx.lineTo(704, PLATE.top + 10.5); ctx.stroke();
  ctx.restore();

  // slot wells
  for (const s of SLOTS) well(ctx, s.x - 4, s.y - 4, s.w + 8, s.h + 8, 4);
  well(ctx, POTION.x - 4, POTION.y - 4, POTION.w + 8, POTION.h + 8, 10);
  well(ctx, MANA_POTION.x - 4, MANA_POTION.y - 4, MANA_POTION.w + 8, MANA_POTION.h + 8, 10);
  // xp trough
  well(ctx, XP.x - 3, XP.y - 3, XP.w + 6, XP.h + 6, 3);
}

function well(ctx, x, y, w, h, r) {
  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = '#050505'; ctx.fill();
  ctx.clip();
  // inner shadow (top-left darker, bottom-right faint light)
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 5; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.shadowOffsetX = 1.5; ctx.shadowOffsetY = 2;
  rr(ctx, x, y, w, h, r); ctx.stroke();
  ctx.restore();
  ctx.save();
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = 'rgba(220,190,150,0.10)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------ front layer
function slotFrame(ctx, x, y, w, h, ornate) {
  ctx.save();
  // outer dark line
  ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 2;
  ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
  // bevelled iron band
  ctx.strokeStyle = lin(ctx, x, y - 2, x + w * 0.3, y + h + 2, [[0, '#a89a86'], [0.35, '#5a524a'], [0.7, '#2a2622'], [1, '#4a443e']]);
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  // corner caps
  const cap = ornate ? 9 : 7;
  for (const [cx, cy, sx, sy] of [[x - 3, y - 3, 1, 1], [x + w + 3, y - 3, -1, 1], [x - 3, y + h + 3, 1, -1], [x + w + 3, y + h + 3, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cap * sx, cy); ctx.lineTo(cx + cap * 0.45 * sx, cy + cap * 0.45 * sy); ctx.lineTo(cx, cy + cap * sy); ctx.closePath();
    ctx.fillStyle = lin(ctx, cx, cy, cx + cap * sx, cy + cap * sy, [[0, '#d2c4ac'], [1, '#4a423a']]);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
}

function potionFrame(ctx) {
  const { x, y, w, h } = POTION;
  ctx.save();
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 12); ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, x - 1, y - 1, w + 2, h + 2, 10);
  ctx.strokeStyle = lin(ctx, x, y, x + w * 0.3, y + h, [[0, '#a89a86'], [0.35, '#5a524a'], [0.7, '#2a2622'], [1, '#4a443e']]); ctx.lineWidth = 3; ctx.stroke();
  // blood-red gem cap at the top
  const gx = x + w / 2, gy = y - 4;
  ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.beginPath(); ctx.moveTo(gx, gy - 7); ctx.lineTo(gx + 7, gy); ctx.lineTo(gx, gy + 7); ctx.lineTo(gx - 7, gy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = lin(ctx, gx, gy - 5, gx, gy + 5, [[0, '#ff8a70'], [0.5, '#b8140c'], [1, '#3a0202']]);
  ctx.beginPath(); ctx.moveTo(gx, gy - 5); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx, gy + 5); ctx.lineTo(gx - 5, gy); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function manaPotionFrame(ctx) {
  const { x, y, w, h } = MANA_POTION;
  ctx.save();
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 12); ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, x - 1, y - 1, w + 2, h + 2, 10);
  ctx.strokeStyle = lin(ctx, x, y, x + w * 0.3, y + h, [[0, '#a89a86'], [0.35, '#5a524a'], [0.7, '#2a2622'], [1, '#4a443e']]); ctx.lineWidth = 3; ctx.stroke();
  // sapphire-blue gem cap at the top
  const gx = x + w / 2, gy = y - 4;
  ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.beginPath(); ctx.moveTo(gx, gy - 7); ctx.lineTo(gx + 7, gy); ctx.lineTo(gx, gy + 7); ctx.lineTo(gx - 7, gy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = lin(ctx, gx, gy - 5, gx, gy + 5, [[0, '#70a8ff'], [0.5, '#1440b8'], [1, '#02063a']]);
  ctx.beginPath(); ctx.moveTo(gx, gy - 5); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx, gy + 5); ctx.lineTo(gx - 5, gy); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function separator(ctx) {
  // iron spike with an ember gem between the RMB and the number slots
  const x = 415, y0 = PLATE.top - 8, y1 = SLOTS[0].y + SLOT_H();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y0); ctx.lineTo(x + 4, y0 + 18); ctx.lineTo(x + 3, y1); ctx.lineTo(x - 3, y1); ctx.lineTo(x - 4, y0 + 18); ctx.closePath();
  ctx.fillStyle = lin(ctx, x - 4, 0, x + 4, 0, [[0, '#1e1b18'], [0.4, '#8a7e6e'], [1, '#2a2622']]);
  ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
  const gy = SLOTS[0].y + SLOT_H() / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.beginPath(); ctx.ellipse(x, gy, 6.5, 9.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rad(ctx, x - 1.5, gy - 3, 0.5, 9, [[0, '#ffe6a0'], [0.35, '#ff8a2a'], [0.8, '#8a2408'], [1, '#2a0802']]);
  ctx.beginPath(); ctx.ellipse(x, gy, 4.6, 7.6, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
const SLOT_H = () => SLOTS[0].h;

function cage(ctx, cx, cy, flip) {
  const R = GLOBE.R;
  // heavy ring
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R + 16, 0, TAU); ctx.arc(cx, cy, R + 1, 0, TAU, true); ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
  ctx.fillStyle = lin(ctx, cx - R, cy - R, cx + R, cy + R, [[0, '#6c6258'], [0.3, '#3a3530'], [0.65, '#1c1a17'], [1, '#2e2a26']]);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R + 16, 0, TAU); ctx.arc(cx, cy, R + 1, 0, TAU, true); ctx.closePath(); ctx.clip();
  grain(ctx, cx - R - 16, cy - R - 16, (R + 16) * 2, (R + 16) * 2, 900, flip ? 21 : 5, 0.09);
  ctx.restore();
  // ring edges
  ctx.save();
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(0,0,0,0.95)';
  ctx.beginPath(); ctx.arc(cx, cy, R + 16, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R + 1, 0, TAU); ctx.stroke();
  // inner bevel band
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, R + 4, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,205,170,0.32)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, R + 14.6, Math.PI * 0.95, Math.PI * 1.65); ctx.stroke();
  ctx.strokeStyle = 'rgba(230,205,170,0.14)';
  ctx.beginPath(); ctx.arc(cx, cy, R + 2.5, Math.PI * 0.05, Math.PI * 0.7); ctx.stroke();
  // engraved groove along the ring (holds the filigree)
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, R + 9.5, 0, TAU); ctx.stroke();
  ctx.restore();
  // rivets
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + Math.PI / 12;
    if (i % 3 === 1) continue;
    rivet(ctx, cx + Math.cos(a) * (R + 9.5), cy + Math.sin(a) * (R + 9.5), 2.3);
  }
  // talon claws gripping the glass at the diagonals
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    claw(ctx, cx, cy, a, R);
  }
  // crown: spiked crest with an ember gem on top of the cage
  ctx.save();
  ctx.translate(cx, cy - R - 13);
  ctx.beginPath();
  ctx.moveTo(-26, 5); ctx.lineTo(-18, -5); ctx.lineTo(-11, 0); ctx.lineTo(-6, -9); ctx.lineTo(0, -17); ctx.lineTo(6, -9); ctx.lineTo(11, 0); ctx.lineTo(18, -5); ctx.lineTo(26, 5); ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  ctx.fillStyle = lin(ctx, 0, -17, 0, 5, [[0, '#b8a892'], [0.5, '#4a423a'], [1, '#1a1714']]);
  ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 1.4; ctx.stroke();
  const gem = GEMS[flip ? (_resKind || 'rage') : 'health'] || GEMS.rage;
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.beginPath(); ctx.ellipse(0, -3, 5.6, 6.8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rad(ctx, -1.2, -5, 0.3, 7, [[0, gem[0]], [0.45, gem[1]], [1, gem[2]]]);
  ctx.beginPath(); ctx.ellipse(0, -3, 4, 5.2, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Wrought-iron arm that ties a globe cage into the plate. side: -1 = left globe (arm reaches right), 1 = right globe. */
function arm(ctx, cx, cy, dir) {
  const R = GLOBE.R;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(dir, 1);
  ctx.beginPath();
  ctx.moveTo(R + 10, -30);
  ctx.bezierCurveTo(R + 24, -28, R + 34, -10, R + 50, PLATE.top - cy - 1);
  ctx.lineTo(R + 52, PLATE.top - cy + 9);
  ctx.bezierCurveTo(R + 32, PLATE.top - cy + 6, R + 20, -8, R + 12, -16);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  ctx.fillStyle = lin(ctx, R, -26, R + 60, 10, [[0, '#8a7e6e'], [0.5, '#3a352f'], [1, '#1e1b18']]);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 1.3; ctx.stroke();
  // curl at the end of the arm
  ctx.beginPath(); ctx.arc(R + 25, -14, 4.5, Math.PI * 0.2, Math.PI * 1.9); ctx.strokeStyle = 'rgba(30,26,22,1)'; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(170,150,120,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function claw(ctx, cx, cy, a, R) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  // local: +x = outward along the radius
  ctx.beginPath();
  ctx.moveTo(R + 17, -8);
  ctx.bezierCurveTo(R + 6, -9, R - 2, -6, R - 13, 1.5);
  ctx.bezierCurveTo(R - 3, 0, R + 4, 3, R + 17, 8);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.fillStyle = lin(ctx, R - 12, -7, R + 15, 7, [[0, '#d6c8b0'], [0.35, '#7a6e60'], [1, '#221e1a']]);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}

function glass(ctx, cx, cy, seed) {
  const R = GLOBE.R;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
  // rim darkening (curved glass)
  ctx.fillStyle = rad(ctx, cx, cy, R * 0.62, R, [[0, 'rgba(0,0,0,0)'], [0.8, 'rgba(0,0,0,0.22)'], [1, 'rgba(0,0,0,0.6)']]);
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  // big specular crescent
  ctx.save();
  ctx.translate(cx - R * 0.3, cy - R * 0.42); ctx.rotate(-0.55);
  ctx.fillStyle = rad(ctx, 0, 0, 1, R * 0.55, [[0, 'rgba(255,255,255,0.42)'], [0.5, 'rgba(255,255,255,0.12)'], [1, 'rgba(255,255,255,0)']]);
  ctx.scale(1, 0.48); ctx.beginPath(); ctx.arc(0, 0, R * 0.55, 0, TAU); ctx.fill();
  ctx.restore();
  // small hot spot
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(cx - R * 0.42, cy - R * 0.5, 5, 2.6, -0.7, 0, TAU); ctx.fill();
  // thin rim reflection top-left and a faint bounce bottom-right
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, R - 3.5, Math.PI * 1.02, Math.PI * 1.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,220,0.10)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, R - 6, Math.PI * 0.1, Math.PI * 0.45); ctx.stroke();
  // cracks (cracked glass, deterministic)
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const start = -0.4 + rnd() * 0.3 + (seed % 2 ? Math.PI * 0.85 : 0);
  const ox = cx + Math.cos(start) * R, oy = cy + Math.sin(start) * R;
  const crack = (x, y, ang, len, depth) => {
    const pts = [[x, y]];
    let px = x, py = y, a = ang;
    const n = 4 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 0.7; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; pts.push([px, py]); }
    ctx.beginPath(); pts.forEach(([qx, qy], i) => (i ? ctx.lineTo(qx + 0.7, qy + 0.9) : ctx.moveTo(qx + 0.7, qy + 0.9)));
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath(); pts.forEach(([qx, qy], i) => (i ? ctx.lineTo(qx, qy) : ctx.moveTo(qx, qy)));
    ctx.strokeStyle = 'rgba(255,250,240,0.42)'; ctx.lineWidth = 0.8; ctx.stroke();
    if (depth > 0) for (let k = 1; k < pts.length - 1; k += 2) if (rnd() < 0.7) crack(pts[k][0], pts[k][1], a + (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.6), len * 0.45, depth - 1);
  };
  crack(ox, oy, start + Math.PI + (rnd() - 0.5) * 0.4, R * 0.62, 2);
  // impact star at the crack origin
  ctx.strokeStyle = 'rgba(255,250,240,0.3)'; ctx.lineWidth = 0.8;
  for (let i = 0; i < 5; i++) { const a = start + Math.PI + (i - 2) * 0.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(a) * 9, oy + Math.sin(a) * 9); ctx.stroke(); }
  ctx.restore();
}

/** Front layer: slot frames, potion frame, separator, xp frame, globe glass + cages (resKind tints the gem). */
export function drawFront(ctx, resKind = 'rage') {
  _resKind = resKind;
  for (const s of SLOTS) slotFrame(ctx, s.x, s.y, s.w, s.h, s.i < 2);
  potionFrame(ctx);
  manaPotionFrame(ctx);
  separator(ctx);
  // xp frame
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 2; ctx.strokeRect(XP.x - 2, XP.y - 2, XP.w + 4, XP.h + 4);
  ctx.strokeStyle = lin(ctx, 0, XP.y - 1, 0, XP.y + XP.h + 1, [[0, '#8a7e6e'], [1, '#2a2622']]); ctx.lineWidth = 1.2;
  ctx.strokeRect(XP.x - 0.6, XP.y - 0.6, XP.w + 1.2, XP.h + 1.2);
  // segment dividers
  for (let i = 1; i < XP.segments; i++) {
    const x = XP.x + (XP.w * i) / XP.segments;
    ctx.fillStyle = 'rgba(0,0,0,0.9)'; ctx.fillRect(x - 1.2, XP.y - 1, 2.4, XP.h + 2);
    ctx.fillStyle = 'rgba(200,180,150,0.35)'; ctx.fillRect(x - 0.3, XP.y - 3, 0.9, 2);
  }
  // end studs
  rivet(ctx, XP.x - 7, XP.y + XP.h / 2, 3); rivet(ctx, XP.x + XP.w + 7, XP.y + XP.h / 2, 3);
  ctx.restore();
  // plate rivets along the top
  for (const x of [204, 262, 690]) rivet(ctx, x, PLATE.top + 18, 2.2);
}

/** Glow layer: ember filigree in the engraved channels (CSS-animated opacity). */
export function drawFiligree(ctx) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 6;
  ctx.strokeStyle = 'rgba(255,150,60,0.85)'; ctx.lineWidth = 1.1;
  // plate channel with curls
  const curl = (x, y, dir) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 6 * dir, y - 7, x + 14 * dir, y - 2, x + 10 * dir, y + 3);
    ctx.bezierCurveTo(x + 7 * dir, y + 6, x + 4 * dir, y + 1, x + 7 * dir, y - 1);
    ctx.stroke();
  };
  const y = PLATE.top + 9;
  ctx.beginPath(); ctx.moveTo(200, y); ctx.lineTo(388, y); ctx.moveTo(442, y); ctx.lineTo(700, y); ctx.stroke();
  for (const x of [232, 300, 366]) { curl(x, y, 1); curl(x, y, -1); }
  for (const x of [470, 540, 610, 676]) { curl(x, y, 1); curl(x, y, -1); }
  // crest flame
  ctx.beginPath(); ctx.moveTo(415, PLATE.top - 4); ctx.lineTo(415, PLATE.top + 6); ctx.stroke();
  ctx.restore();
}

/** Low-health ring around the health globe (drawn into the dynamic globe layer). */
export function drawLowHealthAura(ctx, k, pulse) {
  if (k <= 0) return;
  const { x, y } = GLOBE.hp, R = GLOBE.R;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const a = (0.25 + 0.75 * pulse) * k;
  ctx.fillStyle = rad(ctx, x, y, R + 6, R + 34, [[0, `rgba(255,40,20,${0.55 * a})`], [0.5, `rgba(200,10,0,${0.25 * a})`], [1, 'rgba(120,0,0,0)']]);
  ctx.beginPath(); ctx.arc(x, y, R + 34, 0, TAU); ctx.arc(x, y, R + 4, 0, TAU, true); ctx.fill();
  ctx.restore();
}
