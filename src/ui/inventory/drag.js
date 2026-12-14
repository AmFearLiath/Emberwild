// Ziehen und Ablegen. Der Gegenstand bleibt beim Ziehen, wo er ist; erst das Loslassen über einem Ziel bewegt ihn.
// So kann beim Ziehen nichts verloren gehen, auch nicht durch Speichern, Schließen oder einen Absturz.
//   drag.press(e, {kind, item, slot?, el, click})   Maustaste gedrückt (Klick oder Beginn des Ziehens)
//   drag.hand → {item, src} | null                  was gerade gezogen wird
// Ziele liefert ui.dropTargets(): [{el, test(hand) → {ok, label}, drop(hand), over?(hand|null)}], das erste Treffende gewinnt.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { hideItemTooltip } from './tooltipView.js';

const START_PX = 6;

export class DragController {
  constructor(ui) {
    this.ui = ui;
    this.hand = null;
    this.pending = null;
    this.img = el('img', { draggable: false, alt: '' });
    this.tip = el('div', { class: 'gh-tip' });
    this.ghost = el('div', { id: 'iv-ghost', class: 'hidden' }, this.img, this.tip);
    (document.getElementById('ui') || document.body).append(this.ghost);
    window.addEventListener('pointermove', (e) => this._move(e), true);
    window.addEventListener('pointerup', (e) => this._up(e), true);
    window.addEventListener('pointercancel', () => this.cancel(), true);
    window.addEventListener('blur', () => this.cancel());
  }

  press(e, src) {
    if (e.ctrlKey || e.shiftKey || e.metaKey) { this.ui.quickMove(src); return; }
    this.pending = { src, x: e.clientX, y: e.clientY };
  }

  _move(e) {
    const p = this.pending;
    if (p && !this.hand && Math.hypot(e.clientX - p.x, e.clientY - p.y) > START_PX) this._begin(p.src);
    if (!this.hand) return;
    this.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    this._aim(this._at(e.clientX, e.clientY));
  }

  _begin(src) {
    this.pending = null;
    this.hand = { item: src.item, src };
    hideItemTooltip();
    this.ghost.className = `r-${src.item.rarity}`;
    this.ui.icons.apply(this.img, src.item);
    src.el?.classList.add('lifted');
    document.documentElement.classList.add('iv-dragging');
    G.audio?.play?.('ui_drag');
    this.ui.onHand(this.hand);
  }

  _at(x, y) {
    for (const t of this.ui.dropTargets()) {
      const r = t.el.getBoundingClientRect();
      if (r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return t;
    }
    return null;
  }

  _aim(t) {
    if (t === this.target && t) return;
    const res = t ? t.test(this.hand) : null;
    if (this.target) { this.target.el.classList.remove('drop-ok', 'drop-bad'); this.target.over?.(null); }
    this.target = t;
    this.res = res;
    this.tip.textContent = res?.label || '';
    this.ghost.classList.toggle('bad', !!res && !res.ok);
    if (t && res) { t.el.classList.add(res.ok ? 'drop-ok' : 'drop-bad'); t.over?.(this.hand); }
  }

  _up(e) {
    if (e.button !== 0) return;
    const p = this.pending;
    this.pending = null;
    if (!this.hand) { p?.src.click?.(); return; }
    this._aim(this._at(e.clientX, e.clientY));
    const { hand, target, res } = this;
    this._clear();
    if (target && res?.ok) target.drop(hand);
    else if (res?.label) this.ui.deny(res.label);
    this.ui.renderAll();
  }

  cancel() { this.pending = null; if (this.hand) this._clear(); }

  _clear() {
    if (this.target) { this.target.el.classList.remove('drop-ok', 'drop-bad'); this.target.over?.(null); }
    this.hand.src.el?.classList.remove('lifted');
    this.hand = this.target = this.res = null;
    this.ghost.className = 'hidden';
    document.documentElement.classList.remove('iv-dragging');
    this.ui.onHand(null);
  }
}
