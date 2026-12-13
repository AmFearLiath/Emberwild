// Shockwaves: expanding ground ring (thin bright front, soft noisy band behind it) + a short glowing wall that
// rises and fades + a radial dust ring + a light flash (+ optional crack decal / stone debris). Pooled meshes.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, NOISE_GLSL, linColor } from './common.js';
import { groundY } from '../../world/ground.js';

const PLANE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const WALL = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0);

const UV_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const RING_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uAlpha, uK, uSeed, uEdge;
  varying vec2 vUv;
  ${NOISE_GLSL}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float ang = atan(p.y, p.x);
    float n = fxNoise(vec2(ang * 5.0 + uSeed * 9.0, d * 3.0 - uK * 4.0));
    float front = exp(-pow((d - (1.0 - uEdge)) / uEdge, 2.0));
    float band = smoothstep(0.45, 1.0 - uEdge, d) * (1.0 - smoothstep(1.0 - uEdge, 1.0, d)) * (0.45 + 0.9 * n);
    // the soft band behind the front stays faint: on big radii a bright band became a filled peach disc under bloom
    float a = (front * 1.5 + band * 0.12) * uAlpha;
    gl_FragColor = vec4(uColor * a, 0.0);
  }`;

const WALL_VERT = /* glsl */`
  varying vec2 vUv;
  varying float vEdge;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vEdge = 1.0 - abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }`;

const WALL_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uAlpha, uK, uSeed;
  varying vec2 vUv;
  varying float vEdge;
  ${NOISE_GLSL}
  void main() {
    float y = vUv.y;
    float n = fxNoise(vec2(vUv.x * 28.0 + uSeed * 5.0, y * 2.0 - uK * 3.0));
    // only the wall's silhouette glows: seen from the iso camera the faces of a pale additive cylinder filled in to a
    // translucent dome over the whole fight
    float a = pow(max(0.0, 1.0 - y), 2.2) * (0.5 + 0.8 * n) * (0.06 + 0.94 * pow(vEdge, 2.4)) * uAlpha;
    gl_FragColor = vec4(uColor * a, 0.0);
  }`;

function addMat(frag, vert) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uK: { value: 0 }, uSeed: { value: 0 }, uEdge: { value: 0.06 }, uTime: FX_UNIFORMS.uTime },
    vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  return m;
}

export class ShockSystem {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'shockwaves';
    this.pool = []; this.live = [];
    this.fx = null;
  }

  init() { G.scene.add(this.group); }

  _make() {
    const ring = new THREE.Mesh(PLANE, addMat(RING_FRAG, UV_VERT));
    const wall = new THREE.Mesh(WALL, addMat(WALL_FRAG, WALL_VERT));
    ring.renderOrder = 6; wall.renderOrder = 12;
    ring.frustumCulled = false; wall.frustumCulled = false;
    const g = new THREE.Group();
    g.add(ring, wall);
    return { g, ring, wall, t: 0, dur: 0.5, r0: 0.3, r1: 3, h: 0.9 };
  }

  /**
   * Shockwave at (x, z). opts: {radius (m, 4), color, dur (s, 0.5), height (wall m, 0.9), intensity, dust (bool),
   * light (bool), decal ('crack'|'slam'|'scorch'|'frost'|null), debris (count of stone chunks), startRadius}.
   */
  shockwave(x, z, opts = {}) {
    const e = this.pool.pop() || this._make();
    const R = opts.radius ?? 4;
    e.t = 0; e.dur = opts.dur ?? 0.5; e.r1 = R; e.r0 = opts.startRadius ?? R * 0.08; e.h = opts.height ?? Math.min(1.4, 0.45 + R * 0.12);
    const c = linColor(opts.color ?? 0xffc890), inten = opts.intensity ?? 1.15;
    e.ring.material.uniforms.uColor.value.copy(c).multiplyScalar(inten);
    e.wall.material.uniforms.uColor.value.copy(c).multiplyScalar(inten * 0.45);
    e.ring.material.uniforms.uSeed.value = e.wall.material.uniforms.uSeed.value = Math.random() * 10;
    e.ring.material.uniforms.uEdge.value = Math.min(0.12, 0.25 / R + 0.02);
    e.g.position.set(x, groundY(x, z), z);
    e.ring.position.y = 0.06;
    this._apply(e, 0);
    this.group.add(e.g);
    this.live.push(e);
    const fx = this.fx;
    if (fx) {
      if (opts.dust !== false) fx.particles.burst('shock_dust', x, 0.1, z, { radius: Math.max(0.3, R * 0.18), speed: Math.max(0.6, R / (e.dur * 4)), scale: Math.min(1.6, 0.6 + R * 0.12), count: Math.round(10 + R * 3) });
      if (opts.light !== false) fx.lightFlash(x, 1.0, z, opts.color ?? 0xffc890, 10 + R * 2, R * 2 + 3, e.dur * 0.8);
      if (opts.decal) fx.decal(opts.decal, x, z, { size: R * 0.9 });
      if (opts.debris) fx.debris('stone', x, 0.2, z, { count: opts.debris, strength: 3 + R * 0.6 });
    }
    return e;
  }

  _apply(e, k) {
    const ease = 1 - Math.pow(1 - k, 3);
    const r = e.r0 + (e.r1 - e.r0) * ease;
    e.ring.scale.set(r, 1, r);
    e.ring.material.uniforms.uAlpha.value = Math.pow(1 - k, 1.4);
    e.ring.material.uniforms.uK.value = k;
    const wr = r * 0.98;
    e.wall.scale.set(wr, e.h * (0.35 + 0.65 * Math.min(1, k * 4)) * (1 - k * 0.5), wr);
    e.wall.material.uniforms.uAlpha.value = Math.pow(1 - k, 2) * Math.min(1, k * 10);
    e.wall.material.uniforms.uK.value = k;
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const e = this.live[i];
      e.t += dt;
      const k = Math.min(1, e.t / e.dur);
      this._apply(e, k);
      if (k >= 1) { this.group.remove(e.g); this.pool.push(e); this.live[i] = this.live[this.live.length - 1]; this.live.pop(); }
    }
  }

  clear() { for (const e of this.live) { this.group.remove(e.g); this.pool.push(e); } this.live.length = 0; }

  /** Pre-create pooled entries (warm-up). */
  prewarm(n) { for (let i = 0; i < n; i++) this.pool.push(this._make()); }
}
