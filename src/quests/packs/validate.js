// Prüfung der Questakten: Felder, Verweise, Ablauf, Texte, Geschichte. Rein (ohne G, ohne three.js): benutzt von
// tools/quest.mjs (Kommandozeile) und der Verwaltung (src/admin). Regeln in Worten: documents/questsystem/QUEST_HANDBUCH.md
//
//   check(akte, ctx) → { issues: [{ lv: 'fehler'|'warnung', at, msg }], paths, ends }
//   ctx = { quests: { id: { requires, pack } }, provinces: { id: { name, realm, burg } }, items? }  (context() baut quests)
import { parse, refs, needs, minLevel, COND_KINDS } from './cond.js';
import { isL, exits } from './engine.js';
import { normalize, rewardOf } from './compile.js';
import { AREAS, PROVINCE_SPOTS, PROVINCE_CALM, OPEN_REALMS, VILLAGE_ROLES, PERSONS, LOOKS, PROPS, THEMES, FOES, DEEDS, SIZES, RARITIES, RESOURCES, MATERIALS, BONDS, PHASES, KNOWLEDGE, FORBIDDEN } from './vocab.js';

const SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'shoulders', 'gloves', 'boots', 'belt', 'ring', 'amulet'];
const CLASSES = ['ironclad', 'hexweaver', 'gravecaller'];
const FAMILIES = ['ghouls', 'knights', 'skeletons', 'imps', 'wardens', 'bloated', 'worms', 'any'];
const THREAD_IDS = ['stein', 'orden', 'krone', 'schleier', 'tiefe'];
const LOOK_IDS = new Set(Object.values(LOOKS).flat());

/** Felder der Akte: Name → Pflicht? */
export const FIELDS = {
  id: 1, kind: 1, act: 0, order: 0, chapter: 0, title: 1, summary: 1, description: 1, giver: 0, start: 0, find: 0, when: 0, level: 0, size: 0,
  reward: 0, offer: 0, figures: 0, steps: 1, echo: 0, traces: 0, notes: 0,
};
const COMMON = ['id', 'kind', 'obj', 'hint', 'log', 'area', 'level', 'province', 'at', 'anywhere', 'next', 'if', 'else', 'set', 'do', 'fail'];
/** Abschnittsarten: need = Pflichtfelder, may = weitere Felder, de = Erklärung. */
export const KINDS = {
  talk: { need: ['who', 'say', 'obj'], may: ['choices'], de: 'Gespräch mit einer Figur, auf Wunsch mit Antworten' },
  search: { need: ['finds', 'obj', 'at'], may: ['ordered', 'foes', 'done', 'label'], de: 'Fundstücke suchen und lesen (ordered: in fester Folge)' },
  use: { need: ['label', 'obj', 'at'], may: ['prop', 'say', 'choices', 'foes', 'boss', 'intro', 'done'], de: 'ein Gegenstand mit eigener Szene, auf Wunsch mit Kampf davor und Antworten' },
  guard: { need: ['label', 'foes', 'obj', 'at'], may: ['prop', 'waves', 'intro', 'done'], de: 'Gegenstand berühren, dann Wellen abwehren' },
  fight: { need: ['obj', 'at'], may: ['foes', 'boss', 'intro', 'done', 'label'], de: 'Kampf, der beim Näherkommen beginnt' },
  hunt: { need: ['target', 'count', 'obj'], may: ['drop', 'foes', 'done', 'label'], de: 'eine Zahl Gegner besiegen, auf Wunsch mit Beute' },
  escort: { need: ['who', 'at', 'to', 'obj'], may: ['foes', 'done'], de: 'eine Figur sicher von at nach to bringen' },
  reach: { need: ['obj', 'at'], may: ['r', 'done', 'label'], de: 'an einen Ort gehen' },
  node: { need: ['obj', 'province'], may: ['done', 'label'], de: 'den Knoten einer Provinz zum Klingen bringen' },
  deed: { need: ['on', 'obj'], may: ['match', 'count', 'done', 'label'], de: 'eine Tat irgendwo in der Welt (Liste DEEDS)' },
  wait: { need: ['until', 'obj'], may: ['done', 'label'], de: 'warten, bis die Tageszeit da ist' },
  branch: { need: ['cases', 'next'], may: [], de: 'unsichtbare Weiche nach Merkern' },
  end: { need: ['title', 'text'], may: ['say', 'do'], de: 'ein Ausgang der Quest' },
};
/** Folgen (do): Feld → Erklärung. */
export const EFFECTS = {
  flag: 'globaler Merker des Charakters (value: Wert, sonst true)', gold: 'Gold geben oder nehmen', xp: 'Erfahrung als Anteil einer Stufe (0.05 = 5 %)',
  resources: 'Siedlungsgüter { wood, stone, iron, essence, food }', materials: 'Handwerk { scrap, dust, embers }', item: 'Gegenstand { rarity, slot? }',
  bond: 'Ansehen { volk, orden, krone, tiefe }', fragment: 'nächstes Bruchstück eines Fadens', heal: 'Held voll heilen', phase: 'Tageszeit setzen', toast: 'kurze Einblendung', shake: 'Erschütterung',
};

