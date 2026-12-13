// Emberwild audio — procedural dark-ambient music engine (Brief #105).
// Per-area themes built from live WebAudio voices (drone, pads, choir) plus pre-rendered instrument
// buffers (mus_* in the catalog: taiko, toms, brass, strings, bell). Layers fade in with intensity:
//   base (drone/pad/choir) → pulse (heartbeat + sub pulse) → percussion (taiko/toms) → aggressive
//   (string ostinato + distorted brass stabs) → boss (choir hits, gong, faster tempo per phase).
// Scheduling is look-ahead based (works with a live AudioContext or an OfflineAudioContext).
import { mulberry32, hashStr, midiHz } from '../dsp.js';

const MODES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11], phrygianDom: [0, 1, 4, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11],
  wholetone: [0, 2, 4, 6, 8, 10],
};

/**
 * The original title motif (title & ending share it): [scale degree | null (rest), beats].
 * Two phrases, 24 beats. Degrees are relative to the theme tonic in the theme's mode.
 */
export const MOTIF = [
  [0, 1.5], [2, 0.5], [1, 1], [-3, 2], [-2, 1], [-1, 1], [0, 1], [2, 1], [1, 3], [null, 1],
  [3, 1.5], [2, 0.5], [1, 1], [-1, 1], [0, 4],
];

/**
 * Fixed compositional identity for each location.
 *
 * Chord sequences and motifs are composed and repeatable. Pads, subtle variations, ambience,
 * intensity layers and selected ornaments remain procedurally generated, creating a hybrid score.
 *
 * motifNotes: [scale degree | null (rest), beats].
 * prog: this location's own chord progressions (four chord changes per 8-bar phrase).
 * sequence: indexes into this location's prog, one index per 8-bar phrase.
 * motifEvery: replay the location's composed lead motif every N bars.
 */
export const AREA_COMPOSITIONS = {
  title: {
    name: 'The First Resonance', sequence: [0, 1, 2, 3], motifVoice: 'bell', motifEvery: 8, motif: 'full', motifLevel: 0.82, padWave: 'triangle', padDetune: [-3, 4], padAttack: 2.8, droneWave: 'sine',
    prog: [[0, 5, 2, 6], [3, 0, 5, 1], [0, 3, 6, 2], [5, 1, 4, 0]],
    motifNotes: [[0, 2], [2, 1], [4, 1], [3, 2], [2, 2], [0, 3], [null, 1], [4, 2], [3, 1], [2, 1], [0, 4]],
  },
  town: {
    name: 'Hearthlight', sequence: [0, 1, 2, 3], motifVoice: 'pluck', motifEvery: 8, motif: 'full', motifLevel: 0.48, padWave: 'triangle', padDetune: [-5, 5], padAttack: 1.4, droneWave: 'triangle',
    prog: [[0, 3, 4, 0], [2, 5, 1, 4], [0, 4, 3, 5], [6, 2, 0, 3]],
    motifNotes: [[0, 1], [2, 1], [4, 2], [2, 1], [1, 1], [0, 2], [null, 2], [3, 1], [4, 1], [2, 2], [0, 2]],
  },
  greyfields: {
    name: 'Where the Wind Remembers', sequence: [0, 1, 2, 3], motifVoice: 'flute', motifEvery: 8, motif: 'full', motifLevel: 0.58, padWave: 'sine', padDetune: [-2, 3], padAttack: 3.2, droneWave: 'sawtooth',
    prog: [[0, 1, 5, 0], [3, 6, 1, 5], [0, 5, 3, 1], [6, 0, 4, 1]],
    motifNotes: [[0, 2], [1, 1], [3, 2], [2, 1], [0, 3], [null, 1], [-1, 2], [1, 1], [0, 4]],
  },
  belltower: {
    name: 'The Hollow Bell', sequence: [0, 1, 2, 3], motifVoice: 'bell', motifEvery: 8, motif: 'full', motifLevel: 0.9, padWave: 'sawtooth', padDetune: [-11, 9], padAttack: 1.8, droneWave: 'sawtooth',
    prog: [[0, 6, 5, 6], [3, 1, 6, 4], [0, 5, 2, 6], [4, 6, 1, 0]],
    motifNotes: [[0, 3], [null, 1], [3, 1], [2, 1], [0, 3], [null, 2], [-1, 2], [0, 4]],
  },
  catacombs: {
    name: 'Below the Last Light', sequence: [0, 1, 2, 3], motifVoice: 'flute', motifEvery: 8, motif: 'full', motifLevel: 0.52, padWave: 'sawtooth', padDetune: [-4, 6], padAttack: 2.5, droneWave: 'triangle',
    prog: [[0, 5, 0, 4], [3, 1, 5, 0], [0, 3, 6, 1], [5, 0, 4, 1]],
    motifNotes: [[0, 2], [-1, 1], [0, 1], [3, 2], [2, 2], [null, 2], [-2, 2], [-1, 1], [0, 4]],
  },
  cistern: {
    name: 'The Drowned Archive', sequence: [0, 1, 2, 3], motifVoice: 'pluck', motifEvery: 8, motif: 'full', motifLevel: 0.64, padWave: 'sine', padDetune: [-1, 2], padAttack: 3.6, droneWave: 'sine',
    prog: [[2, 0, 1, 0], [5, 3, 0, 4], [1, 6, 2, 0], [4, 1, 5, 0]],
    motifNotes: [[0, 2], [2, 1], [3, 2], [2, 1], [null, 2], [-1, 2], [0, 3], [2, 1], [0, 4]],
  },
  hollow: {
    name: 'Ember Beneath the Stone', sequence: [0, 1, 2, 3], motifVoice: 'bell', motifEvery: 8, motif: 'full', motifLevel: 0.58, padWave: 'sawtooth', padDetune: [-13, 11], padAttack: 1.1, droneWave: 'sawtooth',
    prog: [[0, 1, 0, 1], [4, 6, 1, 0], [0, 5, 2, 1], [3, 0, 6, 1]],
    motifNotes: [[0, 1], [1, 1], [4, 2], [3, 1], [1, 2], [0, 1], [null, 1], [-1, 2], [0, 4]],
  },
  ashthrone: {
    name: 'Crown of Cinders', sequence: [0, 1, 2, 3], motifVoice: 'flute', motifEvery: 8, motif: 'full', motifLevel: 0.58, padWave: 'sawtooth', padDetune: [-16, 13], padAttack: 0.9, droneWave: 'sawtooth',
    prog: [[0, 1, 0, 6], [4, 1, 5, 1], [0, 6, 3, 1], [5, 0, 2, 6]],
    motifNotes: [[0, 2], [1, 1], [4, 1], [3, 2], [1, 2], [null, 1], [-1, 1], [0, 4]],
  },
  rift: {
    name: 'The Unmaking', sequence: [0, 1, 2, 3], motifVoice: 'bell', motifEvery: 8, motif: 'full', motifLevel: 0.7, padWave: 'triangle', padDetune: [-20, 17], padAttack: 0.7, droneWave: 'sawtooth',
    prog: [[0, 1, 2, 1], [4, 2, 0, 3], [0, 5, 2, 6], [3, 1, 4, 0]],
    motifNotes: [[0, 1], [2, 1], [4, 1], [6, 2], [4, 1], [2, 1], [0, 2], [null, 1], [-2, 2], [0, 3]],
  },
  ending: {
    name: 'A World Reawakened', sequence: [0, 1, 2, 3], motifVoice: 'flute', motifEvery: 8, motif: 'full', motifLevel: 0.78, padWave: 'triangle', padDetune: [-2, 2], padAttack: 3.0, droneWave: 'sine',
    prog: [[0, 4, 5, 3], [2, 3, 4, 0], [5, 1, 0, 4], [3, 4, 0, 5]],
    motifNotes: [[0, 2], [2, 1], [4, 2], [5, 1], [4, 2], [2, 2], [0, 3], [null, 1], [3, 2], [4, 4]],
  },
};

