// Bauteilkatalog (links) und Schnellleiste (unten) der Werkstatt.
// Ein Klick nimmt ein Bauteil in die Hand, Ziehen setzt es direkt auf den Plan oder auf einen Platz der Leiste.
import { el } from '../ui/dom.js';
import { hideGlobalTooltip } from '../ui/uiKit.js';
import { PART_REGISTRY } from '../worldsys/buildingBlueprints.js';
import { buildingWorkshop as ws } from './buildingWorkshop.js';
import { soft, CATEGORIES, departmentOf, partOf, thumb, ico, tip, btn, RES_NAMES } from './studioKit.js';

const STORE = 'ew_studio_recent';
/** Gruppen innerhalb einer Abteilung, in dieser Reihenfolge. */
const GROUPS = {
  wall: [['Geschlossen', /^wall_(straight|grid)/], ['Mit Fensteröffnung', /^wall_win/], ['Mit Durchgang', /^wall_(door|arch)/], ['Halbhoch', /^halfwall/], ['Ecken', /^corner/]],
  opening: [['Türen', /door_|_door/], ['Rahmen', /doorframe/], ['Fenster', /_win/], ['Läden', /shutters/]],
  roof: [['Ziegeldächer', /roof_round|modular/], ['Holzdächer', /roof_wood/], ['Giebel und Traufen', /roof_front|overhang|support/], ['Aufbauten', /dormer|tower|chimney|win_roof/]],
  stairs: [['Treppen', /stairs/], ['Balkone und Stützen', /balcony|support/]],
};
const STYLES = { wall: [['fachwerk', 'Fachwerk'], ['stein_putz', 'Steinsockel'], ['bruchstein', 'Bruchstein']] };
const SYN = { tür: 'door', fenster: 'win', dach: 'roof', wand: 'wall', boden: 'floor', treppe: 'stairs', zaun: 'fence', baum: 'tree', licht: 'lantern lighting' };

