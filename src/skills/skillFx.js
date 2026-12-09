// Skill-specific visuals the generic G.fx kit does not have (one draw call each, pooled, warmed up at boot):
//   chains   Chain Hook: instanced iron links + barbed hook heads between two points (handles, set every frame)
//   anvils   Anvil Drop: a giant lit dark-iron anvil with molten veins that falls, slams, glows and sinks
//   spikes   Earthsplitter: jagged rock spikes that burst out of a fissure and sink back
//   aura     Wrath of Iron: a molten ground sigil that rides under the avatar
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G } from '../core/G.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0);
const _e = new THREE.Euler();

// ---------------------------------------------------------------------------------------------- chains
const LINK_STEP = 0.24;
const MAX_LINKS = 1400;
const MAX_HOOKS = 12;

class Chains {
  init(root) {
    // chunky links: they must read at the 22 m game camera (a real-size chain is a 1-px line there)
    const linkGeo = new THREE.TorusGeometry(0.13, 0.045, 4, 8).scale(1, 1.4, 1);   // ring in XY, long along Y
    const mat = new THREE.MeshStandardMaterial({ color: 0x77736c, metalness: 0.55, roughness: 0.5, emissive: 0x5a2208, emissiveIntensity: 0.5, flatShading: true });
    this.links = new THREE.InstancedMesh(linkGeo, mat, MAX_LINKS);
    this.links.count = 0; this.links.frustumCulled = false; this.links.name = 'skillChains';
    const hookGeo = mergeGeometries([
      new THREE.ConeGeometry(0.16, 0.5, 5).translate(0, 0.25, 0),
      new THREE.ConeGeometry(0.07, 0.34, 4).rotateZ(-2.3).translate(0.13, 0.02, 0),
      new THREE.ConeGeometry(0.07, 0.34, 4).rotateZ(2.3).translate(-0.13, 0.02, 0),
    ]);
    hookGeo.scale(1.6, 1.6, 1.6);
    this.hooks = new THREE.InstancedMesh(hookGeo, new THREE.MeshStandardMaterial({ color: 0x9a948a, metalness: 0.6, roughness: 0.4, emissive: 0xff6a1a, emissiveIntensity: 0.35, flatShading: true }), MAX_HOOKS);
    this.hooks.count = 0; this.hooks.frustumCulled = false;
    root.add(this.links, this.hooks);
    this.live = [];
  }

  /** New chain handle: {set(x1, y1, z1, x2, y2, z2), remove(), alive}. */
  add() {
    const h = { a: new THREE.Vector3(), b: new THREE.Vector3(), alive: true, slack: 0 };
    h.set = (x1, y1, z1, x2, y2, z2) => { h.a.set(x1, y1, z1); h.b.set(x2, y2, z2); };
    h.remove = () => { h.alive = false; };
    this.live.push(h);
    return h;
  }

  update() {
    let n = 0, nh = 0;
    for (let i = this.live.length - 1; i >= 0; i--) if (!this.live[i].alive) this.live.splice(i, 1);
    for (const h of this.live) {
      _d.subVectors(h.b, h.a);
      const len = _d.length();
      if (len < 0.05) continue;
      _d.divideScalar(len);
      _q.setFromUnitVectors(_up, _d);
      const cnt = Math.min(MAX_LINKS - n, Math.ceil(len / LINK_STEP));
      for (let k = 0; k < cnt; k++) {
        const t = (k + 0.5) / cnt;
        _p.copy(h.a).addScaledVector(_d, len * t);
        _p.y -= Math.sin(t * Math.PI) * h.slack;                    // slight sag while slack
        _q2.setFromAxisAngle(_up, (k & 1) ? Math.PI / 2 : 0);
        _m.compose(_p, _q3.copy(_q).multiply(_q2), _s.set(1, 1, 1));
        this.links.setMatrixAt(n++, _m);
      }
      if (nh < MAX_HOOKS) { _m.compose(h.b, _q, _s.set(1.15, 1.15, 1.15)); this.hooks.setMatrixAt(nh++, _m); }
    }
    this.links.count = n; this.hooks.count = nh;
    if (n) this.links.instanceMatrix.needsUpdate = true;
    if (nh) this.hooks.instanceMatrix.needsUpdate = true;
  }

  clear() { this.live.length = 0; this.links.count = 0; this.hooks.count = 0; }
}

