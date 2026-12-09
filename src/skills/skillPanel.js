// Skills panel (Brief #41 "rebind skills freely", #42, #44; DESIGN §13 key K; contract pass3 "Skills panel (K)").
// Top: the six bar slots (LMB, RMB, 1–4 — the KEYS are rebound in Settings → Controls). Left: every class skill as a card
// (icon, unlock level, cost, cooldown, mod gems; locked skills greyed). Right: the selected / hovered skill in detail —
// live description (G.skills.describe), rank, cost, cooldown, its behaviour mods with their source (talent node or
// legendary item) and whether each is active, plus "assign to" slot buttons.
// Assigning: drag a card (or a filled slot) onto a slot; or click a slot, then a skill; or the detail pane buttons.
// Right-click a slot to empty it. Non-pausing, closes with Esc / K / ×. Opening it from a HUD slot arms that slot.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from '../ui/dom.js';
import { iconElement, iconURL } from '../ui/icons.js';
import { SKILLS, SKILL_BY_ID, getClass } from '../data/classes.js';
import { SKILL_TEXT } from '../ui/hud/skillText.js';
import { TALENT_BY_ID } from '../data/talents.js';
import { emblemURL } from '../ui/talents/emblems.js';
import { SLOT_KEYS } from './skillSystem.js';

const W = 960;
const EL_NAME = { physical: 'Physical', fire: 'Fire', frost: 'Frost', lightning: 'Lightning', shadow: 'Shadow' };
const EL_COL = { physical: '#e0c8a0', fire: '#ff8a3a', frost: '#8fd8ff', lightning: '#d8c8ff', shadow: '#c09aff' };
const TARGET_NAME = { melee: 'Melee', point: 'Targeted', self: 'Self' };

export class SkillPanel {
  init() {
    loadCSS('skills-panel', './src/ui/styles/skills.css');
    this.sel = 0;            // selected slot
    this.armed = false;      // slot clicked: the next skill click goes into it
    this.cur = null;         // skill shown in the detail pane
    this.hoverId = null;
    this.drag = null;
    this.barEl = el('div', { class: 'sp-bar' });
    this.listEl = el('div', { class: 'sp-list' });
    this.detailEl = el('div', { class: 'sp-detail' });
    this.clsEl = el('span', { class: 'sp-cls' });
    this.titleText = el('span', {}, G.t?.('skills_ui.title') || 'Skills');
    this.hintEl = el('div', { class: 'sp-hint', html: G.t?.('skills_ui.hint') || '<b>Drag</b> a skill onto a slot, or <b>click a slot</b> and then a skill. Any unlocked skill fits any slot · right-click a slot to empty it · keys are rebound in Settings → Controls.' });
    this.el = el('div', { id: 'skills-panel', class: 'panel interactive' },
      el('div', { class: 'panel-title' }, this.titleText, ' ', this.clsEl),
      el('button', { class: 'panel-close', text: '×', title: 'Close (K / Esc)', onclick: () => G.ui.close('skills') }),
      this.hintEl,
      this.barEl, el('div', { class: 'sp-body' }, this.listEl, this.detailEl));
    this.ghost = el('img', { id: 'skills-ghost', class: 'hidden', draggable: false });
    document.getElementById('ui').appendChild(this.ghost);
    G.ui.register('skills', {
      el: this.el, modal: false, pauses: false,
      onOpen: (arg) => {
        if (G.ui.isOpen('talents')) G.ui.close('talents');
        if (arg && Number.isInteger(arg.slot)) { this.sel = arg.slot; this.armed = true; } else this.armed = false;
        this.cur = G.skills?.bar[this.sel] || this.cur;
        G.audio?.play('ui_open');
        this.render();
        this.fit();
      },
      onClose: () => { this._endDrag(); this.armed = false; G.audio?.play('ui_close'); },
    });
    const rerender = () => { if (G.ui.isOpen('skills')) this.render(); };
    G.events.on('skills:bar', rerender);
    G.events.on('player:levelup', rerender);
    G.events.on('talents:changed', rerender);
    G.events.on('item:equipped', rerender);
    G.events.on('item:unequipped', rerender);
    G.events.on('settings:changed', ({ key }) => { if (key === 'keybinds') rerender(); });
    G.events.on('locale:changed', () => {
      if (this.titleText) this.titleText.textContent = G.t?.('skills_ui.title') || 'Skills';
      if (this.hintEl) this.hintEl.innerHTML = G.t?.('skills_ui.hint') || '<b>Drag</b> a skill onto a slot, or <b>click a slot</b> and then a skill. Any unlocked skill fits any slot · right-click a slot to empty it · keys are rebound in Settings → Controls.';
      rerender();
    });
    G.events.on('player:death', () => G.ui.close('skills'));
    window.addEventListener('pointermove', (e) => this._onMove(e));
    window.addEventListener('pointerup', (e) => this._onUp(e));
    window.addEventListener('resize', () => this.fit());
  }

