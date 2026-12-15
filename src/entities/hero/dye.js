// Färbematerial der Helden-Teile (tools/hero/build_parts.py): ein gemeinsames Shaderprogramm für alle Teile.
//
// Jedes Teil trägt zwei Farbattribute:
//   color   (COLOR_0) Färbemaske: Anteil der Kanäle 0..3 (Hauptstoff, Zweitstoff, Metall, Leder/Akzent)
//   color_1 (COLOR_1) r = leuchtend (Runen, Adern, Glut), g = Kantenmaske (0.5 flach, hell = Kante), a = Verdeckung
// Je Kanal: Farbe, Werkstoff (Rauheit, Metall, Gewebe, Narbung). Das Oberflächenmuster entsteht prozedural in der
// Ruhepose (Attribut position vor der Verformung), es wandert also mit dem Stoff und braucht keine Texturen.
// Leuchten: Farbe, Stärke und Fluss (wandernde Pulse entlang der Figur, für Energieadern).
import * as THREE from 'three';

/** Werkstoffe: Rauheit, Metall, Gewebe (feine Fäden), Narbung (Leder, gehämmertes Metall), Glanz an Kanten. */
export const MATERIALS = {
  linen: { rough: 0.9, metal: 0, weave: 1.0, grain: 0.25, wear: 0 },
  wool: { rough: 0.95, metal: 0, weave: 0.7, grain: 0.55, wear: 0 },
  velvet: { rough: 0.78, metal: 0, weave: 0.35, grain: 0.2, wear: 0 },
  silk: { rough: 0.42, metal: 0.05, weave: 0.55, grain: 0.05, wear: 0 },
  leather: { rough: 0.6, metal: 0, weave: 0, grain: 1.0, wear: 0.35 },
  hide: { rough: 0.8, metal: 0, weave: 0, grain: 1.3, wear: 0.2 },
  iron: { rough: 0.42, metal: 0.92, weave: 0, grain: 0.7, wear: 1.0 },
  steel: { rough: 0.3, metal: 0.95, weave: 0, grain: 0.35, wear: 0.9 },
  gold: { rough: 0.28, metal: 1, weave: 0, grain: 0.3, wear: 0.7 },
  silver: { rough: 0.24, metal: 1, weave: 0, grain: 0.25, wear: 0.8 },
  bone: { rough: 0.55, metal: 0, weave: 0, grain: 0.6, wear: 0.6 },
  wood: { rough: 0.7, metal: 0, weave: 0, grain: 0.9, wear: 0.4 },
  gem: { rough: 0.08, metal: 0.2, weave: 0, grain: 0, wear: 0 },
};

const shared = { uTime: { value: 0 } };
/** Je Bild aufrufen (PlayerModel.update): treibt Glut, Pulse und Adernfluss (Wanduhr, mehrfacher Aufruf schadet nicht). */
export function tickDye() { shared.uTime.value = (performance.now() / 1000) % 3600; }

const V4 = (a) => new THREE.Vector4(a[0], a[1], a[2], a[3]);

/**
 * Material für ein Teil. look = { dye: [c0, c1, c2, c3] (Hex/CSS), mats: [w0..w3] (MATERIALS-Schlüssel),
 * glow: Farbe, glowI: Stärke, flow: 0..1 (wandernde Pulse) }.
 */
