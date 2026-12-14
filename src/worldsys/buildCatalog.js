// Ordnung des Baukatalogs: Abteilungen und Gruppen nach dem Zweck eines Bauwerks, dazu Suche, Sperren und Wirkungen.
//
// Das Feld `category` eines Bauplans bleibt davon unberührt: daran hängen Freischaltungen (core/unlocks.js) und Bauregeln
// (buildMode.js). Hier steht nur, WO ein Bauplan im Katalog liegt. Ein neuer Bauplan, der hier fehlt, erscheint von
// selbst unter „Weiteres“ in der Abteilung seiner Kategorie.
import { G } from '../core/G.js';
import { BUILDING_BLUEPRINTS, getBlueprintById, isBlueprintUnlocked, getUnlockRequirementText, adaptCustomBlueprint } from './buildingBlueprints.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';

export const DEPARTMENTS = [
  { id: 'citadel', label: 'Zitadelle', title: 'Zitadelle', text: 'Die großen Bauten der Krone.', groups: [
    ['Burgbauten', ['citadel_knights_barracks', 'citadel_royal_forge', 'citadel_treasury_vault', 'citadel_arcane_spire', 'prop_grand_library']],
  ] },
  { id: 'housing', label: 'Wohnen', title: 'Wohnen & Gemeinschaft', text: 'Dächer für die Siedler und Orte, an denen sie zusammenkommen.', groups: [
    ['Wohnhäuser', ['village_cottage', 'prov_settler_cottage', 'village_gable_house', 'prov_artisan_homestead', 'village_timber_manor', 'prov_manor_house']],
    ['Gemeinschaft', ['village_longhouse', 'prov_roadside_inn', 'village_healer_hut']],
    ['Brunnen', ['village_well', 'prov_village_well']],
  ] },
  { id: 'production', label: 'Gewerbe', title: 'Gewerbe & Handel', text: 'Was die Siedlung ernährt, ausrüstet und reich macht.', groups: [
    ['Felder & Vorräte', ['village_granary', 'prov_grain_farmstead', 'prov_windmill_bakery', 'prov_fishing_pier', 'prov_vineyard_orchard', 'prov_apiary_meadow']],
    ['Holz, Stein & Erz', ['village_sawmill', 'prov_lumber_camp', 'village_stonemason', 'prov_stone_quarry', 'prov_ore_mine']],
    ['Handwerk', ['village_smithy', 'prop_artisan_workbench', 'prov_tannery_weaver']],
    ['Handel', ['village_market_stall', 'prop_market_stall', 'prov_caravan_depot']],
  ] },
  { id: 'defense', label: 'Wehr', title: 'Wehr & Mauern', text: 'Was zwischen den Siedlern und der Nacht steht.', groups: [
    ['Zäune & Mauern', ['defense_fence', 'defense_palisade', 'defense_palisade_corner', 'defense_stone_wall']],
    ['Türme', ['defense_watchtower', 'prov_border_watchtower']],
    ['Tore', ['defense_gatehouse', 'village_fortified_gate', 'prov_field_bastion']],
  ] },
  { id: 'husbandry', label: 'Tiere', title: 'Ställe & Weiden', text: 'Platz für Reittiere, Herden und Gefährten.', groups: [
    ['Reittiere', ['husbandry_mount_hitch', 'husbandry_mount_paddock', 'prov_mount_paddock_lg', 'husbandry_mount_stable']],
    ['Weiden & Gehege', ['pasture_pig_sty', 'pasture_sheep_pen', 'pasture_alpaca_meadow', 'pasture_cattle_corral', 'prov_livestock_pasture', 'pasture_wild_sanctuary']],
    ['Gefährten & Wildtiere', ['husbandry_pet_cushion', 'husbandry_pet_doghouse', 'prov_falconry_tower', 'prov_bestiary_outpost']],
  ] },
  { id: 'sanctuary', label: 'Andacht', title: 'Andacht & Schleier', text: 'Flamme, Stein und das, was dahinter liegt.', groups: [
    ['Schutz & Wege', ['sanctuary_wardstone', 'prov_field_waystone']],
    ['Andacht', ['sanctuary_wayside_shrine', 'prov_sacred_grove']],
    ['Schleierkunde', ['prov_veil_observatory']],
  ] },
  { id: 'decor', label: 'Zierde', title: 'Natur & Zierde', text: 'Was aus Häusern einen Ort macht.', groups: [
    ['Bäume', ['decor_summer_oak', 'decor_gold_maple', 'decor_silver_birch', 'decor_highland_pine', 'decor_ancient_oak', 'decor_pine_tree']],
    ['Beete & Sträucher', ['decor_flower_bed', 'decor_wildflowers_gold', 'decor_wildflowers_blue', 'decor_flower_shrub', 'decor_bush_hedge', 'decor_clover_lawn', 'decor_gold_mushrooms']],
    ['Licht & Feuer', ['decor_street_lamp', 'decor_brazier', 'decor_camp_fire']],
    ['Banner', ['decor_banner', 'prop_order_banner']],
    ['Plätze & Straßen', ['decor_village_fountain', 'decor_park_bench', 'decor_merchant_cart', 'decor_supply_barrels', 'prop_provisions_depot', 'decor_treasure_chest', 'prov_trade_bridge']],
  ] },
  { id: 'workshop', label: 'Entwürfe', title: 'Entwürfe', text: 'Baupläne aus der Bauwerkstatt.', groups: [] },
];

