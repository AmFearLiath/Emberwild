/**
 * src/quests/provinceQuests.js
 * 
 * Emberwild Provincial Quest Manager & Expedition Lead Dialog.
 * Provides dynamically generated and tracked quests for each explorable province:
 * - Managed by Hauptmann Varek at the Forward Outpost / Timber Camp.
 * - Objectives: Provincial Monster Cleansing, Lost Supplies recovery, Elite Champion Bounty.
 * - Direct integration with G.progression (XP), G.settlement (Building Resources), G.character (Gold).
 * - Persisted state inside G.character.provinceQuests[province.id].
 */

import { G } from '../core/G.js';
import { gainsOf } from '../ui/herald.js';
import { el, loadCSS } from '../ui/dom.js';

/**
 * Deterministically generates or returns the unique outpost commander profile for a given province.
 */
export function getProvinceCommander(province) {
  if (!province) {
    return { id: 'cmd_default', name: 'Hauptmann Varek', fullName: 'Hauptmann Varek', title: 'Expeditionsleiter & Kommandant', avatar: '🛡️', rigId: 'varek' };
  }
  if (province.commander) return province.commander;
  if (G.world?.current?.built?.commander && (G.playerZone?.id === province.id || G.character?.playerZone?.id === province.id)) {
    return G.world.current.built.commander;
  }

  const id = Number(province.id) || 1;
  const biome = province.biome || 'default';
  let s = (id * 9301 + 49297) % 233280;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };

  let titles, firstNames, lastNames, rigs, avatar;
  if (biome === 'cinder_tundra' || biome === 'frost_peaks' || biome === 'iron_taiga') {
    titles = ['Wachtmeisterin', 'Hauptmann', 'Grenzjäger', 'Kerkermeister', 'Kommandant'];
    firstNames = ['Astrid', 'Torben', 'Sigurd', 'Freja', 'Varek', 'Bjorn', 'Helga', 'Einar'];
    lastNames = ['Eisenschwur', 'Frostwacht', 'Sturmbringer', 'Kaltwind', 'Winterfels', 'Gletscherbrand'];
    rigs = ['varek', 'bram', 'garrick', 'torin'];
    avatar = '🛡️';
  } else if (biome === 'dark_forest' || biome === 'ember_woods' || biome === 'whispering_groves') {
    titles = ['Waldläuferin', 'Waldmeister', 'Späherin', 'Hüterin', 'Hauptmann'];
    firstNames = ['Lyra', 'Sylvi', 'Kaelen', 'Rowan', 'Theron', 'Elira', 'Fendrel', 'Morwen'];
    lastNames = ['Dunkelhain', 'Moosläufer', 'Schattental', 'Eichenherz', 'Grünwald', 'Astensang'];
    rigs = ['lyra', 'senna', 'theron', 'kaelen'];
    avatar = '🏹';
  } else if (biome === 'barren_crags' || biome === 'scorched_wastes') {
    titles = ['Erzmeister', 'Kommandant', 'Steinbrecher', 'Pionier', 'Hauptmann'];
    firstNames = ['Brom', 'Durgan', 'Vael', 'Korbin', 'Garrick', 'Durnham', 'Branka'];
    lastNames = ['Felsenspalter', 'Eisenschlag', 'Glutbart', 'Steinschild', 'Aschborn', 'Tiefenblick'];
    rigs = ['boran', 'voran', 'garrick', 'torin'];
    avatar = '⛏️';
  } else {
    // Plains, Steppes, Fens, Coasts
    titles = ['Feldwebel', 'Vorposten-Leiterin', 'Hauptmann', 'Grenz-Marschall', 'Landvogt'];
    firstNames = ['Alden', 'Mara', 'Cedric', 'Evelyn', 'Darius', 'Gareth', 'Lorina', 'Corbin'];
    lastNames = ['Dunkelfeld', 'Grauwind', 'Nebelufer', 'Schilfwacht', 'Dornenpfad', 'Kornwacht'];
    rigs = ['aldric', 'gerwin', 'bram', 'varek'];
    avatar = '📜';
  }

  const title = titles[Math.floor(rnd() * titles.length)];
  const firstName = firstNames[Math.floor(rnd() * firstNames.length)];
  const lastName = lastNames[Math.floor(rnd() * lastNames.length)];
  const fullName = `${title} ${firstName} ${lastName}`;
  const shortName = `${title} ${firstName}`;
  const rigId = rigs[Math.floor(rnd() * rigs.length)];

  const commander = {
    id: `commander_p${id}`,
    title: `${title} · ${province.fullName || province.name || 'Provinz'}`,
    name: shortName,
    fullName,
    rank: title,
    rigId,
    avatar
  };
  province.commander = commander;
  return commander;
}

