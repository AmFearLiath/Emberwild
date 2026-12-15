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
import { fitSkinnedBounds } from './skinnedBounds.js';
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
 * Die Heldenpfade (Story-Bibel): Glutwächter = Erbe Uldruns (dunkler Stahl, Glut), Fadenweber = Erbe Arduns
 * (Indigo, Silber), Echorufer = Erbe beider Welten (Moosgrün, Knochenweiß).
 */
export const LOOKS = {
  ironclad: { body: 'male_ranger', tint: 0x8e95a3, accent: 0x7a2416, clips: SWORD_CLIPS, height: 1.86 },
  hexweaver: { body: 'female_ranger', tint: 0x7078d4, accent: 0x5a3a8a, height: 1.74 },
  gravecaller: { body: 'male_peasant', tint: 0x8fa27c, accent: 0xd8cfb4, height: 1.8 },
};

/**
 * Heldenkörper (Spielfigur-Überarbeitung): der ganze Quaternius-Grundkörper mit Kopf; Kleidung und Rüstung kommen als
 * eigene Teile darüber (src/entities/hero/outfit.js). hero = Körpergeschlecht der Teile ('m' | 'f').
 */
export const HERO_LOOKS = {
  ironclad: { body: 'body_m', head: null, hero: 'm', clips: SWORD_CLIPS, height: 1.81, hair: { from: 'orc_male', mesh: 'Orc_Male_Hair', color: 0x3a2418 } },
  hexweaver: { body: 'body_f', head: null, hero: 'f', height: 1.74, hair: { from: 'elf_female', mesh: 'Elf_Female_Hair', color: 0x241a20 } },
  gravecaller: { body: 'body_m', head: null, hero: 'm', height: 1.81, hair: { from: 'elf_male', mesh: 'Elf_Male_Hair', color: 0x1c1814 } },
};

/** Sockel: Name → [Knochen, Position, Rotation (Euler XYZ)]. Werte gelten für das Quaternius-Skelett (cm-Knochen). */
const SOCKETS = {
  // hand_r: Finger entlang +Y, Zeigefinger +Z, Daumen −X → Klinge (Ausrüstung +Y) ragt entlang +Z aus der Faust
  socket_weapon_R: ['hand_r', [-0.02, 0.075, 0], [Math.PI / 2, 0, 0]],
  // lowerarm_l: Unterarm entlang +Y, Körper bei +X → Schildvorderseite (Ausrüstung +Z) zeigt nach außen (−X)
  socket_offhand_L: ['lowerarm_l', [-0.05, 0.15, 0], [0, -Math.PI / 2, 0]],
  // Rüstung aus equipment.glb ist für das alte, breitere Heldenmodell gebaut: Passform-Skalierung (4. Wert)
  socket_helm: ['Head', [0, 0.11, 0.02], [0, 0, 0], 0.82],
  socket_chest: ['spine_03', [0, 0.0, 0.01], [0, 0, 0], 0.78],
  socket_shoulder_L: ['upperarm_l', [0, 0.02, 0], [0, 0, 0], 0.85],
  socket_shoulder_R: ['upperarm_r', [0, 0.02, 0], [0, 0, 0], 0.85],
};

const clipCache = new Map();   // Clip-Tabelle (JSON) → Promise<{Spielname: Clip}>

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

/** Ein Bibliotheksclip (in-place) nach Namen, aus anims_core, ‑life oder ‑monster (für den Massen-Renderer). */
export async function libraryClip(name) {
  for (const group of ['core', 'life', 'monster']) {
    if (!G.assets.has(ANIM_FILES[group])) continue;
    const lib = await libraryClips(group);
    if (lib[name]) return inPlace(lib[name], name);
  }
  return null;
}

const libCache = new Map();    // Gruppe → Promise<{Clipname: Clip}>
function libraryClips(group = 'core') {
  if (!libCache.has(group)) {
    libCache.set(group, G.assets.loadGLB(ANIM_FILES[group]).then((gltf) => {
      const map = {};
      for (const clip of gltf.animations) map[clip.name] = clip;
      return map;
    }));
  }
  return libCache.get(group);
}

/**
 * Spiel-Clips für eine Clip-Tabelle (gecacht nach Inhalt, Clips werden zwischen Figuren geteilt). Quellclips werden
 * zuerst in anims_core gesucht; fehlt einer, werden anims_life und anims_monster nachgeladen.
 */
