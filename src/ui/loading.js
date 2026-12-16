// AAA Arcane Loading Screen:
// Randomized 6-scene full-screen procedural magical backdrop (veil nexus, ember storm,
// drowned archive, astral astrolabe, crystal aurora, fate threads), forged obsidian card
// entwined with living arcane energy veins whose glow intensifies with load progress (0% -> 100%),
// rotating dual-ring Vaelith astrolabe, forged liquid progress bar & lore crossfade.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';
import { mountArcaneVeins, mountArcaneBackdrop } from './arcaneVeins.js';

const LOAD_PALETTES = ['gold', 'ember', 'abyss', 'crimson', 'storm', 'spectral'];
const AREA_PALETTES = {
  town: 'gold',
  greyfields: 'ember',
  catacombs: 'abyss',
  cistern: 'abyss',
  belltower: 'crimson',
  hollow: 'ember',
  ashthrone: 'ember',
  uldrun: 'storm',
  stromschlund: 'storm',
  huegelgraeber: 'spectral',
  rift: 'crimson',
};

const CSS = `
#loading {
  position: absolute; inset: 0; z-index: 9999; pointer-events: auto;
  background: #050406;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  overflow: hidden; user-select: none;
}
#loading .ld-bg-canvas {
  position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none;
}
#loading::before {
  content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
  background:
    radial-gradient(ellipse 68% 60% at 50% 48%, transparent 25%, rgba(4, 3, 6, 0.78) 100%);
}
#loading .ld-card {
  position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center;
  width: min(680px, 90vw); padding: 32px 38px 28px; border-radius: 14px; overflow: hidden;
  background:
    radial-gradient(ellipse 90% 48% at 50% 0%, rgba(196, 134, 56, 0.16), transparent 72%),
    linear-gradient(180deg, rgba(16, 13, 14, 0.76) 0%, rgba(7, 6, 9, 0.88) 100%);
  border: 1px solid rgba(206, 158, 88, 0.52);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.92), 0 28px 72px rgba(0, 0, 0, 0.86), inset 0 1px 0 rgba(255, 232, 178, 0.2);
  backdrop-filter: blur(10px);
}
#loading .ld-card-inner {
  position: relative; z-index: 3; width: 100%; display: flex; flex-direction: column; align-items: center;
}

/* Rotating Vaelith Astrolabe Sigil */
#loading .ld-sigil {
  position: relative; width: 94px; height: 94px; margin-bottom: 16px;
  display: flex; align-items: center; justify-content: center;
}
#loading .ld-ring { position: absolute; inset: 0; }
#loading .ld-ring.outer { animation: ldSpin 18s linear infinite; }
#loading .ld-ring.inner { inset: 14px; animation: ldSpinRev 11s linear infinite; }
#loading .ld-core {
  width: 14px; height: 14px; transform: rotate(45deg);
  background: radial-gradient(circle, #fff8dc, #ff9d42 58%, #2ed3c6 100%);
  box-shadow: 0 0 18px rgba(255, 162, 62, 0.85), 0 0 32px rgba(46, 211, 198, 0.45);
  animation: ldPulse 2.4s ease-in-out infinite;
}
@keyframes ldSpin { to { transform: rotate(360deg); } }
@keyframes ldSpinRev { to { transform: rotate(-360deg); } }
@keyframes ldPulse { 0%, 100% { transform: rotate(45deg) scale(0.92); opacity: 0.8; } 50% { transform: rotate(45deg) scale(1.16); opacity: 1; } }

#loading .lt {
  position: relative; font-family: var(--font-display); font-size: clamp(26px, 4vw, 42px);
  font-weight: 700; letter-spacing: 0.24em; text-transform: uppercase; text-align: center; padding-left: 0.24em;
  background: linear-gradient(180deg, #fff6de 0%, #ecc77e 58%, #b67a34 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 22px rgba(255, 146, 52, 0.38)) drop-shadow(0 3px 3px #000);
}
#loading .ld-rule {
  width: min(360px, 60vw); height: 1px; margin: 14px 0 16px;
  background: linear-gradient(90deg, transparent, rgba(212, 166, 92, 0.82) 35%, #ffe6a8 50%, rgba(212, 166, 92, 0.82) 65%, transparent);
}
#loading .lore {
  position: relative; max-width: 580px; font-family: var(--font-body); font-style: italic;
  font-size: 17px; line-height: 1.55; text-align: center; color: #eee0c6; min-height: 54px;
  text-shadow: 0 1px 3px #000; padding: 0 10px; transition: opacity 0.55s ease;
}

/* Forged Liquid Progress Bar */
#loading .ld-bar-wrap { width: min(540px, 82vw); margin: 24px 0 6px; }
#loading .bar {
  position: relative; width: 100%; height: 14px; padding: 2px; border-radius: 8px;
  background: linear-gradient(180deg, #090706, #18120e);
  border: 1px solid rgba(196, 150, 84, 0.68);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.95), 0 6px 22px rgba(0, 0, 0, 0.85), inset 0 2px 5px rgba(0, 0, 0, 0.92);
  overflow: hidden;
}
#loading .ld-bar-track {
  position: relative; width: 100%; height: 100%; border-radius: 6px; overflow: hidden;
  background: rgba(8, 6, 5, 0.9);
}
#loading .fill {
  position: relative; height: 100%; width: 0%; border-radius: 6px;
  background: linear-gradient(90deg, #8c2e0a 0%, #e87a24 45%, #ffd278 82%, #8ef5ea 100%);
  box-shadow: 0 0 18px rgba(255, 160, 62, 0.8);
  transition: width 0.22s cubic-bezier(0.22, 0.85, 0.32, 1);
}
#loading .fill::after {
  content: ""; position: absolute; right: -2px; top: -3px; bottom: -3px; width: 8px;
  background: #fff6dc; filter: blur(3px);
}
#loading .ld-ticks {
  position: absolute; inset: 0; display: flex; justify-content: space-evenly; pointer-events: none;
}
#loading .ld-ticks span { width: 1px; height: 100%; background: rgba(0, 0, 0, 0.42); }
#loading .ld-meta {
  display: flex; justify-content: space-between; align-items: center; margin-top: 8px; padding: 0 4px;
}
#loading .label {
  font-family: var(--font-body); font-size: 13px; color: #cbb694; letter-spacing: 0.04em; min-height: 18px;
}
#loading .ld-pct {
  font-family: var(--font-display); font-size: 13px; font-weight: 700; letter-spacing: 0.1em; color: #ffe099;
  text-shadow: 0 0 10px rgba(255, 180, 72, 0.45);
}

/* Framed Tip Strip */
#loading .tip {
  position: absolute; bottom: 5vh; left: 50%; transform: translateX(-50%); z-index: 3;
  width: min(760px, 88vw); text-align: center; padding: 10px 24px;
  font-family: var(--font-body); font-size: 14.5px; color: #dcd0b8;
  border-top: 1px solid rgba(196, 150, 84, 0.3);
  border-bottom: 1px solid rgba(196, 150, 84, 0.2);
  background: radial-gradient(ellipse 68% 85% at 50% 50%, rgba(18, 14, 12, 0.72), transparent 100%);
  text-shadow: 0 1px 3px #000;
}
#loading .tip b {
  font-family: var(--font-display); color: #ffd47a; letter-spacing: 0.14em; text-transform: uppercase;
  font-size: 12px; margin-right: 10px;
}
`;