// 16-step percussion patterns: [low, mid, hi, rim] per density tier.
const PERC = {
  taiko: [
    ['x.......x.......', '................', '................', '....x.......x...'],
    ['x.....x.x.......', '....x.......x..x', '..........x.....', '..x...x...x...x.'],
    ['x..x..x.x..x..x.', '....x..x....x.xx', '..x.x...x.x.x..x', 'x.x.x.x.x.x.x.x.'],
  ],
  toms: [
    ['x...............', '........x.......', '................', '..x.......x.....'],
    ['x.......x.......', '....x......x....', '..x.......x...x.', 'x...x...x...x...'],
    ['x..x....x..x....', '....x.x.....x.x.', '.xx..x.x.xx..x.x', 'x.x.x.x.x.x.x.x.'],
  ],
  forge: [
    ['x.......x.......', '................', '................', '........x.......'],
    ['x.....x.x.......', '....x.......x...', '................', 'x.......x...x...'],
    ['x..x..x.x..x..x.', '....x..x....x..x', '..x.....x.x.....', 'x...x.x.x...x.x.'],
  ],
  war: [
    ['x...x...x...x...', '..x.......x.....', '................', 'x.x.x.x.x.x.x.x.'],
    ['x..xx...x..xx...', '..x...x...x...x.', '......x.......x.', 'x.x.x.x.x.x.x.x.'],
    ['x.xxx.x.x.xxx.x.', '..x.x.x...x.x.xx', '.x.x.x.x.x.x.x.x', 'xxxxxxxxxxxxxxxx'],
  ],
  soft: [
    ['x...............', '................', '................', '................'],
    ['x.......x.......', '................', '................', '....x.......x...'],
    ['x.....x.x.......', '....x.......x...', '................', '..x...x...x...x.'],
  ],
};
const PERC_KIT = {
  taiko: ['mus_taiko_low', 'mus_taiko_mid', 'mus_tom_hi', 'mus_rim'],
  toms: ['mus_taiko_low', 'mus_tom_hi', 'mus_frame', 'mus_rattle'],
  forge: ['mus_taiko_low', 'mus_taiko_mid', 'mus_tom_hi', 'mus_anvil'],
  war: ['mus_taiko_low', 'mus_taiko_mid', 'mus_tom_hi', 'mus_rim'],
  soft: ['mus_frame', 'mus_frame', 'mus_rim', 'mus_rim'],
};

