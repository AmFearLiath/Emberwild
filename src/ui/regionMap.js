// Reisekarte der Provinz (Panel 'regionMap', Weltkonzept Ardun 6a): gezeichnete Karte der Region des aktuellen
// Gebiets aus src/data/regions.js. Bekannte Reiseorte sind anklickbar (→ G.signposts.travel), Dungeons hängen an
// ihrem Ort, Questziele tragen ein Zeichen, der eigene Standort leuchtet. Unbekannte Orte erscheinen nicht.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { REGIONS, regionOf } from '../data/regions.js';

const CSS = `
#regionMap { position: absolute; inset: 0; z-index: 24; }
#regionMap .rm-box { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 560px; max-width: calc(100vw - 32px);
  max-height: calc(100vh - 60px); overflow-y: auto; padding: 0 0 14px; }
#regionMap .rm-sub { text-align: center; font-style: italic; color: var(--parch-dim); font-size: 13px; margin: 6px 18px 10px; }
#regionMap .rm-map { position: relative; margin: 0 18px; aspect-ratio: 1 / 1; border: 1px solid #5a4a32;
  background: radial-gradient(ellipse at 50% 55%, #3b3224 0%, #2a241b 60%, #1a1611 100%); box-shadow: inset 0 0 40px rgba(0,0,0,0.6); }
#regionMap svg { position: absolute; inset: 0; width: 100%; height: 100%; }
#regionMap .rm-pin { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 3px;
  color: var(--parch); font-size: 13px; text-shadow: 0 1px 2px #000; white-space: nowrap; }
#regionMap .rm-dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid #c9a86a; background: #2a241b; box-shadow: 0 0 6px rgba(0,0,0,0.8); }
#regionMap .rm-pin.walk .rm-dot { width: 10px; height: 10px; border-color: #8c7a5a; }
#regionMap .rm-pin.walk { font-size: 11px; color: var(--parch-dim); }
#regionMap .rm-pin.go { cursor: pointer; }
#regionMap .rm-pin.go:hover .rm-dot { background: #c9a86a; box-shadow: 0 0 12px rgba(255,200,120,0.8); }
#regionMap .rm-pin.go:hover { color: var(--parch-bright); }
#regionMap .rm-pin.here .rm-dot { background: radial-gradient(circle, #ffe9b8 0, #e0a040 55%, #6a4a20 100%); box-shadow: 0 0 14px rgba(255,190,90,0.9); }
#regionMap .rm-q { position: absolute; top: -18px; color: #ffd15c; font-weight: bold; font-size: 15px; text-shadow: 0 0 6px rgba(255,200,60,0.9); }
#regionMap .rm-legend { display: flex; justify-content: center; gap: 18px; margin: 10px 18px 0; font-size: 12px; color: var(--parch-dim); }
#regionMap .rm-foot { text-align: center; margin-top: 12px; }
`;

const tt = (k, fb) => { const v = G.t?.(k); return v && v !== k ? v : fb; };

export class RegionMapPanel {
  init() {
    injectCSS('regionMap', CSS);
    this.titleEl = el('div', { class: 'panel-title', text: 'Reisekarte' });
    this.subEl = el('div', { class: 'rm-sub' });
    this.mapEl = el('div', { class: 'rm-map' });
    this.legendEl = el('div', { class: 'rm-legend' });
    this.el = el('div', { id: 'regionMap' },
      el('div', { class: 'modal-backdrop', onclick: () => G.ui.close('regionMap') }),
      el('div', { class: 'rm-box panel interactive' },
        this.titleEl,
        el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('regionMap') }),
        this.subEl, this.mapEl, this.legendEl,
        el('div', { class: 'rm-foot' }, el('button', { class: 'btn small', text: tt('saga.map', 'Weltkarte'), onclick: () => { G.ui.close('regionMap'); G.ui.worldMap?.open?.(); } }), el('button', { class: 'btn small', text: tt('ui.close', 'Schließen'), onclick: () => G.ui.close('regionMap') }))));
    G.ui.register('regionMap', { el: this.el, modal: true, pauses: false, onOpen: () => this.render() });
  }

  render() {
    const S = G.signposts;
    const reg = regionOf(G.world?.id) || REGIONS.wendelauen;
    const name = (a) => G.waypoints?.areaName?.(a) || a;
    this.titleEl.textContent = tt(`regions.${reg.id}`, 'Wendelauen');
    this.subEl.textContent = tt('travel.map_sub', 'Wähle einen bekannten Ort. Gereist wird zu Fuß, die Wege sind sicher.');
    this.mapEl.innerHTML = '';
    if (!S) return;
    const places = S.knownPlaces(reg.id);
    const byId = new Map(places.map((p) => [p.id, p]));
    const show = (p) => p.known || p.here;
    // Wege: Eingänge zu Fuß (durchgezogen) zwischen sichtbaren Orten
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    for (const [a, b] of reg.links) {
      const A = byId.get(a), B = byId.get(b);
      if (!A || !B || !show(A) || !show(B)) continue;
      const l = document.createElementNS(NS, 'line');
      Object.entries({ x1: A.map[0], y1: A.map[1], x2: B.map[0], y2: B.map[1], stroke: '#8c7348', 'stroke-width': 0.6, 'stroke-dasharray': '1.6 1.2' }).forEach(([k, v]) => l.setAttribute(k, v));
      svg.append(l);
    }
    this.mapEl.append(svg);
    // Questziele in Dungeons markieren auch den Ort davor
    const questAt = new Set(places.filter((p) => p.quest).flatMap((p) => [p.area, p.questVia].filter(Boolean)));
    for (const p of places) {
      if (!show(p)) continue;
      const go = p.travel && !p.here;
      const pin = el('div', { class: 'rm-pin interactive' + (p.travel ? '' : ' walk') + (go ? ' go' : '') + (p.here ? ' here' : ''), dataset: { area: p.area } },
        el('span', { class: 'rm-dot' }), el('span', { text: name(p.area) }));
      pin.style.left = p.map[0] + '%'; pin.style.top = p.map[1] + '%';
      if (questAt.has(p.area)) pin.prepend(el('span', { class: 'rm-q', text: '!' }));
      pin.title = p.here ? tt('travel.here', 'Du bist hier') : p.travel ? tt('travel.go', 'Hierher reisen') : tt('travel.walk', 'Nur zu Fuß erreichbar');
      if (go) pin.addEventListener('click', () => { G.audio?.play?.('ui_confirm'); S.travel(p.area); });
      this.mapEl.append(pin);
    }
    this.legendEl.innerHTML = '';
    this.legendEl.append(
      el('span', { text: '● ' + tt('travel.legend_travel', 'Reiseziel') }),
      el('span', { text: '• ' + tt('travel.legend_walk', 'nur zu Fuß') }),
      el('span', { text: '! ' + tt('travel.legend_quest', 'Questziel') }));
  }
}