const HOME = new Map();
for (const d of DEPARTMENTS) for (const [name, ids] of d.groups) for (const id of ids) HOME.set(id, { dept: d.id, group: name });
const HOME_ORDER = new Map([...HOME.keys()].map((id, i) => [id, i]));
const PLANTS = new Set(['Bäume', 'Beete & Sträucher']);

/** Abteilung und Gruppe eines Bauplans. */
export function homeOf(bp) {
  if (bp.isCustomBlueprint) return { dept: 'workshop', group: buildingLibrary.isOfficial?.(bp.id) ? 'Vorlagen' : 'Eigene Entwürfe' };
  return HOME.get(bp.id) || { dept: bp.category, group: 'Weiteres' };
}

/** Farben gibt es für alles aus Holz, Stein und Stoff, nicht für Pflanzen. */
export const canTint = (bp) => !!bp && bp.tintable !== false && !PLANTS.has(homeOf(bp).group);

/** Darf der Bauplan in diesem Gebiet überhaupt stehen? (dieselben Regeln wie validatePlacement in buildMode.js) */
export function fitsArea(bp, areaId) {
  if (bp.allowedAreas && !bp.allowedAreas.includes(areaId)) return false;
  if (bp.category === 'decor') return true;
  if (areaId === 'town') return !(bp.category === 'housing' || bp.category === 'production' || bp.isWardstone);
  return !(areaId === 'greyfields' && bp.category === 'citadel');
}

/** Alle Baupläne eines Gebiets in Katalogreihenfolge. */
export function catalogFor(areaId) {
  const rank = (b) => HOME_ORDER.get(b.id) ?? 999;
  const fixed = BUILDING_BLUEPRINTS.filter((b) => fitsArea(b, areaId)).sort((a, b) => rank(a) - rank(b));
  const own = buildingLibrary.getAll().map(adaptCustomBlueprint).filter((b) => b && fitsArea(b, areaId));
  return [...fixed, ...own];
}

/** null, wenn baubar; sonst der Satz, der sagt, wie man den Bauplan bekommt. */
export function lockOf(bp) {
  const story = G.unlocks?.lock?.('plan:' + bp.id);
  if (story) return story;
  if (G.unlocks && !G.unlocks.isCategoryUnlocked(bp.category)) return G.unlocks.categoryDef(bp.category)?.hint || 'Wird durch eine Aufgabe freigeschaltet.';
  return isBlueprintUnlocked(bp) ? null : getUnlockRequirementText(bp);
}

