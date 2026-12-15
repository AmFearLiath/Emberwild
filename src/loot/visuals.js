// Ground-drop visual rules (Brief #71, ASSETS.md "Heroes & Equipment"): which equipment.glb node(s) show an item on the
// ground, how much a drop is enlarged so it reads from the 22 m isometric camera, rarity colours and glow strengths.
// Pure data + tiny helpers (no three.js state), shared by the loot system, the drop renderer and the labels.
import { PARTS } from '../data/hero/parts.js';

export const RARITY_ORDER = { common: 0, magic: 1, rare: 2, legendary: 3, unique: 4 };
export const RARITY_HEX = { common: 0xd6d2c8, magic: 0x6f8dff, rare: 0xffd54a, legendary: 0xff8a2a, unique: 0xd9b46a };
export const RARITY_CSS = { common: '#d6d2c8', magic: '#7f9bff', rare: '#ffd54a', legendary: '#ff8a2a', unique: '#e6c27a' };
export const GOLD_CSS = '#ffcf5a';
export const GOLD_HEX = 0xffc84a;

/** Per-instance rim/emissive glow (rgb × strength) on the drop mesh: rarity readable even in the dark. */
export const RARITY_RIM = {
  common: [0.8, 0.74, 0.64, 0.32],
  magic: [0.35, 0.48, 1.0, 0.55],
  rare: [1.0, 0.82, 0.25, 0.5],
  legendary: [1.0, 0.5, 0.12, 0.7],
  unique: [1.0, 0.78, 0.36, 0.7],
};
/** Ground glow disc under the drop: [radius scale, intensity]. Common items only get the contact shadow. */
export const RARITY_DISC = { common: [0.85, 0.2], magic: [1.0, 0.55], rare: [1.15, 0.75], legendary: [1.45, 1.1], unique: [1.45, 1.05] };

/** Readability scale per item type (the meshes are authored at real size; rings are 9 cm). */
const TYPE_SCALE = {
  sword1h: 1.3, axe1h: 1.3, mace1h: 1.3, dagger: 1.7, wand: 1.7,
  sword2h: 1.1, axe2h: 1.1, maul2h: 1.1, scythe: 1.0, staff: 1.0,
  shield: 1.3, helm: 1.5, chest: 1.3, legs: 1.3, shoulders: 1.45,
  gloves: 1.55, boots: 1.6, belt: 1.9, ring: 3.8, amulet: 2.7,
};
const GOLD_SCALE = { gold_pile_s: 2.1, gold_pile_m: 1.65, gold_pile_l: 1.4 };

/** Equipment GLB node ids that show an item on the ground, with item-frame offsets [x, z] (m). */
// Helden-Teile (src/data/hero/parts.js) haben keine Bodenform in equipment.glb: am Boden steht ein Platzhalter je Platz
const PART_DROP = { helm: 'helm_c', chest: 'chest_b', legs: 'chest_a', boots: 'drop_boots', gloves: 'drop_gloves', belt: 'drop_belt', shoulders: 'shoulder_b' };

export function itemParts(item) {
  let m = item && item.visual && item.visual.model;
  if (!m) return [{ node: 'drop_scroll', off: [0, 0] }];
  if (PARTS[m]) m = item.slot === 'weapon' ? `wpn_${item.type}_b` : PART_DROP[item.slot] || 'drop_scroll';
  if (/^shoulder_[a-e]$/.test(m)) return [{ node: m + '_L', off: [0.05, 0] }, { node: m + '_R', off: [-0.05, 0] }];
  return [{ node: m, off: [0, 0] }];
}

/** Ground scale of an item (or a gold pile model id). */
export function itemScale(item) {
  if (typeof item === 'string') return GOLD_SCALE[item] || 1.6;
  return TYPE_SCALE[item && item.type] || 1.2;
}

/**
 * Extra cross-section thickening per geometry axis [x, y, z] (weapons lie flat and are seen edge-on from the iso camera:
 * blades read as hairlines, so they get chunkier across the long +Y axis — the same trick the hero meshes use).
 */
export function itemThick(item) {
  if (item && item.slot === 'weapon') return item.hands === 2 ? [1.5, 1, 1.35] : [1.6, 1, 1.45];
  return null;
}

/** Gold pile mesh by amount relative to the area level (s / m / l). */
export function goldModel(amount, level = 1) {
  const ref = 4 + 1.6 * Math.max(1, level);
  return amount < ref * 1.6 ? 'gold_pile_s' : amount < ref * 4.5 ? 'gold_pile_m' : 'gold_pile_l';
}

/** Parse '#rrggbb' → [r, g, b] 0..1 (null for anything else). */
export function hexToRgb(h) {
  if (typeof h === 'number') return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  if (typeof h !== 'string' || !/^#[0-9a-f]{6}$/i.test(h)) return null;
  const v = parseInt(h.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** True for rarities that fire the legendary drop event (sound, slow-mo, edge glint). */
export const isEventRarity = (r) => r === 'legendary' || r === 'unique';
