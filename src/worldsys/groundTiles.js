// Prozedurale Terrain-Bodentexturen für den "Wegebau & Pfade"-Editor in Emberwild.
// Zeichnet 8 nahtlos gekachelte 512x512 Bodentexturen direkt auf ein welt-ausgerichtetes
// Terrain-Overlay (1 einziges Mesh, 1 Draw-Call, weiche Pinselränder, Undo/Redo & Savegame-kompatibel).
import * as THREE from 'three';

export const GROUND_TILE_STYLES = {
  royal_cobble: {
    id: 'royal_cobble',
    name: 'Königliches Kopfsteinpflaster',
    sub: 'Fächerförmiges Naturstein-Pflaster mit dunklen Fugen',
    colorHex: '#a89f91',
    ringHex: 0xc2b8a3,
  },
  flagstone: {
    id: 'flagstone',
    name: 'Burg-Steinplatten',
    sub: 'Große behauene Quaderplatten für Burghöfe & Plätze',
    colorHex: '#8f897e',
    ringHex: 0xa8a296,
  },
  moss_stone: {
    id: 'moss_stone',
    name: 'Bemooster Gartenweg',
    sub: 'Verwitterte Trittsteine in sattem Moos & Klee',
    colorHex: '#567848',
    ringHex: 0x6ea358,
  },
  timber_deck: {
    id: 'timber_deck',
    name: 'Holzbohlen & Steg',
    sub: 'Gealterte Eichenbohlen mit Eisennägeln für Terrassen & Stände',
    colorHex: '#7d5a3b',
    ringHex: 0xa87c52,
  },
  gravel_courtyard: {
    id: 'gravel_courtyard',
    name: 'Kies- & Hofbelag',
    sub: 'Feiner heller Flusskies für Gestüt, Wege & Werkhöfe',
    colorHex: '#b3a48b',
    ringHex: 0xcfc0a4,
  },
  herringbone_brick: {
    id: 'herringbone_brick',
    name: 'Fischgrät-Ziegelpflaster',
    sub: 'Warme gebrannte Tonziegel im klassischen Fischgrätmuster',
    colorHex: '#9e563e',
    ringHex: 0xc47256,
  },
  rune_mosaic: {
    id: 'rune_mosaic',
    name: 'Ordens-Runenmosaik',
    sub: 'Dunkler Basalt mit eingelegten Bronze- & Gold-Ornamenten',
    colorHex: '#c89b44',
    ringHex: 0xe6b95c,
  },
  wildflower_meadow: {
    id: 'wildflower_meadow',
    name: 'Blühende Kräuterwiese',
    sub: 'Saftiges Wiesengras mit goldenen & violetten Heilblüten',
    colorHex: '#5fa04a',
    ringHex: 0x76c45c,
  },
};

export function isCustomGroundBrush(type) {
  return !!(type && GROUND_TILE_STYLES[type]);
}

const _tileCanvasCache = new Map();