export const PROVINCE_QUEST_DEFS = [
  {
    id: 'quarry_cleansing',
    title: 'Säuberung der Ausgrabungen',
    icon: '⚔️',
    desc: 'Befreit die Wege und Steinbrüche der Provinz von 8 feindlichen Kreaturen oder Untoten.',
    type: 'kill',
    target: 8,
    rewards: {
      gold: 120,
      xp: 250,
      settlement: { wood: 30, stone: 30 }
    }
  },
  {
    id: 'lost_supplies',
    title: 'Verlorene Vorratskiste',
    icon: '📦',
    desc: 'Ein Vorratswagen der Pioniere wurde überrannt. Sucht das verfallene Gehöft im Südwesten und bergt die Kiste.',
    type: 'scavenge',
    target: 1,
    rewards: {
      gold: 150,
      xp: 300,
      settlement: { food: 40, iron: 15 }
    }
  },
  {
    id: 'ruins_champion',
    title: 'Kopfgeld: Verderbter Champion',
    icon: '💀',
    desc: 'Ein verderbter Champion streift mit seinem Gefolge durch die Provinz. Folgt der Markierung und vernichtet ihn!',
    type: 'champion',
    target: 1,
    rewards: {
      gold: 250,
      xp: 500,
      settlement: { essence: 25, iron: 20 }
    }
  }
];

export class ProvinceQuestManager {
  constructor() {
    this.overlayEl = null;
    this.currentProvince = null;
    this.isOpen = false;
    this._listenersAttached = false;
  }

  init() {
    loadCSS('province-quests-css', './src/ui/styles/provinceQuests.css?v=56');
    this._buildDOM();
    this._attachEventListeners();
  }

  /** Ensure quest state for a province exists in character save data. */
  getProvinceQuestState(provinceId) {
    const c = G.character || (G.character = {});
    if (!c.provinceQuests) c.provinceQuests = {};
    if (!c.provinceQuests[provinceId]) {
      c.provinceQuests[provinceId] = {
        quarry_cleansing: { state: 'available', progress: 0 },
        lost_supplies: { state: 'available', progress: 0 },
        ruins_champion: { state: 'available', progress: 0 }
      };
    }
    return c.provinceQuests[provinceId];
  }

