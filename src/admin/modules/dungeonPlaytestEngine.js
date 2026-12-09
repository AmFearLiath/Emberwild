/**
 * ============================================================================
 * EMBERWILD 3D DUNGEON DESIGNER — LIVE 3D PLAYTEST ENGINE
 * ============================================================================
 * Allows creators to test their dungeon live right inside the 3D Studio!
 * - Spawns a 3D Hero with torchlight, WASD movement, LMB/Space attack & [E] interact
 * - Spawns active 3D Monsters, Mini-Bosses & Bosses from placed Spawners
 * - Evaluates Locked Doors (checks key inventory or linked triggers)
 * - Evaluates Breakable Walls (shudders on hit, shatters into rubble on 0 HP)
 * - Evaluates Triggers, Pressure Plates, Levers & Spike Traps
 * - Evaluates Chests & Secret Stashes (rolls random or manual loot)
 * - Evaluates Conditional Portals (unlocks when Boss/Mini-Boss/All Monsters cleared)
 * ============================================================================
 */

import * as THREE from 'three';
import { itemCatalogue } from '../../core/catalog/itemCatalogue.js';
import { G } from '../../core/G.js';

export class DungeonPlaytestController {
  constructor(editor) {
    this.editor = editor;
    this.active = false;
    this.heroMesh = null;
    this.heroPos = new THREE.Vector3(0, 0, 0);
    this.heroRot = 0;
    this.heroHp = 500;
    this.heroMaxHp = 500;
    this.goldCollected = 0;
    this.keysCollected = new Set();
    this.lootCollected = [];
    this.activatedTriggers = new Set();
    this.openedDoors = new Set();
    this.brokenWalls = new Set();
    this.openedChests = new Set();
    this.spawnedEnemies = [];
    this.bossDefeated = false;
    this.minibossDefeated = false;
    this.statusMessage = 'WASD: Bewegen · LEERTASTE / Klick: Schlag (Wände & Gegner) · E: Interagieren (Türen, Truhen, Schalter, Portale)';

    this.keysDown = new Set();
    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundKeyUp = this._onKeyUp.bind(this);
  }

  get enemies() { return this.spawnedEnemies; }
  get collectedKeys() { return this.keysCollected; }
  get collectedGold() { return this.goldCollected; }
  get collectedLoot() { return this.lootCollected; }
  get unlockedDoors() { return this.openedDoors; }

