/**
 * Auto-Loot Coordinator for Companions and Pets.
 * Ensures companion and pet actively seek and collect:
 *  - Gold
 *  - Health / Mana Potions
 *  - Town Portal Scrolls
 *  - Legendary / Unique / Mythic / Set items
 * Prevents targeting conflicts: companion and pet never target the same drop simultaneously.
 */

import { G } from '../core/G.js';

export class AutoLootCoordinator {
  constructor() {
    this.claims = new Map(); // id/key -> actorId ('companion' | 'pet')
    this.lastSearches = new Map();
  }

  /**
   * Release any item claimed by this actor.
   */
  releaseTarget(actorId) {
    for (const [key, owner] of this.claims.entries()) {
      if (owner === actorId) {
        this.claims.delete(key);
      }
    }
  }

  /**
   * Find an eligible loot target for actor within maxRange.
   * Priority: Potions (if missing) > Legendary/Unique Items > Scrolls > Gold.
   */
  findTargetFor(actorId, actorPos, maxRange = 20, what = 'all') {
    if (!actorPos || !Number.isFinite(actorPos.x) || !Number.isFinite(actorPos.z)) return null;

    // Check if current claimed target is still valid
    let currentKey = null;
    for (const [key, owner] of this.claims.entries()) {
      if (owner === actorId) {
        currentKey = key;
        break;
      }
    }

    if (currentKey) {
      const activeObj = this._resolveKey(currentKey);
      if (activeObj && !activeObj.removed && Math.hypot(activeObj.x - actorPos.x, activeObj.z - actorPos.z) <= maxRange * 1.5) {
        return activeObj;
      }
      this.releaseTarget(actorId);
    }

    const otherActor = actorId === 'companion' ? 'pet' : 'companion';
    let best = null;
    let bestScore = -Infinity;

    // 1. Health / Mana Potions from G.potionDrops
    if (G.potions && G.potions.count < G.potions.max && G.potionDrops?.live?.length) {
      for (const p of G.potionDrops.live) {
        if (!p || p.removed || p.t < 0.3) continue;
        const key = `potion_${p.x.toFixed(2)}_${p.z.toFixed(2)}`;
        if (this.claims.get(key) === otherActor) continue;

        const dist = Math.hypot(p.x - actorPos.x, p.z - actorPos.z);
        if (dist <= maxRange) {
          // Score: Base 800 - dist
          const score = 800 - dist;
          if (score > bestScore) {
            bestScore = score;
            best = { type: 'potion', key, obj: p, x: p.x, z: p.z, dist };
          }
        }
      }
    }

    const L = G.loot;
    if (L) {
      // 2. High-rarity equipment & items
      const hasBagSpace = what !== 'gold' && (!G.inventory || G.inventory.free > 0 || G.animals?.overflowRoom?.());
      if (hasBagSpace && L.items?.length) {
        for (const itemRec of L.items) {
          if (!itemRec || itemRec.removed || itemRec.phase === 'wait' || itemRec.phase === 'pick') continue;
          const key = `item_${itemRec.id}`;
          if (this.claims.get(key) === otherActor) continue;

          const isScroll = itemRec.kind === 'scroll' || itemRec.item?.type === 'scroll';
          const rarity = itemRec.rarity || itemRec.item?.rarity || 'common';
          const isHighTier = ['legendary', 'unique', 'mythic', 'set'].includes(rarity);

          if (!isScroll && !isHighTier) continue;

          const dist = Math.hypot(itemRec.x - actorPos.x, itemRec.z - actorPos.z);
          if (dist <= maxRange) {
            // High tier items score 1000 - dist; scrolls score 600 - dist
            const baseScore = isHighTier ? 1000 : 600;
            const score = baseScore - dist;
            if (score > bestScore) {
              bestScore = score;
              best = { type: 'loot', key, obj: itemRec, x: itemRec.x, z: itemRec.z, dist, isItem: true };
            }
          }
        }
      }

      // 3. Gold drops
      if (L.golds?.length) {
        for (const g of L.golds) {
          if (!g || g.removed || g.phase === 'wait' || g.phase === 'pick') continue;
          const key = `gold_${g.id}`;
          if (this.claims.get(key) === otherActor) continue;

          const dist = Math.hypot(g.x - actorPos.x, g.z - actorPos.z);
          if (dist <= maxRange) {
            // Gold score: 400 - dist
            const score = 400 - dist;
            if (score > bestScore) {
              bestScore = score;
              best = { type: 'loot', key, obj: g, x: g.x, z: g.z, dist, isGold: true };
            }
          }
        }
      }
    }

    if (best) {
      this.claims.set(best.key, actorId);
      return best;
    }

    return null;
  }

  /**
   * Execute pickup of target for this actor.
   */
  pickupTarget(actorId, targetRef) {
    if (!targetRef) return false;
    let success = false;

    if (targetRef.type === 'potion') {
      if (G.potionDrops?._pickup) {
        success = G.potionDrops._pickup(targetRef.obj);
      }
    } else if (targetRef.type === 'loot') {
      if (G.loot?.pickup) {
        success = G.loot.pickup(targetRef.obj.id || targetRef.obj);
      }
    }

    this.releaseTarget(actorId);
    return success;
  }

  _resolveKey(key) {
    if (key.startsWith('potion_')) {
      if (!G.potionDrops?.live) return null;
      for (const p of G.potionDrops.live) {
        const k = `potion_${p.x.toFixed(2)}_${p.z.toFixed(2)}`;
        if (k === key && !p.removed) {
          return { type: 'potion', key, obj: p, x: p.x, z: p.z };
        }
      }
      return null;
    }

    if (key.startsWith('item_')) {
      const id = key.slice(5);
      const rec = G.loot?.items?.find((r) => String(r.id) === id);
      if (rec && !rec.removed && rec.phase !== 'pick') {
        return { type: 'loot', key, obj: rec, x: rec.x, z: rec.z };
      }
      return null;
    }

    if (key.startsWith('gold_')) {
      const id = key.slice(5);
      const rec = G.loot?.golds?.find((r) => String(r.id) === id);
      if (rec && !rec.removed && rec.phase !== 'pick') {
        return { type: 'loot', key, obj: rec, x: rec.x, z: rec.z };
      }
      return null;
    }

    return null;
  }
}
