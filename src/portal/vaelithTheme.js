/**
 * VAELITH – THE FRACTURED VEIL
 * Design Language System & Multi-Theme Engine
 * 
 * Supports dynamic real-time theme switching without page reload:
 * - The Veil (Default): Atmospheric, dark, mystical, turquoise resonance glow
 * - The Archive: Calm, scholarly, high legibility parchment/slate, editorial focus
 * - The Resonance: Energetic, ancient-futurist, cyber-mystic, turquoise/gold pulse
 * - The Ancient: Monolithic, archaic obsidian & dark bronze stone, minimal glow
 */

const STORAGE_THEME_KEY = 'vaelith_portal_theme_v1';
const STORAGE_SOUND_KEY = 'vaelith_portal_sound_v1';

export const THEMES = [
  {
    id: 'veil',
    name: 'The Veil',
    tagline: 'Atmosphärisch & Mystisch',
    desc: 'Obsidian, dunkle Bronze, antikes Gold und pulsierende Vaelith-Energie.',
  },
  {
    id: 'archive',
    name: 'The Archive',
    tagline: 'Gelehrt & Ruhig',
    desc: 'Hohe Lesbarkeit, archivarische Eleganz, klare Typografie für Forschung.',
  },
  {
    id: 'resonance',
    name: 'The Resonance',
    tagline: 'Dynamisch & Energetisch',
    desc: 'Intensives Vaelith-Geflecht, energetische Ströme und leuchtende Knoten.',
  },
  {
    id: 'ancient',
    name: 'The Ancient',
    tagline: 'Archaisch & Monumental',
    desc: 'Schwerer Basalt, verwitterte Bronze und monumentale Urwelt-Schwere.',
  },
];

class VaelithThemeEngine {
  constructor() {
    this.activeTheme = this._loadInitialTheme();
    this.soundEnabled = this._loadInitialSound();
    this.listeners = new Set();
  }

  _loadInitialTheme() {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(STORAGE_THEME_KEY);
        if (saved && THEMES.some(t => t.id === saved)) return saved;
      }
    } catch (e) {}
    return 'veil';
  }

  _loadInitialSound() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(STORAGE_SOUND_KEY) === '1';
      }
    } catch (e) {}
    return false;
  }

  init() {
    this.applyTheme(this.activeTheme);
  }

  applyTheme(themeId) {
    if (!THEMES.some(t => t.id === themeId)) themeId = 'veil';
    this.activeTheme = themeId;
    
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', themeId);
      // Remove any previous theme-* class
      document.documentElement.classList.remove('theme-veil', 'theme-archive', 'theme-resonance', 'theme-ancient');
      document.documentElement.classList.add(`theme-${themeId}`);
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_THEME_KEY, themeId);
      }
    } catch (e) {}

    this._notify();
  }

  toggleSound(enable = null) {
    if (enable === null) {
      this.soundEnabled = !this.soundEnabled;
    } else {
      this.soundEnabled = !!enable;
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_SOUND_KEY, this.soundEnabled ? '1' : '0');
      }
    } catch (e) {}

    this._notify();
    return this.soundEnabled;
  }

  getTheme() {
    return this.activeTheme;
  }

  isSoundEnabled() {
    return this.soundEnabled;
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  _notify() {
    for (const cb of this.listeners) {
      try { cb({ theme: this.activeTheme, sound: this.soundEnabled }); } catch (e) {}
    }
  }
}

export const vaelithTheme = new VaelithThemeEngine();

