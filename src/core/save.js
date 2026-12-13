// Save system: localStorage 'emberwild.v1' & IndexedDB (ARCHITECTURE §16). Multiple characters + shared stash.
// Systems contribute their state through writers: G.save.addWriter((char, data) => { char.foo = ... }).
import { G } from './G.js';
import { idbStorage } from './idbStorage.js';

import { SAVE_KEY } from './storageKeys.js';
export { SAVE_KEY };
export const IDB_SAVE_KEY = 'emberwild_save_v1';
export const SAVE_VERSION = 1;
const AUTOSAVE_INTERVAL = 30;
const RESETS_BEFORE = Date.UTC(2026, 11, 9);      // ältere Helden brauchen die Rücksetzungen in migrate()

export const CLASSES = ['ironclad', 'hexweaver', 'gravecaller'];

function emptyData() {
  return { version: SAVE_VERSION, characters: [], stash: { tabs: [[], [], [], []] }, lastCharId: null };
}

/** Full character record with every field of the schema (most are filled by later systems). */
export function makeCharacter(cls, name, opts = {}) {
  const id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  return {
    id,
    name: String(name || 'Wanderer').slice(0, 20),
    cls: CLASSES.includes(cls) ? cls : 'ironclad',
    level: 1,
    xp: 0,
    gold: 0,
    materials: { scrap: 0, dust: 0, embers: 0 },
    inventory: [],                 // [{item, x, y}]
    equipment: {},                 // {slot: item}
    bar: [null, null, null, null, null, null],
    talents: {},                   // {nodeId: rank}
    quests: {},
    waypoints: [],
    difficulty: 'normal',
    unlockedDifficulty: 'normal',
    location: { area: opts.area || 'greyfields', level: 1, x: null, z: null },
    potions: 3,
    manaPotions: 3,
    scrolls: 3,                    // town portal scrolls (G.economy; merchant sells more)
    unlockedBlueprints: [],        // unlocked building & structure blueprint IDs
    unlocks: { v: 2, granted: {}, all: false }, // core/unlocks.js (UNLOCK_VERSION)
    customBlueprints: [],          // Building Workshop custom blueprint documents
    stats: { kills: 0, deaths: 0, playtime: 0 },
    seed: opts.seed != null ? String(opts.seed) : String(Math.floor(Math.random() * 1e9)),
    discordId: opts.discordId || null, // Discord-Accountgebundene Zuordnung
    created: Date.now(),
    updated: Date.now(),
  };
}

export class SaveSystem {
  constructor() {
    this.data = emptyData();
    this.writers = [];
    this._timer = 0;
    this._lastWrite = 0;
    this.lastError = null;

    // Asynchronous debouncing queue
    this._debounceTimer = null;
    this._pendingSavePromise = null;
    this._pendingResolve = null;
    this._pendingReason = null;

    // Save metrics
    this.stats = {
      totalSaves: 0,
      lastSaveMs: 0,
      pending: false,
      quotaExceeded: false,
      storageBackend: 'dual',
      serverSyncStatus: 'idle', // 'idle' | 'syncing' | 'synced' | 'offline'
    };
  }

