// Progressions- und Freischaltsystem für Baugebiete, Gebäudekategorien, Funktionen und Rezepte.
// Hält den Freischalt-Stand im aktuellen Charakter (character.unlocks) und stellt eine einheitliche API
// für Quests, Bau-UI, Handwerk und die F2-Admin-Werkzeuge bereit.
import { SKILL_BY_ID } from '../data/classes.js';
import { CAMPAIGN, permitted } from '../data/campaign.js';
import { G } from './G.js';
import { setEconomyBonus } from '../items/economy.js';

/** Stand der Regeln: 2 = Baukategorien kommen über Akt I. Neue Helden starten damit (core/save.js). */
export const UNLOCK_VERSION = 2;

/**
 * Verbindliche Definition aller spielerischen Freischaltungen.
 * `starter: true` gilt ab Spielbeginn als freigeschaltet; alle übrigen werden über Quests aktiviert.
 * `bonus` sind die Werte, die eine Freischaltung wirklich ändert (Abfrage über G.unlocks.bonus(key)), `effect` sagt
 * dasselbe für den Spieler. Eine Freischaltung ohne Kategorie, Zugang oder bonus wäre ein leeres Versprechen.
 */
export const UNLOCK_DEFS = {
  // ── Baugebiete ──────────────────────────────────────────────────────────────
  zone_citadel: {
    id: 'zone_citadel', kind: 'zone', starter: true,
    name: 'Burghof von Hallstein',
    hint: 'Von Beginn an verfügbar.',
  },
  zone_wendelauen: {
    id: 'zone_wendelauen', kind: 'zone', quest: 'brokenWeave',
    name: 'Größeres Bauland in den Wendelauen',
    hint: 'Freigeschaltet durch „Das gebrochene Geflecht“ (Brannmark).',
    effect: 'Bauland +6 m',
    bonus: { claimRadius_greyfields: 6 },
  },
  zone_provinces: {
    id: 'zone_provinces', kind: 'zone', quest: 'crownListens',
    name: 'Größere Provinz-Außenposten',
    hint: 'Freigeschaltet durch „Die Krone hört zu“ (Malsken).',
    effect: 'Bauland in Provinzen +8 m',
    bonus: { claimRadius_province: 8 },
  },
  zone_bastion: {
    id: 'zone_bastion', kind: 'zone', quest: 'beyondTheVeil',
    name: 'Grenz-Bastionen am Schleier',
    hint: 'Freigeschaltet durch „Nähte im Schleier“ (Mondrach).',
    effect: 'Wehrkraft +15 %',
    bonus: { defensePct: 15 },
  },
  zone_uldrun_citadel: {
    id: 'zone_uldrun_citadel', kind: 'zone', quest: 'songFromTheDeep',
    name: 'Meisterausbau nach Uldrun-Art',
    hint: 'Freigeschaltet durch „Das Lied aus der Tiefe“ (Uldrun).',
    effect: 'Bauwerke kosten 15 % weniger',
    bonus: { buildCostPct: 15 },
  },

  // ── Gebäude- & Deko-Kategorien (verknüpft mit BLUEPRINT_CATEGORIES) ──────────
  cat_citadel: {
    id: 'cat_citadel', kind: 'building_cat', catId: 'citadel', starter: true,
    name: 'Zitadelle & Kernbauten',
    hint: 'Von Beginn an verfügbar.',
  },
  cat_housing: {
    id: 'cat_housing', kind: 'building_cat', catId: 'housing', starter: true,
    name: 'Wohnhäuser & Unterkünfte',
    hint: 'Von Beginn an verfügbar.',
  },
  cat_production: {
    id: 'cat_production', kind: 'building_cat', catId: 'production', quest: 'aleitsHint',
    name: 'Werkstätten & Rohstoffbetriebe',
    hint: 'Freigeschaltet durch „Aleits letztes Wort“.',
  },
  cat_sanctuary: {
    id: 'cat_sanctuary', kind: 'building_cat', catId: 'sanctuary', quest: 'whatSleeps',
    name: 'Heiligtümer, Schreine & Wissen',
    hint: 'Freigeschaltet durch „Die Flutwächterin“.',
  },
  cat_decor: {
    id: 'cat_decor', kind: 'building_cat', catId: 'decor', quest: 'silentBell',
    name: 'Dekorationen, Banner & Lichter',
    hint: 'Freigeschaltet durch „Der Turm, der von selbst läutet“.',
  },
  cat_husbandry: {
    id: 'cat_husbandry', kind: 'building_cat', catId: 'husbandry', quest: 'beneathChapel',
    name: 'Stallungen, Gehege & Karawanen',
    hint: 'Freigeschaltet durch „Unter dem Klangturm“.',
  },
  cat_defense: {
    id: 'cat_defense', kind: 'building_cat', catId: 'defense', quest: 'ashAtTheGate',
    name: 'Wehranlagen, Türme & Mauern',
    hint: 'Freigeschaltet durch „Sturm auf Hallstein“.',
  },
  cat_workshop: {
    id: 'cat_workshop', kind: 'building_cat', catId: 'workshop', quest: 'intoHollow',
    name: 'Baupläne & Bibliothek',
    hint: 'Freigeschaltet durch „In die Glutschächte“.',
  },

  // ── Funktionen, Rezepte & Handwerk ──────────────────────────────────────────
  feat_reforge: {
    id: 'feat_reforge', kind: 'feature', quest: 'eightNames',
    name: 'Affix-Prägung & Veredelung',
    hint: 'Freigeschaltet durch „Die achte Frau im Register“.',
    effect: 'Umschmieden kostet 25 % weniger Gold',
    bonus: { rerollCostPct: 25 },
  },
  feat_alchemy: {
    id: 'feat_alchemy', kind: 'feature', quest: 'eightNames',
    name: 'Kräutergarten & Elixier-Rezepte',
    hint: 'Freigeschaltet durch „Die achte Frau im Register“.',
    effect: 'Gürtel fasst 2 Tränke mehr',
    bonus: { potionCap: 2 },
  },
  feat_caravan: {
    id: 'feat_caravan', kind: 'feature', quest: 'crownListens',
    name: 'Karawanen-Handelsrouten',
    hint: 'Freigeschaltet durch „Die Krone hört zu“.',
    effect: 'Goldertrag der Siedlung +25 %',
    bonus: { settlementGoldPct: 25 },
  },
  feat_master_recipes: {
    id: 'feat_master_recipes', kind: 'feature', quest: 'beyondTheVeil',
    name: 'Meister-Rezepte der Schmiede',
    hint: 'Freigeschaltet durch „Nähte im Schleier“.',
    effect: 'Zerlegen bringt 50 % mehr Material',
    bonus: { salvagePct: 50 },
  },
  feat_uldrun_access: {
    id: 'feat_uldrun_access', kind: 'feature', quest: 'songFromTheDeep',
    name: 'Zugang zur Kristallhalle von Uldrun',
    hint: 'Freigeschaltet durch „Das Lied aus der Tiefe“.',
  },
  feat_uldrun_forge: {
    id: 'feat_uldrun_forge', kind: 'feature', quest: 'uldrunChorus',
    name: 'Uldrun-Kristallschmiede & Tiefenrezepte',
    hint: 'Freigeschaltet durch „Die Lampen von Uldrun“ (Akt IV).',
    effect: 'Umschmieden würfelt zweimal und behält das bessere Ergebnis',
    bonus: { rerollTries: 1 },
  },
  feat_rift_attunement: {
    id: 'feat_rift_attunement', kind: 'feature', quest: 'handUnderArdun',
    name: 'Geflechtriss-Einstimmung & Echo-Resonanz',
    hint: 'Freigeschaltet durch „Der Umriss einer Hand“ (Akt IV).',
    effect: 'Jeder geschlossene Riss bringt zusätzlich Gold und Essenz',
    bonus: { riftGoldPerLevel: 40, riftEssence: 20 },
  },
  feat_royal_charter: {
    id: 'feat_royal_charter', kind: 'feature', quest: 'tactmasterChoir',
    name: 'Freibrief der Provinzen',
    hint: 'Freigeschaltet durch „Der Taktmeister von Malsken“ (Akt IV).',
    effect: 'Verkaufspreise +20 %',
    bonus: { sellPct: 20 },
  },
  feat_ulrek_legacy: {
    id: 'feat_ulrek_legacy', kind: 'feature', quest: 'kingBeneathStone',
    name: 'Ulreks Vermächtnis',
    hint: 'Freigeschaltet durch „Der König unter dem Stein“ (Akt IV).',
    effect: 'Leben und Schaden +5 %',
    bonus: { hero_lifePct: 5, hero_dmgPct: 5 },
  },

  // ── Aktionsleiste (Slots 5–8) & Laborzweige ─────────────────────────────────
  bar_slot_5: {
    id: 'bar_slot_5', kind: 'feature', quest: 'silentBell',
    name: '5. Zauberplatz der Aktionsleiste',
    hint: 'Freigeschaltet durch „Der Turm, der von selbst läutet“ (Akt I).',
    effect: 'Schaltet den fünften Platz der Aktionsleiste frei',
  },
  bar_slot_6: {
    id: 'bar_slot_6', kind: 'feature', quest: 'intoHollow',
    name: '6. Zauberplatz der Aktionsleiste',
    hint: 'Freigeschaltet durch „In die Glutschächte“ (Akt I).',
    effect: 'Schaltet den sechsten Platz der Aktionsleiste frei',
  },
  bar_slot_7: {
    id: 'bar_slot_7', kind: 'feature', quest: 'vaelithUnbound',
    name: '7. Zauberplatz der Aktionsleiste',
    hint: 'Freigeschaltet durch „Dort, wo sich die Ströme kreuzen“ (Akt II).',
    effect: 'Schaltet den siebten Platz der Aktionsleiste frei',
  },
  bar_slot_8: {
    id: 'bar_slot_8', kind: 'feature', quest: 'uldrunChorus',
    name: '8. Zauberplatz der Aktionsleiste',
    hint: 'Freigeschaltet durch „Die Lampen von Uldrun“ (Akt IV).',
    effect: 'Schaltet den achten Platz der Aktionsleiste frei',
  },
  feat_lab_vaelith: {
    id: 'feat_lab_vaelith', kind: 'feature', quest: 'vaelithUnbound',
    name: 'Vaelith-Magie im Forschungslabor',
    hint: 'Freigeschaltet durch „Dort, wo sich die Ströme kreuzen“ (Akt II).',
    effect: 'Öffnet den Zweig „Vaelith-Magie“ im Forschungslabor',
  },
  feat_act5_veil: {
    id: 'feat_act5_veil', kind: 'feature', quest: 'firstVeilSeam',
    name: 'Schleier-Resonanz (Akt V)',
    hint: 'Freigeschaltet durch „Die erste Naht im Schleier“ (Akt V).',
    effect: 'Essenz-Ausbeute in Rissen +25 %',
    bonus: { riftEssence: 15 },
  },
  feat_act6_crown: {
    id: 'feat_act6_crown', kind: 'feature', quest: 'okumiraHeart',
    name: 'Herz von Ardun (Akt VI)',
    hint: 'Freigeschaltet durch „Das Herz von Okumira“ (Akt VI).',
    effect: 'Leben und Schaden +10 %, Verkaufspreise +15 %',
    bonus: { hero_lifePct: 10, hero_dmgPct: 10, sellPct: 15 },
  },
};

