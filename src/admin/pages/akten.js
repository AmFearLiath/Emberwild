// Questakten: Liste, Ablauf, Drehbuch und Prüfbericht jeder Akte; dazu ein Entwurfsblatt, das wie das Werkzeug prüft.
import { PACKS, PACK_BY_ID } from '../../quests/packs/index.js';
import { localize } from '../../quests/packs/engine.js';
import { normalize, rewardOf } from '../../quests/packs/compile.js';
import { check } from '../../quests/packs/validate.js';
import { G } from '../../core/G.js';
import { el, add, clear, button, tag, tabs, search, empty, download, copy, num } from '../kit.js';
import { flow, script, personName, placeName } from '../quest/view.js';
import { questContext, readDraft } from '../quest/context.js';

const DRAFT = 'emberwild.verwaltung.entwurf', SIZE = { klein: 'klein', mittel: 'mittel', gross: 'groß', haupt: 'Hauptquest' };
const worst = (r) => (r.issues.some((i) => i.lv === 'fehler') ? 'fehler' : r.issues.length ? 'warnung' : 'gut');
const badge = (r) => { const w = worst(r), n = r.issues.filter((i) => i.lv === (w === 'fehler' ? 'fehler' : 'warnung')).length; return w === 'gut' ? tag('geprüft', 'ok') : tag(`${n} ${w === 'fehler' ? 'Fehler' : n === 1 ? 'Warnung' : 'Warnungen'}`, w === 'fehler' ? 'bad' : 'warn'); };
const stepIn = (at) => /steps\.(\w+)/.exec(at)?.[1];

function report(r, jump) {
  if (!r.issues.length) return el('div', {}, empty('Alles in Ordnung', `${num(r.paths)} verschiedene Enden auf allen Wegen durchlaufen. Ausgänge: ${r.ends.join(', ')}.`));
  return el('div', { class: 'adm-issues' }, [...r.issues].sort((a, b) => (a.lv > b.lv ? 1 : -1)).map((i) => el('button', { type: 'button', class: i.lv, disabled: !stepIn(i.at), onclick: () => jump(stepIn(i.at)) }, tag(i.lv === 'fehler' ? 'Fehler' : 'Warnung', i.lv === 'fehler' ? 'bad' : 'warn'), el('code', { text: i.at }), el('span', { text: i.msg }))));
}

/** Kopf und Ansichten einer Akte; norm = normalisierte Akte. */
function sheet(host, norm, rep, env, st) {
  const draw = () => {
    const q = localize(norm, st.lang, { held: st.lang === 'en' ? '{held}' : '{held}' }), rw = rewardOf(norm), bad = new Map();
    for (const i of rep.issues) { const s = stepIn(i.at); if (s && bad.get(s) !== 'fehler') bad.set(s, i.lv); }
    const view = el('div', { class: 'adm-view' });
    const show = (id) => {
      st.tab = id; clear(view);
      if (id === 'ablauf') view.append(flow(q, env, { bad, active: st.step })); else if (id === 'buch') view.append(script(q, env)); else view.append(report(rep, (s) => { st.step = s; bar.set('ablauf'); show('ablauf'); }));
    };
    const bar = tabs([['ablauf', 'Ablauf'], ['buch', 'Drehbuch'], ['bericht', 'Prüfbericht', rep.issues.length || null]], st.tab, (id) => show(id));
    const lang = tabs([['de', 'Deutsch'], ['en', 'English']], st.lang, (l) => { st.lang = l; clear(host); draw(); });
    const first = norm.steps.find((s) => s.area || s.pid);
    add(host, el('div', { class: 'adm-qhead' },
      el('div', {}, el('h2', { text: q.title }), el('p', { text: q.summary }),
        el('dl', { class: 'adm-facts' }, [['Auftrag', q.start === 'find' ? `Fundstück: ${q.find.label}` : q.start === 'auto' ? 'beginnt von selbst' : personName(q.giver, q.figures)], ['Öffnet sich', q.when || 'sofort'], ['Stufe', q.level], ['Größe', SIZE[q.size]], ['Beginn', first ? placeName(first, env) : 'überall'], ['Lohn', `${num(rw.xp)} Erfahrung, ${num(rw.gold)} Gold${rw.item ? ', Gegenstand' : ''}`]].map(([a, b]) => el('div', {}, el('dt', { text: a }), el('dd', { text: String(b) }))))),
      badge(rep)),
    el('div', { class: 'row between' }, bar, lang), view);
    show(st.tab);
  };
  draw();
}

