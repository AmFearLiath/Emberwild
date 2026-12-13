// Dungeons: Überblick und der Einstieg in den Editor. Gebaut wird im Spiel selbst (src/dungeon/editor).
import { G } from '../../core/G.js';
import { library } from '../../dungeon/library.js';
import { themes, theme } from '../../dungeon/themes/index.js';
import { el, add, clear, button, card, stat, table, tag, num, when, download } from '../kit.js';

const FOE = ['spawn', 'boss'], LOOT = ['chest', 'item', 'shrine', 'barrel'], count = (d, kinds) => d.floors.reduce((s, f) => s + f.things.filter((t) => kinds.includes(t.t)).length, 0), area = (d) => d.floors.reduce((s, f) => s + f.cells.size * 4, 0);
const STATE = { own: ['selbst gebaut', ''], changed: ['mitgeliefert, geändert', 'warn'], shipped: ['mitgeliefert', ''] };

export default {
  async mount(root, ctx) {
    const open = (id) => { if (G.openDungeonEditor) { G.admin?.toggle?.(false); G.openDungeonEditor(id).catch((e) => { console.error('[editor]', e); G.ui?.toast?.('Der Editor ließ sich nicht öffnen: ' + e.message); }); } else location.href = `play.html?dungeon=${encodeURIComponent(id)}`; };
    const out = el('div'); let check = null; root.append(out);
    const draw = () => {
      const D = library.ids().map((id) => library.doc(id)).sort((a, b) => (b.changed || 0) - (a.changed || 0)), T = themes(), old = library.oldDrafts(), bugs = (d) => { if (!check) return null; try { return check(d).filter((i) => i.lv === 'fehler').length; } catch (e) { return null; } }; clear(out);
      const last = D.find((d) => library.state(d.id) !== 'shipped'); ctx.actions(button('Editor öffnen', () => open(last?.id || 'new'), { main: true, icon: 'tower', title: last ? `Öffnet „${last.name}“. Neue und andere Dungeons wählst du im Editor.` : 'Beginnt einen neuen Dungeon' }));
      add(out, el('div', { class: 'adm-stats' }, stat('Dungeons', num(D.length), `${D.filter((d) => d.live).length} im Spiel zugänglich`), stat('Ebenen', num(D.reduce((s, d) => s + d.floors.length, 0)), `${num(D.reduce((s, d) => s + area(d), 0))} m² gebaut`), stat('Gegnergruppen und Bosse', num(D.reduce((s, d) => s + count(d, FOE), 0)), `${num(D.reduce((s, d) => s + count(d, ['boss']), 0))} davon Bosse`), stat('Settings', num(T.length), `${T.filter((t) => t.own).length} selbst angelegt`)),
        table([['Dungeon', (d) => [el('b', { text: d.name }), ' ', tag(...STATE[library.state(d.id)]), d.live && tag('zugänglich', 'ok')]], ['Ebenen', (d) => d.floors.map((f) => theme(f.theme).name).join(', ')], ['Fläche', (d) => `${num(area(d))} m²`, 'r'], ['Gegner', (d) => num(count(d, FOE)), 'r'], ['Beute', (d) => num(count(d, LOOT)), 'r'], ['Prüfung', (d) => { const b = bugs(d); return b == null ? '…' : b ? tag(`${b} Fehler`, 'bad') : tag('in Ordnung', 'ok'); }], ['Geändert', (d) => when(d.changed)]], D, { onrow: (d) => open(d.id), empty: 'Noch kein Dungeon.' }),
        el('p', { class: 'adm-hint', text: 'Ein Klick auf eine Zeile öffnet den Dungeon im Editor. Dort entstehen auch neue Dungeons, Kopien und eigene Settings.' }),
        old.length ? card('Aus dem früheren Baukasten', el('p', { text: `Es liegen noch ${old.length === 1 ? 'ein Entwurf' : old.length + ' Entwürfe'} aus dem alten Dungeon-Editor in diesem Browser. Sie passen nicht in das neue Format, gehen aber nicht verloren.` }), button('Herunterladen', () => download('emberwild_alte-dungeons.json', old), { icon: 'down' })) : null);
    };
    draw(); import('../../dungeon/editor/check.js').then((m) => { check = m.check; draw(); }).catch((e) => console.warn('[dungeons] Prüfung nicht verfügbar', e));
    const off = library.on(() => draw()); return () => off?.();
  },
};
