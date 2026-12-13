// Hindernisse eigener Häuser: statt einer großen Kreisfläche folgen sie Mauern, Zäunen, Bäumen und Möbeln.
// So bleiben Garten, Wege, Terrassen und offene Hallen eines Bauplans begehbar; geschlossene Häuser sind innen massiv.
import { PART_REGISTRY } from './buildingBlueprints.js';

const along = (half, n, r, z = 0) => Array.from({ length: n }, (_, i) => [n > 1 ? -half + (2 * half * i) / (n - 1) : 0, z, r]);
const WALL = along(0.72, 3, 0.36);

/** Form je Bauteil: [x, z, Radius] in Metern, unskaliert. Was hier nicht steht (Blumen, Kerzen, Böden …), ist begehbar. */
const SHAPES = [
  [/village_fence_(wood|metal)/, along(0.75, 3, 0.25)],
  [/farm_fence/, along(1.75, 4, 0.3)],
  [/village_balcony.*corner/, [...along(0.7, 3, 0.2, -1), [1, -0.3, 0.2], [1, 0.5, 0.2]]],
  [/village_balcony/, along(0.7, 3, 0.2, 1)],
  [/village_(wood_corner|brick_corner|extwide)/, [[0, 0, 0.2]]],
  [/village_prop_chimney/, [[0, 0, 0.5]]],
  [/stairs_(solid|rails)/, [[0, -0.6, 0.8], [0, -1.8, 0.8], [0, -3, 0.8]]],
  [/nature_tree/, [[0, 0, 0.4]]],
  [/nature_rock/, [[0, 0, 1.2]]],
  [/haystack/, [[0, 0, 1.6]]],
  [/hay_bale|scarecrow|training_dummy|prop_dummy/, [[0, 0, 0.4]]],
  [/stone_fountain/, [[0, 0, 1.8]]],
  [/waystone_arch|travel_gate/, [[-1.65, 0, 0.35], [1.65, 0, 0.35]]],
  [/resonance_lantern|wind_vane|bell_stand|candle_stand|banner/, [[0, 0, 0.2]]],
  [/obelisk|prop_waypoint|sundial/, [[0, 0, 0.6]]],
  [/prop_portal|market_cart|village_wagon|prop_stall/, along(0.6, 2, 0.6)],
  [/tavern_table/, [[0, 0, 1]]],
  [/table_large|workbench|prop_anvil|grindstone|whetstone|woodpile|weapon_(rack|stand)/, along(0.5, 2, 0.42)],
  [/prop_bed/, [[0, -0.6, 0.6], [0, 0.6, 0.6]]],
  [/flower_planter|ornate_bench|herb_rack|bookcase|prop_cabinet|prop_bench|barrel_holder/, along(0.5, 2, 0.32)],
  [/barrel|crate|chest|cauldron|campfire/, [[0, 0, 0.4]]],
];

const CELL = 0.5;
const _cache = new WeakMap();   // Bauplan → { key, circles }

function toWorld(c, [lx, lz, r]) {
  const a = c.rotation?.y || 0, cos = Math.cos(a), sin = Math.sin(a), sx = c.scale?.x || 1, sz = c.scale?.z || 1;
  return { x: c.position.x + lx * sx * cos + lz * sz * sin, z: c.position.z - lx * sx * sin + lz * sz * cos, r: r * Math.max(0.5, Math.min(1.6, (sx + sz) / 2)) };
}

/** Alles, was man von außen nicht erreicht: Innenraum geschlossener Mauern, als möglichst wenige große Kreise. */
function fillInside(walls) {
  if (walls.length < 12) return { circles: [], inside: () => false };
  const minX = Math.min(...walls.map((w) => w.x)) - 2, minZ = Math.min(...walls.map((w) => w.z)) - 2;
  const w = Math.ceil((Math.max(...walls.map((c) => c.x)) + 2 - minX) / CELL), h = Math.ceil((Math.max(...walls.map((c) => c.z)) + 2 - minZ) / CELL);
  const X = (i) => minX + (i + 0.5) * CELL, Z = (j) => minZ + (j + 0.5) * CELL;
  const cell = new Uint8Array(w * h);   // 0 = unerreicht, 1 = Mauer, 2 = von außen erreichbar
  for (const c of walls) {
    const R = c.r + 0.12;
    for (let j = Math.max(0, Math.floor((c.z - R - minZ) / CELL)); j <= Math.min(h - 1, Math.floor((c.z + R - minZ) / CELL)); j++) {
      for (let i = Math.max(0, Math.floor((c.x - R - minX) / CELL)); i <= Math.min(w - 1, Math.floor((c.x + R - minX) / CELL)); i++) {
        if (Math.hypot(X(i) - c.x, Z(j) - c.z) <= R) cell[j * w + i] = 1;
      }
    }
  }
  const todo = [0];
  cell[0] = 2;
  while (todo.length) {
    const k = todo.pop(), i = k % w, j = (k - i) / w;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || b < 0 || a >= w || b >= h || cell[b * w + a]) continue;
      cell[b * w + a] = 2;
      todo.push(b * w + a);
    }
  }
  const open = [], rooms = [];
  for (let k = 0; k < cell.length; k++) {
    const at = { x: X(k % w), z: Z(Math.floor(k / w)) };
    if (cell[k] === 2) open.push(at);
    else if (cell[k] === 0) rooms.push(at);
  }
  for (const p of rooms) { let d = 5; for (const o of open) d = Math.min(d, Math.hypot(o.x - p.x, o.z - p.z)); p.r = d - CELL; }
  rooms.sort((a, b) => b.r - a.r);
  const circles = [];
  for (const p of rooms) if (p.r > 0.4 && !circles.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < c.r - 0.25)) circles.push(p);
  return { circles, inside: (x, z) => cell[Math.floor((z - minZ) / CELL) * w + Math.floor((x - minX) / CELL)] === 0 };
}

/** Hindernisse eines Bauplans, relativ zu seiner Mitte. @returns {{x:number,z:number,r:number}[]} */
export function houseCircles(doc) {
  const list = doc?.blueprint?.components || [], key = `${doc?.metadata?.updatedAt || 0}|${list.length}`;
  const known = _cache.get(doc);
  if (known?.key === key) return known.circles;
  const low = list.filter((c) => (c.position?.y || 0) < 1);
  const doors = low.filter((c) => /_(door_flat|round_door|door_\d_(flat|round))$/.test(c.assetId));
  const walls = [], rest = [];
  for (const c of low) {
    const id = c.assetId;
    if (c.wallTemplate || /multilayer_wall|village_(wall|halfwall)_/.test(id)) {
      // Durchgänge ohne Türblatt bleiben offen, nur die Pfosten stehen im Weg
      const passage = /wall_arch|_door_/.test(id) && !doors.some((d) => Math.hypot(d.position.x - c.position.x, d.position.z - c.position.z) < 0.9);
      walls.push(...(passage ? [[-0.9, 0, 0.15], [0.9, 0, 0.15]] : WALL).map((s) => toWorld(c, s)));
      continue;
    }
    if (PART_REGISTRY.find((p) => p.id === id)?.isWalkable) continue;
    const shape = SHAPES.find(([re]) => re.test(id))?.[1];
    if (shape) rest.push(...shape.map((s) => toWorld(c, s)));
  }
  const { circles: rooms, inside } = fillInside(walls);
  const circles = [...rooms, ...walls, ...rest.filter((c) => !inside(c.x, c.z))].map(({ x, z, r }) => ({ x, z, r }));
  _cache.set(doc, { key, circles });
  return circles;
}