const CAT_TO_UNLOCK = Object.fromEntries(
  Object.values(UNLOCK_DEFS)
    .filter((d) => d.kind === 'building_cat' && d.catId)
    .map((d) => [d.catId, d.id])
);

export class UnlockSystem {
  constructor() { setEconomyBonus((key) => this.bonus(key)); }

  /** Summe eines Bonuswerts über alle aktiven Freischaltungen (0, wenn keine ihn gibt). */
  bonus(key) {
    let n = 0;
    for (const def of Object.values(UNLOCK_DEFS)) if (def.bonus?.[key] && this.has(def.id)) n += def.bonus[key];
    return n;
  }

  /** Dauerhafte Heldenwerte aus Freischaltungen, in den Schlüsseln von data/items/stats.js. */
  heroStats() { return { lifePct: this.bonus('hero_lifePct'), dmgPct: this.bonus('hero_dmgPct') }; }

  _ensure(c = G.character) {
    if (!c) return null;
    if (!c.unlocks || typeof c.unlocks !== 'object') {
      c.unlocks = { granted: {}, all: false };
    }
    if (!c.unlocks.granted || typeof c.unlocks.granted !== 'object') {
      c.unlocks.granted = {};
    }
    // Helden von vor der Staffelung konnten alles bauen: Ihnen bleiben alle Baukategorien offen
    if (!(c.unlocks.v >= UNLOCK_VERSION)) {
      for (const def of Object.values(UNLOCK_DEFS)) if (def.kind === 'building_cat') c.unlocks.granted[def.id] = true;
      c.unlocks.v = UNLOCK_VERSION;
    }
    return c.unlocks;
  }

