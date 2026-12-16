// Einheitlicher AAA-Titelbildschirm für Vaelith · Emberwild (src/ui/title.js):
// Live-3D-Boss-Showcase der 4 grafisch aufwändigsten Flaggschiff-Bosse (Solvar, Nereth, Corvin Thale, Ormrath)
// mit ihren echten Kampfanimationen, eingebettet in dieselbe geschmiedete Ingame-UI-Bibliothek
// (.ewk-sanctuary: --tw-frame, --tw-leather, --tw-plaque, --tw-flourish, .ewk-btn) wie das gesamte Spiel.
import { G } from '../core/G.js';
import { el, injectCSS, fade } from './dom.js';
import { verifyEngineState } from '../engine/verification.js';
import { initKit, roots } from './kit/index.js';
import { mountArcaneVeins, mountArcaneBackdrop } from './arcaneVeins.js';
import { BossStage3D } from './bossStage3D.js';

const CSS = `
#title {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  overflow: hidden;
  user-select: none;
  background: #050406;
  --boss-accent: #ff8a36;
}
#title .title-backdrop-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}
#title .title-boss-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  cursor: grab;
}
#title .title-boss-canvas:active { cursor: grabbing; }
#title .shade {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    radial-gradient(ellipse 56% 62% at 54% 48%, transparent 24%, rgba(4, 3, 6, 0.72) 100%),
    linear-gradient(90deg, rgba(5, 4, 7, 0.88) 0%, rgba(5, 4, 7, 0.45) 32%, transparent 56%, rgba(5, 4, 7, 0.5) 100%),
    linear-gradient(180deg, rgba(5, 4, 7, 0.55) 0%, transparent 20%, transparent 74%, rgba(5, 4, 7, 0.92) 100%);
}

/* Linke Spalte: Logo klar weiter oben platziert + geschmiedetes Ingame-Menü-Sanctuary */
#title .title-left {
  position: absolute;
  left: clamp(22px, 4.4vw, 72px);
  top: clamp(22px, 3.8vh, 44px);
  z-index: 5;
  width: min(426px, 88vw);
  display: flex;
  flex-direction: column;
  gap: 20px;
  pointer-events: none;
}

#title .logo-wrap {
  position: relative;
  text-align: left;
  padding-left: 6px;
  animation: titleCrestIn 1.0s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
#title .title-halo {
  position: absolute;
  left: 38%;
  top: 46%;
  width: 310px;
  height: 310px;
  transform: translate(-50%, -50%);
  pointer-events: none;
  opacity: 0.18;
  z-index: -1;
  animation: titleHaloSpin 72s linear infinite;
}
#title .kicker {
  font-family: var(--font-display);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4em;
  text-transform: uppercase;
  color: var(--boss-accent);
  text-shadow: 0 0 16px rgba(255, 168, 72, 0.45), 0 1px 3px #000;
  margin-bottom: 4px;
  transition: color 0.6s ease;
}
#title .logo-img {
  display: block;
  width: min(372px, 78vw);
  max-height: 116px;
  object-fit: contain;
  object-position: left center;
  margin: 0 0 4px;
  filter: drop-shadow(0 0 22px rgba(255, 134, 46, 0.36)) drop-shadow(0 5px 6px rgba(0, 0, 0, 0.96));
  animation: logoGlow 4.8s ease-in-out infinite;
}
@keyframes logoGlow {
  0%, 100% { filter: drop-shadow(0 0 22px rgba(255, 126, 40, 0.3)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96)); }
  50% { filter: drop-shadow(0 0 36px rgba(255, 158, 66, 0.54)) drop-shadow(0 5px 4px rgba(0, 0, 0, 0.96)); }
}
@keyframes titleHaloSpin { from { transform: translate(-50%, -50%) rotate(0deg); } to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes titleCrestIn { from { opacity: 0; transform: translateY(-12px); } to { opacity: 1; transform: none; } }

#title .rule { position: relative; width: 88%; height: 12px; margin: 8px 0 4px; }
#title .rule::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 5px;
  height: 1px;
  background: linear-gradient(90deg, var(--boss-accent), rgba(255, 212, 134, 0.85) 36%, rgba(168, 122, 62, 0.4) 78%, transparent);
}
#title .rule::after {
  content: "";
  position: absolute;
  left: 0;
  top: 1px;
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  background: radial-gradient(circle, #fff6d6, var(--boss-accent) 60%, #4e1504);
  box-shadow: 0 0 12px var(--boss-accent);
}
#title .tagline {
  font-family: var(--font-display);
  font-size: 11.5px;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: rgba(242, 228, 200, 0.86);
  text-shadow: 0 1px 4px #000;
}

/* Geschmiedetes Ingame-Menü-Sanctuary (--tw-frame + --tw-leather + Adern + Wurzeln) */
#title .menu-dock {
  position: relative;
  width: 100%;
  overflow: visible;
  pointer-events: auto;
  animation: titleMenuIn 0.85s 0.1s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
@keyframes titleMenuIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
#title .menu-roots {
  left: -34px;
  right: -34px;
  bottom: -32px;
  height: 70px;
  z-index: -1;
  opacity: 0.8;
}

#title .menu {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 7px;
  position: relative;
  z-index: 3;
}
#title .menu .ewk-btn { width: 100%; font-size: 14.5px; letter-spacing: 0.18em; padding: 10px 18px; }
#title .menu .ewk-btn.primary { padding: 12px 18px; }
#title .menu-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
#title .menu-row-2 .ewk-btn { font-size: 12px; letter-spacing: 0.13em; padding: 9px 10px; }

/* Rechte Boss-Chronik-Karte im selben geschmiedeten Ingame-Rahmen (.ewk-sanctuary.compact) */
#title .boss-lore-card {
  position: absolute;
  right: clamp(22px, 4vw, 58px);
  bottom: clamp(54px, 7vh, 84px);
  left: auto;
  top: auto;
  z-index: 5;
  width: min(372px, 86vw);
  overflow: visible;
  pointer-events: auto;
  animation: titleBossCardIn 0.9s 0.2s cubic-bezier(0.2, 0.8, 0.25, 1) both;
}
@keyframes titleBossCardIn { from { opacity: 0; transform: translateX(18px); } to { opacity: 1; transform: none; } }
#title .boss-lore-inner { display: grid; gap: 5px; }
#title .boss-lore-realm {
  font-family: var(--font-display);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: var(--boss-accent);
  text-shadow: 0 1px 2px #000;
}
#title .boss-lore-name {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #fff2d4;
  line-height: 1.1;
  text-shadow: 0 0 16px rgba(255, 160, 62, 0.32), 0 2px 3px #000;
}
#title .boss-lore-title {
  font-family: var(--font-body);
  font-style: italic;
  font-size: 14px;
  color: #dfcaa4;
  margin-top: -2px;
}
#title .boss-lore-rule {
  height: 10px;
  margin: 2px 0;
  background: var(--tw-flourish) left center / 140px 10px no-repeat;
  opacity: 0.85;
}
#title .boss-lore-story {
  font-family: var(--font-body);
  font-size: 13.6px;
  line-height: 1.54;
  color: #e6d8be;
  text-shadow: 0 1px 2px #000;
}
#title .boss-lore-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 8px;
}
#title .boss-drag-hint { font-size: 11px; color: rgba(214, 198, 172, 0.65); letter-spacing: 0.04em; }

/* Fußleiste */
#title .foot {
  position: absolute;
  left: 22px;
  right: 22px;
  bottom: 12px;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: rgba(214, 198, 172, 0.74);
  text-shadow: 0 1px 3px #000;
  pointer-events: auto;
}
#title .foot-tools { display: flex; align-items: center; gap: 8px; }
#title .foot-btn {
  padding: 4px 10px;
  font-family: var(--font-display);
  font-size: 10.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #ebd7b4;
  background: linear-gradient(180deg, rgba(44, 32, 22, 0.88), rgba(18, 13, 10, 0.94));
  border: 1px solid rgba(186, 140, 76, 0.48);
  border-radius: 4px;
  cursor: pointer;
  text-decoration: none;
  box-shadow: inset 0 1px 0 rgba(255, 226, 174, 0.15), 0 2px 6px rgba(0, 0, 0, 0.65);
  transition: border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}
#title .foot-btn:hover { border-color: #ffd882; color: #fff6e2; box-shadow: 0 0 12px rgba(255, 176, 72, 0.35); }

@media (max-width: 960px) {
  #title .title-left { left: 50%; top: 3vh; transform: translateX(-50%); width: min(400px, 90vw); }
  #title .logo-wrap { text-align: center; }
  #title .logo-img { margin: 0 auto 4px; object-position: center; }
  #title .rule { margin: 8px auto 4px; }
  #title .boss-lore-card { display: none; }
}

/* Einheitliche Helden- & Mitwirkende-Dialoge (.ewk-sanctuary) */
#credits, #heroes {
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: min(580px, 92vw);
  z-index: 65;
}
#credits.hidden, #heroes.hidden { display: none; }
#credits .body { padding: 10px 18px 16px; max-height: 58vh; text-align: center; line-height: 1.7; }
#credits h3 { font-family: var(--font-display); letter-spacing: 0.2em; font-weight: 700; color: #f0c06c; font-size: 12.5px; text-transform: uppercase; margin: 16px 0 4px; }
#heroes .body { padding: 10px 10px 12px; max-height: 60vh; }
#heroes .hero-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  margin-bottom: 8px;
  border-radius: 5px;
  border: 1px solid rgba(176, 134, 74, 0.36);
  background: rgba(12, 9, 7, 0.68);
  transition: border-color 0.15s ease;
}
#heroes .hero-row.last { border-color: rgba(242, 168, 72, 0.78); box-shadow: 0 0 14px rgba(235, 132, 38, 0.22); }
#heroes .hero-info { flex: 1; min-width: 0; }
#heroes .hero-name { font-family: var(--font-display); font-size: 16px; letter-spacing: 0.08em; color: #fae4b8; }
#heroes .hero-sub { font-size: 12.5px; color: #c4b092; margin-top: 2px; }
#heroes .hero-del.armed { color: #ff8a6a; border-color: #a33; }
#heroes .note { font-size: 12.5px; color: var(--parch-dim); text-align: center; margin-top: 10px; font-style: italic; }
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
    initKit();
    injectCSS('title', CSS);

    this.backdropCanvas = el('canvas', { class: 'title-backdrop-canvas' });
    this.bossCanvas = el('canvas', { class: 'title-boss-canvas' });
    this.menuEl = el('div', { class: 'menu' });

    this.menuDock = el('div', { class: 'menu-dock ewk-sanctuary compact' },
      roots({
        w: 440, h: 70, from: 'bottom', seed: 11, knots: 2, tone: 'ember', wrapCls: 'menu-roots',
        anchors: [
          { x: 52, y: 64, a: -162, len: 64, w: 6, depth: 2 },
          { x: 388, y: 64, a: -18, len: 64, w: 6, depth: 2 },
        ],
      }),
      el('div', { class: 'ewk-sanctuary-inner' }, this.menuEl)
    );

    // Boss Chronicle Story Card im selben geschmiedeten Ingame-Rahmen
    this.bossRealmEl = el('div', { class: 'boss-lore-realm' });
    this.bossNameEl = el('div', { class: 'boss-lore-name' });
    this.bossTitleEl = el('div', { class: 'boss-lore-title' });
    this.bossStoryEl = el('div', { class: 'boss-lore-story' });
    this.bossCard = el('aside', { class: 'boss-lore-card ewk-sanctuary compact' },
      el('div', { class: 'ewk-sanctuary-inner boss-lore-inner' },
        this.bossRealmEl,
        this.bossNameEl,
        this.bossTitleEl,
        el('div', { class: 'boss-lore-rule' }),
        this.bossStoryEl,
        el('div', { class: 'boss-lore-foot' },
          el('span', { class: 'boss-drag-hint', text: 'Ziehen zum Drehen' }),
          el('button', {
            type: 'button',
            class: 'ewk-btn sm',
            text: 'Nächster Wächter ↻',
            onclick: () => {
              G.audio?.play?.('ui_click');
              this.menuVeins?.pulse(1.1);
              this.loreVeins?.pulse(1.2);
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
          el('img', { class: 'logo-img', src: 'assets/logo/logo_text.png', alt: 'Emberwild' }),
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

    this.menuVeins = mountArcaneVeins(this.menuDock, { palette: 'ember', density: 0.45, opacity: 0.68 });
    this.loreVeins = mountArcaneVeins(this.bossCard, { palette: 'ember', density: 0.45, opacity: 0.65 });
    this.backdrop = mountArcaneBackdrop(this.backdropCanvas, { palette: 'ember', transparent: false });
    this.bossStage = new BossStage3D(this.bossCanvas, {
      onBossChange: (boss) => this._applyBossInfo(boss),
    });

    // Einheitlicher Mitwirkende-Dialog (.ewk-sanctuary)
    const credits = el('div', { id: 'credits', class: 'ewk-sanctuary interactive hidden' },
      el('button', { type: 'button', class: 'ewk-sanctuary-close', text: '×', onclick: () => G.ui.close('credits') }),
      el('div', { class: 'ewk-sanctuary-inner' },
        el('div', { class: 'ewk-sanctuary-head' },
          el('div', { class: 'fl l' }),
          el('div', { class: 'ewk-s-plaque', text: 'Mitwirkende' }),
          el('div', { class: 'fl' })
        ),
        el('div', { class: 'body scroll' },
          el('div', { class: 'dim', text: 'EMBERWILD ist ein eigenständiges Action-RPG in der Welt von Vaelith.' }),
          el('h3', { text: 'Technik' }), el('div', { text: 'three.js (MIT), reine ES-Module ohne Bundler, Hallstein Living Minds KI' }),
          el('h3', { text: 'Grafik & 3D-Welten' }), el('div', { text: 'Handgefertigte Blender-PBR-Modelle, dynamisches Wetter & Resonanz-Beleuchtung' }),
          el('h3', { text: 'Musik & Klang' }), el('div', { text: 'Web Audio API Klangsynthese & atmosphärische Soundscapes' }),
          el('h3', { text: 'Welt & Geschichte' }), el('div', { text: 'Burg Hallstein, die Wendelauen, Uldrun, Kaelor & das Vaelith-Geflecht' }),
          el('div', { style: 'margin-top:22px', class: 'dim', text: 'Danke, dass du der Glut folgst.' }))
      )
    );
    G.ui.register('credits', { el: credits, modal: true });

    // Einheitlicher Held-wählen-Dialog (.ewk-sanctuary)
    this.heroList = el('div', { class: 'list' });
    const heroes = el('div', { id: 'heroes', class: 'ewk-sanctuary interactive hidden' },
      el('button', { type: 'button', class: 'ewk-sanctuary-close', text: '×', onclick: () => G.ui.close('heroes') }),
      el('div', { class: 'ewk-sanctuary-inner' },
        el('div', { class: 'ewk-sanctuary-head' },
          el('div', { class: 'fl l' }),
          el('div', { class: 'ewk-s-plaque', text: G.t?.('menu.choose_hero_title') || 'Held wählen' }),
          el('div', { class: 'fl' })
        ),
        el('div', { class: 'body scroll' },
          this.heroList,
          el('div', { class: 'note', text: G.t?.('menu.shared_stash_note') || 'Alle Helden teilen sich die Beutetruhe in Hallstein.' })
        )
      )
    );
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
      const done = c.flags?.gameCompleted ? ' · Solvar bezwungen' : '';
      const del = el('button', {
        type: 'button',
        class: 'ewk-btn sm danger hero-del',
        text: G.t?.('menu.delete') || 'Löschen',
        onclick: (e) => {
          e.stopPropagation();
          const conf = G.t?.('menu.delete_confirm') || 'Sicher?';
          const delTxt = G.t?.('menu.delete') || 'Löschen';
          if (!del.classList.contains('armed')) {
            del.classList.add('armed');
            del.textContent = conf;
            setTimeout(() => { if (del.isConnected) { del.classList.remove('armed'); del.textContent = delTxt; } }, 3000);
            return;
          }
          G.save.remove(c.id);
          this._buildHeroes();
          this._buildMenu();
        },
      });
      list.appendChild(el('div', { class: 'hero-row' + (last && last.id === c.id ? ' last' : ''), dataset: { hero: c.id } },
        el('div', { class: 'hero-info' },
          el('div', { class: 'hero-name', text: c.name || 'Wanderer' }),
          el('div', { class: 'hero-sub', text: `${cap(c.cls)} · ${G.t?.('common.level') || 'Stufe'} ${c.level || 1}${areaName ? ' · ' + areaName : ''}${done}` })),
        el('button', { type: 'button', class: 'ewk-btn sm primary hero-play', text: G.t?.('menu.play') || 'Spielen', onclick: (e) => { e.stopPropagation(); G.ui.close('heroes'); this.onContinue?.(c); } }),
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
    this.bossStage?.selectBoss(null);
    if (G.authDialog?._updateBadge) G.authDialog._updateBadge();
  }

  _updateVersionFoot() {
    const report = verifyEngineState();
    if (this.footLeftEl) {
      this.footLeftEl.textContent = report.footerLeft;
      this.footLeftEl.style.color = report.mismatch ? '#ff6b6b' : 'rgba(214, 198, 172, 0.74)';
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
      type: 'button',
      class: `ewk-btn${extraCls ? ' ' + extraCls : ''}`,
      id,
      onmouseenter: () => this.menuVeins?.pulse(0.8),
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
        'primary'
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

    m.appendChild(item(G.t?.('menu.new_game') || 'Neues Spiel', null, () => this.onNewGame?.(), 'title-new', last ? '' : 'primary'));
    m.appendChild(item('3D-Architektur-Studio', 'Bauplan- & Gebäude-Werkstatt', () => this.onWorkshop?.(), 'title-workshop'));

    if (G.auth?.isAdmin?.() || G.auth?.hasPermission?.('canAccessAdmin')) {
      m.appendChild(item('Verwaltung (F9)', 'Quests, Emergenzen, Bewohner-KI & Regeln', () => G.admin?.toggle(true), 'title-admin'));
    }

    m.appendChild(el('div', { class: 'menu-row-2' },
      item(G.t?.('menu.settings') || 'Einstellungen', null, () => G.ui.open('settings'), 'title-settings'),
      item(G.t?.('menu.credits') || 'Mitwirkende', null, () => G.ui.open('credits'), 'title-credits')
    ));
  }

  startDrift() {}
  stopDrift() { if (this.cine) { this.cine.stop(); this.cine = null; } }
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
