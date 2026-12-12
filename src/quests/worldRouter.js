// Dynamische Weltreise-Routen für Akt-III-Quests über ganz Ardun.
// Wählt beim ersten Bedarf noch unbesuchte Provinzen aus dem Weltmanifest (nach Reich und Gefahrenstufe)
// und speichert sie fest im Charakter (character.questTargets), damit Quests den Spieler gezielt über die
// gesamte Karte zu neuen Dörfern, Städten und Dungeons führen, statt alte Orte zu wiederholen.
import { G } from '../core/G.js';
import { loadWorld, world as worldManifest } from '../data/worldIndex.js';

export const QUEST_ROUTE_SPECS = {
  brokenWeave_1:    { stateId: 1, minDanger: 1, preferBurg: true }, // Brannmark (erstes Dorf)
  brokenWeave_2:    { stateId: 1, minDanger: 2, preferBurg: true }, // Brannmark (zweite Provinz)
  eightNames_1:     { stateId: 4, minDanger: 2, preferBurg: true }, // Stille Lande (Ordensprovinz)
  crownListens_1:   { stateId: 3, minDanger: 2, preferBurg: true }, // Malsken (Kronprovinz)
  beyondTheVeil_1:  { stateId: 6, minDanger: 3, preferBurg: true }, // Mondrach (Schleier-Rand)
  handUnderArdun_1: { stateId: 6, minDanger: 3, preferBurg: true }, // Mondrach (frischer Mörtel)
  tactmasterChoir_1:{ stateId: 3, minDanger: 3, preferBurg: true }, // Malsken (bedrohte Provinz)
  wildTamer_1:      { stateId: 1, minDanger: 1, preferBurg: true }, // Brannmark (Nebenquest Tierwelt)
};

function ensureStore() {
  const c = G.character;
  if (!c) return null;
  if (!c.questTargets || typeof c.questTargets !== 'object') c.questTargets = {};
  return c.questTargets;
}

function summarize(p) {
  return {
    pid: p.id,
    name: p.name,
    fullName: p.fullName || p.name,
    stateId: p.stateId,
    stateName: p.stateName || '',
    biome: p.biome || '',
    burg: p.burg || '',
    pole: p.pole || null,
  };
}

/**
 * Weist einem Quest-Schlüssel eine noch nicht belegte, möglichst unbesuchte Provinz zu.
 */
export async function assignQuestProvince(key) {
  const store = ensureStore();
  if (!store) return null;
  if (store[key]?.pid) return store[key];

  const m = worldManifest() || await loadWorld().catch(() => null);
  if (!m?.provinces?.length) return null;

  const spec = QUEST_ROUTE_SPECS[key] || {};
  const used = new Set(Object.values(store).map((t) => t?.pid).filter(Boolean));
  const visited = new Set(Object.keys(G.character?.provinceProfiles || {}).map(Number));

  let pool = m.provinces.filter((p) => p.status === 'active' && p.id !== 1 && !used.has(p.id));
  if (spec.stateId) {
    const byState = pool.filter((p) => p.stateId === spec.stateId);
    if (byState.length) pool = byState;
  }
  if (spec.preferBurg) {
    const withBurg = pool.filter((p) => !!p.burg);
    if (withBurg.length) pool = withBurg;
  }
  if (spec.minDanger) {
    const dangerFit = pool.filter((p) => (p.dangerLevel || 1) >= spec.minDanger);
    if (dangerFit.length) pool = dangerFit;
  }
  const unvisited = pool.filter((p) => !visited.has(p.id));
  if (unvisited.length) pool = unvisited;

  if (!pool.length) return null;
  // Deterministisch-variabel nach Charakter-ID/Name + Schlüssel
  const salt = String(G.character?.id || G.character?.name || 'hero') + ':' + key;
  let h = 2166136261;
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619);
  const picked = pool[(h >>> 0) % pool.length];

  const entry = summarize(picked);
  store[key] = entry;
  G.save?.write?.('character');
  return entry;
}

/** Synchrones Nachschlagen eines bereits zugewiesenen Ziels. */
export function getQuestProvince(key) {
  return G.character?.questTargets?.[key] || null;
}

/** Prüft, ob der Held gerade in der zugewiesenen Zielprovinz steht. */
export function matchesCurrentProvince(key) {
  if (G.world?.id !== 'province') return false;
  const curId = +(G.playerZone?.id || G.character?.playerZone?.id || 0);
  const target = getQuestProvince(key);
  return !!target && curId === +target.pid;
}

/** Lesbarer Ortsname für Chronik, HUD und Dialoge. */
export function questProvinceLabel(key) {
  const t = getQuestProvince(key);
  if (!t) return null;
  return t.stateName ? `${t.fullName} (${t.stateName})` : t.fullName;
}

/** Initialisiert alle Akt-III-Ziele, sobald Weltmanifest & Charakter bereit sind. */
export async function ensureAllAct3Targets() {
  if (!G.character) return;
  for (const key of Object.keys(QUEST_ROUTE_SPECS)) {
    await assignQuestProvince(key);
  }
}
