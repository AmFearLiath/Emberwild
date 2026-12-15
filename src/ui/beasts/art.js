// Gezeichnete Rahmen des Bestiariums: geschnitztes Eichenholz mit Bronzeeinlage, Geweihen in den Ecken und Glutsteinen.
// Dieselbe Werkstatt wie die Schmiederahmen (ui/inventory/art.js), einmal auf 2D-Leinwand gemalt und als CSS-Variable abgelegt.
import { canvas, lin, rad, rng, rivet, gem } from '../inventory/art.js';

const TAU = Math.PI * 2;

/** Verjüngter Strich entlang einer Kurve: Grundform von Geweihstangen und Enden. */
function horn(x, pts, w0, w1, fill, edge) {
  const at = (t) => { const [a, b, c, d] = pts, u = 1 - t; return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
  const L = [], R = [], n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = at(t), q = at(Math.min(1, t + 0.02)), o = at(Math.max(0, t - 0.02)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
    L.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]); R.unshift([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
  }
  x.beginPath(); for (const p of [...L, ...R]) x.lineTo(p[0], p[1]); x.closePath();
  x.fillStyle = fill; x.fill(); x.strokeStyle = edge; x.lineWidth = 1; x.stroke();
  return at;
}

const bone = (x, x0, y0, x1, y1) => lin(x, x0, y0, x1, y1, [[0, '#7d5426'], [0.45, '#d9a864'], [0.75, '#f3d9a4'], [1, '#b98646']]);

/** Neunteiliger Holzrahmen (2×): Leinwand 336², Schnitt 104, gezeigt mit 52 px. */
function frame() {
  const S = 336, B = 104, [c, x] = canvas(S, S), r = rng(41);
  const ring = (a, b, ra, rb) => { x.beginPath(); x.roundRect(a, a, S - a * 2, S - a * 2, ra); x.roundRect(b, b, S - b * 2, S - b * 2, rb); };
  // Holz: vier auf Gehrung gesägte Leisten, Maserung läuft längs und ist dadurch fugenlos wiederholbar
  for (let side = 0; side < 4; side++) {
    x.save(); x.translate(S / 2, S / 2); x.rotate((side * Math.PI) / 2); x.translate(-S / 2, -S / 2);
    x.beginPath(); x.moveTo(6, 6); x.lineTo(S - 6, 6); x.lineTo(S - 38, 38); x.lineTo(38, 38); x.closePath(); x.clip();
    x.fillStyle = lin(x, 0, 6, 0, 38, [[0, '#6a4524'], [0.35, '#4a2d16'], [0.75, '#34200f'], [1, '#1c1008']]); x.fillRect(0, 0, S, 40);
    for (let i = 0; i < 46; i++) { const y = 6 + r() * 32; x.fillStyle = r() > 0.45 ? `rgba(12,5,1,${0.1 + r() * 0.3})` : `rgba(255,196,128,${0.04 + r() * 0.1})`; x.fillRect(0, y, S, 0.6 + r() * 1.3); }
    // Kerbschnitt in der Mitte: Raute mit zwei Blättern
    const m = S / 2;
    for (const [dy, col, w] of [[1.2, 'rgba(255,205,140,.32)', 1.6], [0, 'rgba(10,4,1,.85)', 2.2]]) {
      x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round';
      x.beginPath(); x.moveTo(m - 9, 22 + dy); x.lineTo(m, 14 + dy); x.lineTo(m + 9, 22 + dy); x.lineTo(m, 30 + dy); x.closePath(); x.stroke();
      for (const s of [-1, 1]) {
        x.beginPath(); x.moveTo(m + s * 14, 22 + dy); x.quadraticCurveTo(m + s * 28, 11 + dy, m + s * 44, 22 + dy); x.quadraticCurveTo(m + s * 28, 33 + dy, m + s * 14, 22 + dy); x.stroke();
        x.beginPath(); x.moveTo(m + s * 18, 22 + dy); x.lineTo(m + s * 60, 22 + dy); x.stroke();
      }
    }
    x.restore();
  }
  // Kanten: Eisen außen, Bronzeeinlage mit Glutschein innen, Schatten nach innen
  x.strokeStyle = 'rgba(0,0,0,.95)'; x.lineWidth = 4; x.beginPath(); x.roundRect(5, 5, S - 10, S - 10, 6); x.stroke();
  x.strokeStyle = 'rgba(255,222,176,.3)'; x.lineWidth = 1.4; x.beginPath(); x.roundRect(8.5, 8.5, S - 17, S - 17, 4); x.stroke();
  x.save(); x.shadowColor = 'rgba(255,128,44,.65)'; x.shadowBlur = 8; x.strokeStyle = lin(x, 0, 0, S, S, [[0, '#f0c07c'], [0.5, '#a8713a'], [1, '#dca462']]); x.lineWidth = 3; x.beginPath(); x.roundRect(39, 39, S - 78, S - 78, 3); x.stroke(); x.restore();
  x.save(); ring(41, 66, 3, 3); x.clip('evenodd'); for (let i = 0; i < 5; i++) { x.strokeStyle = `rgba(0,0,0,${0.55 - i * 0.1})`; x.lineWidth = 4; x.beginPath(); x.roundRect(42.500 + i * 4, 42.500 + i * 4, S - 85 - i * 8, S - 85 - i * 8, 3); x.stroke(); } x.restore();
  // Ecken: Bronzeplatte, aus der zwei Stangen wachsen, dazu ein gefasster Glutstein
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    x.save(); x.translate(sx > 0 ? 0 : S, sy > 0 ? 0 : S); x.scale(sx, sy);
    x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 5;
    for (const flip of [false, true]) {
      x.save(); if (flip) { x.rotate(Math.PI / 2); x.scale(1, -1); }
      const f = bone(x, 30, 10, 100, 40), e = 'rgba(46,24,8,.9)', at = horn(x, [[34, 30], [56, 46], [76, 20], [101, 27]], 8.5, 1.6, f, e);
      for (const [t, dx, dy, w] of [[0.24, 13, 22, 5], [0.48, 13, 17, 4.2], [0.72, 9, 11, 3.2]]) { const [px, py] = at(t); horn(x, [[px, py], [px + dx * 0.1, py + dy * 0.5], [px + dx * 0.5, py + dy * 0.9], [px + dx, py + dy]], w, 1, f, e); }
      x.restore();
    }
    x.shadowBlur = 8;
    x.fillStyle = rad(x, 24, 22, 2, 30, [[0, '#f2cf92'], [0.4, '#9a672f'], [1, '#2c1809']]);
    x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + Math.PI / 8, q = i % 2 ? 22 : 26; x.lineTo(29 + Math.cos(a) * q, 29 + Math.sin(a) * q); } x.closePath(); x.fill();
    x.shadowBlur = 0; x.strokeStyle = '#1b0d04'; x.lineWidth = 1.5; x.stroke();
    x.fillStyle = '#160b05'; x.beginPath(); x.arc(29, 29, 14.5, 0, TAU); x.fill(); x.strokeStyle = '#e6b673'; x.lineWidth = 1.6; x.stroke();
    x.restore();
    gem(x, sx > 0 ? 29 : S - 29, sy > 0 ? 29 : S - 29, 11.5);
  }
  return c.toDataURL();
}

