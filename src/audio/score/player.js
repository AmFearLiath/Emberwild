// Spielt einen Song ab: live im Spiel, im Studio (Änderungen klingen sofort) und offline für die WAV-Ausgabe.
// Noten werden in kleinen Scheiben kurz im Voraus geplant; der Song darf sich zwischen zwei Scheiben beliebig ändern.
import { mulberry32, dbGain } from '../dsp.js';
import { INST, VARIANTS } from './instruments.js';
import { PPQ, HALLS, barTicks, partTicks } from './song.js';
import { bank } from './bank.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), CAP = 84, SLICE = 12;
const REL = { wind: 0.12, string: 0.16, pluck: 0.8, voice: 0.3, brass: 0.16, bell: 4, keys: 0.22, drum: 4 };
export const release = (t) => { const i = INST[t.inst]; return t.rel ?? (i.type === 'kit' ? 6 : REL[i.fam] * (i.type === 'hold' && t.players > 2 ? 2.2 : 1)); };

/** Raumklang: frühe Wände, dann dichter Nachhall, dessen Höhen schneller verklingen. */
const halls = new Map();
function impulse(ctx, kind) {
  const id = `${kind}@${ctx.sampleRate}`; if (halls.has(id)) return halls.get(id);
  const [, sec, decay, damp] = HALLS[kind] || HALLS.halle, sr = ctx.sampleRate, n = Math.round(sec * sr), b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr }), r = mulberry32(77);
  const pre = Math.round((0.006 + sec * 0.006) * sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0, hp = 0, px = 0;
    for (let i = pre; i < n; i++) { const t = i / n, k = 1 - Math.exp(-TAU * (9500 * Math.pow(1 - t, 2.2 + damp * 3) + 700) / sr); lp += ((r() * 2 - 1) - lp) * k; hp = 0.995 * (hp + lp - px); px = lp; d[i] = hp * Math.pow(1 - t, decay) * Math.min(1, (i - pre) / (0.012 * sr)); }
    for (let k = 0; k < 9; k++) { const i = Math.round((0.004 + Math.pow(r(), 1.4) * 0.055 * Math.min(1.6, sec)) * sr); if (i < n) d[i] += (r() < 0.5 ? -1 : 1) * 0.7 * (1 - k / 12); }
  }
  let e = 0; for (let c = 0; c < 2; c++) for (const v of b.getChannelData(c)) e += v * v;
  const g = 1 / Math.sqrt(e / 2); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= g; }
  halls.set(id, b); return b;
}
const TAU = Math.PI * 2;

export class SongPlayer {
  /** o: { level, repeats (0 = endlos), part (nur diesen Abschnitt wiederholen), meters, seed, onend } */
  constructor(ctx, out, song, o = {}) {
    this.ctx = ctx; this.song = song; this.o = o; this.level = o.level ?? 0; this.rand = mulberry32(o.seed ?? 5);
    this.chan = new Map(); this.voices = new Set(); this.started = false; this.done = false; this.marks = [];
    this.at = { i: 0, tick: 0, round: 0 }; this.time = 0; this.missed = 0;
    const c = ctx;
    this.sum = c.createGain(); this.sum.gain.value = dbGain(song.vol || 0);
    this.fade = c.createGain(); this.sum.connect(this.fade); this.fade.connect(out);
    this.hallIn = c.createGain(); this.conv = c.createConvolver(); this.conv.normalize = false; this.conv.buffer = impulse(c, song.hall); this.hallKind = song.hall;
    this.hallIn.connect(this.conv); this.conv.connect(this.sum);
    this.echoIn = c.createGain(); this.echo = c.createDelay(2); const fb = c.createGain(), lp = c.createBiquadFilter(); fb.gain.value = 0.36; lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.echoIn.connect(this.echo); this.echo.connect(lp); lp.connect(fb); fb.connect(this.echo); lp.connect(this.sum); lp.connect(this.hallIn);
    if (o.meters) { this.meter = c.createAnalyser(); this.meter.fftSize = 2048; this.meter.smoothingTimeConstant = 0.78; this.sum.connect(this.meter); }
    this.sync(true);
  }

