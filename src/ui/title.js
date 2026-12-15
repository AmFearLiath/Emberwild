// AAA Title Screen for Vaelith · Emberwild (Brief #101 Overhaul):
// Live 3D Wendelauen camera drift + subtle floating ember/ether particle canvas,
// arcane Vaelith halo crest, featured Continue Hero card, forged-gold menu,
// upgraded Hero Select & Credits dialogs, and quick Audio/Language controls.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';
import { verifyEngineState } from '../engine/verification.js';

const CSS = `
#title { position: absolute; inset: 0; pointer-events: none; overflow: hidden; user-select: none; }
#title .title-fx-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
#title .shade {
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background:
    radial-gradient(ellipse 68% 48% at 50% 22%, rgba(255, 138, 42, 0.08), transparent 68%),
    linear-gradient(180deg, rgba(6, 5, 8, 0.72) 0%, rgba(6, 5, 8, 0.14) 28%, rgba(6, 5, 8, 0.12) 52%, rgba(6, 5, 8, 0.88) 100%),
    radial-gradient(ellipse at 50% 42%, transparent 34%, rgba(3, 3, 5, 0.68) 100%);
}

/* Top Arcane Brand Crest */
#title .logo-wrap {
  position: absolute; top: 8.5vh; left: 0; right: 0; z-index: 4; text-align: center;
  animation: titleCrestIn 1.1s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
#title .title-halo {
  position: absolute; left: 50%; top: 50%; width: min(360px, 52vw); height: min(360px, 52vw);
  transform: translate(-50%, -52%); pointer-events: none; opacity: 0.24; z-index: -1;
  animation: titleHaloSpin 68s linear infinite;
}
#title .kicker {
  font-family: var(--font-display); font-size: 12px; font-weight: 700; letter-spacing: 0.44em;
  text-transform: uppercase; color: #72e6dc; text-shadow: 0 0 14px rgba(46, 211, 198, 0.55), 0 1px 3px #000;
  margin-bottom: 6px; padding-left: 0.44em;
}
#title .logo {
  display: inline-block; font-family: var(--font-display); font-weight: 700;
  font-size: clamp(58px, 8.6vw, 126px); letter-spacing: 0.28em; padding-left: 0.28em; line-height: 1;
  text-transform: uppercase;
  background: linear-gradient(180deg, #fff8e6 0%, #f0d7a2 34%, #b68a4c 54%, #e88432 76%, #742208 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 26px rgba(255, 130, 42, 0.36)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96));
  animation: logoGlow 4.8s ease-in-out infinite;
}
@keyframes logoGlow {
  0%, 100% { filter: drop-shadow(0 0 24px rgba(255, 126, 40, 0.32)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96)); }
  50% { filter: drop-shadow(0 0 38px rgba(255, 154, 62, 0.52)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96)); }
}
@keyframes titleHaloSpin { from { transform: translate(-50%, -52%) rotate(0deg); } to { transform: translate(-50%, -52%) rotate(360deg); } }
@keyframes titleCrestIn { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }

#title .rule { position: relative; width: min(560px, 64vw); height: 14px; margin: 14px auto 0; }
#title .rule::before {
  content: ""; position: absolute; left: 0; right: 0; top: 6px; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(168, 122, 62, 0.7) 18%, #ffd486 50%, rgba(168, 122, 62, 0.7) 82%, transparent);
}
#title .rule::after {
  content: ""; position: absolute; left: 50%; top: 1px; width: 10px; height: 10px; transform: translateX(-50%) rotate(45deg);
  background: radial-gradient(circle, #fff6d6, #ff9a3c 55%, #5e1804); box-shadow: 0 0 14px rgba(255, 148, 56, 0.85);
}
#title .tagline {
  position: relative; isolation: isolate; display: inline-block; margin-top: 6px;
  padding: 6px 40px 6px calc(40px + 0.36em); font-family: var(--font-display); font-size: 13.5px;
  letter-spacing: 0.36em; text-transform: uppercase; color: rgba(246, 234, 210, 0.95);
  text-shadow: 0 0 8px rgba(0, 0, 0, 0.95), 0 1px 3px #000;
}

/* Forged Obsidian-Gold Menu Sanctuary */
#title .menu-dock {
  position: absolute; left: 50%; bottom: 9.5vh; transform: translateX(-50%); z-index: 5;
  width: min(440px, 88vw); padding: 16px 20px 14px;
  border-radius: 10px;
  background:
    radial-gradient(ellipse 80% 45% at 50% 0%, rgba(188, 126, 52, 0.16), transparent 72%),
    linear-gradient(180deg, rgba(22, 17, 13, 0.84) 0%, rgba(10, 8, 7, 0.91) 100%);
  border: 1px solid rgba(196, 150, 84, 0.5);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.9), 0 22px 54px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 228, 174, 0.18);
  backdrop-filter: blur(10px);
  pointer-events: auto;
  animation: titleMenuIn 0.85s 0.15s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
@keyframes titleMenuIn { from { opacity: 0; transform: translate(-50%, 16px); } to { opacity: 1; transform: translate(-50%, 0); } }

#title .menu { display: flex; flex-direction: column; align-items: stretch; gap: 6px; position: relative; z-index: 2; }

/* Primary Featured Continue Card */
#title .mi {
  position: relative; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-family: var(--font-display); font-size: 16.5px; font-weight: 600; letter-spacing: 0.22em; text-transform: uppercase;
  padding: 10px 22px; color: #e8d8b8; border-radius: 6px;
  background: linear-gradient(180deg, rgba(38, 28, 20, 0.65), rgba(18, 13, 10, 0.72));
  border: 1px solid rgba(176, 134, 74, 0.34);
  cursor: pointer; text-shadow: 0 1px 3px #000;
  transition: transform 0.16s ease, border-color 0.18s ease, background 0.18s ease, color 0.16s ease, box-shadow 0.18s ease;
}
#title .mi:hover, #title .mi:focus-visible {
  color: #fff6e2; border-color: #f3c674; transform: translateY(-1px); outline: none;
  background: linear-gradient(180deg, rgba(64, 44, 24, 0.86), rgba(28, 18, 11, 0.9));
  box-shadow: 0 0 18px rgba(255, 162, 62, 0.35), inset 0 1px 0 rgba(255, 234, 186, 0.25);
}
#title .mi.featured {
  padding: 12px 22px;
  border-color: rgba(235, 178, 86, 0.78);
  background: linear-gradient(180deg, rgba(94, 52, 20, 0.86) 0%, rgba(40, 20, 10, 0.92) 100%);
  box-shadow: 0 0 22px rgba(235, 128, 38, 0.28), inset 0 1px 0 rgba(255, 232, 178, 0.32);
  color: #fff4da;
}
#title .mi.featured:hover {
  border-color: #ffe299;
  box-shadow: 0 0 28px rgba(255, 152, 52, 0.52), inset 0 1px 0 rgba(255, 240, 196, 0.42);
}
#title .mi .sub {
  display: block; font-family: var(--font-body); font-style: italic; font-size: 12.5px; font-weight: 400;
  letter-spacing: 0.05em; text-transform: none; color: #ccb694; margin-top: 2px;
}
#title .mi.featured .sub { color: #f6dca8; }
#title .menu-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
#title .menu-row-2 .mi { font-size: 13.5px; letter-spacing: 0.16em; padding: 9px 10px; }

/* Bottom Status & Utility Bar */
#title .foot {
  position: absolute; left: 22px; right: 22px; bottom: 14px; z-index: 5;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  font-size: 12px; color: rgba(214, 198, 172, 0.72); text-shadow: 0 1px 3px #000;
  pointer-events: auto;
}
#title .foot-tools { display: flex; align-items: center; gap: 8px; }
#title .foot-btn {
  padding: 4px 10px; font-family: var(--font-display); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase;
  color: #e6d2ae; background: rgba(16, 12, 9, 0.78); border: 1px solid rgba(184, 139, 74, 0.45);
  border-radius: 4px; cursor: pointer; text-decoration: none;
  transition: border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}
#title .foot-btn:hover { border-color: #ffd882; color: #fff6e2; box-shadow: 0 0 10px rgba(255, 176, 72, 0.35); }

/* Upgraded Heroes & Credits Modals */
#credits .body { padding: 18px 30px 26px; max-height: 60vh; text-align: center; line-height: 1.7; }
#credits h3 { font-family: var(--font-display); letter-spacing: 0.2em; font-weight: normal; color: var(--ember-hot); font-size: 13px; text-transform: uppercase; margin: 18px 0 4px; }
#heroes .body { padding: 14px 18px 18px; max-height: 62vh; }
#heroes .hero-row {
  display: flex; align-items: center; gap: 12px; padding: 11px 14px; margin-bottom: 8px; border-radius: 6px;
  border: 1px solid rgba(176, 134, 74, 0.38); background: linear-gradient(90deg, rgba(24, 18, 13, 0.85), rgba(12, 10, 9, 0.82));
  transition: border-color 0.15s ease;
}
#heroes .hero-row.last { border-color: rgba(242, 168, 72, 0.75); box-shadow: 0 0 14px rgba(235, 132, 38, 0.2); }
#heroes .hero-info { flex: 1; min-width: 0; }
#heroes .hero-name { font-family: var(--font-display); font-size: 16.5px; letter-spacing: 0.08em; color: #fae4b8; }
#heroes .hero-sub { font-size: 12.5px; color: #c4b092; margin-top: 2px; }
#heroes .btn { padding: 6px 14px; font-size: 12.5px; }
#heroes .hero-del.armed { color: #ff8a6a; border-color: #a33; }
#heroes .note { font-size: 12.5px; color: var(--parch-dim); text-align: center; margin-top: 10px; }
`;

