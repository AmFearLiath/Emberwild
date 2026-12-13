// G.difficulty (Brief #90, #115; DESIGN §9; data: src/data/difficulty.js). Normal, Nightmare, Torment I–III.
// The current tier is saved on the character (character.difficulty, character.unlockedDifficulty) and read at spawn /
// drop / kill time by the systems that scale: combat/scaling.js monsterHp / monsterDmg (monster life + damage),
// items/loot.js via loot/lootSystem.js (magic find + item level bonus + gold), game/progression.js (XP multiplier).
// Changing the tier respawns the current area's monsters (the area is rebuilt in place at the hero's position).
//
//   G.difficulty.current (id) · tier (object) · tiers · set(id, {respawn}) → bool · unlocked() → ids · isUnlocked(id)
//   list() → tiers + {unlocked, current, recommended, power, verdict} · power() (equipped item power, gearPower)
//   checkUnlocks() (level / boss / quest hooks; toast + stinger on a new tier) · unlockNext() (after the ending)
//   Event: difficulty:changed {id, prev} · difficulty:unlocked {id}
import { G } from '../core/G.js';
import { DIFFICULTIES, getDifficulty, isUnlocked, highestUnlocked } from '../data/difficulty.js';
import { gearPower } from '../items/itemStats.js';

export class DifficultySystem {
  constructor() { this.tiers = DIFFICULTIES; }

  init() {
    G.events.on('boss:defeated', () => this.checkUnlocks());
    G.events.on('player:levelup', () => this.checkUnlocks());
    G.events.on('item:equipped', () => { if (G.character && G.state !== 'menu') setTimeout(() => this.checkUnlocks(), 0); });   // gear power can open a tier
    G.events.on('area:enter', () => { if (G.character && G.state !== 'menu') this.checkUnlocks(true); });
    const d = G.debug;
    d.difficulty = (id, opts) => (id ? this.set(id, { force: true, ...(opts || {}) }) : { current: this.current, unlocked: this.unlocked(), power: this.power() });
    d.unlockDifficulties = () => { if (G.character) G.character.unlockedDifficulty = 'torment3'; return this.unlocked(); };
    const prev = d.unlockAll;
    d.unlockAll = (...a) => { let r; try { r = prev?.(...a); } catch (e) { /* other system */ } d.unlockDifficulties(); return r ?? true; };
    if (G.dev?.addSection) {
      try {
        const S = G.dev.addSection('Difficulty');
        G.dev.addSelect(S, 'Tier', DIFFICULTIES.map((t) => ({ value: t.id, label: t.name })), (v) => this.set(v, { force: true }));
        G.dev.addButton(S, 'Unlock all tiers', () => d.unlockDifficulties());
        G.dev.addButton(S, 'Open selector', () => G.ui.open('difficulty'));
        G.dev.addInfo(S, () => `${this.tier.name} · power ${this.power()} / rec ${this.tier.recommendedPower}`);
      } catch (e) { /* dev panel optional */ }
    }
  }

  get current() { return getDifficulty(G.character?.difficulty || 'normal').id; }
  get tier() { return getDifficulty(this.current); }

  _ch() {
    const c = G.character || {};
    const f = c.flags || {};
    const killed = new Set(Array.isArray(c.bossesKilled) ? c.bossesKilled : []);
    for (const k of ['bellWarden', 'motherDrowned', 'varkhul']) if (f[k]) killed.add(k);
    return { level: G.player?.level || c.level || 1, bossesKilled: killed, unlocked: c.unlockedDifficulty || 'normal', power: this.power() };
  }

  isUnlocked(id) { return isUnlocked(id, this._ch()); }
  unlocked() { const ch = this._ch(); return DIFFICULTIES.filter((t) => isUnlocked(t.id, ch)).map((t) => t.id); }

