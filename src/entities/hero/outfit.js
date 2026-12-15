// Outfit des Helden: Kleidung und Rüstung als eigene, mitverformte Teile auf dem Grundkörper (Brief Spielfigur).
//
// Die Teile entstehen in tools/hero/build_parts.py am selben Quaternius-Körper und tragen dessen 65 Knochen. Hier
// werden sie über die Knochennamen an das Skelett der Figur gebunden; die Bindungsmatrizen kommen vom Körper selbst
// (Blender richtet Knochen beim Import anders aus, die Punkte liegen aber exakt im Raum des Körpers).
//
// Körperzonen: Jeder Körperpunkt gehört zu einer Zone (nach seinem stärksten Knochen, Gliedmaßen halbiert). Teile
// nennen die Zonen, die sie ganz bedecken; diese Haut wird nicht gezeichnet, damit sie bei Bewegung nie durchsticht.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { PARTS, partFile, partLook } from '../../data/hero/parts.js';
import { createDyeMaterial, setDye } from './dye.js';

export const ZONES = ['head', 'neck', 'chest', 'belly', 'pelvis', 'upperarm', 'forearmA', 'forearmB', 'hand', 'thigh', 'calfA', 'calfB', 'foot', 'hair'];
const BIT = Object.fromEntries(ZONES.map((z, i) => [z, 1 << i]));
const BONE_ZONE = [
  [/^Head$/, 'head'], [/^neck/, 'neck'], [/^(spine_03|clavicle)/, 'chest'], [/^spine_0[12]/, 'belly'], [/^(pelvis|root)$/, 'pelvis'],
  [/^upperarm/, 'upperarm'], [/^lowerarm/, 'forearm'], [/^(hand|index|middle|ring|pinky|thumb)/, 'hand'],
  [/^thigh/, 'thigh'], [/^calf/, 'calf'], [/^(foot|ball)/, 'foot'],
];
const SPLIT = { forearm: ['lowerarm', 'hand', 'forearmA', 'forearmB'], calf: ['calf', 'foot', 'calfA', 'calfB'] };
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3();

/** Zonen-Attribut des Körpers (einmal je Geometrie) und ein Shader, der verdeckte Zonen nicht zeichnet. */
function prepareBody(mesh) {
  const geo = mesh.geometry;
  if (!geo.getAttribute('zone')) {
    const sk = mesh.skeleton, si = geo.getAttribute('skinIndex'), sw = geo.getAttribute('skinWeight'), pos = geo.getAttribute('position');
    const names = sk.bones.map((b) => b.name);
    const head = (name) => { const i = names.indexOf(name); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(_m.copy(sk.boneInverses[i]).invert()); };
    const ends = {};
    for (const [key, [bone, child]] of Object.entries(SPLIT)) for (const s of ['_l', '_r']) ends[key + s] = [head(bone + s), head(child + s)];
    const zone = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const name = names[best] || '';
      let z = 'belly';
      for (const [re, zz] of BONE_ZONE) if (re.test(name)) { z = zz; break; }
      if (SPLIT[z]) {
        const side = name.endsWith('_r') ? '_r' : '_l';
        const [a, b] = ends[z + side] || [];
        let t = 0.5;
        if (a && b) { _v.fromBufferAttribute(pos, i); _a.subVectors(b, a); t = _b.subVectors(_v, a).dot(_a) / _a.lengthSq(); }
        z = t < 0.5 ? SPLIT[z][2] : SPLIT[z][3];
      }
      zone[i] = BIT[z];
    }
    geo.setAttribute('zone', new THREE.BufferAttribute(zone, 1));
  }
  const uHide = { value: 0 };
  for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey?.bind(m);
    m.onBeforeCompile = (sh, r) => {
      prev?.call(m, sh, r);
      sh.uniforms.uHideZones = uHide;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float zone;\nuniform int uHideZones;\nvarying float vHidden;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHidden = (int(zone + 0.5) & uHideZones) != 0 ? 1.0 : 0.0;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHidden;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n\tif (vHidden > 0.5) discard;');
    };
    m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|zones';
    m.needsUpdate = true;
  }
  return uHide;
}

