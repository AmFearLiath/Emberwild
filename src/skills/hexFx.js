// Hexweaver skill visuals the generic G.fx kit does not have (Brief #23, #42; DESIGN §4). Every system is ONE draw call,
// pooled (fixed GPU buffers, items recycled), hidden while empty and compiled at game:ready (warmup), so the first cast
// never stalls a frame:
//   streaks   camera-facing ribbons: fiery / icy comet tails, the violet Veil Step streak
//   glows     additive billboards: comet heads, staff-tip cast flashes
//   comets    molten (or frozen) rocks falling from the sky along a slanted path → onImpact (tail, halo, approaching light)
//   blasts    expanding fireball / frost shells (comet impacts)
//   crystals  lit ice spikes: Rime Burst eruption ring, Shardstorm orbiting shards, freezing-field rim
//   flames    flame-wall tongues (Pyre Line / Pyre Ring): cylindrical billboards with a noise flame shader
//   sigils    ground rune circles (Veil Step ends, comet target, Stormcall ring, Heaven's Break area, frost nova)
//   storm     the Stormcall cloud vortex riding above the hero, lit from inside by its own strikes
// Item time runs on gameplay dt (hit-stop freezes it); shader shimmer runs on real time (FX_UNIFORMS.uTime).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, NOISE_GLSL, dynAttr, uploadRange, premultipliedBlend } from '../render/fx/common.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Additive blending that leaves the target alpha untouched (the composer target keeps its alpha). */
function additive(mat) {
  mat.transparent = true; mat.depthWrite = false;
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
  return mat;
}

/** Linear colour × intensity written into arr[o..o+2]. */
function writeColor(arr, o, hex, k = 1) {
  _c.set(hex);
  arr[o] = _c.r * k; arr[o + 1] = _c.g * k; arr[o + 2] = _c.b * k;
}

const fogUniforms = () => ({ uTime: FX_UNIFORMS.uTime, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity });

function quadGeo() {
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index;
  g.setAttribute('position', q.getAttribute('position'));
  g.setAttribute('uv', q.getAttribute('uv'));
  return g;
}

/** Ribbon quad: corner.x 0 (start) / 1 (end), corner.y −1 / 1 (side). */
function ribbonGeo() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute([0, -1, 0, 1, 1, -1, 1, 1], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  return g;
}

function fade(t, dur, fin, fout) {
  let a = fin > 0 ? Math.min(1, t / fin) : 1;
  if (dur > 0 && fout > 0) a *= Math.max(0, Math.min(1, (dur - t) / fout));
  return a;
}

// ============================================================================================== streaks
const STREAK_CAP = 96;
const STREAK_VERT = /* glsl */`
  attribute vec2 corner;
  attribute vec4 iA;   // start xyz, start width
  attribute vec4 iB;   // end xyz, end width
  attribute vec4 iC;   // rgb, alpha
  attribute vec4 iD;   // style, seed, -, -
  varying vec2 vC; varying vec4 vCol; varying vec4 vD;
  ${FOG_VERT}
  void main() {
    vec4 vs = modelViewMatrix * vec4(iA.xyz, 1.0);
    vec4 ve = modelViewMatrix * vec4(iB.xyz, 1.0);
    vec2 d = ve.xy - vs.xy; float l = length(d);
    vec2 dir = l > 1e-5 ? d / l : vec2(0.0, 1.0);
    vec2 perp = vec2(-dir.y, dir.x);
    float w = mix(iA.w, iB.w, corner.x);
    vec4 p = mix(vs, ve, corner.x);
    p.xy += perp * corner.y * w + dir * (corner.x * 2.0 - 1.0) * w * 0.6;
    gl_Position = projectionMatrix * p;
    vC = corner; vCol = iC; vD = iD;
    vFog = fxFog(-p.z);
  }`;
const STREAK_FRAG = /* glsl */`
  uniform float uTime;
  varying vec2 vC; varying vec4 vCol; varying vec4 vD;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  void main() {
    float u = vC.x, v = vC.y;
    float n = fxNoise(vec2(u * 7.0 - uTime * 9.0 + vD.y * 13.0, v * 1.7 + vD.y * 5.0));
    float core = exp(-v * v * 10.0), glow = exp(-v * v * 2.4) * 0.5;
    float head = 1.0 - u;
    float cap = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.8, u);
    vec3 c; float a;
    if (vD.x < 0.5) {            // fire: white-hot head, orange body, red flickering tongue
      float fl = 0.6 + 0.8 * n;
      vec3 hot = vec3(1.25, 0.85, 0.45);
      c = mix(vCol.rgb, hot, core * pow(head, 3.0)) * (core * 1.0 + glow) * fl;
      a = pow(head, 0.9);
    } else if (vD.x < 1.5) {     // frost: blue-white core, glittering icy edge
      float tw = pow(fxHash(floor(vec2(u * 40.0 - uTime * 20.0, v * 4.0 + vD.y * 9.0))), 18.0);
      c = mix(vCol.rgb, vec3(1.3, 1.6, 2.0), core * head) * (core * 1.15 + glow) * (0.8 + 0.4 * n) + vec3(1.2, 1.6, 2.0) * tw * glow * 3.0;
      a = pow(head, 0.8);
    } else {                     // veil: violet silk ribbon, even along its length, rippling
      float rip = 0.7 + 0.6 * fxNoise(vec2(u * 12.0 - uTime * 14.0, vD.y * 7.0));
      c = mix(vCol.rgb, vec3(1.3, 1.1, 1.6), core * 0.6) * (core + glow) * rip;
      a = 1.0;
    }
    gl_FragColor = vec4(c * a * cap * vCol.a * (1.0 - vFog * 0.7), 0.0);
  }`;

class Streaks {
  init(root) {
    const g = ribbonGeo();
    this.A = dynAttr(STREAK_CAP, 4); this.B = dynAttr(STREAK_CAP, 4); this.C = dynAttr(STREAK_CAP, 4); this.D = dynAttr(STREAK_CAP, 4);
    g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.setAttribute('iC', this.C); g.setAttribute('iD', this.D);
    g.instanceCount = 0;
    this.geo = g;
    this.attrs = [this.A, this.B, this.C, this.D];
    const mat = additive(new THREE.ShaderMaterial({ uniforms: fogUniforms(), vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, side: THREE.DoubleSide }));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.visible = false; this.mesh.name = 'hexStreaks';
    root.add(this.mesh);
    this.items = [];
  }

