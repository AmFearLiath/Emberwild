// Oberfläche der Gebäude-Werkstatt. Dieses Modul setzt die Flächen zusammen und verteilt die Ereignisse:
//
//   Kopfzeile      studioTopBar.js      Bauplan, Handwerkszeug, Ablage
//   Katalog        studioCatalog.js     Bauteile links, Schnellleiste und „In der Hand“ unten
//   Etagenmenü     studioFloors.js      gezeichneter Aufriss des Hauses
//   Inspektor      studioInspector.js   Bauteil, Stil, Zweck, Eingang, Bauplatz, Teile, Schichten, Bauplan
//   Fenster        studioDialogs.js     Bibliothek, Bauplan-Code, Rückfragen
//
// Gebaut und gezeichnet wird in buildingWorkshop.js; das Portal bettet `workshopUI.root` in seine eigene Seite ein.
import { G } from '../core/G.js';
import { el, loadCSS } from '../ui/dom.js';
import { initGlobalTooltips, hideGlobalTooltip } from '../ui/uiKit.js';
import { setArtVars, injectPanelCSS } from '../ui/inventory/panelStyle.js';
import { parchmentURL, deckleURL } from '../ui/journal/art.js';
import { authManager } from '../auth/authManager.js';
import { buildingWorkshop as ws } from './buildingWorkshop.js';
import { buildingLibrary } from './buildingLibrary.js';
import { thumbnailService } from './thumbnailRenderer.js';
import { StudioTopBar } from './studioTopBar.js';
import { StudioCatalog } from './studioCatalog.js';
import { StudioFloors } from './studioFloors.js';
import { StudioInspector } from './studioInspector.js';
import { StudioDialogs } from './studioDialogs.js';

export class WorkshopUI {
  init() {
    if (this.root) return;
    loadCSS('emberwild-ui-kit', 'src/ui/styles/emberwildUI.css?v=150');
    loadCSS('build-mode-ui', 'src/ui/styles/buildMode.css?v=208');
    loadCSS('studio-ui', 'src/ui/styles/studio.css?v=1');
    initGlobalTooltips();
    injectPanelCSS();
    this.canvas = el('canvas', { id: 'workshop-studio-canvas', class: 'ws-canvas' });
    this.stage = el('div', { class: 'ws-stage' }, this.canvas);
    this.marquee = el('div', { class: 'ws-marquee hidden' });
    this.toasts = el('div', { class: 'ws-toasts' });
    this.dialogs = new StudioDialogs(this);
    this.top = new StudioTopBar(this);
    this.catalog = new StudioCatalog(this);
    this.floors = new StudioFloors(this);
    this.inspector = new StudioInspector(this);
    this.root = el('div', { id: 'building-workshop', class: 'bm-hud ws-root hidden', lang: 'de' },
      this.stage, this.marquee, this.catalog.root, this.catalog.tab, this.floors.root, this.inspector.root, this.inspector.tab, this.catalog.bottom, this.top.root, this.toasts, this.dialogs.root);
    (document.getElementById('ui') || document.body).append(this.root);
    ws.attachCanvas(this.canvas);
    thumbnailService.init();
    window.addEventListener('resize', () => { if (ws.active) this.layout(); });
    this._listen();
  }

