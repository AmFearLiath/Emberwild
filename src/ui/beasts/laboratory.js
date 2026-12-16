// Forschungs- & Entwicklungszentrum (Taste U):
// Links gruppierte Forschungszweige:
//   Tier- & Genforschung: Wissen, Stärken & Rarität, Mutationen (Tier & Global), Gezielte Zucht
//   Reichs- & Arkanforschung: Begleiter, Gebäude, Waffen & Rüstung, Zauber, Vaelith-Magie (erforschen & aktiv wirken)
import { G } from '../../core/G.js';
import { SKILLS } from '../../data/classes.js';
import { weaponDamage, itemStats } from '../../items/itemStats.js';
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
import { BeastWindow, tb, tl, btn, face, fitText, statList, mutChips, mutText, costRow, speciesName, rankName, hearts, ICON, fmt } from './parts.js';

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
    this.stageY = 0.5;
  }

  get list() { return [...A().getStabledAnimals()].sort((a, b) => ORDER[roleOf(a)] - ORDER[roleOf(b)] || sheet(b).rating - sheet(a).rating); }
  get cur() { return A().creature(this.sel); }

  onOpen() {
    const c = A().creature(this.pick);
    this.pick = null; this.born = null;
    if (c) this.sel = c.id;
    else if (!this.cur) this.sel = A().getDesignatedMountId() || A().getDesignatedPetId() || this.list[0]?.id || null;
    for (const x of A().getStabledAnimals()) lab.note(x);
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
        this.nav.append(el('button', {
          type: 'button',
          dataset: { f: item.id },
          onclick: () => { this.field = item.id; this.born = null; G.audio?.play?.('ui_click'); this.render(); },
        }, el('span', { class: 'ic', html: ICON[item.id] || ICON.vaelith }), el('b', { text: item.title() }), el('small', { text: item.sub() })));
      }
    }
  }

  stageRect() { return this.mid.getBoundingClientRect(); }

  render() {
    if (!this.built) { if (!this.isOpen()) return; this.build(); this.built = true; }
    this.dirty = false;
    if (this.pick) this.onOpen();
    if (!this.cur) this.sel = this.list[0]?.id || null;
    const c = this.cur;
    const needsBeast = BEAST_FIELDS.has(this.field);
    for (const b of this.nav.querySelectorAll('button[data-f]')) b.classList.toggle('on', b.dataset.f === this.field);
    this._res();
    this._pickBtn();
    this.stage.setCreature(c);
    this.headEl.replaceChildren();
    this.root.classList.toggle('is-empty', needsBeast && !c);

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
      if (needsBeast) {
        this.headEl.append(el('div', { class: 'bw-empty' }, el('h3', { text: tl('empty') }), el('p', { text: tl('empty_text') })));
        this.desk.replaceChildren();
        return;
      } else {
        this.headEl.append(el('div', { class: 'bw-empty lb-global-emblem' },
          el('h3', { text: tl('global_emblem.title') || 'Forschungslabor von Hallstein' }),
          el('p', { text: tl('global_emblem.text') || 'Verbessere Begleiter, Siedlungsgebäude, Ausrüstung, Zauber und die uralte Magie des Vaelith-Geflechts — alle Fortschritte wirken sofort im Spiel.' }),
        ));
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
      pill('iron', 'iron', s.iron || 0, tl('res.iron') || 'Eisen'),
      pill('gold', 'gold', G.character?.gold || 0, tl('res.gold') || 'Gold'),
    );
  }

  _row(c) { return this.list.filter((x) => roleOf(x) === roleOf(c)); }
  _take(id) { this.sel = id; if (this.mate === id) this.mate = null; this.born = null; this.focusMut = null; G.audio?.play?.('ui_click'); this.render(); }
  _choose() { openPicker(this, { value: this.sel, onPick: (id) => this._take(id) }); }
  _pickBtn() {
    const c = this.cur;
    this.pickEl.classList.toggle('hidden', !c);
    if (c) this.pickEl.replaceChildren(face(c), el('span', {}, el('b', { text: tl('pick.open') }), el('small', { text: `${tb(`role.${roleOf(c)}`)} · ${this._row(c).indexOf(c) + 1} / ${this._row(c).length}` })), el('span', { class: 'ic', html: ICON.down }));
  }

  _do(offer, text, o = {}) {
    const b = el('button', { type: 'button', class: `bt do ${o.cls || ''}${offer.ok ? '' : ' off'}`, attrs: { 'aria-disabled': !offer.ok }, title: offer.why || '' },
      el('span', { text }),
      costRow(offer.cost),
      offer.why && !o.quiet ? el('small', { text: offer.why }) : null);
    if (offer.next) { b.addEventListener('pointerenter', () => this._show(offer.next)); b.addEventListener('pointerleave', () => this._show(null)); }
    b.addEventListener('click', () => {
      const r = offer.run();
      if (r === false) return;
      G.audio?.play?.(o.sound || 'ui_talent');
      if (this.cur) this.stage.pulse(o.color);
      o.then?.(r);
      this.render();
    });
    return b;
  }

  _pips(cur, max) {
    return el('span', { class: 'pips' }, Array.from({ length: max }, (_, i) => el('i', { class: i < cur ? 'on' : '' })));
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
    // Raritäts-Aufstieg
    const rarOffer = lab.upgradeRarity(c);
    const curLabel = tb(`rarity.${c.rarity}`);
    const nextLabel = rarOffer.nextRarity ? tb(`rarity.${rarOffer.nextRarity}`) : null;
    P.append(el('h3', { text: tl('rarity.title') || 'Rarität verbessern' }), el('p', { class: 'soft', text: tl('rarity.text') || '' }));
    const rarBox = el('div', { class: `lb-rcard lb-rar-box r-${rarOffer.nextRarity || c.rarity}` },
      el('div', { class: 'lb-rcard-head' },
        el('div', {},
          el('b', { text: nextLabel ? `${curLabel} → ${nextLabel}` : tl('rarity.max_label', { name: curLabel }) }),
          el('p', { class: 'soft', text: nextLabel ? tl('rarity.preview_hint') : tl('rarity.max_hint') }),
        ),
      ),
      nextLabel ? this._do(rarOffer, tl('rarity.do', { name: nextLabel }), { sound: 'ui_quest_complete', color: '#ffd88a' }) : null,
    );
    P.append(rarBox);

    // Werte-Schulung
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

    // Fellfarbe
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

    // Werkkarte der gewählten Mutation (Tier-Anwendung + gezieltes Erforschen & globale Meisterschaft)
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

      // Globale Mutations-Forschung & Verbesserung
      card.append(el('div', { class: 'lb-mut-mastery' },
        el('div', { class: 'lb-rcard-head' },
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

    // Gezielte Mutations-Vererbung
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

  // ------------------------------------------------------------------ 5) Begleiter erforschen & verbessern
  _companion(_c, P) {
    const cb = lab.companionBonus();
    P.append(
      el('h3', { text: tl('companion.title') }),
      el('p', { class: 'soft', text: tl('companion.text') }),
      el('div', { class: 'lb-summary-strip' },
        el('span', { text: tl('companion.sum_dmg', { n: cb.dmgPct }) }),
        el('span', { text: tl('companion.sum_life', { n: cb.lifePct }) }),
        el('span', { text: tl('companion.sum_armor', { n: cb.armorPct }) }),
        el('span', { text: tl('companion.sum_cdr', { n: cb.cdrPct }) }),
        el('span', { text: tl('companion.sum_loot', { n: cb.lootRange }) }),
      ),
    );
    for (const node of COMPANION_NODES) {
      const rk = lab.compRank(node.id);
      const offer = lab.researchCompanion(node.id);
      const nName = tl(`companion.nodes.${node.id}.name`) || node.name;
      const nDesc = tl(`companion.nodes.${node.id}.desc`) || node.perRank;
      P.append(el('div', { class: 'lb-rcard' },
        el('div', { class: 'lb-rcard-head' },
          el('span', { class: 'lb-emj', text: node.icon }),
          el('div', {},
            el('b', { text: `${nName} ${rk ? GRADES[rk] : '0'} / V` }),
            el('p', { class: 'soft', text: nDesc }),
            this._pips(rk, node.max),
          ),
        ),
        rk < node.max ? this._do(offer, tl('common.research_rank', { rank: GRADES[rk + 1] }), { sound: 'ui_quest_complete' }) : el('span', { class: 'lb-max-tag', text: tl('common.done_tag') }),
      ));
    }
  }

  // ------------------------------------------------------------------ 6) Gebäude & Siedlung erforschen
  _buildings(_c, P) {
    const bb = lab.buildingBonus();
    P.append(
      el('h3', { text: tl('buildings.title') }),
      el('p', { class: 'soft', text: tl('buildings.text') }),
      el('div', { class: 'lb-summary-strip' },
        el('span', { text: tl('buildings.sum_prod', { n: bb.prodPct }) }),
        el('span', { text: tl('buildings.sum_gold', { n: bb.goldPct }) }),
        el('span', { text: tl('buildings.sum_safety', { n: bb.safetyBonus }) }),
        el('span', { text: tl('buildings.sum_morale', { n: bb.moraleBonus }) }),
      ),
    );
    for (const node of BUILDING_NODES) {
      const rk = lab.buildRank(node.id);
      const offer = lab.researchBuilding(node.id);
      const nName = tl(`buildings.nodes.${node.id}.name`) || node.name;
      const nDesc = tl(`buildings.nodes.${node.id}.desc`) || node.perRank;
      P.append(el('div', { class: 'lb-rcard' },
        el('div', { class: 'lb-rcard-head' },
          el('span', { class: 'lb-emj', text: node.icon }),
          el('div', {},
            el('b', { text: `${nName} ${rk ? GRADES[rk] : '0'} / V` }),
            el('p', { class: 'soft', text: nDesc }),
            this._pips(rk, node.max),
          ),
        ),
        rk < node.max ? this._do(offer, tl('common.research_rank', { rank: GRADES[rk + 1] }), { sound: 'ui_quest_complete' }) : el('span', { class: 'lb-max-tag', text: tl('common.done_tag') }),
      ));
    }
  }

  // ------------------------------------------------------------------ 7) Waffen & Rüstungen verbessern
  _forge(_c, P) {
    const eq = G.character?.equipment || {};
    const slots = Object.keys(EQUIP_SLOT_LABELS);
    const equipped = slots.filter((sl) => !!eq[sl]);

    P.append(
      el('h3', { text: tl('forge.title') }),
      el('p', { class: 'soft', text: tl('forge.text') }),
    );

    if (!equipped.length) {
      P.append(el('p', { class: 'warn', text: tl('forge.empty') }));
    } else {
      for (const slot of equipped) {
        const it = eq[slot];
        const tmp = it.temper || 0;
        const w = weaponDamage(it);
        const st = itemStats(it);
        const slotName = tl(`forge.slots.${slot}`) || EQUIP_SLOT_LABELS[slot] || slot;
        const statText = w
          ? tl('forge.stat_dmg', { min: Math.round(w.min), max: Math.round(w.max), dps: w.dps.toFixed(1) })
          : st.armor
            ? tl('forge.stat_armor', { val: Math.round(st.armor) })
            : tl('forge.stat_item', { lvl: it.ilvl || 1, n: (it.affixes || []).length });
        const offer = lab.temperEquipped(slot);
        P.append(el('div', { class: `lb-rcard lb-gear-card r-${it.rarity || 'common'}` },
          el('div', { class: 'lb-rcard-head' },
            el('span', { class: 'lb-emj', text: w ? '⚔️' : '🛡️' }),
            el('div', {},
              el('b', { class: 'rar', text: `${it.name || slotName}${tmp ? ` +${tmp}` : ''}` }),
              el('p', { class: 'soft', text: `${slotName} · ${statText}` }),
              this._pips(tmp, TEMPER_MAX),
            ),
          ),
          tmp < TEMPER_MAX
            ? this._do(offer, tl(w ? 'forge.sharpen_do' : 'forge.temper_do', { n: tmp + 1 }), { sound: 'ui_confirm' })
            : el('span', { class: 'lb-max-tag', text: tl('forge.max_tag', { max: TEMPER_MAX }) }),
        ));
      }
    }

    P.append(el('h3', { text: tl('forge.global_title') }), el('p', { class: 'soft', text: tl('forge.global_text') }));
    for (const node of FORGE_NODES) {
      const rk = lab.forgeRank(node.id);
      const offer = lab.researchForge(node.id);
      const nName = tl(`forge.nodes.${node.id}.name`) || node.name;
      const nDesc = tl(`forge.nodes.${node.id}.desc`) || node.perRank;
      P.append(el('div', { class: 'lb-rcard' },
        el('div', { class: 'lb-rcard-head' },
          el('span', { class: 'lb-emj', text: node.icon }),
          el('div', {},
            el('b', { text: `${nName} ${rk ? GRADES[rk] : '0'} / V` }),
            el('p', { class: 'soft', text: nDesc }),
            this._pips(rk, node.max),
          ),
        ),
        rk < node.max ? this._do(offer, tl('common.research_rank', { rank: GRADES[rk + 1] }), { sound: 'ui_quest_complete' }) : el('span', { class: 'lb-max-tag', text: tl('common.done_tag') }),
      ));
    }
  }

  // ------------------------------------------------------------------ 8) Zauber erforschen & verbessern
  _spells(_c, P) {
    const cls = G.player?.cls || G.character?.cls || 'ironclad';
    const classSkills = SKILLS[cls] || [];

    P.append(
      el('h3', { text: tl('spells.title') }),
      el('p', { class: 'soft', text: tl('spells.text') }),
    );

    for (const sk of classSkills) {
      const rk = lab.spellRank(sk.id);
      const totalRank = G.skills?.rank?.(sk.id) || (1 + rk);
      const name = G.t?.(`skills.${sk.id}.name`) || sk.name;
      const elemKey = sk.element || 'physical';
      const elemName = tl(`spells.elem.${elemKey}`) || elemKey;
      const offer = lab.researchSpell(sk.id);
      P.append(el('div', { class: 'lb-rcard' },
        el('div', { class: 'lb-rcard-head' },
          el('span', { class: 'lb-emj', text: '✨' }),
          el('div', {},
            el('b', { text: tl('spells.rank_line', { name, rank: totalRank }) }),
            el('p', { class: 'soft', text: tl('spells.sub_line', { rk, elem: elemName }) }),
            this._pips(rk, 5),
          ),
        ),
        rk < 5 ? this._do(offer, tl('spells.do', { n: rk + 1 }), { sound: 'ui_quest_complete' }) : el('span', { class: 'lb-max-tag', text: tl('spells.max_tag') }),
      ));
    }

    P.append(el('h3', { text: tl('spells.global_title') }));
    for (const node of SPELL_GLOBAL_NODES) {
      const rk = lab.spellGlobalRank(node.id);
      const offer = lab.researchSpellGlobal(node.id);
      const nName = tl(`spells.nodes.${node.id}.name`) || node.name;
      const nDesc = tl(`spells.nodes.${node.id}.desc`) || node.perRank;
      P.append(el('div', { class: 'lb-rcard' },
        el('div', { class: 'lb-rcard-head' },
          el('span', { class: 'lb-emj', text: node.icon }),
          el('div', {},
            el('b', { text: `${nName} ${rk ? GRADES[rk] : '0'} / V` }),
            el('p', { class: 'soft', text: nDesc }),
            this._pips(rk, node.max),
          ),
        ),
        rk < node.max ? this._do(offer, tl('common.research_rank', { rank: GRADES[rk + 1] }), { sound: 'ui_quest_complete' }) : el('span', { class: 'lb-max-tag', text: tl('common.done_tag') }),
      ));
    }
  }

  // ------------------------------------------------------------------ 9) Vaelith-Magie erforschen & aktiv nutzen
  _vaelith(_c, P) {
    P.append(
      el('h3', { text: tl('vaelith.title') }),
      el('p', { class: 'soft', text: tl('vaelith.text') }),
    );

    for (const th of VAELITH_THREADS) {
      const rk = lab.vaelithRank(th.id);
      const active = lab.activeVaelithBuff(th.id);
      const resOffer = lab.researchVaelith(th.id);
      const riteOffer = lab.invokeVaelithRite(th.id);
      const thName = tl(`vaelith.threads.${th.id}.name`) || th.name;
      const thRite = tl(`vaelith.threads.${th.id}.rite`) || th.riteName;
      const thPassive = tl(`vaelith.threads.${th.id}.passive`) || th.passiveDesc;
      const thRiteDesc = tl(`vaelith.threads.${th.id}.rite_desc`) || th.riteDesc;

      const card = el('div', { class: `lb-rcard lb-vaelith-card${active ? ' active' : ''}`, style: `--mc:${th.color}` },
        el('div', { class: 'lb-rcard-head' },
          el('span', { class: 'lb-emj', text: th.icon }),
          el('div', {},
            el('b', { text: tl('vaelith.level_line', { name: thName, cur: rk ? GRADES[rk] : '0' }) }),
            el('p', { class: 'soft', text: tl('vaelith.passive_line', { desc: thPassive }) }),
            el('p', { class: 'soft lb-rite-desc', text: tl('vaelith.rite_line', { rite: thRite, desc: thRiteDesc }) }),
            this._pips(rk, th.max),
          ),
        ),
        active ? el('div', { class: 'lb-active-rite', text: tl('vaelith.active_line', { time: fmtTimer(active.dur - (active.t || 0)) }) }) : null,
        el('div', { class: 'two' },
          rk < th.max
            ? this._do(resOffer, tl('vaelith.research_do', { next: GRADES[rk + 1] }), { color: th.color, sound: 'ui_quest_complete' })
            : el('span', { class: 'lb-max-tag', text: tl('vaelith.max_tag') }),
          this._do(riteOffer, active ? tl('vaelith.renew_do') : tl('vaelith.cast_do'), { cls: rk >= 1 ? 'glow' : 'quiet', color: th.color, sound: 'skill_teleport' }),
        ),
      );
      P.append(card);
    }
  }
}
