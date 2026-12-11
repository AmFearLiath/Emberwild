// Tooltip text and item comparison (Brief #78). Pure JS — the UI renders the returned lines.
//
// describe(item, {level}) → [{text, style, color?}]
//   styles: 'name' | 'type' | 'base' | 'dps' | 'implicit' | 'affix' | 'legendary' | 'lore' |
//           'class' | 'req' | 'reqUnmet' | 'meta' | 'broken' | 'sep'
// compare(a, b) → {lines: [{key, label, fmt, a, b, delta, better}], power: {a, b, delta}}
//   a = candidate (hovered) item, b = equipped item (or null). better = delta > 0.

import { TYPES } from '../data/items/bases.js';
import { AFFIX_BY_ID } from '../data/items/affixes.js';
import { formatStat, statMeta, fmtNum, STATS } from '../data/items/stats.js';
import { SKILL_BY_ID, CLASSES } from '../data/classes.js';
import { itemStats, tooltipDps, flatDmgMax, affixRange, itemPower, isBroken, weaponDamage } from './itemStats.js';
import { sellValue } from './economy.js';

const RARITY_COLORS = {
  common: '#d6d2c8', magic: '#6f8dff', rare: '#ffd54a', legendary: '#ff8a2a', unique: '#d9b46a',
};
const RARITY_NAMES = { common: 'Common', magic: 'Magic', rare: 'Rare', legendary: 'Legendary', unique: 'Unique' };

const skillName = (id) => SKILL_BY_ID[id]?.name || id;

function rangeText(def, r) {
  const f = (v) => fmtNum(v, def.step < 1 && def.step !== 0.5);
  if (def.id === 'dmgFlat') return `[${r.min}–${r.max}]`;
  return r.min === r.max ? `[${f(r.min)}]` : `[${f(r.min)}–${f(r.max)}]`;
}

/** Text of one rolled affix, with its tier range in brackets ("+14% Fire Damage [10–15]"). */
export function affixText(a, { ranges = true } = {}) {
  const def = AFFIX_BY_ID[a.id];
  if (!def) return a.id;
  let text;
  if (def.template) {
    text = def.template.replace('{v2}', String(flatDmgMax(a.value))).replace('{v}', String(a.value));
  } else {
    text = formatStat(def.stat, a.value, skillName);
  }
  if (def.cls) text += ` (${CLASSES[def.cls].name})`;
  if (ranges) {
    const r = affixRange(a);
    if (r) text += ' ' + rangeText(def, r);
  }
  return text;
}

/**
 * Tooltip lines for an item.
 * @param {object} item
 * @param {{level?: number, ranges?: boolean, sell?: boolean}} [o]
 */
export function describe(item, o = {}) {
  const lines = [];
  const color = RARITY_COLORS[item.rarity] || RARITY_COLORS.common;
  const L = (text, style, c) => lines.push(c ? { text, style, color: c } : { text, style });
  L(item.name, 'name', color);
  const tl = TYPES[item.type]?.label || item.type;
  L(`${RARITY_NAMES[item.rarity] || ''} ${tl}`.trim(), 'type', color);
  if (item.name !== item.baseName && item.baseName && item.rarity !== 'magic') L(item.baseName, 'meta');

  const w = weaponDamage(item);
  if (w) {
    L(`${Math.round(w.min)}–${Math.round(w.max)} Damage`, 'base');
    L(`${item.aps.toFixed(2)} Attacks per Second`, 'base');
    L(`${fmtNum(tooltipDps(item), true)} Damage per Second`, 'dps');
  }
  if (item.armor) L(`${item.armor} Armor`, 'base');
  if (item.blockChance) L(`${item.blockChance}% Block Chance`, 'base');
  for (const im of item.implicits || []) L(formatStat(im.stat, im.value, skillName), 'implicit');

  if ((item.affixes || []).length) {
    L('', 'sep');
    for (const a of item.affixes) L(affixText(a, { ranges: o.ranges !== false }), 'affix', '#9fb4ff');
  }
  if (item.legendary) {
    L('', 'sep');
    L(item.legendary.describe, 'legendary', item.rarity === 'unique' ? RARITY_COLORS.unique : RARITY_COLORS.legendary);
    if (item.legendary.cls) L(`${CLASSES[item.legendary.cls].name} effect`, 'class', CLASSES[item.legendary.cls].color);
    if (item.legendary.lore) L(`“${item.legendary.lore}”`, 'lore', '#b8a27a');
  }
  L('', 'sep');
  const level = o.level ?? Infinity;
  L(`Requires Level ${item.reqLevel}`, level < item.reqLevel ? 'reqUnmet' : 'req', level < item.reqLevel ? '#ff5a4a' : undefined);
  L(`Item Level ${item.ilvl}`, 'meta');
  if (item.maxDurability) {
    if (isBroken(item)) L('Broken — repair it at the blacksmith', 'broken', '#ff5a4a');
    else L(`Durability ${item.durability}/${item.maxDurability}`, 'meta');
  }
  if (o.sell !== false) L(`Sells for ${sellValue(item)} gold`, 'meta');
  return lines;
}

/** Plain-text tooltip (debugging / tests). */
export function describeText(item, o) {
  return describe(item, o).map((l) => l.text).join('\n');
}

/**
 * Compare a candidate item `a` with the equipped item `b` (null → everything counts as gain).
 * Includes derived 'dps' for weapons. Lines are sorted: dps, armor, block, then by label.
 */