  _listen() {
    const on = (names, fn) => { for (const n of names.split(' ')) G.events?.on(`workshop:${n}`, fn); };
    on('opened', () => { this._enter(); this.render(); });
    on('closed', () => { this.dialogs.close(); hideGlobalTooltip(); this.root.classList.add('hidden'); });
    on('blueprintLoaded', () => { this.inspector.section = ws.currentBlueprint.blueprint.components.length ? this.inspector.section : 'style'; this.render(); });
    on('historyChanged blueprintUpdated statsChanged entryChanged plotRadiusChanged', () => this.changed());
    on('selectionChanged', () => {
      if (ws.selection.size && this.inspector.section !== 'part' && this.inspector.section !== 'parts' && !(this.inspector.section === 'strata' && ws.getSelectedComponent()?.wallTemplate)) this.inspector.section = 'part';
      this._soon('inspector');
    });
    on('componentTransformed', (d) => { if (d?.live) this.inspector.live(); else this._soon('inspector'); });
    on('componentAdded', (d) => { if (d?.component) this.catalog.remember(d.component.assetId); });
    on('floorChanged floorCutawayToggled floorRingsChanged', () => this._soon('floors'));
    on('snapToggled viewChanged', () => { this._soon('top'); this._soon('inspector'); });
    on('meshReady', () => this.refreshElevation());
    on('dirtyChanged', () => this._soon('top'));
    on('placementStarted placementEnded pickChanged', () => this.catalog.renderHand());
    on('actionbarChanged', () => this.catalog.renderDock());
    on('toggleCatalog', () => this.catalog.fold(this.catalog.open));
    on('openLibrary', () => this.dialogs.library());
    on('newRequested', () => this.newPlan());
    on('saveRequested', () => this.save());
    on('closeRequested', () => this.close());
    on('toast', (text) => this.toast(text));
    on('marquee', (m) => {
      this.marquee.classList.toggle('hidden', !m);
      if (!m) return;
      const r = this.root.getBoundingClientRect();
      Object.assign(this.marquee.style, { left: `${Math.min(m.x0, m.x1) - r.left}px`, top: `${Math.min(m.y0, m.y1) - r.top}px`, width: `${Math.abs(m.x1 - m.x0)}px`, height: `${Math.abs(m.y1 - m.y0)}px` });
    });
    on('key', ({ event, take }) => {
      if (this.dialogs.open) { take(); if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.dialogs.close(); } } else if (event.key.toLowerCase() === 'i' && !event.ctrlKey) { take(); this.inspector.fold(this.inspector.open); }
    });
    G.events?.on('library:changed', () => { if (ws.active) { this._soon('top'); this.dialogs._shelves(); } });
  }

  _enter() {
    setArtVars();
    const css = document.documentElement.style;
    if (!css.getPropertyValue('--jr-paper')) { css.setProperty('--jr-paper', `url(${parchmentURL()})`); css.setProperty('--jr-deckle', `url(${deckleURL()})`); }
    this.root.classList.remove('hidden');
    hideGlobalTooltip();
    if (window.innerWidth < 1180) this.inspector.open = false;
  }

  /** Alles neu zeichnen. */
  render() {
    if (!this.root || !ws.currentBlueprint) return;
    this._enter();
    this.top.render();
    this.catalog.render();
    this.catalog.renderDock();
    this.catalog.renderHand();
    this.floors.render();
    this.inspector.render();
    this.layout();
    this.refreshElevation();
  }

  /** Der Entwurf hat sich geändert. */
  changed() {
    for (const k of ['top', 'floors', 'inspector']) this._soon(k);
    this.refreshElevation();
  }

  /** Mehrere Ereignisse eines Handgriffs ergeben ein Neuzeichnen. */
  _soon(what) {
    this._due ||= new Set();
    this._due.add(what);
    if (this._timer) return;
    this._timer = setTimeout(() => {
      this._timer = null;
      const due = this._due;
      this._due = null;
      if (ws.active) for (const k of due) this[k].render();
    }, 0);
  }

  refreshElevation(wait = 220) {
    clearTimeout(this._elev);
    this._elev = setTimeout(() => this.floors.draw(), wait);
  }

  /** Offene Flächen anordnen und der Kamera sagen, welcher Teil des Bildes frei ist. */
  layout() {
    const c = this.catalog.open, i = this.inspector.open;
    this.root.classList.toggle('nocat', !c);
    this.root.classList.toggle('noinsp', !i);
    ws.setEntryEditing(i && this.inspector.section === 'entry');
    const box = this.root.getBoundingClientRect(), f = this.floors.root.getBoundingClientRect();
    ws.setViewInset({ left: Math.max(0, f.right - box.left + 8), right: i ? this.inspector.root.offsetWidth + 20 : 0, bottom: this.catalog.dock.offsetHeight + 24, top: 12 });
  }

  toast(text) {
    const t = el('div', { class: 'ws-toast', text });
    this.toasts.append(t);
    setTimeout(() => t.classList.add('out'), 3600);
    setTimeout(() => t.remove(), 4000);
  }

  // ---- Ablage --------------------------------------------------------------------------------------------------
  /** Darf der jetzige Entwurf vom Tisch? Fragt nur, wenn etwas ungespeichert ist. */
  async leavePlan() {
    if (!ws.isDirty()) return true;
    const a = await this.dialogs.ask('Änderungen speichern?', `An „${ws.currentBlueprint.metadata.name}“ ist noch etwas ungespeichert.`, [['Speichern', 'save', 'bm-go'], ['Verwerfen', 'drop', 'bm-danger'], ['Abbrechen', null]]);
    if (a === 'save') return this.save();
    return a === 'drop';
  }

  async newPlan() {
    if (await this.leavePlan()) ws.createNewBlueprint();
  }

  async openPlan(id) {
    if (!(await this.leavePlan())) return;
    this.dialogs.close();
    ws.openWorkshop(id);
  }

  /** Vorlagen und fremde Bauwerke werden als eigener Entwurf abgelegt. */
  async save() {
    const doc = ws.currentBlueprint;
    if (!doc) return false;
    const official = buildingLibrary.isOfficial(doc.id), starter = String(doc.id).startsWith('starter_');
    let res;
    if (starter || (official && !authManager.isEditor())) {
      const name = await this.dialogs.prompt('Als eigenen Entwurf speichern', 'Die Vorlage bleibt unverändert. Wie soll dein Haus heißen?', doc.metadata.name, 'Speichern');
      if (!name) return false;
      res = ws.saveAsCopy(name);
    } else res = ws.saveToLibrary();
    if (!res?.success) { this.toast(`Speichern fehlgeschlagen: ${res?.errors?.join(', ') || 'unbekannter Grund'}`); return false; }
    this.toast(`„${ws.currentBlueprint.metadata.name}“ ist gespeichert und steht im Baumodus bereit.`);
    this.top.render();
    return true;
  }

  async close() {
    if (await this.leavePlan()) ws.closeWorkshop();
  }
}

export const workshopUI = new WorkshopUI();