  /** Equipped item power (DESIGN §8.1 gearPower: mean over 11 positions). */
  power() { const c = G.character; return c && c.equipment ? gearPower(c.equipment) : 0; }

  list() {
    const ch = this._ch(), pw = this.power(), cur = this.current;
    return DIFFICULTIES.map((t) => {
      const rec = t.recommendedPower;
      const ratio = rec > 0 ? pw / rec : 9;
      const verdict = ratio >= 1 ? 'ready' : ratio >= 0.8 ? 'risky' : 'deadly';
      return { ...t, unlocked: isUnlocked(t.id, ch), current: t.id === cur, recommended: rec, power: pw, verdict };
    });
  }

  /** Select a tier. Respawns the current area's monsters (area rebuilt in place) unless opts.respawn === false. */
  set(id, opts = {}) {
    const c = G.character;
    const t = getDifficulty(id);
    if (!c || t.id !== id) return false;
    if (!opts.force && !this.isUnlocked(id)) { G.ui?.toast?.(`${t.name} is locked. ${t.unlockText || ''}`, 3); G.audio?.play?.('ui_error'); return false; }
    if (opts.force && getDifficulty(c.unlockedDifficulty).index < t.index) c.unlockedDifficulty = t.id;
    const prev = this.current;
    if (prev === id) return true;
    c.difficulty = id;
    G.events.emit('difficulty:changed', { id, prev });
    G.ui?.toast?.(G.t?.('difficulty_ui.changed_toast', { name: t.name, hp: t.hpMult, dmg: t.dmgMult, mf: t.mf, il: t.ilvlBonus }) || `Difficulty: ${t.name}`, 4.5);
    G.save?.write?.('difficulty');
    if (opts.respawn !== false) this.respawnArea();
    return true;
  }

  /** Rebuild the current area at the hero's position so every monster spawns with the new scaling. */
  respawnArea() {
    const w = G.world, cur = w?.current, p = G.player;
    if (!cur || !p || G.state === 'menu') return null;
    const hasMonsters = (G.monsters?.list || []).some((m) => m.alive && m.faction === 'enemy');
    if (cur.id === 'town' && !hasMonsters) return null;
    if (cur.id === 'rift') { G.ui?.toast?.('The new difficulty takes hold in the next rift.', 3); return null; }   // never reset a running rift
    // monsters spawned by area plans: a fresh build re-runs them with the new life / damage
    return w.load(cur.id, { force: true, level: cur.level, seed: cur.seed, x: p.pos.x, z: p.pos.z, rot: p.rot, state: 'playing' });
  }

  /** Raise character.unlockedDifficulty to the highest tier the character now qualifies for. */
  checkUnlocks(silent = false) {
    const c = G.character;
    if (!c) return null;
    const ch = this._ch();
    const best = highestUnlocked(ch);
    const prevIdx = getDifficulty(c.unlockedDifficulty || 'normal').index;
    const t = getDifficulty(best);
    if (t.index > prevIdx) {
      c.unlockedDifficulty = t.id;
      G.events.emit('difficulty:unlocked', { id: t.id });
      if (!silent) {
        G.ui?.notify?.({ kind: 'achievement', kicker: G.t('herald.difficulty'), title: t.name, text: G.t('herald.difficulty_text') });
        G.audio?.music?.stinger?.('difficulty');
      }
      return t.id;
    }
    return null;
  }

  /** After the ending: the tier above the current one opens (if any). Returns its id or null. */
  unlockNext() {
    const c = G.character;
    if (!c) return null;
    const next = DIFFICULTIES[this.tier.index + 1];
    if (!next) return null;
    if (getDifficulty(c.unlockedDifficulty || 'normal').index < next.index) {
      c.unlockedDifficulty = next.id;
      G.events.emit('difficulty:unlocked', { id: next.id });
    }
    return next.id;
  }
}

export function installDifficulty() {
  const d = new DifficultySystem();
  G.difficulty = d;
  d.init();
  return d;
}
