// Bestiarium (Taste H): alle eigenen Tiere. Links die Liste nach Reittieren, Begleitern und Herde, in der Mitte das Tier
// selbst mit den schnellen Handgriffen, rechts Werte, Ausrüstung, Taschen und Einstellungen.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { TileGrid } from '../inventory/tiles.js';
import { hideItemTooltip } from '../inventory/tooltipView.js';
import { MOUNT_SLOTS, PET_SLOTS, GEAR, gearPrice, gearLines } from '../../entities/animals/mountEquipment.js';
import { sheet, roleOf, gradeOf, mixOf, GRADES, MUT_COLOR, isFed, vitals, healTime, READY_AT } from '../../entities/animals/sheet.js';
import { lab, STABLE_MAX, FEED_COST } from '../../entities/animals/lab.js';
import { SADDLE_MAX, PACK_MAX } from '../../entities/animals/animalManager.js';
import { ListTools } from './list.js';
import { openParting } from './parting.js';
import { BeastWindow, tb, btn, beastCard, starBtn, fitText, statList, hearts, mutChips, mutText, choice, costRow, speciesName, rankName, ICON, fmt } from './parts.js';

const ROLES = ['mount', 'pet', 'herd'];
const TABS = { mount: ['stats', 'gear', 'bags', 'set'], pet: ['stats', 'gear', 'bags', 'set'], herd: ['stats'] };
const A = () => G.animals;

export class Bestiary extends BeastWindow {
  constructor() { super('bestiary', 'grove', 'mount'); this.role = 'mount'; this.tab = 'stats'; this.slot = {}; this.bulk = null; this.stageY = 0.56; }

  get list() { return A().getStabledAnimals(); }
  get cur() { return A().creature(this.sel); }
  activeId(role = this.role) { return role === 'mount' ? A().getDesignatedMountId() : role === 'pet' ? A().getDesignatedPetId() : null; }

  onOpen() {
    this.bulk = null;
    const c = A().creature(this.pick);
    this.pick = null;
    if (c) { this.role = roleOf(c); this.sel = c.id; this.tools?.clear(); } else if (!this.cur) {
      // beim ersten Öffnen dort beginnen, wo schon ein Tier steht
      const first = ROLES.find((r) => this.activeId(r)) || ROLES.find((r) => this.list.some((x) => roleOf(x) === r)) || 'mount';
      this.role = first; this.sel = null;
    }
  }

  build() {
    this.tabsEl = el('nav', { class: 'bw-roles' }, ROLES.map((r) => el('button', { type: 'button', dataset: { r }, html: `${ICON[r]}<span>${tb(`role.${r}`)}</span><em></em>`, onclick: () => { this.role = r; this.sel = null; if (this.bulk) this.bulk = new Set(); G.audio?.play?.('ui_click'); this.render(); } })));
    this.tools = new ListTools(() => this._list());
    this.listEl = el('div', { class: 'bw-cards' });
    this.bulkEl = el('div', { class: 'bw-bulk hidden' });
    this.footEl = el('div', { class: 'bw-foot' });
    this.left = el('aside', { class: 'bw-panel bw-left' }, el('h2', { text: tb('title') }), this.tabsEl, this.tools.el, this.bulkEl, this.listEl, this.footEl);
    this.headEl = el('div', { class: 'bw-name' });
    this.actsEl = el('div', { class: 'bw-acts' });
    this.grabEl = el('div', { class: 'bw-grab' });
    this.mid = el('main', { class: 'bw-mid' }, this.grabEl, this.headEl, this.actsEl);
    this.pageTabs = el('nav', { class: 'bw-tabs' });
    this.page = el('div', { class: 'bw-page' });
    this.right = el('section', { class: 'bw-panel bw-right' }, this.pageTabs, this.page);
    this.root.replaceChildren(this.left, this.mid, this.right, el('button', { type: 'button', class: 'iv-close', text: '×', title: tb('close'), onclick: () => this.close() }));
    this.grab(this.grabEl);
    this.grids = null;
    this._size ||= new ResizeObserver(() => this._fit());
    this._size.disconnect(); this._size.observe(this.mid);
  }

