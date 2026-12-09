// Title screen (Brief #101): CSS logotype + menu over the LIVE Grey Fields scene with a slow camera drift.
// Menu: New Game, Continue (only if a save exists), Settings, Credits.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';
import { verifyEngineState } from '../engine/verification.js';

const CSS = `
#title { position: absolute; inset: 0; pointer-events: none; }
#title .shade { position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(4,5,8,.55) 0%, rgba(4,5,8,0) 32%, rgba(4,5,8,0) 55%, rgba(4,5,8,.78) 100%),
              radial-gradient(ellipse at 50% 30%, transparent 35%, rgba(0,0,0,.45) 100%); }
#title .logo-wrap { position: absolute; top: 11vh; left: 0; right: 0; text-align: center; }
#title .logo { display: inline-block; font-family: var(--font-display); font-weight: 700; font-size: clamp(64px, 9.5vw, 138px);
  letter-spacing: .3em; padding-left: .3em; line-height: 1; text-transform: uppercase;
  background: linear-gradient(180deg, #fbf1dc 0%, #d9c7a2 38%, #8c6c4a 54%, #e07a2a 74%, #6a1c06 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 22px rgba(255,110,30,.32)) drop-shadow(0 4px 2px rgba(0,0,0,.95));
  animation: logoGlow 4.5s ease-in-out infinite; }
@keyframes logoGlow { 0%,100% { filter: drop-shadow(0 0 22px rgba(255,110,30,.30)) drop-shadow(0 4px 2px rgba(0,0,0,.95)); }
  50% { filter: drop-shadow(0 0 34px rgba(255,120,40,.48)) drop-shadow(0 4px 2px rgba(0,0,0,.95)); } }
#title .rule { position: relative; width: min(560px, 60vw); height: 14px; margin: 18px auto 0; }
#title .rule::before { content: ""; position: absolute; left: 0; right: 0; top: 6px; height: 1px;
  background: linear-gradient(90deg, transparent, #8a5a30 20%, #ffb060 50%, #8a5a30 80%, transparent); }
#title .rule::after { content: ""; position: absolute; left: 50%; top: 1px; width: 10px; height: 10px; transform: translateX(-50%) rotate(45deg);
  background: radial-gradient(circle, #fff1c8, var(--ember) 60%, #6a1c06); box-shadow: 0 0 12px var(--ember); }
#title .tagline { position: relative; isolation: isolate; display: inline-block; margin-top: 8px; padding: 9px 46px 9px calc(46px + .42em);
  font-family: var(--font-display); font-size: 15px; letter-spacing: .42em; text-transform: uppercase;
  color: rgba(240,229,206,.96); text-shadow: 0 0 4px #000, 0 0 10px rgba(0,0,0,.95), 0 1px 3px #000; }
/* a soft smoke-dark band behind the tagline: it sits over the moon glow in the title drift */
#title .tagline::before { content: ""; position: absolute; inset: -18px -36px; z-index: -1; border-radius: 50%;
  background: radial-gradient(ellipse closest-side at center, rgba(5,6,9,.8) 0%, rgba(5,6,9,.62) 48%, rgba(5,6,9,.25) 78%, rgba(5,6,9,0) 100%);
  filter: blur(4px); }
#title .menu { position: absolute; left: 50%; bottom: 13vh; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: auto; }
#title .mi { position: relative; font-family: var(--font-display); font-size: 21px; letter-spacing: .26em; text-transform: uppercase; padding: 9px 34px 9px calc(34px + .26em);
  color: rgba(222,208,178,.82); background: none; border: none; cursor: pointer; text-shadow: 0 2px 4px #000; transition: color .15s, letter-spacing .2s, text-shadow .15s; }
#title .mi::before, #title .mi::after { content: ""; position: absolute; top: 50%; width: 0; height: 1px; background: linear-gradient(90deg, transparent, var(--ember)); transition: width .2s; }
#title .mi::before { right: 100%; margin-right: -26px; }
#title .mi::after { left: 100%; margin-left: -26px; transform: scaleX(-1); }
#title .mi:hover, #title .mi:focus-visible { color: #fff4dc; letter-spacing: .3em; text-shadow: 0 0 16px rgba(255,140,50,.75), 0 2px 4px #000; outline: none; }
#title .mi:hover::before, #title .mi:hover::after { width: 40px; }
#title .mi .sub { display: block; font-family: var(--font-body); font-size: 12px; letter-spacing: .08em; text-transform: none; color: var(--parch-dim); margin-top: 2px; }
#title .foot { position: absolute; left: 22px; right: 22px; bottom: 16px; display: flex; justify-content: space-between; font-size: 12px; color: rgba(200,190,170,.5); text-shadow: 0 1px 2px #000; }
#credits .body { padding: 18px 30px 26px; max-height: 60vh; text-align: center; line-height: 1.7; }
#credits h3 { font-family: var(--font-display); letter-spacing: .2em; font-weight: normal; color: var(--ember-hot); font-size: 13px; text-transform: uppercase; margin: 18px 0 4px; }
#heroes .body { padding: 14px 18px 18px; max-height: 62vh; }
#heroes .hero-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; margin-bottom: 6px; border: 1px solid rgba(140,108,74,.35); background: rgba(10,9,8,.55); }
#heroes .hero-row.last { border-color: rgba(224,122,42,.6); }
#heroes .hero-info { flex: 1; min-width: 0; }
#heroes .hero-name { font-family: var(--font-display); font-size: 17px; letter-spacing: .1em; color: var(--parch-bright); }
#heroes .hero-sub { font-size: 13px; color: var(--parch-dim); margin-top: 2px; }
#heroes .btn { padding: 6px 14px; font-size: 13px; }
#heroes .hero-del.armed { color: #ff8a6a; border-color: #a33; }
#heroes .note { font-size: 12.5px; color: var(--parch-dim); text-align: center; margin-top: 10px; }
`;

