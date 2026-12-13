// Nimmt im laufenden Spiel jedes Bauwerk auf und schickt das Bild an tools/build_thumbs.mjs (Ablauf siehe dort).
import { BUILDING_BLUEPRINTS } from '/src/worldsys/buildingBlueprints.js';
import { buildPreview } from '/src/worldsys/buildPreview.js';

export const state = { done: 0, failed: [], bytes: 0, busy: false };

export async function all(ids = BUILDING_BLUEPRINTS.map((b) => b.id)) {
  Object.assign(state, { done: 0, failed: [], bytes: 0, busy: true });
  for (const id of ids) {
    const cv = await buildPreview.shoot(BUILDING_BLUEPRINTS.find((b) => b.id === id));
    const blob = cv && await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.86));
    const sent = blob && await fetch(`http://127.0.0.1:8124/${id}`, { method: 'POST', body: blob }).then((r) => r.ok, () => false);
    if (sent) { state.done++; state.bytes += blob.size; } else state.failed.push(id);
  }
  buildPreview.clear();
  state.busy = false;
  return state;
}
