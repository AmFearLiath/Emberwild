// Outdoor terrain helpers shared by open areas (Grey Fields, town):
//   SplatPainter  – paints grass/dirt/road weights into a texture (ash = remainder)
//   buildGround   – heightfield mesh with a 4-layer splat shader (albedo + detail normals + roughness)
//                   and the meadow on top of it (world/meadow.js)
//   buildSky      – gradient sky dome with a moon glow (follows the camera)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { WIND } from '../render/foliage.js';
import { MEADOW_GLSL, meadowUniforms, buildMeadow } from './meadow.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export { smooth as smoothstep };

/** Seeded 2D value-noise FBM: returns f(x, z, octaves=4) → 0..1. */
export function makeNoise2D(rng) {
  const N = 256, perm = new Uint8Array(N * 2), val = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = rng.next(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const lat = (i, j) => val[perm[(perm[i & 255] + j) & 255]];
  const n1 = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = lat(i, j), b = lat(i + 1, j), c = lat(i, j + 1), d = lat(i + 1, j + 1);
    return (a + (b - a) * sx) * (1 - sz) + (c + (d - c) * sx) * sz;
  };
  return (x, z, oct = 4) => {
    let s = 0, amp = 1, f = 1, norm = 0;
    for (let o = 0; o < oct; o++) { s += n1(x * f + o * 17.3, z * f - o * 9.1) * amp; norm += amp; amp *= 0.5; f *= 2; }
    return s / norm;
  };
}

/** Signed distance from a point to a closed polygon [{x,z}] (negative inside). */
export function polygonSDF(pts, x, z) {
  let d = Infinity, inside = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const pa = pts[a], pb = pts[b];
    const sx = pb.x - pa.x, sz = pb.z - pa.z, l2 = sx * sx + sz * sz || 1e-6;
    let t = ((x - pa.x) * sx + (z - pa.z) * sz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    d = Math.min(d, Math.hypot(pa.x + sx * t - x, pa.z + sz * t - z));
    if ((pa.z > z) !== (pb.z > z) && x < (sx * (z - pa.z)) / (sz || 1e-9) + pa.x) inside = !inside;
  }
  return inside ? -d : d;
}

export class SplatPainter {
  /** res: texture size; covers [minX, minX+size] × [minZ, minZ+size] */
  constructor(res, minX, minZ, size) {
    this.res = res; this.minX = minX; this.minZ = minZ; this.size = size;
    this.data = new Float32Array(res * res * 3); // grass, dirt, road
    this.heal = new Float32Array(res * res);     // Erholung des Bodens (geläuterte Schreine), Alpha der Textur
    this.bare = new Float32Array(res * res);     // vom Spieler freigelegter Boden (Erde, Asche): hier wächst nichts zu
    this.pxPerM = res / size;
  }

  _px(x) { return (x - this.minX) * this.pxPerM; }
  _pz(z) { return (z - this.minZ) * this.pxPerM; }

  /** Fill a channel from a function f(x, z) → 0..1 (max-blend). */
  fill(ch, f) {
    const { res, data } = this;
    for (let j = 0; j < res; j++) {
      const z = this.minZ + (j + 0.5) / this.pxPerM;
      for (let i = 0; i < res; i++) {
        const x = this.minX + (i + 0.5) / this.pxPerM;
        const k = (j * res + i) * 3 + ch;
        data[k] = Math.max(data[k], f(x, z));
      }
    }
  }

  /** Soft circle into channel (mode 'max' or 'sub' to erase). */
  circle(ch, x, z, r, strength = 1, soft = 0.4, mode = 'max') {
    const { res, data } = this;
    const i0 = Math.max(0, Math.floor(this._px(x - r))), i1 = Math.min(res - 1, Math.ceil(this._px(x + r)));
    const j0 = Math.max(0, Math.floor(this._pz(z - r))), j1 = Math.min(res - 1, Math.ceil(this._pz(z + r)));
    for (let j = j0; j <= j1; j++) {
      const wz = this.minZ + (j + 0.5) / this.pxPerM;
      for (let i = i0; i <= i1; i++) {
        const wx = this.minX + (i + 0.5) / this.pxPerM;
        const d = Math.hypot(wx - x, wz - z) / r;
        if (d > 1) continue;
        const v = strength * (1 - smooth(1 - soft, 1, d));
        const k = (j * res + i) * 3 + ch;
        data[k] = mode === 'sub' ? Math.max(0, data[k] - v) : Math.max(data[k], v);
      }
    }
  }

