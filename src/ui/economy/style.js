// Shared look of the economy panels (merchant, blacksmith, healer): the inventory's wrought-iron frame / leather /
// plaque (src/ui/inventory/panelStyle.js) plus tabs, service cards, price tags, the purse ledger and the drop-zone glow.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { coinURL, materialURL } from '../inventory/art.js';
import { nf } from '../inventory/tooltipView.js';

/** Text aus shop.* in der eingestellten Sprache; der Parameter n bekommt Tausendertrennung. */
export const T = (k, p) => G.t(`shop.${k}`, p && typeof p.n === 'number' ? { ...p, n: nf(p.n) } : p);

export const ECO_W = 744;
export const ECO_H = 590;

const CSS = `
.eco-panel { width: ${ECO_W}px; height: ${ECO_H}px; }
.eco-panel .ip-inner { height: calc(100% + 10px); display: flex; flex-direction: column; }
.eco-panel .ip-title { margin-top: 0; }
.eco-panel .ip-body { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.eco-tabs { display: flex; justify-content: center; gap: 4px; margin: -2px 0 0; position: relative; z-index: 1; }
.eco-tab { position: relative; min-width: 120px; height: 30px; box-sizing: border-box; padding: 6px 16px 0; text-align: center; cursor: pointer;
  font-family: var(--font-display); font-size: 13px; letter-spacing: .16em; text-transform: uppercase; color: #9a8466;
  border: 1px solid #4a3622; border-bottom: none; border-radius: 6px 6px 0 0; background: linear-gradient(180deg, #2c2219, #120d0a);
  box-shadow: inset 0 1px 0 rgba(255,220,180,.1), 0 -2px 6px rgba(0,0,0,.5); transition: color .12s, background .12s; }
.eco-tab:hover { color: #f0dcb8; }
.eco-tab.on { color: #ffe6b8; height: 34px; margin-top: -4px; background: linear-gradient(180deg, #4e3420, #1a110b); border-color: #b07a40;
  text-shadow: 0 0 10px rgba(255,140,60,.55); box-shadow: inset 0 1px 0 rgba(255,220,180,.2), 0 -3px 12px rgba(255,120,40,.25); }
.eco-page { flex: 1; min-height: 0; border-top: 1px solid #6a4a2a; padding: 12px 14px 0 8px; position: relative;
  background: linear-gradient(180deg, rgba(0,0,0,.28), rgba(0,0,0,0) 40%); }
.eco-page.hidden { display: none; }
.eco-row { display: flex; gap: 14px; align-items: flex-start; }
.eco-col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.eco-card { position: relative; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid rgba(160,110,60,.38); border-radius: 2px;
  background: linear-gradient(180deg, rgba(0,0,0,.5), rgba(0,0,0,.25)); box-shadow: inset 0 1px 0 rgba(255,220,170,.05), inset 0 0 14px rgba(0,0,0,.6); }
.eco-card .ic { width: 44px; height: 44px; flex: none; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,.8)); }
.eco-card .tx { flex: 1; min-width: 0; }
.eco-card .nm { font-family: var(--font-display); font-size: 14px; letter-spacing: .06em; color: #f0e2c4; }
.eco-card .ds { font-size: 12px; color: var(--parch-dim); line-height: 1.3; }
.eco-card .ct { font-size: 12px; color: #c9b48c; }
.eco-price { display: inline-flex; align-items: center; gap: 4px; font-family: var(--font-display); font-size: 13.5px; color: #ffd88a; white-space: nowrap; font-variant-numeric: tabular-nums; }
.eco-price i { width: 15px; height: 15px; background: center / contain no-repeat; display: inline-block; }
.eco-price.poor { color: #ff6a52; }
.eco-price.free { color: #8fe07a; }
.eco-mat { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; color: #e6d6b6; white-space: nowrap; }
.eco-mat i { width: 18px; height: 18px; background: center / contain no-repeat; display: inline-block; }
.eco-mat.poor { color: #ff6a52; }
.eco-btn { font-family: var(--font-display); font-size: 11.5px; letter-spacing: .14em; text-transform: uppercase; color: #f0dcb4; cursor: pointer;
  padding: 6px 14px; border: 1px solid #8a5e34; border-radius: 2px; background: linear-gradient(180deg, #4a3220, #22160c); white-space: nowrap;
  box-shadow: inset 0 1px 0 rgba(255,220,180,.18), 0 2px 5px rgba(0,0,0,.6); }
.eco-btn:hover:not(:disabled) { color: #fff0d6; border-color: var(--ember); box-shadow: 0 0 10px var(--ember-glow), inset 0 1px 0 rgba(255,220,180,.2); }
.eco-btn:disabled { opacity: .42; cursor: default; filter: grayscale(.6); }
.eco-btn.big { font-size: 13px; padding: 9px 20px; }
.eco-btn.hot { border-color: #d07a30; color: #ffe2b0; background: linear-gradient(180deg, #6a3a16, #2a1608); }
.eco-ledger { display: flex; gap: 8px; justify-content: center; margin: 0 0 8px; }
.eco-cur { display: flex; align-items: center; gap: 6px; padding: 3px 10px 3px 4px; border: 1px solid rgba(160,110,60,.3); border-radius: 2px; background: rgba(0,0,0,.35); min-width: 74px; }
.eco-cur img { width: 24px; height: 24px; }
.eco-cur .n { font-family: var(--font-display); font-size: 14px; color: #f0e2c4; font-variant-numeric: tabular-nums; }
.eco-cur.gold .n { color: #ffd88a; }
.eco-cur.bump { animation: ecoBump .55s ease-out; }
@keyframes ecoBump { 0% { box-shadow: 0 0 16px rgba(255,200,90,.8), inset 0 0 10px rgba(255,190,80,.5); transform: scale(1.06); } 100% { box-shadow: none; transform: none; } }
.eco-note { font-size: 12px; color: #8f7f66; font-style: italic; text-align: center; line-height: 1.45; }
.eco-note b { color: #d8c49a; font-style: normal; font-weight: 400; }
.eco-h { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-size: 11.5px; letter-spacing: .22em; text-transform: uppercase; color: #c9a676; margin: 2px 0 4px; }
.eco-h::before, .eco-h::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(200,140,80,0), rgba(200,140,80,.5)); }
.eco-h::after { background: linear-gradient(90deg, rgba(200,140,80,.5), rgba(200,140,80,0)); }
.eco-panel.drop-hot::after { content: attr(data-drop); position: absolute; inset: -6px; display: flex; align-items: center; justify-content: center;
  border: 2px solid rgba(255,190,90,.9); box-shadow: 0 0 26px rgba(255,160,60,.55), inset 0 0 40px rgba(255,150,50,.25); pointer-events: none; z-index: 9;
  font-family: var(--font-display); font-size: 15px; letter-spacing: .14em; text-transform: uppercase; color: #ffe2b0; text-shadow: 0 0 12px rgba(255,140,40,.9), 0 2px 3px #000;
  background: radial-gradient(ellipse at 50% 50%, rgba(40,20,6,.82) 0%, rgba(20,10,4,.6) 45%, rgba(20,10,4,.45) 100%); font-size: 20px; }
.eco-float { position: absolute; pointer-events: none; z-index: 12; font-family: var(--font-display); font-size: 16px; letter-spacing: .06em; color: #ffe2a8; white-space: nowrap;
  text-shadow: 0 0 10px rgba(255,150,50,.9), 0 2px 3px #000; animation: ecoFloat 1.4s ease-out forwards; }
@keyframes ecoFloat { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.9); } 15% { opacity: 1; transform: translate(-50%, 0) scale(1.08); } 100% { opacity: 0; transform: translate(-50%, -46px) scale(1); } }
.eco-quote { font-style: italic; font-size: 13px; color: #b9a582; text-align: center; margin: -4px 30px 8px; line-height: 1.4; }
`;

