// Animal Manager & Ecosystem Controller for Emberwild.
// Manages animal populations, herds, mounts, combat pets, saddlebags, equipment, and wild taming.
import { G } from '../../core/G.js';
import { Animal } from './animal.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS, rollCreatureTierAndRarity } from './defs.js';
import { CreatureGenetics, breedCreatures, MUTATION_DEFS } from './genetics.js';
import { getMountEquipmentStats, getMountEquipmentItem, MOUNT_EQUIPMENT_CATALOG } from './mountEquipment.js';
import { getBlueprintById } from '../../worldsys/buildingBlueprints.js';

const DUNGEON_AREAS = new Set(['catacombs', 'ashthrone', 'belltower', 'rift', 'hollow']);

export class AnimalManager {
  constructor() {
    this.animals = [];
    this.activeMount = null;
    this.activePet = null;
    this.pastures = new Map(); // uid -> { def, cx, cz, animals: [] }
    this.origPlayerSpeed = null;

    // Ecological & Overhunting Simulation
    this.ecology = {
      recentKills: [],
      overhuntingIndex: 0,
      predatorHungerIndex: 35,
      herbivoreDensity: 65,
      predatorActivity: 25,
      lastWarningTime: 0,
    };
    this._decayTimer = 0;
  }

  init() {
    G.animals = this;

    // Listen for area transitions to spawn local ecology or clear dungeons
    G.events?.on('area:exit', () => this.clearAll());
    // Tiere eines Gebiets: world.load ruft onAreaLoaded selbst auf (ein zweiter Aufruf hier baute alle doppelt)
    G.events?.on('state:changed', ({ to }) => {
      if (to === 'menu') this.clearAll();
    });

    // Listen for targeted hunting & predation events
    G.events?.on('animal:hunted', (data) => this.onAnimalHunted(data));
    G.events?.on('ecology:predation', (data) => this.onPredation(data));

    // Listen for key 'X' for mounting/dismounting and 'H' for mount panel
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (G.state !== 'playing') return;

        if (e.key === 'x' || e.key === 'X') {
          if (!G.ui?.anyModalOpen?.()) {
            this.toggleMount();
          }
        } else if (e.key === 'h' || e.key === 'H') {
          if (!G.ui?.anyModalOpen?.() || G.ui?.mountPanel?.isOpen?.()) {
            G.ui?.mountPanel?.toggle?.(this.activeMount);
          }
        }
      });
    }
  }

  // ------------------------------------------------------------------ SPAWNING
  async spawn(speciesId, x, z, opts = {}) {
    const areaWhenStarted = G.world?.id;
    // Wildtiere nie in Dungeons und Gebäuden – das eigene Begleittier folgt dem Helden aber überallhin
    const indoorOk = !!opts.isPet;
    if (!areaWhenStarted || (!indoorOk && (DUNGEON_AREAS.has(areaWhenStarted) || G.isProvinceDungeon))) return null;

    const animal = new Animal(speciesId, { x, z, ...opts });
    await animal.load();

    const currentArea = G.world?.id;
    if (!currentArea || (!indoorOk && (DUNGEON_AREAS.has(currentArea) || G.isProvinceDungeon)) || currentArea !== areaWhenStarted) {
      animal.destroy();
      return null;
    }

    if (animal.ready) {
      this.animals.push(animal);
      return animal;
    }
    return null;
  }

  async spawnHerd(speciesId, count = 4, cx = 0, cz = 0, radius = 6, opts = {}) {
    const spawned = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() * 0.4 - 0.2);
      const r = 1.5 + Math.random() * (radius - 1.5);
      const x = cx + Math.sin(a) * r;
      const z = cz + Math.cos(a) * r;
      const animal = await this.spawn(speciesId, x, z, opts);
      if (animal) spawned.push(animal);
    }
    return spawned;
  }

  // ------------------------------------------------------------------ MOUNTING & STATS
  _applyMountStats(animal) {
    if (!G.player || !animal) return 1.0;
    if (this.origPlayerSpeed === null) {
      this.origPlayerSpeed = G.player.stats.moveSpeed || 6.2;
    }

    const speciesMul = animal.species.mountSpeedMul || 1.7;
    const tierBonus = ANIMAL_TIERS[animal.tier]?.speedBonus || 0;
    const rarityMul = ANIMAL_RARITIES[animal.rarity]?.speedMul || 1.0;
    const geneSpeed = animal.genetics?.speed || 1.0;
    const gearStats = getMountEquipmentStats(this.getMountEquipment());
    const gearSpeedMul = 1 + (gearStats.speedBonusPct || 0) / 100;

    const totalSpeedMul = speciesMul * (1 + tierBonus) * rarityMul * geneSpeed * gearSpeedMul;
    G.player.stats.moveSpeed = this.origPlayerSpeed * totalSpeedMul;
    return totalSpeedMul;
  }

  async mount(animal) {
    if (!G.player || !animal || !animal.species.rideable) return false;

    if (this.activeMount) {
      this.dismount();
    }

    const ok = animal.mount(G.player);
    if (!ok) return false;

    this.activeMount = animal;

    // Apply speed boost to hero combining species, tier, rarity, genetics & gear
    const speedMul = this._applyMountStats(animal);

    // Lift hero into seated horseback posture on the animal's back
    if (G.player.model?.applyMountPose) {
      G.player.model.applyMountPose(animal);
    } else if (G.player.model?.root) {
      const off = animal.getRiderRootOffset?.() || animal.species.mountOffset || { y: 0.85, z: -0.06 };
      G.player.model.root.position.set(0, off.y, off.z || 0);
    }

    G.audio?.play?.('ui_confirm');
    const speedPct = Math.round((speedMul - 1) * 100);
    const rName = ANIMAL_RARITIES[animal.rarity]?.name || 'Gewöhnlich';
    G.ui?.toast?.(`🐎 Aufgesessen: ${animal.name} (Tier ${animal.tier} · ${rName}) [+${speedPct}% Tempo] [Taste M: Absteigen | H: Satteltaschen]`, 3.5);
    return true;
  }

  dismount() {
    if (!this.activeMount) return;
    const mount = this.activeMount;
    this.activeMount = null;
    mount.dismount();

    // Restore hero position, leg pose and speed
    if (this.origPlayerSpeed !== null && G.player) {
      G.player.stats.moveSpeed = this.origPlayerSpeed;
      this.origPlayerSpeed = null;
    }
    if (G.player?.model?.applyMountPose) {
      G.player.model.applyMountPose(null);
    } else if (G.player?.model?.root) {
      G.player.model.root.position.set(0, 0, 0);
    }

    G.ui?.toast?.('Zu Fuß weiter (Abgestiegen).', 2.0);
  }

  async toggleMount(preferredSpecies = 'horse_white') {
    if (this.activeMount) {
      this.dismount();
      return;
    }

    // First try the designated stabled mount if available
    const desMountId = this.getDesignatedMountId();
    if (desMountId) {
      const ok = await this.selectStabledMount(desMountId);
      if (ok) return;
    }

    // Ein eigenes, gezähmtes Reittier in der Nähe (z. B. gerade abgestiegen); wilde Tiere muss man erst fangen
    const p = G.player;
    if (!p) return;

    let nearest = null;
    let minDist = 4.5;
    for (const a of this.animals) {
      if (!a.alive || !a.species.rideable || !(a.isMount || a.isTamed)) continue;
      const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z);
      if (d < minDist) {
        minDist = d;
        nearest = a;
      }
    }

    if (nearest) {
      await this.mount(nearest);
    } else {
      // Kein Reittier zur Hand: erst eines fangen oder züchten und im Stall als Reittier wählen (H)
      G.ui?.toast?.(G.t?.('mount.none') && G.t('mount.none') !== 'mount.none' ? G.t('mount.none')
        : 'Du hast noch kein Reittier. Fange oder züchte eines und wähle es im Stall als Reittier.', 3.5);
    }
  }

  /** Sandbox/Entwickler: ein Leihtier rufen, ohne Stall (devPanel). */
  async spawnDevMount(preferredSpecies = 'horse_white') {
    const p = G.player;
    if (!p) return false;
    if (this.activeMount) this.dismount();
    this._dropSummonedMount();
    const mount = await this.spawn(preferredSpecies, p.pos.x - 1, p.pos.z - 1, { tameness: 100, isMount: true, tier: 2, rarity: 'rare' });
    if (!mount) return false;
    this.summonedMount = { animal: mount, creatureId: null };
    return this.mount(mount);
  }

  /** Das zuletzt gerufene Reittier verschwinden lassen (es soll nie zwei davon geben). */
  _dropSummonedMount() {
    const s = this.summonedMount;
    this.summonedMount = null;
    if (!s?.animal) return;
    if (this.activeMount === s.animal) return;
    const i = this.animals.indexOf(s.animal);
    if (i < 0) return;                      // Gebiet gewechselt: das Tier ist schon fort
    try { s.animal.destroy?.(); } catch (e) { /* schon fort */ }
    this.animals.splice(i, 1);
  }

  // ------------------------------------------------------------------ SHARED SADDLEBAGS STORAGE
  getMountStorage() {
    const c = G.character || (G.character = {});
    if (!c.mountStorage) {
      c.mountStorage = [];
    }
    return c.mountStorage;
  }

  addToMountStorage(item) {
    if (!item) return false;
    const storage = this.getMountStorage();
    const maxSlots = 24;
    if (storage.length >= maxSlots) return false;

    // Find first free cell (0 to 23) in a 6x4 grid
    const occupied = new Set(storage.map((e) => (e.y || 0) * 6 + (e.x || 0)));
    let freeIdx = 0;
    while (freeIdx < maxSlots && occupied.has(freeIdx)) freeIdx++;
    if (freeIdx >= maxSlots) return false;

    const x = freeIdx % 6;
    const y = Math.floor(freeIdx / 6);
    storage.push({ item, x, y });
    G.events?.emit('mount:storageChanged', { item, storage });
    G.save?.write?.('mount_storage');
    return true;
  }

  removeFromMountStorage(uid) {
    const storage = this.getMountStorage();
    const idx = storage.findIndex((e) => e.item && e.item.uid === uid);
    if (idx === -1) return null;
    const [removed] = storage.splice(idx, 1);
    G.events?.emit('mount:storageChanged', { item: removed.item, storage });
    G.save?.write?.('mount_storage');
    return removed.item;
  }

  hasMountRoomFor(item) {
    const storage = this.getMountStorage();
    return storage.length < 24;
  }

  sortMountStorage() {
    const storage = this.getMountStorage();
    if (!storage || storage.length <= 1) return;
    const rarityWeights = { unique: 0, legendary: 1, rare: 2, magic: 3, common: 4 };
    storage.sort((a, b) => {
      const rA = rarityWeights[a.item?.rarity] ?? 5;
      const rB = rarityWeights[b.item?.rarity] ?? 5;
      if (rA !== rB) return rA - rB;
      return (a.item?.name || '').localeCompare(b.item?.name || '');
    });
    for (let i = 0; i < storage.length; i++) {
      storage[i].x = i % 6;
      storage[i].y = Math.floor(i / 6);
    }
    G.events?.emit('mount:storageChanged', { storage });
    G.save?.write?.('mount_storage');
  }

  // ------------------------------------------------------------------ MOUNT EQUIPMENT
  getMountEquipment() {
    const c = G.character || (G.character = {});
    if (!c.mountEquipment) {
      c.mountEquipment = {
        saddle: 'saddle_crude', // Starter saddle
        barding: null,
        shoes: null,
        reins: null,
      };
    }
    return c.mountEquipment;
  }

  equipMountItem(slot, itemId) {
    const eq = this.getMountEquipment();
    eq[slot] = itemId;
    G.events?.emit('mount:equipmentChanged', { slot, itemId, equipment: eq });
    G.save?.write?.('mount_equipment');
    if (this.activeMount && G.player) {
      this._applyMountStats(this.activeMount);
    }
    return true;
  }

  unequipMountItem(slot) {
    const eq = this.getMountEquipment();
    const old = eq[slot];
    eq[slot] = null;
    G.events?.emit('mount:equipmentChanged', { slot, itemId: null, equipment: eq });
    G.save?.write?.('mount_equipment');
    if (this.activeMount && G.player) {
      this._applyMountStats(this.activeMount);
    }
    return old;
  }

  // ------------------------------------------------------------------ WILD ANIMAL TAMING & TRANSFER
  async tameAnimal(animal) {
    if (!animal || animal.isTamed) return;

    // Visual effect: burst of calming particles
    G.fx?.burst?.('heal', animal.pos.x, 0.8, animal.pos.z, { count: 12, scale: 0.8 });
    G.audio?.play?.('ui_confirm');

    // Pacify animal
    animal.isTamed = true;
    animal.tameness = 100;
    animal.state = 'idle';

    if (animal._registerInteract) {
      animal._registerInteract();
    }

    // Open atmospheric Taming & Transfer Modal
    if (G.ui?.tamingModal) {
      G.ui.tamingModal.open(animal);
    } else {
      // Default: register as stabled mount
      this.transferTamedAnimal(animal, 'stables');
    }
  }

  villageYield(animal) {
    const tier = Math.max(1, Math.min(4, animal.tier || 1));
    const rarity = Math.max(0, ['common', 'magic', 'rare', 'legendary', 'unique'].indexOf(animal.rarity));
    return { gold: 12 + tier * 8 + rarity * 5, essence: tier + rarity, food: 4 + tier * 2 };
  }

  transferTamedAnimal(animal, destination, opts = {}) {
    if (!animal || animal.transferred || !['stables', 'breeding', 'slaughterhouse'].includes(destination)) return;
    animal.transferred = true;
    const stabled = this.getStabledAnimals();
    const rName = ANIMAL_RARITIES[animal.rarity]?.name || 'Gewöhnlich';

    if (destination === 'stables') {
      const entry = {
        id: `creature_${Math.random().toString(36).slice(2, 9)}`,
        speciesId: animal.species.id,
        name: animal.name,
        tier: animal.tier,
        rarity: animal.rarity,
        tameness: 100,
        genetics: animal.genetics?.toJSON ? animal.genetics.toJSON() : animal.genetics,
      };
      stabled.push(entry);
      G.events?.emit?.('stables:updated', { creature: entry, list: stabled });
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`🐎 ${animal.name} (Tier ${animal.tier} · ${rName}) in die Ställe von Hallstein überstellt!`, 4.0);

      if (opts.mountNow && animal.species.rideable) {
        this.mount(animal);
        return;
      }
    } else if (destination === 'breeding') {
      const entry = {
        id: `creature_${Math.random().toString(36).slice(2, 9)}`,
        speciesId: animal.species.id,
        name: `Zucht: ${animal.name}`,
        tier: animal.tier,
        rarity: animal.rarity,
        tameness: 100,
        genetics: animal.genetics?.toJSON ? animal.genetics.toJSON() : animal.genetics,
      };
      stabled.push(entry);
      G.events?.emit?.('stables:updated', { creature: entry, list: stabled });
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`🧬 ${animal.name} steht ab sofort im Bestiarium für Zucht & Kreuzung bereit!`, 4.0);
    } else if (destination === 'slaughterhouse') {
      const yieldData = this.villageYield(animal);
      G.settlement.addResources(yieldData);
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`${animal.name} · +${yieldData.gold} Gold · +${yieldData.essence} Essenz · +${yieldData.food} Nahrung`, 4.5);
    }

    // Effect on removal
    if (animal.pos) {
      G.fx?.burst?.('dust', animal.pos.x, 0.5, animal.pos.z, { count: 10, scale: 0.7 });
    }

    if (animal.questLivestockIndex !== undefined || animal.isQuestTarget) {
      if (animal.questLivestockIndex !== undefined) {
        G.quests?.setFlag?.(`lostCattleRescued_${animal.questLivestockIndex}`, true);
      }
      G.quests?.notify?.({ type: 'interact', target: 'lostCow', area: 'greyfields' });
      G.ui?.toast?.(`🐾 ${animal.name} für Marthas Quest "Das verlorene Vieh" gesichert!`, 4.0);
    }

    animal.destroy?.();
  }

  // ------------------------------------------------------------------ COMBAT PET
  async setCombatPet(speciesId = 'wolf') {
    if (this.activePet) {
      this.activePet.destroy();
      this.activePet = null;
    }

    const p = G.player;
    if (!p) return null;

    const pet = await this.spawn(speciesId, p.pos.x + 2, p.pos.z + 1, {
      tameness: 100,
      isPet: true,
      tier: 2,
      rarity: 'rare',
      name: `Gezähmter ${ANIMAL_SPECIES[speciesId]?.name || 'Begleiter'}`,
    });

    if (pet) {
      this.activePet = pet;
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`🐺 ${pet.name} kämpft nun an deiner Seite!`, 3.0);
    }
    return pet;
  }

  // ------------------------------------------------------------------ AREA ECOSYSTEM SPAWNS
  async onAreaLoaded(areaId) {
    this._areaLoaded = areaId;
    this.clearAll();

    // Dungeons and indoor environments never spawn wildlife
    if (DUNGEON_AREAS.has(areaId) || G.isProvinceDungeon) {
      this._summonPetSoon();
      return;
    }

    const p = G.player;
    const px = p ? p.pos.x : 0;
    const pz = p ? p.pos.z : 0;

    const spawns = [];
    if (areaId === 'town') {
      // Hallstein: Nutztiere im Hofviertel (SO), Hunde am Wohnviertel und am Tor, der Schimmel am Gestüt
      spawns.push(this.spawn('horse_white', 20, 18, { tameness: 100, isMount: true, tier: 2, rarity: 'rare', name: 'Königs-Schimmel' }));
      spawns.push(this.spawn('shiba', -13, 21.5, { tameness: 100, isTamed: true, tier: 1, rarity: 'common' }));
      spawns.push(this.spawn('husky', 6, -36, { tameness: 100, isTamed: true, tier: 2, rarity: 'magic' }));
      spawns.push(this.spawnHerd('cow', 3, 33, 24, 3, { tameness: 100, isTamed: true, tier: 1, rarity: 'common' }));
      spawns.push(this.spawn('donkey', 21.5, 8.5, { tameness: 100, isTamed: true, tier: 1, rarity: 'common' }));
      spawns.push(this.spawn('sheep', 38, 26, { tameness: 100, isTamed: true, tier: 1, rarity: 'common' }));
      spawns.push(this.spawn('pig', 6, 38.5, { tameness: 100, isTamed: true, tier: 1, rarity: 'common' }));
    } else if (areaId === 'greyfields') {
      // Extensive, landmark-distributed ecosystem across all of The Grey Fields

      // 1. South Grove & Outskirts (safely north of gate at z: 80..95)
      spawns.push(this.spawnHerd('deer', 3, -22, 88, 5, { tameness: 35, tier: 1 }));
      spawns.push(this.spawn('stag', -26, 84, { tameness: 35, tier: 2, rarity: 'rare', name: 'Hüter-Hirsch' }));
      spawns.push(this.spawn('fox', -10, 80, { tameness: 30, tier: 1 }));

      // 2. East Farms & Meadows (x: 55..85, z: 25..65)
      spawns.push(this.spawn('horse', 68, 54, { tameness: 35, tier: 2, rarity: 'magic', name: 'Wilder Steppen-Rappe' }));
      spawns.push(this.spawn('bull', 74, 62, { tameness: 45, tier: 2, rarity: 'rare', name: 'Wilder Furienstier' }));
      spawns.push(this.spawnHerd('deer', 3, 80, 34, 5, { tameness: 30 }));
      spawns.push(this.spawn('fox', 60, 38, { tameness: 30 }));
      spawns.push(this.spawn('fox', 76, 48, { tameness: 30 }));
      spawns.push(this.spawn('pig', 84, 52, { tameness: 40 }));

      // 3. West Farm Ruins & Wren's Valley (x: -60..-85, z: 20..50)
      spawns.push(this.spawnHerd('deer', 4, -66, 42, 6, { tameness: 35 }));
      spawns.push(this.spawn('stag', -72, 48, { tameness: 30, tier: 3, rarity: 'legendary', name: 'Kaiserlicher Glut-Hirsch' }));
      spawns.push(this.spawn('horse', -56, 30, { tameness: 35, tier: 2, rarity: 'rare', name: 'Wildes Auen-Pferd' }));
      spawns.push(this.spawn('fox', -78, 36, { tameness: 30 }));

      // 4. Central Groves & Woods (x: -35..35, z: -15..20)
      spawns.push(this.spawnHerd('wolf', 3, -32, -4, 5, { tameness: 20, tier: 2, rarity: 'rare' }));
      spawns.push(this.spawnHerd('deer', 3, 24, 12, 5, { tameness: 35 }));
      spawns.push(this.spawn('fox', 2, -10, { tameness: 30 }));

      // 5. Graveyard Outskirts & Crypt Woods (x: -45..-75, z: -40..-70)
      spawns.push(this.spawnHerd('wolf', 3, -54, -48, 5, { tameness: 20, tier: 2, rarity: 'magic', name: 'Schattenwolf' }));
      spawns.push(this.spawn('stag', -68, -60, { tameness: 35, tier: 2, rarity: 'rare' }));

      // 6. North Forest, Cliffs & Chapel Groves (x: 40..80, z: -80..-105 & x: -80..-110, z: -85..-110)
      spawns.push(this.spawnHerd('wolf', 3, 64, -92, 6, { tameness: 20, tier: 2, rarity: 'rare' }));
      spawns.push(this.spawn('wolf', 68, -88, { tameness: 15, tier: 3, rarity: 'legendary', name: 'Glut-Alphawolf' }));
      spawns.push(this.spawnHerd('wolf', 2, -94, -88, 5, { tameness: 20, tier: 2 }));
      spawns.push(this.spawnHerd('deer', 3, -48, -86, 6, { tameness: 35 }));
    } else if (areaId === 'province') {
      // Provincial wild ecosystem: deer herds, wild horses, crown stags, mountain wolves
      spawns.push(this.spawnHerd('deer', 4, px - 25, pz - 15, 6, { tameness: 35, tier: 1 }));
      spawns.push(this.spawn('horse', px - 35, pz + 20, { tameness: 40, tier: 2, rarity: 'rare', name: 'Wildes Provinzen-Ross' }));
      spawns.push(this.spawn('stag', px + 28, pz + 12, { tameness: 35, tier: 2, rarity: 'magic', name: 'Kronenhirsch' }));
      spawns.push(this.spawnHerd('wolf', 4, px + 40, pz - 28, 6, { tameness: 25, tier: 2, rarity: 'rare' }));
      spawns.push(this.spawnHerd('wolf', 3, px - 45, pz + 35, 5, { tameness: 25, tier: 2, rarity: 'magic' }));
      spawns.push(this.spawn('fox', px - 15, pz + 22, { tameness: 30 }));
      spawns.push(this.spawn('fox', px + 35, pz + 15, { tameness: 30 }));
    }
    await Promise.all(spawns);

    // Spawn animals for any custom player-built pastures in this area
    await this.syncPasturesForArea(areaId);

    // Always ensure the active companion pet is present beside the player in all areas
    this._summonPetSoon();
  }

  clearAll() {
    this._areaLoaded = null;
    if (this.activeMount) {
      this.dismount();
    }
    for (const a of this.animals) {
      try { a.destroy(); } catch (e) { /* ignore */ }
    }
    this.animals = [];
    this.activePet = null;
    this.pastures.clear();

    // Clean up any detached or orphaned animal meshes in G.scene
    if (G.scene) {
      const orphaned = [];
      G.scene.traverse((obj) => {
        if (obj.userData?.isAnimal || (obj.name && String(obj.name).startsWith('animal_'))) {
          orphaned.push(obj);
        }
      });
      for (const obj of orphaned) {
        obj.parent?.remove(obj);
      }
    }

    // Re-summon designated active pet
    this._summonPetSoon();
  }

  // ------------------------------------------------------------------ PASTURE MANAGEMENT (Tierzucht & Weiden)
  async registerPasture(uid, pastureDef, cx, cz) {
    if (!pastureDef || !pastureDef.species) return;
    if (this.pastures.has(uid)) {
      this.unregisterPasture(uid);
    }
    const count = pastureDef.count || 2;
    const radius = pastureDef.radius || 6.0;
    const pasture = { uid, def: pastureDef, cx, cz, animals: [] };
    this.pastures.set(uid, pasture);

    // Spawn herd assigned to this pasture zone
    const spawned = await this.spawnHerd(pastureDef.species, count, cx, cz, radius * 0.75, {
      tameness: 100,
      isTamed: true,
      pastureZone: { cx, cz, radius },
    });

    if (this.pastures.has(uid)) {
      pasture.animals = spawned;
    } else {
      // Pasture was unregistered while loading meshes
      for (const a of spawned) a.destroy();
    }
    return pasture;
  }

  updatePasturePosition(uid, cx, cz) {
    const p = this.pastures.get(uid);
    if (!p) return;
    p.cx = cx;
    p.cz = cz;
    const radius = p.def?.radius || 6.0;
    for (const a of p.animals) {
      if (a && a.alive) {
        a.setPastureZone(cx, cz, radius);
      }
    }
  }

  unregisterPasture(uid) {
    const p = this.pastures.get(uid);
    if (!p) return;
    for (const a of p.animals) {
      if (a) {
        try { a.destroy(); } catch (e) { /* ignore */ }
        const idx = this.animals.indexOf(a);
        if (idx !== -1) this.animals.splice(idx, 1);
      }
    }
    this.pastures.delete(uid);
  }

  async syncPasturesForArea(areaId) {
    if (!areaId || !G.buildMode) return;
    const structures = G.buildMode.getAreaStructures(areaId);
    const promises = [];
    for (const st of structures) {
      if (st.state !== 'built') continue;
      const bp = getBlueprintById(st.blueprintId);
      if (bp && bp.pastureDef && !this.pastures.has(st.uid)) {
        promises.push(this.registerPasture(st.uid, bp.pastureDef, st.x, st.z));
      }
    }
    if (promises.length > 0) {
      await Promise.all(promises);
    }
  }

  // ------------------------------------------------------------------ CREATURE STABLES REGISTRY
  getStabledAnimals() {
    const c = G.character || (G.character = {});
    // Der Stall beginnt leer: Tiere fängt oder züchtet man. Frühere Fassungen legten vier Starttiere hinein
    // (init_horse_1 …), die Spielstände einmalig wieder herausnehmen.
    if (!c.stables) c.stables = { creatures: [], noStarter: true };
    const st = c.stables;
    if (!Array.isArray(st.creatures)) st.creatures = [];
    if (!st.noStarter) {
      st.noStarter = true;
      st.creatures = st.creatures.filter((x) => !String(x.id).startsWith('init_'));
      if (String(st.selectedMountId || '').startsWith('init_')) st.selectedMountId = null;
      if (String(st.selectedPetId || '').startsWith('init_')) st.selectedPetId = null;
    }
    return st.creatures;
  }

  breedingStatus(a, b, catalyst = false) {
    const en = G.i18n?.getLocale?.() === 'en';
    const research = c => G.character?.bestiary?.species?.[c?.speciesId]?.level || 1;
    const knowledge = Math.min(research(a), research(b));
    const legacy = !G.character?.unlocks?.campaign || G.character.unlocks.all;
    const lock = id => G.unlocks?.lock?.(id);
    const tier = legacy || (knowledge >= 5 && !lock('breed4')) ? 4 : knowledge >= 2 ? 3 : 2;
    const cost = { food: knowledge >= 4 ? 6 : 8, essence: catalyst ? 5 : 0 };
    const reason = lock('breed') || (catalyst && (lock('catalyst') || (!legacy && knowledge < 3 &&
      (en ? 'Research both species to level 3' : 'Beide Arten bis Stufe 3 erforschen')))) ||
      (!G.settlement?.canAfford(cost) && (en ? 'Insufficient supplies' : 'Vorräte fehlen'));
    const info = en ? `Tier ≤ ${tier} · ${cost.food} food · ${cost.essence} essence`
      : `Rang ≤ ${tier} · ${cost.food} Nahrung · ${cost.essence} Essenz`;
    return { tier, cost, reason, info };
  }

  breedStabled(parentAId, parentBId, useEssence = false) {
    const list = this.getStabledAnimals();
    const pA = list.find((c) => c.id === parentAId);
    const pB = list.find((c) => c.id === parentBId);
    if (!pA || !pB || pA === pB || !parentAId || !parentBId) return null;
    const status = this.breedingStatus(pA, pB, useEssence);
    if (status.reason) return null;

    const speciesId = Math.random() < 0.5 ? pA.speciesId : pB.speciesId;
    const { genetics, newMutation } = breedCreatures(pA, pB, { catalystEssence: useEssence });

    const speciesDef = ANIMAL_SPECIES[speciesId] || ANIMAL_SPECIES.horse;
    let name = `Jungtier Gen ${genetics.generation} (${speciesDef.name})`;
    if (newMutation) {
      const mutName = MUTATION_DEFS[newMutation]?.name || newMutation;
      name = `${mutName} ${speciesDef.name}`;
    }

    const newbornTier = Math.min(status.tier, Math.max(pA.tier || 1, pB.tier || 1) + (Math.random() < 0.35 ? 1 : 0));
    const rarityPool = ['common', 'magic', 'rare', 'legendary', 'unique'];
    const pMaxRIdx = Math.max(rarityPool.indexOf(pA.rarity || 'common'), rarityPool.indexOf(pB.rarity || 'common'));
    const newbornRarity = rarityPool[Math.min(status.tier - 1, pMaxRIdx + (newMutation ? 1 : 0))];

    const newborn = {
      id: `creature_${Math.random().toString(36).slice(2, 9)}`,
      speciesId,
      name,
      tier: newbornTier,
      rarity: newbornRarity,
      tameness: 100,
      genetics: genetics.toJSON(),
    };

    G.settlement.spendResources(status.cost);
    list.push(newborn);
    G.save?.write?.('stables');
    G.events?.emit('stables:updated', { newborn, list });
    return { newborn, newMutation };
  }

  async selectStabledMount(creatureId) {
    const list = this.getStabledAnimals();
    const c = list.find((x) => x.id === creatureId);
    if (!c) return false;
    const p = G.player;
    if (!p) return false;
    if (this.activeMount) {
      this.dismount();
    }
    // Schon gerufen (z. B. nur abgestiegen): dasselbe Tier wieder besteigen, wenn es nah genug steht
    const prev = this.summonedMount;
    if (prev?.creatureId === creatureId && prev.animal?.alive && this.animals.includes(prev.animal)
      && Math.hypot(prev.animal.pos.x - p.pos.x, prev.animal.pos.z - p.pos.z) < 18) {
      const ok = await this.mount(prev.animal);
      if (ok) { this.setDesignatedMount(creatureId); return true; }
    }
    this._dropSummonedMount();
    const a = await this.spawn(c.speciesId, p.pos.x - 1, p.pos.z - 1, {
      name: c.name,
      tameness: 100,
      isMount: true,
      tier: c.tier || 1,
      rarity: c.rarity || 'common',
      genetics: c.genetics,
    });
    if (a) {
      this.summonedMount = { animal: a, creatureId };
      await this.mount(a);
      this.setDesignatedMount(creatureId);
      return true;
    }
    return false;
  }

  async selectStabledPet(creatureId, { quiet = false } = {}) {
    const list = this.getStabledAnimals();
    const c = list.find((x) => x.id === creatureId);
    if (!c) return false;
    const p = G.player;
    if (!p) return false;
    if (this.activePet) {
      this.activePet.destroy();
      this.activePet = null;
    }
    const a = await this.spawn(c.speciesId, p.pos.x + 2, p.pos.z + 1, {
      name: c.name,
      tameness: 100,
      isPet: true,
      tier: c.tier || 1,
      rarity: c.rarity || 'common',
      genetics: c.genetics,
    });
    if (a) {
      this.activePet = a;
      const cObj = G.character || (G.character = {});
      if (!cObj.stables) this.getStabledAnimals();
      cObj.stables.selectedPetId = creatureId;
      if (quiet) return true;
      G.save?.autosave?.('stables');
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(`🐺 ${a.name} kämpft nun treu an deiner Seite!`, 3.5);
      return true;
    }
    return false;
  }

  getDesignatedMountId() {
    const c = G.character;
    if (!c) return null;
    this.getStabledAnimals();
    return c.stables?.selectedMountId || null;
  }

  setDesignatedMount(creatureId) {
    const c = G.character || (G.character = {});
    if (!c.stables) this.getStabledAnimals();
    c.stables.selectedMountId = creatureId;
    G.save?.autosave?.('stables');
    G.events?.emit?.('stables:updated');
    if (creatureId) {
      const list = this.getStabledAnimals();
      const animal = list.find((x) => x.id === creatureId);
      if (animal) {
        G.ui?.toast?.(`🐎 ${animal.name} als aktives Reittier gewählt! [Taste X: Aufsitzen]`, 3.0);
      }
    }
  }

  getDesignatedPetId() {
    const c = G.character;
    if (!c) return null;
    this.getStabledAnimals();
    return c.stables?.selectedPetId || null;
  }

  async setDesignatedPet(creatureId) {
    const c = G.character || (G.character = {});
    if (!c.stables) this.getStabledAnimals();
    c.stables.selectedPetId = creatureId;
    G.save?.autosave?.('stables');
    G.events?.emit?.('stables:updated');
    if (creatureId) {
      await this.selectStabledPet(creatureId);
    } else {
      if (this.activePet) {
        this.activePet.destroy();
        this.activePet = null;
      }
      G.ui?.toast?.('Begleittier zurück in den Stall geschickt.', 2.5);
    }
  }

  async summonDesignatedMount() {
    const mountId = this.getDesignatedMountId();
    if (!mountId) return false;
    return this.selectStabledMount(mountId);
  }

  /** Nach einem Gebietswechsel: warten, bis das Gebiet spielbereit ist, dann das Begleittier rufen. */
  _summonPetSoon() {
    if (!this.getDesignatedPetId()) return;
    const token = (this._petToken = (this._petToken || 0) + 1);
    let tries = 0;
    const tick = () => {
      if (token !== this._petToken || !G.character) return;
      if (G.state === 'playing' && G.player && G.world?.id) { this.summonDesignatedPet(); return; }
      if (++tries < 60) setTimeout(tick, 250);
    };
    setTimeout(tick, 350);
  }

  /** Begleittier nach einem Gebietswechsel wieder neben den Helden holen (still, nur einmal gleichzeitig). */
  async summonDesignatedPet() {
    const petId = this.getDesignatedPetId();
    if (!petId) return false;
    if (this._petSummoning) return this._petSummoning;
    if (this.activePet && this.activePet.alive !== false && this.animals.includes(this.activePet)) return true;
    this._petSummoning = this.selectStabledPet(petId, { quiet: true }).finally(() => { this._petSummoning = null; });
    return this._petSummoning;
  }

  // ------------------------------------------------------------------ ECOLOGY & OVERHUNTING SIMULATION
  onAnimalHunted(data) {
    const a = data?.animal;
    if (!a) return;
    const now = Date.now();
    this.ecology.recentKills.push({
      time: now,
      speciesId: a.species?.id,
      category: a.species?.category,
      x: a.pos?.x || 0,
      z: a.pos?.z || 0,
    });

    // Prune kills older than 10 minutes (600_000 ms)
    this.ecology.recentKills = this.ecology.recentKills.filter((k) => now - k.time < 600000);

    // Calculate overhunting index: each killed herbivore increases index by 18%, max 100%
    const herbivoreKills = this.ecology.recentKills.filter((k) => k.category === 'herbivore').length;
    this.ecology.overhuntingIndex = Math.min(100, Math.round(herbivoreKills * 18));

    // Overhunting drives up predator hunger because wild prey is depleted
    for (const animal of this.animals) {
      if (animal.alive && !animal.isTamed && !animal.isPet && animal.species.category === 'predator') {
        animal.hunger = Math.min(100, (animal.hunger || 40) + 15);
      }
    }

    this._recomputeEcologyMetrics();

    // Check for high overhunting warning or dynamic reaction
    if (this.ecology.overhuntingIndex >= 55 && (now - this.ecology.lastWarningTime > 120000)) {
      this.ecology.lastWarningTime = now;
      G.ui?.toast?.('⚠️ Überjagung im Umland festgestellt! Hungrige Raubtiere wittern Siedlungsweiden!', 5.0);
      G.events?.emit?.('ecology:overhuntingAlert', { index: this.ecology.overhuntingIndex });

      // If overhunting is high, hunger packs wander toward settlement outskirts
      this._divertPredatorsToFarms();
    }
  }

  onPredation() {
    this._recomputeEcologyMetrics();
  }

  _divertPredatorsToFarms() {
    for (const animal of this.animals) {
      if (animal.alive && !animal.isTamed && !animal.isPet && animal.species.category === 'predator' && animal.hunger > 60) {
        // Direct towards outskirts / pasture area
        const targetX = (Math.random() - 0.5) * 20;
        const targetZ = -10 + (Math.random() - 0.5) * 15;
        animal.moveTarget = { x: targetX, z: targetZ };
        animal.state = 'wander';
        animal.stateTimer = 25.0;
      }
    }
  }

  _recomputeEcologyMetrics() {
    const liveHerbivores = this.animals.filter((a) => a.alive && a.species?.category === 'herbivore').length;
    const livePredators = this.animals.filter((a) => a.alive && a.species?.category === 'predator').length;

    // Herbivore density: base is 65%, reduced by overhunting
    this.ecology.herbivoreDensity = Math.max(10, Math.min(100, Math.round(65 - this.ecology.overhuntingIndex * 0.4 + liveHerbivores * 3)));

    // Predator hunger index
    let totalHunger = 0;
    let predatorCount = 0;
    for (const a of this.animals) {
      if (a.alive && !a.isTamed && !a.isPet && a.species?.category === 'predator') {
        totalHunger += (a.hunger || 40);
        predatorCount++;
      }
    }
    const avgPredHunger = predatorCount > 0 ? Math.round(totalHunger / predatorCount) : 35;
    // Overhunting directly amplifies regional predator hunger
    this.ecology.predatorHungerIndex = Math.min(100, Math.max(0, Math.round(avgPredHunger * 0.6 + this.ecology.overhuntingIndex * 0.5)));

    // Predator activity (spotted packs, roaming frequency)
    this.ecology.predatorActivity = Math.min(100, Math.max(10, Math.round(25 + this.ecology.predatorHungerIndex * 0.5 + livePredators * 4)));
  }

  getEcologyMetrics() {
    this._recomputeEcologyMetrics();
    return {
      overhuntingIndex: this.ecology.overhuntingIndex,
      predatorHungerIndex: this.ecology.predatorHungerIndex,
      herbivoreDensity: this.ecology.herbivoreDensity,
      predatorActivity: this.ecology.predatorActivity,
      recentKillsCount: this.ecology.recentKills.length,
      liveHerbivores: this.animals.filter((a) => a.alive && a.species?.category === 'herbivore').length,
      livePredators: this.animals.filter((a) => a.alive && a.species?.category === 'predator').length,
    };
  }

  update(dt) {
    this._decayTimer = (this._decayTimer || 0) + dt;
    if (this._decayTimer >= 5.0) {
      this._decayTimer = 0;
      const now = Date.now();
      const prevCount = this.ecology.recentKills.length;
      this.ecology.recentKills = this.ecology.recentKills.filter((k) => now - k.time < 600000);
      if (this.ecology.recentKills.length !== prevCount || this.ecology.overhuntingIndex > 0) {
        const herbivoreKills = this.ecology.recentKills.filter((k) => k.category === 'herbivore').length;
        this.ecology.overhuntingIndex = Math.min(100, Math.round(herbivoreKills * 18));
        this._recomputeEcologyMetrics();
      }
    }

    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];
      if (!a.alive && !a.root?.parent) {
        this.animals.splice(i, 1);
        continue;
      }
      a.update(dt);
    }

    // Dynamic Ecological Respawn (every 35s in wilderness areas)
    this._ecoRespawnTimer = (this._ecoRespawnTimer || 0) + dt;
    if (this._ecoRespawnTimer >= 35.0) {
      this._ecoRespawnTimer = 0;
      this._maintainEcologicalBalance();
    }
  }

  async _maintainEcologicalBalance() {
    const areaId = G.world?.id;
    if (areaId !== 'greyfields' && areaId !== 'province') return;
    const p = G.player;
    if (!p) return;

    const liveHerbivores = this.animals.filter((a) => a.alive && a.species?.category === 'herbivore').length;
    const liveCarnivores = this.animals.filter((a) => a.alive && a.species?.category === 'predator').length;

    // Replenish herbivores if population drops below 10
    if (liveHerbivores < 10) {
      const candidates = [
        { x: -66, z: 42, species: 'deer' },
        { x: 80, z: 34, species: 'deer' },
        { x: -22, z: 88, species: 'deer' },
        { x: 24, z: 12, species: 'stag' },
      ];
      const valid = candidates.filter((c) => Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 35);
      if (valid.length > 0) {
        const pick = valid[Math.floor(Math.random() * valid.length)];
        await this.spawnHerd(pick.species, 2, pick.x, pick.z, 5, { tameness: 35 });
      }
    }

    // Replenish carnivores if population drops below 6
    if (liveCarnivores < 6) {
      const candidates = [
        { x: 64, z: -92, species: 'wolf' },
        { x: -54, z: -48, species: 'wolf' },
        { x: -32, z: -4, species: 'wolf' },
        { x: 60, z: 38, species: 'fox' },
        { x: -78, z: 36, species: 'fox' },
      ];
      const valid = candidates.filter((c) => Math.hypot(c.x - p.pos.x, c.z - p.pos.z) > 40);
      if (valid.length > 0) {
        const pick = valid[Math.floor(Math.random() * valid.length)];
        await this.spawn(pick.species, pick.x, pick.z, { tameness: 20 });
      }
    }
  }
}
