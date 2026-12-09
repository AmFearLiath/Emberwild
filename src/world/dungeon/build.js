// Dungeon dressing: turns a generateDungeon() layout into env-kit geometry (env_catacombs.glb pieces, instanced by
// PropKit per 32 m chunk): 2 m flagstone floors, 4 m walls on the far sides / 1 m ruined walls on the camera sides,
// corner posts, candle-niche walls (small flickering LightPool lights), ossuary walls, stairwells, pillars in halls,
// sarcophagi / coffins / statues / debris / chains / drain grates along the walls, shallow water pools (walkable,
// footstep 'water') and channels with a runtime water surface. Everything is driven by forked seeded RNGs, so the same
// dungeon always looks the same. Reusable by the rift (pass `tint` / `lightColor` to re-theme).
//
//   buildDungeonKit(ctx, d, {lib, kit, lightColor, nicheEvery}) → {lights, flames, water, update(dt), dispose(),
//                                                                  cracked: [{secret, x, z, rot}], stats}
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { T, CELL } from './generate.js';

export const DUNGEON_KITS = ['assets/models/env_catacombs.glb', 'assets/models/env_props.glb'];

/** Pieces that hide the hero → see-through cutout material. */
const OCCLUDERS = ['cat_wall_straight', 'bone_wall', 'cat_niche_candles', 'cat_wall_corner', 'cat_wall_end', 'cat_pillar', 'cat_stairs_down',
  'cat_stairs_up', 'cat_wall_cracked', 'cat_wall_cracked_broken', 'cat_statue_weeping', 'cistern_wall_segment', 'cistern_pillar_broken', 'cistern_pipe_outlet'];

const CANDLE = 0xffb257;
/** Shared clock of every water surface (advanced by the dungeon kit's update). */
export const WATER_TIME = { value: 0 };

