// Progressions- und Freischaltsystem für Baugebiete, Gebäudekategorien, Funktionen und Rezepte.
// Hält den Freischalt-Stand im aktuellen Charakter (character.unlocks) und stellt eine einheitliche API
// für Quests, Bau-UI, Handwerk und die F2-Admin-Werkzeuge bereit.
import { G } from './G.js';

/**
 * Verbindliche Definition aller spielerischen Freischaltungen.
 * `starter: true` gilt ab Spielbeginn als freigeschaltet; alle übrigen werden über Quests aktiviert.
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
    name: 'Bauland der Wendelauen',
    hint: 'Freigeschaltet durch „Das gebrochene Geflecht“ (Brannmark).',
  },
  zone_provinces: {
    id: 'zone_provinces', kind: 'zone', quest: 'crownListens',
    name: 'Provinz-Außenposten',
    hint: 'Freigeschaltet durch „Die Krone hört zu“ (Malsken).',
  },
  zone_bastion: {
    id: 'zone_bastion', kind: 'zone', quest: 'beyondTheVeil',
    name: 'Grenz-Bastionen am Schleier',
    hint: 'Freigeschaltet durch „Nähte im Schleier“ (Mondrach).',
  },
  zone_uldrun_citadel: {
    id: 'zone_uldrun_citadel', kind: 'zone', quest: 'songFromTheDeep',
    name: 'Zitadellen-Meisterausbau & Uldrun-Schwelle',
    hint: 'Freigeschaltet durch „Das Lied aus der Tiefe“ (Uldrun).',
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
    id: 'cat_production', kind: 'building_cat', catId: 'production', quest: 'brokenWeave',
    name: 'Werkstätten & Rohstoffbetriebe',
    hint: 'Freigeschaltet durch „Das gebrochene Geflecht“.',
  },
  cat_sanctuary: {
    id: 'cat_sanctuary', kind: 'building_cat', catId: 'sanctuary', quest: 'eightNames',
    name: 'Heiligtümer, Schreine & Wissen',
    hint: 'Freigeschaltet durch „Die achte Frau im Register“.',
  },
  cat_decor: {
    id: 'cat_decor', kind: 'building_cat', catId: 'decor', quest: 'eightNames',
    name: 'Dekorationen, Banner & Lichter',
    hint: 'Freigeschaltet durch „Die achte Frau im Register“.',
  },
  cat_husbandry: {
    id: 'cat_husbandry', kind: 'building_cat', catId: 'husbandry', quest: 'crownListens',
    name: 'Stallungen, Gehege & Karawanen',
    hint: 'Freigeschaltet durch „Die Krone hört zu“.',
  },
  cat_defense: {
    id: 'cat_defense', kind: 'building_cat', catId: 'defense', quest: 'beyondTheVeil',
    name: 'Wehranlagen, Türme & Mauern',
    hint: 'Freigeschaltet durch „Nähte im Schleier“.',
  },
  cat_workshop: {
    id: 'cat_workshop', kind: 'building_cat', catId: 'workshop', quest: 'songFromTheDeep',
    name: 'Meister-Baupläne & Uldrun-Stil',
    hint: 'Freigeschaltet durch „Das Lied aus der Tiefe“.',
  },

  // ── Funktionen, Rezepte & Handwerk ──────────────────────────────────────────
  feat_reforge: {
    id: 'feat_reforge', kind: 'feature', quest: 'eightNames',
    name: 'Affix-Prägung & Veredelung',
    hint: 'Freigeschaltet durch „Die achte Frau im Register“.',
  },
  feat_alchemy: {
    id: 'feat_alchemy', kind: 'feature', quest: 'eightNames',
    name: 'Kräutergarten & Elixier-Rezepte',
    hint: 'Freigeschaltet durch „Die achte Frau im Register“.',
  },
  feat_caravan: {
    id: 'feat_caravan', kind: 'feature', quest: 'crownListens',
    name: 'Karawanen-Handelsrouten',
    hint: 'Freigeschaltet durch „Die Krone hört zu“.',
  },
  feat_master_recipes: {
    id: 'feat_master_recipes', kind: 'feature', quest: 'beyondTheVeil',
    name: 'Meister- & Unique-Schmiederezepte',
    hint: 'Freigeschaltet durch „Nähte im Schleier“.',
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
  },
  feat_rift_attunement: {
    id: 'feat_rift_attunement', kind: 'feature', quest: 'handUnderArdun',
    name: 'Geflechtriss-Einstimmung & Echo-Resonanz',
    hint: 'Freigeschaltet durch „Der Umriss einer Hand“ (Akt IV).',
  },
  feat_royal_charter: {
    id: 'feat_royal_charter', kind: 'feature', quest: 'tactmasterChoir',
    name: 'Freibrief der Provinzen (Handel & Schutz)',
    hint: 'Freigeschaltet durch „Der Taktmeister von Malsken“ (Akt IV).',
  },
  feat_ulrek_legacy: {
    id: 'feat_ulrek_legacy', kind: 'feature', quest: 'kingBeneathStone',
    name: 'Ulreks Vermächtnis (Meisterstufe Uldrun)',
    hint: 'Freigeschaltet durch „Der König unter dem Stein“ (Akt IV).',
  },
};

const CAT_TO_UNLOCK = Object.fromEntries(
  Object.values(UNLOCK_DEFS)
    .filter((d) => d.kind === 'building_cat' && d.catId)
    .map((d) => [d.catId, d.id])
);

export class UnlockSystem {
  _ensure(c = G.character) {
    if (!c) return null;
    if (!c.unlocks || typeof c.unlocks !== 'object') {
      c.unlocks = { granted: {}, all: false };
    }
    if (!c.unlocks.granted || typeof c.unlocks.granted !== 'object') {
      c.unlocks.granted = {};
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

  /** Schaltet eine einzelne ID dauerhaft frei und benachrichtigt den Spieler. */
  grant(id, { silent = false } = {}) {
    const def = UNLOCK_DEFS[id];
    const u = this._ensure();
    if (!def || !u) return false;
    if (u.granted[id]) return false;
    u.granted[id] = true;
    if (!silent) {
      G.ui?.toast?.(`Freigeschaltet: ${def.name}`, 4.5);
    }
    G.events?.emit?.('unlock:granted', { id, def });
    G.save?.write?.('character');
    return true;
  }

  /** Entzieht eine einzelne ID (für Tests im Admin-Panel). */
  revoke(id) {
    const u = this._ensure();
    if (!u || !u.granted[id]) return false;
    delete u.granted[id];
    G.events?.emit?.('unlock:revoked', { id });
    G.save?.write?.('character');
    return true;
  }

  /** Schaltet alle Inhalte frei oder hebt den Admin-Override wieder auf. */
  setAll(flag = true) {
    const u = this._ensure();
    if (!u) return;
    u.all = !!flag;
    G.events?.emit?.('unlock:all', { all: u.all });
    G.save?.write?.('character');
  }

  /** Alle zu einer Quest gehörenden Freischaltungen aktivieren. */
  grantForQuest(questId, opts = {}) {
    let n = 0;
    for (const def of Object.values(UNLOCK_DEFS)) {
      if (def.quest === questId && this.grant(def.id, opts)) n++;
    }
    return n;
  }

  /** Übersicht aller Freischaltungen inkl. aktuellem Status. */
  list() {
    return Object.values(UNLOCK_DEFS).map((def) => ({ ...def, unlocked: this.has(def.id) }));
  }
}
