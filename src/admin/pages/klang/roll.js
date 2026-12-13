// Noteneditor des Audio-Studios: Klavierrolle für Melodien, Raster für Schlagwerk, darunter die Anschlagstärke.
//
// Stift: leere Stelle zeichnet (ziehen bestimmt die Länge), Note ziehen verschiebt, rechter Rand ändert die Länge,
// rechte Maustaste radiert. Auswahl (oder Umschalt): Rahmen ziehen. Strg+Mausrad zoomt, Umschalt+Mausrad schiebt.
import { el, tool, segs, pick, canvas, FAMCOL, popup, field, text, slider, button, note as say } from './parts.js';
import { ses } from './session.js';
import { INST } from '../../../audio/score/instruments.js';
import { barTicks, partTicks, clip, PPQ } from '../../../audio/score/song.js';
import { noteName, inScale, snap, stepInScale, BLACK, detect } from '../../../audio/score/theory.js';
import { progression } from '../../../audio/score/arrange.js';

const RULER = 24, VEL = 66, GRIDS = [[48, '1/4'], [24, '1/8'], [12, '1/16'], [6, '1/32'], [32, '1/4 triolisch'], [16, '1/8 triolisch'], [8, '1/16 triolisch'], [1, 'frei']];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let opN = 0, board = null;                              // board: Zwischenablage

export class Roll {
  constructor(openAssist) {
    this.sel = new Set(); this.len = 24; this.vel = 0.72; this.chord = 'eins'; this.sx = 0; this.sy = 0; this.zx = 0; this.row = 14; this.hover = null;
    this.cv = canvas('ks-roll-cv'); this.ov = canvas('ks-roll-ov'); this.ov.tabIndex = 0; this.ov.setAttribute('aria-label', 'Noteneditor');
    this.info = el('span', { class: 'ks-rollinfo' }); this.head = el('div', { class: 'ks-rollhead' }); this.bar = el('div', { class: 'ks-rollbar' });
    this.root = el('section', { class: 'ks-roll' }, this.bar, el('div', { class: 'ks-rollbox' }, this.cv, this.ov)); this.openAssist = openAssist;
    this._events(); this._bar();
    this.offs = [ses.on('sel', () => { this.sel.clear(); this._say(); this._bar(); this.frame(true); }), ses.on('song', () => { const l = new Set(ses.notes()); for (const n of this.sel) if (!l.has(n)) this.sel.delete(n); this._kind(); this.draw(); }), ses.on('open', () => { this.sel.clear(); this.zx = 0; }), ses.on('follow', () => this._bar())];
    this.ro = new ResizeObserver(() => this.frame()); this.ro.observe(this.cv);
  }
  off() { this.offs.forEach((f) => f()); this.ro.disconnect(); }

  // ------------------------------------------------------------------------------------------------ Werkzeugleiste
  _kind() { const t = ses.sel(), k = t ? t.inst : null; if (k !== this._was) { this._was = k; this._bar(); this.frame(true); } }
  _bar() {
    const v = ses.view, t = ses.sel(), inst = INST[t?.inst], kit = inst?.type === 'kit', b = this.bar; b.replaceChildren();
    const tl = segs([['stift', 'Stift', 'Zeichnen und verschieben (B)'], ['wahl', 'Auswahl', 'Rahmen ziehen (V oder Umschalt)']], v.tool, (x) => { v.tool = x; });
    this.tools = tl;
    b.append(el('div', { class: 'grp name' }, el('b', { text: t ? t.name : 'Keine Spur' }), el('span', { text: ses.selPart()?.name || '' })), tl,
      el('div', { class: 'grp' }, pick(GRIDS, v.grid, (x) => { v.grid = +x; this.draw(); }, 'Raster'),
        !kit && pick([['eins', 'Einzelton'], ['drei', 'Dreiklang'], ['terz', 'Terz'], ['okt', 'Oktave'], ['quint', 'Quinte']], this.chord, (x) => { this.chord = x; }, 'Beim Zeichnen setzen'),
        !kit && tool('note', 'Nur Töne der Tonleiter setzen', (e) => { v.snap = !v.snap; e.currentTarget.classList.toggle('on', v.snap); }, { on: v.snap, text: 'Leiter' }),
        tool('folgen', 'Beim Abspielen mitlaufen', (e) => { v.follow = !v.follow; e.currentTarget.classList.toggle('on', v.follow); }, { on: v.follow }), tool('spur', 'Andere Spuren durchscheinen lassen', (e) => { v.ghosts = !v.ghosts; e.currentTarget.classList.toggle('on', v.ghosts); this.draw(); }, { on: v.ghosts })),
      el('div', { class: 'grp' }, el('button', { type: 'button', class: 'ks-mini', text: 'Glätten', title: 'Auswahl (oder alles) auf das Raster ziehen (Q)', onclick: () => this.quantize() }), el('button', { type: 'button', class: 'ks-mini', text: 'Beleben', title: 'Anschlagstärken leicht streuen (H)', onclick: () => this.human() }),
        !kit && el('button', { type: 'button', class: 'ks-mini', text: 'Binden', title: 'Noten bis zur nächsten verlängern (L)', onclick: () => this.legato() }), el('button', { type: 'button', class: 'ks-mini', text: '×2', title: 'Takte der Auswahl dahinter wiederholen (Strg+D)', onclick: () => this.double() })),
      el('div', { class: 'grp' }, tool('zauber', 'Begleitung oder Rhythmus einsetzen lassen', () => this.openAssist?.(), { text: 'Assistent', cls: 'glow' })), this.info);
  }

