// Umfeld für Prüfung und Anzeige der Questakten in der Verwaltung (dasselbe, was tools/quest.mjs auf der Kommandozeile baut).
import { QUESTS } from '../../data/text/quests.js';
import { PACKS } from '../../quests/packs/index.js';
import { check, context } from '../../quests/packs/validate.js';
import { loadWorld } from '../../data/worldIndex.js';
import { defineQuest, L } from '../../quests/packs/define.js';

let ready = null;
/** { provinces, ctx, reports: Map(id → Prüfbericht) } */
export function questContext() {
  return ready ||= (async () => {
    await loadSources();
    const provinces = {};
    try { const w = await loadWorld(); for (const p of w.provinces || w) provinces[p.id] = { id: p.id, name: p.name, realm: p.stateId, realmName: p.stateName, burg: p.burg?.name || null, danger: p.dangerLevel }; } catch (e) { console.error('[verwaltung] Weltkarte', e); }
    const raw = PACKS.map((q) => rawOf(q)), ctx = context(QUESTS, raw, provinces);
    return { provinces, ctx, reports: new Map(raw.map((q) => [q.id, check(q, ctx)])) };
  })();
}
/** Akte, wie sie in der Datei steht: ohne die von normalize() ergänzten Felder. */
const SOURCE = new Map();
export const rawOf = (q) => SOURCE.get(q.id) || q;
export async function loadSources() {
  await Promise.all(PACKS.map(async (q) => { if (!SOURCE.has(q.id)) SOURCE.set(q.id, (await import(`../../quests/packs/akten/${q.id}.js`)).default); }));
}

/** Text einer Akte-Datei auswerten (Entwurf). Läuft nur in diesem Browser. */
export async function readDraft(text) {
  const body = text.replace(/^\s*import\s.*$/gm, '');
  globalThis.__akte = { defineQuest, L };
  const url = URL.createObjectURL(new Blob([`const { defineQuest, L } = globalThis.__akte;\n${body}`], { type: 'text/javascript' }));
  try { return (await import(url)).default; } finally { URL.revokeObjectURL(url); }
}
