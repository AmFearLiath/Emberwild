// Die Seite „Resonanzgeflecht“ (Taste N): Leinwand (src/ui/talents/weave.js) unter einem bronzenen Rahmen, dazu Kopf mit
// Pfad und Schild, Fußleiste (Legende, Wirkung, Lösen, Zoom), Karte am Knoten und Wirkungsliste.
// Bedienung: Klick = ein Rang · Rechtsklick = einen Rang zurück, solange die Seite seit dem Lernen offen ist · Ziehen und
// Rad = bewegen und zoomen · Schild eines Strangs = heranholen · N / Esc / × schließt. Das Spiel steht solange still.
// Das Abzeichen mit freien Punkten an der Leiste (src/ui/talents/badge.js) öffnet sie auch.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { ROW_REQ, FOREIGN_REQ, TALENT_BY_ID, pointsBelow, branchPoints, talentName, talentDesc, talentLore, branchName, branchBlurb } from '../data/talents.js';
import { TALENT_TEXT } from '../data/text/talents.js';
import { formatStat } from '../data/items/stats.js';
import { SKILL_BY_ID } from '../data/classes.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';
import { emblemURL } from './talents/emblems.js';
import { WeaveView } from './talents/weave.js';
import { TalentBadge } from './talents/badge.js';

const t = (k, p) => G.t(`talents.${k}`, p) ?? k;
const skillName = (id) => G.t(`skills.${id}.name`) || SKILL_BY_ID[id]?.name || id;
const statLines = (stats) => Object.entries(stats).map(([k, v]) => formatStat(k, v, skillName));
const num = (v) => v.toLocaleString(G.i18n?.getLocale?.() === 'en' ? 'en-US' : 'de-DE');

export class TalentPanel {
  init() {
    injectPanelCSS();
    loadCSS('talents-panel', './src/ui/styles/talents.css?v=2');
    setArtVars();
    this.hover = null;
    this.fresh = {};             // seit dem Öffnen gelernte Ränge: nur die darf man mit Rechtsklick zurücknehmen
    this.cv = el('canvas', { class: 'tw-canvas' });
    this.weave = new WeaveView(this.cv);
    this.build();
    G.ui.register('talents', {
      el: this.el, modal: true, pauses: true,
      onOpen: () => this.onOpen(),
      onClose: () => { document.documentElement.classList.remove('weave-open'); this.setHover(null); this.fresh = {}; this.confirmEl.classList.add('hidden'); G.audio?.play('ui_close'); },
    });
    this.badge = new TalentBadge();
    this.badge.init();
    G.events.on('talents:changed', () => { this.refresh(); this.badge.refresh(); });
    G.events.on('player:levelup', () => { this.badge.refresh(true); this.refresh(); this._levelToast(); });
    G.events.on('locale:changed', () => { const open = G.ui.isOpen('talents'); this.build(); if (open) this.onOpen(); });
    G.events.on('state:changed', ({ to }) => { if (to === 'menu' && G.ui.isOpen('talents')) G.ui.close('talents'); this.badge.refresh(); });
    G.events.on('player:death', () => G.ui.close('talents'));
    window.addEventListener('resize', () => { if (G.ui.isOpen('talents')) this.layout(); });
  }

  // ------------------------------------------------------------------------------------------------ Aufbau
  build() {
    const btn = (key, cls, fn, title) => el('button', { class: `ip-btn ${cls}`, text: t(key), title: title ? t(title) : '', onclick: fn });
    const zoom = (txt, title, fn) => el('button', { class: 'tw-zoom', text: txt, title: t(title), onclick: fn });
    if (!this.el) this.el = el('div', { id: 'talent-weave', class: 'interactive hidden' });
    clear(this.el);
    this.pathEl = el('div', { class: 'tw-path' });
    this.ptsEl = el('div', { class: 'tw-pts' });
    this.msgEl = el('div', { class: 'tw-msg' });
    this.tip = el('div', { class: 'tw-tip hidden' });
    this.fxEl = el('div', { class: 'tw-effects hidden' });
    this.confirmEl = el('div', { class: 'tw-confirm hidden' });
    this.fxBtn = btn('effects', 'tw-fxbtn', () => this.toggleEffects());
    this.respecBtn = btn('respec', 'tw-respec', () => this.askRespec(), 'respecTip');
    const leg = (cls, key) => el('span', { class: 'tw-leg' }, el('i', { class: cls }), t(key));
    this.stage = el('div', { class: 'tw-stage' }, this.cv);
    this.el.append(this.stage,
      el('div', { class: 'tw-head' }, this.pathEl,
        el('div', { class: 'tw-title' }, el('div', { class: 'fl l' }), el('div', { class: 'plaque', text: t('title') }), el('div', { class: 'fl' })), this.ptsEl),
      this.msgEl,
      el('div', { class: 'tw-foot' },
        el('div', { class: 'tw-legend' }, leg('round', 'legStat'), leg('hex', 'legMod'), leg('dia', 'legCross'), leg('oct', 'legSeal')),
        el('div', { class: 'tw-acts' }, this.fxBtn, this.respecBtn, zoom('−', 'zoomOut', () => this.zoom(0.8)), zoom('⤢', 'zoomFit', () => this.weave.fit()), zoom('+', 'zoomIn', () => this.zoom(1.25)))),
      el('div', { class: 'tw-frame' }),
      el('button', { class: 'ip-close tw-close', text: '×', title: t('close'), onclick: () => G.ui.close('talents') }),
      this.fxEl, this.tip, this.confirmEl);
    if (!this._bound) this.bind();
  }

