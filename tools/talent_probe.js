// Prüft im laufenden Spiel, ob jeder Verhaltensknoten eines Pfades auslöst (Konsole, Testfigur, nicht im Dorf):
//   const { probe } = await import('/tools/talent_probe.js'); await probe();
// Stellt Gegner auf, wirkt die Fähigkeiten und vergleicht G.debug.talentProcs() vorher und nachher. Verändert die Figur.
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const G = window.G;

const mobs = async (n = 5, life = 1e6, r = 2) => {
  G.debug.killAll(); await wait(0.15);
  const p = G.player.pos, out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, m = G.monsters.spawn('ghoul', p.x + 3 + Math.cos(a) * r * 0.5, p.z + Math.sin(a) * r * 0.5, { level: 5, silent: true, rise: false });
    if (m) { m.maxHp = m.hp = life; m.dmg = 0.01; out.push(m); }
  }
  await wait(0.1);
  return out;
};
const cast = async (id, m, pause = 0.9) => { const p = G.player; p.resource = p.resourceMax; G.skills.cds.delete(id); G.debug.cast(id, m ? m.pos.x : p.pos.x + 3, m ? m.pos.z : p.pos.z); await wait(pause); };
const strike = (m, el = 'physical', more = {}) => G.combat.damage(m, { source: G.player, amount: 20, element: el, skillId: 'probe', ...more });
const hurt = (src, more = {}) => { G.debug.god(false); G.combat.player.protectedT = 0; const r = G.combat.damage(G.player, { source: src, amount: 5, element: 'physical', scaled: true, faction: 'enemy', ...more }); if (!more.unblockable) G.debug.god(true); return r; };

const CASES = {
  riposte: async () => { const [m] = await mobs(1); G.combat.talentState.riposteT = -9; const s = G.player.stats, b = s.blockChance; s.blockChance = 100; hurt(m); s.blockChance = b; await cast('sunder', m); },
  mirrorSkin: async () => { const [m] = await mobs(2); const s = G.player.stats, b = s.blockChance; s.blockChance = 100; hurt(m); s.blockChance = b; await wait(0.2); },
  emberPlate: async () => { const [m] = await mobs(1); hurt(m); },
  crystalBreak: async () => { const [m] = await mobs(2); for (let i = 0; i < 4; i++) strike(m, 'physical', { crit: true }); await wait(0.2); },
  hookBurn: async () => { const [m] = await mobs(1); await cast('chainHook', m, 1.4); },
  sealHunger: async () => { const [m] = await mobs(5); await cast('anvilDrop', m, 1.6); },
  overheat: async () => { G.player.resource = G.player.resourceMax; await wait(0.3); },
  cinderDance: async () => { const [m] = await mobs(1, 1); strike(m); },
  standfast: async () => { await wait(1.4); },
  lastWall: async () => { const p = G.player; G.combat.talentState.wallCd = 0; G.debug.god(false); p.shield = null; G.combat.player.protectedT = 0; const [m] = await mobs(1); hurt(m, { amount: p.maxHp * 50, unblockable: true }); await wait(0.2); const ok = p.alive && p.hp > p.maxHp * 0.15 && !!p.shield; G.debug.god(true); if (!ok) throw new Error(`Letzte Mauer: alive ${p.alive}, hp ${p.hp}/${p.maxHp}`); },
  cometEcho: async () => { const [m] = await mobs(3); for (let i = 0; i < 9; i++) await cast('cinderBolt', m, 0.45); await wait(0.6); },
  worldfire: async () => { const [m, b] = await mobs(3, 1e6); m.hp = 1; G.combat.status.apply(m, { burn: { dps: 0.01, dur: 5 } }, G.player); strike(m); if (!b.status.burning) throw new Error('kein Überspringen'); },
  frostShell: async () => { G.player.shield = null; const [m] = await mobs(4); await cast('rimeBurst', m, 0.9); if (G.player.shield?.kind !== 'frostShell') throw new Error('keine Hülle'); },
  shatterHeart: async () => { const [m] = await mobs(3); G.combat.status.apply(m, { freeze: { dur: 3 } }, G.player); m.hp = 1; strike(m); await wait(0.2); },
  stepDischarge: async () => { await mobs(3); await cast('veilStep', null, 0.6); },
  shortCircuit: async () => { const [m] = await mobs(4); G.combat.status.apply(m, { shock: { dur: 9 } }, G.player); for (let i = 0; i < 22; i++) { strike(m, 'lightning'); await wait(0.06); } },
  openCurrent: async () => { const [m] = await mobs(2); await cast('shardstorm', m); },
  thermalShock: async () => { const [m] = await mobs(1); G.combat.status.apply(m, { chill: { pct: 30, dur: 4 } }, G.player); strike(m, 'fire'); },
  superconductor: async () => { const [m] = await mobs(1); G.combat.status.apply(m, { freeze: { dur: 3 } }, G.player); if (!strike(m, 'lightning').crit) throw new Error('nicht kritisch'); },
  triad: async () => { const [m] = await mobs(1); for (const e of ['fire', 'frost', 'lightning']) strike(m, e); },
  livingShell: async () => { const ms = await mobs(2, 1); await cast('ossuaryShell', null, 0.8); const ms2 = ms.filter((m) => m.alive); strike(ms2[0] || (await mobs(1, 1))[0]); },
  chainRupture: async () => { const R = Math.random; const ms = await mobs(3, 1); Math.random = () => 0; G.combat.damage(ms[0], { source: G.player, amount: 99, element: 'shadow', skillId: 'carrionBlast' }); Math.random = R; await wait(0.4); },
  silenceField: async () => { const [m] = await mobs(2); await cast('wiltingCurse', m, 2.4); },
  echoReturn: async () => { await mobs(1); G.debug.raiseArmy(2); await wait(0.4); const R = Math.random; G.combat.talentState.returnT = -9; const a = G.minions.actors('skeleton')[0]; Math.random = () => 0.01; G.monsters.kill(a, { killer: null }); a.alive = false; await wait(0.1); Math.random = R; await wait(0.9); },
  lastNote: async () => { await mobs(3); G.debug.raiseArmy(2); await wait(0.4); const a = G.minions.actors('skeleton')[0]; G.monsters.kill(a, { killer: null }); await wait(0.3); },
  resonantShards: async () => { const [m] = await mobs(1); await cast('wiltingCurse', m, 1.2); await cast('boneShards', m, 1); },
};
/** Knoten, die in der Fähigkeit selbst sitzen: hier zählt, dass das Wirken ohne Fehler läuft und der Gegner Schaden nimmt. */
const INSKILL = { sunderShockwave: ['sunder', 4], faultEcho: ['earthsplitter', 1, 2], wrathEternal: ['wrathOfIron', 1], roarTaunt: ['warCry', 1], cyclonePull: ['ironCyclone', 1], boltSplit: ['cinderBolt', 1], seamBurst: ['pyreLine', 1, 7], shardOrbit: ['shardstorm', 1, 2], heavensFrost: ['heavensBreak', 1, 4], stormChain: ['stormcall', 1, 3],
  shardsPierce: ['boneShards', 1], lanceEcho: ['marrowLance', 1, 2.4], shardChoir: ['boneShards', 3], curseSpread: ['wiltingCurse', 1], wailDrain: ['dreadWail', 1], legionMages: ['paleLegion', 1, 2], grandChoir: ['bonewake', 1], soloVoice: ['bonewake', 1], sharedShell: ['ossuaryShell', 1] };

