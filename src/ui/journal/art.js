// Bilder der Chronik (src/ui/quests.js) und des Gesprächsfensters: Pergament mit ausgefranstem Rand, getuschte
// Landschaften je Schauplatz, Medaillon der Auftraggeber, Zeichen der Kapitel. Alles entsteht einmal zur Laufzeit.
import { G } from '../../core/G.js';
import { getNpcPortrait } from '../../items/itemIcons.js';

const TAU = Math.PI * 2;
const cache = new Map();
export const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const hash = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const PAPER = '#cdb48a';
const INK = '58,34,16';

// ------------------------------------------------------------------------------------------------ Pergament
/** Kachelbares Pergament (384²): Flecken, Fasern, Stockpunkte. */
export function parchmentURL() {
  return once('parchment', () => {
    const S = 384, [c, x] = canvas(S, S), r = rng(91);
    x.fillStyle = PAPER; x.fillRect(0, 0, S, S);
    const blot = (px, py, rr, col) => {
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2);
      }
    };
    for (let i = 0; i < 120; i++) blot(r() * S, r() * S, 16 + r() * 62, r() > 0.5 ? 'rgba(246,228,186,.16)' : 'rgba(126,88,44,.10)');
    x.lineWidth = 0.6;
    for (let i = 0; i < 260; i++) {
      const px = r() * S, py = r() * S, a = r() * TAU, l = 6 + r() * 22;
      x.strokeStyle = r() > 0.5 ? 'rgba(96,62,28,.10)' : 'rgba(255,244,214,.14)';
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + r() * 4, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    for (let i = 0; i < 46; i++) blot(r() * S, r() * S, 1 + r() * 3, 'rgba(104,64,24,.28)');
    return c.toDataURL('image/webp', 0.9);
  });
}

