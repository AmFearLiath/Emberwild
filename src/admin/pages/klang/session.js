// Arbeitssitzung des Audio-Studios: der geöffnete Song, Rückgängig, Auswahl, Wiedergabe. Überlebt den Wechsel der Seite.
import { G } from '../../../core/G.js';
import { library } from '../../../audio/score/library.js';
import { SongPlayer } from '../../../audio/score/player.js';
import { bank } from '../../../audio/score/bank.js';
import { INST } from '../../../audio/score/instruments.js';
import { clip, setClip, newTrack, newPart, uid, partTicks, barTicks, COLORS, PPQ, tidy } from '../../../audio/score/song.js';

const DRAFT = 'emberwild.klangstudio.entwurf';
const now = () => performance.now();

class Session {
  constructor() {
    this.fns = {}; this.song = null; this.track = null; this.part = null; this.slot = 0; this.undo = []; this.redo = []; this.dirty = false;
    this.level = 0; this.loop = 'song'; this.playing = false; this.audio = null; this.player = null; this.keys = new Map(); this.rec = false; this.view = { grid: 12, snap: true, ghosts: true, tool: 'stift', follow: true };
    this.monitor = +(typeof localStorage !== 'undefined' && localStorage.getItem('emberwild.klangstudio.abhoeren') || 0.8); this.lib = library; this.bank = bank; this.last = '';
  }
  on(ev, fn) { (this.fns[ev] ||= new Set()).add(fn); return () => this.fns[ev].delete(fn); }
  emit(ev, x) { for (const f of this.fns[ev] || []) try { f(x); } catch (e) { console.error('[studio]', e); } }

  // ------------------------------------------------------------------------------------------------ Ton
  /** Tonanlage einschalten (braucht einen Klick oder Tastendruck) und die Musik des Spiels anhalten. */
  async power() {
    if (!this.audio) this.audio = (await import('../../../audio/index.js')).default;
    const a = this.audio; a.init({ quiet: !G.audio?.ids }); if (!a.ctx) a.init({ force: true }); await a.unlock();
    if (!a.ctx) throw new Error('Dieser Browser gibt keinen Ton aus.');
    a.music.hold(true); if (!this.vol0) { this.vol0 = { ...a.vol }; for (const b of ['music', 'sfx', 'ambience', 'ui']) a.setVolume(b, 1); a.setVolume('master', this.monitor); } if (a.paused) { this.wasPaused = true; a.setPaused(false); } if (this.oldie) { a.music.legacy(null); this.oldie = null; this.emit('transport'); }
    if (!this.live) { this.live = this._make({ repeats: 0 }); }
    clearInterval(this.timer); this.timer = setInterval(() => this._tick(), 30);
    return a;
  }
  _make(o) { const a = this.audio, p = new SongPlayer(a.ctx, a.music.tap, this.song || { tracks: [], parts: [], order: [], notes: {}, bpm: 90, beats: 4, unit: 4, hall: 'halle' }, { level: this.level, meters: true, ...o }); return p; }
  _tick() {
    const p = this.player; if (this.old) { for (const q of this.old) if (this.audio.ctx.currentTime > q.dead) q.dispose(); this.old = this.old.filter((q) => this.audio.ctx.currentTime <= q.dead); }
    if (this.aud) { const q = this.aud.p; q.schedule(q.ctx.currentTime + (document.hidden ? 1.6 : 0.3)); if (q.done && q.ctx.currentTime > q.end + 1) this.mute(); }
    if (p && this.playing) { p.schedule(p.ctx.currentTime + (document.hidden ? 1.6 : 0.22)); if (p.done && p.ctx.currentTime > p.end + 2) this.stop(); }
  }
  /** Abhörlautstärke im Studio (0 bis 1); die Einstellungen des Spielers bleiben unberührt. */
  setMonitor(v) { this.monitor = v; try { localStorage.setItem('emberwild.klangstudio.abhoeren', v); } catch (e) { /* nur Bequemlichkeit */ } if (this.vol0) this.audio.setVolume('master', v); }
  get ctx() { return this.audio?.ctx; }

