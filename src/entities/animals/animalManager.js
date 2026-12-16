// Animal Manager & Ecosystem Controller for Emberwild.
// Manages animal populations, herds, mounts, combat pets, saddlebags, equipment, and wild taming.
import { G } from '../../core/G.js';
import { Animal } from './animal.js';
import { ANIMAL_SPECIES, ANIMAL_RARITIES, ANIMAL_TIERS, rollCreatureTierAndRarity } from './defs.js';
import { breedCreatures } from './genetics.js';
import { getMountEquipmentItem, gearPrice, gearLevel, gearRole, MOUNT_SLOTS, PET_SLOTS } from './mountEquipment.js';
import { STATS, norm, vitals, healTime, roleOf, speciesOf, READY_AT } from './sheet.js';
import { lab, STABLE_MAX } from './lab.js';
import { Powers } from './powers.js';
import { getBlueprintById } from '../../worldsys/buildingBlueprints.js';

const T = (k, p) => G.t(`beasts.${k}`, p);
const newId = () => `creature_${Math.random().toString(36).slice(2, 9)}`;
export const SADDLE_MAX = 24, PACK_MAX = 12;
const GROW_TIME = 30 * 60e3;      // so lange wächst ein gezüchtetes Jungtier
const DUNGEON_AREAS = new Set(['catacombs', 'ashthrone', 'belltower', 'rift', 'hollow']);

