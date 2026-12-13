/**
 * Emberwild Authentication & Account Governance Engine.
 * Single source of truth for player accounts, roles, granular permissions,
 * password hashing (Web Crypto SHA-256), session state, and sanctions.
 */

const STORAGE_USERS_KEY = 'emberwild_admin_users_v1';
const STORAGE_SESSION_KEY = 'emberwild_current_session_v1';

async function sha256Hex(text) {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback hash for environments without crypto.subtle
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return 'fb_' + Math.abs(hash).toString(16);
}

function generateSalt(len = 16) {
  const chars = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < len; i++) {
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  return s;
}

export class AuthManager {
  constructor() {
    this.users = [];
    this.currentUser = null;
    this.listeners = new Set();
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    this._loadUsers();
    await this._ensureDefaultAdmin();
    this._restoreSession();
    await this.checkDiscordOAuthCallback();
    await this.syncFromServerSession();
    this._installGlobalTelemetry();
    this.initialized = true;
  }

  /**
   * True when the Vaelith server runs and has Discord OAuth configured (client id + secret).
   * A plain static file server (python -m http.server) answers with the placeholder files in api/,
   * which carry no `discord.loginAvailable` flag.
   */
  async isServerDiscordLoginAvailable() {
    try {
      const res = await fetch('/api/portal/config', { headers: { 'X-Vaelith-Request': '1' }, cache: 'no-store' });
      if (!res.ok) return false;
      const cfg = await res.json();
      return !!cfg?.discord?.loginAvailable;
    } catch (e) {
      return false;
    }
  }

  /** Shows why a server-side Discord login failed (…play.html?auth=<code>) and cleans the address bar. */
  _reportServerAuthError() {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get('auth');
    if (!code || code === 'ok') return;
    const reasons = {
      cancelled: 'Anmeldung bei Discord abgebrochen.',
      invalid_state: 'Die Anmeldung ist abgelaufen. Bitte noch einmal versuchen.',
      guild_required: 'Für dieses Spiel ist eine Mitgliedschaft im Discord-Server nötig.',
      banned: 'Dieses Konto ist gesperrt.',
      discord_already_linked: 'Dieses Discord-Konto ist bereits mit einem anderen Konto verknüpft.',
      discord_not_configured: 'Discord-Login ist auf dem Server nicht eingerichtet (DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET).',
      discord_error: 'Discord hat die Anmeldung abgelehnt. Details stehen im Server-Log.',
    };
    url.searchParams.delete('auth');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    const msg = `Discord-Anmeldung fehlgeschlagen: ${reasons[code] || code}`;
    console.warn('[AuthManager]', msg);
    setTimeout(() => window.G?.ui?.toast?.(msg, 6.0), 1500);
  }

