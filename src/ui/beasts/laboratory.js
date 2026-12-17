// Forschungs- & Entwicklungszentrum (Taste U):
// Einheitliche 3D-Laborbühne (Messingpodest & Alchemie-Glas) für alle 9 Forschungszweige:
//   Tier- & Genforschung:     Wissen, Stärken & Rarität, Mutationen (Tier & Global), Gezielte Zucht
//   Reichs- & Arkanforschung: Begleiter (3D-Gefährte), Gebäude (3D-Bauwerke + Dropdown),
//                             Waffen & Rüstung (3D-Ausrüstung + Dropdown), Zauber (3D-Katalysator),
//                             Vaelith-Magie (3D-Astrolabium & interaktives 5-Fäden-Pentagramm)
import { G } from '../../core/G.js';
import { SKILLS } from '../../data/classes.js';
import { weaponDamage, itemStats, itemPower } from '../../items/itemStats.js';
import { formatStat } from '../../data/items/stats.js';
import { affixLine } from '../inventory/tooltipView.js';
import { legendaryText } from '../../data/text/legendaryMods.js';
import { EQUIP_SLOTS } from '../../inventory/equipment.js';
import { BUILDING_DEFS } from '../../worldsys/settlement.js';
import { BUILDING_BLUEPRINTS } from '../../worldsys/buildingBlueprints.js';
import { DEPARTMENTS, effectsOf } from '../../worldsys/buildCatalog.js';
import { el } from '../dom.js';
import { STATS, MUTS, MUT_COLOR, MIXES, GRADES, TRAIN_MAX, mixKey, mixOf, gradeOf, sheet, roleOf } from '../../entities/animals/sheet.js';
import {
  lab,
  COATS,
  TEMPER_MAX,
  COMPANION_NODES,
  BUILDING_NODES,
  FORGE_NODES,
  SPELL_GLOBAL_NODES,
  VAELITH_THREADS,
  EQUIP_SLOT_LABELS,
} from '../../entities/animals/lab.js';
import { openPicker } from './picker.js';
import { BeastWindow, tb, tl, btn, face, fitText, statList, mutChips, mutText, costRow, speciesName, rankName, hearts, choice, ICON, fmt } from './parts.js';

const BEAST_FIELDS = new Set(['know', 'train', 'mutate', 'breed']);
const NAV_GROUPS = [
  {
    label: () => tl('nav.grp_beasts') || 'Tier- & Genforschung',
    items: [
      { id: 'know',      title: () => tl('field.know'),      sub: () => tl('field.know_sub') },
      { id: 'train',     title: () => tl('nav.train_title') || 'Stärken & Rarität', sub: () => tl('nav.train_sub') || 'Werte, Fell & Aufstieg' },
      { id: 'mutate',    title: () => tl('field.mutate'),    sub: () => tl('nav.mutate_sub') || 'Erforschen & Meistern' },
      { id: 'breed',     title: () => tl('nav.breed_title') || 'Gezielte Zucht', sub: () => tl('nav.breed_sub') || 'Vererbung & Grad-Boost' },
    ],
  },
  {
    label: () => tl('nav.grp_realm') || 'Reichs- & Arkanforschung',
    items: [
      { id: 'companion', title: () => tl('nav.companion') || 'Begleiter',        sub: () => tl('nav.companion_sub') || 'Gefährte & Begleittiere' },
      { id: 'buildings', title: () => tl('nav.buildings') || 'Gebäude',          sub: () => tl('nav.buildings_sub') || 'Siedlung & Architektur' },
      { id: 'forge',     title: () => tl('nav.forge') || 'Waffen & Rüstung',     sub: () => tl('nav.forge_sub') || 'Härten (+10) & Schmiede' },
      { id: 'spells',    title: () => tl('nav.spells') || 'Zauber',              sub: () => tl('nav.spells_sub') || 'Klassen-Skills & Arkanes' },
      { id: 'vaelith',   title: () => tl('nav.vaelith') || 'Vaelith-Magie',      sub: () => tl('nav.vaelith_sub') || 'Fäden & aktive Riten' },
    ],
  },
];

const ORDER = { mount: 0, pet: 1, herd: 2 };
const A = () => G.animals;
const PENTA = MUTS.map((m, i) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; return { m, x: 150 + Math.cos(a) * 108, y: 158 + Math.sin(a) * 108 }; });
const VPENTA = VAELITH_THREADS.map((th, i) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; return { th, x: 150 + Math.cos(a) * 106, y: 156 + Math.sin(a) * 106 }; });

const COMP_PAIR = { ironclad: 'hexweaver', hexweaver: 'ironclad', gravecaller: 'ironclad' };
const COMP_SKILLS = {
  ironclad: ['sunder', 'quake', 'roar'],
  hexweaver: ['bolt', 'frost', 'arc'],
  gravecaller: ['shards', 'wail'],
};
const COMP_NODE_META = {
  might:    { icon: 'weapons', cls: 'k-power' },
  vitality: { icon: 'life',    cls: 'k-life' },
  armor:    { icon: 'armor',   cls: 'k-armor' },
  cadence:  { icon: 'cadence', cls: 'k-energy' },
  forage:   { icon: 'forage',  cls: 'k-speed' },
};
const BUILD_NODE_META = {
  harvest:  { icon: 'harvest',  cls: 'k-green' },
  trade:    { icon: 'gold',     cls: 'k-gold' },
  fortress: { icon: 'fortress', cls: 'k-armor' },
  harmony:  { icon: 'harmony',  cls: 'k-life' },
  mastery:  { icon: 'mastery',  cls: 'k-teal' },
};
const FORGE_NODE_META = {
  weapons:  { icon: 'weapons',  cls: 'k-power' },
  armor:    { icon: 'armor',    cls: 'k-armor' },
};
const SPELL_NODE_META = {
  power:    { icon: 'spells',   cls: 'k-fire' },
  cdr:      { icon: 'cadence',  cls: 'k-lightning' },
  flow:     { icon: 'flow',     cls: 'k-speed' },
};
const ELEM_COLOR = {
  physical: '#f2b866',
  fire:     '#ff7a3b',
  frost:    '#5ce1ff',
  lightning:'#9b8cff',
  shadow:   '#c25eff',
};
const RARITY_COLOR = {
  common:    '#c9d1cc',
  magic:     '#6ba0ff',
  rare:      '#ffd05a',
  legendary: '#ff8a3a',
  unique:    '#ffe08a',
};
const VAELITH_ICON = {
  glut:     'fire',
  schleier: 'veil',
  resonanz: 'lightning',
  tiefe:    'crystal',
  geflecht: 'vaelith',
};

