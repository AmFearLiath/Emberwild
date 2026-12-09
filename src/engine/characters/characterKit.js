// Emberwild Charakter-Baukasten (Engine-Paket E3).
//
// Alle Figuren stammen aus den Quaternius-Paketen (CC0) und teilen ein 65-Knochen-Skelett (root, pelvis, spine_01 …
// hand_r …). tools/characters/build_characters.py packt sie zu assets/models/characters/<body>.glb, die Animationen
// zu anims_core.glb (Held), anims_life.glb (Alltag) und anims_monster.glb (Gegner).
//
// loadCharacter(lookId | look) → { scene, clips: {Spielname: AnimationClip}, meta, sockets }
//   Die Clips sind auf die Namen umbenannt, die das Spiel abspielt (Idle, Run, Attack1, Cast …), in-place (ohne
//   Wurzelbewegung) und gehören nur dieser Figur. Sockel (socket_weapon_R …) hängen an den Hand-, Kopf- und
//   Brustknochen, damit die vorhandene Ausrüstungslogik unverändert funktioniert.
import * as THREE from 'three';
import { G } from '../../core/G.js';

const DIR = 'assets/models/characters/';
export const ANIM_FILES = { core: DIR + 'anims_core.glb', life: DIR + 'anims_life.glb', monster: DIR + 'anims_monster.glb' };

/** Spielname → Bibliotheksclip. Pro Look überschreibbar (look.clips). */
const BASE_CLIPS = {
  Idle: 'Idle_Loop', Walk: 'Walk_Loop', Run: 'Jog_Fwd_Loop', Roll: 'Roll', Hit: 'Hit_Chest', Death: 'Death01',
  Attack1: 'Spell_Simple_Shoot', Attack2: 'Punch_Jab', Attack3: 'Punch_Cross',
  Cast: 'Spell_Simple_Shoot', CastOmni: 'Spell_Simple_Enter', Summon: 'Spell_Simple_Enter', Shout: 'Spell_Simple_Enter',
  Channel: 'Spell_Simple_Idle_Loop', Leap: 'Sword_Dash', Interact: 'Interact', Consume: 'Consume',
};

const SWORD_CLIPS = {
  Idle: 'Idle_Shield_Loop', Attack1: 'Sword_Regular_A', Attack2: 'Sword_Regular_B', Attack3: 'Sword_Regular_C',
  Cast: 'Sword_Attack', CastOmni: 'Shield_OneShot', Shout: 'Shield_OneShot', Leap: 'Sword_Dash', Channel: 'Sword_Heavy_Combo',
};

/**
 * Looks: Körper + Färbung + Clips. tint färbt die Kleidung (Material ≠ Haut), skin die Haut/Gesicht (optional).
 * Die Heldenpfade (Story-Bibel): Glutwächter = Erbe Uldruns (dunkler Stahl, Glut), Fadenweber = Erbe Aethelgards
 * (Indigo, Silber), Echorufer = Erbe beider Welten (Moosgrün, Knochenweiß).
 */
export const LOOKS = {
  ironclad: { body: 'male_ranger', tint: 0x8e95a3, accent: 0x7a2416, clips: SWORD_CLIPS, height: 1.86 },
  hexweaver: { body: 'female_ranger', tint: 0x7078d4, accent: 0x5a3a8a, height: 1.74 },
  gravecaller: { body: 'male_peasant', tint: 0x8fa27c, accent: 0xd8cfb4, height: 1.8 },
};

/** Sockel: Name → [Knochen, Position, Rotation (Euler XYZ)]. Werte gelten für das Quaternius-Skelett (cm-Knochen). */
const SOCKETS = {
  // hand_r: Finger entlang +Y, Zeigefinger +Z, Daumen −X → Klinge (Ausrüstung +Y) ragt entlang +Z aus der Faust
  socket_weapon_R: ['hand_r', [-0.02, 0.075, 0], [Math.PI / 2, 0, 0]],
  // lowerarm_l: Unterarm entlang +Y, Körper bei +X → Schildvorderseite (Ausrüstung +Z) zeigt nach außen (−X)
  socket_offhand_L: ['lowerarm_l', [-0.05, 0.15, 0], [0, -Math.PI / 2, 0]],
  socket_helm: ['Head', [0, 0.14, 0.02], [0, 0, 0]],
  socket_chest: ['spine_03', [0, 0.1, 0.08], [0, 0, 0]],
  socket_shoulder_L: ['upperarm_l', [0, 0.02, 0], [0, 0, 0]],
  socket_shoulder_R: ['upperarm_r', [0, 0.02, 0], [0, 0, 0]],
};

