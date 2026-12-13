// Aura magischer Tiere. Die Mutation bestimmt die Art (Schatten, Frost, Glut, Kristall, Titan), ohne Mutation die Seltenheit;
// Seltenheit und Tier-Stufe bestimmen die Stärke. Vier Schichten, die mit der Stärke dazukommen:
//   1. Fell: Randlicht, wandernde Adern/Eis/Facetten und leuchtende Augen im Material des Tieres (ein gemeinsames Shader-Programm)
//   2. Partikel aus dem gemeinsamen FX-Pool, gestartet auf der bewegten Körperoberfläche (Rücken, Flanken, Läufe)
//   3. Schimmer auf dem Boden unter dem Tier
//   4. Lichter, die das Tier umkreisen (legendär und einzigartig)
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS, FOG_VERT, FOG_FRAG, NOISE_GLSL, fxBudget, premultipliedBlend } from '../../render/fx/common.js';

const RARITY_POWER = { common: 0, magic: 0.35, rare: 0.55, legendary: 0.82, unique: 1 };
const PATTERN = { sheen: 0, shadow: 1, ember: 2, frost: 3, crystal: 4, titan: 5 };
const RANGE = 34;            // m um den Helden, in denen Partikel entstehen

// ------------------------------------------------------------------ Partikel
const mote = (colors, end, o = {}) => ({
  count: [1, 1], speed: [0.05, 0.22], dir: 'up', spread: 1.1, gravity: -0.32, drag: 0.7, life: [0.9, 1.9], size: [0.07, 0.015], sizeJitter: 0.6,
  colors, end, intensity: 3.2, blend: 'add', hardness: 2.2, orbit: [0.05, 0.3], spawnRadius: 0.05, flicker: 0.25, fadeIn: 0.2, fadeOut: 1.6, ...o,
});
const trail = (color, end) => ({
  count: [1, 1], speed: [0, 0.05], dir: 'sphere', gravity: 0, drag: 0.4, life: [0.4, 0.7], size: [0.1, 0.01], sizeJitter: 0.15,
  colors: [color], end, intensity: 0.75, blend: 'add', hardness: 1.4, spawnRadius: 0.008, fadeIn: 0.02, fadeOut: 1.1,
});
const twinkle = (colors, end, o = {}) => ({
  count: [1, 1], speed: [0, 0.12], dir: 'sphere', gravity: 0, drag: 1, life: [0.35, 0.75], size: [0.05, 0.22], sizeJitter: 0.5, grow: 0.5,
  colors, end, intensity: 2.6, blend: 'add', shape: 'star', spin: 0.8, spawnRadius: 0.03, fadeIn: 0.35, fadeOut: 2, ...o,
});
const flame = (colors, end, o = {}) => ({
  count: [1, 1], speed: [0.1, 0.4], dir: 'up', spread: 0.3, gravity: -1.1, drag: 0.8, life: [0.3, 0.6], size: [0.2, 0.07], sizeJitter: 0.55,
  colors, end, intensity: 1.7, alpha: 0.6, blend: 'add', shape: 'flame', rotate: false, spin: 0, spawnRadius: 0.04, fadeIn: 0.22, fadeOut: 1.4, ...o,
});
const veil = (colors, end, o = {}) => ({
  count: [1, 1], speed: [0.05, 0.25], dir: 'up', spread: 1.2, gravity: -0.22, drag: 0.9, life: [0.9, 1.7], size: [0.22, 0.62], sizeJitter: 0.35,
  colors, end, alpha: 0.34, blend: 'alpha', shape: 'smoke', spin: 0.7, grow: 0.7, orbit: [0.1, 0.35], spawnRadius: 0.05, fadeIn: 0.28, fadeOut: 1.3, ...o,
});
const splinter = (colors, end, o = {}) => ({
  count: [1, 1], speed: [0.05, 0.2], dir: 'sphere', gravity: -0.12, drag: 0.6, life: [1.0, 1.9], size: [0.12, 0.05], sizeJitter: 0.5,
  colors, end, intensity: 1.5, blend: 'add', shape: 'shard', spin: 1.6, orbit: [0.15, 0.4], spawnRadius: 0.12, fadeIn: 0.25, fadeOut: 2.2, ...o,
});