/** Bronzeleiste mit ausgeklinkten Ecken für Karten, Knöpfe und Mulden: Leinwand 96², Schnitt 30, gezeigt mit 15 px. */
function plate(hot) {
  const S = 96, [c, x] = canvas(S, S), n = 13;
  const path = (i) => { const a = i, b = S - i, k = n; x.beginPath(); x.moveTo(a + k, a); x.lineTo(b - k, a); x.quadraticCurveTo(b - k, a + k, b, a + k); x.lineTo(b, b - k); x.quadraticCurveTo(b - k, b - k, b - k, b); x.lineTo(a + k, b); x.quadraticCurveTo(a + k, b - k, a, b - k); x.lineTo(a, a + k); x.quadraticCurveTo(a + k, a + k, a + k, a); x.closePath(); };
  x.strokeStyle = 'rgba(0,0,0,.85)'; x.lineWidth = 5; path(3); x.stroke();
  x.save(); if (hot) { x.shadowColor = 'rgba(255,150,60,.9)'; x.shadowBlur = 7; }
  x.strokeStyle = hot ? lin(x, 0, 0, 0, S, [[0, '#ffe4b0'], [0.5, '#f0a95a'], [1, '#c9742c']]) : lin(x, 0, 0, 0, S, [[0, '#b98a52'], [0.5, '#6e4b29'], [1, '#8d6436']]); x.lineWidth = hot ? 3 : 2.2; path(4); x.stroke(); x.restore();
  x.strokeStyle = hot ? 'rgba(255,214,150,.4)' : 'rgba(214,166,104,.2)'; x.lineWidth = 1.2; path(9); x.stroke();
  if (hot) for (const [px, py] of [[7, 7], [S - 7, 7], [7, S - 7], [S - 7, S - 7]]) rivet(x, px, py, 2.6);
  return c.toDataURL();
}

