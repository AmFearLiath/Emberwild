// Pooled instanced particle system for bursts (additive + alpha pools), CPU-simulated, GPU-billboarded with
// procedural shapes (soft dot, droplet, spark streak, smoke puff, shard, star, bubble ring, flame tongue, wisp),
// optional velocity stretch, orbit/swirl, floor bounce or stick (+ landing decals), flicker.
// Both pools are allocated once at the High size; the quality preset only sets a shared soft budget, so a
// preset switch never reallocates buffers or creates materials (no recompiles).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, fxBudget, linColor, quadGeometry, dynAttr, uploadRange } from './common.js';
import { BURST_PRESETS } from './presets.js';
import { groundY } from '../../world/ground.js';

export const SHAPES = { dot: 0, drop: 1, spark: 2, smoke: 3, shard: 4, star: 5, ring: 6, flame: 7, wisp: 8 };

const VERT = /* glsl */`
  attribute vec3 iPos;
  attribute vec4 iColor;
  attribute vec4 iSize;   // size, rotation, hardness, shape
  attribute vec4 iVel;    // velocity xyz, stretch
  varying vec4 vColor;
  varying vec2 vUv;
  varying float vHard;
  varying float vShape;
  varying float vSeed;
  varying float vGroundY;
  ${FOG_VERT}
  void main() {
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    vec2 corner = position.xy;
    float s = iSize.x;
    vec2 off;
    if (iVel.w > 0.0) {
      vec3 vv = (modelViewMatrix * vec4(iVel.xyz, 0.0)).xyz;
      float len = length(vv.xy);
      vec2 dir = len > 1e-4 ? vv.xy / len : vec2(0.0, 1.0);
      vec2 perp = vec2(dir.y, -dir.x);   // (x, y) → (perp, dir) must keep the winding (a mirror is back-face culled)
      off = dir * corner.y * s * (1.0 + len * iVel.w * 4.0) + perp * corner.x * s;
    } else {
      float c = cos(iSize.y), sn = sin(iSize.y);
      off = vec2(c * corner.x - sn * corner.y, sn * corner.x + c * corner.y) * s;
    }
    mv.xy += off;
    // world height of this corner (view → world: the view rotation is orthonormal) for the soft ground fade of smoke
    vGroundY = (modelMatrix * vec4(iPos, 1.0)).y + (transpose(mat3(viewMatrix)) * vec3(off, 0.0)).y;
    gl_Position = projectionMatrix * mv;
    vUv = uv;
    vColor = iColor;
    vHard = iSize.z;
    vShape = iSize.w;
    vSeed = fract(iSize.y * 0.159 + iPos.x * 0.37);
    vFog = fxFog(-mv.z);
  }`;