export function injectEcoCSS() { injectCSS('eco-panels', CSS); }

/** Gold price tag (red when the purse cannot pay, green "Free" at 0). */
export function priceTag(n, gold) {
  const t = el('span', { class: 'eco-price' });
  setPrice(t, n, gold);
  return t;
}

export function setPrice(t, n, gold) {
  const free = n <= 0;
  const key = `${n}|${gold >= n}`;
  if (t._k === key) return;
  t._k = key;
  t.className = 'eco-price' + (free ? ' free' : gold < n ? ' poor' : '');
  t.innerHTML = free ? T('free') : `<i style="background-image:url(${coinURL()})"></i>${nf(n)}`;
}

/** Material amount chip ("have/need" coloured when need is given). */
export function matChip(kind, n, have) {
  const c = el('span', { class: 'eco-mat' + (have !== undefined && have < n ? ' poor' : ''), title: G.t(`inventory.cur.${kind}`) });
  c.innerHTML = `<i style="background-image:url(${materialURL(kind)})"></i>${n}`;
  return c;
}

/** Purse + materials ledger with bump animation. → {el, render()} */
export function makeLedger(G, withMats = true) {
  const mk = (cls, img, title) => {
    const n = el('span', { class: 'n', text: '0' });
    const c = el('div', { class: `eco-cur ${cls}`, title }, el('img', { src: img, alt: '' }), n);
    c._n = n;
    return c;
  };
  const boxes = { gold: mk('gold', coinURL(), 'Gold') };
  if (withMats) for (const k of ['scrap', 'dust', 'embers']) boxes[k] = mk(k, materialURL(k), G.t(`inventory.cur.${k}`));
  const root = el('div', { class: 'eco-ledger' }, ...Object.values(boxes));
  const last = {};
  return {
    el: root,
    render() {
      const vals = { gold: G.inventory ? G.inventory.gold : 0, ...(withMats ? G.materials : {}) };
      for (const [k, box] of Object.entries(boxes)) {
        const v = vals[k] | 0;
        const txt = v.toLocaleString('en-US');
        if (box._n.textContent !== txt) box._n.textContent = txt;
        if (last[k] !== undefined && v !== last[k]) { box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump'); }
        last[k] = v;
      }
    },
  };
}

/** Tab strip: names → {el, set(i), onChange} */
export function makeTabs(names, onChange) {
  const tabs = names.map((n, i) => el('div', { class: 'eco-tab tab', text: n, dataset: { tab: String(i) }, onclick: () => api.set(i) }));
  const api = {
    el: el('div', { class: 'eco-tabs' }, ...tabs),
    i: 0,
    set(i) { api.i = i; tabs.forEach((t, k) => t.classList.toggle('on', k === i)); onChange?.(i); },
  };
  return api;
}

/** Floating "+12 gold" text over an element of a panel. */
export function floatText(container, text, x, y, color) {
  const f = el('div', { class: 'eco-float', text });
  f.style.left = x + 'px'; f.style.top = y + 'px';
  if (color) f.style.color = color;
  container.appendChild(f);
  setTimeout(() => f.remove(), 1500);
}
