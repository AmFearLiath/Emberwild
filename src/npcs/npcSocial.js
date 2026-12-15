// 3D Relationship Graph (Player ↔ NPC & NPC ↔ NPC) for Hallstein (G.npcSocial).
// Tracks Affinity (-100..100), Trust (0..100), and Respect (0..100), with named German ranks,
// lore-accurate initial village ties, dynamic friendship/rivalry drift, and player social actions.
import { G } from '../core/G.js';
import { NPC_PERSONALITIES, residentName } from './npcProfiles.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const RELATION_RANKS = [
  { id: 'distrustful', min: -100, max: -21, label: 'Misstrauisch',    color: '#e06c58', perk: 'Kühle Begrüßung' },
  { id: 'stranger',    min: -20,  max: 14,  label: 'Fremder',         color: '#b8a890', perk: 'Alltäglicher Umgang' },
  { id: 'acquaintance',min: 15,   max: 39,  label: 'Bekannter',       color: '#e4c992', perk: 'Freundlicher Gruß & Gerüchte' },
  { id: 'confidant',   min: 40,   max: 69,  label: 'Vertrauter',      color: '#7ee0a8', perk: '+5 % Handwerk- & Arbeitsfreude' },
  { id: 'friend',      min: 70,   max: 89,  label: 'Freund',          color: '#ffd468', perk: 'Winkt aus der Ferne & teilt Geheimnisse' },
  { id: 'sworn_ally',  min: 90,   max: 100, label: 'Enger Verbündeter', color: '#8ef5ea', perk: 'Tiefe Loyalität & Höchstmoral' },
];

/** Lore-accurate starting relationships between Hallstein's residents. */
const INITIAL_NPC_TIES = [
  ['aldric', 'darin',   58, 'Meisterin & Geselle'],
  ['balin',  'elise',   72, 'Tavernen-Gefährten'],
  ['oda',    'senna',   66, 'Kräuterschwestern'],
  ['bram',   'torin',   62, 'Schildbrüder'],
  ['gerwin', 'martha',  76, 'Gutshof-Partner'],
  ['gerwin', 'veda',    48, 'Ernte-Nachbarn'],
  ['mirela', 'balin',   46, 'Handelsfreunde'],
  ['mirela', 'aldric',  38, 'Geschäftspartner'],
  ['voran',  'boran',  -18, 'Handwerks-Rivalen'],
  ['lys',    'bram',    55, 'Bewundert den Hauptmann'],
  ['lys',    'aldric',  48, 'Staunt an der Schmiede'],
  ['lys',    'garrick', 52, 'Liebt die Stallpferde'],
  ['hesk',   'oda',     54, 'Alte Weggefährten'],
  ['tobin',  'kael',    44, 'Holz- & Feuerkameraden'],
  ['lyra',   'senna',   50, 'Alchemie-Vertraute'],
  ['theron', 'garrick', 56, 'Bestienmeister-Bund'],
  ['kaelen', 'aldric',  42, 'Hüter der Esse'],
  ['wren',   'bram',    50, 'Späherin & Hauptmann'],
  ['wren',   'senna',   44, 'Waldläufer-Vertraute'],
  ['elena',  'hesk',    64, 'Chronisten-Gefährten'],
  ['elena',  'oda',     52, 'Ordensschwestern'],
  ['varek',  'bram',    60, 'Waffenbrüder'],
];

/** Gift definitions that the player can offer in dialogue to deepen bonds. */
export const GIFT_CATALOG = {
  warm_ale: {
    id: 'warm_ale',
    label: 'Krug Glut-Met',
    costGold: 20,
    desc: 'Ein wärmender Krug aus dem Goldenen Funken (20 Gold).',
    defaultGain: { affinity: 7, trust: 4, respect: 2 },
  },
  artisan_oil: {
    id: 'artisan_oil',
    label: 'Feines Werkzeug-Öl',
    costGold: 30,
    desc: 'Hochwertiges Pflegeöl für Klingen, Sägen und Meißel (30 Gold).',
    defaultGain: { affinity: 6, trust: 4, respect: 5 },
  },
  herb_pouch: {
    id: 'herb_pouch',
    label: 'Duftendes Kräuterbündel',
    costGold: 25,
    desc: 'Frische Heilkräuter und getrocknete Blüten (25 Gold).',
    defaultGain: { affinity: 7, trust: 5, respect: 3 },
  },
};

export class NpcSocialGraph {
  constructor() {
    /** @type {Map<string, object>} npcId -> player bond */
    this.playerBonds = new Map();
    /** @type {Map<string, { affinity: number, label: string }>} "a|b" -> npc-npc bond */
    this.npcBonds = new Map();
    this._installed = false;
    this._seedDefaultTies();
  }

  _pairKey(a, b) {
    return a < b ? `${a}|${b}` : `${b}|${a}`;
  }

