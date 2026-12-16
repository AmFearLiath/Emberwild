// Einheitliches Arkanes Pausenmenü (src/ui/pause.js):
// Volumetrischer, langsam treibender magischer Nebel (MIST_SCENE) über der weichgezeichneten Spielwelt,
// geschmiedeter Ingame-Rahmen (.ewk-sanctuary: --tw-frame, --tw-leather, --tw-plaque, --tw-flourish, Wurzeln),
// echte HUD-Lebens-/Manaleisten (gauge), dezente magische Adern UND nahtlos integrierte erweiterte Einstellungen!
import { G } from '../core/G.js';
import { el, injectCSS } from './dom.js';
import { initKit, gauge, roots } from './kit/index.js';
import { mountArcaneVeins, mountArcaneBackdrop, MIST_SCENE } from './arcaneVeins.js';

const PAUSE_PALETTES = ['gold', 'ember', 'abyss', 'spectral', 'storm'];

const CSS = `
#pause {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  user-select: none;
}
#pause.hidden { display: none; }

/* Weicher, magisch-abgedunkelter Schleier über der lebenden Spielwelt */
#pause .pause-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  background:
    radial-gradient(ellipse 75% 65% at 50% 48%, rgba(14, 12, 16, 0.44), rgba(5, 4, 8, 0.84) 100%);
  backdrop-filter: blur(11px) saturate(0.88);
  animation: pauseFade 0.28s ease;
}
#pause .pause-fx-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  pointer-events: none;
}
@keyframes pauseFade { from { opacity: 0; } to { opacity: 1; } }

/* Geschmiedetes Ingame-Panel (.ewk-sanctuary) mit weicher Breiten-Umschaltung für integrierte Einstellungen */
#pause .pause-card {
  position: relative;
  z-index: 2;
  width: min(468px, 92vw);
  text-align: center;
  overflow: visible;
  transition: width 0.26s cubic-bezier(0.2, 0.85, 0.3, 1);
  animation: pauseIn 0.26s cubic-bezier(0.2, 0.85, 0.3, 1);
}
#pause .pause-card.mode-settings {
  width: min(780px, 94vw);
}
@keyframes pauseIn {
  from { opacity: 0; transform: scale(0.95) translateY(10px); }
  to { opacity: 1; transform: none; }
}

#pause .pause-roots {
  left: -46px;
  right: -46px;
  bottom: -36px;
  height: 82px;
  z-index: -1;
  opacity: 0.86;
}

#pause .pause-kicker {
  font-family: var(--font-display);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.36em;
  text-transform: uppercase;
  color: #7eece2;
  text-shadow: 0 0 12px rgba(46, 211, 198, 0.45), 0 1px 2px #000;
  margin-bottom: 6px;
}

/* Helden- & Welt-Telemetrie in eingelassener Lederbox mit echten Ingame-Leisten */
#pause .pause-meta {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 4px 0 14px;
}
#pause .pause-hero {
  font-family: var(--font-display);
  font-size: 14.5px;
  font-weight: 700;
  color: #fae6be;
  letter-spacing: 0.08em;
  text-shadow: 0 1px 2px #000;
}
#pause .pause-world {
  font-family: var(--font-body);
  font-style: italic;
  font-size: 13px;
  color: #c7b190;
}
#pause .pause-vitals {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 4px;
}
#pause .pause-vitals .ewk-gauge { --gh: 13px; }

#pause .pause-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#pause .pause-actions .ewk-btn { width: 100%; }
#pause .pause-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
#pause .pause-row-2 .ewk-btn {
  font-size: 12px;
  letter-spacing: 0.12em;
  padding: 9px 10px;
}
#pause .pause-hint {
  margin-top: 12px;
  font-size: 11.5px;
  color: rgba(210, 192, 164, 0.68);
  font-style: italic;
}

#pause .pause-view.hidden { display: none; }
#pause .pause-settings-host { margin-top: 2px; }
`;

export class PauseMenu {
  constructor() {
    this.mode = 'menu'; // 'menu' | 'settings'
  }