export class StudioCatalog {
  constructor(ui) {
    this.ui = ui;
    this.dept = 'wall';
    this.query = '';
    this.style = null;
    this.open = true;
    try { this.recent = JSON.parse(localStorage.getItem(STORE) || '[]').filter((id) => partOf(id)); } catch (e) { this.recent = []; }
    this.rail = el('nav', { class: 'bm-rail ws-rail' });
    this.title = el('div', { class: 'bm-title' });
    this.search = el('input', { type: 'text', class: 'bm-search-in', placeholder: 'Bauteil suchen', spellcheck: false });
    this.search.addEventListener('input', () => { this.query = this.search.value.trim().toLowerCase(); this.renderList(); });
    this.search.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { if (this.search.value) { this.search.value = ''; this.query = ''; this.renderList(); } else this.search.blur(); }
    });
    this.filter = el('div', { class: 'bm-filter' });
    this.list = el('div', { class: 'bm-list' });
    this.list.addEventListener('pointerdown', (e) => this._grab(e));
    this.root = el('aside', { class: 'bm-panel ws-catalog' }, this.rail, el('div', { class: 'bm-main' },
      el('div', { class: 'bm-head' }, this.title, tip(el('button', { type: 'button', class: 'bm-x', onclick: () => this.fold(true) }, ico('close')), 'Katalog zuklappen', '', 'B')),
      el('label', { class: 'bm-search' }, ico('search'), this.search), this.filter, this.list));
    this.tab = el('button', { type: 'button', class: 'bm-tab ws-tab', onclick: () => this.fold(false) }, ico('catalog'), el('span', { text: 'Bauteile' }));
    this.dock = el('div', { class: 'bm-dock ws-dock' });
    this.hand = el('div', { class: 'bm-hand hidden' });
    this.bottom = el('div', { class: 'bm-bottom ws-bottom' }, this.hand, this.dock);
    this.dock.addEventListener('pointerdown', (e) => this._grab(e));
  }

  fold(shut) {
    this.open = !shut;
    this.ui.layout();
  }

  render() {
    this.rail.replaceChildren(...CATEGORIES.map((c) => el('button', { type: 'button', class: `bm-dept ${c.id === this.dept && !this.query ? 'on' : ''}`, onclick: () => { this.dept = c.id; this.style = null; this.query = ''; this.search.value = ''; this.render(); this.list.scrollTop = 0; } },
      el('i', { html: ico(c.icon).innerHTML }), el('span', { text: c.name }))));
    this.renderList();
  }

  _parts() {
    if (this.query) {
      const q = this.query, alt = Object.entries(SYN).filter(([k]) => k.startsWith(q) || q.startsWith(k)).flatMap(([, v]) => v.split(' '));
      return PART_REGISTRY.filter((p) => p.name.toLowerCase().includes(q) || alt.some((a) => p.id.includes(a) || p.category === a));
    }
    return PART_REGISTRY.filter((p) => (this.dept === 'all' || departmentOf(p) === this.dept) && (!this.style || p.style === this.style));
  }

  renderList() {
    const cat = CATEGORIES.find((c) => c.id === this.dept), list = this._parts();
    this.title.replaceChildren(el('h2', { text: this.query ? 'Suche' : cat.id === 'all' ? 'Alle Bauteile' : cat.name }), el('p', { text: this.query ? `${list.length} Treffer für „${this.query}“` : cat.desc || `${list.length} Bauteile` }));
    const styles = !this.query && STYLES[this.dept];
    this.filter.replaceChildren(...(styles ? [[null, 'Alle'], ...styles].map(([id, name]) => el('button', { type: 'button', class: `bm-chip ${this.style === id ? 'on' : ''}`, text: name, onclick: () => { this.style = id; this.renderList(); } })) : []));
    const groups = [];
    if (this.query) groups.push([null, list]);
    else if (this.dept === 'all') {
      if (this.recent.length) groups.push(['Zuletzt gesetzt', this.recent.map(partOf)]);
      for (const c of CATEGORIES.slice(1)) groups.push([c.name, list.filter((p) => departmentOf(p) === c.id)]);
    } else {
      const left = new Set(list);
      for (const [name, re] of GROUPS[this.dept] || []) {
        const hit = [...left].filter((p) => re.test(this.dept === 'wall' ? p.family || '' : p.id));
        hit.forEach((p) => left.delete(p));
        groups.push([name, hit]);
      }
      if (left.size) groups.push([groups.length ? 'Weitere' : null, [...left]]);
    }
    const full = groups.filter(([, l]) => l.length);
    this.list.replaceChildren(...(full.length ? full.flatMap(([name, l]) => [
      name ? el('div', { class: 'bm-grp' }, name, el('em', { text: String(l.length) })) : el('div', { style: 'height:8px' }),
      el('div', { class: 'bm-grid' }, ...l.map((p) => this._card(p))),
    ]) : [el('p', { class: 'bm-none', text: 'Kein Bauteil trägt diesen Namen.' })]));
  }

  _card(p) {
    const cost = Object.entries(p.cost || {}).map(([k, v]) => `${v} ${RES_NAMES[k] || k}`).join(', ');
    const c = el('div', { class: `bm-card ${ws.placementAssetId === p.id ? 'on' : ''}`, dataset: { id: p.id }, tabIndex: 0, attrs: { role: 'button' } }, thumb(p), el('b', { text: soft(p.name) }));
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.stopPropagation(); this.take(p.id); } });
    return tip(c, p.name, `${cost ? `Kosten: ${cost}. ` : ''}Klicken zum Setzen, auf die Leiste ziehen zum Merken.`);
  }

  take(id) {
    if (ws.placementAssetId === id) ws.endPlacementMode(); else ws.startPlacementMode(id);
  }

  /** Antippen oder Ziehen von Karten und Leistenplätzen. */
  _grab(e) {
    const src = e.target.closest('[data-id]');
    if (!src || e.button !== 0) return;
    const id = src.dataset.id, slot = src.dataset.slot !== undefined ? Number(src.dataset.slot) : null;
    const x0 = e.clientX, y0 = e.clientY;
    let drag = null;
    const target = (ev) => document.elementFromPoint(ev.clientX, ev.clientY);
    const move = (ev) => {
      if (!drag) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return;
        hideGlobalTooltip();
        drag = thumb(partOf(id), 'bm-pic ws-drag');
        this.ui.root.append(drag);
        ws.startDragPreview(id);
      }
      const t = target(ev), onPlan = t === ws.canvas;
      drag.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px)`;
      drag.classList.toggle('hidden', onPlan);
      this.dock.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'));
      t?.closest?.('.ws-slot')?.classList.add('drop');
      if (onPlan) ws.updateDragPreview(ev.clientX, ev.clientY, ev.ctrlKey); else if (ws.placementGhost) ws.placementGhost.visible = false;
    };
    const stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); drag?.remove(); };
    const cancel = () => { stop(); ws.endDragPreview(); };
    const up = (ev) => {
      stop();
      if (!drag) { if (src.isConnected) this.take(id); return; }
      const t = target(ev), to = t?.closest?.('.ws-slot');
      if (t === ws.canvas) { ws.dropPartAt(ev.clientX, ev.clientY, id, ev.ctrlKey); return; }
      ws.endDragPreview();
      if (to) {
        const bar = ws.actionbars[ws.activeBarIndex ? 'bar2' : 'bar1'], n = Number(to.dataset.slot), old = bar[n];
        if (slot !== null) ws.setActionbarSlot(ws.activeBarIndex, slot, old);
        ws.setActionbarSlot(ws.activeBarIndex, n, id);
      } else if (slot !== null) ws.clearActionbarSlot(ws.activeBarIndex, slot);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  }

  remember(id) {
    this.recent = [id, ...this.recent.filter((x) => x !== id)].slice(0, 6);
    try { localStorage.setItem(STORE, JSON.stringify(this.recent)); } catch (e) { /* nur für jetzt */ }
  }

  renderDock() {
    const bar = ws.actionbars[ws.activeBarIndex ? 'bar2' : 'bar1'];
    this.dock.replaceChildren(
      tip(el('button', { type: 'button', class: 'ws-deck', onclick: () => ws.toggleActionbar() }, el('b', { text: ws.activeBarIndex ? 'II' : 'I' }), el('kbd', { text: 'Alt' })), 'Leiste wechseln', 'Zwei Leisten mit je zehn Plätzen.', 'Alt'),
      ...bar.slice(0, 10).map((id, i) => {
        const p = partOf(id);
        const s = el('button', { type: 'button', class: `ws-slot ${p ? '' : 'free'} ${p && ws.placementAssetId === id ? 'on' : ''}`, dataset: { slot: i, ...(p ? { id } : {}) } }, p ? thumb(p) : null, el('kbd', { text: String((i + 1) % 10) }));
        return tip(s, p?.name || 'Freier Platz', p ? 'Klicken nimmt das Bauteil in die Hand. Aus der Leiste ziehen entfernt es.' : 'Ein Bauteil aus dem Katalog hierher ziehen.', String((i + 1) % 10));
      }));
  }

  /** Was gerade gesetzt wird, mit Drehung und den Griffen dazu. */
  renderHand() {
    const p = ws.placementAssetId && !ws._dragFromCatalog ? partOf(ws.placementAssetId) : null;
    const pick = !!ws._groundPick;
    this.hand.classList.toggle('hidden', !p && !pick);
    if (pick) this.hand.replaceChildren(ico('entry'), el('div', { class: 'ws-hint', text: this.ui.pickText || 'Klicke auf den Plan, um den Punkt zu setzen.' }), btn('', 'Abbrechen', () => ws.pickGround(null), { key: 'Esc' }));
    else if (p) {
      const t = (a, i, name, key) => tip(el('button', { type: 'button', class: 'bm-rot', onclick: () => ws.turnGhost(a) }, ico(i)), name, '', key);
      this.hand.replaceChildren(thumb(p), el('div', { class: 'bm-handtx' }, el('span', { text: 'In der Hand' }), el('b', { text: p.name })),
        el('div', { class: 'bm-turn' }, t(Math.PI / 2, 'rotate_left', 'Nach links drehen', 'Q'), t(-Math.PI / 2, 'rotate_right', 'Nach rechts drehen', 'E')),
        el('div', { class: 'ws-hint' }, el('span', {}, el('b', { text: 'Klick' }), ' setzt'), el('span', {}, el('b', { text: 'R' }), ' dreht 15°'), el('span', {}, el('b', { text: 'Strg' }), ' hebt an'), el('span', {}, el('b', { text: 'Rechtsklick' }), ' legt weg')),
        tip(el('button', { type: 'button', class: 'bm-drop', onclick: () => ws.endPlacementMode() }, ico('close')), 'Weglegen', '', 'Esc'));
    }
    for (const n of this.list.querySelectorAll('.bm-card')) n.classList.toggle('on', n.dataset.id === ws.placementAssetId);
    for (const n of this.dock.querySelectorAll('.ws-slot')) n.classList.toggle('on', !!n.dataset.id && n.dataset.id === ws.placementAssetId);
  }
}
