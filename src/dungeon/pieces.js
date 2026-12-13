// Verzeichnis aller Bauteile: Bausätze (env_*.glb), Requisiten ("p:…"), Dorfteile ("v:…") und Selbstgeformtes ("f:…").
// Geladen wird nur, was ein Dungeon braucht: await needPieces(ids), danach liefert getPiece(id) alles fürs Bauen.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { EnvLibrary } from '../world/props.js';
import { FORGED } from './decor.js';
import { Pen, lin } from './forge.js';
import { Sinks, rngAt } from './mesh.js';
import { material } from './materials.js';
import { theme, plain, wallStyle } from './themes/index.js';
import { cutoutMaterial } from '../render/occlusion.js';

export const GROUPS = { stein: 'Säulen und Stein', kristall: 'Kristall, Eis, Erz', natur: 'Natur', grab: 'Gräber und Knochen', holz: 'Bauholz', lager: 'Vorräte', moebel: 'Möbel', technik: 'Technik und Werkzeug', licht: 'Licht', schatz: 'Kostbares', haengend: 'Hängendes', gross: 'Große Bauten' };
const KITS = {
  cat: ['assets/models/env_catacombs.glb', {
    stein: { cat_pillar: 'Gruftpfeiler', cat_debris_a: 'Schutt', cat_debris_b: 'Flacher Schutt', cat_arch: 'Steinbogen', cistern_pillar_broken: 'Geborstener Pfeiler', cistern_platform: 'Rundes Podest' },
    grab: { sarcophagus_a: 'Sarkophag', sarcophagus_b: 'Sarkophag, verziert', coffin_open: 'Offener Sarg', cat_statue_weeping: 'Weinende Statue' },
    haengend: { cat_chain_hanging: 'Hängende Ketten' }, technik: { cat_grate: 'Abflussgitter', cistern_pipe_outlet: 'Rohrauslass' }, gross: { cistern_wall_segment: 'Zisternenwand', cat_stairs_up: 'Treppe nach oben', cat_stairs_down: 'Treppe nach unten' },
    _: { cat_wall_straight: '', bone_wall: '', cat_niche_candles: '', cat_floor_a: '', cat_floor_b: '', cat_floor_c: '' },
  }],
  hol: ['assets/models/env_hollow.glb', {
    natur: { rock_cave_a: 'Höhlenfels', rock_cave_b: 'Höhlenfels, hoch', rock_cave_c: 'Höhlenfels, breit', rock_cave_d: 'Felsnadel', rock_cave_e: 'Felsriegel', rock_cave_f: 'Felsblock', stalagmite_a: 'Stalagmit, groß', stalagmite_b: 'Stalagmiten', stalagmite_c: 'Stalagmiten, klein' },
    kristall: { obsidian_spike_a: 'Obsidiandorn', obsidian_spike_b: 'Obsidiandornen' }, grab: { skull_pile: 'Schädelhaufen', slag_pile: 'Schlackehaufen' }, haengend: { bone_cage_hanging: 'Knochenkäfig' },
    licht: { chain_brazier: 'Kettenfeuer', throne_brazier_giant: 'Riesige Feuerschale' }, gross: { demon_pillar: 'Dämonensäule', hollow_gate: 'Höllentor', throne: 'Ascheknochen-Thron', throne_pillar_broken: 'Geborstene Thronsäule', bridge_stone: 'Steinbrücke', hollow_stairs_down: 'Höhlentreppe' },
  }],
  bel: ['assets/models/env_belltower.glb', { stein: { rubble_a: 'Trümmer', rubble_b: 'Trümmerfeld', tower_pillar: 'Turmpfeiler' }, technik: { rope_coil: 'Seilrolle', small_bell_a: 'Glocke', small_bell_b: 'Gestürzte Glocke' }, holz: { tower_rafter_beams: 'Gestürzte Balken' }, licht: { tower_candles: 'Kerzentisch' } }],
  pro: ['assets/models/env_props.glb', { lager: { barrel: 'Fass', crate: 'Kiste' }, schatz: { urn_a: 'Urne', urn_b: 'Bauchige Urne', chest_normal: 'Truhe', chest_ornate: 'Verzierte Truhe', chest_cursed: 'Verfluchte Truhe' }, grab: { bone_pile: 'Knochenhaufen' }, licht: { torch_wall: 'Wandfackel', torch_standing: 'Standfackel', brazier: 'Feuerschale', candles_cluster: 'Kerzen' }, holz: { fence_wood: 'Holzzaun' }, gross: { portal_ring: 'Portalring' }, _: { lever: '', shrine_base: '', stairs_down_marker: '', stairs_up_marker: '' } }],
  fie: ['assets/models/env_fields.glb', {
    natur: { tree_dead_a: 'Toter Baum', tree_dead_c: 'Toter Baum, schlank', tree_dead_e: 'Toter Baum, klein', stump_a: 'Baumstumpf', stump_b: 'Hoher Stumpf', log_fallen: 'Gestürzter Stamm', rock_b: 'Fels, klein', rock_c: 'Flacher Fels', rock_d: 'Stehender Fels', rock_e: 'Felsgruppe', bush_dead_a: 'Dürrer Busch', grass_tuft_a: 'Gras', grass_tuft_b: 'Hohes Gras', thorn_wall: 'Dornenwall' },
    stein: { ruin_wall_a: 'Ruinenmauer', ruin_wall_b: 'Ruinenmauer, hoch', ruin_corner: 'Ruinenecke', well_ruined: 'Verfallener Brunnen', wayside_shrine: 'Bildstock' },
    grab: { gravestone_a: 'Grabplatte', gravestone_b: 'Grabstein', gravestone_c: 'Grabstele', gravestone_e: 'Breiter Grabstein', grave_cross_b: 'Grabkreuz', grave_mound: 'Grabhügel', bones_scatter: 'Verstreute Knochen' }, holz: { signpost: 'Wegweiser', cart_broken: 'Zerbrochener Karren' }, gross: { mausoleum: 'Mausoleum', crypt_entrance: 'Gruftzugang', iron_fence: 'Eisenzaun' },
  }],
};
const PROPS = {
  moebel: 'Bookcase_2:Bücherregal Cabinet:Schrank Table_Large:Großer_Tisch Chair_1:Stuhl Stool:Hocker Bench:Bank Bed_Twin1:Bett Bed_Twin2:Bett,_schlicht Nightstand_Shelf:Nachttisch Shelf_Arch:Wandregal Shelf_Simple:Schlichtes_Regal Shelf_Small_Bottles:Regal_mit_Flaschen BookStand:Lesepult Peg_Rack:Hakenleiste Banner_1:Banner Banner_2:Langes_Banner Dummy:Übungspuppe',
  lager: 'Barrel:Holzfass Barrel_Apples:Apfelfass Barrel_Holder:Fasslager Crate_Metal:Beschlagene_Kiste Crate_Wooden:Holzkiste FarmCrate_Empty:Leere_Stiege Bag:Sack Pouch_Large:Beutel Bucket_Metal:Eimer Bucket_Wooden_1:Holzeimer Pot_1:Topf Bottle_1:Flasche',
  technik: 'Anvil:Amboss Anvil_Log:Amboss_auf_Stamm Workbench:Werkbank Workbench_Drawers:Werkbank_mit_Laden WeaponStand:Waffenständer Whetstone:Schleifstein Pickaxe_Bronze:Spitzhacke Axe_Bronze:Axt Sword_Bronze:Schwert Shield_Wooden:Holzschild Cauldron:Kessel Cage_Small:Käfig Chain_Coil:Kettenrolle Rope_1:Seil Rope_2:Seilbund',
  licht: 'CandleStick:Kerzenhalter CandleStick_Stand:Kerzenständer CandleStick_Triple:Dreiarmiger_Leuchter Candle_1:Kerze Candle_2:Dicke_Kerze Lantern_Wall:Wandlaterne Torch_Metal:Eisenfackel', haengend: 'Chandelier:Kronleuchter',
  schatz: 'Chest_Wood:Holztruhe Coin_Pile:Münzhaufen Coin_Pile_2:Großer_Münzhaufen Chalice:Kelch Key_Gold:Goldschlüssel Key_Metal:Eisenschlüssel Vase_2:Vase Vase_4:Hohe_Vase Vase_Rubble_Medium:Scherben Potion_1:Trank Potion_2:Runder_Trank Potion_4:Schlanker_Trank Scroll_1:Schriftrolle Scroll_2:Offene_Schriftrolle Book_5:Buch Book_7:Dickes_Buch Book_Stack_1:Bücherstapel Book_Stack_2:Hoher_Bücherstapel BookGroup_Medium_1:Buchreihe',
};
const VILLAGE = { natur: 'Prop_Vine1:Ranke Prop_Vine2:Ranke,_breit Prop_Vine4:Ranke,_lang Prop_Vine5:Ranke,_dicht Prop_Vine6:Ranke,_schmal Prop_Vine9:Ranke,_Ecke', holz: 'Prop_WoodenFence_Single:Lattenzaun Prop_Wagon:Wagen Prop_Support:Balkenstütze', stein: 'Prop_Brick1:Ziegel Prop_Brick3:Ziegelhaufen', technik: 'Prop_MetalFence_Simple:Metallzaun Prop_MetalFence_Ornament:Zierzaun' };

