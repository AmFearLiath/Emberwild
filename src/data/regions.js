// Regionen und Orte (Weltkonzept Ardun, Abschnitt 6a/6b): welche Gebiete zu einer Provinz gehören, wie sie
// verbunden sind und wo man reisen kann.
//
//   place.area      Gebiets-ID (G.world.register)
//   place.map       Position auf der Reisekarte der Provinz (Querformat 3:2), 0..100 (x nach Osten, y nach Süden)
//   place.travel    true: Ort mit Wegweiser, über die Reisekarte erreichbar. false: nur zu Fuß (Dungeons, Ebenen)
//   place.parent    zu Fuß erreichbar von diesem Ort aus (für Dungeons: wo der Eingang liegt)
//   place.signpost  Wegweiser im Gebiet: {entrance, dx, dz} = neben der Ankunft dieses Eingangs, oder {x, z}
//   place.rumor     ab dieser Heldenstufe spricht sich der Ort herum und steht ohne Quest auf der Reisekarte
//   region.links    Eingänge zwischen Gebieten (zu Fuß), je [a, b]
//
// Neue Schauplätze tragen sich hier ein; Marker und Reisekarte finden sie dann von selbst.
import { G } from '../core/G.js';

export const REGIONS = {
  wendelauen: {
    id: 'wendelauen',
    realm: 'brannmark',
    places: [
      { id: 'town', area: 'town', map: [48, 82], travel: true, kind: 'town', signpost: { entrance: 'greyfields', dx: 3.2, dz: 1.5 } },
      { id: 'greyfields', area: 'greyfields', map: [49, 53], travel: true, kind: 'fields', signpost: { entrance: 'town', dx: -3.4, dz: -1.2 } },
      { id: 'belltower', area: 'belltower', map: [32, 30], travel: false, parent: 'greyfields', kind: 'tower' },
      { id: 'catacombs', area: 'catacombs', map: [48, 23], travel: false, parent: 'greyfields', kind: 'crypt' },
      { id: 'hollow', area: 'hollow', map: [60.5, 26], travel: false, parent: 'catacombs', kind: 'shaft' },
      { id: 'ashthrone', area: 'ashthrone', map: [73, 21.5], travel: false, parent: 'hollow', kind: 'station' },
      { id: 'uldrun', area: 'uldrun', map: [87, 15], travel: false, parent: 'ashthrone', kind: 'station' },
      // Schauplätze (data/sites.js, world/areas/site.js)
      { id: 'hallgrub', area: 'hallgrub', map: [78, 55], travel: true, kind: 'quarry', signpost: { landmark: 'signpost' } },
      { id: 'klause', area: 'klause', map: [20, 64], travel: true, kind: 'hermitage', signpost: { landmark: 'signpost' } },
      { id: 'welkmoor', area: 'welkmoor', map: [12, 42], travel: true, kind: 'moor', signpost: { landmark: 'signpost' } },
      { id: 'rabenklamm', area: 'rabenklamm', map: [89, 36], travel: true, kind: 'gorge', signpost: { landmark: 'signpost' } },
      { id: 'huegelgraeber', area: 'huegelgraeber', map: [16, 17], travel: true, kind: 'barrows', signpost: { landmark: 'signpost' } },
      { id: 'stillfurt', area: 'stillfurt', map: [79, 75.5], travel: true, kind: 'abbey', signpost: { landmark: 'signpost' } },
      { id: 'stromschlund', area: 'stromschlund', map: [64, 69], travel: true, kind: 'maw', rumor: 5, signpost: { landmark: 'signpost' } },
    ],
    links: [['town', 'greyfields'], ['greyfields', 'belltower'], ['greyfields', 'catacombs'], ['catacombs', 'hollow'], ['hollow', 'ashthrone'], ['ashthrone', 'uldrun']],
  },
};

/** Tiefe für Treppen-Routing (tiefer = höhere Zahl). */
export const DEPTH = { town: 0, rift: 0, greyfields: 1, belltower: 2, catacombs: 2, hollow: 3, ashthrone: 4, uldrun: 5 };

const _placeByArea = new Map();
for (const r of Object.values(REGIONS)) for (const p of r.places) _placeByArea.set(p.area, { ...p, region: r.id });

export const placeOf = (area) => _placeByArea.get(area) || null;
export const regionOf = (area) => REGIONS[placeOf(area)?.region] || null;

/** Nur registrierte Orte zählen (geplante Schauplätze ohne Gebiet bleiben unsichtbar). */
export const exists = (area) => typeof G.world?.has !== 'function' || G.world.has(area);

const WALK = 1, TRAVEL = 3;

/** Kanten des Reisegraphen: zu Fuß (Eingänge, Kosten 1) und per Wegweiser (zwischen Reiseorten einer Region, Kosten 3). */
function edges(area) {
  const out = [];
  const reg = regionOf(area);
  if (!reg) {
    if (area === 'rift') out.push({ to: 'town', via: 'walk', cost: WALK });
    return out;
  }
  for (const [a, b] of reg.links) {
    if (a === area && exists(b)) out.push({ to: b, via: 'walk', cost: WALK });
    else if (b === area && exists(a)) out.push({ to: a, via: 'walk', cost: WALK });
  }
  const me = placeOf(area);
  if (me?.travel) for (const p of reg.places) if (p.travel && p.area !== area && exists(p.area)) out.push({ to: p.area, via: 'travel', cost: TRAVEL });
  return out;
}

/**
 * Erster Schritt von `from` nach `to`: {to, via: 'walk'|'travel'} oder null.
 * Dijkstra über wenige Knoten; zu Fuß wird bevorzugt, Reisen nur, wenn es kürzer ist.
 */
export function firstStep(from, to) {
  if (!from || !to || from === to) return null;
  const dist = new Map([[from, 0]]), first = new Map();
  const open = [from], done = new Set();
  while (open.length) {
    open.sort((a, b) => dist.get(a) - dist.get(b));
    const a = open.shift();
    if (done.has(a)) continue;
    done.add(a);
    if (a === to) return first.get(a) || null;
    for (const e of edges(a)) {
      const d = dist.get(a) + e.cost;
      if (d < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, d);
        first.set(e.to, a === from ? { to: e.to, via: e.via } : first.get(a));
        open.push(e.to);
      }
    }
  }
  return null;
}
