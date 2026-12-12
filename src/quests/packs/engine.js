// Ablauf einer Questakte als reine Funktionen: Texte, Abschnitte, Verzweigungen. Ohne G und ohne three.js, damit Spiel
// (packRunner.js), Prüfung (validate.js) und Verwaltung (src/admin) genau dasselbe rechnen.
import { test } from './cond.js';

/** Ein Text aus L(de, en)? */
export const isL = (v) => !!v && typeof v === 'object' && typeof v.de === 'string' && Object.keys(v).every((k) => k === 'de' || k === 'en');

/** Alle Texte eines Baums in eine Sprache auflösen; {held} und andere Platzhalter einsetzen. */
export function localize(v, lang = 'de', vars = {}) {
  if (isL(v)) return (v[lang] || v.de).replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  if (Array.isArray(v)) return v.map((x) => localize(x, lang, vars));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, localize(x, lang, vars)]));
  return v;
}

/** Seiten (Text oder { if, t }) zu Text; value wie in cond.test. */
export const pages = (list, value) => [].concat(list ?? []).filter(Boolean)
  .filter((p) => typeof p === 'string' || test(p.if, value)).map((p) => (typeof p === 'string' ? p : p.t));

export const stepOf = (q, id) => q.steps.find((s) => s.id === id) || null;

/** Wohin es ab id wirklich geht: überspringt Abschnitte mit unerfülltem „if“ und löst Verzweigungen auf. */
export function settle(q, id, value) {
  for (let guard = 0; guard < 60; guard++) {
    const s = stepOf(q, id);
    if (!s) return null;
    if (s.if && !test(s.if, value)) { id = s.else || s.next; continue; }
    if (s.kind === 'branch') { id = (s.cases.find((c) => test(c.if, value)) || s).next; continue; }
    return s;
  }
  return null;
}

/** Alle Ziele, zu denen ein Abschnitt führen kann. */
export function exits(s) {
  if (s.kind === 'end') return [];
  const out = [];
  if (s.kind === 'branch') out.push(...s.cases.map((c) => c.next), s.next);
  else if (s.choices?.some((c) => !c.ask)) out.push(...s.choices.filter((c) => !c.ask).map((c) => c.next));
  else out.push(s.next);
  if (s.if) out.push(s.else || s.next);
  if (s.fail) out.push(s.fail.next);
  return [...new Set(out.filter(Boolean))];
}