export function createDyeMaterial(look = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  m.name = 'heroDye';
  const u = {
    uDye: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
    uRough: { value: new THREE.Vector4() }, uMetal: { value: new THREE.Vector4() },
    uWeave: { value: new THREE.Vector4() }, uGrain: { value: new THREE.Vector4() }, uWear: { value: new THREE.Vector4() },
    uGlow: { value: new THREE.Color(0xff6a1a) }, uGlowI: { value: 2.2 }, uFlow: { value: 0 },
    uTime: shared.uTime,
  };
  m.userData.dye = u;
  setDye(m, look);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 color;
attribute vec4 color_1;
varying vec4 vMask;
varying vec4 vFx;
varying vec3 vRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
	vMask = color; vFx = color_1; vRest = position;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uDye[4];
uniform vec4 uRough, uMetal, uWeave, uGrain, uWear;
uniform vec3 uGlow;
uniform float uGlowI, uFlow, uTime;
varying vec4 vMask;
varying vec4 vFx;
varying vec3 vRest;
float dyHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dyNoise(vec3 x) {
	vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(dyHash(i), dyHash(i + vec3(1, 0, 0)), f.x), mix(dyHash(i + vec3(0, 1, 0)), dyHash(i + vec3(1, 1, 0)), f.x), f.y),
	           mix(mix(dyHash(i + vec3(0, 0, 1)), dyHash(i + vec3(1, 0, 1)), f.x), mix(dyHash(i + vec3(0, 1, 1)), dyHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
	vec4 dyM = vMask;
	float dySum = max(dyM.r + dyM.g + dyM.b + dyM.a, 1e-3);
	dyM /= dySum;
	float dyLit = step(0.5, vFx.r);
	vec3 dyBase = uDye[0] * dyM.r + uDye[1] * dyM.g + uDye[2] * dyM.b + uDye[3] * dyM.a;
	float dyWeave = dot(dyM, uWeave), dyGrain = dot(dyM, uGrain), dyWear = dot(dyM, uWear), dyMetalK = dot(dyM, uMetal);
	vec3 dyP = vRest * 60.0;
	float dyFw = clamp(1.0 - length(fwidth(vRest)) * 900.0, 0.0, 1.0);
	float dyN1 = dyNoise(dyP), dyN2 = dyNoise(dyP * 3.1 + 7.0), dyN3 = dyNoise(vRest * 9.0);
	float dyThread = (sin(vRest.x * 1400.0 + vRest.z * 300.0) * sin(vRest.z * 1400.0 - vRest.y * 300.0)) * dyFw;
	float dyHeight = dyWeave * (dyThread * 0.35 + dyN2 * 0.35) + dyGrain * (dyN1 * 0.6 + dyN2 * 0.4);
	float dyEdge = vFx.g;
	// Werkstoffbild: Gewebe flimmert leicht, Leder wird in Mulden dunkler, Metall glänzt an Kanten und setzt in Mulden Schmutz an
	vec3 dyCol = dyBase * (1.0 + (dyN3 - 0.5) * 0.18 + dyThread * 0.04 * dyWeave);
	dyCol *= mix(1.0, 0.7 + 0.6 * dyN1, dyGrain * 0.35);
	float dyConv = clamp((dyEdge - 0.5) * 2.0, 0.0, 1.0), dyCav = clamp((0.5 - dyEdge) * 2.0, 0.0, 1.0);
	dyCol = mix(dyCol, dyCol * 1.7 + 0.06, dyConv * dyWear * 0.55);
	dyCol *= 1.0 - dyCav * (0.35 + 0.3 * dyMetalK);
	dyCol *= mix(1.0, vFx.a, 0.9);
	diffuseColor.rgb = mix(dyCol, uGlow * 0.6, dyLit);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	roughnessFactor = clamp(dot(dyM, uRough) + (dyN2 - 0.5) * 0.18 * (dyGrain + dyWeave) - dyConv * dyWear * 0.15 + dyCav * 0.1, 0.04, 1.0);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
	metalnessFactor = dyMetalK * (1.0 - dyCav * 0.4);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	{
		vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
		float hx = dFdx(dyHeight), hy = dFdy(dyHeight);
		vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
		float det = dot(dpx, r1);
		vec3 grad = sign(det) * (hx * r1 + hy * r2);
		normal = normalize(abs(det) * normal - grad * 0.0016);
	}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	{
		float dyPulse = 0.78 + 0.22 * sin(uTime * 2.3 + vRest.y * 9.0);
		float dyRun = pow(0.5 + 0.5 * sin(vRest.y * 26.0 - uTime * 3.4 + dyN3 * 4.0), 6.0);
		totalEmissiveRadiance += uGlow * uGlowI * dyLit * (dyPulse + uFlow * dyRun * 2.2);
	}`);
  };
  m.customProgramCacheKey = () => 'heroDye1';
  return m;
}

/** Farben, Werkstoffe und Leuchten eines Materials setzen (ohne Neukompilieren). */
export function setDye(m, look = {}) {
  const u = m.userData.dye;
  if (!u) return;
  const dye = look.dye || [];
  const mats = (look.mats || ['linen', 'linen', 'iron', 'leather']).map((k) => MATERIALS[k] || MATERIALS.linen);
  for (let i = 0; i < 4; i++) u.uDye.value[i].set(dye[i] ?? ['#8a7a66', '#c8b89a', '#8c9096', '#5a3e28'][i]);
  u.uRough.value.copy(V4(mats.map((x) => x.rough)));
  u.uMetal.value.copy(V4(mats.map((x) => x.metal)));
  u.uWeave.value.copy(V4(mats.map((x) => x.weave)));
  u.uGrain.value.copy(V4(mats.map((x) => x.grain)));
  u.uWear.value.copy(V4(mats.map((x) => x.wear)));
  if (look.glow != null) u.uGlow.value.set(look.glow);
  u.uGlowI.value = look.glowI ?? 2.2;
  u.uFlow.value = look.flow ?? 0;
}
