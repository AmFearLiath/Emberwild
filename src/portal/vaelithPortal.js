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
import { VAELITH_WORLD_ZONES, renderWorldZoneSubpage, findZone, questsOf, localizeZone } from './vaelithWorldZones.js';
import { vaelithShowcase, SHOWCASE_PAGES } from './vaelithShowcase.js';
import { authManager } from '../auth/authManager.js';
import { itemCatalogue } from '../core/catalog/itemCatalogue.js';
import { questCatalogue } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';
import { setArtVars } from '../ui/inventory/panelStyle.js';

const tp = (k, v) => vaelithI18n.tp(k, v);
const L = (v) => vaelithI18n.loc(v);

export const HERO_SLIDES = [
  {
    id: 'slide_awakening',
    chapter: { de: 'DIE CHRONIK DES ERWACHENS', en: 'THE CHRONICLE OF AWAKENING' },
    title: { de: 'Der Funke zweier Welten', en: 'The Spark of Two Worlds' },
    narrative: {
      de: 'Du schlägst die Augen auf, als der Donner über das verfallene Dach des Hauses deiner Mutter rollt. Regen prasselt gegen das brüchige Holz, doch in deiner Hand pulsiert ein fremdartiges Licht. Das Amulett aus Basalt und Bernstein, das dein Vater vor seinem Verschwinden zurückließ, erwacht zum ersten Mal zum Leben. Ein uralter Schleier reißt auf.',
      en: 'You open your eyes as thunder rolls across the worn roof of your mother’s cottage. Rain lashes the timber, yet a strange radiance pulses inside your palm. The basalt-and-amber amulet your father left behind awakens for the first time — and an ancient veil begins to part.',
    },
    bgImage: 'assets/portal/hero_veil.jpg',
    weatherMode: 'thunderstorm',
  },
  {
    id: 'slide_overworld_call',
    chapter: { de: 'DIE WENDELAUEN', en: 'THE WENDELAUEN' },
    title: { de: 'Der Pfad durch die Glut', en: 'The Path Through the Embers' },
    narrative: {
      de: 'Draußen vor den Toren von Hallstein weht der Wind goldenen Blütenstaub und verwehten Sand über die alten Grenzsteine. Die Wächter sprechen von Monstern und verbotenem Boden – doch jeder Schritt, den du setzt, lässt die im Boden verborgenen Leitungen summen. Du bist kein gewöhnlicher Wanderer; dein Blut ruft die schlummernden Resonanzknoten wach.',
      en: 'Beyond the gates of Hallstein, wind sweeps golden pollen and drifting ash across the ancient border stones. The watchmen speak of monsters and forbidden ground — yet every step you take makes the conduits buried beneath the earth hum. You are no ordinary traveler; your blood calls the dormant resonance nodes awake.',
    },
    bgImage: 'assets/portal/overworld.jpg',
    weatherMode: 'sunlit_pollen',
  },
  {
    id: 'slide_depths',
    chapter: { de: 'DIE STADT UNTER DEM STEIN', en: 'THE CITY BENEATH THE STONE' },
    title: { de: 'Die Lampen von Uldrun', en: 'The Lamps of Uldrun' },
    narrative: {
      de: 'Jenseits der stillen Station öffnet sich die Kristallhalle von Uldrun. Die Stadt unter dem Stein bleibt nur hell, weil ihre Bewohner reihum singen – doch seit zwei Jahrzehnten fehlt eine Stimme. Hier regierte einst König Ulrek, dein Vater, bevor er nach oben ging, um eine Brücke zwischen Himmel und Tiefe zu finden.',
      en: 'Beyond the Silent Station opens the Crystal Hall of Uldrun. The city beneath the stone stays bright only because its people take turns singing — yet for twenty years one voice has been missing. Here ruled King Ulrek, your father, before ascending in search of a bridge between sky and deep.',
    },
    bgImage: 'assets/portal/underworld.jpg',
    weatherMode: 'underworld_embers',
  },
  {
    id: 'slide_weave_destiny',
    chapter: { de: 'DAS NEUE ZEITALTER', en: 'THE NEW AGE' },
    title: { de: 'Die Architekten der Zukunft', en: 'The Architects of Tomorrow' },
    narrative: {
      de: 'Wenn die sieben Resonanzstufen des Vaelith-Geflechts ineinandergreifen, schwindet der Bruch der Jahrhunderte. Städte wachsen empor, wo zuvor nur Trümmer lagen. Du stehst an der Schwelle, die beiden Zivilisationen zu vereinen – nicht als Bezwinger, sondern als Baumeister eines neuen Reiches.',
      en: 'When the seven resonance stages of the Vaelith Weave interlock, the fracture of centuries yields. Cities rise where only ruins stood. You stand at the threshold to reunite both civilizations — not as a conqueror, but as the architect of a new realm.',
    },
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
                  <span class="v-nav-link-main">${tp('nav.awakening')}</span>
                  <span class="v-nav-link-sub">${tp('nav.awakening.sub')}</span>
                </a>
              </li>
              <li>
                <a href="#/world" class="v-nav-link ${this.activeSection === 'world' ? 'active' : ''}" data-nav="world">
                  <span class="v-nav-link-main">${tp('nav.world')}</span>
                  <span class="v-nav-link-sub">${tp('nav.world.sub')}</span>
                </a>
              </li>
              <li class="vs-nav-item">
                <a href="#/spiel" class="v-nav-link ${this.activeSection === 'spiel' ? 'active' : ''}" data-nav="spiel">
                  <span class="v-nav-link-main">${tp('nav.game')}</span>
                  <span class="v-nav-link-sub">${tp('nav.game.sub')}</span>
                </a>
                <div class="vs-nav-drop">
                  <a href="#/spiel" class="vs-nav-drop-all">🎮 ${tp('nav.game.all')}</a>
                  ${SHOWCASE_PAGES.map((p) => `<a href="#/spiel/${p.id}"><span>${p.icon}</span>${L(p.nav)}</a>`).join('')}
                </div>
              </li>
              <li>
                <a href="#/archives" class="v-nav-link ${this.activeSection === 'archives' ? 'active' : ''}" data-nav="archives">
                  <span class="v-nav-link-main">${tp('nav.archives')}</span>
                  <span class="v-nav-link-sub">${tp('nav.archives.sub')}</span>
                </a>
              </li>
              <li class="vs-nav-item">
                <a href="#/architect" class="v-nav-link ${this.activeSection === 'architect' ? 'active' : ''}" data-nav="architect">
                  <span class="v-nav-link-main">${tp('nav.architect')}</span>
                  <span class="v-nav-link-sub">${tp('nav.architect.sub')}</span>
                </a>
                <div class="vs-nav-drop">
                  <a href="#/architect" class="vs-nav-drop-all">🏛️ ${tp('nav.architect.all')}</a>
                  ${ARCHITECT_MODULES.map((m) => `<a href="#/architect/${m.id}"><span>${m.icon}</span>${L(m.title)}<small>${tp('nav.architect.demo')}</small></a>`).join('')}
                </div>
              </li>
              <li>
                <a href="#/contribute" class="v-nav-link ${this.activeSection === 'contribute' ? 'active' : ''}" data-nav="contribute">
                  <span class="v-nav-link-main">${tp('nav.contribute')}</span>
                  <span class="v-nav-link-sub">${tp('nav.contribute.sub')}</span>
                </a>
              </li>
              <li>
                <a href="#/sanctuary" class="v-nav-link ${this.activeSection === 'sanctuary' ? 'active' : ''}" data-nav="sanctuary">
                  <span class="v-nav-link-main">${tp('nav.sanctuary')}</span>
                  <span class="v-nav-link-sub">${tp('nav.sanctuary.sub')}</span>
                </a>
              </li>
            </ul>
          </nav>

          <div class="v-header-actions">
            <!-- 1. "Spiel starten" Button (vor dem Profil/Login) -->
            <button class="v-btn-launch" id="btn-open-launch-modal">
              <span>⚔️</span>
              <span>${tp('nav.launch_game')}</span>
            </button>

            <!-- 2. Profil oder Login-Button ganz rechts außen -->
            ${user ? `
              <div class="v-header-profile-wrap">
                <button class="v-profile-badge-btn" id="btn-toggle-profile" title="${tp('nav.profile.tip')}">
                  <div class="v-pbb-avatar-frame">
                    <img src="${user?.discord?.avatar || 'assets/icons/portraits/portrait_ironclad.png'}" alt="Avatar" class="v-pbb-avatar" />
                  </div>
                  <div class="v-pbb-meta">
                    <span class="v-pbb-name">${user.displayName || user.username}</span>
                    <span class="v-pbb-role">${user.role || tp('nav.profile.wanderer')}</span>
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
                      <span class="v-pfo-badge">${tp('nav.profile.rank')}: ${user.role || tp('nav.profile.wanderer')}</span>
                      <div class="v-pfo-sub">ID: ${user.id.slice(0, 10)}...</div>
                    </div>
                  </div>

                  <div class="v-pfo-body">
                    <div class="v-pfo-discord-status ${isDiscordLinked ? 'linked' : ''}">
                      <span>💬 Discord:</span>
                      <strong>${isDiscordLinked ? `@${user.discord.username}` : tp('nav.profile.not_linked')}</strong>
                    </div>

                    <div class="v-pfo-links">
                      <a href="#/architect" class="v-pfo-link" onclick="window.vaelithPortal.navigateTo('architect'); window.vaelithPortal.closeProfileFlyout();">
                        <span>🏛️</span>
                        <span>${tp('nav.profile.studio')}</span>
                      </a>
                      <a href="#/archives" class="v-pfo-link" onclick="window.vaelithPortal.navigateTo('archives'); window.vaelithPortal.closeProfileFlyout();">
                        <span>📖</span>
                        <span>${tp('nav.profile.wiki')}</span>
                      </a>
                      <a href="#/sanctuary" class="v-pfo-link" onclick="window.vaelithPortal.navigateTo('sanctuary'); window.vaelithPortal.closeProfileFlyout();">
                        <span>🏰</span>
                        <span>${tp('nav.profile.sanctuary')}</span>
                      </a>
                    </div>
                  </div>

                  <div class="v-pfo-footer">
                    <button class="v-btn-secondary v-btn-sm" id="btn-flyout-logout" style="width:100%; justify-content:center;">${tp('nav.logout')}</button>
                  </div>
                </div>
              </div>
            ` : `
              <button type="button" class="v-btn-login-header" id="btn-login-header" title="${tp('nav.login.tip')}">
                <span>🔑</span>
                <span>${tp('nav.login')}</span>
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
      <aside class="v-portal-floating-controls" id="v-portal-floating-controls" aria-label="Portal Settings">
        <button class="v-pfc-btn" id="btn-toggle-lang" title="${tp('nav.lang.tip')}">
          <span class="v-pfc-icon">🌐</span>
          <span class="v-pfc-label">${lang.toUpperCase()}</span>
        </button>

        <div class="v-pfc-theme-wrap" title="${tp('nav.theme.tip')}">
          <span class="v-pfc-icon">🎨</span>
          <select class="v-pfc-theme-select" id="sel-portal-theme" aria-label="${tp('nav.theme.label')}">
            ${THEMES.map(t => `
              <option value="${t.id}" ${t.id === currentTheme ? 'selected' : ''}>
                ${t.name}
              </option>
            `).join('')}
          </select>
        </div>

        <button class="v-pfc-btn ${isSound ? 'active' : ''}" id="btn-toggle-sound" title="${isSound ? tp('nav.sound.tip_on') : tp('nav.sound.tip_off')}">
          <span class="v-pfc-icon">${isSound ? '🔊' : '🔇'}</span>
          <span class="v-pfc-label">${isSound ? tp('nav.sound.on') : tp('nav.sound.off')}</span>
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
            <span class="v-hero-chapter-txt" id="v-hero-chapter-txt">${L(slide.chapter)}</span>
            <span class="v-hero-chapter-sep">·</span>
            <span class="v-hero-story-title" id="v-hero-story-title">${L(slide.title)}</span>
          </div>

          <!-- Pure, Subtle Story Narrative (Discreet, seamlessly embedded) -->
          <div class="v-hero-story-container" id="v-hero-story-container">
            <p class="v-hero-narrative" id="v-hero-narrative">${L(slide.narrative)}</p>
          </div>
        </div>

        <!-- Minimalist Navigation Arrows & Progress - Anchored near bottom edge -->
        <div class="v-hero-slideshow-nav">
          <button class="v-slide-arrow-btn" id="v-slide-prev" title="${tp('hero.prev')}" aria-label="${tp('hero.prev')}">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div class="v-slide-counter" id="v-slide-counter">
            <span class="v-sc-current">${this.currentSlideIndex + 1}</span>
            <span class="v-sc-sep">/</span>
            <span class="v-sc-total">${HERO_SLIDES.length}</span>
          </div>
          <button class="v-slide-arrow-btn" id="v-slide-next" title="${tp('hero.next')}" aria-label="${tp('hero.next')}">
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

    if (chapterEl) chapterEl.textContent = L(slide.chapter);
    if (titleEl) titleEl.textContent = L(slide.title);
    if (narEl) narEl.textContent = L(slide.narrative);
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
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${tp('world.eyebrow')}</div>
            <h2 class="v-title-monumental v-title-compact">${tp('world.title')}</h2>
            <p class="v-lead-text">${tp('world.lead')}</p>
          </div>

          <div class="v-duality-main-row">
            <div
              class="v-duality-main-card ${this.worldRealmFilter === 'oberwelt' ? 'selected' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('${this.worldRealmFilter === 'oberwelt' ? 'all' : 'oberwelt'}')"
            >
              <div class="v-dmc-bg" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.2) 0%, rgba(13,12,11,0.94) 100%), url('assets/portal/overworld.jpg');"></div>
              <div class="v-dmc-content">
                <div class="v-dmc-badge">${tp('world.over.badge')}</div>
                <h3 class="v-dmc-title">${tp('world.over.title')}</h3>
                <p class="v-dmc-desc">${tp('world.over.desc')}</p>
                <div class="v-dmc-footer">
                  <span class="v-dmc-count">🏛️ ${tp('world.regions_count', { n: oberweltZones.length })}</span>
                  <span class="v-dmc-action">${this.worldRealmFilter === 'oberwelt' ? tp('world.filter_active') : tp('world.filter_cta')}</span>
                </div>
              </div>
            </div>

            <div
              class="v-duality-main-card ${this.worldRealmFilter === 'unterwelt' ? 'selected' : ''}"
              onclick="window.vaelithPortal.setRealmFilter('${this.worldRealmFilter === 'unterwelt' ? 'all' : 'unterwelt'}')"
            >
              <div class="v-dmc-bg" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.2) 0%, rgba(13,12,11,0.94) 100%), url('assets/portal/underworld.jpg');"></div>
              <div class="v-dmc-content">
                <div class="v-dmc-badge">${tp('world.under.badge')}</div>
                <h3 class="v-dmc-title">${tp('world.under.title')}</h3>
                <p class="v-dmc-desc">${tp('world.under.desc')}</p>
                <div class="v-dmc-footer">
                  <span class="v-dmc-count">🔮 ${tp('world.regions_count', { n: unterweltZones.length })}</span>
                  <span class="v-dmc-action">${this.worldRealmFilter === 'unterwelt' ? tp('world.filter_active') : tp('world.filter_cta')}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="v-world-filter-bar">
            <button class="v-world-filter-btn ${this.worldRealmFilter === 'all' ? 'active' : ''}" onclick="window.vaelithPortal.setRealmFilter('all')">
              ${tp('world.pill.all', { n: VAELITH_WORLD_ZONES.length })}
            </button>
            <button class="v-world-filter-btn ${this.worldRealmFilter === 'oberwelt' ? 'active' : ''}" onclick="window.vaelithPortal.setRealmFilter('oberwelt')">
              ${tp('world.pill.over', { n: oberweltZones.length })}
            </button>
            <button class="v-world-filter-btn ${this.worldRealmFilter === 'unterwelt' ? 'active' : ''}" onclick="window.vaelithPortal.setRealmFilter('unterwelt')">
              ${tp('world.pill.under', { n: VAELITH_WORLD_ZONES.filter(z => z.realm === 'unterwelt').length })}
            </button>
            <button class="v-world-filter-btn ${this.worldRealmFilter === 'vaelith' ? 'active' : ''}" onclick="window.vaelithPortal.setRealmFilter('vaelith')">
              ${tp('world.pill.veil', { n: VAELITH_WORLD_ZONES.filter(z => z.realm === 'vaelith').length })}
            </button>
          </div>

          <div class="v-region-grid v-region-grid-interactive">
            ${zones.map(rawZone => {
              const zone = localizeZone(rawZone);
              const questCount = questsOf(rawZone).length;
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
                      <span class="v-rcf-stat">📜 ${tp('world.card.quests', { n: questCount })} · 🌦️ ${zone.climate.split(',')[0]}</span>
                      <span class="v-rcf-cta">${tp('world.card.cta')}</span>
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
      if (titleEl) titleEl.textContent = tp('gateway.studio.p_cottage.t');
      if (descEl) descEl.textContent = tp('gateway.studio.p_cottage.d');
      if (imgEl) imgEl.src = 'assets/portal/hero_veil.jpg';
    } else if (presetKey === 'tavern') {
      if (titleEl) titleEl.textContent = tp('gateway.studio.p_tavern.t');
      if (descEl) descEl.textContent = tp('gateway.studio.p_tavern.d');
      if (imgEl) imgEl.src = 'assets/portal/overworld.jpg';
    } else {
      if (titleEl) titleEl.textContent = tp('gateway.studio.p_tower.t');
      if (descEl) descEl.textContent = tp('gateway.studio.p_tower.d');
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

    const gloc = vaelithI18n.gameLocale();
    return `
      <section class="v-subpages-gateway-section">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact" style="margin-bottom:32px;">
            <div class="v-eyebrow">${tp('gateway.eyebrow')}</div>
            <h2 class="v-title-monumental v-title-compact">${tp('gateway.title')}</h2>
            <p class="v-lead-text">${tp('gateway.lead')}</p>
          </div>

          <div class="v-gateway-grid v-gateway-grid-elevated">
            <div class="v-gateway-card v-gc-elevated">
              <div class="v-gc-header">
                <div class="v-gc-badge">${tp('gateway.arch.badge')}</div>
                <h3 class="v-gc-title">${tp('gateway.arch.title')}</h3>
                <p class="v-gc-lead">
                  ${tp('gateway.arch.lead', { items: vaelithI18n.num(totalItems), recipes: totalRecipes, quests: totalQuests, npcs: totalNpcs })}
                </p>

                <div class="v-gc-search-box">
                  <span class="v-gcs-icon">🔍</span>
                  <input
                    type="text"
                    class="v-gcs-input"
                    placeholder="${tp('gateway.arch.search_ph')}"
                    onkeydown="if(event.key==='Enter'){ window.vaelithPortal.wiki.searchQuery=this.value; window.vaelithPortal.navigateTo('archives'); }"
                  />
                </div>

                <div class="v-gat-tabs-bar">
                  <button class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'items' ? 'active' : ''}" data-gat-tab="items" onclick="window.vaelithPortal.setArchiveTeaserTab('items')">${tp('gateway.arch.tab.items')}</button>
                  <button class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'quests' ? 'active' : ''}" data-gat-tab="quests" onclick="window.vaelithPortal.setArchiveTeaserTab('quests')">${tp('gateway.arch.tab.quests')}</button>
                  <button class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'npcs' ? 'active' : ''}" data-gat-tab="npcs" onclick="window.vaelithPortal.setArchiveTeaserTab('npcs')">${tp('gateway.arch.tab.npcs')}</button>
                  <button class="v-gat-tab-btn ${this.activeArchiveTeaserTab === 'lore' ? 'active' : ''}" data-gat-tab="lore" onclick="window.vaelithPortal.setArchiveTeaserTab('lore')">${tp('gateway.arch.tab.lore')}</button>
                </div>
              </div>

              <div class="v-gat-content-stage">
                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'items' ? 'active' : ''}" data-gat-view="items">
                  <div class="v-gat-items-preview">
                    ${sampleLegendaries.map(it => `
                      <div class="v-gat-item-row" onclick="window.vaelithPortal.openWikiItem('${it.id}')">
                        <span class="v-gir-icon">${it.icon || '⚔️'}</span>
                        <div class="v-gir-details">
                          <strong class="v-gir-name" style="color:var(--v-pale-gold);">${it.name}</strong>
                          <span class="v-gir-sub">${it.rarityGrade || 'R5'} · ${itemCatalogue.getCategoryName(it.category)}</span>
                        </div>
                        <span class="v-wic-inspect-link">${tp('gateway.arch.inspector')}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'quests' ? 'active' : ''}" data-gat-view="quests">
                  <div class="v-gat-items-preview">
                    ${sampleQuests.map(q => `
                      <div class="v-gat-item-row" onclick="window.vaelithPortal.openWikiQuest('${q.id}')">
                        <span class="v-gir-icon">📜</span>
                        <div class="v-gir-details">
                          <strong class="v-gir-name">${gloc.quests?.[q.id]?.title || questCatalogue.getTitle(q) || q.title}</strong>
                          <span class="v-gir-sub">${tp('gateway.arch.act', { n: q.act || 1 })} · ${q.kind === 'main' ? tp('gateway.arch.main_quest') : tp('gateway.arch.side_quest')}</span>
                        </div>
                        <span class="v-wic-inspect-link">${tp('gateway.arch.details')}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'npcs' ? 'active' : ''}" data-gat-view="npcs">
                  <div class="v-gat-items-preview">
                    ${sampleNpcs.map(n => `
                      <div class="v-gat-item-row" onclick="window.vaelithPortal.openWikiSection('npcs')">
                        <span class="v-gir-icon">${n.gender === 'female' ? '🧝‍♀️' : '🧙‍♂️'}</span>
                        <div class="v-gir-details">
                          <strong class="v-gir-name">${n.name}</strong>
                          <span class="v-gir-sub">${n.jobTitle || n.title}</span>
                        </div>
                        <span class="v-wic-inspect-link">${tp('gateway.arch.profile')}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>

                <div class="v-gat-view ${this.activeArchiveTeaserTab === 'lore' ? 'active' : ''}" data-gat-view="lore">
                  <div class="v-gat-lore-teaser">
                    <p style="font-style:italic; font-size:13.5px; color:var(--v-text-secondary); margin:0 0 10px;">
                      ${vaelithI18n.pick('„Das Amulett aus Bernstein und Tiefenbasalt pulsiert in deiner Hand. Vor dir öffnet sich der zerrissene Schleier zweier Welten...“', '“The amulet of amber and deep basalt pulses in your palm. Before you parts the fractured veil of two worlds...”')}
                    </p>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                      <a class="v-rlp-chip" href="#/spiel/geschichte">${vaelithI18n.pick('Teil I: Das Vermächtnis', 'Part I: The Legacy')}</a>
                      <a class="v-rlp-chip" href="#/spiel/geschichte">${vaelithI18n.pick('Teil II: Die vergessene Vergangenheit', 'Part II: The Forgotten Past')}</a>
                      <a class="v-rlp-chip" href="#/spiel/geschichte">${vaelithI18n.pick('Akt III: Die verborgene Welt', 'Act III: The Hidden World')}</a>
                      <a class="v-rlp-chip" href="#/spiel/geschichte">${vaelithI18n.pick('Akt IV: Uldrun', 'Act IV: Uldrun')}</a>
                    </div>
                  </div>
                </div>
              </div>

              <div class="v-gc-footer">
                <button class="v-btn-launch" style="width:100%; justify-content:center;" onclick="window.vaelithPortal.navigateTo('archives')">
                  <span>📖</span>
                  <span>${tp('gateway.arch.cta')}</span>
                </button>
              </div>
            </div>

            <div class="v-gateway-card v-gc-elevated">
              <div class="v-gc-header">
                <div class="v-gc-badge" style="color:var(--v-accent-energy); border-color:rgba(46,211,198,0.3);">${tp('gateway.studio.badge')}</div>
                <h3 class="v-gc-title">${tp('gateway.studio.title')}</h3>
                <p class="v-gc-lead">${tp('gateway.studio.lead')}</p>

                <div class="v-gat-tabs-bar">
                  <button class="v-gat-tab-btn v-arch-preset-btn ${this.activeArchitectPreset === 'cottage' ? 'active' : ''}" data-arch-preset="cottage" onclick="window.vaelithPortal.setArchitectTeaserPreset('cottage')">${tp('gateway.studio.preset.cottage')}</button>
                  <button class="v-gat-tab-btn v-arch-preset-btn ${this.activeArchitectPreset === 'tavern' ? 'active' : ''}" data-arch-preset="tavern" onclick="window.vaelithPortal.setArchitectTeaserPreset('tavern')">${tp('gateway.studio.preset.tavern')}</button>
                  <button class="v-gat-tab-btn v-arch-preset-btn ${this.activeArchitectPreset === 'tower' ? 'active' : ''}" data-arch-preset="tower" onclick="window.vaelithPortal.setArchitectTeaserPreset('tower')">${tp('gateway.studio.preset.tower')}</button>
                </div>
              </div>

              <div class="v-gat-content-stage">
                <div class="v-arch-preview-box">
                  <div class="v-arch-preview-screen">
                    <img id="v-arch-preview-img" src="${this.activeArchitectPreset === 'tavern' ? 'assets/portal/overworld.jpg' : this.activeArchitectPreset === 'tower' ? 'assets/portal/underworld.jpg' : 'assets/portal/hero_veil.jpg'}" alt="Blueprint Preview" class="v-arch-pimg" />
                    <div class="v-arch-grid-overlay"></div>
                    <div class="v-arch-3d-badge">3D WebGL Studio</div>
                  </div>
                  <div class="v-arch-info-block">
                    <strong id="v-arch-preview-title" style="color:var(--v-pale-gold); font-size:15px;">${tp(`gateway.studio.p_${this.activeArchitectPreset}.t`)}</strong>
                    <p id="v-arch-preview-desc" style="font-size:12.5px; color:var(--v-text-secondary); margin:4px 0 10px;">
                      ${tp(`gateway.studio.p_${this.activeArchitectPreset}.d`)}
                    </p>
                    <div class="v-gc-pills" style="margin-top:0;">
                      <span>${tp('gateway.studio.pill1')}</span>
                      <span>${tp('gateway.studio.pill2')}</span>
                      <span>${tp('gateway.studio.pill3')}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="v-gc-footer">
                <button class="v-btn-launch" style="width:100%; justify-content:center;" onclick="window.vaelithPortal.navigateTo('architect')">
                  <span>🏛️</span>
                  <span>${tp('gateway.studio.cta')}</span>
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
            <div class="v-eyebrow">${tp('sanctuary.eyebrow')}</div>
            <h2 class="v-title-monumental v-title-compact">${tp('sanctuary.title')}</h2>
            <p class="v-lead-text">${tp('sanctuary.lead')}</p>
          </div>

          <div class="v-sanctuary-nexus-grid">
            <div class="v-sng-card">
              <div class="v-sng-icon">🏰</div>
              <h3 class="v-sng-title">${tp('sanctuary.c1.title')}</h3>
              <p class="v-sng-text">${tp('sanctuary.c1.text')}</p>
              <span class="v-sng-badge ready">${tp('sanctuary.c1.badge')}</span>
            </div>

            <div class="v-sng-card">
              <div class="v-sng-icon">⚔️</div>
              <h3 class="v-sng-title">${tp('sanctuary.c2.title')}</h3>
              <p class="v-sng-text">${tp('sanctuary.c2.text')}</p>
              <span class="v-sng-badge progress">${tp('sanctuary.c2.badge')}</span>
            </div>

            <div class="v-sng-card">
              <div class="v-sng-icon">⚖️</div>
              <h3 class="v-sng-title">${tp('sanctuary.c3.title')}</h3>
              <p class="v-sng-text">${tp('sanctuary.c3.text')}</p>
              <span class="v-sng-badge concept">${tp('sanctuary.c3.badge')}</span>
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
              <a href="#/awakening" style="color:var(--v-text-secondary); text-decoration:none;">${tp('nav.awakening')}</a>
              <a href="#/world" style="color:var(--v-text-secondary); text-decoration:none;">${tp('nav.world')}</a>
              <a href="#/spiel" style="color:var(--v-text-secondary); text-decoration:none;">${tp('nav.game')}</a>
              <a href="#/archives" style="color:var(--v-text-secondary); text-decoration:none;">${tp('nav.archives')}</a>
              <a href="#/architect" style="color:var(--v-text-secondary); text-decoration:none;">${tp('nav.architect')}</a>
              <a href="#/contribute" style="color:var(--v-accent-energy); text-decoration:none;">${tp('nav.contribute')}</a>
              <a href="#/sanctuary" style="color:var(--v-text-secondary); text-decoration:none;">${tp('nav.sanctuary')}</a>
              <a href="admin.html" style="color:var(--v-pale-gold); text-decoration:none;">${tp('nav.admin')}</a>
            </div>
          </div>

          <div class="v-footer-bottom">
            <span>${tp('footer.copy')}</span>
            <span>${tp('footer.engine', { items: vaelithI18n.num(itemCatalogue.getAll().length) })} · ${SHOWCASE_PAGES.map((p) => `<a href="#/spiel/${p.id}" style="color:inherit; text-decoration:none;">${L(p.nav)}</a>`).join(' · ')}</span>
          </div>
        </div>
      </footer>
    `;
  }

  renderLaunchModal() {
    return `
      <div class="v-modal-backdrop" id="launch-modal-backdrop">
        <div class="v-launch-modal ewk-sanctuary">
          <button type="button" class="ewk-sanctuary-close" id="btn-close-launch-modal">×</button>
          <div class="ewk-sanctuary-inner">
            <div class="ewk-sanctuary-head">
              <div class="fl l"></div>
              <div class="ewk-s-plaque">${tp('launch.modal.title')}</div>
              <div class="fl"></div>
            </div>
            <p style="color:#efe0c4; font-family:var(--v-font-serif); font-style:italic; font-size:17px; line-height:1.6; margin:16px 0 24px;">
              ${tp('launch.modal.prompt')}
            </p>
            <div style="display:flex; gap:12px; justify-content:center;">
              <button type="button" class="ewk-btn sm" id="btn-cancel-launch" style="min-width:130px;">
                ${tp('common.cancel')}
              </button>
              <a href="play.html" class="ewk-btn primary" id="btn-confirm-launch" style="padding:10px 26px; min-width:170px; text-decoration:none;">
                ${tp('launch.btn.confirm')}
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
              <div class="ewk-s-plaque">${tp('login.title')}</div>
              <div class="fl"></div>
            </div>

            <button type="button" class="v-login-discord-btn" id="btn-portal-discord-login" style="margin-top:14px;">
              <span>💬</span>
              <span>${tp('login.discord')}</span>
            </button>

            <div class="v-login-divider">${tp('login.divider')}</div>

            <div class="v-login-tabs">
              <button type="button" class="v-login-tab ${!isReg ? 'active' : ''}" id="v-ltab-login">${tp('login.tab.login')}</button>
              <button type="button" class="v-login-tab ${isReg ? 'active' : ''}" id="v-ltab-register">${tp('login.tab.register')}</button>
            </div>

            <div class="v-login-error" id="v-login-error"></div>

            <form id="v-portal-login-form">
              <div class="v-login-field">
                <label for="v-login-user">${tp('login.user')}</label>
                <input type="text" id="v-login-user" autocomplete="username" placeholder="${tp('login.user.ph')}" required />
              </div>
              <div class="v-login-field" id="v-login-email-row" style="display:${isReg ? 'block' : 'none'};">
                <label for="v-login-email">${tp('login.email')}</label>
                <input type="email" id="v-login-email" autocomplete="email" placeholder="${tp('login.email.ph')}" />
              </div>
              <div class="v-login-field">
                <label for="v-login-pass">${tp('login.pass')}</label>
                <input type="password" id="v-login-pass" autocomplete="${isReg ? 'new-password' : 'current-password'}" placeholder="••••••••" required />
              </div>
              <div class="v-login-field" id="v-login-pass2-row" style="display:${isReg ? 'block' : 'none'};">
                <label for="v-login-pass2">${tp('login.pass2')}</label>
                <input type="password" id="v-login-pass2" autocomplete="new-password" placeholder="••••••••" />
              </div>

              <button type="submit" class="ewk-btn primary" id="v-login-submit" style="width:100%; margin-top:6px;">
                ${isReg ? tp('login.submit.register') : tp('login.submit.login')}
              </button>
            </form>

            <p class="v-login-note">${tp('login.note')}</p>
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
    if (sub) sub.textContent = isReg ? tp('login.submit.register') : tp('login.submit.login');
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
        err.textContent = tp('login.err.no_discord');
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
      if (!username || !password) return showErr(tp('login.err.empty'));
      try {
        await authManager.init();
        let user = null;
        if (this.loginTab === 'register') {
          const pass2 = document.getElementById('v-login-pass2')?.value || '';
          if (password !== pass2) return showErr(tp('login.err.mismatch'));
          const email = document.getElementById('v-login-email')?.value?.trim() || '';
          user = await authManager.register(username, password, { email, role: 'player' });
        } else {
          user = await authManager.login(username, password);
        }
        this.currentUser = user;
        this.closeLoginModal();
        this.render();
        this.architect.showPortalToast(tp('login.welcome', { name: user.displayName || user.username }));
      } catch (ex) {
        showErr(ex?.message || tp('login.err.failed'));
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