  // ------------------------------------------------------------------------------------------------ Lage
  get t() { return ses.sel(); }
  get inst() { return INST[this.t?.inst]; }
  get kit() { return this.inst?.type === 'kit'; }
  get keyW() { return this.kit ? 156 : 58; }
  get rows() { if (this.kit) return this.inst.rows.map((r) => r.note).reverse(); const [a, b] = this.inst ? this.inst.range : [48, 84], o = (this.t?.oct || 0) * 12, hi = Math.min(120, b - o + 3), lo = Math.max(12, a - o - 3), r = []; for (let m = hi; m >= lo; m--) r.push(m); return r; }
  get total() { return ses.song ? partTicks(ses.song, ses.part) || 1 : 1; }
  /** Ausschnitt einrichten; fresh stellt auf den Inhalt ein. */
  frame(fresh = false) {
    const W = this.cv.clientWidth, H = this.cv.clientHeight; if (!W || !ses.song) return;
    this.row = this.kit ? clamp((H - RULER - VEL) / Math.max(1, this.rows.length), 20, 34) : 14;
    const fit = (W - this.keyW - 8) / this.total, long = partTicks(ses.song, ses.part) > barTicks(ses.song) * 16; if (!this.zx || fresh || this.zx < fit) { this.zx = long ? fit * 2 : fit; this.sx = 0; } this.fit = fit;
    if (fresh && !this.kit) { const l = ses.notes(), mid = l.length ? l.reduce((a, n) => a + n[2], 0) / l.length : (this.inst ? (this.inst.range[0] + this.inst.range[1]) / 2 - (this.t.oct || 0) * 12 : 66); this.sy = (this.rows[0] - mid) * this.row - (H - RULER - VEL) / 2; }
    this._bound(); this.draw();
  }
  _bound() { const W = this.cv.clientWidth - this.keyW, H = this.cv.clientHeight - RULER - VEL; this.sx = clamp(this.sx, 0, Math.max(0, this.total - W / this.zx)); this.sy = clamp(this.sy, 0, Math.max(0, this.rows.length * this.row - H)); }
  X(t) { return this.keyW + (t - this.sx) * this.zx; }
  Y(m) { const i = this.kit ? this.rows.indexOf(m) : this.rows[0] - m; return RULER + i * this.row - this.sy; }
  T(x) { return (x - this.keyW) / this.zx + this.sx; }
  M(y) { const i = Math.floor((y - RULER + this.sy) / this.row); return this.rows[clamp(i, 0, this.rows.length - 1)]; }
  q(t, round = false) { const g = ses.view.grid; return (round ? Math.round(t / g) : Math.floor(t / g + 1e-6)) * g; }

