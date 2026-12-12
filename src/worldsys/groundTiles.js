// Prozedurale 512x512 Bodenbeläge & Pflaster-Texturen für Emberwild (Hallstein & Weiler).
// Erzeugt gecachte Canvas-Texturen (Albedo + Bump + weiche Randmaske) für:
//  1. Platzierbare Bodenplatten im Baumenü (8 Stile)
//  2. Automatische, harmonisch-zufällige Verteilung passend zu den Hallstein-Vierteln.
import * as THREE from 'three';

export const GROUND_TILE_STYLES = {
  royal_cobble: {
    id: 'royal_cobble',
    name: 'Königliches Kopfsteinpflaster',
    sub: 'Fächerförmiges Naturstein-Pflaster mit dunklen Fugen',
    colorHex: '#a89f91',
  },
  flagstone: {
    id: 'flagstone',
    name: 'Burg-Steinplatten',
    sub: 'Große behauene Quaderplatten für Burghöfe & Plätze',
    colorHex: '#8f897e',
  },
  moss_stone: {
    id: 'moss_stone',
    name: 'Bemooster Gartenweg',
    sub: 'Verwitterte Trittsteine in sattem Moos & Klee',
    colorHex: '#567848',
  },
  timber_deck: {
    id: 'timber_deck',
    name: 'Holzbohlen & Steg',
    sub: 'Gealterte Eichenbohlen mit Eisennägeln für Terrassen & Stände',
    colorHex: '#7d5a3b',
  },
  gravel_courtyard: {
    id: 'gravel_courtyard',
    name: 'Kies- & Hofbelag',
    sub: 'Feiner heller Flusskies für Gestüt, Wege & Werkhöfe',
    colorHex: '#b3a48b',
  },
  herringbone_brick: {
    id: 'herringbone_brick',
    name: 'Fischgrät-Ziegelpflaster',
    sub: 'Warme gebrannte Tonziegel im klassischen Fischgrätmuster',
    colorHex: '#9e563e',
  },
  rune_mosaic: {
    id: 'rune_mosaic',
    name: 'Ordens-Runenmosaik',
    sub: 'Dunkler Basalt mit eingelegten Bronze- & Gold-Ornamenten',
    colorHex: '#c89b44',
  },
  wildflower_meadow: {
    id: 'wildflower_meadow',
    name: 'Blühende Kräuterwiese',
    sub: 'Saftiges Wiesengras mit goldenen & violetten Heilblüten',
    colorHex: '#5fa04a',
  },
};

const _matCache = new Map();
let _alphaMaskTex = null;

function _hash(x, y, seed = 1) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function _getFeatherAlphaMask() {
  if (_alphaMaskTex) return _alphaMaskTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const nx = (x / (S - 1)) * 2 - 1;
      const ny = (y / (S - 1)) * 2 - 1;
      // Superellipse (abgerundetes Quadrat) + leichte organische Kante
      const wobble = (_hash(x >> 3, y >> 3, 91) - 0.5) * 0.08;
      const dist = Math.pow(Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(ny), 4), 0.25) + wobble;
      const a = Math.max(0, Math.min(1, (1.0 - dist) / 0.18));
      const v = Math.round(a * 255);
      const idx = (y * S + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  _alphaMaskTex = new THREE.CanvasTexture(c);
  _alphaMaskTex.needsUpdate = true;
  return _alphaMaskTex;
}

