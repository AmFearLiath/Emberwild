// Emberwild audio — the AudioSystem singleton (G.audio). Implements ARCHITECTURE §14:
//   play(id, {x, z, vol, pitch, pan, delay, bus, prio}) → handle {stop(), setPos(x, z), setVolume(v), playing}
//   loop(id, opts) → handle (sustained sounds; virtualized beyond the loop cap / out of range)
//   footstep(surface), setListener(x, z, yaw?), setVolume(bus, v), getVolume(bus)
//   music.setArea / setIntensity / boss / stinger / stop, ambience.setArea / event / setRain / stop
//   init(), unlock(), update(dt), stats() (+ legacy counters stats.play / stats.footsteps), meter()
// All sounds are synthesized: recipes (catalog.js) are rendered to AudioBuffers by module workers
// (main-thread fallback), so runtime playback is cheap. One AudioContext, created lazily and never
// recreated; settings only touch gains. Mixer: buses → master → glue compressor → limiter → soft clip.
import { CATALOG, IDS, prefetchIds, AREA_PREFETCH } from './catalog.js';
import { renderEntry } from './render.js';
import { Music } from './music.js';
import { library } from './score/library.js';
import { Ambience } from './ambience.js';

const BUSES = ['music', 'sfx', 'ambience', 'ui'];
/** Internal mix level per bus (multiplied by the user volume², i.e. a perceptual slider taper). */
export const MIX = { master: 1.0, music: 1.0, sfx: 0.92, ambience: 0.62, ui: 0.72 };
export const VOICE_CAP = 48;
export const LOOP_CAP = 16;
const PITCH_JITTER = { hit: 0.05, step: 0.07, mon: 0.06, death: 0.05, skill: 0.03, status: 0.04, world: 0.03, loot: 0.012, player: 0.03, elite: 0.02, ui: 0.01, amb: 0.05, mini: 0.02, boss: 0.015 };
const SURFACES = ['grass', 'stone', 'water', 'dirt', 'ash', 'wood'];
/** Per-area default footstep surface and reverb sends (room = short, hall = long with echoes). */
export const AREA_INFO = {
  title: { surface: 'dirt', room: 0.08, hall: 0.12 },
  town: { surface: 'dirt', room: 0.12, hall: 0.0 },
  greyfields: { surface: 'grass', room: 0.05, hall: 0.0 },
  belltower: { surface: 'stone', room: 0.12, hall: 0.38 },
  catacombs: { surface: 'stone', room: 0.1, hall: 0.45 },
  cistern: { surface: 'water', room: 0.1, hall: 0.55 },
  hollow: { surface: 'ash', room: 0.16, hall: 0.16 },
  ashthrone: { surface: 'ash', room: 0.12, hall: 0.22 },
  rift: { surface: 'stone', room: 0.1, hall: 0.32 },
  ending: { surface: 'dirt', room: 0.08, hall: 0.12 },
};
/** Friendly / legacy ids used by other modules → catalog ids. */
const ALIASES = {
  dodge_roll: 'player_roll', roll: 'player_roll', dodge: 'player_roll', potion: 'player_potion', drink: 'player_potion',
  levelup: 'player_levelup', level_up: 'player_levelup', hurt: 'player_hurt', death: 'player_death',
  gold: 'loot_gold_pickup', pickup: 'loot_item_pickup', hit: 'hit_flesh', hit_physical: 'hit_flesh', hit_poison: 'hit_magic',
  crit: 'hit_crit', block: 'hit_block', step: 'step_stone', footstep: 'step_stone', swing: 'player_swing',
  portal: 'world_portal_open', town_portal: 'world_portal_open', waypoint: 'world_waypoint_activate',
  chest: 'world_chest_open', legendary: 'loot_drop_legendary', heartbeat: 'player_low_health_loop',
  elite_spawn: 'elite_aggro',   // pass 8/9: cursed-chest ambush spawn (worldsys)
};
const NULL_HANDLE = Object.freeze({ id: null, playing: false, audible: false, stop() {}, setPos() {}, setVolume() {}, setPitch() {} });
const dbg = (db) => Math.pow(10, db / 20);
const clamp01 = (v) => Math.min(1, Math.max(0, Number.isFinite(+v) ? +v : 0));
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Generated stereo impulse response (exponential noise tail, darkening; optional early echoes). */
function makeIR(c, seconds, pow, echoes) {
  const sr = c.sampleRate, len = Math.round(sr * seconds), b = c.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0, e2 = 0;
    const pre = Math.round(sr * (0.012 + ch * 0.003));
    for (let i = pre; i < len; i++) {
      const t = i / len, a = 0.15 + 0.8 * t;
      lp += (Math.random() * 2 - 1 - lp) * (1 - a);
      d[i] = lp * Math.pow(1 - t, pow);
    }
    if (echoes) [0.041, 0.067, 0.103, 0.149, 0.211, 0.297].forEach((s, k) => {
      const i = Math.round((s + ch * 0.006) * sr); if (i < len) d[i] += (ch ? -1 : 1) * 0.6 * Math.pow(0.72, k);
    });
    for (let i = 0; i < len; i++) e2 += d[i] * d[i];
    const k = 1 / Math.sqrt(e2 || 1) * 0.9;
    for (let i = 0; i < len; i++) d[i] *= k;
  }
  return b;
}

/** Soft-clip curve: linear to 0.75, smooth knee, hard ceiling 0.985 (guarantees no output clipping). */
function softClipCurve() {
  const n = 4096, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    const y = a <= 0.75 ? a : 0.75 + 0.235 * Math.tanh((a - 0.75) / 0.235);
    c[i] = Math.sign(x) * Math.min(0.985, y);
  }
  return c;
}