/** id → { id, name, group, kind: 'kit'|'file'|'forge', src } */
export const PIECES = new Map();
for (const k in KITS) for (const g in KITS[k][1]) for (const id in KITS[k][1][g]) PIECES.set(id, { id, name: KITS[k][1][g][id], group: g === '_' ? null : g, kind: 'kit', src: KITS[k][0] });
for (const [pre, dir, T] of [['p:', 'assets/props/models/', PROPS], ['v:', 'assets/village/models/', VILLAGE]]) for (const g in T) for (const e of T[g].split(' ')) { const [f, n] = e.split(':'); PIECES.set(pre + f, { id: pre + f, name: n.replace(/_/g, ' '), group: g, kind: 'file', src: `${dir}${f}.gltf` }); }
for (const k in FORGED) PIECES.set('f:' + k, { id: 'f:' + k, name: FORGED[k].name, group: FORGED[k].group, kind: 'forge', def: FORGED[k] });
/** Kennungen, die Bausätze anders nennen. */
const ALIAS = { barrels_stack: 'p:Barrel_Holder', sacks: 'p:Bag', woodpile: 'log_fallen', banner_pole: 'p:Banner_2', waypoint_stone: 'f:obelisk', throne_brazier_giant: 'throne_brazier_giant', anvil: 'p:Anvil' };
export const pieceId = (id) => (PIECES.has(id) ? id : ALIAS[id] || null);

