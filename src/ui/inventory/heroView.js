// Linke Hälfte der Heldenansicht: der Held auf seiner Bühne (heroStage.js), die elf Ausrüstungsplätze im Bogen um ihn
// herum, Fäden vom Platz zur Körperstelle und die Wertetafel. Fährt man im Inventar über ein Stück, trägt der Held es
// sofort zur Probe, und jeder Wert zeigt, wie er sich ändern würde.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { EQUIP_SLOTS } from '../../inventory/equipment.js';
import { gearPower } from '../../items/itemStats.js';
import { RUN_SPEED_REF } from '../../game/stats.js';
import { getClass } from '../../data/classes.js';
import { ELEMENT_COLORS } from './art.js';
import { showItemTooltip, hideItemTooltip, equipmentWith, comparisonTarget, nf } from './tooltipView.js';

const t = (k, p) => G.t?.(k, p) ?? k;
const GLYPH_MODEL = {
  weapon: 'wpn_sword1h_b', offhand: 'shield_b', helm: 'helm_b', chest: 'chest_d', legs: 'glw_legs', shoulders: 'shoulder_c', gloves: 'drop_gloves',
  boots: 'drop_boots', belt: 'drop_belt', ring1: 'drop_ring', ring2: 'drop_ring', amulet: 'drop_amulet',
};
// Bogen um die Figur: Seite (−1 links, 1 rechts) und Zeile; Waffen groß am Boden, die Ringe teilen sich eine Zeile, Gürtel und Beine auch
const PLACE = {
  helm: [-1, 1], shoulders: [-1, 2], chest: [-1, 3], gloves: [-1, 4], weapon: [-1, 5],
  amulet: [1, 1], ring1: [1, 2], ring2: [1, 2], belt: [1, 3], legs: [1, 3], boots: [1, 4], offhand: [1, 5],
};
const BOW = [0, 0.42, 0.12, 0, 0.12, 0.34];
const RARITY = { common: '#b9b09c', magic: '#6f8dff', rare: '#ffd54a', legendary: '#ff8a2a', unique: '#f0c878' };
const SVG = 'http://www.w3.org/2000/svg';

/** Alle Werte der Tafel aus einem Wertesatz (G.stats.preview / G.player.stats). */
function sheet(s, equipment) {
  const p = G.player, base = (RUN_SPEED_REF * (getClass(p.cls).base?.moveSpeed || 5)) / 5;
  return {
    dps: s.dps, life: s.maxHp, armor: s.armor, power: gearPower(equipment),
    dmg: ((s.dmgMin + s.dmgMax) / 2) * s.dmgMult, aps: s.aps, crit: s.critChance, critDmg: s.critDmg, cast: (s.castSpeed - 1) * 100, area: s.areaDmg, cdr: s.cdr * 100, elite: s.dmgVsElites,
    regen: s.lifeRegen, loh: s.lifeOnHit, steal: s.lifeSteal, block: s.blockChance, dred: s.dmgReductionPct, thorns: s.thorns,
    res: s.resourceMax, resReg: s.resourceRegen, move: (s.moveSpeed / base) * 100, gold: s.goldFind, magic: s.magicFind, xp: s.xpPct,
    ...Object.fromEntries(Object.entries(s.resist).map(([k, v]) => ['r_' + k, v * 100])),
  };
}
// [Schlüssel, Textschlüssel, Nachkommastellen, Einheit, Vorzeichen, nur zeigen wenn ≠ 0]
const GROUPS = [
  ['offence', [['dmg', 'damage', 0], ['aps', 'attack_speed', 2, '/s'], ['crit', 'crit_chance', 1, ' %'], ['critDmg', 'crit_damage', 0, ' %', 1], ['cast', 'cast_speed', 0, ' %', 1], ['area', 'area_damage', 0, ' %', 1], ['cdr', 'cdr', 0, ' %', 0, 1], ['elite', 'elite_damage', 0, ' %', 1, 1]]],
  ['defence', [['regen', 'life_regen', 1, '/s', 1], ['block', 'block_chance', 0, ' %', 0, 1], ['dred', 'damage_reduction', 0, ' %', 0, 1], ['loh', 'life_on_hit', 0, '', 1, 1], ['steal', 'life_steal', 1, ' %', 0, 1], ['thorns', 'thorns', 0, '', 0, 1]]],
  ['utility', [['res', 'resource_max', 0], ['resReg', 'resource_regen', 1, '/s', 1], ['move', 'move_speed', 0, ' %'], ['gold', 'gold_find', 0, ' %', 1], ['magic', 'magic_find', 0, ' %', 1], ['xp', 'xp_gain', 0, ' %', 1, 1]]],
];