  _attachEventListeners() {
    if (this._listenersAttached) return;
    this._listenersAttached = true;

    // Track monster kills in provincial zones
    G.events?.on?.('monster:killed', (e) => {
      if (G.world?.id !== 'province') return;
      const province = G.playerZone || G.character?.playerZone;
      if (!province) return;

      const pState = this.getProvinceQuestState(province.id);
      let changed = false;

      // 1. Regular kill quest
      const qKill = pState.quarry_cleansing;
      if (qKill && qKill.state === 'active' && qKill.progress < 8) {
        qKill.progress++;
        changed = true;
        const cmd = getProvinceCommander(province);
        if (qKill.progress >= 8) {
          qKill.state = 'completed';
          G.audio?.play?.('loot_drop_rare');
          G.ui?.notify?.({ kind: 'quest', kicker: G.t('herald.goal'), title: 'Säuberung der Ausgrabungen', text: `Kehrt zu ${cmd.name} zurück.` });
        } else {
          G.ui?.toast?.(`Säuberung: ${qKill.progress} / 8 Kreaturen bezwungen`, 2.0);
        }
      }

      // 2. Champion kill quest
      const m = e.monster;
      const isEliteOrBoss = m?.rank === 'champion' || m?.rank === 'elite' || m?.rank === 'boss' || e.isChampion || e.isElite;
      const qChamp = pState.ruins_champion;
      if (qChamp && qChamp.state === 'active' && qChamp.progress < 1 && isEliteOrBoss) {
        qChamp.progress = 1;
        qChamp.state = 'completed';
        changed = true;
        const cmd = getProvinceCommander(province);
        G.audio?.play?.('loot_drop_legendary');
        G.ui?.notify?.({ kind: 'quest', kicker: G.t('herald.goal'), title: 'Verderbter Champion besiegt', text: `Meldet euch bei ${cmd.name}.` });
      }

      // 3. Repeatable Patrol Quest (unlocked when all 3 main quests are turned in)
      const qPatrol = pState.patrol;
      if (qPatrol && qPatrol.state === 'active' && qPatrol.progress < 10) {
        qPatrol.progress++;
        changed = true;
        const cmd = getProvinceCommander(province);
        if (qPatrol.progress >= 10) {
          qPatrol.state = 'completed';
          G.audio?.play?.('loot_drop_rare');
          G.ui?.notify?.({ kind: 'quest', kicker: G.t('herald.goal'), title: 'Grenzland-Patrouille', text: `Meldet euch bei ${cmd.name}.` });
        } else {
          G.ui?.toast?.(`Patrouille: ${qPatrol.progress} / 10 Kreaturen bezwungen`, 1.8);
        }
      }

      if (changed) {
        G.save?.write?.('character');
        if (G.quests?.markers) G.quests.markers.dirty = true;
        G.events?.emit?.('quest:updated');
        if (this.isOpen) this.render();
      }
    });

    // Track chest opening / lost supplies
    G.events?.on?.('province:chest_recovered', () => {
      if (G.world?.id !== 'province') return;
      const province = G.playerZone || G.character?.playerZone;
      if (!province) return;

      const pState = this.getProvinceQuestState(province.id);
      const qSupplies = pState.lost_supplies;
      if (qSupplies && (qSupplies.state === 'active' || qSupplies.state === 'available') && qSupplies.progress < 1) {
        qSupplies.progress = 1;
        qSupplies.state = 'completed';
        G.save?.write?.('character');
        if (G.quests?.markers) G.quests.markers.dirty = true;
        G.events?.emit?.('quest:updated');
        G.audio?.play?.('loot_drop_rare');
        const cmd = getProvinceCommander(province);
        G.ui?.notify?.({ kind: 'quest', kicker: G.t('herald.goal'), title: 'Vorräte der Expedition geborgen', text: `Meldet euch bei ${cmd.name}.` });
        if (this.isOpen) this.render();
      }
    });

    // Update markers when entering provincial zone
    G.events?.on?.('area:enter', ({ id }) => {
      if (id === 'province' && G.quests?.markers) {
        G.quests.markers.dirty = true;
        G.events?.emit?.('quest:updated');
      }
      if (id === 'province') setTimeout(() => this._ensureChampion(), 1500);
    });
    // Kopfgeld angenommen: der Champion muss auch dastehen
    G.events?.on?.('quest:updated', () => setTimeout(() => this._ensureChampion(), 300));
  }

  /** Lebender Champion (oder Elite/Boss) im Gebiet, sonst null. */
  _livingChampion() {
    return (G.monsters?.list || []).find((m) => m.alive && m.faction !== 'ally'
      && (m.rank === 'champion' || m.rank === 'elite' || m.rank === 'boss')) || null;
  }

  /** Wo der Champion steht bzw. erscheint: sein Platz in der Provinz, sonst die Ruinen. */
  _champSpot() {
    const poi = G.world?.current?.built?.poiSpots;
    return poi?.champ || poi?.ruins || { x: -6, z: -48 };
  }

