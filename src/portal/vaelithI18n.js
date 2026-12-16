/**
 * VAELITH – THE FRACTURED VEIL
 * Three-Tier Localization & Editorial Layer Engine (DE / EN + Extensible)
 *
 * Strictly separates:
 *  1. Game Localization (Original game texts & authoritative catalog data from data/locales/{de,en}.js)
 *  2. Platform Localization (Website navigation, UI controls, system messages, auth, studios, wiki, contribute)
 *  3. Editorial Localization (Rich world lore, region dossiers, historical essays & non-destructive archive annotations)
 *
 * Syncs language seamlessly with the game's own settings store (`GAME_SETTINGS_KEY`).
 */

import { SETTINGS_KEY as GAME_SETTINGS_KEY } from '../core/storageKeys.js';
import gameLocaleDe from '../data/locales/de.js';
import gameLocaleEn from '../data/locales/en.js';

const STORAGE_LANG_KEY = 'vaelith_portal_lang_v1';
const STORAGE_EDITORIAL_NOTES_KEY = 'vaelith_editorial_annotations_v1';

export const GAME_LOCALES = {
  de: gameLocaleDe,
  en: gameLocaleEn,
};

export const SUPPORTED_LANGUAGES = [
  { code: 'de', label: 'Deutsch', short: 'DE' },
  { code: 'en', label: 'English', short: 'EN' },
];

