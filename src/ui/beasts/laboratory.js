// Tierforschung (Taste U): ein eigenes Fenster neben dem Bestiarium. Links die vier Gebiete Wissen, Stärken, Mutation und
// Zucht, in der Mitte das Tier auf dem Podest mit seinen Werten, rechts die Werkbank. Ein anderes Tier wählt man über den Knopf im Kopf
// (Auswahlfenster, picker.js) oder blättert mit den Pfeilen neben dem Namen.
// Wer über eine Handlung fährt, sieht ihre Wirkung sofort am Tier und an den Werten; gerechnet wird mit sheet.js wie im Spiel.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { STATS, MUTS, MUT_COLOR, MIXES, GRADES, TRAIN_MAX, mixKey, mixOf, gradeOf, sheet, roleOf } from '../../entities/animals/sheet.js';
import { lab, COATS } from '../../entities/animals/lab.js';
import { openPicker } from './picker.js';
import { BeastWindow, tb, tl, btn, face, fitText, statList, mutChips, mutText, costRow, speciesName, rankName, hearts, ICON, fmt } from './parts.js';

const FIELDS = ['know', 'train', 'mutate', 'breed'];
const ORDER = { mount: 0, pet: 1, herd: 2 };
const A = () => G.animals;
/** Fünfeck der Mutationen: Ecken sind Mutationen, die Linien dazwischen ihre Mischformen. */
const PENTA = MUTS.map((m, i) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; return { m, x: 150 + Math.cos(a) * 108, y: 158 + Math.sin(a) * 108 }; });

export class Laboratory extends BeastWindow {
  constructor() { super('beastlab', 'lab', 'breeding'); this.field = 'mutate'; this.mut = null; this.mate = null; this.cat = false; this.stageY = 0.5; }

  get list() { return [...A().getStabledAnimals()].sort((a, b) => ORDER[roleOf(a)] - ORDER[roleOf(b)] || sheet(b).rating - sheet(a).rating); }
  get cur() { return A().creature(this.sel); }

  onOpen() {
    const c = A().creature(this.pick);
    this.pick = null; this.born = null;
    if (c) this.sel = c.id; else if (!this.cur) this.sel = A().getDesignatedMountId() || A().getDesignatedPetId() || this.list[0]?.id || null;
    for (const x of A().getStabledAnimals()) lab.note(x);      // was eigene Tiere tragen, ist bekannt
  }

  build() {
    this.resEl = el('div', { class: 'lb-res' });
    this.nav = el('nav', { class: 'lb-nav' }, FIELDS.map((f) => el('button', { type: 'button', dataset: { f }, onclick: () => { this.field = f; this.born = null; G.audio?.play?.('ui_click'); this.render(); } }, el('span', { class: 'ic', html: ICON[f] }), el('b', { text: tl(`field.${f}`) }), el('small', { text: tl(`field.${f}_sub`) }))));
    this.grabEl = el('div', { class: 'bw-grab' });
    this.headEl = el('div', { class: 'bw-name' });
    this.mid = el('main', { class: 'lb-mid' }, this.grabEl, this.headEl);
    this.strip = el('div', { class: 'lb-strip' });
    this.desk = el('section', { class: 'lb-desk' });
    this.pickEl = el('button', { type: 'button', class: 'lb-pick', title: tl('pick.tip'), onclick: () => this._choose() });
    this.root.replaceChildren(el('header', { class: 'lb-head' }, el('h2', { text: tl('title') }), this.resEl, this.pickEl), this.nav, this.mid, this.strip, this.desk,
      el('button', { type: 'button', class: 'iv-close', text: '×', title: tb('close'), onclick: () => this.close() }));
    this.grab(this.grabEl);
  }

  stageRect() { return this.mid.getBoundingClientRect(); }

