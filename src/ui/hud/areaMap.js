// Shared map data for the minimap and the full map (Brief #99): a top-down image of the current area drawn once from
// G.nav (walkable ground, splat colours for roads/grass/dirt, bone-white wall outlines, dark wall fill), a fog-of-war
// grid (2 m cells) revealed around the player, the revealed composite (base masked by the soft fog), persistence of the
// fog per area in the save character (`character.explored[areaKey]`, run-length + base64), markers and the shared
// camera-aligned projection.
import { G } from '../../core/G.js';

const FOG_CELL = 2;          // metres per fog cell
const REVEAL_R = 22;         // metres revealed around the hero
const AREA_NAMES = { town: 'Hallstein', greyfields: 'The Wendelauen', belltower: 'Chiming Tower', catacombs: 'Sunken Archive', hollow: 'Ember Shafts', ashthrone: 'The Silent Station', rift: 'Rift' };

export function areaLabel(id) { return G.t?.(`areas.${id}`) || G.world?.registry?.get?.(id)?.name || AREA_NAMES[id] || String(id || '').replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()); }

// ------------------------------------------------------------------------------------------------ encoding
function pushVar(out, n) { while (n >= 128) { out.push((n & 127) | 128); n >>>= 7; } out.push(n); }
function toB64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode.apply(null, bytes.slice(i, i + 4096)); return btoa(s); }

/** Run-length encode a 0/1 grid → "v1|w|h|cell|base64(varints)" (alternating runs, starting with 0s). */
export function encodeFog(fog, w, h, cell = FOG_CELL) {
  const out = [];
  let cur = 0, run = 0;
  for (let i = 0; i < fog.length; i++) { const v = fog[i] ? 1 : 0; if (v === cur) run++; else { pushVar(out, run); cur = v; run = 1; } }
  pushVar(out, run);
  return `v1|${w}|${h}|${cell}|${toB64(out)}`;
}

/** Decode into `fog` (must match w × h); returns false when the format/size does not match. */
export function decodeFog(str, fog, w, h) {
  if (typeof str !== 'string' || !str.startsWith('v1|')) return false;
  const [, sw, sh, , b64] = str.split('|');
  if (+sw !== w || +sh !== h) return false;
  let bin;
  try { bin = atob(b64); } catch (e) { return false; }
  let i = 0, p = 0, cur = 0;
  while (p < bin.length && i < fog.length) {
    let n = 0, shift = 0, b;
    do { b = bin.charCodeAt(p++); n |= (b & 127) << shift; shift += 7; } while (b & 128 && p < bin.length);
    const end = Math.min(fog.length, i + n);
    if (cur) fog.fill(1, i, end);
    i = end; cur ^= 1;
  }
  return true;
}

// ------------------------------------------------------------------------------------------------ AreaMap
export class AreaMap {
  constructor(key, def, built) {
    this.key = key;
    this.id = G.world?.id;
    const provName = G.playerZone?.fullName || G.playerZone?.name;
    this.name = (this.id === 'province' && provName) ? provName : (def?.name || areaLabel(this.id));
    this.built = built || {};
    const nav = G.nav;
    this.nav = nav;
    this.ok = !!nav;
    if (!nav) return;
    this.cell = nav.cell;
    this.ox = nav.minX; this.oz = nav.minZ;
    this.w = nav.w; this.h = nav.h;
    this.sizeX = nav.w * nav.cell; this.sizeZ = nav.h * nav.cell;
    this.fw = Math.ceil(this.sizeX / FOG_CELL); this.fh = Math.ceil(this.sizeZ / FOG_CELL);
    this.fog = new Uint8Array(this.fw * this.fh);
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fw; this.fogCanvas.height = this.fh;
    this.fogCtx = this.fogCanvas.getContext('2d');
    this.fogImg = this.fogCtx.createImageData(this.fw, this.fh);
    this.base = this._renderBase();
    this.comp = document.createElement('canvas');
    this.comp.width = this.w; this.comp.height = this.h;
    this.compCtx = this.comp.getContext('2d');
    this.fogDirty = true; this.compDirty = true;
    this._compT = 0;
    this.lastCell = -1;
    this.revealed = 0;
    this.walkFog = this._countWalkFog();
    this.waypoints = (built?.waypoints || []).map((w) => ({ ...w }));
    // stairs inside a multi-level area (catacombs / hollow) read "<Area> — Level n" instead of the bare area name
    const curId = G.world?.current?.id;
    this.entrances = (built?.entrances || []).map((e) => ({ id: e.id, to: e.to, x: e.x, z: e.z, locked: !!e.locked, label: e.name || areaLabel(e.to || e.id) + ((e.to && e.to === curId && e.level) || (e.to && e.level > 1) ? ` — Level ${e.level}` : '') }));
  }

