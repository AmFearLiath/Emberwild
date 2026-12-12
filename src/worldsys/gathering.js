// Interactive 3D Gathering Controller ("Axt, Picke & Ressourcentransport")
// Manages physical tree chopping, rock/ore breaking, sweet-spot resonance strikes,
// physics-simulated rolling 3D loot drops, magnetic vacuum collection, and central warehouse routing.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { rules } from '../core/rules.js';
import {
  GATHERING_TOOLS,
  RESOURCE_NODES,
  GATHERING_MECHANICS,
} from '../data/gatheringBalance.js';

export class GatheringManager {
  constructor() {
    this.nodes = new Map();      // id -> { def, pos, rot, hp, maxHp, root, sweetSpotAngle, respawnTimer, mesh }
    this.drops = [];            // [{ mesh, itemId, count, vel, pos, life, groundY }]
    this.dropGroup = new THREE.Group();
    this.dropGroup.name = 'world_gathering_drops';
    this._initialized = false;
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;
    G.gathering = this;

    if (G.scene) {
      G.scene.add(this.dropGroup);
    }

    G.events?.on('area:exit', () => this.clearDrops());
  }

  clearDrops() {
    while (this.dropGroup.children.length > 0) {
      const c = this.dropGroup.children[0];
      this.dropGroup.remove(c);
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
    this.drops = [];
  }

  /**
   * Register a gatherable node (tree, boulder, ore deposit) in the active area.
   */
  registerNode(id, typeKey, x, z, rot = 0, rootObject = null) {
    const def = RESOURCE_NODES[typeKey];
    if (!def) return null;

    const node = {
      id,
      def,
      typeKey,
      pos: { x, z },
      rot,
      hp: def.maxHp,
      maxHp: def.maxHp,
      root: rootObject,
      sweetSpotAngle: Math.random() * Math.PI * 2,
      respawnTimer: 0,
      isHarvested: false,
    };
    this.nodes.set(id, node);
    return node;
  }

  /**
   * Strike a resource node with an active tool or attack.
   * Returns { hit: boolean, destroyed: boolean, damage: number, sweetSpot: boolean, drops: array }
   */
  strikeNode(nodeId, strikeAngle, toolKey = null) {
    const node = this.nodes.get(nodeId);
    if (!node || node.isHarvested) return { hit: false };

    const def = node.def;
    const tool = (toolKey && GATHERING_TOOLS[toolKey]) || { damagePerHit: 20, tier: 1 };

    // Check sweet-spot critical strike
    let sweetSpot = false;
    let angleDiff = Math.abs(strikeAngle - node.sweetSpotAngle) % (Math.PI * 2);
    if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

    if (angleDiff <= (def.sweetSpotArc || 0.7) * 0.5) {
      sweetSpot = true;
    }

    const multiplier = sweetSpot ? GATHERING_MECHANICS.sweetSpot.multiplierDamage : 1.0;
    const dmg = Math.round(tool.damagePerHit * multiplier * rules.abbau);
    node.hp = Math.max(0, node.hp - dmg);

    // Audio & FX reactions
    if (sweetSpot) {
      G.audio?.play?.(GATHERING_MECHANICS.sweetSpot.soundName, { x: node.pos.x, z: node.pos.z, vol: 0.85 });
      G.fx?.burst?.('sparks', node.pos.x, 1.2, node.pos.z, { count: GATHERING_MECHANICS.sweetSpot.sparkCount });
    }
    if (def.hitSfx) {
      G.audio?.play?.(def.hitSfx, { x: node.pos.x, z: node.pos.z });
    }
    if (G.fx?.burst) {
      G.fx.burst('dust', node.pos.x, 0.8, node.pos.z, { count: 8, color: def.particleColor });
    }

    // Node wobble reaction
    if (node.root) {
      const shakeDist = GATHERING_MECHANICS.nodeShake.maxOffset;
      const ox = (Math.random() - 0.5) * shakeDist;
      const oz = (Math.random() - 0.5) * shakeDist;
      node.root.position.x += ox;
      node.root.position.z += oz;
      setTimeout(() => {
        if (node.root) {
          node.root.position.x -= ox;
          node.root.position.z -= oz;
        }
      }, GATHERING_MECHANICS.nodeShake.durationSeconds * 1000);
    }

    const destroyed = node.hp <= 0;
    let generatedDrops = [];

    if (destroyed) {
      node.isHarvested = true;
      node.respawnTimer = (def.respawnSeconds || 240) * rules.nachwachsen;
      if (node.root) {
        node.root.visible = false;
      }
      if (def.fallSfx) {
        G.audio?.play?.(def.fallSfx, { x: node.pos.x, z: node.pos.z });
      }

      // Roll Loot Drops from loot table
      const bonusChance = sweetSpot ? GATHERING_MECHANICS.sweetSpot.multiplierBonusDropPct : 0;
      for (const entry of def.drops) {
        const roll = Math.random();
        if (roll <= (entry.chance + bonusChance)) {
          const count = Math.floor(entry.count[0] + Math.random() * (entry.count[1] - entry.count[0] + 1));
          this.spawnPhysicalDrop(entry.itemId, count, node.pos.x, 1.2, node.pos.z, def.particleColor);
          generatedDrops.push({ itemId: entry.itemId, count });
        }
      }
    } else {
      // Rotate sweet-spot slightly after each hit to keep player engaged
      node.sweetSpotAngle = (node.sweetSpotAngle + 1.2 + Math.random() * 0.8) % (Math.PI * 2);
    }

    return {
      hit: true,
      destroyed,
      damage: dmg,
      sweetSpot,
      remainingHp: node.hp,
      maxHp: node.maxHp,
      drops: generatedDrops,
    };
  }

  /**
   * Spawn a 3D physical loot entity that rolls realistically on the terrain.
   */
  spawnPhysicalDrop(itemId, count, x, y, z, tintColor = 0xc49a4e) {
    const geo = new THREE.DodecahedronGeometry(0.24, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: tintColor,
      roughness: 0.5,
      metalness: 0.2,
      emissive: tintColor,
      emissiveIntensity: 0.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    this.dropGroup.add(mesh);

    const scatter = GATHERING_MECHANICS.lootDropPhysics.initialScatterVelocity;
    const ang = Math.random() * Math.PI * 2;
    const speed = 0.5 + Math.random() * scatter;

    const drop = {
      mesh,
      itemId,
      count,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(Math.cos(ang) * speed, GATHERING_MECHANICS.lootDropPhysics.popVerticalVelocity, Math.sin(ang) * speed),
      rotVel: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8),
      life: GATHERING_MECHANICS.lootDropPhysics.autoDespawnSeconds,
      groundY: 0,
      collected: false,
    };
    this.drops.push(drop);
  }

  update(dt) {
    if (!dt || dt <= 0) return;

    // 1. Respawn Timers for harvested nodes
    for (const node of this.nodes.values()) {
      if (node.isHarvested && node.respawnTimer > 0) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.isHarvested = false;
          node.hp = node.maxHp;
          if (node.root) {
            node.root.visible = true;
            node.root.scale.set(0.1, 0.1, 0.1);
            // Growth spring
            let t = 0;
            const growInterval = setInterval(() => {
              t += 0.05;
              const s = Math.min(1.0, t * 1.5);
              if (node.root) node.root.scale.set(s, s, s);
              if (s >= 1.0) clearInterval(growInterval);
            }, 30);
          }
        }
      }
    }

