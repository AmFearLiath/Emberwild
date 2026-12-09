// HUD layout constants (design pixels at the 1600×900 reference; the bar is scaled by Hud.scale).

/** Bottom bar block. */
export const BAR = { W: 900, H: 184 };

/** Globe centres / radius (glass radius; the iron cage reaches ~R + 14). */
export const GLOBE = { R: 66, hp: { x: 98, y: 96 }, res: { x: 802, y: 96 } };

export const SLOT = 58;
export const SLOT_GAP = 6;
export const SLOT_Y = 106;

/** Potion socket (flask-shaped well right of the health globe). */
export const POTION = { x: 228, y: 104, w: 44, h: 62 };

/** Mana potion socket (flask-shaped well left of the resource globe). */
export const MANA_POTION = { x: 684, y: 104, w: 44, h: 62 };

/** Skill slot rects (LMB, RMB | 1, 2, 3, 4). */
export const SLOTS = (() => {
  const xs = [286, 350, 422, 486, 550, 614];
  return xs.map((x, i) => ({ i, x, y: SLOT_Y, w: SLOT, h: SLOT }));
})();

/** XP bar trough. */
export const XP = { x: 228, y: 170, w: 444, h: 8, segments: 10 };

/** Plate outline (central iron plate between the globes). */
export const PLATE = { x0: 150, x1: 750, top: 94, shoulder: 124 };

/** Buff row (above the slots). */
export const BUFFS = { x: 286, y: 58, size: 34, gap: 5, right: 672 };

export const SLOT_ACTIONS = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'];
export const SLOT_NAMES = ['LMB', 'RMB', '1', '2', '3', '4'];

export const FONT_DISPLAY = '"Cinzel", "Trajan Pro", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
export const FONT_BODY = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';

/** Resource palettes for the globes (Brief #48: health blood red; Rage ember, Mana sapphire, Essence spectral green). */
export const LIQUID = {
  health: { top: '#e8402c', mid: '#9a120c', bot: '#300202', surf: '#ff9a7a', chip: 'rgba(255,196,170,0.62)', swirl: '#ff6a50', fleck: '#ff8a70', glow: '#ff2a1a', label: 'Life' },
  rage: { top: '#ffb23a', mid: '#e0461a', bot: '#4a0a02', surf: '#ffe6a0', chip: 'rgba(255,236,200,0.55)', swirl: '#ffd070', fleck: '#ffd27a', glow: '#ff6a1a', label: 'Rage' },
  mana: { top: '#4c8eff', mid: '#1438b8', bot: '#040c3e', surf: '#bcdcff', chip: 'rgba(210,230,255,0.55)', swirl: '#8ab8ff', fleck: '#d8ecff', glow: '#3a7aff', label: 'Mana' },
  essence: { top: '#86ffc8', mid: '#16a064', bot: '#02281a', surf: '#dcfff0', chip: 'rgba(220,255,236,0.55)', swirl: '#a8ffd8', fleck: '#c8ffe6', glow: '#3ae0a0', label: 'Essence' },
};

export const RANK_COLORS = { champion: '#7a9cff', rare: '#ffd54a', miniboss: '#ff8a2a', boss: '#ff5a3a', unique: '#d9b46a' };
