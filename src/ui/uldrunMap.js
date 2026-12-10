// Netzplan von Uldrun (Panel 'uldrunMap', Weltkonzept Ardun 6c): die Nachtkarte der Unterwelt mit Bezirken,
// Stationen und Linien aus src/data/uldrunNetwork.js. Umschalter Ardun / Uldrun im Kopf, auch in der Weltkarte.
// Bekannt ist eine Station, sobald die Signatur des Helden dort registriert ist (character.uldrunStations); die
// Station unter den Wendelauen gilt als registriert, sobald der Held die stille Station betreten hat. Gereist wird
// hier noch nicht: Das kommt mit Akt III.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { STATIONS, LINES, DISTRICTS, ULDRUN_SIZE, ENTRY_STATION, ENTRY_AREA } from '../data/uldrunNetwork.js';

const CSS = `
#uldrunMap { position: absolute; inset: 0; z-index: 24; }
#uldrunMap .um-box { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(1180px, calc(100vw - 32px));
  max-height: calc(100vh - 40px); overflow-y: auto; padding: 0 0 12px; }
#uldrunMap .um-tabs { display: flex; justify-content: center; gap: 6px; margin: 8px 0 2px; }
#uldrunMap .um-tab, .wm-realm-tab { background: rgba(20,24,30,0.8); border: 1px solid #4a5468; color: #9aa6bb; padding: 3px 16px;
  font-size: 13px; letter-spacing: 1px; cursor: pointer; border-radius: 3px; font-family: inherit; }
#uldrunMap .um-tab.on, .wm-realm-tab.on { border-color: #8fd0e6; color: #dff4ff; box-shadow: 0 0 8px rgba(120,200,230,0.35); cursor: default; }
.wm-realm-tabs { display: flex; gap: 6px; align-items: center; margin-left: 18px; }
#uldrunMap .um-sub { text-align: center; font-style: italic; color: var(--parch-dim); font-size: 13px; margin: 4px 18px 8px; }
#uldrunMap .um-map { position: relative; margin: 0 14px; aspect-ratio: ${ULDRUN_SIZE[0]} / ${ULDRUN_SIZE[1]}; border: 1px solid #2c3a48;
  background: #05080c url('./assets/maps/uldrun_night.jpg?v=1') center / 100% 100% no-repeat; box-shadow: inset 0 0 60px rgba(0,0,0,0.85); overflow: hidden; }
#uldrunMap svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
#uldrunMap .um-district { position: absolute; transform: translate(-50%, -50%); text-align: center; pointer-events: none;
  font-size: 15px; letter-spacing: 3px; text-transform: uppercase; opacity: 0.75; text-shadow: 0 0 6px #000, 0 0 2px #000; white-space: nowrap; }
#uldrunMap .um-district small { display: block; font-size: 11px; letter-spacing: 1px; text-transform: none; font-style: italic; opacity: 0.8; }
#uldrunMap .um-pin { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 2px;
  font-size: 11px; color: #c8d2e0; text-shadow: 0 1px 2px #000, 0 0 4px #000; white-space: nowrap; cursor: pointer; }
#uldrunMap .um-dot { width: 9px; height: 9px; border-radius: 50%; border: 2px solid #5d6a80; background: #0b1016; }
#uldrunMap .um-pin.hub .um-dot { width: 13px; height: 13px; border-radius: 2px; transform: rotate(45deg); }
#uldrunMap .um-pin.known .um-dot { border-color: #9be3ff; background: radial-gradient(circle, #e8fbff 0, #6fc6ea 55%, #1d4a60 100%);
  box-shadow: 0 0 10px rgba(130,220,255,0.9); }
#uldrunMap .um-pin.known { color: #e8f6ff; font-size: 12px; }
#uldrunMap .um-pin.unknown span:last-child { opacity: 0.55; }
#uldrunMap .um-pin.sealed .um-dot { border-color: #6b6f80; border-style: dashed; }
#uldrunMap .um-pin:hover .um-dot, #uldrunMap .um-pin.sel .um-dot { box-shadow: 0 0 12px rgba(200,230,255,0.9); }
#uldrunMap .um-info { min-height: 38px; margin: 8px 18px 0; text-align: center; color: var(--parch); font-size: 13px; }
#uldrunMap .um-info b { color: var(--parch-bright); font-size: 14px; }
#uldrunMap .um-info i { color: var(--parch-dim); }
#uldrunMap .um-legend { display: flex; justify-content: center; flex-wrap: wrap; gap: 16px; margin: 6px 18px 0; font-size: 12px; color: var(--parch-dim); }
#uldrunMap .um-legend svg { position: static; width: 26px; height: 8px; vertical-align: middle; margin-right: 4px; }
#uldrunMap .um-foot { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 10px; font-size: 12px; color: var(--parch-dim); font-style: italic; }
`;

