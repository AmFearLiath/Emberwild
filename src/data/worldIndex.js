// Das Weltmanifest, einmal geladen und mit der Namensschicht versehen, für alle, die Provinzen brauchen
// (Weltkarte, Questgenerator).
import { G } from '../core/G.js';
import { applyWorldNames } from './worldNames.js';

let _promise = null, _manifest = null, _byId = null;

export function loadWorld() {
  if (_manifest) return Promise.resolve(_manifest);
  if (!_promise) {
    _promise = fetch('./src/data/world_manifest.json?v=46')
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((m) => { _manifest = applyWorldNames(m); _byId = new Map(_manifest.provinces.map((p) => [p.id, p])); return _manifest; })
      .finally(() => { _promise = null; });
  }
  return _promise;
}
export const world = () => _manifest;
export const provinceById = (id) => _byId?.get(+id) || null;

const HOME = { id: 1, name: 'Wendelauen', hub: 'Hallstein', pole: [386, 150] };
/**
 * Provinz, in der der Held wirklich steht. G.playerZone allein reicht nicht: Es behält in Hallstein die zuletzt besuchte
 * Provinz, weil das Stadtportal dorthin zurückführt.
 */
export function currentZone() {
  return (G.world?.id === 'province' || (G.world?.id === 'catacombs' && G.isProvinceDungeon)) && G.playerZone ? G.playerZone : HOME;
}