  // ------------------------------------------------------------------------------------------------ Spuren
  _channel(t) {
    let ch = this.chan.get(t.id); if (ch) return ch;
    const c = this.ctx; ch = { in: c.createGain(), lo: c.createBiquadFilter(), hi: c.createBiquadFilter(), vol: c.createGain(), pan: c.createStereoPanner(), hall: c.createGain(), echo: c.createGain(), on: true, last: new Map(), hit: 0 };
    ch.lo.type = 'lowshelf'; ch.lo.frequency.value = 240; ch.hi.type = 'highshelf'; ch.hi.frequency.value = 3200; ch.vol.gain.value = 0;
    ch.in.connect(ch.lo); ch.lo.connect(ch.hi); ch.hi.connect(ch.vol); ch.vol.connect(ch.pan); ch.pan.connect(this.sum); ch.pan.connect(ch.hall); ch.pan.connect(ch.echo); ch.hall.connect(this.hallIn); ch.echo.connect(this.echoIn);
    if (this.o.meters) { ch.an = c.createAnalyser(); ch.an.fftSize = 512; ch.pan.connect(ch.an); }
    this.chan.set(t.id, ch); return ch;
  }
  /** Wie laut ist die Spur auf der jetzigen Stufe? */
  _stage(t) { return clamp(this.level - t.from + 1, 0, 1) * clamp(t.to - this.level + 1, 0, 1); }
  /** Mischung aus dem Song übernehmen (nach jeder Änderung und bei Stufenwechsel). */
  sync(instant = false) {
    const s = this.song, t0 = this.ctx.currentTime, set = (p, v, tc = 0.04) => { if (instant) p.value = v; else if (p._v !== v) { p.cancelScheduledValues(t0); p.setTargetAtTime(v, t0, tc); } p._v = v; };
    const solo = s.tracks.some((t) => t.solo), ids = new Set();
    for (const t of s.tracks) {
      ids.add(t.id); const c = this._channel(t), st = this.o.full ? 1 : this._stage(t), on = (solo ? t.solo : !t.mute) ? st * st * (3 - 2 * st) : 0;
      c.on = on > 0.01; set(c.vol.gain, dbGain(t.vol) * on, c._st === st ? 0.04 : 0.45); c._st = st;
      set(c.pan.pan, t.pan); set(c.hall.gain, t.hall * t.hall * 1.5); set(c.echo.gain, t.echo * t.echo * 1.2); set(c.lo.gain, t.low); set(c.hi.gain, t.high);
    }
    for (const [id, c] of this.chan) if (!ids.has(id)) { for (const n of ['in', 'lo', 'hi', 'vol', 'pan', 'hall', 'echo']) c[n].disconnect(); this.chan.delete(id); }
    set(this.sum.gain, dbGain(s.vol || 0)); set(this.echo.delayTime, clamp(60 / s.bpm * 0.75, 0.05, 1.9));
    if (s.hall !== this.hallKind) { this.hallKind = s.hall; this.conv.buffer = impulse(this.ctx, s.hall); }
  }
  setLevel(l) { l = clamp(l, 0, 3); if (Math.abs(l - this.level) < 0.015 && l !== Math.round(l)) return; if (l === this.level) return; this.level = l; this.sync(); }

  // ------------------------------------------------------------------------------------------------ Zeit
  get tickSec() { const s = this.song; return 60 / (s.bpm * (1 + (s.rush || 0) * this.level / 3)) / PPQ; }
  start(when = this.ctx.currentTime + 0.06, at = {}) { this.time = when; Object.assign(this.at, at); this.started = true; this.done = false; }
  /** Springen: alle klingenden Töne enden weich. */
  seek(i, tick = 0) { const t = this.ctx.currentTime; for (const v of [...this.voices]) this._end(v, t, 0.04); this.at.i = i; this.at.tick = tick; this.time = t + 0.05; this.marks = []; for (const c of this.chan.values()) c.last.clear(); }
  /** Was klingt gerade? { i: Stelle im Ablauf, part, tick } */
  where(t = this.ctx.currentTime) {
    while (this.marks.length > 1 && this.marks[1].t <= t) this.marks.shift();
    const m = this.marks[0]; if (!m) return { i: this.at.i, part: this.o.part || this.song.order[this.at.i], tick: this.at.tick };
    return { i: m.i, part: m.part, tick: Math.max(0, Math.min(m.tick + (t - m.t) / m.sec, m.max)) };
  }