/** Preis eines verkäuflichen Bauplans, solange er noch nicht gekauft ist; sonst 0. */
export function priceOf(bp) {
  if (G.unlocks?.lock?.('plan:' + bp.id)) return 0;
  if (bp.unlock?.type !== 'merchant' || isBlueprintUnlocked(bp) || (G.unlocks && !G.unlocks.isCategoryUnlocked(bp.category))) return 0;
  return bp.unlock.costGold || 0;
}

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

/** Suche über Name, Beschreibung, Gruppe und Wirkung; alle Wörter müssen vorkommen. */
export function matches(bp, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const h = homeOf(bp), d = DEPARTMENTS.find((x) => x.id === h.dept);
  const hay = fold([bp.name, bp.subtitle, bp.desc, h.group, d?.title, ...effectsOf(bp).map((e) => e.text)].join(' '));
  return words.every((w) => hay.includes(w));
}

export const RES_NAMES = { wood: 'Holz', stone: 'Stein', iron: 'Eisen', essence: 'Essenz', food: 'Nahrung', gold: 'Gold' };
const HERO = {
  damagePct: ['% Schaden', 1], armorPct: ['% Rüstung', 1], critPct: ['% kritische Trefferchance', 1], allStatsPct: ['% Leben, Rüstung und Schaden', 1],
  xpPct: ['% Erfahrung', 1], goldFindPct: ['% Goldfund', 1], moveSpeedPct: ['% Lauftempo', 1], maxHp: [' Lebenspunkte', 0], hpRegen: [' Leben je Sekunde', 0],
};
const SPECIES = { sheep: 'Schafe', cow: 'Kühe', pig: 'Schweine', alpaca: 'Alpakas', deer: 'Rehe' };
const USE = {
  heal: 'Hier heilst du alle Wunden.', well_drink: 'Ein Schluck gibt ein Drittel deines Lebens zurück.', sharpen: 'Hier lassen sich Klingen schärfen.',
  shrine_blessing: 'Hier kannst du innehalten.',
};

/** Wirkungen eines Bauwerks aus seinen echten Werten: [{kind, text}]. */
export function effectsOf(bp) {
  const s = bp.stats || {}, out = [];
  const de = (n) => Number(n).toLocaleString('de-DE');
  if (bp.isWardstone) out.push({ kind: 'land', text: 'Neues Bauland im Umkreis von 45 m' });
  if (s.population) out.push({ kind: 'people', text: `+${s.population} Bewohner` });
  for (const [k, v] of Object.entries(s.production || {})) if (v) out.push({ kind: k, text: `+${de(v)} ${RES_NAMES[k] || k} je Zyklus` });
  if (s.defense) out.push({ kind: 'defense', text: `+${de(s.defense)} Wehrkraft` });
  if (bp.pastureDef) out.push({ kind: 'animals', text: `${bp.pastureDef.count} ${SPECIES[bp.pastureDef.species] || 'Tiere'} weiden hier` });
  for (const [k, v] of Object.entries(s.heroBuff || {})) if (v && HERO[k]) out.push({ kind: 'hero', text: `Held: +${de(v)}${HERO[k][1] ? ' ' : ''}${HERO[k][0]}`.replace('  ', ' ') });
  if (Object.values(s.heroBuff || {}).some(Boolean)) out.push({ kind: 'hero', text: 'Der Heldenbonus zählt je Bauart einmal.' });
  if (USE[bp.interactAction]) out.push({ kind: 'use', text: USE[bp.interactAction] });
  return out;
}

/** Eigene, abreißbare Bauwerke des Gebiets, nach Bauplan gebündelt: [{bp, records}]. */
export function standingIn(bm) {
  const by = new Map();
  for (const r of bm.getAreaStructures()) {
    const bp = getBlueprintById(r.blueprintId);
    if (!bp) continue;
    if (!by.has(bp.id)) by.set(bp.id, { bp, records: [] });
    by.get(bp.id).records.push(r);
  }
  return [...by.values()].sort((a, b) => (HOME_ORDER.get(a.bp.id) ?? 999) - (HOME_ORDER.get(b.bp.id) ?? 999));
}
