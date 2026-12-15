// Reusable Arcane UI Effects & Situational HUD State Controller (G.uiEffects)
// Provides lightweight, GPU-accelerated micro-sparks, rune rings, and situational
// body state classes (ew-low-hp, ew-in-combat, ew-hud-hidden, ew-hud-modal).
import { G } from '../core/G.js';
import { loadCSS } from './dom.js';

const ELEMENT_COLORS = {
  fire: '#ff9442',
  frost: '#7ad4ff',
  lightning: '#c7a4ff',
  shadow: '#b87cff',
  physical: '#f2cf88',
  mana: '#5eb8ff',
  health: '#ff645c',
  gold: '#ffd778',
  arcane: '#80f2e6',
};

export class ArcaneEffects {
  constructor() {
    this._activeSparks = 0;
    this._maxSparks = 36;
    this._reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this._combatTimer = 0;
    this._inCombat = false;
    this._lowHp = false;
  }

  init() {
    loadCSS('arcane-ui', './src/ui/styles/arcaneUI.css?v=1');
    G.uiEffects = this;

    // Situational combat aura triggers
    const bumpCombat = () => {
      this._combatTimer = 5.5;
      if (!this._inCombat) {
        this._inCombat = true;
        document.body.classList.add('ew-in-combat');
      }
    };
    G.events?.on('skill:cast', bumpCombat);
    G.events?.on('combat:hit', bumpCombat);
    G.events?.on('player:damaged', bumpCombat);

    G.events?.on('player:levelup', () => {
      const bar = G.ui?.hud?.bar;
      if (bar) this.burst(bar, 'gold', 14);
    });
  }

  /** Tick combat decay (called from HUD update). */
  tick(dt, lowHpActive) {
    if (lowHpActive !== this._lowHp) {
      this._lowHp = !!lowHpActive;
      document.body.classList.toggle('ew-low-hp', this._lowHp);
    }
    if (this._inCombat) {
      this._combatTimer -= dt;
      if (this._combatTimer <= 0 || G.state !== 'playing') {
        this._inCombat = false;
        document.body.classList.remove('ew-in-combat');
      }
    }
  }

  /** Spawn floating arcane micro-sparks from a DOM element's center. */
  burst(targetEl, colorKey = 'gold', count = 6) {
    if (this._reduced || !targetEl || !targetEl.getBoundingClientRect) return;
    if (this._activeSparks >= this._maxSparks) return;
    const rect = targetEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const col = ELEMENT_COLORS[colorKey] || colorKey || '#ffd778';
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const n = Math.min(count, this._maxSparks - this._activeSparks);

    for (let i = 0; i < n; i++) {
      const sp = document.createElement('span');
      sp.className = 'ew-fx-spark';
      const spreadX = (Math.random() - 0.5) * Math.max(26, rect.width * 0.85);
      const spreadY = -(18 + Math.random() * 34);
      const dur = 0.52 + Math.random() * 0.38;
      const ox = cx + (Math.random() - 0.5) * rect.width * 0.55;
      const oy = cy + (Math.random() - 0.5) * rect.height * 0.35;
      sp.style.left = `${ox.toFixed(1)}px`;
      sp.style.top = `${oy.toFixed(1)}px`;
      sp.style.setProperty('--sp-col', col);
      sp.style.setProperty('--sp-dx', `${spreadX.toFixed(1)}px`);
      sp.style.setProperty('--sp-dy', `${spreadY.toFixed(1)}px`);
      sp.style.setProperty('--sp-dur', `${dur.toFixed(2)}s`);
      document.body.appendChild(sp);
      this._activeSparks++;
      setTimeout(() => {
        sp.remove();
        this._activeSparks = Math.max(0, this._activeSparks - 1);
      }, dur * 1000 + 60);
    }
  }

  /** Expanding arcane rune ring around a slot or button (e.g. skill cast / cooldown ready). */
  ring(targetEl, colorKey = 'gold') {
    if (this._reduced || !targetEl || !targetEl.getBoundingClientRect) return;
    const rect = targetEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const col = ELEMENT_COLORS[colorKey] || colorKey || '#ffd778';
    const ring = document.createElement('span');
    ring.className = 'ew-fx-ring';
    const size = Math.max(rect.width, rect.height) * 0.92;
    ring.style.width = `${size.toFixed(0)}px`;
    ring.style.height = `${size.toFixed(0)}px`;
    ring.style.left = `${(rect.left + rect.width * 0.5).toFixed(1)}px`;
    ring.style.top = `${(rect.top + rect.height * 0.5).toFixed(1)}px`;
    ring.style.setProperty('--rg-col', col);
    document.body.appendChild(ring);
    setTimeout(() => ring.remove(), 520);
  }
}

export const arcaneEffects = new ArcaneEffects();
