// Inspektor der Werkstatt. Acht Blätter an einer Leiste: das gewählte Bauteil, der Stil des Hauses, sein Zweck,
// der Eingang, der Bauplatz, alle Bauteile, eigene Schichtwände und der Bauplan mit Kosten und Prüfung.
import { el } from '../ui/dom.js';
import { ARCHITECTURAL_STYLES, ROOF_STYLES, SURFACE_TEXTURES, PART_REGISTRY, isRoofCovering, resolveComponentStyleConfig, resolveComponentEffectivePart } from '../worldsys/buildingBlueprints.js';
import { POLYHAVEN_CATALOG } from './polyhavenCatalog.js';
import { WallLayerManager, LAYER_TYPES } from './wallLayers.js';
import { buildingWorkshop as ws } from './buildingWorkshop.js';
import { BLUEPRINT_CATEGORIES, MAX_COMPONENT_COUNT, MAX_WORKSHOP_RADIUS, getFloorAtElevation } from './blueprintSchema.js';
import { soft, ico, tip, btn, seg, toggle, num, slider, row, head, note, textField, refill, thumb, partOf, partName, departmentOf, tintsOf, palettes, fmt, TINT_KINDS, RES_NAMES } from './studioKit.js';

const DEG = 180 / Math.PI;
const deg = (r) => ((Math.round((r || 0) * DEG) % 360) + 360) % 360;
const SECTIONS = [
  ['part', 'Bauteil', 'part'], ['style', 'Stil', 'style'], ['use', 'Zweck', 'house'], ['entry', 'Eingang', 'entry'],
  ['plot', 'Platz', 'plot'], ['parts', 'Teile', 'list'], ['strata', 'Schichten', 'strata'], ['plan', 'Bauplan', 'plan'],
];
const SLOTS = [['upper', 'Wandfläche'], ['lower', 'Sockel'], ['frame', 'Gebälk']];
const USES = [
  ['residence', 'Wohnhaus', 'house', 'Wohnraum und Schlafplätze für Siedler'], ['crafting', 'Handwerk', 'anvil', 'Werkstatt für Meister, Gesellen und Helfer'],
  ['farm', 'Hof', 'wheat', 'Ackerbau und Tierhaltung'], ['tavern', 'Taverne', 'lamp', 'Treffpunkt und Fremdenzimmer'],
  ['barracks', 'Kaserne', 'shield', 'Wachposten und Ausrüstung'], ['citadel', 'Schloss', 'crown', 'Herrschersitz und Ratskammer'],
];
const CRAFTS = [['schmiede', 'Schmiede'], ['schreinerei', 'Schreinerei'], ['weberei', 'Weberei'], ['alchemie', 'Alchemie'], ['steinmetz', 'Steinmetz']];
const FARMS = [['weizen', 'Weizen'], ['gemuese', 'Gemüse'], ['vieh', 'Vieh'], ['obst', 'Obst']];
const ZONES = [['spawn', 'Ankunft'], ['work', 'Arbeit'], ['living', 'Wohnen'], ['storage', 'Lager']];
const WINDS = [['Süd', 0], ['Südost', 45], ['Ost', 90], ['Nordost', 135], ['Nord', 180], ['Nordwest', 225], ['West', 270], ['Südwest', 315]];

/** Bedarf und Nutzen eines Gebäudezwecks, wie er im Bauplan steht. */
export function purposeFigures(s) {
  const crew = (s.masterSlots || 0) + (s.journeymanSlots || 0) + (s.helperSlots || 0), beds = s.beds || 4;
  switch (s.archetype) {
    case 'crafting': return { need: { food: crew * 2, wood: 2, gold: (s.masterSlots || 0) * 4 + (s.journeymanSlots || 0) * 2 }, gives: [s.masterSlots ? 'Meisterbetrieb' : 'Handwerkshütte', `${Math.max(5, crew * 6)} Waren am Tag`] };
    case 'farm': { const h = s.helperSlots || 3; return { need: { wood: 2, gold: h }, gives: [`${h * 16} Nahrung am Tag`, `${h * 2} Plätze im Kornlager`] }; }
    case 'tavern': return { need: { food: 8, wood: 2, gold: 5 }, gives: [`${s.beds || 2} Gästebetten`, '25 % mehr Zufriedenheit'] };
    case 'barracks': { const g = s.journeymanSlots || 4; return { need: { food: g * 3, wood: 1, gold: g * 3 }, gives: [`${g} Wachen`, `${g * 15} Verteidigung`] }; }
    case 'citadel': return { need: { food: 14, wood: 4, gold: 20 }, gives: ['Sitz der Herrschaft', 'Platz für 120 Siedler mehr'] };
    default: return { need: { food: beds * 2, wood: Math.max(1, Math.round(beds * 0.5)) }, gives: [`${beds} Bewohner`, `${beds * 3} Gold Steuern am Tag`] };
  }
}

