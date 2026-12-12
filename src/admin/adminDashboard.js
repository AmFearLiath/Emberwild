// Verwaltung (F9 im Spiel, admin.html ohne Spiel): Rahmen mit Seitenleiste, Kopf, Suche und Seiten.
// Was es gibt, steht in registry.js; Bausteine in kit.js; Aussehen in ui/styles/admin.css.
// Neue Seite anlegen: documents/verwaltung/ADMIN_HANDBUCH.md
//
//   G.admin.toggle(an?) · .go('akten', 'wenzelsLampe') · .open · .isStandalone      switchTab(alterName) gibt es weiter
import { G } from '../core/G.js';
import { authManager } from '../auth/authManager.js';
import { loadCSS } from '../ui/dom.js';
import { GROUPS, PAGES, PAGE, ALIAS, SOURCES } from './registry.js';
import { startLog } from './log.js';
import { el, add, clear, icon, button, empty, ask } from './kit.js';

const ROLES = { admin: 'Leitung', editor: 'Gestaltung', builder: 'Baumeister', moderator: 'Moderation', player: 'Spieler' };

export class AdminDashboard {
  constructor() {
    this.open = false;
    this.isStandalone = false;
    this.root = null;
    this.page = null;            // { id, mod, el }
    this.mods = new Map();       // id → geladenes Seitenmodul
  }

  init({ standalone = false } = {}) {
    this.isStandalone = standalone;
    startLog();
    window.addEventListener('keydown', (e) => this._key(e), true);
    if (standalone) {
      window.addEventListener('hashchange', () => this._fromHash());
      this.toggle(true);
    }
  }

  /** Öffnen und schließen. Ohne Spiel gibt es kein Schließen, nur den Weg zum Spiel. */
  toggle(force) {
    const next = force ?? !this.open;
    if (next === this.open) return;
    if (!next && this.isStandalone) return;
    if (next && !authManager.isAdmin() && !authManager.isEditor()) { G.ui?.toast?.('Die Verwaltung ist Konten mit Leitungs- oder Gestaltungsrechten vorbehalten.', 3); return; }
    this.open = next;
    if (next) {
      this._build();
      this.root.hidden = false;
      if (this.isStandalone && location.hash.length > 1) this._fromHash(); else this.go(this.page?.id || 'uebersicht', null, true);
    } else { this._leave(); this.root.hidden = true; }
    G.audio?.play?.(next ? 'ui_open' : 'ui_close');
  }

  // ------------------------------------------------------------------------------------------------ Rahmen
  _build() {
    if (this.root) { this._nav(); return; }
    loadCSS('admin-module', 'src/ui/styles/adminDashboard.css?v=182');
    loadCSS('admin-werkstatt', 'src/ui/styles/workshop.css?v=178');
    loadCSS('admin', 'src/ui/styles/admin.css?v=2');      // zuletzt: überschreibt die älteren
    this.nav = el('nav', { class: 'adm-nav', attrs: { 'aria-label': 'Bereiche' } });
    this.head = el('header', { class: 'adm-head' });
    this.body = el('main', { class: 'adm-main' });
    this.root = el('div', { class: 'adm', hidden: true },
      el('aside', { class: 'adm-side' },
        el('div', { class: 'adm-brand' }, el('b', { text: 'Emberwild' }), el('span', { text: 'Verwaltung' })),
        el('button', { class: 'adm-find', type: 'button', onclick: () => this.palette() }, icon('search'), el('span', { text: 'Suchen' }), el('kbd', { text: 'Strg K' })),
        this.nav,
        this.who = el('div', { class: 'adm-who' })),
      el('div', { class: 'adm-col' }, this.head, this.body));
    document.body.append(this.root);
    this._nav();
  }

  _nav() {
    clear(this.nav);
    for (const g of GROUPS) {
      const list = PAGES.filter((p) => p.group === g.id && (!p.when || p.when()));
      if (!list.length) continue;
      add(this.nav, g.title && el('h2', { text: g.title }), list.map((p) => el('button', { type: 'button', class: 'adm-link', dataset: { id: p.id }, onclick: () => this.go(p.id) }, icon(p.icon), el('span', { text: p.title }))));
    }
    const u = authManager.getCurrentUser(), name = u?.discord?.globalName || u?.username || 'Niemand';
    clear(this.who);
    add(this.who, el('button', { type: 'button', class: 'adm-user', title: 'Namen ändern', onclick: () => this._rename(u) }, el('i', { text: name[0].toUpperCase() }), el('span', {}, el('b', { text: name }), el('small', { text: ROLES[u?.role] || 'Gast' }))),
      this.isStandalone ? el('a', { class: 'adm-btn', href: 'index.html' }, icon('play'), el('span', { text: 'Zum Spiel' })) : button('Zurück ins Spiel', () => this.toggle(false), { icon: 'play' }));
  }

  async _rename(u) {
    if (!u) return;
    const n = await ask('Benutzernamen ändern', 'Unter diesem Namen erscheinst du in Verwaltung und Protokoll.', { input: u.username, yes: 'Speichern' });
    if (!n || n === u.username) return;
    u.username = n; authManager._saveUsers?.(); authManager._saveSession?.();
    G.events?.emit?.('user:updated', u); this._nav(); this._mark();
  }

