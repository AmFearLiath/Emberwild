// Forschungs- & Entwicklungszentrum (Taste U):
//   1) Tier- & Genforschung: Artenwissen, Stärken & Rarität verbessern, Mutationen erforschen & global meistern,
//      Gezielte Mutations-Vererbung & Grad-Steigerung bei der Zucht, Proben & Pflege
//   2) Reichs- & Arkanforschung: Begleiter erforschen & verbessern, Gebäude & Siedlung erforschen,
//      Waffen & Rüstungen schmieden/härten (+1..+10), Zauber erforschen & verbessern,
//      Vaelith-Magie erforschen & aktiv als Resonanz-Ritus wirken.
// Jede Handlung gibt es als Angebot {ok, why, cost, run(), next?} mit sofortiger Live-Wirkung & Savegame-Persistenz.
import { G } from '../../core/G.js';
import { SKILLS } from '../../data/classes.js';
import { STATS, MUTS, MIXES, TRAIN_MAX, norm, speciesOf, gradeOf, strainOf, bondLevel, mixOf, mixKey, vitals } from './sheet.js';

const t = (k, p) => G.t(`lab.${k}`, p);
const KNOW_COST = [null, null, { samples: 2, essence: 6 }, { samples: 4, essence: 14 }, { samples: 7, essence: 28 }, { samples: 11, essence: 50 }];
const RAISE_COST = [null, { samples: 2, essence: 10 }, { samples: 3, essence: 18 }, { samples: 4, essence: 28 }, { samples: 6, essence: 42 }, { samples: 8, essence: 60 }];
export const RARITY_ORDER = ['common', 'magic', 'rare', 'legendary', 'unique'];
const RARITY_UPGRADE_COST = {
  magic: { samples: 2, essence: 15, gold: 80 },
  rare: { samples: 4, essence: 35, gold: 220 },
  legendary: { samples: 7, essence: 70, gold: 550 },
  unique: { samples: 12, essence: 120, gold: 1200 },
};

export const SAMPLE_WAIT = 12 * 60e3;
export const FEED_COST = { food: 4 };
export const FEED_TIME = 20 * 60e3;
const PET_WAIT = 4 * 60e3;
export const STABLE_MAX = 40;
export const TEMPER_MAX = 10;
export const COATS = [null, '#8d8d98', '#4a4650', '#b5794a', '#e0c79a', '#a0564a', '#7f93b8', '#9ab08a'];
const clone = (c) => JSON.parse(JSON.stringify(c));

// ------------------------------------------------------------------ Globale Forschungs-Definitionen
export const COMPANION_NODES = [
  { id: 'might',    name: 'Kampfinstinkt',      icon: '⚔️', max: 5, perRank: '+7 % Schaden für Gefährten & Begleittiere', cost: (r) => ({ samples: 1 + r, essence: 10 + r * 8, gold: 70 + r * 65 }) },
  { id: 'vitality', name: 'Zähigkeit & Band',   icon: '❤️', max: 5, perRank: '+8 % Max-Leben & +6 % Heilung für Begleiter', cost: (r) => ({ samples: 1 + r, essence: 10 + r * 8, food: 4 + r * 3, gold: 60 + r * 55 }) },
  { id: 'armor',    name: 'Schutzpanzerung',    icon: '🛡️', max: 5, perRank: '+4 % Rüstung & Widerstände für Begleiter', cost: (r) => ({ samples: 1 + r, iron: 6 + r * 5, essence: 8 + r * 7, gold: 75 + r * 65 }) },
  { id: 'cadence',  name: 'Kampf-Rhythmus',     icon: '⚡', max: 5, perRank: '−5 % Abklingzeit & +8 % Energie-Regen', cost: (r) => ({ samples: 2 + r, essence: 14 + r * 10, gold: 90 + r * 75 }) },
  { id: 'forage',   name: 'Spürsinn & Beute',   icon: '🧭', max: 5, perRank: '+3 m Sammel-Radius & +4 % Magiefund', cost: (r) => ({ samples: 1 + r, food: 5 + r * 3, essence: 8 + r * 6, gold: 65 + r * 60 }) },
];