// ------------------------------------------------------------------------------------------------ Laden
const libs = new Map(), ready = new Map(), FLAME = /torch_(wall|standing)|^brazier$|chain_brazier|brazier_giant|candles_cluster|tower_candles|niche_candles/;
/** Flammen der Requisiten: Höhe, Größe, Versatz nach vorn. */
const FIRE = { 'p:CandleStick': [[0, 0.36, 0]], 'p:CandleStick_Stand': [[0, 1.6, 0]], 'p:CandleStick_Triple': [[0, 0.42, 0]], 'p:Candle_1': [[0, 0.2, 0]], 'p:Candle_2': [[0, 0.16, 0]], 'p:Torch_Metal': [[0, 0.62, 0]], 'p:Lantern_Wall': [[0, 0, 0.2]] };
/** Möbel an der Wand: so tief steht das Teil vor der Wandfläche. */
const _b = new THREE.Box3(), _m = new THREE.Matrix4();
async function loadOne(id) {
  const p = PIECES.get(id); if (!p || ready.has(id)) return;
  if (p.kind === 'forge') { const d = p.def; ready.set(id, { id, name: p.name, def: d, forge: true, size: [d.b ? d.b[0] * 2 : d.r ? d.r * 2 : 1.4, d.h || 1, d.b ? d.b[1] * 2 : d.r ? d.r * 2 : 1.4], y0: 0, top: !!d.top, colliders: d.blocks ? d.blocks.map(([x, z, r]) => ({ type: 'circle', x, z, r })) : d.b ? [{ type: 'box', x: 0, z: 0, hw: d.b[0], hd: d.b[1], rot: 0 }] : d.r ? [{ type: 'circle', x: 0, z: 0, r: d.r }] : [], lights: d.light ? [{ p: [0, d.light.y, 0], color: d.light.color, k: d.light.k }] : [], flames: d.flame ? [{ p: [0, d.flame.y, 0], s: d.flame.s }] : [] }); return; }
  let raw;
  if (p.kind === 'kit') {
    if (!libs.has(p.src)) libs.set(p.src, G.assets.loadGLB(p.src).then((g) => new EnvLibrary([g])));
    raw = (await libs.get(p.src)).piece(id);
  } else {
    const g = await G.assets.loadGLB(p.src, { force: true }), root = g.scene, parts = []; root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.isMesh) { const geo = o.matrixWorld.equals(_m.identity()) ? o.geometry : G.assets.markShared(o.geometry.clone().applyMatrix4(o.matrixWorld)); for (const mat of Array.isArray(o.material) ? o.material : [o.material]) parts.push({ geo, mat, glow: false }); } });
    raw = { parts, colliders: null, lights: [], extras: {} };
  }
  if (!raw) { console.warn('[dungeon] Teil fehlt:', id); return; }
  _b.makeEmpty(); for (const q of raw.parts) { q.geo.computeBoundingBox(); _b.union(q.geo.boundingBox); }
  const s = [_b.max.x - _b.min.x, _b.max.y - _b.min.y, _b.max.z - _b.min.z], fl = FIRE[id];
  let col = raw.colliders; if (!col) { const c = [(_b.max.x + _b.min.x) / 2, (_b.max.z + _b.min.z) / 2]; col = s[1] < 0.45 || Math.max(s[0], s[2]) < 0.4 || /Vine|Banner|Chandelier|Lantern|Shelf_|Peg/.test(id) ? [] : [{ type: 'box', x: c[0], z: c[1], hw: s[0] / 2, hd: s[2] / 2, rot: 0 }]; }
  const lights = fl ? fl.map((q) => ({ p: q, color: '#ffb050', k: 0.55 })) : (raw.lights || []).map((l) => ({ p: l.p, color: l.color, k: l.intensity * 0.75, d: l.distance }));
  ready.set(id, { id, name: p.name, parts: raw.parts, size: s, box: _b.clone(), y0: _b.min.y, top: /chain_hanging|cage_hanging|Chandelier/.test(id), colliders: col, lights, flames: fl ? fl.map((q) => ({ p: q, s: 0.16 })) : FLAME.test(id) ? lights.map((l) => ({ p: l.p, s: /giant/.test(id) ? 2.2 : /brazier/.test(id) ? 1 : /torch/.test(id) ? 0.55 : 0.2 })) : [] });
}
export async function needPieces(ids) { await Promise.all([...new Set([...ids].map(pieceId))].filter(Boolean).map((id) => loadOne(id).catch((e) => console.warn('[dungeon] Teil', id, e)))); }
export const getPiece = (id) => ready.get(pieceId(id)) || null;

