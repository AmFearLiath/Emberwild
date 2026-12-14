// Die getuschte Landkarte der Reisekarte (src/ui/regionMap.js): Gelände mit Fluss, Gebirge und Wäldern, dazu ein
// kleines Bild je Ort, Wege, Windrose und Titelschild. Gezeichnet wird im Maß MW × MH auf durchsichtigen Grund;
// das Pergament liegt darunter. Noch unbekannte Orte bleiben als weiße Stellen im Blatt.
import { Ink, canvas, curve, once, rng } from './art.js';

export const MW = 1500, MH = 1000;
const TAU = Math.PI * 2, K = 1.4;                  // K: Auflösung je Karteneinheit
const INKC = '58,34,16', PAPER = '214,190,146';

export const at = (p) => [p.map[0] / 100 * MW, p.map[1] / 100 * MH];

// ------------------------------------------------------------------------------------------------ Wege
/** Geschwungener Weg zwischen zwei Orten, in beiden Richtungen derselbe. */
export function road(a, b) {
  const flip = a.id > b.id, [p, q] = flip ? [b, a] : [a, b];
  const [x0, y0] = at(p), [x1, y1] = at(q), dx = x1 - x0, dy = y1 - y0;
  const s = [...(p.id + q.id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 2 ? 1 : -1, k = p.kind === 'station' || q.kind === 'shaft' || q.kind === 'station' ? 0.1 : 0.15;
  const pts = curve((t) => {
    const sway = Math.sin(t * Math.PI) * k * s + Math.sin(t * TAU) * 0.05;
    return [x0 + dx * t - dy * sway, y0 + dy * t + dx * sway];
  }, 34);
  return flip ? pts.reverse() : pts;
}

/** Alle Wege einer Region: zu Fuß (links) und die Straßen der Wegweiser, die am ersten Feldort zusammenlaufen. */
export function roads(reg, places) {
  const by = new Map(places.map((p) => [p.id, p])), out = [], has = new Set();
  const hub = places.find((p) => p.kind === 'fields') || places.find((p) => p.travel);
  for (const [a, b] of reg.links) {
    const A = by.get(a), B = by.get(b);
    if (!A || !B) continue;
    out.push({ a: A, b: B, kind: A.travel && B.travel ? 'road' : A.travel || B.travel ? 'path' : 'under' });
    has.add(a).add(b);
  }
  for (const p of places) if (p.travel && hub && p !== hub && !has.has(p.id)) out.push({ a: hub, b: p, kind: 'road' });
  return out;
}

/** Punktfolge von einem Ort zum anderen über die Wege der Karte. */
export function route(list, from, to) {
  const prev = new Map([[from, null]]), q = [from];
  while (q.length && !prev.has(to)) {
    const c = q.shift();
    for (const r of list) { const n = r.a === c ? r.b : r.b === c ? r.a : null; if (n && !prev.has(n)) { prev.set(n, c); q.push(n); } }
  }
  if (!prev.has(to)) return [];
  const chain = []; for (let c = to; c; c = prev.get(c)) chain.unshift(c);
  return chain.slice(1).flatMap((c, i) => road(chain[i], c));
}

// ------------------------------------------------------------------------------------------------ Gelände
const RIVER = curve((t) => [600 - t * 90 + Math.sin(t * 13 - 2.3) * 62, -20 + t * 1050], 70);
const BROOK = curve((t) => [300 + t * 262, 668 + Math.sin(t * 7) * 24 + t * 26], 26);
const EAST = curve((t) => [1430 - t * 310 + Math.sin(t * 8) * 44, 440 + t * 590], 46);

function wash(x, px, py, rx, ry, col, a) {
  x.save(); x.translate(px, py); x.scale(1, ry / rx);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.6, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = g; x.fillRect(-rx, -rx, rx * 2, rx * 2); x.restore();
}

function water(x, pts, w0, w1) {
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const [col, add] of [[`rgba(${INKC},.16)`, 11], [`rgba(${INKC},.7)`, 3], ['rgb(112,158,160)', 0], ['rgba(190,214,204,.55)', -6]]) {
    x.strokeStyle = col;
    for (let i = 0; i < pts.length - 1; i++) {
      const w = w0 + (w1 - w0) * i / pts.length + add; if (w <= 0) continue;
      x.lineWidth = w; x.beginPath(); x.moveTo(...pts[i]); x.lineTo(...pts[i + 1]); x.stroke();
    }
  }
}

function peak(k, px, py, h) {
  const w = h * (0.62 + k.r() * 0.2), top = [px + (k.r() - 0.5) * w * 0.2, py - h], j = () => (k.r() - 0.5) * h * 0.08;
  const L = [[px - w, py], [px - w * 0.62 + j(), py - h * 0.4 + j()], [px - w * 0.3 + j(), py - h * 0.66 + j()], top];
  const R = [[px + w * 0.26 + j(), py - h * 0.7 + j()], [px + w * 0.55 + j(), py - h * 0.38 + j()], [px + w, py]];
  const ridge = [top, [top[0] + h * 0.07, py - h * 0.72], [top[0] - h * 0.03, py - h * 0.5], [top[0] + h * 0.1, py - h * 0.26], [top[0] + h * 0.04, py - h * 0.04]];
  k.fill([...L, ...R], 0.96, true);
  k.x.fillStyle = 'rgba(92,84,86,.36)'; k.x.beginPath(); [...ridge, [px + w, py], ...R.slice(0, 2).reverse()].forEach(([a, b], i) => (i ? k.x.lineTo(a, b) : k.x.moveTo(a, b))); k.x.fill();
  k.line([...L, ...R], 2, 0.82); k.line(ridge, 1.2, 0.55);
  for (let i = 0; i < 8; i++) { const t = 0.12 + i * 0.1, sx = top[0] + (px + w - top[0]) * t, sy = py - h + h * t; k.line([[sx, sy + 4], [sx - h * 0.1, sy + h * (0.12 + k.r() * 0.12)]], 1, 0.42); }
  for (let i = 0; i < 3; i++) { const t = 0.35 + i * 0.2, sx = px - w * t, sy = py - h * (1 - t) * 0.9; k.line([[sx + 6, sy + 8], [sx + 16, sy + h * 0.14]], 0.9, 0.3); }
}

const hill = (k, px, py, w, h) => { const a = curve((t) => [px - w * Math.cos(t * Math.PI), py - Math.sin(t * Math.PI) * h], 14); k.fill(a, 0.9, true); k.x.fillStyle = 'rgba(126,128,66,.2)'; k.x.fill(); k.line(a, 1.4, 0.6); for (let i = 0; i < 5; i++) { const t = 0.56 + i * 0.08; k.line([[px - w * Math.cos(t * Math.PI), py - Math.sin(t * Math.PI) * h + 3], [px - w * Math.cos(t * Math.PI) - 5, py - Math.sin(t * Math.PI) * h * 0.5]], 0.8, 0.35); } };
const leaf = (k, px, py, h) => {
  const { x } = k; k.line([[px, py], [px, py - h * 0.4]], 2, 0.75);
  x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = h * (0.3 + (i % 2) * 0.05); const q = [px + Math.cos(a) * r, py - h * 0.66 + Math.sin(a) * r * 1.05]; if (i) x.lineTo(...q); else x.moveTo(...q); } x.closePath();
  x.fillStyle = `rgba(${PAPER},.95)`; x.fill(); x.fillStyle = 'rgba(104,116,54,.5)'; x.fill(); x.strokeStyle = `rgba(${INKC},.72)`; x.lineWidth = 1.3; x.stroke();
  for (let i = 0; i < 3; i++) k.line([[px + h * (0.06 + i * 0.07), py - h * (0.8 - i * 0.1)], [px + h * (0.02 + i * 0.07), py - h * (0.6 - i * 0.07)]], 0.9, 0.4);
};
const fir = (k, px, py, h) => {
  const { x } = k; k.line([[px, py], [px, py - h * 0.2]], 2, 0.75);
  for (let i = 0; i < 3; i++) { const y = py - h * (0.14 + i * 0.24), w = h * (0.28 - i * 0.065), t = [[px, y - h * 0.38], [px + w, y], [px - w, y]]; k.fill(t, 0.95, true); x.fillStyle = 'rgba(66,88,62,.55)'; x.fill(); k.line([t[2], t[0], t[1], t[2]], 1.1, 0.7); }
};

