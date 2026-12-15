// G.npcs — townsfolk (Brief #95, DESIGN §11): the eight NPC part-rigs (assets/models/rigs/npc*.glb, no skinning:
// every joint carries its rigid part) with AnimationMixer clips (Idle, Walk, Talk, Wave, Cower, Work, Run), idle /
// work / wander behaviours, hover pick (camera ray vs. a vertical cylinder per NPC / interactable), emissive hover
// highlight, name + title label on the 2D overlay, quest marks (! / ?) over givers, click → walk to → face →
// dialogue (G.dialogue). Town objects listed by the area build (`built.interactables`: stash chest, waypoint stone)
// use the same hover / click / walk-to flow.
//
//   G.npcs.spawn(id, x, z, rot, {mode: 'idle'|'work'|'wander', wander: [[x, z]…], workEvery, talkEvery, parent})
//        → Promise<Npc>   (ids: aldric, mirela, oda, bram, tobin, hesk, lys, wren)
//   G.npcs.get(id) → Npc | null · list · pos(id) → {x, z} | null · remove(id) · interact(id)
//   Npc: {id, name, title, pos, rot, root, walkTo(x, z, {run}) → Promise, play(clip), face(x, z), say(text, s)}
//   Events: 'npc:interact' {id} (clicked + reached), 'npc:talk' {id} (dialogue finished, from ui/dialogue.js)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { NPCS } from '../data/text/dialogue.js';
import { QUESTS } from '../data/text/quests.js';
import { setGlow } from '../world/areas/townKit.js';
import { VillagerAI, VillageClock, TOWN_POIS } from './villagerAI.js?v=83';
import { poiRegistry } from './poiRegistry.js';
import { npcMemory } from './npcMemory.js';
import { npcSocial } from './npcSocial.js';
import { npcDialogue } from './npcDialogueEngine.js';
import { wendelauenMigration } from './wendelauenMigration.js';
import { pushOutNpc, state as wsState } from '../worldsys/common.js';
import { hasNpcLook, loadNpcCharacter } from '../engine/characters/characterKit.js';
import { groundY } from '../world/ground.js';

export const NPC_RIGS = {
  aldric: 'npcSmith', mirela: 'npcMerchant', oda: 'npcHealer', bram: 'npcCaptain',
  tobin: 'npcVillagerMan', hesk: 'npcElder', lys: 'npcChild', wren: 'npcWren',
  kael: 'npcVillagerMan', garrick: 'npcCaptain', senna: 'npcWren',
  torin: 'npcCaptain', balin: 'npcMerchant',
  boran: 'npcSmith', darin: 'npcVillagerMan', elise: 'npcMerchant',
  voran: 'npcSmith', lyra: 'npcHealer', theron: 'npcCaptain', kaelen: 'npcElder',
  gerwin: 'npcVillagerMan', martha: 'npcHealer', veda: 'npcWren',
  varek: 'npcCaptain',
  aleit: 'npcHealer',
  wanderer: 'npcElder', wandererStation: 'npcElder', wandererCrossing: 'npcElder', vaelith: 'npcElder', brida: 'npcCaptain', anselm: 'npcElder',
};
const EXTRA_NPCS = {
  varek: { name: 'Hauptmann Varek', title: 'Expeditionsleiter & Kommandant' },
  kael: { name: 'Kael', title: 'Holzfäller & Zimmermann' },
  garrick: { name: 'Garrick', title: 'Stallmeister & Tierhüter' },
  senna: { name: 'Senna', title: 'Hain-Hüterin & Sammlerin' },
  torin: { name: 'Torin', title: 'Schildwache der Bastion' },
  balin: { name: 'Balin', title: 'Schankwirt & Braumeister' },
  boran: { name: 'Boran Felsbrecher', title: 'Steinbrecher & Bergmann' },
  darin: { name: 'Darin Eisenarm', title: 'Schmiedegeselle' },
  elise: { name: 'Elise', title: 'Schankmaid & Brauerin' },
  voran: { name: 'Meister Voran', title: 'Meister-Steinmetz & Architekt' },
  lyra: { name: 'Lyra Nachtschatten', title: 'Erz-Alchemistin & Botanikerin' },
  theron: { name: 'Theron Eisenfaust', title: 'Groß-Bestienmeister' },
  kaelen: { name: 'Kaelen der Glutwächter', title: 'Flammen-Akolyth' },
  gerwin: { name: 'Bauer Gerwin', title: 'Gutsverwalter & Kornbauer' },
  martha: { name: 'Bäuerin Martha', title: 'Viehhirtin & Tierpflegerin' },
  veda: { name: 'Veda Grünfinger', title: 'Meister-Pflanzerin & Pomologin' },
};
const FONT_DISPLAY = '"Cinzel", "Trajan Pro", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
const FONT_BODY = '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const TAU = Math.PI * 2;
const _ray = new THREE.Raycaster();
const _v = new THREE.Vector3();
const _npcSlide = { x: 0, z: 0, blocked: false };
const wrapAngle = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

/**
 * Figur eines Bewohners laden: Quaternius-Figur aus dem Charakter-Baukasten (E3), sonst das alte Teil-Rig.
 * → { root, animations, kit, speedRun } – bei kit ist root bereits eine eigene Kopie, sonst die geteilte GLB-Szene
 * (Aufrufer klonen sie). Auch für Quest-Szenen (quests/worldQuests.js).
 */
export async function loadNpcFigure(id, rig = NPC_RIGS[id]) {
  if (hasNpcLook(id) && G.settings?.get?.('legacyNpcModels') !== true) {
    try {
      const f = await loadNpcCharacter(id);
      return { ...f, kit: true, speedRun: f.root.userData.speed_Run };
    } catch (e) {
      console.warn(`[npcs] Baukasten-Figur für ${id} fehlgeschlagen, nutze Teil-Rig`, e);
    }
  }
  const gltf = await G.assets.loadGLB(`assets/models/rigs/${rig}.glb`);
  const root = gltf.scene.getObjectByName(rig) || gltf.scene.children[0];
  return { root, scene: gltf.scene, animations: gltf.animations || [], kit: false, speedRun: gltf.scene.userData?.speed_Run };
}

