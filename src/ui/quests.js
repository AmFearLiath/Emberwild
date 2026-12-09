// Quest log (Brief #92, #93): panel 'quests', key J (settings action 'quests'). Left: main + side quests with their
// state; right: the selected quest — giver, description, objectives (done / current / upcoming, counts), rewards,
// completion text. "Track" picks the quest the HUD marker follows; "Difficulty" opens the tier selector.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { QUESTS } from '../data/text/quests.js';
import { NPCS } from '../data/text/dialogue.js';

const getStateText = (st) => G.t?.(`quests_ui.state_${st}`) || ({ locked: 'Not yet known', available: 'Available', active: 'In progress', done: 'Completed' }[st] || st);
const RARITY_TEXT = { magic: 'Magic', rare: 'Rare', legendary: 'Legendary', unique: 'Unique' };

export class QuestLog {
  init() {
    loadCSS('quests', './src/ui/styles/quests.css');
    this.sel = null;
    this.listEl = el('div', { class: 'list scroll' });
    this.detailEl = el('div', { class: 'detail scroll' });
    this.diffEl = el('div', { class: 'diff' });
    this.trackBtn = el('button', { class: 'btn small', text: G.t?.('quests_ui.track') || 'Track', onclick: () => { if (this.sel) { G.quests.track(this.sel); this.render(); } } });
    this.el = el('div', { id: 'quests' },
      el('div', { class: 'modal-backdrop', onclick: () => G.ui.close('quests') }),
      el('div', { class: 'box panel interactive' },
        el('div', { class: 'panel-title', text: G.t?.('quests_ui.title') || 'Quest Log' }),
        el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('quests') }),
        el('div', { class: 'cols' }, this.listEl, this.detailEl),
        el('div', { class: 'foot' }, this.diffEl, this.trackBtn,
          el('button', { class: 'btn small', text: G.t?.('quests_ui.difficulty') || 'Difficulty', dataset: { diffBtn: '1' }, onclick: () => G.ui.open('difficulty') }),
          el('button', { class: 'btn small primary', text: G.t?.('common.close') || 'Close', onclick: () => G.ui.close('quests') }))));
    G.ui.register('quests', { el: this.el, modal: true, pauses: true, onOpen: (id) => { if (id) this.sel = id; this.render(); } });
    G.ui.questLog = this;
    G.events.on('quest:updated', () => { if (G.ui.isOpen('quests')) this.render(); });
    G.events.on('quest:completed', () => { if (G.ui.isOpen('quests')) this.render(); });
  }

  /** Key J (called every frame by the quest HUD update). */
  handleInput() {
    const inp = G.input;
    if (!inp || !inp.pressed('quests')) return;
    if (G.ui.isOpen('quests')) { inp.consume('quests'); G.ui.close('quests'); return; }
    if (G.state === 'playing' && G.character) { inp.consume('quests'); G.ui.open('quests'); }
  }

  render() {
    const Q = G.quests;
    if (!Q || !G.character) return;
    if (!this.sel || Q.state(this.sel) === 'locked') this.sel = (Q.focus() || QUESTS[0]).id;
    clear(this.listEl);
    for (const kind of ['main', 'side']) {
      const grpTitle = kind === 'main' ? (G.t?.('quests_ui.main_quests') || 'The Aethelgard') : (G.t?.('quests_ui.side_quests') || 'Side Quests');
      this.listEl.appendChild(el('div', { class: 'grp', text: grpTitle }));
      for (const q of QUESTS.filter((x) => x.kind === kind)) {
        const st = Q.state(q.id);
        const tracked = Q.focus()?.id === q.id && st === 'active';
        const title = G.t?.(`quests.${q.id}.title`) || q.title;
        this.listEl.appendChild(el('div', { class: `q ${st}${this.sel === q.id ? ' sel' : ''}`, dataset: { quest: q.id },
          onclick: () => { if (st === 'locked') return; this.sel = q.id; this.render(); } },
        el('span', { class: 'ico' }), el('span', { text: st === 'locked' ? '???' : title }), tracked ? el('span', { class: 'trk', text: G.t?.('quests_ui.tracked') || 'Tracked' }) : null));
      }
    }
    this._detail(this.sel);
    const t = G.difficulty?.tier;
    clear(this.diffEl);
    const diffLabel = G.t?.('quests_ui.difficulty') || 'Difficulty';
    const ipLabel = G.t?.('difficulty_ui.item_power') || 'item power';
    if (t) this.diffEl.append(`${diffLabel}: `, el('b', { text: t.name, style: `color:${t.color}` }), `  ·  ${ipLabel} ${G.difficulty.power()} / ${t.recommendedPower}`);
    this.trackBtn.disabled = Q.state(this.sel) !== 'active' || Q.focus()?.id === this.sel;
  }

  _detail(id) {
    const Q = G.quests, d = this.detailEl;
    clear(d);
    const q = QUESTS.find((x) => x.id === id);
    if (!q) { d.appendChild(el('div', { class: 'empty', text: G.t?.('quests_ui.empty') || 'No quest selected.' })); return; }
    const st = Q.state(id), step = Q.stepOf(id), rec = Q.rec(id) || {};
    const giver = NPCS[q.giver];
    const qTitle = G.t?.(`quests.${q.id}.title`) || q.title;
    const qDesc = G.t?.(`quests.${q.id}.description`) || q.description;
    const qComplete = G.t?.(`quests.${q.id}.completeText`) || q.completeText;
    d.append(
      el('h2', { text: qTitle }),
      el('div', { class: 'meta', text: `${q.kind === 'main' ? (G.t?.('quests_ui.main_quests') || 'Main quest') : (G.t?.('quests_ui.side_quests') || 'Side quest')} · ${getStateText(st)}${giver ? ` · ${giver.name}, ${giver.title}` : ''}` }),
      el('div', { class: 'desc', text: qDesc }));
    d.appendChild(el('h3', { text: G.t?.('quests_ui.objectives') || 'Objectives' }));
    if (st === 'available') {
      const availTxt = giver ? (G.t?.('quests_ui.speak_or_go', { name: giver.name }) || `Speak to ${giver.name} in Hallstein — or simply go and do it`) : (G.t?.('quests_ui.begin_quest') || 'Begin the quest');
      d.appendChild(el('div', { class: 'obj cur' }, el('span', { class: 'b' }), el('span', { text: availTxt })));
    }
    q.objectives.forEach((o, i) => {
      const cls = st === 'done' || (st === 'active' && i < step) ? 'done' : st === 'active' && i === step ? 'cur' : '';
      const n = st === 'active' && i === step && (o.count || 1) > 1 ? `(${rec.count || 0}/${o.count})` : '';
      const oText = G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text;
      d.appendChild(el('div', { class: `obj ${cls}` }, el('span', { class: 'b' }), el('span', { text: oText }), n ? el('span', { class: 'n', text: n }) : null));
    });
    const rw = q.rewards || {};
    d.appendChild(el('h3', { text: G.t?.('quests_ui.rewards') || 'Rewards' }));
    const slotName = rw.item?.slot ? (G.t?.(`item.slots.${rw.item.slot}`) || rw.item.slot) : 'item';
    const rarName = rw.item?.rarity ? (G.t?.(`mounts.rarity_${rw.item.rarity}`) || RARITY_TEXT[rw.item.rarity] || 'Rare') : '';
    d.appendChild(el('div', { class: 'rw' },
      rw.xp ? el('span', { class: 'xp' }, el('b', { text: rw.xp.toLocaleString('en-US') }), ` ${G.t?.('common.xp') || 'experience'}`) : null,
      rw.gold ? el('span', { class: 'gold' }, el('b', { text: rw.gold.toLocaleString('en-US') }), ` ${G.t?.('common.gold') || 'gold'}`) : null,
      rw.item ? el('span', { style: `color: var(--rarity-${rw.item.rarity || 'rare'})` }, `${rarName} ${slotName}`) : null));
    if (st === 'done' && qComplete) d.appendChild(el('div', { class: 'done-text', text: qComplete }));
  }
}