const PRESETS = {
  aura_arcane_mote: mote([0x6f8dff, 0x8fb4ff, 0x9f7dff], 0x2b3cff), aura_arcane_star: twinkle([0xb8ccff], 0x6f8dff), aura_arcane_trail: trail(0x8fb0ff, 0x2a3cff),
  aura_gold_mote: mote([0xffd98a, 0xffc04a], 0xff8a1a), aura_gold_star: twinkle([0xfff0c0, 0xffdd88], 0xffb040), aura_gold_trail: trail(0xffdf95, 0xff8a1a),
  aura_ember_flame: flame([0xff6a1a, 0xff8a2a, 0xff4a10], 0xb01800), aura_ember_mote: mote([0xffa040, 0xff7a20, 0xffd080], 0xff3000, { gravity: -1.1, size: [0.055, 0.015], intensity: 5, flicker: 0.5, life: [0.8, 1.7] }),
  aura_ember_smoke: veil([0x2a1c16], 0x100a08, { alpha: 0.2 }), aura_ember_trail: trail(0xff9a3a, 0xff2a00),
  aura_holy_flame: flame([0xffc860, 0xffe0a0], 0xff7a10, { alpha: 0.42, intensity: 1.2 }),
  aura_shadow_veil: veil([0x1a0c2a, 0x260f3c, 0x120a20], 0x05030a, { alpha: 0.52 }), aura_shadow_wisp: flame([0x8a2cff, 0x5a1ce0, 0xb04cff], 0x1c0660, { size: [0.17, 0.05], life: [0.4, 0.8], alpha: 0.55, intensity: 2 }),
  aura_shadow_mote: mote([0xb35cff, 0x8a3cff], 0x3a0aa0), aura_shadow_trail: trail(0xb060ff, 0x2a0890),
  aura_frost_mist: veil([0xbfe4f5, 0x9fd0ea], 0x7fb4d8, { gravity: 0.14, dir: 'flat', alpha: 0.2, size: [0.25, 0.7] }), aura_frost_star: twinkle([0xe8faff, 0xa8e4ff], 0x66c0ff),
  aura_frost_flake: splinter([0xd8f6ff, 0x9fdcff], 0x4fa8e8, { gravity: 0.22, size: [0.07, 0.03], floor: 'none' }), aura_frost_trail: trail(0xb8ecff, 0x2a80d0),
  aura_crystal_shard: splinter([0x7fffe0, 0x55eed0, 0xa0ffff], 0x1a9a88), aura_crystal_star: twinkle([0xd8fff4, 0x90ffe4], 0x33eebb), aura_crystal_trail: trail(0x80ffe0, 0x109880),
  aura_titan_dust: veil([0x8a6a3a, 0x6f5430], 0x3a2c18, { gravity: 0.05, dir: 'flat', alpha: 0.24 }), aura_titan_mote: mote([0xffd24a, 0xffb020], 0xc06000, { size: [0.085, 0.02], gravity: -0.5 }),
};

