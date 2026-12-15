// Tierforschung: Wissen, Schulung, Mutationen, Zucht und Pflege. Jede Handlung gibt es als Angebot
//   offer = lab.train(tier, 'life') → {ok, why, cost, run(), next?}
// why ist ein Text in der eingestellten Sprache, warum es gerade nicht geht; cost {samples, essence, food, gold};
// next ist das Tier, wie es danach wäre, damit die Fenster die Wirkung vorher zeigen können.
import { G } from '../../core/G.js';
import { STATS, MUTS, MIXES, TRAIN_MAX, norm, speciesOf, gradeOf, strainOf, bondLevel, mixOf, mixKey, vitals } from './sheet.js';

const t = (k, p) => G.t(`lab.${k}`, p);
const KNOW_COST = [null, null, { samples: 2, essence: 6 }, { samples: 4, essence: 14 }, { samples: 7, essence: 28 }, { samples: 11, essence: 50 }];
const RAISE_COST = [null, { samples: 2, essence: 10 }, { samples: 3, essence: 18 }, { samples: 4, essence: 28 }, { samples: 6, essence: 42 }, { samples: 8, essence: 60 }];
export const SAMPLE_WAIT = 12 * 60e3;
export const FEED_COST = { food: 4 };
export const FEED_TIME = 20 * 60e3;
const PET_WAIT = 4 * 60e3;
export const STABLE_MAX = 40;
export const COATS = [null, '#8d8d98', '#4a4650', '#b5794a', '#e0c79a', '#a0564a', '#7f93b8', '#9ab08a'];
const clone = (c) => JSON.parse(JSON.stringify(c));

export class Lab {
  get state() {
    const c = G.character || (G.character = {});
    if (!c.bestiary || typeof c.bestiary !== 'object') c.bestiary = { samples: 2 };
    const s = c.bestiary;
    if (typeof s.samples !== 'number') s.samples = 2;
    s.species ||= {}; s.known ||= {}; s.mixes ||= {};
    return s;
  }

  get samples() { return this.state.samples; }
  know(speciesId) { return Math.max(1, Math.min(5, this.state.species[speciesId]?.level || 1)); }
  knownMut(m) { return !!this.state.known[m]; }
  knownMix(k) { return !!this.state.mixes[k]; }

  addSamples(n, quiet) {
    this.state.samples += n;
    if (!quiet) G.ui?.toast?.(t('msg.samples', { n }), 2);
    G.events?.emit?.('lab:changed');
  }

  /** Merkt sich Mutationen und Mischformen, die ein Tier trägt. Gibt die neuen zurück. */
  note(c) {
    const s = this.state, ms = c?.genetics?.mutations || [], out = [];
    for (const m of ms) if (!s.known[m]) { s.known[m] = true; out.push(G.t(`beasts.mut.${m}.name`)); }
    const mix = mixOf(c);
    if (mix && !s.mixes[mix.id]) { s.mixes[mix.id] = true; out.push(G.t(`beasts.mix.${mix.id}.name`)); }
    if (out.length) G.ui?.toast?.(t('msg.discovered', { name: out.join(', ') }), 4);
    return out;
  }

  // ------------------------------------------------------------------ Kosten
  short(cost) {
    const s = G.settlement;
    if (cost.samples && this.samples < cost.samples) return t('why.samples');
    for (const k of ['essence', 'food', 'gold']) if (cost[k] && !(s?.canAfford({ [k]: cost[k] }))) return t(`why.${k}`);
    return null;
  }

  /** Angebot aus Bedingung, Kosten und Wirkung. run() prüft alles noch einmal. */
  _offer(why, cost, apply, next) {
    const check = () => why || this.short(cost);
    const w = check();
    return {
      ok: !w, why: w, blocked: !!why, cost, next,
      run: () => {
        const x = check();
        if (x) { G.audio?.play?.('ui_error'); G.ui?.toast?.(x, 2.5); return false; }
        if (cost.samples) this.state.samples -= cost.samples;
        const rest = { essence: cost.essence, food: cost.food, gold: cost.gold };
        if (rest.essence || rest.food || rest.gold) G.settlement.spendResources(rest);
        const r = apply() ?? true;
        this.saved();
        return r;
      },
    };
  }

  saved() {
    G.save?.autosave?.('stables');
    G.events?.emit?.('stables:updated');
    G.events?.emit?.('lab:changed');
  }