export async function probe(only = null) {
  const out = {}, errs = [], onErr = (e) => errs.push(e.message || String(e.reason)), ce = console.error;
  console.error = (...a) => { errs.push(a.map((x) => x?.message || x).join(' ').slice(0, 200)); ce(...a); };
  window.addEventListener('error', onErr);
  while (G.state !== 'playing') await wait(0.5);
  G.debug.setLevel(30); G.debug.god(true);
  const home = { x: G.player.pos.x, z: G.player.pos.z };
  for (const n of G.talents.tree().nodes) {
    if (!n.mod || (only && !only.includes(n.mod))) continue;
    G.debug.teleport?.(home.x, home.z);
    const before = G.debug.talentProcs()[n.mod] || 0, e0 = errs.length;
    G.debug.addMod(n.mod); await wait(0.1);
    try {
      if (CASES[n.mod]) { await CASES[n.mod](); out[n.mod] = (G.debug.talentProcs()[n.mod] || 0) > before ? 'ok' : 'NICHT AUSGELÖST'; }
      else if (INSKILL[n.mod]) {
        const [id, times, pause = 1] = INSKILL[n.mod], ms = await mobs(4);
        if (id === 'bonewake') G.debug.makeCorpses(4);
        if (n.mod === 'shardChoir') G.debug.raiseArmy(3);
        for (let i = 0; i < times; i++) await cast(id, ms[0], Math.max(0.6, pause / times));
        const dealt = ms.reduce((s, m) => s + m.maxHp - m.hp, 0);
        out[n.mod] = `${id}: ${Math.round(dealt)}`;
      } else out[n.mod] = 'KEIN FALL';
    } catch (e) { out[n.mod] = 'FEHLER ' + e.message; }
    if (errs.length > e0) out[n.mod] += ' | ' + errs.slice(e0).join(' ; ');
    G.debug.removeMod(n.mod);
  }
  console.error = ce; window.removeEventListener('error', onErr);
  G.debug.killAll();
  return out;
}
