// Ending sequence (Brief #97): on 'game:ending' (Varkhul defeated; the quest system also arms it ~12 s after his death
// so the hero can gather the loot) → cinematic: letterboxed slow camera flight over the Ash Throne, narration lines from
// src/data/text/ending.js as subtitles, music 'ending', then a credits roll ('Ashfall' names), then a card with the
// character's stats → return to Emberwatch with the next difficulty unlocked + toast. Esc / click skips each phase.
//   G.ending.play() · G.ending.running · G.ending.armFromBoss() · debug: G.debug.ending()
import { G, setState } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { el, injectCSS, clear } from './dom.js';
import { endingFor } from '../data/text/ending.js';
import { QUESTS } from '../data/text/quests.js';

/** Aktuelle Sequenz ('threshold' nach Ystra, 'finale' nach der letzten Hauptquest). */
let KIND = 'threshold';
/** Texte in der aktuellen Spielsprache und Sequenz. */
const txt = () => endingFor(G.i18n?.getLocale?.() || 'de', KIND);
/** Letzte Hauptquest des bisherigen Inhalts: nach ihr kommt der Abspann (rückt mit neuen Kapiteln automatisch nach). */
export function finaleQuestId() {
  let best = null;
  for (const q of QUESTS) if (q.kind === 'main' && !q.pack && typeof q.order === 'number' && (!best || q.order > best.order)) best = q;
  return best ? best.id : null;
}
import { getDifficulty } from '../data/difficulty.js';

const CSS = `
#ending { position: absolute; inset: 0; z-index: 60; pointer-events: auto; cursor: default; }
#ending .bars { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
#ending .bars::before, #ending .bars::after { content: ""; position: absolute; left: 0; right: 0; height: 11vh; background: #000; transition: height 1.4s ease; }
#ending .bars::before { top: 0; } #ending .bars::after { bottom: 0; }
#ending .line { position: absolute; z-index: 3; pointer-events: none; left: 50%; bottom: 17vh; transform: translateX(-50%); width: min(860px, 86vw); text-align: center;
  font-family: var(--font-body); font-style: italic; font-size: 23px; line-height: 1.6; color: #f1e4c6;
  text-shadow: 0 0 18px rgba(0,0,0,.95), 0 0 6px rgba(0,0,0,.9), 0 2px 3px #000; opacity: 0; transition: opacity 1.1s ease;
  padding: 16px 48px; border-radius: 40px; background: radial-gradient(ellipse at center, rgba(4,4,6,.6) 0%, rgba(4,4,6,.4) 55%, rgba(4,4,6,0) 78%); }
#ending .line.show { opacity: 1; }
#ending .line.title { font-family: var(--font-display); font-style: normal; font-size: 84px; letter-spacing: .32em; padding-left: calc(48px + .32em); bottom: 40vh; color: #ffd9a0;
  text-shadow: 0 0 40px rgba(255,120,40,.65), 0 0 12px rgba(255,170,90,.6), 0 3px 4px #000; background: none; }
#ending .veil { position: absolute; inset: 0; z-index: 1; background: #000; opacity: 0; transition: opacity 1.6s ease; pointer-events: none; }
#ending .veil.fast { transition-duration: .8s; }
#ending .veil.on { opacity: 1; }
#ending .skip { position: absolute; z-index: 3; right: 26px; bottom: calc(11vh + 14px); font-size: 13px; color: rgba(220,205,175,.55); letter-spacing: .08em; }
#ending .credits { position: absolute; z-index: 2; inset: 0; overflow: hidden; opacity: 0; transition: opacity 1.2s ease; }
#ending .credits.on { opacity: 1; }
#ending .roll { position: absolute; left: 0; right: 0; top: 100%; text-align: center; will-change: transform; }
#ending .roll .ct { font-family: var(--font-display); font-size: 64px; letter-spacing: .3em; padding-left: .3em; color: #ffd9a0; text-shadow: 0 0 30px rgba(255,120,40,.55); margin-bottom: 6px; }
#ending .roll .h { font-family: var(--font-display); font-size: 14px; letter-spacing: .3em; text-transform: uppercase; color: var(--ember); margin-top: 28px; margin-bottom: 6px; }
#ending .roll .t { font-size: 19px; color: #e4d6b8; line-height: 1.6; font-style: italic; }
#ending .roll .g { height: 60px; }
#ending .card { position: absolute; z-index: 2; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 560px; text-align: center; padding: 26px 30px 24px; opacity: 0; transition: opacity 1s ease; }
#ending .card.on { opacity: 1; }
#ending .card h1 { font-family: var(--font-display); font-weight: normal; font-size: 30px; letter-spacing: .14em; color: #ffd9a0; margin: 4px 0 12px; text-shadow: 0 0 18px rgba(255,120,40,.4); }
#ending .card p { font-size: 16px; line-height: 1.6; color: var(--parch); margin: 0 0 14px; }
#ending .card .stats { display: flex; justify-content: center; gap: 18px; flex-wrap: wrap; margin: 10px 0 16px; font-family: var(--font-display); font-size: 13px; letter-spacing: .08em; color: var(--parch-bright); }
#ending .card .next { font-style: italic; color: var(--parch-dim); font-size: 14.5px; }
#ending .card .unlock { margin: 10px 0 18px; font-family: var(--font-display); letter-spacing: .12em; text-transform: uppercase; font-size: 14px; }
`;