/** Area themes. root = MIDI note of the tonic (low register). */
export const THEMES = {
  title: { bpm: 54, root: 50, mode: 'aeolian', prog: [[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4]], cut: 900, pad: 0.42, choir: 'a', choirLvl: 0.32, drone: 0.4, droneCut: 260, perc: null, motif: 'full', motifEvery: 8, maxI: 0.35 },
  town: { bpm: 60, root: 50, mode: 'dorian', prog: [[0, 3, 0, 4], [0, 5, 3, 4], [0, 6, 3, 0]], cut: 1100, pad: 0.38, choir: null, drone: 0.32, droneCut: 300, perc: 'soft', pluck: true, motif: 'frag', maxI: 0.6 },
  greyfields: { bpm: 70, root: 40, mode: 'phrygian', prog: [[0, 1, 0, 6], [0, 5, 3, 1], [0, 3, 1, 0], [5, 6, 0, 0]], cut: 800, pad: 0.4, choir: 'o', choirLvl: 0.2, drone: 0.45, droneCut: 280, perc: 'taiko', motif: 'frag' },
  belltower: { bpm: 76, root: 49, mode: 'aeolian', prog: [[0, 6, 5, 6], [0, 3, 6, 4], [0, 5, 6, 0]], cut: 850, pad: 0.38, choir: 'a', choirLvl: 0.25, drone: 0.45, droneCut: 260, perc: 'taiko', bellToll: true, motif: 'frag' },
  catacombs: { bpm: 64, root: 47, mode: 'harmonic', prog: [[0, 5, 0, 4], [0, 3, 5, 4], [0, 1, 0, 4]], cut: 700, pad: 0.38, choir: 'u', choirLvl: 0.28, drone: 0.45, droneCut: 220, perc: 'toms', motif: 'frag', echo: 0.45 },
  hollow: { bpm: 84, root: 41, mode: 'phrygianDom', prog: [[0, 1, 0, 1], [0, 6, 1, 0], [0, 1, 6, 5]], cut: 650, pad: 0.36, choir: 'a', choirLvl: 0.15, drone: 0.55, droneCut: 380, perc: 'forge', motif: 'frag' },
  ashthrone: { bpm: 92, root: 41, mode: 'phrygianDom', prog: [[0, 1, 0, 6], [0, 1, 5, 1], [0, 6, 5, 1]], cut: 700, pad: 0.36, choir: 'a', choirLvl: 0.25, drone: 0.55, droneCut: 400, perc: 'war', motif: null },
  rift: { bpm: 88, root: 46, mode: 'wholetone', prog: [[0, 1, 2, 1], [0, 3, 2, 4], [0, 2, 0, 1]], cut: 900, pad: 0.36, choir: 'u', choirLvl: 0.22, drone: 0.45, droneCut: 300, perc: 'taiko', warp: true, motif: 'frag' },
  ending: { bpm: 58, root: 50, mode: 'major', prog: [[0, 4, 5, 3], [0, 3, 4, 4], [5, 3, 0, 4]], cut: 1200, pad: 0.42, choir: 'a', choirLvl: 0.35, drone: 0.32, droneCut: 300, perc: null, motif: 'full', motifEvery: 8, maxI: 0.3 },
};
THEMES.cistern = THEMES.catacombs;

/** Layer output gains (gain staging): calm (base only) ≈ −24 dBFS RMS, full fight ≈ −14 dBFS RMS, peaks < 1. */
export const LAYER_GAIN = { base: 0.16, pulse: 0.5, perc: 0.42, aggr: 0.45, boss: 0.45 };

const VOWEL_F = { a: [730, 1090, 2440], o: [500, 850, 2400], u: [330, 720, 2450], e: [530, 1840, 2480] };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Layer gains for intensity I (0..1) and boss phase. */
function mixFor(I, bossPhase) {
  return {
    base: LAYER_GAIN.base * (1 - 0.3 * smooth(0.6, 1, I)),
    pulse: LAYER_GAIN.pulse * smooth(0.12, 0.4, I),
    perc: LAYER_GAIN.perc * smooth(0.33, 0.62, I),
    aggr: LAYER_GAIN.aggr * smooth(0.58, 0.9, I),
    boss: bossPhase ? LAYER_GAIN.boss : 0,
  };
}

