// AI Director & Emergent Crisis System for Emberwild.
// Implements Living Kingdoms Meilenstein 5: Dynamic world events, crises, and ecosystem responses.
// RULE: Attacks and combat crises ONLY take place outside the village in The Grey Fields / wilderness (NEVER inside Emberwatch).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { loadCSS } from '../ui/dom.js';
import { gainsOf } from '../ui/herald.js';
import { banner } from '../ui/kit/components.js';
import { emergenceCatalogue } from '../core/catalog/emergenceCatalogue.js';

/** Übersetzung mit Rückfall auf den deutschen Originaltext. */
const tx = (k, p, fb) => { const v = G.t?.(`arcane_hud.event.${k}`, p); return v && v !== `arcane_hud.event.${k}` ? v : fb; };


export class AIDirector {
  constructor() {
    const cfg = emergenceCatalogue.getConfig();
    this.timer = cfg.firstCheckSec ?? 35;
    this.checkInterval = cfg.checkIntervalSec ?? 80;
    this.activeCrisis = null;
    this.bannerEl = null;
    this.crisisCount = 0;
    this.queuedWildernessCrisis = null;
    this._cooldowns = new Map();
  }

  init() {
    loadCSS('director-crisis', './src/ui/styles/director.css?v=7');
    this._buildBanner();
    G.director = this;
    G.events?.on?.('emergence:configChanged', (cfg) => {
      if (cfg?.checkIntervalSec) this.checkInterval = cfg.checkIntervalSec;
    });

    // Area transitions: check if queued wilderness crisis should trigger upon leaving town
    G.events?.on('area:enter', ({ id }) => {
      if (id === 'greyfields' && this.queuedWildernessCrisis) {
        const cId = this.queuedWildernessCrisis;
        this.queuedWildernessCrisis = null;
        setTimeout(() => this.triggerCrisis(cId), 2000);
      }
    });

    G.events?.on('area:exit', () => {
      // Clean up local crisis objects if fleeing the area
      if (this.activeCrisis) {
        this.clearCrisis(true);
      }
    });

    // Listen to monster kills to immediately advance waves and update kill counters
    G.events?.on('monster:killed', (p) => {
      if (this.activeCrisis && this.activeCrisis.isWaveEvent && this.activeCrisis.ready) {
        this._checkWaveProgress();
      }
    });

    // Provide debug commands
    if (G.debug) {
      G.debug.director = {
        trigger: (id) => this.triggerCrisis(id),
        resolve: () => this.resolveActiveCrisis(),
        clear: () => this.clearCrisis(false),
        status: () => this.activeCrisis,
      };
    }
  }

  /** Ereignisbanner aus dem UI-Kit (Wappen, Kicker, Titel, Zeilen, Fortschritt, Fuß mit Restzeit). */
  _buildBanner() {
    this.banner = banner({ tone: 'danger', glyph: 'flag', id: 'crisis-banner' });
    this.bannerEl = this.banner.el;
    document.body.appendChild(this.bannerEl);
    window.addEventListener('locale:changed', () => this._updateBanner());
  }

