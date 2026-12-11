// Shared look of the inventory / character / stash panels: wrought-iron 9-slice frame, tooled leather, title plaque with
// ember filigree, iron close button, section headings. Panels live inside one scaled sheet (#inv-sheet) laid out side
// by side above the HUD bar.
import { el, injectCSS } from '../dom.js';
import { G } from '../../core/G.js';
import { frameURL, leatherURL, plaqueURL, flourishURL } from './art.js';

let injected = false;

/** Rahmen, Leder, Titelschild und Ranke als CSS-Variablen für Fenster mit eigenem Stylesheet. */
export function setArtVars() {
  const R = document.documentElement.style;
  if (R.getPropertyValue('--tw-frame')) return;
  R.setProperty('--tw-frame', `url(${frameURL()})`); R.setProperty('--tw-leather', `url(${leatherURL()})`);
  R.setProperty('--tw-plaque', `url(${plaqueURL()})`); R.setProperty('--tw-flourish', `url(${flourishURL()})`);
}

export function injectPanelCSS() {
  if (injected) return;
  injected = true;
  injectCSS('inv-panels', `
#inv-sheet { position: absolute; left: 50%; top: var(--inv-top, 40px); transform: translateX(-50%) scale(var(--inv-s, 1)); transform-origin: 50% 0;
  display: flex; gap: 12px; align-items: flex-start; z-index: 25; pointer-events: none; }
#inv-sheet.empty { display: none; }
html.inv-open #ui-toasts { left: 50%; bottom: auto; top: var(--inv-bottom, 70%); transform: translateX(-50%); align-items: center; z-index: 31; }
.inv-panel { position: relative; box-sizing: border-box; pointer-events: auto; color: var(--parch);
  border: 28px solid transparent; border-image: url(${frameURL()}) 56 / 28px round;
  background: radial-gradient(ellipse at 50% 30%, rgba(60,40,26,.25), rgba(0,0,0,0) 60%), radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%),
    url(${leatherURL()}) 0 0 / 256px 256px, #15110e;
  background-clip: padding-box; background-origin: padding-box;
  box-shadow: 0 20px 44px rgba(0,0,0,.72), 0 4px 12px rgba(0,0,0,.6); }
.inv-panel .ip-inner { position: relative; margin: -12px; padding: 0; }
.ip-title { position: relative; height: 38px; margin: -6px auto 10px; display: flex; align-items: center; justify-content: center; }
.ip-title .plaque { position: relative; min-width: 220px; height: 38px; padding: 0 44px; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
  border: solid transparent; border-width: 0 32px; border-image: url(${plaqueURL()}) 0 64 fill / 0 32px stretch;
  font-family: var(--font-display); font-size: 17px; letter-spacing: .3em; text-transform: uppercase; color: #f4e6c8; padding-left: .3em;
  text-shadow: 0 0 14px rgba(255,140,60,.45), 0 2px 3px #000; }
.ip-title .fl { width: 110px; height: 14px; background: url(${flourishURL()}) center / 100% 100% no-repeat; opacity: .9; }
.ip-title .fl.l { transform: scaleX(-1); }
.ip-sub { text-align: center; font-size: 13px; color: var(--parch-dim); margin: -6px 0 10px; font-style: italic; letter-spacing: .02em; }
.ip-sub b { color: var(--parch-bright); font-style: normal; font-weight: 400; font-family: var(--font-display); letter-spacing: .08em; }
.ip-close { position: absolute; top: -26px; right: -26px; width: 30px; height: 30px; border-radius: 50%; cursor: pointer; padding: 0; z-index: 3;
  background: radial-gradient(circle at 40% 35%, #5a5550, #2a2724 60%, #121110); border: 2px solid #7a5532; color: #e8cfa8;
  font-family: var(--font-display); font-size: 18px; line-height: 24px; box-shadow: 0 2px 6px #000, inset 0 1px 0 rgba(255,230,200,.25); }
.ip-close:hover { color: #fff1d8; border-color: var(--ember); box-shadow: 0 0 12px var(--ember-glow), 0 2px 6px #000; }
.ip-h { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-size: 11.5px; letter-spacing: .22em; text-transform: uppercase;
  color: #c9a676; margin: 8px 0 5px; }
.ip-h::before, .ip-h::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(200,140,80,0), rgba(200,140,80,.5)); }
.ip-h::after { background: linear-gradient(90deg, rgba(200,140,80,.5), rgba(200,140,80,0)); }
.ip-btn { font-family: var(--font-display); font-size: 11.5px; letter-spacing: .14em; text-transform: uppercase; color: #e6d2b0; cursor: pointer;
  padding: 5px 14px; border: 1px solid #6a4a2a; border-radius: 2px; background: linear-gradient(180deg, #3a2c20, #1c140e);
  box-shadow: inset 0 1px 0 rgba(255,220,180,.15), 0 2px 5px rgba(0,0,0,.6); }
.ip-btn:hover { color: #fff0d6; border-color: var(--ember); box-shadow: 0 0 10px var(--ember-glow), inset 0 1px 0 rgba(255,220,180,.2); }
`);
}

/** Panel skeleton: {root, body, sub, plaque} with the plaque title and the iron close button. */
export function makePanel(id, title, onClose) {
  injectPanelCSS();
  const sub = el('div', { class: 'ip-sub' });
  const body = el('div', { class: 'ip-body' });
  const key = id.replace('inv-', '');
  const translatedTitle = G.t?.(`inventory.${key}`) || title;
  const plaque = el('div', { class: 'plaque', text: translatedTitle });
  const root = el('div', { id, class: 'inv-panel interactive hidden' },
    el('button', { class: 'ip-close', text: '×', title: 'Close (Esc)', onclick: onClose }),
    el('div', { class: 'ip-inner' },
      el('div', { class: 'ip-title' }, el('div', { class: 'fl l' }), plaque, el('div', { class: 'fl' })),
      sub, body));
  G.events?.on?.('locale:changed', () => {
    plaque.textContent = G.t?.(`inventory.${key}`) || title;
  });
  return { root, body, sub, plaque };
}
