// PlayerModel: hero visual with a uniform animation API for both sources:
//  • assets/models/hero_<cls>.glb (skinned, ARCHITECTURE §12) via GLTFLoader + SkeletonUtils.clone and an
//    AnimationMixer state machine with cross-fades;
//  • a procedural fallback hero (pivot hierarchy with the same bone/socket names, code-driven clips) when
//    the GLB is missing or fails, so the game always runs.
// API: play(name, {loop, fade, speed, once, onDone}), setLocomotion(speed), update(dt),
//      attach(socket, object3d), detach(socket), flash(color, dur), root (Object3D), dispose(),
//      setEquipment(slot, visualId|null) / applyEquipment(equipmentBySlot) / equipment (slot → visual id),
//      clipDuration(name), impactTime(name).
// Visible equipment (Brief #35): equipment.glb nodes are cloned onto the socket bones with an identity
// transform (the per-class fit scale is baked into each socket). Any helm hides the class headgear mesh.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { applyHeroRim, applyHeroRimDeep } from './heroMarker.js';
import { LOOKS, HERO_LOOKS, hasCharacterAssets, loadCharacter } from '../engine/characters/characterKit.js';
import { HeroOutfit } from './hero/outfit.js';
import { PARTS, PART_SLOTS, DEFAULT_PARTS, LEGACY_PARTS, partFile, partLook } from '../data/hero/parts.js';
import { createDyeMaterial, setDye, tickDye } from './hero/dye.js';

/** Darstellungsangaben eines Gegenstands für setEquipment (Färbung, Leuchten, Seltenheit). */
export function visualOpts(item) {
  const v = item?.visual || {};
  return { tint: v.tint, rarity: item?.rarity, dye: v.dye, glow: v.glow, glowI: v.glowI, flow: v.flow };
}
/** Schlüssel, an dem sich eine sichtbare Änderung erkennen lässt. */
export function visualKey(item) {
  const v = item?.visual;
  return v?.model ? `${v.model}|${v.tint || ''}|${item.rarity}|${JSON.stringify(v.dye || '')}|${v.glow || ''}` : '';
}

export const SOCKETS = ['socket_weapon_R', 'socket_offhand_L', 'socket_helm', 'socket_shoulder_L', 'socket_shoulder_R', 'socket_chest'];
/** Item slot → socket bone(s). Shoulder visual ids ('shoulder_c') attach as a pair (_L + _R). */
export const SLOT_SOCKETS = {
  weapon: ['socket_weapon_R'], offhand: ['socket_offhand_L'], helm: ['socket_helm'], chest: ['socket_chest'],
  shoulders: ['socket_shoulder_L', 'socket_shoulder_R'],
};
const STAGE_SMOULDER = 0.035;   // Eigenleuchten legendärer Teile in der Heldenansicht (in der Welt 0.3)
const LOOPING = new Set(['Idle', 'Run', 'Walk', 'Channel']);
const CLIP_LEN = { Roll: 0.45, Attack1: 0.45, Attack2: 0.5, Attack3: 0.6, Cast: 0.5, CastOmni: 0.6, Leap: 0.7, Hit: 0.3, Death: 1.1, Summon: 0.7, Shout: 0.7 };
const RUN_REF_SPEED = 6.2;
const WALK_REF_SPEED = 2.2;
/** Starter gear (equipment.glb visual ids by item slot) shown until the item system equips real items. */
export const STARTER_GEAR = {
  ironclad: { weapon: 'wpn_sword1h_a', offhand: 'shield_a' },
  hexweaver: { weapon: 'wpn_staff_a' },
  gravecaller: { weapon: 'wpn_wand_a' },
};
const EQUIP_GLB = 'assets/models/equipment.glb';

const CLASS_LOOK = {
  ironclad: { body: 0x7d8189, trim: 0x5e1812, skin: 0xb08a72, metal: 0.75, hood: false, bulk: 1.12 },
  hexweaver: { body: 0x26315c, trim: 0x6a3a8a, skin: 0xb8927a, metal: 0.1, hood: true, bulk: 0.92 },
  gravecaller: { body: 0x1f2b24, trim: 0xcfc4a4, skin: 0x9a9a8a, metal: 0.15, hood: true, bulk: 0.98 },
};

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();

export class PlayerModel {
  constructor(cls = 'ironclad') {
    this.cls = cls;
    this.root = new THREE.Group();
    this.root.name = 'hero_' + cls;
    this.source = 'none';
    this.sockets = {};
    this.attached = {};
    this.flashMats = [];
    this._flashT = 0; this._flashDur = 0.12;
    this._flashColor = new THREE.Color(1, 1, 1);
    this.base = 'Idle';
    this.current = null;     // {name, once, t, len, onDone, speed}
    this.locoSpeed = 0;
    this.meta = {};          // armature extras (height, impact_<Clip>, speed_Run/Walk, headgear_node)
    this.equipment = {};     // slot → visual id currently shown
    this._equipToken = {};   // slot → request counter (latest setEquipment call wins)
    this.headgear = null;    // class hood / coif mesh, hidden while a helm is worn
    this.ownedMaterials = [];
    this._warned = new Set();
  }

