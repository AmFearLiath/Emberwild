// Arkanes UI-Kit: ein Einstieg für alle Fenster und Anzeigen.
//   import { initKit, gauge, slot, medallion, banner, roots, runeStrip, divider, plaque, uiEffects } from './kit/index.js';
// initKit() lädt kit.css, setzt die gemeinsamen Bildvariablen (--tw-frame, --tw-leather, --tw-plaque, --tw-flourish)
// und startet die Effektebene (G.uiEffects). Mehrfacher Aufruf ist harmlos.
import { loadCSS } from '../dom.js';
import { setArtVars } from '../inventory/panelStyle.js';
import { uiEffects, installFxDebug } from './effects.js';

export * from './components.js';
export * from './art.js';
export { uiEffects, FX_COLORS } from './effects.js';

let ready = false;
export function initKit() {
  if (ready) return uiEffects;
  ready = true;
  loadCSS('ui-kit', './src/ui/kit/kit.css?v=4');
  try { setArtVars(); } catch (e) { console.warn('[kit] art vars', e); }
  uiEffects.init();
  installFxDebug();
  return uiEffects;
}
