// Überblick über den Song: oben der Ablauf der Abschnitte, darunter je Spur eine Zeile mit Vorschau der Noten.
import { el, add, clear, tool, canvas, drag, famGlyph, FAMCOL, level, db, popup } from './parts.js';
import { ses } from './session.js';
import { INST } from '../../../audio/score/instruments.js';
import { barTicks, partTicks, partOf, clip, STAGES } from '../../../audio/score/song.js';

const ROW = 36, HEAD = 264;
export class Arranger {
  constructor({ addTrack, partMenu }) {
    this.addTrack = addTrack; this.partMenu = partMenu;
    this.order = el('div', { class: 'ks-order' }); this.heads = el('div', { class: 'ks-heads' }); this.cv = canvas('ks-lanes'); this.ov = canvas('ks-lanes-ov');
    this.lanes = el('div', { class: 'ks-lanebox' }, this.cv, this.ov); this.body = el('div', { class: 'ks-arrbody' }, this.heads, this.lanes);
    this.root = el('section', { class: 'ks-arr' }, el('div', { class: 'ks-arrtop' }, el('div', { class: 'ks-corner' }, el('b', { text: 'Ablauf' }), tool('note', 'Neuen Abschnitt einfügen', () => ses.addPart(), { text: 'Abschnitt' })), this.order), this.body);
    this._lane(); this.offs = [ses.on('song', () => this.refresh()), ses.on('sel', () => this._select()), ses.on('level', () => this.refresh())]; this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(this.lanes); this.refresh();
  }
  off() { this.offs.forEach((f) => f()); this.ro.disconnect(); }
  refresh() { if (!this._p) { this._p = true; requestAnimationFrame(() => { this._p = false; this._order(); this._heads(); this._draw(); }); } }
  draw() { this.refresh(); }
  /** Nur die Auswahl hat sich geändert: nichts neu aufbauen, sonst gingen Ziehen und Doppelklick verloren. */
  _select() { if (!ses.song) return; for (const n of this.order.children) if (n.dataset.i) { n.classList.toggle('on', +n.dataset.i === ses.slot); n.classList.toggle('same', ses.song.order[+n.dataset.i] === ses.part); } for (const n of this.heads.children) n.classList.toggle('on', n.dataset.id === ses.track); cancelAnimationFrame(this._s); this._s = requestAnimationFrame(() => this._draw()); }
  /** Wer beim Abspielen eine andere Stelle wählt, will dort bleiben: Mitlaufen aus. */
  _hand(i) { if (ses.playing && ses.loop === 'song' && ses.view.follow && i !== ses.slot) { ses.view.follow = false; ses.emit('follow'); } }
  /** Anteile der Blöcke: [{ x, w, id, i }] in 0..1 */
  blocks() { const s = ses.song, tot = s.order.reduce((n, id) => n + partOf(s, id).bars, 0); let x = 0; return s.order.map((id, i) => { const w = partOf(s, id).bars / tot, b = { x, w, id, i }; x += w; return b; }); }

  // ------------------------------------------------------------------------------------------------ Ablauf
  _order() {
    clear(this.order); if (!ses.song) return; const s = ses.song;
    for (const b of this.blocks()) {
      const p = partOf(s, b.id), n = el('button', { type: 'button', class: `ks-block${b.i === ses.slot ? ' on' : ''}${b.id === ses.part ? ' same' : ''}`, title: `${p.name}, ${p.bars} Takte\nZiehen ordnet um, Doppelklick spielt ab hier, Rechtsklick öffnet das Menü`, dataset: { i: b.i } }, el('b', { text: p.name }), el('small', { text: `${p.bars} T` }));
      n.style.left = `${b.x * 100}%`; n.style.width = `calc(${b.w * 100}% - 2px)`; n.style.setProperty('--c', p.color);
      drag(n, () => { this._hand(b.i); ses.pick({ slot: b.i }); const r = this.order.getBoundingClientRect(); let to = null; return (dx, dy, e, end) => { if (Math.abs(dx) < 6 && to == null) return; const u = (e.clientX - r.left) / r.width, bl = this.blocks(); to = bl.findIndex((q) => u < q.x + q.w / 2); if (to < 0) to = bl.length; this._mark(to, bl); if (end) { this._mark(null); const t = to > b.i ? to - 1 : to; if (t !== b.i) { ses.edit('Ablauf ordnen', (x) => { const [id] = x.order.splice(b.i, 1); x.order.splice(t, 0, id); }); ses.pick({ slot: t }); } } }; });
      n.addEventListener('dblclick', () => ses.play({ i: b.i, tick: 0 }).catch((e) => ses.emit('error', e))); n.addEventListener('contextmenu', (e) => { e.preventDefault(); ses.pick({ slot: b.i }); this.partMenu(b.i, e); });
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter') ses.pick({ slot: b.i }); });
      this.order.append(n);
    }
  }
  _mark(to, bl) { this.order.querySelector('.ks-drop')?.remove(); if (to == null) return; const m = el('i', { class: 'ks-drop' }); m.style.left = `${(to >= bl.length ? 1 : bl[to].x) * 100}%`; this.order.append(m); }

