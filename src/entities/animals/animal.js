// Animal entity class for Emberwild (Living Kingdoms Meilenstein 1 & 5).
import * as THREE from 'three';
import { fitSkinnedBounds } from '../../engine/characters/skinnedBounds.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { G } from '../../core/G.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS, rollCreatureTierAndRarity } from './defs.js';
import { CreatureGenetics } from './genetics.js';
import { heroStencil } from '../../render/heroXray.js';

const TAU = Math.PI * 2;
const _boneWorldPos = new THREE.Vector3();
const wrapAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

let _sharedFarmClipsPromise = null;
async function getSharedFarmClips() {
  if (!_sharedFarmClipsPromise) {
    _sharedFarmClipsPromise = (async () => {
      try {
        const loader = new FBXLoader();
        const fbx = await loader.loadAsync('assets/animals/farm/Cow.fbx');
        return fbx.animations || [];
      } catch (err) {
        console.warn('[Animal] Failed to load shared farm clips from Cow.fbx:', err);
        return [];
      }
    })();
  }
  return _sharedFarmClipsPromise;
}

export class Animal {
  constructor(speciesId, spot = {}) {
    this.species = ANIMAL_SPECIES[speciesId] || ANIMAL_SPECIES.horse;
    this.id = `animal_${Math.random().toString(36).slice(2, 9)}`;
    this.name = spot.name || this.species.name;
    this.pos = { x: spot.x || 0, z: spot.z || 0, y: spot.y || 0 };
    this.rot = spot.rot || 0;
    this.targetRot = this.rot;

    this.root = null;
    this.mixer = null;
    this.actions = {};
    this.activeAction = null;
    this.torsoBone = null;
    this.restTorsoY = null;
    this.mountBobY = 0;
    this._hoofAcc = 0;

    this.state = spot.state || 'idle'; // 'idle' | 'graze' | 'wander' | 'follow' | 'flee' | 'attack' | 'mounted'
    this.tameness = spot.tameness !== undefined ? spot.tameness : this.species.tameness;
    this.isTamed = this.tameness >= 100;
    this.isPet = !!spot.isPet;
    this.isMount = !!spot.isMount;
    this.rider = null;
    this.pastureZone = spot.pastureZone ? { ...spot.pastureZone } : null; // { cx, cz, radius }

    // Creature Tier (1-4) & Rarity (Common-Unique)
    const rolled = rollCreatureTierAndRarity(spot);
    this.tier = spot.tier || rolled.tier || 1;
    this.rarity = spot.rarity || rolled.rarity || 'common';
    this.bagSlots = ANIMAL_RARITIES[this.rarity]?.bagSlots || 16;
    this._interactHandle = null;

    this.genetics = spot.genetics instanceof CreatureGenetics
      ? spot.genetics
      : (spot.genetics ? CreatureGenetics.fromJSON(spot.genetics) : new CreatureGenetics(spot));

    this.hp = spot.hp || this.species.baseHp;
    this.maxHp = this.species.baseHp;
    this.alive = true;
    this.attackCd = 0;
    this.stateTimer = 1 + Math.random() * 3;
    this.moveTarget = null;
    this.speed = this.species.speed;
    this.hunger = spot.hunger !== undefined ? spot.hunger : (this.species.category === 'predator' ? 40 : 0);
    this.targetPrey = null;
    this.fleeFrom = null;

    this.ready = false;
  }

