// Arkanes UI-Kit, Effekte (G.uiEffects): kurze, GPU-freundliche Oberflächeneffekte (nur transform / opacity), einzeln
// oder als benannte Situation. Alles liegt in einer eigenen Ebene #ewk-fx über dem Spiel und nimmt keine Klicks an.
//
// Bausteine (jeder für sich nutzbar):
//   burst(target, color, n)        Funken steigen aus einem Element (oder {x, y}) auf
//   ring(target, color, scale)     Runenring dehnt sich aus
//   shock(target, color)           großer Ring mit Runen (Stufenaufstieg, Ereignis)
//   fly(from, to, color, n, onHit) Glutfunken fliegen in einem Bogen von A nach B (Rohstoffe, Erfahrung)
//   rise(target, text, color)      Zahl / Wort steigt auf und verblasst
//   edge(tone, dur, strength)      Bildschirmrand glüht kurz (gold, ember, blood, life, arcane, frost)
//   sweep(el)                      Lichtschimmer läuft über ein Element
//   motes(el, n, color)            dauerhafte, ruhige Schwebefunken in einem Element (gibt stop() zurück)
//
// Situationen: play(name, opts) – levelUp, eventStart, eventEnd, eventFail, resourceGain, questComplete, heal, mana,
//   hurt, skillReady. Zustände (Klassen am <body>, CSS reagiert): ew-low-hp, ew-in-combat, ew-calm. Die meisten
//   Situationen lösen sich selbst über Spielereignisse aus (init → _wire); Aufrufer können sie auch direkt abspielen.
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { runeRingSVG } from './art.js';

export const FX_COLORS = {
  fire: '#ff9442', frost: '#7ad4ff', lightning: '#c7a4ff', shadow: '#b87cff', physical: '#f2cf88', poison: '#9be36a',
  mana: '#5eb8ff', health: '#ff645c', life: '#7fe08a', gold: '#ffd778', arcane: '#80f2e6', ember: '#ff8a3a',
  blood: '#e3342a', wood: '#d9a066', stone: '#c9c3b8', iron: '#a9c4d6', essence: '#b98cff', food: '#c6e07a', xp: '#ffe08a',
};
const col = (c) => FX_COLORS[c] || c || FX_COLORS.gold;
const MAX_NODES = 72;

function centerOf(t) {
  if (!t) return null;
  if (typeof t.x === 'number' && typeof t.y === 'number' && !t.getBoundingClientRect) return { x: t.x, y: t.y, w: t.w || 24, h: t.h || 24 };
  if (!t.getBoundingClientRect) return null;
  const r = t.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
}

export class UiEffects {
  constructor() {
    this.enabled = true;
    this.reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.nodes = 0;
    this.stats = { played: {}, nodesPeak: 0 };
    this._combatT = 0;
    this._inCombat = false;
    this._low = false;
    this._calmT = 0;
    this._wired = false;
  }

  init() {
    if (this.layer) return this;
    this.layer = el('div', { id: 'ewk-fx', attrs: { 'aria-hidden': 'true' } });
    this.edgeEl = el('div', { class: 'ewk-fx-edge' });
    this.vignette = el('div', { class: 'ewk-fx-vignette' });
    this.layer.append(this.vignette, this.edgeEl);
    document.body.appendChild(this.layer);
    G.uiEffects = this;
    this._wire();
    return this;
  }

  get ok() { return this.enabled && !this.reduced && !!this.layer && document.visibilityState !== 'hidden'; }

  _node(cls, x, y, life, vars) {
    if (this.nodes >= MAX_NODES) return null;
    const n = document.createElement('span');
    n.className = cls;
    n.style.left = `${x.toFixed(1)}px`;
    n.style.top = `${y.toFixed(1)}px`;
    if (vars) for (const k in vars) n.style.setProperty(k, vars[k]);
    this.layer.appendChild(n);
    this.nodes++;
    if (this.nodes > this.stats.nodesPeak) this.stats.nodesPeak = this.nodes;
    setTimeout(() => { n.remove(); this.nodes--; }, life);
    return n;
  }

  // ------------------------------------------------------------------------------------------------ Bausteine
  burst(target, color = 'gold', count = 6) {
    if (!this.ok) return;
    const c = centerOf(target);
    if (!c) return;
    const k = col(color);
    for (let i = 0; i < count; i++) {
      const dur = 0.55 + Math.random() * 0.45;
      this._node('ewk-spark', c.x + (Math.random() - 0.5) * c.w * 0.6, c.y + (Math.random() - 0.5) * c.h * 0.4, dur * 1000 + 80, {
        '--c': k, '--dx': `${((Math.random() - 0.5) * Math.max(30, c.w * 0.9)).toFixed(1)}px`,
        '--dy': `${(-(20 + Math.random() * 42)).toFixed(1)}px`, '--t': `${dur.toFixed(2)}s`,
      });
    }
  }

