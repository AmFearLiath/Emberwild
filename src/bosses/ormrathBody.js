// Leib des Bosses Ormrath (src/bosses/ormrath.js): ein Lindwurm ohne starre Animationen. 46 Panzerringe, Schädel mit
// gespaltenem Unterkiefer und Schweifklinge folgen jedes Bild einer Kurve durch Luft und Erde.
//
//   'stand'  drei Kurven, die sich nur unter der Erde verbinden: Hals (Loch → Kopf), Bogen hinter ihm, Schweif
//   'rail'   der ganze Leib läuft an einer Bahn entlang (Sprung, Durchbruch, Umschlingung)
//   'under'  ganz unter der Erde
//
// Löcher im Boden entstehen von selbst, wo der Leib die Erde durchstößt. Modelle: tools/sculpt_ormrath.py.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/G.js';
import { FX_UNIFORMS } from '../render/fx/common.js';

export const ORMRATH_GLB = 'assets/models/rigs/ormrath.glb';
const DETAIL = 'assets/models/rigs/ormrath_detail.png';
let _detail = null;
const N = 46, N_FRONT = 17, N_ARCH = 15;         // Ringe: Hals, Bogen, Rest = Schweif
const SPACING = 0.93;
const JAW_PIVOT = [1.2, -0.42, 0.5];
const UP = new THREE.Vector3(0, 1, 0);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Ringgröße entlang des Leibs (0 = am Kopf). */
function ringSize(i) {
  const t = i / (N - 1);
  return 0.94 + 0.2 * sstep(0, 0.25, t) - 0.84 * Math.pow(sstep(0.4, 1.02, t), 1.15);
}
const SIZE = Array.from({ length: N }, (_, i) => ringSize(i));
/** Abstand jedes Rings vom Kopfansatz, gemessen am Leib. */
const OFF = (() => { const o = [0.55]; for (let i = 1; i < N; i++) o.push(o[i - 1] + SPACING * 0.5 * (SIZE[i] + SIZE[i - 1])); return o; })();
export const BODY_LENGTH = OFF[N - 1] + 4;

// ------------------------------------------------------------------ Kurve
/** Dichte Punktfolge mit Bogenlänge. Außerhalb geradlinig verlängert. */
export class Curve {
  constructor(cap = 900) { this.p = new Float32Array(cap * 3); this.l = new Float32Array(cap); this.n = 0; this.cap = cap; }
  get length() { return this.n ? this.l[this.n - 1] : 0; }
  clear() { this.n = 0; return this; }
  push(x, y, z) {
    const n = this.n, p = this.p;
    if (n >= this.cap) return this;
    if (n) {
      const d = Math.hypot(x - p[n * 3 - 3], y - p[n * 3 - 2], z - p[n * 3 - 1]);
      if (d < 1e-4) return this;
      this.l[n] = this.l[n - 1] + d;
    } else this.l[0] = 0;
    p[n * 3] = x; p[n * 3 + 1] = y; p[n * 3 + 2] = z; this.n++;
    return this;
  }
  /** Glatte Kurve durch Stützpunkte [[x, y, z], …]; Tangenten nach Sehnenlängen gewichtet (kein Überschwingen). */
  spline(c, step = 0.35) {
    const g = (i) => c[clamp(i, 0, c.length - 1)];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (let i = 0; i < c.length - 1; i++) {
      const a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2);
      const L = Math.max(1e-3, dist(b, d)), la = dist(a, b) || L, le = dist(d, e) || L;
      const k = Math.max(2, Math.ceil(L / step));
      for (let j = i === 0 ? 0 : 1; j <= k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        const h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2;
        const v = this._q || (this._q = [0, 0, 0]);
        for (let q = 0; q < 3; q++) {
          const s0 = (b[q] - a[q]) / la, s1 = (d[q] - b[q]) / L, s2 = (e[q] - d[q]) / le;
          const m0 = i === 0 ? s1 * L : (s0 * L + s1 * la) / (L + la) * L;
          const m1 = i === c.length - 2 ? s1 * L : (s1 * le + s2 * L) / (L + le) * L;
          v[q] = h0 * b[q] + h1 * m0 + h2 * d[q] + h3 * m1;
        }
        this.push(v[0], v[1], v[2]);
      }
    }
    return this;
  }
  at(s, out) {
    const { p, l, n } = this;
    if (n < 2) return out.set(0, -20, 0);
    let a, b;
    if (s <= 0) { a = 0; b = 1; } else if (s >= l[n - 1]) { a = n - 2; b = n - 1; } else {
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (l[m] <= s) lo = m; else hi = m; }
      a = lo; b = hi;
    }
    const t = (s - l[a]) / Math.max(1e-5, l[b] - l[a]), A = a * 3, B = b * 3;
    return out.set(p[A] + (p[B] - p[A]) * t, p[A + 1] + (p[B + 1] - p[A + 1]) * t, p[A + 2] + (p[B + 2] - p[A + 2]) * t);
  }
}

