// Area queries for instant AoE, telegraphs and ground effects (circle / cone / line / ring).
// Faction rule (contract): `faction` = the faction that gets HIT; flipped if it equals the source's own faction.
import { G } from '../core/G.js';

/** Targets' faction for an area attack (see contract "Factions"). */
export function targetFaction(faction, source) {
  if (source && source.faction) {
    if (!faction || faction === source.faction) return source.faction === 'hero' ? 'enemy' : 'hero';
  }
  return faction || 'enemy';
}

/** Normalised {x, z} from a yaw number or a vector (undefined → +Z). */
export function dirOf(dir) {
  if (dir === undefined || dir === null) return { x: 0, z: 1 };
  if (typeof dir === 'number') return { x: Math.sin(dir), z: Math.cos(dir) };
  const x = dir.x ?? dir.dirX ?? 0, z = dir.z ?? dir.dirZ ?? 1;
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
}

const _tmp = [];
/**
 * Actors inside a shape. shape: 'circle' {r} | 'cone' {r, dir, halfAngle | angle (full)} | 'line' {dir, length, width} |
 * 'ring' {r, inner (0..1 of r) | innerR (m)}. Returns a NEW array.
 */
export function queryShape(shape, o, faction) {
  const sp = G.spatial;
  if (!sp) return [];
  const x = o.x, z = o.z;
  let list;
  if (shape === 'cone') {
    const d = dirOf(o.dir ?? (o.dirX !== undefined ? { x: o.dirX, z: o.dirZ } : undefined));
    const half = o.halfAngle ?? (o.angle !== undefined ? o.angle / 2 : Math.PI / 4);
    list = sp.queryCone(x, z, d.x, d.z, o.r ?? o.range ?? 3, half, faction, _tmp);
  } else if (shape === 'line') {
    const d = dirOf(o.dir ?? (o.dirX !== undefined ? { x: o.dirX, z: o.dirZ } : undefined));
    const len = o.length ?? 6, hw = (o.width ?? 1.5) / 2;
    list = sp.querySegment(x, z, x + d.x * len, z + d.z * len, hw, faction, _tmp);
  } else {
    const r = o.r ?? 2;
    list = sp.queryCircle(x, z, r, faction, _tmp);
    if (shape === 'ring') {
      const inner = o.innerR ?? (o.inner !== undefined ? o.inner * r : r * 0.6);
      list = list.filter((a) => Math.hypot(a.pos.x - x, a.pos.z - z) + a.radius * 0.5 >= inner);
    }
  }
  return list.slice();
}