  /** Der Name steht immer ganz da: erst wird die Schrift kleiner, dann das Feld breiter. */
  _fit() {
    const n = this.nameEl, u = this.mid.clientHeight ? parseFloat(getComputedStyle(this.actsEl).rowGap) / 9 || 1 : 0;
    if (!n || !u) return;
    const w = fitText(n, n.value || ' ', this.mid.clientWidth - 110 * u, 36 * u, 12 * u);
    n.style.width = `${Math.ceil(Math.min(this.mid.clientWidth - 60 * u, Math.max(220 * u, w + 50 * u)))}px`;
  }

  stageRect() { return this.mid.getBoundingClientRect(); }

  render() {
    if (!this.built) { if (!this.isOpen()) return; this.build(); this.built = true; }
    this.dirty = false;
    if (this.pick) this.onOpen();
    const mine = this.list.filter((c) => roleOf(c) === this.role);
    if (!this.cur || roleOf(this.cur) !== this.role) this.sel = (mine.find((c) => c.id === this.activeId()) || mine[0])?.id || null;
    for (const b of this.tabsEl.children) { const r = b.dataset.r; b.classList.toggle('on', r === this.role); b.lastChild.textContent = this.list.filter((c) => roleOf(c) === r).length || ''; }
    this._list();
    const c = this.cur;
    this.right.classList.toggle('hidden', !c);
    this.stage.setCreature(c);
    this._head(c);
    if (c) this._page(c); else hideItemTooltip();
  }

  _list() {
    const on = this.activeId(), all = this.list.filter((c) => roleOf(c) === this.role), hits = this.tools.apply(all, on);
    this.hits = hits;
    if (this.bulk) for (const id of [...this.bulk]) if (!all.some((c) => c.id === id && !c.fav)) this.bulk.delete(id);
    const select = (c, e) => {
      G.audio?.play?.('ui_click');
      if (!this.bulk && (e.ctrlKey || e.metaKey)) this.bulk = new Set();
      if (this.bulk) { if (c.fav) G.ui.toast(tb('fav.locked'), 2.5); else if (!this.bulk.delete(c.id)) this.bulk.add(c.id); this._list(); return; }
      this.sel = c.id; this.render();
    };
    this.keepScroll(this.listEl, () => {
      for (const c of hits) this.listEl.append(beastCard(c, { on: c.id === this.sel, tag: c.id === on ? tb(`active.${this.role}`) : '', tick: this.bulk ? this.bulk.has(c.id) : undefined, onclick: (e) => select(c, e), onstar: () => this.render() }));
      if (!all.length) this.listEl.append(el('p', { class: 'bw-none', text: tb(`none.${this.role}`) })); else if (!hits.length) this.listEl.append(el('p', { class: 'bw-none', text: tb('nohit') }));
    });
    this._foot(on);
  }

  /** Fuß der Liste: Belegung des Stalls oder, beim Aufräumen, die Auswahl. */
  _foot(on) {
    const n = this.list.length, bulk = this.bulk, stop = () => { this.bulk = null; G.audio?.play?.('ui_click'); this._list(); };
    this.left.classList.toggle('tidy', !!bulk);
    this.bulkEl.classList.toggle('hidden', !bulk);
    if (!bulk) {
      this.footEl.replaceChildren(el('div', { class: `fill${n >= STABLE_MAX ? ' full' : ''}` }, el('span', { text: tb('places', { a: n, b: STABLE_MAX }) }), el('i', {}, el('b', { style: `width:${Math.min(100, (n / STABLE_MAX) * 100)}%` }))),
        el('button', { type: 'button', class: 'bt quiet', title: tb('tidy.tip'), disabled: !this.hits.length, html: `${ICON.tidy}<span>${tb('tidy.start')}</span>`, onclick: () => { this.bulk = new Set(); G.audio?.play?.('ui_click'); this._list(); } }));
      return;
    }
    const free = this.hits.filter((c) => !c.fav && c.id !== on), set = (list) => () => { this.bulk = new Set(list.map((c) => c.id)); G.audio?.play?.('ui_click'); this._list(); };
    const best = new Map();
    for (const c of this.hits) if (!best.has(c.speciesId) || sheet(c).rating > sheet(best.get(c.speciesId)).rating) best.set(c.speciesId, c);
    this.bulkEl.replaceChildren(el('p', { text: tb('tidy.how') }), el('div', {}, btn(tb('tidy.weak'), set(free.filter((c) => best.get(c.speciesId) !== c)), 'quiet'), btn(tb('tidy.all'), set(free), 'quiet'), btn(tb('tidy.none'), set([]), 'quiet')));
    this.bulkEl.querySelector('button').title = tb('tidy.weak_tip');
    const go = btn(tb('tidy.go'), () => openParting(this, [...this.bulk], () => { this.bulk = null; this.sel = null; this.render(); }), 'go');
    go.disabled = !bulk.size;
    this.footEl.replaceChildren(el('b', { class: 'cnt', text: tb('tidy.count', { n: bulk.size }) }), btn(tb('tidy.done'), stop, 'quiet'), go);
  }

