// Das Resonanzgeflecht: Talente der drei Resonanz-Pfade (Story-Bibel §6).
//
//   Strang    drei je Klasse, je fünf Ringe. Ein Ring klingt an, sobald ROW_REQ[row] Punkte auf den inneren Ringen des
//             Strangs liegen. Außen liegen zwei Siegel: wer das eine bricht, verschließt das andere.
//   Kreuz     ein Knoten zwischen zwei Strängen, braucht CROSS_REQ Punkte in beiden.
//   fremd     Vaeliths Faden: je vier Fähigkeiten der anderen Pfade. Erst wenn Vaelith frei ist.
//   Erinnerung kostet keine Punkte. Sie leuchtet auf, wenn die Geschichte so weit ist (Quests, vollendete Bruchstücke).
//
// Knoten: {id, cls, branch, kind: 'stat'|'mod'|'seal'|'cross'|'foreign', maxRank, row, col, perRank, mod, params, skill,
//          requires (einer davon genügt), excludes, glyph, sigil, element, pos: {x, y}}
// Texte: src/data/text/talents.js. Verhaltensknoten: Fähigkeitsdateien und src/combat/talentMods.js (Zahlen: params).
// Ein Punkt je Stufe ab Stufe 2, 29 auf Stufe 30: ein Strang ganz und ein zweiter halb, oder zwei Siegel und sonst nichts.

import { formatStat } from './items/stats.js';
import { SKILL_BY_ID } from './classes.js';
import { TALENT_TEXT } from './text/talents.js';

/** Punkte, die auf den inneren Ringen eines Strangs liegen müssen, damit ein Ring anklingt. */
export const ROW_REQ = [0, 3, 6, 10, 14];
/** Punkte in jedem der beiden Stränge eines Kreuzknotens. */
export const CROSS_REQ = 5;
/** Punkte insgesamt, ehe Vaeliths Faden trägt. */
export const FOREIGN_REQ = 8;
/** Fassung des Baums: ältere Verteilungen werden beim Laden zurückerstattet. */
export const TALENT_VERSION = 2;

// Ein Strang: [id, kind, inhalt…] in fester Anordnung.
//   Ring 1: zwei Grundknoten · Ring 2: Grundknoten + Verhalten · Ring 3: zwei Grundknoten · Ring 4: Verhalten + Grund ·
//   Ring 5: zwei Siegel
const SLOTS = [
  { row: 0, col: -1 }, { row: 0, col: 1 },
  { row: 1, col: -1, from: [0] }, { row: 1, col: 1, from: [1] },
  { row: 2, col: -1, from: [2, 3] }, { row: 2, col: 1, from: [3, 2] },
  { row: 3, col: -1, from: [4] }, { row: 3, col: 1, from: [5] },
  { row: 4, col: -1, from: [6, 7] }, { row: 4, col: 1, from: [7, 6] },
];
const S = (id, glyph, perRank, maxRank = 3) => ({ id, kind: 'stat', glyph, perRank, maxRank });
const M = (id, mod, skill, sigil, params = {}, glyph = null) => ({ id, kind: 'mod', mod, skill, sigil, params, glyph, maxRank: 1 });
const X = (id, mod, skill, sigil, params = {}, glyph = null) => ({ ...M(id, mod, skill, sigil, params, glyph), kind: 'seal' });

