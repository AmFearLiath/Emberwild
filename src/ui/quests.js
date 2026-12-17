import { FIELD_NOTES } from '../data/campaign.js';
// Die Chronik (Fenster 'quests', Taste J): bronzener Rahmen, links die Kapitel, daneben jede Aufgabe als Knoten an einem
// Faden, rechts ein Pergamentblatt mit getuschter Landschaft, Auftraggeber, Zielen am Faden und Belohnungen.
// Kapitel: Saga (Hauptgeschichte) · Aufgaben (Dorf und Provinz) · Erzählungen (src/quests/sagas) · Bruchstücke und Ansehen.
// Tasten im Fenster: Pfeile hoch/runter wechseln den Eintrag, links/rechts das Kapitel. Bilder: src/ui/journal/art.js.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { QUESTS } from '../data/text/quests.js';
import { NPCS } from '../data/text/dialogue.js';
import { THREADS } from '../quests/sagas/threads.js';
import { BONDS, MAX_ACTIVE } from '../quests/sagas/runtime.js';
import { PACK_BY_ID } from '../quests/packs/index.js';
import { provinceById } from '../data/worldIndex.js';
import { placeOf } from '../data/regions.js';
import { questProvinceLabel } from '../quests/worldRouter.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';
import { coinURL } from './inventory/art.js';
import { parchmentURL, deckleURL, vignetteURL, drawPortrait, glyph } from './journal/art.js';

const T = (k, p) => G.t?.(`quests_ui.${k}`, p) ?? k;
const S = (k, d) => G.t?.(`saga.${k}`) || d;
const num = (v) => Number(v).toLocaleString(G.i18n?.getLocale?.() === 'en' ? 'en-US' : 'de-DE');
const CHAPTERS = [['main', 'saga'], ['side', 'tasks'], ['tales', 'tales'], ['frags', 'frags']];
const PART_TWO = 11;     // ab dieser Hauptaufgabe: „Die vergessene Vergangenheit“
const qt = (q) => G.t?.(`quests.${q.id}.title`) || q.title;

/** Belohnungen als Karten; auch für das Gesprächsfenster. */
export function rewardCards(rw = {}) {
  const out = [];
  const card = (cls, big, small, art) => out.push(el('div', { class: `jr-rw ${cls}` }, art, el('div', {}, el('b', { text: big }), el('span', { text: small }))));
  if (rw.xp) card('xp', num(rw.xp), G.t?.('common.xp') || 'Erfahrung', el('i', { class: 'orb' }));
  if (rw.gold) card('gold', num(rw.gold), G.t?.('common.gold') || 'Gold', el('img', { src: coinURL() }));
  for (const k of ['stone', 'iron', 'essence', 'food', 'wood']) if (rw[k]) card('mat', num(rw[k]), T('mat_' + k), el('i', { class: 'crate' }));
  if (rw.settlementMorale) card('mat', `+${rw.settlementMorale}`, T('mat_morale'), el('i', { class: 'crate' }));
  if (rw.item) card('item r-' + (rw.item.rarity || 'rare'), G.t?.(`item.slots.${rw.item.slot}`) || T('item'), T('rar_' + (rw.item.rarity || 'rare')), el('i', { class: 'gem' }));
  if (rw.unlocksNpc) card('npc', NPCS[rw.unlocksNpc]?.name || rw.unlocksNpc, T('joins'), el('i', { class: 'orb' }));
  return el('div', { class: 'jr-rws' }, ...out);
}

