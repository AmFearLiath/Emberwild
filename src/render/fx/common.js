// Shared uniforms / GLSL snippets / budgets for FX materials (fog that matches scene.fog, time, noise).
import * as THREE from 'three';
import { G } from '../../core/G.js';

/** Uniform objects shared by reference across every FX material; refreshed once per frame. */
export const FX_UNIFORMS = {
  uTime: { value: 0 },
  uFogColor: { value: new THREE.Color(0x1a1e26) },
  uFogDensity: { value: 0.02 },
};

export function syncFxUniforms(realDt) {
  FX_UNIFORMS.uTime.value += realDt;
  const f = G.scene && G.scene.fog;
  if (f) {
    FX_UNIFORMS.uFogColor.value.copy(f.color);
    FX_UNIFORMS.uFogDensity.value = f.density ?? 0.02;
  }
}

export const FOG_VERT = /* glsl */`
  uniform float uFogDensity;
  varying float vFog;
  float fxFog(float depth) { float d = uFogDensity * depth; return 1.0 - exp(-d * d); }
`;

export const FOG_FRAG = /* glsl */`
  uniform vec3 uFogColor;
  varying float vFog;
`;

/** Cheap value noise + fbm + hash (fragment helpers shared by ground patches, shockwaves, telegraphs). */
export const NOISE_GLSL = /* glsl */`
  float fxHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float fxNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fxHash(i), fxHash(i + vec2(1.0, 0.0)), f.x), mix(fxHash(i + vec2(0.0, 1.0)), fxHash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fxFbm(vec2 p) { return fxNoise(p) * 0.55 + fxNoise(p * 2.07 + 1.7) * 0.3 + fxNoise(p * 4.13 + 3.1) * 0.15; }
  // distance to the nearest cell edge of a jittered grid (voronoi-ish), x = F1, y = F2 - F1
  vec2 fxVoronoi(vec2 p, float t) {
    vec2 ip = floor(p), fp = fract(p);
    float f1 = 8.0, f2 = 8.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = vec2(fxHash(ip + g), fxHash(ip + g + 17.17));
      o = 0.5 + 0.42 * sin(t + 6.2831 * o);
      float d = length(g + o - fp);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return vec2(f1, f2 - f1);
  }
`;

/** sRGB hex → linear THREE.Color (respects ColorManagement). */
export const col = (hex) => new THREE.Color(hex);

/**
 * Per-preset FX budgets (soft caps; GPU buffers are allocated once at the High size so a preset switch never
 * reallocates or recompiles anything). `countScale` scales burst particle counts.
 */
export const FX_BUDGETS = {
  low: { countScale: 0.6, debris: 160, decals: 48, numbers: 40, status: 24, flashes: 8, bolts: 12, slashes: 16, emitRate: 0.5, patchFlames: 8, sprites: 160, patches: 16 },
  medium: { countScale: 1.0, debris: 320, decals: 128, numbers: 80, status: 48, flashes: 14, bolts: 24, slashes: 32, emitRate: 0.8, patchFlames: 16, sprites: 320, patches: 32 },
  high: { countScale: 1.25, debris: 520, decals: 224, numbers: 140, status: 96, flashes: 20, bolts: 32, slashes: 48, emitRate: 1.0, patchFlames: 24, sprites: 480, patches: 48 },
};

/** Budget table of the active quality preset. */
export function fxBudget() { return FX_BUDGETS[G.quality && G.quality.name] || FX_BUDGETS.medium; }

const _colorCache = new Map();
/** Cached linear THREE.Color for a hex (never mutate the result). */
export function linColor(hex) {
  let c = _colorCache.get(hex);
  if (!c) { c = new THREE.Color(hex); _colorCache.set(hex, c); }
  return c;
}

/** Shared unit quad (instanced billboards). */
export function quadGeometry() {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  return geo;
}

/** Dynamic instanced attribute helper. */
export function dynAttr(n, size) {
  return new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
}

/**
 * Mark the first `n` instances of the attributes for upload.
 */
export function uploadRange(attrs, n) {
  for (let i = 0; i < attrs.length; i++) uploadAttr(attrs[i], n * attrs[i].itemSize);
}

const NOOP = () => {};
/**
 * Upload the first `count` array elements of one attribute, allocation-free: the attribute keeps ONE permanent
 * {start, count} range (BufferAttribute.addUpdateRange allocates a range object per call, and three's
 * clearUpdateRanges() empties the array after every upload, so the next push reallocates its backing store).
 * FX-owned attributes only.
 */
export function uploadAttr(a, count) {
  let r = a._fxRange;
  if (!r) {
    r = a._fxRange = { start: 0, count: 0 };
    a.updateRanges.length = 0;
    a.updateRanges.push(r);
    a.clearUpdateRanges = NOOP;
  }
  if (count <= 0) return;
  r.count = count;
  a.needsUpdate = true;
}

/** Premultiplied-alpha blending: output rgb is added, alpha darkens what is behind (one material can glow and darken). */
export function premultipliedBlend(mat) {
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.blendSrcAlpha = THREE.OneFactor;
  mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return mat;
}

/** Element → colour table used by statuses, numbers and impact effects. */
export const ELEMENT_HEX = {
  physical: 0xf2ead8, fire: 0xff8a2a, frost: 0x8fd8ff, lightning: 0xfff2a0, shadow: 0xb070ff, poison: 0x9adf50, holy: 0xffe08a,
};

/** Status → tint (renderers may use these for instanceColor tints of frozen / burning / ... actors). */
export const STATUS_TINTS = {
  burn: 0xff6a2a, freeze: 0x9fdcff, chill: 0x7fb8ff, shock: 0xfff0a0, weaken: 0x9a50d0, poison: 0x8ad040, fear: 0x6a2a9a,
  stun: 0xffe08a, slow: 0x8a9ab0,
};