  async play(from = {}) {
    if (!this.song) return; const s = this.song, job = this.job = {};
    this.mute(); await this.power(); this.emit('wait', 0);
    const part = this.loop === 'part' ? this.part : null;
    await bank.load(s, { ms: 20000, progress: (x) => { if (this.job === job) this.emit('wait', x); } }); this.emit('wait', null); if (this.job !== job) return;
    this._drop(0.06);
    const p = this.player = this._make({ repeats: s.kind === 'signal' ? 1 : 0, part });
    const at = { i: from.i ?? (this.cursor?.i ?? this.slot), tick: from.tick ?? (this.cursor?.tick ?? 0) }; if (at.i >= s.order.length) at.i = 0; if (part) at.i = Math.max(0, s.order.indexOf(part)); if (at.tick >= partTicks(s, part || s.order[at.i])) at.tick = 0;
    p.start(p.ctx.currentTime + 0.08, at); this.playing = true; this._tick(); this.emit('transport');
  }
  /** Einen Song der Bibliothek anhören, ohne ihn zu öffnen (Orte). Noch einmal derselbe hält an. */
  async listen(id, level = this.level) {
    if (this.aud?.id === id) { this.mute(); return; } if (this.playing) this.stop(); this.mute(); const song = library.song(id); if (!song) return; const job = this.lj = {};
    await this.power(); this.emit('listen', id); await bank.load(song, { ms: 20000 }); if (this.lj !== job) return;
    const p = new SongPlayer(this.ctx, this.audio.music.tap, song, { level, repeats: 1 }); p.start(p.ctx.currentTime + 0.1, { i: 0, tick: 0 }); this.aud = { id, p }; this.emit('listen', id);
  }
  mute() { this.lj = null; if (this.aud) { this.aud.p.stop(0.4); (this.old ||= []).push(this.aud.p); this.aud = null; } this.emit('listen', null); }
  _drop(fade) { if (this.player) { this.player.stop(fade); (this.old ||= []).push(this.player); this.player = null; } }
  pause() { if (!this.playing) return; this.job = null; const w = this.player.where(); this.cursor = { i: w.i, tick: Math.floor(w.tick / 12) * 12 }; this.playing = false; this._drop(0.12); this.emit('transport'); }
  stop() { this.job = null; this.emit('wait', null); this.cursor = { i: this.loop === 'part' ? Math.max(0, this.song?.order.indexOf(this.part) ?? 0) : 0, tick: 0 }; this.playing = false; this._drop(0.2); this.emit('transport'); }
  toggle() { if (this.playing) this.pause(); else this.play().catch((e) => this.emit('error', e)); }
  /** Abspielposition setzen, bei laufender Wiedergabe springen. */
  async jump(i, tick = 0) { this.cursor = { i, tick }; if (this.playing) { if (this.loop === 'part' && this.song.order[i] !== this.part) await this.play(this.cursor); else this.player.seek(i, tick); } this.emit('transport'); }
  setLoop(m) { this.loop = m; if (this.playing) { const w = this.player.where(); this.play({ i: w.i, tick: w.tick }); } this.emit('transport'); }
  setLevel(l) { this.level = l; this.player?.setLevel(l); this.emit('level'); }
  where() { if (this.playing && this.player) return this.player.where(); const c = this.cursor || { i: this.slot, tick: 0 }; return { i: c.i, part: this.song?.order[c.i], tick: c.tick }; }

  // ------------------------------------------------------------------------------------------------ Anschlagen einzelner Töne
  /** Ton der gewählten (oder angegebenen) Spur anspielen; sec = null hält ihn, bis silence(key) kommt. */
  async hit(note, { vel = 0.75, sec = 0.5, track = null, key = null } = {}) {
    const t = track || this.sel(); if (!t) return; const tag = {}; if (key != null) this.keys.set(key, tag);
    await this.power(); const tr = { ...t, from: 0, to: 3, mute: false, human: 0 }, inst = INST[tr.inst];
    for (let i = 0; i < 60 && !bank.get(tr, inst.type === 'kit' ? note : note + tr.oct * 12, 0); i++) await new Promise((r) => setTimeout(r, 25));
    if (key != null && this.keys.get(key) !== tag) return;                         // schon losgelassen
    if (!this.desk || this.desk.ctx !== this.ctx) this.desk = this._make({ full: true });
    // eigener kleiner Spieler mit genau dieser Spur, damit die Mischung der Spur zu hören ist
    const d = this.desk; d.song = { ...(this.song || d.song), tracks: [tr], vol: 0 }; d.sync(true); const v = d.note(tr, note, vel, this.ctx.currentTime, sec ?? 30);
    if (key != null) this.keys.set(key, { v, tr }); this.lastInst = tr.inst;
  }
  silence(key) { const k = this.keys.get(key); this.keys.delete(key); if (k?.v && INST[k.tr.inst].type === 'hold') this.desk.off(k.v, k.tr); else if (k?.v && k.tr.inst && INST[k.tr.inst].type === 'ring') this.desk.off(k.v, k.tr); }