const tt = (k, fb) => { const v = G.t?.(k); return v && typeof v === 'string' && v !== k ? v : fb; };
const NS = 'http://www.w3.org/2000/svg';
const STYLE = {
  main: { w: 3.2, dash: '' },
  gallery: { w: 1.8, dash: '' },
  stream: { w: 2, dash: '2 5' },
};

/** Stationen, an denen die Signatur des Helden registriert ist. */
export function knownStations() {
  const c = G.character || G.save?.data?.character || {};
  const set = new Set(Array.isArray(c.uldrunStations) ? c.uldrunStations : []);
  const places = Array.isArray(c.places) ? c.places : [];
  if (places.includes(ENTRY_AREA) || G.quests?.state?.('silentStation') === 'done') set.add(ENTRY_STATION);
  return set;
}

/** Umschalter Ardun / Uldrun (auch im Kopf der Weltkarte). */
export function realmTabs(active, cls = 'um-tab') {
  const mk = (id, label) => el('button', {
    class: cls + (active === id ? ' on' : ''), text: label,
    onclick: () => {
      if (active === id) return;
      G.audio?.play?.('ui_click');
      if (id === 'uldrun') { G.ui.worldMap?.close?.(); G.ui.open('uldrunMap'); }
      else { G.ui.close('uldrunMap'); if (!G.ui.worldMap?.isOpen?.()) G.ui.worldMap?.toggle?.(); }
    },
  });
  return [mk('ardun', tt('uldrun.tab_ardun', 'Ardun')), mk('uldrun', tt('uldrun.tab_uldrun', 'Uldrun'))];
}