  bind() {
    this._bound = true;
    const cv = this.cv;
    let down = null;
    const at = (e) => { const r = cv.getBoundingClientRect(), k = cv.clientWidth / Math.max(1, r.width); return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; };
    cv.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; const p = at(e); down = { ...p, moved: false, lx: p.x, ly: p.y }; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* künstliche Zeiger */ } });
    cv.addEventListener('pointermove', (e) => {
      const p = at(e);
      if (down) {
        if (!down.moved && Math.hypot(p.x - down.x, p.y - down.y) > 5) { down.moved = true; this.setHover(null); cv.classList.add('drag'); }
        if (down.moved) { this.weave.pan(p.x - down.lx, p.y - down.ly); down.lx = p.x; down.ly = p.y; return; }
      }
      this.setHover(this.weave.hit(p.x, p.y));
    });
    const up = (e) => {
      if (!down) return;
      const d = down; down = null; cv.classList.remove('drag');
      if (d.moved || e.type === 'pointercancel') return;
      const p = at(e), h = this.weave.hit(p.x, p.y);
      this.setHover(h);
      if (h?.kind === 'node') this.learn(h.node);
      else if (h?.kind === 'branch') { G.audio?.play('ui_click'); this.weave.focus(h.id); this.setHover(null); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!down) this.setHover(null); });
    cv.addEventListener('contextmenu', (e) => { e.preventDefault(); const p = at(e), h = this.weave.hit(p.x, p.y); if (h?.kind === 'node') this.unlearn(h.node); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); const p = at(e); this.weave.zoomAt(p.x, p.y, Math.exp(-Math.sign(e.deltaY) * 0.16)); this.setHover(null); }, { passive: false });
  }

  onOpen() {
    G.audio?.play('ui_open');
    document.documentElement.classList.add('weave-open');
    this.fresh = {};
    this.weave.setTree(G.talents.cls, G.talents.tree());
    this.msgEl.textContent = '';
    this.weave.open();
    this.layout();
    this.refresh();
  }

  layout() {
    const w = this.el.clientWidth || window.innerWidth, h = this.el.clientHeight || window.innerHeight;
    this.weave.resize(w, h, Math.min(2, window.devicePixelRatio || 1), { t: 68, b: 54, l: 12, r: 12 });
  }
  zoom(f) { const v = this.weave.view; this.weave.zoomAt(v.cx, v.cy, f); }

  // ------------------------------------------------------------------------------------------------ Lernen
  learn(n) {
    const T = G.talents, chk = T.canLearn(n.id);
    if (!chk.ok) { G.audio?.play('ui_error'); this.message(T.reason(chk)); return; }
    if (!T.learn(n.id)) return;
    this.fresh[n.id] = (this.fresh[n.id] || 0) + 1;
    this.weave.pulse(n);
    this.message('');
    this.showTip();
  }
  unlearn(n) {
    const T = G.talents;
    if (!T.rank(n.id)) return;
    if (!(this.fresh[n.id] > 0)) { G.audio?.play('ui_error'); this.message(t('onlyFresh')); return; }
    const chk = T.canUnlearn(n.id);
    if (!chk.ok) { G.audio?.play('ui_error'); this.message(T.reason(chk)); return; }
    T.unlearn(n.id);
    this.fresh[n.id]--;
    G.audio?.play('ui_click');
    this.message('');
    this.showTip();
  }

  askRespec() {
    const T = G.talents, n = T.spent();
    if (!n) { G.audio?.play('ui_error'); this.message(t('nothing')); return; }
    const c = G.economy ? G.economy.respecCost() : 0;
    clear(this.confirmEl);
    this.confirmEl.append(el('div', { class: 'tw-box' },
      el('h3', { text: t('respecTitle') }), el('p', { text: t('respecMsg', { n }) }), el('p', { class: 'cost', text: c > 0 ? t('respecCost', { gold: num(c), have: num(G.character?.gold || 0) }) : t('respecFree') }),
      el('div', { class: 'row' },
        el('button', { class: 'ip-btn', text: t('respecYes'), onclick: () => this.doRespec() }),
        el('button', { class: 'ip-btn', text: t('respecNo'), onclick: () => this.confirmEl.classList.add('hidden') }))));
    this.confirmEl.classList.remove('hidden');
  }
  doRespec() {
    const r = G.economy ? G.economy.respec() : { ok: true, n: G.talents.respec() };
    this.confirmEl.classList.add('hidden');
    if (!r.ok) { if (r.reason) this.message(r.reason); return; }
    this.fresh = {};
    this.weave.open();
    this.message(t('respecDone', { n: r.n }));
  }

  message(txt) { if (txt) this.msgEl.textContent = txt; this.msgEl.classList.toggle('on', !!txt); this._msgT = txt ? 4.5 : 0; }

  // ------------------------------------------------------------------------------------------------ Anzeige
  refresh() {
    if (!G.ui.isOpen('talents') || !G.character) return;
    const T = G.talents;
    this.weave.setTree(T.cls, T.tree());
    this.story = T.story();
    this.states = new Map(T.tree().nodes.map((n) => [n.id, T.state(n.id)]));
    this.mems = T.memories();
    this.pathEl.replaceChildren(el('b', { text: G.t(`create.classes.${T.cls}.name`) || T.cls }), el('span', { text: t('level', { n: T.level }) }));
    this.ptsEl.replaceChildren(el('span', { text: t('spent', { spent: T.spent(), total: T.total() }) }));
    this.respecBtn.disabled = !T.spent();
    if (!this.fxEl.classList.contains('hidden')) this.renderEffects();
    if (this.hover) this.showTip();
  }

  toggleEffects(on = this.fxEl.classList.contains('hidden')) { this.fxEl.classList.toggle('hidden', !on); this.fxBtn.classList.toggle('on', on); if (on) this.renderEffects(); }
  renderEffects() {
    const T = G.talents, fx = T.effects(), mem = T.memoryStats(), E = this.fxEl;
    clear(E);
    const part = (title, lines) => { if (lines.length) E.append(el('div', { class: 'ip-h', text: title }), ...lines); };
    part(t('fxStats'), statLines(fx.stats).map((s) => el('div', { class: 'st', text: s })));
    part(t('fxMods'), T.tree().nodes.filter((n) => (n.mod || n.grants) && T.rank(n.id)).map((n) => el('div', { class: 'md' }, el('img', { src: emblemURL(n, 72) }), el('div', {}, el('b', { text: talentName(n) }), el('span', { text: talentDesc(n) })))));
    part(t('fxMem'), statLines(mem).map((s) => el('div', { class: 'st mem', text: s })));
    if (!E.childNodes.length) E.append(el('div', { class: 'none', text: t('fxNone') }));
  }

  setHover(h) {
    const key = h ? `${h.kind}:${h.node?.id || h.id || ''}` : '';
    if (key === this._hk) return;
    this._hk = key; this.hover = h;
    this.cv.style.cursor = h && (h.kind === 'node' || h.kind === 'branch') ? 'pointer' : '';
    if (h?.kind === 'node') G.audio?.play('ui_hover');
    this.showTip();
  }

  showTip() {
    const h = this.hover, D = this.tip;
    if (!h) { D.classList.add('hidden'); return; }
    clear(D);
    const add = (cls, text) => D.append(el('div', { class: cls, text }));
    if (h.kind === 'node') this._nodeTip(h.node, D, add);
    else if (h.kind === 'memory') {
      const m = this.mems.find((q) => q.id === h.id), x = TALENT_TEXT[G.i18n?.getLocale?.()]?.[m.id] || TALENT_TEXT.de[m.id];
      D.append(el('div', { class: 'hd plain' }, el('div', {}, el('b', { text: x[0] }), el('span', { text: t('memory') }))));
      if (m.lit) { add('lore', x[1]); for (const s of statLines(m.stats)) add('eff on', s); } else { for (const s of statLines(m.stats)) add('eff', s); add('need', x[2] + (m.of ? ` (${m.have}/${m.of})` : '')); }
    } else if (h.kind === 'core') {
      const T = G.talents;
      D.append(el('div', { class: 'hd plain' }, el('div', {}, el('b', { text: t('core') }), el('span', { text: t('spent', { spent: T.spent(), total: T.total() }) }))));
      add('lore', t('coreLore')); add('hint', t('coreHint'));
    } else {
      const f = h.id === 'foreign';
      D.append(el('div', { class: 'hd plain' }, el('div', {}, el('b', { text: f ? t('veil') : branchName(h.id) }), el('span', { text: f ? t('veilSub') : t('inBranch', { n: branchPoints(G.talents.cls, G.talents.alloc, h.id) }) }))));
      add('lore', f ? t('veilLore') : branchBlurb(h.id));
      if (f) add(this.story.has('vaelith') ? 'hint' : 'need', this.story.has('vaelith') ? t('veilOpen', { n: FOREIGN_REQ }) : t('why.story'));
      add('hint', t('focusHint'));
    }
    D.classList.remove('hidden');
    this.placeTip();
  }

  _nodeTip(n, D, add) {
    const T = G.talents, rank = T.rank(n.id), state = this.states.get(n.id), chk = T.canLearn(n.id);
    const kind = t(`kind.${n.kind}`), where = n.kind === 'cross' ? n.branches.map((b) => branchName(b)).join(' · ') : n.kind === 'foreign' ? t('veil') : branchName(n.branch);
    D.style.setProperty('--c', this.weave.colorOf(n));
    D.append(el('div', { class: `hd ${n.kind}` }, el('img', { src: emblemURL(n, 128), draggable: false }), el('div', {}, el('b', { text: talentName(n) }), el('span', { text: `${kind} · ${where}` }))));
    const per = (r) => statLines(Object.fromEntries(Object.entries(n.perRank).map(([k, v]) => [k, v * r])));
    if (n.kind === 'stat') {
      add('rank', t('rank', { n: rank, max: n.maxRank }));
      if (rank) for (const s of per(rank)) add('eff on', s);
      if (rank < n.maxRank) for (const s of per(rank + 1)) D.append(el('div', { class: 'eff next' }, el('i', { text: rank ? t('next') : t('first') }), s));
    } else {
      add(`eff${rank ? ' on' : ''}`, talentDesc(n));
      const u = SKILL_BY_ID[n.skill]?.unlock;
      if (u > T.level) add('warn', t('skillAt', { skill: skillName(n.skill), n: u }));
      if (n.kind === 'seal' && !rank && state !== 'sealed') add('warn', t('excludes', { name: talentName(TALENT_BY_ID[n.excludes[0]]) }));
    }
    add('lore', talentLore(n));
    if (state === 'maxed') add('act done', t('mastered'));
    else if (chk.ok) add('act', t('clickLearn'));
    else add('need', T.reason(chk));
    if (this.fresh[n.id] > 0) add('hint', t('rightClick'));
  }

  placeTip() {
    const h = this.hover, D = this.tip, V = this.weave;
    if (!h || D.classList.contains('hidden')) return;
    const W = this.el.clientWidth, H = this.el.clientHeight, w = D.offsetWidth, hh = D.offsetHeight;
    const p = h.kind === 'node' ? V.screenOf(h.node.pos) : h.kind === 'core' ? V.screenOf({ x: 0, y: 0 }) : V.screenOf(h.pos);
    const r = (h.kind === 'node' ? V.radiusOf(h.node) : h.kind === 'branch' ? V.plaqueW / 2 * V.cam.z : h.kind === 'core' ? 60 * V.cam.z : 14) + 12;
    let x = p.x + r; if (x + w > W - 18) x = p.x - r - w;
    if (x < 16) x = Math.max(16, Math.min(W - w - 16, p.x - w / 2));
    const y = Math.max(62, Math.min(H - hh - 54, p.y - hh / 2));
    D.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  _levelToast() {
    if (G.state !== 'playing') return;
    const p = G.talents.points();
    if (p > 0) setTimeout(() => G.ui.toast(t('levelToast', { n: p, key: this._key() }), 3.5), 900);
  }
  _key() { return (G.settings?.data?.keybinds?.talents?.[0] || 'KeyN').replace(/^Key/, '').replace(/^Digit/, ''); }

  // ------------------------------------------------------------------------------------------------ jedes Bild
  update(dt = 0.016) {
    const inp = G.input;
    if (inp && inp.pressed('talents')) {
      if (G.ui.isOpen('talents')) { inp.consume('talents'); G.ui.close('talents'); }
      else if (G.state === 'playing' && !G.ui.anyModalOpen() && G.character) { inp.consume('talents'); G.ui.open('talents'); }
    }
    this.badge.update();
    if (!G.ui.isOpen('talents') || !this.states) return;
    if (this._msgT > 0 && (this._msgT -= dt) <= 0) this.msgEl.classList.remove('on');
    const T = G.talents, cls = T.cls, alloc = T.alloc;
    this.weave.draw(Math.min(0.05, dt), {
      alloc, points: T.points(), hover: this.hover, memories: this.mems, vaelith: this.story.has('vaelith'),
      state: (id) => this.states.get(id), gate: (b, row) => pointsBelow(cls, alloc, b, row) >= ROW_REQ[row], branchPoints: (b) => branchPoints(cls, alloc, b),
      names: { foreign: t('veil'), free: t('free') },
    });
    this.placeTip();
  }
}
