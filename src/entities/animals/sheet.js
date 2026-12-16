// Wertekern der eigenen Tiere. Eine Rechnung für alles: was Bestiarium und Forschung anzeigen, ist genau das, was
// Animal, AnimalManager und powers.js im Spiel benutzen.
//   sheet(tier, {ride}) → {life, power, speed, energy, regen, armor, guard, parts, …}
//   norm(tier)          fehlende Felder ergänzen (auch bei Tieren aus alten Spielständen)
//   vitals(tier)        Leben als Anteil, erholt sich mit der Zeit auch im Stall
import { G } from '../../core/G.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS } from './defs.js';
import { getMountEquipmentStats, getPetEquipmentStats } from './mountEquipment.js';

export const STATS = ['life', 'speed', 'energy', 'power'];
export const MUTS = ['shadow', 'frost', 'ember', 'crystal', 'titan'];
export const MUT_COLOR = { shadow: '#b36bff', frost: '#6fd0ff', ember: '#ff7a2e', crystal: '#3fe6bd', titan: '#ffc04a' };
export const GRADES = ['', 'I', 'II', 'III', 'IV', 'V'];
export const TRAIN_MAX = 10;
/** Stärke eines Grades: Grad V wirkt viermal so stark wie Grad I. */
export const GRADE_K = [0, 1, 1.6, 2.3, 3.1, 4];

/** Werte je Stärkeeinheit in Prozent; armor und guard in Prozentpunkten, size in Prozent Körpergröße. */
const MUT_STATS = {
  shadow: { power: 7, speed: 2.5 },
  frost: { life: 5, regen: 8 },
  ember: { power: 9 },
  crystal: { life: 4, armor: 4.5 },
  titan: { life: 9, power: 4, speed: -1.5, size: 9 },
};

/** {power, speed, …} eines Grades, gerundet für die Anzeige. */
export const mutStats = (m, g) => { const o = { slow: 0 }; for (const s in MUT_STATS[m]) o[s] = Math.round(MUT_STATS[m][s] * GRADE_K[g]); o.slow = -Math.min(0, o.speed || 0); return o; };
/** Wucht der Kraft eines Begleiters in Prozent seines Bisses. */
const PET_HIT = { shadow: [180, 45], frost: [70, 25], ember: [80, 30], crystal: [60, 20], titan: [90, 30] };
export const petHit = (m, g) => Math.round(PET_HIT[m][0] + PET_HIT[m][1] * GRADE_K[g]);
/** Wirkung beim Antritt: s unverwundbar, % langsamer, % Brand je s, % Schild, s betäubt. */
export const rideFx = (m, g) => ({ shadow: 0.5 + 0.16 * g, frost: 12 + 8 * GRADE_K[g], ember: 14 * GRADE_K[g], crystal: 8 + 4 * GRADE_K[g], titan: 0.4 + 0.2 * GRADE_K[g] }[m]);

/** Mischformen: zwei Mutationen zusammen ergeben eine dritte Eigenschaft. flag: Wirkung in powers.js. */
export const MIXES = {
  'ember+shadow': { id: 'blackfire', flag: 'explode', stats: { power: 10 } },
  'frost+shadow': { id: 'rimewraith', flag: 'fear', stats: { armor: 8 } },
  'crystal+shadow': { id: 'nightquartz', flag: 'shield', stats: { speed: 5 } },
  'shadow+titan': { id: 'gravecolossus', flag: 'leech', stats: { power: 8 } },
  'ember+frost': { id: 'steamheart', flag: 'steam', stats: { regen: 40 } },
  'crystal+ember': { id: 'emberglass', flag: 'burnThorns', stats: { armor: 6 } },
  'ember+titan': { id: 'volcano', flag: 'magma', stats: { life: 8 } },
  'crystal+frost': { id: 'icediamond', flag: 'chillThorns', stats: { life: 8 } },
  'frost+titan': { id: 'glacier', flag: 'deepfreeze', stats: { life: 12 } },
  'crystal+titan': { id: 'mountainheart', flag: 'bulwark', stats: { life: 10, armor: 8 } },
};
export const mixKey = (a, b) => [a, b].sort().join('+');
export const mixOf = (c) => { const m = c?.genetics?.mutations || []; return m.length > 1 ? MIXES[mixKey(m[0], m[1])] || null : null; };