/** Bauprüfung: was einem Haus noch fehlt. */
export function inspectPlan() {
  const bp = ws.currentBlueprint.blueprint, list = bp.components, cat = ws.currentBlueprint.metadata.category;
  const parts = list.map((c) => [c, partOf(c.assetId)]).filter(([, p]) => p);
  const has = (fn) => parts.some(([c, p]) => fn(p, c));
  const walls = parts.filter(([c, p]) => p.category === 'wall' && !/^corner/.test(p.family || '') && (c.position?.y || 0) < 0.3).length;
  const isHouse = walls >= 4 || ['housing', 'production', 'citadel'].includes(cat);
  const r = ws.getPlotRadius(), out = list.filter((c) => Math.hypot(c.position.x, c.position.z) > r).length;
  const floating = parts.filter(([, p]) => p.category === 'roof' && isRoofCovering(p)).length && !walls;
  const e = ws.getEntryConfig();
  const res = [];
  const add = (ok, text, fix = null, label = '') => res.push({ ok, text, fix, label });
  add(list.length > 0, list.length ? `${list.length} von höchstens ${MAX_COMPONENT_COUNT} Bauteilen` : 'Noch kein Bauteil gesetzt');
  if (isHouse) {
    add(walls >= 4, walls >= 4 ? 'Außenwände stehen' : 'Es fehlen Außenwände im Erdgeschoss');
    add(has((p) => isRoofCovering(p)), has((p) => isRoofCovering(p)) ? 'Dach sitzt' : 'Es fehlt ein Dach');
    add(has((p) => /floor|cobble/.test(p.id)), has((p) => /floor|cobble/.test(p.id)) ? 'Boden liegt' : 'Es fehlt ein Fußboden');
    const door = has((p) => /^wall_(door|arch)/.test(p.family || '') || /door/.test(p.id));
    add(door, door ? 'Man kommt hinein' : 'Es fehlt eine Tür');
    add(has((p) => p.category === 'lighting' || /campfire/.test(p.id)), has((p) => p.category === 'lighting' || /campfire/.test(p.id)) ? 'Licht brennt' : 'Es fehlt eine Lichtquelle');
  }
  if (floating) add(false, 'Das Dach schwebt ohne Wände');
  add(!out, out ? `${out} Bauteile ragen über den Bauplatz hinaus` : 'Alles liegt auf dem Bauplatz', out ? () => ws.setPlotRadius(Math.ceil(Math.max(...list.map((c) => Math.hypot(c.position.x, c.position.z))) + 1)) : null, 'Platz vergrößern');
  const near = Math.hypot(e.point.x, e.point.z) <= r && Math.hypot(e.spawnPoint.x, e.spawnPoint.z) <= r + 2;
  add(near, near ? 'Eingang und Ankunftspunkt sind gesetzt' : 'Der Ankunftspunkt liegt abseits', near ? null : () => ws.autoDetectEntryFromDoors(), 'An Tür ausrichten');
  return res;
}

const styleHex = (key) => SURFACE_TEXTURES[key]?.hex || '#8b7355';

export class StudioInspector {
  constructor(ui) {
    this.ui = ui;
    this.section = 'style';
    this.open = true;
    this.find = '';
    this.rail = el('nav', { class: 'bm-rail ws-rail' });
    this.title = el('div', { class: 'bm-title' });
    this.body = el('div', { class: 'bm-list ws-body' });
    this.foot = el('div', { class: 'ws-foot' });
    this.root = el('aside', { class: 'bm-panel ws-insp' },
      el('div', { class: 'bm-main' }, el('div', { class: 'bm-head' }, this.title, tip(el('button', { type: 'button', class: 'bm-x', onclick: () => this.fold(true) }, ico('close')), 'Inspektor zuklappen', '', 'I')), this.body, this.foot),
      this.rail);
    this.tab = el('button', { type: 'button', class: 'bm-tab ws-tab right', onclick: () => this.fold(false) }, el('span', { text: 'Inspektor' }), ico('gear'));
  }

  fold(shut) {
    this.open = !shut;
    this.ui.layout();
    if (this.open) this.render();
  }

  show(id) {
    const changed = this.section !== id;
    this.section = id;
    ws.setEntryEditing(id === 'entry' && this.open);
    if (!this.open) { this.open = true; this.ui.layout(); }
    this.render();
    if (changed) this.body.scrollTop = 0;
  }

  render() {
    if (!ws.currentBlueprint || !this.open) return;
    const n = ws.selection.size;
    this.rail.replaceChildren(...SECTIONS.map(([id, name, icon]) => el('button', { type: 'button', class: `bm-dept ${id === this.section ? 'on' : ''}`, onclick: () => this.show(id) },
      el('i', { html: ico(icon).innerHTML }), el('span', { text: name }), id === 'part' && n ? el('em', { class: 'ws-badge', text: String(n) }) : null)));
    this.foot.replaceChildren();
    const [title, sub, ...kids] = this[`_${this.section}`]();
    this.title.replaceChildren(el('h2', { text: title }), el('p', { text: sub }));
    this.root.dataset.section = this.section;
    refill(this.body, ...kids);
  }

  /** Beim Ziehen nur die Zahlen nachführen. */
  live() {
    if (!this.open || this.section !== 'part') return;
    const c = ws.getSelectedComponent();
    if (!c || ws.selection.size > 1) return;
    for (const [k, v, d] of [['px', c.position.x, 2], ['py', c.position.y, 2], ['pz', c.position.z, 2], ['ry', deg(c.rotation?.y), 0]]) {
      const n = this.body.querySelector(`[data-k="${k}"]`);
      if (n && n !== document.activeElement) n.value = fmt(v, d);
    }
  }

