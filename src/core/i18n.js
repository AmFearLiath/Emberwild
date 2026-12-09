// Internationalization (i18n) Engine for Emberwild
// Provides fast, reactive, key-based translations with parameter interpolation,
// automatic fallback and event emission upon language change.
import { G } from './G.js';

class I18nSystem {
  constructor() {
    this.locale = 'de'; // Default to German
    this.fallback = 'en';
    this.dictionaries = {};
    this.loaded = false;
  }

  /** Register or extend a locale dictionary */
  register(locale, dict) {
    if (!this.dictionaries[locale]) {
      this.dictionaries[locale] = {};
    }
    this._deepMerge(this.dictionaries[locale], dict);
  }

  /** Set current active language ('de', 'en', ...) */
  setLocale(loc) {
    if (!loc || loc === this.locale) return;
    this.locale = loc;
    if (G.settings?.set) {
      G.settings.set('language', loc);
    }
    if (G.events?.emit) {
      G.events.emit('locale:changed', { locale: loc });
    }
    // Update HTML lang attribute
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = loc;
    }
  }

  /** Get active language */
  getLocale() {
    return this.locale;
  }

  /**
   * Translate a dotted key (e.g. 'ui.hud.potions') with optional interpolation params:
   * t('crisis.wave_status', { cur: 1, total: 3 })
   */
  t(key, params = null) {
    if (!key) return '';
    let val = this._resolve(this.locale, key);
    if (val === undefined && this.locale !== this.fallback) {
      val = this._resolve(this.fallback, key);
    }
    if (val === undefined) {
      return typeof params === 'string' ? params : undefined;
    }

    if (params && typeof params === 'object' && typeof val === 'string') {
      return val.replace(/\{(\w+)\}/g, (match, paramKey) => {
        return params[paramKey] !== undefined ? params[paramKey] : match;
      });
    }
    return val;
  }

  _resolve(locale, key) {
    const dict = this.dictionaries[locale];
    if (!dict) return undefined;
    const parts = key.split('.');
    let cur = dict;
    for (const part of parts) {
      if (cur == null || typeof cur !== 'object') return undefined;
      cur = cur[part];
    }
    return cur;
  }

  _deepMerge(target, source) {
    for (const k of Object.keys(source)) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k])) {
        if (!target[k]) target[k] = {};
        this._deepMerge(target[k], source[k]);
      } else {
        target[k] = source[k];
      }
    }
  }
}

export const i18n = new I18nSystem();

/** Global shorthand translation function */
export function t(key, params = null) {
  return i18n.t(key, params);
}

