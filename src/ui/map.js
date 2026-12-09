// Map system + full map overlay (Brief #99). Owns the per-area AreaMap (fog of war revealed around the hero, persisted
// per area in character.explored[areaKey]), the marker list, and the Tab overlay: the whole area drawn transparently
// over the game (camera-aligned, the game keeps running), with waypoint / entrance / quest labels, visible elites and
// the hero arrow.
//
//   G.ui.map.setMarkers([{id, x, z, kind: 'quest'|'objective'|'npc'|'poi'|'danger', label, color}])
//   G.ui.map.addMarker(m) / removeMarker(id) / clearMarkers()
//   G.ui.map.open() / close() / toggle()  (also panel id 'map', key: settings action 'map' = Tab)
//   G.ui.map.current (AreaMap), exploredFraction(), revealAll() (debug)
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { AreaMap, makeProjection, drawMarker, drawQuestMarker, drawRimPointer, drawPlayerArrow, MARKER_COLORS } from './hud/areaMap.js';
import { FONT_DISPLAY, FONT_BODY } from './hud/layout.js';

const FALLBACK_KEY = (id, level) => {
  if (id === 'province') {
    const provId = G.playerZone?.id || G.character?.playerZone?.id || 1;
    return `province:${provId}`;
  }
  return level > 1 ? `${id}:${level}` : id;
};

export class MapSystem {
  constructor() {
    this.current = null;
    this.markers = [];
    this.elites = [];
    this.allies = [];
    this.isOpen = false;
    this._drawT = 0;
    this.memory = new Map(); // areaKey → encoded fog (areas visited this session)
  }

  init() {
    loadCSS('hud-map', './src/ui/styles/map.css');
    this.canvas = el('canvas');
    this.title = el('div', { class: 'mp-title' });
    this.sub = el('div', { class: 'mp-sub' });
    this.legend = el('div', { class: 'mp-legend' });
    this.el = el('div', { id: 'hud-map' }, this.canvas, this.title, this.sub, this.legend);
    this.ctx = this.canvas.getContext('2d');
    this._buildLegend();
    G.ui.register('map', { el: this.el, modal: false, escClose: true, onOpen: () => this._onOpen(), onClose: () => this._onClose() });
    window.addEventListener('resize', () => this._resize());
    this._resize();
    G.events.on('area:enter', () => this.enterArea());
    G.events.on('area:exit', () => this.exitArea());
    G.events.on('state:changed', ({ to }) => { if (to === 'menu' || to === 'create') { this.current = null; this.memory.clear(); if (this.isOpen) G.ui.close('map'); } });
    G.events.on('locale:changed', () => {
      this._buildLegend();
      this._updateSub();
      if (this.current) {
        this.title.textContent = G.t?.(`areas.${G.world?.id}`) || this.current.name;
      }
    });
    G.save.addWriter((c) => this._write(c));
  }

  // ------------------------------------------------------------------------------------------ areas + persistence
  areaKey() { const w = G.world; const lv = w?.current?.level || 1; return FALLBACK_KEY(w?.id, lv); }
  persistable(key) { return !!key && !String(key).startsWith('rift'); }

  enterArea() {
    if (!G.world?.current || G.state === 'menu' || !G.character) { this.current = null; return; }
    // the title backdrop also enters the area (state 'menu'): build lazily once the hero plays
    const key = this.areaKey();
    if (this.current && this.current.key === key && this.current.nav === G.nav) return;
    const t0 = performance.now();
    const map = new AreaMap(key, G.world.area, G.world.current.built);
    if (!map.ok) { this.current = null; return; }
    const saved = this.memory.get(key) || G.character?.explored?.[key];
    if (saved) map.decode(saved);
    this.current = map;
    this.buildMs = performance.now() - t0;
    const provName = G.playerZone?.fullName || G.playerZone?.name;
    this.title.textContent = (G.world?.id === 'province' && provName) ? provName : (G.t?.(`areas.${G.world?.id}`) || map.name);
  }

  exitArea() {
    const m = this.current;
    if (m && this.persistable(m.key)) {
      const enc = m.encode();
      this.memory.set(m.key, enc);
      if (G.character) (G.character.explored ||= {})[m.key] = enc;
    }
    this.current = null;
  }

  _write(c) {
    const m = this.current;
    if (!m || !this.persistable(m.key) || c !== G.character) return;
    const enc = m.encode();
    (c.explored ||= {})[m.key] = enc;
    this.memory.set(m.key, enc);
  }

