// Bewohner-KI (Hallstein Living Minds): Zustand, Gedächtnis, Beziehungen und Texte jeder Figur ansehen und einstellen.
// Im laufenden Spiel (F9) zeigt und ändert die Seite die echten Werte; in admin.html liest sie den gespeicherten
// Spielstand dieses Browsers (nur lesen). Textbestand: data/locales/npcLines.*.js; eigene Sätze und Stellschrauben
// liegen in localStorage (CUSTOM_KEY, CFG_KEY) und gelten sofort, auch in einem offenen Spiel-Tab.
import { G } from '../../core/G.js';
import { SAVE_KEY } from '../../core/storageKeys.js';
import { el, add, clear, card, stat, empty, tabs, search, table, button, tag, num, ask } from '../kit.js';
import { NPC_PERSONALITIES, getPersonality, residentName } from '../../npcs/npcProfiles.js';
import { RELATION_RANKS } from '../../npcs/npcSocial.js';
import { npcMemory } from '../../npcs/npcMemory.js';
import { npcDialogue, DEFAULT_CFG } from '../../npcs/npcDialogueEngine.js';
import linesDe from '../../data/locales/npcLines.de.js';
import linesEn from '../../data/locales/npcLines.en.js';

const MEM_TYPES = [
  ['talked_player', 'Gespräch mit dem Helden', {}],
  ['friendly_chat', 'Geplaudert', {}],
  ['received_gift', 'Geschenk bekommen', { gift: 'Krug Glut-Met' }],
  ['quest_heroics', 'Auftrag erledigt', { quest: 'Die Glocke von Hallstein' }],
  ['building_upgraded', 'Bauwerk ausgebaut', { building: 'Sägewerk', level: 2 }],
  ['crisis_defended', 'Vorfall abgewehrt', { title: 'Glutfunken im Sägewerk' }],
  ['incident_failed', 'Vorfall verloren', { title: 'Holzdiebe', building: 'Sägewerk' }],
  ['player_wounded', 'Held verletzt gesehen', {}],
  ['admired_mount', 'Reittier bewundert', { mount: 'Glut-Wolf' }],
  ['masterpiece', 'Meisterstück', { building: 'Schmiede' }],
  ['boss_defeated', 'Boss besiegt', { boss: 'Ormrath' }],
  ['weather_event', 'Unwetter', { weather: 'storm' }],
];
const MEM_LABEL = Object.fromEntries(MEM_TYPES.map(([k, l]) => [k, l]));
const STATE_LABEL = { work: 'Arbeit', warmth: 'Wärmt sich', social: 'Gesellig', rest: 'Ruht' };
const rankOf = (aff) => RELATION_RANKS.find((r) => aff >= r.min && aff <= r.max) || RELATION_RANKS[1];
const pct = (v) => `${Math.round(v ?? 0)}`;

/** Zählt Sätze einer Liste (verschachtelt). */
function countLines(v) {
  if (Array.isArray(v)) return v.reduce((s, x) => s + (Array.isArray(x) ? x.length : 1), 0);
  if (v && typeof v === 'object') return Object.values(v).reduce((s, x) => s + countLines(x), 0);
  return typeof v === 'string' ? 1 : 0;
}

/** Flache Liste aller Textlisten: [[pfad, deListe, enListe]] */
function flatPools(de, en, path = '', out = []) {
  for (const k of Object.keys(de)) {
    const p = path ? `${path}.${k}` : k;
    const a = de[k], b = en?.[k];
    if (Array.isArray(a)) out.push([p, a, Array.isArray(b) ? b : []]);
    else if (a && typeof a === 'object') flatPools(a, b || {}, p, out);
  }
  return out;
}

