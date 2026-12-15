// Obere Leiste: wächst aus der oberen Bildkante herab – ein hängender Sockel aus Leder und Eisen, gehalten von Wurzeln,
// die mit Glutadern und Runenknoten nach unten ranken. Links die Tageszeit im Medaillon, daneben die sechs Rohstoffe der
// Siedlung. Die Daten liefert src/ui/settlementPanel.js (setResources, updateClock); Tooltips über data-crown-tip.
// Rohstoffzuwachs fliegt als Glutfunken in die Karte (G.uiEffects.play('resourceGain')).
import { G } from '../../core/G.js';
import { el, loadCSS } from '../dom.js';
import { medallion, roots, runeStrip, divider, uiEffects, runeRingSVG } from '../kit/index.js';
import { RES_WOOD_SVG, RES_STONE_SVG, RES_IRON_SVG, RES_ESSENCE_SVG, RES_FOOD_SVG, RES_GOLD_SVG } from '../crownIcons.js';

const RES = [
  { key: 'wood', label: 'common.wood', fb: 'Holz', icon: RES_WOOD_SVG },
  { key: 'stone', label: 'common.stone', fb: 'Stein', icon: RES_STONE_SVG },
  { key: 'iron', label: 'common.iron', fb: 'Eisen', icon: RES_IRON_SVG },
  { key: 'essence', label: 'common.essence_short', fb: 'Essenz', icon: RES_ESSENCE_SVG },
  { key: 'food', label: 'common.food', fb: 'Nahrung', icon: RES_FOOD_SVG },
  { key: 'gold', label: 'common.gold', fb: 'Gold', icon: RES_GOLD_SVG },
];
const nf = (n) => Number(n || 0).toLocaleString(G.i18n?.getLocale?.() === 'en' ? 'en-US' : 'de-DE');

export class TopBar {
  constructor() {
    loadCSS('top-bar', './src/ui/styles/topBar.css?v=3');

    // Tageszeit
    this.clockIconEl = el('span', { class: 'ewk-clock-icon day' });
    this.clockMedal = medallion({ size: 'sm', runes: 8, seed: 12, cls: 'ewk-clock-medal', content: this.clockIconEl });
    this.clockTimeEl = el('span', { class: 'ewk-clock-time', text: '08:00' });
    this.clockDayEl = el('span', { class: 'ewk-clock-day' });
    this.clockPhaseEl = el('span', { class: 'ewk-clock-phase' });
    this.clockSectionEl = el('div', { id: 'crown-clock', class: 'ewk-clock phase-day' },
      this.clockMedal.el,
      el('div', { class: 'ewk-clock-meta' },
        el('div', { class: 'ewk-clock-top' }, this.clockTimeEl, el('i', { text: '·' }), this.clockDayEl),
        this.clockPhaseEl));

    // Rohstoffe: Karten einmal bauen, danach nur Werte schreiben
    this.resGroupEl = el('div', { class: 'ewk-res-group crown-res-group' });
    this.cards = new Map();
    RES.forEach((r, i) => {
      const name = el('span', { class: 'ewk-res-name' });
      const val = el('span', { class: 'ewk-res-val', text: '0' });
      const card = el('div', { class: 'ewk-res crown-res-card', dataset: { resKey: r.key }, style: { '--i': String(i) } },
        el('div', { class: 'ewk-res-icon', html: r.icon }), el('div', { class: 'ewk-res-meta' }, name, val));
      if (i) this.resGroupEl.append(el('i', { class: 'ewk-res-sep' }));
      this.resGroupEl.append(card);
      this.cards.set(r.key, { card, name, val, last: null, def: r });
    });

    this.el = el('div', { id: 'crown-hud-bar', class: 'ewk-topbar interactive' },
      roots({
        w: 1000, h: 120, from: 'top', seed: 17, knots: 6, tone: 'ember', wrapCls: 'ewk-top-roots',
        anchors: [
          // an den Enden direkt aus der Leiste heraus, eng an ihrer Flanke entlang
          { x: 70, y: 4, a: 160, len: 92, w: 13, depth: 2 }, { x: 84, y: 20, a: 124, len: 70, w: 9, depth: 2 },
          { x: 930, y: 4, a: 20, len: 92, w: 13, depth: 2 }, { x: 916, y: 20, a: 56, len: 70, w: 9, depth: 2 },
          { x: 210, y: 42, a: 100, len: 44, w: 6, depth: 1 }, { x: 790, y: 42, a: 80, len: 44, w: 6, depth: 1 },
          { x: 470, y: 44, a: 96, len: 26, w: 5, depth: 1 }, { x: 530, y: 44, a: 84, len: 26, w: 5, depth: 1 },
        ],
      }),
      el('div', { class: 'ewk-top-pendant', html: runeRingSVG({ n: 8, seed: 21, cls: 'ewk-runering' }) }, el('b')),
      el('div', { class: 'ewk-top-skin' }),
      el('i', { class: 'ewk-top-claw l' }), el('i', { class: 'ewk-top-claw r' }),
      this.clockSectionEl,
      divider('ewk-top-div'),
      this.resGroupEl,
      runeStrip(18, 7, 'ewk-top-runes'));
    uiEffects.motes(this.el, 4, 'ember');
    document.body.appendChild(this.el);
    this._labels();
    G.events?.on?.('locale:changed', () => { this._labels(); for (const c of this.cards.values()) c.last = null; });
  }

