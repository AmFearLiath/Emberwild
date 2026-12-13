// PostFX: ScenePass (Szene mit Kantenglättung + NaN/Inf guard) → (Bokeh, photo mode) → UnrealBloom → Grading → OutputPass.
// Nur das Szenenbild hat MSAA, Tiefe und Schablone; die Puffer der Nachbearbeitung sind einfach. Vorher schrieb jeder Schritt
// in einen 4-fach-Puffer, der danach wieder aufgelöst wurde (auf eingebauter Grafik mehr als die halbe Bildzeit).
// Low skips bloom but keeps grading and correct colour space (ARCHITECTURE §13).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { G } from '../core/G.js';
import { updateWind } from './foliage.js';

const GradingShader = {
  name: 'EmberwildGrading',
  uniforms: {
    tDiffuse: { value: null },
    exposure: { value: 1.0 },
    contrast: { value: 1.0 },
    saturation: { value: 1.0 },
    lift: { value: new THREE.Vector3(0, 0, 0) },
    gamma: { value: new THREE.Vector3(1, 1, 1) },
    gain: { value: new THREE.Vector3(1, 1, 1) },
    tint: { value: new THREE.Color(1, 1, 1) },
    vignette: { value: 0.35 },
    grain: { value: 0.0 },
    time: { value: 0 },
    aspect: { value: 1.7 },
    userBright: { value: 1.0 },   // player brightness (Settings → Graphics), 1 = neutral
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float exposure, contrast, saturation, vignette, grain, time, aspect, userBright;
    uniform vec3 lift, gamma, gain, tint;
    varying vec2 vUv;
    float hash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main() {
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 c = max(src.rgb * exposure, 0.0);
      // lift / gamma / gain (operates on the [0,1] part, HDR highlights pass through gain)
      c *= gain;
      c += lift * (1.0 - clamp(c, 0.0, 1.0));
      c = pow(max(c, 0.0), 1.0 / max(gamma, vec3(0.01)));
      // contrast around mid-grey in log space (HDR-safe)
      vec3 lc = log2(c + 1e-4) - log2(0.18);
      c = max(exp2(lc * contrast + log2(0.18)) - 1e-4, 0.0);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation) * tint;
      // vignette
      vec2 d = vUv - 0.5; d.x *= aspect * 0.75;
      float v = smoothstep(0.95, 0.25, length(d));
      c *= mix(1.0 - vignette, 1.0, v);
      // player brightness: gamma on the [0,1] part (lifts dark scenes, keeps highlights) + a mild exposure step
      if (userBright != 1.0) { vec3 cl = min(c, 1.0); c = (c - cl + pow(cl, vec3(1.0 / userBright))) * mix(1.0, userBright, 0.35); }
      // film grain (luma-weighted, very subtle)
      if (grain > 0.0) {
        float n = hash(vUv * 1024.0 + fract(time * 7.13) * 91.7) - 0.5;
        c *= 1.0 + n * grain;
      }
      gl_FragColor = vec4(c, src.a);
    }`,
};

// Replaces NaN/Inf (one bad FX shader pixel would otherwise be smeared over the whole frame by bloom)
// and clamps extreme HDR values (fireflies).
const SanitizeShader = {
  name: 'EmberwildSanitize',
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(min(c.rgb, vec3(48.0)), c.a);
    }`,
};

/** Zeichnet die Szene in einen eigenen (geglätteten) Puffer und kopiert sie bereinigt in den Lesepuffer der Nachbearbeitung. */
class ScenePass extends Pass {
  constructor(width, height, samples) {
    super();
    this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType, samples,
      stencilBuffer: true,   // hero x-ray silhouette (render/heroXray.js) masks the hero's own visible pixels
      resolveDepthBuffer: false, resolveStencilBuffer: false,
    });
    this.material = new THREE.ShaderMaterial({ ...SanitizeShader, uniforms: { tDiffuse: { value: this.target.texture } }, depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.material);
  }

  setSize(w, h) { this.target.setSize(Math.max(1, w), Math.max(1, h)); }

  render(renderer, writeBuffer, readBuffer) {
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(G.scene, G.camera);
    renderer.setRenderTarget(readBuffer);
    this.quad.render(renderer);
  }

  dispose() { this.target.dispose(); this.material.dispose(); this.quad.dispose(); }
}

export class PostFX {
  constructor() {
    this.grading = {};
    this.bloomParams = { strength: 0.7, radius: 0.55, threshold: 0.85 };
    this.dofEnabled = false;
    this.dofParams = { focus: 22, aperture: 0.0006, maxblur: 0.012 };
    this.userBrightness = 1;
  }