  // ------------------------------------------------------------------ Mitte
  _head(c) {
    this.headEl.replaceChildren(); this.actsEl.replaceChildren();
    if (!c) { this.headEl.append(el('div', { class: 'bw-empty' }, el('h3', { text: tb(`empty.${this.role}`) }), el('p', { text: tb(`none.${this.role}`) }))); return; }
    const S = sheet(c), active = c.id === this.activeId(), tired = vitals(c) < READY_AT;
    const name = el('input', { type: 'text', class: 'nm', value: c.name, maxLength: 40, spellcheck: false, title: tb('rename'), attrs: { 'aria-label': tb('rename') } });
    name.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') name.blur(); if (e.key === 'Escape') { name.value = c.name; name.blur(); } });
    this.nameEl = name;
    name.addEventListener('input', () => this._fit());
    name.addEventListener('focus', () => name.select());
    name.addEventListener('blur', () => { if (!A().rename(c.id, name.value)) name.value = c.name; this._fit(); this.dirty = true; });
    this.headEl.append(el('div', { class: 'nm-w' }, starBtn(c, () => this.render()), el('label', { html: ICON.pen }, name)),
      el('p', { class: `orn r-${c.rarity}` }, `${speciesName(c.speciesId)} · ${rankName(c)} · `, el('span', { class: 'rar', text: tb(`rarity.${c.rarity}`) })),
      el('div', { class: 'bw-marks' }, hearts(c), el('span', { class: 'rate', title: tb('rating_tip') }, tb('rating'), ' ', el('b', { text: fmt(S.rating) })), mutChips(c, true),
        tired ? el('span', { class: 'flag bad', text: tb('tired', { n: healTime(c, READY_AT) }) }) : null, isFed(c) ? el('span', { class: 'flag', title: tb('fed_tip'), text: tb('fed', { n: Math.ceil((c.fedUntil - Date.now()) / 60e3) }) }) : null));

    this._fit();

    const act = (icon, text, onclick, o = {}) => el('button', { type: 'button', class: `act ${o.cls || ''}`, disabled: !!o.why, title: o.why || o.tip || '', onclick }, el('span', { class: 'ic', html: ICON[icon] }), el('span', { text }), o.cost ? costRow(o.cost) : null);
    if (this.role === 'mount') {
      const riding = A().activeMount?.creature?.id === c.id;
      this.actsEl.append(act('mount', tb(riding ? 'act.dismount' : 'act.ride'), () => { this.close(); if (riding) A().dismount(); else A().selectStabledMount(c.id); }, { cls: 'main', why: !riding && tired ? tb('tired', { n: healTime(c, READY_AT) }) : '', tip: tb('act.ride_tip') }));
      if (!active) this.actsEl.append(act('heart', tb('act.choose'), () => { A().setDesignatedMount(c.id, true); G.audio?.play?.('ui_confirm'); this.render(); }, { tip: tb('act.choose_tip') }));
    } else if (this.role === 'pet') {
      this.actsEl.append(act('pet', tb(active ? 'act.home' : 'act.take'), () => { A().setDesignatedPet(active ? null : c.id); this.render(); }, { cls: 'main', tip: tb('act.take_tip') }));
    }
    const feed = lab.feed(c), pat = lab.cuddle(c);
    this.actsEl.append(
      act('food', tb('act.feed'), () => { if (feed.run()) { this.stage.play(/eating|jump/i); this.stage.pulse('#8df07a'); G.audio?.play?.('ui_confirm'); this.render(); } }, { why: feed.why, cost: FEED_COST, tip: tb('act.feed_tip') }),
      act('hand', tb('act.pat'), () => { if (pat.run()) { this.stage.play(/hitreact|idle_2|jump/i); this.stage.pulse('#ff9aa8'); G.audio?.play?.('quest_step'); this.render(); } }, { why: pat.why, tip: tb('act.pat_tip') }),
      act('sample', tb('act.research'), () => G.ui.beastlab.show(c.id), { tip: tb('act.research_tip') }),
      act('part', tb('act.part'), () => openParting(this, [c.id], () => { this.sel = null; this.render(); }), { cls: 'part', why: c.fav ? tb('fav.locked') : '', tip: tb('act.part_tip') }));
  }