/** Ending scenes, timed to the narration cues in ENDING ('fields' at 15 s, 'town' at 20.4 s). Scene 0 is the Ash Throne
 *  flight set up in play(); the others cut to their area behind the veil. keys(area, hero) → camera keys (spline). */
const SCENES = [
  { at: 0, area: 'ashthrone' },
  { at: 15.0, area: 'greyfields', spline: true, keys: (area) => {
    // a wide, slow flight over the road and the fields toward the chapel (the middle of the intro path), ash falling
    const ip = area.introPath;
    if (ip && ip.pos && ip.pos.length >= 6 && ip.look && ip.look.length >= 6) {
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      return [{ pos: ip.pos[3], look: ip.look[3] }, { pos: ip.pos[4], look: ip.look[4] },
        { pos: mid(ip.pos[4], ip.pos[5]), look: mid(ip.look[4], ip.look[5]) }];
    }
    const sh = area.titleShots && area.titleShots.length >= 2 ? area.titleShots : [{ pos: [20, 14, 20], look: [0, 1, 0] }, { pos: [16, 12, 24], look: [0, 1, 0] }];
    return [{ pos: sh[0].pos, look: sh[0].look, fov: sh[0].fov }, { pos: sh[1].pos, look: sh[1].look, fov: sh[1].fov }];
  } },
  { at: 20.4, area: 'town', spline: false, keys: (area, p) => {
    // shots timed to the lines: the Emberwatch campfire (0, 2) ('someone rings a bell') → the hero by the fire ('you
    // carried it back') → rise over the square ('ASHFALL'); the segment durations sum past the scene end (no snap back)
    const h = p ? { x: p.pos.x, z: p.pos.z } : { x: 1.6, z: 8.6 };
    return [
      { pos: [5.5, 1.6, 8.5], look: [0, 1.1, 2], dur: 0 },
      { pos: [-3.5, 2.0, 7.5], look: [0, 1.2, 2], dur: 5.0, ease: 'sine' },
      { pos: [h.x - 2.4, 1.9, h.z + 3.4], look: [h.x, 1.3, h.z], dur: 1.6 },
      { pos: [h.x + 2.6, 2.2, h.z + 3.6], look: [h.x, 1.4, h.z], dur: 4.4, ease: 'sine' },
      { pos: [h.x + 7, 12, h.z + 15], look: [0, 2, 0], dur: 6.0 },
    ];
  } },
];

