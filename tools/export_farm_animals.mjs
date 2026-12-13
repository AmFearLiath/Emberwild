// Wandelt die Hoftiere (FBX) in GLB um: assets/animals/farm/<Name>.fbx -> <Name>.src.glb (Quelle für refine_animals.py).
//   node tools/export_farm_animals.mjs
// Schwein, Schaf, Lama und Mops bringen nur Idle und Jump mit. Walk, Run, Death stammen von der Kuh (gleiches Skelett): Drehungen
// werden übernommen, Verschiebungen auf den eigenen Körperbau umgerechnet, sonst bekäme das Schwein Kuhbeine.
import { register } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) {
  if (s === 'three') return n(${JSON.stringify(new URL('vendor/three/build/three.module.js', root).href)}, c);
  if (s.startsWith('three/addons/')) return n(${JSON.stringify(new URL('vendor/three/addons/', root).href)} + s.slice(13), c);
  return n(s, c); }`));
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };
globalThis.window ??= globalThis;
const THREE = await import('three');
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');

const read = (n) => { const b = readFileSync(new URL(`assets/animals/farm/${n}.fbx`, root)); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const bones = (o) => { const m = new Map(); o.traverse((x) => { if (x.isBone) m.set(x.name, x); }); return m; };
const cow = read('Cow'), cowBones = bones(cow);

for (const name of ['Pig', 'Sheep', 'Llama', 'Pug']) {
  const fbx = read(name), own = bones(fbx); const clips = fbx.animations.slice();
  const legs = own.get('Body').position.length() / cowBones.get('Body').position.length();
  for (const clip of cow.animations) {
    const id = clip.name.split('|').pop(); if (clips.some((c) => c.name.endsWith('|' + id))) continue;
    const tracks = [];
    for (const t of clip.tracks) {
      const [bone, prop] = t.name.split('.'); if (!own.has(bone) || prop === 'scale') continue;
      const a = cowBones.get(bone), b = own.get(bone), c = t.clone();
      if (prop === 'position') {
        const p = a.position.toArray(), q = b.position.toArray();
        for (let i = 0; i < c.values.length; i++) c.values[i] = q[i % 3] + (c.values[i] - p[i % 3]) * legs;
      } else if (prop === 'quaternion') {
        // Abweichung von der Ruhehaltung der Kuh auf die eigene Ruhehaltung übertragen
        const fix = a.quaternion.clone().invert(), x = new THREE.Quaternion();
        for (let i = 0; i < c.values.length; i += 4) x.fromArray(c.values, i).premultiply(fix).premultiply(b.quaternion).normalize().toArray(c.values, i);
      }
      tracks.push(c);
    }
    clips.push(new THREE.AnimationClip(clip.name, clip.duration, tracks));
  }
  for (const c of clips) c.name = c.name.split('|').pop();
  const scene = new THREE.Group(); scene.name = name; fbx.scale.multiplyScalar(0.01); scene.add(fbx);   // Zentimeter -> Meter
  fbx.traverse((o) => { if (o.isMesh) for (const a of ['uv', 'color']) o.geometry.deleteAttribute(a); });
  scene.updateMatrixWorld(true);
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations: clips, onlyVisible: false });
  writeFileSync(new URL(`assets/animals/farm/${name}.src.glb`, root), Buffer.from(glb));
  console.log(name, (glb.byteLength / 1024) | 0, 'KB', clips.map((c) => c.name).join(' '), 'Körperhöhe gegenüber Kuh', legs.toFixed(2));
}
