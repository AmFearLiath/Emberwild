/**
 * VAELITH – THE FRACTURED VEIL
 * Standalone 3D Building Designer Subpage ("The Architect")
 *
 * Mounts the live WebGL 3D Building Studio (BuildingWorkshopManager + WorkshopUI)
 * directly inside the Vaelith web portal WITHOUT booting the main game loop!
 *
 * Features:
 * - Zero Game Engine Dependency: Uses BuildingWorkshopManager's standalone Three.js scene, camera & WebGLRenderer.
 * - Full Interactive Demo Mode for all visitors/guests (place walls, roofs, floors, snap, rotate, test styles).
 * - Role-Based Save & Publish Permissions: Verified via authManager and /api/blueprints.
 */

import { G } from '../core/G.js';
import { EventBus } from '../core/events.js';
import { authManager } from '../auth/authManager.js';
import { AssetLibrary } from '../core/assets.js';
import { buildingWorkshop } from '../workshop/buildingWorkshop.js';
import { workshopUI } from '../workshop/workshopUI.js';
import { buildingLibrary } from '../workshop/buildingLibrary.js';
import { PART_REGISTRY, preloadArchitecturalTextures } from '../worldsys/buildingBlueprints.js';

export class VaelithArchitectController {
  constructor(portalApp) {
    this.portal = portalApp;
    this.isInitialized = false;
    this.isStudioMounted = false;
    this._origSaveToLibrary = null;
  }

  ensurePortalRuntimeEnvironment() {
    if (!G.events) {
      G.events = new EventBus();
    }
    if (!G.auth) {
      G.auth = authManager;
    }
    if (!G.assets) {
      G.assets = new AssetLibrary();
    }
    if (!G.buildingWorkshop) {
      G.buildingWorkshop = buildingWorkshop;
    }
    if (!G.ui) {
      G.ui = {
        toast: (msg, durationSec = 3) => this.showPortalToast(msg, durationSec),
      };
    } else if (!G.ui.toast) {
      G.ui.toast = (msg, durationSec = 3) => this.showPortalToast(msg, durationSec);
    }

    // Wrap saveToLibrary once so we enforce Portal User Permissions cleanly
    if (!this._origSaveToLibrary) {
      this._origSaveToLibrary = buildingWorkshop.saveToLibrary.bind(buildingWorkshop);
      buildingWorkshop.saveToLibrary = () => {
        if (!this.canUserSaveBlueprints()) {
          this.showPermissionRequiredModal();
          return {
            success: false,
            errors: ['Speichern erfordert ein Konto mit Architekten-Berechtigung (The Architect). Im Gast-/Demo-Modus kannst du deinen Entwurf jederzeit über „Teilen“ als EWB1-Code exportieren!'],
          };
        }
        const res = this._origSaveToLibrary();
        if (res.success && buildingWorkshop.currentBlueprint) {
          this.syncBlueprintToServer(buildingWorkshop.currentBlueprint);
        }
        return res;
      };
    }

    // When the user clicks the studio's X (Close) button while on the Architect subpage,
    // navigate back to the portal homepage cleanly.
    if (!this._closeListenerBound) {
      this._closeListenerBound = true;
      G.events.on('workshop:closed', () => {
        if (this.portal && this.portal.activeView === 'architect') {
          this.portal.navigateTo('awakening');
        }
      });
    }
  }

