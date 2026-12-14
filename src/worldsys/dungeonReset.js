/**
 * Dungeon Reset Manager.
 * Resets dungeon instances after a configurable cooldown (e.g. 15 or 30 minutes).
 * When reset:
 *  - Chests are closed and re-armed with loot
 *  - Cracked secret walls are re-sealed
 *  - Minibosses and dungeon bosses respawn
 */

import { G } from '../core/G.js';

export class DungeonResetManager {
  constructor() {
    this._hookEvents();
  }

  _hookEvents() {
    G.events?.on?.('area:enter', (e) => {
      const areaId = e?.area?.id || G.world?.current?.id;
      if (areaId && this.isDungeonArea(areaId)) {
        this.checkAndReset(areaId);
      }
    });
  }

  isDungeonArea(areaId) {
    return ['catacombs', 'dungeon', 'crypt', 'underworld'].includes(areaId);
  }

  getCooldownMinutes() {
    const s = G.settings?.get?.('dungeonResetTimer');
    return s !== undefined ? Number(s) : 15;
  }

  getRemainingSeconds(areaId) {
    const cdMin = this.getCooldownMinutes();
    if (cdMin <= 0) return 0;
    const resets = G.character?.dungeonResets || {};
    const lastT = resets[areaId] || 0;
    if (!lastT) return 0;
    const elapsedSec = (Date.now() - lastT) / 1000;
    const totalSec = cdMin * 60;
    return Math.max(0, Math.ceil(totalSec - elapsedSec));
  }

  checkAndReset(areaId) {
    if (!areaId || !G.character) return false;
    const cdMin = this.getCooldownMinutes();
    const resets = G.character?.dungeonResets || (G.character.dungeonResets = {});
    const lastT = resets[areaId] || 0;
    const now = Date.now();
    const elapsedMs = now - lastT;
    const cdMs = cdMin * 60 * 1000;

    // Reset if cooldown has passed or if it's the first recorded entry with a reset timer
    if (lastT === 0 || cdMin <= 0 || elapsedMs >= cdMs) {
      if (lastT > 0 || cdMin === 0) {
        this.forceReset(areaId);
        return true;
      }
      resets[areaId] = now;
    }
    return false;
  }

  forceReset(areaId) {
    const ch = G.character;
    if (!ch) return;
    const resets = ch.dungeonResets || (ch.dungeonResets = {});
    resets[areaId] = Date.now();

    // 1. Clear worldState entries for this area (chests, shrines, breakables)
    if (ch.worldState && typeof ch.worldState === 'object') {
      for (const k of Object.keys(ch.worldState)) {
        if (k === areaId || k.startsWith(`${areaId}:`)) {
          delete ch.worldState[k];
        }
      }
    }

    // 2. Clear cracked walls in catacombs
    if (ch.flags) {
      if (ch.flags.catacombsWalls) {
        delete ch.flags.catacombsWalls;
      }
      // 3. Respawn bosses & minibosses
      delete ch.flags.motherDrowned;
      delete ch.flags.siltAbbot;
      delete ch.flags.slagjaw;
      delete ch.flags.varkhul;
    }

    // Refresh live systems if currently inside
    if (G.chests?.refreshUsed) {
      try { G.chests.refreshUsed(); } catch (e) { /* ignore */ }
    }

    G.save?.autosave?.('dungeonReset');
    G.events?.emit?.('dungeon:reset', { areaId });
    G.ui?.toast?.('⚔️ Das Gewölbe wurde erneuert! Truhen, Geheimräume und Bosse sind wieder erwacht!', 4.0);
    G.audio?.play?.('quest_complete') || G.audio?.play?.('ui_confirm');
  }
}

