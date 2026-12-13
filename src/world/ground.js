// Bodenhöhe der laufenden Ebene. Die Spiellogik rechnet flach: jede Höhe (Geschoss, Effekt, Licht) zählt „über dem Boden".
// Nur wer zeichnet, legt die Bodenhöhe dazu. Gebiete ohne Höhen (nav.ground fehlt) liefern überall 0.
import { G } from '../core/G.js';

/** Höhe des Bodens an einem Punkt (Meter). */
export function groundY(x, z) {
  const n = G.nav;
  return n && n.ground ? n.ground(x, z) : 0;
}