  canUserSaveBlueprints() {
    const user = this.portal?.currentUser || authManager.getCurrentUser();
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'editor') return true;
    if (user.permissions?.canSaveBlueprints || user.permissions?.all) return true;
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
      modal.className = 'v-modal-backdrop active';
      document.body.appendChild(modal);
    } else {
      modal.classList.add('active');
    }

    const user = this.portal?.currentUser || authManager.getCurrentUser();

    modal.innerHTML = `
      <div class="v-wiki-modal-dialog" style="max-width: 560px;">
        <button class="v-wiki-modal-close" id="v-arch-perm-close">✕ Schließen</button>
        <div class="v-wdm-header">
          <div class="v-wdm-icon">🏛️</div>
          <div class="v-wdm-title-wrap">
            <span class="v-wdm-rarity" style="color:#2ed3c6">THE ARCHITECT · BERECHTIGUNGSHINWEIS</span>
            <h2>Speichern in der Cloud-Bibliothek</h2>
          </div>
        </div>
        <p class="v-wdm-lore">
          Das 3D-Bauplan-Studio steht allen Besuchern im <strong>vollständigen Interaktiv- & Testmodus</strong> offen.
          Das dauerhafte Speichern in der offiziellen Server- & Siedlungsbibliothek erfordert ein autorisiertes Konto mit <strong>Architekten-Freigabe</strong>.
        </p>
        <div class="v-wdm-panel" style="margin-bottom: 18px;">
          <h4>🔑 Dein aktueller Status: ${user ? `${user.username || user.displayName} (Rolle: ${user.role})` : 'Gast (Nicht angemeldet)'}</h4>
          <p style="font-size: 0.92rem; color: var(--v-text-muted); line-height: 1.5; margin-top: 8px;">
            • <strong>Als Gast:</strong> Du kannst dein Bauwerk jederzeit über den Button <strong>„Teilen“</strong> oben rechts als kompakten <code>EWB1</code>-Code exportieren und sichern.<br>
            • <strong>Als Architekt / Admin:</strong> Melde dich im Bereich <em>The Sanctuary</em> an, um direkt in die Datenbank zu speichern.
          </p>
        </div>
        <div style="display:flex; gap:12px; justify-content:flex-end;">
          <button class="v-btn v-btn-secondary" id="v-arch-perm-ok">Weiter im Studio bauen</button>
          <button class="v-btn v-btn-primary" id="v-arch-perm-login">Zu The Sanctuary (Login)</button>
        </div>
      </div>
    `;

    modal.onclick = (e) => {
      if (e.target === modal || e.target.closest('#v-arch-perm-close') || e.target.closest('#v-arch-perm-ok')) {
        modal.classList.remove('active');
      } else if (e.target.closest('#v-arch-perm-login')) {
        modal.classList.remove('active');
        this.unmountStudio();
        this.portal.navigateTo('sanctuary');
      }
    };
  }

  renderArchitectSubpage() {
    const user = this.portal?.currentUser || authManager.getCurrentUser();
    const canSave = this.canUserSaveBlueprints();
    const presets = buildingLibrary.getOfficialBlueprints();
    const userBps = buildingLibrary.getUserBlueprints();

    return `
      <div class="v-architect-subpage">
        <!-- ARCHITECT SUBPAGE HEADER BAR -->
        <div class="v-arch-subbar">
          <div class="v-arch-subbar-left">
            <button class="v-wiki-back-btn" onclick="window.vaelithPortal.navigateTo('awakening')">
              ← Zurück zur Hauptseite
            </button>
            <div class="v-arch-title-pill">
              <strong>🏛️ THE ARCHITECT</strong>
              <span>Standalone WebGL 3D-Gebäude-Studio (${PART_REGISTRY.length} Bauteile · Ohne Spiel-Engine-Start)</span>
            </div>
          </div>

          <div class="v-arch-subbar-right">
            <div class="v-arch-preset-switcher">
              <label>Vorlage direkt im 3D-Studio laden:</label>
              <select id="v-arch-preset-select" class="v-wsb-select">
                <option value="">— Bauwerk-Vorlage wählen —</option>
                <optgroup label="Offizielle Meister-Bauwerke (${presets.length})">
                  ${presets.map(p => `<option value="${p.id}">🏛️ ${p.metadata?.name || p.name}</option>`).join('')}
                </optgroup>
                ${userBps.length > 0 ? `
                  <optgroup label="Eigene Entwürfe (${userBps.length})">
                    ${userBps.map(u => `<option value="${u.id}">📐 ${u.metadata?.name || u.name}</option>`).join('')}
                  </optgroup>
                ` : ''}
              </select>
            </div>

            <div class="v-arch-perm-badge ${canSave ? 'authorized' : 'demo'}">
              <span class="v-apb-dot"></span>
              <span>${canSave
                ? `Autorisierter Architekt (${user?.username || user?.displayName || 'Admin'}) · Speichern aktiv`
                : 'Interaktiver Gast-/Testmodus · Frei bauen & Code-Export aktiv'}</span>
            </div>
          </div>
        </div>

        <!-- EMBEDDED 3D WORKSHOP HOST CONTAINER -->
        <div id="v-architect-studio-host" class="v-architect-studio-host"></div>
      </div>
    `;
  }

  async mountStudioInPage(initialBlueprintId = null) {
    this.ensurePortalRuntimeEnvironment();
    const host = document.getElementById('v-architect-studio-host');
    if (!host) return;

    // Trigger texture and 3D asset preloading
    preloadArchitecturalTextures();

    if (!this.isInitialized) {
      buildingWorkshop.init();
      workshopUI.init();
      this.isInitialized = true;
    } else {
      buildingWorkshop.preloadAllWorkshopParts();
    }

    // Move workshopUI.root inside our dedicated subpage host container so it renders embedded inside the portal!
    if (workshopUI.root && workshopUI.root.parentElement !== host) {
      workshopUI.root.classList.add('v-embedded-workshop');
      host.appendChild(workshopUI.root);
    }

    workshopUI.root.classList.remove('hidden');
    const targetBpId = initialBlueprintId || 'official_village_cottage';
    await buildingWorkshop.openWorkshop(targetBpId);
    workshopUI.render();

    // Trigger immediate & delayed layout refresh so WebGL renderer and textures settle
    setTimeout(() => {
      buildingWorkshop.onResize();
      buildingWorkshop.rebuildAllComponents();
    }, 80);

    setTimeout(() => {
      buildingWorkshop.onResize();
      buildingWorkshop.rebuildAllComponents();
    }, 350);

    // Bind preset switcher
    const presetSelect = document.getElementById('v-arch-preset-select');
    if (presetSelect) {
      presetSelect.value = targetBpId;
      presetSelect.onchange = (e) => {
        const bpId = e.target.value;
        if (bpId) {
          buildingWorkshop.openWorkshop(bpId);
        }
      };
    }

    this.isStudioMounted = true;
  }

  unmountStudio() {
    if (buildingWorkshop.active) {
      buildingWorkshop.active = false;
      buildingWorkshop._stopRenderLoop?.();
      buildingWorkshop.endDragPreview?.();
      buildingWorkshop.endPlacementMode?.();
    }
    if (workshopUI.root) {
      workshopUI.root.classList.add('hidden');
    }
    this.isStudioMounted = false;
  }
}