  /**
   * Bei aktivem Kopfgeld steht immer ein Champion in der Provinz. Er erscheint nur in gefährlichen Provinzen von
   * selbst (spawns.js) und kann vor dem Annehmen schon gefallen sein; dann ruft das Kopfgeld einen neuen.
   */
  _ensureChampion() {
    if (G.world?.id !== 'province' || G.state !== 'playing') return;
    const prov = G.playerZone || G.character?.playerZone;
    const M = G.monsters;
    if (!prov || !M?.spawnElitePack) return;
    const q = this.getProvinceQuestState(prov.id).ruins_champion;
    if (!q || q.state !== 'active' || this._livingChampion()) return;
    const s = this._champSpot();
    const p = G.nav?.nearestWalkable?.(s.x, s.z, 0.8, 10) || s;
    try {
      M.spawnElitePack(p.x, p.z, { rank: 'champion', family: 'skeletons', level: Math.max(2, (prov.dangerLevel || 1) * 2 + 1) });
    } catch (e) { console.warn('[provinceQuests] champion', e); }
    if (G.quests?.markers) G.quests.markers.dirty = true;
  }

  /**
   * Return active & available quest targets for Minimap, full map, and in-world chevrons/beacons.
   */
  targets() {
    const out = [];
    if (G.world?.id !== 'province') return out;
    const province = G.playerZone || G.character?.playerZone;
    if (!province) return out;

    const pState = this.getProvinceQuestState(province.id);
    const poi = G.world?.current?.built?.poiSpots;
    const cmd = getProvinceCommander(province);

    const cmdPos = poi?.commanderSpot || poi?.camp || { x: -36, z: 14 };
    const quarryPos = poi?.mine || { x: 42, z: -22 };
    const farmPos = poi?.farm || { x: -27, z: -30 };
    const ruinsPos = poi?.ruins || { x: -6, z: -48 };

    let focusChosen = false;

    // 1. Any quest ready to claim -> point to Commander with top priority!
    const anyClaimable = Object.values(pState).some(q => q.state === 'completed');
    if (anyClaimable) {
      out.push({
        questId: 'prov_cmd_turnin',
        x: cmdPos.x,
        z: cmdPos.z,
        r: 3.5,
        label: `${cmd.name} (Belohnung fordern!)`,
        kind: 'npc',
        focus: true
      });
      focusChosen = true;
    }

    // 2. Active Quest 1: Säuberung der Ausgrabungen (Quarry / Monster)
    const qKill = pState.quarry_cleansing;
    if (qKill && qKill.state === 'active') {
      out.push({
        questId: 'prov_quarry_cleansing',
        x: quarryPos.x,
        z: quarryPos.z,
        r: 14,
        label: `Säuberung der Ausgrabungen (${qKill.progress}/8)`,
        kind: 'danger',
        focus: !focusChosen
      });
      if (!focusChosen) focusChosen = true;
    }

    // 3. Active Quest 2: Verlorene Vorratskiste (Ruined Farmstead)
    const qSupplies = pState.lost_supplies;
    if (qSupplies && (qSupplies.state === 'active' || (qSupplies.state === 'available' && !focusChosen))) {
      out.push({
        questId: 'prov_lost_supplies',
        x: farmPos.x,
        z: farmPos.z,
        r: 6,
        label: 'Verlorene Vorratskiste bergen',
        kind: 'quest',
        focus: !focusChosen
      });
      if (!focusChosen) focusChosen = true;
    }

    // 4. Active Quest 3: Kopfgeld Champion (North Chapel Ruins / Clearing)
    const qChamp = pState.ruins_champion;
    if (qChamp && qChamp.state === 'active') {
      // Marker auf den Champion selbst (er wandert), sonst auf seinen Platz
      const ch = this._livingChampion();
      const at = ch ? { x: ch.pos.x, z: ch.pos.z } : this._champSpot();
      out.push({
        questId: 'prov_ruins_champion',
        x: at.x,
        z: at.z,
        r: ch ? 4 : 12,
        label: 'Kopfgeld: Verderbter Champion',
        kind: 'danger',
        focus: !focusChosen
      });
      if (!focusChosen) focusChosen = true;
    }

    // 5. If not all turned in and no active quests, point to Commander to accept quests
    const allTurnedIn = PROVINCE_QUEST_DEFS.every(def => pState[def.id]?.state === 'turned_in');
    const allAvailable = Object.values(pState).every(q => !q || q.state === 'available');
    if (allAvailable && !allTurnedIn && !focusChosen) {
      out.push({
        questId: 'prov_cmd_offer',
        x: cmdPos.x,
        z: cmdPos.z,
        r: 3.5,
        label: `${cmd.name} (Provinz-Aufträge)`,
        kind: 'npc',
        focus: true
      });
    }

    return out;
  }

