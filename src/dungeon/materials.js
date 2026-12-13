// Werkstoffe der Dungeons. Alle Netze tragen Eckfarben; der vierte Farbwert sagt, wie viel davon von selbst leuchtet.
// Einmal erzeugt und geteilt (G.assets räumt sie beim Gebietswechsel nicht ab).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { patchCutout } from '../render/occlusion.js';

const KINDS = {
  stone: { rough: 0.93, bump: 0.85 }, wet: { rough: 0.42, bump: 0.7 }, wood: { rough: 0.84, bump: 0.5 }, metal: { rough: 0.42, metal: 0.65, bump: 0.3 },
  ice: { rough: 0.13, bump: 0.25, self: 0.05 }, crystal: { rough: 0.2, bump: 0.15, self: 0.04 }, cloth: { rough: 1, bump: 0.3 },
};
const cache = new Map();
const keep = (m) => { G.assets?.markShared?.(m); return m; };
const GLOW = 1.9;
/** Leuchtanteil aus dem vierten Farbwert; self: ein Hauch Eigenlicht (Eis). */
function patchGlow(m, self = 0) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `
      float dgnGlow = 0.0; vec3 dgnCol = vec3(1.0);
      #if defined( USE_COLOR_ALPHA )
        dgnGlow = 1.0 - vColor.a; dgnCol = vColor.rgb; diffuseColor.rgb *= vColor.rgb * (1.0 - dgnGlow * 0.9);
      #elif defined( USE_COLOR )
        dgnCol = vColor.rgb; diffuseColor.rgb *= vColor.rgb;
      #endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += dgnCol * (dgnGlow * ${GLOW.toFixed(2)} + ${self.toFixed(3)});`);
  };
  m.customProgramCacheKey = () => 'dgnGlow' + self;
  return m;
}
/** kind: KINDS · cut: löst sich vor dem Helden auf (Wände) */
export function material(kind = 'stone', cut = false) {
  const k = kind + (cut ? '|c' : ''); if (cache.has(k)) return cache.get(k);
  const d = KINDS[kind] || KINDS.stone, n = G.assets.tex('detailNormal');
  const m = patchGlow(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: d.rough, metalness: d.metal || 0, normalMap: n }), d.self || 0);
  m.normalScale.set(d.bump, d.bump); m.name = 'dgn_' + k; if (cut) patchCutout(m);
  cache.set(k, keep(m)); return m;
}

// ------------------------------------------------------------------------------------------------ Flüssigkeiten
export const LIQUID_TIME = { value: 0 };
/** look: wasser | lava | gift; o: { a: dunkel, b: hell, k: Deckkraft } */
export function liquid(look, o = {}) {
  const k = 'liq|' + look + JSON.stringify(o); if (cache.has(k)) return cache.get(k);
  const lava = look === 'lava', a = new THREE.Color(o.a || (lava ? '#1c0603' : look === 'gift' ? '#16330c' : '#0e3432')), b = new THREE.Color(o.b || (lava ? '#ff6a1c' : look === 'gift' ? '#9be84a' : '#6fd0bd'));
  const m = new THREE.MeshStandardMaterial({ color: a, roughness: lava ? 0.85 : 0.12, metalness: 0, transparent: !lava, opacity: o.k ?? (look === 'gift' ? 0.86 : 0.72), depthWrite: lava });
  if (!lava) { m.normalMap = G.assets.tex('detailNormal'); m.normalScale.set(0.35, 0.35); }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = LIQUID_TIME; sh.uniforms.uB = { value: b }; sh.uniforms.uN = { value: G.assets.tex('noise') };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLw;').replace('#include <project_vertex>', '#include <project_vertex>\nvLw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLw; uniform float uT; uniform vec3 uB; uniform sampler2D uN;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 lp = vLw.xz * ${lava ? '1.7' : '1.0'};
        float n1 = texture2D(uN, lp * 0.041 + vec2(uT * 0.010, uT * 0.006)).r;
        float n2 = texture2D(uN, lp * 0.11 + vec2(-uT * 0.017, uT * 0.012) + n1 * 0.5).r;
        float n3 = texture2D(uN, lp * 0.27 + vec2(uT * 0.024, -uT * 0.015) + n2 * 0.35).r;
        ${lava ? `float h = n1 * 0.45 + n2 * 0.35 + n3 * 0.2;
        float vein = 1.0 - smoothstep(0.0, 0.028, abs(h - 0.47)), pool = 1.0 - smoothstep(0.35, 0.43, h);
        vec3 hot = mix(uB * 0.8, vec3(1.0, 0.82, 0.36), clamp(vein * 0.5 + pool * 0.55, 0.0, 1.0));
        totalEmissiveRadiance += hot * (vein * 0.55 + pool * 0.75 + 0.035) * (0.88 + 0.12 * sin(uT * 1.6 + n1 * 14.0));`
    : `float w = pow(max(0.0, 1.0 - abs(n2 - n3) * 2.2), 9.0) * 0.55 + pow(max(0.0, 1.0 - abs(n1 - n3) * 2.0), 11.0) * 0.4;
        totalEmissiveRadiance += uB * (w * ${look === 'gift' ? '0.42' : '0.2'} + ${look === 'gift' ? '0.09' : '0.02'});`}`);
  };
  m.customProgramCacheKey = () => 'dgnLiq' + look; m.name = 'dgn_liquid'; cache.set(k, keep(m)); return m;
}

/** Leuchtendes Siegel (Schranke): Runenfeld, addierend. */
export function sealMaterial(color = '#58c8ff') {
  const k = 'seal' + color; if (cache.has(k)) return cache.get(k);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: LIQUID_TIME, uC: { value: new THREE.Color(color) }, uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uT, uK; uniform vec3 uC;
      void main(){ vec2 p = (vU - 0.5) * vec2(1.48, 2.7); float r = length(p - vec2(0.0, 0.1)), a = atan(p.y - 0.1, p.x);
        float ring = (1.0 - smoothstep(0.0, 0.02, abs(r - 0.5))) + (1.0 - smoothstep(0.0, 0.014, abs(r - 0.42))) + step(0.5, fract(a * 2.865 + uT * 0.12)) * (1.0 - smoothstep(0.0, 0.03, abs(r - 0.46))) * 0.7;
        float star = (1.0 - smoothstep(0.0, 0.018, abs(cos(a * 3.0 - uT * 0.2) * r - 0.2))) * step(r, 0.42);
        float veil = 0.16 + 0.1 * sin(p.y * 9.0 + uT * 1.4 + sin(p.x * 5.0 + uT)) ; float rim = smoothstep(0.55, 0.74, abs(p.x)) + smoothstep(1.15, 1.35, abs(p.y));
        gl_FragColor = vec4(uC * (ring * 1.6 + star * 1.2 + veil + rim * 0.5) * uK, 1.0); }`,
  });
  cache.set(k, keep(m)); return m;
}