  _seedDefaultTies() {
    for (const [a, b, affinity, label] of INITIAL_NPC_TIES) {
      this.npcBonds.set(this._pairKey(a, b), { affinity, label });
    }
  }

  init() {
    if (this._installed) return;
    this._installed = true;
    G.npcSocial = this;

    G.save?.addWriter?.((c) => {
      if (!c.npcMinds) c.npcMinds = {};
      c.npcMinds.social = this.serialize();
    });
    G.events?.on?.('character:loaded', (c) => {
      this.playerBonds.clear();
      this.npcBonds.clear();
      this._seedDefaultTies();
      if (c?.npcMinds?.social) this.deserialize(c.npcMinds.social);
    });

    // Organic relationship growth from gameplay
    G.events?.on?.('dialogue:open', ({ id } = {}) => {
      if (!id) return;
      const bond = this.getPlayerBond(id);
      const day = G.clock?.day || 1;
      bond.talks = (bond.talks || 0) + 1;
      if (bond.lastTalkDay !== day) {
        bond.lastTalkDay = day;
        this.adjustPlayerBond(id, { affinity: 2, trust: 1, respect: 0 }, { silent: true });
      }
    });

    G.events?.on?.('quest:completed', ({ questId } = {}) => {
      const giver = G.quests?.def?.(questId)?.giver;
      if (giver && (G.npcs?.get?.(giver)?.ai || NPC_PERSONALITIES[giver])) {
        this.adjustPlayerBond(giver, { affinity: 14, trust: 10, respect: 12 });
      }
      // Subtle respect boost across Hallstein
      for (const id of this._residentIds()) {
        if (id !== giver) this.adjustPlayerBond(id, { affinity: 2, trust: 1, respect: 3 }, { silent: true });
      }
    });

    G.events?.on?.('settlement:incidentRecorded', (r = {}) => {
      if (!r.success) return;
      for (const id of this._residentIds()) this.adjustPlayerBond(id, { affinity: 5, trust: 4, respect: 6 }, { silent: true });
    });
  }

  _residentIds() {
    const ids = new Set(Object.keys(NPC_PERSONALITIES));
    for (const n of G.npcs?.list || []) if (n?.ai) ids.add(n.id);
    return [...ids];
  }

  /** Get (or create) the player's bond object with an NPC. */
  getPlayerBond(npcId) {
    let b = this.playerBonds.get(npcId);
    if (!b) {
      b = { affinity: 10, trust: 10, respect: 12, talks: 0, lastTalkDay: 0, lastGiftDay: 0, lastChatDay: 0 };
      this.playerBonds.set(npcId, b);
    }
    return b;
  }

  /** Return the named Rank object for a given affinity score. */
  getRank(npcIdOrScore) {
    const score = typeof npcIdOrScore === 'number' ? npcIdOrScore : this.getPlayerBond(npcIdOrScore).affinity;
    for (const r of RELATION_RANKS) {
      if (score >= r.min && score <= r.max) return r;
    }
    return RELATION_RANKS[1];
  }

  /** Adjust player ↔ NPC affinity, trust & respect, emitting an announcement on rank-up! */
  adjustPlayerBond(npcId, { affinity = 0, trust = 0, respect = 0 } = {}, { silent = false } = {}) {
    if (!npcId) return null;
    const b = this.getPlayerBond(npcId);
    const oldRank = this.getRank(b.affinity);
    b.affinity = clamp(Math.round(b.affinity + affinity), -100, 100);
    b.trust = clamp(Math.round(b.trust + trust), 0, 100);
    b.respect = clamp(Math.round(b.respect + respect), 0, 100);
    const newRank = this.getRank(b.affinity);

    G.events?.emit?.('npc:bondChanged', { npcId, bond: b, oldRank, newRank });

    if (!silent && newRank.min > oldRank.min) {
      const npcName = residentName(npcId);
      G.ui?.notify?.({
        kind: 'town',
        kicker: 'Band gestärkt',
        title: `${npcName}: ${newRank.label}`,
        text: newRank.perk,
      });
    }
    return b;
  }

  /** Get bond between two NPCs. */
  getNpcBond(a, b) {
    if (!a || !b || a === b) return { affinity: 0, label: '' };
    const k = this._pairKey(a, b);
    let rec = this.npcBonds.get(k);
    if (!rec) {
      rec = { affinity: 8, label: 'Nachbarn' };
      this.npcBonds.set(k, rec);
    }
    return rec;
  }

  /** Evolve NPC ↔ NPC bond after a conversation or shared activity. */
  adjustNpcBond(a, b, delta = 2) {
    if (!a || !b || a === b) return null;
    const rec = this.getNpcBond(a, b);
    rec.affinity = clamp(Math.round(rec.affinity + delta), -100, 100);
    if (rec.affinity >= 65 && rec.label === 'Nachbarn') rec.label = 'Enge Freunde';
    else if (rec.affinity >= 35 && rec.label === 'Nachbarn') rec.label = 'Gute Freunde';
    else if (rec.affinity <= -20 && rec.label === 'Nachbarn') rec.label = 'Angespannt';
    return rec;
  }

