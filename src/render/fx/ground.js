// Ground-plane FX: telegraphs (attack markers that fill up) and expanding rings. Decals live in decals.js.
// Telegraph look: translucent dark-red fill that darkens the ground + bright pulsing edge (constant width in metres)
// + inner fill growing with progress, a bright progress front, faint moving hazard ripples, a faster/brighter pulse
// near resolution and a flash when it resolves. Gold variant for player skills. Premultiplied blending.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { FX_UNIFORMS } from './common.js';
import { groundY } from '../../world/ground.js';

// plane in XZ, local +Y(uv up) → world +Z, double-sided
const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2);

const TELE_FRAG = /* glsl */`
  uniform vec3 uEdgeCol, uFillCol;
  uniform float uProgress, uShape, uAngle, uInner, uAlpha, uTime, uFlash, uHatch, uFaint;
  uniform float uHot, uDense;  // fire areas: white-hot rim + darkened ground; many live markers: fills / stripes thin out
  uniform vec2 uSize;          // metres: (width, length) for line/rect, (2r, 2r) otherwise
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;   // +p.y = forward
    float mask = 0.0, edge = 0.0, fc = 0.0, inside = 0.0;
    float ew = 0.16;              // edge width (m)
    float aa = 1.5 * fwidth(p.x + p.y);
    if (uShape < 0.5) {                                        // circle
      float d = length(p); float r = uSize.x * 0.5;
      mask = 1.0 - smoothstep(1.0 - aa, 1.0, d);
      edge = smoothstep(1.0 - ew / r - aa, 1.0 - ew / r, d) * mask;
      fc = d;
    } else if (uShape < 1.5) {                                 // cone
      float d = length(p); float r = uSize.x * 0.5;
      float ang = abs(atan(p.x, p.y));
      float side = d * sin(max(0.0, uAngle - ang)) * r;        // metres to the side rays
      mask = (1.0 - smoothstep(1.0 - aa, 1.0, d)) * step(ang, uAngle);
      edge = max(smoothstep(1.0 - ew / r - aa, 1.0 - ew / r, d), 1.0 - smoothstep(ew * 0.75, ew, side)) * mask;
      fc = d;
    } else if (uShape < 2.5) {                                 // line (origin → length)
      float hx = abs(p.x) * uSize.x * 0.5, fy = (p.y + 1.0) * 0.5, ly = fy * uSize.y;
      mask = 1.0;
      edge = max(smoothstep(uSize.x * 0.5 - ew, uSize.x * 0.5 - ew * 0.6, hx), max(smoothstep(uSize.y - ew, uSize.y - ew * 0.6, ly), 1.0 - smoothstep(ew * 0.6, ew, ly)));
      fc = fy;
      // forward chevrons sliding along the line
      float ch = fract((ly - abs(p.x) * uSize.x * 0.35) * 0.9 - uTime * 1.6);
      inside = smoothstep(0.0, 0.12, ch) * smoothstep(0.32, 0.18, ch) * 0.35;
    } else if (uShape < 3.5) {                                 // ring (inner..1)
      float d = length(p); float r = uSize.x * 0.5;
      mask = (1.0 - smoothstep(1.0 - aa, 1.0, d)) * smoothstep(uInner - aa, uInner, d);
      edge = max(smoothstep(1.0 - ew / r - aa, 1.0 - ew / r, d), 1.0 - smoothstep(uInner + ew / r - aa, uInner + ew / r, d)) * mask;
      fc = (d - uInner) / max(0.001, 1.0 - uInner);
    } else {                                                   // rect (centred), fills from the centre out
      vec2 q = abs(p) * uSize * 0.5;
      mask = 1.0;
      edge = max(smoothstep(uSize.x * 0.5 - ew, uSize.x * 0.5 - ew * 0.6, q.x), smoothstep(uSize.y * 0.5 - ew, uSize.y * 0.5 - ew * 0.6, q.y));
      fc = max(abs(p.x), abs(p.y));
    }
    if (mask <= 0.0) discard;
    float k = uProgress;
    float fill = (1.0 - smoothstep(k - 0.01, k + 0.01, fc)) * mask;
    float front = exp(-pow((fc - k) * 28.0, 2.0)) * mask * step(0.01, k) * step(k, 0.995);
    float ripple = (uShape > 1.5 && uShape < 2.5) ? inside : 0.5 + 0.5 * sin(fc * 22.0 + uTime * 6.0);
    float late = smoothstep(0.7, 1.0, k);
    float pulse = 1.0 + late * 0.55 * sin(uTime * (14.0 + 16.0 * late));
    vec3 c; float a;
    if (uHatch > 0.5) {
      // ENEMY danger zone: a hot orange-red edge + sliding diagonal hazard stripes over a light darkening. Blood pools,
      // red orbs and rock spikes are solid shapes; stripes are not — and overlapping markers cross-hatch instead of adding
      // up to one solid red slab over the hero
      vec2 wm = vec2(p.x * uSize.x, p.y * uSize.y) * 0.5;      // metres in the marker plane
      float hv = fract((wm.x + wm.y) * 1.25 - uTime * 0.9);
      float stripe = smoothstep(0.0, 0.07, hv) * (1.0 - smoothstep(0.36, 0.43, hv)) * mask;
      // faint (swarm chip attacks): no stripes, a thin dim edge and a light fill — loud stripes stay for heavy hits
      float sk = (1.0 - uFaint) * uDense;
      float fe = uFaint > 0.5 ? edge * smoothstep(0.35, 0.9, edge) : edge;
      float baseA = (0.13 * mask + fill * 0.08) * (1.0 - uFaint * 0.55) + stripe * (0.26 + fill * 0.16) * sk;
      c = uFillCol * ((0.25 * mask + fill * 0.45) * (1.0 - uFaint * 0.4) + stripe * (0.9 + fill * 1.2) * sk)
        + uEdgeCol * (fe * (1.1 - uFaint * 0.55) * pulse + front * 0.75 * sk + inside * 0.8 * sk)
        + uEdgeCol * uFlash * (edge * 0.7 + mask * 0.12) * sk;
      a = clamp(baseA + fe * (0.6 - uFaint * 0.3), 0.0, 1.0);   // an opaque-ish edge keeps its hue (thin alpha let the blue ground turn it pink)
      // fire areas (Hollow, Silent Station): lava, burning monsters and fire skills share the orange — the danger zone reads
      // as a DARK patch (ground dimmed, stripes darker) inside a white-hot rim instead of more orange on orange
      if (uHot > 0.5) {
        float rim = clamp(fe * (1.0 - uFaint * 0.5) * 0.85, 0.0, 1.0);
        c = mix(c * vec3(0.4, 0.36, 0.36), vec3(0.9, 0.8, 0.72), rim);   // LDR rim: reads white, never a bloomed halo
        a = clamp(a + 0.34 * mask * (1.0 - uFaint * 0.6) * mix(1.0, uDense, 0.5), 0.0, 1.0);
      }
    } else {
      float baseA = 0.36 * mask + fill * 0.26;
      c = uFillCol * (0.4 * mask + fill * 0.85) * (0.85 + 0.15 * ripple)
        + uEdgeCol * (edge * 1.15 * pulse + front * 0.9 + fill * 0.08 + inside)
        + uEdgeCol * uFlash * (edge * 0.8 + mask * 0.2);
      a = clamp(baseA + edge * 0.25, 0.0, 1.0);
      // player markers announce, the impact is the payoff: the fill gives way in the last moments (the gold disc read
      // strong on top of the Anvil Drop impact)
      float giveWay = 1.0 - 0.6 * smoothstep(0.8, 0.99, k);
      c *= giveWay; a *= giveWay;
    }
    gl_FragColor = vec4(c * uAlpha, a * uAlpha * (1.0 - uFlash * 0.5));
  }`;

