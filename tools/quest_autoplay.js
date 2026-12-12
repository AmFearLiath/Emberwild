// Testläufer für Questakten im laufenden Spiel (Browser-Konsole, play.html?autostart=1&nointro=1&cls=ironclad&name=Tester&area=town&quality=low):
//   const t = await import('/tools/quest_autoplay.js'); await t.setup();
//   await t.play('wenzelsLampe', { choose: { turm: 'schlagen', docht: 'pim' } })     eine Akte durchspielen
//   await t.every('wenzelsLampe')      so oft durchspielen, bis jede Antwort einmal gewählt wurde
//   await t.spots()                    prüft, ob jeder Platz des Wortschatzes in der Welt existiert
//   await t.probe()                    spielt eine Probeakte mit den selteneren Abschnittsarten
// Lange Läufe: Ergebnis nicht abwarten, sondern in globalThis.R nachsehen. Nur für Testfiguren (unverwundbar, reist frei).
import { go } from './saga_autoplay.js';
import { PACKS, PACK_BY_ID } from '/src/quests/packs/index.js';
import { normalize, toQuest } from '/src/quests/packs/compile.js';
import { AREAS } from '/src/quests/packs/vocab.js';
import { resolveSpot } from '/src/quests/packs/packScene.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, step = 150) => { const t = performance.now(); while (performance.now() - t < ms) { const v = f(); if (v) return v; await wait(step); } return null; };
const place = (x, z) => { const G = globalThis.G, s = G.nav?.nearestWalkable?.(x, z, 0.5, 10) || { x, z }; G.player.stop?.(); G.player.pos.x = s.x; G.player.pos.z = s.z; };

async function travel(b) {
  const G = globalThis.G;
  if (b.pid) { if (G.packs.pid !== b.pid) await go(b.pid); return; }
  if (!b.area || (G.world.id === b.area && (!b.level || G.world.current?.level === b.level))) return;
  G.world.load(b.area, { level: b.level || 1, silent: true, force: true });
  await wait(600);
  await until(() => G.state === 'playing' && G.world.id === b.area && G.world.current?.built, 90000);
  await wait(900);
}

async function read(pick, log) {
  const G = globalThis.G;
  for (let i = 0; i < 120 && G.dialogue.isOpen; i++) {
    const D = G.dialogue.panel, end = D.idx >= D.lines.length - 1 && D.shown >= D.full.length && D._readAll;
    if (!end) { D.advance(); await wait(50); continue; }
    log.push(...D.lines.map((l) => l.slice(0, 70)));
    const ch = [...document.querySelectorAll('#dialogue .dlg-opt.choice:not(.off)')];
    if (ch.length) { const b = pick(ch); log.push(`» ${b.textContent}`); b.click(); await wait(300); continue; }
    D.close(); await wait(250);
  }
}

/** Testfigur herrichten: Geschichte bis zum Schwur erledigt, Stufe hoch, Fehler werden mitgeschrieben (globalThis.__err). */
export async function setup({ level = 12, story = true } = {}) {
  const G = globalThis.G;
  await until(() => G.state === 'playing' && G.character, 90000);
  if (!globalThis.__err) {
    const err = globalThis.__err = [], ce = console.error;
    console.error = (...a) => { err.push(a.map((x) => x?.stack || String(x)).join(' ').slice(0, 500)); ce(...a); };
    addEventListener('error', (e) => err.push(e.message));
    addEventListener('unhandledrejection', (e) => err.push(String(e.reason?.stack || e.reason)));
  }
  // verdecktes Fenster: Der Browser zeichnet dort kaum noch, der Test soll trotzdem laufen
  if (!globalThis.__raf) { globalThis.__raf = requestAnimationFrame; globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 25); }
  G.ui.closeAll?.();
  G.debug.god?.(true); G.debug.setLevel?.(level); G.debug.flag('aleitShard');
  const { QUESTS } = await import('/src/data/text/quests.js');
  if (story) for (const q of QUESTS) if (!q.pack) { const r = G.quests.rec(q.id); r.state = 'done'; r.step = q.objectives.length; }   // still: complete() spielte den Abspann
  if (story) for (const k of ['bellWarden', 'motherDrowned', 'varkhul', 'siltAbbot', 'slagjaw']) G.debug.flag(k);   // sonst stehen ihre Kämpfe im Weg
  G.character.gold = Math.max(G.character.gold || 0, 500);
  G.quests.refresh();
  return PACKS.map((q) => `${q.id}: ${G.quests.state(q.id)}`);
}