  fit() {
    const h = this.el.offsetHeight || 560;
    // grows with the HUD scale on big screens (capped), shrinks to fit small ones
    const grow = Math.max(1, Math.min(1.25, G.ui?.hud?.scale || 1));
    const s = Math.min(grow, (window.innerWidth - 24) / W, (window.innerHeight - 24) / h);
    this.el.style.setProperty('--sp-s', s.toFixed(4));
  }

  // ------------------------------------------------------------------------------------------------ data helpers
  _info(id) {
    const S = G.skills, p = G.player;
    const def = S?.defs.get(id) || null;
    const meta = SKILL_BY_ID[id] || {};
    const unlock = def ? def.unlockLevel : meta.unlock || 1;
    const lv = p?.level || 1;
    const res = getClass(G.character?.cls).resource.name;
    let cost = '—', cd = '—', rank = 1;
    if (def) {
      rank = S.rank(id);
      if (def.channel) {
        const st = def.channel.startCost ?? 0;
        cost = `${Math.round(def.channel.costPerSec || 0)} ${res}/s${st > 0 ? ` (+${Math.round(st)})` : ''}`;
      } else {
        const c = S.costOf(def, rank);
        cost = c > 0 ? `${Math.round(c)} ${res}` : 'No cost';
      }
      const c2 = S._cdFor(def);
      cd = c2 > 0 ? `${c2 >= 10 ? Math.round(c2) : +c2.toFixed(1)} s` : 'None';
    }
    return { id, def, name: def?.name || meta.name || id, unlock, locked: lv < unlock, element: def?.element || meta.element || 'physical', cost, cd, rank,
      desc: (def && S.describe(id)) || SKILL_TEXT[id] || '', available: !!def };
  }

  // ------------------------------------------------------------------------------------------------ render
  render() {
    const S = G.skills, c = G.character;
    if (!S || !c) return;
    const bar = S.bar;
    const clsName = G.t?.(`create.classes.${c.cls}.name`) || getClass(c.cls).name;
    this.clsEl.textContent = `— ${clsName}`;
    clear(this.barEl);
    bar.forEach((id, i) => {
      const sName = S.defs.get(id)?.name || id;
      const emptyTip = G.t?.('skills_ui.empty_slot') || 'Empty — drop a skill here';
      const slotTip = id ? (G.t?.('skills_ui.slot_tip', { name: sName }) || `${sName} — drag to move, right-click to empty`) : emptyTip;
      const emptyText = G.i18n?.getLocale?.() === 'de' ? 'LEER' : 'EMPTY';
      const ico = el('div', { class: 'sp-ico' }, id ? iconElement(id, 64, 60) : el('span', { class: 'empty', text: emptyText }));
      const slot = el('div', {
        class: `sp-slot${i === this.sel ? ' sel' : ''}${i === this.sel && this.armed ? ' armed' : ''}`, dataset: { slot: String(i) },
        title: slotTip,
        onclick: () => {
          if (this._suppressClick) return;
          if (this.sel === i && this.armed) this.armed = false; else { this.sel = i; this.armed = true; }
          if (id) this.cur = id;
          this.render();
        },
        oncontextmenu: (e) => { e.preventDefault(); if (bar[i]) { S.assign(i, null); } },
        onpointerdown: (e) => { if (e.button === 0 && id) this._startDrag(e, id, i); },
      }, ico, el('div', { class: 'sp-key', text: S._keyLabel(i) || SLOT_KEYS[i] }));
      this.barEl.appendChild(slot);
      if (i === 1) this.barEl.appendChild(el('div', { class: 'sep' }));
    });
    clear(this.listEl);
    for (const s of SKILLS[c.cls] || []) {
      const inf = this._info(s.id);
      const where = bar.indexOf(s.id);
      const mods = G.talents ? G.talents.skillMods(s.id) : [];
      const modsEl = el('div', { class: 'mods' }, mods.map((m) => el('div', {
        class: `md ${m.kind === 'talent' ? 't' : 'l'}${m.active ? ' on' : ''}`,
        title: `${m.kind === 'talent' ? 'Talent' : 'Legendary'}: ${m.text}${m.active ? ' (active)' : ''}`,
      }, el('i'), m.talent ? m.talent.name : (m.legendaries[0] || m.mod), el('b', { text: m.kind === 'talent' ? 'TALENT' : 'ITEM' }))));
      const lines = inf.locked
        ? [el('div', { class: 'ln lock', text: `Unlocks at level ${inf.unlock}` }), el('div', { class: 'ln', text: inf.available ? `${inf.cost}` : '' })]
        : [el('div', { class: 'ln', html: `<span class="c">${inf.cost}</span>` }), el('div', { class: 'ln', text: inf.cd === 'None' || inf.cd === '—' ? `No cooldown · Lv ${inf.unlock}` : `Cooldown ${inf.cd} · Lv ${inf.unlock}` })];
      const icw = el('div', { class: 'icw' }, iconElement(s.id, 64, 52), where >= 0 ? el('span', { class: 'kb', text: S._keyLabel(where) }) : null);
      const card = el('div', {
        class: `sp-card sp-skill${inf.locked ? ' locked' : ''}${where >= 0 ? ' on' : ''}${this.cur === s.id ? ' cur' : ''}`, dataset: { skill: s.id, key: where >= 0 ? S._keyLabel(where) : '' },
        onpointerenter: () => { this.hoverId = s.id; this.renderDetail(); },
        onpointerleave: () => { if (this.hoverId === s.id) { this.hoverId = null; this.renderDetail(); } },
        onpointerdown: (e) => { if (e.button === 0 && !inf.locked && inf.available) this._startDrag(e, s.id, -1); },
        onclick: () => this._clickCard(s.id),
      }, el('div', { class: 'top' }, icw, el('div', { class: 'tx' }, el('div', { class: 'nm', text: inf.name }), lines)), mods.length ? modsEl : null);
      this.listEl.appendChild(card);
    }
    if (!this.cur || !(SKILLS[c.cls] || []).some((s) => s.id === this.cur)) this.cur = bar[this.sel] || (SKILLS[c.cls] || [])[0]?.id || null;
    this.renderDetail();
  }

