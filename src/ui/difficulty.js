// Difficulty selector (Brief #90, #115; DESIGN §9): panel 'difficulty'. Five tier "seals" with the monster
// multipliers, loot bonuses, unlock rule and the recommended item power next to the hero's own equipped item power
// (better gear → can survive higher tiers → better loot). Reachable from the waypoint panel (a button is injected
// into panel 'waypoints' when it opens), the quest log (J) and the pause menu.
import { G } from '../core/G.js';
import { el, injectCSS, clear } from './dom.js';

const CSS = `
#difficulty { position: absolute; inset: 0; z-index: 24; }
#difficulty .box { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) scale(var(--hud-s, 1)); width: 980px; max-width: calc(100vw / var(--hud-s, 1) - 24px); }
#difficulty .sub { text-align: center; font-style: italic; color: var(--parch-dim); font-size: 14px; margin: 10px 0 2px; }
#difficulty .power { text-align: center; font-family: var(--font-display); letter-spacing: .12em; font-size: 13px; color: var(--parch); margin: 6px 0 14px; text-transform: uppercase; }
#difficulty .power b { color: var(--ember-hot); font-size: 18px; letter-spacing: .04em; margin-left: 6px; }
#difficulty .tiers { display: flex; gap: 10px; padding: 0 16px 16px; }
#difficulty .tier { flex: 1; position: relative; border: 1px solid #3c342d; background: linear-gradient(180deg, rgba(30,28,26,.95), rgba(12,12,13,.98)); border-radius: 3px; padding: 14px 12px 12px; cursor: pointer; transition: border-color .15s, box-shadow .15s, transform .15s; min-height: 330px; display: flex; flex-direction: column; }
#difficulty .tier:hover { border-color: var(--tc); box-shadow: 0 0 18px color-mix(in srgb, var(--tc) 35%, transparent); transform: translateY(-2px); }
#difficulty .tier.current { border-color: var(--tc); box-shadow: 0 0 22px color-mix(in srgb, var(--tc) 45%, transparent), inset 0 0 30px color-mix(in srgb, var(--tc) 12%, transparent); }
#difficulty .tier.locked { cursor: default; filter: grayscale(.85) brightness(.7); }
#difficulty .tier.locked:hover { transform: none; border-color: #3c342d; box-shadow: none; }
#difficulty .seal { width: 64px; height: 64px; margin: 0 auto 8px; border-radius: 50%; border: 2px solid var(--tc); display: flex; align-items: center; justify-content: center;
  font-family: var(--font-display); font-size: 26px; color: var(--tc); background: radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--tc) 30%, #000) 0%, #0b0b0c 70%);
  box-shadow: 0 0 14px color-mix(in srgb, var(--tc) 40%, transparent), inset 0 0 12px rgba(0,0,0,.8); text-shadow: 0 0 10px var(--tc); }
#difficulty .name { text-align: center; font-family: var(--font-display); text-transform: uppercase; letter-spacing: .14em; font-size: 15px; color: var(--tc); margin-bottom: 4px; }
#difficulty .blurb { text-align: center; font-style: italic; font-size: 12.5px; color: var(--parch-dim); min-height: 34px; margin-bottom: 8px; }
#difficulty .stats { font-size: 12.5px; line-height: 1.55; color: var(--parch); border-top: 1px solid rgba(255,200,150,.1); padding-top: 8px; }
#difficulty .stats div { display: flex; justify-content: space-between; }
#difficulty .stats span:last-child { color: var(--parch-bright); }
#difficulty .rec { margin-top: auto; padding-top: 10px; }
#difficulty .rec .lbl { font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: var(--parch-dim); display: flex; justify-content: space-between; }
#difficulty .bar { height: 7px; background: #070708; border: 1px solid #3a3330; margin-top: 4px; position: relative; overflow: hidden; }
#difficulty .bar i { position: absolute; left: 0; top: 0; bottom: 0; }
#difficulty .verdict { font-size: 11.5px; text-align: center; margin-top: 6px; letter-spacing: .06em; }
#difficulty .verdict.ready { color: var(--ok); } #difficulty .verdict.risky { color: #e8b84a; } #difficulty .verdict.deadly { color: var(--bad); }
#difficulty .lock { font-size: 12px; color: var(--parch-dim); text-align: center; margin-top: 8px; font-style: italic; }
#difficulty .tag { position: absolute; top: 8px; right: 8px; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: var(--tc); }
#difficulty .foot { text-align: center; padding: 0 0 16px; font-size: 12.5px; color: var(--parch-dim); }
`;

const ROMAN = ['N', 'NM', 'I', 'II', 'III'];

