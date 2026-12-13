// Schauplatz-Baukasten (Weltkonzept Ardun 6a): baut aus einem Eintrag in src/data/sites.js ein eigenes Gebiet.
// Gemeinsam: ebener Boden mit Splat-Farben, unregelmäßige Grenze (Felsen oder Wald), Ankunft im Süden mit Weg zur
// Mitte, Wegweiser (regions.js), Himmel, Lichtstimmung des Bioms. Die Vorlage (quarry, hermitage, moor, gorge,
// barrows, abbey) setzt die Kulisse und die Landmarken (built.landmarks), an denen Quests ihre Objekte aufstellen.
// Gegner: SPAWN_PLANS[id] aus den `packs` des Eintrags (world/spawns.js). Norden = −Z, die Kamera schaut von Süden.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { NavGrid } from '../nav.js';
import { SplatPainter, buildGround, buildSky, makeNoise2D, smoothstep } from '../terrain.js';
import { loadKit, cloneNode, PROPS_GLB, TOWN_GLB, FIELDS_GLB } from '../../worldsys/common.js';
import { BIOME_PALETTES, makeMinimap } from './provinceZone.js';
import { SITES } from '../../data/sites.js';
import { maw } from './siteMaw.js';

const PI = Math.PI, TAU = PI * 2;
const SIZE = 128, MIN = -SIZE / 2;
const R = 44;                       // Radius der begehbaren Fläche
export const ARRIVAL = { x: 0, z: 38 };

/** Gebietsmodul für einen Schauplatz (main.js registriert eines je Eintrag in SITES). */
export function siteModule(id) {
  const def = SITES[id];
  const pal = BIOME_PALETTES[def.biome] || BIOME_PALETTES.default;
  return {
    id,
    name: def.name,
    subtitle: '',
    music: 'greyfields',
    ambience: 'greyfields',
    footstep: def.footstep || 'grass',
    palette: pal,
    async build(ctx) {
      const tt = (k, fb) => { const v = G.t?.(k); return v && v !== k ? v : fb; };
      this.name = tt(`areas.${id}`, def.name);
      this.subtitle = tt(`areas_sub.${id}`, '');
      await Promise.all([loadKit(PROPS_GLB), loadKit(FIELDS_GLB), loadKit(TOWN_GLB), TEMPLATES[def.template].prepare?.()]);
      await ctx.progress?.(0.2, '…');
      return buildSite(id, def, pal, ctx);
    },
  };
}