  init() {
    initKit();
    G.ui.pause = this;
    injectCSS('pause', CSS);

    this.fxCanvas = el('canvas', { class: 'pause-fx-canvas' });
    this.plaqueEl = el('div', { class: 'ewk-s-plaque', text: G.t?.('pause.title') || 'Pausiert' });
    this.heroEl = el('div', { class: 'pause-hero' });
    this.worldEl = el('div', { class: 'pause-world' });
    this.hpGauge = gauge({ kind: 'hp', anchor: 'left' });
    this.mpGauge = gauge({ kind: 'mp', anchor: 'left' });

    const pulseVeins = () => this.veins?.pulse(0.85);

    this.resumeBtn = el('button', {
      type: 'button',
      class: 'ewk-btn primary',
      id: 'pause-resume',
      text: G.t?.('pause.resume') || 'Fortsetzen',
      onmouseenter: pulseVeins,
      onclick: () => G.ui.close('pause'),
    });
    this.saveBtn = el('button', {
      type: 'button',
      class: 'ewk-btn',
      id: 'pause-save',
      text: G.t?.('pause.save') || 'Spielstand sichern',
      onmouseenter: pulseVeins,
      onclick: () => {
        try {
          G.save?.write?.('manual_pause');
          G.uiEffects?.burst?.(this.saveBtn, 'gold', 8);
          this.veins?.pulse(1.3);
          this.saveBtn.textContent = G.t?.('pause.saved') || '✓ Gespeichert';
          G.audio?.play?.('ui_confirm');
          setTimeout(() => { if (this.saveBtn) this.saveBtn.textContent = G.t?.('pause.save') || 'Spielstand sichern'; }, 1800);
        } catch (e) { console.warn('[pause] save failed', e); }
      },
    });
    this.settingsBtn = el('button', {
      type: 'button',
      class: 'ewk-btn',
      id: 'pause-settings',
      text: G.t?.('pause.settings') || 'Einstellungen',
      onmouseenter: pulseVeins,
      onclick: () => this.openSettingsInline(),
    });
    this.photoBtn = el('button', {
      type: 'button',
      class: 'ewk-btn',
      id: 'pause-photo',
      text: G.t?.('pause.photo') || 'Fotomodus',
      onmouseenter: pulseVeins,
      onclick: () => {
        G.ui.close('pause');
        G.ui?.photo?.toggle?.();
      },
    });
    this.adminBtn = el('button', {
      type: 'button',
      class: 'ewk-btn hidden',
      id: 'pause-admin',
      text: G.t?.('pause.admin') || 'Verwaltung (F9)',
      onmouseenter: pulseVeins,
      onclick: () => {
        G.ui.close('pause');
        G.admin?.toggle?.(true);
      },
    });
    this.quitBtn = el('button', {
      type: 'button',
      class: 'ewk-btn danger',
      id: 'pause-quit',
      text: G.t?.('pause.quit_title') || 'Speichern & zum Titel',
      onmouseenter: pulseVeins,
      onclick: () => this.onQuit?.(),
    });

    this.hintEl = el('div', { class: 'pause-hint', text: G.t?.('pause.esc_hint') || 'Drücke Esc zum Fortsetzen' });
    this.menuView = el('div', { class: 'pause-view' },
      el('div', { class: 'ewk-sanctuary-box pause-meta' },
        this.heroEl,
        this.worldEl,
        el('div', { class: 'pause-vitals' }, this.hpGauge.el, this.mpGauge.el)
      ),
      el('div', { class: 'pause-actions' },
        this.resumeBtn,
        this.saveBtn,
        el('div', { class: 'pause-row-2' }, this.settingsBtn, this.photoBtn),
        this.adminBtn,
        this.quitBtn
      ),
      this.hintEl
    );

    this.settingsHost = el('div', { class: 'pause-settings-host' });
    this.settingsView = el('div', { class: 'pause-view hidden' }, this.settingsHost);

    this.closeBtn = el('button', {
      type: 'button',
      class: 'ewk-sanctuary-close',
      text: '×',
      title: G.t?.('pause.close_esc') || 'Schließen (Esc)',
      onclick: () => {
        if (this.mode === 'settings') this.setMode('menu');
        else G.ui.close('pause');
      },
    });
    this.cardEl = el('div', { class: 'pause-card ewk-sanctuary interactive' },
      roots({
        w: 520, h: 82, from: 'bottom', seed: 19, knots: 3, tone: 'ember', wrapCls: 'pause-roots',
        anchors: [
          { x: 64, y: 74, a: -165, len: 74, w: 7, depth: 2 },
          { x: 76, y: 66, a: -124, len: 48, w: 5, depth: 1 },
          { x: 456, y: 74, a: -15, len: 74, w: 7, depth: 2 },
          { x: 444, y: 66, a: -56, len: 48, w: 5, depth: 1 },
        ],
      }),
      this.closeBtn,
      el('div', { class: 'ewk-sanctuary-inner' },
        el('div', { class: 'pause-kicker', text: 'Vaelith · Emberwild' }),
        el('div', { class: 'ewk-sanctuary-head' },
          el('div', { class: 'fl l' }),
          this.plaqueEl,
          el('div', { class: 'fl' })
        ),
        this.menuView,
        this.settingsView
      )
    );

    this.el = el('div', { id: 'pause', class: 'hidden' },
      el('div', {
        class: 'pause-backdrop',
        onclick: () => {
          if (this.mode === 'settings') this.setMode('menu');
          else G.ui.close('pause');
        },
      }),
      this.fxCanvas,
      this.cardEl
    );

    this.veins = mountArcaneVeins(this.cardEl, { palette: 'gold', density: 0.48, opacity: 0.68 });
    this.backdrop = mountArcaneBackdrop(this.fxCanvas, { scene: MIST_SCENE, palette: 'gold', transparent: true });

    // Esc innerhalb der integrierten Einstellungen kehrt zuerst sauber ins Pausenmenü zurück
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && G.ui?.isOpen?.('pause') && this.mode === 'settings' && !G.input?.capturing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.setMode('menu');
      }
    }, true);

    G.events?.on?.('locale:changed', () => {
      if (this.plaqueEl) {
        this.plaqueEl.textContent = this.mode === 'settings'
          ? (G.t?.('settings.title') || 'Einstellungen')
          : (G.t?.('pause.title') || 'Pausiert');
      }
      this._refreshTelemetry();
    });

    G.ui.register('pause', {
      el: this.el,
      modal: true,
      pauses: true,
      onOpen: () => {
        this.setMode('menu');
        this._refreshTelemetry();
        const pal = PAUSE_PALETTES[Math.floor(Math.random() * PAUSE_PALETTES.length)];
        this.veins?.setPalette(pal);
        this.backdrop?.setPalette(pal);
        this.backdrop?.start(MIST_SCENE);
        this.veins?.start();
        this.veins?.pulse(1.0);
      },
      onClose: () => {
        if (this.mode === 'settings') {
          G.ui?.settings?.unmountEmbedded?.();
          this.mode = 'menu';
          this.cardEl.classList.remove('mode-settings');
        }
        this.backdrop?.stop();
        this.veins?.stop();
      },
    });
  }

  _refreshTelemetry() {
    const c = G.character;
    const p = G.player;
    const t = G.clock?.getTime?.();
    const areaName = (G.world?.id && G.t?.(`areas.${G.world.id}`)) || G.world?.area?.name || 'Hallstein';
    this.heroEl.textContent = c
      ? (G.t?.('pause.hero_meta', { name: c.name, level: p?.level || c.level || 1 }) || `${c.name} · Stufe ${p?.level || c.level || 1}`)
      : 'Wanderer';
    this.worldEl.textContent = t
      ? (G.t?.('pause.world_meta', { area: areaName, time: t.timeStr, day: t.day, phase: t.phase?.label ? ` (${t.phase.label})` : '' }) || `${areaName} · ${t.timeStr} Uhr · Tag ${t.day} (${t.phase?.label || ''})`)
      : areaName;

    const hp = p ? Math.ceil(Math.max(0, p.hp)) : 100;
    const maxHp = p && p.maxHp > 0 ? Math.round(p.maxHp) : 100;
    const mp = p ? Math.floor(Math.max(0, p.resource ?? p.mp ?? 0)) : 100;
    const maxMp = p && (p.resourceMax || p.maxMp) > 0 ? Math.round(p.resourceMax || p.maxMp) : 100;
    this.hpGauge.set(hp, maxHp, `${hp} / ${maxHp}`);
    this.mpGauge.set(mp, maxMp, `${mp} / ${maxMp}`);

    if (this.resumeBtn) this.resumeBtn.textContent = G.t?.('pause.resume') || 'Fortsetzen';
    if (this.saveBtn) this.saveBtn.textContent = G.t?.('pause.save') || 'Spielstand sichern';
    if (this.settingsBtn) this.settingsBtn.textContent = G.t?.('pause.settings') || 'Einstellungen';
    if (this.photoBtn) this.photoBtn.textContent = G.t?.('pause.photo') || 'Fotomodus';
    if (this.adminBtn) this.adminBtn.textContent = G.t?.('pause.admin') || 'Verwaltung (F9)';
    if (this.quitBtn) this.quitBtn.textContent = G.t?.('pause.quit_title') || 'Speichern & zum Titel';
    if (this.hintEl) this.hintEl.textContent = G.t?.('pause.esc_hint') || 'Drücke Esc zum Fortsetzen';
    if (this.closeBtn) this.closeBtn.title = G.t?.('pause.close_esc') || 'Schließen (Esc)';
    const canAdmin = !!(G.auth?.isAdmin?.() || G.auth?.hasPermission?.('canAccessAdmin'));
    this.adminBtn.classList.toggle('hidden', !canAdmin);
  }

  openSettingsInline() {
    this.setMode('settings');
  }

  setMode(next) {
    this.mode = next === 'settings' ? 'settings' : 'menu';
    const isSet = this.mode === 'settings';
    this.cardEl.classList.toggle('mode-settings', isSet);
    this.menuView.classList.toggle('hidden', isSet);
    this.settingsView.classList.toggle('hidden', !isSet);
    if (this.plaqueEl) {
      this.plaqueEl.textContent = isSet
        ? (G.t?.('settings.title') || 'Einstellungen')
        : (G.t?.('pause.title') || 'Pausiert');
    }
    if (isSet) {
      G.ui?.settings?.mountEmbedded?.(this.settingsHost, { onBack: () => this.setMode('menu') });
    } else {
      G.ui?.settings?.unmountEmbedded?.();
      this._refreshTelemetry();
    }
    this.veins?.pulse(0.9);
    setTimeout(() => this.veins?.resize?.(), 280);
  }
}
