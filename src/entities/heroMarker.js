// Hero readability inside a crowd (DESIGN §1 "hordes are the norm"): a warm fresnel rim on every hero material and a
// subtle ground ring with a facing tick under the hero. Bone-white ghoul packs swallowed the small grey-and-red
// figure; the rim separates his silhouette from the bodies around him, the ring marks where he stands even when
// he is buried in a pack or a dust cloud.
//   applyHeroRim(material)  idempotent; shared uniforms HERO_RIM.value = (r, g, b, strength), HERO_KNEE (highlight knee)
//   createHeroRing() → Mesh (child of player.group, rotates with the hero)
import * as THREE from 'three';
import { heroStencil } from '../render/heroXray.js';

/** Rim colour (rgb) + strength (w). Strength stays below the bloom threshold so the rim outlines, never glows. */
export const HERO_RIM = { value: new THREE.Vector4(1.0, 0.5, 0.16, 0.62) };
/** Saturation of the hero's lit colour (1 = as authored): the beige / leather starter kit lit by his own warm light had
 *  the same value and hue as the ghouls around him (feel r3); a richer palette separates him without a glow. */
export const HERO_SAT = { value: 1.32 };
const HERO_RIM_POWER = { value: 1.9 };
/** Highlight knee of the hero's lit colour (HDR linear): above it highlights are compressed (max ≈ knee + 0.45). */
export const HERO_KNEE = { value: 0.5 };

/** Add the warm fresnel rim to a hero material (MeshStandard / MeshPhysical). Safe to call more than once. */
export function applyHeroRim(m) {
  if (!m || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) || m.userData.heroRim) return m;
  m.userData.heroRim = true;
  heroStencil(m);   // visible hero pixels mark the stencil: the x-ray silhouette (render/heroXray.js) skips them
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uHeroRim = HERO_RIM;
    sh.uniforms.uHeroRimPow = HERO_RIM_POWER;
    sh.uniforms.uHeroKnee = HERO_KNEE;
    sh.uniforms.uHeroSat = HERO_SAT;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uHeroRim;\nuniform float uHeroRimPow;\nuniform float uHeroKnee;\nuniform float uHeroSat;')
      .replace('#include <opaque_fragment>', `{
		// highlight knee: the carried light sits ~2 m above the helm, so plate tops blew out to pure white and the hero
		// read as one more bone-white body in the pack; compress everything above the knee instead of clipping it
		float heroHl = max( max( outgoingLight.r, outgoingLight.g ), outgoingLight.b );
		if ( heroHl > uHeroKnee ) { float e = heroHl - uHeroKnee; outgoingLight *= ( uHeroKnee + e / ( 1.0 + e * 2.2 ) ) / heroHl; }
		float heroLum = dot( outgoingLight, vec3( 0.299, 0.587, 0.114 ) );
		outgoingLight = max( vec3( 0.0 ), mix( vec3( heroLum ), outgoingLight, uHeroSat ) );
		outgoingLight += heroRimCol;   // the rim rides on top of the knee, so it always reads
	}
	#include <opaque_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	vec3 heroRimCol;
	{
		vec3 heroV = normalize( vViewPosition );
		float heroRim = pow( 1.0 - saturate( dot( heroV, normal ) ), uHeroRimPow );
		// a little stronger on the upper half of the silhouette (reads like a back light from the torches)
		heroRim *= 0.75 + 0.25 * saturate( normal.y * 0.5 + 0.5 );
		heroRimCol = uHeroRim.rgb * ( heroRim * uHeroRim.w );
	}`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|heroRim2';
  m.needsUpdate = true;
  return m;
}

/** Apply the rim to every mesh material under an Object3D. clone: give meshes their own material copies first. */
export function applyHeroRimDeep(obj, clone = false, owned = null) {
  obj.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (clone && !o.userData.heroRimCloned) {
      o.userData.heroRimCloned = true;
      o.material = Array.isArray(o.material) ? o.material.map((x) => x.clone()) : o.material.clone();
      if (owned) for (const x of Array.isArray(o.material) ? o.material : [o.material]) owned.push(x);
    }
    for (const x of Array.isArray(o.material) ? o.material : [o.material]) applyHeroRim(x);
  });
}

let _ringTex = null;
function ringTexture() {
  if (_ringTex) return _ringTex;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const C = S / 2;
  // soft contact shadow: the hero sits IN the scene, and bone-white bodies around him get a dark edge to read against
  let gr = g.createRadialGradient(C, C, 0, C, C, C * 0.72);
  gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // thin warm ring with a soft glow
  gr = g.createRadialGradient(C, C, C * 0.62, C, C, C * 0.98);
  gr.addColorStop(0, 'rgba(255,150,70,0)');
  gr.addColorStop(0.36, 'rgba(255,170,90,0.3)');
  gr.addColorStop(0.5, 'rgba(255,200,125,0.95)');
  gr.addColorStop(0.64, 'rgba(255,200,125,0.95)');
  gr.addColorStop(0.78, 'rgba(255,170,90,0.3)');
  gr.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.fill();
  // facing tick (texture bottom = the hero's forward after the plane is laid flat)
  g.fillStyle = 'rgba(255,205,140,0.85)';
  g.beginPath();
  g.moveTo(C, S - 6); g.lineTo(C - 15, S - 30); g.lineTo(C, S - 23); g.lineTo(C + 15, S - 30); g.closePath(); g.fill();
  _ringTex = new THREE.CanvasTexture(c);
  _ringTex.colorSpace = THREE.SRGBColorSpace;
  _ringTex.anisotropy = 4;
  return _ringTex;
}

/** Ground ring under the hero (add to player.group). */
export function createHeroRing(diameter = 1.9) {
  const mat = new THREE.MeshBasicMaterial({
    map: ringTexture(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.9,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(diameter, diameter), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  mesh.renderOrder = 15;  // over blood decals (2), patches (4), enemy telegraph fills (5) and dust / blood-mist particles (10–14)
  mesh.name = 'heroRing';
  mesh.frustumCulled = false;
  return mesh;
}
