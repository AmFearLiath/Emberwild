// Auswahlfenster der Tierforschung: alle Tiere nach Reittieren, Begleitern und Herde, mit Suche, Sortierung und Favoriten.
// Für die Zucht zeigt jede Karte gleich, was aus der Paarung würde, und das beste Paar steht oben.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { GRADES, MUT_COLOR, roleOf, sheet } from '../../entities/animals/sheet.js';
import { lab } from '../../entities/animals/lab.js';
import { ListTools } from './list.js';
import { tb, tl, face, mutChips, speciesName, rankName, starBtn, vitalBar, ICON, fmt } from './parts.js';

const ROLES = ['mount', 'pet', 'herd'];
const A = () => G.animals;

/** Was eine Paarung verspricht: Anlagen, Rang und Mutationen in einer Zahl, nur zum Vergleichen der Partner. */
function outlook(c, x) {
  const f = lab.forecast(c, x, false), genes = Object.values(f.genes).reduce((n, [lo, hi]) => n + (lo + hi) / 2, 0) / 4;
  const muts = Object.values(f.muts).reduce((n, p) => n + p / 100, 0);
  return { f, genes, score: genes * 100 + f.rank * 14 + (f.rankUp ? 5 : 0) + Math.min(2, muts) * 9 + f.mixes.length * 8 + f.fresh * 0.1 + (sheet(x).rating / 60) };
}

/** mateFor: Tier, für das ein Partner gesucht wird; sonst wird das Tier auf dem Podest gewählt. */
export function openPicker(win, { mateFor = null, value = null, onPick }) {
  const all = () => A().getStabledAnimals().filter((x) => x !== mateFor);
  const fit = mateFor ? new Map(all().map((x) => [x.id, outlook(mateFor, x)])) : null, top = fit ? Math.max(...[...fit.values()].map((o) => o.score)) : 0;
  const now = A().creature(value) || mateFor;
  let role = now ? roleOf(now) : 'mount';
  if (!all().some((x) => roleOf(x) === role)) role = ROLES.find((r) => all().some((x) => roleOf(x) === r)) || role;
  const tabs = el('nav', { class: 'bw-roles' }), grid = el('div', { class: 'pk-grid' });

  const card = (x) => {
    const pick = () => { win.closeLayer(); G.audio?.play?.('ui_click'); onPick(x.id); };
    const o = fit?.get(x.id), box = el('div', { class: `pk r-${x.rarity}${x.id === value ? ' on' : ''}`, tabIndex: 0, attrs: { role: 'button' }, onclick: pick },
      face(x), el('div', { class: 'pk-t' }, el('b', { text: x.name }), el('span', { text: `${speciesName(x.speciesId)} · ${rankName(x)}` }), el('span', { class: 'pk-m' }, mutChips(x, true))), el('div', { class: 'pk-x' }, starBtn(x, draw), el('span', { class: 'rt', title: tb('rating_tip'), text: fmt(sheet(x).rating) })), vitalBar(x));
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === box) pick(); });
    if (o) {
      const { f } = o, row = (k, v, cls = '') => el('li', { class: cls }, el('span', { text: k }), el('b', { text: v }));
      box.append(el('ul', { class: 'pk-fit' }, row(tl('breed.genes'), `${Math.round(o.genes * 100)} %`, o.genes > 1.02 ? 'good' : ''), row(tl('breed.rank'), f.rankUp ? tl('breed.rank_up', { a: GRADES[f.rank], b: GRADES[f.rank + 1], n: f.rankUp }) : GRADES[f.rank]),
        ...f.mixes.slice(0, 1).map((m) => row(tl('breed.mix'), tb(`mix.${m.id}.name`), 'mix'))),
      el('span', { class: 'pk-in', title: tl('breed.inherit') }, Object.entries(f.muts).map(([m, p]) => el('i', { style: `--mc:${MUT_COLOR[m]}`, text: `${tb(`mut.${m}.short`)} ${p} %` }))));
      if (o.score === top) box.append(el('em', { class: 'best', text: tl('breed.best') }));
    }
    return box;
  };
  function draw() {
    const list = all();
    tabs.replaceChildren(...ROLES.map((r) => { const n = list.filter((x) => roleOf(x) === r).length; return el('button', { type: 'button', class: r === role ? 'on' : '', disabled: !n, html: `${ICON[r]}<span>${tb(`role.${r}`)}</span><em>${n || ''}</em>`, onclick: () => { role = r; G.audio?.play?.('ui_click'); grid.scrollTop = 0; draw(); } }); }));
    const hits = tools.apply(list.filter((x) => roleOf(x) === role), value), y = grid.scrollTop;
    grid.replaceChildren(...hits.map(card));
    if (!hits.length) grid.append(el('p', { class: 'bw-none', text: tb('nohit') }));
    grid.scrollTop = y;
  }
  const tools = new ListTools(() => draw(), mateFor ? { match: [(x) => fit.get(x.id)?.score || 0, -1] } : null);
  draw();
  win.openLayer(el('section', { class: `picker${mateFor ? ' mates' : ''}`, attrs: { role: 'dialog' } },
    el('header', {}, el('h2', { text: mateFor ? tl('breed.pick_for', { name: mateFor.name }) : tl('pick.title') }), el('button', { type: 'button', class: 'iv-close', text: '×', title: tb('close'), onclick: () => win.closeLayer() })),
    el('div', { class: 'pk-bar' }, tabs, tools.el), grid));
}