  /** Bis zum Zeitpunkt until planen. */
  schedule(until) {
    if (!this.started || this.done) return;
    const now = this.ctx.currentTime; if (this.time < now - 0.4 && !this.o.offline) this.time = now + 0.05;      // Fenster schlief: nicht nachholen
    while (this.time < until) {
      const s = this.song, A = this.at; if (A.i >= s.order.length) A.i = 0;
      const part = this.o.part && s.parts.some((p) => p.id === this.o.part) ? this.o.part : s.order[A.i], len = partTicks(s, part);
      if (A.tick >= len) {
        A.tick = 0;
        if (!this.o.part) { A.i++; if (A.i >= s.order.length) { A.i = 0; A.round++; if (this.o.repeats && A.round >= this.o.repeats) { this.done = true; this.end = this.time; return; } } }
        continue;
      }
      const sec = this.tickSec, n = Math.min(SLICE, len - A.tick);
      this.marks.push({ t: this.time, i: A.i, part, tick: A.tick, sec, max: len }); if (this.marks.length > 400) this.marks.shift();
      this._slice(s, part, A.tick, A.tick + n, sec);
      A.tick += n; this.time += n * sec;
    }
  }
  _slice(s, part, a, b, sec) {
    for (const t of s.tracks) {
      const list = s.notes[t.id]?.[part]; if (!list) continue;
      const c = this.chan.get(t.id); if (!c || (!c.on && !this.o.full)) continue;
      let strum = 0, prev = -1;
      for (const e of list) {
        if (e[0] < a) continue; if (e[0] >= b) break;
        strum = e[0] === prev ? strum + 1 : 0; prev = e[0];
        const sw = s.swing && e[0] % PPQ === PPQ / 2 ? s.swing * PPQ / 6 : 0, j = (t.human || 0) / 1000;
        const at = this.time + (e[0] - a + sw) * sec + 0.02 + (this.rand() - 0.5) * 2 * j + strum * t.strum / 1000;
        this.note(t, e[2], clamp(e[3] * (1 + (this.rand() - 0.5) * Math.min(0.3, j * 10)), 0.03, 1), at, e[1] * sec, true);
      }
    }
  }

