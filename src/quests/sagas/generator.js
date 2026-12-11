// Der Planer der Erzählungen: wählt eine Vorlage nach Lage der Welt, besetzt sie, schiebt Begegnungen ein, verkettet die
// Abschnitte und prüft das Ergebnis. Reine Funktionen (kein G, kein DOM); tools/check_sagas.mjs lässt sie in Massen laufen.
// Das Ergebnis ist ein fertig aufgelöster Plan (JSON): Er steht so im Spielstand, spätere Änderungen an den Vorlagen
// berühren laufende Erzählungen nicht.
import { Stage } from './stage.js';
import { encounterPicker } from './encounters.js';
import { hashText, seeded } from '../../data/villagers.js';
import { verschollen, fehde, posten, zuviel } from './arcs/volk.js';
import { register, steinmetz, klang, karawane, lied, schleier, runde } from './arcs/strom.js';
import { wiedersehen, schuld } from './arcs/folge.js';

export const PLAN_VERSION = 1;
export const ARCS = Object.fromEntries([verschollen, fehde, posten, zuviel, register, steinmetz, klang, karawane, lied, schleier, runde,
  wiedersehen, schuld].map((a) => [a.id, a]));

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * world: { provinces (offen, mit pole/stateId/biome/burg), veil: [[x, y]…], nodeState(pid), story, bonds, seen: { arcId: n } }
 * opts: { seed, origin, arc?, heir?, avoid?: Set(arcIds) }
 */
export function planSaga(world, { seed, origin, arc = null, heir = null, avoid = null }) {
  const A = ARCS[arc] || pickArc(world, origin, seeded(`${seed}:arc`), avoid);
  for (let t = 0; ; t++) {
    const S = new Stage({ ...world, seed: `${seed}:${A.id}:${t}`, arc: A.id, origin, heir });
    S._budget = 1 + (S.chance(0.35) ? 1 : 0);
    S.encounters = encounterPicker();
    const meta = A.build(S);
    if (t < 20 && S.clash()) continue;
    return finish(S, A, meta, seed);
  }
}

/** Vorlage nach Lage: Reich, Knoten, Nähe zum Schleier, Fortschritt; oft Erlebtes wird seltener. */
export function pickArc(world, origin, r, avoid) {
  const c = {
    story: world.story || {}, bonds: world.bonds || {}, node: world.nodeState(origin.id), realm: origin.stateId, biome: origin.biome, danger: origin.dangerLevel || 1,
    veil: Math.min(999, ...world.veil.map((v) => dist(v, origin.pole))),
  };
  const list = Object.values(ARCS).filter((a) => !a.sequel && !avoid?.has(a.id))
    .map((a) => ({ a, w: a.weight(c) / (1 + 1.5 * (world.seen?.[a.id] || 0)) })).filter((e) => e.w > 0);
  let x = r() * list.reduce((s, e) => s + e.w, 0);
  return (list.find((e) => (x -= e.w) <= 0) || list[0]).a;
}

/** Angebote eines Dorfes: verschiedene Vorlagen von verschiedenen Leuten, fest je Samen. Ein Erbe steht zuerst. titles: schon gehörte Titel. */
export function planOffers(world, { seed, origin, count = 2, avoid = new Set(), titles = new Set(), heir = null }) {
  const out = [], arcs = new Set(avoid), givers = new Set();
  if (heir) {
    const s = planSaga(world, { seed: `${seed}:heir`, origin, arc: heir.arc, heir });
    out.push(s); givers.add(s.giver.id);
  }
  for (let i = 0; out.length < count && i < 80; i++) {
    const s = planSaga(world, { seed: `${seed}:${i}`, origin, avoid: arcs });
    if (givers.has(s.giver.id) || (i < 50 && titles.has(s.title))) continue;
    arcs.add(s.arc); givers.add(s.giver.id); out.push(s);
  }
  return out;
}

