// G.weather — Grey Fields weather (Brief #26). Ash always falls (the area palette's ash volume); on top of it the
// weather cycles: rain (GPU-animated rain streaks in a box around the camera focus — zero CPU per drop — a darker, wetter
// grade: denser darker fog, dimmer moon + sky, less saturation; the rain ambience bed) and storms (heavier rain plus
// lightning: a jagged bolt in the distance, a bright flash lighting the whole scene, thunder delayed by the distance).
// Drop count follows the quality preset. Other areas start with weather off; they may call set() / cycle(true).
//
//   G.weather.set('ash' | 'rain' | 'storm') · mode · cycle(on) · lightning() · wet (0..1, eased)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { clamp, rnd } from './common.js';

const BOX = { w: 46, h: 22 };
const MAX_DROPS = 6000;
// Sekunden je Wetterlage: überwiegend trocken, Regen etwa ein Zehntel der Zeit (vorher fast die Hälfte)
const CYCLE = { ash: [420, 780], rain: [45, 80], storm: [35, 60] };

const RAIN_VERT = /* glsl */`
  attribute float aEnd;
  uniform float uTime; uniform vec3 uCenter; uniform vec2 uWind; uniform float uLen; uniform float uSpeed;
  varying float vA;
  void main() {
    vec3 p = position;                       // in [0, BOX)
    p.y -= uTime * uSpeed * (0.85 + fract(position.x * 7.13) * 0.3);
    p.xz += uWind * uTime;
    vec3 o = uCenter - vec3(${BOX.w / 2}.0, 0.0, ${BOX.w / 2}.0);
    vec3 w = vec3(mod(p.x - o.x, ${BOX.w}.0) + o.x, mod(p.y, ${BOX.h}.0) - 1.0 + uCenter.y, mod(p.z - o.z, ${BOX.w}.0) + o.z);
    vec3 dir = normalize(vec3(uWind.x, -uSpeed, uWind.y));
    w -= dir * uLen * aEnd;
    vec2 d = (w.xz - uCenter.xz) / ${BOX.w / 2}.0;
    vA = (1.0 - smoothstep(0.55, 1.0, length(d))) * smoothstep(-1.0, 1.5, w.y - uCenter.y) * (1.0 - aEnd * 0.85);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }`;
const RAIN_FRAG = /* glsl */`
  uniform vec3 uColor; uniform float uAlpha; uniform float uFlash;
  varying float vA;
  void main() { gl_FragColor = vec4(uColor * (1.0 + uFlash * 3.0), vA * uAlpha); }`;

// rain splashes: flat expanding rings, re-seeded every cycle in the shader (no CPU per splash)
const SPLASH_VERT = /* glsl */`
  attribute vec3 aSeed;
  uniform float uTime; uniform vec3 uCenter; uniform float uRate;
  varying vec2 vUv; varying float vT;
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float cyc = uTime * uRate + aSeed.z;
    float k = floor(cyc);
    vT = fract(cyc);
    vec2 o = vec2(h1(k * 12.9898 + aSeed.x * 78.233), h1(k * 39.3468 + aSeed.y * 11.135)) - 0.5;
    vec3 c = vec3(uCenter.x + o.x * 30.0, 0.05, uCenter.z + o.y * 30.0);
    float s = 0.08 + vT * 0.32;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(c + vec3(position.x * s, 0.0, position.z * s), 1.0);
  }`;
const SPLASH_FRAG = /* glsl */`
  uniform float uAmount; uniform vec3 uColor;
  varying vec2 vUv; varying float vT;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float ring = smoothstep(0.62, 0.82, d) * (1.0 - smoothstep(0.86, 1.0, d));
    gl_FragColor = vec4(uColor, ring * (1.0 - vT) * uAmount);
  }`;

export class Weather {
  constructor() {
    this.mode = 'ash';
    this.target = { rain: 0, wet: 0 };
    this.rain = 0;          // eased rain amount 0..1.4
    this.wet = 0;           // eased wetness 0..1.3
    this.flash = 0;
    this.flashT = -1;
    this.nextStrike = 0;
    this.cycling = false;
    this.cycleT = 0;
    this.mesh = null;
    this.base = null;       // area palette values the wet look modulates
    this.touched = false;
    this.strikes = 0;
  }