  // ---- Bauteil -------------------------------------------------------------------------------------------------
  _part() {
    const sel = ws.getSelection(), c = ws.getSelectedComponent();
    if (!sel.length || !c) return this._idle();
    const many = sel.length > 1, part = partOf(c.assetId), floors = ws.getFloors();
    const name = many ? `${sel.length} Bauteile` : partName(c);
    const floor = floors[getFloorAtElevation(floors, c.position.y)]?.name.replace(/\s*\(.*\)$/, '');
    const sub = many ? 'Gemeinsam bewegen, drehen und färben' : `${floor} · ${fmt(c.position.y, 2)} m hoch`;
    this.foot.replaceChildren(
      btn('duplicate', 'Kopieren', () => ws.duplicateSelected(), { title: 'Duplizieren', key: 'Strg+D' }),
      btn('focus', 'Ansehen', () => ws.focusSelectedOrCenter(), { title: 'Auswahl heranholen', key: 'F' }),
      btn('delete', 'Löschen', () => ws.deleteSelected(), { cls: 'bad', key: 'Entf' }));

    const turn = (a, icon, label, key) => tip(el('button', { type: 'button', class: 'bm-rot', onclick: () => ws.rotateSelected('y', a) }, ico(icon)), label, '', key);
    const kids = [];
    if (many) {
      const kinds = new Map();
      for (const s of sel) { const k = partName(s); kinds.set(k, (kinds.get(k) || 0) + 1); }
      kids.push(el('ul', { class: 'ws-kinds' }, ...[...kinds].slice(0, 8).map(([k, n]) => el('li', {}, el('b', { text: `${n}×` }), k)), kinds.size > 8 ? el('li', { class: 'dim', text: `und ${kinds.size - 8} weitere Arten` }) : null));
    } else kids.push(el('div', { class: 'ws-hero' }, thumb(resolveComponentEffectivePart(c, ws.currentBlueprint.blueprint) || part)));

    kids.push(head('Lage'));
    if (many) {
      const s = ws.gridSnap || 0.1, push = (x, y, z, icon, label) => tip(el('button', { type: 'button', class: 'bm-rot', onclick: () => ws.translateSelected(x, y, z) }, ico(icon)), label);
      kids.push(row('Verschieben', el('div', { class: 'ws-pad' }, push(-s, 0, 0, 'rotate_left', 'Nach Westen'), push(s, 0, 0, 'rotate_right', 'Nach Osten'), push(0, 0, -s, 'up', 'Nach Norden'), push(0, 0, s, 'down', 'Nach Süden'))),
        row('Höhe', el('div', { class: 'ws-pad' }, push(0, 0.1, 0, 'plus', '10 cm höher'), push(0, -0.1, 0, 'minus', '10 cm tiefer'))));
    } else {
      const at = (axis) => (v) => { const d = v - c.position[axis]; ws.translateSelected(axis === 'x' ? d : 0, axis === 'y' ? d : 0, axis === 'z' ? d : 0); };
      const o = { step: ws.gridSnap || 0.05, digits: 2, unit: 'm' };
      kids.push(row('Ost – West', num('px', c.position.x, at('x'), { ...o, label: 'Lage Ost-West' })),
        row('Süd – Nord', num('pz', c.position.z, at('z'), { ...o, label: 'Lage Süd-Nord' })),
        row('Höhe', num('py', c.position.y, at('y'), { step: 0.1, min: 0, max: 25, digits: 2, unit: 'm', label: 'Höhe' })));
    }
    kids.push(row('Drehung', el('div', { class: 'ws-turn' }, turn(Math.PI / 2, 'rotate_left', 'Viertel nach links', 'Q'),
      many ? null : num('ry', deg(c.rotation?.y), (v) => ws.editSelected((x) => { x.rotation = { x: 0, z: 0, ...x.rotation, y: (((v % 360) + 360) % 360) / DEG }; }), { step: 15, digits: 0, unit: '°', label: 'Drehung' }),
      turn(-Math.PI / 2, 'rotate_right', 'Viertel nach rechts', 'E'))));
    const size = c.scale?.x || 1, sizeTx = el('b', { class: 'ws-val', text: `${Math.round(size * 100)} %` });
    kids.push(row('Größe', slider('size', size, { min: 0.25, max: 2.5, step: 0.05, label: 'Größe', live: (v) => { sizeTx.textContent = `${Math.round(v * 100)} %`; ws.setComponentScale(v, false); }, commit: (v) => ws.setComponentScale(v) }), sizeTx));
    if (!many && part?.category === 'wall' && !c.wallTemplate && !/^corner/.test(part.family || '')) kids.push(toggle('Halbhoch', !!c.isHalfWall, (v) => ws.setComponentHalfWall(c.id, v), 'Brüstung in halber Raumhöhe'));
    if (c.rotation?.x || c.rotation?.z) kids.push(el('div', { class: 'ws-btns' }, btn('reset_rot', 'Aufrichten', () => ws.resetRotationSelected())));

    if (c.wallTemplate && !many) kids.push(head('Schichten'), el('div', { class: 'ws-btns' }, btn('strata', 'Schichten bearbeiten', () => this.show('strata'))));

    const swaps = many ? [] : this._swaps(part);
    if (swaps.length) kids.push(head('Austauschen'), el('div', { class: 'ws-swaps' }, ...swaps.map((p) => tip(el('button', { type: 'button', class: p.id === c.assetId ? 'on' : '', onclick: () => ws.swapSelected(p.id) }, thumb(p)), p.name))));

    const own = sel.some((x) => resolveComponentStyleConfig({ ...x, styleOverride: 'fachwerk_putz' }, ws.currentBlueprint.blueprint)), roof = !many && part && isRoofCovering(part);
    if (own) {
      const cur = c.styleOverride || null, cfg = resolveComponentStyleConfig(c, ws.currentBlueprint.blueprint);
      kids.push(head('Eigener Stil'), el('div', { class: 'ws-swatches' },
        this._swatch(null, 'Wie das Haus', ['#6b4828'], !cur, () => ws.setComponentStyleOverride(null)),
        ...ARCHITECTURAL_STYLES.map((s) => this._swatch(s.id, s.name, [styleHex(s.upper), styleHex(s.lower), styleHex(s.frame)], cur === s.id, () => ws.setComponentStyleOverride(s.id)))));
      if (cur && cfg) kids.push(...this._mix(cfg, (slot, v) => ws.setComponentSurfaceMix(slot, v)));
    } else if (roof) {
      kids.push(head('Eigene Deckung'), el('div', { class: 'ws-swatches' }, this._swatch(null, 'Wie das Haus', ['#6b4828'], !c.styleOverride, () => ws.setComponentStyleOverride(null)),
        ...ROOF_STYLES.map((r) => this._swatch(r.id, r.name, [r.color], c.styleOverride === r.id, () => ws.setComponentStyleOverride(r.id)))));
    }
    const kinds = [...new Set(sel.flatMap((x) => tintsOf(partOf(x.assetId))))];
    if (kinds.length) {
      kids.push(head('Farbe'));
      for (const k of kinds) kids.push(row(TINT_KINDS[k], el('div', { class: 'ws-dots' },
        tip(el('button', { type: 'button', class: `bm-dot raw ${c.tint ? '' : 'on'}`, onclick: () => ws.setTintSelected(null) }), 'Unbehandelt'),
        ...palettes(k).map((p) => tip(el('button', { type: 'button', class: `bm-dot ${c.tint === p.id ? 'on' : ''}`, style: `--c:${p.hex}`, onclick: () => ws.setTintSelected(p.id) }), p.name, p.desc)))));
    }
    return [name, sub, ...kids];
  }

