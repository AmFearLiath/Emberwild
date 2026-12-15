// 3D-Bühnen der Tiere, gezeichnet statt der Welt, solange ein Fenster offen ist (G.view, render/post.js).
//   'grove'  Lichtung bei Nacht: Bestiarium     'lab'  Messingpodest mit Erbgutspirale: Forschung
//   stage.show() / hide() / setCreature(tier) / preview(tier|null) / place(cx, cy, höhe) / update(dt) / pulse(farbe) / play(clip)
// preview() zeigt Fell, Farbe und Größe, wie sie nach einer Forschung wären, ohne das Tier zu ändern.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { speciesOf, sheet } from '../../entities/animals/sheet.js';
import { auraOf, stageFur } from '../../entities/animals/aura.js';

const TAU = Math.PI * 2, FOV = 22;
const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }`;

const BACK = {
  // Waldrand: drei Reihen Stämme im Nebel, Mondlicht von rechts, der Schein einer Laterne von links
  grove: `void main() {
  vec2 p = (vUv - uC) * vec2(uAspect, 1.0) / uScale; p.x += uYaw * 0.10;
  float hz = p.y + 0.16;
  vec3 c = mix(vec3(0.020, 0.030, 0.036), vec3(0.004, 0.006, 0.011), smoothstep(-0.1, 1.2, hz));
  c += vec3(0.050, 0.078, 0.098) * exp(-length((p - vec2(0.75, 0.75)) * vec2(0.8, 1.0)) * 1.7);
  c += vec3(0.105, 0.046, 0.014) * exp(-length((p - vec2(-0.95, 0.10)) * vec2(1.0, 1.5)) * 2.3);
  float mist = fbm(p * vec2(1.3, 3.0) + vec2(uT * 0.018, 0.0));
  for (int i = 0; i < 3; i++) {
    float f = float(i), k = 2.4 - f * 0.62, x = p.x * k + f * 7.3 + uYaw * 0.10 * (2.0 - f);
    float id = floor(x), w = 0.07 + 0.13 * h21(vec2(id, f + 2.0)), cx = 0.3 + 0.4 * h21(vec2(id, f));
    float d = abs(fract(x) - cx + sin(p.y * 2.0 + id) * 0.025 + (vn(vec2(p.y * 9.0, id)) - 0.5) * 0.03);
    float tr = smoothstep(w, w - 0.035, d * (1.0 + 0.25 * p.y)) * step(0.28, h21(vec2(id, f + 5.0)));
    float crown = smoothstep(0.50, 0.62, fbm(vec2(x * 1.1, p.y * 2.2 + f * 3.0)) + (p.y - 0.72 + f * 0.08) * 0.75);
    float m = max(tr, crown) * smoothstep(-0.16, -0.08, p.y);
    c = mix(c, mix(vec3(0.018, 0.029, 0.036), vec3(0.0035, 0.0045, 0.0055), (f + 1.0) / 3.0) + vec3(0.030, 0.013, 0.004) * tr * exp(-abs(p.x + 0.9) * 2.2), m * (0.62 + f * 0.17));
    c += vec3(0.020, 0.030, 0.036) * mist * exp(-abs(hz) * 4.6) * (1.0 - f * 0.22);
  }
  float a = p.x * 0.8 + p.y * 0.6;
  c += vec3(0.034, 0.050, 0.060) * smoothstep(0.55, 0.9, vn(vec2(a * 5.0, uT * 0.05))) * smoothstep(-0.1, 0.9, p.y) * exp(-abs(p.x - 0.5) * 1.1);
  c += uAccent * uFlash * 0.08 * exp(-length(p) * 1.8);
  gl_FragColor = vec4(c, 1.0); }`,
  // Labor: Glaszylinder mit aufsteigenden Blasen, dazwischen Dunkelheit und eingeritzte Messkreise
  lab: `void main() {
  vec2 p = (vUv - uC) * vec2(uAspect, 1.0) / uScale; float r = length(p * vec2(1.0, 0.86));
  vec3 c = mix(vec3(0.010, 0.030, 0.032), vec3(0.0022, 0.0045, 0.0058), smoothstep(0.0, 1.35, r));
  float a = atan(p.y - 0.06, p.x), q = length(p - vec2(0.0, 0.06));
  float ring = 0.0;
  for (int i = 0; i < 4; i++) { float f = float(i), R = 0.60 + f * 0.17; ring += smoothstep(0.0035, 0.0, abs(q - R)) * (0.25 + 0.75 * smoothstep(0.35, 0.65, vn(vec2(a * (2.0 + f) + uT * 0.12 * (mod(f, 2.0) * 2.0 - 1.0), f)))); ring += smoothstep(0.35, 0.0, abs(fract(a / 6.28318 * 90.0) - 0.5)) * smoothstep(0.012, 0.0, abs(q - R - 0.014)) * 0.35; }
  c += vec3(0.16, 0.105, 0.045) * ring * 0.42;
  for (int i = 0; i < 6; i++) {
    float f = float(i), s = f < 3.0 ? -1.0 : 1.0, n = mod(f, 3.0), X = s * (0.92 + n * 0.34) , w = 0.115 - n * 0.018, x = (p.x - X) / w;
    if (abs(x) > 1.06) continue;
    float lv = 0.62 - n * 0.10 + sin(uT * 0.7 + f + x * 2.0) * 0.006, inl = step(abs(x), 0.94), liq = inl * step(p.y, lv) * step(-0.62, p.y);
    vec3 hue = mix(vec3(0.02, 0.20, 0.17), n == 1.0 ? vec3(0.20, 0.09, 0.02) : n == 2.0 ? vec3(0.10, 0.04, 0.20) : vec3(0.02, 0.22, 0.18), 0.75);
    float sh = 0.35 + 0.65 * sqrt(max(0.0, 1.0 - x * x)), b = 0.0;
    for (int j = 0; j < 4; j++) { float g = float(j), y = fract(uT * (0.05 + 0.03 * h21(vec2(f, g))) + h21(vec2(g, f))) * 1.3 - 0.64; vec2 o = vec2((h21(vec2(f, g + 3.0)) - 0.5) * 1.3 + sin(uT + g * 2.0) * 0.12, y); float d = length(vec2(x - o.x, (p.y - o.y) / w)); b += smoothstep(0.02, 0.0, abs(d - 0.12)) + 0.25 * smoothstep(0.12, 0.0, d); }
    c = mix(c, vec3(0.003, 0.007, 0.008), inl * 0.75);
    c += hue * liq * sh * (0.34 + 0.4 * fbm(vec2(x, p.y * 5.0 - uT * 0.16))) * (1.0 - n * 0.2) + hue * b * liq * 1.1;
    c += vec3(0.10, 0.16, 0.15) * smoothstep(0.10, 0.0, abs(abs(x) - 0.96)) * 0.5 * step(-0.62, p.y) * step(p.y, 0.78);
    c += vec3(0.16, 0.09, 0.035) * step(abs(x), 1.06) * (smoothstep(0.03, 0.0, abs(p.y - 0.80)) + smoothstep(0.03, 0.0, abs(p.y + 0.64)));
  }
  c += uAccent * (0.012 + uFlash * 0.09) * exp(-r * 1.9);
  gl_FragColor = vec4(c, 1.0); }`,
};

const RING_FRAG = `uniform float uT, uPulse; uniform vec3 uColor; varying vec2 vUv;
float ln(float d, float w) { return smoothstep(w, w * 0.25, abs(d)); }
void main() { vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; float a = atan(p.y, p.x) / ${TAU.toFixed(6)} + 0.5;
  float v = ln(r - 0.97, 0.006) + ln(r - 0.86, 0.004) * 0.7 + ln(r - 0.5, 0.004) * 0.4 + ln(fract(a * 96.0) - 0.5, 0.11) * step(0.885, r) * step(r, 0.945) * 0.6;
  v += ln(fract(a * 6.0 + uT * 0.02) - 0.5, 0.012) * step(0.5, r) * step(r, 0.86) * 0.6 + ln(r - 0.68, 0.008) * step(0.3, fract(a * 6.0 + uT * 0.02)) * 0.5;
  v *= 0.28 + pow(fract(a - uT * 0.08), 6.0) * 1.7;
  v += ln(r - uPulse, 0.06) * step(0.01, uPulse) * (1.0 - uPulse) * 4.0;
  gl_FragColor = vec4(uColor * v, 1.0); }`;
const FLAT_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

let _seed = 7;
const rnd = () => ((_seed = (_seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _a = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class BeastStage {
  constructor(theme) {
    this.theme = theme; this.active = false; this.t = 0;
    this.yaw = 0.95; this.spin = 0; this.zoom = this._zoom = 1;
    this.cx = innerWidth / 2; this.cy = innerHeight / 2; this.hpx = innerHeight * 0.5;
    this._flash = 0; this._pulse = 0; this._grow = 1;
    this.uT = { value: 0 };
    this.accent = new THREE.Color(theme === 'lab' ? 0x2fe0c0 : 0xffb060);
  }

  _build() {
    if (this.scene) return;
    const s = this.scene = new THREE.Scene(), uT = this.uT;
    s.name = `tierbuehne_${this.theme}`;
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    this.back = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform vec2 uC; uniform float uT, uAspect, uScale, uFlash, uYaw; uniform vec3 uAccent; varying vec2 vUv; ${NOISE} ${BACK[this.theme]}`,
      uniforms: { uC: { value: new THREE.Vector2(0.5, 0.5) }, uT, uAspect: { value: 1.7 }, uScale: { value: 0.8 }, uFlash: { value: 0 }, uYaw: { value: 0 }, uAccent: { value: this.accent } },
    });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.back);
    bg.frustumCulled = false; bg.renderOrder = -100; s.add(bg);
    this.turn = new THREE.Group(); s.add(this.turn);
    const dir = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); l.target.position.set(0, 0.8, 0); s.add(l, l.target); return l; };
    if (this.theme === 'grove') this._grove(s, dir, uT); else this._lab(s, dir, uT);
    const k = this.key;
    k.shadow.mapSize.set(1024, 1024); k.shadow.radius = 4; k.shadow.bias = -0.0006; k.shadow.normalBias = 0.02;
    Object.assign(k.shadow.camera, { left: -2.2, right: 2.2, top: 2.4, bottom: -2, near: 0.5, far: 11 });
    this.view = { scene: s, camera: this.camera, grading: { exposure: 1.08, contrast: 1.06, saturation: 1.05, vignette: 0.14 }, bloom: [0.4, 0.45, 0.88] };
  }

  _points(s, n, frag, vert, spread) {
    const pos = new Float32Array(n * 3), dat = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = 0.7 + Math.sqrt(rnd()) * spread; pos.set([Math.cos(a) * r, rnd(), Math.sin(a) * r - 0.4], i * 3); dat.set([rnd(), rnd(), rnd()], i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 3));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.uT, uPx: { value: 600 }, uA: { value: this.accent }, uFlash: this.back.uniforms.uFlash },
      vertexShader: `attribute vec3 dat; uniform float uT, uPx, uFlash; varying float vL, vM; void main() { vec3 p; float sz; vM = dat.x; ${vert} vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * sz / -mv.z * 3.0; }`,
      fragmentShader: `uniform vec3 uA; varying float vL, vM; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0); ${frag} }` }));
    p.frustumCulled = false; s.add(p); this.pts = p;
  }

  _grove(s, dir, uT) {
    s.add(new THREE.HemisphereLight(0x9fc0d8, 0x2a1c10, 0.95));
    this.key = dir(0xffdcae, 3.2, -2.6, 3.4, 3.2);
    dir(0x9fd0ff, 3.6, 2.8, 2.8, -2.6); dir(0xff8a3a, 3.0, -3.2, 1.2, -1.8); dir(0xffd2a6, 0.5, 2.6, 0.9, 2.8);
    // Waldboden, der in den Nebel ausläuft
    const S = 512, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = S;
    x.fillStyle = '#3d3826'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) { x.fillStyle = ['rgba(96,104,56,.25)', 'rgba(30,24,16,.3)', 'rgba(140,110,66,.16)'][i % 3]; x.beginPath(); x.ellipse(rnd() * S, rnd() * S, 1 + rnd() * 8, 1 + rnd() * 3, rnd() * 3, 0, TAU); x.fill(); }
    const g = x.createRadialGradient(S / 2, S / 2, S * 0.22, S / 2, S / 2, S * 0.5); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, S, S);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(4.4, 64), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = -2; s.add(ground);
    // Gras: gebogene Halme im Wind, unter dem Tier niedergetreten
    const N = 9000, blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -0.7, 0.5, 0, 0.7, 0.5, 0, 0, 1, 0]), 3)); blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const geo = new THREE.InstancedBufferGeometry(); geo.index = blade.index; geo.setAttribute('position', blade.attributes.position); geo.instanceCount = N;
    const off = new Float32Array(N * 4), v = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = rnd() * TAU, r = 0.35 + Math.sqrt(rnd()) * 3.5, clump = 0.6 + 0.4 * Math.sin(a * 5 + r * 4); off.set([Math.cos(a) * r, Math.sin(a) * r, rnd() * TAU, (0.06 + rnd() * 0.13) * clump * Math.min(1, Math.max(0.4, r * 0.8))], i * 4); v.set([rnd(), r], i * 2); }
    geo.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); geo.setAttribute('v', new THREE.InstancedBufferAttribute(v, 2));
    const grass = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uT },
      vertexShader: `attribute vec4 off; attribute vec2 v; uniform float uT; varying vec3 vC; varying float vA; void main() { float y = position.y, h = off.w * 1.5, b = y * y; vec3 p = vec3(position.x * 0.015 * cos(off.z), y * h, position.x * 0.015 * sin(off.z));
        float w = sin(uT * 1.3 + off.x * 1.7 + off.y) * 0.5 + sin(uT * 2.9 + off.x * 4.0 + v.x * 6.0) * 0.2; p.xz += (vec2(cos(off.z + 1.57), sin(off.z + 1.57)) * (0.35 + v.x * 0.5) + vec2(w * 0.35, w * 0.12)) * b * h; p.xz += off.xy;
        float warm = exp(-length(off.xy - vec2(-2.4, 0.4)) * 0.75), moon = smoothstep(-1.0, 2.6, off.x - off.y * 0.4);
        vC = mix(vec3(0.016, 0.022, 0.010), mix(vec3(0.10, 0.135, 0.045), vec3(0.20, 0.175, 0.07), v.x), y) * (0.45 + warm * vec3(2.0, 1.1, 0.5) + moon * vec3(0.5, 0.85, 1.0) * 0.9); vA = smoothstep(3.9, 2.5, v.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main() { gl_FragColor = vec4(vC, vA); }' }));
    grass.frustumCulled = false; s.add(grass);
    const rock = new THREE.MeshStandardMaterial({ color: 0x5a5850, roughness: 0.95, flatShading: true });
    for (const [px, pz, k] of [[-2.0, -1.5, 0.34], [-1.72, -1.2, 0.17], [2.2, -1.7, 0.42], [1.95, 0.7, 0.13], [2.65, -1.2, 0.2]]) { const o = new THREE.Mesh(new THREE.DodecahedronGeometry(k, 1), rock); o.position.set(px, k * 0.25, pz); o.scale.y = 0.7; o.rotation.set(px, pz, k * 9); o.castShadow = o.receiveShadow = true; s.add(o); }
    this._points(s, 70, 'gl_FragColor = vec4(mix(vec3(1.9, 1.25, 0.35), uA * 2.2, step(0.7, vM)) * a * vL, 1.0);',
      'float k = uT * (0.10 + dat.y * 0.14); p = vec3(position.x + sin(k * 3.0 + dat.x * 40.0) * 0.4, 0.12 + position.y * 1.9 + sin(k * 4.0 + dat.z * 30.0) * 0.16, position.z + cos(k * 2.6 + dat.x * 20.0) * 0.4); vL = pow(0.5 + 0.5 * sin(uT * (0.7 + dat.y) + dat.x * 60.0), 3.0) * (1.0 + uFlash * 2.0); sz = 0.009 + 0.010 * dat.z;', 2.6);
  }

  _lab(s, dir, uT) {
    s.add(new THREE.HemisphereLight(0xbfe8e0, 0x1c1408, 0.8));
    this.key = dir(0xfff0d8, 3.0, -2.0, 3.8, 3.2);
    this.rim = dir(0x3affd8, 3.4, 2.8, 2.0, -2.6); dir(0xffa850, 3.0, -2.8, 1.6, -2.2); dir(0xbfe8ff, 0.6, 2.4, 1.0, 3.0);
    const brass = new THREE.MeshStandardMaterial({ color: 0x9a6c34, metalness: 0.95, roughness: 0.34 }), dark = new THREE.MeshStandardMaterial({ color: 0x1a2223, metalness: 0.7, roughness: 0.42 });
    const disc = (r, y, h, mat) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.02, h, 96), mat); o.position.y = y - h / 2; o.receiveShadow = true; s.add(o); };
    disc(1.58, 0, 0.07, dark); disc(1.72, -0.05, 0.07, brass); disc(2.1, -0.11, 0.12, dark);
    for (const [r, y, t] of [[1.6, 0.0, 0.014], [1.74, -0.05, 0.018], [2.12, -0.11, 0.02]]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 120), brass); o.rotation.x = Math.PI / 2; o.position.y = y; s.add(o); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, o = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), brass); o.position.set(Math.cos(a) * 1.92, -0.1, Math.sin(a) * 1.92); s.add(o); }
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 3.1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: FLAT_VERT, fragmentShader: RING_FRAG, uniforms: { uT, uPulse: { value: 0 }, uColor: { value: this.accent.clone().multiplyScalar(1.5) } } }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.006; s.add(this.ring);
    // Abtastring, der nach jedem Eingriff einmal über das Tier fährt
    this.scan = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.012, 8, 120), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scan.rotation.x = Math.PI / 2; this.scan.visible = false; s.add(this.scan);
    // Erbgutspirale: zwei Stränge, Sprossen in den Farben der Anlagen
    this.H = 44;
    const glow = (k) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.15 }); m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * ${k.toFixed(2)};`); }; m.customProgramCacheKey = () => `tierspirale${k}`; return m; };
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(0.75), this.H * 2);
    this.rungs = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), glow(0.45), this.H);
    this.beads.frustumCulled = this.rungs.frustumCulled = false;
    this.helix = new THREE.Group(); this.helix.add(this.beads, this.rungs); s.add(this.helix);
    this._dna();
    this._points(s, 120, 'gl_FragColor = vec4(mix(uA * 1.6, vec3(1.8, 1.1, 0.4), step(0.8, vM)) * a * vL, 1.0);',
      'float k = fract(position.y + uT * 0.04 * (0.4 + dat.y)); p = vec3(position.x + sin(uT * 0.4 + dat.x * 40.0) * 0.1, k * 2.9 - 0.1, position.z); vL = smoothstep(0.0, 0.1, k) * smoothstep(1.0, 0.6, k) * (0.5 + 0.5 * sin(uT * 2.0 + dat.z * 50.0)) * (1.0 + uFlash * 3.0); sz = 0.006 + 0.008 * dat.z * dat.z;', 2.4);
    const gen = new THREE.PMREMGenerator(G.renderer), e = new THREE.Scene();
    const box = (c, i, x, y, z, a, b, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    e.add(new THREE.Mesh(new THREE.SphereGeometry(9, 16, 10), new THREE.MeshBasicMaterial({ color: 0x0c1616, side: THREE.BackSide })));
    box(0xffe0b0, 8, -4, 4, 4, 2.6, 0.4, 2.6); box(0x2affd0, 5, 5, 1, -3, 0.4, 4, 1.6); box(0xff9a40, 5, -5, 1.5, -3, 0.4, 4, 1.4);
    s.environment = gen.fromScene(e, 0.03).texture; s.environmentIntensity = 0.6; gen.dispose();
  }

  /** Farben der Spirale: gleichmäßig nach den Mutationen des gezeigten Tiers, sonst nach Leben, Tempo, Energie, Kraft. */
  _dna(colors) {
    if (!this.beads) return;
    const cs = (colors?.length ? colors : ['#ff6a5a', '#5ad0ff', '#ffd45a', '#8df07a']).map((c) => new THREE.Color(c)), base = new THREE.Color(0x2fe0c0), o = new THREE.Color();
    for (let i = 0; i < this.H; i++) { const c = cs[i % cs.length]; this.beads.setColorAt(i * 2, base); this.beads.setColorAt(i * 2 + 1, o.copy(base).lerp(c, 0.65)); this.rungs.setColorAt(i, c); }
    this.beads.instanceColor.needsUpdate = this.rungs.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------------ Tier
  async setCreature(c) {
    const id = c ? `${c.id}|${c.speciesId}` : null;
    if (id && id === this._id) { this._c = c; this.look(c); return; }
    this._id = id; this._c = c;
    const tick = this._tick = (this._tick || 0) + 1;
    if (!c) { this._drop(); return; }
    this._build();
    const sp = speciesOf(c);
    let gltf;
    try { gltf = await G.assets.loadGLB(sp.model, { force: true }); } catch (e) { console.warn('[tierbuehne]', sp.model, e); return; }
    if (tick !== this._tick) return;
    const swap = !!this.root;
    this._drop();
    const root = this.root = G.assets.cloneSkinned(gltf.scene);
    this._orig = new Map();
    root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this._orig.set(o, o.material); } });
    this.mixer = new THREE.AnimationMixer(root); this.clips = gltf.animations || [];
    this._base = this._idle(); this._base?.play(); this.mixer.update(0.01);
    root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(root), d = b.getSize(_v);
    this.fit = 1.72 / Math.max(d.y, d.z * 0.66, 0.01);
    this._mid = (b.min.z + b.max.z) / 2; this._low = b.min.y;
    this.turn.add(root);
    this.look(this._c);
    this._grow = swap ? 0.9 : 0.8;
    this._next = 5 + rnd() * 5;
  }

  _clip(re) { return this.clips.find((c) => re.test(c.name)); }
  _idle() { const c = this._clip(/(^|\|)idle$/i) || this._clip(/idle(?!.*hit)/i) || this.clips[0]; return c ? this.mixer.clipAction(c) : null; }

  /** Einmalige Bewegung, danach wieder Ruhe. */
  play(re) {
    const c = this.mixer && this._clip(re);
    if (!c || this._act) return;
    const a = this._act = this.mixer.clipAction(c);
    a.reset().setLoop(THREE.LoopOnce).fadeIn(0.25).play(); a.clampWhenFinished = true;
    this._base?.fadeOut(0.25);
    this._actT = c.duration;
  }

  _drop() {
    if (!this.root) return;
    this._undress();
    this.turn.remove(this.root); this.mixer?.stopAllAction(); G.assets.disposeSkeletons(this.root);
    this.root = this.mixer = this._act = null;
  }
  _undress() { for (const m of this._dyes || []) m.dispose(); this._dyes = []; this.fur?.dispose(); this.fur = null; for (const [o, m] of this._orig || []) o.material = m; }

  preview(c) { this.look(c || this._c); }

  /** Fellfarbe, Adern und Größe nach den Anlagen von c. */
  look(c) {
    if (!this.root || !c) return;
    const g = c.genetics, S = sheet(c), key = JSON.stringify([g.mutations, g.mutLv, g.coatTint, c.tier, c.rarity]);
    this._size = this.fit * Math.pow(S.size, 0.8);
    if (key === this._look) return;
    this._look = key;
    this._undress();
    const tint = g.coatTint ? new THREE.Color(g.coatTint).lerp(new THREE.Color(0xffffff), 0.25) : null;
    if (tint) for (const o of this._orig.keys()) { const dye = (m) => { const n = m.clone(); n.color?.multiply(tint); this._dyes.push(n); return n; }; o.material = Array.isArray(o.material) ? o.material.map(dye) : dye(o.material); }
    const aura = auraOf({ genetics: g, tier: c.tier, rarity: c.rarity });
    if (aura) { this.root.scale.setScalar(speciesOf(c).scale || 0.5); this.fur = stageFur(this.root, aura, this.uT); this.accent.set(this.fur.colors[0]); } else this.accent.set(this.theme === 'lab' ? 0x2fe0c0 : 0xffb060);
    this._dna(g.mutations.length && this.fur ? this.fur.colors : null);
    if (this.rim) this.rim.color.copy(this.accent).lerp(new THREE.Color(0x3affd8), g.mutations.length ? 0.3 : 1);
  }

  // ------------------------------------------------------------------ Anzeige
  show() { if (this.active) return; this._build(); this.key.castShadow = G.renderer.shadowMap.enabled; this.active = true; this.zoom = this._zoom = 1; this._placed = false; G.view = this.view; }
  hide() { if (!this.active) return; this.active = false; this._drop(); this._id = this._look = null; if (G.view === this.view) G.view = null; }
  pulse(color) { this._flash = 1; this._pulse = 0.02; this._grow = 0.94; if (this.scan) { this.scan.visible = true; this._scanT = 0; this.scan.material.color.set(color || this.accent).multiplyScalar(2); } }
  place(cx, cy, hpx) { this._to = { cx, cy, hpx }; if (!this._placed) { Object.assign(this, this._to); this._placed = true; } }

  /** Shader im Hintergrund übersetzen, damit das erste Öffnen nicht ruckelt. */
  async prewarm() {
    if (this._warm || !G.renderer?.compileAsync) return;
    this._warm = true; this._build(); this.key.castShadow = G.renderer.shadowMap.enabled;
    const r = G.renderer, prev = r.getRenderTarget();
    let p;
    try { r.setRenderTarget(G.post?.scenePass?.target || null); p = r.compileAsync(this.scene, this.camera); } finally { r.setRenderTarget(prev); }
    await p;
  }

  update(dt) {
    if (!this.active) return;
    dt = Math.min(dt, 0.05);
    this.t += dt; this.uT.value = this.t;
    if (this._to) { const k = 1 - Math.exp(-dt * 9); for (const a of ['cx', 'cy', 'hpx']) this[a] += (this._to[a] - this[a]) * k; }
    this._zoom += (this.zoom - this._zoom) * (1 - Math.exp(-dt * 8));
    this.yaw += this.spin * dt; this.spin *= Math.exp(-dt * 3.2);
    this.turn.rotation.y = this.yaw;
    this._grow += (1 - this._grow) * (1 - Math.exp(-dt * 7));
    if (this.root) {
      this._now = (this._now || this._size) + (this._size - (this._now || this._size)) * (1 - Math.exp(-dt * 6));
      const k = this._now * this._grow;
      this.root.scale.setScalar(k); this.root.position.set(0, -this._low * k, -this._mid * k);
      this.mixer.update(dt);
      if (this._act && (this._actT -= dt) < 0.3) { this._act.fadeOut(0.3); this._base?.reset().fadeIn(0.3).play(); this._act = null; }
      if (!this._act && (this._next -= dt) < 0) { this._next = 8 + rnd() * 8; this.play(rnd() < 0.5 ? /eating/i : /idle_2/i); }
    }
    this._flash = Math.max(0, this._flash - dt * 1.5);
    const u = this.back.uniforms, W = innerWidth, H = innerHeight, z = this._zoom, cam = this.camera;
    u.uFlash.value = this._flash * this._flash; u.uYaw.value = Math.sin(this.yaw - 0.95);
    if (this._pulse > 0) { this._pulse += dt * 1.3; if (this._pulse >= 1) this._pulse = 0; }
    if (this.ring) {
      this.ring.material.uniforms.uPulse.value = this._pulse; this.ring.material.uniforms.uColor.value.copy(this.accent).multiplyScalar(1.5);
      if (this.scan.visible) { this._scanT += dt * 0.8; const k = this._scanT; this.scan.position.y = Math.sin(Math.min(1, k) * Math.PI) * 1.9; this.scan.material.opacity = Math.sin(Math.min(1, k) * Math.PI); this.scan.visible = k < 1; }
      this._spiral();
    }
    this.pts.material.uniforms.uPx.value = H * Math.min(devicePixelRatio || 1, 1.5);
    const look = 0.78, dist = (1.72 * H) / (this.hpx * z) / (2 * Math.tan((FOV * Math.PI) / 360));
    cam.position.set(0, look + dist * 0.13, dist); cam.lookAt(0, look, 0); cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - this.cx, H / 2 - this.cy, W, H); cam.updateMatrixWorld();
    u.uC.value.set(this.cx / W, 1 - this.cy / H); u.uAspect.value = W / H; u.uScale.value = this.hpx / H;
  }

  _spiral() {
    const n = this.H, R = 1.78;
    for (let i = 0; i < n; i++) {
      // Die Doppelspirale läuft als offener Bogen hinter dem Tier herum
      const f = i / (n - 1), a = Math.PI * (1.5 + (f - 0.5) * 0.82), w = f * TAU * 4 + this.t * 0.7, r = 0.17;
      const cx = Math.cos(a) * R, cz = Math.sin(a) * R, y = 1.0 + Math.sin(f * Math.PI) * 0.45;
      const k = 0.030 * (0.4 + Math.sin(f * Math.PI)) * (1 + this._flash * 0.6);
      _v.set(cx + Math.cos(a) * Math.cos(w) * r, y + Math.sin(w) * r, cz + Math.sin(a) * Math.cos(w) * r);
      _a.set(cx - Math.cos(a) * Math.cos(w) * r, y - Math.sin(w) * r, cz - Math.sin(a) * Math.cos(w) * r);
      this.beads.setMatrixAt(i * 2, _m.compose(_v, _q.identity(), _s.setScalar(k))); this.beads.setMatrixAt(i * 2 + 1, _m.compose(_a, _q, _s));
      const mid = _e; mid.x = (_v.x + _a.x) / 2; mid.y = (_v.y + _a.y) / 2; mid.z = (_v.z + _a.z) / 2;
      const len = _v.sub(_a).length(); _q.setFromUnitVectors(UP, _v.divideScalar(len));
      this.rungs.setMatrixAt(i, _m.compose(_a.set(mid.x, mid.y, mid.z), _q, _s.set(0.006, len, 0.006)));
    }
    this.beads.instanceMatrix.needsUpdate = this.rungs.instanceMatrix.needsUpdate = true;
  }
}
