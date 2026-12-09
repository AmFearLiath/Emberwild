/**
 * VAELITH – THE FRACTURED VEIL
 * Three-Tier Localization & Editorial Layer Engine (DE / EN + Extensible)
 *
 * Strictly separates:
 *  1. Game Localization (Original game texts & authoritative catalog data)
 *  2. Platform Localization (Website navigation, UI controls, system messages, auth)
 *  3. Editorial Localization (Rich world lore, region dossiers, historical essays & non-destructive archive annotations)
 *
 * Never overwrites original game catalog data. Provides deterministic fallback logic.
 */

import { SETTINGS_KEY as GAME_SETTINGS_KEY } from '../core/storageKeys.js'; // shared with src/core/settings.js (game language stays in sync)
const STORAGE_LANG_KEY = 'vaelith_portal_lang_v1';
const STORAGE_EDITORIAL_NOTES_KEY = 'vaelith_editorial_annotations_v1';

export const SUPPORTED_LANGUAGES = [
  { code: 'de', label: 'Deutsch', short: 'DE' },
  { code: 'en', label: 'English', short: 'EN' },
];

// ============================================================================
// TIER 2: PLATFORM LOCALIZATION (UI, Navigation, Controls, System States)
// ============================================================================
export const PLATFORM_DICT = {
  de: {
    'nav.awakening': 'The Awakening',
    'nav.awakening.sub': 'Ursprung & Enthüllung',
    'nav.world': 'The World',
    'nav.world.sub': 'Oberwelt · Unterwelt · Geflecht',
    'nav.archives': 'The Archives',
    'nav.archives.sub': 'Synchronisiertes Wissensarchiv',
    'nav.architect': 'The Architect',
    'nav.architect.sub': '3D-Bauplan-Studio',
    'nav.sanctuary': 'The Sanctuary',
    'nav.sanctuary.sub': 'Spielerportal & Chronik',
    'nav.launch_game': 'Spiel starten',
    'nav.launch_game.sub': 'Direkt ins Hauptmenü',
    'nav.admin': 'Administration',
    'nav.login': 'Anmelden',
    'nav.sound.off': 'Resonanz-Klang: Aus',
    'nav.sound.on': 'Resonanz-Klang: Aktiv',
    'nav.theme.label': 'Darstellung',
    'nav.skip_intro': 'Eröffnung überspringen',

    'theme.veil': 'The Veil',
    'theme.veil.desc': 'Atmosphärisch, mystisch und immersiv (Standard)',
    'theme.archive': 'The Archive',
    'theme.archive.desc': 'Ruhig, lesbar und informationsorientiert',
    'theme.resonance': 'The Resonance',
    'theme.resonance.desc': 'Dynamisch, technisch und energiebetont',
    'theme.ancient': 'The Ancient',
    'theme.ancient.desc': 'Archaisch, monumental und architektonisch',

    'common.search': 'Archiv durchsuchen (ID, Name, Lore, Herkunft)...',
    'common.all': 'Alle',
    'common.oberwelt': 'Oberwelt',
    'common.unterwelt': 'Unterwelt',
    'common.vaelith': 'Vaelith-Geflecht',
    'common.both_realms': 'Vereinte Reiche',
    'common.close': 'Schließen',
    'common.save': 'Speichern',
    'common.cancel': 'Abbrechen',
    'common.inspect': 'Untersuchen',
    'common.back_to_portal': 'Zurück zum Vaelith-Portal',

    'launch.modal.title': 'Eintritt nach Vaelith',
    'launch.modal.desc': 'Die 3D-Engine wird initialisiert und öffnet sich direkt im Hauptmenü des Spiels.',
    'launch.btn.confirm': 'Jetzt Hauptmenü öffnen',
    'launch.status.ready': 'Spiel-Engine bereit · Manuelle Startkontrolle aktiv',
    'launch.notice.no_autostart': 'Kein automatischer Spielstart: Du entscheidest jederzeit selbst, wann du die Welt betrittst.',

    'archives.title': 'The Archives — Das Große Wissensarchiv',
    'archives.subtitle': 'Echtzeit-Synchronisation mit den maßgeblichen Spieldatenbanken von Vaelith',
    'archives.sync_badge': 'Live-Spieldaten synchronisiert',
    'archives.cat.items': 'Gegenstände',
    'archives.cat.materials': 'Materialien',
    'archives.cat.equipment': 'Waffen & Rüstungen',
    'archives.cat.recipes': 'Rezepte',
    'archives.cat.quests': 'Quests & Chronik',
    'archives.cat.npcs': 'Kreaturen & NPCs',
    'archives.cat.skills': 'Fähigkeiten & Magie',
    'archives.cat.buildings': 'Gebäude & Bauteile',
    'archives.cat.buffs': 'Buffs & Effekte',
    'archives.editorial.title': 'Redaktionelle Archiv-Ergänzung (Editorial Layer)',
    'archives.editorial.hint': 'Ergänzt die Spieldaten um redaktionelle Hinweise, ohne die Originaldaten zu überschreiben.',
    'archives.editorial.add': 'Redaktionelle Notiz bearbeiten',

    'architect.title': 'The Architect — Monumentales 3D-Bauplan-Studio',
    'architect.subtitle': 'Konstruiere mehrstöckige Bauwerke für Ober- und Unterwelt mit magnetischem Snapping und Echtzeit-PBR-Materialien.',
    'architect.mode.demo': 'Öffentlicher Demo-Modus (Gast / Vorschau)',
    'architect.mode.full': 'Vollzugriff (Speichern & Synchronisieren berechtigt)',
    'architect.btn.launch_3d': 'Interaktives 3D-Studio öffnen',
    'architect.btn.inspect_bp': 'Im 3D-Studio öffnen',

    'sanctuary.title': 'The Sanctuary — Persönliches Spielerportal',
    'sanctuary.subtitle': 'Verwalte dein Vaelith-Konto, deine Discord-Verknüpfung, deine Helden und den kontrollierten Spielstart.',
    'sanctuary.guest.title': 'Verbinde deine Identität mit dem Geflecht',
    'sanctuary.guest.desc': 'Melde dich primär über Discord OAuth2 oder mit deinem Vaelith-Konto an, um deine Charaktere, Baupläne und Chronik-Fortschritte einzusehen.',
    'sanctuary.discord.connect': 'Mit Discord OAuth2 anmelden / verknüpfen',
    'sanctuary.discord.connected': 'Discord-Konto verknüpft',
    'sanctuary.discord.unlink': 'Verknüpfung trennen',
  },

  en: {
    'nav.awakening': 'The Awakening',
    'nav.awakening.sub': 'Origin & Revelation',
    'nav.world': 'The World',
    'nav.world.sub': 'Overworld · Underworld · The Weave',
    'nav.archives': 'The Archives',
    'nav.archives.sub': 'Synchronized Knowledge Codex',
    'nav.architect': 'The Architect',
    'nav.architect.sub': '3D Blueprint Studio',
    'nav.sanctuary': 'The Sanctuary',
    'nav.sanctuary.sub': 'Player Portal & Chronicle',
    'nav.launch_game': 'Enter Vaelith',
    'nav.launch_game.sub': 'Open Game Main Menu',
    'nav.admin': 'Administration',
    'nav.login': 'Sign In',
    'nav.sound.off': 'Resonance Audio: Off',
    'nav.sound.on': 'Resonance Audio: Active',
    'nav.theme.label': 'Theme',
    'nav.skip_intro': 'Skip Intro',

    'theme.veil': 'The Veil',
    'theme.veil.desc': 'Atmospheric, mystical and immersive (Default)',
    'theme.archive': 'The Archive',
    'theme.archive.desc': 'Calm, high-legibility and information-focused',
    'theme.resonance': 'The Resonance',
    'theme.resonance.desc': 'Dynamic, technical and energy-driven',
    'theme.ancient': 'The Ancient',
    'theme.ancient.desc': 'Archaic, monumental and architectural',

    'common.search': 'Search the Archives (ID, Name, Lore, Origin)...',
    'common.all': 'All',
    'common.oberwelt': 'Overworld',
    'common.unterwelt': 'Underworld',
    'common.vaelith': 'Vaelith Weave',
    'common.both_realms': 'United Realms',
    'common.close': 'Close',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.inspect': 'Inspect',
    'common.back_to_portal': 'Return to Vaelith Portal',

    'launch.modal.title': 'Entering Vaelith',
    'launch.modal.desc': 'Initializing the 3D engine and opening directly into the game Main Menu.',
    'launch.btn.confirm': 'Open Main Menu Now',
    'launch.status.ready': 'Game Engine Standby · Manual Launch Control Active',
    'launch.notice.no_autostart': 'No automatic game launch: You always decide when to enter the world.',

    'archives.title': 'The Archives — The Grand Knowledge Codex',
    'archives.subtitle': 'Real-time synchronization with the authoritative game databases of Vaelith',
    'archives.sync_badge': 'Live Game Data Synchronized',
    'archives.cat.items': 'Items',
    'archives.cat.materials': 'Materials',
    'archives.cat.equipment': 'Weapons & Armor',
    'archives.cat.recipes': 'Recipes',
    'archives.cat.quests': 'Quests & Chronicle',
    'archives.cat.npcs': 'Creatures & NPCs',
    'archives.cat.skills': 'Skills & Magic',
    'archives.cat.buildings': 'Buildings & Parts',
    'archives.cat.buffs': 'Buffs & Effects',
    'archives.editorial.title': 'Editorial Archive Annotation (Editorial Layer)',
    'archives.editorial.hint': 'Enriches game records with curator notes without overwriting original game data.',
    'archives.editorial.add': 'Edit Editorial Note',

    'architect.title': 'The Architect — Monumental 3D Blueprint Studio',
    'architect.subtitle': 'Construct multi-floor structures for the Overworld and Underworld with magnetic snapping and real-time PBR materials.',
    'architect.mode.demo': 'Public Demo Mode (Guest / Preview)',
    'architect.mode.full': 'Full Builder Access (Save & Sync Authorized)',
    'architect.btn.launch_3d': 'Launch Interactive 3D Studio',
    'architect.btn.inspect_bp': 'Open in 3D Studio',

    'sanctuary.title': 'The Sanctuary — Personal Player Portal',
    'sanctuary.subtitle': 'Manage your Vaelith account, Discord link, heroes, and user-controlled game launch.',
    'sanctuary.guest.title': 'Bind Your Identity to the Weave',
    'sanctuary.guest.desc': 'Sign in primarily via Discord OAuth2 or your Vaelith account to inspect your characters, blueprints, and chronicle progress.',
    'sanctuary.discord.connect': 'Sign in / Link with Discord OAuth2',
    'sanctuary.discord.connected': 'Discord Account Linked',
    'sanctuary.discord.unlink': 'Unlink Account',
  }
};