  ring(target, color = 'gold', scale = 1) {
    if (!this.ok) return;
    const c = centerOf(target);
    if (!c) return;
    const s = Math.max(c.w, c.h) * 0.95 * scale;
    this._node('ewk-ring', c.x, c.y, 620, { '--c': col(color), '--s': `${s.toFixed(0)}px` });
  }

  shock(target, color = 'gold', size = 220) {
    if (!this.ok) return;
    const c = centerOf(target) || { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 };
    const n = this._node('ewk-shock', c.x, c.y, 1300, { '--c': col(color), '--s': `${size}px` });
    if (n) n.innerHTML = runeRingSVG({ n: 16, seed: 9, cls: 'ewk-shock-runes' });
  }

  /** Funken fliegen in einem Bogen von from nach to (Elemente oder Punkte); onHit beim ersten Eintreffen. */
  fly(from, to, color = 'gold', count = 5, onHit = null) {
    const b = centerOf(to);
    if (!this.ok || !b) { if (onHit) onHit(); return; }
    const a = centerOf(from) || { x: innerWidth / 2, y: innerHeight * 0.55, w: 40, h: 40 };
    const k = col(color);
    let hit = false;
    for (let i = 0; i < count; i++) {
      const dur = 0.62 + Math.random() * 0.32 + i * 0.05;
      const sx = a.x + (Math.random() - 0.5) * a.w * 0.6, sy = a.y + (Math.random() - 0.5) * a.h * 0.4;
      const n = this._node('ewk-fly', sx, sy, dur * 1000 + 60, {
        '--c': k, '--fx': `${(b.x - sx).toFixed(1)}px`, '--fy': `${(b.y - sy).toFixed(1)}px`, '--t': `${dur.toFixed(2)}s`,
        '--arc': `${(-30 - Math.random() * 60).toFixed(0)}px`,
      });
      if (n) n.appendChild(document.createElement('i'));
      if (!hit && onHit) { hit = true; setTimeout(onHit, dur * 1000 - 40); }
    }
  }

  rise(target, text, color = 'gold') {
    if (!this.ok) return;
    const c = centerOf(target);
    if (!c) return;
    const n = this._node('ewk-rise', c.x, c.y - c.h * 0.3, 1400, { '--c': col(color) });
    if (n) n.textContent = text;
  }

  /** Bildschirmrand glüht kurz in einem Ton auf. strength 0..1 */
  edge(tone = 'gold', dur = 1.1, strength = 1) {
    if (!this.ok) return;
    const e = this.edgeEl;
    e.style.setProperty('--c', col(tone));
    e.style.setProperty('--k', String(Math.max(0.15, Math.min(1, strength))));
    e.style.setProperty('--t', `${dur}s`);
    e.classList.remove('on');
    void e.offsetWidth;
    e.classList.add('on');
  }

  sweep(node) {
    if (!this.ok || !node || node._sweeping) return;
    node._sweeping = true;
    const s = el('span', { class: 'ewk-sweeper' });
    node.appendChild(s);
    setTimeout(() => { s.remove(); node._sweeping = false; }, 1250);
  }

  /** Ruhige Schwebefunken in einem Element (Kind-Elemente mit Endlos-Animation). */
  motes(node, n = 5, color = 'ember') {
    if (!node || this.reduced) return () => {};
    const box = el('span', { class: 'ewk-motes' });
    for (let i = 0; i < n; i++) {
      const m = el('i');
      m.style.setProperty('--x', `${(8 + Math.random() * 84).toFixed(1)}%`);
      m.style.setProperty('--d', `${(Math.random() * 6).toFixed(2)}s`);
      m.style.setProperty('--t', `${(4.5 + Math.random() * 3.5).toFixed(2)}s`);
      m.style.setProperty('--w', `${((Math.random() - 0.5) * 26).toFixed(0)}px`);
      m.style.setProperty('--c', col(color));
      box.append(m);
    }
    node.appendChild(box);
    return () => box.remove();
  }