// ============================================================================
// TIER 2: PLATFORM LOCALIZATION (UI, Navigation, Controls, System States)
// ============================================================================
export const PLATFORM_DICT = {
  de: {
    'meta.title': 'Vaelith – The Fractured Veil · Offizielles Webportal',

    'nav.awakening': 'The Awakening',
    'nav.awakening.sub': 'Hauptseite & Story',
    'nav.world': 'The World',
    'nav.world.sub': 'Zonen & Regionen',
    'nav.game': 'The Game',
    'nav.game.sub': 'Alles über das Spiel ▾',
    'nav.game.all': 'Übersicht: Das Spiel',
    'nav.archives': 'The Archives',
    'nav.archives.sub': 'Die Wiki',
    'nav.architect': 'The Architect',
    'nav.architect.sub': 'Editoren & Demos ▾',
    'nav.architect.all': 'Übersicht: The Architect',
    'nav.architect.demo': 'Demo',
    'nav.contribute': 'Mithelfen',
    'nav.contribute.sub': 'Content erstellen',
    'nav.sanctuary': 'The Sanctuary',
    'nav.sanctuary.sub': 'Multiplayer',
    'nav.launch_game': 'Spiel starten',
    'nav.launch_game.sub': 'Direkt ins Hauptmenü',
    'nav.admin': 'Admin-Suite',
    'nav.login': 'Anmelden',
    'nav.login.tip': 'Anmelden oder Konto erstellen',
    'nav.logout': 'Abmelden',
    'nav.sound.off': 'Ton Aus',
    'nav.sound.on': 'Ton An',
    'nav.sound.tip_on': 'Ton ausschalten',
    'nav.sound.tip_off': 'Hintergrund-Klangteppich aktivieren',
    'nav.lang.tip': 'Sprache wechseln (DE / EN)',
    'nav.theme.tip': 'Portal-Design / Farbthema wählen',
    'nav.theme.label': 'Darstellung',
    'nav.profile.tip': 'Spielerprofil & Account öffnen',
    'nav.profile.rank': 'Rang',
    'nav.profile.wanderer': 'Wanderer',
    'nav.profile.not_linked': 'Nicht verknüpft',
    'nav.profile.studio': '3D-Studio & Eigene Baupläne',
    'nav.profile.wiki': 'Wissensarchiv & Lesezeichen',
    'nav.profile.sanctuary': 'The Sanctuary (Multiplayer)',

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
    'common.cancel': 'Abbruch',
    'common.inspect': 'Untersuchen',
    'common.back_home': '← Zurück zur Hauptseite',
    'common.back_to_portal': 'Zurück zum Vaelith-Portal',
    'common.portal': 'Portal',
    'common.reset': 'Zurücksetzen',
    'common.copy': 'Kopieren',
    'common.download': 'Herunterladen',
    'common.copied': 'In die Zwischenablage kopiert!',

    'launch.modal.title': 'Eintritt nach Vaelith',
    'launch.modal.prompt': 'Die Tore von Hallstein stehen offen. Spiel jetzt starten?',
    'launch.btn.confirm': 'Spiel starten',

    'login.title': 'Reichskonto & Anmeldung',
    'login.discord': 'Mit Discord anmelden',
    'login.divider': 'oder mit Reichskonto',
    'login.tab.login': 'Anmelden',
    'login.tab.register': 'Registrieren',
    'login.user': 'Benutzername',
    'login.user.ph': 'Name deines Kontos',
    'login.email': 'E-Mail (optional)',
    'login.email.ph': 'name@reich.de',
    'login.pass': 'Passwort',
    'login.pass2': 'Passwort wiederholen',
    'login.submit.login': 'Anmelden',
    'login.submit.register': 'Konto erstellen & anmelden',
    'login.note': 'Deine Anmeldung gilt nahtlos für das Webportal, das Spiel und freigeschaltete Werkzeuge.',
    'login.err.empty': 'Bitte Benutzername und Passwort eingeben.',
    'login.err.mismatch': 'Die Passwörter stimmen nicht überein.',
    'login.err.failed': 'Anmeldung fehlgeschlagen.',
    'login.err.no_discord': 'Discord-Anmeldung ist auf diesem Server nicht hinterlegt. Nutze bitte dein Reichskonto unten (Anmelden / Registrieren).',
    'login.welcome': 'Willkommen, {name}!',

    'hero.prev': 'Vorheriges Kapitel',
    'hero.next': 'Nächstes Kapitel',

    'world.eyebrow': 'ARDUN & ULDRUN · ATLAS DER ZWEI WELTEN',
    'world.title': 'Die Reiche von Vaelith',
    'world.lead': 'Zwei getrennte Zivilisationen, verbunden durch ein uraltes Geflecht. Wähle eine Weltansicht als Hauptkategorie oder erkunde direkt die regionalen Zonen.',
    'world.over.badge': '☀️ HAUPTKATEGORIE: OBERWELT',
    'world.over.title': 'Ardun · Sonnenglanz & Bollwerk',
    'world.over.desc': 'Die Provinzen der Oberwelt mit Burg Hallstein, den Wendelauen, dem Klangturm und Schauplätzen vom Welkmoor bis Stillfurt. Geprägt von Fachwerk, Quaderstein und wärmenden Schmiedefeuern.',
    'world.under.badge': '🔥 HAUPTKATEGORIE: UNTERWELT',
    'world.under.title': 'Uldrun · Kristallhalle & Tiefenwerke',
    'world.under.desc': 'Die Stadt unter dem Stein: Erzhalden, Königshallen, Kristallschmieden und Tiefenwerke, verbunden durch ein Netz alter Stationen. Davor die Schwelle – Archiv, Glutschächte und die stille Station.',
    'world.regions_count': '{n} Regionen',
    'world.filter_active': '✓ Filter aktiv (Klick zum Lösen)',
    'world.filter_cta': 'Regionen filtern →',
    'world.pill.all': '🌍 Alle Regionen ({n})',
    'world.pill.over': '☀️ Nur Oberwelt ({n})',
    'world.pill.under': '🔥 Nur Unterwelt ({n})',
    'world.pill.veil': '✨ Schwelle & Geflecht ({n})',
    'world.card.cta': 'Regions-Unterseite öffnen →',
    'world.card.quests': '{n} Quests',

    'gateway.eyebrow': 'PORTAL-WERKZEUGE & ENZYKLOPÄDIE',
    'gateway.title': 'Zwei Säulen des Portals',
    'gateway.lead': 'Tauche ein in das allumfassende Wissensarchiv oder gestalte eigene Bauwerke, Dungeons und Klänge direkt in den Browser-Studios.',
    'gateway.arch.badge': '📖 ENZYKLOPÄDIE & DATENBANK',
    'gateway.arch.title': 'The Archives · Das Wissensarchiv',
    'gateway.arch.lead': 'Vollständig katalogisiert: Über <strong>{items} Items</strong> (R1–R6), <strong>{recipes} Handwerksrezepte</strong>, <strong>{quests} Quests</strong> und <strong>{npcs} NPCs</strong> mit In-Game Tooltips.',
    'gateway.arch.search_ph': 'Waffe, Quest, NPC oder Erz suchen & Enter drücken...',
    'gateway.arch.tab.items': '⚔️ Items',
    'gateway.arch.tab.quests': '📜 Quests',
    'gateway.arch.tab.npcs': '👥 Personen',
    'gateway.arch.tab.lore': '🏛️ Chronik',
    'gateway.arch.inspector': 'Inspektor →',
    'gateway.arch.details': 'Details →',
    'gateway.arch.profile': 'Profil →',
    'gateway.arch.act': 'Akt {n}',
    'gateway.arch.main_quest': 'Hauptquest',
    'gateway.arch.side_quest': 'Nebenquest',
    'gateway.arch.lore_title': 'Die Zwei Welten & Das Vaelith-Geflecht',
    'gateway.arch.lore_text': 'Entdecke die Geschichte der Großen Katastrophe, die 7 Resonanzstufen und wie Oberwelt und Unterwelt wieder vereint werden.',
    'gateway.arch.cta': 'The Archives (Die Wiki) vollständig öffnen →',

    'gateway.studio.badge': '🏛️ 3D-STUDIO · DUNGEONS · AUDIO',
    'gateway.studio.title': 'The Architect · Kreativ-Studios',
    'gateway.studio.lead': 'Drei eigenständige Browser-Werkzeuge für Gebäude, Dungeons und Musik – sofort ohne Berechtigungen im Demo-Modus testbar.',
    'gateway.studio.preset.cottage': '🏡 Bauernhaus',
    'gateway.studio.preset.tavern': '🍺 Taverne',
    'gateway.studio.preset.tower': '🏰 Wachturm',
    'gateway.studio.p_cottage.t': 'Fachwerk-Bauernhaus (Zweistöckig)',
    'gateway.studio.p_cottage.d': 'Klassisches Wohnhaus mit Dielenboden, Fensterfront, Ziegeldach und Balkon.',
    'gateway.studio.p_tavern.t': 'Taverne Zum Goldenen Funken',
    'gateway.studio.p_tavern.d': 'Prunkvolle Festhalle mit massivem Bruchstein, Eichendielen und 6x6 Ziegeldach.',
    'gateway.studio.p_tower.t': 'Wachturm der Wendelauen',
    'gateway.studio.p_tower.d': 'Verteidigungsturm mit Zinnen, Quadersteinsockel und 360-Grad Aussichtsplattform.',
    'gateway.studio.pill1': '🧱 14 Fassaden-Stile',
    'gateway.studio.pill2': '🏠 6 Dachdeckungen',
    'gateway.studio.pill3': '⚡ Magnet-Snapping',
    'gateway.studio.cta': 'The Architect: 3D-, Dungeon- & Audio-Demos öffnen →',

    'sanctuary.eyebrow': 'MULTIPLAYER-PORTAL · DER REICHS-NEXUS',
    'sanctuary.title': 'The Sanctuary',
    'sanctuary.lead': 'Der zentrale Zufluchtsort und zukünftige Nexus für Multiplayer-Gilden, gemeinsame Reichs-Siedlungen und weltumspannende Expeditionen.',
    'sanctuary.c1.title': 'Gemeinsames Bauen & Reichs-Siedlungen',
    'sanctuary.c1.text': 'Gestalte monumentale Siedlungen im 3D-Designer vor und platziere sie mit deiner Gilde auf dedizierten Servern. Synchronisierte Ressourcenketten und gemeinschaftliche Baugenehmigungen.',
    'sanctuary.c1.badge': '✓ Bauplan-Bibliothek aktiv',
    'sanctuary.c2.title': 'Koop-Expeditionen in die Vaelith-Risse',
    'sanctuary.c2.text': 'Schließe dich mit bis zu 4 Spielern zusammen, um das instanziierte Archiv und versiegelte Erbauer-Gewölbe von Uldrun zu erkunden und R6-Resonanzsteine zu bergen.',
    'sanctuary.c2.badge': '⚡ In Entwicklung',
    'sanctuary.c3.title': 'Reichsweiter Live-Marktplatz',
    'sanctuary.c3.text': 'Wirtschaftssimulation und freier Handel: Verkaufe geerntete Oberwelt-Hölzer und Getreide an Handwerker in Uldrun oder handle seltene Dunkelstahl-Waffen mit dynamischen Wechselkursen.',
    'sanctuary.c3.badge': '💡 Konzept & Marktrechner',

    'footer.copy': '© 2026 Vaelith – The Fractured Veil · Offizielles Webportal & Spielarchitektur',
    'footer.engine': 'EmberEngine v2.0 · {items} Items',
  },

  en: {
    'meta.title': 'Vaelith – The Fractured Veil · Official Web Portal',

    'nav.awakening': 'The Awakening',
    'nav.awakening.sub': 'Home & Story',
    'nav.world': 'The World',
    'nav.world.sub': 'Zones & Regions',
    'nav.game': 'The Game',
    'nav.game.sub': 'Explore the Game ▾',
    'nav.game.all': 'Overview: The Game',
    'nav.archives': 'The Archives',
    'nav.archives.sub': 'The Wiki',
    'nav.architect': 'The Architect',
    'nav.architect.sub': 'Editors & Demos ▾',
    'nav.architect.all': 'Overview: The Architect',
    'nav.architect.demo': 'Demo',
    'nav.contribute': 'Contribute',
    'nav.contribute.sub': 'Create Content',
    'nav.sanctuary': 'The Sanctuary',
    'nav.sanctuary.sub': 'Multiplayer',
    'nav.launch_game': 'Play Game',
    'nav.launch_game.sub': 'Open Main Menu',
    'nav.admin': 'Admin Suite',
    'nav.login': 'Sign In',
    'nav.login.tip': 'Sign in or create an account',
    'nav.logout': 'Sign Out',
    'nav.sound.off': 'Sound Off',
    'nav.sound.on': 'Sound On',
    'nav.sound.tip_on': 'Mute ambience',
    'nav.sound.tip_off': 'Enable ambient soundscape',
    'nav.lang.tip': 'Switch language (DE / EN)',
    'nav.theme.tip': 'Choose portal visual theme',
    'nav.theme.label': 'Theme',
    'nav.profile.tip': 'Open player profile & account',
    'nav.profile.rank': 'Rank',
    'nav.profile.wanderer': 'Wanderer',
    'nav.profile.not_linked': 'Not linked',
    'nav.profile.studio': '3D Studio & Blueprints',
    'nav.profile.wiki': 'Knowledge Archives & Bookmarks',
    'nav.profile.sanctuary': 'The Sanctuary (Multiplayer)',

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
    'common.back_home': '← Back to Homepage',
    'common.back_to_portal': 'Return to Vaelith Portal',
    'common.portal': 'Portal',
    'common.reset': 'Reset',
    'common.copy': 'Copy',
    'common.download': 'Download',
    'common.copied': 'Copied to clipboard!',

    'launch.modal.title': 'Entering Vaelith',
    'launch.modal.prompt': 'The gates of Hallstein stand open. Launch the game now?',
    'launch.btn.confirm': 'Launch Game',

    'login.title': 'Realm Account & Sign In',
    'login.discord': 'Sign in with Discord',
    'login.divider': 'or with Realm Account',
    'login.tab.login': 'Sign In',
    'login.tab.register': 'Register',
    'login.user': 'Username',
    'login.user.ph': 'Your account name',
    'login.email': 'Email (optional)',
    'login.email.ph': 'name@realm.com',
    'login.pass': 'Password',
    'login.pass2': 'Repeat password',
    'login.submit.login': 'Sign In',
    'login.submit.register': 'Create Account & Sign In',
    'login.note': 'Your session works seamlessly across the web portal, the game, and unlocked creator tools.',
    'login.err.empty': 'Please enter a username and password.',
    'login.err.mismatch': 'Passwords do not match.',
    'login.err.failed': 'Sign in failed.',
    'login.err.no_discord': 'Discord login is not configured on this server. Please use your Realm Account below (Sign In / Register).',
    'login.welcome': 'Welcome, {name}!',

    'hero.prev': 'Previous chapter',
    'hero.next': 'Next chapter',

    'world.eyebrow': 'ARDUN & ULDRUN · ATLAS OF TWO WORLDS',
    'world.title': 'The Realms of Vaelith',
    'world.lead': 'Two divided civilizations linked by an ancient energetic Weave. Pick a realm view as a main category or explore any region directly.',
    'world.over.badge': '☀️ MAIN CATEGORY: OVERWORLD',
    'world.over.title': 'Ardun · Sunlit Realms & Bastion',
    'world.over.desc': 'The surface provinces featuring Hallstein Keep, the Wendelauen meadows, the Belltower, and wildlands from Welkmoor to Stillfurt. Shaped by timber-framing, cut stone, and warm forge fires.',
    'world.under.badge': '🔥 MAIN CATEGORY: UNDERWORLD',
    'world.under.title': 'Uldrun · Crystal Hall & Deepworks',
    'world.under.desc': 'The city beneath the stone: ore terraces, royal halls, crystal forges, and deepworks connected by a network of ancient stations — guarded by the Threshold: the Archive, Ember Shafts, and the Silent Station.',
    'world.regions_count': '{n} Regions',
    'world.filter_active': '✓ Filter active (Click to clear)',
    'world.filter_cta': 'Filter regions →',
    'world.pill.all': '🌍 All Regions ({n})',
    'world.pill.over': '☀️ Overworld Only ({n})',
    'world.pill.under': '🔥 Underworld Only ({n})',
    'world.pill.veil': '✨ Threshold & Weave ({n})',
    'world.card.cta': 'Open region page →',
    'world.card.quests': '{n} Quests',

    'gateway.eyebrow': 'PORTAL TOOLS & ENCYCLOPEDIA',
    'gateway.title': 'Two Pillars of the Portal',
    'gateway.lead': 'Dive into the live-synchronized Knowledge Archives or design buildings, dungeons, and dynamic music right in the browser studios.',
    'gateway.arch.badge': '📖 ENCYCLOPEDIA & DATABASE',
    'gateway.arch.title': 'The Archives · Knowledge Codex',
    'gateway.arch.lead': 'Fully catalogued: Over <strong>{items} Items</strong> (R1–R6), <strong>{recipes} Crafting Recipes</strong>, <strong>{quests} Quests</strong>, and <strong>{npcs} NPCs</strong> with in-game tooltips.',
    'gateway.arch.search_ph': 'Search weapon, quest, NPC or ore & press Enter...',
    'gateway.arch.tab.items': '⚔️ Items',
    'gateway.arch.tab.quests': '📜 Quests',
    'gateway.arch.tab.npcs': '👥 People',
    'gateway.arch.tab.lore': '🏛️ Chronicle',
    'gateway.arch.inspector': 'Inspector →',
    'gateway.arch.details': 'Details →',
    'gateway.arch.profile': 'Profile →',
    'gateway.arch.act': 'Act {n}',
    'gateway.arch.main_quest': 'Main Quest',
    'gateway.arch.side_quest': 'Side Quest',
    'gateway.arch.lore_title': 'The Two Worlds & The Vaelith Weave',
    'gateway.arch.lore_text': 'Discover the history of the Great Overload, the 7 Resonance Stages, and how Overworld and Underworld are reunited.',
    'gateway.arch.cta': 'Open The Archives (Full Wiki) →',

    'gateway.studio.badge': '🏛️ 3D STUDIO · DUNGEONS · AUDIO',
    'gateway.studio.title': 'The Architect · Creative Studios',
    'gateway.studio.lead': 'Three standalone browser studios for 3D buildings, dungeons, and adaptive game music — immediately playable in Demo Mode without permissions.',
    'gateway.studio.preset.cottage': '🏡 Farmhouse',
    'gateway.studio.preset.tavern': '🍺 Tavern',
    'gateway.studio.preset.tower': '🏰 Watchtower',
    'gateway.studio.p_cottage.t': 'Timber-Framed Farmhouse (Two-Story)',
    'gateway.studio.p_cottage.d': 'Classic residential home with plank floors, window front, tiled roof, and balcony.',
    'gateway.studio.p_tavern.t': 'The Golden Spark Tavern',
    'gateway.studio.p_tavern.d': 'Grand feast hall built from dressed fieldstone, oak flooring, and a 6×6 tiled roof.',
    'gateway.studio.p_tower.t': 'Watchtower of the Wendelauen',
    'gateway.studio.p_tower.d': 'Defensive stone tower with battlements, ashlar foundation, and 360-degree lookout.',
    'gateway.studio.pill1': '🧱 14 Facade Styles',
    'gateway.studio.pill2': '🏠 6 Roof Types',
    'gateway.studio.pill3': '⚡ Magnetic Snapping',
    'gateway.studio.cta': 'The Architect: Open 3D, Dungeon & Audio Demos →',

    'sanctuary.eyebrow': 'MULTIPLAYER PORTAL · THE REALM NEXUS',
    'sanctuary.title': 'The Sanctuary',
    'sanctuary.lead': 'The central refuge and upcoming Nexus for multiplayer guilds, shared realm settlements, and world-spanning expeditions.',
    'sanctuary.c1.title': 'Shared Building & Realm Settlements',
    'sanctuary.c1.text': 'Design monumental settlements in the 3D Architect and place them with your guild on dedicated servers with synchronized resource chains and shared building charters.',
    'sanctuary.c1.badge': '✓ Blueprint Library Active',
    'sanctuary.c2.title': 'Co-op Expeditions into Vaelith Rifts',
    'sanctuary.c2.text': 'Join up to 4 players to brave the instanced Sunken Archive and sealed Builder vaults of Uldrun to recover R6 resonance stones.',
    'sanctuary.c2.badge': '⚡ In Development',
    'sanctuary.c3.title': 'Realm-Wide Live Marketplace',
    'sanctuary.c3.text': 'Living trade economy: sell Overworld timber and grain to Uldrun artisans or trade rare darksteel weapons at dynamic exchange rates.',
    'sanctuary.c3.badge': '💡 Concept & Economy Planner',

    'footer.copy': '© 2026 Vaelith – The Fractured Veil · Official Web Portal & Game Architecture',
    'footer.engine': 'EmberEngine v2.0 · {items} Items',
  },
};