  renderDetail() {
    const S = G.skills;
    const id = this.hoverId || this.cur;
    clear(this.detailEl);
    if (!S || !id) { this.detailEl.appendChild(el('div', { class: 'sd-desc', text: G.t?.('skills_ui.pick_skill') || 'Pick a skill.' })); return; }
    const inf = this._info(id);
    const def = inf.def;
    const tags = [EL_NAME[inf.element] || inf.element];
    if (def) { tags.push(def.channel ? 'Channelled' : TARGET_NAME[def.targeting] || ''); if ((def.tags || []).includes('attack')) tags.push('Attack speed'); else if ((def.tags || []).includes('spell')) tags.push('Cast speed'); }
    const ty = el('div', { class: 'ty' }, el('span', { style: { color: EL_COL[inf.element] || '#e0c8a0' }, text: tags.filter(Boolean).join(' · ') }));
    this.detailEl.appendChild(el('div', { class: 'sd-hd' }, el('img', { src: iconURL(id, 128) }), el('div', {}, el('div', { class: 'nm', text: inf.name }), ty)));
    const stat = (k, v) => el('div', {}, el('span', { class: 'k', text: k }), el('span', { class: 'v', text: v }));
    const tCost = G.t?.('skills_ui.cost') || 'Cost';
    const tCd = G.t?.('skills_ui.cooldown') || 'Cooldown';
    const tRank = G.t?.('skills_ui.rank') || 'Rank';
    const tUnlock = G.t?.('skills_ui.unlock') || 'Unlock';
    this.detailEl.appendChild(el('div', { class: 'sd-stats' }, stat(tCost, inf.cost), stat(tCd, inf.cd), stat(tRank, String(inf.rank)), stat(tUnlock, `Lv ${inf.unlock}`)));
    const scroll = el('div', { class: 'sd-scroll' });
    const desc = el('div', { class: 'sd-desc' });
    if (inf.locked) desc.appendChild(el('div', { class: 'sd-lock', text: `Locked — reach level ${inf.unlock} to use this skill.` }));
    if (!inf.available) desc.appendChild(el('div', { class: 'sd-lock', text: 'Not available in this build yet.' }));
    desc.appendChild(document.createTextNode(inf.desc));
    scroll.appendChild(desc);
    this.detailEl.appendChild(scroll);
    // behaviour mods: talent nodes + legendary effects
    const mods = G.talents ? G.talents.skillMods(id) : [];
    if (mods.length) {
      const box = el('div', { class: 'sd-mods' }, el('div', { class: 'lab', text: G.t?.('skills_ui.modifiers') || 'Modifiers' }));
      for (const m of mods) {
        const node = m.talent ? TALENT_BY_ID[m.talent.id] : null;
        const ic = node ? el('img', { class: 'ic', src: emblemURL(node, 64) }) : el('div', { class: 'ic leg' });
        const tag = el('span', { class: `tag ${m.kind === 'talent' ? 't' : 'l'}`, text: m.kind === 'talent' ? 'TALENT' : 'LEGENDARY' });
        let status;
        if (m.active) {
          const via = [m.viaTalent ? `talent ${m.talent.name}` : null, m.viaItem ? m.equipped.join(', ') : null].filter(Boolean).join(' + ') || 'debug';
          status = el('div', { class: 'st', html: `<span class="ok">Active</span> — from ${via}` });
        } else if (m.kind === 'talent' && node) {
          const br = G.talents.tree(node.cls).branches.find((b) => b.id === node.branch);
          status = el('div', { class: 'st', text: `Learn ${node.name} in the ${br ? br.name : ''} talents (N).` });
        } else {
          status = el('div', { class: 'st', text: `Found on: ${m.legendaries.join(', ') || 'legendary items'}.` });
        }
        box.appendChild(el('div', { class: `sd-mod${m.active ? ' on' : ''}` }, ic,
          el('div', {}, el('div', { class: 'tt' }, m.talent ? m.talent.name : (m.legendaries[0] || m.mod), tag), el('div', { class: 'st', text: m.text }), status)));
      }
      scroll.appendChild(box);
    }
    // assign buttons
    const bar = S.bar;
    const tAssign = G.t?.('skills_ui.assign') || 'ASSIGN';
    const row = el('div', { class: 'sd-assign' }, el('span', { class: 'lb', text: tAssign }));
    for (let i = 0; i < 6; i++) {
      row.appendChild(el('button', {
        class: `btn small${bar[i] === id ? ' here' : ''}`, text: S._keyLabel(i), disabled: inf.locked || !inf.available,
        onclick: () => this._assign(i, id),
      }));
    }
    this.detailEl.appendChild(row);
  }

