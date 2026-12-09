// Rift visuals: the rift obelisk (Emberwatch entry point) and the violet rift portal (exit home). Procedural, cheap
// (a handful of meshes), disposed with the area group they are added to (no shared resources).
import * as THREE from 'three';
import { G } from '../core/G.js';

const VIOLET = 0x9a66ff;

/** Swirling portal disc material (animated through uniforms.t). */
function portalMaterial(color = VIOLET) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, color: { value: new THREE.Color(color) }, k: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; uniform vec3 color; uniform float k; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
        float a = atan(p.y, p.x);
        float sw = sin(a * 5.0 + r * 9.0 - t * 3.2) * 0.5 + 0.5;
        float sw2 = sin(a * 3.0 - r * 14.0 + t * 2.1) * 0.5 + 0.5;
        float core = smoothstep(1.0, 0.0, r);
        float rim = smoothstep(0.75, 0.98, r) * smoothstep(1.0, 0.96, r);
        float v = (core * (0.35 + 0.65 * sw * sw2) + rim * 1.6) * k;
        gl_FragColor = vec4(color * v * 1.6 + vec3(1.0, 0.9, 1.0) * pow(core, 6.0) * 0.6 * k, clamp(v, 0.0, 1.0));
      }`,
  });
}

/**
 * The exit portal: an upright swirling disc in a stone-and-ember ring, a violet light and a loop sound.
 * Returns {group, x, z, update(dt), dispose()}.
 */
export function createPortal(parent, x, z, opts = {}) {
  const g = new THREE.Group();
  g.name = 'riftPortal';
  g.position.set(x, 0, z);
  g.rotation.y = opts.rot ?? Math.PI / 4;   // face the camera (which looks from +X/+Z)
  // the doorway leans back toward the camera (which looks down at ~52°) and is a tall oval
  const face = new THREE.Group();
  face.position.y = 1.85;
  face.rotation.x = -0.5;
  face.scale.set(1, 1.3, 1);
  g.add(face);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), portalMaterial(opts.color));
  face.add(disc);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x241a30, roughness: 0.6, emissive: new THREE.Color(opts.color || VIOLET), emissiveIntensity: 0.9 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 8, 40), ringMat);
  face.add(ring);
  // a glowing rune ring on the floor (flat, additive: a solid plinth caught the portal light and read as a drum)
  const baseMat = new THREE.MeshBasicMaterial({ color: opts.color || VIOLET, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const base = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 40), baseMat);
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.03;
  g.add(base);
  g.scale.setScalar(0.85);
  parent.add(g);
  const light = G.lights?.add({ x, y: 2, z, color: opts.color || VIOLET, intensity: 40, distance: 12, flicker: 0.1, priority: 5 });
  G.fx?.lightFlash?.(x, 2, z, opts.color || VIOLET, 30, 10, 0.5);
  G.fx?.burst?.('beam_sparkle', x, 1.5, z, { count: 18, color: opts.color || VIOLET });
  G.audio?.play?.('portal_open', { x, z });
  let loop = null;
  try { loop = G.audio?.play?.('portal_loop', { x, z, loop: true }) || null; } catch (e) { loop = null; }
  let t = 0, grow = 0;
  return {
    group: g, x, z,
    update(dt) {
      t += dt; grow = Math.min(1, grow + dt * 1.8);
      disc.material.uniforms.t.value = t;
      disc.material.uniforms.k.value = grow;
      const s = 0.2 + 0.8 * grow;
      disc.scale.setScalar(s); ring.scale.setScalar(s);
      ring.rotation.z = t * 0.4;
    },
    dispose() {
      light?.remove?.();
      try { loop?.stop?.(0.2); } catch (e) { /* ignore */ }
      parent.remove(g);
      disc.geometry.dispose(); disc.material.dispose(); ring.geometry.dispose(); ringMat.dispose(); base.geometry.dispose(); baseMat.dispose();
    },
  };
}

/**
 * The rift obelisk: a tall black stone shard bound in iron bands, violet runes and a hovering crystal. Placed in
 * Emberwatch (G.rift.placeObelisk / exported placeRiftObelisk). Returns {group, x, z, update(dt), dispose()}.
 */
export function createObelisk(parent, x, z, opts = {}) {
  const g = new THREE.Group();
  g.name = 'riftObelisk';
  g.position.set(x, 0, z);
  g.rotation.y = opts.rot ?? 0;
  const stone = new THREE.MeshStandardMaterial({ color: 0x6a6478, roughness: 0.7, metalness: 0.05, emissive: new THREE.Color(0x24183a), emissiveIntensity: 0.6 });
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x16121c, roughness: 0.3, metalness: 0.35 });
  const rune = new THREE.MeshStandardMaterial({ color: 0x1a1024, emissive: new THREE.Color(VIOLET), emissiveIntensity: 2.6, roughness: 0.4 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.5, metalness: 0.7 });
  // stepped plinth
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 2.6), stone); p1.position.y = 0.175;
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 1.9), stone); p2.position.y = 0.5;
  // the shard: a tapered 4-sided column
  const shardGeo = new THREE.CylinderGeometry(0.28, 0.62, 4.6, 4, 1);
  shardGeo.rotateY(Math.PI / 4);
  const shard = new THREE.Mesh(shardGeo, shardMat); shard.position.y = 0.65 + 2.3;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28 * 1.414, 0.7, 4), shardMat); tip.rotation.y = Math.PI / 4; tip.position.y = 0.65 + 4.6 + 0.35;
  // rune strips on the four faces + iron bands
  const runes = [];
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.8, 0.04), rune);
    const r = 0.47;
    strip.position.set(Math.sin(a) * r, 2.4, Math.cos(a) * r);
    strip.rotation.y = a;
    strip.rotation.x = -0.075 * 1;
    runes.push(strip);
  }
  const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 4), iron); band1.rotation.x = Math.PI / 2; band1.rotation.z = Math.PI / 4; band1.position.y = 1.1;
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 4), iron); band2.rotation.x = Math.PI / 2; band2.rotation.z = Math.PI / 4; band2.position.y = 4.0;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), rune); crystal.scale.set(0.8, 1.5, 0.8); crystal.position.y = 6.6;
  for (const m of [p1, p2, shard, tip, band1, band2]) { m.castShadow = true; m.receiveShadow = true; }
  // a slow violet rune circle on the flagstones around the plinth
  const glowMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.05, 48), glowMat);
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04;
  g.add(p1, p2, shard, tip, band1, band2, crystal, glow, ...runes);
  parent.add(g);
  const light = G.lights?.add({ x, y: 4.5, z, color: VIOLET, intensity: 44, distance: 13, flicker: 0.08, priority: 4 });
  let t = 0;
  return {
    group: g, x, z, radius: 1.4,
    update(dt) {
      t += dt;
      crystal.position.y = 6.6 + Math.sin(t * 1.3) * 0.18;
      crystal.rotation.y = t * 0.8;
      rune.emissiveIntensity = 2.2 + Math.sin(t * 2.1) * 0.6;
      glowMat.opacity = 0.35 + 0.15 * Math.sin(t * 1.4);
    },
    dispose() {
      light?.remove?.();
      parent.remove(g);
      g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      stone.dispose(); rune.dispose(); iron.dispose(); shardMat.dispose(); glowMat.dispose();
    },
  };
}