/** Eine Akte spielen. choose: { abschnitt: antwortId }; asks: erst alle Nachfragen stellen. */
export async function play(id, { choose = {}, asks = true, fail = null, begin = true } = {}) {
  const G = globalThis.G, K = G.packs, q = PACK_BY_ID[id], log = [], pages = [];
  if (!q) return { id, fail: 'gibt es nicht' };
  K.reset(id); K.rec(id).state = 'available'; G.ui.closeAll?.();
  let now = null;
  const pick = (btns) => {
    const b = now, by = (x) => btns.find((e) => e.dataset.opt === x), ask = asks && b?.choices?.find((c) => c.ask && by(c.id));
    if (ask) return by(ask.id);
    return (choose[b?.id] && by(choose[b.id])) || by('accept') || btns.find((e) => !b?.choices?.find((c) => c.id === e.dataset.opt)?.ask) || btns[0];
  };
  // echter Beginn: Auftraggeber ansprechen oder Fundstück untersuchen
  if (begin && q.start !== 'auto') {
    if (q.start === 'find') {
      await travel(q.find); K.scene.refresh();
      const L = await until(() => K.scene.live.get(`${id}:find`), 5000);
      if (!L) return { id, fail: 'Fundstück fehlt' };
      place(L.props[0].x, L.props[0].z); await wait(400); G.interact.use(L.props[0].handle);
    } else {
      const w = q.giver[0] === '@' ? [].concat(q.figures[q.giver.slice(1)].stand)[0] : { area: 'town' };
      await travel(w); K.scene.refresh();
      const gid = K.npcId({ id }, q.giver), n = await until(() => G.npcs.get(gid), 25000);
      if (!n) return { id, fail: `Auftraggeber ${gid} fehlt` };
      if (K.markFor(gid) !== '!') return { id, fail: 'kein Zeichen über dem Auftraggeber' };
      place(n.pos.x + 1.2, n.pos.z + 1.2); await wait(250);
      G.npcs._use({ npc: n, x: n.pos.x, z: n.pos.z }); await wait(250);
      document.querySelector(`#dialogue [data-opt="packoffer:${id}"]`)?.click();
    }
    await wait(250); await read(pick, pages);
  } else G.quests.accept(id);
  if (G.quests.state(id) !== 'active') return { id, fail: 'ließ sich nicht annehmen', pages };
  const s = () => K.run(id);
  let bad = null;
  for (let guard = 0; guard < 60 && G.quests.state(id) === 'active'; guard++) {
    const b = now = K.beat(s()), t0 = performance.now();
    await travel(b);
    await read(pick, pages);
    const moved = () => G.quests.state(id) !== 'active' || K.beat(s())?.id !== b.id;
    if (moved()) continue;
    K.scene.refresh();
    const key = `${id}:${b.id}`, live = () => K.scene.live.get(key);
    if (!G.quests.targets().some((t) => t.questId === id) && !['deed', 'wait'].includes(b.kind)) log.push(`? ${b.id}: kein Marker`);
    const clear = async (ms = 45000) => { await until(() => { if (moved()) return true; G.debug.killAll(); return false; }, ms, 500); };
    if (b.kind === 'talk') {
      const nid = K.npcId(s(), b.who), n = await until(() => G.npcs.get(nid), 25000);
      if (!n) { bad = `${b.id}: ${nid} fehlt`; break; }
      place(n.pos.x + 1.2, n.pos.z + 1.2); await wait(300);
      G.npcs._use({ npc: n, x: n.pos.x, z: n.pos.z }); await wait(250); await read(pick, pages);
    } else if (b.kind === 'search') {
      for (let i = 0; i < 16 && !moved(); i++) {
        const P = live()?.props.find((p) => !p.used);
        if (!P) { await wait(300); continue; }
        place(P.x, P.z); await wait(450);
        if (live()?.fighting) { await until(() => { G.debug.killAll(); return !live()?.fighting; }, 12000, 500); }
        if (P.handle) G.interact.use(P.handle); await wait(200); await read(pick, pages);
      }
    } else if (b.kind === 'use') {
      const P = await until(() => live()?.props[0], 5000);
      if (P) { place(P.x, P.z); await wait(450); G.interact.use(P.handle); await wait(300); if (live()?.fighting) { await until(() => { G.debug.killAll(); return !live()?.fighting; }, 15000, 500); await wait(400); } await read(pick, pages); }
    } else if (b.kind === 'guard') {
      const P = await until(() => live()?.props[0], 5000);
      if (P) { place(P.x, P.z); await wait(450); G.interact.use(P.handle); await clear(); }
    } else if (b.kind === 'fight') {
      const c = K.scene.site(b.site); place(c.x, c.z);
      if (fail === b.id) { K.run(id).timer = 1; await until(moved, 8000); } else { await wait(600); await clear(); }
    } else if (b.kind === 'hunt') {
      const c = b.site ? K.scene.site(b.site) : G.player.pos; place(c.x, c.z); await wait(700); await clear(60000);
      if (!moved()) { const { MONSTER_TYPES } = await import('/src/data/monsters.js').catch(() => ({})); log.push(`? ${b.id}: nur ${K.rec(id).count} von ${b.count} am Ort`); void MONSTER_TYPES; }
    } else if (b.kind === 'escort') {
      const nid = K.npcId(s(), b.who);
      await until(() => G.npcs.get(nid), 15000);
      await until(() => { if (moved()) return true; const n = G.npcs.get(nid); if (n) place(n.pos.x + 2, n.pos.z + 2); if (live()?.fighting) G.debug.killAll(); return false; }, 150000, 500);
    } else if (b.kind === 'reach') { const c = K.scene.site(b.site); place(c.x, c.z); await until(moved, 5000); } else if (b.kind === 'node') {
      const N = await import('/src/data/provinceNodes.js');
      N.setNodeState(b.pid, 'ringing'); G.events.emit('node:rung', { provinceId: b.pid, node: null }); await until(moved, 6000);
    } else if (b.kind === 'wait') { G.clock.setPhase(b.until, false); await until(moved, 5000); } else if (b.kind === 'deed') {
      const { DEEDS } = await import('/src/quests/packs/vocab.js');
      for (let i = 0; i < (b.count || 1); i++) G.events.emit(DEEDS[b.on].event, { ...b.match, blueprint: { id: b.match?.id }, buildingId: b.match?.building, provinceId: b.match?.province });
      await until(moved, 3000);
    }
    await wait(700); await read(pick, pages); await wait(200); await read(pick, pages);
    const ok = moved();
    log.push(`${ok ? '✔' : '✖'} ${b.id}/${b.kind}@${G.packs.pid || G.world.id} ${Math.round((performance.now() - t0) / 100) / 10}s`);
    if (!ok) { bad = `${b.id}/${b.kind} kam nicht weiter`; break; }
  }
  await wait(900); await read(pick, pages); await wait(900); await read(pick, pages);
  const r = G.packs.rec(id);
  if (bad) K.abandon(id);
  return { id, fail: bad, ending: r.ending, state: G.quests.state(id), log, choices: pages.filter((p) => p[0] === '»'), journal: bad ? null : K.journal(id) };
}