    // 2. Physics & Magnetic Vacuum for 3D Loot Drops (Hero, Companion & Mount Auto-Loot)
    const collectors = [];
    if (G.player?.pos) {
      collectors.push({ x: G.player.pos.x, z: G.player.pos.z, y: 0.8, type: 'hero', name: G.character?.name || 'Held' });
    }
    const mount = G.animals?.activeMount;
    if (mount?.group?.position) {
      collectors.push({ x: mount.group.position.x, z: mount.group.position.z, y: 0.9, type: 'mount', name: mount.name || 'Reittier' });
    } else if (mount?.pos) {
      collectors.push({ x: mount.pos.x, z: mount.pos.z, y: 0.9, type: 'mount', name: mount.name || 'Reittier' });
    }
    const companion = G.animals?.activePet || G.companion || G.mercenaries?.activeMercenary;
    if (companion?.group?.position) {
      collectors.push({ x: companion.group.position.x, z: companion.group.position.z, y: 0.6, type: 'companion', name: companion.name || 'Begleiter' });
    } else if (companion?.pos) {
      collectors.push({ x: companion.pos.x, z: companion.pos.z, y: 0.6, type: 'companion', name: companion.name || 'Begleiter' });
    }

    const baseVacuumRadius = GATHERING_MECHANICS.lootDropPhysics.magneticVacuumRadius;
    const vacuumSpeed = GATHERING_MECHANICS.lootDropPhysics.magneticSpeed;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      drop.life -= dt;
      if (drop.life <= 0) {
        this.dropGroup.remove(drop.mesh);
        drop.mesh.geometry.dispose();
        drop.mesh.material.dispose();
        this.drops.splice(i, 1);
        continue;
      }