export class Npc {
  constructor(id, root, gltf, spot) {
    this.id = id;
    const meta = NPCS[id] || EXTRA_NPCS[id] || { name: id, title: '' };
    this.name = meta.name; this.title = meta.title || '';
    this.root = root;
    this.pos = { x: spot.x, z: spot.z };
    this.rot = spot.rot ?? 0;
    this.targetRot = this.rot;
    this.origin = { x: spot.x, z: spot.z, rot: this.rot };
    this.home = { x: spot.x, z: spot.z, rot: this.rot };
    this.opts = spot;
    this.mode = spot.mode || 'idle';
    const ud = root.userData || {};
    this.height = ud.height || 1.7;
    this.radius = ud.radius || 0.4;
    this.walkSpeed = ud.speed_Walk || 1.05;
    this.runSpeed = ud.speed_Run || this.walkSpeed * 2.6;
    this.impactWork = ud.impact_Work ?? null;
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const clip of gltf.animations || []) this.actions[clip.name] = this.mixer.clipAction(clip);
    this.current = null; this.clip = null;
    this.path = []; this.moving = false; this.running = false; this._arrive = null;
    this.waitT = 1 + Math.random() * 3; this.wpIdx = 0;
    this.altT = (spot.workEvery || spot.talkEvery || 0) * (0.4 + Math.random() * 0.6);
    this.talking = false; this.hold = false;
    this._stuckTimer = 0;
    this._blockedT = 0;
    this.glow = 0; this.mats = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = false;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      // Baukasten-Figuren haben schon eigene Materialien (mit Umfärbe-Shader, den clone() nicht mitnimmt)
      const cl = ms.map((m) => { const c = ud.ownMaterials ? m : m.clone(); c.userData.baseEmissive = c.emissive ? c.emissive.clone() : null; c.userData.baseEI = c.emissiveIntensity ?? 1; this.mats.push(c); return c; });
      o.material = Array.isArray(o.material) ? cl : cl[0];
    });
    this.bark = null;          // {text, t}
    this._lastWorkT = 0;
    this.ai = spot.noAI ? null : new VillagerAI(this);
    if (this.ai) this.title = this.ai.jobTitle;
    this.play(this.mode === 'work' && this.actions.Work ? 'Work' : 'Idle', 0);
    if (this.current) this.current.time = Math.random() * (this.current.getClip().duration || 1);
    this.sync();
  }

  /** Crossfade to a looping clip (unknown names fall back to Idle). */
  play(name, fade = 0.25) {
    if (this.still) return;   // liegt (lieDown): kein anderer Clip mehr
    const a = this.actions[name] || this.actions.Idle;
    if (!a || a === this.current) return;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.play();
    if (this.current && fade > 0) this.current.crossFadeTo(a, fade, false);
    else if (this.current) this.current.stop();
    this.current = a; this.clip = this.actions[name] ? name : 'Idle';
  }

  /**
   * Hinlegen (Aleits Abschied): der Death-Clip ab `from` Sekunden, weich aus der aktuellen Pose überblendet und am
   * Ende gehalten. Danach kein Verhalten und kein Kopfdrehen mehr (sonst addiert sich die Kopfdrehung ohne Clip auf).
   */
  lieDown({ fade = 1.1, from = 0.5, speed = 0.55, shift = 0 } = {}) {
    this.still = true; this.talking = false; this.hold = false; this._headYaw = 0;
    if (this.moving) this.stopMoving?.(false);
    if (shift) { this.pos.x += Math.sin(this.rot) * shift; this.pos.z += Math.cos(this.rot) * shift; }
    const a = this.actions.Death;
    if (!a) { this.mixer.timeScale = 0; return; }
    a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(speed); a.time = from; a.play();
    if (this.current && this.current !== a) this.current.crossFadeTo(a, fade, false);
    this.current = a; this.clip = 'Death';
  }

  face(x, z) { this.targetRot = Math.atan2(x - this.pos.x, z - this.pos.z); }

  /** Walk (or run) along the nav grid; resolves when arrived (or gave up). */
  walkTo(x, z, o = {}) {
    const nav = G.nav;
    const agentR = Math.min(this.radius || 0.35, 0.38);
    let sx = this.pos.x, sz = this.pos.z;
    let path = nav ? nav.findPath(sx, sz, x, z, { radius: agentR }) : null;
    if ((!path || !path.length) && nav) {
      const startSnap = nav.nearestWalkable(sx, sz, agentR, 4);
      if (startSnap) { sx = startSnap.x; sz = startSnap.z; }
      const goalSnap = nav.nearestWalkable(x, z, agentR, 6) || { x, z };
      path = nav.findPath(sx, sz, goalSnap.x, goalSnap.z, { radius: agentR });
    }
    if (!path || !path.length) {
      // Direkter Fallback-Pfad, damit NPCs durch dynamische Steuerlogik trotzdem ans Ziel gelangen
      path = [{ x, z }];
    }
    if (o.exact !== false) {
      const last = path[path.length - 1];
      if (Math.hypot(last.x - x, last.z - z) > 0.05) {
        path.push({ x, z });
      }
    }
    this.path = path;
    this._goal = { x, z, exact: o.exact !== false };
    this._repathCount = 0;
    this._unstuckSide = Math.random() < 0.5 ? 1 : -1;
    this.moving = true;
    this.running = !!o.run;
    this._stuckTimer = 0;
    this._blockedT = 0;
    this.play(this.running && this.actions.Run ? 'Run' : 'Walk', 0.2);
    if (this._arrive) this._arrive(false);
    return new Promise((res) => { this._arrive = res; });
  }

  stopMoving(arrived = false) {
    this.path = [];
    this.moving = false;
    this._stuckTimer = 0;
    this._blockedT = 0;
    if (this.clip === 'Walk' || this.clip === 'Run') {
      const resumeClip = this.ai
        ? (this.ai.atWorkstation && this.ai.activeClip && this.actions[this.ai.activeClip] ? this.ai.activeClip : 'Idle')
        : (this.mode === 'work' && this.actions.Work ? 'Work' : 'Idle');
      this.play(resumeClip, 0.25);
    }
    if (this._arrive) { const r = this._arrive; this._arrive = null; r(arrived); }
  }

  resumeRoutine() {
    if (this.disposed) return;   // Figur schon abgebaut (Gebietswechsel bei offenem Dialog)
    if (this.still) { this.talking = false; this.hold = false; return; }   // liegt (lieDown): Pose halten
    this.talking = false;
    this.hold = false;
    this._blockedT = 0;
    this._stuckTimer = 0;
    if (this.ai) {
      this.ai.resumeAfterInterrupt();
    } else {
      const resumeClip = this.mode === 'work' && this.actions.Work ? 'Work' : 'Idle';
      this.play(resumeClip, 0.25);
      this.targetRot = this.home?.rot ?? this.rot;
    }
  }

  say(text, dur = 3.5, tone = 'normal') { this.bark = { text, t: dur, maxT: dur, tone }; }

  /** Wave at the hero (once in a while, when they come close). */
  greet() {
    const now = performance.now();
    const busyWorking = this.ai ? (this.ai.atWorkstation && this.ai.activeClip === 'Work') : (this.mode === 'work');
    if (this.talking || this.moving || busyWorking || now - (this._greetedAt || -1e9) < 45000) return false;
    this._greetedAt = now; this._greetT = 2.0;
    return true;
  }

  sync() {
    this.pos.y = groundY(this.pos.x, this.pos.z);
    this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.root.rotation.set(0, this.rot, 0);
  }

  update(dt) {
    // liegt (lieDown): nur noch die Pose halten, kein Verhalten, kein Kopfdrehen
    if (this.still) { this.mixer.update(dt); this.sync(); return; }
    // behaviour
    if (this.talking || this.hold) {
      if (this.moving) this.stopMoving(false);
      if (this.talking) this.play(this.actions.Talk ? 'Talk' : 'Idle');
      else if (this.clip === 'Walk' || this.clip === 'Run') {
        const resumeWork = this.ai
          ? (this.ai.atWorkstation && this.ai.activeClip === 'Work' && this.actions.Work)
          : (this.mode === 'work' && this.actions.Work);
        this.play(resumeWork ? 'Work' : 'Idle');
      }
    } else if (this.moving) {
      const agentR = Math.min(this.radius || 0.36, 0.40);
      let tgt = this.path[0];
      let dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
      // Großzügiger Zwischenwegpunkt-Radius (0.42m) für flüssige Kurven ohne Hängenbleiben
      while (d < 0.42 && this.path.length > 1) {
        this.path.shift();
        tgt = this.path[0];
        dx = tgt.x - this.pos.x;
        dz = tgt.z - this.pos.z;
        d = Math.hypot(dx, dz);
      }

      const sp = (this.running ? this.runSpeed : this.walkSpeed) * dt;

      // 1. Proaktives Umsteuern von Spieler, anderen NPCs & dynamischen Welt-Collidern (kein Einfrieren!)
      let avoidX = 0, avoidZ = 0;
      const dirX = d > 1e-4 ? dx / d : 0;
      const dirZ = d > 1e-4 ? dz / d : 0;

      const p = G.player;
      if (p && !this.running) {
        const pdx = p.pos.x - this.pos.x, pdz = p.pos.z - this.pos.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist < 1.55 && pDist > 0.01) {
          const push = (1.55 - pDist) / 1.55;
          const sideX = -pdz / pDist, sideZ = pdx / pDist;
          avoidX += (sideX * 0.95 - (pdx / pDist) * 0.45) * push * 1.4;
          avoidZ += (sideZ * 0.95 - (pdz / pDist) * 0.45) * push * 1.4;
        }
      }

      if (G.npcs?.list) {
        const list = G.npcs.list;
        for (let i = 0; i < list.length; i++) {
          const other = list[i];
          if (other === this) continue;
          const odx = other.pos.x - this.pos.x, odz = other.pos.z - this.pos.z;
          const oDist = Math.hypot(odx, odz);
          if (oDist < 1.25 && oDist > 0.01) {
            const push = (1.25 - oDist) / 1.25;
            const perpX = -odz / oDist, perpZ = odx / oDist;
            avoidX += (perpX * 0.85 - (odx / oDist) * 0.55) * push * 1.1;
            avoidZ += (perpZ * 0.85 - (odz / oDist) * 0.55) * push * 1.1;
          }
        }
      }

      // Dynamische Gebäude-/Objekt-Collider aus worldsys/common.js aktiv tangential umgehen
      if (wsState?.colliders) {
        for (const c of wsState.colliders) {
          if (!c.solid || c.r <= 0.05) continue;
          const cdx = c.x - this.pos.x, cdz = c.z - this.pos.z;
          const cDist = Math.hypot(cdx, cdz);
          const margin = c.r + agentR + 0.55;
          if (cDist < margin && cDist > 0.01) {
            const nx = cdx / cDist, nz = cdz / cDist;
            const headingInto = dirX * nx + dirZ * nz;
            const overlap = Math.max(0, (c.r + agentR + 0.08) - cDist);
            if (overlap > 0) {
              // Sanft aus dem Collider herausdrücken
              avoidX -= nx * (overlap * 4.5 + 0.6);
              avoidZ -= nz * (overlap * 4.5 + 0.6);
            }
            if (headingInto > -0.15) {
              const strength = ((margin - cDist) / margin) * 1.9;
              // Tangente wählen, die näher an der Zielrichtung liegt
              const t1x = -nz, t1z = nx;
              const sign = (dirX * t1x + dirZ * t1z) >= 0 ? 1 : -1;
              avoidX += t1x * sign * strength;
              avoidZ += t1z * sign * strength;
            }
          }
        }
      }

      if (d <= Math.max(0.24, sp) && this.path.length <= 1) {
        this.pos.x = tgt.x;
        this.pos.z = tgt.z;
        this.play('Idle', 0.3);
        this.stopMoving(true);
      } else if (d > 1e-4) {
        this._blockedT = 0;
        this.play(this.running && this.actions.Run ? 'Run' : 'Walk', 0.2);
        const k = Math.min(1, sp / d);
        let mx = dx * k + avoidX * dt;
        let mz = dz * k + avoidZ * dt;
        const mLen = Math.hypot(mx, mz);
        const maxStep = sp * 1.35;
        if (mLen > maxStep && mLen > 1e-4) {
          mx = (mx / mLen) * maxStep;
          mz = (mz / mLen) * maxStep;
        }

        const prevX = this.pos.x, prevZ = this.pos.z;
        if (G.nav) {
          G.nav.slide(prevX, prevZ, mx, mz, agentR, _npcSlide);
          this.pos.x = _npcSlide.x;
          this.pos.z = _npcSlide.z;
        } else {
          this.pos.x += mx;
          this.pos.z += mz;
        }

        const actualMoved = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
        if (actualMoved < sp * 0.20) {
          this._stuckTimer = (this._stuckTimer || 0) + dt;
          // Stufe 1 (> 0.3s): Blockierten Zwischenwegpunkt überspringen & seitlich vorbeigleiten
          if (this._stuckTimer > 0.30) {
            if (this.path.length > 1 && d < 1.6) {
              this.path.shift();
            }
            const side = this._unstuckSide || 1;
            let sx = -dirZ * side, sz = dirX * side;
            if (G.nav) {
              const g = G.nav.gradient(this.pos.x, this.pos.z, {});
              if (Math.hypot(g.x, g.z) > 0.05) {
                sx = -g.z * side + g.x * 0.5;
                sz = g.x * side + g.z * 0.5;
              }
              const sl = Math.hypot(sx, sz) || 1;
              G.nav.slide(this.pos.x, this.pos.z, (sx / sl) * sp * 1.15, (sz / sl) * sp * 1.15, agentR, _npcSlide);
              this.pos.x = _npcSlide.x;
              this.pos.z = _npcSlide.z;
            }
          }
          // Stufe 2 (> 0.8s): Automatische Neu-Wegfindung (Re-Pathing) um Hindernis herum
          if (this._stuckTimer > 0.80 && (this._repathCount || 0) < 2 && this._goal && G.nav) {
            this._repathCount = (this._repathCount || 0) + 1;
            this._stuckTimer = 0.2;
            this._unstuckSide = -(this._unstuckSide || 1);
            const free = G.nav.nearestWalkable(this.pos.x, this.pos.z, agentR, 3);
            if (free) {
              const newPath = G.nav.findPath(free.x, free.z, this._goal.x, this._goal.z, { radius: agentR });
              if (newPath && newPath.length) {
                this.path = newPath;
                if (this._goal.exact) this.path.push({ x: this._goal.x, z: this._goal.z });
              }
            }
          }
          // Stufe 3 (> 1.9s): Wenn nah am Ziel -> sauber ankommen, sonst sanft freisetzen
          if (this._stuckTimer > 1.9) {
            this._stuckTimer = 0;
            const goalDist = this._goal ? Math.hypot(this._goal.x - this.pos.x, this._goal.z - this.pos.z) : d;
            if (goalDist < 1.8) {
              this.stopMoving(true);
            } else if (G.nav) {
              const free = G.nav.nearestWalkable(this.pos.x, this.pos.z, agentR, 4);
              if (free) { this.pos.x = free.x; this.pos.z = free.z; }
              this.stopMoving(false);
            } else {
              this.stopMoving(false);
            }
          }
        } else {
          this._stuckTimer = Math.max(0, (this._stuckTimer || 0) - dt * 2.5);
        }

        if (actualMoved > 1e-4) {
          this.targetRot = Math.atan2(this.pos.x - prevX, this.pos.z - prevZ);
        } else {
          this.targetRot = Math.atan2(dx, dz);
        }
      }
    } else if (this._greetT > 0) {
      // greeting: wave at the hero who just walked up
      this._greetT -= dt;
      this.play(this.actions.Wave ? 'Wave' : 'Idle', 0.25);
      const p = G.player;
      if (p) this.face(p.pos.x, p.pos.z);
      if (this._greetT <= 0) {
        const resumeClip = this.ai
          ? (this.ai.atWorkstation && this.ai.activeClip && this.actions[this.ai.activeClip] ? this.ai.activeClip : 'Idle')
          : (this.mode === 'work' && this.actions.Work ? 'Work' : 'Idle');
        this.play(resumeClip, 0.35);
        if (this.ai) {
          this.ai.resumeAfterInterrupt();
        }
      }
    } else if (this.ai && G.world?.id === 'town') {
      this.ai.update(dt, G.npcs?.clock);
    } else if (this.mode === 'wander' && this.opts.wander && this.opts.wander.length > 1) {
      this.waitT -= dt;
      if (this.waitT <= 0) {
        let i = Math.floor(Math.random() * this.opts.wander.length);
        if (i === this.wpIdx) i = (i + 1) % this.opts.wander.length;
        this.wpIdx = i;
        const [wx, wz] = this.opts.wander[i];
        this.walkTo(wx, wz).then(() => { this.waitT = 3 + Math.random() * 6; });
        this.waitT = 999;
      } else if (this.clip !== 'Idle' && this.clip !== 'Wave') this.play('Idle');
    } else if (this.mode === 'work') {
      this.play(this.actions.Work ? 'Work' : 'Idle');
      this.targetRot = this.home.rot;
    } else {
      // idle with an occasional chore / mutter
      const alt = this.opts.workEvery ? 'Work' : this.opts.talkEvery ? 'Talk' : null;
      if (alt && this.actions[alt]) {
        this.altT -= dt;
        if (this.altT <= 0) {
          const next = this.clip === alt ? 'Idle' : alt;
          this.play(next, 0.35);
          this.altT = next === alt ? 3 + Math.random() * 3 : (this.opts.workEvery || this.opts.talkEvery) * (0.6 + Math.random() * 0.8);
        }
      } else if (this.clip !== 'Idle') this.play('Idle');
      if (!this.talking && Math.abs(wrapAngle(this.targetRot - this.home.rot)) > 0.01 && !this._lookT) this.targetRot = this.home.rot;
    }
    // turn
    const dr = wrapAngle(this.targetRot - this.rot);
    const step = 6 * dt;
    this.rot += Math.abs(dr) <= step ? dr : Math.sign(dr) * step;
    // walk cycle speed matches ground speed (no skating)
    if (this.current && (this.clip === 'Walk' || this.clip === 'Run')) this.current.setEffectiveTimeScale(1);
    this.mixer.update(dt);
    this._lookAtHero(dt);
    pushOutNpc(this);
    this.sync();
    // the smith's hammer: clang + sparks at the strike frame (only when someone is near enough to hear)
    if (this.clip === 'Work' && this.impactWork != null && this.current) {
      const t = this.current.time;
      if (this._lastWorkT < this.impactWork && t >= this.impactWork) this._onWorkImpact();
      this._lastWorkT = t;
    }
    if (this.bark) { this.bark.t -= dt; if (this.bark.t <= 0) this.bark = null; }
    // hover glow
    const want = G.npcs && G.npcs.hover && G.npcs.hover.npc === this ? 1 : 0;
    if (want !== this.glow) { this.glow = want; setGlow(this.mats, want, 0xffb060); }
  }

  /** Head tracking: standing townsfolk turn their head toward a nearby hero (additive on top of the clip). */
  _lookAtHero(dt) {
    if (this._head === undefined) this._head = this.root.getObjectByName('head') || this.root.getObjectByName('Head') || null;
    const head = this._head;
    if (!head) return;
    const p = G.player;
    let want = 0;
    if (p && !this.moving && this.clip !== 'Work') {
      const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
      if (dx * dx + dz * dz < 36) {
        const a = wrapAngle(Math.atan2(dx, dz) - this.rot);
        if (Math.abs(a) < 1.9) want = Math.max(-1.0, Math.min(1.0, a));
      }
    }
    this._headYaw = (this._headYaw || 0) + (want - (this._headYaw || 0)) * Math.min(1, dt * 5);
    if (Math.abs(this._headYaw) > 1e-3) head.rotation.y += this._headYaw;
  }

  _onWorkImpact() {
    // Only trigger anvil hammer clang & sparks when Aldric is actually standing at his anvil!
    if (this.id === 'aldric' && this.origin && Math.hypot(this.pos.x - this.origin.x, this.pos.z - this.origin.z) > 0.65) {
      return;
    }
    const p = G.player;
    if (!p) return;
    const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (d > 22) return;
    const ax = this.pos.x + Math.sin(this.rot) * 0.65, az = this.pos.z + Math.cos(this.rot) * 0.65;
    if (d < 13) G.audio?.play?.('world_forge_hammer', { x: ax, z: az, vol: 0.35 + 0.35 * (1 - d / 13) });
    G.fx?.burst?.('sparks', ax, 0.92, az, { count: 5 });
  }

  dispose() { this.disposed = true; this.stopMoving(false); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.root.parent?.remove(this.root); G.assets.disposeSkeletons(this.root); }
}