  // ------------------------------------------------------------------------------------------------ Seiten
  _fromHash() {
    const [id, ...rest] = decodeURIComponent(location.hash.slice(1)).split('/');
    this.go(PAGE[id] ? id : 'uebersicht', rest.join('/') || null, true);
  }
  _leave() { if (!this.page) return; try { this.page.off?.(); this.page.mod?.unmount?.(); } catch (e) { console.error('[verwaltung]', e); } this.page.mod = null; }
  _mark() { for (const b of this.nav.querySelectorAll('.adm-link')) { const on = b.dataset.id === this.page?.id; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); } }

  /** Seite öffnen; param geht an die Seite (ctx.param oder open(param), wenn sie schon offen ist). */
  async go(id, param = null, replace = false) {
    const p = PAGE[ALIAS[id] || id];
    if (!p) return;
    if (p.run) { p.run(); return; }
    if (!this.open) { this.toggle(true); if (!this.open) return; }
    if (this.page?.id === p.id && this.page.mod && param != null && this.page.mod.open) { this.page.mod.open(param); this.address(param); return; }
    this._leave();
    const run = this.page = { id: p.id, mod: null };
    this._mark();
    this.root.classList.remove('nav-open');
    const acts = el('div', { class: 'adm-acts' });
    clear(this.head);
    add(this.head, button('', () => this.root.classList.toggle('nav-open'), { icon: 'menu', title: 'Bereiche', quiet: true }), el('div', { class: 'adm-ttl' }, el('h1', { text: p.title }), el('p', { text: p.sub || '' })), acts,
      !this.isStandalone && button('', () => this.toggle(false), { icon: 'close', title: 'Schließen (Esc)', quiet: true }));
    clear(this.body);
    const host = el('div', { class: `adm-page adm-p-${p.id}` });
    this.body.append(host); this.body.scrollTop = 0;
    this.address(param, replace);
    try {
      let mod = this.mods.get(p.id);
      if (!mod) { host.append(el('div', { class: 'adm-wait', text: 'Lädt …' })); mod = (await p.load()).default; this.mods.set(p.id, mod); if (this.page !== run) return; clear(host); }
      run.mod = mod;
      // Was mount() zurückgibt, wird beim Verlassen aufgerufen
      const off = await mod.mount(host, { shell: this, param, go: (...a) => this.go(...a), actions: (...k) => { clear(acts); add(acts, ...k); }, address: (x) => this.address(x, true), ingame: !!G.world?.current?.built });
      if (typeof off === 'function') { if (this.page === run) run.off = off; else off(); }
    } catch (e) {
      console.error(`[verwaltung] ${p.id}`, e);
      clear(host); host.append(empty('Diese Seite ließ sich nicht öffnen', e.message, button('Noch einmal versuchen', () => { this.mods.delete(p.id); this.page = null; this.go(p.id, param); })));
    }
  }
  /** Adresse mitführen (nur admin.html), damit man eine Stelle verlinken kann. */
  address(param = null, replace = false) {
    if (!this.isStandalone || !this.page) return;
    const h = `#${this.page.id}${param ? `/${encodeURIComponent(param)}` : ''}`;
    if (location.hash !== h) history[replace ? 'replaceState' : 'pushState'](null, '', h);
  }
  /** Frühere Schnittstelle. */
  switchTab(id) { return this.go(id); }

  // ------------------------------------------------------------------------------------------------ Suche und Tasten
  _key(e) {
    if (e.key === 'F9' || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a')) { e.preventDefault(); this.toggle(); return; }
    if (!this.open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); this.palette(); return; }
    if (e.key !== 'Escape' || this.root.querySelector('dialog[open]')) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const drawer = this.root.querySelector('#user-edit-drawer');
    if (drawer && getComputedStyle(drawer).display !== 'none') drawer.style.display = 'none'; else this.toggle(false);
  }

  /** Sprungsuche über alle Seiten und Einträge (registry.js SOURCES). */
  async palette() {
    if (this.root.querySelector('.adm-pal')) return;
    const all = PAGES.filter((p) => !p.when || p.when()).map((p) => ({ kind: 'Seite', title: p.title, sub: p.sub, words: p.words, go: [p.id] }));
    const list = el('div', { class: 'hits' }), inp = el('input', { class: 'adm-input', placeholder: 'Seite, Quest, Figur oder Gegenstand', attrs: { 'aria-label': 'Suchen' } });
    const d = el('dialog', { class: 'adm-dialog adm-pal' }, inp, list);
    let hits = [], at = 0;
    const draw = () => {
      const q = inp.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const rank = (x) => { const t = x.title.toLowerCase(), w = `${t} ${x.go[1] || ''} ${x.words || ''}`.toLowerCase(); return q.every((s) => w.includes(s)) ? (t.startsWith(q[0] || '') ? 0 : t.includes(q[0] || '') ? 1 : 2) : 9; };
      hits = (q.length ? all.map((x) => [rank(x), x]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, x]) => x) : all.filter((x) => x.kind === 'Seite')).slice(0, 40);
      at = Math.min(at, Math.max(0, hits.length - 1));
      clear(list);
      hits.forEach((x, i) => list.append(el('button', { type: 'button', class: i === at ? 'on' : '', onclick: () => { d.close(); this.go(...x.go); } }, el('b', { text: x.title }), el('span', { text: x.sub || '' }), el('em', { text: x.kind }))));
      if (!hits.length) list.append(el('p', { text: 'Nichts gefunden.' }));
      list.children[at]?.scrollIntoView?.({ block: 'nearest' });
    };
    inp.addEventListener('input', () => { at = 0; draw(); });
    d.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1); draw(); } else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); d.close(); this.go(...hits[at].go); }
    });
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    this.root.append(d); d.showModal(); inp.focus(); draw();
    for (const s of SOURCES) s().then((l) => { all.push(...l); if (d.open && inp.value) draw(); }).catch((e) => console.error('[verwaltung] Suche', e));
  }
}

export const adminDashboard = new AdminDashboard();
