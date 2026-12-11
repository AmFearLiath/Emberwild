// Quest log (Brief #92, #93): panel 'quests', key J (settings action 'quests'). Left: main + side quests with their
// state; right: the selected quest — giver, description, objectives (done / current / upcoming, counts), rewards,
// completion text. "Track" picks the quest the HUD marker follows; "Difficulty" opens the tier selector.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { QUESTS } from '../data/text/quests.js';
import { NPCS } from '../data/text/dialogue.js';
import { THREADS } from '../quests/sagas/threads.js';
import { BONDS, MAX_ACTIVE } from '../quests/sagas/runtime.js';

const getStateText = (st) => G.t?.(`quests_ui.state_${st}`) || ({ locked: 'Not yet known', available: 'Available', active: 'In progress', done: 'Completed' }[st] || st);
const RARITY_TEXT = { magic: 'Magic', rare: 'Rare', legendary: 'Legendary', unique: 'Unique' };

export class QuestLog {
  init() {
    loadCSS('quests', './src/ui/styles/quests.css');
    this.sel = null;
    this.listEl = el('div', { class: 'list scroll' });
    this.detailEl = el('div', { class: 'detail scroll' });
    this.diffEl = el('div', { class: 'diff' });
    this.trackBtn = el('button', { class: 'btn small', text: G.t?.('quests_ui.track') || 'Track', onclick: () => {
      if (!this.sel) return;
      if (G.sagas?.run(this.sel)) G.sagas.track(this.sel);
      else { G.sagas?.track(null); G.quests.track(this.sel); }
      this.render();
    } });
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
    const saga = this._isSaga(this.sel);
    if (!this.sel || (!saga && Q.state(this.sel) === 'locked')) this.sel = G.sagas?.tracked || (Q.focus() || QUESTS[0]).id;
    clear(this.listEl);
    this._sagaList(true);
    for (const kind of ['main', 'side']) {
      const grpTitle = kind === 'main' ? (G.t?.('quests_ui.main_quests') || 'Main Quests') : (G.t?.('quests_ui.side_quests') || 'Side Quests');
      this.listEl.appendChild(el('div', { class: 'grp', text: grpTitle }));
      for (const q of QUESTS.filter((x) => x.kind === kind)) {
        const st = Q.state(q.id);
        const tracked = Q.focus()?.id === q.id && st === 'active' && !G.sagas?.tracked;
        const title = G.t?.(`quests.${q.id}.title`) || q.title;
        this.listEl.appendChild(el('div', { class: `q ${st}${this.sel === q.id ? ' sel' : ''}`, dataset: { quest: q.id },
          onclick: () => { if (st === 'locked') return; this.sel = q.id; this.render(); } },
        el('span', { class: 'ico' }), el('span', { text: st === 'locked' ? '???' : title }), tracked ? el('span', { class: 'trk', text: G.t?.('quests_ui.tracked') || 'Tracked' }) : null));
      }
    }
    this._sagaList(false);
    if (this._isSaga(this.sel)) this._sagaDetail(this.sel);
    else this._detail(this.sel);
    const t = G.difficulty?.tier;
    clear(this.diffEl);
    const diffLabel = G.t?.('quests_ui.difficulty') || 'Difficulty';
    const ipLabel = G.t?.('difficulty_ui.item_power') || 'item power';
    if (t) this.diffEl.append(`${diffLabel}: `, el('b', { text: t.name, style: `color:${t.color}` }), `  ·  ${ipLabel} ${G.difficulty.power()} / ${t.recommendedPower}`);
    this.trackBtn.disabled = this._isSaga(this.sel) ? !G.sagas.run(this.sel) || G.sagas.tracked === this.sel
      : Q.state(this.sel) !== 'active' || (Q.focus()?.id === this.sel && !G.sagas?.tracked);
  }

  // ------------------------------------------------------------------------------------------ Erzählungen
  _isSaga(id) { const d = G.sagas?.data; return !!(id && d && (id === 'sagaThreads' || d.active.some((s) => s.id === id) || d.log.some((l) => l.id === id))); }

