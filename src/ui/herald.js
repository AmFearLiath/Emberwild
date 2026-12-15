// Der Herold: schmale Einblendungen für Ereignisse (Auftrag erfüllt, Ereignis abgeschlossen, Boss besiegt, Errungenschaft …).
// Sie stehen kurz oben in der Mitte, nehmen keine Klicks an, halten das Spiel nicht an und kommen nacheinander.
//
//   G.ui.notify({ kind, title, text?, kicker?, gains?: [{ label, value }], dur?, urgent?, key? })
//     kind    quest · event · danger · boss · shrine · unlock · achievement · town · tale
//     urgent  Warnung, die sofort gelesen werden muss (Welle, Hinterhalt, Bossphase): drängt sich vor
//     key     gleiche key ersetzt eine noch wartende oder gerade sichtbare Meldung
//   G.ui.whenCalm(fn)   führt fn sofort aus, wenn niemand kämpft, sonst sobald der Kampf vorbei ist (Lesetexte, Fenster)
//   G.ui.fighting()     kämpft der Held gerade?
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';

const ICON = {
  quest: 'M6 3h10l3 3v15H6zM9 9h7M9 13h7M9 17h4',
  event: 'M5 21V4M5 4c5-3 9 3 14 0v9c-5 3-9-3-14 0',
  danger: 'M12 3l9.5 17h-19zM12 9v5M12 17v.5',
  boss: 'M5 11a7 7 0 0114 0v4l-3 1v4H8v-4l-3-1zM9 11.5v1.5M15 11.5v1.5M12 15v1.5',
  shrine: 'M12 3c3 4 5 6 5 10a5 5 0 01-10 0c0-2 1-3 2-5 1 2 2 2 2 2s1-3 1-7M8 21h8',
  unlock: 'M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z',
  achievement: 'M7 4h10v6a5 5 0 01-10 0zM7 6H4c0 4 1 5 3 5M17 6h3c0 4-1 5-3 5M12 15v4M8 20h8',
  town: 'M3 21V11l5-4 5 4v10M13 21V8l4-4 4 4v13M3 21h18M7 21v-5h2v5',
  tale: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
};
const SHOW = { quest: 4.2, boss: 4.2, achievement: 4.6, danger: 3 };
const FADE = 0.55;            // Sekunden fürs Ausblenden (wie .hr-card.out)
const CALM_AFTER = 1.2;       // so lange muss Ruhe sein, bevor ein Lesetext aufgeht
const GIVE_UP = 12;           // ohne Treffer gilt der Kampf danach als vorbei, auch wenn ein Gegner noch lauert

export class Herald {
  init(root) {
    loadCSS('herald', './src/ui/styles/herald.css?v=3');
    this.queue = []; this.cur = null; this.calm = []; this.calmT = 0; this.checkT = 0;
    this.el = el('div', { id: 'herald', attrs: { 'aria-live': 'polite' } });
    root.append(this.el);
    G.events.on('state:changed', ({ to } = {}) => { if (to === 'menu') this.clear(); });
  }

  clear() { this.queue.length = 0; this.calm.length = 0; if (this.cur) { this.cur.el.remove(); this.cur = null; } }

  // ------------------------------------------------------------------------------------------------ Einblendungen
  notify(n) {
    if (!n || !n.title) return;
    if (n.key) {
      const at = this.queue.findIndex((q) => q.key === n.key);
      if (at >= 0) { this.queue[at] = n; return; }
      if (this.cur && this.cur.n.key === n.key) this._leave();
    }
    if (n.urgent) {
      this.queue.unshift(n);
      if (this.cur && !this.cur.n.urgent && !this.cur.out) { if (this.cur.t > 1.2) this.queue.splice(1, 0, { ...this.cur.n, key: undefined }); this._leave(); }
    } else this.queue.push(n);
    while (this.queue.length > 6) { const i = this.queue.findIndex((q) => !q.urgent); this.queue.splice(i < 0 ? 0 : i, 1); }
  }

