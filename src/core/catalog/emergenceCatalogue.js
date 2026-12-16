/**
 * ============================================================================
 * EMBERWILD EMERGENCE CATALOGUE & DIRECTOR CONFIGURATION
 * ============================================================================
 * Central, admin-configurable catalog of all emergent world events in the
 * Wendelauen & wilderness zones, including multi-wave rosters, rewards,
 * spawn weights, level gates, and build-zone clearance rules.
 * ============================================================================
 */
import { G } from '../G.js';

const STORAGE_KEY = 'emberwild_emergences_v1';
const CONFIG_KEY = 'emberwild_emergence_cfg_v1';

export const EMERGENCE_CATEGORIES = [
  { id: 'invasion', label: 'Invasion & Angriff',    color: '#ff7a59' },
  { id: 'ambush',   label: 'Überfall & Geleit',     color: '#f5b95b' },
  { id: 'anomaly',  label: 'Geflecht-Anomalie',     color: '#9b87ff' },
  { id: 'plague',   label: 'Natur & Sporenseuche',  color: '#63d997' },
  { id: 'champion', label: 'Welt-Champion & Boss',  color: '#ff5268' },
];

export const EMERGENCE_ENEMY_TYPES = [
  { id: 'ghoul',         label: 'Glut-Ghul / Plünderer' },
  { id: 'ghoulCharred',  label: 'Verkohlter Witherling' },
  { id: 'archer',        label: 'Knochen- / Glut-Schütze' },
  { id: 'knight',        label: 'Schwarzer Ritter / Gardist' },
  { id: 'knightMolten',  label: 'Geschmolzener Koloss / Brecher' },
  { id: 'shieldbearer',  label: 'Schildwächter' },
  { id: 'skeleton',      label: 'Knochenjäger (Feind-Skelett)' },
];

export const DEFAULT_DIRECTOR_CONFIG = {
  enabled: true,
  firstCheckSec: 35,
  checkIntervalSec: 80,
  triggerChance: 0.55,
  defaultBuildClearance: 30, // Minimum distance (m) from any player-built structure or active claim
};