export class NpcSystem {
  constructor() {
    this.list = [];
    this.hover = null;          // {npc?|obj?, label, sub}
    this.pending = null;        // {target, dest}
    this.objects = [];          // area interactables (stash chest, waypoint stone …)
    this._markerT = 0;
    this.clock = new VillageClock();
    G.clock = this.clock;
  }

  init(loop) {
    G.clock = this.clock;
    G.poiRegistry = poiRegistry;
    this.TOWN_POIS = TOWN_POIS;
    npcMemory.init();
    npcSocial.init();
    G.save?.addWriter?.((c) => {
      if (!c.villageClock) c.villageClock = {};
      c.villageClock.day = this.clock.day || 1;
      c.villageClock.phaseIndex = this.clock.phaseIndex || 0;
      c.villageClock.phaseTimer = this.clock.phaseTimer || 95;
    });
    G.events?.on?.('character:loaded', (c) => {
      if (c?.villageClock) {
        this.clock.day = c.villageClock.day || 1;
        this.clock.phaseIndex = c.villageClock.phaseIndex || 0;
        this.clock.phaseTimer = Math.min(this.clock.phaseDuration, c.villageClock.phaseTimer ?? 95);
      }
    });

    G.player?.addClickHandler((e) => this._onClick(e), 60);   // above loot (50), below enemy attack (100)
    G.events.on('area:exit', () => { poiRegistry.clearAll(); this.clear(); });
    G.events.on('area:enter', ({ id }) => {
      this._onEnter(id);
      if (id === 'town') {
        setTimeout(() => poiRegistry.syncAll(TOWN_POIS), 250);
      } else if (id === 'greyfields') {
        setTimeout(() => wendelauenMigration.spawnMigratedInWendelauen(G.world?.current?.built?.group), 350);
      }
    });
    G.events.on('buildmode:structurePlaced', ({ record } = {}) => {
      if (record && (record.areaId === 'greyfields' || G.world?.id === 'greyfields')) {
        wendelauenMigration.onBuildingPlacedInWendelauen(record, G.world?.current?.built?.group);
      }
    });
    G.events.on('settlement:changed', () => { if (G.world?.id === 'town') poiRegistry.syncAll(TOWN_POIS); });
    G.events.on('settlement:buildingBuilt', () => { if (G.world?.id === 'town') poiRegistry.syncAll(TOWN_POIS); });
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') { this.pending = null; } });
    loop.add('npcs', 71, (dt, rdt) => this.update(dt, rdt));
    G.ui?.overlay?.add((ctx) => this._draw(ctx), 6);
    if (G.dev && G.dev.addSection) {
      try {
        const s = G.dev.addSection('NPCs');
        G.dev.addButton(s, 'Teleport to Hallstein', () => G.debug.teleport?.('town'));
        G.dev.addInfo(s, () => `${this.list.length} npcs · hover ${this.hover ? this.hover.label : '-'}`);
      } catch (e) { /* dev panel optional */ }
    }
    Object.assign(G.debug, {
      npcs: () => this.list.map((n) => ({ id: n.id, x: +n.pos.x.toFixed(2), z: +n.pos.z.toFixed(2), clip: n.clip, mode: n.mode })),
      talkTo: (id) => this.interact(id, true),
      npcScreen: (id) => { const n = this.get(id); if (!n) return null; return G.debug.project(n.pos.x, n.height * 0.6, n.pos.z); },
    });
  }