  _idle() {
    const k = (keys, text) => el('li', {}, el('span', {}, ...keys.map((x) => el('kbd', { text: x }))), text);
    return ['Nichts gewählt', 'Klicke ein Bauteil auf dem Plan an',
      head('Auswählen'), el('ul', { class: 'ws-keys' }, k(['Klick'], 'Bauteil wählen'), k(['Umschalt', 'Klick'], 'Weitere dazunehmen'), k(['Umschalt', 'Ziehen'], 'Rahmen aufziehen'), k(['Strg', 'A'], 'Ganze Etage')),
      head('Bewegen'), el('ul', { class: 'ws-keys' }, k(['Ziehen'], 'Verschieben'), k(['Strg', 'Ziehen'], 'Anheben und absenken'), k(['Pfeile'], 'Um ein Raster rücken'), k(['Q', 'E'], 'Viertel drehen'), k(['R'], '15° drehen')),
      head('Bearbeiten'), el('ul', { class: 'ws-keys' }, k(['Strg', 'C'], 'Kopieren'), k(['Strg', 'V'], 'Auf der Etage einfügen'), k(['Strg', 'D'], 'Duplizieren'), k(['Entf'], 'Löschen')),
      head('Blick'), el('ul', { class: 'ws-keys' }, k(['Leere Fläche ziehen'], 'Umkreisen'), k(['Mittlere Taste'], 'Schieben'), k(['Mausrad'], 'Näher und weiter'), k(['Bild ↑', '↓'], 'Etage wechseln'), k(['X'], 'Obere Etagen ausblenden'))];
  }

  _swaps(part) {
    if (!part) return [];
    const fam = (p) => (p.family || '').replace(/_.*/, ''), dep = departmentOf(part);
    if (part.category === 'wall') return PART_REGISTRY.filter((p) => p.category === 'wall' && !p.isMultiLayer && p.style === part.style && fam(p) === fam(part));
    if (part.category === 'roof') { const size = /\d+x\d+/.exec(part.id)?.[0]; return PART_REGISTRY.filter((p) => p.category === 'roof' && (size ? /\d+x\d+/.test(p.id) && p.style === part.style : fam(p) === fam(part) && isRoofCovering(p) === isRoofCovering(part))); }
    const kind = /doorframe|door|shutters|win|banner|chimney|fence|tree|bush|stairs|balcony|vine|floor|crate|bed|table|chair|lantern/.exec(part.id)?.[0];
    const list = kind ? PART_REGISTRY.filter((p) => departmentOf(p) === dep && p.id.includes(kind) && (kind !== 'door' || !/frame/.test(p.id))) : [];
    return list.length > 1 ? list : [];
  }

  // ---- Stil ----------------------------------------------------------------------------------------------------
  _swatch(id, name, colors, on, pick, desc = '') {
    return tip(el('button', { type: 'button', class: `ws-sw ${on ? 'on' : ''}`, onclick: pick }, el('i', { style: `background:${colors.length > 1 ? `linear-gradient(180deg, ${colors[0]} 0 58%, ${colors[2] || colors[0]} 58% 68%, ${colors[1]} 68%)` : colors[0]}; border-color:${colors[2] || '#3a2616'}` }), el('span', { text: soft(name.replace(/\s*\(.*\)$/, '').replace(/^Vollflächig(er)? /, '')) })), name, desc);
  }

  _mix(cfg, set) {
    return SLOTS.map(([slot, label]) => row(label, el('div', { class: 'ws-dots' }, ...Object.entries(SURFACE_TEXTURES).map(([id, s]) =>
      tip(el('button', { type: 'button', class: `bm-dot sq ${cfg[slot] === id ? 'on' : ''}`, style: `--c:${s.hex}`, onclick: () => set(slot, id) }), s.name)))));
  }

