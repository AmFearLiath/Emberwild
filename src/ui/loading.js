// Loading screen (Brief #104): area title, progress bar, rotating lore line + gameplay tip.
// Tips/lore come from src/data/text/tips.js when present (content designer), else a built-in list.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';

const CSS = `
#loading { position: absolute; inset: 0; z-index: 9999; pointer-events: auto; background: #050506;
  display: flex; flex-direction: column; align-items: center; justify-content: center; }
#loading::before { content: ""; position: absolute; inset: 0;
  background: radial-gradient(ellipse at 50% 60%, rgba(120,60,20,0.18), transparent 60%), radial-gradient(ellipse at center, transparent 40%, #000 100%); }
#loading .lt { position: relative; font-family: var(--font-display); font-size: 40px; letter-spacing: .3em; text-transform: uppercase; color: var(--parch-bright);
  text-shadow: 0 0 30px rgba(255,140,60,.25), 0 2px 3px #000; margin-bottom: 28px; text-align: center; padding-left: .3em; }
#loading .lore { position: relative; max-width: 640px; font-style: italic; font-size: 18px; line-height: 1.55; text-align: center; color: var(--parch); min-height: 56px;
  text-shadow: 0 1px 2px #000; padding: 0 20px; transition: opacity .6s; }
#loading .bar { position: relative; width: min(520px, 70vw); height: 12px; margin: 34px 0 10px; border: 1px solid #5a4a3c; background: #0b0b0c;
  box-shadow: inset 0 1px 4px #000, 0 0 0 3px #141110; border-radius: 1px; }
#loading .fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0%; background: linear-gradient(90deg, #7a2a08, var(--ember), var(--ember-hot));
  box-shadow: 0 0 14px var(--ember-glow); transition: width .25s ease; }
#loading .fill::after { content: ""; position: absolute; right: -3px; top: -4px; bottom: -4px; width: 6px; background: #ffe2b0; filter: blur(3px); }
#loading .label { position: relative; font-size: 13px; color: var(--parch-dim); letter-spacing: .06em; min-height: 18px; }
#loading .tip { position: absolute; bottom: 7vh; left: 50%; transform: translateX(-50%); width: min(760px, 86vw); text-align: center; font-size: 15px; color: var(--parch-dim); }
#loading .tip b { font-family: var(--font-display); color: var(--ember-hot); letter-spacing: .12em; font-weight: normal; margin-right: 8px; }
`;

const FALLBACK_TIPS = [
  'Hold the left mouse button to keep walking toward the cursor.',
  'Press Space to dodge roll — you cannot be hurt during most of the roll.',
  'Mouse wheel zooms the camera in and out.',
  'Red markers on the ground show where a heavy blow will land. Get out of them.',
  'Turn on WASD movement in Settings if you prefer the keyboard.',
  'Every key can be rebound in Settings → Controls.',
  'Hold Alt to show the names of items lying on the ground.',
  'Torches and braziers push back the dark — and whatever waits in it.',
];
const FALLBACK_LORE = [
  'Four hundred years ago the Weave tore. They call it the Breaking.',
  'Since the Breaking, the nodes have slept beneath their seals of stone and crystal.',
  'The seals are crumbling. Where the ember leaks, the land withers.',
  'The tower in the meadows chimes with no hand on the rope.',
  'Hallstein Castle is the nearest light on the road through the Wendelauen.',
  'Beneath the tower lies an archive that has stood under water since the Breaking.',
  'Somewhere deep below, a silent station waits for a name it already knows.',
];

export class LoadingScreen {
  constructor() {
    this.tips = FALLBACK_TIPS;
    this.lore = FALLBACK_LORE;
    this.visible = false;
  }

  init() {
    injectCSS('loading', CSS);
    this.el = el('div', { id: 'loading', class: 'hidden' },
      this.titleEl = el('div', { class: 'lt' }),
      this.loreEl = el('div', { class: 'lore' }),
      el('div', { class: 'bar' }, this.fillEl = el('div', { class: 'fill' })),
      this.labelEl = el('div', { class: 'label' }),
      this.tipEl = el('div', { class: 'tip' }),
    );
    document.getElementById('ui').appendChild(this.el);
    this._loadText();
  }

