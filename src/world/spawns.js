// Area population (DESIGN §3, §6, §14; Brief #53, #57–#63). On 'area:enter' (with a character in play — never
// for the title backdrop) the area's spawn plan fills its zones, deterministic from the area seed (Brief #10).
//
// The Grey Fields: 20–40-monster ghoul hordes are the norm, mixed with bone archers, bloated corpses, a few
// Hollowsworn knights and Ashmaw burrowers; two champion packs, one rare elite ("Morrow Grimtallow", side quest
// "A Name in Ash"), Harrowgast in the east field. FIRST MINUTE (DESIGN §14): a new character at the gate is charged
// by 36 ash-ghouls (24 down the road from the north + a 12-strong arm over the north-west field) within ~8 s ("Ash at
// the Gate"); clearing it emits 'horde:cleared'
// and sets character.firstHordeCleared.
//
// URL ?nomonsters=1 (or spawns=0) disables population (test scenes).
import { G } from '../core/G.js';
import { Rng } from '../core/rng.js';
import { GREYFIELDS_GROVES } from '../worldsys/nature.js';
import { SITES } from '../data/sites.js';

/**
 * Befreite Gebiete: Jeder Punkt der Wendelauen gehört zum nächstgelegenen der 12 Hain-Heiligtümer. Ist dessen Schrein
 * geheilt (character.healedGroves), bleibt das Gebiet frei – dort entstehen beim Betreten keine Gegner mehr. Die
 * Wendelauen werden später bebaubar, ein regelmäßiger Reset ergibt dort keinen Sinn. Gegner kommen dann nur noch über
 * Ereignisse (Quests, Prüfungen, Kopfgelder), Tiere werden weiter bei jedem Betreten neu verteilt.
 */
export function groveAt(x, z) {
  let best = null, bd = Infinity;
  for (const g of GREYFIELDS_GROVES) {
    const d = (g.x - x) ** 2 + (g.z - z) ** 2;
    if (d < bd) { bd = d; best = g; }
  }
  return best;
}
export function isLiberated(x, z) {
  const healed = G.character && G.character.healedGroves;
  if (!Array.isArray(healed) || !healed.length) return false;
  const g = groveAt(x, z);
  return !!g && healed.includes(g.id);
}

const GATE_SPAWN = { x: 27, z: 111.5 };
/** The first-minute horde's ghouls (see populateGreyfields): life ×, damage ×, attack cooldown ×. */
// fix round: damage 1.1 → 0.9 — a hold-LMB-only new hero bottomed out at 62–66 % life and died in 1 of 3 loaded runs
const HORDE_HP = 1.4, HORDE_DMG = 0.9, HORDE_CD = 0.75;

/** Monster level grows from the gate (south) to the chapel (north): base … base + 5. */
function gfLevel(base, z) { return base + Math.max(0, Math.min(5, Math.round((112 - z) / 42))); }

/**
 * Die erste Horde am Tor von Hallstein (DESIGN §14, Story: „Sturm auf Hallstein“). Zwei Arme eines Rudels 'firstHorde'.
 * Aufgerufen beim Laden (Held steht am Tor) oder später, wenn der Held nach dem Prolog zum Tor kommt.
 * @returns {Array} die Gegner
 */
