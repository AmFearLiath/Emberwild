// Experience + levels 1–30 (Brief #88, #89, #115; DESIGN §9; contract "Stats & progression").
//   G.progression.addXp(n, {raw}) · .onKill(monster) → xp · .setLevel(n) · .level · .xp (total) · .xpToNext ·
//   .xpInLevel · .progress (0..1)
// Level-up: full heal, +1 talent point on the character (character.talentPoints), stats recompute, 'player:levelup'
// (from player.setLevel), pillar of light + rings + particles; the 'player_levelup' sound comes from the audio hooks.
import { G } from '../core/G.js';
import { rules } from '../core/rules.js';
import { XP_TABLE, xpToNext, MAX_LEVEL, talentPointsAt } from '../data/progression.js';
import { pointsSpent } from '../data/talents.js';
import { getDifficulty } from '../data/difficulty.js';
import { getClass } from '../data/classes.js';
import { monsterXp } from '../combat/scaling.js';

export class Progression {
  constructor() {
    this._lastLevel = 1;
    this._fx = [];       // timed level-up visuals {t, fn}
    this.levelUps = 0;
  }

  init() {
    G.progression = this;
    G.events.on('player:levelup', (e) => this._onLevelUp(e.level));
    G.events.on('area:enter', () => this._sync());
    G.save.addWriter((c) => {
      if (c !== G.character || !G.player) return;
      c.xp = Math.max(c.xp || 0, XP_TABLE[c.level] || 0);
      c.talentPoints = this.unspentPoints(c);
    });
  }

  get level() { return G.player ? G.player.level : 1; }
  get xp() { return G.character ? G.character.xp || 0 : 0; }
  get xpToNext() { return xpToNext(this.level); }
  get xpInLevel() { return Math.max(0, this.xp - (XP_TABLE[this.level] || 0)); }
  get progress() { const n = this.xpToNext; return n > 0 ? Math.min(1, this.xpInLevel / n) : 1; }

  /** Talent points not yet spent (1 per level from level 2). */
  unspentPoints(c = G.character) {
    if (!c) return 0;
    return Math.max(0, talentPointsAt(c.level || 1) + Math.max(0, c.talentBonus | 0) - pointsSpent(c.talents || {}));
  }

  /** Grant XP (× the hero's xpPct unless opts.raw). Levels up as needed. Returns the XP added. */
  addXp(n, opts = {}) {
    const c = G.character, p = G.player;
    if (!c || !p || !(n > 0) || p.level >= MAX_LEVEL) return 0;
    let amt = n * (opts.raw ? 1 : (1 + ((p.stats && p.stats.xpPct) || 0) / 100) * rules.erfahrung);
    amt = Math.max(1, Math.round(amt));
    c.xp = Math.max(c.xp || 0, XP_TABLE[p.level] || 0) + amt;
    G.events.emit('player:xp', { amount: amt, total: c.xp, reason: opts.reason || 'kill' });
    while (p.level < MAX_LEVEL && c.xp >= XP_TABLE[p.level + 1]) p.setLevel(p.level + 1);
    if (p.level >= MAX_LEVEL) c.xp = XP_TABLE[MAX_LEVEL];
    return amt;
  }

  /** XP for a kill: the monster's xp (or scaling.monsterXp) × level difference × difficulty; counts the kill. */
  onKill(m) {
    const c = G.character, p = G.player;
    if (!c || !p) return 0;
    c.stats.kills = (c.stats.kills || 0) + 1;
    if (p.level >= MAX_LEVEL) return 0;
    const lvl = m.level || 1;
    const base = Number.isFinite(m.xp) ? m.xp : monsterXp(lvl, m.kind === 'boss' ? 'boss' : m.rank || 'normal');
    if (!(base > 0)) return 0;
    const diff = lvl - p.level;
    let mult = 1;
    if (diff < -5) mult = Math.max(0.1, 1 - 0.1 * (-diff - 5));
    else if (diff > 0) mult = 1 + Math.min(0.25, diff * 0.05);
    return this.addXp(base * mult * getDifficulty(c.difficulty).xpMult);
  }