  /** Freigelegten Boden eintragen (mode 'max') oder wieder zuwachsen lassen ('sub'). */
  bareCircle(x, z, r, soft = 0.4, mode = 'max') {
    const { res, bare } = this;
    const i0 = Math.max(0, Math.floor(this._px(x - r))), i1 = Math.min(res - 1, Math.ceil(this._px(x + r)));
    const j0 = Math.max(0, Math.floor(this._pz(z - r))), j1 = Math.min(res - 1, Math.ceil(this._pz(z + r)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(this.minX + (i + 0.5) / this.pxPerM - x, this.minZ + (j + 0.5) / this.pxPerM - z) / r;
      if (d > 1) continue;
      const v = 1 - smooth(1 - soft, 1, d), k = j * res + i;
      bare[k] = mode === 'sub' ? Math.max(0, bare[k] - v) : Math.max(bare[k], v);
    }
  }

  /** Bodenzustand merken / zurückholen (Rückgängig im Wege-Editor). */
  snapshot() { return { data: this.data.slice(), bare: this.bare.slice() }; }
  restore(s) { this.data.set(s.data); this.bare.set(s.bare); this.updateTexture(); }

  /** Zustand ohne selbst angelegte Wege merken: ein anderer Held betritt dasselbe Gebiet mit eigenen Wegen. */
  keepPristine() { this._pristine = this.data.slice(); }
  toPristine() { if (this._pristine) { this.data.set(this._pristine); this.bare.fill(0); } }

  /** Polyline with width (metres) into channel; soft edge in metres. */
  polyline(ch, pts, width, soft = 1, strength = 1) {
    const { res, data } = this;
    const hw = width / 2;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      const minx = Math.min(a.x, b.x) - hw - soft, maxx = Math.max(a.x, b.x) + hw + soft;
      const minz = Math.min(a.z, b.z) - hw - soft, maxz = Math.max(a.z, b.z) + hw + soft;
      const i0 = Math.max(0, Math.floor(this._px(minx))), i1 = Math.min(res - 1, Math.ceil(this._px(maxx)));
      const j0 = Math.max(0, Math.floor(this._pz(minz))), j1 = Math.min(res - 1, Math.ceil(this._pz(maxz)));
      const sx = b.x - a.x, sz = b.z - a.z, l2 = sx * sx + sz * sz || 1e-6;
      for (let j = j0; j <= j1; j++) {
        const wz = this.minZ + (j + 0.5) / this.pxPerM;
        for (let i = i0; i <= i1; i++) {
          const wx = this.minX + (i + 0.5) / this.pxPerM;
          let t = ((wx - a.x) * sx + (wz - a.z) * sz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const d = Math.hypot(a.x + sx * t - wx, a.z + sz * t - wz);
          const v = strength * (1 - smooth(hw - soft * 0.5, hw + soft * 0.5, d));
          if (v <= 0) continue;
          const k = (j * res + i) * 3 + ch;
          if (v > data[k]) data[k] = v;
        }
      }
    }
  }

  /** Sample weights at a world point → {grass, dirt, road}. */
  /** Erholten Boden eintragen (weiche Kreisfläche, max-blend); danach updateTexture(). */
  healCircle(x, z, r, soft = 0.35) {
    const { res, heal } = this;
    const i0 = Math.max(0, Math.floor(this._px(x - r))), i1 = Math.min(res - 1, Math.ceil(this._px(x + r)));
    const j0 = Math.max(0, Math.floor(this._pz(z - r))), j1 = Math.min(res - 1, Math.ceil(this._pz(z + r)));
    for (let j = j0; j <= j1; j++) {
      const wz = this.minZ + (j + 0.5) / this.pxPerM;
      for (let i = i0; i <= i1; i++) {
        const wx = this.minX + (i + 0.5) / this.pxPerM;
        const d = Math.hypot(wx - x, wz - z) / r;
        if (d > 1) continue;
        const k = j * res + i;
        heal[k] = Math.max(heal[k], 1 - smooth(1 - soft, 1, d));
      }
    }
  }

  /** Erholung des Bodens an einem Punkt (0..1). */
  healAt(x, z) {
    const i = Math.floor(this._px(x)), j = Math.floor(this._pz(z));
    if (i < 0 || j < 0 || i >= this.res || j >= this.res) return 0;
    return this.heal[j * this.res + i] * (1 - this.bare[j * this.res + i]);
  }

  sample(x, z) {
    const i = Math.floor(this._px(x)), j = Math.floor(this._pz(z));
    if (i < 0 || j < 0 || i >= this.res || j >= this.res) return { grass: 0, dirt: 0, road: 0 };
    const k = (j * this.res + i) * 3;
    return { grass: this.data[k], dirt: this.data[k + 1], road: this.data[k + 2] };
  }

  /** Selbst verlegte Beläge (eigenes Bodenmuster über der Karte): dort wächst kein Gras. Textur für die Wiese. */
  cutTexture() {
    if (!this._cut) {
      const r = this._cutRes = Math.min(1024, this.res * (this.size / this.res > 0.4 ? 4 : 1));
      const t = this._cut = new THREE.DataTexture(new Uint8Array(r * r), r, r, THREE.RedFormat);
      t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
      t.addEventListener('dispose', () => { if (this._cut === t) this._cut = null; });
    }
    return this._cut;
  }

  /** Pinselstriche [{x, z, radius, type}] der Reihe nach eintragen; area {x, z, r}: nur der zuletzt gemalte Strich. */
  cutStrokes(list, area = null) {
    const t = this.cutTexture(), r = this._cutRes, A = t.image.data, k = r / this.size;
    if (!area) A.fill(0);
    for (const s of area ? list.slice(-1) : list) {
      const grows = s.type === 'grass' || s.type === 'wildflower_meadow', rad = (s.radius || 2.5) * 0.95;
      const cx = (s.x - this.minX) * k - 0.5, cz = (s.z - this.minZ) * k - 0.5, rp = rad * k;
      for (let j = Math.max(0, Math.floor(cz - rp)); j <= Math.min(r - 1, Math.ceil(cz + rp)); j++) for (let i = Math.max(0, Math.floor(cx - rp)); i <= Math.min(r - 1, Math.ceil(cx + rp)); i++) {
        const d = Math.hypot(i - cx, j - cz) / rp;
        if (d > 1) continue;
        const v = (1 - smooth(0.78, 1, d)) * 255, o = j * r + i;
        A[o] = grows ? Math.min(A[o], 255 - v) : Math.max(A[o], v);
      }
    }
    t.needsUpdate = true;
  }

  /** Alpha der Textur: 0,5 = unberührt, 1 = geläutert, 0 = vom Spieler freigelegt. */
  _alpha(p) { return (0.5 + this.heal[p] * (1 - this.bare[p]) * 0.5 - this.bare[p] * 0.5) * 255; }

  /** Road dominates dirt dominates grass: normalise so the channels sum ≤ 1. */
  texture() {
    const { res, data } = this;
    const bytes = new Uint8Array(res * res * 4);
    for (let p = 0; p < res * res; p++) {
      let g = data[p * 3], d = data[p * 3 + 1], r = data[p * 3 + 2];
      d = Math.min(d, 1 - r); g = Math.min(g, 1 - r - d);
      bytes[p * 4] = Math.max(0, g) * 255; bytes[p * 4 + 1] = Math.max(0, d) * 255; bytes[p * 4 + 2] = r * 255; bytes[p * 4 + 3] = this._alpha(p);
    }
    const t = new THREE.DataTexture(bytes, res, res, THREE.RGBAFormat);
    t.colorSpace = THREE.NoColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    this._texture = t;
    return t;
  }

  /** Update existing GPU texture in-place for real-time 60 FPS ground painting. */
  updateTexture(area = null) {
    if (!this._texture) return this.texture();
    const { res, data } = this;
    // beim Malen nur den berührten Ausschnitt umrechnen ({x, z, r})
    const j0 = area ? Math.max(0, Math.floor(this._pz(area.z - area.r)) - 1) : 0, j1 = area ? Math.min(res, Math.ceil(this._pz(area.z + area.r)) + 2) : res;
    const bytes = this._texture.image.data;
    for (let p = j0 * res; p < j1 * res; p++) {
      let g = data[p * 3], d = data[p * 3 + 1], r = data[p * 3 + 2];
      d = Math.min(d, 1 - r); g = Math.min(g, 1 - r - d);
      bytes[p * 4] = Math.max(0, g) * 255;
      bytes[p * 4 + 1] = Math.max(0, d) * 255;
      bytes[p * 4 + 2] = r * 255;
      bytes[p * 4 + 3] = this._alpha(p);
    }
    this._texture.needsUpdate = true;
    return this._texture;
  }
}

/**
 * Heightfield ground with the splat shader.
 * opts: {minX, minZ, size, segments, height(x,z) → y, splat: SplatPainter, tile (m per texture repeat), hilly (height
 *        ist nicht überall 0), meadow: Farben und Wuchs der Wiese (MEADOW in meadow.js) oder false}
 */
export function buildGround(opts) {
  const { minX, minZ, size, segments = 160, splat } = opts;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  geo.translate(minX + size / 2, 0, minZ + size / 2);
  const pos = geo.attributes.position;
  if (opts.height) {
    for (let i = 0; i < pos.count; i++) pos.setY(i, opts.height(pos.getX(i), pos.getZ(i)));
    geo.computeVertexNormals();
  }
  const A = G.assets;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const uniforms = {
    uSplat: { value: splat.texture() },
    uSplatMin: { value: new THREE.Vector2(splat.minX, splat.minZ) },
    uSplatSize: { value: splat.size },
    uAsh: { value: A.tex('groundAsh') }, uGrass: { value: A.tex('meadowGround') },
    uDirt: { value: A.tex('groundDirt') }, uRoad: { value: A.tex('groundRoad') },
    uRoadN: { value: A.tex('groundRoadNormal') }, uDetailN: { value: A.tex('detailNormal') },
    uNoise: { value: A.tex('noise') },
    uTile: { value: 1 / (opts.tile ?? 4) },
    // Heilwelle: (x, z, Radius, Breite der Front); Radius < 0 = keine Welle
    uHealWave: { value: new THREE.Vector4(0, 0, -1, 6) },
    ...meadowUniforms(opts.meadow || { cover: 0 }),
    uTints: { value: [new THREE.Color(opts.tints?.ash ?? 0xffffff), new THREE.Color(opts.tints?.grass ?? 0xffffff), new THREE.Color(opts.tints?.dirt ?? 0xffffff), new THREE.Color(opts.tints?.road ?? 0xffffff)] },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGWorld;
        uniform sampler2D uSplat, uAsh, uGrass, uDirt, uRoad, uRoadN, uDetailN, uNoise;
        uniform vec2 uSplatMin; uniform float uSplatSize, uTile; uniform vec3 uTints[4]; uniform vec4 uHealWave;
        ${MEADOW_GLSL}
        vec4 gW;`)
      .replace('#include <map_fragment>', `
        vec2 wxz = vGWorld.xz;
        vec4 spA = texture2D(uSplat, (wxz - uSplatMin) / uSplatSize);
        float nA = texture2D(uNoise, wxz * 0.071).r;
        float nB = texture2D(uNoise, wxz * 0.23 + 0.37).r;
        float wear = smoothstep(0.42, 0.78, texture2D(uNoise, wxz * 0.13 + 0.71).r);
        float big = texture2D(uNoise, wxz * 0.011).r;
        float vit; vec4 gw4 = mdGround(wxz, spA, nA, nB, wear, vit);
        float wA = gw4.x, wG = gw4.y, wD = gw4.z, wR = gw4.w;
        vec2 tuv = wxz * uTile;
        vec2 tuv2 = wxz * uTile * 0.37 + vec2(0.31, 0.17);
        vec3 cA = mix(texture2D(uAsh, tuv).rgb, texture2D(uAsh, tuv2).rgb, 0.35) * uTints[0];
        // unter den Halmen dunkler Wurzelgrund, jenseits ihrer Reichweite die Farbe der fertigen Wiese
        vec3 gt = mix(texture2D(uGrass, tuv).rgb, texture2D(uGrass, tuv2).rgb, 0.35);
        float mdFar = uMdRange > 0.0 ? smoothstep(uMdRange * 0.25, uMdRange * 0.9, length(vGWorld - cameraPosition)) : 1.0;
        vec3 mTip = mdTip(vit, big, nA);
        vec3 cG = mix(mix(mdRoot(vit), mTip, mix(0.54, 0.4, vit)) * (0.36 + gt.g * 1.55), mix(mdRoot(vit), mTip, 0.55) * (0.45 + gt.g * 1.3), mdFar);
        vec3 cD = texture2D(uDirt, tuv).rgb * uTints[2];
        vec3 cR = texture2D(uRoad, tuv * 0.9).rgb * uTints[3];
        vec3 gcol = cA * wA + cG * wG + cD * wD + cR * wR;
        gcol *= mix(0.78 + big * 0.44, 1.0, wG);
        diffuseColor.rgb *= gcol;
        gW = vec4(wA, wG, wD, wR);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.62 + (1.0 - texture2D(uRoad, tuv * 0.9).r) * 0.25, gW.w);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 nd = texture2D(uDetailN, tuv * 0.8).xyz * 2.0 - 1.0;
          vec3 nr = texture2D(uRoadN, tuv * 0.9).xyz * 2.0 - 1.0;
          vec3 nm = normalize(mix(nd * vec3(0.55, 0.55, 1.0), nr * vec3(1.2, 1.2, 1.0), gW.w));
          vec3 pert = (viewMatrix * vec4(nm.x, 0.0, -nm.y, 0.0)).xyz;
          normal = normalize(normal + pert);
        }`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 0.5;   // nach allem anderen Festen: verdeckter Boden wird gar nicht erst gerechnet
  mesh.name = 'ground';
  mesh.userData.groundUniforms = uniforms;
  splat.groundUniforms = uniforms;
  splat._groundMesh = mesh;
  splat._heightFn = opts.height || null;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  if (opts.meadow !== false) mesh.add(buildMeadow(mesh, splat, { minX, minZ, size, segments, hilly: !!opts.hilly }));
  return mesh;
}

/** Gradient sky dome with moon glow; follows the camera. opts: {horizon, zenith, moonDir:[x,y,z], moonColor} */
export function buildSky(opts) {
  const geo = new THREE.SphereGeometry(140, 32, 16);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uHorizon: { value: new THREE.Color(opts.horizon) },
      uZenith: { value: new THREE.Color(opts.zenith) },
      uMoonDir: { value: new THREE.Vector3(...opts.moonDir).normalize() },
      uMoonColor: { value: new THREE.Color(opts.moonColor ?? 0xdfe8ff) },
      uNoise: { value: G.assets.tex('noise') },
      uTime: WIND.time,
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uHorizon, uZenith, uMoonDir, uMoonColor;
      uniform sampler2D uNoise; uniform float uTime;
      varying vec3 vDir;
      // Wolkendichte auf einer Ebene über dem Tal: große Felder, darin Ballen, am Rand ausgefranst
      float cloud(vec2 p) {
        vec2 w = vec2(uTime * 0.0011, uTime * 0.0006);
        float a = texture2D(uNoise, p * 0.045 + w).r, b = texture2D(uNoise, p * 0.13 + w * 1.7 + 0.31).r;
        float e = texture2D(uNoise, p * 0.41 + w * 2.6 + 0.67).r, f = texture2D(uNoise, p * 1.1 + w * 4.0).r;
        return a * 0.5 + b * 0.28 + e * 0.15 + f * 0.07;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(uHorizon, uZenith, pow(h, 0.5));
        float m = max(dot(d, uMoonDir), 0.0);
        float dark = 1.0 - smoothstep(0.02, 0.16, dot(uZenith, vec3(0.3, 0.5, 0.2)));
        // Sterne in klaren Nächten
        if (dark > 0.01 && d.y > 0.02) {
          vec2 sp = d.xz / (d.y + 0.35) * 46.0, id = floor(sp), q = fract(sp) - 0.5;
          float r1 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), r2 = fract(r1 * 91.7), r3 = fract(r1 * 417.3);
          float st = smoothstep(0.10, 0.0, length(q - (vec2(r2, r3) - 0.5) * 0.6)) * step(0.86, r1);
          c += vec3(0.75, 0.82, 1.0) * st * dark * (0.35 + 0.65 * r2) * (0.75 + 0.25 * sin(uTime * (1.0 + r3 * 3.0) + r1 * 60.0)) * smoothstep(0.02, 0.3, d.y);
        }
        vec3 glow = uMoonColor * (pow(m, 1400.0) * 5.0 + pow(m, 60.0) * 0.09 + pow(m, 8.0) * (0.05 - dark * 0.03));
        c += glow;
        // Wolken: zur Sonne hin hell, auf der abgewandten Seite und in der Mitte schattig
        vec2 uv = d.xz / (d.y + 0.16) * 1.7;
        float n = cloud(uv), cov = smoothstep(0.47, 0.64, n);
        float lit = clamp(0.5 + (n - cloud(uv + normalize(uMoonDir.xz + 1e-4) * 0.42)) * 5.0, 0.0, 1.0);
        vec3 shade = mix(uHorizon, uZenith, 0.35) * 0.92, sun = uHorizon * 1.3 + uMoonColor * (0.05 + pow(m, 5.0) * 0.28) * (1.0 - dark * 0.8);
        vec3 cc = mix(shade, sun, lit * (1.0 - 0.35 * smoothstep(0.6, 0.78, n)));
        c = mix(c, cc, cov * 0.88 * smoothstep(0.015, 0.2, d.y));
        c = mix(uHorizon, c, smoothstep(-0.01, 0.12, d.y) * 0.94 + 0.06);   // Dunst über dem Horizont
        if (d.y < 0.0) c = uHorizon;
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  mesh.name = 'sky';
  mesh.onBeforeRender = (renderer, scene, camera) => { mesh.position.copy(camera.position); mesh.updateMatrixWorld(); };
  return mesh;
}
