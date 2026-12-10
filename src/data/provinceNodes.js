// Knoten des Geflechts, einer je Provinz (Weltkonzept Ardun §5, §7.2; Story-Bibel: Bruch und Versiegelung).
// Löst die zwölf Schreintypen aus der ersten Fassung ab: world_manifest.json behält sein Feld `shrine`
// (tools/compile_worldmap.js bleibt unverändert), provinceNode(p) legt darüber `p.node`:
//  * Art (aus shrine.type) mit Namen je Sprache und dem Segen, den der klingende Knoten in seiner Provinz gibt,
//  * Zustand: 'sealed' (versiegelt), 'broken' (gebrochen, wehrt sich härter) oder 'ringing' (klingt).
// Der Zustand steht im Charakter (character.nodes[provinzId]), nicht im Manifest, damit er Neuladen und Reisen übersteht.
import { G } from '../core/G.js';

const lang = () => (G.i18n?.locale || G.lang || 'de').startsWith('en') ? 'en' : 'de';

/** Arten der Knoten: Name (nach „Knoten“), Segen als Text und als Werte für G.stats. */
export const NODE_TYPES = {
  flame: { de: 'der Ersten Flamme', en: 'of the First Flame', stats: { fireDmgPct: 15, physDmgPct: 10 },
    bonus: { de: '+15% Feuer-, +10% Waffenschaden', en: '+15% fire, +10% weapon damage' } },
  ash: { de: 'der Ewigen Asche', en: 'of the Eternal Ash', stats: { resAll: 10, potionPct: 20 },
    bonus: { de: '+10% Widerstände, +20% Trankwirkung', en: '+10% resistances, +20% potion effect' } },
  iron: { de: 'des Eisernen Willens', en: 'of the Iron Will', stats: { armorPct: 15, blockChance: 5 },
    bonus: { de: '+15% Rüstung, +5% Blockchance', en: '+15% armour, +5% block chance' } },
  bone: { de: 'der Gebeine', en: 'of the Bones', stats: { minionLifePct: 25, minionDmgPct: 15 },
    bonus: { de: '+25% Leben und +15% Schaden der Diener', en: '+25% minion life, +15% minion damage' } },
  wrath: { de: 'des Zorns', en: 'of Wrath', stats: { critChance: 6, critDmg: 15 },
    bonus: { de: '+6% Krit. Trefferchance, +15% Krit. Schaden', en: '+6% crit chance, +15% crit damage' } },
  frost: { de: 'des Frostwinds', en: 'of the Frost Wind', stats: { frostDmgPct: 15, moveSpeedPct: 5 },
    bonus: { de: '+15% Kälteschaden, +5% Lauftempo', en: '+15% cold damage, +5% movement speed' } },
  storm: { de: 'der Stürme', en: 'of the Storms', stats: { atkSpeedPct: 8, castSpeedPct: 8 },
    bonus: { de: '+8% Angriffs- und Zaubertempo', en: '+8% attack and cast speed' } },
  blood: { de: 'des Blutes', en: 'of Blood', stats: { lifeSteal: 3, lifeOnKill: 10 },
    bonus: { de: '+3% Lebensraub, +10 Leben je Tötung', en: '+3% life steal, +10 life per kill' } },
  shadow: { de: 'der Schatten', en: 'of Shadows', stats: { shadowDmgPct: 15, dmgReductionPct: 4 },
    bonus: { de: '+15% Schattenschaden, 4% weniger erlittener Schaden', en: '+15% shadow damage, 4% less damage taken' } },
  nature: { de: 'des Uralten Hains', en: 'of the Ancient Grove', stats: { lifePct: 10, goldFind: 15 },
    bonus: { de: '+10% Leben, +15% Goldfund', en: '+10% life, +15% gold find' } },
  light: { de: 'der Morgendämmerung', en: 'of the Dawn', stats: { lifeRegen: 4, xpPct: 10 },
    bonus: { de: '+4 Leben pro Sekunde, +10% Erfahrung', en: '+4 life per second, +10% experience' } },
  spirit: { de: 'der Seelenwanderer', en: 'of the Soulwalkers', stats: { resourceRegen: 2, cdrPct: 6 },
    bonus: { de: '+2 Ressource pro Sekunde, 6% kürzere Abklingzeiten', en: '+2 resource per second, 6% shorter cooldowns' } },
};
const TYPE_IDS = Object.keys(NODE_TYPES);

/** Startprovinz: Ihre Knoten sind die drei aus Akt II (Welkmoor, Rabenklamm, Hügelgräber). */
export const HOME_PROVINCE = 1;

/** Zustand ohne Eintrag im Charakter: etwa jeder dritte Knoten ist gebrochen, der Rest versiegelt. */
function defaultState(id) {
  const h = (Math.imul((id | 0) + 17, 2654435761) >>> 0) % 3;
  return h === 0 ? 'broken' : 'sealed';
}

export function nodeState(pid) {
  if (pid == null) return 'sealed';
  if (+pid === HOME_PROVINCE) return G.quests?.state?.('threeNodes') === 'done' ? 'ringing' : 'sealed';
  return G.character?.nodes?.[pid] || defaultState(+pid);
}

export function setNodeState(pid, state) {
  const c = G.character;
  if (!c || pid == null) return;
  (c.nodes || (c.nodes = {}))[pid] = state;
}

/** p.node für eine Provinz (Manifest-Eintrag oder gespeicherte playerZone) anlegen bzw. auffrischen. */
export function provinceNode(p) {
  if (!p) return null;
  const L = lang();
  const type = NODE_TYPES[p.shrine?.type] ? p.shrine.type : TYPE_IDS[((p.id | 0) + 11) % TYPE_IDS.length];
  const T = NODE_TYPES[type];
  const of = +p.id === HOME_PROVINCE ? (L === 'en' ? 'the Wendelauen' : 'der Wendelauen') : (L === 'en' ? p.name : `von ${p.name}`);
  const name = L === 'en' ? `Node ${T.en}, ${of}` : `Knoten ${T.de} ${of}`;
  const node = p.node || (p.node = {});
  Object.assign(node, { id: `node_p${p.id}`, type, name, bonus: T.bonus[L], stats: T.stats, state: nodeState(p.id) });
  return node;
}

/** Text zum Zustand (Karte, Reisefenster, Anzeige am Knoten). */
export function nodeStateLabel(state) {
  const t = (k, d) => { const v = G.t?.(k); return v && v !== k ? v : d; };
  if (state === 'ringing') return t('pnode.state_ringing', 'Klingt');
  if (state === 'broken') return t('pnode.state_broken', 'Gebrochen');
  return t('pnode.state_sealed', 'Versiegelt');
}
