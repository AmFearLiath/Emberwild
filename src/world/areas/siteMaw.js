// Vorlage „maw“ des Schauplatz-Baukastens (world/areas/site.js): der Stromschlund, Arena des Lindwurms Ormrath
// (bosses/ormrath.js, Ablauf in bosses/ormrathLair.js). Von Süden führt ein Hohlweg durch das Gerippe eines älteren
// Wurms in einen Krater. Der aufgerissene Glutstrom zieht leuchtende Adern durch den Boden.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { ORMRATH_GLB, ormrathStone } from '../../bosses/ormrathBody.js';
import { FX_UNIFORMS } from '../../render/fx/common.js';

const PI = Math.PI, TAU = PI * 2;
export const MAW = { x: 0, z: -8, r: 24 };
const BOWL = 30, GAP = 1.14;              // Kraterradius, halber Öffnungswinkel nach Süden (gemessen ab +X)

/** Aufgerissene Stromadern: verästelte Linien vom Krater nach außen, einmal auf eine Fläche gezeichnet. */
function veinTexture(rng) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.lineCap = 'round';
  const lines = [];
  const grow = (px, py, a, w, len) => {
    const pts = [[px, py, w]];
    for (let i = 0; i < len; i++) {
      a += rng.range(-0.5, 0.5); px += Math.cos(a) * 15; py += Math.sin(a) * 15;
      const ww = w * (1 - i / len * 0.85); pts.push([px, py, ww]);
      if (w > 1.4 && rng.range(0, 1) < 0.13) grow(px, py, a + rng.pick([-1, 1]) * rng.range(0.5, 1.1), ww * 0.6, Math.round((len - i) * 0.6));
    }
    lines.push(pts);
  };
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rng.range(-0.2, 0.2); grow(S / 2 + Math.cos(a) * 26, S / 2 + Math.sin(a) * 26, a, rng.range(3.2, 5), 27); }
  const draw = (style, k, blur) => {
    x.filter = blur ? `blur(${blur}px)` : 'none'; x.strokeStyle = style;
    for (const p of lines) for (let i = 1; i < p.length; i++) { x.lineWidth = Math.max(0.6, p[i][2] * k); x.beginPath(); x.moveTo(p[i - 1][0], p[i - 1][1]); x.lineTo(p[i][0], p[i][1]); x.stroke(); }
  };
  draw('#300', 5, 8);                     // R = Schein, G = heller Kern, B = dunkler Rand
  x.globalCompositeOperation = 'lighter';
  draw('#00c', 3.6, 2); draw('#800', 2.2, 4); draw('#0f0', 0.9, 1);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
  return t;
}

