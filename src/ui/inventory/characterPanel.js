// Character panel (Brief #82; pass-3 contract "Paperdoll"): the stats sheet (left) and the paper doll (right) — 11 iron
// slot frames around a live 3D portrait of the hero, equipped item icons with rarity backgrounds, engraved silhouettes
// for empty slots, durability warning tint, drop highlights while an item is held, item power.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { EQUIP_SLOTS, SLOT_LABELS } from '../../inventory/equipment.js';
import { gearPower } from '../../items/itemStats.js';
import { slotFrameURL, ELEMENT_COLORS } from './art.js';
import { showItemTooltip, hideItemTooltip } from './tooltipView.js';
import { RUN_SPEED_REF } from '../../game/stats.js';
import { getClass } from '../../data/classes.js';
import { getDefaultClassPortrait } from '../../items/itemIcons.js';

const U = 38;                 // paper-doll cell unit (design px)
/** Slot rects in the 410 × 420 doll area: [x, y, w cells, h cells]. */
const LAYOUT = {
  helm: [8, 8, 2, 2], shoulders: [8, 94, 2, 2], weapon: [8, 180, 2, 4], gloves: [8, 336, 2, 2],
  chest: [326, 8, 2, 3], belt: [326, 128, 2, 1, 76, 46], offhand: [326, 180, 2, 4], boots: [326, 336, 2, 2],
  ring1: [118, 366, 1, 1, 50, 50], amulet: [180, 366, 1, 1, 50, 50], ring2: [242, 366, 1, 1, 50, 50],
};
const GLYPH_MODEL = {
  weapon: 'wpn_sword1h_b', offhand: 'shield_b', helm: 'helm_b', chest: 'chest_d', shoulders: 'shoulder_c', gloves: 'drop_gloves',
  boots: 'drop_boots', belt: 'drop_belt', ring1: 'drop_ring', ring2: 'drop_ring', amulet: 'drop_amulet',
};