// ============================================================================
// TIER 3: EDITORIAL LOCALIZATION (World Lore, Dramaturgy, Regions, Timeline)
// ============================================================================
export const EDITORIAL_DICT = {
  de: {
    'hero.motto': 'Somewhere beneath the world, something remembers.',
    'hero.motto_sub': 'Irgendwo tief unter der Welt erinnert sich etwas.',
    'hero.title': 'VAELITH',
    'hero.subtitle': 'THE FRACTURED VEIL',
    'hero.lead': 'Zwei Zivilisationen, getrennt durch eine vergessene Katastrophe. Ein weltumspannendes energetisches Geflecht, das unter der Erde pulsiert. Und ein Erbe aus beiden Welten, geschaffen, um wiederherzustellen, was Jahrhunderte des Schweigens getrennt haben.',
    'hero.cta.explore': 'Die Welt enthüllen',
    'hero.cta.enter_game': 'Spiel starten (Hauptmenü)',
    'hero.cta.archives': 'Das Wissensarchiv öffnen',

    'awakening.prologue.label': 'PROLOG · DIE GEBROCHENE SCHWELLE',
    'awakening.prologue.title': 'Keine Legende von Gut gegen Böse. Eine Chronik zweier Welten, die einander brauchen.',
    'awakening.prologue.body1': 'Über Jahrhunderte hinweg entwickelten sich die Oberwelt und die Unterwelt getrennt voneinander. An der Oberfläche blühten Königreiche, Wälder, Landwirtschaft und natürliche Magie. Tief unter dem Fels errichtete eine zweite Zivilisation monumentale Kuppelstädte, angetrieben von Kristalltechnologie und energetischer Alchemie.',
    'awakening.prologue.body2': 'Beide Welten überlebten die große Überlastung der Vergangenheit — doch keine von beiden kann ihre Zukunft allein vollenden. Der Oberfläche fehlen die technologischen Verfahren und seltenen Tiefenmineralien; den Städten der Tiefe schwinden die biologischen Lebensgrundlagen und organischen Rohstoffe.',

    'awakening.duality.label': 'DIE ZWEI ZIVILISATIONEN',
    'awakening.duality.title': 'Verschiebe den Schleier zwischen Oberwelt und Unterwelt',
    'awakening.duality.oberwelt.title': 'Die Oberwelt — Sonnenglanz & Lebendige Reiche',
    'awakening.duality.oberwelt.desc': 'Grüne Grenzlande, lebendige Dörfer, weite Provinzen und uralte Oberflächenruinen. Ihre Bewohner leben im Einklang mit den Jahreszeiten, beherrschen Holz, Heilpflanzen, Tierzucht und natürliche Affinitäten zum Geflecht.',
    'awakening.duality.unterwelt.title': 'Die Unterwelt — Tiefenglut & Kristallarchitektur',
    'awakening.duality.unterwelt.desc': 'Monumentale Kavernenstädte wie Kaelor, durchzogen von leuchtenden Energieleitungen, Resonanz-Reaktoren, Präzisionsmaschinen und uralten Transportstationen. Eine hochentwickelte Kultur aus Gelehrten, Ingenieuren und Händlern.',

    'awakening.weave.label': 'DAS GEFLECHT & DIE RESONANZ',
    'awakening.weave.title': 'Sieben Stufen des Erwachens',
    'awakening.weave.desc': 'Als Kind eines Herrschers der Unterwelt und einer Bewohnerin der Oberwelt trägst du die Signatur beider Blutlinien in dir. Wo andere nur stummen Stein sehen, antwortet dir das unsichtbare Netzwerk von Vaelith.',

    'awakening.acts.label': 'DIE SECHS AKTE DER HAUPTGESCHICHTE',
    'awakening.acts.title': 'Der Weg der Wiederverbindung',
  },

  en: {
    'hero.motto': 'Somewhere beneath the world, something remembers.',
    'hero.motto_sub': 'An ancient network awakens beneath two divided realms.',
    'hero.title': 'VAELITH',
    'hero.subtitle': 'THE FRACTURED VEIL',
    'hero.lead': 'Two civilizations divided by a forgotten catastrophe. A world-spanning energetic Weave pulsing beneath the stone. And an heir born of both realms, destined to mend what centuries of silence tore apart.',
    'hero.cta.explore': 'Unveil the World',
    'hero.cta.enter_game': 'Launch Game (Main Menu)',
    'hero.cta.archives': 'Open the Knowledge Archives',

    'awakening.prologue.label': 'PROLOGUE · THE FRACTURED THRESHOLD',
    'awakening.prologue.title': 'Not a tale of good against evil. A chronicle of two worlds that cannot survive apart.',
    'awakening.prologue.body1': 'For centuries, the Overworld and the Underworld evolved in isolation. Above ground, kingdoms, forests, agriculture, and natural magic flourished. Deep beneath the bedrock, a second civilization raised monumental subterranean cities powered by crystal engineering and energetic alchemy.',
    'awakening.prologue.body2': 'Both realms survived the Great Overload of the past—yet neither can complete its future alone. The surface lacks precision energetics and deep minerals; the subterranean cities face dwindling biological foundations and organic resources.',

    'awakening.duality.label': 'THE TWO CIVILIZATIONS',
    'awakening.duality.title': 'Shift the Veil Between Overworld and Underworld',
    'awakening.duality.oberwelt.title': 'The Overworld — Sunlit Realms & Living Nature',
    'awakening.duality.oberwelt.desc': 'Verdant borderlands, thriving settlements, vast provinces, and overgrown surface ruins. Its people live by agriculture, forestry, animal husbandry, and natural magical affinity.',
    'awakening.duality.unterwelt.title': 'The Underworld — Deep-Ember & Crystal Architecture',
    'awakening.duality.unterwelt.desc': 'Monumental cavern metropolises like Kaelor, threaded with luminous conduits, resonance reactors, precision machinery, and ancient transit stations. A sophisticated society of scholars, engineers, and merchants.',

    'awakening.weave.label': 'THE WEAVE & RESONANCE',
    'awakening.weave.title': 'Seven Stages of Awakening',
    'awakening.weave.desc': 'Born of an Underworld ruler and an Overworld mother, you carry the signature of both bloodlines. Where others see only silent stone, the invisible network of Vaelith answers your presence.',

    'awakening.acts.label': 'THE SIX ACTS OF THE CHRONICLE',
    'awakening.acts.title': 'The Path of Reconnection',
  }
};