export class QuestLog {
  init() {
    loadCSS('quests', './src/ui/styles/quests.css?v=4');
    injectPanelCSS(); setArtVars();
    this.sel = null; this.chap = 'main'; this.memo = {};
    this.railEl = el('div', { class: 'jr-rail' });
    this.listEl = el('div', { class: 'jr-list' });
    this.pageEl = el('div', { class: 'jr-page' });
    this.whoEl = el('div', { class: 'jr-who' });
    this.diffEl = el('button', { class: 'jr-diff', dataset: { diffBtn: '1' }, onclick: () => G.ui.open('difficulty') });
    this.plaque = el('div', { class: 'plaque' });
    this.el = el('div', { id: 'quests', class: 'interactive' },
      el('div', { class: 'jr-frame' }),
      el('div', { class: 'jr-head' }, this.whoEl,
        el('div', { class: 'jr-title' }, el('div', { class: 'fl l' }), this.plaque, el('div', { class: 'fl' })), this.diffEl),
      el('div', { class: 'jr-body' }, this.railEl, this.listEl, el('div', { class: 'jr-sheet' }, this.pageEl)),
      el('button', { class: 'ip-close jr-close', text: '×', onclick: () => G.ui.close('quests') }));
    G.ui.register('quests', {
      el: this.el, modal: true, pauses: true,
      onOpen: (id) => {
        // die Bilder entstehen erst beim ersten Öffnen
        const R = document.documentElement.style;
        if (!this._art) { this._art = true; R.setProperty('--jr-paper', `url(${parchmentURL()})`); R.setProperty('--jr-deckle', `url(${deckleURL()})`); }
        document.documentElement.classList.add('weave-open');
        G.audio?.play('ui_open');
        this.start(id);
      },
      onClose: () => { document.documentElement.classList.remove('weave-open'); G.audio?.play('ui_close'); },
    });
    G.ui.questLog = this;
    const again = () => { if (G.ui.isOpen('quests')) this.render(); };
    G.events.on('quest:updated', again); G.events.on('quest:completed', again); G.events.on('locale:changed', again);
    window.addEventListener('keydown', (e) => this._key(e));
  }

  /** Key J (called every frame by the quest HUD update). */
  handleInput() {
    const inp = G.input;
    if (!inp || !inp.pressed('quests')) return;
    if (G.ui.isOpen('quests')) { inp.consume('quests'); G.ui.close('quests'); return; }
    if (G.state === 'playing' && G.character) { inp.consume('quests'); G.ui.open('quests'); }
  }

  _key(e) {
    if (!G.ui.isOpen('quests') || G.ui.isOpen('difficulty')) return;
    const v = { ArrowUp: -1, ArrowDown: 1 }[e.key], h = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (v) {
      const ids = this._rows.filter((r) => !r.locked).map((r) => r.id), i = ids.indexOf(this.sel);
      const n = ids[Math.max(0, Math.min(ids.length - 1, i + v))];
      if (n && n !== this.sel) this.pick(n);
    } else if (h) {
      const i = CHAPTERS.findIndex(([c]) => c === this.chap);
      this.chapter(CHAPTERS[(i + h + CHAPTERS.length) % CHAPTERS.length][0]);
    } else return;
    e.preventDefault(); e.stopPropagation();
  }

  // ------------------------------------------------------------------------------------------ Auswahl
  _chapOf(id) {
    if (!id) return null;
    const d = G.sagas?.data;
    if (id === 'sagaThreads' || id === 'bonds' || THREADS[id]) return 'frags';
    if (d && (d.active.some((s) => s.id === id) || d.log.some((l) => l.id === id))) return 'tales';
    if (id.startsWith('prov:')) return 'side';
    return QUESTS.find((q) => q.id === id)?.kind || null;
  }

  /** Beim Öffnen: das Verfolgte zeigen, sonst die laufende Hauptaufgabe. */
  start(id) {
    const want = id || G.sagas?.tracked || G.quests?.focus()?.id;
    this.chap = this._chapOf(want) || 'main';
    this.sel = want && want !== 'sagaThreads' ? want : null;
    this.render(true);
  }
  pick(id) { this.sel = id; this.memo[this.chap] = id; G.audio?.play('ui_click'); this.render(true); }
  chapter(c) { if (c === this.chap) return; this.chap = c; this.sel = this.memo[c] || null; G.audio?.play('ui_click'); this.render(true); }

