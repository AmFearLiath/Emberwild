/**
 * VAELITH – THE FRACTURED VEIL
 * Official Web Portal Master Controller & Multi-View Subpage Router
 *
 * Drives:
 * 1. Main Atmospheric Homepage (`The Awakening`, `The World`, `The Sanctuary`) with automatic Scroll-Spy navigation
 * 2. Imposing Hero Header with Animated Glowing `VAELITH` Title, 4-Chapter Story Slideshow & Real-Time Canvas Weather FX
 * 3. Interactive World Zone Explorer & Dedicated Region Subpages (`#/world/<zoneId>`)
 * 4. Dedicated Wiki Subpage (`#/archives`) with Sidebar Filters, In-Game Tooltips & 4 Central Compendium Areas (Items, NPCs, Quests, Lore)
 * 5. Standalone Embedded 3D Building Designer Subpage (`#/architect`) running directly in the browser without starting the game
 * 6. „Das Spiel“: Schaufenster-Seiten über Geschichte, Klassen, 3D-Welt, Karten, Bosse, Bauen und die drei Studios (`#/spiel[/<seite>]`)
 * 7. Simplified Game Launch Confirmation (`Eintritt nach Vaelith` - `Spiel jetzt starten?` - `Abbruch` / `Spiel starten`)
 */

import { vaelithI18n } from './vaelithI18n.js';
import { vaelithTheme, THEMES } from './vaelithTheme.js';
import { vaelithSoundscape } from './vaelithSoundscape.js';
import { vaelithWeatherFX } from './vaelithWeatherFX.js';
import { VaelithWikiController } from './vaelithWiki.js';
import { VaelithArchitectController, ARCHITECT_MODULES } from './vaelithArchitectPage.js';
import { VaelithContributeController } from './vaelithContribute.js';
import { VAELITH_WORLD_ZONES, renderWorldZoneSubpage, findZone, questsOf } from './vaelithWorldZones.js';
import { vaelithShowcase, SHOWCASE_PAGES } from './vaelithShowcase.js';
import { authManager } from '../auth/authManager.js';
import portalDe from '../data/locales/de.js';
import { itemCatalogue } from '../core/catalog/itemCatalogue.js';
import { questCatalogue } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';
import { setArtVars } from '../ui/inventory/panelStyle.js';

export const HERO_SLIDES = [
  {
    id: 'slide_awakening',
    chapter: 'DIE CHRONIK DES ERWACHENS',
    title: 'Der Funke zweier Welten',
    narrative: 'Du schlägst die Augen auf, als der Donner über das verfallene Dach des Hauses deiner Mutter rollt. Regen prasselt gegen das brüchige Holz, doch in deiner Hand pulsiert ein fremdartiges Licht. Das Amulett aus Basalt und Bernstein, das dein Vater vor seinem Verschwinden zurückließ, erwacht zum ersten Mal zum Leben. Ein uralter Schleier reißt auf.',
    bgImage: 'assets/portal/hero_veil.jpg',
    weatherMode: 'thunderstorm',
  },
  {
    id: 'slide_overworld_call',
    chapter: 'DIE GRAUEN FELDER',
    title: 'Der Pfad durch die Glut',
    narrative: 'Draußen vor den Toren von Hallstein weht der Wind goldenen Blütenstaub und verwehten Sand über die alten Grenzsteine. Die Wächter sprechen von Monstern und verbotenem Boden – doch jeder Schritt, den du setzt, lässt die im Boden verborgenen Leitungen summen. Du bist kein gewöhnlicher Wanderer; dein Blut ruft die schlummernden Resonanzknoten wach.',
    bgImage: 'assets/portal/overworld.jpg',
    weatherMode: 'sunlit_pollen',
  },
  {
    id: 'slide_depths',
    chapter: 'DIE STADT UNTER DEM STEIN',
    title: 'Die Lampen von Uldrun',
    narrative: 'Jenseits der stillen Station öffnet sich die Kristallhalle von Uldrun. Die Stadt unter dem Stein bleibt nur hell, weil ihre Bewohner reihum singen – doch seit zwei Jahrzehnten fehlt eine Stimme. Hier regierte einst König Ulrek, dein Vater, bevor er nach oben ging, um eine Brücke zwischen Himmel und Tiefe zu finden.',
    bgImage: 'assets/portal/underworld.jpg',
    weatherMode: 'underworld_embers',
  },
  {
    id: 'slide_weave_destiny',
    chapter: 'DAS NEUE ZEITALTER',
    title: 'Die Architekten der Zukunft',
    narrative: 'Wenn die sieben Resonanzstufen des Vaelith-Geflechts ineinandergreifen, schwindet der Bruch der Jahrhunderte. Städte wachsen empor, wo zuvor nur Trümmer lagen. Du stehst an der Schwelle, die beiden Zivilisationen zu vereinen – nicht als Bezwinger, sondern als Baumeister eines neuen Reiches.',
    bgImage: 'assets/portal/weave.jpg',
    weatherMode: 'weave_synapse',
  },
];

class VaelithPortalApp {
  constructor() {
    // 'home' (Hauptseite) | 'archives' (Wiki Subpage) | 'architect' (3D Studio Subpage) | 'zone' (Region Subpage)
    this.activeView = 'home';
    this.activeSection = 'awakening'; // 'awakening' | 'world' | 'sanctuary' | 'archives' | 'architect'
    this.activeZoneId = 'emberwatch';
    this.worldRealmFilter = 'all';

    // Hero Slideshow State
    this.currentSlideIndex = 0;
    this.slideTimer = null;
    this.slidePaused = false;

    // User & Server state
    this.currentUser = null;
    this.serverConfig = null;
    this.soundActive = false;

    // Subpage Controllers
    this.wiki = new VaelithWikiController(this);
    this.architect = new VaelithArchitectController(this);
    this.contribute = new VaelithContributeController(this);
    this.architectModule = 'hub';
    this.architectSubArg = null;
    this.loginTab = 'login';
    this.portalClientConfig = null;
    this.scrollSpyObserver = null;

    // Interactive Teaser Box States
    this.activeArchiveTeaserTab = 'items'; // 'items' | 'quests' | 'npcs' | 'lore'
    this.activeArchitectPreset = 'cottage'; // 'cottage' | 'tavern' | 'tower'
    this.isProfileFlyoutOpen = false;
  }

  async init() {
    this.architect.ensurePortalRuntimeEnvironment();
    // Handle Discord OAuth implicit grant returns (#access_token=...)
    if (window.location.hash.includes('access_token')) {
      let returnTarget = null;
      try {
        returnTarget = sessionStorage.getItem('ew_discord_return') || localStorage.getItem('ew_discord_return');
        sessionStorage.removeItem('ew_discord_return');
        localStorage.removeItem('ew_discord_return');
      } catch (e) { /* storage blocked */ }
      if (returnTarget && returnTarget !== '__portal__') {
        const safePath = returnTarget.startsWith('/') && !returnTarget.startsWith('//') ? returnTarget : '/play.html';
        window.location.replace(safePath + window.location.hash);
        return;
      }
      // Login was initiated directly from the Portal: let authManager consume the token right here!
      try { await authManager.init(); } catch (e) { console.warn('[Portal Auth] Discord callback failed:', e); }
    } else {
      try { await authManager.init(); } catch (e) { /* optional */ }
    }
    try { setArtVars(); } catch (e) { /* art vars optional */ }
    vaelithTheme.init();
    await this.fetchServerConfig();
    await this.fetchSession();
    this.setupListeners();
    this.handleRoute(true);
    window.addEventListener('hashchange', () => this.handleRoute(false));
  }

  async fetchSession() {
    try {
      const res = await fetch('/api/session', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.authenticated && data.user) {
          this.currentUser = data.user;
          return;
        }
      }
    } catch (e) {}

    // Local / static hosting fallback: share session seamlessly with authManager (play.html & admin.html)
    const localUser = authManager.getCurrentUser();
    if (localUser) {
      this.currentUser = localUser;
      return;
    }