const CSS = `
#inv-char { width: 744px; height: 590px; }
#inv-char .ch-body { display: flex; gap: 14px; }
.ch-stats { width: 262px; flex: none; height: 470px; overflow: hidden; padding-right: 2px; }
.ch-doll { position: relative; width: 410px; height: 420px; flex: none; }
.ch-portrait { position: absolute; left: 92px; top: 8px; width: 226px; height: 350px; box-sizing: border-box; overflow: hidden;
  border: 8px solid transparent; border-image: url(${slotFrameURL()}) 24 / 8px stretch; background: #070505; cursor: ew-resize; }
.ch-portrait canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ch-portrait .ph { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #4a3e30; font-family: var(--font-display); letter-spacing: .2em; font-size: 12px; }
.ch-portrait::after { content: ""; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 30px rgba(0,0,0,.85); }
.doll-slot { position: absolute; box-sizing: border-box; border: 7px solid transparent; border-image: url(${slotFrameURL()}) 24 / 7px stretch;
  background: radial-gradient(ellipse at 50% 45%, #1b1612, #0b0907 75%) padding-box; transition: box-shadow .15s, filter .15s; }
.doll-slot .glyph { position: absolute; inset: 5px; width: calc(100% - 10px); height: calc(100% - 10px); object-fit: contain; opacity: .9; pointer-events: none; }
.doll-slot .lbl { position: absolute; left: 50%; bottom: -19px; transform: translateX(-50%); font-family: var(--font-display); font-size: 9.5px; letter-spacing: .14em;
  color: #8a7a62; text-transform: uppercase; white-space: nowrap; opacity: 0; transition: opacity .15s; pointer-events: none; text-shadow: 0 1px 2px #000; z-index: 4; }
.doll-slot:hover .lbl { opacity: 1; }
.doll-slot .inv-item { left: 0 !important; top: 0 !important; width: 100% !important; height: 100% !important; }
.doll-slot.lowdur { box-shadow: 0 0 10px rgba(255,150,40,.55), inset 0 0 12px rgba(255,140,30,.35); }
.doll-slot.broken { box-shadow: 0 0 12px rgba(255,50,30,.7), inset 0 0 14px rgba(255,40,20,.5); }
.doll-slot.broken .inv-item img { filter: grayscale(.85) brightness(.55) sepia(.4) hue-rotate(-30deg); }
.doll-slot.can-drop { box-shadow: 0 0 14px rgba(255,170,70,.7); }
.doll-slot.drop-ok { box-shadow: 0 0 0 2px rgba(120,230,100,.95), 0 0 16px rgba(100,230,80,.65) !important; animation: none; }
.doll-slot.drop-bad { box-shadow: 0 0 0 2px rgba(255,80,60,.95), 0 0 16px rgba(255,60,40,.6) !important; animation: none; }
.doll-slot.blocked::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(45deg, rgba(0,0,0,.45) 0 6px, rgba(60,40,20,.25) 6px 12px); pointer-events: none; }
.doll-slot.ghosted .ghost2h { position: absolute; inset: 3px; width: calc(100% - 6px); height: calc(100% - 6px); object-fit: contain; opacity: .28; filter: grayscale(.6); pointer-events: none; }
.ch-power { position: absolute; left: 100px; width: 210px; top: 318px; height: 32px; display: flex; align-items: center; justify-content: center; gap: 8px; pointer-events: none; z-index: 2;
  background: linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.78)); }
.ch-power .pv { font-family: var(--font-display); font-size: 18px; color: #f0d9a8; text-shadow: 0 0 10px rgba(255,150,60,.5), 0 1px 2px #000; }
.ch-power .pl { font-size: 10.5px; letter-spacing: .16em; text-transform: uppercase; color: #a8916c; }
/* stats sheet */
.st-dps { text-align: center; padding: 4px 0 6px; margin: 0 4px 2px; border-bottom: 1px solid rgba(200,140,80,.18); }
.st-dps .v { font-family: var(--font-display); font-size: 30px; line-height: 1.1; color: #f8ecd2; text-shadow: 0 0 14px rgba(255,140,60,.4), 0 2px 3px #000; transition: color .3s; }
.st-dps .l { font-size: 10.5px; letter-spacing: .2em; text-transform: uppercase; color: #a8916c; }
.st-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 1.5px 6px; font-size: 13px; border-radius: 2px; transition: background .4s, color .4s; }
.st-row:nth-child(odd) { background: rgba(255,220,170,.025); }
.st-row .k { color: #b7a587; }
.st-row .v { color: #f0e4cc; font-variant-numeric: tabular-nums; white-space: nowrap; }
.st-row .v small { color: #8f7f66; font-size: 11px; margin-left: 3px; }
.st-row.up { background: rgba(90,200,60,.18); } .st-row.up .v { color: #9ef08a; }
.st-row.down { background: rgba(220,60,40,.18); } .st-row.down .v { color: #ff8a70; }
.st-res { display: flex; justify-content: space-between; gap: 3px; padding: 3px 4px 2px; }
.st-res .r { flex: 1; text-align: center; padding: 3px 0 2px; border: 1px solid rgba(255,220,170,.08); background: rgba(0,0,0,.25); border-radius: 2px; transition: background .4s; }
.st-res .r i { display: block; width: 9px; height: 9px; margin: 0 auto 2px; transform: rotate(45deg); box-shadow: 0 0 6px currentColor; }
.st-res .r b { display: block; font-weight: 400; font-size: 12.5px; color: #f0e4cc; font-variant-numeric: tabular-nums; }
.st-res .r span { display: block; font-size: 9px; letter-spacing: .08em; text-transform: uppercase; color: #8f7f66; }
.st-res .r.up { background: rgba(90,200,60,.2); } .st-res .r.down { background: rgba(220,60,40,.2); }
`;

const fmt = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d);

export class CharacterPanel {
  constructor(ui, panel) {
    injectCSS('inv-char', CSS);
    this.ui = ui;
    this.panel = panel;
    this.slots = {};
    this.prevVals = null;
    this.statsEl = el('div', { class: 'ch-stats' });
    this.dollEl = el('div', { class: 'ch-doll' });
    this.portraitEl = el('div', { class: 'ch-portrait interactive', title: 'Drag to turn' }, el('div', { class: 'ph', text: 'THE HERO' }), ui.portrait.canvas);
    this.powerEl = el('div', { class: 'ch-power' }, el('span', { class: 'pl', text: 'Item Power' }), el('span', { class: 'pv', text: '0' }));
    this.dollEl.append(this.portraitEl, this.powerEl);
    for (const slot of EQUIP_SLOTS) this._makeSlot(slot);
    panel.body.append(el('div', { class: 'ch-body' }, this.statsEl, this.dollEl));
    this._glyphs();
  }