const HALO_SVG = `<svg viewBox="0 0 260 260" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="130" cy="130" r="118" stroke="#e8c47a" stroke-width="0.9" stroke-dasharray="4 6"/>
  <circle cx="130" cy="130" r="98" stroke="#2ed3c6" stroke-width="0.7" stroke-opacity="0.75"/>
  <polygon points="130,14 230,188 30,188" stroke="#e8c47a" stroke-width="0.6" stroke-opacity="0.45"/>
  <polygon points="130,246 230,72 30,72" stroke="#2ed3c6" stroke-width="0.6" stroke-opacity="0.4"/>
</svg>`;

export class TitleScreen {
  constructor() {
    this.cine = null;
    this._fxRaf = 0;
    this._motes = [];
  }

  init() {
    injectCSS('title', CSS);
    this.fxCanvas = el('canvas', { class: 'title-fx-canvas' });
    this.menuEl = el('div', { class: 'menu' });

    const menuDock = el('div', { class: 'menu-dock ew-arcane-shell' },
      el('div', { class: 'ew-shimmer-track' }),
      this.menuEl
    );

    this.muteBtn = el('button', {
      type: 'button',
      class: 'foot-btn',
      text: 'Ton: An',
      onclick: () => this._toggleMute(),
    });
    this.langBtn = el('button', {
      type: 'button',
      class: 'foot-btn',
      text: (G.settings?.get?.('language') || 'de').toUpperCase(),
      onclick: () => this._toggleLang(),
    });

    this.el = el('div', { id: 'title', class: 'hidden' },
      this.fxCanvas,
      el('div', { class: 'shade' }),
      el('div', { class: 'logo-wrap' },
        el('div', { class: 'title-halo', html: HALO_SVG }),
        el('div', { class: 'kicker', text: 'Vaelith · The Fractured Veil' }),
        el('div', { class: 'logo', text: 'Emberwild' }),
        el('div', { class: 'rule' }),
        el('div', { class: 'tagline', text: 'The Crown, The Blade & The Wild' })
      ),
      menuDock,
      (this.footEl = el('div', { class: 'foot' },
        (this.footLeftEl = el('span', { class: 'title-foot-left' })),
        el('div', { class: 'foot-tools' },
          this.muteBtn,
          this.langBtn,
          el('a', { class: 'foot-btn', href: 'index.html', text: 'Webportal' }),
          (this.footRightEl = el('span', { class: 'title-foot-right', style: 'margin-left:8px;' }))
        )
      ))
    );
    this._updateVersionFoot();
    document.getElementById('ui').appendChild(this.el);

    // Credits modal
    const credits = el('div', { id: 'credits', class: 'panel interactive', style: 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,90vw);' },
      el('div', { class: 'panel-title', text: 'Credits' }),
      el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('credits') }),
      el('div', { class: 'body scroll' },
        el('div', { class: 'dim', text: 'EMBERWILD ist ein eigenständiges Action-RPG in der Welt von Vaelith.' }),
        el('h3', { text: 'Technik' }), el('div', { text: 'three.js (MIT), reine ES-Module ohne Bundler, Hallstein Living Minds KI' }),
        el('h3', { text: 'Grafik & 3D-Welten' }), el('div', { text: 'Handgefertigte Blender-PBR-Modelle, dynamisches Wetter & Resonanz-Beleuchtung' }),
        el('h3', { text: 'Musik & Klang' }), el('div', { text: 'Web Audio API Klangsynthese & atmosphärische Soundscapes' }),
        el('h3', { text: 'Welt & Geschichte' }), el('div', { text: 'Burg Hallstein, die Wendelauen, Uldrun, Kaelor & das Vaelith-Geflecht' }),
        el('div', { style: 'margin-top:22px', class: 'dim', text: 'Danke, dass du der Glut folgst.' }))
    );
    G.ui.register('credits', { el: credits, modal: true });

    // Hero select modal
    this.heroList = el('div', { class: 'list' });
    const heroes = el('div', { id: 'heroes', class: 'panel interactive', style: 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,92vw);' },
      el('div', { class: 'panel-title', text: G.t?.('menu.choose_hero_title') || 'Held wählen' }),
      el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('heroes') }),
      el('div', { class: 'body scroll' }, this.heroList,
        el('div', { class: 'note', text: G.t?.('menu.shared_stash_note') || 'Alle Helden teilen sich die Beutetruhe in Hallstein.' })));
    G.ui.register('heroes', { el: heroes, modal: true, onOpen: () => this._buildHeroes() });

    G.events.on('locale:changed', () => {
      if (this.langBtn) this.langBtn.textContent = (G.i18n?.getLocale?.() || G.settings?.get?.('language') || 'de').toUpperCase();
      if (G.ui.isOpen('title') || G.state === 'menu') this._buildMenu();
    });
  }

  _toggleMute() {
    const cur = G.settings?.get?.('volume.master') ?? 0.8;
    const next = cur > 0.01 ? 0 : (this._prevVol || 0.8);
    if (cur > 0.01) this._prevVol = cur;
    G.settings?.set?.('volume.master', next);
    if (G.audio?.setVolume) G.audio.setVolume('master', next);
    this.muteBtn.textContent = next > 0.01 ? 'Ton: An' : 'Ton: Aus';
  }

  _toggleLang() {
    const cur = G.i18n?.getLocale?.() || G.settings?.get?.('language') || 'de';
    const next = cur === 'de' ? 'en' : 'de';
    G.settings?.set?.('language', next);
    G.i18n?.setLocale?.(next);
    this.langBtn.textContent = next.toUpperCase();
  }

  _startParticles() {
    if (this._fxRaf) return;
    const cv = this.fxCanvas;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const resize = () => { cv.width = window.innerWidth; cv.height = window.innerHeight; };
    resize();
    this._onFxResize = resize;
    window.addEventListener('resize', resize);

    this._motes = Array.from({ length: 42 }, () => ({
      x: Math.random() * cv.width,
      y: Math.random() * cv.height,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -(0.18 + Math.random() * 0.48),
      r: 1.2 + Math.random() * 2.4,
      a: 0.2 + Math.random() * 0.65,
      teal: Math.random() < 0.28,
      ph: Math.random() * Math.PI * 2,
    }));

    const tick = () => {
      if (!this._fxRaf) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const t = performance.now() * 0.001;
      for (const m of this._motes) {
        m.x += m.vx + Math.sin(t * 0.7 + m.ph) * 0.18;
        m.y += m.vy;
        if (m.y < -10) { m.y = cv.height + 10; m.x = Math.random() * cv.width; }
        if (m.x < -10) m.x = cv.width + 10;
        if (m.x > cv.width + 10) m.x = -10;
        const pulse = m.a * (0.6 + 0.4 * Math.sin(t * 2.2 + m.ph));
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = m.teal ? `rgba(88, 228, 214, ${pulse.toFixed(3)})` : `rgba(255, 184, 88, ${pulse.toFixed(3)})`;
        ctx.shadowColor = m.teal ? '#2ed3c6' : '#ff9438';
        ctx.shadowBlur = 10;
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      this._fxRaf = requestAnimationFrame(tick);
    };
    this._fxRaf = requestAnimationFrame(tick);
  }

  _stopParticles() {
    if (this._fxRaf) {
      cancelAnimationFrame(this._fxRaf);
      this._fxRaf = 0;
    }
    if (this._onFxResize) {
      window.removeEventListener('resize', this._onFxResize);
      this._onFxResize = null;
    }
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
      const done = c.flags?.gameCompleted ? ' · Ystra besiegt' : '';
      const del = el('button', { class: 'btn hero-del', text: G.t?.('menu.delete') || 'Löschen', onclick: (e) => {
        e.stopPropagation();
        const conf = G.t?.('menu.delete_confirm') || 'Sicher?';
        const delTxt = G.t?.('menu.delete') || 'Löschen';
        if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = conf; setTimeout(() => { if (del.isConnected) { del.classList.remove('armed'); del.textContent = delTxt; } }, 3000); return; }
        G.save.remove(c.id);
        this._buildHeroes();
        this._buildMenu();
      } });
      list.appendChild(el('div', { class: 'hero-row' + (last && last.id === c.id ? ' last' : ''), dataset: { hero: c.id } },
        el('div', { class: 'hero-info' },
          el('div', { class: 'hero-name', text: c.name || 'Wanderer' }),
          el('div', { class: 'hero-sub', text: `${cap(c.cls)} · ${G.t?.('common.level') || 'Stufe'} ${c.level || 1}${areaName ? ' · ' + areaName : ''}${done}` })),
        el('button', { class: 'btn primary hero-play', text: G.t?.('menu.play') || 'Spielen', onclick: (e) => { e.stopPropagation(); G.ui.close('heroes'); this.onContinue?.(c); } }),
        del));
    }
  }

  show() {
    this._updateVersionFoot();
    this._buildMenu();
    G.player?.setActive(false);
    this.el.classList.remove('hidden');
    this.el.style.opacity = '1';
    this.startDrift();
    this._startParticles();
    if (G.authDialog?._updateBadge) G.authDialog._updateBadge();
  }

  _updateVersionFoot() {
    const report = verifyEngineState();
    if (this.footLeftEl) {
      this.footLeftEl.textContent = report.footerLeft;
      this.footLeftEl.style.color = report.mismatch ? '#ff6b6b' : 'rgba(214, 198, 172, 0.72)';
    }
    if (this.footRightEl) this.footRightEl.textContent = report.footerRight;
    if (this.muteBtn) {
      const v = G.settings?.get?.('volume.master') ?? 0.8;
      this.muteBtn.textContent = v > 0.01 ? 'Ton: An' : 'Ton: Aus';
    }
  }

  hide(ms = 400) {
    this.stopDrift();
    this._stopParticles();
    if (G.authDialog?.badgeEl) G.authDialog.badgeEl.style.display = 'none';
    return fade(this.el, false, ms);
  }

  _buildMenu() {
    this._updateVersionFoot();
    const m = this.menuEl;
    m.innerHTML = '';
    const last = G.save.lastCharacter();
    const item = (label, sub, fn, id, extraCls = '') => el('button', {
      class: `mi${extraCls ? ' ' + extraCls : ''}`,
      id,
      onclick: fn,
    }, label, sub ? el('span', { class: 'sub', text: sub }) : null);

    if (last) {
      const areaId = last.location?.area;
      const areaName = (areaId && (G.t?.(`areas.${areaId}`) || G.world.registry?.get?.(areaId)?.name)) || '';
      m.appendChild(item(
        G.t?.('menu.continue') || 'Fortsetzen',
        `${last.name} · ${cap(last.cls)} · ${G.t?.('common.level') || 'Stufe'} ${last.level || 1}${areaName ? ` · ${areaName}` : ''}`,
        () => this.onContinue?.(last),
        'title-continue',
        'featured'
      ));
    }

    const n = G.save.characters.length;
    if (n > 1) {
      m.appendChild(item(
        G.t?.('menu.choose_hero') || 'Held wählen',
        G.t?.('menu.saved_heroes', { n }) || `${n} gespeicherte Helden`,
        () => G.ui.open('heroes'),
        'title-heroes'
      ));
    }

    const discordId = G.auth?.getCurrentUser?.()?.discord?.connected ? G.auth.getCurrentUser().discord.id : null;
    const hidden = (G.save.allCharacters || []).filter((c) => c.discordId && c.discordId !== discordId).length;
    if (hidden > 0) {
      m.appendChild(item(
        'Mit Discord anmelden',
        `${hidden} gespeicherte${hidden === 1 ? 'r Held ist' : ' Helden sind'} an ein Discord-Konto gebunden`,
        () => G.authDialog?._handleDiscordAuth?.(),
        'title-discord-hidden'
      ));
    }

    m.appendChild(item(G.t?.('menu.new_game') || 'Neues Spiel', null, () => this.onNewGame?.(), 'title-new', last ? '' : 'featured'));
    m.appendChild(item('3D-Architektur-Studio', 'Bauplan- & Gebäude-Werkstatt', () => this.onWorkshop?.(), 'title-workshop'));

    if (G.auth?.isAdmin?.() || G.auth?.hasPermission?.('canAccessAdmin')) {
      m.appendChild(item('Verwaltung (F9)', 'Quests, Emergenzen, Bewohner-KI & Regeln', () => G.admin?.toggle(true), 'title-admin'));
    }

    m.appendChild(el('div', { class: 'menu-row-2' },
      item(G.t?.('menu.settings') || 'Einstellungen', null, () => G.ui.open('settings'), 'title-settings'),
      item(G.t?.('menu.credits') || 'Credits', null, () => G.ui.open('credits'), 'title-credits')
    ));
  }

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