// ------------------------------------------------------------------------------------------------ Zeichnen
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _s = new THREE.Vector3(), M = new THREE.Matrix4();
/** Teil in die Sammelnetze zeichnen. o: { theme, layer, cut (löst sich vor dem Helden auf), room (Raumhöhe), tint, sy } */
export function drawPiece(sinks, id, x, y, z, rot = 0, s = 1, o = {}) {
  const p = getPiece(id); if (!p) return false; const layer = o.layer || 'decor';
  if (p.forge) {
    const t = o.theme || theme('gruft'), st = plain({ spec: t.frame || wallStyle(t).spec, m: t.frame?.m || wallStyle(t).m || 'stone' });
    const c = { pen: (kind) => new Pen(sinks.get(layer, material(kind || 'stone', !!o.cut)), x, y, z, rot, s), rng: rngAt(x, 2, z), spec: st.spec, m: st.m || 'stone', glow: t.leaf?.glow || st.spec.glow || (wallStyle(t).spec.glow), room: (o.room || t.height) / s };
    if (c.spec.t === 'glb') c.spec = c.spec.like; p.def.draw(c); return true;
  }
  M.compose(_p.set(x, y, z), _q.setFromAxisAngle(_up, rot), _s.set(s, s * (o.sy || 1), s));
  for (const q of p.parts) { const mat = o.cut && !q.glow ? cutoutMaterial(q.mat) : q.mat; sinks.get(layer, mat).add(q.geo, M, o.tint); }
  return true;
}
/** Eigenständige Gruppe (Vorschau, bewegliche Teile, Truhen-Ersatz). */
export function pieceGroup(id, o = {}) { const S = new Sinks(), g = new THREE.Group(); if (drawPiece(S, id, 0, 0, 0, 0, 1, o)) for (const m of S.meshes()) g.add(m); return g; }
/** Lampen: Aussehen → Teil, Anbringung und Lichtfarbe. wall: hängt an der Wand */
export const LAMPS = {
  fackel: { name: 'Wandfackel', id: 'torch_wall', wall: true, y: 1.7, color: '#ff9a4a' }, stand: { name: 'Standfackel', id: 'torch_standing', color: '#ff9a4a' }, feuerschale: { name: 'Feuerschale', id: 'brazier', color: '#ff8436' }, kettenfeuer: { name: 'Kettenfeuer', id: 'chain_brazier', color: '#ff7a2a' },
  kerzen: { name: 'Kerzen', id: 'candles_cluster', color: '#ffb050' }, laterne: { name: 'Wandlaterne', id: 'p:Lantern_Wall', wall: true, y: 1.9, color: '#ffbe6a' }, leuchter: { name: 'Kronleuchter', id: 'p:Chandelier', top: true, color: '#ffc070' },
  kristall: { name: 'Kristall', id: 'f:kristall_blau', color: '#8fdcff' }, pilz: { name: 'Leuchtpilze', id: 'f:pilze_gruen', color: '#8fffb0' }, unsichtbar: { name: 'Nur Licht', id: null, color: '#ffffff' },
};
/** Lampen, die ihre Farbe zeigen. */
export const lampPiece = (look, color) => { if (look !== 'kristall') return LAMPS[look]?.id || null; const c = lin(color || '#8fdcff'); return 'f:kristall_' + (c[0] > c[2] * 1.4 ? 'rot' : c[1] > c[2] * 1.2 ? 'gruen' : c[0] > 0.3 ? 'violett' : 'blau'); };
