// Creature Genetics, Phenotype Tinting, and Mutation System for Emberwild.
// Implements Meilenstein 5: "The Wild & The Blade" — Breeding, Gene Inheritance & Fantastic Mutations.
import * as THREE from 'three';
import { G } from '../../core/G.js';

export const MUTATION_DEFS = {
  shadow: {
    id: 'shadow',
    name: 'Schatten-Mutation',
    icon: '🔮',
    colorHex: 0x8833cc,
    tintRgb: [0.65, 0.45, 0.95],
    desc: '+40% Kampfkraft & Chance auf Schatten-Teleport hinter Gegner.',
    statMods: { damageMul: 1.4, speedMul: 1.15 },
    particleColor: 0x9922ee,
  },
  frost: {
    id: 'frost',
    name: 'Frost-Mutation',
    icon: '❄️',
    colorHex: 0x55ccff,
    tintRgb: [0.6, 0.9, 1.0],
    desc: 'Eisige Aura: Verlangsamt nahe Feinde um 35% und friert Angreifer ein.',
    statMods: { hpMul: 1.25, slowPct: 35 },
    particleColor: 0x88e5ff,
  },
  ember: {
    id: 'ember',
    name: 'Glut-Mutation',
    icon: '🔥',
    colorHex: 0xff6622,
    tintRgb: [1.0, 0.65, 0.4],
    desc: 'Brennt vor Aschefeuer: Verbrennt Feinde bei Treffern kontinuierlich.',
    statMods: { damageMul: 1.3, burnDps: 18 },
    particleColor: 0xff7722,
  },
  crystal: {
    id: 'crystal',
    name: 'Kristall-Panzer',
    icon: '💎',
    colorHex: 0x33eebb,
    tintRgb: [0.7, 1.0, 0.85],
    desc: 'Verhärtetes Quarz-Fell: +50% Rüstung & generiert beim Ernten Erze.',
    statMods: { hpMul: 1.5, armorPct: 40 },
    particleColor: 0x55ffdd,
  },
  titan: {
    id: 'titan',
    name: 'Riesenwuchs (Titan)',
    icon: '⚡',
    colorHex: 0xf5b042,
    tintRgb: [1.0, 0.95, 0.7],
    desc: 'Kolossale Statur: +40% Körpergröße, wuchtige Ramm-Wucht und +50% Leben.',
    statMods: { sizeMul: 1.4, hpMul: 1.5, damageMul: 1.2 },
    particleColor: 0xffd700,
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

    // Visual tinting
    this.coatTint = opts.coatTint || null; // e.g. '#994422' or hex
    this.customName = opts.customName || null;
  }

  /** Calculate overall combat power rating (Score 50 - 300+). */
  get rating() {
    const base = (this.size * 25) + (this.speed * 25) + (this.strength * 30) + (this.stamina * 20);
    const mutBonus = this.mutations.length * 40;
    return Math.round(base + mutBonus);
  }

  /** Apply this genetic profile to an active 3D Animal entity. */
  applyToAnimal(animal) {
    if (!animal || !animal.root) return;

    // 1. Physical Scale adjustment
    let effSize = this.size;
    if (this.mutations.includes('titan')) effSize *= 1.4;
    const baseScale = (animal.species?.scale || 0.5) * effSize;
    animal.root.scale.set(baseScale, baseScale, baseScale);

    // 2. Adjust stats
    animal.speed = (animal.species?.speed || 3.0) * this.speed;
    animal.maxHp = Math.round((animal.species?.baseHp || 150) * this.stamina);
    animal.hp = animal.maxHp;
    if (animal.damage) {
      animal.damage = Math.round(animal.damage * this.strength);
    }

    // Apply mutation stat modifiers
    for (const mutId of this.mutations) {
      const def = MUTATION_DEFS[mutId];
      if (def?.statMods) {
        if (def.statMods.damageMul && animal.damage) animal.damage = Math.round(animal.damage * def.statMods.damageMul);
        if (def.statMods.hpMul) {
          animal.maxHp = Math.round(animal.maxHp * def.statMods.hpMul);
          animal.hp = animal.maxHp;
        }
      }
    }

    // 3. Phenotype Material Tinting
    const tintColor = this.getPhenotypeColor();
    if (tintColor) {
      animal.root.traverse((o) => {
        if (o.isMesh && o.material) {
          if (Array.isArray(o.material)) {
            o.material = o.material.map(m => m.clone());
            o.material.forEach(m => m.color?.multiply(tintColor));
          } else {
            o.material = o.material.clone();
            o.material.color?.multiply(tintColor);
          }
        }
      });
    }

    // 4. Attach 3D Visual Aura for Mutations (Flames, Ice Crystals, Dark Smoke, Shimmer)
    if (this.mutations.length > 0) {
      this._attachAuraParticles(animal);
    }
  }

  getPhenotypeColor() {
    if (this.mutations.includes('shadow')) return new THREE.Color(0.55, 0.35, 0.85);
    if (this.mutations.includes('frost')) return new THREE.Color(0.65, 0.9, 1.1);
    if (this.mutations.includes('ember')) return new THREE.Color(1.15, 0.7, 0.4);
    if (this.mutations.includes('crystal')) return new THREE.Color(0.7, 1.1, 0.95);
    if (this.mutations.includes('titan')) return new THREE.Color(1.1, 1.0, 0.8);
    if (this.coatTint) return new THREE.Color(this.coatTint);
    return null;
  }

  _attachAuraParticles(animal) {
    if (!animal.root) return;
    const auraGroup = new THREE.Group();
    auraGroup.name = 'mutation_aura';

    const pCount = 16;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(pCount * 3);
    const colors = new Float32Array(pCount * 3);

    const mainMut = this.mutations[0];
    const def = MUTATION_DEFS[mainMut] || MUTATION_DEFS.shadow;
    const col = new THREE.Color(def.particleColor || 0xffaa00);

    for (let i = 0; i < pCount; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 1.6;
      positions[i * 3 + 1] = Math.random() * 1.8 + 0.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
      colors[i * 3 + 0] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.18,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    auraGroup.add(points);
    animal.root.add(auraGroup);

    // Save animate hook on animal
    animal._auraPoints = points;
    animal._auraDef = def;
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
      coatTint: this.coatTint,
      customName: this.customName,
    };
  }

  static fromJSON(data = {}) {
    return new CreatureGenetics(data);
  }
}

