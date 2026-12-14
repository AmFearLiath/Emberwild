// Reisekarte der Provinz (Fenster 'regionMap', am Wegweiser): im Stil der Chronik ein bronzener Rahmen auf Leder, links
// die getuschte Landkarte auf Pergament (journal/mapArt.js), rechts der gewählte Ort und die Liste aller bekannten Orte.
// Orte und Wege: src/data/regions.js, Reisen: G.signposts. Ein Klick wählt, Doppelklick oder der Knopf reist.
// Tasten im Fenster: Pfeile wechseln den Ort, Eingabe reist.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { REGIONS, regionOf } from '../data/regions.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';
import { parchmentURL, deckleURL, vignetteURL, glyph } from './journal/art.js';
import { MW, MH, drawRegionMap, roads, route } from './journal/mapArt.js';

const T = (k, p) => G.t?.(`travel.${k}`, p) ?? k;
const name = (a) => G.waypoints?.areaName?.(a) || a;
const svg = (tag, at) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); return e; };

export class RegionMapPanel {
  init() {
    loadCSS('region-map', './src/ui/styles/regionMap.css?v=1');
    injectPanelCSS(); setArtVars();
    this.sel = null; this.places = []; this._drawn = '';
    this.plaque = el('div', { class: 'plaque' });
    this.cv = el('canvas');
    this.way = svg('svg', { viewBox: `0 0 ${MW} ${MH}`, class: 'rm-way' });
    this.pins = el('div', { class: 'rm-pins' });
    this.card = el('div', { class: 'rm-card' });
    this.list = el('div', { class: 'rm-list' });
    this.legend = el('div', { class: 'rm-legend' });
    this.hint = el('span');
    this.world = el('button', { class: 'ip-btn', onclick: () => { G.ui.close('regionMap'); G.ui.worldMap?.open?.(); } });
    this.el = el('div', { id: 'regionMap', class: 'interactive' },
      el('div', { class: 'rm-frame' }),
      el('div', { class: 'rm-head' }, el('div', { class: 'fl l' }), this.plaque, el('div', { class: 'fl' })),
      el('div', { class: 'rm-body' },
        el('div', { class: 'rm-stage' }, el('div', { class: 'rm-sheet' }, el('div', { class: 'rm-map' }, this.cv, this.way, this.pins, el('div', { class: 'rm-light' })))),
        el('div', { class: 'rm-side' }, this.card, this.list)),
      el('div', { class: 'rm-foot' }, this.legend, this.hint, this.world),
      el('button', { class: 'ip-close rm-close', text: '×', onclick: () => G.ui.close('regionMap') }));
    G.ui.register('regionMap', {
      el: this.el, modal: true, pauses: true,
      onOpen: () => {
        const R = document.documentElement.style;
        if (!R.getPropertyValue('--jr-paper')) { R.setProperty('--jr-paper', `url(${parchmentURL()})`); R.setProperty('--jr-deckle', `url(${deckleURL()})`); }
        document.documentElement.classList.add('weave-open');
        G.audio?.play?.('ui_open');
        this.start();
      },
      onClose: () => { document.documentElement.classList.remove('weave-open'); G.audio?.play?.('ui_close'); },
    });
    G.events?.on?.('locale:changed', () => { this._drawn = ''; if (G.ui.isOpen('regionMap')) this.start(); });
    window.addEventListener('keydown', (e) => this._key(e), true);
  }

  _key(e) {
    if (!G.ui.isOpen('regionMap') || G.ui.topId !== 'regionMap') return;
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (d) { const l = this.order, i = l.indexOf(this.sel); this.pick(l[(i + d + l.length) % l.length], true); } else if (e.key === 'Enter') this.go(); else return;
    e.preventDefault(); e.stopPropagation();
  }

