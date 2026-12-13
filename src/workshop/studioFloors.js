// Etagenmenü: ein gezeichneter Aufriss des Hauses auf Pergament. Jede Etage ist ein Band in ihrer wahren Höhe;
// ein Klick darauf macht sie zur Arbeitsebene.
import { el } from '../ui/dom.js';
import { buildingWorkshop as ws } from './buildingWorkshop.js';
import { getFloorElevation } from './blueprintSchema.js';
import { btn, seg, num, ico, tip, toggle, textField, fmt, refill } from './studioKit.js';

const W = 196;
const short = (i) => (i === 0 ? 'EG' : `${i}. OG`);
const plain = (name) => String(name || '').replace(/\s*\([^)]*\)\s*$/, '');

export class StudioFloors {
  constructor(ui) {
    this.ui = ui;
    this.side = 'front';
    this.small = null;
    this.canvas = el('canvas', { class: 'ws-elev' });
    this.bands = el('div', { class: 'ws-bands' });
    this.sky = el('div', { class: 'ws-sky' }, this.canvas, this.bands);
    this.body = el('div', { class: 'ws-floorbody' });
    this.headEl = el('div', { class: 'ws-floorhead' });
    this.page = el('div', { class: 'bm-page' }, this.headEl, this.sky, this.body);
    this.root = el('section', { class: 'bm-sheet ws-floors' }, this.page);
    this.root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  }

  render() {
    const floors = ws.getFloors(), at = ws.activeFloorIndex, f = floors[at];
    if (!ws.currentBlueprint || !f) return;
    const small = this.small ?? window.innerWidth < 1360;
    this.root.classList.toggle('small', small);
    this.headEl.replaceChildren(
      el('b', { text: small ? 'Etagen' : 'Aufriss' }),
      small ? '' : seg([['front', 'Vorn'], ['side', 'Seite']], this.side, (v) => { this.side = v; this.render(); this.ui.refreshElevation(0); }, { label: 'Blickrichtung' }),
      tip(el('button', { type: 'button', class: 'ws-fold', onclick: () => { this.small = !small; this.render(); this.ui.layout(); } }, ico(small ? 'expand' : 'collapse')), small ? 'Aufriss zeigen' : 'Verkleinern'));
    this._bands(floors, at, small);

    const n = ws.componentsOnFloor(at).length;
    const view = seg([['all', 'Alles', null, 'Ganzes Haus'], ['below', 'Bis hier', null, 'Alles über dieser Etage ausblenden', 'X'], ['solo', 'Nur diese', null, 'Nur diese Etage zeigen']], ws.floorView, (v) => ws.setFloorView(v), { cls: 'wide', label: 'Sichtbare Etagen' });
    if (small) { refill(this.body, view); return; }
    refill(this.body,
      view,
      el('div', { class: 'ws-floorname' }, textField(`floor${at}`, plain(f.name), (v) => v && ws.renameFloor(at, v), { max: 32 }), el('em', { text: n === 1 ? '1 Teil' : `${n} Teile` })),
      el('div', { class: 'ws-row' }, el('span', { class: 'ws-lab', text: 'Raumhöhe' }), num('floorh', f.height, (v) => ws.setFloorHeight(at, v), { step: 0.1, min: 1.5, max: 6, digits: 1, unit: 'm', label: 'Raumhöhe' })),
      el('div', { class: 'ws-floortools' },
        btn('copy_up', 'Nach oben kopieren', () => this._copy(at), { desc: 'Wände, Böden und Einrichtung dieser Etage eine Etage höher noch einmal aufbauen. Dächer bleiben, wo sie sind.', title: 'Etage kopieren', disabled: !n }),
        btn('broom', 'Etage leeren', () => this._clear(at), { disabled: !n }),
        btn('add_floor', 'Etage', () => ws.addFloor(), { title: 'Etage aufsetzen', disabled: floors.length >= 8 }),
        btn('remove_floor', 'Etage', () => this._drop(floors), { title: 'Oberste Etage entfernen', disabled: floors.length <= 1 })),
      toggle('Hilfslinien', ws.getFloorRingsVisible(), (v) => { ws.setFloorRingsVisible(v); }));
    this.ui.refreshElevation();
  }

  _copy(at) {
    const n = ws.copyFloorUp(at);
    if (n) this.ui.toast(`${n} Bauteile eine Etage höher aufgebaut.`);
  }

  async _clear(at) {
    const n = ws.componentsOnFloor(at).length;
    if (await this.ui.dialogs.ask('Etage leeren?', `${n} Bauteile von „${plain(ws.getFloors()[at].name)}“ werden entfernt. Das lässt sich rückgängig machen.`, [['Leeren', true, 'bm-danger'], ['Behalten', false]])) ws.clearFloor(at);
  }

  async _drop(floors) {
    const top = floors.length - 1, n = ws.componentsOnFloor(top).length;
    if (n && !(await this.ui.dialogs.ask('Oberste Etage entfernen?', `Auf „${plain(floors[top].name)}“ stehen ${n} Bauteile. Sie bleiben stehen und zählen dann zur Etage darunter.`, [['Entfernen', true, 'bm-danger'], ['Behalten', false]]))) return;
    ws.removeTopFloor();
  }

  /** Maßstab des Aufrisses: so groß wie möglich, aber das ganze Haus passt hinein. */
  _scale(floors) {
    const b = ws.currentBlueprint.blueprint.bounds || {};
    const top = getFloorElevation(floors, floors.length - 1) + floors[floors.length - 1].height;
    const high = Math.max(top, ws.currentBlueprint.blueprint.components.length ? b.height || 0 : 0) + 0.6;
    const wide = Math.max(6, (this.side === 'front' ? b.size?.x : b.size?.z) || 0) + 1;
    const room = Math.max(150, Math.min(330, window.innerHeight - 560));
    const k = Math.max(11, Math.min(26, W / wide, room / high));
    return { k, h: Math.round(high * k) };
  }

  _bands(floors, at, small) {
    const { k, h } = this._scale(floors);
    this.sky.style.height = small ? '' : `${h}px`;
    this._k = k;
    this._h = h;
    this.bands.replaceChildren(...floors.map((f, i) => {
      const n = ws.componentsOnFloor(i).length;
      const b = el('button', { type: 'button', class: `ws-band ${i === at ? 'on' : ''} ${n ? '' : 'empty'}`, onclick: () => ws.setActiveFloor(i) },
        el('b', { text: short(i) }), el('em', { text: n ? String(n) : '' }));
      if (!small) Object.assign(b.style, { bottom: `${getFloorElevation(floors, i) * k}px`, height: `${f.height * k}px` });
      return tip(b, plain(f.name), `Raumhöhe ${fmt(f.height, 1)} m · ${n === 1 ? '1 Bauteil' : `${n} Bauteile`}`, i === at ? '' : 'Bild ↑ / ↓');
    }));
  }

  /** Zeichnet das Haus neu; wird vom Fenster verzögert gerufen. */
  draw() {
    if (!ws.active || this.root.classList.contains('small') || !this._h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(this._h * dpr);
    this.canvas.style.height = `${this._h}px`;
    ws.drawElevation(this.canvas, { side: this.side, metres: W / this._k, height: this._h / this._k });
  }
}
