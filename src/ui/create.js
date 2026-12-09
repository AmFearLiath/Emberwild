// Character creation (Brief #36): class choice, name field, portrait selection, rotating 3D preview of the hero in the
// live scene (lit by the chapel braziers). Panel id 'create'.
import { G, setState } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { getClassPortraits, getDefaultClassPortrait } from '../items/itemIcons.js';

const CSS = `
#create { position: absolute; inset: 0; pointer-events: none; }
#create .side { position: absolute; left: 4vw; top: 50%; transform: translateY(-50%); width: min(440px, 44vw); pointer-events: auto; padding-bottom: 8px; }
#create .hdr { font-family: var(--font-display); font-size: 26px; letter-spacing: .24em; text-transform: uppercase; color: var(--parch-bright); text-shadow: 0 0 18px rgba(255,140,60,.3), 0 2px 3px #000; margin-bottom: 14px; }
#create .card { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; margin-bottom: 8px; padding: 8px 12px; cursor: pointer;
  background: linear-gradient(180deg, rgba(30,32,36,.92), rgba(16,17,19,.94)); border: 1px solid #4a4038; border-radius: 4px; color: var(--parch); transition: border-color .15s, box-shadow .15s; }
#create .card:hover { border-color: #8a6a48; }
#create .card.sel { border-color: var(--ember); box-shadow: 0 0 16px var(--ember-glow), inset 0 0 20px rgba(255,120,40,.08); }
#create .card .c-avatar { width: 54px; height: 54px; border-radius: 4px; border: 1px solid #5a4836; object-fit: cover; flex-shrink: 0; background: #000; box-shadow: 0 2px 6px rgba(0,0,0,0.6); }
#create .card.sel .c-avatar { border-color: var(--ember); box-shadow: 0 0 8px var(--ember-glow); }
#create .card .c-info { flex: 1; min-width: 0; }
#create .card .n { font-family: var(--font-display); font-size: 16px; letter-spacing: .14em; text-transform: uppercase; color: var(--parch-bright); }
#create .card .r { float: right; font-size: 11px; color: var(--ember-hot); letter-spacing: .08em; margin-top: 2px; }
#create .card .d { font-size: 12.5px; color: var(--parch-dim); margin-top: 2px; line-height: 1.35; }
#create .portrait-picker { margin: 10px 0 8px; padding: 8px 12px; background: rgba(15,16,18,0.85); border: 1px solid #3c342c; border-radius: 4px; display: flex; flex-direction: column; gap: 6px; }
#create .portrait-label { font-family: var(--font-display); font-size: 11px; letter-spacing: .18em; color: var(--parch-dim); text-transform: uppercase; }
#create .portrait-ctrl { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
#create .portrait-btn { width: 32px; height: 32px; border-radius: 3px; background: #26221e; border: 1px solid #544436; color: var(--parch); font-size: 16px; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; }
#create .portrait-btn:hover { background: #3d3329; border-color: var(--ember); color: #fff; }
#create .portrait-view { display: flex; align-items: center; gap: 12px; }
#create .portrait-preview-img { width: 52px; height: 52px; border-radius: 4px; border: 1px solid var(--ember); object-fit: cover; box-shadow: 0 0 10px var(--ember-glow); }
#create .portrait-count { font-size: 12px; color: var(--parch); font-family: var(--font-mono); }
#create .namerow { margin: 8px 0 12px; display: flex; flex-direction: column; gap: 6px; }
#create .namerow label { font-family: var(--font-display); font-size: 11px; letter-spacing: .18em; color: var(--parch-dim); text-transform: uppercase; }
#create .btns { display: flex; gap: 10px; }
#create .hint { position: absolute; right: 5vw; bottom: 8vh; color: rgba(220,205,175,.6); font-size: 13px; text-shadow: 0 1px 2px #000; }
`;