export const BUILDING_NODES = [
  { id: 'harvest',  name: 'Werkstatt-Effizienz', icon: '🪵', max: 5, perRank: '+8 % Rohstoff-Ertrag pro Siedlungs-Zyklus', cost: (r) => ({ wood: 25 + r * 20, stone: 20 + r * 15, essence: 8 + r * 7, gold: 90 + r * 80 }) },
  { id: 'trade',    name: 'Handels-Logistik',    icon: '💰', max: 5, perRank: '+10 % Siedlungs-Gold & +4 % Goldfund', cost: (r) => ({ wood: 18 + r * 14, iron: 10 + r * 8, essence: 10 + r * 8, gold: 110 + r * 95 }) },
  { id: 'fortress', name: 'Festungsbau & Schutz', icon: '🏰', max: 5, perRank: '+6 Siedlungs-Sicherheit & +4 % Helden-Rüstung', cost: (r) => ({ stone: 30 + r * 22, iron: 16 + r * 12, essence: 10 + r * 8, gold: 100 + r * 90 }) },
  { id: 'harmony',  name: 'Heilgärten & Moral',  icon: '🌿', max: 5, perRank: '+4 Siedlungs-Moral & +18 Max-Leben für den Helden', cost: (r) => ({ wood: 20 + r * 15, food: 12 + r * 10, essence: 14 + r * 10, gold: 85 + r * 75 }) },
  { id: 'mastery',  name: 'Architektur-Meister', icon: '📐', max: 5, perRank: '+5 % Erfahrungsgewinn & +4 % Gesamtschaden', cost: (r) => ({ stone: 22 + r * 18, iron: 14 + r * 10, essence: 16 + r * 12, gold: 120 + r * 105 }) },
];

export const FORGE_NODES = [
  { id: 'weapons', name: 'Waffenschmiede-Kunst', icon: '🗡️', max: 5, perRank: '+4 % Waffenschaden & +3 % Kritischer Schaden', cost: (r) => ({ iron: 14 + r * 12, essence: 12 + r * 10, gold: 110 + r * 95 }) },
  { id: 'armor',   name: 'Rüstungshärtung',      icon: '🛡️', max: 5, perRank: '+5 % Rüstung & +2 % Alle Widerstände', cost: (r) => ({ iron: 16 + r * 12, stone: 12 + r * 10, essence: 10 + r * 9, gold: 100 + r * 90 }) },
];

export const SPELL_GLOBAL_NODES = [
  { id: 'power', name: 'Arkane Verstärkung', icon: '✨', max: 5, perRank: '+4 % Elementar- & Zauberschaden', cost: (r) => ({ essence: 16 + r * 12, samples: 1 + r, gold: 100 + r * 90 }) },
  { id: 'cdr',   name: 'Ader-Beschleunigung', icon: '⏳', max: 5, perRank: '+3 % Abklingzeit-Reduktion & +3 % Zaubertempo', cost: (r) => ({ essence: 18 + r * 14, samples: 1 + r, gold: 120 + r * 100 }) },
  { id: 'flow',  name: 'Quell-Kapazität',     icon: '🔮', max: 5, perRank: '+10 Max-Ressource & +6 % Ressourcen-Gewinn', cost: (r) => ({ essence: 15 + r * 12, gold: 95 + r * 85 }) },
];

