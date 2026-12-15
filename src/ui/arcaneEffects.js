// Älterer Einstieg der HUD-Effekte. Die Effekte leben jetzt im arkanen UI-Kit (src/ui/kit/effects.js, G.uiEffects);
// dieses Modul bleibt als Weiterleitung, damit bestehende Aufrufer (burst, ring, tick) unverändert funktionieren.
import { loadCSS } from './dom.js';
import { initKit, uiEffects } from './kit/index.js';

export const arcaneEffects = {
  init() { loadCSS('arcane-ui', './src/ui/styles/arcaneUI.css?v=2'); initKit(); return uiEffects; },
  tick: (dt, low) => uiEffects.tick(dt, low),
  burst: (t, c, n) => uiEffects.burst(t, c, n),
  ring: (t, c) => uiEffects.ring(t, c),
};