  init(engine) {
    this.engine = engine;
    this.userBrightness = +G.settings?.get?.('brightness') || 1;
    this._build(G.quality.preset);
    engine.onResize((w, h, pr) => this.setSize(w, h, pr));
    G.events.on('quality:changed', ({ preset }) => {
      this._build(preset);
      this.setSize(engine.width, engine.height, G.renderer.getPixelRatio());
    });
  }

  _build(preset) {
    const r = G.renderer;
    if (this.composer) { this.composer.dispose(); this.scenePass?.dispose(); this.bloom?.dispose(); this.bokeh?.dispose?.(); }
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, depthBuffer: false });
    const composer = new EffectComposer(r, rt);
    this.scenePass = new ScenePass(Math.max(1, size.x), Math.max(1, size.y), preset.msaa || 0);
    composer.addPass(this.scenePass);

    this.bokeh = new BokehPass(G.scene, G.camera, { focus: this.dofParams.focus, aperture: this.dofParams.aperture, maxblur: this.dofParams.maxblur });
    this.bokeh.enabled = this.dofEnabled && preset.dof !== false;
    composer.addPass(this.bokeh);

    const bp = this.bloomParams;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(2, size.x * preset.bloomScale), Math.max(2, size.y * preset.bloomScale)), bp.strength, bp.radius, bp.threshold);
    this.bloom.enabled = !!preset.bloom;
    composer.addPass(this.bloom);

    this.gradePass = new ShaderPass(GradingShader);
    composer.addPass(this.gradePass);
    this.outputPass = new OutputPass();
    composer.addPass(this.outputPass);
    this.composer = composer;
    this.preset = preset;
    this.setGrading(this.grading);
    this.gradePass.uniforms.userBright.value = this.userBrightness;
    this.gradePass.uniforms.grain.value = preset.grain ? (this.grading.grain ?? 0.05) : 0;
  }

  setSize(w, h, pr) {
    if (!this.composer) return;
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    const p = this.preset;
    this.bloom.setSize(Math.max(2, w * pr * p.bloomScale), Math.max(2, h * pr * p.bloomScale));
    this.gradePass.uniforms.aspect.value = w / h;
  }

  /** Partial update: {exposure, contrast, saturation, tint, lift:[r,g,b], gamma:[..], gain:[..], vignette, grain}. */
  setGrading(g = {}) {
    Object.assign(this.grading, g);
    const u = this.gradePass.uniforms;
    const g2 = this.grading;
    if (g2.exposure !== undefined) u.exposure.value = g2.exposure;
    if (g2.contrast !== undefined) u.contrast.value = g2.contrast;
    if (g2.saturation !== undefined) u.saturation.value = g2.saturation;
    if (g2.vignette !== undefined) u.vignette.value = g2.vignette;
    if (g2.tint !== undefined) u.tint.value.set(g2.tint);
    const v3 = (dst, src, def) => { if (src === undefined) return; if (typeof src === 'number') dst.set(src, src, src); else dst.set(src[0] ?? def, src[1] ?? def, src[2] ?? def); };
    v3(u.lift.value, g2.lift, 0); v3(u.gamma.value, g2.gamma, 1); v3(u.gain.value, g2.gain, 1);
    if (g2.grain !== undefined) u.grain.value = this.preset?.grain ? g2.grain : 0;
  }

  /** Player brightness 0.6..1.6 (1 = neutral), on top of each area's grading. */
  setBrightness(v) {
    this.userBrightness = Math.min(1.6, Math.max(0.6, +v || 1));
    if (this.gradePass) this.gradePass.uniforms.userBright.value = this.userBrightness;
  }

  /** {strength, radius, threshold} */
  setBloom(b = {}) {
    Object.assign(this.bloomParams, b);
    if (!this.bloom) return;
    if (b.strength !== undefined) this.bloom.strength = b.strength;
    if (b.radius !== undefined) this.bloom.radius = b.radius;
    if (b.threshold !== undefined) this.bloom.threshold = b.threshold;
  }

  /** Depth of field for photo mode. */
  setDOF(enabled, opts = {}) {
    this.dofEnabled = !!enabled;
    Object.assign(this.dofParams, opts);
    if (!this.bokeh) return;
    this.bokeh.enabled = this.dofEnabled;
    const u = this.bokeh.uniforms;
    if (opts.focus !== undefined) u.focus.value = opts.focus;
    if (opts.aperture !== undefined) u.aperture.value = opts.aperture;
    if (opts.maxblur !== undefined) u.maxblur.value = opts.maxblur;
  }

  render(realDt) {
    this.gradePass.uniforms.time.value += realDt;
    updateWind(realDt || 0);
    G.world?.splat?.grass?.userData.meadow?.prepare(G.renderer, G.camera, realDt || 0);   // sichtbares Gras und seine Karten (world/meadow.js)
    this.composer.render(realDt);
  }
}
