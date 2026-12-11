// Die Zeichnung des Resonanzgeflechts: Grund, Ringe, gewebte Fäden, Fassungen, Kern und Erinnerungen auf einer Leinwand.
//   new WeaveView(canvas) · setTree(cls, tree) · resize(w, h, dpr, inset) · fit(snap) · focus(branchId | 'foreign' | null)
//   zoomAt(x, y, faktor) · pan(dx, dy) · hit(x, y) → {kind: 'node'|'memory'|'branch'|'core', …} | null · screenOf(node)
//   pulse(node) (gelernt) · open() (Auftakt) · draw(dt, model)
// model: {alloc, points, hover, state(id), gate(branch, row) → offen?, memories: [{id, lit, …}], vaelith: bool, names}
// Weltkoordinaten stehen in src/data/talents.js (WEAVE); der Kern liegt bei (0, 0).
import { WEAVE, talentName, branchName } from '../../data/talents.js';
import { nodeEmblem, branchCrest, elementGlow } from './emblems.js';

const TAU = Math.PI * 2;
const FONT = '"Cinzel", "Trajan Pro", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
const RAD = { stat: 33, mod: 40, seal: 50, cross: 43, foreign: 40 };
const SHAPE = { stat: 'round', mod: 'hex', seal: 'oct', cross: 'diamond', foreign: 'hex' };
const CY = -44;                 // Mitte der Ansicht liegt etwas über dem Kern
const VEIL_Y = 300;             // Schild von Vaeliths Faden
const MAX_ZOOM = 1.7;
const VEIL_COL = '#c79aff', VEIL_COL2 = '#8ff0e0';

const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => 1 - (1 - k) ** 3;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

function shapePath(ctx, shape, r) {
  ctx.beginPath();
  if (shape === 'round') { ctx.arc(0, 0, r, 0, TAU); return; }
  const [n, off, k] = shape === 'hex' ? [6, -90, 1.06] : shape === 'oct' ? [8, 22.5, 1.04] : [4, -90, 1.16];
  for (let i = 0; i < n; i++) { const a = (off + 360 / n * i) * Math.PI / 180; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * k); }
  ctx.closePath();
}

// ------------------------------------------------------------------------------------------------ Fassungen
const TONE = {
  iron: ['#857a6c', '#423b34', '#171310', '#5c5248'],
  bronze: ['#d8a468', '#7c4f2a', '#2a180c', '#a87542'],
  gold: ['#fff0c0', '#d99a3e', '#5c340f', '#ffd382'],
};
const sockets = new Map();
/** Gegossene Fassung um einen Knoten: äußerer Ring, Kehle, Nieten. Radius 100 in einer Fläche von 280 × 280. */
function socket(shape, tone) {
  const key = shape + tone;
  let c = sockets.get(key);
  if (c) return c;
  const [cv, x] = canvas(280, 280), T = TONE[tone];
  x.translate(140, 140);
  x.save(); x.shadowColor = 'rgba(0,0,0,.95)'; x.shadowBlur = 16; x.shadowOffsetY = 7;
  shapePath(x, shape, 120); x.fillStyle = '#080604'; x.fill(); x.restore();
  const g = x.createLinearGradient(-70, -118, 60, 118);
  g.addColorStop(0, T[0]); g.addColorStop(0.35, T[1]); g.addColorStop(0.62, T[2]); g.addColorStop(1, T[3]);
  shapePath(x, shape, 117); x.fillStyle = g; x.fill();
  // gedrehter Draht in der Kehle
  x.save(); shapePath(x, shape, 110); x.lineWidth = 4.5; x.strokeStyle = 'rgba(0,0,0,.65)'; x.stroke();
  x.setLineDash([5, 4]); x.lineWidth = 2.6; x.strokeStyle = T[0]; x.globalAlpha = 0.75; x.stroke(); x.restore();
  shapePath(x, shape, 103); x.fillStyle = '#060403'; x.fill();
  shapePath(x, shape, 103); x.lineWidth = 2; x.strokeStyle = T[3]; x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1;
  // Nieten an den Ecken, bei runden Fassungen an den vier Seiten
  const n = shape === 'round' ? 4 : shape === 'hex' ? 6 : shape === 'oct' ? 8 : 4, off = shape === 'oct' ? 22.5 : shape === 'round' ? 45 : -90;
  const R = shape === 'round' ? 111 : shape === 'diamond' ? 124 : 115;
  for (let i = 0; i < n; i++) {
    const a = (off + 360 / n * i) * Math.PI / 180, px = Math.cos(a) * R, py = Math.sin(a) * R, r = shape === 'round' ? 6.5 : 8.5;
    const rg = x.createRadialGradient(px - 2, py - 3, 0, px, py, r);
    rg.addColorStop(0, T[0]); rg.addColorStop(0.5, T[1]); rg.addColorStop(1, '#080504');
    x.fillStyle = rg; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
  }
  sockets.set(key, cv);
  return cv;
}