export const VAELITH_THREADS = [
  {
    id: 'glut', name: 'Glutkern', riteName: 'Segen der Glut', icon: '🔥', color: '#ff7a3b', max: 5,
    passiveDesc: '+4 % Feuerschaden & +2 % Krit-Chance je Rang',
    riteDesc: '10 Min. aktiver Buff: entfacht das innere Feuer (+Schaden, +Feuerschaden, +Krit)',
    riteCost: { essence: 18 },
    passive: (r) => ({ fireDmgPct: r * 4, critChance: r * 2 }),
    riteBuff: (r) => ({ dmgPct: 8 + r * 3, fireDmgPct: 12 + r * 4, critChance: 4 + r * 2 }),
  },
  {
    id: 'schleier', name: 'Schleierfluss', riteName: 'Mantel des Schleiers', icon: '🌫️', color: '#64d8e8', max: 5,
    passiveDesc: '+3 % Lauftempo & +2 % Alle Widerstände je Rang',
    riteDesc: '10 Min. aktiver Buff: hüllt dich in einen Schutzschleier (+Tempo, +Schadensreduktion, +Rüstung)',
    riteCost: { essence: 18 },
    passive: (r) => ({ moveSpeedPct: r * 3, resAll: r * 2 }),
    riteBuff: (r) => ({ moveSpeedPct: 8 + r * 2, dmgReductionPct: 6 + r * 2, armorPct: 10 + r * 3 }),
  },
  {
    id: 'resonanz', name: 'Ader-Resonanz', riteName: 'Fluss des Geflechts', icon: '⚡', color: '#8f9bff', max: 5,
    passiveDesc: '+5 % Ressourcen-Gewinn & +2 % Abklingzeit-Reduktion je Rang',
    riteDesc: '10 Min. aktiver Buff: beschleunigt Zauber & Fluss (+Ressourcen-Gewinn, +CDR, +Zaubertempo)',
    riteCost: { essence: 20 },
    passive: (r) => ({ resourceGenPct: r * 5, cdrPct: r * 2 }),
    riteBuff: (r) => ({ resourceGenPct: 20 + r * 5, cdrPct: 6 + r * 2, castSpeedPct: 8 + r * 3 }),
  },
  {
    id: 'tiefe', name: 'Tiefenwille', riteName: 'Herz von Uldrun', icon: '💎', color: '#47e6b2', max: 5,
    passiveDesc: '+25 Max-Leben & +1,5 Leben/s je Rang',
    riteDesc: '10 Min. aktiver Buff: stärkt Blut & Ausdauer (+Max-Leben %, +Regeneration, +Lebensraub)',
    riteCost: { essence: 20 },
    passive: (r) => ({ life: r * 25, lifeRegen: r * 1.5 }),
    riteBuff: (r) => ({ lifePct: 10 + r * 3, lifeRegen: 4 + r * 2, lifeSteal: 2 + r * 0.8 }),
  },
  {
    id: 'geflecht', name: 'Geflecht-Harmonie', riteName: 'Auge des Geflechts', icon: '✦', color: '#f5c76b', max: 5,
    passiveDesc: '+5 % Erfahrung & +5 % Magiefund je Rang',
    riteDesc: '10 Min. aktiver Buff: lenkt Wissen & Schätze zu dir (+XP, +Magiefund, +Goldfund)',
    riteCost: { essence: 22 },
    passive: (r) => ({ xpPct: r * 5, magicFind: r * 5 }),
    riteBuff: (r) => ({ xpPct: 15 + r * 4, magicFind: 18 + r * 5, goldFind: 15 + r * 4 }),
  },
];

export const EQUIP_SLOT_LABELS = {
  weapon: 'Hauptwaffe',
  offhand: 'Nebenhand',
  helm: 'Helm',
  chest: 'Brustschutz',
  legs: 'Beinschutz',
  shoulders: 'Schultern',
  gloves: 'Handschuhe',
  boots: 'Stiefel',
  belt: 'Gürtel',
  amulet: 'Amulett',
  ring1: 'Ring I',
  ring2: 'Ring II',
};

export class Lab {
  get state() {
    const c = G.character || (G.character = {});
    if (!c.bestiary || typeof c.bestiary !== 'object') c.bestiary = { samples: 2 };
    const s = c.bestiary;
    if (typeof s.samples !== 'number') s.samples = 2;
    s.species ||= {};
    s.known ||= {};
    s.mixes ||= {};
    s.mutMastery ||= {};
    s.companion ||= {};
    s.buildings ||= {};
    s.forge ||= {};
    s.spells ||= {};
    s.spellGlobal ||= {};
    s.vaelith ||= {};
    return s;
  }

