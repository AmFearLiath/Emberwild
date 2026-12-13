// Flammen und Licht für Laternen, Kerzen, Fackeln und Feuerstellen in eigenen Häusern.
// Die Modelle bringen nur den leeren Halter mit; Flamme und Lichtquelle kommen von hier, für Studio und Spiel gleich.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const circle = (n, r, y, size) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r, size]);

// flames: [x, y, z, Größe] je Flamme · light: [x, y, z, Stärke, Reichweite] · rank: was zuerst ein Licht bekommt
const LAMPS = {
  part_custom_resonance_lantern: { flames: [], light: [0.6, 2.2, 0, 9, 10], rank: 4 },
  part_prop_campfire: { flames: [[0, 0.42, 0, 0.3], [0.24, 0.34, 0.1, 0.2], [-0.2, 0.34, 0.16, 0.22], [0.02, 0.34, -0.24, 0.2]], light: [0, 1, 0, 12, 10], rank: 3.5 },
  part_prop_wall_lantern: { flames: [[0, 0.33, 0.82, 0.085]], light: [0, 0.3, 1.1, 7, 8], rank: 3 },
  part_prop_torch_wall: { flames: [[0, 0.38, 0.26, 0.1]], light: [0, 0.5, 0.5, 7, 8], rank: 2.5 },
  part_prop_chandelier: { flames: circle(8, 0.576, -0.9, 0.036), light: [0, -1.1, 0, 8, 9], rank: 2 },
  part_prop_candle_stand: { flames: circle(8, 0.317, 1.34, 0.032), light: [0, 1.6, 0, 5, 6], rank: 1 },
  part_prop_candle_triple: { flames: [[0, 0.49, 0, 0.032], [0.167, 0.37, 0, 0.03], [-0.167, 0.37, 0, 0.03]], light: [0, 0.7, 0, 4, 5], rank: 0.5 },
  part_prop_candle: { flames: [[0, 0.19, 0, 0.032]], light: [0, 0.5, 0, 4, 5], rank: 0.4 },
};

let _mat = null;
const _geo = new Map();

function flameGeometry(id, flames) {
  if (!_geo.has(id)) {
    _geo.set(id, mergeGeometries(flames.map(([x, y, z, s]) => {
      const g = new THREE.SphereGeometry(1, 8, 6), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const k = 1 - p.getY(i) * 0.6; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }   // nach oben spitz
      g.scale(s * 0.62, s * 1.35, s * 0.62).translate(x, y, z);
      return g;
    })));
  }
  return _geo.get(id);
}

/** Setzt die Flammen auf ein aufgestelltes Bauteil; ohne Lampe passiert nichts. */
export function addFlames(node, assetId) {
  const lamp = LAMPS[assetId];
  if (!lamp?.flames.length) return;
  _mat ??= new THREE.MeshStandardMaterial({ name: 'Flamme', color: 0x40200a, emissive: 0xffa040, emissiveIntensity: 1.5, roughness: 1 });
  const m = new THREE.Mesh(flameGeometry(assetId, lamp.flames), _mat);
  m.castShadow = false;
  m.userData.flame = true;
  node.add(m);
}

/**
 * Wo in einem Haus Licht brennen soll: die wichtigsten Lampen zuerst und möglichst weit verteilt.
 * @returns {{x:number,y:number,z:number,color:number,intensity:number,distance:number,decay:number,flicker:number}[]}
 */
export function lampLights(components = [], { max = 8, spacing = 4.5 } = {}) {
  const lit = [];
  const all = components.filter((c) => LAMPS[c.assetId]).sort((a, b) => LAMPS[b.assetId].rank - LAMPS[a.assetId].rank);
  for (const c of all) {
    const [lx, ly, lz, intensity, distance] = LAMPS[c.assetId].light, s = c.scale?.y || 1, r = c.rotation?.y || 0, cos = Math.cos(r), sin = Math.sin(r);
    const at = { x: c.position.x + (lx * cos + lz * sin) * s, y: c.position.y + ly * s, z: c.position.z + (lz * cos - lx * sin) * s };
    if (lit.some((o) => Math.hypot(o.x - at.x, o.y - at.y, o.z - at.z) < spacing)) continue;
    const k = Math.min(1, 0.5 + s * 0.5);
    lit.push({ ...at, color: 0xffa04a, intensity: intensity * k, distance: distance * k, decay: 1.8, flicker: 0.06 });
    if (lit.length >= max) break;
  }
  return lit;
}
