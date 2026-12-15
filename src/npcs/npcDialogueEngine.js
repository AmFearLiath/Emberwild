// Contextual Response Rules & 2-NPC Ping-Pong Conversation Engine (G.npcDialogue).
// Zero LLM: priority-scored contextual rules react to player wounds, rare mounts, weather,
// recent episodic memories, hearsay gossip, relationship ranks, and time of day, with LRU
// anti-repetition and choreographed multi-turn conversations between villagers.
import { G } from '../core/G.js';
import { getPersonality } from './npcProfiles.js';

const MAX_LRU = 8;

export class NpcDialogueEngine {
  constructor() {
    /** @type {Map<string, string[]>} npcId -> recently spoken rule ids */
    this._lru = new Map();
    /** @type {Map<string, number>} npcId -> timestamp of last contextual bark */
    this._cooldowns = new Map();
    /** Active 2-NPC ping-pong conversations */
    this._activeChats = [];
    G.npcDialogue = this;
  }

  _wasRecentlySaid(npcId, ruleId) {
    const arr = this._lru.get(npcId);
    return !!arr && arr.includes(ruleId);
  }

  _markSaid(npcId, ruleId) {
    let arr = this._lru.get(npcId);
    if (!arr) { arr = []; this._lru.set(npcId, arr); }
    arr.unshift(ruleId);
    if (arr.length > MAX_LRU) arr.length = MAX_LRU;
  }

  /** Build live evaluation context for an NPC. */
  _buildContext(npc) {
    const p = G.player;
    const distToPlayer = p ? Math.hypot(p.pos.x - npc.pos.x, p.pos.z - npc.pos.z) : 999;
    const playerHpPct = p && p.maxHp > 0 ? p.hp / p.maxHp : 1;
    const bond = G.npcSocial?.getPlayerBond?.(npc.id) || { affinity: 10, trust: 10, respect: 12 };
    const rank = G.npcSocial?.getRank?.(bond.affinity) || { id: 'stranger', label: 'Fremder' };
    const phase = G.clock?.currentPhase?.id || 'morning';
    const weather = G.weather?.current || G.worldsys?.weather?.current || 'clear';
    const mount = G.animals?.activeMount || null;
    const topMem = G.npcMemory?.getTop?.(npc.id, { maxAgeDays: 4 }) || null;
    const hearsay = G.npcMemory?.getTop?.(npc.id, { tag: 'hearsay', maxAgeDays: 4 }) || null;
    const personality = getPersonality(npc.id);
    return { npc, distToPlayer, playerHpPct, bond, rank, phase, weather, mount, topMem, hearsay, personality };
  }