  get samples() { return this.state.samples; }
  know(speciesId) { return Math.max(1, Math.min(5, this.state.species[speciesId]?.level || 1)); }
  knownMut(m) { return !!this.state.known[m]; }
  knownMix(k) { return !!this.state.mixes[k]; }
  mutMastery(m) { return Math.max(0, Math.min(5, this.state.mutMastery[m] || 0)); }
  compRank(id) { return Math.max(0, Math.min(5, this.state.companion[id] || 0)); }
  buildRank(id) { return Math.max(0, Math.min(5, this.state.buildings[id] || 0)); }
  forgeRank(id) { return Math.max(0, Math.min(5, this.state.forge[id] || 0)); }
  spellRank(skillId) { return Math.max(0, Math.min(5, this.state.spells[skillId] || 0)); }
  spellGlobalRank(id) { return Math.max(0, Math.min(5, this.state.spellGlobal[id] || 0)); }
  vaelithRank(id) { return Math.max(0, Math.min(5, this.state.vaelith[id] || 0)); }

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

  // ------------------------------------------------------------------ Aggregierte Live-Boni für Engine-Systeme
  /** Globaler Multiplikator für eine Mutation aus der Mutations-Meisterschaft (1.0 .. 1.40). */
  mutMasteryMul(m) {
    return 1 + this.mutMastery(m) * 0.08;
  }

  /** Boni aus der Begleiter-Forschung (gilt für G.companion UND Begleittiere in sheet.js). */
  companionBonus() {
    return {
      dmgPct: this.compRank('might') * 7,
      lifePct: this.compRank('vitality') * 8,
      regenPct: this.compRank('vitality') * 6,
      armorPct: this.compRank('armor') * 4,
      cdrPct: this.compRank('cadence') * 5,
      energyRegenPct: this.compRank('cadence') * 8,
      lootRange: this.compRank('forage') * 3,
      magicFind: this.compRank('forage') * 4,
    };
  }

  /** Boni aus der Gebäude- & Architekturforschung (gilt für settlement.js). */
  buildingBonus() {
    return {
      prodPct: this.buildRank('harvest') * 8,
      goldPct: this.buildRank('trade') * 10,
      safetyBonus: this.buildRank('fortress') * 6,
      moraleBonus: this.buildRank('harmony') * 4,
    };
  }

  /** Alle Heldenwerte aus dem Forschungslabor (wird in G.stats.compute() direkt aufgerechnet). */
  heroStats() {
    const out = {};
    const add = (k, v) => { if (v) out[k] = (out[k] || 0) + v; };

    // 1. Globale Mutations-Meisterschaft: kleine Elementar-/Körper-Affinität für den Helden
    add('shadowDmgPct', this.mutMastery('shadow') * 2);
    add('frostDmgPct', this.mutMastery('frost') * 2);
    add('fireDmgPct', this.mutMastery('ember') * 2);
    add('armorPct', this.mutMastery('crystal') * 2);
    add('lifePct', this.mutMastery('titan') * 2);

    // 2. Begleiter-Spürsinn
    add('magicFind', this.compRank('forage') * 4);
    add('minionDmgPct', this.compRank('might') * 5);
    add('minionLifePct', this.compRank('vitality') * 6);

    // 3. Gebäude-Forschung (direkte Reichs-Boni für den Helden)
    add('goldFind', this.buildRank('trade') * 4);
    add('armorPct', this.buildRank('fortress') * 4);
    add('life', this.buildRank('harmony') * 18);
    add('xpPct', this.buildRank('mastery') * 5);
    add('dmgPct', this.buildRank('mastery') * 4);

    // 4. Waffen- & Rüstungs-Meisterschaft
    add('dmgPct', this.forgeRank('weapons') * 4);
    add('critDmg', this.forgeRank('weapons') * 3);
    add('armorPct', this.forgeRank('armor') * 5);
    add('resAll', this.forgeRank('armor') * 2);

    // 5. Zauber-Forschung (individuelle Skill-Ränge + globale Zauber-Studien)
    for (const [skillId, rk] of Object.entries(this.state.spells || {})) {
      const n = Math.max(0, Math.min(5, rk | 0));
      if (n > 0) add(`skill_${skillId}`, n);
    }
    const spPow = this.spellGlobalRank('power') * 4;
    if (spPow) {
      add('fireDmgPct', spPow);
      add('frostDmgPct', spPow);
      add('lightningDmgPct', spPow);
      add('shadowDmgPct', spPow);
      add('physDmgPct', Math.round(spPow * 0.5));
    }
    add('cdrPct', this.spellGlobalRank('cdr') * 3);
    add('castSpeedPct', this.spellGlobalRank('cdr') * 3);
    add('resourceMax', this.spellGlobalRank('flow') * 10);
    add('resourceGenPct', this.spellGlobalRank('flow') * 6);

    // 6. Vaelith-Magie (passive Fäden)
    for (const th of VAELITH_THREADS) {
      const r = this.vaelithRank(th.id);
      if (r > 0) {
        const ps = th.passive(r);
        for (const [k, v] of Object.entries(ps)) add(k, v);
      }
    }

    return out;
  }