// shape(): returns alpha mask; adjusts colour by reference (highlights, hot cores, facets)
const FRAG_COMMON = /* glsl */`
  uniform sampler2D uNoise;
  varying vec4 vColor;
  varying vec2 vUv;
  varying float vHard;
  varying float vShape;
  varying float vSeed;
  varying float vGroundY;
  ${FOG_FRAG}
  float ph(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float pn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(ph(i), ph(i + vec2(1.0, 0.0)), f.x), mix(ph(i + vec2(0.0, 1.0)), ph(i + vec2(1.0, 1.0)), f.x), f.y); }
  float shapeMask(vec2 p, inout vec3 c) {
    float d = length(p);
    int sh = int(vShape + 0.5);
    if (sh == 1) {                       // droplet: hard round blob with a wet highlight
      float a = smoothstep(1.0, 0.72, d);
      c *= 0.8 + 0.7 * smoothstep(0.55, 0.0, length(p - vec2(-0.3, 0.35)));
      return a;
    } else if (sh == 2) {                // spark streak: thin bright line with a hot core
      float a = (1.0 - smoothstep(0.0, 1.0, abs(p.x))) * (1.0 - smoothstep(0.55, 1.0, abs(p.y)));
      c += vec3(1.0, 0.95, 0.85) * exp(-p.x * p.x * 9.0) * 0.6 * length(c);
      return a * a;
    } else if (sh == 3) {                // smoke puff: noisy soft cloud, lit from above
      vec2 q = p * 1.35 + vSeed * 17.0;
      // tileable fbm texture (2 taps) instead of ALU noise: smoke is the biggest overdraw in heavy fights
      float n = texture2D(uNoise, q * 0.21).r * 0.62 + texture2D(uNoise, q * 0.47 + 0.37).r * 0.38;
      n = clamp((n - 0.5) * 1.7 + 0.5, 0.0, 1.0);
      float a = smoothstep(1.0, 0.2, d + (n - 0.5) * 1.15);
      c *= 0.55 + 0.75 * n * (0.55 + 0.45 * p.y);
      // soft particles (cheap): fade out where the billboard dips into the ground instead of a hard horizontal cut
      a *= smoothstep(-0.02, 0.45, vGroundY);
      return a;
    } else if (sh == 4) {                // shard: elongated faceted diamond
      vec2 q = abs(p);
      float e = q.x * 2.1 + q.y;
      float a = 1.0 - smoothstep(0.86, 1.0, e);
      c *= p.x > 0.0 ? 1.3 : 0.62;
      c += vec3(0.6) * smoothstep(0.7, 0.95, e) * a * length(c) * 0.5;
      return a;
    } else if (sh == 5) {                // star twinkle: 4 rays + core
      vec2 q = abs(p);
      float rays = max(exp(-q.x * 14.0) * (1.0 - q.y), exp(-q.y * 14.0) * (1.0 - q.x));
      float core = exp(-d * d * 10.0);
      return clamp(rays * 1.2 + core, 0.0, 1.0) * (1.0 - smoothstep(0.92, 1.0, d));
    } else if (sh == 6) {                // bubble ring with a highlight
      float ring = smoothstep(0.2, 0.0, abs(d - 0.72));
      float hl = smoothstep(0.28, 0.0, length(p - vec2(-0.32, 0.34)));
      float fill = smoothstep(0.75, 0.3, d) * 0.18;
      c *= 1.0 + hl * 1.2;
      return clamp(ring + hl * 0.9 + fill, 0.0, 1.0);
    } else if (sh == 7) {                // flame tongue (screen-upright), hot core near the base
      float y = p.y * 0.5 + 0.5;
      // rounded base, licking tip: width grows over the bottom third, then tapers to a wobbling point
      float w = 0.9 * sqrt(max(0.0, 1.0 - y)) * sqrt(clamp(y * 3.2, 0.0, 1.0));
      float x = p.x + (pn(vec2(p.y * 2.2 - vSeed * 9.0, vSeed * 13.0)) - 0.5) * 0.5 * y;
      float a = 1.0 - smoothstep(w * 0.25, w, abs(x));
      float core = (1.0 - smoothstep(0.0, w * 0.55, abs(x))) * (1.0 - y) * smoothstep(0.05, 0.3, y);
      c = mix(c, vec3(1.0, 0.7, 0.3) * length(c) * 0.8, core * 0.35) * (1.0 - 0.35 * y);
      return a;
    } else if (sh == 8) {                // wisp: soft elongated with a brighter head
      float a = pow(clamp(1.0 - d, 0.0, 1.0), 1.4);
      c *= 0.8 + 0.5 * smoothstep(0.0, 0.8, p.y);
      return a;
    }
    // soft dot
    return pow(clamp(1.0 - d, 0.0, 1.0), max(0.3, 1.6 / vHard));
  }`;

const FRAG_ADD = /* glsl */`
  ${FRAG_COMMON}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    vec3 c = vColor.rgb;
    float a = shapeMask(p, c) * vColor.a;
    if (a < 0.002) discard;
    gl_FragColor = vec4(c * (1.0 - vFog) * a, a);
  }`;

const FRAG_ALPHA = /* glsl */`
  ${FRAG_COMMON}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    vec3 c = vColor.rgb;
    float a;
    if (vShape < 0.5) {
      float d = length(p);
      a = vHard > 2.5 ? smoothstep(1.0, 0.75, d) : pow(clamp(1.0 - d, 0.0, 1.0), 1.2 / vHard);
    } else a = shapeMask(p, c);
    a *= vColor.a;
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(c, uFogColor, vFog), a);
  }`;

const PHYS_CAP_ADD = 4200;
const PHYS_CAP_ALPHA = 3000;
const FLOOR = { none: 0, bounce: 1, stick: 2 };