const dims = new Map();
/** Emblem eines verschlossenen Knotens: entfärbt und abgedunkelt. */
function dimEmblem(node, size, bright) {
  const key = `${node.id}@${size}@${bright}`;
  let c = dims.get(key);
  if (!c) { const [cv, x] = canvas(size, size); x.filter = `grayscale(.55) brightness(${bright}) contrast(1.05)`; x.drawImage(nodeEmblem(node, size), 0, 0); dims.set(key, c = cv); }
  return c;
}

const glows = new Map();
function glow(color) {
  let c = glows.get(color);
  if (!c) {
    const [cv, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, hexA(color, 0.95)); g.addColorStop(0.25, hexA(color, 0.5)); g.addColorStop(0.6, hexA(color, 0.12)); g.addColorStop(1, hexA(color, 0));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); glows.set(color, c = cv);
  }
  return c;
}

// ------------------------------------------------------------------------------------------------ Grund
const BG = { w: 2300, h: 1700 };
function paintGround(tree) {
  const [cv, x] = canvas(BG.w, BG.h), rnd = rng(77 + tree.branches[0].id.length * 131);
  x.fillStyle = '#0a0706'; x.fillRect(0, 0, BG.w, BG.h);
  x.translate(BG.w / 2, BG.h / 2 - CY);
  const sx = WEAVE.stretchX, sy = WEAVE.stretchY;
  const blob = (px, py, r, col, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, hexA(col, a)); g.addColorStop(0.5, hexA(col, a * 0.35)); g.addColorStop(1, hexA(col, 0)); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  x.globalCompositeOperation = 'lighter';
  for (const b of tree.branches) { const a = b.angle * Math.PI / 180; blob(Math.cos(a) * 400 * sx, Math.sin(a) * 400 * sy, 600, b.color, 0.3); }
  blob(0, 380, 430, '#5a3f9a', 0.4); blob(0, 0, 330, '#ff9a4a', 0.22);
  // das Gewebe: Spiralfäden in beide Richtungen, gefärbt nach dem Strang, in dessen Richtung sie laufen
  const colorAt = (deg) => {
    let best = null, bd = 1e9;
    for (const b of tree.branches) { const d = Math.abs(((deg - b.angle + 540) % 360) - 180); if (d < bd) { bd = d; best = b.color; } }
    const dv = Math.abs(((deg - 90 + 540) % 360) - 180);
    return dv < bd ? '#8f78d8' : best;
  };
  for (const dir of [1, -1]) {
    for (let i = 0; i < 96; i++) {
      const a0 = i / 96 * 360 + rnd() * 2.5, wob = rnd() * TAU;
      x.beginPath();
      for (let r = 58; r < 1050; r += 14) {
        const a = (a0 + dir * Math.sqrt(r) * 3.1 + Math.sin(r * 0.012 + wob) * 1.6) * Math.PI / 180;
        x[r === 58 ? 'moveTo' : 'lineTo'](Math.cos(a) * r * sx, Math.sin(a) * r * sy);
      }
      x.strokeStyle = hexA(colorAt((a0 + dir * 60 + 720) % 360), 0.07 + rnd() * 0.08); x.lineWidth = 0.7 + rnd() * 1.3; x.stroke();
    }
  }
  // Staub im Gewebe
  for (let i = 0; i < 900; i++) {
    const a = rnd() * TAU, r = 70 + rnd() * 900, s = rnd() < 0.06 ? 1.9 : 0.6 + rnd() * 0.7;
    x.fillStyle = hexA(colorAt(a * 180 / Math.PI), 0.12 + rnd() * 0.4); x.fillRect(Math.cos(a) * r * sx, Math.sin(a) * r * sy, s, s);
  }
  x.globalCompositeOperation = 'source-over';
  // eingelegte Ringe: Kerbe, Bronzeband, Teilstriche, Zeichen der Erbauer
  WEAVE.rings.forEach((r, i) => {
    const el = (rr) => { x.beginPath(); x.ellipse(0, 0, rr * sx, rr * sy, 0, 0, TAU); };
    el(r); x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.42)'; x.stroke();
    el(r - 3.4); x.lineWidth = 1; x.strokeStyle = 'rgba(214,160,98,.26)'; x.stroke();
    el(r + 3.4); x.lineWidth = 1; x.strokeStyle = 'rgba(214,160,98,.15)'; x.stroke();
    const n = 60 + i * 24;
    x.lineWidth = 1; x.strokeStyle = 'rgba(214,160,98,.22)'; x.beginPath();
    for (let k = 0; k < n; k++) { const a = k / n * TAU, l = k % 6 ? 4 : 9; x.moveTo(Math.cos(a) * (r + 6) * sx, Math.sin(a) * (r + 6) * sy); x.lineTo(Math.cos(a) * (r + 6 + l) * sx, Math.sin(a) * (r + 6 + l) * sy); }
    x.stroke();
    if (i % 2) {
      x.lineWidth = 1.5; x.strokeStyle = 'rgba(224,176,116,.3)';
      const m = 34 + i * 10;
      for (let k = 0; k < m; k++) {
        const a = (k + 0.5) / m * TAU;
        x.save(); x.translate(Math.cos(a) * (r + 24) * sx, Math.sin(a) * (r + 24) * sy); x.rotate(a + Math.PI / 2);
        x.beginPath(); x.moveTo(0, -6); x.lineTo(0, 6);
        for (let q = 0; q < 2; q++) { const y = -5 + rnd() * 8, s = rnd() < 0.5 ? -1 : 1; x.moveTo(0, y); x.lineTo(4.5 * s, y + (rnd() - 0.5) * 7); }
        x.stroke(); x.restore();
      }
    }
  });
  // Körnung
  for (let i = 0; i < 9000; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,220,180,.025)' : 'rgba(0,0,0,.1)'; x.fillRect((rnd() - 0.5) * BG.w, (rnd() - 0.5) * BG.h + CY, 1.6, 1.6); }
  // zum Rand hin verlischt der Grund, damit breite Bildschirme keine Kante sehen
  x.setTransform(BG.w / 2, 0, 0, BG.h / 2, BG.w / 2, BG.h / 2);
  const f = x.createRadialGradient(0, 0, 0.62, 0, 0, 1); f.addColorStop(0, 'rgba(7,5,4,0)'); f.addColorStop(1, '#070504');
  x.fillStyle = f; x.fillRect(-1, -1, 2, 2);
  return cv;
}

