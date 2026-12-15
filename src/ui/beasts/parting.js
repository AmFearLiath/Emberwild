// Abschied von einem oder vielen Tieren: freilassen, an den Hof geben, schlachten oder der Forschung überlassen.
// Der Dialog zeigt für jeden Weg den vollen Ertrag, bevor man sich entscheidet.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { WAYS } from '../../entities/animals/lab.js';
import { tb, btn, face, gainRow, speciesName, rankName, ICON } from './parts.js';

let last = 'farm';

/** win: das Fenster, über dem der Dialog liegt. done() läuft nach dem Abschied. */
export function openParting(win, ids, done) {
  const A = G.animals, list = ids.map((id) => A.creature(id)).filter((c) => c && !c.fav);
  if (!list.length) return;
  const one = list.length === 1 ? list[0] : null, rare = list.filter((c) => c.rarity === 'legendary' || c.rarity === 'unique').length;
  const used = list.filter((c) => c.id === A.getDesignatedMountId() || c.id === A.getDesignatedPetId()), young = list.filter((c) => A.growth(c) < 1).length;
  const tiles = el('div', { class: 'ways' }), foot = el('div', { class: 'pt-foot' });
  const go = () => { win.closeLayer(); if (A.partWith(list.map((c) => c.id), last)) done?.(); };
  const draw = () => {
    tiles.replaceChildren(...WAYS.map((w) => el('button', { type: 'button', class: `way w-${w}${w === last ? ' on' : ''}`, attrs: { 'aria-pressed': w === last }, onclick: () => { last = w; G.audio?.play?.('ui_click'); draw(); }, ondblclick: go },
      el('span', { class: 'ic', html: ICON[`way_${w}`] }), el('b', { text: tb(`way.${w}`) }), el('p', { text: tb(`way.${w}_text`) }), gainRow(A.partingYield(list, w)))));
    foot.replaceChildren(btn(tb('way.cancel'), () => win.closeLayer(), 'quiet'), btn(one ? tb(`way.${last}`) : tb('way.do_many', { way: tb(`way.${last}`), n: list.length }), go, 'go'));
  };
  draw();
  const warn = [rare && tb('way.rare', { n: rare }), used.length && tb('way.used', { name: used.map((c) => c.name).join(', ') }), young && tb(one ? 'way.young_one' : 'way.young', { n: young })].filter(Boolean);
  win.openLayer(el('section', { class: 'bw-panel parting', attrs: { role: 'dialog' } },
    el('h2', { text: one ? tb('way.title_one', { name: one.name }) : tb('way.title', { n: list.length }) }),
    el('div', { class: 'pt-who' }, list.slice(0, 9).map((c) => el('span', { title: `${c.name}\n${speciesName(c.speciesId)} · ${rankName(c)}` }, face(c))), list.length > 9 ? el('b', { text: `+${list.length - 9}` }) : null),
    tiles, warn.length ? el('p', { class: 'warn', text: warn.join(' ') }) : null, foot));
}
