// Emberwild Massen-Renderer für Skinned-Figuren (Engine-Paket E5).
//
// Gegner kommen in Horden. Jede Figur als eigenes SkinnedMesh zu zeichnen kostete pro Gegner ~6 Zeichenaufrufe (plus
// Schatten). Stattdessen:
// - Beim Laden wird jede Figur aus dem Charakter-Baukasten (characterKit.js) nach Material zu wenigen Geometrien
//   zusammengeführt (Knochenindizes vereinheitlicht).
// - Alle Clips werden mit 30 Bildern/s in eine Float-Textur gebacken: pro Bild und Knochen die fertige Skinning-Matrix
//   (Knochen × Inverse), 3 Texel. Meshes mit anderer Bind-Pose (z. B. der Kopf aus der Basisfigur) bekommen einen
//   eigenen Satz Spalten.
// - Jede Gegnerart zeichnet pro Material EIN InstancedMesh. Pro Instanz: Weltmatrix, Bildzeile des aktuellen und des
//   vorigen Clips + Überblendgewicht, Färbung (tint) und Effektleuchten (fx) – dieselben Felder wie beim Teil-Renderer.
// - Der Vertex-Shader ersetzt three.js' Skinning-Chunks; Farbe, Tiefe und Punktlicht-Schatten nutzen denselben Code.
//
// Schnittstelle wie MonsterRenderer (entities/monsters/render.js), der diese Klasse für die Rig-Ids aus CROWD_RIGS
// aufruft: load(id) → Promise<CrowdRig>, rig(id), begin(), draw(m), end().
// CrowdRig: has(clip), dur(clip), impact(clip), reach(clip), speed(clip), height, radius, extras.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { loadCharacter, libraryClip, hasCharacterAssets } from './characterKit.js';
import { MONSTER_TYPES } from '../../entities/monsters/types.js';

const FPS = 30;
const LOOPS = new Set(['Idle', 'Walk', 'Run', 'Fly', 'Block']);   // wie im Teil-Renderer
const START_CAP = 32;
const FX_K = 0.5;

/**
 * Gegnerarten aus dem Baukasten. clips: Spielname → {src: Bibliotheksclip, dur?: Zieldauer (s)}. Mit dur wird der
 * Clip beim Backen zeitlich gestaucht/gedehnt, damit Angriffszeiten (impact/reach) und Balance des alten Rigs gelten.
 * extras: wie die userData der alten Rig-GLBs (height, radius, impact_<Clip>, reach_<Clip>, speed_<Clip>).
 */
const WELK_CLIPS = {
  Idle: { src: 'Zombie_Idle_Loop' },
  Walk: { src: 'Zombie_Walk_Fwd_Loop' },
  Run: { src: 'Jog_Fwd_Loop' },
  Attack: { src: 'Zombie_Scratch', dur: 0.8 },
  Attack2: { src: 'Melee_Hook', dur: 1.0 },
  Hit: { src: 'Hit_Chest', dur: 0.4 },
  Death: { src: 'Death01', dur: 1.4 },
};
const WELK_EXTRAS = {
  height: 1.75, radius: 0.4, impact_Attack: 0.4, reach_Attack: 0.96, impact_Attack2: 0.567, reach_Attack2: 1.65,
  speed_Run: 3.4, speed_Walk: 0.9,
};
export const CROWD_RIGS = {
  // Welkling: Mensch, dessen Leib die Glut ausgezehrt hat (Story-Bibel §5). Fahle, graugrüne Haut, verblichene Kleidung.
  // Bewusst hell: Welklinge kommen in Horden und müssen nachts aus der Isometrie lesbar sein.
  ghoul: {
    look: { body: 'male_peasant', tint: 0xb4ae9c, recolor: 0.85, skin: 0xc4ccb0, hair: false },
    clips: WELK_CLIPS, extras: WELK_EXTRAS,
  },
  // Schlickwelkling (versunkenes Archiv): nass, blaugrün, Schlamm in der Kleidung
  ghoulDrowned: {
    look: { body: 'female_peasant', tint: 0x8aa8a0, recolor: 0.85, skin: 0xa8c2b8, hair: { from: 'elf_female', mesh: 'Elf_Female_Hair', color: 0x2a3330 } },
    clips: WELK_CLIPS, extras: { ...WELK_EXTRAS, height: 1.68, speed_Run: 3.0 },
  },
  // Glutwelkling (Glutschächte): verkohlt, glimmende Risse (Leuchten kommt über fx/elite und emissive)
  ghoulCharred: {
    look: { body: 'male_peasant', tint: 0x6a5040, recolor: 0.9, skin: 0x9a7060, hair: false, emissive: 0x5a1a04 },
    clips: WELK_CLIPS, extras: WELK_EXTRAS,
  },
};

