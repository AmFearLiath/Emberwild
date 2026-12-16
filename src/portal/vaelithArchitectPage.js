/**
 * VAELITH – THE FRACTURED VEIL
 * "The Architect" — Creative Studio Suite (Hub, Module Explanations & Live Browser Demos)
 *
 * Routes:
 * - #/architect              -> Übersicht aller drei Werkzeuge (3D-Gebäudeeditor, Dungeon-Editor, Audio-Studio)
 * - #/architect/buildings    -> Erklärung & Vorlagen für den 3D-Gebäudeeditor + Direktstart in die 3D-Demo
 * - #/architect/studio[/id]  -> Eingebettetes Live-WebGL 3D-Gebäude-Studio (im Demo-Modus ohne Berechtigung nutzbar)
 * - #/architect/dungeons     -> Erklärung & Interaktive Live-Sandbox für den Dungeon-Editor (Demo ohne Berechtigung)
 * - #/architect/audio        -> Erklärung & Live-Browser-Synthesizer für das Audio-Studio (Demo ohne Berechtigung)
 */

import { G } from '../core/G.js';
import { EventBus } from '../core/events.js';
import { authManager } from '../auth/authManager.js';
import { AssetLibrary } from '../core/assets.js';
import { buildingWorkshop } from '../workshop/buildingWorkshop.js';
import { workshopUI } from '../workshop/workshopUI.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';
import { PART_REGISTRY, preloadArchitecturalTextures } from '../worldsys/buildingBlueprints.js';
import { vaelithI18n } from './vaelithI18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const P = (de, en) => vaelithI18n.pick(de, en);
const L = (v) => vaelithI18n.loc(v);

export const ARCHITECT_MODULES = [
  {
    id: 'buildings',
    icon: '🏗️',
    title: { de: '3D-Gebäudeeditor', en: '3D Building Editor' },
    short: { de: 'Bauplan- & Architektur-Studio', en: 'Blueprint & Architecture Studio' },
    badge: { de: 'Live WebGL Demo', en: 'Live WebGL Demo' },
    heroImg: 'assets/portal/showcase/gebaeude_studio_0.jpg',
    lead: {
      de: 'Entwirf Häuser, Schmieden, Türme und ganze Gutshöfe direkt im Browser aus über 100 modularen Bauteilen mit Magnet-Snapping und wählbaren Fassaden-Stilen.',
      en: 'Design cottages, forges, towers, and entire estates directly in the browser from over 100 modular 3D pieces with magnetic snapping and swappable facade styles.',
    },
    features: {
      de: [
        'Freies Bauen in Echtzeit-3D mit Wänden, Dächern, Böden, Treppen & Dekorationen',
        '14 Fassaden-Stile & 6 Dachdeckungen — mit einem Klick wechselbar',
        'Im Demo-Modus ohne Berechtigung frei testbar & als EWB1-Code exportierbar',
      ],
      en: [
        'Freeform real-time 3D building with walls, roofs, floors, stairs & props',
        '14 facade styles & 6 roof coverings — switchable with a single click',
        'Freely testable in demo mode without permissions & exportable as EWB1 code',
      ],
    },
  },
  {
    id: 'dungeons',
    icon: '🕯️',
    title: { de: 'Dungeon-Editor', en: 'Dungeon Editor' },
    short: { de: 'Kammern, Fallen & Boss-Arenen', en: 'Chambers, Traps & Boss Arenas' },
    badge: { de: 'Interaktive Demo-Sandbox', en: 'Interactive Demo Sandbox' },
    heroImg: 'assets/portal/showcase/dungeon_editor_0.jpg',
    lead: {
      de: 'Zeichne Gewölbe, Katakomben und Kristallkavernen auf einem Kachelraster, setze Gegner-Gruppen, Fallen, Schatztruhen und Lichtstimmungen.',
      en: 'Paint vaults, catacombs, and crystal caverns on a tile grid, placing enemy packs, traps, treasure chests, and atmospheric lighting.',
    },
    features: {
      de: [
        '10 eigenständige Dungeon-Themen von Gruft bis Uldrun-Kristallkammer',
        'Interaktive Grundriss-Sandbox direkt im Browser (Demo ohne Schreibrechte)',
        'Sofort als JSON-Entwurf kopierbar oder im Demo-Dungeon direkt spielbar',
      ],
      en: [
        '10 distinct dungeon themes from forgotten crypts to Uldrun crystal halls',
        'Interactive floorplan sandbox directly in the browser (demo without write rights)',
        'Copyable as JSON instantly or playable right away in the demo dungeon',
      ],
    },
  },
  {
    id: 'audio',
    icon: '🎼',
    title: { de: 'Audio-Studio', en: 'Audio Studio' },
    short: { de: 'Dynamische Spielmusik & Klangräume', en: 'Adaptive Game Score & Soundscapes' },
    badge: { de: 'Live WebAudio Demo', en: 'Live WebAudio Demo' },
    heroImg: 'assets/portal/showcase/audio_studio_0.jpg',
    lead: {
      de: 'Alle Stücke in Emberwild werden direkt im Browser aus Spuren und Instrumenten gerechnet und schalten im Kampf nahtlos durch vier Intensitätsstufen.',
      en: 'Every track in Emberwild is synthesized live in the browser from modular instrument tracks and transitions seamlessly through four combat intensity layers.',
    },
    features: {
      de: [
        'Alle Spielstücke direkt hier im Browser anhören & live testen',
        'Dynamische 4-Stufen-Intensität: Ruhe, Spannung, Kampf & Höhepunkt',
        'Echtzeit-Frequenzanalyse, Spuren-Übersicht & Gebietszuordnung im Demo-Modus',
      ],
      en: [
        'Listen to and test every game composition live right in your browser',
        'Dynamic 4-layer intensity: Calm, Tension, Combat & Climax',
        'Real-time frequency analyzer, track overview & zone mapping in demo mode',
      ],
    },
  },
];

const DUNGEON_DEMO_THEMES = [
  { id: 'crypt', name: { de: 'Vergessene Gruft', en: 'Forgotten Crypt' }, floor: '#2a2623', wall: '#524942', accent: '#c99b52', desc: { de: 'Kalter Bruchstein, flackernde Kohlenbecken und stille Steinsarkophage.', en: 'Cold rough stone, flickering braziers, and silent stone sarcophagi.' } },
  { id: 'ember', name: { de: 'Glutschächte', en: 'Ember Shafts' }, floor: '#2c1c18', wall: '#633528', accent: '#ff7b3b', desc: { de: 'Basaltgänge über flüssiger Glut, Eisengitter und heiße Dampfspalten.', en: 'Basalt galleries above molten ember, iron grates, and hissing steam vents.' } },
  { id: 'archive', name: { de: 'Versunkenes Archiv', en: 'Sunken Archive' }, floor: '#18292c', wall: '#2e5158', accent: '#48dfd2', desc: { de: 'Überflutete Bibliothekshallen, treibende Pergamente und blaugrünes Leuchten.', en: 'Flooded library halls, drifting parchment, and teal resonance glow.' } },
  { id: 'uldrun', name: { de: 'Uldrun-Kristallhallen', en: 'Uldrun Crystal Halls' }, floor: '#1f1d2e', wall: '#463f6e', accent: '#b78cff', desc: { de: 'Singende Resonanzsäulen tief unter den Wendelauen.', en: 'Singing resonance pillars deep beneath the Wendelauen.' } },
  { id: 'catacombs', name: { de: 'Knochen-Katakomben', en: 'Bone Catacombs' }, floor: '#24221f', wall: '#4b453d', accent: '#d8cfa8', desc: { de: 'Enge Grabnischen, Fallgitter und uralte Wächtersiegel.', en: 'Narrow burial niches, portcullises, and ancient ward seals.' } },
];