/** One running area theme (its own output gain so areas can crossfade). */
class Theme {
  constructor(engine, id, t0) {
    this.e = engine; this.id = id; this.def = { ...(THEMES[id] || THEMES.greyfields), ...(AREA_COMPOSITIONS[id] || {}) };
    const c = engine.ctx, d = this.def;
    this.rng = mulberry32(hashStr(id) ^ (engine.seed >>> 0));
    this.out = c.createGain(); this.out.gain.value = 0;
    this.out.connect(engine.input);
    this.layers = {};
    for (const k of ['base', 'pulse', 'perc', 'aggr', 'boss']) {
      const g = c.createGain(); g.gain.value = k === 'base' ? LAYER_GAIN.base : 0; g.connect(this.out); this.layers[k] = g;
    }
    // aggressive layer gets a gentle saturation for brass bite
    this.aggrShape = c.createWaveShaper(); this.aggrShape.curve = engine.driveCurve; this.aggrShape.connect(this.layers.aggr);
    // optional echo (catacombs)
    if (d.echo) {
      const dl = c.createDelay(1.5), fb = c.createGain(), lp = c.createBiquadFilter();
      dl.delayTime.value = 60 / d.bpm * 0.75; fb.gain.value = d.echo; lp.type = 'lowpass'; lp.frequency.value = 1800;
      this.layers.base.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.out);
      this.echoNodes = [dl, fb, lp];
    }
    // shared slow LFO for pad filter motion (and pitch warp in the rift)
    this.lfo = c.createOscillator(); this.lfo.frequency.value = 0.07 + this.rng() * 0.05;
    this.lfoDepth = c.createGain(); this.lfoDepth.gain.value = d.cut * 0.35; this.lfo.connect(this.lfoDepth);
    this.warpDepth = c.createGain(); this.warpDepth.gain.value = d.warp ? 22 : 4; this.lfo.connect(this.warpDepth);
    this.lfo.start(t0);
    this.scale = MODES[d.mode] || MODES.aeolian;
    this.bar = 0; this.next = t0 + 0.05; this.chord = [0, 2, 4]; this.voicing = null;
    this.phrase = null; this.stopped = false;
    this._startDrone(t0);
  }

  get barDur() { return 4 * 60 / (this.def.bpm + this.e.tempoBoost()); }

  /** Semitone offset of scale degree (any integer, wraps octaves). */
  deg(d) {
    const n = this.scale.length, o = Math.floor(d / n);
    return this.scale[((d % n) + n) % n] + 12 * o;
  }

  _startDrone(t) {
    const c = this.e.ctx, d = this.def, r = d.root;
    const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = d.droneCut; flt.Q.value = 1.2;
    this.lfoDepth.connect(flt.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(d.drone, t + 4);
    flt.connect(g); g.connect(this.layers.base);
    const oscs = [];
    for (const [m, type, det, lvl] of [[r - 12, d.droneWave || 'sawtooth', -6, 0.5], [r - 12, d.droneWave || 'sawtooth', 7, 0.5], [r - 12, 'sine', 0, 0.7], [r - 5, d.droneWave || 'sawtooth', 3, 0.22]]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = midiHz(m); o.detune.value = det;
      this.warpDepth.connect(o.detune);
      const og = c.createGain(); og.gain.value = lvl; o.connect(og); og.connect(flt);
      o.start(t); oscs.push(o);
    }
    this.drone = { oscs, g, flt };
  }

  stop(t, fade = 3) {
    if (this.stopped) return;
    this.stopped = true;
    const g = this.out.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
    const end = t + fade + 0.1;
    for (const o of this.drone.oscs) { try { o.stop(end); } catch (e) { /* already stopped */ } }
    try { this.lfo.stop(end); } catch (e) { /* noop */ }
    this.endTime = end + 4;
  }

  dispose() { try { this.out.disconnect(); } catch (e) { /* noop */ } }

  /** Set layer gains for the current (smoothed) intensity. */
  setMix(t, I, bossPhase) {
    const L = this.layers, tc = 0.5, G = mixFor(I, bossPhase);
    for (const k of Object.keys(G)) L[k].gain.setTargetAtTime(G[k], t, k === 'base' ? 1.5 : k === 'boss' ? 1.0 : tc);
  }

  /** Schedule all bars that start before `until` (ctx seconds). */
  schedule(until) {
    while (!this.stopped && this.next < until) {
      this._bar(this.bar, this.next);
      this.next += this.barDur;
      this.bar++;
    }
  }

  _bar(b, t) {
    const d = this.def, e = this.e, I = e.level(), bd = this.barDur, beat = bd / 4;
    const chordBars = 2, phraseBars = 8;
    if (b % phraseBars === 0) {
      const R = this.rng;
      const phraseIndex = d.sequence ? d.sequence[Math.floor((b / phraseBars) % d.sequence.length)] : Math.floor(R() * d.prog.length);
      this.phrase = d.prog[phraseIndex % d.prog.length];
      this.phraseSeed = Math.floor(R() * 1e9);
      if (e.bossPhase) this._bossPhrase(t);
      if (d.bellToll && R() < 0.6) e.buf('mus_bell_toll', this.layers.base, t, { vol: 0.55, rate: Math.pow(2, (d.root + 12 - 57) / 12) });
    }
    if (b % chordBars === 0) {
      const degree = this.phrase[Math.floor((b % phraseBars) / chordBars)];
      this._chord(degree, t, bd * chordBars, b);
    }
    // ---- pulse layer: heartbeat on 1 and 3, sub pulse on 8ths (accented)
    if (I > 0.08) {
      const hb = 0.9 * (1 - 0.6 * smooth(0.5, 0.9, I));
      e.buf('mus_heartbeat', this.layers.pulse, t, { vol: hb });
      if (I > 0.25) e.buf('mus_heartbeat', this.layers.pulse, t + 2 * beat, { vol: hb * 0.8 });
      const root = d.root + this.deg(this.chord[0]) - 12;
      const rate = Math.pow(2, (root - 33) / 12);
      for (let k = 0; k < 8; k++) {
        if (I < 0.3 && k % 2) continue;
        e.buf('mus_low_a1', this.layers.pulse, t + k * beat / 2, { vol: (k % 2 ? 0.3 : 0.55), rate });
      }
    }
    // ---- percussion
    if (d.perc && I > 0.28) this._perc(b, t, beat / 4, I);
    // ---- aggressive: string ostinato + brass stabs
    if (I > 0.52) this._aggr(b, t, beat, I);
    // ---- boss layer extras
    if (e.bossPhase) this._boss(b, t, beat);
    // ---- composed area lead: a complete, recognizable motif on a fixed 8-bar cycle.
    // Sparse fragments are retained only for legacy themes without a full composition.
    if (d.motif === 'full' && b % (d.motifEvery || 8) === 0) this._motif(t, beat, 0);
    else if (d.motif === 'frag' && b % 8 === 4 && I < 0.55 && this.rng() < 0.45) this._fragment(t, beat);
    if (d.pluck && I < 0.7) this._pluck(b, t, beat);
  }

  _voice(degree) {
    // triad in the pad register, voice-led toward the previous voicing
    const d = this.def, base = d.root + 12;
    const tones = [0, 2, 4].map((k) => this.deg(degree + k));
    let best = null, bestCost = 1e9;
    for (let inv = 0; inv < 3; inv++) {
      const v = tones.map((s, i) => base + s + (i < inv ? 12 : 0)).sort((a, b) => a - b);
      for (const sh of [-12, 0, 12]) {
        const vv = v.map((m) => m + sh);
        if (vv[0] < d.root + 7 || vv[2] > d.root + 31) continue;
        const cost = this.voicing ? vv.reduce((s, m, i) => s + Math.abs(m - this.voicing[i]), 0) : Math.abs(vv[1] - (d.root + 19));
        if (cost < bestCost) { bestCost = cost; best = vv; }
      }
    }
    this.voicing = best || tones.map((s) => base + s);
    return this.voicing;
  }

  _chord(degree, t, dur, b) {
    const d = this.def, e = this.e, c = e.ctx;
    this.chord = [degree, degree + 2, degree + 4];
    const notes = this._voice(degree);
    const len = dur + 1.8, att = Math.min(this.def.padAttack ?? 2.5, dur * 0.35);
    for (const m of notes) this._pad(t, m, len, att, d.pad / notes.length * 1.4);
    // bass: chord root an octave below the pad
    this._pad(t, d.root + this.deg(degree) - (this.deg(degree) > 6 ? 12 : 0), len, att, d.pad * 0.55, d.cut * 0.5);
    if (d.choir && (b % 4 === 0 || e.level() > 0.4)) {
      const top = notes.map((m) => m + 12);
      for (const m of top.slice(1)) this._choir(t + 0.1, m, len, att * 1.2, d.choirLvl / 2);
    }
  }

  _pad(t, midi, len, att, lvl, cut = this.def.cut * 1.3) {
    const c = this.e.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + att);
    g.gain.setValueAtTime(lvl, t + len - 1.8); g.gain.linearRampToValueAtTime(0, t + len);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.8;
    this.lfoDepth.connect(f.frequency);
    const hz = midiHz(midi), oscs = [], warp = this.def.warp;
    for (const det of (this.def.padDetune || [-8, 7])) {
      const o = c.createOscillator(); o.type = this.def.padWave || 'sawtooth'; o.frequency.value = hz; o.detune.value = det + (this.rng() - 0.5) * 4;
      if (warp) this.warpDepth.connect(o.detune);
      o.connect(f); o.start(t); o.stop(t + len + 0.05); oscs.push(o);
    }
    f.connect(g); g.connect(this.layers.base);
    this._release(t + len + 0.2, f.frequency, warp ? oscs : null);
  }

  /** After a note ends, drop the persistent LFO → param connections so the note's nodes can be collected. */
  _release(when, filterParam, oscs) {
    setTimeoutSafe(this.e, () => {
      try { if (filterParam) this.lfoDepth.disconnect(filterParam); } catch (e) { /* noop */ }
      if (oscs) for (const o of oscs) { try { this.warpDepth.disconnect(o.detune); } catch (e) { /* noop */ } }
    }, when);
  }

  _choir(t, midi, len, att, lvl) {
    const c = this.e.ctx, fv = VOWEL_F[this.def.choir] || VOWEL_F.a;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + att);
    g.gain.setValueAtTime(lvl, t + len - 1.8); g.gain.linearRampToValueAtTime(0, t + len);
    const mix = c.createGain(); mix.gain.value = 1;
    const hz = midiHz(midi), oscs = [], warp = this.def.warp;
    for (const det of [-5, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz; o.detune.value = det;
      if (warp) this.warpDepth.connect(o.detune);
      o.connect(mix); o.start(t); o.stop(t + len + 0.05); oscs.push(o);
    }
    if (warp) this._release(t + len + 0.2, null, oscs);
    fv.forEach((F, i) => {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = F; bp.Q.value = F / (80 + i * 40);
      const bg = c.createGain(); bg.gain.value = [1.6, 0.8, 0.35][i];
      mix.connect(bp); bp.connect(bg); bg.connect(g);
    });
    g.connect(this.layers.base);
  }

  _perc(b, t, step, I) {
    const d = this.def, e = this.e, style = d.perc;
    const tier = e.bossPhase >= 2 || I > 0.82 ? 2 : I > 0.55 ? 1 : 0;
    const pat = PERC[style][tier], kit = PERC_KIT[style];
    const fill = b % 8 === 7 && tier > 0;
    const R = mulberry32(this.phraseSeed + b * 31);
    for (let k = 0; k < 4; k++) {
      const row = fill && k === 2 ? '....x.x.xxxxxxxx' : pat[k];
      for (let i = 0; i < 16; i++) {
        if (row[i] !== 'x') continue;
        if (tier === 0 && R() < 0.15) continue;
        const accent = i % 4 === 0 ? 1 : 0.7;
        const vol = [1.0, 0.75, 0.55, 0.35][k] * accent * (0.88 + R() * 0.24) * (fill && k === 2 ? 0.4 + 0.6 * i / 16 : 1);
        e.buf(kit[k], this.layers.perc, t + i * step + (R() - 0.5) * 0.008, { vol });
      }
    }
    if (style === 'war' && b % 4 === 0) e.buf('mus_boom', this.layers.perc, t, { vol: 0.5 });
  }

  _aggr(b, t, beat, I) {
    const d = this.def, e = this.e;
    const tones = this.chord.map((k) => d.root + 12 + this.deg(k));
    const dense = I > 0.8 || e.bossPhase >= 2;
    const n = dense ? 16 : 8, stepT = 4 * beat / n;
    const pattern = [0, 1, 2, 1, 0, 2, 1, 2];
    for (let i = 0; i < n; i++) {
      const m = tones[pattern[i % 8]] + (i % 8 === 6 ? 12 : 0);
      e.buf('mus_string_a3', this.aggrShape, t + i * stepT, { vol: (i % 4 === 0 ? 0.4 : 0.26), rate: Math.pow(2, (m - 57) / 12) });
    }
    const R = mulberry32(this.phraseSeed ^ (b * 977));
    const stabs = dense ? [0, 6, 10] : (b % 2 === 0 ? [0] : [6]);
    const root = d.root + this.deg(this.chord[0]);
    for (const s of stabs) {
      if (R() < 0.15 && s !== 0) continue;
      e.buf('mus_brass_a2', this.aggrShape, t + s * beat / 4, { vol: 0.5, rate: Math.pow(2, (root - 45) / 12) });
      e.buf('mus_brass_a2', this.aggrShape, t + s * beat / 4, { vol: 0.3, rate: Math.pow(2, (root + 7 - 45) / 12) });
    }
  }

  _bossPhrase(t) {
    this.e.buf('mus_gong', this.layers.boss, t, { vol: 0.5 });
    this.e.buf('mus_boom', this.layers.boss, t, { vol: 0.7 });
  }

  _boss(b, t, beat) {
    const e = this.e, d = this.def;
    const root = d.root + this.deg(this.chord[0]);
    if (b % 2 === 0) e.buf('mus_choir_hit_a3', this.layers.boss, t, { vol: 0.55, rate: Math.pow(2, (root + 12 - 57) / 12) });
    if (e.bossPhase >= 3) for (let k = 0; k < 4; k++) e.buf('mus_taiko_low', this.layers.boss, t + k * beat, { vol: 0.5 });
    else if (e.bossPhase === 2 && b % 2 === 1) e.buf('mus_timp_roll', this.layers.boss, t + 2 * beat, { vol: 0.35 });
  }

  _motif(t, beat, alt) {
    const d = this.def, e = this.e;
    let tt = t;
    for (const [dg, beats] of (d.motifNotes || MOTIF)) {
      if (dg !== null) {
        const m = d.root + 24 + this.deg(dg);
        const level = d.motifLevel ?? 0.4;
        if (d.motifVoice === 'flute') this._flute(tt, m, beats * beat * 0.95, level);
        else if (d.motifVoice === 'pluck') e.buf('mus_pluck_a3', this.layers.base, tt, { vol: level * 0.85, rate: Math.pow(2, (m - 57) / 12) });
        else e.buf('mus_bell_a4', this.layers.base, tt, { vol: level * 1.35, rate: Math.pow(2, (m - 69) / 12) });
      }
      tt += beats * beat;
    }
  }

  _fragment(t, beat) {
    // Short, quiet callback to the area's composed lead motif.
    const d = this.def, e = this.e, R = this.rng;
    const motif = d.motifNotes || MOTIF;
    const start = Math.floor(R() * Math.max(1, motif.length - 4));
    const n = Math.min(motif.length - start, 3 + Math.floor(R() * 3));
    let tt = t;
    for (let i = start; i < start + n; i++) {
      const [dg, beats] = motif[i];
      if (dg !== null) {
        const m = d.root + 24 + this.deg(dg);
        if (d.motifVoice === 'flute') this._flute(tt, m, beats * beat * 0.82, (d.motifLevel ?? 0.4) * 0.55);
        else if (d.motifVoice === 'pluck') e.buf('mus_pluck_a3', this.layers.base, tt, { vol: (d.motifLevel ?? 0.4) * 0.48, rate: Math.pow(2, (m - 57) / 12) });
        else e.buf('mus_bell_a4', this.layers.base, tt, { vol: (d.motifLevel ?? 0.4) * 0.7, rate: Math.pow(2, (m - 69) / 12) });
      }
      tt += beats * beat;
    }
  }

  _flute(t, midi, dur, lvl) {
    const c = this.e.ctx, hz = midiHz(midi);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.12);
    g.gain.setValueAtTime(lvl * 0.8, t + Math.max(0.15, dur - 0.2)); g.gain.linearRampToValueAtTime(0, t + dur + 0.25);
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz;
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = hz * 2;
    const g2 = c.createGain(); g2.gain.value = 0.25;
    const vib = c.createOscillator(); vib.frequency.value = 5.2; const vd = c.createGain(); vd.gain.value = 9;
    vib.connect(vd); vd.connect(o.detune); vd.connect(o2.detune);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.layers.base);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + 0.3); }
  }

  _pluck(b, t, beat) {
    // town: sparse lute-like arpeggio on chord tones
    const d = this.def, e = this.e, R = mulberry32(this.phraseSeed + b * 7);
    const tones = this.chord.map((k) => d.root + 12 + this.deg(k));
    const steps = [0, 3, 4, 6].filter(() => R() < 0.75);
    for (const s of steps) {
      const m = tones[Math.floor(R() * 3)] + (R() < 0.3 ? 12 : 0);
      e.buf('mus_pluck_a3', this.layers.base, t + s * beat / 2, { vol: 0.22, rate: Math.pow(2, (m - 57) / 12) });
    }
  }
}