class VaelithI18nService {
  constructor() {
    this.lang = this._loadInitialLang();
    this.listeners = new Set();
    this.editorialNotes = this._loadEditorialNotes();
  }

  _loadInitialLang() {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_LANG_KEY) : null;
      if (saved === 'de' || saved === 'en') return saved;
      const game = JSON.parse(localStorage.getItem(GAME_SETTINGS_KEY) || '{}');
      if (game.language === 'de' || game.language === 'en') return game.language;
    } catch (e) {}
    const nav = (typeof navigator !== 'undefined' && navigator.language) || 'de';
    return nav.toLowerCase().startsWith('de') ? 'de' : 'en';
  }

  /** Writes the chosen language into the game's own settings store without touching any other setting. */
  _syncGameLanguage(lang) {
    try {
      const raw = localStorage.getItem(GAME_SETTINGS_KEY);
      const data = raw ? JSON.parse(raw) : {};
      data.language = lang;
      localStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  /** Server-side editorial notes override local ones (loaded by the archive). */
  mergeServerNotes(notes) {
    if (notes && typeof notes === 'object') this.editorialNotes = { ...this.editorialNotes, ...notes };
  }

  _loadEditorialNotes() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_EDITORIAL_NOTES_KEY) : null;
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      // Pre-seeded non-destructive editorial annotations for flagship records
      'quest:ew_act1_mothers_hint': {
        de: 'Archiv-Kommentar: Diese Quest bildet den narrativen Ankerpunkt von Akt I. Die Kette der Mutter dient im späteren Verlauf als Resonanz-Schlüssel für die erste Inschrift in den Grauen Feldern.',
        en: 'Curator Note: This quest forms the narrative anchor of Act I. The Mother’s pendant later acts as a resonance key for the first inscription in the Grey Fields.'
      },
      'npc:bram': {
        de: 'Archiv-Kommentar: Hüter Bram gehört zur Kategorie der „Wissenden“ — er ahnt die Bedeutung der alten Grenzsteine, bewahrt jedoch Stillschweigen gegenüber Fremden.',
        en: 'Curator Note: Keeper Bram belongs to the "Knowing" NPC tier—he senses the meaning of the old border stones but keeps his counsel before strangers.'
      }
    };
  }

  saveEditorialNote(recordKey, lang, text) {
    if (!recordKey) return;
    if (!this.editorialNotes[recordKey]) {
      this.editorialNotes[recordKey] = {};
    }
    this.editorialNotes[recordKey][lang || this.lang] = String(text || '').trim();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_EDITORIAL_NOTES_KEY, JSON.stringify(this.editorialNotes));
      }
    } catch (e) {}
    this._notify();
  }

  getEditorialNote(recordKey) {
    const entry = this.editorialNotes[recordKey];
    if (!entry) return '';
    return entry[this.lang] || entry.de || entry.en || '';
  }

  getLang() {
    return this.lang;
  }

  setLang(nextLang) {
    if (nextLang !== 'de' && nextLang !== 'en') return;
    this.lang = nextLang;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_LANG_KEY, nextLang);
      }
    } catch (e) {}
    this._syncGameLanguage(nextLang);
    if (typeof document !== 'undefined') document.documentElement.lang = nextLang;
    this._notify();
  }

  /**
   * Platform localization lookup (Tier 2) with fallback chain: activeLang -> de -> en -> key
   */
  tp(key, fallback = '') {
    const dict = PLATFORM_DICT[this.lang] || PLATFORM_DICT.de;
    if (dict && dict[key] !== undefined) return dict[key];
    if (PLATFORM_DICT.de[key] !== undefined) return PLATFORM_DICT.de[key];
    if (PLATFORM_DICT.en[key] !== undefined) return PLATFORM_DICT.en[key];
    return fallback || key;
  }

  /**
   * Editorial localization lookup (Tier 3) with fallback chain: activeLang -> de -> en -> key
   */
  te(key, fallback = '') {
    const dict = EDITORIAL_DICT[this.lang] || EDITORIAL_DICT.de;
    if (dict && dict[key] !== undefined) return dict[key];
    if (EDITORIAL_DICT.de[key] !== undefined) return EDITORIAL_DICT.de[key];
    if (EDITORIAL_DICT.en[key] !== undefined) return EDITORIAL_DICT.en[key];
    return fallback || key;
  }

  /**
   * Game Data localization helper (Tier 1): reads localized fields from a catalog object
   * without mutating the source object.
   */
   localizeRecordField(record, baseField) {
    if (!record) return '';
    const langField = `${baseField}_${this.lang}`;
    if (record[langField]) return record[langField];
    if (this.lang === 'de' && record[`${baseField}_de`]) return record[`${baseField}_de`];
    if (this.lang === 'en' && record[`${baseField}_en`]) return record[`${baseField}_en`];
    if (record[baseField] && typeof record[baseField] === 'object') {
      return record[baseField][this.lang] || record[baseField].de || record[baseField].en || '';
    }
    return record[baseField] || record[`${baseField}_de`] || record[`${baseField}_en`] || '';
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  _notify() {
    for (const cb of this.listeners) {
      try { cb(this.lang); } catch (e) {}
    }
  }
}

export const vaelithI18n = new VaelithI18nService();

