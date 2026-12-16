// Creature Genetics, Phenotype Tinting, and Mutation System for Emberwild.
// Implements Meilenstein 5: "The Wild & The Blade" — Breeding, Gene Inheritance & Fantastic Mutations.
import * as THREE from 'three';

export const MUTATION_DEFS = {
  shadow: {
    id: 'shadow',
    name: 'Schatten-Mutation',
    icon: '🔮',
    colorHex: 0x8833cc,
    tintRgb: [0.65, 0.45, 0.95],
  },
  frost: {
    id: 'frost',
    name: 'Frost-Mutation',
    icon: '❄️',
    colorHex: 0x55ccff,
    tintRgb: [0.6, 0.9, 1.0],
  },
  ember: {
    id: 'ember',
    name: 'Glut-Mutation',
    icon: '🔥',
    colorHex: 0xff6622,
    tintRgb: [1.0, 0.65, 0.4],
  },
  crystal: {
    id: 'crystal',
    name: 'Kristall-Panzer',
    icon: '💎',
    colorHex: 0x33eebb,
    tintRgb: [0.7, 1.0, 0.85],
  },
  titan: {
    id: 'titan',
    name: 'Riesenwuchs (Titan)',
    icon: '⚡',
    colorHex: 0xf5b042,
    tintRgb: [1.0, 0.95, 0.7],
  },
};

export class CreatureGenetics {
  constructor(opts = {}) {
    this.generation = opts.generation || 1;
    this.parents = opts.parents || [];
    
    // Core traits (0.75 - 1.5 scale)
    this.size = opts.size !== undefined ? opts.size : 1.0;
    this.speed = opts.speed !== undefined ? opts.speed : 1.0;
    this.strength = opts.strength !== undefined ? opts.strength : 1.0;
    this.stamina = opts.stamina !== undefined ? opts.stamina : 1.0;
    this.mutability = opts.mutability !== undefined ? opts.mutability : 0.25;

    // Active mutations (array of IDs)
    this.mutations = Array.isArray(opts.mutations) ? [...opts.mutations] : [];
    this.mutLv = { ...(opts.mutLv || {}) };       // Grad je Mutation, 1 bis 5

    // Visual tinting
    this.coatTint = opts.coatTint || null; // e.g. '#994422' or hex
    this.customName = opts.customName || null;
  }

  /** Größe und Fellfarbe am 3D-Tier. Die Kampfwerte rechnet sheet.js. */
  applyToAnimal(animal) {
    if (!animal?.root) return;
    const rawSize = (animal.creature || animal.isPet || animal.isMount)
      ? animal.stats().size
      : this.size * (this.mutations.includes('titan') ? 1.18 : 1);
    // Gezüchtete Jungtiere wachsen sichtbar heran (78% -> 100%), statt sofort ausgewachsen riesig zu wirken
    let growK = 1;
    if (animal.creature?.bornAt) {
      const elapsed = Math.max(0, Date.now() - animal.creature.bornAt);
      const frac = Math.min(1, elapsed / (30 * 60e3));
      growK = 0.78 + 0.22 * frac;
    }
    const cappedSize = Math.min(1.42, rawSize);
    const k = (animal.species?.scale || 0.5) * cappedSize * growK;
    animal.root.scale.set(k, k, k);
    animal.speed = (animal.species?.speed || 3.0) * this.speed;
    animal.maxHp = Math.round((animal.species?.baseHp || 150) * this.stamina);
    animal.hp = animal.maxHp;
    const tint = this.getPhenotypeColor();
    if (tint) animal.root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const dye = (m) => { const c = m.clone(); c.color?.multiply(tint); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(dye) : dye(o.material);
    });
  }

  getPhenotypeColor() {
    // Tiere behalten ihre natürliche Fell-/Hautfarbe; magische Affinitäten zeigen sich über die eingebetteten Leuchtadern in aura.js
    if (this.coatTint) return new THREE.Color(this.coatTint);
    return null;
  }

  toJSON() {
    return {
      generation: this.generation,
      parents: this.parents,
      size: Number(this.size.toFixed(2)),
      speed: Number(this.speed.toFixed(2)),
      strength: Number(this.strength.toFixed(2)),
      stamina: Number(this.stamina.toFixed(2)),
      mutability: Number(this.mutability.toFixed(2)),
      mutations: [...this.mutations],
      mutLv: { ...this.mutLv },
      coatTint: this.coatTint,
      customName: this.customName,
    };
  }

  static fromJSON(data = {}) {
    return new CreatureGenetics(data);
  }
}