const DEF = {
  ironclad: {
    branches: [
      { id: 'klinge', element: 'ember', color: '#ff9a4a', crest: 'edge', nodes: [
        S('ic_schwereHand', 'gauntlet', { dmgPct: 4 }),
        S('ic_kristallschliff', 'crystal', { critChance: 1.5 }),
        S('ic_nachhall', 'cleave', { critDmg: 10 }),
        M('ic_spaltwelle', 'sunderShockwave', 'sunder', 'wave'),
        S('ic_weiterBogen', 'arcs', { areaDmgPct: 6 }),
        S('ic_bruchkante', 'shardfan', { dmgVsElites: 6 }),
        M('ic_nachbeben', 'faultEcho', 'earthsplitter', 'twin', { delay: 0.8, pct: 55 }),
        S('ic_schmiedemass', 'forge', { physDmgPct: 5 }),
        X('ic_zornOhneEnde', 'wrathEternal', 'wrathOfIron', 'extend'),
        X('ic_kristallbruch', 'crystalBreak', 'sunder', 'burst', { hits: 3, pct: 180, radius: 3.2 }),
      ] },
      { id: 'wall', element: 'iron', color: '#b8cbe2', crest: 'shield', nodes: [
        S('ic_kristallhaut', 'cuirass', { armorPct: 8 }),
        S('ic_zaehesBlut', 'heart', { lifePct: 5 }),
        S('ic_schildschule', 'shield', { blockChance: 3 }),
        M('ic_rufenderSchild', 'roarTaunt', 'warCry', 'pull'),
        S('ic_geprueft', 'ward', { resAll: 5 }),
        S('ic_zweiterAtem', 'spring', { lifeRegen: 2 }),
        M('ic_spiegelhaut', 'mirrorSkin', 'bulwarkRush', 'mirror', { pct: 90, radius: 3.5, every: 0.6 }),
        S('ic_ruheDerErbauer', 'tower', { dmgReductionPct: 3 }),
        X('ic_letzteMauer', 'lastWall', null, 'guard', { cooldown: 90, heal: 20, absorb: 35, dur: 4 }, 'seal'),
        X('ic_standfest', 'standfast', null, 'guard', { after: 1, reduction: 12, armor: 25, glut: 4 }, 'stone'),
      ] },
      { id: 'herz', element: 'blood', color: '#ff6a4e', crest: 'rageflame', nodes: [
        S('ic_genaehrteGlut', 'rageflame', { resourceGenPct: 8 }),
        S('ic_unrast', 'twinblades', { atkSpeedPct: 3 }),
        S('ic_langerAtem', 'hourglass', { cdrPct: 3 }),
        M('ic_sogDerGlut', 'cyclonePull', 'ironCyclone', 'vortex'),
        S('ic_zehrendeHiebe', 'fang', { lifeSteal: 0.5 }),
        S('ic_tieferKessel', 'vessel', { resourceMax: 10 }),
        M('ic_kettenbrand', 'hookBurn', 'chainHook', 'chain', { burnPct: 60, dur: 3, glut: 10 }),
        S('ic_vorwaerts', 'horns', { moveSpeedPct: 4 }),
        X('ic_ueberhitzung', 'overheat', null, 'extend', { at: 80, dmg: 20, speed: 10 }, 'pyreheart'),
        X('ic_funkentanz', 'cinderDance', null, 'spread', { stacks: 6, atk: 4, move: 3, dur: 5 }, 'spiral'),
      ] },
    ],
    cross: [
      M('ic_gegenschlag', 'riposte', 'sunder', 'mirror', { window: 4, pct: 60 }),
      M('ic_glutruestung', 'emberPlate', null, 'wave', { glut: 3, burnPct: 30, dur: 3 }, 'cuirass'),
      M('ic_siegelhunger', 'sealHunger', 'anvilDrop', 'extend', { perHit: 0.7, max: 5 }),
    ],
    foreign: ['veilStep', 'rimeBurst', 'ossuaryShell', 'bonewake'],
  },

  hexweaver: {
    branches: [
      { id: 'glut', element: 'fire', color: '#ff8a3e', crest: 'flame', nodes: [
        S('hw_zunder', 'flame', { fireDmgPct: 5 }),
        S('hw_sengenderBlick', 'eye', { critChance: 1.5 }),
        S('hw_flinkerFaden', 'weave', { castSpeedPct: 3 }),
        M('hw_dreifachfaden', 'boltSplit', 'cinderBolt', 'split'),
        S('hw_lauffeuer', 'burst', { areaDmgPct: 6 }),
        S('hw_nachglut', 'starburst', { critDmg: 10 }),
        M('hw_nahtbruch', 'seamBurst', 'pyreLine', 'burst', { pct: 190 }),
        S('hw_herzDerGlut', 'pyreheart', { dmgPct: 4 }),
        X('hw_weltenbrand', 'worldfire', 'cinderBolt', 'spread', { targets: 3, radius: 6, pct: 70, dur: 3 }),
        X('hw_kometenfaden', 'cometEcho', 'emberComet', 'twin', { every: 8, pct: 190, radius: 2.8 }),
      ] },
      { id: 'frost', element: 'frost', color: '#9edcff', crest: 'snowflake', nodes: [
        S('hw_raureif', 'snowflake', { frostDmgPct: 5 }),
        S('hw_kaltesBlut', 'heart', { lifePct: 5 }),
        S('hw_eishaut', 'cuirass', { armorPct: 8 }),
        M('hw_kreisendeSplitter', 'shardOrbit', 'shardstorm', 'orbit'),
        S('hw_gletscherruhe', 'ward', { resAll: 5 }),
        S('hw_zaeheZeit', 'hourglass', { cdrPct: 3 }),
        M('hw_frosthuelle', 'frostShell', 'rimeBurst', 'guard', { perHit: 3, max: 27, dur: 6 }),
        S('hw_dauerfrost', 'crystal', { dmgReductionPct: 2 }),
        X('hw_gefrorenerHimmel', 'heavensFrost', 'heavensBreak', 'snow'),
        X('hw_splitterherz', 'shatterHeart', 'rimeBurst', 'burst', { bonus: 35, pct: 110, radius: 3 }),
      ] },
      { id: 'blitz', element: 'storm', color: '#c4b4ff', crest: 'bolt', nodes: [
        S('hw_statik', 'bolt', { lightningDmgPct: 5 }),
        S('hw_quellader', 'well', { resourceRegen: 0.8 }),
        S('hw_ueberladung', 'starburst', { critDmg: 10 }),
        M('hw_sturmkette', 'stormChain', 'stormcall', 'chain'),
        S('hw_tiefeReserven', 'vessel', { resourceMax: 10 }),
        S('hw_fluchtfaden', 'weave', { moveSpeedPct: 3 }),
        M('hw_entladung', 'stepDischarge', 'veilStep', 'wave', { pct: 150, radius: 3.8 }),
        S('hw_gewittergeist', 'stormeye', { resourceGenPct: 7 }),
        X('hw_kurzschluss', 'shortCircuit', 'arcLash', 'spread', { chance: 25, targets: 3, range: 7, pct: 70, every: 0.25 }),
        X('hw_offeneLeitung', 'openCurrent', null, 'extend', { cost: 18, per: 7, stacks: 4, dur: 6 }, 'fork'),
      ] },
    ],
    cross: [
      M('hw_wechselbad', 'thermalShock', null, 'twin', { bonus: 25 }, 'knot'),
      M('hw_supraleiter', 'superconductor', 'arcLash', 'snow', { bonus: 20 }),
      M('hw_dreiklang', 'triad', null, 'orbit', { window: 6, dmg: 20, dur: 6, resource: 20 }, 'fork'),
    ],
    foreign: ['bulwarkRush', 'warCry', 'ossuaryShell', 'bonewake'],
  },

  gravecaller: {
    branches: [
      { id: 'kristall', element: 'crystal', color: '#a8f0ff', crest: 'crystal', nodes: [
        S('gc_klareSplitter', 'shardfan', { physDmgPct: 5 }),
        S('gc_bruchlinien', 'eye', { critChance: 1.5 }),
        S('gc_klareKante', 'crystal', { critDmg: 10 }),
        M('gc_durchklang', 'shardsPierce', 'boneShards', 'pierce'),
        S('gc_kristallhaut', 'cuirass', { armorPct: 8 }),
        S('gc_splitterregen', 'burst', { areaDmgPct: 6 }),
        M('gc_rueckhall', 'lanceEcho', 'marrowLance', 'twin', { delay: 0.45, pct: 55 }),
        S('gc_reineFrequenz', 'fork', { dmgPct: 4 }),
        X('gc_huelleOhneEnde', 'livingShell', 'ossuaryShell', 'extend', { add: 1.5, cap: 20, life: 5 }),
        X('gc_splitterchor', 'shardChoir', 'boneShards', 'spread', { every: 3, echoes: 5, pct: 80 }),
      ] },
      { id: 'stoerung', element: 'rift', color: '#c79aff', crest: 'rings', nodes: [
        S('gc_zersetzung', 'crescent', { shadowDmgPct: 5 }),
        S('gc_fremdeSignatur', 'rings', { resourceGenPct: 8 }),
        S('gc_kuehlerSinn', 'hourglass', { cdrPct: 3 }),
        M('gc_kriechendeStoerung', 'curseSpread', 'wiltingCurse', 'spread'),
        S('gc_dunkleSaite', 'fang', { lifeSteal: 0.5 }),
        S('gc_nebelgang', 'veil', { moveSpeedPct: 3 }),
        M('gc_zehrenderSchrei', 'wailDrain', 'dreadWail', 'drain'),
        S('gc_gegenton', 'fork', { dmgPct: 4 }),
        X('gc_kettenbruch', 'chainRupture', 'carrionBlast', 'chain', { chance: 40, pct: 110, radius: 3.3 }),
        X('gc_stille', 'silenceField', 'wiltingCurse', 'drain', { pct: 35, every: 1 }),
      ] },
      { id: 'chor', element: 'spirit', color: '#9ff0c4', crest: 'choir', nodes: [
        S('gc_einklang', 'choir', { minionDmgPct: 7 }),
        S('gc_dichteSignatur', 'figure', { minionLifePct: 10 }),
        S('gc_zuflucht', 'heart', { lifePct: 5 }),
        M('gc_wiederkehr', 'echoReturn', 'bonewake', 'twin', { chance: 35, every: 1.5 }),
        S('gc_weiterSpeicher', 'vessel', { resourceMax: 10 }),
        S('gc_taktgeber', 'rings', { castSpeedPct: 3 }),
        M('gc_fernerChor', 'legionMages', 'paleLegion', 'staff'),
        S('gc_stimmeDesChors', 'fork', { minionDmgPct: 5, minionLifePct: 5 }),
        X('gc_grosserChor', 'grandChoir', 'bonewake', 'spread', { more: 4 }),
        X('gc_einzelstimme', 'soloVoice', 'bonewake', 'guard', { max: 3, dmg: 150, life: 150, scale: 1.22 }),
      ] },
    ],
    cross: [
      M('gc_resonanzbruch', 'resonantShards', 'boneShards', 'burst', { bonus: 30, essence: 1 }),
      M('gc_letzterTon', 'lastNote', 'wiltingCurse', 'wave', { radius: 4.5, dur: 5, pct: 60 }),
      M('gc_geteilteHuelle', 'sharedShell', 'ossuaryShell', 'mirror', { heal: 50, dmg: 25, dur: 8 }),
    ],
    foreign: ['veilStep', 'emberComet', 'warCry', 'chainHook'],
  },
};