// ------------------------------------------------------------------ Material
function bodyMaterial(U, inst) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 });
  m.name = inst ? 'ormrathRing' : 'ormrathHead';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOp; varying vec3 vOn; varying float vWy; varying float vS;
        ${inst ? 'attribute float aS;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOp = position; vOn = normal; vS = 0.0;
        vec4 oW = vec4(position, 1.0);
        ${inst ? 'vS = aS; vOp += vec3(aS * 37.0, aS * 11.0, 0.0); oW = instanceMatrix * oW;' : ''}
        vWy = (modelMatrix * oW).y;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOp; varying vec3 vOn; varying float vWy; varying float vS;
        uniform sampler2D uDetail; uniform float uT, uGlowK, uOver, uStone; uniform vec3 uCrys, uHot;
        float oDetail() {
          vec3 w = pow(abs(normalize(vOn)), vec3(4.0)); w /= w.x + w.y + w.z;
          vec3 q = vOp * 0.3;
          return texture2D(uDetail, q.zy).r * w.x + texture2D(uDetail, q.xz).r * w.y + texture2D(uDetail, q.xy).r * w.z;
        }
        vec3 oBump(vec3 pos, vec3 n, float h, float k, float face) {
          vec3 sx = dFdx(pos), sy = dFdy(pos);
          vec3 r1 = cross(sy, n), r2 = cross(n, sx);
          float det = dot(sx, r1) * face;
          vec3 g = sign(det) * (clamp(dFdx(h), -0.2, 0.2) * r1 + clamp(dFdy(h), -0.2, 0.2) * r2) * k;
          return normalize(abs(det) * n - g);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float oGlow = vColor.a;
        float oH = oDetail();
        float oHard = 1.0 - smoothstep(0.35, 0.8, oGlow);
        diffuseColor.rgb *= mix(1.0, 0.62 + oH * 0.62, oHard);
        // Kristall: satte Farbe statt Weiß, das Leuchten kommt allein aus dem Eigenlicht
        float oGem = step(vColor.r, vColor.b) * smoothstep(0.3, 0.7, oGlow);
        float oOv = clamp(uOver * 1.5 - vS * 0.5, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(0.2, 0.42, 0.48), vec3(0.32, 0.05, 0.01), oOv), oGem);
        // Erde haftet an allem, was gerade aus dem Boden kommt
        float oDirt = (1.0 - smoothstep(0.1, 1.5, vWy + (oH - 0.6) * 1.6)) * oHard;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.037, 0.022), oDirt * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(0.4))) + vec3(0.02, 0.019, 0.018), vec3(0.085, 0.09, 0.092) + oH * 0.06, smoothstep(0.2, 0.5, oGlow)), uStone * 0.88);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(clamp(roughnessFactor + (0.6 - oH) * 0.7, 0.28, 1.0), 0.12, smoothstep(0.6, 0.95, oGlow));
        roughnessFactor = mix(roughnessFactor, 0.95, max(oDirt, uStone));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = oBump(-vViewPosition, normal, oH, 0.2 * oHard, faceDirection);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float oCool = step(vColor.r, vColor.b);
        float oWave = 0.5 + 0.5 * sin(vS * 26.0 - uT * 3.2);
        oWave = 0.72 + 0.75 * oWave * oWave * oWave * oWave;
        vec3 oLit = mix(vColor.rgb * 1.25, mix(uCrys, uHot, oOv), oCool);
        float oRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);
        totalEmissiveRadiance += oLit * oGlow * oGlow * (0.55 + oRim * 1.1) * oWave * uGlowK * (1.0 - uStone);`);
  };
  m.customProgramCacheKey = () => `ormrath${inst ? 'I' : 'H'}`;
  return m;
}

function detailMap() {
  if (!_detail) {
    _detail = new THREE.TextureLoader().load(`/${DETAIL}`);
    _detail.wrapS = _detail.wrapT = THREE.RepeatWrapping; _detail.anisotropy = 4;
  }
  return _detail;
}
const bodyUniforms = () => ({
  uDetail: { value: detailMap() }, uT: FX_UNIFORMS.uTime, uGlowK: { value: 0.85 }, uOver: { value: 0 }, uStone: { value: 0 },
  uCrys: { value: new THREE.Color(0x2fe0e8) }, uHot: { value: new THREE.Color(0xff5416) },
});
const _stone = {};
/** Werkstoff für Teile der Arena: 'bone' (verwittertes Gebein) | 'crystal'. fresh: eigenes Material (userData.U = Uniforms). */
export function ormrathStone(kind, fresh = false) {
  if (!fresh && _stone[kind]) return _stone[kind];
  const U = bodyUniforms(), m = bodyMaterial(U, false);
  if (kind === 'bone') { U.uGlowK.value = 0; m.color.set(0xffffff); U.uStone.value = 0.12; }
  else U.uGlowK.value = 0.5;
  m.userData.U = U;
  m.userData.shared = !fresh;
  if (!fresh) { _stone[kind] = m; G.assets?.markShared?.(m); }
  return m;
}

// ------------------------------------------------------------------ Erdloch
function holeGeometry(chunk) {
  const seg = 26, prof = [[0.72, -0.5], [0.98, 0.1], [1.22, 0.44], [1.55, 0.36], [1.95, 0.13], [2.35, -0.04]];
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, n = Math.sin(a * 3 + 1) * 0.1 + Math.sin(a * 7 + 2) * 0.07 + Math.sin(a * 11) * 0.04;
    prof.forEach(([r, y], k) => {
      const rr = r * (1 + n * (k / 5)), yy = y * (1 + n * 2.4);
      pos.push(Math.cos(a) * rr, yy, Math.sin(a) * rr);
      c.set(k < 2 ? 0x1c140d : k < 4 ? 0x5a4632 : 0x473725).multiplyScalar(0.85 + n * 1.5);
      col.push(c.r, c.g, c.b);
    });
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < prof.length - 1; k++) {
    const a = i * prof.length + k, b = a + prof.length;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const parts = [g.toNonIndexed()];
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const src = chunk.index ? chunk.toNonIndexed() : chunk;
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * 6.283 + Math.sin(i * 9.1) * 0.3, r = 1.25 + (Math.sin(i * 5.3) * 0.5 + 0.5) * 0.95, s = 0.2 + (Math.sin(i * 3.7) * 0.5 + 0.5) * 0.42;
    const k = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color']) {
      const at = src.attributes[n], f = new Float32Array(at.count * 3);
      for (let j = 0; j < at.count; j++) { f[j * 3] = at.getX(j); f[j * 3 + 1] = at.getY(j); f[j * 3 + 2] = at.getZ(j); }
      k.setAttribute(n, new THREE.BufferAttribute(f, 3));
    }
    M.compose(new THREE.Vector3(Math.cos(a) * r, 0.1, Math.sin(a) * r), q.setFromEuler(e.set(i * 2.1, i * 1.3, i)), new THREE.Vector3(s, s, s));
    parts.push(k.applyMatrix4(M));
  }
  return mergeGeometries(parts);
}

class Holes {
  constructor(group, chunk) {
    this.geo = holeGeometry(chunk);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98 });
    this.disc = new THREE.CircleGeometry(1.06, 24).rotateX(-Math.PI / 2);
    this.dark = new THREE.MeshBasicMaterial({ color: 0x060403 });
    this.list = Array.from({ length: 22 }, () => {
      const g = new THREE.Group(), m = new THREE.Mesh(this.geo, this.mat), d = new THREE.Mesh(this.disc, this.dark);
      m.receiveShadow = true;
      d.position.y = 0.05; g.add(m, d); g.visible = false; g.rotation.y = Math.random() * 6;
      g.name = 'bossMark';                                    // drückt das Gras flach (world/meadow.js)
      group.add(g);
      return { g, d, x: 0, z: 0, r: 0, k: 0, hold: 0, live: false };
    });
  }

  /** Loch an dieser Stelle offen halten (r = Leibradius). Gibt true zurück, wenn es neu aufreißt. */
  touch(x, z, r, hold = 0.3) {
    let best = null, bd = Infinity;
    for (const h of this.list) if (h.live) { const d = (h.x - x) ** 2 + (h.z - z) ** 2; if (d < bd && d < (h.r + r) ** 2 * 0.8) { bd = d; best = h; } }
    let fresh = false;
    if (!best) {
      best = this.list.find((h) => !h.live) || this.list.reduce((a, b) => (a.k + a.hold < b.k + b.hold ? a : b));
      best.live = true; best.x = x; best.z = z; best.r = r; best.k = 0; best.hold = 0; fresh = true;
    } else {
      if (Math.hypot(best.x - x, best.z - z) > 0.4) { best.x += (x - best.x) * 0.25; best.z += (z - best.z) * 0.25; }
      best.r = Math.max(best.r, r);
    }
    best.hold = Math.max(best.hold, hold);
    return fresh;
  }

  update(dt) {
    for (const h of this.list) {
      if (!h.live) continue;
      h.hold -= dt;
      h.k = h.hold > 0 ? Math.min(1, h.k + dt * 5) : h.k - dt * 0.35;
      if (h.k <= 0) { h.live = false; h.g.visible = false; continue; }
      h.g.visible = true;
      const s = h.r * (0.55 + 0.45 * Math.min(1, h.k * 1.6));
      h.g.position.set(h.x, -0.5 * (1 - sstep(0, 0.9, h.k)) * h.r, h.z);
      h.g.scale.set(s, h.r * (0.35 + 0.65 * sstep(0, 1, h.k)), s);
      h.d.visible = h.hold > 0 || h.k > 0.75;
    }
  }
  clear() { for (const h of this.list) { h.live = false; h.g.visible = false; } }
  dispose() { this.geo.dispose(); this.mat.dispose(); this.disc.dispose(); this.dark.dispose(); }
}

// ------------------------------------------------------------------ der Wurm
export class OrmrathBody {
  static async load() {
    const gltf = await G.assets.loadGLB(ORMRATH_GLB);
    const geo = {};
    gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
    return new OrmrathBody(geo);
  }

  constructor(geo) {
    this.geo = geo;
    const g = this.group = new THREE.Group();
    const U = this.U = bodyUniforms();
    this.matRing = bodyMaterial(U, true); this.matHead = bodyMaterial(U, false);
    this.mats = [this.matRing, this.matHead];
    const kindOf = (i) => (i >= 33 ? 'ring_c' : i % 3 === 1 ? 'ring_b' : 'ring_a');
    const count = {}; this.slot = [];
    for (let i = 0; i < N; i++) { const k = kindOf(i); count[k] = count[k] || 0; this.slot.push([k, count[k]++]); }
    this.inst = {};
    for (const k of Object.keys(count)) {
      const gg = geo[k].clone(), s = new Float32Array(count[k]);
      for (let i = 0; i < N; i++) if (this.slot[i][0] === k) s[this.slot[i][1]] = i / N;
      gg.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 1));
      const m = new THREE.InstancedMesh(gg, this.matRing, count[k]);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = `ormrath_${k}`;
      this.inst[k] = m; g.add(m);
    }
    // Kopf
    const mesh = (n, parent) => { const m = new THREE.Mesh(geo[n], this.matHead); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return m; };
    this.headG = new THREE.Group(); this.headG.name = 'ormrathHead'; g.add(this.headG);
    mesh('skull', this.headG);
    this.jaws = [1, -1].map((s) => {
      const side = new THREE.Group(), piv = new THREE.Group();
      side.scale.x = s; piv.position.set(...JAW_PIVOT); side.add(piv); mesh('jawL', piv); this.headG.add(side);
      return piv;
    });
    this.stinger = mesh('stinger', g);
    this.stinger.matrixAutoUpdate = false;
    this.holes = new Holes(g, geo.chunk);
    // Zustand
    this.P = Array.from({ length: N }, () => V3(0, -30, 0));
    this.T = Array.from({ length: N }, () => V3(0, 0, 1));
    this.Uv = Array.from({ length: N }, () => V3(0, 1, 0));
    this.prevY = new Float32Array(N).fill(-30);
    this.head = { pos: V3(0, -30, 0), fwd: V3(0, 0, 1), up: V3(0, 1, 0) };
    this.cv = { front: new Curve(400), arch: new Curve(300), tail: new Curve(300), rail: new Curve(1400) };
    this.mode = 'under';
    this.hole = { x: 0, z: 0 }; this.yaw = 0;
    // Wunschhaltung im Stand, örtlich zum Loch: f vor, s seitlich, h Höhe; look = Weltpunkt, auf den der Kopf schaut
    this.want = { f: 3.4, s: 0, h: 8.2, jaw: 0.08, lookK: 1 };
    this.cur = { f: 0, s: 0, h: 4, jaw: 0, vf: 0, vs: 0, vh: 0 };
    this.look = V3(0, 1, 8); this._look = V3(0, 1, 8);
    this.stiff = 4; this.sway = 1; this.shiver = 0;
    this.rise = 0; this.riseTo = 0; this.riseSpeed = 1;
    this.arch = { a: { x: 0, z: 0 }, b: { x: 0, z: 0 }, h: 3.6, k: 0, to: 0, flow: 0 };
    this.tail = { x: 0, z: 0, k: 0, to: 0, tip: V3(), cur: V3(), stiff: 4, speed: 1.6, free: false };
    this.railU = 0; this.railSpeed = 0;
    this.t = Math.random() * 10; this._dt = 0.016;
    this.onGround = null;          // (x, z, r, tempo, neu) wenn ein Ring die Erde durchstößt
    this._v = [V3(), V3(), V3(), V3(), V3(), V3()]; this._m = new THREE.Matrix4(); this._s = V3();
    this._ctrl = Array.from({ length: 6 }, () => [0, 0, 0]);
  }

  // ------------------------------------------------ Haltung
  /** Nest festlegen: Hals bei (x, z), Bogen und Schweif dahinter. */
  nest(x, z, yaw) {
    this.hole.x = x; this.hole.z = z; this.yaw = yaw;
    const w = (f, s) => ({ x: x + Math.sin(yaw) * f + Math.cos(yaw) * s, z: z + Math.cos(yaw) * f - Math.sin(yaw) * s });
    const side = Math.random() < 0.5 ? 1 : -1;
    this.arch.a = w(-2.6, 3.8 * side); this.arch.b = w(-5.4, -4.4 * side);
    const t = w(-3.0, -8.4 * side);
    this.tail.x = t.x; this.tail.z = t.z; this.tail.free = false;
    this.tail.cur.set(t.x, 3, t.z);
    Object.assign(this.cur, { f: 0.6, s: 0, h: 5, jaw: 0.1, vf: 0, vs: 0, vh: 0 });
    this.mode = 'stand'; this.rise = 0; this.arch.k = 0; this.tail.k = 0;
  }
  up(speed = 1) { this.riseTo = 1; this.riseSpeed = speed; this.arch.to = 1; this.tail.to = 1; }
  down(speed = 1.4) { this.riseTo = 0; this.riseSpeed = speed; this.arch.to = 0; this.tail.to = 0; }
  local(f, s, h, out = V3()) {
    const c = Math.cos(this.yaw), n = Math.sin(this.yaw);
    return out.set(this.hole.x + n * f + c * s, h, this.hole.z + c * f - n * s);
  }

  /**
   * Bahn beginnen. pts: Stützpunkte [x, y, z]. o.fromStand: an der jetzigen Halskurve anknüpfen; o.u: Startlauf;
   * o.up: Rückenrichtung am Anfang (sonst weltoben).
   */
  startRail(pts, speed, o = {}) {
    const r = this.cv.rail.clear(), f = this.cv.front;
    if (o.fromStand && f.n > 4) {
      const hu = this._headU ?? f.length;
      for (let i = 0; i < f.n && f.l[i] <= hu; i++) r.push(f.p[i * 3], f.p[i * 3 + 1], f.p[i * 3 + 2]);
      const n = r.n, k = Math.max(0, n - 6);
      const last = [r.p[n * 3 - 3], r.p[n * 3 - 2], r.p[n * 3 - 1]], before = [r.p[k * 3], r.p[k * 3 + 1], r.p[k * 3 + 2]];
      this.railU = r.length;
      const full = new Curve(1200).spline([before, last, ...pts]);
      const L0 = r.l[n - 1] - r.l[k];
      for (let i = 0; i < full.n; i++) if (full.l[i] > L0 + 0.1) r.push(full.p[i * 3], full.p[i * 3 + 1], full.p[i * 3 + 2]);
    } else { r.spline(pts); this.railU = o.u ?? 0; this.head.up.set(0, 1, 0); }
    if (o.up) this.head.up.copy(o.up);
    this.mode = 'rail'; this.railSpeed = speed;
    this.arch.to = 0; this.tail.to = 0; this.arch.k = 0; this.tail.k = 0;
    return r;
  }
  hide() { this.mode = 'under'; this.rise = 0; }

  // ------------------------------------------------ je Bild
  update(dt) {
    if (!(dt > 0)) return;
    this._dt = dt; this.t += dt;
    const { arch, tail, cur, want } = this;
    const ease = (v, to, sp) => v + clamp(to - v, -sp * dt, sp * dt);
    this.rise = ease(this.rise, this.riseTo, this.riseSpeed);
    arch.k = ease(arch.k, arch.to, 0.9); tail.k = ease(tail.k, tail.to, tail.speed);
    this._look.lerp(this.look, 1 - Math.exp(-dt * (this.stiff + 2)));
    cur.jaw += (want.jaw + Math.sin(this.t * 1.7) * 0.02 + 0.02 - cur.jaw) * (1 - Math.exp(-dt * 14));
    const w = this.stiff, sub = Math.max(1, Math.ceil(dt * w / 0.25)), h = dt / sub;
    for (const [k, v] of SPRINGS) {                                        // gedämpfte Feder mit leichtem Überschwingen
      for (let i = 0; i < sub; i++) { cur[v] += ((want[k] - cur[k]) * w * w - 2 * 0.78 * w * cur[v]) * h; cur[k] += cur[v] * h; }
    }
    if (this.mode === 'stand') this._stand();
    else if (this.mode === 'rail') this._rail(dt);
    else { for (const p of this.P) p.set(this.hole.x, -30, this.hole.z); this.head.pos.set(this.hole.x, -30, this.hole.z); }
    this._write(dt);
    this.holes.update(dt);
  }

  _stand() {
    const { cur, sway, t, hole, yaw, head, arch, tail } = this, [a, b, c, d] = this._v;
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const sh = this.shiver ? (Math.random() - 0.5) * this.shiver : 0;
    const f = cur.f + Math.sin(t * 0.9) * 0.35 * sway + sh, s = cur.s + Math.sin(t * 0.63 + 1) * 0.8 * sway + sh, h = cur.h + Math.sin(t * 1.25) * 0.28 * sway;
    this.local(f, s, h, a);                                                // Kopfansatz
    b.copy(this._look).sub(a).normalize();                                 // Blick
    b.y = clamp(b.y, -0.96, 0.8); b.normalize();
    // Halskurve: aus dem Loch, Schwanenhals nach hinten, dann in den Kopf
    const dist = Math.hypot(f, s), low = 1 - sstep(1.5, 5.5, h);
    const back = 1.5 + 0.12 * h, midY = Math.max(h * 0.5, 2.6 + low * 1.6 + dist * 0.12);
    const C = this._ctrl, set = (i, x, y, z) => { C[i][0] = x; C[i][1] = y; C[i][2] = z; };
    set(0, hole.x, -16, hole.z); set(1, hole.x + sn * 0.3, -5, hole.z + cs * 0.3);
    set(2, hole.x, -0.4, hole.z);
    const k = low * 0.34;
    this.local(f * k - back * (1 - low * 0.7), s * (0.2 + k), midY, c);
    set(3, c.x, c.y, c.z);
    const sag = 2.5;
    set(4, a.x - b.x * sag, a.y - b.y * sag * 0.75 + 0.35, a.z - b.z * sag); set(5, a.x, a.y, a.z);
    const cv = this.cv.front.clear().spline(C);
    const L = cv.length, e = this.rise;
    const u = this._headU = L - (1 - e) * Math.max(8, L - 11.5);
    cv.at(u, head.pos); cv.at(u - 0.8, d); d.subVectors(head.pos, d).normalize();
    head.fwd.copy(d).lerp(b, sstep(0.72, 1, e) * this.want.lookK).normalize();
    // Kopf oben: im Stand weltoben, beim Auftauchen Rücken nach hinten
    c.set(-sn, 0.001, -cs).lerp(UP, sstep(0.3, 0.95, e)); head.up.copy(c).addScaledVector(head.fwd, -c.dot(head.fwd)).normalize();
    this._chain(cv, u, 0, N_FRONT, head.up);
    // Bogen: gleitet langsam durch seine zwei Löcher
    const A = arch.a, B = arch.b, x = (A.x + B.x) / 2, z = (A.z + B.z) / 2;
    if (arch.k > 0.01) {
      arch.flow = Math.sin(t * 0.42) * 1.1;
      const dy = -(1 - sstep(0, 1, arch.k)) * (arch.h + 3.5), ah = arch.h + Math.sin(t * 0.8) * 0.25 + dy, ox = (B.x - A.x) * 0.16, oz = (B.z - A.z) * 0.16;
      const av = this.cv.arch.clear().spline([[A.x - ox * 0.3, dy - 7, A.z - oz * 0.3], [A.x, dy * 0.6 - 0.8, A.z], [x - ox * 1.35, ah * 0.86, z - oz * 1.35],
        [x + ox * 1.35, ah * 0.86, z + oz * 1.35], [B.x, dy * 0.6 - 0.8, B.z], [B.x + ox * 0.3, dy - 7, B.z + oz * 0.3]]);
      d.set(A.x - B.x, 0, A.z - B.z).normalize();                          // Rücken außen am Bogen
      this._chain(av, av.length / 2 + (OFF[N_FRONT] + OFF[N_FRONT + N_ARCH - 1]) / 2 + arch.flow, N_FRONT, N_FRONT + N_ARCH, d.negate());
    } else for (let i = N_FRONT; i < N_FRONT + N_ARCH; i++) this.P[i].set(x, -30, z);
    if (tail.k > 0.001) this._tail(); else for (let i = N_FRONT + N_ARCH; i < N; i++) this.P[i].set(tail.x, -30, tail.z);
  }

  _tail() {
    const { tail, t, yaw } = this, i0 = N_FRONT + N_ARCH, [a, , , d, v] = this._v;
    if (!tail.free) {                                                      // Ruhehaltung: Skorpionschweif, die Klinge zeigt nach vorn
      const sn = Math.sin(yaw), cs = Math.cos(yaw);
      tail.tip.copy(a.set(tail.x + sn * 2.4 + Math.sin(t * 0.8) * 1.1 * cs, 7.2 + Math.sin(t * 1.1) * 0.5, tail.z + cs * 2.4 - Math.sin(t * 0.8) * 1.1 * sn));
    }
    tail.cur.lerp(tail.tip, 1 - Math.exp(-this._dt * tail.stiff));
    const k = sstep(0, 1, tail.k), tp = tail.cur;
    const dx = tp.x - tail.x, dz = tp.z - tail.z, dist = Math.hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist;
    const reach = clamp(dist / 10.5), curl = 1 - reach;
    const cv = this.cv.tail.clear().spline([[tail.x, -14, tail.z], [tail.x, -4, tail.z], [tail.x, -0.3, tail.z],
      [tail.x - ux * 1.6 * curl + dx * 0.14, Math.max(tp.y * 0.46, 2.2 + 1.6 * curl), tail.z - uz * 1.6 * curl + dz * 0.14],
      [tail.x - ux * 0.5 * curl + dx * 0.55, Math.max(tp.y * 0.96 + 0.4, 3.4 * curl + 1), tail.z - uz * 0.5 * curl + dz * 0.55], [tp.x, tp.y, tp.z]]);
    const tipU = cv.length - (1 - k) * (cv.length - 10);
    // die Kurve läuft zur Spitze, „vorwärts“ zeigt bei den Ringen zum Leib
    for (let i = N - 1; i >= i0; i--) {
      const u = tipU - (OFF[N - 1] - OFF[i]);
      cv.at(u, this.P[i]); cv.at(u + 0.4, this.T[i]); cv.at(u - 0.4, v);
      this.T[i].subVectors(v, this.T[i]).normalize();
    }
    this._frames(i0, N, d.set(-ux, 0.2, -uz).normalize());
  }

  _rail(dt) {
    const r = this.cv.rail, { head } = this, [a] = this._v;
    this.railU += this.railSpeed * dt;
    r.at(this.railU, head.pos); r.at(this.railU - 0.7, a);
    head.fwd.subVectors(head.pos, a).normalize();
    if (head.fwd.lengthSq() < 0.5) head.fwd.set(0, 1, 0);
    head.up.addScaledVector(head.fwd, -head.up.dot(head.fwd)).normalize();
    this._chain(r, this.railU, 0, N, head.up);
  }

  /** Ringe from..to an eine Kurve hängen; der Kopfansatz liegt bei u. */
  _chain(cv, u, from, to, up) {
    const { P, T } = this, v = this._v[5];
    for (let i = from; i < to; i++) {
      const s = u - OFF[i];
      cv.at(s, P[i]); cv.at(s + 0.4, T[i]); cv.at(s - 0.4, v); T[i].sub(v).normalize();
    }
    this._frames(from, to, up);
  }
  /** Verdrehungsarme Rahmen: Rückenrichtung von Ring zu Ring weiterreichen. */
  _frames(from, to, up) {
    const { T, Uv } = this, u = this._v[5].copy(up);
    for (let i = from; i < to; i++) {
      u.addScaledVector(T[i], -u.dot(T[i]));
      if (u.lengthSq() < 1e-4) u.set(T[i].y, -T[i].x, 0.01);
      u.normalize(); Uv[i].copy(u);
    }
  }

  _write(dt) {
    const { P, T, Uv, inst, slot, head, _m: m, _s: X, prevY } = this;
    const pulse = this.t * 1.6;
    for (let i = 0; i < N; i++) {
      const [k, j] = slot[i], s = SIZE[i] * (1 + 0.02 * Math.sin(pulse - i * 0.5));
      X.crossVectors(Uv[i], T[i]);
      m.set(X.x * s, Uv[i].x * s, T[i].x * s, P[i].x, X.y * s, Uv[i].y * s, T[i].y * s, P[i].y, X.z * s, Uv[i].z * s, T[i].z * s, P[i].z, 0, 0, 0, 1);
      m.toArray(inst[k].instanceMatrix.array, j * 16);
      // Erdlöcher, wo der Leib den Boden durchstößt
      if (Math.abs(P[i].y) < 0.75 && Math.abs(T[i].y) > 0.22) {
        const ty = Math.abs(T[i].y) < 0.3 ? 0.3 * Math.sign(T[i].y) : T[i].y, q = -P[i].y / ty, x = P[i].x + T[i].x * q, z = P[i].z + T[i].z * q;
        const r = SIZE[i] * 1.2, fresh = this.holes.touch(x, z, r, 0.5);
        const v = Math.abs(P[i].y - prevY[i]) / Math.max(0.004, dt);
        if (this.onGround && (fresh || v > 3)) this.onGround(x, z, r, v, fresh);
      }
      prevY[i] = P[i].y;
    }
    for (const k of Object.keys(inst)) inst[k].instanceMatrix.needsUpdate = true;
    const hg = this.headG;
    X.crossVectors(head.up, head.fwd).normalize();
    m.makeBasis(X, head.up, head.fwd); hg.quaternion.setFromRotationMatrix(m);
    hg.position.copy(head.pos);
    const j = clamp(this.cur.jaw, 0, 1.2);
    for (const p of this.jaws) p.rotation.set(0.04 + j * 0.62, j * 0.42, -j * 0.1, 'YXZ');
    // Klinge am Schweifende
    const l = N - 1, s = SIZE[l] * 2.1;
    X.crossVectors(Uv[l], T[l]);
    this.stinger.matrix.set(X.x * s, Uv[l].x * s, T[l].x * s, P[l].x - T[l].x * 0.3, X.y * s, Uv[l].y * s, T[l].y * s, P[l].y - T[l].y * 0.3, X.z * s, Uv[l].z * s, T[l].z * s, P[l].z - T[l].z * 0.3, 0, 0, 0, 1);
    this.stinger.matrixWorldNeedsUpdate = true;
  }

  /** Maul in Weltkoordinaten. */
  mouth(out = V3(), ahead = 3) { const h = this.head; return out.copy(h.pos).addScaledVector(h.fwd, ahead).addScaledVector(h.up, -0.45); }

  dispose() {
    this.holes.dispose();
    for (const m of Object.values(this.inst)) { m.geometry.dispose(); m.dispose(); }
    for (const m of this.mats) m.dispose();
    this.group.parent?.remove(this.group);
  }
}
const SPRINGS = [['f', 'vf'], ['s', 'vs'], ['h', 'vh']];
export { N as RINGS, N_FRONT, N_ARCH, SIZE as RING_SIZE, OFF as RING_OFF };
