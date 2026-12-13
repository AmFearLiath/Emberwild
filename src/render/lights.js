// LightPool (ARCHITECTURE §13): a FIXED set of real PointLights (Low 4 / Med 8 / High 12) assigned
// each frame to the most relevant registered sources, so the light count never changes at runtime
// (no shader recompiles). A shadow-casting subset (Low 0 / Med 1 / High 3) serves sources that ask
// for castShadow (the player light first). Plus hemisphere fill and a directional key light (moon /
// lava glow) whose shadow frustum follows the focus point with texel snapping.
import * as THREE from 'three';
import { assignShadowMaterials } from './shadowMats.js';
import { G } from '../core/G.js';
import { groundY } from '../world/ground.js';

const _v = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

function flickerNoise(t, seed) {
  return Math.sin(t * 13.1 + seed) * 0.45 + Math.sin(t * 23.7 + seed * 1.7) * 0.3 + Math.sin(t * 5.3 + seed * 3.1) * 0.25;
}

class LightHandle {
  constructor(pool, src) { this.pool = pool; this.src = src; }
  /** Update any source field: x, y, z, color, intensity, distance, flicker, castShadow, priority, follow. */
  set(opts) {
    const s = this.src;
    for (const k of Object.keys(opts)) {
      if (k === 'color') s.color.set(opts.color);
      else s[k] = opts[k];
    }
    return this;
  }
  remove() { this.pool._remove(this.src); }
  get alive() { return this.src.alive; }
}

/**
 * Shadow-pass hook: three.js asks a light's shadow for its camera right before it renders each shadow view, so wrapping
 * getCamera tells the instanced monster renderer which kind of pass comes next ('dir' moon shadow / 'point' cube face)
 * and it switches castShadow on its part meshes accordingly (G.monsters.renderer.shadowPass). Without it every cube face
 * walked every part of every rig type (empty instance draws, but full state setup — QA r3: 1361 calls on Medium).
 */
function hookShadowPass(shadow, kind) {
  if (shadow._ashHook) return;
  shadow._ashHook = true;
  const orig = shadow.getCamera.bind(shadow);
  shadow.getCamera = (i) => { G.monsters?.renderer?.shadowPass?.(kind); return orig(i); };
}

export class LightPool {
  constructor() {
    this.sources = [];
    this.lights = [];       // PointLight pool
    this.slots = [];        // slot index -> source | null
    this.shadowSlots = 0;
    this.focus = new THREE.Vector3();
    this.group = new THREE.Group();
    this.group.name = 'lightPool';
    this._seed = 1;
  }

  init() {
    const scene = G.scene;
    scene.add(this.group);
    this.hemi = new THREE.HemisphereLight(0x405068, 0x14120f, 0.6);
    this.group.add(this.hemi);
    this.key = new THREE.DirectionalLight(0x9db2d4, 1.0);
    this.key.castShadow = true;
    this.keyDir = new THREE.Vector3(-0.45, 0.8, 0.35).normalize();
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.04;
    hookShadowPass(this.key.shadow, 'dir');
    this.group.add(this.key);
    this.group.add(this.key.target);
    this.applyQuality(G.quality.preset);
    G.events.on('quality:changed', ({ preset }) => this.applyQuality(preset));
  }