  /** Laufende Erzählungen stehen zuoberst, Bruchstücke und Beendetes hinter den Aufgaben. */
  _sagaList(top) {
    const d = G.sagas?.data;
    if (!d) return;
    const row = (id, cls, text, extra) => this.listEl.appendChild(el('div', { class: `q ${cls}${this.sel === id ? ' sel' : ''}`, dataset: { quest: id }, onclick: () => { this.sel = id; this.render(); } },
      el('span', { class: 'ico' }), el('span', { text }), extra ? el('span', { class: 'trk', text: extra }) : null));
    if (top ? !G.sagas.open : !d.frags.length && !d.log.length) return;
    this.listEl.appendChild(el('div', { class: 'grp', text: top ? `${G.t?.('saga.log_title') || 'Erzählungen'} (${d.active.length}/${MAX_ACTIVE})` : (G.t?.('saga.log_past') || 'Vergangene Erzählungen') }));
    if (top && !d.active.length) this.listEl.appendChild(el('div', { class: 'saga-hint', text: G.t?.('saga.log_empty') || 'In den Dörfern der Provinzen hat fast jeder etwas zu erzählen.' }));
    if (top) for (const s of d.active) row(s.id, 'active', s.plan.title, G.sagas.tracked === s.id ? (G.t?.('quests_ui.tracked') || 'Verfolgt') : null);
    if (top) return;
    if (d.frags.length) row('sagaThreads', 'available', G.t?.('saga.threads') || 'Bruchstücke', `${d.frags.length}`);
    for (const l of d.log.slice().reverse()) row(l.id, 'done', l.title);
  }

  _sagaDetail(id) {
    const d = G.sagas.data, D = this.detailEl, h = (t) => D.appendChild(el('h3', { text: t }));
    clear(D);
    if (id === 'sagaThreads') {
      D.append(el('h2', { text: G.t?.('saga.threads') || 'Bruchstücke' }), el('div', { class: 'desc', text: G.t?.('saga.threads_desc') || 'Was am Ende einer Erzählung übrig bleibt, gehört zu etwas Größerem.' }));
      for (const [k, th] of Object.entries(THREADS)) {
        const n = d.threads[k] || 0;
        if (!n) continue;
        h(`${th.title} (${n}/${th.fragments.length})`);
        for (const [t, x] of th.fragments.slice(0, n)) D.appendChild(el('div', { class: 'saga-frag' }, el('b', { text: t }), el('span', { text: x })));
      }
      const b = Object.entries(BONDS).filter(([k]) => d.bonds[k]);
      if (b.length) { h(G.t?.('saga.bonds') || 'Ansehen'); D.appendChild(el('div', { class: 'rw' }, ...b.map(([k, n]) => el('span', {}, el('b', { text: `${d.bonds[k] > 0 ? '+' : ''}${d.bonds[k]}` }), ` ${n}`)))); }
      return;
    }
    const s = G.sagas.run(id), l = s ? null : d.log.find((x) => x.id === id);
    const title = s ? s.plan.title : l.title, places = s ? s.plan.route.map((k) => s.plan.places[k].name) : l.places;
    const at = s ? G.sagas.beat(s) : null;
    D.append(el('h2', { text: title }),
      el('div', { class: 'meta', text: `${G.t?.('saga.tale') || 'Erzählung'} · ${s ? `${s.plan.giver.name}, ${s.plan.giver.title}` : l.left ? (G.t?.('saga.left') || 'Aufgegeben') : getStateText('done')}` }),
      el('div', { class: 'desc', text: (s ? s.plan.summary : l.summary) || '' }));
    if (s) {
      h(G.t?.('quests_ui.objectives') || 'Ziele');
      for (const n of s.notes) D.appendChild(el('div', { class: 'obj done' }, el('span', { class: 'b' }), el('span', { text: n })));
      const P = G.sagas.place(s, at);
      D.appendChild(el('div', { class: 'obj cur' }, el('span', { class: 'b' }), el('span', { text: at.obj }), P && !G.sagas.here(s) ? el('span', { class: 'n', text: `(${P.full})` }) : null));
    } else if (places?.length) D.appendChild(el('div', { class: 'saga-way', text: places.join(' → ') }));
    const clues = s ? s.clues : l.clues;
    if (clues?.length) { h(G.t?.('saga.clues') || 'Spuren'); for (const c of clues) D.appendChild(el('div', { class: 'saga-clue', text: c })); }
    if (l?.notes?.length) { h(G.t?.('saga.course') || 'Verlauf'); for (const n of l.notes) D.appendChild(el('div', { class: 'obj done' }, el('span', { class: 'b' }), el('span', { text: n }))); }
    if (l?.echo) D.appendChild(el('div', { class: 'done-text', text: `„${l.echo}“` }));
    if (l?.reward) { h(G.t?.('quests_ui.rewards') || 'Belohnungen'); D.appendChild(el('div', { class: 'rw' }, el('span', { class: 'xp' }, el('b', { text: String(l.reward.xp) }), ` ${G.t?.('common.xp') || 'Erfahrung'}`), el('span', { class: 'gold' }, el('b', { text: String(l.reward.gold) }), ` ${G.t?.('common.gold') || 'Gold'}`))); }
    if (s) {
      let armed = false;
      const btn = el('button', { class: 'btn small saga-drop', text: G.t?.('saga.abandon') || 'Aufgeben', onclick: () => {
        if (!armed) { armed = true; btn.textContent = G.t?.('saga.abandon_sure') || 'Wirklich aufgeben?'; return; }
        G.sagas.abandon(id); this.sel = null; this.render();
      } });
      D.appendChild(btn);
    }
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
