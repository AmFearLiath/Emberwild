// Einheitlicher Arkaner Ladebildschirm (src/ui/loading.js):
// Verwendet exakt dieselben Ingame-Grafiken (.ewk-sanctuary: --tw-frame, --tw-leather, --tw-flourish,
// Wurzeln, Runen-Medaillon & geschmiedete Fortschrittsleiste) über ruhigen, zufälligen Hintergrund-Szenen
// mit wenigen aufsteigenden Lichtkugeln, die sich oben in einem feinen, dezenten Sternenfunken-Feuerwerk auflösen.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';
import { initKit, medallion, roots, gauge } from './kit/index.js';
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
  position: fixed;
  inset: 0;
  z-index: 9999;
  pointer-events: auto;
  background: #050406;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  user-select: none;
}
#loading.hidden { display: none; }
#loading .ld-bg-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}
#loading::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(ellipse 68% 62% at 50% 48%, transparent 22%, rgba(4, 3, 6, 0.8) 100%);
}

/* Geschmiedete Ingame-Sanctuary-Box (--tw-frame + --tw-leather + Wurzeln) */
#loading .ld-card {
  position: relative;
  z-index: 2;
  width: min(670px, 90vw);
  overflow: visible;
}
#loading .ld-roots {
  left: -58px;
  right: -58px;
  bottom: -40px;
  height: 88px;
  z-index: -1;
  opacity: 0.88;
}
#loading .ld-card-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 18px 10px;
}

/* Ingame-Runen-Medaillon mit glühendem Vaelith-Kristallkern */
#loading .ld-crest {
  --ms: 68px;
  margin-bottom: 14px;
}
#loading .ld-core {
  width: 15px;
  height: 15px;
  transform: rotate(45deg);
  background: radial-gradient(circle, #fff9e0, #ff9d42 58%, #2ed3c6 100%);
  box-shadow: 0 0 18px rgba(255, 162, 62, 0.85), 0 0 28px rgba(46, 211, 198, 0.42);
  animation: ldPulse 2.6s ease-in-out infinite;
}
@keyframes ldPulse {
  0%, 100% { transform: rotate(45deg) scale(0.92); opacity: 0.82; }
  50% { transform: rotate(45deg) scale(1.16); opacity: 1; }
}

/* Titel eingerahmt von echten Ingame-Schmiede-Ranken (--tw-flourish) */
#loading .ld-title-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
}
#loading .ld-title-row .fl {
  width: 82px;
  height: 13px;
  flex-shrink: 1;
  background: var(--tw-flourish) center / 100% 100% no-repeat;
  opacity: 0.9;
}
#loading .ld-title-row .fl.l { transform: scaleX(-1); }

#loading .lt {
  font-family: var(--font-display);
  font-size: clamp(24px, 3.6vw, 38px);
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  text-align: center;
  padding-left: 0.22em;
  background: linear-gradient(180deg, #fff6de 0%, #ecc77e 58%, #b67a34 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 20px rgba(255, 146, 52, 0.36)) drop-shadow(0 2px 3px #000);
}
#loading .ld-rule {
  width: min(360px, 60vw);
  height: 1px;
  margin: 12px 0 14px;
  background: linear-gradient(90deg, transparent, rgba(212, 166, 92, 0.8) 35%, #ffe6a8 50%, rgba(212, 166, 92, 0.8) 65%, transparent);
}
#loading .lore {
  max-width: 540px;
  font-family: var(--font-body);
  font-style: italic;
  font-size: 16.5px;
  line-height: 1.54;
  text-align: center;
  color: #efe0c4;
  min-height: 52px;
  text-shadow: 0 1px 3px #000;
  padding: 0 8px;
  transition: opacity 0.55s ease;
}