/** Jede Antwort mindestens einmal wählen; dazu jeden Fehlschlag (fail) einmal. Ergebnis auch in globalThis.R. */
export async function every(id) {
  const q = PACK_BY_ID[id], open = q.steps.filter((s) => s.choices), n = Math.max(1, ...open.map((s) => s.choices.filter((c) => !c.ask).length));
  const R = globalThis.R = [], fails = q.steps.filter((s) => s.fail && s.kind === 'fight').map((s) => s.id);
  for (let i = 0; i < Math.max(n, fails.length ? 2 : 1); i++) {
    const choose = Object.fromEntries(open.map((s) => { const l = s.choices.filter((c) => !c.ask); return [s.id, l[i % l.length].id]; }));
    try { R.push(await play(id, { choose, asks: i === 0, fail: i === 1 ? fails[0] : null })); } catch (e) { R.push({ id, fail: String(e.stack) }); }
  }
  R.done = true;
  return R;
}

/** Gibt es jeden Platz des Wortschatzes? Lädt alle Gebiete. Ergebnis auch in globalThis.S. */
export async function spots() {
  const G = globalThis.G, out = globalThis.S = [];
  for (const [area, A] of Object.entries(AREAS)) {
    for (let level = 1; level <= (A.levels || 1); level++) {
      await travel({ area, level });
      for (const name of Object.keys(A.spots)) {
        const p = resolveSpot(area, name), w = p && G.nav?.nearestWalkable?.(p.x, p.z, 0.8, 14);
        if (!p) out.push(`✖ ${area}${level > 1 ? level : ''}.${name}: nicht gefunden`);
        else if (!w || Math.hypot(w.x - p.x, w.z - p.z) > 8) out.push(`✖ ${area}${level > 1 ? level : ''}.${name}: nicht begehbar (${w ? Math.round(Math.hypot(w.x - p.x, w.z - p.z)) : '–'} m)`);
      }
      out.push(`${area} ${level} geprüft`);
    }
  }
  out.done = true;
  return out;
}