function terrain(reg, places) {
  return once('mapland:' + reg.id, () => {
    const [c, x] = canvas(MW * K, MH * K); x.scale(K, K);
    const k = new Ink(x, 4711), r = rng(2207);
    const sites = places.map(at), ways = roads(reg, places).flatMap((w) => road(w.a, w.b));
    const near = (list, px, py, d) => list.some(([a, b]) => (a - px) ** 2 + (b - py) ** 2 < d * d);
    const free = (px, py, d = 24) => px > 44 && px < MW - 44 && py > 70 && py < MH - 46 && !sites.some(([a, b]) => Math.abs(a - px) < 92 + d && py > b - 88 && py < b + 64 + d) && !near(ways, px, py - 6, d) && !near(RIVER, px, py - 4, d + 12) && !near(BROOK, px, py - 4, d + 4) && !near(EAST, px, py - 4, d + 12)
      && !(px < 420 && py > 800) && !(px > 1270 && py > 800);

    // Farbe: Wiesen, Wald, Moor, Fels, Glut
    for (const [a, b, rx, ry, col, al] of [[740, 560, 430, 300, '134,138,66', 0.26], [300, 720, 330, 230, '84,104,56', 0.36], [170, 430, 250, 190, '76,92,78', 0.42], [240, 160, 300, 170, '140,134,70', 0.26],
      [1120, 180, 520, 230, '106,94,92', 0.36], [1340, 400, 230, 190, '96,86,88', 0.3], [1180, 560, 230, 130, '164,134,84', 0.34], [1230, 800, 270, 170, '108,122,70', 0.28], [690, 860, 260, 160, '150,134,66', 0.26]]) wash(x, a, b, rx, ry, col, Math.min(0.62, al * 1.5));

    water(x, BROOK, 5, 9); water(x, EAST, 8, 24); water(x, RIVER, 10, 26);
    for (const [pts, n] of [[RIVER, 16], [EAST, 10]]) for (let i = 0; i < n; i++) { const [a, b] = pts[3 + Math.floor(r() * (pts.length - 6))]; k.line([[a - 5, b], [a + 5, b + 2]], 1, 0.35); }
    // Moor: Tümpel und Schilf
    for (let i = 0; i < 13; i++) {
      const a = 70 + r() * 250, b = 340 + r() * 200; if (!free(a, b, 12)) continue;
      x.fillStyle = 'rgba(70,96,92,.6)'; x.beginPath(); x.ellipse(a, b, 16 + r() * 20, 5 + r() * 4, 0, 0, TAU); x.fill(); x.strokeStyle = `rgba(${INKC},.55)`; x.lineWidth = 1.1; x.stroke();
      for (let q = 0; q < 5; q++) { const s = a - 16 + r() * 34; k.line([[s, b + 4], [s + 2, b - 10 - r() * 9]], 1.1, 0.6); }
    }
    // alles Stehende von hinten nach vorn
    const it = [];
    const put = (n, bx, f, d) => { for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) { const a = bx[0] + r() * bx[2], b = bx[1] + r() * bx[3]; if (!free(a, b, d) || it.some((o) => Math.abs(o.x - a) < o.d + d && Math.abs(o.y - b) < (o.d + d) * 0.42)) continue; it.push({ x: a, y: b, d, f: () => f(a, b) }); i++; } };
    const mount = (n, bx, lo, hi) => put(n, bx, (a, b) => peak(k, a, b, lo + r() * (hi - lo)), 30);
    mount(16, [800, 84, 650, 120], 62, 104); mount(9, [1180, 250, 280, 150], 56, 84); mount(5, [640, 80, 130, 60], 44, 62); mount(5, [980, 300, 200, 90], 40, 58);
    put(12, [60, 90, 440, 180], (a, b) => hill(k, a, b, 30 + r() * 22, 16 + r() * 12), 26);
    put(9, [560, 380, 520, 190], (a, b) => hill(k, a, b, 26 + r() * 20, 10 + r() * 8), 24);
    put(44, [70, 560, 420, 240], (a, b) => fir(k, a, b, 34 + r() * 18), 9);
    put(20, [60, 500, 260, 90], (a, b) => k.tree(a, b, 34 + r() * 16, true), 13);
    put(34, [470, 590, 420, 340], (a, b) => leaf(k, a, b, 30 + r() * 12), 13);
    put(34, [1020, 640, 400, 300], (a, b) => leaf(k, a, b, 30 + r() * 12), 13);
    put(16, [1060, 420, 360, 160], (a, b) => fir(k, a, b, 30 + r() * 14), 11);
    put(16, [400, 230, 260, 280], (a, b) => leaf(k, a, b, 28 + r() * 10), 14);
    it.sort((a, b) => a.y - b.y).forEach((o) => o.f());
    // Ackerstreifen um die Wendelauen und Hallstein
    for (const [a, b, n] of [[600, 580, 6], [880, 570, 5], [800, 800, 6], [560, 905, 5]]) if (!near(RIVER, a, b, 40)) for (let i = 0; i < n; i++) k.line([[a + i * 9, b], [a + i * 9 - 16, b + 26]], 1.1, 0.4);
    k.birds(760, 120, 5); k.birds(1390, 250, 6);
    return c;
  });
}