const RARITY_K = { common: 1, magic: 1.06, rare: 1.13, legendary: 1.22, unique: 1.32 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const speciesOf = (c) => ANIMAL_SPECIES[c?.speciesId || c?.species?.id] || ANIMAL_SPECIES.horse;
export const roleOf = (c) => { const s = speciesOf(c); return s.rideable ? 'mount' : s.petable ? 'pet' : 'herd'; };
export const bondLevel = (c) => Math.min(5, Math.floor((c?.bond || 0) / 100));
export const gradeOf = (c, mut) => (c?.genetics?.mutations?.includes(mut) ? clamp(Math.round(c.genetics.mutLv?.[mut] || 1), 1, 5) : 0);
export const strainOf = (c) => (c?.genetics?.mutations || []).reduce((n, m) => n + gradeOf(c, m), 0);
export const isFed = (c) => (c?.fedUntil || 0) > Date.now();

export const DEFAULT_SET = {
  mount: { sprint: true, spare: true, overflow: false, after: 'follow' },
  pet: { mood: 'hunt', loot: 'all', power: true, heel: 'near', retreat: 25 },
  herd: {},
};

/** Fehlende Felder ergänzen. Tiere aus alten Spielständen behalten ihre Mutationen mit Grad III und ihre Bindung. */
export function norm(c) {
  if (!c) return c;
  const g = c.genetics && typeof c.genetics === 'object' ? c.genetics : (c.genetics = {});
  for (const k of ['size', 'speed', 'strength', 'stamina']) g[k] = num(g[k], 1);
  g.mutability = num(g.mutability, 0.25);
  g.generation = num(g.generation, 1);
  g.mutations = Array.isArray(g.mutations) ? g.mutations.filter((m, i, a) => MUTS.includes(m) && a.indexOf(m) === i).slice(0, 2) : [];
  const old = !g.mutLv;
  g.mutLv ||= {};
  for (const m of g.mutations) if (!(g.mutLv[m] >= 1)) g.mutLv[m] = old ? 3 : 1;
  for (const m of Object.keys(g.mutLv)) if (!g.mutations.includes(m)) delete g.mutLv[m];
  if (!c.train) c.train = {};
  for (const s of STATS) c.train[s] = clamp(Math.round(num(c.train[s], 0)), 0, TRAIN_MAX);
  if (typeof c.bond !== 'number') { const b = G.character?.bestiary?.care?.[c.id]?.bond; c.bond = Math.round(clamp((num(b, 1) - 1) * 100, 0, 400)); }
  if (typeof c.hp !== 'number') { c.hp = 1; c.hpAt = Date.now(); }
  c.fedUntil = num(c.fedUntil, 0);
  c.tier = clamp(Math.round(num(c.tier, 1)), 1, 5);
  if (!RARITY_K[c.rarity]) c.rarity = 'common';
  if (!c.set || typeof c.set !== 'object') c.set = {};
  const d = DEFAULT_SET[roleOf(c)];
  for (const k in d) if (c.set[k] === undefined) c.set[k] = d[k];
  return c;
}

/** Reittempo läuft weich gegen das 4,6-fache: darüber käme das Laden der Welt nicht mehr hinterher. */
const softSpeed = (x) => (x <= 2.4 ? x : 2.4 + 2.2 * (1 - Math.exp(-(x - 2.4) / 2.2)));

const hero = () => {
  const p = G.player;
  let hit = 12;
  try { hit = G.combat?.weaponAvg?.(p, 100) || 12; } catch (e) { /* noch kein Kampfsystem */ }
  return { hp: p?.maxHp || 120, hit, speed: p?.stats?.moveSpeed || 5 };
};

/**
 * Alle wirksamen Werte eines Tieres. parts[wert] = [{k, p}]: woher der Wert kommt (p in Prozent), für die Aufschlüsselung.
 * gear: Ausrüstung seiner Rolle; ohne Angabe die getragene.
 */
export function sheet(c, opts = {}) {
  norm(c);
  const sp = speciesOf(c), role = roleOf(c), g = c.genetics, H = opts.hero || hero();
  const gear = opts.gear === null ? {} : role === 'mount' ? getMountEquipmentStats(opts.gear || G.animals?.getMountEquipment?.() || {}) : role === 'pet' ? getPetEquipmentStats(opts.gear || G.animals?.getPetEquipment?.() || {}) : {};
  const bond = bondLevel(c), fed = isFed(c), mix = mixOf(c), m = {};
  const labRef = G.animals?.lab || null;
  for (const id of g.mutations) {
    const masteryMul = labRef?.mutMasteryMul ? labRef.mutMasteryMul(id) : 1;
    const k = GRADE_K[gradeOf(c, id)] * masteryMul;
    for (const s in MUT_STATS[id]) m[s] = (m[s] || 0) + MUT_STATS[id][s] * k;
  }
  const compB = role === 'pet' && labRef?.companionBonus ? labRef.companionBonus() : {};
  const mx = mix?.stats || {};
  const parts = { life: [], speed: [], energy: [], power: [], armor: [] };
  const mul = (stat, list) => {
    let v = 1;
    for (const [k, p] of list) { if (!p) continue; v *= 1 + p / 100; parts[stat].push({ k, p }); }
    return v;
  };
  const tier = c.tier - 1, rar = (RARITY_K[c.rarity] - 1) * 100, gene = (v) => (v - 1) * 100;
  const life = mul('life', [['tier', tier * 12], ['rarity', rar], ['genes', gene(g.stamina * (0.65 + 0.35 * g.size))], ['train', c.train.life * 3], ['mutation', m.life], ['mix', mx.life], ['bond', bond * 2], ['gear', (gear.lifePct || 0) + (gear.armorBonus || 0) / 2], ['fed', fed ? 5 : 0], ['train', compB.lifePct || 0]]);
  const power = mul('power', [['tier', tier * 12], ['rarity', rar], ['genes', gene(g.strength)], ['train', c.train.power * 3], ['mutation', m.power], ['mix', mx.power], ['bond', bond * 2], ['gear', gear.powerPct], ['train', compB.dmgPct || 0]]);
  const energy = mul('energy', [['tier', (ANIMAL_TIERS[c.tier]?.staminaBonus || 0) / 2], ['genes', gene(g.stamina)], ['train', c.train.energy * 4], ['bond', bond * 2], ['gear', gear.staminaBonus]]);
  const quick = mul('speed', [['tier', (ANIMAL_TIERS[c.tier]?.speedBonus || 0) * 100], ['rarity', ((ANIMAL_RARITIES[c.rarity]?.speedMul || 1) - 1) * 100], ['genes', gene(g.speed)], ['train', c.train.speed * 1.5], ['mutation', m.speed], ['mix', mx.speed], ['gear', gear.speedBonusPct]]);
  const S = { role, parts, mix, fed, bond, gear, size: g.size * (1 + (m.size || 0) / 100) };
  S.energy = Math.round(100 * energy);
  S.regen = 7 * (1 + ((m.regen || 0) + (mx.regen || 0) + (gear.sprintRechargePct || 0) + (fed ? 15 : 0) + (compB.energyRegenPct || 0)) / 100);
  const armor = (m.armor || 0) + (mx.armor || 0) + (compB.armorPct || 0), worn = gear.armorPct || 0;
  if (armor) parts.armor.push({ k: 'mutation', p: armor });
  if (role === 'mount') {
    S.life = Math.max(1, Math.round(H.hp * 0.8 * (sp.baseHp / 220) * life));
    S.rideMul = softSpeed((sp.mountSpeedMul || 1.5) * quick);
    S.speedPct = Math.round((S.rideMul - 1) * 100);
    S.speed = H.speed * S.rideMul;
    S.powerPct = 45 * ((sp.damage || 22) / 28) * power;
    S.guard = clamp(25 + (gear.dmgReductionPct || 0) + armor * 0.6 + (mix?.flag === 'bulwark' ? 8 : 0), 0, 70);
    S.armor = clamp(15 + (gear.armorBonus || 0) / 5 + armor, 0, 70);
    if (gear.dmgReductionPct) parts.armor.push({ k: 'gear', p: gear.dmgReductionPct });
  } else {
    S.life = Math.max(1, Math.round(H.hp * 0.85 * (sp.baseHp / 160) * life));
    S.speedMul = clamp(quick, 0.8, 1.9);
    S.speed = (sp.runSpeed || 8) * S.speedMul;
    S.speedPct = Math.round((S.speedMul - 1) * 100);
    S.powerPct = 38 * ((sp.damage || 8) / 28) * power;
    S.armor = clamp(22 + tier * 4 + armor + worn, 0, 75);
    S.guard = 0;
    if (worn) parts.armor.push({ k: 'gear', p: worn });
    S.lootRange = 16 + (gear.lootRange || 0) + (compB.lootRange || 0);
  }
  S.power = Math.max(1, Math.round(H.hit * S.powerPct / 100));
  S.rating = Math.round(40 * (life + power + energy * 0.6 + Math.min(quick, 4) * 0.8) + strainOf(c) * 6);
  return S;
}

/** Lebensanteil jetzt. Verletzte Tiere heilen von selbst, satte doppelt so schnell. */
const HEAL_PER_S = 0.006;
export function vitals(c) {
  const now = Date.now(), s = Math.max(0, (now - (c.hpAt || now)) / 1000);
  if (s > 0) {
    const fedS = clamp(((c.fedUntil || 0) - (c.hpAt || now)) / 1000, 0, s);
    c.hp = clamp((c.hp ?? 1) + (s + fedS) * HEAL_PER_S * (1 + bondLevel(c) * 0.1), 0, 1);
  }
  c.hpAt = now;
  return c.hp;
}
/** Sekunden, bis das Tier wieder auf den Anteil f erholt ist. */
export const healTime = (c, f = 1) => Math.max(0, Math.ceil((f - vitals(c)) / (HEAL_PER_S * (isFed(c) ? 2 : 1) * (1 + bondLevel(c) * 0.1))));
/** Ab diesem Anteil lässt sich ein erschöpftes Tier wieder rufen. */
export const READY_AT = 0.25;
