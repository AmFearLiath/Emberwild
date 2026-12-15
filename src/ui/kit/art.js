// Arkanes UI-Kit, Bildteil: Runen, Wurzelgeflecht und Runenkreise als SVG-Zeichenketten (scharf in jeder Größe, mit
// CSS animierbar). Alles ist eigens für Emberwild entworfen und wird beim ersten Abruf erzeugt und zwischengespeichert.
//
//   runeSVG(i)                               eine Glyphe (i beliebig, wird umgebrochen) als <svg>
//   runePath(i)                              nur der Pfad (viewBox 0 0 12 18)
//   runeRingSVG({ n, seed })                 Kreis aus Runen für Medaillons (viewBox 0 0 100 100)
//   rootsSVG({ w, h, from, anchors, … })     Wurzelgeflecht, das von einer Kante wächst (Rinde, Glutadern, Runenknoten)
//
// Die Rinde ist statisch; Adern (.ewk-vein) und Knoten (.ewk-knot) tragen Klassen, über die kit.css sie atmen lässt.

const cache = new Map();
const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

/** Deterministischer Zufall (gleiches Bild bei jedem Laden). */
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ------------------------------------------------------------------------------------------------ Runen
// Glutrunen: Stäbe mit Haken, Rauten und Bögen auf einem 12 × 18 Raster.
const RUNES = [
  'M6 1V17M6 5L10 2M6 9.5L10 6.5',
  'M3 1V17M3 2L9 7.5L3 13',
  'M3 17V1L9 6L3 11M9 11V17',
  'M6 1L10.5 9L6 17L1.5 9Z',
  'M2 1V17M10 1V17M2 9H10',
  'M6 1V17M6 6A3 3 0 1 1 6 12',
  'M2 3.5L6 1L10 3.5M6 1V17M2 14.5L6 17L10 14.5',
  'M3 1V17M3 9L9 3M3 9L9 15',
  'M6 17V7M6 7L2 1M6 7L10 1',
  'M6 1V17M2 4.5H10M3 12.5L6 9.5L9 12.5',
  'M4 1V17M4 5C10.5 5 10.5 11.5 4 11.5',
  'M8 1V17M8 4L3 8L8 12',
  'M6 1V17M2 9L6 5L10 9L6 13Z',
  'M2.5 17L6 1L9.5 17M4 10H8',
  'M6 1V12M2 17L6 12L10 17M3 5H9',
  'M2 1L6 6L10 1M6 6V17M3 13H9',
];
export const RUNE_COUNT = RUNES.length;
export function runePath(i) { return RUNES[((i % RUNES.length) + RUNES.length) % RUNES.length]; }
export function runeSVG(i, cls = 'ewk-rune') {
  return `<svg class="${cls}" viewBox="0 0 12 18" aria-hidden="true"><path d="${runePath(i)}"/></svg>`;
}

/** Kreis aus n Runen (für Medaillons): ein gravierter Ring mit kleinen Glyphen; viewBox 0 0 100 100. */
export function runeRingSVG({ n = 12, seed = 3, r = 43, size = 7.5, cls = 'ewk-runering' } = {}) {
  return once(`ring:${n}:${seed}:${r}:${size}:${cls}`, () => {
    const R = rng(seed);
    let g = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 360;
      const k = Math.floor(R() * RUNES.length);
      const s = size / 18;
      g += `<g transform="rotate(${a.toFixed(1)} 50 50) translate(${(50 - 6 * s).toFixed(2)} ${(50 - r - 9 * s).toFixed(2)}) scale(${s.toFixed(3)})"><path d="${RUNES[k]}"/></g>`;
    }
    return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">`
      + `<circle cx="50" cy="50" r="${r + 7.5}" class="rr-line"/><circle cx="50" cy="50" r="${r - 7.5}" class="rr-line"/>`
      + `<g class="rr-glyphs">${g}</g></svg>`;
  });
}

// ------------------------------------------------------------------------------------------------ Wurzeln
const f1 = (v) => (Math.round(v * 10) / 10).toString();

/**
 * Wurzelgeflecht, das aus einer Kante wächst. Rinde = verjüngte Polygone; über den dicken Strängen eine glimmende Ader;
 * an Gabelungen Runenknoten.
 *   w, h       Zeichenfläche (viewBox) in Design-px
 *   from       'top' (hängt herab) | 'bottom' (wächst empor) – bestimmt die Hauptrichtung
 *   anchors    [{ x, y?, a?, len, w, depth }] Ansatzpunkte; a in Grad (0 = rechts, 90 = nach unten)
 *   seed       Zufallssaat
 *   knots      Anzahl Runenknoten (höchstens)
 *   tone       'ember' | 'arcane' | 'life' – Farbklasse der Adern
 */