  render() {
    if (!this.built) { if (!this.isOpen()) return; this.build(); this.built = true; }
    this.dirty = false;
    if (this.pick) this.onOpen();
    if (!this.cur) this.sel = this.list[0]?.id || null;
    const c = this.cur;
    for (const b of this.nav.children) b.classList.toggle('on', b.dataset.f === this.field);
    this._res(); this._pickBtn();
    this.stage.setCreature(c);
    this.headEl.replaceChildren();
    this.root.classList.toggle('is-empty', !c);
    if (!c) {
      this.headEl.append(el('div', { class: 'bw-empty' }, el('h3', { text: tl('empty') }), el('p', { text: tl('empty_text') })));
      this.desk.replaceChildren(); this.strip.replaceChildren();
      return;
    }
    const row = this._row(c), flip = (d, icon, k) => el('button', { type: 'button', class: 'flip', title: tl(`pick.${k}`), disabled: row.length < 2, html: ICON[icon], onclick: () => this._take(row[(row.indexOf(c) + d + row.length) % row.length].id) });
    const name = el('h3', { text: c.name });
    this.headEl.append(el('div', { class: 'lb-name' }, flip(-1, 'prev', 'prev'), name, flip(1, 'next', 'next')), el('p', { class: `r-${c.rarity}` }, `${speciesName(c.speciesId)} · ${rankName(c)} · `, el('span', { class: 'rar', text: tb(`rarity.${c.rarity}`) })), el('div', { class: 'bw-marks' }, hearts(c), mutChips(c, true), mixOf(c) ? el('span', { class: 'mut', style: '--mc:#ffd88a', text: tb(`mix.${mixOf(c).id}.name`) }) : null));
    const u = parseFloat(getComputedStyle(this.headEl).rowGap) / 3 || 1;
    fitText(name, c.name, Math.max(200, this.mid.clientWidth - 130 * u), 29 * u, 17 * u);
    this._show(null);
    this.desk.dataset.f = this.field;
    this.keepScroll(this.desk, () => this[`_${this.field}`](c, this.desk));
  }

  /** Werte unter dem Tier; next: so wäre es nach der Handlung unter dem Mauszeiger. */
  _show(next) {
    const c = this.cur;
    if (!c) return;
    this.strip.replaceChildren(...statList(sheet(c), next ? sheet(next) : null));
    this.strip.classList.toggle('plan', !!next);
    this.stage.preview(next);
  }

  _res() {
    const s = G.settlement?.resources || {}, all = A().getStabledAnimals(), ready = all.filter((c) => !lab.sampleWait(c)).length;
    const pill = (k, icon, n) => el('span', { class: `pill c-${k}`, title: tl(`res.${k}_tip`), html: `${ICON[icon]}<b>${fmt(n)}</b><span>${tl(`res.${k}`)}</span>` });
    const take = btn(ready ? tl('take', { n: ready }) : tl('take_none'), () => { const n = lab.sampleAll(all); if (n) { G.ui.toast(tl('msg.samples', { n }), 2); this.stage.pulse(); this.render(); } }, ready ? 'glow' : 'quiet');
    take.disabled = !ready; take.title = tl('take_tip');
    this.resEl.replaceChildren(pill('samples', 'sample', lab.samples), take, pill('essence', 'essence', s.essence || 0), pill('food', 'food', s.food || 0));
  }

  /** Tiere derselben Rolle in der Reihenfolge der Liste, zum Blättern. */
  _row(c) { return this.list.filter((x) => roleOf(x) === roleOf(c)); }
  _take(id) { this.sel = id; if (this.mate === id) this.mate = null; this.born = null; G.audio?.play?.('ui_click'); this.render(); }
  _choose() { openPicker(this, { value: this.sel, onPick: (id) => this._take(id) }); }
  _pickBtn() {
    const c = this.cur;
    this.pickEl.classList.toggle('hidden', !c);
    if (c) this.pickEl.replaceChildren(face(c), el('span', {}, el('b', { text: tl('pick.open') }), el('small', { text: `${tb(`role.${roleOf(c)}`)} · ${this._row(c).indexOf(c) + 1} / ${this._row(c).length}` })), el('span', { class: 'ic', html: ICON.down }));
  }

