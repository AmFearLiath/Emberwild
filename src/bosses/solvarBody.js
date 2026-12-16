// Leib des Bosses Solvar, der Schwellenrichter (src/bosses/solvar.js):
// Oberster Kristallschmied Uldruns, seit dem Großen Bruch an das Herz der Stillen Station gebunden.
// Modell: assets/models/rigs/solvar.glb (tools/sculpt_solvar.py) – 13 einzeln artikulierte Teile,
// dynamischer 3-Phasen-Resonanz-Shader (Siegel-Gold → Glut-Bernstein → Überladenes Kristall-Cyan),
// 3 monumentale Astrolabium-Siegelringe, schwebendes Kristallherz, 4,9 m Siegelklinge & 6 schwebende Richtsplitter.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { FX_UNIFORMS, NOISE_GLSL } from '../render/fx/common.js';

export const SOLVAR_GLB = 'assets/models/rigs/solvar.glb';
export const SEAL_GOLD   = 0xffc458; // Phase 1: Siegel-Gold
export const SEAL_EMBER  = 0xff6822; // Phase 2: Glut-Bernstein
export const SEAL_CYAN   = 0x4ef2f0; // Phase 3: Überladenes Kristall-Cyan

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const UP = V3(0, 1, 0);

// ============================================================================
// CUSTOM GLSL SHADER (Basalt, brüniertes Messing, Alabaster & leuchtende Adern)
// ============================================================================
export const solvarUniforms = () => ({
  uT: FX_UNIFORMS.uTime,
  uGlow: { value: new THREE.Color(SEAL_GOLD) },
  uGlowK: { value: 1.0 },
  uOverload: { value: 0.0 },
  uFlash: { value: new THREE.Color(0) },
});

export function solvarMaterial(U) {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.25,
  });
  m.name = 'solvarArmor';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocalP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocalP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLocalP;
        uniform float uT, uGlowK, uOverload;
        uniform vec3 uGlow, uFlash;
        ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sVein = clamp(vColor.a, 0.0, 1.0);
        float sBrass = smoothstep(0.42, 0.68, vColor.r - vColor.b * 0.85) * (1.0 - sVein);
        float sStone = 1.0 - max(sVein, sBrass);
        float sGrain = fxFbm(vLocalP.xy * 5.5 + vLocalP.z * 4.5);
        diffuseColor.rgb *= mix(0.86 + sGrain * 0.28, 1.0, sVein);
        diffuseColor.rgb = mix(diffuseColor.rgb, uGlow * 0.92 + vec3(0.22), sVein * 0.72);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.60, 0.26, sBrass), 0.14, sVein);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(mix(0.18, 0.82, sBrass), 0.12, sVein);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float sRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.8);
        float sWave = 0.78 + 0.22 * sin(uT * (2.6 + uOverload * 3.0) - vLocalP.y * 2.4 + vLocalP.x * 1.5);
        float sCrackle = smoothstep(0.68, 0.92, fxFbm(vLocalP.xy * 7.0 + vec2(0.0, -uT * 1.2))) * uOverload * sStone;
        totalEmissiveRadiance += uGlow * (sVein * sVein * (1.35 + uOverload * 0.95) * sWave + sCrackle * 0.85) * uGlowK
          + uGlow * sRim * (0.24 + uOverload * 0.36) * uGlowK + uFlash;`)
      .replace('#include <opaque_fragment>', `
        float sMax = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        outgoingLight *= 1.0 / (1.0 + max(0.0, sMax - 1.15) * 0.45);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'solvarArmorV1';
  return m;
}

/** Spiegelt eine Geometrie sauber an der X-Achse (mit korrekter Windung, damit kein Backface-Cull entsteht). */
function mirrorGeoX(src) {
  const g = src.clone();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, -p.getX(i));
    if (n) n.setX(i, -n.getX(i));
  }
  const ix = g.index;
  if (ix) {
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i + 1);
      ix.setX(i + 1, ix.getX(i + 2));
      ix.setX(i + 2, a);
    }
  }
  g.computeBoundingSphere();
  return g;
}