  // ------------------------------------------------------------------------------------------------ Zeichnen
  draw() { if (!this._p) { this._p = true; requestAnimationFrame(() => { this._p = false; this._draw(); }); } }
  _draw() {
    const [c, W, H] = this.cv.fit(), s = ses.song, t = this.t; if (!W) return; c.fillStyle = '#0d0e10'; c.fillRect(0, 0, W, H);
    if (!s || !t) { c.fillStyle = '#9d937e'; c.font = '15px "Alegreya", serif'; c.fillText('Wähle links eine Spur oder lege eine an.', 24, 60); return; }
    const K = this.keyW, rows = this.rows, bar = barTicks(s), beat = PPQ * 4 / s.unit, total = this.total, B = H - VEL, g = ses.view.grid, col = FAMCOL[this.inst.fam], x1 = Math.min(W, this.X(total));
    c.save(); c.beginPath(); c.rect(K, RULER, W - K, B - RULER); c.clip();
    for (let i = 0; i < rows.length; i++) {
      const m = rows[i], y = RULER + i * this.row - this.sy; if (y > B || y < RULER - this.row) continue;
      const real = m + (t.oct || 0) * 12, out = !this.kit && (real < this.inst.range[0] || real > this.inst.range[1]), on = this.kit ? i % 2 : inScale(m, s.key), root = !this.kit && ((m - s.key.root) % 12 + 12) % 12 === 0;
      c.fillStyle = out ? '#0a0a0b' : root ? '#221a13' : on ? '#17191c' : '#111214'; c.fillRect(K, y, x1 - K, this.row); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(K, y + this.row - 1, x1 - K, 1);
      if (out) { c.strokeStyle = 'rgba(255,255,255,.025)'; c.beginPath(); for (let x = K; x < x1; x += 10) { c.moveTo(x, y + this.row); c.lineTo(x + 8, y); } c.stroke(); }
    }
    for (let k = 0, x; (x = this.X(k * g)) < x1; k++) { const tk = k * g; if (x < K || g * this.zx < 5) { if (g * this.zx < 5) break; continue; } if (tk % beat) { c.fillStyle = 'rgba(255,235,200,.045)'; c.fillRect(x, RULER, 1, B); } }
    for (let tk = 0; tk <= total; tk += beat) { const x = this.X(tk); if (x < K || x > W) continue; c.fillStyle = tk % bar ? 'rgba(255,235,200,.09)' : 'rgba(255,214,150,.26)'; c.fillRect(Math.round(x), RULER, 1, B); }
    // andere Spuren als Schatten
    if (ses.view.ghosts && !this.kit) for (const o of s.tracks) { if (o === t || INST[o.inst].type === 'kit') continue; c.fillStyle = `${FAMCOL[INST[o.inst].fam]}26`; for (const n of clip(s, o.id, ses.part)) { const x = this.X(n[0]), y = this.Y(n[2] + (o.oct - t.oct) * 12); if (y > RULER - this.row && y < B && x < W) c.fillRect(x, y + 3, Math.max(2, n[1] * this.zx - 1), this.row - 6); } }
    for (const n of ses.notes()) this._note(c, n, col, B, W);
    if (this.box) { const b = this.box, x = Math.min(b.x, b.x2), y = Math.min(b.y, b.y2); c.fillStyle = 'rgba(255,170,90,.1)'; c.strokeStyle = '#ffb066'; c.fillRect(x, y, Math.abs(b.x2 - b.x), Math.abs(b.y2 - b.y)); c.strokeRect(x + 0.5, y + 0.5, Math.abs(b.x2 - b.x), Math.abs(b.y2 - b.y)); }
    c.restore(); this._keys(c, rows, B, K, t, s); this._ruler(c, s, bar, W, K, total, x1); this._vel(c, B, H, W, K, col);
  }
  _note(c, n, col, B, W) {
    const x = this.X(n[0]), y = this.Y(n[2]); if (x > W || y > B || y < RULER - this.row) return; const on = this.sel.has(n), w = this.kit ? Math.max(8, Math.min(ses.view.grid * this.zx - 2, 26)) : Math.max(3, n[1] * this.zx - 1), h = this.row - 2;
    c.globalAlpha = 0.38 + n[3] * 0.62; c.fillStyle = on ? '#ffe9bd' : col; c.beginPath(); c.roundRect(x + 0.5, y + 1, w, h, this.kit ? 5 : 3); c.fill(); c.globalAlpha = 1;
    if (!this.kit) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 1, y + h - 2, w - 1, 2); if (w > 26) { c.fillStyle = on ? '#3a2410' : 'rgba(12,10,8,.75)'; c.font = '600 10px "Alegreya Sans", sans-serif'; c.fillText(noteName(n[2]), x + 5, y + h - 2.5); } }
    if (on) { c.strokeStyle = '#fff6df'; c.beginPath(); c.roundRect(x + 0.5, y + 1, w, h, this.kit ? 5 : 3); c.stroke(); }
  }
  _keys(c, rows, B, K, t, s) {
    c.fillStyle = '#0b0c0e'; c.fillRect(0, RULER, K, B - RULER); c.save(); c.beginPath(); c.rect(0, RULER, K, B - RULER); c.clip();
    for (let i = 0; i < rows.length; i++) {
      const m = rows[i], y = RULER + i * this.row - this.sy; if (y > B || y < RULER - this.row) continue; const down = this.down === m;
      if (this.kit) { const r = this.inst.rows.find((x) => x.note === m), mute = t.rows?.[m]?.mute; c.fillStyle = down ? '#4a2d15' : '#17191c'; c.fillRect(0, y, K - 1, this.row - 1); c.fillStyle = mute ? '#6d6658' : '#dacdb0'; c.font = '13px "Alegreya Sans", sans-serif'; c.textBaseline = 'middle'; c.fillText(r.label, 10, y + this.row / 2, K - 18); c.textBaseline = 'alphabetic'; } else {
        const bl = BLACK.has(((m % 12) + 12) % 12); c.fillStyle = down ? '#ff9a4a' : bl ? '#1b1a19' : '#d9cfba'; c.fillRect(0, y, bl ? K * 0.62 : K - 1, this.row - 1); if (bl) { c.fillStyle = '#b9ae98'; c.fillRect(K * 0.62, y, K * 0.38 - 1, this.row - 1); }
        if (!((m % 12 + 12) % 12)) { c.fillStyle = '#4b3a28'; c.font = '600 11px "Alegreya Sans", sans-serif'; c.fillText(noteName(m), K - 24, y + this.row - 3.5); } if (inScale(m, s.key) && m % 12 === s.key.root) { c.fillStyle = '#d97a34'; c.fillRect(K - 4, y + 2, 3, this.row - 5); }
      }
    }
    c.restore();
  }
  _ruler(c, s, bar, W, K, total, x1) {
    c.fillStyle = '#121315'; c.fillRect(0, 0, W, RULER); c.fillStyle = 'rgba(255,220,170,.16)'; c.fillRect(0, RULER - 1, W, 1); const p = ses.selPart(); c.font = '12px "Alegreya Sans", sans-serif';
    for (let b = 0; b * bar < total; b++) { const x = this.X(b * bar); if (x < K - 30 || x > W) continue; c.fillStyle = '#9d937e'; c.fillRect(x, RULER - 7, 1, 7); if (bar * this.zx > 22 || !(b % 4)) c.fillText(String(b + 1), x + 4, 16); }
    let ch = []; try { if (p?.chords) ch = progression(p.chords, bar, p.bars).map((x) => [x.at, x.ch.sym]); } catch (e) { ch = []; }
    if (!ch.length) { for (let b = 0; b * bar < total; b++) { const w = new Array(12).fill(0); for (const t of s.tracks) if (INST[t.inst].type !== 'kit' && !t.mute) for (const n of clip(s, t.id, ses.part)) { const o = Math.min(n[0] + n[1], (b + 1) * bar) - Math.max(n[0], b * bar); if (o > 0) w[n[2] % 12] += o * n[3]; } const d = detect(w); if (d) ch.push([b * bar, d.name]); } }
    c.fillStyle = '#e0a868'; c.font = '600 12.5px "Alegreya Sans", sans-serif'; for (const [at, n] of ch) { const x = this.X(at); if (x > K - 4 && x < W && bar * this.zx > 46) c.fillText(n, x + 20, 16); } this.x1 = x1;
  }
  _vel(c, B, H, W, K, col) {
    c.fillStyle = '#0b0c0e'; c.fillRect(0, B, W, VEL); c.fillStyle = 'rgba(255,220,170,.16)'; c.fillRect(0, B, W, 1); c.fillStyle = '#9d937e'; c.font = '12px "Alegreya Sans", sans-serif'; c.fillText('Stärke', 10, B + 18);
    c.save(); c.beginPath(); c.rect(K, B, W - K, VEL); c.clip(); for (const u of [0.5, 1]) { c.fillStyle = 'rgba(255,235,200,.05)'; c.fillRect(K, H - 4 - u * (VEL - 12), W, 1); }
    for (const n of ses.notes()) { const x = this.X(n[0]), h = n[3] * (VEL - 12); if (x < K - 6 || x > W) continue; c.globalAlpha = this.sel.size && !this.sel.has(n) ? 0.35 : 1; c.fillStyle = this.sel.has(n) ? '#ffe9bd' : col; c.fillRect(x, H - 4 - h, 2, h); c.beginPath(); c.arc(x + 1, H - 4 - h, 3.2, 0, 7); c.fill(); } c.globalAlpha = 1; c.restore();
  }
  /** Bei jedem Bild: Abspielstrich und klingende Noten. */
  tick(w) {
    const [c, W, H] = this.ov.fit(); if (!W) return; c.clearRect(0, 0, W, H); if (!ses.song || !this.t) return;
    if (w.part === ses.part) {
      const x = this.X(w.tick); if (ses.playing && this.zx > this.fit * 1.02 && !this.mv) { const vis = (W - this.keyW) / this.zx; if (w.tick > this.sx + vis * 0.9 || w.tick < this.sx) { this.sx = w.tick - vis * 0.08; this._bound(); this.draw(); } }
      if (x >= this.keyW) {
        if (ses.playing) { const col = FAMCOL[this.inst.fam]; c.save(); c.beginPath(); c.rect(this.keyW, RULER, W, H - VEL - RULER); c.clip(); for (const n of ses.notes()) if (w.tick >= n[0] && w.tick < n[0] + Math.max(n[1], this.kit ? 10 : 0)) { const y = this.Y(n[2]), nx = this.X(n[0]); c.shadowColor = col; c.shadowBlur = 16; c.fillStyle = '#fff2d2'; c.beginPath(); c.roundRect(nx, y + 1, this.kit ? 18 : Math.max(3, n[1] * this.zx - 1), this.row - 2, 3); c.fill(); } c.restore(); }
        const g = c.createLinearGradient(x - 26, 0, x, 0); g.addColorStop(0, 'rgba(255,154,74,0)'); g.addColorStop(1, 'rgba(255,154,74,.16)'); if (ses.playing) { c.fillStyle = g; c.fillRect(x - 26, RULER, 26, H); } c.fillStyle = '#ff9a4a'; c.fillRect(x - 0.5, 0, 1.5, H); c.beginPath(); c.moveTo(x - 5, 0); c.lineTo(x + 6, 0); c.lineTo(x + 0.5, 8); c.fill();
      }
    }
    if (this.hover && !this.mv) { c.fillStyle = 'rgba(255,220,170,.06)'; c.fillRect(this.keyW, this.Y(this.hover.m), W, this.row); }
  }

  // ------------------------------------------------------------------------------------------------ Maus und Finger
  _hit(x, y) { const l = ses.notes(); for (let i = l.length - 1; i >= 0; i--) { const n = l[i], a = this.X(n[0]), w = this.kit ? Math.max(8, Math.min(ses.view.grid * this.zx - 2, 26)) : Math.max(6, n[1] * this.zx), b = this.Y(n[2]); if (y >= b && y < b + this.row && x >= a - 1 && x <= a + w) return { n, edge: !this.kit && x > a + w - Math.min(8, w * 0.35) }; } return null; }
  _events() {
    const o = this.ov, pos = (e) => { const r = o.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    o.addEventListener('contextmenu', (e) => e.preventDefault());
    o.addEventListener('pointerdown', (e) => {
      if (!this.t) return; const [x, y] = pos(e), H = o.clientHeight, K = this.keyW; o.focus({ preventScroll: true }); o.setPointerCapture(e.pointerId); this.mv = null;
      if (y < RULER) { const go = (q) => ses.jump(ses.slot, clamp(Math.round(this.T(q) / 12) * 12, 0, this.total - 12)); if (x > K) { if (ses.song.order[ses.slot] !== ses.part) ses.slot = Math.max(0, ses.song.order.indexOf(ses.part)); go(x); } return; }
      if (y > H - VEL) { if (x > K) { const op = `Anschlagstärke#${++opN}`, f = (q, r) => { const v = clamp((H - 4 - r) / (VEL - 12), 0.05, 1), t = this.T(q), near = ses.notes().filter((n) => Math.abs(n[0] - t) < 7 / this.zx && (!this.sel.size || this.sel.has(n))); if (near.length) ses.edit(op, () => near.forEach((n) => { n[3] = Math.round(v * 100) / 100; }), { quiet: true }); this.vel = v; }; f(x, y); this.mv = f; } return; }
      const m = this.M(y); if (x < K) { this.down = m; this.draw(); if (this.kit && e.button === 2) { ses.edit('Klang stumm', () => { const r = (this.t.rows ||= {}); r[m] = { ...r[m], mute: !r[m]?.mute }; }); return; } ses.hit(m, { sec: 0.6 }); this.mv = (q, r) => { const k = this.M(r); if (k !== this.down) { this.down = k; this.draw(); ses.hit(k, { sec: 0.6 }); } }; return; }
      const h = this._hit(x, y);
      if (e.button === 2) { const op = `Radieren#${++opN}`, f = (q, r) => { const z = this._hit(q, r); if (z) { ses.setNotes(op, ses.notes().filter((n) => n !== z.n), { quiet: true }); this.sel.delete(z.n); } }; f(x, y); this.mv = f; return; }
      const frame = e.shiftKey || ses.view.tool === 'wahl';
      if (h) { this._grab(h, x, y, e, frame); return; }
      if (frame) { if (!e.ctrlKey) this.sel.clear(); this.box = { x, y, x2: x, y2: y }; const keep = new Set(this.sel); this.mv = (q, r) => { Object.assign(this.box, { x2: q, y2: r }); const a = this.T(Math.min(x, q)), b = this.T(Math.max(x, q)), t0 = Math.min(y, r), t1 = Math.max(y, r); this.sel = new Set(keep); for (const n of ses.notes()) { const ny = this.Y(n[2]); if (n[0] < b && n[0] + (this.kit ? 6 : n[1]) > a && ny + this.row > t0 && ny < t1) this.sel.add(n); } this.draw(); this._say(); }; this.draw(); return; }
      this._make(x, y, m);
    });
    o.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e); if (this.mv) { this.mv(x, y, e); return; } if (!this.t) return; const H = o.clientHeight;
      if (x > this.keyW && y > RULER && y < H - VEL) { const h = this._hit(x, y), m = this.M(y); this.hover = { m }; o.style.cursor = h ? (h.edge ? 'ew-resize' : 'grab') : ses.view.tool === 'wahl' || e.shiftKey ? 'crosshair' : 'cell'; const b = barTicks(ses.song), t = Math.max(0, this.T(x)); this._say(`${this.kit ? this.inst.rows.find((r) => r.note === m)?.label : noteName(m + (this.t.oct || 0) * 12)} · Takt ${Math.floor(t / b) + 1}.${Math.floor(t % b / PPQ) + 1}`); } else { this.hover = null; o.style.cursor = y < RULER ? 'pointer' : y > H - VEL ? 'ns-resize' : 'pointer'; }
    });
    const up = () => { if (this.mv?.done) this.mv.done(); this.mv = null; this.box = null; this.down = null; this.draw(); };
    o.addEventListener('pointerup', up); o.addEventListener('pointercancel', up); o.addEventListener('pointerleave', () => { this.hover = null; });
    o.addEventListener('wheel', (e) => {
      e.preventDefault(); const [x] = pos(e); if (e.ctrlKey || e.metaKey) { const t = this.T(x); this.zx = clamp(this.zx * Math.pow(1.0016, -e.deltaY), this.fit || 0.1, 4); this.sx = t - (x - this.keyW) / this.zx; } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.sx += (e.deltaX || e.deltaY) / this.zx; else this.sy += e.deltaY * 0.6;
      this._bound(); this.draw();
    }, { passive: false });
  }
  _say(t) { const n = this.sel.size; this.info.textContent = n ? `${n} ${n === 1 ? 'Note' : 'Noten'} gewählt` : t || ''; }

  _make(x, y, m) {
    const s = ses.song, at = clamp(this.q(this.T(x)), 0, this.total - 1), op = `Noten zeichnen#${++opN}`; this.sel.clear();
    if (this.kit) {
      // ziehen setzt oder löscht eine ganze Reihe von Schlägen
      const seen = new Set(), set = (q, r) => { const t = clamp(this.q(this.T(q)), 0, this.total - 1), k = this.M(r), id = `${t}/${k}`; if (seen.has(id)) return; seen.add(id); const l = ses.notes(); if (l.some((n) => n[2] === k && Math.abs(n[0] - t) < 2)) return; ses.setNotes(op, [...l, [t, 12, k, this.vel]], { quiet: true }); ses.hit(k, { vel: this.vel, sec: 1 }); }; set(x, y); this.mv = set; return;
    }
    const k = ses.view.snap ? snap(m, s.key) : m, up = { eins: [], drei: [stepInScale(k, 2, s.key), stepInScale(k, 4, s.key)], terz: [stepInScale(k, 2, s.key)], okt: [k + 12], quint: [k + 7] }[this.chord], g = Math.max(1, ses.view.grid), len = Math.min(Math.max(this.len, g > 1 ? g : 12), this.total - at);
    const neu = [k, ...up].map((p) => [at, len, p, this.vel]); ses.setNotes(op, [...ses.notes(), ...neu], { quiet: true }); neu.forEach((n) => { this.sel.add(n); ses.hit(n[2], { vel: this.vel, sec: 0.5 }); });
    let cur = k; this.mv = (q, r) => { const l = Math.max(g, this.q(this.T(q) - at + g * 0.5, true)), p = ses.view.snap ? snap(this.M(r), s.key) : this.M(r); ses.edit(op, () => neu.forEach((n, i) => { if (Math.abs(q - x) > 5) { n[1] = Math.min(l, this.total - at); this.len = n[1]; } if (p !== cur && Math.abs(r - y) > this.row * 0.7) n[2] += p - cur; }), { quiet: true }); if (p !== cur && Math.abs(r - y) > this.row * 0.7) { cur = p; ses.hit(p, { vel: this.vel }); } };
    this.mv.done = () => ses.setNotes(op, ses.notes(), { quiet: true });
  }
  _grab({ n, edge }, x, y, e, frame) {
    if (frame && e.ctrlKey) { if (this.sel.has(n)) this.sel.delete(n); else this.sel.add(n); this.draw(); this._say(); return; } if (!this.sel.has(n)) { if (!e.ctrlKey) this.sel.clear(); this.sel.add(n); } this.vel = n[3];
    const op = `${edge ? 'Notenlänge' : 'Noten verschieben'}#${++opN}`, s = ses.song; let moved = false, list = [...this.sel];
    if (e.altKey && !edge) { const c = list.map((a) => a.slice()), i = list.indexOf(n); ses.setNotes(op, [...ses.notes(), ...c], { quiet: true }); this.sel = new Set(c); list = c; n = c[i]; }
    const orig = list.map((a) => a.slice()), me = orig[list.indexOf(n)], minT = Math.min(...orig.map((a) => a[0])); ses.hit(n[2], { vel: n[3], sec: 0.4 }); let dm0 = 0; this.draw(); this._say();
    this.mv = (q, r) => {
      const dt = this.T(q) - this.T(x); if (!moved && Math.abs(q - x) < 4 && Math.abs(r - y) < 4) return; moved = true;
      if (edge) { const L = Math.max(Math.min(6, ses.view.grid), this.q(me[0] + me[1] + dt, true) - me[0]), d = L - me[1]; ses.edit(op, () => list.forEach((a, i) => { a[1] = clamp(orig[i][1] + d, 3, this.total - a[0]); }), { quiet: true }); this.len = n[1]; return; }
      const d = Math.max(-minT, this.q(me[0] + dt, true) - me[0]); let dm = 0;
      if (this.kit) { const R = this.rows, i = R.indexOf(me[2]), j = R.indexOf(this.M(r)); dm = j - i; ses.edit(op, () => list.forEach((a, k) => { a[0] = clamp(orig[k][0] + d, 0, this.total - 1); a[2] = R[clamp(R.indexOf(orig[k][2]) + dm, 0, R.length - 1)]; }), { quiet: true }); } else {
        const to = this.M(r); dm = (ses.view.snap ? snap(to, s.key) : to) - me[2]; ses.edit(op, () => list.forEach((a, k) => { a[0] = clamp(orig[k][0] + d, 0, this.total - 1); const p = orig[k][2] + dm; a[2] = clamp(ses.view.snap && inScale(orig[k][2], s.key) ? snap(p, s.key) : p, 0, 127); }), { quiet: true });
      }
      if (dm !== dm0) { dm0 = dm; ses.hit(n[2], { vel: n[3], sec: 0.3 }); }
    };
    this.mv.done = () => { if (moved) ses.setNotes(op, ses.notes().filter((a, i, l) => l.findIndex((b) => b[0] === a[0] && b[2] === a[2]) === i || this.sel.has(a)), { quiet: true }); else if (this.kit) { ses.setNotes('Schlag entfernen', ses.notes().filter((a) => a !== n)); this.sel.clear(); } };
  }

  // ------------------------------------------------------------------------------------------------ Befehle
  _targets() { return this.sel.size ? [...this.sel] : ses.notes(); }
  quantize() { const g = Math.max(2, ses.view.grid); ses.edit('Glätten', (s) => { for (const n of this._targets()) { n[0] = clamp(Math.round(n[0] / g) * g, 0, this.total - 1); if (!this.kit) n[1] = Math.max(g / 2, Math.round(n[1] / g) * g); } }); ses.setNotes('Glätten', ses.notes()); }
  human() { ses.edit('Beleben', () => { for (const n of this._targets()) n[3] = clamp(Math.round((n[3] * (0.88 + Math.random() * 0.24)) * 100) / 100, 0.05, 1); }); }
  legato() { const l = ses.notes(), t = this._targets(); ses.edit('Binden', () => { for (const n of t) { const nx = l.find((a) => a[0] > n[0]); n[1] = (nx ? nx[0] : this.total) - n[0]; } }); }
  double() {
    const t = this._targets(); if (!t.length) return; const bar = barTicks(ses.song), a = Math.floor(Math.min(...t.map((n) => n[0])) / bar) * bar, b = Math.ceil(Math.max(...t.map((n) => n[0] + (this.kit ? 1 : n[1]))) / bar) * bar, d = b - a; if (b >= this.total) { say('Dahinter ist im Abschnitt kein Platz mehr. Verlängere ihn rechts unter „Abschnitt“.'); return; }
    const c = t.map((n) => [n[0] + d, n[1], n[2], n[3]]).filter((n) => n[0] < this.total); ses.setNotes('Wiederholen', [...ses.notes(), ...c]); this.sel = new Set(c); this.draw(); this._say();
  }
  del() { if (!this.sel.size) return; ses.setNotes('Noten löschen', ses.notes().filter((n) => !this.sel.has(n))); this.sel.clear(); this.draw(); this._say(); }
  copy(cut) { if (!this.sel.size) return; const l = [...this.sel], a = this.q(Math.min(...l.map((n) => n[0]))); board = l.map((n) => [n[0] - a, n[1], n[2], n[3]]); if (cut) this.del(); else say(`${l.length} Noten kopiert. Einfügen mit Strg+V ab dem Abspielstrich.`); }
  paste() { if (!board) return; const w = ses.where(), at = w.part === ses.part ? this.q(w.tick) : 0, c = board.map((n) => [n[0] + at, n[1], n[2], n[3]]).filter((n) => n[0] < this.total); ses.setNotes('Einfügen', [...ses.notes(), ...c]); this.sel = new Set(c); this.draw(); this._say(); }
  nudge(dt, dm) { const l = [...this.sel]; if (!l.length) return false; ses.edit('Noten rücken', (s) => l.forEach((n) => { n[0] = clamp(n[0] + dt, 0, this.total - 1); if (this.kit) { const R = this.rows; n[2] = R[clamp(R.indexOf(n[2]) - Math.sign(dm), 0, R.length - 1)]; } else n[2] = clamp(Math.abs(dm) === 1 && ses.view.snap && inScale(n[2], s.key) ? stepInScale(n[2], dm, s.key) : n[2] + dm, 0, 127); })); if (dm) ses.hit(l[0][2], { vel: l[0][3], sec: 0.35 }); return true; }
  /** Tasten; liefert true, wenn verbraucht. */
  key(e) {
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (c) { if (k === 'a') { this.sel = new Set(ses.notes()); this.draw(); this._say(); } else if (k === 'c') this.copy(); else if (k === 'x') this.copy(true); else if (k === 'v') this.paste(); else if (k === 'd') this.double(); else return false; return true; }
    if (k === 'delete' || k === 'backspace') this.del(); else if (k === 'arrowup') return this.nudge(0, e.shiftKey ? 12 : 1); else if (k === 'arrowdown') return this.nudge(0, e.shiftKey ? -12 : -1); else if (k === 'arrowleft') return this.nudge(-ses.view.grid, 0); else if (k === 'arrowright') return this.nudge(ses.view.grid, 0);
    else if (!ses.keyboard && k === 'q') this.quantize(); else if (!ses.keyboard && k === 'h') this.human(); else if (!ses.keyboard && k === 'l') this.legato(); else if (!ses.keyboard && (k === 'b' || k === 'v')) { ses.view.tool = k === 'b' ? 'stift' : 'wahl'; this.tools.set(ses.view.tool); } else return false;
    return true;
  }
}
export { popup, field, text, slider, button };
