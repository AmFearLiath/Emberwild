// Sicherungen: Abbilder der Spieldaten dieses Browsers anlegen, herunterladen, einlesen und zurückholen.
import { G } from '../../core/G.js';
import { el, add, clear, button, card, table, tag, ask, download, upload, bytes, when } from '../kit.js';
import { PARTS, snapshot, list, keep, drop, restore, readFile } from '../store.js';

const file = (s) => `emberwild_${new Date(s.t).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
const heroes = (s) => s.heroes?.slice(0, 3).map((h) => `${h.name} (${h.level})`).join(', ') + (s.heroes?.length > 3 ? ` und ${s.heroes.length - 3} weitere` : '');
export default {
  async mount(root, ctx) {
    const out = el('div');
    const flush = () => { if (ctx.ingame) G.save?.write?.('verwaltung', { immediate: true }); };
    const make = async () => {
      const n = await ask('Sicherung anlegen', 'Ein Name hilft, sie später wiederzufinden.', { input: 'Vor dem nächsten Umbau', yes: 'Sichern' });
      if (!n) return;
      flush(); await keep(snapshot(n)); draw();
    };
    const load = async () => {
      const f = await upload(); if (!f) return;
      try { await keep(readFile(f.name, f.text)); G.ui?.toast?.('Eingelesen. Zum Anwenden „Zurückholen“ wählen.', 4); draw(); } catch (e) { G.ui?.toast?.(e instanceof SyntaxError ? 'Die Datei ist beschädigt oder kein JSON.' : e.message, 5); }
    };
    const back = async (s) => {
      if (!await ask(`„${s.name}“ zurückholen?`, `Der Stand vom ${when(s.t)} ersetzt, was jetzt in diesem Browser liegt. Der jetzige Stand wird vorher gesichert. Danach lädt die Seite neu.`, { yes: 'Zurückholen' })) return;
      flush();
      await restore(s);
      if (G.save) { G.save.write = () => false; G.save.persist = () => false; }      // das laufende Spiel darf nicht mehr darüberschreiben
      location.reload();
    };
    const away = async (s) => { if (await ask(`„${s.name}“ löschen?`, 'Das lässt sich nicht rückgängig machen. Lade die Sicherung vorher herunter, wenn du unsicher bist.', { yes: 'Löschen', danger: true })) { await drop(s.id); draw(); } };
    async function draw() {
      const l = await list(); clear(out);
      const now = Object.entries(PARTS).map(([k, n]) => [n, localStorage.getItem(k)?.length || 0]);
      add(out, table([['Sicherung', (s) => [el('b', { text: s.name }), s.auto && tag('automatisch')]], ['Angelegt', (s) => when(s.t)], ['Helden (Stufe)', heroes], ['Größe', (s) => bytes(s.size), 'r'],
        ['', (s) => el('div', { class: 'row end' }, button('Zurückholen', () => back(s), { icon: 'undo' }), button('', () => download(file(s), s), { icon: 'down', title: 'Herunterladen', quiet: true }), button('', () => away(s), { icon: 'trash', title: 'Löschen', quiet: true })), 'r']], l, { empty: 'Noch keine Sicherung', hint: 'Leg eine an, bevor du etwas Größeres änderst.' }),
      card('Das liegt gerade in diesem Browser', el('ul', { class: 'adm-kv' }, now.map(([n, b]) => el('li', {}, el('span', { text: n }), el('b', { text: b ? bytes(b) : 'nichts' }))))),
      el('p', { class: 'adm-hint', text: 'Sicherungen liegen nur in diesem Browser. Lade wichtige herunter. Benutzerkonten und der Quelltext des Spiels gehören nicht dazu.' }));
    }
    ctx.actions(button('Sicherung anlegen', make, { main: true, icon: 'chest' }), button('Datei einlesen', load, { icon: 'up' }));
    root.append(out);
    await draw();
  },
};