/* Geschmiedete Ingame-Fortschrittsleiste (ewk-gauge in Bronze-Fassung) */
#loading .ld-bar-wrap {
  width: min(520px, 82vw);
  margin: 20px 0 4px;
}
#loading .ld-bar-frame {
  position: relative;
  padding: 4px 5px;
  border-radius: 99px;
  background: linear-gradient(180deg, #070504, #1a120b);
  box-shadow:
    inset 0 0 0 1px #000,
    inset 0 2px 4px rgba(0, 0, 0, 0.9),
    0 0 0 1.5px rgba(206, 152, 86, 0.8),
    0 0 0 3px #120a05,
    0 4px 12px rgba(0, 0, 0, 0.78);
}
#loading .ld-bar-frame::before,
#loading .ld-bar-frame::after {
  content: "";
  position: absolute;
  top: 50%;
  width: 9px;
  height: 9px;
  margin-top: -4.5px;
  transform: rotate(45deg);
  background: radial-gradient(circle at 35% 35%, #fff2c8, #e8862e 55%, #4a1704);
  box-shadow: 0 0 7px rgba(255, 146, 52, 0.85), 0 0 0 1px #160903;
  z-index: 3;
}
#loading .ld-bar-frame::before { left: -6px; }
#loading .ld-bar-frame::after { right: -6px; }
#loading .ld-bar-frame .ewk-gauge { --gh: 12px; }
#loading .ld-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 9px;
  padding: 0 4px;
}
#loading .label {
  font-family: var(--font-body);
  font-size: 13px;
  color: #cbb694;
  letter-spacing: 0.04em;
  min-height: 18px;
}
#loading .ld-pct {
  font-family: var(--font-display);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #ffe099;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 0 10px rgba(255, 180, 72, 0.45);
}

