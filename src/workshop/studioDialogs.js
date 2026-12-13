// Fenster der Werkstatt: Rückfragen, Bibliothek mit gezeichneten Häusern, Bauplan-Code.
import { el } from '../ui/dom.js';
import { G } from '../core/G.js';
import { adaptCustomBlueprint } from '../worldsys/buildingBlueprints.js';
import { buildPreview } from '../worldsys/buildPreview.js';
import { buildingWorkshop as ws } from './buildingWorkshop.js';
import { buildingLibrary } from './buildingLibrary.js';
import { BLUEPRINT_CATEGORIES, serializeToShareCode, deserializeFromShareCode } from './blueprintSchema.js';
import { btn, ico, textField } from './studioKit.js';

const SHELVES = [
  ['own', 'Eigene Entwürfe', 'Was du selbst gebaut hast'],
  ['official', 'Offizielle Bauwerke', 'Die Bauwerke der Hallsteiner Meister'],
  ['starter', 'Vorlagen', 'Ein guter Anfang für eigene Häuser'],
];
const shots = new Map();   // id|Stand → Bildadresse

export class StudioDialogs {
  constructor(ui) {
    this.ui = ui;
    this.root = el('div', { class: 'bm-ask ws-ask hidden' });
    this.root.addEventListener('pointerdown', (e) => { if (e.target === this.root) this.close(); });
    this.root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    this._done = null;
    this.shelf = null;
    this.query = '';
  }

  get open() { return !this.root.classList.contains('hidden'); }

  _show(node, onclose = null) {
    this._done?.();
    this._done = onclose;
    this.root.replaceChildren(node);
    this.root.classList.remove('hidden');
    G.audio?.play?.('ui_open');
  }

  close() {
    if (!this.open) return;
    this.root.classList.add('hidden');
    this.root.replaceChildren();
    const d = this._done;
    this._done = null;
    d?.();
  }

  /** Rückfrage. buttons = [[Beschriftung, Wert, Klasse?]]; Escape und Klick daneben liefern null. */
  ask(title, text, buttons) {
    return new Promise((done) => {
      let value = null;
      const b = buttons.map(([label, v, cls]) => el('button', { type: 'button', class: `ip-btn ${cls || ''}`, text: label, onclick: () => { value = v; this.close(); } }));
      this._show(el('div', { class: 'bm-box', attrs: { role: 'alertdialog' } }, el('h3', { text: title }), el('p', { text }), el('div', {}, ...b)), () => done(value));
      b[0].focus();
    });
  }

  prompt(title, text, value, ok = 'Übernehmen') {
    return new Promise((done) => {
      let out = null;
      const f = textField('ask', value, () => {}, { max: 60 });
      const take = () => { out = f.value.trim() || null; this.close(); };
      f.addEventListener('keydown', (e) => { if (e.key === 'Enter') take(); if (e.key === 'Escape') this.close(); });
      this._show(el('div', { class: 'bm-box' }, el('h3', { text: title }), el('p', { text }), f, el('div', {}, el('button', { type: 'button', class: 'ip-btn bm-go', text: ok, onclick: take }), el('button', { type: 'button', class: 'ip-btn', text: 'Abbrechen', onclick: () => this.close() }))), () => done(out));
      f.focus(); f.select();
    });
  }

