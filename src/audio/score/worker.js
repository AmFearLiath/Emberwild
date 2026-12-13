// Rechnet Töne für die Musik, damit das Bild nicht stockt. Auftrag { key, id, note, v, p } → { key, ch, loop }.
import { renderTone } from './render.js';
self.onmessage = ({ data: j }) => {
  try { const r = renderTone(j); self.postMessage({ key: j.key, ...r }, r.ch.map((c) => c.buffer)); } catch (e) { self.postMessage({ key: j.key, err: String(e?.message || e) }); }
};
