// Weltverzeichnis: der Wortschatz der Quests (quests/packs/vocab.js) zum Nachschlagen, dazu wo er schon benutzt wird.
import * as V from '../../quests/packs/vocab.js';
import { PACKS } from '../../quests/packs/index.js';
import { COND_KINDS } from '../../quests/packs/cond.js';
import { KINDS, EFFECTS } from '../../quests/packs/validate.js';
import { THREADS } from '../../quests/sagas/threads.js';
import { G } from '../../core/G.js';
import { el, add, clear, tabs, search, table, tag, copy } from '../kit.js';
import { KIND_NAMES } from '../quest/view.js';
import { questContext } from '../quest/context.js';

const quest = (id) => (id ? PACKS.find((q) => q.id === id)?.title.de || id : '');
export default {
  async mount(root, ctx) {
    const { provinces } = await questContext();
    const used = (f) => PACKS.filter((q) => [q.find, ...q.steps, ...(q.traces || []), ...Object.values(q.figures).flatMap((x) => x.stand || [])].filter(Boolean).some(f)).map((q) => q.title.de).join(', ');
    const spot = (a) => (typeof a === 'object' && a ? a.spot : a), code = (t) => el('code', { text: t });
    const places = Object.entries(V.AREAS).flatMap(([a, A]) => Object.entries(A.spots).map(([k, s]) => ({ a, A, k, de: s.de })));
    const T = {
      orte: ['Orte', places, [['Gebiet', (r) => r.A.name], ['Platz', (r) => r.de], ['area', (r) => code(r.a)], ['at', (r) => code(r.k)], ['Offen nach', (r) => quest(r.A.open) || 'von Anfang an'], ['Kampf', (r) => (r.A.calm ? tag('nein') : 'ja')], ['Benutzt in', (r) => used((s) => s.area === r.a && [s.at, s.to].map(spot).includes(r.k))]], (r) => `area: '${r.a}', at: '${r.k}'`],
      provinzen: ['Provinzen', Object.values(provinces).filter((p) => V.OPEN_REALMS[p.realm] && p.burg), [['Dorf', (r) => r.burg], ['Provinz', (r) => r.name], ['Reich', (r) => V.OPEN_REALMS[r.realm]], ['Gefahr', (r) => r.danger, 'r'], ['province', (r) => code(r.id)], ['Benutzt in', (r) => used((s) => (s.pid || s.province) === r.id)]], (r) => `province: ${r.id}`],
      dorfplaetze: ['Plätze je Provinz', Object.entries(V.PROVINCE_SPOTS), [['Platz', (r) => r[1]], ['at', (r) => code(r[0])], ['Kampf', (r) => (V.PROVINCE_CALM.has(r[0]) ? tag('nein') : 'ja')]], (r) => `at: '${r[0]}'`],
      leute: ['Leute', Object.entries(V.PERSONS), [['Wer', (r) => r[1].de], ['who', (r) => code(r[0])], ['Wohnt', (r) => (r[1].town ? 'Hallstein' : 'unterwegs')], ['Ab', (r) => quest(r[1].after)], ['Bis', (r) => quest(r[1].until)]], (r) => r[0]],
      gegner: ['Gegner', [...Object.entries(V.THEMES).map(([k, v]) => [k, v, 'Gruppe (theme)']), ...Object.entries(V.FOES).map(([k, v]) => [k, v, 'einzeln (mix, boss, target)'])], [['Name', (r) => r[1]], ['Art', (r) => r[2]], ['Kürzel', (r) => code(r[0])]], (r) => r[0]],
      dinge: ['Dinge', Object.entries(V.PROPS), [['Aussehen', (r) => r[1]], ['prop', (r) => code(r[0])]], (r) => `prop: '${r[0]}'`],
      taten: ['Taten', Object.entries(V.DEEDS), [['Tat', (r) => r[1].de], ['on', (r) => code(r[0])], ['match', (r) => Object.keys(r[1].get({})).join(', ')]], (r) => `on: '${r[0]}'`],
      format: ['Format', [...Object.entries(KINDS).map(([k, v]) => [k, `${KIND_NAMES[k]}: ${v.de}`, `Abschnitt, braucht ${v.need.join(', ')}`]), ...Object.entries(EFFECTS).map(([k, v]) => [k, v, 'Folge (do)']), ...Object.entries(COND_KINDS).map(([k, v]) => [k, v, 'Bedingung'])], [['Kürzel', (r) => code(r[0])], ['Bedeutung', (r) => r[1]], ['Art', (r) => r[2]]], (r) => r[0]],
      faeden: ['Fäden', Object.entries(THREADS).flatMap(([k, t]) => t.fragments.map((f, i) => [k, t.title, i + 1, f[0], f[1]])), [['Faden', (r) => r[1]], ['Nr.', (r) => r[2], 'r'], ['Bruchstück', (r) => r[3]], ['Text', (r) => r[4]], ['Kürzel', (r) => code(r[0])]], (r) => r[0]],
    };
    let tab = T[ctx.param] ? ctx.param : 'orte', q = '';
    const out = el('div', { class: 'adm-view' });
    const draw = () => {
      const [, rows, cols, snip] = T[tab];
      clear(out); out.append(table(cols, rows.filter((r) => !q || cols.some(([, f]) => { const v = f(r); return String(v?.textContent ?? v ?? '').toLowerCase().includes(q); })), { onrow: async (r) => { const s = snip(r); if (await copy(s)) G.ui?.toast?.(`Kopiert: ${s}`, 2); }, hint: 'Vielleicht steht es unter einem anderen Reiter.' }));
    };
    add(root, el('div', { class: 'row between wrap' }, tabs(Object.entries(T).map(([k, v]) => [k, v[0], v[1].length]), tab, (id) => { tab = id; ctx.address(id); draw(); }), search('In dieser Liste suchen', (v) => { q = v; draw(); })), el('p', { class: 'adm-hint', text: 'Klick auf eine Zeile kopiert die Schreibweise für die Akte.' }), out);
    draw();
  },
};
