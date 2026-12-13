// Vorrat gerechneter Töne. Alle Songs teilen ihn sich; lange nicht gespielte Töne werden verworfen.
import { INST, BAKED, VARIANTS, zoneOf } from './instruments.js';

const LIMIT = 170e6;                                    // Bytes, dann wird aufgeräumt
const now = () => performance.now();
const baked = (t) => { const o = {}; for (const k of Object.keys(BAKED)) if (t[k] != null) o[k] = Math.round(t[k] * 100) / 100; return o; };

class Bank {
  constructor() { this.map = new Map(); this.queue = []; this.workers = []; this.bytes = 0; this.rendered = 0; this.errors = 0; this.wait = new Set(); }

  _key(t, zone, v) { const p = baked(t); return `${t.inst}|${zone}|${v}|${p.players}|${p.bright}|${p.vib}|${p.noise}|${p.wide}`; }
  /** Ton holen; fehlt er, wird er bestellt und null geliefert. → { buf, loop, zone } */
  get(t, note, v = 0) {
    const inst = INST[t.inst]; if (!inst) return null;
    const zone = zoneOf(inst, note), key = this._key(t, zone, v), e = this.map.get(key);
    if (e) { e.used = now(); return e.buf ? e : null; }
    this._order(key, { id: t.inst, note: zone, v, p: baked(t) });
    return null;
  }
  _order(key, job, first = false) {
    const e = { key, zone: job.note, buf: null, loop: null, used: now(), size: 0 };
    this.map.set(key, e); this.queue[first ? 'unshift' : 'push']({ key, ...job }); this._pump();
    return e;
  }

  /** Alle Töne eines Songs vorbereiten. parts: nur diese Abschnitte. Löst auf, wenn alles da ist (oder nach ms). */
  load(song, { parts = null, ms = 30000, progress } = {}) {
    const keys = new Set();
    for (const t of song.tracks) {
      const inst = INST[t.inst]; if (!inst) continue;
      for (const [pid, list] of Object.entries(song.notes[t.id] || {})) {
        if (parts && !parts.includes(pid)) continue;
        for (const e of list) for (let v = 0; v < VARIANTS(inst); v++) {
          const zone = zoneOf(inst, e[2] + t.oct * 12), key = this._key(t, zone, v); if (keys.has(key)) continue; keys.add(key);
          const x = this.map.get(key); if (x) x.used = now(); else this._order(key, { id: t.inst, note: zone, v, p: baked(t) });
        }
      }
    }
    return new Promise((res) => {
      const w = { keys, n: keys.size, res, progress, check: () => { for (const k of w.keys) if (this.map.get(k)?.buf || !this.map.has(k)) w.keys.delete(k); progress?.(w.n ? 1 - w.keys.size / w.n : 1); if (!w.keys.size) { clearTimeout(w.t); this.wait.delete(w); res(true); } } };
      w.t = setTimeout(() => { this.wait.delete(w); res(false); }, ms); this.wait.add(w); w.check();
    });
  }

  _start() {
    if (this.workers.length || this.local) return;
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2));
    try {
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), r = { w, busy: 0, jobs: new Map() };
        w.onmessage = (e) => { r.busy--; r.jobs.delete(e.data.key); this._store(e.data); this._pump(); };
        w.onerror = (e) => { e.preventDefault?.(); console.warn('[musik] Rechenhelfer ausgefallen, rechne nebenher', e.message || ''); this.local = true; for (const x of this.workers) { this.queue.push(...x.jobs.values()); x.w.terminate(); } this.workers = []; this._pump(); };
        this.workers.push(r);
      }
    } catch (e) { this.local = true; }
  }
  _pump() {
    if (!this.queue.length) return;
    this._start();
    if (this.local) { if (!this._t) this._t = setTimeout(async () => { const { renderTone } = await import('./render.js'); this._t = 0; const j = this.queue.shift(); if (j) { try { this._store({ key: j.key, ...renderTone(j) }); } catch (e) { this._store({ key: j.key, err: e.message }); } } this._pump(); }, 12); return; }
    for (const r of this.workers) while (r.busy < 2 && this.queue.length) { const j = this.queue.shift(); r.busy++; r.jobs.set(j.key, j); r.w.postMessage(j); }
  }
  _store(m) {
    const e = this.map.get(m.key);
    if (m.err) { this.errors++; console.warn('[musik] Ton nicht rechenbar', m.key, m.err); this.map.delete(m.key); }
    else if (e) {
      const { RATE } = this; const b = new AudioBuffer({ numberOfChannels: m.ch.length, length: m.ch[0].length, sampleRate: RATE });
      m.ch.forEach((c, i) => b.copyToChannel(c, i));
      e.buf = b; e.loop = m.loop; e.size = m.ch.length * m.ch[0].length * 4; this.bytes += e.size; this.rendered++;
    }
    for (const w of [...this.wait]) if (w.keys.has(m.key)) w.check();
    if (this.bytes > LIMIT) this._tidy();
  }
  _tidy() {
    const old = [...this.map.values()].filter((e) => e.buf && now() - e.used > 45000).sort((a, b) => a.used - b.used);
    while (this.bytes > LIMIT * 0.75 && old.length) { const e = old.shift(); this.bytes -= e.size; this.map.delete(e.key); }
  }
  stats() { return { toene: this.map.size, mb: Math.round(this.bytes / 1e6), offen: this.queue.length + this.workers.reduce((n, w) => n + w.busy, 0), gerechnet: this.rendered, fehler: this.errors }; }
}
Bank.prototype.RATE = 32000;
export const bank = new Bank();
