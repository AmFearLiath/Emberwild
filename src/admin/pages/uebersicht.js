// Übersicht: was Aufmerksamkeit braucht, dazu alle Seiten auf einen Blick.
import { QUESTS } from '../../data/text/quests.js';
import { PACKS } from '../../quests/packs/index.js';
import { changedRules } from '../../core/rules.js';
import { SAVE_KEY } from '../../core/storageKeys.js';
import { PAGES, GROUPS } from '../registry.js';
import { el, add, card, stat, icon, button, when } from '../kit.js';
import { questContext } from '../quest/context.js';
import { list } from '../store.js';
import { log } from '../log.js';

const json = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
export default {
  async mount(root, ctx) {
    const [env, saves] = await Promise.all([questContext(), list().catch(() => [])]);
    const chars = json(SAVE_KEY, {}).characters || [], todos = json('vaelith_admin_todos', []), open = todos.filter((t) => !['done', 'completed', 'erledigt'].includes(t.status || t.column)), bad = [...env.reports.values()].reduce((a, r) => a + r.issues.filter((i) => i.lv === 'fehler').length, 0), warn = [...env.reports.values()].reduce((a, r) => a + r.issues.length, 0) - bad;
    const last = saves.find((s) => !s.auto), old = !last || Date.now() - last.t > 14 * 864e5, errs = log.entries.filter((e) => e.kind === 'fehler').length, rules = changedRules().length;
    const notes = [
      bad && ['warn', `${bad} Fehler in den Questakten`, 'Sie können Spieler festsetzen.', 'Ansehen', () => ctx.go('akten')],
      errs && ['warn', `${errs} Fehler seit dem Start des Spiels`, 'Einzelheiten stehen im Protokoll.', 'Protokoll', () => ctx.go('protokoll')],
      chars.length && old && ['chest', last ? `Letzte Sicherung: ${when(last.t)}` : 'Noch keine Sicherung', 'Die Helden liegen nur in diesem Browser.', 'Sichern', () => ctx.go('sicherung')],
      rules && ['scales', `${rules} ${rules === 1 ? 'Spielregel weicht' : 'Spielregeln weichen'} von der Vorgabe ab`, changedRules().map((r) => r.label).join(', '), 'Ansehen', () => ctx.go('regeln')],
    ].filter(Boolean);
    add(root, el('div', { class: 'adm-stats' },
      stat('Helden', chars.length, chars.length ? `zuletzt ${[...chars].sort((a, b) => (b.updated || 0) - (a.updated || 0))[0].name}` : 'in diesem Browser', { onclick: () => ctx.go('konten') }),
      stat('Quests', QUESTS.length, `${QUESTS.filter((q) => q.kind === 'main').length} Haupt, ${PACKS.length} Akten`, { onclick: () => ctx.go('verlauf') }),
      stat('Prüfung der Akten', bad ? `${bad} Fehler` : 'in Ordnung', warn ? `${warn} Warnungen` : 'alle Wege durchlaufen', { tone: bad ? 'bad' : warn ? 'warn' : 'ok', onclick: () => ctx.go('akten') }),
      stat('Offene Aufgaben', open.length, `${todos.length} insgesamt`, { onclick: () => ctx.go('aufgaben') })),
    notes.length ? card('Braucht Aufmerksamkeit', notes.map(([i, t, d, b, f]) => el('div', { class: 'adm-note' }, icon(i), el('div', {}, el('b', { text: t }), el('p', { text: d })), button(b, f)))) : null,
    GROUPS.filter((g) => g.title).map((g) => card(g.title, el('div', { class: 'adm-tiles' }, PAGES.filter((p) => p.group === g.id && (!p.when || p.when())).map((p) => el('button', { type: 'button', onclick: () => ctx.go(p.id) }, icon(p.icon), el('b', { text: p.title }), el('span', { text: p.sub })))))));
  },
};