async function buildSite(id, def, pal, ctx) {
  const { group, rng } = ctx;
  const noise = makeNoise2D(rng);
  const nav = new NavGrid({ minX: MIN, minZ: MIN, maxX: -MIN, maxZ: -MIN, cell: 0.5 });
  const splat = new SplatPainter(256, MIN, MIN, SIZE);
  const lights = [];
  const L = {};                       // Landmarken
  const tmpl = TEMPLATES[def.template];

  // Grenze: Vorlage kann eine eigene Form liefern (Klamm), sonst ein unregelmäßiges Rund
  const edge = tmpl.edge?.(rng) || Array.from({ length: 32 }, (_, i) => {
    const a = (i / 32) * TAU, r = R + noise(Math.cos(a) * 2, Math.sin(a) * 2) * 4;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });
  nav.keepInsidePolygon(edge);

  // ------------------------------------------------------------------ Werkzeuge der Vorlagen
  const api = {
    rng, nav, splat, group, L, lights, noise,
    /** Kit-Stück setzen; block = Radius, der nicht begehbar ist. */
    put(name, x, z, o = {}) {
      const kit = o.kit || (/^(house|forge|anvil|weapon_rack|merchant|healer_hut|campfire|well$|banner_pole|lamp_post|bench|haycart|barrels_stack|sacks|fence_town|woodpile|notice_board|palisade|town_)/.test(name) ? TOWN_GLB
        : /^(barrel|crate|urn|bone_pile|fence_wood|chest|shrine_|brazier|torch|candles|portal_ring|lever|door_wood)/.test(name) ? PROPS_GLB : FIELDS_GLB);
      const n = cloneNode(name, kit);
      if (!n) return null;
      n.position.set(x, o.y || 0, z);
      n.rotation.y = o.rot ?? rng.range(0, TAU);
      const s = o.scale ?? 1;
      if (Array.isArray(s)) n.scale.set(s[0], s[1], s[2]); else n.scale.setScalar(s);
      n.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      group.add(n);
      if (o.block) nav.blockCircle(x, z, o.block);
      return n;
    },
    /** Baum oder Pflanze aus assets/nature (asynchron, landet im Gebiet). */
    tree(asset, x, z, scale = 1, block = 0.7) {
      if (block) nav.blockCircle(x, z, block);
      return G.nature?.spawnAsset?.(asset, x, z, { parent: group, local: true, scale, rot: rng.range(0, TAU) });
    },
    light(x, z, o = {}) { lights.push({ x, y: o.y ?? 1.5, z, color: o.color ?? 0xffb257, intensity: o.intensity ?? 22, distance: o.distance ?? 11, flicker: o.flicker ?? 0.12, priority: 0.5 }); },
    /** Flaches Wasser (Tümpel, Bach): nicht begehbar. */
    water(pts, color = 0x1d3a44) {
      const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
      const geo = new THREE.ShapeGeometry(shape).rotateX(-PI / 2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.88 }));
      mesh.position.y = 0.04;
      mesh.receiveShadow = true;
      group.add(mesh);
      nav.blockPolygon(pts);
      splat.fill(1, (x, z) => (pointIn(pts, x, z, 2.2) ? 0.9 : 0));
      return mesh;
    },
    blob(cx, cz, r, n = 12) {
      return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU, rr = r * (0.75 + 0.35 * (noise(cx * 0.1 + Math.cos(a), cz * 0.1 + Math.sin(a)) * 0.5 + 0.5));
        return { x: cx + Math.cos(a) * rr, z: cz + Math.sin(a) * rr };
      });
    },
    road(pts, w = 3.4) { splat.polyline(2, pts, w, 1.1, 0.9); },
  };

  // Grundfarben: Gras mit Rauschen, Weg von der Ankunft zur Mitte
  splat.fill(0, (x, z) => smoothstep(0.3, 0.75, noise(x * 0.05, z * 0.05) * 0.5 + 0.5) * 0.9);
  api.road([{ x: ARRIVAL.x, z: ARRIVAL.z + 6 }, { x: 2, z: 20 }, { x: 0, z: 4 }], 3.6);

  tmpl.build(api);
  L.arrival = { ...ARRIVAL };
  if (!L.signpost) L.signpost = { x: ARRIVAL.x + 3.4, z: ARRIVAL.z - 2.5 };

  // Rand: Felsen oder Wald hinter der Grenze
  const ring = tmpl.ring || 'cliff';
  edge.forEach((p, i) => {
    const a = tmpl.out ? tmpl.out(p) : Math.atan2(p.z, p.x), out = 3.5;
    const x = p.x + Math.cos(a) * out, z = p.z + Math.sin(a) * out;
    if (ring === 'cliff') api.put(i % 2 ? 'cliff_rock_a' : 'cliff_rock_b', x, z, { scale: rng.range(2.2, 2.9), rot: a + PI / 2 });
    else {
      const set = ring === 'dead' ? ['dead_1', 'dead_2', 'twisted_1', 'twisted_2', 'twisted_3'] : ['oak_1', 'oak_2', 'birch_1', 'pine_1', 'pine_2', 'maple_2'];
      for (const k of [0, 1]) api.tree(rng.pick(set), x + Math.cos(a) * k * 5 + rng.range(-2, 2), z + Math.sin(a) * k * 5 + rng.range(-2, 2), rng.range(0.9, 1.25), 0);
    }
  });

  const ground = buildGround({ minX: MIN, minZ: MIN, size: SIZE, segments: 110, splat, height: () => 0, tints: pal.tints, tile: 4, meadow: pal.meadow });
  group.add(ground);
  const sky = buildSky({ horizon: pal.fog || 0x2b2d32, zenith: 0x080b12, moonDir: pal.skyMoonDir || pal.moonDir || [-0.55, 0.65, 0.55], moonColor: pal.moonColor || 0xdfe6ff });
  if (sky) group.add(sky);

  // Ankunft und Wegweiser frei halten
  nav.openCircle(ARRIVAL.x, ARRIVAL.z, 3);

  const zones = Object.entries(L).map(([k, p]) => ({ id: k, x: p.x, z: p.z, r: p.r || 6, tags: ['landmark', ...(p.tags || [])] }));
  return {
    nav,
    spawn: { x: ARRIVAL.x, z: ARRIVAL.z, rot: PI },
    entrances: [],
    waypoints: [],
    zones,
    landmarks: L,
    site: id,
    lightSources: lights,
    surfaceAt: (x, z) => { const s = splat.sample(x, z); return s.road > 0.45 ? 'stone' : s.grass > 0.4 ? 'grass' : 'dirt'; },
    splat,
    minimap: makeMinimap(splat, nav),
  };
}