    try {
      const raw = localStorage.getItem('emberwild_current_session_v1');
      if (raw) {
        const sess = JSON.parse(raw);
        const usersRaw = localStorage.getItem('emberwild_admin_users_v1');
        if (usersRaw) {
          const users = JSON.parse(usersRaw);
          this.currentUser = users.find((u) => u.id === sess.id) || null;
        }
      }
    } catch (err) {}
  }

  async fetchServerConfig() {
    try {
      const res = await fetch('/api/portal/config', { cache: 'no-store' });
      if (res.ok) {
        this.serverConfig = await res.json();
      }
    } catch (e) {}

    if (!this.serverConfig) {
      this.serverConfig = {
        version: 1,
        defaultTheme: 'veil',
        gameAccess: { policy: 'public' },
      };
    }

    // Also load static config.json for client-side Discord OAuth fallback on static/PHP webhosting
    try {
      const cfgRes = await fetch('config.json', { cache: 'no-store' });
      if (cfgRes.ok) this.portalClientConfig = await cfgRes.json();
    } catch (e) {}
  }

  setupListeners() {
    vaelithI18n.onChange(() => this.render());
    vaelithTheme.onChange(() => this.render());

    window.addEventListener('scroll', () => {
      const header = document.querySelector('.v-portal-header');
      if (header) {
        if (window.scrollY > 36) {
          header.classList.add('scrolled');
        } else {
          header.classList.remove('scrolled');
        }
      }
    }, { passive: true });
  }

  handleRoute(isInitial = false) {
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    const parts = rawHash.split('/');
    const mainRoute = parts[0] || 'awakening';
    const subParam = parts[1] || null;

    // Clean up previous view loops if switching away
    if (this.activeView === 'architect') {
      if (mainRoute !== 'architect' || subParam !== 'studio') {
        this.architect.unmountStudio();
      } else {
        this.architect.stopAudioDemo(false);
      }
    }
    if (this.activeView === 'showcase') vaelithShowcase.unmount();
    this.wiki.hideTooltip();

    if (mainRoute === 'contribute' || mainRoute === 'mithelfen') {
      this.activeView = 'contribute';
      this.activeSection = 'contribute';
      this.stopHeroSlideshow();
      vaelithWeatherFX.unmount();
      this.render();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    if (mainRoute === 'spiel') {
      this.activeView = 'showcase';
      this.activeSection = 'spiel';
      this.showcasePage = SHOWCASE_PAGES.some((p) => p.id === subParam) ? subParam : null;
      this.stopHeroSlideshow();
      vaelithWeatherFX.unmount();
      const want = this.showcasePage;
      vaelithShowcase.prepare(want).then(() => {
        if (this.activeView !== 'showcase' || this.showcasePage !== want) return;
        this.render();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
      return;
    }

    if (mainRoute === 'archives') {
      this.activeView = 'archives';
      this.activeSection = 'archives';
      if (subParam && ['items', 'npcs', 'quests', 'lore'].includes(subParam)) {
        this.wiki.activeSection = subParam;
      }
      this.stopHeroSlideshow();
      vaelithWeatherFX.unmount();
      this.render();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    if (mainRoute === 'architect') {
      const modKey = ['buildings', 'dungeons', 'audio', 'studio'].includes(subParam) ? subParam : 'hub';
      const extraArg = parts[2] ? decodeURIComponent(parts[2]) : null;
      this.activeView = 'architect';
      this.activeSection = 'architect';
      this.architectModule = modKey;
      this.architectSubArg = extraArg;
      this.stopHeroSlideshow();
      vaelithWeatherFX.unmount();
      this.architect.prepareModule(modKey).then(() => {
        if (this.activeView !== 'architect' || this.architectModule !== modKey) return;
        this.render();
        window.scrollTo({ top: 0, behavior: 'instant' });
        this.architect.mountActiveModule(modKey, extraArg);
      });
      return;
    }

    if (mainRoute === 'world' && subParam) {
      this.activeView = 'zone';
      this.activeSection = 'world';
      this.activeZoneId = subParam;
      this.stopHeroSlideshow();
      this.render();
      window.scrollTo({ top: 0, behavior: 'instant' });
      const zoneObj = findZone(subParam);
      const canvas = document.getElementById('v-zone-weather-canvas');
      if (canvas) {
        vaelithWeatherFX.mount(canvas, zoneObj.weatherMode || 'veil_mist');
      }
      return;
    }

    // Otherwise: Main Page ('awakening', 'world', 'sanctuary')
    const wasHome = this.activeView === 'home';
    this.activeView = 'home';
    this.activeSection = ['awakening', 'world', 'sanctuary'].includes(mainRoute) ? mainRoute : 'awakening';

    if (!wasHome || isInitial || !document.getElementById('sec-awakening')) {
      this.render();
    } else {
      this.updateActiveNav();
    }

    if (this.activeSection && !isInitial) {
      this.scrollToSection(this.activeSection);
    }
  }

  navigateTo(route) {
    if (this.soundActive) vaelithSoundscape.playStoneClick();
    const targetHash = `#/${route}`;
    if (window.location.hash === targetHash) {
      this.handleRoute(false);
    } else {
      window.location.hash = targetHash;
    }
  }

  openZonePage(zoneId) {
    this.navigateTo(`world/${zoneId}`);
  }

  openWikiSection(sec) {
    this.wiki.activeSection = sec;
    this.navigateTo(`archives/${sec}`);
  }

  openWikiItem(itemId) {
    this.wiki.activeSection = 'items';
    this.navigateTo('archives/items');
    setTimeout(() => {
      this.wiki.openItemDetailModal(itemId);
    }, 60);
  }

  openWikiQuest(questId) {
    this.wiki.activeSection = 'quests';
    this.navigateTo('archives/quests');
    setTimeout(() => {
      this.wiki.openQuestDetailModal(questId);
    }, 60);
  }

  scrollToSection(secId) {
    const target = document.getElementById(`sec-${secId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  setupScrollSpy() {
    if (this.scrollSpyObserver) {
      this.scrollSpyObserver.disconnect();
      this.scrollSpyObserver = null;
    }
    if (this.activeView !== 'home') return;

    const sections = ['awakening', 'world', 'sanctuary']
      .map(id => document.getElementById(`sec-${id}`))
      .filter(Boolean);

    if (sections.length === 0) return;

    this.scrollSpyObserver = new IntersectionObserver((entries) => {
      if (this.activeView !== 'home') return;
      // Pick the section with highest intersection ratio
      let bestEntry = null;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio) {
            bestEntry = entry;
          }
        }
      }
      if (bestEntry) {
        const secId = bestEntry.target.id.replace('sec-', '');
        if (secId && secId !== this.activeSection) {
          this.activeSection = secId;
          this.updateActiveNav();
          if (history.replaceState) {
            history.replaceState(null, '', `#/${secId}`);
          }
        }
      }
    }, {
      root: null,
      rootMargin: '-25% 0px -45% 0px',
      threshold: [0.1, 0.25, 0.5],
    });

    sections.forEach(sec => this.scrollSpyObserver.observe(sec));
  }

  updateActiveNav() {
    document.querySelectorAll('.v-nav-link').forEach(link => {
      const navKey = link.getAttribute('data-nav');
      if (navKey === this.activeSection) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });
  }

  render() {
    const root = document.getElementById('portal-root');
    if (!root) return;

    let mainHtml = '';
    if (this.activeView === 'archives') {
      mainHtml = `<main class="v-portal-viewport v-subpage-viewport" id="v-wiki-mount">${this.wiki.renderWikiLayout()}</main>`;
    } else if (this.activeView === 'architect') {
      mainHtml = `<main class="v-portal-viewport v-subpage-viewport">${this.architect.renderArchitectView(this.architectModule)}</main>`;
    } else if (this.activeView === 'contribute') {
      mainHtml = `<main class="v-portal-viewport v-subpage-viewport" id="v-contrib-mount">${this.contribute.render()}</main>`;
    } else if (this.activeView === 'zone') {
      mainHtml = `<main class="v-portal-viewport v-subpage-viewport">${renderWorldZoneSubpage(this.activeZoneId)}</main>`;
    } else if (this.activeView === 'showcase') {
      mainHtml = `<main class="v-portal-viewport v-subpage-viewport" id="vs-mount">${vaelithShowcase.render(this.showcasePage)}</main>`;
    } else {
      mainHtml = `
        <main class="v-portal-viewport">
          ${this.renderHeroSection()}
          ${this.renderWorldSection()}
          ${vaelithShowcase.renderHomeTeaser()}
          ${this.renderSubpagesTeaserStrip()}
          ${this.renderSanctuarySection()}
        </main>
      `;
    }

    const hideFooter = this.activeView === 'architect' && this.architectModule === 'studio';

    root.innerHTML = `
      ${this.renderHeader()}
      ${mainHtml}
      ${hideFooter ? '' : this.renderFooter()}
      ${this.renderFloatingControls()}
      ${this.renderLaunchModal()}
      ${this.renderLoginModal()}
    `;

    this.bindInteractiveElements();

    if (this.activeView === 'archives') {
      const wikiMount = document.getElementById('v-wiki-mount');
      if (wikiMount) this.wiki.bindEvents(wikiMount);
    } else if (this.activeView === 'contribute') {
      this.contribute.bindEvents();
    } else if (this.activeView === 'home') {
      this.initHeroSlideshowAndWeather();
      this.setupScrollSpy();
    } else if (this.activeView === 'showcase') {
      vaelithShowcase.mount(document.getElementById('vs-mount'), this.showcasePage);
    }
  }

  renderHeader() {
    const user = this.currentUser;
    const isDiscordLinked = user?.discord && user.discord.connected;

    return `
      <header class="v-portal-header">
        <div class="v-header-container">
          <a href="#/awakening" class="v-brand" aria-label="Emberwild Startseite" onclick="window.vaelithPortal.navigateTo('awakening'); return false;">
            <img src="assets/logo/logo_text.png" alt="Emberwild" class="v-brand-logo-img" />
          </a>

          <nav>
            <ul class="v-nav-menu" id="portal-nav-menu">
              <li>
                <a href="#/awakening" class="v-nav-link ${this.activeSection === 'awakening' ? 'active' : ''}" data-nav="awakening">
                  <span class="v-nav-link-main">${vaelithI18n.tp('nav.awakening')}</span>
                  <span class="v-nav-link-sub">Hauptseite & Story</span>
                </a>
              </li>
              <li>
                <a href="#/world" class="v-nav-link ${this.activeSection === 'world' ? 'active' : ''}" data-nav="world">
                  <span class="v-nav-link-main">${vaelithI18n.tp('nav.world')}</span>
                  <span class="v-nav-link-sub">Zonen & Regionen</span>
                </a>
              </li>
              <li class="vs-nav-item">
                <a href="#/spiel" class="v-nav-link ${this.activeSection === 'spiel' ? 'active' : ''}" data-nav="spiel">
                  <span class="v-nav-link-main">The Game</span>
                  <span class="v-nav-link-sub">Alles über das Spiel ▾</span>
                </a>
                <div class="vs-nav-drop">
                  <a href="#/spiel" class="vs-nav-drop-all">🎮 Übersicht: Das Spiel</a>
                  ${SHOWCASE_PAGES.map((p) => `<a href="#/spiel/${p.id}"><span>${p.icon}</span>${p.nav}</a>`).join('')}
                </div>
              </li>
              <li>
                <a href="#/archives" class="v-nav-link ${this.activeSection === 'archives' ? 'active' : ''}" data-nav="archives">
                  <span class="v-nav-link-main">${vaelithI18n.tp('nav.archives')}</span>
                  <span class="v-nav-link-sub">Die Wiki</span>
                </a>
              </li>
              <li class="vs-nav-item">
                <a href="#/architect" class="v-nav-link ${this.activeSection === 'architect' ? 'active' : ''}" data-nav="architect">
                  <span class="v-nav-link-main">${vaelithI18n.tp('nav.architect')}</span>
                  <span class="v-nav-link-sub">Editoren & Demos ▾</span>
                </a>
                <div class="vs-nav-drop">
                  <a href="#/architect" class="vs-nav-drop-all">🏛️ Übersicht: The Architect</a>
                  ${ARCHITECT_MODULES.map((m) => `<a href="#/architect/${m.id}"><span>${m.icon}</span>${m.title}<small>Demo</small></a>`).join('')}
                </div>
              </li>
              <li>
                <a href="#/contribute" class="v-nav-link ${this.activeSection === 'contribute' ? 'active' : ''}" data-nav="contribute">
                  <span class="v-nav-link-main">Mithelfen</span>
                  <span class="v-nav-link-sub">Content erstellen</span>
                </a>
              </li>
              <li>
                <a href="#/sanctuary" class="v-nav-link ${this.activeSection === 'sanctuary' ? 'active' : ''}" data-nav="sanctuary">
                  <span class="v-nav-link-main">The Sanctuary</span>
                  <span class="v-nav-link-sub">Multiplayer</span>
                </a>
              </li>
            </ul>
          </nav>

          <div class="v-header-actions">
            <!-- 1. "Spiel starten" Button (vor dem Profil/Login) -->
            <button class="v-btn-launch" id="btn-open-launch-modal">
              <span>⚔️</span>
              <span>${vaelithI18n.tp('nav.launch_game')}</span>
            </button>

            <!-- 2. Profil oder Login-Button ganz rechts außen -->
            ${user ? `
              <div class="v-header-profile-wrap">
                <button class="v-profile-badge-btn" id="btn-toggle-profile" title="Spielerprofil & Account öffnen">
                  <div class="v-pbb-avatar-frame">
                    <img src="${user?.discord?.avatar || 'assets/icons/portraits/portrait_ironclad.png'}" alt="Avatar" class="v-pbb-avatar" />
                  </div>
                  <div class="v-pbb-meta">
                    <span class="v-pbb-name">${user.displayName || user.username}</span>
                    <span class="v-pbb-role">${user.role || 'Wanderer'}</span>
                  </div>
                  <span class="v-pbb-arrow">▾</span>
                </button>

                <!-- Floating Profile Flyout Dropdown -->
                <div class="v-profile-flyout ${this.isProfileFlyoutOpen ? 'open' : ''}" id="v-profile-flyout">
                  <div class="v-pfo-head">
                    <div class="v-pfo-avatar-lg">
                      <img src="${user?.discord?.avatar || 'assets/icons/portraits/portrait_ironclad.png'}" alt="Avatar" />
                    </div>
                    <div>
                      <h4 class="v-pfo-name">${user.displayName || user.username}</h4>
                      <span class="v-pfo-badge">Rang: ${user.role || 'Wanderer'}</span>
                      <div class="v-pfo-sub">ID: ${user.id.slice(0, 10)}...</div>
                    </div>
                  </div>

                  <div class="v-pfo-body">
                    <div class="v-pfo-discord-status ${isDiscordLinked ? 'linked' : ''}">
                      <span>💬 Discord:</span>
                      <strong>${isDiscordLinked ? `@${user.discord.username}` : 'Nicht verknüpft'}</strong>
                    </div>

                    <div class="v-pfo-links">
                      <a href="#/architect" class="v-pfo-link" onclick="window.vaelithPortal.navigateTo('architect'); window.vaelithPortal.closeProfileFlyout();">
                        <span>🏛️</span>
                        <span>3D-Studio & Eigene Baupläne</span>
                      </a>
                      <a href="#/archives" class="v-pfo-link" onclick="window.vaelithPortal.navigateTo('archives'); window.vaelithPortal.closeProfileFlyout();">
                        <span>📖</span>
                        <span>Wissensarchiv & Lesezeichen</span>
                      </a>
                      <a href="#/sanctuary" class="v-pfo-link" onclick="window.vaelithPortal.navigateTo('sanctuary'); window.vaelithPortal.closeProfileFlyout();">
                        <span>🏰</span>
                        <span>The Sanctuary (Multiplayer)</span>
                      </a>
                    </div>
                  </div>

                  <div class="v-pfo-footer">
                    <button class="v-btn-secondary v-btn-sm" id="btn-flyout-logout" style="width:100%; justify-content:center;">Abmelden</button>
                  </div>
                </div>
              </div>
            ` : `
              <button type="button" class="v-btn-login-header" id="btn-login-header" title="Anmelden oder Konto erstellen">
                <span>🔑</span>
                <span>Anmelden</span>
              </button>
            `}

            <button class="v-mobile-toggle" id="btn-mobile-menu">☰</button>
          </div>
        </div>
      </header>
    `;
  }

  // ---------------------------------------------------------------------------
  // FIXED CONTROLS FOOTER (BOTTOM RIGHT: SOUND, LANGUAGE, THEME DROPDOWN)
  // ---------------------------------------------------------------------------
  renderFloatingControls() {
    const lang = vaelithI18n.getLang();
    const currentTheme = vaelithTheme.getTheme();
    const isSound = vaelithTheme.isSoundEnabled();

    return `
      <aside class="v-portal-floating-controls" id="v-portal-floating-controls" aria-label="Portal Einstellungen">
        <!-- Sprachauswahl -->
        <button class="v-pfc-btn" id="btn-toggle-lang" title="Sprache wechseln (DE / EN)">
          <span class="v-pfc-icon">🌐</span>
          <span class="v-pfc-label">${lang.toUpperCase()}</span>
        </button>

        <!-- Themewahl als echtes Dropdown -->
        <div class="v-pfc-theme-wrap" title="Portal-Design / Farbthema wählen">
          <span class="v-pfc-icon">🎨</span>
          <select class="v-pfc-theme-select" id="sel-portal-theme" aria-label="Theme wählen">
            ${THEMES.map(t => `
              <option value="${t.id}" ${t.id === currentTheme ? 'selected' : ''}>
                ${t.name}
              </option>
            `).join('')}
          </select>
        </div>

        <!-- Tonsteuerung -->
        <button class="v-pfc-btn ${isSound ? 'active' : ''}" id="btn-toggle-sound" title="${isSound ? 'Ton ausschalten' : 'Hintergrund-Klangteppich aktivieren'}">
          <span class="v-pfc-icon">${isSound ? '🔊' : '🔇'}</span>
          <span class="v-pfc-label">${isSound ? 'Ton An' : 'Ton Aus'}</span>
        </button>
      </aside>
    `;
  }

  toggleProfileFlyout() {
    this.isProfileFlyoutOpen = !this.isProfileFlyoutOpen;
    const flyout = document.getElementById('v-profile-flyout');
    if (flyout) {
      flyout.classList.toggle('open', this.isProfileFlyoutOpen);
    }
  }

  closeProfileFlyout() {
    this.isProfileFlyoutOpen = false;
    const flyout = document.getElementById('v-profile-flyout');
    if (flyout) {
      flyout.classList.remove('open');
    }
  }

  // ---------------------------------------------------------------------------
  // 1. HERO HEADER WITH GLOWING "VAELITH" TITLE, STORY SLIDESHOW & WEATHER FX
  // ---------------------------------------------------------------------------
  renderHeroSection() {
    const slide = HERO_SLIDES[this.currentSlideIndex] || HERO_SLIDES[0];

    return `
      <section class="v-hero-section" id="sec-awakening">
        <!-- Slideshow Background Frames -->
        <div class="v-hero-slides-stack" id="v-hero-slides-stack">
          ${HERO_SLIDES.map((s, idx) => `
            <div
              class="v-hero-slide-bg ${idx === this.currentSlideIndex ? 'active' : ''}"
              data-slide-idx="${idx}"
              style="background-image: url('${s.bgImage}');"
            ></div>
          `).join('')}
        </div>

        <!-- Real-Time Environmental & Weather Canvas Overlay (Thunder, Rain, Mist, Particles) -->
        <canvas id="v-hero-weather-canvas" class="v-hero-weather-canvas"></canvas>
        <div class="v-hero-overlay"></div>

        <!-- Central Cinematic Story Stage -->
        <div class="v-hero-content">
          <!-- High-End Glowing Animated VAELITH Monumental Title -->
          <div class="v-hero-logo-stage">
            <div class="v-hero-logo-aura"></div>
            <h1 class="v-hero-logo-glow" data-text="VAELITH">VAELITH</h1>
          </div>

          <!-- Discrete Chapter Marker directly beneath title -->
          <div class="v-hero-chapter-line">
            <span class="v-hero-chapter-txt" id="v-hero-chapter-txt">${slide.chapter}</span>
            <span class="v-hero-chapter-sep">·</span>
            <span class="v-hero-story-title" id="v-hero-story-title">${slide.title}</span>
          </div>

          <!-- Pure, Subtle Story Narrative (Discreet, seamlessly embedded) -->
          <div class="v-hero-story-container" id="v-hero-story-container">
            <p class="v-hero-narrative" id="v-hero-narrative">${slide.narrative}</p>
          </div>
        </div>

        <!-- Minimalist Navigation Arrows & Progress - Anchored near bottom edge -->
        <div class="v-hero-slideshow-nav">
          <button class="v-slide-arrow-btn" id="v-slide-prev" title="Vorheriges Kapitel" aria-label="Vorheriges Kapitel">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div class="v-slide-counter" id="v-slide-counter">
            <span class="v-sc-current">${this.currentSlideIndex + 1}</span>
            <span class="v-sc-sep">/</span>
            <span class="v-sc-total">${HERO_SLIDES.length}</span>
          </div>
          <button class="v-slide-arrow-btn" id="v-slide-next" title="Nächstes Kapitel" aria-label="Nächstes Kapitel">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
      </section>
    `;
  }

  initHeroSlideshowAndWeather() {
    const canvas = document.getElementById('v-hero-weather-canvas');
    const slide = HERO_SLIDES[this.currentSlideIndex] || HERO_SLIDES[0];
    if (canvas) {
      vaelithWeatherFX.mount(canvas, slide.weatherMode);
    }
    this.startHeroSlideshow();
  }

  startHeroSlideshow() {
    this.stopHeroSlideshow();
    this.slideTimer = setInterval(() => {
      if (!this.slidePaused && this.activeView === 'home') {
        this.goToSlide((this.currentSlideIndex + 1) % HERO_SLIDES.length);
      }
    }, 11000);
  }

  stopHeroSlideshow() {
    if (this.slideTimer) {
      clearInterval(this.slideTimer);
      this.slideTimer = null;
    }
  }

  goToSlide(index) {
    this.currentSlideIndex = (index + HERO_SLIDES.length) % HERO_SLIDES.length;
    const slide = HERO_SLIDES[this.currentSlideIndex];

    // Update background layers
    document.querySelectorAll('.v-hero-slide-bg').forEach((el, idx) => {
      el.classList.toggle('active', idx === this.currentSlideIndex);
    });

    // Update chapter line & narrative
    const chapterEl = document.getElementById('v-hero-chapter-txt');
    const titleEl = document.getElementById('v-hero-story-title');
    const narEl = document.getElementById('v-hero-narrative');
    const counterCur = document.querySelector('.v-sc-current');

    if (chapterEl) chapterEl.textContent = slide.chapter;
    if (titleEl) titleEl.textContent = slide.title;
    if (narEl) narEl.textContent = slide.narrative;
    if (counterCur) counterCur.textContent = String(this.currentSlideIndex + 1);

    // Switch real-time weather FX mode
    vaelithWeatherFX.setMode(slide.weatherMode);
  }

  // ---------------------------------------------------------------------------
  // 2. UNIFIED "THE WORLD" SECTION (COMBINED DUALITY & WORLD ZONE ATLAS)
  // ---------------------------------------------------------------------------
  setRealmFilter(realm) {
    this.worldRealmFilter = realm;
    this.render();
    if (this.soundActive) vaelithSoundscape.playStoneClick();
  }

  renderWorldSection() {
    const zones = this.worldRealmFilter === 'all'
      ? VAELITH_WORLD_ZONES
      : VAELITH_WORLD_ZONES.filter(z => z.realm === this.worldRealmFilter);

    const oberweltZones = VAELITH_WORLD_ZONES.filter(z => z.realm === 'oberwelt');
    const unterweltZones = VAELITH_WORLD_ZONES.filter(z => z.realm === 'unterwelt' || z.realm === 'vaelith');

    return `
      <section class="v-world-section" id="sec-world">
        <div class="v-container">
          <!-- Dignified, compact section header without sprawling 5-line clutter -->
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">ARDUN & ULDRUN · ATLAS DER ZWEI WELTEN</div>
            <h2 class="v-title-monumental v-title-compact">Die Reiche von Vaelith</h2>
            <p class="v-lead-text">
              Zwei getrennte Zivilisationen, verbunden durch ein uraltes Geflecht. Wähle eine Weltansicht als Hauptkategorie oder erkunde direkt die regionalen Zonen.
            </p>
          </div>

          <!-- THE TWO PRIMARY WORLD REALITIES AS INTERACTIVE MAIN CATEGORIES -->
          <div class="v-duality-main-row">
            <!-- 1. Oberwelt Card (Hauptkategorie) -->
            <div
              class="v-duality-main-card ${this.worldRealmFilter === 'oberwelt' ? 'selected' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('${this.worldRealmFilter === 'oberwelt' ? 'all' : 'oberwelt'}')"
            >
              <div class="v-dmc-bg" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.2) 0%, rgba(13,12,11,0.94) 100%), url('assets/portal/overworld.jpg');"></div>
              <div class="v-dmc-content">
                <div class="v-dmc-badge">☀️ HAUPTKATEGORIE: OBERWELT</div>
                <h3 class="v-dmc-title">Ardun · Sonnenglanz & Bollwerk</h3>
                <p class="v-dmc-desc">
                  Die Provinzen der Oberwelt mit Burg Hallstein, den Wendelauen, dem Klangturm und Schauplätzen vom Welkmoor bis Stillfurt. Geprägt von Fachwerk, Quaderstein und wärmenden Schmiedefeuern.
                </p>
                <div class="v-dmc-footer">
                  <span class="v-dmc-count">🏛️ ${oberweltZones.length} Regionen</span>
                  <span class="v-dmc-action">${this.worldRealmFilter === 'oberwelt' ? '✓ Filter aktiv (Klick zum Lösen)' : 'Regionen filtern →'}</span>
                </div>
              </div>
            </div>

            <!-- 2. Unterwelt Card (Hauptkategorie) -->
            <div
              class="v-duality-main-card ${this.worldRealmFilter === 'unterwelt' ? 'selected' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('${this.worldRealmFilter === 'unterwelt' ? 'all' : 'unterwelt'}')"
            >
              <div class="v-dmc-bg" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.2) 0%, rgba(13,12,11,0.94) 100%), url('assets/portal/underworld.jpg');"></div>
              <div class="v-dmc-content">
                <div class="v-dmc-badge">🔥 HAUPTKATEGORIE: UNTERWELT</div>
                <h3 class="v-dmc-title">Uldrun · Kristallhalle & Tiefenwerke</h3>
                <p class="v-dmc-desc">
                  Die Stadt unter dem Stein: Erzhalden, Königshallen, Kristallschmieden und Tiefenwerke, verbunden durch ein Netz alter Stationen. Davor die Schwelle – Archiv, Glutschächte und die stille Station.
                </p>
                <div class="v-dmc-footer">
                  <span class="v-dmc-count">🔮 ${unterweltZones.length} Regionen</span>
                  <span class="v-dmc-action">${this.worldRealmFilter === 'unterwelt' ? '✓ Filter aktiv (Klick zum Lösen)' : 'Regionen filtern →'}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Fine-Grained Subcategory Filter Pills -->
          <div class="v-world-filter-bar">
            <button
              class="v-world-filter-btn ${this.worldRealmFilter === 'all' ? 'active' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('all')"
            >
              🌍 Alle Regionen (${VAELITH_WORLD_ZONES.length})
            </button>
            <button
              class="v-world-filter-btn ${this.worldRealmFilter === 'oberwelt' ? 'active' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('oberwelt')"
            >
              ☀️ Nur Oberwelt (${oberweltZones.length})
            </button>
            <button
              class="v-world-filter-btn ${this.worldRealmFilter === 'unterwelt' ? 'active' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('unterwelt')"
            >
              🔥 Nur Unterwelt (${VAELITH_WORLD_ZONES.filter(z => z.realm === 'unterwelt').length})
            </button>
            <button
              class="v-world-filter-btn ${this.worldRealmFilter === 'vaelith' ? 'active' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('vaelith')"
            >
              ✨ Schwelle & Geflecht (${VAELITH_WORLD_ZONES.filter(z => z.realm === 'vaelith').length})
            </button>
          </div>

          <!-- Clickable Region Cards (Subcategories) with Comprehensive Info -->
          <div class="v-region-grid v-region-grid-interactive">
            ${zones.map(zone => {
              const questCount = questsOf(zone).length;
              return `
                <article
                  class="v-region-card v-region-card-clickable"
                  onclick="window.vaelithPortal.openZonePage('${zone.id}')"
                >
                  <div class="v-region-card-banner" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.15) 0%, rgba(13,12,11,0.92) 100%), url('${zone.heroImage}');">
                    <span class="v-region-civ">${zone.realmLabel}</span>
                    <span class="v-region-danger">${zone.dangerLevel.split(' (')[0]}</span>
                  </div>

                  <div class="v-region-card-body">
                    <h3 class="v-region-name">${zone.name}</h3>
                    <div class="v-region-sub">${zone.subtitle}</div>
                    <p class="v-region-desc">${zone.summary}</p>

                    <div class="v-region-landmarks-preview">
                      ${zone.landmarks.slice(0, 3).map(lm => `
                        <span class="v-rlp-chip">📍 ${lm.name}</span>
                      `).join('')}
                    </div>

                    <div class="v-region-card-footer">
                      <span class="v-rcf-stat">📜 ${questCount} Quests · 🌦️ ${zone.climate.split(',')[0]}</span>
                      <span class="v-rcf-cta">Regions-Unterseite öffnen →</span>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    `;
  }

  // ---------------------------------------------------------------------------
  // 3. ELEVATED, HIGHLY INTERACTIVE GATEWAYS (THE ARCHIVES & THE ARCHITECT)
  // ---------------------------------------------------------------------------
  setArchiveTeaserTab(tabKey) {
    this.activeArchiveTeaserTab = tabKey;
    const tabBtns = document.querySelectorAll('.v-gat-tab-btn');
    tabBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-gat-tab') === tabKey));
    const views = document.querySelectorAll('.v-gat-view');
    views.forEach(v => v.classList.toggle('active', v.getAttribute('data-gat-view') === tabKey));
    if (this.soundActive) vaelithSoundscape.playStoneClick();
  }

  setArchitectTeaserPreset(presetKey) {
    this.activeArchitectPreset = presetKey;
    const btns = document.querySelectorAll('.v-arch-preset-btn');
    btns.forEach(b => b.classList.toggle('active', b.getAttribute('data-arch-preset') === presetKey));
    const titleEl = document.getElementById('v-arch-preview-title');
    const descEl = document.getElementById('v-arch-preview-desc');
    const imgEl = document.getElementById('v-arch-preview-img');

    if (presetKey === 'cottage') {
      if (titleEl) titleEl.textContent = 'Fachwerk-Bauernhaus (Zweistöckig)';
      if (descEl) descEl.textContent = 'Klassisches Wohnhaus mit Dielenboden, Fensterfront, Ziegeldach und Balkon.';
      if (imgEl) imgEl.src = 'assets/portal/hero_veil.jpg';
    } else if (presetKey === 'tavern') {
      if (titleEl) titleEl.textContent = 'Taverne Zum Goldenen Funken';
      if (descEl) descEl.textContent = 'Prunkvolle Festhalle mit massivem Bruchstein, Eichendielen und 6x6 Ziegeldach.';
      if (imgEl) imgEl.src = 'assets/portal/overworld.jpg';
    } else {
      if (titleEl) titleEl.textContent = 'Wachturm der Wendelauen';
      if (descEl) descEl.textContent = 'Verteidigungsturm mit Zinnen, Quadersteinsockel und 360-Grad Aussichtsplattform.';
      if (imgEl) imgEl.src = 'assets/portal/underworld.jpg';
    }
    if (this.soundActive) vaelithSoundscape.playStoneClick();
  }

  renderSubpagesTeaserStrip() {
    const totalItems = itemCatalogue.getAll().length;
    const totalRecipes = itemCatalogue.getRecipes().length;
    const totalQuests = questCatalogue.getAll().length;
    const totalNpcs = npcCatalogue.getAll().length;

    const sampleLegendaries = itemCatalogue.getAll(it => it.rarityGrade === 'R5' || it.rarityGrade === 'R6').slice(0, 3);
    const sampleQuests = questCatalogue.getAll().slice(0, 3);
    const sampleNpcs = npcCatalogue.getAll().slice(0, 3);

    return `
      <section class="v-subpages-gateway-section">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact" style="margin-bottom:32px;">
            <div class="v-eyebrow">PORTAL-WERKZEUGE & ENZYKLOPÄDIE</div>
            <h2 class="v-title-monumental v-title-compact">Zwei Säulen des Portals</h2>
            <p class="v-lead-text">
              Tauche ein in das allumfassende Wissensarchiv oder gestalte deine eigenen Gebäude direkt im 3D-WebGL-Studio.
            </p>
          </div>

          <div class="v-gateway-grid v-gateway-grid-elevated">
            <!-- =========================================================
                 GATEWAY 1: THE ARCHIVES (Interaktive Wiki-Vorschau)
                 ========================================================= -->
            <div class="v-gateway-card v-gc-elevated">
              <div class="v-gc-header">
                <div class="v-gc-badge">📖 ENZYKLOPÄDIE & DATENBANK</div>
                <h3 class="v-gc-title">The Archives · Das Wissensarchiv</h3>
                <p class="v-gc-lead">
                  Vollständig katalogisiert: Über <strong>${totalItems.toLocaleString('de-DE')} Items</strong> (R1–R6),
                  <strong>${totalRecipes} Handwerksrezepte</strong>, <strong>${totalQuests} Quests</strong> und <strong>${totalNpcs} NPCs</strong> mit In-Game Tooltips.
                </p>

                <!-- Search Input with direct wiki redirection -->
                <div class="v-gc-search-box">
                  <span class="v-gcs-icon">🔍</span>
                  <input
                    type="text"
                    class="v-gcs-input"
                    placeholder="Waffe, Quest, NPC oder Erz suchen & Enter drücken..."
                    onkeydown="if(event.key==='Enter'){ window.vaelithPortal.wiki.searchQuery=this.value; window.vaelithPortal.navigateTo('archives'); }"
                  />
                </div>

                <!-- Interactive Category Preview Tabs -->
                <div class="v-gat-tabs-bar">
                  <button
                    class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'items' ? 'active' : ''}"
                    data-gat-tab="items"
                    onclick="window.vaelithPortal.setArchiveTeaserTab('items')"
                  >
                    ⚔️ Items
                  </button>
                  <button
                    class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'quests' ? 'active' : ''}"
                    data-gat-tab="quests"
                    onclick="window.vaelithPortal.setArchiveTeaserTab('quests')"
                  >
                    📜 Quests
                  </button>
                  <button
                    class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'npcs' ? 'active' : ''}"
                    data-gat-tab="npcs"
                    onclick="window.vaelithPortal.setArchiveTeaserTab('npcs')"
                  >
                    👥 Personen
                  </button>
                  <button
                    class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'lore' ? 'active' : ''}"
                    data-gat-tab="lore"
                    onclick="window.vaelithPortal.setArchiveTeaserTab('lore')"
                  >
                    🏛️ Chronik
                  </button>
                </div>
              </div>

              <!-- Interactive Tab Views Container -->
              <div class="v-gat-content-stage">
                <!-- View Items -->
                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'items' ? 'active' : ''}" data-gat-view="items">
                  <div class="v-gat-items-preview">
                    ${sampleLegendaries.map(it => `
                      <div class="v-gat-item-row" onclick="window.vaelithPortal.openWikiItem('${it.id}')">
                        <span class="v-gir-icon">${it.icon || '⚔️'}</span>
                        <div class="v-gir-details">
                          <strong class="v-gir-name" style="color:var(--v-pale-gold);">${it.name}</strong>
                          <span class="v-gir-sub">${it.rarityGrade || 'R5'} · ${itemCatalogue.getCategoryName(it.category)}</span>
                        </div>
                        <span class="v-wic-inspect-link">Inspektor →</span>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <!-- View Quests -->
                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'quests' ? 'active' : ''}" data-gat-view="quests">
                  <div class="v-gat-items-preview">
                    ${sampleQuests.map(q => `
                      <div class="v-gat-item-row" onclick="window.vaelithPortal.openWikiQuest('${q.id}')">
                        <span class="v-gir-icon">📜</span>
                        <div class="v-gir-details">
                          <strong class="v-gir-name">${portalDe.quests?.[q.id]?.title || questCatalogue.getTitle(q) || q.title}</strong>
                          <span class="v-gir-sub">Akt ${q.act || 1} · ${q.kind === 'main' ? 'Hauptquest' : 'Nebenquest'}</span>
                        </div>
                        <span class="v-wic-inspect-link">Details →</span>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <!-- View NPCs -->
                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'npcs' ? 'active' : ''}" data-gat-view="npcs">
                  <div class="v-gat-items-preview">
                    ${sampleNpcs.map(n => `
                      <div class="v-gat-item-row" onclick="window.vaelithPortal.openWikiSection('npcs')">
                        <span class="v-gir-icon">${n.gender === 'female' ? '🧝‍♀️' : '🧙‍♂️'}</span>
                        <div class="v-gir-details">
                          <strong class="v-gir-name">${n.name}</strong>
                          <span class="v-gir-sub">${n.jobTitle || n.title}</span>
                        </div>
                        <span class="v-wic-inspect-link">Profil →</span>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <!-- View Lore -->
                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'lore' ? 'active' : ''}" data-gat-view="lore">
                  <div class="v-gat-lore-teaser">
                    <p style="font-style:italic; font-size:13.5px; color:var(--v-text-secondary); margin:0 0 10px;">
                      „Das Amulett aus Bernstein und Tiefenbasalt pulsiert in deiner Hand. Vor dir öffnet sich der zerrissene Schleier zweier Welten...“
                    </p>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                      <a class="v-rlp-chip" href="#/spiel/geschichte">Teil I: Das Vermächtnis</a>
                      <a class="v-rlp-chip" href="#/spiel/geschichte">Teil II: Die vergessene Vergangenheit</a>
                      <a class="v-rlp-chip" href="#/spiel/geschichte">Akt III: Die verborgene Welt</a>
                      <a class="v-rlp-chip" href="#/spiel/geschichte">Akt IV: Uldrun</a>
                    </div>
                  </div>
                </div>
              </div>

              <div class="v-gc-footer">
                <button class="v-btn-launch" style="width:100%; justify-content:center;" onclick="window.vaelithPortal.navigateTo('archives')">
                  <span>📖</span>
                  <span>The Archives (Wiki-Unterseite) öffnen →</span>
                </button>
              </div>
            </div>

            <!-- =========================================================
                 GATEWAY 2: THE ARCHITECT (Interaktives 3D-Studio Showcase)
                 ========================================================= -->
            <div class="v-gateway-card v-gc-elevated">
              <div class="v-gc-header">
                <div class="v-gc-badge" style="color:var(--v-accent-energy); border-color:rgba(46,211,198,0.3);">
                  🏛️ EINGEBETTETES 3D-STUDIO
                </div>
                <h3 class="v-gc-title">The Architect · 3D-Designer</h3>
                <p class="v-gc-lead">
                  Erstelle, editiere und inspiziere Bauwerke <strong>direkt im Browser ohne Spielstart</strong>.
                  Mit magnetischem 3D-Snapping, 14 Fassaden-Stilen, 6 Dachdeckungen und Mehrebenen-Planer.
                </p>

                <!-- Interactive Blueprint Presets Bar -->
                <div class="v-gat-tabs-bar">
                  <button
                    class="v-gat-tab-btn v-arch-preset-btn ${this.activeArchitectPreset === 'cottage' ? 'active' : ''}"
                    data-arch-preset="cottage"
                    onclick="window.vaelithPortal.setArchitectTeaserPreset('cottage')"
                  >
                    🏡 Bauernhaus
                  </button>
                  <button
                    class="v-gat-tab-btn v-arch-preset-btn ${this.activeArchitectPreset === 'tavern' ? 'active' : ''}"
                    data-arch-preset="tavern"
                    onclick="window.vaelithPortal.setArchitectTeaserPreset('tavern')"
                  >
                    🍺 Taverne
                  </button>
                  <button
                    class="v-gat-tab-btn v-arch-preset-btn ${this.activeArchitectPreset === 'tower' ? 'active' : ''}"
                    data-arch-preset="tower"
                    onclick="window.vaelithPortal.setArchitectTeaserPreset('tower')"
                  >
                    🏰 Wachturm
                  </button>
                </div>
              </div>

              <!-- Interactive 3D Blueprint Preview Stage -->
              <div class="v-gat-content-stage">
                <div class="v-arch-preview-box">
                  <div class="v-arch-preview-screen">
                    <img id="v-arch-preview-img" src="assets/portal/hero_veil.jpg" alt="Blueprint Preview" class="v-arch-pimg" />
                    <div class="v-arch-grid-overlay"></div>
                    <div class="v-arch-3d-badge">3D WebGL Studio</div>
                  </div>
                  <div class="v-arch-info-block">
                    <strong id="v-arch-preview-title" style="color:var(--v-pale-gold); font-size:15px;">Fachwerk-Bauernhaus (Zweistöckig)</strong>
                    <p id="v-arch-preview-desc" style="font-size:12.5px; color:var(--v-text-secondary); margin:4px 0 10px;">
                      Klassisches Wohnhaus mit Dielenboden, Fensterfront, Ziegeldach und Balkon.
                    </p>
                    <div class="v-gc-pills" style="margin-top:0;">
                      <span>🧱 14 Fassaden-Stile</span>
                      <span>🏠 6 Dachdeckungen</span>
                      <span>⚡ Magnet-Snapping</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="v-gc-footer">
                <button class="v-btn-launch" style="width:100%; justify-content:center;" onclick="window.vaelithPortal.navigateTo('architect')">
                  <span>🏛️</span>
                  <span>The Architect: 3D-, Dungeon- & Audio-Demos öffnen →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // ---------------------------------------------------------------------------
  // 4. THE SANCTUARY (MULTIPLAYER PORTAL & REALM NEXUS OUTLOOK)
  // ---------------------------------------------------------------------------
  renderSanctuarySection() {
    return `
      <section class="v-sanctuary-section" id="sec-sanctuary">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">MULTIPLAYER-PORTAL · DER REICHS-NEXUS</div>
            <h2 class="v-title-monumental v-title-compact">The Sanctuary</h2>
            <p class="v-lead-text">
              Der zentrale Zufluchtsort und zukünftige Nexus für Multiplayer-Gilden, gemeinsame Reichs-Siedlungen und weltumspannende Expeditionen.
            </p>
          </div>

          <div class="v-sanctuary-nexus-grid">
            <!-- Feature Pillar 1 -->
            <div class="v-sng-card">
              <div class="v-sng-icon">🏰</div>
              <h3 class="v-sng-title">Gemeinsames Bauen & Reichs-Siedlungen</h3>
              <p class="v-sng-text">
                Gestalte monumentale Siedlungen im 3D-Designer vor und platziere sie mit deiner Gilde auf dedizierten Servern. Synchronisierte Ressourcenketten und gemeinschaftliche Baugenehmigungen.
              </p>
              <span class="v-sng-badge ready">✓ Bauplan-Bibliothek aktiv</span>
            </div>

            <!-- Feature Pillar 2 -->
            <div class="v-sng-card">
              <div class="v-sng-icon">⚔️</div>
              <h3 class="v-sng-title">Koop-Expeditionen in die Vaelith-Risse</h3>
              <p class="v-sng-text">
                Schließe dich mit bis zu 4 Spielern zusammen, um die instanziierten Archiv und versiegelten Erbauer-Gewölbe von Uldrun zu erkunden und R6-Resonanzsteine zu bergen.
              </p>
              <span class="v-sng-badge progress">⚡ In Entwicklung</span>
            </div>

            <!-- Feature Pillar 3 -->
            <div class="v-sng-card">
              <div class="v-sng-icon">⚖️</div>
              <h3 class="v-sng-title">Reichsweiter Live-Marktplatz</h3>
              <p class="v-sng-text">
                Wirtschaftssimulation und freier Handel: Verkaufe geerntete Oberwelt-Hölzer und Getreide an Handwerker in Uldrun oder handle seltene Dunkelstahl-Waffen mit dynamischen Wechselkursen.
              </p>
              <span class="v-sng-badge concept">💡 Konzept & Marktrechner</span>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  renderFooter() {
    return `
      <footer class="v-portal-footer">
        <div class="v-container">
          <div class="v-footer-content">
            <a href="#/awakening" class="v-brand" onclick="window.vaelithPortal.navigateTo('awakening'); return false;">
              <img src="assets/logo/logo_text.png" alt="Emberwild" class="v-brand-logo-img v-brand-logo-footer" />
            </a>

            <div style="display:flex; gap:20px; font-size:13px; flex-wrap:wrap;">
              <a href="#/awakening" style="color:var(--v-text-secondary); text-decoration:none;">The Awakening</a>
              <a href="#/world" style="color:var(--v-text-secondary); text-decoration:none;">The World</a>
              <a href="#/spiel" style="color:var(--v-text-secondary); text-decoration:none;">The Game</a>
              <a href="#/archives" style="color:var(--v-text-secondary); text-decoration:none;">The Archives</a>
              <a href="#/architect" style="color:var(--v-text-secondary); text-decoration:none;">The Architect</a>
              <a href="#/contribute" style="color:var(--v-accent-energy); text-decoration:none;">Mithelfen</a>
              <a href="#/sanctuary" style="color:var(--v-text-secondary); text-decoration:none;">The Sanctuary</a>
              <a href="admin.html" style="color:var(--v-pale-gold); text-decoration:none;">Admin-Suite</a>
            </div>
          </div>

          <div class="v-footer-bottom">
            <span>© 2026 Vaelith – The Fractured Veil · Offizielles Webportal & Spielarchitektur</span>
            <span>EmberEngine v2.0 · ${itemCatalogue.getAll().length.toLocaleString('de-DE')} Items · ${SHOWCASE_PAGES.map((p) => `<a href="#/spiel/${p.id}" style="color:inherit; text-decoration:none;">${p.nav}</a>`).join(' · ')}</span>
          </div>
        </div>
      </footer>
    `;
  }

  // ---------------------------------------------------------------------------
  // 4. SIMPLIFIED GAME LAUNCH DIALOG:
  // "Eintritt nach Vaelith" - "Spiel jetzt starten?" - "Abbruch" oder "Spiel starten"
  // ---------------------------------------------------------------------------
  renderLaunchModal() {
    return `
      <div class="v-modal-backdrop" id="launch-modal-backdrop">
        <div class="v-launch-modal ewk-sanctuary">
          <button type="button" class="ewk-sanctuary-close" id="btn-close-launch-modal">×</button>
          <div class="ewk-sanctuary-inner">
            <div class="ewk-sanctuary-head">
              <div class="fl l"></div>
              <div class="ewk-s-plaque">Eintritt nach Vaelith</div>
              <div class="fl"></div>
            </div>
            <p style="color:#efe0c4; font-family:var(--v-font-serif); font-style:italic; font-size:17px; line-height:1.6; margin:16px 0 24px;">
              Die Tore von Hallstein stehen offen. Spiel jetzt starten?
            </p>
            <div style="display:flex; gap:12px; justify-content:center;">
              <button type="button" class="ewk-btn sm" id="btn-cancel-launch" style="min-width:130px;">
                Abbruch
              </button>
              <a href="play.html" class="ewk-btn primary" id="btn-confirm-launch" style="padding:10px 26px; min-width:170px; text-decoration:none;">
                Spiel starten
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  renderLoginModal() {
    const isReg = this.loginTab === 'register';
    return `
      <div class="v-modal-backdrop" id="login-modal-backdrop">
        <div class="v-launch-modal v-portal-login-modal ewk-sanctuary">
          <button type="button" class="ewk-sanctuary-close" id="btn-close-login-modal">×</button>
          <div class="ewk-sanctuary-inner">
            <div class="ewk-sanctuary-head">
              <div class="fl l"></div>
              <div class="ewk-s-plaque">Reichskonto & Anmeldung</div>
              <div class="fl"></div>
            </div>

            <button type="button" class="v-login-discord-btn" id="btn-portal-discord-login" style="margin-top:14px;">
              <span>💬</span>
              <span>Mit Discord anmelden</span>
            </button>

            <div class="v-login-divider">oder mit Reichskonto</div>

            <div class="v-login-tabs">
              <button type="button" class="v-login-tab ${!isReg ? 'active' : ''}" id="v-ltab-login">Anmelden</button>
              <button type="button" class="v-login-tab ${isReg ? 'active' : ''}" id="v-ltab-register">Registrieren</button>
            </div>

            <div class="v-login-error" id="v-login-error"></div>

            <form id="v-portal-login-form">
              <div class="v-login-field">
                <label for="v-login-user">Benutzername</label>
                <input type="text" id="v-login-user" autocomplete="username" placeholder="Name deines Kontos" required />
              </div>
              <div class="v-login-field" id="v-login-email-row" style="display:${isReg ? 'block' : 'none'};">
                <label for="v-login-email">E-Mail (optional)</label>
                <input type="email" id="v-login-email" autocomplete="email" placeholder="name@reich.de" />
              </div>
              <div class="v-login-field">
                <label for="v-login-pass">Passwort</label>
                <input type="password" id="v-login-pass" autocomplete="${isReg ? 'new-password' : 'current-password'}" placeholder="••••••••" required />
              </div>
              <div class="v-login-field" id="v-login-pass2-row" style="display:${isReg ? 'block' : 'none'};">
                <label for="v-login-pass2">Passwort wiederholen</label>
                <input type="password" id="v-login-pass2" autocomplete="new-password" placeholder="••••••••" />
              </div>

              <button type="submit" class="ewk-btn primary" id="v-login-submit" style="width:100%; margin-top:6px;">
                ${isReg ? 'Konto erstellen & anmelden' : 'Anmelden'}
              </button>
            </form>

            <p class="v-login-note">
              Deine Anmeldung gilt nahtlos für das Webportal, das Spiel und freigeschaltete Werkzeuge.
            </p>
          </div>
        </div>
      </div>
    `;
  }

  openLoginModal(tab = 'login') {
    this.loginTab = tab;
    const bd = document.getElementById('login-modal-backdrop');
    if (bd) {
      this._syncLoginTabUI();
      bd.classList.add('open');
      setTimeout(() => document.getElementById('v-login-user')?.focus(), 80);
    }
    if (this.soundActive) vaelithSoundscape.playStoneClick();
  }

  closeLoginModal() {
    document.getElementById('login-modal-backdrop')?.classList.remove('open');
  }

  _syncLoginTabUI() {
    const isReg = this.loginTab === 'register';
    document.getElementById('v-ltab-login')?.classList.toggle('active', !isReg);
    document.getElementById('v-ltab-register')?.classList.toggle('active', isReg);
    const em = document.getElementById('v-login-email-row');
    const p2 = document.getElementById('v-login-pass2-row');
    const sub = document.getElementById('v-login-submit');
    const err = document.getElementById('v-login-error');
    if (em) em.style.display = isReg ? 'block' : 'none';
    if (p2) p2.style.display = isReg ? 'block' : 'none';
    if (sub) sub.textContent = isReg ? 'Konto erstellen & anmelden' : 'Anmelden';
    if (err) { err.textContent = ''; err.classList.remove('show'); }
  }

  async startPortalDiscordLogin() {
    // 1. If the Vaelith Node server is running with Discord OAuth configured, use the server flow
    if (this.serverConfig?.discord?.loginAvailable) {
      window.location.href = `/api/auth/discord/login?mode=login&return=${encodeURIComponent('/')}`;
      return;
    }

    // 2. Static / PHP hosting fallback: Discord Implicit Grant (returns cleanly to this portal!)
    const dcCfg = this.portalClientConfig?.discord || {};
    const clientId = String(dcCfg.clientId || '').trim();
    if (!clientId) {
      const err = document.getElementById('v-login-error');
      if (err) {
        err.textContent = 'Discord-Anmeldung ist auf diesem Server nicht hinterlegt. Nutze bitte dein Reichskonto unten (Anmelden / Registrieren).';
        err.classList.add('show');
      }
      return;
    }

    const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname);
    const cfgRedirect = dcCfg.redirectUri && !(!isLocalHost && /localhost|127\.0\.0\.1/i.test(dcCfg.redirectUri))
      ? dcCfg.redirectUri
      : '';
    const redirectUri = encodeURIComponent(cfgRedirect || `${window.location.origin}/`);
    const scope = encodeURIComponent(dcCfg.scope || 'identify email');
    try {
      sessionStorage.setItem('ew_discord_return', '__portal__');
      localStorage.setItem('ew_discord_return', '__portal__');
    } catch (e) {}
    window.location.href = `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${redirectUri}&response_type=token&scope=${scope}`;
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE WORLD ZONE SUBPAGE HELPERS (CATEGORIES & SUB-SEARCH)
  // ---------------------------------------------------------------------------
  filterZoneContent(query) {
    const q = (query || '').toLowerCase().trim();
    const rows = document.querySelectorAll('.v-zone-quest-row, .v-zone-mini-item, .v-zone-npc-row, .v-zone-landmark-item');
    rows.forEach(row => {
      const text = row.textContent.toLowerCase();
      row.style.display = (!q || text.includes(q)) ? '' : 'none';
    });
  }

  filterLandmarkType(type) {
    const pills = document.querySelectorAll('.v-zsp-pill');
    pills.forEach(p => p.classList.remove('active'));
    event?.target?.classList.add('active');

    const items = document.querySelectorAll('.v-zone-landmark-item');
    items.forEach((item, idx) => {
      if (type === 'all') {
        item.style.display = '';
      } else if (type === 'settlement') {
        item.style.display = (idx === 0 || idx === 1) ? '' : 'none';
      } else if (type === 'node') {
        item.style.display = (idx === 2 || idx === 0) ? '' : 'none';
      } else {
        item.style.display = (idx >= 2) ? '' : 'none';
      }
    });
  }

  switchZoneSubpageTab(tabKey) {
    const tabBtns = document.querySelectorAll('.v-zone-tab-btn');
    tabBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tabKey));

    const container = document.querySelector('.v-zone-body-container');
    if (container) {
      container.classList.toggle('single-panel-active', tabKey !== 'all');
    }

    const panels = document.querySelectorAll('.v-zone-panel');
    panels.forEach(p => {
      if (tabKey === 'all') {
        p.style.display = '';
      } else {
        p.style.display = p.getAttribute('data-panel') === tabKey ? '' : 'none';
      }
    });
    if (this.soundActive) vaelithSoundscape.playStoneClick();
  }

  openLaunchModal() {
    document.getElementById('launch-modal-backdrop')?.classList.add('open');
    if (this.soundActive) vaelithSoundscape.playStoneClick();
  }

  closeLaunchModal() {
    document.getElementById('launch-modal-backdrop')?.classList.remove('open');
  }

  bindInteractiveElements() {
    // Language Toggle
    document.getElementById('btn-toggle-lang')?.addEventListener('click', () => {
      const cur = vaelithI18n.getLang();
      const next = cur === 'de' ? 'en' : 'de';
      vaelithI18n.setLang(next);
      if (this.soundActive) vaelithSoundscape.playStoneClick();
    });

    // Theme Select Dropdown
    document.getElementById('sel-portal-theme')?.addEventListener('change', (e) => {
      const targetTheme = e.target.value;
      vaelithTheme.applyTheme(targetTheme);
      if (this.soundActive) vaelithSoundscape.playResonanceChime(440);
    });

    // Sound Toggle
    document.getElementById('btn-toggle-sound')?.addEventListener('click', () => {
      const enabled = vaelithTheme.toggleSound();
      this.soundActive = enabled;
      if (enabled) {
        vaelithSoundscape.startAmbience();
        vaelithSoundscape.playResonanceChime(580);
      } else {
        vaelithSoundscape.stopAmbience();
      }
      this.render();
    });

    // Profile flyout toggle
    document.getElementById('btn-toggle-profile')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleProfileFlyout();
    });

    document.addEventListener('click', (e) => {
      if (this.isProfileFlyoutOpen && !e.target.closest('.v-header-profile-wrap')) {
        this.closeProfileFlyout();
      }
    });

    document.getElementById('btn-flyout-logout')?.addEventListener('click', async () => {
      try {
        await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-vaelith-request': '1' } });
      } catch (e) {}
      try { authManager.logout(); } catch (e) {}
      localStorage.removeItem('emberwild_current_session_v1');
      this.currentUser = null;
      this.closeProfileFlyout();
      this.render();
    });

    // Zone Subpage Category Tabs
    document.querySelectorAll('.v-zone-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab') || 'all';
        this.switchZoneSubpageTab(tab);
      });
    });

    // Launch Modal bindings
    document.getElementById('btn-open-launch-modal')?.addEventListener('click', () => this.openLaunchModal());
    document.getElementById('btn-sanctuary-launch-game')?.addEventListener('click', () => this.openLaunchModal());
    document.getElementById('btn-close-launch-modal')?.addEventListener('click', () => this.closeLaunchModal());
    document.getElementById('btn-cancel-launch')?.addEventListener('click', () => this.closeLaunchModal());

    // Portal Login Modal bindings (works on Node AND static/PHP webhosting without 404!)
    document.getElementById('btn-login-header')?.addEventListener('click', () => this.openLoginModal('login'));
    document.getElementById('btn-close-login-modal')?.addEventListener('click', () => this.closeLoginModal());
    document.getElementById('login-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'login-modal-backdrop') this.closeLoginModal();
    });
    document.getElementById('v-ltab-login')?.addEventListener('click', () => { this.loginTab = 'login'; this._syncLoginTabUI(); });
    document.getElementById('v-ltab-register')?.addEventListener('click', () => { this.loginTab = 'register'; this._syncLoginTabUI(); });
    document.getElementById('btn-portal-discord-login')?.addEventListener('click', () => this.startPortalDiscordLogin());
    document.getElementById('v-portal-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('v-login-error');
      const showErr = (msg) => { if (err) { err.textContent = msg; err.classList.add('show'); } };
      if (err) err.classList.remove('show');
      const username = document.getElementById('v-login-user')?.value?.trim() || '';
      const password = document.getElementById('v-login-pass')?.value || '';
      if (!username || !password) return showErr('Bitte Benutzername und Passwort eingeben.');
      try {
        await authManager.init();
        let user = null;
        if (this.loginTab === 'register') {
          const pass2 = document.getElementById('v-login-pass2')?.value || '';
          if (password !== pass2) return showErr('Die Passwörter stimmen nicht überein.');
          const email = document.getElementById('v-login-email')?.value?.trim() || '';
          user = await authManager.register(username, password, { email, role: 'player' });
        } else {
          user = await authManager.login(username, password);
        }
        this.currentUser = user;
        this.closeLoginModal();
        this.render();
        this.architect.showPortalToast(`Willkommen, ${user.displayName || user.username}!`);
      } catch (ex) {
        showErr(ex?.message || 'Anmeldung fehlgeschlagen.');
      }
    });

    // Hero Slideshow controls
    document.getElementById('v-slide-prev')?.addEventListener('click', () => {
      this.goToSlide(this.currentSlideIndex - 1);
      this.startHeroSlideshow();
    });
    document.getElementById('v-slide-next')?.addEventListener('click', () => {
      this.goToSlide(this.currentSlideIndex + 1);
      this.startHeroSlideshow();
    });

    // World Realm filter buttons
    document.querySelectorAll('[data-realm-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.worldRealmFilter = btn.getAttribute('data-realm-filter') || 'all';
        this.render();
      });
    });

    // Logout
    document.getElementById('btn-logout-portal')?.addEventListener('click', async () => {
      try {
        await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-vaelith-request': '1' } });
      } catch (e) {}
      localStorage.removeItem('emberwild_current_session_v1');
      this.currentUser = null;
      this.render();
    });

    // Mobile Menu Toggle
    document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
      document.getElementById('portal-nav-menu')?.classList.toggle('open');
    });
  }
}

export const vaelithPortal = new VaelithPortalApp();
window.vaelithPortal = vaelithPortal;