  /** Set the level directly (dev / debug): XP is moved to the start of that level. */
  setLevel(n) {
    const p = G.player, c = G.character;
    if (!p) return 1;
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.round(n)));
    if (c) c.xp = XP_TABLE[lv];
    p.setLevel(lv);          // emits player:levelup when going up
    this._sync();
    return p.level;
  }

  _sync() {
    const p = G.player, c = G.character;
    if (!p || !c) return;
    if (p.level !== c.level) c.level = p.level;
    if ((c.xp || 0) < XP_TABLE[p.level]) c.xp = XP_TABLE[p.level];
    if (p.level < MAX_LEVEL && c.xp >= XP_TABLE[p.level + 1]) c.xp = XP_TABLE[p.level];   // level lowered by hand
    c.talentPoints = this.unspentPoints(c);
    if (this._lastLevel !== p.level) { this._lastLevel = p.level; G.stats?.compute(p); }
  }

  _onLevelUp(level) {
    const p = G.player, c = G.character;
    if (!p) return;
    this.levelUps++;
    this._lastLevel = level;
    if (c) {
      c.level = level;
      if ((c.xp || 0) < XP_TABLE[level]) c.xp = XP_TABLE[level];
      c.talentPoints = this.unspentPoints(c);
    }
    G.stats?.compute(p);
    if (p.alive) {
      p.hp = p.maxHp;
      if (p.resourceKind === 'mana') p.resource = p.resourceMax;
    }
    if (G.state === 'playing' || G.state === 'paused') this._effect(level);
  }

  /** Pillar of light, rings, particles (+ the generic banner when no HUD level-up banner exists). */
  _effect(level) {
    const p = G.player, fx = G.fx;
    if (!fx) return;
    const x = p.pos.x, z = p.pos.z;
    const col = getClass(p.cls).lightColor || '#ffd890';
    if (typeof fx.column === 'function') {
      // composed here (the FX 'levelup' composite stacks column + ring + light and blooms the screen white)
      fx.column(x, z, { intensity: 0.22, width: 1.0, height: 18, dur: 1.3, color: 0xffb850 });
      fx.ring(x, z, 0xffd36b, 4.2, 0.85, { startRadius: 0.6, thickness: 0.14, intensity: 0.9 });
      fx.ring(x, z, col, 2.6, 0.6, { startRadius: 0.5, thickness: 0.18, intensity: 0.6 });
      // a warm glow, not a white-out: level-ups land mid-fight, inside a pack of bone-white bodies (with a Bulwark Rush
      // bash on the same frame the stacked lights + sparks bloomed into a white blob that hid the hero)
      if (typeof fx.lightFlash === 'function') fx.lightFlash(x, 3.5, z, 0xffb060, 5, 10, 0.8);
    } else {
      const beam = fx.beam(x, z, 0xffd27a, { height: 2, width: 1.15, intensity: 0.85, light: false });
      const t0 = G.time.realNow;
      this._fx.push({ until: t0 + 1.9, fn: (t) => {
        const k = Math.min(1, (t - t0) / 0.35);
        beam.set({ x: p.pos.x, z: p.pos.z, height: 2 + 16 * (1 - Math.pow(1 - k, 3)) });
      }, end: () => beam.remove() });
      G.lights?.flash(x, 3, z, 0xffd8a0, 34, 1.3, 13);
      fx.ring(x, z, 0xffd27a, 5.5, 0.9, { startRadius: 0.4, thickness: 0.22, intensity: 1.6 });
      fx.ring(x, z, col, 3.2, 0.6, { startRadius: 0.2, thickness: 0.4, intensity: 1.3 });
      fx.burst('levelup', x, 0.4, z, { count: 42, lightScale: 0.5 });
    }
    // a few gold motes ABOVE the helm (a white-gold spark cloud at chest height hid the hero for ~0.3 s)
    fx.burst('gold', x, 2.7, z, { count: 5, light: false });
    G.cam?.shake(0.16, 0.4);
    // the HUD shows the level-up banner (it listens to player:levelup); fall back to the generic banner without it
    if (!document.getElementById('hud-levelup')) G.ui?.banner?.(`Level ${level}`, level >= MAX_LEVEL ? 'The Weave bows to you' : 'You grow stronger', 2.6);
  }

  update(dt, realDt) {
    const p = G.player;
    if (p && G.character && p.level !== this._lastLevel && G.state !== 'menu') this._sync();
    if (this._fx.length) {
      const now = G.time.realNow;
      for (let i = this._fx.length - 1; i >= 0; i--) {
        const f = this._fx[i];
        if (now >= f.until) { f.end?.(); this._fx.splice(i, 1); } else f.fn(now);
      }
    }
  }
}