/**
 * Cross-breeds two parent genetics into a newborn offspring.
 * Implements Mendelian inheritance with slight genetic drift and mutation chances.
 */
export function breedCreatures(parentA, parentB, opts = {}) {
  const genA = parentA.genetics || new CreatureGenetics();
  const genB = parentB.genetics || new CreatureGenetics();

  const nextGen = Math.max(genA.generation, genB.generation) + 1;

  // Inherit quantitative traits with small genetic variance (drift +- 10%)
  const blendTrait = (vA, vB, min = 0.75, max = 1.6) => {
    const weight = 0.4 + Math.random() * 0.2;
    const avg = vA * weight + vB * (1 - weight);
    const drift = (Math.random() * 0.2 - 0.08); // Slight positive breeding drift
    return Math.max(min, Math.min(max, avg + drift));
  };

  const childSize = blendTrait(genA.size, genB.size, 0.75, 1.45);
  const childSpeed = blendTrait(genA.speed, genB.speed, 0.85, 1.55);
  const childStrength = blendTrait(genA.strength, genB.strength, 0.85, 1.65);
  const childStamina = blendTrait(genA.stamina, genB.stamina, 0.85, 1.6);
  const childMutability = blendTrait(genA.mutability, genB.mutability, 0.15, 0.65);

  // Inherit existing parent mutations
  const childMutations = new Set();
  for (const m of [...genA.mutations, ...genB.mutations]) {
    if (Math.random() < 0.65) childMutations.add(m); // 65% chance to pass down
  }

  // Roll for spontaneous fantastic mutation (boosted by mutability & essence)
  const mutationRoll = Math.random();
  const mutationThreshold = childMutability * (opts.catalystEssence ? 1.4 : 0.85);

  let newMutationDiscovered = null;
  if (mutationRoll < mutationThreshold && childMutations.size < 2) {
    const allMutKeys = Object.keys(MUTATION_DEFS);
    const candidates = allMutKeys.filter(k => !childMutations.has(k));
    if (candidates.length > 0) {
      newMutationDiscovered = candidates[Math.floor(Math.random() * candidates.length)];
      childMutations.add(newMutationDiscovered);
    }
  }

  const childGenetics = new CreatureGenetics({
    generation: nextGen,
    parents: [parentA.name || parentA.species?.name || 'Elter A', parentB.name || parentB.species?.name || 'Elter B'],
    size: childSize,
    speed: childSpeed,
    strength: childStrength,
    stamina: childStamina,
    mutability: childMutability,
    mutations: Array.from(childMutations),
  });

  return {
    genetics: childGenetics,
    newMutation: newMutationDiscovered,
  };
}