  // ------------------------------------------------------------------------------------------------ Song öffnen und ändern
  open(id, song = null) {
    const s = song || library.edit(id); if (!s) return false;
    const was = this.playing; if (was) this.stop();
    this.song = s; this.undo = []; this.redo = []; this.dirty = !!song; this.slot = 0; this.part = s.order[0]; this.track = (s.tracks.find((t) => clip(s, t.id, s.order[0]).length) || s.tracks[0])?.id || null; this.cursor = { i: 0, tick: 0 }; this.last = '';
    bank.load(s); this.emit('open'); this.emit('song'); this.emit('sel'); if (was) this.play({ i: 0, tick: 0 }); if (song) this._draft();
    return true;
  }
  /** Etwas muss offen sein: gewünschter Song, sonst der letzte Entwurf, sonst die Wendelauen. Liefert true beim Entwurf. */
  first(want = null) {
    const d = this.draft(); if (d?.song && (!want || want === d.song.id)) try { if (this.open(d.song.id, tidy(d.song))) return true; } catch (e) { /* unlesbarer Entwurf */ }
    this.open(want && library.song(want) ? want : 'wendelauen'); return false;
  }
  /** Ändern mit Rückgängig. Gleiche name-Angaben kurz hintereinander (oder mit # Nummer: beliebig lange) sind ein Schritt. */
  edit(name, fn, { quiet = false } = {}) {
    const s = this.song; if (!s) return; const t = now();
    if (name !== this.last || (t - this.lastT > 900 && !name.includes('#'))) { this.undo.push({ name, json: JSON.stringify(s) }); if (this.undo.length > 120) this.undo.shift(); this.redo = []; }
    this.last = name; this.lastT = t; const r = fn(s); this.dirty = true; this._after(quiet); return r;
  }
  _after(quiet) {
    const s = this.song; if (!s.parts.some((p) => p.id === this.part)) this.part = s.order[0]; if (!s.tracks.some((t) => t.id === this.track)) this.track = s.tracks[0]?.id || null; if (this.slot >= s.order.length) this.slot = 0;
    if (this.player) { this.player.song = s; this.player.sync(); } clearTimeout(this._bt); this._bt = setTimeout(() => bank.load(s), 60);
    this.emit('song', quiet); clearTimeout(this._dt); this._dt = setTimeout(() => this._draft(), 700);
  }
  _swap(from, to) { const e = this[from].pop(); if (!e) return; this[to].push({ name: e.name, json: JSON.stringify(this.song) }); this.song = JSON.parse(e.json); this.last = ''; this.dirty = true; this._after(); this.emit('sel'); return e.name.split('#')[0]; }
  back() { return this._swap('undo', 'redo'); }
  forward() { return this._swap('redo', 'undo'); }
  _draft() { try { if (this.dirty) localStorage.setItem(DRAFT, JSON.stringify({ t: Date.now(), song: this.song })); else localStorage.removeItem(DRAFT); } catch (e) { /* Entwurf ist nur Absicherung */ } }
  draft() { try { return JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { return null; } }
  save() { library.save(this.song); this.dirty = false; clearTimeout(this._dt); localStorage.removeItem(DRAFT); this.emit('song', true); this.emit('library'); }

  // ------------------------------------------------------------------------------------------------ Auswahl
  sel() { return this.song?.tracks.find((t) => t.id === this.track) || null; }
  selPart() { return this.song?.parts.find((p) => p.id === this.part) || null; }
  pick({ track = this.track, part = null, slot = null }) {
    if (slot != null) { this.slot = slot; part = this.song.order[slot]; } const p = part || this.part, same = track === this.track && p === this.part && slot == null; this.track = track; this.part = p; if (slot == null && this.song.order[this.slot] !== p) this.slot = Math.max(0, this.song.order.indexOf(p));
    if (!same) { this.emit('sel'); if (this.playing && this.loop === 'part' && this.player.o.part !== p) this.play({ tick: 0 }); }
  }
  notes() { return this.song && this.track ? clip(this.song, this.track, this.part) : []; }
  setNotes(name, list, o) { this.edit(name, (s) => setClip(s, this.track, this.part, list.sort((a, b) => a[0] - b[0] || a[2] - b[2])), o); }

  // ------------------------------------------------------------------------------------------------ Bausteine
  addTrack(inst, over) { const t = newTrack(inst, over); this.edit('Neue Spur', (s) => { const i = s.tracks.findIndex((x) => x.id === this.track); s.tracks.splice(i < 0 ? s.tracks.length : i + 1, 0, t); }); this.pick({ track: t.id }); return t; }
  copyTrack() { const o = this.sel(); if (!o) return; const t = { ...JSON.parse(JSON.stringify(o)), id: uid('t'), name: `${o.name} (2)`, solo: false }; this.edit('Spur verdoppeln', (s) => { s.tracks.splice(s.tracks.indexOf(o) + 1, 0, t); if (s.notes[o.id]) s.notes[t.id] = JSON.parse(JSON.stringify(s.notes[o.id])); }); this.pick({ track: t.id }); }
  dropTrack() { const o = this.sel(); if (!o) return; this.edit('Spur löschen', (s) => { const i = s.tracks.indexOf(o); s.tracks.splice(i, 1); delete s.notes[o.id]; this.track = (s.tracks[i] || s.tracks[i - 1])?.id || null; }); this.emit('sel'); }
  moveTrack(id, to) { this.edit('Spur verschieben', (s) => { const i = s.tracks.findIndex((t) => t.id === id), [t] = s.tracks.splice(i, 1); s.tracks.splice(Math.max(0, Math.min(s.tracks.length, to)), 0, t); }); }
  addPart(copyOf = null) {
    const s = this.song, src = copyOf && s.parts.find((p) => p.id === copyOf), p = src ? { ...src, id: uid('p'), name: `${src.name} (Variation)`, color: COLORS[s.parts.length % COLORS.length] } : newPart(`Teil ${String.fromCharCode(65 + s.parts.length % 26)}`, 8, s.parts.length);
    this.edit(src ? 'Variation' : 'Neuer Abschnitt', () => { s.parts.push(p); s.order.splice(this.slot + 1, 0, p.id); if (src) for (const t of s.tracks) { const l = clip(s, t.id, src.id); if (l.length) setClip(s, t.id, p.id, JSON.parse(JSON.stringify(l))); } });
    this.pick({ slot: this.slot + 1 }); return p;
  }
  dropPart(id) { if (this.song.parts.length < 2) return; this.edit('Abschnitt löschen', (s) => { s.parts = s.parts.filter((p) => p.id !== id); s.order = s.order.filter((x) => x !== id); if (!s.order.length) s.order = [s.parts[0].id]; for (const n of Object.values(s.notes)) delete n[id]; }); this.slot = 0; this.part = this.song.order[0]; this.emit('sel'); }
  setBars(id, bars) { this.edit('Länge des Abschnitts', (s) => { const p = s.parts.find((x) => x.id === id); p.bars = Math.max(1, Math.min(64, bars)); const total = partTicks(s, id); for (const t of s.tracks) setClip(s, t.id, id, clip(s, t.id, id).filter((e) => e[0] < total).map((e) => [e[0], Math.min(e[1], total - e[0]), e[2], e[3]])); }); }

  /** Seite verlassen: Wiedergabe aus, Musik des Spiels wieder an. */
  leave() { this.mute(); this.stop(); clearInterval(this.timer); setTimeout(() => { for (const q of this.old || []) q.dispose(); this.old = []; }, 400); this.desk?.dispose(); this.desk = null; this.live?.dispose(); this.live = null; this.keys.clear(); this._draft(); if (this.audio) { this.oldie = null; this.audio.music.hold(false); if (this.vol0) { for (const [b, v] of Object.entries(this.vol0)) this.audio.setVolume(b, v); this.vol0 = null; } if (this.wasPaused) { this.wasPaused = false; this.audio.setPaused(true); } } }
}
export const ses = new Session();
export { barTicks, partTicks, PPQ };