/** Probeakte mit node, deed, wait, hunt mit Beute, Kampf vor use, Kosten. Nur im Speicher, nie gespeichert. */
export async function probe() {
  const T = (t) => ({ de: t, en: t }), { questCatalogue } = await import('/src/core/catalog/questCatalogue.js'), { QUESTS, QUEST_BY_ID } = await import('/src/data/text/quests.js');
  if (!PACK_BY_ID.probeakte) {
    const q = normalize({
      id: 'probeakte', kind: 'side', size: 'mittel', level: 5, start: 'talk', giver: '@p', title: T('Probeakte'), summary: T('s'), description: T('d'), offer: { say: [T('Hallo {held}')], accept: T('ja') },
      figures: { p: { name: T('Probe'), look: 'kael', nod: T('…'), stand: { area: 'klause', at: 'ford' } } },
      steps: [
        { id: 'jagd', kind: 'hunt', area: 'welkmoor', at: 'causeway', target: 'any', count: 4, drop: { name: T('Beute'), chance: 1 }, foes: { mix: [['ghoul', 4], ['imp', 3]] }, obj: T('Jagd') },
        { id: 'ding', kind: 'use', at: 'westPools', prop: 'crystal', label: T('Ding'), boss: { type: 'knight', name: T('Prüfwerk') }, obj: T('Ding'), say: [T('Seite')], choices: [{ id: 'a', label: T('teuer'), cost: { gold: 10, resources: { wood: 1 } }, set: 'x', next: 'tat' }, { id: 'b', label: T('frei') }] },
        { id: 'tat', kind: 'deed', on: 'shrine', count: 2, obj: T('Tat') },
        { id: 'nacht', kind: 'wait', until: 'night', obj: T('Warten'), do: [{ gold: 5 }, { xp: 0.02 }, { heal: true }, { materials: { dust: 2 } }, { resources: { wood: 3 } }, { bond: { orden: 1 } }, { flag: 'probeFlag' }, { item: { rarity: 'magic', slot: 'ring' } }] },
        { id: 'knoten', kind: 'node', province: 3, obj: T('Knoten') },
        { id: 'tief', kind: 'reach', area: 'hollow', level: 2, at: 'mid', obj: T('Tief') },
        { id: 'ende', kind: 'end', title: T('Ende'), text: T('Schluss'), say: [T('Schluss')] },
      ],
    });
    PACKS.push(q); PACK_BY_ID.probeakte = q; const t = toQuest(q); QUESTS.push(t); QUEST_BY_ID.probeakte = t; questCatalogue.registerQuest(t); G.packs._meta(q, 'p'); G.quests._ensure(G.character);
  }
  return globalThis.P = await play('probeakte', { choose: { ding: 'a' } });
}