export class DifficultyPanel {
  init() {
    injectCSS('difficulty', CSS);
    this.powerEl = el('div', { class: 'power' });
    this.tiersEl = el('div', { class: 'tiers' });
    this.titleEl = el('div', { class: 'panel-title', text: G.t?.('difficulty_ui.title') || 'Choose Your Descent' });
    this.subEl = el('div', { class: 'sub', text: G.t?.('difficulty_ui.subtitle') || 'Harder roads, richer spoils. Monsters of the current area rise again when you change.' });
    this.footEl = el('div', { class: 'foot', text: G.t?.('difficulty_ui.foot') || 'Item power = the average power of your 11 equipment positions. Gear up to survive deeper tiers.' });
    this.el = el('div', { id: 'difficulty' },
      el('div', { class: 'modal-backdrop', onclick: () => G.ui.close('difficulty') }),
      el('div', { class: 'box panel interactive' },
        this.titleEl,
        el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('difficulty') }),
        this.subEl,
        this.powerEl, this.tiersEl,
        this.footEl));
    G.ui.register('difficulty', { el: this.el, modal: true, pauses: true, onOpen: () => this.render() });
    G.ui.difficulty = this;
    // hooks: waypoint panel (worldsys) + pause menu get a "Difficulty" button
    G.events.on('ui:open', ({ id }) => { if (id === 'waypoints') this._inject(G.ui.panels.get('waypoints')?.el, 'wp'); });
    this._injectPause();
  }

  open() { return G.ui.open('difficulty'); }

  _button(cls) {
    return el('button', { class: `btn ${cls || ''}`, text: G.t?.('quests_ui.difficulty') || 'Difficulty', dataset: { diffBtn: '1' }, onclick: (e) => { e.stopPropagation(); G.ui.open('difficulty'); } });
  }

  _inject(root, kind) {
    if (!root || root.querySelector('[data-diff-btn]')) return;
    const b = this._button('small');
    // beside "Close" in the panel footer when there is one (the title bar stays centred), else top-left
    const foot = root.querySelector('.wp-foot');
    if (foot) { b.style.marginRight = '8px'; foot.insertBefore(b, foot.firstChild); return; }
    b.style.cssText = 'position:absolute; left:14px; top:10px; z-index:2;';
    const host = root.querySelector('.panel') || root;
    host.appendChild(b);
  }

  _injectPause() {
    const box = document.querySelector('#pause .box');
    if (!box || box.querySelector('[data-diff-btn]')) return;
    const b = this._button('');
    b.style.display = 'block'; b.style.width = '230px'; b.style.margin = '9px auto';
    const quit = box.querySelector('#pause-quit');
    box.insertBefore(b, quit || null);
  }

  render() {
    const D = G.difficulty;
    if (!D) return;
    if (this.titleEl) this.titleEl.textContent = G.t?.('difficulty_ui.title') || 'Choose Your Descent';
    if (this.subEl) this.subEl.textContent = G.t?.('difficulty_ui.subtitle') || 'Harder roads, richer spoils. Monsters of the current area rise again when you change.';
    if (this.footEl) this.footEl.textContent = G.t?.('difficulty_ui.foot') || 'Item power = the average power of your 11 equipment positions. Gear up to survive deeper tiers.';
    const list = D.list();
    const pw = D.power();
    this.powerEl.innerHTML = '';
    const ypLabel = G.t?.('difficulty_ui.your_power') || 'Your item power';
    this.powerEl.append(`${ypLabel}: `, el('b', { text: String(pw) }));
    clear(this.tiersEl);
    list.forEach((t, i) => {
      const rec = t.recommended;
      const ratio = rec > 0 ? Math.min(1.25, pw / rec) : 1.25;
      const barCol = t.verdict === 'ready' ? 'var(--ok)' : t.verdict === 'risky' ? '#e8b84a' : 'var(--bad)';
      const row = (a, b) => el('div', {}, el('span', { text: a }), el('span', { text: b }));
      const card = el('div', { class: `tier${t.current ? ' current' : ''}${t.unlocked ? '' : ' locked'}`, style: `--tc: ${t.color}`, dataset: { tier: t.id },
        onclick: () => { if (!t.unlocked) { G.audio?.play?.('ui_error'); return; } if (D.set(t.id)) G.ui.close('difficulty'); } },
      t.current ? el('div', { class: 'tag', text: G.t?.('quests_ui.tracked') || 'Current' }) : null,
      el('div', { class: 'seal', text: ROMAN[i] }),
      el('div', { class: 'name', text: t.name }),
      el('div', { class: 'blurb', text: t.blurb || '' }),
      el('div', { class: 'stats' },
        row(G.t?.('hud.health') || 'Monster life', `×${t.hpMult}`),
        row('Schaden', `×${t.dmgMult}`),
        row('Magiefund', `+${t.mf}%`),
        row('Gegenstandsstufe', `+${t.ilvlBonus}`),
        row(G.t?.('common.gold') || 'Gold', `×${t.goldMult}`),
        row(G.t?.('common.xp') || 'Experience', `×${t.xpMult}`)),
      el('div', { class: 'rec' },
        el('div', { class: 'lbl' }, el('span', { text: G.t?.('difficulty_ui.rec_power') || 'Recommended power' }), el('span', { text: String(rec) })),
        el('div', { class: 'bar' }, el('i', { style: `width:${Math.round(ratio / 1.25 * 100)}%; background:${barCol}` })),
        t.unlocked ? el('div', { class: `verdict ${t.verdict}`, text: rec === 0 ? 'Für jeden Wanderer' : t.verdict === 'ready' ? (G.t?.('difficulty_ui.ready') || 'Your gear is ready') : t.verdict === 'risky' ? (G.t?.('difficulty_ui.risky') || 'Dangerous — upgrade soon') : (G.t?.('difficulty_ui.deadly') || 'Your gear is far too weak') }) : null,
        !t.unlocked ? el('div', { class: 'lock', text: t.unlockText || 'Locked' }) : null));
      this.tiersEl.appendChild(card);
    });
  }
}
