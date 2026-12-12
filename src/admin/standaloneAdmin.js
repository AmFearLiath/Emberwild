// Verwaltung ohne Spiel (admin.html): Ereignisse, Meldungen, Konten, Sprache, dann der Rahmen aus adminDashboard.js.
import { G } from '../core/G.js';
import { authManager } from '../auth/authManager.js';
import { adminDashboard } from './adminDashboard.js';
import { i18n } from '../core/i18n.js';
import de from '../data/locales/de.js';
import en from '../data/locales/en.js';

// Die Verwaltung ist deutsch; Englisch ist nur Rückfall für fehlende Einträge
i18n.register('de', de);
i18n.register('en', en);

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

// 3. Kurze Meldungen am Rand
G.ui = G.ui || {};
G.ui.toast = (msg, duration = 3) => {
  let box = document.getElementById('adm-toasts');
  if (!box) { box = document.createElement('div'); box.id = 'adm-toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const t = document.createElement('div');
  t.textContent = String(msg).replace(/<[^>]+>/g, '');
  box.append(t);
  setTimeout(() => t.remove(), duration * 1000);
};

// 4. Konten laden und Verwaltung öffnen. Ohne Anmeldung gilt das örtliche Leitungskonto dieses Browsers.
(async () => {
  try {
    await authManager.init();
    G.auth = authManager;
    if (!authManager.getCurrentUser()) {
      const users = authManager.getAllUsers(), admin = users.find((u) => u.role === 'admin') || users[0];
      if (admin) { authManager.currentUser = admin; authManager._saveSession?.(); }
    }
  } catch (err) { console.error('[verwaltung] Konten', err); }
  G.admin = adminDashboard;
  adminDashboard.init({ standalone: true });
})();
