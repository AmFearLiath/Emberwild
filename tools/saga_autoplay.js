// Testläufer für Erzählungen im laufenden Spiel (Browser-Konsole):
//   const t = await import('/tools/saga_autoplay.js'); await t.play('fehde', { pid: 2 })
// Spielt eine Erzählung in der echten Welt durch: reist, läuft hin, untersucht, spricht, wählt, räumt Gegner. Nichts wird
// übersprungen, jeder Abschnitt muss sich selbst melden. Nur für Testfiguren: Die Figur wird unverwundbar und reist frei.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, step = 150) => { const t = performance.now(); while (performance.now() - t < ms) { const v = f(); if (v) return v; await wait(step); } return null; };

export async function go(id) {
  const G = globalThis.G, { loadWorld } = await import('/src/data/worldIndex.js'), W = await loadWorld();
  const p = W.provinces.find((x) => x.id === id);
  G.world.load('province', { province: p, seed: String(p.id * 8941 + 103), silent: true, force: true });
  await wait(800);
  await until(() => G.state === 'playing' && G.world.id === 'province' && G.sagas.pid === id && G.world.current?.built, 60000);
  await wait(900);
}
const place = (x, z) => { const G = globalThis.G, s = G.nav?.nearestWalkable?.(x, z, 0.5, 10) || { x, z }; G.player.stop?.(); G.player.pos.x = s.x; G.player.pos.z = s.z; };

/** Offenes Gespräch zu Ende lesen; trifft die Wahl über den Knopf. Gibt die gelesenen Seiten zurück. */
async function read(pick, log) {
  const G = globalThis.G;
  for (let i = 0; i < 80 && G.dialogue.isOpen; i++) {
    const D = G.dialogue.panel, end = D.idx >= D.lines.length - 1 && D.shown >= D.full.length && D._readAll;
    if (!end) { D.advance(); await wait(60); continue; }
    log.push(...D.lines.map((l) => l.slice(0, 60)));
    const ch = [...document.querySelectorAll('#dialogue .dlg-opt.choice')];
    if (ch.length) { const b = ch[pick(ch.length)]; log.push(`» ${b.textContent}`); b.click(); await wait(350); continue; }
    D.close(); await wait(250);
  }
}

export async function play(arc, { pid, seed, heir, choice = 0, keep = false, run = null } = {}) {
  const G = globalThis.G, S = G.sagas, log = [], pages = [];
  const pick = (n) => (choice === 'last' ? n - 1 : choice === 'rand' ? Math.floor(Math.random() * n) : Math.min(choice, n - 1));
  G.debug.god?.(true);
  if (pid && S.pid !== pid) await go(pid);
  if (run) keep = true;      // schon angenommene Erzählung weiterspielen
  for (const s of S.data.active.slice()) if (!keep) S.abandon(s.id);
  const info = run ? { title: run.plan.title } : G.debug.sagas.offer(arc, { seed, heir });
  if (typeof info === 'string') return info;
  const s = run || S.data.active[S.data.active.length - 1], gold0 = G.character.gold;
  let fail = null;
  for (let guard = 0; guard < 40 && S.run(s.id); guard++) {
    const b = S.beat(s), t0 = performance.now();
    if (b.pid !== S.pid) await go(b.pid);
    await read(pick, pages);
    if (S.beat(s) !== b) continue;
    const key = `${s.id}:${b.id}`, live = () => S.scene.live.get(key), moved = () => !S.run(s.id) || S.beat(s) !== b;
    if (b.kind === 'talk') {
      const id = S.npcId(s, b.who), n = await until(() => G.npcs.get(id), 20000);
      if (!n) { fail = `${b.id}: ${id} fehlt`; break; }
      place(n.pos.x + 1.2, n.pos.z + 1.2); await wait(250);
      G.npcs._use({ npc: n, x: n.pos.x, z: n.pos.z }); await wait(200);
      await read(pick, pages);
    } else if (b.kind === 'search') {
      for (let i = 0; i < 12 && !moved(); i++) {
        const q = live()?.props.find((p) => !p.used);
        if (!q) { await wait(300); continue; }
        place(q.x, q.z); await wait(500);
        if (live()?.fighting) { G.debug.killAll(); await wait(700); G.debug.killAll(); await until(() => !live()?.fighting, 8000); }
        G.interact.use(q.handle); await wait(200); await read(pick, pages);
      }
    } else if (b.kind === 'fight' || b.kind === 'guard') {
      const c = b.kind === 'guard' ? await until(() => live()?.props[0], 4000) : S.scene.site(b.site);
      place(c.x, c.z); await wait(500);
      if (b.kind === 'guard') G.interact.use(c.handle);
      await until(() => { if (moved()) return true; G.debug.killAll(); return false; }, 45000, 600);
      await wait(700); await read(pick, pages);
    } else if (b.kind === 'escort') {
      await until(() => G.npcs.get(S.npcId(s, b.who)), 15000);
      await until(() => { if (moved()) return true; const n = G.npcs.get(S.npcId(s, b.who)); if (n) place(n.pos.x + 2, n.pos.z + 2); if (live()?.fighting) G.debug.killAll(); return false; }, 150000, 500);
      await wait(700); await read(pick, pages);
    } else if (b.kind === 'node') {
      const N = await import('/src/data/provinceNodes.js');
      N.setNodeState(b.pid, 'ringing'); G.events.emit('node:rung', { provinceId: b.pid, node: null });
      await until(moved, 6000); await wait(500); await read(pick, pages);
    }
    const ok = moved();
    log.push(`${ok ? '✔' : '✖'} ${b.id}/${b.kind}@${S.pid} ${Math.round((performance.now() - t0) / 100) / 10}s`);
    if (!ok) { fail = `${b.id}/${b.kind} kam nicht weiter`; break; }
  }
  await wait(1600); await read(pick, pages);
  if (fail) S.abandon(s.id);
  return { arc: arc || s.plan.arc, ...info, fail, log, choices: pages.filter((p) => p[0] === '»'), last: S.data.log.at(-1), gold: G.character.gold - gold0 };
}

/** Testfigur herrichten (Akt I hinter sich, Stufe 8) und Fehler mitschreiben. */
export async function setup() {
  const G = globalThis.G;
  await until(() => G.state === 'playing' && G.character, 90000);
  if (!globalThis.__err) {
    const err = globalThis.__err = [], ce = console.error;
    console.error = (...a) => { err.push(a.map((x) => x?.stack || String(x)).join(' ').slice(0, 500)); ce(...a); };
    addEventListener('error', (e) => err.push(e.message));
    addEventListener('unhandledrejection', (e) => err.push(String(e.reason?.stack || e.reason)));
  }
  G.debug.flag('aleitShard'); G.debug.god?.(true); G.debug.setLevel?.(8);
}

/** Mehrere Erzählungen nacheinander; Ergebnisse in globalThis.R. */
export async function all(list, o = {}) {
  const R = globalThis.R = [];
  for (const a of list) { try { R.push(await play(a, o)); } catch (e) { R.push({ arc: a, fail: String(e.stack) }); } }
  R.done = true;
  return R;
}