  // ------------------------------------------------------------------------------------------------ Spurköpfe
  _heads() {
    const s = ses.song; clear(this.heads); if (!s) return;
    for (const t of s.tracks) {
      const inst = INST[t.inst], on = t.id === ses.track, st = Math.max(0, Math.min(1, ses.level - t.from + 1)) * Math.max(0, Math.min(1, t.to - ses.level + 1));
      const stages = el('span', { class: 'ks-stages', title: `Klingt in: ${STAGES.slice(t.from, t.to + 1).join(', ')}` }, STAGES.map((n, i) => el('i', { class: `${i >= t.from && i <= t.to ? 'a' : ''}${i === Math.round(ses.level) ? ' now' : ''}` })));
      const row = el('div', { class: `ks-head${on ? ' on' : ''}${st < 0.05 || t.mute ? ' off' : ''}`, dataset: { id: t.id }, tabIndex: 0 }, famGlyph(inst.fam), el('div', { class: 'nm' }, el('b', { text: t.name }), el('small', { text: t.name === inst.name ? (t.players > 1 ? `${t.players} Spieler` : db(t.vol)) : inst.name + (t.players > 1 ? `, ${t.players}` : '') })), stages,
        el('button', { type: 'button', class: `m${t.mute ? ' on' : ''}`, text: 'M', title: 'Stumm', onclick: (e) => { e.stopPropagation(); ses.edit('Stumm', () => { t.mute = !t.mute; }); } }), el('button', { type: 'button', class: `s${t.solo ? ' on' : ''}`, text: 'S', title: 'Nur diese Spur (Solo)', onclick: (e) => { e.stopPropagation(); ses.edit('Solo', () => { t.solo = !t.solo; }); } }), el('canvas', { class: 'lv', width: 5, height: 26 }));
      row.style.setProperty('--c', FAMCOL[inst.fam]); row.addEventListener('keydown', (e) => { if (e.key === 'Enter') ses.pick({ track: t.id }); });
      drag(row, (e) => { if (e.target.closest('button')) return null; ses.pick({ track: t.id }); let to = null; const i0 = s.tracks.indexOf(t); return (dx, dy, ev, end) => { if (Math.abs(dy) < 8 && to == null) return; to = Math.max(0, Math.min(s.tracks.length - 1, i0 + Math.round(dy / ROW))); const r = this.heads.querySelector(`[data-id="${t.id}"]`); if (r) r.style.transform = `translateY(${dy}px)`; if (end) { if (r) r.style.transform = ''; if (to !== i0) ses.moveTrack(t.id, to); } }; });
      this.heads.append(row);
    }
    this.heads.append(el('button', { type: 'button', class: 'ks-addtrack', onclick: () => this.addTrack() }, '+ Instrument hinzufügen'));
    this.lanes.style.height = `${Math.max(1, s.tracks.length) * ROW}px`;
  }

