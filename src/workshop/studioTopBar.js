// Kopfzeile der Werkstatt: links der Bauplan und sein Zustand, in der Mitte das Handwerkszeug, rechts die Ablage.
import { el } from '../ui/dom.js';
import { buildingWorkshop as ws } from './buildingWorkshop.js';
import { buildingLibrary } from './buildingLibrary.js';
import { btn, seg, ico, tip } from './studioKit.js';

const GRID = [[0, 'Frei'], [0.25, '¼ m'], [0.5, '½ m'], [1, '1 m']];
const VIEWS = [['free', 'house', 'Schräg von vorn'], ['front', 'window', 'Von vorn'], ['right', 'wall', 'Von der Seite'], ['top', 'plot', 'Von oben']];

export class StudioTopBar {
  constructor(ui) {
    this.ui = ui;
    this.name = el('input', { type: 'text', class: 'ws-name', maxLength: 60, spellcheck: false, attrs: { 'aria-label': 'Name des Bauplans' } });
    this.name.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') this.name.blur(); });
    this.name.addEventListener('input', () => { this.name.size = Math.max(8, Math.min(34, this.name.value.length + 1)); });
    this.name.addEventListener('change', () => {
      const v = this.name.value.trim();
      if (v && ws.currentBlueprint) ws.currentBlueprint.metadata.name = v;
      this.render();
    });
    tip(this.name, 'Name des Bauplans', 'Anklicken und umbenennen.');
    this.state = el('span', { class: 'ws-state' });
    this.mid = el('div', { class: 'ws-mid' });
    this.right = el('div', { class: 'bm-session' });
    this.root = el('header', { class: 'bm-top ws-top' },
      el('i', { class: 'ws-seal' }, ico('hammer')),
      el('div', { class: 'bm-zone' }, this.name, this.state),
      this.mid, this.right);
  }

  render() {
    const doc = ws.currentBlueprint;
    if (!doc) return;
    if (document.activeElement !== this.name) { this.name.value = doc.metadata.name; this.name.size = Math.max(8, Math.min(34, doc.metadata.name.length + 1)); }
    this.status();
    this.mid.replaceChildren(
      el('div', { class: 'ws-set' },
        btn('undo', '', () => ws.undo(), { cls: 'ico', title: 'Rückgängig', key: 'Strg+Z', disabled: !ws.canUndo() }),
        btn('redo', '', () => ws.redo(), { cls: 'ico', title: 'Wiederholen', key: 'Strg+Y', disabled: !ws.canRedo() })),
      el('div', { class: 'ws-set' },
        btn('magnet', '', () => ws.toggleMagneticSnap(), { cls: `ico ${ws.magneticSnap ? 'on' : ''}`, title: ws.magneticSnap ? 'Einrasten: an' : 'Einrasten: aus', desc: 'Wände schließen Ende an Ende, Dächer setzen sich auf die Mauern, Türen und Fenster suchen ihre Wand. Alt beim Ziehen setzt es kurz aus.', key: 'M' }),
        seg(GRID.map(([v, t]) => [v, t, null, v ? `Raster ${t}` : 'Ohne Raster']), ws.gridSnap, (v) => ws.setGridSnap(v), { label: 'Raster' })),
      el('div', { class: 'ws-set ws-views' }, ...VIEWS.map(([id, icon, name]) => btn(icon, '', () => ws.setView(id), { cls: 'ico', title: name })),
        btn('focus', '', () => ws.focusSelectedOrCenter(), { cls: 'ico', title: 'Auswahl oder Haus einpassen', key: 'F' })),
      el('div', { class: 'ws-set' },
        btn(ws.daylight === 'abend' ? 'moon' : 'sun', '', () => ws.setDaylight(ws.daylight === 'abend' ? 'tag' : 'abend'), { cls: 'ico', title: ws.daylight === 'abend' ? 'Abendlicht' : 'Tageslicht', desc: 'Abends brennen Laternen und Feuer des Entwurfs.' }),
        btn('grass', '', () => ws.setGround(ws.ground === 'wiese' ? 'plan' : 'wiese'), { cls: `ico ${ws.ground === 'wiese' ? 'on' : ''}`, title: ws.ground === 'wiese' ? 'Auf der Wiese' : 'Auf dem Zeichentisch', desc: 'Wechselt den Untergrund, um die Wirkung im Gelände zu beurteilen.' })));
    this.right.replaceChildren(
      btn('new_file', 'Neu', () => this.ui.newPlan(), { cls: 'fold', title: 'Neuer Bauplan', key: 'Strg+N' }),
      btn('library', 'Bibliothek', () => this.ui.dialogs.library(), { cls: 'fold', title: 'Bibliothek', desc: 'Eigene Entwürfe, offizielle Bauwerke und Vorlagen.', key: 'L' }),
      btn('share', '', () => this.ui.dialogs.share(), { cls: 'ico', title: 'Bauplan-Code', desc: 'Entwurf als Code weitergeben oder einen Code einlesen.' }),
      btn('save', 'Speichern', () => this.ui.save(), { cls: 'go', title: 'In der Bibliothek speichern', desc: 'Gespeicherte Baupläne stehen im Baumodus unter „Werkstatt“.', key: 'Strg+S' }),
      btn('close', '', () => this.ui.close(), { cls: 'ico', title: 'Werkstatt verlassen', key: 'Esc' }));
  }

  /** Zeile unter dem Namen: Herkunft und ob etwas ungespeichert ist. */
  status() {
    const doc = ws.currentBlueprint;
    if (!doc) return;
    const stored = buildingLibrary.getById(doc.id), dirty = ws.isDirty();
    const kind = buildingLibrary.isOfficial(doc.id) ? 'Offizielles Bauwerk' : String(doc.id).startsWith('starter_') ? 'Vorlage' : 'Eigener Entwurf';
    this.state.replaceChildren(el('i', { class: dirty || !stored ? 'open' : '' }), `${kind} · ${!stored ? 'noch nie gespeichert' : dirty ? 'Änderungen nicht gespeichert' : 'gespeichert'}`);
  }
}