// ============================================================================
// SCHWEBENDE RICHTSPLITTER (6x InstancedMesh – Flügel & Kampfprojektile)
// ============================================================================
export const SHARD_COUNT = 6;

class ShardUnit {
  constructor(i) {
    this.i = i;
    this.side = i % 2 === 0 ? 1 : -1;
    this.rank = Math.floor(i / 2); // 0 = oben, 1 = mitte, 2 = unten
    this.pos = V3();
    this.vel = V3();
    this.want = V3();
    this.dir = V3(0, 1, 0);
    this.wantDir = V3(0, 1, 0);
    this.scale = 1.0 - this.rank * 0.1;
    this.busy = false;
    this.stiff = 7.5;
    this.ph = i * 1.15;
  }
  aim(x, y, z, dx, dy, dz) {
    this.want.set(x, y, z);
    this.wantDir.set(dx, dy, dz).normalize();
    return this;
  }
  snap() {
    this.pos.copy(this.want);
    this.dir.copy(this.wantDir);
    this.vel.set(0, 0, 0);
  }
  step(dt) {
    const k = this.stiff * this.stiff;
    const sub = Math.max(1, Math.ceil(dt * 60));
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      this.vel.x += ((this.want.x - this.pos.x) * k - 2 * this.stiff * 0.88 * this.vel.x) * h;
      this.vel.y += ((this.want.y - this.pos.y) * k - 2 * this.stiff * 0.88 * this.vel.y) * h;
      this.vel.z += ((this.want.z - this.pos.z) * k - 2 * this.stiff * 0.88 * this.vel.z) * h;
      this.pos.addScaledVector(this.vel, h);
    }
    this.dir.lerp(this.wantDir, 1 - Math.exp(-dt * 11)).normalize();
  }
}

// ============================================================================
// SOLVAR BODY (Komplett artikuliertes 3D-Rig + 3 Ringe + 6 Splitter + Strahl)
// ============================================================================
export class SolvarBody {
  static async load() {
    const gltf = await G.assets.loadGLB(SOLVAR_GLB);
    const geo = {};
    gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
    return new SolvarBody(geo);
  }

  constructor(geo) {
    this.geo = geo;
    this.group = new THREE.Group();
    this.group.name = 'solvar';

    this.U = solvarUniforms();
    this.mat = solvarMaterial(this.U);
    this.mats = [this.mat];
    this._ownedGeos = [];

    const makeMesh = (g, parent, name) => {
      const m = new THREE.Mesh(g, this.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.name = `solvar_${name}`;
      parent.add(m);
      return m;
    };

    // Gespiegelte rechte Schulter-/Arm-/Bein-Geometrien für perfekte Symmetrie
    const geoPauldronR = mirrorGeoX(geo.pauldron);
    const geoUpperR    = mirrorGeoX(geo.upperarm);
    const geoForeR     = mirrorGeoX(geo.forearm);
    const geoLegR      = mirrorGeoX(geo.leg);
    this._ownedGeos.push(geoPauldronR, geoUpperR, geoForeR, geoLegR);

    // Haupt-Wurzel (bewegt sich an pos.x, pos.z und yaw)
    this.rigRoot = new THREE.Group();
    this.group.add(this.rigRoot);

    // Hüfte & Waffenrock (Höhe ~2.18 m über Boden)
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 2.24, 0);
    this.rigRoot.add(this.pelvis);
    makeMesh(geo.skirt, this.pelvis, 'skirt');

    // Beine (L = +X, R = -X)
    this.legL = new THREE.Group(); this.legL.position.set(0.32, -0.04, 0); this.pelvis.add(this.legL); makeMesh(geo.leg, this.legL, 'legL');
    this.legR = new THREE.Group(); this.legR.position.set(-0.32, -0.04, 0); this.pelvis.add(this.legR); makeMesh(geoLegR, this.legR, 'legR');

    // Torso (über der Hüfte)
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.96, 0);
    this.pelvis.add(this.torso);
    makeMesh(geo.torso, this.torso, 'torso');

