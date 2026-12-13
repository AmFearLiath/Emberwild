// Eingänge in der Welt: stellt in jedem Gebiet die Zugänge der freigegebenen Dungeons auf (doc.ways) und merkt sich, wohin
// der Held zurückkehrt.
import { G } from '../core/G.js';
import { addCollider, removeCollider } from '../worldsys/common.js';
import { groundY } from '../world/ground.js';
import { library, areaId } from './library.js';

let off = [];
const clear = () => { for (const f of off) try { f(); } catch (e) { /* schon weg */ } off = []; };

export function installWays() {
  G.events.on('area:exit', clear);
  G.events.on('area:enter', ({ id, level }) => {
    clear(); if (!G.character || id.startsWith('dgn:')) return; const built = G.world.current?.built;
    for (const docId of library.ids()) { const d = library.doc(docId); if (d.live) d.ways.forEach((w, n) => { if (w.area === id && (w.level || 1) === (level || 1)) place(d, w, n, built, level); }); }
  });
}
async function place(d, w, n, built, level) {
  const cur = G.world.current, go = () => { const s = { x: w.x + Math.sin(w.rot || 0) * 2.6, z: w.z + Math.cos(w.rot || 0) * 2.6 }; G.character.dgnBack = { area: cur.id, level: level || 1, ...s }; G.world.load(areaId(d.id), { level: 1, entry: 'start' }); };
  const e = { id: `dgn${d.id}_${n}`, x: w.x, z: w.z, r: 1.1, to: areaId(d.id), name: w.label || d.name, go, spawn: { x: w.x + Math.sin(w.rot || 0) * 2.6, z: w.z + Math.cos(w.rot || 0) * 2.6, rot: w.rot || 0 } }; built?.entrances?.push?.(e);
  const [{ fitting }, { theme }] = await Promise.all([import('./fittings.js'), import('./themes/index.js')]); if (G.world.current !== cur) return;
  const T = theme(d.floors[0].theme), f = fitting({ t: 'exit', look: w.look || 'treppe_ab' }, T), g = f.group; f.set(1, true); g.position.set(w.x, groundY(w.x, w.z), w.z); g.rotation.y = w.rot || 0; g.traverse((o) => { if (o.isMesh) { o.matrixAutoUpdate = true; o.castShadow = o.receiveShadow = true; } }); G.scene.add(g);
  const h = G.interact?.add({ id: e.id, x: w.x, z: w.z, r: 1.3, y: 2.2, label: e.name, sub: 'Dungeon', color: '#f0d9a8', onUse: go }), lamp = f.light && G.lights.add({ x: w.x, y: f.light.y, z: w.z, color: f.light.color, intensity: 13 * f.light.k, distance: 9, flicker: 0.06, priority: 1.2 });
  const back = addCollider(w.x - Math.sin(w.rot || 0) * 1.1, w.z - Math.cos(w.rot || 0) * 1.1, 0.5);
  off.push(() => { h?.remove(); lamp?.remove(); f.dispose(); g.removeFromParent(); removeCollider(back); });
}