  _style() {
    const bp = ws.currentBlueprint.blueprint, cur = bp.styleSet || null, roof = bp.roofStyle || null;
    const groups = new Map();
    for (const s of ARCHITECTURAL_STYLES) { if (!groups.has(s.group)) groups.set(s.group, []); groups.get(s.group).push(s); }
    const cfg = resolveComponentStyleConfig({ assetId: 'part_village_wall_plaster' }, bp);
    const kids = [head('Fassade'), el('div', { class: 'ws-swatches' }, this._swatch(null, 'Wie gesetzt', ['#6b4828'], !cur, () => ws.setBuildingStyleSet(null), 'Jedes Bauteil behält sein eigenes Aussehen.'))];
    for (const [g, list] of groups) kids.push(el('div', { class: 'ws-sub', text: g }), el('div', { class: 'ws-swatches' }, ...list.map((s) => this._swatch(s.id, s.name, [styleHex(s.upper), styleHex(s.lower), styleHex(s.frame)], cur === s.id || cur === s.legacyId, () => ws.setBuildingStyleSet(s.id), s.desc))));
    if (cur && cfg) kids.push(head('Flächen mischen'), ...this._mix(cfg, (slot, v) => ws.setBuildingSurfaceMix(slot, v)));
    kids.push(head('Dachdeckung'), el('div', { class: 'ws-swatches' }, this._swatch(null, 'Wie gesetzt', ['#6b4828'], !roof, () => ws.setBuildingRoofStyle(null)), ...ROOF_STYLES.map((r) => this._swatch(r.id, r.name, [r.color], roof === r.id, () => ws.setBuildingRoofStyle(r.id), r.desc))),
      note('Einzelne Bauteile können im Blatt „Bauteil“ davon abweichen.'));
    return ['Stil des Hauses', 'Mauerwerk, Gebälk und Dach in einem Zug', ...kids];
  }

  // ---- Zweck ---------------------------------------------------------------------------------------------------
  _use() {
    const meta = ws.currentBlueprint.metadata;
    const s = { archetype: null, beds: 4, craftType: 'schmiede', masterSlots: 1, journeymanSlots: 2, helperSlots: 2, farmType: 'weizen', ...(meta.buildingSpec || {}) };
    s.zones = { spawn: true, work: true, living: true, storage: true, ...(s.zones || {}) };
    const set = (p) => { meta.buildingSpec = { ...s, ...p }; this.ui.changed(); this.render(); };
    const n = (label, key, max, min = 0) => row(label, num(key, s[key], (v) => set({ [key]: v }), { min, max, label }));
    const chips = (list, key) => el('div', { class: 'ws-chips' }, ...list.map(([id, name]) => el('button', { type: 'button', class: `bm-chip ${s[key] === id ? 'on' : ''}`, text: name, onclick: () => set({ [key]: id }) })));
    const kids = [el('div', { class: 'ws-uses' }, ...USES.map(([id, name, icon, desc]) => tip(el('button', { type: 'button', class: s.archetype === id ? 'on' : '', onclick: () => set({ archetype: id }) }, ico(icon), el('b', { text: name })), name, desc)))];
    if (!s.archetype) kids.push(note('Der Zweck ist freiwillig. Er hält im Bauplan fest, wofür das Haus gedacht ist und wer darin lebt oder arbeitet.'));
    else {
      kids.push(head('Belegung'));
      if (s.archetype === 'residence') kids.push(n('Schlafplätze', 'beds', 16, 1));
      if (s.archetype === 'tavern') kids.push(n('Gästebetten', 'beds', 8, 1));
      if (s.archetype === 'crafting') kids.push(chips(CRAFTS, 'craftType'), n('Meister', 'masterSlots', 1), n('Gesellen', 'journeymanSlots', 4), n('Helfer', 'helperSlots', 8));
      if (s.archetype === 'farm') kids.push(chips(FARMS, 'farmType'), n('Knechte und Mägde', 'helperSlots', 8, 1));
      if (s.archetype === 'barracks') kids.push(n('Wachen', 'journeymanSlots', 12, 2));
      if (s.archetype === 'citadel') kids.push(note('Ein Herrschersitz hat feste Werte.'));
      const f = purposeFigures(s);
      kids.push(head('Bereiche'), el('div', { class: 'ws-chips' }, ...ZONES.map(([id, name]) => el('button', { type: 'button', class: `bm-chip ${s.zones[id] ? 'on' : ''}`, text: name, onclick: () => set({ zones: { ...s.zones, [id]: !s.zones[id] } }) }))),
        head('Richtwerte'), el('dl', { class: 'ws-dl' }, el('dt', { text: 'Braucht am Tag' }), el('dd', { text: Object.entries(f.need).filter(([, v]) => v).map(([k, v]) => `${v} ${RES_NAMES[k]}`).join(', ') }), el('dt', { text: 'Bringt' }), el('dd', { text: f.gives.join(', ') })),
        note('Diese Angaben stehen im Bauplan. Die Siedlung rechnet vorerst nur mit Baukosten und Bauteilen.'),
        el('div', { class: 'ws-btns' }, btn('close', 'Zweck entfernen', () => { delete meta.buildingSpec; this.ui.changed(); this.render(); })));
    }
    return ['Zweck', 'Wer hier wohnt oder arbeitet', ...kids];
  }