  /**
   * Return active quest summary rows for the HUD Quest Tracker under the minimap.
   */
  getActiveRows() {
    const rows = [];
    if (G.world?.id !== 'province') return rows;
    const province = G.playerZone || G.character?.playerZone;
    if (!province) return rows;

    const pState = this.getProvinceQuestState(province.id);
    const p = G.player;
    const poi = G.world?.current?.built?.poiSpots;
    const cmd = getProvinceCommander(province);

    const cmdPos = poi?.commanderSpot || poi?.camp || { x: -36, z: 14 };
    const quarryPos = poi?.mine || { x: 42, z: -22 };
    const farmPos = poi?.farm || { x: -27, z: -30 };

    for (const def of PROVINCE_QUEST_DEFS) {
      const q = pState[def.id];
      if (!q || (q.state !== 'active' && q.state !== 'completed')) continue;

      let targetPos = null;
      if (q.state === 'completed') {
        targetPos = cmdPos;
      } else if (def.id === 'quarry_cleansing') {
        targetPos = quarryPos;
      } else if (def.id === 'lost_supplies') {
        targetPos = farmPos;
      } else if (def.id === 'ruins_champion') {
        const ch = this._livingChampion();
        targetPos = ch ? { x: ch.pos.x, z: ch.pos.z } : this._champSpot();
      }

      const dist = (targetPos && p) ? Math.round(Math.hypot(targetPos.x - p.pos.x, targetPos.z - p.pos.z)) : null;
      const countText = q.state === 'completed' ? 'Abgabebereit' : `${q.progress}/${def.target}`;

      rows.push({
        id: `prov:${def.id}`,
        title: `${def.icon} ${def.title}`,
        text: q.state === 'completed' ? `Belohnung bei ${cmd.name} abholen` : def.desc,
        n: countText,
        d: dist != null && dist > 4 ? `${dist} m` : '',
        focus: q.state === 'completed' || rows.length === 0,
        flash: false
      });
    }

    // Check if all primary provincial expedition quests are complete
    const allTurnedIn = PROVINCE_QUEST_DEFS.every(def => pState[def.id]?.state === 'turned_in');
    if (allTurnedIn) {
      const qPatrol = pState.patrol;
      if (qPatrol && (qPatrol.state === 'active' || qPatrol.state === 'completed')) {
        const dist = (qPatrol.state === 'completed' && p) ? Math.round(Math.hypot(cmdPos.x - p.pos.x, cmdPos.z - p.pos.z)) : null;
        rows.push({
          id: 'prov:patrol',
          title: '⚔️ Grenzland-Patrouille',
          text: qPatrol.state === 'completed' ? `Belohnung bei ${cmd.name} abholen` : 'Bezwingt Bestien & Monster im Umland',
          n: qPatrol.state === 'completed' ? 'Abgabebereit' : `${qPatrol.progress}/10`,
          d: dist != null && dist > 4 ? `${dist} m` : '',
          focus: true,
          flash: qPatrol.state === 'completed'
        });
      } else {
        rows.push({
          id: 'prov:all_done',
          title: '🏆 Provinz vollständig gesichert',
          text: `Alle Vorposten-Aufträge für ${province.fullName || province.name} erfüllt!`,
          n: '3/3 ✓',
          d: '',
          focus: false,
          flash: false
        });
      }
      return rows;
    }

    // If no active quests and not all turned in, show an onboarding prompt for the Commander
    if (!rows.length) {
      const dist = p ? Math.round(Math.hypot(cmdPos.x - p.pos.x, cmdPos.z - p.pos.z)) : null;
      rows.push({
        id: 'prov:cmd_hint',
        title: '🛡️ Provinz-Expedition',
        text: `Sprecht mit ${cmd.name} am Expeditionslager`,
        n: '',
        d: dist != null && dist > 4 ? `${dist} m` : '',
        focus: true,
        flash: false
      });
    }

    return rows;
  }