function finish(S, A, meta, seed) {
  const beats = S.beats;
  // Verkettung: ohne Ziel geht es mit dem nächsten Abschnitt weiter. Begegnungen überspringt die Schreibreihenfolge
  // nicht, sie stehen schon vor dem Abschnitt, dem sie vorausgehen.
  const jump = new Set(beats.filter((b) => !b.next && !b.enc));
  beats.forEach((b, i) => { if (b.kind !== 'end' && !b.next) b.next = beats[i + 1]?.id || 'end'; });
  for (let i = 0; i < beats.length; i++) {
    if (!beats[i].enc || beats[i - 1]?.enc) continue;
    let j = i; while (beats[j]?.enc) j++;
    const first = beats[i].id, then = beats[j].id;
    // aus der Begegnung heraus: Wahlen ohne Ziel gehen weiter, wo die Reise hinwollte
    for (let k = i; k < j; k++) for (const c of beats[k].choices || []) if (!c.next) c.next = then;
    // wer ausdrücklich zu diesem Abschnitt wollte, kommt zuerst an der Begegnung vorbei
    beats.forEach((b, k) => {
      if (k >= i && k < j) return;
      if (b.next === then && !jump.has(b)) b.next = first;
      for (const c of b.choices || []) if (c.next === then) c.next = first;
    });
  }
  for (const b of beats) for (const c of b.choices || []) if (!c.next) c.next = b.next;
  const places = Object.fromEntries(Object.values(S.places).map((p) => [p.key, { pid: p.pid, name: p.name, prov: p.prov, full: p.full, realm: p.realm, danger: p.danger }]));
  // Weg, wie er gegangen wird (an Verzweigungen der erste Ast)
  const route = ['A'];
  const byId = new Map(beats.map((b) => [b.id, b]));
  for (let b = beats[0], n = 0; b && n < 60; b = byId.get(b.choices ? b.choices[0].next : b.next), n++) if (b.place && b.place !== route[route.length - 1]) route.push(b.place);
  const figures = {};
  for (const p of Object.values(S.people)) if (p.own) figures[p.key] = { first: p.first, last: p.last, name: p.name, female: p.female, title: p.title || '', look: p.look };
  // Fortsetzungen: jetzt würfeln, ob es eine gibt, und die Person festhalten
  for (const b of beats) for (const c of b.choices || []) {
    if (!c.sequel) continue;
    if (S.r() > c.sequel.chance) { delete c.sequel; continue; }
    const key = c.sequel.person;
    const p = key === 'g' ? meta.giver : S.people[key] || S.people[`${key.toUpperCase()}:aelteste`];
    c.sequel = { arc: c.sequel.arc, how: c.sequel.how, person: { first: p.first, last: p.last, female: p.female, look: p.look || (p.female ? 'martha' : 'gerwin') } };
  }
  const fights = beats.filter((b) => b.foes).length;
  return JSON.parse(JSON.stringify({
    v: PLAN_VERSION, seed, clash: S.clash() || undefined, id: `saga_${hashText(`${seed}:${A.id}:${meta.giver.id}`).toString(36)}`, arc: A.id, sequel: !!A.sequel, truth: meta.truth,
    title: meta.title, summary: meta.summary, hook: meta.hook, offer: meta.offer, accept: meta.accept,
    giver: { id: meta.giver.id, name: meta.giver.name, title: meta.giver.title }, origin: S.places.A.pid, places, route, figures, beats,
    weight: (route.length - 1) * 10 + fights * 6 + beats.length * 2,
  }));
}

