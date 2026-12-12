// Protokoll (../log.js) mit Filter und einer Befehlszeile für Dinge, die es wirklich gibt.
import { G } from '../../core/G.js';
import { log, note } from '../log.js';
import { el, add, clear, button, tabs, search, empty, download } from '../kit.js';

const KINDS = { fehler: 'Fehler', quest: 'Quests', welt: 'Welt', beute: 'Beute', konto: 'Konten', system: 'System', befehl: 'Befehle' };
const PHASE = { morgen: 'morning', mittag: 'midday', abend: 'evening', nacht: 'night' }, GOODS = { holz: 'wood', stein: 'stone', eisen: 'iron', essenz: 'essence', nahrung: 'food' };
/** Befehle: Name → [Erklärung, Handlung]. Neue hier eintragen. */
const CMD = {
  hilfe: ['alle Befehle', () => Object.entries(CMD).map(([k, v]) => `${k}: ${v[0]}`).join('\n')],
  gold: ['gold 500', (a) => { G.inventory.addGold(parseInt(a[0], 10) || 100, 'verwaltung'); return `Jetzt ${G.character.gold} Gold.`; }],
  gut: ['gut holz 50 (holz, stein, eisen, essenz, nahrung)', (a) => { const k = GOODS[a[0]]; if (!k) throw new Error(`Möglich: ${Object.keys(GOODS).join(', ')}`); G.settlement.addResources({ [k]: parseInt(a[1], 10) || 25 }); return `${a[0]}: jetzt ${Math.round(G.settlement.resources[k])}`; }],
  zeit: ['zeit nacht (morgen, mittag, abend, nacht)', (a) => { if (!PHASE[a[0]]) throw new Error(`Möglich: ${Object.keys(PHASE).join(', ')}`); G.clock.setPhase(PHASE[a[0]], false); return `Es ist ${a[0][0].toUpperCase()}${a[0].slice(1)}.`; }],
  stufe: ['stufe 12', (a) => { G.debug.setLevel(parseInt(a[0], 10) || 1); return `Stufe ${G.player.level}.`; }],
  quest: ['quest wenzelsLampe (startet eine Questakte neu)', (a) => { const at = G.debug.packs.start(a[0]); if (!at) throw new Error(`Akten: ${G.debug.packs.list().map((q) => q.id).join(', ')}`); return `Begonnen bei „${at}“.`; }],
};
export default {
  mount(root, ctx) {
    let kind = 'alle', q = '';
    const out = el('div', { class: 'adm-log', attrs: { role: 'log' } });
    const fits = (e) => (kind === 'alle' || e.kind === kind) && (!q || e.text.toLowerCase().includes(q));
    const line = (e) => el('div', { class: `l ${e.kind}` }, el('time', { text: new Date(e.t).toLocaleTimeString('de-DE') }), el('em', { text: KINDS[e.kind] || e.kind }), el('span', { text: e.text }));
    const draw = () => { clear(out); const l = log.entries.filter(fits); if (l.length) add(out, l.map(line)); else out.append(empty('Nichts zu zeigen', ctx.ingame ? 'Sobald etwas passiert, steht es hier.' : 'Das Protokoll füllt sich im laufenden Spiel (F9).')); out.scrollTop = out.scrollHeight; };
    const run = () => {
      const [c, ...a] = inp.value.trim().split(/\s+/); if (!c) return;
      note('befehl', `> ${inp.value.trim()}`); inp.value = '';
      const f = CMD[c.toLowerCase()];
      try { if (!f) throw new Error(`„${c}“ gibt es nicht. „hilfe“ zeigt alle Befehle.`); if (c !== 'hilfe' && !ctx.ingame) throw new Error('Befehle brauchen ein laufendes Spiel.'); note('befehl', f[1](a.map((x, i) => (c === 'quest' ? x : i ? x : x.toLowerCase())))); } catch (e) { note('befehl', e.message); }
    };
    const inp = el('input', { class: 'adm-input', placeholder: 'Befehl, zum Beispiel: hilfe', onkeydown: (e) => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') run(); }, attrs: { 'aria-label': 'Befehl' } });
    ctx.actions(button('Speichern', () => download('emberwild_protokoll.txt', log.entries.map((e) => `${new Date(e.t).toISOString()} ${e.kind} ${e.text}`).join('\n'), 'text/plain'), { icon: 'down' }), button('Leeren', () => { log.clear(); draw(); }, { icon: 'trash', quiet: true }));
    add(root, el('div', { class: 'row between wrap' }, tabs([['alle', 'Alle'], ...Object.entries(KINDS)], kind, (k) => { kind = k; draw(); }), search('Im Protokoll suchen', (v) => { q = v; draw(); })), out, el('div', { class: 'row adm-cmd' }, inp, button('Ausführen', run, { main: true })));
    draw();
    return log.subscribe((e) => { if (!fits(e)) return; if (out.querySelector('.adm-empty')) clear(out); const low = out.scrollHeight - out.scrollTop - out.clientHeight < 40; out.append(line(e)); if (low) out.scrollTop = out.scrollHeight; });
  },
};
