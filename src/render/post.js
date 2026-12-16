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
      // Preserve black and HDR peaks while separating cool recesses from warm midtones.
      float shadow = 1.0 - smoothstep(0.0, 0.19, l);
      c *= 1.0 + shadow * vec3(0.12, 0.22, 0.37);
      c += min(l, 0.04) * shadow * vec3(0.03, 0.06, 0.11);
      // vignette
      vec2 d = vUv - 0.5; d.x *= aspect * 0.75;
      float v = 1.0 - smoothstep(0.25, 0.95, length(d));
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
    #ifdef CONTACTS
    uniform highp sampler2D sceneDepth;
    uniform vec2 clipRange;
    float eyeDepth(vec2 uv) {
      float d = texture2D(sceneDepth, uv).x;
      return clipRange.x * clipRange.y / mix(clipRange.y, clipRange.x, d);
    }
    // Opposed samples cancel the slope of a flat floor. Reject distant silhouettes.
    float contactShade() {
      float z = eyeDepth(vUv);
      vec2 texel = 1.0 / vec2(textureSize(sceneDepth, 0));
      float shade = 0.0;
      for (int i=0; i<4; i++) {
        float a = float(i) * 0.785398;
        vec2 stepUV = vec2(cos(a), sin(a)) * texel * clamp(120.0 / z, 2.0, 10.0);
        vec2 dz = z - vec2(eyeDepth(vUv+stepUV), eyeDepth(vUv-stepUV));
        vec2 w = 1.0 - smoothstep(vec2(0.35), vec2(1.2), abs(dz));
        shade += smoothstep(0.025, 0.2, dot(dz,w));
      }
      return 1.0 - 0.085 * shade;
    }
    #endif
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      #ifdef CONTACTS
        c.rgb *= contactShade();
      #endif
      if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(min(c.rgb, vec3(48.0)), c.a);
    }`,
};

/** Zeichnet die Szene in einen eigenen (geglätteten) Puffer und kopiert sie bereinigt in den Lesepuffer der Nachbearbeitung. */
class ScenePass extends Pass {
  constructor(width, height, samples, contacts) {
    super();
    this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType, samples,
      stencilBuffer: true,   // hero x-ray silhouette (render/heroXray.js) masks the hero's own visible pixels
      resolveDepthBuffer: contacts, resolveStencilBuffer: contacts,
    });
    this.material = new THREE.ShaderMaterial({ ...SanitizeShader, uniforms: { tDiffuse: { value: this.target.texture } }, depthTest: false, depthWrite: false });
    if (contacts) {
      const depth = new THREE.DepthTexture(width, height, THREE.UnsignedInt248Type);
      depth.format = THREE.DepthStencilFormat;
      this.target.depthTexture = depth;
      this.material.defines.CONTACTS = 1;
      this.material.uniforms.sceneDepth = { value: depth };
      this.material.uniforms.clipRange = { value: new THREE.Vector2() };
    }
    this.quad = new FullScreenQuad(this.material);
  }

  setSize(w, h) { this.target.setSize(Math.max(1, w), Math.max(1, h)); }

  render(renderer, writeBuffer, readBuffer) {
    const { scene, camera } = G.view || G;   // G.view: Bühne eines bildschirmfüllenden Fensters statt der Welt (ui/inventory/heroStage.js)
    this.material.uniforms.clipRange?.value.set(camera.near, camera.far);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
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
    this.scenePass = new ScenePass(Math.max(1, size.x), Math.max(1, size.y), preset.msaa || 0, preset.name === 'high');
    composer.addPass(this.scenePass);

    this.bokeh = new BokehPass(G.scene, G.camera, { focus: this.dofParams.focus, aperture: this.dofParams.aperture, maxblur: this.dofParams.maxblur });
    this.bokeh.enabled = this.dofEnabled && preset.dof !== false;
    composer.addPass(this.bokeh);

    const bp = this.bloomParams;
    const bloomMul = this._bloomUserMul ?? (G.settings?.get?.('bloomIntensity') ?? 1);
    this._bloomUserMul = bloomMul;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(Math.max(2, size.x * preset.bloomScale), Math.max(2, size.y * preset.bloomScale)), bp.strength * bloomMul, bp.radius, bp.threshold);
    this.bloom.enabled = !!preset.bloom && bloomMul > 0.01;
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
    const mul = this._bloomUserMul ?? 1;
    if (b.strength !== undefined) this.bloom.strength = b.strength * mul;
    if (b.radius !== undefined) this.bloom.radius = b.radius;
    if (b.threshold !== undefined) this.bloom.threshold = b.threshold;
    this.bloom.enabled = !!this.preset?.bloom && mul > 0.01;
  }

  /** Benutzermultiplikator 0..1.5 für Bloom-/Magie-Glanz aus den Einstellungen. */
  setBloomMultiplier(mul) {
    this._bloomUserMul = Math.min(1.5, Math.max(0, Number(mul) || 0));
    if (!this.bloom) return;
    this.bloom.strength = (this.bloomParams.strength ?? 0.35) * this._bloomUserMul;
    this.bloom.enabled = !!this.preset?.bloom && this._bloomUserMul > 0.01;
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
    if (G.view) return this._renderView(realDt);
    updateWind(realDt || 0);
    G.world?.splat?.grass?.userData.meadow?.prepare(G.renderer, G.camera, realDt || 0);   // sichtbares Gras und seine Karten (world/meadow.js)
    this.composer.render(realDt);
  }

  /** Eine fremde Bühne zeichnen: gleiche Durchgänge, aber neutrale Farbstimmung und eigener Lichtschein. */
  _renderView(realDt) {
    const u = this.gradePass.uniforms, b = this.bloom, v = G.view, keep = {}, bloom = [b.strength, b.radius, b.threshold], dof = this.bokeh.enabled;
    for (const k of ['exposure', 'contrast', 'saturation', 'vignette']) { keep[k] = u[k].value; u[k].value = v.grading?.[k] ?? (k === 'vignette' ? 0 : 1); }
    const vec = ['lift', 'gamma', 'gain'].map((k) => [u[k].value, u[k].value.clone()]), tint = u.tint.value.clone();
    vec[0][0].set(0, 0, 0); vec[1][0].set(1, 1, 1); vec[2][0].set(1, 1, 1); u.tint.value.set(0xffffff);
    [b.strength, b.radius, b.threshold] = v.bloom || bloom;
    this.bokeh.enabled = false;
    try { this.composer.render(realDt); } finally {
      for (const k in keep) u[k].value = keep[k];
      for (const [a, o] of vec) a.copy(o);
      u.tint.value.copy(tint);
      [b.strength, b.radius, b.threshold] = bloom;
      this.bokeh.enabled = dof;
    }
  }
}