// zone: wo am Körper; rate: Partikel je Sekunde bei voller Stärke (dezent & edel, damit die Adern in der Haut klar sichtbar bleiben)
const STYLES = {
  arcane: { pattern: 'sheen', color: 0x56a8ff, color2: 0xd0e8ff, trail: 'aura_arcane_trail', emit: [['aura_arcane_mote', 'all', 10], ['aura_arcane_star', 'all', 6]] },
  gold: { pattern: 'sheen', color: 0xffb838, color2: 0xfff0b0, trail: 'aura_gold_trail', emit: [['aura_gold_mote', 'all', 10], ['aura_gold_star', 'all', 8]] },
  blaze: { pattern: 'ember', color: 0xff6a18, color2: 0xffd060, trail: 'aura_ember_trail', emit: [['aura_ember_mote', 'all', 14], ['aura_gold_star', 'all', 6]] },
  holy: { pattern: 'sheen', color: 0xffc448, color2: 0xfff6d2, trail: 'aura_gold_trail', emit: [['aura_gold_mote', 'all', 12], ['aura_gold_star', 'all', 10]] },
  shadow: { pattern: 'shadow', color: 0x9b3cff, color2: 0xe688ff, trail: 'aura_shadow_trail', dark: 0.25, emit: [['aura_shadow_mote', 'all', 12], ['aura_arcane_star', 'all', 6]] },
  ember: { pattern: 'ember', color: 0xff5a10, color2: 0xffc850, trail: 'aura_ember_trail', emit: [['aura_ember_mote', 'all', 16], ['aura_ember_flame', 'top', 14]] },
  frost: { pattern: 'frost', color: 0x4cc4ff, color2: 0xe0f8ff, trail: 'aura_frost_trail', emit: [['aura_frost_star', 'all', 10], ['aura_frost_flake', 'top', 8]] },
  crystal: { pattern: 'crystal', color: 0x26e8b8, color2: 0xc8fff2, trail: 'aura_crystal_trail', emit: [['aura_crystal_shard', 'all', 8], ['aura_crystal_star', 'all', 10]] },
  titan: { pattern: 'titan', color: 0xffb828, color2: 0xffe890, trail: 'aura_gold_trail', emit: [['aura_titan_mote', 'all', 14], ['aura_gold_star', 'all', 6]] },
};
const RARITY_STYLE = { magic: 'arcane', rare: 'gold', legendary: 'blaze', unique: 'holy' };

let presetsReady = false;
function ready() {
  if (!G.fx?.definePreset) return false;
  if (!presetsReady) { for (const k in PRESETS) G.fx.definePreset(k, PRESETS[k]); presetsReady = true; }
  return true;
}

