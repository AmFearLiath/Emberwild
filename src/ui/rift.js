// Rift UI (Brief #91): the in-rift tracker (10:00 countdown + violet progress bar filled by kills, top centre, slides
// below the boss bar while the guardian lives) and the obelisk dialog ("Open the Rift") — panel id 'rift'.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';

const CSS = `
#rift-hud { position: absolute; left: 22px; top: 34px; transform: scale(var(--hud-s, 1)); transform-origin: 0 0;
  width: 360px; pointer-events: none; z-index: 3; opacity: 0; transition: opacity .5s; text-align: left; }
#rift-hud.show { opacity: 1; }
#rift-hud .rh-title { font-family: var(--font-display); font-size: 14px; letter-spacing: .32em; text-transform: uppercase; color: #cdb8ff;
  text-shadow: 0 0 10px rgba(140,90,255,.7), 0 2px 3px #000; }
#rift-hud .rh-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
#rift-hud .rh-timer { font-family: var(--font-display); font-size: 22px; color: #f2e8ff; min-width: 64px; text-align: left;
  text-shadow: 0 0 8px rgba(150,100,255,.8), 0 2px 3px #000; font-variant-numeric: tabular-nums; }
#rift-hud .rh-timer.urgent { color: #ff9a8a; animation: rhPulse 1s infinite; }
@keyframes rhPulse { 50% { opacity: .55; } }
#rift-hud .rh-bar { position: relative; flex: 1; height: 16px; background: linear-gradient(#120c1c, #1d1430); border: 1px solid #5a4680;
  box-shadow: 0 0 0 2px rgba(0,0,0,.6), inset 0 0 6px #000; border-radius: 2px; overflow: hidden; }
#rift-hud .rh-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0%; transition: width .35s ease-out;
  background: linear-gradient(90deg, #4a1f9a, #8a4dff 70%, #d2b0ff); box-shadow: 0 0 12px rgba(160,100,255,.9); }
#rift-hud .rh-fill::after { content: ''; position: absolute; right: 0; top: 0; bottom: 0; width: 3px; background: #f4eaff; box-shadow: 0 0 8px #fff; }
#rift-hud .rh-pct { position: absolute; inset: 0; font-family: var(--font-body); font-size: 11px; line-height: 16px; color: #fff;
  text-shadow: 0 1px 2px #000; letter-spacing: .08em; }
#rift-hud .rh-sub { font-family: var(--font-body); font-style: italic; font-size: 12px; color: #b8a8d8; margin-top: 3px; text-shadow: 0 1px 2px #000; }
#rift-hud .rh-bar.pulse { animation: rhBar .45s ease-out; }
@keyframes rhBar { 0% { box-shadow: 0 0 0 2px rgba(0,0,0,.6), 0 0 22px rgba(190,140,255,.95); border-color: #d8c0ff; } 100% { box-shadow: 0 0 0 2px rgba(0,0,0,.6), inset 0 0 6px #000; } }
#rift-hud.full .rh-fill { background: linear-gradient(90deg, #8a4dff, #ffd6ff); }
#rift-dialog { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 440px; padding: 22px 26px 18px;
  background: radial-gradient(ellipse at 50% 0%, rgba(90,50,160,.35), transparent 70%), linear-gradient(#16101f, #0c0812);
  border: 1px solid #5a4680; box-shadow: 0 0 0 3px rgba(0,0,0,.7), 0 0 40px rgba(120,70,255,.25); color: #e4dcf0; text-align: center; }
#rift-dialog h2 { margin: 0 0 4px; font-family: var(--font-display); font-weight: normal; letter-spacing: .25em; text-transform: uppercase; color: #d9c6ff;
  text-shadow: 0 0 12px rgba(140,90,255,.6); }
#rift-dialog .rd-lore { font-style: italic; color: #b2a4c8; font-size: 14px; margin: 6px 0 14px; }
#rift-dialog .rd-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; text-align: left; font-size: 13px; margin: 0 auto 16px; width: 82%; }
#rift-dialog .rd-stats b { color: #f0e6ff; font-weight: normal; float: right; }
#rift-dialog .rd-btns { display: flex; gap: 12px; justify-content: center; }
#rift-dialog button { min-width: 150px; }
`;

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class RiftHud {
  init() {
    injectCSS('rift-ui', CSS);
    const root = document.getElementById('ui');
    this.el = el('div', { id: 'rift-hud' });
    this.title = el('div', { class: 'rh-title', text: 'Rift' });
    this.timer = el('div', { class: 'rh-timer', text: '10:00' });
    this.fill = el('div', { class: 'rh-fill' });
    this.pct = el('div', { class: 'rh-pct', text: '0%' });
    const bar = el('div', { class: 'rh-bar' }, [this.fill, this.pct]);
    this.sub = el('div', { class: 'rh-sub', text: '' });
    this.el.append(this.title, el('div', { class: 'rh-row' }, [this.timer, bar]), this.sub);
    root.appendChild(this.el);
    this._buildDialog(root);
    this._last = {};
  }

  _buildDialog(root) {
    this.dialog = el('div', { id: 'rift-dialog', class: 'panel interactive hidden' });
    this.dTitle = el('h2', { text: 'Rift Obelisk' });
    this.dLore = el('div', { class: 'rd-lore', text: 'The stone hums with a wound in the world. Step through, cut down what waits beyond, and slay its guardian before the rift collapses.' });
    this.dStats = el('div', { class: 'rd-stats' });
    this.openBtn = el('button', { class: 'btn primary', text: 'Open the Rift' });
    this.leaveBtn = el('button', { class: 'btn', text: 'Leave' });
    this.openBtn.addEventListener('click', () => { G.ui.close('rift'); G.rift?.start(); });
    this.leaveBtn.addEventListener('click', () => G.ui.close('rift'));
    this.dialog.append(this.dTitle, this.dLore, this.dStats, el('div', { class: 'rd-btns' }, [this.openBtn, this.leaveBtn]));
    root.appendChild(this.dialog);
    G.ui.register('rift', {
      el: this.dialog, modal: true, pauses: false,
      onOpen: () => this._fillDialog(),
    });
  }

  _fillDialog() {
    const r = G.rift;
    const c = G.character;
    const st = (c && c.stats) || {};
    const lv = r ? r.riftLevel() : 1;
    const diff = r ? r.difficultyName() : 'Normal';
    const best = st.riftBest ? fmt(st.riftBest) : '—';
    const rows = [['Rift level', lv], ['Difficulty', diff], ['Time limit', '10:00'], ['Rifts completed', st.riftsCompleted || 0], ['Best time', best], ['Collapsed', st.riftsFailed || 0]];
    this.dStats.innerHTML = '';
    for (const [k, v] of rows) this.dStats.appendChild(el('div', {}, [document.createTextNode(k), el('b', { text: String(v) })]));
  }

  show(on) { this.el.classList.toggle('show', !!on); }

  /** Per-frame from G.rift.update (cheap: only touches the DOM when a value changes). */
  render(run) {
    if (!run) { if (this._shown !== false) { this.show(false); this._last = {}; this._shown = false; } return; }
    this._shown = true;
    this.show(true);
    const pct = Math.min(100, Math.floor(run.progress * 100));
    const timeTxt = fmt(run.timeLeft);
    const L = this._last;
    if (L.time !== timeTxt) { this.timer.textContent = timeTxt; L.time = timeTxt; }
    const urgent = run.timeLeft < 60 && run.phase !== 'complete';
    if (L.urgent !== urgent) { this.timer.classList.toggle('urgent', urgent); L.urgent = urgent; }
    if (L.pct !== pct) {
      // a big chunk at once (an elite, a rare) flashes the bar
      if (L.pct !== undefined && pct - L.pct >= 2) { const b = this.fill.parentNode; b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); }
      this.fill.style.width = pct + '%'; this.pct.textContent = pct + '%'; L.pct = pct; this.el.classList.toggle('full', pct >= 100);
    }
    const sub = run.phase === 'guardian' ? `Slay the guardian: ${run.guardianName || 'Rift Guardian'}` : run.phase === 'complete' ? 'Rift complete — the portal home is open'
      : run.phase === 'failed' ? 'The rift collapses…' : `Level ${run.level} · ${run.tilesetName || ''}`;
    if (L.sub !== sub) { this.sub.textContent = sub; L.sub = sub; }
    const title = run.phase === 'complete' ? 'Rift Complete' : run.phase === 'failed' ? 'Rift Collapsed' : 'Rift';
    if (L.title !== title) { this.title.textContent = title; L.title = title; }
  }
}