export const DEFAULT_EMERGENCES = [
  {
    id: 'ash_pack_invasion',
    name: 'Glutbrut-Invasion',
    category: 'invasion',
    areaId: 'greyfields',
    enabled: true,
    weight: 22,
    minLevel: 1,
    duration: 300,
    cooldown: 180,
    minBuildClearance: 30,
    locationHint: 'Unbebaute Weiten der Wendelauen',
    desc: 'Ein organisierter Kriegstrupp der Glutbrut dringt aus dem Nebel in die offenen Wiesen vor.',
    startAlert: 'Die Angreifer formieren sich in den unbebauten Feldern.',
    waves: [
      {
        kicker: 'Welle 1 · Vorhut',
        title: 'Plünderer der Glutbrut',
        enemies: [
          { type: 'ghoul', rank: 'normal', name: 'Glut-Plünderer', count: 3 },
          { type: 'archer', rank: 'normal', name: 'Glutbrut-Schütze', count: 1 },
        ],
      },
      {
        kicker: 'Welle 2 · Hauptmacht',
        title: 'Die Glut-Vorhut stürmt vor',
        enemies: [
          { type: 'ghoulCharred', rank: 'normal', name: 'Glut-Witherling', count: 2 },
          { type: 'archer', rank: 'normal', name: 'Glutbrut-Scharfschütze', count: 2 },
          { type: 'knight', rank: 'normal', name: 'Glut-Vorhutritter', count: 1 },
        ],
      },
      {
        kicker: 'Welle 3 · Kriegsfürst',
        title: 'Der Glutbrut-Kriegsfürst erscheint',
        enemies: [
          { type: 'knight', rank: 'champion', name: 'Glutbrut-Kriegsfürst', count: 1 },
          { type: 'knight', rank: 'normal', name: 'Schwarzer Gardist', count: 2 },
          { type: 'ghoulCharred', rank: 'normal', name: 'Feuer-Plünderer', count: 1 },
        ],
      },
    ],
    reward: { xp: 350, gold: 130, wood: 90, stone: 75, iron: 55, essence: 45 },
  },
  {
    id: 'caravan_ambush',
    name: 'Karawanen-Überfall',
    category: 'ambush',
    areaId: 'greyfields',
    enabled: true,
    weight: 18,
    minLevel: 1,
    duration: 240,
    cooldown: 160,
    minBuildClearance: 28,
    locationHint: 'Handelsweg in den Wendelauen',
    desc: 'Wegelagerer und Asche-Plünderer haben einen Versorgungswagen auf dem freien Feld eingekesselt.',
    startAlert: 'Hilferufe hallen über den Handelsweg!',
    waves: [
      {
        kicker: 'Überfall · Hinterhalt',
        title: 'Plünderer im Unterholz',
        enemies: [
          { type: 'ghoul', rank: 'normal', name: 'Asche-Wegelagerer', count: 3 },
          { type: 'archer', rank: 'normal', name: 'Straßen-Schütze', count: 2 },
        ],
      },
      {
        kicker: 'Überfall · Anführer',
        title: 'Der Räuberhauptmann greift ein',
        enemies: [
          { type: 'knight', rank: 'champion', name: 'Räuberhauptmann Vex', count: 1 },
          { type: 'archer', rank: 'normal', name: 'Armbrust-Wegelagerer', count: 2 },
        ],
      },
    ],
    reward: { xp: 280, gold: 210, wood: 60, stone: 40, iron: 45, essence: 25 },
  },
  {
    id: 'spore_outbreak',
    name: 'Aschesporen-Ausbruch',
    category: 'plague',
    areaId: 'greyfields',
    enabled: true,
    weight: 16,
    minLevel: 2,
    duration: 240,
    cooldown: 170,
    minBuildClearance: 32,
    locationHint: 'Verwilderte Senke der Wendelauen',
    desc: 'Giftige Glutsporen brechen aus einer Erdspalte und locken mutierte Schattenkreaturen an.',
    startAlert: 'Gelbgrüne Sporenwolken steigen im offenen Gelände auf.',
    waves: [
      {
        kicker: 'Ausbruch · Sporenwolke',
        title: 'Verseuchte Sporenläufer',
        enemies: [
          { type: 'ghoulCharred', rank: 'normal', name: 'Sporen-Schleicher', count: 4 },
        ],
      },
      {
        kicker: 'Ausbruch · Brutkern',
        title: 'Der Sporen-Hüter erwacht',
        enemies: [
          { type: 'shieldbearer', rank: 'rare', name: 'Ältester Sporenträger', count: 1 },
          { type: 'ghoulCharred', rank: 'normal', name: 'Sporen-Brütling', count: 3 },
        ],
      },
    ],
    reward: { xp: 310, gold: 95, wood: 50, stone: 40, iron: 30, essence: 110 },
  },
  {
    id: 'veil_rift_surge',
    name: 'Geflecht-Resonanzsturm',
    category: 'anomaly',
    areaId: 'greyfields',
    enabled: true,
    weight: 16,
    minLevel: 3,
    duration: 270,
    cooldown: 210,
    minBuildClearance: 34,
    locationHint: 'Instabile Ley-Kreuzung',
    desc: 'Ein lokaler Riss im Vaelith-Geflecht entlädt arkane Blitze und zieht verzerrte Echo-Wächter an.',
    startAlert: 'Das Geflecht vibriert – ein Resonanzriss öffnet sich!',
    waves: [
      {
        kicker: 'Anomalie · Erster Impuls',
        title: 'Echo-Schützen aus dem Riss',
        enemies: [
          { type: 'archer', rank: 'normal', name: 'Riss-Schütze', count: 3 },
          { type: 'ghoulCharred', rank: 'normal', name: 'Geflecht-Schatten', count: 2 },
        ],
      },
      {
        kicker: 'Anomalie · Resonanz-Wächter',
        title: 'Hüter des zerrissenen Schleiers',
        enemies: [
          { type: 'knight', rank: 'rare', name: 'Schleier-Klinge', count: 1 },
          { type: 'knight', rank: 'normal', name: 'Echo-Wächter', count: 2 },
        ],
      },
    ],
    reward: { xp: 400, gold: 150, wood: 30, stone: 60, iron: 50, essence: 140 },
  },
  {
    id: 'bone_raiders',
    name: 'Knochenjäger-Streifzug',
    category: 'invasion',
    areaId: 'greyfields',
    enabled: true,
    weight: 15,
    minLevel: 2,
    duration: 220,
    cooldown: 160,
    minBuildClearance: 28,
    locationHint: 'Nördliche Hügelkette',
    desc: 'Ein rascher Stoßtrupp untoter Knochenjäger streift durch das unbesiedelte Grasland.',
    startAlert: 'Klirrende Rüstungen erklingen zwischen den Hügeln.',
    waves: [
      {
        kicker: 'Streifzug · Späher',
        title: 'Knochenjäger-Spähtrupp',
        enemies: [
          { type: 'skeleton', rank: 'normal', name: 'Knochenjäger', count: 3 },
          { type: 'archer', rank: 'normal', name: 'Knochen-Bogenschütze', count: 2 },
        ],
      },
      {
        kicker: 'Streifzug · Jägermeister',
        title: 'Der Knochen-Hauptmann rückt nach',
        enemies: [
          { type: 'knight', rank: 'champion', name: 'Knochen-Hauptmann', count: 1 },
          { type: 'skeleton', rank: 'normal', name: 'Grab-Krieger', count: 3 },
        ],
      },
    ],
    reward: { xp: 320, gold: 140, wood: 40, stone: 70, iron: 85, essence: 40 },
  },
  {
    id: 'ember_colossus',
    name: 'Erwachter Glut-Koloss',
    category: 'champion',
    areaId: 'greyfields',
    enabled: true,
    weight: 10,
    minLevel: 5,
    duration: 300,
    cooldown: 320,
    minBuildClearance: 36,
    locationHint: 'Offene Aschelichtung',
    desc: 'Ein uralter, von Glut-Erz durchzogener Koloss erhebt sich aus der Tiefe und erschüttert das Tal.',
    startAlert: 'Der Boden bebt – ein gewaltiger Glut-Koloss ist erwacht!',
    waves: [
      {
        kicker: 'Welt-Champion',
        title: 'Der Glut-Koloss von den Auen',
        enemies: [
          { type: 'knightMolten', rank: 'miniboss', name: 'Glut-Koloss der Tiefe', count: 1 },
          { type: 'ghoulCharred', rank: 'normal', name: 'Schlacken-Diener', count: 3 },
        ],
      },
    ],
    reward: { xp: 560, gold: 280, wood: 60, stone: 130, iron: 120, essence: 95 },
  },
  {
    id: 'cursed_shrine',
    name: 'Verderbter Wegschrein',
    category: 'anomaly',
    areaId: 'greyfields',
    enabled: true,
    weight: 14,
    minLevel: 3,
    duration: 240,
    cooldown: 190,
    minBuildClearance: 30,
    locationHint: 'Alter Feldstein-Pfad',
    desc: 'Dunkle Runen haben einen alten Wegschrein verdorben. Vernichte die herbeigerufenen Wächter, um ihn zu läutern.',
    startAlert: 'Ein kalter Schatten legt sich über einen alten Feldschrein.',
    waves: [
      {
        kicker: 'Läuterung · Wächter',
        title: 'Fluchträger des Schreins',
        enemies: [
          { type: 'skeleton', rank: 'normal', name: 'Schrein-Kultist', count: 3 },
          { type: 'archer', rank: 'normal', name: 'Runen-Schütze', count: 2 },
        ],
      },
      {
        kicker: 'Läuterung · Bannbrecher',
        title: 'Wächter des Verderbens',
        enemies: [
          { type: 'knight', rank: 'rare', name: 'Verderbter Templer', count: 1 },
          { type: 'ghoulCharred', rank: 'normal', name: 'Asche-Akolyth', count: 2 },
        ],
      },
    ],
    reward: { xp: 360, gold: 120, wood: 45, stone: 90, iron: 40, essence: 125 },
  },
  {
    id: 'merchant_escort',
    name: 'Gestrandeter Kaelor-Krämer',
    category: 'ambush',
    areaId: 'greyfields',
    enabled: true,
    weight: 13,
    minLevel: 4,
    duration: 240,
    cooldown: 220,
    minBuildClearance: 28,
    locationHint: 'Östlicher Grenzpfad',
    desc: 'Ein Relikt-Krämer mit gebrochener Achse wird von Schattenjägern bedrängt. Schlage die Angreifer zurück!',
    startAlert: 'Leuchtsignale aus Kaelor-Kristall blitzen über den Wiesen auf!',
    waves: [
      {
        kicker: 'Rettung · Erste Welle',
        title: 'Relikt-Diebe im Anmarsch',
        enemies: [
          { type: 'ghoul', rank: 'normal', name: 'Gieriger Plünderer', count: 4 },
          { type: 'archer', rank: 'normal', name: 'Hinterhalt-Schütze', count: 2 },
        ],
      },
      {
        kicker: 'Rettung · Elite-Dieb',
        title: 'Der Schatten-Heeler fordert die Fracht',
        enemies: [
          { type: 'knight', rank: 'champion', name: 'Schatten-Plünderer-Fürst', count: 1 },
          { type: 'skeleton', rank: 'normal', name: 'Söldner-Klinge', count: 2 },
        ],
      },
    ],
    reward: { xp: 390, gold: 320, wood: 50, stone: 50, iron: 75, essence: 70 },
  },
  {
    id: 'wild_stampede',
    name: 'Aufgescheuchtes Glut-Rudel',
    category: 'plague',
    areaId: 'greyfields',
    enabled: true,
    weight: 14,
    minLevel: 2,
    duration: 210,
    cooldown: 170,
    minBuildClearance: 30,
    locationHint: 'Südwestliches Grasland',
    desc: 'Ein von Aschefieber gepeinigtes Rudel durchstreift die unbebauten Wiesen.',
    startAlert: 'Wildes Heulen hallt durch das Tal!',
    waves: [
      {
        kicker: 'Rudel · Jäger',
        title: 'Fiebrige Meute',
        enemies: [
          { type: 'ghoul', rank: 'normal', name: 'Glut-Hetzer', count: 4 },
        ],
      },
      {
        kicker: 'Rudel · Leit-Bestie',
        title: 'Der Alpha-Reißer stürzt hervor',
        enemies: [
          { type: 'knightMolten', rank: 'champion', name: 'Alpha-Glutreißer', count: 1 },
          { type: 'ghoul', rank: 'normal', name: 'Rudel-Jäger', count: 2 },
        ],
      },
    ],
    reward: { xp: 300, gold: 110, wood: 80, stone: 35, iron: 35, essence: 65 },
  },
  {
    id: 'hollow_herald',
    name: 'Vorbote des Risses',
    category: 'champion',
    areaId: 'greyfields',
    enabled: true,
    weight: 9,
    minLevel: 6,
    duration: 300,
    cooldown: 340,
    minBuildClearance: 36,
    locationHint: 'Ferne Tal-Lichtung',
    desc: 'Ein Hohepriester des Bruchs kanalisiert dunkle Resonanz und ruft Elite-Gardisten aus dem Riss.',
    startAlert: 'Ein tiefes, metallisches Dröhnen verkündet einen Vorboten des Risses!',
    waves: [
      {
        kicker: 'Vorbote · Leibgarde',
        title: 'Bann-Garde des Herolds',
        enemies: [
          { type: 'knight', rank: 'normal', name: 'Riss-Gardist', count: 2 },
          { type: 'archer', rank: 'normal', name: 'Schleier-Scharfschütze', count: 2 },
        ],
      },
      {
        kicker: 'Vorbote · Konfrontation',
        title: 'Der Vorbote des Risses erscheint',
        enemies: [
          { type: 'knight', rank: 'miniboss', name: 'Vorbote des Gebrochenen Schleiers', count: 1 },
          { type: 'ghoulCharred', rank: 'normal', name: 'Riss-Diener', count: 3 },
        ],
      },
    ],
    reward: { xp: 620, gold: 310, wood: 70, stone: 95, iron: 110, essence: 165 },
  },
];