// ------------------------------------------------------------------------------------------------ Orte
/** Kleines Bild je Ort; (0,0) ist die Mitte am Boden, rund 150 breit und 100 hoch. */
const SITES = {
  town(k) {
    k.x.fillStyle = `rgba(${PAPER},.9)`; k.x.beginPath(); k.x.ellipse(0, -6, 92, 26, 0, 0, TAU); k.x.fill();
    for (const [a, b, w, h] of [[-54, -26, 28, 18], [26, -28, 30, 19], [-22, -34, 26, 18]]) k.house(a, b, w, h); k.tower(6, -24, 18, 60);
    k.house(-40, -12, 30, 19); k.house(34, -13, 30, 18);
    k.wall(-84, -14, 8, 20); k.wall(14, 84, 8, 20); k.tower(-84, 9, 18, 36); k.tower(84, 9, 18, 36); k.tower(-16, 9, 15, 34); k.tower(16, 9, 15, 34);
    k.body([[-9, 8], [-9, -12], [0, -19], [9, -12], [9, 8]], 0.8); k.glow(0, -2, 24, '236,126,30', 0.7);
  },
  fields(k) {
    k.house(-44, 0, 40, 23); k.house(14, -8, 32, 19);
    k.body([[58, 6], [62, -34], [78, -34], [82, 6]], 0.16); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; k.line([[70, -36], [70 + Math.cos(a) * 30, -36 + Math.sin(a) * 30]], 2.4, 0.8); }
    for (let i = 0; i < 9; i++) k.line([[-14 + i * 7, 4], [-26 + i * 9, 20]], 1.1, 0.5); k.tree(-64, 4, 34);
  },
  tower(k) {
    hill(k, 0, 10, 58, 16);
    for (let i = 1; i <= 3; i++) { k.x.strokeStyle = `rgba(44,118,142,${0.75 - i * 0.16})`; k.x.lineWidth = 2; for (const s of [0, Math.PI]) { k.x.beginPath(); k.x.arc(0, -66, 12 + i * 12, s - 0.6, s + 0.6); k.x.stroke(); } }
    k.tower(0, 2, 26, 74); k.glow(0, -64, 26, '74,160,182', 0.7); k.body([[-6, -58], [-4, -68], [0, -71], [4, -68], [6, -58]], 0.6);
  },
  crypt(k) {
    k.body([[-50, 8], [-50, -14], [-38, -20], [38, -20], [50, -14], [50, 8]], 0.14);
    k.body([...curve((t) => [-30 * Math.cos(t * Math.PI), -14 - Math.sin(t * Math.PI) * 40], 14), [30, 8], [-30, 8]], 0.16, 2);
    k.body([...curve((t) => [-18 * Math.cos(t * Math.PI), -12 - Math.sin(t * Math.PI) * 24], 12), [18, 8], [-18, 8]], 0.82, 2); k.glow(0, -8, 30, '70,156,176', 0.75);
    for (const a of [-42, 42]) { k.body([[a - 5, 8], [a - 5, -34], [a + 5, -34], [a + 5, 8]], 0.22); k.body([[a - 8, -34], [a, -44], [a + 8, -34]], 0.4); }
    for (let i = 0; i < 3; i++) k.line([[-20 - i * 5, 11 + i * 4], [20 + i * 5, 11 + i * 4]], 1.4, 0.6);
  },
  shaft(k) {
    peak(k, -4, 6, 70); k.body([[-22, 8], [-18, -20], [0, -30], [18, -20], [22, 8]], 0.84, 2.2); k.glow(0, 0, 36, '240,112,24', 0.95);
    for (const a of [-18, 18]) k.line([[a, 8], [a * 0.9, -20]], 4, 0.9); k.line([[-22, -20], [22, -20]], 4, 0.9);
    k.crystal(-40, 8, 34, '214,104,30', -4); k.crystal(38, 8, 42, '214,104,30', 5); k.crystal(52, 8, 24, '214,104,30', 6);
  },
  station(k) {
    for (const [a, h] of [[-44, 44], [-24, 62], [24, 62], [44, 44]]) k.body([[a - 7, 8], [a - 5, 8 - h], [a, -2 - h], [a + 5, 8 - h], [a + 7, 8]], 0.32, 1.8);
    k.glow(0, -34, 46, '84,176,200', 0.6); k.crystal(0, 8, 58, '66,150,176'); k.crystal(-14, 8, 30, '66,150,176', -5); k.crystal(14, 8, 34, '66,150,176', 5);
    k.x.strokeStyle = `rgba(${INKC},.7)`; k.x.lineWidth = 1.6; k.x.beginPath(); k.x.ellipse(0, 10, 56, 9, 0, 0, TAU); k.x.stroke();
  },
  uldrun(k) {
    k.glow(0, -30, 92, '84,176,200', 0.75);
    for (const [a, h, l] of [[-56, 36, -8], [56, 40, 8], [-36, 58, -7], [36, 62, 7], [-18, 78, -3], [18, 74, 3], [0, 98, 0]]) k.crystal(a, 8, h, '58,140,168', l);
    k.body([...curve((t) => [-11 * Math.cos(t * Math.PI), -10 - Math.sin(t * Math.PI) * 16], 10), [11, 8], [-11, 8]], 0.85, 2); k.line([[-66, 10], [66, 10]], 2, 0.75);
  },
  quarry(k) {
    for (let i = 0; i < 4; i++) { const w = 72 - i * 13, y = 8 - i * 17; k.body([[-w, y], [-w + 5, y - 17], [w - 5, y - 17], [w, y]], 0.1 + i * 0.05, 1.7); for (let q = 0; q < 7 - i; q++) k.line([[-w + 12 + q * 20, y - 14], [-w + 10 + q * 20, y - 4]], 0.9, 0.45); }
    k.line([[40, 8], [56, -66], [70, 8]], 3, 0.85); k.line([[56, -66], [20, -78]], 3, 0.85); k.line([[21, -77], [21, -54]], 1.3, 0.8); k.body([[13, -54], [29, -54], [29, -42], [13, -42]], 0.35);
    k.stone(-54, 12, 18, 24, '58,140,160');
  },
  hermitage(k) {
    fir(k, -52, 2, 62); fir(k, 52, -2, 70); fir(k, 34, -6, 50); k.house(-26, 2, 38, 23);
    for (let i = 0; i < 2; i++) k.line(curve((t) => [6 + Math.sin(t * 6 + i) * 4 + t * 5, -34 - t * 26], 12), 1.1, 0.35);
    k.glow(34, 12, 30, '76,164,184', 0.7); k.x.fillStyle = 'rgb(88,152,162)'; k.x.beginPath(); k.x.ellipse(34, 12, 22, 7, 0, 0, TAU); k.x.fill(); k.x.strokeStyle = `rgba(${INKC},.8)`; k.x.lineWidth = 1.6; k.x.stroke();
  },
  moor(k) {
    k.tree(-56, 4, 58, true); k.tree(54, 0, 66, true); k.x.fillStyle = 'rgba(62,90,88,.75)'; k.x.beginPath(); k.x.ellipse(0, 6, 58, 13, 0, 0, TAU); k.x.fill(); k.x.strokeStyle = `rgba(${INKC},.7)`; k.x.lineWidth = 1.5; k.x.stroke();
    for (const [a, b, w, h] of [[-32, -2, 12, 26], [-12, -8, 13, 34], [12, -8, 13, 32], [32, -2, 12, 26]]) k.stone(a, b, w, h); k.stone(0, 4, 18, 42, '58,140,160');
  },
  gorge(k) {
    k.glow(0, -20, 46, '246,226,180', 0.7);
    for (const s of [-1, 1]) { k.body([[s * 72, 10], [s * 66, -54], [s * 46, -78], [s * 22, -70], [s * 17, -40], [s * 24, -16], [s * 10, 10]], 0.22, 2); for (let i = 0; i < 5; i++) k.line([[s * (28 + i * 8), -62 + i * 5], [s * (26 + i * 8), -20 + i * 5]], 1, 0.42); }
    k.stream([[0, -14], [3, -4], [-2, 6], [4, 18]], 3, 10); k.birds(0, -84, 5);
  },
  barrows(k) {
    hill(k, -48, 6, 34, 26); hill(k, 50, 6, 36, 28); hill(k, 0, 8, 46, 44);
    k.body([[-11, 8], [-9, -14], [9, -14], [11, 8]], 0.85, 2); k.body([[-16, -14], [-14, -20], [14, -20], [16, -14]], 0.3); k.glow(0, 0, 24, '66,150,170', 0.8);
    for (const [a, h] of [[-72, 24], [-24, 18], [26, 20], [76, 26]]) k.stone(a, 13, 9, h);
  },
  abbey(k) {
    k.tower(-42, 0, 18, 50); k.tower(42, 0, 18, 50); k.house(-28, 0, 56, 30, false); k.tower(0, -14, 15, 46); k.x.strokeStyle = `rgba(${INKC},.9)`; k.x.lineWidth = 2; k.x.beginPath(); k.x.arc(0, -84, 5, 0, TAU); k.x.stroke();
    k.wall(-70, 70, 10, 14); k.body([[-7, 10], [-7, -2], [0, -8], [7, -2], [7, 10]], 0.8);
  },
  maw(k) {
    const { x } = k; wash(x, 0, -4, 150, 96, '182,74,24', 0.5); k.glow(0, -14, 74, '226,86,20', 0.6);
    for (const [rx, ry, col] of [[66, 24, `rgb(${PAPER})`], [66, 24, `rgba(${INKC},.32)`], [50, 17, 'rgb(84,40,22)'], [34, 11, 'rgb(190,72,18)'], [18, 6, 'rgb(255,186,84)']]) { x.fillStyle = col; x.beginPath(); x.ellipse(0, -4, rx, ry, 0, 0, TAU); x.fill(); x.strokeStyle = `rgba(${INKC},.75)`; x.lineWidth = 1.6; x.stroke(); }
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, c = Math.cos(a), s = Math.sin(a); k.body([[c * 62 - 7, -4 + s * 22 + 4], [c * 74, -4 + s * 25 - 18 - k.r() * 12], [c * 62 + 7, -4 + s * 22 + 4]], 0.3, 1.4); }
    for (let i = 0; i < 3; i++) k.line(curve((t) => [-14 + i * 14 + Math.sin(t * 6 + i) * 6, -26 - t * 46], 12), 1.4, 0.28);
  },
};