/**
 * Erinnerungen rund um den Kern. Für alle Pfade gleich, kostenlos, dauerhaft.
 * need: {flag} · {quest} (abgeschlossen) · {thread} (alle Bruchstücke dieses Fadens)
 */
export const MEMORIES = [
  { id: 'mem_splitter', glyph: 'crystal', need: { flag: 'aleitShard' }, stats: { xpPct: 5 } },
  { id: 'mem_station', glyph: 'forge', need: { quest: 'intoHollow' }, stats: { lifePct: 3 } },
  { id: 'mem_erbauer', glyph: 'stone', need: { quest: 'firstBuilders' }, stats: { armorPct: 5 } },
  { id: 'mem_knoten', glyph: 'knot', need: { quest: 'threeNodes' }, stats: { resAll: 4 } },
  { id: 'mem_vaelith', glyph: 'veil', need: { quest: 'vaelithUnbound' }, stats: { dmgPct: 5 } },
  { id: 'mem_stille', glyph: 'rings', need: { quest: 'silentStation' }, stats: { cdrPct: 3 } },
  { id: 'mem_stein', glyph: 'tower', need: { thread: 'stein' }, stats: { dmgReductionPct: 2 } },
  { id: 'mem_orden', glyph: 'seal', need: { thread: 'orden' }, stats: { critChance: 2 } },
  { id: 'mem_krone', glyph: 'crown', need: { thread: 'krone' }, stats: { goldFind: 15 } },
  { id: 'mem_schleier', glyph: 'eye', need: { thread: 'schleier' }, stats: { moveSpeedPct: 3 } },
  { id: 'mem_tiefe', glyph: 'choir', need: { thread: 'tiefe' }, stats: { lifeRegen: 3 } },
];

