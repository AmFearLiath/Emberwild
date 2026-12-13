// Selbst geformte Kleinteile (Kennung "f:…"): Kristalle, Eis, Pilze, Stollenholz, Säulen … Jedes Teil ist eine Zeichenvorschrift
// (c) → zeichnet mit c.pen(Werkstoff) um den Ursprung. Säulen und Sockel nehmen den Stein des Settings an (c.spec).
//   r: Sperrkreis · b: [halbe Breite, halbe Tiefe] Sperrkasten · h: ungefähre Höhe · light: Licht · top: hängt von der Decke
import { lin, mul, mix, post, wall2 } from './forge.js';
import { rngAt, fbm } from './mesh.js';

const TAU = Math.PI * 2;
const crystal = (A, B, o = {}) => ({
  h: 1.9, r: 0.45, ...o,
  draw(c) {
    const p = c.pen('crystal'), r = c.rng, a = lin(A), b = lin(B), n = o.n || 7;
    for (let k = 0; k < n; k++) { const q = (k / n) * TAU + r.r(-0.3, 0.3), d = k ? r.r(0.14, 0.42) : 0, h = k ? r.r(0.45, 1.15) : 1.55, w = k ? r.r(0.07, 0.14) : 0.2; p.prism(Math.sin(q) * d, Math.cos(q) * d, 6, w * 0.8, w, -0.05, h, mix(a, b, r.r(0, 0.6)), { tip: w * 2.2, lean: [Math.sin(q) * h * (k ? 0.34 : 0.04), Math.cos(q) * h * (k ? 0.34 : 0.04)], glow: 0.34, dark: 0.4, turn: r() * 2 }); }
  },
  light: o.light === null ? null : { y: 1, color: A, k: 0.75 },
});
const shroom = (A, o = {}) => ({
  h: 0.6, ...o,
  draw(c) {
    const p = c.pen('cloth'), r = c.rng, a = lin(A), big = o.big;
    for (let k = 0; k < (big ? 1 : 9); k++) {
      const q = r() * TAU, d = big ? 0 : r.r(0.05, 0.6), h = big ? 1.9 : r.r(0.12, 0.5), w = big ? 0.8 : h * r.r(0.4, 0.6), x = Math.sin(q) * d, z = Math.cos(q) * d, s = [0.45, 0.42, 0.34];
      p.prism(x, z, 7, big ? 0.2 : 0.035, big ? 0.13 : 0.024, 0, h, s, { cap: false, lean: big ? [0.1, 0.05] : [0, 0] });
      const X = x + (big ? 0.1 : 0), Z = z + (big ? 0.05 : 0), N = big ? 14 : 9;
      p.prism(X, Z, N, w, w * 0.72, h, h + w * 0.28, mul(a, 0.75), { glow: 0.3, cap: false, dark: 0.8 }); p.prism(X, Z, N, w * 0.72, w * 0.1, h + w * 0.28, h + w * 0.52, a, { glow: 0.45, dark: 0.85 });
      p.prism(X, Z, N, big ? 0.14 : 0.03, w, h - w * 0.1, h, mul(a, 0.9), { glow: 0.75, cap: false });
    }
  },
  light: { y: o.big ? 1.4 : 0.6, color: A, k: o.big ? 0.8 : 0.45 },
});
const heap = (A, B, m) => ({ h: 0.6, draw(c) { const p = c.pen(m), a = lin(A), b = lin(B); p.sheet(12, 6, (u, v) => { const q = u * TAU, w = v < 0 ? 0 : v, R = (1 - w) * (0.95 + 0.35 * fbm(Math.sin(q) * 1.5 + p.x, 2, Math.cos(q) * 1.5 + p.z)), y = Math.sin(w * Math.PI * 0.5) * 0.5 - 0.03, k = mix(b, a, 0.4 + w * 0.6); return [Math.sin(q) * R, y, Math.cos(q) * R, ...k]; }); } });
const pipe = (p, pts, r, col) => { for (const [x0, y0, z0, x1, y1, z1] of pts) tube(p, [x0, y0, z0], [x1, y1, z1], r, r, col, 8); };
/** Rohr / Ast zwischen zwei Punkten. */
export function tube(p, a, b, r0, r1, col, n = 6, glow = 0) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map((v) => v / l), u0 = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cross = (m, k) => [m[1] * k[2] - m[2] * k[1], m[2] * k[0] - m[0] * k[2], m[0] * k[1] - m[1] * k[0]]; let u = cross(u0, t); const ul = Math.hypot(...u); u = u.map((v) => v / ul); const w = cross(t, u);
  const P = (c, r, q) => [0, 1, 2].map((i) => c[i] + (u[i] * Math.cos(q) + w[i] * Math.sin(q)) * r);
  for (let k = 0; k < n; k++) { const q0 = (k / n) * TAU, q1 = ((k + 1) / n) * TAU, lit = mul(col, 0.8 + 0.35 * (0.5 + 0.5 * Math.sin(q0 + 1))); p.quad(P(a, r0, q0), P(a, r0, q1), P(b, r1, q1), P(b, r1, q0), lit, glow); }
}
const rails = (c, turn) => {
  const w = c.pen('wood'), m = c.pen('metal'), wo = lin('#5a3d24'), ir = lin('#6a6a6e');
  if (!turn) { for (let k = 0; k < 4; k++) w.box(-0.62, 0.62, 0, 0.07, -0.86 + k * 0.5, -0.64 + k * 0.5, mul(wo, 0.8 + k * 0.1), 'fblrt', 0.01); for (const x of [-0.42, 0.42]) m.box(x - 0.035, x + 0.035, 0.06, 0.16, -1, 1, ir, 'fblrt'); return; }
  const at = (q, R) => [-1 + Math.cos(q) * R, 1 - Math.sin(q) * R];       // Viertelkreis von Süd nach West
  for (let k = 0; k < 6; k++) { const q0 = (k / 6) * (Math.PI / 2), q1 = ((k + 1) / 6) * (Math.PI / 2); for (const R of [0.58, 1.42]) { const [x0, z0] = at(q0, R), [x1, z1] = at(q1, R); tube(m, [x0, 0.11, z0], [x1, 0.11, z1], 0.05, 0.05, ir, 4); } if (k % 2) { const [x0, z0] = at(q0, 0.38), [x1, z1] = at(q0, 1.62); tube(w, [x0, 0.03, z0], [x1, 0.03, z1], 0.09, 0.09, wo, 4); } }
};
const ore = (A) => ({ h: 1.1, r: 0.6, draw(c) { const p = c.pen('stone'), r = c.rng, g = lin(A); p.prism(0, 0, 7, 0.75, 0.5, -0.1, 0.55, lin('#57504a'), { cap: false, dark: 0.7 }); p.prism(0, 0, 7, 0.5, 0.24, 0.55, 0.85, lin('#6a6259'), { tip: 0.06 }); const q = c.pen('crystal'); for (let k = 0; k < 9; k++) { const a = r() * TAU, y = r.r(0.15, 0.72), d = 0.68 - y * 0.42; q.prism(Math.sin(a) * d, Math.cos(a) * d, 5, 0.09, 0.07, y - 0.08, y + 0.06, g, { tip: 0.08, glow: 0.22, lean: [Math.sin(a) * 0.08, Math.cos(a) * 0.08] }); } } });