  // ------------------------------------------------------------------------------------------------ Situationen
  play(name, o = {}) {
    this.stats.played[name] = (this.stats.played[name] || 0) + 1;
    G.events?.emit?.('ui:fx', { name, ...o });
    const hud = G.ui?.hud;
    const crest = hud?.crest?.el, bar = hud?.plinth;
    switch (name) {
      case 'levelUp':
        this.edge('gold', 1.6, 0.9);
        this.shock(crest || bar, 'gold', 260);
        this.burst(crest || bar, 'gold', 14);
        this.sweep(bar); this.sweep(document.getElementById('crown-hud-bar'));
        document.body.classList.add('ew-fx-levelup');
        setTimeout(() => document.body.classList.remove('ew-fx-levelup'), 2400);
        break;
      case 'eventStart':
        this.edge('ember', 1.4, 0.75);
        if (o.el) { this.ring(o.el, 'ember', 1.2); this.sweep(o.el); }
        break;
      case 'eventEnd':
        this.edge('gold', 1.3, 0.6);
        if (o.el) { this.shock(o.el, 'gold', 200); this.burst(o.el, 'gold', 12); }
        break;
      case 'eventFail':
        this.edge('blood', 1.2, 0.55);
        break;
      case 'questComplete':
        this.edge('gold', 1.0, 0.4);
        if (o.el) this.burst(o.el, 'gold', 8);
        break;
      case 'resourceGain': {
        const card = o.el;
        if (!card) break;
        const c = o.color || o.key || 'gold';
        this.fly(o.from || null, card, c, Math.min(6, 2 + Math.round(Math.log10(Math.max(1, o.amount || 1)) * 1.5)), () => {
          card.classList.remove('ewk-got'); void card.offsetWidth; card.classList.add('ewk-got');
          this.burst(card, c, 3);
        });
        break;
      }
      case 'heal':
        this.edge('life', 0.8, 0.35);
        if (o.el) this.burst(o.el, 'health', 6);
        break;
      case 'mana':
        if (o.el) this.burst(o.el, 'mana', 6);
        break;
      case 'hurt':
        this.edge('blood', 0.55, Math.min(0.8, 0.25 + (o.frac || 0) * 2.5));
        break;
      case 'skillReady':
        if (o.el) { this.ring(o.el, o.color || 'gold'); this.burst(o.el, o.color || 'gold', 4); }
        break;
      default: break;
    }
  }

  /** Zustand an/aus (body-Klassen). */
  setState(name, on) {
    const cls = { lowHp: 'ew-low-hp', combat: 'ew-in-combat', calm: 'ew-calm' }[name];
    if (cls) document.body.classList.toggle(cls, !!on);
  }

  /** Jedes Bild aus dem HUD: Kampf abklingen lassen, Lebensgefahr setzen. */
  tick(dt, lowHp) {
    lowHp = !!lowHp;
    if (lowHp !== this._low) { this._low = lowHp; this.setState('lowHp', lowHp); }
    if (this._inCombat) {
      this._combatT -= dt;
      if (this._combatT <= 0 || G.state !== 'playing') {
        this._inCombat = false;
        this.setState('combat', false);
        this._calmT = 0;
      }
    } else if (G.state === 'playing') {
      // ruhig ist es erst nach einer Weile ohne Kampf
      const was = this._calmT >= 3;
      this._calmT += dt;
      if (!was && this._calmT >= 3) this.setState('calm', true);
    }
  }

  combat() {
    this._combatT = 5.5;
    if (!this._inCombat) { this._inCombat = true; this.setState('combat', true); this.setState('calm', false); }
  }

  _wire() {
    if (this._wired || !G.events) return;
    this._wired = true;
    const ev = G.events;
    const bump = () => this.combat();
    ev.on('skill:cast', bump);
    ev.on('combat:hit', bump);
    ev.on('player:damaged', (e = {}) => {
      bump();
      const p = G.player;
      const frac = p && p.maxHp ? (e.amount || e.dmg || 0) / p.maxHp : 0;
      if (frac > 0.08) this.play('hurt', { frac });
    });
    ev.on('player:levelup', () => this.play('levelUp'));
    ev.on('quest:completed', () => this.play('questComplete', { el: document.getElementById('hud-quests') }));
    ev.on('potion:used', () => this.play('heal', { el: G.ui?.hud?.hpPot?.el }));
    ev.on('manaPotion:used', () => this.play('mana', { el: G.ui?.hud?.mpPot?.el }));
  }
}

export const uiEffects = new UiEffects();

// ------------------------------------------------------------------------------------------------ Prüfstand
/** Entwickler: G.debug.uiFx('levelUp') usw.; ohne Namen die Liste. */
export function installFxDebug() {
  if (!G.debug) return;
  const names = ['levelUp', 'eventStart', 'eventEnd', 'eventFail', 'resourceGain', 'questComplete', 'heal', 'mana', 'hurt', 'skillReady'];
  G.debug.uiFx = (name, o = {}) => {
    if (!name) return names;
    const top = document.querySelector('#crown-hud-bar [data-res-key="gold"]');
    const def = {
      resourceGain: { el: top, key: 'gold', amount: 120 },
      eventStart: { el: document.getElementById('crisis-banner') },
      eventEnd: { el: document.getElementById('crisis-banner') || G.ui?.hud?.crest?.el },
      skillReady: { el: G.ui?.hud?.slots?.[0]?.el, color: 'fire' },
      hurt: { frac: 0.2 },
    };
    uiEffects.play(name, { ...(def[name] || {}), ...o });
    return true;
  };
}