export function rootsSVG({ w, h, from = 'top', anchors = [], seed = 7, knots = 4, tone = 'ember', cls = '' } = {}) {
  const key = `roots:${w}:${h}:${from}:${seed}:${knots}:${tone}:${cls}:${JSON.stringify(anchors)}`;
  return once(key, () => {
    const R = rng(seed);
    const bark = [], veins = [], forks = [];
    const down = from === 'top' ? 1 : -1;

    const grow = (x, y, ang, len, wid, depth, main) => {
      const n = Math.max(5, Math.round(len / 5));
      const step = len / n;
      const pts = [];
      let a = ang, px = x, py = y;
      for (let i = 0; i <= n; i++) {
        pts.push([px, py]);
        a += (R() - 0.5) * 0.55;
        a += (ang - a) * 0.18;                       // zurück zur Hauptrichtung
        px += Math.cos(a) * step; py += Math.sin(a) * step;
      }
      const L = [], Rt = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const p = pts[i], q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)];
        let tx = q[0] - o[0], ty = q[1] - o[1];
        const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const ww = (wid * Math.pow(1 - t, 0.85) + 0.25) * 0.5 * (1 + (R() - 0.5) * 0.18);
        L.push(`${f1(p[0] - ty * ww)} ${f1(p[1] + tx * ww)}`);
        Rt.push(`${f1(p[0] + ty * ww)} ${f1(p[1] - tx * ww)}`);
      }
      bark.push(`M${L.join('L')}L${Rt.reverse().join('L')}Z`);
      if (wid > 2.2) {
        const m = Math.max(2, Math.round(n * (main ? 0.82 : 0.6)));
        veins.push(`M${pts.slice(0, m).map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}`);
      }
      if (depth <= 0) return;
      const kids = 1 + (R() < 0.65 ? 1 : 0) + (main && R() < 0.4 ? 1 : 0);
      for (let k = 0; k < kids; k++) {
        const t = 0.22 + R() * 0.5;
        const i = Math.round(t * n);
        const p = pts[i];
        const side = R() < 0.5 ? -1 : 1;
        const na = ang + side * (0.45 + R() * 0.75);
        if (wid > 3 && forks.length < knots * 3) forks.push([p[0], p[1], wid]);
        grow(p[0], p[1], na, len * (0.38 + R() * 0.3), wid * (0.42 + R() * 0.2), depth - 1, false);
      }
    };

    for (const an of anchors) {
      const a = ((an.a ?? 90 * down) * Math.PI) / 180;
      grow(an.x, an.y ?? (from === 'top' ? 0 : h), a, an.len ?? h * 0.8, an.w ?? 6, an.depth ?? 2, true);
    }

    // Runenknoten: die dicksten Gabelungen
    forks.sort((a, b) => b[2] - a[2]);
    let k = '';
    forks.slice(0, knots).forEach(([x, y, wd], i) => {
      const s = Math.max(4.5, Math.min(8, wd * 1.15));
      const sc = s / 18;
      k += `<g class="ewk-knot" style="--kd:${(i * 0.73).toFixed(2)}s"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s * 0.62)}"/>`
        + `<path transform="translate(${f1(x - 6 * sc)} ${f1(y - 9 * sc)}) scale(${sc.toFixed(3)})" d="${runePath(Math.floor(R() * RUNES.length))}"/></g>`;
    });

    const id = `rb${seed}${from[0]}${w}`;
    return `<svg class="ewk-roots ${cls}" data-tone="${tone}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">`
      + `<defs><linearGradient id="${id}" x1="0" y1="${from === 'top' ? 0 : 1}" x2="0" y2="${from === 'top' ? 1 : 0}">`
      + `<stop offset="0" stop-color="#5b3f28"/><stop offset=".5" stop-color="#3a2717"/><stop offset="1" stop-color="#1e140c" stop-opacity=".85"/></linearGradient></defs>`
      + `<g class="ewk-bark" fill="url(#${id})">${bark.map((d) => `<path d="${d}"/>`).join('')}</g>`
      + `<g class="ewk-veins">${veins.map((d) => `<path d="${d}"/>`).join('')}</g>`
      + `<g class="ewk-knots">${k}</g></svg>`;
  });
}

// ------------------------------------------------------------------------------------------------ Symbole
/** Kleine Liniensymbole (viewBox 0 0 24 24) für Ereignisse und Kopfzeilen. */
export const GLYPH = {
  flag: 'M5 21V4M5 4c5-3 9 3 14 0v9c-5 3-9-3-14 0',
  skull: 'M5 11a7 7 0 0114 0v4l-3 1v4H8v-4l-3-1zM9 11.5v1.5M15 11.5v1.5M12 15v1.5',
  hourglass: 'M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9',
  sword: 'M14 4l6-1-1 6-9 9-3 1 1-3zM5 15l4 4M3 21l3-3',
  star: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zM12 6.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
};
export function glyphSVG(name, cls = 'ewk-glyph') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH[name] || GLYPH.star}"/></svg>`;
}