/** Ein Outfit auf einer Figur aus dem Charakter-Baukasten (loadCharacter mit look.hero). */
export class HeroOutfit {
  constructor(scene, sex) {
    this.scene = scene;
    this.sex = sex;
    this.body = null;
    scene.traverse((o) => { if (o.isSkinnedMesh && /superhero/i.test(o.material?.name || '') && (!this.body || o.geometry.attributes.position.count > this.body.geometry.attributes.position.count)) this.body = o; });
    this.hair = [];
    scene.traverse((o) => { if (o.isMesh && (o.userData.hair || /hair/i.test(o.name))) this.hair.push(o); });
    this.boneByName = {};
    scene.traverse((o) => { if (o.isBone) this.boneByName[o.name] = o; });
    this.inverses = {};
    this.body.skeleton.bones.forEach((b, i) => { this.inverses[b.name] = this.body.skeleton.boneInverses[i]; });
    this.uHide = prepareBody(this.body);
    this.worn = {};      // slot → { id, mesh, material }
    this._token = {};
    this.onMesh = null;  // (mesh, material) → void: neue Teile beim Modell anmelden (Rim, Blitz)
    this.onDrop = null;  // (material) → void
    this.hairHidden = false;   // ein altes, starres Helm-Modell verdeckt die Haare
  }

  /** Teil `id` (PARTS) im Platz `slot` zeigen; null = Platz leer. look: { dye, glow, glowI, flow } überschreibt. */
  async set(slot, id, look = null) {
    const token = (this._token[slot] = (this._token[slot] || 0) + 1);
    if (!id) { this._drop(slot); this._refresh(); return true; }
    const spec = PARTS[id];
    if (!spec) return false;
    const gltf = await G.assets.loadGLB(partFile(id, this.sex), { force: true }).catch((e) => { console.warn('[outfit] Teil fehlt', id, e.message); return null; });
    if (token !== this._token[slot]) return false;
    if (!gltf) return false;
    let src = null;
    gltf.scene.traverse((o) => { if (o.isSkinnedMesh && !src) src = o; });
    if (!src) return false;
    const bones = src.skeleton.bones.map((b) => this.boneByName[b.name] || null);
    if (bones.some((b) => !b)) { console.warn('[outfit] Knochen fehlen für', id); return false; }
    const inv = src.skeleton.bones.map((b) => this.inverses[b.name].clone());
    const mat = createDyeMaterial(partLook(id, look));
    const mesh = new THREE.SkinnedMesh(src.geometry, mat);
    mesh.name = 'part_' + id;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.bindMode = this.body.bindMode;
    this.body.parent.add(mesh);
    mesh.bind(new THREE.Skeleton(bones, inv), this.body.bindMatrix);
    if (this.body.boundingSphere) mesh.boundingSphere = this.body.boundingSphere.clone();
    mesh.frustumCulled = this.body.frustumCulled;
    this._drop(slot);
    this.worn[slot] = { id, mesh, material: mat };
    this.onMesh?.(mesh, mat);
    this._refresh();
    return true;
  }

  /** Farben eines getragenen Teils ändern (Vorschau beim Färben). */
  recolor(slot, look) {
    const w = this.worn[slot];
    if (w) setDye(w.material, partLook(w.id, look));
  }

  _drop(slot) {
    const w = this.worn[slot];
    if (!w) return;
    w.mesh.removeFromParent();
    w.mesh.skeleton.dispose();
    this.onDrop?.(w.material);
    w.material.dispose();
    delete this.worn[slot];
  }

  _refresh() {
    let hide = 0;
    for (const w of Object.values(this.worn)) for (const z of PARTS[w.id]?.hides || []) hide |= BIT[z] || 0;
    this.uHide.value = hide & ~BIT.hair;
    const bald = (hide & BIT.hair) || this.hairHidden;
    for (const h of this.hair) h.visible = !bald;
  }

  /** Alle Meshes des Outfits (für Leistung/Prüfung). */
  meshes() { return Object.values(this.worn).map((w) => w.mesh); }

  dispose() { for (const s of Object.keys(this.worn)) this._drop(s); }
}
