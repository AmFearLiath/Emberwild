// Ansicht „Mischpult“: die Spuren des offenen Songs als Kanalzüge, daneben die Gruppen des Spiels und die Summe.
import { el, add, clear, fader, level, knob, famGlyph, FAMCOL, db, pct, panFmt, canvas, slider, glyph, button, note } from './parts.js';
import { ses } from './session.js';
import { INST } from '../../../audio/score/instruments.js';

const BUS = [['music', 'Musik'], ['sfx', 'Klänge'], ['ambience', 'Umgebung'], ['ui', 'Oberfläche'], ['master', 'Alles']];
export function desk(root) {
  const L = ses.lib, strips = el('div', { class: 'ks-strips' }), right = el('div', { class: 'ks-buses' }), scope = canvas('ks-scope'); let faders = [], raf = 0; const taps = new Map();
  const setBus = (id, v) => { try { L.setOver('mix', id, v ? { gain: v } : null); } catch (e) { ses.emit('error', e); } };
  function tap(id) { const a = ses.audio; if (!a?.ctx) return null; let t = taps.get(id); if (!t) { t = a.ctx.createAnalyser(); t.fftSize = 1024; (id === 'master' ? a.clipper : a.bus[id].duck).connect(t); taps.set(id, t); } return t; }
  function drawStrips() {
    clear(strips); faders = faders.filter((f) => f.bus); const s = ses.song; if (!s) return;
    for (const t of s.tracks) {
      const inst = INST[t.inst], E = (k, quiet = true) => (v) => ses.edit(`${t.name}: ${k}`, () => { const x = ses.song.tracks.find((q) => q.id === t.id); if (x) x[k] = v; }, { quiet }), f = fader(t.vol, { input: E('vol'), meter: () => level(ses.player?.chan.get(t.id)?.an), label: `Lautstärke ${t.name}` }); faders.push(f);
      const n = el('section', { class: `ks-strip${t.id === ses.track ? ' on' : ''}${t.mute ? ' off' : ''}`, onpointerdown: () => { if (ses.track !== t.id) { ses.pick({ track: t.id }); for (const x of strips.children) x.classList.toggle('on', x === n); } } }, el('header', {}, famGlyph(inst.fam), el('b', { text: t.name, title: t.name }), el('small', { text: t.players > 1 ? `${t.players} Spieler` : inst.name })),
        el('div', { class: 'kn' }, knob({ label: 'Höhen', value: t.high, min: -18, max: 18, step: 0.5, def: 0, mid: true, fmt: db, input: E('high') }), knob({ label: 'Tiefen', value: t.low, min: -18, max: 18, step: 0.5, def: 0, mid: true, fmt: db, input: E('low') }), knob({ label: 'Raum', value: t.hall, def: 0.35, fmt: pct, input: E('hall') }), knob({ label: 'Echo', value: t.echo, def: 0, fmt: pct, input: E('echo') }), knob({ label: 'Position', value: t.pan, min: -1, max: 1, def: 0, mid: true, fmt: panFmt, input: E('pan') })),
        el('div', { class: 'ms' }, el('button', { type: 'button', class: `m${t.mute ? ' on' : ''}`, text: 'M', title: 'Stumm', onclick: () => E('mute', false)(!t.mute) }), el('button', { type: 'button', class: `s${t.solo ? ' on' : ''}`, text: 'S', title: 'Nur diese Spur', onclick: () => E('solo', false)(!t.solo) })), f);
      n.style.setProperty('--c', FAMCOL[inst.fam]); strips.append(n);
    }
  }
  function drawBus() {
    clear(right); faders = faders.filter((f) => !f.bus); const g = L.over('mix', 'glue') || {}, glue = (o) => { try { L.setOver('mix', 'glue', { ...L.over('mix', 'glue'), ...o }); } catch (e) { ses.emit('error', e); } };
    add(right, el('h4', { text: 'Im ganzen Spiel' }), el('div', { class: 'row' }, BUS.map(([id, n]) => { const f = fader(L.over('mix', id)?.gain || 0, { min: -30, max: 12, input: (v) => setBus(id, v), meter: () => level(tap(id)), label: n }); f.bus = true; faders.push(f); return el('section', { class: `ks-strip bus${id === 'master' ? ' sum' : ''}` }, el('header', {}, el('b', { text: n })), f); })), scope,
      el('h4', { text: 'Verdichtung der Summe' }), slider('Beginnt ab', g.threshold ?? -16, { min: -40, max: 0, step: 1, fmt: db, def: -16, input: (v) => glue({ threshold: v }) }), slider('Stärke', g.ratio ?? 3, { min: 1, max: 12, step: 0.5, fmt: (v) => `${v.toLocaleString('de-DE')} zu 1`, def: 3, input: (v) => glue({ ratio: v }) }),
      el('p', { class: 'hint', text: 'Diese Regler legen die Mischung des Spiels fest. Die Lautstärke, die jeder Spieler in den Einstellungen wählt, kommt noch dazu.' }));
  }
  const play = el('button', { type: 'button', class: 'ks-tool play', title: 'Abspielen (Leertaste)', onclick: () => ses.toggle() }, glyph('vor')), name = el('b'), save = button('Im Spiel übernehmen', () => { try { ses.save(); note('Gespeichert. Das Spiel benutzt diese Fassung sofort.'); } catch (e) { ses.emit('error', e); } }, { icon: 'check', main: true }), mark = () => { save.disabled = !ses.dirty; play.replaceChildren(glyph(ses.playing ? 'pause' : 'vor')); play.classList.toggle('on', ses.playing); name.textContent = ses.song?.name || ''; };
  add(root, el('div', { class: 'ks-desk' }, el('div', { class: 'ks-dleft' }, el('header', {}, play, name, el('p', { text: 'Spuren des offenen Songs' }), save), strips), right)); drawStrips(); drawBus(); mark();
  const wave = new Float32Array(1024); (function frame() { raf = requestAnimationFrame(frame); if (!root.isConnected) return; for (const f of faders) f.tick(); const [c, W, H] = scope.fit(), an = tap('master'); c.clearRect(0, 0, W, H); if (!W || !an) return; an.getFloatTimeDomainData(wave); let o = 0; while (o < 500 && !(wave[o] <= 0 && wave[o + 1] > 0)) o++; c.strokeStyle = '#d98a45'; c.lineWidth = 1.5; c.beginPath(); for (let x = 0; x < W; x++) { const y = H / 2 - wave[o + Math.floor(x / W * 500)] * H * 0.48; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }());
  const keys = (e) => { if (e.code === 'Space' && !/INPUT|BUTTON|SELECT|TEXTAREA/.test(e.target.tagName) && !document.querySelector('.adm dialog[open]')) { e.preventDefault(); ses.toggle(); } }; window.addEventListener('keydown', keys);
  const offs = [ses.on('song', (q) => { mark(); if (!q) drawStrips(); }), ses.on('open', drawStrips), ses.on('transport', mark), L.on((w) => { if (w.kind === 'all') drawBus(); })];
  return () => { cancelAnimationFrame(raf); offs.forEach((f) => f()); window.removeEventListener('keydown', keys); for (const t of taps.values()) t.disconnect(); for (const [id, t] of taps) try { (id === 'master' ? ses.audio.clipper : ses.audio.bus[id].duck).disconnect(t); } catch (e) { /* schon getrennt */ } };
}