  /** Knopf für ein Angebot aus lab.js: Kosten, Grund, Vorschau beim Überfahren, Wirkung beim Klick. */
  _do(offer, text, o = {}) {
    const b = el('button', { type: 'button', class: `bt do ${o.cls || ''}${offer.ok ? '' : ' off'}`, attrs: { 'aria-disabled': !offer.ok }, title: offer.why || '' }, el('span', { text }), costRow(offer.cost), offer.why && !o.quiet ? el('small', { text: offer.why }) : null);
    if (offer.next) { b.addEventListener('pointerenter', () => this._show(offer.next)); b.addEventListener('pointerleave', () => this._show(null)); }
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

  // ------------------------------------------------------------------ Wissen
  _know(c, P) {
    const id = c.speciesId, lv = lab.know(id), offer = lab.knowledge(id);
    P.append(el('h3', { text: tl('know.title', { name: speciesName(id) }) }), el('p', { class: 'soft', text: tl('know.text') }));
    P.append(el('ol', { class: 'steps' }, [1, 2, 3, 4, 5].map((n) => el('li', { class: n <= lv ? 'done' : n === lv + 1 ? 'next' : '' }, el('i', { text: GRADES[n] }), el('div', {}, el('b', { text: tl(`know.l${n}`) }), el('p', { text: tl(`know.l${n}_text`) })), n === lv + 1 ? this._do(offer, tl('know.do'), { sound: 'ui_quest_complete' }) : null))));
    const rest = [...new Set(this.list.map((x) => x.speciesId))].filter((x) => x !== id);
    if (rest.length) P.append(el('h3', { text: tl('know.others') }), el('div', { class: 'kinds' }, rest.map((s) => el('button', { type: 'button', onclick: () => { this.sel = this.list.find((x) => x.speciesId === s).id; this.render(); } }, el('span', { text: speciesName(s) }), el('b', { text: GRADES[lab.know(s)] })))));
  }

  // ------------------------------------------------------------------ Stärken
  _train(c, P) {
    const cap = lab.trainCap(c);
    P.append(el('h3', { text: tl('train.title') }), el('p', { class: 'soft', text: tl('train.text', { n: cap }) }));
    for (const s of STATS) {
      const n = c.train[s], o = lab.train(c, s);
      P.append(el('div', { class: `tr k-${s}` }, el('span', { class: 'ic', html: ICON[s] }), el('div', {}, el('b', { text: tb(`stat.${s}`) }), el('p', { text: tl(`train.${s}`) }),
        el('span', { class: 'pips' }, Array.from({ length: TRAIN_MAX }, (_, i) => el('i', { class: i < n ? 'on' : i >= cap ? 'shut' : '' })))), this._do(o, tl('train.do'), { color: null })));
    }
    P.append(el('h3', { text: tl('coat.title') }), el('p', { class: 'soft', text: tl('coat.text') }));
    const cur = c.genetics.coatTint || null;
    P.append(el('div', { class: 'coats' }, COATS.map((h) => {
      const o = lab.coat(c, h), b = el('button', { type: 'button', class: (h === cur ? 'on ' : '') + (h ? '' : 'nil'), style: h ? `--cc:${h}` : '', title: h ? tl('coat.dye') : tl('coat.none'), onclick: () => { if (h === cur) return; if (o.run()) { this.stage.pulse(); G.audio?.play?.('ui_confirm'); this.render(); } } });
      b.addEventListener('pointerenter', () => this._show(o.next)); b.addEventListener('pointerleave', () => this._show(null));
      return b;
    }), costRow({ essence: 5 })));
  }

  // ------------------------------------------------------------------ Mutation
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
      hit.addEventListener('pointerenter', () => { say(k); hit.previousSibling.classList.add('hot'); }); hit.addEventListener('pointerleave', () => { hit.previousSibling.classList.remove('hot'); if (now) say(now); else tip.textContent = tl('mut.mix_text'); });
    }
    for (const { m, x, y } of PENTA) {
      const g = gradeOf(c, m), known = lab.knownMut(m), n = add('g', { class: `node${this.mut === m ? ' on' : ''}${g ? ' has' : ''}${known ? '' : ' dark'}`, style: `--mc:${MUT_COLOR[m]}`, transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'aria-label': tb(`mut.${m}.name`) });
      n.innerHTML = `<circle r="27" class="b"/><circle r="22" class="c"/>${g ? `<circle r="30" class="g" pathLength="5" stroke-dasharray="${g} 5" transform="rotate(-90)"/>` : ''}<text y="5">${g ? GRADES[g] : known ? '+' : '?'}</text><text class="l" y="${y < 60 ? -36 : 47}">${tb(`mut.${m}.short`)}</text>`;
      const go = () => { this.mut = m; G.audio?.play?.('ui_click'); this.render(); };
      n.addEventListener('click', go); n.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    }
    if (now) say(now); else tip.textContent = tl('mut.mix_text');
    P.append(el('div', { class: 'strain', title: tl('mut.strain_tip') }, el('span', { text: tl('mut.strain') }), el('span', { class: 'pips' }, Array.from({ length: st.max }, (_, i) => el('i', { class: i < st.used ? 'on' : '' }))), el('b', { text: `${st.used} / ${st.max}` })), svg, tip);
    // Werkkarte der gewählten Mutation
    const m = this.mut, g = gradeOf(c, m), known = lab.knownMut(m), col = MUT_COLOR[m];
    const card = el('div', { class: 'mcard', style: `--mc:${col}` });
    if (!known) {
      card.append(el('h4', { text: tl('mut.unknown') }), el('p', { text: tl('mut.unknown_text') }),
        this._do(lab.discover(c), tl('mut.discover'), { color: '#ffffff', sound: 'ui_quest_complete', then: (r) => { this.mut = r; } }));
    } else {
      card.append(el('h4', { text: g ? `${tb(`mut.${m}.name`)} ${GRADES[g]}` : tb(`mut.${m}.name`) }), el('p', { text: mutText(c, m) }));
      if (g) card.append(el('div', { class: 'two' }, this._do(lab.raise(c, m), g < 5 ? tl('mut.raise', { n: GRADES[g + 1] }) : tl('mut.top'), { color: col }), this._do(lab.lower(c, m), tl(g > 1 ? 'mut.lower' : 'mut.remove', { n: GRADES[g - 1] }), { cls: 'quiet', sound: 'ui_toggle' })));
      else card.append(this._do(lab.induce(c, m), tl('mut.induce'), { color: col }));
      if (MUTS.some((x) => !lab.knownMut(x))) card.append(el('p', { class: 'soft', text: tl('mut.more') }));
    }
    P.append(card);
  }

  // ------------------------------------------------------------------ Zucht
  _breed(c, P) {
    const list = this.list, mate = A().creature(this.mate);
    if (this.born) {
      const n = this.born.newborn;
      P.append(el('div', { class: `born r-${n.rarity}` }, el('h3', { text: tl('breed.born') }), face(n), el('h4', { text: n.name }), el('p', { text: `${rankName(n)} · ${tb(`rarity.${n.rarity}`)} · ${tl('breed.gen', { n: n.genetics.generation })}` }), el('div', { class: 'bw-marks' }, mutChips(n, true)),
        this.born.newMutation ? el('p', { class: 'new', text: tl('breed.fresh_hit', { name: tb(`mut.${this.born.newMutation}.name`) }) }) : null,
        el('div', { class: 'two' }, btn(tl('breed.again'), () => { const [a, b] = this.pair; this.sel = a; this.mate = b; this.born = null; this.render(); }, 'quiet'), btn(tl('breed.look'), () => { this.born = null; G.ui.bestiary.show(n.id); }))));
      return;
    }
    P.append(el('h3', { text: tl('breed.title') }), el('p', { class: 'soft', text: tl('breed.text') }));
    const lock = G.unlocks?.lock?.('breed');
    if (lock) P.append(el('p', { class: 'warn', text: lock }));
    const others = list.filter((x) => x.id !== c.id), pickMate = () => openPicker(this, { mateFor: c, value: this.mate, onPick: (id) => { this.mate = id; this.render(); } });
    const slot = (x, label, tip, go) => el('button', { type: 'button', class: `par ${x ? `r-${x.rarity}` : 'nil'}`, title: tip, onclick: go }, x ? face(x) : el('span', { class: 'plus', text: '+' }), el('b', { text: x ? x.name : label }), x ? el('small', { text: `${speciesName(x.speciesId)} · ${rankName(x)}` }) : null, x ? el('span', { class: 'ms' }, mutChips(x)) : null, x ? el('span', { class: 'chg', text: tip }) : null);
    if (!others.length) { P.append(el('p', { class: 'soft', text: tl('breed.alone') })); return; }
    P.append(el('div', { class: 'pair' }, slot(c, '', tl('pick.open'), () => this._choose()),
      el('button', { type: 'button', class: 'ic', title: mate ? tl('breed.swap') : '', disabled: !mate, html: ICON.heart, onclick: () => { [this.sel, this.mate] = [mate.id, c.id]; G.audio?.play?.('ui_click'); this.render(); } }),
      slot(mate, tl('breed.pick'), tl(mate ? 'breed.other' : 'breed.pick'), pickMate)));
    if (!mate) { P.append(el('button', { type: 'button', class: 'bt do big', text: tl('breed.pick'), onclick: pickMate })); return; }
    const f = lab.forecast(c, mate, this.cat), pct = (v) => Math.round(v * 100), pos = (v) => ((v - 0.75) / 0.9) * 100;
    const row = (k, n) => el('li', {}, el('span', { text: k }), el('b', { text: n }));
    P.append(el('h3', { text: tl('breed.forecast') }), el('div', { class: 'genes' }, Object.entries(f.genes).map(([k, [lo, hi]]) => el('div', {}, el('span', { text: tl(`breed.gene_${k}`) }), el('span', { class: 'span' }, el('i', { style: `left:${pos(lo)}%;width:${pos(hi) - pos(lo)}%` })), el('b', { text: `${pct(lo)}–${pct(hi)} %` })))));
    const ul = el('ul', { class: 'odds' }, row(tl('breed.species'), f.species.map(speciesName).join(tl('or'))));
    for (const [m, n] of Object.entries(f.muts)) ul.append(row(tb(`mut.${m}.name`), `${n} %`));
    ul.append(row(tl('breed.fresh'), `${f.fresh} %`), row(tl('breed.rank'), f.rankUp ? tl('breed.rank_up', { a: GRADES[f.rank], b: GRADES[f.rank + 1], n: f.rankUp }) : GRADES[f.rank]));
    const tr = STATS.filter((s) => f.train[s]).map((s) => `${tb(`stat.${s}`)} ${f.train[s]}`);
    if (tr.length) ul.append(row(tl('breed.train'), tr.join(', ')));
    P.append(ul);
    const no = G.unlocks?.lock?.('catalyst');
    P.append(el('label', { class: `cat${no ? ' off' : ''}`, title: no || '' }, el('input', { type: 'checkbox', checked: this.cat && !no, disabled: !!no, onchange: (e) => { this.cat = e.target.checked; this.render(); } }), el('span', {}, el('b', { text: tl('breed.catalyst') }), el('small', { text: no || tl('breed.catalyst_text') }))));
    const b = el('button', { type: 'button', class: `bt do big${f.reason ? ' off' : ''}`, attrs: { 'aria-disabled': !!f.reason }, onclick: () => {
      if (f.reason) { G.audio?.play?.('ui_error'); G.ui.toast(f.reason, 2.5); return; }
      const r = A().breedStabled(c.id, mate.id, this.cat);
      if (!r) return;
      this.pair = [c.id, mate.id]; this.born = r; this.sel = r.newborn.id;
      G.audio?.play?.('ui_quest_complete'); this.render(); this.stage.pulse('#ffffff');
    } }, el('span', { text: tl('breed.do') }), costRow(f.cost), f.reason ? el('small', { text: f.reason }) : null);
    P.append(b);
  }
}