/** Verzeichnis aller Quests für ctx.quests aus QUESTS (Grundspiel) und Akten. */
export function context(baseQuests, akten, provinces = {}) {
  const quests = {};
  for (const q of baseQuests) if (!q.pack) quests[q.id] = { requires: q.requires || [], title: q.title };
  for (const a of akten) { let r = []; try { r = needs(a.when); } catch (e) { /* meldet check() */ } quests[a.id] = { requires: r, pack: a, title: a.title?.de }; }
  return { quests, provinces };
}
/** Alle Quests, die sicher vorbei sind, wenn diese hier vorbei sind. */
export function closure(ids, quests) {
  const out = new Set(), todo = [...ids];
  while (todo.length) { const id = todo.pop(); if (out.has(id)) continue; out.add(id); todo.push(...(quests[id]?.requires || [])); }
  return out;
}

const near = (word, list) => {
  const d = (a, b) => { const m = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = m[0]; m[0] = i; for (let j = 1; j <= b.length; j++) { const t = m[j]; m[j] = Math.min(m[j] + 1, m[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return m[b.length]; };
  const best = list.map((x) => [d(String(word), x), x]).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(2, String(word).length / 3) ? ` Meintest du „${best[1]}“?` : ` Möglich: ${list.slice(0, 24).join(', ')}`;
};

export function check(src, ctx) {
  const issues = [], err = (at, msg) => issues.push({ lv: 'fehler', at, msg }), warn = (at, msg) => issues.push({ lv: 'warnung', at, msg });
  const done = (extra = {}) => ({ issues, paths: 0, ends: [], ...extra });
  const oneOf = (at, what, v, list) => { if (!list.includes(v)) { err(at, `${what} „${v}“ gibt es nicht.${near(v, list)}`); return false; } return true; };

  // ---------------------------------------------------------------------------------------------- Grundform
  if (!src || typeof src !== 'object') { err('Akte', 'Die Datei hat keinen default-Export mit defineQuest({ … }).'); return done(); }
  for (const [k, must] of Object.entries(FIELDS)) if (must && src[k] == null) err('Akte', `Feld „${k}“ fehlt.`);
  for (const k of Object.keys(src)) if (!(k in FIELDS)) err('Akte', `Unbekanntes Feld „${k}“.${near(k, Object.keys(FIELDS))}`);
  if (!Array.isArray(src.steps) || !src.steps.length) return done();
  if (!/^[a-z][A-Za-z0-9]{3,39}$/.test(src.id || '')) err('id', 'Die id ist camelCase ohne Umlaute, 4 bis 40 Zeichen.');
  if (ctx.quests[src.id] && !ctx.quests[src.id].pack) err('id', 'Diese id gehört schon einer Quest des Grundspiels.');
  oneOf('kind', 'Art', src.kind, ['main', 'side']);
  if (src.size) oneOf('size', 'Größe', src.size, Object.keys(SIZES));
  if (src.kind === 'main' && src.order == null) err('order', 'Eine Hauptquest braucht order (ihr Platz in der Geschichte).');
  const start = src.start || 'talk';
  oneOf('start', 'Beginn', start, ['talk', 'find', 'auto']);
  if (start === 'talk' && !src.giver) err('giver', 'start: talk braucht einen Auftraggeber (giver).');
  if (start !== 'auto' && !src.offer) err('offer', 'offer fehlt: { say, accept, later?, thanks? }.');
  if (start === 'find' && !src.find) err('find', 'start: find braucht find: { area|province, at, prop, label }.');

  // ---------------------------------------------------------------------------------------------- Bedingungen
  const ownFlags = new Set(), stepIds = new Set(src.steps.map((s) => s.id));
  for (const s of src.steps) for (const o of [s, ...(s.choices || [])]) for (const f of [].concat(o.set || [])) ownFlags.add(f);
  const usedFlags = new Set();
  const cond = (at, expr, own = true) => {
    if (!expr) return;
    let list;
    try { list = refs(expr); } catch (e) { err(at, e.message); return; }
    for (const r of list) {
      if (r.kind === 'own') { if (!own) err(at, `„${r.arg}“: Hier gelten nur Bedingungen mit Art, etwa quest:, flag:, level.`); else if (!ownFlags.has(r.arg)) err(at, `Merker „${r.arg}“ wird nirgends mit set gesetzt.${near(r.arg, [...ownFlags])}`); usedFlags.add(r.arg); continue; }
      if (!(r.kind in COND_KINDS)) { err(at, `Bedingungsart „${r.kind}“ gibt es nicht.${near(r.kind, Object.keys(COND_KINDS))}`); continue; }
      if (r.kind === 'quest') { oneOf(at, 'Quest', r.arg, Object.keys(ctx.quests)); if (r.op && !['locked', 'available', 'active', 'done'].includes(r.v)) err(at, `Queststand „${r.v}“ gibt es nicht.`); if (r.arg === src.id) err(at, 'Eine Quest kann nicht auf sich selbst warten.'); }
      if (r.kind === 'mark' || r.kind === 'ending') {
        const [qid, m] = r.arg.split('.'), p = ctx.quests[qid]?.pack;
        if (!p) err(at, `„${qid}“ ist keine Questakte.`);
        else if (r.kind === 'mark' && !p.steps.some((s) => [s, ...(s.choices || [])].some((o) => [].concat(o.set || []).includes(m)))) err(at, `Die Akte „${qid}“ setzt keinen Merker „${m}“.`);
        else if (r.kind === 'ending' && r.op && !p.steps.some((s) => s.kind === 'end' && s.id === r.v)) err(at, `Die Akte „${qid}“ hat keinen Ausgang „${r.v}“.`);
      }
      if (r.kind === 'step') oneOf(at, 'Abschnitt', r.arg, [...stepIds]);
      if (r.kind === 'class') oneOf(at, 'Klasse', r.arg, CLASSES);
      if (r.kind === 'bond') oneOf(at, 'Ansehen', r.arg, Object.keys(BONDS));
      if (r.kind === 'thread') oneOf(at, 'Faden', r.arg, THREAD_IDS);
      if (r.kind === 'area') oneOf(at, 'Gebiet', r.arg, [...Object.keys(AREAS), 'province']);
      if (r.kind === 'node' && !['sealed', 'broken', 'ringing'].includes(r.v)) err(at, 'node:<Provinz>=sealed|broken|ringing');
    }
  };
  cond('when', src.when, false);
  if (!src.when) warn('when', 'Ohne when ist die Quest ab der ersten Minute offen. Ist das gewollt?');
  let past = new Set();
  try { past = closure(needs(src.when), ctx.quests); } catch (e) { /* schon gemeldet */ }
  const also = (expr) => { try { const n = needs(expr); return n.length ? new Set([...past, ...closure(n, ctx.quests)]) : past; } catch (e) { return past; } };
  if (src.when && src.level) { let m = 0; try { m = minLevel(src.when); } catch (e) { /* gemeldet */ } if (m > src.level) err('level', `level ${src.level} liegt unter der Mindeststufe aus when (${m}).`); }

  // ---------------------------------------------------------------------------------------------- Texte
  const text = (at, v, max, { know = past, min = 1, plain = false } = {}) => {
    if (v == null) { err(at, 'Text fehlt.'); return; }
    if (!isL(v)) { err(at, 'Text muss L(\'Deutsch\', \'English\') sein.'); return; }
    for (const k of ['de', 'en']) {
      const t = v[k];
      if (!t || t.trim().length < min) { err(at, `${k === 'de' ? 'Deutscher' : 'Englischer'} Text fehlt.`); continue; }
      if (t.length > max) warn(at, `${k}: ${t.length} Zeichen, üblich sind höchstens ${max}.`);
      if (t !== t.trim() || /  /.test(t)) warn(at, `${k}: überzählige Leerzeichen.`);
      if (/[–—]/.test(t)) warn(at, `${k}: Gedankenstrich. Schreib zwei Sätze oder ein Komma.`);
      if (/["]/.test(t)) err(at, `${k}: gerade Anführungszeichen. ${k === 'de' ? 'Deutsch: „…“' : 'Englisch: “…”'}`);
      if (k === 'de' && (t.match(/„/g) || []).length !== (t.match(/“/g) || []).length) err(at, 'de: Anführungszeichen „…“ gehen nicht auf.');
      if (k === 'en' && (/„/.test(t) || (t.match(/“/g) || []).length !== (t.match(/”/g) || []).length)) err(at, 'en: Anführungszeichen “…” gehen nicht auf.');
      for (const m of t.match(/\{\w+\}/g) || []) if (m !== '{held}') err(at, `${k}: Platzhalter ${m} gibt es nicht (nur {held}).`);
      for (const [re, statt] of FORBIDDEN) { const m = re.exec(t); if (m) err(at, `${k}: „${m[0]}“ gehört nicht in diese Welt. Stattdessen: ${statt}`); }
      for (const K of KNOWLEDGE) { const m = K.re.exec(t); if (m && !(K.after && know.has(K.after))) err(at, `${k}: „${m[0]}“ ist hier noch nicht bekannt. ${K.why}${K.after ? ` (when oder if braucht quest:${K.after})` : ''}`); }
    }
    if (v.de && v.de === v.en && v.de.length > 14 && !plain) warn(at, 'Beide Sprachen sind gleich.');
    if (v.de && v.en && v.de.length > 60 && (v.en.length < v.de.length * 0.5 || v.en.length > v.de.length * 1.7)) warn(at, 'Die Übersetzung ist viel kürzer oder länger als das Original.');
  };
  const pageList = [], sceneList = [];      // Seiten mit Bedingung; ganze Szenen (dürfen nie leer sein)
  const pagesOf = (at, v, know, step, choice) => {
    const list = [].concat(v ?? []);
    if (step && list.length && list.every((p) => p?.if)) sceneList.push({ at, step, choice, ifs: list.map((p) => p.if) });
    if (!list.length) { err(at, 'Mindestens eine Seite Text.'); return; }
    list.forEach((p, i) => {
      const w = list.length > 1 ? `${at}[${i}]` : at;
      if (isL(p)) { text(w, p, 420, { know }); return; }
      if (!p || !isL(p.t)) { err(w, 'Seite muss L(…) oder { if, t: L(…) } sein.'); return; }
      cond(w, p.if); text(w, p.t, 420, { know: new Set([...know, ...also(p.if)]) });
      pageList.push({ at: w, if: p.if, step, choice });
    });
  };
  text('title', src.title, 42, { plain: true }); text('summary', src.summary, 140); text('description', src.description, 420);
  if (src.chapter) text('chapter', src.chapter, 40, { plain: true });

  // ---------------------------------------------------------------------------------------------- Orte, Figuren, Folgen
  const spot = (at, p, v, { fight = false, must = true } = {}) => {
    const site = typeof v === 'object' && v ? v.spot : v;
    if (p.province) {
      const P = ctx.provinces[p.province];
      if (!P) { if (Object.keys(ctx.provinces).length) err(at, `Provinz ${p.province} gibt es nicht.`); }
      else if (!OPEN_REALMS[P.realm]) err(at, `Provinz ${p.province} (${P.name}) liegt hinter dem Schleier. Offen sind: ${Object.values(OPEN_REALMS).join(', ')}.`);
      else if (!P.burg) warn(at, `Provinz ${p.province} (${P.name}) hat kein eigenes Dorf.`);
      if (!past.has('aleitsHint') && !past.has('ashAtTheGate')) err(at, 'Provinzen erreicht man erst nach „Sturm auf Hallstein“: when braucht quest:ashAtTheGate oder später.');
      if (site && typeof v !== 'number' && !(typeof v === 'object' && v.x != null)) oneOf(at, 'Platz', site, Object.keys(PROVINCE_SPOTS));
      if (fight && PROVINCE_CALM.has(site)) err(at, `Am Platz „${site}“ leben Leute: kein Kampf.`);
    } else if (p.area) {
      if (!oneOf(at, 'Gebiet', p.area, Object.keys(AREAS))) return;
      const A = AREAS[p.area];
      if (A.open && !past.has(A.open)) err(at, `${A.name} öffnet sich erst mit „${A.open}“: when braucht quest:${A.open}.`);
      if (p.level && p.level > (A.levels || 1)) err(at, `${A.name} hat nur ${A.levels || 1} Ebene(n).`);
      if (fight && A.calm) err(at, `In ${A.name} wird nicht gekämpft.`);
      if (site && !(typeof v === 'object' && v.x != null)) oneOf(at, 'Platz', site, Object.keys(A.spots));
    } else if (v) err(at, 'Platz ohne Gebiet: area oder province fehlt.');
    if (must && !v) err(at, 'at fehlt (Platz aus dem Wortschatz).');
  };
  const figures = src.figures || {}, usedFigs = new Set();
  const person = (at, who, p = {}, know = past) => {
    if (!who) return;
    if (who[0] === '@') { const k = who.slice(1); usedFigs.add(k); if (!figures[k]) err(at, `Figur „${who}“ fehlt in figures.${near(k, Object.keys(figures))}`); return; }
    if (who.startsWith('vil:')) { oneOf(at, 'Dorfrolle', who.slice(4), Object.keys(VILLAGE_ROLES)); if (!p.province) err(at, 'vil:… gibt es nur in einer Provinz (province: Id).'); return; }
    if (!oneOf(at, 'Figur', who, Object.keys(PERSONS))) return;
    const P = PERSONS[who];
    if (P.after && !know.has(P.after)) err(at, `${who} ist erst nach „${P.after}“ da: when braucht quest:${P.after}.`);
    if (P.until && know.has(P.until)) err(at, `${who} gibt es nach „${P.until}“ nicht mehr.`);
    if (p.area === 'town' && !P.town) err(at, `${who} wohnt nicht in Hallstein. Gib einen anderen Ort an.`);
  };
  for (const [k, f] of Object.entries(figures)) {
    const at = `figures.${k}`;
    if (!/^[a-z][A-Za-z0-9]*$/.test(k)) err(at, 'Schlüssel klein, ohne Umlaute.');
    for (const x of Object.keys(f)) if (!['name', 'title', 'look', 'nod', 'stand'].includes(x)) err(at, `Unbekanntes Feld „${x}“.`);
    text(`${at}.name`, f.name, 34, { plain: true }); if (f.title) text(`${at}.title`, f.title, 44, { plain: true }); if (f.nod) text(`${at}.nod`, f.nod, 160); else warn(at, 'nod fehlt: was die Figur sagt, wenn es nichts zu besprechen gibt.');
    if (!LOOK_IDS.has(f.look)) err(at, `Vorbild „${f.look}“ gibt es nicht.${near(f.look, [...LOOK_IDS])}`);
    [].concat(f.stand || []).forEach((w, i) => { spot(`${at}.stand[${i}]`, w, w.at); cond(`${at}.stand[${i}]`, w.if); });
  }
  const effects = (at, list) => [].concat(list || []).forEach((e, i) => {
    const w = `${at}.do[${i}]`;
    for (const k of Object.keys(e)) if (!(k in EFFECTS) && k !== 'value') err(w, `Folge „${k}“ gibt es nicht.${near(k, Object.keys(EFFECTS))}`);
    if (e.bond) for (const [k, n] of Object.entries(e.bond)) { oneOf(w, 'Ansehen', k, Object.keys(BONDS)); if (Math.abs(n) > 3) err(w, 'Ansehen ändert sich um höchstens 3.'); }
    if (e.resources) Object.keys(e.resources).forEach((k) => oneOf(w, 'Gut', k, Object.keys(RESOURCES)));
    if (e.materials) Object.keys(e.materials).forEach((k) => oneOf(w, 'Material', k, Object.keys(MATERIALS)));
    if (e.item) { oneOf(w, 'Seltenheit', e.item.rarity, RARITIES); if (e.item.slot) oneOf(w, 'Platz am Körper', e.item.slot, SLOTS); }
    if (e.fragment) oneOf(w, 'Faden', e.fragment, THREAD_IDS);
    if (e.phase) oneOf(w, 'Tageszeit', e.phase, Object.keys(PHASES));
    if (e.toast) text(w, e.toast, 110);
    if (e.xp && e.xp > 0.15) err(w, 'xp in do ist ein Anteil einer Stufe, höchstens 0.15. Der Hauptlohn kommt aus size.');
    if (e.flag && !/^[a-z]\w+$/i.test(e.flag)) err(w, `Merkername „${e.flag}“ ist ungültig.`);
  });
  const foes = (at, s) => {
    const f = s.foes;
    if (f) {
      for (const k of Object.keys(f)) if (!['theme', 'n', 'mix', 'toast'].includes(k)) err(at, `foes kennt „${k}“ nicht (theme, n, mix, toast).`);
      if (f.mix) f.mix.forEach(([t, n]) => { oneOf(at, 'Gegner', t, Object.keys(FOES)); if (!(n > 0 && n <= 8)) err(at, 'foes.mix: Anzahl 1 bis 8 je Art.'); });
      else oneOf(at, 'Gegnergruppe', f.theme, Object.keys(THEMES));
      if (f.n > 3) err(at, 'foes.n höchstens 3.');
      if (f.toast) text(`${at}.toast`, f.toast, 110);
    }
    if (s.boss) { oneOf(`${at}.boss`, 'Gegner', s.boss.type, Object.keys(FOES)); text(`${at}.boss.name`, s.boss.name, 34, { plain: true }); }
  };
  const costOk = (at, c) => { for (const k of Object.keys(c)) if (!['gold', 'resources', 'materials'].includes(k)) err(at, `cost kennt „${k}“ nicht.`); Object.keys(c.resources || {}).forEach((k) => oneOf(at, 'Gut', k, Object.keys(RESOURCES))); Object.keys(c.materials || {}).forEach((k) => oneOf(at, 'Material', k, Object.keys(MATERIALS))); };

  // ---------------------------------------------------------------------------------------------- Angebot, Fund
  let q;
  try { q = normalize(src); } catch (e) { err('Akte', `Aufbau nicht lesbar: ${e.message}`); return done(); }
  if (src.offer) {
    pagesOf('offer.say', src.offer.say, past); text('offer.accept', src.offer.accept, 90); if (src.offer.later) text('offer.later', src.offer.later, 90); if (src.offer.thanks) pagesOf('offer.thanks', src.offer.thanks, past);
    for (const k of Object.keys(src.offer)) if (!['say', 'accept', 'later', 'thanks'].includes(k)) err('offer', `Unbekanntes Feld „${k}“.`);
  }
  if (src.giver) {
    const first = q.steps.find((s) => s.area);
    person('giver', src.giver, src.giver.startsWith('vil:') ? { province: src.giver && first?.pid } : {});
    if (src.giver.startsWith('vil:')) err('giver', 'Dorfbewohner als Auftraggeber: Das übernehmen die Erzählungen (src/quests/sagas). Nimm eine eigene Figur mit stand.');
    if (src.giver[0] === '@' && !figures[src.giver.slice(1)]?.stand) err('giver', 'Eine eigene Figur als Auftraggeber braucht figures.x.stand, sonst steht sie nirgends.');
    if (src.giver[0] !== '@' && PERSONS[src.giver] && !PERSONS[src.giver].town) err('giver', `${src.giver} wohnt nicht in Hallstein und kann keine Quest vergeben.`);
  }
  if (src.find) { spot('find', src.find, src.find.at); oneOf('find.prop', 'Gegenstand', src.find.prop, Object.keys(PROPS)); text('find.label', src.find.label, 44); }

  // ---------------------------------------------------------------------------------------------- Abschnitte
  const seen = new Set();
  q.steps.forEach((s, i) => {
    const raw = src.steps[i], at = `steps.${s.id || i}`, K = KINDS[s.kind];
    if (!/^[a-z][A-Za-z0-9]*$/.test(s.id || '')) err(at, 'id des Abschnitts: klein beginnend, ohne Umlaute.');
    if (seen.has(s.id)) err(at, `id „${s.id}“ kommt doppelt vor.`); seen.add(s.id);
    if (!K) { oneOf(at, 'Art', s.kind, Object.keys(KINDS)); return; }
    for (const k of Object.keys(raw)) if (![...COMMON, ...K.need, ...K.may].includes(k)) err(at, `Feld „${k}“ passt nicht zu ${s.kind}.${near(k, [...COMMON, ...K.need, ...K.may])}`);
    for (const k of K.need) if (raw[k] == null && !(k === 'province' && s.pid)) err(at, `${s.kind} braucht „${k}“.`);
    cond(at, s.if);
    const know = also(s.if);
    const fights = !!(s.foes || s.boss);
    if (!['end', 'branch', 'deed', 'wait', 'talk'].includes(s.kind) && !s.anywhere) { if (!s.area) err(at, 'Ort fehlt: area oder province (gilt dann auch für die folgenden Abschnitte).'); spot(at, s, s.at, { fight: fights, must: K.need.includes('at') }); } else if (s.area || s.pid) spot(at, s, s.at, { must: false });
    if (s.obj) text(`${at}.obj`, s.obj, 90, { know }); if (s.hint) text(`${at}.hint`, s.hint, 200, { know }); if (s.log) text(`${at}.log`, s.log, 110, { know });
    for (const k of ['intro']) if (s[k]) text(`${at}.${k}`, s[k], 160, { know });
    if (s.label) text(`${at}.label`, s.label, 44, { know, plain: true });
    if (s.done) pagesOf(`${at}.done`, s.done, know, s.id);
    if (s.say) pagesOf(`${at}.say`, s.say, know, s.id);
    if (s.prop) oneOf(`${at}.prop`, 'Gegenstand', s.prop, Object.keys(PROPS));
    if (s.who) { person(`${at}.who`, s.who, s, know); if (!raw.at && s.kind === 'talk' && s.area !== 'town' && !s.who.startsWith('vil:')) err(at, 'at fehlt: Wo steht die Figur?'); if (!raw.at && s.who[0] === '@') err(at, 'at fehlt: Wo steht die Figur?'); }
    if (fights) foes(`${at}.foes`, s);
    if (s.kind === 'fight' && !fights) err(at, 'fight braucht foes oder boss.');
    if (s.waves > 4) err(at, 'Höchstens 4 Wellen.');
    if (s.kind === 'escort' && s.to) spot(`${at}.to`, s, s.to);
    (s.finds || []).forEach((f, k) => {
      const w = `${at}.finds[${k}]`;
      for (const x of Object.keys(f)) if (!['prop', 'label', 'text', 'clue'].includes(x)) err(w, `Unbekanntes Feld „${x}“.`);
      oneOf(w, 'Gegenstand', f.prop, Object.keys(PROPS)); text(`${w}.label`, f.label, 44, { know }); text(`${w}.text`, f.text, 420, { know }); if (f.clue) text(`${w}.clue`, f.clue, 120, { know });
    });
    if (s.finds && (s.finds.length < 1 || s.finds.length > 6)) err(at, 'finds: 1 bis 6 Fundstücke.');
    if (s.kind === 'hunt') { oneOf(at, 'Ziel', s.target, [...Object.keys(FOES), ...FAMILIES]); if (s.count > 30) err(at, 'hunt: höchstens 30.'); if (s.drop) text(`${at}.drop`, s.drop.name, 60); if (AREAS[s.area]?.calm) err(at, 'Hier gibt es keine Gegner.'); if (s.pid && !s.foes) warn(at, 'In Provinzen gibt es nicht überall Gegner: Gib foes an.'); }
    if (s.kind === 'deed') oneOf(at, 'Tat', s.on, Object.keys(DEEDS));
    if (s.kind === 'wait') oneOf(at, 'Tageszeit', s.until, Object.keys(PHASES));
    if (s.kind === 'end') { text(`${at}.title`, s.title, 50); text(`${at}.text`, s.text, 300); }
    if (s.kind === 'branch') (s.cases || []).forEach((c, k) => { cond(`${at}.cases[${k}]`, c.if); if (!c.if) err(`${at}.cases[${k}]`, 'if fehlt.'); if (!c.next) err(`${at}.cases[${k}]`, 'next fehlt.'); });
    effects(at, s.do);
    if (s.fail) { if (!s.fail.next) err(`${at}.fail`, 'next fehlt: Wie geht es nach dem Scheitern weiter?'); if (!s.fail.after && !s.fail.death) err(`${at}.fail`, 'after (Sekunden) oder death: true.'); if (s.fail.after && s.fail.after < 45) warn(`${at}.fail`, 'Unter 45 Sekunden ist selten fair.'); if (s.fail.text) text(`${at}.fail.text`, s.fail.text, 160); }
    if (s.choices) {
      const ids = new Set(), real = s.choices.filter((c) => !c.ask);
      s.choices.forEach((c, k) => {
        const w = `${at}.choices.${c.id || k}`;
        for (const x of Object.keys(c)) if (!['id', 'label', 'if', 'say', 'next', 'set', 'do', 'cost', 'ask'].includes(x)) err(w, `Unbekanntes Feld „${x}“.`);
        if (!c.id || ids.has(c.id)) err(w, 'Jede Antwort braucht eine eigene id.'); ids.add(c.id);
        text(`${w}.label`, c.label, 110, { know }); cond(w, c.if); effects(w, c.do); if (c.cost) costOk(w, c.cost);
        if (c.say) pagesOf(`${w}.say`, c.say, know, s.id, c.id); else if (c.ask) err(w, 'Eine Nachfrage (ask) braucht say.');
      });
      if (!real.length) err(at, 'Mindestens eine Antwort ohne ask, sonst geht es nicht weiter.');
      else if (!real.some((c) => !c.cost && !c.if)) err(at, 'Mindestens eine Antwort ohne cost und ohne if, sonst kann man festsitzen.');
      if (real.length > 1 && new Set(real.map((c) => `${c.next}|${JSON.stringify(c.set || '')}|${JSON.stringify(c.do || '')}|${JSON.stringify(c.cost || '')}`)).size === 1) warn(at, 'Alle Antworten führen zum selben Ergebnis. Eine Entscheidung braucht eine Folge (set, do oder next).');
      if (s.choices.length > 6) warn(at, 'Mehr als 6 Antworten werden unübersichtlich.');
    }
    if (s.kind !== 'end' && !s.next) err(at, 'Der letzte Abschnitt muss ein end sein, oder next fehlt.');
    for (const n of [...exits(s), s.else].filter(Boolean)) if (!stepIds.has(n)) err(at, `Ziel „${n}“ gibt es nicht.${near(n, [...stepIds])}`);
  });
  for (const k of Object.keys(figures)) if (!usedFigs.has(k) && !figures[k].stand) warn(`figures.${k}`, 'Figur wird nicht benutzt.');
  const endKnow = new Set([...past, src.id]);
  (src.echo || []).forEach((e, i) => { const at = `echo[${i}]`; person(at, e.who, e, also(e.if)); cond(at, e.if); [].concat(e.say || []).forEach((t) => text(at, t, 260, { know: new Set([...endKnow, ...also(e.if)]) })); if (!e.say) err(at, 'say fehlt.'); });
  (src.traces || []).forEach((t, i) => { const at = `traces[${i}]`; spot(at, t, t.at); cond(at, t.if); oneOf(at, 'Gegenstand', t.prop, Object.keys(PROPS)); text(`${at}.label`, t.label, 44); text(`${at}.text`, t.text, 420); });
  if (!src.echo?.length) warn('echo', 'Niemand spricht später über diese Quest. Mindestens eine Zeile Nachhall macht die Welt glaubhaft.');
  for (const f of ownFlags) if (!usedFlags.has(f) && !Object.values(ctx.quests).some((o) => o.pack && JSON.stringify(o.pack).includes(`mark:${src.id}.${f}`))) warn('set', `Merker „${f}“ wird gesetzt, aber nirgends abgefragt.`);

  // ---------------------------------------------------------------------------------------------- Lohn und Größe
  const z = SIZES[q.size], def = z && rewardOf({ ...q, reward: null }), rw = z && rewardOf(q);
  if (z) {
    if (rw.xp > def.xp * 1.5 || rw.gold > def.gold * 1.5) err('reward', `Lohn über der Grenze (höchstens das Anderthalbfache von ${def.xp} Erfahrung und ${def.gold} Gold).`);
    if (rw.item) { oneOf('reward.item', 'Seltenheit', rw.item.rarity, RARITIES); if (rw.item.slot) oneOf('reward.item', 'Platz am Körper', rw.item.slot, SLOTS); if (RARITIES.indexOf(rw.item.rarity) > RARITIES.indexOf(z.rarity) + 1) err('reward.item', 'Zu selten für diese Größe.'); }
    const n = q.steps.filter((s) => s.obj).length;
    if (n < z.steps[0] || n > z.steps[1]) warn('size', `${n} Abschnitte mit Ziel, üblich für „${q.size}“ sind ${z.steps.join(' bis ')}.`);
    const g = q.steps.reduce((a, s) => a + [s, ...(s.choices || [])].reduce((b, o) => b + [].concat(o.do || []).reduce((c, e) => c + Math.max(0, e.gold || 0), 0), 0), 0);
    if (g > def.gold) warn('do', `Zwischenlöhne (${g} Gold) übersteigen den Hauptlohn.`);
  }
  if (issues.some((x) => x.lv === 'fehler')) return done();

  // ---------------------------------------------------------------------------------------------- Ablauf: jeder Weg
  const tracked = new Set(); JSON.stringify(src).replace(/step:(\w+)/g, (m, id) => tracked.add(id));
  const maybe = (expr, st) => {               // true / false / null (unbekannt: hängt von der Welt ab)
    if (!expr) return true;
    const ev = (n) => {
      if (n.and) { const l = n.and.map(ev); return l.includes(false) ? false : l.includes(null) ? null : true; }
      if (n.or) { const l = n.or.map(ev); return l.includes(true) ? true : l.includes(null) ? null : false; }
      if (n.not) { const x = ev(n.not); return x === null ? null : !x; }
      if (n.kind === 'own') return n.op ? null : st.f.has(n.arg);
      if (n.kind === 'step') return st.p.has(n.arg);
      if (n.kind === 'quest' && !n.op && past.has(n.arg)) return true;
      return null;
    };
    return ev(parse(expr));
  };
  const by = Object.fromEntries(q.steps.map((s) => [s.id, s])), ends = new Map(), visited = new Set(), states = new Set(), shown = new Set(), answers = new Set();
  let paths = 0, stuck = 0;
  const empty = new Set();
  /** Seiten eines Abschnitts (oder einer Antwort) mit dem Stand st durchgehen: welche erscheinen, bleibt eine Szene leer? */
  const read = (step, choice, st) => {
    for (const p of pageList) if (p.step === step && p.choice === choice && maybe(p.if, st) !== false) shown.add(p.at);
    for (const S of sceneList) if (S.step === step && S.choice === choice && S.ifs.every((e) => maybe(e, st) === false)) empty.add(S.at);
  };
  const walk = (id, st, depth) => {
    const s = by[id];
    if (!s) return;
    if (depth > 200) { if (!stuck++) err(`steps.${id}`, 'Endlosschleife ohne Ausweg.'); return; }
    const skip = maybe(s.if, st);
    if (skip !== true) walk(s.else || s.next, st, depth + 1);
    if (skip === false) return;
    const n = { f: new Set(st.f), p: new Set(st.p) };
    if (tracked.has(id)) n.p.add(id);
    const key = `${id}|${[...n.f].sort()}|${[...n.p].sort()}`;
    if (states.has(key)) return;
    states.add(key); visited.add(id);
    read(id, undefined, n);
    if (s.kind === 'end') { paths++; ends.set(id, (ends.get(id) || 0) + 1); return; }
    if (s.kind === 'branch') { for (const c of s.cases) { const r = maybe(c.if, n); if (r !== false) walk(c.next, n, depth + 1); if (r === true) return; } walk(s.next, n, depth + 1); return; }
    if (s.fail) walk(s.fail.next, n, depth + 1);
    const go = (o, next) => { const m = { f: new Set(n.f), p: n.p }; for (const f of [].concat(s.set || [], o.set || [])) m.f.add(f); if (o.id) read(id, o.id, m); walk(next, m, depth + 1); };
    if (s.choices) {
      const asks = s.choices.filter((c) => c.ask && maybe(c.if, n) !== false);
      for (const c of asks) { answers.add(`${id}.${c.id}`); read(id, c.id, { f: new Set([...n.f, ...[].concat(c.set || [])]), p: n.p }); if (c.set && ![].concat(c.set).every((f) => n.f.has(f))) { const m = { f: new Set([...n.f, ...[].concat(c.set)]), p: n.p }; walk(id, m, depth + 1); } }
      for (const c of s.choices) if (!c.ask && maybe(c.if, n) !== false) { answers.add(`${id}.${c.id}`); go(c, c.next); }
    } else go({}, s.next);
  };
  walk(q.steps[0].id, { f: new Set(), p: new Set() }, 0);
  for (const s of q.steps) {
    if (!visited.has(s.id)) err(`steps.${s.id}`, 'Dieser Abschnitt ist auf keinem Weg erreichbar.');
    else for (const c of s.choices || []) if (!answers.has(`${s.id}.${c.id}`)) err(`steps.${s.id}.choices.${c.id}`, 'Diese Antwort kann nie erscheinen.');
  }
  for (const at of empty) err(at, 'Auf mindestens einem Weg trifft keine der Bedingungen zu, die Szene bliebe leer.');
  for (const p of pageList) if (p.step && !shown.has(p.at)) err(p.at, 'Diese Seite kann nie erscheinen.');
  if (!ends.size) err('Ablauf', 'Kein Weg führt zu einem end.');
  if (['mittel', 'gross', 'haupt'].includes(q.size) && !q.steps.some((s) => s.choices?.filter((c) => !c.ask).length > 1)) warn('Ablauf', 'Keine Entscheidung. Ab „mittel“ soll der Held mindestens einmal wählen.');
  const kinds = new Set(q.steps.filter((s) => s.obj).map((s) => s.kind));
  if (q.steps.filter((s) => s.obj).length > 4 && kinds.size < 3) warn('Ablauf', `Nur ${kinds.size} Arten von Abschnitten. Wechsle zwischen Gespräch, Suche, Kampf, Weg und Entscheidung.`);
  return done({ paths, ends: [...ends.keys()] });
}