  /**
   * Ribbon handle. o: {x1,y1,z1,x2,y2,z2, w1, w2, color, intensity, alpha, style (0 fire | 1 frost | 2 veil), dur (0 =
   * until removed), fadeIn, fadeOut}. handle.set(x1, y1, z1, x2, y2, z2) moves it, handle.remove() ends it.
   */
  add(o = {}) {
    const it = {
      x1: o.x1 || 0, y1: o.y1 || 0, z1: o.z1 || 0, x2: o.x2 || 0, y2: o.y2 || 0, z2: o.z2 || 0, w1: o.w1 ?? 0.4, w2: o.w2 ?? 0.1,
      color: o.color ?? 0xff7a2a, k: o.intensity ?? 1.4, alpha: o.alpha ?? 1, style: o.style || 0, seed: Math.random(),
      t: 0, dur: o.dur ?? 0.3, fin: o.fadeIn ?? 0, fout: o.fadeOut ?? (o.dur ? o.dur * 0.6 : 0), alive: true,
    };
    it.set = (x1, y1, z1, x2, y2, z2) => { it.x1 = x1; it.y1 = y1; it.z1 = z1; it.x2 = x2; it.y2 = y2; it.z2 = z2; return it; };
    it.remove = () => { it.alive = false; };
    if (this.items.length >= STREAK_CAP) this.items.shift().alive = false;
    this.items.push(it);
    return it;
  }

