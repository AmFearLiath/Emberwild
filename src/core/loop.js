// Main loop: ordered update list, dt clamp, hit stop, slow motion, pause (ARCHITECTURE §1–2).
import { G, isSimState } from './G.js';

/** Canonical update order. Systems register with one of these (or a number in between). */
export const ORDER = {
  input: 0, spatial: 5, player: 10, skills: 20, companion: 30, monsters: 40, combat: 50, loot: 60,
  world: 70, quests: 80, rift: 85, demo: 88, fx: 90, camera: 100, lights: 110, audio: 120, ui: 130,
};

const MAX_DT = 1 / 20;
const MAX_REAL_DT = 0.1;

export class Loop {
  constructor() {
    this.systems = [];      // {name, order, fn, real, ms, errored}
    this.renderFn = null;
    this.running = false;
    this._raf = 0;
    this._last = 0;
    this._hitStop = 0;
    this._slow = { scale: 1, remain: 0, total: 0 };
    this.stats = { fps: 0, frameMs: 16.7, cpuUpdate: 0, cpuRender: 0, cpuTotal: 0, worstMs: 0 };
    this.history = new Float32Array(120); // frame ms history for the dev graph
    this._hIdx = 0;
    this._fpsAcc = 0; this._fpsN = 0; this._worst = 0;

    const loop = this;
    G.time = {
      dt: 0, realDt: 0, now: 0, realNow: 0, frame: 0, scale: 1,
      /** Freeze gameplay dt for `s` real seconds (cap 0.15 s, overlapping calls take the max). */
      hitStop(s) { loop._hitStop = Math.max(loop._hitStop, Math.min(0.15, Math.max(0, s))); },
      /** Slow gameplay to `scale` for `s` real seconds; eases back to 1 over the last third. */
      slowMo(scale, s) { loop._slow.scale = Math.max(0.02, Math.min(1, scale)); loop._slow.remain = s; loop._slow.total = s; },
      get hitStopping() { return loop._hitStop > 0; },
    };
  }

  /**
   * Register an update function.
   * @param {string} name
   * @param {number} order  see ORDER
   * @param {Function|{update: Function}} fnOrSystem  called as fn(dt, realDt)
   * @param {{real?: boolean}} [opts]  real: receive realDt as first argument (camera/UI)
   * @returns {() => void} unregister
   */
  add(name, order, fnOrSystem, opts = {}) {
    const fn = typeof fnOrSystem === 'function' ? fnOrSystem : (dt, rdt) => fnOrSystem.update(dt, rdt);
    const entry = { name, order, fn, real: !!opts.real, ms: 0, errored: false };
    this.systems.push(entry);
    this.systems.sort((a, b) => a.order - b.order);
    return () => { const i = this.systems.indexOf(entry); if (i >= 0) this.systems.splice(i, 1); };
  }

  setRender(fn) { this.renderFn = fn; }

  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    const tick = (t) => {
      if (!this.running) return;
      this._raf = requestAnimationFrame(tick);
      this.frame(t);
    };
    this._raf = requestAnimationFrame(tick);
  }

  stop() { this.running = false; cancelAnimationFrame(this._raf); }

  /** Advance one frame. `t` = rAF timestamp (ms). */
  frame(t) {
    const time = G.time;
    let realDt = (t - this._last) / 1000;
    this._last = t;
    if (!(realDt > 0)) realDt = 0;
    realDt = Math.min(realDt, MAX_REAL_DT);

    // slow motion scale (eases back to 1 over the final third)
    let scale = 1;
    const s = this._slow;
    if (s.remain > 0) {
      s.remain -= realDt;
      const k = s.remain / Math.max(0.001, s.total);
      const ease = k > 0.333 ? 1 : Math.max(0, k / 0.333);
      scale = 1 + (s.scale - 1) * ease * ease * (3 - 2 * ease);
      if (s.remain <= 0) { s.remain = 0; scale = 1; }
    }

    let dt = Math.min(realDt * scale, MAX_DT);
    if (this._hitStop > 0) { this._hitStop -= realDt; dt = 0; }
    if (!isSimState()) dt = 0;

    time.realDt = realDt;
    time.dt = dt;
    time.scale = scale;
    time.now += dt;
    time.realNow += realDt;
    time.frame++;

    const t0 = performance.now();
    for (let i = 0; i < this.systems.length; i++) {
      const sys = this.systems[i];
      const ts = performance.now();
      try {
        sys.fn(sys.real ? realDt : dt, realDt);
      } catch (e) {
        if (!sys.errored) { sys.errored = true; console.error(`[loop] system "${sys.name}" threw`, e); }
      }
      sys.ms = sys.ms * 0.9 + (performance.now() - ts) * 0.1;
    }
    const t1 = performance.now();
    if (this.renderFn) {
      try { this.renderFn(realDt); } catch (e) {
        if (!this._renderErrored) { this._renderErrored = true; console.error('[loop] render threw', e); }
      }
    }
    const t2 = performance.now();
    G.input?.endFrame();

    // stats
    const st = this.stats;
    st.cpuUpdate = st.cpuUpdate * 0.92 + (t1 - t0) * 0.08;
    st.cpuRender = st.cpuRender * 0.92 + (t2 - t1) * 0.08;
    st.cpuTotal = st.cpuUpdate + st.cpuRender;
    const fms = realDt * 1000;
    st.frameMs = st.frameMs * 0.9 + fms * 0.1;
    this.history[this._hIdx] = fms;
    this._hIdx = (this._hIdx + 1) % this.history.length;
    this._fpsAcc += realDt; this._fpsN++; this._worst = Math.max(this._worst, fms);
    if (this._fpsAcc >= 0.5) {
      st.fps = this._fpsN / this._fpsAcc;
      st.worstMs = this._worst;
      this._fpsAcc = 0; this._fpsN = 0; this._worst = 0;
    }
  }

  /** Frame-time history (ms), oldest first. */
  historyOrdered() {
    const n = this.history.length, out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = this.history[(this._hIdx + i) % n];
    return out;
  }
}