export default {
  async mount(root, ctx) {
    const env = await questContext();
    this.ctx = ctx;
    const st = this.st = { id: PACK_BY_ID[ctx.param] || ctx.param === 'entwurf' ? ctx.param : PACKS[0]?.id, tab: 'ablauf', lang: 'de', q: '', step: null };
    const list = el('div', { class: 'adm-list' }), main = el('div', { class: 'adm-detail' });
    add(root, el('div', { class: 'adm-split' }, el('div', { class: 'adm-listcol' }, search('Akte suchen', (v) => { st.q = v; drawList(); }), list, button('Neuer Entwurf', () => this.open('entwurf'), { icon: 'plus' })), main));

    const test = (id) => {
      if (ctx.ingame && G.debug?.packs) { G.debug.packs.start(id); ctx.shell.toggle(false); return; }
      window.open(`play.html?autostart=1&nointro=1&cls=ironclad&name=Tester&area=town&akte=${id}`, '_blank');
    };
    const drawList = () => {
      clear(list);
      const hit = PACKS.filter((q) => `${q.id} ${q.title.de} ${q.title.en} ${q.summary.de}`.toLowerCase().includes(st.q));
      let last = null;
      for (const q of [...hit].sort((a, b) => (a.chapter?.de || 'Einzelne').localeCompare(b.chapter?.de || 'Einzelne', 'de') || a.level - b.level)) {
        const g = q.chapter?.de || 'Einzelne';
        if (g !== last) { list.append(el('h3', { text: g })); last = g; }
        list.append(el('button', { type: 'button', class: st.id === q.id ? 'on' : '', onclick: () => this.open(q.id) }, el('b', { text: q.title.de }), el('span', { text: `Stufe ${q.level}, ${SIZE[q.size]}` }), badge(env.reports.get(q.id))));
      }
      if (!hit.length) list.append(empty('Keine Akte gefunden', st.q ? 'Versuch ein anderes Wort.' : 'Leg die erste mit node tools/quest.mjs neu meineQuest an.'));
      else if (localStorage.getItem(DRAFT)) list.append(el('h3', { text: 'Entwurf' }), el('button', { type: 'button', class: st.id === 'entwurf' ? 'on' : '', onclick: () => this.open('entwurf') }, el('b', { text: 'Entwurfsblatt' }), el('span', { text: 'nur in diesem Browser' })));
    };

    const draft = async () => {
      let text = localStorage.getItem(DRAFT);
      if (text == null) text = (await (await fetch('src/quests/packs/vorlage.txt')).text()).replaceAll('__ID__', 'meinEntwurf');
      const ta = el('textarea', { class: 'adm-code', value: text, spellcheck: false, attrs: { 'aria-label': 'Akte als Datei' } }), out = el('div', { class: 'adm-view' });
      const run = async () => {
        localStorage.setItem(DRAFT, ta.value); clear(out);
        let raw;
        try { raw = await readDraft(ta.value); } catch (e) { out.append(empty('Die Datei ist nicht lesbar', e.message)); return; }
        const rep = check(raw, { ...env.ctx, quests: { ...env.ctx.quests, [raw?.id]: { requires: [], pack: raw } } });
        let norm = null; try { norm = normalize(raw); localize(norm, 'de'); } catch (e) { /* zu unfertig für ein Bild */ }
        if (norm?.title && norm.steps?.length) sheet(out, norm, rep, env, { tab: rep.issues.length ? 'bericht' : 'ablauf', lang: 'de', step: null }); else out.append(report(rep, () => {}));
      };
      ta.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); } if (e.key === 'Enter' && e.ctrlKey) run(); });
      ta.addEventListener('input', () => localStorage.setItem(DRAFT, ta.value));
      ctx.actions(button('Prüfen', run, { main: true, icon: 'check', title: 'Strg + Eingabe' }), button('Als Datei speichern', () => { const id = /id:\s*'(\w+)'/.exec(ta.value)?.[1] || 'meinEntwurf'; download(`${id}.js`, ta.value, 'text/javascript'); }, { icon: 'down' }), button('Verwerfen', () => { localStorage.removeItem(DRAFT); this.open(PACKS[0]?.id); }, { icon: 'trash', quiet: true }));
      add(main, el('p', { class: 'adm-hint', text: 'Das Blatt hat dieselbe Form wie eine Datei in src/quests/packs/akten. Fertige Akten dort ablegen und mit „node tools/quest.mjs index“ eintragen. Regeln: documents/questsystem/QUEST_HANDBUCH.md' }), ta, out);
      run();
    };

    const drawMain = () => {
      clear(main); main.scrollTop = 0;
      if (st.id === 'entwurf') { draft(); return; }
      const q = PACK_BY_ID[st.id];
      if (!q) { ctx.actions(); main.append(empty('Keine Akte gewählt', 'Wähle links eine Akte.')); return; }
      const file = `src/quests/packs/akten/${q.id}.js`;
      ctx.actions(button('Im Spiel testen', () => test(q.id), { main: true, icon: 'play', title: ctx.ingame ? 'Setzt diese Quest bei deinem Helden auf Anfang und startet sie' : 'Öffnet das Spiel mit einer Testfigur' }), button('Pfad kopieren', async () => G.ui?.toast?.(await copy(file) ? `Kopiert: ${file}` : file, 3), { icon: 'copy', title: file }));
      sheet(main, q, env.reports.get(q.id), env, st);
    };
    this.draw = () => { drawList(); drawMain(); };
    this.draw();
  },
  open(id) { this.st.id = id; this.st.step = null; this.draw(); this.ctx.address(id); },
};