function drawRoad(k, w) {
  const { x } = k, pts = road(w.a, w.b);
  const trace = () => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); };
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  if (w.kind === 'under') {
    trace(); x.strokeStyle = 'rgba(64,150,172,.28)'; x.lineWidth = 13; x.stroke();
    x.setLineDash([3, 11]); trace(); x.strokeStyle = 'rgba(22,84,102,.95)'; x.lineWidth = 5; x.stroke();
  } else if (w.kind === 'path') { x.setLineDash([11, 9]); trace(); x.strokeStyle = 'rgba(96,48,18,.85)'; x.lineWidth = 3.2; x.stroke(); } else {
    trace(); x.strokeStyle = `rgba(${INKC},.72)`; x.lineWidth = 9; x.stroke(); trace(); x.strokeStyle = 'rgb(216,188,138)'; x.lineWidth = 6; x.stroke();
    x.setLineDash([2, 13]); trace(); x.strokeStyle = 'rgba(112,66,28,.6)'; x.lineWidth = 2; x.stroke();
  }
  x.restore();
  // Brücken, wo eine Straße das Wasser quert
  if (w.kind !== 'under') for (const river of [RIVER, EAST, BROOK]) for (let i = 1; i < pts.length; i++) for (let j = 1; j < river.length; j++) {
    const [a, b, c, d] = [pts[i - 1], pts[i], river[j - 1], river[j]], o = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
    if (o(a, b, c) * o(a, b, d) >= 0 || o(c, d, a) * o(c, d, b) >= 0) continue;
    const l = river === BROOK ? 13 : 24;
    x.save(); x.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    x.fillStyle = 'rgb(176,128,78)'; x.fillRect(-l, -8, l * 2, 16); x.strokeStyle = `rgba(${INKC},.9)`; x.lineWidth = 1.8; x.strokeRect(-l, -8, l * 2, 16);
    x.lineWidth = 1; for (let q = -l + 5; q < l; q += 5) { x.beginPath(); x.moveTo(q, -8); x.lineTo(q, 8); x.stroke(); }
    x.restore();
  }
}

