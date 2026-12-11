/**
 * src/ui/worldMap.js
 * 
 * Emberwild Continental World Map (Ardun Macro View).
 * Displays the 294 provinces of Ardun generated from Azgaar's Map Generator.
 * Key features:
 * - High-performance 2D Canvas with smooth Pan & Zoom.
 * - Renders landmass, coastlines, state/province borders, and trade routes via Path2D vectors.
 * - Highlights active provinces (Western Realm) vs. ashen shrouded frontier regions.
 * - Interactive hover tooltips and sliding province inspection card.
 * - Shows shrines, danger ratings, guild claims, and resource yields.
 * - Keyboard shortcut: [M] toggles the Continental World Map.
 */

import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { realmTabs } from './uldrunMap.js';
import { stateName } from '../data/worldNames.js';
import { loadWorld, currentZone } from '../data/worldIndex.js';
import { provinceNode, nodeStateLabel } from '../data/provinceNodes.js';

export class WorldMapUI {
  constructor() {
    this.manifest = null;
    this.loadingPromise = null;
    this.isOpenState = false;

    // Viewport transform
    this.cam = { x: 386, y: 240, zoom: 1.15 };
    this.targetCam = { x: 386, y: 240, zoom: 1.15 };
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.camStart = { x: 0, y: 0 };

    this.hoverProvince = null;
    this.selectedProvince = null;
    this.mouseCanvasPos = { x: 0, y: 0 };
    this.activeProvinces = [];
    this.bakedCanvas = null;
    this.plannedRouteTarget = null;
    this.isTransitioning = false;

    // Path2D cache
    this.paths = null;
    this.animFrame = null;
  }

  init() {
    loadCSS('world-map', './src/ui/styles/worldMap.css?v=46');
    this._buildDOM();
    this._bindEvents();
  }

