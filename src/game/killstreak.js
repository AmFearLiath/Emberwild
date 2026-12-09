// Kill streak (Brief #54, DESIGN §9; contract): kills within 2.5 s chain; 'killstreak' {count} per kill (the HUD shows
// "Massacre ×N" from 10, audio plays the tier stingers); when the chain breaks the hero gets streak × 2 % (cap +100 %)
// of the XP earned during the streak as bonus XP ('killstreak:end' {count, bonus}).
import { G } from '../core/G.js';
import { KILL_STREAK, streakBonusXp } from '../data/progression.js';

export class KillStreak {
  constructor() {
    this.count = 0;
    this.timer = 0;
    this.xpDuring = 0;
    this.best = 0;
    this.lastBonus = 0;
    this.lastEnded = 0;
  }

  init() {
    G.killstreak = this;
    G.events.on('player:death', () => this.end(false));
    G.events.on('area:exit', () => this.end(true));
  }

  get window() { return KILL_STREAK.window; }
  /** 0..1 of the chain window left (HUD timer bar). */
  get remaining() { return this.count > 0 ? Math.max(0, this.timer / KILL_STREAK.window) : 0; }

  onKill(xp = 0) {
    if (this.timer <= 0) { this.count = 0; this.xpDuring = 0; }
    this.count++;
    this.xpDuring += xp || 0;
    this.timer = KILL_STREAK.window;
    if (this.count > this.best) this.best = this.count;
    G.events.emit('killstreak', { count: this.count, xp: this.xpDuring });
  }

  /** Close the streak; award the bonus unless the hero died. */
  end(award = true) {
    if (this.count <= 0) return 0;
    const count = this.count;
    const bonus = award ? streakBonusXp(count, this.xpDuring) : 0;
    this.count = 0; this.timer = 0; this.xpDuring = 0;
    this.lastEnded = count;
    let got = 0;
    if (bonus > 0 && G.progression) got = G.progression.addXp(bonus, { raw: true, reason: 'streak' });
    this.lastBonus = got;
    G.events.emit('killstreak:end', { count, bonus: got });
    return got;
  }

  update(dt) {
    if (this.count <= 0 || !(dt > 0)) return;
    this.timer -= dt;
    if (this.timer <= 0) this.end(true);
  }
}
