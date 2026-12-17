// Oberfläche des Baumodus. Vier Flächen mit je einer Aufgabe:
//
//   Kopfzeile     wo man baut, was im Lager liegt, Sitzung (zurück, vor, speichern, verwerfen, beenden)
//   Katalog       links: Abteilungen, Suche, Baupläne mit Bild; je nach Werkzeug auch Bodenbeläge oder der Bestand
//   Bauplanblatt  neben dem Katalog: alles über den Bauplan unter dem Zeiger, mit drehbarer Ansicht
//   Werkzeuge     unten: Bauen / Versetzen / Wege / Abreißen, Baueinstellungen, darüber der Bauplan in der Hand
//
// Welcher Bauplan wo liegt, steht in worldsys/buildCatalog.js; die Bilder kommen aus worldsys/buildPreview.js.
import { G } from '../core/G.js';
import { GROUND_TILE_STYLES, getGroundStyleSwatchDataUrl } from '../worldsys/groundTiles.js';
import { el, loadCSS, clear } from './dom.js';
import { RES_WOOD_SVG, RES_STONE_SVG, RES_IRON_SVG, RES_ESSENCE_SVG, RES_FOOD_SVG, RES_GOLD_SVG } from './crownIcons.js';
import { BLUEPRINT_SVGS, MATERIAL_PALETTES, getBlueprintById } from '../worldsys/buildingBlueprints.js';
import { DEPARTMENTS, RES_NAMES, catalogFor, homeOf, lockOf, priceOf, matches, effectsOf, canTint, standingIn } from '../worldsys/buildCatalog.js';
import { buildPreview, previewURL, PREVIEW_YAW } from '../worldsys/buildPreview.js';
import { buildingWorkshop } from '../workshop/buildingWorkshop.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';
import { UI_ICONS, initGlobalTooltips, hideGlobalTooltip, attachTooltip } from './uiKit.js';
import { setArtVars, injectPanelCSS } from './inventory/panelStyle.js';
import { parchmentURL, deckleURL } from './journal/art.js';

// Trennstellen für lange Namen: die Browser bringen kein deutsches Trennwörterbuch mit, also trennen wir an den Wortfugen.
const SEAM = /(?<=\p{L}{4})(?=(?:arsenal|torium|tuarium|kaserne|kammer|kate|haus|stube|stand|zelt|platz|lager|fäller|schmiede|esse|metz|speicher|schober|brunnen|pfahl|saden|bollwerk|wacht|mauer|stein|schrein|baum|kiefer|strauch|beet|blumen|klee|pilze|feuer|truhe|karren|wagen|fässer|kisten|schale|banner|eiserne|laterne|tränke|zäunte|koppel|stall|hütte|kissen|pferch|weide|gatter|stelle|koben|hain|reservat|werker|meister|bank|wand|portal|depot|mühle|wiese|steg|bruch|stollen|kreuz|station|brücke))/gu;
const softName = (name) => String(name || '').replace(SEAM, '\u00AD');

const RES_SVG = { wood: RES_WOOD_SVG, stone: RES_STONE_SVG, iron: RES_IRON_SVG, essence: RES_ESSENCE_SVG, food: RES_FOOD_SVG, gold: RES_GOLD_SVG };
const RES_KEYS = Object.keys(RES_SVG);
const line = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const SEARCH = line('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>');
const STAR = line('<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>');
const CAMERA = line('<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>');
const SERIES = line('<rect x="3" y="8" width="11" height="12" rx="1"/><path d="M8 4h12v12"/>');
const PIPETTE = line('<path d="M14.5 5.5l4 4M17 3a2.8 2.8 0 014 4l-3 3-4-4zM14 8l-9 9-1 4 4-1 9-9"/>');
const EFFECT_SVG = {
  ...RES_SVG, people: UI_ICONS.users, defense: UI_ICONS.shield, land: UI_ICONS.compass, animals: BLUEPRINT_SVGS.cat_husbandry,
  hero: line('<path d="M5 19L17 7V3h4v4h-4M7 14l3 3M4 17l3 3"/>'), use: line('<path d="M9 11V5a1.6 1.6 0 013.2 0v5l5 1.2a2.6 2.6 0 012 3L18 21H9l-4.2-6a1.6 1.6 0 012.6-1.8z"/>'),
};
const TOOLS = [
  { id: 'build', label: 'Bauen', key: 'ESC', svg: UI_ICONS.hammer, desc: 'Einen Bauplan im Katalog wählen und in die Welt setzen.' },
  { id: 'move', label: 'Versetzen', key: 'V', svg: UI_ICONS.move, desc: 'Stehende Bauwerke kostenlos an einen anderen Platz stellen.' },
  { id: 'path', label: 'Wege', key: 'P', svg: UI_ICONS.path_brush, desc: 'Wege, Plätze und Wiesen mit dem Pinsel auf den Boden malen.' },
  { id: 'demolish', label: 'Abreißen', key: 'X', svg: UI_ICONS.delete, desc: 'Bauwerke abreißen und Bäume, Felsen oder Gerümpel im Baugebiet entfernen.' },
];
const ZONES = { town: 'Burg Hallstein', greyfields: 'Die Wendelauen', province: 'Eroberte Provinz' };
const AREA_NAMES = { town: 'Burg Hallstein', greyfields: 'Wendelauen', province: 'Provinzen' };
const BASE_BRUSHES = [
  { id: 'cobblestone', name: 'Kopfsteinpflaster', col: 'linear-gradient(135deg,#b9ab8c,#7d715a)' },
  { id: 'dirt', name: 'Trampelpfad', col: 'linear-gradient(135deg,#a87a48,#6f4c28)' },
  { id: 'grass', name: 'Wiese', col: 'linear-gradient(135deg,#5aa35c,#2e6a38)' },
  { id: 'auto_mix', name: 'Natürlicher Mix', col: 'linear-gradient(135deg,#b9ab8c 33%,#9e703c 33% 66%,#4a9e58 66%)' },
];
const BRUSH_SIZES = [[1.5, 'Pfad'], [2.5, 'Weg'], [4, 'Platz']];
const TINT_KINDS = { wood: 'Holzbeize', cloth: 'Stofffarbe', stone: 'Steinlasur' };
const STORE = 'ew_build_catalog';
const num = (v) => Number(v || 0).toLocaleString('de-DE');
const svg = (html, cls = 'bm-i') => el('i', { class: cls, html });