function rose(x, cx, cy, R, dirs) {
  x.save(); x.translate(cx, cy);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, R * 1.5); g.addColorStop(0, `rgba(${PAPER},.9)`); g.addColorStop(0.7, `rgba(${PAPER},.6)`); g.addColorStop(1, `rgba(${PAPER},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 1.5, 0, TAU); x.fill();
  x.strokeStyle = `rgba(${INKC},.8)`;
  for (const [r, w] of [[R * 0.78, 1.8], [R * 0.7, 0.9], [R * 0.24, 1.2]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); }
  for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; x.lineWidth = 1; x.beginPath(); x.moveTo(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7); x.lineTo(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78); x.stroke(); }
  for (const main of [false, true]) for (let i = 0; i < 4; i++) {
    x.save(); x.rotate(i * Math.PI / 2 + (main ? 0 : Math.PI / 4)); const l = main ? R : R * 0.62, w = main ? R * 0.17 : R * 0.12;
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, 0); x.lineTo(s * w, -w); x.lineTo(0, -l); x.closePath(); x.fillStyle = s < 0 ? (main && !i ? '#9c3512' : '#4a2c16') : '#e2c998'; x.fill(); x.lineWidth = 1.2; x.stroke(); }
    x.restore();
  }
  x.font = `700 ${R * 0.3}px Cinzel, Palatino, Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  dirs.forEach((d, i) => { const a = i * Math.PI / 2 - Math.PI / 2; x.fillStyle = i ? '#3a2210' : '#9c3512'; x.fillText(d, Math.cos(a) * R * 1.2, Math.sin(a) * R * 1.2 + 1); });
  x.restore();
}