// Grundfarbe der Gegnerart (types.js tint) – wird beim Zeichnen herausgerechnet
for (const [id, def] of Object.entries(CROWD_RIGS)) def.typeTint = (MONSTER_TYPES[id] && MONSTER_TYPES[id].tint) || [1, 1, 1];

// Konstrukte (Story-Bibel §5): Hüllen der alten Zeit, steinerne Haut, Rüstung aus equipment.glb als starre Anbauteile.
// attach: [Sockel, equipment.glb-Id] – Schultern als Paar (_L/_R).
const KNIGHT_CLIPS = {
  Idle: { src: 'Sword_Idle' }, Walk: { src: 'Walk_Loop' },
  Attack: { src: 'Sword_Attack', dur: 1.6 }, Attack2: { src: 'Sword_Regular_C', dur: 1.4 },
  Hit: { src: 'Hit_Chest', dur: 0.5 }, Death: { src: 'Death01', dur: 1.87 },
};
const KNIGHT_EXTRAS = { height: 2.2, radius: 0.6, impact_Attack: 0.9, reach_Attack: 2.2, impact_Attack2: 0.8, reach_Attack2: 1.83, speed_Walk: 1.24 };
const KNIGHT_GEAR = [['socket_weapon_R', 'wpn_sword2h_b'], ['socket_helm', 'helm_d'], ['socket_chest', 'chest_c'], ['socket_shoulder_L', 'shoulder_c_L'], ['socket_shoulder_R', 'shoulder_c_R']];
const WARDEN_CLIPS = {
  Idle: { src: 'Idle_Shield_Loop' }, Walk: { src: 'Walk_Loop' }, Block: { src: 'Sword_Block' },
  Attack: { src: 'Shield_OneShot', dur: 1.2 }, Hit: { src: 'Hit_Chest', dur: 0.5 }, Death: { src: 'Death01', dur: 1.6 },
};
const WARDEN_EXTRAS = { height: 1.95, radius: 0.65, impact_Attack: 0.667, reach_Attack: 1.66, speed_Walk: 0.89 };
const WARDEN_GEAR = [['socket_weapon_R', 'wpn_mace1h_b'], ['socket_offhand_L', 'shield_c'], ['socket_helm', 'helm_c'], ['socket_chest', 'chest_d']];
Object.assign(CROWD_RIGS, {
  // Wachwerk: gepanzertes Konstrukt der alten Zeit (größer als ein Mensch)
  knight: {
    look: { body: 'male_ranger', tint: 0x9aa0aa, recolor: 0.9, skin: 0x8e8e96, hair: false, scale: 1.17 },
    attach: KNIGHT_GEAR, clips: KNIGHT_CLIPS, extras: KNIGHT_EXTRAS,
  },
  knightMolten: {
    look: { body: 'male_ranger', tint: 0x3a2a24, recolor: 0.9, skin: 0x5a3a2a, hair: false, scale: 1.17, emissive: 0x3a1204 },
    attach: KNIGHT_GEAR, clips: KNIGHT_CLIPS, extras: KNIGHT_EXTRAS,
  },
  // Schildwerk: Konstrukt mit Schildplatte
  shieldbearer: {
    look: { body: 'male_ranger', tint: 0xa49e90, recolor: 0.9, skin: 0x908a82, hair: false, scale: 1.06 },
    attach: WARDEN_GEAR, clips: WARDEN_CLIPS, extras: WARDEN_EXTRAS,
  },
  shieldbearerObsidian: {
    look: { body: 'male_ranger', tint: 0x2a262e, recolor: 0.92, skin: 0x3a3440, hair: false, scale: 1.06, emissive: 0x2a0c04 },
    attach: WARDEN_GEAR, clips: WARDEN_CLIPS, extras: WARDEN_EXTRAS,
  },
  // Splitterschütze: Hülle mit Kristallschleuder (Wurfbewegung)
  archer: {
    look: { body: 'female_ranger', tint: 0x8a9a9c, recolor: 0.85, skin: 0x9aa4a0, hair: false },
    attach: [['socket_weapon_R', 'wpn_dagger_b']],
    clips: {
      Idle: { src: 'Idle_Loop' }, Walk: { src: 'Walk_Loop' }, Attack: { src: 'OverhandThrow', dur: 1.4 },
      Hit: { src: 'Hit_Chest', dur: 0.4 }, Death: { src: 'Death01', dur: 1.33 },
    },
    extras: { height: 1.85, radius: 0.4, impact_Attack: 1, reach_Attack: 0.87, speed_Walk: 1.3 },
  },
  // Echos (Echorufer): gerufene Signaturen, bläulich leuchtend; tauchen aus dem Boden auf (Sterben rückwärts)
  skeleton: {
    look: { body: 'male_ranger', tint: 0x86aed0, recolor: 0.9, skin: 0xa8cce6, hair: false, emissive: 0x0c3050 },
    attach: [['socket_weapon_R', 'wpn_sword1h_a']],
    clips: {
      Idle: { src: 'Sword_Idle' }, Run: { src: 'Jog_Fwd_Loop' }, Attack: { src: 'Sword_Regular_A', dur: 0.8 },
      Hit: { src: 'Hit_Chest', dur: 0.4 }, Death: { src: 'Death01', dur: 1.2 }, Rise: { src: 'Death01', dur: 1.5, reverse: true },
    },
    extras: { height: 1.85, radius: 0.4, impact_Attack: 0.433, reach_Attack: 1.27, speed_Run: 3.4 },
  },
  golem: {
    look: { body: 'orc_male', tint: 0x86aed0, recolor: 0.9, skin: 0x9cc0dc, hair: false, scale: 1.65, emissive: 0x0c3050 },
    clips: {
      Idle: { src: 'Idle_Loop' }, Walk: { src: 'Walk_Loop' }, Attack: { src: 'Punch_Cross', dur: 1.6 },
      Hit: { src: 'Hit_Chest', dur: 0.5 }, Death: { src: 'Death01', dur: 1.8 }, Rise: { src: 'Death01', dur: 2.0, reverse: true },
    },
    extras: { height: 3, radius: 1, impact_Attack: 0.933, reach_Attack: 2.26, speed_Walk: 2.0 },
  },
});
// Grundfarbe auch für die nachgetragenen Arten
for (const [id, def] of Object.entries(CROWD_RIGS)) def.typeTint = (MONSTER_TYPES[id] && MONSTER_TYPES[id].tint) || [1, 1, 1];