  _buildDOM() {
    if (this.overlayEl) return;
    this.overlayEl = el('div', { id: 'province-quest-overlay', class: 'hidden' });

    this.windowEl = el('div', { class: 'pq-window' });
    this.overlayEl.appendChild(this.windowEl);

    // Close on backdrop click
    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) this.close();
    });

    // Close on ESC
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    const uiRoot = document.getElementById('ui') || document.body;
    uiRoot.appendChild(this.overlayEl);
  }

  open(province = null) {
    this.currentProvince = province || G.playerZone || G.character?.playerZone || {
      id: 1,
      fullName: 'Grenzlande von Ardun',
      stateName: 'Brannmark'
    };
    this.isOpen = true;
    this.overlayEl.classList.remove('hidden');
    G.audio?.play?.('ui_panel_open');
    this.render();
  }

  close() {
    this.isOpen = false;
    this.overlayEl.classList.add('hidden');
    G.audio?.play?.('ui_panel_close');
  }

  render() {
    if (!this.windowEl) return;
    const prov = this.currentProvince;
    const pState = this.getProvinceQuestState(prov.id);
    const allTurnedIn = PROVINCE_QUEST_DEFS.every(def => pState[def.id]?.state === 'turned_in');

    const greetingText = allTurnedIn
      ? '„Hervorragende Arbeit, Wanderer! Dank Eures heroischen Einsatzes ist dieser Vorposten sicher und unsere Pioniere können ungestört Ressourcen abbauen. Solltet Ihr weitere Herausforderungen suchen, erkundet den verfallenen Minenstollen im Osten oder brecht zu einer Grenzland-Patrouille auf!“'
      : '„Seid gegrüßt, Wanderer der Auen. Unsere Pioniere versuchen diese Provinz für das Reich und unsere Siedlung urbar zu machen, doch das Umland wimmelt von Bestien und alten Schrecken. Helft uns, diese Lande zu sichern!“';

    const victoryBannerHtml = allTurnedIn ? `
      <div class="pq-victory-banner">
        <div class="pq-vb-icon">🏆</div>
        <div class="pq-vb-info">
          <div class="pq-vb-title">Provinz vollständig gesichert (3/3)</div>
          <div class="pq-vb-desc">Alle Expeditions-Ziele wurden erreicht. Das Holzfällerlager und die Steinbrüche arbeiten auf Hochtouren.</div>
        </div>
      </div>
    ` : '';

    const cmd = getProvinceCommander(prov);

    this.windowEl.innerHTML = `
      <div class="pq-header">
        <div class="pq-npc-identity">
          <div class="pq-npc-avatar">${cmd.avatar || '🛡️'}</div>
          <div class="pq-title-box">
            <div class="pq-npc-name">${cmd.fullName || cmd.name}</div>
            <div class="pq-npc-title">${cmd.title || 'Vorposten-Kommandant'} (${prov.stateName || 'Ardun'})</div>
          </div>
        </div>
        <button class="pq-close-btn" id="pq-btn-close">&times;</button>
      </div>

      ${victoryBannerHtml}

      <div class="pq-greeting">
        ${greetingText}
      </div>

      <div class="pq-body" id="pq-quest-container"></div>
    `;

    this.windowEl.querySelector('#pq-btn-close')?.addEventListener('click', () => this.close());
    const container = this.windowEl.querySelector('#pq-quest-container');

    if (allTurnedIn) {
      // Repeatable patrol card first
      const patrolCard = this._createPatrolCard(pState.patrol || { state: 'idle', progress: 0 }, prov.id);
      container.appendChild(patrolCard);
    }

    for (const def of PROVINCE_QUEST_DEFS) {
      const qData = pState[def.id] || { state: 'available', progress: 0 };
      const card = this._createQuestCard(def, qData, prov.id);
      container.appendChild(card);
    }
  }

  _createPatrolCard(pData, provId) {
    const card = el('div', { class: `pq-quest-card ${pData.state === 'completed' ? 'completed' : ''}` });

    let badgeClass = 'ready';
    let badgeText = 'Wiederholbar';
    let actionBtnText = 'Patrouille starten';
    let actionClass = '';
    let btnDisabled = false;

    if (pData.state === 'active') {
      badgeClass = 'active';
      badgeText = 'Aktiv';
      actionBtnText = 'In Arbeit…';
      btnDisabled = true;
    } else if (pData.state === 'completed') {
      badgeClass = 'done';
      badgeText = 'Bereit zur Abgabe!';
      actionBtnText = 'Belohnung fordern';
      actionClass = 'claim';
      btnDisabled = false;
    }

    const progressPct = Math.min(100, Math.round(((pData.progress || 0) / 10) * 100));

    card.innerHTML = `
      <div class="pq-qc-top">
        <div class="pq-qc-title">⚔️ Grenzland-Patrouille</div>
        <span class="pq-qc-badge ${badgeClass}">${badgeText}</span>
      </div>
      <div class="pq-qc-desc">Haltet das Umland des Außenpostens sauber von Monstern und Raubtieren (beliebig oft wiederholbar).</div>
      <div class="pq-qc-progress-bar">
        <span>Fortschritt: ${pData.progress || 0} / 10</span>
        <span>${progressPct}%</span>
      </div>
      <div class="pq-qc-bottom">
        <div class="pq-qc-rewards">
          <span class="pq-reward-pill">🪙 120 Gold</span>
          <span class="pq-reward-pill">✨ 250 XP</span>
          <span class="pq-reward-pill">🪵 +25 Holz</span>
          <span class="pq-reward-pill">🪨 +25 Stein</span>
        </div>
        <button class="pq-action-btn ${actionClass}" ${btnDisabled ? 'disabled' : ''}>${actionBtnText}</button>
      </div>
    `;

    const actionBtn = card.querySelector('.pq-action-btn');
    if (!btnDisabled && actionBtn) {
      actionBtn.addEventListener('click', () => {
        if (!pData.state || pData.state === 'idle') {
          pData.state = 'active';
          pData.progress = 0;
          G.audio?.play?.('ui_click');
          G.ui?.toast?.('✦ Grenzland-Patrouille begonnen: Bezwingt 10 Kreaturen im Umland!', 3.5);
          G.save?.write?.('character');
          if (G.quests?.markers) G.quests.markers.dirty = true;
          G.events?.emit?.('quest:updated');
          this.render();
        } else if (pData.state === 'completed') {
          pData.state = 'idle';
          pData.progress = 0;
          if (G.character) G.character.gold = (G.character.gold || 0) + 120;
          if (G.progression?.addXp) G.progression.addXp(250, { raw: true, reason: 'patrol' });
          if (G.settlement?.addResources) G.settlement.addResources({ wood: 25, stone: 25 });
          G.audio?.play?.('world_chest_ornate');
          G.fx?.burst?.('gold', G.player?.pos?.x || 0, 1.2, G.player?.pos?.z || 0, { count: 25 });
          G.ui?.toast?.('🏆 Patrouille erfolgreich gemeldet! Belohnungen erhalten.', 4.0);
          G.save?.write?.('character');
          if (G.quests?.markers) G.quests.markers.dirty = true;
          G.events?.emit?.('quest:updated');
          this.render();
        }
      });
    }

    return card;
  }

  _createQuestCard(def, qData, provId) {
    const card = el('div', { class: `pq-quest-card ${qData.state === 'completed' || qData.state === 'turned_in' ? 'completed' : ''}` });

    let badgeClass = 'ready';
    let badgeText = 'Verfügbar';
    let actionBtnText = 'Auftrag annehmen';
    let actionClass = '';
    let btnDisabled = false;

    if (qData.state === 'active') {
      badgeClass = 'active';
      badgeText = 'Aktiv';
      actionBtnText = 'In Arbeit…';
      btnDisabled = true;
    } else if (qData.state === 'completed') {
      badgeClass = 'done';
      badgeText = 'Bereit zur Abgabe!';
      actionBtnText = 'Belohnung fordern';
      actionClass = 'claim';
      btnDisabled = false;
    } else if (qData.state === 'turned_in') {
      badgeClass = 'done';
      badgeText = 'Abgeschlossen';
      actionBtnText = 'Erledigt ✓';
      btnDisabled = true;
    }

    const rw = def.rewards;
    const rewardPillsHtml = `
      <span class="pq-reward-pill">🪙 ${rw.gold} Gold</span>
      <span class="pq-reward-pill">✨ ${rw.xp} XP</span>
      ${rw.settlement.wood ? `<span class="pq-reward-pill">🪵 +${rw.settlement.wood} Holz</span>` : ''}
      ${rw.settlement.stone ? `<span class="pq-reward-pill">🪨 +${rw.settlement.stone} Stein</span>` : ''}
      ${rw.settlement.iron ? `<span class="pq-reward-pill">⛓️ +${rw.settlement.iron} Eisen</span>` : ''}
      ${rw.settlement.food ? `<span class="pq-reward-pill">🍞 +${rw.settlement.food} Vorräte</span>` : ''}
      ${rw.settlement.essence ? `<span class="pq-reward-pill">🔮 +${rw.settlement.essence} Essenz</span>` : ''}
    `;

    const progressPct = Math.min(100, Math.round((qData.progress / def.target) * 100));

    card.innerHTML = `
      <div class="pq-qc-top">
        <div class="pq-qc-title">${def.icon} ${def.title}</div>
        <span class="pq-qc-badge ${badgeClass}">${badgeText}</span>
      </div>
      <div class="pq-qc-desc">${def.desc}</div>
      <div class="pq-qc-progress-bar">
        <span>Fortschritt: ${qData.progress} / ${def.target}</span>
        <span>${progressPct}%</span>
      </div>
      <div class="pq-qc-bottom">
        <div class="pq-qc-rewards">${rewardPillsHtml}</div>
        <button class="pq-action-btn ${actionClass}" ${btnDisabled ? 'disabled' : ''}>${actionBtnText}</button>
      </div>
    `;

    const actionBtn = card.querySelector('.pq-action-btn');
    if (!btnDisabled && actionBtn) {
      actionBtn.addEventListener('click', () => {
        if (qData.state === 'available') {
          qData.state = 'active';
          G.audio?.play?.('ui_click');
          G.ui?.toast?.(`✦ Auftrag angenommen: ${def.title}`, 3.0);
          G.save?.write?.('character');
          if (G.quests?.markers) G.quests.markers.dirty = true;
          G.events?.emit?.('quest:updated');
          this.render();
        } else if (qData.state === 'completed') {
          this.claimQuest(def, qData, provId);
        }
      });
    }

    return card;
  }

  claimQuest(def, qData, provId) {
    qData.state = 'turned_in';
    const rw = def.rewards;

    // 1. Gold
    if (rw.gold && G.character) {
      G.character.gold = (G.character.gold || 0) + rw.gold;
    }

    // 2. XP
    if (rw.xp && G.progression?.addXp) {
      G.progression.addXp(rw.xp, { raw: true, reason: 'quest' });
    }

    // 3. Settlement Resources
    if (rw.settlement && G.settlement?.addResources) {
      G.settlement.addResources(rw.settlement);
    }

    // Sound & Toast & Effects
    G.audio?.play?.('world_chest_ornate');
    G.fx?.burst?.('gold', G.player?.pos?.x || 0, 1.2, G.player?.pos?.z || 0, { count: 30 });
    G.ui?.notify?.({ kind: 'quest', title: def.title, gains: gainsOf({ ...rw, ...(rw.settlement || {}) }) });

    G.save?.write?.('character');
    if (G.quests?.markers) G.quests.markers.dirty = true;
    G.events?.emit?.('quest:updated');
    this.render();
  }
}

// Global instance registered on G
export const provinceQuests = new ProvinceQuestManager();
G.provinceQuests = provinceQuests;

