// UI manager (ARCHITECTURE §15): panel registry, open/close/toggle, Esc stack, 2D overlay canvas,
// area banners and toasts. Panels are plain objects: {el, modal, escClose, onOpen(arg), onClose(), pauses}.
import { G, setState } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { Herald } from './herald.js';

const CSS = `
#ui-banner { position: absolute; left: 0; right: 0; top: 17%; text-align: center; pointer-events: none; opacity: 0; transition: opacity .8s ease; }
#ui-banner.show { opacity: 1; }
#ui-banner .t { font-family: var(--font-display); font-size: 44px; letter-spacing: .22em; text-transform: uppercase; color: var(--parch-bright);
  text-shadow: 0 0 28px rgba(255,140,60,.35), 0 0 10px rgba(0,0,0,.7), 0 2px 4px #000; }
#ui-banner .s { display: inline-block; font-family: var(--font-body); font-style: italic; font-size: 19px; color: #ecdfc4; margin-top: 6px; padding: 4px 34px;
  text-shadow: 0 0 10px rgba(0,0,0,.95), 0 0 4px #000, 0 1px 2px #000; background: radial-gradient(ellipse at center, rgba(6,4,4,.66) 0%, rgba(6,4,4,.4) 55%, rgba(6,4,4,0) 80%); }
#ui-banner .s:empty { display: none; }
#ui-banner.compact .t { font-size: 28px; } #ui-banner.compact .s { font-size: 15px; padding: 2px 24px; } #ui-banner.compact .rule { width: 220px; }
#ui-banner .rule { width: 340px; height: 1px; margin: 10px auto 0; background: linear-gradient(90deg, transparent, var(--ember-deep), transparent); }
#ui-toasts { position: absolute; left: 20px; bottom: 132px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; pointer-events: none;
  width: min(440px, 34vw); z-index: 9; }
/* Transparent, non-blocking floating whispers on the lower-left — never an opaque box in combat */
.ui-toast { font-family: var(--font-body); font-style: italic; font-size: 14px; line-height: 1.38; color: #f8ecd4;
  background: linear-gradient(90deg, rgba(10, 7, 5, 0.52) 0%, rgba(10, 7, 5, 0.24) 68%, rgba(10, 7, 5, 0) 100%);
  border: none; border-left: 2px solid rgba(232, 168, 76, 0.8); padding: 4px 18px 4px 12px; border-radius: 0;
  text-shadow: 0 1px 3px #000, 0 0 8px rgba(0, 0, 0, 0.95); animation: toastIn .28s ease;
  max-width: 100%; text-align: left; box-sizing: border-box; transition: opacity .35s ease; }
.ui-toast.out { opacity: 0; }
@keyframes toastIn { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: none; } }
`;

/** Fast 2D overlay for damage numbers, nameplates, health bars. */
export class Overlay2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.layers = [];
    this.dpr = 1;
    this._dirty = true;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
  }
  /** Add a draw callback fn(ctx, w, h) (CSS pixel space). Lower order draws first. */
  add(fn, order = 0) {
    const l = { fn, order };
    this.layers.push(l);
    this.layers.sort((a, b) => a.order - b.order);
    return () => { this.layers = this.layers.filter((x) => x !== l); };
  }
  draw() {
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (G.state === 'photo') return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const l of this.layers) {
      try { l.fn(c, this.w, this.h); } catch (e) { if (!l.err) { l.err = true; console.error('[overlay] layer threw', e); } }
    }
  }
}

export class UIManager {
  constructor() {
    this.panels = new Map();
    this.stack = [];
    this._bannerT = 0;
  }

  init() {
    injectCSS('ui-core', CSS);
    this.root = document.getElementById('ui');
    this.overlay = new Overlay2D(document.getElementById('overlay2d'));
    this.bannerEl = el('div', { id: 'ui-banner' }, el('div', { class: 't' }), el('div', { class: 's' }), el('div', { class: 'rule' }));
    this.toastsEl = el('div', { id: 'ui-toasts' });
    this.root.append(this.bannerEl, this.toastsEl);
    this.herald = new Herald(); this.herald.init(this.root);
    this._installSounds();
  }

