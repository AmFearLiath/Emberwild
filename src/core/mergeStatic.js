// Fasst die festen Teile eines Gebäudemodells je Material zu einem Mesh zusammen. Die Blender-Modelle bestehen aus bis zu
// 430 Einzelteilen mit 5–12 Materialien, und jedes Teil kostet einen Zeichenaufruf je Bild und je Schattenwurf.
// Teile, die der Code bewegt, schaltet oder sucht, bleiben eigene Knoten: Sie müssen in DYNAMIC_NODES stehen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Knoten, die per Name gesucht und bewegt/geschaltet werden. Neues Modell mit beweglichem Teil: hier eintragen. */
export const DYNAMIC_NODES = new Set([
  'WindmillSails', 'SawmillBlade', 'FieldWaystoneCrystal', 'VeilCoreCrystal', 'VeilRingOuter', 'VeilRingInner',
  'ForgeRuneCrystal', 'ForgeGrindWheel', 'GreenhouseCrystal', 'MonumentCrystal', 'MonumentRingOuter', 'MonumentRingInner',
  'CathedralClockHourHand', 'CathedralClockMinuteHand', 'ResonanceBell', 'CrystalCore', 'SwingingBell', 'GrindWheel',
  'LanternCage', 'Lantern_Core', 'WaterCrystal', 'DummyPivot', 'Head', 'Torso', 'VaneSpinner', 'RiftCore', 'RiftRingInner',
  'RiftRingOuter', 'StationCrystal', 'StationRingOuter', 'StationRingInner', 'NodeCrystal', 'NodeRing', 'PortalVortex',
]);

const single = (o) => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.geometry.morphAttributes.position;
const mergeable = (o) => single(o) && Object.values(o.geometry.attributes).every((a) => a.array instanceof Float32Array && !a.isInterleavedBufferAttribute);

/** Nur die Angaben, die das Material wirklich liest; die Modellkästen liefern teils unbenutzte Farben, Knochen und UV-Sätze mit. */
function needed(mesh) {
  const a = mesh.geometry.attributes, m = mesh.material;
  return ['position', 'normal', a.uv && 'uv', a.uv1 && MAPS.some((k) => m[k]?.channel === 1) && 'uv1', a.color && m.vertexColors && `color${a.color.itemSize}`].filter(Boolean);
}

function reduced(src, names) {
  const g = new THREE.BufferGeometry();
  for (const n of names) {
    const key = n.replace(/^color\d$/, 'color'), a = src.attributes[key], out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);   // rechnet Ganzzahlen um
    g.setAttribute(key, new THREE.BufferAttribute(out, a.itemSize));
  }
  if (src.index) g.setIndex([...src.index.array]);
  return g;
}

/** Geometrie samt Knotenmatrix; gespiegelte Teile bekommen die umgekehrte Wickelrichtung, sonst stimmt ihr Licht nicht. */
function baked(mesh, inv, names = null) {
  const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
  const g = (names ? reduced(mesh.geometry, names) : mesh.geometry.clone()).applyMatrix4(m);
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  if (m.determinant() < 0) {
    const a = g.index.array;
    for (let i = 0; i + 2 < a.length; i += 3) { const t = a[i]; a[i] = a[i + 2]; a[i + 2] = t; }
  }
  return g;
}

/**
 * Die festen Teile unter `root` zusammenfassen (verändert `root`). Bewegliche Knoten bleiben mit Name, Lage und Elternkette
 * erhalten; ihre eigenen festen Unterteile werden innerhalb des Knotens zusammengefasst.
 * sameLook: auch gleich aussehende Materialien verschiedener Modelldateien zusammenlegen.
 * keepSources: Die Einzelteile sind geklont und teilen ihre Geometrie mit anderen; sie bleibt dann bestehen.
 * @returns {{before: number, after: number}} Anzahl der Meshes
 */
export function mergeStatic(root, { keepSources = false, sameLook = false } = {}) {
  const count = () => { let n = 0; root.traverse((o) => { if (o.isMesh) n++; }); return n; };
  const before = count();
  root.updateMatrixWorld(true);
  const pivots = [root];
  root.traverse((o) => { if (o !== root && DYNAMIC_NODES.has(o.name)) pivots.push(o); });
  for (const pivot of pivots) mergeUnder(pivot, keepSources, sameLook);
  return { before, after: count() };
}

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];
const plainCompile = THREE.Material.prototype.onBeforeCompile;
/** Aussehen eines Materials als Text: Jede Modelldatei bringt ihre eigene Kopie von „MI_WoodTrim“ mit. */
function look(m) {
  if (!m.isMeshStandardMaterial || m.onBeforeCompile !== plainCompile) return m.uuid;
  const tex = (t) => (t ? (t.name ? `${t.name}/${t.wrapS}/${t.wrapT}/${t.channel}/${t.repeat.x}/${t.repeat.y}` : t.uuid) : '-');
  return [m.type, m.name, m.color.getHex(), m.emissive.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.side, m.transparent, m.opacity,
    m.alphaTest, m.vertexColors, m.flatShading, m.depthWrite, m.envMapIntensity, m.normalScale.x, m.normalScale.y, ...MAPS.map((k) => tex(m[k]))].join('|');
}

function mergeUnder(pivot, keepSources, sameLook) {
  // Einzelner Wurzelknoten: darin zusammenfassen, denn Aufrufer klonen ihn teils direkt (cloneNode)
  if (pivot.isScene || pivot.type === 'Group') {
    if (pivot.children.length === 1 && !DYNAMIC_NODES.has(pivot.children[0].name) && !pivot.children[0].isMesh) pivot = pivot.children[0];
  }
  const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
  const groups = new Map();
  const walk = (o) => {
    for (const c of o.children) {
      if (DYNAMIC_NODES.has(c.name)) continue;
      if (sameLook ? single(c) && c.geometry.attributes.normal : mergeable(c)) {
        const key = sameLook ? `${look(c.material)}|${needed(c)}` : `${c.material.uuid}|${Object.keys(c.geometry.attributes).sort().join()}`;
        (groups.get(key) || groups.set(key, []).get(key)).push(c);
      }
      walk(c);
    }
  };
  walk(pivot);
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map((m) => baked(m, inv, sameLook ? needed(m) : null)));
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, list[0].material);
    mesh.name = `${list[0].material.name || 'teil'}_fest`;
    mesh.castShadow = list.some((m) => m.castShadow);
    mesh.receiveShadow = list.some((m) => m.receiveShadow);
    for (const m of list) {
      const parent = m.parent;
      if (m.children.length) {            // trägt weitere Knoten: als leere Gruppe erhalten
        const g = new THREE.Group();
        g.name = m.name; g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale);
        g.add(...m.children.slice());
        parent.add(g);
        g.updateMatrixWorld(true);
      }
      parent.remove(m);
      if (!keepSources) m.geometry.dispose();   // geteilte Geometrien gehören dem Modellkasten
    }
    pivot.add(mesh);
  }
}
