// Bühne der Heldenansicht: eine eigene kleine 3D-Szene, die statt der Welt gezeichnet wird, solange das Inventar offen ist
// (G.view, render/post.js). Darauf steht der echte Held mit allem, was er trägt: sein Modell wird für diese Zeit aus der
// Welt ausgeliehen. Weil die Welt so lange nicht gezeichnet wird, kostet die Ansicht weniger als das Spiel selbst.
//
//   stage.show() / hide() / update(dt) / place(cx, cy, height)   Mitte und Höhe der Figur in Bildschirmpunkten
//   stage.wear(equipment)      zeigt eine Ausrüstung am Modell (Anprobe), ohne etwas anzulegen
//   stage.anchor(slot, side)   → {x, y} Bildschirmpunkt der Körperstelle eines Platzes
//   stage.pulse(color)         Lichtwelle über das Podest (etwas wurde angelegt)
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { getClass } from '../../data/classes.js';
import { visualOpts, visualKey } from '../../entities/playerModel.js';

const TAU = Math.PI * 2;
const FOV = 20;
const VISUAL_SLOTS = ['weapon', 'offhand', 'helm', 'chest', 'shoulders', 'legs', 'boots', 'gloves', 'belt'];
/** Platz → Knochen; bei zwei Namen gewinnt der, der dem Feld am Bildschirm näher liegt. y: Versatz, f: Höhe ohne Knochen. */
const JOINTS = {
  helm: { b: ['Head'], y: 0.1, f: 0.94 }, amulet: { b: ['neck_01'], y: -0.03, f: 0.82 }, shoulders: { b: ['upperarm_l', 'upperarm_r'], f: 0.8 },
  chest: { b: ['spine_03'], f: 0.7 }, gloves: { b: ['hand_l', 'hand_r'], f: 0.5 }, belt: { b: ['pelvis'], f: 0.55 }, legs: { b: ['calf_l', 'calf_r'], f: 0.3 }, boots: { b: ['foot_l', 'foot_r'], f: 0.06 },
  ring1: { b: ['ring_02_l', 'ring_02_r'], f: 0.46 }, ring2: { b: ['ring_02_r', 'ring_02_l'], f: 0.46 },
  weapon: { b: ['socket_weapon_R'], f: 0.5 }, offhand: { b: ['socket_offhand_L'], f: 0.5 },
};