function cartouche(k, cx, cy, title, sub) {
  const { x } = k; x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 31px Cinzel, Palatino, Georgia, serif';
  const w = Math.max(230, x.measureText(title).width + 74), h = 74;
  x.translate(cx, cy);
  for (const s of [-1, 1]) { k.body([[s * (w / 2 - 22), 10], [s * (w / 2 + 34), 14], [s * (w / 2 + 18), 34], [s * (w / 2 + 34), 54], [s * (w / 2 - 22), 50]], 0.3, 1.8); k.fill([[s * (w / 2 - 22), h / 2], [s * (w / 2), h / 2], [s * (w / 2 - 22), 50]], 0.7); }
  const p = [...curve((t) => [-w / 2 + w * t, -h / 2 - Math.sin(t * Math.PI) * 8], 20), ...curve((t) => [w / 2 - w * t, h / 2 - Math.sin(t * Math.PI) * 8], 20)];
  k.fill(p, 1, true); k.x.fillStyle = 'rgba(232,208,160,.9)'; x.fill(); k.line([...p, p[0]], 2.2, 0.9);
  x.fillStyle = '#3a1c0a'; x.fillText(title, 0, -13); x.font = 'italic 19px "Palatino Linotype", Palatino, Georgia, serif'; x.fillStyle = '#6d3c1a'; x.fillText(sub, 0, 16);
  x.restore();
}