  // ------------------------------------------------------------------------------------------ Einträge je Kapitel
  /** [{id, st: done|active|available|locked, title, sub, tracked, group}] */
  rows(chap) {
    const Q = G.quests, d = G.sagas?.data, out = [], focus = !G.sagas?.tracked && Q.focus()?.id;
    const quest = (q, group) => {
      const st = Q.state(q.id), act = st === 'active', o = act && Q.objective(q.id);
      out.push({ id: q.id, st, group, locked: st === 'locked', title: st === 'locked' ? T('hidden') : qt(q), tracked: act && focus === q.id,
        sub: act ? (o && (G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text)) : st === 'available' ? NPCS[q.giver]?.name : '' });
    };
    if (chap === 'main') for (const q of QUESTS.filter((x) => x.kind === 'main').sort((a, b) => a.order - b.order)) { if (q.pack && Q.state(q.id) === 'locked') continue; quest(q, G.packs?.chapter(q.id) || T(q.order < PART_TWO ? 'part_one' : 'part_two')); }
    if (chap === 'side') {
      let prov = [];
      try { prov = G.world?.id === 'province' ? G.provinceQuests?.getActiveRows?.() || [] : []; } catch (e) { prov = []; }
      for (const r of prov) out.push({ id: r.id, st: 'active', group: T('province'), title: r.title.replace(/^[^\p{L}]+/u, ''), sub: r.n, prov: r });
      const rank = { active: 0, available: 1, done: 3 }, side = QUESTS.filter((x) => x.kind !== 'main' && Q.state(x.id) !== 'locked').sort((a, b) => rank[Q.state(a.id)] - rank[Q.state(b.id)]);
      for (const q of side) quest(q, T(Q.state(q.id) === 'done' ? 'grp_done' : Q.state(q.id) === 'active' ? 'grp_active' : 'grp_open'));
    }
    if (chap === 'tales' && d) {
      for (const s of d.active) out.push({ id: s.id, st: 'active', group: `${S('log_title', 'Erzählungen')} ${d.active.length}/${MAX_ACTIVE}`, title: s.plan.title, sub: G.sagas.beat(s)?.obj, tracked: G.sagas.tracked === s.id });
      for (const l of d.log.slice().reverse()) out.push({ id: l.id, st: 'done', left: l.left, group: S('log_past', 'Vergangene Erzählungen'), title: l.title, sub: l.places?.join(' · ') });
    }
    if (chap === 'frags' && d) {
      for (const [k, th] of Object.entries(THREADS)) { const n = d.threads[k] || 0, of = th.fragments.length; out.push({ id: k, st: n >= of ? 'done' : n ? 'active' : 'locked', locked: !n, group: S('threads', 'Bruchstücke'), title: n ? th.title : T('hidden'), sub: n ? `${n} / ${of}` : '' }); }
      out.push({ id: 'bonds', st: 'available', group: S('bonds', 'Ansehen'), title: S('bonds', 'Ansehen'), sub: Object.entries(BONDS).filter(([k]) => d.bonds[k]).map(([, n]) => n).join(' · ') });
    }
    return out;
  }