  // ---- Eingang -------------------------------------------------------------------------------------------------
  _entry() {
    const e = ws.getEntryConfig(), d = deg(e.direction), near = WINDS.reduce((a, w) => { const x = Math.min(Math.abs(w[1] - d), 360 - Math.abs(w[1] - d)); return x < a[1] ? [w[1], x] : a; }, [0, 999])[0];
    const pick = (text, fn) => () => { this.ui.pickText = text; ws.pickGround(fn); };
    const point = (key, label, p, set, text) => [head(label), row('Ost – West', num(`${key}x`, p.x, (v) => set(v, p.z), { step: 0.25, digits: 2, unit: 'm', label: `${label} Ost-West` })), row('Süd – Nord', num(`${key}z`, p.z, (v) => set(p.x, v), { step: 0.25, digits: 2, unit: 'm', label: `${label} Süd-Nord` })),
      el('div', { class: 'ws-btns' }, btn('entry', 'Auf dem Plan zeigen', pick(text, set)))];
    const dial = el('div', { class: 'ws-dial', style: `--a:${180 - d}deg` }, el('i'), ...WINDS.map(([name, a]) => tip(el('button', { type: 'button', class: a === near ? 'on' : '', style: `--a:${180 - a}deg`, onclick: () => ws.setEntryDirection(a / DEG) }, el('span', { text: name.replace(/(Süd|Nord|Ost|West|ost|west)/g, (m) => m[0].toUpperCase()) })), `Eingang nach ${name}en`)));
    return ['Eingang', 'Wo Siedler das Haus betreten',
      el('div', { class: 'ws-btns' }, btn('door', 'An der Tür ausrichten', () => { if (!ws.autoDetectEntryFromDoors()) this.ui.toast('Dieses Haus hat noch keine Tür.'); }, { cls: 'go', desc: 'Sucht die Haustür und setzt Richtung, Schwelle und Ankunftspunkt davor.' })),
      head('Richtung'), dial, row('Winkel', num('edir', d, (v) => ws.setEntryDirection((((v % 360) + 360) % 360) / DEG), { step: 5, unit: '°', label: 'Richtung des Eingangs' })),
      ...point('ep', 'Schwelle', e.point, (x, z) => ws.setEntryPoint(x, z), 'Klicke auf die Türschwelle.'),
      ...point('sp', 'Ankunftspunkt', e.spawnPoint, (x, z) => ws.setSpawnPoint(x, z), 'Klicke dorthin, wo Siedler vor dem Haus ankommen.'),
      toggle('Pfeil auf dem Plan zeigen', e.visible !== false, () => { ws.toggleEntryVisible(); this.render(); })];
  }

  // ---- Bauplatz ------------------------------------------------------------------------------------------------
  _plot() {
    const r = ws.getPlotRadius(), b = ws.currentBlueprint.blueprint.bounds, any = ws.currentBlueprint.blueprint.components.length;
    const val = el('b', { class: 'ws-val', text: `${fmt(r, r % 1 ? 1 : 0)} m` });
    const need = any ? Math.ceil(Math.max(...ws.currentBlueprint.blueprint.components.map((c) => Math.hypot(c.position.x, c.position.z))) + 1) : 4;
    return ['Bauplatz', 'Wie viel Grund das Haus bekommt',
      head('Halbmesser'), row('Größe', slider('plot', r, { min: 4, max: MAX_WORKSHOP_RADIUS, step: 1, label: 'Halbmesser', live: (v) => { val.textContent = `${v} m`; ws.setPlotRadius(v, false); }, commit: (v) => ws.setPlotRadius(v) }), val),
      seg([[6, 'Hütte'], [10, 'Haus'], [16, 'Gehöft'], [24, 'Anwesen']], r, (v) => { ws.setPlotRadius(v); ws.frameWholeBuilding(); }, { cls: 'wide', label: 'Übliche Größen' }),
      el('div', { class: 'ws-btns' }, btn('focus', `Auf das Haus zuschneiden (${Math.max(4, need)} m)`, () => ws.setPlotRadius(need), { disabled: !any })),
      head('Haus'), el('dl', { class: 'ws-dl' }, el('dt', { text: 'Breite' }), el('dd', { text: any ? `${fmt(b.size.x, 1)} m` : '–' }), el('dt', { text: 'Tiefe' }), el('dd', { text: any ? `${fmt(b.size.z, 1)} m` : '–' }), el('dt', { text: 'Höhe' }), el('dd', { text: any ? `${fmt(b.height, 1)} m` : '–' })),
      head('Ansicht'), row('Untergrund', seg([['plan', 'Zeichentisch'], ['wiese', 'Wiese']], ws.ground, (v) => ws.setGround(v), { cls: 'wide' })), row('Licht', seg([['tag', 'Tag'], ['abend', 'Abend']], ws.daylight, (v) => ws.setDaylight(v), { cls: 'wide' }))];
  }