// ------------------------------------------------------------------ Fell (Eingebettete Subsurface-Adern)
const FUR_PARS = /* glsl */`
  uniform float uTime; uniform float uAuI; uniform float uAuSeed; uniform int uAuKind; uniform vec3 uAuA; uniform vec3 uAuB;
  varying vec3 vAuP;
  float auH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float auN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(auH(i), auH(i + vec3(1,0,0)), f.x), mix(auH(i + vec3(0,1,0)), auH(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(auH(i + vec3(0,0,1)), auH(i + vec3(1,0,1)), f.x), mix(auH(i + vec3(0,1,1)), auH(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float auFbm(vec3 p) { return auN(p) * 0.58 + auN(p * 2.07 + 11.3) * 0.28 + auN(p * 4.19 + 23.7) * 0.14; }
`;
const FUR_MAIN = /* glsl */`
  #include <emissivemap_fragment>
  if (uAuI > 0.01) {
    float t = uTime + uAuSeed * 40.0;
    float fr = 1.0 - saturate(dot(normalize(vViewPosition), normal));

    // Anatomisch entlang des Körpers fließendes Domain-Warped Adern-Geflecht (Rücken, Flanken, Schultern, Läufe)
    vec3 pBody = vAuP * vec3(3.1, 2.1, 4.6) + vec3(uAuSeed * 7.0, 0.0, 0.0);
    vec3 warp = vec3(
      auN(pBody * 1.15 + vec3(0.0, -t * 0.08, 0.0)),
      auN(pBody * 1.15 + vec3(13.7, 5.2, t * 0.06)),
      auN(pBody * 1.15 + vec3(29.3, -4.1, 17.9))
    ) - 0.5;

    // Haupt-Adernkanäle + feine Seiten-Verzweigungen
    float fMain = auFbm(pBody * 1.45 + warp * 1.65);
    float fSub  = auFbm(pBody * 2.85 - warp * 1.25 + 19.4);
    float dMain = abs(fMain - 0.5);
    float dSub  = abs(fSub  - 0.5);

    // Skalierung der Adernbreite & Dichte anhand des Tier-Levels / der Stärke (uAuI: 0.25 .. 1.0)
    float wGroove = mix(0.055, 0.105, uAuI);
    float wCore   = mix(0.018, 0.040, uAuI);

    // Tiefer, dunkler Hautkanal (erzeugt den realistischen Kontrast der Einbettung in normalem Fell!)
    float grooveMain = smoothstep(wGroove, wGroove * 0.18, dMain);
    float grooveSub  = smoothstep(wGroove * 0.55, wGroove * 0.10, dSub) * smoothstep(0.32, 0.85, uAuI) * 0.72;
    float groove     = max(grooveMain, grooveSub);

    // Leuchtender Energiekern genau in der Mitte des dunklen Kanals
    float coreMain = smoothstep(wCore, wCore * 0.12, dMain);
    float coreSub  = smoothstep(wCore * 0.52, wCore * 0.08, dSub) * smoothstep(0.35, 0.85, uAuI) * 0.75;
    float core     = max(coreMain, coreSub);

    // Sanfter Unterhaut-Durchschein (Subsurface Halo) an den Rändern des Kanals
    float subHalo = smoothstep(wGroove * 1.55, wCore * 0.5, dMain) * 0.45;

    // Organischer Energie-Fluss & feine Sternen-Funken IM Adernkanal (wie Sternenstaub unter der Haut)
    float wave = 0.55 + 0.45 * sin(vAuP.z * 5.2 + vAuP.y * 2.6 - t * 2.1 + fMain * 6.0);
    float fine = auN(vAuP * 22.0 + warp * 3.0);
    vec3 starCell = floor(vAuP * 48.0);
    float starH = auH(starCell);
    float starTwinkle = step(0.935, starH) * pow(0.5 + 0.5 * sin(t * 3.2 + starH * 628.0), 4.0) * groove;

    // 1) Normale Haut/Fell bleibt außerhalb der Adern 100% unverändert!
    //    Nur IM Adernkanal selbst wird die Haut tief abgedunkelt, damit das Leuchten plastisch eingebettet wirkt.
    float darkDepth = groove * mix(0.62, 0.88, uAuI);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.14 + uAuA * 0.08, darkDepth);
    roughnessFactor = mix(roughnessFactor, 0.24, groove * 0.75);

    // 2) Farbiges Unterhaut-Leuchten entlang der Adern (je nach Element / Seltenheit / Mutation)
    vec3 colA = uAuA;
    vec3 colB = uAuB;
    vec3 glow = vec3(0.0);

    if (uAuKind == 4) { // Kristall: geometrische Facetten-Adern in normaler Haut
      vec3 q = vAuP * 6.8, ip = floor(q), fp = fract(q); float f1 = 9.0, f2 = 9.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(float(x), float(y), float(z)); float h = auH(ip + g);
        float d = length(g + vec3(h, fract(h * 17.3), fract(h * 71.7)) - fp);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      float fEdge = smoothstep(0.065, 0.008, f2 - f1);
      float fGroove = smoothstep(0.11, 0.02, f2 - f1);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.18 + colA * 0.08, fGroove * 0.85 * uAuI);
      glow = mix(colA, colB, wave) * (fEdge * (1.25 + 0.65 * wave) + fGroove * 0.24) + colB * starTwinkle * 1.4;
    } else if (uAuKind == 2) { // Glut: glühende Magma-Adern mit heißem Kern
      float heat = smoothstep(0.28, 0.86, auN(vAuP * 3.4 - vec3(0.0, t * 0.55, 0.0)));
      glow = mix(colA, colB, core * 0.8) * (core * (1.15 + 0.95 * heat) + subHalo * 0.35 * heat) + colB * starTwinkle * 1.2;
    } else if (uAuKind == 3) { // Frost: eisblaue Kristall-Adern + starkes Sternen-Glitzern in den Kanälen
      glow = mix(colA, colB, 0.3 + 0.7 * fine) * (core * (1.2 + 0.55 * wave) + subHalo * 0.32) + colB * starTwinkle * 2.1;
    } else if (uAuKind == 5) { // Titan: goldene, von den Läufen aufsteigende Energie-Adern
      float rise = pow(0.5 + 0.5 * sin(vAuP.y * 4.5 - t * 1.9 + fMain * 3.0), 2.5);
      glow = mix(colA, colB, rise) * (core * (1.15 + 0.85 * rise) + subHalo * 0.32 * rise) + colB * starTwinkle * 1.4;
    } else { // Arkan / Selten / Legendär / Einzigartig / Schatten: leuchtende Adernbahnen mit Sternen-Unterstruktur
      glow = mix(colA, colB, 0.25 + 0.75 * core) * (core * (1.15 + 0.75 * wave) + subHalo * 0.30 * wave) + colB * starTwinkle * 1.8;
    }

    // Subtiler Rand-Schimmer ausschließlich entlang der eingebetteten Adern
    glow += mix(colA, colB, 0.5) * pow(fr, 3.2) * groove * 0.45;

    // Leuchtende Augen (Markierung aus refine_animals.py: vColor.a < 0.5)
    #ifdef USE_COLOR_ALPHA
      if (vColor.a < 0.5) {
        diffuseColor.rgb = mix(colA, colB, 0.5);
        glow = mix(colA, colB, 0.65) * (1.75 + 0.35 * sin(t * 2.8));
      }
    #endif

    // Level-abhängige Helligkeit: schon ab Tier I Magisch / Tier II klar lesbar, auf Tier IV-V majestätisch
    float emitScale = mix(0.68, 1.45, uAuI);
    totalEmissiveRadiance += glow * emitScale;
  }
`;