function _buildTextures(styleId) {
  const S = 512;
  const cCol = document.createElement('canvas');
  cCol.width = S; cCol.height = S;
  const ctx = cCol.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = S; cBump.height = S;
  const bctx = cBump.getContext('2d');

  const fillNoise = (targetCtx, count, minR, maxR, colorFn) => {
    for (let i = 0; i < count; i++) {
      const rx = _hash(i, 1, styleId.length * 17) * S;
      const ry = _hash(i, 2, styleId.length * 31) * S;
      const r = minR + _hash(i, 3, 7) * (maxR - minR);
      targetCtx.fillStyle = colorFn(i, _hash(i, 4, 13));
      targetCtx.beginPath();
      targetCtx.arc(rx, ry, r, 0, Math.PI * 2);
      targetCtx.fill();
    }
  };

  if (styleId === 'royal_cobble') {
    ctx.fillStyle = '#3d3934';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#222222';
    bctx.fillRect(0, 0, S, S);
    const rows = 10, cols = 8;
    const rh = S / rows, cw = S / cols;
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const h = _hash(c + 10, r + 10, 101);
        const x = c * cw + shift + 4;
        const y = r * rh + 4;
        const w = cw - 8, hh = rh - 8;
        const lum = Math.round(130 + h * 46);
        const warm = Math.round(h * 14);
        ctx.fillStyle = `rgb(${lum + warm}, ${lum + Math.round(warm * 0.6)}, ${lum - 8})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, hh, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,248,230,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();
        bctx.fillStyle = `rgb(${180 + Math.round(h * 55)}, ${180 + Math.round(h * 55)}, ${180 + Math.round(h * 55)})`;
        bctx.beginPath();
        bctx.roundRect(x, y, w, hh, 10);
        bctx.fill();
      }
    }
    fillNoise(ctx, 180, 2, 7, (_, t) => t > 0.72 ? 'rgba(65,98,52,0.22)' : 'rgba(20,18,16,0.09)');
  } else if (styleId === 'flagstone') {
    ctx.fillStyle = '#383531';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#282828';
    bctx.fillRect(0, 0, S, S);
    const rows = 5;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let cx = -(r % 2) * 52;
      let idx = 0;
      while (cx < S + 60) {
        const h = _hash(idx + 5, r + 3, 202);
        const w = 96 + Math.round(h * 68);
        const base = Math.round(122 + h * 42);
        ctx.fillStyle = `rgb(${base + 6}, ${base + 2}, ${base - 6})`;
        ctx.fillRect(cx + 4, r * rh + 4, w - 8, rh - 8);
        ctx.strokeStyle = 'rgba(255,250,235,0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 6, r * rh + 6, w - 12, rh - 12);
        bctx.fillStyle = `rgb(${195 + Math.round(h * 45)}, ${195 + Math.round(h * 45)}, ${195 + Math.round(h * 45)})`;
        bctx.fillRect(cx + 4, r * rh + 4, w - 8, rh - 8);
        cx += w;
        idx++;
      }
    }
    fillNoise(ctx, 260, 2, 9, (_, t) => t > 0.5 ? 'rgba(255,250,235,0.05)' : 'rgba(25,22,19,0.08)');
  } else if (styleId === 'moss_stone') {
    ctx.fillStyle = '#3e5e32';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, S, S);
    fillNoise(ctx, 320, 6, 22, (_, t) => t > 0.5 ? 'rgba(84,126,56,0.35)' : 'rgba(38,68,28,0.35)');
    for (let i = 0; i < 24; i++) {
      const h = _hash(i, 7, 303);
      const gx = (i % 5) * 102 + 48 + (_hash(i, 1, 303) - 0.5) * 38;
      const gy = Math.floor(i / 5) * 102 + 48 + (_hash(i, 2, 303) - 0.5) * 38;
      const rx = 28 + h * 24, ry = 22 + _hash(i, 3, 303) * 20;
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
      bctx.save();
      bctx.translate(gx, gy);
      bctx.rotate(rot);
      bctx.fillStyle = '#e0e0e0';
      bctx.beginPath();
      bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();
    }
    fillNoise(ctx, 90, 2, 4, (_, t) => t > 0.65 ? 'rgba(240,224,132,0.55)' : 'rgba(130,190,95,0.45)');
  } else if (styleId === 'timber_deck') {
    ctx.fillStyle = '#2d1c10';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#1e1e1e';
    bctx.fillRect(0, 0, S, S);
    const planks = 8;
    const pw = S / planks;
    for (let p = 0; p < planks; p++) {
      const h = _hash(p, 9, 404);
      const r = Math.round(108 + h * 34), g = Math.round(74 + h * 24), b = Math.round(46 + h * 16);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(p * pw + 3, 0, pw - 6, S);
      bctx.fillStyle = `rgb(${185 + Math.round(h * 40)},${185 + Math.round(h * 40)},${185 + Math.round(h * 40)})`;
      bctx.fillRect(p * pw + 3, 0, pw - 6, S);
      // Holzmaserung
      ctx.strokeStyle = 'rgba(35,18,8,0.18)';
      ctx.lineWidth = 2;
      for (let gLine = 0; gLine < 6; gLine++) {
        const lx = p * pw + 8 + gLine * ((pw - 16) / 6);
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx + (_hash(p, gLine, 405) - 0.5) * 6, S);
        ctx.stroke();
      }
      // Querfuge + Eisennägel
      const splitY = Math.round(120 + _hash(p, 3, 409) * 270);
      ctx.fillStyle = '#26170d';
      ctx.fillRect(p * pw + 2, splitY, pw - 4, 4);
      ctx.fillStyle = '#2a2c30';
      for (const ny of [splitY - 12, splitY + 14]) {
        ctx.beginPath(); ctx.arc(p * pw + 14, ny, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc((p + 1) * pw - 14, ny, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (styleId === 'gravel_courtyard') {
    ctx.fillStyle = '#9c8f79';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, S, S);
    fillNoise(ctx, 1100, 2, 7, (i, t) => {
      const l = Math.round(120 + t * 72);
      return `rgb(${l + 8}, ${l + 2}, ${l - 12})`;
    });
    fillNoise(bctx, 900, 2, 6, (_, t) => {
      const l = Math.round(90 + t * 140);
      return `rgb(${l},${l},${l})`;
    });
  } else if (styleId === 'herringbone_brick') {
    ctx.fillStyle = '#47362e';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#252525';
    bctx.fillRect(0, 0, S, S);
    const step = 32;
    for (let y = -step; y < S + step; y += step) {
      for (let x = -step; x < S + step; x += step) {
        const ix = Math.floor(x / step), iy = Math.floor(y / step);
        const horiz = ((ix + iy) & 1) === 0;
        const h = _hash(ix + 20, iy + 20, 606);
        const r = Math.round(145 + h * 42), g = Math.round(78 + h * 26), b = Math.round(54 + h * 18);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        bctx.fillStyle = `rgb(${195 + Math.round(h * 45)},${195 + Math.round(h * 45)},${195 + Math.round(h * 45)})`;
        if (horiz) {
          ctx.fillRect(x + 2, y + 2, step * 2 - 4, step - 4);
          bctx.fillRect(x + 2, y + 2, step * 2 - 4, step - 4);
        } else {
          ctx.fillRect(x + 2, y + 2, step - 4, step * 2 - 4);
          bctx.fillRect(x + 2, y + 2, step - 4, step * 2 - 4);
        }
      }
    }
    fillNoise(ctx, 220, 2, 6, (_, t) => t > 0.5 ? 'rgba(255,235,210,0.06)' : 'rgba(20,12,8,0.09)');
  } else if (styleId === 'rune_mosaic') {
    ctx.fillStyle = '#2b2c32';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, S, S);
    // Basalt-Kacheln
    const g = 64;
    for (let y = 0; y < S; y += g) {
      for (let x = 0; x < S; x += g) {
        const h = _hash(x, y, 707);
        const l = Math.round(54 + h * 24);
        ctx.fillStyle = `rgb(${l},${l + 1},${l + 5})`;
        ctx.fillRect(x + 3, y + 3, g - 6, g - 6);
        bctx.fillStyle = '#c8c8c8';
        bctx.fillRect(x + 3, y + 3, g - 6, g - 6);
      }
    }
    // Gold-Bronze Ordens-Intarsien (Kreis + Raute + Ecken)
    ctx.strokeStyle = '#d4a348';
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, S - 48, S - 48);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 148, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(S / 2, 56); ctx.lineTo(S - 56, S / 2); ctx.lineTo(S / 2, S - 56); ctx.lineTo(56, S / 2); ctx.closePath();
    ctx.stroke();
    bctx.strokeStyle = '#ffffff';
    bctx.lineWidth = 8;
    bctx.beginPath();
    bctx.arc(S / 2, S / 2, 148, 0, Math.PI * 2);
    bctx.stroke();
  } else {
    // wildflower_meadow
    ctx.fillStyle = '#436e34';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#707070';
    bctx.fillRect(0, 0, S, S);
    fillNoise(ctx, 650, 4, 16, (_, t) => t > 0.5 ? 'rgba(92,142,58,0.45)' : 'rgba(46,84,34,0.45)');
    const flowerCols = ['#f7d968', '#fff5d8', '#b894f5', '#f2a460'];
    for (let i = 0; i < 85; i++) {
      const fx = _hash(i, 5, 808) * S;
      const fy = _hash(i, 6, 808) * S;
      ctx.fillStyle = flowerCols[i % flowerCols.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 3.2 + _hash(i, 7, 808) * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    fillNoise(bctx, 400, 3, 9, (_, t) => { const l = Math.round(90 + t * 120); return `rgb(${l},${l},${l})`; });
  }

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function getGroundTileMaterial(styleId) {
  const key = GROUND_TILE_STYLES[styleId] ? styleId : 'royal_cobble';
  if (_matCache.has(key)) return _matCache.get(key);
  const { map, bumpMap } = _buildTextures(key);
  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.08,
    alphaMap: _getFeatherAlphaMask(),
    transparent: true,
    roughness: key === 'rune_mosaic' ? 0.55 : 0.88,
    metalness: key === 'rune_mosaic' ? 0.25 : 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    depthWrite: false,
  });
  _matCache.set(key, mat);
  return mat;
}

/**
 * Erzeugt ein begehbares, sauber geerdetes 3D-Bodenbelags-Mesh (kein Z-Fighting).
 */
export function createGroundTileMesh(styleId, size = 4.4, yOffset = 0.03) {
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const mat = getGroundTileMaterial(styleId);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `GroundTile_${styleId}`;
  mesh.position.y = yOffset;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Verteilt automatisch harmonische, leicht zufällig variierte Bodentexturen in Hallstein
 * passend zu den jeweiligen Vierteln (Markt, Taverne, Heilerin, Brunnen, Gestüt, Ordensplatz).
 */
export function spawnAutoHallsteinGroundPatches(group) {
  const presets = [
    // Markt & Taverne: Holzbohlen & Fischgrät-Ziegel
    { style: 'timber_deck', x: 12.6, z: 5.8, size: 4.8, rot: 0.3 },
    { style: 'herringbone_brick', x: 4.5, z: -6.5, size: 5.2, rot: 0.1 },
    { style: 'herringbone_brick', x: -5.2, z: -6.2, size: 4.8, rot: -0.15 },
    // Quellbrunnen & Ordensplatz: Burg-Steinplatten & Runenmosaik
    { style: 'flagstone', x: 8.8, z: 12.8, size: 5.4, rot: 0.2 },
    { style: 'rune_mosaic', x: 0.0, z: 26.0, size: 6.2, rot: 0.0 },
    { style: 'rune_mosaic', x: 4.5, z: 14.0, size: 4.6, rot: 0.0 },
    // Heilerin & Druiden-Garten: Bemooster Gartenweg & Kräuterwiese
    { style: 'moss_stone', x: 15.6, z: -16.8, size: 5.0, rot: -0.4 },
    { style: 'moss_stone', x: 22.8, z: -19.2, size: 5.2, rot: -0.78 },
    { style: 'wildflower_meadow', x: 19.5, z: -13.5, size: 5.4, rot: 0.5 },
    { style: 'wildflower_meadow', x: -11.5, z: 12.5, size: 5.0, rot: -0.3 },
    // Königliches Gestüt & Marktkarren: Kies- & Hofbelag
    { style: 'gravel_courtyard', x: 28.5, z: 12.5, size: 6.0, rot: 0.0 },
    { style: 'gravel_courtyard', x: 21.8, z: -2.5, size: 4.6, rot: 0.4 },
    // Torplatz & Hauptweg: Königliches Kopfsteinpflaster
    { style: 'royal_cobble', x: 0.0, z: -26.0, size: 5.8, rot: 0.0 },
    { style: 'royal_cobble', x: 0.0, z: -18.0, size: 5.6, rot: 0.05 },
  ];

  const created = [];
  for (let i = 0; i < presets.length; i++) {
    const p = presets[i];
    const jitterRot = (_hash(i, 11, 909) - 0.5) * 0.14;
    const m = createGroundTileMesh(p.style, p.size, 0.026 + (i % 3) * 0.002);
    m.position.set(p.x, m.position.y, p.z);
    m.rotation.y = p.rot + jitterRot;
    group.add(m);
    created.push(m);
  }
  return created;
}
