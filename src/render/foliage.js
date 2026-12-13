// Laub und Rinde: gemeinsame Aufwertung der Pflanzen- und Felsmaterialien beim Laden (core/assets.js).
//   dressPlants(root)  Laub wiegt sich im Wind, leuchtet gegen die Sonne durch, jeder Baum hat seinen eigenen Farbton,
//                      Ränder bleiben auch aus der Ferne dicht
//   dressFields(root)  kahle Bäume, Stümpfe und Felsen der Wendelauen: weiche Rundungen, Rinde bzw. Stein mit Moos
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/G.js';
import { patchCutout } from './occlusion.js';

/** Laufzeit des Windes (Sekunden) und Stärke; render/post.js treibt sie an. */
export const WIND = { time: { value: 0 }, force: { value: 0.5 } };
export function updateWind(dt) {
  WIND.time.value += dt;
  WIND.force.value += (0.5 + (G.weather?.wet || 0) * 0.6 - WIND.force.value) * Math.min(1, dt);
}

const LEAF = /leaves|leaf|flower|fern|clover|bush/i;

/** Laubmaterial mit Wind, Durchlicht und Farbspiel versehen (einmal je Material). */
export function foliageMaterial(m) {
  if (!m || m.userData.foliage) return m;
  m.userData.foliage = true;
  m.side = THREE.DoubleSide;
  m.transparent = false; m.depthWrite = true;
  m.alphaTest = 0.42;
  m.alphaToCoverage = true;
  m.roughness = 0.85; m.metalness = 0;
  if (m.map) { m.map.anisotropy = 4; m.map.needsUpdate = true; }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWindT = WIND.time; sh.uniforms.uWindF = WIND.force;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWindT, uWindF; varying vec3 vLeafN; varying float vLeafHue;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          mat4 lm = modelMatrix;
          #ifdef USE_INSTANCING
            lm = modelMatrix * instanceMatrix;
          #endif
          vec3 wp = (lm * vec4(position, 1.0)).xyz;
          vec3 stand = lm[3].xyz;
          vLeafHue = fract(sin(dot(floor(stand.xz * 2.0), vec2(12.9898, 78.233))) * 43758.5453);
          float hi = smoothstep(0.3, 5.0, wp.y - stand.y);
          float sway = sin(uWindT * 0.9 + stand.x * 0.21 + stand.z * 0.17) * 0.6 + sin(uWindT * 1.9 + wp.x * 0.25 + wp.y * 0.2) * 0.35;
          vec3 off = vec3(0.88, 0.0, 0.47) * (sway + 0.5) * hi * 0.11;
          float fl = uWindT * 4.2 + dot(wp, vec3(2.3, 3.1, 1.9));
          off += vec3(sin(fl), cos(fl * 1.13) * 0.8, sin(fl * 0.87 + 1.7)) * 0.018;
          off *= uWindF * 1.6;
          mat3 lr = mat3(lm); float ls = max(1e-4, dot(lr[0], lr[0]));
          transformed += (off * lr) / ls;
        }`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vLeafN = transformedNormal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLeafN; varying float vLeafHue;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
        {
          // kleine Mip-Stufen mitteln die Blattränder weg: Deckung ausgleichen, sonst werden ferne Kronen durchsichtig
          vec2 tx = vMapUv * vec2(textureSize(map, 0));
          float mip = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
          diffuseColor.a *= 1.0 + mip * 0.22;
          // jeder Baum einen Hauch anders: wärmer, kühler, heller
          diffuseColor.rgb *= mix(vec3(0.9, 1.0, 0.96), vec3(1.16, 1.03, 0.82), vLeafHue) * (0.92 + 0.16 * fract(vLeafHue * 7.3));
        }
        #endif`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vLeafN); nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 ld = directionalLights[0].direction;
          float thru = pow(max(dot(normalize(vViewPosition), -ld), 0.0), 2.0);
          float wrap = max(0.0, 0.35 - dot(normal, ld)) * 0.22;
          vec3 lc = vec3(1.0);
          #ifdef USE_COLOR
            lc = vColor.rgb * vColor.rgb;     // nur der lichte Rand der Krone lässt Licht durch
          #endif
          reflectedLight.directDiffuse *= 1.0 + thru * 1.3 * lc;
          reflectedLight.indirectDiffuse += directionalLights[0].color * diffuseColor.rgb * lc * (wrap + thru * 0.10) * 0.318;
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'ew-foliage-v1';
  m.needsUpdate = true;
  return m;
}