  render(fresh = false) {
    const Q = G.quests;
    if (!Q || !G.character) return;
    const rows = this._rows = this.rows(this.chap);
    if (!rows.some((r) => r.id === this.sel && !r.locked)) this.sel = (rows.find((r) => r.tracked) || rows.find((r) => r.st === 'active') || rows.find((r) => r.st === 'available') || [...rows].reverse().find((r) => r.st === 'done') || {}).id || null;
    this.plaque.textContent = T('title');
    const c = G.character, cls = G.t?.(`create.classes.${c.cls}.name`) || c.cls;
    this.whoEl.replaceChildren(el('b', { text: c.name || cls }), el('span', { text: `${cls} · ${G.t?.('common.level') || 'Stufe'} ${G.player?.level || c.level || 1}` }));
    const t = G.difficulty?.tier;
    this.diffEl.replaceChildren(...(t ? [el('span', { text: T('difficulty') }), el('b', { text: t.name, style: `color:${t.color}` })] : []));
    this.diffEl.title = t ? `${G.t?.('difficulty_ui.item_power') || 'Gegenstandsmacht'} ${G.difficulty.power()} / ${t.recommendedPower}` : '';
    // Kapitel
    this.railEl.replaceChildren(...CHAPTERS.map(([id, g]) => {
      const n = (id === this.chap ? rows : this.rows(id)).filter((r) => r.st === 'active').length;
      return el('button', { class: `jr-chap${id === this.chap ? ' on' : ''}`, dataset: { chap: id }, onclick: () => this.chapter(id) }, el('i', {}, glyph(g)), el('span', { text: T('chap_' + id) }), n && id !== 'frags' ? el('em', { text: String(n) }) : null);
    }));
    // Faden mit Einträgen
    const top = fresh ? 0 : this.listEl.scrollTop;
    clear(this.listEl);
    let grp = null;
    rows.forEach((r, i) => {
      if (r.group !== grp) { grp = r.group; this.listEl.appendChild(el('div', { class: 'jr-grp', text: grp })); }
      const next = rows[i + 1], lit = r.st === 'done' && !r.left && next && next.st !== 'locked';
      this.listEl.appendChild(el('button', { class: `jr-q ${r.st}${r.left ? ' left' : ''}${r.id === this.sel ? ' sel' : ''}${lit ? ' lit' : ''}${!next || next.group !== r.group ? ' end' : ''}`, disabled: !!r.locked, dataset: { quest: r.id }, onclick: () => this.pick(r.id) },
        el('i', { class: 'kn' }), el('span', { class: 'tx' }, el('b', { text: r.title }), r.sub ? el('span', { text: r.sub }) : null), r.tracked ? el('i', { class: 'eye', title: T('tracked') }) : null));
    });
    if (!rows.length || (this.chap === 'tales' && !G.sagas?.data.active.length)) this.listEl.prepend(el('div', { class: 'jr-none', text: this.chap === 'tales' ? (G.sagas?.open ? S('log_empty', '') : T('tales_closed')) : T('empty') }));
    this.listEl.scrollTop = top;
    const on = this.listEl.querySelector('.jr-q.sel');
    if (on && fresh) { const y = on.offsetTop - this.listEl.clientHeight * 0.45; if (y > 0) this.listEl.scrollTop = y; }
    // Blatt
    const st = fresh ? 0 : this.pageEl.scrollTop;
    clear(this.pageEl);
    if (fresh) { this.pageEl.classList.remove('turn'); void this.pageEl.offsetWidth; this.pageEl.classList.add('turn'); }
    const r = rows.find((x) => x.id === this.sel);
    if (!r) this.pageEl.appendChild(el('div', { class: 'jr-blank' }, glyph('tales'), el('p', { text: this.chap === 'tales' ? (G.sagas?.open ? S('log_empty', '') : T('tales_closed')) : T('empty') })));
    else if (r.prov) this._province(r);
    else if (this.chap === 'tales') this._tale(r.id);
    else if (this.chap === 'frags') this._fragments(r.id);
    else this._quest(r.id);
    this.pageEl.scrollTop = st;
  }

