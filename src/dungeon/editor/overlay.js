// Alles, was der Editor über die Szene zeichnet: Raster, Vorschauflächen, Rahmen, Signalbögen und die Symbole über den Dingen.
import * as THREE from 'three';
import { CELL, key, cellAt, edgeInfo, heightAt } from '../doc.js';
import { THINGS } from '../things.js';
import { svgIcon } from './icons.js';

const C = new THREE.Color();

/** Linien und Flächen, die jedes Bild neu gezeichnet werden. */
export class Draw {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'editor-hilfen'; this.layers = [];
    for (const [type, opt] of [['l', {}], ['l', { top: true }], ['t', {}], ['t', { top: true }]]) {
      const g = new THREE.BufferGeometry(), cap = type === 'l' ? 12000 : 9000, pos = new Float32Array(cap * 3), col = new Float32Array(cap * 4);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
      const o = { vertexColors: true, transparent: true, depthWrite: false, depthTest: !opt.top, fog: false, toneMapped: false }, m = type === 'l' ? new THREE.LineBasicMaterial(o) : new THREE.MeshBasicMaterial({ ...o, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = type === 'l' ? new THREE.LineSegments(g, m) : new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = opt.top ? 22 : 20; mesh.castShadow = mesh.receiveShadow = false; this.group.add(mesh); this.layers.push({ mesh, pos, col, n: 0, cap });
    }
  }
  begin() { for (const l of this.layers) l.n = 0; }
  end() { for (const l of this.layers) { const g = l.mesh.geometry; g.setDrawRange(0, l.n); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; l.mesh.visible = l.n > 0; } }
  _v(l, x, y, z, a) { if (l.n >= l.cap) return; const p = l.n * 3, c = l.n * 4; l.pos[p] = x; l.pos[p + 1] = y; l.pos[p + 2] = z; l.col[c] = C.r; l.col[c + 1] = C.g; l.col[c + 2] = C.b; l.col[c + 3] = a; l.n++; }
  line(a, b, color, alpha = 1, top = false, alpha2 = alpha) { C.set(color); const l = this.layers[top ? 1 : 0]; this._v(l, ...a, alpha); this._v(l, ...b, alpha2); }
  quad(a, b, c, d, color, alpha = 0.3, top = false) { alpha *= 0.4; C.set(color); const l = this.layers[top ? 3 : 2]; for (const p of [a, b, c, a, c, d]) this._v(l, ...p, alpha); }
  loop(pts, color, alpha = 1, top = false) { for (let n = 0; n < pts.length; n++) this.line(pts[n], pts[(n + 1) % pts.length], color, alpha, top); }
  ring(x, y, z, r, color, alpha = 1, top = false, n = 40) { const p = []; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; p.push([x + Math.sin(a) * r, y, z + Math.cos(a) * r]); } this.loop(p, color, alpha, top); }
  box(x0, y0, z0, x1, y1, z1, color, alpha = 1, top = false) {
    const L = (y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; this.loop(L(y0), color, alpha, top); this.loop(L(y1), color, alpha, top); for (let n = 0; n < 4; n++) this.line(L(y0)[n], L(y1)[n], color, alpha, top);
  }
  /** Ein Feld auf Höhe y einfärben. */
  cell(i, j, y, color, alpha = 0.3, rim = 0.9, top = false) { const x = i * CELL, z = j * CELL, e = 0.04, p = [[x + e, y, z + CELL - e], [x + CELL - e, y, z + CELL - e], [x + CELL - e, y, z + e], [x + e, y, z + e]]; this.quad(...p, color, alpha, top); if (rim) this.loop(p, color, rim, top); }
  /** Eine Kante als stehende Fläche. */
  edge(k, y0, y1, color, alpha = 0.3, top = false) { const n = edgeInfo(k), w = CELL / 2, a = n.h ? [n.x - w, n.z] : [n.x, n.z - w], b = n.h ? [n.x + w, n.z] : [n.x, n.z + w], q = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]]; this.quad(...q, color, alpha, top); this.loop(q, color, 0.95, top); }
  /** Bogen zwischen zwei Orten (Signalweg) mit wandernden Punkten. */
  arc(a, b, color, t = 0) {
    const n = 26, d = Math.hypot(b[0] - a[0], b[2] - a[2]), h = 0.6 + d * 0.16; let p = null;
    for (let k = 0; k <= n; k++) { const u = k / n, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + Math.sin(u * Math.PI) * h, a[2] + (b[2] - a[2]) * u]; if (p) { const w = ((u * 3 - t * 0.7) % 1 + 1) % 1; this.line(p, q, color, 0.35 + 0.65 * (w > 0.7 ? 1 : 0), true); } p = q; }
  }
  /** Raster rund um einen Ort; Linien folgen den Feldhöhen. */
  grid(f, x, z, plane, R = 7, color = '#9fb4c8') {
    const ci = cellAt(x), cj = cellAt(z);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      const c = f.cells.get(key(i, j)), d = Math.hypot(i - ci, j - cj) / R; if (d > 1) continue; const a = (1 - d) * (c ? 0.3 : 0.2), y = (c ? (c.r >= 0 ? null : c.h) : plane); if (y == null) continue;
      this.line([i * CELL, y + 0.025, j * CELL], [(i + 1) * CELL, y + 0.025, j * CELL], color, a); this.line([i * CELL, y + 0.025, j * CELL], [i * CELL, y + 0.025, (j + 1) * CELL], color, a);
    }
  }
  dispose() { for (const l of this.layers) { l.mesh.geometry.dispose(); l.mesh.material.dispose(); } this.group.removeFromParent(); }
}

// ------------------------------------------------------------------------------------------------ Symbole
const tex = new Map();
function iconTexture(id, color) {
  const k = id + color; if (tex.has(k)) return tex.get(k); const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; G_share(t);
  x.beginPath(); x.arc(48, 48, 41, 0, 7); x.fillStyle = 'rgba(12,12,16,.86)'; x.fill(); x.lineWidth = 5; x.strokeStyle = color; x.stroke(); t.needsUpdate = true;
  const im = new Image(); im.onload = () => { x.drawImage(im, 22, 22, 52, 52); t.needsUpdate = true; }; im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svgIcon(id, color, 52)); tex.set(k, t); return t;
}
const G_share = (t) => { t.userData.shared = true; };
/** Symbol über einem Ding, immer zur Kamera. */
export function badge(type) {
  const D = THINGS[type], m = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(D.icon, D.color), transparent: true, depthWrite: false, fog: false, toneMapped: false, sizeAttenuation: true })); m.scale.setScalar(0.5); m.renderOrder = 21; return m;
}
export const groundAt = heightAt;