      // Check nearest collector (Player, Companion, or Mount)
      let closest = null;
      let closestDist = Infinity;
      for (const c of collectors) {
        const d = Math.hypot(c.x - drop.pos.x, c.z - drop.pos.z);
        if (d < closestDist) {
          closestDist = d;
          closest = c;
        }
      }

      const activeRadius = closest?.type !== 'hero' ? baseVacuumRadius * 1.35 : baseVacuumRadius;

      if (closest && closestDist <= activeRadius) {
        // Magnetic pull towards nearest hero/companion/mount
        const factor = Math.min(1, vacuumSpeed * dt / Math.max(0.1, closestDist));
        drop.pos.x += (closest.x - drop.pos.x) * factor;
        drop.pos.z += (closest.z - drop.pos.z) * factor;
        drop.pos.y += (closest.y - drop.pos.y) * factor;

        if (closestDist <= 0.55 && !drop.collected) {
          drop.collected = true;
          this._collectDrop(drop, closest);
          this.dropGroup.remove(drop.mesh);
          drop.mesh.geometry.dispose();
          drop.mesh.material.dispose();
          this.drops.splice(i, 1);
          continue;
        }
      } else {
        // Normal ballistic physics & bounce
        drop.vel.y += GATHERING_MECHANICS.lootDropPhysics.gravity * dt;
        drop.pos.addScaledVector(drop.vel, dt);

        if (drop.pos.y <= drop.groundY + 0.15) {
          drop.pos.y = drop.groundY + 0.15;
          if (drop.vel.y < -0.8) {
            drop.vel.y = -drop.vel.y * 0.45; // bounce
            drop.vel.x *= GATHERING_MECHANICS.lootDropPhysics.groundFriction;
            drop.vel.z *= GATHERING_MECHANICS.lootDropPhysics.groundFriction;
          } else {
            drop.vel.set(0, 0, 0);
          }
        }
      }

      // Sync mesh
      drop.mesh.position.copy(drop.pos);
      drop.mesh.rotation.x += drop.rotVel.x * dt;
      drop.mesh.rotation.y += drop.rotVel.y * dt;
      drop.mesh.rotation.z += drop.rotVel.z * dt;
    }
  }

  _collectDrop(drop, collector = null) {
    const s = G.settlement?.resources || G.character?.settlement?.resources;
    if (s && s[drop.itemId] !== undefined) {
      s[drop.itemId] += drop.count;
    } else if (G.character?.inventory) {
      G.character.inventory.add?.(drop.itemId, drop.count);
    }
    G.audio?.play?.('loot_gold', { vol: 0.65 });
    G.fx?.burst?.('magic', drop.pos.x, drop.pos.y, drop.pos.z, { count: 6, scale: 0.4 });
    const tag = collector?.type === 'mount' ? '[Reittier-AutoLoot] ' : (collector?.type === 'companion' ? '[Begleiter-AutoLoot] ' : '');
    G.ui?.toast?.(`${tag}+${drop.count}x ${drop.itemId.toUpperCase()} aufgesammelt!`, 2.0);
  }
}

export const gathering = new GatheringManager();

