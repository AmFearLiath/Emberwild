// Bedingungen der Questakten: eine kleine Sprache für „when“ (Quest öffnet sich) und „if“ (Seite, Antwort, Abschnitt).
//
//   'quest:silentBell & level>=8 & !mark:waagegeld.verraten'   '(bond:orden>=2 | flag:kaelenRescued) & night'
//   & und · | oder · ! nicht · ( ) Klammern · Vergleiche = != < <= > >=
//
// Rein und ohne G: Was ein Name bedeutet, sagt der Aufrufer über value(art, name). Namen ohne Art sind Merker der
// eigenen Quest. Arten: siehe COND_KINDS.

export const COND_KINDS = {
  quest: 'Quest ist beendet (quest:id) oder hat einen Stand (quest:id=active)',
  flag: 'globaler Merker des Charakters (flag:bellWarden)',
  mark: 'Merker einer anderen Questakte (mark:questId.merker)',
  ending: 'Ausgang einer anderen Questakte (ending:questId=ausgang)',
  step: 'Abschnitt dieser Quest wurde betreten (step:id)',
  level: 'Stufe des Helden (level>=8)',
  class: 'Klasse: ironclad, hexweaver, gravecaller (class:ironclad)',
  bond: 'Ansehen −10 bis 10 bei volk, orden, krone, tiefe (bond:orden>=2)',
  thread: 'gefundene Bruchstücke eines Fadens (thread:kinder>=2)',
  tale: 'wie oft eine Erzählung gespielt wurde (tale:fehde>=1)',
  node: 'Zustand eines Provinzknotens (node:4=ringing)',
  gold: 'Gold bei sich (gold>=50)',
  area: 'Held steht in diesem Gebiet (area:klause)',
  night: 'es ist Nacht (22 bis 6 Uhr)',
  evening: 'es ist Abend (18 bis 22 Uhr)',
};
const BARE = new Set(['level', 'gold', 'night', 'evening']);

const cache = new Map();
/** Ausdruck → Baum; wirft bei Schreibfehlern. */
export function parse(src) {
  if (cache.has(src)) return cache.get(src);
  const tok = [];
  const re = /\s*(?:([&|()]|!(?!=))|(<=|>=|!=|=|<|>)\s*([\w-]+)|([A-Za-z]\w*(?::[\w.@-]+)?))/y;
  let pos = 0;
  const text = String(src).trim();
  while (pos < text.length) {
    re.lastIndex = pos;
    const m = re.exec(text);
    if (!m) throw new Error(`Bedingung nicht lesbar ab „${text.slice(pos)}“`);
    pos = re.lastIndex;
    tok.push(m[1] ? { t: m[1] } : m[2] ? { t: 'op', op: m[2], v: m[3] } : { t: 'name', v: m[4] });
  }
  let i = 0;
  const or = () => { const l = [and()]; while (tok[i]?.t === '|') { i++; l.push(and()); } return l.length > 1 ? { or: l } : l[0]; };
  const and = () => { const l = [not()]; while (tok[i]?.t === '&') { i++; l.push(not()); } return l.length > 1 ? { and: l } : l[0]; };
  const not = () => {
    const k = tok[i++];
    if (!k) throw new Error(`Bedingung endet zu früh: „${text}“`);
    if (k.t === '!') return { not: not() };
    if (k.t === '(') { const e = or(); if (tok[i++]?.t !== ')') throw new Error(`Klammer fehlt: „${text}“`); return e; }
    if (k.t !== 'name') throw new Error(`Unerwartet „${k.t}“ in „${text}“`);
    const [a, ...b] = k.v.split(':');
    const n = b.length ? { kind: a, arg: b.join(':') } : BARE.has(a) ? { kind: a, arg: '' } : { kind: 'own', arg: a };
    if (tok[i]?.t === 'op') { n.op = tok[i].op; n.v = tok[i].v; i++; }
    return n;
  };
  const tree = or();
  if (i < tok.length) throw new Error(`Überzählig in „${text}“`);
  cache.set(src, tree);
  return tree;
}

const OPS = {
  '=': (a, b) => String(a) === b, '!=': (a, b) => String(a) !== b,
  '<': (a, b) => +a < +b, '<=': (a, b) => +a <= +b, '>': (a, b) => +a > +b, '>=': (a, b) => +a >= +b,
};
/** Wahr? value(kind, arg) liefert den Wert; ohne Vergleich zählt „wahr“, bei quest nur 'done'. Leer = wahr. */
export function test(src, value) {
  if (!src) return true;
  const ev = (n) => {
    if (n.and) return n.and.every(ev);
    if (n.or) return n.or.some(ev);
    if (n.not) return !ev(n.not);
    const x = value(n.kind, n.arg);
    return n.op ? OPS[n.op](x ?? 0, n.v) : n.kind === 'quest' ? x === 'done' : !!x;
  };
  return ev(parse(src));
}

/** Alle Namen eines Ausdrucks: [{kind, arg, op, v}]. */
export function refs(src) {
  const out = [];
  const go = (n) => { if (n.and || n.or) (n.and || n.or).forEach(go); else if (n.not) go(n.not); else out.push(n); };
  if (src) go(parse(src));
  return out;
}

/** Quests, die sicher beendet sind, wenn der Ausdruck wahr ist. */
export function needs(src) {
  const go = (n) => {
    if (n.and) return new Set(n.and.flatMap((x) => [...go(x)]));
    if (n.or) { const l = n.or.map(go); return new Set([...l[0]].filter((x) => l.every((s) => s.has(x)))); }
    if (n.kind === 'quest' && (!n.op || (n.op === '=' && n.v === 'done'))) return new Set([n.arg]);
    if (n.kind === 'ending' && n.op === '=') return new Set([n.arg]);
    return new Set();
  };
  return src ? [...go(parse(src))] : [];
}

/** Mindeststufe, die der Ausdruck verlangt (0: keine). */
export function minLevel(src) {
  const go = (n) => {
    if (n.and) return Math.max(...n.and.map(go));
    if (n.or) return Math.min(...n.or.map(go));
    if (n.kind !== 'level') return 0;
    return n.op === '>=' || n.op === '=' ? +n.v : n.op === '>' ? +n.v + 1 : 0;
  };
  return src ? go(parse(src)) : 0;
}