  /** Prüft, ob eine Freischaltung (ID aus UNLOCK_DEFS) aktiv ist. */
  has(id) {
    const def = UNLOCK_DEFS[id];
    if (!def) return true;
    if (def.starter) return true;
    const u = this._ensure();
    if (!u) return false;
    if (u.all) return true;
    if (u.granted[id]) return true;
    // Abwärtskompatibilität: bereits abgeschlossene Quests zählen automatisch als freigeschaltet
    if (def.quest && G.quests?.state?.(def.quest) === 'done') return true;
    return false;
  }

  /** Prüft, ob eine BLUEPRINT_CATEGORIES-Kategorie ('production', 'decor', …) freigeschaltet ist. */
  isCategoryUnlocked(catId) {
    const uid = CAT_TO_UNLOCK[catId];
    return uid ? this.has(uid) : true;
  }

  /** Liefert den Freischalt-Eintrag zu einer Kategorie (für Tooltip / Hinweis). */
  categoryDef(catId) {
    const uid = CAT_TO_UNLOCK[catId];
    return uid ? UNLOCK_DEFS[uid] : null;
  }

  _changed() { G.stats?.compute?.(); }

  /** Schaltet eine einzelne ID dauerhaft frei und benachrichtigt den Spieler. */
  grant(id, { silent = false } = {}) {
    const def = UNLOCK_DEFS[id];
    const u = this._ensure();
    if (!def || !u) return false;
    if (u.granted[id]) return false;
    u.granted[id] = true;
    if (!silent) {
      G.ui?.notify?.({ kind: 'unlock', title: def.name, text: def.effect });
    }
    this._changed();
    G.events?.emit?.('unlock:granted', { id, def });
    G.save?.write?.('character');
    return true;
  }

