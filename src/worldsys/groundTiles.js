// Prozedurale 512x512 Terrain-Bodentexturen für den "Wegebau & Pfade"-Editor in Emberwild.
// Nutzt einen gestochen scharfen 2048x1024 4x2-Texturatlas (8 Stile in realer 3,4 m Welt-Skalierung)
// plus zwei 512x512 4-Kanal-Gewichtsmasken (uMaskA, uMaskB) in einem einzigen GPU-Shader-Mesh
// (1 Draw-Call, organisch ausgefranste Ränder, Undo/Redo- & Savegame-kompatibel).
import * as THREE from 'three';

export const GROUND_TILE_STYLES = {
  royal_cobble: {
    id: 'royal_cobble',
    idx: 0,
    name: 'Königliches Kopfsteinpflaster',
    sub: 'Fächerförmiges Naturstein-Pflaster mit dunklen Fugen',
    colorHex: '#a89f91',
    ringHex: 0xc2b8a3,
  },
  flagstone: {
    id: 'flagstone',
    idx: 1,
    name: 'Burg-Steinplatten',
    sub: 'Große behauene Quaderplatten für Burghöfe & Plätze',
    colorHex: '#8f897e',
    ringHex: 0xa8a296,
  },
  moss_stone: {
    id: 'moss_stone',
    idx: 2,
    name: 'Bemooster Gartenweg',
    sub: 'Verwitterte Trittsteine in sattem Moos & Klee',
    colorHex: '#567848',
    ringHex: 0x6ea358,
  },
  timber_deck: {
    id: 'timber_deck',
    idx: 3,
    name: 'Holzbohlen & Steg',
    sub: 'Gealterte Eichenbohlen mit Eisennägeln für Terrassen & Stände',
    colorHex: '#7d5a3b',
    ringHex: 0xa87c52,
  },
  gravel_courtyard: {
    id: 'gravel_courtyard',
    idx: 4,
    name: 'Kies- & Hofbelag',
    sub: 'Feiner heller Flusskies für Gestüt, Wege & Werkhöfe',
    colorHex: '#b3a48b',
    ringHex: 0xcfc0a4,
  },
  herringbone_brick: {
    id: 'herringbone_brick',
    idx: 5,
    name: 'Fischgrät-Ziegelpflaster',
    sub: 'Warme gebrannte Tonziegel im klassischen Fischgrätmuster',
    colorHex: '#9e563e',
    ringHex: 0xc47256,
  },
  rune_mosaic: {
    id: 'rune_mosaic',
    idx: 6,
    name: 'Ordens-Runenmosaik',
    sub: 'Dunkler Basalt mit eingelegten Bronze- & Gold-Ornamenten',
    colorHex: '#c89b44',
    ringHex: 0xe6b95c,
  },
  wildflower_meadow: {
    id: 'wildflower_meadow',
    idx: 7,
    name: 'Blühende Kräuterwiese',
    sub: 'Saftiges Wiesengras mit goldenen & violetten Heilblüten',
    colorHex: '#5fa04a',
    ringHex: 0x76c45c,
  },
};

const STYLE_LIST = Object.values(GROUND_TILE_STYLES);

export function isCustomGroundBrush(type) {
  return !!(type && GROUND_TILE_STYLES[type]);
}

let _atlasTex = null;
const _swatchCache = new Map();