/** Pflanzen aus assets/nature. tree: verdeckt die Krone den Helden, öffnet sie sich um ihn herum (render/occlusion.js). */
export function dressPlants(root, tree = false) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m?.map && LEAF.test(m.name || '')) foliageMaterial(m);
      else if (m?.map) { m.map.anisotropy = 4; if (/bark/i.test(m.name || '')) { m.roughness = 0.95; m.metalness = 0; } }
      if (tree && m) patchCutout(m);
    }
  });
}

// ------------------------------------------------------------------------------------------------ Wendelauen-Baukasten
const WOODY = /^(tree_dead|stump|log_fallen|bush_dead)/, ROCKY = /^(rock_|cliff_rock)/;
let _bark = null;
const barkTex = () => {
  if (_bark) return _bark;
  const L = new THREE.TextureLoader();
  const t = (f, srgb) => { const x = L.load(`assets/nature/${f}`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  return (_bark = { map: { value: t('Bark_DeadTree.png', true) } });
};

/** Oberfläche aus drei Richtungen: Rinde oder Fels, ohne UV-Koordinaten. */
function surfaceMaterial(src, kind) {
  const m = src.clone();
  m.name = `${src.name}_${kind}`;
  m.flatShading = false;
  const u = kind === 'bark' ? { uSurf: barkTex().map } : { uSurf: { value: G.assets.tex('noise') } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSfP, vSfN, vSfW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSfP = position; vSfN = normal;
        { mat4 sm = modelMatrix;
          #ifdef USE_INSTANCING
            sm = modelMatrix * instanceMatrix;
          #endif
          vSfW = normalize(mat3(sm) * normal); }`);
    const body = kind === 'bark' ? /* glsl */`
        vec3 bw = pow(abs(normalize(vSfN)), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
        float s1 = dot(texture2D(uSurf, vSfP.zy * vec2(0.55, 0.28)).rgb, vec3(0.333)) * bw.x + dot(texture2D(uSurf, vSfP.xz * 0.5).rgb, vec3(0.333)) * bw.y + dot(texture2D(uSurf, vSfP.xy * vec2(0.55, 0.28)).rgb, vec3(0.333)) * bw.z;
        sfH = s1 * 9.0;
        diffuseColor.rgb *= clamp(0.35 + sfH * 1.15, 0.3, 1.7);
        // Flechten auf der Wetterseite
        float li = smoothstep(0.5, 0.85, vSfW.y * 0.5 + 0.35 + sfH * 0.25) * smoothstep(2.6, 0.2, vSfP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.09, 0.035) * (0.6 + sfH), li * 0.65);` : /* glsl */`
        vec3 bw = pow(abs(normalize(vSfN)), vec3(3.0)); bw /= bw.x + bw.y + bw.z;
        #define SF(k) (texture2D(uSurf, vSfP.zy * k).r * bw.x + texture2D(uSurf, vSfP.xz * k).r * bw.y + texture2D(uSurf, vSfP.xy * k).r * bw.z)
        float n1 = SF(0.21), n2 = SF(0.83), n3 = SF(2.7);
        float crack = 1.0 - smoothstep(0.0, 0.05, abs(n2 - 0.5) + n3 * 0.02);
        sfH = n2 * 0.5 + n3 * 0.35 - crack * 0.35;
        diffuseColor.rgb *= (0.62 + n1 * 0.4 + (n3 - 0.5) * 0.5 + n2 * 0.3) * (1.0 - crack * 0.45);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.08, 1.0, 0.88), smoothstep(0.4, 0.7, n1));
        // Moos dort, wo Regen liegen bleibt
        float mo = smoothstep(0.62, 0.9, vSfW.y * 0.75 + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.1, 0.028) * (0.5 + n3 * 1.1), mo * 0.8);`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSfP, vSfN, vSfW; uniform sampler2D uSurf; float sfH;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
      // Relief aus der Helligkeit (Ableitungen im Bild, wie eine Bumpmap)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection, k = ${kind === 'bark' ? '0.035' : '0.05'};
          vec3 gr = sign(det) * (dFdx(sfH) * r1 + dFdy(sfH) * r2) * k;
          normal = normalize(abs(det) * normal - gr);
        }`);
  };
  m.customProgramCacheKey = () => `ew-surface-${kind}-v1`;
  return m;
}