// Gleiches Siegel auf dem Weg und hinter dem Sitz. Nur die Goldnaht glimmt.
const garn = lin('#efbd68'), samt = lin('#ab2434');
function siegel(quad) {
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      const x = side * 0.32, y = sign * 0.53;
      const pts = [[0,y],[x,0],[x*0.76,0],[0,y*0.76]];
      quad(...(side * sign > 0 ? pts.reverse() : pts));
    }
  }
  quad([-0.024,-0.72],[0.024,-0.72],[0.024,0.72],[-0.024,0.72]);
}

// Spitzbogen mit Bleiverglasung. Licht kommt aus den Facetten, ohne weitere Punktlichter.
function masswerk(c) {
  const p = c.pen(c.m), h = Math.min(4.5, c.room - 0.1);
  if (h < 1.8) return;
  const frame = lin('#726b64'), lead = lin('#312b32');
  const glass = ['#56aaba','#2e657f','#edaa51','#94dfe3'].map(lin);
  const point = (x,y,z) => [x,y*h,z];
  const arch = x => 0.96 - 0.21*Math.abs(x) - 0.12*x*x;
  for (let i=0; i<10; i++) {
    const x = (i-5)/5, end = x+0.2;
    const a = arch(x), b = arch(end);
    p.quad(point(x,a,0),point(end,b,0),point(end,b+0.04,0),point(x,a+0.04,0),frame,0.12);
    p.quad(point(x,a,-0.1),point(end,b,-0.1),point(end,b,0),point(x,a,0),lead);
    for (let j=0;j<7;j++) {
      const pane = (u,v) => point(u,0.14+(arch(u)-0.145)*v/7,-0.105);
      const n = Math.min(i,9-i);
      const col = glass[(j+n)%4 === 0 ? 2 : (j+n)%3 === 0 ? 3 : n%2];
      p.quad(pane(x+0.012,j),pane(end-0.012,j),pane(end-0.012,j+0.96),pane(x+0.012,j+0.96),col,0.52);
    }
  }
  for (const x of [-1,0,1]) {
    const w = x ? 0.08 : 0.032;
    p.box(x-w,x+w,h*0.12,h*arch(x),-0.12,0.05,frame,'fblr',0.012,0.08);
  }
  p.box(-1.16,1.16,h*0.09,h*0.14,-0.15,0.14,frame,'fblrtu',0.03);
  for (const r of [0.46,0.33,0.12]) {
    const v = (i,k) => [k*r*Math.cos(i*TAU/12), h*0.57+k*r*Math.sin(i*TAU/12), 0.07];
    for (let i=0;i<12;i++) {
      p.quad(v(i,1),v(i+1,1),v(i+1,0.86),v(i,0.86),r===0.33?garn:lead,0.45);
    }
  }
}