/* Hinweis-Tafel im selben Leder-Bronze-Stil */
#loading .tip {
  position: absolute;
  bottom: 4.8vh;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  width: min(740px, 88vw);
  text-align: center;
  padding: 10px 22px;
  font-family: var(--font-body);
  font-size: 14.5px;
  color: #e4d6bc;
  text-shadow: 0 1px 3px #000;
}
#loading .tip b {
  font-family: var(--font-display);
  color: #ffd47a;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-size: 11.5px;
  margin-right: 10px;
}
`;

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

const FALLBACK_TIPS_EN = [
  'Hold the left mouse button to move smoothly toward your cursor.',
  'Press Space to perform a dodge roll — granting brief invulnerability.',
  'The folk of Hallstein remember your deeds and trade news by the evening council fire.',
  'Build workshops or homes in the Wendelauen and matching Hallstein residents will move there.',
  'Press K to bind up to 8 unlocked skills onto your action bar.',
  'Hold Alt to highlight loot on the ground and active villager tasks.',
  'Press B to open 3D Build Mode inside Hallstein and unlocked Wendelauen building zones.',
  'Offer townsfolk a small gift during conversation to build trust and deepen relationships.',
];
const FALLBACK_LORE_EN = [
  'Four hundred years ago the Vaelith Weave tore apart. Chroniclers call it the Great Breaking.',
  'Since the Breaking, the twelve resonance nodes have slumbered beneath seals of stone and crystal.',
  'Where the Veil frays, ember dust drifts into the valleys — yet every healed site strengthens the Weave.',
  'Hallstein Castle is the last bright hearth standing on the edge of the Wendelauen.',
  'Beneath the great cathedral in the Wendelauen rests the Sunken Archive under still waters.',
  'Deep below the bedrock, the forgotten halls of Kaelor await an heir of both worlds.',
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
    initKit();
    injectCSS('loading', CSS);

    this.bgCanvas = el('canvas', { class: 'ld-bg-canvas' });
    this.crest = medallion({
      size: 'lg',
      runes: 12,
      seed: 9,
      cls: 'ld-crest',
      content: el('div', { class: 'ld-core' }),
    });
    this.progGauge = gauge({ kind: 'xp', anchor: 'left', label: false });

    this.cardEl = el('div', { class: 'ld-card ewk-sanctuary' },
      roots({
        w: 720, h: 88, from: 'bottom', seed: 37, knots: 4, tone: 'ember', wrapCls: 'ld-roots',
        anchors: [
          { x: 76, y: 80, a: -170, len: 92, w: 8, depth: 2 },
          { x: 92, y: 72, a: -130, len: 56, w: 5.5, depth: 1 },
          { x: 644, y: 80, a: -10, len: 92, w: 8, depth: 2 },
          { x: 628, y: 72, a: -50, len: 56, w: 5.5, depth: 1 },
        ],
      }),
      el('div', { class: 'ewk-sanctuary-inner ld-card-inner' },
        this.crest.el,
        el('div', { class: 'ld-title-row' },
          el('div', { class: 'fl l' }),
          (this.titleEl = el('div', { class: 'lt' })),
          el('div', { class: 'fl' })
        ),
        el('div', { class: 'ld-rule' }),
        (this.loreEl = el('div', { class: 'lore' })),
        el('div', { class: 'ld-bar-wrap' },
          el('div', { class: 'ld-bar-frame' }, this.progGauge.el),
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
      (this.tipEl = el('div', { class: 'tip ewk-sanctuary-box' }))
    );
    document.getElementById('ui').appendChild(this.el);

    this.backdrop = mountArcaneBackdrop(this.bgCanvas, { palette: 'gold', transparent: false });
    this.veins = mountArcaneVeins(this.cardEl, { palette: 'gold', density: 0.48, opacity: 0.68 });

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
    const lang = G.i18n?.getLocale?.() || G.settings?.get?.('language') || 'de';
    const locAreaLore = this.areaId ? G.t?.(`loading.area_lore.${this.areaId}`) : null;
    if (Array.isArray(locAreaLore) && locAreaLore.length && Math.random() < 0.6) return locAreaLore;
    const locLore = G.t?.('loading.fallback_lore');
    if (Array.isArray(locLore) && locLore.length) return locLore;
    const a = this.areaLore && this.areaId && Array.isArray(this.areaLore[this.areaId]) ? this.areaLore[this.areaId] : [];
    const area = a.map((x) => (typeof x === 'string' ? x : x.text || '')).filter(Boolean);
    if (area.length && Math.random() < 0.6) return area;
    return lang === 'en' ? FALLBACK_LORE_EN : this.lore;
  }

  _pick() {
    const pool = this._lorePool();
    this.loreEl.textContent = pool[Math.floor(Math.random() * pool.length)];
    this.tipEl.innerHTML = '';
    const lang = G.i18n?.getLocale?.() || G.settings?.get?.('language') || 'de';
    let tipPool = null;
    const locAreaTips = this.areaId ? G.t?.(`loading.area_tips.${this.areaId}`) : null;
    if (Array.isArray(locAreaTips) && locAreaTips.length && Math.random() < 0.5) tipPool = locAreaTips;
    else {
      const locTips = G.t?.('loading.fallback_tips');
      if (Array.isArray(locTips) && locTips.length) tipPool = locTips;
    }
    if (!tipPool) {
      const at = this.areaTips && this.areaId && Array.isArray(this.areaTips[this.areaId]) ? this.areaTips[this.areaId] : null;
      tipPool = at && at.length && Math.random() < 0.5 ? at : (lang === 'en' ? FALLBACK_TIPS_EN : this.tips);
    }
    const prefix = G.t?.('loading.tip_prefix') || (lang === 'en' ? 'Tip' : 'Hinweis');
    this.tipEl.append(el('b', { text: prefix }), document.createTextNode(tipPool[Math.floor(Math.random() * tipPool.length)]));
  }

  show({ title = '', id = null } = {}) {
    const locTitle = (id && G.t?.(`areas.${id}`)) || title || 'Vaelith · Emberwild';
    this.titleEl.textContent = locTitle;
    this.areaId = id;
    this._pick();
    this.progGauge.set(0, 100);
    this.crest.ring(0);
    if (this.pctEl) this.pctEl.textContent = '0 %';
    this.el.classList.remove('hidden');
    this.el.style.transition = 'none';
    this.el.style.opacity = '1';
    this.visible = true;

    const pal = (id && AREA_PALETTES[id] && Math.random() < 0.55)
      ? AREA_PALETTES[id]
      : LOAD_PALETTES[Math.floor(Math.random() * LOAD_PALETTES.length)];
    this.backdrop?.randomize(pal);
    this.backdrop?.setProgress(0);
    this.backdrop?.start();
    this.veins?.setPalette(pal);
    this.veins?.setIntensity(0.8);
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
    this.progGauge.set(pct, 100);
    this.crest.ring(clamped);
    if (this.pctEl) this.pctEl.textContent = `${pct} %`;
    this.backdrop?.setProgress(clamped);
    this.veins?.setIntensity(0.8 + clamped * 0.85);
    if (clamped > 0.15) this.veins?.pulse(0.4 + clamped * 0.45);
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
