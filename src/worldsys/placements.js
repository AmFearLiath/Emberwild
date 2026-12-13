// Grey Fields placements (Brief #19, #20, #94): ~50 destructibles around the two farms, the graveyard, the chapel yard
// and the road, 5 chests (3 normal, 1 ornate, 1 cursed), 4 shrines. Called from greyfields.js build() after
// nav.finalize() (fixed hand-authored spots, nudged onto walkable ground; deterministic). The two waypoint stones are
// modelled by the area and registered from its `waypoints` list.
import { G } from '../core/G.js';

// [kind, x, z, rot?]
const PROPS = [
  // just outside the gate, by the toppled cart
  ['crate', 15.6, 110.6], ['crate', 16.4, 111.6, 0.4], ['barrel', 19.6, 114.6],
  // Fields Road waypoint
  ['barrel', 24.4, 75.6], ['barrel', 25.2, 76.6], ['urn', 16.6, 69.0],
  // east farm (Holloway): barn, house, well, cart, haystacks
  ['barrel', 77.6, 52.4], ['barrel', 78.6, 51.8], ['barrel', 78.2, 53.4], ['crate', 90.6, 62.6], ['crate', 91.4, 61.6, 0.3],
  ['crate', 60.2, 76.6], ['crate', 61.2, 77.4, 0.6], ['barrel', 59.4, 77.8], ['urn', 57.8, 60.6], ['urn', 54.4, 60.2],
  ['barrel', 53.6, 79.2], ['crate', 50.4, 78.4, 1.1], ['barrel', 71.6, 82.4], ['crate', 82.4, 86.4],
  ['fence', 40.5, 65.2, -0.08], ['fence', 42.5, 65.4, -0.08], ['fence', 44.5, 65.6, -0.08],
  // west farm (Wren's): houses, well, cart, haystacks
  ['barrel', -59.4, 49.4], ['barrel', -60.4, 50.2], ['crate', -57.2, 40.2], ['crate', -58.2, 41.0, 0.5], ['urn', -73.6, 52.4],
  ['urn', -74.6, 51.4], ['barrel', -51.4, 29.2], ['crate', -50.2, 30.2], ['barrel', -79.6, 26.4], ['crate', -88.6, 36.6],
  ['fence', -44.0, 31.6, 0.25], ['fence', -42.1, 31.1, 0.25],
  // graveyard: bone piles between the graves, urns at the mausoleums
  ['bonePile', -46.4, -69.6], ['bonePile', -56.2, -65.8], ['bonePile', -74.4, -50.4], ['bonePile', -66.6, -55.6], ['bonePile', -78.0, -64.0],
  ['urn', -66.2, -66.6], ['urn', -73.8, -66.6], ['urn', -53.4, -56.0], ['urn', -46.6, -56.4], ['urn', -61.0, -47.0],
  // chapel yard
  ['urn', -29.6, -88.6], ['urn', -10.4, -88.6], ['bonePile', -35.6, -98.6], ['bonePile', -5.0, -106.6], ['urn', -27.0, -80.0],
  // roadside
  ['crate', 9.6, 44.6], ['barrel', -12.4, -2.4], ['crate', -16.2, -34.0],
];
const CHESTS = [
  ['normal', 79.0, 64.5, Math.PI], ['normal', -72.5, 37.0, 0.6], ['normal', 7.0, 37.5, -0.8],
  ['ornate', -70.0, -66.2, 0], ['cursed', 36.0, 20.5, 0.4],
];
const SHRINES = [
  ['speed', 5.0, 4.0], ['damage', 36.5, 57.5], ['gold', -34.5, -57.0], ['invulnerable', -30.0, 37.0],
];

/** Place the Grey Fields world objects (nav = the area's finalized NavGrid). */
export function placeGreyfields(nav) {
  const spot = (x, z, r) => {
    if (!nav) return { x, z };
    if (nav.isWalkable(x, z, r)) return { x, z };
    return nav.nearestWalkable(x, z, r, 4);
  };
  let n = 0;
  for (const [k, x, z, rot] of PROPS) {
    const s = spot(x, z, 0.35);
    if (!s) continue;
    if (G.destructibles.place(k, s.x, s.z, { propKey: `d:${k}@${x},${z}`, ...(rot !== undefined ? { rot } : {}) })) n++;
  }
  for (const [t, x, z, rot] of CHESTS) {
    const s = spot(x, z, 0.8);
    if (s) G.chests.place(t, s.x, s.z, { rot, propKey: `chest@${x},${z}` });
  }
  for (const [t, x, z] of SHRINES) {
    const s = spot(x, z, 1.1);
    if (s) G.shrines.place(t, s.x, s.z, { rot: 0, propKey: `shrine@${x},${z}` });
  }
  return n;
}
