// Bühnenbild der Werkstatt: die Zeichentafel mit Metermaß, eine Wiese als Gegenprobe und der Raum dahinter.
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const _cache = new Map();

/** Draufsicht des Bauplatzes mit Halbmesser `r`; 1 m Raster, jede zweite Linie kräftig (so groß ist ein Wandstück). */
export function groundTexture(r, kind = 'plan') {
  const S = 2048, key = `${kind}|${r}`;
  let c = _cache.get(key);
  if (!c) {
    let x;
    [c, x] = canvas(S, S);
    const M = S / (2 * r), C = S / 2, rnd = rng(11);
    const grass = kind === 'wiese';
    x.fillStyle = grass ? '#5d7440' : '#d8bf92';
    x.fillRect(0, 0, S, S);
    // Flecken und Fasern
    for (let i = 0; i < 260; i++) {
      const px = rnd() * S, py = rnd() * S, rad = 60 + rnd() * 240;
      const g = x.createRadialGradient(px, py, 0, px, py, rad);
      const a = 0.03 + rnd() * 0.06;
      g.addColorStop(0, grass ? (rnd() > 0.5 ? `rgba(120,140,60,${a})` : `rgba(40,60,24,${a})`) : rnd() > 0.5 ? `rgba(255,240,205,${a})` : `rgba(120,78,34,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    x.lineWidth = grass ? 2 : 1;
    for (let i = 0; i < (grass ? 26000 : 5200); i++) {
      const px = rnd() * S, py = rnd() * S, l = grass ? 5 + rnd() * 9 : 6 + rnd() * 26, d = rnd() * Math.PI;
      x.strokeStyle = grass ? (rnd() > 0.5 ? 'rgba(150,168,84,.22)' : 'rgba(34,50,20,.24)') : rnd() > 0.5 ? 'rgba(255,244,214,.1)' : 'rgba(96,60,24,.08)';
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(d) * l, py + Math.sin(d) * l * (grass ? 1 : 0.4)); x.stroke();
    }
    const ink = (a) => (grass ? `rgba(30,24,10,${a * 0.55})` : `rgba(86,46,16,${a})`);
    const line = (w, a) => { x.lineWidth = w; x.strokeStyle = ink(a); x.beginPath(); };
    for (let m = -Math.floor(r); m <= Math.floor(r); m++) {
      const at = C + m * M, strong = m % 2 === 0;
      line(m === 0 ? 4 : strong ? 2.4 : 1.2, m === 0 ? 0.6 : strong ? 0.34 : 0.2);
      x.moveTo(at, 0); x.lineTo(at, S); x.moveTo(0, at); x.lineTo(S, at); x.stroke();
    }
    if (!grass) {
      // Maßkreis mit Teilstrichen und Windrose am Rand
      const R = C - 0.5 * M;
      line(5, 0.5); x.arc(C, C, R, 0, Math.PI * 2); x.stroke();
      line(1.6, 0.5); x.arc(C, C, R - 0.16 * M, 0, Math.PI * 2); x.stroke();
      for (let i = 0; i < 360; i += 5) {
        const a = i * Math.PI / 180, l = i % 45 === 0 ? 0.42 : i % 15 === 0 ? 0.3 : 0.16;
        line(i % 45 === 0 ? 4 : 1.8, 0.5);
        x.moveTo(C + Math.cos(a) * R, C + Math.sin(a) * R); x.lineTo(C + Math.cos(a) * (R - l * M), C + Math.sin(a) * (R - l * M)); x.stroke();
      }
      x.font = `600 ${Math.round(Math.max(30, 0.62 * M))}px Cinzel, Georgia, serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink(0.72);
      const t = R - 0.85 * M;
      for (const [s, a] of [['S', Math.PI / 2], ['N', -Math.PI / 2], ['O', 0], ['W', Math.PI]]) x.fillText(s, C + Math.cos(a) * t, C + Math.sin(a) * t);
    }
    // zum Rand hin nachdunkeln
    const v = x.createRadialGradient(C, C, C * 0.55, C, C, C);
    v.addColorStop(0, 'rgba(40,20,6,0)'); v.addColorStop(1, grass ? 'rgba(14,20,6,.45)' : 'rgba(64,32,10,.42)');
    x.fillStyle = v; x.fillRect(0, 0, S, S);
    if (_cache.size > 3) _cache.delete(_cache.keys().next().value);
    _cache.set(key, c);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Hintergrund: dunkle Werkstatt mit Lichtschein, abends kühler. */
export function skyTexture(evening) {
  const [c, x] = canvas(512, 288);
  x.fillStyle = evening ? '#141019' : '#1c140e';
  x.fillRect(0, 0, 512, 288);
  const g = x.createRadialGradient(256, 130, 10, 256, 150, 330);
  for (const [t, col] of evening ? [[0, '#51405c'], [0.45, '#2c2233'], [1, '#120d16']] : [[0, '#8d7150'], [0.4, '#54402b'], [1, '#1a120b']]) g.addColorStop(t, col);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 288);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