export function crowdHandles(id) {
  if (!CROWD_RIGS[id] || G.settings?.get?.('legacyMonsterModels') === true) return false;
  return hasCharacterAssets(CROWD_RIGS[id].look);
}

class CrowdRig {
  constructor(id, def) {
    this.id = id;
    this.ready = false;
    this.extras = { ...def.extras };
    this.height = this.extras.height || 1.8;
    this.radius = this.extras.radius || 0.4;
    this.clips = new Map();   // name → {dur, n, row0, loop}
    this.meshes = [];         // InstancedMesh je Material
    this.cap = 0; this.count = 0; this.nearCount = 0;
    this.matrix = null; this.anim = null; this.tint = null; this.fx = null;
    this.crowd = true;
    this.typeTint = def.typeTint || [1, 1, 1];
  }
  has(clip) { return this.clips.has(clip); }
  dur(clip) { const c = this.clips.get(clip); return c ? c.dur : 0; }
  impact(clip) { const v = this.extras['impact_' + clip]; return typeof v === 'number' ? v : this.dur(clip) * 0.5; }
  reach(clip) { const v = this.extras['reach_' + clip]; return typeof v === 'number' ? v : this.radius + 1; }
  speed(clip) { const v = this.extras['speed_' + clip]; return typeof v === 'number' ? v : 0; }
}