  // ------------------------------------------------------------------ rechte Seite
  _page(c) {
    const tabs = TABS[this.role];
    if (!tabs.includes(this.tab)) this.tab = 'stats';
    this.pageTabs.replaceChildren(...tabs.map((k) => el('button', { type: 'button', class: k === this.tab ? 'on' : '', html: `${ICON[k]}<span>${tb(`tab.${k}`)}</span>`, onclick: () => { this.tab = k; G.audio?.play?.('ui_click'); this.render(); } })));
    this.page.dataset.tab = this.tab;
    if (this.tab !== 'bags') this.grids = null;
    this.keepScroll(this.page, () => this[`_${this.tab}`](c, this.page));
  }

  _stats(c, P) {
    const S = sheet(c), g = c.genetics;
    P.append(el('div', { class: 'sts' }, statList(S)));
    const note = (color, title, text) => el('div', { class: 'note', style: color ? `--mc:${color}` : '' }, el('h4', { text: title }), el('p', { text }));
    if (this.role === 'mount') P.append(el('h3', { text: tb('head.power') }), note('', tb('sprint.name'), tb('sprint.text', { n: Math.round(S.powerPct * 0.7) })));
    if (this.role === 'pet') { P.append(el('h3', { text: tb('head.power') })); if (!g.mutations.length) P.append(note('', tb('pounce.name'), tb('pounce.text'))); }
    if (g.mutations.length) {
      if (this.role !== 'pet') P.append(el('h3', { text: tb('head.mut') }));
      for (const m of g.mutations) P.append(note(MUT_COLOR[m], `${tb(`mut.${m}.name`)} ${GRADES[gradeOf(c, m)]}`, mutText(c, m)));
      const mix = mixOf(c);
      if (mix) P.append(note('#ffd88a', tb(`mix.${mix.id}.name`), tb(`mix.${mix.id}.desc`)));
    }
    P.append(el('h3', { text: tb('head.origin') }), el('p', { class: 'soft', text: g.parents?.length === 2 ? tb('origin.bred', { n: g.generation, a: g.parents[0], b: g.parents[1] }) : tb('origin.wild') }));
  }

  _gear(c, P) {
    const role = this.role, slots = role === 'mount' ? MOUNT_SLOTS : PET_SLOTS, worn = role === 'mount' ? A().getMountEquipment() : A().getPetEquipment();
    const slot = slots.includes(this.slot[role]) ? this.slot[role] : slots[0];
    const box = el('div', { class: 'sts mini' });
    const show = (gear) => box.replaceChildren(...statList(sheet(c), gear ? sheet(c, { gear }) : null));
    show();
    P.append(box, el('p', { class: 'soft', text: tb(`gear_note.${role}`) }));
    P.append(el('div', { class: 'slots' }, slots.map((s) => {
      const it = GEAR.find((x) => x.id === worn[s]);
      return el('button', { type: 'button', class: `slot${s === slot ? ' on' : ''} ${it ? `r-${it.rarity}` : 'nil'}`, onclick: () => { this.slot[role] = s; G.audio?.play?.('ui_click'); this.render(); } },
        it ? el('img', { src: it.icon, alt: '' }) : el('span', { class: 'plus', text: '+' }), el('span', { text: tb(`slot.${s}`) }));
    })));
    for (const it of GEAR.filter((x) => x.slot === slot)) {
      const own = A().ownsGear(it.id), on = worn[slot] === it.id, price = gearPrice(it), why = own ? '' : A().gearLock(it) || lab.short(price);
      const b = on ? btn(tb('gear_off'), () => { A().dropGear(slot); this.render(); }, 'quiet')
        : own ? btn(tb('gear_on'), () => { A().wearGear(it.id); G.audio?.play?.('ui_equip'); this.stage.pulse(); this.render(); })
          : el('button', { type: 'button', class: 'bt buy', disabled: !!why, title: why || '', onclick: () => { if (A().buyGear(it.id)) { this.stage.pulse(); this.render(); } } }, costRow(price));
      const row = el('div', { class: `gear r-${it.rarity}${on ? ' on' : ''}${own ? ' own' : ''}` }, el('img', { src: it.icon, alt: '', loading: 'lazy' }),
        el('div', {}, el('b', { text: tb(`gear.${it.id}`) }), el('ul', {}, gearLines(it).map(({ k, v }) => el('li', { text: tb(`gstat.${k}`, { v }) })))), el('div', { class: 'do' }, b, !own && A().gearLock(it) ? el('small', { text: A().gearLock(it) }) : null));
      row.addEventListener('pointerenter', () => { if (!on) show({ ...worn, [slot]: it.id }); });
      row.addEventListener('pointerleave', () => show());
      P.append(row);
    }
  }