export class BuildModeUI {
  constructor() {
    this.root = null;
    this.dept = null;
    this.query = '';
    this.only = { affordable: false, open: false };
    this.cards = new Map();
    this.sheetBp = null;
    this.yaw = PREVIEW_YAW;
    this._visit = new Map();
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { /* ohne Merkliste */ }
    this.favs = new Set(Array.isArray(saved.favs) ? saved.favs : []);
    this.recent = Array.isArray(saved.recent) ? saved.recent : [];
    this.closed = !!saved.closed;
  }

  _store() {
    try { localStorage.setItem(STORE, JSON.stringify({ favs: [...this.favs], recent: this.recent, closed: this.closed })); } catch (e) { /* Merkliste nur für jetzt */ }
  }

  init() {
    loadCSS('emberwild-ui-kit', 'src/ui/styles/emberwildUI.css?v=150');
    loadCSS('build-mode-ui', 'src/ui/styles/buildMode.css?v=208');
    initGlobalTooltips();
    injectPanelCSS();
    G.buildModeUI = this;

    this.topEl = el('header', { class: 'bm-top' });
    this.railEl = el('nav', { class: 'bm-rail' });
    this.headEl = el('div', { class: 'bm-head' });
    this.searchEl = el('input', { type: 'text', class: 'bm-search-in', placeholder: 'Alle Baupläne durchsuchen', spellcheck: false });
    this.searchEl.addEventListener('input', () => { this.query = this.searchEl.value.trim(); this.render(); });
    this.searchEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key !== 'Escape') return;
      if (this.searchEl.value) { this.searchEl.value = ''; this.query = ''; this.render(); } else this.searchEl.blur();
    });
    this.filterEl = el('div', { class: 'bm-filter' });
    this.findEl = el('div', { class: 'bm-find' }, el('label', { class: 'bm-search' }, svg(SEARCH), this.searchEl), this.filterEl);
    this.listEl = el('div', { class: 'bm-list' });
    this.footEl = el('div', { class: 'bm-foot' });
    this.panelEl = el('aside', { class: 'bm-panel' }, this.railEl, el('div', { class: 'bm-main' }, this.headEl, this.findEl, this.listEl, this.footEl));
    this.tabEl = el('button', { class: 'bm-tab', onclick: () => this.fold(false) }, svg(UI_ICONS.catalog), el('span', { text: 'Katalog' }));
    this.sheetEl = el('section', { class: 'bm-sheet hidden' });
    this.handEl = el('div', { class: 'bm-hand hidden' });
    this.dockEl = el('div', { class: 'bm-dock' });
    this.cursorEl = el('div', { class: 'bm-cursor hidden' });
    this.menuEl = el('div', { class: 'bm-menu hidden' });
    this.askEl = el('div', { class: 'bm-ask hidden' });
    this.root = el('div', { class: 'bm-hud hidden', id: 'ew-build-hud', lang: 'de' },
      this.topEl, this.panelEl, this.tabEl, this.sheetEl, el('div', { class: 'bm-bottom' }, this.handEl, this.dockEl), this.cursorEl, this.menuEl, this.askEl);
    (document.getElementById('ui') || document.body).appendChild(this.root);

    // Das Blatt folgt dem Zeiger über die Karten und bleibt stehen, bis er Katalog und Blatt verlassen hat.
    this.listEl.addEventListener('pointerover', (e) => {
      const id = e.target.closest?.('[data-bp]')?.dataset.bp;
      if (id && id !== this.sheetBp?.id) { clearTimeout(this._open); this._open = setTimeout(() => this.showSheet(getBlueprintById(id)), this.sheetBp ? 40 : 140); }
    });
    for (const n of [this.panelEl, this.sheetEl]) {
      n.addEventListener('pointerenter', () => clearTimeout(this._shut));
      n.addEventListener('pointerleave', () => { clearTimeout(this._open); clearTimeout(this._shut); this._shut = setTimeout(() => !this._turning && this.showSheet(null), 260); });
    }
    this.root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    window.addEventListener('mousedown', (e) => { if (!this.menuEl.contains(e.target)) this.hideContextMenu(); });
    window.addEventListener('mousemove', () => { if (G.buildMode?.active) this._cursor(); }, { passive: true });

    const on = (ev, fn = () => this.render()) => G.events?.on(ev, fn);
    for (const ev of ['buildmode:changed', 'buildmode:historyChanged', 'buildmode:structureCompleted', 'buildmode:structureDemolished', 'settlement:changed', 'library:changed', 'blueprint:unlocked']) on(ev);
    on('buildmode:rotated', () => { this._hand(); this._cursor(); });
    on('buildmode:structurePlaced', (d) => { this._remember(d?.blueprint?.id || d?.record?.blueprintId); this.render(); });
  }

  // ------------------------------------------------------------------------------------------------ Zustand

  get area() { return G.world?.id || 'greyfields'; }

  /** Mehrere Meldungen in einem Bild ergeben nur einen Neuaufbau. */
  render() {
    if (!G.buildMode?.active) { this._leave(); return; }
    if (this._queued) return;
    this._queued = true;
    requestAnimationFrame(() => { this._queued = false; this._render(); });
  }

  _leave() {
    if (this.root?.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    this.showSheet(null);
    this.hideContextMenu();
    this.askEl.classList.add('hidden');
    hideGlobalTooltip();
    this._area = null;
    buildPreview.shoot(null).then(() => { if (!G.buildMode?.active) buildPreview.clear(); });
  }

  _render() {
    const bm = G.buildMode;
    if (!bm?.active) { this._leave(); return; }
    if (this.root.classList.contains('hidden')) {
      setArtVars();
      const css = document.documentElement.style;
      if (!css.getPropertyValue('--jr-paper')) { css.setProperty('--jr-paper', `url(${parchmentURL()})`); css.setProperty('--jr-deckle', `url(${deckleURL()})`); }
      this.root.classList.remove('hidden');
    }
    if (this._area !== this.area) {
      this._area = this.area;
      this._listKey = null;
      if (!this._depts().some((d) => d.id === this.dept)) this.dept = this.area === 'town' ? 'citadel' : 'housing';
    }
    this.root.dataset.tool = bm.tool;
    this.root.classList.toggle('folded', this.closed);
    this._top(bm);
    this._rail(bm);
    this._list(bm);
    this._hand();
    this._dock(bm);
    this._cursor();
    if (this.sheetBp && bm.tool !== 'build') this.showSheet(null);
    if (this.sheetBp) this._sheetLive();
  }

  _remember(id) {
    if (!id) return;
    this.recent = [id, ...this.recent.filter((x) => x !== id)].slice(0, 8);
    this._store();
  }

  fold(closed) {
    this.closed = closed;
    this._store();
    if (closed) this.showSheet(null);
    G.audio?.play?.('ui_click');
    this.render();
  }

  // ------------------------------------------------------------------------------------------------ Kopfzeile

  _top(bm) {
    const res = G.settlement?.resources || {};
    const key = JSON.stringify([this.area, res, bm.canUndo(), bm.canRedo(), bm.hasUnsavedChanges]);
    if (key === this._topKey) return;
    this._topKey = key;
    const btn = (label, icon, onclick, { key: k = '', desc = '', off = false, cls = '' } = {}) => attachTooltip(
      el('button', { class: `bm-tbtn ${cls}`, ariaLabel: label, disabled: off, onclick }, svg(icon), el('span', { text: label })), { title: label, shortcut: k, desc });
    clear(this.topEl).append(
      el('div', { class: 'bm-zone' }, el('b', { text: ZONES[this.area] || ZONES.province }), el('span', { text: 'Baumodus' })),
      el('div', { class: 'bm-res' }, RES_KEYS.map((k) => attachTooltip(
        el('span', {}, svg(RES_SVG[k]), el('b', { text: num(res[k]) })), { title: RES_NAMES[k], desc: k === 'gold' ? 'Gold des Helden.' : 'Vorrat im Lager der Siedlung.' }))),
      el('div', { class: 'bm-session' },
        btn('Zurück', UI_ICONS.undo, () => bm.undo(), { key: 'Strg+Z', desc: 'Letzten Schritt zurücknehmen.', off: !bm.canUndo(), cls: 'ico' }),
        btn('Vor', UI_ICONS.redo, () => bm.redo(), { key: 'Strg+Y', desc: 'Zurückgenommenen Schritt wiederholen.', off: !bm.canRedo(), cls: 'ico' }),
        btn('Speichern', UI_ICONS.save, () => bm.saveSession(), { key: 'Strg+S', desc: 'Den jetzigen Stand festhalten. „Verwerfen“ kehrt dann hierher zurück.', cls: bm.hasUnsavedChanges ? 'hot' : '' }),
        btn('Verwerfen', UI_ICONS.ban, () => this.ask('Alles verwerfen?', 'Die Siedlung kehrt zu dem Stand zurück, den sie beim letzten Speichern oder beim Öffnen des Baumodus hatte.', 'Verwerfen', () => bm.revertSession()),
          { desc: 'Alle Änderungen seit dem Öffnen oder letzten Speichern zurücknehmen.', off: !bm.hasUnsavedChanges }),
        btn('Fertig', UI_ICONS.close, () => bm.setActive(false), { key: 'B', desc: 'Baumodus verlassen. Alles Gebaute bleibt stehen.', cls: 'go' })));
  }

  // ------------------------------------------------------------------------------------------------ Abteilungen

  _depts() {
    const showAll = !!G.character?.unlocks?.all;
    const have = new Set(
      catalogFor(this.area)
        .filter((b) => showAll || !lockOf(b))
        .map((b) => homeOf(b).dept),
    );
    return DEPARTMENTS.filter((d) => (d.id === 'workshop' && (showAll || G.unlocks?.isCategoryUnlocked?.('workshop'))) || have.has(d.id));
  }

  _rail(bm) {
    const tool = bm.tool;
    const show = tool === 'build';
    const depts = show ? [{ id: 'quick', label: 'Griffbereit' }, ...this._depts()] : [];
    if (show && this.dept !== 'quick' && !depts.some((d) => d.id === this.dept)) {
      this.dept = depts[1]?.id || 'quick';
    }
    const key = JSON.stringify([show, this.dept, !!this.query, this.area]);
    if (key === this._railKey) return;
    this._railKey = key;
    this.panelEl.classList.toggle('norail', !show);
    clear(this.railEl).append(...depts.map((d) => el('button', {
      class: `bm-dept${!this.query && d.id === this.dept ? ' on' : ''}`,
      onclick: () => { this.dept = d.id; this.query = this.searchEl.value = ''; this.listEl.scrollTop = 0; G.audio?.play?.('ui_click'); this.render(); },
    }, el('i', { html: d.id === 'quick' ? STAR : BLUEPRINT_SVGS[`cat_${d.id}`] }), el('span', { text: d.label }))));
  }

  _heading(title, text) {
    clear(this.headEl).append(
      el('div', { class: 'bm-title' }, el('h2', { text: title }), el('p', { text })),
      attachTooltip(el('button', { class: 'bm-x', onclick: () => this.fold(true) }, svg(line('<path d="M14 6l-6 6 6 6M20 6l-6 6 6 6"/>'))), { title: 'Einklappen', desc: 'Mehr Sicht auf die Siedlung. Der Katalog bleibt als Lasche am Rand.' }));
  }

  // ------------------------------------------------------------------------------------------------ Liste

  _list(bm) {
    const tool = bm.tool;
    this.findEl.classList.toggle('hidden', tool !== 'build');
    if (tool === 'path') this._brushes(bm);
    else if (tool !== 'build') this._standing(bm, tool);
    else this._catalog(bm);
    this._foot(bm);
  }

  _catalog(bm) {
    const showAll = !!G.character?.unlocks?.all;
    const all = catalogFor(this.area).filter((b) => showAll || !lockOf(b));
    const isOpen = new Map(all.map((b) => [b.id, lockOf(b)]));
    const quick = this.dept === 'quick' && !this.query;
    let rows = all.filter((b) => (this.query ? matches(b, this.query) : quick ? this.favs.has(b.id) || this.recent.includes(b.id) : homeOf(b).dept === this.dept));
    const hidden = rows.length;
    if (this.only.open) rows = rows.filter((b) => !isOpen.get(b.id));
    if (this.only.affordable) rows = rows.filter((b) => !isOpen.get(b.id) && G.settlement?.canAfford(bm.costOf(b)));
    const key = JSON.stringify(['build', this.area, this.dept, this.query, this.only, rows.map((b) => [b.id, isOpen.get(b.id), b.name]), quick && [[...this.favs], this.recent]]);
    if (key === this._listKey) { this._live(bm); return; }
    this._listKey = key;

    const d = DEPARTMENTS.find((x) => x.id === this.dept);
    if (this.query) this._heading('Suche', `${rows.length} ${rows.length === 1 ? 'Bauplan' : 'Baupläne'} für „${this.query}“`);
    else if (quick) this._heading('Griffbereit', 'Gemerkte Baupläne und was du zuletzt gebaut hast.');
    else this._heading(d.title, d.text);

    const chip = (id, label, desc) => attachTooltip(el('button', { class: `bm-chip${this.only[id] ? ' on' : ''}`, onclick: () => { this.only[id] = !this.only[id]; G.audio?.play?.('ui_click'); this._listKey = null; this.render(); } }, label), { title: label, desc });
    clear(this.filterEl).append(chip('affordable', 'Bezahlbar', 'Nur zeigen, wofür Vorräte und Gold reichen.'), chip('open', 'Verfügbar', 'Gesperrte Baupläne ausblenden.'));

    this.cards.clear();
    const keepTop = this._scrollOf === this.dept + this.query ? this.listEl.scrollTop : 0;
    this._scrollOf = this.dept + this.query;
    clear(this.listEl);
    if (this.dept === 'workshop' && !this.query) {
      this.listEl.append(el('button', { class: 'bm-studio', onclick: () => buildingWorkshop.openWorkshop() }, svg(BLUEPRINT_SVGS.cat_workshop),
        el('span', {}, el('b', { text: 'Bauwerkstatt öffnen' }), el('em', { text: 'Eigene Häuser, Höfe und Türme Stück für Stück entwerfen.' }))));
    }
    const groups = new Map();
    const put = (name, b) => groups.set(name, [...(groups.get(name) || []), b]);
    if (quick) {
      for (const b of rows) if (this.favs.has(b.id)) put('Gemerkt', b);
      for (const id of this.recent) { const b = rows.find((x) => x.id === id); if (b && !this.favs.has(id)) put('Zuletzt gebaut', b); }
    } else if (this.query) for (const b of rows) put(DEPARTMENTS.find((x) => x.id === homeOf(b).dept)?.title || 'Weiteres', b);
    else for (const b of rows) put(homeOf(b).group, b);

    for (const [name, list] of groups) {
      // Ist die ganze Gruppe aus demselben Grund gesperrt, steht er einmal über ihr statt auf jeder Karte.
      const why = isOpen.get(list[0].id), shared = why && list.every((b) => isOpen.get(b.id) === why);
      this.listEl.append(
        el('h3', { class: 'bm-grp' }, el('span', { text: name }), el('em', { text: String(list.length) })),
        shared ? el('p', { class: 'bm-why' }, svg(BLUEPRINT_SVGS.lock), why) : '',
        el('div', { class: 'bm-grid' }, list.map((b) => this._card(bm, b, isOpen.get(b.id)))));
    }
    if (!rows.length) {
      this.listEl.append(el('p', { class: 'bm-none', text: hidden ? 'Mit den gesetzten Filtern bleibt hier nichts übrig.'
        : this.query ? 'Kein Bauplan passt zu dieser Suche.'
          : quick ? 'Noch nichts gemerkt. Der Stern auf einer Karte legt den Bauplan hier ab.'
            : this.dept === 'workshop' ? 'Noch kein eigener Entwurf.' : 'Hier gibt es in diesem Gebiet nichts zu bauen.' }));
    }
    this.listEl.scrollTop = keepTop;
    this._live(bm);
  }

  _card(bm, bp, lock) {
    const costs = Object.entries(bm.costOf(bp)).filter(([, v]) => v > 0);
    const chips = costs.map(([k, v]) => el('span', { dataset: { res: k, need: v } }, svg(RES_SVG[k]), num(v)));
    const star = attachTooltip(el('button', { class: `bm-star${this.favs.has(bp.id) ? ' on' : ''}`, html: STAR, onclick: (e) => {
      e.stopPropagation();
      if (!this.favs.delete(bp.id)) this.favs.add(bp.id);
      this._store();
      star.classList.toggle('on', this.favs.has(bp.id));
      if (this.dept === 'quick') this.render();
    } }), { title: 'Merken', desc: 'Legt den Bauplan unter „Griffbereit“ ab.' });
    const count = el('em', { class: 'bm-count' });
    const card = el('div', { class: `bm-card${lock ? ' locked' : ''}`, dataset: { bp: bp.id }, onclick: () => this.take(bp) },
      el('div', { class: 'bm-pic' }, this._picture(bp), lock ? svg(BLUEPRINT_SVGS.lock, 'bm-lock') : null, count, star),
      el('b', { text: softName(bp.name) }),
      el('div', { class: 'bm-cost' }, chips.length ? chips : 'kostenlos'));
    this.cards.set(bp.id, { card, chips, count });
    return card;
  }

  /** Fertiges Bild; eigene Entwürfe werden einmal aufgenommen, sobald ihre Karte zu sehen ist. */
  _picture(bp) {
    const url = previewURL(bp);
    if (url) return el('img', { src: url, alt: '', loading: 'lazy', draggable: false });
    const box = el('span', { class: 'bm-shot' });
    const stamp = `${bp.id}|${bp.customDoc?.metadata?.updatedAt || 0}`;
    this._shots ||= new Map();
    const put = (cv) => { if (cv) box.replaceChildren(el('img', { src: cv, alt: '' })); };
    if (this._shots.has(stamp)) put(this._shots.get(stamp));
    else {
      new IntersectionObserver((seen, io) => {
        if (!seen.some((s) => s.isIntersecting)) return;
        io.disconnect();
        buildPreview.shoot(bp, { w: 320, h: 240, wanted: () => box.isConnected }).then((cv) => { if (cv) { this._shots.set(stamp, cv.toDataURL('image/webp', 0.86)); put(this._shots.get(stamp)); } });
      }).observe(box);
    }
    return box;
  }

  /** Was sich ständig ändert: Vorräte, Auswahl, Zahl der stehenden Bauwerke. Die Karten selbst bleiben stehen. */
  _live(bm) {
    const res = G.settlement?.resources || {};
    const standing = new Map(standingIn(bm).map((s) => [s.bp.id, s.records.length]));
    for (const [id, c] of this.cards) {
      let poor = false;
      for (const chip of c.chips) { const lack = (res[chip.dataset.res] || 0) < Number(chip.dataset.need); chip.classList.toggle('lack', lack); poor ||= lack; }
      c.card.classList.toggle('poor', poor);
      c.card.classList.toggle('on', !bm.movingRecord && bm.selectedBlueprintId === id);
      const n = standing.get(id) || 0;
      c.count.textContent = n ? `${n}× gebaut` : '';
    }
  }

  /** Bauplan in die Hand nehmen; noch einmal angeklickt, legt man ihn wieder weg. */
  take(bp) {
    const bm = G.buildMode, lock = lockOf(bp);
    if (lock) { G.audio?.play?.('ui_deny'); G.ui?.toast?.(`${bp.name}: ${lock}`, 3.2); return; }
    bm.selectBlueprint(bm.selectedBlueprintId === bp.id && !bm.movingRecord ? null : bp.id);
  }

  // ------------------------------------------------------------------------------------------------ Bodenbeläge

  _brushes(bm) {
    const key = JSON.stringify(['path', bm.selectedBrushType, bm.pathBrushRadius]);
    if (key === this._listKey) return;
    this._listKey = key;
    const eraser = bm.selectedBrushType === 'ash', top = this._scrollOf === 'path' ? this.listEl.scrollTop : 0;
    this._scrollOf = 'path';
    this._heading('Wege & Böden', 'Mit gedrückter linker Maustaste auf den Boden malen.');
    const tile = (id, name, style, sub) => attachTooltip(el('button', { class: `bm-tile${bm.selectedBrushType === id ? ' on' : ''}`, onclick: () => bm.setPathBrush(id, bm.pathBrushRadius) }, el('i', { style }), el('span', { text: name })), { title: name, desc: sub });
    clear(this.listEl).append(
      el('h3', { class: 'bm-grp' }, el('span', { text: 'Pinsel' })),
      el('div', { class: 'bm-sizes' },
        BRUSH_SIZES.map(([r, name]) => el('button', { class: `bm-size${bm.pathBrushRadius === r ? ' on' : ''}`, onclick: () => bm.setPathBrush(bm.selectedBrushType, r) }, el('i', { style: `--d:${8 + r * 5}px` }), el('span', { text: name }), el('em', { text: `${num(r)} m` }))),
        attachTooltip(el('button', { class: `bm-size erase${eraser ? ' on' : ''}`, onclick: () => bm.setPathBrush(eraser ? 'royal_cobble' : 'ash', bm.pathBrushRadius) }, svg(line('<path d="M4 16l9-10 7 6-7 8H8zM9 11l7 6M4 20h16"/>')), el('span', { text: 'Radierer' })), { title: 'Radierer', desc: 'Nimmt gemalte Wege wieder weg, bis der gewachsene Boden hervortritt.' })),
      el('h3', { class: 'bm-grp' }, el('span', { text: 'Gelegte Beläge' })),
      el('div', { class: 'bm-tiles' }, Object.values(GROUND_TILE_STYLES).map((s) => tile(s.id, s.name, `background-image:url('${getGroundStyleSwatchDataUrl(s.id)}')`, s.sub))),
      el('h3', { class: 'bm-grp' }, el('span', { text: 'Einfacher Boden' })),
      el('div', { class: 'bm-tiles' }, BASE_BRUSHES.map((b) => tile(b.id, b.name, `background:${b.col}`, ''))));
    this.listEl.scrollTop = top;
  }

  // ------------------------------------------------------------------------------------------------ Bestand

  /** Was in diesem Gebiet steht, zum Anspringen, Versetzen und Abreißen. */
  _standing(bm, tool) {
    const all = standingIn(bm);
    const key = JSON.stringify([tool, this.area, all.map((s) => [s.bp.id, s.records.map((r) => [r.uid, r.state])]), [...this._visit]]);
    if (key === this._listKey) return;
    this._listKey = key;
    const tear = tool === 'demolish', top = this._scrollOf === 'stand' ? this.listEl.scrollTop : 0;
    this._scrollOf = 'stand';
    this._heading(tear ? 'Abreißen' : 'Versetzen', tear ? 'In der Welt anklicken: eigene Bauwerke (drei Viertel der Kosten kommen zurück) und alles andere im Baugebiet.' : 'In der Welt anklicken, dann den neuen Platz. Das geht mit Bauwerken und allem anderen im Baugebiet.');
    clear(this.listEl);
    let last = '';
    for (const { bp, records } of all) {
      const group = homeOf(bp).group;
      if (group !== last) { this.listEl.append(el('h3', { class: 'bm-grp' }, el('span', { text: group }))); last = group; }
      const at = Math.min(this._visit.get(bp.id) ?? -1, records.length - 1);
      const rec = records[Math.max(0, at)];
      const back = Object.entries(bm.costOf(bp)).map(([k, v]) => [k, Math.floor(v * 0.75)]).filter(([, v]) => v > 0);
      const work = records.filter((r) => r.state === 'constructing').length;
      this.listEl.append(el('div', { class: `bm-row${at >= 0 ? ' on' : ''}`, onclick: () => {
        const n = (at + 1) % records.length;
        this._visit.clear(); this._visit.set(bp.id, n);
        bm.buildCamTarget.set(records[n].x, 0, records[n].z);
        G.audio?.play?.('ui_click');
        this.render();
      } },
      el('div', { class: 'bm-pic' }, this._picture(bp)),
      el('div', { class: 'bm-rowtx' }, el('b', { text: softName(bp.name) }),
        el('span', { text: [records.length > 1 ? (at >= 0 ? `${at + 1} von ${records.length}` : `${records.length} Stück`) : '', work ? `${work} im Bau` : ''].filter(Boolean).join(' · ') || (at >= 0 ? 'In der Bildmitte' : 'Anklicken zum Hinsehen') }),
        tear ? el('div', { class: 'bm-cost' }, back.map(([k, v]) => el('span', {}, svg(RES_SVG[k]), `+${num(v)}`))) : null),
      at >= 0 ? el('button', { class: `ip-btn${tear ? ' bm-danger' : ''}`, text: tear ? 'Abreißen' : 'Versetzen', onclick: (e) => {
        e.stopPropagation();
        this._visit.clear();
        if (tear) bm.demolishStructure(rec.uid); else bm.startMovingStructure(rec.uid);
      } }) : null));
    }
    if (!all.length) this.listEl.append(el('p', { class: 'bm-none', text: 'In diesem Gebiet steht noch kein eigenes Bauwerk.' }));
    this.listEl.scrollTop = top;
  }

  _foot(bm) {
    const s = bm.getCustomBuildingsSummary();
    clear(this.footEl).append(...[
      ['Bauwerke', `${num(s.builtCount)}${s.constructingCount ? ` (+${num(s.constructingCount)})` : ''}`], ['Bewohner', `+${num(s.population)}`], ['Wehrkraft', `+${num(s.defense)}`],
    ].map(([k, v]) => el('span', {}, `${k} `, el('b', { text: v }))));
  }

  // ------------------------------------------------------------------------------------------------ Bauplanblatt

  showSheet(bp) {
    if (this.closed) bp = null;
    this.sheetBp = bp || null;
    this.sheetEl.classList.toggle('hidden', !bp);
    if (!bp) { this._turning = false; return; }
    const bm = G.buildMode, lock = lockOf(bp), h = homeOf(bp);
    this.yaw = PREVIEW_YAW;
    const url = previewURL(bp);
    this.viewEl = el('div', { class: 'bm-view' }, url ? el('img', { src: url, alt: '', draggable: false }) : null, el('span', { text: 'Ziehen zum Drehen' }));
    this._bindTurn(this.viewEl, bp);
    if (!url) this._turn(bp);
    this.costEl = el('ul', { class: 'bm-need' });
    const price = priceOf(bp);
    this.takeEl = lock ? null : el('button', { class: 'bm-take', onclick: () => this.take(bp) });
    const eff = effectsOf(bp);
    const fact = (k, v) => [el('dt', { text: k }), el('dd', { text: v })];
    const steps = bp.category === 'decor' ? 'Steht sofort' : `${bp.workSteps || 3} Hammerschläge`;
    clear(this.sheetEl).append(el('div', { class: 'bm-page' },
      this.viewEl,
      el('div', { class: 'bm-kick', text: bp.isCustomBlueprint ? h.group : `${DEPARTMENTS.find((d) => d.id === h.dept)?.title || ''} · ${h.group}` }),
      el('h2', { text: softName(bp.name) }),
      bp.subtitle ? el('p', { class: 'bm-sub', text: bp.subtitle }) : null,
      lock ? el('p', { class: 'bm-seal' }, svg(BLUEPRINT_SVGS.lock), lock) : null,
      el('p', { text: bp.desc }),
      ...(bp.stats?.production && G.character?.unlocks?.campaign ? [el('p', { text: G.i18n?.getLocale?.() === 'en'
        ? 'Production per completed copy of this plan across all regions · 100%, 50%, 25%, then 0%.'
        : 'Ertrag je fertigem Bau dieses Plans in allen Gebieten zusammen · 100 %, 50 %, 25 %, danach 0 %.' })] : []),
      eff.length ? el('h3', { text: 'Wirkung' }) : null,
      eff.length ? el('ul', { class: 'bm-eff' }, eff.map((e) => el('li', {}, svg(EFFECT_SVG[e.kind] || EFFECT_SVG.use), e.text))) : null,
      el('h3', { text: 'Kosten' }), this.costEl,
      el('dl', {}, fact('Grundfläche', `Ø ${num(Math.round(bp.footprint.radius * 20) / 10)} m`), fact('Errichtung', steps),
        bp.allowedAreas ? fact('Standort', bp.allowedAreas.map((a) => AREA_NAMES[a]).filter((n, i, l) => n && l.indexOf(n) === i).join(', ')) : null),
      price ? el('button', { class: 'bm-take', text: `Bauplan kaufen · ${num(price)} Gold`, onclick: () => { if (G.buildMode.buyBlueprint(bp)) this.showSheet(bp); } }) : this.takeEl,
      bp.isCustomBlueprint ? el('div', { class: 'bm-own' },
        el('button', { text: 'In der Werkstatt öffnen', onclick: () => buildingWorkshop.openWorkshop(bp.customDoc) }),
        el('button', { text: 'Code kopieren', onclick: () => this._share(bp.customDoc) })) : null));
    this._sheetLive();
    if (bm) this.sheetEl.firstChild.scrollTop = 0;
  }

  _sheetLive() {
    const bm = G.buildMode, bp = this.sheetBp, res = G.settlement?.resources || {};
    const cost = Object.entries(bm.costOf(bp)).filter(([, v]) => v > 0);
    clear(this.costEl).append(...(cost.length ? cost.map(([k, v]) => {
      const lack = v - (res[k] || 0);
      return el('li', { class: lack > 0 ? 'lack' : '' }, svg(RES_SVG[k]), el('span', { text: RES_NAMES[k] }), el('b', { text: num(v) }), el('em', { text: lack > 0 ? `es fehlen ${num(lack)}` : `von ${num(res[k])}` }));
    }) : [el('li', { text: 'kostenlos' })]));
    if (this.takeEl) this.takeEl.textContent = bm.selectedBlueprintId === bp.id && !bm.movingRecord ? 'Weglegen' : 'In die Hand nehmen';
  }

  _bindTurn(view, bp) {
    view.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      view.setPointerCapture(e.pointerId);
      let x = e.clientX;
      this._turning = true;
      const move = (m) => { this.yaw += (m.clientX - x) * 0.011; x = m.clientX; this._turn(bp); };
      const up = (u) => {
        view.removeEventListener('pointermove', move);
        this._turning = false;
        const r = this.sheetEl.getBoundingClientRect();
        if (u.clientX > r.right || u.clientX < r.left || u.clientY < r.top || u.clientY > r.bottom) this._shut = setTimeout(() => this.showSheet(null), 260);
      };
      view.addEventListener('pointermove', move);
      view.addEventListener('lostpointercapture', up, { once: true });
    });
  }

  /** Frische Aufnahme aus dem jetzigen Winkel. Ist die nächste schon bestellt, entfällt die ältere. */
  _turn(bp) {
    const view = this.viewEl, n = this._shotNo = (this._shotNo || 0) + 1;
    const tint = G.buildMode?.selectedBlueprintId === bp.id ? G.buildMode.selectedTint : null;
    buildPreview.shoot(bp, { yaw: this.yaw, tint, wanted: () => n === this._shotNo && view.isConnected }).then((cv) => {
      if (!cv || !view.isConnected) return;
      view.querySelector('img, canvas')?.remove();
      view.prepend(cv);
    });
  }

  _share(doc) {
    const code = buildingLibrary.getShareCode(doc.id);
    if (!code || !navigator.clipboard) return;
    navigator.clipboard.writeText(code).then(() => G.ui?.toast?.('Code in die Zwischenablage kopiert.', 2.4), () => G.ui?.toast?.('Der Code ließ sich nicht kopieren.', 2.4));
  }

  // ------------------------------------------------------------------------------------------------ Bauplan in der Hand

  _held() {
    const bm = G.buildMode;
    if (bm.movingRecord) return { bp: bm._getMovingBlueprint?.() || getBlueprintById(bm.movingRecord.blueprintId), moving: true };
    const bp = bm.tool === 'build' ? bm.getSelectedBlueprint() : null;
    return bp ? { bp, moving: false } : null;
  }

  _hand() {
    const bm = G.buildMode, held = bm?.active ? this._held() : null;
    this.handEl.classList.toggle('hidden', !held?.bp);
    if (!held?.bp) { this._handKey = null; return; }
    const { bp, moving } = held;
    const deg = ((Math.round((bm.targetRotation * 180) / Math.PI) % 360) + 360) % 360;
    const known = !!getBlueprintById(bp.id);
    const key = JSON.stringify([bp.id, moving, bm.selectedTint]);
    if (key !== this._handKey) {
      this._handKey = key;
      const btn = (icon, title, k, onclick) => attachTooltip(el('button', { class: 'bm-rot', onclick }, svg(icon)), { title, shortcut: k });
      this.degEl = el('b');
      const pic = el('div', { class: 'bm-pic' }, known ? this._picture(bp) : null);
      const kinds = bp.tints?.length ? bp.tints : Object.keys(TINT_KINDS);
      const dot = (id, p) => attachTooltip(el('button', { class: `bm-dot${(bm.selectedTint || null) === id ? ' on' : ''}${id ? '' : ' raw'}`, style: p ? `--c:${p.hex}` : '', onclick: () => bm.setTint(id) }), { title: p?.name || 'Natürlich', badge: p ? TINT_KINDS[p.category] : '', desc: p?.desc || 'Ohne Farbe, wie gebaut.' });
      clear(this.handEl).append(pic,
        el('div', { class: 'bm-handtx' }, el('span', { text: moving ? 'Wird versetzt' : 'In der Hand' }), el('b', { text: bp.name })),
        el('div', { class: 'bm-turn' }, btn(UI_ICONS.rotate_left, 'Nach links drehen', 'Q', () => bm.rotate(-1)), this.degEl, btn(UI_ICONS.rotate_right, 'Nach rechts drehen', 'R', () => bm.rotate(1))),
        known && !moving && canTint(bp) ? el('div', { class: 'bm-dots' }, dot(null), Object.values(MATERIAL_PALETTES).filter((p) => kinds.includes(p.category)).map((p) => dot(p.id, p))) : '',
        attachTooltip(el('button', { class: 'bm-drop', onclick: () => (moving ? bm.cancelMovingStructure() : bm.selectBlueprint(null)) }, svg(UI_ICONS.close)), { title: moving ? 'Zurückstellen' : 'Weglegen', shortcut: 'ESC', desc: moving ? 'Das Bauwerk kehrt an seinen alten Platz zurück.' : '' }));
      if (known && bm.selectedTint && !moving) {
        const tint = bm.selectedTint;
        buildPreview.shoot(bp, { w: 160, h: 120, tint, wanted: () => pic.isConnected }).then((cv) => { if (cv && pic.isConnected) pic.replaceChildren(cv); });
      }
    }
    this.degEl.textContent = `${deg}°`;
  }

  // ------------------------------------------------------------------------------------------------ Werkzeuge

  _dock(bm) {
    const key = JSON.stringify([bm.tool, bm.gridSnap, bm.instantBuild, bm.repeatPlacement]);
    if (key === this._dockKey) return;
    this._dockKey = key;
    const sw = (on, icon, label, k, desc, onclick) => attachTooltip(el('button', { class: `bm-sw${on ? ' on' : ''}`, onclick }, svg(icon), el('span', { text: label }), el('kbd', { text: k })), { title: `${label}: ${on ? 'an' : 'aus'}`, shortcut: k, desc });
    clear(this.dockEl).append(
      el('div', { class: 'bm-tools' }, TOOLS.map((t) => attachTooltip(
        el('button', { class: `bm-tool ${t.id}${bm.tool === t.id ? ' on' : ''}`, onclick: () => { this._visit.clear(); bm.setTool(t.id); if (this.closed && t.id === 'path') this.fold(false); } }, svg(t.svg), el('span', { text: t.label }), t.key !== 'ESC' ? el('kbd', { text: t.key }) : null),
        { title: t.label, shortcut: t.key, desc: t.desc }))),
      el('div', { class: 'bm-sws' },
        sw(bm.gridSnap, UI_ICONS.grid, 'Raster', 'G', 'An einem Raster von einem Meter ausrichten.', () => bm.toggleGridSnap()),
        sw(bm.repeatPlacement, SERIES, 'Serie', 'N', 'Den Bauplan nach dem Setzen in der Hand behalten, etwa für Mauern und Alleen.', () => bm.toggleRepeat()),
        sw(bm.instantBuild, UI_ICONS.cube, 'Sofort', 'T', 'Bauwerke stehen sofort, statt als Gerüst auf den Bauhammer zu warten.', () => bm.toggleInstantBuild()),
        attachTooltip(el('button', { class: 'bm-sw', onclick: () => bm.centerCameraOnHamlet() }, svg(CAMERA), el('span', { text: 'Mitte' }), el('kbd', { text: 'C' })), { title: 'Zur Ortsmitte', shortcut: 'C', desc: 'Blick zurück auf das Herz der Siedlung.' })));
  }

  // ------------------------------------------------------------------------------------------------ Am Zeiger

  _cursor() {
    const bm = G.buildMode, m = G.input?.mouse;
    let t = null;
    if (bm?.active && m && !m.overUI && m.inside) {
      const held = this._held(), val = bm.lastValidation || { valid: true, reason: '' };
      const name = (hit) => hit?.blueprint?.name || 'Bauwerk';
      const fixed = bm.lockedHover;
      if (held?.bp) t = [held.bp.name, val.valid ? (held.moving ? 'Klick: hier absetzen' : 'Klick: hier bauen') : val.reason, val.valid];
      else if (fixed && bm.tool !== 'path') t = [name(fixed), fixed.locked || 'Lässt sich nur versetzen', false];
      else if (bm.tool === 'move') t = bm.hoveredMoveRecord ? [name(bm.hoveredMoveRecord), 'Klick: aufnehmen', true] : null;
      else if (bm.tool === 'demolish') t = bm.hoveredDemolishRecord ? [name(bm.hoveredDemolishRecord), bm.hoveredDemolishRecord.isFieldProp ? 'Klick: entfernen' : 'Klick: abreißen', false] : null;
      else if (bm.tool === 'build' && bm.hoveredMoveRecord) t = [name(bm.hoveredMoveRecord), bm.hoveredMoveRecord.record?.state === 'constructing' ? 'Klick: hämmern' : 'Klick: versetzen · Rechtsklick: mehr', true];
    }
    this.cursorEl.classList.toggle('hidden', !t);
    if (!t) return;
    const key = t.join('|');
    if (key !== this._curKey) { this._curKey = key; clear(this.cursorEl).append(el('b', { text: t[0] }), el('span', { text: t[1] })); this.cursorEl.classList.toggle('bad', !t[2]); }
    this.cursorEl.style.transform = `translate(${Math.min(m.x + 20, innerWidth - 230)}px, ${Math.min(m.y + 18, innerHeight - 60)}px)`;
  }

  showContextMenu(x, y, hit = null) {
    const bm = G.buildMode;
    if (!bm?.active) return;
    if (hit?.locked) hit = null;
    const rec = hit?.record, bp = hit?.blueprint, prop = !!hit?.isFieldProp;
    const own = rec && !rec.isTownStructure && !rec.isCorePlot && !!bm.getStructuresState().find((s) => s.uid === rec.uid);
    const item = (icon, label, k, fn, cls = '') => el('button', { class: cls, onclick: () => { this.hideContextMenu(); fn(); } }, svg(icon), el('span', { text: label }), k ? el('kbd', { text: k }) : null);
    const rows = rec ? [
      item(UI_ICONS.move, 'Versetzen', '', () => bm.startMovingStructure(hit)),
      item(UI_ICONS.rotate_right, 'Um 45° drehen', '', () => bm.rotateStructure(hit, (rec.rot || 0) + Math.PI / 4)),
      own ? item(PIPETTE, 'Noch einmal bauen', '', () => bm.pipetteStructure(hit)) : null,
      item(CAMERA, 'In die Bildmitte holen', '', () => bm.buildCamTarget.set(rec.x, 0, rec.z)),
      own ? item(UI_ICONS.delete, 'Abreißen', '', () => bm.demolishStructure(rec.uid), 'danger') : null,
      prop && hit.removable ? item(UI_ICONS.delete, 'Entfernen', '', () => bm.demolishStructure(rec.uid), 'danger') : null,
    ] : [
      ...TOOLS.filter((t) => t.id !== 'build').map((t) => item(t.svg, t.label, t.key, () => bm.setTool(t.id))),
      item(CAMERA, 'Zur Ortsmitte', 'C', () => bm.centerCameraOnHamlet()),
      bm.canUndo() ? item(UI_ICONS.undo, 'Letzten Schritt zurück', 'Strg+Z', () => bm.undo()) : null,
      item(UI_ICONS.close, 'Baumodus verlassen', 'B', () => bm.setActive(false)),
    ];
    const home = own && bp ? homeOf(bp).group : prop ? (hit.removable ? 'Stand schon hier' : 'Lässt sich nur versetzen') : rec ? 'Gehört zum Ort, kann nicht abgerissen werden' : 'Werkzeuge';
    clear(this.menuEl).append(el('header', {}, el('b', { text: rec ? bp?.name || 'Bauwerk' : 'Baumodus' }), el('span', { text: home })), ...rows.filter(Boolean));
    this.menuEl.classList.remove('hidden');
    const r = this.menuEl.getBoundingClientRect();
    this.menuEl.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
    this.menuEl.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
    G.audio?.play?.('ui_open', { vol: 0.6 });
  }

  hideContextMenu() { this.menuEl?.classList.add('hidden'); }

  ask(title, text, yes, fn) {
    const shut = () => this.askEl.classList.add('hidden');
    clear(this.askEl).append(el('div', { class: 'bm-box' }, el('h3', { text: title }), el('p', { text }),
      el('div', {}, el('button', { class: 'ip-btn', text: 'Weiterbauen', onclick: shut }), el('button', { class: 'ip-btn bm-danger', text: yes, onclick: () => { shut(); fn(); } }))));
    this.askEl.classList.remove('hidden');
  }
}