  _countWalkFog() {
    let n = 0;
    const nav = this.nav;
    for (let j = 0; j < this.fh; j++) for (let i = 0; i < this.fw; i++) {
      if (nav.isWalkable(this.ox + (i + 0.5) * FOG_CELL, this.oz + (j + 0.5) * FOG_CELL)) n++;
    }
    return Math.max(1, n);
  }

  /** Paint the area once: ground colours, wall outlines, dark wall fill near walkable ground. */
  /** Walkability for drawing: tiny blocked specks (grass tufts, small rocks, gravestones) count as open ground so the
   *  map shows structure (walls, buildings, fences, cliffs) instead of noise. */
  _drawWalk() {
    const nav = this.nav, w = this.w, h = this.h, src = nav.walk;
    const out = new Uint8Array(src);
    if (nav.veil) for (let k = 0; k < w * h; k++) if (nav.veil[k]) out[k] = 0;   // Geheimräume erst zeigen, wenn sie gefunden sind
    const seen = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    const comp = [];
    const MIN = 10; // cells (0.5 m) — smaller blocked islands are hidden
    for (let k0 = 0; k0 < w * h; k0++) {
      if (src[k0] || seen[k0]) continue;
      let sp = 0; stack[sp++] = k0; seen[k0] = 1; comp.length = 0;
      while (sp) {
        const k = stack[--sp];
        if (comp.length < MIN) comp.push(k);
        else if (comp.length === MIN) comp.push(-1); // big: stop recording, keep flooding
        const i = k % w, j = (k - i) / w;
        if (i > 0 && !src[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; stack[sp++] = k - 1; }
        if (i < w - 1 && !src[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; stack[sp++] = k + 1; }
        if (j > 0 && !src[k - w] && !seen[k - w]) { seen[k - w] = 1; stack[sp++] = k - w; }
        if (j < h - 1 && !src[k + w] && !seen[k + w]) { seen[k + w] = 1; stack[sp++] = k + w; }
      }
      if (comp.length < MIN) for (const k of comp) out[k] = 1;
    }
    return out;
  }

  _renderBase() {
    const nav = this.nav, w = this.w, h = this.h, walk = this._drawWalk();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    const d = img.data;
    const splat = this.built.splat;
    const cell = nav.cell;
    const surf = nav.surface;
    // splat sampled on a coarser lattice (2 cells) for speed
    const sw = Math.ceil(w / 2), sh = Math.ceil(h / 2);
    const sR = new Float32Array(sw * sh), sG = new Float32Array(sw * sh), sD = new Float32Array(sw * sh), sH = new Float32Array(sw * sh);
    const lim = this.healLimit;   // laufende Heilwelle: nur bis zu ihrem Radius einfärben
    if (splat && typeof splat.sample === 'function') {
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const s = splat.sample(this.ox + (i * 2 + 1) * cell, this.oz + (j * 2 + 1) * cell);
        const k = j * sw + i; sR[k] = s.road || 0; sG[k] = s.grass || 0; sD[k] = s.dirt || 0;
        if (splat.healAt) {
          const hx = this.ox + (i * 2 + 1) * cell, hz = this.oz + (j * 2 + 1) * cell;
          let hv = splat.healAt(hx, hz);
          if (hv && lim && Math.hypot(hx - lim.x, hz - lim.z) > lim.r) hv = lim.keep?.(hx, hz) || 0;
          sH[k] = hv;
        }
      }
    }
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const k = j * w + i, o = k * 4;
        if (walk[k]) {
          // edge = any 4-neighbour blocked (or out of bounds)
          const edge = i === 0 || j === 0 || i === w - 1 || j === h - 1 || !walk[k - 1] || !walk[k + 1] || !walk[k - w] || !walk[k + w];
          if (edge) { d[o] = 206; d[o + 1] = 192; d[o + 2] = 160; d[o + 3] = 245; continue; }
          const sk = (j >> 1) * sw + (i >> 1);
          let r = 62, gg = 64, b = 66;
          const road = sR[sk], grass = sG[sk], dirt = sD[sk];
          r += road * 70 + dirt * 22 - grass * 6; gg += road * 60 + dirt * 12 + grass * 8; b += road * 40 + dirt * 0 - grass * 10;
          // geläuterter Boden (Schreine): grün wie im Spiel, Wege behalten ihre Farbe
          const hv = sH[sk] * (1 - Math.min(1, road * 1.4));
          if (hv > 0) { r += (54 - r) * hv; gg += (96 - gg) * hv; b += (50 - b) * hv; }
          const sf = surf ? surf[k] : 0;
          if (sf === 4) { r = 40; gg = 70; b = 86; } // water
          // subtle checker grain so large open areas are not flat
          const n = ((i * 73856093) ^ (j * 19349663)) & 7;
          d[o] = r + n - 3; d[o + 1] = gg + n - 3; d[o + 2] = b + n - 3; d[o + 3] = 205;
        } else {
          // wall fill only right next to walkable ground (keeps the outside of the area clean)
          let near = false;
          for (let dj = -2; dj <= 2 && !near; dj++) {
            const jj = j + dj; if (jj < 0 || jj >= h) continue;
            for (let di = -2; di <= 2; di++) { const ii = i + di; if (ii >= 0 && ii < w && walk[jj * w + ii]) { near = true; break; } }
          }
          if (near) { d[o] = 18; d[o + 1] = 16; d[o + 2] = 15; d[o + 3] = 215; } else d[o + 3] = 0;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /** Grundbild neu zeichnen (z. B. nachdem sich Boden an einem Schrein erholt hat). limit: {x, z, r, keep} */
  refreshBase(limit = null) {
    if (!this.ok) return;
    this.healLimit = limit;
    this.base = this._renderBase();
    this.healLimit = null;
    this.compDirty = true; this._compT = 0;
  }

  /** Reveal the fog around a world point; cheap when the hero stays in the same fog cell. */
  reveal(x, z, r = REVEAL_R) {
    if (!this.ok) return;
    const fx = Math.floor((x - this.ox) / FOG_CELL), fz = Math.floor((z - this.oz) / FOG_CELL);
    const id = fz * this.fw + fx;
    if (id === this.lastCell) return;
    this.lastCell = id;
    const R = Math.ceil(r / FOG_CELL), R2 = (r / FOG_CELL) * (r / FOG_CELL);
    let changed = false;
    for (let dz = -R; dz <= R; dz++) {
      const jz = fz + dz; if (jz < 0 || jz >= this.fh) continue;
      for (let dx = -R; dx <= R; dx++) {
        const ix = fx + dx; if (ix < 0 || ix >= this.fw) continue;
        if (dx * dx + dz * dz > R2) continue;
        const k = jz * this.fw + ix;
        if (!this.fog[k]) { this.fog[k] = 1; changed = true; }
      }
    }
    if (changed) { this.fogDirty = true; this.compDirty = true; }
  }

  revealAll() { if (!this.ok) return; this.fog.fill(1); this.fogDirty = true; this.compDirty = true; }

  isRevealed(x, z) {
    if (!this.ok) return false;
    const fx = Math.floor((x - this.ox) / FOG_CELL), fz = Math.floor((z - this.oz) / FOG_CELL);
    if (fx < 0 || fz < 0 || fx >= this.fw || fz >= this.fh) return false;
    return !!this.fog[fz * this.fw + fx];
  }

  /** Fraction of walkable ground revealed (0..1). */
  exploredFraction() {
    if (!this.ok) return 0;
    let n = 0;
    const nav = this.nav;
    for (let j = 0; j < this.fh; j++) for (let i = 0; i < this.fw; i++) {
      if (this.fog[j * this.fw + i] && nav.isWalkable(this.ox + (i + 0.5) * FOG_CELL, this.oz + (j + 0.5) * FOG_CELL)) n++;
    }
    return n / this.walkFog;
  }

  /** The revealed map (base masked by the soft fog); re-composited at most ~5×/s. */
  composite(realDt = 0) {
    if (!this.ok) return null;
    this._compT -= realDt;
    if (this.compDirty && this._compT <= 0) {
      this._compT = 0.2;
      this.compDirty = false;
      if (this.fogDirty) {
        const d = this.fogImg.data;
        for (let i = 0; i < this.fog.length; i++) { const o = i * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = this.fog[i] ? 255 : 0; }
        this.fogCtx.putImageData(this.fogImg, 0, 0);
        this.fogDirty = false;
      }
      const c = this.compCtx;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, this.w, this.h);
      c.drawImage(this.base, 0, 0);
      c.globalCompositeOperation = 'destination-in';
      c.imageSmoothingEnabled = true;
      c.drawImage(this.fogCanvas, 0, 0, this.fw * FOG_CELL / this.cell, this.fh * FOG_CELL / this.cell);
      c.globalCompositeOperation = 'source-over';
      this.version = (this.version || 0) + 1;
    }
    return this.comp;
  }

  encode() { return this.ok ? encodeFog(this.fog, this.fw, this.fh) : null; }
  decode(str) { if (!this.ok) return false; const ok = decodeFog(str, this.fog, this.fw, this.fh); if (ok) { this.fogDirty = true; this.compDirty = true; this.lastCell = -1; } return ok; }
}

// ------------------------------------------------------------------------------------------------ projection
/**
 * Camera-aligned map projection: screen-up on the map = the camera's forward direction on the ground, so the map
 * turns with the isometric view. view = {cx, cy (screen centre), px, pz (world centre), zoom (px per metre)}.
 */
export function makeProjection(view) {
  const cam = G.cam;
  const f = cam ? cam.forward2D() : { x: 0, z: -1 };
  const r = cam ? cam.right2D() : { x: 1, z: 0 };
  const z = view.zoom;
  return {
    f, r, z,
    x(wx, wz) { const dx = wx - view.px, dz = wz - view.pz; return view.cx + z * (r.x * dx + r.z * dz); },
    y(wx, wz) { const dx = wx - view.px, dz = wz - view.pz; return view.cy - z * (f.x * dx + f.z * dz); },
    /** Canvas transform that draws AreaMap pixel (u, v) at its projected position (k = device scale). */
    setImageTransform(ctx, map, k = 1) {
      const c = map.cell;
      const ex = map.ox - view.px, ez = map.oz - view.pz;
      ctx.setTransform(
        k * z * r.x * c, k * -z * f.x * c,
        k * z * r.z * c, k * -z * f.z * c,
        k * (view.cx + z * (r.x * ex + r.z * ez)), k * (view.cy - z * (f.x * ex + f.z * ez)),
      );
    },
    /** Screen direction of a world yaw (rot: dirX = sin, dirZ = cos). */
    dir(rot) { const dx = Math.sin(rot), dz = Math.cos(rot); return { x: r.x * dx + r.z * dz, y: -(f.x * dx + f.z * dz) }; },
  };
}

// ------------------------------------------------------------------------------------------------ markers
export const MARKER_COLORS = {
  quest: '#ffd24a', objective: '#ffd24a', npc: '#9fd8ff', poi: '#e8dcc0', waypoint: '#7ab8ff', entrance: '#e8b860',
  locked: '#8a7e70', champion: '#7a9cff', rare: '#ffd54a', miniboss: '#ff8a2a', boss: '#ff3a2a', ally: '#5ae07a', danger: '#ff5a3a', crisis: '#ff3b30',
};

/** Draw one marker glyph centred at (x, y); s = size multiplier (screen px). */
export function drawMarker(ctx, kind, x, y, s = 1, color, glyph = null) {
  const col = color || MARKER_COLORS[kind] || '#ffffff';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 2.4;
  ctx.fillStyle = col;
  switch (kind) {
    case 'waypoint': {
      // rune stone: diamond with an inner glow dot
      ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.lineTo(-5, 0); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, 7); ctx.fill();
      break;
    }
    case 'entrance': case 'locked': {
      // archway
      ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-6, -1); ctx.arc(0, -1, 6, Math.PI, 0); ctx.lineTo(6, 6); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.fillStyle = '#120c08'; ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-3, 0); ctx.arc(0, 0, 3, Math.PI, 0); ctx.lineTo(3, 6); ctx.closePath(); ctx.fill();
      if (kind === 'locked') { ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(6, 6); ctx.stroke(); }
      break;
    }
    case 'quest': case 'objective': {
      ctx.shadowColor = col; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 0); ctx.lineTo(0, 8); ctx.lineTo(-6, 0); ctx.closePath();
      ctx.stroke(); ctx.fill(); ctx.shadowBlur = 0;
      if (glyph === '?') {
        ctx.fillStyle = '#2a1a04'; ctx.font = '900 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 0.5);
      } else { ctx.fillStyle = '#2a1a04'; ctx.fillRect(-1, -4.5, 2, 5); ctx.fillRect(-1, 2, 2, 2); }
      break;
    }
    case 'crisis': {
      // pulsating alert beacon
      ctx.shadowColor = '#ff2200'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 6); ctx.lineTo(-8, 6); ctx.closePath();
      ctx.stroke(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -3, 2, 4.5); ctx.fillRect(-1, 3, 2, 2);
      break;
    }
    case 'champion': case 'rare': case 'miniboss': case 'boss': {
      // skull pip
      const r = kind === 'boss' ? 6 : kind === 'miniboss' ? 5 : 4;
      ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(0, -1, r, 0, Math.PI * 2); ctx.rect(-r * 0.6, 0, r * 1.2, r * 0.9);
      ctx.stroke(); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#120808'; ctx.beginPath(); ctx.arc(-r * 0.38, -1, r * 0.26, 0, 7); ctx.arc(r * 0.38, -1, r * 0.26, 0, 7); ctx.fill();
      break;
    }
    case 'ally': { ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.stroke(); ctx.fill(); break; }
    case 'danger': { ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 7); ctx.fill(); break; }
    default: { ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.stroke(); ctx.fill(); }
  }
  ctx.restore();
}