// ------------------------------------------------------------------------------------------- Shader
const VERT_PARS = /* glsl */`
uniform highp sampler2D uAnimTex;
uniform float uSetCol;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 aAnim;
attribute vec3 aTint;
attribute vec4 aFx;
varying vec3 vCrowdTint;
varying vec4 vCrowdFx;
mat4 crowdBoneAt( int row, float bone ) {
	int c = int( uSetCol + bone * 3.0 );
	vec4 r0 = texelFetch( uAnimTex, ivec2( c, row ), 0 );
	vec4 r1 = texelFetch( uAnimTex, ivec2( c + 1, row ), 0 );
	vec4 r2 = texelFetch( uAnimTex, ivec2( c + 2, row ), 0 );
	return mat4( r0.x, r1.x, r2.x, 0.0,  r0.y, r1.y, r2.y, 0.0,  r0.z, r1.z, r2.z, 0.0,  r0.w, r1.w, r2.w, 1.0 );
}
mat4 crowdBoneRow( float row, float bone ) {
	int h = textureSize( uAnimTex, 0 ).y - 1;
	int r0 = int( floor( row ) );
	float a = row - float( r0 );
	mat4 m = crowdBoneAt( r0, bone );
	if ( a > 0.001 ) m = m * ( 1.0 - a ) + crowdBoneAt( min( r0 + 1, h ), bone ) * a;
	return m;
}
mat4 crowdBone( float bone ) {
	mat4 m = crowdBoneRow( aAnim.x, bone );
	if ( aAnim.z > 0.001 ) m = m * ( 1.0 - aAnim.z ) + crowdBoneRow( aAnim.y, bone ) * aAnim.z;
	return m;
}
`;
const VERT_BASE = /* glsl */`
	mat4 boneMatX = crowdBone( skinIndex.x );
	mat4 boneMatY = crowdBone( skinIndex.y );
	mat4 boneMatZ = crowdBone( skinIndex.z );
	mat4 boneMatW = crowdBone( skinIndex.w );
	vCrowdTint = aTint;
	vCrowdFx = aFx;
`;
const VERT_NORMAL = /* glsl */`
	mat4 crowdSkinM = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW;
	objectNormal = vec4( crowdSkinM * vec4( objectNormal, 0.0 ) ).xyz;
`;
const VERT_SKIN = /* glsl */`
	{
		vec4 sv = vec4( transformed, 1.0 );
		transformed = ( boneMatX * sv * skinWeight.x + boneMatY * sv * skinWeight.y + boneMatZ * sv * skinWeight.z + boneMatW * sv * skinWeight.w ).xyz;
	}
`;

function patchVertex(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <skinning_pars_vertex>', VERT_PARS)
    .replace('#include <skinbase_vertex>', VERT_BASE)
    .replace('#include <skinnormal_vertex>', VERT_NORMAL)
    .replace('#include <skinning_vertex>', VERT_SKIN);
}

/** Farbmaterial: Kopie des Figurmaterials + Crowd-Skinning + Umfärbung (wie characterKit) + tint/fx je Instanz. */
function crowdMaterial(src, animU, setCol, emissive, vertexColors = false) {
  const m = src.clone();
  const recolor = src.userData.recolor;
  m.userData = {};
  m.vertexColors = vertexColors;   // nur wenn die zusammengeführte Geometrie Farben trägt (sonst schwarz)
  if (emissive != null && m.emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 1; }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAnimTex = animU;
    sh.uniforms.uSetCol = { value: setCol };
    if (recolor) { sh.uniforms.uRecolor = recolor.tint; sh.uniforms.uRecolorAmt = recolor.amount; }
    patchVertex(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCrowdTint;\nvarying vec4 vCrowdFx;' + (recolor ? '\nuniform vec3 uRecolor;\nuniform float uRecolorAmt;' : ''))
      .replace('#include <map_fragment>', `#include <map_fragment>
	${recolor ? '{ float lum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, lum * 2.0 * uRecolor, uRecolorAmt ); }' : ''}
	diffuseColor.rgb *= vCrowdTint;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	totalEmissiveRadiance = totalEmissiveRadiance * vCrowdFx.w + vCrowdFx.rgb;`);
  };
  m.customProgramCacheKey = () => 'crowd' + (recolor ? 'R' : '');
  return m;
}