/** Shared animated water material (dark teal, glossy, scrolling ripples). */
export function makeWaterMaterial(opts = {}) {
  const nrm = G.assets.tex('detailNormal') || G.assets.tex('stoneNormal') || null;
  let map = null;
  if (nrm) { map = nrm.clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(opts.repeat ?? 0.6, opts.repeat ?? 0.6); map.needsUpdate = true; }
  // glossy (candle + hero-light highlights ripple across it), faintly self-lit teal so it reads as water in the dark
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0x1f544d, roughness: opts.roughness ?? 0.3, metalness: 0.05, transparent: true, opacity: opts.opacity ?? 0.6,
    emissive: new THREE.Color(opts.emissive ?? 0x0c4038), emissiveIntensity: 1, depthWrite: false,
  });
  if (map) { mat.normalMap = map; mat.normalScale = new THREE.Vector2(0.7, 0.7); }
  mat.userData.flow = opts.flow ?? [0.03, 0.017];
  // drifting caustic sheen (world-space interference of two wave trains, shared clock WATER_TIME)
  const sheen = new THREE.Color(opts.sheen ?? 0x58c8a8).multiplyScalar(opts.sheenK ?? 0.4);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWaterT = WATER_TIME;
    sh.uniforms.uSheen = { value: sheen };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWaterP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWaterP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWaterP;\nuniform float uWaterT;\nuniform vec3 uSheen;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // pass 8/9 + atmos fix: soft caustic filaments at two unrelated scales / orientations (no single tiling grid),
        // broken up by a slow patch mask, slow drift, half the old strength and faded with camera distance.
        float wt = uWaterT * 0.45;
        vec2 wp = vWaterP.xz * 0.62;
        float w1 = sin(wp.x * 2.1 + sin(wp.y * 1.7 + wt * 0.6) * 1.9 + sin(wp.y * 0.43 - wt * 0.2) * 2.5 + wt * 0.9);
        float w2 = sin(wp.y * 2.3 + sin(wp.x * 1.5 - wt * 0.7) * 2.0 + sin(wp.x * 0.37 + wt * 0.25) * 2.5 - wt * 0.8);
        vec2 wq = mat2(0.8, -0.6, 0.6, 0.8) * vWaterP.xz * 1.45;
        float w3 = sin(wq.x * 1.9 + sin(wq.y * 1.3 + wt * 0.5) * 1.7 + sin(wq.y * 0.31 + wt * 0.15) * 2.2 + wt * 0.7);
        float w4 = sin(wq.y * 2.2 + sin(wq.x * 1.1 - wt * 0.6) * 1.8 - wt * 0.6);
        float big = max(pow(1.0 - abs(w1), 7.0), pow(1.0 - abs(w2), 7.0));
        float fine = max(pow(1.0 - abs(w3), 9.0), pow(1.0 - abs(w4), 9.0));
        vec2 pm = vWaterP.xz * 0.11;
        float patchA = 0.5 + 0.5 * sin(pm.x * 1.7 + sin(pm.y * 1.3 + wt * 0.12) * 2.6);
        float patchB = 0.5 + 0.5 * sin(pm.y * 1.9 - sin(pm.x * 1.1 - wt * 0.1) * 2.4 + 1.3);
        float patchy = smoothstep(0.2, 0.95, patchA * 0.6 + patchB * 0.6 - 0.1);
        float camFade = 1.0 - smoothstep(19.0, 40.0, distance(cameraPosition, vWaterP));
        float caus = (big * 0.7 + fine * 0.35) * mix(0.15, 1.0, patchy) * mix(0.3, 1.0, camFade);
        totalEmissiveRadiance += uSheen * caus * 0.36;`);
  };
  mat.customProgramCacheKey = () => 'ashfallWater';
  return mat;
}

/** Quads (x, z, w, d, y, rot) → one merged mesh. */
export function waterMesh(quads, mat) {
  if (!quads.length) return null;
  const pos = new Float32Array(quads.length * 18), uv = new Float32Array(quads.length * 12), nrm = new Float32Array(quads.length * 18);
  let p = 0, u = 0;
  for (const q of quads) {
    const c = Math.cos(q.rot || 0), s = Math.sin(q.rot || 0);
    const pts = [[-q.w / 2, -q.d / 2], [q.w / 2, -q.d / 2], [q.w / 2, q.d / 2], [-q.w / 2, -q.d / 2], [q.w / 2, q.d / 2], [-q.w / 2, q.d / 2]];
    // counter-clockwise seen from above (+Y normal): (-,-) (+,+) (+,-) order would face down; use (-,-),(-,+),(+,+)…
    const order = [0, 5, 4, 0, 4, 1];
    for (const k of order) {
      const [lx, lz] = pts[k];
      const x = q.x + lx * c + lz * s, z = q.z - lx * s + lz * c;
      pos[p] = x; pos[p + 1] = q.y; pos[p + 2] = z;
      nrm[p] = 0; nrm[p + 1] = 1; nrm[p + 2] = 0; p += 3;
      uv[u++] = x * 0.5; uv[u++] = z * 0.5;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  mesh.name = 'water';
  return mesh;
}

/** Flat pieces (floors, pools, low walls, flat rubble, the cistern rim) never cast shadows: they are most of the
 *  triangles and their shadow would only fall on themselves (saves ~half the shadow-pass triangles). Call after kit.build(). */
const NO_CAST = ['|cat_floor', '|cat_wall_low', '|cat_debris_b', '|cistern_rim', '|cistern_platform', '|cat_grate'];
export function tuneShadows(group) {
  group.traverse((o) => { if (o.isMesh && o.name.startsWith('piece_') && NO_CAST.some((k) => o.name.includes(k))) o.castShadow = false; });
}

/** Kit piece as a standalone (movable / removable) group — breakables, chests, rubble. */
export function pieceGroup(piece, x, z, rot = 0, opts = {}) {
  const g = new THREE.Group();
  for (const part of piece.parts) {
    const m = new THREE.Mesh(part.geo, part.mat);
    m.castShadow = !part.glow; m.receiveShadow = !part.glow;
    g.add(m);
  }
  g.position.set(x, opts.y ?? 0, z);
  g.rotation.y = rot;
  if (opts.scale) g.scale.setScalar(opts.scale);
  g.name = 'piece_' + piece.id;
  return g;
}

export function buildDungeonKit(ctx, d, o) {
  const { kit, lib } = o;
  const rng = ctx.rng.fork('dress');
  const P = (id) => (lib.has(id) ? lib.piece(id) : null);
  const W = d.w, at = d.at, cx = d.cx, cz = d.cz;
  const lights = [];
  const flames = [];
  const waterQuads = [];
  const cracked = [];
  const lightColor = o.lightColor ?? CANDLE;

  lib.cutout(OCCLUDERS.filter((id) => lib.has(id)));

  // ------------------------------------------------------------------ floors (+ pools, channels)
  const floorIds = ['cat_floor_a', 'cat_floor_b', 'cat_floor_c'].filter((id) => lib.has(id));
  for (let j = 0; j < d.h; j++) for (let i = 0; i < W; i++) {
    const v = at(i, j);
    if (v !== T.ROOM && v !== T.CORR && v !== T.SECRET) continue;
    const w = d.waterAt[j * W + i];
    const x = cx(i), z = cz(j);
    if (w === 1) {
      // standing water over the flagstones (ankle-deep: the surface sits just above the floor, feet wade in it); one
      // continuous sheet across neighbouring cells instead of the single-basin pool piece, which tiled into a waffle
      kit.placePiece(P('cat_floor_b') || P(floorIds[0]), x, z, { rot: rng.int(0, 3) * Math.PI / 2, noCollide: true });
      waterQuads.push({ x, z, w: 2.0, d: 2.0, y: 0.05 });
      continue;
    }
    if (w === 2 && P('cat_floor_water')) {
      kit.placePiece(P('cat_floor_water'), x, z, { rot: Math.PI / 2, noCollide: true });
      waterQuads.push({ x, z, w: 0.98, d: 2.0, y: -0.22 });
      continue;
    }
    const r = rng.next();
    const id = floorIds[r < 0.5 ? 0 : r < 0.82 ? 1 : 2] || floorIds[0];
    kit.placePiece(P(id), x, z, { rot: rng.int(0, 3) * Math.PI / 2, noCollide: true });
  }

  // ------------------------------------------------------------------ walls
  let nicheBudget = o.maxNiches ?? 44;
  let lastNiche = -99;
  const nicheEvery = o.nicheEvery ?? 5;
  d.edges.forEach((e, k) => {
    if (e.kind === 'cracked') { cracked.push({ ...e, secret: d.secrets.find((s) => s.wall.i === e.i && s.wall.j === e.j)?.id ?? -1 }); return; }
    // the piece's front (+Z) faces the floor side
    const rot = e.inner === 'S' ? 0 : e.inner === 'N' ? Math.PI : e.inner === 'E' ? Math.PI / 2 : -Math.PI / 2;
    if (e.kind === 'low') { if (P('cat_wall_low')) kit.placePiece(P('cat_wall_low'), e.x, e.z, { rot, noCollide: true }); return; }
    const inRoom = at(e.i, e.j) === T.ROOM;
    const theme = inRoom ? d.rooms[d.roomOf[e.j * W + e.i]]?.theme : null;
    let id = 'cat_wall_straight';
    const r = rng.next();
    const inCorr = at(e.i, e.j) === T.CORR;
    const nicheP = inRoom ? (theme === 'ossuary' ? 0.2 : 0.32) : inCorr ? 0.16 : 0;   // corridors get the odd candle niche too
    if (nicheP > 0 && e.secret < 0 && !e.stairs && nicheBudget > 0 && k - lastNiche >= nicheEvery && r < nicheP && P('cat_niche_candles')) { id = 'cat_niche_candles'; nicheBudget--; lastNiche = k; }
    else if ((theme === 'ossuary' ? r > 0.25 : r > 0.82) && P('bone_wall')) id = 'bone_wall';
    const rec = kit.placePiece(P(id) || P('cat_wall_straight'), e.x, e.z, { rot, noCollide: true });
    if (id === 'cat_niche_candles') {
      const a = rec.anchor('light_1'), b = rec.anchor('light_2');
      if (a && b) {
        lights.push({ x: (a.x + b.x) / 2, y: 1.9, z: (a.z + b.z) / 2, color: lightColor, intensity: 13, distance: 9.5, flicker: 0.32, priority: 0.8 });   // pass 8/9: 20 → 13 (niche walls blew out under bloom)
        flames.push({ x: a.x, y: a.y + 0.1, z: a.z, scale: 0.16 }, { x: b.x, y: b.y + 0.1, z: b.z, scale: 0.16 });
      }
    }
  });

  // corner posts at grid vertices where walls turn or end (every other vertex along straight runs)
  const vert = new Map();   // "vx,vz" → {h: edges along x, v: edges along z, tall}
  const vkey = (vx, vz) => `${vx},${vz}`;
  const touch = (vx, vz, horiz, tall) => {
    const k = vkey(vx, vz);
    let r = vert.get(k);
    if (!r) { r = { vx, vz, h: 0, v: 0, tall: false }; vert.set(k, r); }
    if (horiz) r.h++; else r.v++;
    if (tall) r.tall = true;
  };
  for (const e of d.edges) {
    const horiz = e.dir === 0 || e.dir === 2;
    const tall = e.kind !== 'low';
    // vertex ids in grid units
    if (horiz) { const vj = e.dir === 0 ? e.j : e.j + 1; touch(e.i, vj, true, tall); touch(e.i + 1, vj, true, tall); }
    else { const vi = e.dir === 3 ? e.i : e.i + 1; touch(vi, e.j, false, tall); touch(vi, e.j + 1, false, tall); }
  }
  for (const r of vert.values()) {
    const straight = (r.h === 2 && r.v === 0) || (r.v === 2 && r.h === 0);
    if (straight && (r.vx + r.vz) % 2 === 1) continue;
    const id = r.tall ? 'cat_wall_corner' : 'cat_wall_low_corner';
    if (P(id)) kit.placePiece(P(id), d.ox + r.vx * CELL, d.oz + r.vz * CELL, { noCollide: true });
  }

  // ------------------------------------------------------------------ stairwells
  const stairRecs = {};
  for (const st of [d.stairs.up, d.stairs.down]) {
    if (!st) continue;
    const id = st.kind === 'up' ? 'cat_stairs_up' : 'cat_stairs_down';
    if (!P(id)) continue;
    stairRecs[st.kind] = kit.placePiece(P(id), st.x, st.z, { rot: st.rot, noCollide: true });
    // a warm pair of candles at the mouth so the way on is always findable
    lights.push({ x: st.x, y: 2.8, z: st.z + 4.2, color: lightColor, intensity: 9, distance: 8, flicker: 0.25, priority: 1 });
  }

  // ------------------------------------------------------------------ room dressing
  const used = new Set();
  const cellKey = (i, j) => j * W + i;
  const freeCell = (i, j) => at(i, j) === T.ROOM && !d.waterAt[cellKey(i, j)] && !used.has(cellKey(i, j));
  // a room cell next to a wall on side `dir` with walls (not corridor mouths) along that side
  const wallSide = (i, j, dir) => {
    const ni = i + [0, 1, 0, -1][dir], nj = j + [-1, 0, 1, 0][dir];
    const nv = at(ni, nj);
    return nv === T.VOID || nv === T.AVOID;
  };
  const stairsNear = (i, j) => [d.stairs.up, d.stairs.down].some((s) => s && Math.abs(s.i - i) <= 1 && j - s.j <= 3 && j >= s.j - 1);
  const secretNear = (i, j) => d.secrets.some((s) => Math.abs(s.wall.i - i) + Math.abs(s.wall.j - j) <= 1);
  for (const room of d.rooms) {
    const rr = ctx.rng.fork(`room${room.id}`);
    const isHall = room.w >= 8 && room.h >= 8;
    // pillars: a colonnade in halls (2 rows, every 3 cells), kept off the stairs and pools
    if (isHall && room.theme !== 'crypt' && P('cat_pillar')) {
      for (let i = room.i + 2; i <= room.i + room.w - 3; i += 3) for (const j of [room.j + 2, room.j + room.h - 3]) {
        if (!freeCell(i, j) || stairsNear(i, j)) continue;
        kit.placePiece(P('cat_pillar'), d.ox + (i + 1) * CELL, d.oz + (j + (j === room.j + 2 ? 0 : 1)) * CELL, {});
        used.add(cellKey(i, j));
      }
    }
    // crypt rooms: rows of sarcophagi across the floor (every 3rd cell both ways → 4 m lanes stay open between them)
    if (room.theme === 'crypt') {
      for (let j = room.j + 2; j <= room.j + room.h - 3; j += 3) for (let i = room.i + 2; i <= room.i + room.w - 3; i += 3) {
        if (!freeCell(i, j) || stairsNear(i, j)) continue;
        const sid = rr.chance(0.5) ? 'sarcophagus_a' : 'sarcophagus_b';
        if (!P(sid)) continue;
        kit.placePiece(P(sid), cx(i), cz(j), { rot: (room.w >= room.h ? Math.PI / 2 : 0) + (rr.chance(0.5) ? Math.PI : 0) });
        used.add(cellKey(i, j));
      }
      if (P('cat_statue_weeping')) {
        const i = Math.floor(room.i + room.w / 2), j = room.j + 1;
        if (freeCell(i, j) && !stairsNear(i, j) && wallSide(i, j, 0)) {
          const rec = kit.placePiece(P('cat_statue_weeping'), cx(i), cz(j) - 0.2, { rot: 0 });
          const a = rec.anchor('light_1'); if (a) lights.push({ x: a.x, y: a.y + 0.3, z: a.z, color: lightColor, intensity: 9, distance: 5, flicker: 0.3, priority: 0.5 });
          used.add(cellKey(i, j));
        }
      }
    }
    // perimeter props: sarcophagi / coffins / statue / debris against walls
    const per = [];
    for (let i = room.i + 1; i < room.i + room.w - 1; i++) { per.push([i, room.j, 0]); per.push([i, room.j + room.h - 1, 2]); }
    for (let j = room.j + 1; j < room.j + room.h - 1; j++) { per.push([room.i, j, 3]); per.push([room.i + room.w - 1, j, 1]); }
    rr.shuffle(per);
    let props = 0;
    const maxProps = room.kind === 'start' ? 2 : Math.min(6, Math.floor((room.w + room.h) / 3));
    for (const [i, j, dir] of per) {
      if (props >= maxProps) break;
      if (!freeCell(i, j) || !wallSide(i, j, dir) || stairsNear(i, j) || secretNear(i, j)) continue;
      // neighbours along the wall must also be walls (not a corridor mouth right beside it)
      const ti = dir === 0 || dir === 2 ? 1 : 0, tj = 1 - ti;
      if (!wallSide(i - ti, j - tj, dir) || !wallSide(i + ti, j + tj, dir)) continue;
      const x = cx(i), z = cz(j);
      // inset from the wall toward the room
      const nx = -[0, 1, 0, -1][dir], nz = -[-1, 0, 1, 0][dir];
      const rotWall = dir === 0 ? 0 : dir === 2 ? Math.PI : dir === 3 ? Math.PI / 2 : -Math.PI / 2;   // front faces the room
      const roll = rr.next();
      // inset = offset from the cell centre into the room (the wall line is 1 m behind the centre)
      let id, inset = 0.05, rot = rotWall;   // sarcophagi / coffins: long axis (local X) runs along the wall
      if (roll < 0.34) id = rr.chance(0.5) ? 'sarcophagus_a' : 'sarcophagus_b';
      else if (roll < 0.5) id = 'coffin_open';
      else if (roll < 0.6) { id = 'cat_statue_weeping'; inset = -0.2; }
      else if (roll < 0.84) { id = rr.chance(0.5) ? 'cat_debris_a' : 'cat_debris_b'; rot = rr.range(0, 6.28); inset = 0.1; }
      else { id = 'cat_chain_hanging'; inset = -0.45; }
      const piece = P(id);
      if (!piece) continue;
      // sarcophagi lie with their long side against the wall (local X along the wall)
      const px = x + nx * inset, pz = z + nz * inset;
      const rec = kit.placePiece(piece, px, pz, { rot, noCollide: id === 'cat_chain_hanging' || id === 'cat_debris_b' });
      if (id === 'cat_statue_weeping') { const a = rec.anchor('light_1'); if (a) lights.push({ x: a.x, y: a.y + 0.3, z: a.z, color: lightColor, intensity: 9, distance: 5, flicker: 0.3, priority: 0.5 }); }
      used.add(cellKey(i, j)); props++;
    }
  }

  // ------------------------------------------------------------------ water surface
  const wmat = makeWaterMaterial();
  const water = waterMesh(waterQuads, wmat);
  if (water) ctx.group.add(water);

  return {
    lights, flames, cracked, water, waterMat: wmat, stairRecs,
    update(dt) {
      WATER_TIME.value += dt;
      const m = wmat.normalMap;
      if (m) { m.offset.x += wmat.userData.flow[0] * dt; m.offset.y += wmat.userData.flow[1] * dt; }
    },
    dispose() { wmat.normalMap?.dispose(); wmat.dispose(); water?.geometry.dispose(); },
  };
}