  // ------------------------------------------------------------------------------------------ Bausteine des Blatts
  /** Kopf mit Landschaft, Titel, Auftraggeber und Siegel. */
  _head({ area, title, kicker, who, whoId, seal, sealCls = '' }) {
    const cv = whoId ? el('canvas', { width: 168, height: 168 }) : null;
    if (cv) drawPortrait(cv, whoId, who);
    this.pageEl.appendChild(el('div', { class: 'jr-vig', style: `background-image:url(${vignetteURL(area)})` },
      cv ? el('div', { class: 'jr-medal' }, cv) : null,
      el('div', { class: 'jr-hd' }, el('div', { class: 'kick', text: kicker }), el('h2', { text: title }), who ? el('div', { class: 'giver', text: [who.name, who.title].filter(Boolean).join(', ') }) : null),
      seal ? el('div', { class: `jr-seal ${sealCls}`, text: seal }) : null));
  }
  _h(t) { this.pageEl.appendChild(el('h3', {}, el('span', { text: t }))); }
  _text(t, cls = 'lead') { if (t) this.pageEl.appendChild(el('p', { class: cls, text: t })); }
  /** Dorf- oder Stadtname auf der Weltkarte (keine Dungeon- oder Unterortsnamen). */
  _mapPlace({ area, pid, anywhere } = {}) {
    const en = (G.i18n?.getLocale?.() || 'de') === 'en';
    if (anywhere) return { name: en ? 'Anywhere in the world' : 'Überall in der Welt', detail: '' };
    let provId = pid ? +pid : 0;
    if (!provId && area) {
      if (area === 'province') {
        const pz = G.playerZone || G.character?.playerZone;
        if (pz) {
          const town = pz.burg?.name || pz.name;
          const detail = [pz.name && pz.name !== town ? pz.name : '', pz.stateName || ''].filter(Boolean).join(' · ');
          return { name: town, detail };
        }
      } else if (placeOf(area) || area === 'rift') {
        provId = 1;
      }
    }
    if (provId) {
      const p = provinceById(provId);
      if (p) {
        const town = p.burg?.name || p.name;
        const detail = [p.name && p.name !== town ? p.name : '', p.stateName || ''].filter(Boolean).join(' · ');
        return { name: town, detail };
      }
      if (provId === 1) return { name: 'Hallstein', detail: 'Wendelauen · Brannmark' };
    }
    return null;
  }
  _loc(info, label) {
    if (!info?.name) return;
    const en = (G.i18n?.getLocale?.() || 'de') === 'en';
    this.pageEl.appendChild(el('div', { class: 'jr-loc' },
      glyph('map'),
      el('div', { class: 'jr-loc-tx' },
        el('span', { text: `${label || (en ? 'Target location' : 'Zielort')}:` }),
        el('b', { text: info.name }),
        info.detail ? el('em', { text: `(${info.detail})` }) : null)));
  }
  /** Ziele am senkrechten Faden: [{text, st: done|cur|'' , n, where}] */
  _steps(list) {
    this.pageEl.appendChild(el('div', { class: 'jr-steps' }, ...list.map((o) => el('div', { class: `jr-step ${o.st}` }, el('i'),
      el('div', {}, el('span', { text: o.text }), o.n ? el('em', { text: o.n }) : null, o.where ? el('small', { text: o.where }) : null,
        o.bar != null ? el('div', { class: 'bar' }, el('i', { style: `width:${Math.round(o.bar * 100)}%` })) : null)))));
  }
  _acts(...b) { const l = b.filter(Boolean); if (l.length) this.pageEl.appendChild(el('div', { class: 'jr-acts' }, ...l)); }
  _btn(text, g, run, o = {}) { return el('button', { class: `jr-btn ${o.cls || ''}`, disabled: !!o.off, onclick: run }, g ? glyph(g) : null, el('span', { text })); }