  /**
   * Menu sounds for every panel via event delegation on #ui: a faint tick when the pointer enters a
   * clickable element, a click (or a weightier confirm on primary buttons) when it is pressed, a toggle
   * tick for sliders. Elements opt out with data-sound="none".
   */
  _installSounds() {
    const SEL = 'button, .mi, .card, .tab, [role="button"], select, input[type="checkbox"], input[type="range"], .clickable';
    const CONFIRM = '.primary, #title-new, #title-continue, #create-begin';
    let hovered = null;
    const playUi = (id) => { try { G.audio?.play(id); } catch (e) { /* audio must never break the UI */ } };
    this.root.addEventListener('pointerover', (e) => {
      const t = e.target.closest?.(SEL);
      if (t === hovered) return;
      hovered = t;
      if (t && !t.disabled && t.dataset.sound !== 'none') playUi('ui_hover');
    });
    this.root.addEventListener('click', (e) => {
      const t = e.target.closest?.(SEL);
      if (!t || t.disabled || t.dataset.sound === 'none' || t.matches('input[type="range"]')) return;
      playUi(t.matches(CONFIRM) ? 'ui_confirm' : t.matches('.tab') ? 'ui_tab' : 'ui_click');
    });
    this.root.addEventListener('change', (e) => { if (e.target.matches?.('input[type="range"]')) playUi('ui_toggle'); });
  }

  /** Register a panel: {el, modal, escClose (default true), pauses (sets state 'paused'), onOpen, onClose}. */
  register(id, panel) {
    panel.id = id;
    if (panel.escClose === undefined) panel.escClose = true;
    if (panel.el && !panel.el.parentNode) { panel.el.classList.add('hidden'); this.root.appendChild(panel.el); }
    this.panels.set(id, panel);
    return panel;
  }

  isOpen(id) { return this.stack.includes(id); }

  get(id) { return this.panels.get(id); }

  anyModalOpen() { return this.stack.some((id) => this.panels.get(id)?.modal) || this.popupOpen(); }

  /** Is the pointer over any open panel (world clicks are blocked by the input layer already). */
  get topId() { return this.stack[this.stack.length - 1] || null; }

  open(id, arg) {
    const p = this.panels.get(id);
    if (!p) { console.warn('[ui] unknown panel', id); return false; }
    if (this.isOpen(id)) { this._bringTop(id); return true; }
    this.stack.push(id);
    p.el?.classList.remove('hidden');
    if (p.pauses && G.state === 'playing') { this._pausedFrom = 'playing'; setState('paused'); }
    try { p.onOpen?.(arg); } catch (e) { console.error(`[ui] ${id}.onOpen`, e); }
    G.events.emit('ui:open', { id });
    return true;
  }

  close(id) {
    const i = this.stack.indexOf(id);
    if (i < 0) return false;
    this.stack.splice(i, 1);
    const p = this.panels.get(id);
    p.el?.classList.add('hidden');
    try { p.onClose?.(); } catch (e) { console.error(`[ui] ${id}.onClose`, e); }
    if (p.pauses && G.state === 'paused' && !this.stack.some((s) => this.panels.get(s)?.pauses)) setState(this._pausedFrom || 'playing');
    G.events.emit('ui:close', { id });
    return true;
  }

  toggle(id, arg) { return this.isOpen(id) ? (this.close(id), false) : this.open(id, arg); }

  closeAll() { for (const id of this.stack.slice().reverse()) this.close(id); }

  _bringTop(id) { const i = this.stack.indexOf(id); if (i >= 0) { this.stack.splice(i, 1); this.stack.push(id); } }