// ------------------------------------------------------------------------------------------------ Fäden
/** Gewebter Faden zwischen zwei Punkten: zwei umeinander laufende Stränge und eine Mittellinie. bend: Auslenkung. */
function thread(a, b, bend = 0, cut = [0, 0]) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const mx = (a.x + b.x) / 2 + nx * bend, my = (a.y + b.y) / 2 + ny * bend;
  const pts = [], n = Math.max(12, Math.round(L / 5));
  const t0 = cut[0] / L, t1 = 1 - cut[1] / L;
  for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, u = 1 - t; pts.push({ x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y }); }
  return braid(pts);
}
function braid(pts) {
  const A = new Path2D(), B = new Path2D(), C = new Path2D();
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const tx = q.x - o.x, ty = q.y - o.y, l = Math.hypot(tx, ty) || 1;
    if (i) s += Math.hypot(p.x - o.x, p.y - o.y);
    const w = Math.sin(s / 7.2) * 3.1, wx = -ty / l * w, wy = tx / l * w, m = i ? 'lineTo' : 'moveTo';
    A[m](p.x + wx, p.y + wy); B[m](p.x - wx, p.y - wy); C[m](p.x, p.y);
  }
  return { A, B, C, pts, len: s };
}
const along = (th, k) => { const f = clamp(k, 0, 1) * (th.pts.length - 1), i = Math.min(th.pts.length - 2, f | 0), t = f - i, a = th.pts[i], b = th.pts[i + 1]; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; };

export class WeaveView {
  constructor(cv) {
    this.cv = cv;
    this.x = cv.getContext('2d');
    this.cam = { x: 0, y: CY, z: 0.5 }; this.to = { ...this.cam };
    this.w = 800; this.h = 600; this.dpr = 1; this.inset = { t: 0, b: 0, l: 0, r: 0 };
    this.t = 0; this.intro = 0; this.sparks = []; this.waves = []; this.runs = [];
    this.grounds = {};
  }