  /**
   * After the server-side Discord login (cookie session), adopt that Discord identity in the game so the
   * player's Discord-bound savegames become visible again.
   */
  async syncFromServerSession() {
    if (typeof fetch === 'undefined') return;
    this._reportServerAuthError();
    if (this.currentUser?.discord?.connected) return;
    try {
      const res = await fetch('/api/session', { headers: { 'X-Vaelith-Request': '1' }, cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const dc = data?.authenticated ? data.user?.discord : null;
      if (!dc?.id) return;
      const payload = {
        id: String(dc.id),
        username: dc.username,
        globalName: dc.globalName || dc.username,
        avatar: dc.avatar || null,
        email: '',
      };
      if (this.currentUser) {
        this.linkDiscord(this.currentUser.id, payload);
      } else {
        await this.loginWithDiscord(payload);
      }
      if (typeof window !== 'undefined' && window.location.search.includes('auth=ok')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('auth');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        window.G?.ui?.toast?.(`Willkommen zurück, ${payload.globalName}!`, 4.0);
      }
    } catch (e) {
      console.warn('[AuthManager] Server session check skipped:', e);
    }
  }

  _installGlobalTelemetry() {
    if (typeof window === 'undefined') return;
    if (this._telemetryInstalled) return;
    this._telemetryInstalled = true;

    window.addEventListener('error', (ev) => {
      if (this.currentUser) {
        this.logUserError(this.currentUser.id, {
          type: ev.error?.name || 'UncaughtError',
          message: ev.message || String(ev),
          stack: ev.error?.stack || null,
          area: (window.G && window.G.world?.id) || 'client',
        });
      }
    });

    window.addEventListener('unhandledrejection', (ev) => {
      if (this.currentUser) {
        this.logUserError(this.currentUser.id, {
          type: 'UnhandledPromiseRejection',
          message: ev.reason?.message || String(ev.reason),
          stack: ev.reason?.stack || null,
          area: (window.G && window.G.world?.id) || 'client',
        });
      }
    });
  }

  async checkDiscordOAuthCallback() {
    if (typeof window === 'undefined') return;

    let accessToken = null;
    // 1. Check hash fragment (#access_token=...) from Discord OAuth2 Implicit Grant
    if (window.location.hash && window.location.hash.includes('access_token')) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      accessToken = hashParams.get('access_token');
    }

    if (!accessToken) return;

    try {
      // Clean token from address bar immediately for security and clean URL
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }

      const res = await fetch('https://discord.com/api/v10/users/@me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!res.ok) {
        throw new Error(`Discord API Fehler: ${res.status} ${res.statusText}`);
      }

      const dcUser = await res.json();
      const payload = {
        id: String(dcUser.id),
        username: dcUser.username,
        globalName: dcUser.global_name || dcUser.username,
        avatar: dcUser.avatar ? `https://cdn.discordapp.com/avatars/${dcUser.id}/${dcUser.avatar}.png` : null,
        email: dcUser.email || '',
      };

      if (this.currentUser && (!this.currentUser.discord || !this.currentUser.discord.connected)) {
        this.linkDiscord(this.currentUser.id, payload);
        if (typeof window !== 'undefined' && window.G?.ui?.toast) {
          window.G.ui.toast(`Discord-Konto (@${payload.username}) erfolgreich verknüpft!`, 4.0);
        }
      } else {
        await this.loginWithDiscord(payload);
        if (typeof window !== 'undefined' && window.G?.ui?.toast) {
          window.G.ui.toast(`Willkommen zurück, ${payload.globalName} (@${payload.username})!`, 4.0);
        }
      }
    } catch (e) {
      console.error('[Discord OAuth] Authentifizierung fehlgeschlagen:', e);
      if (typeof window !== 'undefined' && window.G?.ui?.toast) {
        window.G.ui.toast(`Discord-Anmeldung fehlgeschlagen: ${e.message}`, 4.0);
      }
    }
  }