export class AnimalManager {
  constructor() {
    this.animals = [];
    this.activeMount = null;
    this.activePet = null;
    this.pastures = new Map(); // uid -> { def, cx, cz, animals: [] }
    this.powers = new Powers(this);
    this.lab = lab;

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

    // X: auf- und absitzen
    if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (G.state !== 'playing' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'x' || e.key === 'X') && !G.ui?.anyModalOpen?.()) this.toggleMount();
    });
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

  // ------------------------------------------------------------------ REITEN
  async mount(animal) {
    if (!G.player || !animal || !animal.species.rideable || animal.state === 'down') return false;
    if (vitals(animal.c) < READY_AT) { this._tired(animal.c); return false; }
    if (this.activeMount) this.dismount(true);
    if (!animal.mount(G.player)) return false;
    this.activeMount = animal;
    animal.energy = Math.max(animal.energy || 0, animal.stats().energy * 0.5);
    G.player.model?.applyMountPose?.(animal);
    G.audio?.play?.('ui_confirm');
    G.events?.emit('mount:changed', { animal });
    if (!this._toldRide) { this._toldRide = true; G.ui?.toast?.(T('msg.mounted', { name: animal.name }), 3.5); }
    return true;
  }

  dismount(quiet = false) {
    const mount = this.activeMount;
    if (!mount) return;
    this.activeMount = null;
    mount.dismount();
    this.powers._updateMount(0);
    G.player?.model?.applyMountPose?.(null);
    G.events?.emit('mount:changed', { animal: null });
    if (!quiet) G.audio?.play?.('ui_toggle');
  }

  _tired(c) { G.audio?.play?.('ui_error'); G.ui?.toast?.(T('msg.tired', { name: c.name || T('msg.it'), n: healTime(c, READY_AT) }), 3); }

  async toggleMount(preferredSpecies = 'horse_white') {
    if (this.activeMount) {
      this.dismount();
      return;
    }

    // First try the designated stabled mount if available
    const desMountId = this.getDesignatedMountId();
    if (desMountId) {
      const c = this.creature(desMountId);
      if (c && vitals(c) < READY_AT) { this._tired(c); return; }
      if (await this.selectStabledMount(desMountId)) return;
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
      G.ui?.toast?.(T('msg.no_mount'), 3.5);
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

  // ------------------------------------------------------------------ TASCHEN
  // Satteltaschen (24) und die Packtasche des Begleiters (12). Einträge {item}, gespeichert am Charakter.
  _bag(pet) { const c = G.character || (G.character = {}), k = pet ? 'petStorage' : 'mountStorage'; return Array.isArray(c[k]) ? c[k] : (c[k] = []); }
  getMountStorage() { return this._bag(false); }
  getPetStorage() { return this._bag(true); }
  _put(pet, item) {
    const bag = this._bag(pet);
    if (!item || bag.length >= (pet ? PACK_MAX : SADDLE_MAX)) return false;
    bag.push({ item });
    this._bagChanged(pet, item);
    return true;
  }
  _pull(pet, uid) {
    const bag = this._bag(pet), i = bag.findIndex((e) => e.item?.uid === uid);
    if (i < 0) return null;
    const [e] = bag.splice(i, 1);
    this._bagChanged(pet, e.item);
    return e.item;
  }
  _bagChanged(pet, item) { G.events?.emit(pet ? 'pet:storageChanged' : 'mount:storageChanged', { item }); G.save?.autosave?.('mount_storage'); }
  addToMountStorage(item) { return this._put(false, item); }
  addToPetStorage(item) { return this._put(true, item); }
  removeFromMountStorage(uid) { return this._pull(false, uid); }
  removeFromPetStorage(uid) { return this._pull(true, uid); }
  hasMountRoomFor() { return this._bag(false).length < SADDLE_MAX; }
  hasPetRoomFor() { return this._bag(true).length < PACK_MAX; }

  /** Volles Inventar: Fundstücke wandern zum Reittier oder Begleiter, wenn das dort eingestellt ist. */
  _overflowTo() {
    const m = this.creature(this.getDesignatedMountId());
    if (m?.set.overflow && this.hasMountRoomFor()) return false;
    return this.activePet?.creature && this.activePet.state !== 'down' && this.activePet.c.set.loot === 'all' && this.hasPetRoomFor() ? true : null;
  }
  overflowRoom() { return this._overflowTo() !== null; }
  takeOverflow(item) {
    const to = this._overflowTo();
    if (to === null) return false;
    const ok = this._put(to, item);
    if (ok) G.ui?.toast?.(T(to ? 'msg.to_pack' : 'msg.to_saddle', { name: item.name }), 2);
    return ok;
  }

  // ------------------------------------------------------------------ AUSRÜSTUNG DER TIERE
  getMountEquipment() { const c = G.character || (G.character = {}); return c.mountEquipment ||= { saddle: 'saddle_crude', barding: null, shoes: null, reins: null }; }
  getPetEquipment() { const c = G.character || (G.character = {}); return c.petEquipment ||= { collar: null, harness: null, charm: null }; }
  _gear() {
    const c = G.character;
    if (!Array.isArray(c.beastGear)) c.beastGear = [...new Set(['saddle_crude', ...MOUNT_SLOTS.map((s) => this.getMountEquipment()[s]), ...PET_SLOTS.map((s) => this.getPetEquipment()[s])].filter(Boolean))];
    return c.beastGear;
  }
  ownsGear(id) { return this._gear().includes(id); }
  gearWorn(id) { const it = getMountEquipmentItem(id); return !!it && (gearRole(it) === 'pet' ? this.getPetEquipment() : this.getMountEquipment())[it.slot] === id; }
  gearLock(it) { const n = gearLevel(it); return (G.player?.level || 1) < n ? T('why.level', { n }) : null; }
  buyGear(id) {
    const it = getMountEquipmentItem(id), price = it && gearPrice(it), lock = it && this.gearLock(it);
    if (!it || this.ownsGear(id)) return false;
    const why = lock || lab.short(price);
    if (why) { G.audio?.play?.('ui_error'); G.ui?.toast?.(why, 2.5); return false; }
    G.settlement.spendResources(price);
    G.events?.emit('gold:changed', { gold: G.character.gold, delta: -price.gold });
    this._gear().push(id);
    G.audio?.play?.('ui_buy');
    return this.wearGear(id);
  }
  wearGear(id) {
    const it = getMountEquipmentItem(id);
    if (!it || !this.ownsGear(id)) return false;
    (gearRole(it) === 'pet' ? this.getPetEquipment() : this.getMountEquipment())[it.slot] = id;
    return this._gearChanged();
  }
  dropGear(slot) { (PET_SLOTS.includes(slot) ? this.getPetEquipment() : this.getMountEquipment())[slot] = null; return this._gearChanged(); }
  _gearChanged() {
    for (const a of [this.activeMount, this.activePet]) if (a) a._sheet = null;
    G.events?.emit('mount:equipmentChanged', {});
    G.save?.autosave?.('mount_equipment');
    return true;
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
    const stabled = this.getStabledAnimals(), keep = destination !== 'slaughterhouse';
    if (keep && stabled.length >= STABLE_MAX && !animal.isQuestTarget && animal.questLivestockIndex === undefined) { G.audio?.play?.('ui_error'); G.ui?.toast?.(T('msg.full', { n: STABLE_MAX }), 3.5); return; }
    animal.transferred = true;
    if (keep) {
      const entry = norm({ id: newId(), speciesId: animal.species.id, name: animal.name, tier: animal.tier, rarity: animal.rarity, genetics: animal.genetics?.toJSON ? animal.genetics.toJSON() : animal.genetics });
      stabled.push(entry);
      lab.note(entry);
      lab.addSamples(2, true);
      G.events?.emit?.('stables:updated', { creature: entry, list: stabled });
      G.save?.autosave?.('stables');
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(T('msg.stabled', { name: animal.name }), 4.0);
      if (opts.mountNow && animal.species.rideable) {
        animal.creature = entry; animal._sheet = null; animal.isMount = true;
        this._dropSummonedMount();
        this.summonedMount = { animal, creatureId: entry.id };
        this.setDesignatedMount(entry.id, true);
        this.mount(animal);
        return;
      }
      // das erste Tier seiner Art von Nutzen übernimmt seinen Platz gleich
      const role = roleOf(entry);
      if (role === 'mount' && !this.getDesignatedMountId()) this.setDesignatedMount(entry.id, true);
      if (role === 'pet' && !this.getDesignatedPetId()) this.setDesignatedPet(entry.id);
    } else {
      const y = this.villageYield(animal);
      G.settlement.addResources(y);
      G.audio?.play?.('ui_confirm');
      G.ui?.toast?.(T('msg.yield', { name: animal.name, ...y }), 4.5);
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

  // ------------------------------------------------------------------ LEIHBEGLEITER (Entwicklerwerkzeuge)
  async setCombatPet(speciesId = 'wolf') {
    const p = G.player, pet = p && await this.spawn(speciesId, p.pos.x + 2, p.pos.z + 1, { tameness: 100, isPet: true, tier: 2, rarity: 'rare' });
    if (pet) this.adoptPet(pet);
    return pet || null;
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
    if (this._normed !== st.creatures || this._normN !== st.creatures.length) { st.creatures.forEach(norm); this._normed = st.creatures; this._normN = st.creatures.length; }
    return st.creatures;
  }

  creature(id) { return id ? this.getStabledAnimals().find((c) => c.id === id) || null : null; }
  /** Das lebende Tier in der Welt zu einem Stallseintrag. */
  live(id) { return id ? [this.activeMount, this.activePet, this.summonedMount?.animal].find((a) => a?.creature?.id === id && a.alive) || null : null; }

  /** Nach einer Änderung in Bestiarium oder Forschung: Werte neu, bei sichtbaren Änderungen das Tier in der Welt erneuern. */
  refresh(id, look) {
    const a = this.live(id);
    if (!a) return;
    a._sheet = null;
    a.name = a.c.name;
    if (a.actor) a.actor.name = a.actor.displayName = a.name;
    if (look) (this._stale ||= new Set()).add(id);
  }

  async _renew() {
    const ids = [...this._stale];
    this._stale = null;
    for (const id of ids) {
      if (this.activePet?.creature?.id === id) await this.selectStabledPet(id, { quiet: true });
      else if (this.summonedMount?.creatureId === id) { const ride = !!this.activeMount; this.dismount(true); this._dropSummonedMount(); if (ride) await this.selectStabledMount(id); }
    }
  }

  healLive(c, f) { const a = this.live(c.id); if (a?.actor?.alive) a.actor.hp = Math.min(a.actor.maxHp, a.actor.hp + a.actor.maxHp * f); if (a) { G.fx?.burst?.('heal', a.pos.x, 0.8, a.pos.z, { count: 12 }); a.play('Eating', { loop: false }); } }

  rename(id, name) {
    const c = this.creature(id);
    name = String(name || '').replace(/[<>]/g, '').trim().slice(0, 40);
    if (!c || !name || name === c.name) return false;
    c.name = name;
    this.refresh(id);
    lab.saved();
    return true;
  }

  /** Wie weit ein gezüchtetes Jungtier ausgewachsen ist (0,2 bis 1). Vorher bringt es kaum etwas ein. */
  growth(c) { return c.bornAt ? Math.min(1, 0.2 + 0.8 * (Date.now() - c.bornAt) / GROW_TIME) : 1; }

  /** Ertrag eines Abschieds für ein oder mehrere Tiere. way: wild | farm | meat | lab. */
  partingYield(list, way) {
    const sum = {}, add = (k, n) => { if (n > 0) sum[k] = (sum[k] || 0) + n; };
    for (const c of [].concat(list)) {
      const k = this.growth(c), y = this.villageYield(c), rarity = Math.max(0, ['common', 'magic', 'rare', 'legendary', 'unique'].indexOf(c.rarity));
      if (way === 'farm') for (const r in y) add(r, Math.floor(y[r] * k));
      else if (way === 'meat') add('food', Math.floor((14 + c.tier * 6) * (c.genetics?.size || 1) * (ANIMAL_SPECIES[c.speciesId]?.baseHp >= 150 ? 1.3 : 1) * k));
      else if (way === 'lab') add('samples', Math.max(1, Math.floor((2 + c.tier + rarity + (c.genetics?.mutations?.length || 0) * 2 + STATS.reduce((n, s) => n + (c.train?.[s] || 0), 0) / 3) * k)));
      else add('samples', 1);
    }
    return sum;
  }

  /** Trennt sich von Tieren. Favoriten bleiben immer im Stall. Gibt den Ertrag zurück oder null. */
  partWith(ids, way) {
    const list = this.getStabledAnimals(), gone = ids.map((id) => this.creature(id)).filter((c) => c && !c.fav);
    if (!gone.length) return null;
    const y = this.partingYield(gone, way);
    for (const c of gone) {
      if (this.summonedMount?.creatureId === c.id) { this.dismount(true); this._dropSummonedMount(); }
      if (this.getDesignatedMountId() === c.id) this.setDesignatedMount(null, true);
      if (this.getDesignatedPetId() === c.id) this.setDesignatedPet(null, true);
      list.splice(list.indexOf(c), 1);
      if (way === 'wild') this.ecology.recentKills.shift();      // ein freies Tier mehr: die Überjagung lässt nach
    }
    const { samples = 0, ...goods } = y;
    if (samples) lab.addSamples(samples, true);
    if (Object.keys(goods).length) G.settlement.addResources(goods);
    if (goods.gold) G.events?.emit('gold:changed', { gold: G.character.gold });
    const got = ['gold', 'essence', 'food', 'samples'].filter((k) => y[k]).map((k) => `${y[k]} ${G.t(`lab.res.${k}`)}`).join(', ');
    G.ui?.toast?.(T(`msg.way_${way}`, { name: gone.length === 1 ? gone[0].name : T('msg.many', { n: gone.length }), got }), 4);
    G.audio?.play?.(goods.gold ? 'loot_gold_drop' : 'ui_confirm');
    lab.saved();
    return y;
  }

  /** Favoriten stehen in jeder Liste oben und lassen sich nicht abgeben. */
  toggleFav(id) { const c = this.creature(id); if (!c) return false; c.fav = !c.fav; G.save?.autosave?.('stables'); G.events?.emit?.('stables:updated'); return c.fav; }

  breedingStatus(a, b, catalyst = false, opts = {}) {
    const knowledge = Math.min(lab.know(a?.speciesId), lab.know(b?.speciesId));
    const legacy = !G.character?.unlocks?.campaign || G.character.unlocks.all;
    const lock = (id) => G.unlocks?.lock?.(id), why = (k, p) => G.t(`lab.why.${k}`, p);
    const tier = legacy || (knowledge >= 5 && !lock('breed4')) ? 4 : knowledge >= 2 ? 3 : 2;
    const hasFocus = !!opts.focusMut;
    const hasBoost = !!(hasFocus && opts.boostGrade);
    const cost = {
      food: knowledge >= 4 ? 6 : 8,
      essence: (catalyst ? 5 : 0) + (hasFocus ? 10 : 0) + (hasBoost ? 18 : 0),
      ...(hasFocus ? { samples: 2 + (hasBoost ? 3 : 0) } : {}),
    };
    const reason = lock('breed') || (catalyst && (lock('catalyst') || (!legacy && knowledge < 3 && why('both3')))) ||
      (this.getStabledAnimals().length >= STABLE_MAX && why('stable_full', { n: STABLE_MAX })) || lab.short(cost) || null;
    return { tier, cost, reason };
  }

  breedStabled(idA, idB, catalyst = false, opts = {}) {
    const a = this.creature(idA), b = this.creature(idB);
    if (!a || !b || a === b) return null;
    const plan = lab.forecast(a, b, catalyst, opts);
    if (plan.reason) return null;
    const { genetics, newMutation } = breedCreatures(a, b, {
      fresh: plan.fresh,
      focusMut: plan.focusMut,
      boostGrade: plan.boostGrade,
    });
    const pool = ['common', 'magic', 'rare', 'legendary', 'unique'], best = Math.max(pool.indexOf(a.rarity), pool.indexOf(b.rarity));
    const speciesId = Math.random() < 0.5 ? a.speciesId : b.speciesId;
    const c = norm({
      id: newId(), speciesId, name: T('msg.young', { name: T(`species.${speciesId}`) }),
      tier: Math.min(plan.tier, Math.max(a.tier, b.tier) + (Math.random() * 100 < plan.rankUp ? 1 : 0)),
      rarity: pool[Math.max(best, Math.min(plan.tier - 1, best + (newMutation || Math.random() < 0.15 ? 1 : 0)))],
      genetics: genetics.toJSON(), train: plan.train, bond: 50, bornAt: Date.now(), sampleAt: Date.now(),
    });
    c.tier = Math.max(c.tier, Math.min(a.tier, b.tier));
    if (plan.cost.samples) lab.state.samples = Math.max(0, lab.state.samples - plan.cost.samples);
    const resCost = { food: plan.cost.food, essence: plan.cost.essence, gold: plan.cost.gold };
    G.settlement.spendResources(resCost);
    this.getStabledAnimals().push(c);
    lab.addSamples(1, true);
    const found = lab.note(c);
    lab.saved();
    G.events?.emit('stables:updated', { newborn: c });
    return { newborn: c, newMutation, found };
  }

  async selectStabledMount(creatureId) {
    const list = this.getStabledAnimals();
    const c = list.find((x) => x.id === creatureId);
    if (!c) return false;
    const p = G.player;
    if (!p) return false;
    if (vitals(c) < READY_AT) { this._tired(c); return false; }
    if (this.activeMount) this.dismount(true);
    // Schon gerufen (z. B. nur abgestiegen): dasselbe Tier wieder besteigen, wenn es nah genug steht
    const prev = this.summonedMount;
    if (prev?.creatureId === creatureId && prev.animal?.alive && this.animals.includes(prev.animal)
      && Math.hypot(prev.animal.pos.x - p.pos.x, prev.animal.pos.z - p.pos.z) < 18) {
      const ok = await this.mount(prev.animal);
      if (ok) { this.setDesignatedMount(creatureId, true); return true; }
    }
    this._dropSummonedMount();
    const a = await this.spawn(c.speciesId, p.pos.x - 1, p.pos.z - 1, {
      name: c.name,
      tameness: 100,
      isMount: true,
      tier: c.tier,
      rarity: c.rarity,
      creature: c,
    });
    if (a) {
      G.fx?.burst?.('dust', a.pos.x, 0.4, a.pos.z, { count: 12 });
      this.summonedMount = { animal: a, creatureId };
      await this.mount(a);
      this.setDesignatedMount(creatureId, true);
      return true;
    }
    return false;
  }

  /** Ein Tier in der Welt zum Begleiter machen (auch für die Entwicklerwerkbank, ohne Stallseintrag). */
  adoptPet(a) {
    if (this.activePet && this.activePet !== a) this.activePet.destroy();
    this.activePet = a;
    this.powers.attach(a);
    G.events?.emit('pet:changed', { animal: a });
  }
  dismissPet() { this.activePet?.destroy(); this.activePet = null; G.events?.emit('pet:changed', { animal: null }); }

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
      tier: c.tier,
      rarity: c.rarity,
      creature: c,
    });
    if (a) {
      this.adoptPet(a);
      G.character.stables.selectedPetId = creatureId;
      if (quiet) return true;
      G.save?.autosave?.('stables');
      G.audio?.play?.('ui_confirm');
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

  setDesignatedMount(creatureId, quiet) {
    this.getStabledAnimals();
    const st = G.character.stables;
    if (st.selectedMountId === creatureId) return;
    st.selectedMountId = creatureId;
    G.save?.autosave?.('stables');
    G.events?.emit?.('stables:updated');
    const c = this.creature(creatureId);
    if (c && !quiet) G.ui?.toast?.(T('msg.chosen', { name: c.name }), 3.0);
  }

  getDesignatedPetId() {
    const c = G.character;
    if (!c) return null;
    this.getStabledAnimals();
    return c.stables?.selectedPetId || null;
  }

  async setDesignatedPet(creatureId, quiet) {
    this.getStabledAnimals();
    G.character.stables.selectedPetId = creatureId;
    G.save?.autosave?.('stables');
    G.events?.emit?.('stables:updated');
    if (creatureId) return this.selectStabledPet(creatureId);
    this.dismissPet();
    if (!quiet) G.ui?.toast?.(T('msg.pet_home'), 2.5);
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
    if (this._stale && dt > 0 && G.state === 'playing') this._renew();      // erst wenn die Fenster zu sind
    this.powers.update(dt);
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