  update(dt) {
    if (G.state !== 'playing') return;

    // Tick active crisis
    if (this.activeCrisis) {
      this.activeCrisis.duration -= dt;
      this._updateBanner();

      if (this.activeCrisis.ready && this.activeCrisis.onUpdate) {
        this.activeCrisis.onUpdate(dt);
      }

      // onUpdate kann die Krise selbst abschließen (activeCrisis ist dann null)
      if (this.activeCrisis && this.activeCrisis.duration <= 0) {
        this.failActiveCrisis();
      }
      return;
    }

    // Evaluate emergent crisis triggers
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.checkInterval;
      this._evaluateEmergentWorldState();
    }
  }

  /**
   * Collect all forbidden built zones in Wendelauen: player custom buildings, active build claims,
   * Aleit's hut, and Hallstein's North Gate. Emergences ONLY spawn in empty wilderness!
   */
  _getProtectedBuildZones(minClearance = 30) {
    const zones = [
      { x: 28, z: 121, r: Math.max(24, minClearance) }, // Hallstein North Gate entrance
    ];
    const aleit = G.world?.current?.built?.aleitHut;
    if (aleit && Number.isFinite(aleit.x)) zones.push({ x: aleit.x, z: aleit.z, r: Math.max(22, minClearance * 0.85) });

    // All player-built buildings in greyfields
    const custom = G.settlement?.getState?.()?.customBuildings || G.character?.settlement?.customBuildings || [];
    for (const b of custom) {
      if ((b.areaId === 'greyfields' || !b.areaId) && Number.isFinite(b.x) && Number.isFinite(b.z)) {
        zones.push({ x: b.x, z: b.z, r: minClearance });
      }
    }

    // Active unlocked build claims (only district claims, never a full-map fallback)
    const claims = G.buildMode?.getActiveTerritoryClaims?.('greyfields') || [];
    for (const c of claims) {
      if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) continue;
      const hs = c.halfSize || c.radius || 28;
      if (hs < 95) zones.push({ x: c.x, z: c.z, r: hs + 8 });
    }
    return zones;
  }

  /** Find a walkable coordinate in empty, unbuilt Wendelauen wilderness (never on player buildings!). */
  _findEmptyWildernessSpot(minClearance = 30) {
    const zones = this._getProtectedBuildZones(minClearance);
    const isClear = (x, z) => {
      if (Math.abs(x) > 108 || z < -98 || z > 102) return false;
      for (const z0 of zones) {
        if (Math.hypot(x - z0.x, z - z0.z) < z0.r) return false;
      }
      return true;
    };

    const p = G.player;
    const px = p?.pos?.x ?? 0;
    const pz = p?.pos?.z ?? 0;

    for (const dist of [18, 28, 42, 60]) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + Math.random() * 0.4;
        const cx = px + Math.sin(a) * dist;
        const cz = pz + Math.cos(a) * dist;
        if (!isClear(cx, cz)) continue;
        const snap = G.nav?.nearestWalkable ? G.nav.nearestWalkable(cx, cz, 1.0, 5) : { x: cx, z: cz };
        if (snap && isClear(snap.x, snap.z)) return snap;
      }
    }

    const meadows = [
      { x: -55, z: -20 }, { x: 58, z: -28 }, { x: -42, z: 38 },
      { x: 64, z: 32 },   { x: -18, z: -48 }, { x: 32, z: -55 },
      { x: -72, z: 18 },  { x: 12, z: 18 },
    ];
    for (const m of meadows) {
      if (!isClear(m.x, m.z)) continue;
      const snap = G.nav?.nearestWalkable ? G.nav.nearestWalkable(m.x, m.z, 1.0, 6) : m;
      if (snap && isClear(snap.x, snap.z)) return snap;
    }
    return null;
  }

  _evaluateEmergentWorldState() {
    const cfg = emergenceCatalogue.getConfig();
    if (!cfg.enabled) return;

    const worldId = G.world?.id;
    const playerLv = G.player?.level || G.character?.level || 1;

    // RULE: Attacks and monsters NEVER spawn inside Hallstein!
    if (worldId === 'town') {
      if (Math.random() < (cfg.triggerChance || 0.5) * 0.65 && !this.queuedWildernessCrisis) {
        const next = emergenceCatalogue.pickWeighted('greyfields', playerLv, this._cooldowns);
        if (next) {
          this.queuedWildernessCrisis = next.id;
          G.ui?.toast?.(`Wachposten-Bericht: In den unbebauten Wendelauen bahnt sich „${next.name}“ an.`, 4.5);
        }
      }
      return;
    }

    // Outside in The Grey Fields: pick from the full admin-configurable catalog
    if (worldId === 'greyfields') {
      if (Math.random() < (cfg.triggerChance || 0.55)) {
        const picked = emergenceCatalogue.pickWeighted('greyfields', playerLv, this._cooldowns);
        if (picked) this.triggerCrisis(picked.id);
      }
    }
  }

  /** Trigger any emergence scenario from the catalog in empty wilderness. */
  async triggerCrisis(crisisId, { force = false } = {}) {
    if (this.activeCrisis) {
      if (!force) return;
      this.clearCrisis(true);
    }

    if (G.world?.id === 'town') {
      G.ui?.toast?.('Hallstein ist eine befestigte Schutzzone. Emergenzen finden nur in unbebauten Gebieten der Wendelauen statt.', 4.0);
      this.queuedWildernessCrisis = crisisId;
      return;
    }

    const def = emergenceCatalogue.get(crisisId) || emergenceCatalogue.pickWeighted('greyfields', G.player?.level || 1);
    if (!def) return;
    await this._startCatalogEmergence(def, { force });
  }

  /** Generic Multi-Wave Runner for any catalogued emergence (spawns strictly in empty wilderness). */
  async _startCatalogEmergence(def, { force = false } = {}) {
    const cfg = emergenceCatalogue.getConfig();
    const clearance = Math.max(12, def.minBuildClearance || cfg.defaultBuildClearance || 30);
    const anchor = this._findEmptyWildernessSpot(clearance);
    if (!anchor) {
      if (force) G.ui?.toast?.('Kein freies, unbebautes Wildnis-Gebiet in den Wendelauen gefunden.', 3.5);
      return;
    }

    const waves = Array.isArray(def.waves) && def.waves.length ? def.waves : [
      { kicker: 'Welle 1', title: def.name, enemies: [{ type: 'ghoul', rank: 'normal', name: 'Glut-Plünderer', count: 3 }] },
    ];

    this.activeCrisis = {
      id: def.id,
      name: def.name,
      category: def.category || 'invasion',
      desc: def.desc || '',
      areaId: G.world?.id,
      locationName: def.locationHint || 'Unbebaute Wildnis der Wendelauen',
      markerPos: { x: anchor.x, z: anchor.z },
      duration: def.duration || 260,
      cooldown: def.cooldown || 180,
      isWaveEvent: true,
      currentWave: 1,
      totalWaves: waves.length,
      waveDefs: waves,
      waveEnemies: [],
      waveTotal: 0,
      waveIntermission: 0,
      ready: false,
      reward: { ...(def.reward || { xp: 280, gold: 120 }) },
      onUpdate: (dt) => this._updateWaveLogic(dt),
    };

    this._cooldowns.set(def.id, Date.now() + (def.cooldown || 180) * 1000);
    this._showBanner();
    G.audio?.play?.('world_thunder');
    const w1 = waves[0];
    G.ui?.notify?.({
      kind: 'danger',
      kicker: w1?.kicker || `Welle 1 von ${waves.length}`,
      title: def.name,
      text: def.startAlert || 'In den unbebauten Wendelauen formieren sich Feinde.',
      urgent: true,
      key: 'crisis',
    });

    this._spawnCatalogWave(1);
    this.activeCrisis.ready = true;
  }

  _spawnCatalogWave(waveIndex) {
    const c = this.activeCrisis;
    if (!c) return;
    const waveDef = c.waveDefs?.[waveIndex - 1] || c.waveDefs?.[0];
    if (!waveDef) return;

    const ax = c.markerPos?.x ?? (G.player?.pos?.x ?? 0);
    const az = c.markerPos?.z ?? (G.player?.pos?.z ?? 0);
    const expanded = [];
    for (const grp of waveDef.enemies || []) {
      const cnt = Math.max(1, Number(grp.count) || 1);
      for (let i = 0; i < cnt; i++) {
        expanded.push({ type: grp.type || 'ghoul', rank: grp.rank || 'normal', name: grp.name || 'Angreifer' });
      }
    }

    const resolveEnemyType = (t) => {
      if (t === 'brute') return 'knightMolten';
      if (t === 'skeleton') return 'skeleton';
      return t || 'ghoul';
    };
    const spawned = [];
    const total = expanded.length;
    for (let i = 0; i < total; i++) {
      const e = expanded[i];
      const angle = (i / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.35;
      const dist = 3.5 + (i % 3) * 2.4;
      const rx = ax + Math.sin(angle) * dist;
      const rz = az + Math.cos(angle) * dist;
      const spot = G.nav?.nearestWalkable ? (G.nav.nearestWalkable(rx, rz, 0.8, 5) || { x: rx, z: rz }) : { x: rx, z: rz };
      if (G.monsters?.spawn) {
        const spawnType = resolveEnemyType(e.type);
        const m = G.monsters.spawn(spawnType, spot.x, spot.z, { rank: e.rank, name: e.name, faction: 'enemy' });
        if (m && m.faction === 'enemy' && m.kind !== 'minion' && !m.owner) {
          m.aggro = true;
          m.target = G.player;
          m._crisisEvent = true;
          m._crisisWave = waveIndex;
          spawned.push(m);
          G.fx?.burst?.('shadow', spot.x, 0.5, spot.z, { count: 7, scale: 0.65 });
        }
      }
    }
    c.waveEnemies = spawned;
    c.waveTotal = spawned.length;
    this._updateBanner();
  }

  /** Crisis 1: Real Multi-Wave Combat Attack in The Grey Fields (Outside Village) */
  async _startAshPackInvasion() {
    const p = G.player;
    if (!p) return;
    const px = p.pos?.x ?? 0;
    const pz = p.pos?.z ?? 0;

    this.activeCrisis = {
      id: 'ash_pack_invasion',
      name: 'Glutbrut-Invasion',
      desc: 'Ein feindlicher Kriegstrupp greift das Umland an! Schlage die Wellen der Glutbrut zurück!',
      areaId: G.world?.id,
      locationName: 'Die Wendelauen (Vor dem Haupttor)',
      markerPos: { x: px + 12, z: pz + 12 },
      duration: 300, // 5 minutes generous timer
      isWaveEvent: true,
      currentWave: 1,
      totalWaves: 3,
      waveEnemies: [],
      waveTotal: 0,
      waveIntermission: 0,
      ready: false,
      reward: { wood: 100, stone: 85, iron: 60, essence: 50, gold: 120, xp: 350 },
      onUpdate: (dt) => {
        this._updateWaveLogic(dt);
      },
    };

    this._showBanner();
    G.audio?.play?.('world_thunder');
    G.ui?.notify?.({ kind: 'danger', kicker: 'Welle 1 von 3', title: 'Glutbrut-Invasion', text: 'Die Angreifer sammeln sich vor den Toren.', urgent: true, key: 'crisis' });

    // Spawn first wave
    this._spawnWave(1);
    this.activeCrisis.ready = true;
  }

  _spawnWave(waveIndex) {
    if (!this.activeCrisis) return;
    const p = G.player;
    if (!p) return;
    const px = p.pos.x;
    const pz = p.pos.z;

    const waveConfigs = {
      1: [
        { type: 'ghoul', rank: 'normal', name: 'Glut-Plünderer' },
        { type: 'ghoul', rank: 'normal', name: 'Glut-Plünderer' },
        { type: 'ghoul', rank: 'normal', name: 'Glut-Schläger' },
        { type: 'archer', rank: 'normal', name: 'Glutbrut-Bogenschütze' },
      ],
      2: [
        { type: 'ghoulCharred', rank: 'normal', name: 'Glut-Witherling' },
        { type: 'ghoulCharred', rank: 'normal', name: 'Glut-Witherling' },
        { type: 'archer', rank: 'normal', name: 'Glutbrut-Scharfschütze' },
        { type: 'archer', rank: 'normal', name: 'Glutbrut-Scharfschütze' },
        { type: 'knight', rank: 'normal', name: 'Glut-Vorhutritter' },
      ],
      3: [
        { type: 'knight', rank: 'champion', name: 'Glutbrut-Kriegsfürst' },
        { type: 'knight', rank: 'normal', name: 'Schwarzer Gardist' },
        { type: 'knight', rank: 'normal', name: 'Schwarzer Gardist' },
        { type: 'ghoulCharred', rank: 'normal', name: 'Feuer-Plünderer' },
      ],
    };

    const list = waveConfigs[waveIndex] || waveConfigs[1];
    const spawned = [];
    const count = list.length;

    for (let i = 0; i < count; i++) {
      const cfg = list[i];
      const angle = (i / count) * Math.PI * 0.95 - 0.47 * Math.PI + (p.rot || 0);
      const dist = 12 + (i % 2) * 3 + Math.random() * 2;
      const rx = px + Math.sin(angle) * dist;
      const rz = pz + Math.cos(angle) * dist;
      const spot = G.nav?.nearestWalkable ? (G.nav.nearestWalkable(rx, rz, 0.8, 6) || { x: rx, z: rz }) : { x: rx, z: rz };

      if (G.monsters?.spawn) {
        const m = G.monsters.spawn(cfg.type, spot.x, spot.z, { rank: cfg.rank, name: cfg.name, faction: 'enemy' });
        if (m && m.faction === 'enemy' && m.kind !== 'minion' && !m.owner) {
          m.aggro = true;
          m.target = G.player;
          m._crisisEvent = true;
          m._crisisWave = waveIndex;
          spawned.push(m);
          G.fx?.burst?.('shadow', spot.x, 0.5, spot.z, { count: 8, scale: 0.7 });
        }
      }
    }

    this.activeCrisis.waveEnemies = spawned;
    this.activeCrisis.waveTotal = spawned.length;
    this._updateBanner();
  }

  _updateWaveLogic(dt) {
    if (!this.activeCrisis || !this.activeCrisis.isWaveEvent || !this.activeCrisis.ready) return;

    if (this.activeCrisis.waveIntermission > 0) {
      this.activeCrisis.waveIntermission -= dt;
      if (this.activeCrisis.waveIntermission <= 0) {
        this.activeCrisis.currentWave++;
        const cur = this.activeCrisis.currentWave;
        const tot = this.activeCrisis.totalWaves;
        const wDef = this.activeCrisis.waveDefs?.[cur - 1];
        G.audio?.play?.('world_thunder');
        G.ui?.notify?.({
          kind: 'danger',
          kicker: wDef?.kicker || `Welle ${cur} von ${tot}`,
          title: wDef?.title || (cur === tot ? 'Der Anführer betritt das Schlachtfeld' : 'Die nächste Welle rückt an'),
          urgent: true,
          key: 'crisis',
        });
        this.activeCrisis.duration = Math.max(this.activeCrisis.duration + 70, 180);
        if (this.activeCrisis.waveDefs) this._spawnCatalogWave(cur);
        else this._spawnWave(cur);
      }
      return;
    }

    this._checkWaveProgress();
  }

  _checkWaveProgress() {
    if (!this.activeCrisis || !this.activeCrisis.isWaveEvent || !this.activeCrisis.ready) return;
    if (this.activeCrisis.waveIntermission > 0) return;

    // Filter alive hostile monsters belonging to current wave (never count allied minions/risen undead!)
    const p = G.player;
    const isHostileWaveFoe = (m) => !!(
      m && m.alive && m.hp > 0
      && m.faction === 'enemy'
      && m.kind !== 'minion'
      && !m.owner
      && G.monsters?.list?.includes(m)
    );
    const alive = this.activeCrisis.waveEnemies.filter((m) => {
      if (!isHostileWaveFoe(m)) return false;

      // Safety check: If enemy somehow fell out of bounds / is too far, pull it towards player
      if (p) {
        const d = Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
        if (d > 42) {
          m.pos.x = p.pos.x + (Math.random() - 0.5) * 12;
          m.pos.z = p.pos.z + (Math.random() - 0.5) * 12;
          m.aggro = true;
          m.target = p;
        }
      }
      return true;
    });

    this._updateBanner();

    if (alive.length === 0) {
      // Wave cleared!
      if (this.activeCrisis.currentWave < this.activeCrisis.totalWaves) {
        // Start intermission before next wave
        this.activeCrisis.waveIntermission = 2.8;
        G.audio?.play?.('ui_confirm');
        G.ui?.notify?.({ kind: 'event', kicker: `Welle ${this.activeCrisis.currentWave} von ${this.activeCrisis.totalWaves}`, title: 'Abgewehrt', dur: 1.8, key: 'crisis' });
      } else {
        // Final wave cleared -> VICTORY!
        this.resolveActiveCrisis();
      }
    }
  }

  /** Crisis 2: Ambushed Merchant Caravan in The Grey Fields */
  async _startCaravanAmbush() {
    const p = G.player;
    if (!p) return;
    const px = p.pos.x;
    const pz = p.pos.z;

    // Spawn friendly donkey in danger
    let donkey = null;
    if (G.animals) {
      donkey = await G.animals.spawn('donkey', px + 13, pz + 9, {
        name: 'Handelskarawanen-Esel',
        tameness: 100,
      });
    }

    // Spawn real hostile monsters ambushing the donkey
    const enemies = [];
    if (G.monsters?.spawn) {
      const m1 = G.monsters.spawn('ghoul', px + 14, pz + 11, { rank: 'normal', faction: 'enemy' });
      const m2 = G.monsters.spawn('ghoul', px + 12, pz + 7, { rank: 'normal', faction: 'enemy' });
      const m3 = G.monsters.spawn('archer', px + 16, pz + 6, { rank: 'normal', faction: 'enemy' });

      for (const m of [m1, m2, m3]) {
        if (m && m.faction === 'enemy') {
          m.aggro = 999;
          enemies.push(m);
        }
      }
    }

    this.activeCrisis = {
      id: 'caravan_ambush',
      name: 'Karawane in Not',
      desc: 'Eine Handelskarawane der Siedlung wird überfallen! Rette den Lastenesel vor den Monstern!',
      areaId: G.world?.id,
      locationName: 'Die Wendelauen (Nord-Handelsstraße)',
      markerPos: { x: px + 13, z: pz + 9 },
      duration: 150,
      totalEnemies: enemies.length,
      enemies,
      donkey,
      ready: true,
      reward: { wood: 120, stone: 90, iron: 55, gold: 100, xp: 280 },
      onUpdate: () => {
        const alive = enemies.filter((m) => m.alive && m.hp > 0 && m.faction === 'enemy' && !m.owner).length;
        if (alive === 0) {
          this.resolveActiveCrisis();
        }
      },
    };

    this._showBanner();
    G.audio?.play?.('world_thunder');
    G.ui?.notify?.({ kind: 'danger', kicker: 'Hilferuf', title: 'Handelskarawane überfallen', text: 'Rette den Lastesel und sichere die Vorräte.', urgent: true, key: 'crisis' });
  }

  /** Crisis 3: Spore Infestation in The Grey Fields */
  async _startSporeOutbreak() {
    const p = G.player;
    if (!p) return;
    const px = p.pos.x;
    const pz = p.pos.z;

    const sporeSpots = [
      { x: px + 8, z: pz + 7 },
      { x: px + 13, z: pz - 3 },
      { x: px + 9, z: pz - 8 },
    ];

    const spores = [];
    const cleanups = [];
    const group = new THREE.Group();
    group.name = 'spore_outbreak_nodes';

    for (let i = 0; i < sporeSpots.length; i++) {
      const sp = sporeSpots[i];
      const geo = new THREE.DodecahedronGeometry(0.85, 1);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x8822ee,
        emissive: 0x5500aa,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sp.x, 0.85, sp.z);
      mesh.castShadow = true;
      group.add(mesh);

      const actor = {
        id: `spore_bulb_${i}_${Date.now()}`,
        name: 'Glut-Sporenknolle',
        kind: 'monster',
        faction: 'enemy',
        rank: 'normal',
        type: 'spore_bulb',
        pos: new THREE.Vector3(sp.x, 0, sp.z),
        vel: new THREE.Vector3(),
        rot: 0,
        radius: 1.1,
        height: 1.8,
        hp: 120,
        maxHp: 120,
        alive: true,
        mesh,
        group,
        onKilled: () => destroyNode(),
        model: {
          flash: (color, dur) => {
            mat.emissive.setHex(0xffffff);
            setTimeout(() => { if (actor.alive) mat.emissive.setHex(0x5500aa); }, (dur || 0.12) * 1000);
          },
        },
      };

      let interactHandle = null;
      if (G.interact?.add) {
        interactHandle = G.interact.add({
          id: `spore_act_${i}`,
          x: sp.x,
          z: sp.z,
          r: 2.8,
          y: 1.6,
          label: 'Glut-Sporenknolle',
          sub: 'Zerschlagen & reinigen [E]',
          color: '#c488ff',
          object: mesh,
          onUse: () => destroyNode(),
          enabled: () => actor.alive,
        });
      }

      const destroyNode = () => {
        if (!actor.alive) return;
        actor.alive = false;
        mesh.visible = false;
        if (interactHandle) { try { interactHandle.remove(); } catch (e) {} interactHandle = null; }
        if (G.spatial) G.spatial.remove(actor);
        if (G.ui?.nameplates?.extra) {
          const idx = G.ui.nameplates.extra.indexOf(actor);
          if (idx >= 0) G.ui.nameplates.extra.splice(idx, 1);
        }
        G.audio?.play?.('player_levelup');
        G.fx?.burst?.('magic', sp.x, 0.9, sp.z, { count: 24, scale: 1.3 });
        G.fx?.burst?.('dust', sp.x, 0.5, sp.z, { count: 12, scale: 0.8 });

        const spIdx = spores.indexOf(actor);
        if (spIdx >= 0) spores.splice(spIdx, 1);
        this._updateBanner();
        if (spores.length === 0) {
          this.resolveActiveCrisis();
        }
      };

      if (G.spatial) G.spatial.add(actor);
      if (G.ui?.nameplates?.extra) G.ui.nameplates.extra.push(actor);

      cleanups.push(() => {
        actor.alive = false;
        if (interactHandle) { try { interactHandle.remove(); } catch (e) {} interactHandle = null; }
        if (G.spatial) G.spatial.remove(actor);
        if (G.ui?.nameplates?.extra) {
          const idx = G.ui.nameplates.extra.indexOf(actor);
          if (idx >= 0) G.ui.nameplates.extra.splice(idx, 1);
        }
      });

      spores.push(actor);
    }
    G.scene.add(group);

    // Also spawn 2 corrupted guardian monsters
    const guards = [];
    if (G.monsters?.spawn) {
      const g1 = G.monsters.spawn('ghoulCharred', px + 11, pz + 4, { rank: 'normal', faction: 'enemy' });
      const g2 = G.monsters.spawn('ghoul', px + 9, pz - 2, { rank: 'normal', faction: 'enemy' });
      if (g1) guards.push(g1);
      if (g2) guards.push(g2);
    }

    this.activeCrisis = {
      id: 'spore_outbreak',
      name: 'Verderbte Sporenwucherung',
      desc: 'Glut-Sporen vergiften die Natur in den Wendelauen! Reinige alle Sporenknollen!',
      areaId: G.world?.id,
      locationName: 'Die Wendelauen (Sporen-Gipfel)',
      markerPos: { x: px + 10, z: pz },
      duration: 150,
      totalEnemies: 3,
      enemies: spores,
      group,
      guards,
      cleanups,
      ready: true,
      reward: { essence: 65, wood: 50, gold: 75, xp: 220 },
    };

    this._showBanner();
    G.audio?.play?.('skill_teleport');
    G.ui?.notify?.({ kind: 'danger', title: 'Glutsporen breiten sich aus', text: 'Zerstöre die Sporenknollen.', urgent: true, key: 'crisis' });
  }

  _showBanner() {
    if (!this.bannerEl || !this.activeCrisis) return;
    this.bannerEl.classList.add('active');
    G.uiEffects?.play?.('eventStart', { el: this.bannerEl });

    // Add crisis beacon to minimap & Tab map
    if (this.activeCrisis.markerPos && G.ui?.map?.addMarker) {
      G.ui.map.addMarker({
        id: 'crisis:active',
        x: this.activeCrisis.markerPos.x,
        z: this.activeCrisis.markerPos.z,
        kind: 'crisis',
        color: '#ff3b30',
        label: this.activeCrisis.name || 'Krisen-Ereignis',
      });
    }

    this._updateBanner();
  }

  _updateBanner() {
    const c = this.activeCrisis, b = this.banner;
    if (!b || !c) return;
    const kick = tx('kicker', null, 'Weltereignis');
    b.kicker(c.isWaveEvent ? `${kick} · ${tx('wave', { cur: c.currentWave || 1, total: c.totalWaves || 3 }, '')}` : kick);
    b.title(tx(`names.${c.id}`, null, c.name));
    b.line('where', tx('where', { place: tx(`places.${c.id}`, null, c.locationName || tx('place', null, 'Die Wendelauen')) }, ''));
    if (c.isWaveEvent) {
      const cur = c.currentWave || 1;
      const alive = c.waveEnemies?.filter((e) => e && e.alive && e.hp > 0 && e.faction === 'enemy' && e.kind !== 'minion' && !e.owner && G.monsters?.list?.includes(e))?.length || 0;
      const all = c.waveTotal || Math.max(alive, 1);
      const done = Math.max(0, all - alive);
      if (c.waveIntermission > 0) {
        b.line('foes', tx('wave_cleared', { cur, s: Math.ceil(c.waveIntermission) }, ''), true);
        b.progress(1);
      } else {
        b.line('foes', tx('foes', { done, total: all, left: alive }, ''), true);
        b.progress(all ? done / all : 0);
      }
    } else {
      const total = c.totalEnemies || 3;
      const left = c.enemies?.filter((e) => e.alive || e.visible !== false)?.length || 0;
      b.line('foes', tx('targets', { left, total }, ''), true);
      b.progress(total ? 1 - left / total : 0);
    }
    const secs = Math.max(0, Math.round(c.duration));
    b.foot(tx('time_left', { s: secs }, `${secs} s`));
    this.bannerEl.classList.toggle('urgent', secs <= 30);
  }

  resolveActiveCrisis() {
    if (!this.activeCrisis) return;
    const c = this.activeCrisis;
    this.activeCrisis = null;

    if (c.cleanups) {
      for (const fn of c.cleanups) { try { fn(); } catch (e) {} }
      c.cleanups = null;
    }

    if (this.bannerEl) this.bannerEl.classList.remove('active');
    if (G.ui?.map?.removeMarker) G.ui.map.removeMarker('crisis:active');
    if (c.group && c.group.parent) c.group.parent.remove(c.group);

    // Grant settlement and hero rewards
    const rew = c.reward || {};
    if (G.worldsys?.settlement) {
      G.worldsys.settlement.addResources(rew);
    }
    if (rew.xp && G.character) {
      G.progression?.addXp?.(rew.xp, { raw: true, reason: 'event' });
    }

    G.audio?.play?.('player_levelup');
    G.fx?.burst?.('magic', G.player?.pos?.x || 0, 1.2, G.player?.pos?.z || 0, { count: 35, scale: 1.6 });

    G.uiEffects?.play?.('eventEnd', { el: this.bannerEl });
    G.ui?.notify?.({ kind: 'event', title: tx(`names.${c.id}`, null, c.name || c.title || 'Glutbrut-Invasion'), gains: gainsOf(rew), key: 'crisis' });
    G.events?.emit?.('director:crisisResolved', { id: c.id, title: c.name || c.title || 'Weltereignis', reward: rew });
    this.crisisCount++;
    this.timer = this.checkInterval; // reset cooldown so player has breathing room
  }

  failActiveCrisis() {
    if (!this.activeCrisis) return;
    const c = this.activeCrisis;
    this.activeCrisis = null;
    if (c.cleanups) {
      for (const fn of c.cleanups) { try { fn(); } catch (e) {} }
      c.cleanups = null;
    }
    if (this.bannerEl) this.bannerEl.classList.remove('active');
    if (G.ui?.map?.removeMarker) G.ui.map.removeMarker('crisis:active');
    if (c.group && c.group.parent) c.group.parent.remove(c.group);

    G.audio?.play?.('player_death');
    G.uiEffects?.play?.('eventFail', { el: this.bannerEl });
    G.ui?.notify?.({ kind: 'danger', kicker: tx('failed', null, 'Ereignis gescheitert'), title: tx(`names.${c.id}`, null, c.name || 'Glutbrut-Invasion'), text: tx('failed_text', null, 'Die Glutbrut hat Beute geraubt.'), key: 'crisis' });
    this.timer = this.checkInterval;
  }

  clearCrisis(silent = true) {
    if (!this.activeCrisis) return;
    if (this.activeCrisis.cleanups) {
      for (const fn of this.activeCrisis.cleanups) { try { fn(); } catch (e) {} }
      this.activeCrisis.cleanups = null;
    }
    if (this.activeCrisis.group?.parent) this.activeCrisis.group.parent.remove(this.activeCrisis.group);
    if (G.ui?.map?.removeMarker) G.ui.map.removeMarker('crisis:active');
    this.activeCrisis = null;
    if (this.bannerEl) this.bannerEl.classList.remove('active');
    if (!silent) G.ui?.toast?.('Krise zurückgesetzt.', 2.0);
  }
}
