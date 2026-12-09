// Gravecaller visuals the generic G.fx kit does not have (pooled, one draw call each, compiled at game:ready).
// Original look: bone, shadow and a sickly green spectral light (violet only at the edges of curses).
//   sigils  flat additive ground sigils: raise · curse · legion · wail wave · blast ring · golem cracks; items can follow
//           an actor (curse rings under cursed enemies) and return a handle {remove(), alive}
//   marks   curse marks: a floating rune glyph over every cursed enemy (billboards, fed every frame)
//   bones   Ossuary Shell: lit bone fragments orbiting the hero (driven by the shell state object)
//   ribs    curved bone ribs that claw out of the ground and close over a spot (raise, golem, shell burst)
//   + burst presets registered on G.fx: grave_wisp, grave_flare, grave_bone_rise, grave_blast, grave_curse,
//     grave_wail, grave_soul, grave_drain
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/G.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _e = new THREE.Euler();
const TAU = Math.PI * 2;

/** Sickly spectral green (HDR-ish linear) + the violet used at the rim of curses. */
export const GRAVE_GREEN = 0x6aff8a;
export const GRAVE_GREEN_DEEP = 0x2ad05a;
export const GRAVE_VIOLET = 0x9a50d0;

/** Premultiplied additive blending that leaves the destination alpha alone (same as the Ironclad avatar sigil). */
function additive(mat) {
  mat.transparent = true; mat.depthWrite = false;
  mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
  return mat;
}