    // Schwebendes Kristallherz im offenen Brust-Reliquiar
    this.heart = new THREE.Group();
    this.heart.position.set(0, 0.12, 0.35);
    this.torso.add(this.heart);
    makeMesh(geo.heart, this.heart, 'heart');

    // Kopf & 7-Strahlen-Siegelkrone
    this.head = new THREE.Group();
    this.head.position.set(0, 0.92, 0.02);
    this.torso.add(this.head);
    makeMesh(geo.head, this.head, 'head');

    // Schulterpanzer
    this.pauldronL = new THREE.Group(); this.pauldronL.position.set(0.76, 0.56, 0); this.torso.add(this.pauldronL); makeMesh(geo.pauldron, this.pauldronL, 'pauldronL');
    this.pauldronR = new THREE.Group(); this.pauldronR.position.set(-0.76, 0.56, 0); this.torso.add(this.pauldronR); makeMesh(geoPauldronR, this.pauldronR, 'pauldronR');

    // Linker Arm (+X: Schild-/Zauberhand für Splitter & Siegel)
    this.armL = new THREE.Group(); this.armL.position.set(0.88, 0.44, 0); this.torso.add(this.armL); makeMesh(geo.upperarm, this.armL, 'upperL');
    this.foreL = new THREE.Group(); this.foreL.position.set(0, -1.14, 0); this.armL.add(this.foreL); makeMesh(geo.forearm, this.foreL, 'foreL');

    // Rechter Arm (-X: Waffenhand mit 4,9 m Resonanz-Siegelklinge!)
    this.armR = new THREE.Group(); this.armR.position.set(-0.88, 0.44, 0); this.torso.add(this.armR); makeMesh(geoUpperR, this.armR, 'upperR');
    this.foreR = new THREE.Group(); this.foreR.position.set(0, -1.14, 0); this.armR.add(this.foreR); makeMesh(geoForeR, this.foreR, 'foreR');

    // Siegelklinge (Hellebarde) in der rechten Hand
    this.halberdPivot = new THREE.Group();
    this.halberdPivot.position.set(0, -1.18, 0.06);
    this.foreR.add(this.halberdPivot);
    makeMesh(geo.halberd, this.halberdPivot, 'halberd');

    // Drei monumentale Astrolabium-Siegelringe am Rücken
    this.ringsRoot = new THREE.Group();
    this.ringsRoot.position.set(0, 0.28, -0.68);
    this.torso.add(this.ringsRoot);
    this.ringOuter = makeMesh(geo.ring_outer, this.ringsRoot, 'ringOuter');
    this.ringMid   = makeMesh(geo.ring_mid,   this.ringsRoot, 'ringMid');
    this.ringInner = makeMesh(geo.ring_inner, this.ringsRoot, 'ringInner');

    // 6 schwebende Kristall-Klingen (InstancedMesh im Welt-Raum der Gruppe)
    this.shards = Array.from({ length: SHARD_COUNT }, (_, i) => new ShardUnit(i));
    this.shardMesh = new THREE.InstancedMesh(geo.shard, this.mat, SHARD_COUNT);
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardMesh.castShadow = true;
    this.shardMesh.frustumCulled = false;
    this.shardMesh.name = 'solvar_shards';
    this.group.add(this.shardMesh);

    // Prismen-Energiestrahl aus dem Brust-Kristallherz (Phase 3 & Showcase)
    const beamGeo = new THREE.CylinderGeometry(0.16, 0.36, 1.0, 12, 1, true);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(Math.PI * 0.5);
    this._ownedGeos.push(beamGeo);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: SEAL_CYAN,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamMesh.visible = false;
    this.beamMesh.frustumCulled = false;
    this.heart.add(this.beamMesh);