// ------------------------------------------------------------------------------------------------ Lage im Geflecht
// Weltkoordinaten: Kern bei (0, 0), y nach unten. Der Baum ist breiter als hoch (Bildschirme sind es auch).
export const WEAVE = {
  stretchX: 1.26, stretchY: 0.94,
  rings: [152, 246, 340, 436, 540],
  angles: [196, 270, 344],        // linker, oberer, rechter Strang (Grad, 270 = oben)
  spread: [23, 19, 21, 15, 13],   // halber Winkel zwischen den beiden Knoten eines Rings
  memoryR: 96, core: 50,
  crosses: [[233, 372], [307, 372], [90, 232]],
  foreign: [[58, 372], [77, 440], [103, 440], [122, 372]],
  half: { x: 760, y: 590 },
};
const rad = (d) => d * Math.PI / 180;
const at = (deg, r) => ({ x: Math.round(Math.cos(rad(deg)) * r * WEAVE.stretchX), y: Math.round(Math.sin(rad(deg)) * r * WEAVE.stretchY) });

function build(cls, def) {
  const nodes = [];
  const branches = def.branches.map((b, i) => ({ id: b.id, index: i, element: b.element, color: b.color, crest: b.crest, angle: WEAVE.angles[i] }));
  def.branches.forEach((b, bi) => {
    b.nodes.forEach((n, i) => {
      const s = SLOTS[i];
      nodes.push({ ...n, cls, branch: b.id, element: b.element, row: s.row, col: s.col, requires: (s.from || []).map((j) => b.nodes[j].id),
        excludes: n.kind === 'seal' ? [b.nodes[i === 8 ? 9 : 8].id] : [], pos: at(WEAVE.angles[bi] + s.col * WEAVE.spread[s.row], WEAVE.rings[s.row]) });
    });
  });
  // Kreuzknoten: zwischen Strang 0–1, 1–2 und 2–0. Sie hängen an den einander zugewandten Knoten des zweiten und dritten Rings.
  def.cross.forEach((n, i) => {
    const a = def.branches[i], b = def.branches[(i + 1) % 3];
    const [deg, r] = WEAVE.crosses[i];
    const ids = i < 2 ? [a.nodes[5].id, b.nodes[4].id] : [a.nodes[1].id, b.nodes[0].id];
    nodes.push({ ...n, kind: 'cross', cls, branch: null, branches: [a.id, b.id], element: a.element, element2: b.element, row: 2, col: 0, requires: ids, excludes: [], pos: at(deg, r) });
  });
  def.foreign.forEach((skill, i) => {
    const [deg, r] = WEAVE.foreign[i];
    nodes.push({ id: `${cls === 'ironclad' ? 'ic' : cls === 'hexweaver' ? 'hw' : 'gc'}_fremd_${skill}`, kind: 'foreign', cls, branch: null, element: 'veil', maxRank: 1, row: 2, col: 0,
      skill, sigil: 'veil', grants: skill, requires: [], excludes: [], pos: at(deg, r) });
  });
  for (const n of nodes) {
    n.perRank = n.perRank || {};
    n.params = n.params || {};
    n.mod = n.mod || null;
    n.skill = n.skill || null;
    n.glyph = n.glyph || null;
    n.sigil = n.sigil || null;
    n.name = talentName(n, 'en');
    n.desc = talentDesc(n, 'en');
  }
  return { branches, nodes };
}