  async _loadManifest() {
    if (this.manifest) return this.manifest;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        this.manifest = await loadWorld();
        this.activeProvinces = (this.manifest.provinces || []).filter(p => p.status === 'active');
        this._buildPathCache();
        this._bakeStaticMap();
        this._updateStatsUI();
        return this.manifest;
      } catch (err) {
        console.error('[WorldMap] Failed to load world manifest:', err);
        return null;
      } finally {
        this.loadingPromise = null;
      }
    })();

    return this.loadingPromise;
  }

  _buildPathCache() {
    if (!this.manifest?.vectors) return;
    this.paths = {
      landmass: this.manifest.vectors.landmass ? new Path2D(this.manifest.vectors.landmass) : null,
      stateBorders: this.manifest.vectors.stateBorders ? new Path2D(this.manifest.vectors.stateBorders) : null,
      provinceBorders: this.manifest.vectors.provinceBorders ? new Path2D(this.manifest.vectors.provinceBorders) : null,
      roads: this.manifest.vectors.roads ? new Path2D(this.manifest.vectors.roads) : null,
      trails: this.manifest.vectors.trails ? new Path2D(this.manifest.vectors.trails) : null,
      searoutes: this.manifest.vectors.searoutes ? new Path2D(this.manifest.vectors.searoutes) : null,
      rivers: this.manifest.vectors.rivers ? new Path2D(this.manifest.vectors.rivers) : null,
      states: (this.manifest.vectors.statesBody || []).map(s => ({
        stateId: s.stateId,
        stateName: stateName(s.stateId, s.stateName),
        active: s.active,
        fill: s.fill,
        path: new Path2D(s.d),
      })),
    };
  }

  _getParchmentPattern() {
    if (this._parchmentPattern) return this._parchmentPattern;
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 512;
    pCanvas.height = 512;
    const pctx = pCanvas.getContext('2d');

    // Base parchment tone (Warm antique vellum)
    pctx.fillStyle = '#241a12';
    pctx.fillRect(0, 0, 512, 512);

    // Fine paper grain / noise
    const imgData = pctx.getImageData(0, 0, 512, 512);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 32;
      data[i] = Math.max(0, Math.min(255, data[i] + n + 10));     // R (warm earth)
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n + 6)); // G
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));     // B
    }
    pctx.putImageData(imgData, 0, 0);

    // Subtle watercolor fiber wash & parchment mottling
    for (let i = 0; i < 48; i++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 512;
      const rad = 25 + Math.random() * 70;
      const grad = pctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
      const isWarm = Math.random() > 0.45;
      grad.addColorStop(0, isWarm ? 'rgba(75, 55, 35, 0.14)' : 'rgba(18, 12, 8, 0.18)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pctx.fillStyle = grad;
      pctx.beginPath();
      pctx.arc(rx, ry, rad, 0, Math.PI * 2);
      pctx.fill();
    }

    this._parchmentCanvas = pCanvas;
    return this._parchmentCanvas;
  }

  _bakeStaticMap() {
    if (!this.paths?.landmass) return;

    // Bake at 2x resolution (3840 x 1834) for razor-sharp fidelity at any zoom
    const scale = 2;
    const w = 1920 * scale;
    const h = 917 * scale;

    const bCanvas = document.createElement('canvas');
    bCanvas.width = w;
    bCanvas.height = h;
    const bctx = bCanvas.getContext('2d');

    bctx.scale(scale, scale);

    // 0. Ocean Background (Deep Antique Maritime Sea)
    bctx.fillStyle = '#0a0d12';
    bctx.fillRect(0, 0, 1920, 917);

    // 1. Concentric Coastal Bands / Waves around Landmass
    if (this.paths.landmass) {
      bctx.save();
      // Outermost wave ripple
      bctx.strokeStyle = 'rgba(28, 48, 64, 0.25)';
      bctx.lineWidth = 26;
      bctx.stroke(this.paths.landmass);

      // Mid coastal halo
      bctx.strokeStyle = 'rgba(40, 68, 90, 0.38)';
      bctx.lineWidth = 14;
      bctx.stroke(this.paths.landmass);

      // Inner coastal foam
      bctx.strokeStyle = 'rgba(56, 92, 120, 0.52)';
      bctx.lineWidth = 6;
      bctx.stroke(this.paths.landmass);

      // Shoreline ink contour
      bctx.strokeStyle = '#4e6e84';
      bctx.lineWidth = 2;
      bctx.stroke(this.paths.landmass);
      bctx.restore();
    }

    // 2. Draw Landmass Base & Parchment Texture
    if (this.paths.landmass) {
      bctx.save();
      // Base earthen parchment
      bctx.fillStyle = '#1c1611';
      bctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      bctx.shadowBlur = 20;
      bctx.fill(this.paths.landmass);
      bctx.shadowBlur = 0;

      // Clip procedural parchment grain strictly inside landmass
      bctx.clip(this.paths.landmass);
      const pCanvas = this._getParchmentPattern();
      if (pCanvas) {
        bctx.globalAlpha = 0.5;
        bctx.fillStyle = bctx.createPattern(pCanvas, 'repeat');
        bctx.fillRect(0, 0, 1920, 917);
      }
      bctx.restore();
    }

    // 3. Draw Active State Body Territories (Colored Realm Fills from Azgaar)
    if (this.paths.states && this.paths.states.length > 0) {
      bctx.save();
      if (this.paths.landmass) bctx.clip(this.paths.landmass);

      for (const st of this.paths.states) {
        if (st.active) {
          bctx.globalAlpha = 0.28;
          bctx.fillStyle = st.fill;
          bctx.fill(st.path);

          bctx.globalAlpha = 0.15;
          bctx.strokeStyle = st.fill;
          bctx.lineWidth = 5;
          bctx.stroke(st.path);
        }
      }
      bctx.restore();
    }

    // 4. Draw Rivers (Freshwater Veins)
    if (this.paths.rivers) {
      bctx.strokeStyle = '#325272';
      bctx.lineWidth = 1.6;
      bctx.stroke(this.paths.rivers);
    }

    // 5. Draw Sea Routes, Mountain Trails & Major Roads
    if (this.paths.searoutes) {
      bctx.strokeStyle = 'rgba(100, 175, 215, 0.4)';
      bctx.lineWidth = 1.2;
      bctx.setLineDash([3, 5]);
      bctx.stroke(this.paths.searoutes);
      bctx.setLineDash([]);
    }

    if (this.paths.trails) {
      bctx.strokeStyle = 'rgba(185, 145, 105, 0.42)';
      bctx.lineWidth = 0.9;
      bctx.setLineDash([2, 3]);
      bctx.stroke(this.paths.trails);
      bctx.setLineDash([]);
    }

    if (this.paths.roads) {
      bctx.strokeStyle = 'rgba(240, 205, 150, 0.7)';
      bctx.lineWidth = 1.4;
      bctx.setLineDash([5, 3]);
      bctx.stroke(this.paths.roads);
      bctx.setLineDash([]);
    }

    // 6. Draw Province Borders (Subtle Dashed)
    if (this.paths.provinceBorders) {
      bctx.strokeStyle = 'rgba(165, 130, 85, 0.28)';
      bctx.lineWidth = 0.85;
      bctx.setLineDash([2, 4]);
      bctx.stroke(this.paths.provinceBorders);
      bctx.setLineDash([]);
    }

    // 7. Dense Aschesturm Fog-of-War Blanket (Completely hides underlying shrouded realms & roads)
    if (this.paths.states) {
      bctx.save();
      if (this.paths.landmass) bctx.clip(this.paths.landmass);

      for (const st of this.paths.states) {
        if (!st.active) {
          bctx.globalAlpha = 0.94;
          bctx.fillStyle = '#0a0806';
          bctx.fill(st.path);

          bctx.globalAlpha = 0.55;
          bctx.fillStyle = '#16100d';
          bctx.fill(st.path);
        }
      }

      // Smooth atmospheric mist gradient along the eastern frontier
      const mistGrad = bctx.createLinearGradient(620, 0, 1920, 917);
      mistGrad.addColorStop(0, 'rgba(10, 8, 6, 0.0)');
      mistGrad.addColorStop(0.2, 'rgba(14, 11, 9, 0.5)');
      mistGrad.addColorStop(1, 'rgba(6, 5, 4, 0.95)');
      bctx.globalAlpha = 0.9;
      bctx.fillStyle = mistGrad;
      bctx.fillRect(0, 0, 1920, 917);
      bctx.restore();
    }

    // 8. Draw State Borders (Solid Amber & Soft Glow)
    if (this.paths.stateBorders) {
      bctx.strokeStyle = '#f3c87a';
      bctx.lineWidth = 2.0;
      bctx.shadowColor = 'rgba(255, 185, 75, 0.5)';
      bctx.shadowBlur = 10;
      bctx.stroke(this.paths.stateBorders);
      bctx.shadowBlur = 0;
    }

    // 9. Antique Map Double Border Frame
    bctx.strokeStyle = '#7c582c';
    bctx.lineWidth = 2;
    bctx.strokeRect(1, 1, 1918, 915);
    bctx.strokeStyle = 'rgba(255, 216, 122, 0.35)';
    bctx.lineWidth = 1;
    bctx.strokeRect(5, 5, 1910, 907);

    this.bakedCanvas = bCanvas;
  }

  _buildDOM() {
    // Header
    this.titleEl = el('div', { class: 'wm-title' }, 'Ardun');
    this.subTitleEl = el('div', { class: 'wm-subtitle' }, G.t?.('worldmap.subtitle') || 'Die Welklande & Reiche der Ersten Flamme');
    this.statsPillEl = el('div', { class: 'wm-stats-pill' });
    this.closeBtnEl = el('button', { class: 'wm-close-btn', text: '×', onclick: () => this.close() });

    const header = el('div', { class: 'wm-header' },
      el('div', { class: 'wm-title-box' }, this.titleEl, this.subTitleEl),
      el('div', { class: 'wm-realm-tabs' }, ...realmTabs('ardun', 'wm-realm-tab')),
      this.statsPillEl,
      this.closeBtnEl
    );

    // Canvas & Viewport
    this.canvas = el('canvas', { id: 'wm-canvas' });
    this.ctx = this.canvas.getContext('2d');

    // Controls (Custom tooltips displayed top-left of buttons)
    const zoomInBtn = el('button', { class: 'wm-ctrl-btn', text: '+', 'data-tooltip': 'Hineinzoomen', onclick: () => this.zoom(1.25) });
    const zoomOutBtn = el('button', { class: 'wm-ctrl-btn', text: '−', 'data-tooltip': 'Herauszoomen', onclick: () => this.zoom(0.8) });
    const resetBtn = el('button', { class: 'wm-ctrl-btn', text: '⌖', 'data-tooltip': 'Starter-Reich zentrieren', onclick: () => this.resetView() });
    const controls = el('div', { class: 'wm-controls' }, zoomInBtn, zoomOutBtn, resetBtn);

    // Tooltip
    this.tooltipEl = el('div', { id: 'wm-tooltip' });

    // Side Province Card
    this.cardEl = el('div', { id: 'wm-province-card' });

    this.viewportEl = el('div', { class: 'wm-viewport' },
      this.canvas,
      controls,
      this.tooltipEl,
      this.cardEl
    );

    this.overlayEl = el('div', { id: 'world-map-overlay', class: 'hidden' }, header, this.viewportEl);
    document.body.appendChild(this.overlayEl);

    // Fullscreen Cinematic Travel Veil (Macro-to-Micro Transition)
    this.travelVeilTitleEl = el('div', { class: 'wm-veil-title' }, 'Aufbruch...');
    this.travelVeilDescEl = el('div', { class: 'wm-veil-desc' }, 'Die Reise beginnt...');
    this.travelVeilRuneEl = el('div', { class: 'wm-veil-rune' }, '✦');

    this.travelVeilEl = el('div', { id: 'wm-travel-veil' },
      el('div', { class: 'wm-veil-particles' }),
      this.travelVeilRuneEl,
      this.travelVeilTitleEl,
      this.travelVeilDescEl
    );
    document.body.appendChild(this.travelVeilEl);
  }

  _updateStatsUI() {
    if (!this.manifest?.meta?.counts) return;
    const c = this.manifest.meta.counts;
    this.statsPillEl.innerHTML = `
      <span>Provinzen: <b>${c.activeProvinces}</b> / ${c.totalProvinces}</span>
      <span>Reiche: <b>${c.activeStates}</b> / ${c.totalStates}</span>
      <span>Seed: <b>${this.manifest.meta.worldSeed}</b></span>
    `;
  }

  _bindEvents() {
    // Keyboard Toggle [M]
    window.addEventListener('keydown', (e) => {
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      if (e.key === 'm' || e.key === 'M') {
        if (G.buildMode?.active) return; // Baumodus belegt Taste M für Gebäude Versetzen
        if (!G.ui?.anyModalOpen?.() || this.isOpen()) {
          this.toggle();
        }
      } else if ((e.key === 'Escape' || e.key === 'Esc') && this.isOpen()) {
        this.close();
      }
    });

    // Window Resize
    window.addEventListener('resize', () => {
      if (this.isOpen()) this._resizeCanvas();
    });

    // Pan & Drag
    this.viewportEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('#wm-province-card') || e.target.closest('.wm-controls')) return;
      this.isDragging = true;
      this.viewportEl.classList.add('grabbing');
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.camStart = { x: this.cam.x, y: this.cam.y };
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDragging) {
        const dx = (e.clientX - this.dragStart.x) / this.cam.zoom;
        const dy = (e.clientY - this.dragStart.y) / this.cam.zoom;
        this.cam.x = this.camStart.x - dx;
        this.cam.y = this.camStart.y - dy;
        this._clampCamera();
      } else if (this.isOpen()) {
        this._handleHover(e);
      }
    });

    window.addEventListener('mouseup', () => {
      if (this.isDragging) {
        this.isDragging = false;
        this.viewportEl.classList.remove('grabbing');
      }
    });

    // Zoom via Mousewheel
    this.viewportEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 0.87;
      this.zoom(factor, e.clientX, e.clientY);
    }, { passive: false });

    // Click to Select Province
    this.viewportEl.addEventListener('click', (e) => {
      if (e.target.closest('#wm-province-card') || e.target.closest('.wm-controls')) return;
      if (this.hoverProvince && this.hoverProvince.status === 'active') {
        this.selectProvince(this.hoverProvince);
      }
    });
  }

  _clampCamera() {
    if (!this.viewportEl) return;
    const rect = this.viewportEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const MAP_W = 1920;
    const MAP_H = 917;

    // Minimum zoom ensures the map completely covers the viewport, no void visible
    const minZoom = Math.max(rect.width / MAP_W, rect.height / MAP_H);
    this.cam.zoom = Math.max(minZoom, Math.min(3.5, this.cam.zoom));

    // Visible half-extent in world units
    const halfW = (rect.width / 2) / this.cam.zoom;
    const halfH = (rect.height / 2) / this.cam.zoom;

    // Clamp cam.x strictly within map width so map edges never pull inside screen
    if (halfW * 2 >= MAP_W) {
      this.cam.x = MAP_W / 2;
    } else {
      this.cam.x = Math.max(halfW, Math.min(MAP_W - halfW, this.cam.x));
    }

    // Clamp cam.y strictly within map height
    if (halfH * 2 >= MAP_H) {
      this.cam.y = MAP_H / 2;
    } else {
      this.cam.y = Math.max(halfH, Math.min(MAP_H - halfH, this.cam.y));
    }

    this.targetCam.x = this.cam.x;
    this.targetCam.y = this.cam.y;
    this.targetCam.zoom = this.cam.zoom;
  }

  _resizeCanvas() {
    const rect = this.viewportEl.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this._clampCamera();
  }

  isOpen() {
    return this.isOpenState;
  }

  async open() {
    this.isOpenState = true;
    this.overlayEl.classList.remove('hidden');
    this._resizeCanvas();
    this._clampCamera();

    await this._loadManifest();

    this._clampCamera();
    this._startRenderLoop();
    G.audio?.play?.('ui_open');
  }

  close() {
    this.isOpenState = false;
    this.overlayEl.classList.add('hidden');
    this.cardEl.classList.remove('open');
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    G.audio?.play?.('ui_close');
  }

  toggle() {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  zoom(factor, clientX = null, clientY = null) {
    const rect = this.viewportEl?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;

    const MAP_W = 1920;
    const MAP_H = 917;
    const minZoom = Math.max(rect.width / MAP_W, rect.height / MAP_H);
    const maxZoom = 3.5;

    const prevZoom = this.cam.zoom;
    const newZoom = Math.max(minZoom, Math.min(maxZoom, prevZoom * factor));
    if (Math.abs(newZoom - prevZoom) < 0.0001) return;

    if (clientX !== null && clientY !== null) {
      const mouseWorldX = (clientX - rect.left - rect.width / 2) / prevZoom + this.cam.x;
      const mouseWorldY = (clientY - rect.top - rect.height / 2) / prevZoom + this.cam.y;

      this.cam.zoom = newZoom;
      this.cam.x = mouseWorldX - (clientX - rect.left - rect.width / 2) / newZoom;
      this.cam.y = mouseWorldY - (clientY - rect.top - rect.height / 2) / newZoom;
    } else {
      this.cam.zoom = newZoom;
    }

    this._clampCamera();
  }

  resetView() {
    const rect = this.viewportEl?.getBoundingClientRect();
    const minZoom = rect ? Math.max(rect.width / 1920, rect.height / 917) : 1.0;
    this.cam.zoom = Math.max(minZoom * 1.35, 1.25);
    this.cam.x = 420;
    this.cam.y = 300;
    this._clampCamera();
  }

  _handleHover(e) {
    if (!this.activeProvinces || this.activeProvinces.length === 0) return;
    const rect = this.viewportEl.getBoundingClientRect();
    const cx = (e.clientX - rect.left - rect.width / 2) / this.cam.zoom + this.cam.x;
    const cy = (e.clientY - rect.top - rect.height / 2) / this.cam.zoom + this.cam.y;
    this.mouseCanvasPos = { x: cx, y: cy };

    // Find nearest ACTIVE province within radius (shrouded zones are ignored)
    let nearest = null;
    let minDist = 38 / this.cam.zoom; // hit radius in world units

    for (const p of this.activeProvinces) {
      const dx = p.pole[0] - cx;
      const dy = p.pole[1] - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        minDist = dist;
        nearest = p;
      }
    }

    this.hoverProvince = nearest;

    if (nearest) {
      this.tooltipEl.style.left = `${e.clientX - rect.left}px`;
      this.tooltipEl.style.top = `${e.clientY - rect.top}px`;
      this.tooltipEl.innerHTML = `
        <div class="wmt-name">${nearest.fullName}</div>
        <div class="wmt-state">${nearest.stateName} · ${nearest.biomeName}</div>
        <div class="wmt-shrine ${provinceNode(nearest).state === 'ringing' ? 'cleansed' : 'corrupted'}">
          <span>✦</span> ${nearest.node.name} · ${nodeStateLabel(nearest.node.state)}
        </div>
        ${(G.sagas?.onMap?.().find((x) => x.pid === nearest.id)?.list || []).map((q) => `<div class="wmt-saga">❧ ${q.title}<br><span>${q.obj}</span></div>`).join('')}
        <div class="wmt-danger">Gefahr: ${'★'.repeat(nearest.dangerLevel)}${'☆'.repeat(5 - nearest.dangerLevel)} (Erforscht)</div>
      `;
      this.tooltipEl.classList.add('visible');
    } else {
      this.tooltipEl.classList.remove('visible');
    }
  }

  selectProvince(p) {
    this.selectedProvince = p;
    const isCurrent = p.id === currentZone().id;
    const isActive = p.status === 'active';

    let btnText = 'Durch Glutsturm blockiert';
    let btnDisabled = true;

    if (isActive) {
      btnDisabled = false;
      btnText = isCurrent ? `In ${p.name} fortsetzen` : 'Reise planen & Zone betreten';
    }

    this.cardEl.innerHTML = `
      <div class="wmc-header">
        <button class="wmc-close" onclick="document.getElementById('wm-province-card').classList.remove('open')">×</button>
        <h3 class="wmc-name">${p.fullName}</h3>
        <div class="wmc-meta">
          <span>${p.stateName}</span>
          <span class="${isActive ? (isCurrent ? 'wmc-badge-active' : 'wmc-badge-active') : 'wmc-badge-shrouded'}">
            ${isCurrent ? '✦ Aktuelle Zone' : (isActive ? 'Spielbare Zone' : 'Verhüllter Glutsturm')}
          </span>
        </div>
      </div>

      ${(G.sagas?.onMap?.().find((x) => x.pid === p.id)?.list || []).map((q) => `<div class="wmt-saga">❧ ${q.title}<br><span>${q.obj}</span></div>`).join('')}
      <div class="wmc-section-title">Knoten der Provinz</div>
      <div class="wmc-shrine-box">
        <div class="wmc-shrine-name">${provinceNode(p).name}</div>
        <div class="wmc-shrine-bonus">${p.node.bonus}</div>
        <div style="font-size: 11px; color: ${p.node.state === 'ringing' ? '#bfe4ff' : p.node.state === 'broken' ? '#c890e0' : '#a8a090'}; margin-top: 4px;">
          ${nodeStateLabel(p.node.state)}
        </div>
      </div>

      <div class="wmc-section-title">Ressourcen & Ertrag</div>
      <div class="wmc-resources-grid">
        <div class="wmc-res-item"><span>Holzfäller</span> <b>${p.resources?.timberCamps || 1}</b></div>
        <div class="wmc-res-item"><span>Steinbrüche</span> <b>${p.resources?.stoneQuarries || 1}</b></div>
        <div class="wmc-res-item"><span>Eisenminen</span> <b>${p.resources?.ironMines || 0}</b></div>
        <div class="wmc-res-item"><span>Ackerland</span> <b>${p.resources?.fertileSoilPlots || 2}</b></div>
      </div>

      <div class="wmc-section-title">Gilden-Tribut / Upkeep</div>
      <div class="wmc-upkeep-box">
        Täglicher Erhalt: ${p.upkeep?.gold || 15} Gold, ${p.upkeep?.wood || 25} Holz, ${p.upkeep?.stone || 20} Stein.
      </div>

      <button id="wmc-action-button" class="wmc-action-btn" ${btnDisabled ? 'disabled' : ''}>
        ${btnText}
      </button>
    `;

    const actionBtn = this.cardEl.querySelector('#wmc-action-button');
    if (actionBtn && !btnDisabled) {
      actionBtn.addEventListener('click', () => {
        if (isCurrent) {
          this.close();
        } else {
          G.ui?.travelModal?.open(p);
        }
      });
    }

    this.cardEl.classList.add('open');
    G.audio?.play?.('ui_click');
  }

  /** Karte auf eine Provinz richten (Ziele der Erzählungen). */
  focusProvince(p) {
    this.cam.zoom = Math.max(this.cam.zoom, 1.8);
    this.cam.x = p.pole[0]; this.cam.y = p.pole[1];
    this._clampCamera?.();
  }

  setPlannedRoute(targetProvince) {
    this.plannedRouteTarget = targetProvince;
  }

  startTravelTransition(targetProvince, mode, onComplete) {
    if (!targetProvince) return;
    this.isTransitioning = true;

    // 1. Instantly slide away side card so the entire view is unobstructed
    this.cardEl?.classList.remove('open');

    // 2. Setup Travel Veil text & rune
    const modeDesc = mode === 'portal'
      ? 'Die Flammen-Essenz faltet Raum und Glut…'
      : (mode === 'mount' 
        ? `Im schnellen Galopp durch die Ausläufer von ${targetProvince.stateName}…` 
        : `Der Tross durchquert den Glutdunst nach ${targetProvince.name}…`);

    const modeRune = mode === 'portal' ? '✦' : (mode === 'mount' ? '🐎' : '🥾');
    if (this.travelVeilTitleEl) this.travelVeilTitleEl.textContent = `Expedition nach ${targetProvince.name}`;
    if (this.travelVeilDescEl) this.travelVeilDescEl.textContent = modeDesc;
    if (this.travelVeilRuneEl) this.travelVeilRuneEl.textContent = modeRune;

    // 3. Zoom calculation: ensure it ALWAYS zooms IN strongly toward target province
    const targetX = targetProvince.pole[0];
    const targetY = targetProvince.pole[1];
    const targetZoom = Math.min(3.8, Math.max(this.cam.zoom * 1.65, 3.0));

    const startX = this.cam.x;
    const startY = this.cam.y;
    const startZoom = this.cam.zoom;
    const startTime = performance.now();
    const duration = 1200; // ms

    let veilActivated = false;

    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth cubic in-out
      const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      this.cam.x = startX + (targetX - startX) * ease;
      this.cam.y = startY + (targetY - startY) * ease;
      this.cam.zoom = startZoom + (targetZoom - startZoom) * ease;

      // Halfway through camera zoom, fade in the dark ash veil!
      if (progress >= 0.45 && !veilActivated) {
        veilActivated = true;
        this.travelVeilEl?.classList.add('active');
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        // Veil is now fully opaque
        setTimeout(() => {
          this.isTransitioning = false;
          this.plannedRouteTarget = null;
          // Close world map quietly while covered by veil
          this.close();

          // Execute zone change / arrival callback under the veil
          onComplete?.();

          // Smoothly disperse the ash veil after 400ms to reveal the 2.5D world!
          setTimeout(() => {
            this.travelVeilEl?.classList.remove('active');
          }, 400);
        }, 150);
      }
    };
    requestAnimationFrame(animate);
  }

  _startRenderLoop() {
    const render = () => {
      if (!this.isOpen()) return;
      this._render();
      this.animFrame = requestAnimationFrame(render);
    };
    render();
  }

  _render() {
    const ctx = this.ctx;
    const rect = this.viewportEl.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Apply Camera Transform
    ctx.translate(rect.width / 2, rect.height / 2);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    // 1. Hardware Accelerated Static Map Blit (< 0.1ms GPU Texture Quad)
    if (this.bakedCanvas) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.bakedCanvas, 0, 0, 1920, 917);
    }

    // 1.5 Animated Expedition Route Line (when travel is being planned)
    if (this.plannedRouteTarget) {
      const curLoc = currentZone().pole || [386, 150];
      const targetPole = this.plannedRouteTarget.pole;
      const now = performance.now() * 0.003;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(curLoc[0], curLoc[1]);
      ctx.lineTo(targetPole[0], targetPole[1]);
      ctx.strokeStyle = '#ffd87a';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -now * 18;
      ctx.shadowColor = '#ff9922';
      ctx.shadowBlur = 12;
      ctx.stroke();

      // Destination target ring pulse
      ctx.beginPath();
      ctx.arc(targetPole[0], targetPole[1], 14 + Math.sin(now * 3) * 4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 216, 122, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Draw Active Provinces (Lightweight Points & Shrines)
    if (this.activeProvinces && this.activeProvinces.length > 0) {
      const now = performance.now() * 0.001;

      for (const p of this.activeProvinces) {
        const [px, py] = p.pole;
        const isHover = this.hoverProvince === p;
        const isSelected = this.selectedProvince === p;

        // Active Province Marker (Gentle glow & amber border)
        ctx.beginPath();
        ctx.arc(px, py, isHover ? 9 : 6, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#ffd87a' : (isHover ? '#ff9944' : p.color || '#94c6a4');
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // klingender Knoten: kühler Puls um den Punkt
        if ((p.node || provinceNode(p)).state === 'ringing') {
          ctx.beginPath();
          ctx.arc(px, py, 10 + Math.sin(now * 3 + p.id) * 3, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(191, 228, 255, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Province Label (when zoomed in)
        if (this.cam.zoom > 1.1) {
          ctx.font = '10px Cinzel, serif';
          ctx.fillStyle = isHover ? '#ffffff' : '#e0d0b8';
          ctx.textAlign = 'center';
          ctx.fillText(p.name, px, py + 16);
        }
      }
    }

    // 2.5 Ziele laufender Erzählungen: Raute über der Provinz, die verfolgte mit gestricheltem Weg vom Standort
    const pins = G.sagas?.onMap?.() || [];
    if (pins.length && this.manifest) {
      const at = currentZone().pole || [386, 150];
      const now = performance.now() * 0.001, k = 1 / Math.max(0.8, Math.min(2.2, this.cam.zoom));
      for (const pin of pins) {
        const p = this._byId?.get(pin.pid) || (this._byId = new Map(this.manifest.provinces.map((q) => [q.id, q]))).get(pin.pid);
        if (!p) continue;
        const [x, y] = p.pole;
        ctx.save();
        if (pin.focus && (x !== at[0] || y !== at[1])) {
          ctx.beginPath(); ctx.moveTo(at[0], at[1]); ctx.lineTo(x, y);
          ctx.setLineDash([3 * k, 5 * k]); ctx.lineDashOffset = -now * 8 * k;
          ctx.strokeStyle = 'rgba(255, 200, 110, 0.75)'; ctx.lineWidth = 1.6 * k; ctx.stroke(); ctx.setLineDash([]);
        }
        const yy = y - (16 + Math.sin(now * 2.4) * 2) * k, r = (pin.focus ? 8 : 6) * k;
        ctx.beginPath(); ctx.moveTo(x, yy - r * 1.4); ctx.lineTo(x + r, yy); ctx.lineTo(x, yy + r * 1.4); ctx.lineTo(x - r, yy); ctx.closePath();
        ctx.fillStyle = pin.focus ? '#ffb648' : '#c98a3a'; ctx.shadowColor = '#ff8a22'; ctx.shadowBlur = 10; ctx.fill();
        ctx.shadowBlur = 0; ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 1.2 * k; ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Draw Player Position Pin (Current Province Hub)
    const curLoc = currentZone().pole || [386, 150];
    const hubName = currentZone().hub || currentZone().burg?.name || currentZone().name;
    const [hx, hy] = curLoc;

    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4422';
    ctx.shadowColor = '#ff6622';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = 'bold 11px Cinzel, serif';
    ctx.fillStyle = '#ffd87a';
    ctx.textAlign = 'center';
    ctx.fillText(hubName, hx, hy - 12);

    ctx.restore();
  }
}