    // Zustand & Animations-Parameter
    this.pos = V3();
    this.yaw = 0;
    this.look = V3(0, 2.5, 10);
    this._look = V3(0, 2.5, 10);
    this.t = Math.random() * 8;
    this.phase = 1;
    this.glowColor = new THREE.Color(SEAL_GOLD);
    this.overloadTo = 0;
    this.hoverLift = 0.25;
    this.hoverLiftTo = 0.25;
    this.ringSpeed = 1.0;
    this.ringTilt = 0.0;
    this.ringTiltTo = 0.0;
    this.kneel = 0;
    this.kneelTo = 0;
    this.dead = false;
    this.beamPower = 0;
    this.beamLength = 15;

    // Ziel-Gelenkwinkel (werden glatt interpoliert!)
    this.pose = {
      torsoX: 0, torsoY: 0, torsoZ: 0,
      armRX: -0.25, armRY: 0.15, armRZ: -0.28,
      foreRX: -0.52,
      armLX: -0.18, armLY: -0.12, armLZ: 0.30,
      foreLX: -0.42,
      halbX: 1.05, halbY: 0.0, halbZ: 0.12,
      legStride: 0,
    };
    this._cur = { ...this.pose };
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._v = V3();
    this._s = V3();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
  }

  /** Örtlicher Punkt relativ zu Solvar (f = vorn, s = links/+X, y = Höhe) → Weltpunkt. */
  at(f, s, y, out = V3()) {
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    return out.set(this.pos.x + S * f + C * s, y, this.pos.z + C * f - S * s);
  }

  /** Position der Klingenspitze in Weltkoordinaten (für FX-Trails & Einschläge). */
  halberdTip(out = V3()) {
    this.group.updateMatrixWorld(true);
    return out.set(0, 3.1, 0.35).applyMatrix4(this.halberdPivot.matrixWorld);
  }

  /** Position des Brust-Kristallherzens in Weltkoordinaten. */
  heartWorld(out = V3()) {
    this.group.updateMatrixWorld(true);
    return out.set(0, 0, 0).applyMatrix4(this.heart.matrixWorld);
  }

  setPhase(p) {
    this.phase = p;
    if (p === 1) {
      this.glowColor.setHex(SEAL_GOLD);
      this.overloadTo = 0.0;
      this.ringTiltTo = 0.0;
    } else if (p === 2) {
      this.glowColor.setHex(SEAL_EMBER);
      this.overloadTo = 0.45;
      this.ringTiltTo = 0.28;
    } else {
      this.glowColor.setHex(SEAL_CYAN);
      this.overloadTo = 1.0;
      this.ringTiltTo = 0.65;
    }
  }

  place(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.yaw = yaw;
    this.rigRoot.position.set(x, 0, z);
    this.rigRoot.rotation.y = yaw;
    for (const sh of this.shards) {
      this.restShard(sh);
      sh.snap();
    }
  }

  /** Ruhehaltung der 6 Richtsplitter: majestätischer Klingen-Flügelfächer hinter seinen Schultern. */
  restShard(sh) {
    const t = this.t;
    const spreadX = (1.65 + sh.rank * 0.62) * sh.side;
    const heightY = 4.55 - sh.rank * 0.72 + Math.sin(t * 1.8 + sh.ph) * 0.14;
    const backF   = -0.55 - sh.rank * 0.18;
    const p = this.at(backF, spreadX, heightY, this._v);
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw);
    const tiltOut = (0.38 + sh.rank * 0.24) * sh.side;
    const dx = C * tiltOut + S * 0.12;
    const dy = 0.92;
    const dz = -S * tiltOut + C * 0.12;
    sh.aim(p.x, p.y, p.z, dx, dy, dz);
    sh.stiff = 7.0;
  }

  /** Setzt eine der Kampf- oder Ruheposen (u = 0..1 Fortschritt innerhalb des Angriffs). */
  applyCombatPose(kind, u = 0) {
    const P = this.pose;
    const s = Math.sin(u * Math.PI);
    if (kind === 'idle') {
      Object.assign(P, {
        torsoX: 0.04, torsoY: 0, torsoZ: 0,
        armRX: -0.26, armRY: 0.12, armRZ: -0.26, foreRX: -0.52,
        armLX: -0.16, armLY: -0.12, armLZ: 0.28, foreLX: -0.44,
        halbX: 1.08, halbY: 0.0, halbZ: 0.14,
      });
      this.hoverLiftTo = 0.25;
      this.beamPower = 0;
    } else if (kind === 'sweep') {
      // Ausholen (u 0..0.38) -> gewaltiger horizontaler Hellebarden-Schwung (u 0.38..0.78) -> Ausschwingen
      const sw = u < 0.38 ? lerp(0, -1.35, u / 0.38) : u < 0.78 ? lerp(-1.35, 1.45, (u - 0.38) / 0.4) : lerp(1.45, 0.15, (u - 0.78) / 0.22);
      Object.assign(P, {
        torsoX: 0.18 * s, torsoY: sw * 0.55, torsoZ: -sw * 0.08,
        armRX: -1.15, armRY: sw * 0.95, armRZ: -0.65, foreRX: -0.25,
        armLX: -0.4, armLY: -sw * 0.3, armLZ: 0.65, foreLX: -0.55,
        halbX: 1.48, halbY: sw * 0.35, halbZ: -0.45,
      });
      this.hoverLiftTo = 0.28 + s * 0.22;
    } else if (kind === 'volley') {
      // Linke Hand nach vorn ausgestreckt, dirigiert alle 6 Splitter
      Object.assign(P, {
        torsoX: -0.06, torsoY: -0.28, torsoZ: 0,
        armRX: -0.35, armRY: 0.1, armRZ: -0.45, foreRX: -0.55,
        armLX: -1.38, armLY: 0.15, armLZ: 0.22, foreLX: -0.14,
        halbX: 0.85, halbY: 0.0, halbZ: 0.25,
      });
      this.hoverLiftTo = 0.45;
    } else if (kind === 'judgment') {
      // Hellebarde steil gen Himmel erhoben -> Richtspruch
      Object.assign(P, {
        torsoX: -0.18 * s, torsoY: 0, torsoZ: 0,
        armRX: -2.45 * Math.min(1, u * 2.2), armRY: 0.1, armRZ: -0.35, foreRX: -0.22,
        armLX: -1.95 * Math.min(1, u * 2.2), armLY: -0.15, armLZ: 0.42, foreLX: -0.26,
        halbX: 0.22, halbY: 0.0, halbZ: 0.0,
      });
      this.hoverLiftTo = 0.5 + s * 0.85;
    } else if (kind === 'slam') {
      // Aufsteigen (0..0.45) -> vernichtender Boden-Rammstoß (0.45..0.65) -> Nachhall
      const up = u < 0.48 ? u / 0.48 : 0;
      const down = u >= 0.48 ? Math.min(1, (u - 0.48) / 0.18) : 0;
      Object.assign(P, {
        torsoX: up * -0.28 + down * 0.42, torsoY: 0, torsoZ: 0,
        armRX: up * -2.6 + down * -0.55, armRY: 0.25, armRZ: -0.22, foreRX: -0.35,
        armLX: up * -1.8 + down * -0.35, armLY: -0.2, armLZ: 0.45, foreLX: -0.4,
        halbX: up * 0.45 + down * 1.85, halbY: 0, halbZ: 0,
      });
      this.hoverLiftTo = u < 0.48 ? 0.3 + up * 1.4 : 0.12;
    } else if (kind === 'beam') {
      // Beide Arme weit aufgerissen, offenes Kristallherz feuert den Prismen-Strahl!
      const firing = u > 0.28 && u < 0.88;
      Object.assign(P, {
        torsoX: -0.16, torsoY: 0, torsoZ: 0,
        armRX: -0.65, armRY: -0.55, armRZ: -1.15, foreRX: -0.22,
        armLX: -0.65, armLY: 0.55, armLZ: 1.15, foreLX: -0.22,
        halbX: 0.65, halbY: 0.0, halbZ: -0.45,
      });
      this.hoverLiftTo = 0.65;
      this.beamPower = firing ? Math.sin(((u - 0.28) / 0.6) * Math.PI) : 0;
    } else if (kind === 'roar') {
      Object.assign(P, {
        torsoX: -0.24 * s, torsoY: 0, torsoZ: 0,
        armRX: -1.2 * s - 0.3, armRY: -0.4, armRZ: -0.95, foreRX: -0.3,
        armLX: -1.2 * s - 0.3, armLY: 0.4, armLZ: 0.95, foreLX: -0.3,
        halbX: 0.55, halbY: 0, halbZ: -0.35,
      });
      this.hoverLiftTo = 0.35 + s * 0.95;
      this.beamPower = 0;
    } else if (kind === 'kneel') {
      // Niederknien & Siegelklinge respektvoll in den Boden setzen
      Object.assign(P, {
        torsoX: 0.32, torsoY: 0, torsoZ: 0,
        armRX: -0.82, armRY: 0.25, armRZ: -0.15, foreRX: -0.45,
        armLX: -0.35, armLY: -0.1, armLZ: 0.22, foreLX: -0.85,
        halbX: 0.72, halbY: 0, halbZ: 0.05,
      });
      this.kneelTo = 1.0;
      this.hoverLiftTo = 0.0;
      this.beamPower = 0;
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    const t = this.t;
    const e = (k) => 1 - Math.exp(-dt * k);

    // Shader-Uniforms sanft überführen
    this.U.uGlow.value.lerp(this.glowColor, e(3.2));
    this.U.uOverload.value += (this.overloadTo - this.U.uOverload.value) * e(2.6);
    if (this.dead) {
      this.U.uGlowK.value = Math.max(0.28, this.U.uGlowK.value - dt * 0.28);
    }

    this.hoverLift += (this.hoverLiftTo - this.hoverLift) * e(4.5);
    this.kneel += (this.kneelTo - this.kneel) * e(3.5);
    this.ringTilt += (this.ringTiltTo - this.ringTilt) * e(2.8);

    // Gelenke sanft interpolieren
    const c = this._cur, p = this.pose;
    const sp = e(10);
    for (const k in c) c[k] += (p[k] - c[k]) * sp;

    // Wurzelposition & Schweben / Knien
    const bob = this.dead ? 0 : Math.sin(t * 1.6) * 0.11;
    const kneeDrop = this.kneel * 0.88;
    this.rigRoot.position.set(this.pos.x, this.hoverLift + bob - kneeDrop, this.pos.z);
    this.rigRoot.rotation.y = this.yaw;

    // Torso, Arme, Hellebarde
    this.torso.rotation.set(c.torsoX + Math.sin(t * 1.4) * 0.025, c.torsoY, c.torsoZ);
    this.armR.rotation.set(c.armRX, c.armRY, c.armRZ);
    this.foreR.rotation.set(c.foreRX, 0, 0);
    this.armL.rotation.set(c.armLX, c.armLY, c.armLZ);
    this.foreL.rotation.set(c.foreLX, 0, 0);
    this.halberdPivot.rotation.set(c.halbX, c.halbY, c.halbZ);

    // Schultern atmen mit den Armen mit
    this.pauldronR.rotation.z = -c.armRZ * 0.35;
    this.pauldronL.rotation.z = -c.armLZ * 0.35;

    // Beine (Schwebende Richter-Haltung / Schreiten / Knien)
    const stride = c.legStride;
    this.legL.rotation.set(stride - this.kneel * 0.95, 0, 0.06);
    this.legR.rotation.set(-stride + this.kneel * 0.55, 0, -0.06);

    // Kopf verfolgt sanft das Blickziel
    this._look.lerp(this.look, e(5.5));
    const dx = this._look.x - this.pos.x;
    const dz = this._look.z - this.pos.z;
    let relY = Math.atan2(dx, dz) - this.yaw;
    relY = clamp(Math.atan2(Math.sin(relY), Math.cos(relY)), -0.75, 0.75);
    this.head.rotation.set(this.kneel * 0.42 + Math.sin(t * 1.1) * 0.03, relY * (1 - this.kneel), 0);

    // Schwebendes Kristallherz im Brust-Reliquiar
    this.heart.rotation.y = t * (1.2 + this.U.uOverload.value * 2.4);
    this.heart.rotation.z = Math.sin(t * 1.9) * 0.22;
    const hPulse = 1.0 + Math.sin(t * 3.8) * 0.06 + this.beamPower * 0.25;
    this.heart.scale.setScalar(hPulse);

    // Drei monumentale Astrolabium-Siegelringe am Rücken
    const rMul = this.dead ? Math.max(0.02, 1 - this.kneel * 0.96) : (1.0 + this.U.uOverload.value * 1.9) * this.ringSpeed;
    this.ringOuter.rotation.z += dt * 0.32 * rMul;
    this.ringMid.rotation.z   -= dt * 0.58 * rMul;
    this.ringInner.rotation.z += dt * 0.95 * rMul;
    // Ab Phase 2 & 3 kippen die Ringe wie ein lebendiges 3D-Gyroskop!
    this.ringMid.rotation.x   = Math.sin(t * 0.75) * this.ringTilt * 0.85;
    this.ringMid.rotation.y   = Math.cos(t * 0.62) * this.ringTilt * 0.65;
    this.ringInner.rotation.x = Math.cos(t * 1.15) * this.ringTilt * 1.1;
    this.ringInner.rotation.y = Math.sin(t * 0.95) * this.ringTilt * 1.1;

    // Prismen-Strahl aus dem Brustherz
    if (this.beamPower > 0.02) {
      this.beamMesh.visible = true;
      this.beamMat.color.copy(this.U.uGlow.value);
      this.beamMat.opacity = clamp(this.beamPower * 0.85, 0, 0.9);
      const rad = 0.75 + this.beamPower * 0.95 + Math.sin(t * 28) * 0.14;
      this.beamMesh.scale.set(rad, rad, this.beamLength);
    } else {
      this.beamMesh.visible = false;
    }

    // 6 schwebende Richtsplitter aktualisieren
    for (let i = 0; i < SHARD_COUNT; i++) {
      const sh = this.shards[i];
      if (!sh.busy) {
        if (this.dead) {
          // Nach dem Sieg senken sich die Splitter friedlich um Solvar zu Boden
          const a = (i / SHARD_COUNT) * TAU + this.yaw;
          sh.aim(this.pos.x + Math.sin(a) * 2.8, 0.55, this.pos.z + Math.cos(a) * 2.8, 0, 1, 0);
          sh.stiff = 3.5;
        } else {
          this.restShard(sh);
        }
      }
      sh.step(dt);
      this._q.setFromUnitVectors(UP, sh.dir);
      const sc = sh.scale * (1.0 + this.U.uOverload.value * 0.12);
      this._m.compose(sh.pos, this._q, this._s.set(sc, sc, sc));
      this.shardMesh.setMatrixAt(i, this._m);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.shardMesh.dispose();
    this.beamMat.dispose();
    this.mat.dispose();
    for (const g of this._ownedGeos) g.dispose();
    this.group.clear();
  }
}
