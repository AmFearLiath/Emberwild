// Boss FX kit (src/bosses/**, pass 5): visuals the shared FX facade has no exact primitive for.
//   WaveRing   expanding damage ring (Toll stun rings, flame waves with gaps, guardian shockwaves) — the visual band and
//              the hit test use the SAME radius every frame, so what you see is exactly what hits you; a dodge roll's
//              i-frames pass through it (Brief #64 "dodge-roll through the ring").
//   WaterDisc  dark water surface drawn over the Mother's submerged body (fallback when the arena has no water at y = 0)
//   Darkness   ash-storm screen darkening (Varkhul phase 3): a vignette that closes in around the hero
import * as THREE from 'three';
import { G } from '../core/G.js';
import { groundY } from '../world/ground.js';

const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

const RING_VS = /* glsl */`
uniform float uSize;
varying vec2 vP;
void main() { vP = position.xz * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = /* glsl */`
uniform float uR, uW, uAlpha, uTime;
uniform vec3 uColor;
uniform vec4 uGaps;      // up to 2 gaps: (angle0, half0, angle1, half1); half <= 0 = none
uniform vec4 uGaps2;     // gaps 3 and 4
varying vec2 vP;
float inGap(float a, float c, float h) {
  if (h <= 0.0) return 0.0;
  float d = abs(mod(a - c + 3.14159265, 6.2831853) - 3.14159265);
  return 1.0 - smoothstep(h - 0.05, h + 0.02, d);
}
void main() {
  float d = length(vP);
  float band = 1.0 - smoothstep(uW * 0.5, uW * 0.5 + 0.25, abs(d - uR));
  float core = 1.0 - smoothstep(0.0, uW * 0.35, abs(d - uR));
  float trail = smoothstep(uR - uW * 3.0, uR, d) * step(d, uR) * 0.35;
  float a = atan(vP.x, vP.y);
  float g = max(max(inGap(a, uGaps.x, uGaps.y), inGap(a, uGaps.z, uGaps.w)), max(inGap(a, uGaps2.x, uGaps2.y), inGap(a, uGaps2.z, uGaps2.w)));
  float flick = 0.85 + 0.15 * sin(a * 18.0 + uTime * 9.0);
  float al = (band * 0.5 + core * 0.35 + trail * 0.5) * (1.0 - g) * uAlpha * flick;
  if (al < 0.01) discard;
  gl_FragColor = vec4(uColor * (0.5 + core * 0.45), al);
}`;

export class WaveRing {
  /**
   * o: {x, z, speed (m/s), max (m), start (m), width (m), color, gaps: [{a (yaw rad), half (rad)}], hit (fn(target) →
   *     hit obj | hit obj), onHit(target), source, y}
   */
  constructor(o) {
    this.x = o.x; this.z = o.z; this.r = o.start ?? 0.5; this.speed = o.speed ?? 7; this.max = o.max ?? 18;
    this.width = o.width ?? 0.9; this.gaps = o.gaps || []; this.hit = o.hit; this.onHit = o.onHit; this.source = o.source || null;
    this.hitSet = new Set(); this.done = false; this.t = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uR: { value: this.r }, uW: { value: this.width }, uAlpha: { value: 1 }, uTime: { value: 0 }, uSize: { value: 1 },
        uColor: { value: new THREE.Color(o.color ?? 0x7fd8ff) },
        uGaps: { value: new THREE.Vector4(0, 0, 0, 0) }, uGaps2: { value: new THREE.Vector4(0, 0, 0, 0) },
      },
      vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const g = this.gaps;
    mat.uniforms.uGaps.value.set(g[0]?.a ?? 0, g[0]?.half ?? 0, g[1]?.a ?? 0, g[1]?.half ?? 0);
    mat.uniforms.uGaps2.value.set(g[2]?.a ?? 0, g[2]?.half ?? 0, g[3]?.a ?? 0, g[3]?.half ?? 0);
    this.mesh = new THREE.Mesh(PLANE, mat);
    this.mesh.position.set(this.x, groundY(this.x, this.z) + (o.y ?? 0.08), this.z);
    this.mesh.renderOrder = 3;
    this.mesh.name = 'bossMark';   // drückt das Gras flach (world/meadow.js)
    this.mesh.frustumCulled = false;
    G.scene.add(this.mesh);
  }

  _inGap(px, pz) {
    if (!this.gaps.length) return false;
    const a = Math.atan2(px - this.x, pz - this.z);
    for (const g of this.gaps) {
      let d = Math.abs(((a - g.a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
      if (d < g.half - 0.04) return true;
    }
    return false;
  }

  update(dt) {
    if (this.done) return;
    this.t += dt;
    this.r += this.speed * dt;
    const u = this.mesh.material.uniforms;
    const size = (this.r + this.width + 1) * 2;
    this.mesh.scale.set(size, 1, size);
    u.uSize.value = size;
    u.uR.value = this.r; u.uTime.value = this.t;
    u.uAlpha.value = Math.min(1, (this.max - this.r) / 2.5 + 0.15);
    // hit test: everything of the hero faction inside the band (rolling hero = i-frames pass through)
    const list = G.spatial ? G.spatial.queryCircle(this.x, this.z, this.r + this.width * 0.5 + 0.6, 'hero') : [];
    for (const a of list) {
      if (this.hitSet.has(a) || !a.alive) continue;
      const d = Math.hypot(a.pos.x - this.x, a.pos.z - this.z);
      if (Math.abs(d - this.r) > this.width * 0.5 + (a.radius || 0.4) * 0.6) continue;
      if (this._inGap(a.pos.x, a.pos.z)) continue;
      this.hitSet.add(a);
      if (a === G.player && (a.rolling || a.invulnerable)) { a._ringDodged = (a._ringDodged || 0) + 1; continue; }
      const h = typeof this.hit === 'function' ? this.hit(a) : this.hit;
      const res = h && G.combat ? G.combat.damage(a, { source: this.source, origin: { x: this.x, z: this.z }, area: true, ...h }) : null;
      if (res && res.immune) continue;
      try { this.onHit?.(a); } catch (e) { console.error('[bosses] ring onHit', e); }
    }
    if (this.r >= this.max) this.dispose();
  }

  dispose() {
    if (this.done) return;
    this.done = true;
    G.scene.remove(this.mesh);
    this.mesh.material.dispose();
  }
}

// ------------------------------------------------------------------ water disc
const WATER_FS = /* glsl */`
uniform float uTime, uR, uAlpha;
varying vec2 vP;
void main() {
  float d = length(vP);
  float edge = 1.0 - smoothstep(uR * 0.72, uR, d);
  float rip = 0.5 + 0.5 * sin(d * 3.2 - uTime * 2.4);
  vec3 col = mix(vec3(0.015, 0.045, 0.05), vec3(0.06, 0.16, 0.15), rip * 0.5) + vec3(0.1, 0.45, 0.25) * pow(rip, 8.0) * 0.25 * edge;
  gl_FragColor = vec4(col, edge * uAlpha);
}`;

export class WaterDisc {
  constructor(r = 6) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uR: { value: r }, uAlpha: { value: 0.92 }, uSize: { value: r * 2 } },
      vertexShader: RING_VS, fragmentShader: WATER_FS, transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.Mesh(PLANE, this.mat);
    this.mesh.scale.set(r * 2, 1, r * 2);
    this.mesh.position.y = 0.03;
    this.mesh.renderOrder = 2;
    this.mesh.name = 'bossMark';
    G.scene.add(this.mesh);
  }
  update(dt, x, z) { this.mat.uniforms.uTime.value += dt; this.mesh.position.set(x, groundY(x, z) + 0.03, z); }
  dispose() { G.scene.remove(this.mesh); this.mat.dispose(); }
}

// ------------------------------------------------------------------ ash-storm darkness
export class Darkness {
  constructor() {
    this.k = 0; this.target = 0;
    this.el = document.createElement('div');
    this.el.id = 'boss-darkness';
    Object.assign(this.el.style, {
      position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0',
      background: 'radial-gradient(ellipse 34% 40% at 50% 46%, rgba(10,6,4,0) 0%, rgba(12,7,5,0.55) 55%, rgba(6,3,2,0.93) 100%)',
      transition: 'none',
    });
    // between the 3D canvas and the UI layer: darkens the world, never the HUD
    const ov = document.getElementById('overlay2d') || document.getElementById('ui');
    if (ov && ov.parentNode) ov.parentNode.insertBefore(this.el, ov); else document.body.appendChild(this.el);
  }
  set(on) { this.target = on ? 1 : 0; }
  update(rdt) {
    this.k += (this.target - this.k) * Math.min(1, rdt * 1.2);
    const pulse = this.target ? 0.9 + 0.1 * Math.sin(performance.now() / 700) : 1;
    this.el.style.opacity = (this.k * pulse).toFixed(3);
  }
  dispose() { this.el.remove(); }
}