  _quest(id) {
    const Q = G.quests, q = QUESTS.find((x) => x.id === id);
    if (!q) return;
    if (q.pack) { this._pack(q); return; }
    const st = Q.state(id), step = Q.stepOf(id), rec = Q.rec(id) || {}, giver = NPCS[q.giver], cur = st === 'active' ? Q.objective(id) : null;
    const away = q.objectives.filter((o) => o.area && o.area !== 'town').pop();
    const area = (cur?.area !== 'town' && cur?.area) || away?.area || 'town';
    this._head({ area, title: qt(q), kicker: T(q.kind === 'main' ? 'kick_main' : 'kick_side'), who: giver, whoId: q.giver, seal: st === 'done' ? T('seal_done') : st === 'available' ? T('seal_open') : null, sealCls: st === 'available' ? 'open' : '' });
    const en = (G.i18n?.getLocale?.() || 'de') === 'en';
    const PROVINCE_ROUTES = {
      brokenWeave: ['brokenWeave_1', 'brokenWeave_2'],
      eightNames: ['eightNames_1'],
      crownListens: ['crownListens_1'],
      beyondTheVeil: ['beyondTheVeil_1'],
      handUnderArdun: ['handUnderArdun_1'],
      tactmasterChoir: ['tactmasterChoir_1'],
      wildTamer: ['wildTamer_1'],
    };
    const routeKeys = PROVINCE_ROUTES[id];
    const dynLoc = routeKeys && st === 'active'
      ? routeKeys.map((k) => questProvinceLabel(k)).filter(Boolean).join(' · ')
      : null;
    if (dynLoc) {
      this._loc({ name: dynLoc, detail: en ? 'World Map' : 'Weltkarte' }, en ? 'Target province' : 'Zielprovinz');
    } else {
      const locArea = st === 'active' ? (cur?.area || area) : st === 'available' ? (q.area || 'town') : area;
      this._loc(this._mapPlace({ area: locArea, level: cur?.level }), st === 'done' ? (en ? 'Last area' : 'Letzter Ort') : (en ? 'Target location' : 'Zielort'));
    }
    this._text(G.t?.(`quests.${id}.description`) || q.description);
    this._h(T('objectives'));
    const steps = [];
    if (st === 'available') steps.push({ st: 'cur', text: giver ? T('speak_or_go', { name: giver.name }) : T('begin_quest') });
    q.objectives.forEach((o, i) => {
      const now = st === 'active' && i === step, many = (o.count || 1) > 1;
      // Kommendes bleibt im Dunkeln, bis es an der Reihe ist: nur der nächste Schritt schimmert durch
      steps.push({ st: st === 'done' || (st === 'active' && i < step) ? 'done' : now ? 'cur' : '', text: G.t?.(`quests.${id}.objectives.${o.id}`) || o.text,
        n: now && many ? `${rec.count || 0} / ${o.count}` : '', bar: now && many ? Math.min(1, (rec.count || 0) / o.count) : null, where: now && o.area && o.area !== G.world?.id ? G.t?.(`areas.${o.area}`) : '' });
    });
    this._steps(steps);
    const done = st === 'done' && (G.t?.(`quests.${id}.completeText`) || q.completeText);
    if (done) this._text(done, 'quote');
    if (q.rewards) { this._h(T('rewards')); this.pageEl.appendChild(rewardCards(q.rewards)); }
    const note = FIELD_NOTES[q.id];
    if (note && G.character?.unlocks?.campaign && G.quests.state(q.id) === 'done') {
      this.pageEl.appendChild(el('p', { text: note[G.i18n?.getLocale?.() === 'en' ? 1 : 0] }));
    }
    const paths = G.unlocks?.preview?.(q.id);
    if (paths) this.pageEl.appendChild(el('p', { class: 'gold', text: '✦ ' + paths }));
    const tracked = Q.focus()?.id === id && !G.sagas?.tracked;
    if (st === 'active') this._acts(
      this._btn(T(tracked ? 'tracked' : 'track'), 'quest', () => { G.sagas?.track(null); Q.track(id); this.render(); }, { off: tracked }),
      this._btn(T('on_map'), 'map', () => { G.sagas?.track(null); Q.track(id); G.ui.close('quests'); G.ui.map?.open?.(); }));
  }