// ============================================================================
// TIER 3: EDITORIAL LOCALIZATION
// ============================================================================
export const EDITORIAL_DICT = {
  de: {
    'hero.motto': 'Somewhere beneath the world, something remembers.',
    'hero.motto_sub': 'Irgendwo tief unter der Welt erinnert sich etwas.',
    'hero.title': 'VAELITH',
    'hero.subtitle': 'THE FRACTURED VEIL',
  },
  en: {
    'hero.motto': 'Somewhere beneath the world, something remembers.',
    'hero.motto_sub': 'An ancient network awakens beneath two divided realms.',
    'hero.title': 'VAELITH',
    'hero.subtitle': 'THE FRACTURED VEIL',
  },
};

function interpolate(str, vars) {
  if (!vars || typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

class VaelithI18nService {
  constructor() {
    this.lang = this._loadInitialLang();
    this.listeners = new Set();
    this.editorialNotes = this._loadEditorialNotes();
    this._applyDocumentMeta();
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

  _syncGameLanguage(lang) {
    try {
      const raw = localStorage.getItem(GAME_SETTINGS_KEY);
      const data = raw ? JSON.parse(raw) : {};
      data.language = lang;
      localStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  _applyDocumentMeta() {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = this.lang;
      if (document.getElementById('portal-root')) {
        document.title = this.tp('meta.title');
      }
    }
  }

  mergeServerNotes(notes) {
    if (notes && typeof notes === 'object') this.editorialNotes = { ...this.editorialNotes, ...notes };
  }

  _loadEditorialNotes() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_EDITORIAL_NOTES_KEY) : null;
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      'quest:ew_act1_mothers_hint': {
        de: 'Archiv-Kommentar: Diese Quest bildet den narrativen Ankerpunkt von Akt I. Die Kette der Mutter dient im späteren Verlauf als Resonanz-Schlüssel für die erste Inschrift in den Wendelauen.',
        en: 'Curator Note: This quest forms the narrative anchor of Act I. The Mother’s pendant later acts as a resonance key for the first inscription in the Wendelauen.',
      },
      'npc:bram': {
        de: 'Archiv-Kommentar: Hüter Hagen gehört zur Kategorie der „Wissenden“ — er ahnt die Bedeutung der alten Grenzsteine, bewahrt jedoch Stillschweigen gegenüber Fremden.',
        en: 'Curator Note: Keeper Hagen belongs to the "Knowing" NPC tier—he senses the meaning of the old border stones but keeps his counsel before strangers.',
      },
    };
  }

  saveEditorialNote(recordKey, lang, text) {
    if (!recordKey) return;
    if (!this.editorialNotes[recordKey]) this.editorialNotes[recordKey] = {};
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

  getLang() { return this.lang; }
  isEn() { return this.lang === 'en'; }
  localeTag() { return this.lang === 'en' ? 'en-US' : 'de-DE'; }
  num(n) { return Number(n || 0).toLocaleString(this.localeTag()); }

  /** Active game locale object (`data/locales/de.js` or `data/locales/en.js`). */
  gameLocale() {
    return GAME_LOCALES[this.lang] || GAME_LOCALES.de;
  }

  /** Inline multilingual pick helper (extensible to object dictionaries `{de, en, ...}`). */
  pick(deText, enText) {
    return this.lang === 'en' ? (enText ?? deText) : (deText ?? enText);
  }

  /** Resolves `{ de, en, ... }` multilingual objects with deterministic fallback. */
  loc(val) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return val[this.lang] ?? val.en ?? val.de ?? '';
    }
    return val ?? '';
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
    this._applyDocumentMeta();
    this._notify();
  }

  /**
   * Platform localization lookup (Tier 2) with optional `{var}` interpolation.
   * Usage: tp('key') | tp('key', { n: 5 }) | tp('key', 'fallback')
   */
  tp(key, varsOrFallback = '') {
    const vars = varsOrFallback && typeof varsOrFallback === 'object' ? varsOrFallback : null;
    const fallback = typeof varsOrFallback === 'string' ? varsOrFallback : '';
    const dict = PLATFORM_DICT[this.lang] || PLATFORM_DICT.de;
    let raw;
    if (dict && dict[key] !== undefined) raw = dict[key];
    else if (PLATFORM_DICT.de[key] !== undefined) raw = PLATFORM_DICT.de[key];
    else if (PLATFORM_DICT.en[key] !== undefined) raw = PLATFORM_DICT.en[key];
    else raw = fallback || key;
    return vars ? interpolate(raw, vars) : raw;
  }

  /** Editorial localization lookup (Tier 3) with optional `{var}` interpolation. */
  te(key, varsOrFallback = '') {
    const vars = varsOrFallback && typeof varsOrFallback === 'object' ? varsOrFallback : null;
    const fallback = typeof varsOrFallback === 'string' ? varsOrFallback : '';
    const dict = EDITORIAL_DICT[this.lang] || EDITORIAL_DICT.de;
    let raw;
    if (dict && dict[key] !== undefined) raw = dict[key];
    else if (EDITORIAL_DICT.de[key] !== undefined) raw = EDITORIAL_DICT.de[key];
    else if (EDITORIAL_DICT.en[key] !== undefined) raw = EDITORIAL_DICT.en[key];
    else raw = fallback || key;
    return vars ? interpolate(raw, vars) : raw;
  }

  /** Game Data localization helper (Tier 1). */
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