export class UldrunMapPanel {
  init() {
    injectCSS('uldrunMap', CSS);
    this.sel = null;
    this.titleEl = el('div', { class: 'panel-title', text: 'Uldrun' });
    this.tabsEl = el('div', { class: 'um-tabs' });
    this.subEl = el('div', { class: 'um-sub' });
    this.mapEl = el('div', { class: 'um-map' });
    this.infoEl = el('div', { class: 'um-info' });
    this.legendEl = el('div', { class: 'um-legend' });
    this.footEl = el('div', { class: 'um-foot' });
    this.el = el('div', { id: 'uldrunMap' },
      el('div', { class: 'modal-backdrop', onclick: () => G.ui.close('uldrunMap') }),
      el('div', { class: 'um-box panel interactive' },
        this.titleEl,
        el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('uldrunMap') }),
        this.tabsEl, this.subEl, this.mapEl, this.infoEl, this.legendEl, this.footEl));
    G.ui.register('uldrunMap', { el: this.el, modal: true, pauses: false, onOpen: () => this.render() });
  }

  render() {
    const known = knownStations();
    this.titleEl.textContent = tt('uldrun.title', 'Uldrun');
    this.subEl.textContent = tt('uldrun.sub', 'Netzplan der Stationen unter Ardun');
    this.tabsEl.replaceChildren(...realmTabs('uldrun'));
    this.mapEl.innerHTML = '';
    const [W, H] = ULDRUN_SIZE;
    const pos = (s) => [Math.min(96, Math.max(4, s.map[0])), Math.min(94, Math.max(6, s.map[1]))];

    // Linien
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    for (const [a, b, kind, broken] of LINES) {
      const A = STATIONS[a], B = STATIONS[b];
      if (!A || !B) continue;
      const [ax, ay] = pos(A), [bx, by] = pos(B);
      const col = DISTRICTS[A.district] === DISTRICTS[B.district] ? DISTRICTS[A.district].color : '#9aa6bb';
      const lit = known.has(a) && known.has(b);
      const st = STYLE[kind] || STYLE.gallery;
      const l = document.createElementNS(NS, 'line');
      const attrs = { x1: ax * W / 100, y1: ay * H / 100, x2: bx * W / 100, y2: by * H / 100, stroke: broken ? '#6b6f80' : col,
        'stroke-width': st.w, 'stroke-linecap': 'round', opacity: lit ? 0.95 : broken ? 0.45 : 0.5 };
      const dash = broken ? '7 7' : st.dash;
      if (dash) attrs['stroke-dasharray'] = dash;
      Object.entries(attrs).forEach(([k, v]) => l.setAttribute(k, v));
      svg.append(l);
    }
    this.mapEl.append(svg);

    // Bezirke
    for (const [id, d] of Object.entries(DISTRICTS)) {
      const lab = el('div', { class: 'um-district' }, el('span', { text: tt(`uldrun.districts.${id}`, id) }),
        el('small', { text: tt(`uldrun.under.${id}`, '') }));
      lab.style.left = d.label[0] + '%'; lab.style.top = d.label[1] + '%'; lab.style.color = d.color;
      this.mapEl.append(lab);
    }

    // Stationen
    for (const [id, s] of Object.entries(STATIONS)) {
      const isKnown = known.has(id);
      const sealed = !!DISTRICTS[s.district]?.sealed;
      const pin = el('div', { class: 'um-pin interactive' + (s.hub ? ' hub' : '') + (isKnown ? ' known' : ' unknown') + (sealed ? ' sealed' : '') + (this.sel === id ? ' sel' : ''), dataset: { station: id } },
        el('span', { class: 'um-dot' }), el('span', { text: isKnown || s.hub ? tt(`uldrun.stations.${id}`, id) : '?' }));
      const [x, y] = pos(s);
      pin.style.left = x + '%'; pin.style.top = y + '%';
      pin.title = tt(`uldrun.stations.${id}`, id);
      pin.addEventListener('click', () => { this.sel = id; G.audio?.play?.('ui_click'); this.render(); });
      this.mapEl.append(pin);
    }

    this._info(known);
    const sw = (kind, broken) => {
      const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 26 8');
      const l = document.createElementNS(NS, 'line');
      const st = STYLE[kind];
      Object.entries({ x1: 1, y1: 4, x2: 25, y2: 4, stroke: broken ? '#6b6f80' : '#c8d2e0', 'stroke-width': broken ? 2 : Math.min(3, st.w), 'stroke-dasharray': broken ? '4 3' : st.dash }).forEach(([k, v]) => l.setAttribute(k, v));
      s.append(l); return s;
    };
    this.legendEl.replaceChildren(
      el('span', {}, sw('main'), tt('uldrun.legend_main', 'Hauptlinie')),
      el('span', {}, sw('gallery'), tt('uldrun.legend_gallery', 'Stollen')),
      el('span', {}, sw('stream'), tt('uldrun.legend_stream', 'Strömungsbahn')),
      el('span', {}, sw('main', true), tt('uldrun.legend_broken', 'gebrochen')),
      el('span', { text: '◆ ' + tt('uldrun.hub', 'Knotenstation') }),
      el('span', { text: '● ' + tt('uldrun.legend_known', 'Signatur registriert') }));
    this.footEl.textContent = tt('uldrun.foot', 'Die Stationen tragen dich, sobald sie deine Signatur kennen.');
  }

  _info(known) {
    const id = this.sel;
    const s = id && STATIONS[id];
    if (!s) { this.infoEl.textContent = ''; return; }
    const d = DISTRICTS[s.district] || {};
    const isKnown = known.has(id);
    const name = isKnown || s.hub ? tt(`uldrun.stations.${id}`, id) : tt('uldrun.unknown', 'Unbekannte Station');
    const parts = [el('b', { text: name }), el('span', { text: ` · ${tt(`uldrun.districts.${s.district}`, s.district)}, ${tt(`uldrun.under.${s.district}`, '')}` })];
    const hint = d.sealed ? tt('uldrun.sealed', 'Gesperrt, die Linien sind gebrochen.')
      : id === ENTRY_STATION ? tt('uldrun.entry_hint', 'Gegenstück der stillen Station bei Hallstein.') + ' ' + (isKnown ? tt('uldrun.known_hint', '') : tt('uldrun.unknown_hint', ''))
      : isKnown ? tt('uldrun.known_hint', 'Deine Signatur ist hier registriert.') : tt('uldrun.unknown_hint', 'Deine Signatur ist hier nicht registriert.');
    this.infoEl.replaceChildren(...parts, el('br'), el('i', { text: hint }));
  }
}