/** Questmarker auf Karten: größer, pulsierend, zuletzt gezeichnet (über NPC-Punkten). */
export function drawQuestMarker(ctx, mk, x, y, s = 1) {
  const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const pulse = 0.5 + 0.5 * Math.sin(t * 4 + (mk.x || 0));
  const col = mk.color || MARKER_COLORS.quest;
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.3 * pulse;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y, (9 + pulse * 4) * s, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Weg in ein anderes Gebiet: Tor-Symbol in Questfarbe statt „!“ (dort selbst ist nichts zu erledigen)
  drawMarker(ctx, mk.route ? 'entrance' : 'quest', x, y, s * (mk.focus ? 1.15 : 1), col, mk.glyph || null);
}

/** Pfeil am Kartenrand zu einem Questziel außerhalb des Ausschnitts. */
export function drawRimPointer(ctx, x, y, angle, color, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -7); ctx.lineTo(-1.5, 0); ctx.lineTo(-5, 7); ctx.closePath();
  ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 8; ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
}

/** Player arrow pointing along (dx, dy) in screen space. */
export function drawPlayerArrow(ctx, x, y, dx, dy, s = 1) {
  const a = Math.atan2(dy, dx) + Math.PI / 2;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6.5, 7); ctx.lineTo(0, 3.5); ctx.lineTo(-6.5, 7); ctx.closePath();
  ctx.shadowColor = '#ffb050'; ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffe2a8'; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(2.6, 3.5); ctx.lineTo(0, 2); ctx.lineTo(-2.6, 3.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