  init() {
    G.events.on('quality:changed', () => this._applyCount());
  }

  _build() {
    if (this.mesh) return;
    const pos = new Float32Array(MAX_DROPS * 2 * 3), end = new Float32Array(MAX_DROPS * 2);
    for (let i = 0; i < MAX_DROPS; i++) {
      const x = Math.random() * BOX.w, y = Math.random() * BOX.h, z = Math.random() * BOX.w;
      for (let k = 0; k < 2; k++) { const j = i * 2 + k; pos[j * 3] = x; pos[j * 3 + 1] = y; pos[j * 3 + 2] = z; end[j] = k; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(2.2, 0.9) }, uLen: { value: 0.75 },
        uSpeed: { value: 17 }, uColor: { value: new THREE.Color(0.62, 0.68, 0.76) }, uAlpha: { value: 0 }, uFlash: { value: 0 },
      },
      vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, transparent: true, depthWrite: false, toneMapped: false,
    });
    this.mesh = new THREE.LineSegments(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = 'rain';
    // splashes
    const MAXS = 360;
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = pg.index; ig.setAttribute('position', pg.getAttribute('position')); ig.setAttribute('uv', pg.getAttribute('uv'));
    const seeds = new Float32Array(MAXS * 3);
    for (let i = 0; i < MAXS * 3; i++) seeds[i] = Math.random() * 100;
    ig.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 3));
    ig.instanceCount = 0;
    ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.splash = new THREE.Mesh(ig, new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uRate: { value: 2.2 }, uAmount: { value: 0 }, uColor: { value: new THREE.Color(0.7, 0.76, 0.84) } },
      vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG, transparent: true, depthWrite: false, toneMapped: false,
    }));
    this.splash.frustumCulled = false;
    this.splash.renderOrder = 4;
    this.splash.name = 'rainSplash';
    this.mesh.add(this.splash);
    this._applyCount();
  }

  _applyCount() {
    if (!this.mesh) return;
    const q = (G.quality && G.quality.name) || 'medium';
    const n = q === 'low' ? 1400 : q === 'high' ? 5500 : 3200;
    this.mesh.geometry.setDrawRange(0, n * 2);
    if (this.splash) this.splash.geometry.instanceCount = q === 'low' ? 90 : q === 'high' ? 360 : 200;
  }

  /** 'ash' | 'rain' | 'storm' */
  set(mode) {
    if (!['ash', 'rain', 'storm'].includes(mode)) mode = 'ash';
    const prev = this.mode;
    this.mode = mode;
    this.target.rain = mode === 'ash' ? 0 : mode === 'rain' ? 1 : 1.4;
    this.target.wet = mode === 'ash' ? 0 : mode === 'rain' ? 1 : 1.3;
    if (mode !== 'ash') this._build();
    const amb = G.audio && G.audio.ambience;
    if (amb && amb.setRain) {
      if (mode === 'ash') amb.setRain(false);
      else amb.setRain(true, mode === 'storm' ? 0.6 : 0.42);
    }
    if (mode === 'storm') this.nextStrike = Math.min(this.nextStrike || 3, 3 + Math.random() * 3);
    if (prev !== mode) {
      G.events.emit('weather:changed', { mode });
      if (G.state === 'playing' && prev === 'ash' && mode !== 'ash') G.ui?.toast?.(G.t(mode === 'storm' ? 'hud.weather_storm' : 'hud.weather_rain'), 2.5);
    }
    return mode;
  }

  cycle(on = true) {
    this.cycling = !!on;
    this.cycleT = rnd(...CYCLE[this.mode] || CYCLE.ash);
    return this.cycling;
  }

  /** area:enter: capture the palette the wet look modulates; weather cycles in the Grey Fields only. */
  onEnter() {
    // re-entering the same built area (respawn / title → game) without an exit: put the dry palette back first
    this._restore();
    const id = G.world && G.world.id;
    const pal = (G.world && G.world.palette) || {};
    this.base = {
      fogColor: G.scene.fog ? G.scene.fog.color.clone() : null, fogDensity: G.scene.fog ? G.scene.fog.density : 0,
      hemi: G.lights.hemi ? G.lights.hemi.intensity : 1, key: G.lights.key ? G.lights.key.intensity : 1,
      sat: pal.grading?.saturation ?? 1, contrast: pal.grading?.contrast ?? 1, exposure: pal.grading?.exposure ?? 1,
      bg: G.scene.background && G.scene.background.isColor ? G.scene.background.clone() : null,
    };
    this.touched = false;
    if (id === 'greyfields') {
      // the first minute stays dry (the horde owns it); then the cycle runs
      const forced = G.params && G.params.get('weather');
      this.set(forced || 'ash');
      this.cycling = !forced;
      this.cycleT = forced ? 0 : rnd(240, 540);
    } else {
      this.cycling = false;
      this.mode = 'ash'; this.target.rain = 0; this.target.wet = 0; this.rain = 0; this.wet = 0; this.flash = 0;
      G.audio?.ambience?.setRain?.(false);
    }
    if (this.mesh && this.mesh.parent !== G.scene) G.scene.add(this.mesh);
  }

  onExit() {
    this._restore();
    this.base = null;
    this.cycling = false;
  }

  /** One lightning strike now (storm or not). */
  lightning() {
    const p = G.player, cam = G.camera;
    const fx0 = p ? p.pos.x : (G.cam?.focus?.x || 0), fz0 = p ? p.pos.z : (G.cam?.focus?.z || 0);
    // somewhere in view, 16–34 m away (behind the hero as seen from the camera)
    let fx = 0, fz = -1;
    if (cam) { fx = fx0 - cam.position.x; fz = fz0 - cam.position.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
    const ang = Math.atan2(fx, fz) + rnd(-0.9, 0.9), d = Math.random() < 0.6 ? rnd(8, 15) : rnd(16, 30);
    const x = fx0 + Math.sin(ang) * d, z = fz0 + Math.cos(ang) * d;
    G.fx?.bolt?.(x + rnd(-4, 4), 34, z + rnd(-4, 4), x, 0, z, { color: 0xcfe0ff, width: 0.9, dur: 0.4, branches: 3, jag: 0.8, light: false });
    G.fx?.lightFlash?.(x, 3, z, 0xcfe0ff, 120, 40, 0.35);
    G.fx?.burst?.('lightning', x, 0.3, z, { count: 14 });
    G.fx?.decal?.('scorch', x, z, { size: 2.2 });
    G.fx?.screenFlash?.('#dfe8ff', 0.16, 0.22);
    this.flashT = 0;
    this.strikes++;
    // thunder: delayed by distance (sped up — the fields are small), louder when close
    const amb = G.audio && G.audio.ambience;
    const delay = clamp(d / 70, 0.25, 1.6);
    if (d < 22) G.audio?.play?.('world_lightning', { vol: 0.7 });
    if (amb && amb.event) amb.event('thunder', { delay, vol: d < 22 ? 1 : 0.8 });
    else G.audio?.play?.('world_thunder', { delay, vol: 0.9 });
    G.cam?.shake?.(d < 22 ? 0.12 : 0.05, 0.4);
    G.events.emit('weather:lightning', { x, z, d });
    return { x, z, d };
  }

  _restore() {
    if (!this.touched || !this.base) return;
    const b = this.base;
    if (G.scene.fog && b.fogColor) { G.scene.fog.color.copy(b.fogColor); G.scene.fog.density = b.fogDensity; }
    if (b.bg && G.scene.background && G.scene.background.isColor) G.scene.background.copy(b.bg);
    if (G.lights.hemi) G.lights.hemi.intensity = b.hemi;
    if (G.lights.key) G.lights.key.intensity = b.key;
    G.post?.setGrading?.({ saturation: b.sat, contrast: b.contrast, exposure: b.exposure });
    this.touched = false;
  }

  update(dt, rdt) {
    if (!G.world || !G.world.current) return;
    // cycle
    if (this.cycling && G.state === 'playing') {
      this.cycleT -= dt;
      if (this.cycleT <= 0) {
        const next = this.mode === 'ash' ? (Math.random() < 0.78 ? 'rain' : 'storm') : this.mode === 'rain' ? (Math.random() < 0.2 ? 'storm' : 'ash') : 'ash';
        this.set(next);
        this.cycleT = rnd(...CYCLE[next]);
      }
    }
    // ease
    const k = 1 - Math.exp(-dt / 2.5);
    this.rain += (this.target.rain - this.rain) * k;
    this.wet += (this.target.wet - this.wet) * (1 - Math.exp(-dt / 4));
    if (Math.abs(this.rain - this.target.rain) < 0.002) this.rain = this.target.rain;
    if (Math.abs(this.wet - this.target.wet) < 0.002) this.wet = this.target.wet;
    // storm strikes
    if (this.mode === 'storm' && G.state === 'playing') {
      this.nextStrike -= dt;
      if (this.nextStrike <= 0) { this.lightning(); this.nextStrike = rnd(6, 15); }
    }
    // flash envelope: two quick pulses then a decay
    let fl = 0;
    if (this.flashT >= 0) {
      const t = (this.flashT += rdt || dt);
      if (t < 0.06) fl = 1; else if (t < 0.13) fl = 0.15; else if (t < 0.22) fl = 0.85; else fl = Math.max(0, 0.85 * (1 - (t - 0.22) / 0.45));
      if (t > 0.7) { this.flashT = -1; fl = 0; }
    }
    this.flash = fl;
    // rain mesh
    if (this.mesh) {
      const on = this.rain > 0.01;
      if (on && this.mesh.parent !== G.scene) G.scene.add(this.mesh);
      this.mesh.visible = on && G.state !== 'menu';
      if (on) {
        const u = this.mesh.material.uniforms;
        u.uTime.value = (u.uTime.value + dt) % 1000;
        const f = G.player && G.state !== 'menu' ? G.player.pos : (G.cam && G.cam.focus) || { x: 0, z: 0 };
        u.uCenter.value.set(f.x, 0, f.z);
        u.uAlpha.value = clamp(this.rain, 0, 1.4) * 0.42;
        u.uSpeed.value = 15 + this.rain * 4;
        u.uLen.value = 0.6 + this.rain * 0.3;
        u.uWind.value.set(1.6 + this.rain * 1.6, 0.6 + this.rain * 0.6);
        u.uFlash.value = fl;
        if (this.splash) {
          const su = this.splash.material.uniforms;
          su.uTime.value = u.uTime.value; su.uCenter.value.set(f.x, 0, f.z);
          su.uAmount.value = clamp(this.rain, 0, 1.4) * 0.36;
          // the splash mesh is a child of the rain mesh (positioned in world space by its shader): keep it unmoved
        }
      }
    }
    // wet look + lightning flash on the scene lights
    const b = this.base;
    if (!b) return;
    const w = this.wet;
    if (w < 0.002 && fl <= 0) { this._restore(); return; }
    this.touched = true;
    if (G.scene.fog && b.fogColor) {
      G.scene.fog.density = b.fogDensity * (1 + 0.32 * w);
      G.scene.fog.color.copy(b.fogColor).multiplyScalar(1 - 0.22 * w + fl * 0.9);
      if (b.bg && G.scene.background && G.scene.background.isColor) G.scene.background.copy(b.bg).multiplyScalar(1 - 0.22 * w + fl * 0.9);
    }
    if (G.lights.hemi) G.lights.hemi.intensity = b.hemi * (1 - 0.28 * w) + fl * 3.2;
    if (G.lights.key) G.lights.key.intensity = b.key * (1 - 0.42 * w) + fl * 22;
    G.post?.setGrading?.({ saturation: b.sat * (1 - 0.16 * w), contrast: b.contrast * (1 + 0.05 * w), exposure: b.exposure * (1 + fl * 0.35) });
  }

  info() { return { mode: this.mode, rain: +this.rain.toFixed(2), wet: +this.wet.toFixed(2), cycling: this.cycling, next: +this.cycleT.toFixed(1), strikes: this.strikes, drops: this.mesh ? this.mesh.geometry.drawRange.count / 2 : 0 }; }
}