  /** Einen Ton anschlagen. len in Sekunden; liefert die Stimme oder null, wenn der Ton noch gerechnet wird. */
  note(t, pitch, vel, at, len, melodic = false) {
    const inst = INST[t.inst], c = this._channel(t), kit = inst.type === 'kit', hold = inst.type === 'hold', row = kit ? t.rows?.[pitch] : null;
    if (row?.mute) return null;
    const m = kit ? pitch : pitch + t.oct * 12, nv = VARIANTS(inst); c.rr = ((c.rr || 0) + 1 + (this.rand() < 0.3 ? 1 : 0)) % nv;
    const e = bank.get(t, m, c.rr) || (nv > 1 ? bank.get(t, m, 0) : null); if (!e) { this.missed++; return null; }
    const x = this.ctx; at = Math.max(at, x.currentTime); c.hit = at;
    if (!this.o.offline && this.voices.size >= CAP) { let o = null; for (const v of this.voices) if (!o || v.end < o.end) o = v; if (o) this._end(o, x.currentTime, 0.03); }
    const src = x.createBufferSource(), g = x.createGain(); src.buffer = e.buf;
    src.playbackRate.value = kit ? 1 + (this.rand() - 0.5) * 0.02 : Math.pow(2, (m - e.zone + (this.rand() - 0.5) * 0.05) / 12);
    // Stärke: Lautheit und Helligkeit
    const amp = Math.pow(vel, 1.55) * 1.5 * (row ? dbGain(row.vol || 0) : 1); let head = g;
    if (vel < 0.82 && !kit) { const f = x.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = clamp(1500 * Math.pow(2, vel * 4.2) + m * 12, 700, 15000); f.connect(g); src.connect(f); head = f; } else src.connect(g);
    const solo = hold && t.players <= 2; let off = 0, att = 0.002;
    if (solo && melodic && t.legato) {           // gebunden: der neue Ton setzt ohne Anstoß ein, der alte geht darin auf
      for (const [p, v] of c.last) if (Math.abs(v.end - at) < 0.07 && !v.gone) { off = 0.09; att = 0.045; if (p !== pitch) this._end(v, at + 0.01, 0.07); }
    }
    const G = g.gain; G.setValueAtTime(0, at); G.linearRampToValueAtTime(amp * (hold && len > 1 ? 1 - t.swell * 0.3 : 1), at + att);
    if (hold && len > 1 && t.swell > 0) { G.linearRampToValueAtTime(amp, at + att + len * 0.45); G.linearRampToValueAtTime(amp * (1 - t.swell * 0.35), at + len); }
    if (hold && e.loop) { src.loop = true; src.loopStart = e.loop[0]; src.loopEnd = e.loop[1]; }
    g.connect(c.in); src.start(at, off);
    const v = { src, g, head, end: at + len, gone: false, t: t.id }, rel = release(t);
    this.voices.add(v); src.onended = () => { this.voices.delete(v); try { g.disconnect(); } catch (err) { /* schon getrennt */ } };
    if (melodic && solo) { c.last.set(pitch, v); if (c.last.size > 6) for (const [p, w] of c.last) if (w.end < at - 0.2) c.last.delete(p); }
    if (Number.isFinite(len) && (hold || at + len + rel * 2 < at + e.buf.duration)) this._end(v, at + Math.max(0.03, len), rel, true); else if (!hold) v.end = at + e.buf.duration;
    return v;
  }
  _end(v, at, rel, planned = false) {
    if (v.gone) return; const G = v.g.gain; at = Math.max(at, this.ctx.currentTime);
    if (!planned) { v.gone = true; if (G.cancelAndHoldAtTime) G.cancelAndHoldAtTime(at); else { G.cancelScheduledValues(at); G.setValueAtTime(G.value, at); } }
    G.setTargetAtTime(0, at, Math.max(0.004, rel / 3)); try { v.src.stop(at + rel * 1.8 + 0.02); } catch (e) { /* schon zu Ende */ }
    if (!planned) v.end = at;
  }
  /** Gespielte Taste loslassen (Studio). */
  off(v, t) { if (v) this._end(v, this.ctx.currentTime, release(t)); }

  stop(fade = 1.5) {
    if (this.stopped) return; this.stopped = true; this.started = false; this.done = true;
    const t = this.ctx.currentTime, g = this.fade.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
    for (const v of this.voices) try { v.src.stop(t + fade + 0.05); } catch (e) { /* schon zu Ende */ }
    this.dead = t + fade + 0.1;
  }
  dispose() { for (const v of this.voices) try { v.src.stop(); } catch (e) { /* schon zu Ende */ } this.voices.clear(); for (const n of [this.fade, this.sum, this.hallIn, this.conv, this.echoIn, this.echo]) try { n.disconnect(); } catch (e) { /* schon getrennt */ } this.chan.clear(); }
}

/** Song als Datei rechnen: ein Durchlauf des Ablaufs und Nachklang. → AudioBuffer */
export async function bounce(song, { level = 1, rate = 44100, progress, onstep, part = null } = {}) {
  await bank.load(song, { ms: 90000, progress });
  const probe = part ? partTicks(song, part) : song.order.reduce((n, id) => n + partTicks(song, id), 0), sec = probe / PPQ * 60 / song.bpm + 5;
  const c = new OfflineAudioContext(2, Math.ceil(sec * rate), rate), lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.15; lim.knee.value = 3; lim.connect(c.destination);
  const p = new SongPlayer(c, lim, song, { level, repeats: 1, offline: true, part });
  // sekundenweise planen: lägen alle Noten gleichzeitig im Graphen, rechnete der Browser sehr lange
  const last = part ? sec - 4.95 - 0.001 : Infinity; p.start(0.05); p.schedule(Math.min(1.5, last));
  for (let t = 1; t < sec - 1; t++) c.suspend(t).then(() => { p.schedule(Math.min(t + 1.5, last)); onstep?.(t / sec); c.resume(); });
  return c.startRendering();
}
export { barTicks };