function crowdDepthMaterial(Ctor, opts, animU, setCol) {
  const m = new Ctor(opts);
  m.onBeforeCompile = (sh) => { sh.uniforms.uAnimTex = animU; sh.uniforms.uSetCol = { value: setCol }; patchVertex(sh); };
  m.customProgramCacheKey = () => 'crowdDepth';
  return m;
}

// ------------------------------------------------------------------------------------------- Renderer
const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();

export class CrowdRenderer {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'crowd';
    this.rigs = new Map();
    this.loading = new Map();
    this.stats = { actors: 0, rigs: 0, loadMs: 0 }   // loadMs: Summe der Aufbauzeiten inkl. paralleler Ladewartezeit;
  }

  handles(id) { return crowdHandles(id); }
  rig(id) { const r = this.rigs.get(id); return r && r.ready ? r : null; }

  load(id) {
    if (this.loading.has(id)) return this.loading.get(id);
    const p = this._build(id).catch((e) => { console.warn(`[crowd] ${id} nicht verfügbar`, e); return null; });
    this.loading.set(id, p);
    return p;
  }

  async _build(id) {
    const def = CROWD_RIGS[id];
    const t0 = performance.now();
    const rig = new CrowdRig(id, def);
    const ch = await loadCharacter({ ...def.look, id: 'crowd_' + id, base: {}, clips: {} });
    const fig = ch.scene;
    fig.updateMatrixWorld(true);

    // --- Skinning-Sätze: Meshes mit gleichen Knochen-Inversen teilen sich Spalten der Animationstextur
    const meshes = [];
    fig.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
    if (def.attach) meshes.push(...await this._rigidParts(fig, ch.sockets, def.attach, meshes[0]));
    const boneNames = meshes[0].skeleton.bones.map((b) => b.name);
    const nb = boneNames.length;
    const sets = [];   // {inverses: Matrix4[] (in boneNames-Reihenfolge)}
    const setOf = (mesh) => {
      const byName = new Map(mesh.skeleton.bones.map((b, i) => [b.name, mesh.skeleton.boneInverses[i]]));
      const inv = boneNames.map((n) => byName.get(n) || new THREE.Matrix4());
      for (let s = 0; s < sets.length; s++) {
        let same = true;
        for (let b = 0; b < nb && same; b++) {
          const a = sets[s].inverses[b].elements, c = inv[b].elements;
          for (let k = 0; k < 16; k++) if (Math.abs(a[k] - c[k]) > 1e-4) { same = false; break; }
        }
        if (same) return s;
      }
      sets.push({ inverses: inv });
      return sets.length - 1;
    };

    // --- Geometrien je (Material, Satz) zusammenführen
    const groups = new Map();
    for (const mesh of meshes) {
      const set = setOf(mesh);
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const key = mat.name + '|' + (mat.map?.uuid || '') + '|' + set + '|' + !!mesh.geometry.attributes.color;
      if (!groups.has(key)) groups.set(key, { mat, set, meshes: [] });
      groups.get(key).meshes.push(mesh);
    }
    const geos = [];
    for (const g of groups.values()) geos.push({ ...g, geo: this._merge(g.meshes, boneNames), colors: g.meshes.every((m) => m.geometry.attributes.color) && !!g.mat.vertexColors });

    // --- Clips backen
    const bones = boneNames.map((n) => fig.getObjectByName(n));
    const mixer = new THREE.AnimationMixer(fig);
    const frames = [];   // Float32Array je Zeile
    const W = sets.length * nb * 3;
    for (const [name, spec] of Object.entries(def.clips)) {
      const src = await libraryClip(spec.src);
      if (!src) { console.warn(`[crowd] ${id}: Clip ${spec.src} fehlt`); continue; }
      const srcDur = src.duration || 1;
      const dur = spec.dur || srcDur;
      const n = Math.max(2, Math.ceil(dur * FPS) + 1);
      const action = mixer.clipAction(src);
      action.reset(); action.play(); action.setLoop(THREE.LoopRepeat, Infinity);
      const row0 = frames.length;
      for (let f = 0; f < n; f++) {
        const k = f / (n - 1);
        const t = (spec.reverse ? 1 - k : k) * srcDur;   // reverse: z. B. Auftauchen = Sterben rückwärts
        action.time = Math.min(t, srcDur - 1e-4);
        mixer.update(0);
        fig.updateMatrixWorld(true);
        const row = new Float32Array(W * 4);
        for (let s = 0; s < sets.length; s++) {
          for (let b = 0; b < nb; b++) {
            // Weltmatrix der Figur im Ursprung (enthält look.scale) × Inverse
            _m.copy(bones[b].matrixWorld).multiply(sets[s].inverses[b]);
            const e = _m.elements, o = ((s * nb + b) * 3) * 4;
            // 3 Zeilen der 3×4-Matrix (column-major elements → Zeile j = e[j], e[4+j], e[8+j], e[12+j])
            for (let j = 0; j < 3; j++) { row[o + j * 4] = e[j]; row[o + j * 4 + 1] = e[4 + j]; row[o + j * 4 + 2] = e[8 + j]; row[o + j * 4 + 3] = e[12 + j]; }
          }
        }
        frames.push(row);
      }
      action.stop();
      rig.clips.set(name, { name, dur, n, row0, loop: LOOPS.has(name) });
    }
    mixer.stopAllAction();
    const H = frames.length;
    const data = new Float32Array(W * H * 4);
    frames.forEach((row, i) => data.set(row, i * W * 4));
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    const animU = { value: tex };

    // --- InstancedMeshes (teilen sich Instanz-Attribute)
    rig.tex = tex;
    this._alloc(rig, START_CAP);
    for (const g of geos) {
      const setCol = g.set * nb * 3;
      const mat = crowdMaterial(g.mat, animU, setCol, def.look.emissive, g.colors);
      const im = new THREE.InstancedMesh(g.geo, mat, rig.cap);
      im.instanceMatrix = rig.matrix;
      im.geometry.setAttribute('aAnim', rig.anim);
      im.geometry.setAttribute('aTint', rig.tint);
      im.geometry.setAttribute('aFx', rig.fx);
      im.customDepthMaterial = crowdDepthMaterial(THREE.MeshDepthMaterial, { depthPacking: THREE.RGBADepthPacking }, animU, setCol);
      im.customDistanceMaterial = crowdDepthMaterial(THREE.MeshDistanceMaterial, {}, animU, setCol);
      // kleine Teile (Augen, Brauen) werfen keine Schatten
      im.castShadow = !/eye|hair_1/i.test(g.mat.name); im.receiveShadow = true;
      // Punktlicht (Heldenlicht, 6 Würfelseiten): nur die Instanzen nahe am Helden (der Manager zeichnet sie zuerst)
      im.onBeforeShadow = (r, obj, cam, shadowCam) => { if (shadowCam.isPerspectiveCamera) { im._fullCount = im.count; im.count = rig.nearCount; } };
      im.onAfterShadow = () => { if (im._fullCount !== undefined) { im.count = im._fullCount; im._fullCount = undefined; } };
      im.frustumCulled = false;
      im.count = 0;
      im.name = `crowd_${id}_${g.mat.name}`;
      rig.meshes.push(im);
      this.group.add(im);
    }
    rig.ready = true;
    this.rigs.set(id, rig);
    this.stats.loadMs += performance.now() - t0;
    return rig;
  }

  /**
   * Starre Anbauteile (equipment.glb) als SkinnedMeshes, die zu 100 % am Sockel-Knochen hängen. Die Vertices werden so
   * vorab transformiert, dass Knochen × Inverse (wie beim Körper) sie exakt an den Sockel setzt.
   */
  async _rigidParts(fig, sockets, list, body) {
    const EQUIP = 'assets/models/equipment.glb';
    if (!G.assets.has(EQUIP)) return [];
    const gltf = await G.assets.loadGLB(EQUIP);
    const skel = body.skeleton;
    const out = [];
    fig.updateMatrixWorld(true);
    for (const [socketName, visual] of list) {
      const socket = sockets[socketName];
      const node = gltf.scene.getObjectByName(visual);
      if (!socket || !node) continue;
      const bone = socket.parent;
      const bi = skel.bones.indexOf(bone);
      if (bi < 0) continue;
      const obj = node.clone(true);
      obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.scale.set(1, 1, 1);
      socket.add(obj);
      fig.updateMatrixWorld(true);
      // v_bind = Inverse⁻¹ · Knochen(Ruhe)⁻¹ · Mesh-Welt · v
      const pre = new THREE.Matrix4().copy(skel.boneInverses[bi]).invert().multiply(new THREE.Matrix4().copy(bone.matrixWorld).invert());
      obj.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.clone();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(pre, o.matrixWorld));
        const n = g.attributes.position.count;
        const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
        g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
        const sm = new THREE.SkinnedMesh(g, o.material);
        sm.bind(skel, new THREE.Matrix4());
        sm.name = 'gear_' + visual;
        out.push(sm);
      });
      socket.remove(obj);
    }
    return out;
  }

  /** Meshes eines Materials zu einer Geometrie (position, normal, uv, skinIndex in boneNames-Reihenfolge, skinWeight). */
  _merge(meshes, boneNames) {
    let nv = 0, ni = 0;
    for (const m of meshes) {
      nv += m.geometry.attributes.position.count;
      ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
    const withColor = meshes.every((m) => m.geometry.attributes.color);
    const col = withColor ? new Float32Array(nv * 3) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    const nameIdx = new Map(boneNames.map((n, i) => [n, i]));
    for (const m of meshes) {
      const g = m.geometry, a = g.attributes, n = a.position.count;
      const remap = m.skeleton.bones.map((b) => nameIdx.get(b.name) ?? 0);
      const bind = m.bindMatrix;
      const identity = bind.elements.every((v, k) => Math.abs(v - (k % 5 === 0 ? 1 : 0)) < 1e-6);
      const v3 = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        v3.fromBufferAttribute(a.position, i); if (!identity) v3.applyMatrix4(bind);
        pos[(vo + i) * 3] = v3.x; pos[(vo + i) * 3 + 1] = v3.y; pos[(vo + i) * 3 + 2] = v3.z;
        if (a.normal) { v3.fromBufferAttribute(a.normal, i); if (!identity) v3.transformDirection(bind); nor[(vo + i) * 3] = v3.x; nor[(vo + i) * 3 + 1] = v3.y; nor[(vo + i) * 3 + 2] = v3.z; }
        if (a.uv) { uv[(vo + i) * 2] = a.uv.getX(i); uv[(vo + i) * 2 + 1] = a.uv.getY(i); }
        if (col) { col[(vo + i) * 3] = a.color.getX(i); col[(vo + i) * 3 + 1] = a.color.getY(i); col[(vo + i) * 3 + 2] = a.color.getZ(i); }
        for (let k = 0; k < 4; k++) {
          si[(vo + i) * 4 + k] = remap[a.skinIndex.getComponent(i, k)] ?? 0;
          sw[(vo + i) * 4 + k] = a.skinWeight.getComponent(i, k);
        }
      }
      if (g.index) for (let k = 0; k < g.index.count; k++) idx[io + k] = g.index.getX(k) + vo;
      else for (let k = 0; k < n; k++) idx[io + k] = k + vo;
      io += g.index ? g.index.count : n;
      vo += n;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5);
    return geo;
  }

  _alloc(rig, cap) {
    const old = rig.cap ? { m: rig.matrix.array, a: rig.anim.array, t: rig.tint.array, f: rig.fx.array } : null;
    rig.cap = cap;
    rig.matrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    rig.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    rig.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    rig.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    for (const a of [rig.matrix, rig.anim, rig.tint, rig.fx]) a.setUsage(THREE.DynamicDrawUsage);
    if (old) { rig.matrix.array.set(old.m); rig.anim.array.set(old.a); rig.tint.array.set(old.t); rig.fx.array.set(old.f); }
    for (const im of rig.meshes) {
      // InstancedMesh mit neuer Kapazität: Attribute tauschen (alte Puffer gibt three beim Dispose der Geometrie frei)
      im.instanceMatrix = rig.matrix;
      im.geometry.setAttribute('aAnim', rig.anim);
      im.geometry.setAttribute('aTint', rig.tint);
      im.geometry.setAttribute('aFx', rig.fx);
    }
  }

  /** Alles bisher Gezeichnete steht nahe am Helden (wirft Punktlicht-Schatten). */
  markNear() { for (const r of this.rigs.values()) r.nearCount = r.count; }

  begin() {
    for (const r of this.rigs.values()) { r.count = 0; r.nearCount = 0; }
    this.stats.actors = 0;
  }

  /** Bildzeile (fraktional) eines Clips zur Zeit t. */
  _row(rig, name, t) {
    const c = rig.clips.get(name) || rig.clips.get('Idle');
    if (!c) return 0;
    if (c.loop && c.dur > 0) { t %= c.dur; if (t < 0) t += c.dur; }
    let f = c.dur > 0 ? (t / c.dur) * (c.n - 1) : 0;
    if (!(f > 0)) f = 0; else if (f > c.n - 1) f = c.n - 1;
    return c.row0 + f;
  }

  /** Eine Instanz für Akteur m (Felder wie beim Teil-Renderer: anim, pos, rot, scale, yOff, offZ, tint, fx). */
  draw(m) {
    const rig = this.rig(m.rig);
    if (!rig) return false;
    if (rig.count >= rig.cap) this._alloc(rig, rig.cap * 2);
    const i = rig.count++;
    this.stats.actors++;
    const an = m.anim || {};
    const rowA = this._row(rig, an.clip, an.t || 0);
    let rowB = rowA, w = 0;
    if (an.blend > 0 && an.prev && an.blendDur > 0) {
      rowB = this._row(rig, an.prev, an.prevT || 0);
      w = an.blend / an.blendDur; w = w * w * (3 - 2 * w);
    }
    const A = rig.anim.array; A[i * 4] = rowA; A[i * 4 + 1] = rowB; A[i * 4 + 2] = w; A[i * 4 + 3] = 0;
    const c = Math.cos(m.rot || 0), s = Math.sin(m.rot || 0), k = m.scale || 1, offZ = m.offZ || 0;
    const M = rig.matrix.array, o = i * 16;
    // T(pos) · Ry(rot) · S(k) · T(0, 0, offZ)   (column-major)
    M[o] = c * k; M[o + 1] = 0; M[o + 2] = -s * k; M[o + 3] = 0;
    M[o + 4] = 0; M[o + 5] = k; M[o + 6] = 0; M[o + 7] = 0;
    M[o + 8] = s * k; M[o + 9] = 0; M[o + 10] = c * k; M[o + 11] = 0;
    M[o + 12] = m.pos.x + s * k * offZ; M[o + 13] = (m.pos.y || 0) + (m.yOff || 0); M[o + 14] = m.pos.z + c * k * offZ; M[o + 15] = 1;
    // m.tint enthält die Grundfarbe der Gegnerart (für die alten Rigs); die Figur ist schon eingefärbt → herausrechnen
    const T = rig.tint.array, tint = m.tint || [1, 1, 1], base = rig.typeTint;
    T[i * 3] = tint[0] / base[0]; T[i * 3 + 1] = tint[1] / base[1]; T[i * 3 + 2] = tint[2] / base[2];
    const F = rig.fx.array, fx = m.fx || [0, 0, 0, 1];
    // Effektleuchten (Hover, Treffer, Elite) war für die hellen Teil-Rigs bemessen: auf texturierten Figuren halbiert
    F[i * 4] = fx[0] * FX_K; F[i * 4 + 1] = fx[1] * FX_K; F[i * 4 + 2] = fx[2] * FX_K; F[i * 4 + 3] = fx[3];
    return true;
  }

  end() {
    let rigs = 0;
    for (const r of this.rigs.values()) {
      const n = r.count;
      if (n) rigs++;
      for (const im of r.meshes) { im.count = n; im.visible = n > 0; }
      if (n) {
        for (const a of [r.matrix, r.anim, r.tint, r.fx]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
      }
    }
    this.stats.rigs = rigs;
  }
}
