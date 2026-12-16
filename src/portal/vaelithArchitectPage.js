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

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

export const ARCHITECT_MODULES = [
  {
    id: 'buildings',
    icon: '🏗️',
    title: '3D-Gebäudeeditor',
    short: 'Bauplan- & Architektur-Studio',
    badge: 'Live WebGL Demo',
    heroImg: 'assets/portal/showcase/gebaeude_studio_0.jpg',
    lead: 'Entwirf Häuser, Schmieden, Türme und ganze Gutshöfe direkt im Browser aus über 100 modularen Bauteilen mit Magnet-Snapping und wählbaren Fassaden-Stilen.',
    features: [
      'Freies Bauen in Echtzeit-3D mit Wänden, Dächern, Böden, Treppen & Dekorationen',
      '14 Fassaden-Stile & 6 Dachdeckungen — mit einem Klick wechselbar',
      'Im Demo-Modus ohne Berechtigung frei testbar & als EWB1-Code exportierbar',
    ],
  },
  {
    id: 'dungeons',
    icon: '🕯️',
    title: 'Dungeon-Editor',
    short: 'Kammern, Fallen & Boss-Arenen',
    badge: 'Interaktive Demo-Sandbox',
    heroImg: 'assets/portal/showcase/dungeon_editor_0.jpg',
    lead: 'Zeichne Gewölbe, Katakomben und Kristallkavernen auf einem Kachelraster, setze Gegner-Gruppen, Fallen, Schatztruhen und Lichtstimmungen.',
    features: [
      '10 eigenständige Dungeon-Themen von Gruft bis Uldrun-Kristallkammer',
      'Interaktive Grundriss-Sandbox direkt im Browser (Demo ohne Schreibrechte)',
      'Sofort als JSON-Entwurf kopierbar oder im Demo-Dungeon direkt spielbar',
    ],
  },
  {
    id: 'audio',
    icon: '🎼',
    title: 'Audio-Studio',
    short: 'Dynamische Spielmusik & Klangräume',
    badge: 'Live WebAudio Demo',
    heroImg: 'assets/portal/showcase/audio_studio_0.jpg',
    lead: 'Alle Stücke in Emberwild werden direkt im Browser aus Spuren und Instrumenten gerechnet und schalten im Kampf nahtlos durch vier Intensitätsstufen.',
    features: [
      'Alle Spielstücke direkt hier im Browser anhören & live testen',
      'Dynamische 4-Stufen-Intensität: Ruhe, Spannung, Kampf & Höhepunkt',
      'Echtzeit-Frequenzanalyse, Spuren-Übersicht & Gebietszuordnung im Demo-Modus',
    ],
  },
];

const DUNGEON_DEMO_THEMES = [
  { id: 'crypt', name: 'Vergessene Gruft', floor: '#2a2623', wall: '#524942', accent: '#c99b52', desc: 'Kalter Bruchstein, flackernde Kohlenbecken und stille Steinsarkophage.' },
  { id: 'ember', name: 'Glutschächte', floor: '#2c1c18', wall: '#633528', accent: '#ff7b3b', desc: 'Basaltgänge über flüssiger Glut, Eisengitter und heiße Dampfspalten.' },
  { id: 'archive', name: 'Versunkenes Archiv', floor: '#18292c', wall: '#2e5158', accent: '#48dfd2', desc: 'Überflutete Bibliothekshallen, treibende Pergamente und blaugrünes Leuchten.' },
  { id: 'uldrun', name: 'Uldrun-Kristallhallen', floor: '#1f1d2e', wall: '#463f6e', accent: '#b78cff', desc: 'Singende Resonanzsäulen tief unter den Wendelauen.' },
  { id: 'catacombs', name: 'Knochen-Katakomben', floor: '#24221f', wall: '#4b453d', accent: '#d8cfa8', desc: 'Enge Grabnischen, Fallgitter und uralte Wächtersiegel.' },
];