  // ------------------------------------------------------------------------------------------------ Zeilen
  _draw() {
    const [c, W, H] = this.cv.fit(), s = ses.song; c.clearRect(0, 0, W, H); if (!s || !W) return; const bar = barTicks(s);
    for (const b of this.blocks()) {
      const p = partOf(s, b.id), x = b.x * W, w = b.w * W - 2, tot = partTicks(s, b.id);
      s.tracks.forEach((t, k) => {
        const y = k * ROW, l = clip(s, t.id, b.id), inst = INST[t.inst], sel = t.id === ses.track && b.i === ses.slot, col = FAMCOL[inst.fam], dim = t.mute || ses.level < t.from - 0.9 || ses.level > t.to + 0.9;
        c.globalAlpha = 1; c.fillStyle = l.length ? '#1c1e21' : '#121315'; c.beginPath(); c.roundRect(x, y + 2, w, ROW - 4, 4); c.fill();
        if (t.id === ses.track) { c.fillStyle = 'rgba(255,170,90,.05)'; c.fill(); }
        if (l.length) {
          c.globalAlpha = dim ? 0.14 : 0.2; c.fillStyle = col; c.fill(); c.globalAlpha = dim ? 0.35 : 0.95; let lo = 127, hi = 0; for (const n of l) { if (n[2] < lo) lo = n[2]; if (n[2] > hi) hi = n[2]; } const sp = Math.max(8, hi - lo + 1), md = (lo + hi) / 2, h = ROW - 13;
          for (const n of l) { const nx = x + n[0] / tot * w, nw = inst.type === 'kit' ? 2 : Math.max(1.5, n[1] / tot * w - 0.5), ny = y + 5 + (0.5 - (n[2] - md) / sp) * h; c.fillRect(nx, ny, nw, 2.5); }
        }
        c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,.22)'; for (let q = 1; q < p.bars; q++) c.fillRect(x + q * bar / tot * w, y + 2, 1, ROW - 4);
        if (sel) { c.strokeStyle = '#ff9a4a'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x + 0.75, y + 2.75, w - 1.5, ROW - 5.5, 4); c.stroke(); c.lineWidth = 1; }
      });
    }
  }
  _lane() {
    const at = (e) => { const r = this.ov.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, b = this.blocks().find((q) => u < q.x + q.w) || this.blocks().at(-1), t = ses.song.tracks[Math.floor((e.clientY - r.top) / ROW)]; return { b, t, tick: Math.floor((u - b.x) / b.w * partTicks(ses.song, b.id) / barTicks(ses.song)) * barTicks(ses.song) }; };
    this.ov.addEventListener('pointerdown', (e) => { if (!ses.song) return; const { b, t } = at(e); this._hand(b.i); ses.pick({ track: t?.id || ses.track, slot: b.i }); if (e.button === 2) this.cellMenu?.(e); });
    this.ov.addEventListener('dblclick', (e) => { const { b, tick } = at(e); ses.play({ i: b.i, tick }).catch((x) => ses.emit('error', x)); }); this.ov.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  tick(w) {
    const [c, W, H] = this.ov.fit(); if (!W || !ses.song) return; c.clearRect(0, 0, W, H); const b = this.blocks()[w.i]; if (!b) return; const x = (b.x + b.w * w.tick / partTicks(ses.song, b.id)) * W;
    if (ses.playing) { const g = c.createLinearGradient(x - 60, 0, x, 0); g.addColorStop(0, 'rgba(255,154,74,0)'); g.addColorStop(1, 'rgba(255,154,74,.14)'); c.fillStyle = g; c.fillRect(x - 60, 0, 60, H); } c.fillStyle = '#ff9a4a'; c.fillRect(x, 0, 1.5, H);
    const rows = this.heads.querySelectorAll('.ks-head'); if (ses.player) ses.song.tracks.forEach((t, i) => { const v = rows[i]?.querySelector('.lv'); if (!v) return; const q = level(ses.player?.chan.get(t.id)?.an), k = v.getContext('2d'); v._h = Math.max(q, (v._h || 0) * 0.86); k.clearRect(0, 0, 5, 26); k.fillStyle = '#0b0c0e'; k.fillRect(0, 0, 5, 26); k.fillStyle = v._h > 0.86 ? '#e0632f' : v._h > 0.6 ? '#d8b34d' : '#7fa35f'; k.fillRect(1, 26 - v._h * 26, 3, v._h * 26); });
  }
}
/** Kleines Menü an der Maus. items: [[Text, fn, o?]] */
export function menu(e, items) {
  document.querySelector('.ks-menu')?.remove(); const host = document.querySelector('.ks'), r = host.getBoundingClientRect(), m = el('div', { class: 'ks-menu', attrs: { role: 'menu' } }, items.filter(Boolean).map(([t, f, o = {}]) => el('button', { type: 'button', class: o.danger ? 'danger' : '', disabled: !!o.disabled, text: t, attrs: { role: 'menuitem' }, onclick: () => { m.remove(); f(); } })));
  host.append(m); m.style.left = `${Math.min(e.clientX - r.left, r.width - m.offsetWidth - 8)}px`; m.style.top = `${Math.min(e.clientY - r.top, r.height - m.offsetHeight - 8)}px`; m.querySelector('button')?.focus();
  const off = (x) => { if (!m.contains(x.target) || x.key === 'Escape') { x.key === 'Escape' && x.stopImmediatePropagation(); m.remove(); window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', esc, true); } }, esc = (x) => { if (x.key === 'Escape') off(x); }; setTimeout(() => { window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', esc, true); });
}
export { HEAD, popup, add };
