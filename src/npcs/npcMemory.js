// Episodic Memory & Village Gossip Propagation System for Hallstein Residents (G.npcMemory).
// 100% deterministic / zero-LLM: gives every villager a persistent 28-slot ring buffer of
// personal experiences, player deeds, world events, and hearsay shared by other residents.
import { G } from '../core/G.js';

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

    // Automatic organic memory recording from live game events
    G.events?.on?.('dialogue:open', ({ id } = {}) => {
      if (!id) return;
      this.remember(id, {
        type: 'talked_player',
        subject: 'player',
        sentiment: 0.35,
        weight: 2,
        text: 'Hat sich heute Zeit für ein Gespräch mit mir genommen.',
        tags: ['social', 'player'],
      });
    });

    G.events?.on?.('quest:done', ({ id, title } = {}) => {
      const qTitle = title || id || 'eine Aufgabe';
      this.broadcastTown({
        type: 'quest_heroics',
        subject: id || 'quest',
        sentiment: 0.75,
        weight: 5,
        text: `Hat „${qTitle}“ für unsere Gemeinschaft vollendet.`,
        tags: ['heroic', 'quest', 'gossip'],
      }, 0.55);
    });

    G.events?.on?.('settlement:buildingBuilt', ({ buildingId, name, level } = {}) => {
      const bName = name || buildingId || 'ein Gebäude';
      this.broadcastTown({
        type: 'building_upgraded',
        subject: buildingId || 'building',
        sentiment: 0.7,
        weight: 4,
        text: `${bName} wurde auf Stufe ${level || 1} ausgebaut!`,
        tags: ['settlement', 'craft', 'gossip'],
      }, 0.7);
    });

    G.events?.on?.('director:crisisResolved', ({ title } = {}) => {
      this.broadcastTown({
        type: 'crisis_defended',
        subject: 'crisis',
        sentiment: 0.9,
        weight: 6,
        text: `Hallstein wurde gegen „${title || 'die Glutbrut'}“ verteidigt!`,
        tags: ['heroic', 'defense', 'gossip'],
      }, 0.8);
    });

    G.events?.on?.('weather:changed', ({ to } = {}) => {
      if (to === 'rain' || to === 'storm' || to === 'ash') {
        this.broadcastTown({
          type: 'weather_event',
          subject: to,
          sentiment: -0.2,
          weight: 2,
          text: to === 'storm' ? 'Ein schweres Unwetter zog über Hallstein hinweg.' : to === 'ash' ? 'Glutstaub wehte über die Mauern.' : 'Dichter Regen durchnässte die Gassen.',
          tags: ['weather'],
        }, 0.65);
      }
    });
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
      if (entry.text) existing.text = entry.text;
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
      tags: Array.isArray(entry.tags) ? entry.tags.slice(0, 4) : [],
      hearsay: !!entry.hearsay,
      sourceNpc: entry.sourceNpc || null,
      count: 1,
    };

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
    const npcs = G.npcs?.list || [];
    for (const n of npcs) {
      if (!n?.ai) continue;
      if (Math.random() <= coverage) {
        this.remember(n.id, entry);
      }
    }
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

    const fromName = G.npcs?.get?.(fromId)?.name || fromId;
    return this.remember(toId, {
      type: top.type,
      subject: top.subject,
      sentiment: top.sentiment * 0.85,
      weight: Math.max(1.5, (top.weight || 3) - 1),
      text: `${fromName} erzählte mir: ${top.text}`,
      tags: [...(top.tags || []), 'hearsay'],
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
        text: 'Sah dich heute schwer gezeichnet zurückkehren und sorgte sich.',
        tags: ['player', 'concern'],
      });
    }
    const m = G.animals?.activeMount;
    if (m && m.c && ['rare', 'epic', 'legendary'].includes(m.c.rarity)) {
      this.remember(npc.id, {
        type: 'admired_mount',
        subject: m.name || m.c.speciesId,
        sentiment: 0.55,
        weight: 3.5,
        text: `Bewunderte dein prächtiges Reittier „${m.name || m.c.speciesId}“.`,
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