  // ------------------------------------------------------------------------------------------ markers API
  setMarkers(list) { this.markers = Array.isArray(list) ? list.filter((m) => m && Number.isFinite(m.x) && Number.isFinite(m.z)) : []; return this.markers.length; }
  addMarker(m) { if (!m) return; this.removeMarker(m.id); this.markers.push(m); }
  removeMarker(id) { if (id == null) return; this.markers = this.markers.filter((m) => m.id !== id); }
  clearMarkers() { this.markers = []; }
  exploredFraction() { return this.current ? this.current.exploredFraction() : 0; }
  revealAll() { this.current?.revealAll(); }

  open() { return G.ui.open('map'); }
  close() { return G.ui.close('map'); }
  toggle() { return G.ui.toggle('map'); }

  _onOpen() { this.isOpen = true; this._drawT = 0; this._resize(); this._updateSub(); document.getElementById('ui')?.classList.add('map-open'); }
  _onClose() { this.isOpen = false; document.getElementById('ui')?.classList.remove('map-open'); }

  // ------------------------------------------------------------------------------------------ per frame
  /** Reveal fog + gather live markers. Called by the HUD every frame while playing. */
  update(realDt) {
    const m = this.current;
    const p = G.player;
    if (!m || !p) return;
    if (G.state === 'playing' || G.state === 'paused') m.reveal(p.pos.x, p.pos.z);
    m.composite(realDt);
    // live elites / allies (throttled with the drawing)
    this._gatherT = (this._gatherT || 0) - realDt;
    if (this._gatherT <= 0) {
      this._gatherT = 1 / 15;
      this.elites.length = 0; this.allies.length = 0;
      const list = G.monsters?.list;
      const extra = G.ui?.nameplates?.extra;
      const scan = (arr) => {
        if (!arr) return;
        for (const a of arr) {
          if (!a || !a.pos || a.alive === false || !(a.hp > 0)) continue;
          if (a.faction === 'hero') { if (a !== p) this.allies.push(a); continue; }
          const rank = a.kind === 'boss' ? 'boss' : a.rank || a.elite?.rank;
          if (rank === 'champion' || rank === 'rare' || rank === 'miniboss' || rank === 'boss') {
            const dx = a.pos.x - p.pos.x, dz = a.pos.z - p.pos.z;
            if (dx * dx + dz * dz < 70 * 70 && m.isRevealed(a.pos.x, a.pos.z)) this.elites.push(a);
          }
        }
      };
      scan(list); scan(G.combat?.dummies?.list); scan(extra);
    }
    if (this.isOpen) {
      if (G.state === 'menu' || G.state === 'loading') { G.ui.close('map'); return; }
      this._drawT -= realDt;
      if (this._drawT <= 0) { this._drawT = 1 / 30; const t0 = performance.now(); this._draw(); this.drawMs = (this.drawMs || 0) + (performance.now() - t0 - (this.drawMs || 0)) * 0.2; }
    }
  }

  /** World-space bounds of the revealed part of area m (padded, ≥ 44 m across); full bounds when nothing is known. */
  _revealedBounds(m) {
    const now = performance.now();
    const c = this._rb;
    if (c && c.m === m && now - c.t < 500) return c.b;
    const N = 64, sx = m.sizeX / N, sz = m.sizeZ / N;
    const nav = G.nav && typeof G.nav.regionAt === 'function' && typeof G.nav.mainRegion === 'function' ? G.nav : null;
    const main = nav ? nav.mainRegion() : 0;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = m.ox + (i + 0.5) * sx, z = m.oz + (j + 0.5) * sz;
      if (!m.isRevealed(x, z)) continue;
      if (nav && nav.regionAt(x, z) !== main) continue;  // the charted, reachable ground (not the dark beyond the walls)
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    let b;
    if (x1 < x0) b = { x0: m.ox, x1: m.ox + m.sizeX, z0: m.oz, z1: m.oz + m.sizeZ };
    else {
      const pad = Math.max(sx, sz) + 6;
      x0 -= pad; x1 += pad; z0 -= pad; z1 += pad;
      const minExt = 44;
      if (x1 - x0 < minExt) { const cx = (x0 + x1) / 2; x0 = cx - minExt / 2; x1 = cx + minExt / 2; }
      if (z1 - z0 < minExt) { const cz = (z0 + z1) / 2; z0 = cz - minExt / 2; z1 = cz + minExt / 2; }
      b = { x0: Math.max(m.ox, x0), x1: Math.min(m.ox + m.sizeX, x1), z0: Math.max(m.oz, z0), z1: Math.min(m.oz + m.sizeZ, z1) };
    }
    this._rb = { m, t: now, b };
    return b;
  }

