// Musikregie: entscheidet, welcher Song wann spielt, und blendet zwischen ihnen. Gespielt wird mit score/player.js,
// welche Songs wohin gehören, steht in score/library.js (bearbeitbar im Audio-Studio der Verwaltung).
//
// Stufen: 0 Ruhe, 1 Spannung, 2 Kampf, 3 Höhepunkt. Im Gebiet folgt die Stufe dem Kampfgeschehen (autoIntensity), im
// Bosskampf der Phase. Jede Spur eines Songs sagt selbst, auf welchen Stufen sie klingt.
// Die frühere Musik (gerechnete Flächen) liegt in legacy/oldMusic.js; sie läuft nur noch auf Wunsch im Studio.
import { SongPlayer } from './score/player.js';
import { bank } from './score/bank.js';
import { library } from './score/library.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Music {
  /** host: { play(id, opts), buffer(id), prefetch(ids) } (nur für die alte Musik) */
  constructor(host) {
    this.host = host; this.ctx = null; this.enabled = true;
    this.area = null; this.where = null; this.night = false;
    this.target = 0; this.auto = 0; this.cur = 0; this.bossPhase = 0; this.bossId = null;
    this.player = null; this.old = []; this.signals = []; this.slot = null; this.pauseUntil = 0; this.held = false; this.hot = 0; this.cool = 0; this.turn = new Map();
    library.on((w) => this._changed(w));
  }

  attach(ctx, out) {
    this.ctx = ctx;
    this.bed = ctx.createGain(); this.over = ctx.createGain();       // Songs, darüber Signale
    this.tap = ctx.createGain(); this.bed.connect(this.tap); this.over.connect(this.tap); this.tap.connect(out);
    if (this.area) this._choose(1.2);
  }

  // ------------------------------------------------------------------------------------------------ was das Spiel meldet
  /** id: Musikname des Gebiets; o: { place: Gebiets-ID, biome } macht die Zuordnung genauer. */
  setArea(id, o = {}) {
    const chain = [o.biome && `provinz:${o.biome}`, o.place, id, 'greyfields'].filter(Boolean), p = chain.find((x) => library.place(x));
    if (!o.place && this.area && id === this.raw) return;                                // zweite, ungenauere Meldung desselben Wechsels
    this.raw = id; if (p === this.area && !this.bossPhase) return;
    this.area = p; this.turn.delete('now'); this.cur = Math.min(this.cur, 1); this._choose(2.6);
  }
  setIntensity(x) { this.target = clamp(x, 0, 1); }
  autoIntensity(x) { this.target = clamp(x, 0, 1); }
  setNight(on) { if (on === this.night) return; this.night = on; const p = library.place(this.area); if (p?.night.length && !this.bossPhase && this.cur < 0.8) this._choose(6); }
  boss(phase, id) {
    const p = phase ? clamp(phase | 0, 1, 3) : 0; if (p === this.bossPhase) return;
    const was = this.bossPhase; this.bossPhase = p;
    if (p && !was) { this.bossId = id || null; this._choose(0.9); } else if (!p && was) { this.bossId = null; this.target = 0; this.cur = 0; this.pauseUntil = (this.ctx?.currentTime || 0) + 7; this._fade(3); this.slot = null; }
  }
  /** Kurzes Signal über gedämpfter Musik: boss_intro, boss_defeated, death, quest, difficulty */
  async stinger(id) {
    const song = this._song(library.place(`signal:${id}`)?.songs[0]); if (!song || !this.ctx || !this.enabled) return;
    await bank.load(song, { ms: 1500 });
    const t = this.ctx.currentTime, p = new SongPlayer(this.ctx, this.over, song, { level: 3, repeats: 1, full: true }); p.start(t + 0.03); p.schedule(t + 60); this.signals.push(p);
    const g = this.bed.gain, hold = Math.max(0.5, (p.end || t + 3) - t - 0.6); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.22, t + 0.15); g.setValueAtTime(0.22, t + hold); g.linearRampToValueAtTime(1, t + hold + 2.2);
  }
  stop() { this.area = this.raw = null; this.slot = null; this._fade(2); }

  // ------------------------------------------------------------------------------------------------ Auswahl
  _song(id) { return id ? library.song(id) : null; }
  /** Welche Songs kämen jetzt in Frage? */
  _want() {
    if (this.bossPhase) { const p = library.place(`boss:${this.bossId}`), l = p?.songs.length ? p.songs : library.place('boss')?.songs || []; if (l.length) return { key: 'boss', list: l, pause: 0 }; }
    const p = library.place(this.area); if (!p) return { key: 'nichts', list: [], pause: 20 };
    if (this.fighting && p.fight) return { key: `kampf:${this.area}`, list: [p.fight], pause: 0 };
    return { key: `${this.area}:${this.night && p.night.length ? 'nacht' : 'tag'}`, list: this.night && p.night.length ? p.night : p.songs, pause: p.pause };
  }
  async _choose(fade = 2.5, next = false) {
    if (!this.ctx || !this.enabled || this.held) return;
    const w = this._want(), list = w.list.filter((id) => this._song(id)), job = this.job = {};
    let n = this.turn.get(w.key) ?? 0; if (next) n++; this.turn.set(w.key, n);
    const id = list.length ? list[n % list.length] : null;
    if (this.player && !this.player.stopped && this.player.song.id === id && !next) { this.slot = w; return; }    // derselbe Song läuft einfach weiter
    if (!id) { this._fade(fade); this.slot = w; return; }
    const song = this._song(id), ok = bank.load(song, { ms: 12000 });
    // bis der neue Song gerechnet ist, läuft der alte weiter, höchstens aber eine Sekunde
    await Promise.race([ok, new Promise((r) => setTimeout(r, this.player ? 1000 : 12000))]); if (this.job !== job) return;
    this._fade(fade); await ok; if (this.job !== job || this.held) return;
    const p = this.player = new SongPlayer(this.ctx, this.bed, song, { level: this._level(), repeats: list.length > 1 || w.pause ? Math.max(0, song.repeats) : 0, seed: (Math.random() * 1e6) | 0 });
    const t = this.ctx.currentTime, g = p.fade.gain; g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + (w.key === 'boss' ? 0.1 : Math.min(2.5, fade))); p.start(t + 0.1); this.slot = w;
  }
  _fade(sec) { if (this.player) { this.player.stop(sec); this.old.push(this.player); this.player = null; } }
  _level() { return this.bossPhase || this.cur; }
  _changed(w) {
    if (!this.ctx || this.held) return;
    if (w.kind === 'song' || w.kind === 'all') { const id = this.player?.song.id; if (id && (w.kind === 'all' || id === w.id)) { const s = this._song(id); if (s) { this.player.song = s; this.player.sync(); bank.load(s); } } }
    if (w.kind !== 'sounds' && w.kind !== 'ambience' && w.kind !== 'mix') this._choose(2);
  }

  /** Das Studio übernimmt die Lautsprecher (true) und gibt sie zurück (false). */
  hold(on) { if (on === this.held) return; this.held = on; this.job = {}; if (on) { this._fade(0.4); this.slot = null; } else { this.legacy(null); if (this.area) this._choose(1.5); } }
  /** Frühere Musik anhören: id eines alten Themas oder null. */
  async legacy(id) {
    if (!id) { const m = this.oldie; this.oldie = null; if (m?.theme && m.ctx) { const t = m.ctx.currentTime; m.theme.stop(t, 1); this._oldEnd = [...(this._oldEnd || []), { m, t: t + 1.6 }]; } return; }
    const { Music: Old } = await import('./legacy/oldMusic.js'); await this.legacy(null);
    const m = this.oldie = new Old(this.host); m.attach(this.ctx, this.tap, { live: true }); m.setArea(id); m.setIntensity?.(0.3);
  }

  // ------------------------------------------------------------------------------------------------ Takt (alle 50 ms aus audio/index.js)
  tick(dt, ahead = 0.35) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (this.oldie) this.oldie.tick(dt, ahead);
    if (this._oldEnd?.length) { for (const o of this._oldEnd) if (t > o.t) o.m.theme = null; this._oldEnd = this._oldEnd.filter((o) => t <= o.t); }
    // Stufe: steigt schnell, fällt langsam
    const want = Math.min(3, this.target * 3.4); this.cur += clamp(want - this.cur, -dt * 0.16, dt * 1.1);
    this.hot = this.cur > 1.7 ? this.hot + dt : 0; this.cool = this.cur < 0.8 ? this.cool + dt : 0;
    if (!this.fighting && this.hot > 1) { this.fighting = true; if (library.place(this.area)?.fight && !this.bossPhase) this._choose(1.2); }
    else if (this.fighting && this.cool > 6) { this.fighting = false; if (library.place(this.area)?.fight && !this.bossPhase) this._choose(4); }
    const p = this.player;
    if (p && !this.held) {
      p.setLevel(Math.round(this._level() * 20) / 20); p.schedule(t + ahead);
      if (p.done && t > (p.end || 0) + 5) { p.dispose(); this.player = null; this.pauseUntil = t + (this.slot?.pause || 0) * (0.7 + Math.random() * 0.6); this.next = true; }
    } else if (!p && !this.held && this.area && this.slot !== undefined && this.pauseUntil && t > this.pauseUntil) { this.pauseUntil = 0; this._choose(2, !!this.next); this.next = false; }
    for (const l of ['old', 'signals']) if (this[l].length) this[l] = this[l].filter((x) => { const dead = x.stopped ? t > x.dead : x.done && t > (x.end || 0) + 6; if (dead) x.dispose(); return !dead; });
  }

  stats() { const p = this.player, w = p?.where(); return { area: this.area, song: p?.song.id || null, part: w?.part || null, intensity: +(this.cur / 3).toFixed(3), target: this.target, level: +this._level().toFixed(2), boss: this.bossPhase, voices: p?.voices.size || 0, missed: p?.missed || 0, bank: bank.stats() }; }
}