export class TitleScreen {
  constructor() {
    this.cine = null;
  }

  init() {
    injectCSS('title', CSS);
    this.el = el('div', { id: 'title', class: 'hidden' },
      el('div', { class: 'shade' }),
      el('div', { class: 'logo-wrap' },
        el('div', { class: 'logo', text: 'Emberwild' }),
        el('div', { class: 'rule' }),
        el('div', { class: 'tagline', text: 'The Crown, The Blade & The Wild' })),
      this.menuEl = el('div', { class: 'menu' }),
      (this.footEl = el('div', { class: 'foot' },
        (this.footLeftEl = el('span', { class: 'title-foot-left' })),
        (this.footRightEl = el('span', { class: 'title-foot-right' })))),
    );
    this._updateVersionFoot();
    document.getElementById('ui').appendChild(this.el);

    // credits panel
    const credits = el('div', { id: 'credits', class: 'panel interactive', style: 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,90vw);' },
      el('div', { class: 'panel-title', text: 'Credits' }),
      el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('credits') }),
      el('div', { class: 'body scroll' },
        el('div', { class: 'dim', text: 'EMBERWILD is an original game. Every model, texture, sound and line of text was made for it.' }),
        el('h3', { text: 'Engine & Systems' }), el('div', { text: 'Built on three.js (MIT) — plain ES modules, no bundler' }),
        el('h3', { text: 'Art' }), el('div', { text: 'Procedural geometry and Blender-generated models' }),
        el('h3', { text: 'Music & Sound' }), el('div', { text: 'Synthesised at runtime with the Web Audio API' }),
        el('h3', { text: 'World & Lore' }), el('div', { text: 'The kingdom of Ashfall, the Ember Order and the Ash King' }),
        el('div', { style: 'margin-top:22px', class: 'dim', text: 'Thank you for carrying the fire.' })),
    );
    G.ui.register('credits', { el: credits, modal: true });

    // hero select (Brief #9 / #83): every saved character can be played again (they share one stash)
    this.heroList = el('div', { class: 'list' });
    const heroes = el('div', { id: 'heroes', class: 'panel interactive', style: 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,92vw);' },
      el('div', { class: 'panel-title', text: G.t?.('menu.choose_hero_title') || 'Choose Your Hero' }),
      el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('heroes') }),
      el('div', { class: 'body scroll' }, this.heroList,
        el('div', { class: 'note', text: G.t?.('menu.shared_stash_note') || 'All heroes share the stash in Emberwatch.' })));
    G.ui.register('heroes', { el: heroes, modal: true, onOpen: () => this._buildHeroes() });
    G.events.on('locale:changed', () => {
      if (G.ui.isOpen('title') || G.state === 'menu') this._buildMenu();
    });
  }

  _buildHeroes() {
    const list = this.heroList;
    list.innerHTML = '';
    const last = G.save.lastCharacter();
    const chars = [...G.save.characters].sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (!chars.length) { G.ui.close('heroes'); this._buildMenu(); return; }
    for (const c of chars) {
      const areaId = c.location?.area;
      const areaName = (areaId && G.world.registry?.get?.(areaId)?.name) || areaId || '';
      const done = c.flags?.gameCompleted ? ' · Ash King slain' : '';
      const del = el('button', { class: 'btn hero-del', text: G.t?.('menu.delete') || 'Delete', onclick: (e) => {
        e.stopPropagation();
        const conf = G.t?.('menu.delete_confirm') || 'Sure?';
        const delTxt = G.t?.('menu.delete') || 'Delete';
        if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = conf; setTimeout(() => { if (del.isConnected) { del.classList.remove('armed'); del.textContent = delTxt; } }, 3000); return; }
        G.save.remove(c.id);
        this._buildHeroes();
        this._buildMenu();
      } });
      list.appendChild(el('div', { class: 'hero-row' + (last && last.id === c.id ? ' last' : ''), dataset: { hero: c.id } },
        el('div', { class: 'hero-info' },
          el('div', { class: 'hero-name', text: c.name || 'Wanderer' }),
          el('div', { class: 'hero-sub', text: `${cap(c.cls)} · ${G.t?.('common.level') || 'Level'} ${c.level || 1}${areaName ? ' · ' + areaName : ''}${done}` })),
        el('button', { class: 'btn primary hero-play', text: G.t?.('menu.play') || 'Play', onclick: (e) => { e.stopPropagation(); G.ui.close('heroes'); this.onContinue?.(c); } }),
        del));
    }
  }

  /** Show the title over the live area (already loaded with state 'menu'). */
  show() {
    this._updateVersionFoot();
    this._buildMenu();
    G.player?.setActive(false);
    this.el.classList.remove('hidden');
    this.el.style.opacity = '1';
    this.startDrift();
    if (G.authDialog?._updateBadge) G.authDialog._updateBadge();
  }

  _updateVersionFoot() {
    const report = verifyEngineState();
    if (this.footLeftEl) {
      this.footLeftEl.textContent = report.footerLeft;
      if (report.mismatch) {
        this.footLeftEl.style.color = '#ff6b6b';
      } else {
        this.footLeftEl.style.color = 'rgba(200,190,170,.65)';
      }
    }
    if (this.footRightEl) {
      this.footRightEl.textContent = report.footerRight;
    }
  }

  hide(ms = 400) {
    this.stopDrift();
    if (G.authDialog?.badgeEl) G.authDialog.badgeEl.style.display = 'none';
    return fade(this.el, false, ms);
  }

  _buildMenu() {
    this._updateVersionFoot();
    const m = this.menuEl;
    m.innerHTML = '';
    const last = G.save.lastCharacter();
    const item = (label, sub, fn, id) => el('button', { class: 'mi', id, onclick: fn }, label, sub ? el('span', { class: 'sub', text: sub }) : null);
    if (last) m.appendChild(item(G.t?.('menu.continue') || 'Continue', `${last.name} · ${cap(last.cls)} · ${G.t?.('common.level') || 'Level'} ${last.level}`, () => this.onContinue?.(last), 'title-continue'));
    const n = G.save.characters.length;
    if (n > 1) m.appendChild(item(G.t?.('menu.choose_hero') || 'Choose Hero', G.t?.('menu.saved_heroes', { n }) || `${n} saved heroes`, () => G.ui.open('heroes'), 'title-heroes'));
    // Heroes bound to a Discord account stay hidden until that account signs in. Say so, instead of
    // letting the save look lost.
    const discordId = G.auth?.getCurrentUser?.()?.discord?.connected ? G.auth.getCurrentUser().discord.id : null;
    const hidden = (G.save.allCharacters || []).filter((c) => c.discordId && c.discordId !== discordId).length;
    if (hidden > 0) {
      m.appendChild(item(
        'Mit Discord anmelden',
        `${hidden} gespeicherte${hidden === 1 ? 'r Held ist' : ' Helden sind'} an ein Discord-Konto gebunden`,
        () => G.authDialog?._handleDiscordAuth?.(),
        'title-discord-hidden',
      ));
    }
    m.appendChild(item(G.t?.('menu.new_game') || 'New Game', null, () => this.onNewGame?.(), 'title-new'));
    m.appendChild(item('Building Workshop', 'Architektur & Bauplan-Studio', () => this.onWorkshop?.(), 'title-workshop'));
    if (G.auth?.isAdmin?.() || G.auth?.hasPermission?.('canAccessAdmin')) {
      m.appendChild(item('Herrschafts-Panel', 'Admin- & Server-Verwaltung (F9)', () => G.admin?.toggle(true), 'title-admin'));
    }
    m.appendChild(item(G.t?.('menu.settings') || 'Settings', null, () => G.ui.open('settings'), 'title-settings'));
    m.appendChild(item(G.t?.('menu.credits') || 'Credits', null, () => G.ui.open('credits'), 'title-credits'));
  }

  /** Slow ping-pong camera drift between the area's title shots. */
  startDrift() {
    const area = G.world.area;
    const shots = (area && area.titleShots) || [{ pos: [20, 14, 20], look: [0, 1, 0] }, { pos: [16, 12, 24], look: [0, 1, 0] }];
    const [a, b] = shots;
    const keys = [
      { pos: a.pos, look: a.look, fov: a.fov, dur: 0 },
      { pos: b.pos, look: b.look, fov: b.fov, dur: 30, ease: 'sine' },
      { pos: a.pos, look: a.look, fov: a.fov, dur: 30, ease: 'sine' },
    ];
    this.cine = G.cam.cinematic(keys, null, { loop: true });
  }

  stopDrift() { if (this.cine) { this.cine.stop(); this.cine = null; } }
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