  /**
   * Pick the highest-priority contextual bark for `npc` right now.
   * Returns `{ text, tone, ruleId }` or null if nothing urgent applies.
   * tone: 'normal' | 'warm' | 'concern' | 'gossip' | 'weather' | 'wonder'
   */
  pickContextualBark(npc) {
    if (!npc || npc.talking || npc.bark) return null;
    const now = performance.now();
    if (now - (this._cooldowns.get(npc.id) || 0) < 12000) return null;

    const ctx = this._buildContext(npc);
    const rules = [
      // 1. Urgent care if player returns wounded!
      {
        id: 'wounded_healer',
        priority: 100,
        tone: 'concern',
        when: () => ctx.distToPlayer < 8.5 && ctx.playerHpPct < 0.48 && (npc.id === 'oda' || npc.id === 'senna'),
        say: () => ctx.bond.affinity >= 40
          ? 'Bei den Wurzeln, du blutest ja! Komm sofort zu mir, ich versorge deine Wunden!'
          : 'Ihr seht schwer gezeichnet aus. Lasst mich Eure Wunden behandeln, ehe Ihr wieder aufbrecht.',
      },
      {
        id: 'wounded_friend',
        priority: 92,
        tone: 'concern',
        when: () => ctx.distToPlayer < 7.5 && ctx.playerHpPct < 0.42 && ctx.bond.affinity >= 35,
        say: () => 'Du wirkst schwer angeschlagen! Geh rasch zu Oda – Hallstein braucht dich heil!',
      },
      // 2. Reacting to the player's mount!
      {
        id: 'mount_stables',
        priority: 86,
        tone: 'wonder',
        when: () => ctx.distToPlayer < 9 && ctx.mount && (npc.id === 'garrick' || npc.id === 'theron'),
        say: () => `Was für ein edles Tier – ${ctx.mount.name || 'dein Reittier'} hat eine prächtige Haltung!`,
      },
      {
        id: 'mount_child',
        priority: 85,
        tone: 'wonder',
        when: () => ctx.distToPlayer < 9 && ctx.mount && npc.id === 'lys',
        say: () => `Darf ich ${ctx.mount.name || 'dein Reittier'} nachher mal streicheln? Es leuchtet ja richtig!`,
      },
      // 3. Reacting to recent gift or crisis heroics from memory!
      {
        id: 'mem_gift',
        priority: 82,
        tone: 'warm',
        when: () => ctx.distToPlayer < 8 && G.npcMemory?.hasRecent?.(npc.id, 'received_gift', 2),
        say: () => 'Deine Aufmerksamkeit von neulich hat mir wirklich den Tag versüßt – danke nochmal!',
      },
      {
        id: 'mem_crisis',
        priority: 80,
        tone: 'warm',
        when: () => ctx.distToPlayer < 9 && G.npcMemory?.hasRecent?.(npc.id, 'crisis_defended', 2),
        say: () => 'Dass du die Glutbrut vor den Toren aufgehalten hast, vergisst dir in Hallstein niemand!',
      },
      // 4. Hearsay Gossip heard from another named villager!
      {
        id: 'mem_hearsay',
        priority: 74,
        tone: 'gossip',
        when: () => ctx.distToPlayer < 9 && ctx.hearsay && ctx.hearsay.text,
        say: () => ctx.hearsay.text.length > 76 ? `${ctx.hearsay.text.slice(0, 73)}…` : ctx.hearsay.text,
      },
      // 5. Weather reactions
      {
        id: 'weather_forge_rain',
        priority: 72,
        tone: 'weather',
        when: () => (ctx.weather === 'rain' || ctx.weather === 'storm') && (npc.id === 'aldric' || npc.id === 'darin'),
        say: () => 'Verdammter Regen – wenn die Feuchtigkeit ans Eisen kommt, rostet der beste Stahl!',
      },
      {
        id: 'weather_rain_general',
        priority: 66,
        tone: 'weather',
        when: () => ctx.weather === 'rain' || ctx.weather === 'storm',
        say: () => ctx.personality.courage > 75
          ? 'Ein bisschen Unwetter schreckt in Hallstein niemanden ab.'
          : 'Schnell unter ein Dach – bei dem Wetter holt man sich nur den Frost!',
      },
      // 6. Warm friend greeting when player walks close
      {
        id: 'friend_greet',
        priority: 68,
        tone: 'warm',
        when: () => ctx.distToPlayer < 6.8 && ctx.bond.affinity >= 55,
        say: () => ctx.phase === 'evening' || ctx.phase === 'night'
          ? 'Schön dich noch zu sehen, mein Freund! Komm ans Feuer auf ein kurzes Wort.'
          : 'Immer eine Freude, dich auf dem Platz zu sehen, mein Freund!',
      },
      // 7. Building upgrade celebration from memory
      {
        id: 'mem_building',
        priority: 64,
        tone: 'gossip',
        when: () => ctx.topMem && ctx.topMem.type === 'building_upgraded',
        say: () => `Hast du gesehen? ${ctx.topMem.text}`,
      },
      // 8. Chronotype / Time-of-day remark
      {
        id: 'phase_dawn_early',
        priority: 45,
        tone: 'normal',
        when: () => ctx.phase === 'morning' && ctx.personality.chronotype === 'early',
        say: () => 'Morgenstund hat Glut im Mund – die besten Stunden sind vor dem Mittag!',
      },
      {
        id: 'phase_evening_social',
        priority: 46,
        tone: 'warm',
        when: () => ctx.phase === 'evening' && ctx.personality.sociability >= 70,
        say: () => 'Feierabend! Zeit für warmen Eintopf und gute Gesellschaft am Ratsfeuer.',
      },
    ];

    rules.sort((a, b) => b.priority - a.priority);
    for (const r of rules) {
      if (this._wasRecentlySaid(npc.id, r.id)) continue;
      if (r.when()) {
        const text = r.say();
        if (!text) continue;
        this._markSaid(npc.id, r.id);
        this._cooldowns.set(npc.id, now);
        return { text, tone: r.tone || 'normal', ruleId: r.id };
      }
    }
    return null;
  }

  /**
   * Generate a personalized opening line for the Dialogue Panel based on memory & relationship rank.
   */
  getDialogueGreetingAddon(npcId) {
    const bond = G.npcSocial?.getPlayerBond?.(npcId);
    const rank = G.npcSocial?.getRank?.(bond?.affinity ?? 10);
    const topMem = G.npcMemory?.getTop?.(npcId, { maxAgeDays: 5 });
    const p = getPersonality(npcId);
    return {
      rank,
      bond: bond || { affinity: 10, trust: 10, respect: 12 },
      topMemory: topMem,
      habit: p.habit,
      ties: G.npcSocial?.getTopNpcTies?.(npcId, 3) || [],
    };
  }