export function spawnGateHorde({ M, rng, level }) {
  const mix = (...e) => e.map(([type, n]) => ({ type, n }));
  const add = (arr) => arr || [];
  // two arms of one pack (one 'firstHorde' pack → horde:cleared fires once): the main body pours down the road from
  // the north, a second arm comes over the north-west field a moment later, so the hero ends up surrounded
  // carry (pass 3): the vanguard is a little tougher than a field ghoul (HORDE_HP): a level-1 Sunder used to delete
  // every ghoul before its first claw landed (12 claw wind-ups, 2 hits in a whole horde), so the first minute never
  // said "everything wants to kill me"; now most need two swings and the ring around the hero gets to strike
  const horde = add(M.spawnPack(null, 31, 76, 0, {
    rng: rng.fork('firstHorde'), mix: mix(['ghoul', 24]), level, spacing: 1.0, packId: 'firstHorde', packTag: 'firstHorde', rot: Math.PI * 0.95, hpMul: HORDE_HP,
  }));
  horde.push(...add(M.spawnPack(null, -6, 82, 0, {
    rng: rng.fork('firstHordeFlank'), mix: mix(['ghoul', 12]), level, spacing: 1.0, packId: 'firstHorde', packTag: 'firstHorde', rot: Math.PI * 0.75, hpMul: HORDE_HP,
  })));
  // they come over the rise a moment after the hero arrives — together, as one wave (the AI fans them into a
  // crescent on the way in; a long start stagger strung them out into a conga line)
  for (const m of horde) { m.aggroDelay = 0.7 + rng.range(0, 0.3); m.dmg *= HORDE_DMG; m.cdMul = HORDE_CD; }
  // feel r3: the horde used to enter the top screen edge ~1 s before contact. An alarm bell, the horde's roar, and the
  // camera leans toward the wave while it pours down the road (released when the first body is close)
  M.later(0.25, () => G.audio?.ambience?.event?.('bell'));
  M.later(0.9, () => {
    G.ui?.toast?.(G.t?.('stations.hagen_call') || 'Captain Hagen: "They\'re at the gate! Hold the road!"', 4);
    G.audio?.ambience?.event?.('horde');
  });
  let watchT = 0;
  const watch = () => {
    watchT += 0.1;
    const pl = G.player;
    if (!pl || !pl.alive || G.state !== 'playing' || watchT > 9) { G.cam?.attend?.(null); return; }
    let cx = 0, cz = 0, n = 0, near = 1e9;
    for (const m of horde) {
      if (!m.alive || !m.aggro || m.packId !== 'firstHorde') continue;   // pooled actors get reused by later spawns
      const d = Math.hypot(m.pos.x - pl.pos.x, m.pos.z - pl.pos.z);
      near = Math.min(near, d);
      if (d < 30) { cx += m.pos.x; cz += m.pos.z; n++; }
    }
    if (near < 5.5) { G.cam?.attend?.(null); return; }
    if (n) G.cam?.attend?.(cx / n, cz / n, { share: 0.3, max: 3.2, dur: 0.4 });
    M.later(0.1, watch);
  };
  M.later(0.8, watch);
  return horde;
}