  // ------------------------------------------------------------------ Kosten
  short(cost = {}) {
    const s = G.settlement;
    if (cost.samples && this.samples < cost.samples) return t('why.samples') || 'Zu wenige Proben';
    const labels = {
      essence: t('why.essence') || 'Zu wenig Essenz',
      food: t('why.food') || 'Zu wenig Nahrung',
      gold: t('why.gold') || 'Zu wenig Gold',
      wood: t('why.wood') || 'Zu wenig Holz',
      stone: t('why.stone') || 'Zu wenig Stein',
      iron: t('why.iron') || 'Zu wenig Eisen',
    };
    for (const k of ['essence', 'food', 'gold', 'wood', 'stone', 'iron']) {
      if (cost[k] && !(s?.canAfford({ [k]: cost[k] }))) return labels[k];
    }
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
        const rest = {};
        for (const k of ['essence', 'food', 'gold', 'wood', 'stone', 'iron']) {
          if (cost[k]) rest[k] = cost[k];
        }
        if (Object.keys(rest).length) G.settlement.spendResources(rest);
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
    G.stats?.compute?.();
  }

  _change(c, why, cost, fn, look) {
    const next = clone(c);
    fn(next);
    norm(next);
    return this._offer(why, cost, () => { fn(c); norm(c); this.note(c); G.animals?.refresh?.(c.id, look); }, next);
  }

  // ------------------------------------------------------------------ 1) Wissen über eine Art
  knowledge(speciesId) {
    const lv = this.know(speciesId);
    return this._offer(lv >= 5 ? t('why.master') : null, KNOW_COST[lv + 1] || {}, () => {
      (this.state.species[speciesId] ||= {}).level = lv + 1;
      G.ui?.toast?.(t('msg.know', { name: G.t(`beasts.species.${speciesId}`), n: lv + 1 }), 3);
    });
  }

  // ------------------------------------------------------------------ 2) Schulung & Tier-Rarität verbessern
  trainCap(c) { return Math.min(TRAIN_MAX, 2 * this.know(speciesOf(c).id)); }
  train(c, stat) {
    const r = c.train[stat], cap = this.trainCap(c);
    const why = r >= TRAIN_MAX ? t('why.max') : r >= cap ? t('why.know', { n: Math.ceil((r + 1) / 2) }) : null;
    return this._change(c, why, { samples: r < 4 ? 1 : r < 7 ? 2 : 3, essence: 4 + r * 3 }, (x) => { x.train[stat]++; });
  }

  /** Rarität eines Tieres direkt im Forschungslabor verbessern (common -> magic -> rare -> legendary -> unique). */
  upgradeRarity(c) {
    const idx = RARITY_ORDER.indexOf(c.rarity || 'common');
    const nextRar = idx >= 0 && idx < RARITY_ORDER.length - 1 ? RARITY_ORDER[idx + 1] : null;
    const reqKnow = idx >= 3 ? 4 : idx >= 2 ? 3 : idx >= 1 ? 2 : 1;
    const spKnow = this.know(speciesOf(c).id);
    const why = !nextRar
      ? (t('why.rarity_max') || 'Höchste Rarität (Einzigartig) erreicht')
      : spKnow < reqKnow
        ? (t('why.need_know', { n: reqKnow }) || `Benötigt Artenwissen Stufe ${reqKnow}`)
        : null;
    const cost = nextRar ? (RARITY_UPGRADE_COST[nextRar] || {}) : {};
    const o = this._change(c, why, cost, (x) => {
      x.rarity = nextRar;
      if (nextRar === 'legendary' || nextRar === 'unique') x.tier = Math.max(x.tier || 1, nextRar === 'unique' ? 4 : 3);
    }, true);
    o.nextRarity = nextRar;
    return o;
  }