  _makeSlot(slot) {
    const [x, y, w, h, pw, ph] = LAYOUT[slot];
    const d = el('div', { class: 'doll-slot interactive', dataset: { slot } },
      el('img', { class: 'glyph', draggable: false, alt: '' }), el('div', { class: 'lbl', text: SLOT_LABELS[slot] }));
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.style.width = (pw || w * U) + 'px'; d.style.height = (ph || h * U) + 'px';
    d._slot = slot;
    d.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const it = G.equipment.get(slot);
      if (!it) return;
      e.preventDefault();
      this.ui.drag.press(e, { kind: 'equip', slot, item: it, el: d });
    });
    d.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (this.ui.drag.hand) { this.ui.drag.cancel(); return; }
      if (!G.equipment.get(slot)) return;
      hideItemTooltip();
      if (G.equipment.unequip(slot)) this.ui.renderAll();
    });
    d.addEventListener('mouseenter', () => {
      const it = G.equipment.get(slot);
      if (it && !this.ui.drag.hand) { showItemTooltip(it, d.getBoundingClientRect(), { context: 'equipped' }); G.audio?.play?.('ui_hover'); }
    });
    d.addEventListener('mouseleave', () => hideItemTooltip());
    this.slots[slot] = d;
    this.dollEl.appendChild(d);
  }

  async _glyphs() {
    for (const slot of EQUIP_SLOTS) {
      const [, , w, h] = LAYOUT[slot];
      const url = await this.ui.icons.silhouette(GLYPH_MODEL[slot], w, h);
      if (url) this.slots[slot].querySelector('.glyph').src = url;
    }
  }

  /** Paper-doll slot under a screen point (drop target). */
  slotAt(cx, cy) {
    if (!this.ui.isCharOpen()) return null;
    for (const slot of EQUIP_SLOTS) {
      const r = this.slots[slot].getBoundingClientRect();
      if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return slot;
    }
    return null;
  }

  /** Highlight drop state while an item is held. */
  previewSlot(slot, ok) {
    for (const s of EQUIP_SLOTS) {
      const d = this.slots[s];
      d.classList.toggle('drop-ok', s === slot && ok);
      d.classList.toggle('drop-bad', s === slot && !ok);
    }
  }

  /** Valid slots glow while an item is on the cursor. */
  onHand(hand) {
    for (const s of EQUIP_SLOTS) this.slots[s].classList.toggle('can-drop', !!(hand && !G.equipment.reasonFor(hand.item, s)));
  }

  render() {
    const eq = G.equipment;
    const c = G.character;
    if (!c) return;
    for (const slot of EQUIP_SLOTS) {
      const d = this.slots[slot];
      const it = eq.get(slot);
      let itemEl = d._itemEl;
      if (it) {
        if (!itemEl) {
          const img = el('img', { draggable: false, alt: '' });
          itemEl = el('div', { class: 'inv-item' }, img, el('div', { class: 'dur' }));
          itemEl._img = img;
          d._itemEl = itemEl;
          d.appendChild(itemEl);
        }
        itemEl.className = `inv-item r-${it.rarity}`;
        if (itemEl._uid !== it.uid) { itemEl._uid = it.uid; this.ui.icons.apply(itemEl._img, it); }
        const broken = it.maxDurability > 0 && it.durability <= 0;
        const low = !broken && it.maxDurability > 0 && it.durability / it.maxDurability <= 0.25;
        d.classList.toggle('broken', broken);
        d.classList.toggle('lowdur', low);
        itemEl.classList.toggle('broken', broken);
        itemEl.classList.toggle('lowdur', low);
        d.querySelector('.glyph').style.visibility = 'hidden';
      } else {
        if (itemEl) { itemEl.remove(); d._itemEl = null; }
        d.classList.remove('broken', 'lowdur');
        d.querySelector('.glyph').style.visibility = '';
      }
      // a two-hander blocks the off-hand: show its faded image there
      if (slot === 'offhand') {
        const w = eq.get('weapon');
        const blocked = !it && w && w.hands === 2;
        d.classList.toggle('blocked', !!blocked);
        d.classList.toggle('ghosted', !!blocked);
        let g = d.querySelector('.ghost2h');
        if (blocked) {
          if (!g) { g = el('img', { class: 'ghost2h', draggable: false, alt: '' }); d.appendChild(g); }
          this.ui.icons.apply(g, w);
          d.querySelector('.glyph').style.visibility = 'hidden';
        } else if (g) g.remove();
      }
    }
    this.powerEl.querySelector('.pv').textContent = String(gearPower(c.equipment));
    this.panel.sub.innerHTML = '';
    const portraitSrc = c.portrait || G.player?.portrait || getDefaultClassPortrait(c.cls);
    const avatarEl = el('img', {
      src: portraitSrc,
      style: 'width: 26px; height: 26px; border-radius: 50%; border: 1px solid var(--ember); vertical-align: middle; margin-right: 8px; object-fit: cover;',
      alt: c.name
    });
    const clsName = G.t?.(`create.classes.${c.cls}.name`) || getClass(c.cls).name;
    const lvlWord = G.t?.('map.level') || 'Level';
    this.panel.sub.append(avatarEl, el('b', { text: c.name }), ` — ${clsName} · ${lvlWord} ${G.player?.level || c.level}`);
    this.renderStats();
  }

  /** Stats sheet (Brief #82) from G.player.stats; changed values flash green / red. */
  renderStats() {
    const p = G.player, s = p && p.stats;
    if (!s || !s.resist) return;
    const lvl = p.level || 1;
    const dr = s.armor / (s.armor + 50 * lvl);
    const cls = getClass(p.cls);
    const resName = { rage: 'Rage', mana: 'Mana', essence: 'Essence' }[p.resourceKind] || 'Resource';
    const baseMove = RUN_SPEED_REF * ((cls.base && cls.base.moveSpeed) || 5) / 5;
    const vals = {
      dps: s.dps, dmg: (s.dmgMin + s.dmgMax) / 2, aps: s.aps, cast: (s.castSpeed - 1) * 100, crit: s.critChance, critDmg: s.critDmg,
      area: s.areaDmg, cdr: s.cdr * 100, loh: s.lifeOnHit, steal: s.lifeSteal,
      life: s.maxHp, regen: s.lifeRegen, armor: s.armor, block: s.blockChance, dred: s.dmgReductionPct, thorns: s.thorns,
      res: s.resourceMax, resRegen: s.resourceRegen, move: (s.moveSpeed / baseMove) * 100, gold: s.goldFind, mf: s.magicFind,
      power: gearPower(G.character ? G.character.equipment : {}),
      physical: s.resist.physical, fire: s.resist.fire, frost: s.resist.frost, lightning: s.resist.lightning, shadow: s.resist.shadow,
    };
    const prev = this.prevVals;
    // a flash survives re-renders for 1.8 s (a second render right after an equip — regen, a stats event — used to
    // compare against the post-equip values and wipe it at once)
    const fl = this._flashes || (this._flashes = {});
    const nowMs = performance.now();
    const flash = (key) => {
      if (prev && prev[key] !== undefined) {
        const d = vals[key] - prev[key];
        if (Math.abs(d) >= 1e-6) fl[key] = { cls: d > 0 ? ' up' : ' down', until: nowMs + 1800 };
      }
      const f = fl[key];
      return f && f.until > nowMs ? f.cls : '';
    };
    const row = (key, label, value, small = '') => `<div class="st-row${flash(key)}" data-k="${key}"><span class="k">${label}</span><span class="v">${value}${small ? `<small>${small}</small>` : ''}</span></div>`;
    const tDps = G.t?.('inventory.dps') || 'Damage per Second';
    const tOffence = G.t?.('inventory.offence') || 'Offence';
    const tDamage = G.t?.('inventory.damage') || 'Damage';
    const tAps = G.t?.('inventory.attack_speed') || 'Attack Speed';
    const tCast = G.t?.('inventory.cast_speed') || 'Cast Speed';
    const tCrit = G.t?.('inventory.crit_chance') || 'Critical Chance';
    const tCritDmg = G.t?.('inventory.crit_damage') || 'Critical Damage';
    const tArea = G.t?.('inventory.area_damage') || 'Area Damage';
    const tCdr = G.t?.('inventory.cdr') || 'Cooldown Reduction';
    const tLoh = G.t?.('inventory.life_on_hit') || 'Life per Hit';
    const tSteal = G.t?.('inventory.life_steal') || 'Life Steal';
    const tDefence = G.t?.('inventory.defence') || 'Defence';
    const tLife = G.t?.('inventory.life') || 'Life';
    const tArmor = G.t?.('inventory.armor') || 'Armor';
    const tBlock = G.t?.('inventory.block_chance') || 'Block Chance';
    const tUtility = G.t?.('inventory.utility') || 'Utility';
    const tMove = G.t?.('inventory.move_speed') || 'Movement Speed';
    const tGold = G.t?.('inventory.gold_find') || 'Gold Find';
    const tMf = G.t?.('inventory.magic_find') || 'Magic Find';

    let h = `<div class="st-dps${flash('dps')}"><div class="v">${fmt(s.dps, 1)}</div><div class="l">${tDps}</div></div>`;
    h += `<div class="ip-h">${tOffence}</div>`;
    h += row('dmg', tDamage, `${fmt(s.dmgMin)}–${fmt(s.dmgMax)}`, s.dmgPct ? `+${fmt(s.dmgPct)}%` : '');
    h += row('aps', tAps, fmt(s.aps, 2), '/s');
    h += row('cast', tCast, `+${fmt(vals.cast)}%`);
    h += row('crit', tCrit, `${fmt(s.critChance, 1)}%`);
    h += row('critDmg', tCritDmg, `+${fmt(s.critDmg)}%`);
    h += row('area', tArea, `+${fmt(s.areaDmg)}%`);
    h += row('cdr', tCdr, `${fmt(vals.cdr)}%`);
    h += row('loh', tLoh, fmt(s.lifeOnHit));
    h += row('steal', tSteal, `${fmt(s.lifeSteal, 1)}%`);
    h += `<div class="ip-h">${tDefence}</div>`;
    h += row('life', tLife, fmt(s.maxHp), s.lifeRegen ? `+${fmt(s.lifeRegen, 1)}/s` : '');
    h += row('armor', tArmor, fmt(s.armor), `${fmt(dr * 100)}% vs Lv ${lvl}`);
    h += row('block', tBlock, `${fmt(s.blockChance)}%`);
    h += `<div class="st-res">` + ['physical', 'fire', 'frost', 'lightning', 'shadow'].map((k) => {
      const resName = G.t?.(`inventory.res_${k}`) || k;
      const resTitle = G.t?.('inventory.res_title', { el: resName }) || `${k} resistance`;
      return `<div class="r${flash(k)}" style="color:${ELEMENT_COLORS[k]}" title="${resTitle}"><i style="background:${ELEMENT_COLORS[k]}"></i><b>${fmt(s.resist[k] * 100)}%</b><span>${resName.slice(0, 4)}</span></div>`;
    }).join('') + `</div>`;
    h += `<div class="ip-h">${tUtility}</div>`;
    h += row('res', resName, fmt(s.resourceMax), s.resourceRegen ? `+${fmt(s.resourceRegen, 1)}/s` : '');
    h += row('move', tMove, `${fmt(vals.move)}%`);
    h += row('gold', tGold, `+${fmt(s.goldFind)}%`);
    h += row('mf', tMf, `+${fmt(s.magicFind)}%`);
    this.statsEl.innerHTML = h;
    if (prev) {
      // let the flash fade after a moment (classes are rebuilt on the next render)
      clearTimeout(this._flashT);
      this._flashT = setTimeout(() => { for (const r of this.statsEl.querySelectorAll('.up, .down')) r.classList.remove('up', 'down'); }, 1800);
    }
    this.prevVals = vals;
  }
}