export const CLASS_INFO = [
  { id: 'ironclad', name: 'Glutwächter', res: 'Glut', desc: 'Erbe Uldruns: Kristallpanzer, Schild und Energieschläge. Die Glut wächst mit jedem Treffer.', defaultPortrait: 'assets/icons/portraits/classes/warrior/Barbarian_1.png' },
  { id: 'hexweaver', name: 'Fadenweber', res: 'Resonanz', desc: 'Erbe Aethelgards: webt Fäden des Geflechts zu Feuer, Frost und Blitz. Zerbrechlich, aber verheerend.', defaultPortrait: 'assets/icons/portraits/classes/mage/Monk_1.png' },
  { id: 'gravecaller', name: 'Echorufer', res: 'Essenz', desc: 'Erbe beider Welten: ruft gespeicherte Signaturen als Echos herbei und stört das Geflecht seiner Feinde.', defaultPortrait: 'assets/icons/portraits/classes/necromancer/Necromancer_1.png' },
];

const PREVIEW = { x: -20, z: -79.5, cam: [-17.4, 2.3, -73.2], look: [-20.6, 1.15, -79.6] };
const NAMES = ['Edda', 'Corvin', 'Maela', 'Tamsin', 'Garrow', 'Isolde', 'Brannoc', 'Wynn', 'Hale', 'Rook'];

export class CreateScreen {
  constructor() {
    this.cls = 'ironclad';
    this.spin = 0;
    this.portraits = [];
    this.portraitIndex = 0;
  }