function fmtTime(s) {
  s = Math.max(0, Math.round(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

export class Ending {
  init(loop) {
    injectCSS('ending', CSS);
    this.lineEl = el('div', { class: 'line' });
    this.veil = el('div', { class: 'veil' });
    this.roll = el('div', { class: 'roll' });
    this.credits = el('div', { class: 'credits' }, this.roll);
    this.card = el('div', { class: 'card panel interactive' });
    this.skipEl = el('div', { class: 'skip', text: 'Esc — skip' });
    this.el = el('div', { id: 'ending', class: 'hidden', onclick: () => { if (this.phase === 'credits') this._skip(); } },
      el('div', { class: 'bars' }), this.lineEl, this.veil, this.credits, this.card, this.skipEl);
    document.getElementById('ui').appendChild(this.el);
    this.running = false;
    this.phase = null;
    this.armT = -1;
    G.ending = this;
    G.events.on('game:ending', () => this.play('threshold'));
    G.debug.ending = (kind = 'threshold') => this.play(kind);
    // Abspann erst nach der letzten Hauptquest (nur beim echten Abschließen, nie beim Laden eines Spielstands)
    G.events.on('quest:completed', (p) => {
      if (!p || p.questId !== finaleQuestId()) return;
      setTimeout(() => this.play('finale'), 2500);
    });
    loop.add('ending', ORDER.ui - 5, (rdt) => this.update(rdt), { real: true });
  }

  /** Varkhul died: give the hero a moment with the loot, then roll the ending (unless 'game:ending' comes first). */
  armFromBoss() {
    if (this.running || this.armT >= 0) return;
    this.armT = 12;
    setTimeout(() => { if (this.armT >= 0 && !this.running) G.ui?.toast?.('The Silent Station shudders. The fire is going out…', 4); }, 3500);
  }

  play(kind = 'threshold') {
    if (this.running) return;
    KIND = kind === 'finale' ? 'finale' : 'threshold';
    this.kind = KIND;
    // fell together with the king: roll the ending once the hero is back on their feet
    if (G.state === 'dead' || (G.player && G.player.alive === false)) {
      if (!this._waitRespawn) { this._waitRespawn = true; const off = G.events.on('player:respawn', () => { off(); this._waitRespawn = false; setTimeout(() => this.play(kind), 800); }); }
      return;
    }
    if (G.state === 'loading' || G.world?.loadingPromise) { setTimeout(() => this.play(kind), 1000); return; }
    this.running = true;
    this.armT = -1;
    this.t = 0; this.idx = -1; this.phase = 'narration';
    if (KIND === 'threshold') this._gatherLoot();
    const p = G.player;
    this._wasGod = !!p?.god;
    p?.setGod?.(true);
    G.ui.closeAll();
    G.ui.hud?.show?.(false);
    setState('cinematic');
    G.audio?.music?.setArea?.('ending');
    G.audio?.music?.boss?.(null);
    this.el.classList.remove('hidden');
    this.veil.classList.remove('on');
    this.card.classList.remove('on');
    this.credits.classList.remove('on');
    this.skipEl.style.display = '';
    clear(this.card);
    // scene 1 (the king falls, lava, sky): a camera flight over the Ash Throne — or, when the hero already left it
    // (town portal right after the kill), those lines play over black. Scenes 2 and 3 cut to the Grey Fields and to
    // the Emberwatch campfire / the hero (see _cutTo), so the picture follows the narration.
    this.scene = 0; this._busy = false;
    this.veil.classList.remove('fast');
    if (KIND === 'finale') {
      // das Finale wird über Schwarz erzählt, das Spiel bleibt, wo es ist
      G.cam.stopCinematic(false);
      this.veil.classList.add('on');
    } else if (G.world?.id === 'ashthrone') {
      const keys = [
        { pos: [6, 3.6, 10], look: [0, 2, -4] },
        { pos: [-13, 6.5, 5], look: [0, 3, -12] },
        { pos: [-17, 9, -11], look: [0, 5, -18] },
        { pos: [2, 21, -40], look: [0, 0, 2] },
        { pos: [17, 12, -15], look: [0, 2, -2] },
      ];
      G.cam.cinematic(keys.map((k) => ({ ...k, dur: 4 })), null, { spline: true, duration: SCENES[1].at, ease: 'inOut' });
    } else {
      G.cam.stopCinematic(false);
      this.veil.classList.add('on');
    }
    G.events.emit('ending:start', {});
  }

  /** Everything still on the ground goes with the hero: into the bag, else into the shared stash, else it is dropped
   *  at the hero's feet in Emberwatch when the ending returns there — a full bag never destroys the king's loot. */
  _gatherLoot() {
    const L = G.loot;
    this._stashed = 0; this._carry = [];
    if (!L) return;
    L._full = () => {};             // no 'Inventory full' toasts over the cinematic (own property, removed below)
    try {
      for (const r of [...(L.items || [])]) {
        if (!r || r.removed) continue;
        if (L.pickup?.(r.id)) continue;
        if (!r.item) continue;
        if (G.stash && G.stash.add(r.item) >= 0) this._stashed++;
        else this._carry.push(r.item);
        L._remove?.(r);
      }
      for (const r of [...(L.golds || [])]) L._collectGold?.(r);
    } catch (e) { console.warn('[ending] gather loot', e); }
    finally { delete L._full; }
    if (this._stashed) G.save?.write?.('ending-loot');
  }

  /** Cut to another scene behind the black veil (loads the area silently; the narration clock waits for the load). */
  async _cutTo(i) {
    const sc = SCENES[i];
    this.scene = i;
    this._busy = true;
    this.veil.classList.add('fast', 'on');
    await new Promise((r) => setTimeout(r, 850));
    try {
      if (!this.running || this.phase !== 'narration') return;
      if (G.world.has(sc.area) && G.world.id !== sc.area) await G.world.load(sc.area, { state: 'cinematic', silent: true, level: 1 });
      G.monsters?.clear?.();                              // an empty, quiet land for the shot
      if (!this.running || this.phase !== 'narration') return;
      if (G.state !== 'cinematic') setState('cinematic');
      G.ui.closeAll(); G.ui.hud?.show?.(false);
      if (G.ui.bannerEl) { G.ui.bannerEl.classList.remove('show'); G.ui._bannerT = 0; }
      G.audio?.music?.setArea?.('ending');
      G.player?.setGod?.(true);
      const keys = sc.keys(G.world.area || {}, G.player);
      const total = (SCENES[i + 1] ? SCENES[i + 1].at : txt().duration) - sc.at + 1.2;
      if (sc.spline) G.cam.cinematic(keys, null, { spline: true, duration: total, ease: 'inOut' });
      else G.cam.cinematic(keys, null, {});
      this.veil.classList.remove('on');
    } catch (e) {
      console.error('[ending] scene', sc.area, e);
      this.veil.classList.remove('on');
    } finally {
      this._busy = false;
    }
  }

  _afterNarration() { if (txt().credits) this._toCredits(); else this._toCard(); }

  _skip() {
    if (this.phase === 'narration') this._afterNarration();
    else if (this.phase === 'credits') this._toCard();
    else if (this.phase === 'card') this.finish();
  }

  update(rdt) {
    if (this.armT >= 0 && !this.running) {
      if (G.state === 'playing') this.armT -= rdt;
      if (this.armT <= 0) { this.armT = -1; this.play(); }
      return;
    }
    if (!this.running) return;
    const inp = G.input;
    if (inp && inp.pressed('pause')) { inp.consume('pause'); this._skip(); return; }
    if (this.phase === 'narration' && this._busy) return;   // a scene is loading behind the veil
    this.t += rdt;
    if (this.phase === 'narration') {
      const t = this.t;
      const nx = KIND === 'threshold' ? SCENES[this.scene + 1] : null;
      if (nx && t >= nx.at - 1.0) { this._cutTo(this.scene + 1); return; }
      let cur = -1;
      const ENDING = txt().lines;
      for (let i = 0; i < ENDING.length; i++) if (t >= ENDING[i].t) cur = i;
      if (cur !== this.idx) {
        this.idx = cur;
        const L = ENDING[cur];
        this.lineEl.classList.remove('show');
        setTimeout(() => {
          if (!this.running || this.phase !== 'narration' || this.idx !== cur) return;
          this.lineEl.textContent = L.text;
          this.lineEl.classList.toggle('title', L.style === 'title');
          this.lineEl.classList.add('show');
        }, cur === 0 ? 100 : 650);
      }
      const L = ENDING[this.idx];
      if (L && t > L.t + L.dur) this.lineEl.classList.remove('show');
      if (t >= txt().duration) this._afterNarration();
    } else if (this.phase === 'credits') {
      const H = this.roll.offsetHeight || 1200;
      const vh = this.el.offsetHeight || window.innerHeight;
      const speed = 70;   // px / s
      const y = -(this.t - 1.2) * speed;
      this.roll.style.transform = `translateY(${Math.min(0, y)}px)`;
      if (-y > H + vh * 0.55) this._toCard();
    }
  }

  _toCredits() {
    this.phase = 'credits'; this.t = 0;
    this.lineEl.classList.remove('show');
    this.veil.classList.add('on');
    clear(this.roll);
    for (const c of txt().credits) {
      if (c.title) this.roll.appendChild(el('div', { class: 'ct', text: c.title }));
      else if (c.h) this.roll.appendChild(el('div', { class: 'h', text: c.h }));
      else if (c.t) this.roll.appendChild(el('div', { class: 't', text: c.t }));
      else this.roll.appendChild(el('div', { class: 'g' }));
    }
    this.roll.style.transform = 'translateY(0)';
    setTimeout(() => { if (this.phase === 'credits') this.credits.classList.add('on'); }, 600);
  }

  _toCard() {
    this.phase = 'card'; this.t = 0;
    this.credits.classList.remove('on');
    this.veil.classList.add('on');
    this.skipEl.style.display = 'none';
    // the next tier opens now; shown on the card and as a toast in Emberwatch
    const D = G.difficulty;
    const before = G.character?.unlockedDifficulty;
    this.unlocked = KIND === 'threshold' ? (D?.unlockNext?.() || null) : null;
    const fresh = this.unlocked && before !== G.character?.unlockedDifficulty;
    const c = G.character || {};
    const fill = (s) => s.replace('{name}', c.name || 'Wanderer').replace('{level}', String(G.player?.level || c.level || 1))
      .replace('{kills}', String(c.stats?.kills || 0)).replace('{deaths}', String(c.stats?.deaths || 0)).replace('{playtime}', fmtTime(c.stats?.playtime));
    const nt = this.unlocked ? getDifficulty(this.unlocked) : null;
    const ENDING_CARD = txt().card;
    clear(this.card);
    this.card.append(
      el('div', { class: 'panel-title', text: ENDING_CARD.panel }),
      el('h1', { text: ENDING_CARD.title }),
      el('p', { text: fill(ENDING_CARD.body) }),
      el('div', { class: 'stats' }, ...ENDING_CARD.stats.map((s) => el('span', { text: fill(s) }))),
      nt ? el('div', { class: 'unlock', style: `color:${nt.color}`, text: `${fresh ? ENDING_CARD.unlocked : ENDING_CARD.open}: ${nt.name}` }) : null,
      el('p', { class: 'next', text: ENDING_CARD.next }),
      el('button', { class: 'btn primary', id: 'ending-return', text: ENDING_CARD.button, onclick: (e) => { e.stopPropagation(); this.finish(); } }));
    setTimeout(() => this.card.classList.add('on'), 400);
    this._fresh = fresh;
  }

  async finish() {
    if (!this.running || this.phase === 'leaving') return;
    this.phase = 'leaving';
    if (KIND === 'finale') return this._finishFinale();
    const c = G.character;
    if (c) {
      c.flags ||= {};
      c.flags.varkhul = true;
      c.flags.gameCompleted = (c.flags.gameCompleted || 0) + 1;
    }
    if (G.quests && G.quests.state('ashKing') !== 'done') G.quests.complete('ashKing');
    if (!this.unlocked) this.unlocked = G.difficulty?.unlockNext?.() || null;
    G.cam.stopCinematic(false);
    G.cam.mode = 'follow';
    if (G.player) G.cam.follow(G.player);
    G.player?.setGod?.(this._wasGod);
    G.save?.write?.('ending');
    const dest = G.world.has('town') ? 'town' : 'greyfields';
    this.el.classList.add('hidden');
    this.card.classList.remove('on');
    this.veil.classList.remove('on');
    try { await G.world.load(dest, { state: 'playing', level: 1 }); } catch (e) { console.error('[ending] return', e); setState('playing'); }
    G.ui.hud?.show?.(true);
    this.running = false;
    this.phase = null;
    if (this.unlocked) {
      const t = getDifficulty(this.unlocked);
      G.ui?.toast?.(`${t.name} difficulty is open. Choose it at the station or in the quest log (J).`, 6);
      G.audio?.music?.stinger?.('difficulty');
    }
    G.ui?.banner?.('Hallstein', 'The fire still burns', 3);
    const carry = this._carry || [];
    this._carry = [];
    const p = G.player;
    if (carry.length && G.loot?.drop && p) {
      carry.forEach((it, k) => { const a = k * 2.4; G.loot.drop(it, p.pos.x + Math.cos(a) * 1.6, p.pos.z + Math.sin(a) * 1.6, { burst: true, delay: k * 0.08 }); });
      G.ui?.toast?.(`Your bag and the stash were full: ${carry.length} of Solvar's spoils lie at your feet.`, 6);
    }
    if (this._stashed) G.ui?.toast?.(`${this._stashed} item${this._stashed > 1 ? 's' : ''} you could not carry from the Silent Station wait in your stash.`, 6);
    this._stashed = 0;
    G.save?.write?.('ending');
    G.events.emit('ending:done', { unlocked: this.unlocked });
  }

  /** Nach dem Finale: zurück ins Spiel, genau dort, wo der Held stand. */
  _finishFinale() {
    const c = G.character;
    if (c) { c.flags ||= {}; c.flags.finaleSeen = finaleQuestId(); }
    G.cam.stopCinematic(false);
    G.cam.mode = 'follow';
    if (G.player) G.cam.follow(G.player);
    G.player?.setGod?.(this._wasGod);
    this.el.classList.add('hidden');
    this.card.classList.remove('on');
    this.veil.classList.remove('on');
    this.credits.classList.remove('on');
    setState('playing');
    G.audio?.music?.setArea?.(G.world?.id || 'town');
    G.ui.hud?.show?.(true);
    this.running = false;
    this.phase = null;
    G.save?.write?.('finale');
    G.events.emit('ending:done', { unlocked: null, kind: 'finale' });
  }
}