const clipCache = new Map();   // lookId → {Spielname: Clip}

export function hasCharacterAssets(look) {
  const a = G.assets;
  return !!(a && look && a.has(DIR + look.body + '.glb') && a.has(ANIM_FILES.core));
}

/** Clip ohne Wurzelbewegung: root-Position weg, pelvis-Drift (x/z) zwischen erstem und letztem Bild herausrechnen. */
function inPlace(clip, name) {
  const c = clip.clone();
  c.name = name;
  c.tracks = c.tracks.filter((t) => t.name !== 'root.position');
  const pelvis = c.tracks.find((t) => t.name === 'pelvis.position');
  if (pelvis && pelvis.times.length > 1) {
    const v = pelvis.values, n = pelvis.times.length, t0 = pelvis.times[0], dur = pelvis.times[n - 1] - t0 || 1;
    const dx = v[(n - 1) * 3] - v[0], dz = v[(n - 1) * 3 + 2] - v[2];
    for (let i = 0; i < n; i++) {
      const k = (pelvis.times[i] - t0) / dur;
      v[i * 3] -= dx * k;
      v[i * 3 + 2] -= dz * k;
    }
  }
  return c;
}

async function libraryClips(group = 'core') {
  const gltf = await G.assets.loadGLB(ANIM_FILES[group]);
  const map = {};
  for (const clip of gltf.animations) map[clip.name] = clip;
  return map;
}

/** Spiel-Clips für einen Look (gecacht). */
async function clipsFor(lookId, look) {
  if (clipCache.has(lookId)) return clipCache.get(lookId);
  const lib = await libraryClips('core');
  const table = { ...BASE_CLIPS, ...(look.clips || {}) };
  const out = {};
  for (const [name, src] of Object.entries(table)) if (lib[src]) out[name] = inPlace(lib[src], name);
  clipCache.set(lookId, out);
  return out;
}

/**
 * Kleidung umfärben: Die Textur wird im Shader teilweise entsättigt und mit look.tint eingefärbt (look.recolor = Anteil,
 * Standard 0.75). Multiplizieren allein ließe das Grün/Braun der Originaltextur immer durchscheinen.
 * Haut, Augen und Haare bleiben unverändert.
 */
function tintMaterials(scene, look) {
  const tint = new THREE.Color(look.tint ?? 0xffffff);
  const amount = look.recolor ?? 0.75;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      m.emissive = m.emissive || new THREE.Color(0);
      const n = (m.name || '').toLowerCase();
      if (/regular|superhero|eye|hair|elf_|orc_|skin/.test(n)) continue;
      const uTint = { value: tint.clone() }, uAmount = { value: amount };
      m.userData.recolor = { tint: uTint, amount: uAmount };
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        sh.uniforms.uRecolor = uTint;
        sh.uniforms.uRecolorAmt = uAmount;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uRecolor;\nuniform float uRecolorAmt;')
          .replace('#include <map_fragment>', `#include <map_fragment>
	{
		float lum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb, lum * 2.0 * uRecolor, uRecolorAmt );
	}`);
        if (prev) prev.call(m, sh, r);
      };
      const prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
      m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|recolor';
      m.needsUpdate = true;
    }
  });
}

/** Figur laden: Szene (geklont, eigene Materialien), Spiel-Clips, Sockel. */
export async function loadCharacter(lookIdOrLook) {
  const lookId = typeof lookIdOrLook === 'string' ? lookIdOrLook : (lookIdOrLook.id || lookIdOrLook.body);
  const look = typeof lookIdOrLook === 'string' ? LOOKS[lookIdOrLook] : lookIdOrLook;
  if (!look) throw new Error(`unbekannter Look: ${lookId}`);
  const [gltf, clips] = await Promise.all([G.assets.loadGLB(DIR + look.body + '.glb'), clipsFor(lookId, look)]);
  const scene = G.assets.cloneSkinned(gltf.scene);
  scene.name = 'character_' + lookId;
  tintMaterials(scene, look);
  const sockets = {};
  for (const [socket, [boneName, pos, rot]] of Object.entries(SOCKETS)) {
    const bone = scene.getObjectByName(boneName);
    if (!bone) continue;
    const s = new THREE.Object3D();
    s.name = socket;
    s.position.set(pos[0], pos[1], pos[2]);
    s.rotation.set(rot[0], rot[1], rot[2]);
    bone.add(s);
    sockets[socket] = s;
  }
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  return { scene, clips, sockets, meta: { height: look.height || 1.8, speed_Run: 4.2, speed_Walk: 1.6 } };
}
