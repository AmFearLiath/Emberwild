// Audio-Studio (F9 → Audio-Studio): die ganze Klangausgabe des Spiels gestalten. Teile in pages/klang/, Aussehen in
// ui/styles/klangstudio.css, Anleitung in documents/verwaltung/AUDIO_STUDIO.md.
import { G, setState } from '../../core/G.js';
import { loadCSS } from '../../ui/dom.js';
import { el, add, clear, tabs, button, ask, download, upload } from '../kit.js';
import { tool, note, glyph } from './klang/parts.js';
import { ses } from './klang/session.js';
import { menu } from './klang/arrange.js';
import { compose } from './klang/compose.js';
import { chamber } from './klang/instrumente.js';
import { places } from './klang/orte.js';
import { sounds, atmosphere } from './klang/klaenge.js';
import { desk } from './klang/pult.js';
import { AREA_INFO } from '../../audio/index.js';

const VIEWS = [['song', 'Komponieren'], ['pult', 'Mischpult'], ['instrumente', 'Instrumente'], ['orte', 'Orte'], ['klaenge', 'Klänge'], ['atmosphaere', 'Atmosphäre']];
const WIDE = 'emberwild.klangstudio.breit';
let api = null;

async function mount(host, ctx) {
  loadCSS('klangstudio', 'src/ui/styles/klangstudio.css?v=1');
  const root = el('div', { class: 'ks' }), view = el('div', { class: 'ks-view' }), adm = host.closest('.adm'); let off = null, at = null;
  host.append(root); root.append(view);
  const halt = G.state === 'playing'; if (halt) setState('paused');      // sonst wird der Held beim Komponieren überfallen
  const game = G.audio?.ids ? G.audio : null, wide = (on, keep = false) => { adm.classList.toggle('ks-breit', on); if (keep) try { localStorage.setItem(WIDE, on ? '1' : '0'); } catch (e) { /* nur Bequemlichkeit */ } };
  const bar = tabs(VIEWS, 'song', (id) => show(id));
  const c = { ...ctx, game, AREA_INFO, tab: (id) => show(id), openSong: (id) => show('song', `song-${id}`) };
  function show(id, param = null) {
    if (!VIEWS.some(([v]) => v === id)) id = 'song'; if (at === id && !param) return; off?.(); off = null; document.querySelector('.ks-menu')?.remove(); clear(view); view.className = `ks-view v-${id}`; at = id; bar.set(id);
    const x = { ...c, param }; off = id === 'song' ? compose(view, x) : id === 'pult' ? desk(view) : id === 'orte' ? places(view, x) : id === 'klaenge' ? sounds(view) : id === 'atmosphaere' ? atmosphere(view, x) : (chamber(view, { ok: (inst, t) => { const { id: no, ...over } = t; void no; ses.addTrack(inst, over); show('song'); note(`${t.name} ist im Song „${ses.song.name}“.`); } }), null);
    ctx.address(id === 'song' ? (ses.song ? `song-${ses.song.id}` : null) : id);
  }
  // Das ganze Studio sichern und laden
  const project = (e) => menu(e, [
    ['Alles als Datei sichern', () => { download('studio.json', ses.lib.exportAll()); note('Gesichert. Als src/data/music/studio.json abgelegt gilt der Stand für alle Spieler.'); }],
    ['Datei laden …', async () => { const f = await upload('.json'); if (!f) return; try { ses.lib.importAll(JSON.parse(f.text)); if (!ses.dirty && ses.song) ses.open(ses.song.id); note('Songs, Orte, Klänge und Mischung sind übernommen.'); } catch (x) { note(x instanceof SyntaxError ? 'Die Datei ist beschädigt.' : x.message, 'bad'); } }],
    ['Alles auf die Vorgabe zurück …', async () => { if (!(await ask('Alle Änderungen verwerfen?', 'Eigene und geänderte Songs, Zuordnungen, Klänge, Atmosphäre und Mischung gehen in diesem Browser verloren. Sichere sie vorher als Datei, wenn du sie behalten willst.', { yes: 'Alles zurücksetzen', danger: true }))) return; ses.lib.resetAll(); ses.dirty = false; ses._draft(); ses.open('wendelauen'); note('Alles steht wieder auf der Vorgabe.'); }, { danger: true }],
  ]);
  const mon = el('input', { type: 'range', min: 0, max: 1, step: 0.01, value: ses.monitor, title: 'Abhörlautstärke im Studio', attrs: { 'aria-label': 'Abhörlautstärke' }, oninput: (e) => ses.setMonitor(+e.target.value) });
  ctx.actions(bar, el('label', { class: 'ks-mon' }, glyph('ohr'), mon), button('Projekt', project, { icon: 'chest', quiet: true, title: 'Alles sichern, laden oder zurücksetzen' }), tool('breit', 'Seitenleiste ein- und ausblenden', () => wide(!adm.classList.contains('ks-breit'), true)));
  const was = localStorage.getItem(WIDE); wide(was == null ? window.innerWidth < 1500 : was === '1');
  const p = ctx.param || 'song'; if (p.startsWith('song-')) show('song', p); else { if (!ses.song && p !== 'song') ses.first(); show(p); }
  const err = ses.on('error', (e) => { if (at !== 'song') { console.error('[studio]', e); note(e.message || String(e), 'bad'); } });
  api = { open: (x) => (x?.startsWith('song-') ? show('song', x) : show(x || 'song')) };
  return () => { off?.(); err(); api = null; adm.classList.remove('ks-breit'); ses.leave(); if (halt && G.state === 'paused') setState('playing'); };
}
export default { mount, open: (p) => api?.open(p) };
export { add };