  /** Load the GLB if present, else build the procedural fallback. Resolves when ready. */
  async load() {
    // E3: Quaternius-Figur aus dem Charakter-Baukasten (bevorzugt), sonst altes Helden-GLB, sonst prozedural
    // Spielfigur-Überarbeitung: Grundkörper mit Kleidung und Rüstung aus Teilen (bevorzugt)
    const hero = HERO_LOOKS[this.cls];
    if (hero && G.assets.has('assets/models/characters/' + hero.body + '.glb') && G.settings?.get?.('legacyHeroModel') !== true) {
      try {
        this._fromCharacter(await loadCharacter({ ...hero, id: 'hero_' + this.cls }));
        await this.equipStarter();
        return this;
      } catch (e) {
        console.warn(`[playerModel] Heldenkörper für ${this.cls} fehlgeschlagen, nutze alten Baukasten`, e);
        this.outfit = null;
        this.root.clear();
        this.flashMats = []; this.ownedMaterials = []; this.sockets = {};
      }
    }
    const look = LOOKS[this.cls];
    if (hasCharacterAssets(look) && G.settings?.get?.('legacyHeroModel') !== true) {
      try {
        this._fromCharacter(await loadCharacter(this.cls));
        await this.equipStarter();
        return this;
      } catch (e) {
        console.warn(`[playerModel] Charakter-Baukasten für ${this.cls} fehlgeschlagen, nutze altes Modell`, e);
      }
    }
    const path = `assets/models/hero_${this.cls}.glb`;
    if (G.assets.has(path)) {
      try {
        const gltf = await G.assets.loadGLB(path);
        this._fromGLB(gltf);
        await this.equipStarter();
        return this;
      } catch (e) {
        console.warn(`[playerModel] ${path} failed, using procedural hero`, e);
      }
    }
    this._buildFallback();
    // the procedural hero has the same socket names: show the real equipment meshes when they exist
    if (G.assets.has(EQUIP_GLB)) await this.equipStarter();
    return this;
  }