  /** (Re)build the fixed pool for a preset. Only happens on quality change. */
  applyQuality(preset) {
    for (const l of this.lights) { this.group.remove(l); l.dispose(); }
    this.lights = []; this.slots = [];
    // remember how lit every source was: the rebuilt pool picks them up at that level on the next update
    // instead of fading every torch / brazier / the hero light in from black (a visible dark flicker per switch)
    for (const s of this.sources) { s._carry = s._slot >= 0 ? s._fade : 0; s._slot = -1; s._fade = 0; }
    this._carryFade = true;
    this.shadowSlots = Math.min(preset.pointShadows, preset.lightPool);
    for (let i = 0; i < preset.lightPool; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 2);
      if (i < this.shadowSlots) {
        l.castShadow = true;
        l.shadow.mapSize.set(preset.pointShadowSize, preset.pointShadowSize);
        // Würfel-Schatten: an den Kanten der sechs Würfelseiten tastete der weiche PCF-Filter (radius 2) in die
        // Nachbarseite und zeichnete gestrichelte dunkle Linien als Quadrat (Seitenlänge = 2 × Lichthöhe) um die
        // Lichtquelle – beim Heldenlicht (4 m) ein ~8 m großes Quadrat um den Helden. Engerer Filter + mehr Bias.
        l.shadow.bias = -0.005;
        l.shadow.normalBias = 0.08;
        l.shadow.radius = 1;
        l.shadow.camera.near = 0.2;
        hookShadowPass(l.shadow, 'point');
      }
      l.position.set(0, -50, 0);
      this.group.add(l);
      this.lights.push(l);
      this.slots.push(null);
    }
    const k = this.key.shadow;
    const ext = preset.shadowExtent;
    k.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    k.radius = preset.shadowRadius;
    k.camera.left = -ext; k.camera.right = ext; k.camera.top = ext; k.camera.bottom = -ext;
    k.camera.near = 1; k.camera.far = 160;
    k.camera.updateProjectionMatrix();
    if (k.map) { k.map.dispose(); k.map = null; }
    this.key.castShadow = preset.shadows;
  }

  /**
   * Register a light source. opts: {x, y, z, color, intensity, distance, flicker (0..1),
   * castShadow, priority (default 1; player light 100), ttl (s, fades out), follow (actor/Object3D), decay (default 2),
   * offsetY, shadowNear (default 0.2 m: raise it for lights inside their own fixture, e.g. torches)}. Returns a handle with set()/remove().
   */
  add(opts = {}) {
    const src = {
      x: opts.x || 0, y: opts.y ?? 2, z: opts.z || 0,
      color: new THREE.Color(opts.color ?? 0xffa040),
      intensity: opts.intensity ?? 20,
      distance: opts.distance ?? 10,
      decay: opts.decay ?? 2,
      flicker: opts.flicker ?? 0,
      castShadow: !!opts.castShadow,
      priority: opts.priority ?? 1,
      ttl: opts.ttl ?? 0, age: 0,
      follow: opts.follow || null,
      offsetY: opts.offsetY ?? 0,
      abs: !!opts.abs,
      shadowNear: opts.shadowNear ?? 0.2,   // point-shadow near plane: geometry closer than this casts nothing
      seed: (this._seed++ * 7.31) % 100,
      alive: true, enabled: opts.enabled ?? true,
      _slot: -1, _fade: 0, _score: 0,
    };
    this.sources.push(src);
    return new LightHandle(this, src);
  }

  /**
   * Licht, das an einem Objekt hängt (Gebäude, Deko): wandert, dreht und verschwindet mit ihm. Ersetzt `new PointLight` in der
   * Szene – jedes echte Licht dort kostet je Bildpunkt Rechenzeit und lässt alle Materialien neu übersetzen.
   * @param {THREE.Object3D} parent  opts: x, y, z (lokal), color, intensity, distance, decay, flicker, priority
   */
  attach(parent, opts = {}) {
    const anchor = new THREE.Object3D();
    anchor.name = 'lichtanker';
    anchor.position.set(opts.x || 0, opts.y ?? 2, opts.z || 0);
    parent.add(anchor);
    const h = this.add(opts);
    h.src.anchor = anchor;
    return h;
  }

  /** Lage eines angehängten Lichts übernehmen. @returns {boolean} false = gerade nicht in der Szene oder ausgeblendet */
  _followAnchor(s) {
    let top = s.anchor, visible = true;
    for (; top.parent; top = top.parent) if (!top.visible) visible = false;
    if (top !== G.scene) { if (s._attached) this._remove(s); return false; }   // Gebäude entfernt
    if (!s._attached) { s._attached = true; s.anchor.updateWorldMatrix(true, false); }
    const e = s.anchor.matrixWorld.elements;
    s.x = e[12]; s.y = e[13]; s.z = e[14];
    return visible;
  }

  /** Short-lived flash light (spells, explosions). */
  flash(x, y, z, color, intensity = 30, ttl = 0.25, distance = 8) {
    return this.add({ x, y, z, color, intensity, ttl, distance, priority: 3 });
  }

  _remove(src) {
    if (!src.alive) return;
    src.alive = false;
    if (src._slot >= 0) { this.slots[src._slot] = null; this.lights[src._slot].intensity = 0; src._slot = -1; }
    const i = this.sources.indexOf(src);
    if (i >= 0) { this.sources[i] = this.sources[this.sources.length - 1]; this.sources.pop(); }
  }

  /** Remove every source (area unload). Keeps sources flagged `persistent` (player light). */
  clear() {
    for (const s of this.sources.slice()) if (!s.persistent) this._remove(s);
  }

  /** Set key light {color, intensity, dir:[x,y,z]} and hemi {sky, ground, intensity}. */
  setKey({ color, intensity, dir } = {}) {
    if (color !== undefined) this.key.color.set(color);
    if (intensity !== undefined) this.key.intensity = intensity;
    if (dir) this.keyDir.set(dir[0], dir[1], dir[2]).normalize();
  }

  setHemi({ sky, ground, intensity } = {}) {
    if (sky !== undefined) this.hemi.color.set(sky);
    if (ground !== undefined) this.hemi.groundColor.set(ground);
    if (intensity !== undefined) this.hemi.intensity = intensity;
  }

  update(dt, realDt) {
    // shadow casters added since the last sweep (props on area load, the hero GLB, instanced FX) get their kind's shared
    // depth materials (render/shadowMats.js) — a cheap scene walk every ~2 s
    this._shadowSweep = (this._shadowSweep || 0) - (realDt || dt || 0);
    if (this._shadowSweep <= 0 && G.scene) { this._shadowSweep = 2; assignShadowMaterials(G.scene); }
    // focus: player if present, else camera focus
    // im Baumodus und in der Kronensicht wandert die Kamera ohne den Helden: die Lichter folgen ihr
    const roam = G.buildMode?.active || G.settlement?.crownActive || G.dungeonEditor?.active;
    const p = G.player && G.player.pos && G.state !== 'menu' && !roam ? G.player.pos : G.cam ? G.cam.focus : null;
    if (p) this.focus.set(p.x, 0, p.z);
    const t = G.time.realNow;
    const fx = this.focus.x, fz = this.focus.z;

    // ttl + follow + scoring
    const srcs = this.sources;
    for (let i = srcs.length - 1; i >= 0; i--) {
      const s = srcs[i];
      if (s.ttl > 0) {
        s.age += dt > 0 ? dt : (G.state === 'menu' ? realDt : 0);
        if (s.age >= s.ttl) { this._remove(s); continue; }
      }
      if (s.follow) {
        const fp = s.follow.pos || s.follow.position;
        if (fp) { s.x = fp.x; s.z = fp.z; s.y = (fp.y || 0) + s.offsetY; }
      }
      if (s.anchor && !this._followAnchor(s)) { s._score = -1; continue; }
      const dx = s.x - fx, dz = s.z - fz;
      const d = Math.sqrt(dx * dx + dz * dz);
      const reach = 34 + s.distance;
      s._score = (!s.enabled || d > reach || s.intensity <= 0) ? -1
        : s.priority * 100 + (s.intensity * s.distance) / (6 + d * d * 0.08);
    }

    // choose top-N (sticky slots, shadow sources prefer shadow slots)
    const N = this.lights.length;
    const cand = srcs.filter((s) => s._score > 0).sort((a, b) => b._score - a._score).slice(0, N);
    const chosen = new Set(cand);
    const urgent = cand.some((s) => s._slot < 0 && s.priority >= 3);
    for (let i = 0; i < N; i++) {
      const s = this.slots[i];
      if (!s || (chosen.has(s) && s.alive)) continue;
      // verdrängte Lichter blenden kurz aus, statt beim Laufen durchs Dorf zu springen; Kampfblitze bekommen den Platz sofort
      if (s.alive) s._fade -= realDt * 5;
      if (!s.alive || s._fade <= 0 || urgent) { this.slots[i] = null; s._slot = -1; s._fade = 0; }
    }
    for (const s of cand) {
      if (s._slot >= 0) {
        // move a shadow-wanting source into a free shadow slot when possible
        if (s.castShadow && s._slot >= this.shadowSlots) {
          for (let i = 0; i < this.shadowSlots; i++) if (!this.slots[i]) { this.slots[s._slot] = null; this.slots[i] = s; s._slot = i; break; }
        }
        continue;
      }
      let slot = -1;
      if (s.castShadow) { for (let i = 0; i < this.shadowSlots; i++) if (!this.slots[i]) { slot = i; break; } }
      if (slot < 0) { for (let i = this.shadowSlots; i < N; i++) if (!this.slots[i]) { slot = i; break; } }
      if (slot < 0) { for (let i = 0; i < this.shadowSlots; i++) if (!this.slots[i]) { slot = i; break; } }
      if (slot >= 0) { this.slots[slot] = s; s._slot = slot; s._fade = this._carryFade ? (s._carry || 0) : 0; }
    }
    if (this._carryFade) { this._carryFade = false; for (const s of srcs) s._carry = 0; }

    // Schatten abwechselnd erneuern: ein Bild der Mond, eins die Punktlichter reihum. Jede Schattenkarte behält ihre eigene
    // Matrix, stehende Schatten bleiben also exakt; laufende Figuren hinken höchstens ein Bild hinterher.
    this._turn = (this._turn || 0) + 1;
    const casters = this.slots.filter((s, i) => s && i < this.shadowSlots && s.castShadow);
    const alternate = this.key.castShadow && casters.length > 0;
    const lit = casters.length ? casters[(alternate ? this._turn >> 1 : this._turn) % casters.length] : null;
    const pointTurn = !alternate || (this._turn & 1) === 1;

    // apply to the real lights
    const fadeRate = realDt * 5;
    for (let i = 0; i < N; i++) {
      const l = this.lights[i];
      const s = this.slots[i];
      if (!s) {
        l.intensity = 0;
        // freeze unused shadow slots, but only once their shadow map exists: a shadow sampler bound to a
        // never-rendered map is a GL_INVALID_OPERATION (draw calls silently fail → invisible geometry)
        if (l.castShadow) l.shadow.autoUpdate = !l.shadow.map;
        continue;
      }
      if (chosen.has(s)) s._fade = Math.min(1, s._fade + fadeRate);
      let inten = s.intensity * s._fade;
      if (s.flicker > 0) inten *= 1 + s.flicker * flickerNoise(t, s.seed);
      if (s.ttl > 0) { const k = 1 - s.age / s.ttl; inten *= k * k; }
      l.intensity = Math.max(0, inten);
      l.color.copy(s.color);
      l.distance = s.distance;
      l.decay = s.decay;
      l.position.set(s.x, s.abs || s.follow || s.anchor ? s.y : s.y + groundY(s.x, s.z), s.z);   // abs: echte Höhe, sonst über dem Boden
      if (l.castShadow) {
        l.shadow.autoUpdate = !l.shadow.map;
        // neuer Besitzer des Platzes: seine Schattenkarte gilt noch für die alte Stelle
        if (s.castShadow && (l.shadow._src !== s || (s === lit && pointTurn))) { l.shadow.needsUpdate = true; l.shadow._src = s; }
        l.shadow.intensity = s.castShadow ? 1 : 0;   // Licht ohne Schatten auf einem Schattenplatz: keine Reste fremder Schatten
        const cam = l.shadow.camera;
        if (cam.near !== s.shadowNear) { cam.near = s.shadowNear; cam.updateProjectionMatrix(); }
        cam.far = s.distance + 1;
      }
    }

    // key light follows the focus; snap to shadow texels to avoid shimmering
    const key = this.key;
    const sh = key.shadow;
    const ext = this._keyExtent();
    sh.autoUpdate = !sh.map;
    if (!alternate || !pointTurn) sh.needsUpdate = true;
    const texel = (ext * 2) / sh.mapSize.x;
    _v.copy(this.keyDir);
    _right.set(0, 1, 0).cross(_v).normalize();
    _up.copy(_v).cross(_right).normalize();
    const pr = Math.round(this.focus.dot(_right) / texel) * texel;
    const pu = Math.round(this.focus.dot(_up) / texel) * texel;
    const pd = this.focus.dot(_v);
    const snapped = _v.set(0, 0, 0).addScaledVector(_right, pr).addScaledVector(_up, pu).addScaledVector(this.keyDir, pd);
    key.target.position.copy(snapped);
    key.position.copy(snapped).addScaledVector(this.keyDir, 70);
    key.target.updateMatrixWorld();
  }

  /**
   * Halbe Breite des Mondschatten-Ausschnitts: in der Draufsicht nur so weit, wie die Kamera sieht (weniger Schattenwerfer,
   * schärfere Schatten), sonst der volle Wert der Grafikstufe. In 4-m-Stufen, damit die Schatten beim Zoomen nicht flimmern.
   */
  _keyExtent() {
    const cam = this.key.shadow.camera, full = G.quality.preset.shadowExtent, gc = G.cam;
    const topDown = gc && gc.mode === 'follow' && gc.activeView !== 'third' && G.state !== 'menu';
    const wide = Math.max(1, (G.camera?.aspect || 1.78) / 1.78);
    const ext = topDown ? Math.min(full, Math.max(20, Math.ceil((gc.distance * 1.05 * wide) / 4) * 4)) : full;
    if (cam.right !== ext) {
      cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext;
      cam.updateProjectionMatrix();
    }
    return ext;
  }

  /** Debug info. */
  info() {
    return { sources: this.sources.length, pool: this.lights.length, used: this.slots.filter(Boolean).length, shadowSlots: this.shadowSlots };
  }
}
