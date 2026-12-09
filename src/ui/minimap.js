// Minimap (Brief #99): top-right, round, in a wrought-iron ring. Shows the revealed part of the area around the hero
// (camera-aligned, so screen-up on the map = up on screen), waypoints, entrances, quest markers (clamped to the rim
// as pointers when off the map), visible elites, allies and the hero arrow, with the area name on a plate below.
// Click it to open the full map (Tab).
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { makeProjection, drawMarker, drawQuestMarker, drawRimPointer, drawPlayerArrow, MARKER_COLORS } from './hud/areaMap.js';
import { FONT_DISPLAY } from './hud/layout.js';
import { CLOCK_SUN_SVG, CLOCK_MOON_SVG } from './crownIcons.js';

const SIZE = 236;           // canvas (design px)
const C = SIZE / 2;         // centre
const R = 96;               // map radius
const ZOOM = 2.3;           // px per metre

function lin(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; }

export class Minimap {
  constructor(sys) {
    this.sys = sys;
    this.scale = 1;
    this._t = 0;
    this._name = '';
    this._lastClockTime = '';
    this._lastClockDay = -1;
    this._lastClockPhase = '';
  }

  mount(root) {
    loadCSS('hud-map', './src/ui/styles/map.css?v=112');
    this.canvas = el('canvas');
    this.frame = el('canvas');
    this.nameEl = el('div', { class: 'mm-name' });
    this.hit = el('div', { class: 'mm-hit interactive', title: 'Gebietskarte [Tab] · Rechtsklick: Weltkarte [M]' });
    this.hit.addEventListener('click', () => this.sys.toggle());
    this.hit.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      G.ui.worldMap?.toggle?.();
    });

    // Ingame Clock HUD Capsule
    this.clockIcon = el('div', { class: 'mm-clock-icon day', html: CLOCK_SUN_SVG });
    this.clockTime = el('span', { class: 'mm-clock-time', text: '06:00' });
    this.clockDiv = el('span', { class: 'mm-clock-divider', text: '·' });
    this.clockDay = el('span', { class: 'mm-clock-day', text: 'Tag 1' });
    this.clockPhase = el('span', { class: 'mm-clock-phase', text: 'Morgen-Schicht' });
    this.clockEl = el('div', {
      class: 'mm-clock interactive',
      id: 'hud-clock',
      title: 'Siedlung & Befehle öffnen [K]',
      onclick: (e) => {
        e.stopPropagation();
        G.ui?.toggle?.('settlement');
      },
    }, this.clockIcon, this.clockTime, this.clockDiv, this.clockDay, this.clockPhase);

    this.el = el('div', { id: 'hud-minimap' }, this.canvas, this.frame, this.hit, this.nameEl, this.clockEl);
    root.appendChild(this.el);
    this.ctx = this.canvas.getContext('2d');
    this.resize(1);
    G.events?.on?.('locale:changed', () => {
      this.hit.title = 'Gebietskarte [Tab] · Rechtsklick: Weltkarte [M]';
      this._name = ''; // force re-render area title
    });
  }

  resize(s) {
    this.scale = s;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.k = s * dpr;
    for (const c of [this.canvas, this.frame]) { c.width = c.height = Math.round(SIZE * this.k); }
    this._drawFrame();
    this._t = 0;
  }

  update(realDt) {
    const m = this.sys.current;
    const provName = G.playerZone?.fullName || G.playerZone?.name;
    const name = m ? ((G.world?.id === 'province' && provName) ? provName : (G.t?.(`areas.${G.world?.id}`) || m.name)) : '';
    if (name !== this._name) { this._name = name; this.nameEl.textContent = name; this.nameEl.style.display = name ? '' : 'none'; }

    // Ingame Clock Update
    const t = G.clock?.getTime?.() || G.npcs?.clock?.getTime?.();
    if (t && this.clockEl) {
      if (this._lastClockTime !== t.timeStr || this._lastClockDay !== t.day || this._lastClockPhase !== t.phase?.id) {
        this._lastClockTime = t.timeStr;
        this._lastClockDay = t.day;
        this._lastClockPhase = t.phase?.id;
        this.clockTime.textContent = t.timeStr;
        this.clockDay.textContent = `Tag ${t.day}`;
        this.clockPhase.textContent = t.phase?.label || '';
        this.clockIcon.className = `mm-clock-icon ${t.isNight ? 'night' : 'day'}`;
        this.clockIcon.innerHTML = t.isNight ? CLOCK_MOON_SVG : CLOCK_SUN_SVG;
        const tooltip = `Zeit: ${t.timeStr} Uhr · Tag ${t.day} (${t.phase?.label || ''})\n${t.phase?.sub || ''}\nKlick: Siedlungsverwaltung [K]`;
        this.clockEl.title = tooltip;
      }
    }

    this._t -= realDt;
    if (this._t > 0) return;
    this._t = 1 / 30;
    this._draw();
  }

  _drawFrame() {
    const g = this.frame.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.frame.width, this.frame.height);
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    // inner glass rim shading
    g.save();
    g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.clip();
    const v = g.createRadialGradient(C, C, R * 0.6, C, C, R);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.85, 'rgba(0,0,0,0.3)'); v.addColorStop(1, 'rgba(0,0,0,0.75)');
    g.fillStyle = v; g.fillRect(0, 0, SIZE, SIZE);
    g.strokeStyle = 'rgba(255,240,220,0.10)'; g.lineWidth = 2; g.beginPath(); g.arc(C, C, R - 3, Math.PI * 1.05, Math.PI * 1.5); g.stroke();
    g.restore();
    // iron ring
    g.save();
    g.beginPath(); g.arc(C, C, R + 15, 0, Math.PI * 2); g.arc(C, C, R, 0, Math.PI * 2, true); g.closePath();
    g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
    g.fillStyle = lin(g, C - R, C - R, C + R, C + R, [[0, '#6c6258'], [0.3, '#3a3530'], [0.65, '#1c1a17'], [1, '#2e2a26']]);
    g.fill();
    g.restore();
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(0,0,0,0.95)';
    g.beginPath(); g.arc(C, C, R + 15, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(C, C, R, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(230,205,170,0.3)'; g.lineWidth = 1;
    g.beginPath(); g.arc(C, C, R + 13.5, Math.PI * 0.95, Math.PI * 1.65); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(C, C, R + 7.5, 0, Math.PI * 2); g.stroke();
    // ember filigree in the groove
    g.save(); g.strokeStyle = 'rgba(255,150,60,0.75)'; g.lineWidth = 1; g.shadowColor = '#ff7a1a'; g.shadowBlur = 5;
    for (let i = 0; i < 4; i++) { const a0 = i * Math.PI / 2 + 0.28, a1 = a0 + Math.PI / 2 - 0.56; g.beginPath(); g.arc(C, C, R + 7.5, a0, a1); g.stroke(); }
    g.restore();
    // four studs (where the filigree breaks) + rivets
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const x = C + Math.cos(a) * (R + 7.5), y = C + Math.sin(a) * (R + 7.5);
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 4);
      g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(-6, -6, 12, 12);
      g.fillStyle = lin(g, -5, -5, 5, 5, [[0, '#d6c8b0'], [1, '#3a342e']]); g.fillRect(-4.6, -4.6, 9.2, 9.2);
      g.restore();
    }
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2 * 0.5 + Math.PI / 8;
      if (i % 2) continue;
      const x = C + Math.cos(a) * (R + 7.5), y = C + Math.sin(a) * (R + 7.5);
      g.fillStyle = 'rgba(0,0,0,0.7)'; g.beginPath(); g.arc(x + 0.5, y + 0.8, 2.6, 0, 7); g.fill();
      g.fillStyle = lin(g, x - 2, y - 2, x + 2, y + 2, [[0, '#c9bfb0'], [1, '#221e1a']]); g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill();
    }
    // crest at the top
    g.save(); g.translate(C, C - R - 15);
    g.beginPath(); g.moveTo(-18, 5); g.lineTo(-11, -3); g.lineTo(-6, 2); g.lineTo(0, -10); g.lineTo(6, 2); g.lineTo(11, -3); g.lineTo(18, 5); g.closePath();
    g.fillStyle = lin(g, 0, -10, 0, 5, [[0, '#a89a86'], [1, '#1a1714']]); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.95)'; g.lineWidth = 1.3; g.stroke();
    g.restore();
  }

  _draw() {
    const ctx = this.ctx, k = this.k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.save();
    ctx.beginPath(); ctx.arc(C, C, R, 0, Math.PI * 2); ctx.clip();
    const bg = ctx.createRadialGradient(C, C, 10, C, C, R);
    bg.addColorStop(0, 'rgba(22,20,20,0.86)'); bg.addColorStop(1, 'rgba(6,6,7,0.92)');
    ctx.fillStyle = bg; ctx.fillRect(C - R, C - R, R * 2, R * 2);
    const m = this.sys.current, p = G.player;
    if (m && p) {
      const view = { cx: C, cy: C, px: p.pos.x, pz: p.pos.z, zoom: ZOOM };
      const proj = makeProjection(view);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      proj.setImageTransform(ctx, m, k);
      ctx.drawImage(m.composite(0), 0, 0);
      ctx.restore();
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const inside = (x, y, pad = 4) => (x - C) * (x - C) + (y - C) * (y - C) < (R - pad) * (R - pad);
      for (const e of m.entrances) {
        if (!m.isRevealed(e.x, e.z)) continue;
        const x = proj.x(e.x, e.z), y = proj.y(e.x, e.z);
        if (inside(x, y)) drawMarker(ctx, e.locked ? 'locked' : 'entrance', x, y, 0.9);
      }
      for (const w of m.waypoints) {
        if (!m.isRevealed(w.x, w.z)) continue;
        const x = proj.x(w.x, w.z), y = proj.y(w.x, w.z);
        if (inside(x, y)) drawMarker(ctx, 'waypoint', x, y, 1);
      }
      for (const a of this.sys.allies) { const x = proj.x(a.pos.x, a.pos.z), y = proj.y(a.pos.x, a.pos.z); if (inside(x, y)) drawMarker(ctx, 'ally', x, y, 0.8); }
      for (const a of this.sys.elites) {
        const x = proj.x(a.pos.x, a.pos.z), y = proj.y(a.pos.x, a.pos.z);
        if (inside(x, y)) drawMarker(ctx, a.kind === 'boss' ? 'boss' : a.rank || a.elite?.rank, x, y, 0.95);
      }
      // erst gewöhnliche Marker, dann Questmarker obenauf (größer, pulsierend; außerhalb: Pfeil am Rand)
      const isQuest = (mk) => mk.kind === 'quest' || mk.kind === 'objective' || !!mk.questId;
      for (const mk of this.sys.markers) {
        if (isQuest(mk)) continue;
        const x = proj.x(mk.x, mk.z), y = proj.y(mk.x, mk.z);
        if (inside(x, y, 6)) drawMarker(ctx, mk.kind || 'poi', x, y, 0.9, mk.color);
      }
      for (const mk of this.sys.markers) {
        if (!isQuest(mk)) continue;
        let x = proj.x(mk.x, mk.z), y = proj.y(mk.x, mk.z);
        if (inside(x, y, 9)) { drawQuestMarker(ctx, mk, x, y, 1.15); continue; }
        const a = Math.atan2(y - C, x - C);
        drawRimPointer(ctx, C + Math.cos(a) * (R - 10), C + Math.sin(a) * (R - 10), a, mk.color || MARKER_COLORS.quest, 1.35);
      }
      const d = proj.dir(p.rot);
      drawPlayerArrow(ctx, C, C, d.x, d.y, 1);
    } else {
      ctx.fillStyle = 'rgba(200,180,150,0.35)'; ctx.font = `600 11px ${FONT_DISPLAY}`; ctx.textAlign = 'center';
      ctx.fillText('—', C, C);
    }
    ctx.restore();
  }
}