  _updateSub() {
    const m = this.current;
    if (!m) { this.sub.textContent = ''; return; }
    const lv = G.world?.current?.level || 1;
    const expWord = G.t?.('map.explored') || 'explored';
    const lvlWord = G.t?.('map.level') || 'Level';
    this.sub.textContent = `${lv > 1 ? `${lvlWord} ${lv} · ` : ''}${Math.round(m.exploredFraction() * 100)}% ${expWord}`;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
    this._drawT = 0;
  }

  _buildLegend() {
    this.legend.innerHTML = '';
    const item = (kind, label) => {
      const c = el('canvas', { width: 36, height: 36 });
      const g = c.getContext('2d'); g.scale(2, 2);
      if (kind === 'player') drawPlayerArrow(g, 9, 9, 0, -1, 0.8); else drawMarker(g, kind, 9, 9, 0.95);
      return el('span', {}, c, label);
    };
    const tYou = G.t?.('map.you') || 'You';
    const tWp = G.t?.('map.waypoint') || 'Station';
    const tPass = G.t?.('map.passage') || 'Passage';
    const tQuest = G.t?.('map.quest') || 'Quest';
    const tElite = G.t?.('map.elite') || 'Elite';
    const tClose = G.t?.('map.close') || 'Close <kbd>Tab</kbd>';
    this.legend.append(item('player', tYou), item('waypoint', tWp), item('entrance', tPass), item('quest', tQuest), item('rare', tElite),
      el('span', { class: 'dim', html: tClose }));
  }

  _halo(m, comp) {
    if (!this.haloC || this.haloC.width !== comp.width + 16 || this.haloC.height !== comp.height + 16) {
      this.haloC = document.createElement('canvas');
      this.haloC.width = comp.width + 16; this.haloC.height = comp.height + 16;
      this._haloV = -1;
    }
    if (this._haloV !== m.version || this._haloMap !== m) {
      this._haloV = m.version; this._haloMap = m;
      const g = this.haloC.getContext('2d');
      g.clearRect(0, 0, this.haloC.width, this.haloC.height);
      g.shadowColor = 'rgba(255,170,90,0.55)'; g.shadowBlur = 7; g.shadowOffsetX = 0; g.shadowOffsetY = 0;
      g.drawImage(comp, 8, 8);
      // keep only the halo (the map itself is drawn on top every frame)
      g.shadowColor = 'transparent'; g.globalCompositeOperation = 'destination-out'; g.drawImage(comp, 8, 8); g.globalCompositeOperation = 'source-over';
    }
    return this.haloC;
  }