  update(dt) {
    let n = 0;
    const A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (!it.alive || (it.dur > 0 && it.t >= it.dur)) { it.alive = false; this.items.splice(i, 1); }
    }
    for (const it of this.items) {
      const o = n * 4;
      A[o] = it.x1; A[o + 1] = it.y1; A[o + 2] = it.z1; A[o + 3] = it.w1;
      B[o] = it.x2; B[o + 1] = it.y2; B[o + 2] = it.z2; B[o + 3] = it.w2;
      writeColor(C, o, it.color, it.k);
      C[o + 3] = it.alpha * fade(it.t, it.dur, it.fin, it.fout);
      D[o] = it.style; D[o + 1] = it.seed; D[o + 2] = 0; D[o + 3] = 0;
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) uploadRange(this.attrs, n);
  }

  clear() { this.items.length = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// ============================================================================================== glows
const GLOW_CAP = 64;
const GLOW_VERT = /* glsl */`
  attribute vec4 iP;   // xyz, size
  attribute vec4 iC;   // rgb, alpha
  varying vec2 vUv; varying vec4 vCol;
  ${FOG_VERT}
  void main() {
    vec4 mv = modelViewMatrix * vec4(iP.xyz, 1.0);
    mv.xy += position.xy * iP.w;
    gl_Position = projectionMatrix * mv;
    vUv = uv; vCol = iC;
    vFog = fxFog(-mv.z);
  }`;
const GLOW_FRAG = /* glsl */`
  varying vec2 vUv; varying vec4 vCol;
  ${FOG_FRAG}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d2 = dot(p, p);
    if (d2 > 1.0) discard;
    float core = exp(-d2 * 16.0), halo = exp(-d2 * 3.5) * 0.55 * (1.0 - d2);
    vec3 c = mix(vCol.rgb, vec3(1.2, 1.05, 0.9), core * 0.35) * (core * 1.1 + halo);
    gl_FragColor = vec4(c * vCol.a * (1.0 - vFog * 0.7), 0.0);
  }`;

class Glows {
  init(root) {
    const g = quadGeo();
    this.P = dynAttr(GLOW_CAP, 4); this.C = dynAttr(GLOW_CAP, 4);
    g.setAttribute('iP', this.P); g.setAttribute('iC', this.C);
    g.instanceCount = 0;
    this.geo = g; this.attrs = [this.P, this.C];
    const mat = additive(new THREE.ShaderMaterial({ uniforms: fogUniforms(), vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG }));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.mesh.visible = false; this.mesh.name = 'hexGlows';
    root.add(this.mesh);
    this.items = [];
  }

  /** Billboard glow: {x, y, z, size, color, intensity, dur (0 = until removed), grow, follow(actor)}. */
  add(o = {}) {
    const it = { x: o.x || 0, y: o.y || 0, z: o.z || 0, size: o.size ?? 1, grow: o.grow ?? 0, color: o.color ?? 0xff8a3a, k: o.intensity ?? 1.5, t: 0, dur: o.dur ?? 0.2, alive: true, follow: o.follow || null, oy: o.y || 0 };
    it.set = (x, y, z) => { it.x = x; it.y = y; it.z = z; return it; };
    it.remove = () => { it.alive = false; };
    if (this.items.length >= GLOW_CAP) this.items.shift().alive = false;
    this.items.push(it);
    return it;
  }

  update(dt) {
    let n = 0;
    const P = this.P.array, C = this.C.array;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (!it.alive || (it.dur > 0 && it.t >= it.dur)) { it.alive = false; this.items.splice(i, 1); }
    }
    for (const it of this.items) {
      if (it.follow && it.follow.pos) { it.x = it.follow.pos.x; it.z = it.follow.pos.z; it.y = it.oy; }
      const k = it.dur > 0 ? it.t / it.dur : 0;
      const o = n * 4;
      P[o] = it.x; P[o + 1] = it.y; P[o + 2] = it.z; P[o + 3] = it.size * (1 + it.grow * k);
      writeColor(C, o, it.color, it.k);
      C[o + 3] = it.dur > 0 ? Math.pow(1 - k, 1.5) : 1;
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) uploadRange(this.attrs, n);
  }

  clear() { this.items.length = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// ============================================================================================== comets
const COMET_CAP = 32;
const ROCK_VERT = /* glsl */`
  attribute vec4 iP;   // xyz, scale
  attribute vec4 iK;   // kind (0 fire / 1 frost), seed, heat, spin angle
  varying vec3 vObj; varying vec3 vN; varying vec3 vV; varying vec4 vK;
  ${FOG_VERT}
  vec3 rotA(vec3 v, vec3 a, float g) { float c = cos(g), s = sin(g); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
  void main() {
    vec3 ax = normalize(vec3(sin(iK.y * 7.1), 0.7, cos(iK.y * 3.7)));
    vec3 p = rotA(position, ax, iK.w);
    vec3 n = rotA(normal, ax, iK.w);
    vec4 mv = modelViewMatrix * vec4(iP.xyz + p * iP.w, 1.0);
    gl_Position = projectionMatrix * mv;
    vObj = position * 3.0 + iK.y * 17.0;
    vN = normalize(mat3(modelViewMatrix) * n); vV = -mv.xyz; vK = iK;
    vFog = fxFog(-mv.z);
  }`;
const ROCK_FRAG = /* glsl */`
  uniform float uTime;
  varying vec3 vObj; varying vec3 vN; varying vec3 vV; varying vec4 vK;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  void main() {
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(1.0 - ndv, 2.0);
    float n = fxNoise(vObj.xy + vObj.z * 0.7) * 0.6 + fxNoise(vObj.yz * 2.1 - vObj.x * 0.4) * 0.4;
    float crack = 1.0 - smoothstep(0.0, 0.07, abs(n - 0.5));
    float pulse = 0.8 + 0.2 * sin(uTime * 13.0 + vK.y * 20.0);
    vec3 c;
    if (vK.x < 0.5) {
      vec3 crust = vec3(0.06, 0.03, 0.018) * (0.5 + 0.9 * n);
      vec3 hot = vec3(1.0, 0.36, 0.05) * 1.25 * pulse;
      c = crust + hot * (crack * 1.2 + rim * 0.8) * vK.z + vec3(0.9, 0.55, 0.2) * pow(rim, 5.0) * vK.z * 0.6;
    } else {
      vec3 crust = vec3(0.18, 0.3, 0.45) * (0.45 + 0.6 * n);
      vec3 hot = vec3(0.4, 0.72, 1.1) * 1.1 * pulse;
      c = crust + hot * (crack * 1.0 + rim * 0.8) * vK.z + vec3(0.6, 0.85, 1.1) * pow(rim, 5.0) * 0.6;
    }
    gl_FragColor = vec4(mix(c, uFogColor, vFog * 0.5), 1.0);
  }`;

/** Jittered faceted rock (deterministic): an icosahedron with every shared vertex pushed by the same amount. */
function rockGeometry() {
  const base = new THREE.IcosahedronGeometry(0.5, 1);
  const pos = base.getAttribute('position');
  const key = (x, y, z) => `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
  const jit = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = key(x, y, z);
    if (!jit.has(k)) { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; jit.set(k, 0.78 + 0.4 * (h - Math.floor(h))); }
    const f = jit.get(k);
    pos.setXYZ(i, x * f, y * f * 0.92, z * f);
  }
  base.computeVertexNormals();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('normal', base.getAttribute('normal'));
  return g;
}

class Comets {
  init(root, streaks, glows) {
    this.streaks = streaks; this.glows = glows;
    const g = rockGeometry();
    this.P = dynAttr(COMET_CAP, 4); this.K = dynAttr(COMET_CAP, 4);
    g.setAttribute('iP', this.P); g.setAttribute('iK', this.K);
    g.instanceCount = 0;
    this.geo = g; this.attrs = [this.P, this.K];
    const mat = new THREE.ShaderMaterial({ uniforms: fogUniforms(), vertexShader: ROCK_VERT, fragmentShader: ROCK_FRAG });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'hexComets';
    root.add(this.mesh);
    this.items = [];
  }

  /**
   * Launch a comet that lands on (x, z) after `dur` s. o: {x, z, from {x, y, z}, dur, size, kind 'fire'|'frost',
   * onImpact(it), light (bool), trail (bool)}. The light on the comet grows as it nears the ground (anticipation).
   */
  launch(o) {
    const frost = o.kind === 'frost';
    const size = o.size ?? 1;
    const it = {
      x0: o.from.x, y0: o.from.y, z0: o.from.z, x1: o.x, y1: 0.35 * size, z1: o.z, dur: Math.max(0.1, o.dur ?? 0.9), t: 0, delay: o.delay || 0,
      size, frost, seed: Math.random(), spin: Math.random() * 6, onImpact: o.onImpact || null, alive: true, pt: 0,
      x: o.from.x, y: o.from.y, z: o.from.z, started: false, lightOn: o.light !== false, trail: o.trail !== false,
    };
    this.items.push(it);
    return it;
  }

  _start(it) {
    it.started = true;
    const col = it.frost ? 0x8fd0ff : 0xff7a2a;
    it.streak = this.streaks.add({ style: it.frost ? 1 : 0, color: col, intensity: it.frost ? 1.2 : 1.5, w1: 0.62 * it.size, w2: 0.08 * it.size, dur: 0 });
    it.glow = this.glows.add({ size: 2.2 * it.size, color: it.frost ? 0x9fdcff : 0xff8030, intensity: 0.95, dur: 0 });   // pass 4: 1.3 → 0.95 (bloom white-out)
    if (it.lightOn && G.lights) it.light = G.lights.add({ x: it.x, y: it.y, z: it.z, color: it.frost ? 0x8fcfff : 0xff8a3a, intensity: 4, distance: 7 + 6 * it.size, decay: 1.4, priority: 40 });
  }

  update(dt) {
    let n = 0;
    const P = this.P.array, K = this.K.array;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (!it.alive) { this._end(it); this.items.splice(i, 1); continue; }
      if (it.delay > 0) { it.delay -= dt; if (it.delay > 0) continue; }
      if (!it.started) this._start(it);
      it.t += dt;
      const k = Math.min(1, it.t / it.dur);
      const e = Math.pow(k, 1.25);                   // slightly accelerating fall (on screen most of the way)
      it.x = it.x0 + (it.x1 - it.x0) * e; it.y = it.y0 + (it.y1 - it.y0) * e; it.z = it.z0 + (it.z1 - it.z0) * e;
      it.spin += dt * 4;
      // tail back along the path (grows from nothing to ~7 m × size)
      const dx = it.x0 - it.x1, dy = it.y0 - it.y1, dz = it.z0 - it.z1, L = Math.hypot(dx, dy, dz) || 1;
      const tl = Math.min(7.5 * it.size, L * e + 0.3);
      it.streak.set(it.x, it.y, it.z, it.x + dx / L * tl, it.y + dy / L * tl, it.z + dz / L * tl);
      it.glow.set(it.x, it.y, it.z);
      if (it.light) it.light.set({ x: it.x, y: it.y + 0.4, z: it.z, intensity: 4 + 15 * k * k * it.size });   // pass 4: 5 + 30k² (ghouls washed white)
      if (it.trail && G.fx) {
        it.pt -= dt;
        if (it.pt <= 0) {
          it.pt = 0.03;
          if (it.frost) { G.fx.burst('frost_sparkle', it.x, it.y, it.z, { count: 2, scale: 1.1 * it.size, light: false }); G.fx.burst('chill_mist', it.x, it.y, it.z, { count: 1, scale: it.size, light: false }); }
          else { G.fx.burst('ember', it.x, it.y, it.z, { count: 3, scale: 1.2 * it.size, speed: 0.6, light: false }); if (Math.random() < 0.5) G.fx.burst('smoke', it.x, it.y, it.z, { count: 1, scale: 0.8 * it.size, light: false }); }
        }
      }
      if (k >= 1) {
        it.alive = false;
        this._end(it);
        this.items.splice(i, 1);
        try { it.onImpact?.(it); } catch (err) { console.error('[hexFx] comet impact', err); }
        continue;
      }
      if (n < COMET_CAP) {
        const o = n * 4;
        P[o] = it.x; P[o + 1] = it.y; P[o + 2] = it.z; P[o + 3] = 1.25 * it.size;
        K[o] = it.frost ? 1 : 0; K[o + 1] = it.seed; K[o + 2] = 0.75 + 0.25 * k; K[o + 3] = it.spin;
        n++;
      }
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) uploadRange(this.attrs, n);
  }

  _end(it) {
    it.streak?.remove(); it.streak = null;
    it.glow?.remove(); it.glow = null;
    it.light?.remove(); it.light = null;
  }

  clear() { for (const it of this.items) this._end(it); this.items.length = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// ============================================================================================== blasts
const BLAST_CAP = 24;
const BLAST_VERT = /* glsl */`
  attribute vec4 iP;   // xyz, radius
  attribute vec4 iC;   // rgb, alpha
  attribute vec4 iK;   // kind, seed, progress, -
  varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying vec4 vCol; varying vec4 vK;
  ${FOG_VERT}
  void main() {
    vec3 p = position * vec3(1.0, 0.72, 1.0);    // squat dome: the blast hugs the ground
    vec4 mv = modelViewMatrix * vec4(iP.xyz + p * iP.w, 1.0);
    gl_Position = projectionMatrix * mv;
    vN = normalize(mat3(modelViewMatrix) * normal); vV = -mv.xyz; vObj = position; vCol = iC; vK = iK;
    vFog = fxFog(-mv.z);
  }`;
const BLAST_FRAG = /* glsl */`
  uniform float uTime;
  varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying vec4 vCol; varying vec4 vK;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  void main() {
    float pr = vK.z;
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    float n = fxNoise(vObj.xz * 3.2 + vObj.y * 2.0 + vK.y * 9.0 + uTime * 3.0) * 0.6 + fxNoise(vObj.xy * 6.0 - uTime * 5.0) * 0.4;
    float body = mix(pow(ndv, 0.7), pow(1.0 - ndv, 1.4), smoothstep(0.0, 0.6, pr));   // solid flare → hollow shell
    float a = (0.3 + 0.6 * n) * pow(1.0 - pr, 2.2) * smoothstep(-0.3, 0.2, vObj.y) * 0.38;
    vec3 hot = vK.x < 0.5 ? vec3(1.0, 0.5, 0.14) : vec3(0.45, 0.75, 1.05);
    vec3 c = mix(hot, vCol.rgb, smoothstep(0.05, 0.55, pr) + (1.0 - ndv) * 0.4) * body;
    gl_FragColor = vec4(c * a * vCol.a * (1.0 - vFog * 0.7), 0.0);
  }`;

class Blasts {
  init(root) {
    const s = new THREE.SphereGeometry(1, 22, 14);
    const g = new THREE.InstancedBufferGeometry();
    g.index = s.index; g.setAttribute('position', s.getAttribute('position')); g.setAttribute('normal', s.getAttribute('normal'));
    this.P = dynAttr(BLAST_CAP, 4); this.C = dynAttr(BLAST_CAP, 4); this.K = dynAttr(BLAST_CAP, 4);
    g.setAttribute('iP', this.P); g.setAttribute('iC', this.C); g.setAttribute('iK', this.K);
    g.instanceCount = 0;
    this.geo = g; this.attrs = [this.P, this.C, this.K];
    const mat = additive(new THREE.ShaderMaterial({ uniforms: fogUniforms(), vertexShader: BLAST_VERT, fragmentShader: BLAST_FRAG }));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false; this.mesh.name = 'hexBlasts';
    root.add(this.mesh);
    this.items = [];
  }

  /** Expanding shell at (x, y, z): {radius, dur, kind 'fire'|'frost', color, intensity}. */
  add(x, y, z, o = {}) {
    if (this.items.length >= BLAST_CAP) this.items.shift();
    const frost = o.kind === 'frost';
    this.items.push({ x, y, z, r: o.radius ?? 3, dur: o.dur ?? 0.4, t: 0, frost, color: o.color ?? (frost ? 0x5aa8ff : 0xff5a14), k: o.intensity ?? 1.0, seed: Math.random() });
  }

  update(dt) {
    let n = 0;
    const P = this.P.array, C = this.C.array, K = this.K.array;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.t >= it.dur) { this.items.splice(i, 1); continue; }
    }
    for (const it of this.items) {
      const pr = it.t / it.dur;
      const o = n * 4;
      P[o] = it.x; P[o + 1] = it.y; P[o + 2] = it.z; P[o + 3] = it.r * (0.25 + 0.75 * (1 - Math.pow(1 - pr, 3)));
      writeColor(C, o, it.color, it.k); C[o + 3] = 1;
      K[o] = it.frost ? 1 : 0; K[o + 1] = it.seed; K[o + 2] = pr; K[o + 3] = 0;
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) uploadRange(this.attrs, n);
  }

  clear() { this.items.length = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// ============================================================================================== crystals
const CRYSTAL_CAP = 320;
class Crystals {
  init(root) {
    // a tall five-sided ice spike, base on the ground (y 0 → 1.6), slightly irregular facets
    const g = new THREE.ConeGeometry(0.26, 1.6, 5, 2).translate(0, 0.8, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = Math.atan2(z, x);
      const f = 0.85 + 0.3 * (0.5 + 0.5 * Math.sin(a * 3 + y * 4));
      pos.setXYZ(i, x * f, y, z * f);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x7fb4e0, emissive: 0x174a8c, emissiveIntensity: 0.4, roughness: 0.14, metalness: 0.1, flatShading: true });
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float hxRim = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.2);
          totalEmissiveRadiance += vec3(0.3, 0.6, 1.0) * hxRim * 0.65;
        }`);
    };
    mat.customProgramCacheKey = () => 'hexCrystal1';
    this.mesh = new THREE.InstancedMesh(g, mat, CRYSTAL_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, _c.setRGB(1, 1, 1));
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    this.mesh.visible = false; this.mesh.name = 'hexCrystals';
    root.add(this.mesh);
    this.items = [];
  }

  _push(it) {
    if (this.items.length >= CRYSTAL_CAP) this.items.shift().alive = false;
    it.alive = true;
    this.items.push(it);
    return it;
  }

  /**
   * Ring of ice spikes racing outward from (x, z) to radius r (Rime Burst). o: {r, n, height, speed (m/s), hold (s),
   * shatter (bool: burst into ice when they vanish)}.
   */
  erupt(x, z, o = {}) {
    const r = o.r ?? 5, n = o.n ?? 20, h = o.height ?? 1.2, speed = o.speed ?? 30, hold = o.hold ?? 0.35;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (Math.random() - 0.5) * 0.25;
      for (const ring of [0.55, 1.0]) {
        if (ring < 1 && i % 2) continue;
        const d = r * ring * (0.85 + Math.random() * 0.2);
        const tilt = 0.35 + Math.random() * 0.35;                         // lean outward
        this._push({
          mode: 'spike', x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, ax: Math.cos(a), az: Math.sin(a), tilt,
          h: h * (ring < 1 ? 0.7 : 1) * (0.7 + Math.random() * 0.6), w: 0.8 + Math.random() * 0.6, spin: Math.random() * TAU,
          t: -d / speed, hold: hold + Math.random() * 0.1, shatter: o.shatter !== false && Math.random() < 0.3,
        });
      }
    }
  }

  /** A persistent spike (frost field rim, decor): {x, z, h, w, tilt, ax, az, dur}. Melts down at the end. */
  spike(x, z, o = {}) {
    const a = o.angle ?? Math.random() * TAU;
    return this._push({ mode: 'spike', x, z, ax: Math.cos(a), az: Math.sin(a), tilt: o.tilt ?? 0.3, h: o.h ?? 0.9, w: o.w ?? 1, spin: Math.random() * TAU, t: -(o.delay || 0), hold: o.dur ?? 3, shatter: !!o.shatter });
  }

  /**
   * A free shard driven by the caller (orbiting shards): handle.set(x, y, z, dirX, dirY, dirZ, scale), remove().
   */
  shard(o = {}) {
    const it = this._push({ mode: 'free', x: o.x || 0, y: o.y || 1, z: o.z || 0, dx: 0, dy: 1, dz: 0, scale: o.scale ?? 0.6, t: 0 });
    it.set = (x, y, z, dx, dy, dz, s) => { it.x = x; it.y = y; it.z = z; it.dx = dx; it.dy = dy; it.dz = dz; if (s !== undefined) it.scale = s; return it; };
    it.remove = () => { it.alive = false; };
    return it;
  }

  update(dt) {
    let n = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (!it.alive) { this.items.splice(i, 1); continue; }
      it.t += dt;
      if (it.mode === 'spike' && it.t > 0.09 + it.hold + 0.16) {
        it.alive = false; this.items.splice(i, 1);
        if (it.shatter && G.fx) G.fx.burst('frost', it.x, 0.5, it.z, { count: 4, scale: 0.6, speed: 0.8, light: false });
      }
    }
    for (const it of this.items) {
      if (n >= CRYSTAL_CAP) break;
      if (it.mode === 'spike') {
        if (it.t < 0) continue;
        let k;
        if (it.t < 0.09) k = it.t / 0.09;                                // shoot up
        else if (it.t < 0.09 + it.hold) k = 1;
        else k = Math.max(0, 1 - (it.t - 0.09 - it.hold) / 0.16);       // shatter / melt
        // lean outward: rotate the up axis toward (ax, az) by `tilt`
        _d.set(it.ax * Math.sin(it.tilt), Math.cos(it.tilt), it.az * Math.sin(it.tilt)).normalize();
        _q.setFromUnitVectors(_up, _d);
        const hh = it.h / 1.6;
        _p.set(it.x, -it.h * 0.35 * (1 - k), it.z);
        _s.set(it.w * (0.4 + 0.6 * k), hh * k, it.w * (0.4 + 0.6 * k));
      } else {
        _d.set(it.dx, it.dy, it.dz);
        if (_d.lengthSq() < 1e-6) _d.set(0, 1, 0);
        _d.normalize();
        _q.setFromUnitVectors(_up, _d);
        // centre the spike on (x, y, z): its geometry runs 0 → 1.6 along the axis
        _p.set(it.x - _d.x * 0.8 * it.scale, it.y - _d.y * 0.8 * it.scale, it.z - _d.z * 0.8 * it.scale);
        _s.set(it.scale * 0.8, it.scale, it.scale * 0.8);
      }
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(n, _m);
      n++;
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { this.items.length = 0; this.mesh.count = 0; this.mesh.visible = false; }
}