  /** Sync custom initial ties defined in the Admin NPC-Editor (`npcCatalogue`). */
  applyCatalogueTies(npcData) {
    if (!npcData?.id || !Array.isArray(npcData.ties)) return;
    for (const t of npcData.ties) {
      if (!t?.npcId || t.npcId === npcData.id) continue;
      const k = this._pairKey(npcData.id, t.npcId);
      this.npcBonds.set(k, {
        affinity: clamp(Math.round(Number(t.affinity) || 0), -100, 100),
        label: t.label || 'Bekannte',
      });
    }
  }

  /** Return an NPC's top known relationships with other villagers (for UI / inspector). */
  getTopNpcTies(npcId, limit = 4) {
    const out = [];
    for (const [k, rec] of this.npcBonds.entries()) {
      const [a, b] = k.split('|');
      if (a !== npcId && b !== npcId) continue;
      const otherId = a === npcId ? b : a;
      const otherName = residentName(otherId);
      out.push({ id: otherId, name: otherName, affinity: rec.affinity, label: rec.label });
    }
    out.sort((x, y) => Math.abs(y.affinity) - Math.abs(x.affinity));
    return out.slice(0, limit);
  }

  /** True if player can still give a gift to `npcId` today. */
  canGiftToday(npcId) {
    const day = G.clock?.day || 1;
    return this.getPlayerBond(npcId).lastGiftDay !== day;
  }

  /** Player gives a small gift to an NPC (deducts gold, boosts affinity/trust, logs memory). */
  giveGift(npcId, giftId, lovedList = [], likedList = []) {
    const gift = GIFT_CATALOG[giftId];
    if (!gift) return { ok: false, reason: 'Unbekannte Gabe.' };
    if (!this.canGiftToday(npcId)) return { ok: false, reason: 'Du hast heute bereits eine Gabe überreicht.' };

    const eco = G.economy;
    const sm = G.settlement;
    const goldAvail = eco ? (eco.gold ?? 0) : (sm?.resources?.gold ?? 0);
    if (goldAvail < gift.costGold) return { ok: false, reason: `Nicht genug Gold (${gift.costGold} benötigt).` };

    if (eco && typeof eco.spendGold === 'function') eco.spendGold(gift.costGold);
    else if (sm?.resources) { sm.resources.gold = Math.max(0, sm.resources.gold - gift.costGold); G.events?.emit?.('settlement:changed'); }

    const isLoved = lovedList.includes(giftId);
    const isLiked = likedList.includes(giftId);
    const mult = isLoved ? 1.85 : isLiked ? 1.3 : 1.0;

    const gain = {
      affinity: Math.round(gift.defaultGain.affinity * mult),
      trust: Math.round(gift.defaultGain.trust * mult),
      respect: Math.round(gift.defaultGain.respect * mult),
    };
    const b = this.getPlayerBond(npcId);
    b.lastGiftDay = G.clock?.day || 1;
    this.adjustPlayerBond(npcId, gain);

    G.npcMemory?.remember?.(npcId, {
      type: 'received_gift',
      subject: gift.id,
      sentiment: isLoved ? 0.95 : 0.65,
      weight: isLoved ? 6 : 4,
      params: { gift: gift.label, loved: isLoved },
      tags: ['player', 'gift', 'gossip'],
    });

    const reaction = isLoved
      ? `„${gift.label}?! Woher wusstet Ihr, dass mir das den Tag rettet? Habt tausend Dank!“`
      : `„Eine aufmerksame Geste! Habt Dank für ${gift.label}, das weiß ich sehr zu schätzen.“`;

    G.audio?.play?.('ui_confirm');
    return { ok: true, isLoved, gain, reaction };
  }

  serialize() {
    const pOut = {};
    for (const [id, b] of this.playerBonds.entries()) pOut[id] = { ...b };
    const nOut = {};
    for (const [k, rec] of this.npcBonds.entries()) nOut[k] = { ...rec };
    return { player: pOut, npc: nOut };
  }

  deserialize(data) {
    if (!data || typeof data !== 'object') return;
    if (data.player && typeof data.player === 'object') {
      for (const [id, b] of Object.entries(data.player)) {
        this.playerBonds.set(id, { affinity: 10, trust: 10, respect: 12, talks: 0, lastTalkDay: 0, lastGiftDay: 0, lastChatDay: 0, ...b });
      }
    }
    if (data.npc && typeof data.npc === 'object') {
      for (const [k, rec] of Object.entries(data.npc)) {
        this.npcBonds.set(k, { affinity: 8, label: 'Nachbarn', ...rec });
      }
    }
  }
}

export const npcSocial = new NpcSocialGraph();