  _loadUsers() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_USERS_KEY) : null;
      if (raw) {
        this.users = JSON.parse(raw);
        for (const u of this.users) {
          if (!u.discord) {
            u.discord = {
              connected: false,
              id: null,
              username: null,
              globalName: null,
              avatar: null,
              linkedAt: null,
            };
          }
          if (!Array.isArray(u.characters)) {
            u.characters = u.character ? [u.character] : [];
          }
          // Ensure first character matches u.character
          if (u.character && u.characters.length > 0) {
            u.characters[0] = { ...u.characters[0], ...u.character };
          }
          if (!Array.isArray(u.errors)) u.errors = [];
          if (!Array.isArray(u.cheatAttempts)) u.cheatAttempts = [];
          if (!Array.isArray(u.anomalies)) u.anomalies = [];
        }
      } else {
        this.users = [];
      }
    } catch (e) {
      console.warn('[AuthManager] Error loading users, resetting:', e);
      this.users = [];
    }
  }

  _saveUsers() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(this.users));
      }
    } catch (e) {
      console.error('[AuthManager] Failed saving users:', e);
    }
  }

  async _ensureDefaultAdmin() {
    let admin = this.users.find(u => u.username.toLowerCase() === 'admin');
    if (!admin) {
      const salt = generateSalt();
      const hash = await sha256Hex('admin' + salt);
      admin = {
        id: 'usr_admin_' + Date.now().toString(36),
        username: 'Admin',
        email: 'admin@emberwild.local',
        salt,
        passwordHash: hash,
        role: 'admin',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        playtimeHours: 12.0,
        discord: {
          connected: false,
          id: null,
          username: null,
          globalName: null,
          avatar: null,
          linkedAt: null,
        },
        character: {
          id: 'c_admin_primary',
          name: 'Hochfürst',
          cls: 'ironclad',
          level: 50,
          hp: 850,
          maxHp: 850,
          gold: 50000,
          essence: 12500,
          materials: { scrap: 500, dust: 350, embers: 120 },
          potions: 10,
          scrolls: 10,
          inventory: [],
          equipment: {},
          quests: {},
          stats: { kills: 1420, deaths: 0, playtime: 12.0 },
        },
        characters: [{
          id: 'c_admin_primary',
          name: 'Hochfürst',
          cls: 'ironclad',
          level: 50,
          hp: 850,
          maxHp: 850,
          gold: 50000,
          essence: 12500,
          materials: { scrap: 500, dust: 350, embers: 120 },
          potions: 10,
          scrolls: 10,
          inventory: [],
          equipment: {},
          quests: {},
          stats: { kills: 1420, deaths: 0, playtime: 12.0 },
        }],
        permissions: {
          canBuild: true,
          canUseDesigner: true,
          canAccessAdmin: true,
          canFastTravel: true,
          canTameAnimals: true,
          canSpawnItems: true,
        },
        warnings: [],
        errors: [],
        cheatAttempts: [],
        anomalies: [],
        banReason: null,
      };
      this.users.unshift(admin);
      this._saveUsers();
    }
  }

  _restoreSession() {
    try {
      const sess = (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_SESSION_KEY) : null)
                || (typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_SESSION_KEY) : null);
      if (sess) {
        const parsed = JSON.parse(sess);
        const matched = this.users.find(u => u.id === parsed.id);
        if (matched && matched.status !== 'banned') {
          this.currentUser = matched;
          return;
        }
      }
      // If a user with connected Discord exists in this browser, restore that account seamlessly
      const discordUser = this.users.find(u => u.discord && u.discord.connected && u.status !== 'banned');
      if (discordUser) {
        this.currentUser = discordUser;
        return;
      }
    } catch (e) {
      console.warn('[AuthManager] Failed to restore session:', e);
    }
    // No saved session: Start as guest (not logged in)
    this.currentUser = null;
  }

  _saveSession() {
    try {
      if (this.currentUser) {
        const payload = JSON.stringify({
          id: this.currentUser.id,
          username: this.currentUser.username,
          role: this.currentUser.role,
        });
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(STORAGE_SESSION_KEY, payload);
        if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_SESSION_KEY, payload);
      } else {
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(STORAGE_SESSION_KEY);
        if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_SESSION_KEY);
      }
    } catch (e) {
      console.warn('[AuthManager] Error saving session:', e);
    }
    this._notifyListeners();
  }

  onAuthStateChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  _notifyListeners() {
    for (const cb of this.listeners) {
      try {
        cb(this.currentUser);
      } catch (e) {
        console.error('[AuthManager] Listener error:', e);
      }
    }
  }

  getCurrentUser() {
    return this.currentUser;
  }

  isAuthenticated() {
    return !!this.currentUser && this.currentUser.status !== 'banned';
  }

  isAdmin() {
    if (!this.currentUser) return false;
    return this.currentUser.role === 'admin' || !!this.currentUser.permissions?.canAccessAdmin;
  }

  isEditor() {
    if (!this.currentUser) return false;
    return (
      this.currentUser.role === 'editor' ||
      this.currentUser.role === 'admin' ||
      !!this.currentUser.permissions?.canEditOfficialBlueprints ||
      !!this.currentUser.permissions?.canManageCatalogue
    );
  }

  hasPermission(permKey) {
    if (!this.currentUser) return false;
    if (this.currentUser.role === 'admin') return true;
    return !!this.currentUser.permissions?.[permKey];
  }

  async login(username, password) {
    const trimmed = (username || '').trim();
    if (!trimmed) throw new Error('Benutzername darf nicht leer sein.');
    if (!password) throw new Error('Kennwort darf nicht leer sein.');

    const user = this.users.find(u => u.username.toLowerCase() === trimmed.toLowerCase());
    if (!user) {
      throw new Error('Benutzer nicht gefunden.');
    }

    if (user.status === 'banned') {
      throw new Error(`Dieses Reichskonto ist verbannt! Grund: ${user.banReason || 'Verstoß gegen die Reichsordnung.'}`);
    }

    const testHash = await sha256Hex(password + (user.salt || ''));
    if (user.passwordHash && user.passwordHash !== testHash) {
      throw new Error('Falsches Kennwort eingegeben.');
    }

    user.lastLogin = new Date().toISOString();
    this._saveUsers();

    this.currentUser = user;
    this._saveSession();
    if (typeof window !== 'undefined' && window.G?.events?.emit) {
      window.G.events.emit('auth:login', { user });
    }
    return user;
  }

  async register(username, password, opts = {}) {
    const trimmed = (username || '').trim();
    if (!trimmed || trimmed.length < 3) {
      throw new Error('Der Benutzername muss mindestens 3 Zeichen lang sein.');
    }
    if (!password || password.length < 4) {
      throw new Error('Das Kennwort muss mindestens 4 Zeichen lang sein.');
    }

    const existing = this.users.find(u => u.username.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      throw new Error(`Ein Benutzer mit dem Namen "${trimmed}" existiert bereits.`);
    }

    const salt = generateSalt();
    const hash = await sha256Hex(password + salt);
    const role = opts.role || 'player';

    const newUser = {
      id: 'usr_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4),
      username: trimmed,
      email: opts.email || '',
      salt,
      passwordHash: hash,
      role: role,
      status: 'active',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      playtimeHours: 0.1,
      character: {
        id: 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4),
        name: opts.characterName || trimmed,
        cls: opts.cls || 'ironclad',
        level: 1,
        hp: 120,
        maxHp: 120,
        gold: 100,
        essence: 0,
        materials: { scrap: 20, dust: 5, embers: 0 },
        potions: 3,
        scrolls: 3,
        inventory: [],
        equipment: {},
        quests: {},
        stats: { kills: 0, deaths: 0, playtime: 0 },
      },
      characters: [{
        id: 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4),
        name: opts.characterName || trimmed,
        cls: opts.cls || 'ironclad',
        level: 1,
        hp: 120,
        maxHp: 120,
        gold: 100,
        essence: 0,
        materials: { scrap: 20, dust: 5, embers: 0 },
        potions: 3,
        scrolls: 3,
        inventory: [],
        equipment: {},
        quests: {},
        stats: { kills: 0, deaths: 0, playtime: 0 },
      }],
      permissions: {
        canBuild: role === 'admin' || role === 'builder' || role === 'editor',
        canUseDesigner: role === 'admin' || role === 'builder' || role === 'editor',
        canEditOfficialBlueprints: role === 'admin' || role === 'editor',
        canAccessAdmin: role === 'admin' || role === 'editor',
        canManageCatalogue: role === 'admin' || role === 'editor',
        canFastTravel: true,
        canTameAnimals: true,
        canSpawnItems: role === 'admin',
      },
      discord: opts.discord || {
        connected: false,
        id: null,
        username: null,
        globalName: null,
        avatar: null,
        linkedAt: null,
      },
      warnings: [],
      errors: [],
      cheatAttempts: [],
      anomalies: [],
      banReason: null,
    };

    this.users.push(newUser);
    this._saveUsers();

    this.currentUser = newUser;
    this._saveSession();
    if (typeof window !== 'undefined' && window.G?.events?.emit) {
      window.G.events.emit('auth:register', { user: newUser });
    }
    return newUser;
  }

  logout() {
    this.currentUser = null;
    this._saveSession();
  }

  // --- Discord Integration APIs ---
  linkDiscord(userId, discordData) {
    const user = this.getUserById(userId);
    if (!user) throw new Error('Benutzer nicht gefunden.');
    if (!discordData || !discordData.id) throw new Error('Ungültige Discord-Daten.');

    const discordId = String(discordData.id);

    // If another account currently holds this Discord ID, disconnect it so re-linking is seamless
    for (const other of this.users) {
      if (other.id !== userId && other.discord && other.discord.id === discordId) {
        other.discord = {
          connected: false,
          id: null,
          username: null,
          globalName: null,
          avatar: null,
          linkedAt: null,
        };
      }
    }

    user.discord = {
      connected: true,
      id: discordId,
      username: discordData.username || 'DiscordUser',
      globalName: discordData.globalName || discordData.username || 'DiscordUser',
      avatar: discordData.avatar || null,
      linkedAt: new Date().toISOString(),
    };

    this._adoptExistingLocalSavegames(discordId);

    this._saveUsers();
    if (this.currentUser && this.currentUser.id === userId) {
      this.currentUser = user;
    }
    this._saveSession();
    this._notifyListeners();
    if (typeof window !== 'undefined' && window.G?.events?.emit) {
      window.G.events.emit('auth:linked', { user });
    }
    if (typeof window !== 'undefined' && window.G?.ui?.title?._buildMenu) {
      window.G.ui.title._buildMenu();
    }
    return user;
  }

  _adoptExistingLocalSavegames(discordId) {
    if (!discordId) return;
    try {
      const saveSys = (typeof window !== 'undefined' && window.G?.save) ? window.G.save : null;
      if (saveSys && Array.isArray(saveSys.data?.characters)) {
        let transferred = 0;
        let lastChar = null;
        for (const c of saveSys.data.characters) {
          // Adopt if not yet bound to any discordId
          if (!c.discordId) {
            c.discordId = String(discordId);
            transferred++;
            lastChar = c;
          }
        }
        if (transferred > 0) {
          console.log(`[Save Migration] ${transferred} existierende(r) Spielstand/Spielstände erfolgreich an Discord-ID ${discordId} gebunden.`);
          if (lastChar && (!saveSys.data.lastCharId || !saveSys.characters.some(x => x.id === saveSys.data.lastCharId))) {
            saveSys.data.lastCharId = lastChar.id;
          }
          saveSys.persist?.();
        }
      }
    } catch (e) {
      console.warn('[Save Migration] Error migrating savegames:', e);
    }
  }

  unlinkDiscord(userId) {
    const user = this.getUserById(userId);
    if (!user) throw new Error('Benutzer nicht gefunden.');

    // Note: Discord-bound savegames remain intact under their discordId in storage!
    user.discord = {
      connected: false,
      id: null,
      username: null,
      globalName: null,
      avatar: null,
      linkedAt: null,
    };

    this._saveUsers();
    if (this.currentUser && this.currentUser.id === userId) {
      this.currentUser = user;
    }
    this._saveSession();
    this._notifyListeners();
    return user;
  }

  async loginWithDiscord(discordData) {
    if (!discordData || !discordData.id) throw new Error('Ungültige Discord-Daten.');
    const discordId = String(discordData.id);

    // 1. Search for existing account with this discord.id
    let user = this.users.find(u => u.discord && u.discord.connected && u.discord.id === discordId);

    if (user) {
      if (user.status === 'banned') {
        throw new Error(`Dieses Discord-Konto ist gesperrt! Grund: ${user.banReason || 'Regelverstoß'}`);
      }
      user.lastLogin = new Date().toISOString();
      user.discord.username = discordData.username || user.discord.username;
      user.discord.globalName = discordData.globalName || user.discord.globalName;
      if (discordData.avatar) user.discord.avatar = discordData.avatar;
      this._saveUsers();

      this._adoptExistingLocalSavegames(discordId);
      this.currentUser = user;
      this._saveSession();
      if (typeof window !== 'undefined' && window.G?.events?.emit) {
        window.G.events.emit('auth:login', { user });
      }
      if (typeof window !== 'undefined' && window.G?.ui?.title?._buildMenu) {
        window.G.ui.title._buildMenu();
      }
      return user;
    }

    // 2. If currently logged in as a guest or email user without Discord, link it directly
    if (this.currentUser && (!this.currentUser.discord || !this.currentUser.discord.connected)) {
      return this.linkDiscord(this.currentUser.id, discordData);
    }

    // 3. Otherwise create a brand new account for this Discord user
    const username = (discordData.globalName || discordData.username || ('Discord_' + discordId.slice(-4))).trim();
    const email = discordData.email || '';
    const salt = generateSalt();
    const randomPass = generateSalt(24);
    const hash = await sha256Hex(randomPass + salt);

    const isOwner = (this.users.length === 0 || this.users.every(u => !u.discord?.connected));

    const newUser = {
      id: 'usr_dc_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 4),
      username: this._makeUniqueUsername(username),
      email: email,
      salt,
      passwordHash: hash,
      role: isOwner ? 'admin' : 'player',
      status: 'active',
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      playtimeHours: 0.1,
      discord: {
        connected: true,
        id: discordId,
        username: discordData.username || 'DiscordUser',
        globalName: discordData.globalName || discordData.username || 'DiscordUser',
        avatar: discordData.avatar || null,
        linkedAt: new Date().toISOString(),
      },
      character: {
        name: username,
        cls: 'ironclad',
        level: 1,
        hp: 120,
        maxHp: 120,
        gold: 100,
        essence: 0,
      },
      permissions: {
        canBuild: true,
        canUseDesigner: true,
        canAccessAdmin: isOwner,
        canFastTravel: true,
        canTameAnimals: true,
        canSpawnItems: isOwner,
      },
      warnings: [],
      banReason: null,
    };

    this.users.push(newUser);
    this._adoptExistingLocalSavegames(discordId);
    this._saveUsers();

    this.currentUser = newUser;
    this._saveSession();
    if (typeof window !== 'undefined' && window.G?.events?.emit) {
      window.G.events.emit('auth:register', { user: newUser });
    }
    if (typeof window !== 'undefined' && window.G?.ui?.title?._buildMenu) {
      window.G.ui.title._buildMenu();
    }
    return newUser;
  }

  _makeUniqueUsername(base) {
    let name = base;
    let counter = 1;
    while (this.users.some(u => u.username.toLowerCase() === name.toLowerCase())) {
      name = `${base}_${counter++}`;
    }
    return name;
  }

  // --- Administrative User Mutation APIs ---
  getAllUsers() {
    return [...this.users];
  }

  getUserById(id) {
    return this.users.find(u => u.id === id) || null;
  }

  updateUser(id, updates = {}) {
    const idx = this.users.findIndex(u => u.id === id);
    if (idx === -1) return null;

    const u = this.users[idx];
    if (updates.role !== undefined) u.role = updates.role;
    if (updates.status !== undefined) u.status = updates.status;
    if (updates.email !== undefined) u.email = updates.email;
    if (updates.banReason !== undefined) u.banReason = updates.banReason;

    if (updates.permissions) {
      u.permissions = { ...u.permissions, ...updates.permissions };
    }

    if (updates.character) {
      u.character = { ...u.character, ...updates.character };
    }

    this._saveUsers();

    // If updated user is currently logged in, sync session or handle ban
    if (this.currentUser && this.currentUser.id === id) {
      if (u.status === 'banned') {
        this.logout();
      } else {
        this.currentUser = u;
        this._notifyListeners();
      }
    }

    return u;
  }

  async setUserPassword(id, newPassword) {
    const user = this.getUserById(id);
    if (!user) throw new Error('Benutzer nicht gefunden.');
    const salt = generateSalt();
    const hash = await sha256Hex(newPassword + salt);
    user.salt = salt;
    user.passwordHash = hash;
    this._saveUsers();
    return true;
  }

  addWarning(id, reason, issuer = 'Admin') {
    const user = this.getUserById(id);
    if (!user) return false;
    if (!user.warnings) user.warnings = [];
    user.warnings.push({
      id: 'warn_' + Date.now().toString(36),
      reason: reason || 'Regelverstoß',
      issuer: issuer,
      timestamp: new Date().toISOString(),
    });
    if (user.status === 'active') {
      user.status = 'warned';
    }
    this._saveUsers();
    this._notifyListeners();
    return true;
  }

  setBan(id, isBanned, reason = '') {
    const user = this.getUserById(id);
    if (!user) return false;
    user.status = isBanned ? 'banned' : 'active';
    user.banReason = isBanned ? (reason || 'Dauerhafter Ausschluss') : null;
    this._saveUsers();

    if (isBanned && this.currentUser && this.currentUser.id === id) {
      this.logout();
    } else {
      this._notifyListeners();
    }
    return true;
  }

  deleteUser(id) {
    const idx = this.users.findIndex(u => u.id === id);
    if (idx === -1) return false;
    const deleted = this.users.splice(idx, 1)[0];
    this._saveUsers();

    if (this.currentUser && this.currentUser.id === id) {
      this.logout();
    }
    return true;
  }

  getUserCharacters(userId) {
    const user = this.getUserById(userId);
    if (!user) return [];
    if (!Array.isArray(user.characters)) {
      user.characters = user.character ? [user.character] : [];
    }

    try {
      const saveSys = (typeof window !== 'undefined' && window.G?.save) ? window.G.save : null;
      if (saveSys && Array.isArray(saveSys.data?.characters)) {
        for (const sc of saveSys.data.characters) {
          const matchDiscord = user.discord?.id && String(sc.discordId) === String(user.discord.id);
          const matchUser = sc.userId && sc.userId === user.id;
          const matchName = user.characters.some(c => c.name === sc.name || c.id === sc.id);
          if (matchDiscord || matchUser || matchName) {
            const existingIdx = user.characters.findIndex(c => c.id === sc.id || c.name === sc.name);
            if (existingIdx !== -1) {
              user.characters[existingIdx] = { ...user.characters[existingIdx], ...sc };
            } else {
              user.characters.push(sc);
            }
          }
        }
      }
    } catch (e) {
      console.warn('[AuthManager] Error syncing savegame characters:', e);
    }

    for (const c of user.characters) {
      if (!c.id) c.id = 'c_' + Math.random().toString(36).substr(2, 9);
      if (!c.materials) c.materials = { scrap: 0, dust: 0, embers: 0 };
      if (!Array.isArray(c.inventory)) c.inventory = [];
      if (!c.equipment || typeof c.equipment !== 'object') c.equipment = {};
      if (!c.quests || typeof c.quests !== 'object') c.quests = {};
      if (!c.stats || typeof c.stats !== 'object') c.stats = { kills: 0, deaths: 0, playtime: 0 };
    }

    return user.characters;
  }

  saveUserCharacter(userId, charData) {
    const user = this.getUserById(userId);
    if (!user || !charData) return false;

    if (!Array.isArray(user.characters)) user.characters = [];
    const idx = user.characters.findIndex(c => c.id === charData.id || c.name === charData.name);
    if (idx !== -1) {
      user.characters[idx] = { ...user.characters[idx], ...charData };
    } else {
      user.characters.push(charData);
    }

    if (!user.character || user.character.id === charData.id || idx === 0) {
      user.character = { ...user.character, ...charData };
    }

    this._saveUsers();

    try {
      const saveSys = (typeof window !== 'undefined' && window.G?.save) ? window.G.save : null;
      if (saveSys && Array.isArray(saveSys.data?.characters)) {
        const scIdx = saveSys.data.characters.findIndex(c => c.id === charData.id || c.name === charData.name);
        if (scIdx !== -1) {
          saveSys.data.characters[scIdx] = { ...saveSys.data.characters[scIdx], ...charData };
        } else {
          saveSys.data.characters.push({ ...charData, discordId: user.discord?.id || null, userId: user.id });
        }
        saveSys.write?.('admin_edit');
      }

      const G = (typeof window !== 'undefined' && window.G) ? window.G : null;
      if (G && G.character && (G.character.id === charData.id || G.character.name === charData.name)) {
        Object.assign(G.character, charData);
        if (G.player) {
          if (charData.hp !== undefined) G.player.hp = charData.hp;
          if (charData.maxHp !== undefined) G.player.maxHp = charData.maxHp;
          if (charData.speed !== undefined) G.player.speed = charData.speed;
        }
        G.events?.emit?.('inventory:changed', { reason: 'admin_edit' });
        G.events?.emit?.('gold:changed', { gold: charData.gold || 0 });
        G.events?.emit?.('quest:updated', {});
      }
    } catch (e) {
      console.warn('[AuthManager] SaveSystem sync error:', e);
    }

    return true;
  }

  createCharacterForUser(userId, cls = 'ironclad', name = 'Neuer Held') {
    const user = this.getUserById(userId);
    if (!user) return null;

    const newChar = {
      id: 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5),
      name: String(name).trim() || 'Wanderer',
      cls: cls || 'ironclad',
      level: 1,
      xp: 0,
      hp: 120,
      maxHp: 120,
      gold: 250,
      essence: 0,
      materials: { scrap: 30, dust: 10, embers: 0 },
      potions: 3,
      scrolls: 3,
      difficulty: 'normal',
      inventory: [],
      equipment: {},
      quests: {},
      stats: { kills: 0, deaths: 0, playtime: 0 },
      unlocks: { v: 2, granted: {}, all: false },
      created: Date.now(),
      updated: Date.now(),
    };

    if (!Array.isArray(user.characters)) user.characters = [];
    user.characters.push(newChar);
    this._saveUsers();

    try {
      const saveSys = (typeof window !== 'undefined' && window.G?.save) ? window.G.save : null;
      if (saveSys && Array.isArray(saveSys.data?.characters)) {
        saveSys.data.characters.push({ ...newChar, discordId: user.discord?.id || null, userId: user.id });
        saveSys.write?.('admin_new_char');
      }
    } catch (e) {
      console.warn('[AuthManager] SaveSystem char creation error:', e);
    }

    return newChar;
  }

  deleteCharacterForUser(userId, charId) {
    const user = this.getUserById(userId);
    if (!user || !Array.isArray(user.characters)) return false;

    user.characters = user.characters.filter(c => c.id !== charId);
    if (user.character?.id === charId) {
      user.character = user.characters[0] || null;
    }
    this._saveUsers();

    try {
      const saveSys = (typeof window !== 'undefined' && window.G?.save) ? window.G.save : null;
      if (saveSys && Array.isArray(saveSys.data?.characters)) {
        saveSys.data.characters = saveSys.data.characters.filter(c => c.id !== charId);
        saveSys.write?.('admin_delete_char');
      }
    } catch (e) {
      console.warn('[AuthManager] SaveSystem delete char error:', e);
    }

    return true;
  }

  logUserError(userId, errorData = {}) {
    const user = this.getUserById(userId);
    if (!user) return false;
    if (!Array.isArray(user.errors)) user.errors = [];
    user.errors.unshift({
      id: 'err_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 3),
      timestamp: new Date().toISOString(),
      type: errorData.type || 'RuntimeError',
      message: errorData.message || 'Unbekannter Fehler',
      stack: errorData.stack || null,
      area: errorData.area || 'unknown',
      source: errorData.source || 'client',
    });
    if (user.errors.length > 50) user.errors.length = 50;
    this._saveUsers();
    return true;
  }

  logCheatAttempt(userId, cheatData = {}) {
    const user = this.getUserById(userId);
    if (!user) return false;
    if (!Array.isArray(user.cheatAttempts)) user.cheatAttempts = [];
    user.cheatAttempts.unshift({
      id: 'cheat_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 3),
      timestamp: new Date().toISOString(),
      type: cheatData.type || 'anomaly',
      severity: cheatData.severity || 'MEDIUM',
      description: cheatData.description || 'Auffälliges Spielverhalten detektiert',
      details: cheatData.details || {},
    });
    if (user.cheatAttempts.length > 50) user.cheatAttempts.length = 50;
    this._saveUsers();
    return true;
  }

  logAnomaly(userId, anomalyData = {}) {
    const user = this.getUserById(userId);
    if (!user) return false;
    if (!Array.isArray(user.anomalies)) user.anomalies = [];
    user.anomalies.unshift({
      id: 'anom_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 3),
      timestamp: new Date().toISOString(),
      type: anomalyData.type || 'telemetry',
      note: anomalyData.note || 'Auffälligkeit registriert',
      flag: anomalyData.flag || null,
    });
    if (user.anomalies.length > 50) user.anomalies.length = 50;
    this._saveUsers();
    return true;
  }

  clearSecurityLogs(userId) {
    const user = this.getUserById(userId);
    if (!user) return false;
    user.errors = [];
    user.cheatAttempts = [];
    user.anomalies = [];
    this._saveUsers();
    return true;
  }
}

// Singleton pattern resilient against differing module import specifiers/query strings
const _globalAuth = (typeof globalThis !== 'undefined' && globalThis.__EMBERWILD_AUTH_MANAGER__)
                 || (typeof window !== 'undefined' && window.__EMBERWILD_AUTH_MANAGER__);

export const authManager = _globalAuth || (() => {
  const instance = new AuthManager();
  if (typeof globalThis !== 'undefined') globalThis.__EMBERWILD_AUTH_MANAGER__ = instance;
  if (typeof window !== 'undefined') window.__EMBERWILD_AUTH_MANAGER__ = instance;
  return instance;
})();