// ---------------------------------------------------------------------------------------------- anvils
// A LIT dark hammered-iron anvil (MeshStandard: the moon, the hero's light and the impact flash shade it like the rest of
// the scene, it casts a falling shadow on Medium+), bevelled blocks, molten orange veins and a white-hot foot. The old
// unlit additive look washed to pale blue-grey boxes under its own impact flash. It falls opaque, slams, glows white-hot
// orange and SINKS into its crack while cooling — no translucent slab lingering over the corpses.
const ANVIL_HOT = new THREE.Color(1.0, 0.36, 0.07);
function anvilMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x45403b, metalness: 0.4, roughness: 0.5 });   // no env map: high metalness reads black
  const u = { uHeat: { value: 0.3 }, uHot: { value: ANVIL_HOT.clone() } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHeat = u.uHeat; sh.uniforms.uHot = u.uHot;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAnvP;\nvarying vec3 vAnvN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvAnvP = position;\n\tvAnvN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uHeat; uniform vec3 uHot; varying vec3 vAnvP; varying vec3 vAnvN;
float anvHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float anvNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(anvHash(i), anvHash(i + vec3(1,0,0)), f.x), mix(anvHash(i + vec3(0,1,0)), anvHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(anvHash(i + vec3(0,0,1)), anvHash(i + vec3(1,0,1)), f.x), mix(anvHash(i + vec3(0,1,1)), anvHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
	// polished working face + horn top: worn bright steel, so the anvil's silhouette (face + tapering horn + heel) reads
	// from the iso camera instead of a dark loaf (feel r3)
	float anvTop = smoothstep(0.55, 0.9, vAnvN.y) * step(1.9, vAnvP.y);
	diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.42, 0.4), anvTop * 0.8);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	float anvHam = anvNoise(vAnvP * 14.0);                      // hammered surface: patchy roughness / darker dents
	roughnessFactor = clamp(roughnessFactor * (0.7 + 0.6 * anvHam), 0.15, 1.0);
	roughnessFactor = mix(roughnessFactor, 0.36, anvTop);
	diffuseColor.rgb *= 0.8 + 0.35 * anvHam;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	{
		float anvUnder = 1.0 - smoothstep(0.0, 0.42, vAnvP.y);    // the foot (anvil-local metres before scale)
		float anvN = anvNoise(vAnvP * 6.5 + vec3(0.0, 0.0, 1.7)) * 0.7 + anvNoise(vAnvP * 13.0) * 0.3;
		float anvVein = (1.0 - smoothstep(0.0, 0.022, abs(anvN - 0.5)))   // thin molten cracks …
			* (0.35 + 0.65 * (1.0 - smoothstep(0.1, 0.9, vAnvP.y)));        // … mostly low on the body, near the hot foot
		vec3 anvV = normalize(vViewPosition);
		float anvRim = pow(1.0 - saturate(abs(dot(normal, anvV))), 3.0);
		float h = uHeat;
		totalEmissiveRadiance += uHot * (anvUnder * (0.3 + 2.4 * h) + anvVein * (0.1 + 1.6 * h * h) + anvRim * 0.3 * h);
	}`);
  };
  m.customProgramCacheKey = () => 'ashfallAnvil2';
  return m;
}

class Anvils {
  init(root) {
    const s = 1.55;
    const ni = (g) => (g.index ? g.toNonIndexed() : g);   // RoundedBoxGeometry is already non-indexed (three warns otherwise)
    const box = (w, h, d, r, x, y) => ni(new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, 0));
    const parts = [
      box(1.5, 0.32, 0.95, 0.06, 0, 0.16),                                     // foot
      box(0.75, 0.55, 0.62, 0.05, 0, 0.6),                                     // waist
      box(2.0, 0.5, 0.95, 0.08, -0.1, 1.1),                                    // face
      new THREE.ConeGeometry(0.42, 1.15, 10).rotateZ(Math.PI / 2).translate(1.45, 1.12, 0).scale(1, 0.85, 1).toNonIndexed(), // horn
      box(0.42, 0.42, 0.95, 0.05, -1.25, 1.06),                                // heel
    ];
    for (const g of parts) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
    this.geo = mergeGeometries(parts).scale(s, s, s);
    this.items = [];
    this.root = root;
  }

  _mesh() {
    let it = this.items.find((x) => !x.active);
    if (!it) {
      const mesh = new THREE.Mesh(this.geo, anvilMaterial());
      mesh.frustumCulled = false;
      mesh.castShadow = true;      // the falling anvil's shadow grows on the target: anticipation (Medium+)
      it = { mesh, active: false };
      this.items.push(it);
    }
    return it;
  }

  /** Drop an anvil on (x, z): falls from `height` for `delay` s (accelerating), then onImpact(), embeds and sinks. */
  drop(x, z, { height = 15, delay = 0.7, rot = Math.random() * Math.PI, onImpact } = {}) {
    const it = this._mesh();
    Object.assign(it, { active: true, x, z, h: height, delay, t: 0, rot, onImpact, impacted: false });
    it.mesh.position.set(x, height, z);
    it.mesh.rotation.set(0.15, rot, 0.08);
    it.mesh.scale.setScalar(0.55);
    it.mesh.material.userData.u.uHeat.value = 0.3;
    this.root.add(it.mesh);
    return it;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.active) continue;
      it.t += dt;
      const u = it.mesh.material.userData.u;
      if (!it.impacted) {
        const k = Math.min(1, it.t / it.delay);
        it.mesh.position.y = it.h * (1 - k * k * k);                     // accelerating fall
        it.mesh.scale.setScalar(Math.min(1, 0.55 + k * 1.5));
        it.mesh.rotation.x = 0.15 * (1 - k); it.mesh.rotation.z = 0.08 * (1 - k);
        u.uHeat.value = 0.3 + 0.25 * k;                                  // heats up as it falls (orange, never blue-white)
        if (k >= 1) {
          it.impacted = true; it.t2 = 0;
          try { it.onImpact?.(); } catch (e) { console.error('[skills] anvil impact', e); }
        }
      } else {
        it.t2 += dt;
        const e = it.t2;
        // slam: embeds 0.35 m with a tiny squash, holds white-hot for a beat, then sinks into its crack while cooling
        const sink = e < 0.28 ? 0.35 + e * 0.4 : 0.46 + Math.pow((e - 0.28) / 0.42, 2) * 2.9;
        it.mesh.position.y = -sink;
        it.mesh.scale.set(1 + Math.max(0, 0.1 - e * 0.5), 1 - Math.max(0, 0.08 - e * 0.4), 1 + Math.max(0, 0.1 - e * 0.5));
        u.uHeat.value = Math.max(0, 1 - e * 1.6);
        if (e > 0.7) { it.active = false; this.root.remove(it.mesh); }
      }
    }
  }

  clear() { for (const it of this.items) { it.active = false; this.root.remove(it.mesh); } }
}

// ---------------------------------------------------------------------------------------------- rock spikes
const MAX_SPIKES = 240;
class Spikes {
  init(root) {
    // a jagged, slightly bent shard of rock (7 facets × 4 rings, every ring jittered, the tip leaning) with a scorched
    // dark base fading to grey stone at the tip — a flat-shaded 4–5-sided pyramid read as a placeholder (feel r3)
    const g = new THREE.ConeGeometry(0.36, 1.5, 7, 4).translate(0, 0.75, 0);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cBase = new THREE.Color(0x231d1a), cTip = new THREE.Color(0x77726a), cMid = new THREE.Color(0x4a4641), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const h = y / 1.5;
      const ang = Math.atan2(z, x);
      // deterministic per-vertex jitter by angle + ring (seams share positions, so the surface stays closed)
      const ring = Math.round(h * 4);
      const jr = 0.78 + 0.44 * (0.5 + 0.5 * Math.sin(ang * 3.0 + ring * 1.7) * Math.cos(ang * 5.0 - ring * 0.9));
      const lean = h * h * 0.16;
      pos.setXYZ(i, x * jr + lean, y * (0.96 + 0.08 * Math.sin(ang * 2 + ring)), z * jr + lean * 0.4);
      c.copy(h < 0.45 ? cBase : cMid).lerp(h < 0.45 ? cMid : cTip, h < 0.45 ? h / 0.45 : (h - 0.45) / 0.55);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    // dark rock (it read salmon-pink under the eruption light with the old pale tone + orange emissive)
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0.02, flatShading: true, emissive: 0xff5a14, emissiveIntensity: 0.04 }), MAX_SPIKES);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true;
    root.add(this.mesh);
    this.items = [];
  }

  /** Burst `n` spikes around (x, z) within `r` m. opts: {height, delay, hold}. */
  burst(x, z, { n = 3, r = 0.8, height = 1.2, delay = 0, hold = 0.28 } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.items.length >= MAX_SPIKES) this.items.shift();
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
      this.items.push({
        x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, h: height * (0.6 + Math.random() * 0.6), t: -delay - Math.random() * 0.06, hold,
        rx: (Math.random() - 0.5) * 0.7, rz: (Math.random() - 0.5) * 0.7, ry: Math.random() * 6.28, w: 0.7 + Math.random() * 0.6,
      });
    }
  }

  update(dt) {
    let n = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const s = this.items[i];
      s.t += dt;
      if (s.t > 0.12 + s.hold + 0.35) { this.items.splice(i, 1); continue; }
    }
    for (const s of this.items) {
      if (s.t < 0) continue;
      let k;
      if (s.t < 0.1) k = s.t / 0.1;                         // shoot up
      else if (s.t < 0.1 + s.hold) k = 1;
      else k = Math.max(0, 1 - (s.t - 0.1 - s.hold) / 0.35); // sink
      const y = -s.h * 1.05 * (1 - k);
      _e.set(s.rx, s.ry, s.rz);
      _q.setFromEuler(_e);
      _m.compose(_p.set(s.x, y, s.z), _q, _s.set(s.w, s.h / 1.5 * 1.2, s.w));
      this.mesh.setMatrixAt(n++, _m);
    }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() { this.items.length = 0; this.mesh.count = 0; }
}

// ---------------------------------------------------------------------------------------------- avatar aura
const AURA_FRAG = /* glsl */`
  uniform vec3 uColor; uniform float uAlpha, uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float a = atan(p.y, p.x);
    float ring = exp(-pow((d - 0.82) * 14.0, 2.0)) + 0.6 * exp(-pow((d - 0.55) * 22.0, 2.0));
    float runes = step(0.55, fract(a * 3.8197 + uTime * 0.25)) * exp(-pow((d - 0.69) * 30.0, 2.0));
    float spokes = pow(abs(sin(a * 6.0 - uTime * 1.5)), 18.0) * smoothstep(0.82, 0.3, d) * smoothstep(0.15, 0.4, d) * 0.5;
    float pulse = 0.75 + 0.25 * sin(uTime * 5.0);
    float v = (ring + runes * 0.8 + spokes) * pulse;
    gl_FragColor = vec4(uColor * v * uAlpha, 0.0);
  }`;

class Aura {
  init(root) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(1.0, 0.42, 0.1).multiplyScalar(1.3) }, uAlpha: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: AURA_FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.mat.blendSrcAlpha = THREE.ZeroFactor; this.mat.blendDstAlpha = THREE.OneFactor;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), this.mat);
    this.mesh.renderOrder = 5; this.mesh.frustumCulled = false; this.mesh.visible = false;
    root.add(this.mesh);
    this.target = 0; this.follow = null;
  }

  set(on, follow) { this.target = on ? 1 : 0; if (follow) this.follow = follow; if (on) this.mesh.visible = true; }

  update(dt, realDt) {
    const u = this.mat.uniforms;
    u.uTime.value += realDt;
    u.uAlpha.value += (this.target - u.uAlpha.value) * Math.min(1, realDt * 5);
    if (this.follow) this.mesh.position.set(this.follow.pos.x, 0.06, this.follow.pos.z);
    if (this.target === 0 && u.uAlpha.value < 0.01) this.mesh.visible = false;
  }

  clear() { this.target = 0; this.mat.uniforms.uAlpha.value = 0; this.mesh.visible = false; }
}

// ---------------------------------------------------------------------------------------------- facade
export class SkillFx {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'skillFx';
    this.chains = new Chains();
    this.anvils = new Anvils();
    this.spikes = new Spikes();
    this.aura = new Aura();
  }

  init() {
    G.scene.add(this.root);
    this.chains.init(this.root);
    this.anvils.init(this.root);
    this.spikes.init(this.root);
    this.aura.init(this.root);
  }

  update(dt, realDt) {
    this.chains.update();
    this.anvils.update(dt);
    this.spikes.update(dt);
    this.aura.update(dt, realDt);
  }

  clear() { this.chains.clear(); this.anvils.clear(); this.spikes.clear(); this.aura.clear(); }

  /** Compile every skill shader before the first cast (no first-use hitch): one of everything below the ground. */
  async warmup() {
    const r = G.renderer, cam = G.camera;
    if (!r || !cam || this._warm) return;
    this._warm = true;
    const c = this.chains.add(); c.set(0, -40, 0, 0.5, -40, 0);
    const an = this.anvils.drop(0, 0, { height: -40, delay: 999 });
    this.spikes.items.push({ x: 0, z: 0, h: 1, t: 0.2, hold: 1, rx: 0, rz: 0, ry: 0, w: 1 });
    this.aura.mesh.visible = true;
    this.update(0, 0);
    an.mesh.position.y = -40;
    try { if (r.compileAsync) await r.compileAsync(this.root, cam, G.scene); else r.compile(this.root, cam, G.scene); } catch (e) { /* optimisation only */ }
    c.remove(); an.active = false; this.root.remove(an.mesh);
    this.spikes.clear();
    this.aura.mesh.visible = false;
    this.update(0, 0);
  }
}
