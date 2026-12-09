// Waypoint panel (Brief #17; panel id 'waypoints'): a carved rune-stone tablet listing every discovered waypoint by area,
// the current stone marked; click one → G.waypoints.travel(id). When progression's G.difficulty exists, the tablet also
// shows the difficulty selector (tiers, locked ones greyed with their unlock hint, recommended item power).
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';

const CSS = `
#waypoints { position: absolute; inset: 0; z-index: 24; }
#waypoints .wp-box { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 400px; max-width: calc(100vw - 32px);
  max-height: calc(100vh - 80px); overflow-y: auto; padding: 0 0 16px; }
#waypoints .wp-sub { text-align: center; font-style: italic; color: var(--parch-dim); font-size: 13px; margin: 6px 18px 12px; }
#waypoints .wp-area { margin: 10px 18px 4px; font-family: var(--font-display); font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase;
  color: var(--rune); border-bottom: 1px solid rgba(122,168,255,0.25); padding-bottom: 3px; }
#waypoints .wp-row { display: flex; align-items: center; gap: 10px; margin: 4px 18px; padding: 7px 10px; border: 1px solid #2c3036;
  background: linear-gradient(180deg, rgba(30,34,40,0.9), rgba(16,18,22,0.9)); color: var(--parch); cursor: pointer; font-size: 15px; }
#waypoints .wp-row:hover { border-color: var(--rune); color: var(--parch-bright); box-shadow: 0 0 14px rgba(122,168,255,0.35); }
#waypoints .wp-row.here { border-color: #3d5f8e; color: #a8c8ff; cursor: default; box-shadow: inset 0 0 12px rgba(122,168,255,0.18); }
#waypoints .wp-rune { width: 18px; height: 18px; flex: none; border-radius: 50%; border: 2px solid var(--rune);
  box-shadow: 0 0 8px rgba(122,168,255,0.7), inset 0 0 6px rgba(122,168,255,0.6); }
#waypoints .wp-row.here .wp-rune { background: radial-gradient(circle, #cfe2ff 0, #7aa8ff 45%, transparent 70%); }
#waypoints .wp-name { flex: 1; }
#waypoints .wp-lvl { font-size: 12px; color: var(--parch-dim); }
#waypoints .wp-empty { margin: 10px 18px; color: var(--parch-dim); font-style: italic; font-size: 13px; }
#waypoints .wp-diff { margin: 14px 18px 0; }
#waypoints .wp-diff .wp-dl { font-family: var(--font-display); font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--ember-hot);
  border-bottom: 1px solid rgba(255,138,42,0.25); padding-bottom: 3px; margin-bottom: 6px; }
#waypoints .wp-tiers { display: flex; flex-wrap: wrap; gap: 6px; }
#waypoints .wp-tier { flex: 1 1 30%; min-width: 96px; font-size: 12px; padding: 6px 4px; text-align: center; }
#waypoints .wp-tier.cur { border-color: var(--ember); color: var(--ember-hot); box-shadow: 0 0 10px var(--ember-glow); }
#waypoints .wp-tier small { display: block; font-size: 10px; color: var(--parch-dim); margin-top: 2px; }
#waypoints .wp-foot { text-align: center; margin-top: 14px; }
`;

export class WaypointPanel {
  init() {
    injectCSS('waypoints', CSS);
    this.listEl = el('div', { class: 'wp-list' });
    this.diffEl = el('div', { class: 'wp-diff' });
    this.subEl = el('div', { class: 'wp-sub' });
    this.el = el('div', { id: 'waypoints' },
      el('div', { class: 'modal-backdrop', onclick: () => G.ui.close('waypoints') }),
      el('div', { class: 'wp-box panel interactive' },
        el('div', { class: 'panel-title', text: 'Stationen' }),
        el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('waypoints') }),
        this.subEl, this.listEl, this.diffEl,
        el('div', { class: 'wp-foot' }, el('button', { class: 'btn small', text: 'Close', onclick: () => G.ui.close('waypoints') }))));
    G.ui.register('waypoints', {
      el: this.el, modal: true, pauses: false,
      onOpen: (arg) => this.render(arg),
    });
  }

  render(arg = {}) {
    const W = G.waypoints;
    this.listEl.innerHTML = '';
    if (!W) return;
    const cur = G.world && G.world.current;
    const list = W.list();
    this.subEl.textContent = 'Touch a stone you have found, and the old roads open.';
    let lastArea = null;
    if (!list.length) this.listEl.append(el('div', { class: 'wp-empty', text: 'Noch keine Stationen entdeckt.' }));
    for (const w of list) {
      if (w.area !== lastArea) { lastArea = w.area; this.listEl.append(el('div', { class: 'wp-area', text: W.areaName(w.area) })); }
      const P = G.player && G.player.pos;
      const here = !!(cur && P && cur.id === w.area && cur.level === (w.level || 1) && Number.isFinite(w.x) && Math.hypot(P.x - w.x, P.z - w.z) < 9);
      const lvl = w.area !== 'town' && w.area !== 'greyfields' && (w.level || 1) > 1 ? `Level ${w.level}` : '';
      const row = el('div', { class: 'wp-row interactive' + (here ? ' here' : ''), dataset: { wp: w.id } },
        el('span', { class: 'wp-rune' }), el('span', { class: 'wp-name', text: w.name }), el('span', { class: 'wp-lvl', text: here ? 'You are here' : lvl }));
      if (!here) row.addEventListener('click', () => { G.audio?.play?.('ui_confirm'); W.travel(w.id); });
      this.listEl.append(row);
    }
    this._renderDifficulty();
  }

  _renderDifficulty() {
    const D = G.difficulty;
    this.diffEl.innerHTML = '';
    if (!D || !D.tiers) return;
    try {
      const tiers = Array.isArray(D.tiers) ? D.tiers : Object.values(D.tiers);
      const unlocked = typeof D.unlocked === 'function' ? D.unlocked() : null;
      const curId = typeof D.current === 'object' && D.current ? D.current.id : D.current;
      const isUnlocked = (t) => !unlocked || (Array.isArray(unlocked) ? unlocked.some((u) => (u.id || u) === t.id) : !!unlocked[t.id]);
      const row = el('div', { class: 'wp-tiers' });
      for (const t0 of tiers) {
        const t = typeof t0 === 'string' ? { id: t0, name: t0 } : t0;
        const ok = isUnlocked(t);
        const b = el('button', { class: 'btn wp-tier' + (t.id === curId ? ' cur' : ''), title: ok ? '' : (t.unlockText || t.unlock || 'Locked') },
          document.createTextNode(t.name || t.id),
          el('small', { text: ok ? (t.recommendedPower != null ? `Power ${t.recommendedPower}+` : '') : 'Locked' }));
        b.disabled = !ok;
        b.addEventListener('click', () => { if (ok) { D.set(t.id); this._renderDifficulty(); } });
        row.append(b);
      }
      this.diffEl.append(el('div', { class: 'wp-dl', text: 'Difficulty' }), row);
    } catch (e) { console.warn('[waypoints] difficulty selector', e); }
  }
}