export class EmergenceCatalogue {
  constructor() {
    this._items = new Map();
    this._config = { ...DEFAULT_DIRECTOR_CONFIG };
    this._load();
  }

  _load() {
    this._items.clear();
    for (const def of DEFAULT_EMERGENCES) {
      this._items.set(def.id, JSON.parse(JSON.stringify(def)));
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr) && arr.length > 0) {
            this._items.clear();
            for (const item of arr) {
              if (item?.id) this._items.set(item.id, item);
            }
          }
        }
        const rawCfg = localStorage.getItem(CONFIG_KEY);
        if (rawCfg) {
          this._config = { ...DEFAULT_DIRECTOR_CONFIG, ...JSON.parse(rawCfg) };
        }
      }
    } catch (e) {
      console.warn('[EmergenceCatalogue] Fallback to defaults:', e);
    }
  }

  _save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this._items.values())));
      }
    } catch (e) { /* ignore */ }
  }

  getConfig() { return { ...this._config }; }

  saveConfig(partial) {
    this._config = { ...this._config, ...(partial || {}) };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(this._config));
      }
    } catch (e) { /* ignore */ }
    G.events?.emit?.('emergence:configChanged', this._config);
    return this.getConfig();
  }

  getAll() { return Array.from(this._items.values()); }
  get(id) { return this._items.get(id) || null; }

  getEnabled(areaId = 'greyfields', playerLevel = 1) {
    return this.getAll().filter((e) =>
      e.enabled !== false &&
      (!areaId || !e.areaId || e.areaId === areaId) &&
      (e.minLevel || 1) <= (playerLevel || 1)
    );
  }

  pickWeighted(areaId = 'greyfields', playerLevel = 1, cooldownMap = null) {
    const now = Date.now();
    let pool = this.getEnabled(areaId, playerLevel).filter((e) => {
      if (!cooldownMap) return true;
      const until = cooldownMap.get(e.id) || 0;
      return now >= until;
    });
    if (!pool.length) pool = this.getEnabled(areaId, playerLevel);
    if (!pool.length) return null;

    const totalW = pool.reduce((s, e) => s + Math.max(1, Number(e.weight) || 10), 0);
    let r = Math.random() * totalW;
    for (const e of pool) {
      r -= Math.max(1, Number(e.weight) || 10);
      if (r <= 0) return e;
    }
    return pool[pool.length - 1];
  }

  save(data) {
    if (!data || !data.id) return { success: false, error: 'Keine gültige Emergenz-ID.' };
    const cleanId = String(data.id).trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const record = {
      id: cleanId,
      name: data.name || cleanId,
      category: data.category || 'invasion',
      areaId: data.areaId || 'greyfields',
      enabled: data.enabled !== false,
      weight: Math.max(1, Math.min(100, Number(data.weight) || 15)),
      minLevel: Math.max(1, Math.min(50, Number(data.minLevel) || 1)),
      duration: Math.max(60, Number(data.duration) || 240),
      cooldown: Math.max(30, Number(data.cooldown) || 180),
      minBuildClearance: Math.max(10, Number(data.minBuildClearance) || 30),
      locationHint: data.locationHint || 'Unbebaute Wildnis der Wendelauen',
      desc: data.desc || '',
      startAlert: data.startAlert || 'Ein neues Weltereignis beginnt!',
      waves: Array.isArray(data.waves) && data.waves.length ? data.waves : [
        { kicker: 'Welle 1', title: 'Angreifer erscheinen', enemies: [{ type: 'ghoul', rank: 'normal', name: 'Glut-Plünderer', count: 3 }] },
      ],
      reward: {
        xp: Number(data.reward?.xp) || 250,
        gold: Number(data.reward?.gold) || 100,
        wood: Number(data.reward?.wood) || 0,
        stone: Number(data.reward?.stone) || 0,
        iron: Number(data.reward?.iron) || 0,
        essence: Number(data.reward?.essence) || 0,
      },
      lastModified: Date.now(),
    };
    this._items.set(cleanId, record);
    this._save();
    G.events?.emit?.('emergence:catalogueChanged', { id: cleanId });
    return { success: true, item: record };
  }

  remove(id) {
    if (!this._items.has(id)) return false;
    this._items.delete(id);
    this._save();
    return true;
  }

  resetDefaults() {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(CONFIG_KEY);
    }
    this._config = { ...DEFAULT_DIRECTOR_CONFIG };
    this._load();
    return this.getAll();
  }
}

export const emergenceCatalogue = new EmergenceCatalogue();
