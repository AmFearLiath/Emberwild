// Protokoll der Verwaltung: hört ab dem Start des Spiels auf Ereignisse und Fehler, hält die letzten 400 Zeilen.
import { G } from '../core/G.js';
import { questCatalogue } from '../core/catalog/questCatalogue.js';

const MAX = 400;
const entries = [], subs = new Set();
let on = false;
/** kind: fehler | quest | welt | beute | konto | befehl | system */
export function note(kind, text) {
  const e = { t: Date.now(), kind, text: String(text).slice(0, 600) }, last = entries[entries.length - 1];
  if (last && last.text === e.text && last.kind === kind && kind !== 'befehl' && e.t - last.t < 1000) return;      // dasselbe Ereignis mehrfach gemeldet
  entries.push(e); if (entries.length > MAX) entries.shift();
  for (const f of subs) f(e);
}
export const log = { entries, subscribe: (f) => { subs.add(f); return () => subs.delete(f); }, clear: () => { entries.length = 0; } };

export function startLog() {
  if (on) return; on = true;
  const ev = (n, kind, f) => G.events?.on?.(n, (p) => { try { const s = f(p || {}); if (s) note(kind, s); } catch (e) { /* Protokoll stört nie */ } });
  ev('area:enter', 'welt', (p) => `Gebiet betreten: ${p.name || p.id}`);
  ev('node:rung', 'welt', (p) => `Knoten klingt: Provinz ${p.provinceId}`);
  ev('player:levelup', 'welt', (p) => `Stufe ${p.level ?? ''} erreicht`);
  ev('player:death', 'welt', (p) => `Held gefallen, ${p.goldLost || 0} Gold verloren`);
  const name = (id) => questCatalogue.getTitle(id, 'de') || id;
  ev('quest:updated', 'quest', (p) => (!p.questId || p.tracked ? '' : `${name(p.questId)}${p.available ? ' ist verfügbar' : p.step != null ? `: Abschnitt ${p.step + 1}${p.count ? `, Stand ${p.count}` : ''}` : p.reset ? ' zurückgesetzt' : ': Stand geändert'}`));
  ev('quest:completed', 'quest', (p) => `${name(p.questId)} abgeschlossen`);
  ev('pack:choice', 'quest', (p) => `${p.questId}: Antwort „${p.choice}“ bei „${p.step}“`);
  ev('saga:choice', 'quest', (p) => `Erzählung: Entscheidung ${p.choice || ''}`);
  ev('gold:changed', 'beute', (p) => (p.delta ? `Gold ${p.delta > 0 ? '+' : ''}${p.delta}${p.gold != null ? ` (jetzt ${p.gold})` : ''}` : ''));
  ev('save:written', 'system', (p) => `Gespeichert (${p.reason})${p.ok === false ? ', fehlgeschlagen' : ''}`);
  ev('auth:login', 'konto', (p) => `${p.user?.username} hat sich angemeldet`);
  ev('auth:register', 'konto', (p) => `Neues Konto: ${p.user?.username}`);
  if (typeof window !== 'undefined') {
    window.addEventListener('error', (e) => note('fehler', e.message || 'Unbekannter Fehler'));
    window.addEventListener('unhandledrejection', (e) => note('fehler', e.reason?.message || e.reason));
  }
  note('system', 'Protokoll läuft');
}