  async load() {
    try {
      let animations = [];
      if (this.species.model.toLowerCase().endsWith('.fbx')) {
        const loader = new FBXLoader();
        const fbx = await loader.loadAsync(this.species.model);
        this.root = fbx;
        animations = [...(fbx.animations || [])];

        // Collect available bone names for clean track filtering
        const boneNames = new Set();
        this.root.traverse((o) => { if (o.isBone) boneNames.add(o.name); });

        // If the FBX lacks Walk/Run (like Pig, Sheep, Llama), supplement with shared quadruped clips
        const hasWalk = animations.some((c) => c.name.toLowerCase().includes('walk'));
        if (!hasWalk) {
          const shared = await getSharedFarmClips();
          for (const clip of shared) {
            const validTracks = clip.tracks.filter((t) => boneNames.has(t.name.split('.')[0]));
            if (validTracks.length > 0) {
              const cleanClip = new THREE.AnimationClip(clip.name, clip.duration, validTracks);
              animations.push(cleanClip);
            }
          }
        }
      } else {
        const gltf = await G.assets.loadGLB(this.species.model, { force: true });
        this.root = G.assets.cloneSkinned(gltf.scene);
        animations = gltf.animations || [];
      }

      const s = (this.species.scale || 0.5);
      this.root.scale.set(s, s, s);

      this.root.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = false;
        }
      });
      // feste Hüllkugel: entfernte Tiere werden nicht mehr in jedem Bild (und jedem Schatten-Durchgang) gezeichnet
      fitSkinnedBounds(this.root);

      this.torsoBone =
        this.root.getObjectByName('Torso2') ||
        this.root.getObjectByName('Torso') ||
        this.root.getObjectByName('Back') ||
        null;

      this.mixer = new THREE.AnimationMixer(this.root);
      for (const clip of animations) {
        const action = this.mixer.clipAction(clip);
        this.actions[clip.name] = action;

        // Friendly canonical aliases
        const lower = clip.name.toLowerCase();
        if (lower.includes('idle')) {
          if (!this.actions.Idle) this.actions.Idle = this.actions.idle = action;
        } else if (lower.includes('run') || lower.includes('gallop')) {
          if (!this.actions.Gallop) this.actions.Gallop = this.actions.Run = this.actions.run = action;
        } else if (lower.includes('walk')) {
          if (!this.actions.Walk) this.actions.Walk = this.actions.walk = action;
        } else if (lower.includes('death') || lower.includes('die')) {
          if (!this.actions.Death) this.actions.Death = this.actions.death = action;
        } else if (lower.includes('eat') || lower.includes('graze')) {
          if (!this.actions.Eating) this.actions.Eating = this.actions.eating = action;
        } else if (lower.includes('jump')) {
          this.actions.Jump = action;
        }
      }

      // Fallback aliases if specific animations are missing
      if (!this.actions.Gallop && this.actions.Walk) this.actions.Gallop = this.actions.Run = this.actions.Walk;
      if (!this.actions.Eating && this.actions.Idle) this.actions.Eating = this.actions.eating = this.actions.Idle;
      if (!this.actions.Walk && this.actions.Idle) this.actions.Walk = this.actions.walk = this.actions.Idle;

      this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.root.rotation.y = this.rot;
      this.root.userData.isAnimal = true;
      this.root.name = 'animal_' + this.id;

      G.scene.add(this.root);
      if (this.genetics) {
        this.genetics.applyToAnimal(this);
      }
      this.play('Idle', { loop: true });
      this.mixer.update(0.01);
      this.root.updateMatrixWorld(true);
      if (this.torsoBone) {
        this.torsoBone.getWorldPosition(_boneWorldPos);
        this.restTorsoY = _boneWorldPos.y - this.pos.y;
      }

      // Add clickable interaction in the 3D world
      this._registerInteract();

      // If Legendary or Unique, add a radiant rarity glow if no mutation aura exists
      if ((this.rarity === 'legendary' || this.rarity === 'unique' || this.tier === 4) && !this._auraPoints) {
        this._addRarityAura();
      }

      this.ready = true;
      return this;
    } catch (err) {
      console.warn(`[Animal] Failed to load ${this.species.id}:`, err);
      return null;
    }
  }

  _registerInteract() {
    if (this._interactHandle) {
      this._interactHandle.remove();
      this._interactHandle = null;
    }
    if (!G.interact?.add) return;

    const rarityDef = ANIMAL_RARITIES[this.rarity] || ANIMAL_RARITIES.common;
    const tierDef = ANIMAL_TIERS[this.tier] || ANIMAL_TIERS[1];

    this._interactHandle = G.interact.add({
      id: `animal_${this.id}`,
      x: this.pos.x,
      z: this.pos.z,
      r: 1.45,
      y: 1.25,
      label: this.isQuestTarget ? `🐾 [Quest] ${this.name}` : `[${tierDef.shortName} · ${rarityDef.name}] ${this.name}`,
      sub: this.isQuestTarget
        ? 'Beruhigen & Heimschicken [F]'
        : '[F / Klick] Interagieren (Füttern, Reiten, Jagen)',
      color: this.isQuestTarget ? '#77ffaa' : rarityDef.color,
      object: this.root,
      onUse: () => {
        if (!this.alive) return;
        if (this.isQuestTarget && typeof this.onQuestCalm === 'function') {
          this.onQuestCalm();
          return;
        }
        if (G.ui?.animalInteractModal) {
          G.ui.animalInteractModal.open(this);
        } else if (this.isTamed) {
          if (this.species.rideable) {
            G.ui?.mountPanel?.open?.(this);
          } else {
            G.breeding?.open?.();
          }
        } else {
          G.animals?.tameAnimal?.(this);
        }
      },
      enabled: () => this.alive && this.state !== 'mounted' && !this.rider,
    });
  }

  _addRarityAura() {
    if (!this.root) return;
    const isUnique = this.rarity === 'unique';
    const isLeg = this.rarity === 'legendary';
    const pColor = isUnique ? 0xffdf77 : isLeg ? 0xff8822 : 0x44bbff;

    const pCount = 14;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(pCount * 3);
    const colors = new Float32Array(pCount * 3);
    const col = new THREE.Color(pColor);

    for (let i = 0; i < pCount; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 1.5;
      positions[i * 3 + 1] = Math.random() * 1.6 + 0.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
      colors[i * 3 + 0] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geo, mat);
    this.root.add(points);
    this._auraPoints = points;
  }

  play(clipName, { loop = true, fade = 0.25 } = {}) {
    if (!this.actions || !this.mixer) return;
    const next = this.actions[clipName] ||
      this.actions[clipName.toLowerCase()] ||
      this.actions[`Armature|${clipName}`] ||
      (clipName === 'Gallop' ? (this.actions.Run || this.actions['Armature|Run'] || this.actions.Walk) : null) ||
      (clipName === 'Run' ? (this.actions.Gallop || this.actions['Armature|Run'] || this.actions.Walk) : null) ||
      (clipName === 'Walk' ? (this.actions.Walk || this.actions['Armature|Walk'] || this.actions['Armature|WalkSlow']) : null) ||
      (clipName === 'Death' ? (this.actions.Death || this.actions['Armature|Death']) : null) ||
      (clipName === 'Eating' ? (this.actions.Eating || this.actions.Idle) : null) ||
      this.actions.Idle ||
      this.actions.idle ||
      this.actions['Armature|Idle'];
    if (!next) return;

    if (this.activeAction === next) return;

    if (this.activeAction) {
      this.activeAction.fadeOut(fade);
    }

    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce);
    next.clampWhenFinished = !loop;
    next.fadeIn(fade);
    next.play();
    this.activeAction = next;
  }

  mount(player) {
    if (!this.species.rideable || !this.alive || this.rider) return false;
    this.rider = player;
    this.state = 'mounted';
    this.pos.x = player.pos.x;
    this.pos.z = player.pos.z;
    this.rot = player.rot;
    this.targetRot = player.rot;
    // Mark mount meshes with hero stencil so the mount body does not trigger self-xray on the rider's far leg
    if (this.root) {
      this.root.traverse((o) => {
        if (o.isMesh) {
          o.renderOrder = 20;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) if (m) heroStencil(m);
        }
      });
    }
    this.play('Idle', { loop: true });
    return true;
  }

  dismount() {
    if (!this.rider) return;
    const p = this.rider;
    this.rider = null;
    this.mountBobY = 0;
    this.state = this.isPet ? 'follow' : 'idle';
    // Step the animal slightly to the side of the player on dismount
    if (p) {
      this.pos.x = p.pos.x - Math.cos(p.rot) * 1.1;
      this.pos.z = p.pos.z + Math.sin(p.rot) * 1.1;
    }
    this.play('Idle', { loop: true });
  }

  /** Compute the vertical & forward offset for `G.player.model.root` so the rider sits flush on the animal's back. */
  getRiderRootOffset() {
    const baseOffset = this.species.mountOffset || { y: 0.85, z: -0.06 };
    // Dynamic formula from measured unscaled saddle height (`saddleHeight * scale - 0.86`)
    const s = this.species.scale || 0.5;
    const computedY = this.species.saddleHeight
      ? this.species.saddleHeight * s - 0.86
      : baseOffset.y;
    return {
      y: computedY + (this.mountBobY || 0),
      z: baseOffset.z ?? -0.06,
    };
  }

  takeDamage(amount, source) {
    if (!this.alive) return;
    this.hp -= amount;
    if (this.actions.Idle_HitReact1 || this.actions.Idle_HitReact2) {
      const act = Math.random() < 0.5 ? 'Idle_HitReact1' : 'Idle_HitReact2';
      this.play(act, { loop: false, fade: 0.1 });
    }

    if (this.hp <= 0) {
      this.die();
    } else if (this.species.category === 'herbivore') {
      this.state = 'flee';
      this.stateTimer = 5;
    } else if (this.species.category === 'predator') {
      this.state = 'attack';
    }
  }

  die() {
    this.alive = false;
    this.state = 'dead';
    if (this.rider) this.dismount();
    this.play('Death', { loop: false, fade: 0.15 });
    G.events?.emit?.('animal:death', { animal: this });
    setTimeout(() => this.destroy(), 8000);
  }

  destroy() {
    if (this.isPet) {
      G.autoLoot?.releaseTarget?.('pet');
    }
    if (this._interactHandle) {
      this._interactHandle.remove();
      this._interactHandle = null;
    }
    if (this.root && this.root.parent) {
      this.root.parent.remove(this.root);
    }
    this.alive = false;
  }

  /**
   * Animation nach Entfernung zum Helden (Leistung): nah jedes Bild, mittel ~10×/s, fern ~3×/s. Die Zeit geht nicht verloren
   * (aufgesammelt), nur die Knochen werden seltener gestellt – aus 40+ m sieht man den Unterschied nicht.
   */
  _tickMixer(dt) {
    const p = G.player && G.player.pos;
    const d = p ? Math.hypot(this.pos.x - p.x, this.pos.z - p.z) : 0;
    if (d < 40 || this.state === 'mounted') {
      if (this._mixAcc) { dt += this._mixAcc; this._mixAcc = 0; }
      this.mixer.update(dt);
      return;
    }
    this._mixAcc = (this._mixAcc || 0) + dt;
    if (this._mixAcc >= (d < 80 ? 0.1 : 0.3)) { this.mixer.update(this._mixAcc); this._mixAcc = 0; }
  }

  update(dt) {
    if (!this.ready || !this.alive) {
      if (this.mixer) this.mixer.update(dt);
      return;
    }

    if (this.mixer) this._tickMixer(dt);
    if (this.attackCd > 0) this.attackCd -= dt;

    // Height sync with ground
    const groundY = G.nav?.heightAt ? G.nav.heightAt(this.pos.x, this.pos.z) : 0;
    this.pos.y = groundY;

    if (this.state === 'mounted' && this.rider) {
      this._updateMounted(dt);
    } else {
      this._updateAI(dt);
      const dRot = wrapAngle(this.targetRot - this.rot);
      this.rot += dRot * Math.min(1, dt * 10);
      this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.root.rotation.y = this.rot;

      // Keep clickable interact collider locked to the animal's moving world coordinates
      if (this._interactHandle) {
        this._interactHandle.x = this.pos.x;
        this._interactHandle.z = this.pos.z;
      }
    }

    // Animate mutation aura particles if active
    if (this._auraPoints) {
      const posAttr = this._auraPoints.geometry?.attributes?.position;
      if (posAttr) {
        const arr = posAttr.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] += dt * 0.45;
          if (arr[i + 1] > 2.2) arr[i + 1] = 0.2 + Math.random() * 0.3;
        }
        posAttr.needsUpdate = true;
      }
    }
  }

  _updateMounted(dt) {
    const p = this.rider;
    // Lock animal position & rotation 1:1 with the player so the mount never lags behind
    this.pos.x = p.pos.x;
    this.pos.z = p.pos.z;
    this.rot = p.rot;
    this.targetRot = p.rot;
    this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.root.rotation.y = this.rot;

    const moving = p.speed > 0.35 || (p.vel && (Math.abs(p.vel.x) + Math.abs(p.vel.z) > 0.35));
    if (moving) {
      this.play('Gallop', { loop: true, fade: 0.14 });
      this._hoofAcc += (p.speed || 6) * dt;
      if (this._hoofAcc >= 2.2) {
        this._hoofAcc = 0;
        const surf = G.world?.surfaceAt ? G.world.surfaceAt(this.pos.x, this.pos.z) : 'dirt';
        G.audio?.footstep?.(surf);
        G.fx?.burst?.('dust', this.pos.x, 0.05, this.pos.z, { count: 3, scale: 0.55, speed: 0.6 });
      }
    } else {
      this.play('Idle', { loop: true, fade: 0.2 });
      this._hoofAcc = 0;
    }

    // Read the live spine bone bounce so the rider moves up and down with the animal's gallop
    if (this.torsoBone && this.restTorsoY !== null) {
      this.root.updateMatrixWorld(true);
      this.torsoBone.getWorldPosition(_boneWorldPos);
      const curBoneY = _boneWorldPos.y - this.pos.y;
      this.mountBobY = Math.max(-0.18, Math.min(0.22, curBoneY - this.restTorsoY));
    } else {
      this.mountBobY = moving ? Math.sin(performance.now() * 0.012) * 0.05 : 0;
    }

    // Re-sync the rider's visual pose immediately after the mount updates its transform
    if (p.model?.applyMountPose) {
      p.model.applyMountPose(this);
    }
  }

  _updateAI(dt) {
    this.stateTimer -= dt;

    const p = G.player;
    const distToPlayer = p ? Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z) : 999;

    // Behavior states
    if (this.isPet && p) {
      this._updatePetAI(dt, p, distToPlayer);
      return;
    }

    // Passive hunger increase for wild predators
    const isWildPredator = !this.isTamed && !this.isPet && this.species.category === 'predator';
    if (isWildPredator) {
      this.hunger = Math.min(100, (this.hunger || 0) + dt * 0.15);
    }

    // Predation logic for wild predators
    if (isWildPredator) {
      if (this.state === 'hunt') {
        if (!this.targetPrey || !this.targetPrey.alive) {
          this.targetPrey = null;
          this.state = 'idle';
          this.stateTimer = 2 + Math.random() * 2;
        } else {
          const preyDist = Math.hypot(this.pos.x - this.targetPrey.pos.x, this.pos.z - this.targetPrey.pos.z);
          if (preyDist > 1.35) {
            this._moveTowards(this.targetPrey.pos, this.species.runSpeed || 8.5, 'Gallop', dt);
          } else {
            // Melee strike distance
            this.targetRot = Math.atan2(this.targetPrey.pos.x - this.pos.x, this.targetPrey.pos.z - this.pos.z);
            if (this.attackCd <= 0) {
              this.play('Attack', { loop: false, fade: 0.1 });
              this.attackCd = 1.0;
              const dmg = this.species.damage || 25;
              this.targetPrey.hp -= dmg;
              G.audio?.play?.('hit_flesh');
              G.fx?.burst?.('dust', this.targetPrey.pos.x, 0.4, this.targetPrey.pos.z, { count: 5, scale: 0.5 });

              if (this.targetPrey.hp <= 0) {
                const slainPrey = this.targetPrey;
                slainPrey.die();
                this.targetPrey = null;
                this.hunger = Math.max(0, this.hunger - 60);
                this.state = 'graze';
                this.stateTimer = 6.0;
                G.events?.emit?.('ecology:predation', { predator: this, prey: slainPrey });
              }
            }
          }
          return;
        }
      } else if (this.hunger >= 50 && this.state !== 'graze' && this.state !== 'flee') {
        // Look for prey within hunting radius
        let nearestPrey = null;
        let minPreyDist = 20.0;
        if (G.animals?.animals) {
          for (const other of G.animals.animals) {
            if (other === this || !other.alive || other.species.category !== 'herbivore') continue;
            const d = Math.hypot(this.pos.x - other.pos.x, this.pos.z - other.pos.z);
            if (d < minPreyDist) {
              minPreyDist = d;
              nearestPrey = other;
            }
          }
        }
        if (nearestPrey) {
          this.targetPrey = nearestPrey;
          this.state = 'hunt';
          this.stateTimer = 18.0;
          if (nearestPrey.state !== 'flee') {
            nearestPrey.state = 'flee';
            nearestPrey.fleeFrom = this;
            nearestPrey.stateTimer = 8.0;
          }
          return;
        }
      }
    }

    if (this.stateTimer <= 0) {
      this._pickNewState();
    }

    if (this.state === 'graze') {
      this.play('Eating', { loop: true });
    } else if (this.state === 'idle') {
      this.play('Idle', { loop: true });
    } else if (this.state === 'wander' && this.moveTarget) {
      this._moveTowards(this.moveTarget, this.species.speed, 'Walk', dt);
      if (this.moveTarget) {
        const dist = Math.hypot(this.pos.x - this.moveTarget.x, this.pos.z - this.moveTarget.z);
        if (dist < 0.6) {
          this.state = 'idle';
          this.stateTimer = 2 + Math.random() * 4;
          this.moveTarget = null;
        }
      }
    } else if (this.state === 'flee') {
      const danger = this.fleeFrom || p;
      if (danger) {
        const dDanger = Math.hypot(this.pos.x - danger.pos.x, this.pos.z - danger.pos.z);
        if (dDanger > 22.0) {
          this.state = 'idle';
          this.fleeFrom = null;
          this.stateTimer = 2 + Math.random() * 3;
        } else {
          const fleeTarget = {
            x: this.pos.x + (this.pos.x - danger.pos.x) * 1.5,
            z: this.pos.z + (this.pos.z - danger.pos.z) * 1.5,
          };
          this._moveTowards(fleeTarget, this.species.runSpeed, 'Gallop', dt);
        }
      } else {
        this.state = 'idle';
        this.stateTimer = 2 + Math.random() * 3;
      }
    }
  }

  _updatePetAI(dt, player, distToPlayer) {
    // Companion Combat Pet Logic (e.g. Wolf/Husky)
    if (distToPlayer > 18) {
      // Teleport closer if fallen behind
      this.pos.x = player.pos.x + Math.sin(player.rot + Math.PI) * 2;
      this.pos.z = player.pos.z + Math.cos(player.rot + Math.PI) * 2;
      return;
    }

    // Look for nearby enemies to attack if predator/canine
    let nearestEnemy = null;
    let minDist = 7;
    if (G.monsters?.list) {
      for (const m of G.monsters.list) {
        if (!m.alive || m.faction !== 'enemy') continue;
        const d = Math.hypot(this.pos.x - m.pos.x, this.pos.z - m.pos.z);
        if (d < minDist) {
          minDist = d;
          nearestEnemy = m;
        }
      }
    }

    if (nearestEnemy && (this.species.damage || 0) > 0) {
      // Attack enemy
      const d = Math.hypot(this.pos.x - nearestEnemy.pos.x, this.pos.z - nearestEnemy.pos.z);
      if (d > 1.4) {
        this._moveTowards(nearestEnemy.pos, this.species.runSpeed, 'Gallop', dt);
      } else {
        // In attack range
        this.targetRot = Math.atan2(nearestEnemy.pos.x - this.pos.x, nearestEnemy.pos.z - this.pos.z);
        if (this.attackCd <= 0) {
          this.play('Attack', { loop: false, fade: 0.1 });
          this.attackCd = 1.1;

          // Shadow mutation: Teleport behind enemy before striking
          if (this.genetics?.mutations.includes('shadow') && Math.random() < 0.4) {
            this.pos.x = nearestEnemy.pos.x + Math.sin(nearestEnemy.rot) * 1.2;
            this.pos.z = nearestEnemy.pos.z + Math.cos(nearestEnemy.rot) * 1.2;
            G.fx?.burst?.('shadow', this.pos.x, 0.5, this.pos.z, { count: 8, scale: 0.8 });
          }

          if (G.combat?.damage) {
            const rawDmg = (this.species.damage || 20) * (this.genetics?.strength || 1.0);
            const dmg = Math.round(rawDmg);
            G.combat.damage(nearestEnemy, {
              amount: dmg,
              source: G.player,
              element: this.genetics?.mutations.includes('ember') ? 'fire' : 'physical',
            });
            G.audio?.play?.('hit_flesh');

            // Mutation attack riders
            if (this.genetics?.mutations.includes('frost')) {
              nearestEnemy.speed = (nearestEnemy.speed || 3.0) * 0.65;
              G.fx?.burst?.('frost', nearestEnemy.pos.x, 0.6, nearestEnemy.pos.z, { count: 6, scale: 0.6 });
            }
            if (this.genetics?.mutations.includes('ember')) {
              G.fx?.burst?.('fire', nearestEnemy.pos.x, 0.5, nearestEnemy.pos.z, { count: 8, scale: 0.7 });
            }
          }
        }
      }
    } else {
      // Check Auto-Loot for Pet
      const lootTarget = G.autoLoot?.findTargetFor?.('pet', this.pos, 16);
      if (lootTarget) {
        const lootDist = Math.hypot(this.pos.x - lootTarget.x, this.pos.z - lootTarget.z);
        if (lootDist > 1.25) {
          this._moveTowards({ x: lootTarget.x, z: lootTarget.z }, this.species.runSpeed || 8.0, 'Gallop', dt);
        } else {
          G.autoLoot?.pickupTarget?.('pet', lootTarget);
          this.play('Eat', { loop: false, fade: 0.15 });
        }
      } else {
        // Follow the player
        if (distToPlayer > 3.2) {
          const run = distToPlayer > 6.0;
          const target = {
            x: player.pos.x + Math.sin(player.rot + 2.5) * 2.2,
            z: player.pos.z + Math.cos(player.rot + 2.5) * 2.2,
          };
          this._moveTowards(target, run ? this.species.runSpeed : this.species.speed, run ? 'Gallop' : 'Walk', dt);
        } else {
          this.play('Idle', { loop: true });
        }
      }
    }
  }

  _enforceAreaBoundaries() {
    if (this.pastureZone && !this.isMount && !this.isPet) {
      const { cx, cz, radius } = this.pastureZone;
      const d = Math.hypot(this.pos.x - cx, this.pos.z - cz);
      if (d > radius + 0.8) {
        const angle = Math.atan2(this.pos.x - cx, this.pos.z - cz);
        this.pos.x = cx + Math.sin(angle) * radius;
        this.pos.z = cz + Math.cos(angle) * radius;
        this.moveTarget = null;
        this.state = 'idle';
        this.stateTimer = 1.5;
        return;
      }
    }

    const areaId = G.world?.id;
    if (areaId === 'town') {
      // Keep settlement animals strictly inside Emberwatch walls and away from the north gate corridor
      const maxDist = 39.5;
      this.pos.x = Math.max(-maxDist, Math.min(maxDist, this.pos.x));
      this.pos.z = Math.max(-38.0, Math.min(maxDist, this.pos.z));
      if (this.moveTarget && (this.pos.z <= -38.0 || Math.abs(this.pos.x) >= maxDist || this.pos.z >= maxDist)) {
        this.moveTarget = null;
        this.state = 'idle';
        this.stateTimer = 2.0;
      }
    } else if (areaId === 'greyfields') {
      // Global bounds for The Grey Fields
      this.pos.x = Math.max(-122, Math.min(122, this.pos.x));
      this.pos.z = Math.max(-130, Math.min(118, this.pos.z));

      // Emberwatch south gate barrier in greyfields (entrance is at x: 28, z: 121.2)
      // Animals must stay at least 7m north of the gate
      if (this.pos.z > 113.5 && this.pos.x > 16.0 && this.pos.x < 40.0) {
        this.pos.z = 113.5;
        if (this.moveTarget) {
          this.moveTarget = null;
          this.state = 'idle';
          this.stateTimer = 2.5;
        }
      }
    }
  }

  _pickNewState() {
    const r = Math.random();
    if (r < 0.4) {
      this.state = 'graze';
      this.stateTimer = 3 + Math.random() * 5;
    } else if (r < 0.75) {
      this.state = 'wander';
      this.stateTimer = 4 + Math.random() * 4;
      const dist = 3 + Math.random() * 6;
      const angle = Math.random() * TAU;
      let tx = this.pos.x + Math.sin(angle) * dist;
      let tz = this.pos.z + Math.cos(angle) * dist;

      const areaId = G.world?.id;
      if (this.pastureZone && !this.isMount && !this.isPet) {
        const { cx, cz, radius } = this.pastureZone;
        const distFromCenter = Math.hypot(this.pos.x - cx, this.pos.z - cz);
        if (distFromCenter > radius * 0.85) {
          const angleToCenter = Math.atan2(cx - this.pos.x, cz - this.pos.z);
          const d = 1.5 + Math.random() * (radius * 0.45);
          tx = this.pos.x + Math.sin(angleToCenter) * d;
          tz = this.pos.z + Math.cos(angleToCenter) * d;
        } else {
          const a = Math.random() * TAU;
          const d = 1.2 + Math.random() * (radius * 0.4);
          tx = this.pos.x + Math.sin(a) * d;
          tz = this.pos.z + Math.cos(a) * d;
          if (Math.hypot(tx - cx, tz - cz) > radius) {
            tx = cx + Math.sin(a) * (radius * 0.75);
            tz = cz + Math.cos(a) * (radius * 0.75);
          }
        }
      } else if (areaId === 'town') {
        tx = Math.max(-38, Math.min(38, tx));
        tz = Math.max(-37, Math.min(38, tz));
      } else if (areaId === 'greyfields') {
        tx = Math.max(-120, Math.min(120, tx));
        tz = Math.max(-128, Math.min(113, tz));
      }

      if (G.nav && typeof G.nav.isWalkable === 'function' && !G.nav.isWalkable(tx, tz, 0.4)) {
        const nw = G.nav.nearestWalkable?.(tx, tz, 0.4, 5);
        if (nw) {
          tx = nw.x;
          tz = nw.z;
        } else {
          this.state = 'idle';
          this.stateTimer = 2 + Math.random() * 2;
          return;
        }
      }

      this.moveTarget = { x: tx, z: tz };
    } else {
      this.state = 'idle';
      this.stateTimer = 2 + Math.random() * 3;
    }
  }

  _moveTowards(target, speed, clipName, dt) {
    if (!target) return;
    const dx = target.x - this.pos.x;
    const dz = target.z - this.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;

    this.targetRot = Math.atan2(dx, dz);
    this.play(clipName, { loop: true });

    const step = Math.min(len, speed * dt);
    const stepX = (dx / len) * step;
    const stepZ = (dz / len) * step;

    if (G.nav && typeof G.nav.slide === 'function') {
      const out = { x: this.pos.x, z: this.pos.z, blocked: false };
      G.nav.slide(this.pos.x, this.pos.z, stepX, stepZ, 0.45, out);
      this.pos.x = out.x;
      this.pos.z = out.z;
      if (out.blocked && this.state === 'wander') {
        this.state = 'idle';
        this.stateTimer = 1.5 + Math.random() * 2;
        this.moveTarget = null;
      }
    } else {
      this.pos.x += stepX;
      this.pos.z += stepZ;
    }

    this._enforceAreaBoundaries();
  }

  setPastureZone(cx, cz, radius) {
    this.pastureZone = { cx, cz, radius };
    if (!this.isMount && !this.isPet) {
      const d = Math.hypot(this.pos.x - cx, this.pos.z - cz);
      if (d > radius) {
        this.pos.x = cx + (Math.random() - 0.5) * (radius * 0.4);
        this.pos.z = cz + (Math.random() - 0.5) * (radius * 0.4);
        this.moveTarget = null;
        this.state = 'idle';
      }
    }
  }
}