  // ---- Bibliothek ----------------------------------------------------------------------------------------------
  library() {
    if (!this.shelf) this.shelf = buildingLibrary.getUserBlueprints().length ? 'own' : 'official';
    this.grid = el('div', { class: 'ws-shelfgrid' });
    this.tabs = el('nav', { class: 'ws-shelves' });
    this.sub = el('p');
    const find = el('input', { type: 'text', class: 'bm-search-in', value: this.query, placeholder: 'Bauplan suchen', spellcheck: false });
    find.addEventListener('input', () => { this.query = find.value.trim().toLowerCase(); this._shelves(); });
    find.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.close(); });
    this._show(el('div', { class: 'ws-win', attrs: { role: 'dialog', 'aria-label': 'Bibliothek' } },
      el('header', {}, el('div', { class: 'bm-title' }, el('h2', { text: 'Bibliothek' }), this.sub), el('label', { class: 'bm-search' }, ico('search'), find), el('button', { type: 'button', class: 'bm-x', onclick: () => this.close(), attrs: { 'aria-label': 'Schließen' } }, ico('close'))),
      this.tabs, this.grid), () => { this.grid = null; });
    this._shelves();
  }

  _docs(shelf) {
    if (shelf === 'own') return buildingLibrary.getUserBlueprints().sort((a, b) => (b.metadata.updatedAt || 0) - (a.metadata.updatedAt || 0));
    if (shelf === 'official') return buildingLibrary.getOfficialBlueprints();
    return buildingLibrary.getAll().filter((b) => String(b.id).startsWith('starter_'));
  }

  _shelves() {
    if (!this.grid) return;
    this.tabs.replaceChildren(...SHELVES.map(([id, name]) => el('button', { type: 'button', class: this.shelf === id ? 'on' : '', onclick: () => { this.shelf = id; this._shelves(); this.grid.scrollTop = 0; } }, name, el('em', { text: String(this._docs(id).length) }))));
    this.sub.textContent = SHELVES.find((s) => s[0] === this.shelf)[2];
    const list = this._docs(this.shelf).filter((d) => !this.query || `${d.metadata.name} ${d.metadata.description || ''}`.toLowerCase().includes(this.query));
    this.grid.replaceChildren(...(list.length ? list.map((d) => this._card(d)) : [el('div', { class: 'bm-none' }, this.query ? 'Kein Bauplan trägt diesen Namen.' : 'Hier liegt noch nichts. Speichere einen Entwurf, dann findest du ihn an dieser Stelle wieder.')]));
  }

  _card(d) {
    const m = d.metadata, b = d.blueprint, n = b.components?.length || 0, own = this.shelf === 'own', now = ws.currentBlueprint?.id === d.id;
    const pic = el('button', { type: 'button', class: 'bm-pic', onclick: () => this.ui.openPlan(d.id), attrs: { 'aria-label': `${m.name} öffnen` } });
    this._picture(d, pic);
    const cat = BLUEPRINT_CATEGORIES.find((c) => c.id === m.category)?.name;
    const changed = !own && buildingLibrary.isOfficial(d.id) && buildingLibrary._edited(d);
    return el('article', { class: `ws-plan ${now ? 'on' : ''}` }, pic,
      el('div', { class: 'ws-plantx' }, el('h4', { text: m.name }), el('span', { text: [now ? 'Liegt auf dem Tisch' : cat, n === 1 ? '1 Bauteil' : `${n} Bauteile`, own && m.updatedAt ? new Date(m.updatedAt).toLocaleDateString('de-DE') : null].filter(Boolean).join(' · ') }), m.description ? el('p', { text: m.description }) : null),
      el('div', { class: 'ws-planbtns' },
        btn('', 'Öffnen', () => this.ui.openPlan(d.id), { cls: 'go' }),
        btn('plus', '', () => this._merge(d), { cls: 'ico', title: 'In den Entwurf einfügen', desc: 'Setzt alle Bauteile dieses Plans zusätzlich auf den Tisch.', disabled: now || !n }),
        btn('duplicate', '', () => { buildingLibrary.duplicateBlueprint(d.id); this.shelf = 'own'; this._shelves(); }, { cls: 'ico', title: own ? 'Duplizieren' : 'Als eigenen Entwurf kopieren' }),
        own ? btn('delete', '', () => this._remove(d), { cls: 'ico bad', title: 'Löschen' }) : null,
        changed ? btn('undo', '', () => this._reset(d), { cls: 'ico', title: 'Auf das Original zurücksetzen' }) : null));
  }

  _picture(d, box) {
    const key = `${d.id}|${d.metadata.updatedAt || 0}|${d.blueprint.components?.length}`;
    const put = (src) => box.replaceChildren(el('img', { src, alt: '' }));
    if (shots.has(key)) { put(shots.get(key)); return; }
    box.append(ico('house', 'bm-i ws-nopic'));
    if (!(G.renderer || ws.renderer) || !d.blueprint.components?.length) return;
    buildPreview.shoot(adaptCustomBlueprint(d), { w: 440, h: 330, wanted: () => box.isConnected }).then((c) => {
      if (!c) return;
      const src = c.toDataURL('image/webp', 0.9);
      shots.set(key, src);
      put(src);
    });
  }

  _merge(d) {
    const n = d.blueprint.components.length;
    ws._insertCopies(d.blueprint.components, { x: 0, y: ws.getActiveFloorElevation(), z: 0 });
    this.close();
    this.ui.toast(`${n} Bauteile aus „${d.metadata.name}“ eingefügt. Sie sind ausgewählt und lassen sich gemeinsam verschieben.`);
  }

  async _remove(d) {
    const yes = await this.ask('Bauplan löschen?', `„${d.metadata.name}“ verschwindet endgültig aus der Bibliothek. Bereits gebaute Häuser nach diesem Plan verlieren ihr Aussehen.`, [['Behalten', false], ['Löschen', true, 'bm-danger']]);
    if (yes) buildingLibrary.deleteBlueprint(d.id);
    this.library();
  }

  async _reset(d) {
    const yes = await this.ask('Original wiederherstellen?', `Deine Änderungen an „${d.metadata.name}“ gehen verloren.`, [['Behalten', false], ['Zurücksetzen', true, 'bm-danger']]);
    if (yes) buildingLibrary.resetOfficial(d.id);
    this.library();
  }

  // ---- Bauplan-Code --------------------------------------------------------------------------------------------
  share() {
    const doc = ws.currentBlueprint, code = serializeToShareCode(doc);
    const out = el('textarea', { class: 'ws-text area code', readOnly: true, value: code, rows: 4, spellcheck: false, onclick: (e) => e.target.select() });
    const inp = el('textarea', { class: 'ws-text area code', rows: 4, spellcheck: false, placeholder: 'EWB1:…' });
    for (const t of [out, inp]) t.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.close(); });
    const err = el('p', { class: 'ws-err' });
    const copy = btn('duplicate', 'Code kopieren', async () => {
      try { await navigator.clipboard.writeText(code); } catch (e) { out.select(); document.execCommand('copy'); }
      copy.querySelector('span').textContent = 'Kopiert';
    }, { cls: 'go' });
    this._show(el('div', { class: 'ws-win small', attrs: { role: 'dialog', 'aria-label': 'Bauplan-Code' } },
      el('header', {}, el('div', { class: 'bm-title' }, el('h2', { text: 'Bauplan-Code' }), el('p', { text: 'Ein Haus als Text: kopieren, verschicken, einfügen' })), el('button', { type: 'button', class: 'bm-x', onclick: () => this.close(), attrs: { 'aria-label': 'Schließen' } }, ico('close'))),
      el('section', {}, el('h3', { class: 'bm-grp', text: `„${doc.metadata.name}“ weitergeben` }), out, el('div', { class: 'ws-btns' }, copy)),
      el('section', {}, el('h3', { class: 'bm-grp', text: 'Einen Code einlesen' }), inp, err, el('div', { class: 'ws-btns' }, btn('import_code', 'Auf den Tisch legen', async () => {
        const res = deserializeFromShareCode(inp.value.trim());
        if (!res.success) { err.textContent = res.errors[0]; return; }
        if (!(await this.ui.leavePlan())) return;
        this.close();
        ws._adopt(res.blueprint);
        this.ui.toast(`„${res.blueprint.metadata.name}“ liegt auf dem Tisch. Speichere den Plan, um ihn zu behalten.`);
      })))));
  }
}
