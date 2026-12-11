// Prüft den Questgenerator ohne Browser: erzeugt Erzählungen in jeder offenen Provinz und läuft jeden Zweig ab.
//   node tools/check_sagas.mjs [Durchgänge je Provinz]            Massenprüfung (Standard 40)
//   node tools/check_sagas.mjs show <arc> [Samen] [how] [früh]    eine Erzählung zum Lesen ausgeben
import { readFileSync } from 'node:fs';
import { PROVINCE_NAMES, BURG_NAMES } from '../src/data/worldNamesTable.js';
import { planSaga, planOffers, checkPlan, textsOf, ARCS } from '../src/quests/sagas/generator.js';
import { pages } from '../src/quests/sagas/stage.js';
import { THREADS } from '../src/quests/sagas/threads.js';
import { villageName } from '../src/data/villagers.js';

const manifest = JSON.parse(readFileSync(new URL('../src/data/world_manifest.json', import.meta.url)));
const OPEN = new Set([1, 3, 4, 6]);
const open = manifest.provinces.filter((p) => OPEN.has(p.stateId));
for (const p of open) {
  const n = PROVINCE_NAMES[p.id]; if (n) p.name = Array.isArray(n) ? n[0] : n;
  if (p.burg && BURG_NAMES[p.id]) p.burg.name = BURG_NAMES[p.id];
}
const cast = open.filter((p) => p.burg);
const veil = manifest.provinces.filter((p) => !OPEN.has(p.stateId) && p.pole).map((p) => p.pole);
const states = ['sealed', 'broken', 'ringing'];
const ALL = { tiefe: true, bauer: true, knoten: true, glut: true, orden: true, station: true, schwur: true };
const world = (i, story) => ({ provinces: cast, veil, story, bonds: {}, seen: {}, nodeState: (pid) => states[(pid + i) % 3] });

if (process.argv[2] === 'show') {
  const [, , , arc, seed = '1', how = 'frei', early] = process.argv;
  const origin = cast[(parseInt(seed, 10) * 7 + 3) % cast.length];
  const heir = ARCS[arc]?.sequel ? { how, person: { first: 'Edda', last: 'Rabenau', female: true, look: 'elise' }, from: { name: 'Lindenhain' }, title: 'Vier Nächte bezahlt' } : null;
  const p = planSaga(world(1, early ? {} : ALL), { seed, origin, arc, heir });
  console.log(`# ${p.title} (${p.arc}/${p.truth})\n${p.hook}\n${p.summary}\nWeg: ${p.route.map((k) => p.places[k].name).join(' → ')}\n`);
  p.offer.forEach((t) => console.log(`  ${t}`)); console.log(`  > ${p.accept}`);
  for (const b of p.beats) {
    console.log(`\n[${b.id}] ${b.kind} → ${b.choices ? '' : b.next || 'Ende'}   ${b.obj || ''}`);
    if (b.intro) console.log(`  ~ ${b.intro}`);
    pages((b.say || []).map((s) => (typeof s === 'string' ? s : `{${s.if}} ${s.t}`))).forEach((t) => console.log(`  ${t}`));
    (b.finds || []).forEach((f) => console.log(`  (${f.label}) ${f.text}\n     ⇒ ${f.clue}`));
    [].concat(b.done || []).forEach((t) => console.log(`  ✓ ${t}`));
    (b.choices || []).forEach((c) => { console.log(`  > ${c.label}${c.right ? ' *' : ''} → ${c.next}${c.sequel ? ' (+Folge)' : ''}`); pages(c.say).forEach((t) => console.log(`      ${t}`)); });
    (b.echo || []).forEach((e) => console.log(`  … ${e.t}`));
  }
  process.exit(0);
}

const rounds = parseInt(process.argv[2], 10) || 40;
const errors = new Map(), arcs = {}, truths = {}, titles = new Set(), bodies = new Set();
let n = 0, beats = 0, kmin = 99, kmax = 0, hops = 0;
const note = (p, e) => { const k = `${p.arc}: ${e.slice(0, 60)}`; const v = errors.get(k) || { n: 0, full: e }; v.n++; errors.set(k, v); };
const t0 = performance.now();
for (const origin of cast) {
  for (let i = 0; i < rounds; i++) {
    const w = world(i, [{}, { tiefe: true, bauer: true, knoten: true }, ALL][i % 3]);
    const opts = { seed: `t:${origin.id}:${i}`, origin, count: 3 };
    const offers = planOffers(w, opts);
    if (offers.length !== 3) note(offers[0] || { arc: '?' }, `nur ${offers.length} Angebote`);
    // Angebote stehen nur als { seed, arc } im Spielstand: Wiederherstellen muss dieselbe Erzählung ergeben
    for (const o of offers) if (JSON.stringify(planSaga(w, { seed: o.seed, origin, arc: o.arc })) !== JSON.stringify(o)) note(o, 'Wiederherstellung weicht ab');
    const plans = offers.slice();
    // Fortsetzungen aus allen Wahlmöglichkeiten
    for (const o of offers) for (const b of o.beats) for (const c of b.choices || []) if (c.sequel) {
      plans.push(planSaga(w, { seed: `s:${origin.id}:${i}:${c.id}`, origin: cast[(origin.id * 3 + i) % cast.length], arc: c.sequel.arc, heir: { ...c.sequel, from: { name: villageName(origin) }, title: o.title } }));
    }
    for (const p of plans) {
      n++; beats += p.beats.length; hops += p.route.length - 1;
      kmin = Math.min(kmin, p.beats.length); kmax = Math.max(kmax, p.beats.length);
      arcs[p.arc] = (arcs[p.arc] || 0) + 1; (truths[p.arc] ||= {})[p.truth] = (truths[p.arc][p.truth] || 0) + 1;
      titles.add(p.title); bodies.add(textsOf(p).join('|'));
      for (const e of checkPlan(p)) note(p, e);
      if (new Set(Object.values(p.places).map((x) => x.pid)).size !== Object.keys(p.places).length) note(p, 'Ort doppelt');
      if (p.route.length < 4) note(p, `kurzer Weg: ${p.route.join('')}`);
      const end = p.beats.find((b) => b.kind === 'end');
      for (const id of [end?.thread, ...(end?.threads || []).map((t) => t.id)]) if (!THREADS[id]) note(p, `Faden fehlt: ${id}`);
    }
    if (i === 0 && JSON.stringify(planOffers(w, opts)) !== JSON.stringify(offers)) note(offers[0], 'nicht wiederholbar');
  }
}
const ms = performance.now() - t0;
console.log(`${n} Erzählungen aus ${cast.length} Provinzen in ${(ms / 1000).toFixed(1)} s (${(ms / n).toFixed(2)} ms je Stück)`);
console.log(`Abschnitte ${kmin}–${kmax}, im Mittel ${(beats / n).toFixed(1)}; Reisen im Mittel ${(hops / n).toFixed(1)}; ${titles.size} Titel, ${bodies.size} verschiedene Fassungen`);
for (const a of Object.keys(arcs).sort()) console.log(`  ${a.padEnd(12)} ${String(arcs[a]).padStart(6)}  ${Object.entries(truths[a]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
for (const a of Object.keys(ARCS)) if (!arcs[a]) { console.log(`FEHLER nie gewählt: ${a}`); process.exitCode = 1; }
if (errors.size) {
  process.exitCode = 1;
  console.log(`\n${errors.size} Arten von Fehlern:`);
  for (const [k, v] of [...errors].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log(`  ${v.n}× ${k.split(':')[0]}: ${v.full}`);
} else console.log('Keine Fehler.');