const OUTER_RING_SVG = `<svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="46" stroke="#d4a359" stroke-width="1.2" stroke-dasharray="6 5"/><circle cx="50" cy="50" r="41" stroke="#e8c47a" stroke-width="0.6" stroke-opacity="0.5"/></svg>`;
const INNER_RING_SVG = `<svg viewBox="0 0 100 100" fill="none"><circle cx="50" cy="50" r="44" stroke="#2ed3c6" stroke-width="1.1" stroke-dasharray="12 8"/><polygon points="50,8 86,72 14,72" stroke="#ffd47a" stroke-width="0.9" stroke-opacity="0.65"/></svg>`;

const FALLBACK_TIPS = [
  'Halte die linke Maustaste gedrückt, um flüssig in Richtung deines Zeigers zu gehen.',
  'Drücke die Leertaste für eine Ausweichrolle – währenddessen bist du kurz unverwundbar.',
  'Die Bewohner von Hallstein merken sich deine Taten und tauschen abends am Ratsfeuer Neuigkeiten aus.',
  'Baust du Werkstätten oder Häuser in den Wendelauen, ziehen passende Bewohner aus Hallstein dorthin um.',
  'Mit Taste K kannst du bis zu 8 freigeschaltete Fertigkeiten auf deine Aktionsleiste legen.',
  'Halte Alt gedrückt, um Gegenstände am Boden und aktive Bewohner-Aufgaben einzublenden.',
  'Mit Taste B öffnest du den 3D-Baumodus in Hallstein und in freigeschalteten Baugebieten der Wendelauen.',
  'Schenke Bewohnern im Gespräch eine kleine Aufmerksamkeit, um Vertrauen und Beziehungsrang zu steigern.',
];
const FALLBACK_LORE = [
  'Vor vierhundert Jahren riss das Vaelith-Geflecht. Die Chronisten nennen es den Großen Bruch.',
  'Seit dem Bruch schlummern die zwölf Resonanzknoten unter ihren Siegeln aus Stein und Kristall.',
  'Wo der Schleier reißt, dringt Glutstaub in die Täler – doch jede geheilte Stätte stärkt das Geflecht.',
  'Burg Hallstein ist das letzte helle Feuer am Rand der Wendelauen.',
  'Unter der großen Kathedrale in den Wendelauen ruht das Versunkene Archiv unter stillen Wassern.',
  'Tief unter dem Gestein warten die vergessenen Hallen von Kaelor auf einen Erben beider Welten.',
];