// ------------------------------------------------------------------------------------------------ Texte
const lang = () => (typeof G !== 'undefined' && G.i18n?.getLocale?.() === 'en' ? 'en' : 'de');
const entry = (id, l) => TALENT_TEXT[l]?.[id] || TALENT_TEXT.de[id] || [id, ''];
const skillName = (id) => (typeof G !== 'undefined' && G.t?.(`skills.${id}.name`)) || SKILL_BY_ID[id]?.name || id;

/** Name eines Knotens (oder einer Erinnerung). */
export function talentName(n, l = lang()) { return n.kind === 'foreign' ? skillName(n.grants) : entry(n.id, l)[0]; }
/** Wirkungstext eines Verhaltensknotens mit Zahlen; bei Grundknoten leer. */
export function talentDesc(n, l = lang()) {
  if (n.kind === 'foreign') return entry('foreign', l)[1].replace('{skill}', skillName(n.grants));
  if (!n.mod) return '';
  return entry(n.id, l)[1].replace(/\{(\w+)\}/g, (_, k) => (k === 'skill' ? skillName(n.skill) : String(n.params[k] ?? '')).replace('.', l === 'de' ? ',' : '.'));
}
/** Der Satz darunter: was der Knoten erzählt. */
export function talentLore(n, l = lang()) { return n.kind === 'foreign' ? entry('foreign', l)[2] : entry(n.id, l)[n.mod ? 2 : 1] || ''; }
export function branchName(id, l = lang()) { return entry(`b_${id}`, l)[0]; }
export function branchBlurb(id, l = lang()) { return entry(`b_${id}`, l)[1]; }