const RING_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uAlpha, uThick;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = smoothstep(1.0 - uThick, 1.0 - uThick * 0.4, d) * (1.0 - smoothstep(0.97, 1.0, d));
    a += smoothstep(1.0, 0.0, d) * 0.08;
    a *= uAlpha;
    gl_FragColor = vec4(uColor * a, a);
  }`;

const UV_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const SHAPES = { circle: 0, cone: 1, line: 2, ring: 3, rect: 4 };
// enemy markers: hot orange-red edge (blood decals are dark maroon, health orbs crimson), darker brown-red stripes
const RED = { edge: [0.95, 0.22, 0.01], fill: [0.34, 0.05, 0.003] };
// player-skill markers stay quieter than the payoff they announce (the impact is the bright moment, not the marker)
const GOLD = { edge: [0.78, 0.45, 0.09], fill: [0.085, 0.045, 0.008] };

function yawOf(dir) {
  if (dir === undefined || dir === null) return 0;
  if (typeof dir === 'number') return dir;
  return Math.atan2(dir.x, dir.z);
}

class TelegraphHandle {
  constructor(sys, entry) { this.sys = sys; this.e = entry; this.mesh = entry.m; this.alive = true; }
  get progress() { return this.mesh.material.uniforms.uProgress.value; }
  setProgress(p) { if (this.alive) this.mesh.material.uniforms.uProgress.value = Math.max(0, Math.min(1, p)); return this; }
  /** Move/reshape: same opts as G.fx.telegraph. */
  update(opts) { if (this.alive) this.sys._layout(this.mesh, this.mesh.userData.shape, opts); return this; }
  /** Remove: at full progress it resolves (flash + quick fade), otherwise it is cancelled (quick fade). */
  remove() {
    if (!this.alive) return;
    this.alive = false;
    const resolved = this.progress >= 0.999;
    this.e.fadeOut = resolved ? 0.2 : 0.12;
    this.e.fadeDur = this.e.fadeOut;
    this.e.flash = resolved;
  }
  /** Resolve now: flash + fade regardless of progress. */
  resolve() { if (this.alive) { this.setProgress(1); this.remove(); } }
}

export class GroundFX {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'groundFx';
    this.telePool = []; this.teleLive = [];
    this.ringPool = []; this.ringLive = [];
  }

  init() { G.scene.add(this.group); }

  // ------------------------------------------------------------------ telegraphs
  _teleMesh() {
    let m = this.telePool.pop();
    if (!m) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uEdgeCol: { value: new THREE.Vector3(...RED.edge) }, uFillCol: { value: new THREE.Vector3(...RED.fill) },
          uProgress: { value: 0 }, uShape: { value: 0 }, uAngle: { value: 0.6 }, uInner: { value: 0.6 },
          uAlpha: { value: 1 }, uTime: FX_UNIFORMS.uTime, uFlash: { value: 0 }, uSize: { value: new THREE.Vector2(4, 4) }, uHatch: { value: 1 }, uFaint: { value: 0 },
          uHot: { value: 0 }, uDense: { value: 1 },
        },
        vertexShader: UV_VERT, fragmentShader: TELE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.OneFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
      mat.blendSrcAlpha = THREE.OneFactor; mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
      m = new THREE.Mesh(PLANE, mat);
      m.renderOrder = 5;
      m.frustumCulled = false;
    }
    this.group.add(m);
    return m;
  }

  _layout(m, shape, o) {
    const u = m.material.uniforms;
    const yaw = yawOf(o.dir ?? m.userData.dir);
    m.userData.dir = yaw;
    const x = o.x ?? m.userData.x ?? m.position.x, z = o.z ?? m.userData.z ?? m.position.z;
    m.userData.x = x; m.userData.z = z;
    m.rotation.set(0, yaw, 0);
    if (shape === 'line' || shape === 'rect') {
      const len = o.length ?? m.userData.length ?? 6, w = o.width ?? m.userData.width ?? 1.5;
      m.userData.length = len; m.userData.width = w;
      if (shape === 'line') m.position.set(x + Math.sin(yaw) * len / 2, groundY(x, z) + 0.04, z + Math.cos(yaw) * len / 2);
      else m.position.set(x, groundY(x, z) + 0.04, z);
      m.scale.set(w, 1, len);
      u.uSize.value.set(w, len);
    } else {
      const r = o.r ?? m.userData.r ?? 2;
      m.userData.r = r;
      m.position.set(x, groundY(x, z) + 0.04, z);
      m.scale.set(r * 2, 1, r * 2);
      u.uSize.value.set(r * 2, r * 2);
    }
    if (o.angle !== undefined) u.uAngle.value = o.angle / 2; // full cone angle → half angle
    if (o.inner !== undefined) u.uInner.value = o.inner;
    if (o.color !== undefined) {
      const c = new THREE.Color(o.color);
      // custom tints (dim lunge / arrow lines, imp circles) keep the orange-red edge family: push a little toward orange
      u.uEdgeCol.value.set(c.r * 2.3, c.g * 2.3 + c.r * 0.25, c.b * 2.2);
      u.uFillCol.value.set(c.r * 0.42, c.g * 0.42 + c.r * 0.04, c.b * 0.4);
    }
  }

  /**
   * Draw a ground marker. shape: circle|cone|line|ring|rect. opts: {x, z, r, dir (yaw or {x,z}), angle (full cone
   * angle, rad), length, width (line: from (x,z) forward; rect: centred), inner (ring 0..1), color, gold (or
   * variant: 'gold' — player skills), faint (swarm chip attacks: thin dim edge, no stripes), delay (auto-fill over
   * delay s, then resolve + auto-remove), onResolve}.
   * Returns {setProgress(0..1), update(opts), remove(), resolve(), progress, alive}.
   */
  telegraph(shape, opts = {}) {
    const m = this._teleMesh();
    m.userData = { shape };
    const u = m.material.uniforms;
    u.uShape.value = SHAPES[shape] ?? 0;
    u.uProgress.value = 0; u.uAlpha.value = 0; u.uFlash.value = 0;
    const gold = !!(opts.gold || opts.variant === 'gold');
    const pal = gold ? GOLD : RED;
    u.uEdgeCol.value.set(...pal.edge); u.uFillCol.value.set(...pal.fill);
    u.uHatch.value = gold ? 0 : 1;
    u.uFaint.value = opts.faint ? 1 : 0;
    u.uAngle.value = 0.6; u.uInner.value = 0.6;
    this._layout(m, shape, opts);
    const entry = { m, h: null, t: 0, delay: opts.delay ?? 0, auto: (opts.delay ?? 0) > 0, fadeOut: 0, fadeDur: 0, flash: false, onResolve: opts.onResolve || null };
    entry.h = new TelegraphHandle(this, entry);
    this.teleLive.push(entry);
    return entry.h;
  }

  _release(e) {
    this.group.remove(e.m);
    this.telePool.push(e.m);
  }

  // ------------------------------------------------------------------ rings
  /** Expanding ground ring (shockwaves, click markers, level-up). */
  ring(x, z, color = 0xffc070, radius = 3, dur = 0.5, opts = {}) {
    let m = this.ringPool.pop();
    if (!m) {
      m = new THREE.Mesh(PLANE, new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 1 }, uThick: { value: 0.18 } },
        vertexShader: UV_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      m.renderOrder = 6;
      m.frustumCulled = false;
    }
    m.material.uniforms.uColor.value.set(color).multiplyScalar(opts.intensity ?? 2.5);
    m.material.uniforms.uThick.value = opts.thickness ?? 0.18;
    m.material.uniforms.uAlpha.value = 1;
    m.position.set(x, groundY(x, z) + 0.05 + (opts.y || 0), z);
    const r0 = opts.startRadius ?? radius * 0.15;
    m.scale.set(r0 * 2, 1, r0 * 2);
    this.group.add(m);
    const e = m._fxEntry || (m._fxEntry = { m, t: 0, dur: 1, r0: 0, r1: 1 });   // pooled with the mesh
    e.t = 0; e.dur = Math.max(0.05, dur); e.r0 = r0; e.r1 = radius;
    this.ringLive.push(e);
    return m;
  }

  clear() {
    for (const e of this.teleLive) this._release(e);
    this.teleLive.length = 0;
    for (const r of this.ringLive) { this.group.remove(r.m); this.ringPool.push(r.m); }
    this.ringLive.length = 0;
  }

  update(dt) {
    // fix round 5: fire areas get the high-contrast hostile marker; with more than 4 hostile markers live, fills and
    // stripes thin out (edges stay) so overlapping markers never merge into one slab that hides the safe ground
    const aid = G.world && G.world.current ? G.world.current.id : '';
    const hot = aid === 'hollow' || aid === 'ashthrone' ? 1 : 0;
    let nHostile = 0;
    for (let i = 0; i < this.teleLive.length; i++) if (this.teleLive[i].m.material.uniforms.uHatch.value > 0.5) nHostile++;
    const dense = nHostile > 4 ? Math.max(0.35, 4 / nHostile) : 1;
    // telegraphs (auto ones fill over their delay, then resolve: flash + fade)
    for (let i = this.teleLive.length - 1; i >= 0; i--) {
      const e = this.teleLive[i];
      const u = e.m.material.uniforms;
      u.uHot.value = hot; u.uDense.value = dense;
      e.t += dt;
      if (e.fadeOut > 0) {
        e.fadeOut -= dt;
        const k = Math.max(0, e.fadeOut / e.fadeDur);
        u.uAlpha.value = e.flash ? Math.min(1.2, k * 1.8) : k;   // resolve: a short edge pulse, never a bloomed disc
        u.uFlash.value = e.flash ? k : 0;
        if (e.fadeOut <= 0) { this._release(e); this.teleLive[i] = this.teleLive[this.teleLive.length - 1]; this.teleLive.pop(); }
        continue;
      }
      u.uAlpha.value = Math.min(1, e.t / 0.12);
      if (e.auto) {
        u.uProgress.value = Math.min(1, e.t / e.delay);
        if (e.t >= e.delay) {
          e.h.remove();
          if (e.onResolve) { try { e.onResolve(); } catch (err) { console.error('[fx] telegraph onResolve threw', err); } }
        }
      }
    }
    // rings
    for (let i = this.ringLive.length - 1; i >= 0; i--) {
      const r = this.ringLive[i];
      r.t += dt;
      const k = Math.min(1, r.t / r.dur);
      const e = 1 - Math.pow(1 - k, 3);
      const rad = r.r0 + (r.r1 - r.r0) * e;
      r.m.scale.set(rad * 2, 1, rad * 2);
      r.m.material.uniforms.uAlpha.value = 1 - k;
      if (k >= 1) { this.group.remove(r.m); this.ringPool.push(r.m); this.ringLive[i] = this.ringLive[this.ringLive.length - 1]; this.ringLive.pop(); }
    }
  }

  get liveTelegraphs() { return this.teleLive.length; }
}