  /**
   * Dialogue portrait: a head-and-shoulders render of the NPC's rig (Talk pose, warm key + ember rim) drawn over the
   * crest background of `canvas`. Rendered once per NPC with a small offscreen renderer (ACES, sRGB) and cached.
   */
  portrait(id, canvas, onFail) {
    this._portraits = this._portraits || new Map();
    canvas._pid = id;
    const draw = (img) => {
      if (canvas._pid !== id) return;
      if (!img) { onFail?.(); return; }
      const g = canvas.getContext('2d');
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    const c = this._portraits.get(id);
    if (c && !(c instanceof Promise)) { draw(c); return; }
    if (!c) {
      const p = this._makePortrait(id).then((img) => { this._portraits.set(id, img); return img; }).catch((e) => { console.warn('[npcs] portrait', id, e); this._portraits.set(id, null); return null; });
      this._portraits.set(id, p);
      p.then(draw);
    } else c.then(draw);
  }

  async _makePortrait(id) {
    const rig = NPC_RIGS[id];
    if (!rig) return null;
    const gltf = await this._loadFigure(id);
    const W = 224, H = 272;
    if (!this._pr) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.outputColorSpace = THREE.SRGBColorSpace;
      r.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0x8a96a6, 0x2a1a10, 1.3));
      const key = new THREE.DirectionalLight(0xffc890, 3.4); key.position.set(-1.4, 1.8, 2.2); scene.add(key);
      const rim = new THREE.DirectionalLight(0xff7a30, 3.0); rim.position.set(1.8, 1.4, -2); scene.add(rim);
      const fill = new THREE.DirectionalLight(0x7f9cc0, 0.8); fill.position.set(2, 0.5, 1.5); scene.add(fill);
      const cam = new THREE.PerspectiveCamera(26, W / H, 0.05, 20);
      this._pr = { r, scene, cam, cv };
    }
    const { r, scene, cam, cv } = this._pr;
    const src = gltf.root;
    const root = gltf.kit ? gltf.root : src.clone(true);
    const mixer = new THREE.AnimationMixer(root);
    const clip = (gltf.animations || []).find((k) => k.name === 'Talk') || (gltf.animations || []).find((k) => k.name === 'Idle');
    if (clip) { mixer.clipAction(clip).play(); mixer.update(0.45); }
    root.rotation.y = 0.4;
    scene.add(root);
    root.updateMatrixWorld(true);
    const head = root.getObjectByName('head') || root.getObjectByName('Head');
    const hp = new THREE.Vector3();
    if (head) head.getWorldPosition(hp); else hp.set(0, (src.userData?.height || 1.7) * 0.88, 0);
    hp.y += 0.06;
    cam.position.set(hp.x + 0.22, hp.y + 0.06, hp.z + 1.35);
    cam.lookAt(hp.x, hp.y - 0.1, hp.z);
    r.render(scene, cam);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const g = out.getContext('2d');
    g.drawImage(cv, 0, 0);
    // soft ember vignette over the render
    const v = g.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    scene.remove(root);
    mixer.stopAllAction(); mixer.uncacheRoot(root);
    return out;
  }

  /**
   * Figur eines NPCs: Quaternius-Figur aus dem Charakter-Baukasten (E3), sonst das alte Teil-Rig.
   * → { root, animations, kit } – bei kit ist root bereits eine eigene Kopie.
   */
  _loadFigure(id) { return loadNpcFigure(id); }

  /** Zur Laufzeit erzeugte Figur (Dorfbewohner): Teil-Rig als Rückfall eintragen. */
  register(id, rig = 'npcVillagerMan', like = null) { if (!NPC_RIGS[id]) NPC_RIGS[id] = (like && NPC_RIGS[like]) || rig; }

  get(id) { return this.list.find((n) => n.id === id) || null; }
  pos(id) { const n = this.get(id); return n ? { x: n.pos.x, z: n.pos.z } : null; }

  /** Spawn an NPC into the current area (parent: area group, default the scene). */
  async spawn(id, x, z, rot = 0, opts = {}) {
    const rig = NPC_RIGS[id];
    if (!rig) throw new Error(`[npcs] unknown npc "${id}"`);
    const fig = await this._loadFigure(opts.like && hasNpcLook(opts.like) ? opts.like : id);
    const root = fig.kit ? fig.root : fig.root.clone(true);
    if (!fig.kit) root.userData = { ...(fig.root.userData || {}) };
    const npc = new Npc(id, root, fig, { ...opts, x, z, rot });
    (opts.parent || G.world?.current?.group || G.scene).add(root);
    this.remove(id);
    this.list.push(npc);
    return npc;
  }

  remove(id) {
    const i = this.list.findIndex((n) => n.id === id);
    if (i < 0) return false;
    const n = this.list[i];
    this.list.splice(i, 1);
    if (this.hover && this.hover.npc === n) this.hover = null;
    n.dispose();
    return true;
  }

  clear() {
    for (const n of this.list) n.dispose();
    this.list = [];
    this.objects = [];
    this.hover = null; this.pending = null;
    G.dialogue?.close?.();
    this._clearMarkers();
  }

  _onEnter(id) {
    const b = G.world?.current?.built;
    this.objects = (b && b.interactables) || [];
    if (id === 'town') {
      try { if (G.waypoints && !G.waypoints.defs?.has?.('town')) G.waypoints.add?.({ id: 'town', name: 'Hallstein', area: 'town', level: 1, x: 0, z: 13.5, stone: false }); G.waypoints?.discover?.('town'); } catch (e) { console.warn('[npcs] station', e); }
    }
    this._markerT = 0;
  }

  /** Walk to an NPC (or object id) and use it; instant = skip the walk (tests). */
  interact(id, instant = false) {
    const t = this._target(this.get(id)) || this._target(this.objects.find((o) => o.id === id));
    if (!t) return false;
    if (instant) { this._use(t); return true; }
    this._start(t);
    return true;
  }

  // ------------------------------------------------------------------------------------------ picking
  _target(x) {
    if (!x) return null;
    if (x instanceof Npc) {
      const n = x;
      const ax = n.pos.x + Math.sin(n.home.rot) * 1.5, az = n.pos.z + Math.cos(n.home.rot) * 1.5;
      return { kind: 'npc', npc: n, id: n.id, label: n.name, sub: n.title, x: n.pos.x, z: n.pos.z, r: 0.55, h: n.height, approach: { x: ax, z: az }, reach: 2.2 };
    }
    return { kind: 'obj', obj: x, id: x.id, label: x.label, sub: x.sub || '', x: x.x, z: x.z, r: x.r, h: x.h, approach: x.approach || { x: x.x, z: x.z + x.r + 1 }, reach: x.r + 1.5 };
  }

  _pick() {
    const inp = G.input;
    if (!inp || inp.mouse.overUI) return null;
    _ray.setFromCamera(inp.mouse.ndc, G.camera);
    const o = _ray.ray.origin, d = _ray.ray.direction;
    let best = null, bestT = Infinity;
    const test = (cx, cz, r, h, item) => {
      // ray vs. vertical cylinder (side), then top cap
      const ox = o.x - cx, oz = o.z - cz;
      const a = d.x * d.x + d.z * d.z, b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r;
      const disc = b * b - 4 * a * c;
      let t = Infinity;
      if (a > 1e-8 && disc >= 0) {
        const t0 = (-b - Math.sqrt(disc)) / (2 * a);
        const y = o.y + d.y * t0;
        if (t0 > 0 && y >= 0 && y <= h) t = t0;
        else if (y > h && Math.abs(d.y) > 1e-6) {
          const th = (h - o.y) / d.y;
          const px = ox + d.x * th, pz = oz + d.z * th;
          if (th > 0 && px * px + pz * pz <= r * r) t = th;
        }
      }
      if (t < bestT) { bestT = t; best = item; }
    };
    for (const n of this.list) {
      if (n.root && !n.root.visible) continue;
      test(n.pos.x, n.pos.z, Math.max(0.5, n.radius + 0.12), n.height + 0.15, n);
    }
    for (const ob of this.objects) test(ob.x, ob.z, ob.r, ob.h, ob);
    return best ? this._target(best) : null;
  }

  // ------------------------------------------------------------------------------------------ click → walk → use
  _onClick(e) {
    if (e.button !== 0 || G.state !== 'playing') return false;
    // re-pick with this frame's camera + cursor (the cached hover is from the previous frame)
    const h = this._pick() || this.hover;
    if (!h) { this._cancel(); return false; }
    this._start(h);
    return true;
  }

  _start(t) {
    const p = G.player;
    if (!p) return;
    if (t.npc) t.npc.hold = true;
    this._cancel(t);
    const d = Math.hypot(p.pos.x - t.x, p.pos.z - t.z);
    if (d <= t.reach) { this._use(t); return; }
    let ax = t.approach.x, az = t.approach.z;
    if (t.npc) {
      // approach from the hero's side when that is closer than the NPC's front
      const dx = p.pos.x - t.x, dz = p.pos.z - t.z, l = Math.hypot(dx, dz) || 1;
      const sx = t.x + dx / l * 1.4, sz = t.z + dz / l * 1.4;
      if (G.nav && G.nav.isWalkable(sx, sz, p.radius)) { ax = sx; az = sz; }
    }
    const s = G.nav ? G.nav.nearestWalkable(ax, az, p.radius, 3) || { x: ax, z: az } : { x: ax, z: az };
    p.moveTo(s.x, s.z);
    this.pending = { t, dest: p.dest ? { x: p.dest.x, z: p.dest.z } : null, age: 0 };
    G.fx?.ring?.(t.x, t.z, 0xffc070, Math.max(0.9, t.r + 0.4), 0.45, { startRadius: 0.3, thickness: 0.3, intensity: 1.6 });
  }

  _cancel(keep = null) {
    const pt = this.pending && this.pending.t;
    if (pt && pt.npc && (!keep || keep.npc !== pt.npc) && !pt.npc.talking) pt.npc.hold = false;
    this.pending = null;
  }

  _use(t) {
    const p = G.player;
    this.pending = null;
    if (p) {
      p.stop?.();
      const fx = t.obj && t.obj.face ? t.obj.face.x : t.x, fz = t.obj && t.obj.face ? t.obj.face.z : t.z;
      p.rot = Math.atan2(fx - p.pos.x, fz - p.pos.z);
    }
    if (t.npc) {
      const n = t.npc;
      n.hold = false;
      if (p) n.face(p.pos.x, p.pos.z);
      G.events.emit('npc:interact', { id: n.id });
      G.audio?.play?.('world_npc_talk', { x: n.pos.x, z: n.pos.z });
      const meta = NPCS[n.id];
      if (meta?.onTalk) { try { meta.onTalk(n); } catch (e) { console.error('[npcs] talk', n.id, e); } }   // eigenes Fenster (Provinz-Kommandant)
      else if (G.dialogue && G.dialogue.open) G.dialogue.open(n.id, { npc: n });
      else n.say(n.title, 3);
    } else if (t.obj && t.obj.onUse) {
      G.events.emit('npc:interact', { id: t.obj.id });
      try { t.obj.onUse(); } catch (e) { console.error('[npcs] use', t.id, e); }
    }
  }

  // ------------------------------------------------------------------------------------------ frame
  update(dt, realDt) {
    const playing = G.state === 'playing';
    if (playing && this.clock) this.clock.update(dt);
    if (!this.list.length && !this.objects.length) { this.hover = null; return; }
    this.hover = playing && !G.ui?.photo?.active ? this._pick() : null;
    // hover glow on objects
    for (const ob of this.objects) {
      if (!ob.mats) continue;
      const k = this.hover && this.hover.obj === ob ? 1 : 0;
      if (ob._glow !== k) { ob._glow = k; setGlow(ob.mats, k, ob.id === 'waypoint' ? 0x7ac8ff : 0xffb060); }
    }
    // a clicked / targeted villager stops wandering so the hero can reach them (hovering alone does not interrupt their walk)
    const pt = this.pending && this.pending.t && this.pending.t.npc;
    for (const n of this.list) n.hold = n === pt;
    for (const n of this.list) n.update(dt);
    if (playing) npcDialogue.update(dt);
    // pending walk-to
    const pd = this.pending, p = G.player;
    if (pd && p) {
      pd.age += dt;
      const t = pd.t;
      if (t.npc) { t.x = t.npc.pos.x; t.z = t.npc.pos.z; }
      const d = Math.hypot(p.pos.x - t.x, p.pos.z - t.z);
      const destMoved = pd.dest && p.dest && Math.hypot(p.dest.x - pd.dest.x, p.dest.z - pd.dest.z) > 0.8;
      if (d <= t.reach) this._use(t);
      else if (!playing) this._cancel();
      else if (destMoved || (!p.dest && pd.age > 0.25)) this._cancel();
    }
    // keep the hero from walking through standing townsfolk
    if (p && G.nav && playing) {
      for (const n of this.list) {
        const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z, d = Math.hypot(dx, dz), min = n.radius + p.radius * 0.8;
        if (d < min && d > 1e-3) {
          const nx = n.pos.x + dx / d * min, nz = n.pos.z + dz / d * min;
          if (G.nav.isWalkable(nx, nz, p.radius * 0.8)) { p.pos.x = nx; p.pos.z = nz; }
        }
      }
    }
    // villagers wave when the hero first walks up to them
    if (p && playing) for (const n of this.list) { const d = Math.hypot(p.pos.x - n.pos.x, p.pos.z - n.pos.z); if (d < 3.6 && d > 1.2) n.greet(); }
    // dialogue partner keeps facing the hero
    for (const n of this.list) if (n.talking && p) n.face(p.pos.x, p.pos.z);
    // townsfolk mutter to themselves now and then (floating subtitles over the speaker); text and anti-repetition: npcDialogueEngine
    this._barkT = (this._barkT ?? 6) - dt;
    if (this._barkT <= 0 && p && playing) {
      const cfg = npcDialogue.cfg || {};
      const lo = cfg.ambientMin ?? 9, hi = Math.max(lo, cfg.ambientMax ?? 19);
      this._barkT = lo + Math.random() * (hi - lo);
      const near = this.list.filter((n) => !n.talking && !n.bark && n.root?.visible !== false && !n.ai?.insideHouse
        && (n.ai || npcDialogue.npcLines(n.id, 'idle').length)
        && Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) < 13);
      if (near.length) {
        const n = near[Math.floor(Math.random() * near.length)];
        const line = npcDialogue.pickAmbient(n);
        if (line) n.say(line, 3.8);
      }
    }
    // townsfolk markers on the minimap / map (re-added if the quest system replaced the marker list)
    this._markerT -= realDt;
    if (this._markerT <= 0) { this._markerT = 1; this._syncMarkers(); }
  }

  _questMark(id) {
    const saga = G.packs?.markFor?.(id) || G.sagas?.markFor?.(id);
    if (saga) return saga;
    const Q = G.quests;
    if (!Q || typeof Q.state !== 'function') return null;
    try {
      if (typeof Q.forNpc === 'function') { const f = Q.forNpc(id); return f.ready.length ? '?' : f.available.length ? '!' : null; }
    } catch (e) { return null; }
    let mark = null;
    for (const q of QUESTS) {
      let st;
      try { st = Q.state(q.id); } catch (e) { st = null; }
      if (q.giver === id && st === 'available') mark = '!';
    }
    return mark;
  }

  _syncMarkers() {
    const map = G.ui?.map;
    if (!map || typeof map.addMarker !== 'function') return;
    if (G.world?.id !== 'town') { this._clearMarkers(); return; }
    const have = new Set((map.markers || []).map((m) => m.id));
    for (const n of this.list) {
      const id = 'npc:' + n.id;
      const m = map.markers?.find((k) => k.id === id);
      if (!have.has(id)) map.addMarker({ id, x: n.pos.x, z: n.pos.z, kind: 'npc', label: n.name });
      else if (m) { m.x = n.pos.x; m.z = n.pos.z; }
    }
    for (const ob of this.objects) if (ob.id === 'stash' && !have.has('npc:stash')) map.addMarker({ id: 'npc:stash', x: ob.x, z: ob.z, kind: 'poi', label: 'Stash' });
  }

  _clearMarkers() {
    const map = G.ui?.map;
    if (!map || !map.markers) return;
    for (const m of map.markers.slice()) if (typeof m.id === 'string' && m.id.startsWith('npc:')) map.removeMarker(m.id);
  }

  // ------------------------------------------------------------------------------------------ overlay
  _draw(ctx) {
    if (!this.list.length && !this.objects.length) return;
    if (G.state !== 'playing' && G.state !== 'paused') return;
    const cam = G.camera, W = window.innerWidth, Hh = window.innerHeight;
    const proj = (x, y, z) => { _v.set(x, y + groundY(x, z), z).project(cam); return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * Hh, ok: _v.z < 1 && _v.z > -1 }; };
    ctx.save();
    ctx.textAlign = 'center';
    // quest marks over givers + barks
    for (const n of this.list) {
      if (n.root && !n.root.visible) continue;
      const mark = this._questMark(n.id);
      if (mark) {
        const s = proj(n.pos.x, n.height + 0.75, n.pos.z);
        if (s.ok) {
          const bob = Math.sin(performance.now() / 300 + n.pos.x) * 2;
          ctx.font = `700 26px ${FONT_DISPLAY}`;
          ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(mark, s.x, s.y + bob);
          ctx.fillStyle = mark === '!' ? '#ffcf5a' : '#9fe0ff'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
          ctx.fillText(mark, s.x, s.y + bob); ctx.shadowBlur = 0;
        }
      }
      if (n.bark && !n.talking) {
        const s = proj(n.pos.x, n.height + 0.58, n.pos.z);
        if (s.ok) {
          ctx.font = `italic 13.5px ${FONT_BODY}`;
          const maxT = n.bark.maxT || 3.5;
          const fadeIn = Math.min(1, (maxT - n.bark.t) / 0.22);
          const fadeOut = Math.min(1, n.bark.t / 0.45);
          ctx.globalAlpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));

          const tonePalette = {
            normal:  { border: 'rgba(208, 162, 92, 0.78)', accent: '#e8c47a', text: '#f8ecd4' },
            warm:    { border: 'rgba(126, 224, 168, 0.8)',  accent: '#82ebb0', text: '#f4fff6' },
            gossip:  { border: 'rgba(255, 198, 96, 0.85)',  accent: '#ffd878', text: '#fff5dc' },
            concern: { border: 'rgba(235, 108, 78, 0.85)',  accent: '#ff8a6b', text: '#ffeae4' },
            weather: { border: 'rgba(130, 194, 245, 0.8)',  accent: '#9bd2ff', text: '#eef7ff' },
            wonder:  { border: 'rgba(196, 152, 255, 0.82)', accent: '#d8b4ff', text: '#f7eeff' },
          };
          const pal = tonePalette[n.bark.tone] || tonePalette.normal;

          const tw = ctx.measureText(n.bark.text).width;
          const bw = Math.max(108, tw + 34);
          const bh = 28;
          const bx = Math.round(s.x - bw / 2);
          const by = Math.round(s.y - bh - 8);

          // Rounded forged-obsidian speech plaque
          const r = 6;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, r);
          const bg = ctx.createLinearGradient(0, by, 0, by + bh);
          bg.addColorStop(0, 'rgba(24, 18, 14, 0.94)');
          bg.addColorStop(1, 'rgba(11, 9, 8, 0.96)');
          ctx.fillStyle = bg;
          ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;

          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 1.15;
          ctx.stroke();

          // Top gilded accent hairline
          const hl = ctx.createLinearGradient(bx + 12, 0, bx + bw - 12, 0);
          hl.addColorStop(0, 'rgba(255,255,255,0)');
          hl.addColorStop(0.5, pal.accent);
          hl.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = hl;
          ctx.fillRect(bx + 12, by + 0.5, bw - 24, 1.2);

          // Pointer chevron
          ctx.beginPath();
          ctx.moveTo(s.x - 5.5, by + bh - 0.5);
          ctx.lineTo(s.x + 5.5, by + bh - 0.5);
          ctx.lineTo(s.x, by + bh + 6);
          ctx.closePath();
          ctx.fillStyle = 'rgba(12, 10, 8, 0.96)';
          ctx.fill();
          ctx.strokeStyle = pal.border;
          ctx.lineWidth = 1;
          ctx.stroke();

          // Tiny left & right diamond studs
          ctx.fillStyle = pal.accent;
          for (const dx of [bx + 9, bx + bw - 9]) {
            ctx.save();
            ctx.translate(dx, by + bh / 2);
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-2, -2, 4, 4);
            ctx.restore();
          }

          ctx.fillStyle = pal.text;
          ctx.fillText(n.bark.text, s.x, by + 18.5);
          ctx.globalAlpha = 1;
        }
      }
    }
    // Alt (show items) also shows the townsfolk's names + live task
    if (G.input && G.input.alt) {
      for (const n of this.list) {
        if (n.root && !n.root.visible) continue;
        if (this.hover && this.hover.npc === n) continue;
        const s = proj(n.pos.x, n.height + 0.32, n.pos.z);
        if (!s.ok) continue;
        ctx.font = `600 14px ${FONT_DISPLAY}`;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(n.name, s.x, s.y);
        ctx.fillStyle = '#e8cf9e'; ctx.fillText(n.name, s.x, s.y);
        if (n.ai && n.ai.taskLabel) {
          ctx.font = `12px ${FONT_BODY}`;
          ctx.strokeText(n.ai.taskLabel, s.x, s.y + 15);
          ctx.fillStyle = '#9fe6b8';
          ctx.fillText(n.ai.taskLabel, s.x, s.y + 15);
        }
      }
    }
    // hover label (Forged Arcane Inspection Card: Name, Title, Relationship Rank, Active Task-Chain & Need Bars)
    const h = this.hover;
    if (h) {
      const hy = (h.h || 1.7) + 0.38;
      const s = proj(h.x, hy, h.z);
      if (s.ok) {
        const ai = h.npc?.ai;
        const bond = ai ? npcSocial.getPlayerBond(h.npc.id) : null;
        const rank = bond ? npcSocial.getRank(bond.affinity) : null;
        const rankStr = rank ? `${rank.label.toUpperCase()} · ${bond.affinity >= 0 ? '+' : ''}${bond.affinity}` : '';

        ctx.font = `700 16.5px ${FONT_DISPLAY}`;
        const w1 = ctx.measureText(h.label).width;
        ctx.font = `italic 12.5px ${FONT_BODY}`;
        const w2 = h.sub ? ctx.measureText(h.sub).width : 0;
        const w3 = ai?.taskLabel ? ctx.measureText(ai.taskLabel).width : 0;
        const boxH = ai ? 104 : (h.sub ? 44 : 28);
        const w = Math.max(w1, w2, w3, ai ? 250 : 92) + 32;
        const bx = Math.round(s.x - w / 2);
        const top = Math.round(s.y - boxH);

        // Rounded arcane obsidian plaque
        ctx.beginPath();
        ctx.roundRect(bx, top, w, boxH, 7);
        const g = ctx.createLinearGradient(0, top, 0, top + boxH);
        g.addColorStop(0, 'rgba(26, 20, 15, 0.95)');
        g.addColorStop(1, 'rgba(10, 8, 7, 0.97)');
        ctx.fillStyle = g;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 16;
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = 'rgba(196, 150, 84, 0.78)';
        ctx.lineWidth = 1.15;
        ctx.stroke();

        // Top & bottom gilded shimmer hairlines
        const topLine = ctx.createLinearGradient(bx + 14, 0, bx + w - 14, 0);
        topLine.addColorStop(0, 'rgba(255,220,150,0)');
        topLine.addColorStop(0.5, 'rgba(255,228,166,0.9)');
        topLine.addColorStop(1, 'rgba(255,220,150,0)');
        ctx.fillStyle = topLine;
        ctx.fillRect(bx + 14, top + 0.5, w - 28, 1.2);
        ctx.fillRect(bx + 18, top + boxH - 1.5, w - 36, 1);

        // Name
        ctx.font = `700 16.5px ${FONT_DISPLAY}`;
        ctx.fillStyle = h.kind === 'npc' ? '#fce2b0' : '#d2e9ff';
        ctx.shadowColor = 'rgba(255, 160, 68, 0.45)';
        ctx.shadowBlur = 8;
        ctx.fillText(h.label, s.x, top + 20);
        ctx.shadowBlur = 0;

        if (h.sub) {
          ctx.font = `italic 12.5px ${FONT_BODY}`;
          ctx.fillStyle = '#c4b195';
          ctx.fillText(h.sub, s.x, top + 36);
        }

        if (ai) {
          // Relationship Rank Badge + Mini Affinity Progress
          if (rank) {
            ctx.font = `700 10px ${FONT_DISPLAY}`;
            ctx.fillStyle = rank.color;
            ctx.fillText(`✦  ${rankStr}  ✦`, s.x, top + 53);
          }

          // Active Task-Chain step
          ctx.font = `12.5px ${FONT_BODY}`;
          ctx.fillStyle = '#92ebb6';
          ctx.fillText(ai.taskLabel || '', s.x, top + 71);

          // 3 Sleek Need Bars: ENG, WRM, SOC
          const bars = [
            { label: 'ENG', val: ai.energy, colA: '#3ba6e6', colB: '#8ee4ff' },
            { label: 'WRM', val: ai.warmth, colA: '#d96b20', colB: '#ffbe66' },
            { label: 'SOC', val: ai.social, colA: '#2ea868', colB: '#86f2b4' },
          ];
          const tagW = 28;
          const barW = 42;
          const slotW = tagW + barW + 11;
          const totalBarsW = bars.length * slotW - 11;
          let curX = s.x - totalBarsW / 2;
          const by = top + 84;
          ctx.font = `700 9px ${FONT_DISPLAY}`;
          ctx.textAlign = 'left';
          for (const b of bars) {
            ctx.fillStyle = '#c9b18a';
            ctx.fillText(b.label, curX, by + 6.5);
            ctx.beginPath();
            ctx.roundRect(curX + tagW, by, barW, 6.5, 3);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(180, 140, 82, 0.35)';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            const fillW = Math.max(0, Math.min(barW, Math.round(barW * (b.val / 100))));
            if (fillW > 1) {
              const bgGrad = ctx.createLinearGradient(curX + tagW, 0, curX + tagW + barW, 0);
              bgGrad.addColorStop(0, b.colA);
              bgGrad.addColorStop(1, b.colB);
              ctx.beginPath();
              ctx.roundRect(curX + tagW, by, fillW, 6.5, 3);
              ctx.fillStyle = bgGrad;
              ctx.fill();
            }
            curX += slotW;
          }
          ctx.textAlign = 'center';
        }
      }
    }
    ctx.restore();
  }
}

export function installNpcs(loop) {
  const sys = new NpcSystem();
  G.npcs = sys;
  sys.init(loop);
  return sys;
}