export class LoadingScreen {
  constructor() {
    this.tips = FALLBACK_TIPS;
    this.lore = FALLBACK_LORE;
    this.visible = false;
    this.backdrop = null;
    this.veins = null;
  }

  init() {
    injectCSS('loading', CSS);
    const ticks = el('div', { class: 'ld-ticks' });
    for (let i = 0; i < 9; i++) ticks.appendChild(el('span'));

    this.bgCanvas = el('canvas', { class: 'ld-bg-canvas' });
    this.cardEl = el('div', { class: 'ld-card ew-arcane-shell' },
      el('div', { class: 'ew-shimmer-track' }),
      el('div', { class: 'ld-card-inner' },
        el('div', { class: 'ld-sigil' },
          el('div', { class: 'ld-ring outer', html: OUTER_RING_SVG }),
          el('div', { class: 'ld-ring inner', html: INNER_RING_SVG }),
          el('div', { class: 'ld-core' })
        ),
        (this.titleEl = el('div', { class: 'lt' })),
        el('div', { class: 'ld-rule' }),
        (this.loreEl = el('div', { class: 'lore' })),
        el('div', { class: 'ld-bar-wrap' },
          el('div', { class: 'bar' },
            el('div', { class: 'ld-bar-track' },
              (this.fillEl = el('div', { class: 'fill ew-liquid-fill' })),
              ticks
            )
          ),
          el('div', { class: 'ld-meta' },
            (this.labelEl = el('div', { class: 'label' })),
            (this.pctEl = el('div', { class: 'ld-pct', text: '0 %' }))
          )
        )
      )
    );

    this.el = el('div', { id: 'loading', class: 'hidden' },
      this.bgCanvas,
      this.cardEl,
      (this.tipEl = el('div', { class: 'tip' }))
    );
    document.getElementById('ui').appendChild(this.el);

    this.backdrop = mountArcaneBackdrop(this.bgCanvas, { palette: 'gold', transparent: false });
    this.veins = mountArcaneVeins(this.cardEl, { palette: 'gold', density: 0.55, opacity: 0.76 });

    this._loadText();
  }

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
      const areaTips = m.AREA_TIPS || d.AREA_TIPS;
      if (areaTips && typeof areaTips === 'object') this.areaTips = areaTips;
      if (this.visible) this._pick();
    } catch (e) { console.warn('[loading] tips module failed, using built-in lines', e); }
  }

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
    const prefix = G.t?.('loading.tip_prefix') || 'Hinweis';
    this.tipEl.append(el('b', { text: prefix }), document.createTextNode(tipPool[Math.floor(Math.random() * tipPool.length)]));
  }

  show({ title = '', id = null } = {}) {
    const locTitle = (id && G.t?.(`areas.${id}`)) || title || 'Vaelith · Emberwild';
    this.titleEl.textContent = locTitle;
    this.areaId = id;
    this._pick();
    this.fillEl.style.transition = 'none';
    this.fillEl.style.width = '0%';
    if (this.pctEl) this.pctEl.textContent = '0 %';
    void this.fillEl.offsetWidth;
    this.fillEl.style.transition = '';
    this.el.classList.remove('hidden');
    this.el.style.transition = 'none';
    this.el.style.opacity = '1';
    this.visible = true;

    // Zufällige magische Hintergrundanimation & passende/zufällige Farbpalette starten!
    const pal = (id && AREA_PALETTES[id] && Math.random() < 0.55)
      ? AREA_PALETTES[id]
      : LOAD_PALETTES[Math.floor(Math.random() * LOAD_PALETTES.length)];
    this.backdrop?.randomize(pal);
    this.backdrop?.setProgress(0);
    this.backdrop?.start();
    this.veins?.setPalette(pal);
    this.veins?.setIntensity(0.85);
    this.veins?.start();

    clearInterval(this._rot);
    this._rot = setInterval(() => {
      this.loreEl.style.opacity = '0';
      setTimeout(() => {
        const pool = this._lorePool();
        this.loreEl.textContent = pool[Math.floor(Math.random() * pool.length)];
        this.loreEl.style.opacity = '1';
      }, 550);
    }, 5200);
  }

  progress(p, label) {
    const clamped = Math.max(0, Math.min(1, p));
    const pct = Math.round(clamped * 100);
    this.fillEl.style.width = `${pct}%`;
    if (this.pctEl) this.pctEl.textContent = `${pct} %`;
    this.backdrop?.setProgress(clamped);
    this.veins?.setIntensity(0.85 + clamped * 0.95);
    if (clamped > 0.15) this.veins?.pulse(0.45 + clamped * 0.5);
    if (label !== undefined) {
      if (label === 'Building world…' && G.t) this.labelEl.textContent = G.t('loading.building_world');
      else this.labelEl.textContent = label;
    }
  }

  hide(ms = 480) {
    this.visible = false;
    clearInterval(this._rot);
    const done = fade(this.el, false, ms);
    Promise.resolve(done).finally(() => {
      if (!this.visible) {
        this.backdrop?.stop();
        this.veins?.stop();
      }
    });
    return done;
  }
}
