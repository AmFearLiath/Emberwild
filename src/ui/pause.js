// AAA Arcane Sanctuary Pause Menu (Brief #103 Overhaul):
// Forged obsidian-gold glass sanctuary with live Hero & World telemetry header,
// instant Save button with feedback, Settings, Photo Mode, Admin shortcut & Quit.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';

const CSS = `
#pause { position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; }
#pause.hidden { display: none; }
#pause .pause-backdrop {
  position: absolute; inset: 0;
  background: radial-gradient(ellipse at 50% 45%, rgba(16, 11, 8, 0.56), rgba(4, 3, 4, 0.86) 100%);
  backdrop-filter: blur(8px);
  animation: pauseFade 0.22s ease;
}
@keyframes pauseFade { from { opacity: 0; } to { opacity: 1; } }

#pause .pause-card {
  position: relative; z-index: 2; width: min(410px, 90vw); padding: 24px 26px 22px;
  border-radius: 10px; text-align: center;
  background:
    radial-gradient(ellipse 85% 42% at 50% 0%, rgba(196, 128, 52, 0.2), transparent 70%),
    linear-gradient(180deg, rgba(25, 19, 14, 0.96) 0%, rgba(11, 9, 8, 0.98) 100%);
  border: 1px solid rgba(204, 158, 88, 0.65);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.95), 0 26px 64px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(255, 232, 178, 0.22);
  animation: pauseIn 0.24s cubic-bezier(0.2, 0.85, 0.3, 1);
}
@keyframes pauseIn { from { opacity: 0; transform: scale(0.95) translateY(8px); } to { opacity: 1; transform: none; } }

#pause .pause-kicker {
  font-family: var(--font-display); font-size: 10.5px; letter-spacing: 0.3em; text-transform: uppercase;
  color: #72e6dc; text-shadow: 0 0 10px rgba(46, 211, 198, 0.45); margin-bottom: 4px;
}
#pause .pause-title {
  font-family: var(--font-display); font-size: 26px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase;
  color: #fce7bc; text-shadow: 0 0 18px rgba(255, 148, 56, 0.4), 0 2px 3px #000;
}
#pause .pause-rule {
  width: 72%; height: 1px; margin: 12px auto 12px;
  background: linear-gradient(90deg, transparent, rgba(214, 166, 92, 0.85) 50%, transparent);
}

/* Live Hero & World Telemetry Pill */
#pause .pause-meta {
  display: flex; flex-direction: column; gap: 3px; padding: 9px 12px; margin-bottom: 16px;
  border-radius: 6px; background: rgba(8, 6, 5, 0.68); border: 1px solid rgba(184, 139, 74, 0.32);
}
#pause .pause-hero { font-family: var(--font-display); font-size: 13.5px; font-weight: 600; color: #f4dfb4; letter-spacing: 0.05em; }
#pause .pause-world { font-family: var(--font-body); font-style: italic; font-size: 12.5px; color: #bfa888; }

#pause .pause-actions { display: flex; flex-direction: column; gap: 8px; }
#pause .pbtn {
  position: relative; width: 100%; padding: 10px 18px; border-radius: 6px;
  font-family: var(--font-display); font-size: 14px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase;
  color: #ead8b8; cursor: pointer;
  background: linear-gradient(180deg, rgba(42, 31, 22, 0.82), rgba(20, 14, 10, 0.9));
  border: 1px solid rgba(184, 139, 74, 0.42);
  box-shadow: inset 0 1px 0 rgba(255, 228, 174, 0.14), 0 3px 8px rgba(0, 0, 0, 0.65);
  transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease, color 0.14s ease;
}
#pause .pbtn:hover {
  transform: translateY(-1px); color: #fff6e2; border-color: #ffd882;
  box-shadow: 0 0 16px rgba(255, 168, 68, 0.35), inset 0 1px 0 rgba(255, 236, 190, 0.25);
}
#pause .pbtn.primary {
  padding: 12px 18px; color: #fff5dd; border-color: rgba(236, 178, 86, 0.82);
  background: linear-gradient(180deg, rgba(112, 60, 22, 0.92), rgba(46, 22, 10, 0.96));
  box-shadow: 0 0 18px rgba(235, 128, 38, 0.3), inset 0 1px 0 rgba(255, 236, 190, 0.3);
}
#pause .pbtn.primary:hover {
  border-color: #ffe6a2; box-shadow: 0 0 24px rgba(255, 158, 56, 0.55);
}
#pause .pbtn.danger {
  margin-top: 4px; color: #f0bfb4; border-color: rgba(180, 74, 52, 0.52);
  background: linear-gradient(180deg, rgba(58, 22, 18, 0.85), rgba(26, 10, 9, 0.92));
}
#pause .pbtn.danger:hover {
  color: #ffe8e2; border-color: #ff8a6b; box-shadow: 0 0 16px rgba(230, 72, 48, 0.42);
}
#pause .pause-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#pause .pause-row-2 .pbtn { font-size: 12px; letter-spacing: 0.12em; padding: 9px 10px; }
#pause .pause-hint { margin-top: 12px; font-size: 11.5px; color: rgba(200, 182, 154, 0.62); }
`;

export class PauseMenu {
  init() {
    injectCSS('pause', CSS);

    this.titleEl = el('div', { class: 'pause-title', text: G.t?.('pause.title') || 'Pausiert' });
    this.heroEl = el('div', { class: 'pause-hero' });
    this.worldEl = el('div', { class: 'pause-world' });

    this.resumeBtn = el('button', {
      type: 'button',
      class: 'pbtn primary',
      id: 'pause-resume',
      text: G.t?.('pause.resume') || 'Fortsetzen',
      onclick: () => G.ui.close('pause'),
    });
    this.saveBtn = el('button', {
      type: 'button',
      class: 'pbtn',
      id: 'pause-save',
      text: 'Spielstand sichern',
      onclick: () => {
        try {
          G.save?.write?.('manual_pause');
          G.uiEffects?.burst?.(this.saveBtn, 'gold', 8);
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
      onclick: () => G.ui.open('settings'),
    });
    this.photoBtn = el('button', {
      type: 'button',
      class: 'pbtn',
      id: 'pause-photo',
      text: 'Fotomodus',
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
      onclick: () => this.onQuit?.(),
    });

    this.el = el('div', { id: 'pause', class: 'hidden' },
      el('div', { class: 'pause-backdrop', onclick: () => G.ui.close('pause') }),
      el('div', { class: 'pause-card ew-arcane-shell interactive' },
        el('div', { class: 'ew-shimmer-track' }),
        el('div', { class: 'pause-kicker', text: 'Vaelith · Emberwild' }),
        this.titleEl,
        el('div', { class: 'pause-rule' }),
        el('div', { class: 'pause-meta' }, this.heroEl, this.worldEl),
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
        if (this.titleEl) this.titleEl.textContent = G.t?.('pause.title') || 'Pausiert';
        if (this.resumeBtn) this.resumeBtn.textContent = G.t?.('pause.resume') || 'Fortsetzen';
        if (this.settingsBtn) this.settingsBtn.textContent = G.t?.('pause.settings') || 'Einstellungen';
        if (this.quitBtn) this.quitBtn.textContent = G.t?.('pause.quit_title') || 'Speichern & zum Titel';
        const canAdmin = !!(G.auth?.isAdmin?.() || G.auth?.hasPermission?.('canAccessAdmin'));
        this.adminBtn.classList.toggle('hidden', !canAdmin);
      },
    });
  }
}
