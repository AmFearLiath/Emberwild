// AAA Arcane Sanctuary Pause Menu:
// Randomized semi-transparent procedural magical backdrop over the blurred live game world,
// forged obsidian-gold sanctuary card entwined with living pulsing arcane energy veins
// reacting to every button hover, live Hero HP/MP & World telemetry, and instant Save feedback.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { mountArcaneVeins, mountArcaneBackdrop } from './arcaneVeins.js';

const PAUSE_PALETTES = ['gold', 'ember', 'abyss', 'crimson', 'storm', 'spectral'];

const CSS = `
#pause { position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; overflow: hidden; }
#pause.hidden { display: none; }
#pause .pause-backdrop {
  position: absolute; inset: 0; z-index: 0;
  background: radial-gradient(ellipse at 50% 45%, rgba(14, 10, 9, 0.56), rgba(4, 3, 5, 0.88) 100%);
  backdrop-filter: blur(9px);
  animation: pauseFade 0.24s ease;
}
#pause .pause-fx-canvas {
  position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; pointer-events: none; opacity: 0.85;
}
@keyframes pauseFade { from { opacity: 0; } to { opacity: 1; } }

#pause .pause-card {
  position: relative; z-index: 2; width: min(430px, 90vw); padding: 26px 28px 22px;
  border-radius: 12px; text-align: center; overflow: hidden;
  background:
    radial-gradient(ellipse 90% 44% at 50% 0%, rgba(204, 134, 54, 0.22), transparent 72%),
    linear-gradient(180deg, rgba(22, 16, 13, 0.94) 0%, rgba(9, 8, 9, 0.98) 100%);
  border: 1px solid rgba(212, 164, 92, 0.68);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.95), 0 28px 72px rgba(0, 0, 0, 0.92), 0 0 38px rgba(232, 134, 46, 0.16), inset 0 1px 0 rgba(255, 234, 182, 0.24);
  animation: pauseIn 0.26s cubic-bezier(0.2, 0.85, 0.3, 1);
}
@keyframes pauseIn { from { opacity: 0; transform: scale(0.94) translateY(10px); } to { opacity: 1; transform: none; } }

#pause .pause-inner { position: relative; z-index: 3; }

#pause .pause-kicker {
  font-family: var(--font-display); font-size: 10.5px; letter-spacing: 0.34em; text-transform: uppercase;
  color: #78ece2; text-shadow: 0 0 12px rgba(46, 211, 198, 0.55); margin-bottom: 4px;
}
#pause .pause-title {
  font-family: var(--font-display); font-size: 28px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase;
  background: linear-gradient(180deg, #fff8e6 0%, #f0cf8c 58%, #b97c34 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 16px rgba(255, 148, 56, 0.42)) drop-shadow(0 2px 3px #000);
}
#pause .pause-rule {
  position: relative; width: 76%; height: 10px; margin: 10px auto 12px;
}
#pause .pause-rule::before {
  content: ""; position: absolute; left: 0; right: 0; top: 4px; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(218, 170, 94, 0.85) 50%, transparent);
}
#pause .pause-rule::after {
  content: ""; position: absolute; left: 50%; top: 0; width: 8px; height: 8px; transform: translateX(-50%) rotate(45deg);
  background: radial-gradient(circle, #fff8dc, #ff9d42 60%, #4e1504);
  box-shadow: 0 0 12px rgba(255, 162, 62, 0.85);
}

/* Live Hero & World Telemetry Pill */
#pause .pause-meta {
  display: flex; flex-direction: column; gap: 4px; padding: 10px 14px; margin-bottom: 16px;
  border-radius: 7px; background: rgba(7, 6, 7, 0.72); border: 1px solid rgba(188, 142, 76, 0.36);
  box-shadow: inset 0 1px 0 rgba(255, 230, 178, 0.08);
}
#pause .pause-hero { font-family: var(--font-display); font-size: 14px; font-weight: 600; color: #f8e4bc; letter-spacing: 0.06em; }
#pause .pause-world { font-family: var(--font-body); font-style: italic; font-size: 12.5px; color: #c4ae8e; }
#pause .pause-vitals { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 4px; }
#pause .pause-vbar {
  height: 5px; border-radius: 4px; overflow: hidden; background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(0, 0, 0, 0.65);
}
#pause .pause-vbar i { display: block; height: 100%; width: 100%; border-radius: 4px; transition: width 0.25s ease; }
#pause .pause-vbar.hp i { background: linear-gradient(90deg, #8e1e14, #e84830, #ff8d6a); box-shadow: 0 0 8px rgba(232, 72, 48, 0.6); }
#pause .pause-vbar.mp i { background: linear-gradient(90deg, #164e8c, #2f96e8, #78e6ff); box-shadow: 0 0 8px rgba(72, 184, 255, 0.6); }

#pause .pause-actions { display: flex; flex-direction: column; gap: 8px; }
#pause .pbtn {
  position: relative; width: 100%; padding: 10px 18px; border-radius: 7px;
  font-family: var(--font-display); font-size: 14px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase;
  color: #eedcc0; cursor: pointer;
  background: linear-gradient(180deg, rgba(40, 30, 22, 0.84), rgba(18, 13, 10, 0.92));
  border: 1px solid rgba(188, 142, 76, 0.44);
  box-shadow: inset 0 1px 0 rgba(255, 228, 174, 0.14), 0 3px 10px rgba(0, 0, 0, 0.68);
  transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.18s ease, color 0.14s ease;
}
#pause .pbtn:hover {
  transform: translateY(-1px); color: #fff8e8; border-color: #ffd882;
  box-shadow: 0 0 18px rgba(255, 168, 68, 0.38), inset 0 1px 0 rgba(255, 236, 190, 0.26);
}
#pause .pbtn.primary {
  padding: 12px 18px; color: #fff6de; border-color: rgba(240, 182, 88, 0.85);
  background: linear-gradient(180deg, rgba(114, 62, 22, 0.94), rgba(46, 22, 10, 0.96));
  box-shadow: 0 0 20px rgba(235, 128, 38, 0.34), inset 0 1px 0 rgba(255, 236, 190, 0.34);
}
#pause .pbtn.primary:hover {
  border-color: #ffe8a6; box-shadow: 0 0 28px rgba(255, 158, 56, 0.58);
}
#pause .pbtn.danger {
  margin-top: 4px; color: #f2c2b6; border-color: rgba(186, 76, 54, 0.54);
  background: linear-gradient(180deg, rgba(60, 22, 18, 0.86), rgba(26, 10, 9, 0.94));
}
#pause .pbtn.danger:hover {
  color: #ffeae4; border-color: #ff8c6e; box-shadow: 0 0 18px rgba(230, 72, 48, 0.45);
}
#pause .pause-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#pause .pause-row-2 .pbtn { font-size: 12px; letter-spacing: 0.12em; padding: 9px 10px; }
#pause .pause-hint { margin-top: 12px; font-size: 11.5px; color: rgba(204, 186, 158, 0.65); }
`;