export const maw = {
  ring: 'cliff',
  /** Vor dem Bau: Modelle laden (Rippen, Schädel, Kristalle). */
  async prepare() { await G.assets.loadGLB(ORMRATH_GLB); },
  edge(rng) {
    const pts = [];
    for (let z = 44; z >= 24; z -= 4) pts.push({ x: 12.5 + Math.sin(z * 0.3) * 1.2, z });
    const n = 26, f0 = GAP, span = TAU - (PI - 2 * GAP);
    for (let k = 0; k <= n; k++) { const f = f0 - k / n * span, r = BOWL + rng.range(-1, 1.4); pts.push({ x: MAW.x + Math.cos(f) * r, z: MAW.z + Math.sin(f) * r }); }
    for (let z = 24; z <= 44; z += 4) pts.push({ x: -12.5 + Math.sin(z * 0.3 + 2) * 1.2, z });
    return pts;
  },
  out(p) { return p.z > 22.5 ? (p.x > 0 ? 0 : PI) : Math.atan2(p.z - MAW.z, p.x - MAW.x); },

  build(a) {
    const { put, rng, L, splat, group, nav } = a;
    const { x: CX, z: CZ } = MAW;
    // verbrannter Kraterboden, Gras nur am Rand
    splat.circle(1, CX, CZ, 27, 1, 0.22);
    splat.circle(3, CX, CZ, 13, 0.55, 0.5);
    a.road([{ x: 0, z: 22 }, { x: 0, z: 8 }], 3.6);

    const geo = {};
    const gltf = G.assets.cached?.(ORMRATH_GLB);
    const place = (g) => {
      g.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
      const bone = ormrathStone('bone'), crystal = ormrathStone('crystal');
      // der alte Schädel ist tot: leere Augen, stumpfe Kristalle
      geo.oldSkull = geo.skull.clone();
      const col = geo.oldSkull.attributes.color;
      for (let i = 0; i < col.count; i++) if (col.getW(i) > 0.25) { const e = col.getX(i) > col.getZ(i); col.setXYZW(i, e ? 0.01 : 0.12, e ? 0.01 : 0.14, e ? 0.01 : 0.13, 0); }
      const add = (name, mat, x, y, z, rot, s) => {
        const m = new THREE.Mesh(geo[name], mat); m.position.set(x, y, z); m.rotation.set(...rot, 'YXZ');
        if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s);
        m.castShadow = m.receiveShadow = true; group.add(m); return m;
      };
      // Rippentor über dem Hohlweg
      for (let i = 0; i < 6; i++) {
        const z = 31 - i * 2.9, s = 0.92 + Math.sin((i + 1) / 7 * PI) * 0.42;
        for (const k of [1, -1]) {
          if (i === 2 && k < 0) continue;                  // eine ist gebrochen
          add('rib', bone, k * 5.2, -0.5, z + rng.range(-0.3, 0.3), [rng.range(-0.05, 0.05), rng.range(-0.1, 0.1), k * rng.range(-0.04, 0.05)], [k * s, s * rng.range(0.94, 1.05), s]);
        }
      }
      add('rib', bone, -8.2, 0.3, 24.6, [1.45, 0.5, 0.3], [-1, 0.9, 1]);
      // der Schädel des Vorgängers, halb versunken
      add('oldSkull', bone, -13.5, 0.1, 10.5, [0.12, 0.85, 0.28], 1.35);
      // weitere Rippen als Kranz im Krater
      for (const [f, s, t] of [[2.55, 1.25, 0.2], [2.8, 1.1, 0.35], [3.05, 1.3, 0.16], [-0.35, 1.3, 0.2], [-0.1, 1.12, 0.3], [0.18, 1.25, 0.15]]) {
        const r = 27.6, X = CX + Math.cos(f) * r, Z = CZ + Math.sin(f) * r;
        add('rib', bone, X, -0.6, Z, [0, -f, t], [s, s, s]);
      }
      // Kristalle, die der Strom nach oben drückt
      for (const [f, r, s] of [[-2.35, 26.5, 2.4], [-2.18, 24.6, 1.3], [-1.57, 27.4, 2.9], [-1.38, 25.6, 1.4], [-0.85, 26.6, 2.3], [-0.68, 24.9, 1.2], [2.2, 26.4, 1.7], [0.62, 26.2, 1.8], [3.4, 26.2, 1.5]]) {
        const X = CX + Math.cos(f) * r, Z = CZ + Math.sin(f) * r;
        add('shard', crystal, X, -0.25, Z, [rng.range(-0.12, 0.12), rng.range(0, TAU), rng.range(-0.15, 0.15)], s);
      }
    };
    const loaded = gltf || null;
    if (loaded) place(loaded); else G.assets.loadGLB(ORMRATH_GLB).then(place).catch((e) => console.warn('[maw]', e));

    // Sperrflächen (Rippenfüße, Schädel, Kristalle)
    for (let i = 0; i < 6; i++) for (const k of [1, -1]) if (!(i === 2 && k < 0)) nav.blockCircle(k * 5.3, 31 - i * 2.9, 0.7);
    nav.blockCircle(-14.5, 11.5, 3.6);
    for (const f of [-2.35, -1.57, -0.85, 2.2, 0.62, 3.4]) nav.blockCircle(CX + Math.cos(f) * 26.8, CZ + Math.sin(f) * 26.8, 2);
    for (const f of [-1.96, -1.57, -1.15]) a.light(CX + Math.cos(f) * 23.5, CZ + Math.sin(f) * 23.5, { y: 2.4, color: 0x3fe0ea, intensity: 24, distance: 15, flicker: 0.06 });
    a.light(0, 23, { y: 3, color: 0x58d8e8, intensity: 14, distance: 13, flicker: 0.05 });

    // Basaltzähne und Geröll am Kraterrand
    for (let i = 0; i < 26; i++) {
      const f = GAP - 0.1 - i / 26 * (TAU - (PI - 2 * GAP) - 0.2), r = rng.range(27.6, 29.6), s = rng.range(1, 1.7);
      put('rock_e', CX + Math.cos(f) * r, CZ + Math.sin(f) * r, { scale: [s, s * rng.range(1.6, 2.8), s], block: 1.2 });
    }
    for (let i = 0; i < 18; i++) {
      const f = rng.range(0, TAU), r = rng.range(21, 26);
      if (f > 1.15 && f < 2) continue;
      put(rng.pick(['rock_c', 'rock_d', 'bones_scatter', 'rock_b']), CX + Math.cos(f) * r, CZ + Math.sin(f) * r, { scale: rng.range(0.4, 0.8) });
    }
    for (const [x, z] of [[9.6, 27], [-9.4, 33], [9.8, 37], [-9.6, 41]]) a.tree(rng.pick(['dead_1', 'dead_2', 'twisted_2']), x, z, rng.range(1, 1.3), 0);

    // leuchtende Adern
    const veins = new THREE.Mesh(new THREE.PlaneGeometry(56, 56).rotateX(-PI / 2), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: veinTexture(rng) }, uTime: FX_UNIFORMS.uTime, uA: { value: new THREE.Color(0x1fc8d8) }, uB: { value: new THREE.Color(0xff5a14) }, uHot: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform float uTime, uHot, uK; uniform vec3 uA, uB;
        void main() { vec3 m = texture2D(uMap, vUv).rgb; float r = length(vUv - 0.5) * 2.0;
          float w = 0.5 + 0.5 * sin(r * 16.0 - uTime * 2.2); w = 0.45 + 0.8 * w * w * w;
          float f = 1.0 - smoothstep(0.82, 1.0, r);
          vec3 c = mix(uA, uB, smoothstep(0.0, 0.35, uHot * 1.35 - r)) * (m.r * 0.14 + m.g * 0.62) * w * uK;
          float a = clamp(m.b * 0.75 + m.g, 0.0, 1.0);
          gl_FragColor = vec4(c, a) * f; }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    veins.position.set(CX, 0.035, CZ); veins.renderOrder = 1; veins.name = 'stromadern';
    group.add(veins);

    L.signpost = { x: 4, z: 35.5 };
    L.heart = { x: CX, z: CZ, r: 5 }; L.ormrath = { x: CX, z: CZ, r: 14 }; L.gate = { x: 0, z: 24 }; L.approach = { x: 0, z: 18 };
  },
};
