// Mitgelieferte Dungeons. Neuer Dungeon: im Editor „Als Datei sichern“, die Datei hierher legen und ihren Namen in FILES
// eintragen. Eigene Settings, die er benutzt, stecken in derselben Datei.
const FILES = ['vergessene-gruft.json'];

const load = async (n) => { try { const r = await fetch(new URL('./' + n, import.meta.url)); const j = r.ok ? await r.json() : null; if (j?.emberwild === 'dungeon') return j; throw new Error(r.ok ? 'kein Dungeon' : r.status); } catch (e) { console.error(`[dungeon] ${n} ist nicht lesbar`, e); return null; } };
const all = (await Promise.all(FILES.map(load))).filter(Boolean);

export const SHIPPED = all.map((j) => j.dungeon);
export const SHIPPED_THEMES = all.flatMap((j) => j.themes || []);