function _hash(x, y, seed = 1) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function _drawTile512(ctx, ox, oy, styleId) {
  const S = 512;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, S, S);
  ctx.clip();
  ctx.translate(ox, oy);

  const fillNoise = (count, minR, maxR, colorFn) => {
    for (let i = 0; i < count; i++) {
      const rx = _hash(i, 1, styleId.length * 17) * S;
      const ry = _hash(i, 2, styleId.length * 31) * S;
      const r = minR + _hash(i, 3, 7) * (maxR - minR);
      ctx.fillStyle = colorFn(i, _hash(i, 4, 13));
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (styleId === 'royal_cobble') {
    ctx.fillStyle = '#38342f';
    ctx.fillRect(0, 0, S, S);
    const rows = 12, cols = 10;
    const rh = S / rows, cw = S / cols;
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const h = _hash(c + 10, r + 10, 101);
        const x = c * cw + shift + 3;
        const y = r * rh + 3;
        const w = cw - 6, hh = rh - 6;
        const lum = Math.round(112 + h * 46);
        const warm = Math.round(h * 14);
        ctx.fillStyle = `rgb(${lum + warm}, ${lum + Math.round(warm * 0.6)}, ${lum - 8})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, hh, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,248,230,0.12)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    fillNoise(220, 2, 6, (_, t) => t > 0.72 ? 'rgba(65,98,52,0.22)' : 'rgba(18,16,14,0.12)');
  } else if (styleId === 'flagstone') {
    ctx.fillStyle = '#34312d';
    ctx.fillRect(0, 0, S, S);
    const rows = 6;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let cx = -(r % 2) * 48;
      let idx = 0;
      while (cx < S + 64) {
        const h = _hash(idx + 5, r + 3, 202);
        const w = 82 + Math.round(h * 58);
        const base = Math.round(108 + h * 40);
        ctx.fillStyle = `rgb(${base + 6}, ${base + 2}, ${base - 6})`;
        ctx.fillRect(cx + 3, r * rh + 3, w - 6, rh - 6);
        ctx.strokeStyle = 'rgba(255,250,235,0.13)';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 5, r * rh + 5, w - 10, rh - 10);
        cx += w;
        idx++;
      }
    }
    fillNoise(280, 2, 8, (_, t) => t > 0.5 ? 'rgba(255,250,235,0.05)' : 'rgba(20,18,16,0.10)');
  } else if (styleId === 'moss_stone') {
    ctx.fillStyle = '#38562d';
    ctx.fillRect(0, 0, S, S);
    fillNoise(360, 5, 18, (_, t) => t > 0.5 ? 'rgba(78,118,52,0.36)' : 'rgba(34,62,26,0.36)');
    for (let i = 0; i < 28; i++) {
      const h = _hash(i, 7, 303);
      const gx = (i % 5) * 102 + 48 + (_hash(i, 1, 303) - 0.5) * 34;
      const gy = Math.floor(i / 5) * 102 + 48 + (_hash(i, 2, 303) - 0.5) * 34;
      const rx = 24 + h * 20, ry = 18 + _hash(i, 3, 303) * 16;
      const rot = _hash(i, 4, 303) * Math.PI;
      const lum = Math.round(114 + h * 38);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${lum}, ${lum + 3}, ${lum - 5})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(25,35,20,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    fillNoise(95, 2, 4, (_, t) => t > 0.68 ? 'rgba(240,224,132,0.52)' : 'rgba(120,180,88,0.42)');
  } else if (styleId === 'timber_deck') {
    ctx.fillStyle = '#28180d';
    ctx.fillRect(0, 0, S, S);
    const planks = 10;
    const pw = S / planks;
    for (let p = 0; p < planks; p++) {
      const h = _hash(p, 9, 404);
      const r = Math.round(102 + h * 32), g = Math.round(69 + h * 22), b = Math.round(42 + h * 15);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(p * pw + 2.5, 0, pw - 5, S);
      ctx.strokeStyle = 'rgba(30,16,8,0.20)';
      ctx.lineWidth = 1.8;
      for (let gLine = 0; gLine < 5; gLine++) {
        const lx = p * pw + 6 + gLine * ((pw - 12) / 5);
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx + (_hash(p, gLine, 405) - 0.5) * 5, S);
        ctx.stroke();
      }
      const splitY = Math.round(90 + _hash(p, 3, 409) * 320);
      ctx.fillStyle = '#22140a';
      ctx.fillRect(p * pw + 2, splitY, pw - 4, 3.5);
      ctx.fillStyle = '#26282c';
      for (const ny of [splitY - 10, splitY + 12]) {
        ctx.beginPath(); ctx.arc(p * pw + 11, ny, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc((p + 1) * pw - 11, ny, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (styleId === 'gravel_courtyard') {
    ctx.fillStyle = '#928570';
    ctx.fillRect(0, 0, S, S);
    fillNoise(1500, 1.5, 5.5, (_, t) => {
      const l = Math.round(106 + t * 72);
      return `rgb(${l + 8}, ${l + 2}, ${l - 12})`;
    });
  } else if (styleId === 'herringbone_brick') {
    ctx.fillStyle = '#403028';
    ctx.fillRect(0, 0, S, S);
    const step = 32;
    for (let y = -step; y < S + step; y += step) {
      for (let x = -step; x < S + step; x += step) {
        const ix = Math.floor(x / step), iy = Math.floor(y / step);
        const horiz = ((ix + iy) & 1) === 0;
        const h = _hash(ix + 20, iy + 20, 606);
        const r = Math.round(134 + h * 38), g = Math.round(70 + h * 24), b = Math.round(48 + h * 16);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        if (horiz) ctx.fillRect(x + 2, y + 2, step * 2 - 4, step - 4);
        else ctx.fillRect(x + 2, y + 2, step - 4, step * 2 - 4);
      }
    }
    fillNoise(220, 2, 5, (_, t) => t > 0.5 ? 'rgba(255,235,210,0.06)' : 'rgba(20,12,8,0.10)');
  } else if (styleId === 'rune_mosaic') {
    ctx.fillStyle = '#25262c';
    ctx.fillRect(0, 0, S, S);
    const g = 64;
    for (let y = 0; y < S; y += g) {
      for (let x = 0; x < S; x += g) {
        const h = _hash(x, y, 707);
        const l = Math.round(48 + h * 22);
        ctx.fillStyle = `rgb(${l},${l + 1},${l + 5})`;
        ctx.fillRect(x + 3, y + 3, g - 6, g - 6);
      }
    }
    ctx.strokeStyle = '#cfa046';
    ctx.lineWidth = 7;
    ctx.strokeRect(22, 22, S - 44, S - 44);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 146, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(S / 2, 54); ctx.lineTo(S - 54, S / 2); ctx.lineTo(S / 2, S - 54); ctx.lineTo(54, S / 2); ctx.closePath();
    ctx.stroke();
  } else {
    // wildflower_meadow
    ctx.fillStyle = '#3b642d';
    ctx.fillRect(0, 0, S, S);
    fillNoise(780, 3, 13, (_, t) => t > 0.5 ? 'rgba(84,132,52,0.44)' : 'rgba(40,76,30,0.44)');
    const flowerCols = ['#f7d968', '#fff5d8', '#b894f5', '#f2a460'];
    for (let i = 0; i < 110; i++) {
      const fx = _hash(i, 5, 808) * S;
      const fy = _hash(i, 6, 808) * S;
      ctx.fillStyle = flowerCols[i % flowerCols.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 2.8 + _hash(i, 7, 808) * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function _getAtlasTexture() {
  if (_atlasTex) return _atlasTex;
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d');
  for (const st of STYLE_LIST) {
    const col = st.idx % 4;
    const row = Math.floor(st.idx / 4);
    _drawTile512(ctx, col * 512, row * 512, st.id);
  }
  _atlasTex = new THREE.CanvasTexture(c);
  _atlasTex.colorSpace = THREE.SRGBColorSpace;
  _atlasTex.flipY = false; // Row 0 = v in [0, 0.5], Row 1 = v in [0.5, 1.0]
  _atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  _atlasTex.magFilter = THREE.LinearFilter;
  _atlasTex.anisotropy = 4;
  _atlasTex.needsUpdate = true;
  return _atlasTex;
}

/** Liefert ein 64x64 Vorschaubild (Data-URL) für die UI-Palette im Wegebau-Editor. */
export function getGroundStyleSwatchDataUrl(styleId) {
  if (_swatchCache.has(styleId)) return _swatchCache.get(styleId);
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const tmp = document.createElement('canvas');
  tmp.width = 512;
  tmp.height = 512;
  _drawTile512(tmp.getContext('2d'), 0, 0, styleId);
  ctx.drawImage(tmp, 0, 0, 512, 512, 0, 0, 64, 64);
  const url = c.toDataURL('image/png');
  _swatchCache.set(styleId, url);
  return url;
}

/**
 * GPU-Shader-Terrain-Overlay für die 8 Spezial-Bodentexturen im Wegebau-Editor.
 * Abtastung in gestochen scharfer 3,4 m Welt-Skalierung (passend zum Hallstein-Pflaster).
 */
export class TerrainPaintOverlay {
  constructor(splat, parentGroup, heightFn = null) {
    this.splat = splat;
    this.minX = splat.minX;
    this.minZ = splat.minZ;
    this.size = splat.size;
    this.res = splat.size > 200 ? 1024 : 512;   // große Gebiete: sonst zerfließen schmale Wege

    this.dataA = new Uint8Array(this.res * this.res * 4);
    this.dataB = new Uint8Array(this.res * this.res * 4);

    this.maskA = new THREE.DataTexture(this.dataA, this.res, this.res, THREE.RGBAFormat);
    this.maskA.minFilter = THREE.LinearFilter;
    this.maskA.magFilter = THREE.LinearFilter;
    this.maskA.flipY = false;
    this.maskA.needsUpdate = true;

    this.maskB = new THREE.DataTexture(this.dataB, this.res, this.res, THREE.RGBAFormat);
    this.maskB.minFilter = THREE.LinearFilter;
    this.maskB.magFilter = THREE.LinearFilter;
    this.maskB.flipY = false;
    this.maskB.needsUpdate = true;

    const segs = heightFn ? 96 : 1;
    const geo = new THREE.PlaneGeometry(this.size, this.size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    geo.translate(this.minX + this.size / 2, 0, this.minZ + this.size / 2);
    if (heightFn) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, heightFn(pos.getX(i), pos.getZ(i)) + 0.025);
      }
      geo.computeVertexNormals();
    } else {
      geo.translate(0, 0.025, 0);
    }

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: _getAtlasTexture() },
        uMaskA: { value: this.maskA },
        uMaskB: { value: this.maskB },
        uMin: { value: new THREE.Vector2(this.minX, this.minZ) },
        uSize: { value: this.size },
        uTileScale: { value: 1.0 / 3.4 }, // 3,4 m pro 512x512 Texturkachel — exakt passend zu Hallstein!
      },
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform sampler2D uMaskA;
        uniform sampler2D uMaskB;
        uniform vec2 uMin;
        uniform float uSize;
        uniform float uTileScale;
        varying vec2 vWorldXZ;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        vec3 sampleCell(float col, float row, vec2 localUv) {
          vec2 uv = (vec2(col, row) + clamp(localUv, 0.003, 0.997)) * vec2(0.25, 0.5);
          return texture2D(uAtlas, uv).rgb;
        }

        void main() {
          vec2 muv = (vWorldXZ - uMin) / uSize;
          vec4 mA = texture2D(uMaskA, muv);
          vec4 mB = texture2D(uMaskB, muv);
          float sum = mA.r + mA.g + mA.b + mA.a + mB.r + mB.g + mB.b + mB.a;
          if (sum < 0.02) discard;

          // Organische Randauflösung per Welt-Noise (keine künstlichen runden Kreise)
          float nEdge = vnoise(vWorldXZ * 0.85) * 0.65 + vnoise(vWorldXZ * 2.4) * 0.35;
          float alpha = smoothstep(0.10, 0.52, sum + (nEdge - 0.5) * 0.28);
          if (alpha < 0.01) discard;

          vec2 luv = fract(vWorldXZ * uTileScale);
          vec3 col = vec3(0.0);
          if (mA.r > 0.005) col += sampleCell(0.0, 0.0, luv) * mA.r;
          if (mA.g > 0.005) col += sampleCell(1.0, 0.0, luv) * mA.g;
          if (mA.b > 0.005) col += sampleCell(2.0, 0.0, luv) * mA.b;
          if (mA.a > 0.005) col += sampleCell(3.0, 0.0, luv) * mA.a;
          if (mB.r > 0.005) col += sampleCell(0.0, 1.0, luv) * mB.r;
          if (mB.g > 0.005) col += sampleCell(1.0, 1.0, luv) * mB.g;
          if (mB.b > 0.005) col += sampleCell(2.0, 1.0, luv) * mB.b;
          if (mB.a > 0.005) col += sampleCell(3.0, 1.0, luv) * mB.a;
          col /= max(sum, 0.001);

          // Dezente großflächige Natur-Schattierung passend zum Hallstein-Terrain
          float bigVar = 0.84 + vnoise(vWorldXZ * 0.09) * 0.28;
          gl_FragColor = vec4(col * bigVar, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'terrain_custom_paint_overlay';
    this.mesh.renderOrder = 1;
    if (parentGroup) parentGroup.add(this.mesh);
  }

  _stamp(x, z, radius, styleIdx) {
    const cx = ((x - this.minX) / this.size) * this.res;
    const cy = ((z - this.minZ) / this.size) * this.res;
    const rPx = Math.max(2, (radius / this.size) * this.res);
    const x0 = Math.max(0, Math.floor(cx - rPx - 1));
    const x1 = Math.min(this.res - 1, Math.ceil(cx + rPx + 1));
    const y0 = Math.max(0, Math.floor(cy - rPx - 1));
    const y1 = Math.min(this.res - 1, Math.ceil(cy + rPx + 1));
    const rSq = rPx * rPx;

    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const dSq = dx * dx + dy * dy;
        if (dSq > rSq) continue;
        const t = Math.sqrt(dSq) / rPx;
        // Weicher Falloff am Rand
        const w = t < 0.55 ? 1.0 : Math.max(0, 1.0 - (t - 0.55) / 0.45);
        const s = w * w * (3 - 2 * w);
        const o = (py * this.res + px) * 4;

        if (styleIdx < 0) {
          // Radieren: alle 8 Kanäle sanft zurücknehmen
          const keep = 1.0 - s * 0.92;
          for (let k = 0; k < 4; k++) {
            this.dataA[o + k] = Math.round(this.dataA[o + k] * keep);
            this.dataB[o + k] = Math.round(this.dataB[o + k] * keep);
          }
        } else {
          // Gewählten Kanal anheben, alle anderen proportional zurücknehmen
          const keep = 1.0 - s * 0.85;
          for (let k = 0; k < 4; k++) {
            this.dataA[o + k] = Math.round(this.dataA[o + k] * keep);
            this.dataB[o + k] = Math.round(this.dataB[o + k] * keep);
          }
          const add = Math.round(s * 255);
          if (styleIdx < 4) {
            this.dataA[o + styleIdx] = Math.min(255, Math.max(this.dataA[o + styleIdx], add));
          } else {
            this.dataB[o + (styleIdx - 4)] = Math.min(255, Math.max(this.dataB[o + (styleIdx - 4)], add));
          }
        }
      }
    }
    this.maskA.needsUpdate = true;
    this.maskB.needsUpdate = true;
  }

  paint(x, z, radius, styleId) {
    const st = GROUND_TILE_STYLES[styleId];
    if (!st) return;
    this._stamp(x, z, radius, st.idx);
  }

  erase(x, z, radius) {
    this._stamp(x, z, radius, -1);
  }

  clear() {
    this.dataA.fill(0);
    this.dataB.fill(0);
    this.maskA.needsUpdate = true;
    this.maskB.needsUpdate = true;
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
    this.maskA?.dispose?.();
    this.maskB?.dispose?.();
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