  /** Optional content module (only requested when present in the asset index → never a 404). */
  async _loadText() {
    if (!G.assets.has('src/data/text/tips.js')) return;
    try {
      const m = await import('../data/text/tips.js');
      const pick = (...cands) => cands.find((c) => Array.isArray(c) && c.length);
      const d = m.default || {};
      const tips = pick(m.TIPS, m.tips, d.tips, d.TIPS, Array.isArray(d) ? d : null);
      const lore = pick(m.LORE, m.lore, m.LORE_LINES, m.loreLines, d.lore, d.LORE);
      const norm = (arr) => arr.map((x) => (typeof x === 'string' ? x : x.text || x.line || '')).filter(Boolean);
      if (tips) this.tips = norm(tips);
      if (lore) this.lore = norm(lore);
      const areaLore = m.AREA_LORE || d.AREA_LORE || d.areaLore;
      if (areaLore && typeof areaLore === 'object') this.areaLore = areaLore;
      const areaTips = m.AREA_TIPS || d.AREA_TIPS;   // pass 8/9: area-specific tips (half the time on that area's screen)
      if (areaTips && typeof areaTips === 'object') this.areaTips = areaTips;
      if (this.visible) this._pick(); // module arrived while the first loading screen is up
    } catch (e) { console.warn('[loading] tips module failed, using built-in lines', e); }
  }

  /** Lore pool for the current area (area-specific lines first, then general lore). */
  _lorePool() {
    const isDe = (G.i18n?.getLocale?.() || G.settings?.get?.('language')) === 'de';
    if (isDe) {
      const locAreaLore = this.areaId ? G.t?.(`loading.area_lore.${this.areaId}`) : null;
      if (Array.isArray(locAreaLore) && locAreaLore.length && Math.random() < 0.6) return locAreaLore;
      const locLore = G.t?.('loading.fallback_lore');
      if (Array.isArray(locLore) && locLore.length) return locLore;
    }
    const a = this.areaLore && this.areaId && Array.isArray(this.areaLore[this.areaId]) ? this.areaLore[this.areaId] : [];
    const area = a.map((x) => (typeof x === 'string' ? x : x.text || '')).filter(Boolean);
    return area.length && Math.random() < 0.6 ? area : this.lore;
  }

  _pick() {
    const pool = this._lorePool();
    this.loreEl.textContent = pool[Math.floor(Math.random() * pool.length)];
    this.tipEl.innerHTML = '';
    const isDe = (G.i18n?.getLocale?.() || G.settings?.get?.('language')) === 'de';
    let tipPool = null;
    if (isDe) {
      const locAreaTips = this.areaId ? G.t?.(`loading.area_tips.${this.areaId}`) : null;
      if (Array.isArray(locAreaTips) && locAreaTips.length && Math.random() < 0.5) tipPool = locAreaTips;
      else {
        const locTips = G.t?.('loading.fallback_tips');
        if (Array.isArray(locTips) && locTips.length) tipPool = locTips;
      }
    }
    if (!tipPool) {
      const at = this.areaTips && this.areaId && Array.isArray(this.areaTips[this.areaId]) ? this.areaTips[this.areaId] : null;
      tipPool = at && at.length && Math.random() < 0.5 ? at : this.tips;
    }
    const prefix = G.t?.('loading.tip_prefix') || 'Tip';
    this.tipEl.append(el('b', { text: prefix }), document.createTextNode(tipPool[Math.floor(Math.random() * tipPool.length)]));
  }

  show({ title = '', id = null } = {}) {
    const locTitle = (id && G.t?.(`areas.${id}`)) || title;
    this.titleEl.textContent = locTitle;
    this.areaId = id;
    this._pick();
    this.fillEl.style.transition = 'none';
    this.fillEl.style.width = '0%';
    void this.fillEl.offsetWidth;
    this.fillEl.style.transition = '';
    this.el.classList.remove('hidden');
    this.el.style.transition = 'none';
    this.el.style.opacity = '1';
    this.visible = true;
    clearInterval(this._rot);
    this._rot = setInterval(() => {
      this.loreEl.style.opacity = '0';
      setTimeout(() => { const pool = this._lorePool(); this.loreEl.textContent = pool[Math.floor(Math.random() * pool.length)]; this.loreEl.style.opacity = '1'; }, 600);
    }, 5000);
  }

  progress(p, label) {
    this.fillEl.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
    if (label !== undefined) {
      // Ladeschritte der Gebiete sind englisch im Code; loading.steps übersetzt sie (Schlüssel = englischer Text)
      const steps = G.t?.('loading.steps');
      this.labelEl.textContent = (steps && typeof steps === 'object' && steps[label]) || label;
    }
  }

  async hide() {
    clearInterval(this._rot);
    if (!this.visible) return;
    this.visible = false;
    await fade(this.el, false, 450);
  }
}
