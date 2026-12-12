// Werkzeug für Questakten (src/quests/packs/akten). Regeln: documents/questsystem/QUEST_HANDBUCH.md
//   node tools/quest.mjs neu <id>        neue Akte aus der Vorlage anlegen und eintragen
//   node tools/quest.mjs pruefe [id]     alle Akten (oder eine) prüfen; Rückgabewert 1 bei Fehlern
//   node tools/quest.mjs zeige <id> [en] Akte als Lesefassung ausgeben
//   node tools/quest.mjs liste           Grundquests und Akten in Reihenfolge, mit Bedingungen
//   node tools/quest.mjs welt [thema]    Wortschatz: orte personen dinge gegner taten bedingungen abschnitte folgen provinzen faeden wissen
//   node tools/quest.mjs index           Verzeichnis src/quests/packs/index.js neu schreiben
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const ROOT = new URL('../src/quests/packs/', import.meta.url), AKTEN = new URL('akten/', ROOT);
const [cmd = 'hilfe', arg, arg2] = process.argv.slice(2);
const ids = () => readdirSync(AKTEN).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();

/** Verzeichnis aus den Dateien im Ordner erzeugen. */
function writeIndex() {
  const l = ids();
  const body = `// Verzeichnis der Questakten. ERZEUGT von „node tools/quest.mjs index“, nicht von Hand ändern.
import { normalize, toQuest } from './compile.js';
${l.map((id) => `import ${id} from './akten/${id}.js';`).join('\n')}${l.length ? '\n' : ''}
const AKTEN = [${l.join(', ')}];

/** Alle Akten, normalisiert (compile.js). */
export const PACKS = AKTEN.map(normalize);
export const PACK_BY_ID = Object.fromEntries(PACKS.map((q) => [q.id, q]));
/** Einträge für QUESTS (data/text/quests.js). */
export const PACK_QUESTS = PACKS.map(toQuest);
`;
  const file = new URL('index.js', ROOT);
  if (readFileSync(file, 'utf8') !== body) { writeFileSync(file, body); console.log(`index.js: ${l.length} Akten eingetragen`); }
}

if (cmd === 'index') { writeIndex(); process.exit(0); }
if (cmd === 'neu') {
  if (!/^[a-z][A-Za-z0-9]{3,39}$/.test(arg || '')) { console.error('Aufruf: node tools/quest.mjs neu meineQuest   (camelCase, ohne Umlaute)'); process.exit(1); }
  const file = new URL(`${arg}.js`, AKTEN);
  if (existsSync(file)) { console.error(`${arg}.js gibt es schon.`); process.exit(1); }
  writeFileSync(file, readFileSync(new URL('vorlage.txt', ROOT), 'utf8').replaceAll('__ID__', arg));
  writeIndex();
  console.log(`Angelegt: src/quests/packs/akten/${arg}.js\nNächste Schritte: ausfüllen, dann node tools/quest.mjs pruefe ${arg}`);
  process.exit(0);
}

// Akten einzeln laden, damit eine kaputte Datei die anderen nicht mitreißt
const akten = [], broken = [];
for (const id of ids()) {
  try { const m = await import(new URL(`${id}.js`, AKTEN)); akten.push(m.default); if (m.default?.id !== id) broken.push([id, `Dateiname und id stimmen nicht überein (id: ${m.default?.id}).`]); } catch (e) { broken.push([id, e.message]); }
}
const V = await import('../src/quests/packs/vocab.js');
const { check, context, KINDS, EFFECTS } = await import('../src/quests/packs/validate.js');
const { COND_KINDS } = await import('../src/quests/packs/cond.js');
const { normalize, rewardOf } = await import('../src/quests/packs/compile.js');
const { localize } = await import('../src/quests/packs/engine.js');
const { THREADS } = await import('../src/quests/sagas/threads.js');
const { PROVINCE_NAMES, BURG_NAMES } = await import('../src/data/worldNamesTable.js');
const first = (v) => (Array.isArray(v) ? v[0] : v);
const manifest = JSON.parse(readFileSync(new URL('../src/data/world_manifest.json', import.meta.url)));
const provinces = Object.fromEntries(manifest.provinces.map((p) => [p.id, { name: first(PROVINCE_NAMES[p.id]) || p.name, realm: p.stateId, burg: p.burg ? first(BURG_NAMES[p.id]) || p.burg.name : null, danger: p.dangerLevel }]));