  _show(n) {
    const kind = ICON[n.kind] ? n.kind : 'event';
    const icon = el('span', { class: 'hr-icon', html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[kind]}"/></svg>` });
    const gains = (n.gains || []).filter((g) => g && g.value);
    const card = el('div', { class: `hr-card hr-${kind}${n.urgent ? ' urgent' : ''}` },
      el('div', { class: 'hr-head' }, el('i'), icon, el('i')),
      el('div', { class: 'hr-kicker', text: n.kicker || G.t(`herald.${kind}`) }),
      el('div', { class: 'hr-title', text: n.title }),
      n.text ? el('div', { class: 'hr-text', text: n.text }) : null,
      gains.length ? el('div', { class: 'hr-gains' }, gains.map((g, i) => el('span', { style: { animationDelay: `${0.35 + i * 0.08}s` } }, el('b', { text: `+${g.value}` }), ` ${g.label}`))) : null);
    this._place();
    this.el.append(card);
    // längere Texte bleiben länger; warten noch andere, geht es etwas zügiger
    const read = Math.min(3, (n.text || '').length / 45) + gains.length * 0.15;
    this.cur = { n, el: card, t: (n.dur || SHOW[kind] || 3.6) + (n.dur ? 0 : read), out: false };
  }

  _leave() { const c = this.cur; if (!c || c.out) return; c.out = true; c.t = FADE; c.el.classList.add('out'); }

  /** Im oberen Drittel, etwas zur Mitte hin, und unter allem, was oben schon steht (Kronenleiste, Bossleiste). */
  _place() {
    let y = Math.round(window.innerHeight * 0.24);
    for (const id of ['crown-hud-bar', 'boss-bar', 'ui-banner']) {
      const e = document.getElementById(id);
      if (!e) continue;
      if (id === 'boss-bar' && !G.ui.bossBar?.visible) continue;
      if (id === 'ui-banner' && !e.classList.contains('show')) continue;
      const r = e.getBoundingClientRect();
      if (r.height > 0 && r.bottom < window.innerHeight * 0.45) y = Math.max(y, r.bottom + (id === 'boss-bar' ? 24 : 10));
    }
    this.el.style.top = `${Math.round(y)}px`;
  }

  // ------------------------------------------------------------------------------------------------ Ruhe abwarten
  fighting() {
    const p = G.player;
    if (!p || !p.alive) return false;
    if (p.inCombat?.()) return true;
    if (G.bosses?.active?.alive && G.bosses.active.state !== 'idle') return true;
    if (G.time.now - (p.lastCombatT ?? -99) > GIVE_UP) return false;
    for (const m of G.monsters?.list || []) {
      if (m.alive && m.aggro && m.faction === 'enemy' && (m.pos.x - p.pos.x) ** 2 + (m.pos.z - p.pos.z) ** 2 < 26 * 26) return true;
    }
    return false;
  }

  whenCalm(fn) {
    if (!this.calm.length && !this.fighting()) { fn(); return true; }
    this.calm.push(fn);
    this.calmT = 0;
    return false;
  }

  update(dt) {
    if (G.state !== 'playing') return;
    const ui = G.ui;
    const free = !ui.stack.length && !ui.popupOpen();
    // aufgeschobene Lesetexte und Fenster, immer nur eines auf einmal
    if (this.calm.length) {
      this.checkT -= dt;
      if (this.checkT <= 0) { this.checkT = 0.25; this.calmT = free && !this.fighting() ? this.calmT + 0.25 : 0; }
      if (this.calmT >= CALM_AFTER) { this.calmT = 0; try { this.calm.shift()(); } catch (e) { console.error('[herald] whenCalm', e); } }
    }
    if (G.ui.hud?.levelUntil > performance.now()) return;   // Stufenaufstieg hat Vorrang (hud.js levelUp)
    if (this.cur) {
      this.cur.t -= dt * (this.queue.length && !this.cur.out ? 1.35 : 1);
      if (this.cur.t <= 0) { if (this.cur.out) { this.cur.el.remove(); this.cur = null; } else this._leave(); }
    } else if (this.queue.length && free && !(ui._bannerT > 0.2) && !ui.bannerEl?.classList.contains('show') && !G.buildMode?.active) this._show(this.queue.shift());
  }
}

const GAIN = ['xp', 'gold', 'wood', 'stone', 'iron', 'essence', 'food'];
/** Belohnungsobjekt { xp, gold, wood … } → Zeilen für notify({ gains }) */
export function gainsOf(r) { return r ? GAIN.filter((k) => r[k] > 0).map((k) => ({ value: Math.round(r[k]), label: G.t(`herald.gain_${k}`) })) : []; }