  start() {
    const S = G.signposts;
    if (!S) return;
    const reg = this.reg = regionOf(G.world?.id) || REGIONS.wendelauen;
    this.places = S.knownPlaces(reg.id);
    this.targets = S.questTargets();
    this.roads = roads(reg, this.places);
    const show = (p) => p.known || p.here, seen = this.places.filter(show);
    this.order = [...seen.filter((p) => p.travel), ...seen.filter((p) => !p.travel)];
    this.here = seen.find((p) => p.here) || null;
    // vorgewählt: wohin die Aufgaben führen, sonst der eigene Ort
    const questAt = this.questAt = new Set(this.targets.flatMap((t) => { const p = this.places.find((x) => x.area === t.area); return p ? [p.area, p.questVia] : []; }).filter(Boolean));
    this.sel = this.order.find((p) => p.travel && !p.here && questAt.has(p.area)) || this.here || this.order[0];

    const title = G.t?.(`regions.${reg.id}`) || reg.id, key = [title, ...seen.map((p) => p.id)].join('|');
    this.plaque.textContent = T('map');
    if (key !== this._drawn) {
      const paint = () => drawRegionMap(this.cv, reg, this.places, show, { title, sub: T('signpost_sub'), dirs: ['n', 'e', 's', 'w'].map((d) => T('dir_' + d)) });
      this._drawn = key; paint();
      if (document.fonts && !document.fonts.check('700 20px Cinzel')) document.fonts.load('700 20px Cinzel').then(paint).catch(() => {});
    }
    clear(this.pins);
    this.order.forEach((p, i) => {
      const b = el('button', { class: `rm-pin${p.travel ? '' : ' walk'}${p.here ? ' here' : ''}`, dataset: { area: p.area, sound: 'none' }, onclick: () => this.pick(p), ondblclick: () => this.go() },
        p.here ? el('i', { class: 'flame' }) : null, questAt.has(p.area) ? el('i', { class: 'seal', text: '!' }) : null, el('span', { text: name(p.area) }));
      b.style.left = p.map[0] + '%'; b.style.top = p.map[1] + '%'; b.style.animationDelay = 0.16 + i * 0.03 + 's';
      p.pin = b; this.pins.append(b);
    });
    clear(this.list);
    for (const [k, l] of [['list_travel', seen.filter((p) => p.travel)], ['list_walk', seen.filter((p) => !p.travel)]]) {
      if (!l.length) continue;
      this.list.append(el('div', { class: 'grp', text: T(k) }));
      for (const p of l) {
        p.row = el('button', { class: `rm-row${p.travel ? '' : ' walk'}${p.here ? ' here' : ''}`, dataset: { sound: 'none' }, onclick: () => this.pick(p), ondblclick: () => this.go() },
          el('i'), el('b', { text: name(p.area) }), questAt.has(p.area) ? el('em', { text: '!' }) : null);
        this.list.append(p.row);
      }
    }
    if (seen.length < this.places.length) this.list.append(el('p', { text: T('blank') }));
    clear(this.legend);
    const leg = (cls, k) => el('span', {}, el('i', { class: cls }), T(k));
    this.legend.append(leg('road', 'legend_travel'), leg('path', 'legend_walk'), leg('under', 'legend_under'), leg('quest', 'legend_quest'));
    this.hint.textContent = T('list_hint');
    this.world.textContent = G.t?.('saga.map') || 'Weltkarte';
    this.pick(this.sel, true, true);
  }

  pick(p, scroll = false, quiet = false) {
    if (!p) return;
    if (!quiet && p !== this.sel) G.audio?.play?.('ui_click');
    this.sel = p;
    for (const q of this.order) { q.pin.classList.toggle('on', q === p); q.row.classList.toggle('on', q === p); }
    if (scroll) p.row.scrollIntoView({ block: 'nearest' });
    // Weg dorthin: glühender Faden vom eigenen Standort
    clear(this.way);
    const pts = this.here && p !== this.here ? route(this.roads, this.here, p) : [];
    if (pts.length) {
      const d = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
      for (const c of ['halo', 'core', 'run']) this.way.append(svg('path', { d, class: c, pathLength: c === 'run' ? Math.round(pts.length * 8) : 100 }));
    }
    this._card(p);
  }

  _card(p) {
    const c = clear(this.card) || this.card, via = !p.travel && this.places.find((x) => x.id === p.parent), no = G.signposts.blocked();
    const pic = el('div', { class: 'pic' }); pic.style.backgroundImage = `url(${vignetteURL(p.area)}), var(--jr-paper)`;
    const state = p.here ? T('here') : p.travel ? T('legend_travel') : via ? T('via', { name: name(via.area) }) : T('walk');
    c.append(pic, el('div', { class: 'st' + (p.here ? ' here' : ''), text: state }), el('h2', { text: name(p.area) }), el('p', { text: T('places.' + p.area) }));
    const here = this.targets.filter((t) => t.area === p.area || (this.places.find((x) => x.area === t.area)?.questVia === p.area)).slice(0, 3);
    if (here.length) {
      c.append(el('h3', { text: T('quests_here') }));
      for (const { quest: q, objective: o, area } of here) c.append(el('div', { class: 'q' }, glyph('quest'), el('div', {}, el('b', { text: G.t?.(`quests.${q.id}.title`) || q.title }), el('span', { text: (area !== p.area ? name(area) + ': ' : '') + (G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text || '') }))));
    }
    if (p.travel && !p.here) {
      c.append(el('button', { class: 'rm-go', disabled: !!no, dataset: { sound: 'none' }, onclick: () => this.go() }, glyph('travel'), T('go')));
      if (no) c.append(el('div', { class: 'no', text: no }));
    }
  }

  go() {
    const p = this.sel;
    if (!p?.travel || p.here) return;
    if (G.signposts.blocked()) { G.audio?.play?.('ui_error'); this._card(p); return; }
    G.audio?.play?.('ui_confirm');
    G.signposts.travel(p.area);
  }
}
