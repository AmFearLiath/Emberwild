// HUD quest tracker (Brief #92): top-right under the minimap. The tracked / focus quest first (ember diamond), then up
// to two more active quests; each shows its current objective (+ count) and the distance to its marker when the target
// is in this area. Flashes when an objective changes. Own DOM element #hud-quests (pointer-events: none).
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { NPCS } from '../data/text/dialogue.js';

export class QuestTracker {
  init() {
    loadCSS('quests', './src/ui/styles/quests.css?v=2');
    this.listEl = el('div');
    this.diffEl = el('span', { class: 'df' });
    this.hdTitle = el('span', { text: G.t?.('quests_ui.title') || 'Quests' });
    this.hdEl = el('div', { class: 'hd' }, this.diffEl, this.hdTitle, el('kbd', { text: 'J' }));
    this.el = el('div', { id: 'hud-quests', class: 'hidden-hud' }, this.hdEl, this.listEl);
    document.getElementById('ui').appendChild(this.el);
    this._t = 0;
    this._sig = '';
    this._flash = new Map();
    const bump = ({ questId, count, tracked } = {}) => { this._t = 0; if (questId && count === undefined && !tracked) this._flash.set(questId, 1.2); };
    G.events.on('quest:updated', bump);
    G.events.on('quest:accepted', bump);
    G.events.on('quest:completed', () => { this._t = 0; });
    G.events.on('locale:changed', () => {
      this._sig = '';
      if (this.hdTitle) this.hdTitle.textContent = G.t?.('quests_ui.title') || 'Quests';
    });
    G.ui.questTracker = this;
  }

  update(realDt) {
    const st = G.state;
    const hudHidden = G.ui?.hud?.el?.classList?.contains('hidden');
    const show = !!(G.quests && G.character && (st === 'playing' || st === 'paused' || st === 'dead') && !hudHidden && !G.ui.isOpen('map'));
    this.el.classList.toggle('hidden-hud', !show);
    if (!show) return;
    for (const [k, v] of this._flash) { const n = v - realDt; if (n <= 0) this._flash.delete(k); else this._flash.set(k, n); }
    this._t -= realDt;
    if (this._t > 0) return;
    this._t = 0.25;
    this.render();
  }

  render() {
    const Q = G.quests;
    const focus = Q.focus();
    const targets = Q.markers?._list || [];
    const p = G.player;
    let list = Q.active();
    list.sort((a, b) => (focus && a.id === focus.id ? -1 : focus && b.id === focus.id ? 1 : (a.kind === b.kind ? a.order - b.order : a.kind === 'main' ? -1 : 1)));
    const avail = Q.available().filter((q) => q.kind === 'main');
    list = [...list, ...avail].slice(0, 3);
    const rows = list.map((q) => {
      const st = Q.state(q.id);
      const o = st === 'active' ? Q.objective(q.id) : null;
      const r = Q.rec(q.id) || {};
      const title = G.t?.(`quests.${q.id}.title`) || q.title;
      const giverName = NPCS[q.giver]?.name || 'the quest giver';
      const text = o ? (G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text) : (G.t?.('quests_ui.speak_to', { name: giverName }) || `Speak to ${giverName} in Hallstein`);
      const n = G.packs?.badge(q.id) || (o && (o.count || 1) > 1 ? `${r.count || 0}/${o.count}` : '');
      const t = targets.find((x) => x.questId === q.id);
      const d = t && p ? Math.round(Math.hypot(t.x - p.pos.x, t.z - p.pos.z)) : null;
      return { id: q.id, title, text, n, d: d != null && d > 4 ? `${d} m` : '', focus: focus && focus.id === q.id, flash: this._flash.has(q.id) };
    });

    if (G.world?.id === 'province' && G.provinceQuests?.getActiveRows) {
      try {
        const pRows = G.provinceQuests.getActiveRows();
        if (pRows.length) rows.unshift(...pRows);
      } catch (e) {
        console.warn('[questTracker] pRows', e);
      }
    }

    // Erzählungen: die verfolgte zuoberst, die übrigen am Ende
    if (G.sagas) {
      const sr = G.sagas.rows().map((r) => ({ ...r, flash: this._flash.has(r.id) }));
      const top = sr.filter((r) => r.focus);
      if (top.length) for (const r of rows) r.focus = false;
      rows.unshift(...top);
      rows.push(...sr.filter((r) => !r.focus));
    }

    const t = G.difficulty?.tier;
    const diff = t && t.index > 0 ? t : null;
    const sig = JSON.stringify(rows) + (diff ? diff.id : '');
    if (sig === this._sig) return;
    this._sig = sig;
    this.diffEl.textContent = diff ? diff.name : '';
    this.diffEl.style.color = diff ? diff.color : '';
    clear(this.listEl);
    this.hdEl.style.display = rows.length || diff ? '' : 'none';
    if (!rows.length) return;
    for (const r of rows) {
      this.listEl.appendChild(el('div', { class: `tq${r.focus ? ' focus' : ''}${r.flash ? ' flash' : ''}`, dataset: { quest: r.id } },
        el('div', { class: 't', text: r.title }),
        el('div', { class: 'o' }, r.text, r.n ? el('span', { class: 'n', text: ` (${r.n})` }) : null, r.d ? el('span', { class: 'd', text: r.d }) : null)));
    }
  }
}