  /** Close the topmost Esc-closable panel; returns true if one was closed. */
  closeTop() {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const p = this.panels.get(this.stack[i]);
      if (p && p.escClose) { if (!p.onEsc?.()) this.close(p.id); return true; }
    }
    return false;
  }

  /** Schmale Einblendung für Ereignisse, Aufträge, Bosse … (src/ui/herald.js). Das große Banner gehört dem Betreten von Orten. */
  notify(n) { this.herald.notify(n); }
  whenCalm(fn) { return this.herald.whenCalm(fn); }
  fighting() { return this.herald.fighting(); }

  /** Big centred area/announcement banner. */
  banner(title, subtitle = '', dur = 3.2, opts = null) {
    this.bannerEl.classList.toggle('compact', !!(opts && opts.compact));   // compact: smaller, keeps world labels readable
    this.bannerEl.querySelector('.t').textContent = title;
    this.bannerEl.querySelector('.s').textContent = subtitle;
    this.bannerEl.classList.add('show');
    this._bannerT = dur;
  }

  /** Short message near the bottom of the screen. */
  toast(text, dur = 2.5) {
    const t = el('div', { class: 'ui-toast', text });
    this.toastsEl.appendChild(t);
    while (this.toastsEl.children.length > 3) this.toastsEl.firstChild.remove();
    setTimeout(() => t.classList.add('out'), Math.max(0, dur * 1000 - 350));
    setTimeout(() => t.remove(), dur * 1000);
  }

  /**
   * Eigene DOM-Fenster außerhalb des Panel-Stapels (Weltkarte, Reisen, Tierbegegnung, Gebäude,
   * Krisen). Offene geben die eingefangene Maus frei und schließen mit Esc oder Leertaste.
   */
  popups() {
    const list = [];
    for (const o of [this.travelModal, this.worldMap, this.animalInteractModal, this.tamingModal,
      G.buildingWindow, G.crisisModal, G.provinceQuests]) {
      if (!o || typeof o.close !== 'function') continue;
      let open = false;
      try { open = typeof o.isOpen === 'function' ? !!o.isOpen() : !!o.isOpen; } catch (e) { open = false; }
      if (open) list.push(o);
    }
    return list;
  }

  popupOpen() { return this.popups().length > 0; }

  /** True when a gameplay-covering panel or popup is open (excludes dev tools). */
  hasBlockingPanel() {
    if (this.popupOpen()) return true;
    for (const id of this.stack) {
      if (id === 'dev' || id === 'devWorkbench') continue;
      return true;
    }
    return !!G.settlement?.crownActive;
  }

  /** Synchronize global HUD visibility classes on document.body (zero DOM thrashing). */
  syncHudVisibility() {
    const inGame = G.state === 'playing' && !G.buildMode?.active && !this.photo?.active;
    const hideAll = !inGame;
    const modal = inGame && this.hasBlockingPanel();
    if (hideAll !== this._hudHideAll) {
      this._hudHideAll = hideAll;
      document.body.classList.toggle('ew-hud-hidden', hideAll);
    }
    if (modal !== this._hudModal) {
      this._hudModal = modal;
      document.body.classList.toggle('ew-hud-modal', modal);
    }
  }

  /** Kurzlebige Einblendungen (Banner, Stufenaufstieg, Meldungen) sofort ausblenden. */
  dismissNotices() {
    let any = false;
    if (this._bannerT > 0) { this._bannerT = 0; this.bannerEl.classList.remove('show'); any = true; }
    for (const t of [...this.toastsEl.children]) { t.remove(); any = true; }
    const lv = document.querySelector('#hud-levelup.show');
    if (lv) { lv.classList.remove('show'); any = true; }
    return any;
  }

  update(realDt) {
    const inp = G.input;
    // eigene Fenster (Esc / Leertaste): schließen, ohne das Pausenmenü zu öffnen oder auszuweichen.
    // Manche Fenster schließen sich bei Esc schon selbst (eigener keydown) – das Fenster des Vorbilds zählt mit.
    const popups = this.popups();
    const hadPopup = popups.length > 0 || this._popupWas;
    this._popupWas = popups.length > 0;
    if (hadPopup && (inp.pressed('pause') || inp.keyPressed('Space'))) {
      inp.consume('pause'); inp.consume('dodge');
      for (const o of popups.reverse()) { try { o.close(); } catch (e) { console.warn('[ui] popup close', e); } }
      this._popupWas = false;
    }
    // Esc: close the top panel, else dismiss notices, else open pause while playing
    if (inp.pressed('pause')) {
      inp.consume('pause');
      if (!this.closeTop() && !this.dismissNotices() && G.state === 'playing' && this.panels.has('pause')) this.open('pause');
    }
    // Leertaste blendet Banner und Meldungen aus (das Ausweichen bleibt erhalten)
    if (G.state === 'playing' && inp.keyPressed('Space') && !this.stack.length) this.dismissNotices();
    // F2 dev panel only in game (not over the title, intro, loading or character creation); always closable
    if (inp.pressed('dev') && (this.panels.has('devWorkbench') || this.panels.has('dev'))) {
      if (this.isOpen('devWorkbench')) this.close('devWorkbench');
      else if (this.isOpen('dev')) this.close('dev');
      else if (['playing', 'paused', 'dead'].includes(G.state)) {
        let pref = 'devWorkbench';
        try { if (localStorage.getItem('emberwild.f2panel') === 'classic') pref = 'dev'; } catch { /* ignore */ }
        if (inp.shift) pref = pref === 'devWorkbench' ? 'dev' : 'devWorkbench';
        this.open(this.panels.has(pref) ? pref : 'dev');
      }
    }
    if (this._bannerT > 0) { this._bannerT -= realDt; if (this._bannerT <= 0) this.bannerEl.classList.remove('show'); }
    for (const p of this.panels.values()) if (p.update && this.isOpen(p.id)) p.update(realDt);
    this.syncHudVisibility();
    this.herald.update(realDt);
    this.overlay.draw();
  }
}