  _change(c, why, cost, fn, look) {
    const next = clone(c);
    fn(next);
    norm(next);
    return this._offer(why, cost, () => { fn(c); norm(c); this.note(c); G.animals?.refresh?.(c.id, look); }, next);
  }

  // ------------------------------------------------------------------ Wissen über eine Art
  knowledge(speciesId) {
    const lv = this.know(speciesId);
    return this._offer(lv >= 5 ? t('why.master') : null, KNOW_COST[lv + 1] || {}, () => {
      (this.state.species[speciesId] ||= {}).level = lv + 1;
      G.ui?.toast?.(t('msg.know', { name: G.t(`beasts.species.${speciesId}`), n: lv + 1 }), 3);
    });
  }

  // ------------------------------------------------------------------ Schulung
  trainCap(c) { return Math.min(TRAIN_MAX, 2 * this.know(speciesOf(c).id)); }
  train(c, stat) {
    const r = c.train[stat], cap = this.trainCap(c);
    const why = r >= TRAIN_MAX ? t('why.max') : r >= cap ? t('why.know', { n: Math.ceil((r + 1) / 2) }) : null;
    return this._change(c, why, { samples: r < 4 ? 1 : r < 7 ? 2 : 3, essence: 4 + r * 3 }, (x) => { x.train[stat]++; });
  }

  coat(c, hex) { return this._change(c, (c.genetics.coatTint || null) === hex ? t('why.worn') : null, { essence: hex ? 5 : 0 }, (x) => { x.genetics.coatTint = hex; }, true); }

  // ------------------------------------------------------------------ Mutationen
  strain(c) { const b = bondLevel(c); return { used: strainOf(c), max: 2 + this.know(speciesOf(c).id) + (b >= 3 ? 1 : 0) + (b >= 5 ? 1 : 0) }; }
  slots(c) { return this.know(speciesOf(c).id) >= 3 ? 2 : 1; }
  _catalyst() { return G.unlocks?.lock?.('catalyst') || null; }

  _fits(c) { const s = this.strain(c); return s.used >= s.max ? t('why.strain') : null; }
  _slot(c) {
    const n = c.genetics.mutations.length, k = this.know(speciesOf(c).id);
    if (k < 2) return t('why.know', { n: 2 });
    return n >= 2 ? t('why.two') : n >= this.slots(c) ? t('why.know', { n: 3 }) : this._fits(c);
  }

  /** Eine bekannte Mutation anlegen (Grad I). */
  induce(c, mut) {
    const why = gradeOf(c, mut) ? t('why.has') : !this.knownMut(mut) ? t('why.unknown') : this._slot(c);
    return this._change(c, why, RAISE_COST[1], (x) => { x.genetics.mutations.push(mut); (x.genetics.mutLv ||= {})[mut] = 1; }, true);
  }

  raise(c, mut) {
    const g = gradeOf(c, mut), k = this.know(speciesOf(c).id);
    const why = !g ? t('why.unknown') : g >= 5 ? t('why.max') : g >= k ? t('why.know', { n: g + 1 }) : g >= 3 && this._catalyst() ? this._catalyst() : this._fits(c);
    return this._change(c, why, RAISE_COST[Math.min(5, g + 1)], (x) => { x.genetics.mutLv[mut] = g + 1; }, true);
  }

  /** Eine Stufe zurück, aus Grad I ganz heraus. Die Hälfte der Proben kommt zurück. */
  lower(c, mut) {
    const g = gradeOf(c, mut), back = Math.floor((RAISE_COST[g]?.samples || 0) / 2);
    const o = this._change(c, g ? null : t('why.unknown'), {}, (x) => {
      if (g > 1) x.genetics.mutLv[mut] = g - 1;
      else { x.genetics.mutations = x.genetics.mutations.filter((m) => m !== mut); delete x.genetics.mutLv[mut]; }
    }, true);
    const run = o.run;
    o.back = back;
    o.run = () => { const r = run(); if (r && back) this.addSamples(back, true); return r; };
    return o;
  }

  /** Versuch mit offenem Ausgang: deckt eine noch unbekannte Mutation auf und verankert sie im Tier. */
  discover(c) {
    const left = MUTS.filter((m) => !this.knownMut(m));
    return this._offer(!left.length ? t('why.allknown') : this._slot(c), { samples: 4, essence: 16 }, () => {
      const m = left[(Math.random() * left.length) | 0];
      c.genetics.mutations.push(m);
      (c.genetics.mutLv ||= {})[m] = 1;
      norm(c);
      this.note(c);
      G.animals?.refresh?.(c.id, true);
      return m;
    });
  }

