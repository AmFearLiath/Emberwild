// Browser storage keys used by Emberwild, plus a one-time migration from the old ASHFALL keys.
//
// Older builds stored the save under 'ashfall.v1' and the settings under 'ashfall.settings'.
// On first load the data is copied to the Emberwild keys. The old entries are left untouched as a
// fallback copy; nothing reads them afterwards.

export const SAVE_KEY = 'emberwild.v1';
export const SETTINGS_KEY = 'emberwild.settings';

const LEGACY_KEYS = [
  ['ashfall.v1', SAVE_KEY],
  ['ashfall.settings', SETTINGS_KEY],
];

export function migrateLegacyStorageKeys() {
  if (typeof localStorage === 'undefined') return;
  for (const [oldKey, newKey] of LEGACY_KEYS) {
    try {
      if (localStorage.getItem(newKey) !== null) continue;
      const legacy = localStorage.getItem(oldKey);
      if (legacy !== null) localStorage.setItem(newKey, legacy);
    } catch (e) {
      /* storage blocked or full: the game falls back to defaults */
    }
  }
}

// Runs once, when the first module that needs a storage key is loaded.
migrateLegacyStorageKeys();