// ------------------------------------------------------------------------------------------------ Nachschlagen
const TREES = {};
for (const cls in DEF) TREES[cls] = build(cls, DEF[cls]);
for (const cls in TREES) for (const b of TREES[cls].branches) { b.name = branchName(b.id, 'en'); b.blurb = branchBlurb(b.id, 'en'); }
export const TALENTS = TREES;
/** Alle Knoten aller Pfade. */
export const TALENT_BY_ID = Object.fromEntries(Object.values(TREES).flatMap((t) => t.nodes.map((n) => [n.id, n])));
/** Fähigkeit, die ein Verhaltensknoten verändert. */
export const TALENT_MOD_SKILL = Object.fromEntries(Object.values(TALENT_BY_ID).filter((n) => n.mod && n.skill).map((n) => [n.mod, n.skill]));
/** Zahlen eines Verhaltensknotens nach mod-Id. */
export const TALENT_PARAMS = Object.fromEntries(Object.values(TALENT_BY_ID).filter((n) => n.mod).map((n) => [n.mod, n.params]));

export function talentTree(cls) { return TREES[cls] || TREES.ironclad; }

export function pointsSpent(alloc = {}) {
  let s = 0;
  for (const k in alloc) s += Math.max(0, alloc[k] | 0);
  return s;
}
export function branchPoints(cls, alloc, branchId) {
  let s = 0;
  for (const n of talentTree(cls).nodes) if (n.branch === branchId) s += alloc[n.id] || 0;
  return s;
}
/** Punkte eines Strangs auf den Ringen innerhalb von `row`. */
export function pointsBelow(cls, alloc, branchId, row) {
  let s = 0;
  for (const n of talentTree(cls).nodes) if (n.branch === branchId && n.row < row) s += alloc[n.id] || 0;
  return s;
}

/**
 * Was ein Knoten braucht → {ok, code, …}. codes: 'row' {need, have, branch} · 'cross' {need, parts: [{branch, have}]} ·
 * 'story' · 'total' {need, have} · 'node' {requires} · 'sealed' {by}. story: Set erfüllter Bedingungen ('vaelith').
 */