  /**
   * Synchronize active savegame state with the server if the user is authenticated.
   */
  async syncWithServer() {
    try {
      if (typeof fetch === 'undefined') return false;
      this.stats.serverSyncStatus = 'syncing';
      const res = await fetch('/api/savegame/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Vaelith-Request': '1',
        },
        body: JSON.stringify({ savegame: this.data }),
      });
      if (res.ok) {
        this.stats.serverSyncStatus = 'synced';
        G.events?.emit('save:cloud_synced', { ok: true });
        return true;
      }
      this.stats.serverSyncStatus = 'offline';
      return false;
    } catch (_) {
      this.stats.serverSyncStatus = 'offline';
      return false;
    }
  }

  /**
   * Pull server cloud savegame if it is newer or on a fresh device.
   */
  async hydrateFromServer() {
    try {
      if (typeof fetch === 'undefined') return false;
      const res = await fetch('/api/savegame/load', {
        headers: { 'X-Vaelith-Request': '1' },
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && data.exists && data.savegame) {
        const localUpdated = Math.max(0, ...(this.data.characters || []).map((c) => c.updated || 0));
        const serverUpdated = Math.max(0, ...(data.savegame.characters || []).map((c) => c.updated || 0));
        if (serverUpdated > localUpdated || (!localUpdated && data.savegame.characters.length > 0)) {
          console.log('[save] Hydrating verified cloud savegame from server...');
          this.data = this.migrate(data.savegame);
          this.persist();
          G.events?.emit('save:hydrated', { source: 'cloud' });
          return true;
        }
      }
      return false;
    } catch (e) {
      console.warn('[save] Server hydration check skipped:', e);
      return false;
    }
  }

  init() {
    this.load();
    this.hydrateFromIndexedDB();
    this.hydrateFromServer();
    G.events.on('area:enter', () => this.autosave('area'));
    G.events.on('player:levelup', () => this.autosave('levelup'));
    G.events.on('auth:login', () => {
      this.hydrateFromServer().then(() => this.syncWithServer());
    });
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        if (G.character && G.state !== 'menu') {
          this.write('unload', { immediate: true });
        }
      });
    }
  }

  /**
   * Asynchronously hydrate or recover fresher saves from IndexedDB (e.g. if localStorage was full).
   */
  async hydrateFromIndexedDB() {
    try {
      if (!idbStorage.isSupported) return;
      const idbData = await idbStorage.getItem(IDB_SAVE_KEY);
      if (idbData && typeof idbData === 'object' && Array.isArray(idbData.characters)) {
        const currentUpdated = Math.max(0, ...(this.data.characters || []).map((c) => c.updated || 0));
        const idbUpdated = Math.max(0, ...(idbData.characters || []).map((c) => c.updated || 0));
        if (idbUpdated > currentUpdated) {
          console.log('[save] Hydrating fresher savegame state from IndexedDB...');
          this.data = this.migrate(idbData);
          G.events.emit('save:hydrated', { source: 'indexeddb' });
        }
      }
    } catch (err) {
      console.warn('[save] IDB hydration check failed:', err);
    }
  }

  /** Read + migrate from localStorage. */
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.data = raw ? this.migrate(JSON.parse(raw)) : emptyData();
    } catch (e) {
      console.warn('[save] corrupt save ignored', e);
      this.data = emptyData();
    }
    return this.data;
  }

  /** Upgrade older save versions in place. */
  migrate(d) {
    if (!d || typeof d !== 'object') return emptyData();
    const base = emptyData();
    d.version = d.version || 1;
    d.characters = Array.isArray(d.characters) ? d.characters : [];
    d.stash = d.stash && Array.isArray(d.stash.tabs) ? d.stash : base.stash;
    // fill missing character fields from a template so new fields never crash old saves
    d.characters = d.characters.map((c) => {
      const t = makeCharacter(c.cls, c.name);
      const out = { ...t, ...c };
      out.materials = { ...t.materials, ...(c.materials || {}) };
      out.stats = { ...t.stats, ...(c.stats || {}) };
      out.location = { ...t.location, ...(c.location || {}) };
      if (out.manaPotions === undefined) out.manaPotions = 3;
      out.unlockedBlueprints = Array.isArray(c.unlockedBlueprints) ? c.unlockedBlueprints : [];
      out.customBlueprints = Array.isArray(c.customBlueprints) ? c.customBlueprints : [];

      // Die einmaligen Rücksetzungen gelten nur alten Helden. Früher trafen sie auch jeden neuen Helden beim ersten
      // Laden und löschten ihm den Questfortschritt.
      const fresh = (c.created || 0) >= RESETS_BEFORE;
      // One-time reset for bounty quests so players can experience the new 3D threat hunts fresh
      if (!fresh && !out.flags?._bounty_wolves_reset_v1) {
        if (!out.flags) out.flags = {};
        out.flags._bounty_wolves_reset_v1 = true;
        delete out.flags['alphaAshWolfSlain'];
        delete out.flags['alphaWolfSkullCollected'];
        delete out.flags['alphaWolfSkull'];
        if (out.quests && out.quests['bounty_wolves_hunger']) {
          delete out.quests['bounty_wolves_hunger'];
        }
        if (out.settlement?.defense?.threats?.['wolves_hunger']) {
          const w = out.settlement.defense.threats['wolves_hunger'];
          w.status = 'approaching';
          w.dangerLevel = 82;
          w.severity = 'critical';
          w.etaHours = 6;
        }
      }

      // One-time Global Quest System Lore & Engine Migration Reset (Phase 2.23)
      if (!fresh && !out.flags?._global_quest_lore_reset_v2) {
        if (!out.flags) out.flags = {};
        out.flags._global_quest_lore_reset_v2 = true;
        // Reset all quest states to start fresh with new lore, NPCs, and rewards
        out.quests = {};
      }

      return out;
    });
    d.version = SAVE_VERSION;
    return d;
  }

  hasCharacters() { return this.characters.length > 0; }

  get characters() {
    const all = Array.isArray(this.data?.characters) ? this.data.characters : [];
    const currentUser = G.auth?.getCurrentUser?.();
    if (currentUser?.discord?.connected && currentUser.discord.id) {
      // Discord-Accountgebunden: nur Charaktere dieses Discord-Accounts
      return all.filter((c) => c.discordId === currentUser.discord.id);
    }
    // Wenn kein Discord verbunden: ungebundene Charaktere
    return all.filter((c) => !c.discordId);
  }

  get allCharacters() {
    return Array.isArray(this.data?.characters) ? this.data.characters : [];
  }

  get stash() { return this.data.stash; }

  /** Most recently played character (or null). */
  lastCharacter() {
    const pool = this.characters;
    if (!pool.length) return null;
    return pool.find((c) => c.id === this.data.lastCharId) || pool[pool.length - 1] || null;
  }

  /** Create + register a new character (does not select it). */
  create(cls, name, opts = {}) {
    const currentUser = G.auth?.getCurrentUser?.();
    const finalOpts = { ...opts };
    if (currentUser?.discord?.connected && currentUser.discord.id) {
      finalOpts.discordId = currentUser.discord.id;
    }
    const c = makeCharacter(cls, name, finalOpts);
    this.data.characters.push(c);
    return c;
  }

  /** Make a character the active one (G.character). */
  select(id) {
    const c = this.data.characters.find((x) => x.id === id);
    if (!c) return null;
    G.character = c;
    this.data.lastCharId = c.id;
    return c;
  }

  remove(id) {
    this.data.characters = this.data.characters.filter((c) => c.id !== id);
    if (this.data.lastCharId === id) this.data.lastCharId = null;
    this.persist();
  }

  /** Register a function that writes system state into the character before saving. */
  addWriter(fn) {
    this.writers.push(fn);
    return () => { const i = this.writers.indexOf(fn); if (i >= 0) this.writers.splice(i, 1); };
  }

  _collectWriters() {
    const c = G.character;
    if (c) {
      for (const w of this.writers) {
        try { w(c, this.data); } catch (e) { console.error('[save] writer failed', e); }
      }
      c.updated = Date.now();
    }
  }

  /**
   * Persists game state.
   * By default, gameplay saves are debounced and asynchronous to eliminate frame freezes.
   * If `options.immediate` is true (e.g. beforeunload, crash protection), executes synchronously.
   * 
   * @param {string} [reason='manual']
   * @param {Object} [options]
   * @param {boolean} [options.immediate=false]
   * @returns {boolean|Promise<boolean>}
   */
  write(reason = 'manual', options = {}) {
    const isImmediate = options.immediate || reason === 'unload' || reason === 'gpu_context_loss';

    if (isImmediate) {
      if (this._debounceTimer) {
        clearTimeout(this._debounceTimer);
        this._debounceTimer = null;
      }
      this.stats.pending = false;
      this._collectWriters();
      this._lastWrite = performance.now();
      this._timer = 0;
      const ok = this.persist();
      if (this._pendingResolve) {
        this._pendingResolve(ok);
        this._pendingResolve = null;
        this._pendingSavePromise = null;
      }
      G.events.emit('save:written', { reason, ok });
      return ok;
    }

    // Debounced asynchronous execution for smooth 60 FPS gameplay
    return this.writeAsync(reason);
  }

  /**
   * Debounced asynchronous save queue. Coalesces rapid building/placement operations.
   * @param {string} [reason='gameplay']
   * @returns {Promise<boolean>}
   */
  writeAsync(reason = 'gameplay') {
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
    }
    this._pendingReason = reason;
    this.stats.pending = true;

    if (!this._pendingSavePromise) {
      this._pendingSavePromise = new Promise((resolve) => {
        this._pendingResolve = resolve;
      });
    }

    this._debounceTimer = setTimeout(() => {
      this._debounceTimer = null;
      this.stats.pending = false;
      const scheduledReason = this._pendingReason || 'gameplay';
      this._collectWriters();
      this._lastWrite = performance.now();
      this._timer = 0;
      const ok = this.persist();
      if (this._pendingResolve) {
        this._pendingResolve(ok);
        this._pendingResolve = null;
        this._pendingSavePromise = null;
      }
      G.events.emit('save:written', { reason: scheduledReason, ok });
    }, 250);

    return this._pendingSavePromise;
  }

  /**
   * Immediately flushes any pending debounced save task to disk.
   */
  flush() {
    if (this._debounceTimer) {
      return this.write(this._pendingReason || 'flush', { immediate: true });
    }
    return true;
  }

  persist() {
    const start = performance.now();
    let json = '';
    try {
      json = JSON.stringify(this.data);
    } catch (e) {
      this.lastError = e;
      console.error('[save] serialization error:', e);
      return false;
    }

    let localOk = false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVE_KEY, json);
        localOk = true;
      }
      this.lastError = null;
    } catch (e) {
      this.lastError = e;
      this.stats.quotaExceeded = true;
      console.warn('[save] localStorage quota exceeded or unavailable. Falling back to IndexedDB:', e);
    }

    // Mirror to IndexedDB asynchronously in the background (no main-thread blocking)
    if (idbStorage.isSupported) {
      idbStorage.setItem(IDB_SAVE_KEY, this.data).catch((err) => {
        console.warn('[save] IDB async persist warning:', err);
      });
    }

    // Async server sync throttled
    if (this._serverSyncTimer) clearTimeout(this._serverSyncTimer);
    this._serverSyncTimer = setTimeout(() => {
      this.syncWithServer().catch(() => {});
    }, 2000);

    const elapsed = performance.now() - start;
    this.stats.lastSaveMs = +elapsed.toFixed(2);
    this.stats.totalSaves++;

    return localOk || idbStorage.isSupported;
  }

  /** Throttled save used by gameplay hooks (area change, level up, transactions). */
  autosave(reason = 'auto') {
    if (!G.character) return false;
    if (performance.now() - this._lastWrite < 1500 && reason !== 'force') return false;
    return this.write(reason);
  }

  /** Autosave timer + playtime (real time, only while playing). */
  update(realDt) {
    if (!G.character || G.state !== 'playing') return;
    G.character.stats.playtime += realDt;
    this._timer += realDt;
    if (this._timer >= AUTOSAVE_INTERVAL) this.autosave('interval');
  }
}