  /** Questakte: gegangener Weg, Spuren, Entscheidungen, Ausgang (Daten: G.packs.journal). */
  _pack(q) {
    const Q = G.quests, id = q.id, j = G.packs.journal(id), st = Q.state(id), rec = Q.rec(id) || {}, giver = NPCS[q.giver], cur = j.cur;
    const pack = PACK_BY_ID[id], en = (G.i18n?.getLocale?.() || 'de') === 'en';
    this._head({ area: cur?.area || q.area, title: j.title, kicker: j.chapter || T(q.kind === 'main' ? 'kick_main' : 'kick_side'), who: giver, whoId: giver ? q.giver : null, seal: st === 'done' ? T('seal_done') : st === 'available' ? T('seal_open') : null, sealCls: st === 'available' ? 'open' : '' });
    const locSpec = st === 'active' && cur ? cur : st === 'available' && pack?.start === 'find' && pack.find ? { area: pack.find.area, pid: pack.find.province } : { area: cur?.area || q.area || 'town' };
    this._loc(this._mapPlace(locSpec), st === 'done' ? (en ? 'Last area' : 'Letzter Ort') : (en ? 'Target location' : 'Zielort'));
    this._text(j.description);
    this._h(st === 'done' ? S('course', 'Verlauf') : T('objectives'));
    const steps = j.steps.map((text) => ({ st: 'done', text }));
    if (st === 'available') steps.push({ st: 'cur', text: giver ? T('speak_or_go', { name: giver.name }) : T('begin_quest') });
    if (cur) {
      const need = Q.objective(id)?.count || 1, n = rec.count || 0, away = cur.pid ? G.packs.placeName(cur) : cur.area && cur.area !== G.world?.id ? G.t?.(`areas.${cur.area}`) : '';
      steps.push({ st: 'cur', text: cur.obj || j.title, n: need > 1 ? `${n} / ${need}` : '', bar: need > 1 ? Math.min(1, n / need) : null, where: away });
    }
    this._steps(steps);
    if (j.hint) this._text(j.hint, 'foot');
    if (j.clues.length) { this._h(S('clues', 'Spuren')); this.pageEl.appendChild(el('div', { class: 'jr-clues' }, ...j.clues.map((c) => el('div', { text: c })))); }
    if (j.notes.length) { this._h(T('choices')); this.pageEl.appendChild(el('div', { class: 'jr-clues' }, ...j.notes.map((c) => el('div', { text: c })))); }
    if (st === 'done' && j.end?.text) this._text(j.end.text, 'quote');
    if (q.rewards) { this._h(T('rewards')); this.pageEl.appendChild(rewardCards(q.rewards)); }
    const paths = G.unlocks?.preview?.(q.id);
    if (paths) this.pageEl.appendChild(el('p', { class: 'gold', text: '✦ ' + paths }));
    if (st !== 'active') return;
    const tracked = Q.focus()?.id === id && !G.sagas?.tracked;
    let armed = false;
    const drop = j.abandon ? this._btn(S('abandon', 'Aufgeben'), null, () => {
      if (!armed) { armed = true; drop.lastChild.textContent = S('abandon_sure', 'Wirklich aufgeben?'); drop.classList.add('sure'); return; }
      G.packs.abandon(id); this.render(true);
    }, { cls: 'drop' }) : null;
    this._acts(
      this._btn(T(tracked ? 'tracked' : 'track'), 'quest', () => { G.sagas?.track(null); Q.track(id); this.render(); }, { off: tracked }),
      this._btn(T('on_map'), 'map', () => { G.sagas?.track(null); Q.track(id); G.ui.close('quests'); if (cur?.pid && cur.pid !== G.packs.pid) this._provinceMap(cur.pid); else G.ui.map?.open?.(); }), drop);
  }

  _province(r) {
    const cmd = G.playerZone?.name || G.character?.playerZone?.name || '', done = r.prov.n && !/\d/.test(r.prov.n);
    const [a, b] = (/(\d+)\s*\/\s*(\d+)/.exec(r.prov.n || '') || []).slice(1).map(Number);
    this._head({ area: 'province', title: r.title, kicker: T('kick_prov', { name: cmd }) });
    const pz = G.playerZone || G.character?.playerZone;
    if (pz) this._loc(this._mapPlace({ area: 'province' }));
    this._h(T('objectives'));
    this._steps([{ st: 'cur', text: r.prov.text, n: done ? r.prov.n : b ? `${a} / ${b}` : '', bar: b ? Math.min(1, a / b) : null }]);
    this._acts(this._btn(T('on_map'), 'map', () => { G.ui.close('quests'); G.ui.map?.open?.(); }));
  }

