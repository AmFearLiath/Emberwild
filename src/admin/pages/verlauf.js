// Verlauf: Hauptgeschichte als Faden; an jeder Station hängt, was sich nach ihr öffnet.
import { QUESTS } from '../../data/text/quests.js';
import { PACK_BY_ID } from '../../quests/packs/index.js';
import { needs, minLevel } from '../../quests/packs/cond.js';
import { KNOWLEDGE, AREAS } from '../../quests/packs/vocab.js';
import { questCatalogue } from '../../core/catalog/questCatalogue.js';
import { el, add, tag, stat } from '../kit.js';

const name = (q) => (q.pack ? PACK_BY_ID[q.id].title.de : questCatalogue.getTitle(q.id, 'de') || q.title);
export default {
  mount(root, ctx) {
    const main = QUESTS.filter((q) => q.kind === 'main').sort((a, b) => a.order - b.order), idx = new Map(main.map((q, i) => [q.id, i])), by = new Map(QUESTS.map((q) => [q.id, q]));
    const after = (q, seen = new Set()) => {           // späteste Hauptquest, auf die diese wartet
      if (seen.has(q.id)) return -1; seen.add(q.id);
      const req = q.pack ? needs(PACK_BY_ID[q.id].when) : q.requires || [];
      return Math.max(-1, ...req.map((id) => (idx.has(id) ? idx.get(id) : by.get(id) ? after(by.get(id), seen) : -1)));
    };
    const side = QUESTS.filter((q) => q.kind !== 'main').map((q) => ({ q, at: after(q) }));
    const go = (q) => ctx.go(q.pack ? 'akten' : 'grundquests', q.id);
    const row = (title, sub, i, q) => {
      const mine = side.filter((s) => s.at === i), id = main[i]?.id, know = KNOWLEDGE.filter((k) => k.after === id && id).map((k) => /\w{4,}/.exec(String(k.re).replace(/\\b|\\w/g, ''))?.[0]).filter(Boolean), open = Object.values(AREAS).filter((a) => a.open === id && id).map((a) => a.name);
      return el('li', { class: 'st' }, el('div', { class: 'm' }, q ? el('button', { type: 'button', onclick: () => go(q) }, el('b', { text: title }), el('span', { text: sub })) : el('div', { class: 'none' }, el('b', { text: title }), el('span', { text: sub })),
        (open.length || know.length) ? el('p', {}, open.length ? `Öffnet: ${open.join(', ')}. ` : '', know.length ? `Ab jetzt bekannt: ${know.join(', ')}.` : '') : null),
      el('div', { class: 's' }, mine.map(({ q: s }) => el('button', { type: 'button', onclick: () => go(s) }, el('b', { text: name(s) }), el('span', { text: `ab Stufe ${s.pack ? Math.max(1, minLevel(PACK_BY_ID[s.id].when)) : questCatalogue.get(s.id)?.minLevel || s.minLevel || 1}` }), s.pack && tag('Akte', 'ok'))), !mine.length && el('em', { text: 'noch nichts' })));
    };
    const gaps = main.filter((q, i) => !side.some((s) => s.at === i)).length;
    add(root, el('div', { class: 'adm-stats' }, stat('Hauptquests', main.length), stat('Nebenquests', side.length, `davon ${side.filter((s) => s.q.pack).length} Akten`), stat('Stationen ohne Nebenquest', gaps, 'gute Stellen für neue Akten')),
      el('ol', { class: 'adm-thread' }, side.some((s) => s.at < 0) && row('Vor der Geschichte', 'ohne Voraussetzung', -1, null), main.map((q, i) => row(name(q), questCatalogue.getSummary(q.id, 'de') || q.summary || '', i, q))));
  },
};
