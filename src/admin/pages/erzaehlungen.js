// Erzählungen: prozedurale Dorfaufträge auswürfeln und lesen, wie tools/check_sagas.mjs show, nur bequemer.
import { planSaga, checkPlan, ARCS } from '../../quests/sagas/generator.js';
import { loadWorld } from '../../data/worldIndex.js';
import { OPEN_REALMS } from '../../quests/packs/vocab.js';
import { el, add, clear, button, tag, tabs, select, empty, icon } from '../kit.js';
import { flow, script } from '../quest/view.js';

const NAMES = { verschollen: 'Verschollen', fehde: 'Fehde', posten: 'Der letzte Posten', zuviel: 'Einer zu viel', register: 'Das Register', steinmetz: 'Der Steinmetz', klang: 'Das Dorf ohne Schlaf', karawane: 'Die Karawane', lied: 'Das Lied', schleier: 'Der Reiter vom Schleier', runde: 'Die Runde', wiedersehen: 'Wiedersehen (Fortsetzung)', schuld: 'Schuld (Fortsetzung)' };
const ALL = { tiefe: true, bauer: true, knoten: true, glut: true, orden: true, station: true, schwur: true };
const HEIR = { how: 'frei', person: { first: 'Edda', last: 'Rabenau', female: true, look: 'elise' }, from: { name: 'Lindenhain' }, title: 'Vier Nächte bezahlt' };

export default {
  async mount(root, ctx) {
    const m = await loadWorld(), cast = m.provinces.filter((p) => OPEN_REALMS[p.stateId] && p.burg), veil = m.provinces.filter((p) => !OPEN_REALMS[p.stateId] && p.pole).map((p) => p.pole);
    const st = { arc: ARCS[ctx.param] ? ctx.param : 'verschollen', seed: 1 + Math.floor(Math.random() * 999), pid: cast[0].id, late: 'ja', tab: 'buch' };
    const out = el('div', { class: 'adm-view' });
    const draw = () => {
      clear(out);
      let p;
      const world = { provinces: cast, veil, story: st.late === 'ja' ? ALL : {}, bonds: {}, seen: {}, nodeState: (id) => ['sealed', 'broken', 'ringing'][(id + st.seed) % 3] };
      try { p = planSaga(world, { seed: `verwaltung:${st.seed}`, origin: cast.find((c) => c.id === +st.pid), arc: st.arc, heir: ARCS[st.arc].sequel ? HEIR : null }); } catch (e) { out.append(empty('Diese Erzählung kam nicht zustande', `${e.message}. Würfle neu oder wähle ein anderes Dorf.`)); return; }
      const err = checkPlan(p), q = { ...p, steps: p.beats }, env = { places: p.places }, view = el('div', { class: 'adm-view' });
      const show = (t) => { st.tab = t; clear(view); view.append(t === 'buch' ? script(q, env) : flow(q, env)); };
      add(out, el('div', { class: 'adm-qhead' }, el('div', {}, el('h2', { text: p.title }), el('p', { text: p.hook }), el('p', { class: 'adm-hint', text: `Weg: ${p.route.map((k) => p.places[k].name).join(' → ')}. Verborgene Wahrheit: ${p.truth}.` })), err.length ? tag(`${err.length} Fehler`, 'bad') : tag('geprüft', 'ok')),
        err.length ? el('ul', {}, err.map((e) => el('li', { text: e }))) : null, tabs([['buch', 'Drehbuch'], ['ablauf', 'Ablauf']], st.tab, show), view);
      show(st.tab); ctx.address(st.arc);
    };
    const on = (k) => (v) => { st[k] = v; draw(); };
    ctx.actions(button('Neu würfeln', () => { st.seed = 1 + Math.floor(Math.random() * 99999); draw(); }, { main: true, icon: 'dice' }));
    add(root, el('div', { class: 'adm-bar' }, select('Form', Object.keys(ARCS).map((k) => [k, NAMES[k] || k]), st.arc, on('arc')), select('Dorf', cast.map((c) => [c.id, `${c.burg.name}, ${c.name}`]), st.pid, on('pid')), select('Zeitpunkt', [['ja', 'nach der Hauptgeschichte'], ['nein', 'am Anfang']], st.late, on('late'))), out);
    draw();
  },
};