  coat(c, hex) { return this._change(c, (c.genetics.coatTint || null) === hex ? t('why.worn') : null, { essence: hex ? 5 : 0 }, (x) => { x.genetics.coatTint = hex; }, true); }

  // ------------------------------------------------------------------ 3) Mutationen am Tier & global erforschen/meistern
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

  /** Eine bestimmte Mutation eigenständig im Labor erforschen (auch ohne Träger-Tier). */
  studyMutation(mut) {
    const known = this.knownMut(mut);
    return this._offer(known ? (t('why.mut_known') || 'Mutation bereits erforscht') : null, { samples: 3, essence: 20, gold: 80 }, () => {
      this.state.known[mut] = true;
      G.ui?.toast?.(t('msg.mut_studied', { name: G.t(`beasts.mut.${mut}.name`) }), 3.5);
    });
  }

  /** Globale Meisterschaft einer Mutation verbessern (Rang I–V: +8% Mutationswirkung pro Rang auf allen Tieren). */
  improveMutationMastery(mut) {
    const rk = this.mutMastery(mut);
    const why = !this.knownMut(mut)
      ? (t('why.mut_first') || 'Mutation zuerst erforschen')
      : rk >= 5
        ? (t('why.mut_master_max') || 'Höchste Meisterschaft (V) erreicht')
        : null;
    const cost = { samples: 2 + rk, essence: 16 + rk * 14, gold: 90 + rk * 85 };
    return this._offer(why, cost, () => {
      this.state.mutMastery[mut] = rk + 1;
      for (const a of [G.animals?.activeMount, G.animals?.activePet]) if (a) a._sheet = null;
      G.ui?.toast?.(t('msg.mut_mastery', { name: G.t(`beasts.mut.${mut}.name`), n: rk + 1 }), 3.2);
    });
  }

