// Emberwild – Engine-Bericht für Titelbild (Fußzeile) und Admin-Oberfläche.
// Seit E1 gibt es genau eine Engine (engine/core/renderContext.js + gameLoop.js), daher kein Abgleich mehr zwischen
// "konfigurierter" und "geladener" Engine. isCleanRoom bleibt false, solange noch ASHFALL-Pakete im Spiel stecken
// (siehe documents/ENTWICKLUNGSPLAN_EMBERWILD.md, Abschnitt 0.2).
import { G } from '../core/G.js';
import { ENGINE_ID, ENGINE_NAME, ENGINE_VERSION } from './core/renderContext.js';

export function verifyEngineState() {
  const version = String(G.config?.version || (typeof window !== 'undefined' && window.EMBERWILD?.version) || '2.0.0-dev').replace(/^v/, '');
  const booted = !!G.engine && G.engine.engineId === ENGINE_ID;
  const name = booted ? ENGINE_NAME : 'Engine startet …';
  const engineVersion = booted ? ENGINE_VERSION : '';
  const label = `v${version} · ${name}${engineVersion ? ` ${engineVersion}` : ''}`;
  return {
    verified: booted,
    status: booted ? 'verified' : 'pending',
    configuredType: ENGINE_ID,
    activeType: booted ? ENGINE_ID : 'unloaded',
    engineName: name,
    engineVersion,
    gameVersion: version,
    badgeText: label,
    footerLeft: label,
    footerRight: booted ? `${G.loop?.stats?.fps ? Math.round(G.loop.stats.fps) + ' FPS · ' : ''}Teilschritt-Logik` : '',
    isCleanRoom: false,
    mismatch: false,
  };
}
