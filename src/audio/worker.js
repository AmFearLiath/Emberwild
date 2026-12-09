// Emberwild audio — SFX render worker (module worker). Renders catalog recipes off the main thread and
// transfers the PCM back. Protocol: in {t:'job', key, id, v, sr} → out {t:'done', key, id, v, sr, ch, peak, lufs, nan, ms}
// or {t:'err', key, id, v, msg}.
import { CATALOG } from './catalog.js';
import { renderEntry } from './render.js';

self.onmessage = (ev) => {
  const m = ev.data;
  if (!m || m.t !== 'job') return;
  try {
    const e = CATALOG[m.id];
    if (!e) throw new Error('unknown id ' + m.id);
    const r = renderEntry(e, m.v, m.sr || e.sr);
    self.postMessage({ t: 'done', key: m.key, id: m.id, v: m.v, sr: r.sr, ch: r.ch, peak: r.peak, lufs: r.lufs, nan: r.nan, ms: r.ms },
      r.ch.map((c) => c.buffer));
  } catch (err) {
    self.postMessage({ t: 'err', key: m.key, id: m.id, v: m.v, msg: String((err && err.stack) || err) });
  }
};
self.postMessage({ t: 'ready' });