export const FORGED = {
  masswerk: { name: 'Maßwerk – Glasfenster', group: 'stein', b: [1.16,0.15], blocks: [], h: 4, draw: masswerk },
  prozession: { name: 'Siegel – Läufer', group: 'stein', b: [0.94, 4], blocks: [], h: 0.03, draw(c) {
    const p = c.pen(c.m);
    p.box(-0.94,0.94,0,0.028,-4,4,samt,'t');
    for (const k of [-1,1]) {
      for (const x of [0.76,0.88]) p.box(k*x-0.018,k*x+0.018,0,0.034,-4,4,garn,'t',0,0.16);
      p.box(-0.94,0.94,0,0.033,k*3.86-0.04,k*3.86+0.04,garn,'t',0,0.16);
    }
    for (const z of [-3,0,3]) siegel((...v) => p.quad(...v.map(([x,y]) => [x,0.04,z-y]),garn,0.26));
  } },
  siegel: { name: 'Siegel – Wandbehang', group: 'stein', b: [0.84,0.1], blocks: [], h: 3, draw(c) {
    const p = c.pen(c.m), h = Math.min(3.6,c.room-0.2);
    if (h < 1) return;
    p.box(-0.84,0.84,h-0.08,h,-0.04,0.06,garn);
    for (let i=0;i<14;i++) {
      const x = (i-7)/10, y = h-0.06;
      const hem = a => 0.15+Math.abs(a)*0.55;
      const fold = a => 0.04*Math.cos(a*31.416);
      p.quad([x,hem(x),fold(x)],[x+0.1,hem(x+0.1),fold(x+0.1)],[x+0.1,y,fold(x+0.1)],[x,y,fold(x)],i===0||i===13?garn:mul(samt,i%2?1:0.66),0.29);
    }
    siegel((...v) => p.quad(...v.map(([x,y]) => [x,h*(0.56+y*0.31),0.052]),garn,0.42));
  } },
  saeule: { name: 'Säule', group: 'stein', r: 0.5, h: 4, draw(c) { const p = c.pen(c.m), h = Math.max(2, c.room || 4) - 0.2;
    post(p, c.spec, h, 0.42);
    if (c.spec.t === 'rock') return;
    for (const y of [0.22,h-0.27]) {
      p.box(-0.48,0.48,y,y+0.14,-0.48,0.48,lin('#766956'),'fblrtu',0.025);
      p.box(-0.49,0.49,y+0.05,y+0.09,-0.49,0.49,garn,'fblr',0,0.1);
    } } },
  saeule_bruch: { name: 'Gebrochene Säule', group: 'stein', r: 0.5, h: 1.6, draw(c) { const p = c.pen(c.m), h = c.rng.r(1, 1.9); post(p, c.spec, h, 0.42); p.prism(0.75, 0.35, 8, 0.34, 0.3, 0, 0.45, mul(lin(c.spec.c[0]), 0.85), { turn: 0.4 }); } },
  obelisk: { name: 'Obelisk', group: 'stein', r: 0.5, h: 3.2, draw(c) { const p = c.pen(c.m), a = lin(c.spec.c[0]); p.box(-0.5, 0.5, 0, 0.3, -0.5, 0.5, mul(a, 0.8), 'fblrt', 0.04); p.prism(0, 0, 4, 0.5, 0.3, 0.3, 2.7, a, { turn: Math.PI / 4, tip: 0.4, dark: 0.7 }); if (c.glow) for (let q = 0; q < 4; q++) { const t = p.turn((q * Math.PI) / 2); for (let k = 0; k < 4; k++) t.box(-0.07, 0.07, 0.7 + k * 0.45, 0.82 + k * 0.45, 0, 0.35 - k * 0.026, lin(c.glow), 'f', 0, 0.9); } } },
  sockel: { name: 'Sockel', group: 'stein', b: [0.5, 0.5], h: 1, draw(c) { const p = c.pen(c.m), a = lin(c.spec.c[0]); p.box(-0.55, 0.55, 0, 0.2, -0.55, 0.55, mul(a, 0.85), 'fblrt', 0.03); p.box(-0.4, 0.4, 0.2, 0.85, -0.4, 0.4, a, 'fblr', 0.03); p.box(-0.5, 0.5, 0.85, 1, -0.5, 0.5, mul(a, 1.1), 'fblrtu', 0.03); } },
  altar: { name: 'Altar', group: 'stein', b: [1.1, 0.55], h: 1.1, draw(c) { const p = c.pen(c.m), a = lin(c.spec.c[0]); p.box(-1.2, 1.2, 0, 0.16, -0.65, 0.65, mul(a, 0.8), 'fblrt', 0.03); p.box(-0.95, 0.95, 0.16, 0.9, -0.42, 0.42, a, 'fblr', 0.04); p.box(-1.12, 1.12, 0.9, 1.08, -0.56, 0.56, mul(a, 1.12), 'fblrtu', 0.04); const q = c.pen('cloth'); q.quad([-0.35, 1.09, 0.57], [0.35, 1.09, 0.57], [0.35, 1.09, -0.57], [-0.35, 1.09, -0.57], lin('#5c1518')); q.quad([-0.35, 0.5, 0.585], [0.35, 0.5, 0.585], [0.35, 1.09, 0.575], [-0.35, 1.09, 0.575], lin('#5c1518')); } },
  stufen: { name: 'Podest', group: 'stein', h: 0.2, draw(c) { const p = c.pen(c.m), a = lin(c.spec.c[0]); p.box(-1.5, 1.5, 0, 0.1, -1.5, 1.5, mul(a, 0.8), 'fblrt', 0.03); p.box(-1.1, 1.1, 0.1, 0.2, -1.1, 1.1, a, 'fblrt', 0.03); } },
  mauerrest: { name: 'Mauerrest', group: 'stein', b: [1, 0.35], h: 1.6, draw(c) { wall2(c.pen(c.m), { ...c.spec, broken: 0.8 }, 0, 1.8); } },
  kristall_violett: { name: 'Kristall, violett', group: 'kristall', ...crystal('#b07cff', '#6a3cd8') },
  kristall_blau: { name: 'Kristall, blau', group: 'kristall', ...crystal('#62c8ff', '#2a6ce0') },
  kristall_gruen: { name: 'Kristall, grün', group: 'kristall', ...crystal('#74f0a8', '#1f9a68') },
  kristall_rot: { name: 'Kristall, rot', group: 'kristall', ...crystal('#ff5a4a', '#a01828') },
  kristallkranz: { name: 'Kristallkranz', group: 'kristall', r: 0.9, h: 1.2, draw(c) { const p = c.pen('crystal'), r = c.rng; for (let k = 0; k < 14; k++) { const q = (k / 14) * TAU, d = r.r(0.55, 0.95), h = r.r(0.4, 1.1); p.prism(Math.sin(q) * d, Math.cos(q) * d, 5, 0.1, 0.11, -0.05, h, mix(lin('#b07cff'), lin('#5aa8ff'), r()), { tip: 0.24, glow: 0.3, dark: 0.4, lean: [Math.sin(q) * h * 0.35, Math.cos(q) * h * 0.35] }); } }, light: { y: 1, color: '#a080ff', k: 0.8 } },
  eisdorn: { name: 'Eisdornen', group: 'kristall', r: 0.5, h: 2, draw(c) { const p = c.pen('ice'), r = c.rng; for (let k = 0; k < 6; k++) { const q = (k / 6) * TAU, d = k ? r.r(0.2, 0.5) : 0, h = k ? r.r(0.5, 1.2) : 1.5; p.prism(Math.sin(q) * d, Math.cos(q) * d, 6, 0.2, 0.1, -0.05, h, mix(lin('#a8dcf4'), lin('#5ca8d0'), r()), { tip: 0.5, dark: 0.5, lean: [Math.sin(q) * 0.24, Math.cos(q) * 0.24], glow: 0.05 }); } } },
  eiszapfen: { name: 'Eiszapfen', group: 'haengend', top: true, h: 1.6, draw(c) { const p = c.pen('ice'), r = c.rng; for (let k = 0; k < 9; k++) { const q = r() * TAU, d = r.r(0, 0.75), l = r.r(0.5, 1.8), x = Math.sin(q) * d, z = Math.cos(q) * d; tube(p, [x, 0.1, z], [x, -l, z], 0.12, 0.006, mix(lin('#bfe8fa'), lin('#6ab4da'), r()), 6, 0.06); } } },
  eisblock: { name: 'Eisblock', group: 'kristall', b: [0.6, 0.55], h: 1.3, draw(c) { const p = c.pen('ice'); p.box(-0.6, 0.6, 0, 1.2, -0.5, 0.5, lin('#8fcbe6'), 'fblrt', 0.1); p.box(-0.35, 0.95, 0, 0.5, 0.2, 0.9, lin('#a8dcf0'), 'flrt', 0.08); } },
  schneehaufen: { name: 'Schneewehe', group: 'natur', ...heap('#eef6fc', '#b8d0e0', 'stone') },
  sandhaufen: { name: 'Sandhaufen', group: 'natur', ...heap('#cfae74', '#a8834e', 'stone') },
  erdhaufen: { name: 'Erdhaufen', group: 'natur', ...heap('#6a5138', '#42301f', 'stone') },
  pilze_gruen: { name: 'Leuchtpilze, grün', group: 'natur', ...shroom('#86ffa0') },
  pilze_blau: { name: 'Leuchtpilze, blau', group: 'natur', ...shroom('#74d4ff') },
  pilz_gross: { name: 'Riesenpilz', group: 'natur', r: 0.3, ...shroom('#9affb4', { big: true, h: 2.3 }) },
  farn: { name: 'Farn', group: 'natur', h: 0.7, draw(c) { const p = c.pen('cloth'), r = c.rng; for (let k = 0; k < 9; k++) { const q = (k / 9) * TAU + r.r(-0.2, 0.2), l = r.r(0.5, 0.85), t = p.turn(q), g = mix(lin('#3c6a2a'), lin('#6f9a3e'), r()); for (const s of [1, -1]) { t.quad([0, 0.02, 0], [0.12 * s, l * 0.5, l * 0.45], [0, l * 0.62, l * 0.5], [0, 0.02, 0], mul(g, 0.8)); t.quad([0, l * 0.62, l * 0.5], [0.12 * s, l * 0.5, l * 0.45], [0, l * 0.42, l], [0, l * 0.42, l], g); t.quad([0, l * 0.42, l], [0.12 * s, l * 0.5, l * 0.45], [0, l * 0.62, l * 0.5], [0, l * 0.62, l * 0.5], mul(g, 0.7)); } } } },
  busch: { name: 'Busch', group: 'natur', r: 0.35, h: 0.9, draw(c) { const p = c.pen('cloth'), r = c.rng; for (let k = 0; k < 60; k++) { const q = r() * TAU, e = r.r(0.1, 1.35), R = r.r(0.4, 0.62), x = Math.sin(q) * Math.cos(e) * R, z = Math.cos(q) * Math.cos(e) * R, y = 0.12 + Math.sin(e) * R * 1.15, s = r.r(0.1, 0.18), t = r() * TAU, dx = Math.cos(t) * s, dz = Math.sin(t) * s, g = mul(mix(lin('#33521f'), lin('#6a8a38'), r()), 0.6 + y * 0.7); p.quad([x - dx, y - s * 0.4, z - dz], [x + dx * 0.3, y - s, z + dz * 0.3], [x + dx, y + s * 0.4, z + dz], [x - dx * 0.2, y + s, z - dz * 0.2], g); p.quad([x - dx * 0.2, y + s, z - dz * 0.2], [x + dx, y + s * 0.4, z + dz], [x + dx * 0.3, y - s, z + dz * 0.3], [x - dx, y - s * 0.4, z - dz], g); } } },
  wurzel: { name: 'Wurzelstock', group: 'natur', r: 0.5, h: 1.3, draw(c) { const p = c.pen('wood'), r = c.rng, w = lin('#5a452e'); for (let k = 0; k < 8; k++) { const q = (k / 8) * TAU + r.r(-0.3, 0.3); let a = [Math.sin(q) * 0.1, r.r(0.7, 1.2), Math.cos(q) * 0.1], R = 0.14; for (let s = 1; s <= 5; s++) { const d = s * 0.28, b = [Math.sin(q + s * r.r(-0.1, 0.1)) * d, a[1] * 0.62 - 0.05 * s + r.r(0, 0.12), Math.cos(q + s * r.r(-0.1, 0.1)) * d]; tube(p, a, b, R, R * 0.8, mul(w, 0.75 + s * 0.08)); a = b; R *= 0.8; } } } },
  wurzel_decke: { name: 'Hängende Wurzeln', group: 'haengend', top: true, h: 2, draw(c) { const p = c.pen('wood'), r = c.rng, w = lin('#4f3d29'); for (let k = 0; k < 8; k++) { let a = [r.r(-0.8, 0.8), 0.15, r.r(-0.8, 0.8)], R = r.r(0.03, 0.08); for (let s = 0; s < 4; s++) { const b = [a[0] + r.r(-0.16, 0.16), a[1] - r.r(0.25, 0.6), a[2] + r.r(-0.16, 0.16)]; tube(p, a, b, R, R * 0.7, w, 5); a = b; R *= 0.7; } } } },
  spinnweb: { name: 'Spinnweben', group: 'haengend', h: 2.4, draw(c) { const p = c.pen('cloth'), w = [0.3, 0.31, 0.33], pt = (q, d) => [-0.95 + Math.cos(q) * d, 2.5 - Math.sin(q) * d, -0.95 + Math.cos(q) * d * 0.05 + d * 0.22]; for (let k = 0; k <= 6; k++) { const q = (k / 6) * (Math.PI / 2); tube(p, pt(q, 0), pt(q, 1.5), 0.006, 0.004, w, 3, 0.1); } for (let s = 1; s < 7; s++) for (let k = 0; k < 6; k++) { const q = (k / 6) * (Math.PI / 2), q1 = ((k + 1) / 6) * (Math.PI / 2); tube(p, pt(q, s * 0.21), pt(q1, s * 0.21), 0.004, 0.004, w, 3, 0.1); } } },
  kokon: { name: 'Kokon', group: 'natur', r: 0.4, h: 1.6, draw(c) { const p = c.pen('cloth'); p.sheet(10, 9, (u, v) => { const q = u * TAU, w = Math.max(0, Math.min(1, v)), R = Math.sin(0.18 + w * 2.8) * 0.42 * (1 + 0.14 * Math.sin(w * 26 + q * 2)), k = 0.42 + 0.14 * Math.sin(w * 26 + q * 2); return [Math.sin(q) * R, w * 1.6, Math.cos(q) * R, k, k, k * 0.92]; }); } },
  stuetze: { name: 'Stollenstütze', group: 'holz', h: 3.2, blocks: [[-1.3, 0, 0.2], [1.3, 0, 0.2]], draw(c) { const p = c.pen('wood'), w = lin('#73502f'), H = Math.min((c.room || 3.6) - 0.1, 3.4); for (const x of [-1.3, 1.3]) { p.box(x - 0.15, x + 0.15, 0, H, -0.15, 0.15, mul(w, x > 0 ? 1 : 0.85), 'fblrt', 0.03); tube(p, [x, H - 0.9, 0], [x * 0.45, H - 0.1, 0], 0.09, 0.09, mul(w, 0.8), 4); } p.box(-1.65, 1.65, H - 0.28, H, -0.17, 0.17, mul(w, 1.1), 'fblrtu', 0.03); } },
  gleis: { name: 'Schienen', group: 'technik', h: 0.16, snap: 1, draw(c) { rails(c); } },
  gleis_kurve: { name: 'Schienen, Kurve', group: 'technik', h: 0.16, snap: 1, draw(c) { rails(c, true); } },
  lore: { name: 'Lore', group: 'technik', b: [0.5, 0.8], h: 1.2, draw(c) { const m = c.pen('metal'), w = c.pen('wood'), i = lin('#4f5156'); w.box(-0.5, 0.5, 0.34, 0.95, -0.75, 0.75, lin('#6d4a2c'), 'fblr', 0.02); m.box(-0.54, 0.54, 0.9, 1, -0.79, 0.79, i, 'fblrt', 0.02); m.box(-0.45, 0.45, 0.24, 0.36, -0.7, 0.7, mul(i, 0.8), 'fblru'); w.quad([-0.46, 0.96, 0.72], [0.46, 0.96, 0.72], [0.46, 0.96, -0.72], [-0.46, 0.96, -0.72], [0.02, 0.02, 0.02]); for (const z of [-0.45, 0.45]) for (const s of [-1, 1]) tube(m, [s * 0.36, 0.2, z], [s * 0.48, 0.2, z], 0.2, 0.2, mul(i, 1.2), 10); const r = c.rng, s = c.pen('stone'); for (let k = 0; k < 12; k++) s.prism(r.r(-0.32, 0.32), r.r(-0.55, 0.55), 5, 0.17, 0.1, 0.85, r.r(1, 1.2), mul(lin('#6a6259'), r.r(0.7, 1.2)), { tip: 0.05 }); } },
  erz_gold: { name: 'Golderz', group: 'kristall', ...ore('#ffc23c') },
  erz_blau: { name: 'Blauerz', group: 'kristall', ...ore('#4ab4ff') },
  rohr: { name: 'Rohr', group: 'technik', h: 1, draw(c) { const p = c.pen('metal'), i = lin('#5c5248'); pipe(p, [[-1, 0.45, 0, 1, 0.45, 0]], 0.2, i); for (const x of [-0.9, 0.9]) tube(p, [x - 0.07, 0.45, 0], [x + 0.07, 0.45, 0], 0.27, 0.27, mul(i, 1.2), 8); } },
  rohr_bogen: { name: 'Rohr, steigend', group: 'technik', h: 4, draw(c) { const p = c.pen('metal'), i = lin('#5c5248'), H = c.room || 4; pipe(p, [[-1, 0.45, 0, -0.2, 0.45, 0], [-0.2, 0.45, 0, 0, 0.65, 0], [0, 0.65, 0, 0, H, 0]], 0.2, i); tube(p, [0, 1.9, 0], [0, 2.05, 0], 0.27, 0.27, mul(i, 1.2), 8); } },
  konsole: { name: 'Uldrun-Konsole', group: 'technik', b: [0.6, 0.35], h: 1.2, draw(c) { const p = c.pen('metal'), g = c.pen('metal'), a = lin('#3a4959'), l = lin('#58c8ff'); p.box(-0.6, 0.6, 0, 0.8, -0.32, 0.22, a, 'fblrt', 0.06); p.quad([-0.6, 0.8, 0.22], [0.6, 0.8, 0.22], [0.6, 1.2, -0.25], [-0.6, 1.2, -0.25], mul(a, 1.2)); for (let k = 0; k < 5; k++) { const x = -0.45 + k * 0.2, t = 0.25 + 0.5 * c.rng(); g.quad([x, 0.86, 0.17], [x + 0.12, 0.86, 0.17], [x + 0.12, 0.86 + t * 0.4, 0.17 - t * 0.47], [x, 0.86 + t * 0.4, 0.17 - t * 0.47], l, 0.95); } }, light: { y: 1.2, color: '#58c8ff', k: 0.4 } },
  ringtor: { name: 'Ringtor', group: 'technik', blocks: [[-1.5, 0, 0.35], [1.5, 0, 0.35]], h: 3.6, draw(c) { const p = c.pen(c.m), a = lin(c.spec.c[0]), g = lin(c.glow || '#8a6cff'); for (let k = 0; k < 18; k++) { const q0 = (k / 18) * TAU, q1 = ((k + 0.86) / 18) * TAU, P = (q, R, z) => [Math.sin(q) * R, 1.8 + Math.cos(q) * R, z], col = mul(a, 0.8 + 0.3 * c.rng()); for (const s of [1, -1]) { const z = 0.22 * s, A = [P(q0, 1.4, z), P(q0, 1.8, z), P(q1, 1.8, z), P(q1, 1.4, z)]; p.quad(...(s > 0 ? A : A.reverse()), col); } p.quad(P(q0, 1.8, 0.22), P(q0, 1.8, -0.22), P(q1, 1.8, -0.22), P(q1, 1.8, 0.22), mul(col, 1.1)); p.quad(P(q0, 1.4, -0.22), P(q0, 1.4, 0.22), P(q1, 1.4, 0.22), P(q1, 1.4, -0.22), k % 3 ? mul(col, 0.6) : g, k % 3 ? 0 : 0.9); } } },
  lavaquell: { name: 'Lavaquell', group: 'kristall', r: 0.7, h: 0.6, draw(c) { const p = c.pen('stone'), r = c.rng; for (let k = 0; k < 11; k++) { const q = (k / 11) * TAU; p.prism(Math.sin(q) * 0.62, Math.cos(q) * 0.62, 6, 0.24, 0.16, -0.1, r.r(0.2, 0.5), mul(lin('#3c3331'), r.r(0.7, 1.2)), { turn: r() }); } p.prism(0, 0, 11, 0.55, 0.55, 0, 0.2, lin('#ff7a1c'), { glow: 0.95 }); }, light: { y: 0.8, color: '#ff6a1c', k: 1 } },
  fackelstab: { name: 'Fackelstab', group: 'licht', r: 0.15, h: 1.8, draw(c) { const p = c.pen('wood'); tube(p, [0, 0, 0], [0.06, 1.6, 0], 0.04, 0.035, lin('#6d4a2c')); tube(c.pen('metal'), [0.055, 1.5, 0], [0.06, 1.72, 0], 0.06, 0.1, lin('#3f3a36')); }, flame: { y: 1.8, s: 0.55 }, light: { y: 2, color: '#ff9a4a', k: 1 } },
  gerippe: { name: 'Angekettetes Gerippe', group: 'grab', h: 1.4, draw(c) { const p = c.pen('stone'), b = lin('#b8ae94'), i = c.pen('metal'); tube(p, [0, 0.1, -0.55], [0, 0.75, -0.72], 0.05, 0.04, b); for (let k = 0; k < 4; k++) { const y = 0.38 + k * 0.1; for (const s of [-1, 1]) { tube(p, [0, y, -0.66], [0.17 * s, y - 0.02, -0.58], 0.02, 0.018, b, 4); tube(p, [0.17 * s, y - 0.02, -0.58], [0.1 * s, y - 0.06, -0.45], 0.018, 0.014, b, 4); } } for (const s of [-1, 1]) { tube(p, [0.08 * s, 0.08, -0.5], [0.22 * s, 0.1, 0], 0.035, 0.03, b, 5); tube(p, [0.22 * s, 0.1, 0], [0.16 * s, 0.05, 0.42], 0.03, 0.025, b, 5); tube(p, [0.14 * s, 0.74, -0.68], [0.4 * s, 1.1, -0.74], 0.026, 0.022, b, 5); tube(i, [0.4 * s, 1.1, -0.74], [0.46 * s, 1.7, -0.8], 0.018, 0.018, lin('#4a4a4e'), 4); } p.prism(0.03, -0.64, 8, 0.09, 0.12, 0.8, 0.98, b, { tip: 0.05 }); } },
};