function border(x) {
  x.save(); x.strokeStyle = `rgba(${INKC},.85)`; x.lineWidth = 2.4; x.strokeRect(9, 9, MW - 18, MH - 18); x.lineWidth = 1; x.strokeRect(22, 22, MW - 44, MH - 44);
  const seg = 50; x.fillStyle = `rgba(${INKC},.72)`;
  for (let i = 0; i * seg < MW - 44; i++) if (i % 2) for (const y of [11, MH - 21]) x.fillRect(22 + i * seg, y, Math.min(seg, MW - 22 - 22 - i * seg), 10);
  for (let i = 0; i * seg < MH - 44; i++) if (i % 2) for (const a of [11, MW - 21]) x.fillRect(a, 22 + i * seg, 10, Math.min(seg, MH - 22 - 22 - i * seg));
  for (const [a, b] of [[16, 16], [MW - 16, 16], [16, MH - 16], [MW - 16, MH - 16]]) { x.save(); x.translate(a, b); x.rotate(Math.PI / 4); x.fillStyle = '#d8ba84'; x.fillRect(-11, -11, 22, 22); x.lineWidth = 2; x.strokeRect(-11, -11, 22, 22); x.fillStyle = '#8c3510'; x.fillRect(-5, -5, 10, 10); x.restore(); }
  x.restore();
}