  // ------------------------------------------------------------------ 4) Gezielte Zucht & Mutations-Vererbung
  /** Vorschau: Spannen der Anlagen, Chancen der Mutationen, gezielte Vererbung & Grad-Verbesserung. */
  forecast(a, b, catalyst, opts = {}) {
    const st = G.animals.breedingStatus(a, b, catalyst, opts), ga = norm(a).genetics, gb = norm(b).genetics;
    const span = (k) => { const x = ga[k], y = gb[k], lo = Math.min(x, y), hi = Math.max(x, y), w = (hi - lo) * 0.1, mid = (lo + hi) / 2; return [Math.max(0.75, mid - w - 0.06), Math.min(1.65, mid + w + 0.12)]; };
    const focusMut = opts.focusMut && (ga.mutations.includes(opts.focusMut) || gb.mutations.includes(opts.focusMut)) ? opts.focusMut : null;
    const boostGrade = !!(focusMut && opts.boostGrade);
    const muts = {};
    for (const [g, o] of [[ga, gb], [gb, ga]]) {
      for (const m of g.mutations) {
        muts[m] = m === focusMut ? 100 : (o.mutations.includes(m) ? 95 : 70);
      }
    }
    const mut = Math.min(45, (ga.mutability + gb.mutability) / 2 * (catalyst ? 110 : 45));
    const ks = Object.keys(muts), mixes = [];
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) mixes.push(MIXES[mixKey(ks[i], ks[j])]);
    return {
      ...st,
      focusMut,
      boostGrade,
      genes: { life: span('stamina'), speed: span('speed'), power: span('strength'), size: span('size') },
      muts,
      fresh: Math.round(mut),
      mixes,
      species: a.speciesId === b.speciesId ? [a.speciesId] : [a.speciesId, b.speciesId],
      rank: Math.max(Math.min(a.tier, b.tier), Math.min(st.tier, Math.max(a.tier, b.tier))),
      rankUp: st.tier > Math.max(a.tier, b.tier) ? 35 : 0,
      train: Object.fromEntries(STATS.map((s) => [s, Math.floor((a.train[s] + b.train[s]) / 4)])),
    };
  }

  // ------------------------------------------------------------------ 5) Begleiter erforschen & verbessern
  researchCompanion(nodeId) {
    const def = COMPANION_NODES.find((n) => n.id === nodeId);
    if (!def) return this._offer(t('why.unknown_branch') || 'Unbekannter Zweig', {}, () => false);
    const rk = this.compRank(nodeId);
    const nodeName = t(`companion.nodes.${nodeId}.name`) || def.name;
    return this._offer(rk >= def.max ? (t('why.max_level') || 'Maximale Stufe erreicht') : null, def.cost(rk), () => {
      this.state.companion[nodeId] = rk + 1;
      for (const a of [G.animals?.activeMount, G.animals?.activePet]) if (a) a._sheet = null;
      G.companion?._syncStats?.(false);
      G.ui?.toast?.(t('msg.companion', { name: nodeName, n: rk + 1 }), 3.2);
    });
  }

  // ------------------------------------------------------------------ 6) Gebäude & Siedlung erforschen
  researchBuilding(nodeId) {
    const def = BUILDING_NODES.find((n) => n.id === nodeId);
    if (!def) return this._offer(t('why.unknown_branch') || 'Unbekannter Zweig', {}, () => false);
    const rk = this.buildRank(nodeId);
    const nodeName = t(`buildings.nodes.${nodeId}.name`) || def.name;
    return this._offer(rk >= def.max ? (t('why.max_level') || 'Maximale Stufe erreicht') : null, def.cost(rk), () => {
      this.state.buildings[nodeId] = rk + 1;
      G.settlement?.updateMorale?.();
      G.events?.emit?.('settlement:changed', { research: nodeId, rank: rk + 1 });
      G.ui?.toast?.(t('msg.building', { name: nodeName, n: rk + 1 }), 3.2);
    });
  }

  // ------------------------------------------------------------------ 7) Waffen & Rüstungen verbessern
  researchForge(nodeId) {
    const def = FORGE_NODES.find((n) => n.id === nodeId);
    if (!def) return this._offer(t('why.unknown_branch') || 'Unbekannter Zweig', {}, () => false);
    const rk = this.forgeRank(nodeId);
    const nodeName = t(`forge.nodes.${nodeId}.name`) || def.name;
    return this._offer(rk >= def.max ? (t('why.max_level') || 'Maximale Stufe erreicht') : null, def.cost(rk), () => {
      this.state.forge[nodeId] = rk + 1;
      G.ui?.toast?.(t('msg.forge', { name: nodeName, n: rk + 1 }), 3.2);
    });
  }

  /** Beliebige Waffe oder Rüstung (angelegt oder aus der Tasche) direkt härten (+1 bis +10). */
  temperItem(item, slotHint = null) {
    if (!item) return this._offer(t('why.no_equip') || 'Kein Gegenstand angelegt', {}, () => false);
    const slot = slotHint || item.slot || 'weapon';
    const cur = Math.max(0, Math.min(TEMPER_MAX, item.temper || 0));
    const isWeapon = slot === 'weapon' || item.dmgMin != null;
    const cost = {
      iron: 6 + cur * 5,
      essence: 8 + cur * 8,
      gold: 75 + cur * 85,
      ...(cur >= 5 ? { samples: cur - 3 } : {}),
    };
    const slotLabel = t(`forge.slots.${slot}`) || EQUIP_SLOT_LABELS[slot] || slot;
    return this._offer(cur >= TEMPER_MAX ? (t('why.temper_max', { max: TEMPER_MAX }) || `Maximale Härtung (+${TEMPER_MAX}) erreicht`) : null, cost, () => {
      item.temper = cur + 1;
      G.events?.emit?.('inventory:changed', { slot, item });
      G.ui?.toast?.(t(isWeapon ? 'msg.sharpened' : 'msg.tempered', { name: item.name || slotLabel, n: item.temper }), 3.2);
    });
  }

  /** Angelegte Waffe oder Rüstung direkt härten (+1 bis +10, live in itemStats.js & G.stats). */
  temperEquipped(slot) {
    const eq = G.character?.equipment || {};
    return this.temperItem(eq[slot], slot);
  }

  // ------------------------------------------------------------------ 8) Zauber erforschen & verbessern
  researchSpell(skillId) {
    const cls = G.player?.cls || G.character?.cls || 'ironclad';
    const list = SKILLS[cls] || [];
    const sk = list.find((s) => s.id === skillId);
    if (!sk) return this._offer(t('why.unknown_spell') || 'Unbekannter Zauber', {}, () => false);
    const rk = this.spellRank(skillId);
    const cost = { essence: 14 + rk * 12, samples: rk >= 2 ? rk : 0, gold: 80 + rk * 75 };
    return this._offer(rk >= 5 ? (t('why.spell_max') || 'Meistergrad (V) erreicht') : null, cost, () => {
      this.state.spells[skillId] = rk + 1;
      G.ui?.toast?.(t('msg.spell', { name: G.t?.(`skills.${skillId}.name`) || sk.name, n: rk + 1 }), 3.5);
    });
  }

  researchSpellGlobal(nodeId) {
    const def = SPELL_GLOBAL_NODES.find((n) => n.id === nodeId);
    if (!def) return this._offer(t('why.unknown_branch') || 'Unbekannter Zweig', {}, () => false);
    const rk = this.spellGlobalRank(nodeId);
    const nodeName = t(`spells.nodes.${nodeId}.name`) || def.name;
    return this._offer(rk >= def.max ? (t('why.max_level') || 'Maximale Stufe erreicht') : null, def.cost(rk), () => {
      this.state.spellGlobal[nodeId] = rk + 1;
      G.ui?.toast?.(t('msg.spell_global', { name: nodeName, n: rk + 1 }), 3.2);
    });
  }

  // ------------------------------------------------------------------ 9) Vaelith-Magie erforschen & aktiv nutzen
  researchVaelith(threadId) {
    const th = VAELITH_THREADS.find((x) => x.id === threadId);
    if (!th) return this._offer(t('why.unknown_thread') || 'Unbekannter Vaelith-Faden', {}, () => false);
    const rk = this.vaelithRank(threadId);
    const cost = { samples: 1 + rk, essence: 20 + rk * 18, gold: 100 + rk * 110 };
    const thName = t(`vaelith.threads.${threadId}.name`) || th.name;
    return this._offer(rk >= th.max ? (t('why.thread_max') || 'Faden vollständig entschlüsselt (V)') : null, cost, () => {
      this.state.vaelith[threadId] = rk + 1;
      G.ui?.toast?.(t('msg.vaelith', { name: thName, n: rk + 1 }), 3.5);
    });
  }

  /** Aktiver Vaelith-Ritus: nutzt den erforschten Faden als echten 10-Minuten-Buff auf dem Helden. */
  invokeVaelithRite(threadId) {
    const th = VAELITH_THREADS.find((x) => x.id === threadId);
    if (!th) return this._offer(t('why.unknown_rite') || 'Unbekannter Ritus', {}, () => false);
    const rk = this.vaelithRank(threadId);
    const riteName = t(`vaelith.threads.${threadId}.rite`) || th.riteName;
    return this._offer(rk < 1 ? (t('why.need_thread1') || 'Zuerst Stufe I dieses Fadens erforschen') : null, th.riteCost, () => {
      const stats = th.riteBuff(rk);
      G.stats?.addBuff?.({
        id: `vaelith_${th.id}`,
        name: `${riteName} (${rk})`,
        icon: th.icon,
        stats,
        dur: 600,
      });
      const p = G.player;
      if (p?.pos) {
        G.fx?.ring?.(p.pos.x, p.pos.z, parseInt(th.color.slice(1), 16) || 0x63ecd2, 3.8, 0.75, { startRadius: 0.4, thickness: 0.35, intensity: 1.8 });
        G.fx?.burst?.('beam_sparkle', p.pos.x, 1.1, p.pos.z, { count: 22, color: parseInt(th.color.slice(1), 16) || 0x63ecd2 });
      }
      G.audio?.play?.('skill_teleport');
      G.ui?.toast?.(t('msg.vaelith_rite', { icon: th.icon, name: riteName }), 4.0);
    });
  }

  activeVaelithBuff(threadId) {
    return (G.stats?.buffs || []).find((b) => b.id === `vaelith_${threadId}`) || null;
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