export function compare(a, b) {
  const sa = itemStats(a);
  const sb = b ? itemStats(b) : {};
  if (a && a.dmgMin != null) sa.dps = tooltipDps(a);
  if (b && b.dmgMin != null) sb.dps = tooltipDps(b);
  const keys = new Set([...Object.keys(sa), ...Object.keys(sb)]);
  const order = { dps: 0, armor: 1, blockChance: 2 };
  const lines = [];
  for (const key of keys) {
    const va = sa[key] || 0, vb = sb[key] || 0;
    const delta = Math.round((va - vb) * 100) / 100;
    const meta = key === 'dps' ? { label: 'Damage per Second', fmt: 'dec' } : statMeta(key, skillName);
    lines.push({ key, label: meta.label, fmt: meta.fmt, a: va, b: vb, delta, better: delta > 0 });
  }
  lines.sort((x, y) => (order[x.key] ?? 9) - (order[y.key] ?? 9) || x.label.localeCompare(y.label));
  const pa = itemPower(a), pb = b ? itemPower(b) : 0;
  return { lines, power: { a: pa, b: pb, delta: pa - pb } };
}

/** Format a comparison delta ("▲ +12% Fire Damage", "▼ −30 Armor"). */
export function deltaText(line) {
  if (!line.delta) return `= ${line.label}`;
  const arrow = line.delta > 0 ? '▲' : '▼';
  const v = Math.abs(line.delta);
  const sign = line.delta > 0 ? '+' : '−';
  const num = line.fmt === 'pct' ? `${fmtNum(v)}%` : line.fmt === 'dec' ? fmtNum(v, true) : fmtNum(v);
  return line.fmt === 'rank' ? `${arrow} ${sign}${num} to ${line.label}` : `${arrow} ${sign}${num} ${line.label}`;
}

export { STATS };

// ── structured tooltip model (pass 3 UI) ─────────────────────────────────────
// tooltipModel(item, {level}) → {name, color, rarity, rarityName, typeLine, baseName, hero, base[], implicits[],
//   affixes[{text, range}], legendary {text, color, cls, clsColor, lore} | null, req {level, met}, ilvl,
//   durability {cur, max, broken, low} | null, sell, power}
// compareItems(candidate, equipped) → {lines: [{label, text, delta, better}], dps, armor, power} (null equipped = all gains)
// The DOM rendering lives in src/ui/inventory/tooltipView.js (G.ui.itemTooltip.show / hide).

/** Rarity display data for UIs. */
export const RARITY_STYLE = Object.fromEntries(Object.keys(RARITY_COLORS).map((k) => [k, { color: RARITY_COLORS[k], name: RARITY_NAMES[k] }]));

/** Structured tooltip data for an item (see header). */
export function tooltipModel(item, o = {}) {
  const color = RARITY_COLORS[item.rarity] || RARITY_COLORS.common;
  const tl = TYPES[item.type]?.label || item.type;
  const out = {
    name: item.name, color, rarity: item.rarity, rarityName: RARITY_NAMES[item.rarity] || '',
    typeLine: `${RARITY_NAMES[item.rarity] || ''} ${tl}`.trim(),
    baseName: item.name !== item.baseName && item.baseName && item.rarity !== 'magic' ? item.baseName : null,
    hero: null, base: [], implicits: [], affixes: [], legendary: null,
    req: { level: item.reqLevel || 1, met: (o.level ?? Infinity) >= (item.reqLevel || 1) },
    ilvl: item.ilvl, durability: null, sell: sellValue(item), power: itemPower(item),
    hands: item.hands || null,
  };
  const w = weaponDamage(item);
  if (w) {
    out.hero = { value: fmtNum(tooltipDps(item), true), label: 'Damage per Second' };
    out.base.push(`${Math.round(w.min)}–${Math.round(w.max)} Damage`);
    out.base.push(`${item.aps.toFixed(2)} Attacks per Second`);
  } else if (item.armor) {
    out.hero = { value: String(item.armor), label: 'Armor' };
  }
  if (item.blockChance) out.base.push(`${item.blockChance}% Block Chance`);
  for (const im of item.implicits || []) out.implicits.push(formatStat(im.stat, im.value, skillName));
  for (const a of item.affixes || []) {
    const full = affixText(a, { ranges: true });
    const i = full.lastIndexOf(' [');
    out.affixes.push(i > 0 ? { text: full.slice(0, i), range: full.slice(i + 1) } : { text: full, range: '' });
  }
  if (item.legendary) {
    out.legendary = {
      mod: item.legendary.mod, text: item.legendary.describe, color: item.rarity === 'unique' ? RARITY_COLORS.unique : RARITY_COLORS.legendary,
      cls: item.legendary.cls ? CLASSES[item.legendary.cls].name : null, clsColor: item.legendary.cls ? CLASSES[item.legendary.cls].color : null,
      lore: item.legendary.lore || '',
    };
  }
  if (item.maxDurability) {
    const broken = isBroken(item);
    out.durability = { cur: Math.max(0, item.durability), max: item.maxDurability, broken, low: !broken && item.durability / item.maxDurability <= 0.25 };
  }
  return out;
}

/** Per-stat comparison of a candidate against an equipped item (deltaText lines, dps / armor deltas, power delta). */
export function compareItems(candidate, equipped) {
  const c = compare(candidate, equipped || null);
  const lines = c.lines.filter((l) => l.delta !== 0).map((l) => ({ key: l.key, label: l.label, text: deltaText(l), delta: l.delta, better: l.delta > 0 }));
  const get = (k) => c.lines.find((l) => l.key === k);
  return { lines, dps: get('dps') ? get('dps').delta : 0, armor: get('armor') ? get('armor').delta : 0, power: c.power.delta };
}