function _hash(x, y, seed = 1) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function _getTileCanvas(styleId) {
  const key = GROUND_TILE_STYLES[styleId] ? styleId : 'royal_cobble';
  if (_tileCanvasCache.has(key)) return _tileCanvasCache.get(key);

  const S = 128; // Kachelgröße im 1024x1024 Terrain-Canvas (~8–12 Wiederholungen nahtlos über die Karte)
  const cCol = document.createElement('canvas');
  cCol.width = S;
  cCol.height = S;
  const ctx = cCol.getContext('2d');

  const fillNoise = (count, minR, maxR, colorFn) => {
    for (let i = 0; i < count; i++) {
      const rx = _hash(i, 1, key.length * 17) * S;
      const ry = _hash(i, 2, key.length * 31) * S;
      const r = minR + _hash(i, 3, 7) * (maxR - minR);
      ctx.fillStyle = colorFn(i, _hash(i, 4, 13));
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (key === 'royal_cobble') {
    ctx.fillStyle = '#3d3934';
    ctx.fillRect(0, 0, S, S);
    const rows = 8, cols = 6;
    const rh = S / rows, cw = S / cols;
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const h = _hash(c + 10, r + 10, 101);
        const x = c * cw + shift + 1.4;
        const y = r * rh + 1.4;
        const w = cw - 2.8, hh = rh - 2.8;
        const lum = Math.round(128 + h * 48);
        const warm = Math.round(h * 14);
        ctx.fillStyle = `rgb(${lum + warm}, ${lum + Math.round(warm * 0.6)}, ${lum - 8})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, hh, 3.5);
        ctx.fill();
      }
    }
    fillNoise(60, 1, 2.5, (_, t) => t > 0.7 ? 'rgba(65,98,52,0.24)' : 'rgba(20,18,16,0.10)');
  } else if (key === 'flagstone') {
    ctx.fillStyle = '#383531';
    ctx.fillRect(0, 0, S, S);
    const rows = 4;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let cx = -(r % 2) * 16;
      let idx = 0;
      while (cx < S + 20) {
        const h = _hash(idx + 5, r + 3, 202);
        const w = 26 + Math.round(h * 18);
        const base = Math.round(122 + h * 42);
        ctx.fillStyle = `rgb(${base + 6}, ${base + 2}, ${base - 6})`;
        ctx.fillRect(cx + 1.5, r * rh + 1.5, w - 3, rh - 3);
        ctx.strokeStyle = 'rgba(255,250,235,0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 2, r * rh + 2, w - 4, rh - 4);
        cx += w;
        idx++;
      }
    }
    fillNoise(70, 1, 3, (_, t) => t > 0.5 ? 'rgba(255,250,235,0.06)' : 'rgba(25,22,19,0.09)');
  } else if (key === 'moss_stone') {
    ctx.fillStyle = '#3e5e32';
    ctx.fillRect(0, 0, S, S);
    fillNoise(90, 2, 7, (_, t) => t > 0.5 ? 'rgba(84,126,56,0.38)' : 'rgba(38,68,28,0.38)');
    for (let i = 0; i < 16; i++) {
      const h = _hash(i, 7, 303);
      const gx = (i % 4) * 32 + 16 + (_hash(i, 1, 303) - 0.5) * 10;
      const gy = Math.floor(i / 4) * 32 + 16 + (_hash(i, 2, 303) - 0.5) * 10;
      const rx = 8 + h * 6, ry = 6 + _hash(i, 3, 303) * 5;
      const rot = _hash(i, 4, 303) * Math.PI;
      const lum = Math.round(126 + h * 40);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${lum}, ${lum + 3}, ${lum - 6})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    fillNoise(35, 0.8, 1.8, (_, t) => t > 0.65 ? 'rgba(240,224,132,0.55)' : 'rgba(130,190,95,0.45)');
  } else if (key === 'timber_deck') {
    ctx.fillStyle = '#2d1c10';
    ctx.fillRect(0, 0, S, S);
    const planks = 6;
    const pw = S / planks;
    for (let p = 0; p < planks; p++) {
      const h = _hash(p, 9, 404);
      const r = Math.round(108 + h * 34), g = Math.round(74 + h * 24), b = Math.round(46 + h * 16);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(p * pw + 1, 0, pw - 2, S);
      ctx.strokeStyle = 'rgba(35,18,8,0.20)';
      ctx.lineWidth = 1;
      for (let gLine = 0; gLine < 4; gLine++) {
        const lx = p * pw + 3 + gLine * ((pw - 6) / 4);
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx + (_hash(p, gLine, 405) - 0.5) * 2, S);
        ctx.stroke();
      }
      const splitY = Math.round(28 + _hash(p, 3, 409) * 72);
      ctx.fillStyle = '#26170d';
      ctx.fillRect(p * pw + 1, splitY, pw - 2, 1.5);
      ctx.fillStyle = '#2a2c30';
      for (const ny of [splitY - 4, splitY + 5]) {
        ctx.beginPath(); ctx.arc(p * pw + 4.5, ny, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc((p + 1) * pw - 4.5, ny, 1.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (key === 'gravel_courtyard') {
    ctx.fillStyle = '#9c8f79';
    ctx.fillRect(0, 0, S, S);
    fillNoise(360, 0.8, 2.4, (_, t) => {
      const l = Math.round(118 + t * 76);
      return `rgb(${l + 8}, ${l + 2}, ${l - 12})`;
    });
  } else if (key === 'herringbone_brick') {
    ctx.fillStyle = '#47362e';
    ctx.fillRect(0, 0, S, S);
    const step = 16;
    for (let y = -step; y < S + step; y += step) {
      for (let x = -step; x < S + step; x += step) {
        const ix = Math.floor(x / step), iy = Math.floor(y / step);
        const horiz = ((ix + iy) & 1) === 0;
        const h = _hash(ix + 20, iy + 20, 606);
        const r = Math.round(145 + h * 42), g = Math.round(78 + h * 26), b = Math.round(54 + h * 18);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        if (horiz) ctx.fillRect(x + 1, y + 1, step * 2 - 2, step - 2);
        else ctx.fillRect(x + 1, y + 1, step - 2, step * 2 - 2);
      }
    }
    fillNoise(65, 1, 2.2, (_, t) => t > 0.5 ? 'rgba(255,235,210,0.07)' : 'rgba(20,12,8,0.10)');
  } else if (key === 'rune_mosaic') {
    ctx.fillStyle = '#2b2c32';
    ctx.fillRect(0, 0, S, S);
    const g = 32;
    for (let y = 0; y < S; y += g) {
      for (let x = 0; x < S; x += g) {
        const h = _hash(x, y, 707);
        const l = Math.round(54 + h * 24);
        ctx.fillStyle = `rgb(${l},${l + 1},${l + 5})`;
        ctx.fillRect(x + 1.2, y + 1.2, g - 2.4, g - 2.4);
      }
    }
    ctx.strokeStyle = '#d4a348';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(8, 8, S - 16, S - 16);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(S / 2, 16); ctx.lineTo(S - 16, S / 2); ctx.lineTo(S / 2, S - 16); ctx.lineTo(16, S / 2); ctx.closePath();
    ctx.stroke();
  } else {
    // wildflower_meadow
    ctx.fillStyle = '#436e34';
    ctx.fillRect(0, 0, S, S);
    fillNoise(200, 1.5, 5, (_, t) => t > 0.5 ? 'rgba(92,142,58,0.45)' : 'rgba(46,84,34,0.45)');
    const flowerCols = ['#f7d968', '#fff5d8', '#b894f5', '#f2a460'];
    for (let i = 0; i < 36; i++) {
      const fx = _hash(i, 5, 808) * S;
      const fy = _hash(i, 6, 808) * S;
      ctx.fillStyle = flowerCols[i % flowerCols.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 1.2 + _hash(i, 7, 808) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _tileCanvasCache.set(key, cCol);
  return cCol;
}

/**
 * Welt-ausgerichtete Terrain-Zeichenebene für die 8 neuen Bodentexturen im Wegebau-Editor.
 * Hängt direkt am `splat`-Objekt (`splat._customOverlay`), sodass sie automatisch pro Gebiet
 * mit dem Terrain erzeugt, bemalt, radiert, gespeichert und beim Gebietswechsel aufgeräumt wird.
 */
export class TerrainPaintOverlay {
  constructor(splat, parentGroup, heightFn = null) {
    this.splat = splat;
    this.minX = splat.minX;
    this.minZ = splat.minZ;
    this.size = splat.size;
    this.res = 1024;

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.res;
    this.canvas.height = this.res;
    this.ctx = this.canvas.getContext('2d');

    this._stampCanvas = document.createElement('canvas');
    this._stampCanvas.width = 256;
    this._stampCanvas.height = 256;
    this._stampCtx = this._stampCanvas.getContext('2d');
    this._patterns = new Map();

    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;

    const segs = heightFn ? 96 : 1;
    const geo = new THREE.PlaneGeometry(this.size, this.size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    geo.translate(this.minX + this.size / 2, 0, this.minZ + this.size / 2);
    if (heightFn) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, heightFn(pos.getX(i), pos.getZ(i)) + 0.024);
      }
      geo.computeVertexNormals();
    } else {
      geo.translate(0, 0.024, 0);
    }

    const mat = new THREE.MeshStandardMaterial({
      map: this.tex,
      transparent: true,
      roughness: 0.88,
      metalness: 0.04,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'terrain_custom_paint_overlay';
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this.mesh.renderOrder = 1;
    if (parentGroup) parentGroup.add(this.mesh);
  }

  _worldToPx(x, z) {
    const u = (x - this.minX) / this.size;
    const v = (z - this.minZ) / this.size;
    return [u * this.res, v * this.res];
  }

  _getPattern(styleId) {
    if (this._patterns.has(styleId)) return this._patterns.get(styleId);
    const pat = this.ctx.createPattern(_getTileCanvas(styleId), 'repeat');
    this._patterns.set(styleId, pat);
    return pat;
  }

  paint(x, z, radius, styleId) {
    if (!GROUND_TILE_STYLES[styleId]) return;
    const [cx, cy] = this._worldToPx(x, z);
    const rPx = Math.max(4, (radius / this.size) * this.res);
    const pad = Math.ceil(rPx + 2);
    const dim = Math.min(256, pad * 2);
    const sc = this._stampCanvas;
    if (sc.width < dim || sc.height < dim) {
      sc.width = Math.max(256, dim);
      sc.height = Math.max(256, dim);
    }
    const sctx = this._stampCtx;
    sctx.clearRect(0, 0, dim, dim);

    // 1. Weicher radialer Pinsel-Alpha-Kern
    const half = dim / 2;
    const grad = sctx.createRadialGradient(half, half, rPx * 0.45, half, half, rPx);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.78, 'rgba(255,255,255,0.92)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(half, half, rPx, 0, Math.PI * 2);
    sctx.fill();

    // 2. Welt-ausgerichtete, nahtlose Kacheltextur in die Maske stempeln
    sctx.globalCompositeOperation = 'source-in';
    sctx.save();
    sctx.translate(half - cx, half - cy);
    sctx.fillStyle = this._getPattern(styleId);
    sctx.fillRect(cx - half, cy - half, dim, dim);
    sctx.restore();

    // 3. Auf das Terrain-Overlay übertragen
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(sc, 0, 0, dim, dim, cx - half, cy - half, dim, dim);
    this.tex.needsUpdate = true;
  }

  erase(x, z, radius) {
    const [cx, cy] = this._worldToPx(x, z);
    const rPx = Math.max(4, (radius / this.size) * this.res);
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'destination-out';
    const grad = this.ctx.createRadialGradient(cx, cy, rPx * 0.45, cx, cy, rPx);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.8, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    this.ctx.fillStyle = grad;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
    this.tex.needsUpdate = true;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.res, this.res);
    this.tex.needsUpdate = true;
  }

  rebuildFromStrokes(strokes = []) {
    this.clear();
    for (const st of strokes) {
      const r = st.radius || 2.5;
      if (isCustomGroundBrush(st.type)) {
        this.paint(st.x, st.z, r, st.type);
      } else {
        this.erase(st.x, st.z, r);
      }
    }
  }

  dispose() {
    if (this.mesh?.parent) this.mesh.parent.remove(this.mesh);
    this.mesh?.geometry?.dispose?.();
    this.mesh?.material?.dispose?.();
    this.tex?.dispose?.();
  }
}

export function ensureTerrainPaintOverlay(splat, parentGroup, heightFn = null) {
  if (!splat) return null;
  if (splat._customOverlay && splat._customOverlay.mesh?.parent) {
    return splat._customOverlay;
  }
  const host = parentGroup || splat._groundMesh?.parent || null;
  if (!host) return null;
  splat._customOverlay = new TerrainPaintOverlay(splat, host, heightFn || splat._heightFn || null);
  return splat._customOverlay;
}
