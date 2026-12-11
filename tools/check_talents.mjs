// Prüft das Resonanzgeflecht ohne Browser: node tools/check_talents.mjs
//   Aufbau (eindeutige Ids, Verweise, Abstände), Texte in beiden Sprachen, jeder Verhaltensmod kommt im Spielcode vor,
//   jeder Knoten ist mit den Punkten von Stufe 30 erreichbar, Siegel schließen einander aus, zufälliges Lernen und
//   Zurücknehmen hinterlässt nie einen Knoten ohne Anschluss. Ob ein Mod im Kampf auslöst, prüft tools/talent_probe.js.
import { readFileSync, readdirSync } from 'node:fs';
import * as T from '../src/data/talents.js';
import { TALENT_TEXT } from '../src/data/text/talents.js';
import { SKILL_BY_ID } from '../src/data/classes.js';
import { formatStat } from '../src/data/items/stats.js';
import { talentPointsAt, MAX_LEVEL } from '../src/data/progression.js';

const bad = [], fail = (m) => bad.push(m);
const src = new URL('../src/', import.meta.url);
const code = ['combat/', 'skills/'].flatMap((d) => readdirSync(new URL(d, src)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(d + f, src), 'utf8'))).join('\n');
const story = new Set(['vaelith']), POINTS = talentPointsAt(MAX_LEVEL);
const seen = new Set();
let nodes = 0, walks = 0;

for (const [cls, tree] of Object.entries(T.TALENTS)) {
  for (const b of tree.branches) for (const l of ['de', 'en']) if (!T.branchName(b.id, l) || !T.branchBlurb(b.id, l)) fail(`${b.id}: Strangtext fehlt (${l})`);
  for (const n of tree.nodes) {
    nodes++;
    if (seen.has(n.id)) fail(`${n.id}: Id doppelt`); seen.add(n.id);
    if (n.cls !== cls || T.TALENT_BY_ID[n.id] !== n) fail(`${n.id}: Verzeichnis`);
    for (const r of [...(n.requires || []), ...(n.excludes ? [].concat(n.excludes) : [])]) if (!tree.nodes.some((m) => m.id === r)) fail(`${n.id}: Verweis auf ${r}`);
    if (n.mod && !new RegExp(`['"\`]${n.mod}['"\`]`).test(code)) fail(`${n.id}: Mod ${n.mod} wird nirgends ausgewertet`);
    if (n.skill && !SKILL_BY_ID[n.skill]) fail(`${n.id}: Fähigkeit ${n.skill}`);
    if (n.kind === 'foreign' && (!SKILL_BY_ID[n.grants] || SKILL_BY_ID[n.grants].cls === cls)) fail(`${n.id}: fremde Fähigkeit ${n.grants}`);
    for (const l of ['de', 'en']) {
      const name = T.talentName(n, l), desc = T.talentDesc(n, l);
      if (!name || /undefined|\{/.test(name)) fail(`${n.id}: Name (${l})`);
      if (n.mod && (!desc || /undefined|NaN|\{/.test(desc))) fail(`${n.id}: Beschreibung (${l}): ${desc}`);
    }
    for (const [k, v] of Object.entries(n.perRank || {})) if (/undefined|NaN/.test(formatStat(k, v, (id) => id))) fail(`${n.id}: Wert ${k}`);
    for (const m of tree.nodes) if (m !== n && Math.hypot(m.pos.x - n.pos.x, m.pos.y - n.pos.y) < 80) fail(`${n.id}/${m.id}: zu dicht`);
  }
  // Lauf: zufällig lernen (bevorzugt Richtung Ziel), dabei jede Regel prüfen
  const ids = tree.nodes.map((n) => n.id), reached = new Set();
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let w = 0; w < 1500; w++) {
    walks++;
    const a = {}, fav = tree.branches[w % 3].id;
    for (let i = 0; i < 400 && T.pointsSpent(a) < POINTS; i++) {
      const near = ids.filter((id) => T.TALENT_BY_ID[id].branch === fav), id = (rnd() < 0.6 ? near : ids)[Math.floor(rnd() * (rnd() < 2 ? ids.length : 0)) % (near.length || 1)] || ids[Math.floor(rnd() * ids.length)];
      const pick = rnd() < 0.5 ? id : ids[Math.floor(rnd() * ids.length)];
      if (T.canLearn(cls, a, pick, MAX_LEVEL, POINTS, story).ok) { a[pick] = (a[pick] || 0) + 1; reached.add(pick); }
      if (T.looseNode(cls, a, story)) { fail(`${cls}: lose nach Lernen ${pick}`); break; }
      if (i % 9 === 8) { const have = Object.keys(a), u = have[Math.floor(rnd() * have.length)]; if (u && T.canUnlearn(cls, a, u, story).ok) { if (--a[u] <= 0) delete a[u]; if (T.looseNode(cls, a, story)) { fail(`${cls}: lose nach Zurücknehmen ${u}`); break; } } }
    }
    for (const n of tree.nodes) { if ((a[n.id] || 0) > n.maxRank) fail(`${n.id}: über Höchstrang`); for (const x of [].concat(n.excludes || [])) if (a[n.id] && a[x]) fail(`${n.id} und ${x} zugleich`); }
    const e = T.talentEffects(cls, a); if (Object.values(e.stats).some((v) => !Number.isFinite(v))) fail(`${cls}: Werte`);
  }
  for (const id of ids) if (!reached.has(id)) fail(`${id}: in ${1500} Läufen nie erreicht`);
  // ohne Geschichte bleiben die fremden Fäden zu
  for (const n of tree.nodes.filter((m) => m.kind === 'foreign')) if (T.canLearn(cls, Object.fromEntries(ids.slice(0, 8).map((i) => [i, 1])), n.id, MAX_LEVEL, POINTS, new Set()).ok) fail(`${n.id}: offen ohne Vaelith`);
}
for (const l of ['de', 'en']) for (const k of Object.keys(TALENT_TEXT.de)) if (!TALENT_TEXT[l][k]) fail(`Text ${k} fehlt (${l})`);
for (const m of T.MEMORIES) for (const l of ['de', 'en']) if (!TALENT_TEXT[l][m.id]) fail(`${m.id}: Text (${l})`);

const uniq = [...new Set(bad)];
console.log(`${nodes} Knoten, ${walks} Verteilungen, ${POINTS} Punkte auf Stufe ${MAX_LEVEL}`);
if (uniq.length) { console.log(uniq.slice(0, 30).join('\n')); console.log(`✘ ${uniq.length} Fehler`); process.exit(1); }
console.log('✔ in Ordnung');