async function clipsFor(table) {
  const key = JSON.stringify(table);
  if (clipCache.has(key)) return clipCache.get(key);
  const p = (async () => {
    const libs = [await libraryClips('core')];
    const need = () => Object.values(table).filter((src) => !libs.some((l) => l[src]));
    for (const group of ['life', 'monster']) {
      if (!need().length) break;
      if (G.assets.has(ANIM_FILES[group])) libs.push(await libraryClips(group));
    }
    const out = {};
    for (const [name, src] of Object.entries(table)) {
      const lib = libs.find((l) => l[src]);
      if (lib) out[name] = inPlace(lib[src], name);
    }
    return out;
  })();
  clipCache.set(key, p);
  return p;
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
      if (/regular|superhero|elf_|orc_|skin/.test(n)) {
        if (look.skin != null && m.color) m.color.multiply(new THREE.Color(look.skin));   // Hautton (z. B. Welklinge)
        continue;
      }
      if (/eye/.test(n) && look.eyeGlow != null) {   // helle, leuchtende Augen (der Wanderer)
        m.emissive = new THREE.Color(look.eyeGlow); m.emissiveIntensity = 2.2;
        if (m.color) m.color.lerp(new THREE.Color(look.eyeGlow), 0.7);
        continue;
      }
      if (/eye|hair/.test(n)) continue;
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

/** Welcher Kopf zu einem Outfit gehört (Elfen/Orks bringen ihren eigenen mit). */
function headFor(look) {
  if (look.head !== undefined) return look.head;
  if (/^(male|female)_/.test(look.body)) return look.body.startsWith('female') ? 'head_female' : 'head_male';
  return null;
}

/**
 * Kopf der Basisfigur auf das Skelett des Outfits binden: gleiche Knochennamen, gleiche Ruhepose, daher reicht es,
 * die Knochenliste jedes SkinnedMesh durch die gleichnamigen Knochen der Figur zu ersetzen.
 */
async function attachHead(scene, look) {
  const head = headFor(look);
  if (!head && !look.hero) return;
  if (head) await bindParts(scene, head);
  const hair = hairFor(look);
  if (hair) {
    const [m] = await bindParts(scene, hair.from, [hair.mesh]);
    if (m && hair.color != null) { m.material.color = new THREE.Color(hair.color); m.userData.hair = true; }
  }
}

/** Haare aus den Fantasy-Races-Figuren (gleiche Kopfbasis). look.hair: false | {from, mesh, color}. */
export const HAIR = {
  male: { from: 'elf_male', mesh: 'Elf_Male_Hair' },          // langes, gescheiteltes Haar
  beard: { from: 'orc_male', mesh: 'Orc_Male_Hair' },         // Vollbart mit Haarkranz
  female: { from: 'elf_female', mesh: 'Elf_Female_Hair' },
  braid: { from: 'orc_female', mesh: 'Orc_Female_Hair' },     // langer Zopf
};
function hairFor(look) {
  // Waldläufer-Kleidung hat eine Kapuze: kein Haar, das durchsticht
  if (look.hair === false || (look.hair === undefined && look.body.includes('ranger'))) return null;
  const base = look.body.startsWith('female') ? HAIR.female : HAIR.male;
  return { ...base, color: 0x4a3222, ...(look.hair || {}) };
}

/** SkinnedMeshes einer Teil-Datei (optional nur bestimmte) auf das Skelett der Figur binden. */
async function bindParts(scene, file, only = null) {
  if (!G.assets.has(DIR + file + '.glb')) return [];
  const gltf = await G.assets.loadGLB(DIR + file + '.glb');
  const src = G.assets.cloneSkinned(gltf.scene);
  const meshes = [];
  src.traverse((o) => { if (o.isSkinnedMesh && (!only || only.includes(o.name))) meshes.push(o); });
  const out = [];
  for (const m of meshes) {
    const bones = m.skeleton.bones.map((b) => scene.getObjectByName(b.name));
    if (bones.some((b) => !b)) continue;
    const skel = new THREE.Skeleton(bones, m.skeleton.boneInverses.map((x) => x.clone()));
    m.removeFromParent();
    m.material = m.material.clone();
    scene.add(m);
    m.bind(skel, m.bindMatrix);
    out.push(m);
  }
  return out;
}

/** Figur laden: Szene (geklont, eigene Materialien), Spiel-Clips, Sockel. */
export async function loadCharacter(lookIdOrLook) {
  const lookId = typeof lookIdOrLook === 'string' ? lookIdOrLook : (lookIdOrLook.id || lookIdOrLook.body);
  const look = typeof lookIdOrLook === 'string' ? LOOKS[lookIdOrLook] : lookIdOrLook;
  if (!look) throw new Error(`unbekannter Look: ${lookId}`);
  const [gltf, clips] = await Promise.all([G.assets.loadGLB(DIR + look.body + '.glb'), clipsFor({ ...(look.base || BASE_CLIPS), ...(look.clips || {}) })]);
  const scene = G.assets.cloneSkinned(gltf.scene);
  scene.name = 'character_' + lookId;
  await attachHead(scene, look);
  tintMaterials(scene, look);
  const sockets = {};
  for (const [socket, [boneName, pos, rot, scale = 1]] of Object.entries(SOCKETS)) {
    const bone = scene.getObjectByName(boneName);
    if (!bone) continue;
    const s = new THREE.Object3D();
    s.name = socket;
    s.position.set(pos[0], pos[1], pos[2]);
    s.rotation.set(rot[0], rot[1], rot[2]);
    s.scale.setScalar(scale);
    bone.add(s);
    sockets[socket] = s;
  }
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (look.scale && look.scale !== 1) scene.scale.setScalar(look.scale);
  fitSkinnedBounds(scene);   // feste Hüllkugel statt frustumCulled = false (Leistung, siehe skinnedBounds.js)
  return { scene, clips, sockets, look, meta: { height: (look.height || 1.8) * (look.scale || 1), speed_Run: 4.2, speed_Walk: 1.6 } };
}

// ------------------------------------------------------------------------------------------------ Dorfbewohner
/** Grundclips für NPCs (Spielnamen aus src/npcs: Idle, Walk, Run, Talk, Wave, Cower, Work). */
const NPC_CLIPS = {
  Idle: 'Idle_Loop', Walk: 'Walk_Loop', Run: 'Jog_Fwd_Loop', Talk: 'Idle_Talking_Loop', Wave: 'Yes',
  Cower: 'Crouch_Idle_Loop', Work: 'Interact',
};

const WORK = {
  smith: 'TreeChopping_Loop', chop: 'TreeChopping_Loop', farm: 'Farm_Harvest', plant: 'Farm_PlantSeed',
  water: 'Farm_Watering', table: 'PickUp_Table', kneel: 'Fixing_Kneeling', fold: 'Idle_FoldArms_Loop',
  torch: 'Idle_Torch_Loop', lantern: 'Idle_Lantern_Loop', carry: 'Walk_Carry_Loop', sit: 'Sitting_Idle_Loop',
};

const hair = (style, color) => ({ ...HAIR[style], color });
const npc = (body, tint, work, extra = {}) => ({
  body, tint, base: NPC_CLIPS, height: body.startsWith('female') ? 1.7 : 1.8, clips: { Work: WORK[work] || WORK.table, ...(extra.clips || {}) }, ...extra,
});

/**
 * Bewohner von Hallstein und Umgebung (Ids wie in src/data/text/dialogue.js). Alle Menschen: Peasant-Kleidung für
 * Handwerk und Feld, Ranger-Kleidung für Wache, Jagd und Wanderer. Farben grob nach Beruf.
 * impactWork: Zeitpunkt (s) des Schlags im Arbeitsclip (Funken/Klang der Schmiede).
 */
export const NPC_LOOKS = {
  aldric: npc('female_peasant', 0x6a5a50, 'smith', { impactWork: 0.62, height: 1.72, hair: hair('braid', 0x7a3a1c) }),     // Hedda, Schmiedin
  mirela: npc('female_peasant', 0x9a4a5e, 'table', { height: 1.68, hair: hair('female', 0x1e1612) }),                        // Tamsin, Händlerin
  oda: npc('female_ranger', 0xb9c2b0, 'kneel', { height: 1.7 }),                             // Maren, Heilerin
  bram: npc('male_ranger', 0x5d6f8f, 'fold', { height: 1.88, clips: { Idle: 'Idle_FoldArms_Loop' } }), // Hagen
  tobin: npc('male_peasant', 0x8a6e4a, 'farm', { hair: hair('male', 0x6a4a2a) }),                                              // Jorin, Bauer
  hesk: npc('male_peasant', 0x77727a, 'lantern', { clips: { Idle: 'Idle_No_Loop' }, hair: hair('beard', 0xb8b4ac) }),       // Gerlach, Gelehrter
  lys: npc('male_peasant', 0x7c8a55, 'kneel', { scale: 0.62, hair: hair('male', 0xa07a40) }),                              // Pim, Kind
  wren: npc('female_peasant', 0xa0705a, 'kneel', { scale: 0.6, hair: hair('female', 0x8a5a2a) }),                            // Ilka, Kind
  kael: npc('male_peasant', 0x6f5a3e, 'chop', { hair: hair('beard', 0x3a2618) }),
  garrick: npc('male_ranger', 0x7a5a3a, 'water'),
  senna: npc('female_ranger', 0x5f8a50, 'plant'),
  torin: npc('male_ranger', 0x7d8594, 'fold', { clips: { Idle: 'Idle_Shield_Loop' } }),
  balin: npc('male_peasant', 0x8f6a3a, 'table', { hair: hair('beard', 0x8a4a22) }),
  boran: npc('male_peasant', 0x6d6a66, 'chop', { hair: hair('beard', 0x2a2420) }),
  darin: npc('male_peasant', 0x5a4c44, 'smith', { impactWork: 0.62, hair: hair('male', 0x1a1410) }),
  elise: npc('female_peasant', 0xb08a60, 'carry', { hair: hair('braid', 0xc0904a) }),
  voran: npc('male_ranger', 0x8c8476, 'table'),
  lyra: npc('female_ranger', 0x6a4a8a, 'table'),
  theron: npc('male_ranger', 0x6a4a30, 'water'),
  kaelen: npc('male_peasant', 0x9a3a22, 'torch', { hair: false }),
  gerwin: npc('male_peasant', 0xa08a4a, 'farm', { hair: hair('beard', 0x7a7064) }),
  martha: npc('female_peasant', 0x8a6a6a, 'water', { hair: hair('braid', 0x5a3a24) }),
  veda: npc('female_peasant', 0x6a8a4a, 'plant', { hair: hair('female', 0x9a5a2a) }),
  varek: npc('male_ranger', 0x4a5a6a, 'fold'),
  // Aleit, Mutter des Helden (Prolog): sitzt geschwächt auf der Bank vor ihrer Kräuterhütte und steht nicht mehr auf
  // Der Wanderer (Vaelith, Akt I–II): ein Fremder mit hellen Augen, der an Knoten auftaucht (Story-Bibel §3.2)
  wanderer: npc('male_ranger', 0x4e5868, 'fold', { height: 1.86, recolor: 0.85, eyeGlow: 0xd8f0ff, hair: hair('male', 0xd8dce2), clips: { Idle: 'Idle_FoldArms_Loop' } }),
  wandererStation: npc('male_ranger', 0x4e5868, 'fold', { height: 1.86, recolor: 0.85, eyeGlow: 0xd8f0ff, hair: hair('male', 0xd8dce2), clips: { Idle: 'Idle_FoldArms_Loop' } }),
  wandererCrossing: npc('male_ranger', 0x4e5868, 'fold', { height: 1.86, recolor: 0.85, eyeGlow: 0xd8f0ff, hair: hair('male', 0xd8dce2), clips: { Idle: 'Idle_FoldArms_Loop' } }),
  // Orden der Stille (Hauptquest nach Vaeliths Befreiung): grau-weiße Siegelhüter
  brida: npc('female_ranger', 0xa8acb8, 'fold', { height: 1.74, hair: hair('braid', 0xd8d2c4), clips: { Idle: 'Idle_FoldArms_Loop' } }),
  anselm: npc('male_ranger', 0x8e909c, 'fold', { height: 1.84, hair: hair('beard', 0xcfcac0), clips: { Idle: 'Idle_No_Loop' } }),
  // Vaelith nach der Befreiung (Ende Akt II): derselbe Fremde, die Augen heller, das Haar fast weiß
  vaelith: npc('male_ranger', 0x4e5868, 'fold', { height: 1.86, recolor: 0.8, eyeGlow: 0xd8f0ff, hair: hair('male', 0xeef2f6), clips: { Idle: 'Idle_FoldArms_Loop' } }),
  aleit: npc('female_peasant', 0x7f8a6a, 'sit', { height: 1.66, hair: hair('braid', 0xa8a096),
    clips: { Idle: 'Sitting_Idle_Loop', Talk: 'Sitting_Idle_Loop', Wave: 'Sitting_Idle_Loop', Walk: 'Sitting_Idle_Loop', Run: 'Sitting_Idle_Loop', Death: 'Death01' } }),
};

export function hasNpcLook(id) {
  return !!NPC_LOOKS[id] && hasCharacterAssets(NPC_LOOKS[id]) && G.assets.has(ANIM_FILES.life);
}

/**
 * NPC-Figur im Format der alten Teil-Rigs: { root (Group mit userData height/radius/speed_*), animations }.
 * Die Materialien sind bereits Kopien dieser Figur (root.userData.ownMaterials).
 */
export async function loadNpcCharacter(id) {
  const look = NPC_LOOKS[id];
  const ch = await loadCharacter({ ...look, id: 'npc_' + id });
  const root = new THREE.Group();
  root.name = 'npc_' + id;
  root.add(ch.scene);
  root.userData = {
    height: ch.meta.height, radius: 0.38 * (look.scale || 1), speed_Walk: 1.25 * (look.scale || 1),
    speed_Run: 3.1 * (look.scale || 1), impact_Work: look.impactWork ?? null, ownMaterials: true, kit: true,
  };
  return { root, animations: Object.values(ch.clips) };
}