const DUNGEON_TOOLS = [
  { id: 'floor', icon: '⬜', label: { de: 'Boden', en: 'Floor' }, color: '#453e37' },
  { id: 'wall', icon: '🧱', label: { de: 'Mauer', en: 'Wall' }, color: '#7b6c5a' },
  { id: 'door', icon: '🚪', label: { de: 'Tor', en: 'Gate' }, color: '#c89b52' },
  { id: 'pillar', icon: '🏛️', label: { de: 'Säule', en: 'Pillar' }, color: '#8e8478' },
  { id: 'spawn', icon: '🧭', label: { de: 'Eingang', en: 'Entrance' }, color: '#39d98a' },
  { id: 'enemy', icon: '⚔️', label: { de: 'Gegner', en: 'Enemy' }, color: '#eb5757' },
  { id: 'trap', icon: '⚠️', label: { de: 'Falle', en: 'Trap' }, color: '#f2994a' },
  { id: 'chest', icon: '💎', label: { de: 'Schatz', en: 'Chest' }, color: '#f2c94c' },
  { id: 'boss', icon: '👑', label: { de: 'Boss', en: 'Boss' }, color: '#bb6bd9' },
  { id: 'erase', icon: '🧹', label: { de: 'Leeren', en: 'Erase' }, color: '#141210' },
];

export class VaelithArchitectController {
  constructor(portalApp) {
    this.portal = portalApp;
    this.isInitialized = false;
    this.isStudioMounted = false;
    this._origSaveToLibrary = null;
    this.activeModule = 'hub'; // 'hub' | 'buildings' | 'studio' | 'dungeons' | 'audio'
    this.musicData = null;
    this.audioState = { level: 0, id: null, ctx: null, out: null, player: null, timer: null, raf: null, ui: null };
    this._dungeonState = null;
  }

  ensurePortalRuntimeEnvironment() {
    if (!G.events) G.events = new EventBus();
    if (!G.auth) G.auth = authManager;
    if (!G.assets) G.assets = new AssetLibrary();
    if (!G.buildingWorkshop) G.buildingWorkshop = buildingWorkshop;
    if (!G.ui) {
      G.ui = { toast: (msg, durationSec = 3) => this.showPortalToast(msg, durationSec) };
    } else if (!G.ui.toast) {
      G.ui.toast = (msg, durationSec = 3) => this.showPortalToast(msg, durationSec);
    }

    if (!this._origSaveToLibrary) {
      this._origSaveToLibrary = buildingWorkshop.saveToLibrary.bind(buildingWorkshop);
      buildingWorkshop.saveToLibrary = () => {
        if (!this.canUserSaveBlueprints()) {
          this.showPermissionRequiredModal();
          return {
            success: false,
            errors: [P(
              'Speichern erfordert ein Konto mit Architekten-Berechtigung (The Architect). Im Demo-Modus kannst du deinen Entwurf jederzeit über „Teilen“ als EWB1-Code exportieren!',
              'Saving requires an account with Architect permission (The Architect). In demo mode you can export your draft anytime via "Share" as an EWB1 code!'
            )],
          };
        }
        const res = this._origSaveToLibrary();
        if (res.success && buildingWorkshop.currentBlueprint) {
          this.syncBlueprintToServer(buildingWorkshop.currentBlueprint);
        }
        return res;
      };
    }

    if (!this._closeListenerBound) {
      this._closeListenerBound = true;
      G.events.on('workshop:closed', () => {
        if (this.portal && this.portal.activeView === 'architect' && this.activeModule === 'studio') {
          this.portal.navigateTo('architect/buildings');
        }
      });
    }
  }

