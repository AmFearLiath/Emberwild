/**
 * Emberwild Authentication Dialog & Main Menu Account Widget.
 * Dark-fantasy modal for Player Login, Registration, and Session management.
 */

import { UI_ICONS, attachTooltip } from '../ui/uiKit.js';
import { authManager } from './authManager.js';
import { G } from '../core/G.js';

export class AuthDialog {
  constructor() {
    this.container = null;
    this.activeTab = 'login'; // 'login' | 'register'
    this.badgeEl = null;
    this.isOpen = false;
  }

  init() {
    this._injectStyles();
    this._createDOM();
    this._createTitleBadge();
    authManager.onAuthStateChange(() => {
      this._updateBadge();
    });
  }

  _injectStyles() {
    if (document.getElementById('ew-auth-dialog-styles')) return;
    const style = document.createElement('style');
    style.id = 'ew-auth-dialog-styles';
    style.textContent = `
      .ew-auth-overlay {
        position: fixed;
        inset: 0;
        background: rgba(5, 7, 10, 0.85);
        backdrop-filter: blur(10px);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10050;
        animation: ewFadeIn 0.25s ease-out;
      }
      .ew-auth-card {
        width: 440px;
        max-width: 92vw;
        background: #0d1117;
        border: 2px solid #856d3a;
        box-shadow: 0 16px 40px rgba(0,0,0,0.85), inset 0 0 30px rgba(212,175,55,0.06);
        border-radius: 4px;
        position: relative;
        padding: 24px 28px;
        color: #e6edf3;
        font-family: 'Cinzel', serif;
      }
      .ew-auth-header {
        text-align: center;
        margin-bottom: 20px;
        position: relative;
      }
      .ew-auth-crest {
        width: 42px;
        height: 42px;
        margin: 0 auto 10px auto;
        color: #d4af37;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ew-auth-title {
        font-size: 19px;
        font-weight: 700;
        letter-spacing: 0.12em;
        color: #f5cd70;
        text-transform: uppercase;
        margin-bottom: 4px;
      }
      .ew-auth-subtitle {
        font-size: 12.5px;
        font-family: 'Cormorant Garamond', Georgia, serif;
        font-style: italic;
        color: #8b949e;
      }
      .ew-auth-close-btn {
        position: absolute;
        top: -8px;
        right: -8px;
        background: transparent;
        border: none;
        color: #8b949e;
        cursor: pointer;
        padding: 6px;
      }
      .ew-auth-close-btn:hover { color: #f5cd70; }
      .ew-auth-tabs {
        display: flex;
        gap: 4px;
        background: rgba(0,0,0,0.4);
        padding: 3px;
        border: 1px solid #30363d;
        border-radius: 3px;
        margin-bottom: 20px;
      }
      .ew-auth-tab {
        flex: 1;
        padding: 8px 12px;
        background: transparent;
        border: none;
        color: #8b949e;
        font-family: 'Cinzel', serif;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 0.2s;
        border-radius: 2px;
      }
      .ew-auth-tab.active {
        background: rgba(212,175,55,0.18);
        color: #f5cd70;
        box-shadow: inset 0 0 10px rgba(212,175,55,0.2);
      }
      .ew-auth-form-group {
        margin-bottom: 15px;
        text-align: left;
      }
      .ew-auth-label {
        display: block;
        font-size: 11px;
        letter-spacing: 0.06em;
        color: #c9d1d9;
        margin-bottom: 6px;
        text-transform: uppercase;
      }
      .ew-auth-input {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 12px;
        background: #161b22;
        border: 1px solid #30363d;
        border-radius: 3px;
        color: #f0f6fc;
        font-family: 'Georgia', serif;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s;
      }
      .ew-auth-input:focus {
        border-color: #d4af37;
        box-shadow: 0 0 8px rgba(212,175,55,0.3);
      }
      .ew-auth-error {
        background: rgba(239,68,68,0.12);
        border: 1px solid rgba(239,68,68,0.4);
        color: #f87171;
        font-size: 12px;
        font-family: 'Georgia', serif;
        padding: 8px 12px;
        border-radius: 3px;
        margin-bottom: 14px;
        display: none;
      }
      .ew-auth-submit-btn {
        width: 100%;
        padding: 11px 18px;
        background: linear-gradient(180deg, #d4af37 0%, #aa8422 100%);
        border: 1px solid #ffe58f;
        border-radius: 3px;
        color: #0d1117;
        font-family: 'Cinzel', serif;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0,0,0,0.5);
        transition: filter 0.2s, transform 0.1s;
        margin-top: 6px;
      }
      .ew-auth-submit-btn:hover {
        filter: brightness(1.15);
      }
      .ew-auth-submit-btn:active {
        transform: translateY(1px);
      }
      .ew-auth-guest-link {
        display: block;
        text-align: center;
        margin-top: 14px;
        font-size: 12px;
        font-family: 'Cormorant Garamond', serif;
        color: #8b949e;
        text-decoration: underline;
        cursor: pointer;
      }
      .ew-auth-guest-link:hover { color: #d4af37; }

      /* Title Screen Account Badge & Profile Popover */
      .ew-title-account-bar {
        position: absolute;
        top: 20px;
        right: 24px;
        z-index: 100;
        display: flex;
        align-items: center;
        pointer-events: auto;
      }
      .ew-btn-title-login {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        background: linear-gradient(180deg, rgba(28, 34, 46, 0.94) 0%, rgba(14, 17, 24, 0.98) 100%);
        border: 1px solid rgba(245, 205, 112, 0.55);
        border-radius: 6px;
        color: #fbf1dc;
        font-family: var(--font-display, "Cinzel", Georgia, serif);
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        padding: 8px 18px;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,240,200,0.2), 0 0 10px rgba(245,205,112,0.12);
        transition: all 0.22s ease-out;
      }
      .ew-btn-title-login:hover {
        border-color: #ffd770;
        background: linear-gradient(180deg, rgba(38, 46, 62, 0.96) 0%, rgba(20, 24, 34, 1) 100%);
        box-shadow: 0 6px 22px rgba(0,0,0,0.8), 0 0 18px rgba(255, 140, 50, 0.35);
        color: #fff9ea;
        transform: translateY(-1px);
      }
      .ew-profile-wrap {
        position: relative;
      }
      .ew-profile-trigger {
        display: flex;
        align-items: center;
        gap: 10px;
        background: linear-gradient(180deg, rgba(22, 28, 38, 0.92) 0%, rgba(12, 15, 22, 0.96) 100%);
        border: 1px solid rgba(222, 180, 100, 0.45);
        border-radius: 24px;
        padding: 4px 14px 4px 5px;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0,0,0,0.65);
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        user-select: none;
      }
      .ew-profile-trigger:hover, .ew-profile-trigger.active {
        border-color: #f5cd70;
        box-shadow: 0 6px 20px rgba(0,0,0,0.8), 0 0 16px rgba(245, 205, 112, 0.25);
        transform: translateY(-1px);
      }
      .ew-profile-avatar-circle {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        overflow: hidden;
        border: 1.5px solid #d4af37;
        background: #10141d;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        box-shadow: 0 0 8px rgba(0,0,0,0.5);
      }
      .ew-profile-trigger-info {
        display: flex;
        flex-direction: column;
        line-height: 1.2;
      }
      .ew-profile-trigger-name {
        font-family: var(--font-display, "Cinzel", serif);
        font-size: 13px;
        font-weight: 700;
        color: #f5cd70;
        max-width: 140px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ew-profile-trigger-role {
        font-size: 10px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #8c9ba5;
      }
      .ew-profile-chevron {
        font-size: 9px;
        color: rgba(222, 180, 100, 0.7);
        margin-left: 2px;
      }
      .ew-profile-popover {
        position: absolute;
        top: calc(100% + 10px);
        right: 0;
        width: 270px;
        background: linear-gradient(165deg, rgba(20, 25, 36, 0.98) 0%, rgba(10, 13, 18, 0.99) 100%);
        border: 1px solid var(--ew-border-gold-bright, #f5cd70);
        border-radius: 8px;
        padding: 16px;
        box-shadow: 0 16px 40px rgba(0,0,0,0.9), 0 0 24px rgba(245, 205, 112, 0.12);
        z-index: 1000;
        animation: adminFadeIn 0.18s ease-out;
      }
      .popover-header {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
      }
      .popover-avatar {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        overflow: hidden;
        border: 2px solid #d4af37;
        background: #141824;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .popover-user-details {
        flex: 1;
        min-width: 0;
      }
      .popover-name {
        font-family: var(--font-display, "Cinzel", serif);
        font-size: 14px;
        font-weight: 700;
        color: #fff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .popover-badge {
        font-size: 11px;
        color: #f5cd70;
        margin-top: 2px;
      }
      .popover-discord-row {
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(88, 101, 242, 0.12);
        border: 1px solid rgba(88, 101, 242, 0.4);
        border-radius: 5px;
        padding: 6px 10px;
        margin-bottom: 12px;
      }
      .popover-btn-unlink {
        background: transparent;
        border: none;
        color: #ef4444;
        font-size: 12px;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 3px;
      }
      .popover-btn-unlink:hover { background: rgba(239, 68, 68, 0.2); }
      .popover-btn-discord {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        background: #5865F2;
        border: 1px solid #7983f5;
        border-radius: 4px;
        color: #fff;
        font-family: var(--font-display, "Cinzel", serif);
        font-size: 11.5px;
        font-weight: 600;
        padding: 7px 10px;
        cursor: pointer;
        margin-bottom: 12px;
        transition: filter 0.2s;
      }
      .popover-btn-discord:hover { filter: brightness(1.15); }
      .popover-divider {
        height: 1px;
        background: linear-gradient(90deg, transparent, rgba(222, 180, 100, 0.3), transparent);
        margin: 10px 0;
      }
      .popover-actions {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .popover-action-item {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(222, 180, 100, 0.15);
        border-radius: 4px;
        color: #dcd2bf;
        font-family: var(--font-display, "Cinzel", serif);
        font-size: 11.5px;
        padding: 7px 10px;
        cursor: pointer;
        text-align: left;
        transition: all 0.15s;
      }
      .popover-action-item:hover {
        background: rgba(245, 205, 112, 0.12);
        border-color: #f5cd70;
        color: #fff;
      }
      .popover-action-item.danger:hover {
        background: rgba(239, 68, 68, 0.15);
        border-color: #ef4444;
        color: #ff8a8a;
      }
      .ew-auth-discord-btn {
        width: 100%;
        box-sizing: border-box;
        padding: 10px 16px;
        background: #5865F2;
        border: 1px solid #7983f5;
        border-radius: 3px;
        color: #ffffff;
        font-family: 'Cinzel', serif;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        cursor: pointer;
        margin-bottom: 14px;
        transition: filter 0.2s, transform 0.1s;
      }
      .ew-auth-discord-btn:hover { filter: brightness(1.15); }
      .ew-auth-discord-btn:active { transform: translateY(1px); }
      .ew-auth-divider {
        display: flex;
        align-items: center;
        text-align: center;
        margin: 12px 0 16px 0;
        color: #6e7681;
        font-size: 10px;
        letter-spacing: 0.08em;
      }
      .ew-auth-divider::before, .ew-auth-divider::after {
        content: '';
        flex: 1;
        border-bottom: 1px solid #30363d;
      }
      .ew-auth-divider span { padding: 0 10px; }
      .ew-btn-title-discord {
        background: rgba(88, 101, 242, 0.2);
        border: 1px solid #5865F2;
        color: #99aab5;
        padding: 6px 12px;
        border-radius: 4px;
        font-family: 'Cinzel', serif;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: all 0.2s;
      }
      .ew-btn-title-discord:hover {
        background: rgba(88, 101, 242, 0.4);
        color: #ffffff;
      }
      .ew-badge-discord-pill {
        display: flex;
        align-items: center;
        gap: 6px;
        background: rgba(88, 101, 242, 0.18);
        border: 1px solid #5865F2;
        padding: 5px 10px;
        border-radius: 4px;
        font-size: 11px;
        color: #dee0fc;
      }
      .ew-btn-unlink-dc {
        background: transparent;
        border: none;
        color: #8b949e;
        cursor: pointer;
        padding: 2px 4px;
        margin-left: 4px;
        display: flex;
        align-items: center;
      }
      .ew-btn-unlink-dc:hover { color: #ef4444; }
    `;
    document.head.appendChild(style);
  }