export class AudioSystem {
  constructor() {
    this.isStub = false;
    this.ctx = null;
    this.catalog = CATALOG; this.ids = IDS;
    this.buffers = new Map();     // id → AudioBuffer[] by variation (or {raw, sr} holders before a context exists)
    this.info = new Map();        // id → {peak, lufs, ms, dur, sr, ch}
    this.requested = new Set();   // 'id#v'
    this.queue = [[], [], [], []];// render jobs by priority (0 = urgent)
    this.workers = []; this.mainThread = false; this._mainTimer = 0;
    this.voices = []; this.loops = new Set();
    this.lastPlay = new Map(); this.lastVar = new Map(); this.lastUse = new Map();
    this.pending = new Map();     // id → pending voice waiting for its buffer
    this.listener = { x: 0, z: 0, rx: Math.SQRT1_2, rz: -Math.SQRT1_2 };
    this.vol = { master: 0.8, music: 0.6, sfx: 0.85, ambience: 0.7, ui: 0.7 };
    this.surface = 'dirt'; this.areaId = null;
    this.counters = { plays: 0, started: 0, droppedInterval: 0, droppedCap: 0, culled: 0, stolen: 0, pendingDropped: 0,
      unknown: 0, renderErrors: 0, renderMs: 0, rendered: 0, stacked: 0, resumes: 0 };
    this.warned = new Set(); this.resolved = new Map(); this.tunes = new Map();
    this.boot = { total: 0, done: 0, t0: 0, ms: 0 };
    this.onUpdate = null;         // set by hooks.js (listener follow, auto intensity)
    this._inited = false;
    // legacy counters (the pre-integration stub exposed `stats` as an object): stats.play, stats.footsteps…
    this.stats = Object.assign(() => this._stats(), { play: 0, footsteps: 0, lastFootstep: null, ids: {} });
    this.music = new Music(this);
    this.ambience = new Ambience(this);
    const ambSet = this.ambience.setArea.bind(this.ambience);
    this.ambience.setArea = (id) => { ambSet(id); this._onArea(id); };
    this.ambience.stop = () => { const a = this.ambience; if (a.bed && a.ctx) { const t = a.ctx.currentTime; a.bed.out.gain.setTargetAtTime(0, t, 0.6); a.bed.end = t + 3; a.oldBeds.push(a.bed); a.bed = null; } a.area = null; a.setRain(false); };
  }

  // ================================================================== lifecycle
  /**
   * Start rendering the catalog (workers) and attach gesture listeners. Creates the AudioContext now if the
   * page already had a user gesture (or opts.force), otherwise on the first gesture / unlock().
   * Returns a promise that resolves when the boot set (non-lazy ids, first variation) is rendered.
   */
  init(opts = {}) {
    if (!this._inited) {
      this._inited = true;
      library.on((w) => this._retune(w));
      this.boot.t0 = nowMs();
      this.bootPromise = new Promise((res) => { this._bootResolve = res; });
      this._startRenderers();
      if (opts.quiet) this._bootResolve(this.boot); else this._queueBoot();      // quiet: Verwaltung ohne Spiel, Klänge erst auf Abruf
      this._attachGestures();
      if (typeof setInterval !== 'undefined') this._timer = setInterval(() => this._tick(), 50);
    }
    if (opts.force || this._userActivated()) this._createContext();
    return this.bootPromise;
  }

  /** Resume (or create) the AudioContext. Safe to call from any user gesture handler. */
  unlock() {
    if (!this._inited) this.init();
    if (!this.ctx) this._createContext();
    const c = this.ctx;
    if (!c) return Promise.resolve(false);
    if (c.state !== 'running') {
      this.counters.resumes++;
      this._resumeAt = nowMs();   // plays within the next 400 ms are allowed while the resume settles
      const done = () => c.state === 'running';
      return c.resume().then(done, done);
    }
    return Promise.resolve(true);
  }

  /** Per-frame hook from the game loop (listener follow / auto intensity via hooks.js). */
  update(dt) {
    if (this.onUpdate) { try { this.onUpdate(dt); } catch (e) { this.warnOnce('audio update: ' + e.message); } }
  }

  _userActivated() {
    try { return !!(navigator.userActivation && navigator.userActivation.hasBeenActive); } catch (e) { return false; }
  }

