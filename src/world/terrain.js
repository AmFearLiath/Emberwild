// Outdoor terrain helpers shared by open areas (Grey Fields, town):
//   SplatPainter  – paints grass/dirt/road weights into a texture (ash = remainder)
//   buildGround   – heightfield mesh with a 4-layer splat shader (albedo + detail normals + roughness)
//   buildGrass    – instanced swaying grass clumps placed from the splat map
//   buildSky      – gradient sky dome with a moon glow (follows the camera)
import * as THREE from 'three';
import { G } from '../core/G.js';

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
    return this.heal[j * this.res + i];
  }

  sample(x, z) {
    const i = Math.floor(this._px(x)), j = Math.floor(this._pz(z));
    if (i < 0 || j < 0 || i >= this.res || j >= this.res) return { grass: 0, dirt: 0, road: 0 };
    const k = (j * this.res + i) * 3;
    return { grass: this.data[k], dirt: this.data[k + 1], road: this.data[k + 2] };
  }

  /** Road dominates dirt dominates grass: normalise so the channels sum ≤ 1. */
  texture() {
    const { res, data } = this;
    const bytes = new Uint8Array(res * res * 4);
    for (let p = 0; p < res * res; p++) {
      let g = data[p * 3], d = data[p * 3 + 1], r = data[p * 3 + 2];
      d = Math.min(d, 1 - r); g = Math.min(g, 1 - r - d);
      bytes[p * 4] = Math.max(0, g) * 255; bytes[p * 4 + 1] = Math.max(0, d) * 255; bytes[p * 4 + 2] = r * 255; bytes[p * 4 + 3] = this.heal[p] * 255;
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
  updateTexture() {
    if (!this._texture) return this.texture();
    const { res, data } = this;
    const bytes = this._texture.image.data;
    for (let p = 0; p < res * res; p++) {
      let g = data[p * 3], d = data[p * 3 + 1], r = data[p * 3 + 2];
      d = Math.min(d, 1 - r); g = Math.min(g, 1 - r - d);
      bytes[p * 4] = Math.max(0, g) * 255;
      bytes[p * 4 + 1] = Math.max(0, d) * 255;
      bytes[p * 4 + 2] = r * 255;
      bytes[p * 4 + 3] = this.heal[p] * 255;
    }
    this._texture.needsUpdate = true;
    return this._texture;
  }
}

/**
 * Heightfield ground with the splat shader.
 * opts: {minX, minZ, size, segments, height(x,z) → y, splat: SplatPainter, tile (m per texture repeat)}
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
    uAsh: { value: A.tex('groundAsh') }, uGrass: { value: A.tex('groundGrass') },
    uDirt: { value: A.tex('groundDirt') }, uRoad: { value: A.tex('groundRoad') },
    uRoadN: { value: A.tex('groundRoadNormal') }, uDetailN: { value: A.tex('detailNormal') },
    uNoise: { value: A.tex('noise') },
    uTile: { value: 1 / (opts.tile ?? 4) },
    // Heilwelle: (x, z, Radius, Breite der Front); Radius < 0 = keine Welle
    uHealWave: { value: new THREE.Vector4(0, 0, -1, 6) },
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
        vec4 gW;`)
      .replace('#include <map_fragment>', `
        vec2 wxz = vGWorld.xz;
        vec4 spA = texture2D(uSplat, (wxz - uSplatMin) / uSplatSize);
        vec3 sp = spA.rgb;
        float nA = texture2D(uNoise, wxz * 0.071).r;
        float nB = texture2D(uNoise, wxz * 0.23 + 0.37).r;
        // Erholung: gespeicherter Wert (Alpha) oder die laufende Heilwelle mit ausgefranster Front
        float vit = spA.a;
        if (uHealWave.z >= 0.0) {
          float dw = length(wxz - uHealWave.xy) + (nA - 0.5) * 9.0 + (nB - 0.5) * 3.0;
          vit = max(vit, 1.0 - smoothstep(uHealWave.z - uHealWave.w, uHealWave.z, dw));
        }
        // break up splat edges with noise (height-blend style)
        vec3 hb = sp + (vec3(nA, nB, nA * 0.5 + nB * 0.5) - 0.5) * vec3(0.55, 0.55, 0.32);
        hb = clamp((hb - 0.25) * 2.2, 0.0, 1.0) * step(0.02, sp);
        float wear = smoothstep(0.42, 0.78, texture2D(uNoise, wxz * 0.13 + 0.71).r);
        float wR = hb.b * (1.0 - wear * 0.55), wD = max(hb.g, wear * hb.b * 0.8) * (1.0 - wR), wG = hb.r * (1.0 - wR - wD);
        float wA = max(0.0, 1.0 - wR - wD - wG);
        // erholter Boden: Asche wird Gras, Erde grünt zum Teil zu; Wege (wR) bleiben unberührt
        float vg = vit * smoothstep(0.15, 0.85, vit + (nB - 0.5) * 0.5);
        float toG = wA * vg + wD * vg * 0.55;
        wG += toG; wA -= wA * vg; wD -= wD * vg * 0.55;
        vec2 tuv = wxz * uTile;
        vec2 tuv2 = wxz * uTile * 0.37 + vec2(0.31, 0.17);
        vec3 cA = mix(texture2D(uAsh, tuv).rgb, texture2D(uAsh, tuv2).rgb, 0.35) * uTints[0];
        vec3 cG = mix(texture2D(uGrass, tuv).rgb, texture2D(uGrass, tuv2).rgb, 0.3) * uTints[1];
        cG *= mix(vec3(1.0), vec3(0.92, 1.16, 0.84) * (0.95 + nA * 0.2), vg);   // satteres, lebendiges Grün
        vec3 cD = texture2D(uDirt, tuv).rgb * uTints[2];
        vec3 cR = texture2D(uRoad, tuv * 0.9).rgb * uTints[3];
        vec3 gcol = cA * wA + cG * wG + cD * wD + cR * wR;
        float big = texture2D(uNoise, wxz * 0.011).r;
        gcol *= 0.78 + big * 0.44;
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
  mesh.name = 'ground';
  mesh.userData.groundUniforms = uniforms;
  splat.groundUniforms = uniforms;
  splat._groundMesh = mesh;
  splat._heightFn = opts.height || null;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}

/** Instanced grass clumps. opts: {count, rng, accept(x,z) → 0..1 density, bounds{minX,minZ,maxX,maxZ}, color, tip} */
export function buildGrass(opts) {
  const { rng, bounds } = opts;
  // clump of 6 blades (two triangles each, tapered)
  const pos = [], col = [], nrm = [];
  const base = new THREE.Color(opts.color ?? 0x2a2c1e), tip = new THREE.Color(opts.tip ?? 0x8a8466);
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + rng.range(-0.4, 0.4);
    const r = rng.range(0.02, 0.16);
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = rng.range(0.32, 0.62);
    const lean = rng.range(0.08, 0.25);
    const tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    const w = 0.035;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const v = [[bx - px, 0, bz - pz], [bx + px, 0, bz + pz], [tx, h, tz], [bx + px, 0, bz + pz], [bx - px, 0, bz - pz], [tx, h, tz]];
    for (const p of v) {
      pos.push(...p);
      const c = p[1] > 0 ? tip : base;
      col.push(c.r, c.g, c.b);
      nrm.push(0, 1, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  const timeU = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWindTime = timeU;
    // thin blades: keep the up-facing normal on both sides (no back-face flip → no black blades)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float sway = sin(uWindTime * 1.6 + ip.x * 0.35 + ip.z * 0.21) * 0.6 + sin(uWindTime * 3.1 + ip.x * 1.3) * 0.25;
          transformed.x += sway * 0.11 * position.y * 2.0;
          transformed.z += sway * 0.05 * position.y * 2.0;
        }`);
  };
  const n = opts.count;
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const c = new THREE.Color();
  let placed = 0, tries = 0;
  while (placed < n && tries < n * 12) {
    tries++;
    const x = rng.range(bounds.minX, bounds.maxX), z = rng.range(bounds.minZ, bounds.maxZ);
    const d = opts.accept(x, z);
    if (d <= 0 || rng.next() > d) continue;
    const sc = rng.range(0.7, 1.35) * (0.7 + d * 0.5);
    m.compose(p.set(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng.range(0, Math.PI * 2)), s.set(sc, sc * rng.range(0.8, 1.3), sc));
    mesh.setMatrixAt(placed, m);
    const tone = rng.range(0.7, 1.15);
    mesh.setColorAt(placed, c.setRGB(tone, tone * rng.range(0.95, 1.05), tone * 0.95));
    placed++;
  }
  mesh.count = placed;
  mesh.userData.total = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  mesh.name = 'grass';
  mesh.userData.update = (realDt) => { timeU.value += realDt; };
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
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uHorizon, uZenith, uMoonDir, uMoonColor;
      uniform sampler2D uNoise;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(uHorizon, uZenith, pow(h, 0.55));
        float m = max(dot(d, uMoonDir), 0.0);
        c += uMoonColor * (pow(m, 1400.0) * 5.0 + pow(m, 60.0) * 0.07 + pow(m, 8.0) * 0.035);
        // drifting cloud bands
        vec2 uv = d.xz / (d.y + 0.25);
        float cl = texture2D(uNoise, uv * 0.18).r * 0.6 + texture2D(uNoise, uv * 0.5 + 0.3).r * 0.4;
        c = mix(c, uHorizon * 1.15, smoothstep(0.45, 0.85, cl) * 0.5 * (1.0 - h * 0.5));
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
