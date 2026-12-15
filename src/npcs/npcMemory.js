// Episodic Memory & Village Gossip Propagation System for Hallstein Residents (G.npcMemory).
// 100% deterministic / zero-LLM: gives every villager a persistent 28-slot ring buffer of
// personal experiences, player deeds, world events, and hearsay shared by other residents.
import { G } from '../core/G.js';
import { i18n } from '../core/i18n.js';
import { NPC_PERSONALITIES, residentName } from './npcProfiles.js';

const MAX_MEMORIES = 28;

export class NpcMemorySystem {
  constructor() {
    /** @type {Map<string, Array<object>>} npcId -> MemoryEntry[] */
    this.store = new Map();
    this._installed = false;
    this._lastWoundNote = 0;
  }

  init() {
    if (this._installed) return;
    this._installed = true;
    G.npcMemory = this;

    // Savegame integration
    G.save?.addWriter?.((c) => {
      if (!c.npcMinds) c.npcMinds = {};
      c.npcMinds.memory = this.serialize();
    });
    G.events?.on?.('character:loaded', (c) => {
      if (c?.npcMinds?.memory) this.deserialize(c.npcMinds.memory);
      else this.store.clear();
    });

    // Erinnerungen aus dem Spielgeschehen. Texte stehen in npc_lines.memtext (describe), `text` bleibt als
    // deutscher Rückfall für alte Spielstände und die Verwaltung.
    G.events?.on?.('dialogue:open', ({ id } = {}) => {
      if (!id || !this._isResident(id)) return;
      this.remember(id, {
        type: 'talked_player',
        subject: 'player',
        sentiment: 0.35,
        weight: 2,
        tags: ['social', 'player'],
      });
    });

    G.events?.on?.('quest:completed', ({ questId } = {}) => {
      if (!questId) return;
      const def = G.quests?.def?.(questId);
      const quest = G.t?.(`quests.${questId}.title`) || def?.title || questId;
      if (def?.giver && this._isResident(def.giver)) {
        this.remember(def.giver, {
          type: 'quest_heroics', subject: questId, sentiment: 0.85, weight: 6,
          params: { quest, questKey: `quests.${questId}.title` }, tags: ['heroic', 'quest', 'gossip', 'player'],
        });
      }
      this.broadcastTown({
        type: 'quest_heroics',
        subject: questId,
        sentiment: 0.75,
        weight: 5,
        params: { quest, questKey: `quests.${questId}.title` },
        tags: ['heroic', 'quest', 'gossip'],
      }, 0.45);
    });

    G.events?.on?.('settlement:buildingBuilt', ({ buildingId, name, level } = {}) => {
      this.broadcastTown({
        type: 'building_upgraded',
        subject: buildingId || 'building',
        sentiment: 0.7,
        weight: 4,
        params: { building: name || buildingId || '?', level: level || 1 },
        tags: ['settlement', 'craft', 'gossip'],
      }, 0.7);
    });

    // Vorfälle der Siedlung (Gilden-Depesche) und große Krisen des Rates
    G.events?.on?.('settlement:incidentRecorded', (r = {}) => {
      const title = r.incidentName || r.incidentId || '?';
      if (r.success) {
        this.broadcastTown({
          type: 'crisis_defended', subject: r.incidentId || 'incident', sentiment: 0.85, weight: 5,
          params: { title, building: r.buildingName || '' }, tags: ['heroic', 'defense', 'gossip'],
        }, 0.6);
      } else {
        this.broadcastTown({
          type: 'incident_failed', subject: r.incidentId || 'incident', sentiment: -0.6, weight: 4,
          params: { title, building: r.buildingName || '' }, tags: ['defense', 'gossip'],
        }, 0.5);
      }
    });
    G.events?.on?.('settlement:majorCrisis:resolved', ({ crisis, success } = {}) => {
      if (!crisis || success === false) return;
      const title = (crisis.nameKey && G.t?.(crisis.nameKey)) || crisis.name || crisis.id || '?';
      this.broadcastTown({
        type: 'crisis_defended', subject: crisis.id || 'crisis', sentiment: 0.9, weight: 6,
        params: { title, titleKey: crisis.nameKey || '' }, tags: ['heroic', 'defense', 'gossip'],
      }, 0.8);
    });

    G.events?.on?.('settlement:masterpieceCompleted', ({ workerId, buildingId } = {}) => {
      const building = G.npcs?.TOWN_POIS?.[`plot_${buildingId}`]?.label || buildingId || '?';
      if (workerId && this._isResident(workerId)) {
        this.remember(workerId, { type: 'masterpiece', subject: buildingId, sentiment: 0.95, weight: 7, params: { building }, tags: ['craft', 'gossip'] });
      }
      this.broadcastTown({ type: 'masterpiece', subject: buildingId || 'masterpiece', sentiment: 0.8, weight: 5, params: { building }, tags: ['craft', 'gossip'] }, 0.6);
    });

    G.events?.on?.('boss:defeated', ({ id, boss } = {}) => {
      const name = boss?.name || boss?.def?.name || id || '?';
      this.broadcastTown({
        type: 'boss_defeated', subject: id || 'boss', sentiment: 0.85, weight: 6,
        params: { boss: name }, tags: ['heroic', 'gossip', 'player'],
      }, 0.5);
    });

    G.events?.on?.('player:levelup', ({ level } = {}) => {
      if (!level || level % 5) return;   // nur runde Stufen sind Gesprächsstoff
      this.broadcastTown({ type: 'player_levelup', subject: 'level', sentiment: 0.4, weight: 3, params: { level }, tags: ['player'] }, 0.35);
    });

    G.events?.on?.('weather:changed', ({ mode } = {}) => {
      if (mode === 'rain' || mode === 'storm') {
        this.broadcastTown({
          type: 'weather_event',
          subject: mode,
          sentiment: -0.2,
          weight: mode === 'storm' ? 3 : 2,
          params: { weather: mode },
          tags: ['weather'],
        }, 0.65);
      }
    });
  }