function setTimeoutSafe(engine, fn, when) {
  // defer a cleanup until ctx time `when` (only meaningful for live contexts)
  if (!engine.live) return;
  const ms = Math.max(0, (when - engine.ctx.currentTime) * 1000);
  setTimeout(fn, ms);
}

/**
 * Music engine. `host` provides {ctx, out (AudioNode), buffer(id) → AudioBuffer|null, prefetch(ids), play(id, opts)}.
 * Public API (via G.audio.music): setArea(id), setIntensity(x), boss(phase|null), stinger(id).
 */
export class Music {
  constructor(host) {
    this.host = host;
    this.ctx = null; this.input = null;
    this.area = null; this.theme = null; this.old = [];
    this.target = 0; this.cur = 0; this.bossPhase = 0;
    this.seed = 1; this.live = true;
    this.enabled = true;
  }

  /** Connect to an audio context (live or offline). */
  attach(ctx, out, { live = true, seed = (Math.random() * 1e9) | 0 } = {}) {
    this.ctx = ctx; this.live = live; this.seed = seed;
    this.input = ctx.createGain(); this.input.gain.value = 1;
    this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 32; this.hp.Q.value = 0.7;
    // peak tamer: linear below 0.6, soft knee to 0.95 (no make-up gain, unlike DynamicsCompressor), so
    // coincident downbeats (taiko + brass + pulse) never clip while the intensity range stays intact
    this.clip = ctx.createWaveShaper();
    const cn = 2048, cc = new Float32Array(cn);
    for (let i = 0; i < cn; i++) { const x = (i / (cn - 1)) * 4 - 2, a = Math.abs(x); cc[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); }
    this.clip.curve = cc; this.clip.oversample = '2x';
    this.pre = ctx.createGain(); this.pre.gain.value = 0.5;   // the curve spans ±2: map signal ±2 onto the shaper's ±1 input range
    this.duck = ctx.createGain(); this.duck.gain.value = 1;
    this.input.connect(this.hp); this.hp.connect(this.pre); this.pre.connect(this.clip); this.clip.connect(this.duck); this.duck.connect(out);
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
    this.driveCurve = curve;
    if (this.area) { const a = this.area; this.area = null; this.setArea(a); }
  }