  canUserSaveBlueprints() {
    const user = this.portal?.currentUser || authManager.getCurrentUser();
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'editor' || user.role === 'creator') return true;
    if (user.permissions?.canSaveBlueprints || user.permissions?.canUseDesigner || user.permissions?.all) return true;
    return false;
  }

  async syncBlueprintToServer(bp) {
    try {
      await fetch('/api/blueprints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blueprint: bp }),
      });
    } catch (e) {}
  }

  showPortalToast(msg, durationSec = 3) {
    let container = document.getElementById('v-portal-toast-stack');
    if (!container) {
      container = document.createElement('div');
      container.id = 'v-portal-toast-stack';
      container.className = 'v-portal-toast-stack';
      document.body.appendChild(container);
    }
    const item = document.createElement('div');
    item.className = 'v-portal-toast';
    item.textContent = msg;
    container.appendChild(item);
    setTimeout(() => {
      item.classList.add('fade-out');
      setTimeout(() => item.remove(), 350);
    }, Math.max(1500, durationSec * 1000));
  }

  showPermissionRequiredModal() {
    let modal = document.getElementById('v-architect-perm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'v-architect-perm-modal';
      modal.className = 'v-modal-backdrop open';
      document.body.appendChild(modal);
    } else {
      modal.classList.add('open');
    }
    const user = this.portal?.currentUser || authManager.getCurrentUser();
    modal.innerHTML = `
      <div class="v-launch-modal ewk-sanctuary" style="max-width:540px; text-align:left;">
        <button type="button" class="ewk-sanctuary-close" id="v-arch-perm-close">×</button>
        <div class="ewk-sanctuary-inner">
          <div class="ewk-sanctuary-head">
            <div class="fl l"></div>
            <div class="ewk-s-plaque">${P('The Architect · Demo-Modus', 'The Architect · Demo Mode')}</div>
            <div class="fl"></div>
          </div>
          <p style="color:#efe0c4; font-size:14.5px; line-height:1.6; margin:14px 0;">
            ${P(
              'Alle Werkzeuge stehen dir ohne Berechtigung im <strong>vollständigen Interaktiv- & Demo-Modus</strong> offen. Das direkte Speichern in die offizielle Server-Bibliothek erfordert eine freigeschaltete <strong>Architekten- oder Creator-Rolle</strong>.',
              'All tools are open to you without permissions in <strong>full interactive demo mode</strong>. Saving directly to the official server library requires an approved <strong>Architect or Creator role</strong>.'
            )}
          </p>
          <div style="padding:12px 14px; border-radius:4px; background:rgba(0,0,0,0.35); border:1px solid rgba(196,150,76,0.28); margin-bottom:16px; font-size:13px; color:#d7c6a5;">
            <strong>${P('Aktueller Status:', 'Current Status:')}</strong> ${user ? `${esc(user.displayName || user.username)} (${esc(user.role || P('Spieler', 'Player'))})` : P('Gast (Demo-Modus)', 'Guest (Demo Mode)')}<br>
            • ${P('<strong>Als Gast:</strong> Nutze jederzeit <em>„Teilen“</em> oder <em>„JSON exportieren“</em>, um deinen Entwurf zu sichern oder unter <em>Mithelfen</em> einzureichen.', '<strong>As Guest:</strong> Use <em>"Share"</em> or <em>"Export JSON"</em> at any time to save your draft or submit it under <em>Contribute</em>.')}<br>
            • ${P('<strong>Als Creator / Admin:</strong> Nach der Anmeldung stehen dir die direkten Speicherfunktionen offen.', '<strong>As Creator / Admin:</strong> Direct server saving unlocks as soon as you sign in.')}
          </div>
          <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap;">
            <button type="button" class="ewk-btn sm" id="v-arch-perm-ok">${P('Weiter in der Demo', 'Continue Demo')}</button>
            <button type="button" class="ewk-btn primary sm" id="v-arch-perm-login">${P('Anmelden', 'Sign In')}</button>
          </div>
        </div>
      </div>
    `;
    modal.onclick = (e) => {
      if (e.target === modal || e.target.closest('#v-arch-perm-close') || e.target.closest('#v-arch-perm-ok')) {
        modal.classList.remove('open');
      } else if (e.target.closest('#v-arch-perm-login')) {
        modal.classList.remove('open');
        this.portal?.openLoginModal?.();
      }
    };
  }

  async prepareModule(moduleKey) {
    this.activeModule = moduleKey || 'hub';
    if (this.activeModule === 'audio' && !this.musicData) {
      try {
        const [{ DEFS }, { PLACES }] = await Promise.all([
          import('../audio/score/songs/index.js'),
          import('../audio/musicPlaces.js'),
        ]);
        this.musicData = { DEFS, PLACES };
      } catch (e) {
        console.warn('[Architect Audio] Musikdaten konnten nicht geladen werden:', e);
        this.musicData = { DEFS: [], PLACES: [] };
      }
    }
  }

  renderModuleTabs(current) {
    const tabs = [
      { id: 'hub', href: '#/architect', label: P('🏛️ Übersicht', '🏛️ Overview') },
      { id: 'buildings', href: '#/architect/buildings', label: P('🏗️ 3D-Gebäudeeditor', '🏗️ 3D Building Editor') },
      { id: 'dungeons', href: '#/architect/dungeons', label: P('🕯️ Dungeon-Editor', '🕯️ Dungeon Editor') },
      { id: 'audio', href: '#/architect/audio', label: P('🎼 Audio-Studio', '🎼 Audio Studio') },
      { id: 'studio', href: '#/architect/studio', label: P('⚡ 3D-Studio (Live Demo)', '⚡ 3D Studio (Live Demo)') },
    ];
    return `
      <div class="v-arch-module-tabs">
        ${tabs.map((t) => `<a href="${t.href}" class="vs-page-tab ${current === t.id ? 'active' : ''}">${t.label}</a>`).join('')}
      </div>
    `;
  }

  renderPermissionBanner(moduleName) {
    const canSave = this.canUserSaveBlueprints();
    const user = this.portal?.currentUser || authManager.getCurrentUser();
    return `
      <div class="v-demo-banner">
        <div>
          <strong>${canSave
            ? P(`✓ Autorisierter Zugang (${esc(user?.displayName || user?.username || 'Admin')})`, `✓ Authorized Access (${esc(user?.displayName || user?.username || 'Admin')})`)
            : P('✦ Interaktiver Demo-Modus (Keine Berechtigung erforderlich)', '✦ Interactive Demo Mode (No Permission Required)')}</strong>
          <p>${canSave
            ? P(`Du bist angemeldet und kannst im ${esc(moduleName)} Entwürfe erstellen, exportieren und direkt einreichen.`, `You are signed in and can create, export, and submit drafts directly in ${esc(moduleName)}.`)
            : P(`Teste ${esc(moduleName)} direkt hier im Browser. Speichern auf dem Live-Server bleibt gesperrt – lokale Exporte & Vorschauen sind jederzeit aktiv.`, `Try ${esc(moduleName)} right here in the browser. Saving to the live server stays locked — local exports & previews are always available.`)}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          ${!canSave ? `<button type="button" class="vs-btn-ghost" onclick="window.vaelithPortal.openLoginModal()">🔑 ${P('Konto anmelden', 'Sign In')}</button>` : ''}
          <a href="#/contribute" class="vs-btn-ghost">🤝 ${P('Beitrag einreichen', 'Submit Contribution')}</a>
        </div>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // 1. ARCHITECT HUB (#/architect)
  // ---------------------------------------------------------------------------
  renderArchitectHub() {
    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:390px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/hero_veil.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><span class="vs-crumb-curr">The Architect</span></div>
            <div class="v-eyebrow">${P('DIE WERKSTATT DER WELTENBAUER · DREI MODULE', 'THE WORLD-BUILDER SUITE · THREE MODULES')}</div>
            <h1 class="vs-page-title">The Architect</h1>
            <p class="vs-page-lead">
              ${P(
                'Bauwerke in Echtzeit-3D, unterirdische Dungeons und dynamische Spielmusik — alle drei Kreativ-Module von Emberwild laufen direkt im Browser und lassen sich ohne Berechtigungen im Demo-Modus ausprobieren.',
                'Real-time 3D architecture, subterranean dungeons, and adaptive game scores — all three Emberwild creative modules run right in your browser and can be tried freely in demo mode without permissions.'
              )}
            </p>
            ${this.renderModuleTabs('hub')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner('The Architect')}
            <div class="v-arch-hub-grid">
              ${ARCHITECT_MODULES.map((m) => `
                <article class="v-arch-card">
                  <div class="v-arch-card-media" style="background-image:url('${m.heroImg}');">
                    <span class="v-arch-card-badge">${esc(L(m.badge))}</span>
                  </div>
                  <div class="v-arch-card-body">
                    <div class="v-eyebrow">${m.icon} ${esc(L(m.short))}</div>
                    <h3>${esc(L(m.title))}</h3>
                    <p>${esc(L(m.lead))}</p>
                    <ul class="v-arch-feature-list">
                      ${L(m.features).map((f) => `<li>${esc(f)}</li>`).join('')}
                    </ul>
                    <div class="v-arch-card-foot">
                      <a href="#/architect/${m.id}" class="v-btn-launch" style="text-decoration:none; padding:9px 16px; font-size:12.5px;">
                        <span>${m.icon}</span><span>${P('Modul & Demo öffnen →', 'Open Module & Demo →')}</span>
                      </a>
                    </div>
                  </div>
                </article>
              `).join('')}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // 2. 3D-GEBÄUDEEDITOR EXPLANATION PAGE (#/architect/buildings)
  // ---------------------------------------------------------------------------
  renderBuildingsModulePage() {
    const presets = buildingLibrary.getOfficialBlueprints();
    const modName = P('3D-Gebäudeeditor', '3D Building Editor');
    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:400px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/showcase/gebaeude_studio_0.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><a href="#/architect">The Architect</a><span>›</span><span class="vs-crumb-curr">${modName}</span></div>
            <div class="v-eyebrow">${P('MODUL I · ARCHITEKTUR & SIEDLUNGSBAU', 'MODULE I · ARCHITECTURE & SETTLEMENT BUILDING')}</div>
            <h1 class="vs-page-title">${modName}</h1>
            <p class="vs-page-lead">
              ${P(
                `Konstruiere begehbare Gebäude für Hallstein und die Wendelauen aus ${PART_REGISTRY.length} modularen 3D-Bauteilen — direkt im Browser ohne Start der Spiel-Engine.`,
                `Construct walk-in buildings for Hallstein and the Wendelauen from ${PART_REGISTRY.length} modular 3D pieces — right in your browser without launching the game engine.`
              )}
            </p>
            ${this.renderModuleTabs('buildings')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner(modName)}

            <div class="vs-split">
              <div>
                <div class="v-eyebrow">${P('SO FUNKTIONIERT DER EDITOR', 'HOW THE EDITOR WORKS')}</div>
                <h2 class="v-title-monumental v-title-compact">${P('Vom einzelnen Balken zur ganzen Festung', 'From a Single Beam to a Full Stronghold')}</h2>
                <p class="v-lead-text">
                  ${P(
                    'Jedes Bauwerk entsteht auf einem feinen 3D-Raster mit intelligentem Magnet-Snapping. Wände, Fenster, Tore, Dachgiebel, Balkone, Kamine und Arbeitsplätze rasten passgenau ein — inklusive automatischer Kollisions- und Wege-Geometrie.',
                    'Every structure rises on a fine 3D grid with smart magnetic snapping. Walls, windows, gates, gables, balconies, chimneys, and workstations lock into place — complete with automatic collision and pathfinding geometry.'
                  )}
                </p>
                <ul class="v-arch-feature-list">
                  <li>${P(`<strong>${PART_REGISTRY.length} 3D-Bauteile</strong> aus Fundamenten, Mauern, Fachwerk, Dächern, Fenstern, Säulen & Dekorationen`, `<strong>${PART_REGISTRY.length} 3D parts</strong> spanning foundations, walls, timber framing, roofs, windows, pillars & props`)}</li>
                  <li>${P('<strong>Material- & Stil-Wechsel:</strong> 14 Fassaden-Stile und 6 Dachdeckungen lassen sich jederzeit live umschalten', '<strong>Material & Style Switching:</strong> 14 facade styles and 6 roof coverings can be swapped live at any time')}</li>
                  <li>${P('<strong>Kompakter EWB1-Code:</strong> Jeder Demo-Entwurf kann ohne Konto geteilt, kopiert und in der Community eingereicht werden', '<strong>Compact EWB1 Code:</strong> Any demo draft can be shared, copied, and submitted to the community without an account')}</li>
                  <li>${P('<strong>Direkte Spielintegration:</strong> Freigegebene Baupläne erscheinen unmittelbar im Baumenü von Hallstein & den Wendelauen', '<strong>Direct In-Game Integration:</strong> Approved blueprints appear immediately inside the build menu of Hallstein & the Wendelauen')}</li>
                </ul>
                <div class="vs-cta-row">
                  <a href="#/architect/studio" class="v-btn-launch" style="text-decoration:none;">
                    <span>🏗️</span><span>${P('3D-Gebäudeeditor Demo starten', 'Launch 3D Building Editor Demo')}</span>
                  </a>
                  <a href="#/contribute" class="vs-btn-ghost">${P('Bauplan-Idee einreichen', 'Submit Blueprint Idea')}</a>
                </div>
              </div>
              <div class="vs-stack">
                <img src="assets/portal/showcase/gebaeude_studio_0.jpg" alt="${P('3D-Gebäudeeditor Vorschau', '3D Building Editor Preview')}" class="vs-shot" />
              </div>
            </div>
          </div>
        </section>

        <section class="vs-section vs-band">
          <div class="v-container">
            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">${P('DIREKT IN DER 3D-DEMO LADEN', 'LOAD DIRECTLY INTO THE 3D DEMO')}</div>
              <h2 class="v-title-monumental v-title-compact">${P('Offizielle Vorlagen zum Ausprobieren', 'Official Templates to Explore')}</h2>
            </div>
            <div class="v-contrib-grid">
              ${presets.slice(0, 6).map((p) => `
                <div class="v-contrib-card">
                  <div class="v-contrib-card-top">
                    <div class="v-contrib-icon">🏛️</div>
                    <span class="v-contrib-need">${(p.parts?.length || 0)} ${P('Teile', 'parts')}</span>
                  </div>
                  <h3>${esc(p.metadata?.name || p.name || p.id)}</h3>
                  <p>${esc(p.metadata?.description || P('Offizieller Bauplan aus der Hallsteiner Architektur-Bibliothek. Frei inspizierbar & umbaubar im Demo-Modus.', 'Official blueprint from the Hallstein architectural library. Freely inspectable & remixable in demo mode.'))}</p>
                  <div class="v-contrib-actions">
                    <a href="#/architect/studio/${encodeURIComponent(p.id)}" class="vs-btn-ghost" style="padding:8px 14px; font-size:12.5px;">🏗️ ${P('In 3D-Demo laden →', 'Load in 3D Demo →')}</a>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // 3. EMBEDDED LIVE 3D BUILDING STUDIO (#/architect/studio[/presetId])
  // ---------------------------------------------------------------------------
  renderArchitectStudioSubpage() {
    const user = this.portal?.currentUser || authManager.getCurrentUser();
    const canSave = this.canUserSaveBlueprints();
    const presets = buildingLibrary.getOfficialBlueprints();
    const userBps = buildingLibrary.getUserBlueprints();

    return `
      <div class="v-architect-subpage">
        <div class="v-arch-subbar">
          <div class="v-arch-subbar-left">
            <button class="v-wiki-back-btn" onclick="window.vaelithPortal.navigateTo('architect/buildings')">
              ${P('← Zur Modul-Erklärung', '← Back to Module Overview')}
            </button>
            <div class="v-arch-title-pill">
              <strong>🏗️ ${P('3D-GEBÄUDEEDITOR', '3D BUILDING EDITOR')}</strong>
              <span>${P(`Live WebGL Studio (${PART_REGISTRY.length} Bauteile · ${canSave ? 'Speichern aktiv' : 'Demo-Modus'})`, `Live WebGL Studio (${PART_REGISTRY.length} parts · ${canSave ? 'Saving enabled' : 'Demo Mode'})`)}</span>
            </div>
          </div>

          <div class="v-arch-subbar-right">
            <div class="v-arch-preset-switcher">
              <label>${P('Vorlage laden:', 'Load Template:')}</label>
              <select id="v-arch-preset-select" class="v-wsb-select">
                <option value="">${P('— Bauwerk-Vorlage wählen —', '— Choose Blueprint Template —')}</option>
                <optgroup label="${P(`Offizielle Meister-Bauwerke (${presets.length})`, `Official Master Blueprints (${presets.length})`)}">
                  ${presets.map((p) => `<option value="${p.id}">🏛️ ${esc(p.metadata?.name || p.name)}</option>`).join('')}
                </optgroup>
                ${userBps.length > 0 ? `
                  <optgroup label="${P(`Eigene Entwürfe (${userBps.length})`, `Your Drafts (${userBps.length})`)}">
                    ${userBps.map((u) => `<option value="${u.id}">📐 ${esc(u.metadata?.name || u.name)}</option>`).join('')}
                  </optgroup>
                ` : ''}
              </select>
            </div>

            <div class="v-arch-perm-badge ${canSave ? 'authorized' : 'demo'}">
              <span class="v-apb-dot"></span>
              <span>${canSave
                ? P(`Autorisiert (${esc(user?.username || user?.displayName || 'Admin')}) · Speichern aktiv`, `Authorized (${esc(user?.username || user?.displayName || 'Admin')}) · Saving active`)
                : P('Demo-Modus (ohne Berechtigung) · Frei bauen & EWB1-Export aktiv', 'Demo Mode (no permission needed) · Free build & EWB1 export active')}</span>
            </div>
          </div>
        </div>

        <div id="v-architect-studio-host" class="v-architect-studio-host"></div>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // 4. DUNGEON-EDITOR EXPLANATION & LIVE INTERACTIVE DEMO (#/architect/dungeons)
  // ---------------------------------------------------------------------------
  renderDungeonsModulePage() {
    const modName = P('Dungeon-Editor', 'Dungeon Editor');
    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:400px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/showcase/dungeon_editor_0.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><a href="#/architect">The Architect</a><span>›</span><span class="vs-crumb-curr">${modName}</span></div>
            <div class="v-eyebrow">${P('MODUL II · GEWÖLBE, FALLEN & BOSSKAMMERN', 'MODULE II · VAULTS, TRAPS & BOSS CHAMBERS')}</div>
            <h1 class="vs-page-title">${modName}</h1>
            <p class="vs-page-lead">
              ${P(
                'Entwirf spielbare Dungeons Kachel für Kachel: Räume, Korridore, Säulen, Monster-Spawns, Fallen, Schatztruhen und finale Bosskammern — inklusive sofortiger Live-Sandbox im Demo-Modus.',
                'Craft playable dungeons tile by tile: chambers, corridors, pillars, monster spawns, traps, treasure chests, and final boss arenas — complete with an instant live sandbox in demo mode.'
              )}
            </p>
            ${this.renderModuleTabs('dungeons')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner(modName)}

            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">${P('INTERAKTIVE BROWSER-DEMO · DIREKT ZEICHNEN', 'INTERACTIVE BROWSER DEMO · PAINT DIRECTLY')}</div>
              <h2 class="v-title-monumental v-title-compact">${P('Dungeon-Grundriss Sandbox', 'Dungeon Floorplan Sandbox')}</h2>
              <p class="v-lead-text">${P(
                'Klicke oder ziehe über das 16×16-Kachelraster, um Kammern, Wände, Gegner und Bosse zu setzen. Rechts entsteht live der exportierbare Dungeon-Bauplan.',
                'Click or drag across the 16×16 tile grid to place chambers, walls, enemies, and bosses. On the right, the exportable dungeon blueprint updates in real time.'
              )}</p>
            </div>

            <div class="v-dng-demo" id="v-dng-demo-root">
              <div class="v-dng-panel">
                <h4>${P('1. Werkzeuge & Pinsel', '1. Tools & Brushes')}</h4>
                <div class="v-dng-tools" id="v-dng-tools">
                  ${DUNGEON_TOOLS.map((t, i) => `
                    <button type="button" class="v-dng-tool ${i === 0 ? 'active' : ''}" data-dng-tool="${t.id}">
                      <span>${t.icon}</span><span>${esc(L(t.label))}</span>
                    </button>
                  `).join('')}
                </div>

                <h4>${P('2. Dungeon-Thema', '2. Dungeon Theme')}</h4>
                <select id="v-dng-theme" class="v-wsb-select" style="width:100%;">
                  ${DUNGEON_DEMO_THEMES.map((th) => `<option value="${th.id}">${esc(L(th.name))}</option>`).join('')}
                </select>
                <p id="v-dng-theme-desc" style="font-size:12px; color:var(--v-text-muted); margin:0; line-height:1.45;">
                  ${esc(L(DUNGEON_DEMO_THEMES[0].desc))}
                </p>

                <h4>${P('3. Vorlagen & Schnellaktionen', '3. Templates & Quick Actions')}</h4>
                <div style="display:grid; gap:7px;">
                  <button type="button" class="vs-btn-ghost" id="v-dng-preset-crypt" style="justify-content:center; padding:8px 10px; font-size:12px;">🕯️ ${P('Beispiel: Gruft-Kammer', 'Preset: Crypt Chamber')}</button>
                  <button type="button" class="vs-btn-ghost" id="v-dng-preset-arena" style="justify-content:center; padding:8px 10px; font-size:12px;">👑 ${P('Beispiel: Boss-Arena', 'Preset: Boss Arena')}</button>
                  <button type="button" class="vs-btn-ghost" id="v-dng-clear" style="justify-content:center; padding:8px 10px; font-size:12px;">🧹 ${P('Raster leeren', 'Clear Grid')}</button>
                </div>
              </div>

              <div class="v-dng-canvas-wrap">
                <canvas id="v-dng-canvas" class="v-dng-canvas" width="512" height="512"></canvas>
                <div style="font-size:12px; color:var(--v-text-muted); text-align:center;">
                  ${P('Linksklick/Ziehen: gewählte Kachel zeichnen · Rechtsklick: Kachel entfernen', 'Left-click/Drag: paint selected tile · Right-click: erase tile')}
                </div>
              </div>

              <div class="v-dng-panel">
                <h4>${P('Live-Statistik (Demo)', 'Live Stats (Demo)')}</h4>
                <div class="v-dng-stats" id="v-dng-stats">
                  <div class="v-dng-stat"><strong id="v-dng-c-floor">0</strong>${P('Bodenkacheln', 'Floor Tiles')}</div>
                  <div class="v-dng-stat"><strong id="v-dng-c-enemy">0</strong>${P('Gegner-Spawns', 'Enemy Spawns')}</div>
                  <div class="v-dng-stat"><strong id="v-dng-c-loot">0</strong>${P('Schätze / Fallen', 'Loot / Traps')}</div>
                  <div class="v-dng-stat"><strong id="v-dng-c-valid">—</strong>${P('Prüfstatus', 'Validation')}</div>
                </div>

                <h4>${P('Export (Demo JSON)', 'Export (Demo JSON)')}</h4>
                <textarea id="v-dng-json" class="v-dng-code" readonly></textarea>
                <div style="display:grid; gap:8px;">
                  <button type="button" class="vs-btn-ghost" id="v-dng-copy" style="justify-content:center; padding:8px 10px; font-size:12.5px;">📋 ${P('JSON-Entwurf kopieren', 'Copy JSON Draft')}</button>
                  <button type="button" class="vs-btn-ghost" id="v-dng-download" style="justify-content:center; padding:8px 10px; font-size:12.5px;">💾 ${P('Als .json herunterladen', 'Download .json')}</button>
                  <a href="play.html?dungeon=vergessene-gruft" target="_blank" rel="noopener" class="v-btn-launch" style="justify-content:center; text-decoration:none; padding:9px 12px; font-size:12.5px;">
                    <span>🕯️</span><span>${P('Demo-Dungeon im Spiel testen', 'Play Demo Dungeon In-Game')}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="vs-section vs-band">
          <div class="v-container vs-split">
            <div>
              <div class="v-eyebrow">${P('DER VOLLSTÄNDIGE INGAME-EDITOR', 'THE FULL IN-GAME EDITOR')}</div>
              <h2 class="v-title-monumental v-title-compact">${P('Vom 2D-Grundriss direkt in die 3D-Kammer', 'From 2D Floorplan Straight into 3D Chambers')}</h2>
              <p class="v-lead-text">
                ${P(
                  'Der vollständige Dungeon-Editor in der Verwaltung verwandelt deine Grundrisse automatisch in 3D-Räume mit dynamischem Fackel- und Kristalllicht, NavMesh-Wegfindung, versiegelten Boss-Toren und skalierten Beutetabellen.',
                  'The full Dungeon Editor inside the Admin Suite automatically turns floorplans into 3D chambers with dynamic torch & crystal lighting, NavMesh pathfinding, sealed boss gates, and scaled loot tables.'
                )}
              </p>
              <ul class="v-arch-feature-list">
                <li>${P('<strong>Automatische Wand- & Bogen-Verbindung:</strong> Ecken, Säulen und Gewölbe passen sich automatisch an Nachbarkacheln an', '<strong>Automatic Wall & Arch Stitching:</strong> Corners, columns, and vaults adapt automatically to neighboring tiles')}</li>
                <li>${P('<strong>Begegnungs-Steuerung:</strong> Lege Rudel, Elite-Wächter, Fallen-Auslöser und Boss-Phasen exakt fest', '<strong>Encounter Control:</strong> Define packs, elite guardians, trap triggers, and boss phases with precision')}</li>
                <li>${P('<strong>1-Klick-Testlauf:</strong> Ein Klick startet deinen Entwurf direkt mit deinem Helden in der Spiel-Engine', '<strong>One-Click Playtest:</strong> Launch your layout directly inside the game engine with your hero')}</li>
              </ul>
            </div>
            <figure class="vs-frame">
              <img src="assets/portal/showcase/dungeon_editor_0.jpg" alt="${P('Dungeon-Editor Vorschau', 'Dungeon Editor Preview')}" class="vs-shot" />
              <figcaption>${P('Die mitgelieferte „Vergessene Gruft“ im 3D-Dungeon-Editor.', 'The included "Forgotten Crypt" inside the 3D Dungeon Editor.')}</figcaption>
            </figure>
          </div>
        </section>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // 5. AUDIO-STUDIO EXPLANATION & LIVE WEBAUDIO DEMO (#/architect/audio)
  // ---------------------------------------------------------------------------
  renderAudioModulePage() {
    const M = this.musicData || { DEFS: [], PLACES: [] };
    const songs = (M.DEFS || []).filter((d) => d.kind !== 'signal' && !String(d.id).startsWith('ruf-'));
    const places = M.PLACES || [];
    const where = (id) => places.filter((p) => (p.songs || []).includes(id) || (p.night || []).includes(id) || p.fight === id).map((p) => p.title);
    const LEVELS = P(['Ruhe', 'Spannung', 'Kampf', 'Höhepunkt'], ['Calm', 'Tension', 'Combat', 'Climax']);
    const modName = P('Audio-Studio', 'Audio Studio');

    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:400px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/showcase/audio_studio_0.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><a href="#/architect">The Architect</a><span>›</span><span class="vs-crumb-curr">${modName}</span></div>
            <div class="v-eyebrow">${P('MODUL III · PROZEDURALE MUSIK & KLANGDESIGN', 'MODULE III · PROCEDURAL MUSIC & SOUND DESIGN')}</div>
            <h1 class="vs-page-title">${P('Audio-Studio & Musik-Editor', 'Audio Studio & Music Editor')}</h1>
            <p class="vs-page-lead">
              ${P(
                'Emberwild streamt keine starren MP3-Schleifen: Alle Instrumente werden live im Browser synthetisiert und reagieren dynamisch auf Tageszeit, Gebiet und Kampfintensität.',
                'Emberwild does not stream static MP3 loops: every instrument is synthesized live in the browser and adapts dynamically to time of day, region, and combat intensity.'
              )}
            </p>
            ${this.renderModuleTabs('audio')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner(modName)}

            <div class="vs-player" id="v-arch-audio-player">
              <div class="vs-player-head">
                <div>
                  <div class="v-eyebrow">${P('LIVE AUDIO-STUDIO DEMO · ECHTZEIT-SYNTHESE IM BROWSER', 'LIVE AUDIO STUDIO DEMO · REAL-TIME BROWSER SYNTHESIS')}</div>
                  <h2 id="v-aud-title">${P('Wähle eine Komposition aus der Bibliothek', 'Choose a Composition from the Library')}</h2>
                  <p id="v-aud-about" class="vs-muted">${P(
                    `Klicke auf eines der ${songs.length} offiziellen Stücke, um den Live-Synthesizer zu starten und die vier dynamischen Kampfschichten in Echtzeit zu testen.`,
                    `Click any of the ${songs.length} official pieces to fire up the live synthesizer and audition all four adaptive combat layers in real time.`
                  )}</p>
                  <div class="v-aud-meta-row" id="v-aud-meta"></div>
                </div>
                <div class="vs-player-ctrl">
                  <button type="button" class="vs-play" id="v-aud-play" disabled aria-label="${P('Abspielen / Stopp', 'Play / Stop')}">▶</button>
                </div>
              </div>

              <canvas class="vs-viz" id="v-aud-viz" width="1200" height="170"></canvas>
              <div class="vs-progress" id="v-aud-progress"><i></i><span></span></div>

              <div class="vs-levels" role="group" aria-label="${P('Dynamische Kampf-Intensität', 'Dynamic Combat Intensity')}">
                ${LEVELS.map((l, i) => `<button type="button" class="vs-level ${i === 0 ? 'active' : ''}" data-aud-level="${i}"><b>${i}</b>${l}</button>`).join('')}
              </div>
              <p class="vs-muted vs-center">${P(
                'Stufe 0–3 schaltet zusätzliche Instrumentenspuren & Rhythmus-Schichten live hinzu — identisch zur Kampf-Engine im Spiel.',
                'Levels 0–3 engage additional instrument tracks & percussion layers live — identical to the in-game combat engine.'
              )}</p>

              <div class="v-aud-track-list" id="v-aud-tracks"></div>

              <div class="vs-songs" style="margin-top:20px;">
                ${songs.map((s) => `
                  <button type="button" class="vs-song" data-aud-song="${esc(s.id)}">
                    <strong>${esc(s.name)}</strong>
                    <small>${s.kind === 'fight' || s.kind === 'boss' ? P('⚔️ Kampf · ', '⚔️ Combat · ') : ''}${s.mood ? esc(s.mood[0].toUpperCase() + s.mood.slice(1)) + ' · ' : ''}${esc(where(s.id).slice(0, 2).join(' · ') || 'Studio')}</small>
                  </button>
                `).join('') || `<p class="vs-muted">${P('Keine Musikstücke geladen.', 'No music tracks loaded.')}</p>`}
              </div>
            </div>
          </div>
        </section>

        <section class="vs-section vs-band">
          <div class="v-container vs-split">
            <div>
              <div class="v-eyebrow">${P('KOMPONIEREN OHNE EXTERNE SOFTWARE', 'COMPOSE WITHOUT EXTERNAL SOFTWARE')}</div>
              <h2 class="v-title-monumental v-title-compact">${P('Notenraster, Spuren & Gebiets-Zuweisung', 'Note Grid, Tracks & Zone Assignment')}</h2>
              <p class="v-lead-text">
                ${P(
                  'Das vollständige Audio-Studio bietet ein komplettes Notenraster pro Spur und Abschnitt, eigene Synthesizer-Instrumente (Harfe, Streicher, Hörner, Schlagwerk, Kristallklänge) sowie eine direkte Verknüpfung an Tag-, Nacht- und Boss-Szenen.',
                  'The full Audio Studio offers a complete note grid per track and section, custom synth instruments (harp, strings, horns, percussion, crystal chimes), and direct assignment to day, night, and boss scenes.'
                )}
              </p>
              <ul class="v-arch-feature-list">
                <li>${P('<strong>4 adaptive Ebenen:</strong> Jeder Track definiert genau, ab welcher Kampf-Stufe er einsetzt', '<strong>4 Adaptive Layers:</strong> Each track defines the exact combat intensity level at which it enters')}</li>
                <li>${P('<strong>Null Download-Ballast:</strong> Komplette Soundtracks belegen nur wenige Kilobyte als Partitur-Daten', '<strong>Zero Download Bloat:</strong> Complete soundtracks take only a few kilobytes as live score data')}</li>
                <li>${P('<strong>Community-Kompositionen:</strong> Du kannst Musikideen, Stimmungen oder Partituren direkt über <em>Mithelfen</em> beitragen', '<strong>Community Compositions:</strong> Submit musical ideas, moods, or score drafts directly via <em>Contribute</em>')}</li>
              </ul>
              <div class="vs-cta-row">
                <a href="#/contribute" class="v-btn-launch" style="text-decoration:none;"><span>🎵</span><span>${P('Musik-Konzept beitragen', 'Contribute Music Concept')}</span></a>
                ${this.canUserSaveBlueprints() ? `<a href="admin.html#musik" target="_blank" rel="noopener" class="vs-btn-ghost">🎼 ${P('Vollständiges Admin-Studio öffnen', 'Open Full Admin Studio')}</a>` : ''}
              </div>
            </div>
            <div class="vs-stack vs-stack-3">
              <img src="assets/portal/showcase/audio_studio_0.jpg" alt="${P('Audio-Studio Song-Editor', 'Audio Studio Song Editor')}" class="vs-shot" />
              <img src="assets/portal/showcase/audio_studio_1.jpg" alt="${P('Audio-Studio Spuren', 'Audio Studio Tracks')}" class="vs-shot" />
              <img src="assets/portal/showcase/audio_studio_2.jpg" alt="${P('Audio-Studio Orte', 'Audio Studio Locations')}" class="vs-shot" />
            </div>
          </div>
        </section>
      </div>
    `;
  }

  renderArchitectView(moduleKey = 'hub') {
    this.activeModule = moduleKey || 'hub';
    if (this.activeModule === 'studio') return this.renderArchitectStudioSubpage();
    if (this.activeModule === 'buildings') return this.renderBuildingsModulePage();
    if (this.activeModule === 'dungeons') return this.renderDungeonsModulePage();
    if (this.activeModule === 'audio') return this.renderAudioModulePage();
    return this.renderArchitectHub();
  }

  // ---------------------------------------------------------------------------
  // MOUNTING: 3D STUDIO / DUNGEON DEMO / AUDIO DEMO
  // ---------------------------------------------------------------------------
  async mountActiveModule(moduleKey = 'hub', subArg = null) {
    this.stopAudioDemo(false);
    if (moduleKey === 'studio') {
      await this.mountStudioInPage(subArg);
    } else if (moduleKey === 'dungeons') {
      this.mountDungeonDemo();
    } else if (moduleKey === 'audio') {
      this.mountAudioDemo();
    }
  }

  async mountStudioInPage(initialBlueprintId = null) {
    this.ensurePortalRuntimeEnvironment();
    const host = document.getElementById('v-architect-studio-host');
    if (!host) return;

    preloadArchitecturalTextures();

    if (!this.isInitialized) {
      buildingWorkshop.init();
      workshopUI.init();
      this.isInitialized = true;
    } else {
      buildingWorkshop.preloadAllWorkshopParts();
    }

    if (workshopUI.root && workshopUI.root.parentElement !== host) {
      workshopUI.root.classList.add('v-embedded-workshop');
      host.appendChild(workshopUI.root);
    }

    workshopUI.root.classList.remove('hidden');
    const targetBpId = initialBlueprintId || 'official_village_cottage';
    await buildingWorkshop.openWorkshop(targetBpId);
    workshopUI.render();

    setTimeout(() => { buildingWorkshop.onResize(); workshopUI.layout(); }, 350);
    this.isStudioMounted = true;

    const selectEl = document.getElementById('v-arch-preset-select');
    if (selectEl) {
      selectEl.value = targetBpId;
      selectEl.onchange = async (e) => {
        const bpId = e.target.value;
        if (!bpId) return;
        await buildingWorkshop.openWorkshop(bpId);
        workshopUI.render();
        this.showPortalToast(P(`Vorlage „${e.target.options[e.target.selectedIndex].text}“ geladen.`, `Template "${e.target.options[e.target.selectedIndex].text}" loaded.`));
      };
    }
  }

  unmountStudio() {
    this.stopAudioDemo(false);
    if (this.isStudioMounted && buildingWorkshop.active) {
      buildingWorkshop.closeWorkshop();
    }
    this.isStudioMounted = false;
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE DUNGEON DEMO SANDBOX
  // ---------------------------------------------------------------------------
  mountDungeonDemo() {
    const canvas = document.getElementById('v-dng-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const N = 16;
    const cell = canvas.width / N;

    if (!this._dungeonState) {
      this._dungeonState = {
        tool: 'floor',
        themeId: 'crypt',
        grid: Array.from({ length: N }, () => Array(N).fill('')),
      };
      this._loadDungeonPreset('crypt');
    }
    const st = this._dungeonState;

    const themeObj = () => DUNGEON_DEMO_THEMES.find((t) => t.id === st.themeId) || DUNGEON_DEMO_THEMES[0];
    const render = () => {
      const th = themeObj();
      ctx.fillStyle = '#090807';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let floors = 0, enemies = 0, loot = 0, hasSpawn = false, hasBoss = false;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const v = st.grid[y][x];
          const px = x * cell, py = y * cell;
          if (v) {
            ctx.fillStyle = v === 'wall' ? th.wall : th.floor;
            ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
            if (v !== 'wall') floors++;
            if (v === 'wall') {
              ctx.strokeStyle = 'rgba(255,255,255,0.08)';
              ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
            } else if (v === 'door') {
              ctx.fillStyle = th.accent;
              ctx.fillRect(px + 6, py + cell * 0.36, cell - 12, cell * 0.28);
            } else if (v === 'pillar') {
              ctx.fillStyle = '#8d8377';
              ctx.beginPath(); ctx.arc(px + cell / 2, py + cell / 2, cell * 0.26, 0, Math.PI * 2); ctx.fill();
            } else if (v === 'spawn') {
              hasSpawn = true;
              ctx.fillStyle = '#39d98a';
              ctx.beginPath(); ctx.arc(px + cell / 2, py + cell / 2, cell * 0.3, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#071c12'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText('S', px + cell / 2, py + cell / 2 + 1);
            } else if (v === 'enemy') {
              enemies++;
              ctx.fillStyle = '#eb5757';
              ctx.beginPath(); ctx.arc(px + cell / 2, py + cell / 2, cell * 0.27, 0, Math.PI * 2); ctx.fill();
            } else if (v === 'trap') {
              loot++;
              ctx.strokeStyle = '#f2994a'; ctx.lineWidth = 2;
              ctx.strokeRect(px + 7, py + 7, cell - 14, cell - 14);
            } else if (v === 'chest') {
              loot++;
              ctx.fillStyle = '#f2c94c';
              ctx.fillRect(px + 8, py + 9, cell - 16, cell - 18);
            } else if (v === 'boss') {
              hasBoss = true; enemies++;
              ctx.fillStyle = '#bb6bd9';
              ctx.beginPath(); ctx.arc(px + cell / 2, py + cell / 2, cell * 0.34, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillText('B', px + cell / 2, py + cell / 2 + 1);
            }
          }
          ctx.strokeStyle = 'rgba(212, 184, 121, 0.08)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px, py, cell, cell);
        }
      }

      const elFloor = document.getElementById('v-dng-c-floor');
      const elEnemy = document.getElementById('v-dng-c-enemy');
      const elLoot = document.getElementById('v-dng-c-loot');
      const elValid = document.getElementById('v-dng-c-valid');
      const elJson = document.getElementById('v-dng-json');
      if (elFloor) elFloor.textContent = String(floors);
      if (elEnemy) elEnemy.textContent = String(enemies);
      if (elLoot) elLoot.textContent = String(loot);
      if (elValid) {
        elValid.textContent = hasSpawn && hasBoss
          ? P('✓ Spielbar', '✓ Playable')
          : (!hasSpawn ? P('Eingang fehlt', 'Missing entrance') : P('Boss fehlt', 'Missing boss'));
        elValid.style.color = hasSpawn && hasBoss ? '#5be8a6' : '#f2b866';
      }
      if (elJson) {
        const markers = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const v = st.grid[y][x];
          if (v && v !== 'floor' && v !== 'wall') markers.push({ type: v, x, y });
        }
        elJson.value = JSON.stringify({
          format: 'emberwild-dungeon-demo-v1',
          theme: st.themeId,
          size: N,
          stats: { floors, enemies, loot, hasSpawn, hasBoss },
          markers,
        }, null, 2);
      }
    };

    const paint = (ev, forceErase = false) => {
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor(((ev.clientX - rect.left) / rect.width) * N);
      const y = Math.floor(((ev.clientY - rect.top) / rect.height) * N);
      if (x < 0 || y < 0 || x >= N || y >= N) return;
      const tool = forceErase ? 'erase' : st.tool;
      if (tool === 'spawn' || tool === 'boss') {
        for (let ry = 0; ry < N; ry++) for (let rx = 0; rx < N; rx++) {
          if (st.grid[ry][rx] === tool) st.grid[ry][rx] = 'floor';
        }
      }
      st.grid[y][x] = tool === 'erase' ? '' : tool;
      render();
    };

    let drawing = false;
    let rightBtn = false;
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onpointerdown = (e) => { drawing = true; rightBtn = e.button === 2; paint(e, rightBtn); };
    canvas.onpointermove = (e) => { if (drawing) paint(e, rightBtn); };
    window.addEventListener('pointerup', () => { drawing = false; });

    document.querySelectorAll('[data-dng-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.dngTool === st.tool);
      b.onclick = () => {
        st.tool = b.dataset.dngTool;
        document.querySelectorAll('[data-dng-tool]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });

    const themeSel = document.getElementById('v-dng-theme');
    if (themeSel) {
      themeSel.value = st.themeId;
      themeSel.onchange = () => {
        st.themeId = themeSel.value;
        const descEl = document.getElementById('v-dng-theme-desc');
        if (descEl) descEl.textContent = L(themeObj().desc);
        render();
      };
    }

    document.getElementById('v-dng-preset-crypt')?.addEventListener('click', () => { this._loadDungeonPreset('crypt'); render(); });
    document.getElementById('v-dng-preset-arena')?.addEventListener('click', () => { this._loadDungeonPreset('arena'); render(); });
    document.getElementById('v-dng-clear')?.addEventListener('click', () => {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) st.grid[y][x] = '';
      render();
    });
    document.getElementById('v-dng-copy')?.addEventListener('click', async () => {
      const txt = document.getElementById('v-dng-json')?.value || '';
      try { await navigator.clipboard.writeText(txt); this.showPortalToast(P('Dungeon-Entwurf in die Zwischenablage kopiert!', 'Dungeon draft copied to clipboard!')); }
      catch (e) { this.showPortalToast(P('Bitte Text im Feld markieren & kopieren.', 'Please select and copy the text manually.')); }
    });
    document.getElementById('v-dng-download')?.addEventListener('click', () => {
      const txt = document.getElementById('v-dng-json')?.value || '{}';
      const blob = new Blob([txt], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `emberwild-dungeon-${st.themeId}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      this.showPortalToast(P('Dungeon-Entwurf als .json gespeichert.', 'Dungeon draft saved as .json.'));
    });

    render();
  }

  _loadDungeonPreset(kind) {
    const g = this._dungeonState.grid;
    const N = g.length;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y][x] = '';
    const box = (x0, y0, x1, y1) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        g[y][x] = (x === x0 || x === x1 || y === y0 || y === y1) ? 'wall' : 'floor';
      }
    };
    if (kind === 'arena') {
      box(2, 2, 13, 13);
      g[12][7] = 'spawn'; g[12][8] = 'floor'; g[13][7] = 'door';
      g[5][5] = 'pillar'; g[5][10] = 'pillar'; g[10][5] = 'pillar'; g[10][10] = 'pillar';
      g[7][4] = 'enemy'; g[7][11] = 'enemy';
      g[4][7] = 'boss';
      g[3][3] = 'chest'; g[3][12] = 'chest';
      g[9][7] = 'trap'; g[9][8] = 'trap';
    } else {
      box(1, 10, 6, 14);
      box(5, 6, 10, 11);
      box(9, 1, 14, 7);
      g[10][5] = 'door'; g[10][6] = 'floor';
      g[6][9] = 'door'; g[6][10] = 'floor';
      g[12][3] = 'spawn';
      g[8][7] = 'enemy'; g[9][8] = 'enemy'; g[8][9] = 'trap';
      g[11][2] = 'chest';
      g[4][10] = 'pillar'; g[4][13] = 'pillar';
      g[3][12] = 'boss';
      g[2][13] = 'chest';
    }
  }

  // ---------------------------------------------------------------------------
  // LIVE WEBAUDIO STUDIO DEMO
  // ---------------------------------------------------------------------------
  mountAudioDemo() {
    const M = this.musicData;
    const canvas = document.getElementById('v-aud-viz');
    const playBtn = document.getElementById('v-aud-play');
    const titleEl = document.getElementById('v-aud-title');
    const aboutEl = document.getElementById('v-aud-about');
    const metaEl = document.getElementById('v-aud-meta');
    const tracksEl = document.getElementById('v-aud-tracks');
    const progEl = document.getElementById('v-aud-progress');
    if (!M || !canvas || !playBtn) return;

    const st = this.audioState;
    const renderTracks = (song) => {
      if (!tracksEl) return;
      const list = song?.tracks || [];
      tracksEl.innerHTML = list.map((tr) => {
        const minLv = tr.minLevel ?? tr.level ?? 0;
        const active = st.level >= minLv;
        return `<div class="v-aud-track-chip ${active ? 'active' : ''}"><span>🎵 ${esc(tr.name || tr.inst || tr.id || P('Spur', 'Track'))}</span><small>${P(`ab Stufe ${minLv}`, `from lvl ${minLv}`)}</small></div>`;
      }).join('');
    };

    const pick = async (id) => {
      const def = (M.DEFS || []).find((d) => d.id === id);
      if (!def) return;
      document.querySelectorAll('[data-aud-song]').forEach((b) => b.classList.toggle('active', b.dataset.audSong === id));
      if (titleEl) titleEl.textContent = def.name;
      if (aboutEl) aboutEl.textContent = def.about || P('Prozedurale Komposition aus dem Emberwild Audio-Studio.', 'Procedural composition from the Emberwild Audio Studio.');
      await this._playAudioSong(id, { playBtn, progEl, canvas, metaEl, renderTracks });
    };

    document.querySelectorAll('[data-aud-song]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.audSong)));
    document.querySelectorAll('[data-aud-level]').forEach((b) => b.addEventListener('click', () => {
      st.level = +b.dataset.audLevel;
      document.querySelectorAll('[data-aud-level]').forEach((x) => x.classList.toggle('active', x === b));
      st.player?.setLevel(st.level);
      if (st.song) renderTracks(st.song);
    }));
    playBtn.addEventListener('click', () => {
      if (st.player) this.stopAudioDemo(false);
      else if (st.id) pick(st.id);
    });
    this._drawAudioIdle(canvas);
  }

  async _playAudioSong(id, ui) {
    const st = this.audioState;
    this.stopAudioDemo(false);
    st.id = id;
    const job = (st.job = {});
    const [{ library }, { SongPlayer }, { bank }] = await Promise.all([
      import('../audio/score/library.js'),
      import('../audio/score/player.js'),
      import('../audio/score/bank.js'),
    ]);
    await library.ready;
    const song = library.song(id);
    if (!song || st.job !== job) return;
    st.song = song;

    if (ui.metaEl) {
      ui.metaEl.innerHTML = [
        song.bpm ? `<span class="v-aud-pill">⏱️ ${song.bpm} BPM</span>` : '',
        song.key ? `<span class="v-aud-pill">🎼 ${P('Tonart', 'Key')} ${esc(song.key)}</span>` : '',
        `<span class="v-aud-pill">🎚️ ${(song.tracks || []).length} ${P('Instrumenten-Spuren', 'Instrument Tracks')}</span>`,
        `<span class="v-aud-pill">🔒 ${P('Demo-Wiedergabe', 'Demo Playback')}</span>`,
      ].join('');
    }
    ui.renderTracks?.(song);

    if (!st.ctx) {
      st.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = st.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3;
      st.out = st.ctx.createGain(); st.out.gain.value = 0.9;
      st.out.connect(comp); comp.connect(st.ctx.destination);
    }
    if (st.ctx.state === 'suspended') await st.ctx.resume();
    ui.playBtn.disabled = true; ui.playBtn.textContent = '…';
    ui.progEl.classList.add('on');
    const bar = ui.progEl.querySelector('i'), txt = ui.progEl.querySelector('span');
    if (txt) txt.textContent = P('Instrumente werden im Browser synthetisiert …', 'Synthesizing instruments in the browser…');
    await bank.load(song, { ms: 20000, progress: (k) => { if (bar) bar.style.width = `${Math.round(k * 100)}%`; } });
    if (st.job !== job) return;

    ui.progEl.classList.remove('on');
    const p = (st.player = new SongPlayer(st.ctx, st.out, song, { level: st.level, meters: true, repeats: 0 }));
    p.start(st.ctx.currentTime + 0.08);
    st.timer = setInterval(() => p.schedule(st.ctx.currentTime + 0.3), 40);
    ui.playBtn.disabled = false; ui.playBtn.textContent = '■'; ui.playBtn.classList.add('on');
    st.ui = ui;

    const c = ui.canvas, g = c.getContext('2d'), data = new Uint8Array(p.meter.frequencyBinCount);
    const draw = () => {
      if (st.player !== p) return;
      p.meter.getByteFrequencyData(data);
      g.clearRect(0, 0, c.width, c.height);
      const n = 96, w = c.width / n;
      for (let i = 0; i < n; i++) {
        const v = data[Math.floor(Math.pow(i / n, 1.7) * data.length * 0.6)] / 255;
        const h = Math.max(2, v * c.height * 0.92);
        const grd = g.createLinearGradient(0, c.height - h, 0, c.height);
        grd.addColorStop(0, `rgba(46,211,198,${0.35 + v * 0.65})`);
        grd.addColorStop(1, 'rgba(212,184,121,0.35)');
        g.fillStyle = grd;
        g.fillRect(i * w + 1, c.height - h, w - 2, h);
      }
      st.raf = requestAnimationFrame(draw);
    };
    draw();
  }

  stopAudioDemo(dispose = false) {
    const st = this.audioState;
    if (!st) return;
    st.job = null;
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    if (st.raf) { cancelAnimationFrame(st.raf); st.raf = null; }
    if (st.player) {
      const p = st.player; st.player = null;
      try { p.stop(0.6); } catch (e) {}
      setTimeout(() => p.dispose(), 1200);
    }
    if (st.ui) {
      st.ui.playBtn.textContent = '▶';
      st.ui.playBtn.classList.remove('on');
      st.ui.playBtn.disabled = !st.id;
      this._drawAudioIdle(st.ui.canvas);
    }
    if (dispose && st.ctx) {
      const ctx = st.ctx; st.ctx = null;
      setTimeout(() => ctx.close().catch(() => {}), 1500);
    }
  }

  _drawAudioIdle(c) {
    if (!c) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = 'rgba(212,184,121,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= c.width; x += 8) g.lineTo(x, c.height / 2 + Math.sin(x / 38) * 10 * Math.sin(x / 300));
    g.stroke();
  }
}