  /** Bewohner mit Gedächtnis: Figuren der Dorf-KI oder mit Persönlichkeitsprofil. */
  _isResident(id) {
    return !!(G.npcs?.get?.(id)?.ai || NPC_PERSONALITIES[id]);
  }

  /** Erinnerung als Satz in der aktiven Sprache. core: ohne „X erzählte mir“. */
  describe(m, { core = false, locale = null } = {}) {
    if (!m) return '';
    const tr = (key) => (locale ? i18n._resolve(locale, key) ?? i18n.t(key) : i18n.t(key));
    const tpl = (k) => { const v = tr(`npc_lines.memtext.${k}`); return typeof v === 'string' ? v : null; };
    const fill = (s, p) => s.replace(/\{(\w+)\}/g, (x, k) => {
      const key = p[`${k}Key`];
      if (key) { const v = tr(key); if (typeof v === 'string') return v; }
      return p[k] != null && p[k] !== '' ? String(p[k]) : x;
    });
    const params = { ...(m.params || {}) };
    if (params.weather) {
      const names = tr('npc_lines.memtext.weather_names');
      if (names && names[params.weather]) params.weather = names[params.weather];
    }
    const t = tpl(m.type === 'received_gift' && params.loved ? 'received_gift_loved' : m.type);
    const base = t && (m.params || !m.text) ? fill(t, params) : String(m.text || '').replace(/^[^:]{1,40} erzählte mir:\s*/, '');
    if (core || !m.hearsay || !m.sourceNpc) return base;
    const h = tpl('hearsay');
    const source = residentName(m.sourceNpc);
    return h ? fill(h, { source, text: base }) : base;
  }

  /** Deutscher Text einer Erinnerung (für alte Lesestellen und die Verwaltung). */
  _germanText(m) {
    return m?.params || !m?.text ? this.describe({ ...m, hearsay: false }, { core: true, locale: 'de' }) : m.text;
  }

  /** Record a memory for a specific NPC (merges identical recent type+subject to avoid spam). */
  remember(npcId, entry) {
    if (!npcId || !entry) return null;
    let list = this.store.get(npcId);
    if (!list) { list = []; this.store.set(npcId, list); }

    const day = G.clock?.day || 1;
    const phase = G.clock?.currentPhase?.id || 'morning';
    const key = `${entry.type}:${entry.subject || ''}:${entry.hearsay ? 'h' : 'd'}`;

    const existing = list.find((m) => m.key === key && (day - m.day) <= 1);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.day = day;
      existing.phase = phase;
      existing.weight = Math.min(10, Math.max(existing.weight, entry.weight || 2) + 0.5);
      if (entry.params) existing.params = { ...entry.params };
      existing.text = entry.text || this._germanText(existing) || existing.text;
      return existing;
    }

    const mem = {
      key,
      type: entry.type || 'note',
      subject: entry.subject || '',
      day,
      phase,
      weight: entry.weight ?? 2,
      sentiment: entry.sentiment ?? 0,
      text: entry.text || '',
      params: entry.params ? { ...entry.params } : undefined,
      tags: Array.isArray(entry.tags) ? entry.tags.slice(0, 5) : [],
      hearsay: !!entry.hearsay,
      sourceNpc: entry.sourceNpc || null,
      count: 1,
    };
    if (!mem.text) mem.text = this._germanText(mem);