export function nodeGate(cls, alloc, nodeId, story = null) {
  const n = TALENT_BY_ID[nodeId];
  if (!n) return null;
  const out = { ok: true, code: null, row: n.row, requires: n.requires.map((id) => ({ id, ok: (alloc[id] || 0) > 0 })) };
  const fail = (code, more) => { if (out.ok) Object.assign(out, { ok: false, code }, more); };
  if (n.kind === 'foreign') {
    if (!story?.has('vaelith')) fail('story');
    const have = pointsSpent(alloc) - talentTree(cls).nodes.reduce((s, x) => s + (x.kind === 'foreign' ? alloc[x.id] || 0 : 0), 0);
    if (have < FOREIGN_REQ) fail('total', { need: FOREIGN_REQ, have });
    return out;
  }
  if (n.kind === 'cross') {
    const parts = n.branches.map((b) => ({ branch: b, have: branchPoints(cls, alloc, b) }));
    if (parts.some((p) => p.have < CROSS_REQ)) fail('cross', { need: CROSS_REQ, parts });
  } else {
    const need = ROW_REQ[n.row] || 0, have = pointsBelow(cls, alloc, n.branch, n.row);
    Object.assign(out, { need, have, branch: n.branch });
    const by = n.excludes.find((id) => alloc[id] > 0);
    if (by) fail('sealed', { by });
    if (have < need) fail('row');
  }
  if (n.requires.length && !out.requires.some((r) => r.ok)) fail('node');
  return out;
}

/** Darf ein weiterer Rang gelernt werden? → {ok, code, …} (codes wie nodeGate, dazu 'cls', 'max', 'points'). */
export function canLearn(cls, alloc, nodeId, level, totalPoints, story = null) {
  const n = TALENT_BY_ID[nodeId];
  if (!n || n.cls !== cls) return { ok: false, code: 'cls' };
  if ((alloc[nodeId] || 0) >= n.maxRank) return { ok: false, code: 'max' };
  const g = nodeGate(cls, alloc, nodeId, story);
  if (!g.ok) return g;
  const avail = (totalPoints ?? Math.max(0, Math.min(30, level) - 1)) - pointsSpent(alloc);
  if (avail <= 0) return { ok: false, code: 'points' };
  return { ok: true };
}

/** Ist eine Verteilung in sich stimmig (jeder Knoten trägt sich)? → id des ersten losen Knotens oder null. */
export function looseNode(cls, alloc, story = null) {
  for (const n of talentTree(cls).nodes) {
    if (!(alloc[n.id] > 0)) continue;
    if (!nodeGate(cls, alloc, n.id, story)?.ok) return n.id;
  }
  // Kreise ausschließen: von den inneren Knoten aus muss jeder erreichbar sein (requires zeigt stets nach innen)
  return null;
}

/** Darf ein Rang zurückgenommen werden, ohne dass ein anderer Knoten den Halt verliert? */
export function canUnlearn(cls, alloc, nodeId, story = null) {
  if (!(alloc[nodeId] > 0)) return { ok: false, code: 'none' };
  const next = { ...alloc, [nodeId]: alloc[nodeId] - 1 };
  if (next[nodeId] === 0) delete next[nodeId];
  const loose = looseNode(cls, next, story);
  return loose ? { ok: false, code: 'holds', node: loose } : { ok: true };
}

/** Summe aller Wirkungen → {stats, mods, skills (fremde Fähigkeiten)}. */
export function talentEffects(cls, alloc = {}) {
  const stats = {}, mods = [], skills = [];
  for (const n of talentTree(cls).nodes) {
    const r = Math.min(alloc[n.id] || 0, n.maxRank);
    if (r <= 0) continue;
    for (const k in n.perRank) stats[k] = Math.round(((stats[k] || 0) + n.perRank[k] * r) * 100) / 100;
    if (n.mod) mods.push(n.mod);
    if (n.grants) skills.push(n.grants);
  }
  return { stats, mods, skills };
}

/** Wirkung als Zeile: „+8 % Schaden“ oder der Satz des Verhaltensknotens. */
export function talentEffectText(nodeId, rank = 1) {
  const n = TALENT_BY_ID[nodeId];
  if (!n) return '';
  const parts = Object.entries(n.perRank).map(([k, v]) => formatStat(k, v * Math.max(1, rank), skillName));
  const d = talentDesc(n);
  if (d) parts.push(d);
  return parts.join(', ');
}

/** Goldpreis für das Lösen aller Knoten. */
export function respecCost(level) { return 50 * Math.max(1, level); }
