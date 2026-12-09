// Pause menu (Brief #103): Resume, Settings, Save & Quit to title. Opens with Esc while playing.
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';

const CSS = `
#pause { position: absolute; inset: 0; z-index: 25; }
#pause .box { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 320px; padding-bottom: 18px; text-align: center; }
#pause .box .sub { font-size: 13px; color: var(--parch-dim); margin: 10px 0 14px; font-style: italic; }
#pause .box .btn { display: block; width: 230px; margin: 9px auto; }
`;

export class PauseMenu {
  init() {
    injectCSS('pause', CSS);
    this.subEl = el('div', { class: 'sub' });
    this.titleEl = el('div', { class: 'panel-title', text: G.t?.('pause.title') || 'Paused' });
    this.resumeBtn = el('button', { class: 'btn primary', id: 'pause-resume', text: G.t?.('pause.resume') || 'Resume', onclick: () => G.ui.close('pause') });
    this.settingsBtn = el('button', { class: 'btn', id: 'pause-settings', text: G.t?.('pause.settings') || 'Settings', onclick: () => G.ui.open('settings') });
    this.quitBtn = el('button', { class: 'btn', id: 'pause-quit', text: G.t?.('pause.quit_title') || 'Save & Quit to Title', onclick: () => this.onQuit?.() });

    this.el = el('div', { id: 'pause' },
      el('div', { class: 'modal-backdrop' }),
      el('div', { class: 'box panel interactive' },
        this.titleEl,
        this.subEl,
        this.resumeBtn,
        this.settingsBtn,
        this.quitBtn));
    G.ui.register('pause', {
      el: this.el, modal: true, pauses: true,
      onOpen: () => {
        const c = G.character;
        this.subEl.textContent = c ? `${c.name} — ${G.world.area?.name || ''}` : '';
        if (this.titleEl) this.titleEl.textContent = G.t?.('pause.title') || 'Paused';
        if (this.resumeBtn) this.resumeBtn.textContent = G.t?.('pause.resume') || 'Resume';
        if (this.settingsBtn) this.settingsBtn.textContent = G.t?.('pause.settings') || 'Settings';
        if (this.quitBtn) this.quitBtn.textContent = G.t?.('pause.quit_title') || 'Save & Quit to Title';
      },
    });
  }
}
