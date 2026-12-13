// Emberwild audio — ambience beds per area (Brief #108): live, never-repeating noise beds (wind, cave
// tone, trickling water, lava rumble + hiss, campfire roar, rain) plus randomly scheduled one-shots
// from the catalog (crows, drips with echo, moans, lava bubbles, steam, embers, distant bells, thunder).

import { library } from './score/library.js';

/** Per-area ambience definition. events: [id, minGap, maxGap, vol, mode?]. */
export const AMBIENCE = {
  title: { wind: 0.32, windCut: [280, 900], fire: 0.22, events: [['amb_bell_far', 35, 70, 0.8], ['amb_gust', 14, 30, 0.6], ['amb_crackle', 2, 5, 0.5]] },
  town: { wind: 0.25, windCut: [300, 1000], fire: 0.42, events: [['amb_crackle', 1.2, 3.5, 0.75], ['amb_murmur', 9, 20, 0.7], ['world_forge_hammer', 10, 22, 0.32, 'burst'], ['amb_bell_far', 60, 120, 0.5]] },
  greyfields: { wind: 0.55, windCut: [250, 1300], events: [['amb_crow', 7, 20, 0.85], ['amb_rustle', 6, 14, 0.6], ['amb_gust', 9, 22, 0.7], ['world_bell_distant', 40, 85, 0.8]], weather: true },
  belltower: { wind: 0.45, windCut: [700, 2400], windQ: 3, hum: 0.12, events: [['amb_creak', 7, 18, 0.7], ['amb_chains', 14, 30, 0.6], ['amb_gust', 10, 24, 0.6]] },
  catacombs: { cave: 0.5, trickle: 0.16, events: [['amb_drip', 0.5, 2.2, 0.85], ['amb_moan', 16, 40, 0.65], ['amb_chains', 22, 48, 0.5], ['amb_creak', 18, 40, 0.45]] },
  cistern: { cave: 0.55, trickle: 0.3, events: [['amb_drip', 0.4, 1.6, 0.85], ['amb_moan', 14, 35, 0.7]] },
  hollow: { lava: 0.55, hissBed: 0.12, events: [['amb_lava_bubble', 1.2, 3.5, 0.8], ['amb_steam_hiss', 5, 13, 0.6], ['amb_ember_pop', 0.8, 2.6, 0.6], ['amb_rumble_distant', 14, 30, 0.65]] },
  ashthrone: { lava: 0.7, hissBed: 0.15, wind: 0.42, windCut: [180, 800], events: [['amb_roar_distant', 22, 45, 0.7], ['amb_lava_bubble', 1.2, 3, 0.8], ['amb_rumble_distant', 9, 22, 0.7], ['amb_ember_pop', 0.8, 2.5, 0.6]] },
  rift: { wind: 0.22, windCut: [400, 1500], warp: 0.16, events: [['amb_rift_whisper', 5, 13, 0.75], ['amb_chains', 18, 40, 0.4]] },
  ending: { wind: 0.22, windCut: [300, 900], fire: 0.16, events: [['amb_bell_far', 25, 50, 0.7], ['amb_gust', 14, 30, 0.5]] },
};

/** Atmosphäre eines Gebiets samt Änderungen aus dem Audio-Studio. */
export const ambienceOf = (id) => ({ ...AMBIENCE[id], ...library.over('ambience', id) });

/** Named events for ambience.event(name). */
const EVENT_IDS = {
  bell: 'world_bell_distant', crow: 'amb_crow', roar: 'amb_roar_distant', quake: 'world_quake', horde: 'world_horde_distant',
  gust: 'amb_gust', moan: 'amb_moan', drip: 'amb_drip', chains: 'amb_chains', whisper: 'amb_rift_whisper',
};

export class Ambience {
  /** host: {ctx, play(id, opts), prefetch(ids), has(id)} */
  constructor(host) {
    this.host = host; this.ctx = null; this.out = null;
    this.area = null; this.bed = null; this.oldBeds = [];
    this.rain = false; this.rainGain = null; this.storm = false;
    this.next = {}; this.nextThunder = 0; this.mod = 0;
    this.noise = null;
  }

  attach(ctx, out) {
    this.ctx = ctx; this.out = out;
    this.noise = { white: this._noiseBuf('white'), pink: this._noiseBuf('pink'), brown: this._noiseBuf('brown') };
    this._buildRain();
    if (this.area) { const a = this.area; this.area = null; this.setArea(a); }
  }