  setTree(cls, tree) {
    if (this.cls === cls) return;
    this.cls = cls; this.tree = tree;
    this.ground = this.grounds[cls] || (this.grounds[cls] = paintGround(tree));
    this.nodes = new Map(tree.nodes.map((n) => [n.id, n]));
    this.color = {};
    for (const b of tree.branches) this.color[b.id] = b.color;
    const colorOf = (n) => (n.kind === 'foreign' ? VEIL_COL : n.kind === 'cross' ? this.color[n.branches[0]] : this.color[n.branch]);
    this.colorOf = colorOf;
    this.edges = [];
    const core = { x: 0, y: 0 };
    for (const n of tree.nodes) {
      const r = RAD[n.kind];
      if (n.kind === 'foreign') continue;
      if (!n.requires.length) { this.edges.push({ from: null, to: n.id, color: colorOf(n), th: thread(core, n.pos, n.col * -9, [46, r]) }); continue; }
      for (const id of n.requires) {
        const p = this.nodes.get(id);
        const crossCol = n.kind === 'cross' ? colorOf(p) : colorOf(n);
        this.edges.push({ from: id, to: n.id, color: crossCol, th: thread(p.pos, n.pos, n.kind === 'cross' ? 14 : n.col * p.col < 0 ? n.col * 12 : n.col * -7, [RAD[p.kind], r]), weak: n.kind === 'cross' });
      }
    }
    // Vaeliths Faden: zwei Bögen vom Kern um den Kreuzknoten, dann auf die vier fremden Zeichen
    const curve = (p0, c1, c2, p1) => { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, u = 1 - t; pts.push({ x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x, y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y }); } return braid(pts); };
    this.veil = [-1, 1].map((s) => curve({ x: 16 * s, y: 44 }, { x: 92 * s, y: 110 }, { x: 92 * s, y: 230 }, { x: 44 * s, y: VEIL_Y - 16 }));
    this.foreign = tree.nodes.filter((n) => n.kind === 'foreign');
    this.veilEdges = this.foreign.map((n) => ({ to: n.id, th: thread({ x: Math.sign(n.pos.x) * 60, y: VEIL_Y + 6 }, n.pos, Math.sign(n.pos.x) * -10, [0, RAD.foreign]) }));
    // Schilder der Stränge: zwischen den beiden Siegeln
    this.plaques = tree.branches.map((b) => { const a = b.angle * Math.PI / 180, r = WEAVE.rings[4]; return { b, x: Math.cos(a) * r * WEAVE.stretchX, y: Math.sin(a) * r * WEAVE.stretchY }; });
    for (const p of this.plaques) p.x -= Math.sign(Math.round(p.x)) * 52;   // die Schilder links und rechts rücken nach innen
    this.order = [...tree.nodes].sort((a, b) => RAD[a.kind] - RAD[b.kind]);
  }

  // -------------------------------------------------------------------------------------------- Kamera
  resize(w, h, dpr, inset) {
    this.w = w; this.h = h; this.dpr = dpr; this.inset = { ...this.inset, ...inset };
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.fit(true);
  }
  get view() { const i = this.inset; return { cx: i.l + (this.w - i.l - i.r) / 2, cy: i.t + (this.h - i.t - i.b) / 2, w: this.w - i.l - i.r, h: this.h - i.t - i.b }; }
  get minZoom() { const v = this.view; return Math.min(v.w / (WEAVE.half.x * 2 + 30), v.h / 1065); }
  fit(snap = false) { Object.assign(this.to, { x: 0, y: CY, z: Math.min(1.15, this.minZoom) }); this.focused = null; if (snap) Object.assign(this.cam, this.to); }
  focus(id) {
    if (!id || this.focused === id) { this.fit(); return; }
    const b = this.tree.branches.find((x) => x.id === id), v = this.view;
    const a = b ? b.angle * Math.PI / 180 : Math.PI / 2, r = b ? 375 : 320;
    Object.assign(this.to, { x: Math.cos(a) * r * WEAVE.stretchX, y: Math.sin(a) * r * WEAVE.stretchY, z: Math.max(this.minZoom * 1.25, Math.min(MAX_ZOOM, Math.min(v.w / 640, v.h / 620))) });
    this.focused = id;
  }
  _bound() { this.to.z = clamp(this.to.z, this.minZoom * 0.92, MAX_ZOOM); this.to.x = clamp(this.to.x, -WEAVE.half.x, WEAVE.half.x); this.to.y = clamp(this.to.y, -WEAVE.half.y, WEAVE.half.y); }
  zoomAt(sx, sy, f) {
    const v = this.view, T = this.to, wx = T.x + (sx - v.cx) / T.z, wy = T.y + (sy - v.cy) / T.z;
    T.z = clamp(T.z * f, this.minZoom * 0.92, MAX_ZOOM);
    T.x = wx - (sx - v.cx) / T.z; T.y = wy - (sy - v.cy) / T.z;
    if (T.z <= this.minZoom * 1.03) { T.x = 0; T.y = CY; }
    this.focused = null; this._bound();
  }
  pan(dx, dy) { this.to.x -= dx / this.to.z; this.to.y -= dy / this.to.z; this._bound(); this.cam.x = this.to.x; this.cam.y = this.to.y; this.focused = null; }
  screenOf(p) { const v = this.view; return { x: v.cx + (p.x - this.cam.x) * this.cam.z, y: v.cy + (p.y - this.cam.y) * this.cam.z }; }
  radiusOf(n) { return RAD[n.kind] * 1.2 * this.cam.z; }

  hit(sx, sy) {
    const v = this.view, x = this.cam.x + (sx - v.cx) / this.cam.z, y = this.cam.y + (sy - v.cy) / this.cam.z;
    let best = null, bd = 1e9;
    for (const n of this.tree.nodes) { const d = Math.hypot(n.pos.x - x, n.pos.y - y) - RAD[n.kind] * 1.18; if (d < Math.max(0, 4 / this.cam.z) && d < bd) { bd = d; best = n; } }
    if (best) return { kind: 'node', node: best };
    for (const m of this.mem || []) if (Math.hypot(m.x - x, m.y - y) < Math.max(17, 11 / this.cam.z)) return { kind: 'memory', id: m.id, pos: m };
    if (Math.hypot(x, y) < WEAVE.core) return { kind: 'core' };
    for (const p of this.plaques) if (Math.abs(x - p.x) < this.plaqueW / 2 && Math.abs(y - p.y) < 30 * this.plaqueK) return { kind: 'branch', id: p.b.id, pos: p };
    if (Math.abs(x) < this.plaqueW / 2 && Math.abs(y - VEIL_Y) < 26 * this.plaqueK) return { kind: 'branch', id: 'foreign', pos: { x: 0, y: VEIL_Y } };
    return null;
  }

  // -------------------------------------------------------------------------------------------- Wirkung
  open() { this.intro = 0; this.sparks.length = 0; this.waves.length = 0; this.runs.length = 0; }
  /** Ein gelernter Rang: Licht läuft vom Kern herbei, dann schlägt der Knoten an. */
  pulse(node) {
    const col = this.colorOf(node), e = this.edges.find((x) => x.to === node.id && (!x.from || this.alloc?.[x.from] > 0)) || this.veilEdges.find((x) => x.to === node.id);
    const strike = () => {
      this.waves.push({ x: node.pos.x, y: node.pos.y, t: 0, r: RAD[node.kind], col });
      const n = node.kind === 'stat' ? 16 : 34;
      for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = 60 + Math.random() * 190; this.sparks.push({ x: node.pos.x + Math.cos(a) * RAD[node.kind], y: node.pos.y + Math.sin(a) * RAD[node.kind], vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, d: 0.5 + Math.random() * 0.7, r: 2 + Math.random() * 4, col }); }
    };
    if (e) this.runs.push({ th: e.th, t: 0, d: 0.3, col, done: strike }); else strike();
  }

  // -------------------------------------------------------------------------------------------- Bild
  draw(dt, M) {
    const x = this.x, C = this.cam, T = this.to;
    this.t += dt; this.intro = Math.min(1, this.intro + dt / 0.9);
    const k = 1 - Math.exp(-dt * 11);
    C.x += (T.x - C.x) * k; C.y += (T.y - C.y) * k; C.z += (T.z - C.z) * k;
    this.alloc = M.alloc; this.M = M;
    const v = this.view, d = this.dpr, t = this.t;
    x.setTransform(d, 0, 0, d, 0, 0);
    x.fillStyle = '#070504'; x.fillRect(0, 0, this.w, this.h);
    x.setTransform(d * C.z, 0, 0, d * C.z, d * (v.cx - C.x * C.z), d * (v.cy - C.y * C.z));
    x.drawImage(this.ground, -BG.w / 2, -BG.h / 2 + CY);
    this.plaqueK = Math.max(1, 0.62 / C.z); this.plaqueW = 208 * this.plaqueK;
    this._rings(x, M, t);
    this._threads(x, M, t);
    this._core(x, M, t);
    for (const p of this.plaques) this._plaque(x, p.x, p.y, branchName(p.b.id), `${M.branchPoints(p.b.id)}`, p.b.color, M.hover?.id === p.b.id, branchCrest(p.b, 96));
    this._plaque(x, 0, VEIL_Y, M.names.foreign, null, M.vaelith ? VEIL_COL : '#6a5f86', M.hover?.id === 'foreign', null);
    for (const n of this.order) this._node(x, n, M, t);
    this._names(x, M);
    this._fx(x, dt);
    // Rand abdunkeln
    x.setTransform(d, 0, 0, d, 0, 0);
    const g = x.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.42, this.w / 2, this.h / 2, Math.hypot(this.w, this.h) * 0.56);
    g.addColorStop(0, 'rgba(4,3,2,0)'); g.addColorStop(1, 'rgba(4,3,2,.82)');
    x.fillStyle = g; x.fillRect(0, 0, this.w, this.h);
  }

  /** Einblenden von innen nach außen. */
  _in(r) { return this.intro >= 1 ? 1 : ease(clamp(this.intro * 2.1 - r / 600, 0, 1)); }

  _rings(x, M, t) {
    const sx = WEAVE.stretchX, sy = WEAVE.stretchY;
    x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    for (const b of this.tree.branches) {
      const a = b.angle * Math.PI / 180;
      WEAVE.rings.forEach((r, i) => {
        if (!M.gate(b.id, i)) return;
        const half = (WEAVE.spread[i] + 13) * Math.PI / 180, al = this._in(r) * (0.36 + 0.07 * Math.sin(t * 1.4 + i));
        x.beginPath(); x.ellipse(0, 0, r * sx, r * sy, 0, a - half, a + half);
        x.strokeStyle = hexA(b.color, al * 0.3); x.lineWidth = 13; x.stroke();
        x.strokeStyle = hexA(b.color, al); x.lineWidth = 2; x.stroke();
      });
    }
    x.restore();
  }

  _thread(x, th, col, lit, al, t, seed) {
    x.lineJoin = x.lineCap = 'round';
    x.globalAlpha = al;
    x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 9; x.stroke(th.C);
    if (!lit) {
      x.lineWidth = 1.9; x.strokeStyle = '#8a6a48'; x.stroke(th.A); x.strokeStyle = '#57432f'; x.stroke(th.B);
      x.globalAlpha = 1; return;
    }
    x.save(); x.globalCompositeOperation = 'lighter';
    x.strokeStyle = hexA(col, 0.2); x.lineWidth = 17; x.stroke(th.C);
    x.strokeStyle = hexA(col, 0.3); x.lineWidth = 8; x.stroke(th.C);
    x.restore();
    x.lineWidth = 2.5; x.strokeStyle = col; x.stroke(th.A); x.strokeStyle = '#fff1d8'; x.stroke(th.B);
    x.save(); x.globalCompositeOperation = 'lighter';
    const n = Math.max(1, Math.round(th.len / 70)), g = glow(col);
    for (let i = 0; i < n; i++) { const p = along(th, (t * 0.28 + i / n + seed) % 1); x.drawImage(g, p.x - 11, p.y - 11, 22, 22); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(p.x - 1.1, p.y - 1.1, 2.2, 2.2); }
    x.restore();
    x.globalAlpha = 1;
  }

  _threads(x, M, t) {
    const has = (id) => !id || M.alloc[id] > 0;
    const hov = M.hover?.node;
    this.edges.forEach((e, i) => {
      const to = this.nodes.get(e.to), lit = has(e.from) && has(e.to);
      const al = this._in(Math.hypot(to.pos.x / WEAVE.stretchX, to.pos.y) * 0.9) * (lit ? 1 : e.weak ? 0.62 : 0.92);
      this._thread(x, e.th, e.color, lit, al, t, i * 0.37 % 1);
      // ein Weg, den man jetzt gehen könnte, glimmt beim Überfahren
      if (!lit && hov && (hov.id === e.to || hov.id === e.from) && has(e.from)) { x.save(); x.globalCompositeOperation = 'lighter'; x.setLineDash([3, 9]); x.lineDashOffset = -t * 26; x.lineWidth = 3; x.strokeStyle = hexA(e.color, 0.9); x.stroke(e.th.C); x.restore(); }
    });
    for (const th of this.veil) this._thread(x, th, VEIL_COL, M.vaelith, this._in(260) * (M.vaelith ? 0.85 : 0.5), t, 0.2);
    this.veilEdges.forEach((e, i) => this._thread(x, e.th, i % 2 ? VEIL_COL : VEIL_COL2, M.vaelith && has(e.to), this._in(380) * (M.vaelith ? 1 : 0.5), t, i * 0.21));
    // die Kette zwischen zwei Siegeln
    for (const b of this.tree.branches) {
      const [a, c] = this.tree.nodes.filter((n) => n.branch === b.id && n.kind === 'seal');
      x.save(); x.globalAlpha = this._in(560); x.setLineDash([1, 10]); x.lineCap = 'round'; x.lineWidth = 5.5; x.strokeStyle = '#0a0705'; x.beginPath(); x.moveTo(a.pos.x, a.pos.y); x.lineTo(c.pos.x, c.pos.y); x.stroke();
      x.lineWidth = 3.4; x.strokeStyle = '#8a6238'; x.stroke(); x.restore();
    }
  }

  _core(x, M, t) {
    const R = WEAVE.core, beat = 0.5 + 0.5 * Math.sin(t * 1.9), free = M.points > 0;
    const col = this.tree.branches[0].color, warm = '#ffb45a';
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = (free ? 0.75 + beat * 0.25 : 0.4) * this._in(0); x.drawImage(glow(warm), -R * 2.5, -R * 2.5, R * 5, R * 5); x.restore();
    // Erinnerungen: kleine Sterne auf ihrer eigenen Bahn
    const n = M.memories.length;
    x.save(); x.beginPath(); x.ellipse(0, 0, WEAVE.memoryR * 1.1, WEAVE.memoryR * 0.94, 0, 0, TAU); x.lineWidth = 1; x.strokeStyle = 'rgba(230,180,120,.3)'; x.setLineDash([2, 6]); x.stroke(); x.restore();
    this.mem = M.memories.map((m, i) => {
      const a = -Math.PI / 2 + (i + 0.5) / n * TAU, px = Math.cos(a) * WEAVE.memoryR * 1.1, py = Math.sin(a) * WEAVE.memoryR * 0.94;
      const hot = M.hover?.kind === 'memory' && M.hover.id === m.id, r = (m.lit ? 10 : 7) * (hot ? 1.3 : 1);
      x.save(); x.translate(px, py); x.globalAlpha = this._in(60);
      if (m.lit) { x.globalCompositeOperation = 'lighter'; x.drawImage(glow('#ffe2a0'), -26, -26, 52, 52); x.globalCompositeOperation = 'source-over'; }
      x.rotate(Math.sin(t * 0.6 + i) * 0.12);
      x.beginPath(); for (let q = 0; q < 8; q++) { const b = q / 8 * TAU - Math.PI / 2, rr = q % 2 ? r * 0.42 : r * 1.25; x[q ? 'lineTo' : 'moveTo'](Math.cos(b) * rr, Math.sin(b) * rr); } x.closePath();
      x.fillStyle = m.lit ? '#fff6dc' : '#1c150f'; x.fill(); x.lineWidth = 1.3; x.strokeStyle = m.lit ? '#ffcf7a' : hot ? '#e0b070' : '#7a5c3a'; x.stroke();
      x.restore();
      return { id: m.id, x: px, y: py };
    });
    // Kern: gefasster Splitter mit den freien Punkten
    x.save(); x.globalAlpha = this._in(0);
    x.drawImage(socket('round', free ? 'gold' : 'bronze'), -R * 1.2, -R * 1.2, R * 2.4, R * 2.4);
    const g = x.createRadialGradient(-8, -12, 2, 0, 0, R * 0.9);
    g.addColorStop(0, free ? '#ffcf86' : '#6a4a30'); g.addColorStop(0.45, free ? '#a84d18' : '#37221a'); g.addColorStop(1, '#100705');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 0.87, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.arc(0, 0, R * 0.87, 0, TAU); x.clip();
    x.globalCompositeOperation = 'lighter'; x.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.12; x.strokeStyle = hexA(i % 3 ? warm : col, 0.22 + beat * 0.12); x.beginPath(); x.moveTo(Math.cos(a) * R, Math.sin(a) * R); x.lineTo(Math.cos(a + 2.3) * R, Math.sin(a + 2.3) * R); x.stroke(); }
    x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#000'; x.shadowBlur = 6;
    x.font = '700 42px ' + FONT; x.fillStyle = free ? '#fff4d8' : '#b89a76'; x.fillText(String(M.points), 0, -5);
    x.font = '600 11.5px ' + FONT; x.fillStyle = free ? '#ffd9a0' : '#8c7354'; x.fillText(M.names.free.toUpperCase(), 0, 23);
    x.restore();
  }

  _plaque(x, px, py, name, num, col, hot, crest) {
    const k = this.plaqueK, w = this.plaqueW, h = 44 * k;
    x.save(); x.translate(px, py); x.globalAlpha = this._in(540);
    const p = new Path2D(); const c = 13 * k, W = w / 2, H = h / 2;
    p.moveTo(-W + c, -H); p.lineTo(W - c, -H); p.lineTo(W, 0); p.lineTo(W - c, H); p.lineTo(-W + c, H); p.lineTo(-W, 0); p.closePath();
    x.save(); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 14; x.shadowOffsetY = 4; x.fillStyle = '#120c08'; x.fill(p); x.restore();
    const g = x.createLinearGradient(0, -H, 0, H); g.addColorStop(0, '#3b2819'); g.addColorStop(0.5, '#20150d'); g.addColorStop(1, '#140d08'); x.fillStyle = g; x.fill(p);
    const b = x.createLinearGradient(0, -H, 0, H); b.addColorStop(0, hot ? '#ffe2ac' : '#d09a5c'); b.addColorStop(1, '#5a3819'); x.strokeStyle = b; x.lineWidth = 2.2 * k; x.stroke(p);
    x.save(); x.scale(0.94, 0.8); x.strokeStyle = hexA(col, hot ? 0.75 : 0.4); x.lineWidth = 1; x.stroke(p); x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = hexA(col, 0.9); x.shadowBlur = 10;
    let size = 18.5 * k; x.font = `600 ${size}px ${FONT}`;
    const room = w - (crest ? 78 : 44) * k, tw = x.measureText(name).width; if (tw > room) { size *= room / tw; x.font = `600 ${size}px ${FONT}`; }
    x.fillStyle = '#f6e6c8'; x.fillText(name, crest ? (num !== null ? 4 * k : 10 * k) : 0, 1 * k);
    x.shadowBlur = 0;
    if (crest) { const s = 46 * k; x.drawImage(socket('round', 'bronze'), -W - s * 0.36, -s * 0.7, s * 1.4, s * 1.4); x.drawImage(crest, -W - s * 0.16, -s / 2, s, s); }
    if (num !== null) {
      const r = 14 * k; x.beginPath(); x.arc(W - 4 * k, 0, r, 0, TAU); x.fillStyle = '#0d0805'; x.fill(); x.strokeStyle = b; x.lineWidth = 1.8 * k; x.stroke();
      x.font = `700 ${14.5 * k}px ${FONT}`; x.fillStyle = num === '0' ? '#8c7354' : col; x.fillText(num, W - 4 * k, 1 * k);
    }
    x.restore();
  }

  _node(x, n, M, t) {
    const st = M.state(n.id), r = RAD[n.kind], col = this.colorOf(n), rank = M.alloc[n.id] || 0, hot = M.hover?.node === n;
    const inA = this._in(Math.hypot(n.pos.x / WEAVE.stretchX, n.pos.y / WEAVE.stretchY));
    if (inA <= 0) return;
    const on = rank > 0, can = st === 'available' && M.points > 0, shape = SHAPE[n.kind];
    x.save(); x.translate(n.pos.x, n.pos.y);
    const s = (hot ? 1.1 : 1) * (0.7 + 0.3 * inA); x.scale(s, s); x.globalAlpha = inA;
    if (on || can || hot) {
      x.save(); x.globalCompositeOperation = 'lighter';
      x.globalAlpha = inA * (on ? (st === 'maxed' ? 0.62 : 0.45) : can ? 0.3 + 0.24 * Math.sin(t * 2.6 + n.pos.x * 0.01) : 0.22);
      const R = r * (n.kind === 'seal' && on ? 2.7 : 2.15); x.drawImage(glow(col), -R, -R, R * 2, R * 2);
      if (n.element2 && on) x.drawImage(glow(this.color[n.branches[1]]), -R * 0.6, -R * 0.9, R * 1.9, R * 1.9);
      x.restore();
    }
    // ein gebrochenes Siegel strahlt
    if (n.kind === 'seal' && on) { x.save(); x.rotate(t * 0.1); x.strokeStyle = hexA(col, 0.55); x.lineWidth = 2; for (let i = 0; i < 16; i++) { x.rotate(TAU / 16); x.beginPath(); x.moveTo(0, r * 1.3); x.lineTo(0, r * (i % 2 ? 1.46 : 1.62)); x.stroke(); } x.restore(); }
    x.drawImage(socket(shape, on ? 'gold' : can || hot ? 'bronze' : 'iron'), -r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
    const px = this.cam.z * this.dpr * r * 2 > 110 ? 192 : this.cam.z * this.dpr * r * 2 > 56 ? 128 : 72;
    const f = shape === 'round' ? 1.02 : shape === 'hex' ? 1.07 : shape === 'oct' ? 1.05 : 1.17;
    x.drawImage(on || can ? nodeEmblem(n, px) : dimEmblem(n, px, st === 'sealed' ? 0.42 : st === 'available' ? 1 : 0.8), -r * f, -r * f, r * 2 * f, r * 2 * f);
    if (on) { x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = inA * 0.5; x.drawImage(nodeEmblem(n, px), -r * f, -r * f, r * 2 * f, r * 2 * f); x.restore(); }
    if (st === 'sealed') { // verschlossen: zwei Bänder und ein Riss
      x.strokeStyle = '#17110c'; x.lineWidth = 8; x.beginPath(); x.moveTo(-r * 0.7, -r * 0.7); x.lineTo(r * 0.7, r * 0.7); x.moveTo(r * 0.7, -r * 0.7); x.lineTo(-r * 0.7, r * 0.7); x.stroke();
      x.strokeStyle = '#6d5238'; x.lineWidth = 4.5; x.stroke();
    }
    if (n.maxRank > 1) {
      for (let i = 0; i < n.maxRank; i++) {
        const a = Math.PI / 2 + (n.maxRank / 2 - 0.5 - i) * 0.42, qx = Math.cos(a) * r * 1.16, qy = Math.sin(a) * r * 1.16, full = i < rank;
        x.save(); x.translate(qx, qy); x.rotate(Math.PI / 4); x.fillStyle = '#0a0604'; x.fillRect(-6.6, -6.6, 13.2, 13.2); x.fillStyle = full ? col : '#2e241b'; x.fillRect(-4.5, -4.5, 9, 9); if (full) { x.fillStyle = 'rgba(255,255,255,.65)'; x.fillRect(-4.5, -4.5, 5, 5); } x.restore();
      }
    }
    x.restore();
  }

  /** Namen unter den Knoten, sobald man nah genug ist. */
  _names(x, M) {
    const nz = clamp((this.cam.z - 0.82) / 0.14, 0, 1);
    if (nz <= 0) return;
    x.save(); x.font = '600 12.5px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'top'; x.lineWidth = 4; x.strokeStyle = 'rgba(5,3,2,.9)'; x.lineJoin = 'round';
    for (const n of this.order) {
      const on = M.alloc[n.id] > 0, y = n.pos.y + RAD[n.kind] * (n.kind === 'stat' ? 1.42 : 1.3), name = talentName(n);
      x.globalAlpha = this._in(500) * nz * (on || M.state(n.id) === 'available' || M.hover?.node === n ? 1 : 0.66);
      x.strokeText(name, n.pos.x, y); x.fillStyle = on ? '#fff0d0' : '#cbb391'; x.fillText(name, n.pos.x, y);
    }
    x.restore();
  }

  _fx(x, dt) {
    x.save(); x.globalCompositeOperation = 'lighter';
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i]; r.t += dt;
      const k = r.t / r.d, g = glow(r.col);
      for (let q = 0; q < 6; q++) { const kk = k - q * 0.06; if (kk < 0) continue; const p = along(r.th, kk), s = 30 - q * 4; x.globalAlpha = 1 - q * 0.15; x.drawImage(g, p.x - s, p.y - s, s * 2, s * 2); }
      if (k >= 1) { this.runs.splice(i, 1); r.done(); }
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]; w.t += dt / 0.65;
      if (w.t >= 1) { this.waves.splice(i, 1); continue; }
      const e = ease(w.t); x.globalAlpha = 1 - w.t;
      x.drawImage(glow(w.col), w.x - w.r * (1.4 + e * 2), w.y - w.r * (1.4 + e * 2), w.r * (2.8 + e * 4), w.r * (2.8 + e * 4));
      x.strokeStyle = w.col; x.lineWidth = 5 * (1 - w.t) + 1; x.beginPath(); x.arc(w.x, w.y, w.r * (1.1 + e * 1.8), 0, TAU); x.stroke();
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]; s.t += dt / s.d;
      if (s.t >= 1) { this.sparks.splice(i, 1); continue; }
      const f = Math.exp(-dt * 3); s.vx *= f; s.vy = s.vy * f + 60 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
      x.globalAlpha = 1 - s.t; const r = s.r * 2.4; x.drawImage(glow(s.col), s.x - r, s.y - r, r * 2, r * 2); x.fillStyle = '#fff'; x.fillRect(s.x - 1, s.y - 1, 2, 2);
    }
    x.restore();
  }
}

export { elementGlow, VEIL_COL };
