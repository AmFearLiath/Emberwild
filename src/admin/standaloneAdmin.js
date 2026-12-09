/**
 * Emberwild Standalone Admin Dashboard Bootstrap.
 * Boots the master administrative backoffice in standalone mode without Three.js 3D engine overhead.
 * Provides instant startup (< 50ms), persistent localStorage read/write, user & character management,
 * spawner, quest manager, and backups.
 */
import { G } from '../core/G.js';
import { authManager } from '../auth/authManager.js';
import { adminDashboard } from './adminDashboard.js';

// 1. Initialize Event Bus if not already created
if (!G.events) {
  const listeners = new Map();
  G.events = {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
    },
    off(event, fn) {
      if (listeners.has(event)) listeners.get(event).delete(fn);
    },
    emit(event, data) {
      if (listeners.has(event)) {
        for (const fn of listeners.get(event)) {
          try { fn(data); } catch (e) { console.error('[StandaloneAdmin] Event error:', e); }
        }
      }
    },
  };
}

// 2. Initialize Audio & Sound Stubs
G.audio = G.audio || {
  play: (soundId) => {
    // Optional Web Audio synth beep or silent fallback
  },
};

// 3. Initialize Standalone Notification Toast System
G.ui = G.ui || {};
G.ui.toast = (msg, duration = 3.0) => {
  let toastContainer = document.getElementById('ew-admin-toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'ew-admin-toast-container';
    toastContainer.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 99999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = 'ew-admin-toast-item';
  toast.style.cssText = `
    background: linear-gradient(180deg, #1f1b16 0%, #12100d 100%);
    border: 1px solid rgba(245, 205, 112, 0.5);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.7);
    color: #ffe49e;
    padding: 12px 18px;
    border-radius: 6px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 13.5px;
    line-height: 1.4;
    display: flex;
    align-items: center;
    gap: 10px;
    animation: toastFadeIn 0.25s ease-out;
    pointer-events: auto;
  `;
  toast.innerHTML = `<span>🛡️</span><span>${msg}</span>`;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 320);
  }, duration * 1000);
};

// 4. Initialize Auth and mount Standalone Admin Dashboard
document.addEventListener('DOMContentLoaded', async () => {
  try {
    if (authManager.init) {
      await authManager.init();
    }

    // If no user is logged in, auto-login or ensure default admin exists
    const currentUser = authManager.getCurrentUser();
    if (!currentUser) {
      const users = authManager.getUsers();
      const adminUser = users.find((u) => u.role === 'admin') || users[0];
      if (adminUser) {
        authManager.currentUser = adminUser;
        authManager._persistSession?.();
      }
    }

    adminDashboard.init({ standalone: true });
    console.log('[StandaloneAdmin] Emberwild Admin Suite successfully mounted in standalone mode.');
  } catch (err) {
    console.error('[StandaloneAdmin] Failed to initialize standalone admin dashboard:', err);
  }
});

