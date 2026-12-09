// Emberwild GameLoop – eigene Implementierung (Engine-Paket E1, ersetzt core/loop.js aus ASHFALL und EmberKernel).
//
// Ablauf je Bild (requestAnimationFrame):
//   1. Echtzeit-Schritt messen (auf MAX_FRAME begrenzt), Zeitlupe und Treffer-Stopp anwenden.
//   2. Die Spielzeit dieses Bilds in Teilschritte von höchstens MAX_STEP aufteilen (höchstens MAX_STEPS). Bei hoher
//      Bildrate ist das genau ein Schritt mit variabler Länge; bei niedriger laufen mehrere Logik-Schritte, statt
//      dass das Spiel in Zeitlupe gerät oder schnelle Geschosse durch Wände springen.
//   3. Systeme in ORDER-Reihenfolge: Spielsysteme (sim) laufen in jedem Teilschritt, Echtzeit-Systeme (real: Kamera,
//      Oberfläche, Speichern) einmal im letzten Teilschritt. Tasten-Flanken (pressed/released) sehen Spielsysteme nur
//      im ersten Teilschritt, damit ein Tastendruck nie doppelt wirkt.
//   4. Rendern, Eingabe-Flanken verwerfen, Statistik.
//
// G.time: dt, realDt, now, realNow, frame, scale, steps; hitStop(s), slowMo(scale, s), hitStopping.
import { G, isSimState } from '../../core/G.js';

/** Kanonische Reihenfolge der Systeme (Zwischenwerte erlaubt). */
export const ORDER = {
  input: 0, spatial: 5, player: 10, skills: 20, companion: 30, monsters: 40, combat: 50, loot: 60,
  world: 70, quests: 80, rift: 85, demo: 88, fx: 90, camera: 100, lights: 110, audio: 120, ui: 130,
};

const MAX_FRAME = 0.1;      // längster Echtzeit-Schritt eines Bilds (s), z. B. nach einem Tab-Wechsel
const MAX_STEP = 1 / 30;    // längster Logik-Teilschritt (s)
const MAX_STEPS = 4;
const HIT_STOP_CAP = 0.15;

export class GameLoop {
  constructor() {
    this.systems = [];
    this.renderFn = null;
    this.running = false;
    this._raf = 0;
    this._prev = 0;
    this._freeze = 0;                                  // verbleibender Treffer-Stopp (s)
    this._slow = { scale: 1, left: 0, length: 0 };     // Zeitlupe
    this._renderFailed = false;

    this.stats = { fps: 0, frameMs: 16.7, cpuUpdate: 0, cpuRender: 0, cpuTotal: 0, worstMs: 0, steps: 1 };
    this.history = new Float32Array(120);
    this._histAt = 0;
    this._window = { time: 0, frames: 0, worst: 0 };

    const loop = this;
    G.time = {
      dt: 0, realDt: 0, now: 0, realNow: 0, frame: 0, scale: 1, steps: 1,
      /** Spielzeit für `s` Echtzeit-Sekunden anhalten (höchstens 0,15 s; überlappende Aufrufe nehmen das Maximum). */
      hitStop(s) { loop._freeze = Math.max(loop._freeze, Math.min(HIT_STOP_CAP, Math.max(0, s))); },
      /** Spielzeit für `s` Sekunden auf `scale` verlangsamen; das letzte Drittel blendet zurück auf 1. */
      slowMo(scale, s) { Object.assign(loop._slow, { scale: Math.min(1, Math.max(0.02, scale)), left: s, length: s }); },
      get hitStopping() { return loop._freeze > 0; },
    };
  }

  /**
   * System anmelden. fnOrSystem wird als fn(dt, realDt) aufgerufen (oder system.update(dt, realDt)).
   * opts.real: bekommt realDt als ersten Wert und läuft einmal pro Bild (Kamera, Oberfläche).
   * @returns {() => void} Abmelden
   */
  add(name, order, fnOrSystem, opts = {}) {
    const fn = typeof fnOrSystem === 'function' ? fnOrSystem : (dt, rdt) => fnOrSystem.update(dt, rdt);
    const entry = { name, order, fn, real: !!opts.real, ms: 0, errored: false };
    // stabil einsortieren: gleiche Ordnung behält die Anmeldereihenfolge
    let at = this.systems.length;
    while (at > 0 && this.systems[at - 1].order > order) at--;
    this.systems.splice(at, 0, entry);
    return () => { const i = this.systems.indexOf(entry); if (i >= 0) this.systems.splice(i, 1); };
  }