/** Grey Fields spawn plan. ctx: {M, rng, zones, level}. */
function populateGreyfields(ctx) {
  const { M, rng, zones, level } = ctx;
  const Z = (id) => zones.find((z) => z.id === id);
  const lv = (z) => gfLevel(level, z);
  const free = (x, z) => isLiberated(x, z);
  const pack = (x, z, mix, opts = {}) => (free(x, z) ? [] : M.spawnPack(null, x, z, 0, { rng: rng.fork(`p${x | 0}_${z | 0}`), mix, level: lv(z), spacing: 1.05, ...opts }));
  const elite = (x, z, opts) => (free(x, z) ? [] : M.spawnElitePack(x, z, opts));
  const one = (type, x, z, opts) => (free(x, z) ? null : M.spawn(type, x, z, opts));
  const mix = (...e) => e.map(([type, n]) => ({ type, n }));
  let total = 0;
  const add = (arr) => { total += arr ? arr.length : 0; return arr; };

  // ---------------------------------------------------------------- first minute: the horde at the gate
  const p = G.player;
  const nearGate = p && Math.hypot(p.pos.x - GATE_SPAWN.x, p.pos.z - GATE_SPAWN.z) < 25;
  const fresh = G.character && !G.character.firstHordeCleared;
  // erst nach Aleits Abschied (Prolog); alte Spielstände ohne Prolog-Eintrag zählen als „verabschiedet“
  const q = (G.character && G.character.quests) || {};
  const prologueDone = !q.aleitsHint || q.aleitsHint.state === 'done' || (q.ashAtTheGate && q.ashAtTheGate.state !== 'locked');
  if (nearGate && fresh && prologueDone) {
    add(spawnGateHorde({ M, rng, level }));
  } else if (fresh) {
    // Prolog (Wendelhain): die Horde kommt erst, wenn der Held sich nach Aleits Abschied dem Tor nähert (quests/worldQuests.js)
  } else if (Z('gateHill')) {
    const g = Z('gateHill');
    add(pack(g.x, g.z, mix(['ghoul', 12], ['archer', 2])));
  }

  // ---------------------------------------------------------------- the road north
  add(pack(7, 52, mix(['ghoul', 22], ['archer', 3])));
  add(pack(-7, 12, mix(['ghoul', 26], ['archer', 3], ['bloater', 1])));
  add(pack(-15, -30, mix(['ghoul', 22], ['knight', 2], ['archer', 3])));

  // ---------------------------------------------------------------- farms
  const ef = Z('eastFarm');
  if (ef) {
    add(pack(ef.x - 4, ef.z + 2, mix(['ghoul', 30], ['archer', 4], ['bloater', 1])));
    add(elite(ef.x + 9, ef.z - 8, { rank: 'champion', family: 'ghouls', level: lv(ef.z) + 1, rng: rng.fork('champ1') }));
  }
  const wf = Z('westFarm');
  if (wf) {
    add(pack(wf.x + 3, wf.z - 3, mix(['ghoul', 25], ['bloater', 2], ['archer', 3])));
    const w = one('burrower', wf.x - 8, wf.z + 9, { level: lv(wf.z), packId: 'wfWorm', rot: rng.range(0, 6.28) });
    if (w) add([w]);
  }

  // ---------------------------------------------------------------- Harrowgast's field
  const fz = Z('eastField');
  if (fz) {
    // once slain he stays dead, like the Silt Abbot and Slagjaw (his field keeps its ghouls)
    if (!(G.character && G.character.flags && G.character.flags.harrowgast)) {
      const hg = M.spawn('harrowgast', fz.x, fz.z, { level: lv(fz.z) + 1, packId: 'harrowgast', rot: Math.PI });
      add([hg]);
    }
    add(pack(fz.x, fz.z, mix(['ghoul', 8]), { packId: 'harrowgast', spacing: 1.6 }));
  }

  // ---------------------------------------------------------------- graveyard (+ the rare elite of "A Name in Ash")
  const gy = Z('graveyard');
  if (gy) {
    add(pack(gy.x + 6, gy.z + 6, mix(['ghoul', 18], ['archer', 6], ['knight', 2])));
    // Quest-Ziel von „Ein Name in der Erde“: solange die Quest läuft, auch im befreiten Gebiet
    const nameQuest = G.character?.quests?.nameInAsh?.state;
    const brakk = (free(gy.x - 7, gy.z - 6) && nameQuest !== 'active') ? null : M.spawnElitePack;
    if (brakk) add(brakk.call(M, gy.x - 7, gy.z - 6, { rank: 'rare', family: 'knights', name: 'Brakk Erdfresser', level: lv(gy.z) + 1,
      minionType: 'ghoul', minions: 6, rng: rng.fork('rare1') }));
    for (const m of M.list) if (m.elite && m.elite.name === 'Brakk Erdfresser') m.questTarget = 'nameInAsh';
  }

  // ---------------------------------------------------------------- chapel yard
  const cy = Z('chapelYard');
  if (cy) add(pack(cy.x, cy.z + 3, mix(['knight', 3], ['ghoul', 14], ['archer', 3])));

  // ---------------------------------------------------------------- groves: smaller packs, worms, a champion pack
  const groves = zones.filter((z) => z.tags && z.tags.includes('grove'));
  const gr = rng.fork('groves');
  groves.forEach((g, i) => {
    if (Math.hypot(g.x - GATE_SPAWN.x, g.z - GATE_SPAWN.z) < 30) return; // keep the gate for the first horde
    const roll = i % 4;
    if (i === 4) add(elite(g.x, g.z, { rank: 'champion', family: 'skeletons', level: lv(g.z) + 1, rng: gr.fork('champ2') }));
    if (roll === 0) add(pack(g.x, g.z, mix(['ghoul', gr.int(12, 18)], ['bloater', 1])));
    else if (roll === 1) { add(pack(g.x, g.z, mix(['ghoul', gr.int(10, 14)], ['archer', 2]))); const w = one('burrower', g.x + 4, g.z - 3, { level: lv(g.z), packId: 'worm' + i }); if (w) add([w]); }
    else if (roll === 2) add(pack(g.x, g.z, mix(['ghoul', gr.int(14, 20)], ['archer', 3])));
    else add(pack(g.x, g.z, mix(['ghoul', gr.int(8, 12)], ['knight', 1], ['bloater', 1])));
  });
  return total;
}