export class PauseMenu {
  init() {
    injectCSS('pause', CSS);

    this.fxCanvas = el('canvas', { class: 'pause-fx-canvas' });
    this.titleEl = el('div', { class: 'pause-title', text: G.t?.('pause.title') || 'Pausiert' });
    this.heroEl = el('div', { class: 'pause-hero' });
    this.worldEl = el('div', { class: 'pause-world' });
    this.hpFill = el('i');
    this.mpFill = el('i');

    const pulseVeins = () => this.veins?.pulse(0.95);

    this.resumeBtn = el('button', {
      type: 'button',
      class: 'pbtn primary',
      id: 'pause-resume',
      text: G.t?.('pause.resume') || 'Fortsetzen',
      onmouseenter: pulseVeins,
      onclick: () => G.ui.close('pause'),
    });
    this.saveBtn = el('button', {
      type: 'button',
      class: 'pbtn',
      id: 'pause-save',
      text: 'Spielstand sichern',
      onmouseenter: pulseVeins,
      onclick: () => {
        try {
          G.save?.write?.('manual_pause');
          G.uiEffects?.burst?.(this.saveBtn, 'gold', 8);
          this.veins?.pulse(1.4);
          this.saveBtn.textContent = '✓ Gespeichert';
          G.audio?.play?.('ui_confirm');
          setTimeout(() => { if (this.saveBtn) this.saveBtn.textContent = 'Spielstand sichern'; }, 1800);
        } catch (e) { console.warn('[pause] save failed', e); }
      },
    });
    this.settingsBtn = el('button', {
      type: 'button',
      class: 'pbtn',
      id: 'pause-settings',
      text: G.t?.('pause.settings') || 'Einstellungen',
      onmouseenter: pulseVeins,
      onclick: () => G.ui.open('settings'),
    });
    this.photoBtn = el('button', {
      type: 'button',
      class: 'pbtn',
      id: 'pause-photo',
      text: 'Fotomodus',
      onmouseenter: pulseVeins,
      onclick: () => {
        G.ui.close('pause');
        G.ui?.photo?.toggle?.();
      },
    });
    this.adminBtn = el('button', {
      type: 'button',
      class: 'pbtn hidden',
      id: 'pause-admin',
      text: 'Verwaltung (F9)',
      onmouseenter: pulseVeins,
      onclick: () => {
        G.ui.close('pause');
        G.admin?.toggle?.(true);
      },
    });
    this.quitBtn = el('button', {
      type: 'button',
      class: 'pbtn danger',
      id: 'pause-quit',
      text: G.t?.('pause.quit_title') || 'Speichern & zum Titel',
      onmouseenter: pulseVeins,
      onclick: () => this.onQuit?.(),
    });

    this.cardEl = el('div', { class: 'pause-card ew-arcane-shell interactive' },
      el('div', { class: 'ew-shimmer-track' }),
      el('div', { class: 'pause-inner' },
        el('div', { class: 'pause-kicker', text: 'Vaelith · Emberwild' }),
        this.titleEl,
        el('div', { class: 'pause-rule' }),
        el('div', { class: 'pause-meta' },
          this.heroEl,
          this.worldEl,
          el('div', { class: 'pause-vitals' },
            el('div', { class: 'pause-vbar hp' }, this.hpFill),
            el('div', { class: 'pause-vbar mp' }, this.mpFill)
          )
        ),
        el('div', { class: 'pause-actions' },
          this.resumeBtn,
          this.saveBtn,
          el('div', { class: 'pause-row-2' }, this.settingsBtn, this.photoBtn),
          this.adminBtn,
          this.quitBtn
        ),
        el('div', { class: 'pause-hint', text: 'Drücke Esc zum Fortsetzen' })
      )
    );

    this.el = el('div', { id: 'pause', class: 'hidden' },
      el('div', { class: 'pause-backdrop', onclick: () => G.ui.close('pause') }),
      this.fxCanvas,
      this.cardEl
    );

    this.veins = mountArcaneVeins(this.cardEl, { palette: 'gold', density: 1.05, opacity: 0.94 });
    this.backdrop = mountArcaneBackdrop(this.fxCanvas, { palette: 'gold', transparent: true });

    G.ui.register('pause', {
      el: this.el,
      modal: true,
      pauses: true,
      onOpen: () => {
        const c = G.character;
        const p = G.player;
        const t = G.clock?.getTime?.();
        const areaName = (G.world?.id && G.t?.(`areas.${G.world.id}`)) || G.world?.area?.name || 'Hallstein';
        this.heroEl.textContent = c ? `${c.name} · Stufe ${p?.level || c.level || 1}` : 'Wanderer';
        this.worldEl.textContent = t
          ? `${areaName} · ${t.timeStr} Uhr · Tag ${t.day} (${t.phase?.label || ''})`
          : areaName;

        const hpPct = p && p.maxHp > 0 ? Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) : 100;
        const mpPct = p && p.maxMp > 0 ? Math.max(0, Math.min(100, (p.mp / p.maxMp) * 100)) : 100;
        this.hpFill.style.width = `${hpPct.toFixed(1)}%`;
        this.mpFill.style.width = `${mpPct.toFixed(1)}%`;

        if (this.titleEl) this.titleEl.textContent = G.t?.('pause.title') || 'Pausiert';
        if (this.resumeBtn) this.resumeBtn.textContent = G.t?.('pause.resume') || 'Fortsetzen';
        if (this.settingsBtn) this.settingsBtn.textContent = G.t?.('pause.settings') || 'Einstellungen';
        if (this.quitBtn) this.quitBtn.textContent = G.t?.('pause.quit_title') || 'Speichern & zum Titel';
        const canAdmin = !!(G.auth?.isAdmin?.() || G.auth?.hasPermission?.('canAccessAdmin'));
        this.adminBtn.classList.toggle('hidden', !canAdmin);

        // Jedes Mal beim Pausieren zufällige magische Hintergrundanimation & Ader-Palette!
        const pal = PAUSE_PALETTES[Math.floor(Math.random() * PAUSE_PALETTES.length)];
        this.veins?.setPalette(pal);
        this.backdrop?.randomize(pal);
        this.backdrop?.start();
        this.veins?.start();
        this.veins?.pulse(1.1);
      },
      onClose: () => {
        this.backdrop?.stop();
        this.veins?.stop();
      },
    });
  }
}