/** Alle Texte eines Plans, für Prüfung und Suche. */
export function textsOf(plan) {
  const out = [plan.title, plan.summary, plan.hook, plan.accept, ...plan.offer];
  const say = (l) => [].concat(l || []).forEach((p) => out.push(typeof p === 'string' ? p : p.t));
  for (const b of plan.beats) {
    for (const t of [b.obj, b.log, b.intro, b.label, b.foes?.toast, b.boss?.name]) if (t !== undefined) out.push(t);
    say(b.say); say(b.done); say(b.echo);
    for (const f of b.finds || []) out.push(f.label, f.text, f.clue);
    for (const c of b.choices || []) { out.push(c.label); say(c.say); }
  }
  for (const f of Object.values(plan.figures)) out.push(f.name);
  return out;
}

const KINDS = new Set(['talk', 'search', 'fight', 'guard', 'escort', 'node', 'end']);
const SITE_IDS = new Set(['mine', 'ruins', 'farm', 'champ', 'camp', 'waystone', 'node', 'plaza', 'inn', 'lane']);

/** Fehler eines Plans (leer = spielbar): Wege, Ziele, Figuren, Schauplätze, Texte. */
export function checkPlan(plan) {
  const err = plan.clash ? ['gleiche Vornamen'] : [];
  const byId = new Map();
  for (const b of plan.beats) { if (byId.has(b.id)) err.push(`doppelt: ${b.id}`); byId.set(b.id, b); }
  const outs = (b) => (b.choices ? b.choices.map((c) => c.next) : b.next ? [b.next] : []);
  const seen = new Set(), stack = [plan.beats[0]?.id];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    const b = byId.get(id);
    if (!b) { err.push(`Ziel fehlt: ${id}`); continue; }
    if (b.kind !== 'end' && !outs(b).length) err.push(`Sackgasse: ${id}`);
    stack.push(...outs(b));
  }
  const state = new Map();
  const visit = (id) => {
    if (state.get(id) === 2) return false;
    if (state.get(id) === 1) return true;
    state.set(id, 1);
    const loop = outs(byId.get(id) || {}).some(visit);
    state.set(id, 2);
    return loop;
  };
  if (plan.beats[0] && visit(plan.beats[0].id)) err.push('Kreis');
  for (const b of plan.beats) {
    if (!seen.has(b.id)) err.push(`unerreichbar: ${b.id}`);
    if (!KINDS.has(b.kind)) err.push(`Art: ${b.kind}`);
    if (b.kind === 'end') continue;
    if (!b.pid && !b.area) err.push(`ohne Ort: ${b.id}`);
    if (!b.obj) err.push(`ohne Aufgabe: ${b.id}`);
    for (const k of ['site', 'from', 'to']) if (b[k] && !SITE_IDS.has(b[k])) err.push(`Schauplatz: ${b[k]}`);
    if (b.who?.[0] === '@' && !plan.figures[b.who.slice(1)]) err.push(`Figur fehlt: ${b.who}`);
    if ((b.kind === 'talk' || b.kind === 'escort') && !b.who) err.push(`ohne Gegenüber: ${b.id}`);
    if (b.kind === 'talk' && !b.say?.length) err.push(`stumm: ${b.id}`);
    if (b.kind === 'search' && !b.finds?.length) err.push(`ohne Spuren: ${b.id}`);
    if ((b.kind === 'search' || b.kind === 'fight' || b.kind === 'guard' || b.kind === 'escort') && !b.site && !b.from) err.push(`ohne Schauplatz: ${b.id}`);
    if (b.choices && new Set(b.choices.map((c) => c.id)).size !== b.choices.length) err.push(`Wahl doppelt: ${b.id}`);
  }
  for (const t of textsOf(plan)) {
    if (typeof t !== 'string' || !t.trim()) err.push('leerer Text');
    else if (/undefined|\bnull\b|NaN|\[object|\$\{|  |\.\.(?!\.)|,,| ,| \.|function/.test(t)) err.push(`Text: ${t.slice(0, 160)}`);
    else if ((t.match(/„/g) || []).length !== (t.match(/“/g) || []).length || (t.match(/‚/g) || []).length !== (t.match(/‘/g) || []).length) err.push(`Anführung: ${t.slice(0, 200)}`);
  }
  return err;
}