  // -------------------------------------------------------------------------------------------- GLB path
  _fromGLB(gltf) {
    const obj = G.assets.cloneSkinned(gltf.scene);
    const arm = obj.getObjectByName('hero_' + this.cls) || obj.children[0] || obj;
    this.meta = { ...(arm.userData || {}) };
    const headName = this.meta.headgear_node || `${this.cls}_headgear`;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        o.frustumCulled = false; // skinned bounds are unreliable
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          this.ownedMaterials.push(m);
          applyHeroRim(m);   // warm fresnel rim: the hero reads inside a bone-white crowd (heroMarker.js)
          if (m.emissive) this.flashMats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity ?? 1 });
        }
      }
      if (SOCKETS.includes(o.name)) this.sockets[o.name] = o;
    });
    // headgear node: a SkinnedMesh, or a Group of primitives when it also carries Glow faces
    this.headgear = obj.getObjectByName(headName) || null;
    this.root.add(obj);
    this.mixer = new THREE.AnimationMixer(obj);
    this.actions = {};
    for (const clip of gltf.animations) {
      const a = this.mixer.clipAction(clip);
      if (!LOOPING.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[clip.name] = a;
    }
    this.mixer.addEventListener('finished', (e) => {
      const c = this.current;
      if (c && c.action === e.action) this._finishOnce();
    });
    this.source = 'glb';
    this._playBase('Idle', 0);
  }

  // -------------------------------------------------------------------------------------------- Charakter-Baukasten (E3)
  _fromCharacter(ch) {
    const obj = ch.scene;
    this.meta = { ...ch.meta };
    obj.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        this.ownedMaterials.push(m);
        applyHeroRim(m);
        if (m.emissive) this.flashMats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity ?? 1 });
      }
    });
    this.sockets = { ...ch.sockets };
    this.headgear = obj.getObjectByName('Male_Ranger_Head_Hood') || obj.getObjectByName('Female_Ranger_Head_Hood') || null;
    if (ch.look?.hero) {
      this.outfit = new HeroOutfit(obj, ch.look.hero);
      this.outfit.onMesh = (mesh, m) => {
        applyHeroRim(m);
        this.flashMats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity ?? 1 });
      };
      this.outfit.onDrop = (m) => { this.flashMats = this.flashMats.filter((f) => f.m !== m); };
      this.headgear = null;
    }
    this.root.add(obj);
    this.mixer = new THREE.AnimationMixer(obj);
    this.actions = {};
    for (const [name, clip] of Object.entries(ch.clips)) {
      const a = this.mixer.clipAction(clip);
      if (!LOOPING.has(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[name] = a;
    }
    this.mixer.addEventListener('finished', (e) => {
      const c = this.current;
      if (c && c.action === e.action) this._finishOnce();
    });
    this.source = 'glb';
    this.kit = true;
    this._playBase('Idle', 0);
  }

  // -------------------------------------------------------------------------------------------- fallback
  _buildFallback() {
    const look = CLASS_LOOK[this.cls] || CLASS_LOOK.ironclad;
    const mk = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.7, metalness: opts.metal ?? 0, flatShading: true, emissive: 0x000000 });
      if (opts.emissive) { m.emissive.set(opts.emissive); m.emissiveIntensity = opts.ei ?? 2; }
      this.flashMats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity });
      applyHeroRim(m);
      return m;
    };
    const body = mk(look.body, { metal: look.metal, rough: look.metal > 0.5 ? 0.45 : 0.85 });
    const trim = mk(look.trim, { rough: 0.9 });
    const skin = mk(look.skin, { rough: 0.8 });
    const dark = mk(0x1a1714, { rough: 0.9 });
    const leather = mk(0x3a2a1e, { rough: 0.85 });
    const piv = (name, parent, x, y, z) => { const o = new THREE.Group(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
    const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
      m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
    };
    const B = look.bulk;
    const rootJ = piv('root', this.root, 0, 0, 0);
    const hips = piv('hips', rootJ, 0, 0.95, 0);
    mesh(new THREE.BoxGeometry(0.42 * B, 0.22, 0.26), leather, hips, 0, 0, 0);
    const spine = piv('spine', hips, 0, 0.1, 0);
    const chest = piv('chest', spine, 0, 0.22, 0);
    mesh(new THREE.CylinderGeometry(0.25 * B, 0.2 * B, 0.5, 7), body, chest, 0, 0.08, 0);
    mesh(new THREE.BoxGeometry(0.34 * B, 0.36, 0.08), trim, chest, 0, 0.02, 0.17);  // tabard / sash
    // robe skirt for casters, tassets for the ironclad
    if (look.hood) mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.75, 8, 1, true), body, hips, 0, -0.32, 0);
    else { mesh(new THREE.BoxGeometry(0.18, 0.3, 0.06), trim, hips, 0, -0.22, 0.13); mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.2, 7), body, hips, 0, -0.12, 0); }
    const neck = piv('neck', chest, 0, 0.36, 0);
    const head = piv('head', neck, 0, 0.1, 0);
    mesh(new THREE.IcosahedronGeometry(0.13, 1), skin, head, 0, 0.08, 0.01);
    if (look.hood) {
      mesh(new THREE.ConeGeometry(0.21, 0.42, 7, 1, true), body, head, 0, 0.16, -0.02, -0.25, 0, 0);
      mesh(new THREE.SphereGeometry(0.17, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), body, head, 0, 0.08, -0.02);
    } else {
      mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.2, 8), body, head, 0, 0.12, 0);
      mesh(new THREE.BoxGeometry(0.2, 0.03, 0.04), dark, head, 0, 0.1, 0.15);   // visor slit
      mesh(new THREE.ConeGeometry(0.03, 0.18, 4), trim, head, 0, 0.3, 0);      // crest
    }
    if (this.cls === 'gravecaller') mesh(new THREE.BoxGeometry(0.14, 0.12, 0.04), trim, head, 0, 0.08, 0.13); // bone mask
    const socketHelm = piv('socket_helm', head, 0, 0.12, 0);
    const socketChest = piv('socket_chest', chest, 0, 0.1, 0);
    const arm = (side) => {
      const sx = side === 'L' ? 1 : -1;
      const sh = piv('shoulder_' + side, chest, sx * 0.27 * B, 0.28, 0);
      mesh(new THREE.SphereGeometry(0.13 * B, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), look.hood ? body : trim, sh, sx * 0.03, 0.02, 0);
      const sock = piv('socket_shoulder_' + side, sh, sx * 0.05, 0.05, 0);
      const up = piv('upperarm_' + side, sh, sx * 0.04, -0.02, 0);
      mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.3, 6), body, up, 0, -0.15, 0);
      const fo = piv('forearm_' + side, up, 0, -0.3, 0);
      mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.28, 6), look.hood ? body : leather, fo, 0, -0.14, 0);
      const hand = piv('hand_' + side, fo, 0, -0.3, 0);
      mesh(new THREE.BoxGeometry(0.08, 0.1, 0.09), look.hood ? skin : body, hand, 0, -0.02, 0);
      return { sh, up, fo, hand, sock };
    };
    const aL = arm('L'), aR = arm('R');
    const socketWeapon = piv('socket_weapon_R', aR.hand, 0, -0.05, 0.02);
    socketWeapon.rotation.x = Math.PI / 2;
    const socketOff = piv('socket_offhand_L', aL.fo, 0.09, -0.15, 0);
    const leg = (side) => {
      const sx = side === 'L' ? 1 : -1;
      const th = piv('thigh_' + side, hips, sx * 0.12, -0.08, 0);
      mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.42, 6), look.hood ? dark : body, th, 0, -0.21, 0);
      const sh = piv('shin_' + side, th, 0, -0.42, 0);
      mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.4, 6), look.hood ? dark : body, sh, 0, -0.2, 0);
      const ft = piv('foot_' + side, sh, 0, -0.42, 0);
      mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24), leather, ft, 0, 0.02, 0.05);
      return { th, sh, ft };
    };
    const lL = leg('L'), lR = leg('R');
    this.rig = { root: rootJ, hips, spine, chest, neck, head, aL, aR, lL, lR };
    this.sockets = { socket_weapon_R: socketWeapon, socket_offhand_L: socketOff, socket_helm: socketHelm, socket_chest: socketChest, socket_shoulder_L: aL.sock, socket_shoulder_R: aR.sock };
    // cape for the ironclad
    if (!look.hood) {
      const cape = mesh(new THREE.PlaneGeometry(0.46, 0.85, 1, 3), new THREE.MeshStandardMaterial({ color: look.trim, side: THREE.DoubleSide, roughness: 1 }), chest, 0, -0.18, -0.2, 0.12, 0, 0);
      this.rig.cape = cape;
    }
    this._defaultGear(look);
    this.source = 'procedural';
    this.phase = 0;
  }

  /** Starter weapon / off-hand for the fallback hero (exercises the equipment API). */
  _defaultGear(look) {
    const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.5, metalness: o.m ?? 0.6, flatShading: true, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1 });
    const g = new THREE.Group();
    if (this.cls === 'ironclad') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.02), m(0xb8bcc4, { m: 0.85, r: 0.3 }));
      blade.position.y = 0.6;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.06), m(0x5a4a30));
      guard.position.y = 0.12;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 5), m(0x3a2a1e, { m: 0 }));
      g.add(blade, guard, grip);
      this.attach('socket_weapon_R', g);
      const sh = new THREE.Group();
      const board = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 8), m(0x5a3f2a, { m: 0.1, r: 0.8 }));
      board.rotation.z = Math.PI / 2;
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), m(0x8a8d94, { m: 0.9, r: 0.35 }));
      boss.position.x = 0.05;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 4, 12), m(0x6a6d74, { m: 0.9 }));
      rim.rotation.y = Math.PI / 2;
      sh.add(board, boss, rim);
      this.attach('socket_offhand_L', sh);
    } else {
      const glowC = this.cls === 'hexweaver' ? 0x6ab0ff : 0x7aff9a;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, this.cls === 'hexweaver' ? 1.6 : 0.55, 5), m(0x3a2a1e, { m: 0, r: 0.8 }));
      shaft.position.y = this.cls === 'hexweaver' ? 0.3 : 0.2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(this.cls === 'hexweaver' ? 0.09 : 0.06, 0), m(glowC, { e: glowC, ei: 3, m: 0.1 }));
      gem.position.y = this.cls === 'hexweaver' ? 1.15 : 0.52;
      g.add(shaft, gem);
      if (this.cls === 'gravecaller') {
        const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), m(0xd8ceb0, { m: 0, r: 0.7 }));
        skull.position.y = 0.45;
        g.add(skull);
      }
      this.attach('socket_weapon_R', g);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }

  // -------------------------------------------------------------------------------------------- equipment
  /** Clone an equipment visual by id from equipment.glb (null if unavailable). */
  async equipmentMesh(id) {
    if (!G.assets.has(EQUIP_GLB)) return null;
    try {
      const gltf = await G.assets.loadGLB(EQUIP_GLB);
      const node = gltf.scene.getObjectByName(id);
      if (!node) return null;
      const o = node.clone(true);
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      return o;
    } catch (e) { this._warnOnce('equip', '[playerModel] equipment.glb failed: ' + e.message); return null; }
  }

  /** Attach the class starter gear (by slot, from STARTER_GEAR). */
  async equipStarter() {
    const gear = STARTER_GEAR[this.cls] || {};
    const jobs = Object.entries(gear).map(([slot, id]) => this.setEquipment(slot, id));
    if (this.outfit) for (const slot of PART_SLOTS) if (!this.outfit.worn[slot] && DEFAULT_PARTS[slot]) jobs.push(this.setEquipment(slot, null));
    await Promise.all(jobs);
  }

  /** Teile-Pfad (Heldenkörper): Teil aus dem Katalog, ein alter equipment.glb-Name über LEGACY_PARTS, sonst Grundkleidung. */
  async _setPart(slot, visualId, opts) {
    const id = visualId && (PARTS[visualId] ? visualId : LEGACY_PARTS[visualId]);
    const sockets = SLOT_SOCKETS[slot];
    if (visualId && !id && sockets) {
      // noch kein Teil für dieses alte Modell: starr am Sockel wie bisher, darunter die Grundkleidung
      const ok = await this._setRigid(slot, visualId, opts);
      if (DEFAULT_PARTS[slot]) await this.outfit.set(slot, DEFAULT_PARTS[slot]);
      else await this.outfit.set(slot, null);
      this.outfit.hairHidden = slot === 'helm' ? ok : this.outfit.hairHidden;
      this.outfit._refresh();
      return ok;
    }
    if (sockets) for (const s of sockets) this.detach(s);
    if (slot === 'helm') this.outfit.hairHidden = false;
    const show = id || DEFAULT_PARTS[slot] || null;
    const ok = await this.outfit.set(slot, show, opts && (opts.dye || opts.glow) ? opts : null);
    if (id) this.equipment[slot] = visualId; else delete this.equipment[slot];
    return ok;
  }

  /** Starres Teil aus dem Katalog (Waffe, Schild) mit Färbematerial am Sockel. */
  async _setRigidPart(slot, id, opts) {
    const sockets = SLOT_SOCKETS[slot];
    const token = (this._equipToken[slot] = (this._equipToken[slot] || 0) + 1);
    const gltf = await G.assets.loadGLB(partFile(id), { force: true }).catch(() => null);
    if (!gltf || token !== this._equipToken[slot]) return false;
    const o = gltf.scene.clone(true);
    const m = createDyeMaterial(partLook(id, opts && (opts.dye || opts.glow) ? opts : null));
    o.traverse((x) => { if (x.isMesh) { x.material = m; x.castShadow = true; } });
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    o.userData.noHeroRim = true;
    applyHeroRim(m);
    this.attach(sockets[0], o);
    this.flashMats.push({ m, base: m.emissive.clone(), baseI: m.emissiveIntensity ?? 1 });
    o.userData.ownMaterial = m;
    this.equipment[slot] = id;
    return true;
  }

  /**
   * Show an equipment visual in an item slot (weapon | offhand | helm | chest | shoulders), or clear it
   * with null. visualId = equipment.glb node id (item.visual.model): 'wpn_axe2h_b', 'shield_c', 'helm_d',
   * 'chest_b', 'shoulder_c' (attaches shoulder_c_L + shoulder_c_R). Other slots (gloves, rings…) have no
   * on-body model and are ignored. Any helm hides the class headgear (hood / coif). Resolves to true when
   * the visual is shown. Concurrent calls for one slot: the latest wins.
   */
  async setEquipment(slot, visualId = null, opts = {}) {
    if (this.outfit && PART_SLOTS.includes(slot)) return this._setPart(slot, visualId, opts);
    if (this.outfit && visualId && PARTS[visualId]?.rigid) return this._setRigidPart(slot, visualId, opts);
    return this._setRigid(slot, visualId, opts);
  }

  async _setRigid(slot, visualId = null, opts = {}) {
    const sockets = SLOT_SOCKETS[slot];
    if (!sockets) return false;
    const token = (this._equipToken[slot] = (this._equipToken[slot] || 0) + 1);
    if (!visualId) {
      for (const s of sockets) this.detach(s);
      delete this.equipment[slot];
      if (slot === 'helm') this._updateHeadgear();
      return true;
    }
    const pair = sockets.length === 2;
    const base = pair ? String(visualId).replace(/_[LR]$/, '') : visualId;
    const ids = pair ? [base + '_L', base + '_R'] : [visualId];
    const meshes = await Promise.all(ids.map((id) => this.equipmentMesh(id)));
    if (token !== this._equipToken[slot]) return false;          // superseded while loading
    if (meshes.some((m) => !m)) {
      this._warnOnce('vis:' + visualId, `[playerModel] equipment visual "${visualId}" not found`);
      return false;
    }
    sockets.forEach((s, i) => this.attach(s, meshes[i]));
    // pass 3 (inventory): item.visual.tint multiplies the vertex-coloured Body material (same as icons / ground drops);
    // attach() already gave these meshes their own material copies
    if (opts.tint) {
      const tint = new THREE.Color(opts.tint);
      for (const m of meshes) m.traverse((o) => { if (o.isMesh && o.userData.heroRimCloned) for (const x of Array.isArray(o.material) ? o.material : [o.material]) if (/body/i.test(x.name || '') && x.color) x.color.multiply(tint); });
    }
    // fix round: a worn legendary / unique smoulders (ember / gold emissive on its Body material — blooms in the post pass)
    const glow = opts.rarity === 'legendary' ? 0xff4a0c : opts.rarity === 'unique' ? 0xd99a2a : 0;
    if (glow) {
      for (const m of meshes) m.traverse((o) => { if (o.isMesh && o.userData.heroRimCloned) for (const x of Array.isArray(o.material) ? o.material : [o.material]) if (/body/i.test(x.name || '') && x.emissive) { x.emissive.setHex(glow); x.userData.smoulder = 0.3; x.emissiveIntensity = this.staged ? STAGE_SMOULDER : 0.3; } });
    }
    this.equipment[slot] = pair ? base : visualId;
    if (slot === 'helm') this._updateHeadgear();
    return true;
  }

  /**
   * Mirror a character's equipment ({slot: item}) on the model: every visual slot shows item.visual.model
   * (or nothing). An empty / missing equipment object keeps the class starter gear.
   */
  async applyEquipment(equipment) {
    const has = equipment && Object.values(equipment).some((it) => it && it.visual && it.visual.model);
    if (!has) return this.equipStarter();
    const slots = new Set([...Object.keys(SLOT_SOCKETS), ...(this.outfit ? PART_SLOTS : [])]);
    await Promise.all([...slots].map((slot) => this.setEquipment(slot, equipment[slot]?.visual?.model || null, visualOpts(equipment[slot]))));
  }

  /** Farben eines getragenen Teils ändern, ohne es neu zu laden (Färben, Outfit-Studio). */
  recolor(slot, look) {
    if (this.outfit?.worn[slot]) return this.outfit.recolor(slot, look);
    const o = this.attached[SLOT_SOCKETS[slot]?.[0]];
    const m = o?.userData.ownMaterial;
    if (m && this.equipment[slot]) setDye(m, partLook(this.equipment[slot], look));
  }

  _updateHeadgear() { if (this.headgear) this.headgear.visible = !this.equipment.helm; }

  /** Attach an Object3D to a socket bone (replaces what was there). */
  attach(socket, obj) {
    const s = this.sockets[socket];
    if (!s) { this._warnOnce('socket:' + socket, `[playerModel] no socket ${socket}`); return false; }
    this.detach(socket);
    s.add(obj);
    obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // equipment shares its materials with the equipment.glb cache: the hero's copies get the readability rim
    if (!obj.userData.noHeroRim) applyHeroRimDeep(obj, true);
    this.attached[socket] = obj;
    return true;
  }

  /** Remove and return what is attached to a socket. */
  detach(socket) {
    const o = this.attached[socket];
    if (o) {
      o.parent?.remove(o);
      delete this.attached[socket];
      if (o.userData.ownMaterial) { this.flashMats = this.flashMats.filter((f) => f.m !== o.userData.ownMaterial); o.userData.ownMaterial.dispose(); }
      // free the rim copies made in attach() (the cached originals stay untouched)
      o.traverse((c) => { if (c.isMesh && c.userData.heroRimCloned) { for (const m of Array.isArray(c.material) ? c.material : [c.material]) m.dispose(); } });
    }
    return o || null;
  }

  // -------------------------------------------------------------------------------------------- animation
  /** Does the model have this clip? (procedural fallback supports all standard names) */
  has(name) { return this.source === 'procedural' ? true : !!(this.actions && this.actions[name]); }

  /** Clip length in seconds at speed 1 (GLB clip duration, or the procedural clip length). */
  clipDuration(name) {
    const a = this.actions && this.actions[name];
    return a ? a.getClip().duration : (CLIP_LEN[name] || 0.5);
  }

  /** Damage frame of a clip in seconds (GLB extras impact_<Clip>), or ~45 % of the clip. */
  impactTime(name) {
    const v = this.meta['impact_' + name];
    return Number.isFinite(v) ? v : this.clipDuration(name) * 0.45;
  }

  /**
   * Play a clip. opts: {loop, fade (s), speed, once (play once then return to locomotion), onDone}.
   * Non-looping clips default to once.
   */
  play(name, opts = {}) {
    const once = opts.once ?? !LOOPING.has(name);
    const fade = opts.fade ?? 0.15;
    const speed = opts.speed ?? 1;
    if (!once && (name === 'Idle' || name === 'Run' || name === 'Walk')) { this.base = name; if (!this.current) this._playBase(name, fade); return; }
    if (this.source === 'glb') {
      const a = this.actions[name];
      if (!a) {
        this._warnOnce(name, `[playerModel] missing clip ${name}`);
        if (opts.onDone) setTimeout(opts.onDone, (CLIP_LEN[name] || 0.4) * 1000 / speed);
        return;
      }
      const prev = this.current ? this.current.action : this._baseAction;
      a.reset();
      a.setEffectiveTimeScale(speed);
      a.setEffectiveWeight(1);
      if (opts.loop || !once) { a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; }
      else { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      a.play();
      if (prev && prev !== a) prev.crossFadeTo(a, fade, false);
      this.current = once ? { name, action: a, once: true, onDone: opts.onDone } : { name, action: a, once: false };
    } else {
      this.current = { name, once, t: 0, len: (CLIP_LEN[name] || 0.5) / speed, speed, onDone: opts.onDone, fade };
    }
  }

  /** Stop any override clip and return to locomotion. */
  stopOverride(fade = 0.15) {
    if (!this.current) return;
    const c = this.current;
    this.current = null;
    if (this.source === 'glb') this._playBase(this.base, fade, c.action);
  }

  _finishOnce() {
    const c = this.current;
    if (!c) return;
    if (c.name === 'Death') { const cb = c.onDone; c.onDone = null; cb?.(); return; } // stay down
    this.current = null;
    if (this.source === 'glb') this._playBase(this.base, 0.18, c.action);
    c.onDone?.();
  }

  _playBase(name, fade, from) {
    if (this.source !== 'glb') return;
    const a = this.actions[name] || this.actions.Idle;
    if (!a) return;
    const prev = from || this._baseAction;
    if (prev === a && a.isRunning()) return;
    a.reset(); a.setLoop(THREE.LoopRepeat, Infinity); a.setEffectiveWeight(1); a.play();
    if (prev && prev !== a) prev.crossFadeTo(a, fade, false);
    this._baseAction = a;
    this._baseName = name;
  }

  /** Locomotion blend input (m/s). Chooses Idle / Walk / Run and scales the run cycle. */
  setLocomotion(speed) {
    this.locoSpeed = speed;
    const want = speed > 3.2 ? 'Run' : speed > 0.4 ? (this.has('Walk') ? 'Walk' : 'Run') : 'Idle';
    if (want !== this.base) { this.base = want; if (!this.current) this._playBase(want, 0.16); }
    if (this.source === 'glb' && this._baseAction && (this._baseName === 'Run' || this._baseName === 'Walk')) {
      // play the cycle at the speed its planted feet were authored for (GLB extras speed_Run / speed_Walk)
      const ref = this._baseName === 'Run' ? (this.meta.speed_Run || RUN_REF_SPEED) : (this.meta.speed_Walk || WALK_REF_SPEED);
      this._baseAction.setEffectiveTimeScale(Math.max(0.5, Math.min(1.6, speed / ref)));
    }
  }

  /** Auf der Bühne der Heldenansicht: aus der Nähe glimmt Legendäres nur noch leise, sonst überstrahlt es seine eigene Form. */
  setStaged(on) {
    this.staged = on;
    this.root.traverse((o) => { if (o.isMesh) for (const x of Array.isArray(o.material) ? o.material : [o.material]) if (x.userData?.smoulder) x.emissiveIntensity = on ? STAGE_SMOULDER : x.userData.smoulder; });
  }

  /** Brief emissive hit flash. */
  flash(color = 0xffffff, dur = 0.12) {
    this._flashColor.set(color);
    this._flashT = dur; this._flashDur = dur;
  }

  /** Persistent emissive glow (Wrath of Iron avatar): k 0 (off) .. 1, eased in update(). */
  setGlow(color = 0xff6a20, k = 0) {
    (this._glowColor || (this._glowColor = new THREE.Color())).set(color);
    this._glowTarget = Math.max(0, Math.min(1, k));
  }

  update(dt) {
    if (this.outfit) tickDye();
    if (this.mixer) this.mixer.update(dt);
    else if (this.rig) this._animateFallback(dt);
    // flash decay + persistent glow (eased)
    const gt = this._glowTarget || 0;
    if (gt > 0 || this._glowK > 0) this._glowK = Math.abs(gt - (this._glowK || 0)) < 0.01 ? gt : (this._glowK || 0) + (gt - (this._glowK || 0)) * Math.min(1, dt * 6);
    const gk = this._glowK || 0;
    if (this._flashT > 0 || this._flashWas || gk > 0 || this._glowWas) {
      this._flashT = Math.max(0, this._flashT - dt);
      const k = this._flashDur > 0 ? this._flashT / this._flashDur : 0;
      for (const f of this.flashMats) {
        f.m.emissive.copy(f.base);
        if (gk > 0) f.m.emissive.lerp(this._glowColor, gk);
        f.m.emissive.lerp(this._flashColor, k);
        f.m.emissiveIntensity = f.baseI + k * 1.5 + gk * 0.9;   // 2.5 turned the hurt hero into a solid pink silhouette
      }
      this._flashWas = this._flashT > 0;
      this._glowWas = gk > 0;
    }
  }

  /**
   * Position the hero atop a rideable mount and pose the lower body into a seated horseback posture.
   * Called each frame after `update(dt)` (and when mounting/dismounting).
   */
  applyMountPose(mount) {
    if (!mount) {
      if (this._wasMounted) {
        this._wasMounted = false;
        this.root.position.set(0, 0, 0);
        this.root.rotation.set(0, 0, 0);
        if (this.mixer) this.mixer.update(0.001);
      }
      return;
    }

    this._wasMounted = true;
    const off = mount.getRiderRootOffset
      ? mount.getRiderRootOffset()
      : (mount.species?.mountOffset || { y: 0.85, z: -0.06 });
    this.root.position.set(0, off.y ?? 0.85, off.z ?? -0.06);

    if (!this._rideBones) {
      // Knochennamen: altes Heldenmodell (thigh_L …) oder Quaternius-Skelett (thigh_l, calf_l …)
      const bone = (...names) => { for (const n of names) { const b = this.root.getObjectByName(n); if (b) return b; } return null; };
      this._rideBones = {
        hips: bone('hips', 'pelvis'),
        spine: bone('spine', 'spine_02'),
        thighL: bone('thigh_L', 'thigh_l'),
        thighR: bone('thigh_R', 'thigh_r'),
        shinL: bone('shin_L', 'calf_l'),
        shinR: bone('shin_R', 'calf_r'),
        footL: bone('foot_L', 'foot_l'),
        footR: bone('foot_R', 'foot_r'),
        armL: bone('upperarm_L', 'upperarm_l'),
        forearmL: bone('forearm_L', 'lowerarm_l'),
      };
    }

    const b = this._rideBones;
    if (this.kit) { this._kitMountPose(b, mount); return; }
    // Seated straddle pose: thighs angled forward and spread around the mount's barrel, knees bent into stirrups
    const wide = mount?.species?.mountLegSpread || 1;
    if (b.thighL) b.thighL.rotation.set(-1.12, 0.22 * wide, 0.42 * wide);
    if (b.thighR) b.thighR.rotation.set(-1.12, -0.22 * wide, -0.42 * wide);
    if (b.shinL) b.shinL.rotation.set(1.15, 0, -0.14 * wide);
    if (b.shinR) b.shinR.rotation.set(1.15, 0, 0.14 * wide);
    if (b.footL) b.footL.rotation.set(-0.12, 0, 0);
    if (b.footR) b.footR.rotation.set(-0.12, 0, 0);

    // Subtle rider torso lean & rein hand when not playing an attack/cast animation
    if (!this.current) {
      const moving = (G.player?.speed || 0) > 0.35;
      if (b.spine) b.spine.rotation.x = moving ? 0.14 : 0.04;
      if (b.armL) {
        b.armL.rotation.x = -0.55;
        b.armL.rotation.z = 0.12;
      }
      if (b.forearmL) {
        b.forearmL.rotation.x = -0.65;
      }
    }
  }

  /**
   * Reithaltung für das Quaternius-Skelett: Knochen werden auf Richtungen im Modellraum ausgerichtet (Figur blickt
   * nach +Z, links = +X). Unabhängig von den Ruheachsen der Knochen, läuft nach dem Mixer und überschreibt nur Beine
   * (und ohne Angriff/Zauber Oberkörper und Zügelhand).
   */
  _kitMountPose(b, mount) {
    const fig = this.root.children.find((c) => c.name?.startsWith('character_')) || this.root;
    fig.updateMatrixWorld(true);
    const figQ = fig.getWorldQuaternion(_q1);
    const aim = (bone, child, x, y, z) => {
      if (!bone || !child) return;
      const from = _v2.setFromMatrixPosition(child.matrixWorld).sub(_v1.setFromMatrixPosition(bone.matrixWorld)).normalize();
      const to = _v3.set(x, y, z).normalize().applyQuaternion(figQ);
      const delta = _q2.setFromUnitVectors(from, to);
      const boneWorld = bone.getWorldQuaternion(_q3);
      const parentWorld = bone.parent.getWorldQuaternion(_q4);
      bone.quaternion.copy(parentWorld.invert().multiply(delta.multiply(boneWorld)));
      bone.updateMatrixWorld(true);
    };
    const kid = (bone) => bone?.children.find((c) => c.isBone) || null;
    const wide = mount?.species?.mountLegSpread || 1;
    aim(b.thighL, b.shinL, 0.42 * wide, -0.32, 0.85);
    aim(b.thighR, b.shinR, -0.42 * wide, -0.32, 0.85);
    aim(b.shinL, b.footL, 0.18 * wide, -1, -0.12);
    aim(b.shinR, b.footR, -0.18 * wide, -1, -0.12);
    if (this.current) return;      // Angriff/Zauber: Oberkörper gehört der Animation
    const moving = (G.player?.speed || 0) > 0.35;
    if (b.spine) { b.spine.rotateOnWorldAxis(_v3.set(1, 0, 0).applyQuaternion(figQ), moving ? 0.12 : 0.03); b.spine.updateMatrixWorld(true); }
    aim(b.armL, b.forearmL, 0.12, -0.85, 0.5);
    aim(b.forearmL, kid(b.forearmL), -0.15, -0.15, 1);
  }

  // procedural clips for the fallback hero
  _animateFallback(dt) {
    const r = this.rig;
    const sp = this.locoSpeed;
    const runK = Math.min(1, sp / RUN_REF_SPEED);
    this.phase += dt * (sp > 0.3 ? 1.75 + sp * 0.95 : 1.4);
    const ph = this.phase;
    // base pose
    let legSwing = 0, armSwing = 0, bob = 0, lean = 0, breathe = 0;
    if (sp > 0.3) { legSwing = 0.85 * runK + 0.2; armSwing = 0.75 * runK + 0.15; bob = Math.abs(Math.sin(ph)) * 0.07 * runK; lean = 0.2 * runK; }
    else breathe = Math.sin(ph * 1.2) * 0.025;
    const s = Math.sin(ph);
    r.lL.th.rotation.x = s * legSwing; r.lR.th.rotation.x = -s * legSwing;
    r.lL.sh.rotation.x = Math.max(0, -Math.cos(ph)) * legSwing * 1.1; r.lR.sh.rotation.x = Math.max(0, Math.cos(ph)) * legSwing * 1.1;
    r.aL.up.rotation.x = -s * armSwing; r.aR.up.rotation.x = s * armSwing;
    r.aL.up.rotation.z = 0.12; r.aR.up.rotation.z = -0.12;
    r.aL.fo.rotation.x = -0.35 - runK * 0.5; r.aR.fo.rotation.x = -0.35 - runK * 0.5;
    r.hips.position.y = 0.95 + bob - (sp > 0.3 ? 0.03 : 0);
    r.spine.rotation.x = lean; r.chest.rotation.y = s * 0.12 * runK;
    r.chest.scale.set(1 + breathe, 1 + breathe * 0.5, 1 + breathe);
    r.head.rotation.x = -lean * 0.6;
    r.root.rotation.set(0, 0, 0);
    r.root.position.set(0, 0, 0);
    r.hips.rotation.set(0, 0, 0);
    if (r.cape) r.cape.rotation.x = 0.12 + runK * 0.65 + Math.sin(ph * 2) * 0.05 * runK;
    // override clip
    const c = this.current;
    if (c) {
      c.t += dt;
      const u = Math.min(1, c.t / Math.max(0.01, c.len));
      const e = Math.sin(u * Math.PI);
      switch (c.name) {
        case 'Roll': {
          // forward somersault around the hips, tucked
          const tuck = Math.sin(Math.min(1, u * 1.15) * Math.PI);
          r.hips.rotation.x = u * Math.PI * 2;
          r.hips.position.y = 0.95 - 0.42 * tuck;
          r.lL.th.rotation.x = r.lR.th.rotation.x = -1.7 * tuck;
          r.lL.sh.rotation.x = r.lR.sh.rotation.x = 2.1 * tuck;
          r.aL.up.rotation.x = r.aR.up.rotation.x = -1.3 * tuck;
          r.spine.rotation.x = 0.7 * tuck;
          r.head.rotation.x = 0.4 * tuck;
          break;
        }
        case 'Attack1': case 'Attack2': case 'Attack3': {
          const wind = u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65;
          const dir = c.name === 'Attack2' ? -1 : 1;
          r.aR.up.rotation.x = -2.4 * wind + (u > 0.35 ? (u - 0.35) * 3.5 : 0);
          r.aR.up.rotation.z = -0.3 * dir;
          r.chest.rotation.y = dir * (0.6 * wind - (u > 0.35 ? 0.9 * (u - 0.35) : 0));
          r.spine.rotation.x = 0.15 + e * 0.15;
          break;
        }
        case 'Cast': case 'CastOmni': case 'Summon': case 'Shout': case 'Channel': {
          const up = c.name === 'CastOmni' || c.name === 'Summon' || c.name === 'Shout';
          r.aL.up.rotation.x = r.aR.up.rotation.x = (up ? -2.6 : -1.5) * e;
          r.aL.up.rotation.z = 0.5 * e; r.aR.up.rotation.z = -0.5 * e;
          r.spine.rotation.x = up ? -0.2 * e : 0.1 * e;
          if (c.name === 'Channel') c.t %= c.len;
          break;
        }
        case 'Leap': r.root.position.y = Math.sin(u * Math.PI) * 1.4; r.lL.th.rotation.x = r.lR.th.rotation.x = -0.9 * e; break;
        case 'Hit': r.spine.rotation.x = -0.35 * e; r.head.rotation.x = -0.3 * e; break;
        case 'Death': {
          const k = Math.min(1, u * 1.2);
          r.root.rotation.x = -k * Math.PI / 2;
          r.root.position.y = 0.15 * k;
          r.root.position.z = -0.6 * k;
          break;
        }
        default: break;
      }
      if (u >= 1 && c.once !== false && c.name !== 'Channel') {
        if (c.name === 'Death') { if (c.onDone) { const cb = c.onDone; c.onDone = null; cb(); } c.t = c.len; }
        else { this.current = null; c.onDone?.(); }
      }
    }
  }

  _warnOnce(key, msg) { if (!this._warned.has(key)) { this._warned.add(key); console.warn(msg); } }

  dispose() {
    this.root.parent?.remove(this.root);
    // never dispose resources shared with the GLB cache (hero skeleton geometry, equipment meshes)
    const shared = (r) => G.assets && G.assets.isShared(r);
    const skeletons = new Set();
    this.root.traverse((o) => {
      if (!o.isMesh || o.userData.xrayTwin) return;   // x-ray twins share geometry, skeleton and one global material
      // SkeletonUtils.clone gives every cloned SkinnedMesh its own Skeleton, whose bone texture (DataTexture)
      // lives on the GPU until skeleton.dispose() — without this each hero swap leaked one texture per mesh
      if (o.isSkinnedMesh && o.skeleton) skeletons.add(o.skeleton);
      if (this.source === 'procedural' && !shared(o.geometry)) o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!shared(m)) m.dispose();
    });
    for (const sk of skeletons) sk.dispose();
    if (this.mixer) { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); }
  }
}