    list.unshift(mem);
    if (list.length > MAX_MEMORIES) {
      // Evict lowest-priority older memory
      let dropIdx = list.length - 1;
      let lowestScore = Infinity;
      for (let i = 6; i < list.length; i++) {
        const age = Math.max(0, day - (list[i].day || 1));
        const score = (list[i].weight || 1) - age * 0.45;
        if (score < lowestScore) { lowestScore = score; dropIdx = i; }
      }
      list.splice(dropIdx, 1);
    }
    return mem;
  }

  /** Broadcast an event memory to a fraction of currently spawned Hallstein residents. */
  broadcastTown(entry, coverage = 0.65) {
    for (const id of this.residentIds()) {
      if (Math.random() <= coverage) this.remember(id, entry);
    }
  }

  /** Alle Bewohner von Hallstein, auch wenn der Held gerade nicht in der Stadt ist (dann ist G.npcs.list leer). */
  residentIds() {
    const ids = new Set(Object.keys(NPC_PERSONALITIES));
    for (const n of G.npcs?.list || []) if (n?.ai) ids.add(n.id);
    return [...ids];
  }

  /** Get all memories of an NPC (newest / most salient first). */
  getAll(npcId) {
    return this.store.get(npcId) || [];
  }

  /** Return the most salient recent memory matching optional tag/type filters. */
  getTop(npcId, { tag = null, type = null, maxAgeDays = 6 } = {}) {
    const list = this.store.get(npcId);
    if (!list || !list.length) return null;
    const day = G.clock?.day || 1;
    let best = null;
    let bestScore = -Infinity;
    for (const m of list) {
      const age = Math.max(0, day - (m.day || 1));
      if (age > maxAgeDays) continue;
      if (tag && !(m.tags || []).includes(tag)) continue;
      if (type && m.type !== type) continue;
      const score = (m.weight || 1) * 2.0 - age * 0.8 + (m.hearsay ? -0.4 : 0.4);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  /** Check whether an NPC remembers a specific memory type within `maxAgeDays`. */
  hasRecent(npcId, type, maxAgeDays = 3) {
    const list = this.store.get(npcId);
    if (!list) return false;
    const day = G.clock?.day || 1;
    return list.some((m) => m.type === type && (day - (m.day || 1)) <= maxAgeDays);
  }

  /**
   * Village Gossip Propagation: NPC A shares their strongest gossip-worthy memory with NPC B.
   * Returns the shared memory or null if B already knew it.
   */
  shareGossip(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return null;
    const top = this.getTop(fromId, { tag: 'gossip', maxAgeDays: 5 });
    if (!top) return null;
    const targetList = this.store.get(toId) || [];
    const alreadyKnows = targetList.some((m) => m.type === top.type && m.subject === top.subject);
    if (alreadyKnows) return null;

    const fromName = residentName(fromId);
    const core = this.describe(top, { core: true, locale: 'de' });
    return this.remember(toId, {
      type: top.type,
      subject: top.subject,
      sentiment: top.sentiment * 0.85,
      weight: Math.max(1.5, (top.weight || 3) - 1),
      text: `${fromName} erzählte mir: ${core}`,
      params: top.params ? { ...top.params } : undefined,
      tags: [...new Set([...(top.tags || []), 'hearsay'])],
      hearsay: true,
      sourceNpc: fromId,
    });
  }

  /** Called periodically when player returns near an NPC wounded or on a rare mount. */
  observePlayer(npc) {
    const p = G.player;
    if (!npc?.ai || !p) return;
    const now = performance.now();
    if (p.maxHp > 0 && (p.hp / p.maxHp) < 0.45 && now - this._lastWoundNote > 45000) {
      this._lastWoundNote = now;
      this.remember(npc.id, {
        type: 'player_wounded',
        subject: 'player_hp',
        sentiment: -0.3,
        weight: 4,
        params: {},
        tags: ['player', 'concern'],
      });
    }
    const m = G.animals?.activeMount;
    const rarity = m?.rarity || m?.c?.rarity;
    if (m && ['rare', 'epic', 'legendary'].includes(rarity)) {
      const mount = m.name || m.c?.name || m.c?.speciesId || '?';
      this.remember(npc.id, {
        type: 'admired_mount',
        subject: mount,
        sentiment: 0.55,
        weight: 3.5,
        params: { mount },
        tags: ['player', 'mount', 'gossip'],
      });
    }
  }

  serialize() {
    const out = {};
    for (const [id, list] of this.store.entries()) {
      out[id] = list.slice(0, MAX_MEMORIES);
    }
    return out;
  }

  deserialize(data) {
    this.store.clear();
    if (!data || typeof data !== 'object') return;
    for (const [id, list] of Object.entries(data)) {
      if (Array.isArray(list)) this.store.set(id, list.slice(0, MAX_MEMORIES));
    }
  }
}

export const npcMemory = new NpcMemorySystem();
