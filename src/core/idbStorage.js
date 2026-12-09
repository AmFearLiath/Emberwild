// ============================================================================
// EMBERENGINE CLEAN-ROOM STORAGE — ASYNC INDEXED-DB ADAPTER
// ----------------------------------------------------------------------------
// Provides high-capacity asynchronous persistence without blocking the main
// render thread. Bypasses the 5MB browser quota limits of localStorage.
// ============================================================================

const DB_NAME = 'emberwild_engine_db';
const DB_VERSION = 1;
const STORE_NAME = 'savegame_store';

class IDBStorage {
  constructor() {
    this._dbPromise = null;
    this.isSupported = typeof indexedDB !== 'undefined';
  }

  /**
   * Opens or retrieves the IndexedDB connection singleton.
   * @returns {Promise<IDBDatabase|null>}
   */
  async getDB() {
    if (!this.isSupported) return null;
    if (this._dbPromise) return this._dbPromise;

    this._dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };

        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          console.warn('[EmberEngine:IDB] Could not open IndexedDB:', req.error);
          resolve(null);
        };
      } catch (err) {
        console.warn('[EmberEngine:IDB] IndexedDB initialization failed:', err);
        resolve(null);
      }
    });

    return this._dbPromise;
  }

  /**
   * Stores a key-value pair asynchronously.
   * @param {string} key
   * @param {any} value
   * @returns {Promise<boolean>}
   */
  async setItem(key, value) {
    const db = await this.getDB();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(value, key);

        req.onsuccess = () => resolve(true);
        req.onerror = () => {
          console.warn('[EmberEngine:IDB] Put error:', req.error);
          resolve(false);
        };
      } catch (err) {
        console.warn('[EmberEngine:IDB] setItem exception:', err);
        resolve(false);
      }
    });
  }

  /**
   * Retrieves a value asynchronously.
   * @param {string} key
   * @returns {Promise<any|null>}
   */
  async getItem(key) {
    const db = await this.getDB();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);

        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => {
          console.warn('[EmberEngine:IDB] Get error:', req.error);
          resolve(null);
        };
      } catch (err) {
        console.warn('[EmberEngine:IDB] getItem exception:', err);
        resolve(null);
      }
    });
  }

  /**
   * Removes a key asynchronously.
   * @param {string} key
   * @returns {Promise<boolean>}
   */
  async removeItem(key) {
    const db = await this.getDB();
    if (!db) return false;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(key);

        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }
}

export const idbStorage = new IDBStorage();