class ParticlePool {
  constructor(cap, additive) {
    this.cap = cap;
    this.count = 0;
    const n = cap;
    const F = () => new Float32Array(n);
    this.px = F(); this.py = F(); this.pz = F();
    this.vx = F(); this.vy = F(); this.vz = F();
    this.life = F(); this.maxLife = F();
    this.s0 = F(); this.s1 = F(); this.grow = F();
    this.c0 = new Float32Array(n * 3); this.c1 = new Float32Array(n * 3);
    this.alpha = F(); this.grav = F(); this.drag = F();
    this.rot = F(); this.rotV = F(); this.hard = F();
    this.stretch = F(); this.shape = F(); this.fin = F(); this.fpow = F();
    this.cx = F(); this.cz = F(); this.orbit = F(); this.pull = F();
    this.flick = F(); this.floor = new Uint8Array(n); this.gy = F();   // gy: Bodenhöhe am Ort des Ausstoßes
    this.land = new Int16Array(n);

    const geo = quadGeometry();
    this.aPos = dynAttr(n, 3); this.aCol = dynAttr(n, 4); this.aSize = dynAttr(n, 4); this.aVel = dynAttr(n, 4);
    geo.setAttribute('iPos', this.aPos);
    geo.setAttribute('iColor', this.aCol);
    geo.setAttribute('iSize', this.aSize);
    geo.setAttribute('iVel', this.aVel);
    geo.instanceCount = 0;
    this.geo = geo;
    this.attrs = [this.aPos, this.aCol, this.aSize, this.aVel];
    const mat = new THREE.ShaderMaterial({
      uniforms: { uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity, uNoise: { value: G.assets ? G.assets.tex('noise') : null } },
      vertexShader: VERT, fragmentShader: additive ? FRAG_ADD : FRAG_ALPHA,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    if (additive) {
      // premultiplied additive (rgb already * alpha in the shader)
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
      mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
    }
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 12 : 10;
    this.mesh.name = additive ? 'particlesAdd' : 'particlesAlpha';
  }

  spawn() {
    if (this.count >= this.cap) return -1;
    return this.count++;
  }

  _copy(d, s) {
    this.px[d] = this.px[s]; this.py[d] = this.py[s]; this.pz[d] = this.pz[s];
    this.vx[d] = this.vx[s]; this.vy[d] = this.vy[s]; this.vz[d] = this.vz[s];
    this.life[d] = this.life[s]; this.maxLife[d] = this.maxLife[s];
    this.s0[d] = this.s0[s]; this.s1[d] = this.s1[s]; this.grow[d] = this.grow[s];
    const d3 = d * 3, s3 = s * 3;
    this.c0[d3] = this.c0[s3]; this.c0[d3 + 1] = this.c0[s3 + 1]; this.c0[d3 + 2] = this.c0[s3 + 2];
    this.c1[d3] = this.c1[s3]; this.c1[d3 + 1] = this.c1[s3 + 1]; this.c1[d3 + 2] = this.c1[s3 + 2];
    this.alpha[d] = this.alpha[s]; this.grav[d] = this.grav[s]; this.drag[d] = this.drag[s];
    this.rot[d] = this.rot[s]; this.rotV[d] = this.rotV[s]; this.hard[d] = this.hard[s];
    this.stretch[d] = this.stretch[s]; this.shape[d] = this.shape[s]; this.fin[d] = this.fin[s]; this.fpow[d] = this.fpow[s];
    this.cx[d] = this.cx[s]; this.cz[d] = this.cz[s]; this.orbit[d] = this.orbit[s]; this.pull[d] = this.pull[s];
    this.flick[d] = this.flick[s]; this.floor[d] = this.floor[s]; this.gy[d] = this.gy[s]; this.land[d] = this.land[s];
  }

  update(dt, sys) {
    const P = this.aPos.array, C = this.aCol.array, S = this.aSize.array, V = this.aVel.array;
    let i = 0;
    while (i < this.count) {
      this.life[i] += dt;
      if (this.life[i] >= this.maxLife[i]) {
        this.count--;
        if (i !== this.count) this._copy(i, this.count);
        continue;
      }
      const t = this.life[i] / this.maxLife[i];
      if (dt > 0) {
        const dr = Math.max(0, 1 - this.drag[i] * dt);
        if (this.orbit[i] !== 0 || this.pull[i] !== 0) {
          // swirl around the spawn centre: tangential speed + inward pull
          const rx = this.px[i] - this.cx[i], rz = this.pz[i] - this.cz[i];
          const r = Math.sqrt(rx * rx + rz * rz) + 1e-4;
          const tx = -rz / r, tz = rx / r;
          const o = this.orbit[i], pl = this.pull[i];
          this.px[i] += (tx * o - rx / r * pl) * dt;
          this.pz[i] += (tz * o - rz / r * pl) * dt;
        }
        this.vx[i] *= dr; this.vz[i] *= dr;
        this.vy[i] = this.vy[i] * dr - this.grav[i] * dt;
        this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
        const fl = this.floor[i];
        if (fl !== 0 && this.py[i] < this.gy[i] + 0.03 && this.vy[i] < 0) {
          if (fl === 1) { this.py[i] = this.gy[i] + 0.03; this.vy[i] *= -0.3; this.vx[i] *= 0.6; this.vz[i] *= 0.6; }
          else {
            this.py[i] = this.gy[i] + 0.03; this.vy[i] = 0; this.vx[i] = 0; this.vz[i] = 0; this.grav[i] = 0;
            this.stretch[i] = 0; this.floor[i] = 0;
            // stuck droplets die quickly; some leave a small decal
            const rem = this.maxLife[i] - this.life[i];
            if (rem > 0.25) this.maxLife[i] = this.life[i] + 0.25;
            if (this.land[i] >= 0) sys._landed(this.land[i], this.px[i], this.pz[i]);
          }
        }
        this.rot[i] += this.rotV[i] * dt;
      }
      P[i * 3] = this.px[i]; P[i * 3 + 1] = this.py[i]; P[i * 3 + 2] = this.pz[i];
      const c = i * 3, o = i * 4;
      C[o] = this.c0[c] + (this.c1[c] - this.c0[c]) * t;
      C[o + 1] = this.c0[c + 1] + (this.c1[c + 1] - this.c0[c + 1]) * t;
      C[o + 2] = this.c0[c + 2] + (this.c1[c + 2] - this.c0[c + 2]) * t;
      const fadeIn = this.fin[i] > 0 ? Math.min(1, t / this.fin[i]) : 1;
      let a = this.alpha[i] * fadeIn * (1 - Math.pow(t, this.fpow[i]));
      if (this.flick[i] > 0) a *= 1 - this.flick[i] * Math.random();
      C[o + 3] = a;
      const g = this.grow[i];
      const st = g === 1 ? t : Math.pow(t, g);
      S[o] = this.s0[i] + (this.s1[i] - this.s0[i]) * st;
      S[o + 1] = this.rot[i];
      S[o + 2] = this.hard[i];
      S[o + 3] = this.shape[i];
      V[o] = this.vx[i]; V[o + 1] = this.vy[i]; V[o + 2] = this.vz[i]; V[o + 3] = this.stretch[i];
      i++;
    }
    this.geo.instanceCount = this.count;
    uploadRange(this.attrs, this.count);
  }

  clear() { this.count = 0; this.geo.instanceCount = 0; }
}

const LAND_KINDS = [];   // landDecal specs registered by presets (index stored per particle)
const WARNED = new Set();
const DIRS = { sphere: 0, hemi: 1, flat: 2, down: 3, up: 4, cone: 4, ring: 5 };

/**
 * Compile a preset layer into a fixed-shape object (same hidden class for every preset → monomorphic, optimisable
 * emission loop; colours pre-converted to linear). Cached on the def as `_c`; definePreset() replaces defs.
 */
function compileLayer(pr) {
  const num = (v, d) => (typeof v === 'number' ? v : d);
  let landIdx = -1;
  if (pr.landDecal) { landIdx = LAND_KINDS.length; LAND_KINDS.push(pr.landDecal); }
  return {
    additive: pr.blend === 'add',
    count0: pr.count[0] + 0.0, count1: pr.count[1] + 0.0,
    intensity: num(pr.intensity, 1), endIntensity: num(pr.endIntensity, 0.8),
    dir: DIRS[pr.dir || 'sphere'] ?? 4, spread: num(pr.spread, 0.5), up: num(pr.up, 0.15),
    ringRadius: num(pr.ringRadius, 1), spawnRadius: num(pr.spawnRadius, 0.1),
    sh0: pr.spawnHeight ? pr.spawnHeight[0] : 0, sh1: pr.spawnHeight ? pr.spawnHeight[1] : 0,
    speed0: pr.speed[0], speed1: pr.speed[1], life0: pr.life[0], life1: pr.life[1],
    size0: pr.size[0], size1: pr.size[1], sizeJitter: num(pr.sizeJitter, 0.25), grow: num(pr.grow, 1),
    colors: pr.colors.map((h) => linColor(h)), end: linColor(pr.end ?? pr.colors[0]),
    alpha: num(pr.alpha, 1), gravity: num(pr.gravity, 0), drag: num(pr.drag, 0),
    rotate: pr.rotate !== false, spin: num(pr.spin, 3), hardness: num(pr.hardness, 1), stretch: num(pr.stretch, 0),
    shape: SHAPES[pr.shape] ?? 0, fin: num(pr.fadeIn, 1 / 12), fpow: num(pr.fadeOut, 2),
    hasOrbit: !!pr.orbit, orbit0: pr.orbit ? pr.orbit[0] : 0, orbit1: pr.orbit ? pr.orbit[1] : 0, orbitSign: num(pr.orbitSign, 1),
    pull: num(pr.pull, 0), flicker: num(pr.flicker, 0),
    floor: FLOOR[pr.floor] ?? (num(pr.gravity, 0) > 0 ? 1 : 0), landIdx,
  };
}

export class ParticleSystem {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'particles';
    this.presets = BURST_PRESETS;
    this.add = new ParticlePool(PHYS_CAP_ADD, true);
    this.alpha = new ParticlePool(PHYS_CAP_ALPHA, false);
    this.group.add(this.add.mesh, this.alpha.mesh);
    this.budget = 2200;
    this.fx = null;           // back-reference to the facade (lights, debris, rings ... for composite presets)
    this._landThisFrame = 0;
    this._ex = 0.5; this._ey = 0.5; this._ez = 0.5;   // emission position (double fields: no boxing on hot paths)
  }

  init(budget) {
    G.scene.add(this.group);
    this.setBudget(budget);
    const noise = G.assets.tex('noise');
    this.add.mesh.material.uniforms.uNoise.value = noise;
    this.alpha.mesh.material.uniforms.uNoise.value = noise;
  }

  /** Shared soft budget across both pools (quality change). Buffers stay allocated. */
  setBudget(budget) {
    this.budget = Math.min(PHYS_CAP_ADD + PHYS_CAP_ALPHA, budget);
  }

  /** Register / override a preset at runtime (FX specialists extend here). */
  definePreset(name, def) { this.presets[name] = def; }

  _landed(idx, x, z) {
    const L = LAND_KINDS[idx];
    if (!L || !this.fx || this._landThisFrame >= 3) return;
    if (Math.random() > (L.chance ?? 0.2)) return;
    this._landThisFrame++;
    this.fx.decal(L.kind, x, z, { size: (L.size ?? 0.35) * (0.6 + Math.random() * 0.8) });
  }

  /**
   * Emit a burst. opts: {count, scale (size), speed (mult), dir:{x,y,z} (bias direction), color (override start),
   * radius (spawn radius / ring radius), light (false to suppress), lightScale, intensity (colour mult), alpha (mult),
   * vel:{x,y,z} (inherited velocity)}. Composite presets ({layers: [...]}) emit every layer (debris, rings, bolts,
   * decals, columns, shockwaves through the facade). Returns the number of particles made.
   */
  burst(name, x, y, z, opts = {}) {
    const pr = this.presets[name];
    if (!pr) { if (!WARNED.has(name)) { WARNED.add(name); console.warn('[fx] unknown burst preset', name); } return 0; }
    let made = 0;
    if (pr.layers) {
      const main = pr.layers[0];
      const mainCount = main && main.count ? (main.count[0] + main.count[1]) * 0.5 : 1;
      const factor = opts.count !== undefined ? opts.count / Math.max(1, mainCount) : 1;
      for (let i = 0; i < pr.layers.length; i++) made += this._layer(pr.layers[i], x, y, z, opts, factor);
    } else {
      made = this._emit(pr, x, y, z, opts, opts.count !== undefined ? -1 : 1, opts.count);
    }
    if (pr.light && opts.light !== false && this.fx) {
      const L = pr.light;
      this.fx.lightFlash(x, y + (L.y ?? 0.6), z, L.color, L.intensity * (opts.lightScale ?? 1), L.distance ?? 8, L.ttl ?? 0.25);
    }
    return made;
  }

  _layer(L, x, y, z, opts, factor) {
    const fx = this.fx;
    if (L.preset) {
      const ref = this.presets[L.preset];
      if (!ref) return 0;
      const f = factor * (L.countMul ?? 1);
      if (ref.layers) { let m = 0; for (let i = 0; i < ref.layers.length; i++) m += this._layer(ref.layers[i], x, y + (L.y || 0), z, opts, f); return m; }
      return this._emit(ref, x, y + (L.y || 0), z, opts, f);
    }
    if (L.debris) {
      if (!fx || opts.debris === false) return 0;
      const n = Math.round((L.count[0] + Math.random() * (L.count[1] - L.count[0])) * Math.min(1.5, factor) * fxBudget().countScale);
      if (n > 0) fx.debris(L.debris, x, y + (L.y || 0), z, { count: n, strength: (L.strength ?? 5) * (opts.speed ?? 1), size: (L.size ?? 1) * (opts.scale ?? 1), y: L.up ?? 0 });
      return 0;
    }
    if (L.ring) {
      if (fx) { const R = L.ring; fx.ring(x, z, R.color, (R.radius ?? 2) * (opts.scale ?? 1), R.dur ?? 0.5, { thickness: R.thickness, intensity: R.intensity, startRadius: R.startRadius }); }
      return 0;
    }
    if (L.decal) {
      if (fx && Math.random() < (L.chance ?? 1)) fx.decal(L.decal, x, z, { size: L.size ? L.size * (0.8 + Math.random() * 0.4) * (opts.scale ?? 1) : undefined });
      return 0;
    }
    if (L.bolts) {
      if (!fx) return 0;
      const r = (L.radius ?? 1.2) * (opts.scale ?? 1);
      for (let i = 0; i < L.bolts; i++) {
        const a = Math.random() * Math.PI * 2, rr = r * (0.6 + Math.random() * 0.5);
        fx.bolt(x, y, z, x + Math.cos(a) * rr, y + (Math.random() - 0.6) * r, z + Math.sin(a) * rr,
          { color: L.color, width: L.width ?? 0.12, branches: 0, dur: L.dur ?? 0.16, light: false, jag: 0.35 });
      }
      return 0;
    }
    if (L.column) {
      if (fx) fx.column(x, z, L.column);
      return 0;
    }
    if (L.shock) {
      if (fx) fx.shockwave(x, z, { ...L.shock, radius: (L.shock.radius ?? 3) * (opts.scale ?? 1) });
      return 0;
    }
    return this._emit(L, x, y + (L.y || 0), z, opts, factor);
  }

  /** Emit one particle layer. factor < 0 → use `exact` count. */
  _emit(pr, x, y, z, opts, factor, exact) {
    this._ex = x; this._ey = y; this._ez = z;
    return this._emitP(pr, opts, factor, exact);
  }

  /**
   * Emitter fast path: emit `src.opts.count` particles of a single-layer preset at src.x/y/z (fields, so no double
   * is boxed per call); composite presets go through burst().
   */
  emitFrom(name, src) {
    const pr = this.presets[name];
    if (!pr) return 0;
    if (pr.layers) return this.burst(name, src.x, src.y, src.z, src.opts);
    this._ex = src.x; this._ey = src.y; this._ez = src.z;
    return this._emitP(pr, src.opts, -1, src.opts.count);
  }

  _emitP(pr, opts, factor, exact) {
    const c = pr._c || (pr._c = compileLayer(pr));
    const x = this._ex, gy = groundY(this._ex, this._ez), y = this._ey + gy, z = this._ez;
    const pool = c.additive ? this.add : this.alpha;
    const rnd = Math.random;
    let count;
    if (factor < 0) count = exact;
    else {
      const base = (c.count0 + rnd() * (c.count1 - c.count0)) * factor * fxBudget().countScale;
      count = Math.floor(base);
      if (rnd() < base - count) count++;
    }
    const room = this.budget - (this.add.count + this.alpha.count);
    if (count > room) count = Math.max(0, room);
    if (count <= 0) return 0;
    // per-call options (opts objects are polymorphic: read once)
    const sizeMul = opts.scale ?? 1, speedMul = opts.speed ?? 1;
    const inten = c.intensity * (opts.intensity ?? 1), ei = inten * c.endIntensity;
    const mode = c.dir;
    const spawnR = mode === 5 ? (opts.radius ?? c.ringRadius) : (opts.radius ?? c.spawnRadius);
    const bias = opts.dir, vel = opts.vel;
    const bx = bias ? bias.x || 0 : 0, by = bias ? bias.y || 0 : 0, bz = bias ? bias.z || 0 : 0;
    const vx0 = vel ? vel.x || 0 : 0, vy0 = vel ? vel.y || 0 : 0, vz0 = vel ? vel.z || 0 : 0;
    const alphaMul = c.alpha * (opts.alpha ?? 1);
    const fixed = opts.color !== undefined && opts.color !== null ? linColor(opts.color) : null;
    const cols = c.colors, nCols = cols.length, ce = c.end;
    const TAU = Math.PI * 2;
    let made = 0;
    for (let n = 0; n < count; n++) {
      const i = pool.spawn();
      if (i < 0) break;
      made++;
      let dx, dy, dz, px, pz;
      const th = rnd() * TAU;
      if (mode === 5) {
        dx = Math.cos(th); dy = c.up * rnd(); dz = Math.sin(th);
        px = x + dx * spawnR; pz = z + dz * spawnR;
      } else {
        if (mode === 0) { const u = rnd() * 2 - 1, q = Math.sqrt(1 - u * u); dx = q * Math.cos(th); dy = u; dz = q * Math.sin(th); }
        else if (mode === 1) { const u = rnd(), q = Math.sqrt(1 - u * u); dx = q * Math.cos(th); dy = u; dz = q * Math.sin(th); }
        else if (mode === 2) { dx = Math.cos(th); dy = 0.15 * rnd(); dz = Math.sin(th); }
        else { const a = rnd() * c.spread, q = Math.sin(a); dx = q * Math.cos(th); dy = mode === 3 ? -Math.cos(a) : Math.cos(a); dz = q * Math.sin(th); }
        const r = spawnR * Math.sqrt(rnd()), ra = rnd() * TAU;
        px = x + Math.cos(ra) * r; pz = z + Math.sin(ra) * r;
      }
      if (bias) { dx += bx; dy += by; dz += bz; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l; }
      const sp = (c.speed0 + rnd() * (c.speed1 - c.speed0)) * speedMul;
      pool.px[i] = px; pool.py[i] = y + c.sh0 + rnd() * (c.sh1 - c.sh0); pool.pz[i] = pz;
      pool.vx[i] = dx * sp + vx0; pool.vy[i] = dy * sp + vy0; pool.vz[i] = dz * sp + vz0;
      pool.life[i] = 0;
      pool.maxLife[i] = c.life0 + rnd() * (c.life1 - c.life0);
      const jit = (1 + (rnd() * 2 - 1) * c.sizeJitter) * sizeMul;
      pool.s0[i] = c.size0 * jit; pool.s1[i] = c.size1 * jit; pool.grow[i] = c.grow;
      const ca = fixed || cols[Math.floor(rnd() * nCols)];
      const i3 = i * 3;
      pool.c0[i3] = ca.r * inten; pool.c0[i3 + 1] = ca.g * inten; pool.c0[i3 + 2] = ca.b * inten;
      pool.c1[i3] = ce.r * ei; pool.c1[i3 + 1] = ce.g * ei; pool.c1[i3 + 2] = ce.b * ei;
      pool.alpha[i] = alphaMul;
      pool.grav[i] = c.gravity;
      pool.drag[i] = c.drag;
      if (c.rotate) { pool.rot[i] = rnd() * TAU; pool.rotV[i] = (rnd() * 2 - 1) * c.spin; } else { pool.rot[i] = 0; pool.rotV[i] = 0; }
      pool.hard[i] = c.hardness;
      pool.stretch[i] = c.stretch;
      pool.shape[i] = c.shape;
      pool.fin[i] = c.fin; pool.fpow[i] = c.fpow;
      pool.cx[i] = x; pool.cz[i] = z;
      pool.orbit[i] = c.hasOrbit ? (c.orbit0 + rnd() * (c.orbit1 - c.orbit0)) * c.orbitSign : 0;
      pool.pull[i] = c.pull;
      pool.flick[i] = c.flicker;
      pool.floor[i] = c.floor; pool.gy[i] = gy;
      pool.land[i] = c.landIdx;
    }
    return made;
  }

  update(dt) {
    this._landThisFrame = 0;
    this.add.update(dt, this);
    this.alpha.update(dt, this);
  }

  clear() { this.add.clear(); this.alpha.clear(); }

  get live() { return this.add.count + this.alpha.count; }
}