  /**
   * Choreographed 3-turn 2-NPC Ping-Pong conversation with live gossip propagation
   * and dynamic NPC ↔ NPC bond growth (or rivalry banter!).
   */
  startConversation(npcA, npcB) {
    if (!npcA || !npcB || npcA === npcB) return false;
    if (npcA.talking || npcB.talking || npcA.moving || npcB.moving) return false;
    if (this._activeChats.some((c) => c.a === npcA || c.b === npcA || c.a === npcB || c.b === npcB)) return false;

    const tie = G.npcSocial?.getNpcBond?.(npcA.id, npcB.id) || { affinity: 10, label: 'Nachbarn' };
    const shared = G.npcMemory?.shareGossip?.(npcA.id, npcB.id);
    const isRivalry = tie.affinity < 0;
    const isClose = tie.affinity >= 45;

    let turns;
    if (isRivalry) {
      turns = [
        { who: npcA, text: 'Na, wieder mal schneller geredet als sauber gearbeitet?', tone: 'concern' },
        { who: npcB, text: 'Kümmere dich um dein eigenes Werkzeug – meins hält wenigstens!', tone: 'concern' },
        { who: npcA, text: 'Hmpf… wir werden ja sehen, wessen Werk den Winter übersteht.', tone: 'normal' },
      ];
      G.npcSocial?.adjustNpcBond?.(npcA.id, npcB.id, Math.random() < 0.35 ? 3 : -1);
    } else if (shared) {
      const snippet = shared.text.replace(/^[^:]+:\s*/, '');
      turns = [
        { who: npcA, text: `Hast du schon gehört? ${snippet}`, tone: 'gossip' },
        { who: npcB, text: 'Wirklich wahr?! Das gibt dem ganzen Dorf neuen Mut!', tone: 'warm' },
        { who: npcA, text: 'Ganz meine Rede – erzähl es ruhig am Ratsfeuer weiter.', tone: 'gossip' },
      ];
      G.npcSocial?.adjustNpcBond?.(npcA.id, npcB.id, 3);
    } else if (isClose) {
      const pairs = [
        [
          'Wie lief deine Schicht heute? Du siehst zufrieden aus.',
          'Besser als letzte Woche! Hallstein blüht langsam richtig auf.',
          'Darauf trinken wir nachher einen heißen Becher am Feuer!',
        ],
        [
          'Hast du gesehen, wie sicher die Gassen inzwischen geworden sind?',
          'Ja – seit unser Wanderer die Wege freihält, atmen alle auf.',
          'Schön, dass wir das zusammen erleben dürfen.',
        ],
      ];
      const pick = pairs[Math.floor(Math.random() * pairs.length)];
      turns = [
        { who: npcA, text: pick[0], tone: 'warm' },
        { who: npcB, text: pick[1], tone: 'warm' },
        { who: npcA, text: pick[2], tone: 'warm' },
      ];
      G.npcSocial?.adjustNpcBond?.(npcA.id, npcB.id, 2);
    } else {
      const pairs = [
        [
          'Guten Tag! Alles ruhig bei dir drüben in der Werkstatt?',
          'Ruhig genug zum Arbeiten – und genug zu tun für zwei.',
          'Melde dich einfach, wenn du mal eine helfende Hand brauchst.',
        ],
        [
          'Der Wind dreht heute wieder aus den Wendelauen herüber.',
          'Solange er keinen Glutstaub bringt, soll es mir recht sein.',
          'Wohl wahr. Bleib wachsam!',
        ],
      ];
      const pick = pairs[Math.floor(Math.random() * pairs.length)];
      turns = [
        { who: npcA, text: pick[0], tone: 'normal' },
        { who: npcB, text: pick[1], tone: 'normal' },
        { who: npcA, text: pick[2], tone: 'normal' },
      ];
      G.npcSocial?.adjustNpcBond?.(npcA.id, npcB.id, 2);
    }

    // Face each other smoothly
    npcA.face(npcB.pos.x, npcB.pos.z);
    npcB.face(npcA.pos.x, npcA.pos.z);

    this._activeChats.push({ a: npcA, b: npcB, turns, step: 0, timer: 0.1 });
    return true;
  }

  /** Called once per frame from NpcSystem.update(dt) to step active ping-pong conversations. */
  update(dt) {
    for (let i = this._activeChats.length - 1; i >= 0; i--) {
      const c = this._activeChats[i];
      if (!c.a || !c.b || c.a.disposed || c.b.disposed || c.a.talking || c.b.talking || c.a.moving || c.b.moving) {
        this._activeChats.splice(i, 1);
        continue;
      }
      c.timer -= dt;
      if (c.timer <= 0) {
        const t = c.turns[c.step];
        if (!t) {
          this._activeChats.splice(i, 1);
          continue;
        }
        const other = t.who === c.a ? c.b : c.a;
        t.who.face(other.pos.x, other.pos.z);
        t.who.say(t.text, 3.3, t.tone);
        if (t.who.actions?.Talk) t.who.play('Talk', 0.2);
        c.step++;
        c.timer = 3.5;
      }
    }
  }
}

export const npcDialogue = new NpcDialogueEngine();