  _bags(c, P) {
    const pet = this.role === 'pet', icons = G.ui.inventory.icons, max = pet ? PACK_MAX : SADDLE_MAX;
    const move = (to) => (en) => {
      const I = G.inventory, uid = en.item.uid;
      if (to) { if (!(pet ? A().hasPetRoomFor() : A().hasMountRoomFor())) return this._no(tb('bag.full')); if (I.remove(uid)) (pet ? A().addToPetStorage(en.item) : A().addToMountStorage(en.item)); } else {
        if (!I.hasRoomFor(en.item)) return this._no(tb('bag.own_full'));
        const it = pet ? A().removeFromPetStorage(uid) : A().removeFromMountStorage(uid);
        if (it) I.add(it, {});
      }
      G.audio?.play?.('ui_drop'); this.render();
    };
    const key = pet ? 'pet' : 'mount';
    if (this.grids?.key !== key) this.grids = {
      key,
      a: new TileGrid({ items: () => (pet ? A().getPetStorage() : A().getMountStorage()), capacity: max, icons, kind: 'mount', onPick: move(false), hint: () => tb('bag.hint_out') }),
      b: new TileGrid({ items: () => G.inventory.items, icons, kind: 'bag', onPick: move(true), hint: () => tb('bag.hint_in') }),
    };
    const { a, b } = this.grids, n = a.items().length;
    a.render(); b.render({ free: 0 });
    P.append(el('div', { class: 'bagh' }, el('h3', { text: tb(`bag.${key}`) }), el('span', { class: n >= max ? 'full' : '', text: `${n} / ${max}` })), a.el,
      el('p', { class: 'soft', text: tb('bag.how') }), el('div', { class: 'bagh' }, el('h3', { text: tb('bag.own') }), el('span', { text: `${G.inventory.items.length}` }),
        btn(tb('bag.all_out'), () => { for (const e of [...a.items()]) { if (!G.inventory.hasRoomFor(e.item)) break; const it = pet ? A().removeFromPetStorage(e.item.uid) : A().removeFromMountStorage(e.item.uid); if (it) G.inventory.add(it, {}); } this.render(); }, n ? 'quiet' : 'quiet off')), b.el);
  }
  _no(t) { G.audio?.play?.('ui_error'); G.ui.toast(t); }

  _set(c, P) {
    const s = c.set, put = (k) => (v) => { s[k] = v; lab.saved(); this.render(); }, yes = [[true, tb('yes')], [false, tb('no')]];
    const row = (k, opts, v = s[k]) => P.append(el('div', { class: 'opt' }, el('div', {}, el('b', { text: tb(`set.${k}`) }), el('p', { text: tb(`set.${k}_tip`) })), choice(v, opts, put(k))));
    const opt = (k, ids) => ids.map((id) => [id, tb(`set.${k}_${id}`)]);
    if (this.role === 'mount') {
      row('after', opt('after', ['follow', 'stay'])); row('sprint', yes); row('spare', yes); row('overflow', yes);
    } else if (this.role === 'pet') {
      row('mood', opt('mood', ['hunt', 'guard', 'calm'])); row('loot', opt('loot', ['all', 'gold', 'none'])); row('power', yes); row('heel', opt('heel', ['near', 'loose']));
      row('retreat', [0, 25, 50].map((n) => [n, n ? `${n} %` : tb('never')]));
    }
  }
}