  level() { return Math.max(this.cur, [0, 0.72, 0.86, 1][this.bossPhase] || 0); }
  tempoBoost() { return [0, 4, 9, 14][this.bossPhase] || 0; }

  /** Play an instrument buffer into `dest` at time t. */
  buf(id, dest, t, { vol = 1, rate = 1 } = {}) {
    const b = this.host.buffer(id);
    if (!b || !this.ctx) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = rate;
    g.gain.value = vol;
    s.connect(g); g.connect(dest);
    s.start(Math.max(t, c.currentTime));
  }

  /** Switch the area theme (smooth crossfade). ids: title, town, greyfields, belltower, catacombs, hollow, ashthrone, rift, ending. */
  setArea(id) {
    if (!THEMES[id]) id = 'greyfields';
    if (id === this.area && this.theme && !this.theme.stopped) return;
    this.area = id;
    this.host.prefetch?.(['mus_bell_a4', 'mus_gong', 'mus_choir_hit_a3', 'mus_timp_roll']);
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    if (this.theme) { this.theme.stop(t, 3.5); this.old.push(this.theme); }
    this.theme = new Theme(this, id, t + 0.1);
    const g = this.theme.out.gain;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + 4);
    const maxI = THEMES[id].maxI ?? 1;
    if (this.target > maxI) this.target = maxI;
  }

  /** 0..1 combat intensity (smoothed: rises over ~1.5 s, falls over ~6 s). Overrides auto intensity for 5 s. */
  setIntensity(x) {
    this.target = Math.min(1, Math.max(0, +x || 0));
    this.manualUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 5000;
  }

  /** Intensity from the automatic combat estimator (hooks.js); ignored while a manual value is fresh. */
  autoIntensity(x) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < (this.manualUntil || 0)) return;
    this.target = Math.min(1, Math.max(0, +x || 0));
  }

  /** Boss mode: phase 1..3 escalates; null/0 returns to the area theme. */
  boss(phase) {
    const p = phase ? Math.max(1, Math.min(3, phase | 0)) : 0;
    if (p && !this.bossPhase) this.host.prefetch?.(['mus_gong', 'mus_choir_hit_a3', 'mus_timp_roll', 'stinger_boss_intro', 'stinger_boss_defeated']);
    if (!p && this.bossPhase) this.target = Math.min(this.target, 0.3);
    this.bossPhase = p;
  }

  /** One-shot stinger over a ducked theme: boss_intro, boss_defeated, death, area, quest, difficulty (or a full stinger_* id). */
  stinger(id) {
    const full = id.startsWith('stinger_') ? id : 'stinger_' + id;
    const h = this.host.play(full, {});
    if (this.ctx && this.duck) {
      const t = this.ctx.currentTime, g = this.duck.gain;
      const len = this.host.buffer(full)?.duration || 3;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.3, t + 0.15);
      g.setValueAtTime(0.3, t + Math.max(0.3, len - 1.5));
      g.linearRampToValueAtTime(1, t + len + 1.5);
    }
    return h;
  }

  /** Advance smoothing + scheduling. lookahead seconds. */
  tick(dt, lookahead = 0.3) {
    if (!this.ctx || !this.theme) return;
    const up = 0.55, down = 0.12;
    const maxI = this.theme.def.maxI ?? 1;
    const tgt = Math.min(this.target, maxI);
    this.cur += Math.max(-down * dt, Math.min(up * dt, tgt - this.cur));
    const t = this.ctx.currentTime;
    this.theme.setMix(t, this.level(), this.bossPhase);
    this.theme.schedule(t + lookahead);
    this.old = this.old.filter((th) => { if (t > th.endTime) { th.dispose(); return false; } return true; });
  }

  /** Offline helper: schedule everything for `seconds` up-front at a fixed intensity (OfflineAudioContext). */
  scheduleOffline(seconds, intensity = 0.5, boss = 0) {
    this.target = this.cur = intensity; this.bossPhase = boss;
    if (!this.theme) return;
    this.theme.out.gain.cancelScheduledValues(0); this.theme.out.gain.setValueAtTime(1, 0);
    // set layer gains instantly for offline renders
    const L = this.theme.layers, G = mixFor(this.level(), boss);
    for (const k of Object.keys(G)) L[k].gain.value = G[k];
    this.theme.schedule(seconds);
  }

  stats() { return { area: this.area, intensity: +this.cur.toFixed(3), target: this.target, boss: this.bossPhase, bar: this.theme?.bar ?? 0 }; }
}