// Grundquests ohne Umweg über index.js lesen: Die Datei importiert das Verzeichnis, das gerade kaputt sein könnte
let base = [];
if (!broken.length) base = (await import('../src/data/text/quests.js')).QUESTS.filter((q) => !q.pack);
else {
  const src = readFileSync(new URL('../src/data/text/quests.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace('QUESTS.push(...PACK_QUESTS);', '');
  base = (await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`)).QUESTS;
}
const ctx = context(base, akten.filter(Boolean), provinces);

const out = (s = '') => console.log(s);
const table = (o, f = (v) => v) => { for (const [k, v] of Object.entries(o)) out(`  ${k.padEnd(18)} ${f(v)}`); };

if (cmd === 'pruefe') {
  let bad = 0, warns = 0;
  for (const [id, msg] of broken) if (!arg || arg === id) { bad++; out(`✖ ${id}: Datei nicht lesbar: ${msg}`); }
  for (const a of akten) {
    if (!a || (arg && a.id !== arg)) continue;
    const r = check(a, ctx), e = r.issues.filter((i) => i.lv === 'fehler'), w = r.issues.filter((i) => i.lv !== 'fehler');
    bad += e.length; warns += w.length;
    out(`${e.length ? '✖' : '✔'} ${a.id}: ${e.length} Fehler, ${w.length} Warnungen${e.length ? '' : `, ${r.paths} verschiedene Enden auf allen Wegen, Ausgänge: ${r.ends.join(', ')}`}`);
    for (const i of [...e, ...w]) out(`    ${i.lv === 'fehler' ? 'FEHLER ' : 'Warnung'} ${i.at}: ${i.msg}`);
  }
  if (arg && !akten.some((a) => a?.id === arg) && !broken.some(([id]) => id === arg)) { out(`Keine Akte „${arg}“.`); bad++; }
  const listed = readFileSync(new URL('index.js', ROOT), 'utf8');
  for (const id of ids()) if (!listed.includes(`./akten/${id}.js`)) { bad++; out(`✖ ${id} fehlt im Verzeichnis: node tools/quest.mjs index`); }
  out(bad ? `\n${bad} Fehler.` : `\nAlles in Ordnung${warns ? `, ${warns} Warnungen` : ''}.`);
  process.exit(bad ? 1 : 0);
}

if (cmd === 'zeige') {
  const raw = akten.find((a) => a?.id === arg);
  if (!raw) { console.error(`Keine Akte „${arg}“. Vorhanden: ${akten.map((a) => a?.id).join(', ')}`); process.exit(1); }
  const n = normalize(raw), q = localize(n, arg2 === 'en' ? 'en' : 'de', { held: '{held}' }), rw = rewardOf(n);
  const pages = (v, ind = '  ') => [].concat(v || []).forEach((p) => out(`${ind}${typeof p === 'string' ? p : `[${p.if}] ${p.t}`}`));
  const eff = (o) => { const l = []; if (o.set) l.push(`Merker ${[].concat(o.set).join(', ')}`); for (const e of [].concat(o.do || [])) l.push(Object.entries(e).map(([k, v]) => `${k} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ')); if (o.cost) l.push(`kostet ${JSON.stringify(o.cost)}`); return l.length ? `   {${l.join(' · ')}}` : ''; };
  const spot = (s) => { const at = typeof s.at === 'object' ? s.at?.spot : s.at; return s.pid ? `${provinces[s.pid]?.burg}, ${provinces[s.pid]?.name}${at ? `, ${V.PROVINCE_SPOTS[at] || ''}` : ''}` : s.area ? `${V.AREAS[s.area]?.name}${s.level ? ` Ebene ${s.level}` : ''}${at ? `, ${V.AREAS[s.area]?.spots[at]?.de || ''}` : ''}` : 'überall'; };
  out(`# ${q.title}${q.chapter ? `  (${q.chapter})` : ''}\n${q.kind}, ${q.size}, Stufe ${q.level}, öffnet: ${q.when || 'sofort'}\nLohn: ${rw.xp} Erfahrung, ${rw.gold} Gold${rw.item ? `, Gegenstand (${rw.item.rarity})` : ''}\n\n${q.summary}\n${q.description}\n`);
  if (q.offer) { out(`## Angebot (${q.giver || q.find?.label})`); pages(q.offer.say); out(`  » ${q.offer.accept}`); pages(q.offer.thanks, '     '); out(`  » ${q.offer.later || 'Ein andermal.'}\n`); }
  for (const s of q.steps) {
    out(`## ${s.id}  [${s.kind}${s.kind === 'end' || s.kind === 'branch' ? '' : `, ${spot(s)}`}]${s.if ? `  wenn ${s.if}, sonst ${s.else || s.next}` : ''}${eff(s)}`);
    if (s.obj) out(`  Ziel: ${s.obj}`);
    if (s.who) out(`  ${s.who[0] === '@' ? q.figures[s.who.slice(1)]?.name : s.who}:`);
    pages(s.intro); if (s.title) out(`  ${s.title}`); pages(s.text); pages(s.say);
    for (const f of s.finds || []) { out(`  ◇ ${f.label}: ${f.text}`); if (f.clue) out(`      Spur: ${f.clue}`); }
    if (s.foes || s.boss) out(`  Gegner: ${s.boss ? `${s.boss.name} (${s.boss.type}) ` : ''}${s.foes.theme || s.foes.mix?.map((m) => `${m.n}× ${V.FOES[m.type]}`).join(', ') || ''}${s.waves ? `, ${s.waves} Wellen` : ''}`);
    for (const c of s.choices || []) { out(`  » ${c.label}${c.if ? `  [${c.if}]` : ''}${c.ask ? '  (Nachfrage)' : `  → ${c.next}`}${eff(c)}`); pages(c.say, '     '); }
    pages(s.done); for (const c of s.cases || []) out(`  wenn ${c.if} → ${c.next}`);
    if (s.fail) out(`  Scheitern${s.fail.after ? ` nach ${s.fail.after} s` : ''}${s.fail.death ? ' bei Tod' : ''} → ${s.fail.next}`);
    if (s.kind !== 'end' && !s.choices) out(`  → ${s.next}`);
    out();
  }
  for (const e of q.echo || []) { out(`Nachhall ${e.who}${e.if ? ` [${e.if}]` : ''}:`); pages(e.say); }
  for (const t of q.traces || []) out(`Spur ${spot(t)}${t.if ? ` [${t.if}]` : ''}: ${t.label}. ${t.text}`);
  process.exit(0);
}

if (cmd === 'liste') {
  out('Hauptgeschichte'); for (const q of base.filter((x) => x.kind === 'main').sort((a, b) => a.order - b.order)) out(`  ${String(q.order).padStart(3)}  ${q.id.padEnd(24)} ${q.title}${q.requires.length ? `  ← ${q.requires.join(', ')}` : ''}`);
  out('\nNebenquests des Grundspiels'); for (const q of base.filter((x) => x.kind !== 'main')) out(`       ${q.id.padEnd(24)} ${q.title}${q.requires.length ? `  ← ${q.requires.join(', ')}` : ''}`);
  out('\nQuestakten'); for (const a of akten) out(`  ${a.kind === 'main' ? String(a.order).padStart(3) : '   '}  ${a.id.padEnd(24)} ${a.title.de}  (${a.size || 'mittel'}, ${a.giver || a.start})  ← ${a.when || 'sofort'}`);
  process.exit(0);
}

if (cmd === 'welt') {
  const T = {
    orte: () => { for (const [id, a] of Object.entries(V.AREAS)) { out(`${id}: ${a.name}${a.levels ? `, Ebenen 1–${a.levels}` : ''}${a.open ? `, offen nach ${a.open}` : ''}${a.calm ? ', kein Kampf' : ''}`); table(a.spots, (s) => s.de); } out('province: <Id> (jede offene Provinz)'); table(V.PROVINCE_SPOTS); },
    personen: () => { table(V.PERSONS, (p) => `${p.town ? 'Hallstein' : 'unterwegs'}${p.after ? `, ab ${p.after}` : ''}${p.until ? `, bis ${p.until}` : ''}: ${p.de}`); out('In Provinzdörfern:'); table(Object.fromEntries(Object.entries(V.VILLAGE_ROLES).map(([k, v]) => [`vil:${k}`, v]))); out('Vorbilder für eigene Figuren (look):'); table(V.LOOKS, (l) => l.join(', ')); },
    dinge: () => table(V.PROPS),
    gegner: () => { out('Gruppen (foes.theme)'); table(V.THEMES); out('Einzelne (foes.mix, boss.type, hunt.target)'); table(V.FOES); },
    taten: () => table(V.DEEDS, (d) => `${d.de}${Object.keys(d.get({})).length ? `  (match: ${Object.keys(d.get({})).join(', ')})` : ''}`),
    bedingungen: () => table(COND_KINDS),
    abschnitte: () => table(KINDS, (k) => `${k.de}\n${' '.repeat(21)}braucht: ${k.need.join(', ')}${k.may.length ? `; kann: ${k.may.join(', ')}` : ''}`),
    folgen: () => table(EFFECTS),
    provinzen: () => { for (const [r, n] of Object.entries(V.OPEN_REALMS)) { out(`${n}`); for (const [id, p] of Object.entries(provinces)) if (p.realm === +r && p.burg) out(`  ${id.padStart(4)}  ${p.burg}, ${p.name} (Gefahr ${p.danger})`); } },
    faeden: () => { for (const [k, t] of Object.entries(THREADS)) { out(`${k}: ${t.title}`); t.fragments.forEach(([a, b], i) => out(`   ${i + 1}. ${a}: ${b}`)); } },
    wissen: () => { out('Erst nach einer Quest bekannt:'); for (const k of V.KNOWLEDGE) out(`  ${String(k.re)}  ${k.after ? `ab ${k.after}` : 'nie'}: ${k.why}`); out('Nie benutzen:'); for (const [re, s] of V.FORBIDDEN) out(`  ${re}: ${s}`); },
  };
  if (arg && !T[arg]) { console.error(`Themen: ${Object.keys(T).join(', ')}`); process.exit(1); }
  for (const [k, f] of Object.entries(T)) if (!arg || k === arg) { out(`\n=== ${k} ===`); f(); }
  process.exit(0);
}

out(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