/** Punkte zusammenlegen und Normalen über flache Kanten hinweg runden. */
function smoothGeometry(geo, crease) {
  const g = geo;
  const tri = g.index ? g.index.array : null, n = tri ? tri.length : g.attributes.position.count, P = g.attributes.position;
  // Flächennormalen je Ort sammeln (nach Fläche gewichtet), dann je Ecke nur Nachbarn unter dem Knickwinkel mitteln
  const at = new Map(), key = (i) => `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), faces = [];
  for (let t = 0; t < n; t += 3) {
    const i0 = tri ? tri[t] : t, i1 = tri ? tri[t + 1] : t + 1, i2 = tri ? tri[t + 2] : t + 2;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1).sub(a); c.fromBufferAttribute(P, i2).sub(a);
    const f = b.clone().cross(c), u = f.clone().normalize(); faces.push(i0, i1, i2);
    for (const i of [i0, i1, i2]) { const k = key(i); if (!at.has(k)) at.set(k, []); at.get(k).push(f, u); }
  }
  const np = new Float32Array(n * 3), nn = new Float32Array(n * 3), col = g.attributes.color, nc = col ? new Float32Array(n * col.itemSize) : null, lim = Math.cos(crease), s = new THREE.Vector3();
  for (let v = 0; v < n; v++) {
    const i = faces[v], t = Math.floor(v / 3) * 3;
    a.fromBufferAttribute(P, faces[t]); b.fromBufferAttribute(P, faces[t + 1]).sub(a); c.fromBufferAttribute(P, faces[t + 2]).sub(a); b.cross(c).normalize();
    s.set(0, 0, 0); const L = at.get(key(i));
    for (let k = 0; k < L.length; k += 2) if (L[k + 1].dot(b) > lim) s.add(L[k]);
    if (s.lengthSq() < 1e-12) s.copy(b); s.normalize();
    np.set([P.getX(i), P.getY(i), P.getZ(i)], v * 3); nn.set([s.x, s.y, s.z], v * 3);
    if (nc) for (let q = 0; q < col.itemSize; q++) nc[v * col.itemSize + q] = col.getComponent(i, q);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(np, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  if (nc) out.setAttribute('color', new THREE.BufferAttribute(nc, col.itemSize));
  const r = mergeVertices(out, 1e-4);
  r.computeBoundingBox(); r.computeBoundingSphere();
  return r;
}

/** Bäume, Stümpfe und Felsen des Feld-Baukastens (env_fields.glb) aufwerten; die Formen und Maße bleiben. */
export function dressFields(root) {
  const mats = new Map();
  for (const n of root.children) {
    const kind = WOODY.test(n.name) ? 'bark' : ROCKY.test(n.name) ? 'rock' : null;
    if (!kind) continue;
    n.traverse((o) => {
      if (!o.isMesh || o.material?.name !== 'Body') return;
      o.geometry = smoothGeometry(o.geometry, kind === 'bark' ? 1.35 : 0.62);
      const k = kind + o.material.uuid;
      if (!mats.has(k)) mats.set(k, surfaceMaterial(o.material, kind));
      o.material = mats.get(k);
    });
  }
}