  /** Entzieht eine einzelne ID (für Tests im Admin-Panel). */
  revoke(id) {
    const u = this._ensure();
    if (!u || !u.granted[id]) return false;
    delete u.granted[id];
    this._changed();
    G.events?.emit?.('unlock:revoked', { id });
    G.save?.write?.('character');
    return true;
  }

  /** Schaltet alle Inhalte frei oder hebt den Admin-Override wieder auf. */
  setAll(flag = true) {
    const u = this._ensure();
    if (!u) return;
    u.all = !!flag;
    this._changed();
    G.events?.emit?.('unlock:all', { all: u.all });
    G.save?.write?.('character');
  }

  /** Alle zu einer Quest gehörenden Freischaltungen aktivieren. */
  lock(id) {
    if (permitted(id, G.character)) return null;
    const en = G.i18n?.getLocale?.() === 'en';
    const rule = CAMPAIGN[id];
    if (!rule.quest) return en ? rule.en : rule.de;
    const names = [rule.quest, rule.alternative].filter(Boolean).map(q =>
      G.t?.(`quests.${q}.title`) || G.quests?.def?.(q)?.title || q);
    return (en ? 'Complete ' : 'Abschließen – ') + names.join(en ? ' or ' : ' oder ');
  }

  preview(questId, fresh = false) {
    const labels = new Set();
    if (!fresh) for (const def of Object.values(UNLOCK_DEFS)) {
      if (def.quest === questId) labels.add(def.name);
    }
    if (!G.character?.unlocks?.campaign || G.character.unlocks.all) return [...labels].join(' · ');
    for (const [id, rule] of Object.entries(CAMPAIGN)) {
      if (rule.quest !== questId && rule.alternative !== questId) continue;
      const other = rule.quest === questId ? rule.alternative : rule.quest;
      if (fresh && other && G.character.quests?.[other]?.state === 'done') continue;
      const en = G.i18n?.getLocale?.() === 'en';
      if (id.startsWith('skill:')) {
        const skill = SKILL_BY_ID[id.slice(6)];
        if (skill?.cls === G.character.cls) labels.add(`${G.t?.('skills.' + skill.id + '.name') || skill.name} (${en ? 'level' : 'Stufe'} ${skill.unlock})`);
      } else labels.add(en ? rule.en : rule.de);
    }
    return [...labels].join(' · ');
  }

  grantForQuest(questId, opts = {}) {
    const paths = this.preview(questId, true);
    G.skills?.syncUnlocks?.(!opts.silent);
    const granted = [];
    for (const def of Object.values(UNLOCK_DEFS)) {
      if (def.quest === questId && this.grant(def.id, { silent: true })) granted.push(def);
    }
    if (!opts.silent && (paths || granted.length)) {
      const en = G.i18n?.getLocale?.() === 'en';
      const title = granted[0]?.name || (en ? 'New paths' : 'Neue Möglichkeiten');
      const text = [granted[0]?.effect, ...granted.slice(1).map(d => d.name), paths].filter(Boolean).join(' · ');
      G.ui?.notify?.({ kind: 'unlock', key: 'paths-' + questId, title, text, dur: text.length > 80 ? 6 : 4 });
    }
    return granted.length;
  }

  /** Übersicht aller Freischaltungen inkl. aktuellem Status. */
  list() {
    return Object.values(UNLOCK_DEFS).map((def) => ({ ...def, unlocked: this.has(def.id) }));
  }
}
