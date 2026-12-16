// AAA Title Screen for Vaelith · Emberwild:
// Replaces the old Wendelauen church camera with a live 3D rotating & animated Boss Showcase
// (Varkhul, Nereth, Corvin Thale, Ormrath, Harrowgast) on a glowing Obsidian Rune Altar,
// layered over a randomized 6-scene procedural magical backdrop, with living arcane energy
// veins pulsing through both the forged menu sanctuary and the boss story chronicle card.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';
import { verifyEngineState } from '../engine/verification.js';
import { mountArcaneVeins, mountArcaneBackdrop } from './arcaneVeins.js';
import { BossStage3D } from './bossStage3D.js';

const CSS = `
#title {
  position: absolute; inset: 0; pointer-events: auto; overflow: hidden; user-select: none;
  background: #050406;
  --boss-accent: #ff8a36;
}
#title .title-backdrop-canvas {
  position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0;
}
#title .title-boss-canvas {
  position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; cursor: grab;
}
#title .title-boss-canvas:active { cursor: grabbing; }
#title .shade {
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background:
    radial-gradient(ellipse 56% 62% at 54% 48%, transparent 24%, rgba(4, 3, 6, 0.72) 100%),
    linear-gradient(90deg, rgba(5, 4, 7, 0.88) 0%, rgba(5, 4, 7, 0.48) 32%, transparent 56%, rgba(5, 4, 7, 0.52) 100%),
    linear-gradient(180deg, rgba(5, 4, 7, 0.62) 0%, transparent 22%, transparent 74%, rgba(5, 4, 7, 0.92) 100%);
}

/* Left Column: Crest + Forged Obsidian Menu Panel with Living Veins */
#title .title-left {
  position: absolute; left: clamp(22px, 4.8vw, 78px); top: 50%; transform: translateY(-52%);
  z-index: 5; width: min(420px, 88vw); display: flex; flex-direction: column; gap: 18px;
  pointer-events: none;
}

#title .logo-wrap {
  position: relative; text-align: left; padding-left: 4px;
  animation: titleCrestIn 1.05s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
#title .title-halo {
  position: absolute; left: 42%; top: 44%; width: 320px; height: 320px;
  transform: translate(-50%, -50%); pointer-events: none; opacity: 0.2; z-index: -1;
  animation: titleHaloSpin 72s linear infinite;
}
#title .kicker {
  font-family: var(--font-display); font-size: 11.5px; font-weight: 700; letter-spacing: 0.4em;
  text-transform: uppercase; color: var(--boss-accent);
  text-shadow: 0 0 16px rgba(255, 168, 72, 0.45), 0 1px 3px #000;
  margin-bottom: 5px; transition: color 0.6s ease;
}
#title .logo {
  display: inline-block; font-family: var(--font-display); font-weight: 700;
  font-size: clamp(44px, 5.2vw, 78px); letter-spacing: 0.18em; line-height: 0.98;
  text-transform: uppercase;
  background: linear-gradient(180deg, #fff9ea 0%, #f2d9a4 36%, #be8c4a 58%, #e88432 82%, #7a260a 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 24px rgba(255, 134, 46, 0.36)) drop-shadow(0 5px 5px rgba(0, 0, 0, 0.96));
  animation: logoGlow 4.8s ease-in-out infinite;
}
@keyframes logoGlow {
  0%, 100% { filter: drop-shadow(0 0 22px rgba(255, 126, 40, 0.3)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96)); }
  50% { filter: drop-shadow(0 0 36px rgba(255, 158, 66, 0.54)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96)); }
}
@keyframes titleHaloSpin { from { transform: translate(-50%, -50%) rotate(0deg); } to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes titleCrestIn { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }

#title .rule { position: relative; width: 88%; height: 12px; margin: 10px 0 4px; }
#title .rule::before {
  content: ""; position: absolute; left: 0; right: 0; top: 5px; height: 1px;
  background: linear-gradient(90deg, var(--boss-accent), rgba(255, 212, 134, 0.85) 36%, rgba(168, 122, 62, 0.4) 78%, transparent);
}
#title .rule::after {
  content: ""; position: absolute; left: 0; top: 1px; width: 8px; height: 8px; transform: rotate(45deg);
  background: radial-gradient(circle, #fff6d6, var(--boss-accent) 60%, #4e1504);
  box-shadow: 0 0 12px var(--boss-accent);
}
#title .tagline {
  font-family: var(--font-display); font-size: 12px; letter-spacing: 0.28em; text-transform: uppercase;
  color: rgba(242, 228, 200, 0.86); text-shadow: 0 1px 4px #000;
}

/* Forged Obsidian-Gold Menu Sanctuary with Arcane Veins */
#title .menu-dock {
  position: relative; width: 100%; padding: 18px 20px 16px; border-radius: 12px; overflow: hidden;
  background:
    radial-gradient(ellipse 90% 50% at 50% 0%, rgba(196, 132, 56, 0.16), transparent 72%),
    linear-gradient(180deg, rgba(18, 14, 12, 0.82) 0%, rgba(8, 7, 9, 0.92) 100%);
  border: 1px solid rgba(206, 158, 88, 0.56);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.92), 0 24px 60px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255, 232, 178, 0.2);
  backdrop-filter: blur(12px);
  pointer-events: auto;
  animation: titleMenuIn 0.85s 0.12s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
@keyframes titleMenuIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }

#title .menu { display: flex; flex-direction: column; align-items: stretch; gap: 7px; position: relative; z-index: 3; }

#title .mi {
  position: relative; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  font-family: var(--font-display); font-size: 15.5px; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase;
  padding: 10px 20px; color: #eadbc0; border-radius: 7px;
  background: linear-gradient(180deg, rgba(34, 25, 19, 0.72), rgba(14, 11, 10, 0.82));
  border: 1px solid rgba(182, 138, 76, 0.36);
  cursor: pointer; text-shadow: 0 1px 3px #000;
  transition: transform 0.16s ease, border-color 0.18s ease, background 0.18s ease, color 0.16s ease, box-shadow 0.2s ease;
}
#title .mi:hover, #title .mi:focus-visible {
  color: #fff8e8; border-color: var(--boss-accent); transform: translateX(3px); outline: none;
  background: linear-gradient(180deg, rgba(64, 42, 24, 0.88), rgba(24, 16, 12, 0.94));
  box-shadow: 0 0 22px rgba(255, 162, 62, 0.35), inset 0 1px 0 rgba(255, 238, 194, 0.28);
}
#title .mi.featured {
  padding: 13px 20px;
  border-color: rgba(240, 182, 88, 0.82);
  background: linear-gradient(180deg, rgba(102, 54, 20, 0.9) 0%, rgba(38, 19, 10, 0.95) 100%);
  box-shadow: 0 0 24px rgba(235, 128, 38, 0.32), inset 0 1px 0 rgba(255, 236, 182, 0.35);
  color: #fff6de;
}
#title .mi.featured:hover {
  border-color: #ffe8a6;
  box-shadow: 0 0 32px rgba(255, 158, 56, 0.56), inset 0 1px 0 rgba(255, 244, 204, 0.45);
}
#title .mi .sub {
  display: block; font-family: var(--font-body); font-style: italic; font-size: 12px; font-weight: 400;
  letter-spacing: 0.04em; text-transform: none; color: #ccb694; margin-top: 2px;
}
#title .mi.featured .sub { color: #f8e0b0; }
#title .menu-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
#title .menu-row-2 .mi { font-size: 13px; letter-spacing: 0.14em; padding: 9px 10px; }

/* Right-Side Boss Chronicle Story Card with Living Veins */
#title .boss-lore-card {
  position: absolute; right: clamp(22px, 4vw, 60px); bottom: clamp(56px, 7.5vh, 88px); left: auto; top: auto; z-index: 5;
  width: min(360px, 86vw); padding: 18px 20px 15px; border-radius: 12px; overflow: hidden;
  background:
    radial-gradient(ellipse 85% 45% at 50% 0%, rgba(196, 138, 66, 0.14), transparent 72%),
    linear-gradient(180deg, rgba(16, 13, 15, 0.8) 0%, rgba(7, 6, 9, 0.92) 100%);
  border: 1px solid rgba(202, 156, 88, 0.48);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.9), 0 22px 54px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 228, 174, 0.18);
  backdrop-filter: blur(12px);
  pointer-events: auto;
  animation: titleBossCardIn 0.95s 0.22s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
@keyframes titleBossCardIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: none; } }
#title .boss-lore-inner { position: relative; z-index: 3; display: grid; gap: 6px; }
#title .boss-lore-realm {
  font-family: var(--font-display); font-size: 10.5px; font-weight: 700; letter-spacing: 0.26em;
  text-transform: uppercase; color: var(--boss-accent); text-shadow: 0 0 12px rgba(0, 0, 0, 0.9);
}
#title .boss-lore-name {
  font-family: var(--font-display); font-size: 25px; font-weight: 700; letter-spacing: 0.1em;
  text-transform: uppercase; color: #fff2d4; line-height: 1.1;
  text-shadow: 0 0 18px rgba(255, 160, 62, 0.32), 0 2px 3px #000;
}
#title .boss-lore-title {
  font-family: var(--font-body); font-style: italic; font-size: 14px; color: #dfcaa4; margin-top: -2px;
}
#title .boss-lore-rule {
  height: 1px; margin: 4px 0 4px;
  background: linear-gradient(90deg, var(--boss-accent), rgba(212, 166, 92, 0.45) 55%, transparent);
}
#title .boss-lore-story {
  font-family: var(--font-body); font-size: 13.8px; line-height: 1.55; color: #e2d4bc;
  text-shadow: 0 1px 2px #000;
}
#title .boss-lore-foot {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px;
}
#title .boss-drag-hint { font-size: 11px; color: rgba(214, 198, 172, 0.62); letter-spacing: 0.04em; }
#title .boss-next-btn {
  padding: 5px 12px; border-radius: 5px; font-family: var(--font-display); font-size: 11px;
  letter-spacing: 0.14em; text-transform: uppercase; color: #fae6be; cursor: pointer;
  background: rgba(24, 18, 14, 0.85); border: 1px solid rgba(206, 158, 88, 0.55);
  transition: border-color 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
}
#title .boss-next-btn:hover {
  border-color: var(--boss-accent); color: #fff8e8; box-shadow: 0 0 14px rgba(255, 168, 72, 0.35);
}

/* Bottom Status & Utility Bar */
#title .foot {
  position: absolute; left: 22px; right: 22px; bottom: 12px; z-index: 6;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  font-size: 12px; color: rgba(214, 198, 172, 0.72); text-shadow: 0 1px 3px #000;
  pointer-events: auto;
}
#title .foot-tools { display: flex; align-items: center; gap: 8px; }
#title .foot-btn {
  padding: 4px 10px; font-family: var(--font-display); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase;
  color: #e6d2ae; background: rgba(16, 12, 9, 0.82); border: 1px solid rgba(184, 139, 74, 0.45);
  border-radius: 4px; cursor: pointer; text-decoration: none;
  transition: border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}
#title .foot-btn:hover { border-color: #ffd882; color: #fff6e2; box-shadow: 0 0 10px rgba(255, 176, 72, 0.35); }

/* Responsive Stacking on Narrow Screens */
@media (max-width: 960px) {
  #title .title-left { left: 50%; top: 5vh; transform: translateX(-50%); width: min(400px, 90vw); }
  #title .logo-wrap { text-align: center; }
  #title .rule { margin: 10px auto 4px; }
  #title .boss-lore-card { display: none; }
}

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
    this.backdrop = null;
    this.bossStage = null;
    this.menuVeins = null;
    this.loreVeins = null;
  }

  init() {
    injectCSS('title', CSS);
    this.backdropCanvas = el('canvas', { class: 'title-backdrop-canvas' });
    this.bossCanvas = el('canvas', { class: 'title-boss-canvas' });
    this.menuEl = el('div', { class: 'menu' });

    this.menuDock = el('div', { class: 'menu-dock ew-arcane-shell' },
      el('div', { class: 'ew-shimmer-track' }),
      this.menuEl
    );

    // Boss Chronicle Story Card
    this.bossRealmEl = el('div', { class: 'boss-lore-realm' });
    this.bossNameEl = el('div', { class: 'boss-lore-name' });
    this.bossTitleEl = el('div', { class: 'boss-lore-title' });
    this.bossStoryEl = el('div', { class: 'boss-lore-story' });
    this.bossCard = el('aside', { class: 'boss-lore-card ew-arcane-shell' },
      el('div', { class: 'ew-shimmer-track' }),
      el('div', { class: 'boss-lore-inner' },
        this.bossRealmEl,
        this.bossNameEl,
        this.bossTitleEl,
        el('div', { class: 'boss-lore-rule' }),
        this.bossStoryEl,
        el('div', { class: 'boss-lore-foot' },
          el('span', { class: 'boss-drag-hint', text: 'Ziehen zum Drehen' }),
          el('button', {
            type: 'button',
            class: 'boss-next-btn',
            text: 'Nächster Wächter ↻',
            onclick: () => {
              G.audio?.play?.('ui_click');
              this.menuVeins?.pulse(1.2);
              this.loreVeins?.pulse(1.3);
              this.bossStage?.nextBoss();
            },
          })
        )
      )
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
      this.backdropCanvas,
      this.bossCanvas,
      el('div', { class: 'shade' }),
      el('div', { class: 'title-left' },
        el('div', { class: 'logo-wrap' },
          el('div', { class: 'title-halo', html: HALO_SVG }),
          el('div', { class: 'kicker', text: 'Vaelith · The Fractured Veil' }),
          el('div', { class: 'logo', text: 'Emberwild' }),
          el('div', { class: 'rule' }),
          el('div', { class: 'tagline', text: 'The Crown, The Blade & The Wild' })
        ),
        this.menuDock
      ),
      this.bossCard,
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

    // Lebendige, dezente magische Adern auf Menü-Panel & Boss-Chronik-Karte
    this.menuVeins = mountArcaneVeins(this.menuDock, { palette: 'ember', density: 0.55, opacity: 0.78 });
    this.loreVeins = mountArcaneVeins(this.bossCard, { palette: 'ember', density: 0.5, opacity: 0.75 });
    this.backdrop = mountArcaneBackdrop(this.backdropCanvas, { palette: 'ember', transparent: false });
    this.bossStage = new BossStage3D(this.bossCanvas, {
      onBossChange: (boss) => this._applyBossInfo(boss),
    });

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

  _applyBossInfo(boss) {
    if (!boss) return;
    this.el.style.setProperty('--boss-accent', boss.accentCss || '#ff8a36');
    this.bossRealmEl.textContent = boss.realm;
    this.bossNameEl.textContent = boss.name;
    this.bossTitleEl.textContent = boss.title;
    this.bossStoryEl.textContent = boss.story;
    this.menuVeins?.setPalette(boss.palette);
    this.loreVeins?.setPalette(boss.palette);
    this.backdrop?.randomize(boss.palette);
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
    this.backdrop?.start();
    this.menuVeins?.start();
    this.loreVeins?.start();
    this.bossStage?.start();
    this.bossStage?.selectBoss(null); // Zufälliger Boss + zufällige Hintergrund-Szene bei jedem Start!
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
    this.bossStage?.stop();
    this.backdrop?.stop();
    this.menuVeins?.stop();
    this.loreVeins?.stop();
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
      onmouseenter: () => this.menuVeins?.pulse(0.85),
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

  // Kompatibilität mit main.js (alte Kirchen-Kamera wird nicht mehr benötigt)
  startDrift() {}
  stopDrift() { if (this.cine) { this.cine.stop(); this.cine = null; } }
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
