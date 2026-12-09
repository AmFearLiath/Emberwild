// Kill-streak banner (Brief #54, DESIGN §9): centre-top "MASSACRE ×47" with original tier words at 10 / 25 / 50 / 100+.
// Pops on every kill, shakes when a new tier is reached, counts up toward the real streak, and when the streak ends
// shows the bonus experience before it fades.
//
// Listens to: `killstreak` {count} (one per kill, from G.killstreak) and `killstreak:end` {count, bonus} (bonus XP).
// If no end event arrives, the banner closes itself after the chain window (2.5 s) has passed without a kill.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { KILL_STREAK, streakBonusXp } from '../../data/progression.js';

/** Tier words (original) + colours. */
export const STREAK_TIERS = [
  { min: 100, word: 'Worldburner', color: '#ff3a6a', glow: 'rgba(255,40,100,0.75)' },
  { min: 50, word: 'Gravemaker', color: '#ff5a2a', glow: 'rgba(255,70,30,0.7)' },
  { min: 25, word: 'Massacre', color: '#ff9a2a', glow: 'rgba(255,140,40,0.65)' },
  { min: 10, word: 'Reaping', color: '#ffd54a', glow: 'rgba(255,200,70,0.55)' },
];
export function streakTier(n) { return STREAK_TIERS.find((t) => n >= t.min) || null; }
/** 12345 → "12,345" without Intl: the first toLocaleString() of a session builds ICU number data (~8.5 ms frame hitch
 *  exactly when the first streak ended). */
export const groupDigits = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export class StreakBanner {
  constructor() {
    this.count = 0;       // real streak
    this.shown = 0;       // counted-up number on screen
    this.tier = null;
    this.state = 'off';   // off | live | ending
    this.idle = 0;
    this.endT = 0;
    this.xpDuring = 0;
  }

  mount(root) {
    this.word = el('div', { class: 'sk-word' });
    this.num = el('div', { class: 'sk-num' });
    this.bonus = el('div', { class: 'sk-bonus' });
    this.timerFill = el('i');
    this.timer = el('div', { class: 'sk-timer' }, this.timerFill);
    this.inner = el('div', { class: 'sk-inner' }, this.word, this.num);
    this.el = el('div', { id: 'hud-streak' }, this.inner, this.timer, this.bonus);
    root.appendChild(this.el);
    G.events.on('killstreak', (p) => this.onKill(p || {}));
    G.events.on('killstreak:end', (p) => this.onEnd(p || {}));
    G.events.on('player:xp', (p) => { if (this.count > 1 && this.state !== 'ending') this.xpDuring += +p?.amount || 0; });
    G.events.on('area:exit', () => this.reset());
  }

  reset() { this.state = 'off'; this.count = 0; this.shown = 0; this.tier = null; this.xpDuring = 0; this.el.classList.remove('show', 'ending'); }

  _restart(cls) {
    this.inner.classList.remove(cls);
    void this.inner.offsetWidth; // restart the CSS animation
    this.inner.classList.add(cls);
  }

  onKill(p) {
    if (p.ended) return this.onEnd(p);
    const n = Math.max(0, p.count | 0);
    if (n < this.count && this.state === 'live') this.onEnd({ count: this.count });
    if (n <= 1) this.xpDuring = 0;
    this.count = n;
    this.idle = 0;
    if (n < KILL_STREAK.bannerMin) return;
    const tier = streakTier(n);
    if (this.state !== 'live') {
      this.state = 'live';
      this.shown = Math.max(KILL_STREAK.bannerMin - 1, Math.min(this.shown, n - 1));
      this.bonus.textContent = '';
      this.el.classList.remove('ending');
      this.el.classList.add('show');
    }
    if (tier !== this.tier) {
      this.tier = tier;
      this.word.textContent = tier.word;
      this.el.style.setProperty('--sk-col', tier.color);
      this.el.style.setProperty('--sk-glow', tier.glow);
      this.el.dataset.tier = String(STREAK_TIERS.length - STREAK_TIERS.indexOf(tier));
      this._restart('shake');
    } else this._restart('pop');
  }

  onEnd(p) {
    if (this.state !== 'live') { this.count = 0; this.xpDuring = 0; return; }
    const n = Math.max(this.count, p.count | 0);
    let bonus = Number.isFinite(p.bonusXp) ? p.bonusXp : Number.isFinite(p.bonus) ? p.bonus : null;
    if (bonus === null && G.killstreak && G.killstreak.lastEnded === n && Number.isFinite(G.killstreak.lastBonus)) bonus = G.killstreak.lastBonus;
    if (bonus === null && this.xpDuring > 0) bonus = streakBonusXp(n, this.xpDuring);
    this.count = n;
    this.shown = n;
    this.num.textContent = `×${n}`;
    this.state = 'ending';
    this.endT = 2.6;
    this.bonus.textContent = bonus > 0 ? `+${groupDigits(bonus)} bonus experience` : `Streak of ${n}`;
    this.el.classList.add('ending');
    this.xpDuring = 0;
    this.count = 0;
  }

  update(dt) {
    if (this.state === 'off') return;
    if (this.state === 'live') {
      // count up toward the real number (fast, never skipping the satisfying tick)
      if (this.shown < this.count) {
        this.shown = Math.min(this.count, this.shown + Math.max(14 * dt, (this.count - this.shown) * 9 * dt));
        const t = `×${Math.floor(this.shown)}`;
        if (t !== this._lastNum) { this.num.textContent = t; this._lastNum = t; }
      }
      this.idle += dt;
      // chain window left (G.killstreak.remaining 0..1, else estimated from the time since the last kill)
      const win0 = G.killstreak?.window ?? KILL_STREAK.window;
      const rem = Number.isFinite(G.killstreak?.remaining) && G.killstreak.count > 0 ? G.killstreak.remaining : Math.max(0, 1 - this.idle / win0);
      const q = Math.round(rem * 60) / 60;
      if (q !== this._lastRem) { this._lastRem = q; this.timerFill.style.transform = `scaleX(${q})`; }
      const win = win0 + 0.35;
      if (this.idle > win) this.onEnd({ count: this.count });
    } else if (this.state === 'ending') {
      this.endT -= dt;
      if (this.endT <= 0) { this.state = 'off'; this.el.classList.remove('show', 'ending'); this.tier = null; this._lastNum = ''; }
    }
  }
}