  _attachGestures() {
    if (typeof window === 'undefined' || this._gestures) return;
    this._gestures = true;
    const fn = () => { if (!this.ctx || this.ctx.state !== 'running') this.unlock(); };
    for (const ev of ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'touchend', 'click']) {
      window.addEventListener(ev, fn, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
    });
  }

  _createContext() {
    if (this.ctx || this._ctxFailed) return;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) { this._ctxFailed = true; return; }
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) {
      try { this.ctx = new AC(); } catch (e2) { this._ctxFailed = true; console.warn('[audio] AudioContext unavailable', e2); return; }
    }
    this.ctx.onstatechange = () => { this._stateChanges = (this._stateChanges || 0) + 1; };
    this._buildMixer();
    this.music.attach(this.ctx, this.bus.music.in, { live: true });
    this.ambience.attach(this.ctx, this.bus.ambience.in);
    if (this.areaId) this._applyReverb(this.areaId);
  }

  _buildMixer() {
    const c = this.ctx;
    this.master = c.createGain();
    this.comp = c.createDynamicsCompressor();
    this.comp.threshold.value = -16; this.comp.knee.value = 10; this.comp.ratio.value = 3; this.comp.attack.value = 0.006; this.comp.release.value = 0.25;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -3; this.limiter.knee.value = 0; this.limiter.ratio.value = 20; this.limiter.attack.value = 0.001; this.limiter.release.value = 0.12;
    this.clipper = c.createWaveShaper(); this.clipper.curve = softClipCurve(); this.clipper.oversample = 'none';
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048; this.analyser.smoothingTimeConstant = 0;
    this.master.connect(this.comp); this.comp.connect(this.limiter); this.limiter.connect(this.clipper);
    this.clipper.connect(this.analyser); this.analyser.connect(c.destination);
    this.bus = {};
    for (const b of BUSES) {
      const inn = c.createGain(), duck = c.createGain();
      inn.connect(duck); duck.connect(this.master);
      this.bus[b] = { in: inn, duck };
    }
    this.convRoom = c.createConvolver(); this.convRoom.buffer = makeIR(c, 1.2, 3.0, false);
    this.convHall = c.createConvolver(); this.convHall.buffer = makeIR(c, 3.4, 2.4, true);
    const ret = c.createGain(); ret.gain.value = 1;
    this.convRoom.connect(ret); this.convHall.connect(ret); ret.connect(this.master);
    this.sends = {};
    for (const b of ['sfx', 'ambience', 'music']) {
      const r = c.createGain(), h = c.createGain(); r.gain.value = 0; h.gain.value = 0;
      this.bus[b].duck.connect(r); this.bus[b].duck.connect(h); r.connect(this.convRoom); h.connect(this.convHall);
      this.sends[b] = { room: r, hall: h };
    }
    this.sends.music.hall.gain.value = 0;      // jeder Song bringt seinen eigenen Raum mit (score/player.js)
    for (const k of Object.keys(this.vol)) this._applyVolume(k, true);
    this._applyGlue();
  }

  // ================================================================== rendering
  _startRenderers() {
    if (typeof Worker === 'undefined' || typeof window === 'undefined') { this.mainThread = true; return; }
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) {
      try {
        const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        const rec = { w, busy: 0, jobs: new Map(), alive: true };
        w.onmessage = (ev) => this._onWorker(rec, ev.data);
        w.onerror = (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); this._workerDied(rec, ev && ev.message); };
        this.workers.push(rec);
      } catch (e) { break; }
    }
    if (!this.workers.length) this.mainThread = true;
  }

  _queueBoot() {
    const order = ['ui', 'hit', 'step', 'player', 'loot', 'death', 'status', 'tele', 'skill', 'mon', 'elite', 'world', 'streak', 'mus', 'stinger'];
    const rank = (id) => { const k = order.indexOf(CATALOG[id].cat); return k < 0 ? 99 : k; };
    const boot = IDS.filter((id) => !CATALOG[id].lazy).sort((a, b) => rank(a) - rank(b));
    this.boot.total = boot.length;
    for (const id of boot) this._request(id, 0, 1, true);
    for (const id of boot) for (let v = 1; v < CATALOG[id].vars; v++) this._request(id, v, 3);
  }

  _request(id, v, prio, bootJob = false) {
    const key = id + '#' + v;
    if (this.requested.has(key)) { if (prio === 0 && v === 0) this._promote(key); return; }
    if (this._hasBuf(id, v)) return;
    this.requested.add(key);
    this.queue[prio].push({ id, v, key, boot: bootJob });
    this._pump();
  }

  _promote(key) {
    for (let p = 1; p < this.queue.length; p++) {
      const i = this.queue[p].findIndex((j) => j.key === key);
      if (i >= 0) { const [j] = this.queue[p].splice(i, 1); this.queue[0].unshift(j); return; }
    }
  }

  _nextJob() { for (const q of this.queue) if (q.length) return q.shift(); return null; }

  _pump() {
    if (this.mainThread) { this._scheduleMain(); return; }
    for (const rec of this.workers) {
      while (rec.alive && rec.busy < 2) {
        const job = this._nextJob();
        if (!job) return;
        rec.busy++; rec.jobs.set(job.key, job);
        rec.w.postMessage({ t: 'job', key: job.key, id: job.id, v: job.v, sr: CATALOG[job.id].sr });
      }
    }
  }

  _scheduleMain() {
    if (this._mainTimer || typeof setTimeout === 'undefined') return;
    this._mainTimer = setTimeout(() => {
      this._mainTimer = 0;
      const t0 = nowMs();
      while (nowMs() - t0 < 8) {
        const j = this._nextJob();
        if (!j) return;
        try { this._store(j.id, j.v, renderEntry(CATALOG[j.id], j.v, CATALOG[j.id].sr), j); } catch (e) { this._renderFailed(j, e); }
      }
      this._scheduleMain();
    }, 0);
  }

  _onWorker(rec, m) {
    if (!m || m.t === 'ready') return;
    const job = rec.jobs.get(m.key);
    rec.jobs.delete(m.key); rec.busy = Math.max(0, rec.busy - 1);
    if (m.t === 'done') this._store(m.id, m.v, m, job);
    else this._renderFailed(job || { id: m.id, v: m.v, key: m.key }, m.msg);
    this._pump();
  }

  _workerDied(rec, msg) {
    if (!rec.alive) return;
    rec.alive = false;
    console.warn('[audio] render worker failed, falling back', msg || '');
    for (const j of rec.jobs.values()) this.queue[0].push(j);
    rec.jobs.clear(); rec.busy = 0;
    try { rec.w.terminate(); } catch (e) { /* noop */ }
    if (!this.workers.some((w) => w.alive)) this.mainThread = true;
    this._pump();
  }

  _renderFailed(job, err) {
    this.counters.renderErrors++;
    this.warnOnce('render failed: ' + (job && job.id) + ' ' + String(err).slice(0, 200));
    if (job && job.boot) this._bootTick();
  }

  _bootTick() {
    this.boot.done++;
    if (this.boot.done >= this.boot.total && this._bootResolve) {
      this.boot.ms = nowMs() - this.boot.t0;
      this._bootResolve(this.boot); this._bootResolve = null;
    }
  }

  _store(id, v, r, job) {
    this.counters.rendered++; this.counters.renderMs += r.ms || 0;
    let arr = this.buffers.get(id);
    if (!arr) { arr = []; this.buffers.set(id, arr); }
    arr[v] = this._makeBuffer(r.ch, r.sr);
    if (v === 0) this.info.set(id, { peak: r.peak, lufs: r.lufs, ms: r.ms, dur: r.ch[0].length / r.sr, sr: r.sr, ch: r.ch.length, nan: r.nan });
    if (job && job.boot) this._bootTick();
    const p = this.pending.get(id);
    if (p) {
      this.pending.delete(id);
      if (this.ctx && this.ctx.currentTime - p.t < 0.35 && !p.cancelled) this._startVoice(p);
      else this.counters.pendingDropped++;
    }
  }

  _makeBuffer(ch, sr) {
    try {
      let b;
      if (this.ctx) b = this.ctx.createBuffer(ch.length, ch[0].length, sr);
      else if (typeof AudioBuffer === 'function') b = new AudioBuffer({ numberOfChannels: ch.length, length: ch[0].length, sampleRate: sr });
      else return { raw: ch, sr };
      ch.forEach((c, i) => b.copyToChannel(c, i));
      return b;
    } catch (e) { return { raw: ch, sr }; }
  }

  _hasBuf(id, v) { const a = this.buffers.get(id); return !!(a && a[v]); }
  _hasAny(id) { const a = this.buffers.get(id); return !!(a && a.some(Boolean)); }

  /** AudioBuffer for an id (random variation, avoiding immediate repeats) — null if not rendered yet. */
  buffer(id, v = null) {
    const a = this.buffers.get(id);
    if (!a) { if (CATALOG[id]) this._request(id, 0, 0); return null; }
    let idx = v;
    if (idx === null || !a[idx]) {
      const avail = []; for (let i = 0; i < a.length; i++) if (a[i]) avail.push(i);
      if (!avail.length) return null;
      const last = this.lastVar.get(id);
      const pool = avail.length > 1 ? avail.filter((i) => i !== last) : avail;
      idx = pool[Math.floor(Math.random() * pool.length)];
      this.lastVar.set(id, idx);
    }
    let b = a[idx];
    if (b && b.raw) {
      if (!this.ctx) return null;
      a[idx] = b = this._makeBuffer(b.raw, b.sr);
      if (b.raw) return null;
    }
    return b;
  }

  /** Request rendering of ids / id prefixes ('boss_mother_') / an area id ('catacombs'). */
  prefetch(what) {
    if (!this._inited) this.init();
    let ids = [];
    if (typeof what === 'string') ids = AREA_PREFETCH[what] ? prefetchIds(what) : [what];
    else if (Array.isArray(what)) ids = what;
    for (const p of ids) {
      if (CATALOG[p]) { for (let v = 0; v < CATALOG[p].vars; v++) this._request(p, v, v ? 3 : 1); }
      else if (p.endsWith('_')) for (const id of IDS) if (id.startsWith(p)) this._request(id, 0, 1);
    }
  }

  /** Resolves once every listed id has at least one rendered variation (tests / lab). */
  ensure(ids = IDS, timeoutMs = 60000) {
    if (!this._inited) this.init();
    for (const id of ids) if (CATALOG[id]) this._request(id, 0, 1);
    const t0 = nowMs();
    return new Promise((res) => {
      const check = () => {
        const missing = ids.filter((id) => CATALOG[id] && !this._hasAny(id));
        if (!missing.length || nowMs() - t0 > timeoutMs) return res(missing);
        setTimeout(check, 50);
      };
      check();
    });
  }

  /** Drop lazy buffers not needed by the current area (bounded memory). */
  _evictLazy(keep) {
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const [id] of this.buffers) {
      const e = CATALOG[id];
      if (!e || !e.lazy || keep.has(id)) continue;
      if (now - (this.lastUse.get(id) ?? -1e9) < 30) continue;
      if (this.voices.some((v) => v.id === id) || [...this.loops].some((h) => h.id === id)) continue;
      this.buffers.delete(id);
      for (let v = 0; v < e.vars; v++) this.requested.delete(id + '#' + v);
    }
  }

  // ================================================================== playback
  has(id) { return !!this._resolve(id); }

  _resolve(id) {
    if (typeof id !== 'string') return null;
    if (CATALOG[id]) return id;
    if (this.resolved.has(id)) return this.resolved.get(id);
    let r = ALIASES[id] && CATALOG[ALIASES[id]] ? ALIASES[id] : null;
    if (!r) for (const p of ['player_', 'world_', 'loot_', 'ui_', 'skill_', 'hit_', 'death_', 'status_', 'amb_']) if (CATALOG[p + id]) { r = p + id; break; }
    if (!r && id.startsWith('step_')) r = 'step_stone';
    // pass 8/9: 'skill_x_cast' / '_swing' / '_impact' / '_start' (companion, monster defs) → the base recipe 'skill_x' (or its _impact)
    if (!r) { const m = /^(.+?)_(cast|swing|start|impact|spawn|hit)$/.exec(id); if (m) r = CATALOG[m[1]] ? m[1] : CATALOG[m[1] + '_impact'] ? m[1] + '_impact' : CATALOG[m[1] + '_erupt'] ? m[1] + '_erupt' : null; }
    if (!r && id.endsWith('_loop') === false && CATALOG[id + '_loop']) r = id + '_loop';
    this.resolved.set(id, r);
    return r;
  }

  warnOnce(msg) {
    if (this.warned.has(msg)) return;
    this.warned.add(msg);
    console.warn('[audio] ' + msg);
  }

  /**
   * Play a one-shot. opts: {x, z} position (attenuation + pan relative to the listener), vol (0..1+),
   * pitch (playback rate), pan (-1..1, non-positional), delay (s), bus override, prio override, force.
   * Loop ids (…_loop) are forwarded to loop(). Unknown ids warn once and return a no-op handle.
   */
  play(id, opts = {}) {
    this.stats.play++; this.stats.ids[id] = (this.stats.ids[id] || 0) + 1;
    const rid = this._resolve(id);
    if (!rid) { this.counters.unknown++; this.warnOnce('unknown sound id "' + id + '"'); return NULL_HANDLE; }
    const e = CATALOG[rid];
    if (!this._inited) this.init();
    if (e.loop) return this.loop(rid, opts);
    this.counters.plays++;
    const c = this.ctx;
    // never queue one-shots into a suspended context (they would all fire at once on resume)
    if (!c || (c.state !== 'running' && !(nowMs() - (this._resumeAt || -1e9) < 400 && c.state === 'suspended'))) return NULL_HANDLE;
    const when = c.currentTime + Math.max(0, +opts.delay || 0);
    this.lastUse.set(rid, c.currentTime);
    const last = this.lastPlay.get(rid);
    if (last !== undefined && Math.abs(when - last) < e.interval && !opts.force) {
      this.counters.droppedInterval++; this._stack(rid, when); return NULL_HANDLE;
    }
    const positional = !!(e.pos && opts.x !== undefined && opts.z !== undefined);
    const v = {
      id: rid, e, when, t: c.currentTime, positional, x: +opts.x || 0, z: +opts.z || 0,
      vol: opts.vol ?? 1, pan: opts.pan ?? 0, pitch: opts.pitch ?? 1, bus: this.bus[opts.bus] ? opts.bus : e.bus,
      prio: opts.prio ?? e.prio, done: false, stack: 1,
    };
    if (positional && this._atten(v.x, v.z, e.range).g < 0.015) { this.counters.culled++; return NULL_HANDLE; }
    v.handle = this._handle(v);
    if (!this._hasAny(rid)) {
      this._request(rid, 0, 0);
      const old = this.pending.get(rid); if (old) old.cancelled = true;
      this.pending.set(rid, v);
      this.lastPlay.set(rid, when);
      return v.handle;
    }
    return this._startVoice(v) ? v.handle : NULL_HANDLE;
  }

  _startVoice(v) {
    const c = this.ctx, e = v.e;
    if (v.cancelled) return false;
    const same = this.voices.filter((x) => x.id === v.id);
    if (same.length >= e.cap) {
      const victim = same.reduce((a, b) => (a.when < b.when ? a : b));
      this._kill(victim, 0.03); this.counters.stolen++;
    }
    if (this.voices.length >= VOICE_CAP) {
      let victim = null;
      for (const x of this.voices) if (!victim || x.prio < victim.prio || (x.prio === victim.prio && x.when < victim.when)) victim = x;
      if (victim && victim.prio <= v.prio) { this._kill(victim, 0.02); this.counters.stolen++; }
      else { this.counters.droppedCap++; return false; }
    }
    const buf = this.buffer(v.id);
    if (!buf) return false;
    const when = Math.max(v.when, c.currentTime);
    const src = c.createBufferSource(); src.buffer = buf;
    const jit = PITCH_JITTER[e.cat] ?? 0.02;
    src.playbackRate.value = Math.max(0.25, Math.min(4, v.pitch * this._tune(v.id, e).pitch * (1 + (Math.random() * 2 - 1) * jit)));
    const g = c.createGain(), p = c.createStereoPanner();
    const a = v.positional ? this._atten(v.x, v.z, e.range) : { g: 1, pan: v.pan };
    g.gain.value = v.vol * this._tune(v.id, e).gain * a.g;
    p.pan.value = Math.max(-1, Math.min(1, a.pan));
    src.connect(g); g.connect(p); p.connect(this.bus[v.bus].in);
    src.onended = () => this._release(v);
    src.start(when);
    v.src = src; v.g = g; v.p = p; v.when = when; v.end = when + buf.duration / src.playbackRate.value;
    this.voices.push(v);
    this.lastPlay.set(v.id, when);
    this.counters.started++;
    if (e.duck) this.duck('music', e.duck, Math.min(4, buf.duration * 0.7));
    return true;
  }

  _handle(v) {
    const self = this;
    return {
      id: v.id,
      get playing() { return !v.done && !v.cancelled; },
      stop(fade = 0.05) { v.cancelled = true; if (v.src) self._kill(v, fade); },
      setPos(x, z) { v.x = x; v.z = z; self._applyVoice(v); },
      setVolume(vol) { v.vol = vol; self._applyVoice(v); },
      setPitch(r) { v.pitch = r; if (v.src) v.src.playbackRate.setTargetAtTime(r * self._tune(v.id, v.e).pitch, self.ctx.currentTime, 0.05); },
    };
  }

  _applyVoice(v) {
    if (!v.g || v.done) return;
    const a = v.positional ? this._atten(v.x, v.z, v.e.range) : { g: 1, pan: v.pan };
    const t = this.ctx.currentTime;
    v.g.gain.setTargetAtTime(v.vol * this._tune(v.id, v.e).gain * a.g * v.stack, t, 0.04);
    v.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, a.pan)), t, 0.04);
  }

  /** Re-triggers inside the min interval make the youngest voice a little louder instead (crowd stacking). */
  _stack(id, when) {
    let y = null;
    for (const v of this.voices) if (v.id === id && (!y || v.when > y.when)) y = v;
    if (!y || y.stack >= 1.5 || when - y.when > 0.12) return;
    y.stack *= 1.12; this.counters.stacked++;
    this._applyVoice(y);
  }

  _kill(v, fade = 0.05) {
    if (v.done) return;
    v.done = true;
    const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1);
    if (!v.src) return;
    const t = this.ctx.currentTime;
    try {
      v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + fade);
      v.src.stop(t + fade + 0.01);
    } catch (e) { /* already stopped */ }
  }

  _release(v) {
    if (!v.done) { v.done = true; const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); }
    try { v.p.disconnect(); } catch (e) { /* noop */ }
  }

  /** Distance attenuation + pan relative to the listener. */
  _atten(x, z, range = 1) {
    const L = this.listener, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
    const ref = 8 * range, max = 40 * range;
    let g = d <= ref ? 1 : Math.pow(ref / d, 1.2);
    if (d > max * 0.7) g *= Math.max(0, 1 - (d - max * 0.7) / (max * 0.3));
    const side = (dx * L.rx + dz * L.rz) / Math.max(d, 6);
    return { g, pan: Math.max(-1, Math.min(1, side)) * 0.8 };
  }

  /**
   * Sustained sound (spins, fire walls, burning, beams, portal hums…). Returns a handle {stop(fade), setPos, setVolume}.
   * Loops beyond LOOP_CAP / the per-id cap / hearing range are virtual (silent) and resume in phase when audible.
   */
  loop(id, opts = {}) {
    const rid = this._resolve(id);
    if (!rid) { this.counters.unknown++; this.warnOnce('unknown loop id "' + id + '"'); return NULL_HANDLE; }
    const e = CATALOG[rid];
    if (!this._inited) this.init();
    const h = {
      id: rid, e, x: +opts.x || 0, z: +opts.z || 0, positional: !!(e.pos && opts.x !== undefined && opts.z !== undefined),
      vol: opts.vol ?? 1, pitch: opts.pitch ?? 1, bus: this.bus && this.bus[opts.bus] ? opts.bus : e.bus,
      fadeIn: opts.fadeIn ?? 0.25, born: this.ctx ? this.ctx.currentTime : 0, voice: null, alive: true, prio: opts.prio ?? e.prio,
    };
    if (!this._hasAny(rid)) this._request(rid, 0, 0);
    this.loops.add(h);
    this._refreshLoops();
    const self = this;
    return {
      id: rid,
      get playing() { return h.alive; },
      get audible() { return !!h.voice; },
      stop(fade = 0.3) { if (!h.alive) return; h.alive = false; self.loops.delete(h); if (h.voice) self._stopLoopVoice(h, fade); },
      setPos(x, z) { h.x = x; h.z = z; },
      setVolume(v) { h.vol = v; },
      setPitch(r) { h.pitch = r; if (h.voice) h.voice.src.playbackRate.setTargetAtTime(r * self._tune(h.id, h.e).pitch, self.ctx.currentTime, 0.1); },
    };
  }

  _refreshLoops() {
    if (!this.ctx) return;
    const list = [];
    for (const h of this.loops) {
      h._a = h.positional ? this._atten(h.x, h.z, h.e.range) : { g: 1, pan: 0 };
      h._aud = h._a.g * h.vol * (1 + h.prio * 0.02);
      list.push(h);
    }
    list.sort((a, b) => b._aud - a._aud);
    const perId = new Map(); let n = 0;
    for (const h of list) {
      const cnt = perId.get(h.id) || 0;
      const want = h._aud > 0.012 && n < LOOP_CAP && cnt < h.e.cap && this._hasAny(h.id);
      if (want) {
        perId.set(h.id, cnt + 1); n++;
        if (!h.voice) this._startLoopVoice(h); else this._applyLoop(h);
      } else if (h.voice) this._stopLoopVoice(h, 0.4);
    }
  }

  _startLoopVoice(h) {
    const c = this.ctx, buf = this.buffer(h.id);
    if (!buf) return;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = h.pitch * this._tune(h.id, h.e).pitch;
    const g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(h.vol * this._tune(h.id, h.e).gain * h._a.g, t + h.fadeIn);
    p.pan.value = h._a.pan;
    src.connect(g); g.connect(p); p.connect(this.bus[h.bus].in);
    const off = (((t - h.born) % buf.duration) + buf.duration) % buf.duration;
    src.start(t, off);
    h.voice = { src, g, p };
    h.fadeIn = 0.4;
    this.lastUse.set(h.id, t);
  }

  _applyLoop(h) {
    const v = h.voice, t = this.ctx.currentTime;
    v.g.gain.setTargetAtTime(h.vol * this._tune(h.id, h.e).gain * h._a.g, t, 0.08);
    v.p.pan.setTargetAtTime(h._a.pan, t, 0.08);
    this.lastUse.set(h.id, t);
  }

  _stopLoopVoice(h, fade) {
    const v = h.voice; h.voice = null;
    if (!v) return;
    const t = this.ctx.currentTime;
    try {
      v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + fade);
      v.src.stop(t + fade + 0.02);
      v.src.onended = () => { try { v.p.disconnect(); } catch (e) { /* noop */ } };
    } catch (e) { /* noop */ }
  }

  /** Player footstep on a surface (grass|stone|water|dirt|ash|wood); unknown → current area surface. */
  footstep(surface, opts = {}) {
    this.stats.footsteps++; this.stats.lastFootstep = surface;
    const s = SURFACES.includes(surface) ? surface : this.surface;
    return this.play('step_' + s, opts);
  }

  /** Monster sound with family fallback: monster('ghoulFrost', 'aggro', x, z) → mon_ghoul_aggro. */
  monster(type, action, x, z, opts = {}) {
    const o = Object.assign({ x, z }, opts);
    for (const p of ['mon_', 'mini_', 'boss_']) if (CATALOG[`${p}${type}_${action}`]) return this.play(`${p}${type}_${action}`, o);
    for (const base of ['ghoulDrowned', 'ghoulCharred', 'knightMolten', 'ghoul', 'knight', 'archer', 'imp', 'shieldbearer', 'bloater', 'burrower', 'skeletonMage', 'skeleton', 'golem']) {
      if (String(type).toLowerCase().includes(base.toLowerCase()) && CATALOG[`mon_${base}_${action}`]) return this.play(`mon_${base}_${action}`, o);
    }
    if (CATALOG[`mon_ghoul_${action}`]) return this.play(`mon_ghoul_${action}`, o);
    return NULL_HANDLE;
  }

  // ================================================================== listener, volume, area, ducking
  /** Listener (camera focus / player) position. yaw = camera yaw (camera sits at (sin yaw, cos yaw) from the target). */
  setListener(x, z, yaw) {
    const L = this.listener;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    L.x = x; L.z = z;
    if (Number.isFinite(yaw)) { L.rx = Math.cos(yaw); L.rz = -Math.sin(yaw); }
    this._listenerDirty = true;
  }

  /** Alternative: screen-right direction on the ground plane (e.g. camera.matrixWorld x-axis). */
  setListenerRight(rx, rz) {
    const n = Math.hypot(rx, rz);
    if (n > 1e-6) { this.listener.rx = rx / n; this.listener.rz = rz / n; this._listenerDirty = true; }
  }

  /** Bus volume 0..1 (master|music|sfx|ambience|ui). Only gains change; the context is never touched. */
  setVolume(bus, v) {
    if (!(bus in this.vol)) return;
    this.vol[bus] = clamp01(v);
    this._applyVolume(bus);
  }
  getVolume(bus) { return this.vol[bus]; }

  /** Apply a settings object ({volume: {master, music, sfx, ambience, ui}} or Settings instance). */
  applySettings(settings) {
    const vol = settings?.volume || settings?.data?.volume || (typeof settings?.get === 'function' ? settings.get('volume') : null);
    if (vol) for (const k of Object.keys(this.vol)) if (vol[k] !== undefined) this.setVolume(k, vol[k]);
  }

  /** Pause ducking: game paused → sfx/ambience −14 dB, music −5 dB (UI untouched). */
  setPaused(on) {
    this.paused = !!on;
    for (const b of ['sfx', 'ambience', 'music']) this._applyVolume(b);
  }

  _applyVolume(bus, instant = false) {
    if (!this.ctx) return;
    const pm = this.paused ? ({ sfx: 0.2, ambience: 0.2, music: 0.56 }[bus] ?? 1) : 1;
    const val = MIX[bus] * dbg(library.over('mix', bus)?.gain || 0) * this.vol[bus] * this.vol[bus] * pm;
    const param = bus === 'master' ? this.master.gain : this.bus[bus].in.gain;
    if (instant) param.value = val;
    else { const t = this.ctx.currentTime; param.cancelScheduledValues(t); param.setTargetAtTime(val, t, 0.03); }
  }

  /** Temporarily lower a bus (dB) e.g. under a legendary drop or stinger. */
  duck(bus = 'music', db = 6, hold = 1.5) {
    if (!this.ctx || !this.bus[bus]) return;
    const g = this.bus[bus].duck.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(dbg(-db), t + 0.08);
    g.setValueAtTime(dbg(-db), t + 0.08 + hold);
    g.linearRampToValueAtTime(1, t + 0.08 + hold + 1.2);
  }

  /** Convenience: music + ambience + footstep surface + reverb for an area. */
  setArea(id) { this.music.setArea(id); this.ambience.setArea(id); }

  setSurface(s) { if (SURFACES.includes(s)) this.surface = s; }

  /** World lifecycle (world.js AREA_LISTENERS): adopt the area's footstep surface. */
  onAreaEnter(def) { if (def && def.footstep) this.setSurface(def.footstep); }

  /** World lifecycle: positional loops belong to the old area (burning ground, beams, portals) → stop them. */
  onAreaExit() {
    for (const h of [...this.loops]) {
      if (!h.positional) continue;
      h.alive = false; this.loops.delete(h);
      if (h.voice) this._stopLoopVoice(h, 0.3);
    }
    for (const v of [...this.voices]) if (v.positional) this._kill(v, 0.15);
  }

  _onArea(id) {
    if (id === this.areaId) return;
    this.areaId = id;
    const info = AREA_INFO[id];
    if (info) this.surface = info.surface;
    this._applyReverb(id);
    const keep = new Set(prefetchIds(id));
    this.prefetch(id);
    this._evictLazy(keep);
  }

  _applyReverb(id) {
    if (!this.ctx) return;
    const a = { ...(AREA_INFO[id] || AREA_INFO.greyfields), ...library.over('rooms', id) }, t = this.ctx.currentTime;
    this.sends.sfx.room.gain.setTargetAtTime(a.room, t, 0.6);
    this.sends.sfx.hall.gain.setTargetAtTime(a.hall, t, 0.6);
    this.sends.ambience.room.gain.setTargetAtTime(a.room * 1.5, t, 0.6);
    this.sends.ambience.hall.gain.setTargetAtTime(Math.min(0.8, a.hall * 1.4), t, 0.6);
  }

  /** Lautheit und Tonhöhe eines Klangs samt Änderungen aus dem Audio-Studio (je Klang und je Gruppe). */
  _tune(id, e) {
    let t = this.tunes.get(id);
    if (!t) { const o = library.over('sounds', id) || {}, c = library.over('sounds', `gruppe:${e.cat}`) || {}; t = { gain: o.mute || c.mute ? 0 : dbg(e.gain + (o.gain || 0) + (c.gain || 0)), pitch: Math.pow(2, ((o.pitch || 0) + (c.pitch || 0)) / 12) }; this.tunes.set(id, t); }
    return t;
  }
  _retune(w) {
    if (w.kind === 'sounds' || w.kind === 'all') { this.tunes.clear(); if (this.ctx) for (const v of this.voices) this._applyVoice(v); }
    if ((w.kind === 'mix' || w.kind === 'all') && this.ctx) { for (const k of Object.keys(this.vol)) this._applyVolume(k); this._applyGlue(); }
    if ((w.kind === 'rooms' || w.kind === 'all') && this.areaId) this._applyReverb(this.areaId);
    if (w.kind === 'ambience' || w.kind === 'all') this.ambience.refresh(w.id);
  }
  _applyGlue() { const o = library.over('mix', 'glue') || {}, t = this.ctx.currentTime; this.comp.threshold.setTargetAtTime(o.threshold ?? -16, t, 0.05); this.comp.ratio.setTargetAtTime(o.ratio ?? 3, t, 0.05); }

  // ================================================================== housekeeping
  _tick() {
    const t1 = nowMs(), dt = Math.min(0.5, (t1 - (this._lastTick || t1)) / 1000);
    this._lastTick = t1;
    const c = this.ctx;
    if (!c) return;
    const now = c.currentTime;
    // purge voices whose onended never arrived (e.g. context suspended mid-play)
    for (let i = this.voices.length - 1; i >= 0; i--) {
      const v = this.voices[i];
      if (v.end && now > v.end + 0.5) { v.done = true; this.voices.splice(i, 1); try { v.p.disconnect(); } catch (e) { /* noop */ } }
    }
    for (const [id, p] of this.pending) if (now - p.t > 0.35) { this.pending.delete(id); this.counters.pendingDropped++; }
    if (this._listenerDirty) { this._listenerDirty = false; for (const v of this.voices) if (v.positional) this._applyVoice(v); }
    this._refreshLoops();
    const hidden = typeof document !== 'undefined' && document.hidden;
    try { this.music.tick(dt, hidden ? 1.6 : 0.35); } catch (e) { this.warnOnce('music: ' + e.message); }
    try { this.ambience.tick(dt); } catch (e) { this.warnOnce('ambience: ' + e.message); }
  }

  /** Output meter from the master analyser: {peak, rms} of the last ~43 ms. */
  meter() {
    if (!this.analyser) return { peak: 0, rms: 0 };
    const n = this.analyser.fftSize, d = this._meterBuf || (this._meterBuf = new Float32Array(n));
    this.analyser.getFloatTimeDomainData(d);
    let pk = 0, s = 0, nan = 0;
    for (let i = 0; i < n; i++) { const v = d[i]; if (!Number.isFinite(v)) { nan++; continue; } const a = Math.abs(v); if (a > pk) pk = a; s += v * v; }
    return { peak: pk, rms: Math.sqrt(s / n), nan };
  }

  _stats() {
    let mem = 0, rendered = 0;
    for (const arr of this.buffers.values()) for (const b of arr) if (b) { rendered++; mem += b.raw ? b.raw[0].length * b.raw.length * 4 : b.length * b.numberOfChannels * 4; }
    let loopsActive = 0; for (const h of this.loops) if (h.voice) loopsActive++;
    return {
      state: this.ctx ? this.ctx.state : (this._ctxFailed ? 'unavailable' : 'none'),
      sampleRate: this.ctx ? this.ctx.sampleRate : 0,
      voices: this.voices.length, voiceCap: VOICE_CAP,
      loops: this.loops.size, loopsActive, loopsVirtual: this.loops.size - loopsActive, loopCap: LOOP_CAP,
      ids: IDS.length, buffersRendered: rendered, idsReady: this.buffers.size,
      bootTotal: this.boot.total, bootDone: this.boot.done, bootMs: Math.round(this.boot.ms),
      queued: this.queue.reduce((s, q) => s + q.length, 0), workers: this.workers.filter((w) => w.alive).length, mainThread: this.mainThread,
      memoryMB: +(mem / 1e6).toFixed(1), volumes: Object.assign({}, this.vol), area: this.areaId, surface: this.surface,
      ...this.counters, renderMs: Math.round(this.counters.renderMs),
      music: this.music.stats(), ambience: this.ambience.stats(),
    };
  }
}

/** The singleton used as G.audio. */
export const audio = new AudioSystem();
export default audio;
export { CATALOG, IDS };
export { attachAudioHooks, deathSoundFor, hitSoundFor } from './hooks.js';
export { AMBIENCE } from './ambience.js';