/** Zeichnet die ganze Karte in `cv`. places: alle Orte der Region, show(p): ist der Ort bekannt? */
export function drawRegionMap(cv, reg, places, show, { title, sub, dirs }) {
  cv.width = MW * K; cv.height = MH * K;
  const x = cv.getContext('2d'); x.scale(K, K);
  // Gelände, an den Rändern und über Unbekanntem auslaufend
  x.drawImage(terrain(reg, places), 0, 0, MW, MH);
  x.globalCompositeOperation = 'destination-out';
  for (const p of places) if (!show(p)) { const [a, b] = at(p); for (const [ox, oy, r] of [[0, -20, 150], [-70, 10, 100], [70, 0, 104]]) wash(x, a + ox, b + oy, r, r * 0.74, '0,0,0', 1); }
  x.globalCompositeOperation = 'source-over';
  const k = new Ink(x, 99);
  for (const w of roads(reg, places)) if (show(w.a) && show(w.b)) drawRoad(k, w);
  for (const p of [...places].sort((a, b) => a.map[1] - b.map[1])) {
    if (!show(p)) continue;
    const [a, b] = at(p); x.save(); x.translate(a, b); wash(x, 0, -16, 104, 64, PAPER, 0.85); (SITES[p.area] || SITES[p.kind] || SITES.fields)(k); x.restore();
  }
  border(x); cartouche(k, 214, 900, title, sub); rose(x, 1374, 884, 64, dirs);
  cv.getContext('2d').setTransform(1, 0, 0, 1, 0, 0);
}