/** Gespeicherter Spielstand dieses Browsers (admin.html) */
function readSave() {
  try { const raw = localStorage.getItem(SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}

export default {
  async mount(root, ctx) {
    const live = !!(ctx.ingame && G.npcMemory && G.npcSocial);
    const save = live ? null : readSave();
    const chars = save?.characters || [];
    const st = { tab: 'figuren', id: null, q: '', charId: save?.lastCharId || chars[0]?.id || null, sub: 'zustand' };

    // ---- Datenquelle: Spiel (live) oder Spielstand (lesen)
    const mind = () => (live ? null : (chars.find((c) => c.id === st.charId)?.npcMinds || {}));
    const memsOf = (id) => (live ? npcMemory.getAll(id) : (mind().memory?.[id] || []));
    const bondOf = (id) => (live ? G.npcSocial.getPlayerBond(id) : { affinity: 10, trust: 10, respect: 12, ...(mind().social?.player?.[id] || {}) });
    const tiesOf = (id) => {
      if (live) return G.npcSocial.getTopNpcTies(id, 40);
      const out = [];
      for (const [k, rec] of Object.entries(mind().social?.npc || {})) {
        const [a, b] = k.split('|');
        if (a !== id && b !== id) continue;
        const other = a === id ? b : a;
        out.push({ id: other, name: residentName(other), affinity: rec.affinity, label: rec.label });
      }
      return out.sort((x, y) => Math.abs(y.affinity) - Math.abs(x.affinity));
    };
    const ids = () => {
      const set = new Set(Object.keys(NPC_PERSONALITIES));
      for (const n of G.npcs?.list || []) if (n.ai) set.add(n.id);
      return [...set].sort((a, b) => residentName(a).localeCompare(residentName(b), 'de'));
    };
    if (!st.id) st.id = ctx.param && NPC_PERSONALITIES[ctx.param] ? ctx.param : ids()[0];

    const head = el('div', { class: 'adm-stats' });
    const bar = el('div', { class: 'adm-bar' });
    const body = el('div');
    const drawHead = () => {
      clear(head);
      const all = ids();
      const memTotal = all.reduce((s, id) => s + memsOf(id).length, 0);
      const close = all.filter((id) => bondOf(id).affinity >= 40).length;
      add(head,
        stat('Quelle', live ? 'Laufendes Spiel' : 'Spielstand', live ? 'Änderungen gelten sofort' : 'nur lesen · ändern im Spiel mit F9'),
        stat('Bewohner', num(all.length), live ? `${num(G.npcs?.list?.filter((n) => n.ai).length)} gerade in der Stadt` : ''),
        stat('Erinnerungen', num(memTotal)),
        stat('Vertraute und Freunde', num(close), 'Zuneigung ab 40'),
        stat('Sätze im Bestand', num(countLines(linesDe)), `Deutsch · Englisch ${num(countLines(linesEn))}`),
        stat('Zuletzt gesagt', num(npcDialogue.log.length), live ? 'seit Spielstart' : 'nur im Spiel'));
    };

    const pickTab = (id) => { st.tab = id; draw(); };
    const tabBar = tabs([['figuren', 'Figuren'], ['protokoll', 'Gesagtes'], ['texte', 'Textbestand'], ['regeln', 'Stellschrauben']], st.tab, pickTab);
    if (!live && chars.length > 1) {
      bar.append(el('label', { class: 'adm-field' }, el('span', { text: 'Spielstand' }),
        el('select', { class: 'adm-input', onchange: (e) => { st.charId = e.target.value; drawHead(); draw(); } },
          chars.map((c) => el('option', { value: c.id, text: `${c.name} (Stufe ${c.level || 1})`, selected: c.id === st.charId })))));
    }
    add(root, head, bar, tabBar, body);

    // ---------------------------------------------------------------------------------------- Figuren
    const drawFiguren = () => {
      const list = el('div', { class: 'adm-list' });
      const main = el('div');
      const drawList = () => {
        clear(list);
        for (const id of ids()) {
          const name = residentName(id);
          if (st.q && !`${name} ${id}`.toLowerCase().includes(st.q)) continue;
          const b = bondOf(id), rk = rankOf(b.affinity);
          const npc = live ? G.npcs?.get?.(id) : null;
          list.append(el('button', { type: 'button', class: id === st.id ? 'on' : '', onclick: () => { st.id = id; ctx.address?.(id); drawList(); drawDetail(); } },
            el('b', { text: name }),
            el('span', { text: `${rk.label} · ${memsOf(id).length} Erinn.` }),
            npc ? tag(STATE_LABEL[npc.ai?.state] || 'da', 'ok') : tag(live ? 'fort' : '–')));
        }
      };
      const drawDetail = () => { clear(main); main.append(detail(st.id)); };
      add(body, el('div', { class: 'adm-split' }, el('div', { class: 'adm-listcol' }, search('Figur suchen', (v) => { st.q = v; drawList(); }, st.q), list), main));
      drawList(); drawDetail();
      this._refreshDetail = () => { if (st.tab === 'figuren' && st.sub === 'zustand') drawDetail(); };
    };

    const detail = (id) => {
      const wrap = el('div');
      const pers = getPersonality(id);
      const npc = live ? G.npcs?.get?.(id) : null;
      const b = bondOf(id), rk = rankOf(b.affinity);
      add(wrap, el('h2', { text: residentName(id), style: 'margin:0 0 4px' }),
        el('p', { class: 'adm-hint', text: pers.habit || '' }),
        el('dl', { class: 'adm-facts' },
          [['Kennung', id], ['Rang beim Helden', rk.label], ['Ablaufkette', pers.chainId || '–'], ['Tagesrhythmus', { early: 'Frühaufsteher', night: 'Nachteule', balanced: 'Ausgeglichen' }[pers.chronotype] || pers.chronotype],
            ['Fleiß', pers.diligence], ['Geselligkeit', pers.sociability], ['Neugier', pers.curiosity], ['Mut', pers.courage]]
            .map(([k, v]) => [el('dt', { text: k }), el('dd', { text: String(v) })]).flat()));
      const sub = el('div', { style: 'margin-top:14px' });
      const subTabs = tabs([['zustand', 'Zustand'], ['beziehung', 'Beziehungen'], ['gedaechtnis', 'Gedächtnis', memsOf(id).length], ['saetze', 'Sätze']], st.sub, (k) => { st.sub = k; drawSub(); });
      const drawSub = () => {
        clear(sub);
        if (st.sub === 'zustand') sub.append(zustand(id, npc));
        else if (st.sub === 'beziehung') sub.append(beziehung(id, b));
        else if (st.sub === 'gedaechtnis') sub.append(gedaechtnis(id));
        else sub.append(saetze(id));
      };
      add(wrap, el('div', { style: 'margin-top:16px' }, subTabs), sub);
      drawSub();
      return wrap;
    };

    const zustand = (id, npc) => {
      if (!live) return empty('Zustand gibt es nur im laufenden Spiel', 'Öffne im Spiel mit F9 diese Seite, um Bedürfnisse, Aufgabe und Standort live zu sehen und die Figur sprechen zu lassen.');
      if (!npc) return empty('Gerade nicht in der Stadt', 'Die Figur steht nicht in der Welt, in der du gerade bist. Gedächtnis und Beziehungen gelten trotzdem.');
      const ai = npc.ai;
      const box = el('div');
      const needs = ai ? [['Energie', ai.energy], ['Wärme', ai.warmth], ['Sättigung', ai.hunger], ['Gesellschaft', ai.social]] : [];
      add(box, el('div', { class: 'adm-stats' },
        stat('Tätigkeit', STATE_LABEL[ai?.state] || '–', ai?.taskLabel || ''),
        ...needs.map(([l, v]) => stat(l, pct(v), '', { tone: v < 35 ? 'bad' : v < 60 ? 'warn' : '' })),
        stat('Ort', `${npc.pos.x.toFixed(1)} / ${npc.pos.z.toFixed(1)}`, ai?.insideHouse ? 'im Haus' : ai?.targetPoiKey || ''),
        stat('Spricht gerade', npc.bark?.text ? '…' : 'nein', npc.bark?.text || '')));
      const say = (fn) => () => { const r = fn(); if (!r) G.ui?.toast?.('Gerade passt nichts, oder die Sperren greifen. Gleich noch einmal versuchen.', 3); setTimeout(() => this._refreshDetail?.(), 60); };
      add(box, el('div', { class: 'adm-bar', style: 'margin-top:14px' },
        button('Lage-Satz sprechen', say(() => { const r = npcDialogue.pickContextualBark(npc, { force: true }); if (r) npc.say(r.text, 4.2, r.tone); return r; }), { icon: 'play', main: true, title: 'Wählt wie im Spiel einen Satz nach Lage, ohne Abklingzeit' }),
        button('Vor sich hin murmeln', say(() => { npc.bark = null; const t = npcDialogue.pickAmbient(npc); if (t) npc.say(t, 3.8); return t; }), { icon: 'lines' }),
        button('Gespräch mit Nachbarn', say(() => {
          let best = null, bd = 12;
          for (const o of G.npcs.list) { if (o === npc || !o.ai) continue; const d = Math.hypot(o.pos.x - npc.pos.x, o.pos.z - npc.pos.z); if (d < bd) { bd = d; best = o; } }
          return best && npcDialogue.startConversation(npc, best);
        }), { icon: 'people', title: 'Mit dem nächsten Bewohner im Umkreis von 12 m' }),
        button('Sperrliste leeren', () => { npcDialogue._said.delete(id); G.ui?.toast?.('Die Figur darf jetzt alle Sätze wieder sagen.', 2.5); this._refreshDetail?.(); }, { icon: 'undo', quiet: true })));
      const recent = npcDialogue.recentLines(id);
      add(box, card(`Sperrliste (${recent.length} Vorlagen)`, el('p', { class: 'adm-hint', text: 'Diese Sätze sagt die Figur erst wieder, wenn genug andere gefallen sind. Die Länge stellst du unter „Stellschrauben“ ein.' }),
        recent.length ? el('ol', { style: 'margin:0;padding-left:20px;color:var(--parch-dim)' }, recent.slice(0, 12).map((s) => el('li', { text: s }))) : el('p', { text: 'Noch nichts gesagt.' })));
      return box;
    };

    const beziehung = (id, b) => {
      const box = el('div');
      const vals = { ...b };
      const slider = (key, label, min, max) => {
        const out = el('b', { text: String(vals[key]) });
        return el('label', { class: 'adm-field' }, el('span', {}, `${label}: `, out),
          el('input', { type: 'range', min, max, value: vals[key], disabled: !live, oninput: (e) => { vals[key] = +e.target.value; out.textContent = e.target.value; if (key === 'affinity') rkEl.textContent = rankOf(vals.affinity).label; } }));
      };
      const rkEl = el('b', { text: rankOf(vals.affinity).label });
      add(box, card('Beziehung zum Helden',
        el('p', { class: 'adm-hint' }, 'Rang: ', rkEl, ` · Gespräche: ${b.talks || 0}`),
        el('div', { class: 'adm-bar' }, slider('affinity', 'Zuneigung', -100, 100), slider('trust', 'Vertrauen', 0, 100), slider('respect', 'Respekt', 0, 100)),
        live && button('Übernehmen', () => {
          const bond = G.npcSocial.getPlayerBond(id);
          G.npcSocial.adjustPlayerBond(id, { affinity: vals.affinity - bond.affinity, trust: vals.trust - bond.trust, respect: vals.respect - bond.respect });
          G.save?.write?.('admin');
          G.ui?.toast?.(`${residentName(id)}: ${rankOf(vals.affinity).label}`, 2.5);
          drawHead();
        }, { main: true }),
        live && button('Heute erneut beschenken und plaudern erlauben', () => { const bond = G.npcSocial.getPlayerBond(id); bond.lastGiftDay = 0; bond.lastChatDay = 0; G.ui?.toast?.('Gabe und Plaudern sind wieder frei.', 2.5); }, { quiet: true })));

      const ties = tiesOf(id);
      const rows = ties.map((t) => ({ ...t }));
      const tieCard = card(`Beziehungen zu anderen Bewohnern (${rows.length})`,
        el('p', { class: 'adm-hint', text: 'Ab +35 reden Figuren gut übereinander und plaudern vertraut; unter 0 sticheln sie. Gespräche verschieben die Werte im Spiel weiter.' }),
        table([
          ['Mit', (r) => r.name],
          ['Zuneigung', (r) => (live ? el('input', { class: 'adm-input', type: 'number', min: -100, max: 100, value: r.affinity, style: 'width:90px', onchange: (e) => { r.affinity = +e.target.value; } }) : String(r.affinity))],
          ['Bezeichnung', (r) => (live ? el('input', { class: 'adm-input', value: r.label || '', onchange: (e) => { r.label = e.target.value; } }) : r.label || '')],
          ['', (r) => tag(r.affinity < 0 ? 'Rivalen' : r.affinity >= 45 ? 'eng' : r.affinity >= 35 ? 'gut' : 'locker', r.affinity < 0 ? 'bad' : r.affinity >= 35 ? 'ok' : '')],
        ], rows, { empty: 'Keine Beziehungen', hint: 'Die Figur kennt noch niemanden näher.' }));
      if (live) {
        const others = ids().filter((x) => x !== id && !rows.some((r) => r.id === x));
        const sel = el('select', { class: 'adm-input' }, others.map((x) => el('option', { value: x, text: residentName(x) })));
        add(tieCard, el('div', { class: 'adm-bar', style: 'margin-top:12px' },
          button('Änderungen speichern', () => {
            for (const r of rows) { const rec = G.npcSocial.getNpcBond(id, r.id); rec.affinity = Math.max(-100, Math.min(100, Math.round(r.affinity))); rec.label = r.label; }
            G.save?.write?.('admin');
            G.ui?.toast?.('Beziehungen gespeichert.', 2);
          }, { main: true }),
          el('label', { class: 'adm-field' }, el('span', { text: 'Neue Beziehung zu' }), sel),
          button('Hinzufügen', () => { if (!sel.value) return; G.npcSocial.adjustNpcBond(id, sel.value, 0); this._redraw?.(); }, { icon: 'plus' })));
      }
      box.append(tieCard);
      return box;
    };

    const gedaechtnis = (id) => {
      const box = el('div');
      const mems = memsOf(id);
      const day = live ? (G.clock?.day || 1) : (chars.find((c) => c.id === st.charId)?.villageClock?.day || 1);
      box.append(el('p', { class: 'adm-hint', text: `Bis zu 28 Erinnerungen je Figur. Gewicht und Alter bestimmen, woran sie sich zuerst erinnert; „erzählt“ zählt, wie oft sie schon davon gesprochen hat (ab 2 schweigt sie darüber). Heute ist Tag ${day}.` }));
      box.append(table([
        ['Tag', (m) => `${m.day}${day - m.day > 0 ? ` (vor ${day - m.day})` : ''}`],
        ['Art', (m) => el('span', {}, MEM_LABEL[m.type] || m.type, m.hearsay ? el('span', {}, ' ', tag('gehört', 'if')) : null)],
        ['Inhalt', (m) => npcMemory.describe(m)],
        ['Gewicht', (m) => (m.weight ?? 0).toFixed(1)],
        ['Gefühl', (m) => tag((m.sentiment ?? 0).toFixed(2), (m.sentiment ?? 0) < 0 ? 'bad' : 'ok')],
        ['erzählt', (m) => String(m.told || 0)],
        ['', (m) => (live ? button('', () => { const list = npcMemory.getAll(id); const i = list.indexOf(m); if (i >= 0) list.splice(i, 1); this._redraw?.(); }, { icon: 'trash', quiet: true, title: 'Vergessen' }) : '')],
      ], mems, { empty: 'Keine Erinnerungen', hint: 'Sie entstehen durch Gespräche, Geschenke, Aufträge, Vorfälle, Ausbauten und Klatsch.' }));
      if (live) {
        const sel = el('select', { class: 'adm-input' }, MEM_TYPES.map(([k, l]) => el('option', { value: k, text: l })));
        add(box, el('div', { class: 'adm-bar', style: 'margin-top:12px' },
          el('label', { class: 'adm-field' }, el('span', { text: 'Erinnerung zum Testen' }), sel),
          button('Einpflanzen', () => {
            const [type, , params] = MEM_TYPES.find(([k]) => k === sel.value);
            npcMemory.remember(id, { type, subject: `admin_${type}`, weight: 6, sentiment: type === 'incident_failed' || type === 'player_wounded' ? -0.4 : 0.8, params: { ...params }, tags: ['gossip', 'player'] });
            this._redraw?.();
          }, { icon: 'plus' }),
          button('Alles vergessen', async () => { if (await ask('Gedächtnis leeren?', `${residentName(id)} vergisst alle ${mems.length} Erinnerungen.`)) { npcMemory.store.delete(id); this._redraw?.(); } }, { icon: 'trash', danger: true })));
      }
      return box;
    };

    const saetze = (id) => {
      const box = el('div');
      const custom = JSON.parse(JSON.stringify(npcDialogue.custom || {}));
      for (const [kind, title, hint] of [['idle', 'Vor sich hin', 'Murmeln, Arbeitspausen, Gedanken'], ['player', 'Zum Helden', 'Wenn der Held nahe steht']]) {
        const de = linesDe.npc?.[id]?.[kind] || [], en = linesEn.npc?.[id]?.[kind] || [];
        const ta = el('textarea', { class: 'adm-input', rows: 4, style: 'width:100%;font:inherit', value: (custom[id]?.[kind] || []).join('\n'), placeholder: 'Eigene Sätze, einer je Zeile. Platzhalter: {player}, {name}' });
        ta.value = (custom[id]?.[kind] || []).join('\n');
        add(box, card(`${title} (${de.length} fest, ${(custom[id]?.[kind] || []).length} eigene)`,
          el('p', { class: 'adm-hint', text: hint }),
          de.length ? table([['Deutsch', (i) => de[i]], ['Englisch', (i) => en[i] || '–']], de.map((_, i) => i)) : el('p', { text: 'Keine festen Sätze.' }),
          el('label', { class: 'adm-field', style: 'margin-top:10px' }, el('span', { text: 'Eigene Sätze (gelten in beiden Sprachen)' }), ta),
          button('Speichern', () => {
            const all = JSON.parse(JSON.stringify(npcDialogue.custom || {}));
            all[id] = all[id] || {};
            all[id][kind] = ta.value.split('\n').map((s) => s.trim()).filter(Boolean);
            npcDialogue.saveCustomLines(all);
            G.ui?.toast?.('Eigene Sätze gespeichert. Sie gelten sofort.', 2.5);
          }, { main: true })));
      }
      const sample = el('ul', { style: 'margin:0;padding-left:20px' });
      add(box, card('Probe', el('p', { class: 'adm-hint', text: 'Zieht Sätze, wie die Figur sie gerade sagen würde (ohne sie als gesagt zu markieren).' }),
        button('Fünf Sätze ziehen', () => {
          clear(sample);
          const pools = [npcDialogue.npcLines(id, 'idle'), npcDialogue.npcLines(id, 'player'), npcDialogue.lines(`phase.${G.clock?.currentPhase?.id || 'morning'}`), npcDialogue.lines(`greet.${rankOf(bondOf(id).affinity).id}`), npcDialogue.lines(`work.${getPersonality(id).chainId}`)];
          for (const pool of pools) { const s = npcDialogue.pick(id, pool, {}, { mark: false }); if (s) sample.append(el('li', { text: s })); }
        }, { icon: 'dice' }), sample));
      return box;
    };

    // ---------------------------------------------------------------------------------------- Gesagtes
    const drawProtokoll = () => {
      if (!live) { body.append(empty('Nur im laufenden Spiel', 'Hier erscheint, was die Bewohner zuletzt gesagt haben, samt der Regel, die den Satz ausgewählt hat.')); return; }
      const SRC = { greet: 'Begrüßung', memory: 'Erinnerung', gossip_heard: 'Gerücht', gossip_own: 'Klatsch', weather: 'Wetter', weather_dry: 'Wetter', tie_near: 'Beziehung', tie: 'Beziehung', npc_player: 'zum Helden', npc_idle: 'eigener Satz', chrono: 'Tagesrhythmus', phase: 'Tageszeit', ambient: 'Murmeln', work: 'Arbeit', warmth: 'Feuer', social: 'Gesellig', rest: 'Ruhe', talk: 'Plaudern', mount: 'Reittier', masterpiece: 'Meisterstück', gather: 'Fest' };
      const label = (s) => SRC[s] || (s?.startsWith('chat_') ? `Gespräch (${s.slice(5)})` : s?.startsWith('trait_') ? 'Persönlichkeit' : s?.startsWith('wounded') ? 'Verletzung' : s || '');
      const host = el('div');
      const drawLog = () => {
        clear(host);
        host.append(table([
          ['Zeit', (r) => new Date(r.t).toLocaleTimeString('de-DE')],
          ['Wer', (r) => r.name],
          ['Anlass', (r) => tag(label(r.source))],
          ['Satz', (r) => r.text],
        ], npcDialogue.log.slice(0, 60), { empty: 'Noch nichts gesagt', hint: 'Geh in Hallstein umher; die Bewohner sprechen, wenn du in der Nähe bist.' }));
        const chats = npcDialogue.activeChats();
        if (chats.length) host.prepend(el('p', { class: 'adm-hint', text: `Gerade im Gespräch: ${chats.map((c) => `${residentName(c.a)} ↔ ${residentName(c.b)} (${c.kind})`).join(', ')}` }));
      };
      drawLog();
      body.append(host);
      this._refreshDetail = drawLog;
    };

    // ---------------------------------------------------------------------------------------- Textbestand
    const drawTexte = () => {
      const pools = flatPools(linesDe, linesEn);
      const host = el('div');
      let q = '', open = null;
      const drawT = () => {
        clear(host);
        const rows = pools.filter(([p, a, b]) => !q || p.toLowerCase().includes(q) || a.flat().some((s) => s.toLowerCase().includes(q)) || b.flat().some((s) => s.toLowerCase().includes(q)));
        host.append(table([
          ['Liste', (r) => el('code', { text: r[0] })],
          ['Sätze', (r) => (r[1].length === r[2].length ? String(r[1].length) : tag(`${r[1].length} / ${r[2].length}`, 'bad'))],
          ['Beispiel (Deutsch)', (r) => [].concat(r[1][0] || '').join(' / ')],
          ['Beispiel (Englisch)', (r) => [].concat(r[2][0] || '').join(' / ')],
        ], rows, { onrow: (r) => { open = open === r[0] ? null : r[0]; drawT(); } }));
        const sel = open && pools.find(([p]) => p === open);
        if (sel) {
          host.prepend(card(sel[0], el('ol', { style: 'padding-left:20px;margin:0' }, sel[1].map((s, i) => el('li', { style: 'margin-bottom:6px' },
            el('div', { text: [].concat(s).join(' ⟶ ') }),
            el('div', { style: 'color:var(--parch-dim)', text: [].concat(sel[2][i] || '–').join(' ⟶ ') })))),
          button('Schließen', () => { open = null; drawT(); }, { quiet: true })));
        }
      };
      add(body, el('p', { class: 'adm-hint', text: `Alle Listen aus data/locales/npcLines.de.js und npcLines.en.js. Beide Sprachen haben dieselben Listen mit gleich vielen Sätzen; Abweichungen sind rot markiert. Zeile anklicken, um alle Sätze zu sehen. Gesamt: ${num(countLines(linesDe))} deutsche und ${num(countLines(linesEn))} englische Sätze.` }),
        search('Liste oder Satz suchen', (v) => { q = v; drawT(); }), host);
      drawT();
    };

    // ---------------------------------------------------------------------------------------- Stellschrauben
    const drawRegeln = () => {
      const cfg = { ...DEFAULT_CFG, ...npcDialogue.cfg };
      const F = [
        ['contextual', 'Lage-Sätze, wenn der Held nahe ist', 'bool'],
        ['ambient', 'Murmeln der Bewohner', 'bool'],
        ['conversations', 'Gespräche zwischen Bewohnern', 'bool'],
        ['barkCooldown', 'Abstand zwischen zwei Lage-Sätzen einer Figur (s)', 'num', 3, 120],
        ['townGap', 'Abstand zwischen zwei Sätzen in der ganzen Stadt (s)', 'num', 0, 20],
        ['lineMemory', 'Sperrliste: so viele Sätze merkt sich eine Figur', 'num', 4, 80],
        ['townRepeatWindow', 'So lange sagt kein anderer denselben Satz (s)', 'num', 0, 900],
        ['greetRepeat', 'So lange grüßt eine Figur den Helden nicht erneut (s)', 'num', 10, 1800],
        ['ambientMin', 'Murmeln frühestens alle … s', 'num', 2, 120],
        ['ambientMax', 'Murmeln spätestens alle … s', 'num', 2, 240],
      ];
      const form = el('div', { class: 'adm-bar' }, F.map(([k, label, kind, min, max]) => (kind === 'bool'
        ? el('label', { class: 'adm-field', style: 'min-width:260px' }, el('span', { text: label }), el('input', { type: 'checkbox', checked: !!cfg[k], onchange: (e) => { cfg[k] = e.target.checked; } }))
        : el('label', { class: 'adm-field', style: 'min-width:260px' }, el('span', { text: `${label} (Standard ${DEFAULT_CFG[k]})` }), el('input', { class: 'adm-input', type: 'number', min, max, value: cfg[k], onchange: (e) => { cfg[k] = Math.max(min, Math.min(max, +e.target.value || DEFAULT_CFG[k])); } })))));
      add(body, card('Wie oft und wie abwechslungsreich die Bewohner sprechen', el('p', { class: 'adm-hint', text: 'Gilt sofort, auch in einem bereits offenen Spiel-Tab. Gespeichert in diesem Browser.' }), form,
        el('div', { class: 'adm-bar' },
          button('Speichern', () => { npcDialogue.saveSettings(cfg); G.ui?.toast?.('Stellschrauben gespeichert.', 2); }, { main: true }),
          button('Auf Standard zurück', () => { npcDialogue.saveSettings({ ...DEFAULT_CFG }); draw(); }, { quiet: true }))));
    };

    const draw = () => {
      clear(body);
      this._refreshDetail = null;
      tabBar.set(st.tab);
      if (st.tab === 'figuren') drawFiguren();
      else if (st.tab === 'protokoll') drawProtokoll();
      else if (st.tab === 'texte') drawTexte();
      else drawRegeln();
    };
    this._redraw = () => { drawHead(); draw(); };
    this.open = (id) => { if (id && NPC_PERSONALITIES[id]) { st.id = id; st.tab = 'figuren'; draw(); } };
    drawHead();
    draw();
    if (!live && !chars.length) body.prepend(el('p', { class: 'adm-hint', text: 'In diesem Browser ist kein Spielstand gespeichert. Texte und Stellschrauben lassen sich trotzdem bearbeiten.' }));
    // Live: Zustand und Gesagtes jede Sekunde auffrischen
    const h = live ? setInterval(() => { if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') { this._refreshDetail?.(); drawHead(); } }, 1500) : 0;
    return () => { clearInterval(h); this._refreshDetail = null; };
  },
};