/** Rand des Blatts als border-image (Schnitt 40, gezeigt 20 px): ausgefranst, zu den Kanten hin angesengt. */
export function deckleURL() {
  return once('deckle', () => {
    const S = 320, B = 40, [c, x] = canvas(S, S), r = rng(17);
    const edge = [];
    const N = 150;
    for (let i = 0; i < N * 4; i++) {
      const side = Math.floor(i / N), t = (i % N) / N;
      const d = 5 + r() * 6 + (r() > 0.93 ? 7 * r() : 0);
      edge.push(side === 0 ? [t * S, d] : side === 1 ? [S - d, t * S] : side === 2 ? [S - t * S, S - d] : [d, S - t * S]);
    }
    const path = () => { x.beginPath(); edge.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
    path(); x.fillStyle = PAPER; x.fill();
    x.save(); path(); x.clip();
    for (const [w, a] of [[26, 0.1], [15, 0.17], [7, 0.3], [3, 0.45]]) { path(); x.lineWidth = w * 2; x.strokeStyle = `rgba(78,42,14,${a})`; x.stroke(); }
    x.restore();
    x.clearRect(B, B, S - B * 2, S - B * 2);
    return c.toDataURL();
  });
}

// ------------------------------------------------------------------------------------------------ Landschaften
const VW = 1120, VH = 300;
/** Welche Landschaft zu einem Gebiet gehört. */
const SCENE = { greyfields: 'fields', town: 'town', belltower: 'tower', catacombs: 'archive', hollow: 'shafts', ashthrone: 'station', uldrun: 'station', hallgrub: 'quarry', klause: 'spring', welkmoor: 'moor', rabenklamm: 'gorge', huegelgraeber: 'barrows', stillfurt: 'order', stromschlund: 'gorge', province: 'road', rift: 'rift' };

export class Ink {
  constructor(x, seed) { this.x = x; this.r = rng(seed); }
  /** Geschwungene Tuschelinie, leicht zittrig. */
  line(pts, w = 1.6, a = 0.75) {
    const { x, r } = this;
    x.strokeStyle = `rgba(${INK},${a})`; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); pts.forEach(([px, py], i) => { const jx = px + (r() - 0.5) * 1.3, jy = py + (r() - 0.5) * 1.3; if (i) x.lineTo(jx, jy); else x.moveTo(jx, jy); }); x.stroke();
  }
  fill(pts, a = 0.16, light = false) { const { x } = this; x.fillStyle = light ? `rgba(226,204,160,${a})` : `rgba(${INK},${a})`; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); x.fill(); }
  /** Körper: deckt ab, was dahinter liegt, und bekommt Umriss und Schattenseite. */
  body(pts, a = 0.2, w = 1.7) { this.fill(pts, 0.94, true); this.fill(pts, a); this.line([...pts, pts[0]], w, 0.8); }
  hatch(x0, y0, w, h, n = 10, a = 0.4, lean = 0.4) { for (let i = 0; i < n; i++) { const t = i / n, px = x0 + t * w; this.line([[px, y0 + this.r() * 4], [px - h * lean, y0 + h * (0.7 + this.r() * 0.3)]], 0.8, a); } }
  ridge(base, amp, seed, step = 14) {
    const out = [], k = [0, 1, 2, 3].map((i) => [rng(seed + i * 97)() * TAU, 0.0035 * 1.9 ** i, amp / 1.75 ** i]);
    for (let px = -20; px <= VW + 20; px += step) out.push([px, base + k.reduce((s, [ph, f, am]) => s + Math.sin(px * f + ph) * am, 0)]);
    return out;
  }
  /** Geländezug mit Schraffur am Hang. */
  land(base, amp, seed, { tone = 0.1, w = 1.4, a = 0.6, hatch = 0.22 } = {}) {
    const R = this.ridge(base, amp, seed);
    const shape = [...R, [VW + 20, VH + 10], [-20, VH + 10]];
    this.fill(shape, 0.82, true); this.fill(shape, tone); this.line(R, w, a);
    if (hatch) for (let i = 2; i < R.length - 1; i++) if (R[i + 1][1] > R[i][1] && this.r() > 0.35) this.line([[R[i][0], R[i][1] + 3], [R[i][0] + 8 + this.r() * 10, R[i][1] + 12 + this.r() * 18]], 0.8, hatch);
    return (px) => { const i = Math.max(0, Math.min(R.length - 2, Math.floor((px + 20) / 14))); const t = (px + 20) / 14 - i; return R[i][1] + (R[i + 1][1] - R[i][1]) * t; };
  }
  glow(px, py, rr, col, a = 0.8) { const { x } = this; const g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.35, `rgba(${col},${a * 0.35})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
  tree(px, py, h, dead = false) {
    this.line([[px, py], [px + h * 0.03, py - h * 0.5], [px - h * 0.02, py - h * 0.72]], h * 0.05 + 1, 0.8);
    if (dead) { for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, y = py - h * (0.35 + i * 0.09); this.line([[px, y], [px + s * h * 0.16, y - h * 0.12], [px + s * h * 0.26, y - h * 0.1 - this.r() * h * 0.12]], 1.3, 0.75); } return; }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rr = h * 0.2, cx = px + Math.cos(a) * h * 0.17, cy = py - h * 0.78 + Math.sin(a) * h * 0.15; this.x.fillStyle = `rgba(${INK},.2)`; this.x.beginPath(); this.x.arc(cx, cy, rr, 0, TAU); this.x.fill(); this.x.strokeStyle = `rgba(${INK},.45)`; this.x.lineWidth = 1; this.x.beginPath(); this.x.arc(cx, cy, rr, a - 0.8, a + 0.8); this.x.stroke(); }
  }
  pine(px, py, h) { for (let k = 0; k < 4; k++) { const y = py - h * (0.18 + k * 0.2), w = h * (0.26 - k * 0.05); this.fill([[px, y - h * 0.26], [px + w, y], [px - w, y]], 0.4); this.line([[px - w, y], [px, y - h * 0.26], [px + w, y]], 1, 0.6); } this.line([[px, py], [px, py - h * 0.2]], 2, 0.7); }
  house(px, py, w, h, lit = true) {
    const top = py - h;
    this.body([[px, py], [px, top], [px + w, top], [px + w, py]], 0.13);
    this.body([[px - w * 0.12, top + 2], [px + w * 0.5, top - h * 0.75], [px + w * 1.12, top + 2]], 0.36);
    this.hatch(px + w * 0.1, top - h * 0.3, w * 0.9, h * 0.28, 8, 0.4, 0.1);
    this.fill([[px + w * 0.38, py], [px + w * 0.38, py - h * 0.5], [px + w * 0.6, py - h * 0.5], [px + w * 0.6, py]], 0.6);
    if (lit) { this.x.fillStyle = 'rgba(226,120,28,.9)'; this.x.fillRect(px + w * 0.74, py - h * 0.62, w * 0.13, h * 0.2); this.glow(px + w * 0.8, py - h * 0.52, w * 0.4, '236,126,30', 0.5); }
  }
  stone(px, py, w, h, rune = null) {
    const s = [[px - w / 2, py], [px - w * 0.42, py - h * 0.8], [px - w * 0.1, py - h], [px + w * 0.36, py - h * 0.86], [px + w / 2, py]];
    this.body(s, 0.22); this.hatch(px + w * 0.1, py - h * 0.75, w * 0.3, h * 0.6, 5, 0.45, 0.1);
    if (rune) { this.glow(px - w * 0.05, py - h * 0.5, h * 0.5, rune, 0.55); this.x.strokeStyle = `rgba(${rune},.95)`; this.x.lineWidth = 2; this.x.beginPath(); this.x.arc(px - w * 0.05, py - h * 0.5, w * 0.16, 0, TAU); this.x.moveTo(px - w * 0.05, py - h * 0.72); this.x.lineTo(px - w * 0.05, py - h * 0.28); this.x.stroke(); }
  }
  crystal(px, py, h, col = '64,150,170', lean = 0) {
    const w = h * 0.2; const p = [[px - w, py], [px - w * 0.8 + lean, py - h * 0.75], [px + lean * 1.2, py - h], [px + w * 0.8 + lean, py - h * 0.72], [px + w, py]];
    this.glow(px + lean, py - h * 0.5, h * 0.9, col, 0.35); this.body(p, 0.06); this.x.fillStyle = `rgba(${col},.4)`; this.x.beginPath(); p.forEach(([a, b], i) => (i ? this.x.lineTo(a, b) : this.x.moveTo(a, b))); this.x.fill();
    this.line([[px + lean * 1.2, py - h], [px + lean * 0.4, py]], 1, 0.6);
  }
  wall(x0, x1, y, h) { const p = [[x0, y], [x0, y - h]]; for (let a = x0; a < x1; a += 22) p.push([a, y - h - 9], [a + 11, y - h - 9], [a + 11, y - h], [a + 22, y - h]); p.push([x1, y - h], [x1, y]); this.body(p, 0.18); for (let i = 0; i < (x1 - x0) / 9; i++) { const px = x0 + this.r() * (x1 - x0 - 16), py = y - this.r() * (h - 6); this.line([[px, py], [px + 12, py]], 0.8, 0.35); } }
  tower(px, y, w, h, roof = true) { this.body([[px - w / 2, y], [px - w / 2, y - h], [px + w / 2, y - h], [px + w / 2, y]], 0.17); this.hatch(px + w * 0.12, y - h + 6, w * 0.36, h * 0.9, 6, 0.4, 0.04); if (roof) this.body([[px - w * 0.66, y - h], [px, y - h - w * 1.15], [px + w * 0.66, y - h]], 0.4); this.fill([[px - 3, y - h * 0.6], [px - 3, y - h * 0.74], [px + 3, y - h * 0.74], [px + 3, y - h * 0.6]], 0.75); }
  birds(px, py, n = 5) { for (let i = 0; i < n; i++) { const a = px + (this.r() - 0.5) * 190, b = py + (this.r() - 0.5) * 60, s = 5 + this.r() * 6; this.line([[a - s, b - s * 0.45], [a - s * 0.3, b - s * 0.5], [a, b], [a + s * 0.35, b - s * 0.55], [a + s, b - s * 0.4]], 1.5, 0.75); } }
  water(x0, x1, y, rows = 5, col = '54,112,126') { for (let k = 0; k < rows; k++) for (let i = 0; i < 12; i++) { const px = x0 + this.r() * (x1 - x0), py = y + k * 9 + this.r() * 4, l = 12 + this.r() * 40; this.x.strokeStyle = `rgba(${col},.5)`; this.x.lineWidth = 1.2; this.x.beginPath(); this.x.moveTo(px, py); this.x.quadraticCurveTo(px + l / 2, py - 2.5, px + l, py); this.x.stroke(); } }
  stream(pts, w0, w1, col = '70,140,152') { const { x } = this; for (let i = 0; i < pts.length - 1; i++) { const t = i / (pts.length - 1), w = w0 + (w1 - w0) * t; x.lineCap = 'round'; x.strokeStyle = `rgba(${INK},.5)`; x.lineWidth = w + 3; x.beginPath(); x.moveTo(...pts[i]); x.lineTo(...pts[i + 1]); x.stroke(); } for (let i = 0; i < pts.length - 1; i++) { const t = i / (pts.length - 1), w = w0 + (w1 - w0) * t; x.strokeStyle = `rgba(${col},.95)`; x.lineWidth = w; x.beginPath(); x.moveTo(...pts[i]); x.lineTo(...pts[i + 1]); x.stroke(); } }
}
export const curve = (f, n = 26) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

const SCENES = {
  fields(k) {
    k.land(150, 18, 5, { tone: 0.06, a: 0.35, hatch: 0.1 }); const h = k.land(182, 16, 11, { tone: 0.09 });
    k.tower(860, h(860) + 4, 22, 84); k.birds(760, 84, 5);
    k.land(222, 12, 23, { tone: 0.13 });
    k.stream(curve((t) => [640 - Math.sin(t * 3.4) * 90 * t + t * 60, 196 + t * 106]), 4, 46);
    k.house(800, 246, 74, 42); for (const [a, b, c] of [[762, 250, 74], [924, 248, 92], [520, 238, 66], [1010, 256, 58]]) k.tree(a, b, c);
    for (let i = 0; i < 60; i++) { const a = 420 + k.r() * 680, b = 262 + k.r() * 34; k.line([[a, b], [a + 2, b - 8 - k.r() * 8]], 0.9, 0.4); }
  },
  town(k) {
    k.land(168, 22, 8, { tone: 0.06, a: 0.35, hatch: 0.1 }); k.birds(560, 70, 4);
    for (const [a, b, w, hh] of [[560, 198, 60, 40], [650, 190, 70, 48], [890, 194, 66, 44], [980, 200, 60, 38]]) k.house(a, b, w, hh);
    k.tower(800, 206, 44, 116); k.wall(470, 740, 246, 44); k.wall(830, 1080, 246, 44);
    k.tower(738, 250, 42, 92); k.tower(836, 250, 42, 92);
    k.body([[758, 250], [758, 196], [772, 178], [787, 172], [802, 178], [816, 196], [816, 250]], 0.75); k.glow(787, 232, 60, '236,126,30', 0.6);
    k.land(264, 6, 31, { tone: 0.12 }); k.line(curve((t) => [787 - t * 60, 252 + t * 50]), 1.2, 0.5); k.line(curve((t) => [812 + t * 30, 252 + t * 50]), 1.2, 0.5);
  },
  tower(k) {
    k.land(176, 20, 9, { tone: 0.07, a: 0.35, hatch: 0.1 }); const h = k.land(226, 22, 4, { tone: 0.12 });
    for (let i = 1; i <= 5; i++) { k.x.strokeStyle = `rgba(52,128,150,${0.62 - i * 0.1})`; k.x.lineWidth = 2; for (const s of [0, Math.PI]) { k.x.beginPath(); k.x.arc(820, 66, 26 + i * 25, s - 0.62, s + 0.62); k.x.stroke(); } }
    k.tower(820, h(820) + 8, 62, 168); k.body([[796, 88], [796, 54], [844, 54], [844, 88]], 0.02); k.glow(820, 72, 60, '74,160,182', 0.8); k.body([[808, 82], [812, 62], [820, 56], [828, 62], [832, 82]], 0.55);
    k.house(900, h(920) + 14, 62, 38); for (const [a, c] of [[700, 62], [1010, 84], [600, 50]]) k.tree(a, h(a) + 8, c, true); k.birds(930, 60, 6);
  },
  archive(k) {
    for (let i = 0; i < 4; i++) { const s = 1 - i * 0.2, cx = 800, b = 264 - i * 14, w = 290 * s, hh = 226 * s; const arch = [[cx - w, b], [cx - w, b - hh * 0.55], ...curve((t) => [cx - w * Math.cos(t * Math.PI), b - hh * 0.55 - Math.sin(t * Math.PI) * hh * 0.42], 16), [cx + w, b]]; k.body(arch, 0.12 + i * 0.1, 2.2); for (let q = 0; q < 8; q++) { const sx = q % 2 ? 1 : -1, y = b - 20 - q * hh * 0.06; k.line([[cx + sx * w, y], [cx + sx * (w - 22 * s), y]], 1, 0.5); } }
    k.glow(800, 150, 130, '70,156,176', 0.7); k.stone(800, 222, 34, 66, '58,140,160');
    for (const s of [-1, 1]) for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const a = 800 + s * (306 + i * 13), b = 246 - r * 44, hh = 22 + k.r() * 14; k.body([[a, b], [a, b - hh], [a + 9, b - hh], [a + 9, b]], 0.1 + k.r() * 0.35, 1); }
    k.x.fillStyle = 'rgba(58,112,124,.22)'; k.x.fillRect(400, 250, 760, 60); k.water(430, 1120, 254, 6);
  },
  shafts(k) {
    k.land(120, 40, 3, { tone: 0.1, hatch: 0.26 }); const h = k.land(186, 26, 14, { tone: 0.16, hatch: 0.3 });
    k.body([[716, 262], [724, 170], [760, 140], [810, 128], [866, 142], [898, 176], [904, 262]], 0.72, 2.4); k.glow(810, 232, 130, '236,112,24', 0.9);
    for (const a of [738, 810, 884]) k.line([[a, 262], [a, 152]], 6, 0.9); k.line([[730, 154], [892, 154]], 8, 0.9);
    for (const [a, c, l] of [[666, 76, -10], [690, 50, 8], [944, 92, 12], [976, 58, -6], [1004, 40, 6]]) k.crystal(a, h(a) + 64, c, '214,104,30', l);
    k.land(268, 8, 41, { tone: 0.2 }); for (const s of [-12, 12]) k.line(curve((t) => [810 + s * (1 + t * 3), 262 + t * 42]), 2, 0.7); for (let i = 0; i < 5; i++) k.line([[794 - i * 8, 268 + i * 7], [826 + i * 8, 268 + i * 7]], 2, 0.5);
  },
  station(k) {
    k.glow(800, 76, 120, '250,236,200', 0.9); k.x.strokeStyle = `rgba(${INK},.6)`; k.x.lineWidth = 1.6; k.x.beginPath(); k.x.arc(800, 76, 44, 0, TAU); k.x.stroke();
    k.land(196, 14, 6, { tone: 0.1 });
    for (const [a, hh, w] of [[590, 120, 26], [670, 160, 30], [930, 160, 30], [1010, 120, 26]]) { k.body([[a - w / 2, 252], [a - w * 0.4, 252 - hh], [a, 236 - hh], [a + w * 0.4, 252 - hh], [a + w / 2, 252]], 0.3, 2); k.hatch(a + 2, 262 - hh, w * 0.4, hh * 0.85, 5, 0.5, 0.02); }
    for (const [a, b, c, d] of [[670, 120, 772, 176], [930, 120, 828, 176], [590, 156, 764, 206], [1010, 156, 836, 206]]) for (let i = 0; i <= 13; i++) { const t = i / 13; k.x.strokeStyle = `rgba(${INK},.8)`; k.x.lineWidth = 1.8; k.x.beginPath(); k.x.ellipse(a + (c - a) * t, b + (d - b) * t + Math.sin(t * Math.PI) * 18, 5, 3.2, i % 2 ? 0.4 : 1.2, 0, TAU); k.x.stroke(); }
    k.crystal(800, 250, 104, '66,150,176'); k.crystal(772, 254, 56, '66,150,176', -10); k.crystal(830, 254, 62, '66,150,176', 10); k.land(262, 6, 22, { tone: 0.16 });
  },
  quarry(k) {
    k.land(120, 14, 2, { tone: 0.07, a: 0.35, hatch: 0.1 });
    for (let i = 0; i < 4; i++) { const y = 128 + i * 34, a = 560 + i * 40; k.body([[a, y + 60], [a + 6, y], [a + 190, y - 8], [1140, y - 16], [1140, y + 60]], 0.1 + i * 0.04, 1.8); for (let q = 0; q < 24; q++) { const px = a + 20 + k.r() * (560 - i * 40); k.line([[px, y + 2], [px - 3, y + 18 + k.r() * 14]], 1, 0.38); } }
    k.stone(720, 264, 60, 104, '58,140,160'); k.stone(800, 268, 46, 60); k.stone(650, 268, 40, 48);
    k.line([[930, 262], [962, 150], [994, 262]], 4, 0.85); k.line([[962, 150], [900, 132]], 4, 0.85); k.line([[902, 134], [902, 206]], 1.4, 0.8); k.body([[888, 206], [916, 206], [916, 228], [888, 228]], 0.3); k.land(274, 5, 12, { tone: 0.14 });
  },
  spring(k) {
    k.land(130, 34, 13, { tone: 0.09, hatch: 0.2 }); k.land(196, 16, 19, { tone: 0.12 });
    for (const [a, c] of [[560, 120], [610, 150], [1000, 150], [1050, 120], [956, 108]]) k.pine(a, 226, c);
    k.house(850, 232, 84, 48); for (let i = 0; i < 4; i++) k.line(curve((t) => [918 + Math.sin(t * 6 + i) * 8 * t + t * 10, 152 - t * 60]), 1, 0.25);
    k.glow(730, 244, 130, '76,164,184', 0.7); k.x.fillStyle = 'rgba(64,140,156,.75)'; k.x.beginPath(); k.x.ellipse(730, 246, 78, 17, 0, 0, TAU); k.x.fill(); k.x.strokeStyle = `rgba(${INK},.8)`; k.x.lineWidth = 2; k.x.stroke();
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; k.stone(730 + Math.cos(a) * 86, 256 + Math.sin(a) * 19, 16 + k.r() * 10, 12 + k.r() * 9); }
    k.stream(curve((t) => [700 - t * 130, 258 + t * 46]), 12, 30);
  },
  moor(k) {
    k.land(170, 10, 7, { tone: 0.05, a: 0.3, hatch: 0 }); for (let i = 0; i < 6; i++) k.fill([[440, 170 + i * 8], [1140, 164 + i * 8], [1140, 172 + i * 8], [440, 176 + i * 8]], 0.04);
    for (const [a, b, c] of [[600, 236, 130], [690, 226, 90], [930, 232, 150], [1030, 240, 110]]) k.tree(a, b, c, true);
    k.stone(812, 244, 54, 92, '58,140,160'); k.land(252, 5, 17, { tone: 0.08 }); k.water(450, 1110, 258, 5, '70,98,78');
    for (let i = 0; i < 46; i++) { const a = 470 + k.r() * 640, b = 270 + k.r() * 26, hh = 14 + k.r() * 18; k.line([[a, b], [a + 3, b - hh]], 1.1, 0.55); if (k.r() > 0.6) k.line([[a + 3, b - hh], [a + 3, b - hh + 7]], 3, 0.6); }
  },
  gorge(k) {
    k.glow(800, 120, 150, '246,226,180', 0.6);
    for (let i = 0; i < 3; i++) { const g = 150 - i * 40, t = 0.1 + i * 0.09; for (const s of [-1, 1]) { const e = s < 0 ? 400 : 1160, p = [[e, 20 + i * 20], [800 + s * (g + 90), 30 + i * 24], [800 + s * (g + 40), 90 + i * 20], [800 + s * (g + 56), 160], [800 + s * g, 230], [800 + s * (g - 14), 300], [e, 300]]; k.body(p, t, 2); for (let q = 0; q < 16; q++) { const px = 800 + s * (g + 60 + k.r() * 200), py = 60 + i * 22 + k.r() * 170; k.line([[px, py], [px + s * 4, py + 14 + k.r() * 22]], 1, 0.36); } } }
    k.stream(curve((t) => [800 + Math.sin(t * 5) * 14, 216 + t * 90]), 5, 34); k.birds(800, 84, 11); k.stone(800, 222, 26, 50, '58,140,160');
  },
  barrows(k) {
    k.land(156, 14, 21, { tone: 0.06, a: 0.35, hatch: 0.1 });
    for (const [a, w, hh] of [[590, 130, 70], [1010, 140, 76], [800, 190, 112]]) { const p = [[a - w, 250], ...curve((t) => [a - w * Math.cos(t * Math.PI), 250 - Math.sin(t * Math.PI) * hh], 18), [a + w, 250]]; k.body(p, 0.13, 1.9); for (let q = 0; q < 34; q++) { const t = 0.5 + k.r() * 0.48, px = a - w * Math.cos(t * Math.PI), py = 250 - Math.sin(t * Math.PI) * hh * (0.3 + k.r() * 0.65); k.line([[px, py], [px + 7, py + 8]], 0.9, 0.34); } }
    k.body([[772, 250], [776, 204], [824, 204], [828, 250]], 0.8, 2.4); k.body([[762, 204], [766, 192], [836, 192], [840, 204]], 0.22, 2); k.glow(800, 230, 64, '66,150,170', 0.75);
    for (const [a, c] of [[690, 52], [716, 38], [890, 48], [920, 62], [504, 46]]) k.stone(a, 262, 20, c); k.land(266, 5, 33, { tone: 0.14 }); k.tree(1080, 256, 96, true);
  },
  order(k) {
    k.land(160, 18, 15, { tone: 0.06, a: 0.35, hatch: 0.1 }); k.wall(600, 1060, 222, 52); k.tower(660, 224, 46, 118); k.tower(1000, 224, 46, 118);
    k.house(760, 200, 150, 62, false); k.tower(835, 170, 34, 88); k.x.strokeStyle = `rgba(${INK},.9)`; k.x.lineWidth = 2.6; k.x.beginPath(); k.x.arc(835, 46, 9, 0, TAU); k.x.moveTo(826, 46); k.x.lineTo(844, 46); k.x.stroke();
    k.body([[560, 250], [580, 224], [1080, 224], [1100, 250]], 0.14); for (const a of [660, 780, 900, 1020]) { k.fill([[a - 34, 268], ...curve((t) => [a - 34 * Math.cos(t * Math.PI), 262 - Math.sin(t * Math.PI) * 26], 10), [a + 34, 268]], 0.55); } k.water(430, 1110, 262, 4);
  },
  road(k) {
    k.land(132, 30, 25, { tone: 0.07, a: 0.35, hatch: 0.14 }); const h = k.land(186, 18, 29, { tone: 0.1 });
    for (const a of [870, 926, 990]) k.house(a, h(a) + 12, 46, 28); k.tower(842, h(842) + 12, 16, 50);
    k.land(226, 12, 37, { tone: 0.13 }); const road = (o) => curve((t) => [900 - Math.sin(t * 4.2) * 110 * (0.3 + t) - t * 90 + o * (4 + t * 46), 206 + t * 98]);
    k.fill([...road(-1), ...road(1).reverse()], 0.75, true); k.line(road(-1), 1.5, 0.6); k.line(road(1), 1.5, 0.6);
    k.line([[664, 270], [664, 190]], 4, 0.85); k.body([[640, 196], [692, 196], [704, 204], [692, 212], [640, 212]], 0.2); k.body([[690, 216], [646, 216], [634, 224], [646, 232], [690, 232]], 0.2);
    for (const [a, b, c] of [[560, 250, 86], [1050, 254, 96], [1000, 250, 60]]) k.tree(a, b, c); k.birds(720, 80, 5);
  },
  rift(k) {
    k.land(190, 20, 35, { tone: 0.12 }); k.glow(800, 140, 190, '146,84,200', 0.65);
    const crack = [[800, 20], [786, 70], [812, 110], [790, 160], [806, 210], [796, 262]]; for (const [w, a] of [[26, 0.25], [12, 0.6], [4, 1]]) { k.x.strokeStyle = `rgba(150,84,206,${a})`; k.x.lineWidth = w; k.x.beginPath(); crack.forEach(([a1, b1], i) => (i ? k.x.lineTo(a1, b1) : k.x.moveTo(a1, b1))); k.x.stroke(); }
    for (const [a, c, l] of [[690, 70, -12], [740, 44, -6], [872, 60, 8], [930, 84, 14]]) k.crystal(a, 252, c, '130,80,190', l); k.land(262, 6, 45, { tone: 0.2 });
  },
};

/** Getuschte Landschaft eines Gebiets als Bildadresse. Der Schwerpunkt liegt rechts, links bleibt Platz für den Titel. */
export function vignetteURL(area) {
  const key = SCENE[area] || 'road';
  return once('vig:' + key, () => {
    const [c, x] = canvas(VW, VH), k = new Ink(x, hash(key));
    const sky = x.createLinearGradient(0, 0, 0, VH); sky.addColorStop(0, 'rgba(150,108,62,.34)'); sky.addColorStop(0.6, 'rgba(206,172,120,.05)'); sky.addColorStop(1, 'rgba(120,78,36,.12)');
    x.fillStyle = sky; x.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 9; i++) { const y = 24 + k.r() * 90, a = 360 + k.r() * 640, l = 60 + k.r() * 170; k.line(curve((t) => [a + t * l, y + Math.sin(t * 6 + i) * 4], 12), 0.8, 0.16); }
    SCENES[key](k);
    // weicher Rand: die Zeichnung verläuft im Papier
    x.globalCompositeOperation = 'destination-in';
    const g = x.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, 'rgba(0,0,0,.10)'); g.addColorStop(0.3, 'rgba(0,0,0,.28)'); g.addColorStop(0.55, 'rgba(0,0,0,1)'); g.addColorStop(0.94, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
    x.fillStyle = g; x.fillRect(0, 0, VW, VH);
    const v = x.createLinearGradient(0, 0, 0, VH); v.addColorStop(0, 'rgba(0,0,0,.35)'); v.addColorStop(0.16, 'rgba(0,0,0,1)'); v.addColorStop(0.76, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = v; x.fillRect(0, 0, VW, VH);
    return c.toDataURL('image/webp', 0.92);
  });
}

// ------------------------------------------------------------------------------------------------ Bildnisse
const imgs = new Map();
function load(src, cb) {
  let i = imgs.get(src);
  if (!i) { i = new Image(); i.src = src; imgs.set(src, i); }
  if (i.complete && i.naturalWidth) cb(i); else i.addEventListener('load', () => cb(i), { once: true });
}

/** Bildnis einer Figur in eine Leinwand (hochkant oder rund beschnitten per CSS). `meta`: {name, title?, portraitOf?}. */
export function drawPortrait(cv, id, meta = {}, [bg, fg] = ['#3a2a1c', '#e0b878']) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height;
  cv._pid = id;
  const ground = () => {
    const r = g.createRadialGradient(w / 2, h * 0.4, w * 0.05, w / 2, h * 0.5, h * 0.75); r.addColorStop(0, bg); r.addColorStop(1, '#080605');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    const q = rng(hash(id)); for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(255,${150 + q() * 70 | 0},80,${0.05 + q() * 0.16})`; g.beginPath(); g.arc(q() * w, q() * h, (0.5 + q() * 1.2) * w / 160, 0, TAU); g.fill(); }
  };
  ground();
  const crest = () => {
    if (cv._pid !== id) return;
    const still = /[Ss]te(in|ine)|Siegel|Inschrift|Knoten|Herz|Quell|feuer|funke|schrein/.test(`${meta.name} ${meta.title || ''}`), m = Math.min(w, h);
    g.save(); g.translate(w / 2, h * 0.48); g.strokeStyle = fg; g.fillStyle = fg; g.shadowColor = fg; g.shadowBlur = m * 0.07; g.lineWidth = m * 0.018; g.lineJoin = 'round';
    g.globalAlpha = 0.6; g.beginPath(); g.arc(0, 0, m * 0.33, 0, TAU); g.stroke(); g.globalAlpha = 1;
    if (still) {        // Kristall im Stein
      g.beginPath(); g.moveTo(0, -m * 0.24); g.lineTo(m * 0.12, -m * 0.06); g.lineTo(m * 0.07, m * 0.2); g.lineTo(-m * 0.07, m * 0.2); g.lineTo(-m * 0.12, -m * 0.06); g.closePath(); g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1; g.stroke();
      g.beginPath(); g.moveTo(-m * 0.12, -m * 0.06); g.lineTo(0, 0); g.lineTo(m * 0.12, -m * 0.06); g.moveTo(0, 0); g.lineTo(0, m * 0.2); g.stroke();
    } else {
      g.font = `600 ${m * 0.34}px Cinzel, "Trajan Pro", Palatino, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText((meta.name || '?').replace(/^(Hauptmann|Bäuerin|Bauer|Prior|Der|Die|Das|Ein|Eine|Sister|Captain|Old|The)\s+/, '').charAt(0), 0, m * 0.02);
    }
    g.restore();
  };
  const src = getNpcPortrait(id) || (meta.portraitOf ? getNpcPortrait(meta.portraitOf) : null);
  if (src) {
    load(src, (img) => {
      if (cv._pid !== id) return;
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      g.drawImage(img, (w - iw) / 2, (h - ih) * 0.2, iw, ih);
      const v = g.createRadialGradient(w / 2, h * 0.45, w * 0.3, w / 2, h * 0.5, h * 0.72); v.addColorStop(0, 'rgba(8,5,3,0)'); v.addColorStop(1, 'rgba(8,5,3,.8)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    });
    return;
  }
  if (!G.npcs?.portrait) { crest(); return; }
  // Figuren aus dem Spiel: hochkant gerendert, für das runde Medaillon auf Kopf und Schultern beschnitten
  const tmp = once('npcCv:' + id, () => canvas(224, 272)[0]);
  G.npcs.portrait(id, tmp, () => crest());
  let n = 0;
  const copy = () => {
    if (cv._pid !== id) return;
    const ready = G.npcs._portraits?.get(id);
    if (ready && !(ready instanceof Promise)) {
      const square = h <= w * 1.1; ground();
      if (square) g.drawImage(tmp, 22, 8, 180, 180 * h / w, 0, 0, w, h); else { const k = Math.max(w / 224, h / 272); g.drawImage(tmp, (w - 224 * k) / 2, h - 272 * k, 224 * k, 272 * k); }
    } else if (ready !== null && n++ < 60) setTimeout(copy, 60);
  };
  copy();
}

// ------------------------------------------------------------------------------------------------ Zeichen
const GLYPHS = {
  saga: 'M12 2c3 4 6 6.500 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-5 .5 1.500 1.200 2.200 2 2.500C9.500 7.500 10 4.500 12 2zM12 20.500v2M8 22h8',
  tasks: 'M6 3h10l3 3v15H6zM16 3v3h3M9 10h7M9 13.500h7M9 17h4',
  tales: 'M12 6c-2-1.800-5-2.300-9-2v14c4-.3 7 .2 9 2 2-1.800 5-2.300 9-2V4c-4-.3-7 .2-9 2zM12 6v14',
  frags: 'M12 2l4 6-2 5 4 3-3 6H9l-3-6 3-3-1-6zM8 8l4 3 4-3M12 11v5',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  talk: 'M4 5h16v10H11l-4 4v-4H4zM8 9h8M8 12h5',
  quest: 'M12 2l7 10-7 10-7-10zM12 7v6M12 15.500v1',
  report: 'M12 2l7 10-7 10-7-10zM8.800 12l2.400 2.600 4.200-5',
  trade: 'M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2',
  gamble: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  blacksmith: 'M4 9h11l5-2v3l-5 3v2h3v3H7v-3h3v-2C6 13 4 11.500 4 9z',
  heal: 'M12 21C5 16 3 12 3 8.500A4.500 4.500 0 0 1 12 6a4.500 4.500 0 0 1 9 2.500C21 12 19 16 12 21z',
  rest: 'M3 18h18M5 18v-5h14v5M6 13c0-2 1.500-3 3-3h6c1.500 0 3 1 3 3M15 4c-2 .5-3 2-2.500 3.500 1.500.3 3-.5 3.500-2',
  bye: 'M5 3h9v18H5zM14 12h7M18 9l3 3-3 3',
  more: 'M8 5l8 7-8 7',
  travel: 'M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
};
export function glyph(id, cls = 'jg') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', cls);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', GLYPHS[id] || GLYPHS.talk);
  s.appendChild(p);
  return s;
}
