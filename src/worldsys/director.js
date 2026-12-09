// AI Director & Emergent Crisis System for Emberwild.
// Implements Living Kingdoms Meilenstein 5: Dynamic world events, crises, and ecosystem responses.
// RULE: Attacks and combat crises ONLY take place outside the village in The Grey Fields / wilderness (NEVER inside Emberwatch).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { el, loadCSS } from '../ui/dom.js';


export class AIDirector {
  constructor() {
    this.timer = 30;         // First crisis check in 30s
    this.checkInterval = 75; // Evaluate emergent crises every 75s
    this.activeCrisis = null;
    this.bannerEl = null;
    this.victoryEl = null;
    this.crisisCount = 0;
    this.queuedWildernessCrisis = null;
    this._victoryTimeout = null;
  }

  init() {
    loadCSS('director-crisis', './src/ui/styles/director.css');
    this._buildBanner();
    this._buildVictoryModal();
    G.director = this;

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

  _buildBanner() {
    this.bannerEl = el('div', { id: 'crisis-banner' }, [
      el('div', { class: 'crisis-head' }, [
        el('span', {}, 'EMERGENZ-EVENT:'),
        el('span', { id: 'crisis-title' }, 'Glutbrut-Invasion'),
      ]),
      el('div', { id: 'crisis-location', style: 'font-size: 11.5px; color: #ff9977; font-weight: 600; display: flex; align-items: center; gap: 4px;' }, 'Ort: Die Wendelauen'),
      el('div', { id: 'crisis-objective', class: 'crisis-obj' }, 'Besiege die Angreifer: 0 / 3'),
      el('div', { id: 'crisis-timer', class: 'crisis-timer' }, 'Verbleibende Zeit: 120s'),
    ]);
    document.body.appendChild(this.bannerEl);
  }

  _buildVictoryModal() {
    const btn = el('button', { class: 'cv-btn' }, 'Ruhm & Ehre');
    btn.addEventListener('click', () => this._hideVictoryModal());

    this.victoryEl = el('div', { id: 'crisis-victory-modal' }, [
      el('div', { class: 'cv-crest' }),
      el('div', { class: 'cv-title' }, 'ANGRIFF ABGEWEHRT!'),
      el('div', { class: 'cv-sub' }, 'Die Verteidiger triumphieren! Das Dorf Hallstein ist in Sicherheit.'),
      el('div', { id: 'cv-event-name', class: 'cv-crisis-name' }, 'Event: Wilder Glutwolf-Überfall'),
      el('div', { class: 'cv-rewards-box' }, [
        el('div', { class: 'cv-rewards-label' }, 'Erhaltene Belohnungen für Heldentum & Bauwerk:'),
        el('div', { id: 'cv-rewards', class: 'cv-rewards-grid' }),
      ]),
      btn,
    ]);
    document.body.appendChild(this.victoryEl);
    // für G.ui.popups(): Esc / Leertaste schließen die Siegesmeldung, die Maus wird solange frei
    this.victoryPopup = {
      isOpen: () => !!this.victoryEl?.classList.contains('active'),
      close: () => this._hideVictoryModal(),
    };
  }

  _showVictoryModal(c, rew) {
    if (!this.victoryEl) return;
    const nameEl = document.getElementById('cv-event-name');
    const gridEl = document.getElementById('cv-rewards');
    if (nameEl) nameEl.textContent = `Event: ${c.name || c.title || 'Glutbrut-Invasion'}`;

    if (gridEl) {
      gridEl.innerHTML = '';
      const items = [
        { label: 'Holz', icon: '🪵', val: rew.wood },
        { label: 'Stein', icon: '🪨', val: rew.stone },
        { label: 'Eisen', icon: '⛏️', val: rew.iron },
        { label: 'Essenz', icon: '🌿', val: rew.essence },
        { label: 'Gold', icon: '💰', val: rew.gold },
        { label: 'XP', icon: '⭐', val: rew.xp },
      ];
      for (const it of items) {
        if (!it.val) continue;
        const pill = el('div', { class: 'cv-pill' }, [
          el('span', {}, it.icon),
          el('span', { class: 'num' }, `+${it.val}`),
          el('span', {}, it.label),
        ]);
        gridEl.appendChild(pill);
      }
    }

    this.victoryEl.classList.add('active');
    clearTimeout(this._victoryTimeout);
    this._victoryTimeout = setTimeout(() => {
      this._hideVictoryModal();
    }, 6500);
  }

  _hideVictoryModal() {
    clearTimeout(this._victoryTimeout);
    if (this.victoryEl) this.victoryEl.classList.remove('active');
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

  _evaluateEmergentWorldState() {
    const worldId = G.world?.id;

    // RULE: Attacks and monsters NEVER spawn inside Emberwatch village!
    if (worldId === 'town') {
      // If in town, alert the player that danger gathers outside in the Grey Fields
      const roll = Math.random();
      if (roll < 0.4 && !this.queuedWildernessCrisis) {
        this.queuedWildernessCrisis = 'ash_pack_invasion';
        G.ui?.toast?.('📡 Wachposten-Bericht: Vor den Toren in den Wendelauen formiert sich die Glutbrut! Verlasse das Dorf, um die Grenze zu verteidigen.', 5.5);
      }
      return;
    }

    // Outside in The Grey Fields: emergent crisis triggers actively in combat wilderness
    if (worldId === 'greyfields') {
      const roll = Math.random();
      if (roll < 0.5) {
        const events = ['ash_pack_invasion', 'caravan_ambush', 'spore_outbreak'];
        const picked = events[Math.floor(Math.random() * events.length)];
        this.triggerCrisis(picked);
      }
    }
  }

  /** Trigger a specific emergent crisis scenario outside the village. */
  async triggerCrisis(crisisId) {
    if (this.activeCrisis) return;

    // If triggered while in town, redirect to wilderness notification
    if (G.world?.id === 'town') {
      G.ui?.toast?.('Hallstein ist eine befestigte Schutzzone. Krisen und Angriffe finden vor den Toren in den Wendelauen statt.', 4.0);
      this.queuedWildernessCrisis = crisisId;
      return;
    }

    if (crisisId === 'ash_pack_invasion') {
      await this._startAshPackInvasion();
    } else if (crisisId === 'caravan_ambush') {
      await this._startCaravanAmbush();
    } else if (crisisId === 'spore_outbreak') {
      await this._startSporeOutbreak();
    }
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
    G.ui?.banner?.('Glutbrut-Invasion!', 'Welle 1 von 3 formiert sich vor den Toren');
    G.ui?.toast?.('KRISEN-ALARM: Glutbrut-Angriff in den Wendelauen! Schlage Welle 1 zurück!', 5.5);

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
        const m = G.monsters.spawn(cfg.type, spot.x, spot.z, { rank: cfg.rank, name: cfg.name });
        if (m) {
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
        G.audio?.play?.('world_thunder');
        G.ui?.banner?.(`Welle ${cur} von ${tot}!`, cur === tot ? 'Der Kriegsfürst betritt das Schlachtfeld!' : 'Die Hauptmacht greift an');
        G.ui?.toast?.(`Welle ${cur} von ${tot} ist da! Schlage die Angreifer zurück!`, 4.5);
        this.activeCrisis.duration = Math.max(this.activeCrisis.duration + 70, 180);
        this._spawnWave(cur);
      }
      return;
    }

    this._checkWaveProgress();
  }

  _checkWaveProgress() {
    if (!this.activeCrisis || !this.activeCrisis.isWaveEvent || !this.activeCrisis.ready) return;
    if (this.activeCrisis.waveIntermission > 0) return;

    // Filter alive monsters belonging to current wave
    const p = G.player;
    const alive = this.activeCrisis.waveEnemies.filter((m) => {
      if (!m.alive || m.hp <= 0) return false;
      if (!G.monsters?.list?.includes(m)) return false;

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
        G.ui?.toast?.(`✨ Welle ${this.activeCrisis.currentWave} von ${this.activeCrisis.totalWaves} abgewehrt! Nächste Welle formiert sich...`, 3.0);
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
      const m1 = G.monsters.spawn('ghoul', px + 14, pz + 11, { rank: 'normal' });
      const m2 = G.monsters.spawn('ghoul', px + 12, pz + 7, { rank: 'normal' });
      const m3 = G.monsters.spawn('archer', px + 16, pz + 6, { rank: 'normal' });

      for (const m of [m1, m2, m3]) {
        if (m) {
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
        const alive = enemies.filter((m) => m.alive).length;
        if (alive === 0) {
          this.resolveActiveCrisis();
        }
      },
    };

    this._showBanner();
    G.audio?.play?.('world_thunder');
    G.ui?.toast?.('HILFERUF: Handelskarawane in den Wendelauen überfallen! Rette den Lastenesel und sichere die Vorräte!', 5.5);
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
      const g1 = G.monsters.spawn('ghoulCharred', px + 11, pz + 4, { rank: 'normal' });
      const g2 = G.monsters.spawn('ghoul', px + 9, pz - 2, { rank: 'normal' });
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
    G.ui?.toast?.('KRISEN-ALARM: Glut-Sporen breiten sich in den Wendelauen aus! Zerstöre die Sporenknollen!', 5.5);
  }

  _showBanner() {
    if (!this.bannerEl || !this.activeCrisis) return;
    this.bannerEl.classList.add('active');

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
    if (!this.bannerEl || !this.activeCrisis) return;
    const titleEl = document.getElementById('crisis-title');
    const locEl = document.getElementById('crisis-location');
    const objEl = document.getElementById('crisis-objective');
    const timerEl = document.getElementById('crisis-timer');

    if (titleEl) titleEl.textContent = this.activeCrisis.name;
    if (locEl) {
      locEl.innerHTML = `📍 <b>Ort:</b> ${this.activeCrisis.locationName || 'Die Wendelauen (außerhalb der Burg)'} · <span style="color:#ffd87a;">(Siehe rotes Warnsignal auf Minimap)</span>`;
    }
    if (objEl) {
      if (this.activeCrisis.isWaveEvent) {
        const curWave = this.activeCrisis.currentWave || 1;
        const totalWaves = this.activeCrisis.totalWaves || 3;
        const aliveCount = this.activeCrisis.waveEnemies?.filter((e) => e.alive && e.hp > 0 && G.monsters?.list?.includes(e))?.length || 0;
        const totalWaveMonsters = this.activeCrisis.waveTotal || Math.max(aliveCount, 1);
        const defeatedCount = Math.max(0, totalWaveMonsters - aliveCount);

        if (this.activeCrisis.waveIntermission > 0) {
          objEl.innerHTML = `<span style="color:#55ffaa; font-weight:700;">Welle ${curWave} abgewehrt!</span> · Nächste Welle formiert sich in ${Math.ceil(this.activeCrisis.waveIntermission)}s...`;
        } else {
          objEl.innerHTML = `<span style="color:#ffaa44; font-weight:700;">Welle ${curWave} / ${totalWaves}</span> · Feinde besiegt: <b style="color:#ffffff;">${defeatedCount} / ${totalWaveMonsters}</b> (Noch <b style="color:#ff6644;">${aliveCount}</b> übrig)`;
        }
      } else {
        const remaining = this.activeCrisis.enemies?.filter((e) => e.alive || e.visible !== false)?.length || 0;
        objEl.textContent = `Feinde / Ziele übrig: ${remaining} / ${this.activeCrisis.totalEnemies || 3}`;
      }
    }
    if (timerEl) {
      const secs = Math.max(0, Math.round(this.activeCrisis.duration));
      timerEl.textContent = `Verbleibende Zeit: ${secs}s`;
    }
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
      G.events?.emit?.('xp:gained', { amount: rew.xp });
    }

    G.audio?.play?.('player_levelup');
    G.fx?.burst?.('magic', G.player?.pos?.x || 0, 1.2, G.player?.pos?.z || 0, { count: 35, scale: 1.6 });

    const parts = [];
    if (rew.wood) parts.push(`+${rew.wood} Holz`);
    if (rew.stone) parts.push(`+${rew.stone} Stein`);
    if (rew.iron) parts.push(`+${rew.iron} Eisen`);
    if (rew.essence) parts.push(`+${rew.essence} Natur-Essenz`);
    if (rew.gold) parts.push(`+${rew.gold} Gold`);
    if (rew.xp) parts.push(`+${rew.xp} XP`);

    G.ui?.toast?.(`Krise erfolgreich abgewehrt! Beute: ${parts.join(' · ')}`, 6.0);
    this._showVictoryModal(c, rew);
    G.ui?.banner?.('Angriff abgewehrt!', 'Hallstein ist in Sicherheit');
    this.crisisCount++;
    this.timer = this.checkInterval; // reset cooldown so player has breathing room
  }

  failActiveCrisis() {
    if (!this.activeCrisis) return;
    const c = this.activeCrisis;
    this.activeCrisis = null;
    this._hideVictoryModal();
    if (c.cleanups) {
      for (const fn of c.cleanups) { try { fn(); } catch (e) {} }
      c.cleanups = null;
    }
    if (this.bannerEl) this.bannerEl.classList.remove('active');
    if (G.ui?.map?.removeMarker) G.ui.map.removeMarker('crisis:active');
    if (c.group && c.group.parent) c.group.parent.remove(c.group);

    G.audio?.play?.('player_death');
    G.ui?.toast?.(`Krise fehlgeschlagen: Die Glutbrut hat Beute geraubt!`, 4.0);
    this.timer = this.checkInterval;
  }

  clearCrisis(silent = true) {
    if (!this.activeCrisis) return;
    this._hideVictoryModal();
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
