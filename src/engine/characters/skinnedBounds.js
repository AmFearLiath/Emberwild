// Feste Hüllkugeln für Skinned-Figuren (Leistung).
//
// three.js berechnet die Hülle einer SkinnedMesh einmalig aus der aktuellen Pose und nie wieder. Deshalb stand bisher überall
// frustumCulled = false: Jede Figur (Tiere, NPCs) wurde in jedem Bild gezeichnet, auch 200 m entfernt, und zwar je Lichtquelle
// erneut (Sonnenschatten + 6 Seiten des Laternen-Punktlichts). fitSkinnedBounds() gibt jeder SkinnedMesh einer Figur stattdessen
// eine großzügige, feste Kugel um die ganze Figur (aus der Pose beim Aufbau, mit Reserve für Animationen). Danach schneiden
// Kamera und Schattenkameras die Figur wieder korrekt weg.
import * as THREE from 'three';

const _box = new THREE.Box3(), _inv = new THREE.Matrix4(), _sphere = new THREE.Sphere();

/**
 * @param {THREE.Object3D} root   Wurzel der Figur (muss ihre endgültige Skalierung schon haben)
 * @param {object} [opt]
 * @param {number} [opt.pad=1.35]   Faktor auf den Radius (Animationen, Ausrüstung)
 * @param {number} [opt.minRadius=0.6]
 * @returns {THREE.Sphere|null}    die Kugel in Weltkoordinaten zum Zeitpunkt des Aufrufs
 */
export function fitSkinnedBounds(root, opt = {}) {
  const pad = opt.pad ?? 1.35, minR = opt.minRadius ?? 0.6;
  root.updateMatrixWorld(true);
  _box.makeEmpty();
  // präzise: Vertices durch das Skinning der aktuellen Pose (einmalig beim Aufbau)
  root.traverse((o) => { if (o.isSkinnedMesh) _box.expandByObject(o, true); });
  if (_box.isEmpty()) return null;
  const world = _box.getBoundingSphere(new THREE.Sphere());
  world.radius = Math.max(minR, world.radius * pad);
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    _inv.copy(o.matrixWorld).invert();
    o.boundingSphere = _sphere.copy(world).applyMatrix4(_inv).clone();
    o.frustumCulled = true;
  });
  return world;
}