/** Provincial Zone spawn plan. Populates POIs with danger-scaled monsters. */
function populateProvince(ctx) {
  const { M, rng, level } = ctx;
  const pZone = G.playerZone || {};
  const danger = pZone.dangerLevel || 1;
  const lv = Math.max(1, danger * 2);
  const mix = (...e) => e.map(([type, n]) => ({ type, n }));
  let total = 0;
  const add = (arr) => { total += arr ? arr.length : 0; return arr; };

  const spots = G.world.current?.built?.poiSpots;
  const quarryPos = spots?.mine || { x: 42, z: -22 };
  const ruinsPos = spots?.ruins || { x: 0, z: -48 };
  const farmPos = spots?.farm || { x: -28, z: -32 };
  const champPos = spots?.champ || { x: 35, z: 25 };

  // 1. Quarry & Mine guards (Burrowers + Ghouls)
  add(M.spawnPack(null, quarryPos.x, quarryPos.z, 0, {
    rng: rng.fork('quarry'),
    mix: mix(['burrower', 2], ['ghoul', 4]),
    level: lv,
    spacing: 1.2
  }));

  // 2. Outpost Ruins (Knights + Skeletal Archers)
  add(M.spawnPack(null, ruinsPos.x, ruinsPos.z, 0, {
    rng: rng.fork('northRuins'),
    mix: mix(['knight', 2], ['archer', 3]),
    level: lv + 1,
    spacing: 1.2
  }));

  // 3. Farmstead ruins (Bloaters + Ghouls)
  add(M.spawnPack(null, farmPos.x, farmPos.z, 0, {
    rng: rng.fork('farmPack'),
    mix: mix(['bloater', 2], ['ghoul', 3]),
    level: lv,
    spacing: 1.1
  }));

  // 4. Periphery Champion Pack if danger >= 2
  if (danger >= 2) {
    add(M.spawnElitePack(champPos.x, champPos.z, {
      rank: 'champion',
      family: 'skeletons',
      level: lv + 2,
      rng: rng.fork('eastChamp')
    }));
  }

  return total;
}

/** Schauplätze (data/sites.js): Gruppen an Landmarken, Stufe nach dem Helden. */
function populateSite(ctx) {
  const { M, rng } = ctx;
  const id = G.world.id, def = SITES[id], b = G.world.current?.built || {};
  if (!def) return 0;
  const lv = Math.max(1, G.character?.level || G.player?.level || 1);
  let total = 0;
  def.packs.forEach((p, i) => {
    const at0 = typeof p.at === 'string' ? b.landmarks?.[p.at] : p.at;
    if (!at0) return;
    const at = G.nav?.nearestWalkable?.(at0.x, at0.z, 1, 10) || at0;
    const r = rng.fork(`site${i}`);
    const ms = p.elite
      ? M.spawnElitePack(at.x, at.z, { rank: p.elite, family: 'skeletons', level: lv + (p.lv || 0) + 1, rng: r })
      : M.spawnPack(null, at.x, at.z, 0, { rng: r, mix: p.mix.map(([type, n]) => ({ type, n })), level: lv + (p.lv || 0), spacing: 1.15 });
    total += ms ? ms.length : 0;
  });
  return total;
}

const PLANS = { greyfields: populateGreyfields, province: populateProvince };
for (const id of Object.keys(SITES)) PLANS[id] = populateSite;

/** Subscribe the population to area changes. */
export function installSpawns(M) {
  G.events.on('area:enter', ({ id, level }) => {
    if (!M.spawnsEnabled || !G.character || !PLANS[id]) return;
    const cur = G.world.current;
    if (!cur) return;
    const seed = cur.seed;
    const token = (M._popToken = (M._popToken || 0) + 1);
    M.ready.then(() => {
      if (token !== M._popToken || G.world.id !== id || !G.world.current) return;
      const t0 = performance.now();
      const rng = new Rng(`spawns:${id}:${seed}:${level}`);
      const n = PLANS[id]({ M, rng, zones: cur.built.zones || [], level: level || 1 });
      M.populated = { area: id, count: n, ms: Math.round(performance.now() - t0) };
    });
  });
}

/** Spawn plans per area id (other areas add theirs: PLANS.catacombs = fn). */
export { PLANS as SPAWN_PLANS };
