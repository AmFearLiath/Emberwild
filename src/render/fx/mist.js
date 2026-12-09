// Low ground mist: soft noisy horizontal sheets drifting near the ground, wrapping around the focus.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG } from './common.js';

const CAP = 48;

const VERT = /* glsl */`
  uniform float uTime;
  uniform vec3 uCenter, uBox, uWind;
  attribute vec4 iOff;   // x, z in [0,1), height, rotation
  attribute float iScale;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vEdge;
  ${FOG_VERT}
  void main() {
    vec2 base = iOff.xy * uBox.xz + uWind.xz * uTime;
    vec2 origin = uCenter.xz - uBox.xz * 0.5;
    vec2 rel = mod(base - origin, uBox.xz);
    vec2 wp2 = rel + origin;
    vec2 e = min(rel, uBox.xz - rel) / (uBox.xz * 0.18);
    vEdge = clamp(min(e.x, e.y), 0.0, 1.0);
    float c = cos(iOff.w), s = sin(iOff.w);
    vec2 lp = vec2(c * position.x - s * position.z, s * position.x + c * position.z) * iScale;
    vec3 wp = vec3(wp2.x + lp.x, iOff.z, wp2.y + lp.y);
    vWorld = wp;
    vUv = uv;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    vFog = fxFog(-mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */`
  uniform sampler2D uNoise;
  uniform vec3 uColor;
  uniform float uOpacity, uTime;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vEdge;
  ${FOG_FRAG}
  void main() {
    float n1 = texture2D(uNoise, vWorld.xz * 0.045 + vec2(uTime * 0.012, uTime * 0.007)).r;
    float n2 = texture2D(uNoise, vWorld.xz * 0.11 - vec2(uTime * 0.02, -uTime * 0.013)).r;
    float n = n1 * 0.65 + n2 * 0.35;
    float d = length(vUv - 0.5) * 2.0;
    float a = smoothstep(0.38, 0.75, n) * (1.0 - smoothstep(0.35, 1.0, d)) * vEdge * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = vec4(mix(uColor, uFogColor, vFog * 0.6), a);
  }`;

export class MistSystem {
  constructor() {
    this.count = 0;
    this.params = { density: 1, opacity: 0.16, color: 0x4a5566, height: [0.4, 2.2] };
  }

  init(count) {
    const geo = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    geo.index = plane.index;
    geo.setAttribute('position', plane.getAttribute('position'));
    geo.setAttribute('uv', plane.getAttribute('uv'));
    const off = new Float32Array(CAP * 4), sc = new Float32Array(CAP);
    let s = 9001;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < CAP; i++) {
      off[i * 4] = r(); off[i * 4 + 1] = r(); off[i * 4 + 2] = r(); off[i * 4 + 3] = r() * 6.283;
      sc[i] = 12 + r() * 14;
    }
    this.aOff = new THREE.InstancedBufferAttribute(off, 4);
    geo.setAttribute('iOff', this.aOff);
    geo.setAttribute('iScale', new THREE.InstancedBufferAttribute(sc, 1));
    this.heights = Float32Array.from({ length: CAP }, (_, i) => off[i * 4 + 2]);
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(80, 1, 80) },
        uWind: { value: new THREE.Vector3(0.35, 0, 0.12) }, uNoise: { value: G.assets.tex('noise') },
        uColor: { value: new THREE.Color(this.params.color) }, uOpacity: { value: this.params.opacity },
        uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity,
      },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.name = 'mist';
    G.scene.add(this.mesh);
    this.setBudget(count);
    this._applyHeights();
  }

  setBudget(n) { this.budget = n; this._apply(); }

  /** {density 0..2, opacity, color, wind:[x,y,z], height:[min,max]} */
  set(p = {}) {
    Object.assign(this.params, p);
    const u = this.mesh.material.uniforms;
    if (p.opacity !== undefined) u.uOpacity.value = p.opacity;
    if (p.color !== undefined) u.uColor.value.set(p.color);
    if (p.wind) u.uWind.value.set(p.wind[0], p.wind[1], p.wind[2]);
    if (p.height) this._applyHeights();
    this._apply();
  }

  _applyHeights() {
    const [a, b] = this.params.height;
    for (let i = 0; i < CAP; i++) this.aOff.array[i * 4 + 2] = a + this.heights[i] * (b - a);
    this.aOff.needsUpdate = true;
  }

  _apply() {
    this.count = Math.min(CAP, Math.round((this.budget || 0) * (this.params.density ?? 1)));
    this.geo.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
  }

  update(dt, realDt) {
    const u = this.mesh.material.uniforms;
    u.uTime.value += realDt;
    const f = G.cam ? G.cam.focus : G.camera.position;
    u.uCenter.value.set(f.x, 0, f.z);
  }
}