  // ------------------------------------------------------------------------------------------ Erzählungen
  _tale(id) {
    const d = G.sagas.data, s = G.sagas.run(id), l = s ? null : d.log.find((x) => x.id === id);
    if (!s && !l) return;
    const at = s ? G.sagas.beat(s) : null, P = s ? G.sagas.place(s, at) : null;
    this._head({ area: 'province', title: s ? s.plan.title : l.title, kicker: S('tale', 'Erzählung'), who: s?.plan.giver, whoId: s?.plan.giver.id, seal: s ? null : l.left ? T('seal_left') : T('seal_done'), sealCls: l?.left ? 'open' : '' });
    // Reiseweg
    const names = s ? s.plan.route.map((k) => s.plan.places[k].name) : l.places || [];
    if (names.length) {
      let here = s ? 0 : names.length;
      // denselben Ort kann der Weg mehrfach berühren: die Abschnitte bis zum heutigen durchgehen
      if (s) for (const b of s.plan.beats) { if (b.place && b.place !== s.plan.route[here]) { const k = s.plan.route.indexOf(b.place, here + 1); if (k > 0) here = k; } if (b === at) break; }
      this.pageEl.appendChild(el('div', { class: 'jr-way' }, ...names.map((n, i) => el('div', { class: i < here || !s ? 'done' : i === here ? 'cur' : '' }, el('i'), el('span', { text: n })))));
    }
    this._text(s ? s.plan.summary : l.summary);
    if (s && at) {
      const loc = at.pid ? this._mapPlace({ pid: at.pid }) : (P ? { name: P.name, detail: P.prov || '' } : null);
      this._loc(loc);
    }
    if (s) {
      this._h(T('objectives'));
      this._steps([...s.notes.map((n) => ({ st: 'done', text: n })), { st: 'cur', text: at.obj, where: P && !G.sagas.here(s) ? P.full : '' }]);
    } else if (l.notes?.length) { this._h(S('course', 'Verlauf')); this._steps(l.notes.map((n) => ({ st: 'done', text: n }))); }
    const clues = s ? s.clues : l.clues;
    if (clues?.length) { this._h(S('clues', 'Spuren')); this.pageEl.appendChild(el('div', { class: 'jr-clues' }, ...clues.map((c) => el('div', { text: c })))); }
    if (l?.echo) this._text(`„${l.echo}“`, 'quote');
    if (l?.reward) { this._h(T('rewards')); this.pageEl.appendChild(rewardCards(l.reward)); }
    if (!s) return;
    const tracked = G.sagas.tracked === id;
    let armed = false;
    const drop = this._btn(S('abandon', 'Aufgeben'), null, () => {
      if (!armed) { armed = true; drop.lastChild.textContent = S('abandon_sure', 'Wirklich aufgeben?'); drop.classList.add('sure'); return; }
      G.sagas.abandon(id); this.sel = null; this.render(true);
    }, { cls: 'drop' });
    this._acts(this._btn(T(tracked ? 'tracked' : 'track'), 'quest', () => { G.sagas.track(id); this.render(); }, { off: tracked }),
      this._btn(T('on_map'), 'map', () => this._taleMap(s, at)), drop);
  }

  async _taleMap(s, at) {
    G.sagas.track(s.id);
    G.ui.close('quests');
    if (G.sagas.here(s)) { G.ui.map?.open?.(); return; }
    this._provinceMap(at.pid);
  }
  async _provinceMap(pid) {
    const W = G.ui.worldMap;
    await W?.open?.();
    const p = W?.manifest?.provinces?.find((x) => x.id === pid);
    if (p) { W.focusProvince?.(p); W.selectProvince(p); }
  }

  _fragments(id) {
    const d = G.sagas.data;
    if (id === 'bonds') {
      this._head({ area: 'town', title: S('bonds', 'Ansehen'), kicker: T('kick_bonds') });
      this._text(T('bonds_text'));
      this.pageEl.appendChild(el('div', { class: 'jr-bonds' }, ...Object.entries(BONDS).map(([k, n]) => {
        const v = d.bonds[k] || 0;
        return el('div', { class: v < 0 ? 'neg' : v > 0 ? 'pos' : '' }, el('b', { text: n }), el('div', { class: 'bar' }, el('i', { style: v < 0 ? `right:50%;width:${-v * 5}%` : `left:50%;width:${v * 5}%` }), el('u')), el('em', { text: v > 0 ? `+${v}` : String(v) }));
      })));
      return;
    }
    const th = THREADS[id], n = d.threads[id] || 0;
    const area = { stein: 'hallgrub', orden: 'stillfurt', krone: 'town', schleier: 'rift', tiefe: 'hollow' }[id];
    this._head({ area, title: th.title, kicker: `${S('threads', 'Bruchstücke')} · ${n} / ${th.fragments.length}`, seal: n >= th.fragments.length ? T('seal_done') : null });
    this.pageEl.appendChild(el('div', { class: 'jr-frags' }, ...th.fragments.map(([t, x], i) => el('div', { class: i < n ? 'on' : '' }, el('i', { text: ['I', 'II', 'III', 'IV', 'V', 'VI'][i] }), el('div', {}, el('b', { text: i < n ? t : T('missing') }), i < n ? el('p', { text: x }) : null)))));
    this._text(n >= th.fragments.length ? S('thread_done', '') : S('threads_desc', ''), 'foot');
  }
}