const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }`;

// Hintergrund: Rauch, ein Lichtschacht von oben und die Fäden des Geflechts, die auf den Helden zulaufen
const BACK_FRAG = `
uniform vec2 uC; uniform float uT, uAspect, uScale, uFlash; uniform vec3 uAccent; varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = (vUv - uC) * vec2(uAspect, 1.0) / uScale;
  float r = length(p * vec2(1.0, 0.8));
  vec3 c = mix(vec3(0.030, 0.016, 0.011), vec3(0.0035, 0.0030, 0.0042), smoothstep(0.0, 1.5, r));
  float smoke = fbm(p * 2.1 + vec2(uT * 0.022, -uT * 0.05) + fbm(p * 1.4 - uT * 0.018));
  c += (uAccent * 0.030 + vec3(0.038, 0.016, 0.006)) * smoothstep(0.34, 0.86, smoke) * exp(-r * 1.15);
  float w = 0.13 + max(0.0, 0.75 - p.y) * 0.24;
  float shaft = exp(-pow(p.x / w, 2.0)) * smoothstep(-0.62, 0.9, p.y) * (0.6 + 0.5 * vn(vec2(p.x * 7.0, p.y * 0.7 - uT * 0.09)));
  c += vec3(0.085, 0.052, 0.026) * shaft;
  float th = 0.0;
  for (int i = 0; i < 12; i++) {
    float f = float(i), s = h21(vec2(f, 3.7)), side = (f - 5.5) / 5.5;
    float y = p.y + 0.55, k = clamp(y / 1.9, 0.0, 1.0);
    float x = side * mix(0.30, 1.75, k * k) + sin(y * (1.6 + s * 2.0) + uT * (0.14 + s * 0.2) + f) * 0.055 * k;
    float d = abs(p.x - x);
    float run = pow(0.5 + 0.5 * sin(y * 4.0 - uT * (0.8 + s) + f * 2.3), 8.0);
    th += (0.0011 / (d + 0.0016)) * (0.16 + run * 0.9) * smoothstep(0.02, 0.4, y) * (0.35 + s);
  }
  c += mix(uAccent, vec3(1.0, 0.52, 0.2), 0.45) * th * 0.10;
  c += uAccent * uFlash * 0.10 * exp(-r * 1.6);
  gl_FragColor = vec4(c, 1.0);
}`;

// Resonanzkreis: Ringe, Teilstriche und Runen in Polarkoordinaten; ein Lichtlauf wandert darüber
const RUNE_FRAG = `
uniform float uT, uSpin, uGain, uPulse; uniform vec3 uColor; varying vec2 vUv;
${NOISE}
float ln(float d, float w) { return smoothstep(w, w * 0.25, abs(d)); }
void main() {
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float a = atan(p.y, p.x) / ${TAU.toFixed(6)} + 0.5 + uT * uSpin, b = atan(p.y, p.x) / ${TAU.toFixed(6)} + 0.5 - uT * uSpin * 1.7;
  float v = ln(r - 0.965, 0.0035) + ln(r - 0.80, 0.0028) * 0.8 + ln(r - 0.775, 0.003) * 0.4 + ln(r - 0.56, 0.003) * 0.5;
  float t = fract(a * 120.0) - 0.5, big = step(fract(a * 12.0 + 0.05), 0.1);
  v += ln(t, 0.10) * step(0.935 - big * 0.02, r) * step(r, 0.955) * 0.7;
  vec2 g = vec2(fract(a * 72.0) - 0.5, (r - 0.872) / 0.034); float id = floor(fract(a) * 72.0);
  if (abs(g.y) < 1.0 && abs(g.x) < 0.36) {
    float q = h21(vec2(id, 1.3)), s = h21(vec2(id, 7.9)), z = h21(vec2(id, 4.1));
    v += (ln(g.x + (q - 0.5) * 0.3, 0.07) + step(0.4, s) * ln(g.y * 0.34 - g.x + (z - 0.5) * 0.3, 0.07) + step(0.5, z) * ln(g.y * 0.34 + g.x, 0.07) + step(0.75, q) * ln(g.y * 0.34 - 0.2, 0.06)) * 0.9;
  }
  float arc = step(0.35, vn(vec2(floor(fract(b) * 9.0), 2.0)));
  v += arc * ln(r - 0.67, 0.005) * 0.6 * step(0.04, fract(b * 9.0)) * step(fract(b * 9.0), 0.96);
  float run = pow(fract(a * 2.0 - uT * 0.11), 5.0);
  v *= 0.22 + run * 1.5;
  v += ln(r - uPulse, 0.05) * step(0.01, uPulse) * (1.0 - uPulse) * 3.0;
  gl_FragColor = vec4(uColor * v * uGain, 1.0);
}`;

const FLAT_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

function stoneTexture() {
  const S = 1024, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = S;
  let s = 11;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  x.fillStyle = '#5b5048'; x.fillRect(0, 0, S, S);
  const rings = [[0, 118, 1], [118, 252, 8], [252, 388, 14], [388, 512, 20]];
  for (const [r0, r1, n] of rings) {
    const off = rnd();
    for (let i = 0; i < n; i++) {
      const a0 = ((i + off) / n) * TAU, a1 = ((i + 1 + off) / n) * TAU, l = 0.72 + rnd() * 0.42;
      x.beginPath(); x.arc(S / 2, S / 2, r1, a0, a1); x.arc(S / 2, S / 2, r0, a1, a0, true); x.closePath();
      x.fillStyle = `rgb(${92 * l | 0},${80 * l | 0},${71 * l | 0})`; x.fill();
      x.strokeStyle = '#17120f'; x.lineWidth = 7; x.stroke();
      x.strokeStyle = 'rgba(210,188,160,.28)'; x.lineWidth = 1.6; x.stroke();
    }
  }
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = rnd() > 0.5 ? `rgba(235,215,190,${rnd() * 0.08})` : `rgba(0,0,0,${rnd() * 0.2})`;
    x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 2.5);
  }
  x.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let px = rnd() * S, py = rnd() * S, a = rnd() * TAU;
    x.strokeStyle = 'rgba(14,10,8,.55)'; x.lineWidth = 1 + rnd() * 1.6; x.beginPath(); x.moveTo(px, py);
    for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 1.1; px += Math.cos(a) * 17; py += Math.sin(a) * 17; x.lineTo(px, py); }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const keyOf = visualKey;

export class HeroStage {
  constructor() {
    this.active = false;
    this.yaw = 0.32; this.spin = 0; this.zoom = 1; this._zoom = 1;
    this.t = 0;
    this.cx = innerWidth * 0.3; this.cy = innerHeight * 0.5; this.hpx = innerHeight * 0.6;
    this._cur = null;
    this.worn = {};
    this._flash = 0; this._pulse = 0;
  }

  _build() {
    if (this.scene) return;
    const s = this.scene = new THREE.Scene();
    s.name = 'heldenbuehne';
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    this.accent = new THREE.Color(0xff8a3a);
    const uT = this.uT = { value: 0 };

    this.back = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, fragmentShader: BACK_FRAG, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      uniforms: { uC: { value: new THREE.Vector2(0.3, 0.5) }, uT, uAspect: { value: 1.7 }, uScale: { value: 0.8 }, uFlash: { value: 0 }, uAccent: { value: this.accent } },
    });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.back);
    bg.frustumCulled = false; bg.renderOrder = -100; s.add(bg);

    // Podest aus drei Steinstufen
    const map = stoneTexture();
    const stone = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.2, roughness: 0.82, metalness: 0.05 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.9, flatShading: true });
    for (const [r, y, h] of [[1.12, 0, 0.1], [1.52, -0.1, 0.11], [2.1, -0.21, 0.14]]) {
      const top = new THREE.Mesh(new THREE.CircleGeometry(r, 72), stone);
      top.rotation.x = -Math.PI / 2; top.position.y = y; top.receiveShadow = true;
      const side = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.035, h, 72, 1, true), edge);
      side.position.y = y - h / 2; side.receiveShadow = true;
      s.add(top, side);
    }
    const rune = (size, spin, gain) => {
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: FLAT_VERT, fragmentShader: RUNE_FRAG,
        uniforms: { uT, uSpin: { value: spin }, uGain: { value: gain }, uPulse: { value: 0 }, uColor: { value: new THREE.Color() } },
      });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
      s.add(o);
      return o;
    };
    this.floorRune = rune(2.06, 0.006, 1.2);
    this.floorRune.rotation.x = -Math.PI / 2; this.floorRune.position.y = 0.006;
    this.halo = rune(2.5, -0.008, 0.8);
    this.halo.position.set(0, 1.02, -1.05);
    // Eisenreif hinter dem Helden, der die Runen fasst
    const iron = new THREE.MeshStandardMaterial({ color: 0x4d443c, metalness: 0.9, roughness: 0.42 });
    this.hoop = new THREE.Group();
    this.hoop.position.copy(this.halo.position);
    this.hoop.add(new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.026, 10, 110), iron), new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.008, 6, 90), iron));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, o = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), iron);
      o.position.set(Math.cos(a) * 1.27, Math.sin(a) * 1.27, 0); o.rotation.z = a; o.scale.set(1.7, 0.8, 0.8);
      this.hoop.add(o);
    }
    s.add(this.hoop);

    // schwebende Splitter
    const N = 30;
    this.shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2c2730, metalness: 0.35, roughness: 0.5, flatShading: true }), N);
    this.shards.frustumCulled = false;
    let seed = 5;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    this._shard = Array.from({ length: N }, (_, i) => {
      const side = i % 2 ? 1 : -1, r = 1.5 + rnd() * 3.4;
      return { x: side * r, y: -0.2 + rnd() * 3.3, z: -1.4 - rnd() * 3.6, k: 0.025 + rnd() * rnd() * 0.14, a: rnd() * TAU, w: 0.1 + rnd() * 0.35, h: 1.5 + rnd() * 2.6 };
    });
    s.add(this.shards);

    // aufsteigende Glut
    const M = 150, pos = new Float32Array(M * 3), dat = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * 2.5;
      pos.set([Math.cos(a) * r, rnd(), Math.sin(a) * r - 0.5], i * 3);
      dat.set([rnd(), 0.35 + rnd() * 0.65, rnd()], i * 3);
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); eg.setAttribute('dat', new THREE.BufferAttribute(dat, 3));
    this.embers = new THREE.Points(eg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT, uPx: { value: 600 }, uA: { value: this.accent }, uFlash: this.back.uniforms.uFlash },
      vertexShader: `attribute vec3 dat; uniform float uT, uPx, uFlash; varying float vL; varying float vM;
        void main() { float k = fract(position.y + uT * 0.055 * dat.y); vec3 p = vec3(position.x, k * 3.1 - 0.1, position.z);
          p.x += sin(uT * 0.5 * dat.y + dat.x * 40.0) * 0.16; p.z += cos(uT * 0.4 + dat.z * 30.0) * 0.12;
          vL = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.55, k) * (0.6 + 0.4 * sin(uT * 5.0 * dat.y + dat.z * 50.0)) * (1.0 + uFlash * 2.0); vM = dat.x;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (0.006 + 0.013 * dat.z * dat.z) / -mv.z * 3.0; }`,
      fragmentShader: `uniform vec3 uA; varying float vL; varying float vM;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2);
          gl_FragColor = vec4(mix(vec3(2.6, 0.95, 0.25), uA * 2.2, step(0.72, vM)) * a * vL, 1.0); }`,
    }));
    this.embers.frustumCulled = false;
    s.add(this.embers);

    // Licht
    s.add(new THREE.HemisphereLight(0xb9c4e6, 0x3a2012, 0.85));
    const dir = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); s.add(l, l.target); l.target.position.set(0, 0.9, 0); return l; };
    const key = this.key = dir(0xffe3c2, 3.1, -1.9, 3.6, 3.3);
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.9, bottom: -1.7, near: 0.5, far: 9 });
    this.rimA = dir(0xffffff, 4.2, -2.6, 2.3, -2.6);
    dir(0xff7a2e, 4.4, 2.8, 2.0, -2.2);
    dir(0xffd2a6, 0.6, 2.6, 0.9, 2.8);
    this.glow = new THREE.PointLight(0xffffff, 1.2, 4, 1.6); this.glow.position.set(0, 0.25, 0.7); s.add(this.glow);

    this.turn = new THREE.Group();
    s.add(this.turn);
    this._environment();
    this.view = { scene: s, camera: this.camera, grading: { exposure: 1.06, contrast: 1.07, saturation: 1.04, vignette: 0.12 }, bloom: [0.42, 0.45, 0.9] };
  }

  /** Kleine Lichtumgebung, damit Metall etwas zu spiegeln hat. */
  _environment() {
    const r = G.renderer, e = new THREE.Scene(), gen = new THREE.PMREMGenerator(r);
    const box = (c, i, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    const room = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 10), new THREE.MeshBasicMaterial({ color: 0x17120f, side: THREE.BackSide }));
    e.add(room);
    box(0xffdcb0, 9, -4, 4, 4, 2.6, 0.4, 2.6); box(0xff7a30, 7, 5, 1, -3, 0.4, 4, 1.6); box(0x7d92ff, 4, -5, 1.5, -3, 0.4, 4, 1.4); box(0xffb070, 1.4, 0, -4, 0, 5, 0.2, 5);
    this.envRT = gen.fromScene(e, 0.03);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55;
    gen.dispose();
    e.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }

  _tint() {
    const c = getClass(G.player?.cls || G.character?.cls)?.color || '#ff8a3a';
    this.accent.set(c);
    this.rimA.color.copy(this.accent).lerp(new THREE.Color(0xffffff), 0.35);
    this.glow.color.copy(this.accent);
    const hot = this.accent.clone().lerp(new THREE.Color(0xff8a3a), 0.35).multiplyScalar(1.5);
    this.halo.material.uniforms.uColor.value.copy(hot); this.floorRune.material.uniforms.uColor.value.copy(hot);
  }

  /** Alle Shader schon beim Laden übersetzen, damit das erste Öffnen nicht ruckelt. */
  async prewarm() {
    const m = G.player?.model, r = G.renderer;
    if (!m || !r?.compileAsync || this._warm === m || this.active) return;
    this._warm = m;
    this._build(); this._tint();
    this.key.castShadow = r.shadowMap.enabled;
    const prev = r.getRenderTarget();
    let a, b;
    try {
      r.setRenderTarget(G.post?.scenePass?.target || null);
      a = r.compileAsync(this.scene, this.camera);
      b = r.compileAsync(m.root, this.camera, this.scene);
    } catch (e) { console.warn('[heldenbuehne]', e); } finally { r.setRenderTarget(prev); }
    await Promise.allSettled([a, b]);
  }

  show() {
    const m = G.player?.model;
    if (this.active || !m?.root) return;
    this._build(); this._tint();
    this.key.castShadow = G.renderer.shadowMap.enabled;
    m.applyMountPose?.(null);
    this._cur = { m, parent: m.root.parent, vis: m.root.visible, twins: [] };
    m.setStaged(true);
    m.root.traverse((o) => { if (o.userData.xrayTwin && o.visible) { this._cur.twins.push(o); o.visible = false; } });
    m.root.visible = true;
    m.root.position.set(0, 0, 0); m.root.rotation.set(0, 0, 0);
    m.setLocomotion?.(0);
    this.turn.add(m.root);
    this.joints = {};
    m.root.traverse((o) => { if (o.name) this.joints[o.name] = o; });
    this.worn = {};
    for (const s of VISUAL_SLOTS) this.worn[s] = keyOf(G.equipment.get(s));
    this._twinsOff = true;
    this.zoom = this._zoom = 1; this.spin = 0;
    this.active = true;
    G.view = this.view;
  }

  hide() {
    if (!this.active) return;
    this.wear(G.equipment.data);
    const { m, parent, vis, twins } = this._cur;
    if (G.player?.model === m && parent) parent.add(m.root); else this.turn.remove(m.root);
    m.root.visible = vis;
    m.setStaged(false);
    for (const o of twins) o.visible = true;
    this._cur = null;
    this.active = false;
    G.view = null;
  }

  /** Ausrüstung am Modell zeigen; nur Plätze, die sich wirklich unterscheiden, werden getauscht. */
  wear(eq) {
    const m = this._cur?.m;
    if (!m) return;
    for (const s of VISUAL_SLOTS) {
      const it = eq[s], k = keyOf(it);
      if (this.worn[s] === k) continue;
      this.worn[s] = k;
      m.setEquipment(s, it?.visual?.model || null, visualOpts(it));
    }
  }

  /** Das Spiel selbst hat einen Platz geändert (item:equipped läuft auch über entities/player.js). */
  noteWorn(slot, item) { if (VISUAL_SLOTS.includes(slot)) this.worn[slot] = keyOf(item); }

  pulse(color) {
    if (!this.active) return;
    this._flash = 1; this._pulse = 0.02;
    if (color) this._cur?.m?.flash?.(new THREE.Color(color).multiplyScalar(0.09).getHex(), 0.45);
  }

  place(cx, cy, hpx) { this._to = { cx, cy, hpx }; if (!this._placed) { Object.assign(this, this._to); this._placed = true; } }
  settle() { this._placed = false; }

  update(dt) {
    if (!this.active) return;
    const cur = this._cur;
    this.t += dt; this.uT.value = this.t;
    if (this._to) { const k = 1 - Math.exp(-dt * 9); for (const a of ['cx', 'cy', 'hpx']) this[a] += (this._to[a] - this[a]) * k; }
    this._zoom += (this.zoom - this._zoom) * (1 - Math.exp(-dt * 8));
    this.yaw += this.spin * dt; this.spin *= Math.exp(-dt * 3.2);
    this.turn.rotation.y = this.yaw;
    cur.m.update(dt);

    this._flash = Math.max(0, this._flash - dt * 1.7);
    this.back.uniforms.uFlash.value = this._flash * this._flash;
    if (this._pulse > 0) { this._pulse += dt * 1.5; if (this._pulse >= 1) this._pulse = 0; }
    this.floorRune.material.uniforms.uPulse.value = this._pulse;
    this.halo.material.uniforms.uPulse.value = this._pulse;
    this.glow.intensity = 1.1 + Math.sin(this.t * 2.1) * 0.15 + this._flash * 5;
    this.hoop.rotation.z = this.t * 0.03;

    this._shard.forEach((o, i) => {
      _v.set(o.x, o.y + Math.sin(this.t * o.w + o.a) * 0.12, o.z);
      _q.setFromEuler(_e.set(o.a + this.t * o.w * 0.4, o.a * 2 + this.t * o.w * 0.5, o.a));
      this.shards.setMatrixAt(i, _m.compose(_v, _q, _s.set(o.k, o.k * o.h, o.k)));
    });
    this.shards.instanceMatrix.needsUpdate = true;

    // Kamera: die Figur steht an der gewünschten Bildschirmstelle in der gewünschten Höhe
    const W = innerWidth, H = innerHeight, cam = this.camera, z = this._zoom;
    const h = cur.m.meta?.height || 1.78, look = h * (0.5 + 0.24 * Math.min(1, (z - 1) / 0.9));
    const dist = (h * H) / (this.hpx * z) / (2 * Math.tan((FOV * Math.PI) / 360));
    cam.position.set(0, look + dist * 0.1, dist);
    cam.lookAt(0, look, 0);
    cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - this.cx, H / 2 - this.cy, W, H);
    cam.updateMatrixWorld();
    const u = this.back.uniforms;
    u.uC.value.set(this.cx / W, 1 - this.cy / H); u.uAspect.value = W / H; u.uScale.value = this.hpx / H;
    this.embers.material.uniforms.uPx.value = H * Math.min(devicePixelRatio || 1, 1.5);
  }

  /** Körperstelle eines Platzes auf dem Bildschirm; sideX: Bildschirm-x des Feldes (wählt die nähere Hand, den näheren Fuß). */
  anchor(slot, sideX = 0) {
    const j = JOINTS[slot], cur = this._cur;
    if (!j || !cur) return null;
    const keep = (this._pick ||= {}), px = (name) => {
      const o = this.joints[name];
      if (o) { o.getWorldPosition(_v); _v.y += j.y || 0; } else _v.set(0, (cur.m.meta?.height || 1.78) * j.f, 0);
      _v.project(this.camera);
      return { x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, name };
    };
    const a = j.b.map(px);
    if (a.length === 1) return a[0];
    a.sort((p, q) => Math.abs(p.x - sideX) - Math.abs(q.x - sideX));
    const old = a.find((p) => p.name === keep[slot]);
    if (old && Math.abs(a[0].x - old.x) < 14) return old;
    keep[slot] = a[0].name;
    return a[0];
  }
}