// ============================================================================================== flame walls
const FLAME_CAP = 420;
const FLAME_VERT = /* glsl */`
  attribute vec4 iP;   // x, z, height, width
  attribute vec4 iQ;   // phase, alpha, intensity, seed
  varying vec2 vUv; varying vec4 vQ;
  ${FOG_VERT}
  void main() {
    // cylindrical billboard: always faces the camera around the vertical axis
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 r = normalize(vec3(camRight.x, 0.0, camRight.z));
    vec3 wp = vec3(iP.x, 0.0, iP.y) + r * position.x * iP.w + vec3(0.0, (position.y + 0.5) * iP.z, 0.0);
    vec4 mv = modelViewMatrix * vec4(wp, 1.0);
    gl_Position = projectionMatrix * mv;
    vUv = uv; vQ = iQ;
    vFog = fxFog(-mv.z);
  }`;
const FLAME_FRAG = /* glsl */`
  uniform float uTime;
  varying vec2 vUv; varying vec4 vQ;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  void main() {
    vec2 uv = vUv;
    float t = uTime * 1.5 + vQ.x;
    float n = fxFbm(vec2(uv.x * 2.6 + vQ.w * 7.0, uv.y * 2.0 - t * 2.6));
    float n2 = fxNoise(vec2(uv.x * 6.0 - vQ.w * 3.0, uv.y * 4.5 - t * 4.2));
    float x = (uv.x - 0.5) * 2.0 + (n - 0.5) * 0.55 * uv.y;
    float width = max(0.02, 0.95 - uv.y * 0.8 + (n2 - 0.5) * 0.3);
    float shape = 1.0 - smoothstep(0.0, 1.0, abs(x) / width);
    float h = uv.y + (n - 0.5) * 0.4 - n2 * 0.1;
    float body = shape * (1.0 - smoothstep(0.35, 0.98, h));
    if (body < 0.01) discard;
    vec3 c = mix(vec3(0.42, 0.035, 0.005), vec3(0.85, 0.27, 0.025), smoothstep(0.05, 0.5, body));
    c = mix(c, vec3(0.98, 0.62, 0.22), smoothstep(0.6, 0.98, body) * (1.0 - uv.y));
    float a = smoothstep(0.02, 0.35, body) * smoothstep(0.0, 0.06, uv.y + 0.02);
    float k = vQ.y * (1.0 - vFog * 0.75);
    gl_FragColor = vec4(c * a * k * vQ.z * 0.9, a * k * 0.55);
  }`;

