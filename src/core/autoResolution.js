// Automatische Auflösung: hält das Bild flüssig, indem bei zu langen Bildzeiten weniger Bildpunkte gezeichnet werden.
// Gemessen (Iris Xe, Full HD, Wendelauen): Schatten, Lichter und Leuchten kosten je 1–2 ms, die Zahl der Bildpunkte dagegen
// 16 ms (×1), 35 ms (×1,5) und 59 ms (×2). Deshalb ist die Auflösung der Regler, der wirkt.
//
// Ablauf: Mittelwert über 50 Bilder. Zu langsam → eine Stufe kleiner. Hilft auch die kleinste nicht (der Prozessor bremst oder der
// Bildschirm gibt den Takt vor) → zurück und eine Weile Ruhe. Läuft es lange rund → vorsichtig eine Stufe größer.
import { G } from './G.js';
import { ORDER } from '../engine/core/gameLoop.js';

const STEPS = [1, 0.88, 0.77, 0.67, 0.58];
const SLOW = 0.0195;          // unter ~51 Bildern je Sekunde wird verkleinert
const FINE = 0.0175;          // ab ~57 Bildern je Sekunde gilt es als rund
const WINDOW = 50, SETTLE = 25;
const KEY = 'ew_auto_resolution';

export class AutoResolution {
  constructor() { this.step = 0; this._resetWindow(); this.trial = null; this.holdUntil = 0; this.goodT = 0; this.upWait = 60; this.downWait = 120; }

  init() {
    G.autoResolution = this;
    this.off = G.params?.get('autores') === '0';
    this._recall();
    G.events.on('quality:changed', () => { this._recall(); this.trial = null; this.holdUntil = 0; this.upWait = 60; this.downWait = 120; });
    G.events.on('settings:changed', ({ key } = {}) => { if (key === 'autoResolution' || key === 'renderScale') { this.trial = null; this.holdUntil = 0; if (!this.on && this.step) this._go(0); } });
    G.events.on('area:enter', () => { this._resetWindow(); this.skip = 150; this.trial = null; });
    G.loop.add('autoResolution', ORDER.ui + 2, (dt) => this.update(dt), { real: true });
  }

  get on() { return !this.off && G.settings?.get('autoResolution') !== false; }
  /** Faktor auf die Auflösung, 0.58..1 */
  get scale() { return this.on ? STEPS[this.step] : 1; }

  _resetWindow() { this.sum = 0; this.n = 0; this.skip = SETTLE; }
  _store() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  /** Die gefundene Stufe gilt je Qualitätsstufe auch beim nächsten Start. */
  _recall() { const v = this._store()[G.quality?.name]; this.step = Number.isInteger(v) && STEPS[v] ? v : 0; this._resetWindow(); }
  _go(step) {
    this.step = step;
    this._resetWindow();
    try { localStorage.setItem(KEY, JSON.stringify({ ...this._store(), [G.quality.name]: step })); } catch { /* kein Speicher */ }
    G.engine?.resize?.();
  }

  update(dt) {
    if (!this.on || G.state !== 'playing' || document.hidden || !(dt > 0)) return;
    if (this.skip > 0) { this.skip--; return; }
    if (dt > 0.2) return;                          // einzelner Ladehänger, kein Dauerzustand
    this.sum += dt; this.n++;
    if (this.n < WINDOW) return;
    const avg = this.sum / this.n, now = G.time.realNow;
    this.sum = 0; this.n = 0;
    if (this.trial) {
      const { from, before, up } = this.trial;
      // Bei festem Bildtakt (60 → 30 Hz) bleibt eine einzelne Stufe oft ohne sichtbare Wirkung: erst ganz unten aufgeben
      if (!up && avg > before * 0.94 && this.step < STEPS.length - 1) { this._go(this.step + 1); return; }
      this.trial = null;
      if (up ? avg > SLOW : avg > before * 0.94) {
        // kleiner brachte nichts bzw. größer war zu viel: zurück und warten
        this._go(from);
        this.holdUntil = now + (up ? this.upWait : this.downWait);
        if (up) this.upWait = Math.min(960, this.upWait * 2); else this.downWait = Math.min(1800, this.downWait * 3);
        return;
      }
    }
    if (now < this.holdUntil) return;
    if (avg > SLOW && this.step < STEPS.length - 1) {
      this.goodT = 0;
      this.trial = { from: this.step, before: avg, up: false };
      this._go(this.step + 1);
    } else if (avg < FINE && this.step > 0) {
      this.goodT += avg * WINDOW;
      if (this.goodT < this.upWait) return;
      this.goodT = 0;
      this.trial = { from: this.step, before: avg, up: true };
      this._go(this.step - 1);
    } else this.goodT = 0;
  }
}