  _noiseBuf(color) {
    const c = this.ctx, len = Math.round(c.sampleRate * 4.3), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'white') d[i] = w * 0.5;
      else if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
      else { br = (br + 0.02 * w) / 1.02; d[i] = br * 1.6; }
    }
    // crossfade the ends so the loop is seamless
    const xf = Math.round(c.sampleRate * 0.25);
    for (let i = 0; i < xf; i++) { const u = i / xf; d[i] = d[i] * u + d[len - xf + i] * (1 - u); }
    return b;
  }

  _src(color, dest, offset = Math.random() * 3) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise[color]; s.loop = true;
    s.loopEnd = s.buffer.duration - 0.25;
    s.connect(dest); s.start(this.ctx.currentTime, offset);
    return s;
  }

  _filter(type, f, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  _gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }

  /** Build the live bed for an area definition. Returns {out, srcs, mods: [{param, lo, hi, every, tc}]}. */
  _buildBed(def) {
    const c = this.ctx, out = this._gain(0), srcs = [], mods = [], oscs = [];
    out.connect(this.out);
    if (def.wind) {
      const [lo, hi] = def.windCut || [300, 1200];
      for (const pan of [-0.6, 0.6]) {
        const bp = this._filter('bandpass', (lo + hi) / 2, def.windQ || 0.9), g = this._gain(def.wind * 0.6), p = c.createStereoPanner();
        p.pan.value = pan; bp.connect(g); g.connect(p); p.connect(out);
        srcs.push(this._src('pink', bp));
        mods.push({ param: bp.frequency, lo, hi, every: [1.5, 4], tc: 1.6 }, { param: g.gain, lo: def.wind * 0.25, hi: def.wind, every: [1.2, 3.5], tc: 1.2 });
      }
    }
    if (def.fire) {
      const lp = this._filter('lowpass', 380, 0.8), g = this._gain(def.fire);
      lp.connect(g); g.connect(out); srcs.push(this._src('brown', lp));
      mods.push({ param: g.gain, lo: def.fire * 0.6, hi: def.fire, every: [0.3, 1.0], tc: 0.2 });
    }
    if (def.cave) {
      const lp = this._filter('lowpass', 150, 0.9), g = this._gain(def.cave);
      lp.connect(g); g.connect(out); srcs.push(this._src('brown', lp));
      const bp = this._filter('bandpass', 420, 0.6), g2 = this._gain(def.cave * 0.25);
      bp.connect(g2); g2.connect(out); srcs.push(this._src('pink', bp));
      mods.push({ param: g.gain, lo: def.cave * 0.7, hi: def.cave, every: [2, 5], tc: 2 });
    }
    if (def.trickle) {
      const bp = this._filter('bandpass', 3000, 2.2), g = this._gain(def.trickle), p = c.createStereoPanner();
      p.pan.value = Math.random() * 1.2 - 0.6;
      bp.connect(g); g.connect(p); p.connect(out); srcs.push(this._src('white', bp));
      mods.push({ param: bp.frequency, lo: 2000, hi: 4800, every: [0.06, 0.25], tc: 0.05 }, { param: g.gain, lo: def.trickle * 0.4, hi: def.trickle, every: [0.1, 0.4], tc: 0.08 });
    }
    if (def.lava) {
      for (const pan of [-0.5, 0.5]) {
        const lp = this._filter('lowpass', 95, 1.0), g = this._gain(def.lava), p = c.createStereoPanner();
        p.pan.value = pan; lp.connect(g); g.connect(p); p.connect(out); srcs.push(this._src('brown', lp));
        mods.push({ param: g.gain, lo: def.lava * 0.5, hi: def.lava * 1.1, every: [1.5, 4], tc: 1.5 });
      }
    }
    if (def.hissBed) {
      const hp = this._filter('highpass', 3200, 0.7), g = this._gain(def.hissBed);
      hp.connect(g); g.connect(out); srcs.push(this._src('white', hp));
      mods.push({ param: g.gain, lo: 0, hi: def.hissBed, every: [2, 6], tc: 1.5 });
    }
    if (def.hum) {
      const g = this._gain(def.hum); g.connect(out);
      for (const [f, a] of [[69.3, 0.6], [138.6, 0.5], [165.0, 0.25], [139.4, 0.4]]) {
        const o = c.createOscillator(); o.frequency.value = f; const og = this._gain(a);
        o.connect(og); og.connect(g); o.start(); oscs.push(o);
      }
      mods.push({ param: g.gain, lo: def.hum * 0.5, hi: def.hum, every: [3, 7], tc: 2.5 });
    }
    if (def.warp) {
      const g = this._gain(def.warp); const lp = this._filter('lowpass', 900, 0.7); lp.connect(g); g.connect(out);
      for (const f of [110, 116.5, 164.8]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(lp); o.start(); oscs.push(o); }
      mods.push({ param: g.gain, lo: def.warp * 0.2, hi: def.warp, every: [2, 5], tc: 1.8 }, { param: lp.frequency, lo: 300, hi: 1600, every: [2, 5], tc: 2 });
    }
    return { out, srcs, oscs, mods };
  }

  _buildRain() {
    const c = this.ctx;
    this.rainGain = this._gain(0); this.rainGain.connect(this.out);
    const hp = this._filter('highpass', 900, 0.7), lp = this._filter('lowpass', 7000, 0.7);
    hp.connect(lp); lp.connect(this.rainGain);
    const lp2 = this._filter('lowpass', 1400, 0.7), g2 = this._gain(0.6); lp2.connect(g2); g2.connect(this.rainGain);
    this.rainSrcs = [this._src('white', hp), this._src('pink', lp2)];
  }

  /** Switch area bed (3 s crossfade) and schedule its random events. */
  setArea(id) {
    if (!AMBIENCE[id]) id = id === 'cistern' ? 'cistern' : 'greyfields';
    if (id === this.area && this.bed) return;
    this.area = id;
    const def = this.def = ambienceOf(id);
    this.host.prefetch?.(def.events.map((e) => e[0]));
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.bed) {
      const old = this.bed;
      old.out.gain.cancelScheduledValues(t); old.out.gain.setValueAtTime(old.out.gain.value, t); old.out.gain.linearRampToValueAtTime(0, t + 3);
      old.end = t + 3.2;
      this.oldBeds.push(old);
    }
    this.bed = this._buildBed(def);
    this.bed.out.gain.setValueAtTime(0, t); this.bed.out.gain.linearRampToValueAtTime(1, t + 3);
    this.next = {};
    for (const e of def.events) this.next[e[0]] = t + e[1] * (0.3 + Math.random() * 0.7);
    if (!def.weather && this.rain) this.setRain(false);
  }

  /** Änderung aus dem Audio-Studio übernehmen. */
  refresh(id) { if (this.area && (!id || id === this.area)) { const a = this.area; this.area = null; this.setArea(a); } }

  /** Rain bed on/off (fades over 3 s). */
  setRain(on, level = 0.45) {
    this.rain = !!on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime, g = this.rainGain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? level : 0, t + 3);
  }

  /**
   * Fire an ambience event: thunder, lightning, rain_on, rain_off, rain (toggle), storm_on, storm_off,
   * bell, crow, roar, quake, horde, gust, moan, drip, chains, whisper — or any catalog id.
   */
  event(name, opts = {}) {
    const h = this.host, rp = () => Math.random() * 1.4 - 0.7;
    switch (name) {
      case 'thunder': return h.play('world_thunder', { pan: opts.pan ?? rp(), vol: opts.vol ?? 1, delay: opts.delay ?? Math.random() * 1.5 });
      case 'lightning':
        h.play('world_lightning', { pan: opts.pan ?? rp() * 0.5, vol: opts.vol ?? 0.8 });
        return h.play('world_thunder', { pan: rp(), vol: 1, delay: 0.3 + Math.random() * 0.9 });
      case 'rain_on': return this.setRain(true, opts.level);
      case 'rain_off': return this.setRain(false);
      case 'rain': return this.setRain(!this.rain, opts.level);
      case 'storm_on': this.storm = true; this.setRain(true, opts.level ?? 0.55); this.nextThunder = (this.ctx?.currentTime || 0) + 3; return null;
      case 'storm_off': this.storm = false; return this.setRain(false);
      default: {
        const id = EVENT_IDS[name] || (h.has(name) ? name : h.has('amb_' + name) ? 'amb_' + name : null);
        if (!id) { h.warnOnce?.('ambience event: ' + name); return null; }
        return h.play(id, Object.assign({ pan: rp() }, opts));
      }
    }
  }

  /** Called ~20×/s by the audio system: bed modulation + random events. */
  tick(dt) {
    if (!this.ctx || !this.bed) return;
    const t = this.ctx.currentTime, def = this.def || AMBIENCE[this.area];
    for (const m of this.bed.mods) {
      if (!m.at || t >= m.at) {
        m.param.setTargetAtTime(m.lo + Math.random() * (m.hi - m.lo), t, m.tc);
        m.at = t + m.every[0] + Math.random() * (m.every[1] - m.every[0]);
      }
    }
    for (const [id, mn, mx, vol, mode] of def.events) {
      if (t < this.next[id]) continue;
      this.next[id] = t + mn + Math.random() * (mx - mn);
      const pan = Math.random() * 1.4 - 0.7, v = vol * (0.7 + Math.random() * 0.3);
      if (mode === 'burst') {
        const n = 3 + Math.floor(Math.random() * 4), gap = 0.55 + Math.random() * 0.3;
        for (let i = 0; i < n; i++) this.host.play(id, { pan: -0.55, vol: v, delay: i * gap, bus: 'ambience' });
      } else this.host.play(id, { pan, vol: v, bus: 'ambience' });
    }
    if (this.storm && t >= this.nextThunder) {
      this.event(Math.random() < 0.3 ? 'lightning' : 'thunder');
      this.nextThunder = t + 12 + Math.random() * 20;
    }
    this.oldBeds = this.oldBeds.filter((b) => {
      if (t < b.end) return true;
      for (const s of b.srcs) { try { s.stop(); } catch (e) { /* noop */ } }
      for (const o of b.oscs) { try { o.stop(); } catch (e) { /* noop */ } }
      try { b.out.disconnect(); } catch (e) { /* noop */ }
      return false;
    });
  }

  stats() { return { area: this.area, rain: this.rain, storm: this.storm }; }
}