class Flames {
  init(root) {
    const g = quadGeo();
    this.P = dynAttr(FLAME_CAP, 4); this.Q = dynAttr(FLAME_CAP, 4);
    g.setAttribute('iP', this.P); g.setAttribute('iQ', this.Q);
    g.instanceCount = 0;
    this.geo = g; this.attrs = [this.P, this.Q];
    const mat = premultipliedBlend(new THREE.ShaderMaterial({ uniforms: fogUniforms(), vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.visible = false; this.mesh.name = 'hexFlames';
    root.add(this.mesh);
    this.walls = [];
  }

  /**
   * Flame wall along `points` [{x, z}] (≈ 0.5 m apart): two rows of flame tongues per point. o: {height, dur,
   * intensity, rise (s to full height)}. Returns {remove(), alive, tongues}.
   */
  wall(points, o = {}) {
    const H = o.height ?? 2.2;
    const tongues = [];
    for (const p of points) {
      for (let k = 0; k < 2; k++) {
        tongues.push({ x: p.x + (Math.random() - 0.5) * 0.3, z: p.z + (Math.random() - 0.5) * 0.3, h: H * (k ? 0.45 + Math.random() * 0.2 : 0.8 + Math.random() * 0.45), w: k ? 0.7 + Math.random() * 0.3 : 0.85 + Math.random() * 0.3, phase: Math.random() * 20, seed: Math.random(), delay: (p.delay || 0) + Math.random() * 0.05 });
      }
    }
    const w = { tongues, t: 0, dur: o.dur ?? 5, rise: o.rise ?? 0.18, k: o.intensity ?? 1, alive: true };
    w.remove = () => { if (w.alive) { w.dur = Math.min(w.dur, w.t + 0.35); } };
    this.walls.push(w);
    return w;
  }

  update(dt) {
    let n = 0;
    const P = this.P.array, Q = this.Q.array;
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.t += dt;
      if (w.t >= w.dur) { w.alive = false; this.walls.splice(i, 1); }
    }
    for (const w of this.walls) {
      const out = Math.max(0, Math.min(1, (w.dur - w.t) / 0.5));
      for (const tg of w.tongues) {
        if (n >= FLAME_CAP) break;
        const lt = w.t - tg.delay;
        if (lt <= 0) continue;
        const rise = Math.min(1, lt / w.rise);
        const o = n * 4;
        // a burst of extra height when it ignites, settling to a steady burn; the wall sinks as it dies
        const flare = 1 + 0.45 * Math.max(0, 1 - lt / 0.35);
        P[o] = tg.x; P[o + 1] = tg.z; P[o + 2] = tg.h * rise * flare * (0.35 + 0.65 * out); P[o + 3] = tg.w;
        Q[o] = tg.phase; Q[o + 1] = Math.min(1, rise * 1.5) * out; Q[o + 2] = w.k * (1 + 0.3 * Math.max(0, 1 - lt / 0.4)); Q[o + 3] = tg.seed;
        n++;
      }
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) uploadRange(this.attrs, n);
  }

  clear() { this.walls.length = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// ============================================================================================== sigils
const SIGIL_CAP = 32;
export const SIGIL = { veil: 0, storm: 1, comet: 2, frost: 3 };
const SIGIL_VERT = /* glsl */`
  attribute vec4 iP;   // x, z, radius, rotation
  attribute vec4 iC;   // rgb, alpha
  attribute vec4 iS;   // style, seed, y offset, -
  varying vec2 vUv; varying vec4 vC; varying vec4 vS;
  ${FOG_VERT}
  void main() {
    float c = cos(iP.w), s = sin(iP.w);
    vec2 lp = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iP.z * 2.0;
    vec4 mv = modelViewMatrix * vec4(iP.x + lp.x, 0.05 + iS.z, iP.y + lp.y, 1.0);
    gl_Position = projectionMatrix * mv;
    vUv = uv; vC = iC; vS = iS;
    vFog = fxFog(-mv.z);
  }`;
const SIGIL_FRAG = /* glsl */`
  #define TAU 6.28318530718
  uniform float uTime;
  varying vec2 vUv; varying vec4 vC; varying vec4 vS;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  float LW;
  float lineGlow(float d, float w) { w *= LW; return exp(-d * d / (w * w)); }
  void main() {
    LW = vS.w;
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float ang = atan(p.y, p.x);
    float st = vS.x;
    float rings = lineGlow(d - 0.955, 0.022) + 0.75 * lineGlow(d - 0.79, 0.016);
    // rune band: dashes of varying length and height between the rings, like an unknown script
    float seg = (ang / TAU + 0.5) * 30.0;
    float id = floor(seg), f = fract(seg);
    float h = fxHash(vec2(id, vS.y * 31.0));
    float glyph = step(0.3, h) * step(abs(f - 0.5), 0.08 + 0.2 * h) * step(abs(d - 0.872), (0.008 + 0.016 * fract(h * 7.31)) * LW);
    float inner = 0.0;
    if (st < 0.5) {            // veil: hexagram of two triangles
      for (int k = 0; k < 6; k++) {
        float a = float(k) * TAU / 6.0 + TAU / 12.0;
        vec2 nrm = vec2(cos(a), sin(a)), tg = vec2(-nrm.y, nrm.x);
        inner += lineGlow(dot(p, nrm) - 0.37, 0.016) * step(abs(dot(p, tg)), 0.64);
      }
    } else if (st < 1.5) {     // storm: rotating forked spokes
      float sp = pow(abs(cos(ang * 4.0)), 60.0) * smoothstep(0.76, 0.25, d) * smoothstep(0.08, 0.3, d);
      inner = sp + 0.6 * lineGlow(d - 0.45, 0.02);
    } else if (st < 2.5) {     // comet target: rings + four inward chevrons
      float chev = 0.0;
      for (int k = 0; k < 4; k++) {
        float a = float(k) * TAU / 4.0;
        vec2 dir = vec2(cos(a), sin(a)), tg = vec2(-dir.y, dir.x);
        float al = dot(p, dir), ac = dot(p, tg);
        chev += lineGlow(al - 0.55 - abs(ac) * 0.9, 0.02) * step(abs(ac), 0.14);
      }
      inner = chev + 0.8 * lineGlow(d - 0.42, 0.016) + 0.6 * lineGlow(d - 0.16, 0.02);
    } else {                   // frost: six-armed snowflake with side branches
      for (int k = 0; k < 6; k++) {
        float a = float(k) * TAU / 6.0;
        vec2 dir = vec2(cos(a), sin(a)), tg = vec2(-dir.y, dir.x);
        float al = dot(p, dir), ac = dot(p, tg);
        inner += lineGlow(ac, 0.016) * step(0.0, al) * step(al, 0.74);
        float br = abs(ac) - (al - 0.42) * 0.7;
        inner += 0.8 * lineGlow(br, 0.016) * step(0.42, al) * step(al, 0.62);
      }
    }
    float pulse = 0.85 + 0.15 * sin(uTime * 5.0 + vS.y * 10.0);
    float fill = 0.07 * smoothstep(1.0, 0.2, d);
    vec3 c = vC.rgb * ((rings + glyph * 0.9 + inner * 0.85) * pulse + fill);
    gl_FragColor = vec4(c * vC.a * (1.0 - vFog * 0.7), 0.0);
  }`;

class Sigils {
  init(root) {
    const g = quadGeo();
    this.P = dynAttr(SIGIL_CAP, 4); this.C = dynAttr(SIGIL_CAP, 4); this.S = dynAttr(SIGIL_CAP, 4);
    g.setAttribute('iP', this.P); g.setAttribute('iC', this.C); g.setAttribute('iS', this.S);
    g.instanceCount = 0;
    this.geo = g; this.attrs = [this.P, this.C, this.S];
    const mat = additive(new THREE.ShaderMaterial({ uniforms: fogUniforms(), vertexShader: SIGIL_VERT, fragmentShader: SIGIL_FRAG, side: THREE.DoubleSide }));
    mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; this.mesh.name = 'hexSigils';
    root.add(this.mesh);
    this.items = [];
  }

  /**
   * Ground rune circle. o: {radius, color, intensity, style ('veil'|'storm'|'comet'|'frost'), dur (0 = until removed),
   * fadeIn, fadeOut, spin (rad/s), grow (start scale 0..1 → 1), follow (actor), y}. Handle {set(x, z), remove()}.
   */
  add(x, z, o = {}) {
    const it = {
      x, z, r: o.radius ?? 2, rot: Math.random() * TAU, spin: o.spin ?? 0.6, color: o.color ?? 0xb080ff, k: o.intensity ?? 1.4,
      style: SIGIL[o.style] ?? 0, seed: Math.random(), t: 0, dur: o.dur ?? 1, fin: o.fadeIn ?? 0.12, fout: o.fadeOut ?? 0.35,
      grow: o.grow ?? 0.6, follow: o.follow || null, y: o.y ?? 0, alive: true,
    };
    it.set = (nx, nz) => { it.x = nx; it.z = nz; return it; };
    it.remove = () => { if (it.alive) { if (it.dur <= 0 || it.dur > it.t + it.fout) it.dur = it.t + it.fout; } };
    if (this.items.length >= SIGIL_CAP) this.items.shift().alive = false;
    this.items.push(it);
    return it;
  }

  update(dt) {
    let n = 0;
    const P = this.P.array, C = this.C.array, S = this.S.array;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (!it.alive || (it.dur > 0 && it.t >= it.dur)) { it.alive = false; this.items.splice(i, 1); }
    }
    for (const it of this.items) {
      if (it.follow && it.follow.pos) { it.x = it.follow.pos.x; it.z = it.follow.pos.z; }
      it.rot += it.spin * dt;
      const g = it.grow < 1 ? it.grow + (1 - it.grow) * (1 - Math.pow(1 - Math.min(1, it.t / 0.25), 3)) : 1;
      const o = n * 4;
      P[o] = it.x; P[o + 1] = it.z; P[o + 2] = it.r * g; P[o + 3] = it.rot;
      writeColor(C, o, it.color, it.k);
      C[o + 3] = fade(it.t, it.dur, it.fin, it.fout);
      S[o] = it.style; S[o + 1] = it.seed; S[o + 2] = it.y + n * 0.002; S[o + 3] = Math.max(0.22, Math.min(1, 2.2 / Math.max(0.5, it.r)));
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) uploadRange(this.attrs, n);
  }

  clear() { this.items.length = 0; this.geo.instanceCount = 0; this.mesh.visible = false; }
}

// ============================================================================================== storm cloud
const STORM_VERT = /* glsl */`
  varying vec2 vP;
  ${FOG_VERT}
  void main() {
    vP = position.xy;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vFog = fxFog(-mv.z);
  }`;
const STORM_FRAG = /* glsl */`
  uniform float uTime, uAlpha, uFlash;
  uniform vec3 uTint;
  varying vec2 vP;
  ${FOG_FRAG}
  ${NOISE_GLSL}
  void main() {
    float d = length(vP);
    if (d > 1.0) discard;
    float a = atan(vP.y, vP.x);
    float sw = uTime * 0.45 + (1.0 - d) * 2.6;
    vec2 q = vec2(cos(a + sw), sin(a + sw)) * d;
    float n = fxFbm(q * 2.4 + vec2(uTime * 0.04, 0.0));
    float n2 = fxFbm(q * 5.2 - vec2(0.0, uTime * 0.1));
    float cloud = smoothstep(0.32, 0.78, n * 0.7 + n2 * 0.45) * smoothstep(1.0, 0.5, d) * smoothstep(0.14, 0.42, d);
    float alpha = cloud * uAlpha * 0.62 * (1.0 - vFog * 0.6);
    vec3 dark = vec3(0.035, 0.04, 0.06);
    vec3 lit = uTint * (0.15 + 0.5 * n2 * n2) * uFlash * cloud;
    vec3 edge = uTint * 0.06 * smoothstep(0.6, 0.95, d) * cloud;
    gl_FragColor = vec4(dark * alpha + (lit + edge) * uAlpha, alpha);
  }`;

class Storm {
  init(root) {
    this.mat = premultipliedBlend(new THREE.ShaderMaterial({
      uniforms: { ...fogUniforms(), uAlpha: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(0.55, 0.7, 1.0) } },
      vertexShader: STORM_VERT, fragmentShader: STORM_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.visible = false; this.mesh.name = 'hexStorm';
    root.add(this.mesh);
    this.target = 0; this.follow = null; this.radius = 5; this.height = 6.5;
  }

  /** Show / hide the cloud vortex above `follow` (radius m, height m). */
  set(on, follow, radius, height) {
    this.target = on ? 1 : 0;
    if (follow) this.follow = follow;
    if (radius) this.radius = radius;
    if (height) this.height = height;
    if (on) this.mesh.visible = true;
  }

  /** Lightning lights the cloud from inside. */
  flash(k = 1) { this.mat.uniforms.uFlash.value = Math.max(this.mat.uniforms.uFlash.value, k); }

  update(dt, realDt) {
    const u = this.mat.uniforms;
    u.uAlpha.value += (this.target - u.uAlpha.value) * Math.min(1, realDt * 3);
    u.uFlash.value = Math.max(0, u.uFlash.value - realDt * 8);
    if (this.follow && this.follow.pos) this.mesh.position.set(this.follow.pos.x, this.height, this.follow.pos.z);
    this.mesh.scale.setScalar(this.radius * (0.9 + 0.1 * u.uAlpha.value));
    if (this.target === 0 && u.uAlpha.value < 0.01) this.mesh.visible = false;
  }

  clear() { this.target = 0; this.mat.uniforms.uAlpha.value = 0; this.mesh.visible = false; }
}

// ============================================================================================== facade
export class HexFx {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'hexFx';
    this.streaks = new Streaks();
    this.glows = new Glows();
    this.comets = new Comets();
    this.blasts = new Blasts();
    this.crystals = new Crystals();
    this.flames = new Flames();
    this.sigils = new Sigils();
    this.storm = new Storm();
  }

  init() {
    G.scene.add(this.root);
    this.streaks.init(this.root);
    this.glows.init(this.root);
    this.comets.init(this.root, this.streaks, this.glows);
    this.blasts.init(this.root);
    this.crystals.init(this.root);
    this.flames.init(this.root);
    this.sigils.init(this.root);
    this.storm.init(this.root);
  }

  update(dt, realDt) {
    this.comets.update(dt);      // before streaks / glows: comets move their tail + halo handles
    this.streaks.update(dt);
    this.glows.update(dt);
    this.blasts.update(dt);
    this.crystals.update(dt);
    this.flames.update(dt);
    this.sigils.update(dt);
    this.storm.update(dt, realDt);
  }

  clear() {
    this.comets.clear(); this.streaks.clear(); this.glows.clear(); this.blasts.clear();
    this.crystals.clear(); this.flames.clear(); this.sigils.clear(); this.storm.clear();
  }

  info() {
    return {
      streaks: this.streaks.items.length, glows: this.glows.items.length, comets: this.comets.items.length, blasts: this.blasts.items.length,
      crystals: this.crystals.items.length, flameWalls: this.flames.walls.length, flameTongues: this.flames.geo.instanceCount,
      sigils: this.sigils.items.length, storm: this.storm.mesh.visible,
    };
  }

  /** Compile every Hexweaver shader before the first cast: one of everything far below the ground, compile, release. */
  async warmup() {
    const r = G.renderer, cam = G.camera;
    if (!r || !cam || this._warm) return;
    this._warm = true;
    const y = -60;
    this.streaks.add({ x1: 0, y1: y, z1: 0, x2: 1, y2: y, z2: 0, dur: 0 });
    this.glows.add({ x: 0, y, z: 0, dur: 0 });
    this.comets.launch({ x: 0, z: 0, from: { x: 0, y, z: 0 }, dur: 999, light: false, trail: false });
    this.blasts.add(0, y, 0, { dur: 999 });
    this.crystals.shard({ x: 0, y, z: 0 });
    this.flames.wall([{ x: 0, z: 0 }], { dur: 999 });
    this.sigils.add(0, 0, { dur: 0 });
    this.storm.mesh.visible = true; this.storm.target = 1;   // alpha ~0: compiled + rendered, never seen
    this.update(0.001, 0.001);
    for (const w of this.flames.walls) w.t = 1;
    this.flames.update(0);
    for (const m of [this.flames.mesh, this.sigils.mesh, this.storm.mesh]) m.position.y = y;
    try {
      if (r.compileAsync) await r.compileAsync(this.root, cam, G.scene); else r.compile(this.root, cam, G.scene);
      // compile() builds the canvas variant; the game renders into the composer's HalfFloat target (no tone mapping,
      // linear output), a different program key — one real frame through the composer builds the variant in use
      this.update(0, 0);
      if (G.post) G.post.render(0); else r.render(G.scene, cam);
    } catch (e) { /* optimisation only */ }
    for (const m of [this.flames.mesh, this.sigils.mesh, this.storm.mesh]) m.position.y = 0;
    this.clear();
    this.update(0, 0);
  }
}