  _draw() {
    const m = this.current;
    const ctx = this.ctx, dpr = this.dpr;
    const W = window.innerWidth, H = window.innerHeight;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!m) return;
    if (((this._subT = (this._subT || 0) + 1) % 30) === 0) this._updateSub();
    // fit the CHARTED part of the (rotated) area into the screen (small explored areas like the town fill the view
    // instead of sitting tiny inside the full area bounds); the revealed bounds are re-sampled twice a second
    const rb = this._revealedBounds(m);
    const cxW = (rb.x0 + rb.x1) / 2, czW = (rb.z0 + rb.z1) / 2;
    const hx = (rb.x1 - rb.x0) / 2, hz = (rb.z1 - rb.z0) / 2;
    const f = G.cam.forward2D(), r = G.cam.right2D();
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const wx = dx * hx, wz = dz * hz;
      const sx = r.x * wx + r.z * wz, sy = -(f.x * wx + f.z * wz);
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    }
    const availW = W * 0.86, availH = H * 0.68;
    const zoom = Math.min(availW / (maxX - minX), availH / (maxY - minY));
    const view = { cx: W / 2, cy: H * 0.515, px: cxW, pz: czW, zoom };
    const proj = makeProjection(view);
    const comp = m.composite(0);
    // the charted frame: the area's bounds as a faint survey diamond with a coarse grid, so the explored patches sit
    // in context (only the outline is drawn — what lies inside stays hidden until explored)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const corner = (dx, dz) => [proj.x(m.ox + dx * m.sizeX, m.oz + dz * m.sizeZ), proj.y(m.ox + dx * m.sizeX, m.oz + dz * m.sizeZ)];
    const cs = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
    ctx.save();
    ctx.beginPath(); cs.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = 'rgba(20,18,16,0.35)'; ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(200,170,130,0.07)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = Math.ceil(m.ox / 20) * 20; gx < m.ox + m.sizeX; gx += 20) { ctx.moveTo(proj.x(gx, m.oz), proj.y(gx, m.oz)); ctx.lineTo(proj.x(gx, m.oz + m.sizeZ), proj.y(gx, m.oz + m.sizeZ)); }
    for (let gz = Math.ceil(m.oz / 20) * 20; gz < m.oz + m.sizeZ; gz += 20) { ctx.moveTo(proj.x(m.ox, gz), proj.y(m.ox, gz)); ctx.lineTo(proj.x(m.ox + m.sizeX, gz), proj.y(m.ox + m.sizeX, gz)); }
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.beginPath(); cs.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = 'rgba(190,160,120,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    // corner studs
    for (const [x, y] of cs) { ctx.fillStyle = 'rgba(255,150,60,0.6)'; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.imageSmoothingEnabled = true;
    proj.setImageTransform(ctx, m, dpr);
    // a warm halo around everything charted so far (cached per composite version), then the map itself
    ctx.drawImage(this._halo(m, comp), -8, -8);
    ctx.drawImage(comp, 0, 0);
    ctx.restore();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // labels are decluttered: a label that would overlap an earlier one moves down below it; the hero arrow is kept
    // clear, and a label that repeats a nearby one ('The Grey Fields' / 'To The Grey Fields') is drawn only once
    const placed = [];
    const S0 = Math.max(1, Math.min(1.6, H / 760));
    if (G.player) {
      const ax = proj.x(G.player.pos.x, G.player.pos.z), ay = proj.y(G.player.pos.x, G.player.pos.z);
      placed.push({ x: ax, y: ay - 13 * S0, w: 26 * S0, t: '' }, { x: ax, y: ay, w: 26 * S0, t: '' });
    }
    const norm = (t) => String(t).toLowerCase().replace(/^(to|into|enter)\s+/, '').replace(/\s*\(sealed\)$/, '').trim();
    const lab = (text, x, y, color, size = 13) => {
      const nt = norm(text);
      if (placed.some((r) => r.t && (r.t === nt || r.t.includes(nt) || nt.includes(r.t)) && Math.abs(r.x - x) < 70 && Math.abs(r.y - y) < 40)) return;
      ctx.font = `600 ${size}px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const w = ctx.measureText(text).width + 6, h = size + 3;
      const free = (yy) => !placed.some((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - yy) < h);
      const above = y - h - 24 * S0;                       // first fallback: above the marker instead of below
      if (!free(y) && free(above)) y = above;
      for (let k = 0; k < 6; k++) {
        const hit = placed.find((r) => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - y) < h);
        if (!hit) break;
        y = hit.y + h;
      }
      placed.push({ x, y, w, t: nt });
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
    };
    const S = Math.max(1, Math.min(1.6, H / 760));
    for (const e of m.entrances) {
      const x = proj.x(e.x, e.z), y = proj.y(e.x, e.z);
      if (!m.isRevealed(e.x, e.z)) continue;
      drawMarker(ctx, e.locked ? 'locked' : 'entrance', x, y, 1.3 * S);
      lab(e.label + (e.locked ? ' (sealed)' : ''), x, y + 11 * S, e.locked ? '#a8988a' : '#f0d49a');
    }
    for (const w of m.waypoints) {
      const x = proj.x(w.x, w.z), y = proj.y(w.x, w.z);
      if (!m.isRevealed(w.x, w.z)) continue;
      drawMarker(ctx, 'waypoint', x, y, 1.4 * S);
      lab(w.name || 'Station', x, y + 11 * S, '#a8d0ff');
    }
    const isQuest = (mk) => mk.kind === 'quest' || mk.kind === 'objective' || !!mk.questId;
    for (const pass of [false, true]) {
      for (const mk of this.markers) {
        if (isQuest(mk) !== pass) continue;
        const x = proj.x(mk.x, mk.z), y = proj.y(mk.x, mk.z);
        if (pass) drawQuestMarker(ctx, mk, x, y, 1.5 * S);
        else drawMarker(ctx, mk.kind || 'quest', x, y, 1.4 * S, mk.color);
        if (mk.label) lab(mk.label, x, y + 12 * S, mk.color || MARKER_COLORS[mk.kind] || MARKER_COLORS.quest);
      }
    }
    for (const a of this.allies) drawMarker(ctx, 'ally', proj.x(a.pos.x, a.pos.z), proj.y(a.pos.x, a.pos.z), S);
    for (const a of this.elites) {
      const rank = a.kind === 'boss' ? 'boss' : a.rank || a.elite?.rank;
      drawMarker(ctx, rank, proj.x(a.pos.x, a.pos.z), proj.y(a.pos.x, a.pos.z), 1.3 * S);
    }
    const p = G.player;
    if (p) {
      const d = proj.dir(p.rot);
      drawPlayerArrow(ctx, proj.x(p.pos.x, p.pos.z), proj.y(p.pos.x, p.pos.z), d.x, d.y, 1.35 * S);
    }
    ctx.font = `600 11px ${FONT_DISPLAY}`;
  }
}