/** Wappen: Geweih über einem Glutstein. Krönt die Tafeln und liegt als Prägung auf dem Leder. */
function crest(flat) {
  const W = 420, H = 190, [c, x] = canvas(W, H), m = W / 2;
  if (!flat) { x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 9; x.shadowOffsetY = 3; }
  for (const s of [-1, 1]) {
    x.save(); x.translate(m, 0); x.scale(s, 1);
    const f = flat ? '#d7a568' : bone(x, 10, 170, 190, 20), e = flat ? 'transparent' : 'rgba(42,22,8,.95)';
    const at = horn(x, [[8, 148], [70, 160], [150, 120], [128, 18]], 17, 3, f, e);
    for (const [t, dx, dy, w] of [[0.16, 2, -50, 9], [0.36, 10, -64, 9], [0.56, -14, -62, 8], [0.7, 46, -34, 8], [0.84, -24, -34, 6]]) { const [px, py] = at(t); horn(x, [[px, py], [px + dx * 0.9 + 6, py + dy * 0.25], [px + dx * 1.1, py + dy * 0.7], [px + dx, py + dy]], w, 1.4, f, e); }
    horn(x, [[26, 154], [80, 176], [130, 168], [200, 156]], 7, 1.2, f, e);
    x.restore();
  }
  if (flat) { x.fillStyle = '#d7a568'; x.beginPath(); x.moveTo(m, 116); x.lineTo(m + 22, 146); x.lineTo(m, 186); x.lineTo(m - 22, 146); x.closePath(); x.fill(); return c.toDataURL(); }
  x.fillStyle = rad(x, m - 8, 138, 2, 40, [[0, '#f7d79c'], [0.45, '#a06c33'], [1, '#2a1708']]);
  x.beginPath(); x.moveTo(m, 106); x.lineTo(m + 30, 146); x.lineTo(m, 188); x.lineTo(m - 30, 146); x.closePath(); x.fill();
  x.shadowBlur = 0; x.shadowOffsetY = 0; x.strokeStyle = '#1b0d04'; x.lineWidth = 2; x.stroke();
  x.fillStyle = '#150a04'; x.beginPath(); x.moveTo(m, 117); x.lineTo(m + 21, 146); x.lineTo(m, 177); x.lineTo(m - 21, 146); x.closePath(); x.fill();
  gem(x, m, 147, 22);
  return c.toDataURL();
}

export function setBeastArt() {
  const R = document.documentElement.style;
  if (R.getPropertyValue('--bt-frame')) return;
  const put = (k, u) => R.setProperty(k, `url(${u})`);
  put('--bt-frame', frame()); put('--bt-plate', plate(false)); put('--bt-plate-hot', plate(true)); put('--bt-crest', crest(false)); put('--bt-mark', crest(true));
}