function enchant(material, U) {
  const m = material.clone();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uAuS; varying vec3 vAuP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAuP = position * uAuS;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FUR_PARS).replace('#include <emissivemap_fragment>', FUR_MAIN);
  };
  m.customProgramCacheKey = () => 'animalAuraV2';
  return m;
}

// ------------------------------------------------------------------ Bodenschimmer (Konzentrische Äther-Ringe)
let discGeo = null;
function groundDisc(U, dark) {
  discGeo ??= new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const m = premultipliedBlend(new THREE.ShaderMaterial({
    uniforms: { ...U, uDark: { value: dark }, uFogColor: FX_UNIFORMS.uFogColor, uFogDensity: FX_UNIFORMS.uFogDensity },
    vertexShader: `varying vec2 vP; ${FOG_VERT} void main() { vP = position.xz; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vFog = fxFog(-mv.z); }`,
    fragmentShader: `uniform float uTime, uAuI, uAuSeed, uDark; uniform vec3 uAuA, uAuB; varying vec2 vP; ${FOG_FRAG} ${NOISE_GLSL}
      void main() {
        float d = length(vP); if (d > 1.0) discard;
        float t = uTime * 0.45 + uAuSeed * 20.0;
        // Feine konzentrische Wellen-Ringe unter dem Tier (wie leuchtende Wasser-/Ätherkreise)
        float ring1 = smoothstep(0.06, 0.0, abs(fract(d * 3.0 - t * 0.35) - 0.5)) * smoothstep(1.0, 0.15, d);
        float ringOuter = smoothstep(0.045, 0.0, abs(d - 0.82)) * 0.85;
        float n = fxFbm(vP * 3.6 + vec2(t * 0.18, -t * 0.12));
        float softPool = (1.0 - d) * (1.0 - d) * (0.22 + 0.18 * n);
        vec3 c = mix(uAuA, uAuB, ring1 * 0.7 + ringOuter * 0.5) * (softPool + ring1 * 0.52 + ringOuter * 0.45);
        float al = uDark * smoothstep(1.0, 0.25, d) * 0.25;
        float k = uAuI * (1.0 - vFog);
        gl_FragColor = vec4(c * k, al * k);
      }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }));
  const mesh = new THREE.Mesh(discGeo, m);
  mesh.name = 'animal_aura'; mesh.renderOrder = 4;      // Name beginnt mit „animal_": AnimalManager.clearAll räumt auch Verwaistes ab
  return mesh;
}

// ------------------------------------------------------------------ Startpunkte auf dem Körper
const zoneCache = new WeakMap();
function zones(geometry) {
  let z = zoneCache.get(geometry);
  if (z) return z;
  const P = geometry.attributes.position, N = geometry.attributes.normal;
  geometry.computeBoundingBox();
  const b = geometry.boundingBox, h = b.max.y - b.min.y;
  z = { all: [], top: [], legs: [], half: new THREE.Vector3().subVectors(b.max, b.min).multiplyScalar(0.5) };
  for (let i = 0; i < P.count; i++) {
    const y = (P.getY(i) - b.min.y) / h;
    if (y < 0.16) z.legs.push(i); else z.all.push(i);
    if (y > 0.4 && y < 0.86 && N && N.getY(i) > 0.5) z.top.push(i);      // Rücken, Kruppe, Hals
  }
  for (const k of ['top', 'legs', 'all']) if (!z[k].length) z[k] = [0];
  zoneCache.set(geometry, z);
  return z;
}

const _v = new THREE.Vector3(), _opts = { count: 1, vel: { x: 0, y: 0, z: 0 }, scale: 1, light: false };

/** Wie stark strahlen die magischen Adern dieses Tieres (nach Tier-Stufe/Level, Seltenheit & Mutation)? null = gewöhnliches Tier I. */
export function auraOf(animal) {
  const mut = (animal.genetics?.mutations || []).filter((m) => STYLES[m]);
  const tierVal = Math.max(1, animal.tier || 1);
  const tierPower = (tierVal - 1) * 0.20;               // Tier I: 0, Tier II: 0.20, Tier III: 0.40, Tier IV: 0.60, Tier V: 0.80
  const lvBonus = Math.min(0.25, (Math.max(1, animal.level || 1) - 1) * 0.025);
  const rar = RARITY_POWER[animal.rarity] || 0;
  if (!mut.length && !rar && tierVal <= 1 && (animal.level || 1) <= 1) return null;
  const power = Math.min(1, Math.max(0.32, (mut.length ? 0.38 : 0.0) + tierPower + lvBonus + rar * 0.55));
  return { styles: mut.length ? mut.slice(0, 2) : [RARITY_STYLE[animal.rarity] || 'arcane'], power };
}

export class CreatureAura {
  constructor(animal, { styles, power }) {
    this.animal = animal; this.power = power;
    this.styles = styles.map((s) => STYLES[s]);
    const a = this.styles[0], b = this.styles[1];
    const size = animal.root.scale.x;
    this.U = {
      uTime: FX_UNIFORMS.uTime, uAuI: { value: 0 }, uAuS: { value: size }, uAuSeed: { value: Math.random() }, uAuKind: { value: PATTERN[a.pattern] },
      uAuA: { value: new THREE.Color(a.color) }, uAuB: { value: new THREE.Color(b ? b.color : a.color2) },
    };
    this.materials = []; this.skins = [];
    const done = new Map();
    const swap = (m) => { if (!done.has(m)) { const c = enchant(m, this.U); done.set(m, c); this.materials.push(c); } return done.get(m); };
    animal.root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
      if (o.isSkinnedMesh) this.skins.push(o);
    });
    this.skins.sort((p, q) => q.geometry.attributes.position.count - p.geometry.attributes.position.count);   // Fell zuerst, Augen/Nase zuletzt
    this.skin = this.skins[0] || null;
    this.zones = this.skin ? zones(this.skin.geometry) : null;
    this.half = this.zones ? this.zones.half.clone().multiplyScalar(size) : new THREE.Vector3(0.4, 0.8, 1);
    this.bulk = THREE.MathUtils.clamp(this.half.z / 1.35, 0.55, 1.5);       // Pferd ≈ 1, Fuchs ≈ 0,7
    this.emit = [];
    for (const st of this.styles) for (const [preset, zone, rate] of st.emit) this.emit.push({ preset, zone, rate: rate * power * this.bulk / this.styles.length, acc: Math.random() });
    if (power >= 0.5) {
      this.disc = groundDisc(this.U, a.dark || 0);
      this.disc.scale.setScalar(this.half.z * 1.25 + 0.2);
      G.scene.add(this.disc);
    }
    const n = power >= 0.95 ? 3 : power >= 0.78 ? 2 : 0;
    this.comets = Array.from({ length: n }, (_, i) => ({ a: i / n * Math.PI * 2, tilt: (i - (n - 1) / 2) * 0.5, preset: this.styles[i % this.styles.length].trail }));
    this.level = 0; this.acc = 0;
    this.last = { x: animal.pos.x, z: animal.pos.z }; this.vx = 0; this.vz = 0;
  }

  update(dt) {
    const an = this.animal, pos = an.pos;
    this.level = THREE.MathUtils.clamp(this.level + (an.alive ? dt : -dt) / 1.2, 0, 1);      // blendet ein und beim Tod aus
    this.U.uAuI.value = this.level * this.power;
    if (this.disc) this.disc.position.set(pos.x, (pos.y || 0) + 0.04, pos.z);
    if (dt <= 0) return;
    const k = Math.min(1, dt * 16);
    let vx = (pos.x - this.last.x) / dt, vz = (pos.z - this.last.z) / dt;
    if (vx * vx + vz * vz > 900) vx = vz = 0;                                               // Teleport
    this.vx += (vx - this.vx) * k; this.vz += (vz - this.vz) * k;
    this.last.x = pos.x; this.last.z = pos.z;
    const hero = G.player?.pos;
    if (!an.alive || !this.skin || !hero || Math.hypot(hero.x - pos.x, hero.z - pos.z) > RANGE || !ready()) return;

    const speed = Math.hypot(this.vx, this.vz), q = fxBudget().emitRate * dt;
    _opts.scale = 0.75 + 0.3 * this.bulk;
    for (const e of this.emit) {
      const carry = e.zone === 'top' ? 0.82 : 0.35;                                         // Flammen bleiben am Körper, Funken fallen zurück
      _opts.vel.x = this.vx * carry; _opts.vel.z = this.vz * carry;
      e.acc = Math.min(6, e.acc + e.rate * q * (1 + Math.min(1, speed / 6) * (e.zone === 'legs' ? 1.2 : 0.5)));
      for (; e.acc >= 1; e.acc--) { this._surface(this.zones[e.zone]); G.fx.burst(e.preset, _v.x, _v.y, _v.z, _opts); }
    }
    if (!this.comets.length) return;
    // umkreisende Lichter: nach Strecke statt nach Zeit gesetzt, damit die Spur geschlossen bleibt
    const w = 1.9, steps = Math.min(10, Math.ceil(dt * (70 + speed * 14) * fxBudget().emitRate));
    _opts.vel.x = this.vx * 0.85; _opts.vel.z = this.vz * 0.85;
    const rx = this.half.x + 0.42 * this.bulk, rz = this.half.z * 0.82, c = Math.cos(an.rot), s = Math.sin(an.rot);
    for (const o of this.comets) {
      for (let i = 1; i <= steps; i++) {
        const a = o.a + w * dt * i / steps, lx = Math.cos(a) * rx, lz = Math.sin(a) * rz, f = (i / steps - 1) * dt;
        const y = (pos.y || 0) + this.half.y * (0.95 + Math.sin(a + o.tilt * 3) * (0.3 + Math.abs(o.tilt) * 0.5)) + Math.sin(a * 2.3 + o.tilt * 9) * 0.06;
        G.fx.burst(o.preset, pos.x + lx * c + lz * s + this.vx * f, y, pos.z - lx * s + lz * c + this.vz * f, _opts);
      }
      o.a += w * dt;
    }
  }

  /** Zufälliger Punkt der bewegten Körperoberfläche → _v (Welt). */
  _surface(list) {
    this.skin.getVertexPosition(list[(Math.random() * list.length) | 0], _v);
    _v.applyMatrix4(this.skin.matrixWorld);
    if (list === this.zones.top) _v.y -= 0.03;      // Flammen wurzeln im Fell
  }

  dispose() {
    if (this.disc) { this.disc.parent?.remove(this.disc); this.disc.material.dispose(); this.disc = null; }
    for (const m of this.materials) m.dispose();
    this.materials.length = 0; this.skin = null;
  }
}