  init() {
    injectCSS('create', CSS);
    this.cards = {};
    this.nameEl = el('input', { type: 'text', maxLength: 20, id: 'create-name', placeholder: G.t?.('create.name_placeholder') || 'Dein Name' });

    // Portrait selector UI
    this.prevBtn = el('button', { class: 'portrait-btn', text: '‹', onclick: () => this.prevPortrait() });
    this.nextBtn = el('button', { class: 'portrait-btn', text: '›', onclick: () => this.nextPortrait() });
    this.previewImg = el('img', { class: 'portrait-preview-img', alt: 'Portrait' });
    this.countEl = el('span', { class: 'portrait-count', text: '1 / 1' });
    this.portraitLabelEl = el('div', { class: 'portrait-label', text: G.t?.('create.avatar_label') || 'Profilbild / Avatar' });
    const picker = el('div', { class: 'portrait-picker' },
      this.portraitLabelEl,
      el('div', { class: 'portrait-ctrl' },
        this.prevBtn,
        el('div', { class: 'portrait-view' }, this.previewImg, this.countEl),
        this.nextBtn));

    this.hdrEl = el('div', { class: 'hdr', text: G.t?.('create.header') || 'Wähle deinen Pfad' });
    this.nameLabelEl = el('label', { text: G.t?.('create.name_label') || 'Name', attrs: { for: 'create-name' } });
    this.backBtn = el('button', { class: 'btn', text: G.t?.('create.back') || 'Zurück', onclick: () => this.onBack?.() });
    this.beginBtn = el('button', { class: 'btn primary', id: 'create-begin', text: G.t?.('create.begin') || 'Abenteuer beginnen', style: 'flex:1', onclick: () => this.confirm() });

    const cardElements = CLASS_INFO.map((c) => {
      const card = el('button', { class: 'card', id: 'create-' + c.id, onclick: () => this.select(c.id) },
        el('img', { class: 'c-avatar', src: c.defaultPortrait, alt: c.name }),
        el('div', { class: 'c-info' },
          el('span', { class: 'r', text: G.t?.(`create.classes.${c.id}.res`) || c.res }),
          el('div', { class: 'n', text: G.t?.(`create.classes.${c.id}.name`) || c.name }),
          el('div', { class: 'd', text: G.t?.(`create.classes.${c.id}.desc`) || c.desc })));
      this.cards[c.id] = card;
      return card;
    });

    const side = el('div', { class: 'side panel interactive', style: 'position:absolute;padding:20px 22px 18px;' },
      this.hdrEl,
      cardElements,
      picker,
      el('div', { class: 'namerow' }, this.nameLabelEl, this.nameEl),
      el('div', { class: 'btns' }, this.backBtn, this.beginBtn));

    this.hintEl = el('div', { class: 'hint', text: G.t?.('create.hint_drag') || 'Ziehen, um den Helden zu drehen' });
    this.el = el('div', { id: 'create' }, side, this.hintEl);
    this.nameEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.confirm(); e.stopPropagation(); });
    G.events.on('locale:changed', () => this.refreshLabels());
    G.ui.register('create', { el: this.el, modal: true, escClose: false, update: (dt) => this.update(dt) });

    // drag to rotate the preview
    window.addEventListener('mousemove', (e) => { if (this._drag) { this.spin += (e.clientX - this._dx) * 0.012; this._dx = e.clientX; } });
    window.addEventListener('mouseup', () => { this._drag = false; });
    G.renderer.domElement.addEventListener('mousedown', (e) => { if (G.ui.isOpen('create')) { this._drag = true; this._dx = e.clientX; } });
  }

  async open() {
    this.refreshLabels();
    setState('create');
    G.ui.open('create');
    if (!this.nameEl.value) this.nameEl.value = NAMES[Math.floor(Math.random() * NAMES.length)];
    G.cam.setManual(PREVIEW.cam, PREVIEW.look);
    await this.select(this.cls);
  }

  close() { G.ui.close('create'); }

  async select(cls) {
    this.cls = cls;
    for (const [id, c] of Object.entries(this.cards)) c.classList.toggle('sel', id === cls);
    this.portraits = getClassPortraits(cls);
    if (!this.portraits.length) this.portraits = [getDefaultClassPortrait(cls)];
    this.portraitIndex = 0;
    this._updatePortrait();

    const p = G.player;
    if (p.cls !== cls || !p.model) await p.setClass(cls);
    if (this.cls !== cls || !p.model) return;
    p.setActive(true);
    p.placeAt(PREVIEW.x, PREVIEW.z, 0.5);
    this.spin = 0.5;
    p.model.play('Idle');
  }

  prevPortrait() {
    if (!this.portraits.length) return;
    this.portraitIndex = (this.portraitIndex - 1 + this.portraits.length) % this.portraits.length;
    this._updatePortrait();
  }

  nextPortrait() {
    if (!this.portraits.length) return;
    this.portraitIndex = (this.portraitIndex + 1) % this.portraits.length;
    this._updatePortrait();
  }

  _updatePortrait() {
    if (!this.portraits.length) return;
    const path = this.portraits[this.portraitIndex];
    if (this.previewImg) this.previewImg.src = path;
    if (this.countEl) this.countEl.textContent = `${this.portraitIndex + 1} / ${this.portraits.length}`;
  }

  update(dt) {
    const p = G.player;
    if (!p || !p.model) return;
    if (!this._drag) this.spin += dt * 0.35;
    p.rot = this.spin;
    p.group.rotation.y = this.spin;
    p.model.setLocomotion(0);
    p.model.update(dt);
  }

  refreshLabels() {
    if (this.hdrEl) this.hdrEl.textContent = G.t?.('create.header') || 'Wähle deinen Pfad';
    if (this.nameLabelEl) this.nameLabelEl.textContent = G.t?.('create.name_label') || 'Name';
    if (this.nameEl) this.nameEl.placeholder = G.t?.('create.name_placeholder') || 'Dein Name';
    if (this.portraitLabelEl) this.portraitLabelEl.textContent = G.t?.('create.avatar_label') || 'Profilbild / Avatar';
    if (this.backBtn) this.backBtn.textContent = G.t?.('create.back') || 'Zurück';
    if (this.beginBtn) this.beginBtn.textContent = G.t?.('create.begin') || 'Abenteuer beginnen';
    if (this.hintEl) this.hintEl.textContent = G.t?.('create.hint_drag') || 'Ziehen, um den Helden zu drehen';
    for (const c of CLASS_INFO) {
      const card = this.cards[c.id];
      if (card) {
        const rEl = card.querySelector('.r');
        const nEl = card.querySelector('.n');
        const dEl = card.querySelector('.d');
        if (rEl) rEl.textContent = G.t?.(`create.classes.${c.id}.res`) || c.res;
        if (nEl) nEl.textContent = G.t?.(`create.classes.${c.id}.name`) || c.name;
        if (dEl) dEl.textContent = G.t?.(`create.classes.${c.id}.desc`) || c.desc;
      }
    }
  }

  confirm() {
    const name = (this.nameEl.value || '').trim() || 'Wanderer';
    const portrait = this.portraits[this.portraitIndex] || getDefaultClassPortrait(this.cls);
    this.onConfirm?.(this.cls, name.slice(0, 20), portrait);
  }
}