  // ---- Teileliste ----------------------------------------------------------------------------------------------
  _parts() {
    const all = ws.currentBlueprint.blueprint.components, floors = ws.getFloors(), q = this.find.toLowerCase();
    const input = el('input', { type: 'text', class: 'bm-search-in', value: this.find, placeholder: 'In diesem Haus suchen', spellcheck: false, dataset: { k: 'find' } });
    input.addEventListener('input', () => { this.find = input.value; this.render(); });
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { this.find = ''; input.value = ''; input.blur(); this.render(); } });
    const kids = [el('label', { class: 'bm-search' }, ico('search'), input)];
    floors.forEach((f, i) => {
      const groups = new Map();
      for (const c of all) {
        if (getFloorAtElevation(floors, c.position.y) !== i) continue;
        const name = partName(c);
        if (q && !name.toLowerCase().includes(q)) continue;
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name).push(c);
      }
      if (!groups.size) return;
      const n = [...groups.values()].reduce((a, l) => a + l.length, 0);
      kids.push(head(f.name.replace(/\s*\(.*\)$/, ''), String(n)), ...[...groups].sort((a, b) => b[1].length - a[1].length).map(([name, list]) => {
        const ids = list.map((c) => c.id), on = ids.some((id) => ws.selection.has(id));
        return el('button', { type: 'button', class: `ws-line ${on ? 'on' : ''}`, onclick: (e) => {
          // Erster Klick wählt alle gleichen, weitere gehen sie einzeln durch.
          if (e.shiftKey) { ws.selectMany([...ws.selection, ...ids]); return; }
          const solo = ws.selection.size === 1 && ids.includes(ws.selectedComponentId), full = ws.selection.size === ids.length && on;
          if (ids.length > 1 && (full || solo)) ws.selectMany([ids[solo ? (ids.indexOf(ws.selectedComponentId) + 1) % ids.length : 0]]); else ws.selectMany(ids);
        } }, thumb(partOf(list[0].assetId)), el('span', { text: name }), el('b', { text: `${list.length}×` }));
      }));
    });
    if (kids.length === 1) kids.push(el('p', { class: 'bm-none', text: all.length ? 'Nichts gefunden.' : 'Noch steht nichts auf dem Plan.' }));
    return ['Teile', all.length === 1 ? 'Ein Bauteil' : `${all.length} Bauteile, nach Etagen`, ...kids];
  }

  // ---- Schichtwände --------------------------------------------------------------------------------------------
  _strata() {
    const c = ws.getSelectedComponent(), bound = c?.wallTemplate && ws.selection.size === 1 ? c : null;
    if (bound) this.tpl = JSON.parse(JSON.stringify(bound.wallTemplate));
    else if (!this.tpl) this.tpl = JSON.parse(JSON.stringify(WallLayerManager.getAllTemplates()[0]));
    const t = this.tpl, all = WallLayerManager.getAllTemplates();
    const push = (commit = true) => { t.totalHeight = WallLayerManager.calculateTotalHeight(t); if (bound) ws.updateComponentWallTemplate(bound.id, t, commit); };
    const redo = () => { push(); this.render(); };
    const strip = (w) => { const h = WallLayerManager.calculateTotalHeight(w) || 1; return el('i', { class: 'ws-strip' }, ...[...w.layers].reverse().map((l) => el('span', { class: l.type === LAYER_TYPES.VERTICAL_GROUP ? 'v' : '', style: `flex:${(Number(l.height) || 0.8) / h}; --c:${this._matHex(l.materialKey)}` }))); };
    const load = (w) => { this.tpl = JSON.parse(JSON.stringify(w)); if (bound) ws.updateComponentWallTemplate(bound.id, this.tpl); this.render(); };
    const kids = [head('Vorlagen'), el('div', { class: 'ws-swaps tpl' }, ...all.map((w) => tip(el('button', { type: 'button', class: w.id === t.id ? 'on' : '', onclick: () => load(w) }, strip(w)), w.name.replace(/\s*\(.*\)$/, ''), bound ? 'Auf die gewählte Wand anwenden' : ''))),
      bound ? note('Änderungen wirken sofort auf die gewählte Wand.') : el('div', { class: 'ws-btns' }, btn('plus', 'Wand aufstellen', () => ws.addMultiLayerWall(t), { cls: 'go' })),
      head('Wand'), row('Name', textField('tname', t.name, (v) => { if (v) { t.name = v; push(); } })),
      row('Breite', num('twidth', t.wallWidth || 4, (v) => { t.wallWidth = v; push(); }, { step: 0.5, min: 1, max: 8, digits: 1, unit: 'm', label: 'Breite' })),
      row('Stärke', num('tthick', (t.wallThickness || 0.28) * 100, (v) => { t.wallThickness = v / 100; push(); }, { step: 2, min: 15, max: 60, unit: 'cm', label: 'Stärke' })),
      row('Höhe', el('b', { class: 'ws-val', text: `${fmt(WallLayerManager.calculateTotalHeight(t), 2)} m` })),
      head('Schichten von oben nach unten', String(t.layers.length))];
    const mats = (l) => {
      const s = el('select', { class: 'ws-select', dataset: { k: `m${l.id}` }, onchange: () => { l.materialKey = s.value; redo(); } },
        el('optgroup', { label: 'Aus dem Spiel' }, ...Object.entries(SURFACE_TEXTURES).map(([id, x]) => el('option', { value: id, text: x.name }))),
        el('optgroup', { label: 'Poly Haven (wird aus dem Netz geladen)' }, ...POLYHAVEN_CATALOG.map((x) => el('option', { value: x.id, text: x.name }))));
      s.value = l.materialKey;
      s.addEventListener('keydown', (e) => e.stopPropagation());
      return s;
    };
    [...t.layers].map((l, i) => [l, i]).reverse().forEach(([l, i]) => {
      const swap = (j) => { [t.layers[i], t.layers[j]] = [t.layers[j], t.layers[i]]; redo(); };
      kids.push(el('div', { class: 'ws-layer' },
        el('div', { class: 'ws-layerhead' }, el('i', { style: `background:${this._matHex(l.materialKey)}` }), mats(l),
          el('button', { type: 'button', class: 'bm-x', disabled: i === t.layers.length - 1, onclick: () => swap(i + 1), attrs: { 'aria-label': 'Nach oben' } }, ico('up')), el('button', { type: 'button', class: 'bm-x', disabled: !i, onclick: () => swap(i - 1), attrs: { 'aria-label': 'Nach unten' } }, ico('down')),
          el('button', { type: 'button', class: 'bm-x', disabled: t.layers.length < 2, onclick: () => { t.layers.splice(i, 1); redo(); }, attrs: { 'aria-label': 'Schicht entfernen' } }, ico('delete'))),
        row('Höhe', num(`h${l.id}`, Number(l.height) || 0.8, (v) => { l.height = v; redo(); }, { step: 0.1, min: 0.1, max: 4, digits: 2, unit: 'm', label: 'Schichthöhe' })),
        row('Vorsprung', num(`d${l.id}`, (Number(l.depthOffset) || 0) * 100, (v) => { l.depthOffset = v / 100; push(); }, { step: 1, min: -5, max: 15, unit: 'cm', label: 'Vorsprung' })),
        row('Aufbau', seg([[LAYER_TYPES.HORIZONTAL, 'Fläche'], [LAYER_TYPES.VERTICAL_GROUP, 'Lamellen']], l.type || LAYER_TYPES.HORIZONTAL, (v) => { l.type = v; if (v === LAYER_TYPES.VERTICAL_GROUP) { l.subdivisionCount ||= 8; l.uvRotation = 90; } redo(); }, { cls: 'wide' })),
        l.type === LAYER_TYPES.VERTICAL_GROUP ? row('Lamellen', num(`n${l.id}`, l.subdivisionCount || 8, (v) => { l.subdivisionCount = v; push(); }, { min: 2, max: 16, label: 'Anzahl der Lamellen' })) : null,
        row('Maserung', seg([[0, 'Liegend'], [90, 'Stehend']], l.uvRotation === 90 ? 90 : 0, (v) => { l.uvRotation = v; redo(); }, { cls: 'wide' })), row('Färbung', el('input', { type: 'color', class: 'ws-color', value: l.color || '#ffffff', onchange: (e) => { l.color = e.target.value; push(); }, attrs: { 'aria-label': 'Färbung' } }))));
    });
    kids.push(el('div', { class: 'ws-btns' }, btn('plus', 'Schicht auflegen', () => { t.layers.push({ id: `layer_${Date.now()}`, name: `Schicht ${t.layers.length + 1}`, type: LAYER_TYPES.HORIZONTAL, height: 0.4, depthOffset: 0.02, materialKey: 'wood', color: '#ffffff', uvRotation: 0 }); redo(); }),
      btn('save', 'Als Vorlage merken', () => { const d = WallLayerManager.saveTemplate({ ...JSON.parse(JSON.stringify(t)), id: all.some((w) => w.isBuiltin && w.id === t.id) ? undefined : t.id }); if (d) { this.tpl.id = d.id; this.ui.toast(`Wandvorlage „${d.name}“ gemerkt.`); this.render(); } }),
      all.some((w) => !w.isBuiltin && w.id === t.id) ? btn('delete', 'Vorlage löschen', () => { WallLayerManager.deleteTemplate(t.id); this.tpl = null; this.render(); }, { cls: 'bad' }) : null));
    return ['Schichtwand', bound ? 'Die gewählte Wand, Schicht für Schicht' : 'Eigene Wände aus Schichten aufbauen', ...kids];
  }

  _matHex(key) { return SURFACE_TEXTURES[key]?.hex || POLYHAVEN_CATALOG.find((x) => x.id === key)?.hex || '#8b7355'; }

  // ---- Bauplan -------------------------------------------------------------------------------------------------
  _plan() {
    const doc = ws.currentBlueprint, m = doc.metadata, st = doc.blueprint.stats || {}, checks = inspectPlan(), open = checks.filter((c) => !c.ok).length;
    const cost = Object.entries(st.estimatedCost || {}).filter(([, v]) => v > 0);
    const cat = el('div', { class: 'ws-chips' }, ...BLUEPRINT_CATEGORIES.map((c) => el('button', { type: 'button', class: `bm-chip ${m.category === c.id ? 'on' : ''}`, text: c.name, onclick: () => { m.category = c.id; this.ui.changed(); this.render(); } })));
    return ['Bauplan', open ? (open === 1 ? 'Ein Punkt ist noch offen' : `${open} Punkte sind noch offen`) : 'Bereit zum Bauen',
      head('Bauprüfung'), el('ul', { class: 'ws-checks' }, ...checks.map((c) => el('li', { class: c.ok ? 'ok' : 'no' }, ico(c.ok ? 'check' : 'warning'), el('span', { text: c.text }), c.fix ? btn('', c.label, c.fix) : null))),
      head('Baukosten'), cost.length ? el('dl', { class: 'ws-dl' }, ...cost.flatMap(([k, v]) => [el('dt', { text: RES_NAMES[k] || k }), el('dd', { text: v.toLocaleString('de-DE') })])) : note('Noch keine.'),
      head('Einordnung'), cat,
      head('Beschreibung'), textField('desc', m.description || '', (v) => { m.description = v; this.ui.changed(); }, { area: true, cls: 'ws-text area', max: 400, placeholder: 'Was ist das für ein Haus?' }),
      el('dl', { class: 'ws-dl' }, el('dt', { text: 'Entworfen von' }), el('dd', { text: m.authorName || 'Unbekannt' }))];
  }
}