export class HeroView {
  constructor(ui) {
    this.ui = ui;
    this.stage = ui.stage;
    this.slots = {};
    this.threads = {};
    this.el = el('section', { class: 'hv' });
    this.statsEl = el('div', { class: 'hv-stats' });
    this.ring = el('div', { class: 'hv-ring' });
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.classList.add('hv-threads');
    this.figure = el('div', { class: 'hv-figure' });
    this.ground = el('div', { class: 'hv-ground' }, el('span'));
    this.ring.append(this.figure, this.ground);
    for (const s of EQUIP_SLOTS) this._slot(s);
    this.el.append(this.statsEl, this.ring);
    this._bindFigure();
    this._glyphs();
    this.rows = {};
    this.relabel();
    this.target = { el: this.figure, test: (h) => this._testFigure(h), drop: (h) => this.ui.equip(h.item) };
    this.groundTarget = { el: this.ground, test: () => ({ ok: !!(G.loot?.drop && G.player), label: t('inventory.drop_ground') }), drop: (h) => this.ui.toGround(h) };
  }

  // ------------------------------------------------------------------------------------------------ Aufbau
  _slot(slot) {
    const [side, row] = PLACE[slot];
    const img = el('img', { class: 'im', draggable: false, alt: '' }), glyph = el('img', { class: 'gl', draggable: false, alt: '' });
    const d = el('div', { class: `iv-tile hv-slot ${side < 0 ? 'l' : 'r'}`, dataset: { slot }, style: `--row:${row};--bow:${BOW[row]}` }, glyph, img, el('i', { class: 'dur' }), el('b', { class: 'lb' }));
    Object.assign(d, { _img: img, _glyph: glyph, _lb: d.lastChild });
    d.addEventListener('pointerenter', () => {
      if (this.ui.drag.hand) return;
      this.hot = slot;
      const it = G.equipment.get(slot);
      if (it) { showItemTooltip(it, d.getBoundingClientRect(), { context: 'equipped', hint: t('inventory.hint.equipped') }); G.audio?.play?.('ui_hover'); } else this.ui.suggest(slot);
    });
    d.addEventListener('pointerleave', () => { this.hot = null; hideItemTooltip(); this.ui.suggest(null); });
    d.addEventListener('pointerdown', (e) => {
      const it = G.equipment.get(slot);
      if (e.button !== 0) return;
      e.preventDefault();
      if (it) this.ui.drag.press(e, { kind: 'equip', slot, item: it, el: d, click: () => this.ui.filterSlot(slot) }); else this.ui.filterSlot(slot);
    });
    const off = () => { if (G.equipment.get(slot)) { hideItemTooltip(); this.ui.unequip(slot); } };
    d.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!this.ui.drag.hand) off(); });
    d.addEventListener('dblclick', off);
    d.addEventListener('animationend', (e) => { if (e.animationName === 'ivFlash') d.classList.remove('flash'); });
    this.slots[slot] = d;
    this.ring.appendChild(d);
    const g = document.createElementNS(SVG, 'g');
    g.innerHTML = '<path class="a"/><path class="b"/><circle r="3"/>';
    this.svg.appendChild(g);
    this.threads[slot] = { g, a: g.children[0], b: g.children[1], c: g.children[2] };
    d._drop = {
      el: d, test: (h) => { const why = G.equipment.reasonFor(h.item, slot); return { ok: !why, label: why || t('inventory.act.equip') }; },
      drop: (h) => this.ui.equip(h.item, slot, h.src),
    };
  }

  async _glyphs() {
    for (const s of EQUIP_SLOTS) { const u = await this.ui.icons.silhouette(GLYPH_MODEL[s], 2, 2); if (u) this.slots[s]._glyph.src = u; }
  }

  /** Figur mit der Maus drehen, mit dem Mausrad heranholen, Doppelklick stellt sie zurück. */
  _bindFigure() {
    const f = this.figure, S = this.stage;
    let d = null;
    f.addEventListener('pointerdown', (e) => { if (e.button === 0) { d = { x: e.clientX, t: performance.now() }; S.spin = 0; f.setPointerCapture(e.pointerId); f.classList.add('turning'); } });
    f.addEventListener('pointermove', (e) => {
      if (!d) return;
      const now = performance.now(), dx = e.clientX - d.x, dt = Math.max(1, now - d.t) / 1000;
      S.yaw += dx * 0.009; S.spin = S.spin * 0.6 + ((dx * 0.009) / dt) * 0.4;
      d = { x: e.clientX, t: now };
    });
    const up = () => { if (d && performance.now() - d.t > 90) S.spin = 0; d = null; f.classList.remove('turning'); };
    f.addEventListener('pointerup', up); f.addEventListener('pointercancel', up);
    f.addEventListener('dblclick', () => { S.yaw = 0.32; S.spin = 0; S.zoom = 1; });
    f.addEventListener('wheel', (e) => { e.preventDefault(); S.zoom = Math.max(1, Math.min(2.4, S.zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
  }

  _testFigure(h) {
    if (h.src.kind === 'equip') return { ok: false, label: '' };
    const why = G.equipment.reasonFor(h.item);
    return { ok: !why, label: why || t('inventory.act.equip') };
  }

  dropTargets() { return [...EQUIP_SLOTS.map((s) => this.slots[s]._drop), this.groundTarget, this.target]; }

  relabel() {
    for (const s of EQUIP_SLOTS) this.slots[s]._lb.textContent = t(`item.slots.${s}`);
    this.ground.firstChild.textContent = t('inventory.drop_ground');
    const row = ([k, label]) => `<div class="sr" data-k="${k}"><span>${label === 'resource_max' ? '' : t('inventory.' + label)}</span><b></b><i></i></div>`;
    this.statsEl.innerHTML = `<div class="sr-big" data-k="dps"><b></b><i></i><span>${t('inventory.dps')}</span></div>
      <div class="sr-duo"><div class="sr-big" data-k="life"><b></b><i></i><span>${t('inventory.life')}</span></div><div class="sr-big" data-k="armor"><b></b><i></i><span>${t('inventory.armor')}</span></div></div>
      ${GROUPS.map(([g, rows]) => `<h5>${t('inventory.' + g)}</h5>${rows.map(row).join('')}${g === 'defence' ? `<div class="sr-res">${Object.entries(ELEMENT_COLORS).map(([k, c]) => `<div data-k="r_${k}" style="--ec:${c}" title="${t('inventory.res_title', { el: t('inventory.res_' + k) })}"><b></b><i></i><span>${t('inventory.res_' + k)}</span></div>`).join('')}</div>` : ''}`).join('')}`;
    this.rows = Object.fromEntries([...this.statsEl.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, { e, v: e.querySelector('b'), d: e.querySelector('i') }]));
  }

  // ------------------------------------------------------------------------------------------------ Inhalt
  render() {
    if (!G.character) return;
    const eq = G.equipment, two = eq.get('weapon')?.hands === 2 && !eq.get('offhand');
    for (const s of EQUIP_SLOTS) {
      const d = this.slots[s], it = eq.get(s), ghost = s === 'offhand' && two ? eq.get('weapon') : null, show = it || ghost;
      const dur = it?.maxDurability > 0 ? it.durability / it.maxDurability : 1;
      const keep = ['flash', 'can', 'drop-ok', 'drop-bad', 'lifted'].filter((c) => d.classList.contains(c)).join(' ');
      d.className = `iv-tile hv-slot ${PLACE[s][0] < 0 ? 'l' : 'r'} ${it ? `has r-${it.rarity}` : 'none'} ${ghost ? 'ghost' : ''} ${dur <= 0 ? 'is-broken' : dur <= 0.25 ? 'is-low' : ''} ${keep}`;
      if (d._uid !== show?.uid) {
        if (it && d._uid !== undefined && this._seen) { d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); }
        d._uid = show?.uid ?? null;
        if (show) this.ui.icons.apply(d._img, show); else { d._img.removeAttribute('src'); delete d._img.dataset.iconKey; }
      }
      this.threads[s].g.style.setProperty('--tc', it ? RARITY[it.rarity] : '#8a755a');
      this.threads[s].g.classList.toggle('none', !it);
    }
    this._seen = true;
    this._renderStats();
  }

  _renderStats() {
    const p = G.player;
    if (!p?.stats?.resist) return;
    const eq = G.character.equipment || {}, now = sheet(p.stats, eq);
    const tr = this.trial, target = tr && comparisonTarget(tr), next = target ? sheet(G.stats.preview(equipmentWith(tr, target)), equipmentWith(tr, target)) : null;
    const kind = { rage: 'ironclad', mana: 'hexweaver', essence: 'gravecaller' }[p.resourceKind];
    if (this.rows.res) this.rows.res.e.firstChild.textContent = t(`create.classes.${kind}.res`);
    const put = (k, dec = 0, unit = '', sign = 0, opt = 0) => {
      const r = this.rows[k];
      if (!r) return;
      const v = now[k], d = next ? next[k] - v : 0, big = Math.abs(d) >= (dec ? 0.5 * 10 ** -dec : 0.5);
      const a = nf(v, dec), txt = (sign && v >= 0 ? '+' : '') + a + unit;
      if (r.v.textContent !== txt) {
        if (r.v.textContent && this._last && Math.abs(v - (this._last[k] ?? v)) > 1e-6) { const c = v > this._last[k] ? 'gain' : 'loss'; r.e.classList.remove('gain', 'loss'); void r.e.offsetWidth; r.e.classList.add(c); }
        r.v.textContent = txt;
      }
      r.d.textContent = big ? `${d > 0 ? '+' : '−'}${nf(Math.abs(d), dec)}` : '';
      r.d.className = d > 0 ? 'up' : 'down';
      if (opt) r.e.classList.toggle('zero', Math.abs(v) < 0.05 && !big);
    };
    put('dps', 1); put('life'); put('armor');
    for (const [, rows] of GROUPS) for (const [k, , dec, unit, sign, opt] of rows) put(k, dec, unit, sign, opt);
    for (const k of Object.keys(ELEMENT_COLORS)) put('r_' + k, 0, ' %');
    this._last = now;
    const lvl = p.level || 1;
    this.rows.armor.e.title = t('inventory.armor_tip', { pct: nf((now.armor / (now.armor + 50 * lvl)) * 100), lvl });
    this.ui.setPower(now.power, next ? next.power - now.power : 0);
  }

  /** Anprobe: Gegenstand am Helden zeigen und Werte vergleichen; null beendet sie. */
  tryOn(item) {
    const target = item && comparisonTarget(item);
    this.trial = target ? item : null;
    const can = target && !G.equipment.reasonFor(item);
    this.stage.wear(can ? equipmentWith(item, target) : G.equipment.data);
    this.hotSlot = target?.slot || null;
    for (const s of EQUIP_SLOTS) this.slots[s].classList.toggle('aim', s === this.hotSlot);
    this._renderStats();
  }

  /** Beim Ziehen leuchten die passenden Plätze. */
  onHand(hand) { for (const s of EQUIP_SLOTS) this.slots[s].classList.toggle('can', !!hand && !G.equipment.reasonFor(hand.item, s)); }

  // ------------------------------------------------------------------------------------------------ je Bild
  layout() {
    const r = this.figure.getBoundingClientRect();
    if (r.width) this.stage.place(r.left + r.width / 2, r.top + r.height * 0.52, r.height * 0.8);
    this._rects = Object.fromEntries(EQUIP_SLOTS.map((s) => [s, this.slots[s].getBoundingClientRect()]));
  }

  update() {
    if (!this._rects) return;
    for (const s of EQUIP_SLOTS) {
      const r = this._rects[s], th = this.threads[s], side = PLACE[s][0], x0 = side < 0 ? r.right : r.left, y0 = r.top + r.height / 2;
      const p = this.stage.anchor(s, x0);
      if (!p) continue;
      const bend = Math.max(26, Math.abs(p.x - x0) * 0.45) * -side;
      const d = `M${x0.toFixed(1)} ${y0.toFixed(1)}C${(x0 + bend).toFixed(1)} ${y0.toFixed(1)} ${(p.x - bend * 0.7).toFixed(1)} ${(p.y - 14).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      th.a.setAttribute('d', d); th.b.setAttribute('d', d);
      th.c.setAttribute('cx', p.x.toFixed(1)); th.c.setAttribute('cy', p.y.toFixed(1));
      const hot = this.hot === s || this.hotSlot === s;
      if (th.hot !== hot) { th.hot = hot; th.g.classList.toggle('hot', hot); }
    }
  }
}