  _createDOM() {
    if (this.container) return;

    const overlay = document.createElement('div');
    overlay.className = 'ew-auth-overlay';
    overlay.id = 'auth-dialog-overlay';
    overlay.style.display = 'none';

    overlay.innerHTML = `
      <div class="ew-auth-card">
        <button class="ew-auth-close-btn" id="btn-close-auth">${UI_ICONS.close || '✕'}</button>
        <div class="ew-auth-header">
          <div class="ew-auth-crest">${UI_ICONS.shield || ''}</div>
          <div class="ew-auth-title" id="auth-title">Pforten von Emberwild</div>
          <div class="ew-auth-subtitle" id="auth-subtitle">Tretet ein in das Aschland und schmiedet euer Schicksal</div>
        </div>

        <!-- Discord Quick Auth -->
        <button type="button" class="ew-auth-discord-btn" id="auth-btn-discord">
          <span class="discord-icon">${UI_ICONS.discord || ''}</span>
          <span id="auth-discord-btn-label">Mit Discord anmelden</span>
        </button>

        <div class="ew-auth-divider"><span>ODER MIT REICHSKONTO / EMAIL</span></div>

        <div class="ew-auth-tabs">
          <button class="ew-auth-tab active" id="tab-auth-login">Anmelden</button>
          <button class="ew-auth-tab" id="tab-auth-register">Konto Erschaffen</button>
        </div>

        <div class="ew-auth-error" id="auth-error-box"></div>

        <form id="auth-form" onsubmit="return false;">
          <div class="ew-auth-form-group">
            <label class="ew-auth-label">Reichsname / Benutzername</label>
            <input type="text" class="ew-auth-input" id="auth-input-user" placeholder="z. B. Hochfürst oder Held" autocomplete="username" required />
          </div>

          <div class="ew-auth-form-group">
            <label class="ew-auth-label">Geheimes Siegel (Kennwort)</label>
            <input type="password" class="ew-auth-input" id="auth-input-pass" placeholder="••••••••" autocomplete="current-password" required />
          </div>

          <div class="ew-auth-form-group" id="auth-group-confirm" style="display: none;">
            <label class="ew-auth-label">Siegel Bestätigen</label>
            <input type="password" class="ew-auth-input" id="auth-input-confirm" placeholder="••••••••" autocomplete="new-password" />
          </div>

          <div class="ew-auth-form-group" id="auth-group-email" style="display: none;">
            <label class="ew-auth-label">Raben-Adresse (E-Mail, optional)</label>
            <input type="email" class="ew-auth-input" id="auth-input-email" placeholder="name@reich.de" />
          </div>

          <button type="submit" class="ew-auth-submit-btn" id="auth-btn-submit">In die Zuflucht eintreten</button>
          <span class="ew-auth-guest-link" id="auth-link-guest">Als namenloser Wanderer (Gast) fortfahren</span>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);
    this.container = overlay;
    this._bindEvents();
  }

  _bindEvents() {
    const c = this.container;
    if (!c) return;

    c.querySelector('#btn-close-auth')?.addEventListener('click', () => this.close());
    c.querySelector('#tab-auth-login')?.addEventListener('click', () => this.switchTab('login'));
    c.querySelector('#tab-auth-register')?.addEventListener('click', () => this.switchTab('register'));
    c.querySelector('#auth-link-guest')?.addEventListener('click', () => this.close());
    c.querySelector('#auth-btn-discord')?.addEventListener('click', async () => {
      await this._handleDiscordAuth();
    });

    const form = c.querySelector('#auth-form');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this._handleSubmit();
    });
  }

  _createTitleBadge() {
    if (this.badgeEl) return;
    const bar = document.createElement('div');
    bar.className = 'ew-title-account-bar';
    bar.id = 'title-account-bar';
    document.body.appendChild(bar);
    this.badgeEl = bar;
    this._updateBadge();

    // Hide during 3D gameplay view; only show in menu / title view
    if (typeof window !== 'undefined' && window.G?.events) {
      window.G.events.on('state:changed', ({ to }) => {
        const isMenu = (to === 'menu' || to === 'boot');
        if (this.badgeEl) {
          this.badgeEl.style.display = isMenu ? 'flex' : 'none';
        }
      });
    }
  }

  _updateBadge() {
    if (!this.badgeEl && typeof document !== 'undefined') {
      this.badgeEl = document.getElementById('title-account-bar');
    }
    if (!this.badgeEl) return;
    const auth = (typeof window !== 'undefined' && window.G?.auth) || authManager;
    let user = auth.getCurrentUser();
    if (!user && auth.users) {
      const dcUser = auth.users.find(u => u.discord && u.discord.connected && u.status !== 'banned');
      if (dcUser) {
        user = dcUser;
        auth.currentUser = dcUser;
      }
    }

    // Ensure strictly hidden if currently playing inside game view
    if (typeof window !== 'undefined' && window.G?.state && window.G.state !== 'menu' && window.G.state !== 'boot') {
      this.badgeEl.style.display = 'none';
    } else {
      this.badgeEl.style.display = 'flex';
    }

    if (!user) {
      this.badgeEl.innerHTML = `
        <button class="ew-btn-title-login" id="btn-open-login" title="Reichskonto anmelden oder registrieren">
          <span style="font-size: 15px; display: inline-flex; align-items: center;">${UI_ICONS.shield || '🛡️'}</span>
          <span>Anmelden / Registrieren</span>
        </button>
      `;
      this.badgeEl.querySelector('#btn-open-login')?.addEventListener('click', () => this.open('login'));
      return;
    }

    const isAdmin = authManager.isAdmin();
    const isDiscordLinked = !!(user.discord && user.discord.connected);
    const displayName = user.discord?.globalName || user.discord?.username || user.username || 'Spieler';
    const roleLabel = user.role === 'admin' ? 'Herrscher (Admin)' : 'Abenteurer';

    this.badgeEl.innerHTML = `
      <div class="ew-profile-wrap">
        <div class="ew-profile-trigger" id="btn-profile-trigger" title="${displayName} (${roleLabel})">
          <div class="ew-profile-avatar-circle" style="border-color: ${isDiscordLinked ? '#5865F2' : '#f5cd70'};">
            ${user.discord?.avatar 
              ? `<img src="${user.discord.avatar}" alt="Avatar" style="width: 100%; height: 100%; object-fit: cover;" />`
              : `<span style="font-size: 14px; font-weight: bold; color: #f5cd70;">${(user.username || 'U')[0].toUpperCase()}</span>`
            }
          </div>
          <div class="ew-profile-trigger-info">
            <span class="ew-profile-trigger-name">${displayName}</span>
            <span class="ew-profile-trigger-role">${isDiscordLinked ? '<span style="color:#7983f5;">Discord</span> · ' : ''}${user.role}</span>
          </div>
          <span class="ew-profile-chevron">▼</span>
        </div>

        <!-- Dropdown Popover Menu -->
        <div class="ew-profile-popover" id="profile-popover-menu" style="display: none;">
          <div class="popover-header">
            <div class="popover-avatar" style="border-color: ${isDiscordLinked ? '#5865F2' : '#f5cd70'};">
              ${user.discord?.avatar 
                ? `<img src="${user.discord.avatar}" alt="Avatar" style="width: 100%; height: 100%; object-fit: cover;" />`
                : `<span style="font-size: 18px; font-weight: bold; color: #f5cd70;">${(user.username || 'U')[0].toUpperCase()}</span>`
              }
            </div>
            <div class="popover-user-details">
              <div class="popover-name">${displayName}</div>
              <div class="popover-badge">${isAdmin ? '👑 Herrscher (Admin)' : '⚔️ Abenteurer'}</div>
            </div>
          </div>

          ${isDiscordLinked ? `
            <div class="popover-discord-row">
              <span style="color: #5865F2; display: flex; align-items: center;">${UI_ICONS.discord || ''}</span>
              <div style="flex: 1; min-width: 0;">
                <div style="font-size: 12px; font-weight: 600; color: #fff;">@${user.discord.username}</div>
                <div style="font-size: 10px; color: #8c9ba5;">Spielstände verknüpft</div>
              </div>
              <button class="popover-btn-unlink" id="btn-popover-unlink" title="Discord trennen">✕</button>
            </div>
          ` : `
            <button class="popover-btn-discord" id="btn-popover-link-dc" title="Discord verknüpfen für automatischen Cloud-Sync">
              <span style="display: flex; align-items: center;">${UI_ICONS.discord || ''}</span>
              <span>Discord verbinden</span>
            </button>
          `}

          <div class="popover-divider"></div>

          <div class="popover-actions">
            <button class="popover-action-item" id="btn-popover-settings">
              <span style="font-size: 13px;">⚙️</span>
              <span>Account-Einstellungen</span>
            </button>
            ${isAdmin ? `
              <button class="popover-action-item" id="btn-popover-admin">
                <span style="font-size: 13px;">👑</span>
                <span>Verwaltung (F9)</span>
              </button>
            ` : ''}
            <button class="popover-action-item danger" id="btn-popover-logout">
              <span style="font-size: 13px;">🚪</span>
              <span>Abmelden</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const trigger = this.badgeEl.querySelector('#btn-profile-trigger');
    const popover = this.badgeEl.querySelector('#profile-popover-menu');

    trigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isVisible = popover.style.display !== 'none';
      popover.style.display = isVisible ? 'none' : 'block';
      trigger.classList.toggle('active', !isVisible);
    });

    // Close on click outside
    const closePopover = (e) => {
      if (popover && !this.badgeEl?.contains?.(e.target)) {
        popover.style.display = 'none';
        trigger?.classList.remove('active');
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('click', closePopover);
    }

    this.badgeEl.querySelector('#btn-popover-settings')?.addEventListener('click', () => {
      popover.style.display = 'none';
      G.ui?.open?.('settings');
      // Switch settings tab to account
      document.querySelector('#settings-tab-account')?.click();
    });

    this.badgeEl.querySelector('#btn-popover-admin')?.addEventListener('click', () => {
      popover.style.display = 'none';
      G.admin?.toggle(true);
    });

    this.badgeEl.querySelector('#btn-popover-logout')?.addEventListener('click', () => {
      popover.style.display = 'none';
      authManager.logout();
      G.ui?.toast?.('Erfolgreich abgemeldet.', 2.5);
    });

    this.badgeEl.querySelector('#btn-popover-link-dc')?.addEventListener('click', async () => {
      popover.style.display = 'none';
      await this._handleDiscordAuth();
    });

    this.badgeEl.querySelector('#btn-popover-unlink')?.addEventListener('click', () => {
      if (confirm(`Discord-Konto "@${user.discord.username}" wirklich trennen?\n\nHinweis: Deine Spielstände bleiben sicher an deine Discord-ID gebunden.`)) {
        authManager.unlinkDiscord(user.id);
        G.ui?.toast?.('Discord-Account getrennt.', 3.0);
      }
    });

    this.badgeEl.querySelector('#btn-title-open-admin')?.addEventListener('click', () => {
      G.admin?.toggle(true);
    });

    this.badgeEl.querySelector('#btn-title-logout')?.addEventListener('click', () => {
      authManager.logout();
      G.ui?.toast?.('Erfolgreich abgemeldet.', 2.0);
      this.open('login');
    });
  }

  async _handleDiscordAuth() {
    // 1. Preferred: the Vaelith server (server/vaelith-server.mjs) runs the secure OAuth code flow and sends
    //    the player straight back into the game (play.html), not to the portal.
    if (await authManager.isServerDiscordLoginAvailable()) {
      const here = window.location.pathname + window.location.search;
      const mode = authManager.getCurrentUser() ? 'link' : 'login';
      window.location.href = `/api/auth/discord/login?mode=${mode}&return=${encodeURIComponent(here)}`;
      return;
    }

    // 2. Fallback without the server (plain static file server): Discord implicit grant.
    const config = G.config?.discord || {};
    const clientId = config.clientId;

    if (!clientId || !clientId.trim()) {
      G.ui?.toast?.('Bitte trage deine DISCORD_CLIENT_ID in die .env oder config.json ein.', 4.0);
      return;
    }

    const isLocalHost = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname);
    const cfgRedirect = config.redirectUri && !(!isLocalHost && /localhost|127\.0\.0\.1/i.test(config.redirectUri))
      ? config.redirectUri
      : '';
    const redirectUri = encodeURIComponent(
      cfgRedirect || (typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:8000/')
    );
    const scope = encodeURIComponent(config.scope || 'identify email');
    const authUrl = `https://discord.com/oauth2/authorize?client_id=${clientId.trim()}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}`;

    if (typeof window !== 'undefined') {
      // The registered redirect URI usually points at the portal (index.html). Remember where the game
      // runs so the portal can hand the Discord token back to it (see vaelithPortal.js).
      try {
        sessionStorage.setItem('ew_discord_return', window.location.pathname + window.location.search);
        localStorage.setItem('ew_discord_return', window.location.pathname + window.location.search);
      } catch (e) { /* storage blocked */ }
      window.location.href = authUrl;
    }
  }

  switchTab(tab) {
    this.activeTab = tab;
    const c = this.container;
    if (!c) return;

    const btnLogin = c.querySelector('#tab-auth-login');
    const btnRegister = c.querySelector('#tab-auth-register');
    const grpConfirm = c.querySelector('#auth-group-confirm');
    const grpEmail = c.querySelector('#auth-group-email');
    const btnSubmit = c.querySelector('#auth-btn-submit');
    const errBox = c.querySelector('#auth-error-box');

    if (errBox) errBox.style.display = 'none';

    if (tab === 'login') {
      btnLogin?.classList.add('active');
      btnRegister?.classList.remove('active');
      if (grpConfirm) grpConfirm.style.display = 'none';
      if (grpEmail) grpEmail.style.display = 'none';
      if (btnSubmit) btnSubmit.textContent = 'In die Zuflucht eintreten';
    } else {
      btnRegister?.classList.add('active');
      btnLogin?.classList.remove('active');
      if (grpConfirm) grpConfirm.style.display = 'block';
      if (grpEmail) grpEmail.style.display = 'block';
      if (btnSubmit) btnSubmit.textContent = 'Reichskonto Erschaffen';
    }
  }

  async _handleSubmit() {
    const c = this.container;
    if (!c) return;

    const userInput = c.querySelector('#auth-input-user');
    const passInput = c.querySelector('#auth-input-pass');
    const confirmInput = c.querySelector('#auth-input-confirm');
    const emailInput = c.querySelector('#auth-input-email');
    const errBox = c.querySelector('#auth-error-box');

    const showError = (msg) => {
      if (errBox) {
        errBox.textContent = msg;
        errBox.style.display = 'block';
      }
    };

    if (errBox) errBox.style.display = 'none';

    const username = userInput?.value?.trim() || '';
    const password = passInput?.value || '';

    if (!username) return showError('Bitte einen Benutzernamen eingeben.');
    if (!password) return showError('Bitte ein Kennwort eingeben.');

    try {
      if (this.activeTab === 'login') {
        const user = await authManager.login(username, password);
        G.ui?.toast?.(`Willkommen zurück, Fürst ${user.username}!`, 3.0);
        this.close();
      } else {
        const confirmPass = confirmInput?.value || '';
        if (password !== confirmPass) {
          return showError('Die Siegel (Kennwörter) stimmen nicht überein.');
        }
        const email = emailInput?.value?.trim() || '';
        const user = await authManager.register(username, password, { email, role: 'player' });
        G.ui?.toast?.(`Konto für ${user.username} erfolgreich gegründet!`, 3.5);
        this.close();
      }
    } catch (err) {
      showError(err.message || 'Authentifizierungsfehler');
    }
  }

  open(tab = 'login') {
    if (!this.container) this.init();
    this.switchTab(tab);
    if (this.container) {
      this.container.style.display = 'flex';
      this.isOpen = true;
      const input = this.container.querySelector('#auth-input-user');
      input?.focus();
    }
  }

  close() {
    if (this.container) {
      this.container.style.display = 'none';
      this.isOpen = false;
    }
  }
}

export const authDialog = new AuthDialog();