  // ------------------------------------------------------------------ Zucht
  /** Vorschau: Spannen der Anlagen, Chancen der Mutationen, möglicher Rang. */
  forecast(a, b, catalyst) {
    const st = G.animals.breedingStatus(a, b, catalyst), ga = norm(a).genetics, gb = norm(b).genetics;
    const span = (k) => { const x = ga[k], y = gb[k], lo = Math.min(x, y), hi = Math.max(x, y), w = (hi - lo) * 0.1, mid = (lo + hi) / 2; return [Math.max(0.75, mid - w - 0.06), Math.min(1.65, mid + w + 0.12)]; };
    const muts = {};
    for (const [g, o] of [[ga, gb], [gb, ga]]) for (const m of g.mutations) muts[m] = o.mutations.includes(m) ? 95 : 70;
    const mut = Math.min(40, (ga.mutability + gb.mutability) / 2 * (catalyst ? 110 : 45));
    const ks = Object.keys(muts), mixes = [];
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) mixes.push(MIXES[mixKey(ks[i], ks[j])]);
    return {
      ...st, genes: { life: span('stamina'), speed: span('speed'), power: span('strength'), size: span('size') }, muts, fresh: Math.round(mut), mixes,
      species: a.speciesId === b.speciesId ? [a.speciesId] : [a.speciesId, b.speciesId], rank: Math.max(Math.min(a.tier, b.tier), Math.min(st.tier, Math.max(a.tier, b.tier))), rankUp: st.tier > Math.max(a.tier, b.tier) ? 35 : 0,
      train: Object.fromEntries(STATS.map((s) => [s, Math.floor((a.train[s] + b.train[s]) / 4)])),
    };
  }

  // ------------------------------------------------------------------ Proben und Pflege
  sampleWait(c) { return Math.max(0, (c.sampleAt || 0) + SAMPLE_WAIT - Date.now()); }
  sample(c) {
    const w = this.sampleWait(c), n = c.rarity === 'legendary' || c.rarity === 'unique' ? 2 : 1;
    const o = this._offer(w ? t('why.rest', { n: Math.ceil(w / 60e3) }) : null, {}, () => { c.sampleAt = Date.now(); this.state.samples += n; G.audio?.play?.('item_pickup'); });
    o.gain = n;
    return o;
  }
  sampleAll(list) {
    const ready = list.filter((c) => !this.sampleWait(c));
    if (!ready.length) return 0;
    const before = this.samples;
    for (const c of ready) { c.sampleAt = Date.now(); this.state.samples += c.rarity === 'legendary' || c.rarity === 'unique' ? 2 : 1; }
    G.audio?.play?.('item_pickup');
    this.saved();
    return this.samples - before;
  }

  addBond(c, n) {
    if (!c || !n) return;
    const was = bondLevel(c);
    c.bond = Math.min(500, (c.bond || 0) + n);
    const lv = bondLevel(c);
    if (lv > was) { G.ui?.toast?.(G.t('beasts.msg.bond', { name: c.name, n: lv }), 3); G.audio?.play?.('quest_step'); G.events?.emit?.('stables:updated'); }
  }

  feed(c) {
    const full = (c.fedUntil || 0) - Date.now() > FEED_TIME * 0.75 && vitals(c) >= 0.999;
    return this._offer(full ? t('why.full') : null, FEED_COST, () => {
      const hungry = (c.fedUntil || 0) < Date.now();
      c.hp = Math.min(1, vitals(c) + 0.5);
      c.fedUntil = Date.now() + FEED_TIME;
      if (hungry) this.addBond(c, 15);
      G.animals?.healLive?.(c, 0.5);
    });
  }

  cuddleWait(c) { return Math.max(0, (c.petAt || 0) + PET_WAIT - Date.now()); }
  cuddle(c) { return this._offer(this.cuddleWait(c) ? t('why.calm') : null, {}, () => { c.petAt = Date.now(); this.addBond(c, 8); }); }
}

/** Wege, sich von einem Tier zu trennen (animalManager.partWith). */
export const WAYS = ['wild', 'farm', 'meat', 'lab'];

export const lab = new Lab();