  _clickCard(id) {
    if (this._suppressClick) return;
    const inf = this._info(id);
    this.cur = id;
    if (this.armed) {
      if (inf.locked || !inf.available) { G.audio?.play('ui_error'); this.render(); return; }
      this._assign(this.sel, id);
      this.armed = false;
      return;
    }
    this.render();
  }

  _assign(slot, id) {
    const S = G.skills;
    const inf = this._info(id);
    if (inf.locked || !inf.available) { G.audio?.play('ui_error'); return false; }
    const ok = S.assign(slot, id);   // emits skills:bar → render
    if (ok) {
      this.sel = slot;
      this.cur = id;
      this.render();
      const s = this.barEl.querySelector(`[data-slot="${slot}"]`);
      if (s) { s.classList.add('flash'); setTimeout(() => s.classList.remove('flash'), 460); }
    }
    return ok;
  }

  // ------------------------------------------------------------------------------------------------ drag & drop
  _startDrag(e, id, fromSlot) {
    this.drag = { id, fromSlot, x0: e.clientX, y0: e.clientY, active: false, src: e.currentTarget };
  }

  _slotAt(x, y) {
    for (const s of this.barEl.querySelectorAll('.sp-slot')) {
      const r = s.getBoundingClientRect();
      if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) return s;
    }
    return null;
  }

  _onMove(e) {
    const d = this.drag;
    if (!d) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
      d.active = true;
      this.ghost.src = iconURL(d.id, 64);
      this.ghost.classList.remove('hidden');
      d.src?.classList?.add('dragging');
      G.audio?.play('ui_drag');
    }
    this.ghost.style.left = `${e.clientX}px`;
    this.ghost.style.top = `${e.clientY}px`;
    const over = this._slotAt(e.clientX, e.clientY);
    for (const s of this.barEl.querySelectorAll('.sp-slot')) s.classList.toggle('drop', s === over);
  }

  _onUp(e) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (!d.active) return;
    const over = this._slotAt(e.clientX, e.clientY);
    this._endDrag(d);
    // the click that follows a drag must not also select / arm
    this._suppressClick = true;
    setTimeout(() => { this._suppressClick = false; }, 0);
    if (over) {
      const i = +over.dataset.slot;
      if (d.fromSlot >= 0 && d.fromSlot === i) return;
      G.audio?.play('ui_drop');
      this._assign(i, d.id);
    }
  }

  _endDrag(d = this.drag) {
    this.ghost.classList.add('hidden');
    d?.src?.classList?.remove('dragging');
    for (const s of this.barEl.querySelectorAll('.sp-slot.drop')) s.classList.remove('drop');
    this.drag = null;
  }
}