  _labels() {
    for (const c of this.cards.values()) c.name.textContent = G.t?.(c.def.label) || c.def.fb;
  }

  /** Sichtbarkeit; beim Erscheinen wächst die Leiste herab. */
  setVisible(on) {
    const was = this.el.classList.contains('visible');
    this.el.classList.toggle('visible', !!on);
    if (on && !was) {
      this.el.classList.remove('ewk-grow');
      void this.el.offsetWidth;
      this.el.classList.add('ewk-grow');
      clearTimeout(this._growT);
      this._growT = setTimeout(() => this.el.classList.remove('ewk-grow'), 1600);
    }
  }

  /** Werte setzen (nur geänderte Karten werden angefasst). */
  setResources(r) {
    for (const [key, c] of this.cards) {
      const v = Math.round(r?.[key] || 0);
      if (v === c.last) continue;
      c.last = v;
      const txt = nf(v);
      c.val.textContent = txt;
      c.card.setAttribute('data-crown-tip', G.t?.('arcane_hud.res_tip', { name: c.name.textContent, value: txt }) || `${c.name.textContent}: ${txt}`);
    }
  }

  card(key) { return this.cards.get(key)?.card || null; }

  /** Rohstoffänderung: Zahl fällt unter die Karte; bei Zuwachs fliegen Funken hinein. */
  delta(key, amount) {
    const card = this.card(key);
    if (!card || !amount) return;
    const gain = amount > 0;
    const pill = el('div', { class: `crown-res-delta ewk-res-delta ${gain ? 'gain' : 'loss'}`, text: `${gain ? '+' : '−'}${nf(Math.abs(amount))}` });
    card.appendChild(pill);
    setTimeout(() => pill.remove(), 1500);
    if (gain) uiEffects.play('resourceGain', { el: card, key, amount });
  }

  updateClock({ iconHtml, isNight, hour, timeStr, dayStr, phaseStr, tooltip }) {
    if (timeStr !== undefined) this.clockTimeEl.textContent = timeStr;
    if (dayStr !== undefined) this.clockDayEl.textContent = dayStr;
    if (phaseStr !== undefined) this.clockPhaseEl.textContent = phaseStr;
    if (iconHtml !== undefined && this.clockIconEl._html !== iconHtml) { this.clockIconEl._html = iconHtml; this.clockIconEl.innerHTML = iconHtml; }
    this.clockIconEl.className = `ewk-clock-icon ${isNight ? 'night' : 'day'}`;
    let phase = isNight ? 'night' : 'day';
    if (hour !== undefined) phase = hour >= 5 && hour < 8 ? 'dawn' : hour < 17 && hour >= 8 ? 'day' : hour >= 17 && hour < 21 ? 'dusk' : 'night';
    this.clockSectionEl.className = `ewk-clock phase-${phase}`;
    // Fortschritt des Tages als Ring um das Medaillon
    if (hour !== undefined && timeStr) {
      const m = /:(\d+)/.exec(timeStr);
      this.clockMedal.ring(((hour + (m ? +m[1] / 60 : 0)) % 24) / 24);
    }
    if (tooltip) this.clockSectionEl.setAttribute('data-crown-tip', tooltip);
  }
}
