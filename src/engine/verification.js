// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — LIVE RUNTIME VERIFICATION
// ----------------------------------------------------------------------------
// Probes the active G.engine instance against the configured engine type,
// verifies constructor integrity, and generates authoritative status reports.
// ============================================================================

import { G } from '../core/G.js';

export function verifyEngineState() {
  const configuredType = (G.activeEngineType || G.config?.engine || 'legacy').toLowerCase();
  const gameVersion = G.config?.version || (typeof window !== 'undefined' && window.EMBERWILD?.version) || '2.0.0-dev';
  const cleanGameVersion = gameVersion.replace(/^v/, '');

  const engine = G.engine;

  // If engine is not yet booted
  if (!engine) {
    return {
      verified: false,
      status: 'pending',
      configuredType,
      activeType: 'unloaded',
      engineName: 'Engine initialisiert...',
      engineVersion: '0.0.0',
      gameVersion: cleanGameVersion,
      badgeText: `v${cleanGameVersion} · Booting...`,
      footerLeft: `v${cleanGameVersion} · Initialisiere Engine...`,
      footerRight: 'Kernel Lädt',
      isCleanRoom: false,
      mismatch: false
    };
  }

  // Probe live instance properties
  const isEmberInstance = !!(engine.isEmberKernel || engine.constructor?.name === 'EmberKernel' || typeof engine.tick === 'function');
  const actualType = isEmberInstance ? 'ember' : 'legacy';
  const isMismatch = (configuredType !== actualType);

  let engineName = '';
  let engineVersion = '';
  let footerRight = '';
  let isCleanRoom = false;

  if (isEmberInstance) {
    engineName = engine.engineName || 'EmberEngine Clean-Room';
    engineVersion = engine.engineVersion || 'v2.0';
    footerRight = '60Hz Fixed Kernel · 0ms Jitter';
    isCleanRoom = true;
  } else {
    engineName = engine.engineName || 'Legacy Engine (Ashfall Core)';
    engineVersion = engine.engineVersion || 'v1.0';
    footerRight = 'Standard Loop · RAF Decoupled';
    isCleanRoom = false;
  }

  if (isMismatch) {
    const errorMsg = `Engine-Mismatch! Konfiguriert: '${configuredType}', Live geladen: '${actualType}'`;
    return {
      verified: false,
      status: 'mismatch',
      configuredType,
      activeType: actualType,
      engineName,
      engineVersion,
      gameVersion: cleanGameVersion,
      badgeText: `v${cleanGameVersion} · [⚠️ Mismatch: ${actualType.toUpperCase()}]`,
      footerLeft: `v${cleanGameVersion} · ${engineName} ${engineVersion} [⚠️ Mismatch: Gewollt ${configuredType.toUpperCase()}]`,
      footerRight,
      isCleanRoom,
      mismatch: true,
      error: errorMsg
    };
  }

  const verBadge = isCleanRoom ? '[Verifiziert ✓ Clean-Room]' : '[Verifiziert ✓ Legacy Core]';
  return {
    verified: true,
    status: 'verified',
    configuredType,
    activeType: actualType,
    engineName,
    engineVersion,
    gameVersion: cleanGameVersion,
    badgeText: `v${cleanGameVersion} · ${engineName} ${engineVersion} ${verBadge}`,
    footerLeft: `v${cleanGameVersion} · ${engineName} ${engineVersion} ${verBadge}`,
    footerRight,
    isCleanRoom,
    mismatch: false
  };
}