const DUNGEON_TOOLS = [
  { id: 'floor', icon: '⬜', label: 'Boden', color: '#453e37' },
  { id: 'wall', icon: '🧱', label: 'Mauer', color: '#7b6c5a' },
  { id: 'door', icon: '🚪', label: 'Tor', color: '#c89b52' },
  { id: 'pillar', icon: '🏛️', label: 'Säule', color: '#8e8478' },
  { id: 'spawn', icon: '🧭', label: 'Eingang', color: '#39d98a' },
  { id: 'enemy', icon: '⚔️', label: 'Gegner', color: '#eb5757' },
  { id: 'trap', icon: '⚠️', label: 'Falle', color: '#f2994a' },
  { id: 'chest', icon: '💎', label: 'Schatz', color: '#f2c94c' },
  { id: 'boss', icon: '👑', label: 'Boss', color: '#bb6bd9' },
  { id: 'erase', icon: '🧹', label: 'Leeren', color: '#141210' },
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
            errors: ['Speichern erfordert ein Konto mit Architekten-Berechtigung (The Architect). Im Demo-Modus kannst du deinen Entwurf jederzeit über „Teilen“ als EWB1-Code exportieren!'],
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
            <div class="ewk-s-plaque">The Architect · Demo-Modus</div>
            <div class="fl"></div>
          </div>
          <p style="color:#efe0c4; font-size:14.5px; line-height:1.6; margin:14px 0;">
            Alle Werkzeuge stehen dir ohne Berechtigung im <strong>vollständigen Interaktiv- & Demo-Modus</strong> offen.
            Das direkte Speichern in die offizielle Server-Bibliothek erfordert eine freigeschaltete <strong>Architekten- oder Creator-Rolle</strong>.
          </p>
          <div style="padding:12px 14px; border-radius:4px; background:rgba(0,0,0,0.35); border:1px solid rgba(196,150,76,0.28); margin-bottom:16px; font-size:13px; color:#d7c6a5;">
            <strong>Aktueller Status:</strong> ${user ? `${esc(user.displayName || user.username)} (${esc(user.role || 'Spieler')})` : 'Gast (Demo-Modus)'}<br>
            • <strong>Als Gast:</strong> Nutze jederzeit <em>„Teilen“</em> oder <em>„JSON exportieren“</em>, um deinen Entwurf zu sichern oder unter <em>Mithelfen</em> einzureichen.<br>
            • <strong>Als Creator / Admin:</strong> Nach der Anmeldung stehen dir die direkten Speicherfunktionen offen.
          </div>
          <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap;">
            <button type="button" class="ewk-btn sm" id="v-arch-perm-ok">Weiter in der Demo</button>
            <button type="button" class="ewk-btn primary sm" id="v-arch-perm-login">Anmelden</button>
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
      { id: 'hub', href: '#/architect', label: '🏛️ Übersicht' },
      { id: 'buildings', href: '#/architect/buildings', label: '🏗️ 3D-Gebäudeeditor' },
      { id: 'dungeons', href: '#/architect/dungeons', label: '🕯️ Dungeon-Editor' },
      { id: 'audio', href: '#/architect/audio', label: '🎼 Audio-Studio' },
      { id: 'studio', href: '#/architect/studio', label: '⚡ 3D-Studio (Live Demo)' },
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
          <strong>${canSave ? `✓ Autorisierter Zugang (${esc(user?.displayName || user?.username || 'Admin')})` : '✦ Interaktiver Demo-Modus (Keine Berechtigung erforderlich)'}</strong>
          <p>${canSave
            ? `Du bist angemeldet und kannst im ${esc(moduleName)} Entwürfe erstellen, exportieren und direkt einreichen.`
            : `Teste ${esc(moduleName)} direkt hier im Browser. Speichern auf dem Live-Server bleibt gesperrt – lokale Exporte & Vorschauen sind jederzeit aktiv.`}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          ${!canSave ? `<button type="button" class="vs-btn-ghost" onclick="window.vaelithPortal.openLoginModal()">🔑 Konto anmelden</button>` : ''}
          <a href="#/contribute" class="vs-btn-ghost">🤝 Beitrag einreichen</a>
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
            <div class="v-eyebrow">DIE WERKSTATT DER WELTENBAUER · DREI MODULE</div>
            <h1 class="vs-page-title">The Architect</h1>
            <p class="vs-page-lead">
              Bauwerke in Echtzeit-3D, unterirdische Dungeons und dynamische Spielmusik — alle drei Kreativ-Module von Emberwild laufen direkt im Browser und lassen sich ohne Berechtigungen im Demo-Modus ausprobieren.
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
                    <span class="v-arch-card-badge">${esc(m.badge)}</span>
                  </div>
                  <div class="v-arch-card-body">
                    <div class="v-eyebrow">${m.icon} ${esc(m.short)}</div>
                    <h3>${esc(m.title)}</h3>
                    <p>${esc(m.lead)}</p>
                    <ul class="v-arch-feature-list">
                      ${m.features.map((f) => `<li>${esc(f)}</li>`).join('')}
                    </ul>
                    <div class="v-arch-card-foot">
                      <a href="#/architect/${m.id}" class="v-btn-launch" style="text-decoration:none; padding:9px 16px; font-size:12.5px;">
                        <span>${m.icon}</span><span>Modul & Demo öffnen →</span>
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
    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:400px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/showcase/gebaeude_studio_0.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><a href="#/architect">The Architect</a><span>›</span><span class="vs-crumb-curr">3D-Gebäudeeditor</span></div>
            <div class="v-eyebrow">MODUL I · ARCHITEKTUR & SIEDLUNGSBAU</div>
            <h1 class="vs-page-title">3D-Gebäudeeditor</h1>
            <p class="vs-page-lead">
              Konstruiere begehbare Gebäude für Hallstein und die Wendelauen aus ${PART_REGISTRY.length} modularen 3D-Bauteilen — direkt im Browser ohne Start der Spiel-Engine.
            </p>
            ${this.renderModuleTabs('buildings')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner('3D-Gebäudeeditor')}

            <div class="vs-split">
              <div>
                <div class="v-eyebrow">SO FUNKTIONIERT DER EDITOR</div>
                <h2 class="v-title-monumental v-title-compact">Vom einzelnen Balken zur ganzen Festung</h2>
                <p class="v-lead-text">
                  Jedes Bauwerk entsteht auf einem feinen 3D-Raster mit intelligentem Magnet-Snapping. Wände, Fenster, Tore, Dachgiebel, Balkone, Kamine und Arbeitsplätze rasten passgenau ein — inklusive automatischer Kollisions- und Wege-Geometrie.
                </p>
                <ul class="v-arch-feature-list">
                  <li><strong>${PART_REGISTRY.length} 3D-Bauteile</strong> aus Fundamenten, Mauern, Fachwerk, Dächern, Fenstern, Säulen & Dekorationen</li>
                  <li><strong>Material- & Stil-Wechsel:</strong> 14 Fassaden-Stile und 6 Dachdeckungen lassen sich jederzeit live umschalten</li>
                  <li><strong>Kompakter EWB1-Code:</strong> Jeder Demo-Entwurf kann ohne Konto geteilt, kopiert und in der Community eingereicht werden</li>
                  <li><strong>Direkte Spielintegration:</strong> Freigegebene Baupläne erscheinen unmittelbar im Baumenü von Hallstein & den Wendelauen</li>
                </ul>
                <div class="vs-cta-row">
                  <a href="#/architect/studio" class="v-btn-launch" style="text-decoration:none;">
                    <span>🏗️</span><span>3D-Gebäudeeditor Demo starten</span>
                  </a>
                  <a href="#/contribute" class="vs-btn-ghost">Bauplan-Idee einreichen</a>
                </div>
              </div>
              <div class="vs-stack">
                <img src="assets/portal/showcase/gebaeude_studio_0.jpg" alt="3D-Gebäudeeditor Vorschau" class="vs-shot" />
              </div>
            </div>
          </div>
        </section>

        <section class="vs-section vs-band">
          <div class="v-container">
            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">DIREKT IN DER 3D-DEMO LADEN</div>
              <h2 class="v-title-monumental v-title-compact">Offizielle Vorlagen zum Ausprobieren</h2>
            </div>
            <div class="v-contrib-grid">
              ${presets.slice(0, 6).map((p) => `
                <div class="v-contrib-card">
                  <div class="v-contrib-card-top">
                    <div class="v-contrib-icon">🏛️</div>
                    <span class="v-contrib-need">${(p.parts?.length || 0)} Teile</span>
                  </div>
                  <h3>${esc(p.metadata?.name || p.name || p.id)}</h3>
                  <p>${esc(p.metadata?.description || 'Offizieller Bauplan aus der Hallsteiner Architektur-Bibliothek. Frei inspizierbar & umbaubar im Demo-Modus.')}</p>
                  <div class="v-contrib-actions">
                    <a href="#/architect/studio/${encodeURIComponent(p.id)}" class="vs-btn-ghost" style="padding:8px 14px; font-size:12.5px;">🏗️ In 3D-Demo laden →</a>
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
              ← Zur Modul-Erklärung
            </button>
            <div class="v-arch-title-pill">
              <strong>🏗️ 3D-GEBÄUDEEDITOR</strong>
              <span>Live WebGL Studio (${PART_REGISTRY.length} Bauteile · ${canSave ? 'Speichern aktiv' : 'Demo-Modus'})</span>
            </div>
          </div>

          <div class="v-arch-subbar-right">
            <div class="v-arch-preset-switcher">
              <label>Vorlage laden:</label>
              <select id="v-arch-preset-select" class="v-wsb-select">
                <option value="">— Bauwerk-Vorlage wählen —</option>
                <optgroup label="Offizielle Meister-Bauwerke (${presets.length})">
                  ${presets.map((p) => `<option value="${p.id}">🏛️ ${esc(p.metadata?.name || p.name)}</option>`).join('')}
                </optgroup>
                ${userBps.length > 0 ? `
                  <optgroup label="Eigene Entwürfe (${userBps.length})">
                    ${userBps.map((u) => `<option value="${u.id}">📐 ${esc(u.metadata?.name || u.name)}</option>`).join('')}
                  </optgroup>
                ` : ''}
              </select>
            </div>

            <div class="v-arch-perm-badge ${canSave ? 'authorized' : 'demo'}">
              <span class="v-apb-dot"></span>
              <span>${canSave
                ? `Autorisiert (${esc(user?.username || user?.displayName || 'Admin')}) · Speichern aktiv`
                : 'Demo-Modus (ohne Berechtigung) · Frei bauen & EWB1-Export aktiv'}</span>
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
    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:400px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/showcase/dungeon_editor_0.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><a href="#/architect">The Architect</a><span>›</span><span class="vs-crumb-curr">Dungeon-Editor</span></div>
            <div class="v-eyebrow">MODUL II · GEWÖLBE, FALLEN & BOSSKAMMERN</div>
            <h1 class="vs-page-title">Dungeon-Editor</h1>
            <p class="vs-page-lead">
              Entwirf spielbare Dungeons Kachel für Kachel: Räume, Korridore, Säulen, Monster-Spawns, Fallen, Schatztruhen und finale Bosskammern — inklusive sofortiger Live-Sandbox im Demo-Modus.
            </p>
            ${this.renderModuleTabs('dungeons')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner('Dungeon-Editor')}

            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">INTERAKTIVE BROWSER-DEMO · DIREKT ZEICHNEN</div>
              <h2 class="v-title-monumental v-title-compact">Dungeon-Grundriss Sandbox</h2>
              <p class="v-lead-text">Klicke oder ziehe über das 16×16-Kachelraster, um Kammern, Wände, Gegner und Bosse zu setzen. Rechts entsteht live der exportierbare Dungeon-Bauplan.</p>
            </div>

            <div class="v-dng-demo" id="v-dng-demo-root">
              <div class="v-dng-panel">
                <h4>1. Werkzeuge & Pinsel</h4>
                <div class="v-dng-tools" id="v-dng-tools">
                  ${DUNGEON_TOOLS.map((t, i) => `
                    <button type="button" class="v-dng-tool ${i === 0 ? 'active' : ''}" data-dng-tool="${t.id}">
                      <span>${t.icon}</span><span>${t.label}</span>
                    </button>
                  `).join('')}
                </div>

                <h4>2. Dungeon-Thema</h4>
                <select id="v-dng-theme" class="v-wsb-select" style="width:100%;">
                  ${DUNGEON_DEMO_THEMES.map((th) => `<option value="${th.id}">${esc(th.name)}</option>`).join('')}
                </select>
                <p id="v-dng-theme-desc" style="font-size:12px; color:var(--v-text-muted); margin:0; line-height:1.45;">
                  ${esc(DUNGEON_DEMO_THEMES[0].desc)}
                </p>

                <h4>3. Vorlagen & Schnellaktionen</h4>
                <div style="display:grid; gap:7px;">
                  <button type="button" class="vs-btn-ghost" id="v-dng-preset-crypt" style="justify-content:center; padding:8px 10px; font-size:12px;">🕯️ Beispiel: Gruft-Kammer</button>
                  <button type="button" class="vs-btn-ghost" id="v-dng-preset-arena" style="justify-content:center; padding:8px 10px; font-size:12px;">👑 Beispiel: Boss-Arena</button>
                  <button type="button" class="vs-btn-ghost" id="v-dng-clear" style="justify-content:center; padding:8px 10px; font-size:12px;">🧹 Raster leeren</button>
                </div>
              </div>

              <div class="v-dng-canvas-wrap">
                <canvas id="v-dng-canvas" class="v-dng-canvas" width="512" height="512"></canvas>
                <div style="font-size:12px; color:var(--v-text-muted); text-align:center;">
                  Linksklick/Ziehen: gewählte Kachel zeichnen · Rechtsklick: Kachel entfernen
                </div>
              </div>

              <div class="v-dng-panel">
                <h4>Live-Statistik (Demo)</h4>
                <div class="v-dng-stats" id="v-dng-stats">
                  <div class="v-dng-stat"><strong id="v-dng-c-floor">0</strong>Bodenkacheln</div>
                  <div class="v-dng-stat"><strong id="v-dng-c-enemy">0</strong>Gegner-Spawns</div>
                  <div class="v-dng-stat"><strong id="v-dng-c-loot">0</strong>Schätze / Fallen</div>
                  <div class="v-dng-stat"><strong id="v-dng-c-valid">—</strong>Prüfstatus</div>
                </div>

                <h4>Export (Demo JSON)</h4>
                <textarea id="v-dng-json" class="v-dng-code" readonly></textarea>
                <div style="display:grid; gap:8px;">
                  <button type="button" class="vs-btn-ghost" id="v-dng-copy" style="justify-content:center; padding:8px 10px; font-size:12.5px;">📋 JSON-Entwurf kopieren</button>
                  <button type="button" class="vs-btn-ghost" id="v-dng-download" style="justify-content:center; padding:8px 10px; font-size:12.5px;">💾 Als .json herunterladen</button>
                  <a href="play.html?dungeon=vergessene-gruft" target="_blank" rel="noopener" class="v-btn-launch" style="justify-content:center; text-decoration:none; padding:9px 12px; font-size:12.5px;">
                    <span>🕯️</span><span>Demo-Dungeon im Spiel testen</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="vs-section vs-band">
          <div class="v-container vs-split">
            <div>
              <div class="v-eyebrow">DER VOLLSTÄNDIGE INGAME-EDITOR</div>
              <h2 class="v-title-monumental v-title-compact">Vom 2D-Grundriss direkt in die 3D-Kammer</h2>
              <p class="v-lead-text">
                Der vollständige Dungeon-Editor in der Verwaltung verwandelt deine Grundrisse automatisch in 3D-Räume mit dynamischem Fackel- und Kristalllicht, NavMesh-Wegfindung, versiegelten Boss-Toren und skalierten Beutetabellen.
              </p>
              <ul class="v-arch-feature-list">
                <li><strong>Automatische Wand- & Bogen-Verbindung:</strong> Ecken, Säulen und Gewölbe passen sich automatisch an Nachbarkacheln an</li>
                <li><strong>Begegnungs-Steuerung:</strong> Lege Rudel, Elite-Wächter, Fallen-Auslöser und Boss-Phasen exakt fest</li>
                <li><strong>1-Klick-Testlauf:</strong> Ein Klick startet deinen Entwurf direkt mit deinem Helden in der Spiel-Engine</li>
              </ul>
            </div>
            <figure class="vs-frame">
              <img src="assets/portal/showcase/dungeon_editor_0.jpg" alt="Dungeon-Editor Vorschau" class="vs-shot" />
              <figcaption>Die mitgelieferte „Vergessene Gruft“ im 3D-Dungeon-Editor.</figcaption>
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
    const LEVELS = ['Ruhe', 'Spannung', 'Kampf', 'Höhepunkt'];

    return `
      <div class="v-arch-page">
        <section class="vs-page-hero" style="min-height:400px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/showcase/audio_studio_0.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><a href="#/architect">The Architect</a><span>›</span><span class="vs-crumb-curr">Audio-Studio</span></div>
            <div class="v-eyebrow">MODUL III · PROZEDURALE MUSIK & KLANGDESIGN</div>
            <h1 class="vs-page-title">Audio-Studio & Musik-Editor</h1>
            <p class="vs-page-lead">
              Emberwild streamt keine starren MP3-Schleifen: Alle Instrumente werden live im Browser synthetisiert und reagieren dynamisch auf Tageszeit, Gebiet und Kampfintensität.
            </p>
            ${this.renderModuleTabs('audio')}
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            ${this.renderPermissionBanner('Audio-Studio')}

            <div class="vs-player" id="v-arch-audio-player">
              <div class="vs-player-head">
                <div>
                  <div class="v-eyebrow">LIVE AUDIO-STUDIO DEMO · ECHTZEIT-SYNTHESE IM BROWSER</div>
                  <h2 id="v-aud-title">Wähle eine Komposition aus der Bibliothek</h2>
                  <p id="v-aud-about" class="vs-muted">Klicke auf eines der ${songs.length} offiziellen Stücke, um den Live-Synthesizer zu starten und die vier dynamischen Kampfschichten in Echtzeit zu testen.</p>
                  <div class="v-aud-meta-row" id="v-aud-meta"></div>
                </div>
                <div class="vs-player-ctrl">
                  <button type="button" class="vs-play" id="v-aud-play" disabled aria-label="Abspielen / Stopp">▶</button>
                </div>
              </div>

              <canvas class="vs-viz" id="v-aud-viz" width="1200" height="170"></canvas>
              <div class="vs-progress" id="v-aud-progress"><i></i><span></span></div>

              <div class="vs-levels" role="group" aria-label="Dynamische Kampf-Intensität">
                ${LEVELS.map((l, i) => `<button type="button" class="vs-level ${i === 0 ? 'active' : ''}" data-aud-level="${i}"><b>${i}</b>${l}</button>`).join('')}
              </div>
              <p class="vs-muted vs-center">Stufe 0–3 schaltet zusätzliche Instrumentenspuren & Rhythmus-Schichten live hinzu — identisch zur Kampf-Engine im Spiel.</p>

              <div class="v-aud-track-list" id="v-aud-tracks"></div>

              <div class="vs-songs" style="margin-top:20px;">
                ${songs.map((s) => `
                  <button type="button" class="vs-song" data-aud-song="${esc(s.id)}">
                    <strong>${esc(s.name)}</strong>
                    <small>${s.kind === 'fight' || s.kind === 'boss' ? '⚔️ Kampf · ' : ''}${s.mood ? esc(s.mood[0].toUpperCase() + s.mood.slice(1)) + ' · ' : ''}${esc(where(s.id).slice(0, 2).join(' · ') || 'Studio')}</small>
                  </button>
                `).join('') || '<p class="vs-muted">Keine Musikstücke geladen.</p>'}
              </div>
            </div>
          </div>
        </section>

        <section class="vs-section vs-band">
          <div class="v-container vs-split">
            <div>
              <div class="v-eyebrow">KOMPONIEREN OHNE EXTERNE SOFTWARE</div>
              <h2 class="v-title-monumental v-title-compact">Notenraster, Spuren & Gebiets-Zuweisung</h2>
              <p class="v-lead-text">
                Das vollständige Audio-Studio bietet ein komplettes Notenraster pro Spur und Abschnitt, eigene Synthesizer-Instrumente (Harfe, Streicher, Hörner, Schlagwerk, Kristallklänge) sowie eine direkte Verknüpfung an Tag-, Nacht- und Boss-Szenen.
              </p>
              <ul class="v-arch-feature-list">
                <li><strong>4 adaptive Ebenen:</strong> Jeder Track definiert genau, ab welcher Kampf-Stufe er einsetzt</li>
                <li><strong>Null Download-Ballast:</strong> Komplette Soundtracks belegen nur wenige Kilobyte als Partitur-Daten</li>
                <li><strong>Community-Kompositionen:</strong> Du kannst Musikideen, Stimmungen oder Partituren direkt über <em>Mithelfen</em> beitragen</li>
              </ul>
              <div class="vs-cta-row">
                <a href="#/contribute" class="v-btn-launch" style="text-decoration:none;"><span>🎵</span><span>Musik-Konzept beitragen</span></a>
                ${this.canUserSaveBlueprints() ? `<a href="admin.html#musik" target="_blank" rel="noopener" class="vs-btn-ghost">🎼 Vollständiges Admin-Studio öffnen</a>` : ''}
              </div>
            </div>
            <div class="vs-stack vs-stack-3">
              <img src="assets/portal/showcase/audio_studio_0.jpg" alt="Audio-Studio Song-Editor" class="vs-shot" />
              <img src="assets/portal/showcase/audio_studio_1.jpg" alt="Audio-Studio Spuren" class="vs-shot" />
              <img src="assets/portal/showcase/audio_studio_2.jpg" alt="Audio-Studio Orte" class="vs-shot" />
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
        this.showPortalToast(`Vorlage „${e.target.options[e.target.selectedIndex].text}“ geladen.`);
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
        elValid.textContent = hasSpawn && hasBoss ? '✓ Spielbar' : (!hasSpawn ? 'Eingang fehlt' : 'Boss fehlt');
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
        if (descEl) descEl.textContent = themeObj().desc;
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
      try { await navigator.clipboard.writeText(txt); this.showPortalToast('Dungeon-Entwurf in die Zwischenablage kopiert!'); }
      catch (e) { this.showPortalToast('Bitte Text im Feld markieren & kopieren.'); }
    });
    document.getElementById('v-dng-download')?.addEventListener('click', () => {
      const txt = document.getElementById('v-dng-json')?.value || '{}';
      const blob = new Blob([txt], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `emberwild-dungeon-${st.themeId}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      this.showPortalToast('Dungeon-Entwurf als .json gespeichert.');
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
        return `<div class="v-aud-track-chip ${active ? 'active' : ''}"><span>🎵 ${esc(tr.name || tr.inst || tr.id || 'Spur')}</span><small>ab Stufe ${minLv}</small></div>`;
      }).join('');
    };

    const pick = async (id) => {
      const def = (M.DEFS || []).find((d) => d.id === id);
      if (!def) return;
      document.querySelectorAll('[data-aud-song]').forEach((b) => b.classList.toggle('active', b.dataset.audSong === id));
      if (titleEl) titleEl.textContent = def.name;
      if (aboutEl) aboutEl.textContent = def.about || 'Prozedurale Komposition aus dem Emberwild Audio-Studio.';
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
        song.key ? `<span class="v-aud-pill">🎼 Tonart ${esc(song.key)}</span>` : '',
        `<span class="v-aud-pill">🎚️ ${(song.tracks || []).length} Instrumenten-Spuren</span>`,
        `<span class="v-aud-pill">🔒 Demo-Wiedergabe</span>`,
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
    if (txt) txt.textContent = 'Instrumente werden im Browser synthetisiert …';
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