  start() {
    const floor = this.editor.getActiveFloor();
    if (!floor) return;

    this.active = true;
    this.heroHp = 500;
    this.goldCollected = 0;
    this.keysCollected.clear();
    this.lootCollected = [];
    this.activatedTriggers.clear();
    this.openedDoors.clear();
    this.brokenWalls.clear();
    this.openedChests.clear();
    this.spawnedEnemies = [];
    this.bossDefeated = false;
    this.minibossDefeated = false;

    const cellSize = 2.0;
    const offsetX = -(floor.gridW * cellSize) / 2;
    const offsetZ = -(floor.gridH * cellSize) / 2;

    // Find entrance portal or first walkable floor tile
    let startGX = Math.floor(floor.gridW / 2);
    let startGZ = Math.floor(floor.gridH / 2);
    for (const [key, cell] of Object.entries(floor.cells || {})) {
      if (cell.object?.type === 'portal_outside' || cell.object?.type === 'portal_prev') {
        const [gx, gz] = key.split(',').map(Number);
        startGX = gx;
        startGZ = gz;
        break;
      } else if (cell.floor && !cell.object) {
        const [gx, gz] = key.split(',').map(Number);
        startGX = gx;
        startGZ = gz;
      }
    }

    this.heroPos.set(
      offsetX + startGX * cellSize + cellSize / 2,
      0.15,
      offsetZ + startGZ * cellSize + cellSize / 2
    );

    // Build 3D Hero Avatar with warm Hero Torchlight
    const heroGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.38, 0.9, 6, 12) : new THREE.CylinderGeometry(0.38, 0.38, 1.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3, emissive: new THREE.Color(0x0284c7), emissiveIntensity: 0.35 })
    );
    body.position.y = 0.85;

    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 1.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    cloak.position.y = 0.65;

    const sword = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.12, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xf5cd70, metalness: 0.85, roughness: 0.2, emissive: new THREE.Color(0xd97706), emissiveIntensity: 0.4 })
    );
    sword.position.set(0.45, 0.95, 0.4);
    sword.name = 'hero_sword';

    const heroLight = new THREE.PointLight(0xffb257, 3.2, 14);
    heroLight.position.set(0, 2.2, 0);

    heroGroup.add(cloak, body, sword, heroLight);
    heroGroup.position.copy(this.heroPos);
    if (this.editor.scene) {
      this.editor.scene.add(heroGroup);
    }
    this.heroMesh = heroGroup;

    // Spawn live enemies from placed spawners
    for (const [key, cell] of Object.entries(floor.cells || {})) {
      const obj = cell.object;
      if (obj?.category === 'spawners') {
        const [gx, gz] = key.split(',').map(Number);
        const wx = offsetX + gx * cellSize + cellSize / 2;
        const wz = offsetZ + gz * cellSize + cellSize / 2;
        const cfg = obj.spawnerConfig || {};
        const role = obj.type === 'spawner_boss' ? 'boss' : obj.type === 'spawner_miniboss' ? 'miniboss' : 'monster';
        const maxHp = Math.round((role === 'boss' ? 450 : role === 'miniboss' ? 220 : 80) * (cfg.hpMultiplier || 1));

        this.spawnedEnemies.push({
          cellKey: key,
          role,
          creatureId: cfg.creatureId || 'ghoulDrowned',
          count: cfg.count || 1,
          hp: maxHp,
          maxHp,
          dropsKeyId: cfg.dropsKeyId || '',
          lootConfig: obj.lootConfig,
          x: wx,
          z: wz,
          alive: true,
        });
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener?.('keydown', this._boundKeyDown);
      window.addEventListener?.('keyup', this._boundKeyUp);
    }

    this.statusMessage = '🎮 LIVE-TEST AKTIV! Steuere mit WASD, schlage mit LEERTASTE, interagiere mit [E].';
    G.ui?.toast?.('▶️ Live-Dungeon-Test gestartet! Nutze WASD, Leertaste (Angriff) & E (Interaktion).', 3.5);
  }

  stop() {
    this.active = false;
    this.keysDown.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener?.('keydown', this._boundKeyDown);
      window.removeEventListener?.('keyup', this._boundKeyUp);
    }
    if (this.heroMesh && this.editor.scene) {
      this.editor.scene.remove(this.heroMesh);
      this.heroMesh = null;
    }
    this.editor._rebuild3DMeshes?.();
  }

  triggerHeroAttack() {
    return this.performAttack();
  }

  triggerHeroInteract() {
    return this.performInteract();
  }

  _onKeyDown(e) {
    if (!this.active) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.keysDown.add(k);
    } else if (k === ' ') {
      e.preventDefault();
      this.performAttack();
    } else if (k === 'e') {
      e.preventDefault();
      this.performInteract();
    } else if (e.key === 'Escape') {
      this.editor.togglePlaytest(false);
    }
  }

  _onKeyUp(e) {
    this.keysDown.delete(e.key.toLowerCase());
  }

  update(dt = 0.016) {
    if (!this.active || !this.heroMesh) return;
    const floor = this.editor.getActiveFloor();
    if (!floor) return;

    let moveX = 0;
    let moveZ = 0;
    if (this.keysDown.has('w') || this.keysDown.has('arrowup')) moveZ -= 1;
    if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) moveZ += 1;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) moveX -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;
      const speed = 7.0;
      const nextX = this.heroPos.x + moveX * speed * dt;
      const nextZ = this.heroPos.z + moveZ * speed * dt;

      if (this._canWalkAt(floor, nextX, nextZ)) {
        this.heroPos.x = nextX;
        this.heroPos.z = nextZ;
      }
      this.heroRot = Math.atan2(moveX, moveZ);
      this.heroMesh.position.copy(this.heroPos);
      this.heroMesh.rotation.y = this.heroRot;

      // Check step-on triggers & traps
      this._checkStepTriggers(floor);
    }

    // Smoothly follow hero with 3D camera
    this.editor.orbitTarget.lerp(this.heroPos, 0.15);
    this.editor._updateCameraOrbit();
  }

  _worldToCellKey(floor, wx, wz) {
    const cellSize = 2.0;
    const offsetX = -(floor.gridW * cellSize) / 2;
    const offsetZ = -(floor.gridH * cellSize) / 2;
    const gx = Math.floor((wx - offsetX) / cellSize);
    const gz = Math.floor((wz - offsetZ) / cellSize);
    return `${gx},${gz}`;
  }

  _canWalkAt(floor, wx, wz) {
    const key = this._worldToCellKey(floor, wx, wz);
    const cell = floor.cells[key];
    if (!cell || !cell.floor) return false;
    const obj = cell.object;
    if (!obj) return true;
    if (obj.category === 'walls') return false;
    if (obj.category === 'breakables' && !this.brokenWalls.has(key)) return false;
    if (obj.category === 'doors' && obj.type !== 'door_standard' && !this.openedDoors.has(key)) return false;
    return true;
  }

  _checkStepTriggers(floor) {
    const key = this._worldToCellKey(floor, this.heroPos.x, this.heroPos.z);
    const cell = floor.cells[key];
    const obj = cell?.object;
    if (!obj || obj.category !== 'triggers') return;

    if (obj.type === 'spike_trap') {
      this.heroHp = Math.max(10, this.heroHp - 25);
      this.statusMessage = '🩸 Stachelfalle ausgelöst! (-25 HP)';
      this.editor.refreshPlaytestHUD();
      return;
    }

    if (obj.type === 'trigger_plate' && !this.activatedTriggers.has(key)) {
      this.activatedTriggers.add(key);
      const targetId = obj.triggerConfig?.targetId;
      // Open any locked door or secret wall linked to this trigger
      for (const [k, c] of Object.entries(floor.cells || {})) {
        if (c.object?.category === 'doors' || c.object?.category === 'breakables') {
          if (!targetId || c.object?.lockedConfig?.requiredKeyId === targetId || k === targetId) {
            this.openedDoors.add(k);
            this.brokenWalls.add(k);
          }
        }
      }
      this.statusMessage = `⚙️ Runen-Druckplatte [${key}] aktiviert! Verbundene Riegel entriegelt.`;
      G.ui?.toast?.('⚙️ Runen-Auslöser aktiviert! Ein Mechanismus in der Nähe öffnet sich.', 3.0);
      this.editor._rebuild3DMeshes();
      this.editor.refreshPlaytestHUD();
    }
  }

  performAttack() {
    const floor = this.editor.getActiveFloor();
    if (!floor) return;

    // Swing animation
    const sword = this.heroMesh?.getObjectByName('hero_sword');
    if (sword) {
      sword.position.z = 0.85;
      setTimeout(() => { if (sword) sword.position.z = 0.4; }, 140);
    }

    const cellSize = 2.0;
    const offsetX = -(floor.gridW * cellSize) / 2;
    const offsetZ = -(floor.gridH * cellSize) / 2;

    // 1. Check nearby Breakable Walls
    for (const [key, cell] of Object.entries(floor.cells || {})) {
      const obj = cell.object;
      if (obj?.category === 'breakables' && !this.brokenWalls.has(key)) {
        const [gx, gz] = key.split(',').map(Number);
        const wx = offsetX + gx * cellSize + cellSize / 2;
        const wz = offsetZ + gz * cellSize + cellSize / 2;
        if (Math.hypot(wx - this.heroPos.x, wz - this.heroPos.z) <= 2.9) {
          obj._runtimeHits = (obj._runtimeHits || 0) + 1;
          const needed = obj.breakableConfig?.hitsRequired || 2;
          if (obj._runtimeHits >= needed) {
            this.brokenWalls.add(key);
            obj._runtimeHits = 0;
            this.statusMessage = `💥 Brüchige Mauer [${key}] durchbrochen! Der geheime Durchgang ist frei!`;
            G.ui?.toast?.('💥 Die brüchige Mauer stürzt ein!', 2.8);
            this.editor._rebuild3DMeshes();
          } else {
            this.statusMessage = `🔨 Treffer auf brüchige Mauer (${obj._runtimeHits}/${needed})...`;
          }
          this.editor.refreshPlaytestHUD();
          return;
        }
      }
    }

    // 2. Check nearby Enemies / Spawners
    for (const en of this.spawnedEnemies) {
      if (!en.alive) continue;
      if (Math.hypot(en.x - this.heroPos.x, en.z - this.heroPos.z) <= 3.2) {
        en.hp = Math.max(0, en.hp - 120);
        if (en.hp <= 0) {
          en.alive = false;
          if (en.role === 'boss') this.bossDefeated = true;
          if (en.role === 'miniboss') this.minibossDefeated = true;

          let dropMsg = `⚔️ ${en.creatureId} besiegt!`;
          if (en.dropsKeyId) {
            this.keysCollected.add(en.dropsKeyId);
            dropMsg += ` 🗝️ Schlüssel [${en.dropsKeyId}] erhalten!`;
          }
          const lootStr = this._rollLoot(en.lootConfig);
          if (lootStr) dropMsg += ` 🎁 Beute: ${lootStr}`;

          this.statusMessage = dropMsg;
          G.ui?.toast?.(dropMsg, 3.5);
          this.editor._rebuild3DMeshes();
        } else {
          this.statusMessage = `⚔️ Treffer auf ${en.creatureId} (${en.hp}/${en.maxHp} HP)`;
        }
        this.editor.refreshPlaytestHUD();
        return;
      }
    }
  }

  performInteract() {
    const floor = this.editor.getActiveFloor();
    if (!floor) return;

    const cellSize = 2.0;
    const offsetX = -(floor.gridW * cellSize) / 2;
    const offsetZ = -(floor.gridH * cellSize) / 2;

    for (const [key, cell] of Object.entries(floor.cells || {})) {
      const obj = cell.object;
      if (!obj) continue;
      const [gx, gz] = key.split(',').map(Number);
      const wx = offsetX + gx * cellSize + cellSize / 2;
      const wz = offsetZ + gz * cellSize + cellSize / 2;
      if (Math.hypot(wx - this.heroPos.x, wz - this.heroPos.z) > 3.1) continue;

      // Locked Door / Boss Door
      if (obj.category === 'doors' && !this.openedDoors.has(key)) {
        if (obj.type === 'door_locked') {
          const reqKey = obj.lockedConfig?.requiredKeyId;
          if (!reqKey || this.keysCollected.has(reqKey)) {
            this.openedDoors.add(key);
            if (obj.lockedConfig?.consumeKey && reqKey) this.keysCollected.delete(reqKey);
            this.statusMessage = `🔓 Verschlossene Tür mit Schlüssel [${reqKey}] aufgeschlossen!`;
            G.ui?.toast?.(this.statusMessage, 3.0);
            this.editor._rebuild3DMeshes();
          } else {
            this.statusMessage = `🔐 Verschlossen! Benötigt Schlüssel: ${obj.lockedConfig?.requiredKeyName || reqKey}`;
            G.ui?.toast?.(this.statusMessage, 3.0);
          }
        } else if (obj.type === 'door_boss_seal') {
          if (this.minibossDefeated || this.bossDefeated) {
            this.openedDoors.add(key);
            this.statusMessage = '🛡️ Das Runen-Wächtersiegel erlischt und gibt das Tor frei!';
            this.editor._rebuild3DMeshes();
          } else {
            this.statusMessage = '🛡️ Durch ein Halbboss-Siegel blockiert! Besiege zuerst den Wächter.';
          }
        } else {
          this.openedDoors.add(key);
          this.editor._rebuild3DMeshes();
        }
        this.editor.refreshPlaytestHUD();
        return;
      }

      // Lever Switch
      if (obj.type === 'lever_switch') {
        this.activatedTriggers.add(key);
        for (const [dk, dc] of Object.entries(floor.cells || {})) {
          if (dc.object?.category === 'doors') this.openedDoors.add(dk);
        }
        this.statusMessage = `⚙️ Wandschalter [${key}] umgelegt! Verknüpfte Tore wurden entriegelt.`;
        G.ui?.toast?.(this.statusMessage, 3.0);
        this.editor._rebuild3DMeshes();
        this.editor.refreshPlaytestHUD();
        return;
      }

      // Secret Stash / Chest
      if ((obj.category === 'secrets' || obj.type === 'decor_chest') && !this.openedChests.has(key)) {
        this.openedChests.add(key);
        const lootStr = this._rollLoot(obj.lootConfig);
        this.statusMessage = `💎 Schatz geöffnet! Erhalten: ${lootStr}`;
        G.ui?.toast?.(this.statusMessage, 3.5);
        this.editor.refreshPlaytestHUD();
        return;
      }

      // Teleporters / Portals
      if (obj.category === 'portals') {
        const cond = obj.portalConfig?.spawnCondition || 'immediate';
        const allCleared = this.spawnedEnemies.every((e) => !e.alive);
        const unlocked =
          cond === 'immediate' ||
          (cond === 'boss_defeated' && this.bossDefeated) ||
          (cond === 'miniboss_defeated' && this.minibossDefeated) ||
          (cond === 'all_monsters_cleared' && allCleared) ||
          (cond === 'secret_switch' && this.activatedTriggers.size > 0);

        if (!unlocked) {
          this.statusMessage = `🌀 Portal noch versiegelt! Bedingung: ${cond}`;
          G.ui?.toast?.(this.statusMessage, 3.0);
        } else {
          if (obj.type === 'portal_next' && this.editor.activeFloorIndex + 1 < this.editor.currentDungeon.floors.length) {
            this.editor.activeFloorIndex++;
            this.stop();
            this.editor.render();
            this.editor.togglePlaytest(true);
            G.ui?.toast?.(`⏬ Teleportiert in Ebene ${this.editor.activeFloorIndex + 1}!`, 3.0);
          } else {
            this.statusMessage = `🌀 Teleport-Ziel erreicht (${obj.portalConfig?.targetDestination || 'Oberfläche'})! Dungeon-Durchlauf erfolgreich!`;
            G.ui?.toast?.(this.statusMessage, 4.0);
          }
        }
        this.editor.refreshPlaytestHUD();
        return;
      }
    }
  }

  _rollLoot(lc) {
    if (!lc) return '50 Gold';
    if (lc.mode === 'manual' && Array.isArray(lc.manualItems) && lc.manualItems.length > 0) {
      const names = lc.manualItems.map((m) => {
        if (m.itemId?.startsWith('key_')) this.keysCollected.add(m.itemId);
        return m.name || m.itemId;
      });
      this.lootCollected.push(...names);
      return names.join(', ');
    }
    const gold = Math.floor((lc.goldMin || 25) + Math.random() * ((lc.goldMax || 150) - (lc.goldMin || 25)));
    this.goldCollected += gold;
    const pool = itemCatalogue.getAll((it) => it.rarity === lc.minRarity || lc.minRarity === 'common');
    const pick = pool[Math.floor(Math.random() * pool.length)] || itemCatalogue.getAll()[0];
    if (pick) this.lootCollected.push(pick.name);
    return `${gold} Gold + ${pick ? pick.name : 'Runenrelikt'}`;
  }
}