/**
 * Kreuzt zwei Tiere. Anlagen mischen sich mit leichtem Aufwärtstrend; Mutationen eines Elternteils gehen mit 70 % über,
 * tragen sie beide, mit 95 %. Mit focusMut wird eine gewählte Eltern-Mutation zu 100 % vererbt (und mit boostGrade um +1 verbessert).
 * fresh: Chance in Prozent auf eine neue Mutation. Die Zahlen zeigt lab.forecast() vorher an.
 */
export function breedCreatures(parentA, parentB, { fresh = 10, focusMut = null, boostGrade = false } = {}) {
  const a = parentA.genetics, b = parentB.genetics;
  const blend = (k, min, max) => { const w = 0.4 + Math.random() * 0.2; return Math.max(min, Math.min(max, a[k] * w + b[k] * (1 - w) - 0.06 + Math.random() * 0.18)); };
  const rawPool = [...new Set([...a.mutations, ...b.mutations])].sort(() => Math.random() - 0.5);
  // Gewählte Fokus-Mutation zuerst garantieren
  const pool = focusMut && rawPool.includes(focusMut)
    ? [focusMut, ...rawPool.filter((x) => x !== focusMut)]
    : rawPool;
  const mutations = [], mutLv = {};
  for (const m of pool) {
    const ia = a.mutations.includes(m), ib = b.mutations.includes(m);
    const isFocus = m === focusMut;
    if (mutations.length >= 2 || (!isFocus && Math.random() >= (ia && ib ? 0.95 : 0.7))) continue;
    const g = Math.max(ia ? a.mutLv?.[m] || 1 : 0, ib ? b.mutLv?.[m] || 1 : 0);
    mutations.push(m);
    if (isFocus) {
      mutLv[m] = Math.min(5, Math.max(1, boostGrade ? g + 1 : g));
    } else {
      mutLv[m] = Math.max(1, ia && ib ? g : g - 1);
    }
  }
  let newMutation = null;
  if (mutations.length < 2 && Math.random() * 100 < fresh) {
    const left = Object.keys(MUTATION_DEFS).filter((m) => !pool.includes(m));
    newMutation = left[(Math.random() * left.length) | 0] || null;
    if (newMutation) { mutations.push(newMutation); mutLv[newMutation] = 1; }
  }
  const genetics = new CreatureGenetics({
    generation: Math.max(a.generation, b.generation) + 1, parents: [parentA.name, parentB.name],
    size: blend('size', 0.75, 1.3), speed: blend('speed', 0.75, 1.65), strength: blend('strength', 0.75, 1.65), stamina: blend('stamina', 0.75, 1.65),
    mutability: blend('mutability', 0.15, 0.65), mutations, mutLv, coatTint: Math.random() < 0.5 ? a.coatTint : b.coatTint,
  });
  return { genetics, newMutation };
}

/** Anlagen eines Wildtiers: jedes ist ein wenig anders, seltene tragen manchmal schon eine Mutation. */
export function wildGenetics(tier = 1, rarity = 'common', name = '') {
  const r = () => 0.88 + Math.random() * 0.26 + (tier - 1) * 0.015, g = { size: 0.93 + Math.random() * 0.16, speed: r(), strength: r(), stamina: r(), mutability: 0.15 + Math.random() * 0.25, mutations: [], mutLv: {} };
  const p = { common: 0.03, magic: 0.07, rare: 0.12, legendary: 0.3, unique: 0.5 }[rarity] || 0.03;
  const hint = /schatten|shadow/i.test(name) ? 'shadow' : /glut|ember/i.test(name) ? 'ember' : null, all = Object.keys(MUTATION_DEFS);
  if (Math.random() < (hint ? p + 0.25 : p)) { const m = hint || all[(Math.random() * all.length) | 0]; g.mutations.push(m); g.mutLv[m] = Math.max(1, Math.min(3, tier - 1)); }
  return new CreatureGenetics(g);
}
