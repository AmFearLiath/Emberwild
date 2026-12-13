// Prüft einen Dungeon auf alles, was im Spiel nicht funktionieren würde. → [{ lv: 'fehler'|'hinweis', text, floor, at: {x, z, thing?, edge?} }]
import { EDGES, LIQUIDS, key, cellAt, edgeInfo, flood } from '../doc.js';
import { THINGS, withDefaults, EDGE_FIELDS } from '../things.js';
import { Run } from '../run.js';

const names = (v) => String(v || '').split(/[,|]/).map((x) => x.trim().replace(/^!/, '')).filter(Boolean);
export function check(doc) {
  const out = [], sent = new Set(), keys = new Set(), full = doc.floors.map((f) => ({ f, T: f.things.map((t) => withDefaults(THINGS[t.t]?.fields, { ...t })), E: [...f.edges].map(([k, e]) => [k, withDefaults(EDGE_FIELDS[e.k], { ...e })]) }));
  for (const { T, E } of full) { for (const t of T) { names(t.emit).forEach((s) => sent.add(s)); if (t.t === 'item' && t.give === 'key') keys.add(t.name); } for (const [, e] of E) names(e.emit).forEach((s) => sent.add(s)); }
  const said = new Set(), add = (lv, text, floor, at) => { const k = text + floor; if (said.has(k)) return; said.add(k); out.push({ lv, text, floor, at }); };
  full.forEach(({ f, T, E }, n) => {
    const start = T.find((t) => t.t === 'start'), exits = T.filter((t) => t.t === 'exit'), at = (t) => ({ x: t.x, z: t.z, thing: t.id });
    if (!f.cells.size) { add('fehler', 'Diese Ebene ist noch leer.', n); return; }
    if (n === 0 && !start) add('fehler', 'Es fehlt die Ankunft: der Ort, an dem der Held die erste Ebene betritt.', n);
    if (n > 0 && !start && !exits.length) add('fehler', 'Diese Ebene hat weder Ankunft noch Ausgang.', n);
    if (!exits.length) add('hinweis', 'Kein Ausgang auf dieser Ebene. Der Held kommt nur mit der Reisekarte wieder fort.', n);
    if (n > 0 && !doc.floors.some((g, m) => m !== n && g.things.some((t) => t.t === 'exit' && Run.target(doc, m, t.to || 'next')?.floor === n))) add('fehler', 'Kein Ausgang einer anderen Ebene führt hierher.', n);
    for (const t of T) {
      const D = THINGS[t.t]; if (!D) continue; const c = f.cells.get(key(cellAt(t.x), cellAt(t.z))); if (!c) add('fehler', `${D.name} steht im Leeren.`, n, at(t)); else if (c.l && !LIQUIDS[c.l].walk && !['deco', 'light'].includes(t.t)) add('hinweis', `${D.name} steht in „${LIQUIDS[c.l].name}“ und ist nicht erreichbar.`, n, at(t));
      for (const k of ['need', 'off']) for (const s of names(t[k])) if (!sent.has(s)) add('fehler', `${t.name || D.name} wartet auf das Signal „${s}“, das niemand sendet.`, n, at(t));
      if (t.t === 'exit' && !Run.target(doc, n, t.to)) add('fehler', 'Ein Ausgang führt zu einem Ziel, das es nicht mehr gibt.', n, at(t));
      if (t.t === 'tele') { const m = T.filter((q) => q.t === 'tele' && q.pair === t.pair).length; if (m !== 2) add('fehler', `Teleporter „${t.pair}“: Es gehören genau zwei zusammen, hier ${m === 1 ? 'ist es einer' : 'sind es ' + m}.`, n, at(t)); }
      if (t.t === 'chest' && t.key && !keys.has(t.key)) add('fehler', `Die Truhe braucht „${t.key}“, aber kein Fund gibt diesen Schlüssel.`, n, at(t));
      if (t.t === 'chest' && t.fill === 'fest' && !t.items?.length && !t.gold) add('hinweis', 'Eine Truhe mit selbst gewähltem Inhalt ist leer.', n, at(t));
      if (t.t === 'npc' && !t.lines) add('hinweis', `${t.name || 'Eine Figur'} hat noch keinen Text.`, n, at(t)); if (t.t === 'text' && !t.text) add('hinweis', 'Eine Inschrift hat noch keinen Text.', n, at(t));
      if (t.t === 'lever' && !t.emit) add('fehler', 'Ein Hebel sendet kein Signal.', n, at(t)); if (t.t === 'spawn' && t.who === 'eigen' && !(t.mix || []).length) add('fehler', 'Eine Gegnergruppe ist leer.', n, at(t));
      if (t.t === 'item' && t.give === 'quest' && !t.quest) add('fehler', 'Einem Questgegenstand fehlt die Kennung.', n, at(t));
    }
    for (const [k, e] of E) {
      const q = edgeInfo(k), p = { x: q.x, z: q.z, edge: k }, N = EDGES[e.k]?.name; for (const s of names(e.need)) if (!sent.has(s)) add('fehler', `${N} wartet auf das Signal „${s}“, das niemand sendet.`, n, p);
      if ((e.k === 'gate' || e.k === 'seal') && !e.need) add('fehler', `${N} ohne Signal lässt sich nie öffnen.`, n, p); if (e.k === 'door' && e.lock === 'key' && !keys.has(e.key)) add('fehler', `Eine Tür braucht „${e.key}“, aber kein Fund gibt diesen Schlüssel.`, n, p); if (e.k === 'door' && e.lock === 'signal' && !e.need) add('fehler', 'Eine Tür öffnet auf Signal, aber keines ist eingetragen.', n, p);
      if ((EDGES[e.k]?.leaf || e.k === 'arch') && (!f.cells.has(key(...q.a)) || !f.cells.has(key(...q.b)))) add('hinweis', `${N}: Dahinter ist kein Raum.`, n, p);
    }
    const s = start || exits[0]; if (s) {                                              // alles erreichbar? (Türen gelten als offen)
      const ok = (e, a, b, d) => { if (e && !EDGES[e.k].pass && !EDGES[e.k].leaf) return false; if (b.l && !LIQUIDS[b.l].walk) return false; const ha = a.r === d ? a.h + 1 : a.r === (d + 2) % 4 ? a.h : a.h + (a.r >= 0 ? 0.5 : 0), hb = b.r === (d + 2) % 4 ? b.h + 1 : b.r === d ? b.h : b.h + (b.r >= 0 ? 0.5 : 0); return Math.abs(ha - hb) <= 0.62; };
      const seen = new Set(), go = (x, z) => { for (const k of flood(f, cellAt(x), cellAt(z), ok).keys()) seen.add(k); }; go(s.x, s.z); for (let r = 0; r < 4; r++) for (const t of T) if (t.t === 'tele' && seen.has(key(cellAt(t.x), cellAt(t.z)))) for (const u of T) if (u.t === 'tele' && u !== t && u.pair === t.pair && !seen.has(key(cellAt(u.x), cellAt(u.z)))) go(u.x, u.z);
      const left = [...f.cells].filter(([k, c]) => !seen.has(k) && !(c.l && !LIQUIDS[c.l].walk)); const imp = T.filter((t) => !['deco', 'light', 'zone'].includes(t.t) && left.some(([k]) => k === key(cellAt(t.x), cellAt(t.z))));
      for (const t of imp) add('hinweis', `${t.name || THINGS[t.t].name} ist zu Fuß nicht erreichbar (Stufe zu hoch oder kein Durchgang).`, n, at(t)); if (left.length && !imp.length) { const c = left[0][1]; add('hinweis', `${left.length} Felder sind zu Fuß nicht erreichbar.`, n, { x: c.i * 2 + 1, z: c.j * 2 + 1 }); }
    }
    if (!T.some((t) => t.t === 'light')) add('hinweis', 'Auf dieser Ebene gibt es kein Licht.', n);
  });
  return out;
}
