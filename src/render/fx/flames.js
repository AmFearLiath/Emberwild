// Instanced procedural flame billboards (torches, braziers, campfires, burning ground).
// Upright (cylindrical) billboards with an animated noise flame + soft halo, additive HDR for bloom.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG } from './common.js';

const CAP = 256;

const VERT = /* glsl */`
  attribute vec4 iPosScale;  // xyz, scale
  attribute vec4 iParams;    // seed, intensity, hueShift, visible
  varying vec2 vUv;
  varying vec4 vParams;
  ${FOG_VERT}
  void main() {
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(0.0, 1.0, 0.0);
    float s = iPosScale.w * iParams.w;
    vec3 wp = iPosScale.xyz + camRight * position.x * s * 0.75 + up * (position.y + 0.5) * s * 1.35;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    // pull toward the camera a little so the flame never clips into its holder
    mv.xyz += normalize(-mv.xyz) * 0.12 * s;
    gl_Position = projectionMatrix * mv;
    vUv = uv;
    vParams = iParams;
    vFog = fxFog(-mv.z);
  }`;

const FRAG = /* glsl */`
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vParams;
  ${FOG_FRAG}
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return n(p) * 0.55 + n(p * 2.03 + 1.7) * 0.3 + n(p * 4.1 + 3.1) * 0.15; }
  void main() {
    float t = uTime + vParams.x * 17.0;
    vec2 uv = vUv;
    float y = uv.y;
    // rising turbulence, stronger toward the tip
    float dx = (fbm(vec2(uv.x * 3.0, y * 2.4 - t * 2.6)) - 0.5) * (0.15 + y * 0.75);
    float x = (uv.x - 0.5) * 2.0 + dx;
    // teardrop body: wide low, pinched tip, tongues from noise
    float env = 0.95 * pow(max(0.0, 1.0 - y), 0.75) * (0.8 + 0.3 * sin(y * 3.1416));
    float body = 1.0 - smoothstep(0.15, 1.0, abs(x) / max(0.02, env));
    float tongues = fbm(vec2(x * 2.0, y * 3.0 - t * 3.2));
    float shape = clamp(body * (0.7 + tongues * 0.8) - y * y * 0.55, 0.0, 1.0);
    shape *= smoothstep(0.0, 0.08, y);
    float core = smoothstep(0.35, 0.95, shape) * (1.0 - y * 0.8);
    vec3 deep = vec3(0.70, 0.09, 0.01);
    vec3 mid = vec3(0.96, 0.34, 0.04);
    vec3 hot = vec3(1.0, 0.64, 0.24);
    vec3 c = mix(deep, mid, smoothstep(0.05, 0.5, shape));
    c = mix(c, hot, core);
    c = mix(c, c.bgr * vec3(0.4, 0.8, 1.6), vParams.z);
    float halo = exp(-pow(length(vec2((uv.x - 0.5) * 1.6, (y - 0.22) * 1.3)) * 2.4, 2.0)) * 0.028;
    float flick = 0.9 + 0.1 * sin(t * 13.0) * sin(t * 7.3);
    vec3 outc = (c * shape * 0.88 + vec3(1.0, 0.38, 0.08) * halo) * vParams.y * flick;
    gl_FragColor = vec4(outc * (1.0 - vFog), 1.0);
  }`;

class FlameHandle {
  constructor(sys, i) { this.sys = sys; this.i = i; }
  set(x, y, z, scale) { this.sys._write(this.i, x, y, z, scale); return this; }
  setIntensity(v) { this.sys._param(this.i, 1, v); return this; }
  setVisible(on) { this.sys._param(this.i, 3, on ? 1 : 0); return this; }
  remove() { this.sys._free(this.i); this.i = -1; }
}

export class FlameSystem {
  constructor() {
    const geo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geo.index = quad.index;
    geo.setAttribute('position', quad.getAttribute('position'));
    geo.setAttribute('uv', quad.getAttribute('uv'));
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
    this.aPar = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
    geo.setAttribute('iPosScale', this.aPos);
    geo.setAttribute('iParams', this.aPar);
    geo.instanceCount = 0;
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { uTime: FX_UNIFORMS.uTime, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    this.mesh.name = 'flames';
    this.used = new Uint8Array(CAP);
    this.high = 0;
  }

  init() { G.scene.add(this.mesh); }

  /** Add a flame at (x,y,z) (y = base of the flame). opts: {scale, intensity, hue (0 normal, 1 spectral)} */
  add(x, y, z, opts = {}) {
    let i = 0;
    while (i < CAP && this.used[i]) i++;
    if (i >= CAP) return null;
    this.used[i] = 1;
    this.high = Math.max(this.high, i + 1);
    this.geo.instanceCount = this.high;
    this._write(i, x, y, z, opts.scale ?? 0.6);
    const p = this.aPar.array;
    p[i * 4] = Math.random(); p[i * 4 + 1] = opts.intensity ?? 1; p[i * 4 + 2] = opts.hue ?? 0; p[i * 4 + 3] = 1;
    this.aPar.needsUpdate = true;
    return new FlameHandle(this, i);
  }

  _write(i, x, y, z, s) {
    if (i < 0) return;
    const a = this.aPos.array;
    a[i * 4] = x; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = s;
    this.aPos.needsUpdate = true;
  }

  _param(i, k, v) { if (i < 0) return; this.aPar.array[i * 4 + k] = v; this.aPar.needsUpdate = true; }

  _free(i) {
    if (i < 0 || !this.used[i]) return;
    this.used[i] = 0;
    this.aPar.array[i * 4 + 3] = 0; this.aPar.needsUpdate = true;
    while (this.high > 0 && !this.used[this.high - 1]) this.high--;
    this.geo.instanceCount = this.high;
  }

  clear() { this.used.fill(0); this.aPar.array.fill(0); this.aPar.needsUpdate = true; this.high = 0; this.geo.instanceCount = 0; }
}