  setRender(fn) { this.renderFn = fn; }

  start() {
    if (this.running) return;
    this.running = true;
    this._prev = performance.now();
    const tick = (t) => {
      if (!this.running) return;
      this._raf = requestAnimationFrame(tick);
      this.frame(t);
    };
    this._raf = requestAnimationFrame(tick);
  }

  stop() { this.running = false; cancelAnimationFrame(this._raf); }

  /** Zeitlupen-Faktor dieses Bilds (mit weichem Auslaufen). */
  _timeScale(realDt) {
    const s = this._slow;
    if (s.left <= 0) return 1;
    s.left -= realDt;
    if (s.left <= 0) { s.left = 0; return 1; }
    const k = Math.min(1, (s.left / Math.max(0.001, s.length)) / 0.333);   // 1 bis ins letzte Drittel, dann → 0
    const ease = k * k * (3 - 2 * k);
    return 1 + (s.scale - 1) * ease;
  }

  /** Ein Bild ausführen. t = Zeitstempel von requestAnimationFrame (ms). */
  frame(t) {
    const time = G.time;
    let realDt = (t - this._prev) / 1000;
    this._prev = t;
    if (!(realDt > 0)) realDt = 0;
    realDt = Math.min(realDt, MAX_FRAME);

    const scale = this._timeScale(realDt);
    let gameDt = realDt * scale;
    if (this._freeze > 0) { this._freeze -= realDt; gameDt = 0; }
    if (!isSimState()) gameDt = 0;

    const steps = gameDt > 0 ? Math.min(MAX_STEPS, Math.ceil(gameDt / MAX_STEP - 1e-6)) : 1;
    const stepDt = gameDt > 0 ? Math.min(MAX_STEP, gameDt / steps) : 0;

    time.realDt = realDt;
    time.scale = scale;
    time.steps = steps;
    time.realNow += realDt;
    time.frame++;

    const input = G.input;
    const t0 = performance.now();
    for (let step = 0; step < steps; step++) {
      const last = step === steps - 1;
      time.dt = stepDt;
      time.now += stepDt;
      for (let i = 0; i < this.systems.length; i++) {
        const sys = this.systems[i];
        if (sys.real && !last) continue;
        if (input) input.edgesMuted = step > 0 && !sys.real;
        this._run(sys, sys.real ? realDt : stepDt, realDt);
      }
    }
    if (input) input.edgesMuted = false;
    const t1 = performance.now();

    if (this.renderFn) {
      try { this.renderFn(realDt); } catch (e) {
        if (!this._renderFailed) { this._renderFailed = true; console.error('[loop] Rendern fehlgeschlagen', e); }
      }
    }
    const t2 = performance.now();
    input?.endFrame();
    this._record(realDt, t1 - t0, t2 - t1, steps);
  }

  _run(sys, dt, realDt) {
    const start = performance.now();
    try {
      sys.fn(dt, realDt);
    } catch (e) {
      // ein fehlerhaftes System meldet sich einmal und läuft weiter – das Spiel bleibt bedienbar
      if (!sys.errored) { sys.errored = true; console.error(`[loop] System "${sys.name}" ist fehlgeschlagen`, e); }
    }
    sys.ms = sys.ms * 0.9 + (performance.now() - start) * 0.1;
  }

  _record(realDt, updateMs, renderMs, steps) {
    const st = this.stats;
    st.cpuUpdate = st.cpuUpdate * 0.92 + updateMs * 0.08;
    st.cpuRender = st.cpuRender * 0.92 + renderMs * 0.08;
    st.cpuTotal = st.cpuUpdate + st.cpuRender;
    st.steps = steps;
    const ms = realDt * 1000;
    st.frameMs = st.frameMs * 0.9 + ms * 0.1;
    this.history[this._histAt] = ms;
    this._histAt = (this._histAt + 1) % this.history.length;
    const w = this._window;
    w.time += realDt; w.frames++; w.worst = Math.max(w.worst, ms);
    if (w.time >= 0.5) {
      st.fps = w.frames / w.time;
      st.worstMs = w.worst;
      w.time = 0; w.frames = 0; w.worst = 0;
    }
  }

  /** Bildzeiten (ms), älteste zuerst (Entwickler-Diagramm). */
  historyOrdered() {
    const n = this.history.length;
    return Array.from({ length: n }, (_, i) => this.history[(this._histAt + i) % n]);
  }
}