function pointIn(pts, x, z, pad = 0) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  if (inside || !pad) return inside;
  return pts.some((p) => Math.hypot(p.x - x, p.z - z) < pad);
}

// ================================================================================================================
// Vorlagen
// ================================================================================================================
const TEMPLATES = {
  maw,                    // Stromschlund (eigene Datei)
  // Steinbruch Hallgrub: Bruchwände im Norden, Bauhütte der Ersten im Westen, unvollendeter Siegelstein in der Mitte
  quarry: {
    ring: 'cliff',
    build(a) {
      const { put, rng, L, splat } = a;
      splat.circle(1, 0, -10, 30, 0.95, 0.4);
      // Bruchwände: ein Bogen großer Felsen
      for (let i = 0; i <= 12; i++) {
        const t = i / 12, ang = PI + 0.15 + t * (PI - 0.3), r = 30 + Math.sin(t * 9) * 2;
        put(i % 2 ? 'cliff_rock_a' : 'cliff_rock_b', Math.cos(ang) * r, Math.sin(ang) * r, { scale: [3.2, rng.range(3.4, 4.4), 3.2], rot: ang + PI / 2, block: 5 });
      }
      // Bauhütte
      put('farmhouse_ruin_b', -20, 2, { rot: PI / 2, block: 4.5 });
      put('anvil', -14.5, 6, { rot: 0.3, block: 0.8 });
      put('weapon_rack', -16, 9.5, { rot: 0.1, block: 0.8 });
      put('woodpile', -24, 9, { rot: 0, block: 1.4 });
      put('campfire', -12, 11, { rot: 0, block: 1 });
      a.light(-12, 11, { intensity: 26 });
      put('crate', -17.5, 12, { block: 0.6 }); put('barrel', -18.6, 12.8, { block: 0.5 });
      // Steinblöcke, Karren, Werkzeug
      for (let i = 0; i < 14; i++) {
        const x = rng.range(-22, 22), z = rng.range(-24, 6);
        if (Math.hypot(x, z + 10) < 6 || Math.hypot(x + 18, z - 5) < 9) continue;
        put(rng.pick(['rock_c', 'rock_d', 'rock_e', 'rock_b']), x, z, { scale: rng.range(1.1, 1.8), block: 1.2 });
      }
      put('cart_broken', 12, 6, { rot: -0.6, block: 1.6 });
      put('sacks', 14.5, 9, { block: 0.6 });
      // unvollendeter Siegelstein (Mitte)
      put('rock_a', 0, -12, { scale: [1.6, 2.4, 1.2], rot: 0.2, block: 1.6 });
      a.road([{ x: 0, z: 4 }, { x: -10, z: 8 }, { x: -18, z: 6 }], 3);
      L.floor = { x: 4, z: -14 }; L.ledge = { x: 22, z: -2 }; L.yard = { x: -6, z: 16 };
      L.face1 = { x: -16, z: -20 }; L.face2 = { x: 15, z: -21 }; L.lodge = { x: -15, z: 4 }; L.sealBlock = { x: 0, z: -9 };
    },
  },

  // Ulreks Klause am Wendelbach: Wald, ein Bach von West nach Ost mit Furt, die Hütte am Quelltopf im Norden
  hermitage: {
    ring: 'forest',
    build(a) {
      const { put, rng, L } = a;
      // Bach mit Furt bei x ≈ 0..4
      const bank = (x0, x1) => {
        const top = [], bot = [];
        for (let x = x0; x <= x1; x += 4) { const z = 6 + Math.sin(x * 0.12) * 3; top.push({ x, z: z - 1.6 }); bot.unshift({ x, z: z + 1.6 }); }
        return [...top, ...bot];
      };
      a.water(bank(-48, -2), 0x23434c);
      a.water(bank(6, 48), 0x23434c);
      put('road_stones', 2, 6, { rot: 0, scale: 1.2 });
      // Quelltopf und Klause
      a.water(a.blob(-6, -16, 3.2), 0x1f3e48);
      put('house_c', 8, -18, { rot: -0.4, block: 4.2 });
      put('fence_town', 3, -10, { rot: 0.1 });
      put('woodpile', 13, -12, { rot: 0.4, block: 1.3 });
      put('bench', 2, -14, { rot: PI / 2, block: 0.6 });
      put('lamp_post', 1, -11, { rot: 0, block: 0.3 });
      a.light(1, -11, { y: 2.6, intensity: 18 });
      for (let i = 0; i < 26; i++) {
        const x = rng.range(-38, 38), z = rng.range(-36, 30);
        if (Math.abs(z - 6) < 5 || Math.hypot(x - 2, z + 14) < 14 || Math.hypot(x, z - 30) < 10 || Math.abs(x - 2) < 4) continue;
        a.tree(rng.pick(['oak_1', 'oak_2', 'oak_3', 'birch_1', 'birch_2', 'maple_1']), x, z, rng.range(0.85, 1.15));
      }
      for (let i = 0; i < 18; i++) a.tree(rng.pick(['fern', 'bush', 'bush_flowers', 'flowers_a', 'mushroom']), rng.range(-36, 36), rng.range(-34, 30), 1, 0);
      a.road([{ x: 2, z: 10 }, { x: 2, z: 2 }, { x: 0, z: -10 }], 2.6);
      L.ford = { x: 8, z: 14 }; L.grove = { x: -22, z: -12 };
      // Werkstatt vor der Hütte: Mitte, Blick „hinein“ (zum Quelltopf) und seitlich
      L.workshop = { x: -1.5, z: -13, ix: -0.6, iz: -0.8, lx: 0.8, lz: -0.6 };
    },
  },

  // Das Welkmoor: Tümpel, Bohlenweg, tote Bäume; auf einer Insel in der Mitte ein Steinkreis mit dem Knoten
  moor: {
    ring: 'dead',
    build(a) {
      const { put, rng, L } = a;
      a.splat.fill(0, () => 0.15);
      for (const [x, z, r] of [[-20, -8, 7], [-28, 12, 6], [18, -14, 8], [26, 8, 6], [-8, -28, 5], [10, 20, 4]]) a.water(a.blob(x, z, r), 0x1c2a22);
      for (let i = 0; i < 22; i++) {
        const x = rng.range(-38, 38), z = rng.range(-36, 30);
        if (Math.hypot(x, z + 6) < 9 || Math.abs(x - 1) < 3) continue;
        a.tree(rng.pick(['dead_1', 'dead_2', 'dead_3', 'twisted_1', 'twisted_2']), x, z, rng.range(0.8, 1.2));
      }
      for (let i = 0; i < 16; i++) put(rng.pick(['bush_dead_a', 'bush_dead_b', 'bones_scatter', 'grass_tuft_b']), rng.range(-36, 36), rng.range(-34, 30), {});
      for (let k = 0; k < 7; k++) { const ang = k / 7 * TAU; put('rock_e', Math.cos(ang) * 6.5, -6 + Math.sin(ang) * 6.5, { scale: [0.9, 1.9, 0.9], block: 0.9 }); }
      put('wayside_shrine', -4, 18, { rot: 0.2, block: 0.9 });
      put('grave_cross_b', 6, 24, {}); put('grave_cross_a', -9, 26, {});
      a.road([{ x: 1, z: 20 }, { x: -2, z: 6 }, { x: 0, z: -2 }], 2.4);
      L.node = { x: 0, z: -6 }; L.westPools = { x: -18, z: 2 }; L.eastPools = { x: 16, z: -2 }; L.causeway = { x: 2, z: 14 };
    },
  },

  // Die Rabenklamm: ein enger Felsgang von Süd nach Nord, oben ein Kessel mit dem Knoten
  gorge: {
    ring: 'cliff',
    // Gang (Breite ~14–20 m) von Süd nach Nord, oben ein Kessel um (0, −28) mit 16 m Radius
    edge() {
      const pts = [];
      for (let z = 44; z >= -14; z -= 4) pts.push({ x: 8 + Math.sin(z * 0.15) * 2.5, z });
      for (let k = 0; k <= 14; k++) { const f = 0.85 - k / 14 * (PI + 1.7); pts.push({ x: Math.cos(f) * 16, z: -28 + Math.sin(f) * 16 }); }
      for (let z = -14; z <= 44; z += 4) pts.push({ x: -8 + Math.sin(z * 0.15 + 1.2) * 2.5, z });
      return pts;
    },
    /** Richtung nach außen für die Randfelsen. */
    out(p) { return p.z > -16 ? (p.x > 0 ? 0 : PI) : Math.atan2(p.z + 28, p.x); },
    build(a) {
      const { put, rng, L } = a;
      a.splat.fill(1, () => 0.6);
      for (let i = 0; i < 10; i++) put(rng.pick(['rock_a', 'rock_c', 'rock_d', 'bones_scatter', 'log_fallen']), rng.range(-3.5, 3.5), rng.range(-10, 30), { scale: rng.range(0.6, 1.1), block: 0.6 });
      for (let i = 0; i < 6; i++) put(rng.pick(['tree_dead_a', 'tree_dead_c', 'tree_dead_e']), rng.range(-12, 12), rng.range(-38, -20), { block: 0.7 });
      L.signpost = { x: 3, z: 35 };
      L.node = { x: 0, z: -30 }; L.narrows = { x: 0, z: 16 }; L.bend = { x: 0, z: -10 };
    },
  },

  // Die Hügelgräber: Grabhügel im Rund, ein Steinkreis in der Mitte, ein Grabhaus im Norden
  barrows: {
    ring: 'cliff',
    build(a) {
      const { put, rng, L } = a;
      for (const [x, z, s] of [[-22, -6, 3], [-16, 16, 2.4], [22, -10, 3.2], [18, 14, 2.6], [-8, -26, 2.8], [12, -28, 2.4]]) {
        put('grave_mound', x, z, { scale: [s, s * 0.9, s], block: s * 1.4 });
        for (let k = 0; k < 3; k++) put(rng.pick(['gravestone_a', 'gravestone_c', 'gravestone_e', 'grave_cross_a']), x + rng.range(-4, 4), z + s * 2 + rng.range(0, 2), { rot: rng.range(-0.3, 0.3) });
      }
      for (let k = 0; k < 9; k++) { const ang = k / 9 * TAU; put('rock_e', Math.cos(ang) * 8, -2 + Math.sin(ang) * 8, { scale: [1.1, 2.6, 1.1], rot: ang, block: 1.1 }); }
      put('mausoleum', 0, -34, { rot: 0, block: 5 });
      for (const x of [-5, 5]) { put('brazier', x, -27, { rot: 0, block: 0.7 }); a.light(x, -27, { y: 1.4 }); }
      put('iron_fence', -10, 24, { rot: 0.1 }); put('iron_fence', 10, 24, { rot: -0.1 });
      a.road([{ x: 0, z: 4 }, { x: 0, z: -26 }], 2.6);
      L.node = { x: 0, z: -2 }; L.barrowWest = { x: -16, z: 2 }; L.barrowEast = { x: 16, z: 2 }; L.mausoleum = { x: 0, z: -24 };
    },
  },

  // Ordenshaus Stillfurt: Kapelle des Ordens im Norden, Hof mit Mauer, westlich der kleine Stillschrein
  abbey: {
    ring: 'forest',
    build(a) {
      const { put, rng, L } = a;
      a.splat.circle(2, 0, -6, 14, 0.9, 0.4);
      put('chapel_nave', 0, -24, { rot: 0, block: 6 });
      put('chapel_tower', 0, -33, { rot: 0, block: 4 });
      put('chapel_apse', 0, -16, { rot: 0 });
      for (let k = 0; k < 7; k++) { const x = -16 + k * 5.3; if (Math.abs(x) < 4) continue; put('graveyard_wall', x, 6, { rot: 0, block: 1.2 }); }
      put('graveyard_gate', 0, 6.2, { rot: 0 });
      for (const x of [-16.5, 16.5]) for (let k = 0; k < 4; k++) put('graveyard_wall', x, 2 - k * 5.3, { rot: PI / 2, block: 1.2 });
      for (const x of [-6, 6]) { put('brazier', x, -10, { rot: 0, block: 0.7 }); a.light(x, -10); }
      put('banner_pole', -9, -4, { rot: 0, block: 0.4 }); put('banner_pole', 9, -4, { rot: 0, block: 0.4 });
      put('well', 10, -14, { rot: 0.3, block: 1.4 });
      put('bench', -10, -12, { rot: PI / 2, block: 0.6 });
      // Stillschrein westlich vor der Mauer
      put('wayside_shrine', -28, -14, { rot: 0.4, block: 1 });
      put('candles_cluster', -26.5, -12.5, {});
      a.light(-27, -13, { color: 0xbfd8ff, intensity: 12 });
      for (let i = 0; i < 16; i++) {
        const x = rng.range(-38, 38), z = rng.range(-36, 30);
        if (Math.abs(x) < 22 && z > -40 && z < 12) continue;
        if (Math.hypot(x + 27, z + 13) < 7 || Math.abs(x) < 5) continue;
        a.tree(rng.pick(['pine_1', 'pine_2', 'birch_2']), x, z, rng.range(0.9, 1.2));
      }
      a.road([{ x: 0, z: 10 }, { x: 0, z: -12 }], 3.2);
      a.road([{ x: -2, z: 20 }, { x: -24, z: -10 }], 2.2);
      L.court = { x: 0, z: -4 }; L.stone1 = { x: -9, z: 0 }; L.stone2 = { x: 9, z: 0 }; L.stone3 = { x: 0, z: -9 };
      L.shrine = { x: -28, z: -10 }; L.register = { x: -24.5, z: -11.5 };
    },
  },
};