const fmtTimer = (sec) => {
  const s = Math.max(0, Math.ceil(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export class Laboratory extends BeastWindow {
  constructor() {
    super('beastlab', 'lab', 'breeding');
    this.field = 'mutate';
    this.mut = null;
    this.mate = null;
    this.cat = false;
    this.focusMut = null;
    this.boostGrade = false;
    this.compView = 'ally';       // 'ally' | 'pet'
    this.selBuilding = 'arcane_forge';
    this.selGearKey = null;       // 'eq:weapon' | 'bag:<uid>'
    this.selSpellId = null;
    this.selVaelithId = 'glut';
    this._openDd = null;
    this.stageY = 0.5;
  }

  get list() { return [...A().getStabledAnimals()].sort((a, b) => ORDER[roleOf(a)] - ORDER[roleOf(b)] || sheet(b).rating - sheet(a).rating); }
  get cur() { return A().creature(this.sel); }

  onOpen() {
    const c = A().creature(this.pick);
    this.pick = null; this.born = null; this._openDd = null;
    if (this.field === 'vaelith' && !this._isVaelithUnlocked()) this.field = 'mutate';
    this._buildNav();
    if (c) this.sel = c.id;
    else if (!this.cur) this.sel = A().getDesignatedMountId() || A().getDesignatedPetId() || this.list[0]?.id || null;
    for (const x of A().getStabledAnimals()) lab.note(x);
  }

  _isVaelithUnlocked() {
    return !!(G.character?.unlocks?.all || G.unlocks?.has?.('feat_lab_vaelith') || G.quests?.state?.('vaelithUnbound') === 'done');
  }

  build() {
    this.resEl = el('div', { class: 'lb-res' });
    this.nav = el('nav', { class: 'lb-nav' });
    this._buildNav();
    this.grabEl = el('div', { class: 'bw-grab' });
    this.headEl = el('div', { class: 'bw-name' });
    this.mid = el('main', { class: 'lb-mid' }, this.grabEl, this.headEl);
    this.strip = el('div', { class: 'lb-strip' });
    this.desk = el('section', { class: 'lb-desk' });
    this.titleEl = el('h2', { text: tl('title') });
    this.pickEl = el('button', { type: 'button', class: 'lb-pick', title: tl('pick.tip'), onclick: () => this._choose() });
    this.closeEl = el('button', { type: 'button', class: 'iv-close', text: '×', title: tb('close'), onclick: () => this.close() });
    this.root.replaceChildren(
      el('header', { class: 'lb-head' }, this.titleEl, this.resEl, this.pickEl),
      this.nav,
      this.mid,
      this.strip,
      this.desk,
      this.closeEl,
    );
    this.grab(this.grabEl);

    if (!this._ddCloseBound) {
      this._ddCloseBound = true;
      this.root.addEventListener('pointerdown', (e) => {
        if (this._openDd && !e.target.closest('.lb-dd-wrap')) {
          this._closeDropdown();
        }
      });
    }
    if (!this._locBound) {
      this._locBound = true;
      G.events?.on?.('locale:changed', () => {
        if (!this.built) return;
        this.titleEl.textContent = tl('title');
        this.pickEl.title = tl('pick.tip');
        this.closeEl.title = tb('close');
        this._buildNav();
        if (this.isOpen()) this.render();
      });
    }
  }

  _buildNav() {
    this.nav.replaceChildren();
    for (const grp of NAV_GROUPS) {
      this.nav.append(el('div', { class: 'lb-nav-grp', text: grp.label() }));
      for (const item of grp.items) {
        if (item.id === 'vaelith' && !this._isVaelithUnlocked()) continue;
        this.nav.append(el('button', {
          type: 'button',
          dataset: { f: item.id },
          onclick: () => {
            this.field = item.id;
            this.born = null;
            this._closeDropdown();
            G.audio?.play?.('ui_click');
            this.render();
          },
        }, el('span', { class: 'ic', html: ICON[item.id] || ICON.vaelith }), el('b', { text: item.title() }), el('small', { text: item.sub() })));
      }
    }
  }

  _closeDropdown() {
    if (!this._openDd) return;
    this._openDd.menu?.remove();
    this._openDd.btn?.classList.remove('open');
    this._openDd = null;
  }

  closeLayer() {
    if (this._openDd) { this._closeDropdown(); return true; }
    return super.closeLayer();
  }

  stageRect() { return this.mid.getBoundingClientRect(); }

  render() {
    if (!this.built) { if (!this.isOpen()) return; this.build(); this.built = true; }
    this.dirty = false;
    this._closeDropdown();
    if (this.pick) this.onOpen();
    if (!this.cur) this.sel = this.list[0]?.id || null;
    const c = this.cur;
    const needsBeast = BEAST_FIELDS.has(this.field);
    for (const b of this.nav.querySelectorAll('button[data-f]')) b.classList.toggle('on', b.dataset.f === this.field);
    this._res();
    this._pickBtn(needsBeast);
    this.headEl.replaceChildren();
    this.root.classList.toggle('is-empty', needsBeast && !c);

    if (needsBeast) {
      this.stage.setCreature(c);
      if (c) {
        const row = this._row(c);
        const flip = (d, icon, k) => el('button', {
          type: 'button',
          class: 'flip',
          title: tl(`pick.${k}`),
          disabled: row.length < 2,
          html: ICON[icon],
          onclick: () => this._take(row[(row.indexOf(c) + d + row.length) % row.length].id),
        });
        const name = el('h3', { text: c.name });
        this.headEl.append(
          el('div', { class: 'lb-name' }, flip(-1, 'prev', 'prev'), name, flip(1, 'next', 'next')),
          el('p', { class: `r-${c.rarity}` }, `${speciesName(c.speciesId)} · ${rankName(c)} · `, el('span', { class: 'rar', text: tb(`rarity.${c.rarity}`) })),
          el('div', { class: 'bw-marks' }, hearts(c), mutChips(c, true), mixOf(c) ? el('span', { class: 'mut', style: '--mc:#ffd88a', text: tb(`mix.${mixOf(c).id}.name`) }) : null),
        );
        const u = parseFloat(getComputedStyle(this.headEl).rowGap) / 3 || 1;
        fitText(name, c.name, Math.max(200, this.mid.clientWidth - 130 * u), 29 * u, 17 * u);
        this._show(null);
      } else {
        this.strip.replaceChildren();
        this.headEl.append(el('div', { class: 'bw-empty' }, el('h3', { text: tl('empty') }), el('p', { text: tl('empty_text') })));
        this.desk.replaceChildren();
        return;
      }
    }

    this.desk.dataset.f = this.field;
    this.keepScroll(this.desk, () => this[`_${this.field}`](c, this.desk));
  }

  _show(next) {
    const c = this.cur;
    if (!c) return;
    this.strip.replaceChildren(...statList(sheet(c), next ? sheet(next) : null));
    this.strip.classList.toggle('plan', !!next);
    this.stage.preview(next);
  }

  /** Einheitlicher 5-Balken-Werte-Streifen unter der 3D-Bühne (inkl. Live-Hover-Vorschau). */
  _renderMetricStrip(baseMetrics, previewMetrics = null) {
    const rows = baseMetrics.map((m, idx) => {
      const nxt = previewMetrics ? previewMetrics[idx] : null;
      const curFrac = Math.max(0.03, Math.min(1, m.frac ?? 0.2));
      const nxtFrac = nxt ? Math.max(0.03, Math.min(1, nxt.frac ?? curFrac)) : curFrac;
      const changed = nxt && (nxt.delta || nxt.text !== m.text);
      return el('div', { class: `st ${m.cls || 'k-teal'}`, title: m.tip || m.label },
        el('span', { class: 'st-i', html: ICON[m.icon] || ICON.vaelith }),
        el('span', { class: 'st-n', text: m.label }),
        el('b', { text: changed ? nxt.text : m.text }),
        changed && nxt.delta ? el('i', { class: 'up', text: nxt.delta }) : null,
        el('span', { class: 'st-b' },
          changed && nxtFrac > curFrac ? el('u', { style: `width:${(nxtFrac * 100).toFixed(1)}%` }) : null,
          el('i', { style: `width:${(curFrac * 100).toFixed(1)}%` }),
        ),
      );
    });
    this.strip.replaceChildren(...rows);
    this.strip.classList.toggle('plan', !!previewMetrics);
  }

  /** Geschmiedetes Lab-Dropdown (◀ [ Icon + Titel + Untertitel ▼ ] ▶) für die Bühnenmitte. */
  _stageDropdown({ groups, selectedId, onSelect }) {
    const flat = [];
    for (const g of groups) for (const it of g.items) flat.push(it);
    const curIdx = Math.max(0, flat.findIndex((x) => x.id === selectedId));
    const cur = flat[curIdx] || flat[0];
    if (!cur) return el('div');

    const makeIcon = (opt) => {
      const box = el('span', { class: 'lb-dd-ic', style: opt.color ? `--mc:${opt.color}` : '' });
      if (opt.itemForIcon) {
        const img = el('img', { alt: '' });
        G.ui?.inventory?.icons?.apply?.(img, opt.itemForIcon);
        box.append(img);
      } else {
        box.innerHTML = ICON[opt.icon] || ICON.buildings;
      }
      return box;
    };

    const flip = (d, icon, title) => el('button', {
      type: 'button',
      class: 'flip',
      title,
      disabled: flat.length < 2,
      html: ICON[icon],
      onclick: () => {
        const next = flat[(curIdx + d + flat.length) % flat.length];
        if (!next) return;
        G.audio?.play?.('ui_click');
        onSelect(next.id);
      },
    });

    const wrap = el('div', { class: 'lb-dd-wrap' });
    const trigger = el('button', {
      type: 'button',
      class: `lb-dd-btn${cur.rarity ? ` r-${cur.rarity}` : ''}`,
      onclick: () => {
        G.audio?.play?.('ui_click');
        if (this._openDd?.wrap === wrap) { this._closeDropdown(); return; }
        this._closeDropdown();
        const menu = el('div', { class: 'lb-dd-menu' });
        for (const grp of groups) {
          if (!grp.items.length) continue;
          if (grp.label) menu.append(el('div', { class: 'lb-dd-grp', text: grp.label }));
          for (const opt of grp.items) {
            menu.append(el('button', {
              type: 'button',
              class: `lb-dd-opt${opt.id === cur.id ? ' on' : ''}${opt.rarity ? ` r-${opt.rarity}` : ''}`,
              onclick: () => {
                G.audio?.play?.('ui_click');
                this._closeDropdown();
                onSelect(opt.id);
              },
            },
              makeIcon(opt),
              el('div', { style: 'min-width:0' },
                el('b', { class: opt.rarity ? 'rar' : '', text: opt.title }),
                opt.sub ? el('small', { text: opt.sub }) : null,
              ),
              opt.tag ? el('span', { class: `lb-dd-tag ${opt.tagCls || ''}`, text: opt.tag }) : null,
            ));
          }
        }
        wrap.append(menu);
        trigger.classList.add('open');
        this._openDd = { wrap, btn: trigger, menu };
      },
    },
      makeIcon(cur),
      el('div', { class: 'lb-dd-txt' },
        el('b', { class: cur.rarity ? 'rar' : '', text: cur.title }),
        cur.sub ? el('small', { text: cur.sub }) : null,
      ),
      el('span', { class: 'lb-dd-chev', html: ICON.down }),
    );
    wrap.append(trigger);

    return el('div', { class: 'lb-stage-ctrl' },
      flip(-1, 'prev', tl('common.prev_item') || 'Vorheriges'),
      wrap,
      flip(1, 'next', tl('common.next_item') || 'Nächstes'),
    );
  }

  _res() {
    const s = G.settlement?.resources || {}, all = A().getStabledAnimals(), ready = all.filter((c) => !lab.sampleWait(c)).length;
    const pill = (k, icon, n, label) => el('span', { class: `pill c-${k}`, title: label, html: `${ICON[icon]}<b>${fmt(n)}</b><span>${label}</span>` });
    const take = btn(ready ? tl('take', { n: ready }) : tl('take_none'), () => {
      const n = lab.sampleAll(all);
      if (n) { G.ui.toast(tl('msg.samples', { n }), 2); this.stage.pulse(); this.render(); }
    }, ready ? 'glow' : 'quiet');
    take.disabled = !ready; take.title = tl('take_tip');
    this.resEl.replaceChildren(
      pill('samples', 'sample', lab.samples, tl('res.samples')),
      take,
      pill('essence', 'essence', s.essence || 0, tl('res.essence')),
      pill('wood', 'wood', s.wood || 0, tl('res.wood') || 'Holz'),
      pill('stone', 'stone', s.stone || 0, tl('res.stone') || 'Stein'),
      pill('iron', 'iron', s.iron || 0, tl('res.iron') || 'Eisen'),
      pill('gold', 'gold', G.character?.gold || 0, tl('res.gold') || 'Gold'),
    );
  }

  _row(c) { return this.list.filter((x) => roleOf(x) === roleOf(c)); }
  _take(id) { this.sel = id; if (this.mate === id) this.mate = null; this.born = null; this.focusMut = null; G.audio?.play?.('ui_click'); this.render(); }
  _choose() { openPicker(this, { value: this.sel, onPick: (id) => this._take(id) }); }
  _pickBtn(showForTab) {
    const c = this.cur;
    this.pickEl.classList.toggle('hidden', !showForTab || !c);
    if (showForTab && c) {
      this.pickEl.replaceChildren(
        face(c),
        el('span', {}, el('b', { text: tl('pick.open') }), el('small', { text: `${tb(`role.${roleOf(c)}`)} · ${this._row(c).indexOf(c) + 1} / ${this._row(c).length}` })),
        el('span', { class: 'ic', html: ICON.down }),
      );
    }
  }

  _do(offer, text, o = {}) {
    const b = el('button', { type: 'button', class: `bt do ${o.cls || ''}${offer.ok ? '' : ' off'}`, attrs: { 'aria-disabled': !offer.ok }, title: offer.why || '' },
      el('span', { text }),
      costRow(offer.cost),
      offer.why && !o.quiet ? el('small', { text: offer.why }) : null);
    if (offer.next) { b.addEventListener('pointerenter', () => this._show(offer.next)); b.addEventListener('pointerleave', () => this._show(null)); }
    if (o.onHover) { b.addEventListener('pointerenter', () => o.onHover(true)); b.addEventListener('pointerleave', () => o.onHover(false)); }
    b.addEventListener('click', () => {
      const r = offer.run();
      if (r === false) return;
      G.audio?.play?.(o.sound || 'ui_talent');
      this.stage.pulse(o.color);
      o.then?.(r);
      this.render();
    });
    return b;
  }

  _pips(cur, max, extraCls = '') {
    return el('span', { class: `pips${extraCls ? ' ' + extraCls : ''}` }, Array.from({ length: max }, (_, i) => el('i', { class: i < cur ? 'on' : '' })));
  }

  /** Native `.tr`-Forschungszeile (identische Formsprache wie `train`, inkl. SVG-Symbol, Pips & Hover-Vorschau). */
  _researchRow({ icon, cls, name, desc, rank, max, offer, onHover, color, then }) {
    return el('div', { class: `tr ${cls || 'k-teal'}` },
      el('span', { class: 'ic', html: ICON[icon] || ICON.vaelith }),
      el('div', {},
        el('b', { text: `${name} · ${rank ? GRADES[rank] : '0'} / ${GRADES[max] || max}` }),
        el('p', { text: desc }),
        this._pips(rank, max),
      ),
      rank < max
        ? this._do(offer, tl('common.research_rank', { rank: GRADES[rank + 1] }), { sound: 'ui_quest_complete', color, onHover, then })
        : el('span', { class: 'lb-max-tag', text: tl('common.done_tag') }),
    );
  }

  // ------------------------------------------------------------------ 1) Wissen
  _know(c, P) {
    const id = c.speciesId, lv = lab.know(id), offer = lab.knowledge(id);
    P.append(el('h3', { text: tl('know.title', { name: speciesName(id) }) }), el('p', { class: 'soft', text: tl('know.text') }));
    P.append(el('ol', { class: 'steps' }, [1, 2, 3, 4, 5].map((n) => el('li', { class: n <= lv ? 'done' : n === lv + 1 ? 'next' : '' },
      el('i', { text: GRADES[n] }),
      el('div', {}, el('b', { text: tl(`know.l${n}`) }), el('p', { text: tl(`know.l${n}_text`) })),
      n === lv + 1 ? this._do(offer, tl('know.do'), { sound: 'ui_quest_complete' }) : null))));
    const rest = [...new Set(this.list.map((x) => x.speciesId))].filter((x) => x !== id);
    if (rest.length) P.append(el('h3', { text: tl('know.others') }), el('div', { class: 'kinds' }, rest.map((s) => el('button', { type: 'button', onclick: () => { this.sel = this.list.find((x) => x.speciesId === s).id; this.render(); } }, el('span', { text: speciesName(s) }), el('b', { text: GRADES[lab.know(s)] })))));
  }

  // ------------------------------------------------------------------ 2) Stärken & Rarität verbessern
  _train(c, P) {
    const rarOffer = lab.upgradeRarity(c);
    const curLabel = tb(`rarity.${c.rarity}`);
    const nextLabel = rarOffer.nextRarity ? tb(`rarity.${rarOffer.nextRarity}`) : null;
    const rarCol = RARITY_COLOR[rarOffer.nextRarity || c.rarity] || '#ffd88a';

    P.append(el('h3', { text: tl('rarity.title') }), el('p', { class: 'soft', text: tl('rarity.text') }));
    P.append(el('div', { class: `mcard r-${rarOffer.nextRarity || c.rarity}`, style: `--mc:${rarCol}` },
      el('div', { class: 'lb-mc-head' },
        el('span', { class: 'lb-mc-ic', html: ICON.rarity }),
        el('div', {},
          el('h4', { text: nextLabel ? `${curLabel} → ${nextLabel}` : tl('rarity.max_label', { name: curLabel }) }),
          el('p', { class: 'soft', text: nextLabel ? tl('rarity.preview_hint') : tl('rarity.max_hint') }),
        ),
      ),
      nextLabel
        ? this._do(rarOffer, tl('rarity.do', { name: nextLabel }), { sound: 'ui_quest_complete', color: rarCol })
        : el('span', { class: 'lb-max-tag', text: tl('common.done_tag') }),
    ));

    const cap = lab.trainCap(c);
    P.append(el('h3', { text: tl('train.title') }), el('p', { class: 'soft', text: tl('train.text', { n: cap }) }));
    for (const s of STATS) {
      const n = c.train[s], o = lab.train(c, s);
      P.append(el('div', { class: `tr k-${s}` },
        el('span', { class: 'ic', html: ICON[s] }),
        el('div', {}, el('b', { text: tb(`stat.${s}`) }), el('p', { text: tl(`train.${s}`) }),
          el('span', { class: 'pips' }, Array.from({ length: TRAIN_MAX }, (_, i) => el('i', { class: i < n ? 'on' : i >= cap ? 'shut' : '' })))),
        this._do(o, tl('train.do'), { color: null })));
    }

    P.append(el('h3', { text: tl('coat.title') }), el('p', { class: 'soft', text: tl('coat.text') }));
    const cur = c.genetics.coatTint || null;
    P.append(el('div', { class: 'coats' }, COATS.map((h) => {
      const o = lab.coat(c, h);
      const b = el('button', { type: 'button', class: (h === cur ? 'on ' : '') + (h ? '' : 'nil'), style: h ? `--cc:${h}` : '', title: h ? tl('coat.dye') : tl('coat.none'), onclick: () => { if (h === cur) return; if (o.run()) { this.stage.pulse(); G.audio?.play?.('ui_confirm'); this.render(); } } });
      b.addEventListener('pointerenter', () => this._show(o.next)); b.addEventListener('pointerleave', () => this._show(null));
      return b;
    }), costRow({ essence: 5 })));
  }

  // ------------------------------------------------------------------ 3) Mutationen am Tier & global erforschen/meistern
  _mutate(c, P) {
    const st = lab.strain(c), own = c.genetics.mutations;
    if (!MUTS.includes(this.mut)) this.mut = own[0] || MUTS.find((m) => lab.knownMut(m)) || MUTS[0];
    P.append(el('h3', { text: tl('mut.title') }), el('p', { class: 'soft', text: tl('mut.text') }));

    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 300 310'); svg.setAttribute('class', 'penta');
    const tip = el('p', { class: 'mixtip' }), say = (k) => {
      const mix = MIXES[k], known = mix && lab.knownMix(mix.id), [a, b] = k.split('+');
      tip.replaceChildren(el('b', { text: known ? tb(`mix.${mix.id}.name`) : tl('mut.mix_unknown') }), ` ${tb(`mut.${a}.name`)} + ${tb(`mut.${b}.name`)}. ${known ? tb(`mix.${mix.id}.desc`) : tl('mut.mix_hint')}`);
    };
    const add = (tag, at, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text) n.textContent = text; svg.append(n); return n; };
    const now = own.length > 1 ? mixKey(own[0], own[1]) : null;
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const a = PENTA[i], b = PENTA[j], k = mixKey(a.m, b.m), cls = `edge${lab.knownMix(MIXES[k].id) ? ' known' : ''}${k === now ? ' now' : ''}`;
      add('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: cls });
      const hit = add('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'hit' });
      hit.addEventListener('pointerenter', () => { say(k); hit.previousSibling.classList.add('hot'); });
      hit.addEventListener('pointerleave', () => { hit.previousSibling.classList.remove('hot'); if (now) say(now); else tip.textContent = tl('mut.mix_text'); });
    }
    for (const { m, x, y } of PENTA) {
      const g = gradeOf(c, m), known = lab.knownMut(m), n = add('g', { class: `node${this.mut === m ? ' on' : ''}${g ? ' has' : ''}${known ? '' : ' dark'}`, style: `--mc:${MUT_COLOR[m]}`, transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'aria-label': tb(`mut.${m}.name`) });
      n.innerHTML = `<circle r="27" class="b"/><circle r="22" class="c"/>${g ? `<circle r="30" class="g" pathLength="5" stroke-dasharray="${g} 5" transform="rotate(-90)"/>` : ''}<text y="5">${g ? GRADES[g] : known ? '+' : '?'}</text><text class="l" y="${y < 60 ? -36 : 47}">${tb(`mut.${m}.short`)}</text>`;
      const go = () => { this.mut = m; G.audio?.play?.('ui_click'); this.render(); };
      n.addEventListener('click', go); n.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    }
    if (now) say(now); else tip.textContent = tl('mut.mix_text');
    P.append(el('div', { class: 'strain', title: tl('mut.strain_tip') }, el('span', { text: tl('mut.strain') }), el('span', { class: 'pips' }, Array.from({ length: st.max }, (_, i) => el('i', { class: i < st.used ? 'on' : '' }))), el('b', { text: `${st.used} / ${st.max}` })), svg, tip);

    const m = this.mut, g = gradeOf(c, m), known = lab.knownMut(m), col = MUT_COLOR[m], mastery = lab.mutMastery(m);
    const card = el('div', { class: 'mcard', style: `--mc:${col}` });
    if (!known) {
      card.append(
        el('h4', { text: tl('mut.unknown_tag', { name: tb(`mut.${m}.name`) }) }),
        el('p', { text: tl('mut.unknown_hint') }),
        el('div', { class: 'two' },
          this._do(lab.studyMutation(m), tl('mut.study_do'), { color: col, sound: 'ui_quest_complete' }),
          this._do(lab.discover(c), tl('mut.discover'), { cls: 'quiet', color: '#ffffff', sound: 'ui_quest_complete', then: (r) => { this.mut = r; } }),
        ),
      );
    } else {
      card.append(el('h4', { text: g ? `${tb(`mut.${m}.name`)} ${GRADES[g]}` : tb(`mut.${m}.name`) }), el('p', { text: mutText(c, m) }));
      if (g) card.append(el('div', { class: 'two' },
        this._do(lab.raise(c, m), g < 5 ? tl('mut.raise', { n: GRADES[g + 1] }) : tl('mut.top'), { color: col }),
        this._do(lab.lower(c, m), tl(g > 1 ? 'mut.lower' : 'mut.remove', { n: GRADES[g - 1] }), { cls: 'quiet', sound: 'ui_toggle' })));
      else card.append(this._do(lab.induce(c, m), tl('mut.induce'), { color: col }));

      card.append(el('div', { class: 'lb-mut-mastery' },
        el('div', { class: 'lb-mc-head' },
          el('div', {},
            el('b', { text: tl('mut.mastery_title', { cur: mastery ? GRADES[mastery] : '0' }) }),
            el('p', { class: 'soft', text: tl('mut.mastery_desc', { name: tb(`mut.${m}.name`), curPct: mastery * 8, nextPct: Math.min(5, mastery + 1) * 8 }) }),
          ),
          this._pips(mastery, 5),
        ),
        mastery < 5 ? this._do(lab.improveMutationMastery(m), tl('mut.improve_do', { next: GRADES[mastery + 1] }), { color: col, sound: 'ui_quest_complete' }) : el('span', { class: 'lb-max-tag', text: tl('mut.mastery_max') }),
      ));
    }
    P.append(card);
  }

  // ------------------------------------------------------------------ 4) Gezielte Zucht & Mutations-Vererbung
  _breed(c, P) {
    const list = this.list, mate = A().creature(this.mate);
    if (this.born) {
      const n = this.born.newborn;
      P.append(el('div', { class: `born r-${n.rarity}` }, el('h3', { text: tl('breed.born') }), face(n), el('h4', { text: n.name }), el('p', { text: `${rankName(n)} · ${tb(`rarity.${n.rarity}`)} · ${tl('breed.gen', { n: n.genetics.generation })}` }), el('div', { class: 'bw-marks' }, mutChips(n, true)),
        this.born.newMutation ? el('p', { class: 'new', text: tl('breed.fresh_hit', { name: tb(`mut.${this.born.newMutation}.name`) }) }) : null,
        el('div', { class: 'two' }, btn(tl('breed.again'), () => { const [a, b] = this.pair; this.sel = a; this.mate = b; this.born = null; this.render(); }, 'quiet'), btn(tl('breed.look'), () => { this.born = null; G.ui.bestiary.show(n.id); }))));
      return;
    }
    P.append(el('h3', { text: tl('breed.title') }), el('p', { class: 'soft', text: tl('breed.text_focus') || tl('breed.text') }));
    const lock = G.unlocks?.lock?.('breed');
    if (lock) P.append(el('p', { class: 'warn', text: lock }));
    const others = list.filter((x) => x.id !== c.id), pickMate = () => openPicker(this, { mateFor: c, value: this.mate, onPick: (id) => { this.mate = id; this.focusMut = null; this.render(); } });
    const slot = (x, label, tip, go) => el('button', { type: 'button', class: `par ${x ? `r-${x.rarity}` : 'nil'}`, title: tip, onclick: go }, x ? face(x) : el('span', { class: 'plus', text: '+' }), el('b', { text: x ? x.name : label }), x ? el('small', { text: `${speciesName(x.speciesId)} · ${rankName(x)}` }) : null, x ? el('span', { class: 'ms' }, mutChips(x)) : null, x ? el('span', { class: 'chg', text: tip }) : null);
    if (!others.length) { P.append(el('p', { class: 'soft', text: tl('breed.alone') })); return; }
    P.append(el('div', { class: 'pair' }, slot(c, '', tl('pick.open'), () => this._choose()),
      el('button', { type: 'button', class: 'ic', title: mate ? tl('breed.swap') : '', disabled: !mate, html: ICON.heart, onclick: () => { [this.sel, this.mate] = [mate.id, c.id]; G.audio?.play?.('ui_click'); this.render(); } }),
      slot(mate, tl('breed.pick'), tl(mate ? 'breed.other' : 'breed.pick'), pickMate)));
    if (!mate) { P.append(el('button', { type: 'button', class: 'bt do big', text: tl('breed.pick'), onclick: pickMate })); return; }

    const parentMuts = [...new Set([...(c.genetics?.mutations || []), ...(mate.genetics?.mutations || [])])];
    if (this.focusMut && !parentMuts.includes(this.focusMut)) this.focusMut = null;
    if (parentMuts.length) {
      P.append(el('h3', { text: tl('breed.focus_title') }));
      const pills = el('div', { class: 'lb-focus-pills' },
        el('button', { type: 'button', class: !this.focusMut ? 'on' : '', text: tl('breed.focus_random'), onclick: () => { this.focusMut = null; this.boostGrade = false; G.audio?.play?.('ui_click'); this.render(); } }),
        ...parentMuts.map((m) => {
          const maxG = Math.max(gradeOf(c, m), gradeOf(mate, m));
          return el('button', {
            type: 'button',
            class: this.focusMut === m ? 'on' : '',
            style: `--mc:${MUT_COLOR[m]}`,
            text: `${tb(`mut.${m}.name`)} ${GRADES[maxG]} (100 %)`,
            onclick: () => { this.focusMut = m; G.audio?.play?.('ui_click'); this.render(); },
          });
        }),
      );
      P.append(pills);
      if (this.focusMut) {
        const curMaxG = Math.max(gradeOf(c, this.focusMut), gradeOf(mate, this.focusMut));
        P.append(el('label', { class: `cat${curMaxG >= 5 ? ' off' : ''}` },
          el('input', { type: 'checkbox', checked: this.boostGrade && curMaxG < 5, disabled: curMaxG >= 5, onchange: (e) => { this.boostGrade = e.target.checked; this.render(); } }),
          el('span', {},
            el('b', { text: curMaxG >= 5 ? tl('breed.boost_max') : tl('breed.boost_do', { cur: GRADES[curMaxG], next: GRADES[curMaxG + 1] }) }),
            el('small', { text: tl('breed.boost_hint') }),
          ),
        ));
      }
    }

    const opts = { focusMut: this.focusMut, boostGrade: this.boostGrade };
    const f = lab.forecast(c, mate, this.cat, opts), pct = (v) => Math.round(v * 100), pos = (v) => ((v - 0.75) / 0.9) * 100;
    const row = (k, n) => el('li', {}, el('span', { text: k }), el('b', { text: n }));
    P.append(el('h3', { text: tl('breed.forecast') }), el('div', { class: 'genes' }, Object.entries(f.genes).map(([k, [lo, hi]]) => el('div', {}, el('span', { text: tl(`breed.gene_${k}`) }), el('span', { class: 'span' }, el('i', { style: `left:${pos(lo)}%;width:${pos(hi) - pos(lo)}%` })), el('b', { text: `${pct(lo)}–${pct(hi)} %` })))));
    const ul = el('ul', { class: 'odds' }, row(tl('breed.species'), f.species.map(speciesName).join(tl('or'))));
    for (const [m, n] of Object.entries(f.muts)) {
      const tag = m === f.focusMut ? (f.boostGrade ? tl('breed.tag_boost') : tl('breed.tag_focus')) : `${n} %`;
      ul.append(row(tb(`mut.${m}.name`), tag));
    }
    ul.append(row(tl('breed.fresh'), `${f.fresh} %`), row(tl('breed.rank'), f.rankUp ? tl('breed.rank_up', { a: GRADES[f.rank], b: GRADES[f.rank + 1], n: f.rankUp }) : GRADES[f.rank]));
    const tr = STATS.filter((s) => f.train[s]).map((s) => `${tb(`stat.${s}`)} ${f.train[s]}`);
    if (tr.length) ul.append(row(tl('breed.train'), tr.join(', ')));
    P.append(ul);

    const no = G.unlocks?.lock?.('catalyst');
    P.append(el('label', { class: `cat${no ? ' off' : ''}`, title: no || '' }, el('input', { type: 'checkbox', checked: this.cat && !no, disabled: !!no, onchange: (e) => { this.cat = e.target.checked; this.render(); } }), el('span', {}, el('b', { text: tl('breed.catalyst') }), el('small', { text: no || tl('breed.catalyst_text') }))));
    const b = el('button', { type: 'button', class: `bt do big${f.reason ? ' off' : ''}`, attrs: { 'aria-disabled': !!f.reason }, onclick: () => {
      if (f.reason) { G.audio?.play?.('ui_error'); G.ui.toast(f.reason, 2.5); return; }
      const r = A().breedStabled(c.id, mate.id, this.cat, opts);
      if (!r) return;
      this.pair = [c.id, mate.id]; this.born = r; this.sel = r.newborn.id;
      G.audio?.play?.('ui_quest_complete'); this.render(); this.stage.pulse('#ffffff');
    } }, el('span', { text: tl('breed.do') }), costRow(f.cost), f.reason ? el('small', { text: f.reason }) : null);
    P.append(b);
  }

  // ------------------------------------------------------------------ 5) Begleiter (3D-Kampfgefährte & Begleittier)
  _companion(_c, P) {
    const heroCls = G.player?.cls || G.character?.cls || 'ironclad';
    const compCls = COMP_PAIR[heroCls] || 'ironclad';
    const activePet = A()?.creature?.(A()?.getDesignatedPetId?.()) || null;
    if (this.compView === 'pet' && !activePet) this.compView = 'ally';

    // 3D-Bühne in der Mitte: zeigt den echten Kampfgefährten ODER das aktive Begleittier!
    if (this.compView === 'pet' && activePet) {
      this.stage.setCreature(activePet);
    } else {
      this.stage.setCompanion(compCls);
    }

    const allyName = tl(`companion.ally_names.${compCls}`) || G.companion?.actor?.name || 'Brann';
    const allyRole = tl(`companion.ally_roles.${compCls}`) || compCls;
    const isSummoned = !!(G.companion?.actor || G.companion?.enabled);
    const heroLv = G.player?.level || G.character?.level || 1;
    const cb = lab.companionBonus();
    const estHp = Math.max(60, Math.round((G.player?.maxHp || 160) * 0.85 * (1 + cb.lifePct / 100)));
    const estArm = Math.round((G.player?.armor || G.player?.stats?.armor || 24) * 0.85 * (1 + cb.armorPct / 100));

    // Kopfzeile in der Bühnenmitte
    const titleText = this.compView === 'pet' && activePet ? activePet.name : allyName;
    const subText = this.compView === 'pet' && activePet
      ? `${speciesName(activePet.speciesId)} · ${rankName(activePet)} · ${tb(`rarity.${activePet.rarity}`)}`
      : `${allyRole} · ${G.t?.('common.level') || 'Stufe'} ${heroLv} · ${isSummoned ? tl('companion.state_active') : tl('companion.state_standby')}`;

    const switcher = activePet
      ? choice(this.compView, [
          ['ally', tl('companion.view_ally')],
          ['pet', tl('companion.view_pet')],
        ], (v) => { this.compView = v; this.render(); })
      : null;

    this.headEl.append(
      el('div', { class: 'lb-name' }, el('h3', { text: titleText })),
      el('p', { class: 'soft', text: subText }),
      switcher,
      el('div', { class: 'lb-drag-hint', text: tl('common.drag_hint') }),
    );

    // Unterer Live-Vergleichsstreifen
    const metricsFor = (bonus) => [
      { icon: 'weapons', cls: 'k-power',  label: tl('companion.m_dmg'),   text: `+${bonus.dmgPct} %`,    frac: Math.max(0.08, bonus.dmgPct / 35) },
      { icon: 'life',    cls: 'k-life',   label: tl('companion.m_life'),  text: `${fmt(Math.max(60, Math.round((G.player?.maxHp || 160) * 0.85 * (1 + bonus.lifePct / 100))))}`, frac: Math.max(0.14, (20 + bonus.lifePct) / 60) },
      { icon: 'armor',   cls: 'k-armor',  label: tl('companion.m_armor'), text: `+${bonus.armorPct} %`,  frac: Math.max(0.08, bonus.armorPct / 20) },
      { icon: 'cadence', cls: 'k-energy', label: tl('companion.m_cdr'),   text: `−${bonus.cdrPct} %`,    frac: Math.max(0.08, bonus.cdrPct / 25) },
      { icon: 'forage',  cls: 'k-speed',  label: tl('companion.m_loot'),  text: `+${bonus.lootRange} m`, frac: Math.max(0.08, bonus.lootRange / 15) },
    ];
    const baseMetrics = metricsFor(cb);
    this._renderMetricStrip(baseMetrics, null);

    // Rechte Werkbank: Gefährten-Dossier (.mcard) + 5 native .tr Forschungszweige
    const accentCol = compCls === 'hexweaver' ? '#62c4f4' : compCls === 'gravecaller' ? '#b484ff' : '#ffb862';
    const skills = COMP_SKILLS[compCls] || [];
    const dossier = el('div', { class: 'mcard', style: `--mc:${accentCol}` },
      el('div', { class: 'lb-mc-head' },
        el('span', { class: 'lb-mc-ic', html: ICON.companion }),
        el('div', {},
          el('h4', { text: allyName }),
          el('p', { class: 'soft', text: tl('companion.dossier_sub', { role: allyRole, hp: fmt(estHp), armor: fmt(estArm) }) }),
        ),
      ),
      el('div', { class: 'lb-skills-row' },
        ...skills.map((sid) => el('span', { class: 'lb-skill-chip' }, el('b', { text: '✦' }), tl(`companion.skills.${sid}`))),
      ),
      G.companion?.toggle ? btn(
        isSummoned ? tl('companion.dismiss_btn') : tl('companion.summon_btn'),
        () => {
          G.companion.toggle();
          this.stage.playCompanionFlourish();
          this.stage.pulse(accentCol);
          this.render();
        },
        isSummoned ? 'quiet' : 'glow',
      ) : null,
    );

    P.append(
      el('h3', { text: tl('companion.title') }),
      el('p', { class: 'soft', text: tl('companion.text') }),
      dossier,
      el('h3', { text: tl('companion.tracks_title') }),
    );

    const previewWith = (nodeId) => {
      const next = { ...cb };
      if (nodeId === 'might') next.dmgPct += 7;
      if (nodeId === 'vitality') next.lifePct += 8;
      if (nodeId === 'armor') next.armorPct += 4;
      if (nodeId === 'cadence') next.cdrPct += 5;
      if (nodeId === 'forage') next.lootRange += 3;
      const nm = metricsFor(next);
      if (nodeId === 'might') nm[0].delta = '+7 %';
      if (nodeId === 'vitality') nm[1].delta = '+8 %';
      if (nodeId === 'armor') nm[2].delta = '+4 %';
      if (nodeId === 'cadence') nm[3].delta = '−5 %';
      if (nodeId === 'forage') nm[4].delta = '+3 m';
      return nm;
    };

    for (const node of COMPANION_NODES) {
      const rk = lab.compRank(node.id);
      const offer = lab.researchCompanion(node.id);
      const meta = COMP_NODE_META[node.id] || { icon: 'companion', cls: 'k-teal' };
      P.append(this._researchRow({
        icon: meta.icon,
        cls: meta.cls,
        name: tl(`companion.nodes.${node.id}.name`) || node.name,
        desc: tl(`companion.nodes.${node.id}.desc`) || node.perRank,
        rank: rk,
        max: node.max,
        offer,
        color: accentCol,
        onHover: (on) => this._renderMetricStrip(baseMetrics, on && rk < node.max ? previewWith(node.id) : null),
        then: () => this.stage.playCompanionFlourish(),
      }));
    }
  }

  // ------------------------------------------------------------------ 6) Gebäude & Siedlung (Dropdown + 3D-Bauwerk)
  _buildingCatalog() {
    const builtLevels = G.settlement?.levels || {};
    const masterItems = BUILDING_DEFS.map((def) => {
      const lv = builtLevels[def.id] || 0;
      const locName = tl(`buildings.defs.${def.id}.name`) || def.name;
      const locCat = tl(`buildings.defs.${def.id}.cat`) || def.category;
      const locDesc = tl(`buildings.defs.${def.id}.desc`) || def.desc;
      return {
        id: `set:${def.id}`,
        kind: 'settlement',
        rawId: def.id,
        def,
        level: lv,
        title: locName,
        sub: locCat,
        desc: locDesc,
        icon: def.id === 'arcane_forge' ? 'forge' : def.id === 'watch_bastion' ? 'fortress' : def.id === 'druid_sanctuary' ? 'harmony' : def.id === 'royal_stables' ? 'mount' : def.id === 'ember_monument' ? 'vaelith' : 'buildings',
        tag: lv > 0 ? tl('buildings.tier_short', { n: lv }) : tl('buildings.unbuilt_short'),
        tagCls: lv > 0 ? 'live' : '',
        color: def.id === 'druid_sanctuary' ? '#64f0b0' : def.id === 'arcane_forge' ? '#ff9442' : def.id === 'ember_monument' ? '#ffd46a' : '#63ecd2',
      };
    });

    const bpById = new Map(BUILDING_BLUEPRINTS.map((bp) => [bp.id, bp]));
    const bpItems = [];
    const seen = new Set();
    for (const dept of DEPARTMENTS) {
      if (dept.id === 'decor' || dept.id === 'workshop') continue;
      for (const [, ids] of dept.groups) {
        for (const id of ids) {
          if (seen.has(id)) continue;
          const bp = bpById.get(id);
          if (!bp) continue;
          seen.add(id);
          const placed = (G.freeBuild?.placed || G.character?.freeBuild || []).filter((p) => p.blueprintId === id).length;
          bpItems.push({
            id: `bp:${bp.id}`,
            kind: 'blueprint',
            rawId: bp.id,
            blueprint: bp,
            placed,
            title: bp.name || bp.id,
            sub: tl(`buildings.depts.${dept.id}`) || dept.title,
            desc: bp.desc || bp.subtitle || '',
            icon: dept.id === 'defense' ? 'fortress' : dept.id === 'husbandry' ? 'mount' : dept.id === 'sanctuary' ? 'vaelith' : 'buildings',
            tag: placed > 0 ? tl('buildings.placed_tag', { n: placed }) : tl('buildings.blueprint_tag'),
            tagCls: placed > 0 ? 'live' : '',
            color: '#63ecd2',
          });
        }
      }
    }

    return [
      { label: tl('buildings.grp_hallstein'), items: masterItems },
      { label: tl('buildings.grp_blueprints'), items: bpItems },
    ];
  }

  _buildings(_c, P) {
    const groups = this._buildingCatalog();
    const all = groups.flatMap((g) => g.items);
    if (!this.selBuilding || !all.some((x) => x.id === this.selBuilding)) {
      const builtFirst = all.find((x) => x.kind === 'settlement' && x.level > 0);
      this.selBuilding = builtFirst?.id || all[0]?.id;
    }
    const sel = all.find((x) => x.id === this.selBuilding) || all[0];

    // 3D-Gebäude direkt auf das Messingpodest in der Mitte laden!
    if (sel) {
      this.stage.setBuilding({ kind: sel.kind, id: sel.rawId, blueprint: sel.blueprint || null });
    }

    // Dropdown-Auswahl in der Bühnenmitte
    this.headEl.append(
      this._stageDropdown({
        groups,
        selectedId: sel?.id,
        onSelect: (id) => { this.selBuilding = id; this.render(); },
      }),
      el('div', { class: 'lb-drag-hint', text: tl('common.drag_hint') }),
    );

    // Live-Metrikstreifen für Siedlung & Gebäudeforschung
    const bb = lab.buildingBonus();
    const mastRk = lab.buildRank('mastery');
    const metricsFor = (b, mRk) => [
      { icon: 'harvest',  cls: 'k-green', label: tl('buildings.m_prod'),    text: `+${b.prodPct} %`,       frac: Math.max(0.08, b.prodPct / 40) },
      { icon: 'gold',     cls: 'k-gold',  label: tl('buildings.m_gold'),    text: `+${b.goldPct} %`,       frac: Math.max(0.08, b.goldPct / 50) },
      { icon: 'fortress', cls: 'k-armor', label: tl('buildings.m_safety'),  text: `+${b.safetyBonus}`,     frac: Math.max(0.08, b.safetyBonus / 30) },
      { icon: 'harmony',  cls: 'k-life',  label: tl('buildings.m_morale'),  text: `+${b.moraleBonus}`,     frac: Math.max(0.08, b.moraleBonus / 20) },
      { icon: 'mastery',  cls: 'k-teal',  label: tl('buildings.m_mastery'), text: `+${mRk * 5} % XP`,      frac: Math.max(0.08, mRk / 5) },
    ];
    const baseMetrics = metricsFor(bb, mastRk);
    this._renderMetricStrip(baseMetrics, null);

    // Rechte Werkbank: Dossier zum ausgewählten Gebäude + globale Gebäudeforschung
    if (sel) {
      const card = el('div', { class: 'mcard', style: `--mc:${sel.color}` },
        el('div', { class: 'lb-mc-head' },
          el('span', { class: 'lb-mc-ic', html: ICON[sel.icon] || ICON.buildings }),
          el('div', {},
            el('h4', { text: sel.title }),
            el('p', { class: 'soft', text: `${sel.sub} · ${sel.tag}` }),
          ),
        ),
        sel.desc ? el('p', { text: sel.desc }) : null,
      );

      if (sel.kind === 'settlement' && sel.def) {
        const curTier = sel.level > 0 ? sel.def.tiers[sel.level - 1] : null;
        const prod = curTier?.prod || sel.def.tiers[0]?.prod || {};
        const prodMult = 1 + bb.prodPct / 100;
        const goldMult = 1 + bb.goldPct / 100;
        const rows = [];
        for (const [rk, rv] of Object.entries(prod)) {
          const eff = Math.round(rv * (rk === 'gold' ? goldMult : prodMult));
          const resName = tl(`res.${rk}`) || rk;
          rows.push(el('li', {},
            el('span', { text: `${resName} (${tl('buildings.per_cycle')})` }),
            el('b', { text: eff > rv ? `+${eff} (${tl('buildings.base_n', { n: rv })})` : `+${rv}` }),
          ));
        }
        if (rows.length) card.append(el('ul', { class: 'odds' }, ...rows));

        // Ausbaustufen I–III im gleichen .steps-Stil wie Artenwissen!
        card.append(el('ol', { class: 'steps' }, sel.def.tiers.map((tier) => {
          const tName = tl(`buildings.defs.${sel.rawId}.t${tier.level}`) || tier.name.trim();
          const tBonus = tl(`buildings.defs.${sel.rawId}.b${tier.level}`) || tier.bonusText;
          const cls = tier.level <= sel.level ? 'done' : tier.level === sel.level + 1 ? 'next' : '';
          return el('li', { class: cls },
            el('i', { text: GRADES[tier.level] }),
            el('div', {}, el('b', { text: tName }), el('p', { text: tBonus })),
          );
        })));
      } else if (sel.kind === 'blueprint' && sel.blueprint) {
        const bp = sel.blueprint;
        const effs = effectsOf(bp);
        const ul = el('ul', { class: 'odds' });
        if (bp.size) ul.append(el('li', {}, el('span', { text: tl('buildings.footprint') }), el('b', { text: `${bp.size.w || bp.width || 4} × ${bp.size.d || bp.depth || 4} m` })));
        if (bp.cost) {
          const costStr = Object.entries(bp.cost).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${tl(`res.${k}`) || k}`).join(' · ');
          if (costStr) ul.append(el('li', {}, el('span', { text: tl('buildings.build_cost') }), el('b', { text: costStr })));
        }
        if (ul.children.length) card.append(ul);
        if (effs.length) {
          card.append(el('ul', { class: 'lb-affix-list' }, ...effs.slice(0, 5).map((e) => el('li', { text: e.text }))));
        }
      }

      P.append(el('h3', { text: tl('buildings.selected_title') }), card);
    }

    P.append(
      el('h3', { text: tl('buildings.title') }),
      el('p', { class: 'soft', text: tl('buildings.text') }),
    );

    const previewWith = (nodeId) => {
      const nb = { ...bb };
      let nmRk = mastRk;
      if (nodeId === 'harvest') nb.prodPct += 8;
      if (nodeId === 'trade') nb.goldPct += 10;
      if (nodeId === 'fortress') nb.safetyBonus += 6;
      if (nodeId === 'harmony') nb.moraleBonus += 4;
      if (nodeId === 'mastery') nmRk += 1;
      const nm = metricsFor(nb, nmRk);
      if (nodeId === 'harvest') nm[0].delta = '+8 %';
      if (nodeId === 'trade') nm[1].delta = '+10 %';
      if (nodeId === 'fortress') nm[2].delta = '+6';
      if (nodeId === 'harmony') nm[3].delta = '+4';
      if (nodeId === 'mastery') nm[4].delta = '+5 %';
      return nm;
    };

    for (const node of BUILDING_NODES) {
      const rk = lab.buildRank(node.id);
      const offer = lab.researchBuilding(node.id);
      const meta = BUILD_NODE_META[node.id] || { icon: 'buildings', cls: 'k-teal' };
      P.append(this._researchRow({
        icon: meta.icon,
        cls: meta.cls,
        name: tl(`buildings.nodes.${node.id}.name`) || node.name,
        desc: tl(`buildings.nodes.${node.id}.desc`) || node.perRank,
        rank: rk,
        max: node.max,
        offer,
        color: sel?.color || '#63ecd2',
        onHover: (on) => this._renderMetricStrip(baseMetrics, on && rk < node.max ? previewWith(node.id) : null),
      }));
    }
  }

  // ------------------------------------------------------------------ 7) Waffen & Rüstungen (Dropdown + 3D-Objekt + Schmiede)
  _gearCatalog() {
    const eq = G.character?.equipment || {};
    const eqItems = [];
    for (const slot of EQUIP_SLOTS) {
      const it = eq[slot];
      if (!it) continue;
      const slotName = tl(`forge.slots.${slot}`) || EQUIP_SLOT_LABELS[slot] || slot;
      const tmp = it.temper || 0;
      eqItems.push({
        id: `eq:${slot}`,
        source: 'equipped',
        slot,
        item: it,
        itemForIcon: it,
        rarity: it.rarity || 'common',
        color: RARITY_COLOR[it.rarity || 'common'],
        title: `${it.name || slotName}${tmp ? ` +${tmp}` : ''}`,
        sub: `${slotName} · ${G.t?.(`item.rarity.${it.rarity || 'common'}`) || it.rarity} · ${G.t?.('common.level') || 'Stufe'} ${it.ilvl || 1}`,
        tag: tmp ? `+${tmp}` : tl('forge.equipped_tag'),
        tagCls: tmp ? 'hot' : 'live',
      });
    }

    const bagItems = [];
    const rawBag = G.inventory?.items || G.character?.inventory || [];
    for (const entry of rawBag) {
      const it = entry?.item || entry;
      if (!it || !it.slot) continue;
      const validSlot = it.slot === 'ring' || EQUIP_SLOTS.includes(it.slot);
      if (!validSlot) continue;
      const slotKey = it.slot === 'ring' ? 'ring1' : it.slot;
      const slotName = tl(`forge.slots.${slotKey}`) || EQUIP_SLOT_LABELS[slotKey] || it.slot;
      const tmp = it.temper || 0;
      bagItems.push({
        id: `bag:${it.uid || it.id}`,
        source: 'bag',
        slot: slotKey,
        item: it,
        itemForIcon: it,
        rarity: it.rarity || 'common',
        color: RARITY_COLOR[it.rarity || 'common'],
        title: `${it.name || slotName}${tmp ? ` +${tmp}` : ''}`,
        sub: `${slotName} · ${G.t?.(`item.rarity.${it.rarity || 'common'}`) || it.rarity} · ${G.t?.('common.level') || 'Stufe'} ${it.ilvl || 1}`,
        tag: tmp ? `+${tmp}` : tl('forge.bag_tag'),
        tagCls: tmp ? 'hot' : '',
      });
    }

    return [
      { label: tl('forge.grp_equipped'), items: eqItems },
      { label: tl('forge.grp_bag'), items: bagItems },
    ];
  }

  _forge(_c, P) {
    const groups = this._gearCatalog();
    const all = groups.flatMap((g) => g.items);
    if (!this.selGearKey || !all.some((x) => x.id === this.selGearKey)) {
      this.selGearKey = all[0]?.id || null;
    }
    const sel = all.find((x) => x.id === this.selGearKey) || null;
    const it = sel?.item || null;

    // 3D-Waffe oder Rüstung direkt auf dem Messingpodest rendern!
    if (it) {
      this.stage.setItem(it);
      this.headEl.append(
        this._stageDropdown({
          groups,
          selectedId: sel.id,
          onSelect: (id) => { this.selGearKey = id; this.render(); },
        }),
        el('div', { class: 'lb-drag-hint', text: tl('common.drag_hint') }),
      );
    } else {
      this.stage.setItem(null);
      this.headEl.append(el('div', { class: 'lb-stage-note' },
        el('h3', { text: tl('forge.title') }),
        el('p', { class: 'soft', text: tl('forge.empty') }),
      ));
    }

    // Live-Metrikstreifen für den gewählten Gegenstand & globale Schmiedekunst
    const wRk = lab.forgeRank('weapons');
    const aRk = lab.forgeRank('armor');
    const buildMetrics = (itemObj, tmpOverride, wRank, aRank) => {
      if (!itemObj) {
        return [
          { icon: 'weapons', cls: 'k-power', label: tl('forge.m_weapons'), text: `+${wRank * 4} %`, frac: Math.max(0.08, wRank / 5) },
          { icon: 'armor',   cls: 'k-armor', label: tl('forge.m_armor_m'), text: `+${aRank * 5} %`, frac: Math.max(0.08, aRank / 5) },
          { icon: 'temper',  cls: 'k-fire',  label: tl('forge.m_temper'),  text: '—', frac: 0.04 },
          { icon: 'energy',  cls: 'k-gold',  label: tl('forge.m_power'),   text: '—', frac: 0.04 },
          { icon: 'rarity',  cls: 'k-teal',  label: tl('forge.m_affixes'), text: '—', frac: 0.04 },
        ];
      }
      const sim = tmpOverride != null ? { ...itemObj, temper: tmpOverride } : itemObj;
      const tmp = Math.max(0, Math.min(TEMPER_MAX, sim.temper || 0));
      const w = weaponDamage(sim);
      const st = itemStats(sim);
      const pw = itemPower(sim);
      const isW = !!w;
      return [
        isW
          ? { icon: 'weapons', cls: 'k-power', label: tl('forge.m_dps'),   text: `${w.dps.toFixed(1)} DPS`, frac: Math.min(1, w.dps / 180) }
          : { icon: 'armor',   cls: 'k-armor', label: tl('forge.m_armor'), text: fmt(Math.round(st.armor || 0)), frac: Math.min(1, (st.armor || 10) / 140) },
        { icon: 'energy',  cls: 'k-gold',  label: tl('forge.m_power'),   text: fmt(pw), frac: Math.min(1, pw / 240) },
        { icon: 'temper',  cls: 'k-fire',  label: tl('forge.m_temper'),  text: `+${tmp} / +${TEMPER_MAX}`, frac: Math.max(0.05, tmp / TEMPER_MAX) },
        { icon: 'weapons', cls: 'k-power', label: tl('forge.m_weapons'), text: `+${wRank * 4} %`, frac: Math.max(0.08, wRank / 5) },
        { icon: 'armor',   cls: 'k-armor', label: tl('forge.m_armor_m'), text: `+${aRank * 5} %`, frac: Math.max(0.08, aRank / 5) },
      ];
    };
    const baseMetrics = buildMetrics(it, null, wRk, aRk);
    this._renderMetricStrip(baseMetrics, null);

    // Rechte Werkbank: Dossier & Härtung für das ausgewählte Stück
    P.append(el('h3', { text: tl('forge.title') }), el('p', { class: 'soft', text: tl('forge.text') }));

    if (!it) {
      P.append(el('p', { class: 'warn', text: tl('forge.empty') }));
    } else {
      const tmp = Math.max(0, Math.min(TEMPER_MAX, it.temper || 0));
      const w = weaponDamage(it);
      const st = itemStats(it);
      const slotName = tl(`forge.slots.${sel.slot}`) || EQUIP_SLOT_LABELS[sel.slot] || sel.slot;
      const offer = lab.temperItem(it, sel.slot);

      const iconWrap = el('span', { class: 'lb-mc-ic' });
      const img = el('img', { alt: '' });
      G.ui?.inventory?.icons?.apply?.(img, it);
      iconWrap.append(img);

      const odds = el('ul', { class: 'odds' });
      if (w) {
        odds.append(el('li', {}, el('span', { text: G.t?.('inventory.damage') || 'Schaden' }), el('b', { text: `${Math.round(w.min)}–${Math.round(w.max)} (${w.dps.toFixed(1)} DPS)` })));
      }
      if (st.armor) {
        odds.append(el('li', {}, el('span', { text: G.t?.('inventory.armor') || 'Rüstung' }), el('b', { text: fmt(Math.round(st.armor)) })));
      }
      odds.append(
        el('li', {}, el('span', { text: tl('forge.m_power') }), el('b', { text: fmt(itemPower(it)) })),
        el('li', {}, el('span', { text: tl('forge.temper_bonus') }), el('b', { text: `+${tmp * (w ? 6 : 5)} %` })),
      );

      const affixUl = el('ul', { class: 'lb-affix-list' });
      const skName = (id) => G.t?.(`skills.${id}.name`) || id;
      for (const imp of it.implicits || []) {
        const line = formatStat(imp.stat, imp.value, skName);
        if (line) affixUl.append(el('li', { class: 'imp', text: line }));
      }
      for (const af of it.affixes || []) {
        const line = affixLine(af);
        if (line) affixUl.append(el('li', { text: line }));
      }
      if (it.legendary) {
        affixUl.append(el('li', { class: 'leg', text: legendaryText(it.legendary.mod, it.legendary.text) }));
      }

      const previewTemper = (on) => {
        this.stage.previewItemTemper(on);
        if (!on || tmp >= TEMPER_MAX) { this._renderMetricStrip(baseMetrics, null); return; }
        const nm = buildMetrics(it, tmp + 1, wRk, aRk);
        const curPw = itemPower(it);
        const nxtPw = itemPower({ ...it, temper: tmp + 1 });
        nm[0].delta = `+${w ? 6 : 5} %`;
        if (nxtPw > curPw) nm[1].delta = `+${nxtPw - curPw}`;
        nm[2].delta = '+1';
        this._renderMetricStrip(baseMetrics, nm);
      };

      const card = el('div', { class: `mcard r-${it.rarity || 'common'}`, style: `--mc:${sel.color}` },
        el('div', { class: 'lb-mc-head' },
          iconWrap,
          el('div', {},
            el('h4', { class: 'rar', text: `${it.name || slotName}${tmp ? ` +${tmp}` : ''}` }),
            el('p', { class: 'soft', text: `${slotName} · ${G.t?.(`item.rarity.${it.rarity || 'common'}`) || it.rarity} · ${sel.source === 'equipped' ? tl('forge.equipped_tag') : tl('forge.bag_tag')}` }),
            this._pips(tmp, TEMPER_MAX, 'lb-pips-10'),
          ),
        ),
        odds,
        affixUl.children.length ? affixUl : null,
        tmp < TEMPER_MAX
          ? this._do(offer, tl(w ? 'forge.sharpen_do' : 'forge.temper_do', { n: tmp + 1 }), { sound: 'ui_confirm', color: '#ff9a4a', onHover: previewTemper })
          : el('span', { class: 'lb-max-tag', text: tl('forge.max_tag', { max: TEMPER_MAX }) }),
      );
      P.append(card);
    }

    P.append(el('h3', { text: tl('forge.global_title') }), el('p', { class: 'soft', text: tl('forge.global_text') }));
    for (const node of FORGE_NODES) {
      const rk = lab.forgeRank(node.id);
      const offer = lab.researchForge(node.id);
      const meta = FORGE_NODE_META[node.id] || { icon: 'forge', cls: 'k-power' };
      const onHover = (on) => {
        if (!on || rk >= node.max) { this._renderMetricStrip(baseMetrics, null); return; }
        const nm = buildMetrics(it, null, node.id === 'weapons' ? wRk + 1 : wRk, node.id === 'armor' ? aRk + 1 : aRk);
        if (node.id === 'weapons') nm[it ? 3 : 0].delta = '+4 %';
        else nm[it ? 4 : 1].delta = '+5 %';
        this._renderMetricStrip(baseMetrics, nm);
      };
      P.append(this._researchRow({
        icon: meta.icon,
        cls: meta.cls,
        name: tl(`forge.nodes.${node.id}.name`) || node.name,
        desc: tl(`forge.nodes.${node.id}.desc`) || node.perRank,
        rank: rk,
        max: node.max,
        offer,
        color: '#ffb060',
        onHover,
      }));
    }
  }

  // ------------------------------------------------------------------ 8) Zauber (3D-Katalysator + Dropdown + Arkanstudien)
  _spells(_c, P) {
    const cls = G.player?.cls || G.character?.cls || 'ironclad';
    const classSkills = SKILLS[cls] || [];
    if (!this.selSpellId || !classSkills.some((s) => s.id === this.selSpellId)) {
      this.selSpellId = classSkills[0]?.id || null;
    }
    const sk = classSkills.find((s) => s.id === this.selSpellId) || classSkills[0];
    const elemKey = sk?.element || 'physical';
    const elemCol = ELEM_COLOR[elemKey] || '#63ecd2';
    const rk = sk ? lab.spellRank(sk.id) : 0;
    const totalRank = sk ? (G.skills?.rank?.(sk.id) || (1 + rk)) : 1;

    // 3D-Elementar-Katalysator auf dem Podest!
    this.stage.setSpellFocus({ id: sk?.id || 'spell', element: elemKey, rank: rk });

    const groups = [{
      label: tl('spells.grp_class'),
      items: classSkills.map((s) => {
        const sRk = lab.spellRank(s.id);
        const sTot = G.skills?.rank?.(s.id) || (1 + sRk);
        const eKey = s.element || 'physical';
        return {
          id: s.id,
          title: G.t?.(`skills.${s.id}.name`) || s.name,
          sub: `${tl(`spells.elem.${eKey}`) || eKey} · ${G.t?.('common.level') || 'Stufe'} ${s.unlock || 1}`,
          icon: eKey,
          color: ELEM_COLOR[eKey] || '#63ecd2',
          tag: sRk ? `+${sRk} (${sTot})` : `${tl('spells.rank_short')} ${sTot}`,
          tagCls: sRk ? 'live' : '',
        };
      }),
    }];

    this.headEl.append(
      this._stageDropdown({
        groups,
        selectedId: sk?.id,
        onSelect: (id) => { this.selSpellId = id; this.render(); },
      }),
      el('div', { class: 'lb-drag-hint', text: tl('common.drag_hint') }),
    );

    const pRk = lab.spellGlobalRank('power');
    const cRk = lab.spellGlobalRank('cdr');
    const fRk = lab.spellGlobalRank('flow');
    const buildMetrics = (sRk, totRk, pR, cR, fR) => [
      { icon: elemKey,   cls: `k-${elemKey === 'physical' ? 'power' : elemKey}`, label: tl('spells.m_rank'),  text: `${totRk}`,           frac: Math.min(1, totRk / 10) },
      { icon: 'spells',  cls: 'k-teal',      label: tl('spells.m_lab'),   text: `+${sRk} / +5`,       frac: Math.max(0.06, sRk / 5) },
      { icon: 'fire',    cls: 'k-fire',      label: tl('spells.m_power'), text: `+${pR * 4} %`,       frac: Math.max(0.08, pR / 5) },
      { icon: 'cadence', cls: 'k-lightning', label: tl('spells.m_cdr'),   text: `−${cR * 3} %`,       frac: Math.max(0.08, cR / 5) },
      { icon: 'flow',    cls: 'k-speed',     label: tl('spells.m_flow'),  text: `+${fR * 10} / +${fR * 6}%`, frac: Math.max(0.08, fR / 5) },
    ];
    const baseMetrics = buildMetrics(rk, totalRank, pRk, cRk, fRk);
    this._renderMetricStrip(baseMetrics, null);

    P.append(el('h3', { text: tl('spells.title') }), el('p', { class: 'soft', text: tl('spells.text') }));

    if (sk) {
      const skName = G.t?.(`skills.${sk.id}.name`) || sk.name;
      const skDesc = G.t?.(`skills.${sk.id}.desc`) || sk.desc || '';
      const elemName = tl(`spells.elem.${elemKey}`) || elemKey;
      const offer = lab.researchSpell(sk.id);
      const onHover = (on) => {
        if (!on || rk >= 5) { this._renderMetricStrip(baseMetrics, null); return; }
        const nm = buildMetrics(rk + 1, totalRank + 1, pRk, cRk, fRk);
        nm[0].delta = '+1';
        nm[1].delta = '+1';
        this._renderMetricStrip(baseMetrics, nm);
      };
      P.append(el('div', { class: 'mcard', style: `--mc:${elemCol}` },
        el('div', { class: 'lb-mc-head' },
          el('span', { class: 'lb-mc-ic', html: ICON[elemKey] || ICON.spells }),
          el('div', {},
            el('h4', { text: tl('spells.rank_line', { name: skName, rank: totalRank }) }),
            el('p', { class: 'soft', text: tl('spells.sub_line', { rk, elem: elemName }) }),
            this._pips(rk, 5),
          ),
        ),
        skDesc ? el('p', { text: skDesc }) : null,
        rk < 5
          ? this._do(offer, tl('spells.do', { n: rk + 1 }), { sound: 'ui_quest_complete', color: elemCol, onHover })
          : el('span', { class: 'lb-max-tag', text: tl('spells.max_tag') }),
      ));
    }

    P.append(el('h3', { text: tl('spells.global_title') }));
    for (const node of SPELL_GLOBAL_NODES) {
      const nRk = lab.spellGlobalRank(node.id);
      const offer = lab.researchSpellGlobal(node.id);
      const meta = SPELL_NODE_META[node.id] || { icon: 'spells', cls: 'k-teal' };
      const onHover = (on) => {
        if (!on || nRk >= node.max) { this._renderMetricStrip(baseMetrics, null); return; }
        const nm = buildMetrics(rk, totalRank, node.id === 'power' ? pRk + 1 : pRk, node.id === 'cdr' ? cRk + 1 : cRk, node.id === 'flow' ? fRk + 1 : fRk);
        if (node.id === 'power') nm[2].delta = '+4 %';
        if (node.id === 'cdr') nm[3].delta = '−3 %';
        if (node.id === 'flow') nm[4].delta = '+10';
        this._renderMetricStrip(baseMetrics, nm);
      };
      P.append(this._researchRow({
        icon: meta.icon,
        cls: meta.cls,
        name: tl(`spells.nodes.${node.id}.name`) || node.name,
        desc: tl(`spells.nodes.${node.id}.desc`) || node.perRank,
        rank: nRk,
        max: node.max,
        offer,
        color: elemCol,
        onHover,
      }));
    }
  }

  // ------------------------------------------------------------------ 9) Vaelith-Magie (3D-Astrolabium & interaktives 5-Fäden-Pentagramm)
  _vaelith(_c, P) {
    if (!VAELITH_THREADS.some((t) => t.id === this.selVaelithId)) this.selVaelithId = VAELITH_THREADS[0].id;
    const ranks = {};
    const activeIds = [];
    for (const th of VAELITH_THREADS) {
      ranks[th.id] = lab.vaelithRank(th.id);
      if (lab.activeVaelithBuff(th.id)) activeIds.push(th.id);
    }
    const sel = VAELITH_THREADS.find((t) => t.id === this.selVaelithId) || VAELITH_THREADS[0];
    const selIdx = VAELITH_THREADS.indexOf(sel);
    const selRk = ranks[sel.id] || 0;
    const selActive = lab.activeVaelithBuff(sel.id);
    const selName = tl(`vaelith.threads.${sel.id}.name`) || sel.name;
    const selRite = tl(`vaelith.threads.${sel.id}.rite`) || sel.riteName;

    // 3D-Vaelith-Astrolabium der fünf Fäden auf dem Podest!
    this.stage.setVaelithLoom({ ranks, activeIds, selectedId: sel.id });

    const flip = (d, icon, title) => el('button', {
      type: 'button',
      class: 'flip',
      title,
      html: ICON[icon],
      onclick: () => {
        this.selVaelithId = VAELITH_THREADS[(selIdx + d + VAELITH_THREADS.length) % VAELITH_THREADS.length].id;
        G.audio?.play?.('ui_click');
        this.render();
      },
    });
    this.headEl.append(
      el('div', { class: 'lb-name' }, flip(-1, 'prev', tl('common.prev_item')), el('h3', { text: selName }), flip(1, 'next', tl('common.next_item'))),
      el('p', { class: 'soft', text: `${tl('vaelith.level_line', { name: selRite, cur: selRk ? GRADES[selRk] : '0' })}${selActive ? ` · ${tl('vaelith.rite_badge_on')}` : ''}` }),
      el('div', { class: 'lb-drag-hint', text: tl('common.drag_hint') }),
    );

    // 5-Spalten-Streifen: ein Balken pro Vaelith-Faden
    const buildMetrics = (rMap) => VAELITH_THREADS.map((th) => {
      const r = rMap[th.id] || 0;
      const isAct = activeIds.includes(th.id);
      const clsMap = { glut: 'k-fire', schleier: 'k-frost', resonanz: 'k-lightning', tiefe: 'k-green', geflecht: 'k-gold' };
      return {
        icon: VAELITH_ICON[th.id] || 'vaelith',
        cls: clsMap[th.id] || 'k-teal',
        label: tl(`vaelith.threads.${th.id}.name`) || th.name,
        text: isAct ? `${GRADES[r]} · ✦` : `${r ? GRADES[r] : '0'} / V`,
        frac: Math.max(0.06, r / 5),
      };
    });
    const baseMetrics = buildMetrics(ranks);
    this._renderMetricStrip(baseMetrics, null);

    // Rechte Werkbank: Interaktives 5-Fäden-Pentagramm (identischer Stil wie `mutate`!) + Werkkarte
    P.append(el('h3', { text: tl('vaelith.title') }), el('p', { class: 'soft', text: tl('vaelith.text') }));

    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 300 310'); svg.setAttribute('class', 'penta');
    const add = (tag, at) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); svg.append(n); return n; };
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const a = VPENTA[i], b = VPENTA[j];
      const both = (ranks[a.th.id] > 0 && ranks[b.th.id] > 0);
      const hot = a.th.id === sel.id || b.th.id === sel.id;
      add('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `edge${both ? ' known' : ''}${hot && both ? ' now' : ''}` });
    }
    for (const { th, x, y } of VPENTA) {
      const r = ranks[th.id] || 0;
      const isAct = activeIds.includes(th.id);
      const label = tl(`vaelith.threads.${th.id}.short`) || tl(`vaelith.threads.${th.id}.name`) || th.name;
      const n = add('g', {
        class: `node${this.selVaelithId === th.id ? ' on' : ''}${r > 0 ? ' has' : ' dark'}`,
        style: `--mc:${th.color}`,
        transform: `translate(${x} ${y})`,
        tabindex: 0,
        role: 'button',
        'aria-label': label,
      });
      n.innerHTML = `<circle r="27" class="b"/><circle r="22" class="c"/>${r ? `<circle r="30" class="g" pathLength="5" stroke-dasharray="${r} 5" transform="rotate(-90)"/>` : ''}${isAct ? '<circle r="34" fill="none" stroke="#fff3c4" stroke-width="1.5" stroke-dasharray="4 3"/>' : ''}<text y="5">${r ? GRADES[r] : '+'}</text><text class="l" y="${y < 60 ? -36 : 47}">${label}</text>`;
      const pick = () => { this.selVaelithId = th.id; G.audio?.play?.('ui_click'); this.render(); };
      n.addEventListener('click', pick);
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter') pick(); });
    }
    P.append(svg);

    const thPassive = tl(`vaelith.threads.${sel.id}.passive`) || sel.passiveDesc;
    const thRiteDesc = tl(`vaelith.threads.${sel.id}.rite_desc`) || sel.riteDesc;
    const resOffer = lab.researchVaelith(sel.id);
    const riteOffer = lab.invokeVaelithRite(sel.id);
    const onHoverRes = (on) => {
      if (!on || selRk >= sel.max) { this._renderMetricStrip(baseMetrics, null); return; }
      const nxt = { ...ranks, [sel.id]: selRk + 1 };
      const nm = buildMetrics(nxt);
      nm[selIdx].delta = `+1`;
      this._renderMetricStrip(baseMetrics, nm);
    };

    const card = el('div', { class: 'mcard', style: `--mc:${sel.color}` },
      el('div', { class: 'lb-mc-head' },
        el('span', { class: 'lb-mc-ic', html: ICON[VAELITH_ICON[sel.id] || 'vaelith'] }),
        el('div', {},
          el('h4', { text: tl('vaelith.level_line', { name: selName, cur: selRk ? GRADES[selRk] : '0' }) }),
          this._pips(selRk, sel.max),
        ),
      ),
      el('p', { text: tl('vaelith.passive_line', { desc: thPassive }) }),
      el('p', { class: 'soft', text: tl('vaelith.rite_line', { rite: selRite, desc: thRiteDesc }) }),
      selActive ? el('div', { class: 'lb-active-rite', text: tl('vaelith.active_line', { time: fmtTimer(selActive.dur - (selActive.t || 0)) }) }) : null,
      el('div', { class: 'two' },
        selRk < sel.max
          ? this._do(resOffer, tl('vaelith.research_do', { next: GRADES[selRk + 1] }), { color: sel.color, sound: 'ui_quest_complete', onHover: onHoverRes })
          : el('span', { class: 'lb-max-tag', text: tl('vaelith.max_tag') }),
        this._do(riteOffer, selActive ? tl('vaelith.renew_do') : tl('vaelith.cast_do'), { cls: selRk >= 1 ? 'glow' : 'quiet', color: sel.color, sound: 'skill_teleport' }),
      ),
    );
    P.append(card);
  }
}