// ================================================================================================ sigils
export const SIGIL = { raise: 0, curse: 1, legion: 2, wave: 3, blast: 4, golem: 5 };
const SIGIL_CAP = 96;
const SIGIL_VERT = /* glsl */`
  attribute vec4 aP;            // x alpha, y time, z style, w seed
  varying vec2 vUv; varying vec4 vP;
  void main() { vUv = uv; vP = aP; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const SIGIL_FRAG = /* glsl */`
  uniform vec3 uGreen; uniform vec3 uViolet; uniform vec3 uPale;
  varying vec2 vUv; varying vec4 vP;
  float ring(float d, float r, float w) { float x = (d - r) / w; return exp(-x * x); }
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float a = atan(p.y, p.x);
    float t = vP.y, st = vP.z, sd = vP.w, al = vP.x;
    vec3 col = uGreen; float v = 0.0;
    if (st < 0.5) {                       // raise: double ring, rotating rune ticks, five claw spokes, glowing core
      float runes = step(0.62, fract(a * 2.546 + t * 0.35 + sd)) * ring(d, 0.73, 0.045);
      float spokes = pow(abs(cos(a * 2.5 - t * 0.5 + sd * 6.0)), 26.0) * smoothstep(0.9, 0.3, d) * smoothstep(0.08, 0.3, d);
      v = ring(d, 0.92, 0.035) + 0.75 * ring(d, 0.56, 0.028) + 0.9 * runes + 0.8 * spokes + 0.7 * exp(-d * 5.0);
      col = mix(uGreen, uViolet, smoothstep(0.75, 1.0, d) * 0.35);
    } else if (st < 1.5) {                // curse: circle + turning inverted triangle + a slit eye, violet rim
      float k = 2.0943951;
      float aa = mod(a + 1.5707963 + t * 0.6 + sd, k) - k * 0.5;
      float tri = d * cos(aa);
      float triLine = exp(-pow((tri - 0.36) / 0.035, 2.0)) * step(d, 0.76);
      float eye = smoothstep(0.03, 0.0, abs(p.y) - 0.13 * max(0.0, 1.0 - pow(p.x / 0.3, 2.0))) * step(abs(p.x), 0.3);
      float pupil = exp(-dot(p, p) * 140.0);
      v = ring(d, 0.9, 0.04) + 0.9 * triLine + 0.55 * eye + 1.2 * pupil + 0.25 * ring(d, 0.62, 0.06);
      col = mix(uGreen, uViolet, smoothstep(0.55, 0.95, d) * 0.75 + pupil * 0.3);
    } else if (st < 2.5) {                // legion: wide banded circle, many ticks, spiral arms
      float ticks = step(0.72, fract(a * 3.8197 - t * 0.3)) * ring(d, 0.87, 0.009);
      float skulls = step(0.86, fract(a * 1.9099 + t * 0.15)) * ring(d, 0.91, 0.01) * 0.7;
      v = ring(d, 0.965, 0.008) + 0.45 * ring(d, 0.82, 0.007) + 0.7 * ticks + skulls + 0.25 * ring(d, 0.35, 0.015) + 0.15 * exp(-d * 6.0);
      col = mix(uGreen, uViolet, smoothstep(0.85, 1.0, d) * 0.4);
    } else if (st < 3.5) {                // wail wave: a rippling pale band at the edge (the scream travelling outward)
      float rip = 0.65 + 0.35 * sin(a * 17.0 + t * 14.0 + sd * 9.0);
      v = ring(d, 0.9, 0.07) * rip + 0.35 * ring(d, 0.78, 0.12);
      col = mix(uPale, uGreen, 0.35);
    } else if (st < 4.5) {                // blast ring
      v = ring(d, 0.86, 0.09) + 0.4 * ring(d, 0.6, 0.15);
      col = mix(uGreen, uViolet, 0.25);
    } else {                              // golem: jagged cracks radiating out of a ring
      float cr = pow(abs(sin(a * 7.0 + sin(d * 13.0 + sd * 5.0) * 0.35)), 46.0) * smoothstep(1.0, 0.12, d);
      v = 1.1 * cr + ring(d, 0.93, 0.025) + 0.3 * exp(-d * 5.0);
    }
    gl_FragColor = vec4(col * v * al, 0.0);
  }`;

class Sigils {
  init(root) {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.attr = new THREE.InstancedBufferAttribute(new Float32Array(SIGIL_CAP * 4), 4);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aP', this.attr);
    this.mat = additive(new THREE.ShaderMaterial({
      uniforms: {
        uGreen: { value: new THREE.Color(GRAVE_GREEN).multiplyScalar(0.62) },
        uViolet: { value: new THREE.Color(GRAVE_VIOLET).multiplyScalar(0.8) },
        uPale: { value: new THREE.Color(0xb8f0c8).multiplyScalar(0.5) },
      },
      vertexShader: SIGIL_VERT, fragmentShader: SIGIL_FRAG,
    }));
    this.mesh = new THREE.InstancedMesh(geo, this.mat, SIGIL_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'graveSigils';
    root.add(this.mesh);
    this.items = [];
  }

  /**
   * Add a sigil. opts: {style (SIGIL.*), r (end radius), r0 (start radius, default r), dur (s; 0 = until removed),
   * fadeIn, fadeOut (s), intensity, spin (rad/s), follow (actor: tracks its position while that life lasts), y}.
   * Returns a handle {remove(), set({x, z, r, intensity}), alive}.
   */
  add(x, z, o = {}) {
    if (this.items.length >= SIGIL_CAP) this.items.shift().alive = false;
    const it = {
      x, z, y: o.y ?? 0.05, style: o.style ?? SIGIL.raise, r: o.r ?? 2, r0: o.r0 ?? o.r ?? 2, dur: o.dur ?? 1.2, t: 0,
      fadeIn: o.fadeIn ?? 0.12, fadeOut: o.fadeOut ?? 0.4, k: o.intensity ?? 1, spin: o.spin ?? 0.6, rot: Math.random() * TAU,
      seed: Math.random(), follow: o.follow || null, fid: o.follow ? o.follow.id : 0, alive: true, ending: -1, ease: o.ease ?? 'out',
    };
    it.remove = () => { if (it.alive && it.ending < 0) { it.ending = it.t; } };
    it.set = (s) => { if (s.x !== undefined) it.x = s.x; if (s.z !== undefined) it.z = s.z; if (s.r !== undefined) it.r = s.r; if (s.intensity !== undefined) it.k = s.intensity; };
    this.items.push(it);
    return it;
  }

  update(dt) {
    let n = 0;
    const A = this.attr.array;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      if (it.follow) {
        const f = it.follow;
        if (!f.alive || f.id !== it.fid) { if (it.ending < 0) it.ending = it.t; }
        else { it.x = f.pos.x; it.z = f.pos.z; }
      }
      const endAt = it.ending >= 0 ? it.ending + it.fadeOut : (it.dur > 0 ? it.dur : Infinity);
      if (it.t >= endAt) { it.alive = false; this.items.splice(i, 1); }
    }
    for (const it of this.items) {
      if (n >= SIGIL_CAP) break;
      const endAt = it.ending >= 0 ? it.ending + it.fadeOut : (it.dur > 0 ? it.dur : Infinity);
      let a = Math.min(1, it.t / Math.max(0.01, it.fadeIn));
      const left = endAt - it.t;
      if (left < it.fadeOut) a *= Math.max(0, left / Math.max(0.01, it.fadeOut));
      const u = it.dur > 0 ? Math.min(1, it.t / it.dur) : 1;
      const e = it.ease === 'linear' ? u : 1 - (1 - u) * (1 - u) * (1 - u);
      const r = it.r0 + (it.r - it.r0) * e;
      it.rot += it.spin * dt;
      _q.setFromAxisAngle(_p.set(0, 1, 0), it.rot);
      _m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(r * 2, 1, r * 2));
      this.mesh.setMatrixAt(n, _m);
      A[n * 4] = a * it.k; A[n * 4 + 1] = it.t; A[n * 4 + 2] = it.style; A[n * 4 + 3] = it.seed;
      n++;
    }
    this.mesh.count = n;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.attr.needsUpdate = true; }
  }

  clear() { for (const it of this.items) it.alive = false; this.items.length = 0; this.mesh.count = 0; }
}

// ================================================================================================ curse marks
const MARK_CAP = 160;
const MARK_FRAG = /* glsl */`
  uniform vec3 uGreen; uniform vec3 uViolet;
  varying vec2 vUv; varying vec4 vP;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float t = vP.y;
    // a hooked rune: ring, a down-pointing drop (the wilting) and two short bars
    float ringV = exp(-pow((d - 0.78) / 0.07, 2.0));
    vec2 q = p - vec2(0.0, 0.05);
    float drop = smoothstep(0.06, 0.0, abs(length(vec2(q.x * (1.0 + q.y * 1.4), q.y)) - 0.32)) * step(q.y, 0.35);
    float bars = smoothstep(0.05, 0.0, abs(p.y + 0.52)) * step(abs(p.x), 0.32) * 0.8;
    float core = exp(-dot(q, q) * 30.0);
    float pulse = 0.75 + 0.25 * sin(t * 6.0);
    float v = (ringV * 0.8 + drop + bars + core * 0.6) * pulse;
    vec3 col = mix(uGreen, uViolet, smoothstep(0.55, 0.9, d));
    gl_FragColor = vec4(col * v * vP.x, 0.0);
  }`;

class Marks {
  init(root) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.attr = new THREE.InstancedBufferAttribute(new Float32Array(MARK_CAP * 4), 4);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aP', this.attr);
    this.mat = additive(new THREE.ShaderMaterial({
      uniforms: { uGreen: { value: new THREE.Color(GRAVE_GREEN).multiplyScalar(1.15) }, uViolet: { value: new THREE.Color(GRAVE_VIOLET).multiplyScalar(1.3) } },
      vertexShader: SIGIL_VERT, fragmentShader: MARK_FRAG,
    }));
    this.mesh = new THREE.InstancedMesh(geo, this.mat, MARK_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.name = 'graveMarks';
    root.add(this.mesh);
    this.list = [];       // [{a: actor, alpha}] fed by the curse logic every frame
    this.t = 0;
  }

  /** Draw a mark over each actor in `entries` [{a, alpha}] this frame. */
  feed(entries) { this.list = entries; }

  update(dt) {
    this.t += dt;
    const cam = G.camera;
    let n = 0;
    const A = this.attr.array;
    for (const e of this.list) {
      if (n >= MARK_CAP) break;
      const a = e.a;
      if (!a || !a.alive || a._visible === false) continue;
      const h = (a.height || 1.6) * (a.scale || 1);
      const bob = Math.sin(this.t * 2.6 + a.id) * 0.08;
      _p.set(a.pos.x, h + 0.55 + (a.yOff || 0) + bob, a.pos.z);
      const s = 0.62 * (0.9 + 0.1 * Math.sin(this.t * 4 + a.id));
      _m.compose(_p, cam ? cam.quaternion : _q.identity(), _s.set(s, s, s));
      this.mesh.setMatrixAt(n, _m);
      A[n * 4] = e.alpha ?? 1; A[n * 4 + 1] = this.t + a.id * 0.37; A[n * 4 + 2] = 0; A[n * 4 + 3] = 0;
      n++;
    }
    this.mesh.count = n;
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.attr.needsUpdate = true; }
  }

  clear() { this.list = []; this.mesh.count = 0; }
}

// ================================================================================================ orbiting bones
const BONE_CAP = 24;
function boneGeometry() {
  const shaft = new THREE.CylinderGeometry(0.05, 0.042, 0.5, 6).rotateZ(Math.PI / 2);
  const knobs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) knobs.push(new THREE.SphereGeometry(0.075, 6, 5).translate(sx * 0.27, 0, sz * 0.045));
  const g = mergeGeometries([shaft.toNonIndexed(), ...knobs.map((k) => k.toNonIndexed())]);
  g.scale(1.35, 1.35, 1.35);   // chunky: it must read at the 22 m game camera
  g.computeVertexNormals();
  return g;
}

class Bones {
  init(root) {
    this.mesh = new THREE.InstancedMesh(boneGeometry(), new THREE.MeshStandardMaterial({
      color: 0xb8ad94, roughness: 0.7, metalness: 0.0, emissive: GRAVE_GREEN_DEEP, emissiveIntensity: 0.2, flatShading: true,
    }), BONE_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.name = 'graveBones';
    root.add(this.mesh);
    this.orbits = [];     // shell states: {actor, n, r, phase, k (0..1 grow), alive}
    this.trailT = 0;
  }

  attach(state) { if (!this.orbits.includes(state)) this.orbits.push(state); }
  detach(state) { const i = this.orbits.indexOf(state); if (i >= 0) this.orbits.splice(i, 1); }

  /** World position of bone i of a shell state (gameplay uses the same formula for hits). */
  bonePos(st, i, out = { x: 0, y: 0, z: 0 }) {
    const a = st.phase + (i / st.n) * TAU;
    const r = st.r * st.k;
    out.x = st.actor.pos.x + Math.cos(a) * r;
    out.z = st.actor.pos.z + Math.sin(a) * r;
    out.y = 1.05 + Math.sin(st.phase * 1.7 + i * 2.1) * 0.22;
    return out;
  }

  update(dt) {
    let n = 0;
    this.trailT -= dt;
    const trail = this.trailT <= 0;
    if (trail) this.trailT = 0.07;
    const bp = { x: 0, y: 0, z: 0 };
    for (const st of this.orbits) {
      if (!st.actor || !st.alive) continue;
      for (let i = 0; i < st.n && n < BONE_CAP; i++) {
        this.bonePos(st, i, bp);
        const a = st.phase + (i / st.n) * TAU;
        // tumbling along the orbit: long axis roughly tangential, spinning about it
        _e.set(st.phase * 3 + i, -a + Math.PI / 2, 0.5 * Math.sin(st.phase * 2 + i), 'YXZ');
        _q.setFromEuler(_e);
        const s = Math.max(0.01, st.k);
        _m.compose(_p.set(bp.x, bp.y, bp.z), _q, _s.set(s, s, s));
        this.mesh.setMatrixAt(n++, _m);
        if (trail && G.fx && st.k > 0.5) G.fx.burst('grave_wisp', bp.x, bp.y, bp.z, { count: 1, scale: 0.5, speed: 0.3, light: false });
      }
    }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { this.orbits.length = 0; this.mesh.count = 0; }
}

// ================================================================================================ bone ribs
const RIB_CAP = 220;
function ribGeometry() {
  const H = 1.0;
  const g = new THREE.ConeGeometry(0.12, H, 6, 6).translate(0, H / 2, 0);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color(0x2c271f), cMid = new THREE.Color(0xb8ae94), cTip = new THREE.Color(0xf2ead6), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const h = y / H;
    // bend toward +X (claw / rib curve) and flatten the cross-section a little
    pos.setXYZ(i, x * (1 - 0.25 * h) + 0.42 * h * h, y, z * 0.75);
    c.copy(h < 0.35 ? cBase : cMid).lerp(h < 0.35 ? cMid : cTip, h < 0.35 ? h / 0.35 : (h - 0.35) / 0.65);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

class Ribs {
  init(root) {
    this.mesh = new THREE.InstancedMesh(ribGeometry(), new THREE.MeshStandardMaterial({
      color: 0xffffff, vertexColors: true, roughness: 0.7, metalness: 0, flatShading: true, emissive: GRAVE_GREEN_DEEP, emissiveIntensity: 0.16,
    }), RIB_CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.name = 'graveRibs';
    root.add(this.mesh);
    this.items = [];
  }

  _push(it) { if (this.items.length >= RIB_CAP) this.items.shift(); this.items.push(it); }

  /**
   * A ring of `n` ribs around (x, z) that curve inward and close over the spot (a ribcage clawing out of the ground).
   * opts: {r, h, hold, delay, inward (true: tips lean to the centre), close (extra inward lean during the hold)}.
   */
  ring(x, z, { n = 7, r = 0.9, h = 1.1, hold = 0.45, delay = 0, inward = true, close = 0.35 } = {}) {
    const off = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU + (Math.random() - 0.5) * 0.25;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      // local +X (the curve) must point at the centre: yaw so that +X → (−cos a, −sin a)
      const yaw = Math.atan2(Math.sin(a), -Math.cos(a)) + (inward ? 0 : Math.PI);
      // lean < 0 tips the rib toward its curve (the centre); `close` adds more of it during the hold
      this._push({ x: px, z: pz, yaw, tilt: inward ? -0.12 : -0.3, close: inward ? close : 0.2, h: h * (0.8 + Math.random() * 0.4), w: 0.9 + Math.random() * 0.4, t: -delay - i * 0.015, hold });
    }
  }

  /** Random ribs bursting out around (x, z). opts: {n, r, h, hold, delay}. */
  burst(x, z, { n = 6, r = 1.2, h = 1.0, hold = 0.3, delay = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r;
      this._push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, yaw: Math.random() * TAU, tilt: (Math.random() - 0.5) * 0.6, close: 0, h: h * (0.6 + Math.random() * 0.6), w: 0.8 + Math.random() * 0.5, t: -delay - Math.random() * 0.08, hold });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) { const s = this.items[i]; s.t += dt; if (s.t > 0.14 + s.hold + 0.4) this.items.splice(i, 1); }
    let n = 0;
    for (const s of this.items) {
      if (s.t < 0) continue;
      let k, lean = s.tilt;
      if (s.t < 0.14) { const u = s.t / 0.14; k = 1 - (1 - u) * (1 - u); }
      else if (s.t < 0.14 + s.hold) { k = 1; lean -= s.close * Math.min(1, (s.t - 0.14) / Math.max(0.05, s.hold)); }
      else { k = Math.max(0, 1 - (s.t - 0.14 - s.hold) / 0.4); lean -= s.close; }
      _e.set(0, s.yaw, lean, 'YXZ');
      _q.setFromEuler(_e);
      _m.compose(_p.set(s.x, -s.h * 1.02 * (1 - k), s.z), _q, _s.set(s.w, s.h, s.w));
      this.mesh.setMatrixAt(n++, _m);
    }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { this.items.length = 0; this.mesh.count = 0; }
}

// ================================================================================================ burst presets
const BONE_COLS = [0xeee4cc, 0xd8ccb0, 0xf6f0e2];
export const GRAVE_PRESETS = {
  grave_wisp: {
    count: [6, 10], speed: [0.4, 1.4], dir: 'up', spread: 1.0, gravity: -1.6, drag: 1.5, life: [0.55, 1.1], size: [0.3, 0.05],
    colors: [0x7dff9a, 0x46e070, 0xb8ffc8], end: 0x0a5a20, alpha: 1, intensity: 2.0, blend: 'add', shape: 'wisp', stretch: 0.08,
    orbit: [0.8, 2.2], spawnRadius: 0.35,
  },
  grave_soul: {
    count: [6, 10], speed: [0.4, 1.3], dir: 'up', spread: 0.5, gravity: -1.0, drag: 0.8, life: [1.0, 1.9], size: [0.16, 0.04],
    colors: [0x9affb0, 0x5aff80, 0xd8ffe0], end: 0x1a7a3a, alpha: 1, intensity: 3.2, blend: 'add', hardness: 2.2, flicker: 0.5,
    orbit: [0.3, 1.0], spawnRadius: 0.5,
  },
  grave_flare: {
    layers: [
      { count: [1, 1], speed: [0, 0], life: [0.1, 0.16], size: [1.4, 0.5], colors: [0x8affa8], end: 0x2ad05a, intensity: 0.9, blend: 'add', hardness: 1.2, fadeIn: 0 },
      { count: [10, 16], speed: [2.5, 6.5], dir: 'hemi', gravity: 4, drag: 2.2, life: [0.25, 0.55], size: [0.11, 0.03],
        colors: [0xb8ffc8, 0x6aff8a, 0xe8fff0], end: 0x1a9a3a, alpha: 1, intensity: 2.4, blend: 'add', shape: 'spark', stretch: 0.06 },
      { count: [6, 9], speed: [0.6, 1.6], dir: 'up', spread: 0.9, gravity: -2, drag: 1.4, life: [0.6, 1.1], size: [0.32, 0.05],
        colors: [0x7dff9a, 0x46e070], end: 0x0a5a20, alpha: 1, intensity: 2.0, blend: 'add', shape: 'wisp', stretch: 0.08, orbit: [1, 2.4], spawnRadius: 0.4 },
    ],
    light: { color: 0x5aff8a, intensity: 14, ttl: 0.35, distance: 8 },
  },
  grave_bone_rise: {
    layers: [
      { count: [12, 18], speed: [2.8, 6], dir: 'cone', spread: 0.55, gravity: 15, drag: 0.7, life: [0.5, 0.95], size: [0.24, 0.15],
        colors: BONE_COLS, end: 0x9a9078, alpha: 1, blend: 'alpha', shape: 'shard', spin: 14, floor: 'bounce', fadeOut: 5, spawnRadius: 0.5 },
      { count: [5, 8], speed: [0.6, 1.8], dir: 'ring', ringRadius: 0.5, up: 0.25, gravity: -0.3, drag: 2.6, life: [0.55, 1.0], size: [0.5, 1.4],
        colors: [0x6c665a, 0x7a7366], end: 0x4a463e, alpha: 0.42, blend: 'alpha', shape: 'smoke', grow: 0.5, fadeIn: 0.08, spawnHeight: [0.05, 0.3] },
      { debris: 'bone', count: [2, 4], strength: 3.5 },
    ],
  },
  grave_blast: {
    layers: [
      { count: [8, 12], speed: [1.6, 4.2], dir: 'sphere', gravity: -0.6, drag: 2.6, life: [0.55, 1.1], size: [0.9, 2.4],
        colors: [0x120c18, 0x1c1226, 0x0c140e], end: 0x050407, alpha: 0.78, blend: 'alpha', shape: 'smoke', grow: 0.6, fadeIn: 0.05, spawnHeight: [0.2, 1.0] },
      { count: [10, 16], speed: [1.2, 3.4], dir: 'up', spread: 0.8, gravity: -3.5, drag: 2.2, life: [0.3, 0.65], size: [0.9, 0.3],
        colors: [0x5aff7a, 0x2ad05a, 0x9affb0], end: 0x0a3a14, alpha: 0.9, intensity: 1.1, blend: 'add', shape: 'flame', rotate: false, spawnRadius: 0.7, fadeIn: 0.08 },
      { count: [12, 18], speed: [3, 7], dir: 'hemi', gravity: 15, drag: 0.8, life: [0.5, 0.9], size: [0.22, 0.14],
        colors: BONE_COLS, end: 0x9a9078, alpha: 1, blend: 'alpha', shape: 'shard', spin: 14, floor: 'bounce', fadeOut: 5 },
      { count: [8, 12], speed: [1, 3], dir: 'sphere', gravity: -1.6, drag: 1.6, life: [0.5, 1.0], size: [0.3, 0.06], spawnRadius: 0.5,
        colors: [0x9a50d0, 0x6a2a9a, 0x7dff9a], end: 0x1a0a28, alpha: 1, intensity: 2.2, blend: 'add', shape: 'wisp', stretch: 0.08, orbit: [1.5, 3] },
      { debris: 'flesh', count: [2, 4], strength: 5.5 },
      { debris: 'bone', count: [2, 4], strength: 6 },
    ],
    light: { color: 0x4aff7a, intensity: 18, ttl: 0.35, distance: 9 },
  },
  grave_curse: {
    count: [10, 16], speed: [0.3, 1.0], dir: 'down', spread: 0.8, gravity: 1.2, drag: 1.4, life: [0.6, 1.1], size: [0.3, 0.05],
    colors: [0x9a50d0, 0x6aff8a, 0xb880ff], end: 0x1a0a28, alpha: 1, intensity: 2.0, blend: 'add', shape: 'wisp', stretch: 0.1,
    orbit: [0.6, 1.6], spawnRadius: 0.6, spawnHeight: [1.4, 2.4],
  },
  grave_wail: {
    count: [26, 34], speed: [6, 10], dir: 'ring', ringRadius: 0.8, up: 0.25, gravity: -0.5, drag: 1.8, life: [0.45, 0.85], size: [0.42, 0.08],
    colors: [0xe0ffe8, 0x9affb8, 0xc8f0ff], end: 0x2a6a3a, alpha: 1, intensity: 1.7, blend: 'add', shape: 'wisp', stretch: 0.12, spawnHeight: [0.5, 1.6],
  },
  grave_drain: {
    count: [2, 3], speed: [0.2, 0.6], dir: 'up', spread: 0.6, gravity: -0.6, drag: 1.2, life: [0.4, 0.7], size: [0.22, 0.05],
    colors: [0x7dff9a, 0xb8ffc8], end: 0x1a6a2a, alpha: 1, intensity: 2.6, blend: 'add', shape: 'wisp', stretch: 0.1, spawnHeight: [0.6, 1.4],
  },
};

// ================================================================================================ facade
export class GraveFx {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'graveFx';
    this.sigils = new Sigils();
    this.marks = new Marks();
    this.bones = new Bones();
    this.ribs = new Ribs();
  }

  init() {
    G.scene.add(this.root);
    this.sigils.init(this.root);
    this.marks.init(this.root);
    this.bones.init(this.root);
    this.ribs.init(this.root);
    if (G.fx && G.fx.definePreset) for (const k in GRAVE_PRESETS) G.fx.definePreset(k, GRAVE_PRESETS[k]);
  }

  update(dt) {
    if (!(dt > 0)) dt = 0;
    this.sigils.update(dt);
    this.marks.update(dt);
    this.bones.update(dt);
    this.ribs.update(dt);
  }

  clear() { this.sigils.clear(); this.marks.clear(); this.ribs.clear(); }

  /** A green particle streak from a to b (soul link / drain): `n` puffs along the line. */
  streak(x1, y1, z1, x2, y2, z2, { n = 8, preset = 'grave_drain', scale = 0.7 } = {}) {
    if (!G.fx) return;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      G.fx.burst(preset, x1 + (x2 - x1) * u, y1 + (y2 - y1) * u + Math.sin(u * Math.PI) * 0.6, z1 + (z2 - z1) * u, { count: 1, scale, speed: 0.3, light: false });
    }
  }

  /** Compile every grave shader before the first cast (no first-use hitch): one of everything below the ground. */
  async warmup() {
    const r = G.renderer, cam = G.camera;
    if (!r || !cam || this._warm) return;
    this._warm = true;
    const s = this.sigils.add(0, 0, { y: -40, r: 1, dur: 0 });
    this.marks.feed([]);
    const st = { actor: { pos: { x: 0, z: 0 } }, n: 1, r: 1, phase: 0, k: 1, alive: true };
    this.bones.attach(st);
    this.ribs.items.push({ x: 0, z: 0, yaw: 0, tilt: 0, close: 0, h: 1, w: 1, t: 0.2, hold: 1 });
    this.update(0);
    this.marks.mesh.count = 1;
    this.bones.mesh.count = 1;
    try { if (r.compileAsync) await r.compileAsync(this.root, cam, G.scene); else r.compile(this.root, cam, G.scene); } catch (e) { /* optimisation only */ }
    s.alive = false; this.sigils.items.length = 0;
    this.bones.detach(st);
    this.ribs.clear();
    this.update(0);
  }
}
